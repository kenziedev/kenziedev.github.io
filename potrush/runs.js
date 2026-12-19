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
  // Keep saved event descriptions compatible with earlier turns and replays.
  function effectText(labels){
    return (labels||[]).map(label=>label==='매복 · 3턴 후공'?'매복 · 3턴 늦게 내기':
      label==='프리즘 · 선공'?'프리즘 · 먼저 내기':label).join(' · ');
  }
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
  function tileEffect(t){
    const base=Rush.limits[t.pot];
    if(t.trait==='low')return '한도가 '+base+'에서 '+(base-3)+'로 낮아져요.';
    if(t.trait==='chaos')return '1~4턴 한도<b class="run-limits">'+[base,base+3,base-2,base+1].join(' → ')+'</b>';
    return Rush.traits[t.trait].desc;
  }
  function combo(tile,buffs){
    const key=tile.perk;
    if(key==='trace'&&buffs.includes('prism'))return tile.trait==='magnet'?
      '자석 팟으로 바꾸면 프리즘이 발동하지 않아요.':'프리즘 덕분에 팟을 바꿔도 먼저 내요.';
    if(key==='patience'&&buffs.includes('ambush'))return '매복 덕분에 3턴에도 쓸 수 있어요.';
    if(key==='recycle'&&(buffs.includes('trace')||buffs.includes('patience'))){
      return (buffs.includes('trace')?'잔상과':'숨 고르기와')+' 함께 쓰면 4칸 즉시 완충';
    }
    return '';
  }
  function pathButton(t,i,buffs){
    const perk=Rush.perks[t.perk],hint=combo(t,buffs);
    return '<button id="run-path-'+i+'" class="run-path">'+
      '<strong>'+perk.name+'</strong><span>'+perk.desc+'</span>'+
      (hint?'<small>'+hint+'</small>':'')+
      '<span class="run-cost"><b>'+chip(t.pot)+tileText(t)+'</b>'+
      '<span>'+tileEffect(t)+'</span></span></button>';
  }
  function rogueScreen(s,saved,live){
    const step=s.step,choice=step>s.path.length;
    const map=routes(s),tile=map[step][s.path.at(-1)??0],buffs=perks(s,map);
    const goal=step===3?'1위로 완주':targets[step]+'위까지 통과';
    const chaosNote='예정된 한도가 이미 쌓인 합계보다 낮거나 같으면 그 합계에 1을 더해 한도를 정해요.';
    return '<div class="run-heading '+(step===3?'boss':'route')+'"><b>'+places[step]+'</b><span>'+
      sizes[step]+'인전 · '+difficulties[strength[step]]+' · '+goal+'</span></div>'+track(step)+
      (live?'<button class="action" id="run-resume">'+(live.phase==='break'?'1라운드 결과로 돌아가기':
        live.round+'라운드 '+live.turn+'턴으로 돌아가기')+'</button>':
        saved&&!choice?'<p class="run-note">고른 길과 강화는 그대로예요. 이번 관문은 첫 턴부터 다시 시작해요.</p>'+
          '<button class="action" id="run-start">'+(step+1)+'관문 첫 턴부터 시작</button>':'')+
      (choice?'<h3>강화를 하나 고르면 시작해요</h3><p class="run-note">'+
        '강화는 나만 끝까지 써요. 팟 규칙은 이번 관문에서 모두에게 적용돼요.</p>'+
        '<div class="run-paths">'+map[step].map((t,i)=>pathButton(t,i,buffs)).join('')+'</div>':
        '<div class="run-tile">'+chip(tile.pot)+'<div><b>'+tileText(tile)+'</b><span>'+tileEffect(tile)+'</span></div></div>')+
      (step===3?'<p class="run-note">'+chaosNote+'</p>':'')+
      (buffs.length?'<details class="run-perks"><summary>보유 강화 · '+buffs.map(k=>Rush.perks[k].name).join(' / ')+'</summary>'+
        buffs.map(k=>'<p><b>'+Rush.perks[k].name+'</b> · '+Rush.perks[k].desc+'</p>').join('')+'</details>':'')+
      (s.version!==2?'<p class="run-note">이전 도전은 손패 4장으로 시작해요. 공동 1위가 나오면 연장전을 해요.</p>':
        step===0?'<div class="run-brief"><p>합계가 한도 이상이면 팟이 터져요. 터뜨린 사람이 쌓인 카드만큼 벌점을 받아요.</p>'+
          '<p>두 라운드 동안 <b>벌점이 적을수록</b> 순위가 높아요. 공동 3위도 통과해요.</p>'+
          '<p>5장으로 시작해 <b>한 턴에 한 장씩</b> 내요. 남은 한 장은 2라운드로 가져가요.</p></div>':'')+
      (step>=2?'<p class="run-note">2라운드에도 각 팟의 합계와 카드는 그대로 남아요.</p>':'')+
      '<p class="run-note">'+(s.retries?'네 관문을 통틀어 한 번만 재도전할 수 있어요.':'재도전을 썼어요. 이번에 탈락하면 도전이 끝나요.')+'</p>'+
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
        '<div class="options"><button id="run-keep" class="opt">기존 도전 유지</button><button id="run-clear" class="opt">새 도전 시작</button></div>');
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
        s.step++;headline=s.step+'관문 통과';detail='다음 관문에서 쓸 강화와 팟 규칙을 함께 골라요.';next='강화 고르기';
      }else{
        s.retries--;headline='이번 목표는 '+targets[s.step]+'위 이내예요';detail='같은 관문에 한 번 더 도전할 수 있어요. 고른 강화는 그대로예요.';next='재도전';
      }
    }else{
      headline=cleared?'네 관문 완주!':'도전 종료';
      detail=cleared?'혼돈의 왕좌에서 우승했어요.':'통과한 관문 '+s.step+'개 · 다음 도전은 항구에서 시작해요.';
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
  return {open,info,finish,summary,nextLabel,next,label,title,goal,effectText};
})();
