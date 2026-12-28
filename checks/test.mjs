import {chromium} from 'playwright';
import assert from 'node:assert/strict';
const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']});
const page=await browser.newPage({viewport:{width:1360,height:850},reducedMotion:'reduce'});
page.setDefaultTimeout(30000);
const errors=[];
page.on('pageerror',e=>{console.log('PageError',e);errors.push(e.message)});
page.on('requestfailed',r=>{if(!r.url().includes('tile.openstreetmap'))console.log('RequestFailed',r.url(),r.failure().errorText)});
page.on('console',m=>{if(m.type()==='error'||m.type()==='warning')console.log('Console',m.text().slice(0,300))});
try{
  const resp=await page.goto('https://kenzie.kr/andong',{waitUntil:'domcontentloaded'});
  console.log('PUBLISHED',resp.status(),page.url());
  assert(resp.ok());
  await page.waitForSelector('#world canvas');
  await page.waitForSelector('#pins .current');
  await page.waitForFunction(()=>document.querySelector('#pins .current').style.left!=='');
  console.log('LIVE',await page.title(),await page.locator('#more').innerText());
  for(const [d,c] of [7,7,6].entries()){
    await page.click('#days button[data-d="'+d+'"]');
    assert.equal(await page.locator('#list .entry').count(),c);
    const names=await page.locator('#list .entry strong').allTextContents();
    console.log('STOPS',d+1,names.join(' / '));
    const checked=await page.evaluate(async day=>{
      const {days}=await import(new URL('./trip.js',document.baseURI).href);
      return days[day].map((s,i)=>{
        document.querySelector('#list [data-n="'+i+'"]').click();
        document.querySelector('#tmap').click();
        const link=new URL(document.querySelector('#modal .primary').href);
        const params=link.searchParams,p=days[day][i||1].nav;
        document.querySelector('.x').click();
        return link.protocol==='tmap:' && link.host==='route' && params.get('goalname')===p.name && Number(params.get('goalx'))===p.lng && Number(params.get('goaly'))===p.lat
          && p.lat>36 && p.lat<38 && p.lng>126 && p.lng<130 && document.querySelector('#more strong').textContent===s.title;
      });
    },d);
    console.log('TMAP verified',checked.filter(Boolean).length,'/',c);
    assert.equal(checked.filter(Boolean).length,c);
  }
  await page.click('#list [data-n="1"]');
  await page.click('#more');
  assert((await page.locator('#modal').innerText()).includes('한지'));
  await page.click('.x');
  await page.click('#tmap');
  console.log('NAV',await page.locator('#modal .primary').getAttribute('href'));
  await page.click('.x');
  await page.click('#showRoad');
  await page.waitForSelector('#geo .leaflet-overlay-pane path[stroke="#155bfa"]');
  await page.click('#show3d');
  await page.setViewportSize({width:390,height:844});
  await page.click('#fold');
  await page.click('#list [data-n="5"]');
  await page.click('#tmap');
  assert(decodeURIComponent(await page.locator('#modal .primary').getAttribute('href')).includes('개포상록스타힐스'));
  console.log('Verified 3D, routing, hanji, mobile home navigation');
  assert.equal(errors.length,0);

} finally {await browser.close()}
