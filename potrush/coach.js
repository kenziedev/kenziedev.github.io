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
    '왼쪽은 팟의 합계, 오른쪽은 터지는 한도예요',
    '파랑은 12로 끝나서 한도 22보다 낮았어요',
    '유령이가 빨강을 터뜨려 4장을 가져갔어요',
    '개굴이 6을 낸 뒤 내가 5를 내서 터졌어요',
    '9 두 장은 상대에게 보여 주고 손에 남겨요',
    '빨강에 5를 더해 유령이의 벌점이 2장 늘었어요',
    '벌점 3장을 받아 게이지가 가득 찼어요',
    '내 덫으로 파랑이 터져 내 벌점이 1장 줄었어요'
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
    add(taxed,'fee','지금 끝나면 남은 카드 때문에 벌점 +'+taxed+'장이에요.');
    add(locked&&Rush.canReroute(g),'route','우회하면 다른 팟에 내고, 5는 7이 돼요.');
    add(locked&&Rush.canPower(g),'brake','브레이크를 쓰면 7을 내도 4만 더해요.');
    add(!locked&&g.traps?.length,'live','덫이 있는 팟에 먼저 내면 나도 걸려요.');
    if(!locked&&g.options.adaptive){
      const last=g.history.at(-1);
      if(g.round===2&&g.turn===1&&g.pots.some(p=>p.carriedCount))add(true,'carry','뒤집은 카드도 팟이 터지면 가져가요.');
      if(last?.round===g.round&&last.limits){
        const i=last.limits.findIndex((n,i)=>n!==Rush.limit(g,i));
        if(i>=0){
          const old=last.limits[i],now=Rush.limit(g,i);
          add(true,now>old?'capUp':'capDown',potNames[i]+' 팟'+(now>old?'이 터져서':'에 카드가 남아')+' 한도 '+old+' → '+now);
        }
      }
    }
    add(!locked&&Rush.canAttack(g,0,'trap'),'trap','덫은 게이지 2칸, 브레이크는 4칸을 써요.');
    add(locked&&s.chip===3,'wild','팟을 바꾸면 일반 카드와 같은 순서로 내요.');
    add(!locked&&!count,'preview','칩을 공개한 뒤에도 카드를 바꿀 수 있어요.');
    add(locked&&g.locked.some(t=>t.seat&&t.pot===s.pot),'order','같은 팟에선 보통 큰 숫자부터 내요.');
    add(s.card&&partners(s.card).length&&!s.second,'pair','테두리가 빛나는 카드를 한 장 더 고르세요.');
    add(!locked&&p.hand.some(c=>partners(c).some(d=>d.value===c.value)),'combo','같은 숫자 두 장을 함께 내면 페어예요.');
    add(!locked&&p.hand.some(c=>partners(c).some(d=>d.value!==c.value)),'straight',g.options.freeRuns?'같은 무늬의 연속 2~3장은 매 턴 낼 수 있어요.':'무늬가 같고 숫자가 이어지면 함께 낼 수 있어요.');
    add(locked&&Rush.canWait(g,0),'wait','늦게 내면 앞사람이 팟을 비워 줄 수도 있어요.');
    return options[0];
  }
  function assist(){
    if(!enabled()||g.preview||runExample(selection))return;
    const t=Lesson.index(g),s=selection;
    if(atTurn!==t){showing=null;atTurn=t}
    if(showing&&showing.locked!==!!g.locked)return;
    if(s.plan||s.attack||s.second||s.power||routing()||!$('chainBar').hidden)return;
    if(s.card&&(!partners(s.card).length||showing&&showing.id!=='pair'))return;
    if(!showing){
      const h=pickHint();if(!h)return;
      if(s.card&&h.id!=='pair')return;
      showing={...h,locked:!!g.locked};

    }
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
    if(!free&&g.locked&&n===3)$('tactics').innerHTML='<div class="bound">레인보우 · 먼저 내기</div>';
    if(!info.hidden){
      info.classList.add('learnInfo');
      info.innerHTML='<span>'+intro[n]+'</span>';
    }
    if(free){
      if(!pre&&s.card||s.plan||s.second||s.chip===3&&s.pot==null)return true;
      if(pre&&s.pot===null)msg(s.card?'한도와 예상 합계를 비교해 보세요.':'이번엔 직접 팟과 카드를 골라 보세요.');
      else if(pre)msg('레인보우는 보통 색 칩보다 먼저 내요.');
      else if(!s.card)msg('카드를 고르면 팟마다 예상 합계가 보여요.');
      return true;
    }
    cards.forEach((b,i)=>{
      const c=p.hand[i];
      b.classList.toggle('learnMuted',!need.includes(c.value)&&!(claim&&c.value===9)&&!s.plan&&!s.chain);
      if(n<3)b.querySelector('.linkTag').hidden=true;
    });
    if(claim&&pre){
      if(!s.plan){
        document.querySelectorAll('[data-plan]').forEach(b=>{
          if(planCards()[+b.dataset.plan].bid.card.value===8)mark(b);
          else b.classList.add('learnMuted');
        });
        msg('8과 9가 두 장씩 있어요. 8이 그려진 투페어를 누르세요.');
        return false;
      }
      if(s.pot!==1){mark($('pot1'));msg('8 두 장을 낼 초록을 고르세요. 9 두 장은 남아요.');return false}
      if(s.side!==0){mark(document.querySelector('[data-side="0"]'));msg('초록에 16 대신 8만 더해요. ‘빨강 +5’를 눌러요.');return false}
    }
    if(trap&&pre&&s.attack?.pot!==2){
      mark($('brake'));msg('‘덫 놓기’를 눌러 파랑에 덫을 놓으세요.');
      return false;
    }
    if(pre){
      if(s.pot!==goal||s.chip!==(n===3?3:goal)){
        mark($('pot'+goal));
        msg([
          '파랑 팟을 누르세요. 파랑 칩이 선택돼요.',
          '카드가 남아서 한도가 12로 내려갔어요. 빨강을 누르세요.',
          '초록을 고르세요. 다른 사람도 초록에 낼 수 있어요.',
          '레인보우는 어디든 쓸 수 있어요. 빨강을 누르세요.',
          '초록을 고르세요.',
          '덫은 다음 턴에 발동해요. 파랑을 고르세요.',
          '빨강을 고르세요. 한도까지 6이 남았어요.'
        ][n]);return false;
      }
      mark($('commit'));
      msg(claim?'빨강에 처음 들어오는 카드에 5를 더해요.':
        trap?'덫을 공개하면 게이지 2칸이 줄어요.':
        n===6?'칩만 공개해 브레이크에 쓸 4칸을 아끼세요.':
        '칩을 공개하면 상대가 고른 팟이 보여요.');
      return true;
    }
    if(claim){mark($('commit'));msg('8 두 장을 내 보세요. 초록 합계는 8이 돼요.');return true}
    if(!readyCard){
      cards.forEach((b,i)=>{if(need.includes(p.hand[i].value)&&p.hand[i]!==s.card)mark(b)});
      msg([
        '파랑은 22부터 터져요. 7을 눌러 보세요.',
        '유령이도 빨강을 골랐어요. 6이나 7을 내 보세요.',
        '5를 고르세요. 내가 먼저 내면 합계는 10이에요.',
        s.card?'나머지 4도 고르세요.':'숫자 4가 있는 카드 두 장을 고르세요.',
        '',
        '모카도 파랑을 골랐어요. 6을 내 보세요.',
        need[0]+'을 눌러 예상 합계를 확인하세요.'
      ][n]);return false;
    }
    if(brake&&!s.power){
      mark($('brake'));msg('10 + 7 = 17이라 터져요. 브레이크를 누르세요.');return false;
    }
    mark($('commit'));
    msg([
      '7은 한도 22보다 작아요. 7을 내 보세요.',
      '빨강 4 + 내 카드 '+s.card.value+' = '+(4+s.card.value)+'. 큰 숫자부터 내요.',
      '큰 카드가 먼저 들어오면 10보다 커질 수 있어요.',
      '4 두 장을 내면 빨강 팟에 8이 더해져요.',
      '',
      '파랑이 비면 다음 턴 덫은 1만 더해요.',
      '7이 4로 줄어서 합계가 14예요. 이제 안전해요.'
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
      $('commit').textContent=needLock()?'칩 공개':'카드 내기';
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
    const text=last?((play.penalty?'마지막 턴에 팟이 터져 벌점 '+play.penalty+'장을 받았어요.':'마지막 턴에 폭발을 피했어요.')+(g.players[0].handFee?' 남은 카드가 가장 많아 벌점 '+g.players[0].handFee+'장이 더해졌어요.':'')):'내 페어로 빨강이 8이 됐어요. 개굴이 8을 더해 팟을 터뜨리고 3장을 받았어요.';
    const totals=Rush.standings(g).map(p=>'<div class="lessonScore'+(p.seat?'':' mine')+'">'+avatar(p.seat)+names[p.seat]+'<b>'+p.total+'장</b></div>').join('');
    openModal('results',last?'연습 완료':'1라운드 결과','<div class="practiceWrap"><h3>'+
      (last?(won?'연습 경기 1위!':'최종 '+Rush.rank(g,0)+'위'):'다음엔 다른 팟을 공격해 봐요')+'</h3><p>'+text+'</p><div class="lessonScores">'+totals+'</div><p>'+
      (last?'실전에서도 벌점이 가장 적으면 이겨요. 상대의 플레이 방식은 매번 달라져요.':'팟의 합계만 0으로 돌아가요. 남은 카드는 뒤집어 두고 다음에 터지면 함께 가져가요.')+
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
