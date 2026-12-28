"""Offline bake for the Andong diorama. Dependencies: numpy pillow rasterio."""
import base64
import io
import json
import math
import zlib
from concurrent.futures import ThreadPoolExecutor
from urllib.request import Request, urlopen
from pathlib import Path
import numpy as np
from PIL import Image

GRIDS = {
    "detail": dict(w=480, h=420, west=128.435, south=36.455, east=128.91, north=36.79),
    "region": dict(w=300, h=264, west=126.84, south=36.24, east=129.04, north=37.76),
}
AWS = "Terrain Tiles by Mapzen, via AWS Open Data. https://registry.opendata.aws/terrain-tiles/"
COP = "Copernicus DEM GLO-30, European Union, ESA. https://registry.opendata.aws/copernicus-dem/"
ESA = "ESA WorldCover 2021 v200, CC BY 4.0. https://esa-worldcover.org/"
JRC = "European Commission Joint Research Centre, Global Surface Water 1.4. https://global-surface-water.appspot.com/"


def centres(g, n=1):
    x = g['west'] + (np.arange(g['w']*n)+.5)*(g['east']-g['west'])/(g['w']*n)
    y = g['north'] - (np.arange(g['h']*n)+.5)*(g['north']-g['south'])/(g['h']*n)
    return x, y


def tile(index):
    z, i, j = index
    errors = []
    for host in ('s3.amazonaws.com/elevation-tiles-prod', 'elevation-tiles-prod.s3.amazonaws.com'):
        try:
            req = Request(f'https://{host}/terrarium/{z}/{i}/{j}.png',
                          headers={'User-Agent':'AndongRoadTrip/1.0 static artwork'})
            with urlopen(req, timeout=10) as stream:
                rgb = np.asarray(Image.open(io.BytesIO(stream.read())).convert('RGB'), dtype=np.float32)
            if rgb.shape == (256,256,3):
                return rgb[:,:,0]*256 + rgb[:,:,1] + rgb[:,:,2]/256 - 32768
        except Exception as e:
            errors.append(str(e))
    raise RuntimeError(f'Missing DEM {index} {errors}')


def terrarium(g, z):
    x, y = centres(g, 3)
    u = ((x+180)/360 * (256<<z)).astype(int)
    v = ((1-np.arcsinh(np.tan(np.radians(y)))/math.pi)*.5 * (256<<z)).astype(int)
    i0, i1 = u[0]//256, u[-1]//256
    j0, j1 = v[0]//256, v[-1]//256
    indices = [(z,i,j) for j in range(j0,j1+1) for i in range(i0,i1+1)]
    mosaic = np.empty(((j1-j0+1)*256, (i1-i0+1)*256), np.float32)
    with ThreadPoolExecutor(5) as pool:
        for (_,i,j), arr in zip(indices, pool.map(tile, indices)):
            a, b = (i-i0)*256, (j-j0)*256
            mosaic[b:b+256,a:a+256] = arr
    return mosaic[np.ix_(v-j0*256,u-i0*256)].reshape(g['h'],3,g['w'],3).mean(axis=(1,3))


def cog(url, x, y):
    import rasterio
    from rasterio.windows import from_bounds
    with rasterio.Env(GDAL_DISABLE_READDIR_ON_OPEN='EMPTY_DIR', GDAL_HTTP_TIMEOUT='15',
                      GDAL_HTTP_CONNECTTIMEOUT='6', CPL_VSIL_CURL_ALLOWED_EXTENSIONS='.tif'):
        with rasterio.open('/vsicurl/'+url) as src:
            dx, dy = (x[1]-x[0])/2, (y[0]-y[1])/2
            box = (max(src.bounds.left,x[0]-dx), max(src.bounds.bottom,y[-1]-dy),
                   min(src.bounds.right,x[-1]+dx),min(src.bounds.top,y[0]+dy))
            return src.read(1,window=from_bounds(*box,src.transform),out_shape=(len(y),len(x)))


def copernicus(g):
    x,y = centres(g)
    dem = np.empty((len(y),len(x)),np.float32)
    for i in np.unique(np.floor(x).astype(int)):
        for j in np.unique(np.floor(y).astype(int)):
            name = f'Copernicus_DSM_COG_10_N{j:02}_00_E{i:03}_00_DEM'
            url = f'https://copernicus-dem-30m.s3.amazonaws.com/{name}/{name}.tif'
            cols,rows = np.floor(x)==i,np.floor(y)==j
            dem[np.ix_(rows,cols)] = cog(url,x[cols],y[rows])
    return dem


def elevation(key, g):
    z = 11 if key=='detail' else 9
    for zoom in (z,z-1,None):
        try:
            a = terrarium(g,zoom) if zoom else copernicus(g)
            if np.isfinite(a).all() and np.ptp(a)>100:
                print('DEM',key,zoom,round(a.min()),round(a.max()),flush=True)
                return a,AWS if zoom else COP
        except Exception as e:
            print('DEM fallback',key,str(e)[:250],flush=True)
    raise RuntimeError('No elevation source for '+key)


def water(key,g):
    n = 6 if key=='detail' else 5
    x,y = centres(g,n)
    for source in (ESA,JRC):
        try:
            mask = np.zeros((len(y),len(x)),bool)
            if source == ESA:
                for i in np.unique((x//3).astype(int)*3):
                    url = ('https://esa-worldcover.s3.eu-central-1.amazonaws.com/v200/2021/map/'
                           f'ESA_WorldCover_10m_2021_v200_N36E{i:03}_Map.tif')
                    cols = (x//3)*3 == i
                    mask[:,cols] = cog(url,x[cols],y)==80
            else:
                url = ('https://storage.googleapis.com/global-surface-water/downloads2021/occurrence/'
                       'occurrence_120E_40N_v1_4_2021.tif')
                a = cog(url,x,y)
                mask = (a>=50)&(a<=100)
            fill = mask.reshape(g['h'],n,g['w'],n).mean(axis=(1,3))
            if .001 < mask.mean() < .35:
                print('Water',key,source,round(mask.mean(),4),flush=True)
                return fill>=.13,source
        except Exception as e:
            print('Water fallback',key,str(e)[:250],flush=True)
    print('No water raster for',key,'Use vector water.',flush=True)
    return np.zeros((g['h'],g['w']),bool),None


def encode(b):
    return base64.b64encode(b).decode('ascii')


def main():
    out = {'credits':[]}
    with ThreadPoolExecutor(2) as pool:
        hydro = pool.submit(lambda: [water(k,g) for k,g in GRIDS.items()])
        dems = [elevation(k,g) for k,g in GRIDS.items()]
        masks = hydro.result()
    for key,(a,src),(r,hyd) in zip(GRIDS,dems,masks):
        for credit in (src,hyd):
            if credit and credit not in out['credits']:
                out['credits'].append(credit)
        for step in range(1,9):
            grid = np.clip(1+step*np.rint(a/(step*8)),1,255).astype('uint8')
            grid[r]=0
            data = encode(zlib.compress(grid.tobytes(),9))
            if len(data) < (116000 if key=='detail' else 51000):
                break
        out[key] = dict(**GRIDS[key], data=data)
        print('Packed',key,len(data),step*8,'metres',int(r.sum()),'water cells',flush=True)
    buf = json.dumps(out,separators=(',',':')).encode()
    Path('terrain.json').write_bytes(buf)
    payload = encode(buf)
    print('GRID_BYTES',len(buf),len(payload),flush=True)
    for i in range(0,len(payload),4000):
        print('GRID',i//4000,payload[i:i+4000],flush=True)


if __name__=='__main__':
    main()
