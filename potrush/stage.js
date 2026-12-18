'use strict';
// Leave values out of the DOM until their own reveal. Only chips and target pots
// are public in the first beat. Seat order is independent of the race display.
let bannerTimer=0,held=false;
function pauseReveal(){
  if(!playing||fast||g.mode==='online'||!$('hold'))return;
  held=!held;
  $('hold').innerHTML=held?'▶ 계속':'Ⅱ 멈춤';
  pressed($('hold'),held);
  $('game').classList.toggle('paused',held);
  audioUpdate();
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
  held=false;$('game').classList.remove('paused');
  hideBanner();clearFocus();Mood.clear();Heat.reset();Pulse.reset();
  document.querySelectorAll('.flight,.impactLabel').forEach(e=>e.remove());
  $('lineup').className='';
}
async function wait(ms,id){
  let remain=ms;
  const online=g.mode==='online';
  while(id===epoch&&((!online&&(dialog.open||held||document.hidden))||(!fast&&remain>0))){
    const start=performance.now();
    await new Promise(ok=>setTimeout(ok,30));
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
    el.animate([{translate:(from.x-to.x)+'px '+(from.y-to.y)+'px'},{translate:'0px 0px'}],{duration:430/speed,easing:'cubic-bezier(.22,.92,.31,1)'});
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
function showOrder(){
  hideBanner();$('lineup').hidden=false;$('lineup').className='sealed';
  for(const id of ['hand','controls','player'])$(id).hidden=true;
  const bids=[...g.queue].sort((a,b)=>a.seat-b.seat);
  $('lineup').innerHTML='<div id="race" aria-label="실시간 순위"></div><div id="row">'+bids.map(b=>
    '<div id="bid'+b.seat+'" class="bid '+(b.seat===0?'myBid':'')+'"><span class="who">'+names[b.seat]+'</span><span class="face">'+back()+'</span><span class="dest">대기</span></div>').join('')+
    '</div><div class="playback"><button class="minor" id="hold" aria-pressed="false">Ⅱ 멈춤</button><button class="minor" id="skip">'+icon('fast')+' 건너뛰기</button></div>';
  $('hold').onclick=pauseReveal;$('hold').hidden=g.mode==='online';renderIntel();
  $('skip').onclick=()=>{fast=true;$('skip').disabled=true;resetStage();audioUpdate()};
  pots();showRace();message('베팅 완료','모두의 베팅이 끝났어요.');tension();
}
function showTargets(){
  $('lineup').classList.remove('sealed');players();
  for(const b of g.queue){
    const pot=b.announced??b.pot,bid=$('bid'+b.seat);bid.classList.add(tags[pot]);
    bid.querySelector('.dest').textContent=potNames[pot]+' 팟';
    bid.querySelector('.face').insertAdjacentHTML('afterend',chip(b.chip,b.chip===3?'prism':''));
  }
  const counts=Rush.limits.map((_,i)=>g.queue.filter(b=>(b.announced??b.pot)===i).length);
  message('칩 공개',counts.map((n,i)=>'<b class="target '+tags[i]+'">'+potNames[i]+' '+n+'명</b>').join('　'));
  Pulse.play('lock');
}
function redirects(){
  const moved=g.queue.filter(b=>b.fake);
  if(!moved.length)return false;
  for(const b of moved){
    const el=$('bid'+b.seat);
    el.classList.remove(tags[b.announced]);el.classList.add(tags[b.pot],'redirect');
    el.querySelector('.dest').textContent=potNames[b.announced]+' → '+potNames[b.pot];
  }
  if(!fast){
    Pulse.play('swap');
    const p=moved[0];
    banner('prize','FAKE!',moved.length===1?names[p.seat]+' · '+potNames[p.announced]+' → '+potNames[p.pot]:moved.length+'명 팟 변경');
    message('페이크',moved.some(b=>Rush.priority(g,b)==='rainbow')?'프리즘으로 선공을 유지했어요.':'팟을 옮긴 레인보우는 선공권을 잃어요.');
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
      if(b.wait)el.querySelector('.dest').textContent=potNames[b.pot]+' · 후공';
      row.append(el);
    });
  });
  if(wild.length&&!fast){
    const clash=wild.length>1;
    Pulse.play(clash?'clash':'rainbow');
    banner('prize',clash?'RAINBOW CLASH!':'RAINBOW FIRST!',clash?'레인보우 '+wild.length+'명 · 선공권 대결':names[wild[0].seat]+' 먼저 공개');
    if(wild.some(b=>b.seat===3))Mood.show(3,'rainbow',speed);
  }
  message('공개 순서',g.special?.id==='mirror'?potNames[g.special.pot]+' 거울 팟은 숫자가 작을수록 빨라요.':
    g.queue.some(b=>b.wait)?'선공 → 일반 → 후공':'선공 → 큰 수 → 빨간 카드 → 선');
  return wild.length;
}
function fly(src,end,c,duration,order=0,reverse=false){
  if(fast||reduced)return;
  const a=src.getBoundingClientRect(),b=end.getBoundingClientRect(),el=document.createElement('span');
  el.innerHTML=card(c,'flight');const sprite=el.firstChild;
  sprite.style.width=Math.max(31,Math.min(reverse?52:85,a.width))+'px';sprite.style.left='0';sprite.style.top='0';
  document.body.append(sprite);
  const pos=(x,y,rotate,size)=>'translate(-50%,-50%) translate('+x+'px,'+y+'px) rotate('+rotate+'deg) scale('+size+')';
  const x=a.left+a.width/2,y=a.top+a.height/2,tx=b.left+b.width/2,ty=b.top+b.height/2;
  const ani=sprite.animate([
    {transform:pos(x,y,reverse?order*8:0,1)},
    {transform:pos((x+tx)/2+(order%2?1:-1)*(20+order*4),(y+ty)/2-28,reverse?15-order*7:-9,1.1),offset:.45},
    {transform:pos(tx,ty,reverse?-21:9,reverse?.4:.9),opacity:reverse?.3:1}
  ],{duration:duration/speed,delay:Math.min(260,order*53)/speed,easing:'ease-in',fill:'both'});
  ani.onfinish=()=>sprite.remove();
}
function revealFace(el,c){
  const face=el.querySelector('.face');
  face.classList.add('shown');face.innerHTML=card(c);
  if(!fast&&!reduced)face.animate([{transform:'scaleX(0)'},{transform:'scaleX(1.08)'},{transform:'scaleX(1)'}],{duration:210/speed});
}
function spotlight(b,pot){
  const target=$('pot'+b.pot);target.classList.add('focused');$('game').classList.add('hush');
  const spot=$('spot');spot.hidden=false;
  spot.className=tags[b.pot]+(b.pot===2?' left':'');
  spot.innerHTML='<span>'+names[b.seat]+' · '+potNames[b.pot]+' 팟</span><b>'+ (Rush.limit(g,b.pot)-pot.sum)+' 더하면</b><strong>+'+(pot.cards.length+1)+'장</strong>';
  message('위기',names[b.seat]+'의 카드는?');tension(3);
  if(b.seat===2)Mood.show(2,'nervous',speed);
}
function impact(e,stack,prior,wasLead){
  const target=$('pot'+e.pot),r=Rush.rank(g,e.seat);
  Pulse.play('boom',e.penalty);Heat.hit(target,e.penalty,speed);
  if(!reduced)$('game').animate([{translate:'0 0'},{translate:'-3px 3px'},{translate:'3px -2px'},{translate:'-2px 0'},{translate:'0 0'}],{duration:240/speed});
  const tag=document.createElement('span');tag.className='impactLabel';tag.innerHTML='<b>BOOM!</b><strong>+'+e.penalty+'장</strong>';
  target.append(tag);setTimeout(()=>tag.remove(),960/speed);
  stack.forEach((c,i)=>fly(target,$('lane'+e.seat),c,430,i,true));
  const delta=prior===r?r+'위 유지':prior+'위 → '+r+'위';
  message(names[e.seat]+' +'+e.penalty+'장',potNames[e.pot]+' 팟 · '+formula(e.before,e.card,e)+'　<strong>'+delta+'</strong>');
  if(!e.seat)Mood.show(1,'laugh',speed);
  else Mood.show(e.seat,wasLead&&r>1?'lost':'hit',speed);
}
function finishCard(b){
  const bid=$('bid'+b.seat);bid.classList.remove('now');bid.classList.add('done');
}
async function playTurn(id){
  if(!await wait(390,id))return;
  showTargets();
  if(!await wait(g.options.blind?420:850,id))return;
  if(redirects()){if(!await wait(1180,id))return;hideBanner()}
  const wild=priority();
  if(!await wait(wild?1240:550,id))return;
  hideBanner();
  const turn=g.history.at(-1),initial=Rush.rank(g,0),first=g.players.filter(p=>Rush.rank(g,p.seat)===1).map(p=>p.seat);
  let swing=null;
  while(g.phase==='reveal'){
    const i=g.position,b=g.queue[i],bid=$('bid'+b.seat),target=$('pot'+b.pot);
    const pot=g.pots[b.pot],calc=Rush.preview(g,b),{sum,limit:l}=calc,dark=isDark(b.pot);
    const stack=[...pot.cards,b.card],was=Rush.rank(g,b.seat),beforeMe=Rush.rank(g,0);
    const danger=!dark&&(pot.sum/l>=.75||finalTurn()&&i===g.n-1&&l-pot.sum<=13);
    bid.classList.add('now');players(b.seat);
    if(!fast&&danger){
      spotlight(b,pot);
      if(!await wait(580,id))return;
      tension(4);
      if(!await wait(250,id))return;
    }else if(!fast){
      target.classList.add('focused');
      message('공개 '+(i+1)+' / '+g.n,names[b.seat]+' · '+potNames[b.pot]+' 팟');
      if(!await wait(110,id))return;
    }
    revealFace(bid,b.card);$('spot').hidden=true;
    bid.querySelector('.dest').textContent=potNames[b.pot]+' · '+(isMagic(b.card)?'½':calc.add);
    if(!fast){
      const use=b.power?'브레이크 · ':'';
      message(names[b.seat]+' · '+cardName(b.card),use+potNames[b.pot]+' 팟　'+(dark?'합계 미상':formula(pot.sum,b.card,calc)));
      if(b.power){
        bid.classList.add('braked');Pulse.play('save');
        const diff=Rush.preview(g,{...b,power:false}).add-calc.add;
        banner('rise','BRAKE!',names[b.seat]+' · 합산값 −'+diff+' · 순서 유지');
        if(!await wait(970,id))return;hideBanner();
      }
      Pulse.play(isMagic(b.card)?'joker':'flip');
      if(!await wait(danger?440:190,id))return;
      fly(bid.querySelector('.card'),target,b.card,265);
      if(!await wait(265,id))return;
    }
    if(sum>=l&&!fast){
      tension(4);target.classList.add('overload','focused');
      target.querySelector('.value span').textContent=sum;
      target.querySelector('.stack').textContent=stack.length+'장';
      target.querySelector('.potcard').innerHTML=card(b.card);
      message('한도 도달',names[b.seat]+' · '+formula(pot.sum,b.card,calc)+'　<strong>+'+stack.length+'장</strong>');
      if(!await wait(480,id))return;
    }
    clearFocus();
    const pre=g.players[b.seat].gauge;
    const e=Rush.resolveNext(g);pots(e.pot);players(e.seat);if(e.penalty)showRace();tension();
    if(e.penalty){
      bid.querySelector('.dest').innerHTML='<b class="add">+'+e.penalty+'장</b>';
      if(!fast){
        impact(e,stack,was,was===1);
        const cap=Rush.capacity(g,0);
        if(!b.seat&&g.options.gauge&&g.players[0].gauge===cap&&(pre<cap||b.power)&&!finalTurn()){
          if(!await wait(720,id))return;
          banner('rise','READY!','브레이크 충전 완료 · 다음 카드에 사용 가능',1090);
          Pulse.play('save');
        }
      }
      const afterMe=Rush.rank(g,0);
      if(!swing||e.penalty>swing.penalty||was===1&&Rush.rank(g,b.seat)>1)swing=e;
      if(!await wait(1320,id))return;
      if(!fast&&afterMe===1&&beforeMe!==1){
        Pulse.play('rise');banner('rise','LEAD!','내가 1위로 올라섰어요.');
        if(!await wait(920,id))return;hideBanner();
      }else if(!fast&&beforeMe===1&&afterMe>1){
        const lead=Rush.standings(g)[0].seat;if(lead)Mood.show(lead,'lead',speed);
      }
    }else if(!fast){
      if(danger&&Rush.priority(g,b)==='rainbow'){
        message('레인보우',names[b.seat]+' 선점 성공 · '+formula(e.before,e.card,e));
      }else if(isMagic(b.card)&&!dark)message('특수 조커',potNames[e.pot]+' 팟 · '+formula(e.before,e.card,e));
      else sound(1);
      if(danger&&e.seat)Mood.show(e.seat,'safe',speed);
      if(!await wait(danger||isMagic(b.card)?700:350,id))return;
    }
    finishCard(b);
  }
  const mine=turn.events.find(b=>b.seat===0);
  const insight=Insight.review(g,turn,0,names);
  if(!fast&&(insight||mine.perkEffects?.length)){
    const success=insight&&(insight.target===0?insight.delta<0:insight.delta>0);
    const perk=mine.perkEffects?.join(' · ');
    const headline=insight?({power:'BRAKE',fake:'FAKE',rainbow:'RAINBOW',wait:'WAIT'})[insight.kind]:'COMBO';
    if(success||!insight)Pulse.play('save');
    banner(success||!insight?'rise':'prize',headline,insight?.text||perk);
    if(insight)message('내 선택',(insight.target===0?'나':names[insight.target])+' · '+insight.label+' 없이 '+insight.without+'장 / 실제 '+insight.actual+'장');
    else message('강화 발동',perk);
    if(!await wait(1540,id))return;
    hideBanner();
  }
  const ended=g.turn===4,last=finalTurn(),place=Rush.rank(g,0);
  const delta=initial===place?place+'위 유지':initial+'위 → '+place+'위';
  const recapMine=(mine.penalty?'나 +'+mine.penalty+'장':'나 +0장')+' · '+delta;
  recap='마지막 턴 · '+(swing?names[swing.seat]+' '+potNames[swing.pot]+' +'+swing.penalty+'장':'전원 무사 통과')+' · 내 순위 '+delta;
  message(mine.perkEffects?.length?'강화 발동':'턴 종료',mine.perkEffects?.join(' · ')||recapMine);tension(0);
  if(!await wait(ended?1100:780,id))return;
  if(g.mode==='online'){finishNetworkFrame(insight?.text||recapMine);return}
  Rush.advance(g,gameRandom);
  if(!ended){
    beginBet();
    if(insight)message('내 선택',insight.text+' · '+delta);
    else if(mine.perkEffects?.length)message('강화 발동',mine.perkEffects.join(' · '));
    else message(recapMine,needLock()?'다음 칩을 고르세요.':'다음 카드와 칩을 고르세요.');
    return;
  }
  if(last){
    if(g.duel){
      if(!await duelStage(id))return;
      recap='연장전 · '+names[g.duel.winner]+' 우승';
    }
    const leads=Rush.standings(g).filter(p=>Rush.rank(g,p.seat)===1).map(p=>p.seat);
    const comeback=leads.length===1&&!first.includes(leads[0]);
    if(comeback)recap=names[leads[0]]+' 역전 우승 · '+recap;
    const won=leads.includes(0);
    if(isRun())Runs.finish(g);
    rewards=Album.record(g);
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
  message('연장전','높은 수 → 빨간 카드 → 다음 선 '+names[g.duel.lead]);
  const row=$('row');
  row.innerHTML=g.duel.draws.map(b=>'<div class="bid" id="duel'+b.seat+'"><span class="who">'+names[b.seat]+'</span><span class="face">'+back()+'</span><span class="dest">?</span></div>').join('');
  if(!await wait(1500,id))return false;
  hideBanner();tension(3);
  for(const b of g.duel.draws){
    if(fast)break;
    const bid=$('duel'+b.seat);bid.classList.add('now');
    if(!await wait(350,id))return false;
    revealFace(bid,b.card);Pulse.play('flip');bid.querySelector('.dest').textContent=cardName(b.card);
    if(!await wait(680,id))return false;
    bid.classList.remove('now');
  }
  tension(0);showRace();players(g.duel.winner);$('duel'+g.duel.winner).classList.add('now');
  message('연장 승리',names[g.duel.winner]+'의 '+cardName(g.duel.draws.find(b=>b.seat===g.duel.winner).card));
  return wait(950,id);
}
