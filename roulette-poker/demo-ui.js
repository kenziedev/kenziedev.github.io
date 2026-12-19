/* 전장 모드 UI. 판정과 난수는 Demo, Core, Battle에서만 처리한다. */
(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const C = window.Core, B = window.Battle, D = window.Demo, W = window.Roulette;
  const copy = x => JSON.parse(JSON.stringify(x));
  const fmt = n => n.toLocaleString('ko-KR');
  const signed = n => (n>0?'+':'') + fmt(n);
  const label = p => p.kind==='card' ? C.RANKS[p.rank]+C.SUITS[p.suit].sym : p.kind==='joker'?'조커':'꽝';
  const suits = ['돌격병','방패병','털이꾼','폭파병'];
  const areaName = a => a.type==='color'?(a.key==='red'?'빨강':'검정'):a.type==='suit'?C.SUITS[a.key].sym:C.RANKS[a.key];
  const betOf = (type,key,stake) => ({type,key,stake});
  const keyOf = a => a.type+'-'+a.key;
  const payText = x => x==null?'닫힘':'×'+(Number.isInteger(x)?x:x.toFixed(1));
  const icons = {
    help:'<circle cx="12" cy="12" r="9"/><path d="M9.5 9a2.6 2.6 0 1 1 4 2.3q-1.5.8-1.5 2.2M12 16.5h.01"/>',
    restart:'<path d="M3 4v6h6M4 9a8.4 8.4 0 1 1 .5 7"/>',
    speed:'<path d="m3 5 8 7-8 7zM13 5l8 7-8 7z" fill="currentColor" stroke-width="1"/>',
    sound:'<path d="M3 9h4l5-4v14l-5-4H3ZM16 8q4 4 0 8M19 5q7 7 0 14"/>',
    mute:'<path d="M3 9h4l5-4v14l-5-4H3ZM16 9l6 6M16 15l6-6"/>',
    shield:'<path d="M4 5l8-3 8 3v6q0 6-8 11-8-5-8-11ZM12 6v11"/>',
    vault:'<rect x="3" y="3" width="18" height="17" rx="2"/><circle cx="12" cy="11" r="4"/><path d="M12 7v8M8 11h8M6 20v2M18 20v2"/>',
    chip:'<circle cx="12" cy="12" r="10" stroke-width="2.5" stroke-dasharray="5.3 2.55"/><circle cx="12" cy="12" r="6.7"/><path d="m12 8-3 4 3 4 3-4Z" fill="currentColor" stroke="none"/>',
    swap:'<path d="M3 7h17l-4-4M21 17H4l4 4"/>',
    flag:'<path d="M4 21V4L15 6l5-1v10l-5 1-11-2Z"/>',
    arrow:'<path d="M4 12h16m-6-6 6 6-6 6"/>',
    wheel:'<circle cx="12" cy="12" r="9.5"/><circle cx="12" cy="12" r="4"/><path d="M12 8V3m0 18v-5M3 12h5m8 0h5M5.5 5.5 9 9m6 6 3.5 3.5m0-13L15 9m-6 6-3.5 3.5"/>',
    pin:'<path d="M3 7h15M14 3l4 4-4 4M21 17H6m4 4-4-4 4-4"/>',
    close:'<path d="M5 5l14 14M5 19 19 5"/>',
    back:'<path d="M8 5l-5 5 5 5M3 10h11a6 6 0 0 1 0 12"/>',
  };
  const icon = name => `<svg class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${icons[name]}</svg>`;
  const btn = (act, text, cls='', attrs='') => `<button type="button" class="${cls}" data-act="${act}" ${attrs}>${text}</button>`;
  let s=D.create(), pick=null, busy=false, mode='single', unit=1;
  let previous=[], journal=[], sample=null, lastSpin=null, hint='', sound=false, fast=false;
  const table = () => C.TABLES[s.tableIndex];
  const maxBet = () => Math.min(table().limit,s.g.chips);
  const staked = () => s.bets.reduce((n,a)=>n+a.stake,0);
  const rally = () => B.rallyOf(s.bets, table().limit,s.b.P);
  const editing = () => !busy && !sample && s.handIndex===0 && !s.tableIndex &&
      (s.phase==='result'||(s.phase==='bet'&&!s.closed.length));
  const changes = () => D.changedSlots(s);
  const reinforcements = r => r.aid ? (r.elite?'정예 지원군 +':'지원군 +')+r.aid : '';
  function protectedAmount(r) {
    const saved = [r.savedPot?'팟 '+r.savedPot+'칩':'', r.savedChips?'보유 칩 '+r.savedChips+'개':''].filter(Boolean);
    return saved.length ? saved.join(' · ')+' 보호' : r.blocked ? r.blocked+'회 차단' : '';
  }
  let ctx;
  function tone(freq,length=.07,volume=.04,delay=0) {
    if(!sound||!window.AudioContext) return;
    try {
      ctx ||= new AudioContext();
      const at=ctx.currentTime+delay, osc=ctx.createOscillator(), amp=ctx.createGain();
      osc.type='sine'; osc.frequency.value=freq;
      amp.gain.setValueAtTime(volume,at); amp.gain.exponentialRampToValueAtTime(.0001,at+length);
      osc.connect(amp).connect(ctx.destination); osc.start(at);osc.stop(at+length);
    } catch { sound=false; }
  }
  function fanfare() { [392,494,587,784].forEach((v,i)=>tone(v,.28,.065,i*.085)); }
  function toolbar(){
    $('restart').innerHTML=icon('restart');
    $('guide').innerHTML=icon('help')+'<span>게임 방법</span>';
    $('guide').setAttribute('aria-label','게임 방법');
    $('fast').innerHTML=icon('speed')+(fast?'2×':'1×');
    $('audio').innerHTML=icon(sound?'sound':'mute');
    $('audio').setAttribute('aria-label','효과음 '+(sound?'끄기':'켜기'));
    $('audio').setAttribute('aria-pressed',sound);
    $('fast').setAttribute('aria-pressed',fast);
    $('fast').setAttribute('aria-label',fast?'기본 속도로':'빠른 스핀으로');
    $('restart').disabled=busy;
    $('guide').disabled=busy;
    $('route').innerHTML=sample?'<strong>밀기 연습</strong>'+btn('leave','연습 종료','quiet'):
      [0,1].map(i=>`<span class="${i===s.tableIndex?'here':''}"><em>${i<s.tableIndex?'✓':i+1}</em>${C.TABLES[i].name}</span>`).join('<i></i>');
  }
  function threat(){
    const enemies=s.b.pieces;
    if(!enemies.length) return '접근 중인 적 없음';
    const eta=p=>Math.max(1,p.eta), first=Math.min(...enemies.map(eta));
    const collect=enemies.filter(p=>p.kind==='collector'&&eta(p)===first).length;
    const rake=enemies.filter(p=>p.kind==='raker').sort((a,b)=>a.eta-b.eta)[0];
    const when=n=>n===1?'다음 공':n+'스핀 후';
    const messages=[];
    if(collect) messages.push(`수금원 ${collect}명 · ${when(first)} 칩 −${collect*s.b.u*s.b.P.pieces.collector.steal}`);
    if(rake) messages.push(`레이커 · ${when(eta(rake))} 팟 −${Math.floor(s.g.pot*s.b.P.pieces.raker.rake)}`);
    return messages.join('　');
  }
  function field(event) {
    const bank=B.bankTotal(s.b);
    const over=s.phase==='result'||s.phase==='shop'||s.phase==='won'||s.phase==='lost';
    $('hud').innerHTML=`<div class="wealth">${icon('chip')}<span>보유 칩</span><strong>${fmt(s.g.chips)}</strong></div>
      <div class="round">판 <strong>${s.handIndex+1}</strong> / ${s.cfg.handsPerTable}</div>
      <div class="vault">${icon('vault')} 금고 <strong>${fmt(bank)}</strong><span class="meter"><i style="width:${Math.min(100,bank/s.b.tb.bank*100)}%"></i></span></div>`;
    const message=event && [reinforcements(event),protectedAmount(event)].filter(Boolean).join(' · ');
    $('field').innerHTML=Field.render(s.b,event?.rally||rally(),event,s.tableIndex)
      + (message?`<div class="relief">${message}</div>`:'');
    $('warning').innerHTML=`<span class="shield">${icon('shield')} 방패 <b>${s.b.shields}</b></span>
      <div class="danger">${bank===0?'금고를 비웠습니다':over?'이번 판 정산 완료':threat()}</div>`;
  }
  function cards(event){
    const ev=C.evaluate(s.g.items,s.cfg.mults);
    const i=s.g.items.length;
    const ranks=s.g.items.map(x=>x.rank);
    const pairKeys=['pair','two','trips','full','quads','five'];
    const isGroup=pairKeys.includes(C.CATS[ev.cat].key);
    const hand=Array.from({length:5},(_,k)=>{
      const p=s.g.items[k];
      if(!p) return `<div class="card back${i===k?' current':''}" aria-label="${k+1}번째 빈 자리"><span>♠</span></div>`;
      const link=isGroup && p.kind==='card' && ranks.filter(x=>x===p.rank).length>1;
      const color=p.kind==='card'?C.SUITS[p.suit].color:'special';
      const body=p.kind==='card'?`<small>${C.RANKS[p.rank]}</small><span>${C.SUITS[p.suit].sym}</span>`:`<span>${p.kind==='joker'?'★':'∅'}</span>`;
      return `<div class="card front ${color}${link?' linked':''}${event&&k===i-1?' deal':''}" aria-label="${label(p)}">${body}</div>`;
    }).join('');
    $('hand').innerHTML=`<div class="cards">${hand}</div><div class="handinfo">
      <div class="handtitle">내 패 <b>${i} / 5</b></div>
      <strong>${i?ev.name+' ×'+ev.mult:'카드 대기 중'}</strong>
      <span class="nudges">${icon('pin')} 밀기 ${s.nudges}회</span></div>`;
  }
  function wheel(event) {
    const done=['result','shop','won','lost'].includes(s.phase);
    const ev=C.evaluate(s.g.items,s.cfg.mults);
    const isChoosing=s.phase==='landed'&&!busy;
    const showEdits=changes();
    const top=busy?'스핀 중':isChoosing?'멈춘 칸':done?'쇼다운':'현재 팟';
    const value=isChoosing?label(s.wheel[s.landed]):fmt(s.g.pot);
    const caption=isChoosing?'받거나 한 칸 밀기':s.g.items.length?ev.name+' ×'+ev.mult:'배수 ×1';
    const score=done?'지급 '+fmt(s.result.payout)+'칩':`공 ${Math.min(5,s.g.items.length+1)} / 5`;
    $('hub').innerHTML=`<div class="hub-art">${icon('chip')}</div><div class="hub-label">${top}</div>
      <div class="amount${event?' pop':''}">${value}</div><div class="factor">${caption}</div>
      <div class="hub-score">${score}</div>`;
    W.draw(s,{busy,pick,label,showEdits});
  }
  function editor(){
    if(editing()){
      const result=s.phase==='result';
      const i=s.edits.at(-1);
      const text=!s.canEdit?label(s.wheel[i[0]])+' ↔ '+label(s.wheel[i[1]])+' 교환 완료':
        pick!=null?label(s.wheel[pick])+'와 바꿀 칸을 선택하세요':result?'다음 판의 휠 편집':'첫 공 전 휠 편집';
      const neighbors=k=>[C.neighbor(s.wheel,[],k,-1),k,C.neighbor(s.wheel,[],k,1)].map(n=>label(s.wheel[n])).join(' — ');
      const help=s.canEdit?(pick==null?'휠에서 카드 두 칸을 눌러 자리를 바꾸세요.':'현재 이웃　'+neighbors(pick)):
        !changes().length?'처음 배치로 돌아왔습니다.':neighbors(i[0])+'　/　'+neighbors(i[1]);
      const controls=!s.canEdit?btn('undo',icon('back')+' 되돌리기','quiet'):pick!=null?
        btn('cancelPick','선택 취소','quiet'):btn('suggest','9♥ '+icon('swap')+' 10♥ 교환','quiet');
      return `<div class="edit-row"><span class="edit-icon">${icon('swap')}</span><div><strong>${text}</strong>
        <p>${help}</p></div>${controls}</div>
        ${result&&lastSpin?btn('replay','직전 공 배치 비교 '+icon('arrow'),'text-link'):''}`;
    }
    if(sample) return '<strong>연습 중 · 숫자 9에 깃발</strong><p>10♥를 왼쪽으로 밀면 페어가 되고 방패병이 한 명 더 옵니다.</p>';
    const change=s.upgrades[0];
    const info=change?change.title:'휠 읽는 법';
    const text=change?change.text:'초록 점은 족보가 오르는 칸입니다. 공을 밀면 닫힌 칸은 건너뜁니다.';
    return `<div class="edit-row">${icon('wheel')}<div><strong>${info}</strong><p>${text}</p></div>
      ${btn('guide','족보표','quiet')}</div>`;
  }

  function board() {
    const live=C.liveCards(s.wheel,s.closed);
    const leader=rally();
    const open=C.openIndices(s.wheel,s.closed);
    const rankSet=s.g.items.map(p=>p.rank);
    const spot=(type,key) => {
      const a={type,key}, pay=C.payoutFor(s.cfg,live,a);
      const match=s.bets.find(b=>keyOf(b)===keyOf(a));
      const count=open.filter(i=>{
        const p=s.wheel[i];
        return p.kind==='joker'||(p.kind==='card'&&C.inArea(a,p.rank,p.suit));
      }).length;
      const flag=leader && keyOf(leader)===keyOf(a);
      const color=type==='color'?key:type==='suit'?C.SUITS[key].color:'';
      const text=areaName(a), title=text+(type==='suit'?' '+suits[key]:'')+' · '+count+'/'+open.length+' · 배당 '+payText(pay);
      const repeated=type==='rank'&&rankSet.includes(key);
      const what=match?fmt(match.stake)+'칩':payText(pay);
      return btn('bet',`<b>${text}</b><small>${what}</small>${flag?icon('flag'):''}`,
        `spot ${type} ${color} ${match?'on':''} ${repeated?'repeat':''}`,
        `data-area="${keyOf(a)}" title="${title}" aria-label="${title}${match?' · '+what+' 선택':''}" aria-pressed="${!!match}" ${pay==null||!maxBet()?'disabled':''}`);
    };
    const toggle=(id,text)=>btn('mode',text,'',`data-mode="${id}" aria-pressed="${mode===id}"`);
    const total=staked();
    const line=mode==='custom'?`<div class="adjust">한 번에 ${[1,2,5,10].map(n=>btn('unit',n+'칩','',`data-unit="${n}" aria-pressed="${unit===n}"`)).join('')}${btn('remove','칩 빼기','',!total?'disabled':'')}</div>`:'';
    const info=leader?`${icon('flag')} ${areaName(leader)} 깃발`:mode==='split'?'두 곳 선택':mode==='custom'?'직접 입력':'한 곳 선택';
    return `<div class="bet-top"><div class="modes">${toggle('single','한 곳')+toggle('split','반반')+toggle('custom','직접')}</div>
      <div class="budget">${info} <b>${total} / ${maxBet()}</b></div></div>
      ${line}
      <div class="grid broad">${spot('color','black')+spot('color','red')+[0,1,3,2].map(k=>spot('suit',k)).join('')}</div>
      <div class="grid ranks">${C.RANKS.map((_,k)=>spot('rank',k)).join('')}</div>
      <div class="buttons">
       ${total?btn('clear','비우기','secondary'):btn('repeat','다시 걸기','secondary',previous.length?'':'disabled')}
       ${btn('roll',icon('wheel')+' 공 굴리기 <span>'+(total?total+'칩':'베팅 없이')+'</span>','primary')}
      </div>`;
  }
  function choice(r,d,readOnly=false){
    if(!r) return '';
    const title=['← 밀기','그대로','밀기 →'][d+1];
    const effect=[
      reinforcements(r),protectedAmount(r),r.shields?'방패 '+r.shields:'',
      r.gain?'약탈 +'+r.gain:'',r.stolen?'수금 −'+r.stolen:'',r.raked?'팟 손실 −'+r.raked:''
    ].filter(Boolean).join(' · ') || '교전 효과 없음';
    const cost=r.lost-r.refund;
    const main=r.payout?`순증 ${signed(r.net)}칩`:`팟 ${r.pot}${cost?' · 손실 '+cost:''}`;
    const inner=`<span class="choice-dir">${title}</span><strong>${label(r.item)}</strong>
      <b>${r.ev.name} ×${r.ev.mult}</b><span>${main}</span><small>${effect}</small>`;
    const cls='choice'+(d===0?' stay':'')+(r.aid?' ally':'');
    return readOnly?`<div class="${cls}">${inner}</div>`:btn('accept',inner,cls,`data-dir="${d}" data-dest="${r.idx}"`);
  }
  function nudgePanel(){
    return `<div class="subhead"><strong>어느 칸으로 갈까요?</strong><span>밀기 ${s.nudges}회 남음</span></div>
      <div class="options">${[-1,0,1].map(d=>choice(D.preview(s,d),d)).join('')}</div>`;
  }
  function resultPanel(){
    const r=s.result, win=r.cleared, final=win&&s.tableIndex===1;
    const headline=win?'금고 개방 성공':r.failed?'금고가 잠겼습니다':'쇼다운';
    const next=final||r.failed?'결과 보기':win?'무료 개조 고르기':'다음 판';
    return `<div class="settled"><div class="subhead"><strong>${headline}</strong><span>이번 판 ${signed(r.net)}칩</span></div>
      <div class="payout"><small>${r.ev.name}</small><b>${fmt(r.pot)} × ${r.ev.mult}</b><strong>+${fmt(r.payout)}</strong></div>
      <p>${win?(final?'두 금고를 모두 열었습니다.':'다음 테이블에서 쓸 개조를 하나 골라 보세요.'):
        '금고에 '+fmt(s.last.bank)+'칩 남았습니다. '+(r.failed?'세 판을 모두 썼습니다.':'남은 판은 '+(2-s.handIndex)+'판입니다.')}</p>
      ${btn('next',next+' '+icon('arrow'),'primary')}</div>`;
  }
  function offerInfo(o){
    const w=s.wheel.map(p=>({...p})), cfg=copy(s.cfg);
    C.applyOffer({wheel:w,cfg},o);
    const a=o.key==='promote'?{type:'rank',key:o.data.rank}:o.key==='dye'?{type:'suit',key:o.data.suit}:null;
    const T=wheel=>C.openIndices(wheel,[]).length;
    if(a){
      const count=wheel=>wheel.filter(p=>p.kind==='card'&&C.inArea(a,p.rank,p.suit)).length;
      const pay=(cfg,wheel)=>payText(C.payoutFor(cfg,C.liveCards(wheel,[]),a));
      return `${areaName(a)} 적중 ${count(s.wheel)}/${T(s.wheel)} → ${count(w)}/${T(w)} · 배당 ${pay(s.cfg,s.wheel)} → ${pay(cfg,w)}`;
    }
    return o.key==='seal'?`열린 칸 ${T(s.wheel)} → ${T(w)} · 나머지 카드의 확률 상승`:o.text;
  }
  function shop(){
    return `<div class="subhead"><strong>휠 개조</strong><span>한 장 무료 · 뒷방에 적용</span></div>
      <div class="offers">${s.offers.map((o,i)=>btn('offer',`<b>${o.title}</b><span>${offerInfo(o)}</span>${icon('arrow')}`,
        'offer',`data-offer="${i}"`)).join('')}</div>`;
  }
  function endPanel(){
    const won=s.phase==='won';
    const aids=journal.reduce((n,line)=>n+(line.aid||0),0);
    return `<div class="settled"><div class="subhead"><strong>${won?'카지노 습격 성공!':'이번 습격은 여기까지'}</strong><span>${won?2:s.tableIndex} / 2 테이블</span></div>
      <div class="payout"><b>최종 보유 칩</b><strong>${fmt(s.g.chips)}</strong></div>
      <p>스핀 ${journal.length}회 · 지원군 ${aids}명 · 최고 족보 ${C.CATS[Math.max(...journal.map(e=>e.ev.cat))].name}</p>
      ${btn('fresh','다시 도전하기 '+icon('restart'),'primary')}</div>`;
  }
  function eventsText(r) {
    const parts=[label(r.item),r.profit?'팟 +'+r.profit:'',r.lost?'손실 '+r.lost:'',r.refund?'환급 '+r.refund:'',
      reinforcements(r),r.blocked?'방패로 '+protectedAmount(r):'',r.gain?'약탈 +'+r.gain:'',
      r.stolen?'수금 −'+r.stolen:'',r.raked?'팟 −'+r.raked:'',r.payout?'쇼다운 +'+r.payout:''];
    return parts.filter(Boolean).join(' · ');
  }
  function status(){
    if(s.phase==='bet' && B.heatCrossings(s.b,staked())) {
      const safe=(s.b.heat+1)*s.b.P.heatPer*(s.b.tb.heatMul||1)*s.b.limit-s.b.staked;
      return `경계 초과 · 이대로 걸면 레이커 출동 위험! 이번 공에 ${safe}칩 이하로 걸면 피할 수 있습니다.`;
    }
    if(hint) return hint;
    if(busy) return '공이 움직이고 있습니다.';
    if(sample) return '연습용 고정 패입니다. 원래 게임에는 영향을 주지 않습니다.';
    if(s.phase==='landed') return '좌우 방향키로 밀거나 스페이스바로 그대로 받으세요.';
    if(s.phase==='shop') return '개조에 마우스를 올리면 바뀌는 칸이 휠에 표시됩니다.';
    if(s.last) return eventsText(s.last);
    return s.tableIndex?'경계가 차면 레이커가 등장합니다. 하트로 팟을 지키세요.':'다섯 번 돌려 포커 패를 만들고, 세 판 안에 금고를 비우세요.';
  }
  function render(event=null){
    toolbar(); wheel(event); field(event); cards(event);
    $('deck').innerHTML=editor();
    const panel=busy?'<div class="rolling"><i>♠ ♥ ♣ ♦</i>공이 움직이는 중</div>':
      sample&&sample.resolved?`<div class="settled"><div class="subhead"><strong>연습 결과</strong></div>
        <p>${eventsText(s.last)} · 남은 방패 ${s.b.shields}개</p>
        <p>${s.last.aid?'숫자 9의 깃발로 9♥와 지원군이 두 번씩 행동했습니다.':'왼쪽의 9♥로 밀면 페어가 되고 지원군이 합류합니다.'}</p>
        <div class="buttons">${btn('again','다시 연습','secondary')+btn('leave','게임으로 돌아가기','primary')}</div></div>`:
      ({bet:board,landed:nudgePanel,result:resultPanel,shop,won:endPanel,lost:endPanel})[s.phase]();
    $('actions').innerHTML=panel;
    $('status').textContent=status();
    $('status').classList.toggle('good',!!s.last?.aid);
    document.body.dataset.scene=s.phase;
  }

  // 첫 쇼다운 뒤 다른 배치를 적용해도 지난 결과는 바꾸지 않는다.
  // 카드의 id로 이미 닫힌 카드와 최종 착지 카드를 찾고 양옆을 새로 계산한다.
  function replay(){
    if(!lastSpin) return;
    const old=lastSpin;
    const alt=copy(old);
    alt.wheel=copy(s.wheel);
    const index=i=>alt.wheel.findIndex(p=>p.id===old.wheel[i].id);
    alt.closed=old.closed.map(index);
    alt.landed=index(old.landed);
    const row=state=>`<div class="options">${[-1,0,1].map(d=>choice(D.preview(state,d),d,true)).join('')}</div>`;
    const same=old.wheel.every((p,i)=>p.id===s.wheel[i].id);
    show('다섯 번째 공 비교',`<p>마지막 공이 같은 ${label(old.wheel[old.landed])}에 닿았다고 가정합니다. 앞서 받은 네 장과 베팅은 고정합니다. 실제 정산은 유지됩니다.</p>
      ${old.nudges?'<h3>방금 사용한 배치</h3>'+row(old)+(same?'<p>지금은 두 배치가 같습니다. 휠에서 두 칸을 바꾼 뒤 다시 비교하세요.</p>':'<h3>다음 판에 쓸 배치</h3>'+row(alt)):
        '<p>앞에서 밀기를 사용해 마지막 공은 그대로 받는 선택만 남았습니다.</p>'}
      <a class="text-link" href="docs/last-spin.html" target="_blank" rel="noopener">팟에 따라 선택이 바뀌는 예시 ↗</a>`);
  }
  function show(title,html){
    $('modal').innerHTML=`<div class="dialog-title"><h2 id="modal-title">${title}</h2>${btn('close',icon('close'),'mini','aria-label="닫기"')}</div>${html}`;
    if(!$('modal').open) $('modal').showModal();
  }
  function guide(){
    const rule=C.CATS.map((c,i)=>`<div>${c.name} <b>×${s.cfg.mults[i]}</b></div>`).join('');
    show('카지노 습격',`<p>테이블마다 세 판 안에 금고를 비우세요. 두 테이블을 모두 털면 승리합니다. 칩은 게임 안에서만 쓰입니다.</p>
      <h3>한 판은 공 다섯 개</h3>
      <ol><li>첫 공 전과 첫 판 정산 직후, 휠에서 카드 두 장을 골라 자리를 바꿀 수 있습니다. 사용한 칸은 그 판 동안 닫힙니다.</li>
      <li>색·무늬·숫자를 고르세요. 한 곳은 한도까지, 반반은 두 곳에 나눠 겁니다. 직접 모드는 누를 때마다 선택한 칩을 추가합니다. 칩 없이도 굴릴 수 있습니다.</li>
      <li>한 판에 한 번, 공을 가장 가까운 열린 옆 칸으로 밀 수 있습니다. 초록 0은 꽝, 초록 점은 족보가 오르는 칸입니다. 금색 표시 칸은 팟 보너스를 줍니다.</li>
      <li>적중한 수익은 팟에 쌓이고 빗나간 칩은 금고로 갑니다. 다섯 번째 공에서 팟에 족보 배수를 곱한 만큼 가져옵니다.</li></ol>
      <h3>카드 한 장이 병사 한 명</h3>
      <p>♠ 앞의 적 공격　♣ 모든 적 공격　♦ 금고 약탈　♥ 방패</p>
      <p>병사는 등장 즉시 한 번 행동합니다. 한도의 절반 이상을 가장 많이 건 곳에 깃발이 섭니다. 동액이면 먼저 고른 곳입니다. 그 구역의 병사는 적중과 관계없이 한 번 더 행동합니다.</p>
      <p>하늘색 점은 자리를 바꾼 칸입니다. 새 족보를 완성하면 지원군이 옵니다. 트립스 이상이면 정예 한 명이 다음 판과 테이블에도 남습니다. 이 데모에서는 자동으로 정예가 열립니다.</p>
      <p>수금원은 도착한 뒤 매번 내 칩을 가져갑니다. 뒷방에서 누적 베팅이 한도의 두 배를 넘을 때마다 레이커가 출발합니다. 도착하면 팟의 절반을 가져갑니다. 방패 1개는 적 행동 한 번을 막습니다. 화면은 지금 기준 피해를 예고합니다.</p>
      <h3>족보와 배수</h3><div class="rules">${rule}</div>
      <p>숏덱에서는 A·6·7·8·9도 스트레이트입니다. 복제된 카드는 여러 칸에 남을 수 있습니다. 배당은 같은 구역에 남은 서로 다른 카드 종류 수로 계산합니다.</p>
      <p>Space 굴리기·그대로 받기·다음 판　← → 밀기</p>
      ${!sample?btn('practice','밀기 연습 시작','primary'):''}`);
  }
  function pickArea(id,subtract=false){
    const [type,raw]=id.split('-'), key=type==='color'?raw:Number(raw);
    const existing=s.bets.find(b=>keyOf(b)===id);
    const other=s.bets.filter(b=>keyOf(b)!==id);
    let bets;
    if(subtract) bets=mode==='split'&&existing?other.map(b=>({...b,stake:Math.ceil(maxBet()/2)})):other;
    else if(mode==='single') bets=existing?[]:[betOf(type,key,maxBet())];
    else if(mode==='split'){
      const first=Math.ceil(maxBet()/2), second=maxBet()-first;
      if(existing) bets=other.map(b=>({...b,stake:first}));
      else if(s.bets.length&&second) bets=[s.bets[0],betOf(type,key,second)];
      else bets=[betOf(type,key,first)];
    } else {
      const add=Math.min(maxBet()-staked(),unit);
      if(!add){ hint='한도에 도달했습니다. 칩 빼기 또는 비우기를 사용하세요.'; return; }
      bets=[...s.bets,betOf(type,key,add)];
    }
    if(D.setBets(s,bets)) {
      tone(820);tone(1150,.06,.025,.025);
      if(s.bets.length) {
        hint=s.bets.map(b=>areaName(b)+' '+b.stake+'칩').join(' · ');
        const leader=rally();
        if(leader) hint+='　⚑ '+areaName(leader)+' 병사 추가 행동';
        if(mode==='split'&&s.bets.length===1&&maxBet()>1) hint+=' · 두 번째 구역을 고르세요.';
      }
    }
  }
  // 안내용 판은 고정된 두 스핀 뒤의 상황에서 시작한다. 일반 런의 난수와 진행 상황은 건드리지 않는다.
  function practice(){
    if(!sample) sample={game:s,previous,mode,pick,unit,hint};
    sample.resolved=false;
    s=D.create();pick=null;mode='split';hint='';
    const scripted=(bets,name)=>{
      D.setBets(s,bets);
      const ids=C.openIndices(s.wheel,s.closed);
      const at=ids.findIndex(i=>label(s.wheel[i])===name);
      D.spin(s,()=>(at+.5)/ids.length);
    };
    const black=betOf('color','black',5),nine=betOf('rank',3,5);
    scripted([black,betOf('suit',0,5)],'9♠');D.resolve(s);
    scripted([black,nine],'K♦');D.resolve(s);
    scripted([nine,betOf('rank',7,5)],'10♥');
  }
  function fresh(){
    s=D.create(); sample=null; lastSpin=null; previous=[]; journal=[]; hint=''; pick=null; mode='single';unit=1; W.reset();
  }
  function accept(dir){
    if(s.phase!=='landed'||busy) return;
    const outcome=D.preview(s,dir);
    if(!outcome) return;
    if(!s.tableIndex&&!s.handIndex&&s.closed.length===4) lastSpin=copy(s);
    const aimed=s.landed;
    const confirm=()=>{
      busy=false;
      if(!D.resolve(s,dir)) return;
      if(sample) sample.resolved=true;
      else journal.push({...s.last,table:s.tableIndex,hand:s.handIndex,origin:label(s.wheel[aimed]),dir});
      if(s.last.aid||s.result?.cleared) fanfare(); else tone(370,.14);
      const edited=changes();
      if(edited.includes(aimed)||edited.includes(s.last.idx)) hint='편집한 칸 · '+eventsText(s.last);
      render(s.last);
    };
    if(!dir){confirm();return;}
    busy=true;
    tone(530);
    W.fly(outcome.idx,dir,fast,()=>{},confirm);
  }
  function spin(){
    if(s.phase!=='bet'||busy) return;
    if(pick!=null){$('status').textContent='두 번째 카드를 선택하거나 선택을 취소하세요.';return;}
    if(mode==='split'&&s.bets.length===1&&maxBet()>1){
      $('status').textContent='반반으로 걸 두 번째 구역을 고르거나 비우기를 누르세요.';return;
    }
    if(!D.spin(s)) return;
    if(s.bets.length) previous=copy(s.bets);
    busy=true; render();
    let lastTick=0;
    W.fly(s.landed,0,fast,t=>{
      if(performance.now()-lastTick>32){tone(500+900*t,.037,.025);lastTick=performance.now();}
    },()=>{
      busy=false; tone(300,.12,.065);
      if(s.nudges) render();else accept(0);
    });
  }
  function place(i){
    if(!editing()||!s.canEdit||s.wheel[i]?.kind!=='card') return;
    if(pick==null) pick=i;
    else if(pick===i) pick=null;
    else { D.swap(s,pick,i);pick=null;tone(780,.16); }
    render();
  }
  function act(name,el={},subtract=false){
    const data=el.dataset||{};
    if(name==='audio'){sound=!sound; tone(720);toolbar();return;}
    if(name==='speed'){fast=!fast;toolbar();return;}
    if(busy) return;
    if(name==='close'){ $('modal').close();return; }
    if(name==='guide'){guide();return;}
    if(name==='replay'){replay();return;}
    if(name==='restart'){
      if(sample){act('leave');return;}
      show('새 게임',`<p>현재 런을 끝내고 골목 테이블부터 시작할까요?</p><div class="buttons">${btn('close','계속하기','secondary')+btn('fresh','새로 시작','primary')}</div>`);return;
    }
    if(name==='journal'){
      show('전투 기록',journal.length?journal.slice().reverse().map((r,i)=>`<article><b>${C.TABLES[r.table].name} · ${r.hand+1}판 · #${journal.length-i}</b>
        <p>${r.dir?r.origin+' → ':''}${eventsText(r)}</p><span>팟 ${r.pot} · ${r.ev.name} ×${r.ev.mult} · 내 칩 ${signed(r.net)} · 금고 ${r.bank}</span></article>`).join(''):'<p>첫 공을 확정하면 이곳에 정산 기록이 쌓입니다.</p>');return;
    }
    if($('modal').open) $('modal').close();
    hint='';
    switch(name){
      case 'roll': spin();return;
      case 'accept': accept(+data.dir);return;
      case 'fresh': fresh();break;
      case 'practice': case 'again': practice();break;
      case 'leave':
        if(!sample) return;
        ({game:s,previous,mode,pick,unit,hint}=sample);sample=null;break;
      case 'suggest':
        if(editing()){
          const at=name=>s.wheel.findIndex(p=>label(p)===name);
          if(D.swap(s,at('9♥'),at('10♥'))) {pick=null;tone(760,.18);hint=changes().length?'하늘색 점이 표시된 두 칸의 이웃을 확인하세요.':'처음 배치로 돌아왔습니다.';}
        } break;
      case 'undo': D.undo(s);pick=null;break;
      case 'cancelPick': pick=null;break;
      case 'mode': mode=data.mode; D.setBets(s,[]);break;
      case 'unit': unit=+data.unit;break;
      case 'bet': pickArea(data.area,subtract);break;
      case 'clear': D.setBets(s,[]);break;
      case 'remove': {
        const bets=copy(s.bets), last=bets.at(-1);
        if(last){last.stake-=unit;if(last.stake<=0) bets.pop();D.setBets(s,bets);} break;
      }
      case 'repeat':
        if(!D.setBets(s,previous)) hint='지금은 같은 금액을 걸 수 없습니다. 다른 구역을 골라 보세요.';
        else if((mode==='split' && (previous.length!==2 || previous[0].stake!==Math.ceil(maxBet()/2) || staked()!==maxBet()))
          || (mode==='single' && (previous.length!==1 || staked()!==maxBet()))) mode='custom';
        break;
      case 'next':
        if(pick!=null){$('status').textContent='두 번째 카드를 선택하거나 선택을 취소하세요.';return;}
        D.next(s);lastSpin=null;break;
      case 'offer': if(D.pick(s,+data.offer)){previous=[];fanfare();}break;
      default:return;
    }
    render();
  }
  document.addEventListener('click',e=>{
    const pocket=e.target.closest('[data-pocket]');
    const el=e.target.closest('[data-act]');
    if(pocket) place(+pocket.dataset.pocket);
    else if(el&&!el.disabled) act(el.dataset.act,el,e.shiftKey);
  });
  document.addEventListener('contextmenu',e=>{
    const el=e.target.closest('[data-area]');
    if(el){e.preventDefault();act('bet',el,true);}
  });
  document.addEventListener('keydown',e=>{
    if(e.altKey||e.ctrlKey||e.metaKey||$('modal').open) return;
    const slot=e.target.closest('[data-pocket]');
    if(slot&&['Enter',' '].includes(e.key)){e.preventDefault();if(!e.repeat)place(+slot.dataset.pocket);return;}
    if(e.key==='Escape'&&pick!=null){act('cancelPick');return;}
    if(e.code==='Space'){
      e.preventDefault();if(busy||e.repeat||sample?.resolved)return;
      if(s.phase==='bet')act('roll');
      else if(s.phase==='landed')act('accept',{dataset:{dir:0}});
      else if(s.phase==='result')act('next');
    } else if(s.phase==='landed'&&['ArrowLeft','ArrowRight'].includes(e.key)){
      e.preventDefault();if(!e.repeat)act('accept',{dataset:{dir:e.key==='ArrowLeft'?-1:1}});
    }
  });
  function mark(el,on) {
    if(busy||!el) return;
    const data=el.dataset;
    const o=s.offers[+data.offer];
    const ids=o?.data.ids||[o?.data.id];
    const [type,key]=data.area?.split('-')||[];
    $('wheel').querySelectorAll('.pocket').forEach((cell,i)=>{
      const p=s.wheel[i];
      const preview=type&&C.isOpen(s.wheel,s.closed,i)&&(p.kind==='joker'||p.kind==='card'&&C.inArea({type,key:type==='color'?key:+key},p.rank,p.suit));
      cell.classList.toggle('peek',!!on&&(+data.dest===i||ids.includes(p.id)||preview));
    });
  }
  for(const kind of ['mouseover','focusin','mouseout','focusout']) {
    $('actions').addEventListener(kind,e=>mark(e.target.closest('[data-dest],[data-offer],[data-area]'),kind==='mouseover'||kind==='focusin'));
  }
  render();
})();
