'use strict';
// Keep the two game modes distinct from the choice of who sits at a classic table.
const Modes=(()=>{
  const label=mode=>mode==='rogue'?'로그라이크':'클래식';
  const defaults=()=>({blind:true,wait:true,fake:true,gauge:true,reserve:true,refill:true,combo:true,chain:true,comboMax:2,adaptive:true,lightChain:true,keepCards:true,handTax:true,reroute:true});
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
  function open(start=g.preview===true){
    if(Online.active())return Online.open();
    const rogue=Runs.info('rogue',g);
    const cardText=offline()?'AI와 한 판':'AI전 · 친구 대전';
    const active=!start&&g.phase!=='end';
    openModal('modes','게임 모드','<div class="md-picker">'+
      (start?'<div class="md-wordmark" tabindex="-1" aria-label="팟 러시">POT <em>RUSH</em></div><div class="md-tagline">두 라운드 합산 점수가 가장 낮으면 승리!</div>':'')+
      '<div class="md-list">'+
      tile('classic',tableArt(),'족보를 모아<br>연쇄 폭발을 노려요',cardText,active&&g.mode==='classic')+
      tile('rogue',journeyArt(),'강화를 골라<br>네 관문에 도전',rogue,active&&g.mode==='rogue')+
      '</div>'+(start?'':speedRow())+'</div>');
    dialog.classList.toggle('md-welcome',start);
    if(!start)pick('pace',i=>changeSpeed([1,2,4][i]));
    dialog.querySelector('[data-mode="classic"]').onclick=()=>{sound(6);classic()};
    dialog.querySelector('[data-mode="rogue"]').onclick=()=>{sound(6);Runs.open('rogue',g)};
    if(start)dialog.querySelector('.md-wordmark').focus({preventScroll:true});
  }
  function classic(){
    if(Online.active())return Online.open();
    let level=[0,1,2].includes(prefs.level)?prefs.level:1;
    const invitation=offline()?'':'<button id="md-friend" class="md-friend">'+
      '<span class="md-friends" aria-hidden="true">'+heroFace('cat')+heroFace('frog')+'</span>'+
      '<span><b>친구 대전</b><small>'+Online.info()+'</small></span>'+icon('people')+'</button>';
    openModal('classic','클래식 · 4인전','<div class="md-config">'+
      '<div class="md-ruleline">'+chip(3)+'<span><b>손패 6장 · 매 턴 1장 보충 · 라운드당 콤보 2회</b><br>한도 14 · 18 · 22로 시작해요. 터진 팟은 한도가 오르고, 카드가 쌓인 팟은 내려가요.</span></div>'+
      '<div class="comboExamples" aria-label="칩 공개 전에 예약하는 연쇄">'+
      '<div><span class="examples">'+[3,16,8,21].map(c=>card(Rush.deck[c])).join('')+'</span><span><strong>투페어</strong><small>다른 한 곳 +2</small></span></div>'+
      '<div><span class="examples">'+[5,18,31].map(c=>card(Rush.deck[c])).join('')+'</span><span><strong>트리플</strong><small>다른 두 곳 +2</small></span></div></div>'+
      '<div class="md-strategy"><div><b>우회 1회</b> 4턴에 색 칩을 공개한 뒤 다른 팟에 한 장을 낼 수 있어요. 카드에 +2가 붙어요.</div><div><b>손패 벌점</b> 끝에 가장 많이 남기면 +2장, 공동 최다는 +1장씩. 모두 같으면 0장이에요.</div></div>'+
      '<div class="md-solo">'+row('level','AI 난이도',levels,level)+speedRow()+
      '<button id="md-start" class="action">AI전 시작</button></div>'+invitation+
      '<button id="md-home" class="textbtn">모드 목록</button></div>');
    pick('level',i=>{level=i});pick('pace',i=>changeSpeed([1,2,4][i]));
    $('md-home').onclick=()=>open();
    if($('md-friend'))$('md-friend').onclick=()=>{sound(6);Online.open()};
    $('md-start').onclick=()=>{sound(0);launchMatch({mode:'classic',n:4,level,options:defaults()})};
  }
  return {open,classic,label,defaults};
})();
