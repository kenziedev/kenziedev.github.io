'use strict';
// Draw on the same 92-pixel grid as the well in art.js. These layers sit
// between the rim and the game content so the live total is always readable.
const Heat=(()=>{
  const motion=window.matchMedia('(prefers-reduced-motion: reduce)');
  const hot=new Map(), impacts=new Map();
  const fire=['#902e36','#ed4b2b','#ff9331','#ffe863','#fff5c5'];
  let ticker=0;
  function layer(button,size){
    const el=document.createElement('canvas');
    el.className='heat-layer';
    el.setAttribute('aria-hidden','true');
    el.width=el.height=size;
    el.style.width=(size/92*100)+'%';
    button.append(el);
    const ctx=el.getContext('2d');
    ctx.translate(size/2,size/2);
    return ctx;
  }
  function dot(c,x,y,color,w=1,h=w){
    c.fillStyle=color;
    c.fillRect(Math.round(x),Math.round(y),w,h);
  }
  function star(c,x,y,r){
    dot(c,x-r,y,'#ffc943',2*r+1,1);
    dot(c,x,y-r,'#fff6ac',1,2*r+1);
    dot(c,x,y,'#fffde1');
  }
  function cracks(c){
    // Dark seams with a thin molten edge on the side facing the well.
    for(const side of [-1,1]){
      for(let i=0;i<15;i++){
        const x=side*(44-i),y=(side>0?-7:4)+Math.floor(i/5)-(i%5);
        dot(c,x-1,y-1,'#361f2d',3);
        dot(c,x,y+1,'#ff8b35',1,2);
        if(i===5||i===10){
          for(let j=1;j<=4;j++)dot(c,x+side*j,y+j,'#361f2d',2);
        }
      }
    }
  }
  function fireline(c,side,t,critical){
    // Two clusters wrap around the shoulders of the rim. The tops sway,
    // but the roots stay anchored to the edge as the flames change height.
    const base=side*29;
    if(critical){
      for(let j=0;j<3;j++){
        const age=(t+j*6)%18;
        const x=base+side*(j*3+age*.14),y=-39-age*.95;
        c.globalAlpha=(18-age)/36;
        dot(c,x-2,y,'#b5b7ac',5,3);
        dot(c,x,y-2,'#eae2bd',4);
      }
      c.globalAlpha=1;
    }
    for(let i=-7;i<=7;i++){
      const x=base+i,y=-Math.round(Math.sqrt(44*44-x*x))+2;
      const h=Math.max(2,Math.round((critical?11:7)-Math.abs(i)*.76+
        2*Math.sin(i*1.1+t*.8)+1.4*Math.cos(i*.72-t)));
      for(let j=0;j<h;j++){
        const flicker=Math.sin(t*.8-j*.42)*j*.12;
        dot(c,x+flicker,y-j,fire[Math.min(4,Math.floor(5*(1-j/h)))],1+Number(j<h/2),1);
      }
    }
    for(let j=0;j<4;j++){
      const age=(t+4*j)%16;
      const x=base+Math.sin(age*.35+j*2)*5+side*age*.42;
      const y=-37-age*(critical?1.5:1.1);
      dot(c,x,y,fire[4-Math.floor(age/4)],1,age<9?2:1);
    }
  }
  function paint({c,critical,offset}){
    const t=motion.matches?2:Math.floor(performance.now()/105)+offset;
    c.clearRect(-64,-64,128,128);
    if(critical)cracks(c);
    fireline(c,-1,t,critical);
    fireline(c,1,t+7,critical);
  }
  function animate(){
    clearInterval(ticker);
    if(document.hidden||!hot.size)return;
    const frame=()=>hot.forEach(paint);
    frame();
    if(!motion.matches)ticker=setInterval(frame,105);
  }
  document.addEventListener('visibilitychange',animate);
  motion.addEventListener?.('change',animate);
  function cool(button){
    const state=hot.get(button);
    if(!state)return;
    state.c.canvas.remove();
    state.badge.remove();
    hot.delete(button);
    if(!hot.size)clearInterval(ticker);
  }
  function set(button,sum,limit,count){
    const fraction=sum/limit;
    const stage=fraction>=.9?'critical':fraction>=.75?'hot':fraction>=.5?'warm':'cool';
    if(button.dataset.heat!==stage)button.dataset.heat=stage;
    if(fraction<.75)return cool(button);
    let state=hot.get(button);
    if(!state){
      const badge=document.createElement('span');
      badge.className='heat-left';
      badge.setAttribute('aria-hidden','true');
      button.append(badge);
      state={c:layer(button,128),badge,offset:limit+count};
      hot.set(button,state);
    }
    const left=limit-sum;
    if(state.left===left)return;
    state.left=left;
    state.critical=stage==='critical';
    state.badge.hidden=left<=0;
    state.badge.textContent=left>0?left+' 남음':'';
    animate();
  }
  function shockwave(c,t,particles){
    c.clearRect(-84,-84,168,168);
    if(t<.55){
      const r=34+27*(1-(1-t/.55)**2);
      const thickness=Math.ceil(5*(1-t/.55));
      // A stepped annulus, broken into arcs as it dissipates.
      for(let i=0;i<400;i++){
        const a=i*Math.PI/200;
        if(Math.sin(a*13)<t*4-1.2)continue;
        dot(c,Math.cos(a)*r,Math.sin(a)*r,t<.18?'#fff9bc':'#ffb340',thickness);
      }
    }
    for(const p of particles){
      const u=t/p.life;
      if(u>=1)continue;
      const r=p.start+p.travel*(1-(1-u)**2);
      const x=p.dx*r,y=p.dy*r+u*u*13;
      const w=Math.ceil(p.width*(1-u));
      if(p.star&&u>.28&&u<.73)star(c,x,y,w);
      else{
        dot(c,x-p.dx*w,y-p.dy*w,'#d84731',w);
        dot(c,x,y,p.color,w);
        if(w>2)dot(c,x,y,'#fff4ac',w-1,1);
      }
    }
  }
  function hit(button,count,speed=1){
    impacts.get(button)?.();
    if(motion.matches)return;
    const c=layer(button,168),duration=650/speed;
    const particles=Array.from({length:26+Math.min(count,8)*4},(_,i)=>{
      const angle=i*2.4+Math.random()*.4;
      return {dx:Math.cos(angle),dy:Math.sin(angle),start:32+Math.random()*11,
        life:.5+Math.random()*.5,travel:17+Math.random()*22,width:i%3===0?5:3,
        star:i%5===0,color:fire[2+i%3]};
    });
    const start=performance.now();
    button.style.setProperty('--shock-time',320/speed+'ms');
    button.classList.add('heat-impact');
    let id;
    function clear(){
      cancelAnimationFrame(id);
      c.canvas.remove();
      button.classList.remove('heat-impact');
      button.style.removeProperty('--shock-time');
      impacts.delete(button);
    }
    function frame(now){
      const t=Math.max(0,(now-start)/duration);
      if(t>=1||motion.matches||!button.isConnected)return clear();
      shockwave(c,t,particles);
      id=requestAnimationFrame(frame);
    }
    impacts.set(button,clear);
    frame(start);
  }
  function reset(){
    impacts.forEach(clear=>clear());
    for(const button of hot.keys())cool(button);
    document.querySelectorAll('.pot[data-heat]').forEach(b=>delete b.dataset.heat);
  }
  return {set,hit,reset};
})();
