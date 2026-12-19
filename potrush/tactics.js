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
  const compact=g.mode==='online'?'친구 대전':Modes.label(g.mode);
  $('count').innerHTML='<span class="long">'+(g.mode==='online'?'클래식 · 친구':Modes.label(g.mode))+' · '+g.n+'인</span><span class="short">'+compact+'</span>';
  $('settings').classList.toggle('custom',g.mode!=='classic');
  $('round').textContent=g.round;$('turn').textContent=g.turn;
  $('opponents').dataset.count=g.n-1;
  $('game').dataset.mode=g.mode;
  $('game').classList.toggle('final',finalTurn());
}
function eventTags(e){
  const parts=[comboLabel(e),e.bonus?'추가 +'+e.bonus:'',e.comboCharge?'충전 +1':'',e.reroute?potNames[e.announced]+'에서 우회 +'+e.rerouteCost:'',e.fake?potNames[e.announced]+'에서 페이크':'',e.wait?'후공':'',e.power?'브레이크':'',...(e.perkEffects||[])].filter(Boolean);
  return parts.length?'<small class="moveTag">'+parts.join(' · ')+'</small>':'';
}
const bolt=()=>'<svg class="icon" viewBox="0 0 16 16" shape-rendering="crispEdges" aria-hidden="true"><path fill="currentColor" d="M7 0h7v2h-2v3h-2v1h5v2h-2v2h-2v2H9v2H7v2H4v-3h1v-3h1V9H1V7h2V4h2V2h2z"/></svg>';
function meter(p){
  const n=Rush.capacity(g,p.seat);
  return '<span class="charge" aria-hidden="true">'+Array.from({length:n},(_,k)=>'<i class="'+(p.gauge>k?'fill':'')+'"></i>').join('')+'</span>';
}
function miniGauge(p){
  if(!g.options.gauge)return '';
  return '<span class="miniGauge'+(p.gauge>=Rush.capacity(g,p.seat)?' full':'')+'" title="게이지 '+p.gauge+' / '+Rush.capacity(g,p.seat)+'">'+meter(p)+'</span>';
}
function gaugeMarkup(){
  if(!g.options.gauge||g.phase!=='bet')return '';
  const p=g.players[0],max=Rush.capacity(g,0);
  return '<button type="button" id="brake" class="brake" aria-label="브레이크 '+p.gauge+' / '+max+'" title="게이지가 차면 카드의 카드 값을 최대 '+(p.perks.includes('cool')?5:3)+' 줄여요. 제출할 때 소모돼요.">'+
    '<span>'+bolt()+'<span id="brakeText">브레이크</span></span>'+meter(p)+'</button>';
}
function brakeAmount(){
  const s=selection,max=g.players[0].perks.includes('cool')?5:3;
  if(!s.card||s.pot===null)return max;
  if(!s.card.value)return 0;
  return Math.min(max,Rush.preview(g,{seat:0,...s,power:false,bonus:0}).add);
}
function brakeUseful(){return brakeAmount()>0}
function gaugeAttackOpen(){
  return g.phase==='bet'&&needLock()&&Rush.canAttack(g,0,'trap');
}
function gaugeAttackName(){return '덫'}
function gaugeAttackPanel(){
  if(!gaugeAttackOpen()||playing||netBusy())return;
  const s=selection,cost=g.options.trapCost,current=g.players[0].gauge;
  const when=g.turn===4?'2라운드 첫 턴':'다음 턴';
  const targets=g.pots.map((p,i)=>{
    const picked=s.attack?.pot===i,n=p.cards.length,amount=Rush.trapBonus(n);
    return '<button type="button" id="trap'+i+'" data-attack="trap" data-pot="'+i+'" class="'+tags[i]+'" aria-label="'+
      potNames[i]+' 팟 덫, 현재 '+n+'장 기준 예상 +'+amount+'" aria-pressed="'+picked+'">'+
      '<span>'+chip(i)+potNames[i]+'</span><b>+'+amount+'</b><small>현재 '+n+'장</small></button>';
  }).join('');
  const rivals=g.players.slice(1).map(p=>'<div><b>'+names[p.seat]+'</b><span>'+p.chips.map(i=>chip(i)).join('')+'</span></div>').join('');
  openModal('gaugeAttack','덫을 놓을 팟 선택',
    '<div class="attackIntro">'+bolt()+'<b>덫 '+cost+'칸</b><span>칩 공개 시 '+current+'칸 → <strong>'+(current-cost)+'칸</strong></span></div>'+
    '<div class="attackRivals" aria-label="상대가 보유한 칩">'+rivals+'</div>'+
    '<section class="attackMode"><div class="attackHeading"><b>'+when+' 발동</b><span>현재 카드 수 기준</span></div>'+
    '<div class="attackTargets">'+targets+'</div>'+
    '<p class="attackExplain">첫 카드에 <b>쌓인 카드 수 + 1</b>을 더해요(최대 +9). 내 카드도 걸릴 수 있어요.</p>'+
    (g.options.trapRewards?'<div class="trapPerks"><span>아무도 밟지 않으면<b>게이지 +1칸</b></span><span>상대 벌점이 늘면<b>내 벌점 −1장</b></span></div>':'')+'</section>'+
    '<button id="attackClear" class="minor">'+(s.attack?'덫 취소':'덫 놓지 않기')+'</button>'+
    '<div class="attackFoot">'+(current===Rush.capacity(g)?'4칸을 아끼면 브레이크를 쓸 수 있어요.':'게이지 4칸으로 브레이크를 쓸 수 있어요.')+'</div>');
  if(g.tutorial&&Lesson.index(g)===5){
    $('trap2').classList.add('learnNext');
    $('trap0').disabled=$('trap1').disabled=true;
    content.querySelector('.attackHeading').innerHTML='<b>파랑에 덫을 놓으세요</b>';
  }
  function setAttack(attack){
    if(s!==selection||!gaugeAttackOpen())return;
    s.attack=attack;
    dialog.close();Pulse.play(attack?'save':'tick');refresh();
    $('brake')?.focus({preventScroll:true});
  }
  content.querySelectorAll('[data-attack]').forEach(b=>{
    b.onclick=()=>setAttack({kind:'trap',pot:+b.dataset.pot});
  });
  $('attackClear').onclick=()=>setAttack(null);
}
function gaugeAttackDetails(){
  if(g.phase!=='bet'||!g.options.traps)return '';
  const rows=[...g.traps.map(t=>({...t,live:true})),...g.attacks];
  if(!rows.length)return '';
  return '<h3>공개된 덫</h3>'+rows.map(a=>{
    const power=a.live?a.value:Rush.trapBonus(g.pots[a.pot].cards.length);
    return '<div class="attackLine '+tags[a.pot]+'">'+names[a.seat]+' · 덫'+
      '<b>'+potNames[a.pot]+' +'+power+'</b><span>'+(a.live?'이번 턴 확정':'다음 턴 예상')+'</span></div>';
  }).join('');
}
function toggleBrake(){
  if(gaugeAttackOpen())return gaugeAttackPanel();
  if(routing()||!Rush.canPower(g)||(!selection.brakeArmed&&!brakeUseful())||needLock()||netBusy())return;
  selection.brakeArmed=!selection.brakeArmed;
  Pulse.play(selection.brakeArmed?'save':'tick');refresh();
}
function actionUI(){
  const p=g.players[0],s=selection;
  const fake=Rush.canFake(g),later=!needLock()&&Rush.canWait(g,{seat:0,...s});
  if($('brake')){
    const full=Rush.canPower(g),amount=brakeAmount();
    const pre=needLock(),trapPhase=pre&&g.options.traps&&!finalTurn();
    const trapReady=gaugeAttackOpen(),pending=trapReady&&s.attack;
    const spent=g.locked?.[0]?.attack,cost=g.options.trapCost;
    const button=$('brake');
    button.disabled=netBusy()||(pre?!trapReady:!full||routing()||(!s.brakeArmed&&!amount));
    button.classList.toggle('full',full);
    button.classList.toggle('trapReady',trapReady);
    button.classList.toggle('prelock',pre&&!!(trapPhase||full));
    pressed(button,!!pending||s.brakeArmed);
    if(trapReady)button.setAttribute('aria-haspopup','dialog');
    else button.removeAttribute('aria-haspopup');
    [...button.querySelectorAll('.charge i')].forEach((cell,i)=>{
      cell.classList.toggle('reserved',!!pending&&i<p.gauge&&i>=p.gauge-cost);
    });
    const text=pending?potNames[pending.pot]+' 덫':trapReady?'덫 놓기':trapPhase?'덫 '+p.gauge+'/'+cost:
      spent?'덫 설치':!full?'브레이크':routing()?'우회 중':s.power?'−'+amount+' 적용':s.brakeArmed?'예약 중':pre?'칩 공개 후 사용':
      !s.card?'예약 −'+amount:!amount?'카드 값 0':'브레이크 −'+amount;
    const title=pending?text+' 예약 · 공개 후 '+(p.gauge-cost)+'칸 남음 · 눌러 변경하거나 취소':
      trapPhase?'게이지 '+cost+'칸으로 다음 턴에 발동하는 덫을 놓아요.':spent?'덫 설치 · '+potNames[spent.pot]:
      '브레이크 · 카드 값을 최대 '+(p.perks.includes('cool')?5:3)+' 줄여요. 제출할 때 게이지를 써요.';
    $('brakeText').innerHTML=text+(!full&&!trapPhase?' <small>'+p.gauge+'/'+Rush.capacity(g)+'</small>':'');
    button.title=title;
    button.setAttribute('aria-label',text+' · 게이지 '+p.gauge+' / '+Rush.capacity(g)+' · '+title+(s.brakeArmed?' · 누르면 취소':''));
  }
  const show=!!g.locked||later;
  $('chips').hidden=!!g.locked;
  $('tactics').hidden=!show;
  if(!show)return;
  const slot=$('tactics');
  if(Rush.canReroute(g)){
    renderRoutes(slot);
  }else if(fake){
    const keepsLead=Rush.priority(g,{seat:0,...s,fake:isFake()})==='rainbow';
    slot.innerHTML='<div class="feintTitle">'+chip(3)+'<b>'+(isFake()?(keepsLead?'프리즘 · 선공 유지':'페이크 · 일반 순서'):'팟을 바꾸면 페이크')+'</b></div><div class="routes">'+
      potNames.slice(0,3).map((name,i)=>'<button class="'+tags[i]+'" aria-pressed="'+(s.pot===i)+'">'+name+(i===g.locked[0].pot?' ★':'')+'</button>').join('')+'</div>';
    [...slot.querySelectorAll('button')].forEach((b,i)=>b.onclick=()=>choosePot(i));
  }else if(later){
    slot.innerHTML='<button id="delayPlay" class="minor" aria-pressed="'+s.wait+'">'+(s.wait?'후공 취소':'후공으로 내기')+'</button>';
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
  else if(g.turn===4&&g.options.wait&&p.chips[0]!==3)info='후공을 고르면 일반 카드보다 늦게 내요';
  else if(g.options.refill&&g.turn===4)info=g.round===1?'남은 패를 모두 유지하고 한 장 보충':g.options.handTax?'최다 손패 +2장 · 공동 최다 +1장':'마지막 턴 · 남은 패는 버려요';
  else if(g.options.reserve&&g.turn===4)info=g.round===1?'남긴 한 장은 다음 라운드로':'남긴 한 장은 버려요';
  else if(!g.history.length&&!g.locked)info=g.options.trapRewards?'최종 벌점이 가장 적으면 승리':g.options.handTax?'획득 장수와 손패 벌점 합이 낮으면 승리':'가져간 카드가 가장 적으면 승리';
  else {
    const f=paths().eligible;
    info=(g.locked?'다음 턴 ':'')+'팟별 상대 수 '+[0,1,2].map(i=>'<span>'+chip(i)+f[i]+'</span>').join('');
  }
  if(g.phase==='reveal'||g.phase==='settled'){
    info=special?potNames[special.pot]+' · '+Rush.traits[special.id].name:'칩 우선순위에 따라 공개 중';
  }
  if(['end','break'].includes(g.phase))info=g.phase==='end'?'게임 종료':'1라운드 종료';
  if(g.options.combo&&g.phase==='bet'){
    name=p.comboUsed?'콤보 소진':'콤보 '+comboLeft(p)+'회';
    if(selection.second)info=comboLabel(selection)+' · 순서 '+cardName(selection.card)+' · 합 '+Rush.playValue(previewBid(selection),g);
    else if(!p.comboUsed&&selection.card&&partners(selection.card).length)info='빛나는 카드를 더 고르면 콤보';
    else if(g.options.handTax&&finalTurn()&&!selection.card)info='손패 최다 +2 · 공동 +1 · 전원 동률 0';
    else if(g.options.handTax&&g.round===2&&!selection.card&&Rush.handFees(g)[0])info='현재 손패 최다 · 이대로 끝나면 +'+Rush.handFees(g)[0]+'장';
    else if(!g.history.length&&!g.locked&&!p.comboUsed&&p.hand.some(c=>partners(c).length))info='표시된 두 장으로 콤보';
    else if(g.options.adaptive&&g.turn===1&&!g.locked)info='다음 한도 · 폭발 +4 · 카드만 쌓이면 −2';
  }else if(g.options.refill&&g.phase==='bet')name='한 장 보충';
  const links=claimsPublic();
  if(g.phase==='bet'&&g.carried?.some(Boolean)){
    info='이월된 연쇄는 이번 턴까지';
  }
  if(links.length){
    name='연쇄 '+links.length+'건';
    info=links.length===1?names[links[0].seat]+' '+comboLabel(links[0])+' → '+bonusDest(links[0].chain)+' +'+Rush.chainBonus(g,links[0].chain):'각 팟의 첫 카드에만 적용';
  }
  if(g.phase==='bet'&&g.locked&&g.turn===4&&g.options.reroute){
    name=Rush.canReroute(g)?(routing()?'우회 중':'우회 1회'):Rush.canFake(g)?'페이크':selection.chain?comboLabel(selection):'우회 소진';
    info=movementHint();
  }else if(g.options.reroute&&g.phase==='bet'&&g.turn===4&&!g.locked&&p.chips[0]!==3&&!selection.card){
    info=p.rerouteUsed?'우회 소진 · 후공 가능':'칩 공개 후 우회 가능 · 한 판에 1회';
  }
  if(g.phase==='bet'){
    const pending=needLock()&&selection.attack;
    const traps=g.traps||[],attacks=g.attacks||[];
    if(pending){
      name=potNames[pending.pot]+' 덫 예약';
      info='다음 턴 예상 +'+Rush.trapBonus(g.pots[pending.pot].cards.length)+' · 공개 후 '+(p.gauge-g.options.trapCost)+'칸';
    }else if(traps.length+attacks.length){
      if(g.locked&&g.turn===4&&g.options.reroute){
        info='덫 '+(traps.length+attacks.length)+'건 · '+movementHint();
      }else if(traps.length+attacks.length===1){
        const a=traps[0]||attacks[0],active=traps.length>0;
        name=names[a.seat]+' 덫';
        info=(active?'이번 턴 확정':'다음 턴 예상')+' · '+potNames[a.pot]+' +'+(active?a.value:Rush.trapBonus(g.pots[a.pot].cards.length));
      }else{
        name='덫 '+(traps.length+attacks.length)+'건';
        info='이번 턴 '+traps.length+'건 · 다음 턴 '+attacks.length+'건';
      }
    }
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
  const readiness=g.options.combo&&g.phase==='bet'?'<div class="drawSummary">남은 콤보 '+g.players.map(p=>'<span>'+names[p.seat]+' '+(p.comboUsed?'소진':'<b>'+comboLeft(p)+'회</b>')+'</span>').join('')+'</div>':'';
  const note=special?'<div class="goal">'+potNames[special.pot]+' 팟 · '+Rush.traits[special.id].name+'</div><p>'+Rush.traits[special.id].desc+'</p>':'';
  openModal('intel','이번 판 · '+(isRun()?Runs.label(g):Modes.label(g.mode)),(isRun()?'<p>통과 목표 <b>'+goalLabel()+'</b> · 현재 '+Rush.rank(g,0)+'위</p>':'')+gaugeAttackDetails()+openChains(claimsPublic())+readiness+rerouteHelp()+note+extras+ability+(g.options.combo?comboHelp():'')+potHelp()+handHelp()+
    (g.phase==='bet'&&!(g.locked&&g.turn===4)?sketch:'')+'<h3>적용 규칙</h3><p>'+
    (Object.keys(variation).filter(k=>g.options[k]&&!(k==='reserve'&&g.options.refill)).map(k=>'<b>'+variation[k][0]+'</b> · '+variation[k][1]).join('<br>')||'클래식 기본 규칙')+
    '</p><button class="action" id="intelDone">계속하기</button>');
  $('intelDone').onclick=()=>dialog.close();
}

// Switching pots previews a move. Only a submitted redirect consumes it.
// Retain the original tactics while comparing either destination.
// Chip targets are public. Pending redirects are not.
function canSwitch(seat){
  return g.phase==='bet'&&g.turn===4&&g.options.reroute&&!!g.locked&&
    (Rush.canReroute(g,seat)||Rush.canFake(g,seat));
}
function movementHint(){
  const n=g.players.filter(p=>p.seat!==0&&canSwitch(p.seat)).length;
  return n?'상대 '+n+'명 이동 가능':'상대 팟 확정';
}
function routing(){return !!g.locked&&Rush.isReroute(g,selection)}
function chooseRoute(pot){
  const s=selection,from=g.locked[0].pot;
  if(!Rush.canReroute(g)||pot===s.pot||netBusy()||playing)return;
  if(!routing()){
    s.stored={card:s.card,second:s.second,wait:s.wait,brakeArmed:s.brakeArmed};
    s.wait=s.brakeArmed=s.power=false;s.second=null;
  }else if(pot===from&&s.stored){
    s.wait=s.stored.wait;s.brakeArmed=s.stored.brakeArmed;
    if(s.card===s.stored.card)s.second=s.stored.second;
    delete s.stored;
  }
  s.pot=pot;Pulse.play('tick');refresh();
}
function renderRoutes(slot){
  const from=g.locked[0].pot,moved=routing(),cost=g.options.rerouteCost;
  const home=moved?'<button class="backRoute" data-route="'+from+'">'+potNames[from]+' 복귀</button>':
    '<button id="delayPlay" aria-pressed="'+selection.wait+'">'+(selection.wait?'후공 취소':'후공')+'</button>';
  slot.innerHTML='<div class="feintTitle routeTitle">'+(moved?
    '우회 +'+cost+' · 한 장만':'우회 1회 · 카드에 +'+cost)+'</div><div class="routes divert">'+home+
    [0,1,2].filter(i=>i!==from).map(i=>'<button class="'+tags[i]+'" aria-pressed="'+(selection.pot===i)+'" data-route="'+i+'" aria-label="'+potNames[i]+' 팟 우회 +'+cost+'">'+potNames[i]+' 우회</button>').join('')+'</div>';
  slot.querySelectorAll('[data-route]').forEach(btn=>btn.onclick=()=>choosePot(+btn.dataset.route));
  if($('delayPlay'))$('delayPlay').onclick=()=>{
    if(netBusy()||playing)return;
    selection.wait=!selection.wait;Pulse.play('tick');refresh();
    $('delayPlay')?.focus({preventScroll:true});
  };
}
function rerouteHelp(){
  if(!g.options.reroute)return '';
  return '<h3>4턴의 우회 · 한 판에 한 번</h3><p>색 칩을 공개한 뒤 다른 팟을 누르면 <b>카드 한 장에 +'+g.options.rerouteCost+'</b>를 더해 옮겨요. 조커도 같은 수를 더해요. 벌점은 팟이 터질 때만 받아요. 원래 숫자로 일반 순서에 놓으며 콤보, 브레이크, 후공과 함께 쓸 수 없어요.</p>'+
    '<p>상대 칩의 ↗ 표시는 이동 가능한 상대예요. 카드 제출 전에는 원래 팟으로 돌아갈 수 있어요. 1라운드에 아끼면 2라운드 4턴에 쓸 수 있어요. 족보 예약은 팟이 고정되고 레인보우는 페이크로 이동해요.</p>'+
    '<div class="drawSummary">'+g.players.map(p=>'<span>'+names[p.seat]+' <b>'+(p.rerouteUsed?'사용함':'1회')+'</b></span>').join('')+'</div>';
}
