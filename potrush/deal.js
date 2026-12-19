'use strict';
// One presentation per open turn. The cards are already in their real slots.
// Only the local player's faces are copied; the other seats always use backs.
const Deal=(()=>{
  let active=null,last='',generation=0;
  const pace=()=>Math.sqrt(g.mode==='online'?Math.max(2,speed):speed);
  function cancel(){
    generation++;
    if(!active)return;
    const {layer,events,timers,fans,pending}=active;
    active=null;
    events.abort();
    timers.forEach(clearTimeout);
    pending.forEach(el=>el.classList.remove('dealPending'));
    fans.forEach(el=>{
      el.classList.remove('dealFan');
      for(const prop of ['--fanX','--fanY','--fanW'])el.style.removeProperty(prop);
    });
    $('game').classList.remove('dealStart');
    layer.remove();
  }
  function play(){
    cancel();
    // The initial table preview is marked after launchMatch returns.
    const token=generation;
    queueMicrotask(()=>{
      if(token!==generation||g.preview||g.locked||g.phase!=='bet'||dialog.open||
         document.hidden||reduced||!Element.prototype.animate||net?.data?.resumed||netBusy())return;
      const key=[epoch,g.round,g.turn].join('/');
      if(key===last)return;
      const opening=g.turn===1&&(g.round===1||!g.options.refill);
      if(!opening&&!g.options.refill)return;
      last=key;
      try{show(opening)}catch{cancel()} // An optional effect must never hide a playable card.
    });
  }
  function show(opening){
    const game=$('game'),hand=[...$('hand').children],rate=pace();
    // Each seat now refills independently. Opponents' counts are public
    // outcomes of the last turn; no other player's drawn faces are needed.
    const previous=g.history.at(-1)?.events;
    const counts=g.players.map((p,seat)=>opening?(g.round===1?hand.length:4):
      (previous?.find(e=>e.seat===seat)?.refillCount??1));
    const waves=Math.max(...counts),total=counts.reduce((sum,n)=>sum+n,0);
    if(!total)return;
    const width=Math.round(Math.min(85,Math.max(32,hand[0].offsetWidth*(opening?.88:.72))));
    const layer=document.createElement('div');
    layer.id='dealLayer';layer.style.setProperty('--dw',width+'px');
    const events=new AbortController(),timers=[],pending=[],fans=[];
    const batch=active={layer,events,timers,pending,fans};
    const later=(ms,fn)=>timers.push(setTimeout(()=>{if(batch===active)fn()},ms/rate));
    // Tapping any control fast-forwards the deal before its normal handler runs.
    const listen=(el,name)=>el.addEventListener(name,cancel,{capture:true,signal:events.signal});
    for(const name of ['pointerdown','click','keydown','resize','pagehide'])listen(window,name);
    listen(document,'visibilitychange');
    hand.forEach(el=>el.getAnimations().forEach(a=>a.cancel()));
    if(opening)game.classList.add('dealStart');
    const base=game.getBoundingClientRect();
    const center=el=>{
      const box=el.getBoundingClientRect();
      return {x:box.left+box.width/2-base.left,y:box.top+box.height/2-base.top};
    };
    const from=center($('pot1')),ticker=center($('ticker'));
    if(!opening){
      // Leave the middle pot and any round or final-turn banner legible.
      const edge=$('pot0').getBoundingClientRect().left-base.left;
      from.x=edge>width+20?edge/2:base.width/3;
      if(edge<=width+20)from.y=ticker.y-width*.8-$('ticker').offsetHeight/2-6;
    }
    const rack=g.players.map((p,i)=>{
      if(!i)return hand;
      const bot=$('seat'+i),mini=bot.querySelector('.mini');
      if(!mini.offsetWidth&&opening){
        const box=bot.getBoundingClientRect(),avatar=bot.querySelector('.avatar').getBoundingClientRect();
        bot.style.setProperty('--fanX',avatar.left+avatar.width/2-box.left+'px');
        bot.style.setProperty('--fanY',avatar.top+avatar.height/2-box.top+'px');
        bot.style.setProperty('--fanW',Math.min(avatar.height*.65,box.width*.28)+'px');
        bot.classList.add('dealFan');fans.push(bot);
      }
      return [...mini.querySelectorAll('.card')];
    });
    const backHTML=back(),stack=document.createElement('div');
    stack.className='dealStack';stack.innerHTML=backHTML+backHTML;
    layer.append(stack);
    if(opening){
      const skip=document.createElement('button');
      skip.id='dealSkip';skip.type='button';
      skip.style.left=ticker.x+'px';skip.style.top=ticker.y+'px';
      skip.innerHTML='<b>카드 나누는 중</b><span>'+icon('fast')+' 건너뛰기</span>';
      layer.append(skip);
    }
    const move=(x,y,angle,scale)=>'translate3d('+(x-width/2)+'px,'+(y-width*5/7)+'px,0) rotate('+angle+'deg) scale('+scale+')';
    const origin=move(from.x,from.y,-7,1);
    stack.style.transform=origin;
    const start=opening?125:58,step=opening?64:Math.min(69,380/total),duration=opening?330:355;
    const end=start+step*(total-1)+duration;
    const flights=[];
    for(let k=0;k<waves;k++)for(let j=1;j<=g.n;j++){
      const seat=j%g.n,count=counts[seat];
      if(k>=count)continue;
      const slots=rack[seat],dest=slots[slots.length-count+k];
      const shown=dest?.offsetWidth>0;
      const target=shown?dest:$('seat'+seat).querySelector('.avatar');
      const to=center(target);
      const angle=!shown?0:seat?10*parseFloat(dest.parentElement.style.getPropertyValue('--j')):
        parseFloat(dest.style.getPropertyValue('--a'));
      const scale=shown?dest.offsetWidth/width:.32;
      const delay=start+step*flights.length;
      const el=document.createElement('div');
      el.className='dealFlight';
      el.innerHTML=seat?backHTML:'<div class="dealFlip">'+backHTML+dest.querySelector('.card').outerHTML+'</div>';
      const dx=to.x-from.x,dy=to.y-from.y;
      const arch=Math.min(60,Math.hypot(dx,dy)*.17);
      const bend=dx<0?-1:1;
      el.style.visibility='hidden';
      flights.push({el,delay,dest:shown?dest:null,seat,frames:[
        {transform:origin,opacity:1},
        {offset:.42,transform:move(from.x+dx*.52+bend*arch*.38,from.y+dy*.52-arch,bend*14,.75+.25*scale),opacity:1},
        {offset:.82,transform:move(to.x-dx*.05,to.y-dy*.05-5,angle+bend*3,scale*1.15),opacity:1},
        {transform:move(to.x,to.y,angle,scale),opacity:shown?1:0}
      ]});
      layer.append(el);
      if(shown)pending.push(dest);
    }
    pending.forEach(el=>el.classList.add('dealPending'));
    game.append(layer);
    stack.animate([
      {transform:move(from.x,from.y+10,-17,.72),opacity:0},
      {offset:start/end,transform:origin,opacity:1},
      {offset:(end-170)/end,transform:origin,opacity:1},
      {transform:move(from.x,from.y+6,-2,.74),opacity:0}
    ],{duration:end/rate,fill:'forwards'});
    for(const {el,delay,dest,seat,frames} of flights){
      const flight=el.animate(frames.map(frame=>({...frame,visibility:'visible'})),
        {duration:duration/rate,delay:delay/rate,easing:'cubic-bezier(.2,.1,.45,1)'});
      if(!seat)el.firstElementChild.animate([{transform:'rotateY(0)'},{transform:'rotateY(180deg)'}],
        {duration:duration*.53/rate,delay:(delay+duration*.47)/rate,easing:'ease-in-out',fill:'forwards'});
      flight.onfinish=()=>{
        if(batch!==active)return;
        el.remove();dest?.classList.remove('dealPending');
        if(!seat&&!opening)Pulse.play('flip');
      };
      if(seat===1)later(delay,()=>Pulse.play('deal'));
    }
    later(end+55,cancel);
  }
  return {play,cancel};
})();
