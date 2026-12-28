"""Read a few OSRM pedestrian routes for the itinerary, in WGS84."""
import json,time,requests
p=json.loads(open("andong/places.js").read().split(" = ")[1].strip().rstrip(';'))
p['bus']={'lat':36.540238,'lng':128.520823}
for a,b in [('hahoe','bus'),('bus','wish')]:
    time.sleep(1.3)
    try:
        def coord(name): return str(p[name]['lng'])+','+str(p[name]['lat'])
        r=requests.get(('https://router.project-osrm.org/route/v1/driving/' if a=='hahoe' else 'https://routing.openstreetmap.de/routed-foot/route/v1/driving/')+coord(a)+';'+coord(b),params={'overview':'full','geometries':'geojson'},headers={'User-Agent':'AndongWinterMap/1.0 (+https://kenzie.kr/andong/)'},timeout=12)
        r.raise_for_status()
        g=r.json()['routes'][0]
        pts=[[round(y,6),round(x,6)] for x,y in g['geometry']['coordinates']]
        print('WALKPATH',a+'-'+b,g['distance'],json.dumps(pts,separators=(',',':')))
    except Exception as e: print('Foot failure',a,b,str(e)[:190])
