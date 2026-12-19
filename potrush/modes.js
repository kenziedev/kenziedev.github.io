'use strict';
// Keep the two game modes distinct from the choice of who sits at a classic table.
const Modes=(()=>{
  const label=mode=>mode==='rogue'?'로그라이크':'클래식';
  const defaults=()=>({blind:true,wait:true,fake:true,gauge:true,reserve:true,refill:true,combo:true,chain:true,comboMax:2,freeRuns:true,fullChains:true,adaptive:true,lightChain:true,keepCards:true,handTax:true,reroute:true,
    strongChain:true,traps:true,trapCost:2,trapRewards:true});
  const offline=()=>!!window.RUSH_FILES||!/^https?:$/.test(location.protocol);
  function row(id,title,values,chosen){
    return '<div class="md-row"><span>'+title+'</span><div class="md-picks" role="group" aria-label="'+title+'" id="md-'+id+'">'+
      values.map((v,i)=>'<button aria-pressed="'+(i===chosen)+'">'+v+'</button>').join('')+'</div></div>';
  }
  function pick(id,callback){
    const buttons=[...$('md-'+id).children];
    buttons.forEach((btn,index)=>btn.onclick=()=>{
      buttons.forEach(b=>pressed(b,b===btn));sound(6);callback(index);
    });
  }
  const speedRow=()=>row('pace','공개 속도',['기본','2배속','4배속'],[1,2,4].indexOf(speed));
  // The illustrated choices use the same pixel sprites, cards and chips as the table.
  const spark=(x,y,s=1)=>'<path fill="#ffefaa" transform="translate('+x+' '+y+') scale('+s+')" d="M0 -3h1v2h1v1h2v1H2v1H1v2H0V2h-1V1h-2V0h2v-1h1z"/>';
  const svg=(body)=>'<svg aria-hidden="true" viewBox="0 0 120 60" shape-rendering="crispEdges">'+body+'</svg>';
  function tableArt(){
    return svg('<path fill="#092d36" d="M13 42h9v-3h76v3h9v3h5v5h-7v3H15v-3H8v-5h5z"/>'+
      '<path fill="#0c5352" d="M13 41h9v-3h76v3h9v3h4v3h-6v3H15v-3H9v-3h4z"/>'+
      '<path fill="#248b78" d="M16 42h7v-2h74v2h7v3h-7v2H23v-2h-7z"/>'+
      spark(18,20)+spark(87,11,.7)+spark(31,8,.65)+spark(106,30,.6))+
      '<span class="md-hand">'+Art.card(Rush.deck[13])+Art.card(Rush.deck[38])+Art.card(Rush.deck[0])+'</span>'+
      '<span class="md-chips">'+[2,0,3].map(i=>Art.chip(i)).join('')+'</span>';
  }
  function journeyArt(){
    const pine=(x,y,k)=>'<path transform="translate('+x+' '+y+') scale('+k+')" fill="#142343" d="M0 0h2v3h2v3h2v2H4v2h2v2h2v3H3v4h-4v-4h-5v-3h2v-2h2V8h-2V6h2V3h2z"/>';
    return svg('<path fill="#ffe38f" d="M84 5h10v2h3v3h2v10h-2v3h-3v2H84v-2h-3v-3h-2V10h2V7h3z"/>'+
      '<path fill="#d47d7f" d="M82 17h8v3h6v2h-9v-1h-5zM84 8h3v2h-3z"/>'+
      '<path fill="#705392" d="M0 38h7v-5h6v-5h7v-5h5v4h5v5h4v4h4v4h10v-5h9v4h9v-7h9v-5h8v-7h6v5h7v6h7v4h6v4h11v21H0z"/>'+
      '<path fill="#453f78" d="M0 43h11v-5h5v-3h13v3h8v4h26v-5h7v-5h10v-4h4v4h4v4h12v4h14v2h6v18H0z"/>'+
      '<path fill="#202b54" d="M0 49h10v-3h22v2h9v-5h7v-4h21v4h6v4h11v-2h19v2h15v13H0z"/>'+
      '<path fill="#8771a5" d="M42 43h10v-4h15v4h6v3H58v-2H42z"/>'+
      '<path fill="#e69969" d="M57 44h6v3h-6v2h10v3h7v3h4v5H49v-5h15v-2H54v-2h-4v-4h7z"/>'+
      pine(10,26,1.4)+pine(22,35,.8)+pine(106,24,1.6)+pine(91,32,1)+
      '<g transform="translate(58 21) rotate(36)"><path fill="#14192f" d="M-3 -19h6v9h3v-2h3v7H5v19H3v3H1v3h-2v-3h-2v-3h-2V-5h-4v-7h3v2h3z"/>'+
      '<path fill="#d2643e" d="M-1 -17h2v10h-2z"/><path fill="#50b3dd" d="M-3 -5h6v18H1v3h-2v-3h-2z"/>'+
      '<path fill="#d6fffd" d="M-3 -5h3v18h-3z"/><path fill="#ffbf48" d="M-7 -10h2v2H5v-2h2v4H-7zM-1 -18h2v3h-2z"/>'+
      '<path fill="#ffef99" d="M-2 -9h4v4h-4z"/><path fill="#fb515f" d="M-1 -8h2v2h-2z"/></g>'+
      spark(25,14,.75)+spark(44,7,.5)+spark(74,30,.7)+spark(104,9,.45)+spark(34,28,.5));
  }
  function tile(id,artwork,desc,status,current){
    return '<button class="md-tile md-'+id+'" data-mode="'+id+'" aria-label="'+label(id)+'" aria-describedby="desc-'+id+'"'+
      (current?' aria-current="true"':'')+'><span class="md-art" aria-hidden="true">'+artwork+'</span>'+
      '<span class="md-copy"><b>'+label(id)+'</b><span id="desc-'+id+'">'+desc+'</span><strong>'+status+'</strong></span></button>';
  }
  function hintButton(){
    return '<button id="teachSwitch" class="coachSwitch" role="switch" aria-checked="'+Coach.enabled()+'"><span>상황별 힌트</span><i></i></button>';
  }
  function bindHints(){
    $('teachSwitch').onclick=()=>{
      const next=!Coach.enabled();
      Coach.configure(next,next);$('teachSwitch').setAttribute('aria-checked',next);sound(6);
    };
  }
  function open(start=g.preview===true){
    if(Online.active())return Online.open();
    const practice=g.tutorial&&!start,first=start&&!Coach.done();
    const active=!start&&g.phase!=='end';
    const art=tile('classic',tableArt(),'팟이 터지지 않게<br>카드를 내세요',offline()?'AI와 한 판':'AI전 · 친구 대전',active&&g.mode==='classic')+
      tile('rogue',journeyArt(),'강화를 골라<br>네 관문에 도전',Runs.info('rogue',g),active&&g.mode==='rogue');
    const tour=first?'<button id="tour" class="md-intro">'+icon('cards')+
      '<span><b>첫판 연습하기</b><small>8턴으로 배우는 기본 규칙</small></span></button>':
      '<button id="tour" class="textbtn">'+(Coach.done()?'다시 연습하기':'첫판 연습하기')+'</button>';
    const controls=start?'':speedRow()+(g.mode==='classic'?hintButton():'');
    const pause='<div class="md-paused"><button class="action" id="resumeLesson">연습 계속하기</button>'+
      speedRow()+'<button id="tour" class="minor">연습 다시 시작</button>'+
      '<button data-mode="classic" class="minor">클래식 새 경기</button>'+
      '<button id="endLesson" class="textbtn">연습 그만두기</button></div>';
    const welcome='<div class="md-wordmark" tabindex="-1" aria-label="팟 러시">POT <em>RUSH</em></div>'+
      '<div class="md-tagline">팟을 터뜨리면 쌓인 카드 한 장당 벌점 1장!<br>두 라운드 후 벌점이 가장 적으면 승리!</div>';
    openModal('modes',practice?'첫판 연습':'게임 모드',practice?pause:
      '<div class="md-picker">'+(start?welcome:'')+(first?tour:'')+
      '<div class="md-list">'+art+'</div>'+controls+(first?'':tour)+'</div>');
    dialog.classList.toggle('md-welcome',start);
    if(!start)pick('pace',i=>changeSpeed([1,2,4][i]));
    if($('teachSwitch'))bindHints();
    if(practice){
      $('resumeLesson').onclick=()=>dialog.close();
      $('endLesson').onclick=()=>{defaultMatch();open(true)};
    }else dialog.querySelector('[data-mode="rogue"]').onclick=()=>{sound(6);Runs.open('rogue',g)};
    $('tour').onclick=()=>{sound(6);Coach.start()};
    dialog.querySelector('[data-mode="classic"]').onclick=()=>{sound(6);classic()};
    if(start)dialog.querySelector('.md-wordmark').focus({preventScroll:true});
  }
  function basicRules(){
    const options=defaults();
    return '<details class="md-basics"><summary>기본 규칙 보기</summary>'+
      '<div>'+potExample(14)+turnHelp(options)+'</div>'+
      ruleSection('카드 조합과 손패 보충', basicComboHelp(options)+'<p>'+refillCopy(options)+'</p><p>페어·투페어·트리플은 합쳐서 라운드당 두 번까지 낼 수 있어요. 투페어와 트리플은 칩을 공개하기 전에 버튼을 눌러요.</p>'+pairGuide(options))+
      ruleSection('덫과 브레이크는 언제 쓰나요?',brakeHelp()+trapHelp(options))+
      ruleSection('팟을 바꾸려면?', '<p>레인보우 칩을 쓰면 공개한 뒤에도 팟을 바꿀 수 있어요. 바꾸면 일반 카드와 같은 순서로 내요.</p><p>색 칩이라면 4턴에 <b>우회</b>를 쓸 수 있어요. 두 라운드를 통틀어 한 번이에요. 5를 내면 2를 더해 7이 돼요. 우회할 때는 한 장만 내고 브레이크를 쓸 수 없어요. 투페어나 트리플을 골랐다면 팟을 바꿀 수 없어요.</p>')+
      ruleSection('한도는 왜 바뀌나요?', '<p>빨강 14, 초록 18, 파랑 22로 시작해요. 팟이 터지면 다음 턴에 한도가 최대 4 오르고, 터지지 않고 카드가 남으면 최대 2 내려가요.</p>')+
      ruleSection('2라운드와 마지막 손패 벌점', '<p>한 라운드는 4턴이에요. 2라운드에 칩 4개를 다시 받고, 팟에 남은 카드는 뒤집어 둬요. 합계는 0에서 시작하고 덫이 있으면 그만큼 더해요. 팟이 터지면 뒤집은 카드도 가져가요.</p>'+handPenaltyHelp())+'</details>';
  }
  function classic(){
    if(Online.active())return Online.open();
    let level=[0,1,2].includes(prefs.level)?prefs.level:0;
    // A repeatable opening deal for the portable trial. Normal games still shuffle.
    const trial=window.RUSH_FILES?'<button id="md-combos" class="md-friend">'+
      '<span><b>조합 체험</b><small>트리플과 투페어가 있는 손패로 시작</small></span>'+icon('cards')+'</button>':'';
    const invitation=offline()?trial:'<button id="md-friend" class="md-friend">'+
      '<span class="md-friends" aria-hidden="true">'+heroFace('cat')+heroFace('frog')+'</span>'+
      '<span><b>친구 대전</b><small>'+Online.info()+'</small></span>'+icon('people')+'</button>';
    openModal('classic','클래식 · 4인전','<div class="md-config">'+
      '<div class="md-solo">'+row('level','AI 난이도',levels,level)+speedRow()+hintButton()+
      '<button id="md-start" class="action">AI전 시작</button></div>'+invitation+basicRules()+
      '<button id="md-home" class="textbtn">모드 목록</button></div>');
    bindHints();
    $('modaltitle').tabIndex=-1;
    $('modaltitle').focus({preventScroll:true});
    pick('level',i=>{level=i});pick('pace',i=>changeSpeed([1,2,4][i]));
    $('md-home').onclick=()=>open();
    if($('md-combos'))$('md-combos').onclick=()=>{sound(0);launchMatch({mode:'classic',n:4,level,seed:'POP463',options:defaults()})};
    if($('md-friend'))$('md-friend').onclick=()=>{sound(6);Online.open()};
    $('md-start').onclick=()=>{sound(0);launchMatch({mode:'classic',n:4,level,options:defaults()})};
  }
  return {open,classic,label,defaults};
})();
