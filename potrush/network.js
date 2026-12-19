'use strict';
// Keep the authoritative board separate from the mutable replay. A poll
// can arrive halfway through a card animation or while a player is choosing.
let net=null;
const networkTurn=frame=>(frame.round-1)*4+frame.turn;
function netBusy(){
  return !!net&&(net.lobby||net.pending||net.data.submitted||!!net.revealing);
}
// Ordinary previews remain local and editable. A declared combo is already
// committed, even while the room is waiting for the last player's chip.
function canPreviewWhileWaiting(){
  return !!net?.data&&!net.revealing&&net.data.phase==='chip'&&
    (net.pending||net.data.submitted)&&!net.data.myDeclaration?.chain&&!selection?.chain&&g.phase==='bet'&&needLock();
}
function onlineHuman(seat){
  return !!net?.data?.humans[seat];
}
function recordOnline(){
  if(net?.data?.phase!=='end'||net.recorded)return [];
  net.recorded=true;
  // A reload creates a new game object, even for a completed match.
  const key='pot-rush.finished.v1',id=net.id+':'+net.data.names[0];
  try{if(sessionStorage.getItem(key)===id)return []}catch{}
  const unlocked=Album.record(net.data.game);
  try{sessionStorage.setItem(key,id)}catch{}
  return unlocked;
}
function resetNetwork(){
  if(!net)return;
  recordOnline();
  clearInterval(net.timer);net=null;
  for(const id of ['hand','chips','tactics','lineup'])$(id).inert=false;
}
function clearOnlineTable(){
  epoch++;playing=fast=false;
  resetNetwork();resetStage();tension(0);
  Coach.reset(false);
  rewards=[];recap='';
}
function onlineLobby(){
  clearOnlineTable();
  net={lobby:true};
  $('chainBar').hidden=true;$('intel').hidden=false;
  $('intel').textContent='친구 대전 · 대기실 열기';
  $('commit').disabled=true;
  for(const id of ['hand','chips','tactics','lineup'])$(id).inert=true;
  message('대기실','친구가 들어오면 방장이 대전을 시작할 수 있어요.');
}
function offlineReturn(){
  resetNetwork();
  defaultMatch();Modes.open(true);
}
function renderNetStatus(){
  const el=$('netStatus'),d=net?.data;
  if(!el||!d)return;
  const left=Math.max(0,Math.ceil((d.deadline-Date.now())/1000));
  // The declaration buttons replace the usual status strip. Keep a live
  // timer and room link in the same place when a declaration is available.
  const clock=$('intel').hidden&&$('chainBar').querySelector('.linkInfo');
  if(clock){
    clock.textContent=left?left+'초':'…';
    clock.setAttribute('aria-label','대전 정보 · '+left+'초 남음');
    clock.classList.toggle('urgent',left<=10);
  }
  let label;
  if(net.revealing)label='카드 공개 중';
  else if(d.phase==='end')label='대전 종료';
  else label=(d.phase==='chip'?'칩':'카드')+' '+d.ready+'/'+d.needed+' · '+(left?left+'초':'동기화 중');
  // During the last two decisions, use the same public information as
  // solo Classic. Keep the live timer and ready count visible alongside it.
  const forecast=!net.revealing&&g.phase==='bet'&&((g.turn===3&&g.locked)||(g.turn===4&&!g.locked));
  // A final-turn redirect competes with the timer for the same narrow strip.
  // Keep the live clock visible, replacing only the room code while choosing.
  const offer=d.phase==='card'&&!netBusy()&&g.options.reroute&&g.locked&&g.turn===4;
  const prefix=offer?movementHint():d.code;
  const text=forecast?label:prefix+' · '+label;
  if(forecast&&!$('netChips')){
    const counts=paths().fixed;
    const chips=document.createElement('span');
    chips.id='netChips';chips.className='hint';
    chips.innerHTML=(g.locked?'다음':'이번')+' '+counts.map((v,i)=>'<span aria-label="'+potNames[i]+' 칩 '+v+'명">'+chip(i)+v+'</span>').join('');
    el.before(chips);
  }
  if(el.textContent!==text)el.textContent=text;
  el.classList.toggle('urgent',!!d.deadline&&!net.revealing&&!d.submitted&&left<=10);
}
// The primary pair sets initiative even if a brake changes its pot value.
function netCombo(b){
  if(!b.chain?.full)return comboLabel(b)+' · '+handName(b);
  return comboLabel(b)+' '+Rush.size(b)+'장'+(b.chain.kind==='twoPair'?' · '+b.card.value+' 선택':'');
}
function renderNetState(){
  renderNetStatus();
  if(!net?.data||g.phase!=='bet'||net.revealing)return;
  const locked=netBusy(),preview=canPreviewWhileWaiting();
  $('hand').inert=locked&&!preview;
  $('chips').inert=$('tactics').inert=locked;
  $('commit').disabled=locked||!complete();
  if(!locked)return;
  const what=needLock()?'칩':'카드';
  $('commit').textContent=what+(net.pending?' 전송 중…':' 제출 완료');
  if(preview){
    const s=selection;
    let text='카드를 미리 고를 수 있어요.';
    if(s.card){
      text='<b>'+handName(s)+'</b>';
      if(s.pot!==null)text+=' · '+potNames[s.pot]+' 팟 '+previewText(s);
      else{
        // A reconnected seat does not receive its hidden target before reveal.
        // Avoid suggesting other pots are open while that chip is sealed.
        for(const el of $('pots').querySelectorAll('.preview'))el.hidden=true;
        text+=' · 칩 공개 후 합계 표시';
      }
      text+='<span class="nextHand">칩 공개 후에도 카드를 바꿀 수 있어요.</span>';
    }
    message(net.pending?'칩 전송 중':'상대 칩 대기',text);
  }else if(needLock()){
    const declaration=net.data.myDeclaration||selection;
    message(net.pending?'선택 전송 중':'상대 칩 대기',netCombo(declaration)+(declaration.chain?.full?'':' 확정'));
  }else if(net.pending)message('카드 전송 중','선택을 확인하고 있어요.');
  else if(selection.chain?.full)message('카드 확정',netCombo(selection)+' · '+(net.data.needed-net.data.ready)+'명 대기');
  else message('카드 확정',(selection.card?'<b>'+handName(selection)+'</b> · ':'')+
    (g.options.reroute&&Rush.canReroute(g)&&selection.pot!==g.locked[0].pot&&selection.card?potNames[selection.pot]+' 우회 · ':'')+
    '상대 <b>'+(net.data.needed-net.data.ready)+'명</b>의 카드를 기다려요.');
}
function sendOnline(){
  if(!net?.data||netBusy()||g.phase!=='bet')return;
  net.pending=true;
  refresh();
  if(!Online.send(needLock()?'lock':'bid',selection))onlineError('다시 연결한 뒤 제출해 주세요.');
}
function onlineError(text){
  if(!net?.data)return;
  net.pending=false;
  if(g.phase!=='bet'||net.revealing)return;
  refresh();sound(7);
  $('phase').textContent='제출 실패';$('message').textContent=text;
}
function onlineUpdate(data){
  const id=data.code+':'+data.match;
  if(net?.id!==id){
    clearOnlineTable();
    net={id,data,step:'',done:0,revealing:0,pending:false,timer:setInterval(renderNetStatus,500)};
    if(data.resumed){
      net.done=data.phase==='end'?8:data.turn-1;
      Online.ack(net.done);
    }
  }
  if(data.revision<net.data.revision)return;
  const rosterChanged=names.some((name,i)=>name!==data.names[i]);
  names=data.names.slice();
  const changed=net.pending||net.data.submitted!==data.submitted||rosterChanged||
    (data.submitted&&(net.data.ready!==data.ready||net.data.needed!==data.needed));
  net.pending=false;net.data=data;
  if(net.revealing)return;
  if(net.step===data.turn+':'+data.phase){
    // Preserve the exact hand references and focus on a normal poll.
    if(changed&&g.phase==='bet'){players();refresh()}
    else renderNetStatus();
    return;
  }
  presentOnline();
}
function presentOnline(recapMine=''){
  const d=net.data;
  // A deadline can advance the table while the trap picker is open.
  if(dialog.open&&dialog.dataset.panel==='gaugeAttack')dialog.close();
  const frame=d.frames.find(f=>networkTurn(f)>net.done);
  if(frame){
    net.revealing=networkTurn(frame);
    // History may expose finished turns only, plus the current reveal as
    // each event is played. The server's next hand stays off the board.
    g={...frame,mode:'online',history:[...d.game.history.slice(0,net.revealing-1),frame.history.at(-1)]};
    // Frames can arrive in a batch after a reconnect. Reconstruct the public
    // pre-reveal counts independently of the last turn rendered in this tab.
    if(g.options.handTax)publicSizes=g.players.map(p=>p.hand.length+Rush.size(g.queue.find(b=>b.seat===p.seat)));
    playing=true;fast=d.turn>net.revealing+1;
    clearChoice();Mood.clear();modeHeader();players();showOrder();
    if(!fast)Pulse.play('deal');
    playTurn(epoch);
    return;
  }
  // net.step belongs to this room and match. A new turn, reconnect,
  // replay or rematch must never pick a card on the player's behalf.
  const keepPreview=d.phase==='card'&&!d.submitted&&net.step===d.turn+':chip'&&!net.revealing;
  const previewId=keepPreview?selection.card?.id:undefined;
  const secondId=keepPreview?selection.second?.id:undefined;
  const thirdId=keepPreview?selection.third?.id:undefined;
  net.step=d.turn+':'+d.phase;
  g=d.game;g.mode='online';
  if(d.phase==='end'){
    modeHeader();
    clearInterval(net.timer);
    // The replay stops after the last card. Only the server settles the
    // largest-hand penalty, so use its rank and fee for the final recap.
    if(g.options.handTax)recap=Insight.summary(g,g.history.at(-1),names,potNames);
    rewards=recordOnline();
    if(!fast)Pulse.play(Rush.rank(g,0)===1?'win':'lose');
    endBoard();
    return;
  }
  beginBet(previewId,secondId,!d.resumed,thirdId);
  if(d.myDeclaration){
    // A reconnect can restore just the reserved trap. Ordinary cards may
    // still be previewed until reveal, unlike a declared combo.
    const {card,second,pot,chip,chain,attack}=d.myDeclaration;
    Object.assign(selection,{chip,pot,attack});
    if(chain){
      const inHand=c=>g.players[0].hand.find(a=>a.id===c.id);
      Object.assign(selection,{card:inHand(card),second:inHand(second),
        chain:{...chain,proof:chain.proof.map(inHand)}});
    }
    refresh();
  }
  if(d.phase==='card'){Pulse.play('lock');showLinkedChips()}
  if(recapMine&&d.phase==='chip'&&!d.submitted){
    const nextRound=d.turn===5;
    const carried=g.pots.reduce((n,p)=>n+(p.carriedCount||0),0);
    if(nextRound)banner('rise','ROUND 2',g.options.keepCards?'팟 '+carried+'장 남음 · '+(g.traps?.length?'덫 효과 포함':'합계는 0부터'):
      g.options.refill?'남은 카드에 새 카드 한 장을 더해요.':g.options.reserve?'남겨 둔 '+cardName(g.players[0].hand[0])+' + 새 카드 4장':'칩과 카드를 새로 받았어요.',1450);
    const paid=g.history.at(-1)?.trapRewards?.find(r=>!r.seat);
    if(paid)message(potNames[paid.pot]+' 덫','<span class="trapPayout'+(paid.amount?' credited':'')+'">'+Insight.rewardText(paid)+'</span>');
    else message(recapMine,nextRound?'2라운드 시작 · 칩을 고르세요.':'다음 칩을 고르세요.');
  }
}
function finishNetworkFrame(recapMine){
  if(!net?.revealing||g.mode!=='online'||net.revealing!==networkTurn(g))return;
  net.done=net.revealing;net.revealing=0;
  Online.ack(net.done);
  presentOnline(recapMine);
}
