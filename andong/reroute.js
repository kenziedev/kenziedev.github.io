// Browser-only routing for newly edited legs. OSM contributors / OSRM.
// Send coordinates only; never include labels, notes, or the shared itinerary.
const servers = {
  car: 'https://router.project-osrm.org/route/v1/driving/',
  walk: 'https://routing.openstreetmap.de/routed-foot/route/v1/driving/'
};
const storeKey = 'andong:osrm:v1';
const ttl = 7 * 86400000;
let queued = Promise.resolve(), nextRequest = 0, cached;

const validPoint = p => Array.isArray(p) && p.length === 2 &&
  Number.isFinite(p[0]) && Math.abs(p[0]) <= 90 &&
  Number.isFinite(p[1]) && Math.abs(p[1]) <= 180;
const coordinate = p => p[1].toFixed(6) + ',' + p[0].toFixed(6);
function distance(a, b) {
  const r = Math.PI / 180;
  const h = Math.sin((a[0]-b[0])*r/2)**2 +
    Math.cos(a[0]*r)*Math.cos(b[0]*r)*Math.sin((a[1]-b[1])*r/2)**2;
  return 12742000 * Math.asin(Math.sqrt(Math.min(1, h)));
}
function usable(route, start, end, kind) {
  const p = route?.points;
  const tolerance = kind === 'walk' ? 80 : 250;
  return Array.isArray(p) && p.length >= 2 && p.length < 50000 && p.every(validPoint) &&
    distance(start,p[0]) <= tolerance && distance(end,p[p.length-1]) <= tolerance &&
    Number.isFinite(route.meters) && route.meters > 0 &&
    Number.isFinite(route.minutes) && route.minutes > 0 && route.estimated === false;
}
function get(key, a, b, kind) {
  if (!cached) {
    try {
      const saved = JSON.parse(localStorage.getItem(storeKey) || '[]');
      cached = Array.isArray(saved) ? saved.slice(-24) : [];
    } catch { cached = []; }
  }
  const hit = cached.find(entry => entry?.key === key && entry.expires > Date.now());
  return usable(hit?.route, a, b, kind) ? hit.route : null;
}
function save(key, route) {
  cached = cached.filter(e => e?.key !== key && e?.expires > Date.now()).slice(-23);
  cached.push({key, expires:Date.now()+ttl, route});
  try {
    let serialized = JSON.stringify(cached);
    while (serialized.length > 420000 && cached.length > 1) {
      cached.shift();
      serialized = JSON.stringify(cached);
    }
    if (serialized.length <= 420000) localStorage.setItem(storeKey, serialized);
  } catch { /* Private browsing and storage quotas do not block a trip. */ }
}

async function query(url, signal, a, b, kind) {
  const controller = new AbortController();
  const cancel = () => controller.abort();
  signal?.addEventListener('abort', cancel, {once:true});
  const timeout = setTimeout(cancel, 6500);
  try {
    const response = await fetch(url, {
      signal: controller.signal, credentials: 'omit', referrerPolicy: 'origin', redirect: 'error'
    });
    if (response.status === 429) nextRequest = Date.now() + 60000;
    if (!response.ok) return null;
    const data = await response.json();
    const leg = data.routes?.[0];
    if (data.code !== 'Ok' || leg?.geometry?.type !== 'LineString') return null;
    const route = {
      points:leg.geometry.coordinates.map(([lng,lat]) => [lat,lng]),
      meters:leg.distance, minutes:Math.ceil(leg.duration/60), estimated:false
    };
    return usable(route,a,b,kind) ? route : null;
  } catch { return null; }
  finally {
    clearTimeout(timeout);
    signal?.removeEventListener('abort', cancel);
  }
}

export async function routePair(from, to, kind, {signal} = {}) {
  const a = [from?.lat,from?.lng], b = [to?.lat,to?.lng];
  if (!validPoint(a) || !validPoint(b) || (kind !== 'car' && kind !== 'walk'))
    throw new TypeError('Invalid route coordinates or travel mode');
  const check = () => { if (signal?.aborted) throw new DOMException('Route cancelled','AbortError'); };
  check();
  const direct = distance(a,b);
  if (direct < 0.1) return {points:[a,b],meters:0,minutes:0,estimated:false};
  const fallback = {
    points:[a,b], meters:Math.round(direct), estimated:true,
    minutes:Math.max(1,Math.ceil(direct/(kind==='walk'?70:600)))
  };
  const coords = coordinate(a)+';'+coordinate(b);
  const key = kind+' '+coords;
  const hit = get(key,a,b,kind);
  if (hit) return hit;
  const url = servers[kind]+coords+'?overview=full&geometries=geojson&steps=false';

  // Serialize edits, recheck cache after waiting, and stay below one request/sec.
  const deadline = Date.now() + (signal ? 40000 : 11000);
  const run = queued.then(async () => {
    check();
    const ready = get(key,a,b,kind);
    if (ready) return ready;
    const wait = nextRequest - Date.now();
    if (Date.now() > deadline || wait > 1200 || globalThis.navigator?.onLine === false) return fallback;
    await new Promise(resolve => setTimeout(resolve, Math.max(100,wait)));
    check();
    nextRequest = Date.now()+1100;
    const route = await query(url,signal,a,b,kind);
    check();
    if (route) save(key,route);
    return route || fallback;
  });
  queued = run.catch(() => {});
  if (!signal) return run;
  return new Promise((resolve,reject) => {
    const abort = () => reject(new DOMException('Route cancelled','AbortError'));
    signal.addEventListener('abort',abort,{once:true});
    run.then(resolve,reject).finally(()=>signal.removeEventListener('abort',abort));
  });
}
