'use strict';
// The practice table uses the real bet, preview, reveal, scoring and deal UI.
// Coaching only gates practice inputs. It never reads other players' hidden cards.
const Coach=(()=>{
  const key='potrush.coach.18';
  let prefs={};
  try{prefs=JSON.parse(localStorage.getItem(key))||{}}catch{}
  const seen=new Set(Array.isArray(prefs.seen)?prefs.seen:[]);
  const enabled=()=>prefs.enabled!==false;
  const done=()=>!!prefs.done;
  const save=()=>{try{localStorage.setItem(key,JSON.stringify({...prefs,seen:[...seen]}))}catch{}};
  let showing=null,atTurn=-1;
  const targets=[2,0,1,0,1,2,0];
  const titles=['첫 카드','폭발','순서','페어','투페어','덫','브레이크','마지막 턴'];
  const intro=[
    '합계가 한도에 도달하면 팟이 터져요',
    '파랑에 2장이 쌓였어요. 내 벌점은 0장!',
    '유령이가 빨강을 터뜨려 4장을 받았어요',
    '개굴이 먼저 6을 내서 내가 5장을 받았어요',
    '8은 내고 9는 손에 남겨요',
    '연쇄 +5로 유령이가 2장을 더 받았어요',
    '3장을 받아 게이지가 다시 찼어요',
    '덫 적중! 내 벌점이 1장 줄었어요'
  ];
  function clear(){
    document.querySelectorAll('.learnNext,.learnMuted').forEach(b=>b.classList.remove('learnNext','learnMuted'));
    $('game').classList.remove('lessonBet');
    $('ticker').classList.remove('learnTick','wrongStep');
    $('intel').classList.remove('learnInfo','assist');
  }
  function reset(tutorial){
    clear();showing=null;atTurn=-1;
    document.body.classList.toggle('practicing',tutorial);
    $('settings').setAttribute('aria-label',tutorial?'연습 나가기 또는 계속하기':'모드와 게임 설정');
  }
  function start(){
    launchMatch({mode:'classic',level:0,n:4,seed:'PRACTICE',tutorial:true,
      options:{...Modes.defaults(),humans:[0,1,2,3]}});
  }
  function pickHint(){
    const p=g.players[0],s=selection,locked=!!g.locked;
    const count=Lesson.index(g);
    const options=[];
    const add=(cond,id,text)=>{if(cond&&!seen.has(id))options.push({id,text})};
    const taxed=finalTurn()&&Rush.handFees(g)[0];
    add(taxed,'fee','마지막에 손패가 가장 많으면 벌점을 받아요.');
    add(locked&&Rush.canReroute(g),'route','우회하면 다른 팟에 낼 수 있어요. 카드 값은 +2.');
    add(locked&&Rush.canPower(g),'brake','브레이크는 카드 값에서 최대 3을 빼요.');
    add(!locked&&g.traps?.length,'live','덫이 있는 팟에 먼저 내면 나도 걸려요.');
    add(!locked&&Rush.canAttack(g,0,'trap'),'trap','덫은 게이지 2칸, 브레이크는 4칸을 써요.');
    add(!locked&&planCards().length,'chain','칩 공개 전에 족보를 고르면 연쇄가 발동해요.');
    add(locked&&s.chip===3,'wild','레인보우로 팟을 바꾸면 선공권을 잃어요.');
    add(!locked&&!count,'preview','칩을 공개한 뒤에도 카드를 바꿀 수 있어요.');
    add(locked&&g.locked.some(t=>t.seat&&t.pot===s.pot),'order','같은 팟에선 보통 큰 숫자부터 내요.');
    add(s.card&&partners(s.card).length&&!s.second,'pair','테두리가 빛나는 카드를 한 장 더 고르세요.');
    add(!locked&&p.hand.some(c=>partners(c).some(d=>d.value===c.value)),'combo','같은 숫자 두 장을 함께 내면 페어예요.');
    add(!locked&&p.hand.some(c=>partners(c).some(d=>d.value!==c.value)),'straight','무늬가 같고 숫자가 이어지면 함께 낼 수 있어요.');
    add(locked&&Rush.canWait(g,0),'wait','후공을 고르면 일반 카드보다 늦게 내요.');
    return options[0];
  }
  function assist(){
    if(!enabled()||g.preview)return;
    const t=Lesson.index(g),s=selection;
    if(atTurn!==t){showing=null;atTurn=t}
    if(showing&&showing.locked!==!!g.locked)return;
    if(s.plan||s.attack||s.second||s.power||routing())return;
    if(s.card&&(!partners(s.card).length||showing&&showing.id!=='pair'))return;
    if(!showing){
      const h=pickHint();if(!h)return;
      if(s.card&&h.id!=='pair')return;
      showing={...h,locked:!!g.locked};

    }
    if(showing.id==='chain'&&$('chainBar').hidden)return;
    if(showing.id==='live'&&!g.traps.length)return;
    const info=$('intel');
    showing.inTicker=false;
    if(!info.hidden&&!g.charges?.some(Boolean)&&!g.traps?.length&&!g.attacks?.length&&(!s.card||showing.id==='pair')&&showing.text.length<=29){
      info.classList.add('assist');
      info.innerHTML='<b>힌트</b><span>'+showing.text+'</span>';
    }else if(!s.card&&(s.pot===null||showing.id==='route')){
      showing.inTicker=true;
      message('힌트',showing.text);
    }else return;
    if(!seen.has(showing.id)){seen.add(showing.id);save()}
  }
  function configure(value,resetHints=false){
    prefs.enabled=value;if(resetHints)seen.clear();save();
    showing=null;atTurn=-1;
    if(!g.tutorial&&!g.preview&&g.phase==='bet'&&!playing)refresh();
  }
  function guide(){
    const n=Lesson.index(g),s=selection,pre=needLock(),p=g.players[0],cards=[...$('hand').children];
    const info=$('intel'),plans=$('chainBar'),goal=targets[n];
    const free=n===7,claim=n===4,trap=n===5,brake=n===6;
    const targetValues=[[7],[6,7],[5],[4],[8],[6],[7,6]][n]||[];
    const need=targetValues.filter(v=>p.hand.some(c=>c.value===v));
    const readyCard=!!s.card&&need.includes(s.card.value)&&(n===3?!!s.second&&s.second.value===4:!s.second);

    function mark(button){
      if(button&&!button.disabled){button.classList.add('learnNext');}
    }
    const msg=text=>message((n+1)+'/8 '+titles[n],text);
    $('game').classList.add('lessonBet');
    $('ticker').classList.add('learnTick');
    $('count').textContent='나가기';
    if(!claim&&!free){plans.hidden=true;info.hidden=false}
    if(n<7&&!((n===5&&pre)||(n===6&&!pre)))$('brake').disabled=true;
    if(!free&&g.locked&&n===3)$('tactics').innerHTML='<div class="bound">레인보우 · 선공</div>';
    if(!info.hidden){
      info.classList.add('learnInfo');
      info.innerHTML='<span>'+intro[n]+'</span>';
    }
    if(free){
      if(!pre&&s.card||s.plan||s.second||s.chip===3&&s.pot==null)return true;
      if(pre&&s.pot===null)msg(s.card?'한도와 예상 합계를 비교해 보세요.':'이번엔 직접 팟과 카드를 골라 보세요.');
      else if(pre)msg('레인보우 칩으로 선공할 수 있어요.');
      else if(!s.card)msg('카드를 고르면 팟마다 예상 합계가 보여요.');
      return true;
    }
    cards.forEach((b,i)=>{
      const c=p.hand[i];
      b.classList.toggle('learnMuted',!need.includes(c.value)&&!s.plan&&!s.chain);
      if(n<3)b.querySelector('.linkTag').hidden=true;
    });
    if(claim&&pre){
      if(!s.plan){
        document.querySelectorAll('[data-plan]').forEach(b=>{
          if(planCards()[+b.dataset.plan].bid.card.value===8)mark(b);
          else b.classList.add('learnMuted');
        });
        msg('8과 9가 두 장씩 있어요. ‘투페어 +8’을 누르세요.');
        return false;
      }
      if(s.pot!==1){mark($('pot1'));msg('초록을 고르세요. 투페어는 한 장 값만 더해요.');return false}
      if(s.side!==0){mark(document.querySelector('[data-side="0"]'));msg('‘빨강 +5’를 눌러 연쇄를 걸어 보세요.');return false}
    }
    if(trap&&pre&&s.attack?.pot!==2){
      mark($('brake'));msg('‘덫 놓기’를 눌러 파랑에 덫을 놓으세요.');
      return false;
    }
    if(pre){
      if(s.pot!==goal||s.chip!==(n===3?3:goal)){
        mark($('pot'+goal));
        msg([
          '파랑 팟을 누르면 파랑 칩이 선택돼요.',
          '한도가 12로 낮아진 빨강을 고르세요.',
          '초록을 고르고 카드 순서를 살펴보세요.',
          '레인보우 칩으로 빨강을 고르세요.',
          '초록을 고르세요.',
          '덫은 다음 턴에 발동해요. 파랑을 고르세요.',
          '빨강을 고르세요. 한도까지 6이 남았어요.'
        ][n]);return false;
      }
      mark($('commit'));
      msg(claim?'칩을 공개하면 투페어가 확정돼요.':
        trap?'덫을 공개하면 게이지 2칸이 줄어요.':
        n===6?'칩만 공개해 브레이크에 쓸 4칸을 아끼세요.':
        '칩을 공개하면 상대가 고른 팟이 보여요.');
      return true;
    }
    if(claim){mark($('commit'));msg('빨강에 처음 낸 카드에 5가 더해져요.');return true}
    if(!readyCard){
      cards.forEach((b,i)=>{if(need.includes(p.hand[i].value)&&p.hand[i]!==s.card)mark(b)});
      msg([
        '7을 눌러 예상 합계를 확인하세요.',
        '유령이도 빨강을 골랐어요. 6이나 7을 내 보세요.',
        '5를 고르세요. 내가 먼저 내면 합계는 10이에요.',
        s.card?'나머지 4도 고르세요.':'숫자 4가 있는 카드 두 장을 고르세요.',
        '',
        '모카도 파랑을 골랐어요. 6을 내 보세요.',
        need[0]+'을 눌러 예상 합계를 확인하세요.'
      ][n]);return false;
    }
    if(brake&&!s.power){
      mark($('brake'));msg('지금 내면 터져요. 브레이크를 눌러 보세요.');return false;
    }
    mark($('commit'));
    msg([
      '7을 내 보세요. 팟이 터지지 않으면 벌점도 없어요.',
      '큰 숫자부터 내요. 순서를 확인해 보세요.',
      '상대가 먼저 내면 합계가 달라질 수 있어요.',
      '페어는 두 장의 숫자를 더해요. 4 + 4 = 8',
      '',
      '파랑이 터지면 다음 턴에 덫이 약해져요.',
      '브레이크로 합계가 3 줄었어요.'
    ][n]);
    return true;
  }
  let valid=true;
  function render(){
    clear();valid=true;
    if(playing||g.phase!=='bet'||g.mode!=='classic')return;
    if(!g.tutorial){assist();return}
    valid=guide();
    if(!valid){
      $('commit').disabled=true;
      $('commit').classList.remove('ready');
      $('commit').classList.add('needs-choice');
      $('commit').textContent=needLock()?'칩 공개':'카드 제출';
    }
  }
  function allowed(){return !g.tutorial||valid}
  // Practice is input-guided through turn seven. Keep all exit, help, audio,
  // replay and speed controls available, including keyboard activation.
  document.addEventListener('click',e=>{
    if(typeof g==='undefined'||!g?.tutorial||playing||g.phase!=='bet'||Lesson.index(g)===7)return;
    const b=e.target.closest('button');if(!b)return;
    if(dialog.open){
      if(dialog.dataset.panel==='gaugeAttack'&&b.matches('[data-attack]')&&b.id!=='trap2'){
        e.stopImmediatePropagation();e.preventDefault();$('trap2').focus();$('trap2').classList.add('learnNext');
      }
      return;
    }
    if(!b.matches('#tactics button,.pot,.handcard,.selectchip,#brake,.declare,.sidePick,#delayPlay,#noLink,.route,.feint'))return;
    const n=Lesson.index(g);
    if(b.classList.contains('learnNext')||b.id==='noLink'||
      (b.matches('.selectchip')&&needLock()&&$('pot'+targets[n]).classList.contains('learnNext')&&b.classList.contains(tags[n===3?3:targets[n]]))||
      (b.matches('.handcard[aria-pressed=true]')&&!selection.plan&&!selection.chain)||
      (b.matches('.handcard')&&n===1&&g.locked&&[6,7].includes(g.players[0].hand[[...$('hand').children].indexOf(b)].value)))return;
    e.preventDefault();e.stopImmediatePropagation();
    const target=document.querySelector('.learnNext');
    const bar=$('ticker');
    if(target){
      const text=$('message').textContent;
      $('phase').textContent='다시 선택';
      $('message').textContent=text;
      bar.classList.add('wrongStep');
      if(!reduced)bar.animate([{translate:'-3px'},{translate:'3px'},{translate:'0'}],{duration:190});
    }
    if(target&&!reduced)target.animate([{opacity:.45},{opacity:1}],{duration:260});
  },true);
  function afterTurn(){
    if(g.tutorial){render();return}
    if(g.mode!=='classic'||!enabled()||!showing?.inTicker)return;
    // An attack recap takes precedence. Defer its displaced hint to another turn.
    if($('message').textContent==='다음 칩을 고르세요.'||$('message').textContent==='다음 카드와 칩을 고르세요.'){
      assist();
    }else if($('phase').textContent!=='힌트'){
      seen.delete(showing.id);save();showing=null;
    }
  }
  function summary(){
    const last=g.phase==='end';
    if(last){prefs.done=true;save()}
    const won=Rush.rank(g,0)===1;
    const play=g.history.at(-1).events.find(e=>!e.seat);
    const text=last?(play.penalty?'마지막 턴에 팟이 터져 '+play.penalty+'장을 받았어요.':'마지막 턴에 폭발을 피했어요.'):'내 페어로 빨강이 8이 됐어요. 개굴이 8을 더해 팟을 터뜨리고 3장을 받았어요.';
    const totals=Rush.standings(g).map(p=>'<div class="lessonScore'+(p.seat?'':' mine')+'">'+avatar(p.seat)+names[p.seat]+'<b>'+p.total+'장</b></div>').join('');
    openModal('results',last?'연습 완료':'1라운드 결과','<div class="practiceWrap"><h3>'+
      (last?(won?'연습 경기 1위!':'최종 '+Rush.rank(g,0)+'위'):'다음은 연쇄와 덫이에요')+'</h3><p>'+text+'</p><div class="lessonScores">'+totals+'</div><p>'+
      (last?'실전에서는 매 경기 상대의 성향이 달라져요.':'팟에 쌓인 카드는 그대로 두고 합계만 0으로 돌려요. 손패와 게이지도 유지돼요.')+
      '</p><button id="again" class="action">'+(last?'클래식 시작 · 쉬움':'2라운드 시작')+'</button>'+
      '<button id="past" class="minor">턴 기록 보기</button><button id="goHome" class="minor">첫 화면으로</button></div>');
    $('again').onclick=()=>{
      if(last){launchMatch({mode:'classic',n:4,level:0,options:Modes.defaults()});return}
      dialog.close();recap='';Rush.startRound(g,gameRandom);beginBet();
    };
    $('past').onclick=()=>{turnHistory();const btn=document.createElement('button');btn.className='minor';btn.textContent='결과로 돌아가기';btn.onclick=summary;content.prepend(btn)};
    $('goHome').onclick=()=>{defaultMatch();Modes.open(true)};
  }
  return {clear,reset,start,render,allowed,afterTurn,summary,configure,done,enabled};
})();
