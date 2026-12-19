(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const stage = window.QuestStage, Q = window.Quest, sound = window.QuestSound;
  const modal = $('modal'), spin = $('spin'), rotor=$('rotor');
  const ranks = [...'23456789TJQKA'].map(x=>x==='T'?'10':x);
  const suits = ['♠','♥','♦','♣'], ids = ['ren','ru','jin','miru'];
  const packs = ['spades','hearts','diamonds','clubs'];
  const heroes = ['렌','루','진','미루'], skills = ['달빛 가르기','두 번째 날갯짓'];
  const acts = ['집중 공격','전체 공격','주문 차단','밀어내기'];
  const detail = ['겨냥한 적 하나를 베어 추가 피해 2를 줍니다.','불새가 적 전체에 추가 피해 1을 줍니다.',
    '시전 중인 적을 우선해 피해 1을 주고 이번 주문을 끊습니다.','가장 가까운 줄에 피해 1을 주고 작은 적들을 한 칸 밀어냅니다.'];
  const colors = ['#9ecfff','#ff8298','#ffcb73','#7ce5bf'];
  const scenes = ['노을 고개','속삭임의 숲','무너진 성벽','그림자 숲','흑룡의 성채'];
  const hints = [
    '같은 숫자가 나오면 두 영웅이 함께 공격합니다.',
    '사제를 눌러 먼저 노리세요. 주문이 결계 2칸을 깎습니다.',
    '거인이 다가옵니다. 합동기로 갑옷을 부수세요.',
    '주문을 외우는 사제와 돌진하는 새 중 먼저 칠 적을 고르세요.',
    '흑룡의 주문은 결계에 큰 피해를 줍니다.'
  ];
  const label = id => ranks[id%13]+suits[id%4];
  const faceFile = id => 'assets/cards/card_'+packs[id%4]+'_'+(id%13<8?'0':'')+ranks[id%13]+'.png';
  const delay = n => new Promise(resolve => setTimeout(resolve, n));
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  const load = key => {try{return localStorage.getItem('rp07.'+key)==='1';}catch{return false;}};
  const save = (key,v) => {try{localStorage.setItem('rp07.'+key,v?'1':'0');}catch{}};
  let quick=load('quick'), audible=load('sound'), veteran=load('cleared');
  let s, busy=false, selected=null, stats, hand=[], angle=0, closeable=true, pending=null;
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
    stage.layout();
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
    const step=2*Math.PI/52;
    const layers=[[432,'#0e0d22'],[424,'#8b6144'],[418,'#ffde91'],[412,'#593947'],[406,'#12132b'],[300,'#262344']];
    let out=layers.map(([d,c])=>`<circle cx="216" cy="216" r="${d/2}" fill="${c}"/>`).join('');
    for(let i=0;i<52;i++){
      const a=step*i, left=a-.47*step, right=a+.47*step;
      const path=`M${point(149,left)}L${point(200,left)}A200 200 0 0 1 ${point(200,right)}L${point(149,right)}A149 149 0 0 0 ${point(149,left)}Z`;
      const r=ranks[i%13],j=i%4, [x,y]=point(185,a), [u,v]=point(162,a);
      out+=`<g data-card="${i}" style="--hue:${colors[j]}">
        <path fill="${['#243960','#522a4b','#543942','#1b4549'][j]}" d="${path}"/>
        <text x="${x}" y="${y}" font-size="${r==='10'?12:15}">${r}</text>
        <text x="${u}" y="${v}" class="suit">${suits[j]}︎</text></g>`;
    }
    $('wheel').innerHTML=out+'<circle cx="216" cy="216" r="146.5" fill="#191632" stroke="#b89969" stroke-width="3"/>';
  }
  const pockets = [];
  function rotate(degrees){
    const wheel=$('wheel');
    wheel.style.transform='rotate('+degrees+'deg)';
    // Face the ranks toward the player when the wheel settles.
    for (const el of wheel.querySelectorAll('text')) {
      el.setAttribute('transform','rotate('+(-degrees)+' '+el.getAttribute('x')+' '+el.getAttribute('y')+')');
    }
  }
  async function turn(id,ms,extra){
    const end=360-id*360/52;
    const diff=(end-angle+360)%360;
    const old=angle;
    const dest=old+diff+360*(extra?1:0);
    const before=$('wheel').querySelector('.landing');
    if(before) {before.classList.remove('landing');before.classList.add('used');}
    if(!reduce.matches){
      const anim=$('wheel').animate([{transform:'rotate('+old+'deg)'},{transform:'rotate('+dest+'deg)'}],{
        duration:ms,easing:'cubic-bezier(.22,.62,.23,1)'
      });
      await Promise.race([anim.finished.catch(()=>{}),delay(ms+90)]);
      anim.cancel();
    } else await delay(ms);
    angle=end%360;
    rotate(angle);
    pockets[id].classList.add('landing');
  }
  function clearSlots(){
    $('cards').innerHTML=Array.from({length:5},()=>'<div class="card down"><span class="seal"><i>✦</i><i>✦</i></span></div>').join('');
    hand=Array.from($('cards').children);
    for (const p of pockets)p.classList.remove('used','landing');
    $('grade').textContent='운명의 다섯 장';
    if(s.held!==null)face(0,s.held,true);
  }
  function face(index,id,pinned=false) {
    const box=hand[index];
    box.className='card'+(pinned?' pinned':'');
    box.innerHTML=`<div class="face"><img alt="${label(id)}" src="${faceFile(id)}"></div>`;
  }
  function match(indices){
    hand.forEach((el,i)=>el.classList.toggle('match',indices.includes(i)));
  }
  function party(){
    $('party').innerHTML=ids.map((id,i)=>{
      const learned=id===s.skill;
      return `<button class="heroInfo${learned?' learned':''}" data-hero="${i}" style="--hue:${colors[i]}" title="${detail[i]}">
        <img src="assets/quest/idle/${id}.png" alt="">
        <span><b>${suits[i]}︎</b>${heroes[i]}<small>${learned?'기술 Lv.'+s.level:acts[i]}</small></span></button>`;
    }).join('');
  }
  function light(i) {
    for (const b of $('party').children)b.classList.toggle('active',Number(b.dataset.hero)===i);
  }
  function status(msg,allow=true){
    $('story').textContent=msg;
    if(allow && s.pin && s.hand.length && !busy && ['ready','clear'].includes(s.phase)){
      const b=document.createElement('button');
      b.textContent='별핀 사용';b.onclick=pinDialog;$('story').appendChild(b);
    }
  }
  function aim(id) {
    if(busy || s.phase!=='ready')return;
    const e=s.enemies.find(e=>e.id===id);
    if(!e?.hp)return;
    selected=id;stage.select(id);
    sound.play('pick');
    status(e.name+' 겨냥 · '+(e.casts?'이번 주문':e.dist+'회 뒤 '+(e.kind==='dragon'?'주문':'돌파'))+' 피해 '+e.damage);
  }
  function prepare(){
    selected=Q.target(s);
    $('wave').textContent='WAVE 0'+s.wave+' / 05';
    $('whereName').textContent=scenes[s.wave-1];
    stage.build(s,aim);
    stage.select(selected);
    setSpin('돌리기','52 CARDS');
    clearSlots();
    party();
    status(s.held!==null ? label(s.held)+' 한 장을 가져왔습니다.' : s.pin && s.wave===1 ? '별핀 획득! 한 번 돌린 뒤 한 장을 가져갈 수 있습니다.' : hints[s.wave-1]);
  }
  function newRun(){
    s=Q.newRun(veteran);
    stats={spins:0,combos:0,best:'하이카드',grade:0};
    angle=0;rotate(0);
    prepare();
  }
  function locked(value){
    busy=value;
    rotor.classList.toggle('busy',busy);
    spin.disabled=busy;
    stage.select(selected,busy);
    for (const el of document.querySelectorAll('#help,#reset,.heroInfo'))el.disabled=busy;
  }

  async function play(){
    if(busy || modal.open)return;
    if(s.phase==='clear')return reward();
    if(s.phase!=='ready')return report();
    if(audible)sound.enable(true);
    const held=s.held;
    locked(true);
    clearSlots();
    const result=Q.spin(s,selected);
    const {events,cards,grade,name,indices}=result;
    stats.spins++;
    if(grade>0)stats.combos++;
    if(grade>stats.grade){stats.grade=grade;stats.best=name;}
    const speed=quick ? .42 : 1;
    for(const id of cards) new Image().src=faceFile(id);
    const hits=events.filter(e=>e.type==='base');
    const totalDamage=events.reduce((n,e)=>n+(e.hits||[]).reduce((t,h)=>t+h.dmg,0),0);
    const lost=events.filter(e=>e.type==='enemy').reduce((n,e)=>n+e.dmg,0);
    setSpin('회전 중','0 / 5');
    status('카드가 나올 때마다 영웅이 공격합니다.',false);
    sound.play('spin');
    for (let i=0;i<5;i++) {
      const id=cards[i],event=hits[i], already=i===0&&held!==null;
      const maybe=i===4 && (Q.evaluate(cards.slice(0,4)).grade>=2 ||
          cards.slice(0,4).every(c=>c%4===cards[0]%4));
      const interval=(already?105:i===0?535:maybe?535:i===4?375:285)*speed;
      if(!already)sound.play('tick');
      await turn(id,interval,i===0&&!already);
      face(i,id,already);
      const partial=Q.evaluate(cards.slice(0,i+1));
      match(partial.indices);
      light(event.suit);
      $('grade').textContent=partial.grade || i===4 ? partial.name : '운명의 다섯 장';
      setSpin(label(id),(i+1)+' / 5');
      stage.select(event.hits[0]?.id ?? null,true);
      stage.strike(event,Math.max(145,interval));
      sound.play('card',i);
      await delay(79*speed);
      stage.hit(event,260*speed);
      if(event.hits.length)sound.play('hit',event.suit);
    }
    await delay(170*speed);
    const combos=events.filter(e=>e.type==='combo');
    const duo=grade===1 ? indices.map(i=>cards[i]%4).sort().join('') : '';
    const technique=({'01':'불꽃 참격','02':'낙월창','03':'칼바람','12':'불새 강하','13':'화염 돌풍','23':'폭풍창'})[duo];
    if (grade) {
      sound.play('combo',grade);
      stage.say(name+'!',Math.max(590,1000*speed));
      if(!combos.length || grade>=3)stage.finish(grade);
      // Even if a fight ended on a basic hit, show the matched pair's poses.
      if(!combos.length) {
        for(const i of indices)stage.strike({type:'combo',suit:cards[i]%4},390*speed);
        await delay(380*speed);
      }
    }
    let previous='',skillFired=false;
    for(const event of events.slice(5)){
      const {type,suit}=event;
      const ms=(type==='combo'?390:530)*speed;
      if(type==='enemy'){
        light(-1);
        stage.select(null,true);
        status('적의 반격!',false);
      } else {
        const effect=type==='skill' ? skills[suit] : technique || acts[suit];
        if(type==='skill'){
          skillFired=true;
          stage.say(previous==='skill'?'연속 공격!':effect,660);
          sound.play('cast',suit);
        }
        status(heroes[suit]+' · '+(type==='skill'?effect:acts[suit]),false);
        $('grade').textContent=name+'  ·  '+effect;
        match(event.indices);
        light(suit);
        stage.select(event.hits[0]?.id ?? null,true);
      }
      stage.strike(event,Math.max(150,ms));
      await delay(ms*.38);
      stage.hit(event,ms,grade);
      sound.play(type==='enemy'?'hurt':'hit',suit);
      await delay(ms*.62);
      previous=type;
    }
    match(indices);
    $('grade').textContent=name+(skillFired?' · '+skills[ids.indexOf(s.skill)]:technique?' · '+technique:'');
    light(-1);
    await delay(Math.max(155,240*speed));
    stage.resolve(s);
    selected=Q.target(s);
    locked(false);
    const summary='피해 '+totalDamage+(lost?' · 결계 −'+lost:' · 결계 방어');
    if(s.phase==='ready') {
      setSpin('돌리기','52 CARDS');
      status(s.enemies.some(e=>e.hp&&e.casts)?'주문이 임박했습니다. 적을 눌러 조준하세요.':summary+(lost?'':' 성공'));
    } else if(s.phase==='clear') {
      sound.play('clear');
      setSpin('다음으로','WAVE CLEAR',true);
      status('웨이브 돌파!  '+summary);
      if(s.wave===1) reward();
    } else {
      setSpin('결과 보기','RESULT',true);
      sound.play(s.phase==='won'?'win':'lose');
      if(s.phase==='won'){veteran=true;save('cleared',true);}
      status(summary);
      report();
    }
  }
  function action(text,key,primary=false){
    return `<button data-act="${key}"${primary?' class="primary"':''}>${text}</button>`;
  }
  function dialog(kicker,title,body,options={},closable=true){
    closeable=closable;
    pending=options;
    modal.innerHTML=`${closable?'<button class="x" data-act="close" aria-label="닫기">×</button>':''}
      <div class="eyebrow">${kicker}</div><h2 id="dialogTitle">${title}</h2>${body}`;
    if(!modal.open)modal.showModal();
    modal.scrollTop=0;
  }
  modal.addEventListener('cancel',event=>{ if(!closeable)event.preventDefault(); });
  modal.addEventListener('click',event=>{
    const el=event.target.closest('[data-act]');
    if(!el)return;
    const handler=pending?.[el.dataset.act];
    modal.close();
    sound.play('pick');
    if(handler)handler();
  });
  function reward(){
    if(s.wave===1){
      const choose=(key)=>{if(Q.next(s,key))prepare();};
      const choices=[1,0].map(i=>`<button data-act="${ids[i]}" class="choice" style="--hue:${colors[i]}">
        <img src="assets/quest/idle/${ids[i]}.png" alt="${heroes[i]}">
        <span>${suits[i]}︎ ${suits[i]}︎　${skills[i]}</span>
        <small>${i?'하트 두 장 이상이면<br>적 전체에 추가 피해 1':'스페이드 두 장 이상이면<br>겨냥한 적에게 추가 피해 3'}</small></button>`);
      dialog('WAVE 01　CLEAR','누구의 기술을 키울까요?',
        '<p>다음 전투　·　해골 사제와 비룡</p><div class="buttons">'+choices.join('')+'</div>',
        {ru:()=>choose('ru'),ren:()=>choose('ren')});
      return;
    }
    if(Q.next(s)) {
      prepare();
      if(s.wave===4) {
        stage.power(s.skill==='ru'?1:0);
        stage.say('기술 강화!',1100);
        status(s.skill==='ru'?'적을 처치한 회전에는 불새가 두 번 공격합니다.':'달빛 가르기로 적을 쓰러뜨리면 한 번 더 벱니다.');
      }
    }
  }
  function pinDialog(){
    const actions={};
    const options=s.hand.map((id,i)=>{
      actions[i]=()=>{
        if(Q.hold(s,i)) {
          hand[i].classList.add('pinned');
          status('다음 회전 첫 카드는 '+label(id)+'입니다. 별핀을 사용했습니다.');
        }
      };
      return `<button data-act="${i}"><img src="${faceFile(id)}" alt="${label(id)}">${label(id)}</button>`;
    });
    dialog('ITEM','별핀으로 한 장 가져가기','<p>고른 카드가 다음 회전에만 첫 카드로 나옵니다.<br>별핀은 이번 원정에 한 번만 쓸 수 있습니다.</p><div class="pinSelect">'+options.join('')+'</div>',actions);
  }
  function report(){
    const win=s.phase==='won';
    dialog(win?'VICTORY':'GAME OVER',win?'흑룡을 물리쳤습니다!':'결계가 깨졌습니다',
      `<p>${win?'다음 원정부터 가끔 별핀을 얻습니다.':'웨이브 '+s.wave+' · '+scenes[s.wave-1]+'<br>큰 피해를 주는 적을 먼저 눌러 노려보세요.'}</p>
      <div class="numbers"><span>${stats.spins}회 회전</span><span>합동기 ${stats.combos}회</span><span>최고 ${stats.best}</span></div>
      <div class="buttons">${action('한 번 더','again',true)}</div>`,{again:newRun});
  }
  function help(){
    dialog('HOW TO PLAY','별빛 원정',`<div class="instructions">
      <p><strong>1. 한 번 돌리면 다섯 번 공격</strong><br>돌리기를 누르거나 바퀴를 쓸어 보세요. 매번 52장에서 서로 다른 다섯 장이 무작위로 나옵니다. 속도나 타이밍은 확률에 영향을 주지 않습니다.</p>
      <p><strong>2. 적을 눌러 먼저 겨냥</strong><br>노란 화살표가 가리키는 적부터 한 장에 1씩 공격합니다. 쓰러지면 다음 적을 칩니다. 적을 눌러 돌파까지 남은 회전과 피해를 확인하세요. 결계 다섯 칸이 모두 깨지기 전에 흑룡을 처치하세요.</p>
      <p><strong>3. 숫자가 맞으면 합동기</strong><br>원페어는 두 영웅이, 트리플은 셋이 한 번 더 공격합니다. 스트레이트와 플러시는 다섯 번 이어집니다. 아래 파티에서 영웅을 누르면 기술을 볼 수 있어요.</p>
      <p><strong>4. 원정마다 다른 기술</strong><br>첫 전투를 이기면 기술 하나를 고르고 세 번째 승리에 강화합니다. 완주한 뒤부터 새 원정마다 25% 확률로 다음 한 회전에 쓸 별핀을 얻습니다.</p>
      <p>Space 돌리기　← → 목표 변경　Esc 닫기</p>
      </div><div class="credits"><a href="assets/CREDITS.md" target="_blank" rel="noopener">제작진과 에셋</a> · <a href="expedition.html">이전 원정대</a> · <a href="classic.html">클래식</a></div>
      <div class="buttons">${action('돌아가기','close',true)}</div>`);
  }
  $('party').onclick=e=>{
    const b=e.target.closest('button');if(!b||busy)return;
    const i=Number(b.dataset.hero);
    const learned=s.skill===ids[i] ? `<p><strong>${skills[i]} Lv.${s.level}</strong><br>${i?'하트 두 장이면 모든 적에게 추가 피해 1':'스페이드 두 장이면 한 명에게 추가 피해 3'}${s.level===2?(i?'<br>해당 회전에 적을 처치했다면 한 번 더 발동':'<br>이 기술로 처치하면 다음 적에게 추가 피해 2'):''}</p>`:'';
    dialog('PARTY',suits[i]+'︎ '+['마검사','소환사','용기사','바람술사'][i]+' '+heroes[i],
      `<img style="margin:0 auto 16px" width="130" height="114" src="assets/quest/idle/${ids[i]}.png" alt="">
      <p><strong>합동기 · ${acts[i]}</strong><br>${detail[i]}</p>${learned}<div class="buttons">${action('확인','close',true)}</div>`);
  };
  function toggles(){
    $('sound').setAttribute('aria-pressed',String(audible));
    $('sound').querySelector('img').src='assets/ui/'+(audible?'audioOn':'audioOff')+'.png';
    $('sound').title=audible?'소리 끄기':'소리 켜기';
    $('fast').setAttribute('aria-pressed',String(quick));
    $('fast').title=quick?'기본 속도':'빠르게';
  }
  $('sound').onclick=()=>{
    audible=!audible;
    sound.enable(audible);
    save('sound',audible);
    toggles();
    if(audible)sound.play('pick');
  };
  $('fast').onclick=()=>{
    quick=!quick;
    save('quick',quick);
    toggles();
    stage.say(quick?'빠르게':'기본 속도',520);
  };
  $('help').onclick=help;
  $('reset').onclick=()=>dialog('RESTART','처음부터 시작할까요?',
    '<p>지금 원정의 패와 기술은 사라집니다.</p><div class="buttons">'+
    action('계속하기','close')+action('새 원정','again',true)+'</div>',{again:newRun});
  let press=null;
  rotor.addEventListener('pointerdown',e=>{
    if(busy || e.button!==0 || !e.isPrimary)return;
    press={id:e.pointerId};
    rotor.setPointerCapture(e.pointerId);
  });
  rotor.addEventListener('pointerup',e=>{
    if(!press||press.id!==e.pointerId)return;
    press=null;
    play();
  });
  rotor.addEventListener('pointercancel',()=>press=null);
  spin.onclick=e=>{if(e.detail===0)play();};
  document.addEventListener('keydown',e=>{
    if(modal.open || e.altKey || e.metaKey || e.ctrlKey)return;
    if(e.code==='Space' && (e.target===document.body || e.target===spin || e.target.closest('.actor'))){
      e.preventDefault();
      if(!e.repeat)play();
    }else if(!busy && s.phase==='ready' && ['ArrowLeft','ArrowRight'].includes(e.key)){
      e.preventDefault();
      const candidates=s.enemies.filter(e=>e.hp).map(e=>e.id);
      aim(candidates[(candidates.indexOf(selected)+(e.key==='ArrowLeft'?-1:1)+candidates.length)%candidates.length]);
    }
  });
  resize();drawWheel();pockets.push(...$('wheel').querySelectorAll('[data-card]'));toggles();newRun();
})();
