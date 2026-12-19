(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const stage = window.SiegeStage, G = window.Siege, sound = window.QuestSound;
  const {keys,names,colors:tints} = window.SiegeArt;
  const modal = $('modal'), spin = $('spin'), rotor=$('rotor');
  const ranks = [...'23456789TJQKA'].map(x=>x==='T'?'10':x);
  const suits = ['♠','♥','♦','♣'], packs = ['spades','hearts','diamonds','clubs'];
  const acts = ['강타','폭발','관통','둔화'];
  const roles = ['한 적에게 강한 피해를 줍니다.','모여 있는 적에게 폭발 피해를 줍니다.',
    '여러 적을 꿰뚫습니다.','적의 이동 속도를 낮춥니다.'];
  const colors = ['#9ecfff','#ff8298','#ffcb73','#7ce5bf'];
  const grades = ['하이카드','원페어','투페어','트리플','스트레이트','플러시','풀하우스','포카드','스트레이트 플러시'];
  const idle = id => 'assets/quest/idle/'+id+'.png';
  const waves = ['5웨이브까지 성벽을 지키고 흑룡을 쓰러뜨리세요.',
    '사제가 성에 닿기 전에 포격하세요.','거인이 접근합니다. 성 앞에서 소환하면 적이 밀려납니다.',
    '적이 모이면 마지막 소환으로 밀어내세요.','흑룡과 남은 적을 모두 쓰러뜨리세요.'];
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
  let s, hand, deal, cooldown=0, angle=0, arrivals=0, next=null, closing=false;
  let stats, last=0, lastHit=-1, pushCount=0, pushUntil=0;
  const pockets = new Map();
  function resize(){
    const width=document.documentElement.clientWidth;
    const height=document.documentElement.clientHeight || window.innerHeight;
    const mobile=width<700 && height>width || width/height<.9;
    document.body.classList.toggle('compact',mobile);
    const w=mobile?390:1200, h=mobile?844:800;
    const zoom=mobile ? Math.min(width/w, height/770, 1.65) : Math.min(width/w, height/h, 1.55);
    const canvasHeight=mobile ? Math.max(770,Math.min(h,Math.floor(height/zoom))) : h;
    $('game').style.setProperty('--compactHeight',canvasHeight+'px');
    $('game').style.setProperty('--wheelScale',String((canvasHeight-488)/432));
    $('shell').style.width=(w*zoom)+'px';
    $('shell').style.height=(canvasHeight*zoom)+'px';
    $('game').style.transform='scale('+zoom+')';
    if(s) hud();
  }
  window.addEventListener('resize',()=>{
    resize();
    // On orientation changes mobile browsers may update the visual viewport a frame later.
    requestAnimationFrame(resize);
  });
  const setSpin = (big,small,alt=false) => {
    const a=spin.querySelector('span'), b=spin.querySelector('small');
    a.textContent=big; a.classList.toggle('next',alt);
    b.textContent=small;
    spin.setAttribute('aria-label',big);
  };
  function drawWheel(){
    const point=(r,a)=>[216+r*Math.sin(a),216-r*Math.cos(a)];
    const step=2*Math.PI/s.deck.length;
    const layers=[[432,'#0e0d22'],[424,'#8b6144'],[418,'#ffde91'],[412,'#593947'],[406,'#12132b'],[300,'#262344']];
    let out=layers.map(([d,c])=>`<circle cx="216" cy="216" r="${d/2}" fill="${c}"/>`).join('');
    for(const [index,i] of s.deck.entries()){
      const a=step*index, left=a-.47*step, right=a+.47*step;
      const path=`M${point(149,left)}L${point(200,left)}A200 200 0 0 1 ${point(200,right)}L${point(149,right)}A149 149 0 0 0 ${point(149,left)}Z`;
      const r=ranks[i%13],j=i%4, [x,y]=point(185,a), [u,v]=point(162,a);
      out+=`<g data-card="${i}" style="--hue:${colors[j]}">
        <path fill="${['#243960','#522a4b','#543942','#1b4549'][j]}" d="${path}"/>
        <text x="${x}" y="${y}" font-size="${r==='10'?12:15}">${r}</text>
        <text x="${u}" y="${v}" class="suit">${suits[j]}︎</text></g>`;
    }
    $('wheel').innerHTML=out+'<circle cx="216" cy="216" r="146.5" fill="#191632" stroke="#b89969" stroke-width="3"/>';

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
    $('cards').innerHTML=Array.from({length:5},()=>'<div class="card down"><span class="seal"><i>✦</i><i>✦</i></span></div>').join('');
    hand=Array.from($('cards').children);
    for (const p of pockets.values())p.classList.remove('used','landing');
    if(arrivals>0)arrivals=Math.min(arrivals,.36);
    else $('arrivals')?.remove();
  }
  function face(index,id) {
    const box=hand[index];
    box.className='card';
    box.innerHTML=`<div class="face"><img alt="${label(id)}" src="${faceFile(id)}"></div>`;
  }
  function match(indices){
    hand.forEach((el,i)=>el.classList.toggle('match',indices.includes(i)));
  }


  function party(){
    $('collection').textContent='도감 '+book.size+'/20';
    $('party').innerHTML=acts.map((a,i)=>{
      const units=s.army.filter(u=>u.suit===i);
      const best=units.length?Math.max(...units.map(u=>u.tier)):2;
      const bonus=Math.round((s.bonus[i]-1)*100);
      return `<button class="heroInfo ${units.length?'':'empty'}" data-hero="${i}" style="--hue:${colors[i]}" title="${roles[i]}">
        <img src="${idle(keys[i][best])}" alt=""><span><b>${suits[i]}︎</b>${units.length}명<small>${a}${bonus?'<em>+'+bonus+'%</em>':''}</small></span>
      </button>`;
    }).join('');
  }
  function prompt(){
    const dry=s.mana<=0 && !s.pending;
    spin.disabled=(s.phase!=='ready' && s.phase!=='battle') || !!s.pending
      || (dry && (s.cooldown>0 || !s.enemies.length));
    rotor.classList.toggle('busy',spin.disabled);
    spin.classList.toggle('dry',dry);
    if(s.pending)setSpin('추첨 중',s.deck.length+'장',true);
    else if(dry){
      const detail=s.cooldown>0?(Math.ceil(s.cooldown*10)/10).toFixed(1)+'초':!s.enemies.length?'다음 적 대기':s.focus==null?'선두 적 공격':'조준한 적 공격';
      if(spin.querySelector('small').textContent!==detail)setSpin('지원 포격',detail,true);
    }
    else setSpin('돌리기',s.deck.length===52?'마나 1 소모':s.deck.length+'장 · 마나 1');
  }
  function fire(){
    if(!s.enemies.length)return;
    const lead=s.enemies.reduce((a,b)=>a.x>=b.x?a:b);
    G.strike(s,s.focus??lead.id);
    hud();
  }
  function write(id,str){
    if($(id).textContent!==str)$(id).textContent=str;
  }
  function hud(){
    const compact=document.body.classList.contains('compact');
    write('wave',compact?s.wave+' / 5 웨이브':'WAVE  0'+s.wave+' / 05');
    write('whereName',s.kills+'/'+s.total+(compact?'':' 처치'));
    write('mana','마나   '+s.mana+' / '+s.budget);
    $('mana').classList.toggle('empty',!s.mana);
    write('life','성벽   '+Math.ceil(s.hp)+' / '+s.maxHp);
    $('wall').classList.toggle('critical',s.hp<=s.maxHp*.3);
    $('wall').querySelector('i').style.transform='scaleX('+s.hp/s.maxHp+')';
    if(!s.mana&&!s.pending)prompt();
    $('support').classList.toggle('ready',s.cooldown<=0);
    write('support',s.phase==='ready'?waves[s.wave-1]:
      pushUntil>s.time?'소환 충격파  ·  '+pushCount+'마리 밀어냄':
      s.mana && !s.pending && s.enemies.some(e=>e.x>=G.PUSH_LINE)?'지금 소환하면 성 앞의 적을 밀어냅니다':
      !s.enemies.length?'다음 적이 다가옵니다':
      !s.mana && !s.pending && !s.cooldown?'적을 누르거나 룰렛 중앙에서 포격하세요':
      s.cooldown>0?'적을 눌러 집중 공격   ·   포격까지 '+(Math.ceil(s.cooldown*10)/10).toFixed(1)+'초':
      '적을 눌러 지원 포격   ·   준비 완료');
  }
  function prepare(){
    deal=null;
    closing=false;
    arrivals=0;
    lastHit=-1;
    pushUntil=0;
    $('scene').className=['','forest','','forest','night boss'][s.wave-1];
    drawWheel();
    clearSlots();
    party();
    hud();
    prompt();
    $('grade').textContent=s.wave===1?'첫 용병 소환':s.wave+'웨이브  ·  '+s.budget+'회 소환';
    $('story').classList.remove('many');
    $('story').textContent=s.wave===1?'높은 족보일수록 더 많은 용병과 높은 등급을 노릴 수 있어요.':
      '덱 '+s.deck.length+'장   ·   용병 '+s.army.length+'명   ·   돌리면 전투 시작';
    last=performance.now();
  }
  function start(){
    s=G.newRun();
    stats={rolls:0,highest:0,added:0,kills:0};
    prepare();
  }
  function play(){
    if(modal.open||closing||spin.disabled)return;
    sound.enable(audible);
    if(!s.mana){fire();return;}
    const roll=G.roll(s);
    if(!roll)return;
    sound.play('spin');
    clearSlots();
    $('grade').textContent='다섯 장을 뽑는 중';
    if(s.budget===s.mana+1)$('story').textContent='같은 숫자가 모이면 여러 명을 소환할 확률이 올라요.';
    stats.rolls++;
    deal={roll,open:0,duration:s.summonIn};
    prompt();
    hud();
  }
  // Both the wheel and enemy movement run on the same pausable clock.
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
    stats.highest=Math.max(stats.highest,roll.grade);
    const best=Math.max(...units.map(u=>u.tier));
    sound.play(best>=3?'cast':'combo',Math.min(8,roll.grade+best+1));
    $('grade').textContent=roll.name+'  ·  '+units.length+'명 소환';
    const bonus=document.createElement('div');
    bonus.id='arrivals';
    bonus.className=best===4?'legend':best===3?'rare':'';
    $('story').classList.toggle('many',units.length>2);
    const labels=[];
    for(const [i,{suit:a,tier:t}] of units.entries()){
      const id=keys[a][t], name=names[a][t], fresh=!book.has(id);
      if(fresh){book.add(id);stats.added++;}
      bonus.insertAdjacentHTML('beforeend',`<div class="summoned" style="--tier:${tints[t]};animation-delay:${.05*i}s">
        <strong>${G.TIERS[t]}${fresh?' ✦':''}</strong><img src="${idle(id)}" alt=""><em>${suits[a]}︎ ${name}</em></div>`);
      labels.push(`<span style="color:${tints[t]}">${G.TIERS[t]} ${name}</span>`);
    }
    $('story').innerHTML=labels.join(' + ')+(units.length<=2?'　·　전투 합류':'');
    store('book',[...book]);
    $('handArea').appendChild(bonus);
    arrivals=best>=3?1.65:1.15;
    party();
    prompt();
    deal=null;
  }
  // Opening any panel pauses both the real-time battle and the current deal.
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
    dialog('일시정지',`<p>성벽 ${s.hp} / ${s.maxHp}　·　마나 ${s.mana} / ${s.budget}<br>
      덱 ${s.deck.length}장　·　용병 ${s.army.length}명</p>`+
      tools(action('help','게임 방법'),action('odds','소환 확률'),action('book','도감'),action('resume','계속하기',true)),
      resume,'WAVE 0'+s.wave+' / 05');
  }
  function help(back=resume){
    dialog('별빛 성을 지켜라',`<div class="guide">
      <p><strong>마나 1개로 다섯 장</strong><br>룰렛을 누르거나 쓸면 전투가 시작됩니다. 웨이브별 마나는 3 · 3 · 4 · 4 · 5개입니다. 남은 마나는 다음 웨이브로 넘어가지 않습니다.</p>
      <p><strong>족보로 소환</strong><br>현재 덱에서 서로 다른 다섯 장을 뽑고, 족보에 따라 1~4명을 소환합니다. 높은 족보일수록 인원과 등급이 유리합니다. 용병은 이번 판 끝까지 계속 싸웁니다. 합류하는 순간 성 앞의 적들을 밀어내니 마지막 한 번을 아껴 둘 수도 있습니다.</p>
      <p><strong>적을 눌러 포격</strong><br>룰렛이 돌아갈 때도 적이 전진합니다. 적을 누르면 부대가 그 적을 노립니다. 포격이 준비됐다면 피해 ${s.power}도 줍니다. 재사용 시간은 ${G.COOLDOWN}초입니다. 마나가 떨어지면 룰렛 중앙에서도 쏠 수 있습니다.</p>
      <p><strong>남은 적을 모두 처치</strong><br>체력 옆 <span style="color:#58ffdb">◀</span>은 밀어낼 수 있는 적, <span style="color:#ff6772">◀</span>은 성에 닿은 적입니다. 둘 다 밀어낼 수 있습니다. 성벽에 붙은 적은 계속 공격합니다. 웨이브마다 보상을 고르고 흑룡이 오는 5웨이브까지 버티세요.</p>
      <p class="fine">Space 회전 또는 포격 · ← → 조준 · F 포격 · P 일시정지<br>부대 아이콘을 누르면 문양별 역할을 확인할 수 있습니다.</p></div>
      ${tools(action('odds','소환 확률'),action('book','도감'),action('back','확인',true))}
      <div class="credits"><a href="assets/CREDITS.md" target="_blank" rel="noopener">에셋 출처</a> · <a href="starlight.html" target="_blank" rel="noopener">이전 원정</a></div>`,back);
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
        out+=`<div class="tile ${seen?'':'lock'}" style="--tier:${tints[j]}"><img src="${idle(list[j])}" alt="">${seen?names[i][j]:'???'}</div>`;
      });
    });
    dialog('용병 도감',`<p>${book.size} / 20　·　${sessionOnly?'이번 접속에서만 기록됩니다':'이 브라우저에서 만난 용병'}</p>
      <div class="catalog">${out}</div>${tools(action('back','닫기',true))}`,back);
  }
  function formation(a){
    const row=keys[a].map((k,t)=>{
      const n=s.army.filter(u=>u.suit===a&&u.tier===t).length;
      return `<div style="color:${tints[t]}"><img style="opacity:${n?1:.38}" src="${idle(k)}" alt=""><small>${G.TIERS[t]}</small>${n}명</div>`;
    }).join('');
    dialog(suits[a]+'︎ '+acts[a]+' 부대',`<p>${roles[a]}<br>부대 공격력 보너스 +${Math.round(100*(s.bonus[a]-1))}%</p>
      <div class="roster">${row}</div><p class="fine">같은 문양의 용병은 전부 공격력에 합산됩니다.<br>전장에는 가장 높은 등급의 용병이 대표로 나옵니다.</p>
      ${tools(action('odds','소환 확률'),action('back','확인',true))}`);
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
      const art=c.id==='boost'?idle(keys[c.suit][2]):c.id==='repair'?'assets/quest/scenes/fort.png':idle(c.id==='compress'?'back':'gem');
      const improvement=c.id==='compress'?`<br>원페어 이상<br>${pairOrBetter(s.deck.length)} → ${pairOrBetter(s.deck.length-8)}`:'';
      return `<button class="choice"  data-choice="${c.id}"><img src="${art}" alt="">
        <span style="color:${colors[c.suit]||'var(--gold)'}">${c.title}</span><small>${c.desc}${improvement}</small></button>`;
    }).join('');
    dialog(s.wave+'웨이브 방어 성공',`<p>성벽 ${s.hp} / ${s.maxHp}　·　용병 ${s.army.length}명<br>남은 웨이브에 적용할 보상을 고르세요.</p>
      <div class="buttons">${buttons}</div>`,null,'WAVE CLEAR');
  }
  function report(){
    const won=s.phase==='won';
    dialog(won?'별빛 성을 지켰습니다!':'성벽이 무너졌습니다',
      `<p>${won?'흑룡과 마지막 적을 모두 처치했습니다.':s.wave+'웨이브에서 적 '+(s.total-s.kills)+'명을 막지 못했습니다.'}</p>
      <div class="numbers"><span>${stats.rolls}회 회전</span><span>${stats.kills}마리 처치</span><span>${s.army.length}명 소환</span></div>
      <p>최고 족보　<strong>${grades[stats.highest]}</strong><br>새로 만난 용병 ${stats.added}명 · 도감 ${book.size}/20</p>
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
  $('reset').onclick=()=>dialog('처음부터 다시 할까요?',
    '<p>이번 판의 부대와 덱은 초기화됩니다.<br>발견한 용병은 도감에 남습니다.</p>'+
    tools(action('resume','계속하기'),action('new','처음부터',true)));
  $('party').addEventListener('click',e=>{
    const b=e.target.closest('[data-hero]');
    if(b)formation(Number(b.dataset.hero));
  });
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
    for(const ev of events){
      if(ev.type==='summon'){
        summon(ev.units);
        if(ev.pushed){pushCount=ev.pushed;pushUntil=s.time+1;}
      }
      if(ev.type==='hit' && s.time-lastHit>.11){
        sound.play(ev.suit<0?'cast':'hit',ev.suit);
        lastHit=s.time;
      }
      if(ev.type==='hurt'){
        sound.play('hurt');
        if(!reduce.matches)$('wall').animate([{filter:'brightness(3)'},{filter:'none'}],{duration:320});
      }
    }
  }
  function frame(now){
    const dt=Math.max(0,Math.min(.2,(now-last)/1000));
    last=now;
    if(!modal.open&&!document.hidden){
      if(arrivals>0 && (arrivals-=dt)<=0)$('arrivals')?.remove();
      G.step(s,dt);
      if(deal && s.phase!=='lost')reveal();
      const events=s.events.splice(0);
      process(events);
      stage.render(s,events,dt);
      if(s.phase!=='ready')hud();
      if(!closing && !['battle','ready'].includes(s.phase)){
        closing=true;
        stats.kills+=s.kills;
        prompt();
        sound.play(s.phase==='choice'?'clear':s.phase==='won'?'win':'lose');
        cooldown=.76;
      }
      if(closing && (cooldown-=dt)<=0){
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
  resize();
  toggleSound();
  start();
  requestAnimationFrame(frame);
})();
