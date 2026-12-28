"""Build a static Andong map context. Requires requests, mapbox-vector-tile 2.x, shapely 2.x.
OpenFreeMap © OpenMapTiles © OpenStreetMap contributors, ODbL.
https://openfreemap.org/ https://openmaptiles.org/ https://www.openstreetmap.org/copyright

Output is zlib-compressed JSON in numbered base64 chunks. Arrays are roads,
water polygons, river centrelines. Points [x,y] use a linear 4096-unit square
originating at the northwest corner (west,north) with +y south.
"""
import base64, gzip, json, math, time, zlib
from concurrent.futures import ThreadPoolExecutor
import requests
import mapbox_vector_tile
from shapely.geometry import box, shape
from shapely.ops import linemerge, transform, unary_union

W, S, E, N = 128.435, 36.455, 128.91, 36.79
D = 4096
ZONE = box(0, 0, D, D)
RANK = dict(motorway=0, trunk=0, primary=1, secondary=1, tertiary=2)
URL = 'https://tiles.openfreemap.org/planet/latest/{z}/{x}/{y}.pbf'
HEADERS = {'User-Agent': 'AndongWinterMap/1.0 (+https://kenzie.kr/andong/)', 'Accept-Encoding':'gzip'}

def tile_range(z):
    n=2**z
    def xy(lng,lat):
        return int((lng+180)*n/360),int((1-math.asinh(math.tan(math.radians(lat)))/math.pi)*n/2)
    x0,y0=xy(W,N)
    x1,y1=xy(E,S)
    return [(z,x,y) for x in range(x0,x1+1) for y in range(y0,y1+1)]

def fetch(key):
    z,x,y=key
    for attempt in range(2):
        try:
            res=requests.get(URL.format(z=z,x=x,y=y),headers=HEADERS,timeout=(5,12))
            res.raise_for_status()
            buf=res.content
            if buf.startswith(b'\x1f\x8b'):
                buf=gzip.decompress(buf)
            data=mapbox_vector_tile.decode(buf,default_options={'y_coord_down':True})
            if not data:
                raise ValueError('empty tile')
            return key,data
        except Exception:
            if attempt:
                raise
            time.sleep(.6)

def parts(g,kind):
    if g.is_empty:
        return
    if g.geom_type==kind:
        yield g
    elif hasattr(g,'geoms'):
        for piece in g.geoms:
            yield from parts(piece,kind)

def collect(z):
    tiles=tile_range(z)
    roads=[[],[],[]]
    lakes=[]
    rivers=[]
    with ThreadPoolExecutor(4) as pool:
        for (_,x,y),tile in pool.map(fetch,tiles):
            for layer in ('water','waterway','transportation'):
                if layer not in tile:
                    continue
                extent=tile[layer]['extent']
                bounds=box(0,0,extent,extent)
                def project(u,v):
                    # Shapely tries vectorized calls first and falls back to scalars.
                    a=(x+u/extent)/(2**z)*360-180
                    b=math.degrees(math.atan(math.sinh(math.pi*(1-2*(y+v/extent)/(2**z)))))
                    return round((a-W)*D/(E-W),3),round((N-b)*D/(N-S),3)
                for f in tile[layer]['features']:
                    props=f['properties']
                    cls=props.get('class','')
                    if layer=='transportation':
                        if cls not in RANK or props.get('ramp') or props.get('service'):
                            continue
                        dest=roads[RANK[cls]]
                    elif layer=='waterway':
                        if cls not in ('river','canal'):
                            continue
                        dest=rivers
                    else:
                        dest=lakes
                    is_area=dest is lakes
                    if ('Polygon' if is_area else 'LineString') not in f['geometry']['type']:
                        continue
                    g=shape(f['geometry'])
                    if is_area and not g.is_valid:
                        g=g.buffer(0)
                    g=g.intersection(bounds)
                    if g.is_empty:
                        continue
                    g=transform(project,g)
                    if is_area and not g.is_valid:
                        g=g.buffer(0)
                    g=g.intersection(ZONE)
                    dest.extend(parts(g,'Polygon' if is_area else 'LineString'))
    print('OpenFreeMap',len(tiles),'tiles at z',z,'source roads',list(map(len,roads)),'water',len(lakes),'rivers',len(rivers))
    if not any(roads) or not lakes:
        raise ValueError('missing road or water data')
    def merge(lines):
        if not lines:
            return []
        union=unary_union(lines)
        if union.geom_type=='MultiLineString':
            union=linemerge(union)
        return list(parts(union,'LineString'))
    return [merge(r) for r in roads],list(parts(unary_union(lakes),'Polygon')),merge(rivers)

def points(line):
    pts=[]
    for u,v in line.coords:
        p=[round(u),round(v)]
        if not pts or pts[-1]!=p:
            pts.append(p)
    return pts

def encode(data):
    roads,water,rivers=data
    for tol in (1.1,1.6,2.3,3.3,5.0,8.0):
        def strings(lines):
            for line in lines:
                if line.length>=1.:
                    coords=points(line.simplify(tol,preserve_topology=False))
                    if len(coords)>1:
                        yield coords
        a=[[rank,pts] for rank,r in enumerate(roads) for pts in strings(r)]
        b=[]
        for polygon in water:
            if polygon.area<10*tol:
                continue
            p=polygon.simplify(tol,preserve_topology=True)
            shell=points(p.exterior)
            if len(shell)>3:
                b.append([shell]+[c for c in map(points,p.interiors) if len(c)>3])
        c=list(strings(rivers))
        raw=json.dumps([a,b,c],separators=(',',':')).encode()
        out=base64.b64encode(zlib.compress(raw,9)).decode()
        if len(out)<63500:
            break
    print('Map output lengths',len(a),len(b),len(c),'tolerance',tol,'base64 bytes',len(out))
    for i,start in enumerate(range(0,len(out),4000)):
        print('CTX-'+str(i),out[start:start+4000])

if __name__=='__main__':
    for zoom in (11,10):
        try:
            encode(collect(zoom))
            break
        except Exception as exc:
            print('Context failure',zoom,str(exc)[:300])
            if zoom==10:
                raise
