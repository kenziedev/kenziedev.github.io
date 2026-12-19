/* POT RUSH. All mutating game operations run here, independently of rendering. */
(function (root) {
  'use strict';
  const limits = [10, 20, 30];
  const flowLimits = [14, 18, 22];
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
  const freshPot=(keepCards,cards=[])=>keepCards?
    {sum:0,cards:cards.slice(),carriedCount:cards.length}:{sum:0,cards:[]};
  const labels=items=>Object.freeze(Object.fromEntries(items.map(([id,name,desc])=>[id,Object.freeze({name,desc})])));
  const traits=labels([
    ['volcano','화산','카드 숫자에 1을 더해요. 5는 6이 되고 조커는 그대로 0이에요.'],
    ['ice','빙결','카드 숫자에서 2를 빼요. 5를 내면 팟에 3이 더해져요.'],
    ['mirror','거울','먼저 내기, 일반, 늦게 내기 순서는 같아요. 각 그룹에서 작은 숫자부터 내요.'],
    ['dark','암흑','팟의 합계가 안 보여요. 턴 기록에서 누가 뭘 냈는지 확인해 보세요.'],
    ['low','과부하','한도가 3 낮아져서 더 쉽게 터져요.'],
    ['magnet','자석','레인보우도 색 칩과 함께 큰 숫자부터 내요.'],
    ['treasure','보물','이 팟을 터뜨리면 게이지가 2칸 더 차요.'],
    ['chaos','혼돈','턴마다 한도가 바뀌어요. 한도는 팟의 합계보다 항상 1 이상 높아요.']
  ]);
  const heroes=labels([
    ['panda','판다','라운드가 시작될 때마다 게이지가 1칸 차요.'],
    ['cat','모카','J, Q, K를 내면 카드 숫자에서 2를 빼요.'],
    ['ghost','유령이','검은 무늬의 카드는 숫자에서 1을 빼요.'],
    ['frog','개굴','레인보우를 쓰면 카드 숫자에서 3을 빼요.'],
    ['octopus','문어링','파랑 팟에 내면 카드 숫자에서 2를 빼요.'],
    ['bat','밤비','게이지가 3칸만 차도 브레이크를 써요.'],
    ['fox','홍여우','숫자가 같으면 무늬에 상관없이 먼저 내요.'],
    ['penguin','펭귄','빨강 팟에 내면 카드 숫자에서 2를 빼요.']
  ]);
  const perks=labels([
    ['heart','하트 가드','하트 카드를 내면 숫자에서 2를 빼요.'],
    ['boost','예열','라운드가 시작될 때마다 게이지가 2칸 더 차요.'],
    ['cool','급랭','브레이크로 카드 숫자에서 최대 5를 빼요. 8이라면 3이 돼요.'],
    ['tiny','작은 수','4 이하의 카드를 내면 숫자에서 1을 빼요.'],
    ['green','숲의 숨결','초록 팟에 내면 카드 숫자에서 2를 빼요.'],
    ['last','마지막 한 수','매 라운드 4턴에 카드 숫자에서 3을 빼요.'],
    ['royal','왕실 문장','J, Q, K를 내면 카드 숫자에서 2를 빼요.'],
    ['lucky','행운의 보석','다이아몬드 카드를 내면 숫자에서 2를 빼요.'],
    ['wild','무지개빛','레인보우를 쓰면 카드 숫자에서 3을 빼요.'],
    ['ambush','매복','3턴과 4턴에 색 칩을 쓰면 늦게 내기를 고를 수 있어요.'],
    ['prism','프리즘','레인보우로 팟을 바꿔도 먼저 내요. 자석 팟은 제외해요.'],
    ['trace','잔상','레인보우로 팟을 바꿔 벌점을 피하면 게이지가 2칸 차요.'],
    ['patience','숨 고르기','늦게 내기로 벌점을 피하면 게이지가 2칸 차요.'],
    ['recycle','회생','브레이크를 쓸 때마다 게이지 2칸을 돌려받아요.']
  ]);
  const heroSeats=['panda','cat','ghost','frog','octopus','bat'];
  const validKey=(items,key)=>typeof key==='string'&&Object.hasOwn(items,key);
  // Player objects survive both rounds, but neither a replay frame nor any
  // public perspective carries this table. Only the acting AI consults it.
  const playStyles=new WeakMap();
  function assignStyles(g,key){
    const bots=g.players.filter(p=>!(g.options.humans??[0]).includes(p.seat));
    if(!bots.length)return;
    // This stream must never advance the shuffle, draw or tactical RNG.
    let x=2166136261;
    for(let i=0;i<key.length;i++)x=Math.imul(x^key.charCodeAt(i),16777619);
    const roll=()=>{
      let t=x=(x+0x6d2b79f5)>>>0;
      t=Math.imul(t^(t>>>15),t|1);
      t^=t+Math.imul(t^(t>>>7),t|61);
      return ((t^(t>>>14))>>>0)/4294967296;
    };
    const styles=bots.map(()=>({}));
    // Randomize a low-to-high spread independently on every axis. Even with
    // three opponents the mixes differ, without tying a trait to an avatar.
    for(const trait of ['risk','attack','bluff','combo','leader']){
      shuffle(styles,roll).forEach((style,i)=>{
        style[trait]=2*(i+roll())/styles.length-1;
      });
    }
    bots.forEach((p,i)=>playStyles.set(p,Object.freeze(styles[i])));
  }
  function settings(options){
    const rules={};
    for(const key of ['blind','exchange','carry','overtime','joker'])rules[key]=options[key]===true;
    for(const key of ['wait','fake','reserve','gauge','special','powers'])if(options[key]===true)rules[key]=true;
    if(options.refill===true){
      rules.refill=true;
      rules.reserve=true;
      if(options.combo===true)rules.combo=true;
    }else if(options.combo===true)throw Error('Combo needs refill');
    if(options.chain===true){
      if(!rules.combo)throw Error('Chain needs combo');
      rules.chain=rules.blind=true;
      if(options.fullChains===true)rules.fullChains=true;
      if(options.lightChain===true)rules.lightChain=true;
      if(options.strongChain===true)rules.strongChain=true;
      if(rules.gauge){
        if(options.traps===true){
          const cost=options.trapCost??2;
          if(![2,3].includes(cost))throw Error('Invalid trap cost');
          rules.traps=true;
          rules.trapCost=cost;
          if(options.trapRewards===true)rules.trapRewards=true;
        }
      }
    }
    if(rules.combo&&options.freeRuns===true)rules.freeRuns=true;
    if(rules.combo&&options.comboMax!=null){
      if(!Number.isInteger(options.comboMax)||options.comboMax<1||options.comboMax>4)throw Error('Invalid combo limit');
      rules.comboMax=options.comboMax;
    }
    if(options.keepCards===true)rules.keepCards=true;
    if(options.handTax===true)rules.handTax=true;
    if(options.reroute===true){
      const cost=options.rerouteCost??2;
      if(!Number.isInteger(cost)||cost<0||cost>4)throw Error('Invalid reroute cost');
      rules.reroute=true;
      rules.rerouteCost=cost;
      rules.blind=true;
    }
    if(options.adaptive===true){
      if(rules.special||rules.carry)throw Error('Adaptive Classic cannot use pot traits or sum carry');
      rules.adaptive=true;
      const base=options.bases??flowLimits;
      if(!Array.isArray(base)||base.length!==3||![0,1,2].every(i=>Number.isInteger(base[i])&&base[i]>6))throw Error('Invalid limits');
      rules.bases=Object.freeze(base.slice());
    }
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
    if(rules.refill&&n!==4)throw Error('Refill needs four seats');
    const possible=Object.keys(traits).filter(k=>k!=='treasure'||rules.gauge);
    const special=rules.special?{id:rules.specialId||pick(possible,rng),pot:rules.specialPot??pick([0,1,2],rng)}:null;
    const state={n,level,round:0,turn:0,lead:0,phase:'start',draw:shuffle(deck,rng),history:[],
      options:rules,locked:null,duel:null,discards:[],special,
      players:Array.from({length:n},(_,seat)=>({seat,caught:[0,0],total:0,gauge:0,
        ...(rules.trapRewards?{relief:[0,0]}:{}),
        // moves() and legal() can also operate on a detached hand.
        ...(rules.freeRuns?{freeRuns:true}:{}),
        ...(rules.fullChains?{fullChains:true}:{}),
        ...(rules.reroute?{rerouteUsed:false}:{}),
        hero:rules.powers?(seat===0?rules.hero:heroSeats[seat]):'',
        perks:seat===0&&rules.perks?rules.perks:[]})),queue:[],position:0};
    if(n===4&&rules.refill&&!rules.powers&&!rules.special&&typeof options.styleSeed==='string'&&options.styleSeed){
      assignStyles(state,options.styleSeed);
    }
    startRound(state,rng);
    return state;
  }
  function startRound(g,rng=Math.random){
    if(!['start','break'].includes(g.phase))throw Error('Not between rounds');
    g.round++;g.turn=1;
    if(g.options.adaptive)g.caps=g.options.bases.slice();
    if(g.options.keepCards){
      g.pots=limits.map((_,i)=>freshPot(true,g.pots?.[i].cards));
    }else if(g.round===1||!g.options.carry){
      if(g.round>1&&g.options.fullChains)for(const pot of g.pots)g.discards.push(...pot.cards);
      g.pots=limits.map(()=>freshPot());
    }
    for(const p of g.players){
      if(g.options.refill){
        if(g.round===1)p.hand=g.draw.splice(0,6);
        if(g.options.combo)p.comboUsed=false;
        if(g.options.comboMax)p.combos=0;
      }else{
        const carry=g.options.reserve&&g.round===2?p.hand:[];
        p.hand=carry.concat(g.draw.splice(0,g.options.reserve&&g.round===1?5:4));
      }
      p.chips=[0,1,2,3];
      p.exchanged=false;
      charge(g,p,Number(p.hero==='panda')+2*p.perks.filter(k=>k==='boost').length);
    }
    beginTurn(g,rng);
  }
  const trait=(g,i)=>g?.special?.pot===i?g?.special?.id:null;
  function limit(g,i){
    if(g?.caps)return g.caps[i];
    switch(trait(g,i)){
      case 'low':return limits[i]-3;
      case 'chaos':return g.chaosLimit??limits[i];
      default:return limits[i];
    }
  }
  // Caps are immutable for the entire reveal. A pot can burst several times,
  // but its cap grows only once. Shrinking never triggers an automatic catch.
  function nextLimits(g){
    if(!g.options.adaptive)return g.pots.map((_,i)=>limit(g,i));
    if(g.phase!=='settled')return g.caps.slice();
    if(g.turn===4)return g.options.bases.slice();
    const events=g.history.at(-1).events;
    return g.caps.map((cap,i)=>{
      const base=g.options.bases[i],pot=g.pots[i];
      if(events.some(e=>e.pot===i&&e.penalty))return Math.min(base+4,cap+4);
      return pot.cards.length?Math.max(pot.sum+1,base-6,cap-2):cap;
    });
  }
  function capacity(g,seat=0){return g.players[seat]?.hero==='bat'?3:4}
  function feesFor(counts){
    const max=Math.max(...counts);
    const tied=counts.filter(n=>n===max).length;
    const fee=tied===counts.length?0:tied===1?2:1;
    return counts.map(n=>n===max?fee:0);
  }
  function handFees(g){
    return feesFor(g.players.map(p=>p.hand?.length??p.handSize));
  }
  function charge(g,p,amount){
    if(g.options.gauge)p.gauge=Math.min(capacity(g,p.seat),p.gauge+amount);
  }
  function canPower(g,seat=0){
    return !!g.options.gauge&&g.phase==='bet'&&g.players[seat]?.gauge===capacity(g,seat);
  }
  function chainBonus(g,chain){
    return !g.options.strongChain?2:chain.kind==='triple'?4:5;
  }
  // The snapshot at the start of the destination turn determines the bonus.
  // A placement estimate is never used to settle a card.
  function trapBonus(count){return Math.min(9,1+count)}
  // Gameplay and impact feedback must agree. Remove one charge, replay only
  // that pot, and preserve all other effects, actually played cards and order.
  function attackDeltas(g,h,a){
    const pot=a.pot,changes=[];
    if(!h.charges?.[pot]||h.charges[pot]<a.value)return changes;
    let sum=h.sums[pot],count=h.counts[pot],bonus=h.charges[pot]-a.value;
    for(const e of h.events){
      if(e.pot!==pot)continue;
      sum=nextSum(g,sum,e.card,{...e,bonus});
      bonus=0;
      count+=size(e);
      const without=sum>=e.limit?count:0;
      if(without)sum=count=0;
      const delta=e.penalty-without;
      if(delta)changes.push({target:e.seat,delta,actual:e.penalty,without});
    }
    return changes;
  }
  // One automatic reward per active trap. Resolve after all bids (including
  // brake use and catches), before the end-of-match hand tax. Never erase
  // captured cards or change the score shown for an earlier round.
  function settleTraps(g,h){
    h.trapRewards=[];
    for(const trap of h.traps){
      const {seat,pot}=trap,p=g.players[seat];
      if(!h.events.some(e=>e.pot===pot)){
        const before=p.gauge;
        charge(g,p,1);
        h.trapRewards.push({seat,pot,kind:'refund',amount:p.gauge-before});
      }else if(attackDeltas(g,h,trap).some(e=>e.target!==seat&&e.delta>0)){
        const amount=Math.min(1,p.total);
        p.total-=amount;
        p.relief[g.round-1]+=amount;
        h.trapRewards.push({seat,pot,kind:'hit',amount});
      }
    }
  }
  function canAttack(g,seat,kind){
    return kind==='trap'&&!!g.options.traps&&!g.locked&&g.phase==='bet'&&
      g.players[seat]?.gauge>=g.options.trapCost&&!(g.round===2&&g.turn===4);
  }
  function validateAttack(g,b){
    const a=b.attack;
    if(a==null)return null;
    if(!canAttack(g,b.seat,a.kind)||![0,1,2].includes(a.pot)||b.power)throw Error('Invalid trap');
    return Object.freeze({seat:b.seat,kind:'trap',pot:a.pot,value:trapBonus(g.pots[a.pot].cards.length)});
  }
  function canWait(g,bid=0){
    const seat=typeof bid==='number'?bid:bid?.seat;
    if(typeof bid==='object'&&isReroute(g,bid))return false;
    const chip=typeof bid==='number'?(g.locked?.[seat]?.chip??g.players[seat]?.chips?.[0]):bid?.chip;
    const eligible=g.turn===4||(g.turn===3&&g.players[seat]?.perks?.includes('ambush'));
    return !!g.options.wait&&g.phase==='bet'&&!!eligible&&[0,1,2].includes(chip);
  }
  function canFake(g,bid=0){
    const seat=typeof bid==='number'?bid:bid?.seat;
    return !!g.options.fake&&g.phase==='bet'&&g.locked?.[seat]?.chip===3&&!g.locked[seat].chain;
  }
  // A regular chip may change destination only once in the whole match,
  // only after the last chip reveal of a round. Declarations stay fixed.
  function canReroute(g,seat=0){
    const target=g.locked?.[seat];
    return !!g.options.reroute&&g.phase==='bet'&&g.turn===4&&
      !!target&&target.chip!==3&&!target.chain&&g.players[seat]?.rerouteUsed===false;
  }
  function rerouteTarget(g,seat,pot){
    return canReroute(g,seat)&&[0,1,2].includes(pot)&&pot!==g.locked[seat].pot;
  }
  function isReroute(g,bid){
    if(!g.options.reroute||!bid)return false;
    // A completed event can be reviewed while a different turn is active.
    if(g.phase!=='bet'||bid.before!=null)return bid.reroute===true;
    return rerouteTarget(g,bid.seat??0,bid.pot);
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
  function comboKind(a,b){
    if(!a?.value||!b?.value||a===b||(a.id!=null&&a.id===b.id))return '';
    if(a.value===b.value)return 'pair';
    return a.suit&&a.suit===b.suit&&Math.abs(a.value-b.value)===1?'straight':'';
  }
  function straight3(a,b,c){
    if(!a?.value||!b?.value||!c?.value||!a.suit||a.suit!==b.suit||a.suit!==c.suit)return false;
    const x=a.value,y=b.value,z=c.value;
    return x!==y&&x!==z&&y!==z&&Math.max(x,y,z)-Math.min(x,y,z)===2;
  }
  function canCombo(g,p,a,b){
    const kind=comboKind(a,b);
    return !!kind&&(p.comboUsed===false||kind==='straight'&&!!(g?g.options.freeRuns:p.freeRuns));
  }
  // Full declarations reuse the checked proof cards on the wire. Only normal
  // straights have a third field, and older declarations do not spend proof.
  function cards(b){
    if(b.chain?.full)return [b.card,b.second,...b.chain.proof];
    return b.third?[b.card,b.second,b.third]:b.second?[b.card,b.second]:[b.card];
  }
  const size=b=>b.chain?.full?2+b.chain.proof.length:b.third?3:b.second?2:1;
  function refillCount(g,bid,handBefore){
    if(!g.options.refill||g.round===2&&g.turn===4)return 0;
    if(!g.options.fullChains)return 1;
    // A combo normally costs one net card. Never start a turn below three.
    const n=size(bid);
    return Math.max(1,n-1,3-(handBefore-n));
  }
  // A combo has one initiative card. Never let selection order break a tie.
  const rankOrder=(a,b)=>b.value-a.value||Number(b.red)-Number(a.red)||a.id-b.id;
  function normalizeBid(b){
    const {card:a,second:c}=b;
    if(!c||!a)return {...b};
    if(b.chain?.full){
      // The first pair is the player's choice of value and initiative. Sort
      // ties inside each pair without promoting a higher secondary pair.
      if(b.chain.kind==='twoPair'){
        const [card,second]=[a,c].sort(rankOrder);
        return {...b,card,second,chain:{...b.chain,proof:b.chain.proof.slice().sort(rankOrder)}};
      }
      const [card,second,...proof]=cards(b).sort(rankOrder);
      return {...b,card,second,chain:{...b.chain,proof}};
    }
    if(b.third){
      const [card,second,third]=[a,c,b.third].sort((x,y)=>y.value-x.value);
      return {...b,card,second,third};
    }
    return rankOrder(a,c)>0?{...b,card:c,second:a}:{...b};
  }
  // Only authoritative player state determines whether proof is spent.
  function chainOptions(p,b){
    if(p.comboUsed||!b?.second||b.third!=null||![0,1,2].includes(b.pot))return [];
    const a=p.hand.find(c=>c.id===b.card?.id),d=p.hand.find(c=>c.id===b.second.id);
    if(comboKind(a,d)!=='pair')return [];
    const pots=[0,1,2].filter(i=>i!==b.pot),out=[];
    const rest=p.hand.filter(c=>c!==a&&c!==d&&c.value);
    for(let i=0;i<rest.length;i++){
      const c=rest[i];
      if(c.value===a.value)out.push({kind:'triple',proof:[c],pots:pots.slice()});
      else for(let j=0;j<i;j++)if(rest[j].value===c.value){
        for(const pot of pots)out.push({kind:'twoPair',proof:[rest[j],c],pots:[pot]});
      }
    }
    if(p.fullChains)for(const c of out)c.full=true;
    return out;
  }
  function sameChain(a,b){
    return b?.kind===a.kind&&Array.isArray(b.pots)&&a.pots.length===b.pots.length&&
      a.pots.every(i=>b.pots.includes(i))&&Array.isArray(b.proof)&&a.proof.length===b.proof.length&&
      a.proof.every(c=>b.proof.some(k=>k?.id===c.id));
  }
  function fullMove(p,b,target,chain=target.chain){
    const valid=chainOptions(p,b).find(c=>sameChain(c,chain));
    return valid?normalizeBid({...b,chain:valid}):null;
  }
  function matchesLock(m,t){
    if(!t?.chain)return !m.chain;
    const pair=normalizeBid({card:m.card,second:m.second});
    return pair.card?.id===t.card.id&&pair.second?.id===t.second.id&&(!m.chain||sameChain(t.chain,m.chain));
  }
  function moves(p,target=null,g=null){
    if(target?.chain)return [{...target}];
    const out=[];
    function add(card,second,third){
      function push(chip,pot){
        const bid={seat:p.seat,card,chip,pot};
        if(second)bid.second=second;
        if(third)bid.third=third;
        out.push(bid);
      }
      if(target)return push(target.chip,target.pot);
      for(const chip of p.chips){
        if(chip===3)for(let pot=0;pot<3;pot++)push(chip,pot);
        else push(chip,chip);
      }
    }
    for(const card of p.hand)add(card);
    const freeRuns=g?g.options.freeRuns:p.freeRuns;
    if(p.comboUsed===false||freeRuns){
      for(let i=0;i<p.hand.length;i++)for(let j=0;j<i;j++){
        if(!canCombo(g,p,p.hand[i],p.hand[j]))continue;
        const pair=normalizeBid({card:p.hand[i],second:p.hand[j]});
        add(pair.card,pair.second);
        // Extend only the highest two cards so every run occurs exactly once.
        if(freeRuns&&pair.card.value!==pair.second.value){
          const third=p.hand.find(c=>c.suit===pair.card.suit&&c.value===pair.second.value-1);
          if(third)add(pair.card,pair.second,third);
        }
      }
    }
    return out;
  }
  function legalTarget(p,m){
    return !!m && p.seat===m.seat && p.chips.includes(m.chip)
      && Number.isInteger(m.pot) && m.pot>=0 && m.pot<3 && (m.chip===3||m.chip===m.pot);
  }
  function legal(p,m,target=null){
    if(!legalTarget(p,m)||!p.hand.includes(m.card))return false;
    if(target&&(m.seat!==target.seat||m.chip!==target.chip||m.pot!==target.pot))return false;
    if(m.third!=null){
      if(!p.freeRuns||!p.hand.includes(m.second)||!p.hand.includes(m.third)||!straight3(m.card,m.second,m.third))return false;
    }else if(m.second!=null&&(!p.hand.includes(m.second)||!canCombo(null,p,m.card,m.second)))return false;
    if(p.fullChains&&target?.chain){
      const declared=fullMove(p,m,target,m.chain);
      return !!declared&&matchesLock(declared,target);
    }
    return target?matchesLock(m,target):!m.chain||chainOptions(p,m).some(c=>sameChain(c,m.chain));
  }
  // Every submitted card counts toward a catch. A full declaration adds
  // only its lead rank, including when the player picked the lower pair.
  function playValue(bid,g,card=bid.card){
    const single=bid.chain&&(g?g.options.fullChains||g.options.lightChain:bid.chain.full||bid.lightChain);
    return card.value+(single?0:(bid.second?.value||0)+(bid.third?.value||0));
  }
  function nextSum(g,sum,card,bid){
    const extra=isReroute(g,bid)?g.options.rerouteCost:0;
    if(card.value===0)return (g.options.joker?Math.floor(sum/2):sum)+(bid?.bonus||0)+extra;
    if(!bid)return sum+card.value;
    const {hero,perks=[]}=g.players[bid.seat??0];
    const effect=trait(g,bid.pot);
    let value=playValue(bid,g,card)+(effect==='volcano'?1:effect==='ice'?-2:0);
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
    return sum+Math.max(0,value)+(bid.bonus||0)+extra;
  }
  function preview(g,bid){
    const before=g.pots[bid.pot].sum;
    const bonus=bid.bonus??g.charges?.[bid.pot]??0;
    const sum=nextSum(g,before,bid.card,bonus?{...bid,bonus}:bid);
    const result={sum,add:sum-before,limit:limit(g,bid.pot)};
    if(isReroute(g,bid)){
      result.reroute=true;
      result.rerouteCost=g.options.rerouteCost;
    }
    if(g.options.chain)result.bonus=bonus;
    return result;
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
    const used=[],handSizes=Array(g.n).fill(6);
    // After a public reshuffle, captured cards may be dealt again. Keep
    // excluding cards still in pots and plays made since that reshuffle.
    if(g.recycledAfter)used.push(...g.recycledPotIds);
    for(let i=0;i<g.history.length;i++)for(const e of g.history[i].events){
      if(!g.recycledAfter||i>=g.recycledAfter)for(const c of cards(e))used.push(c.id);
      handSizes[e.seat]+=(e.refillCount??1)-size(e);
    }
    const known=new Set([...used,...own.hand.map(c=>c.id)]);
    // Proof and committed pairs are public. Only remember cards not already played.
    let shown;
    if(g.options.chain){
      shown=g.players.map(()=>[]);
      function remember(s,card){
        if(known.has(card.id))return;
        known.add(card.id);shown[s].push(card);
      }
      for(const h of g.history)for(const e of h.events)if(e.chain&&!e.chain.full){
        for(const card of e.chain.proof)remember(e.seat,card);
      }
      for(const e of g.locked||[])if(e.chain){
        for(const card of [e.card,e.second,...e.chain.proof])remember(e.seat,card);
      }
    }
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
      ...(g.caps?{caps:g.caps.slice()}:{}),
      ...(g.options.chain?{shown,carried:g.carried.slice(),charges:g.charges.slice(),
        ...(g.traps?{traps:g.traps.slice(),attacks:g.attacks.slice()}:{}),
      }:{}),
      options:g.options,locked:g.locked,special:g.special,chaosLimit:g.chaosLimit,
      players:g.players.map(({seat,hero,perks,gauge,total,comboUsed,combos,rerouteUsed})=>({
        seat,hero,perks,gauge,total,...(g.options.reroute?{rerouteUsed}:{}),
        ...(g.options.refill?{comboUsed,...(g.options.comboMax?{combos}:{}),handSize:handSizes[seat]}:{})
      })),reads,
      pots:g.pots.map(p=>({sum:p.sum,count:p.cards.length})),chips:g.players.map(p=>p.chips.slice()),
      unseen:deck.filter(c=>!known.has(c.id))};
  }
  // The same legal options are considered for the acting player and for
  // synthetic hands. Before targets are public we never assume a fake.
  function choicesFor(view,p){
    const target=view.locked?.[p.seat];
    const choices=moves(p,target,view);
    // Declarations are optional and only made by real seats before chip reveal.
    if(view.options.chain&&!view.locked&&p.seat===view.seat&&!p.comboUsed){
      for(const b of choices.slice())if(b.second){
        for(const chain of chainOptions(p,b)){
          const declaration={...b,chain,...(view.options.lightChain?{lightChain:true}:{})};
          if(!chain.full){choices.push(declaration);continue}
          // Keep both lead ranks of a two-pair, but only one of the three
          // equivalent ways to form a triple.
          const move=normalizeBid(declaration);
          if(move.card===b.card&&move.second===b.second)choices.push(move);
        }
      }
    }
    if(canFake(view,p.seat)){
      for(const move of choices.slice())for(let pot=0;pot<3;pot++){
        if(pot!==target.pot)choices.push({...move,pot,announced:target.pot,fake:true});
      }
    }
    if(view.options.wait&&view.turn>=3){
      for(const b of choices.slice())if(canWait(view,b))choices.push({...b,wait:true});
    }
    if(canPower(view,p.seat)){
      for(const b of choices.slice())if(nextSum(view,0,b.card,b)>0)choices.push({...b,power:true});
    }
    // Add these last so no power, delay, or second card can be combined.
    if(canReroute(view,p.seat)){
      for(const card of p.hand)for(let pot=0;pot<3;pot++)if(pot!==target.pot){
        choices.push({seat:p.seat,chip:target.chip,pot,card,announced:target.pot,
          reroute:true,rerouteCost:view.options.rerouteCost});
      }
    }
    return choices;
  }
  // Sample secret opponent bids without ever reading their real cards.
  function decide(view,rng=Math.random){
    const style=playStyles.get(view.own);
    const chosen=chooseCard(view,rng,style);
    if(!canAttack(view,view.seat,'trap'))return chosen;
    const {seat,players,chips,turn,pots}=view;
    const leader=Math.min(...players.filter(p=>p.seat!==seat).map(p=>p.total));
    const room=p=>limit(view,p)-pots[p].sum-view.charges[p];
    const danger=room(chosen.pot)-playValue(chosen,view);
    const refresh=turn===4;
    // Preserve a full brake in immediate danger. Compare exposed opponents'
    // unspent chips and avoid trapping the last colour we must play ourselves.
    if(canPower(view,seat)&&danger<=0&&danger>=-2&&chosen.card.value>0)return chosen;
    let best=null,threshold=.69+(danger<=3?.30:0)+(view.level===0?.18:0);
    if(style)threshold-=.36*style.attack;
    for(let i=0;i<3;i++){
      const space=room(i)-(chosen.chain?.pots.includes(i)?chainBonus(view,chosen.chain):0);
      const mine=chosen.pot===i;
      const remaining=space-(mine?playValue(chosen,view):0);
      const sizeNext=remaining<=0?0:pots[i].count+(mine?size(chosen):0);
      const value=trapBonus(sizeNext);
      const ownNext=!refresh&&chips[seat].some(c=>c!==chosen.chip&&c===i);
      let pressure=0;
      for(const p of players){
        if(p.seat===seat)continue;
        const left=chips[p.seat];
        const color=left.includes(i),wild=left.includes(3);
        if(!refresh&&!color&&!wild)continue;
        const likely=refresh?.29:color?1/left.length:wild?.48/left.length:0;
        const weight=p.total===leader?1.45+(style?.leader||0)*.40:1/(1+.1*(p.total-leader));
        pressure+=likely*weight;
      }
      if(!pressure)continue;
      const distance=refresh?(view.options.bases||limits)[i]:Math.max(1,remaining-2);
      const fit=distance===1?.38:distance<=value?.74:distance<=value+7?1:distance<=value+11?.72:.18;
      const exposure=ownNext?(turn===3?.75:.24):0;
      const score=pressure*(.54+.17*value)*fit-exposure+rng()*.14;
      if(score>threshold){threshold=score;best={kind:'trap',pot:i}}
    }
    if(!best)return chosen;
    const bid={...chosen,attack:best};delete bid.power;
    return bid;
  }
  function chooseCard(view,rng,style){
    const {level,own,pots,n,seat,lead,chips,unseen,locked}=view;
    const options=choicesFor(view,own);
    if(options.length===1)return options[0];
    const caps=pots.map((_,i)=>limit(view,i));
    const charges=view.charges;
    const instant=m=>nextSum(view,pots[m.pot].sum,m.card,m)+(charges?.[m.pot]||0)>=caps[m.pot]?pots[m.pot].count+size(m):0;
    if(level===0){
      const safe=options.filter(m=>!instant(m));
      if(!style)return pick(safe.length&&rng()<.76?safe:options,rng);
      // Easy still only checks immediate overflow, with no hidden-card trials.
      const pool=safe.length&&rng()<.76-.13*style.risk?safe:options;
      const weights=pool.map(m=>Math.max(.2,1+(m.second ? .48*style.combo : 0)
        +(m.chain ? .25*style.attack : 0)+(m.fake||m.reroute||m.wait ? .6*style.bluff : 0)
        -(m.power ? .35*style.attack : 0)));
      let point=rng()*weights.reduce((a,b)=>a+b,0);
      for(let i=0;i<pool.length;i++)if((point-=weights[i])<=0)return pool[i];
      return pool.at(-1);
    }
    const trials=level===2?100:32;
    const risk=options.map(()=>0);
    const late=view.options.reserve&&view.options.blind&&view.round===2;
    const race=late&&view.turn>=3;
    const feeFinal=view.options.handTax&&late&&view.turn===4;
    const most=view.options.handTax&&view.players.every(p=>p.handSize<=own.hand.length);
    const feeSavings=[0,0,0,0,0];
    const leadScore=Math.min(...view.players.filter(p=>p.seat!==seat).map(p=>p.total));
    for(let i=0;i<trials;i++){
      const pool=shuffle(unseen,rng),opponents=[];
      for(let s=0;s<n;s++){
        if(s===seat)continue;
        const handSize=view.players[s].handSize??(chips[s].length+(view.options.reserve?1:0));
        const shown=view.shown?.[s];
        const hand=shown?.length?shown.concat(pool.splice(0,handSize-shown.length)):pool.splice(0,handSize);
        const pseudo={seat:s,chips:chips[s],comboUsed:view.players[s].comboUsed,hand};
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
      if(feeFinal){
        // Estimate the final fee against the same public-information samples
        // as the pot risk. A common one-card discard cancels in comparisons.
        const counts=view.players.map(p=>p.handSize);
        for(const b of opponents)counts[b.seat]-=size(b)-1;
        const singleFee=feesFor(counts)[seat];
        const maxPlay=view.options.fullChains?4:view.options.freeRuns?3:2;
        for(let n=2;n<=maxPlay&&n<=own.hand.length;n++){
          counts[seat]--;
          feeSavings[n]+=singleFee-feesFor(counts)[seat];
        }
      }
      opponents.sort((a,b)=>compare(a,b,lead,n,view));
      // Evaluate +2 against the first simulated visitor to each side pot once per trial.
      let attackValues;
      if(charges&&!locked){
        attackValues=[0,0,0];
        for(let pot=0;pot<3;pot++){
          const first=opponents.find(b=>b.pot===pot);
          if(!first){
            // Only a fresh +2 could survive an empty pot. A remaining colour
            // chip can force its owner (including us) into that pot next turn.
            if(view.turn<4&&caps[pot]-pots[pot].sum<=chainBonus(view,{kind:"twoPair"})){
              const exposed=chips.filter(list=>list.includes(pot)).length;
              const mine=Number(chips[seat].includes(pot));
              attackValues[pot]=(exposed-2*mine)*.08*(pots[pot].count+1);
            }
            continue;
          }
          const after=nextSum(view,pots[pot].sum,first.card,first)+charges[pot];
          if(after<caps[pot]&&after+chainBonus(view,{kind:"twoPair"})>=caps[pot]){
            const multiplier=view.players[first.seat].total===leadScore ? .36+.12*(style?.leader||0) : .20;
            attackValues[pot]=[multiplier*(pots[pot].count+size(first)),caps[pot]-after];
          }
        }
      }
      options.forEach((m,k)=>{
        let {sum,count}=pots[m.pot];
        if(m.chain&&attackValues)for(const i of m.chain.pots){
          const a=attackValues[i];
          risk[k]-=Array.isArray(a)?(a[1]<=chainBonus(view,m.chain)?a[0]:0):a;
        }
        let bonus=charges?.[m.pot]||0;
        let follower;
        for(const b of opponents){
          if(m.pot!==b.pot)continue;
          if(compare(b,m,lead,n,view)>=0){follower=b;break}
          sum=nextSum(view,sum,b.card,b)+bonus;bonus=0;count+=size(b);
          if(sum>=caps[m.pot]){sum=0;count=0}
        }
        const after=nextSum(view,sum,m.card,m)+bonus,cap=caps[m.pot];
        const bust=after>=cap;
        if(bust)risk[k]+=count+size(m);
        // In a close finish, value the change caused by this particular
        // card to the next rival on this pot, including clearing it for them.
        if(follower&&(race||m.second)){
          const isLeader=view.players[follower.seat].total===leadScore;
          const beforeCost=nextSum(view,sum,follower.card,follower)+bonus>=cap?count+size(follower):0;
          const afterCost=nextSum(view,bust?0:after,follower.card,follower)>=cap?(bust?0:count+size(m))+size(follower):0;
          const attack=race&&isLeader?(level===2 ? .24 : .12):m.second?(isLeader ? .125 : .08):0;
          risk[k]-=(afterCost-beforeCost)*attack*(style&&isLeader?1+.55*style.leader:1);
        }
      });
    }
    // The legacy policy is retained for deterministic tutorials and controls.
    // Styles alter only the price of a legal choice, never its resolution.
    const reserve = (style ? .22-.17*style.bluff : seat===3 ? .05 : .31) + rng()*.25;
    const early = view.turn===1 ? rng()*.095 : .065;
    const riskWeight=style ? 1.13-.38*style.risk : seat===2 ? 1.4 : 1;
    const highWeight=style ? .039+.015*style.risk : seat===1 ? .051 : .033;
    const pressureWeight=style ? .065+.05*style.risk : seat===5 ? .17 : .065;
    const variation=(level===2 ? .16 : .60)*(seat===4 ? .5 : 1);
    let min=Infinity,best;
    options.forEach((m,k)=>{
      const remaining=caps[m.pot]-nextSum(view,pots[m.pot].sum,m.card,m)-(charges?.[m.pot]||0);
      const pressure=remaining>0 && remaining<=3 ? pressureWeight : 0;
      const energyCost=m.power&&!(view.turn===4&&view.round===2) ? .20 : 0;
      const holdCost=m.wait&&!instant(m) ? .07 : 0;
      // Prefer preserving the once-per-match exit for the second round
      // unless the forecast points to an appreciable first-round penalty.
      const routeCost=m.reroute?(view.round===1 ? .80 : .08):0;
      // Save flexibility unless we can threaten a stack, gain a charge or finish.
      let comboCost=0;
      if(m.second){
        comboCost=view.turn===4?-.12:.04;
        if(feeFinal)comboCost-=feeSavings[size(m)]/trials*riskWeight;
        else if(most)comboCost-=race ? .50 : .28;
        if(m.chain&&!locked)comboCost-=m.chain.kind==='triple' ? .34 : .25;
        if(remaining>0&&remaining<=3)comboCost-=.34;
        if(view.options.gauge&&!(view.round===2&&view.turn===4)&&(m.power||own.gauge<capacity(view,seat))&&
          comboKind(m.card,m.second)==='straight')comboCost-=.23;
      }
      const preference=style ? (m.second ? -.23*style.combo : 0)
        + (m.chain ? -.13*style.attack : 0)
        + (m.fake||m.reroute||m.wait ? -.23*style.bluff : 0)
        + .65*energyCost*style.attack : 0;
      const cost=risk[k]/trials*riskWeight - m.card.value*highWeight - pressure + comboCost + preference
        + (m.chip===3 ? reserve : early*(m.pot-1)) + energyCost + holdCost + routeCost + rng()*variation;
      if(cost<min){min=cost;best=m}
    });
    return best;
  }
  const targetOf=({seat,chip,pot,card,second,chain,lightChain,attack})=>Object.freeze({
    seat,chip,pot,...(chain?{card,second,chain,...(lightChain?{lightChain:true}:{})}:{}),...(attack?{attack}:{})
  });
  function publicTarget(g,b){
    const p=g.players[b?.seat];
    if(!p||!Number.isInteger(b.seat)||!legalTarget(p,b))throw Error('Invalid target');
    const attack=validateAttack(g,b);
    if(!b.chain)return targetOf({...b,attack});
    if(!g.options.chain)throw Error('Chain disabled');
    const proof=chainOptions(p,b).find(c=>sameChain(c,b.chain));
    if(!proof)throw Error('Invalid chain');
    const card=p.hand.find(c=>c.id===b.card.id),second=p.hand.find(c=>c.id===b.second.id);
    const move=normalizeBid({...b,attack,card,second,chain:proof,lightChain:g.options.lightChain});
    Object.freeze(move.chain.proof);Object.freeze(move.chain.pots);Object.freeze(move.chain);
    return targetOf(move);
  }
  function beginTurn(g,rng){
    if(g.options.chain){
      // Keep the incoming amount separate. A new reservation on the same
      // pot must not extend the lifetime of an earlier, unspent reservation.
      g.carried=g.turn===1?[0,0,0]:g.history.at(-1).nextCharges.slice();
      g.charges=g.carried.slice();
      if(g.options.traps){
        // Traps have their own clock, including the transition from R1T4 to R2T1.
        g.traps=(g.history.at(-1)?.attacks||[]).map(a=>Object.freeze({
          ...a,value:trapBonus(g.pots[a.pot].cards.length)
        }));
        g.attacks=[];
        for(const trap of g.traps)g.charges[trap.pot]+=trap.value;
      }
    }
    if(g.options.refill){
      // Deal the regular card to each seat first, then extra passes. Never
      // refill at the break itself: the final R1 play pays out on R2 turn 1.
      const counts=g.players.map(p=>{
        p.drawnId=null;
        if(g.options.fullChains)p.drawnIds=[];
        if(g.turn===1&&g.round===1)return 0;
        return g.options.fullChains?g.history.at(-1)?.events.find(e=>e.seat===p.seat)?.refillCount??1:1;
      });
      for(let pass=0;pass<Math.max(...counts);pass++)for(const p of g.players){
        if(counts[p.seat]<=pass)continue;
        if(!g.draw.length&&g.options.fullChains){
          // discards holds only captured cards. Neither a live hand nor a
          // face-down card carried in a pot can be recycled.
          g.draw=shuffle(g.discards,rng);g.discards=[];
          g.recycledAfter=g.history.length;
          g.recycledPotIds=g.pots.flatMap(pot=>pot.cards.map(c=>c.id));
        }
        const drawn=g.draw.shift();
        if(!drawn)throw Error('Missing refill');
        p.drawnId=drawn.id;
        if(g.options.fullChains)p.drawnIds.push(drawn.id);
        p.hand.push(drawn);
      }
    }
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
    if(!Array.isArray(targets)||targets.length!==g.n||g.players.some((p,i)=>targets[i]?.seat!==p.seat))throw Error('Invalid target');
    g.locked=Object.freeze(targets.map(b=>publicTarget(g,b)));
    // Validate all four targets before spending any gauge.
    if(g.options.chain)for(const t of g.locked){
      if(t.chain)for(const i of t.chain.pots)g.charges[i]+=chainBonus(g,t.chain);
      if(t.attack){
        const a=t.attack;
        g.players[t.seat].gauge-=g.options.trapCost;
        g.attacks.push(a);
      }
    }
    g.sealed=[];
    return g.locked;
  }
  function lock(g,bid,rng=Math.random){
    lockAll(g,[bid,...g.sealed]);
    // Only the target and explicitly declared pair and proof are public.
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
    // Never trust a claimed move, cost or historical event on the wire.
    const reroute=rerouteTarget(g,seat,b?.pot);
    if(!legalTarget(p,reroute?{...b,pot:target.pot}:b))throw Error('Invalid bid');
    if(reroute&&(b.second!=null||b.third!=null||b.chain||b.power||b.wait))throw Error('Reroute needs one unmodified card');
    const card=p.hand.find(c=>c.id===b.card?.id);
    if(!card)throw Error('Card not in hand');
    if(target&&(b.chip!==target.chip||(b.pot!==target.pot&&!canFake(g,seat)&&!reroute)))throw Error('Target locked');
    if(b.wait!==undefined&&(typeof b.wait!=='boolean'||(b.wait&&!canWait(g,b))))throw Error('Invalid WAIT');
    if(b.power!==undefined&&(typeof b.power!=='boolean'||(b.power&&!canPower(g,seat))))throw Error('Invalid gauge');
    let move={seat,card,chip:b.chip,pot:b.pot};
    if(b.third!=null){
      const second=p.hand.find(c=>c.id===b.second?.id),third=p.hand.find(c=>c.id===b.third.id);
      if(!g.options.freeRuns||!straight3(card,second,third))throw Error('Invalid straight');
      move=normalizeBid({...move,second,third});
    }else if(b.second!=null){
      const second=p.hand.find(c=>c.id===b.second.id);
      if(!g.options.combo||!canCombo(g,p,card,second))throw Error('Invalid combo');
      move=normalizeBid({...move,second});
    }
    if(target?.chain&&g.options.fullChains){
      // Rebind every committed card to this hand. Restoring JSON snapshots
      // recreates the card objects in a locked target independently of hand.
      move=fullMove(p,move,target,b.chain);
      if(!move||!matchesLock(move,target))throw Error('Chain locked');
    }else{
      if(!matchesLock({...move,chain:b.chain},target))throw Error('Chain locked');
      if(target?.chain)move.chain=target.chain;
    }
    if(move.chain&&g.options.lightChain)move.lightChain=true;
    if(b.wait)move.wait=true;
    if(b.power&&nextSum(g,0,move.card,move)>0)move.power=true;
    if(reroute){
      move.reroute=true;move.rerouteCost=g.options.rerouteCost;move.announced=target.pot;
    }else if(target&&target.pot!==b.pot){move.fake=true;move.announced=target.pot}
    return move;
  }
  function revealAll(g,bids){
    if(g.phase!=='bet')throw Error('Already submitted');
    if(g.options.blind&&!g.locked)throw Error('Lock chips first');
    if(!Array.isArray(bids)||bids.length!==g.n)throw Error('Invalid bid count');
    const all=g.players.map((_,seat)=>canonical(g,seat,bids[seat]));
    g.queue=all.sort((a,b)=>compare(a,b,g.lead,g.n,g));g.sealed=[];g.locked=null;
    if(g.options.chain){
      const charges=g.charges.slice();
      for(const b of g.queue){b.bonus=charges[b.pot];charges[b.pot]=0}
    }
    for(const b of g.queue){
      const p=g.players[b.seat];
      if(b.reroute)p.rerouteUsed=true;
      if(g.options.fullChains)b.refillCount=refillCount(g,b,p.hand.length);
      for(const c of cards(b))p.hand.splice(p.hand.indexOf(c),1);
      p.chips.splice(p.chips.indexOf(b.chip),1);
      if(b.second&&(!g.options.freeRuns||comboKind(b.card,b.second)!=='straight')){
        if(g.options.comboMax)p.comboUsed=++p.combos>=g.options.comboMax;
        else p.comboUsed=true;
      }
    }
    g.phase='reveal';g.position=0;
    g.history.push({round:g.round,turn:g.turn,lead:g.lead,counts:g.pots.map(p=>p.cards.length),
      sums:g.pots.map(p=>p.sum),limits:g.pots.map((_,i)=>limit(g,i)),events:[]});
    if(g.options.chain){
      const h=g.history.at(-1);
      h.carried=g.carried.slice();
      h.charges=g.charges.slice();
      if(g.attacks){h.attacks=g.attacks.slice();h.traps=g.traps.slice()}
    }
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
    if(g.options.chain)g.charges[b.pot]=0;
    if(b.power)p.gauge=0;
    pot.cards.push(...cards(b).reverse());pot.sum=previewed.sum;
    const penalty=pot.sum>=previewed.limit?pot.cards.length:0;
    if(penalty){
      p.caught[g.round-1]+=penalty;p.total+=penalty;
      charge(g,p,penalty+(trait(g,b.pot)==='treasure'?2:0));
      if(g.options.fullChains)g.discards?.push(...pot.cards);
      g.pots[b.pot]=freshPot(g.options.keepCards);
    }
    const event={...b,...previewed,before,penalty,wait:!!b.wait,power:!!b.power,
      fake:!!b.fake,announced:b.announced??b.pot};
    if(comboKind(b.card,b.second)==='straight'){
      const beforeCharge=p.gauge;
      charge(g,p,1);
      if(p.gauge>beforeCharge)event.comboCharge=1;
    }
    if(p.perks?.length)applyPerks(g,p,event);
    g.history.at(-1).events.push(event);
    if(g.position===g.n){
      g.phase='settled';
      if(g.options.chain){
        // Visited pots have already consumed every charge. On empty pots
        // only this turn's new reservations survive, up to the round break.
        const h=g.history.at(-1);
        // Only fresh, unvisited chain bonuses can roll over. Stacked traps,
        // old chain bonuses all expire even if nobody came.
        h.nextCharges=[0,0,0];
        if(g.turn<4)for(const e of h.events)if(e.chain){
          for(const i of e.chain.pots)if(g.charges[i])h.nextCharges[i]+=chainBonus(g,e.chain);
        }
        g.charges.fill(0);
        if(g.options.trapRewards)settleTraps(g,h);
      }
    }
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
    let bonus=turn.charges?.[play.pot]||0;
    for(const b of bids){
      sum=(b.card.value===0?nextSum(g,sum,b.card,{...b,bonus:0}):sum+(b.add??b.card.value)-(b.bonus||0))+bonus;
      bonus=0;count+=size(b);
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
      if(g.phase==='end'&&g.options.handTax){
        const fees=handFees(g);
        for(const p of g.players){
          p.handFee=fees[p.seat];
          p.total+=p.handFee;
        }
      }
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
      if(g.options.adaptive)g.caps=nextLimits(g);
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
  const api={assignStyles,trapBonus,attackDeltas,chainBonus,canAttack,limits,deck,create,startRound,compare,moves,legal,reveal,resolveNext,advance,standings,perspective,decide,
    nextSum,playValue,exchange,lock,rank,rainbowSave,traits,perks,heroes,limit,nextLimits,preview,priority,
    capacity,handFees,canPower,canWait,canFake,canReroute,isReroute,lockAll,revealAll,choicesFor,comboKind,canCombo,straight3,size,cards,refillCount,normalizeBid,chainOptions,
    publicTarget,canonical};
  if(typeof module!=='undefined')module.exports=api;
  else root.Rush=api;
})(globalThis);
