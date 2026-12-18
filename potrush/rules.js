/* POT RUSH. All mutating game operations run here, independently of rendering. */
(function (root) {
  'use strict';
  const limits = [10, 20, 30];
  const ranks = ['A','2','3','4','5','6','7','8','9','10','J','Q','K'];
  const suits = ['♥','♠','♦','♣'];
  const deck = Array.from({length:54},(_,id)=>{
    const joker=id>=52, row=joker?id-52:Math.floor(id/13), ri=id%13;
    return Object.freeze({id,red:row%2===0,rank:joker?'JOKER':ranks[ri],suit:joker?'':suits[row],
      value:joker?0:ri+1,row,col:joker?0:ri+2});
  });
  const pick=(arr,rng)=>arr[Math.floor(rng()*arr.length)];
  function shuffle(items,rng){
    const a=items.slice();
    for(let i=a.length-1;i>0;i--){const j=Math.floor(rng()*(i+1));[a[i],a[j]]=[a[j],a[i]]}
    return a;
  }
  const freshPot=()=>({sum:0,cards:[]});
  const labels=items=>Object.freeze(Object.fromEntries(items.map(([id,name,desc])=>[id,Object.freeze({name,desc})])));
  const traits=labels([
    ['volcano','화산','조커를 제외한 모든 카드의 합산값이 1 늘어요.'],
    ['ice','빙결','모든 카드의 합산값이 2 줄어요.'],
    ['mirror','거울','같은 우선순위에서는 이 팟에 작은 숫자부터 놓아요.'],
    ['dark','암흑','현재 합계가 가려져요. 턴 기록은 볼 수 있어요.'],
    ['low','과부하','한도가 3 낮아져요.'],
    ['magnet','자석','레인보우도 일반 칩 순서로 놓아요.'],
    ['treasure','보물','팟을 가져가면 게이지가 2 더 차요.'],
    ['chaos','혼돈','턴 순서대로 기본 한도에 0, +3, −2, +1을 적용해요. 현재 합보다 최소 1 높아요.']
  ]);
  const heroes=labels([
    ['panda','판다','매 라운드 시작 시 게이지 +1'],
    ['cat','모카','J, Q, K 합산값 −2'],
    ['ghost','유령이','검정 카드 합산값 −1'],
    ['frog','개굴','레인보우로 낸 카드 합산값 −3'],
    ['octopus','문어링','파랑 팟 합산값 −2'],
    ['bat','밤비','게이지 3칸으로 사용 가능'],
    ['fox','홍여우','같은 숫자일 때 카드 색보다 먼저 처리'],
    ['penguin','펭귄','빨강 팟 합산값 −2']
  ]);
  const perks=labels([
    ['heart','하트 가드','하트 합산값 −2'],
    ['boost','예열','매 라운드 시작 시 게이지 +2'],
    ['cool','급랭','게이지 사용 시 합산값을 3 대신 5 줄여요.'],
    ['tiny','작은 수','4 이하의 카드 합산값 −1'],
    ['green','숲의 숨결','초록 팟 합산값 −2'],
    ['last','마지막 한 수','매 라운드 4턴에 합산값 −3'],
    ['royal','왕실 문장','J, Q, K 합산값 −2'],
    ['lucky','행운의 보석','다이아몬드 합산값 −2'],
    ['wild','무지개빛','레인보우로 낸 카드 합산값 −3'],
    ['ambush','매복','3턴에도 색 칩으로 후공을 선택할 수 있어요.'],
    ['prism','프리즘','페이크로 옮겨도 선공을 유지해요. 자석 팟은 제외해요.'],
    ['trace','잔상','페이크로 카드를 받지 않으면 게이지 +2칸.'],
    ['patience','숨 고르기','후공으로 카드를 받지 않으면 게이지 +2칸.'],
    ['recycle','회생','브레이크를 쓸 때마다 게이지 2칸을 돌려받아요.']
  ]);
  const heroSeats=['panda','cat','ghost','frog','octopus','bat'];
  const validKey=(items,key)=>typeof key==='string'&&Object.hasOwn(items,key);
  function settings(options){
    const rules={};
    for(const key of ['blind','exchange','carry','overtime','joker'])rules[key]=options[key]===true;
    for(const key of ['wait','fake','reserve','gauge','special','powers'])if(options[key]===true)rules[key]=true;
    if(rules.reserve)rules.exchange=false;
    if(rules.fake)rules.blind=true;
    if(rules.powers)rules.hero=validKey(heroes,options.hero)?options.hero:'panda';
    if(Array.isArray(options.perks))rules.perks=Object.freeze(options.perks.filter(k=>validKey(perks,k)));
    if(rules.special&&validKey(traits,options.specialId))rules.specialId=options.specialId;
    if(rules.special&&[0,1,2].includes(options.specialPot))rules.specialPot=options.specialPot;
    if(Array.isArray(options.humans))rules.humans=Object.freeze(options.humans.filter(Number.isInteger));
    return Object.freeze(rules);
  }
  function create(n=4,level=1,rng=Math.random,options={}){
    if(!Number.isInteger(n)||n<4||n>6||![0,1,2].includes(level))throw Error('Invalid settings');
    const rules=settings(options);
    const possible=Object.keys(traits).filter(k=>k!=='treasure'||rules.gauge);
    const special=rules.special?{id:rules.specialId||pick(possible,rng),pot:rules.specialPot??pick([0,1,2],rng)}:null;
    const state={n,level,round:0,turn:0,lead:0,phase:'start',draw:shuffle(deck,rng),history:[],
      options:rules,locked:null,duel:null,discards:[],special,
      players:Array.from({length:n},(_,seat)=>({seat,caught:[0,0],total:0,gauge:0,
        hero:rules.powers?(seat===0?rules.hero:heroSeats[seat]):'',
        perks:seat===0&&rules.perks?rules.perks:[]})),queue:[],position:0};
    startRound(state,rng);
    return state;
  }
  function startRound(g,rng=Math.random){
    if(!['start','break'].includes(g.phase))throw Error('Not between rounds');
    g.round++;g.turn=1;
    if(g.round===1||!g.options.carry)g.pots=limits.map(freshPot);
    for(const p of g.players){
      const carry=g.options.reserve&&g.round===2?p.hand:[];
      p.hand=carry.concat(g.draw.splice(0,g.options.reserve&&g.round===1?5:4));
      p.chips=[0,1,2,3];
      p.exchanged=false;
      charge(g,p,Number(p.hero==='panda')+2*p.perks.filter(k=>k==='boost').length);
    }
    beginTurn(g,rng);
  }
  const trait=(g,i)=>g?.special?.pot===i?g?.special?.id:null;
  function limit(g,i){
    switch(trait(g,i)){
      case 'low':return limits[i]-3;
      case 'chaos':return g.chaosLimit??limits[i];
      default:return limits[i];
    }
  }
  function capacity(g,seat=0){return g.players[seat]?.hero==='bat'?3:4}
  function charge(g,p,amount){
    if(g.options.gauge)p.gauge=Math.min(capacity(g,p.seat),p.gauge+amount);
  }
  function canPower(g,seat=0){
    return !!g.options.gauge&&g.phase==='bet'&&g.players[seat]?.gauge===capacity(g,seat);
  }
  function canWait(g,bid=0){
    const seat=typeof bid==='number'?bid:bid?.seat;
    const chip=typeof bid==='number'?(g.locked?.[seat]?.chip??g.players[seat]?.chips?.[0]):bid?.chip;
    const eligible=g.turn===4||(g.turn===3&&g.players[seat]?.perks?.includes('ambush'));
    return !!g.options.wait&&g.phase==='bet'&&!!eligible&&[0,1,2].includes(chip);
  }
  function canFake(g,bid=0){
    const seat=typeof bid==='number'?bid:bid?.seat;
    return !!g.options.fake&&g.phase==='bet'&&g.locked?.[seat]?.chip===3;
  }
  function priority(g,b){
    if(b.wait)return 'wait';
    const original=b.announced??g?.locked?.[b.seat]?.pot;
    if(b.chip===3&&!b.noPriority&&trait(g,b.pot)!=='magnet'){
      const moved=b.fake||(original!=null&&original!==b.pot);
      if(!moved||g?.players?.[b.seat]?.perks?.includes('prism'))return 'rainbow';
    }
    return 'normal';
  }
  const group={rainbow:0,normal:1,wait:2};
  // Sort by a key per card so a mirrored pot cannot make mixed-pot order cyclic.
  const orderValue=(g,b)=>trait(g,b.pot)==='mirror'?14-b.card.value:b.card.value;
  const fox=(g,b)=>g?.players?.[b.seat]?.hero==='fox';
  function compare(a,b,lead,n,g){
    return group[priority(g,a)]-group[priority(g,b)] ||
      orderValue(g,b)-orderValue(g,a) || Number(fox(g,b))-Number(fox(g,a)) ||
      Number(b.card.red)-Number(a.card.red) ||
      (a.seat-lead+n)%n-(b.seat-lead+n)%n;
  }
  function moves(p,target=null){
    if(target)return p.hand.map(card=>({seat:p.seat,chip:target.chip,pot:target.pot,card}));
    return p.hand.flatMap(card=>p.chips.flatMap(chip=>(chip===3?[0,1,2]:[chip]).map(pot=>({seat:p.seat,card,chip,pot}))));
  }
  function legalTarget(p,m){
    return !!m && p.seat===m.seat && p.chips.includes(m.chip)
      && Number.isInteger(m.pot) && m.pot>=0 && m.pot<3 && (m.chip===3||m.chip===m.pot);
  }
  function legal(p,m,target=null){
    return legalTarget(p,m)&&p.hand.includes(m.card)&&
      (!target||(m.seat===target.seat&&m.chip===target.chip&&m.pot===target.pot));
  }
  function nextSum(g,sum,card,bid){
    if(card.value===0)return g.options.joker?Math.floor(sum/2):sum;
    if(!bid)return sum+card.value;
    const {hero,perks=[]}=g.players[bid.seat??0];
    const effect=trait(g,bid.pot);
    let value=card.value+(effect==='volcano'?1:effect==='ice'?-2:0);
    if(bid.power)value-=perks.includes('cool')?5:3;
    if(hero==='cat'&&card.value>=11)value-=2;
    if(hero==='ghost'&&!card.red)value--;
    if(hero==='frog'&&bid.chip===3)value-=3;
    if(hero==='octopus'&&bid.pot===2)value-=2;
    if(hero==='penguin'&&bid.pot===0)value-=2;
    for(const k of perks){
      if(k==='heart'&&card.suit==='♥')value-=2;
      if(k==='tiny'&&card.value<=4)value--;
      if(k==='green'&&bid.pot===1)value-=2;
      if(k==='last'&&g.turn===4)value-=3;
      if(k==='royal'&&card.value>=11)value-=2;
      if(k==='lucky'&&card.suit==='♦')value-=2;
      if(k==='wild'&&bid.chip===3)value-=3;
    }
    return sum+Math.max(0,value);
  }
  function preview(g,bid){
    const before=g.pots[bid.pot].sum;
    const sum=nextSum(g,before,bid.card,bid);
    return {sum,add:sum-before,limit:limit(g,bid.pot)};
  }

  // At six seats the 48 regular plays leave just six fresh replacements.
  // If needed, draw only from other players' unplayed, returned cards.
  function swap(g,p,card,rng){
    const index=p.hand.indexOf(card);
    if(!g.options.exchange||g.phase!=='bet'||g.locked||p.exchanged||index<0)throw Error('Cannot exchange');
    let replacement;
    if(g.draw.length)replacement=g.draw.shift();
    else{
      const discard=pick(g.discards.filter(d=>d.seat!==p.seat),rng);
      if(!discard)throw Error('No replacement card');
      g.discards.splice(g.discards.indexOf(discard),1);
      replacement=discard.card;
    }
    g.discards.push({seat:p.seat,card});
    p.hand[index]=replacement;p.exchanged=true;
    return replacement;
  }
  function exchange(g,card,rng=Math.random){return swap(g,g.players[0],card,rng)}
  function considerExchange(g,p,rng){
    if(p.exchanged)return;
    const high=p.hand.reduce((a,b)=>a.value>b.value?a:b);
    if(high.value<8)return;
    const room=Math.max(...p.chips.flatMap(i=>i===3?[0,1,2]:[i]).map(i=>limit(g,i)-g.pots[i].sum));
    const crowded=p.hand.filter(c=>c.value>=10).length>=2;
    if(high.value>=room||crowded||(high.value>=11&&g.turn>=3))swap(g,p,high,rng);
  }
  // Only public history, remaining chip colours, pot totals and this bot's own hand are visible.
  function perspective(g,seat){
    const own=g.players[seat];
    const used=g.history.flatMap(h=>h.events.map(e=>e.card.id));
    const known=new Set([...used,...own.hand.map(c=>c.id)]);
    // One observed round is only a hint. No prior is recorded for a seat
    // that could not choose the tactic (e.g. saved rainbow for turn four).
    const reads=g.players.map(()=>({}));
    if(g.options.reserve&&g.options.blind&&g.round===2){
      for(const h of g.history){
        if(h.round!==1||h.events.length!==g.n)continue;
        for(const e of h.events){
          if(e.chip===3)reads[e.seat].fake=!!e.fake;
          else if(h.turn===4)reads[e.seat].wait=!!e.wait;
        }
      }
    }
    return {seat,n:g.n,turn:g.turn,round:g.round,phase:g.phase,lead:g.lead,level:g.level,own,
      options:g.options,locked:g.locked,special:g.special,chaosLimit:g.chaosLimit,
      players:g.players.map(({seat,hero,perks,gauge,total})=>({seat,hero,perks,gauge,total})),reads,
      pots:g.pots.map(p=>({sum:p.sum,count:p.cards.length})),chips:g.players.map(p=>p.chips.slice()),
      unseen:deck.filter(c=>!known.has(c.id))};
  }
  // The same legal options are considered for the acting player and for
  // synthetic hands. Before targets are public we never assume a fake.
  function choicesFor(view,p){
    const target=view.locked?.[p.seat];
    const choices=moves(p,target);
    if(canFake(view,p.seat)){
      for(const card of p.hand)for(let pot=0;pot<3;pot++){
        if(pot!==target.pot)choices.push({...target,pot,card,announced:target.pot,fake:true});
      }
    }
    if(view.options.wait&&view.turn>=3){
      for(const b of choices.slice())if(canWait(view,b))choices.push({...b,wait:true});
    }
    if(canPower(view,p.seat)){
      for(const b of choices.slice())if(nextSum(view,0,b.card,b)>0)choices.push({...b,power:true});
    }
    return choices;
  }
  // Sample secret opponent bids without ever reading their real cards.
  function decide(view,rng=Math.random){
    const {level,own,pots,n,seat,lead,chips,unseen,locked}=view;
    const options=choicesFor(view,own);
    if(options.length===1)return options[0];
    const caps=pots.map((_,i)=>limit(view,i));
    const instant=m=>nextSum(view,pots[m.pot].sum,m.card,m)>=caps[m.pot]?pots[m.pot].count+1:0;
    if(level===0){
      const safe=options.filter(m=>!instant(m));
      return pick(safe.length&&rng()<.76?safe:options,rng);
    }
    const trials=level===2?100:32;
    const risk=options.map(()=>0);
    const late=view.options.reserve&&view.options.blind&&view.round===2;
    const race=late&&view.turn>=3;
    const leadScore=Math.min(...view.players.filter(p=>p.seat!==seat).map(p=>p.total));
    for(let i=0;i<trials;i++){
      const pool=shuffle(unseen,rng),opponents=[];
      for(let s=0;s<n;s++){
        if(s===seat)continue;
        const pseudo={seat:s,chips:chips[s],hand:pool.splice(0,chips[s].length+(view.options.reserve?1:0))};
        const legalBids=choicesFor(view,pseudo),safe=legalBids.filter(m=>!instant(m));
        let choices=(safe.length&&rng()<.86)?safe:legalBids;
        if(late&&locked){
          const read=view.reads[s];
          const key=canFake(view,s)?'fake':canWait(view,s)?'wait':null;
          if(key&&key in read&&rng()<(level===2 ? .50 : .32)){
            const likely=choices.filter(b=>!!b[key]===read[key]);
            if(likely.length)choices=likely;
          }
        }
        let bid=pick(choices,rng);
        // Expect some players to spend a large card on the roomiest pot first.
        if (!locked && view.turn===1 && rng()<.20) {
          const high=pseudo.hand.reduce((x,y)=>x.value>=y.value?x:y);
          bid={seat:s,card:high,chip:rng()<.33?3:2,pot:2};
        } else if(rng()<.56){
          const b=pick(choices,rng);
          if(b.card.value-(b.chip===3?4:0)>bid.card.value-(bid.chip===3?4:0))bid=b;
        }
        opponents.push(bid);
      }
      opponents.sort((a,b)=>compare(a,b,lead,n,view));
      options.forEach((m,k)=>{
        let {sum,count}=pots[m.pot];
        let follower;
        for(const b of opponents){
          if(m.pot!==b.pot)continue;
          if(compare(b,m,lead,n,view)>=0){follower=b;break}
          sum=nextSum(view,sum,b.card,b);count++;
          if(sum>=caps[m.pot]){sum=0;count=0}
        }
        const after=nextSum(view,sum,m.card,m),cap=caps[m.pot];
        const bust=after>=cap;
        if(bust)risk[k]+=count+1;
        // In a close finish, value the change caused by this particular
        // card to the next rival on this pot, including clearing it for them.
        if(race&&follower&&view.players[follower.seat].total===leadScore){
          const beforeCost=nextSum(view,sum,follower.card,follower)>=cap?count+1:0;
          const afterCost=nextSum(view,bust?0:after,follower.card,follower)>=cap?(bust?1:count+2):0;
          risk[k]-=(afterCost-beforeCost)*(level===2 ? .24 : .12);
        }
      });
    }
    // Keep a flexible chip in reserve. Vary each seat's preference for
    // spending a restrictive colour while its pot is still nearly empty.
    // Cat plays high, ghost avoids risk, frog spends rainbow chips,
    // octopus plans more consistently and bat pushes pots near their limit.
    const reserve = (seat===3 ? .05 : .31) + rng()*.25;
    const early = view.turn===1 ? rng()*.095 : .065;
    const riskWeight=seat===2 ? 1.4 : 1;
    const highWeight=seat===1 ? .051 : .033;
    const pressureWeight=seat===5 ? .17 : .065;
    const variation=(level===2 ? .16 : .60)*(seat===4 ? .5 : 1);
    let min=Infinity,best;
    options.forEach((m,k)=>{
      const remaining=caps[m.pot]-nextSum(view,pots[m.pot].sum,m.card,m);
      const pressure=remaining>0 && remaining<=3 ? pressureWeight : 0;
      const energyCost=m.power&&!(view.turn===4&&view.round===2) ? .20 : 0;
      const holdCost=m.wait&&!instant(m) ? .07 : 0;
      const cost=risk[k]/trials*riskWeight - m.card.value*highWeight - pressure
        + (m.chip===3 ? reserve : early*(m.pot-1)) + energyCost + holdCost + rng()*variation;
      if(cost<min){min=cost;best=m}
    });
    return best;
  }
  const targetOf=({seat,chip,pot})=>Object.freeze({seat,chip,pot});
  function beginTurn(g,rng){
    g.lead=((g.round-1)*4+g.turn-1)%g.n;
    g.phase='bet';g.queue=[];g.position=0;g.locked=null;
    if(g.special?.id==='chaos'){
      const i=g.special.pot;
      const planned=limits[i]+[0,3,-2,1][g.turn-1];
      g.chaosLimit=Math.max(planned,g.pots[i].sum+1);
    }
    const bots=g.players.filter(p=>!(g.options.humans??[0]).includes(p.seat));
    if(g.options.exchange)for(const p of bots)considerExchange(g,p,rng);
    // Commit before any human input. In blind mode choose only chips at this point.
    g.sealed=bots.map(p=>{
      const bid=decide(perspective(g,p.seat),rng);
      return g.options.blind?targetOf(bid):bid;
    });
  }
  function lockAll(g,targets){
    if(!g.options.blind||g.phase!=='bet'||g.locked)throw Error('Cannot lock chips');
    if(!Array.isArray(targets)||targets.length!==g.n||g.players.some((p,i)=>!legalTarget(p,targets[i])))throw Error('Invalid target');
    g.locked=Object.freeze(targets.map(targetOf));
    g.sealed=[];
    return g.locked;
  }
  function lock(g,bid,rng=Math.random){
    lockAll(g,[bid,...g.sealed]);
    // Everyone can see the targets; no one can see another player's card.
    g.sealed=g.players.slice(1).map(p=>decide(perspective(g,p.seat),rng));
    return g.locked;
  }
  function reveal(g,bid){
    return revealAll(g,[bid,...g.sealed]);
  }
  // A wire bid never controls a card's value, colour or authored modifiers.
  // Validate all seats before removing any card or chip from a hand.
  function canonical(g,seat,b){
    const p=g.players[seat],target=g.locked?.[seat];
    if(!legalTarget(p,b))throw Error('Invalid bid');
    const card=p.hand.find(c=>c.id===b.card?.id);
    if(!card)throw Error('Card not in hand');
    if(target&&(b.chip!==target.chip||(b.pot!==target.pot&&!canFake(g,seat))))throw Error('Target locked');
    if(b.wait!==undefined&&(typeof b.wait!=='boolean'||(b.wait&&!canWait(g,b))))throw Error('Invalid WAIT');
    if(b.power!==undefined&&(typeof b.power!=='boolean'||(b.power&&!canPower(g,seat))))throw Error('Invalid gauge');
    const move={seat,card,chip:b.chip,pot:b.pot};
    if(b.wait)move.wait=true;
    if(b.power&&nextSum(g,0,card,move)>0)move.power=true;
    if(target&&target.pot!==b.pot){move.fake=true;move.announced=target.pot}
    return move;
  }
  function revealAll(g,bids){
    if(g.phase!=='bet')throw Error('Already submitted');
    if(g.options.blind&&!g.locked)throw Error('Lock chips first');
    if(!Array.isArray(bids)||bids.length!==g.n)throw Error('Invalid bid count');
    const all=g.players.map((_,seat)=>canonical(g,seat,bids[seat]));
    g.queue=all.sort((a,b)=>compare(a,b,g.lead,g.n,g));g.sealed=[];g.locked=null;
    for(const b of g.queue){
      const p=g.players[b.seat];
      p.hand.splice(p.hand.indexOf(b.card),1);p.chips.splice(p.chips.indexOf(b.chip),1);
    }
    g.phase='reveal';g.position=0;
    g.history.push({round:g.round,turn:g.turn,lead:g.lead,counts:g.pots.map(p=>p.cards.length),
      sums:g.pots.map(p=>p.sum),limits:g.pots.map((_,i)=>limit(g,i)),events:[]});
    return g.queue;
  }
  // A tactical bonus is settled once, after normal capture charges. Record only
  // the amount actually granted so a full gauge never shows a fictitious gain.
  function applyPerks(g,p,e){
    const effects=[];
    function refill(key){
      const old=p.gauge;
      charge(g,p,2);
      if(p.gauge>old)effects.push(perks[key].name+' +'+(p.gauge-old)+'칸');
    }
    if(e.wait&&g.turn===3)effects.push('매복 · 3턴 후공');
    if(e.fake&&priority(g,e)==='rainbow')effects.push('프리즘 · 선공');
    if(e.power&&p.perks.includes('cool')){
      const extra=nextSum(g,e.before,e.card,{...e,power:false})-e.sum-3;
      if(extra>0)effects.push('급랭 −'+extra);
    }
    if(e.power&&p.perks.includes('recycle'))refill('recycle');
    if(!e.penalty&&e.fake&&p.perks.includes('trace'))refill('trace');
    if(!e.penalty&&e.wait&&p.perks.includes('patience'))refill('patience');
    if(effects.length)e.perkEffects=effects;
  }
  function resolveNext(g){
    if(g.phase!=='reveal')throw Error('No pending bids');
    const b=g.queue[g.position++],p=g.players[b.seat],pot=g.pots[b.pot],before=pot.sum;
    const previewed=preview(g,b);
    if(b.power)p.gauge=0;
    pot.cards.push(b.card);pot.sum=previewed.sum;
    const penalty=pot.sum>=previewed.limit?pot.cards.length:0;
    if(penalty){
      p.caught[g.round-1]+=penalty;p.total+=penalty;
      charge(g,p,penalty+(trait(g,b.pot)==='treasure'?2:0));
      g.pots[b.pot]=freshPot();
    }
    const event={...b,...previewed,before,penalty,wait:!!b.wait,power:!!b.power,
      fake:!!b.fake,announced:b.announced??b.pot};
    if(p.perks?.length)applyPerks(g,p,event);
    g.history.at(-1).events.push(event);
    if(g.position===g.n)g.phase='settled';
    return event;
  }
  // Replay a finished pot without one rainbow's priority. Report the real
  // penalty avoided, not an estimate made from another player's hidden card.
  function rainbowSave(g,turn,seat){
    if(turn.events.length!==g.n)return 0;
    const play=turn.events.find(e=>e.seat===seat);
    if(!play||priority(g,play)!=='rainbow'||play.penalty)return 0;
    const events=turn.events.filter(e=>e.pot===play.pot);
    let sum=events[0].before,count=turn.counts[play.pot];
    // Cancel priority alone. The frog and wild perks still apply. Use the
    // recorded delta/limit so historical recaps survive later turn changes.
    const bids=events.map(e=>e===play?{...e,noPriority:true}:e);
    bids.sort((a,b)=>compare(a,b,turn.lead,g.n,g));
    for(const b of bids){
      sum=b.card.value===0?nextSum(g,sum,b.card):sum+(b.add??b.card.value);count++;
      const cap=b.limit??limits[b.pot];
      if(b.seat===seat)return sum>=cap?count:0;
      if(sum>=cap){sum=0;count=0}
    }
    return 0;
  }
  function advance(g,rng=Math.random){
    if(g.phase!=='settled')throw Error('Incomplete reveal');
    if(g.turn===4){
      g.phase=g.round===2?'end':'break';
      if(g.phase==='end'&&g.options.overtime){
        const rank=standings(g),tied=rank.filter(p=>p.total===rank[0].total);
        if(tied.length>1){
          const fresh=shuffle(deck,rng),lead=(g.lead+1)%g.n;
          const draws=tied.map((p,i)=>({seat:p.seat,card:fresh[i]}));
          const winner=draws.slice().sort((a,b)=>compare(a,b,lead,g.n))[0].seat;
          g.duel={draws,winner,lead};
        }
      }
    }else{
      g.turn++;beginTurn(g,rng);
    }
  }
  function standings(g){
    const winner=g.duel?.winner;
    return g.players.slice().sort((a,b)=>a.total-b.total||Number(b.seat===winner)-Number(a.seat===winner)||a.seat-b.seat);
  }
  function rank(g,seat){
    if(g.duel?.winner===seat)return 1;
    return 1+g.players.filter(p=>p.total<g.players[seat].total||p.seat===g.duel?.winner).length;
  }
  const api={limits,deck,create,startRound,compare,moves,legal,reveal,resolveNext,advance,standings,perspective,decide,
    nextSum,exchange,lock,rank,rainbowSave,traits,perks,heroes,limit,preview,priority,
    capacity,canPower,canWait,canFake,lockAll,revealAll,choicesFor};
  if(typeof module!=='undefined')module.exports=api;
  else root.Rush=api;
})(globalThis);
