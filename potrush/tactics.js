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
  const parts=[comboLabel(e),e.bonus?'추가 +'+e.bonus:'',e.comboCharge?'충전 +1':'',e.reroute?potNames[e.announced]+'에서 우회 +'+e.rerouteCost:'',e.fake?potNames[e.announced]+'에서 팟 변경':'',e.wait?'늦게 내기':'',e.power?'브레이크':'',Runs.effectText(e.perkEffects)].filter(Boolean);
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
  return '<button type="button" id="brake" class="brake" aria-label="브레이크 '+p.gauge+' / '+max+'" title="게이지를 다 채우면 카드 숫자를 최대 '+(p.perks.includes('cool')?5:3)+' 줄여요. 카드를 내면 게이지를 모두 써요.">'+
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
      potNames[i]+' 팟 덫, 현재 '+n+'장 기준 첫 카드에 예상 +'+amount+'" aria-pressed="'+picked+'">'+
      '<span>'+chip(i)+potNames[i]+'</span><b>+'+amount+'</b><small>현재 '+n+'장</small></button>';
  }).join('');
  const rivals=g.players.slice(1).map(p=>'<div><b>'+names[p.seat]+'</b><span>'+p.chips.map(i=>chip(i)).join('')+'</span></div>').join('');
  openModal('gaugeAttack','덫을 놓을 팟을 고르세요',
    '<div class="attackIntro">'+bolt()+'<b>게이지 '+cost+'칸</b><span>칩 공개 때 '+current+'칸 → <strong>'+(current-cost)+'칸</strong></span></div>'+
    '<div class="attackRivals"><strong>'+(g.turn===4?'다음 턴에는 칩 4개를 다시 받아요':'상대에게 남은 칩')+'</strong>'+rivals+'</div>'+
    '<section class="attackMode"><div class="attackHeading"><b>'+when+' 첫 카드</b><span>현재 카드 수로 예상</span></div>'+
    '<div class="attackTargets">'+targets+'</div>'+
    '<p class="attackExplain">다음 턴 시작 때 팟에 3장이 있으면 첫 카드에 <b>3 + 1 = 4</b>를 더해요. 덫 하나당 최대 +9예요. 내 카드도 걸릴 수 있어요.</p>'+
    (g.options.trapRewards?'<div class="trapPerks"><span>아무도 안 내면<b>게이지 +1칸</b></span><span>상대 벌점이 늘면<b>내 벌점 −1장</b></span></div>':'')+'</section>'+
    '<button id="attackClear" class="minor">'+(s.attack?'덫 취소':'덫 놓지 않기')+'</button>'+
    '<div class="attackFoot">'+(current===Rush.capacity(g)?'덫을 놓으면 이번 턴엔 브레이크를 쓸 수 없어요.':'게이지 '+Rush.capacity(g)+'칸을 모으면 브레이크로 카드 숫자를 줄일 수 있어요.')+'</div>');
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
      '<b>'+potNames[a.pot]+' +'+power+'</b><span>'+(a.live?'이번 턴 첫 카드':'다음 턴 예상')+'</span></div>';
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
    const text=pending?potNames[pending.pot]+' 덫':trapReady?'덫 놓기':trapPhase?'덫 '+p.gauge+'/'+cost+'칸':
      spent?'덫 설치됨':routing()?'우회 중':!full?'브레이크':s.power?'−'+amount+' 적용':s.brakeArmed?'선택됨':pre?'칩 공개 후':
      !s.card?'브레이크':!amount?'감소 없음':'브레이크 −'+amount;
    const title=pending?text+' 선택 · 칩 공개 후 게이지 '+(p.gauge-cost)+'칸 남음 · 눌러 변경하거나 취소':
      trapPhase?'게이지 '+cost+'칸으로 덫을 놓아요. 다음 턴에 먼저 내면 걸려요.':spent?'덫 설치 · '+potNames[spent.pot]:
      '브레이크 · 카드 숫자를 최대 '+(p.perks.includes('cool')?5:3)+' 줄여요. 숫자가 줄면 게이지를 모두 써요.';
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
    const why='★ 원래 팟 · '+(keepsLead?(isFake()?'프리즘으로 먼저':'먼저 내기'):'일반 순서');
    slot.innerHTML='<div class="feintTitle">'+chip(3)+'<b>'+why+'</b></div><div class="routes">'+
      potNames.slice(0,3).map((name,i)=>'<button class="'+tags[i]+'" aria-label="'+name+(i===g.locked[0].pot?' 원래 팟':' 팟으로 바꾸기')+'" aria-pressed="'+(s.pot===i)+'">'+name+(i===g.locked[0].pot?' ★':'')+'</button>').join('')+'</div>';
    [...slot.querySelectorAll('button')].forEach((b,i)=>b.onclick=()=>choosePot(i));
  }else if(later){
    slot.innerHTML='<button id="delayPlay" class="minor" aria-pressed="'+s.wait+'">'+(s.wait?'늦게 내기 취소':'늦게 내기')+'</button>';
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
// Show what these cards add to the displayed pot after any brake.
function comboAddition(s){
  const bid=previewBid({seat:0,...s});
  if(s.pot==null||isDark(s.pot))return Rush.playValue(bid,g);
  return cardAddition(Rush.preview(g,bid));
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
    info=isFake()?'★를 누르면 원래 팟으로 돌아가요':'팟을 바꾸면 일반 카드와 함께 내요';
  }else if(g.options.powers)info=Rush.heroes[p.hero].name+' · '+Rush.heroes[p.hero].desc;
  else if(g.turn===4&&g.options.wait&&p.chips[0]!==3)info='늦게 내기를 누르면 일반 카드 뒤에 내요';
  else if(g.options.refill&&g.turn===4)info=g.round===1?(g.options.fullChains?'남은 손패는 2라운드로 이어져요':'남은 손패에 새 카드 한 장을 더해요'):g.options.handTax?'손패가 가장 많으면 벌점이 늘 수 있어요':'마지막 턴 · 남은 패는 버려요';
  else if(g.options.reserve&&g.turn===4)info=g.round===1?'남긴 한 장은 다음 라운드로':'남긴 한 장은 버려요';
  else if(!g.history.length&&!g.locked)info=g.options.trapRewards?'두 라운드 합쳐 벌점이 가장 적으면 승리':g.options.handTax?'가져간 카드와 손패 벌점의 합이 적으면 승리':'가져간 카드가 가장 적으면 승리';
  else {
    const f=paths().eligible;
    info=(g.locked?'다음 턴 ':'')+'올 수 있는 상대 '+[0,1,2].map(i=>'<span>'+chip(i)+f[i]+'</span>').join('');
  }
  if(g.phase==='reveal'||g.phase==='settled'){
    info=special?potNames[special.pot]+' · '+Rush.traits[special.id].name:'카드를 순서대로 공개하고 있어요';
  }
  if(['end','break'].includes(g.phase))info=g.phase==='end'?'게임 종료':'1라운드 종료';
  if(g.options.combo&&g.phase==='bet'){
    name=(g.options.freeRuns?'페어 계열 ':'콤보 ')+comboLeft(p)+'회';
    const example=runExample(selection);
    if(selection.second){
      name=comboLabel(selection);
      const extra=p.hand.filter(c=>extendsRun(selection,c));
      info=extra.length?(extra.length===1?cardName(extra[0])+'도 누르면':'빛나는 카드를 더하면')+' 3장 연속':
        cardName(selection.card)+' 기준으로 순서 결정 · 팟 +'+comboAddition(selection);
    }else if(example){
      name='3장 연속 가능';
      info=example.map(cardName).join(' → ');
    }
    else if(selection.card&&partners(selection.card).length)info='빛나는 카드도 누르면 두 장을 내요';
    else if(g.options.handTax&&finalTurn()&&!selection.card)info='손패 최다 +2 · 공동 +1 · 모두 같으면 0';
    else if(g.options.handTax&&g.round===2&&!selection.card&&Rush.handFees(g)[0])info='이대로 끝나면 손패 벌점 +'+Rush.handFees(g)[0]+'장';
    else if(!g.history.length&&!g.locked&&p.hand.some(c=>partners(c).length))info='표시된 카드를 눌러 짝을 찾아요';
    else if(g.options.adaptive&&g.turn===1&&!g.locked)info='팟이 터지면 다음 턴 한도가 올라요';
  }else if(g.options.refill&&g.phase==='bet')name='한 장 보충';
  const links=claimsPublic();
  if(g.phase==='bet'&&g.carried?.some(Boolean)){
    info='지난 턴의 추가 효과는 이번 턴까지예요';
  }
  if(links.length){
    name='첫 카드';
    info=links.length===1?names[links[0].seat]+' '+comboLabel(links[0])+' → '+bonusDest(links[0].chain)+' +'+Rush.chainBonus(g,links[0].chain):'표시된 팟의 첫 카드에만 더해요';
  }
  if(g.phase==='bet'&&g.locked&&g.turn===4&&g.options.reroute){
    name=Rush.canReroute(g)?(routing()?'우회 중':'우회 1회'):Rush.canFake(g)?'팟 바꾸기':selection.chain?comboLabel(selection):'우회 없음';
    info=movementHint();
  }else if(g.options.reroute&&g.phase==='bet'&&g.turn===4&&!g.locked&&p.chips[0]!==3&&!selection.card){
    info=p.rerouteUsed?'우회 없음 · 늦게 내기 가능':'칩 공개 후 우회 가능 · 한 판에 1회';
  }
  if(g.phase==='bet'){
    const pending=needLock()&&selection.attack;
    const traps=g.traps||[],attacks=g.attacks||[];
    if(pending){
      name=potNames[pending.pot]+' 덫 선택';
      info='다음 턴 예상 +'+Rush.trapBonus(g.pots[pending.pot].cards.length)+' · 공개 후 게이지 '+(p.gauge-g.options.trapCost)+'칸';
    }else if(traps.length+attacks.length){
      if(g.locked&&g.turn===4&&g.options.reroute){
        info='덫 '+(traps.length+attacks.length)+'건 · '+movementHint();
      }else if(traps.length+attacks.length===1){
        const a=traps[0]||attacks[0],active=traps.length>0;
        name=a.seat===0?'내 덫':names[a.seat]+'의 덫';
        info=(active?'이번 턴':'다음 턴 예상')+' · '+potNames[a.pot]+' +'+(active?a.value+' 포함':Rush.trapBonus(g.pots[a.pot].cards.length));
      }else{
        name='덫 '+(traps.length+attacks.length)+'건';
        info='이번 턴 '+traps.length+'건 · 다음 턴 '+attacks.length+'건';
      }
    }
  }
  if(g.phase==='bet'&&g.locked&&selection.chain){
    const s=selection;
    name=comboLabel(s);
    info=potNames[s.pot]+' +'+comboAddition(s)+' · '+bonusDest(s.chain)+(s.chain.kind==='triple'?' 각각':'')+' +'+Rush.chainBonus(g,s.chain)+' 포함';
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
    '<small>'+(x.remaining.length===1?(x.remaining[0]===3?'어느 팟이든':potNames[x.remaining[0]]+' 칩'):'')+'</small></div>').join('')+
    (g.turn===4||g.turn===3&&g.locked?'<p>숫자는 상대에게 남은 칩의 개수예요. 레인보우 칩은 어느 팟이든 고를 수 있어요.</p>':'<p>예를 들어 빨강 옆에 2가 보이면 상대 두 명이 빨강에 낼 수 있어요. 레인보우가 남은 상대는 세 팟에 모두 포함돼요.</p>');
  const readiness=g.options.combo&&g.phase==='bet'?'<div class="drawSummary">'+(g.options.freeRuns?'남은 페어·투페어·트리플 ':'남은 콤보 ')+g.players.map(p=>'<span>'+names[p.seat]+' <b>'+comboLeft(p)+'회</b></span>').join('')+'</div>':'';
  const note=special?'<div class="goal">'+potNames[special.pot]+' 팟 · '+Rush.traits[special.id].name+'</div><p>'+Rush.traits[special.id].desc+'</p>':'';
  const chips=g.phase==='bet'&&!(g.locked&&g.turn===4)?sketch:'';
  openModal('intel','이번 판 · '+(isRun()?Runs.label(g):Modes.label(g.mode)),(isRun()?'<p>통과 목표 <b>'+goalLabel()+'</b> · 현재 '+Rush.rank(g,0)+'위</p>':'')+gaugeAttackDetails()+openChains(claimsPublic())+readiness+chips+note+extras+ability+rerouteHelp()+(g.options.combo?comboHelp():'')+potHelp()+handHelp()+
    '<h3>적용 규칙</h3><p>'+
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
  return n?'상대 '+n+'명 팟 변경 가능':'상대 팟 확정';
}
function routing(){return !!g.locked&&Rush.isReroute(g,selection)}
function chooseRoute(pot){
  const s=selection,from=g.locked[0].pot;
  if(!Rush.canReroute(g)||pot===s.pot||netBusy()||playing)return;
  if(!routing()){
    s.stored={card:s.card,second:s.second,third:s.third,wait:s.wait,brakeArmed:s.brakeArmed};
    s.wait=s.brakeArmed=s.power=false;s.second=s.third=null;
  }else if(pot===from&&s.stored){
    s.wait=s.stored.wait;s.brakeArmed=s.stored.brakeArmed;
    if(s.card===s.stored.card){s.second=s.stored.second;s.third=s.stored.third}
    delete s.stored;
  }
  s.pot=pot;Pulse.play('tick');refresh();
}
function renderRoutes(slot){
  const from=g.locked[0].pot,moved=routing(),cost=g.options.rerouteCost;
  const home=moved?'<button class="backRoute" data-route="'+from+'">'+potNames[from]+' 복귀</button>':
    '<button id="delayPlay" aria-label="'+(selection.wait?'늦게 내기 취소':'일반 카드보다 늦게 내기')+'" aria-pressed="'+selection.wait+'">'+(selection.wait?'취소':'늦게 내기')+'</button>';
  slot.innerHTML='<div class="feintTitle routeTitle">'+(moved?
    '한 장만 · 카드에 +'+cost:selection.wait?'일반 카드 뒤에 내요':'팟을 바꾸면 카드에 +'+cost)+'</div><div class="routes divert">'+home+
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
  const cost=g.options.rerouteCost;
  return '<h3>4턴에 팟을 바꾸는 법</h3><p><b>우회</b>는 두 라운드를 통틀어 한 번만 쓸 수 있어요. 4턴에 색 칩을 공개한 뒤 다른 팟을 누르세요. 예를 들어 5를 내면 새 팟에 더하는 숫자는 <b>5 + '+cost+' = '+(5+cost)+'</b>이에요. 내는 순서는 원래 숫자 5로 정해요.</p>'+
    '<p>우회할 때는 한 장만 내요. 조커도 +'+cost+'예요. 브레이크와 늦게 내기는 쓸 수 없어요. 카드를 내기 전에 원래 팟으로 돌아가면 우회 기회가 남아요.</p>'+
    '<p><b>레인보우</b>로 팟을 바꾸면 우회 기회를 쓰지 않아요. 투페어나 트리플을 고르면 팟이 고정돼요. 상대 칩 옆의 <b>↗</b>는 아직 팟을 바꿀 수 있다는 뜻이에요.</p>'+
    '<div class="drawSummary">'+g.players.map(p=>'<span>'+names[p.seat]+' <b>'+(p.rerouteUsed?'사용함':'1회')+'</b></span>').join('')+'</div>';
}
