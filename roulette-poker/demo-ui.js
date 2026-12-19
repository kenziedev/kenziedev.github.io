/* 원정대 · 표준 덱 UI. 승패와 보너스는 demo.js에 위임한다. */
(() => {
  'use strict';
  const $=id=>document.getElementById(id);
  const C=window.Core,B=window.Battle,D=window.Demo,W=window.Roulette,F=window.Field;
  const fmt=n=>n.toLocaleString('ko-KR'), signed=n=>(n>0?'+':'')+fmt(n);
  const card=p=>p.kind==='card'?C.RANKS[p.rank]+C.SUITS[p.suit].sym:p.kind==='joker'?'조커':'빈칸';
  const cardImage=p=>p.kind==='joker'?'joker_red':p.kind!=='card'?'empty':
    ['spades','hearts','diamonds','clubs'][p.suit]+'_'+C.RANKS[p.rank].replace(/^[2-9]$/, '0$&');
  const pic=(id,alt='')=>`<img src="assets/cards/card_${id}.png" alt="${alt}" draggable="false">`;
  const icon=file=>`<img class="ico" alt="" src="assets/ui/${file}.png">`;
  const btn=(act,text,cls='',attr='')=>`<button type="button" data-act="${act}" class="${cls}" ${attr}>${text}</button>`;
  const copy=obj=>JSON.parse(JSON.stringify(obj));
  const rankBet=(name,stake)=>({type:'rank',key:C.RANKS.indexOf(name),stake});
  const idOf=b=>b.type+'-'+b.key;
  const area=b=>b.type==='color'?(b.key==='black'?'검정':'빨강'):b.type==='suit'?C.SUITS[b.key].sym:C.RANKS[b.key];
  const pay=v=>v==null?'닫힘':'×'+Number(v.toFixed(2));
  const modeName={auto:'자동',single:'한 곳',split:'반반',custom:'직접'};
  let s=D.create(),mode='auto',stepwise=false,unit=5,fast=false,sound=false;
  let busy=false,editing=false,pick=null,sample=null,journal=[],lastSpin=null,prior=[],ctx;
  const active=()=>['bet','landed'].includes(s.phase);
  const canArrange=()=>!busy&&!sample&&!s.tableIndex&&!s.handIndex&&
    (s.phase==='result'||(s.phase==='bet'&&!s.closed.length));
  const budget=()=>Math.min(s.b.limit,s.g.chips);
  const total=()=>s.bets.reduce((n,b)=>n+b.stake,0);
  const rally=()=>B.rallyOf(s.bets,s.b.limit,s.b.P);
  const multi=()=>mode==='auto'&&!stepwise&&!sample;
  const timing=()=>matchMedia('(prefers-reduced-motion: reduce)').matches?180:fast?280:640;
  function tone(freq,length=.08,vol=.04,delay=0){
    if(!sound||!window.AudioContext)return;
    try{
      ctx ||= new AudioContext();
      const at=ctx.currentTime+delay,o=ctx.createOscillator(),a=ctx.createGain();
      o.type='sine';o.frequency.value=freq;a.gain.setValueAtTime(vol,at);
      a.gain.exponentialRampToValueAtTime(.0001,at+length);
      o.connect(a).connect(ctx.destination);o.start(at);o.stop(at+length);
    }catch{ sound=false; }
  }
  const flourish=()=>[392,494,587,784].forEach((f,i)=>tone(f,.25,.06,i*.08));
  function tools(){
    const tool=(act,img,title,titleText='',attr='')=>btn(act,icon(img)+titleText,'tool',`aria-label="${title}" title="${title}" ${attr}`);
    $('tools').innerHTML=tool('help','question','게임 방법','<span>게임 방법</span>',busy?'disabled':'')
      +tool('fast','fastForward',fast?'기본 속도로':'빠른 진행',fast?'2×':'','aria-pressed="'+fast+'"')
      +tool('audio',sound?'audioOn':'audioOff',sound?'효과음 끄기':'효과음 켜기','','aria-pressed="'+sound+'"')
      +tool('restart','return',sample?'연습 종료':'새 게임','',busy?'disabled':'');
  }
  function wheel(){
    const count=C.openIndices(s.wheel,active()?s.closed:[]).length;
    $('wheel').setAttribute('aria-label',s.tableIndex?'강화된 룰렛 · '+count+'칸 열림':'52장과 빈칸 하나 · '+count+'칸 열림');
    const choosing=s.phase==='landed'&&!busy;
    let title='카드 덱',big=count-1,sub='2 ~ A　/　빈칸 1';
    let action=btn('edit','자리 바꾸기','chip');
    if(editing){
      title=pick==null?'첫 카드를 고르세요':'바꿀 카드를 고르세요';
      big=pick==null?'↔':card(s.wheel[pick]);sub='휠에서 두 칸을 누르세요';
      action=btn('cancel','선택 취소','chip');
    }else if(choosing){
      title='멈춘 카드';big=card(s.wheel[s.landed]);sub='그대로 받거나 한 칸 밀기';
      action=`<b class="chip">밀기 ${s.nudges}회</b>`;
    }else if(!active()){
      title='최종 공격';big=fmt(s.result.payout);sub=`${s.result.pot} × ${s.result.ev.mult} · ${s.result.ev.name}`;
      action=canArrange()?btn(s.canEdit?'edit':'undo',s.canEdit?'자리 바꾸기':'교환 취소','chip'):
        `<b class="chip">${s.result.cleared?'지역 돌파':'턴 종료'}</b>`;
    }else if(busy||s.closed.length||s.tableIndex||s.handIndex){
      title=busy&&s.phase==='landed'?'뽑는 중':'남은 칸';big=count;
      sub=s.last?.bonus?'밀기 +1 획득':s.last?card(s.last.item)+' 획득':(s.upgrades[0]?offer(s.upgrades[0])[0]:'카드와 빈칸');
      action=`<b class="chip">밀기 ${s.nudges}회</b>`;
    }else if(!s.canEdit){
      title='자리 교환 완료';sub=D.changedSlots(s).length?'하늘색 점을 확인하세요':'기본 배치';action=btn('undo','교환 취소','chip');
    }
    $('hub').innerHTML=`<span>${title}</span><strong class="${choosing?'chosen':''} ${String(big).length>4?'wide':''}">${big}</strong><span>${sub}</span>${action}`;
    W.draw(s,{busy,pick,edit:editing,label:card,changes:D.changedSlots(s)});
  }
  function cards(event){
    const items=s.g.items,ev=C.evaluate(items,s.cfg.mults);
    const cells=Array.from({length:5},(_,i)=>{
      const p=items[i],paired=p?.kind==='card'&&items.filter(c=>c.rank===p.rank).length>1;
      return `<div class="slot ${paired?'paired':''} ${event&&i===items.length-1?'drop':''}">${pic(p?cardImage(p):'back',p?card(p):i+1+'번째 빈 자리')}${p?.kind==='blank'?'<span>빈칸</span>':''}</div>`;
    });
    const stat=(img,t,cls='')=>`<span class="${cls}">${F.art(img)}${t}</span>`;
    $('hand').innerHTML=`<div class="lead"><h2>${ev.cat?ev.name+' ×'+ev.mult:'내 카드'}</h2>
      <b>${items.length} / 5</b><span class="nudge ${event?.bonus?'bonus':''}">밀기 ${s.nudges}회</span></div>
      <div class="cards">${cells.join('')}</div>
      <div class="stats">${stat('tile_0103','공격력 '+fmt(s.g.pot)+' ×'+ev.mult,'power')}
       ${stat('tile_0102','방패 '+s.b.shields)}${stat('gem-1','기력 '+fmt(s.g.chips))}</div>`;
  }
  function eventsText(r) {
    return [card(r.item),r.profit?'공격력 +'+r.profit:'',r.lost?'기력 −'+r.lost:'',r.refund?'회복 +'+r.refund:'',
      r.aid?(r.elite?'정예 ':'')+'지원군 +'+r.aid:'',r.bonus?'밀기 +1':'',r.savedPot?'공격력 '+r.savedPot+' 보호':'',
      r.savedChips?'기력 '+r.savedChips+' 보호':'',r.gain?'직접 공격 '+r.gain:'',
      r.stolen?'기력 흡수 −'+r.stolen:'',r.raked?'공격력 흡수 −'+r.raked:'',r.payout?'최종 공격 '+r.payout:''].filter(Boolean).join(' · ');
  }
  function threat(){
    const eagle=s.b.pieces.find(p=>p.kind==='raker'&&p.eta<=1);
    if(eagle)return '다음 장에 독수리가 공격력을 절반 흡수해요. ♥로 막으세요.';
    if(s.b.pieces.some(p=>p.kind==='collector'&&p.eta<=1))return '도둑쥐가 기력을 노려요. ♥로 막거나 ♠로 공격하세요.';
    return '';
  }
  function hint(){
    if(s.last?.bonus)return '세 장까지 페어가 없어 밀기를 한 번 더 얻었어요!';
    if(s.last?.elite)return '정예 동료 한 명이 다음 턴에도 함께합니다.';
    if(s.last?.aid)return '같은 무늬 지원군 '+s.last.aid+'명이 합류했어요!';
    if(mode!=='auto'&&s.phase==='bet')return '기력 배분　'+(s.bets.map(b=>area(b)+' '+b.stake).join(' · ')||'없음')+'　'+btn('settings','변경','inline');
    if(s.last?.savedPot)return '방패로 공격력 '+s.last.savedPot+'을 지켰어요.';
    return threat()||(s.last?eventsText(s.last):'다섯 장을 모으면 적을 공격해요.');
  }
  function choice(r,d,rec,readOnly=false) {
    if(!r)return '';
    const name=['← 밀기','그대로','밀기 →'][d+1];
    const outcome=r.payout?'최종 공격 '+fmt(r.payout):'공격력 '+fmt(r.pot);
    const title=outcome+' · '+eventsText(r);
    const html=`<span>${name}</span><b>${card(r.item)}</b><span>${r.ev.name} ×${r.ev.mult}</span>
      <small>${outcome}</small><small>기력 ${signed(r.net)}${r.aid?' · 지원 +'+r.aid:''}</small>`;
    const cls='choice'+(rec===d?' recommended':'');
    return readOnly?`<div class="${cls}">${html}</div>`:btn('accept',html,cls,`data-dir="${d}" data-slot="${r.idx}" title="${title}"`);
  }
  const choices=(state,rec,readOnly=false)=>`<div class="choices">${[-1,0,1].map(d=>choice(D.preview(state,d),d,rec,readOnly)).join('')}</div>`;
  function nudgePanel(){
    const rec=D.recommend(s),stay=D.preview(s),best=D.preview(s,rec);
    let line='그대로 받고 밀기를 아껴도 좋아요.';
    if(!s.nudges)line='밀기를 모두 썼어요.';
    else if(rec){
      const dir=rec===1?'오른쪽':'왼쪽';
      const gain=best.pot-stay.pot;
      const diff=best.net-stay.net;
      const why=best.ev.mult>stay.ev.mult?best.ev.name+' 완성!':gain>0?'공격력 +'+gain:diff>0?'기력 '+diff+' 더 확보':'동료의 공격이 강해져요.';
      line=dir+'으로 밀면 '+why;
    }else if(s.closed.length===4)line='이번 패는 그대로 받는 게 유리해요.';
    return `<p class="advice" role="status">${line}</p>${choices(s,rec)}`;
  }
  function actions(){
    const launch=(a,t)=>btn(a,t+' <span aria-hidden="true">▶</span>','primary');
    if(sample?.resolved)return `<p role="status">${s.last.aid?'원페어! 지원군 +1 · 공격력 '+s.g.pot+' · 남은 방패 '+s.b.shields:'왼쪽의 9♥로 밀면 원페어가 돼요.'}</p>
      <div class="pair">${btn('practice','다시 연습','minor')}${launch('leave','게임으로 돌아가기')}</div>`;
    if(busy)return `<p role="status">${s.phase==='landed'?'다음 카드를 뽑고 있어요.':hint()}</p>
       ${multi()?btn('pause',icon('pause')+' 한 장씩 보기','minor'):btn('wait','카드를 확인하는 중','minor','disabled')}`;
    if(editing)return `<p>이웃한 카드가 바뀌면 밀어서 갈 수 있는 곳도 달라져요.</p>${btn('example','9♥ ↔ 10♥ 교환','primary')}`;
    if(s.phase==='landed')return nudgePanel();
    if(s.phase==='bet'){
      const start=mode!=='auto'&&!s.bets.length&&budget()>0;
      const action=start?'settings':'roll',text=start?'기력 배분하기':s.closed.length?'계속 돌리기':'돌리기';
      return `<p role="status">${hint()}</p>${launch(action,text)}`;
    }
    if(s.phase==='shop')return launch('shop','강화 고르기');
    if(s.phase==='won'||s.phase==='lost'){
      const won=s.phase==='won',allies=journal.reduce((n,r)=>n+r.aid,0);
      return `<p role="status">${won?'두 지역 돌파 성공!':'원정 종료'} · 카드 ${journal.length}장 · 지원군 ${allies}명</p>${launch('fresh','다시 도전')}`;
    }
    const done=s.result.failed||s.result.cleared&&s.tableIndex===1;
    const line=s.result.cleared?F.names[s.tableIndex]+' 돌파!':`적 체력 ${s.last.bank} 남음 · ${2-s.handIndex}턴 남았어요.`;
    return `<p role="status">${line}${lastSpin?btn('replay','배치 비교','inline'):''}</p>
      ${launch('next',done?'결과 보기':s.result.cleared?'강화 고르기':'다음 턴')}`;
  }
  function render(event=null){
    tools();wheel();cards(event);F.render(s,event,event?.rally||rally());
    $('actions').innerHTML=actions();
    $('links').innerHTML=sample?btn('leave','연습 종료'):
      btn('settings',modeName[mode]+' 전술','',busy||editing||s.phase!=='bet'?'disabled':'')+
      btn('practice','밀기 연습','',busy?'disabled':'')+btn('log','전투 기록','',busy?'disabled':'')+
      '<a href="index.html">별빛 원정</a><a href="classic.html">클래식</a>';
  }

  function show(title,body,cls=''){
    const dlg=$('modal');
    dlg.className=cls;
    dlg.innerHTML=`<div class="dialog-top"><h2 id="dialog-title">${title}</h2>${btn('close',icon('cross'),'tool','aria-label="닫기"')}</div>`+body;
    if(!dlg.open){dlg.showModal();dlg.scrollTop=0;}
  }
  function guide(){
    show('원정대 안내',`<p>지역마다 세 턴 안에 적 체력을 0으로 만드세요. 두 지역을 모두 돌파하면 승리합니다.</p>
      <h3>돌리고, 밀고, 공격하기</h3>
      <p>돌리기를 누르면 자동으로 다섯 장을 모읍니다. 지금보다 유리한 이웃이 보이면 멈춥니다. 매번 양옆을 비교하려면 전술 설정에서 ‘한 장씩 확인’을 누르세요.</p>
      <p>한 턴에 밀기 1회. 세 장을 뽑고도 하이카드면 한 번 더 얻어요. 0은 빈칸, 연두색 점은 족보가 오르는 칸입니다. 받은 칸은 이번 턴 동안 건너뜁니다.</p>
      <p>첫 턴 시작 전과 직후에는 카드 두 장의 자리를 한 번씩 바꿀 수 있어요. 다음 지역으로 갈 때 강화 하나를 고릅니다.</p>
      <h3>동료와 적</h3>
      <p>♠ 검사는 맨 앞의 적, ♣ 마법사는 모든 적, ♦ 사냥꾼은 적 본대를 공격합니다. ♥ 방패병은 방패를 쌓아요. 족보가 오르면 지원군이 오고, 트립스 이상이면 정예 한 명이 다음 턴에도 함께합니다.</p>
      <p>도둑쥐는 도착 후 기력을 빼앗아요. 노을 숲에서는 한 턴에 쓴 기력이 40의 배수를 넘을 때마다 독수리가 날아와 두 장 뒤 공격력을 절반 흡수합니다. 3턴에는 시작할 때도 독수리가 있어요. 방패 하나는 적 행동 한 번을 막습니다.</p>
      <h3>기력과 배당</h3>
      <p>자동 전술은 동료가 많은 색과 직전 숫자에 기력을 나눕니다. 적중하면 배당만큼 공격력이 쌓이고 실패한 기력은 적 체력으로 돌아가요. 가장 많이 배분한 곳에 한도의 절반 이상을 썼다면 그곳의 동료가 한 번 더 행동합니다. 동점이면 먼저 고른 곳이 우선입니다.</p>
      <p>남아 있는 서로 다른 카드 종류가 적을수록 배당이 커집니다. 시작은 색 ×1, 무늬 ×3, 숫자 ×12입니다. 다섯 장이 모이면 공격력 × 족보 배수로 공격하고 그만큼 기력이 늘어요. 기력이 0이어도 돌릴 수 있습니다.</p>
      <h3>족보와 배수</h3><div class="rules">${C.CATS.map((c,i)=>`<div>${c.name} <b>×${s.cfg.mults[i]}</b></div>`).join('')}</div>
      <p>A는 A·2·3·4·5와 10·J·Q·K·A 두 끝에서 쓸 수 있어요. 파이브카드는 복제나 조커가 필요합니다.</p>
      <p>Space 돌리기·그대로·다음 턴　← → 밀기</p>
      <small>그래픽 Kenney, Luis Zuno · 글꼴 Jua</small>
      ${!sample?btn('practice','밀기 연습','primary'):''}`);
  }
  function settings(msg=''){
    const live=C.liveCards(s.wheel,s.closed),bets=mode==='auto'?D.autoBets(s):s.bets;
    const cost=bets.reduce((v,b)=>v+b.stake,0);
    const flag=B.rallyOf(bets,s.b.limit,s.b.P);
    const desc=bets.map(b=>area(b)+' '+b.stake+' '+pay(C.payoutFor(s.cfg,live,b))).join('　+　');
    const button=(name,v,act,selected)=>btn(act,name,'',`data-v="${v}" aria-pressed="${selected===v}"`);
    function spot(type,key){
      const a={type,key},id=idOf(a),rate=C.payoutFor(s.cfg,live,a);
      const bet=bets.find(b=>idOf(b)===id);
      const hit=C.openIndices(s.wheel,s.closed).filter(k=>{
        const p=s.wheel[k];return p.kind==='joker'||p.kind==='card'&&C.inArea(a,p.rank,p.suit);
      }).length;
      return btn('target',`<b>${area(a)}</b><small>${bet?bet.stake+' 기력':pay(rate)}</small>`,'',`data-v="${id}" aria-pressed="${!!bet}" title="${hit}/${C.openIndices(s.wheel,s.closed).length}칸 · 배당 ${pay(rate)}" ${rate==null||!budget()?'disabled':''}`);
    }
    const manual=mode!=='auto';
    const info=msg||(B.heatCrossings(s.b,cost)?'이번 턴에 쓴 기력이 40의 배수를 넘어 독수리가 나타날 수 있어요.':
      flag?area(flag)+' 동료가 한 번 더 행동해요.':'반 이상 배분한 동료가 한 번 더 행동해요.');
    show('전술 설정',`<p>기력은 배분한 곳이 맞으면 공격력으로 바뀌어요.</p>
      <h3>진행 방식</h3><div class="group">
       ${button('연속 돌리기','run','speedMode',!manual&&!stepwise?'run':'')}
       ${button('한 장씩 확인','one','speedMode',manual||stepwise?'one':'')}</div>
      <h3>기력 배분　${cost} / ${budget()}</h3><div class="group">
       ${Object.entries(modeName).map(([k,v])=>button(v,k,'mode',mode)).join('')}</div>
      ${manual?`<p>직접 고르면 한 장씩 진행합니다. 우클릭으로 해당 선택을 지웁니다.</p>
      ${mode==='custom'?`<div class="group">${[1,2,5,10].map(v=>button(v,v,'unit',unit)).join('')}</div>`:''}
      <div class="targets">${spot('color','black')+spot('color','red')+[0,1,3,2].map(k=>spot('suit',k)).join('')}</div>
      <div class="targets ranks">${C.RANKS.map((_,k)=>spot('rank',k)).join('')}</div>
      <div class="group">${btn('clear','비우기')+btn('repeat','직전 배분','',prior.length?'':'disabled')}</div>`:''}
      <h3 class="power">${desc||'기력 없이 돌리기'}</h3><p role="status">${info}</p>
      ${btn(manual?'manualRoll':'close',manual?'이대로 돌리기':'완료','primary')}`);
  }
  function target(id,subtract){
    const [type,v]=id.split('-'),key=type==='color'?v:+v;
    const other=s.bets.filter(b=>idOf(b)!==id),on=other.length<s.bets.length;
    const cap=budget(),half=Math.ceil(cap/2);
    let list;
    if(subtract||mode!=='custom'&&on){
      list=mode==='split'&&on?other.map(b=>({...b,stake:half})):other;
    }else if(mode==='single')list=[{type,key,stake:cap}];
    else if(mode==='split'){
      list=s.bets.length&&cap>1?[s.bets[0],{type,key,stake:cap-half}]:[{type,key,stake:half}];
    }else{
      if(total()===cap)return settings('한도에 도달했어요. 비우기를 누르세요.');
      list=[...s.bets,{type,key,stake:Math.min(unit,cap-total())}];
    }
    D.setBets(s,list);settings();
  }
  function replay(){
    const prev=lastSpin;
    if(!prev)return;
    const next=copy(prev);next.wheel=copy(s.wheel);
    const locate=i=>next.wheel.findIndex(p=>p.id===prev.wheel[i].id);
    next.closed=prev.closed.map(locate);next.landed=locate(prev.landed);
    const equal=prev.wheel.every((p,i)=>p.id===s.wheel[i].id);
    show('마지막 카드 비교',`<p>마지막에 똑같이 ${card(prev.wheel[prev.landed])}에 멈췄다고 가정합니다. 앞의 네 장과 기력 배분은 유지해요. 지난 결과는 그대로입니다.</p>
    ${!prev.nudges?'<p>앞에서 밀기를 모두 썼습니다.</p>':'<h3>직전 배치</h3>'+choices(prev,D.recommend(prev),true)+
      (equal?'<p>지금은 같은 배치입니다. 자리를 바꾼 후 비교해 보세요.</p>':'<h3>새 배치</h3>'+choices(next,D.recommend(next),true))}
    <a href="docs/last-spin.html" target="_blank" rel="noopener">다른 배치로 실험하기 ↗</a>`);
  }
  function offer(o){
    const rows={
      dye:['무늬 바꾸기',o.data.suit!=null?C.SUITS[o.data.suit].sym+'  13 / 53 → 17 / 53':'','tile_0084'],
      promote:[C.RANKS[o.data.rank]+' 늘리기',C.RANKS[o.data.rank]+'  4 / 53 → 7 / 53','tile_0100'],
      seal:[o.title,'네 칸 봉인 · 53칸 → 49칸','tile_0087'],
      joker:['조커','빈칸이 만능 카드로 변환','tile_0084'],
      gold:['별빛 칸','여섯 칸에 공격력 +30','gem-1'],
      pairs:['페어 장인','페어·투페어·트립스 배수 +1','tile_0096'],
      runs:['줄 세우기','스트레이트·플러시 계열 두 배','tile_0103'],
      suitpay:['무늬 강화','무늬 적중 배당 +2','tile_0102'],
      rankpay:['숫자 강화','숫자 적중 배당 +3','tile_0099'],
      insurance:['두 번째 기회','턴마다 첫 전체 실패 기력 회복','tile_0087']
    };
    return rows[o.key]||[o.title,o.text,'gem-1'];
  }
  function shop(){
    show('바람 해안 돌파!',`<p>다음 전투에 쓸 강화를 하나 고르세요.</p>
      <div class="offers">${s.offers.map((o,i)=>{
        const [title,body,img]=offer(o);
        const art=o.key==='promote'?pic(cardImage({kind:'card',suit:2,rank:o.data.rank})):F.art(img);
        return btn('offer',`${art}<b>${title}</b><span>${body}</span>`,'offer',`data-v="${i}"`);
      }).join('')}</div>`,'shop');
  }
  function log(){
    show('전투 기록',journal.length?journal.slice().reverse().map(r=>`<article><strong>${F.names[r.stage]} · ${r.turn}턴 · ${r.spin}장</strong>
      <p>${r.dir?r.source+' → ':''}${eventsText(r)}</p>
      <small>${r.ev.name} · 기력 ${signed(r.net)} · 적 체력 ${r.bank}${r.edited?' · 교환한 칸':''}</small></article>`).join(''):'<p>첫 카드를 받으면 이곳에 기록이 남아요.</p>');
  }


  // 고정 연습은 진행 중인 패와 조작 설정, 실제 런의 기록에 영향을 주지 않는다.
  function practice(){
    if(!sample)sample={s,mode,pick,editing,stepwise};
    sample.resolved=false;s=D.create();pick=null;editing=false;mode='auto';
    const black={type:'color',key:'black',stake:5},nine=rankBet('9',5);
    function land(name,bets){
      D.setBets(s,bets);
      const open=C.openIndices(s.wheel,s.closed);
      const k=open.findIndex(i=>card(s.wheel[i])===name);
      D.spin(s,()=>(k+.5)/open.length);
    }
    land('9♠',[black,{type:'suit',key:0,stake:5}]);D.resolve(s);
    land('K♦',[black,nine]);D.resolve(s);
    land('10♥',[nine,rankBet('K',5)]);
  }
  function resolve(dir){
    if(busy||s.phase!=='landed')return;
    const prediction=D.preview(s,dir);
    if(!prediction)return;
    const aimed=s.landed;
    if(!sample&&!s.handIndex&&!s.tableIndex&&s.closed.length===4)lastSpin=copy(s);
    function finish(){
      busy=false;
      if(!D.resolve(s,dir))return;
      if(sample)sample.resolved=true;
      else{
        const edited=D.changedSlots(s);
        journal.push({...s.last,dir,stage:s.tableIndex,turn:s.handIndex+1,spin:s.closed.length,
          source:card(s.wheel[aimed]),edited:edited.includes(aimed)||edited.includes(s.last.idx)});
      }
      if(s.last.aid||s.result?.cleared)flourish();else tone(370,.12);
      busy=multi()&&s.phase==='bet';
      render(s.last);
      if(busy)setTimeout(()=>{
        busy=false;
        if(multi())spin();else render();
      },s.last.bonus||s.last.aid?timing()+350:timing());
    }
    if(!dir){finish();return;}
    busy=true;tone(520);W.fly(prediction.idx,dir,fast,()=>{},finish);
  }
  function spin(){
    if(busy||s.phase!=='bet'||editing||sample)return;
    if(mode==='auto'&&!D.setBets(s,D.autoBets(s)))return;
    if(mode==='split'&&s.bets.length===1&&budget()>1)return settings('두 번째 구역을 고르세요.');
    if(!D.spin(s))return;
    if(mode!=='auto')prior=copy(s.bets);
    busy=true;render();
    let tick=0;
    W.fly(s.landed,0,fast,t=>{
      if(performance.now()-tick>55){tone(530+800*t,.035,.023);tick=performance.now();}
    },()=>{
      busy=false;
      if(!s.nudges||(multi()&&D.recommend(s)===0))resolve(0);
      else {tone(320,.13);render();}
    });
  }
  function place(i){
    if(!canArrange()||!editing||s.wheel[i]?.kind!=='card')return;
    if(pick===i)pick=null;
    else if(pick==null)pick=i;
    else if(D.swap(s,pick,i)){pick=null;editing=false;tone(720);}
    render();
  }
  function act(a,d={},subtract=false){
    const v=d.v,modal=$('modal');
    if(a==='audio'){sound=!sound;tone(800);tools();return;}
    if(a==='fast'){fast=!fast;tools();return;}
    if(a==='pause'&&busy){stepwise=true;$('actions').innerHTML=actions();return;}
    if(busy)return;
    if(a==='help')return guide();
    if(a==='log')return log();
    if(a==='replay')return replay();
    if(a==='settings')return settings();
    if(a==='shop')return shop();
    if(a==='restart'&&sample)a='leave';
    if(a==='restart')return show('새 원정',`<p>진행 중인 원정을 끝내고 처음부터 시작할까요?</p><div class="pair">${btn('close','계속하기','minor')}${btn('fresh','다시 시작','primary')}</div>`);
    if(a==='speedMode'){
      stepwise=v==='one';
      if(!stepwise){mode='auto';D.setBets(s,[]);}
      return settings();
    }
    if(a==='mode'){mode=v;D.setBets(s,[]);return settings();}
    if(a==='target')return target(v,subtract);
    if(a==='unit'){unit=+v;return settings();}
    if(a==='clear'){D.setBets(s,[]);return settings();}
    if(a==='repeat'){
      if(!D.setBets(s,prior))return settings('직전 배분을 사용할 수 없습니다.');
      mode='custom';return settings();
    }
    if(a==='manualRoll'&&mode==='split'&&s.bets.length===1&&budget()>1)return settings('두 번째 구역을 고르세요.');
    if(modal.open)modal.close();
    switch(a){
      case 'close':break;
      case 'roll':case 'manualRoll':return spin();
      case 'accept':return resolve(+d.dir);
      case 'next':
        if(!D.next(s))return;
        lastSpin=null;render();if(s.phase==='shop')shop();return;
      case 'offer':if(D.pick(s,+v)){flourish();prior=[];}break;
      case 'fresh':
        s=D.create();mode='auto';stepwise=false;sample=null;prior=[];journal=[];lastSpin=null;editing=false;pick=null;break;
      case 'practice':practice();break;
      case 'leave':
        if(!sample)return;
        ({s,mode,pick,editing,stepwise}=sample);sample=null;break;
      case 'edit':if(canArrange()&&s.canEdit)editing=true;break;
      case 'cancel':pick=null;editing=false;break;
      case 'example':{
        const find=n=>s.wheel.findIndex(p=>card(p)===n);
        D.swap(s,find('9♥'),find('10♥'));editing=false;pick=null;break;
      }
      case 'undo':D.undo(s);break;
      default:return;
    }
    render();
  }
  $('modal').addEventListener('cancel',()=>render());
  document.addEventListener('click',e=>{
    const btn=e.target.closest('[data-act]'),p=e.target.closest('[data-pocket]');
    if(btn&&!btn.disabled)act(btn.dataset.act,btn.dataset,e.shiftKey);
    else if(p)place(+p.dataset.pocket);
  });
  document.addEventListener('contextmenu',e=>{
    const b=e.target.closest('[data-act="target"]');
    if(b){e.preventDefault();act('target',b.dataset,true);}
  });
  document.addEventListener('keydown',e=>{
    if(e.altKey||e.metaKey||e.ctrlKey||$('modal').open||e.repeat)return;
    if(e.code==='Space'&&e.target.closest('button,a'))return;
    if(e.code==='Space')e.preventDefault();
    if(busy)return;
    if(editing){
      if(e.key==='Escape')act('cancel');
      const p=e.target.closest('[data-pocket]');
      if(p&&(e.code==='Space'||e.key==='Enter'))place(+p.dataset.pocket);
      return;
    }
    if(e.code==='Space'){
      if(sample?.resolved)act('leave');
      else if(s.phase==='landed')resolve(0);
      else if(s.phase==='result')act('next');
      else if(s.phase==='bet')act(mode==='auto'||s.bets.length||!budget()?'roll':'settings');
    }else if(s.phase==='landed'&&['ArrowLeft','ArrowRight'].includes(e.key)){
      e.preventDefault();resolve(e.key==='ArrowLeft'?-1:1);
    }
  });
  for(const type of ['mouseover','mouseout','focusin','focusout']){
    $('actions').addEventListener(type,e=>{
      const b=e.target.closest('[data-slot]');
      if(!b)return;
      $('wheel').querySelector('[data-pocket="'+b.dataset.slot+'"]')?.classList.toggle('peek',type==='mouseover'||type==='focusin');
    });
  }
  render();
})();
