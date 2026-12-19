/* Figma의 53구역을 현재 덱 순서로 배치한다. 추첨은 Core.spin이 담당한다. */
window.Roulette = (() => {
  'use strict';
  const svg = document.getElementById('wheel');
  const point = (r, a) => [300+r*Math.sin(a*Math.PI/180),300-r*Math.cos(a*Math.PI/180)];
  const sector = (ri,ro,a,b) =>
    `M${point(ro,a)}A${ro} ${ro} 0 0 1 ${point(ro,b)}L${point(ri,b)}A${ri} ${ri} 0 0 0 ${point(ri,a)}Z`;
  const bead = (r,a,size,fill) => {
    const [x,y]=point(r,a);
    return `<circle cx="${x}" cy="${y}" r="${size}" fill="${fill}"/>`;
  };
  const ink=['#4269ab','#bf476b','#ad543c','#267c71'];
  let angle=0,step;
  function draw(s,{busy,pick,edit,label,changes}) {
    step=360/s.wheel.length;
    const openHand=['bet','landed'].includes(s.phase);
    const closed=openHand?s.closed:[];
    const now=Core.evaluate(s.g.items,s.cfg.mults).mult;
    let html='<circle cx="300" cy="300" r="300" fill="#45547c"/><circle cx="300" cy="300" r="294" fill="#10172e"/>';
    s.wheel.forEach((p,i)=>{
      const a=i*step,card=p.kind==='card',joker=p.kind==='joker';
      const open=Core.isOpen(s.wheel,closed,i);
      const active=pick===i||(!busy&&s.phase==='landed'&&s.landed===i);
      const interactive=edit&&card&&open;
      const friendly=open&&openHand&&s.g.items.length&&(card||joker)
        &&Core.evaluate([...s.g.items,Core.pocketItem(p)],s.cfg.mults).mult>now;
      const color=active?'#151b34':open?'#fff':'#7586a6';
      const fill=active?'#ffde69':!open?'#303956':card?ink[p.suit]:joker?'#775fc7':'#78809d';
      const text=p.sealed?'×':card?Core.RANKS[p.rank]:joker?'★':'0';
      const [x,y]=point(card?270:251,a),[u,v]=point(234,a);
      html+=`<g class="pocket${interactive?' edit':''}" data-pocket="${i}" aria-label="${label(p)}${open?'':' 닫힘'}" ${interactive?'role="button" tabindex="0"':''}>
        <path class="wedge" d="${sector(214,290,a-step*.472,a+step*.472)}" fill="${fill}"/>
        <text x="${x}" y="${y}" font-size="${text==='10'?20:24}" fill="${color}">${text}</text>
        ${card&&!p.sealed?`<text x="${u}" y="${v}" font-size="21" fill="${color}">${Core.SUITS[p.suit].sym}</text>`:''}
        ${p.gold?bead(285,a,4,'#ffdf47'):''}${changes.includes(i)?bead(295,a,4,'#64eaff'):''}
        ${friendly?bead(210,a,4.5,'#77ff76'):''}</g>`;
    });
    html+='<circle cx="300" cy="300" r="203" fill="#242e50" stroke="#4b6087" stroke-width="4"/>';
    if(!busy) angle=s.phase==='landed'?s.landed*step:closed.length?closed.at(-1)*step:0;
    const [x,y]=point(210,angle);
    svg.innerHTML=html+`<circle id="orb" cx="${x}" cy="${y}" r="11" fill="#ffdd51" stroke="#ffe99c" stroke-width="1.5"/>`;
  }
  function fly(index,dir,fast,tick,done){
    const ball=document.getElementById('orb');
    const quick=matchMedia('(prefers-reduced-motion: reduce)').matches||document.hidden;
    const ms=quick?12:dir?(fast?85:170):(fast?350:910);
    const start=performance.now(),from=angle,target=step*index;
    const distance=(target-from+360)%360+(dir<0?-360:dir?0:fast?360:720);
    let finished=false,last=-1;
    function finish(){
      if(finished)return;
      finished=true;angle=target;done();
    }
    function frame(now){
      if(finished)return;
      const t=Math.min(1,Math.max(0,(now-start)/ms));
      const a=from+distance*(dir?t*t*(3-2*t):1-(1-t)**2.4);
      const [x,y]=point(210,a);
      ball.setAttribute('cx',x);ball.setAttribute('cy',y);
      const k=Math.floor(a/step);
      if(k!==last&&!quick&&!dir)tick(t);
      last=k;
      if(t>=1)finish();else requestAnimationFrame(frame);
    }
    requestAnimationFrame(frame);
    setTimeout(finish,ms+140);
  }
  return {draw,fly};
})();
