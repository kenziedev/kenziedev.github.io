/* The sprite's trimmed idle bounds anchor every attack, impact and death frame. */
window.QuestStage = (() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const atlas = window.QuestAtlas;
  const pictures = new Map();
  const load = (folder, id) => {
    const pic = new Image();
    const url = 'assets/quest/' + folder + '/' + id + '.png';
    pic.onerror = () => { pic.onerror=null; setTimeout(()=>pic.src=url,350); };
    pic.src = url;
    pictures.set(id, pic);
  };
  Object.keys(atlas.units).forEach(id => load('units', id));
  Object.keys(atlas.fx).forEach(id => load('fx', id));

  const units = [], foes = new Map(), effects = new Set();
  const suits = ['♠','♥','♦','♣'], hues = ['#9ecfff','#ff8298','#ffcb73','#7ce5bf'];
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  let compact = false, callTimer = 0;
  const at = (el, x, y, w, h) => Object.assign(el.style, {
    left: x+'px', top: y+'px', width: w+'px', height: h+'px'
  });
  function add(tag, cls, parent) {
    const el = document.createElement(tag);
    el.className = cls;
    parent.appendChild(el);
    return el;
  }

  function actor(key, enemy, click) {
    const spec = atlas.units[key];
    const el = add(enemy ? 'button' : 'div', 'actor', $('actors'));
    add('span','shadow',el);
    const canvas = add('canvas','',el);
    canvas.width = canvas.height = spec.size;
    const ctx = canvas.getContext('2d');
    const u = { key, el, spec, enemy, canvas, ctx, last:-1, anim:'idle',
      time:performance.now() - units.length * 158, duration:1000 };
    if (enemy) {
      el.onclick = () => click(enemy.id);
      el.dataset.enemy = enemy.id;
      const hp = add('span','hp',el);
      u.bar = add('i','',hp);
      u.number = add('span','',hp);
      add('span','pointer',el).textContent = '▼';
      foes.set(enemy.id,u);
      renderHealth(u,enemy.hp);
    } else {
      add('span','symbol',el).textContent = suits[units.length];
      el.style.setProperty('--hue',hues[units.length]);
    }
    units.push(u);
  }

  function renderHealth(u, hp) {
    const e = u.enemy;
    e.hp = hp;
    u.bar.style.width = hp / e.max * 100 + '%';
    u.number.textContent = hp;
    const what = e.casts ? '지금 주문' : e.dist + '회 뒤 ' + (e.kind==='dragon' ? '주문' : '돌파');
    const label = e.name + ' · 체력 ' + hp + ' · ' + what + ' · 결계 피해 ' + e.damage;
    u.el.title = label;
    u.el.setAttribute('aria-label', label);
    u.el.querySelector('.intent')?.remove();
    if (e.casts || e.dist === 1 && e.damage > 1) {
      add('span','intent',u.el).textContent = (e.casts ? '주문 ' : '돌파 ') + '−' + e.damage;
    }
  }

  function layout() {
    compact = document.body.classList.contains('compact');
    const slots = compact ?
      [[223,153,48],[263,121,44],[304,153,63],[351,121,56]] :
      [[715,237,117],[817,189,101],[927,237,156],[1056,189,131]];
    for (const u of units) {
      const {enemy:e,spec:{position:[ox,oy,w,h],size},el,canvas} = u;
      let values = slots[units.indexOf(u)];
      if (e) {
        const n = foes.size;
        const wave = Number($('scene').dataset.wave);
        const small = compact;
        if (n===1) values = small ? [101,146,82] : [258,224,180];
        else if (n===2) values = (small ? [[47,129,70],[135,140,51]] : [[137,190,155],[337,219,108]])[e.id];
        else if (e.id===1 && wave!==1) {
          values = e.kind==='dragon' ? (small?[83,130,81]:[234,210,166]) :
            (small?[82,110,42]:[240,176,94]);
        } else values = (small ? [[36,124,53],[86,92,63],[133,143,61]] :
          [[112,202,113],[256,161,148],[375,230,130]])[e.id];
      }
      let [x,y,width] = values;
      let scale = width/w;
      const height = h*scale;
      u.x = x; u.y = y-height*.48;
      at(el,x,y,width,height);
      at(canvas, -(e ? ox : size-ox-w)*scale, -oy*scale, size*scale,size*scale);
    }
  }

  function animate(u, anim, ms) {
    if (!u || u.el.hidden) return;
    u.anim=anim;u.time=performance.now();u.duration=ms;u.last=-1;
  }
  function tick(now) {
    if (!document.hidden) {
      for (const u of units) {
        if (u.el.hidden) continue;
        const {spec,ctx,canvas}=u;
        const size=spec.size;
        const pic=pictures.get(u.key);
        if (!pic.naturalWidth) continue;
        if (u.anim!=='idle' && now-u.time >= u.duration) {
          if (u.anim==='death') {u.el.hidden=true;continue;}
          animate(u,'idle',1000);
        }
        const idle=u.anim==='idle';
        const progress=Math.min(1,Math.max(0,(now-u.time)/u.duration));
        const frames=spec[u.anim].length ? spec[u.anim] : spec.idle;
        const frame=idle ? (reduced.matches ? 0 : Math.floor(Math.max(0,now-u.time)/105)%frames.length) :
          Math.min(frames.length-1, Math.floor(progress*frames.length));
        if (u.last!==frame) {
          u.last=frame;
          const [x,y]=frames[frame];
          ctx.clearRect(0,0,size,size);
          ctx.save();
          if(!u.enemy){ctx.translate(size,0);ctx.scale(-1,1);}
          ctx.drawImage(pic,x,y,size,size,0,0,size,size);
          ctx.restore();
        }
        if (!idle || u.moving) {
          const distance = u.anim==='attack' ? (u.enemy ? 1 : -1)*Math.sin(progress*Math.PI)*54 :
            u.anim==='hit' ? -13*Math.sin(progress*Math.PI) : 0;
          const rise = u.anim==='attack' && u.key==='jin' ? -48*Math.sin(progress*Math.PI) : 0;
          const f = reduced.matches || idle ? 0 : compact ? .4 : 1;
          canvas.style.transform = 'translate('+distance*f+'px,'+rise*f+'px)';
          u.moving=!idle;
        }
      }
      for(const fx of effects) {
        let t = (now-fx.start)/fx.duration;
        if(t<0) continue;
        if(t>=1){fx.canvas.remove();effects.delete(fx);continue;}
        const frame = Math.floor(t*fx.n);
        if(!fx.pic.naturalWidth||frame===fx.last)continue;
        fx.last=frame;
        const {w,h,cols,ctx}=fx;
        ctx.clearRect(0,0,w,h);
        ctx.drawImage(fx.pic,(frame%cols)*w,Math.floor(frame/cols)*h,w,h,0,0,w,h);
      }
    }
    requestAnimationFrame(tick);
  }
  requestAnimationFrame(tick);

  function effect(key,x,y,width,duration) {
    const [w,h,cols,n] = atlas.fx[key];
    const canvas=add('canvas','',$('effects'));
    canvas.width=w;canvas.height=h;
    width*= compact ? .44 : 1;
    const height=width*h/w;
    at(canvas,x-width/2,y-height/2,width,height);
    effects.add({canvas,ctx:canvas.getContext('2d'),w,h,n,cols,pic:pictures.get(key),
      start:performance.now(),duration,last:-1});
  }
  function number(u, text, color) {
    const el=add('b','dmg',$('effects'));
    el.style.left=u.x+'px';el.style.top=u.y+'px';
    if (color) el.style.color=color;
    el.textContent=text;
    setTimeout(()=>el.remove(),700);
  }
  function say(text,ms=720){
    const el=$('callout');
    clearTimeout(callTimer);
    el.textContent=text;
    if(!reduced.matches && text)el.animate([{opacity:.1,scale:'.82'},{opacity:1,scale:'1.1'},{scale:'1'}],{duration:230});
    callTimer=setTimeout(()=>el.textContent='',ms);
  }
  function hearts(hp){
    $('life').innerHTML=Array.from({length:5},(_,i)=>'<span class="'+(i>=hp?'gone':'')+'">♥︎</span>').join('');
    $('barrier').setAttribute('aria-label','결계 '+hp+' / 5');
  }
  function build(s, click) {
    $('scene').className=['','dusk','forest','night','forest','night boss'][s.wave];
    $('scene').dataset.wave=s.wave;
    say('');hearts(s.hp);
    units.length=0;foes.clear();effects.clear();
    $('actors').replaceChildren();$('effects').replaceChildren();
    for (const name of ['ren','ru','jin','miru']) actor(name,null);
    for (const e of s.enemies) actor(e.kind,{...e},click);
    layout();
  }
  function select(id, busy=false) {
    for(const [i,u] of foes){
      u.el.classList.toggle('selected',i===id);
      u.el.setAttribute('aria-pressed',String(i===id));
      u.el.disabled=busy || u.enemy.hp<=0;
    }
  }
  function resolve(s){
    for(const e of s.enemies) {
      const u=foes.get(e.id);
      if(!e.hp)u.el.hidden=true;
      else {u.enemy={...e};renderHealth(u,e.hp);}
    }
    hearts(s.hp);
  }
  function power(id) {
    const u=units[id];
    effect('level-up',u.x,u.y,220,780);
  }
  function swoop(target,ms) {
    if (reduced.matches || !target) return;
    const bird=pictures.get('bird'), spec=atlas.units.bird;
    if(!bird.naturalWidth)return;
    const c=add('canvas','',$('effects')), ctx=c.getContext('2d');
    c.width=c.height=spec.size;
    const src=units[1], size=compact?68:151;
    ctx.translate(spec.size,0);ctx.scale(-1,1);
    const t0=performance.now();
    function fly(now){
      const t=Math.min(1,Math.max(0,(now-t0)/ms));
      if(t>=1 || !c.isConnected){c.remove();return;}
      const [sx,sy]=spec.idle[Math.floor(t*spec.idle.length)];
      ctx.clearRect(0,0,spec.size,spec.size);
      ctx.drawImage(bird,sx,sy,spec.size,spec.size,0,0,spec.size,spec.size);
      at(c,src.x+(target.x-src.x)*t-size*.5,src.y+(target.y-src.y)*t-size*(.67+.42*Math.sin(t*Math.PI)),size,size);
      requestAnimationFrame(fly);
    }
    requestAnimationFrame(fly);
  }
  function strike(event, ms) {
    if(event.type==='enemy') {
      animate(foes.get(event.id),'attack',ms);
      return;
    }
    animate(units[event.suit],'attack',ms);
    if(event.suit===1) swoop(foes.get(event.hits?.[0]?.id),Math.max(165,ms*.75));
    if(event.suit===1 && event.type!=='base'){
      const hero=units[1];
      effect('phoenix-burst',hero.x,hero.y,230,Math.max(420,ms*1.8));
    }
  }
  function hit(event, ms, grade=0) {
    const large = event.type!=='base';
    const effectsBase=['frost','fireball-impact','spear-thrust','wind-slash-wave'];
    const effectsHeavy=['x-slash','fire-pillar','lightning-strike','tornado'];
    if(event.type==='enemy') {
      const u=foes.get(event.id);
      if(!u.enemy.casts) u.el.hidden=true;
      const hero=units[0];
      effect('arcane-burst',hero.x,hero.y,240,440);
      number(hero,'결계 −'+event.dmg,'#ff99a5');
      hearts(event.hp);
      if(!reduced.matches)$('scene').animate([{transform:'translateX(-6px)'},{transform:'translateX(7px)'},{transform:'none'}],180);
      return;
    }
    if(event.type==='skill' && event.suit===1 || grade===6 && event.type==='combo' && event.index===0) {
      effect('phoenix-burst',compact?89:254,compact?105:113,472,940);
    }
    for (const h of event.hits) {
      const u=foes.get(h.id);
      if(!u)continue;
      const key=large ? effectsHeavy[event.suit] : effectsBase[event.suit];
      effect(key,u.x,u.y,large?248:175,Math.max(280,ms*1.35));
      if(h.cancel)effect('guard-crush-shatter',u.x,u.y,206,470);
      if (grade>=3 && large) effect('crit-hit',u.x,u.y,192,335);
      number(u,h.cancel?'시전 차단':h.push?'밀어내기':'−'+h.dmg,large?'#ffe085':'');
      renderHealth(u,h.hp);
      if(h.hp)animate(u,'hit',Math.min(180,ms*.72));
      else {
        u.el.classList.remove('selected');
        u.el.querySelector('.hp').hidden=true;
        animate(u,'death',Math.max(275,ms));
      }
    }
  }
  function finish(grade) {
    // If the last target already fell, play the earned hand's flourish without phantom damage.
    const x=compact?96:256,y=compact?100:130;
    if(grade>=6)effect('phoenix-burst',x,y,545,1030);
    else if(grade>=3)effect('meteor-strike',x,y,294,720);
    else if(grade)effect('x-slash',x,y,208,450);
  }
  return {build,layout,select,resolve,say,strike,hit,finish,hearts,power};
})();
