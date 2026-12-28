import {chromium} from 'playwright';
import assert from 'node:assert/strict';
const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']});
const page=await browser.newPage({viewport:{width:1360,height:850},reducedMotion:'reduce'});
page.setDefaultTimeout(14000);
const errors=[];
page.on('pageerror',e=>{console.log('PageError',e);errors.push(e.message)});
page.on('requestfailed',r=>{if(!r.url().includes('tile.openstreetmap'))console.log('RequestFailed',r.url(),r.failure().errorText)});
page.on('console',m=>{if(m.type()==='error'||m.type()==='warning')console.log('Console',m.text().slice(0,300))});
const shot=async name=>{
  const buf=await page.screenshot({type:'jpeg',quality:73});
  let i=0;for(const s of buf.toString('base64').match(/.{1,5000}/g)) console.log('SCREEN-'+name+'-'+i+++' '+s);
};
try{
  await page.goto('http://127.0.0.1:8090/',{waitUntil:'load'});
  await page.waitForSelector('#world canvas');
  await page.evaluate(()=>document.fonts.ready);
  await shot('desktop');
  console.log('Title',await page.title());
  for(const width of [390,1360]){
    await page.setViewportSize({width,height:width===390?844:850});
    for(const [day,number] of [7,7,6].entries()){
      await page.click('#days button[data-d="'+day+'"]');
      console.log('QA',width,day+1,await page.locator('#summary').textContent());
      if(width===390&&day===0)await shot('mobile');
      if(width===390&&day===1){
        await shot('second');
        await page.click('#pins [data-n="0"]');
        assert(page.url().endsWith('#d2-s7'));
        await page.click('#pins [data-n="6"]');
        assert(page.url().endsWith('#d2-s1'));
      }
      assert.equal(await page.locator('#list .entry').count(),number);
      if(width===1360&&day===2)await shot('third');
      if(width===390)await page.click('#fold');
      await page.click('#list [data-n="1"]');
      await page.click('#next');
      await page.click('#prev');
      await page.click('#more');
      await page.click('.x');
      await page.click('#tmap');
      const link=await page.getAttribute('#modal .primary','href');
      assert(link.startsWith('tmap://route?goalname=')&&link.includes('goalx=')&&link.includes('goaly='));
      await page.click('.x');
      await page.click('#zoomIn');await page.click('#zoomOut');await page.click('#fit');
      await page.click('#pins [data-n="3"]');
      await page.click('#showRoad');
      await page.waitForSelector('#geo .leaflet-overlay-pane path[stroke="#155bfa"]');
      if(day===2&&width===390){await page.waitForSelector('.leaflet-tile-loaded',{state:'attached'});await shot('road')}
      await page.click('#fit');await page.click('#show3d');
      await page.waitForSelector('#world canvas');
    }
  }
  assert.equal(errors.length,0);
  console.log('OK All views');
} catch(e){await shot('fail');throw e}
finally{await browser.close()}
