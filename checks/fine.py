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

from shapely.geometry import LineString
RANK.update(minor=3,residential=3,service=4,living_street=4,unclassified=3,path=5,pedestrian=5,track=5,footway=5)
def fine():
    z=14
    centers=[(128.729,36.565,1),(128.812,36.698,0),(128.52,36.54,1),(128.74,36.565,0),(128.676,36.52,0),(128.55,36.58,0)]
    tiles=set()
    for lon,lat,r in centers:
        tx=int((lon+180)*(2**z)/360)
        ty=int((1-math.asinh(math.tan(math.radians(lat)))/math.pi)*.5*(2**z))
        for i in range(tx-r,tx+r+1):
            for j in range(ty-r,ty+r+1):tiles.add((z,i,j))
    roads=[];stops=[]
    with ThreadPoolExecutor(3) as pool:
        for (_,x,y),tile in pool.map(fetch,sorted(tiles)):
            for layer in ('transportation','poi','public_transportation','transportation_name'):
                if layer not in tile:continue
                e=tile[layer]['extent']
                def proj(u,v):
                    a=(x+u/e)/(2**z)*360-180
                    b=math.degrees(math.atan(math.sinh(math.pi*(1-2*(y+v/e)/(2**z)))))
                    return [round((a-W)*65536/(E-W)),round((N-b)*65536/(N-S))]
                for f in tile[layer]['features']:
                    p=f['properties'];cls=p.get('class','')
                    g=shape(f['geometry'])
                    if g.geom_type=='Point':
                        a,b=proj(g.x,g.y)
                        if a<14500 and '하회' in p.get('name',''):
                            print('Hahoe',p.get('name'),cls,p.get('subclass'),round(W+a*(E-W)/65536,6),round(N-b*(N-S)/65536,6))
                        continue
                    if layer!='transportation' or cls not in RANK:continue
                    for l in parts(g.intersection(box(0,0,e,e)),'LineString'):
                        q=[proj(u,v) for u,v in l.simplify(5).coords]
                        if len(q)>1:roads.append([RANK[cls],q])
    raw=json.dumps(roads,separators=(',',':')).encode()
    out=base64.b64encode(zlib.compress(raw,9)).decode()
    print('Fine network',len(tiles),len(roads),len(out))
    for i,start in enumerate(range(0,len(out),4000)):
        print('FINE-'+str(i),out[start:start+4000])
fine()
