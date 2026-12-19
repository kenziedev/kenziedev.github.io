'use strict';
// Leave values out of the DOM until their own reveal. Chips, target pots and declared combinations
// are public in the first beat. Seat order is independent of the race display.
let bannerTimer=0,held=false;
// Keep reveal motion synchronized with the game clock, including effects
// drawn outside the board's stacking context.
const revealAnimations=new Set();
function revealMotion(el,frames,options,remove=false){
  const a=el.animate(frames,options);
  revealAnimations.add(a);
  a.onfinish=a.oncancel=()=>{
    revealAnimations.delete(a);
    if(remove)el.remove();
  };
}
function syncMotion(){
  if(typeof $!=='function'||!$('game')||typeof playing==='undefined')return;
  const paused=held||document.hidden||dialog.open;
  $('game').classList.toggle('revealPaused',playing&&paused);
  for(const a of revealAnimations){
    if(paused&&a.playState==='running')a.pause();
    else if(!paused&&a.playState==='paused')a.play();
  }
}
document.addEventListener('visibilitychange',syncMotion);
function pauseReveal(){
  if(!playing||fast||g.mode==='online'||!$('hold'))return;
  held=!held;
  $('hold').innerHTML=held?'▶ 계속':'Ⅱ 멈춤';
  pressed($('hold'),held);
  $('game').classList.toggle('paused',held);
  syncMotion();audioUpdate();
}
function hideBanner(){
  clearTimeout(bannerTimer);$('marquee').hidden=true;
}
function banner(kind,title,subtitle,ms){
  if(fast)return;
  hideBanner();
  const el=$('marquee');el.className=kind;
  el.innerHTML='<b>'+title+'</b><span>'+subtitle+'</span>';el.hidden=false;
  if(ms)bannerTimer=setTimeout(hideBanner,ms/speed);
}
function clearFocus(){
  $('spot').hidden=true;
  $('game').classList.remove('hush');
  document.querySelectorAll('.focused,.overload').forEach(x=>x.classList.remove('focused','overload'));
}
function resetStage(){
  Deal.cancel();clearHit();
  for(const a of revealAnimations)a.cancel();
  revealAnimations.clear();
  held=false;$('game').classList.remove('paused','revealPaused');
  hideBanner();clearFocus();Mood.clear();Heat.reset();Pulse.reset();
  document.querySelectorAll('.flight,.impactLabel,.linkHit,.linkBolt').forEach(e=>e.remove());
  $('lineup').className='';
}
async function wait(ms,id){
  let remain=ms;
  const online=g.mode==='online';
  while(id===epoch&&((!online&&(dialog.open||held||document.hidden))||(!fast&&remain>0))){
    const start=performance.now();
    if(!online&&$('game').classList.contains('revealPaused')!==(held||dialog.open||document.hidden))syncMotion();
    await new Promise(ok=>setTimeout(ok,held||dialog.open||document.hidden?40:Math.min(30,Math.max(8,remain/speed))));
    if(online&&document.hidden)fast=true;
    if(online||(!held&&!dialog.open&&!document.hidden))remain-=Math.min(80,performance.now()-start)*(online?Math.max(2,speed):speed);
  }
  return id===epoch;
}
function animateMove(parent,update){
  if(reduced||fast){update();return}
  const was=new Map([...parent.children].map(el=>[el.id,el.getBoundingClientRect()]));
  update();
  for(const el of parent.children){
    const from=was.get(el.id),to=el.getBoundingClientRect();
    if(!from||Math.abs(from.x-to.x)<1)continue;
    revealMotion(el,[{translate:(from.x-to.x)+'px '+(from.y-to.y)+'px'},{translate:'0px 0px'}],{duration:360/speed,easing:'cubic-bezier(.22,.92,.31,1)'});
  }
}
function showRace(){
  const race=$('race');
  animateMove(race,()=>{
    race.innerHTML=Rush.standings(g).map(p=>{
      const r=Rush.rank(g,p.seat);
      return '<div id="lane'+p.seat+'" class="lane '+(p.seat===0?'mine ':'')+(r===1?'best':'')+'" title="'+names[p.seat]+' · '+r+'위 · '+p.total+'장">'+
        '<small>'+r+'</small>'+avatar(p.seat)+'<b>'+p.total+'<span>장</span></b></div>';
    }).join('');
  });
}
// Claims are public when chips lock. Regular bids stay hidden until their flip.
function showLinkedChips(){
  const claims=g.locked?.filter(b=>b.chain)??[];
  if((!claims.length&&!g.attacks?.length)||fast)return;
  hideBanner();
  Pulse.play(claims.some(b=>b.chain.kind==='triple')?'clash':'rise');
  const el=$('marquee');
  el.className='linkNotice';
  el.innerHTML=claims.map(b=>{
    const row=cards=>cards.map(c=>card(c)).join('');
    const proof=b.chain.proof;
    const affected=b.chain.pots.map(p=>potNames[p]).join('·');
    const kept=b.chain.full?'':' · 손에 남기는 카드 '+proof.map(cardName).join(' ');
    const label=comboLabel(b)+(b.chain.full?' +'+b.card.value:'');
    const description=names[b.seat]+' '+label+' · 내는 카드 '+handName(b)+kept+' · '+affected+' 첫 카드 +'+Rush.chainBonus(g,b.chain);
    return '<div class="linkCast" aria-label="'+description+'"><strong>'+names[b.seat]+' · '+label+'</strong>'+
      '<div class="linkCards">'+row(comboCards(b).reverse())+'</div>'+
      (b.chain.full?'':'<small>남김</small><div class="linkCards kept">'+row(proof)+'</div>')+
      '<em>'+affected+' +'+Rush.chainBonus(g,b.chain)+'</em></div>';
  }).join('')+(g.attacks||[]).map(a=>'<div class="linkCast attackCast"><strong>'+names[a.seat]+' · 덫 설치</strong><small>게이지 −'+g.options.trapCost+'칸</small><em>다음 턴 · '+potNames[a.pot]+'</em></div>').join('');
  el.hidden=false;
  bannerTimer=setTimeout(hideBanner,Math.max(1080,1800/speed)+300*(claims.length+(g.attacks?.length||0)-1));
}
function showOrder(){
  hideBanner();$('lineup').hidden=false;$('lineup').className='sealed';
  $('lineup').classList.toggle('comboTable',!!g.options.combo);
  for(const id of ['hand','controls','player'])$(id).hidden=true;
  const bids=[...g.queue].sort((a,b)=>a.seat-b.seat);
  $('lineup').innerHTML='<div id="race" aria-label="실시간 순위"></div><div id="row">'+bids.map(b=>
    '<div id="bid'+b.seat+'" class="bid '+(b.seat===0?'myBid':'')+'"><span class="who">'+names[b.seat]+'</span><span class="face">'+back()+'</span><span class="dest">대기</span></div>').join('')+
    '</div><div class="playback"><button class="minor" id="hold" aria-pressed="false">Ⅱ 멈춤</button><button class="minor" id="skip">'+icon('fast')+' 건너뛰기</button></div>';
  for(const b of bids)if(b.chain){
    const bid=$('bid'+b.seat);
    bid.classList.add('claimed');
    revealFace(bid,b);
    bid.querySelector('.dest').textContent=comboLabel(b);
  }
  $('hold').onclick=pauseReveal;$('hold').hidden=g.mode==='online';renderIntel();
  $('skip').onclick=()=>{fast=true;$('skip').disabled=true;resetStage();audioUpdate()};
  pots();showRace();message('제출 완료','이제 순서대로 카드를 공개해요.');tension();
}
function showTargets(){
  $('lineup').classList.remove('sealed');players();
  for(const b of g.queue){
    const pot=b.announced??b.pot,bid=$('bid'+b.seat);bid.classList.add(tags[pot]);
    bid.querySelector('.dest').textContent=b.chain?comboLabel(b):potNames[pot]+' 팟';
    bid.querySelector('.face').insertAdjacentHTML('afterend',chip(b.chip,b.chip===3?'prism':''));
  }
  const counts=Rush.limits.map((_,i)=>g.queue.filter(b=>(b.announced??b.pot)===i).length);
  message('칩 공개',counts.map((n,i)=>'<b class="target '+tags[i]+'">'+potNames[i]+' '+n+'명</b>').join('　'));
  Pulse.play('lock');
}
function redirects(){
  const moved=g.queue.filter(b=>b.fake||b.reroute);
  if(!moved.length)return false;
  for(const b of moved){
    const el=$('bid'+b.seat);
    el.classList.remove(tags[b.announced]);el.classList.add(tags[b.pot],'redirect');
    el.querySelector('.dest').textContent=potNames[b.announced]+' → '+potNames[b.pot];
  }
  if(!fast){
    Pulse.play('swap');
    const p=moved[0];
    const routes=moved.filter(b=>b.reroute);
    banner('prize',routes.length?'REROUTE!':'FAKE!',moved.length===1?names[p.seat]+' · '+potNames[p.announced]+' → '+potNames[p.pot]:moved.length+'명 팟 변경');
    if(routes.length)message(routes.length===moved.length?'우회':'우회 · 팟 바꾸기',routes.map(b=>names[b.seat]).join(' · ')+' · 카드 값 +'+g.options.rerouteCost);
    else message('팟 바꾸기',moved.some(b=>Rush.priority(g,b)==='rainbow')?'프리즘 덕분에 팟을 바꿔도 먼저 내요.':'팟을 바꾼 레인보우는 일반 칩과 함께 내요.');
  }
  return true;
}
function priority(){
  const row=$('row'),wild=g.queue.filter(b=>Rush.priority(g,b)==='rainbow');
  animateMove(row,()=>{
    g.queue.forEach((b,i)=>{
      const el=$('bid'+b.seat);
      el.querySelector('.who').innerHTML='<small>'+(i+1)+'</small>'+names[b.seat];
      if(wild.includes(b))el.classList.add('first');
      if(b.wait)el.querySelector('.dest').textContent=potNames[b.pot]+' · 늦게';
      row.append(el);
    });
  });
  if(wild.length&&!fast){
    const clash=wild.length>1;
    Pulse.play(clash?'clash':'rainbow');
    banner('prize',clash?'RAINBOW CLASH!':'RAINBOW FIRST!',clash?'레인보우 '+wild.length+'명 중 '+names[wild[0].seat]+' 먼저':names[wild[0].seat]+' 먼저 공개');
    if(wild.some(b=>b.seat===3))Mood.show(3,'rainbow',speed);
  }
  const labels={rainbow:'먼저 내기',normal:'일반',wait:'늦게 내기'};
  const groups=[...new Set(g.queue.map(b=>labels[Rush.priority(g,b)]))];
  message('공개 순서',g.special?.id==='mirror'?potNames[g.special.pot]+' 거울 팟은 작은 수가 먼저예요.':
    groups.length>1?groups.join(' → '):g.players.some(p=>p.hero==='fox')?'큰 숫자부터 내고, 같으면 여우가 먼저예요.':'큰 숫자부터 내고, 같으면 빨간 무늬가 먼저예요.');
  return wild.length;
}
function fly(src,end,c,duration,order=0,reverse=false){
  if(fast||reduced)return;
  const a=src.getBoundingClientRect(),b=end.getBoundingClientRect(),el=document.createElement('span');
  el.innerHTML=c?card(c,'flight'):back();const sprite=el.firstChild;
  sprite.classList.add('flight');
  sprite.style.width=Math.max(31,Math.min(reverse?52:85,a.width))+'px';sprite.style.left='0';sprite.style.top='0';
  $('game').append(sprite);
  const pos=(x,y,rotate,size)=>'translate(-50%,-50%) translate('+x+'px,'+y+'px) rotate('+rotate+'deg) scale('+size+')';
  // Aim at the player's final lane, even if the standings are still moving.
  const shift=reverse?getComputedStyle(end).translate.split(' '):[];
  const tx=b.left+b.width/2-(parseFloat(shift[0])||0),ty=b.top+b.height/2-(parseFloat(shift[1])||0);
  const arc=!reverse&&order===2?0:(order%2?1:-1)*(20+Math.min(order,12)*4);
  const x=a.left+a.width/2+(reverse?arc*.6:0),y=a.top+a.height*(reverse?.77:.5);
  revealMotion(sprite,[
    {transform:pos(x,y,reverse?arc*.7:0,reverse?.65:1),opacity:reverse?0:1},
    {transform:pos((x+tx)/2+arc,(y+ty)/2-(reverse?2:28),reverse?-arc*.45:order?9:-9,reverse?.84:1.1),offset:.42,opacity:1},
    {transform:pos(tx,ty,reverse?-21:order?-9:9,reverse?.3:.9),opacity:reverse?.2:1}
  ],{duration:duration/speed,delay:reverse?Math.min(300,order*36)/speed:0,easing:'ease-out',fill:'both'},true);
}
function revealFace(el,b){
  const face=el.querySelector('.face'),cards=comboCards(b);
  face.classList.add('shown');
  face.classList.toggle('duo',cards.length>1);
  face.classList.toggle('run3',cards.length===3);
  face.classList.toggle('four',cards.length===4);
  face.innerHTML=cards.map(c=>card(c)).join('');
  face.setAttribute('role','img');
  face.setAttribute('aria-label',handName(b));
  if(!fast&&!reduced)revealMotion(face,[{transform:'scaleX(0)'},{transform:'scaleX(1.08)'},{transform:'scaleX(1)'}],{duration:180/speed});
}
function comboBeat(b){
  const pair=Rush.comboKind(b.card,b.second)==='pair';
  if(b.chain){
    const triple=b.chain.kind==='triple';
    Pulse.play(triple?'clash':'rainbow');
    const value=Rush.playValue(b,g);
    const play=b.chain.full?
      (triple?b.card.rank+' 세 장 → '+potNames[b.pot]+' 팟 +'+value:
        value+' 선택 → '+potNames[b.pot]+' 팟 +'+value):
      g.options.lightChain?cardName(b.second)+' '+cardName(b.card)+' → '+potNames[b.pot]+' 팟 +'+value:
        cardName(b.second)+' + '+cardName(b.card)+' = '+value;
    banner('linked '+(triple?'triple':'twoPair'),triple?'TRIPLE!':'TWO PAIR!',names[b.seat]+' · '+play);
  }else{
    Pulse.play(pair?'rise':'rainbow');
    banner(pair?'pair':'prize straight',pair?'PAIR!':b.third?'3-CARD STRAIGHT!':'STRAIGHT!',
      names[b.seat]+' · '+comboCards(b).reverse().map(cardName).join(' + ')+' = '+Rush.playValue(b,g));
  }
  if(reduced)return;
  for(const name of ['hit_spark_ember','sparkle_ember']){
    const fx=document.createElement('i');
    fx.className='winfx';fx.style.backgroundImage='url('+asset('assets/fx/'+name+'.png')+')';
    fx.style.animationDuration=600/speed+'ms';
    fx.style.animationDelay=name==='sparkle_ember'?70/speed+'ms':'0ms';
    $('marquee').append(fx);
  }
}
// Identify the first REAL card entering the target, after any redirects.
function chargeHit(b,bonus){
  const target=$('pot'+b.pot);
  Pulse.play('swap');
  const tag=document.createElement('span');
  tag.className='linkHit';const incoming=(g.traps||[]).filter(a=>a.pot===b.pot);
  tag.textContent=bonusInfo(b.pot,bonus).label+' 적용';
  target.append(tag);tag.style.animationDuration=730/speed+'ms';
  if(reduced)return;
  for(const link of [...g.queue.filter(other=>other.chain?.pots.includes(b.pot)),...incoming]){
    const src=$('bid'+link.seat).querySelector('.face').getBoundingClientRect();
    const dest=target.getBoundingClientRect();
    const dx=src.left+src.width/2-dest.left-dest.width/2;
    const dy=src.top+src.height/2-dest.top-dest.height/2;
    const bolt=document.createElement('span');
    bolt.className='linkBolt';bolt.textContent='+'+(link.value||Rush.chainBonus(g,link.chain));
    bolt.style.left=dest.left+dest.width/2+'px';bolt.style.top=dest.top+dest.height/2+'px';
    document.body.append(bolt);
    revealMotion(bolt,[
      {transform:'translate(-50%,-50%) translate('+dx+'px,'+dy+'px) scale(.55)',opacity:.6},
      {transform:'translate(-50%,-50%) translate('+dx*.52+'px,'+(dy*.45-16)+'px) scale(1.18)',opacity:1,offset:.55},
      {transform:'translate(-50%,-50%) scale(.8)',opacity:0}
    ],{duration:350/speed,easing:'ease-in-out'},true);
  }
}
function spotlight(b,pot){
  const target=$('pot'+b.pot);target.classList.add('focused');$('game').classList.add('hush');
  const spot=$('spot');spot.hidden=false;
  spot.className=tags[b.pot]+(b.pot===2?' left':'');
  // The number of committed cards is private until this player's flip.
  spot.innerHTML='<span>'+names[b.seat]+' · '+potNames[b.pot]+' 팟</span><b>터지면 벌점</b><strong>+'+(pot.cards.length+(b.chain?Rush.size(b):1))+'장'+(g.options.combo&&!b.chain?' 이상':'')+'</strong>';
  message('위기',b.chain?names[b.seat]+' · '+comboLabel(b)+' 공개':names[b.seat]+'의 카드는?');tension(3);
  if(b.seat===2)Mood.show(2,'nervous',speed);
}
function clearHit(){
  document.querySelectorAll('.hitStrip,.hitShower,.impactLabel').forEach(el=>el.remove());
  document.querySelectorAll('.hitLane,.hitSource,.rushLead').forEach(el=>el.classList.remove('hitLane','hitSource','rushLead'));
  document.querySelectorAll('[data-blast]').forEach(el=>delete el.dataset.blast);
}
// A stack can have several contributing effects. Independent counterfactuals
// overlap, so show the strongest change once and never add the deltas together.
function showAttackHit(e,causes){
  if(!causes.length)return;
  causes.sort((a,b)=>(a.seat!==0)-(b.seat!==0)||b.delta-a.delta);
  const hit=causes[0],mine=hit.seat===0,huge=mine&&hit.delta>=6;
  const effects=causes.filter(a=>a.seat===hit.seat&&a.delta===hit.delta);
  const trap=effects.some(a=>a.kind==='trap');
  const source=[...new Set(effects.map(a=>{
    if(a.kind==='trap')return '덫';
    const chain=g.queue.find(b=>b.seat===a.seat)?.chain;
    return a.carried?'지난 턴 효과':chain?chainName(chain):'첫 카드 효과';
  }))].join('·');
  const skin=(trap?'':' byChain')+(huge?' huge':'');
  const strip=document.createElement('div');
  strip.className='hitStrip'+skin+(mine?'':' other');
  strip.style.setProperty('--pace',speed);
  strip.setAttribute('role','status');
  const glyph=trap?'M1 2h2v2h2V2h2v2h2V2h2v2h2V2h2v5H1zM1 9h14v5h-2v-2h-2v2H9v-2H7v2H5v-2H3v2H1z':'M8 0h6L9 6h5L4 16l2-7H2z';
  const label=(mine?'내':names[hit.seat])+' '+source+(mine?' 적중!':'');
  strip.innerHTML='<svg viewBox="0 0 16 16" shape-rendering="crispEdges" fill="currentColor" aria-hidden="true"><path d="'+glyph+'"/></svg>'+
    '<b>'+label+'</b><i class="hitDiv"></i><span>'+names[e.seat]+'</span><strong>+'+hit.delta+'장</strong>';
  $('game').append(strip);
  $('lane'+e.seat)?.classList.add('hitLane');
  for(const a of causes)$('lane'+a.seat)?.classList.add('hitSource');
  if(mine&&!reduced){
    const spark=document.createElement('div');
    spark.className='hitShower'+skin;
    spark.style.setProperty('--pace',speed);
    const count=huge?22:13;
    for(let i=0;i<count;i++){
      const ray=document.createElement('i');
      ray.style.cssText='--direction:'+i*360/count+'deg;--offset:'+(i%4)*24/speed+'ms;--travel:'+(i%2?1500:1050)+'%';
      spark.append(ray);
    }
    $('pot'+e.pot).append(spark);
  }
  return {mine,huge,trap};
}
// Count revealed captures only, never hidden cards or projected results.
// Multiple bursts make a musical phrase and don't multiply penalty points.
function blastTier(n){return n>=10?4:n>=7?3:n>=4?2:1}
function blastRun(bursts){
  const el=document.createElement('div');
  el.className='hitStrip blastRun';
  el.setAttribute('role','status');
  el.style.setProperty('--pace',speed);
  el.innerHTML='<b>'+bursts.length+'연속 폭발</b><i class="hitDiv"></i>'+
    bursts.map(b=>'<span class="'+tags[b.pot]+'">'+chip(b.pot)+'<strong>+'+b.penalty+'</strong></span>').join('');
  $('game').append(el);
}
function impact(e,stack,prior,wasLead){
  const target=$('pot'+e.pot),r=Rush.rank(g,e.seat);
  const turn=g.history.at(-1),bursts=turn.events.filter(b=>b.penalty);
  const tier=blastTier(e.penalty);
  target.dataset.blast=tier;
  Pulse.play('boom',e.penalty,bursts.length);
  Heat.hit(target,e.penalty,speed,tier);
  if(!reduced&&tier>=3){
    const d=tier===4?4:2;
    revealMotion($('table'),[0,-d,d,1-d,0].map(x=>({translate:x+'px '+(-x*.65)+'px'})),{duration:210/speed});
  }
  const hit=showAttackHit(e,Insight.hits(g,turn).filter(a=>a.target===e.seat));
  if(!hit&&bursts.length>1)blastRun(bursts);
  const tag=document.createElement('span');
  tag.className='impactLabel rushImpact'+(hit?.mine?' ownHit':'')+(hit?.huge?' huge':'');
  tag.style.setProperty('--pace',speed);
  const title=!hit?['','BOOM!','BURST!','MEGA!','RUSH!'][tier]:hit.huge?'CRUSH!':hit.trap?'TRAP!':'CHAIN!';
  const count=hit&&bursts.length>1?'<small>'+bursts.length+'연속 폭발</small>':'';
  tag.innerHTML=count+'<b>'+title+'</b><strong>+'+e.penalty+'장</strong>';
  target.append(tag);
  $('lane'+e.seat)?.classList.add('hitLane');
  stack.forEach((c,i)=>fly(target,$('lane'+e.seat),c,285+tier*48,i,true));
  const delta=prior===r?r+'위 유지':prior+'위 → '+r+'위';
  const carried=stack.filter(c=>!c).length;
  const note=carried?'1라운드 카드 '+carried+'장 포함':tableFormula(e.before,e.card,e);
  message(names[e.seat]+' 벌점 +'+e.penalty+'장',potNames[e.pot]+' 팟 · '+note+'　<strong>'+delta+'</strong>');
  if(!e.seat)Mood.show(1,'laugh',speed);
  else Mood.show(e.seat,wasLead&&r>1?'lost':'hit',speed);
  return hit;
}
function finishCard(b){
  const bid=$('bid'+b.seat);bid.classList.remove('now');bid.classList.add('done');
}
async function playTurn(id){
  if(!await wait(230,id))return;
  showTargets();
  if(!await wait(g.options.blind?290:850,id))return;
  if(redirects()){if(!await wait(950,id))return;hideBanner()}
  const wild=priority();
  if(!await wait(wild?960:410,id))return;
  hideBanner();
  const turn=g.history.at(-1),initial=Rush.rank(g,0),first=g.players.filter(p=>Rush.rank(g,p.seat)===1).map(p=>p.seat);
  while(g.phase==='reveal'){
    const i=g.position,b=g.queue[i],bid=$('bid'+b.seat),target=$('pot'+b.pot);
    const pot=g.pots[b.pot],calc=Rush.preview(g,b),{sum,limit:l}=calc,dark=isDark(b.pot);
    const played=comboCards(b).reverse();
    const stack=pot.cards.map((c,i)=>i<pot.carriedCount?null:c).concat(played),was=Rush.rank(g,b.seat),beforeMe=Rush.rank(g,0);
    const start=pot.sum+(calc.bonus||0),risk=start/l;
    const danger=!dark&&(risk>=.75||pot.cards.length>=6&&risk>=.5||finalTurn()&&i===g.n-1&&l-start<=(g.options.freeRuns?36:g.options.combo?26:13));
    bid.classList.add('now');players(b.seat);
    if(!fast&&danger){
      spotlight(b,pot);
      if(!await wait(pot.cards.length>=6?580:380,id))return;
      tension(4);
      if(!await wait(pot.cards.length>=6?245:140,id))return;
    }else if(!fast){
      target.classList.add('focused');
      message('공개 '+(i+1)+' / '+g.n,names[b.seat]+' · '+potNames[b.pot]+' 팟');
      if(!await wait(80,id))return;
    }
    if(!b.chain)revealFace(bid,b);
    $('spot').hidden=true;
    bid.querySelector('.dest').textContent=potNames[b.pot]+' · '+(isMagic(b.card)?'½':cardAddition(calc));
    if(!fast){
      const use=b.reroute?'우회 +'+b.rerouteCost+' · ':b.power?'브레이크 · ':'';
      message(names[b.seat]+' · '+(b.second?comboLabel(b):cardName(b.card)),use+potNames[b.pot]+' 팟　'+(dark?'합계 미상':tableFormula(pot.sum,b.card,{...b,...calc})));
      if(b.second){
        comboBeat(b);
        if(!await wait(670,id))return;
        hideBanner();
      }
      if(calc.bonus&&!fast){
        chargeHit(b,calc.bonus);
        message('첫 카드 +'+calc.bonus+' 포함',names[b.seat]+' · '+potNames[b.pot]+' 팟　'+tableFormula(pot.sum,b.card,{...b,...calc}));
        if(!await wait(585,id))return;
        target.querySelector('.linkHit')?.remove();
      }
      if(b.power&&!fast){
        bid.classList.add('braked');Pulse.play('save');
        const diff=Rush.preview(g,{...b,power:false}).add-calc.add;
        banner('rise','BRAKE!',names[b.seat]+' · 카드 값 −'+diff+' · 순서 유지');
        if(!await wait(790,id))return;hideBanner();
      }
      Pulse.play(isMagic(b.card)?'joker':'flip');
      if(!await wait(danger?320:165,id))return;
      // Match each flight to its revealed face. The lead card lands last.
      const faces=bid.querySelectorAll('.face .card'),stagger=played.length>2?32:0;
      const arcs=played.length===4?[4,0,1,3]:played.length===3?[0,2,1]:[0,1];
      played.forEach((c,j)=>fly(faces[played.length-1-j],target,c,210+j*stagger,arcs[j]));
      if(!await wait(210+(played.length-1)*stagger,id))return;
    }
    if(sum>=l&&!fast){
      tension(4);target.classList.add('overload','focused');
      target.querySelector('.value span').textContent=sum;
      target.querySelector('.stack').textContent=stack.length+'장';
      target.querySelector('.potcard').innerHTML=card(stack.at(-1));
      message('팟 폭발',names[b.seat]+' · '+tableFormula(pot.sum,b.card,{...b,...calc})+'　<strong>벌점 +'+stack.length+'장</strong>');
      const tier=blastTier(stack.length);
      if(tier>=3)Pulse.play('windup');
      if(!await wait([0,245,350,510,630][tier],id))return;
    }
    clearFocus();
    const pre=g.players[b.seat].gauge;
    const e=Rush.resolveNext(g);pots(e.pot);players(e.seat);
    if(e.penalty||turn.trapRewards?.some(r=>r.kind==='hit'&&r.amount))showRace();
    tension();
    if(e.comboCharge&&!fast){
      const label=document.createElement('span');
      label.className='duoCharge';label.textContent='게이지 +'+e.comboCharge+'칸';
      bid.append(label);
      if(!reduced)label.style.animationDuration=1050/speed+'ms';
    }
    if(e.penalty){
      bid.querySelector('.dest').innerHTML='<b class="add">+'+e.penalty+'장</b>';
      const afterMe=Rush.rank(g,0);
      const crown=afterMe===1&&beforeMe!==1;
      if(!fast){
        const hit=impact(e,stack,was,was===1);
        if(crown)$('lane0')?.classList.add('rushLead');
        let linger=[0,740,900,1170,1420][blastTier(e.penalty)];
        if(hit?.mine){
          if(!await wait(245,id))return;
          if(!fast)Pulse.play(hit.huge?'rainbow':'rise');
          linger=Math.max(850,linger-100);
        }
        const cap=Rush.capacity(g,0);
        if(!await wait(linger,id))return;
        clearHit();
        if(!fast&&!b.seat&&g.options.gauge&&g.players[0].gauge===cap&&(pre<cap||b.power)&&!finalTurn()){
          banner('rise','READY!','브레이크 충전 완료 · 다음 턴에 사용 가능');
          Pulse.play('save');
          if(!await wait(890,id))return;hideBanner();
        }
      }
      if(!fast&&crown){
        const tied=g.players.filter(p=>Rush.rank(g,p.seat)===1).length>1;
        Pulse.play('lead');banner('rise rushCrown','LEAD!',icon('crown')+' 나 '+beforeMe+'위 → '+(tied?'공동 ':'')+'1위');
        if(!await wait(920,id))return;hideBanner();
      }else if(!fast&&beforeMe===1&&afterMe>1){
        const lead=Rush.standings(g)[0].seat;if(lead)Mood.show(lead,'lead',speed);
      }
    }else if(!fast){
      if(e.comboCharge){
        const ready=!e.seat&&g.players[0].gauge===Rush.capacity(g,0)&&!finalTurn();
        message(comboLabel(e),names[e.seat]+' · 게이지 +'+e.comboCharge+'칸'+(ready?' · 가득 참':''));
        Pulse.play('save');
      }else if(danger&&Rush.priority(g,b)==='rainbow'){
        message('레인보우',names[b.seat]+' 먼저 내기 · '+tableFormula(e.before,e.card,e));
      }else if(isMagic(b.card)&&!dark)message('특수 조커',potNames[e.pot]+' 팟 · '+tableFormula(e.before,e.card,e));
      else sound(1);
      if(danger&&e.seat)Mood.show(e.seat,'safe',speed);
      if(!await wait(e.comboCharge?740:danger||isMagic(b.card)?490:235,id))return;
    }
    finishCard(b);
  }
  const mine=turn.events.find(b=>b.seat===0);
  const paid=turn.trapRewards?.find(r=>r.seat===0);
  const victim=paid?.kind==='hit'&&Insight.hits(g,turn).find(a=>a.kind==='trap'&&a.seat===0);
  // Use the existing end-of-turn ticker. Keep the result visible even when
  // the player skips the animation and goes directly to the next turn.
  const showReward=()=>{
    const label=potNames[paid.pot]+(victim?' 덫 적중':' 덫');
    const text=victim?names[victim.target]+' 벌점 +'+victim.delta+'장 · 내 벌점 '+(paid.amount?'−1장':'이미 0장'):Insight.rewardText(paid);
    message(label,'<span class="trapPayout'+(paid.amount?' credited':'')+'">'+text+'</span>');
  };
  const reviews=Insight.reviews(g,turn,0,names);
  const insight=reviews[0];
  const attackMove=insight&&['trap','chain'].includes(insight.kind);
  const also=attackMove?reviews.find(r=>r.kind===insight.kind&&r.target!==insight.target&&r.delta<0):null;
  const tradeoff=also?' · '+names[also.target]+' −'+Math.abs(also.delta)+'장':'';
  const attackLine=attackMove?insight.text+tradeoff:'';
  // Keep a brief ticker for a neutral change, and save the extra animation
  // for a real difference in cards taken or a triggered perk.
  const effect=attackMove||insight?.tone==='neutral'?null:insight;
  if(!fast&&(effect||mine.perkEffects?.length)){
    const success=effect?.tone!=='negative';
    const perk=Runs.effectText(mine.perkEffects);
    const headline=effect?({power:'BRAKE',reroute:'REROUTE!',fake:'FAKE',rainbow:'RAINBOW',wait:'WAIT',pair:'PAIR',straight:'STRAIGHT',incoming:'IMPACT'})[effect.kind]:'COMBO';
    if(success)Pulse.play('save');
    banner(success?'rise':'prize',headline,effect?.text||perk);
    if(effect)message(effect.kind==='incoming'?'첫 카드 효과':'내 선택',effect.detail);
    else message('강화 발동',perk);
    if(!await wait(1540,id))return;
    hideBanner();
  }
  const ended=g.turn===4,last=finalTurn(),place=Rush.rank(g,0);
  const delta=initial===place?place+'위 유지':initial+'위 → '+place+'위';
  const recapMine=potNames[mine.pot]+' 벌점 '+mine.penalty+'장 · '+delta;
  const comboNote=mine.second?comboLabel(mine)+(mine.comboCharge?' · 게이지 +'+mine.comboCharge+'칸':''):'';
  recap=Insight.summary(g,turn,names,potNames);
  if(paid)showReward();
  else message(comboNote||(mine.perkEffects?.length?'강화 발동':'턴 종료'),Runs.effectText(mine.perkEffects)||recapMine);
  tension(0);
  if(!ended&&g.options.adaptive&&!fast){
    const caps=Rush.nextLimits(g);
    $('intel').innerHTML='<b>다음 한도</b><span class="hint">'+caps.map((n,i)=>'<span class="'+tags[i]+'">'+potNames[i]+' '+(turn.limits[i]!==n?turn.limits[i]+'→':'')+n+'</span>').join('')+'</span>'+icon('help');
  }
  if(!await wait(ended?1100:780,id))return;
  if(g.mode==='online'){finishNetworkFrame(insight?.text||recapMine);return}
  Rush.advance(g,gameRandom);
  if(last&&g.options.handTax){
    recap=Insight.summary(g,turn,names,potNames);
    if(!fast){
      const charged=g.players.filter(p=>p.handFee);
      players();showRace();renderIntel();
      message('손패 벌점',charged.length?charged.map(p=>names[p.seat]).join(' · ')+' '+charged[0].hand.length+'장 남김 · '+(charged.length>1?'각 ':'')+'<strong>+'+charged[0].handFee+'장</strong>':'모두 같은 수의 카드를 남겨 추가 벌점이 없어요.');
      if(!await wait(1400,id))return;
    }
  }
  if(!ended){
    beginBet();
    if(paid)showReward();
    else if(attackMove)message(mine.penalty?'내 벌점 +'+mine.penalty+'장':'공격 결과',attackLine);
    else if(insight)message(mine.comboCharge?'게이지 +'+mine.comboCharge+'칸':insight.kind==='incoming'?potNames[mine.pot]+' 팟':'내 선택',insight.text+' · '+delta);
    else if(g.traps?.some(a=>a.seat===0)){
      const a=g.traps.find(a=>a.seat===0);
      message('내 덫',potNames[a.pot]+' 팟에 +'+a.value+' 포함 · 내 카드도 걸려요.');
    }
    else if(mine.chain)message(comboNote,linkReceipt(turn,mine)+' · 내 벌점 +'+mine.penalty+'장');
    else if(comboNote)message(comboNote,recapMine);
    else if(mine.perkEffects?.length)message('강화 발동',Runs.effectText(mine.perkEffects));
    else message(recapMine,needLock()?'다음 칩을 고르세요.':'다음 카드와 칩을 고르세요.');
    if(typeof Coach!=='undefined')Coach.afterTurn(turn);
    return;
  }
  if(last){
    if(g.duel){
      if(!await duelStage(id))return;
      recap=Insight.summary(g,turn,names,potNames)+'\n연장전 · '+names[g.duel.winner]+' 우승';
    }
    const leads=Rush.standings(g).filter(p=>Rush.rank(g,p.seat)===1).map(p=>p.seat);
    const comeback=leads.length===1&&!first.includes(leads[0]);
    if(comeback&&!g.duel)recap+='\n'+names[leads[0]]+' 역전 우승';
    const won=leads.includes(0);
    if(isRun())Runs.finish(g);
    rewards=g.tutorial?[]:Album.record(g);
    if(!fast){
      if(isRun()){
        const pass=Rush.rank(g,0)<=Runs.goal(g);
        Pulse.play(pass?'win':'lose');
        banner(pass?'rise':'final',pass?(Runs.goal(g)===1?'VICTORY!':'CLEAR!'):(Runs.nextLabel(g)==='새 도전'?'GAME OVER':'TRY AGAIN'),Runs.title(g)||'도전 결과');
      }else{
        Pulse.play(won?'win':'lose');
        const label=leads.length>2?leads.length+'명':leads.map(s=>names[s]).join(' · ');
        banner(won?'rise':'final',comeback?'COMEBACK!':leads.length>1?'TIE!':'WINNER!',label+(leads.length>1?' 공동':'')+' 우승!');
      }
      if(!await wait(1660,id))return;
    }
  }
  endBoard();
}
async function duelStage(id){
  if(fast)return true;
  Mood.clear();Pulse.play('duel');banner('prize','SHOWDOWN','공동 1위 · 한 장 승부');
  message('연장전','큰 숫자 → 빨간 무늬 → '+names[g.duel.lead]+'부터 차례대로');
  const row=$('row');
  row.innerHTML=g.duel.draws.map(b=>'<div class="bid" id="duel'+b.seat+'"><span class="who">'+names[b.seat]+'</span><span class="face">'+back()+'</span><span class="dest">?</span></div>').join('');
  if(!await wait(1500,id))return false;
  hideBanner();tension(3);
  for(const b of g.duel.draws){
    if(fast)break;
    const bid=$('duel'+b.seat);bid.classList.add('now');
    if(!await wait(350,id))return false;
    revealFace(bid,b);Pulse.play('flip');bid.querySelector('.dest').textContent=cardName(b.card);
    if(!await wait(680,id))return false;
    bid.classList.remove('now');
  }
  tension(0);showRace();players(g.duel.winner);$('duel'+g.duel.winner).classList.add('now');
  message('연장 승리',names[g.duel.winner]+'의 '+cardName(g.duel.draws.find(b=>b.seat===g.duel.winner).card));
  return wait(950,id);
}
