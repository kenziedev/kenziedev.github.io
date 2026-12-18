'use strict';
// A run saves the chosen path and the current encounter, never a partially
// played deck. Old checkpoints keep their v1.1 map, perks and dealing rules.
const Runs=(()=>{
  const storageKey='potrush.runs.1.rogue';
  const potColors=['빨강','초록','파랑'];
  const difficulties=['쉬움','보통','어려움'];
  const places=['불씨의 항구','두 갈래 고개','수정 동굴','혼돈의 왕좌'];
  const targets=[3,2,2,1],sizes=[4,5,6,6],strength=[0,1,1,2];
  const outcomes=new WeakMap();
  let memory=null,durable=true;
  function read(){
    let data=memory;
    if(durable)try{data=localStorage.getItem(storageKey)}catch{durable=false}
    try{return JSON.parse(data||'null')}catch{return null}
  }
  function write(s){
    memory=JSON.stringify(s);
    if(durable)try{localStorage.setItem(storageKey,memory)}catch{durable=false}
  }
  const note=()=>durable?'':'<p class="run-note">저장이 차단되어 이 탭을 닫으면 기록이 사라져요.</p>';
  const integer=(x,max)=>Number.isInteger(x)&&x>=0&&x<=max;
  const newRun=()=>({id:Date.now().toString(36)+'-'+Math.floor(Math.random()*4294967296).toString(36),
    version:2,step:0,retries:1,path:[]});
  function checkpoint(){
    const s=read();
    if(!s||typeof s.id!=='string'||!/^[a-z0-9-]{2,32}$/.test(s.id)||
      (s.version!=null&&s.version!==2)||!integer(s.step,3)||!integer(s.retries,1)||!Array.isArray(s.path)||
      !s.path.every(v=>integer(v,1))||s.path.length>s.step||s.path.length<Math.max(0,s.step-1))return null;
    return s;
  }
  // Keep map generation on its own stream. Each new fork pairs unlike tactics:
  // change the play order, earn charge, then choose stronger or reusable brakes.
  function routes(s){
    let seed=12345;
    for(const c of s.id)seed=Math.imul(seed^c.charCodeAt(0),16777619)>>>0;
    const roll=n=>Math.floor(n*((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296));
    function shuffle(xs){
      const a=xs.slice();
      for(let i=a.length-1;i>0;i--){const j=roll(i+1);[a[i],a[j]]=[a[j],a[i]]}
      return a;
    }
    const bonus=s.version===2
      ? [['ambush','prism'],['trace','patience'],['cool','recycle']].flatMap(shuffle)
      : shuffle(['heart','boost','cool','tiny','green','last','royal','lucky','wild']);
    const traits=shuffle(['ice','low','mirror','treasure','magnet','dark']);
    return places.map((_,i)=>{
      const colors=shuffle([0,1,2]);
      return [0,1].map((_,j)=>({
        perk:i?bonus[2*(i-1)+j]:null,
        trait:i===0?'volcano':i===3?'chaos':traits[2*(i-1)+j],
        pot:colors[j]
      }));
    });
  }
  const perks=(s,map)=>s.path.map((p,i)=>map[i+1][p].perk);
  const seedFor=s=>['rogue',s.id,s.step,s.path.join('')+'x'+s.retries].join('.');
  const goal=g=>g?.mode==='rogue'?targets[Number(g.seed?.split('.')[2])]:undefined;
  function label(g){
    if(g?.mode!=='rogue')return '';
    const step=Number(g.seed?.split('.')[2]);
    return step===3?'보스 4/4':'도전 '+(step+1)+'/4';
  }
  // A saved route can recreate a deal. Only this open table can resume a turn.
  const liveTable=(s,game)=>s&&game?.mode==='rogue'&&game.phase!=='end'&&game.seed===seedFor(s);
  function info(mode,game){
    if(mode!=='rogue')return '';
    const s=checkpoint();
    if(!s)return '혼자 도전';
    if(liveTable(s,game))return game.phase==='break'?'1라운드 결과':game.turn+'턴 이어하기';
    return (s.step+1)+'관문 '+(s.path.length<s.step?'경로 선택':'첫 턴부터');
  }
  function begin(s,acquired=false){
    const map=routes(s),tile=map[s.step][s.path.at(-1)??0];
    const options={blind:true,wait:true,fake:true,gauge:true,powers:true,hero:'panda',
      special:true,specialId:tile.trait,specialPot:tile.pot,reserve:s.version===2,
      overtime:s.version!==2,carry:s.step>=2,perks:perks(s,map)};
    write(s);
    sound(0);
    launchMatch({mode:'rogue',n:sizes[s.step],level:strength[s.step],seed:seedFor(s),options});
    // The first selection naturally replaces this notice with its own preview.
    if(acquired){
      const perk=Rush.perks[tile.perk];
      message('강화 획득','<b>'+perk.name+'</b> · '+perk.desc);
    }
  }
  function track(step){
    return '<div class="run-track">'+['항구','고개','동굴','왕좌'].map((v,i)=>
      '<span class="'+(i<step?'passed':i===step?'here':'')+'"'+(i===step?' aria-current="step"':'')+'>'+
      (i<step?icon('tick'):i===3?icon('crown'):'')+v+'</span>').join('')+'</div>';
  }
  const tileText=t=>potColors[t.pot]+' 팟 · '+Rush.traits[t.trait].name;
  function combo(key,buffs){
    if(key==='trace'&&buffs.includes('prism'))return '프리즘으로 먼저 놓고 충전';
    if(key==='patience'&&buffs.includes('ambush'))return '매복으로 3턴부터 충전 가능';
    if(key==='recycle'&&(buffs.includes('trace')||buffs.includes('patience'))){
      return (buffs.includes('trace')?'잔상':'숨 고르기')+'와 함께 발동하면 즉시 완충';
    }
    return '';
  }
  function pathButton(t,i,buffs){
    const perk=Rush.perks[t.perk],hint=combo(t.perk,buffs);
    return '<button id="run-path-'+i+'" class="run-path">'+
      '<strong>'+perk.name+'</strong><span>'+perk.desc+'</span>'+
      (hint?'<small>'+hint+'</small>':'')+
      '<span class="run-cost"><b>'+chip(t.pot)+tileText(t)+'</b>'+
      (t.trait==='chaos'?'':'<span>'+Rush.traits[t.trait].desc+'</span>')+'</span></button>';
  }
  function rogueScreen(s,saved,live){
    const step=s.step,choice=step>s.path.length;
    const map=routes(s),tile=map[step][s.path.at(-1)??0],buffs=perks(s,map);
    const goal=step===3?'우승 시 완주':targets[step]+'위 이내 통과';
    return '<div class="run-heading '+(step===3?'boss':'route')+'"><b>'+places[step]+'</b><span>'+
      sizes[step]+'인전 · '+difficulties[strength[step]]+' · '+goal+'</span></div>'+track(step)+
      (live?'<button class="action" id="run-resume">'+(live.phase==='break'?'1라운드 결과로 돌아가기':
        live.round+'라운드 '+live.turn+'턴으로 돌아가기')+'</button>':
        saved&&!choice?'<p class="run-note">경로와 강화는 유지돼요. 턴 진행 상황은 저장되지 않아요.</p>'+
          '<button class="action" id="run-start">'+(step+1)+'관문 첫 턴부터 시작</button>':'')+
      (choice?'<h3>어느 길로 갈까요?</h3><p class="run-note">'+
        (step===3?'혼돈 팟은 턴마다 기본 한도가 0, +3, −2, +1만큼 변해요. 현재 합계보다 최소 1 높아요.':
          '강화는 끝까지 유지돼요. 길을 고르면 해당 팟으로 관문을 시작해요.')+'</p>'+
        '<div class="run-paths">'+map[step].map((t,i)=>pathButton(t,i,buffs)).join('')+'</div>':
        '<div class="run-tile">'+chip(tile.pot)+'<div><b>'+tileText(tile)+'</b><span>'+Rush.traits[tile.trait].desc+'</span></div></div>')+
      (buffs.length?'<details class="run-perks"><summary>보유 강화 · '+buffs.map(k=>Rush.perks[k].name).join(' / ')+'</summary>'+
        buffs.map(k=>'<p><b>'+Rush.perks[k].name+'</b> · '+Rush.perks[k].desc+'</p>').join('')+'</details>':'')+
      (!saved?'<p>판다와 함께 네 관문을 돌파하세요. 관문을 통과할 때마다 다음 길과 강화를 함께 골라요.</p>':'')+
      (s.version!==2?'<p class="run-note">이전 도전은 기존 패 4장과 연장전 규칙으로 이어집니다.</p>':
        step===0?'<p class="run-note">매 라운드 5장 중 4장을 내요. 공동 순위도 통과로 인정해요.</p>':'')+
      '<p class="run-note">재도전 '+s.retries+'회 남음'+(step>=2?' · 1라운드의 팟을 이월해요.':' · 3관문부터 팟이 이월돼요.')+'</p>'+
      (saved?'':'<button class="action" id="run-start">첫 관문 시작</button>');
  }
  function open(mode,game){
    if(mode!=='rogue')return;
    const existing=checkpoint(),s=existing||newRun();
    const live=liveTable(existing,game)?game:null;
    openModal(mode,'로그라이크',rogueScreen(s,!!existing,live)+note()+
      (live?'<button class="minor" id="run-restart">이 관문 처음부터</button>':'')+
      '<div class="run-links"><button class="textbtn" id="run-menu">모드 목록</button>'+
      (existing?'<button class="textbtn" id="run-reset">새 도전</button>':'')+'</div>');
    $('run-menu').onclick=()=>Modes.open();
    // A menu in an older tab must not overwrite a newer path or a new run.
    const current=()=>seedForOrNull(checkpoint())===seedForOrNull(existing);
    const back=()=>open(mode,game);
    if(live){
      $('run-resume').onclick=()=>live.phase==='break'?results():dialog.close();
      $('run-restart').onclick=()=>{
        openModal(mode,'관문 재시작','<p>이번 관문의 손패, 팟, 점수를 초기화하고 <b>'+(s.step+1)+'관문 첫 턴</b>부터 다시 할까요? 선택한 경로와 강화는 유지돼요.</p>'+
          '<div class="options"><button id="run-cancel" class="opt">취소</button><button id="run-confirm" class="opt">관문 재시작</button></div>');
        $('run-cancel').onclick=back;
        $('run-confirm').onclick=()=>current()?begin(s):back();
      };
    }
    if($('run-start'))$('run-start').onclick=()=>current()?begin(s):back();
    if(s.path.length<s.step){
      [0,1].forEach(i=>$('run-path-'+i).onclick=()=>current()?begin({...s,path:[...s.path,i]},true):back());
    }
    if(existing)$('run-reset').onclick=()=>{
      openModal(mode,'처음부터 다시 시작','<p>이번 도전의 경로와 강화를 지울까요? 전적과 수집품은 유지돼요.</p>'+
        '<div class="options"><button id="run-keep" class="opt">계속하기</button><button id="run-clear" class="opt">기록 지우기</button></div>');
      $('run-keep').onclick=back;
      $('run-clear').onclick=()=>{if(current())write(null);back()};
    };
  }
  const seedForOrNull=s=>s?seedFor(s):null;
  function finish(g){
    if(g?.phase!=='end'||g.mode!=='rogue'||outcomes.has(g))return;
    const s=checkpoint();
    if(!s||seedFor(s)!==g.seed){
      outcomes.set(g,{html:'<p class="run-note">다른 도전 기록이 있어 이번 결과를 덮어쓰지 않았어요.</p>'});return;
    }
    const rank=Rush.rank(g,0),cleared=rank<=targets[s.step];
    const done=cleared?s.step===3:s.retries===0;
    const tied=g.players.some(p=>p.seat!==0&&Rush.rank(g,p.seat)===rank);
    const title=places[s.step]+' · '+(tied?'공동 ':'')+rank+'위';
    let headline,detail,next;
    if(!done){
      if(cleared){
        s.step++;headline=s.step+'관문 통과';detail='다음 관문의 길과 강화를 선택하세요.';next='경로 선택';
      }else{
        s.retries--;headline=places[s.step]+' · 재도전';detail='기존 강화는 유지돼요. 이번이 마지막 기회예요.';next='재도전';
      }
    }else{
      headline=cleared?'네 관문 완주!':'도전 종료';
      detail=cleared?'혼돈의 왕좌에서 우승했어요.':'통과한 관문 '+s.step+'개 · 다음 도전에서는 새 길이 열려요.';
      next='새 도전';
    }
    write(done?null:s);
    const triggered=g.history.flatMap(h=>h.events.filter(e=>e.seat===0&&e.perkEffects?.length));
    const activations=triggered.length?'<span>강화 발동 '+triggered.length+'턴 · 턴 기록에서 확인</span>':'';
    outcomes.set(g,{html:'<div class="run-wrap"><b>'+headline+'</b><span>'+detail+'</span>'+activations+'</div>',next,title});
  }
  const summary=g=>(outcomes.get(g)?.html||'')+(outcomes.has(g)?note():'');
  const nextLabel=g=>outcomes.get(g)?.next||'도전 보기';
  const title=g=>outcomes.get(g)?.title||'';
  function next(g){open(g.mode)}
  return {open,info,finish,summary,nextLabel,next,label,title,goal};
})();
