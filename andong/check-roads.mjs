import {places} from './places.js';
const legs = ['home-aden','aden-mujumu','mujumu-train','train-market','market-hotel','hotel-park','park-dosan','dosan-galbi','galbi-bridge','bridge-hotel','hotel-hanji','hanji-byeong','byeong-hahoe','hahoe-home'];
for (const leg of legs) {
 const pair = leg.split('-').map(id=>places[id]).map(p=>p.lng+','+p.lat).join(';');
 const url='https://router.project-osrm.org/route/v1/driving/'+pair+'?geometries=polyline&overview=simplified';
 try {
  const res=await fetch(url,{headers:{'User-Agent':'AndongTravelMap/1.0 (https://kenzie.kr/andong/)'},signal:AbortSignal.timeout(11000)});
  if (res.status===429||res.status===403) throw Error('Routing service unavailable');
  const {routes,waypoints}=await res.json();
  if (waypoints.some(p=>p.distance>200)) throw Error('Please check endpoints');
  const {distance,duration,geometry}=routes[0];
  console.log('LEG '+JSON.stringify([leg,distance,duration,geometry]));
 } catch(e) { console.error(e.message);process.exitCode=1;break }
 await new Promise(done=>setTimeout(done,1300));
}
