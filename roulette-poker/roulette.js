// 카드 칸과 공의 그림은 규칙에서 분리한다. 멈출 곳은 이미 Core.spin이 정한 상태다.
window.Roulette = (() => {
  'use strict';
  const svg = document.getElementById('wheel');
  const point = (r, a) => [300 + r * Math.sin(a * Math.PI / 180), 300 - r * Math.cos(a * Math.PI / 180)];
  const sector = (inside, outside, a, b) =>
    `M${point(outside,a)}A${outside} ${outside} 0 0 1 ${point(outside,b)} L${point(inside,b)}A${inside} ${inside} 0 0 0 ${point(inside,a)}Z`;
  const circle = (r, fill, stroke='none', w=1) =>
    `<circle cx="300" cy="300" r="${r}" fill="${fill}" stroke="${stroke}" stroke-width="${w}"/>`;
  const bead = (r,a,size,fill) => {
    const [x,y] = point(r,a);
    return `<circle cx="${x}" cy="${y}" r="${size}" fill="${fill}"/>`;
  };
  const gradients = `<defs>
    <linearGradient id="brass" x2=".76" y2="1"><stop stop-color="#996132"/><stop offset=".19" stop-color="#ffebae"/><stop offset=".41" stop-color="#ce9144"/><stop offset=".54" stop-color="#855321"/><stop offset=".8" stop-color="#f8ce78"/><stop offset="1" stop-color="#7b4b1c"/></linearGradient>
    <linearGradient id="inset" x2=".4" y2="1"><stop stop-color="#211713"/><stop offset=".34" stop-color="#563622"/><stop offset=".52" stop-color="#956034"/><stop offset=".83" stop-color="#482816"/><stop offset="1" stop-color="#1d120d"/></linearGradient>
    <radialGradient id="wood"><stop offset=".91" stop-color="#422013"/><stop offset=".95" stop-color="#692d1e"/><stop offset=".972" stop-color="#9e4931"/><stop offset=".986" stop-color="#56271a"/><stop offset="1" stop-color="#24130f"/></radialGradient>
    <radialGradient id="coal" gradientUnits="userSpaceOnUse" cx="300" cy="300" r="270"><stop offset=".65" stop-color="#0b1519"/><stop offset=".82" stop-color="#202a30"/><stop offset=".985" stop-color="#0b1317"/></radialGradient>
    <radialGradient id="red" gradientUnits="userSpaceOnUse" cx="300" cy="300" r="270"><stop offset=".64" stop-color="#661a24"/><stop offset=".82" stop-color="#bf3940"/><stop offset="1" stop-color="#86202a"/></radialGradient>
    <radialGradient id="well"><stop offset=".75" stop-color="#10241f"/><stop offset=".89" stop-color="#0d221d"/><stop offset=".96" stop-color="#04110f"/><stop offset="1" stop-color="#172722"/></radialGradient>
    <radialGradient id="velvet" cx=".38" cy=".28" r=".74"><stop stop-color="#206253"/><stop offset=".7" stop-color="#0b3931"/><stop offset="1" stop-color="#061c1b"/></radialGradient>
    <radialGradient id="marble" cx=".28" cy=".22" r=".78"><stop stop-color="#fff"/><stop offset=".32" stop-color="#fffce6"/><stop offset=".81" stop-color="#d4c29e"/><stop offset="1" stop-color="#725a45"/></radialGradient>
    <pattern id="etch" width="16" height="16" patternUnits="userSpaceOnUse"><path d="M0 0L16 16M16 0L0 16" stroke="#c2debe" stroke-opacity=".07" fill="none"/></pattern>
  </defs>`;
  const gold = 'url(#brass)';
  const count = 37, step = 360 / count;
  const repeated = (n, fn) => Array.from({length:n}, (_,i)=>fn(i*360/n,i)).join('');
  const frame = gradients +
    circle(296,'#160f0b','#573c22',2) + circle(293,gold) + circle(289,'url(#wood)','#381f12',1.8) +
    circle(284,'none','#e09657',.8) + circle(276,'none','#331c14',3) + circle(273,gold) + circle(270,'#341e12') +
    repeated(count, a=>bead(281,a,3.5,'#321d15') + bead(281,a,2.7,gold)) +
    circle(269,'url(#coal)') +
    circle(193,'url(#well)',gold,5) + circle(188,'none','#0009',2) +
    circle(153,'url(#inset)','#120c08',2) + circle(149,'none',gold,3) +
    circle(142,'url(#velvet)',gold,1.7) + circle(141,'url(#etch)') +
    circle(135,'none','#c59957',1) + circle(130,'none','#b3824555') +
    repeated(48,(a,i)=>bead(138,a,i%6?1.1:2.4,i%6?'#c8a46b':'#ffe1a2')) +
    repeated(8,a=>`<g transform="rotate(${a+22.5} 300 300)"><path d="M296 147h8l2-11-6-7-6 7Z" fill="${gold}" stroke="#342114"/></g>`);
  let angle = 0;
  function draw(s, {pick, busy, label, showEdits, previewIds=[]}) {
    const liveEdit = s.canEdit && !busy;
    const finished = ['result','shop','won','lost'].includes(s.phase);
    const current = Core.evaluate(s.g.items,s.cfg.mults).mult;
    let html = frame;
    s.wheel.forEach((p,i) => {
      const a=i*step, card=p.kind==='card', joker=p.kind==='joker';
      const open=Core.isOpen(s.wheel,finished?[]:s.closed,i);
      const active=s.phase==='landed' && s.landed===i && !busy;
      const selected=i===pick, changed=showEdits.includes(i);
      const pickable=liveEdit && card && !p.sealed;
      const match=open && s.bets.some(b=>joker || (card && Core.inArea(b,p.rank,p.suit)));
      const out=open && !finished && s.g.items.length && (card||joker) &&
        Core.evaluate([...s.g.items,Core.pocketItem(p)],s.cfg.mults).mult>current;
      const ink=active||selected?'#15201d':!open?'#70817a':p.gold?'#ffda73':'#fff5d6';
      const fill=active||selected?gold:!open?'#152220':joker?'#965f10':!card?'#098558':Core.SUITS[p.suit].color==='red'?'url(#red)':'url(#coal)';
      const marker=selected||active?'#fff7c2':previewIds.includes(p.id)?'#ffcf4f':match?'#67edb6':changed?'#86ddd8':'';
      const d=sector(196,269,a-step*.49,a+step*.49);
      const [rx,ry]=point(card?247:233,a), [sx,sy]=point(217,a);
      html+=`<g class="pocket${pickable?' edit':''}" data-pocket="${i}" aria-label="${label(p)}${p.sealed?' 봉인':!open?' 닫힘':''}" ${pickable?'role="button" tabindex="0"':''}>
        <path class="face" d="${d}" fill="${fill}" stroke="${marker||'#aa7b45'}" stroke-width="${marker?2.3:1.2}"/>
        <path class="trace" d="${sector(261,268,a-step*.42,a+step*.42)}" fill="${marker||'transparent'}"/>
        ${p.gold?`<path d="${sector(197,202,a-4,a+4)}" fill="#ffda73"/>`:''}
        <text x="${rx}" y="${ry}" fill="${ink}" class="number">${p.sealed?'×':card?Core.RANKS[p.rank]:joker?'★':'0'}</text>
        ${card&&!p.sealed?`<text x="${sx}" y="${sy}" class="pip" fill="${ink}">${Core.SUITS[p.suit].sym}</text>`:''}
        ${out?bead(184,a,4.5,'#88ffb5'):''}
        ${changed?bead(275,a,4,'#83f8ef'):''}
      </g>`;
    });
    if (!finished) s.closed.forEach(i=>{ html+=bead(170,i*step,7,'url(#marble)'); });
    if (!busy && s.phase==='landed') angle=s.landed*step;
    const [x,y]=point(170,angle);
    svg.innerHTML=html+`<circle id="marble-ball" cx="${x}" cy="${y}" r="12.3" fill="url(#marble)" stroke="#fffada" stroke-width="1.2" visibility="${busy||s.phase==='landed'||(s.phase==='bet'&&!s.closed.length)?'visible':'hidden'}"/>`;
  }
  function fly(idx, dir, fast, tick, done) {
    const ball=document.getElementById('marble-ball');
    const quick=window.matchMedia('(prefers-reduced-motion: reduce)').matches || document.hidden;
    const time=quick?10:dir?(fast?95:180):(fast?570:1450);
    const start=performance.now(), from=(angle+360)%360;
    const target=step*idx, clockwise=(target-from+360)%360;
    const travel=dir?clockwise-(dir<0?360:0):clockwise+(fast?360:720);
    let complete=false, last=-1;
    function finish(){
      if(complete) return;
      complete=true; angle=target; done();
    }
    function frame(now) {
      if(complete) return;
      const t=Math.min(1,Math.max(0,(now-start)/time));
      const e=dir?t*t*(3-2*t):1-(1-t)**2.45;
      const r=170+(dir?7*Math.sin(t*Math.PI):9*Math.sin(Math.PI*t)**2);
      const a=from+travel*e;
      const [x,y]=point(r,a);
      ball.setAttribute('cx',x);
      ball.setAttribute('cy',y);
      const index=Math.floor(a/step);
      if(index!==last && !quick && !dir) tick(t);
      last=index;
      if(t===1) finish(); else requestAnimationFrame(frame);
    }
    requestAnimationFrame(frame);
    setTimeout(finish,time+120);
  }
  return {draw,fly,reset(){angle=0;}};
})();
