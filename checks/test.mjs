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
        const naver=decodeURIComponent(document.querySelector('#modal [href*="map.naver.com"]').href);
        const kakao=decodeURIComponent(document.querySelector('#modal [href*="map.kakao.com"]').href);
        document.querySelector('.x').click();
        return naver.endsWith(p.addr)&&kakao.endsWith(p.lat+','+p.lng)&&link.protocol==='tmap:' && link.host==='route' && params.get('goalname')===p.name && Number(params.get('goalx'))===p.lng && Number(params.get('goaly'))===p.lat
          && p.lat>36 && p.lat<38 && p.lng>126 && p.lng<130 && document.querySelector('#more strong').textContent===s.title;
      });
    },d);
    console.log('TMAP / NAVER / Kakao verified',checked.filter(Boolean).length,'/',c);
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
  const go=async (fragment, title, road)=>{
    await page.evaluate(h=>location.hash=h,fragment);
    await page.waitForFunction(([title,road])=>document.querySelector('#more strong').textContent.includes(title)&&
      document.querySelector('#showRoad').getAttribute('aria-pressed')===String(road)&&!document.querySelector('#modal').open,[title,road]);
  };
  await go('#d1-s5-road','맘모스베이커리',true);
  await page.click('#tmap');
  assert(decodeURIComponent(await page.getAttribute('#modal [href*="map.naver.com"]','href')).endsWith('퇴계로 66'));
  await go('#d3-s2','안동한지',false);
  await go('#d1-s2-road','아덴',true);
  console.log('PASS: same-tab shared 3D + road links and parking destination');
  for(const [width,height] of [[667,375],[844,390],[568,320]]){
    await page.setViewportSize({width,height});
    await page.waitForFunction(()=>{const stage=document.querySelector('#stage').getBoundingClientRect();
      const route=document.querySelector('#geo path[stroke="#155bfa"]').getBoundingClientRect();
      return stage.height===innerHeight&&stage.x>200&&route.width>30&&route.height>30&&
      route.left>stage.left&&route.right<stage.right&&route.top>stage.top&&route.bottom<stage.bottom});
    console.log('LANDSCAPE',width,height,'PASS');
  }
  await page.click('#show3d');
  await page.click('#fold');
  await page.click('#list [data-n="3"]');
  assert((await page.locator('#more').innerText()).includes('월영열차'));
  await page.setViewportSize({width:390,height:844});
  await go('#d1-s6','중앙찜닭',false);
  const seek=async n=>page.evaluate(x=>{let r=document.querySelector('#seek');r.value=x;r.dispatchEvent(new Event('input'))},n);
  const kind=async()=>page.getAttribute('#transport','data-kind');
  await seek(0);assert.equal(await kind(),'walk');
  await page.click('#replay');await page.waitForFunction(()=>+document.querySelector('#seek').value>55);
  await page.click('#replay');
  await seek(600);
  await page.waitForTimeout(280);
  await page.evaluate(()=>document.fonts.ready);
  const frame=await page.screenshot({type:'jpeg',quality:77});
  let ix=0;for(const str of frame.toString('base64').match(/.{1,5000}/g))console.log('SHOT-'+ix+++' '+str);
  await page.click('#follow');await page.click('#turn');await page.click('#compass');
  await go('#d1-s5','맘모스',false);await seek(90);assert.equal(await kind(),'car');await seek(900);assert.equal(await kind(),'walk');
  await go('#d3-s5','삼신당',false);await seek(140);assert.equal(await kind(),'bus');await seek(900);assert.equal(await kind(),'walk');
  console.log('PASS Q5, couple, shuttle, play/pause, scrubbing, rotate, follow, fonts',await page.evaluate(()=>[...document.fonts].filter(f=>f.status==='loaded').map(f=>f.family).slice(0,5)));
  const check=await page.evaluate(async()=>{
    const {days}=await import(new URL('./trip.js?v=pixel',document.baseURI).href);
    const stops=days.flat().filter(s=>s.road),parts=days.flat().flatMap(s=>s.motion);
    return [stops.length,stops.every(s=>s.motion.some(p=>p.kind==='car'&&p.points===s.road.points)),parts.filter(l=>l.kind==='walk').length,parts.filter(l=>l.kind==='bus').length,parts.every(p=>p.points.length>1),document.querySelectorAll('#world canvas').length]
  });
  assert.deepEqual(check,[14,true,7,1,true,3]);console.log('PASS routes',check);
  assert.equal(errors.length,0);

} finally {await browser.close()}
