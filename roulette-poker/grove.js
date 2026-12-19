(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const stage = window.CrossStage, G = window.Keep, sound = window.QuestSound;
  // Keep the collection IDs so returning players retain their discoveries.
  const keys=[["sword","shadow","ren","sunblade","valkyr"],["cinder","gale","ru","archer","wyrm"],["ranger","hunter","jin","lancer","gryphon"],["twilight","miru","templar","conjurer","skywing"]];
  const names=[["테오","카인","렌","레이","발키르"],["이그","카야","루","라비","이프리트"],["로빈","유나","진","레오나","그리폰"],["니아","미루","루멘","아델","실피드"]];
  const tints=['#dce1e4','#72e581','#55baff','#c486ff','#ffbe35'];
  const directions=['북','동','남','서'];
  const modal = $('modal'), spin = $('spin'), rotor=$('rotor');
  const ranks = [...'23456789TJQKA'].map(x=>x==='T'?'10':x);
  const suits = ['♠','♥','♦','♣'], packs = ['spades','hearts','diamonds','clubs'];
  const acts = ['강타','폭발','관통','둔화'];
  const roles = ['한 적에게 강한 피해를 줍니다.','모여 있는 적에게 폭발 피해를 줍니다.',
    '여러 적을 꿰뚫습니다.','적의 이동 속도를 낮춥니다.'];
  const colors = ['#9ecfff','#ff8298','#ffcb73','#7ce5bf'];
  const grades = ['하이카드','원페어','투페어','트리플','스트레이트','플러시','풀하우스','포카드','스트레이트 플러시'];
  const label = id => ranks[id%13]+suits[id%4];
  const faceFile = id => 'assets/cards/card_'+packs[id%4]+'_'+(id%13<8?'0':'')+ranks[id%13]+'.png';
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  function read(key, fallback){
    try { return JSON.parse(localStorage.getItem('rp08.'+key)) ?? fallback; }
    catch {return fallback;}
  }
  function store(key,value){
    try { localStorage.setItem('rp08.'+key,JSON.stringify(value)); }
    catch {sessionOnly=true;}
  }
  let sessionOnly=false, audible=read('sound',false);
  const saved=read('book',[]), book=new Set(keys.flat().filter(k=>Array.isArray(saved)&&saved.includes(k)));
  const pockets=new Map(), planning=()=>s.phase==='plan', waiting=()=>s.army.filter(u=>u.x===null);

  const chosen=()=>s.army.find(u=>u.id===selected);
  const title=u=>G.TIERS[u.tier]+' '+names[u.suit][u.tier]+' · '+acts[u.suit];

  let s,hand,deal,angle=0,selected=null,page=0,stats,last=0,closing=0,next=null,lastHit=-1;
  let mobile=false,drag=null;
  const write=(id,v)=>{if($(id).textContent!==v)$(id).textContent=v;};
  function resize(){
    const width=document.documentElement.clientWidth,height=document.documentElement.clientHeight;
    mobile=width/height<.95;
    document.body.classList.toggle('compact',mobile);
    const w=mobile?464:1392;
    const zoom=mobile?Math.min(width/w,height/932,1.65):Math.min(width/w,height/864,1.5);
    const h=mobile?Math.min(1070,Math.max(932,Math.floor(height/zoom))):864;
    $('game').style.setProperty('--h',h+'px');
    $('game').style.setProperty('--scale',(h-730)/432);
    $('shell').style.width=w*zoom+'px';
    $('shell').style.height=h*zoom+'px';
    $('game').style.transform='scale('+zoom+')';
    if(s)hud();
  }
  window.addEventListener('resize',resize);
  function drawWheel(){
    const point=(r,a)=>[216+r*Math.sin(a),216-r*Math.cos(a)];
    const step=2*Math.PI/s.deck.length;
    const layers=[[432,'#0e0d22'],[424,'#8b6144'],[418,'#ffde91'],[412,'#593947'],[406,'#12132b'],[300,'#262344']];
    let out=layers.map(([d,c])=>`<circle cx="216" cy="216" r="${d/2}" fill="${c}"/>`).join('');
    for(const [index,i] of s.deck.entries()){
      const a=step*index, left=a-.47*step, right=a+.47*step;
      const path=`M${point(146,left)}L${point(200,left)}A200 200 0 0 1 ${point(200,right)}L${point(146,right)}A146 146 0 0 0 ${point(146,left)}Z`;
      const r=ranks[i%13],j=i%4, [x,y]=point(185,a), [u,v]=point(160,a);
      out+=`<g data-card="${i}" style="--hue:${colors[j]}">
        <path fill="${['#294866','#612f43','#5e4035','#194d47'][j]}" d="${path}"/>
        <text x="${x}" y="${y}" font-size="${r==='10'?12:15}">${r}</text>
        <text x="${u}" y="${v}" class="suit">${suits[j]}︎</text></g>`;
    }
    $('wheel').innerHTML=out+'<circle cx="216" cy="216" r="146.5" fill="#111f2c" stroke="#f8c873" stroke-width="3"/><circle cx="216" cy="216" r="134" fill="#1d3140" stroke="#3b5964" stroke-width="2"/>' + Array.from({length:8},(_,i)=>'<rect x="212" y="88" width="8" height="8" fill="#c19b5a" transform="rotate('+i*45+' 216 216)"/>').join('')+'';

    pockets.clear();
    $('wheel').querySelectorAll('[data-card]').forEach(el=>pockets.set(Number(el.dataset.card),el));
    rotate(0);
    angle=0;
  }
  function rotate(degrees){
    const wheel=$('wheel');
    wheel.style.transform='rotate('+degrees+'deg)';
    // Face the ranks toward the player when the wheel settles.
    for (const el of wheel.querySelectorAll('text')) {
      el.setAttribute('transform','rotate('+(-degrees)+' '+el.getAttribute('x')+' '+el.getAttribute('y')+')');
    }
  }

  function clearSlots(){
    $('cards').innerHTML=Array.from({length:5},()=>'<div class="card down"></div>').join('');
    hand=Array.from($('cards').children);
    for (const p of pockets.values())p.classList.remove('used','landing');
  }
  function face(index,id) {
    const box=hand[index];
    box.className='card';
    box.innerHTML=`<div class="face"><img alt="${label(id)}" src="${faceFile(id)}"></div>`;
  }
  function match(indices){
    hand.forEach((el,i)=>el.classList.toggle('match',indices.includes(i)));
  }


  // Bake each 30px pose at 2x with a one-pixel ink line and a two-pixel tier rim.
  // The field can contain 76 animated heroes. They all share this single texture.
  function prepareOutlines(){
    const sheet=new Image();
    sheet.onload=()=>{
      const canvas=document.createElement('canvas');
      canvas.width=68*5;
      canvas.height=68*16;
      const context=canvas.getContext('2d');
      const cell=document.createElement('canvas');
      cell.width=cell.height=68;
      const stamp=cell.getContext('2d');
      stamp.imageSmoothingEnabled=false;
      for(let row=0;row<16;row++)for(let col=0;col<5;col++){
        stamp.clearRect(0,0,68,68);
        stamp.drawImage(sheet,col*30,row*30,30,30,4,4,60,60);
        const draw=(dx,dy)=>context.drawImage(cell,col*68+dx,row*68+dy);
        draw(0,0);
        context.globalCompositeOperation='destination-over';
        for(const width of [1,3]){
          stamp.globalCompositeOperation='source-in';
          stamp.fillStyle=width===1?'#0b1720':tints[col];
          stamp.fillRect(0,0,68,68);
          stamp.globalCompositeOperation='source-over';
          for(let dx=-width;dx<=width;dx++)for(let dy=-width;dy<=width;dy++){
            if(dx*dx+dy*dy<=width*width+1)draw(dx,dy);
          }
        }
        context.globalCompositeOperation='source-over';
      }
      $('game').style.setProperty('--portraits','url('+canvas.toDataURL()+')');
    };
    sheet.src='assets/grove/heroes.png';
  }
  function sprite(a,t){
    return `<span class="hero" aria-hidden="true" style="--hx:${t*25}%;--hy:${a*100/15}%"></span>`;
  }
  function token(u,extra='',button=false,count=0){
    const tag=button?'button':'span';
    return `<${tag} class="token ${extra}" data-unit="${u.id}" style="--tier:${tints[u.tier]};--suitcolor:${colors[u.suit]}"
      title="${title(u)}" aria-label="${title(u)}">${sprite(u.suit,u.tier)}<small class="tag">${suits[u.suit]}︎</small>
      ${count>1?'<span class="number">×'+count+'</span>':''}</${tag}>`;
  }
  function forecast(){
    const loc=[[464,33],[869,336],[464,639],[59,336]];
    $('forecast').innerHTML=s.forecast.map((n,i)=>n?`<div class="warning ${['north','east','south','west'][i]} ${s.bossLane===i?'danger':''}" style="left:${loc[i][0]}px;top:${loc[i][1]}px">
      ${s.bossLane===i?'☠ ':''}${directions[i]} ${n}<i class="enemy"></i></div>`:'').join('');
  }
  function pawn(u,ghost=false){
    const name=title(u);
    return `<button class="pawn ${u.id===selected&&!ghost?'picked':''} ${ghost?'preview':''}" data-unit="${u.id}" style="left:${u.x}px;top:${u.y}px;--facing:${u.x>464?-1:1};--tier:${tints[u.tier]};--delay:${-u.id*.12}s"
      title="${name}" aria-label="${name}" ${!planning()||ghost?'disabled':''}>${sprite(u.suit,u.tier)}</button>`;
  }
  function radius(u,x,y,ghost=false){
    const r=G.range(u);
    $('range').innerHTML=`<div class="reach ${G.canPlace(s,u.id,x,y)?'':'invalid'}" style="left:${x}px;top:${y}px;width:${r*2}px;height:${r*2}px"></div>`+
      (ghost?pawn({...u,x,y},true):'');
  }
  function positions(){
    $('posts').innerHTML=s.army.filter(u=>u.x!==null).map(u=>pawn(u)).join('');
    $('range').replaceChildren();
    const pick=chosen();
    if(pick&&pick.x!==null)radius(pick,pick.x,pick.y);
  }
  function roster(fresh=[]){
    const rest=waiting(), bench=$('bench');
    if(!planning()){
      bench.innerHTML=acts.map((_,i)=>{
        const list=s.army.filter(u=>u.suit===i).sort((a,b)=>b.tier-a.tier);
        return list.length?token(list[0],'battleUnit',true,list.length):'';
      }).join('');
      return;
    }
    const size=rest.length>6?5:6,pages=Math.max(1,Math.ceil(rest.length/size));
    page=Math.max(0,Math.min(page,pages-1));
    const list=rest.slice(page*size,(page+1)*size);
    const row=Array.from({length:size},(_,i)=>{
      const u=list[i];
      return u?token(u,(selected===u.id?'picked ':'')+(fresh.includes(u.id)?'enter':''),true):'<span class="space"></span>';
    }).join('');
    bench.innerHTML=pages>1?`<button class="page" data-page="-1" aria-label="이전 영웅">◀</button>${row}<button class="page" data-page="1" aria-label="다음 영웅">▶</button>`:row;
  }
  function guide(){
    const rest=waiting(), pick=chosen();
    write('benchCount',planning()?'배치 대기 '+rest.length+'명':'출전 '+s.army.length+'명');
    if(!planning())return;
    const ready=s.mana<s.budget&&!s.pending&&!rest.length;
    $('begin').disabled=!ready;
    $('auto').disabled=!s.army.length;
    write('hint',pick?title(pick)+(pick.x===null?'  ·  전장에 놓기':'  ·  눌러서 이동'):
      rest.length?'영웅을 눌러 원하는 곳에 놓으세요':
      s.pending?'다섯 장을 뽑고 있습니다':s.mana?'룰렛으로 영웅을 소환하세요':'배치 완료  ·  시작하면 적이 몰려옵니다');
    write('auto',pick?.x!=null?'대기석으로':'추천 배치');
  }
  function refresh(fresh=[]){
    roster(fresh);
    positions();
    guide();
    hud();
  }
  function hud(){
    write('wave',mobile?s.wave+' / 5 웨이브':'WAVE  0'+s.wave+' / 05');
    write('phase',planning()?'전략 시간':s.phase==='battle'?'방어 중  '+s.kills+'/'+s.total:s.phase==='lost'?'방어 실패':'방어 성공');
    write('life',String(s.hp));
    $('game').classList.toggle('critical',s.hp<=30);
    $('vital').querySelector('i').style.transform='scaleX('+s.hp/s.maxHp+')';
    const wait=s.cooldown>0?(Math.ceil(s.cooldown*10)/10).toFixed(1)+'초':'';
    if(planning()){
      spin.disabled=!!s.pending||s.mana<=0;
      write('spin',s.pending?'추첨 중':s.mana?'돌리기':'소환 완료');
      write('cost',s.pending?'다섯 장 공개':s.mana?'1회당 마나 1':waiting().length?'영웅 배치하기':'출전 준비 완료');
      $('mana').querySelector('b').textContent='마나 '+s.mana+' / '+s.budget;
      $('mana').classList.toggle('depleted',!s.mana);
      $('collection').innerHTML='도감<span> '+book.size+'/20</span>';
    }else{
      const locked=s.phase!=='battle'||!!wait||!s.enemies.length;
      spin.disabled=$('begin').disabled=locked;
      $('auto').disabled=s.focus==null;
      write('auto','조준 해제');
      write('spin',wait||'지원 포격');
      write('cost',wait?'포격 준비 중':s.enemies.length?(s.focus==null?'선두 적 공격':'조준한 적 공격'):'다음 적 대기');
      write('begin',wait?'포격 '+wait:'지원 포격');
      write('hint',s.focus==null?'적을 눌러 포격하고 집중 공격하세요':'조준 중  ·  다른 적을 눌러 표적 변경');
    }
  }
  function prepare(){
    selected=null;page=0;deal=null;closing=0;lastHit=-1;
    $('game').classList.remove('battle');
    write('begin','웨이브 시작 ▶');
    $('grade').classList.remove('hit');
    write('grade','이번 손패');
    write('odds','덱 '+s.deck.length+'장  ⓘ');
    $('story').classList.remove('many');
    write('story',s.wave===1?'높은 족보일수록 더 강한 영웅이 모입니다':'이전 배치를 살펴보고 새 영웅을 소환하세요');
    drawWheel();clearSlots();forecast();refresh();
    last=performance.now();
  }
  function start(){
    s=G.newRun();
    stats={rolls:0,highest:0,added:0,kills:0};
    prepare();
  }
  function fire(){
    if(!s.enemies.length || s.phase!=='battle')return;
    const lead=s.enemies.reduce((a,b)=>a.x>=b.x?a:b);
    G.strike(s,s.focus??lead.id);
    hud();
  }
  function play(){
    if(modal.open||closing||spin.disabled)return;
    sound.enable(audible);
    if(!planning()){fire();return;}
    const roll=G.roll(s);
    if(!roll)return;
    sound.play('spin');
    clearSlots();
    $('grade').classList.remove('hit');
    write('grade','다섯 장을 뽑는 중');
    write('story','같은 숫자가 모이면 여러 명을 소환할 확률이 올라요.');
    stats.rolls++;
    deal={roll,open:0,duration:s.summonIn};
    guide();hud();
  }
  function reveal(){
    const {roll,duration}=deal;
    const progress=Math.min(1,1-s.summonIn/duration);
    const ends=[.23,.38,.52,.67,.86];
    while(deal.open<5 && progress>=ends[deal.open]){
      const i=deal.open++, id=roll.cards[i];
      if(i){
        const old=pockets.get(roll.cards[i-1]);
        old.classList.remove('landing');
        old.classList.add('used');
      }
      angle=(360-s.deck.indexOf(id)*360/s.deck.length)%360;
      rotate(angle);
      pockets.get(id).classList.add('landing');
      face(i,id);
      sound.play('card',i);
      const now=Quest.evaluate(roll.cards.slice(0,deal.open));
      if(now.grade||i===4)$('grade').textContent=now.name;
      match(now.indices);
    }
    const i=deal.open;
    if(i>=5||reduce.matches)return;
    const start=i?ends[i-1]:0;
    const t=Math.min(1,(progress-start)/(ends[i]-start)*1.28);
    const end=360-s.deck.indexOf(roll.cards[i])*360/s.deck.length;
    const delta=(end-angle+360)%360+(i?0:360);
    $('wheel').style.transform='rotate('+(angle+delta*(1-(1-t)**3))+'deg)';
  }
  function summon(units){
    const roll=deal.roll;
    const best=Math.max(...units.map(u=>u.tier));
    stats.highest=Math.max(stats.highest,roll.grade);
    sound.play(best>=3?'cast':'combo',Math.min(8,roll.grade+best+1));
    write('grade',roll.name+' · '+units.length+'명 소환');
    $('grade').classList.toggle('hit',roll.grade>0);
    $('story').classList.toggle('many',units.length>=3);
    $('story').innerHTML=units.map(({suit:a,tier:t})=>{
      const k=keys[a][t], fresh=!book.has(k);
      if(fresh){book.add(k);stats.added++;}
      return `<span style="color:${tints[t]}">${G.TIERS[t]} ${names[a][t]}${fresh?'✦':''}</span>`;
    }).join(' ');
    store('book',[...book]);
    deal=null;
    const rest=waiting();
    if(rest.length>6)page=Math.floor((rest.length-units.length)/5);
    selected=units[0].id;
    refresh(units.map(u=>u.id));
  }
  function launch(){
    if(!G.start(s))return;
    if(modal.open)resume();
    sound.enable(audible);
    sound.play('clear');
    selected=null;
    $('game').classList.add('battle');
    $('forecast').replaceChildren();
    last=performance.now();
    refresh();
  }
  $('begin').onclick=()=>{
    if(!planning()){fire();return;}
    if(s.mana)dialog('마나가 '+s.mana+'개 남았습니다',
      '<p>웨이브를 시작하면 남은 마나는 사라집니다.</p>'+
      tools(action('resume','더 소환하기',true),action('launch','웨이브 시작')));
    else launch();
  };
  $('auto').onclick=()=>{
    if(!planning()){s.focus=null;hud();return;}
    if(chosen()?.x!=null){move(selected,null,null);return;}
    if(G.auto(s)){
      selected=null;page=0;
      sound.play('pick');
      refresh();
    }
  };
  function move(id,x,y){
    if(!G.place(s,id,x,y)){
      write('hint','수정과 다른 영웅을 피해 조금 옆에 놓으세요');
      return false;
    }
    sound.play('pick');
    const rest=waiting();
    page=rest.length<=6?0:Math.min(page,Math.ceil(rest.length/5)-1);
    selected=x===null?null:rest[page*5]?.id??null;
    refresh();
    return true;
  }
  function pick(id){
    const u=s.army.find(u=>u.id===id);
    if(!u)return;
    if(!planning()){formation(u.suit);return;}
    selected=u.x!==null&&selected===id?null:id;
    sound.play('pick');refresh();
  }
  $('bench').addEventListener('click',e=>{
    const btn=e.target.closest('button');
    if(!btn)return;
    if(btn.dataset.page){
      const count=Math.ceil(waiting().length/5);
      page=(page+Number(btn.dataset.page)+count)%count;
      selected=null;refresh();
    }else if(btn.dataset.unit)pick(+btn.dataset.unit);
  });
  // Field coordinates are continuous. No slot, lane or grid is used for placement.
  function point(e){
    const r=$('map').getBoundingClientRect();
    return {x:(e.clientX-r.left)*928/r.width,y:(e.clientY-r.top)*672/r.height};
  }
  const inside=({x,y})=>x>=0&&x<=928&&y>=0&&y<=672;
  let suppress=false;
  $('map').addEventListener('click',e=>{
    if(!planning()||suppress)return;
    const b=e.target.closest('.pawn');
    if(b){pick(+b.dataset.unit);return;}
    if(selected==null){write('hint',waiting().length?'먼저 대기석에서 영웅을 고르세요':'룰렛을 돌려 영웅을 소환하세요');return;}
    const {x,y}=point(e);
    move(selected,x,y);
  });
  $('game').addEventListener('pointerdown',e=>{
    suppress=false;
    const b=e.target.closest('button[data-unit]');
    if(!planning()||!b||e.button!==0||drag||modal.open)return;
    drag={id:+b.dataset.unit,x:e.clientX,y:e.clientY,pointer:e.pointerId};
  });
  function revertPreview(){
    const u=chosen();
    if(u?.x!=null)radius(u,u.x,u.y);
    else $('range').replaceChildren();
  }
  document.addEventListener('pointermove',e=>{
    if(!planning()||modal.open)return;
    const p=point(e);
    if(!drag){
      const u=chosen();
      if(e.pointerType==='mouse'&&u&&inside(p)&&!e.target.closest('.pawn'))radius(u,p.x,p.y,true);
      else revertPreview();
      return;
    }
    if(drag.pointer!==e.pointerId)return;
    const u=s.army.find(u=>u.id===drag.id);
    if(!drag.ghost){
      if(Math.hypot(e.clientX-drag.x,e.clientY-drag.y)<6)return;
      document.body.insertAdjacentHTML('beforeend',token(u,'ghost'));
      drag.ghost=document.querySelector('.ghost');
      $('posts').querySelector('[data-unit="'+u.id+'"]')?.classList.add('moving');
    }
    drag.ghost.hidden=inside(p);
    drag.ghost.style.left=e.clientX+'px';
    drag.ghost.style.top=e.clientY+'px';
    if(inside(p))radius(u,p.x,p.y,true);
    else $('range').replaceChildren();
  });
  function dragEnd(e){
    if(!drag||e.pointerId!==drag.pointer)return;
    const {ghost,id}=drag;
    drag=null;
    if(!ghost)return;
    ghost.remove();
    suppress=true;
    setTimeout(()=>suppress=false,160);
    const p=point(e);
    positions();
    if(e.type==='pointercancel'||modal.open)return;
    if(inside(p))move(id,p.x,p.y);
    else if(document.elementFromPoint(e.clientX,e.clientY)?.closest('#orders'))move(id,null,null);
  }
  document.addEventListener('pointerup',dragEnd);
  document.addEventListener('pointercancel',dragEnd);
  document.addEventListener('click',e=>{if(suppress&&e.detail)e.stopImmediatePropagation();},true);

  function dialog(title,body,back=resume,tag=''){
    next=back;
    modal.innerHTML=`${back?'<button class="x" data-action="back" aria-label="닫기">×</button>':''}
      ${tag?'<div class="eyebrow">'+tag+'</div>':''}<h2 id="dialogTitle">${title}</h2>${body}`;
    if(!modal.open)modal.showModal();
    modal.scrollTop=0;
    (modal.querySelector('button.primary')||modal.querySelector('button'))?.focus({preventScroll:true});
  }
  function resume(){
    modal.close();
    last=performance.now();
  }
  const action=(id,text,primary=false)=>`<button data-action="${id}" class="${primary?'primary':''}">${text}</button>`;
  const tools=(...items)=>'<div class="tools">'+items.join('')+'</div>';
  function pause(){
    dialog('일시정지',`<p>수정 ${s.hp} / ${s.maxHp}　·　영웅 ${s.army.length}명</p>`+
      tools(action('help','게임 방법'),action('odds','소환 확률'),action('book','도감'),action('reset','처음부터'),action('resume','계속하기',true)),
      resume,'WAVE 0'+s.wave+' / 05');
  }
  function help(back=resume){
    dialog('수정의 숲',`<div class="guide">
      <p><strong>① 룰렛으로 영웅 소환</strong><br>마나 1개로 카드를 다섯 장 뽑습니다. 족보에 따라 영웅 1~4명을 얻고 등급은 각자 정해집니다. 전략 시간에는 적이 움직이지 않습니다.</p>
      <p><strong>② 적이 오는 길에 배치</strong><br>길 입구의 숫자는 몰려올 적의 수입니다. 영웅을 고른 뒤 원하는 곳을 누르거나 끌어 놓으세요. 영웅은 원 안에 들어온 적을 공격합니다. 수정과 다른 영웅 위에는 놓을 수 없습니다. 배치한 영웅은 다시 골라 이동하거나 대기석으로 보낼 수 있습니다.</p>
      <p><strong>③ 준비되면 웨이브 시작</strong><br>추천 배치는 전원을 재배치합니다. 직접 수정할 수 있습니다. 전투가 시작되면 배치와 소환은 다음 전략 시간까지 잠깁니다.</p>
      <p><strong>④ 수정 지키기</strong><br>적을 누르면 사거리 안의 영웅이 집중 공격합니다. 포격이 준비돼 있으면 즉시 발사합니다. ${G.COOLDOWN}초 뒤 적이나 지원 포격 버튼을 다시 누르세요. 다섯 웨이브 동안 수정을 지키고 대악마를 처치하세요.</p>
      <p class="fine">♠ 강타　♥ 폭발　♦ 관통　♣ 둔화<br>Space 회전 · ← → 조준 · F 포격 · P 일시정지</p></div>
      ${tools(action('odds','소환 확률'),action('book','도감'),action('back','확인',true))}
      <div class="credits"><a href="assets/CREDITS.md" target="_blank" rel="noopener">에셋 출처</a> · <a href="siege.html" target="_blank" rel="noopener">이전 수성전</a></div>`,back);
  }
  function odds(back=resume){
    const table=(head,key)=>`<table class="odds"><thead><tr><th>족보</th>${head.map((t,i)=>
      `<th style="color:${key==='tier'?tints[i]:'var(--gold)'}">${t}</th>`).join('')}</tr></thead><tbody>
      ${G.ODDS.map((row,i)=>`<tr><td>${grades[i]}</td>${row[key].map(p=>'<td>'+p+'</td>').join('')}</tr>`).join('')}</tbody></table>`;
    dialog('족보별 소환 확률',`<p>① 인원 추첨 (%)</p>${table(['1명','2명','3명','4명'],'count')}
      <p>② 한 명마다 독립적으로 등급 추첨 (%)</p>${table(G.TIERS,'tier')}
      <p class="fine">족보에 쓰인 카드 중 무작위로 문양을 고릅니다. 하이카드는 다섯 장 모두 후보입니다. 후보가 소진되면 다시 섞습니다. 회전 속도와 터치 시점은 추첨에 영향을 주지 않습니다.</p>
      ${tools(action('back','확인',true))}`,back);
  }
  function catalog(back=resume){
    let out='<span></span>'+acts.map((a,i)=>`<span style="color:${colors[i]}">${suits[i]}︎ ${a}</span>`).join('');
    G.TIERS.forEach((t,j)=>{
      out+=`<span style="color:${tints[j]}">${t}</span>`;
      keys.forEach((list,i)=>{
        const seen=book.has(list[j]);
        out+=`<div class="tile ${seen?'':'lock'}" style="--tier:${tints[j]}">${sprite(i,j)}${seen?names[i][j]:'???'}</div>`;
      });
    });
    dialog('영웅 도감',`<p>${book.size} / 20　·　${sessionOnly?'이번 접속에서만 기록됩니다':'이 브라우저에서 만난 영웅'}</p>
      <div class="catalog">${out}</div>${tools(action('back','닫기',true))}`,back);
  }
  function formation(i){
    const list=s.army.filter(u=>u.suit===i);
    dialog(suits[i]+'︎ '+acts[i]+' · '+list.length+'명',`<div class="row">${list.map(u=>token(u)).join('')}</div>
      <p>${roles[i]}<br>사거리 ${G.range(list[0])} · 공격력 보너스 +${Math.round((s.bonus[i]-1)*100)}%</p>${tools(action('back','전투 계속',true))}`);
  }
  function reset(){
    dialog('처음부터 다시 할까요?','<p>이번 판의 부대와 덱은 초기화됩니다.<br>발견한 영웅은 도감에 남습니다.</p>'+
      tools(action('resume','계속하기'),action('new','처음부터',true)));
  }
  // Compression removes complete low ranks. Count distinct-rank hands, then
  // exclude straights (including A2345 only in the full deck) and flushes.
  function pairOrBetter(size){
    const five=n=>n*(n-1)*(n-2)*(n-3)*(n-4)/120;
    const ranks=size/4, runs=ranks-4+(ranks===13?1:0);
    const high=(five(ranks)-runs)*(4**5-4);
    return Math.round(100*(1-high/five(size)))+'%';
  }
  function reward(){
    const buttons=s.choices.map(c=>{
      const art=c.id==='repair'?'assets/grove/crystal.png':c.id==='compress'?'assets/quest/idle/back.png':'assets/grove/mana.png';
      const improvement=c.id==='compress'?`<br>원페어 이상<br>${pairOrBetter(s.deck.length)} → ${pairOrBetter(s.deck.length-8)}`:'';
      return `<button class="choice"  data-choice="${c.id}">${c.id==='boost'?sprite(c.suit,2):'<img src="'+art+'" alt="">'}
        <span style="color:${colors[c.suit]||'var(--gold)'}">${c.title}</span><small>${c.desc}${improvement}</small></button>`;
    }).join('');
    dialog(s.wave+'웨이브 방어 성공',`<p>수정 ${s.hp} / ${s.maxHp}　·　영웅 ${s.army.length}명<br>남은 웨이브에 적용할 보상을 고르세요.</p>
      <div class="buttons">${buttons}</div>`,null,'WAVE CLEAR');
  }
  function report(){
    const won=s.phase==='won';
    dialog(won?'수정을 지켰습니다!':'수정이 깨졌습니다',
      `<p>${won?'대악마와 마지막 적을 모두 처치했습니다.':s.wave+'웨이브에서 적 '+(s.total-s.kills)+'마리를 막지 못했습니다.'}</p>
      <div class="numbers"><span>${stats.rolls}회 회전</span><span>${stats.kills}마리 처치</span><span>${s.army.length}명 소환</span></div>
      <p>최고 족보　<strong>${grades[stats.highest]}</strong><br>새로 만난 영웅 ${stats.added}명 · 도감 ${book.size}/20</p>
      ${tools(action('book','도감'),action('new','다시 도전',true))}`,null,won?'VICTORY':'DEFEAT');
  }
  modal.addEventListener('cancel',e=>{e.preventDefault();next?.();});
  modal.addEventListener('click',e=>{
    const b=e.target.closest('button');
    if(!b)return;
    sound.play('pick');
    if(b.dataset.choice && G.choose(s,b.dataset.choice)){
      resume();
      prepare();
      return;
    }
    const prev=next, content=modal.innerHTML, scroll=modal.scrollTop;
    const back=()=>{
      modal.innerHTML=content;
      next=prev;
      modal.scrollTop=scroll;
      modal.querySelector('button.primary,button')?.focus({preventScroll:true});
    };
    switch(b.dataset.action){
      case 'back':prev?.();break;
      case 'reset':reset();break;
      case 'launch':launch();break;
      case 'new':resume();start();break;
      case 'resume':resume();break;
      case 'odds':odds(back);break;
      case 'book':catalog(back);break;
      case 'help':help(back);break;
    }
  });
  function toggleSound(){
    $('sound').querySelector('img').src='assets/ui/'+(audible?'audioOn':'audioOff')+'.png';
    $('sound').setAttribute('aria-pressed',String(audible));
  }
  $('sound').onclick=()=>{
    audible=!audible;
    sound.enable(audible);
    sound.play('pick');
    store('sound',audible);
    toggleSound();
  };
  $('help').onclick=()=>help();
  $('collection').onclick=()=>catalog();
  $('pause').onclick=pause;
  $('reset').onclick=reset;
  $('odds').onclick=$('legend').onclick=()=>odds();
  $('legend').innerHTML=G.TIERS.map((t,i)=>`<span style="--tier:${tints[i]}">${t}</span>`).join('');
  let press=null;
  rotor.addEventListener('pointerdown',e=>{
    if(e.button!==0||spin.disabled||press!==null)return;
    press=e.pointerId;
    rotor.setPointerCapture(press);
  });
  rotor.addEventListener('pointerup',e=>{
    if(press!==e.pointerId)return;
    press=null;
    play();
  });
  rotor.addEventListener('pointercancel',()=>press=null);
  spin.onclick=e=>{if(!e.detail)play();};
  $('field').addEventListener('pointerdown',e=>{
    if(e.button!==0||modal.open||s.phase!=='battle')return;
    const id=stage.target(e.clientX,e.clientY);
    if(id!=null)G.strike(s,id);
  });
  document.addEventListener('keydown',e=>{
    if(e.altKey||e.metaKey||e.ctrlKey||e.repeat)return;
    if(e.code==='KeyP' && modal.open && $('dialogTitle').textContent==='일시정지'){
      resume();return;
    }
    if(modal.open||closing)return;
    if(e.key==='Escape'&&selected!=null){selected=null;refresh();return;}
    if(e.code==='KeyP'||e.key==='Escape'){pause();return;}
    if(e.code==='Space' && (e.target===document.body||e.target===spin)){
      e.preventDefault();play();return;
    }
    if(s.phase!=='battle'||!s.enemies.length)return;
    const ids=s.enemies.slice().sort((a,b)=>a.x-b.x).map(e=>e.id);
    if(e.code==='KeyF')fire();
    else if(['ArrowLeft','ArrowRight'].includes(e.key)){
      e.preventDefault();
      const right=e.key==='ArrowRight';
      const index=ids.indexOf(s.focus);
      s.focus=ids[index<0?(right?0:ids.length-1):(index+ids.length+(right?1:-1))%ids.length];
    }
  });
  document.addEventListener('visibilitychange',()=>{
    if(document.hidden&&s.phase==='battle'&&!modal.open)pause();
    last=performance.now();
  });
  function process(events){
    const fired=new Set();
    for(const ev of events){
      if(ev.type==='summon')summon(ev.units);
      if(ev.type==='hit'){
        if(s.time-lastHit>.11){
          sound.play(ev.suit<0?'cast':'hit',ev.suit);
          lastHit=s.time;
        }
        if(!reduce.matches && ev.unitId>0 && !fired.has(ev.unitId)){
          fired.add(ev.unitId);
          const unit=$('posts').querySelector('[data-unit="'+ev.unitId+'"] .hero');
          const hero=s.army[ev.unitId-1], target=G.point(ev);
          const dx=target.x-hero.x,dy=target.y-hero.y;
          const step=6/Math.max(1,Math.hypot(dx,dy));
          if(unit){
            unit.style.setProperty('--facing',dx<0?-1:1);
            unit.animate([{translate:dx*step+'px '+dy*step+'px'},{translate:'0px 0px'}],{duration:175});
          }
        }
      }
      if(ev.type==='hurt'){
        sound.play('hurt');
        if(!reduce.matches)$('altar').animate([{filter:'brightness(3)'},{filter:'none'}],{duration:330});
      }
    }
  }
  function frame(now){
    const dt=Math.max(0,Math.min(.2,(now-last)/1000));
    last=now;
    if(!modal.open&&!document.hidden){
      G.step(s,dt);
      if(deal)reveal();
      const events=s.events.splice(0);
      process(events);
      stage.render(s,events,dt);
      if(!planning())hud();
      if(!closing&&!planning()&&s.phase!=='battle'){
        stats.kills+=s.kills;
        sound.play(s.phase==='choice'?'clear':s.phase==='won'?'win':'lose');
        closing=.8;
      }
      if(closing && (closing-=dt)<=0){
        if(s.phase==='choice')reward();
        else report();
      }
    }
    requestAnimationFrame(frame);
  }
  // Cache face art so a slow first request cannot conceal a card during a deal.
  for(let id=0;id<52;id++){
    const image=new Image();
    image.fetchPriority='low';
    image.src=faceFile(id);
  }
  prepareOutlines();
  resize();
  toggleSound();
  start();
  requestAnimationFrame(frame);
})();
