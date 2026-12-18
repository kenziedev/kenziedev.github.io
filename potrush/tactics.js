'use strict';
// One independent sequence per run. Animation and sound randomness cannot affect the deal.
function seedRng(key){
  let x=2166136261;
  for(const c of String(key))x=Math.imul(x^c.charCodeAt(0),16777619);
  return ()=>{
    x=(x+0x6d2b79f5)>>>0;
    let t=Math.imul(x^(x>>>15),x|1);
    t^=t+Math.imul(t^(t>>>7),t|61);
    return ((t^(t>>>14))>>>0)/4294967296;
  };
}
function isRun(){return g.mode==='rogue'}
function goalLabel(){return Runs.goal(g)===1?'우승':Runs.goal(g)+'위 이내'}
function isDark(i){return g.special?.id==='dark'&&g.special.pot===i}
function isFake(){return Rush.canFake(g)&&selection.pot!==g.locked[0].pot}
function heroFace(id){
  if(id==='fox'||id==='penguin')return Album.faces(id==='fox'?2:4);
  const index=['panda','cat','ghost','frog','octopus','bat'].indexOf(id);
  return '<img alt="" class="avatar" draggable="false" src="'+asset('assets/avatars/'+(animals[index]||animals[0])+'.png')+'">';
}
function modeHeader(){
  $('count').innerHTML='<span class="long">'+(g.mode==='online'?'클래식 · 친구':Modes.label(g.mode))+' · '+g.n+'인</span><span class="short">'+(g.mode==='online'?'친구 대전':Modes.label(g.mode))+'</span>';
  $('settings').classList.toggle('custom',g.mode!=='classic');
  $('round').textContent=g.round;$('turn').textContent=g.turn;
  $('opponents').dataset.count=g.n-1;
  $('game').dataset.mode=g.mode;
  $('game').classList.toggle('final',finalTurn());
}
function eventTags(e){
  const parts=[comboLabel(e),e.bonus?'연쇄 +'+e.bonus:'',e.comboCharge?'충전 +1':'',e.fake?potNames[e.announced]+'에서 페이크':'',e.wait?'후공':'',e.power?'브레이크':'',...(e.perkEffects||[])].filter(Boolean);
  return parts.length?'<small class="moveTag">'+parts.join(' · ')+'</small>':'';
}
const bolt=()=>'<svg class="icon" viewBox="0 0 16 16" shape-rendering="crispEdges" aria-hidden="true"><path fill="currentColor" d="M7 0h7v2h-2v3h-2v1h5v2h-2v2h-2v2H9v2H7v2H4v-3h1v-3h1V9H1V7h2V4h2V2h2z"/></svg>';
function meter(p){
  const n=Rush.capacity(g,p.seat);
  return '<span class="charge" aria-hidden="true">'+Array.from({length:n},(_,k)=>'<i class="'+(p.gauge>k?'fill':'')+'"></i>').join('')+'</span>';
}
function miniGauge(p){
  if(!g.options.gauge)return '';
  return '<span class="miniGauge'+(p.gauge>=Rush.capacity(g,p.seat)?' full':'')+'" title="브레이크 '+p.gauge+' / '+Rush.capacity(g,p.seat)+'">'+meter(p)+'</span>';
}
function gaugeMarkup(){
  if(!g.options.gauge||g.phase!=='bet')return '';
  const p=g.players[0],max=Rush.capacity(g,0);
  return '<button type="button" id="brake" class="brake" aria-label="브레이크 '+p.gauge+' / '+max+'" title="게이지가 차면 카드의 합산값을 최대 '+(p.perks.includes('cool')?5:3)+' 줄여요. 제출할 때 소모돼요.">'+
    '<span>'+bolt()+'<span id="brakeText">브레이크</span></span>'+meter(p)+'</button>';
}
function brakeAmount(){
  const s=selection,max=g.players[0].perks.includes('cool')?5:3;
  if(!s.card||s.pot===null)return max;
  if(!s.card.value)return 0;
  return Math.min(max,Rush.preview(g,{seat:0,...s,power:false,bonus:0}).add);
}
function brakeUseful(){return brakeAmount()>0}
function toggleBrake(){
  if(!Rush.canPower(g)||(!selection.brakeArmed&&!brakeUseful())||needLock()||netBusy())return;
  selection.brakeArmed=!selection.brakeArmed;
  Pulse.play(selection.brakeArmed?'save':'tick');refresh();
}
function actionUI(){
  const p=g.players[0],s=selection;
  const fake=Rush.canFake(g),later=!needLock()&&Rush.canWait(g,{seat:0,...s});
  if($('brake')){
    const full=Rush.canPower(g),amount=brakeAmount();
    $('brake').disabled=!full||(!s.brakeArmed&&!amount)||needLock()||netBusy();
    $('brake').classList.toggle('full',full);
    pressed($('brake'),s.brakeArmed);
    $('brake').classList.toggle('prelock',full&&needLock());
    const state=s.power?'−'+amount+' 적용':s.brakeArmed?'예약 중':needLock()?'칩 공개 후 사용':
      !s.card?'예약 −'+amount:!amount?'합산값 0':'사용 −'+amount;
    $('brakeText').innerHTML=full?state:'브레이크 <small>'+p.gauge+'/'+Rush.capacity(g)+'</small>';
    $('brake').setAttribute('aria-label','브레이크 '+p.gauge+' / '+Rush.capacity(g)+(full?' · '+state:'')+(s.brakeArmed?' · 누르면 취소':''));
  }
  const show=!!g.locked||later;
  $('chips').hidden=!!g.locked;
  $('tactics').hidden=!show;
  if(!show)return;
  const slot=$('tactics');
  if(fake){
    const keepsLead=Rush.priority(g,{seat:0,...s,fake:isFake()})==='rainbow';
    slot.innerHTML='<div class="feintTitle">'+chip(3)+'<b>'+(isFake()?(keepsLead?'프리즘 · 선공 유지':'페이크 · 일반 순서'):'다른 팟을 누르면 페이크')+'</b></div><div class="routes">'+
      potNames.slice(0,3).map((name,i)=>'<button class="'+tags[i]+'" aria-pressed="'+(s.pot===i)+'">'+name+(i===g.locked[0].pot?' ★':'')+'</button>').join('')+'</div>';
    [...slot.querySelectorAll('button')].forEach((b,i)=>b.onclick=()=>choosePot(i));
  }else if(later){
    slot.innerHTML='<button id="delayPlay" class="minor" aria-pressed="'+s.wait+'">'+(s.wait?'후공 선택됨 · 취소':'WAIT · 후공으로 내기')+'</button>';
    $('delayPlay').onclick=()=>{
      if(netBusy())return;
      s.wait=!s.wait;Pulse.play('tick');refresh();
      $('delayPlay')?.focus({preventScroll:true});
    };
  }else{
    slot.innerHTML='<div class="bound '+tags[s.pot]+'">'+chip(s.chip)+'<b>'+potNames[s.pot]+' 팟</b> 확정</div>';
  }
}
// Count only public chips. In turn three, subtract the locked chip, never
// the AI's private selection. Rainbows are shown as flexible, not committed.
function paths(){
  const rows=g.players.slice(1).map(p=>{
    const remaining=p.chips.filter(c=>c!==g.locked?.[p.seat]?.chip);
    return {seat:p.seat,remaining};
  });
  const fixed=tags.map((_,k)=>rows.filter(x=>x.remaining.length===1&&x.remaining[0]===k).length);
  const eligible=tags.map((_,k)=>rows.filter(x=>x.remaining.includes(k)||x.remaining.includes(3)).length);
  return {rows,fixed,eligible};
}
function renderIntel(){
  const bar=$('intel');
  if(!bar)return;
  renderChainBar();
  const p=g.players[0],special=g.special;
  let info='',name=isRun()?Runs.label(g):Modes.label(g.mode);
  if(g.mode==='online'){
    bar.innerHTML='<span id="netStatus">대전 연결 중</span>';renderNetStatus();return;
  }
  if(g.phase==='bet'&&(g.turn===3&&g.locked||g.turn===4&&!g.locked)){
    const f=paths().fixed;
    info=(g.turn===3?'다음 턴':'이번 턴')+' 상대 칩 '+f.map((v,i)=>'<span>'+chip(i)+v+'</span>').join('');
  }else if(special){
    info='<b class="intelTrait '+tags[special.pot]+'">'+potNames[special.pot]+' · '+Rush.traits[special.id].name+'</b>';
    info+='<span>'+goalLabel()+'</span>';
    if(p.perks.length)info+='<span>강화 '+p.perks.length+'</span>';
  }else if(g.locked&&Rush.canFake(g)){
    info=g.special?.id==='magnet'&&g.special.pot===g.locked[0].pot?'자석 팟 · 레인보우 선공 없음':'★ 유지 시 선공 · 이동하면 일반 순서';
  }else if(g.options.powers)info=Rush.heroes[p.hero].name+' · '+Rush.heroes[p.hero].desc;
  else if(g.turn===4&&g.options.wait&&p.chips[0]!==3)info='WAIT로 다른 사람 뒤에 놓을 수 있어요';
  else if(g.options.refill&&g.turn===4)info=g.round===1?'남은 패를 모두 유지하고 한 장 보충':'마지막 턴 · 남은 패는 버려요';
  else if(g.options.reserve&&g.turn===4)info=g.round===1?'남긴 한 장은 다음 라운드로':'남긴 한 장은 버려요';
  else if(!g.history.length&&!g.locked)info='가져간 카드가 가장 적으면 승리';
  else {
    const f=paths().eligible;
    info=(g.locked?'다음 턴 ':'')+'진입 가능한 상대 '+[0,1,2].map(i=>'<span>'+chip(i)+f[i]+'</span>').join('');
  }
  if(g.phase==='reveal'||g.phase==='settled'){
    info=special?potNames[special.pot]+' · '+Rush.traits[special.id].name:'칩 우선순위에 따라 공개 중';
  }
  if(['end','break'].includes(g.phase))info=g.phase==='end'?'게임 종료':'1라운드 종료';
  if(g.options.combo&&g.phase==='bet'){
    name=p.comboUsed?'콤보 소진':'콤보 1회';
    if(selection.second)info=comboLabel(selection)+' · 순서 '+cardName(selection.card)+' · 합 '+(selection.card.value+selection.second.value);
    else if(!p.comboUsed&&selection.card&&partners(selection.card).length)info='테두리 카드를 더 누르면 콤보';
    else if(!g.history.length&&!g.locked&&!p.comboUsed&&p.hand.some(c=>partners(c).length))info='표시된 두 장을 눌러 콤보';
  }else if(g.options.refill&&g.phase==='bet')name='한 장 보충';
  const links=claimsPublic();
  if(g.phase==='bet'&&g.carried?.some(Boolean)){
    info='이월된 연쇄는 이번 턴까지';
  }
  if(links.length){
    name='연쇄 '+links.length+'건';
    info=links.length===1?names[links[0].seat]+' '+comboLabel(links[0])+' → '+bonusDest(links[0].chain)+' +2':'팟마다 첫 제출에만 적용';
  }
  bar.innerHTML='<b>'+name+'</b><span class="hint">'+info+'</span>'+icon('help');
}
function showIntel(){
  if(Online.active())return Online.open();
  const p=g.players[0],special=g.special;
  const rows=paths().rows;
  const ability=g.options.powers?'<h3>이번 판의 캐릭터</h3>'+g.players.map(x=>{
    const h=Rush.heroes[x.hero];
    return '<div class="abilityRow">'+heroFace(x.hero)+'<b>'+(x.seat?names[x.seat]:'나 · '+h.name)+'</b><span>'+h.desc+'</span></div>';
  }).join(''):'';
  const extras=p.perks.length?'<h3>누적 강화</h3>'+p.perks.map(id=>'<p><b>'+Rush.perks[id].name+'</b> · '+Rush.perks[id].desc+'</p>').join(''):'';
  const sketch='<h3>'+(g.locked?'다음 턴의 상대 칩':'상대가 보유한 칩')+'</h3>'+rows.map(x=>'<div class="pathRow">'+avatar(x.seat)+'<b>'+names[x.seat]+'</b>'+x.remaining.map(k=>chip(k)).join('')+
    '<small>'+(x.remaining.length===1?(x.remaining[0]===3?'팟 자유':potNames[x.remaining[0]]+' 확정'):'')+'</small></div>').join('')+
    '<p>레인보우는 어느 팟이든 갈 수 있어요. 표시한 숫자는 해당 팟에 올 수 있는 상대 수예요. 마지막 턴에는 남은 칩 색별 인원을 표시해요.</p>';
  const readiness=g.options.combo&&g.phase==='bet'?'<div class="drawSummary">'+g.players.map(p=>'<span>'+names[p.seat]+' '+(p.comboUsed?'사용함':'<b>1회</b>')+'</span>').join('')+'</div>':'';
  const note=special?'<div class="goal">'+potNames[special.pot]+' 팟 · '+Rush.traits[special.id].name+'</div><p>'+Rush.traits[special.id].desc+'</p>':'';
  openModal('intel','이번 판 · '+(isRun()?Runs.label(g):Modes.label(g.mode)),(isRun()?'<p>통과 목표 <b>'+goalLabel()+'</b> · 현재 '+Rush.rank(g,0)+'위</p>':'')+openChains(claimsPublic())+readiness+note+extras+ability+(g.options.combo?comboHelp():'')+
    (g.phase==='bet'&&!(g.locked&&g.turn===4)?sketch:'')+'<h3>적용 규칙</h3><p>'+
    (Object.keys(variation).filter(k=>g.options[k]&&!(k==='reserve'&&g.options.refill)).map(k=>'<b>'+variation[k][0]+'</b> · '+variation[k][1]).join('<br>')||'클래식 기본 규칙')+
    '</p><button class="action" id="intelDone">계속하기</button>');
  $('intelDone').onclick=()=>dialog.close();
}
