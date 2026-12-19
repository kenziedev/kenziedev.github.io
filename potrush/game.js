'use strict';
const $=id=>document.getElementById(id);
const {card,chip,icon}=Art;
const asset=path=>window.RUSH_FILES?.[path]||path;
const originalNames=['나','모카','유령이','개굴','문어링','밤비'];
let names=originalNames.slice(),gameRandom=Math.random;
const animals=['panda-face','cat-face','ghost-cute','frog','octopus-cute','bat-cute'];
const potNames=['빨강','초록','파랑','레인보우'], tags=['red','green','blue','wild'];
const levels=['쉬움','보통','어려움'];
const avatar=s=>{
  if(g?.options?.powers)return heroFace(g.players[s].hero);
  if(s===0)return Album.avatar();
  const seat=s;
  return '<img class="avatar" alt="" draggable="false" src="'+asset('assets/avatars/'+animals[seat]+'.png')+'">';
};
const back=()=>Album.back();
const cardName=c=>c.value?c.suit+c.rank:(c.red?'빨강':'검정')+' 조커';
const verbose=c=>cardName(c)+((c.value>10||c.value<2) ?' ('+(isMagic(c)?'절반':c.value)+')':'');
const pressed=(el,val)=>el.setAttribute('aria-pressed',String(val));
const reduced=window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const dialog=$('modal'),content=$('content');
const sfxNames=['card-fan-1','card-place-2','card-slide-2','chip-lay-1','chips-stack-2','confirmation_001','select_002','error_001'];
const music=new Audio(asset('assets/sounds/chilllofir-loop.ogg'));
music.loop=true;music.volume=.16;music.preload='none';
const settingsKey='potrush.prefs.12';
let prefs={};
try {prefs=JSON.parse(localStorage.getItem(settingsKey)||localStorage.getItem('potrush.prefs.11'))||{}}catch{}
let muted=prefs.muted===true,bgm=prefs.bgm===true,speed=[1,2,4].includes(prefs.speed)?prefs.speed:1;
let g,selection,epoch=0,fast=false,playing=false,pressure=0,rewards=[],recap='';
function saveSettings(){
  if(g.mode==='classic'&&!g.tutorial)prefs={n:g.n,level:g.level};
  try{localStorage.setItem(settingsKey,JSON.stringify({...prefs,muted,bgm,speed}))}catch{}
}
function changeSpeed(s){
  if(![1,2,4].includes(s))return;
  speed=s;audioUpdate();saveSettings();
}
function sound(i){
  if(muted||document.hidden)return;
  const a=new Audio(asset('assets/sounds/'+sfxNames[i]+'.ogg'));a.volume=.26;
  a.play().catch(()=>{});
}
function audioUpdate(){
  const paused=document.hidden||fast||held||dialog.open;
  Pulse.set({muted,paused,level:pressure,speed});
  music.volume=pressure===4?.025:pressure>=2?.075:.16;
  if(bgm&&!document.hidden){if(music.paused)music.play().catch(()=>{})}else music.pause();
  $('audio').innerHTML=icon(muted&&!bgm?'muted':'audio');
}
function tension(level){
  pressure=level??(g.phase==='bet'?0:Math.max(0,...g.pots.map((p,i)=>{
    const r=isDark(i)?0:shownSum(i)/Rush.limit(g,i);return r>=.9?3:r>=.75?2:r>=.5?1:0;
  })));
  audioUpdate();
}
function unlockAudio(){Pulse.unlock();if(bgm&&music.paused)audioUpdate()}
document.addEventListener('pointerdown',unlockAudio);
document.addEventListener('keydown',unlockAudio);
document.addEventListener('visibilitychange',audioUpdate);
dialog.addEventListener('close',audioUpdate);
const isMagic=c=>g.options.joker&&c.value===0;
function formula(before,c,event){
  const total=event?.sum??Rush.nextSum(g,before,c);
  if(event?.reroute)return before+'+'+c.value+'+'+event.rerouteCost+(event.bonus?'+'+event.bonus:'')+'='+total;
  if(event?.bonus||g.options.lightChain&&event?.chain){
    const raw=Rush.playValue(event,g,c),bonus=event.bonus||0;
    const cost=raw+bonus-(total-before);
    return before+'+'+raw+(cost?'−'+cost:'')+(bonus?'+'+bonus:'')+'='+total;
  }
  if(isMagic(c))return before+' ÷ 2 → '+total;
  if(event?.second){
    const values=comboCards(event).map(c=>c.value).reverse();
    const brake=values.reduce((sum,n)=>sum+n,0)-(total-before);
    return before+'+'+values.join('+')+(brake?'−'+brake:'')+'='+total;
  }
  return before+' + '+(total-before)+' = '+total;
}
// On the table the bonus is already in the number players see. A history
// entry retains the raw starting sum and the separately recorded bonus.
function tableFormula(before,card,event){
  if(!event.bonus)return formula(before,card,event);
  if(isMagic(card))return before+' ÷ 2 → '+Math.floor(before/2)+' + '+event.bonus+(event.reroute?' + '+event.rerouteCost:'')+' = '+event.sum;
  return formula(before+event.bonus,card,{...event,bonus:0});
}
const finalTurn=()=>g.round===2&&g.turn===4;
const needLock=()=>g.options.blind&&!g.locked;
const complete=()=>!selection.partial&&selection.chip!==null&&selection.pot!==null&&(needLock()||!!selection.card)&&(!selection.plan||!!selection.chain);
const leadBadge=s=>g.lead===s?'<span class="lead" title="숫자와 무늬 색이 같으면 이 자리부터 시계 방향으로 내요">선</span>':'';
function clearChoice(previewId,secondId,thirdId){
  // A network snapshot recreates the hand. Rebind the selected cards to the new
  // objects, giving an already declared pair precedence over a preview.
  const target=g.locked?.[0],find=id=>g.players[0].hand.find(c=>c.id===id)??null;
  const card=target?find(target.card?.id??previewId):null;
  const second=card?find(target.second?.id??secondId):null;
  const third=second&&!target?.chain&&g.options.freeRuns?find(thirdId):null;
  const chain=target?.chain;
  selection={card,second,third,chain:chain?.full?{...chain,proof:chain.proof.map(c=>find(c.id))}:chain??null,chip:target?.chip??null,pot:target?.pot??null,manualWild:false,wait:false,brakeArmed:false,power:false};
}
function launchMatch({mode,n,level,options,seed,names:roster,tutorial=false,startup=false}){
  if(Online.active())return Online.open();
  epoch++;fast=playing=false;dialog.close();resetStage();resetNetwork();
  rewards=[];recap='';
  gameRandom=seed==null?Math.random:seedRng(String(seed));
  // Deck codes repeat the deal. The three players' styles reroll independently.
  const config=tutorial?{...options,humans:[0,1,2,3]}:
    mode==='classic'?{...options,styleSeed:globalThis.crypto?.randomUUID?.()||Math.random().toString(36)}:options;
  g=Rush.create(n,level,gameRandom,config);
  if(tutorial)Lesson.prepare(g);
  Coach.reset(tutorial);
  g.mode=mode;g.seed=seed;if(startup)g.preview=true;
  names=roster?roster.slice():originalNames.slice();
  beginBet();if(!tutorial)saveSettings();
}
function defaultMatch(){
  launchMatch({mode:'classic',n:4,startup:true,
    level:[0,1,2].includes(prefs.level)?prefs.level:0,options:Modes.defaults()});
}
function beginBet(previewId,secondId,deal=true,thirdId){
  playing=fast=false;clearChoice(previewId,secondId,thirdId);tension(0);clearFocus();Mood.clear();
  modeHeader();
  $('round').textContent=g.round;$('turn').textContent=g.turn;
  $('game').classList.toggle('final',finalTurn());
  $('lineup').hidden=true;$('lineup').replaceChildren();
  for(const id of ['hand','controls','player'])$(id).hidden=false;
  $('opponents').dataset.count=g.n-1;
  $('commit').className='action';$('commit').disabled=false;
  players();renderHand();refresh();
  if(finalTurn()&&!g.locked&&!g.tutorial){
    banner('final','FINAL TURN',(isRun()?goalLabel()+' 목표':'마지막 한 수')+' · 현재 '+Rush.rank(g,0)+'위',1600);
    Pulse.play('final');
  }else if(g.n>=5&&g.turn===2&&!g.locked&&!onlineHuman(4))Mood.show(4,'thinking',speed);
  if(deal)Deal.play();
}
function rankBadge(seat){
  const r=Rush.rank(g,seat);
  const tied=g.players.filter(p=>Rush.rank(g,p.seat)===1).length;
  const leader=r===1&&tied!==g.n;
  return '<span class="place'+(leader?' top':'')+'" title="'+(leader&&tied>1?'공동 ':'')+r+'위">'+
    (leader?icon('crown'):'')+r+'위</span>';
}
// A hand size must not reveal an unflipped combo. Save its public size
// while betting and reduce it only when the corresponding move resolves.
let publicSizes=[];
function handCount(p,n,fee){
  if(!g.options.handTax)return '';
  const hint=fee?(g.phase==='end'?' · 손패 벌점 +':' · 현재 가장 많음, 지금 끝나면 벌점 +')+fee+'장':'';
  return '<span class="handCount'+(fee?' atRisk':'')+'" title="손패 '+n+'장'+hint+'">손패 '+n+(fee?' <b>'+(g.phase==='end'?'벌점+'+fee:finalTurn()?'벌점+'+fee:'최다')+'</b>':'')+'</span>';
}
function players(active=-1){
  if(g.phase==='bet'&&g.options.handTax)publicSizes=g.players.map(p=>p.hand.length);
  const fees=g.options.handTax&&g.phase!=='reveal'?Rush.handFees(g):[];
  $('opponents').innerHTML=g.players.slice(1).map(p=>{
    const unresolved=g.options.handTax&&g.phase==='reveal'&&!g.history.at(-1).events.some(e=>e.seat===p.seat);
    const n=unresolved?publicSizes[p.seat]:p.hand.length,b=g.locked?.[p.seat];
    const first=Rush.rank(g,p.seat)===1&&g.players.some(x=>x.total!==p.total);
    return '<div id="seat'+p.seat+'" class="bot '+(onlineHuman(p.seat)?'human ':'')+(p.seat===active?'now ':'')+(first?'leader':'')+'" aria-label="'+names[p.seat]+', '+Rush.rank(g,p.seat)+'위, 합계 '+p.total+'장'+(g.options.handTax?', 손패 '+n+'장':'')+'">'+
      '<span class="portrait">'+avatar(p.seat)+'</span><div class="botInfo"><div class="name"><span><span class="nick">'+names[p.seat]+'</span>'+leadBadge(p.seat)+'</span><b>'+p.total+'장</b></div>'+
      '<div class="rack">'+(b?'<span class="target '+tags[b.pot]+'">'+chip(b.chip)+potNames[b.pot]+(b.chain?' '+(b.chain.kind==='triple'?'트리플':'투페어'):canSwitch(p.seat)?' ↗':' 팟')+'</span>':tags.map((_,i)=>chip(i,p.chips.includes(i)?'':'spent')).join(''))+'</div></div>'+
      '<div class="mini">'+Array.from({length:n},(_,i)=>'<i style="--j:'+(i-(n-1)/2)+';--k:'+Math.abs(i-(n-1)/2)+'">'+back()+'</i>').join('')+'</div>'+rankBadge(p.seat)+handCount(p,n,fees[p.seat])+miniGauge(p)+'</div>'
  }).join('');
  $('player').innerHTML='<div class="info">'+avatar(0)+'<span>나'+leadBadge(0)+'</span></div><div class="score">'+(g.options.handTax?leadBadge(0):'')+rankBadge(0)+'<b>'+g.players[0].total+'장</b></div>'+
  handCount(g.players[0],g.players[0].hand.length,fees[0])+gaugeMarkup()+
  (g.options.exchange&&g.phase==='bet'&&!g.locked?'<button id="swap" class="minor" disabled>'+(g.players[0].exchanged?'교환 완료':'한 장 교환')+'</button>':'');
  if($('swap'))$('swap').onclick=swapCard;
  if($('brake'))$('brake').onclick=toggleBrake;
}
function cosmeticsChanged(){
  document.querySelectorAll('#player .avatar,#race .mine .avatar').forEach(el=>el.outerHTML=avatar(0));
  document.querySelectorAll('#opponents .mini i,#lineup .face:not(.shown)').forEach(el=>el.innerHTML=back());
}
function swapCard(){
  if(netBusy()||!selection.card||g.players[0].exchanged||g.locked||g.phase!=='bet')return;
  const old=selection.card;
  selection.card=Rush.exchange(g,old,gameRandom);
  players();renderHand();refresh();Pulse.play('swap');
  message('교환 완료',cardName(old)+' → <b>'+verbose(selection.card)+'</b>'+(needLock()?' · 칩을 고르세요.':''));
}
function renderHand(){
  const p=g.players[0];
  $('hand').classList.toggle('five',p.hand.length===5);
  $('hand').classList.toggle('six',p.hand.length===6);
  $('hand').innerHTML=p.hand.map((c,i)=>{
    const a=i-(p.hand.length-1)/2;
    return '<button class="handcard" style="--a:'+a*2.7+'deg;--offset:'+Math.abs(a)*4+'%" aria-label="'+verbose(c)+' 카드" title="'+verbose(c)+'">'+card(c)+
      (g.options.combo?'<span class="linkTag" hidden></span>':'')+
      (newCard(p,c)?'<span class="fresh">NEW</span>':'')+
      (c.value>10||c.value<2?'<span class="number">'+(isMagic(c)?'½':c.value)+'</span>':'')+'</button>'
  }).join('');
  Array.from($('hand').children).forEach((b,i)=>{
    b.onclick=()=>{
      if(g.phase!=='bet'||(netBusy()&&!canPreviewWhileWaiting()))return;
      selectFace(p.hand[i]);
      sound(2);refresh();
    };
    if(newCard(p,p.hand[i]))b.classList.add('justDrawn');
    if(!reduced&&!g.locked&&b.classList.contains('justDrawn'))b.animate([{opacity:0,translate:'26px -24px',rotate:'9deg'},{opacity:1,translate:'0 0',rotate:'0deg'}],{duration:360,delay:100,easing:'ease-out',fill:'backwards'});
    else if(!reduced&&!g.locked)b.animate([{opacity:.25,translate:'0 18px'},{opacity:1,translate:'0 0'}],{duration:180,delay:i*40,fill:'backwards'});
  });
  $('chips').innerHTML=tags.map((k,i)=>'<button class="selectchip '+k+'" aria-label="'+potNames[i]+' 칩" title="'+potNames[i]+' 칩'+(i===3?' · 팟을 직접 선택':'')+'" '+(p.chips.includes(i)&&!g.locked?'':'disabled')+'>'+chip(i)+'</button>').join('');
  Array.from($('chips').children).forEach((b,i)=>b.onclick=()=>chooseChip(i));
}
function chooseChip(i){
  if(netBusy()||g.phase!=='bet'||g.locked||!g.players[0].chips.includes(i))return;
  const n=selection.chip===i?null:i;selection.chip=n;
  selection.manualWild=n===3;
  selection.pot=n===3?null:n;if(n===3)Pulse.play('tick');else sound(3);refresh()
}
function choosePot(i){
  if(playing||netBusy())return;
  if(g.locked){
    if(Rush.canReroute(g))chooseRoute(i);
    else if(Rush.canFake(g)){selection.pot=i;Pulse.play('tick');refresh()}
    return;
  }
  if(g.phase!=='bet'){
    if(g.phase==='end'||g.phase==='break')results();
    return;
  }
  const p=g.players[0];
  // Only an explicit rainbow choice should override an available colour.
  if(selection.manualWild)selection.pot=selection.pot===i?null:i;
  else if(p.chips.includes(i)||p.chips.includes(3)){
    selection.chip=p.chips.includes(i)?i:3;selection.pot=i;
  }else{
    const kept=selection.pot===null?'다른 팟을 고르세요.':'<b>'+potNames[selection.pot]+' 선택 유지</b>';
    sound(7);message('칩 없음',potNames[i]+' 칩과 레인보우를 다 썼어요. '+kept);return;
  }
  sound(3);refresh();
}
function buildPots(){
  $('pots').innerHTML=Rush.limits.map((limit,i)=>'<button id="pot'+i+'" class="pot '+tags[i]+'"><img class="rim" alt="" src="'+Art.pots[i]+'"><span class="pot-label">'+tags[i].toUpperCase()+'</span><span class="value"><span>0</span><i>/</i><small>'+limit+'</small></span><span class="stack"></span><span class="potcard"></span><span class="preview" hidden></span><span class="chainBadge" hidden></span></button>').join('');
  Rush.limits.forEach((_,i)=>$('pot'+i).onclick=()=>choosePot(i))
}
function pots(active=-1){
  g.pots.forEach((p,i)=>{
    const b=$('pot'+i),l=Rush.limit(g,i),top=p.cards.at(-1),on=g.phase==='bet'&&i===selection.pot;
    const dark=isDark(i),special=g.special?.pot===i?Rush.traits[g.special.id]:null;
    const spent=g.phase==='bet'&&!g.locked&&!g.players[0].chips.some(c=>c===i||c===3);
    b.classList.toggle('spentPot',spent);
    pressed(b,on);b.disabled=g.phase!=='bet'||(!!g.locked&&!Rush.canFake(g)&&!Rush.canReroute(g))||netBusy();
    const bonus=potBonus(i),total=p.sum+bonus;
    const firstBurst=!dark&&bonus>0&&(g.options.joker?Math.floor(p.sum/2)+bonus:total)>=l;
    Heat.set(b,dark?0:total,l,p.cards.length);
    b.setAttribute('aria-label',potNames[i]+' 팟 '+(dark?'미상':total)+' / '+l+', '+p.cards.length+'장'+(special?' '+special.name:'')+(spent?' · 칩 소진':''));
    b.querySelector('.value span').textContent=dark?'?':total;
    b.querySelector('.value small').textContent=l;
    b.classList.toggle('tight',!dark&&l-total<=3);
    b.classList.toggle('altered',!!special);
    b.classList.toggle('feint',on&&(isFake()||routing()));
    const alternative=Rush.canReroute(g)&&i!==g.locked[0].pot;
    if(alternative)b.setAttribute('aria-label',b.getAttribute('aria-label')+' · 우회 +'+g.options.rerouteCost);
    b.querySelector('.pot-label').textContent=special?special.name:tags[i].toUpperCase();
    b.querySelector('.stack').innerHTML=icon('cards')+p.cards.length+'장';
    const carried=p.carriedCount||0,onlyCarry=carried>0&&carried===p.cards.length;
    if(onlyCarry)b.querySelector('.stack').textContent='남은 '+carried+'장';
    const mini=b.querySelector('.potcard');mini.innerHTML=onlyCarry?back():top?card(top):'';mini.classList.toggle('burst',active===i);
    const badge=b.querySelector('.preview'),show=g.phase==='bet'&&!selection.partial&&selection.card&&(on||alternative||(selection.pot===null&&(g.players[0].chips.includes(i)||g.players[0].chips.includes(3))));
    badge.hidden=!show;
    if(show){
      const action=previewBid({seat:0,...selection,pot:i,chip:selection.chip??(g.players[0].chips.includes(i)?i:3)});
      if(alternative)Object.assign(action,{second:null,third:null,power:false,wait:false});
      const calc=Rush.preview(g,action);
      badge.classList.toggle('danger',!dark&&calc.sum>=l);
      badge.textContent=dark?'합계 숨김':tableFormula(p.sum,selection.card,{...action,...calc})+(calc.sum>=l?' !':'');
    }
    const prior=g.options.adaptive&&g.phase==='bet'&&g.turn>1?g.history.at(-1)?.limits[i]:null;
    const shift=prior!=null&&prior!==l?'한도 '+prior+'→'+l:'';
    if(firstBurst&&!show){
      badge.hidden=false;badge.textContent='첫 카드에 폭발';badge.classList.add('danger');
    }else if(shift&&!show&&!spent){
      badge.hidden=false;badge.textContent=shift;badge.classList.remove('danger');
    }
    badge.classList.toggle('capShift',!firstBurst&&!!shift&&!show&&!spent);
    const notes=(firstBurst?' · 첫 카드에 폭발':'')+(shift?' · '+shift:'')+(carried?' · 지난 라운드 '+carried+'장 포함':'');
    if(notes)b.setAttribute('aria-label',b.getAttribute('aria-label')+notes);
    b.title=potNames[i]+' 팟 · '+(spent?'칩 소진 · ':'')+l+' 이상이면 폭발'+(special?' · '+special.desc:'')+notes+(top&&!dark&&!onlyCarry?'\n'+p.cards.slice(carried).map(cardName).join('  '):'');
    b.classList.remove('overload');sideBadges(b,i,bonus);
  });
  if(typeof Forecast!=='undefined')Forecast.render();
}
function message(status,text){$('phase').textContent=status;$('message').innerHTML=text}
function previewText(s){
  const i=s.pot;
  if(isDark(i))return '합계 숨김';
  const {sum,limit}=Rush.preview(g,previewBid({seat:0,...s}));
  return sum>=limit?'<strong>터지면 벌점 '+(g.pots[i].cards.length+Rush.size(s))+'장</strong>':'<b>'+sum+' / '+limit+'</b>';
}
function actionLabel(s){
  if(s.partial)return s.partial.rank+' 한 장 더 고르세요';
  if(s.pot===null)return '팟을 골라 주세요';
  if(needLock()&&s.attack&&!s.plan&&s.pot!=null)return potNames[s.pot]+' 칩 + '+gaugeAttackName(s.attack.kind)+' 공개';
  if(needLock()&&s.plan)return s.chain?chainName(s.chain)+(s.chain.full&&s.chain.kind==='twoPair'?' +'+s.card.value:' 확정')+' · 칩 공개':'공격할 팟을 고르세요';
  if(needLock()){
    const pot=potNames[s.pot];
    return s.chip===3?'레인보우 → '+pot+' 공개':pot+(s.card&&!s.attack?' 칩만 공개':' 칩 공개');
  }
  if(!s.card)return '카드를 골라 주세요';
  if(!g.locked)return '카드 내기';
  const play=s.chain?.full?comboLabel(s)+(s.chain.kind==='twoPair'?' +'+s.card.value:'')+' '+Rush.size(s)+'장':s.second?comboLabel(s):cardName(s.card);
  if(routing())return play+' '+potNames[s.pot]+' 우회';
  if(isFake())return play+' '+potNames[s.pot]+'에 내기';
  return play+(s.wait?' 늦게 내기':' 내기');
}
function refresh(){
  const p=g.players[0],s=selection;
  if(g.phase==='bet'&&(s.card||s.chip!==null))hideBanner();
  refreshPlan();
  // Arming survives a cancelled card or a zero-value preview. Only a
  // card which actually benefits from the brake can spend the gauge.
  s.power=s.brakeArmed&&!!s.card&&brakeUseful();
  if(s.wait&&!Rush.canWait(g,{seat:0,...s}))s.wait=false;
  Array.from($('hand').children).forEach((b,i)=>paintCombo(b,p.hand[i],s,p));
  Array.from($('chips').children).forEach((b,i)=>pressed(b,i===s.chip));
  const previewing=needLock()&&!!s.card;
  $('hand').classList.toggle('previewing',previewing);
  $('ticker').classList.toggle('previewing',previewing);
  const button=$('commit'),ready=complete();
  button.classList.toggle('ready',ready&&!netBusy());
  button.classList.toggle('needs-choice',!ready&&!netBusy());
  button.disabled=!ready;
  button.textContent=actionLabel(s);
  if($('swap'))$('swap').disabled=!s.card||p.exchanged;
  actionUI();pots();renderIntel();
  const showChips=g.options.reroute&&g.locked&&g.turn===4;
  const crowd=g.locked?1+g.locked.slice(1).filter(b=>b.pot===s.pot).length:0;
  let text;
  if(previewing){
    const target=s.pot===null?'':' · '+potNames[s.pot]+' 팟';
    text='<b>'+handName(s)+'</b>'+target;
  }else if(s.chip===3&&s.pot===null)text='레인보우로 낼 팟을 고르세요.';
  else if(needLock())text=s.pot===null?'카드를 누르면 팟마다 예상 합계가 보여요.':potNames[s.pot]+' 팟 · '+(s.chip===3&&g.options.fake?'공개 후 다른 팟으로 바꿀 수 있어요.':'칩을 공개하면 상대 팟이 보여요.');
  else if(!s.card&&showChips)text=potNames[s.pot]+' 칩 · 총 '+crowd+'명';
  else if(!s.card)text=g.locked?potNames[s.pot]+' 팟 · 총 '+crowd+'명':
    s.chip===null?(finalTurn()?'마지막 카드와 칩을 확인하세요.':'카드 한 장과 칩 하나를 선택하세요.'):'낼 카드 한 장을 선택하세요.';
  else if(s.chip===null)text=verbose(s.card)+' 선택 · 칩이나 팟을 선택하세요.';
  else{
    const tag=s.wait?'늦게 내기':s.chip===3?(Rush.priority(g,{seat:0,...s,fake:isFake()})==='rainbow'?'먼저 내기':'일반 순서'):'';
    const brake=s.power?' · <span class="brakeDelta"><span>브레이크 </span>'+bolt()+'−'+brakeAmount()+'</span>':s.brakeArmed?' · 게이지 유지':'';
    text=(tag?tag+' · ':'')+potNames[s.pot]+(showChips&&!tag&&!s.brakeArmed?' 칩 '+crowd+'명':' 팟'+(crowd&&!tag&&!s.brakeArmed?' '+crowd+'명':''))+' · '+previewText(s)+brake;
  }
  if(!needLock()&&g.options.fullChains&&s.card&&s.chip!==null&&!finalTurn()&&(!g.charges[s.pot]||Rush.size(s)>=3)&&!routing()){
    const last=p.chips.find(c=>c!==s.chip);
    const suffix=g.turn===3&&Rush.size(s)<3?' · '+(last===3?'레인보우':potNames[last]):'';
    if(g.turn===3||Rush.size(s)>=3||Rush.refillCount(g,s,p.hand.length)>1)text+='<span class="nextHand">'+refillHint(s)+suffix+'</span>';
  }else if(!needLock()&&g.options.refill&&g.turn===3&&s.card&&s.chip!==null){
    const last=p.chips.find(c=>c!==s.chip);
    text+='<span class="nextHand">다음 턴 '+(last===3?'레인보우':potNames[last])+' · 손패 '+(p.hand.length+1-Rush.size(s))+'장</span>';
  }
  if(!needLock()&&!g.options.refill&&g.turn===3&&s.card&&s.chip!==null){
    const next=p.hand.filter(c=>c!==s.card),last=p.chips.find(c=>c!==s.chip);
    text+='<span class="nextHand">다음 턴 <b>'+next.map(cardName).join(' / ')+' · '+(last===3?'레인보우':potNames[last])+'</b></span>';
  }
  if(g.turn===4&&g.options.reserve&&!g.options.refill&&s.card&&g.locked&&p.hand.length===2){
    const left=p.hand.find(c=>c!==s.card);
    text+='<span class="nextHand">'+(g.round===1?'다음 라운드에 ':'남길 카드 ' )+'<b>'+cardName(left)+'</b>'+(g.round===1?' 유지':' · 버림')+'</span>';
  }
  if(!needLock()&&!routing()&&Rush.canPower(g)&&!s.card&&s.pot!==null){
    text=potNames[s.pot]+' 팟'+(crowd?' '+crowd+'명':'')+' · <b>브레이크 '+(s.brakeArmed?'선택됨':'사용 가능')+'</b>';
  }
  if(routing()){
    text=potNames[g.locked[0].pot]+' → '+potNames[s.pot]+' · '+(s.card?previewText(s):'한 장을 고르세요');
    if(!g.charges[s.pot])text+='<span class="nextHand">한 장만 · 늦게 내기와 브레이크 불가</span>';
  }
  const phase=routing()?'우회 +'+g.options.rerouteCost:s.second?comboLabel(s):previewing?'미리 선택':needLock()?'칩 선택':g.locked?(s.card?'카드 확인':'카드 선택'):finalTurn()?'마지막 턴':'내 차례';
  message(phase,linkMessage(s,text));
  if(g.mode==='online')renderNetState();
  Coach.render();
}
function submit(){
  if(g.phase!=='bet'||playing||netBusy())return;
  if(!complete()){
    if(selection.plan&&selection.pot!=null){message('다른 팟 선택','첫 카드에 '+Rush.chainBonus(g,selection.plan)+'를 더할 팟을 고르세요.');return}
    sound(7);const target=(!selection.card&&!needLock())?'hand':selection.chip===null?'chips':'pots';
    message('선택 필요',target==='hand'?'손패에서 카드를 선택하세요.':target==='chips'?'아래 칩 하나를 선택하세요.':'레인보우로 낼 팟을 고르세요.');
    if(!reduced)$(target).animate([{translate:'-5px'},{translate:'5px'},{translate:'-4px'},{translate:'4px'},{translate:'0'}],{duration:225});return
  }
  if(g.mode==='online')return sendOnline();
  if(!Coach.allowed())return;
  if(needLock()){
    const {chip,pot,card,second}=selection;
    const bid={seat:0,chip,pot,attack:selection.attack,...(selection.chain?{card,second,chain:selection.chain}:{})};
    if(g.tutorial)Lesson.lock(g,bid);
    else Rush.lock(g,bid,gameRandom);
    clearChoice(card?.id,second?.id,selection.third?.id);players();refresh();Pulse.play('lock');showLinkedChips();return
  }
  Coach.clear();playing=true;Rush.reveal(g,{seat:0,...selection});Mood.clear();
  Pulse.play('deal');showOrder();playTurn(epoch);
}
function endBoard(){
  if(!recap)recap=Insight.summary(g,g.history.at(-1),names,potNames);
  playing=false;fast=false;clearFocus();tension(0);Mood.clear();hideBanner();
  for(const k of ['hand','controls','player'])$(k).hidden=false;
  $('lineup').hidden=true;players();clearChoice();pots();
  $('hand').innerHTML='<span class="endnote">'+(g.phase==='end'?'게임 종료':'첫 라운드 종료')+'</span>';
  $('chips').hidden=false;$('tactics').hidden=true;$('chips').innerHTML='';$('commit').disabled=false;$('commit').textContent='결과 보기';$('commit').className='action';
  renderIntel();message('턴 종료',recap||'모두 카드를 냈어요.');results();
}
function openModal(type,title,html){
  dialog.classList.remove('md-welcome');
  dialog.dataset.panel=type;$('modaltitle').textContent=title;content.innerHTML=html;
  if(!dialog.open)dialog.showModal();audioUpdate();content.scrollTop=0;
}
function options(id,items,chosen){
  return '<div class="options" id="'+id+'">'+items.map((name,i)=>'<button class="opt" aria-pressed="'+(i===chosen)+'">'+name+'</button>').join('')+'</div>'
}
function bindOpts(id,callback){
  const nodes=[...$(id).children];
  nodes.forEach((b,i)=>b.onclick=()=>{nodes.forEach(e=>pressed(e,e===b));sound(6);callback(i)})
}
const variation={
  refill:['매 턴 보충','6장으로 시작하고, 마지막 턴 전까지 매 턴 한 장씩 받아요.'],
  get wait(){return ['늦게 내기',(g.players[0].perks.includes('ambush')?'3·4턴':'4턴')+'에 색 칩을 쓰면 일반 카드보다 늦게 낼 수 있어요.']},
  get fake(){return ['팟 바꾸기',g.players[0].perks.includes('prism')?'레인보우로 팟을 바꿔도 먼저 내요. 자석 팟은 예외예요.':'레인보우로 팟을 바꾸면 일반 카드와 같은 순서로 내요.']},
  get gauge(){return ['브레이크','가져간 카드 한 장마다 게이지가 한 칸 차요. '+Rush.capacity(g)+'칸이 차면 칩 공개 후 브레이크를 써서 팟에 더할 숫자를 최대 '+(g.players[0].perks.includes('cool')?5:3)+' 줄여요. 순서는 그대로예요.']},
  reserve:['한 장 남기기','5장 중 4장을 내요. 남은 1장은 2라운드에 새 카드 4장과 함께 써요.'],
  special:['특수 팟','이번 판에는 한 팟에 특별한 규칙이 적용돼요.'],
  powers:['고유 능력','캐릭터마다 고유 능력이 있어요. 테이블 위 전술 표시를 누르면 볼 수 있어요.'],
  get blind(){return ['칩 먼저 공개',g.options.chain?'칩을 공개할 때 투페어와 트리플이 확정돼요.':'칩을 공개해 상대가 고른 팟을 본 뒤 내 카드를 정해요.']},
  exchange:['교환권','라운드당 한 번, 칩 확정 전에 한 장을 바꿔요.'],
  carry:['팟 유지','팟에 남은 카드와 합계를 2라운드에도 그대로 써요.'],
  overtime:['연장전','공동 선두끼리 새 덱에서 한 장씩 뽑아 승부해요.'],
  joker:['특수 조커','팟 합계를 절반으로 줄여요. 소수점은 버려요.']
};
function setup(){Modes.open()}
function soundSettings(){
  openModal('sound','소리 설정','<h3>효과음</h3>'+options('sfxbtn',['끄기','켜기'],muted?0:1)+'<h3>배경음악</h3>'+options('musicbtn',['끄기','켜기'],bgm?1:0)+'<p>Chill lofi inspired · omfgdude &amp; qubodup</p><button class="action" id="done">확인</button>');
  bindOpts('sfxbtn',i=>{muted=!i;audioUpdate();saveSettings();if(!muted)sound(3)});
  bindOpts('musicbtn',i=>{bgm=!!i;audioUpdate();saveSettings()});$('done').onclick=()=>dialog.close()
}
function help(){
  const mine=g.players[0],has=id=>mine.perks?.includes(id),opt=g.options;
  const run=isRun()?'<h3>이번 관문의 특수 규칙</h3><p><b>'+potNames[g.special.pot]+' · '+Rush.traits[g.special.id].name+'</b>　'+Rush.traits[g.special.id].desc+'</p>'+
    (mine.hero?'<p><b>'+Rush.heroes[mine.hero].name+'</b>　'+Rush.heroes[mine.hero].desc+'</p>':'')+
    mine.perks.map(k=>'<p><b>'+Rush.perks[k].name+'</b>　'+Rush.perks[k].desc+'</p>').join(''):'';
  const chips='<div class="rulespots">'+tags.map((t,i)=>'<div class="'+t+'">'+chip(i)+'<b>'+potNames[i]+'</b>'+(i===3?'어느 팟이든':'한도 '+Rush.limit(g,i))+'</div>').join('')+'</div>';
  const order='<p><b>레인보우 → 일반 → 늦게 내기</b> 순서예요. 같은 그룹에서는 큰 숫자부터 내요. 예를 들어 9와 5가 같은 팟에 들어가면 보통 9가 먼저예요.</p>'+
    '<p>숫자까지 같으면 '+(opt.powers?'여우가 우선이고, 그다음은 ':'')+'빨간 무늬가 먼저예요. 그래도 같으면 <b>선</b> 표시가 있는 사람부터 시계 방향으로 내요. 선은 매 턴 바뀌어요.</p>'+
    '<p><b>A = 1 · J = 11 · Q = 12 · K = 13</b><br>조커는 '+(opt.joker?'팟 합계를 절반으로 줄여요. 예를 들어 9라면 4가 돼요.':'숫자 0이에요. 팟에 쌓이는 카드는 1장 늘어요.')+'</p>'+
    (opt.wait?'<p><b>늦게 내기</b>는 '+(has('ambush')?'3턴과 4턴':'매 라운드 4턴')+'에 색 칩을 쓸 때 골라요. 다른 사람이 먼저 팟을 터뜨리면 빈 팟에 낼 수 있어요. 다른 사람도 늦게 내면 그 안에서 다시 순서를 정해요.</p>':'');
  const move='<p><b>레인보우</b>를 먼저 누르면 색 칩이 남아 있어도 원하는 팟에 쓸 수 있어요. 이미 쓴 색의 팟을 누르면 남은 레인보우가 자동으로 선택돼요.</p>'+
    (opt.fake?'<p>칩 공개 후 팟을 바꾸면 '+(has('prism')?'프리즘 덕분에 먼저 내요. 자석 팟은 예외예요.':'일반 카드와 같은 순서로 내요. 원래 팟으로 돌아가면 다시 먼저 내요.')+(opt.chain?' 투페어나 트리플을 골랐다면 옮길 수 없어요.':'')+'</p>':'')+rerouteHelp();
  const next='<p>한 라운드는 4턴이에요. 2라운드에 칩 4개를 다시 받아요. '+roundPotNote()+'</p>'+
    '<p>'+(opt.refill?refillCopy(opt):opt.reserve?'처음 받은 5장 중 4장을 내요. 남은 한 장에 새 카드 4장을 받아 2라운드를 시작해요.':'매 라운드에 4장씩 받아요.')+'</p>'+
    '<p>두 라운드의 벌점을 더해요. '+(opt.overtime?'공동 1위끼리는 한 장씩 뽑아 승부해요.':'벌점이 같으면 공동 순위예요.')+'</p>'+handHelp();
  const gauge=opt.gauge?brakeHelp(Rush.capacity(g),has('cool')?5:3):'';
  const goal=isRun()?'이번 목표 · '+goalLabel():'두 라운드 합계 벌점이 가장 적으면 승리!';
  openModal('help','게임 방법','<div class="goal">'+icon('crown')+goal+'</div>'+
    '<h3>언제 벌점을 받나요?</h3>'+potExample(opt.adaptive?opt.bases[0]:Rush.limits[0])+
    '<h3>한 턴 진행하기</h3>'+turnHelp(opt)+chips+run+
    ruleSection('숫자가 큰 카드가 항상 먼저인가요?',order)+
    ruleSection(opt.reroute?'팟 바꾸기 · 레인보우와 우회':'레인보우 칩 쓰기',move)+
    (opt.combo?ruleSection(opt.freeRuns?'연속·페어·트리플·투페어':opt.chain?'두 장 내기 · 페어, 연속, 투페어, 트리플':'두 장 내기 · 페어와 연속',comboHelp()):'')+
    ruleSection(opt.traps?'게이지 쓰기 · 덫과 브레이크':'게이지 쓰기 · 브레이크',gauge+(opt.traps?trapHelp(opt):''))+
    (opt.adaptive?ruleSection('팟 한도가 왜 바뀌나요?',potHelp()):'')+
    ruleSection(opt.handTax?'2라운드와 마지막 손패 벌점':'2라운드와 최종 순위',next)+
    '<button class="action" id="understand">확인</button><button id="credits" class="textbtn">에셋 출처 및 라이선스</button>');
  $('understand').onclick=()=>dialog.close();$('credits').onclick=()=>{
    openModal('credits','에셋 출처',CREDITS+'<button class="minor" id="backRules">게임 방법</button>');
    $('backRules').onclick=help;
  };
}
function reviewLine(h){
  return Insight.reviews(g,h,0,names).map(v=>'<div class="reviewLine" data-tone="'+v.tone+'"><b>'+v.text+'</b><span>'+v.detail+'</span></div>').join('');
}
function turnHistory(){
  const html=g.history.slice().reverse().map(h=>'<article><h3>'+h.round+'라운드 · '+h.turn+'턴 <small>동점 우선 '+names[h.lead]+'</small></h3>'+
    (g.options.adaptive?'<div class="limitHistory">한도 '+h.limits.map((n,i)=>'<b class="'+tags[i]+'">'+potNames[i]+' '+n+'</b>').join('')+'</div>':'')+
    (g.options.keepCards&&h.round===2&&h.turn===1?'<div class="limitHistory">남은 카드 '+h.counts.map((n,i)=>'<b class="'+tags[i]+'">'+potNames[i]+' '+n+'장</b>').join('')+'</div>':'')+
    h.events.map((e,i)=>'<div class="order '+tags[e.pot]+'"><span>'+(i+1)+'</span>'+avatar(e.seat)+'<b>'+names[e.seat]+'</b>'+chip(e.chip)+historyFaces(e)+'<span class="calc">'+potNames[e.pot]+' '+(isDark(e.pot)&&!['break','end'].includes(g.phase)&&!e.penalty?'합계 숨김':formula(e.before,e.card,e).replaceAll(' ',''))+eventTags(e)+'</span><strong>'+(e.penalty?'+'+e.penalty+'장':'–')+'</strong></div>').join('')+
    reviewLine(h)+comboReview(h)+
    (h.events.length<g.n?'<p>아직 처리 중인 턴입니다.</p>':'')+'</article>').join('');
  openModal('history','턴 기록',html||'<p>첫 턴이 끝나면 카드 순서와 팟별 합계를 볼 수 있어요.</p>');
}
function results(){
  if(g.tutorial)return Coach.summary();
  const end=g.phase==='end',rank=Rush.standings(g),leaders=rank.filter(p=>Rush.rank(g,p.seat)===1);
  const title=end&&isRun()&&Runs.title(g)?Runs.title(g):end?leaders.map(p=>names[p.seat]).join(' · ')+(leaders.length>1?' 공동 우승!':' 우승!'):'1라운드 결과';
  const remaining=g.pots.reduce((t,p)=>t+p.cards.length,0);
  const fees=end&&g.options.handTax;
  const goal=end?'최저 벌점 '+rank[0].total+'장':!remaining?'모든 팟이 비었어요.':
    g.options.keepCards?'남은 '+remaining+'장은 각 팟에 뒤집어 둬요.':g.options.carry?'팟에 남은 '+remaining+'장과 합계를 유지해요.':'팟에 남은 '+remaining+'장을 치워요.';
  // Round catches are gross. A hit in round two can cancel a round-one
  // penalty, so display deductions separately instead of a negative round.
  const relief=p=>p.relief?.reduce((sum,n)=>sum+n,0)||0;
  const withRelief=g.options.trapRewards&&rank.some(relief);
  const row='result'+(fees?' withFees':'')+(withRelief?' withRelief':'');
  const markup='<div class="goal">'+icon(end?'crown':'cards')+goal+'</div>'+
    (end&&isRun()?Runs.summary(g):'')+
    (recap?'<p id="recap">'+recap+'</p>':'')+
    (g.history.length?reviewLine(g.history.at(-1)):'')+
    (g.options.trapRewards?'':chainReview(g.history.at(-1)))+roundRecap(end)+(!end&&!g.options.refill&&g.options.reserve&&g.players[0].hand.length===1?'<div class="keptCard">'+card(g.players[0].hand[0])+'<span><b>'+cardName(g.players[0].hand[0])+' 남김</b> · 새 카드 4장과 함께 시작해요.</span></div>':'')+
    '<div class="'+row+' labels"><span>순위</span><span>플레이어</span><span>1R</span><span>2R</span>'+(withRelief?'<span class="credited">덫</span>':'')+(fees?'<span>남김</span><span>추가</span>':'')+'<span>합계</span></div>'+
    rank.map(p=>'<div class="'+row+' '+(p.seat===0?'me':'')+'"><b>'+Rush.rank(g,p.seat)+'</b><span class="seatline">'+avatar(p.seat)+names[p.seat]+'</span><span>'+p.caught[0]+'</span><span>'+(end?p.caught[1]:'–')+'</span>'+
      (withRelief?(relief(p)?'<span class="credited">−'+relief(p)+'</span>':'<span>–</span>'):'')+
      (fees?'<span>'+p.hand.length+'장</span><span class="'+(p.handFee?'fee':'')+'">+'+p.handFee+'</span>':'')+'<b>'+p.total+'장</b></div>').join('')+
    (fees?'<p class="center feeNote">합계 = 1R + 2R '+(withRelief?'− 덫 보상 ':'')+'+ 추가 벌점<br>손에 카드를 가장 많이 남긴 사람은 벌점 2장, 여러 명이면 각 1장씩 받아요. 모두 같으면 0장이에요.</p>':withRelief?'<p class="center feeNote">합계 = 1R − 덫 보상</p>':'')+
    (g.duel?'<p class="center">연장전 · '+g.duel.draws.map(b=>names[b.seat]+' '+cardName(b.card)).join(' / ')+'<br>선 '+names[g.duel.lead]+' · '+names[g.duel.winner]+' 승리</p>':'')+
    (rewards.length?'<button class="unlocked" id="unlocked">'+icon('crown')+' 새 수집품 · '+rewards.join(' · ')+' 〉</button>':'')+
    (end?'':'<p class="center">'+(g.options.keepCards?(g.history.at(-1)?.attacks?.length?'팟 합계를 0으로 돌린 뒤 덫 효과를 더해요.<br>':'팟의 합계는 0부터 시작해요.<br>'):'')+'벌점과 게이지는 그대로예요. 칩 4개를 다시 받아요.'+(isRun()&&(g.players[0].hero==='panda'||g.players[0].perks.includes('boost'))?'<br>라운드 시작 보너스만큼 게이지가 더 차요.':'')+(g.options.reroute?'<br>우회 '+(g.players[0].rerouteUsed?'사용 완료':'1회 남음'):'')+(g.options.handTax?'<br>손패 벌점은 2라운드가 끝날 때만 계산해요.':'')+'</p>')+
    '<div class="resultsBar"><button class="action" id="again">'+(end?(isRun()?Runs.nextLabel(g):g.mode==='online'?'대기실':'한 판 더'):'2라운드 시작')+'</button><button class="minor" id="past">턴 기록 보기</button></div>';
  openModal('results',title,markup);
  if(end&&!reduced){
    const goal=content.querySelector('.goal');
    for(let i=0;i<2;i++){
      const flash=document.createElement('span');flash.className='winfx';
      flash.style.backgroundImage='url('+asset('assets/fx/'+(i?'sparkle_ember':'hit_spark_ember')+'.png')+')';
      goal.appendChild(flash);
    }
  }
  if($('unlocked'))$('unlocked').onclick=()=>{
    Album.open(2);
    const b=document.createElement('button');b.className='textbtn';b.textContent='결과로 돌아가기';b.onclick=results;content.append(b);
  };
  $('again').onclick=()=>{sound(0);if(!end){dialog.close();recap='';Rush.startRound(g,gameRandom);beginBet();return}
    if(isRun())return Runs.next(g);
    if(g.mode==='online')return Online.rematch();
    launchMatch({mode:g.mode,n:g.n,level:g.level,options:g.options})};
  $('past').onclick=()=>{turnHistory();let b=document.createElement('button');b.className='minor';b.textContent='결과로 돌아가기';b.onclick=results;content.prepend(b)}
}
$('intel').onclick=showIntel;
$('collection').onclick=()=>Album.open();
function dismissPanel(){
  if(g.preview&&!Online.active()){
    if(dialog.dataset.panel==='online')Modes.classic();
    else Modes.open(true);
    return;
  }
  dialog.close();
}
$('close').onclick=dismissPanel;
dialog.addEventListener('cancel',e=>{e.preventDefault();dismissPanel()});
dialog.addEventListener('click',e=>{if(e.target===dialog){const r=dialog.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)dismissPanel()}});
$('settings').onclick=setup;$('help').onclick=help;$('history').onclick=turnHistory;$('audio').onclick=soundSettings;
$('commit').onclick=e=>{
  if(['end','break'].includes(g.phase))return results();
  // A double-click on the chip action must not also play a previewed card.
  if(e.detail>1&&g.locked){
    message('카드 확인',g.locked[0].chain?chainName(g.locked[0].chain)+' 확정 · 카드를 확인하고 내세요.':'칩을 공개했어요. 카드를 확인하고 내세요.');return;
  }
  submit();
};
document.addEventListener('keydown',e=>{
  // Native button activation on a repeated Enter would otherwise confirm
  // the newly displayed card action without a second physical key press.
  if(e.repeat&&e.key==='Enter'&&e.target.closest('button')){
    e.preventDefault();return;
  }
  if(dialog.open||e.metaKey||e.ctrlKey||e.altKey||e.repeat)return;
  if(playing&&e.code==='Space'&&!e.target.closest('button')){e.preventDefault();pauseReveal();return}
  if(g.phase!=='bet'||(netBusy()&&!canPreviewWhileWaiting()))return;
  if(e.key.toLowerCase()==='q')$('brake')?.click();
  if(e.key.toLowerCase()==='t')$('delayPlay')?.click();
  if(e.key==='Escape'){
    if(netBusy()){selection.card=selection.second=selection.third=null;clearPlan()}
    else clearChoice();
    refresh();
  }
  else if(/^[123456]$/.test(e.key))$('hand').children[+e.key-1]?.click();
  else if(/^[rgb]$/i.test(e.key)&&Rush.canReroute(g))choosePot('rgb'.indexOf(e.key.toLowerCase()));
  else if(/^[rgbw]$/i.test(e.key))$('chips').children['rgbw'.indexOf(e.key.toLowerCase())].click()
});
document.querySelectorAll('[data-icon]').forEach(i=>i.innerHTML=icon(i.dataset.icon));
$('logo').innerHTML=card(Rush.deck[13])+card(Rush.deck[0]);
const surface=$('swirl'),ctx=surface.getContext('2d',{alpha:false}),pixels=ctx.createImageData(surface.width,surface.height);
let last=-1000;
function motion(t){
  if(!reduced)requestAnimationFrame(motion);
  if(document.hidden&&!reduced||t-last<110)return;
  last=t;ctx.putImageData(PixelTable.paint(pixels,'lagoon',t/1700),0,0)
}
motion(0);buildPots();defaultMatch();Modes.open(true);
