'use strict';
// One tab owns one seat. Only the room code is shareable. The private seat
// token stays out of URLs, DOM, game snapshots, persisted scores and logs.
const Online=(()=>{
  const storeKey='pot-rush.seat.v1';
  const validCode=code=>typeof code==='string'&&/^[A-Z0-9]{6}$/.test(code);
  const validName=name=>typeof name==='string'&&/^[가-힣a-zA-Z0-9]{1,7}$/.test(name);
  const localFile=()=>!!window.RUSH_FILES||!/^https?:$/.test(location.protocol);
  let session=null,room=null,after=0,flight=null,pollTimer,toastTimer,errors=0;
  let showing='',panelKey='',allowSave=true;

  function readSeat(){
    try{
      const s=JSON.parse(sessionStorage.getItem(storeKey));
      if(validCode(s?.code)&&typeof s.token==='string'&&s.token&&validName(s.name))return s;
    }catch{allowSave=false}
    return null;
  }
  function saveSeat(){
    try{
      if(!session)sessionStorage.removeItem(storeKey);
      else sessionStorage.setItem(storeKey,JSON.stringify({...session,after}));
    }catch{allowSave=false}
  }
  function active(){return !!room}
  function info(){return localFile()?'웹에서 방 만들기':room?'방 '+room.code:readSeat()?'대전 재접속 가능':'방 만들기 · 코드 입장'}
  function ours(){return dialog.open&&dialog.dataset.panel==='online'}
  function toast(text){
    let el=$('onToast');
    if(!el){el=document.createElement('div');el.id='onToast';el.role='status';document.body.append(el)}
    el.textContent=text;
    clearTimeout(toastTimer);toastTimer=setTimeout(()=>el.remove(),4000);
  }
  function tell(text,bad=false){
    if(ours()&&$('onHint')){
      $('onHint').textContent=text;$('onHint').classList.toggle('on-bad',bad);
    }else toast(text);
  }
  function busy(lock){
    const el=$('onPanel');
    if(!el)return;
    el.inert=lock;
    el.setAttribute('aria-busy',String(lock));
  }
  function panel(kind,title,html){
    showing=kind;
    openModal('online',title,'<div id="onPanel">'+html+'<div id="onHint" role="status" aria-live="polite"></div></div>');
  }
  function reset(){
    clearTimeout(pollTimer);
    flight?.abort();flight=null;
    busy(false);
    session=room=null;after=errors=0;panelKey=showing='';
    saveSeat();$('onReturn')?.remove();
  }
  function exited(reason){
    const wasActive=active();
    reset();
    if(ours())dialog.close();
    if(wasActive)offlineReturn();
    if(reason)toast(reason);
  }
  function schedule(){
    clearTimeout(pollTimer);
    if(!room||!session||flight)return;
    const normal=document.hidden?5000:room.phase==='lobby'?1900:room.phase==='end'?3000:1550;
    pollTimer=setTimeout(()=>request('poll'),Math.min(16000,normal*2**Math.min(errors,3)));
  }
  function ack(turn){
    if(room&&Number.isInteger(turn)&&turn>after&&turn<=8){
      after=turn;saveSeat();
    }
  }
  function receive(data,ticket,resumed){
    const old=room;
    if(!old||old.match!==data.match){
      after=ticket.match===data.match&&Number.isInteger(ticket.after)?ticket.after:0;
    }
    session={code:data.code,token:ticket.token,name:ticket.name,match:data.match};
    if(!old||old.match!==data.match)saveSeat();
    const pendingErrors=errors;errors=0;
    // Keep only room metadata for the lobby. The game owns its own copy of
    // its private view; the raw network response never becomes global state.
    const {game,frames,myDeclaration,...meta}=data;
    room=meta;
    // Only public chip information belongs in the room panel. Never include
    // uncommitted choices or the private hand from the next frame.
    if(game){
      room.reserve=!!game.options.reserve;
      if(game.phase==='bet'&&!(game.locked&&game.turn===4)){
        room.chips=game.players.map(p=>p.chips.filter(c=>c!==game.locked?.[p.seat]?.chip));
      }
    }
    if(data.phase==='lobby'){
      if(old?.phase!=='lobby'){
        onlineLobby();
        roomPanel();
      }else if(ours()&&showing==='room'&&panelKey!==roomKey())roomPanel();
      if(pendingErrors)tell('다시 연결됐어요.');
      return;
    }
    if(!old||old.match!==data.match||old.phase==='lobby'){
      $('onReturn')?.remove();
      // A guest can miss the lobby between two polls on a quick rematch.
      // Dismiss the previous game's results or history before the timer starts.
      if(dialog.open)dialog.close();
      sound(0);
    }
    if(pendingErrors)tell('다시 연결됐어요.');
    onlineUpdate({...data,resumed});
    if(ours()&&showing==='room'&&panelKey!==roomKey())roomPanel();
  }
  async function request(action,extra={},seat=session){
    const auth=action==='create'||action==='join',resumed=action==='poll'&&!room;
    const passive=action==='poll'&&!resumed,leaving=action==='leave';
    const submit=action==='lock'||action==='bid';
    if(!auth&&!seat)return;
    if(flight){
      if(passive||(!flight.passive&&!leaving))return;
      flight.abort();
    }
    clearTimeout(pollTimer);
    const ctrl=new AbortController();
    ctrl.passive=passive;flight=ctrl;
    if(!passive)busy(true);
    const params={action,protocol:20,...extra};
    if(!auth)Object.assign(params,{code:seat.code,token:seat.token,match:room?.match??seat.match,after:room?after:seat.after||0});
    const timeout=setTimeout(()=>ctrl.abort(),leaving?4500:10500);
    let data,error;
    try{
      const res=await fetch('https://tjjmnjljhdtflzmnvvtb.supabase.co/functions/v1/potrush-room',{method:'POST',credentials:'omit',redirect:'error',
        cache:'no-store',signal:ctrl.signal,headers:{'Content-Type':'application/json'},body:JSON.stringify(params)});
      const json=await res.json().catch(()=>null);
      if(!json||typeof json!=='object'){
        error={text:'대전 서버가 있는 웹 버전에서만 방을 열 수 있어요.'};
      }else if(!res.ok||json.error){
        const msg=typeof json.error==='string'&&json.error.length<180&&!/[<>&]/.test(json.error)?json.error:'요청을 처리하지 못했어요.';
        error={text:msg,expired:!auth&&[401,404].includes(res.status)};
      }else if(!leaving&&(!validCode(json.code)||!Array.isArray(json.names)||!Array.isArray(json.humans)||
        !['lobby','chip','card','end'].includes(json.phase)||(auth&&typeof json.token!=='string'))){
        error={text:'대전 서버 응답을 확인할 수 없어요.'};
      }else data=json;
    }catch{
      error={text:ctrl.signal.aborted?'서버 응답이 늦어지고 있어요.':'연결을 확인한 뒤 다시 시도해 주세요.'};
    }finally{clearTimeout(timeout)}
    if(ctrl!==flight)return;
    flight=null;
    if(!passive)busy(false);
    if(leaving){
      exited(error&&!error.expired?'연결이 끊겨 이 기기에서만 나왔어요.':'방에서 나왔어요.');return;
    }
    if(error){
      if(error.expired){
        if(room)exited(error.text);
        else{reset();entry();tell(error.text,true)}
        return;
      }
      if(passive){
        if(++errors===1)tell('연결이 끊겼어요. 자동으로 다시 연결할게요.',true);
      }else if(submit)onlineError(error.text);
      else tell(error.text,true);
      schedule();return;
    }
    const ticket=auth?{code:data.code,token:data.token,name:extra.name}:seat;
    delete data.token;
    if(data.deadline&&Number.isFinite(data.serverTime))data.deadline+=Date.now()-data.serverTime;
    try{receive(data,ticket,resumed)}finally{schedule()}
  }
  function send(action,selection){
    if(!room||!['lock','bid'].includes(action))return;
    if(room.submitted||room.phase!==(action==='lock'?'chip':'card'))return;
    const args={turn:room.turn,chip:selection.chip,pot:selection.pot};
    if(action==='bid'||selection.chain){
      args.card=selection.card?.id;
      if(selection.second)args.second=selection.second.id;
    }
    if(action==='bid'&&!selection.chain&&selection.third)args.third=selection.third.id;
    // Chips never send ordinary card previews. For a declaration the server
    // validates every card at lock, then reuses that exact group at reveal.
    if(action==='lock'&&selection.chain){
      const {kind,pots,proof}=selection.chain;
      args.chain={kind,pots,proof:proof.map(c=>c.id)};
    }
    // A trap is a separate chip-phase choice. The server determines its
    // strength from the next pot state and debits the gauge at reveal.
    if(action==='lock'&&selection.attack&&room.protocol>=18){
      args.attack={kind:'trap',pot:selection.attack.pot};
    }
    if(action==='bid')Object.assign(args,{wait:!!selection.wait,power:!!selection.power});
    return request(action,args);
  }
  function leave(){
    if(!room){reset();if(ours())dialog.close();return}
    return request('leave');
  }
  function rematch(){
    if(!room)return open();
    if(room.phase!=='end'||!room.host)return roomPanel();
    roomPanel();
    return request('rematch');
  }

  function entry(invitation=''){
    if(localFile()){
      panel('file','친구 대전','<div class="on-hero">'+icon('people')+'<b>웹에서 함께 플레이</b></div>'+
        '<p>다운로드한 파일에서는 혼자 플레이할 수 있어요. 친구와 같은 게임 서버에 접속한 뒤 방을 만들고 코드를 공유하세요.</p>'+
        '<button class="action" id="onOkay">클래식으로 돌아가기</button>');
      $('onOkay').onclick=()=>Modes.classic();return;
    }
    const saved=readSeat();
    panel('entry','클래식 · 친구 대전',
      (saved?'<button id="onRecover" class="on-recover">'+icon('history')+'<span><b>'+saved.code+' 다시 연결</b><small>'+saved.name+'의 자리로 돌아가요.</small></span></button>':'')+
      '<div class="on-tabs options"><button id="onNew" class="opt" aria-pressed="true">방 만들기</button><button id="onFind" class="opt" aria-pressed="false">코드로 입장</button></div>'+
      '<form id="onForm" autocomplete="off">'+
        '<label class="on-field">닉네임<input id="onName" maxlength="7" placeholder="한글 · 영문 · 숫자 1~7자" autocomplete="off" spellcheck="false" required></label>'+
        '<div id="onCreate" class="on-rules">'+chip(3)+' 클래식 4인전 · 4턴씩 두 라운드</div>'+
        '<label class="on-field" id="onJoin" hidden>방 코드<input id="onCode" autocapitalize="characters" autocomplete="off" placeholder="코드 6자리" maxlength="6" spellcheck="false"></label>'+
        '<p class="on-sub" id="onDesc">두 명부터 시작할 수 있어요. 빈자리는 AI가 채워요.</p>'+
        '<button id="onGo" type="submit" class="action">방 만들기</button>'+
      '</form><button id="onClassic" class="textbtn">클래식으로 돌아가기</button>');
    $('onClassic').onclick=()=>Modes.classic();
    let creating=true;
    function tab(newRoom){
      creating=newRoom;$('onCreate').hidden=!creating;$('onJoin').hidden=creating;
      $('onNew').setAttribute('aria-pressed',String(creating));$('onFind').setAttribute('aria-pressed',String(!creating));
      $('onGo').textContent=creating?'방 만들기':'입장하기';
      $('onDesc').textContent=creating?'두 명부터 시작할 수 있어요. 빈자리는 AI가 채워요.':'친구와 같은 웹 주소에서 방 코드를 입력하세요.';
      $('onCode').required=!creating;tell('');
    }
    if(invitation){
      tab(false);
      $('onCode').value=invitation;
      $('onDesc').textContent='초대받은 방 코드예요. 닉네임을 정한 뒤 입장하세요.';
    }
    if(saved){
      $('onName').value=saved.name;
      $('onRecover').onclick=()=>request('poll',{},saved);
    }
    $('onNew').onclick=()=>tab(true);$('onFind').onclick=()=>tab(false);
    $('onCode').oninput=e=>e.target.value=e.target.value.toUpperCase().replace(/[^A-Z0-9]/g,'');
    $('onForm').onsubmit=e=>{
      e.preventDefault();
      const name=$('onName').value.trim(),code=$('onCode').value.trim().toUpperCase();
      if(!validName(name)){tell('닉네임은 한글, 영문, 숫자만 1~7자로 입력해 주세요.',true);$('onName').focus();return}
      if(name==='나'||/^AI[1-6]$/i.test(name)){tell('게임에서 쓰는 이름이에요. 다른 닉네임을 골라 주세요.',true);$('onName').focus();return}
      if(!creating&&!validCode(code)){tell('방 코드 6자리를 확인해 주세요.',true);$('onCode').focus();return}
      if(!creating&&code===saved?.code&&name===saved.name)return request('poll',{},saved);
      tell('연결 중…');request(creating?'create':'join',creating?{n:4,name}:{code,name});
    };
    if(!allowSave)tell('이 탭에서 저장을 허용해야 새로고침 후 다시 연결돼요.');
  }
  function roomKey(){return JSON.stringify([room.match,room.turn,room.phase,room.host,room.hostSeat,room.names,room.humans,!!net?.revealing])}
  async function copyInvite(link){
    const value=link?location.origin+location.pathname+'#room='+room.code:room.code;
    const button=$(link?'onLink':'onCopy');
    try{
      await navigator.clipboard.writeText(value);
      if(button.isConnected)tell(link?'초대 링크를 복사했어요.':'방 코드를 복사했어요.');
    }catch{
      // HTTP LAN pages do not generally have access to the Clipboard API.
      if(!button.isConnected)return;
      const target=$('onHint'),field=document.createElement('input');
      field.type='text';field.readOnly=true;field.value=value;
      field.setAttribute('aria-label',link?'초대 링크':'방 코드');
      target.textContent='아래 내용을 직접 복사해 주세요.';
      target.append(field);field.focus();field.select();
    }
  }
  function roomPanel(){
    if(!room)return entry();
    $('onReturn')?.remove();
    panelKey=roomKey();
    const lobby=room.phase==='lobby',end=room.phase==='end',people=room.humans.filter(Boolean).length;
    const seats=room.names.map((name,i)=>{
      const human=room.humans[i];
      const label=!human&&lobby?'빈자리':validName(name)?name:(human?'친구':'AI '+(i+1));
      const owner=i===0?room.host:room.hostSeat===i;
      const subtitle=i===0?(owner?'나 · 방장':'나'):owner?'방장':human?'참가 중':lobby?'시작하면 AI 참가':'AI';
      const remaining=room.chips?.[i];
      const rack=remaining?'<span class="on-chips" aria-label="'+remaining.map(k=>potNames[k]).join(' ')+'">'+remaining.map(k=>chip(k)).join('')+'</span>':'';
      return '<div class="on-seat '+(human?'human':'cpu')+'">'+
        (owner?icon('crown'):icon(human?'people':'cards'))+
        '<span><b>'+label+'</b><small>'+subtitle+'</small>'+rack+'</span></div>';
    }).join('');
    let hint,primary,enabled=true;
    if(lobby){
      hint=people<2?'친구를 한 명 이상 초대해 주세요.':room.host?'빈자리는 AI가 채워요.':'방장이 시작하면 자동으로 입장해요.';
      primary=room.host?'대전 시작':'시작 대기 중';enabled=room.host&&people>=2;
    }else if(end){
      hint=room.host?'같은 방에서 다시 시작할 수 있어요.':'방장이 재대결을 열면 대기실로 이동해요.';
      primary=room.host?'재대결 준비':'결과 보기';
    }else{
      hint='칩 90초 · 카드 60초 후에는 AI가 대신 내요.';
      primary='테이블로 돌아가기';
    }
    const local=/^(localhost|127(?:[.]\d+){3}|0[.]0[.]0[.]0|\[::1\])$/i.test(location.hostname);
    const invite=lobby&&!local;
    const subtitle=room.chips?(room.phase==='card'?'다음 턴에 남는 칩':'현재 보유한 칩'):'참가자 '+people+'명 · AI '+(room.n-people)+'명';
    panel('room',lobby?'친구 대전 대기실':'클래식 · 친구 대전',
      '<div class="on-invite"><div><span>방 코드</span><b id="onInvite">'+room.code+'</b></div>'+
      '<div class="on-share"><button id="onCopy" class="minor">코드 복사</button>'+
      (invite?'<button id="onLink" class="minor">링크 복사</button>':'')+'</div></div>'+
      (lobby?'<p class="on-sub">'+(local?'친구에게 서버의 LAN 주소와 방 코드를 알려 주세요.':'링크로 접속하면 코드가 입력돼요.')+'</p>':'')+
      '<div class="on-caption"><b>'+room.n+'인전</b><span>'+subtitle+'</span></div>'+
      '<div class="on-seats">'+seats+'</div>'+
      '<div class="on-rules">'+chip(3)+(room.protocol===20?' 투페어는 4장을 내고 숫자 하나를 골라요.':
        room.protocol===19?' 같은 무늬로 2~3장 연속 · 횟수 제한 없음':
        room.protocol===18?' 덫 2칸 · 브레이크 4칸 · 우회 1회':
        room.protocol===14?' 라운드당 콤보 2회 · 한 판에 우회 1회':
        room.protocol===13?' 6장 시작 · 매 턴 1장 보충 · 두 장 내기':' 칩 공개 · 팟 바꾸기 · 늦게 내기'+(lobby||room.reserve?' · 한 장 남기기':''))+'</div>'+
      (!lobby&&!end&&g.mode==='online'&&!net?.revealing?gaugeAttackDetails():'')+
      (room.phase==='card'&&g.mode==='online'&&!net?.revealing?openChains(claimsPublic()):'')+
      '<p class="on-sub">'+hint+'</p>'+
      '<div class="on-ops"><button class="minor" id="onLeave">나가기</button><button class="action" id="onPrimary" '+(enabled?'':'disabled')+'>'+primary+'</button></div>');
    $('onCopy').onclick=()=>copyInvite(false);
    if(invite)$('onLink').onclick=()=>copyInvite(true);
    $('onLeave').onclick=()=>{
      if(!lobby&&!end){
        $('onLeave').textContent='나가기 확정';
        tell('나가면 AI가 이 자리를 대신해요. 계속하려면 테이블로 돌아가세요.',true);
        $('onLeave').onclick=leave;
      }else leave();
    };
    $('onPrimary').onclick=()=>{
      if(lobby&&enabled)request('start');
      else if(end&&room.host)request('rematch');
      else if(end&&g?.phase==='end'&&!playing)results();
      else dialog.close();
    };
    if(!allowSave)tell('이 탭에서 저장을 허용해야 새로고침 후 다시 연결돼요.');
  }
  function open(){
    if(room)roomPanel();else entry();
    busy(!!flight&&!flight.passive);
  }

  document.addEventListener('close',e=>{
    if(e.target!==dialog||dialog.open||room?.phase!=='lobby'||$('onReturn'))return;
    const button=document.createElement('button');
    button.id='onReturn';button.textContent='대기실 열기 · '+room.code;button.onclick=open;
    document.body.append(button);
  },true);

  // Opening the link only prefills the form. Joining still requires an
  // explicit action. Strip the invite after opening so reload can resume.
  function openInvitation(){
    if(localFile()||room||flight)return;
    const match=/^#room=([A-Z0-9]{6})$/i.exec(location.hash);
    if(!match)return;
    entry(match[1].toUpperCase());
    $('onName').focus({preventScroll:true});
    try{window.history.replaceState(window.history.state,'',location.pathname+location.search)}catch{}
  }
  window.addEventListener('load',openInvitation,{once:true});
  window.addEventListener('hashchange',openInvitation);

  // Never create, join or reconnect just because the site was opened.
  document.addEventListener('visibilitychange',()=>{
    if(room&&!document.hidden&&!flight)request('poll');
  });
  return {open,active,send,leave,rematch,ack,info};
})();
