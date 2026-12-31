import {catalog,rows,describe,dateLabel,fresh,clean,order,prepare,persist,escape as h,refs,fuelStops} from './trip.js?v=together1';
const $=id=>document.getElementById(id),ui=$('planner');
const two=n=>String(n).padStart(2,'0');
const fmt=n=>two(Math.floor(n/60))+':'+two(n%60);
const validDate=d=>/^\d{4}-\d\d-\d\d$/.test(d)&&Number.isFinite(Date.parse(d));
const copy=v=>JSON.parse(JSON.stringify(v));
const distinct=list=>[...new Set(list.map(r=>r.date))];
const phone=()=>matchMedia('(max-width:740px)').matches;
let draft,active,start,options,undo=[],moving,layer,pinMarker,request,controller,prevSearch=0;
const cache=new Map();
const recommended=['iljik','achaga','folk','ricecake','ssam','obok','riverside','mandu','buyong','yeonmi','mujumu'];
const highway=['haebang',...fuelStops];
const txt=r=>r.key==='custom'?r.pin.name||'새 장소':catalog[r.key].title;
function message(text,bad=false){
 $('feedback').textContent=text;$('feedback').classList.toggle('bad',bad)
}
function mark(){
 const entry=JSON.stringify([draft,draft.indexOf(active)]);
 if(undo.at(-1)!==entry)undo.push(entry);
 if(undo.length>50)undo.shift();
 $('undo').disabled=!undo.length;
}
function closeMap(){request?.abort();request=null;layer?.remove();layer=pinMarker=null}
function showForm(show=true){
 ui.classList.toggle('show-form',show);
 if(phone())(show?$('fields'):$('edList')).scrollTop=0;
}
function reorder(i,j){
 if(!draft[i]||!draft[j]||i===j)return;
 mark();
 const slots=draft.map(r=>({time:r.time,date:r.date}));
 active=draft[i];draft.splice(i,1);draft.splice(j,0,active);
 draft.forEach((r,k)=>Object.assign(r,slots[k]));
 draw();message('방문 순서를 바꿨어요. 시간대는 그대로 유지돼요.')
}
function timeline(scroll=false){
 const dates=distinct(draft),d=active.date;
 $('agendaDays').innerHTML=dates.map((date,i)=>'<button data-day="'+date+'" aria-pressed="'+(d===date)+'">'+(i+1)+'일차 <span>'+dateLabel(date)+'</span></button>').join('');
 $('agendaDays').querySelector('[aria-pressed=true]')?.scrollIntoView({block:'nearest',inline:'nearest'});
 $('startDate').value=dates[0];
 $('edList').innerHTML=draft.map((r,i)=>r.date!==d?'':`<div class="edline" data-row="${i}" draggable="true" aria-current="${r===active}">
 <button class="choose" data-pick="${i}" aria-label="${h(txt(r))} 수정"><span class="dots" aria-hidden="true">⠿</span><time>${r.time}</time><span>${h(txt(r))}</span></button>
 <button data-move="-1" title="한 칸 위로" aria-label="${h(txt(r))} 위로" ${i===0?'disabled':''}>↑</button>
 <button data-move="1" title="한 칸 아래로" aria-label="${h(txt(r))} 아래로" ${i===draft.length-1?'disabled':''}>↓</button></div>`).join('');
 if(scroll)$('edList').querySelector('[aria-current=true]')?.scrollIntoView({block:'nearest'});
 $('deleteStop').disabled=draft.length<2;
 $('addDrive').hidden=!(d===dates[0]&&draft[0].key==='home'&&draft[1]?.key==='aden'&&draft[1].date===d&&!draft.some(r=>r.date===d&&highway.includes(r.key)));
}
function scheduleHint(){
 const d=new Date(active.date+'T00:00:00Z'),day=d.getUTCDay(),t=active.time;
 if(active.key==='train'&&active.date.endsWith('-01-01'))return '1월 1일은 월영열차 휴관일이에요.';
 if(active.key==='achaga'&&(day===1||t<'12:00'||t>='18:00'))return '아차가의 통상 영업시간 밖이에요. 당일 운영을 확인하세요.';
 if(active.key==='hanji'&&day===6&&(t<'09:00'||t>'11:30'))return '토요일 한지 체험은 오전 중에 마쳐야 해요.';
 if(active.key==='dosan'&&['11','12','01','02'].includes(active.date.slice(5,7))&&t>='16:30')return '도산서원 겨울 입장 마감 시간이에요.';
 if(draft.some(r=>r!==active&&r.date===active.date&&r.time===t))return '같은 시각에 일정이 겹쳐요.';
 return ''
}
function tip(){
 const s=describe(active),ref=refs[active.key]||(recommended.includes(active.key)&&!['folk','mujumu'].includes(active.key)?refs.trip:null);
 $('edHint').innerHTML=h(s.info)+(ref?' <a rel="noopener noreferrer" target="_blank" href="'+ref[1]+'">'+ref[0]+' ↗</a>':'');
 const warn=scheduleHint();
 if(warn){const b=document.createElement('b');b.textContent=warn;$('edHint').prepend(b)}
 $('edHint').hidden=!warn&&active.key==='custom';
 $('mode').disabled=draft.filter(r=>r.date===active.date)[0]===active;
 $('modeHelp').textContent=$('mode').disabled?'오늘의 첫 장소예요.':active.mode==='auto'?'주차장이 같으면 도보, 다른 곳은 자동차로 연결해요.':active.mode==='walk'?'이전 장소에서 직접 걸어가는 경로예요.':'진입이 제한되는 곳은 주차장까지 운전해요.'
}
function draw(scroll=true){
 closeMap();timeline(scroll);
 $('undo').disabled=!undo.length;
 $('fields').scrollTop=0;
 $('whenDate').value=active.date;$('whenTime').value=active.time;
 const make=k=>'<option value="'+k+'">'+h(catalog[k].title)+(catalog[k].id==='hotel'||catalog[k].id==='home'?' · '+catalog[k].kind:'')+'</option>';
 $('placeKey').innerHTML='<option value="custom">직접 지정 · 검색 / 지도</option><optgroup label="서울 경유지와 주유소">'+highway.map(make).join('')+'</optgroup><optgroup label="후기와 식사 대안">'+recommended.map(make).join('')+'</optgroup><optgroup label="여행 장소">'+Object.keys(catalog).filter(k=>!recommended.includes(k)&&!highway.includes(k)).map(make).join('')+'</optgroup>';
 $('placeKey').value=active.key;$('mode').value=active.mode;$('memo').value=active.note;
 const {place,nav}=describe(active);
 $('edAddress').textContent=active.key==='custom'?'':nav.parking?'주차 · '+nav.name+' · '+nav.addr:place.addr;
 $('manual').hidden=active.key!=='custom';$('customBtn').hidden=active.key==='custom';
 if(active.key==='custom'){
   const p=active.pin;$('findName').value='';$('results').replaceChildren();
   $('nameField').value=p.name;$('addressField').value=p.addr;
   $('latField').value=p.lat??'';$('lngField').value=p.lng??'';
   const ref=draft[Math.max(0,draft.indexOf(active)-1)],q=describe(ref).place;
   if(window.L){
    const center=p.lat?[p.lat,p.lng]:q.lat?[q.lat,q.lng]:[36.565,128.731];
    layer=L.map('pickMap',{zoomControl:true,attributionControl:true,scrollWheelZoom:false}).setView(center,p.lat?16:13);
    layer.attributionControl.setPrefix(false);
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png',{maxZoom:19,attribution:'© <a href="https://www.openstreetmap.org/copyright" target="_blank">OpenStreetMap</a>'}).addTo(layer);
    layer.on('click',e=>{mark();pin(e.latlng.lat,e.latlng.lng,true)});
    if(p.lat)pin(p.lat,p.lng,false);
    requestAnimationFrame(()=>layer?.invalidateSize())
   }
 }
 tip()
}
function choosePlace(k){
 if(k===active.key)return;
 mark();
 if(fuelStops.includes(active.key)&&fuelStops.includes(k)){
  const legacy=draft.some(r=>r.date===active.date&&r.key==='home'&&r.time==='07:00');
  const usual=key=>legacy?(key==='mannam'?'08:00':'09:00'):catalog[key].defaultTime;
  if(active.time===usual(active.key)){active.time=usual(k);draft.sort(order)}
 }
 active.key=k;active.note='';
 if(k==='custom')active.pin={name:'',addr:'',lat:null,lng:null};else delete active.pin;
 draw(false);message(k==='custom'?'검색 결과를 고르거나 지도를 눌러 핀을 놓으세요.':'장소가 바뀌었어요. 저장하면 경로가 갱신돼요.');
 if(k==='custom')$('findName').focus()
}
function pin(lat,lng,edit){
 if(!Number.isFinite(lat)||!Number.isFinite(lng)||lat<32.7||lat>39||lng<124||lng>132){message('국내 위치를 선택해 주세요.',true);return false}
 if(edit){
   const p=active.pin;
   p.lat=+lat.toFixed(7);p.lng=+lng.toFixed(7);
   $('latField').value=p.lat;$('lngField').value=p.lng;
   message('핀을 지정했어요. 이 위치가 T맵 목적지예요.')
 }
 if(layer){
   pinMarker?.remove();
   pinMarker=L.marker([lat,lng],{draggable:true,icon:L.divIcon({className:'customDot',html:'<span>★</span>',iconSize:[28,28],iconAnchor:[14,29]})}).addTo(layer);
   pinMarker.on('dragend',()=>{const v=pinMarker.getLatLng();mark();pin(v.lat,v.lng,true)})
 }
 return true
}
function selectFound(p){
 mark();$('results').replaceChildren();
 if(!pin(p.lat,p.lng,true))return;
 layer?.setView([p.lat,p.lng],17);
 active.pin.name=$('nameField').value=p.name.slice(0,60);
 active.pin.addr=$('addressField').value=p.addr.slice(0,140);timeline()
}
async function search(){
 const q=$('findName').value.trim();if(!q)return;
 request?.abort();request=null;
 const found=$('results');found.replaceChildren();
 const coords=q.match(/^\s*(\d{2}\.\d+)[,\s]+(\d{3}\.\d+)\s*$/);
 if(coords){selectFound({name:active.pin.name,addr:'',lat:+coords[1],lng:+coords[2]});return}
 const match=s=>s.replace(/\s+/g,'').includes(q.replace(/\s+/g,''));
 const local=Object.values(catalog).filter(s=>match(s.title)||match(s.place.name)||match(s.place.addr));
 const add=(p,key)=>{
   const b=document.createElement('button');b.type='button';b.textContent=p.name+' · '+p.addr;
   b.onclick=()=>key?choosePlace(key):selectFound(p);found.append(b)
 };
 const seen=new Set();
 for(const s of local)if(!seen.has(s.id)){seen.add(s.id);add(s.place,s.key)}
 if(local.length){message('여행 장소에서 찾았어요.');return}
 if(Date.now()-prevSearch<1050){message('잠시 후 다시 검색해 주세요.');return}
 prevSearch=Date.now();request?.abort();request=new AbortController();
 const r=request,limit=setTimeout(()=>r.abort(),6500);
 try{
   message('장소를 찾고 있어요…');
   if(!cache.has(q)){
     const url=new URL('https://photon.komoot.io/api/');
     url.search=new URLSearchParams({q,limit:8,lat:'36.565',lon:'128.731',bbox:'124,32.7,132,39'});
     const res=await fetch(url,{credentials:'omit',referrerPolicy:'origin',signal:r.signal});
     if(!res.ok)throw Error('network');
     const data=await res.json();
     cache.set(q,data.features.map(f=>{
       const a=f.properties,[lng,lat]=f.geometry.coordinates;
       return {lat,lng,name:String(a.name||q),addr:[a.state,a.city,a.district,a.locality,a.street,a.housenumber].filter(Boolean).join(' ')}
     }).filter(p=>p.lat>=32.7&&p.lat<=39&&p.lng>=124&&p.lng<=132))
   }
   if(request!==r||r.signal.aborted)return;
   for(const p of cache.get(q))add(p);
   message(found.childElementCount?'이름이 같은 곳이 있을 수 있어요. 핀 위치를 확인해 주세요.':'검색 결과가 없어요. 지도에 직접 핀을 놓을 수 있어요.')
 }catch{if(request===r)message('검색을 완료하지 못했어요. 지도나 좌표로 지정해 주세요.',true)}
 finally{clearTimeout(limit)}
}
function confirmEdit(text,action,yes){
 const d=$('checkEdit');$('checkMessage').textContent=text;$('checkYes').textContent=yes;
 $('checkNo').onclick=()=>d.close();
 $('checkYes').onclick=()=>{d.close();action()};d.showModal()
}
function exit(){
 if($('closePlan').disabled)return;
 if(controller){controller.abort();return}
 const leave=()=>{closeMap();ui.close()};
 if(start!==JSON.stringify(draft))confirmEdit('저장하지 않은 변경을 버리고 닫을까요?',leave,'버리고 닫기');else leave()
}
function dateMove(){
 const d=$('whenDate').value,t=$('whenTime').value;
 if(!validDate(d)||!t){message('날짜와 시간을 입력해 주세요.',true);return}
 if(active.date===d&&active.time===t)return;
 mark();active.date=d;active.time=t;draft.sort(order);timeline(true);tip();
 message(draft.some(r=>r!==active&&r.date===d&&r.time===t)?'같은 시각에 일정이 겹쳐요. 저장은 가능합니다.':'날짜와 시간순으로 정렬했어요.')
}
async function commit(){
 if(controller)return;
 try{
  dateMove();if(!$('whenDate').value||!$('whenTime').value)throw Error('날짜와 시간을 입력해 주세요.');
  const invalid=draft.find(r=>r.key==='custom'&&(!r.pin.name.trim()||!Number.isFinite(r.pin.lat)||!Number.isFinite(r.pin.lng)));
  if(invalid){active=invalid;showForm();draw();throw Error('장소 이름을 쓰고 지도에서 위치를 골라 주세요.')}
  const plan=clean(draft);
  const d=distinct(draft).indexOf(active.date),i=draft.filter(r=>r.date===active.date).indexOf(active);
  const ctrl=controller=new AbortController();let n=0;
  ui.classList.add('saving');ui.querySelector('.editBody').inert=true;ui.querySelector('.saveRow').inert=true;$('revertMine').disabled=true;$('savePlan').disabled=true;$('savePlan').textContent='계산 중…';
  message('바뀐 구간의 이동 경로를 계산하고 있어요.');
  const apply=await prepare(plan,ctrl.signal,()=>message('경로 확인 중  '+(++n)+' / '+draft.length+' · 닫기를 누르면 취소돼요.'));
  if(options.publish){
   $('closePlan').disabled=true;$('savePlan').textContent='저장 중…';
   message('공동 일정에 저장하고 있어요.');
   await options.publish(plan)
  }
  apply();closeMap();ui.close();options.saved(d,i,options.publish?true:persist())
 }catch(e){
  if(e.conflict)$('reloadPlan').hidden=false;
  message(e.name==='AbortError'?'저장을 취소했어요.':e.message,true)
 }
 finally{controller=null;ui.querySelector('.editBody').inert=false;ui.querySelector('.saveRow').inert=false;$('revertMine').disabled=false;$('closePlan').disabled=false;ui.classList.remove('saving');$('savePlan').textContent=options.publish?'공동 일정 저장':'저장하고 지도 보기';$('savePlan').disabled=false}
}
export function openEditor(day,index,config){
 options=config;draft=copy(rows);active=draft.filter(r=>r.date===distinct(draft)[day])[index]||draft[0];
 undo=[];start=JSON.stringify(draft);
 $('revertMine').hidden=!config.shared;
 $('reloadPlan').hidden=true;
 $('edHeading').textContent=config.publish?'함께 편집':'일정 편집';
 $('savePlan').textContent=config.publish?'공동 일정 저장':'저장하고 지도 보기';
 ui.showModal();showForm(Boolean(config.detail));draw();
 message(config.publish?'저장하면 같은 링크를 연 사람에게도 반영돼요.':config.shared?'공유받은 복사본이에요. 저장하면 이 브라우저의 내 일정이 바뀌어요.':'이 브라우저에 저장돼요. 공유 메뉴에서 함께 편집할 수 있어요.')
 if(config.substitute)choosePlace(config.substitute);
}
ui.oncancel=e=>{e.preventDefault();exit()};
$('closePlan').onclick=exit;$('savePlan').onclick=commit;
$('reloadPlan').onclick=()=>{
 if(controller)return;
 confirmEdit('내가 저장하지 않은 변경을 버리고 최신 공동 일정을 열까요?',async()=>{
  ui.inert=true;$('closePlan').disabled=true;
  message('최신 일정을 불러오고 있어요.');
  try{await options.reload();closeMap();ui.close()}
  catch(e){message(e.message,true)}
  finally{ui.inert=false;$('closePlan').disabled=false}
 },'최신 일정 열기')
};
$('backList').onclick=()=>{dateMove();showForm(false);timeline(true)};
$('agendaDays').onclick=e=>{
 const b=e.target.closest('[data-day]');if(!b)return;
 active=draft.find(r=>r.date===b.dataset.day);showForm(false);draw();
};
$('edList').onclick=e=>{
 const line=e.target.closest('[data-row]');if(!line)return;
 const i=+line.dataset.row,b=e.target.closest('[data-move]');
 if(b){reorder(i,i+Number(b.dataset.move));return}
 active=draft[i];showForm();draw(false);message('시각을 바꾸면 시간순으로 정렬돼요.')
};
$('edList').ondragstart=e=>{
 if(!e.target.closest('[data-row]'))return;
 moving=Number(e.target.closest('[data-row]').dataset.row);
 e.dataTransfer.setData('text/plain',String(moving));e.dataTransfer.effectAllowed='move'
};
$('edList').ondragover=e=>{if(moving!=null){e.preventDefault();e.dataTransfer.dropEffect='move'}};
$('edList').ondrop=e=>{
 e.preventDefault();const line=e.target.closest('[data-row]');
 if(moving!=null&&line)reorder(moving,+line.dataset.row);moving=null
};
$('edList').ondragend=()=>moving=null;
$('startDate').onchange=e=>{
 const d=e.target.value;if(!validDate(d))return;
 const delta=Date.parse(d)-Date.parse(draft[0].date);
 if(!delta)return;
 mark();for(const r of draft)r.date=new Date(Date.parse(r.date)+delta).toISOString().slice(0,10);
 draw();message('모든 일정을 같은 일수만큼 옮겼어요. 휴무일을 다시 확인해 주세요.')
};
$('whenDate').onchange=dateMove;$('whenTime').onchange=dateMove;
$('mode').onchange=e=>{mark();active.mode=e.target.value;tip()};
$('placeKey').onchange=e=>choosePlace(e.target.value);
$('customBtn').onclick=()=>choosePlace('custom');
$('findButton').onclick=search;
$('findName').onkeydown=e=>{if(e.key==='Enter'&&!e.isComposing){e.preventDefault();search()}};
for(const [field,key] of [['nameField','name'],['addressField','addr'],['memo','note']]){
 $(field).onfocus=mark;$(field).oninput=e=>{(key==='note'?active:active.pin)[key]=e.target.value;if(key==='name')timeline()}
}
for(const field of ['latField','lngField'])$(field).onchange=()=>{
 mark();
 const lat=$('latField').valueAsNumber,lng=$('lngField').valueAsNumber;
 if(pin(lat,lng,true))layer?.setView([lat,lng],17);
 else{active.pin.lat=active.pin.lng=null;pinMarker?.remove()}
};
$('addDrive').onclick=()=>{
 const [home,cafe]=draft;
 const [hr,min]=home.time.split(':').map(Number),startMin=hr*60+min;
 if(startMin+120>=1440){message('해방촌과 주유 일정이 들어갈 수 있도록 출발 시각을 앞당겨 주세요.',true);return}
 mark();
 const additions=fresh().filter(r=>['haebang','fuel'].includes(r.key));
 for(const r of additions){
  r.date=home.date;r.time=fmt(startMin+(r.key==='haebang'?35:120))
 }
 if(cafe.time==='10:30'&&home.time===catalog.home.defaultTime)cafe.time=catalog.aden.defaultTime;
 if(cafe.time==='10:30'&&home.time==='07:00')cafe.time='11:20';
 draft.push(...additions);draft.sort(order);active=additions[1];draw();
 message('경유지를 추가했어요. 아덴 도착 시각을 확인한 뒤 저장하세요.')
};
$('addStop').onclick=()=>{
 mark();const [h,m]=active.time.split(':').map(Number);
 let min=Math.min(1439,h*60+m+30);
 while(min<1439&&draft.some(r=>r.date===active.date&&r.time===fmt(min)))min++;
 active={date:active.date,time:fmt(min),key:'custom',mode:'auto',note:'',pin:{name:'',addr:'',lat:null,lng:null}};
 draft.push(active);draft.sort(order);showForm();draw();$('fields').scrollTop=0;message('목록에서 고르거나 새 장소를 지정하세요.')
};
$('deleteStop').onclick=()=>{
 if(draft.length===1)return;
 mark();const i=draft.indexOf(active);draft.splice(i,1);active=draft[Math.min(i,draft.length-1)];
 showForm(false);draw();message('일정을 지웠어요. 되돌리기로 복구할 수 있어요.')
};
$('undo').onclick=()=>{
 if(!undo.length)return;
 const [list,i]=JSON.parse(undo.pop());draft=list;active=list[i]||list[0];draw();message('직전 편집을 되돌렸어요.')
};
$('resetPlan').onclick=()=>confirmEdit('편집 화면에 처음 추천 일정을 불러올까요? 저장하기 전까지 내 일정은 유지돼요.',()=>{
 mark();draft=fresh();active=draft[0];showForm(false);draw();message('기본 일정을 불러왔어요. 적용하려면 저장하세요.')
},'기본 일정 불러오기');
$('revertMine').onclick=()=>{const go=()=>{closeMap();ui.close();options.mine()};if(start!==JSON.stringify(draft))confirmEdit('저장하지 않은 변경을 버리고 내 일정으로 돌아갈까요?',go,'돌아가기');else go()};
