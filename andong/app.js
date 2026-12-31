import {days,dates,tel,refs,isoDates,rows,build,prepare,fresh,localPlan,snapshot,decode,escape as h,isDefault,fuelStops} from './trip.js?v=together2';
import {openEditor} from './planner.js?v=together2';
import {connect,newToken,recent} from './together.js?v=together2';
const $=id=>document.getElementById(id);
const icons={
 cube:'M12 2 3 7v10l9 5 9-5V7zM3 7l9 5 9-5m-9 5v10',
 map:'M2 5 9 2.5l6 3L22 3v16l-7 2.5-6-3L2 21zM9 2.5v16M15 5.5v16',
 share:'M12 3v12M7 8l5-5 5 5M5 11H3v9h18v-9h-2',
 up:'m6 15 6-6 6 6',plus:'M5 12h14M12 5v14',minus:'M5 12h14',
 fit:'M3 9V4h5m8 0h5v5m0 6v5h-5m-8 0H3v-5M14 12a2 2 0 1 0-4 0 2 2 0 1 0 4 0',
 info:'M22 12a10 10 0 1 0-20 0 10 10 0 1 0 20 0M12 11v5M12 7.8v.1',
 play:'M6 4v16l14-8Z',pause:'M8 5v14m8-14v14',
 car:'M3 11l2.3-6h13.4L21 11v7H3zM3 11h18M6 18v2m12-2v2M6.5 14.5h1m9 0h1',
 next:'m9 5 7 7-7 7',prev:'m15 5-7 7 7 7',
 clock:'M21 12a9 9 0 1 0-18 0 9 9 0 1 0 18 0M12 6.5v6l4 2',
 walk:'M15 4a1.6 1.6 0 1 0-3.2 0 1.6 1.6 0 1 0 3.2 0M6 12l2-4 4-1 3 4 4 1M12 8l-2 6 4 3 1 5m-5-8-2 4-4 3',
 pin:'M20 10c0 6-8 12-8 12S4 16 4 10a8 8 0 1 1 16 0M14.5 10a2.5 2.5 0 1 0-5 0 2.5 2.5 0 1 0 5 0',
 route:'M5 4h12a3.5 3.5 0 0 1 0 7H7a4 4 0 0 0 0 8h12m-3-3 3 3-3 3',
 copy:'M9 9h12v12H9ZM15 6V3H3v12h3',arrow:'M4 10 21 3l-7 17-2-8Z',
 close:'m5 5 14 14M5 19 19 5',external:'M13 4h7v7M20 4 9 15M9 5H4v15h15v-5',
 phone:'M8 3H4Q2 4 4 10q3 8 11 10 5 2 6-1v-4l-5-2-2 2q-4-2-6-6l2-2Z',
};
const icon=id=>'<svg class="ico" aria-hidden="true" viewBox="0 0 24 24"><path d="'+icons[id]+'"/></svg>';
document.querySelectorAll('[data-i]').forEach(el=>el.outerHTML=icon(el.dataset.i));
const mobile=()=>matchMedia('(max-width:760px), (max-width:1100px) and (max-height:520px)').matches;
const total=d=>days[d].reduce((a,s)=>a+(s.road?.km||0),0).toFixed(1);
const time=min=>min<60?min+'분':Math.floor(min/60)+'시간'+(min%60?' '+min%60+'분':'');
const travel=s=>s.walk||(!s.road?'출발 지점':s.long?'약 3시간 30분':'약 '+time(s.road.min));
const leg=s=>s.estimated?'경로 미확인 · 직선 표시':s.road?s.road.km.toFixed(1)+' km · '+travel(s):travel(s);
const current=()=>days[day][pos],encode=encodeURIComponent;
let initialArea=!location.hash,day=0,pos=1,mapMode=false,engine,playing=false,timer,idToast,webglFailed=false;
let sharedToken=location.hash.split('~')[1]||'';
let warning='',room=null,version=0,pending=null,connected=false,roomError='';
function syncStatus(ok){
 connected=ok;
 $('share').dataset.sync=ok?'on':'off';
 $('share').title=ok?'함께 편집 중 · 링크 공유':'연결 재시도 중';
 if($('syncStatus'))$('syncStatus').textContent=ok?'함께 편집 중':'연결 재시도 중'
}
function accept(revision){
 version=revision.version;room.remember(revision);syncStatus(true)
}
function goPrivate(){
 history.replaceState(null,'',location.pathname+location.search);location.reload()
}
async function initialize(){
 let list=localPlan();
 if(sharedToken.startsWith('live.')){
  $('loading').textContent='공동 일정을 불러오고 있어요…';
  try{
   room=await connect(sharedToken);
   const revision=await room.read();
   list=revision.list;accept(revision)
  }catch(e){
   const last=await room?.cached();
   if(last){
    version=last.version;list=last.list;syncStatus(false);
    warning='연결을 재시도하고 있어요. 마지막으로 확인한 일정이에요.'
   }else{
    room=null;roomError=e.message;list=fresh()
   }
  }
 }else if(sharedToken){
  try{list=sharedToken==='default'?fresh():decode(sharedToken)}catch{sharedToken='';history.replaceState(null,'',location.href.split('~')[0]);warning='공유 링크가 손상되어 내 일정을 열었어요.'}
 }
 let n=0;
 await build(list,undefined,()=>{$('loading').textContent='이동 경로 확인 중 · '+(++n)+' / '+list.length});
 $('loading').textContent='눈 덮인 안동으로 가는 중…';
}
function shareUrl(live=!!room){
 return location.href.split('~')[0]+'~'+(live?room.token:isDefault()?'default':snapshot())
}
function dayStart(d){
  if(d!==0)return 0;
  const cafe=days[d].findIndex(s=>s.id==='aden');
  return cafe>0&&days[d].slice(0,cafe).every(s=>s.transit)?cafe:Math.min(1,days[d].length-1)
}
function openSharedStop(){
  if((location.hash.split('~')[1]||'')!==sharedToken&&(room||location.hash.includes('~'))){location.reload();return}
  const hash=/^#(v[23]-)?d(\d+)-s(\d+)(-road)?$/.exec(location.hash.split('~')[0]);
  const d=hash?Math.min(days.length,Math.max(1,+hash[2]))-1:0;
  let n=hash?+hash[3]:dayStart(d)+1;
  if(hash&&d===0&&isDefault()){
    if(!hash[1]&&n>=6)n++; // Before the gelato stop.
    if(hash[1]!=='v3-'&&n>=2)n+=2; // Before the two highway waypoints.
  }
  const i=Math.min(days[d].length,Math.max(1,n))-1;
  if($('modal').open)$('modal').close();
  mapMode=webglFailed||!!hash?.[4];
  initialArea=!hash;selectDay(d,i,initialArea);
}
let geo,paths,extent,focusBounds;
const api={days,world:$('world'),pins:$('pins'),needle:$('needle'),margins,stop,fail,pick:pickPin,cluster,details:()=>details(false),done:advanceDay,toast};
function margins(){
  document.documentElement.style.setProperty('--sheet',$('detail').offsetHeight+'px');
  if(mobile())return {left:9,right:42,top:mapMode?72:100,bottom:mapMode?34:90};
  return {left:$('panel').getBoundingClientRect().right+10,right:74,top:mapMode?119:93,bottom:$('detail').offsetHeight+(mapMode?50:109)}
}
function toast(s){
  $('toast').textContent=s;$('toast').classList.add('open');clearTimeout(idToast);
  idToast=setTimeout(()=>$('toast').classList.remove('open'),3200)
}
async function copy(t,note){
  try{await navigator.clipboard.writeText(t);toast(note);return true}
  catch{const a=document.createElement('textarea');a.value=t;($('modal').open?$('modal'):document.body).append(a);a.select();const ok=document.execCommand('copy');a.remove();if(ok)toast(note);else window.prompt('아래 내용을 복사해 주세요.',t);return ok}
}
function setList(open){
  document.body.classList.toggle('openlist',open);$('shade').hidden=!open;
  $('fold').setAttribute('aria-expanded',open);$('fold').setAttribute('aria-label',open?'일정표 닫기':'일정표 열기');
  if(open)reveal()
}
function reveal(){
  const item=$('list').querySelector('.selected');
  if(!item)return;
  const box=$('list'),diff=item.getBoundingClientRect().top-box.getBoundingClientRect().top;
  if(diff<0||diff+item.offsetHeight>box.clientHeight)box.scrollTop+=diff-box.clientHeight/2+item.offsetHeight/2
}
function showDay(){
  const fmt=d=>d.replaceAll('-','. ');
  document.querySelector('header p').textContent=fmt(isoDates[0])+(days.length===1?'':' — '+fmt(isoDates.at(-1)));
  $('days').classList.toggle('many',days.length>3);
  $('play').disabled=days[day].length===1;
  document.body.classList.toggle('single',days[day].length===1);
  $('editPlan').classList.toggle('modified',!isDefault());
  $('editPlan').title=room?'공동 일정 편집':sharedToken?'공유받은 일정 편집':'일정 편집';
  $('days').innerHTML=dates.map((d,i)=>'<button data-d="'+i+'" aria-pressed="'+(i===day)+'"><strong>'+(i+1)+'일차</strong><span>'+d+'</span></button>').join('');
  const stops=days[day];
  $('count').textContent=stops.length;
  $('days').querySelector('[aria-pressed="true"]')?.scrollIntoView({block:'nearest',inline:'nearest'});
  $('list').innerHTML=stops.map((s,i)=>`<button data-n="${i}" class="entry">
     <span class="num">${i+1}</span><span class="text"><span class="when">${s.time}<em>${s.kind}</em></span>
     <strong>${h(s.title)}</strong></span>${icon('next')}</button>`).join('');
  $('summary').innerHTML=`${icon('car')}<span>하루 주행 거리</span><b>${stops.some(s=>s.estimated)?'경로 미확인':total(day)+' km'}</b>`;
}
function updatePlay(){
  $('play').innerHTML=icon(playing?'pause':'play')+(playing?'일시정지':'동선 재생');
  $('play').setAttribute('aria-pressed',playing);engine?.play(playing);
  $('share').innerHTML=icon(playing?'pause':'share')+(playing?'':'<span>'+(room?'공동 일정':'공유')+'</span>');
  $('share').setAttribute('aria-label',playing?'일시정지':room?'공동 일정 공유':'여행 일정 공유')
}
function stop(){clearTimeout(timer);playing=false;engine?.pause();updatePlay()}
function advanceDay(){
  if(!playing)return;
  if(pos===days[day].length-1){stop();return}
  timer=setTimeout(()=>pick(pos+1,true),600);
}
function play(){
  if(playing){stop();return}if(days[day].length<2)return
  setList(false);playing=true;updatePlay();
  if(!mapMode&&engine){pick(1,true);return}
  const next=()=>{if(pos===days[day].length-1)return stop();pick(pos+1,true);timer=setTimeout(next,3300)};
  pick(0,true);timer=setTimeout(next,1400);
}
function cluster(indices){
  dialog('<div class="kicker">'+(day+1)+'일차</div><h2>가까운 장소</h2><div id="nearby">'+indices.slice().sort((a,b)=>a-b).map(i=>{
    const s=days[day][i];
    return '<button data-stop="'+i+'"><b>'+(i+1)+'</b><span>'+s.time+' '+h(s.title)+'</span>'+icon('next')+'</button>'
  }).join('')+'</div>');
  $('nearby').onclick=e=>{const b=e.target.closest('[data-stop]');if(!b)return;$('modal').close();pick(+b.dataset.stop)}
}
function matches(i){
 const a=days[day][i].place;
 return days[day].map((s,j)=>s.place.lat===a.lat&&s.place.lng===a.lng?j:-1).filter(j=>j>=0)
}
function hidePin(i){
 const ids=matches(i);return i!==(ids.includes(pos)?pos:ids[0])
}
function pickPin(i){
 const group=matches(i);
 if(group.length>1){cluster(group);return}
 if(i===pos){details(false);return}
 pick(i)
}
function marker(i,s,active){
  const n=matches(i).map(v=>v+1).join('·');
  return `<button class="mapPin${active?' current':''}" data-n="${i}" aria-label="${n} ${h(s.title)}" ${active?'aria-current="step"':''}><span>${n}</span><b>${h(s.label)}</b></button>`
}
function pins(){
  $('pins').innerHTML=days[day].map((s,i)=>hidePin(i)?'':marker(i,s,i===pos)).join('')
}
const tmUrl=p=>'tmap://route?goalname='+encode(p.name)+'&goalx='+p.lng+'&goaly='+p.lat;
const kakao=p=>'https://map.kakao.com/link/to/'+encode(p.name)+','+p.lat+','+p.lng;
const naver=p=>'https://map.naver.com/p/search/'+encode(p.id==='custom'&&!p.addr.includes(' ')?p.name:p.addr);
function launch(p){
  if(!/Android|iP(hone|od|ad)/i.test(navigator.userAgent)&&!(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1)){
    details(true);return
  }
  const fallback=setTimeout(()=>{if(!document.hidden)details(true)},1550);
  document.addEventListener('visibilitychange',()=>clearTimeout(fallback),{once:true});
  location.href=tmUrl(p);
}
function useNextStop(){
 return pos===0&&days[day].length>1&&['출발','체크아웃'].includes(current().kind)
}
function infoCard(){
  const s=current(),start=useNextStop(),target=start?days[day][1]:s;
  const dest=target.nav,parking=dest.parking;
  const address=parking?dest:s.place;
  const line=parking?dest.name+' · '+dest.addr.replace(/^경북 안동시 /,''):address.addr;
  $('detail').innerHTML=`<div class="detailMain">
    <div class="caption"><b>${s.time}</b><em>${s.kind}</em><span></span>${icon(s.walk?'walk':'car')}${leg(s)}</div>
    <button class="title" id="more" aria-label="${h(s.title)} 상세 정보"><strong>${h(s.title)}</strong>${icon('next')}</button>
    <p>${h(s.desc)}</p>
    <button class="address" id="copyAddr" title="${parking?'주차장 ':''}주소 복사" aria-label="${h(line)} 주소 복사">${parking?'<b class="parkBadge">P</b>':icon('pin')}<span>${h(line)}</span>${icon('copy')}</button>
    </div><div class="actions"><div class="pager"><button id="prev" aria-label="이전 일정" ${day===0&&pos===0?'disabled':''}>${icon('prev')}</button>
    <span>${pos+1} <i>/ ${days[day].length}</i></span><button id="next" aria-label="다음 일정" ${day===days.length-1&&pos===days[day].length-1?'disabled':''}>${icon('next')}</button></div>
    <button class="primary" id="tmap" aria-label="T맵으로 ${h(dest.name)} 길안내">${icon('arrow')}${parking?'T맵 주차장':start?'다음 장소 T맵':'T맵 길안내'}</button></div>`;
  $('more').onclick=()=>details(false);$('copyAddr').onclick=()=>copy(address.addr,parking?'주차장 주소를 복사했어요':'주소를 복사했어요');
  $('tmap').onclick=()=>{stop();launch(dest)};
  $('prev').onclick=()=>step(-1);$('next').onclick=()=>step(1);
}
function dialog(html){
  stop();
  $('modal').querySelector('section').innerHTML='<button class="square x" aria-label="닫기">'+icon('close')+'</button>'+html;
  $('modal').querySelector('.x').onclick=()=>$('modal').close();
  if(!$('modal').open)$('modal').showModal()
}
function details(help){
  const s=current(),target=useNextStop()?days[day][1]:s,p=target.nav;
  const other=s.id!==p.id||s.place.lat!==p.lat||s.place.lng!==p.lng,phone=tel[s.id];
  const start=pos?days[day][pos-1].label:s.label;
  const ref=refs[s.id]||(['mammoth','ricecake','hotel','ssam','obok','riverside','mandu','buyong','yeonmi'].includes(s.id)?refs.trip:null);
  const note=useNextStop()?'출발 일정에서는 다음 목적지로 안내해요.':other&&p.parking?
   (s.id==='wish'?'주차장에서 셔틀과 도보로 이동해요.':s.walk?'같은 주차장에 차를 두고 걸어요.':'주차 후 걸어서 이동해요.'):'';
  const parkInfo=p.id==='park'?'입구 주차장의 지도상 위치예요. 서부리 172-1을 확인하세요.':
   p.id==='center'?'유료 · 09~22시 · 최초 30분 500원, 이후 10분당 200원':'';
  dialog(`<div class="kicker">${day+1}일차 · ${s.time} &nbsp; ${s.kind}</div>
    <h2>${help?'T맵 길안내':h(s.title)}</h2>
    <p>${help?'스마트폰에서 이 일정을 열면 T맵 앱으로 연결돼요. 앱이 열리지 않으면 목적지 주소를 복사하거나 아래 지도를 이용하세요.':h(s.info)}</p>
    ${!help&&s.note&&s.note!==s.info?'<p class="noteText">'+h(s.note)+'</p>':''}
    ${!help&&ref?'<a class="inline" href="'+ref[1]+'" target="_blank" rel="noopener noreferrer">'+ref[0]+' '+icon('external')+'</a>':''}
    ${!help?'<button id="editOne" class="inline">이 일정 편집</button>':''}
    ${s.id==='hanji'&&!help?`<div class="pair">
      <a target="_blank" rel="noopener noreferrer" href="https://andonghanji.com/board/bbs/board.php?bo_table=eventbo&amp;year=${s.date.slice(0,4)}&amp;month=${Number(s.date.slice(5,7))}&amp;sc_no=">예약 현황 확인 ${icon('external')}</a>
      <a target="_blank" rel="noopener noreferrer" href="https://andonghanji.com/board/bbs/write.php?bo_table=eventbo&amp;f_date=${s.date.replaceAll('-','')}">체험 신청 ${icon('external')}</a></div>`:''}
    ${!help&&phone?'<a class="inline" href="tel:'+phone+'">'+icon('phone')+phone+'</a>':''}
    ${!help&&fuelStops.includes(s.id)?'<div class="diesel"><b>경유 비교 · 12월 30일 조회</b><p>서울만남의광장 1,605원 또는 1,788원/L<br>용인 1,764원/L · 여주 1,756원/L</p><p>서울은 조회처마다 달라요. 출발 전 가격을 확인하세요. 서울이 1,605원이면 50L에 여주보다 7,550원 저렴해요.</p><button class="inline" id="swapFuel">'+(s.id==='mannam'?'여주 주유소로 변경':'서울만남의광장으로 변경')+' '+icon('next')+'</button></div>':''}
    <div class="routeInfo"><small>${!pos&&!useNextStop()?'선택한 장소':h(start)+' → '+h(target.label)}</small><strong>${leg(target)}</strong>
    ${target.extraWalk&&!target.estimated?'<p>주차장 연결 도보 '+target.extraWalk+' m 포함</p>':''}
    ${target.estimated?'<p class="note">길을 불러오지 못했어요. 점선은 방향만 표시해요. T맵에서 길을 확인하세요.</p>':''}
    <p>${p.parking?'<b class="parkBadge">P</b> ':''}<b>${h(p.name)}</b><br>${h(p.addr)}</p>${parkInfo?'<p class="note">'+parkInfo+'</p>':''}${note?'<p class="note">'+note+'</p>':''}
    ${p.parking&&other&&!useNextStop()?'<p class="note">방문지 · '+h(s.place.name)+'<br>'+h(s.place.addr)+'</p>':''}</div>
    <div class="pair"><button id="copyDest">${icon('copy')}주소 복사</button><a target="_blank" rel="noopener" href="${naver(p)}">네이버 지도 ${icon('external')}</a></div>
    <div class="pair"><a href="${kakao(p)}" target="_blank" rel="noopener">카카오맵 ${icon('external')}</a><a class="primary" href="${tmUrl(p)}">${icon('arrow')}T맵 열기</a></div>
    ${help?'<button class="inline" id="copyLink">'+(room?'공동 편집 링크 복사':'이 일정 링크 복사')+'</button>':''}`);
  if($('editOne'))$('editOne').onclick=()=>{$('modal').close();edit(true)};
  if($('swapFuel'))$('swapFuel').onclick=()=>{$('modal').close();edit(true,s.id==='mannam'?'fuel':'mannam')};
  $('copyDest').onclick=()=>{copy(p.addr,'목적지 주소를 복사했어요');$('copyDest').textContent='복사 완료'};
  if(help)$('copyLink').onclick=()=>{copy(shareUrl(),'링크를 복사했어요');$('copyLink').textContent='링크 복사 완료'}
}
function pick(i,auto=false,animate=true,area=false){
  initialArea=area;if(!auto)stop();
  if(i<0||i>=days[day].length)return;
  pos=i;
  document.querySelectorAll('.entry').forEach((el,n)=>{
    el.classList.toggle('selected',n===pos);if(n===pos)el.setAttribute('aria-current','step');else el.removeAttribute('aria-current')
  });
  setList(false);reveal();infoCard();pins();
  $('show3d').setAttribute('aria-pressed',!mapMode);$('showRoad').setAttribute('aria-pressed',mapMode);
  document.body.classList.toggle('road',mapMode);
  $('geo').hidden=!mapMode;
  if(mapMode){engine?.hide();drawGeo()}
  else engine?.show(day,pos,animate,area);
  history.replaceState(null,'','#v3-d'+(day+1)+'-s'+(pos+1)+(mapMode?'-road':'')+(sharedToken?'~'+sharedToken:''));
}
function selectDay(d,i=dayStart(d),area=true){day=d;showDay();pick(Math.min(i,days[d].length-1),false,false,area)}
function step(n){
  const i=pos+n;
  if(i<0&&day>0)selectDay(day-1,days[day-1].length-1);
  else if(i===days[day].length&&day<days.length-1)selectDay(day+1,0);
  else if(i>=0&&i<days[day].length)pick(i)
}
// Keep listeners on the persistent card. The inner buttons are replaced on each step.
function enableCardSwipe(card){
 let start;
 function reset(){
  start=null;
  delete card.dataset.swipe;
  card.style.removeProperty('--slide')
 }
 card.addEventListener('touchstart',e=>{
  reset();
  if(e.touches.length!==1||!mobile())return;
  const t=e.touches[0];
  start={x:t.clientX,y:t.clientY,id:t.identifier,stop:current(),drag:false}
 },{passive:true});
 card.addEventListener('touchmove',e=>{
  if(!start)return;
  const t=e.touches[0];
  if(e.touches.length!==1||t.identifier!==start.id||start.stop!==current())return reset();
  const dx=t.clientX-start.x,dy=t.clientY-start.y;
  if(!start.drag){
   if(Math.max(Math.abs(dx),Math.abs(dy))<10)return;
   if(Math.abs(dx)<1.4*Math.abs(dy))return reset();
   start.drag=true;
   stop()
  }
  if(e.cancelable)e.preventDefault();
  const dir=dx<0?'next':'prev';
  card.dataset.swipe=dir;
  const shift=dx*($(dir).disabled ? .06 : .24);
  card.style.setProperty('--slide',Math.max(-22,Math.min(22,shift))+'px')
 },{passive:false});
 card.addEventListener('touchend',e=>{
  if(!start)return;
  const t=e.changedTouches[0],s=start;
  reset();
  if(e.touches.length||t.identifier!==s.id||s.stop!==current())return;
  const dx=t.clientX-s.x,dy=t.clientY-s.y;
  const swipe=Math.abs(dx)>=Math.max(40,Math.min(65,card.clientWidth*.13))&&Math.abs(dx)>1.45*Math.abs(dy);
  // Suppress the synthetic tap on the title, address or TMAP after a drag.
  if((s.drag||swipe)&&e.cancelable)e.preventDefault();
  if(swipe)step(dx<0?1:-1)
 },{passive:false});
 card.addEventListener('touchcancel',reset,{passive:true});
}
function typeChange(useGeo){
  if(webglFailed&&!useGeo){toast('3D를 표시할 수 없어 실제 경로로 안내해요.');return}
  mapMode=useGeo;pick(pos,false,false)
}
function fail(){webglFailed=true;$('loading').hidden=true;typeChange(true);toast('이 기기에서는 실제 경로를 표시해요.')}
const point=p=>[p.lat,p.lng];
function drawGeo(){
  if(!window.L){
    $('geo').innerHTML='<p style="position:absolute;inset:45% 0 auto;text-align:center">지도를 불러오지 못했어요. 인터넷 연결을 확인해 주세요.</p>';
    return
  }
  if(!geo){
    geo=L.map('geo',{zoomControl:false,attributionControl:false,zoomAnimation:false,maxZoom:18,minZoom:5});
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png',{maxZoom:19}).addTo(geo);
    L.control.attribution({prefix:false,position:'bottomright'}).addTo(geo)
      .addAttribution('© <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a> · <a href="https://project-osrm.org/" target="_blank" rel="noopener">OSRM</a>');
    paths=L.layerGroup().addTo(geo);
  }
  geo.invalidateSize({pan:false});paths.clearLayers();
  const stops=days[day];extent=L.latLngBounds();focusBounds=null;
  function segment(s,j,active){
    if(!j)return;
    const link=()=>pick(j);
    if(active)focusBounds=L.latLngBounds([point(s.place),point(s.nav),point(stops[j-1].place)]);
    for(const {points:pts,kind,estimated} of s.motion){
      const paint=estimated?'#9b4561':active?'#155bfa':'#749bea';
      const dashArray=estimated?'3 11':kind==='walk'?'3 7':kind==='bus'?'12 6':undefined;
      L.polyline(pts,{weight:active?9:7,color:'#fff',opacity:.92}).on('click',link).addTo(paths);
      L.polyline(pts,{weight:active?6:4,color:paint,dashArray,opacity:active?1:.86}).on('click',link).addTo(paths);
      const segment=L.latLngBounds(pts);if(active)focusBounds.extend(segment);
      extent.extend(segment);
    }
  }
  const active=stops.length===1?0:pos||1;
  if(!active)focusBounds=L.latLngBounds([point(stops[0].place)]);
  stops.forEach((s,j)=>{if(j!==active)segment(s,j,false)});
  segment(stops[active],active,true);
  stops.forEach((s,j)=>{
    if(hidePin(j))return;
    const ll=point(s.place);
    extent.extend(ll);
    const m=L.marker(ll,{icon:L.divIcon({html:marker(j,s,pos===j),className:'geoPin',iconSize:[0,0]}),zIndexOffset:j===pos?3000:j===active-1?1500:0,keyboard:false}).addTo(paths);
    m.on('click',()=>pickPin(j));
  });
  if(stops[active].target!==stops[active].id){
    L.marker(point(stops[active].nav),{icon:L.divIcon({className:'parking',html:'P',iconSize:[23,23]}),title:stops[active].nav.name,zIndexOffset:900}).addTo(paths).on('click',()=>details(false));
  }
  geoFit(false)
}
function geoFit(all){
  if(!geo||!mapMode)return;
  const m=margins();
  geo.invalidateSize({pan:false});
  // Keep the active route on screen even when the browser toolbar reduces the map height.
  const height=geo.getSize().y, top=m.top+54, bottom=m.bottom+32;
  const factor=Math.max(0,Math.min(1,(height-96)/(top+bottom)));
  geo.fitBounds(all?extent:focusBounds,{animate:false,maxZoom:16,
    paddingTopLeft:[m.left+38,Math.floor(top*factor)],
    paddingBottomRight:[m.right+24,Math.floor(bottom*factor)]});
}
function sharePanel(created=false){
 const last=recent();
 dialog(`<div class="kicker" id="syncStatus">${room?(connected?'함께 편집 중':'연결 재시도 중'):'일정 공유'}</div>
  <h2>${created?'공동 일정이 생겼어요':room?'우리 여행 일정':'같이 여행 계획 짜기'}</h2>
  <div class="collab">
   <p>${room?'이 링크를 보내면 둘이 같은 일정을 편집할 수 있어요.':'지금 보고 있는 일정으로 공동 일정을 만들어요. 내 일정은 그대로 남아요.'} 저장하면 상대방 지도에도 자동으로 반영돼요.</p>
   <p class="linkWarning">링크를 가진 누구나 장소와 메모를 보고 수정할 수 있어요. 함께 갈 사람에게만 보내세요.</p>
   ${room?`<div class="pair">
    ${navigator.share?`<button class="primary" id="sendRoom">${icon('share')}공유하기</button>`:''}
    <button id="copyRoom">${icon('copy')}링크 복사</button></div>`:
   `<button id="createRoom" class="primary">함께 편집 링크 만들기</button>
    ${last?'<button class="inline" id="reopenRoom">최근 공동 일정 열기 →</button>':''}`}
   <div id="roomNotice" role="status"></div>
  </div>
  <button class="inline" id="copySnapshot">${icon('copy')}현재 일정만 복사</button>
  ${room?'<button class="inline" id="myPlan">내 일정으로</button>':''}
  <p class="snapshotHelp">복사본 링크에는 장소와 메모가 포함돼요. 이후 수정은 공유되지 않아요.</p>`);
 const copyButton=(id,live)=>$(id).onclick=async e=>{
  const button=e.currentTarget;
  if(await copy(shareUrl(live),'링크를 복사했어요'))button.textContent=live?'링크 복사 완료':'복사본 링크 복사 완료'
 };
 copyButton('copySnapshot',false);
 if(room){
  $('myPlan').onclick=goPrivate;
  copyButton('copyRoom',true);
  if($('sendRoom'))$('sendRoom').onclick=async()=>{
   try{await navigator.share({title:'안동 겨울여행 · 함께 편집',url:shareUrl()})}
   catch(e){if(e.name!=='AbortError'&&$('roomNotice'))$('roomNotice').textContent='링크 복사 버튼을 이용해 주세요.'}
  };
  return
 }
 if(last)$('reopenRoom').onclick=()=>{location.hash='v3-d1-s1~'+last};
 $('createRoom').onclick=async e=>{
  const button=e.currentTarget;
  button.disabled=true;button.textContent='공동 일정 만드는 중…';
  if(last)$('reopenRoom').disabled=true;
  try{
   const next=await connect(newToken());
   const revision=await next.write(rows,0);
   if(!$('modal').open||$('createRoom')!==button)return;
   room=next;sharedToken=room.token;accept(revision);
   history.replaceState(null,'',shareUrl());
   $('editPlan').title='공동 일정 편집';
   updatePlay();watchRoom();sharePanel(true)
  }catch(e){
   if($('createRoom')!==button)return;
   button.disabled=false;button.textContent='다시 만들기';
   if(last)$('reopenRoom').disabled=false;
   $('roomNotice').textContent=e.message
  }
 }
}
async function refreshRoom(force=false){
 if(!room||pending||(!force&&(document.hidden||$('planner').open||$('modal').open)))return;
 const ctrl=pending=new AbortController();
 try{
  const revision=await room.read(version);
  if(ctrl.signal.aborted)return;
  if(!revision){syncStatus(true);return}
  const apply=await prepare(revision.list,ctrl.signal);
  if(ctrl.signal.aborted||(!force&&($('planner').open||$('modal').open)))return;
  // Retain this viewer's place, even if another stop was inserted ahead of it.
  const prev=current(),date=prev.date;
  const match=s=>s.key===prev.key&&(s.key!=='custom'||(s.pin.lat===prev.pin.lat&&s.pin.lng===prev.pin.lng));
  apply();accept(revision);
  const same=days.flat().filter(match);
  const target=same.find(s=>s.date===date&&s.time===prev.time)||same.find(s=>s.date===date)||same[0];
  const d=target?isoDates.indexOf(target.date):isoDates.includes(date)?isoDates.indexOf(date):Math.min(day,days.length-1);
  engine?.refresh();selectDay(d,target?days[d].indexOf(target):pos,false);
  toast('공동 일정이 업데이트됐어요.')
 }catch(e){
  if(ctrl.signal.aborted)return;
  if(connected&&!force)toast('연결을 재시도하고 있어요. 마지막으로 확인한 일정이에요.');
  syncStatus(false);
  if(force)throw e
 }finally{if(pending===ctrl)pending=null}
}
function watchRoom(){
 const check=()=>refreshRoom();
 setInterval(check,5000);
 window.addEventListener('focus',check);
 window.addEventListener('online',check);
 document.addEventListener('visibilitychange',check);
 $('planner').addEventListener('close',check);
 $('modal').addEventListener('close',check)
}
await initialize();
enableCardSwipe($('detail'));
$('days').onclick=e=>{const b=e.target.closest('[data-d]');if(b)selectDay(+b.dataset.d)};
$('pins').onclick=e=>{const b=e.target.closest('[data-n]');if(b)engine?.choose(+b.dataset.n)};
$('list').onclick=e=>{const b=e.target.closest('[data-n]');if(b)pick(+b.dataset.n)};
$('play').onclick=play;$('fold').onclick=()=>{stop();setList(!document.body.classList.contains('openlist'))};
$('shade').onclick=()=>setList(false);
$('show3d').onclick=()=>typeChange(false);$('showRoad').onclick=()=>typeChange(true);
$('compass').onclick=()=>engine?.orient();
$('turn').onclick=()=>engine?.turn();
$('scope').onclick=e=>{const b=e.target.closest('[data-scope]');if(b){stop();engine?.scope(b.dataset.scope)}};
$('replay').onclick=()=>{if(playing)stop();else engine?.toggle()};
$('seek').oninput=()=>{if(playing)stop();engine?.seek(Number($('seek').value)/1000)};
$('follow').onclick=()=>engine?.follow();
$('zoomIn').onclick=()=>mapMode?geo?.zoomIn():engine?.scale(1);
$('zoomOut').onclick=()=>mapMode?geo?.zoomOut():engine?.scale(-1);
$('fit').onclick=()=>{stop();mapMode?geoFit(true):engine?.reset()};
$('guide').onclick=()=>dialog(`<div class="kicker">안동 겨울여행</div><h2>지도 보는 법</h2><p>모바일에서 아래 일정 카드를 왼쪽으로 밀면 다음 일정, 오른쪽으로 밀면 이전 일정이 열려요. P 표시가 보이면 주소 복사와 T맵 모두 주차장을 가리켜요.</p><p>일정이나 건물을 누르면 그 구간의 도로를 따라 이동해요. 선택된 핀을 한 번 더 누르면 장소 정보와 길안내가 열려요.</p><p>드래그로 지도를 옮기고 두 손가락이나 휠로 확대하세요. 회전 버튼으로 방향을 바꾸고 나침반으로 북쪽을 맞출 수 있어요.</p><p>검은색 Q5나 두 사람을 누르면 재생하거나 멈춰요. 재생 막대를 밀어 원하는 위치로 이동해요. 따라가기를 누르면 움직이는 차나 두 사람을 중심으로 지도가 확대돼요. 안동권은 서울과 고속도로 경유지를 화면 밖으로 두고, 하루 전체는 모든 구간을 보여 줘요.</p><p>주황 실선은 자동차, 분홍 점선은 도보, 보라색 긴 점선은 하회마을 셔틀의 예상 접근로예요. 자주색 점선은 경로를 불러오지 못한 구간의 직선 방향이에요. 파란 선은 같은 날 다른 구간입니다. 주차장부터는 보행로로 이어집니다.</p><p>좌표와 도로는 같은 지리 데이터로 그려요. 지형 높이는 과장했으며 나무와 일반 건물은 장식이에요. 장소 모형과 차량 크기, 재생 속도는 보기 좋게 조절했어요. 경로는 OSRM 예상치로 실제 T맵 안내, 셔틀 운행 및 현장 상황과 다를 수 있어요.</p><p>내 일정은 이 브라우저에 저장돼요. 공유 버튼에서 함께 편집 링크를 만들어 보내면 저장할 때마다 같은 링크의 일정이 바뀌어요. 공동 일정은 암호화해서 서버에 저장하고, 이 기기에 최근 링크와 마지막 일정을 보관해요. 복사본 링크에는 이후의 변경이 반영되지 않아요.</p><p> 직접 검색한 검색어는 Photon, 새 이동 구간의 좌표는 OSRM에 전달돼요.</p><h3>지도 자료</h3><p class="credits"><a href="https://www.openstreetmap.org/copyright">© OpenStreetMap contributors (ODbL)</a> · <a href="https://project-osrm.org/">OSRM</a> · <a href="https://www.openstreetmap.org/fixthemap">지도 오류 제보</a> · <a href="https://openfreemap.org/">OpenFreeMap</a> · <a href="https://openmaptiles.org/">© OpenMapTiles</a><br><a href="https://github.com/tilezen/joerd/blob/master/docs/attribution.md">Mapzen Terrain Tiles / AWS Open Data</a> · <a href="https://esa-worldcover.org/">ESA WorldCover 2021 v200</a> (<a href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a>)<br>지형 및 수면 자료는 격자에 맞춰 단순화했습니다.</p>`);
$('share').onclick=()=>playing?stop():sharePanel();
$('modal').onclick=e=>{if(e.target===$('modal'))$('modal').close()};
document.addEventListener('keydown',e=>{
 if($('modal').open||$('planner').open||$('checkEdit').open)return;
 if(e.key==='Escape')setList(false);
 if(e.key==='ArrowLeft'||e.key==='ArrowRight')step(e.key==='ArrowLeft'?-1:1);
});
document.addEventListener('visibilitychange',()=>{if(document.hidden)stop()});
window.addEventListener('resize',()=>{if(!mobile())setList(false);if(mapMode)geoFit(false);else engine?.resize()});
function edit(detail=false,substitute=null){
 stop();setList(false);
 pending?.abort();pending=null;
 openEditor(day,pos,{detail,substitute,shared:!!sharedToken,
  mine:goPrivate,
  reload:()=>refreshRoom(true),
  publish:room?async list=>{
   try{accept(await room.write(list,version))}
   catch(e){if(!e.conflict)syncStatus(false);throw e}
  }:null,
  saved(d,i,stored){
   if(!room)sharedToken=stored?'':snapshot();
   engine?.refresh();selectDay(d,i,false);
   if(room)return toast('공동 일정에 저장했어요.');
   toast(!stored?'브라우저 저장이 제한돼요. 공유 링크를 복사해 두세요.':days.flat().some(s=>s.estimated)?'저장했어요. 조회가 안 된 구간은 직선으로 표시돼요.':'저장했어요. 공유 링크에는 메모도 포함돼요.')
  }
 })
}
$('editPlan').onclick=()=>edit(false);
if(warning)toast(warning);
else if(room)toast('함께 편집 중 · 저장하면 서로의 지도에 반영돼요.');
else if(sharedToken&&!roomError)toast('공유받은 복사본이에요. 내 일정은 그대로예요.');
window.addEventListener('hashchange',openSharedStop);
openSharedStop();
if(room)watchRoom();
if(roomError){
 dialog(`<div class="kicker">함께 편집</div><h2>공동 일정을 열지 못했어요</h2><p>${h(roomError)}</p>
 <div class="pair"><button id="myPlan">내 일정으로</button><button class="primary" id="retryRoom">다시 시도</button></div>`);
 $('myPlan').onclick=goPrivate;$('retryRoom').onclick=()=>location.reload();
 $('modal').addEventListener('close',goPrivate,{once:true})
}
import('./scene.js?v=drive5').then(async({start3d})=>{
  engine=await start3d(api);$('loading').hidden=true;if(!mapMode)engine.show(day,pos,false,initialArea);
}).catch(e=>{console.error(e);fail()});
