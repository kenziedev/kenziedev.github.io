// Compare a completed turn with the same plays minus one tactic at a time.
// Read only submitted cards and public declarations, never the hidden hand or draw pile.
(function(root){
  'use strict';
  const node=typeof module!=='undefined'&&module.exports;
  const R=node?require('./rules.js'):root.Rush;
  const labels={reroute:'우회',wait:'늦게 내기',fake:'팟 바꾸기',power:'브레이크',rainbow:'레인보우로 먼저 내기',pair:'페어',straight:'스트레이트'};
  const comboName=chain=>chain.kind==='triple'?'트리플':'투페어';

  function initial(view,h,pot){
    const first=h.events.find(e=>e.pot===pot);
    const count=h.counts[pot];
    // Older online frames have counts but no sums. If nobody played at the
    // original destination, an empty pot is the only safe value to infer.
    const sum=h.sums?.[pot]??first?.before??(count===0?0:null);
    const chaos=view.special?.pot===pot&&view.special.id==='chaos';
    const limit=h.limits?.[pot]??first?.limit??(chaos?null:R.limit(view,pot));
    if(!Number.isInteger(count)||count<0||!Number.isInteger(sum)||sum<0||!Number.isInteger(limit)||limit<=sum)return null;
    return {sum,count,limit,bonus:h.charges?.[pot]??first?.bonus??0};
  }

  // Replay the side pot without its starting charge. This works before the
  // full turn is public and can find a hit one or more plays after the charge.
  function chainBurst(g,h,event){
    if(!event.penalty||!h.charges?.[event.pot])return false;
    let sum=h.sums[event.pot];
    for(const e of h.events){
      if(e.pot!==event.pot)continue;
      sum=R.nextSum(g,sum,e.card,{...e,bonus:0});
      if(e===event)return sum<e.limit;
      if(e.penalty||sum>=e.limit)return false;
    }
    return false;
  }

  function compareTurn(view,h,mine,alternative,kind){
    const pots=new Set([mine.pot,alternative.pot]);
    if(kind==='chain')mine.chain.pots.forEach(p=>pots.add(p));
    if(view.special?.id==='dark'&&pots.has(view.special.pot)&&!['break','end'].includes(view.phase))return null;
    const start=new Map();
    for(const pot of pots){
      const before=initial(view,h,pot);
      if(!before)return null;
      start.set(pot,before);
    }
    // Use the historical lead, turn number, hero, perks and per-pot limits.
    // A joker must halve the *new* running sum, not repeat its old delta.
    function replay(bids,check){
      const state=new Map([...start].map(([pot,s])=>[pot,{...s}]));
      // Only remove this caster's side effect, keeping every card played.
      // Other players may have charged the same pot.
      if(!check&&kind==='chain')for(const i of mine.chain.pots)state.get(i).bonus=Math.max(0,state.get(i).bonus-R.chainBonus(view,mine.chain));
      if(!check&&kind==='incoming')state.get(mine.pot).bonus=0;
      const penalties=[];
      for(const b of bids){
        const p=state.get(b.pot);
        if(!p)continue;
        const before=p.sum;
        p.sum=R.nextSum(view,before,b.card,{...b,bonus:p.bonus});
        p.bonus=0;
        p.count+=R.size(b);
        const penalty=p.sum>=p.limit?p.count:0;
        if(check&&(before!==b.before||p.sum!==b.sum||p.limit!==b.limit||penalty!==b.penalty))return null;
        penalties[b.seat]=penalty;
        if(penalty)p.sum=p.count=0;
      }
      return penalties;
    }
    if(!replay(h.events,true))return null;
    const bids=h.events.map(e=>e===mine?alternative:e);
    bids.sort((a,b)=>R.compare(a,b,h.lead,view.n,view));
    return {penalties:replay(bids,false),order:bids.indexOf(alternative)+1};
  }

  // Remove only this attack, preserving the other charges, action order and resets.
  function attackEffects(g,h,a,names=[]){
    const label=a.kind==='trap'?'덫':a.carried?'지난 턴 '+(a.label||'효과'):'첫 카드 효과';
    return R.attackDeltas(g,h,a).map(({target,delta,actual,without})=>{
      const who=names[target]||'상대',self=a.seat===target;
      return {kind:a.kind,label,target,delta,actual,without,
        tone:(self?delta<0:delta>0)?'positive':'negative',
        text:label+' · '+who+' 벌점 '+Math.abs(delta)+'장 '+(delta>0?'더 받음':'덜 받음'),
        detail:label+' 없이 '+without+'장 · 실제 '+actual+'장'};
    });
  }
  function rewardText(reward){
    if(!reward)return '';
    if(reward.kind==='refund')return '덫에 아무도 안 걸림 · '+(reward.amount?'게이지 +1칸':'게이지 가득 참');
    return '덫 적중 · '+(reward.amount?'벌점 −1장':'이미 벌점 0장');
  }
  function carriedSources(g,h){
    const idx=g.history?.indexOf(h)??-1;
    if(idx<1||h.turn===1)return [];
    const prev=g.history[idx-1];
    return prev.events.flatMap(b=>(b.chain?.pots||[]).filter(i=>h.carried?.[i]&&prev.nextCharges?.[i])
      .map(pot=>({seat:b.seat,pot,kind:'chain',carried:true,label:comboName(b.chain),value:R.chainBonus(g,b.chain)})));
  }
  // A public declaration may resolve after its victim. Read only the public
  // chain fields of pending cards. Compare removing each individual source.
  function hits(g,h){
    if(!h?.charges?.some(Boolean))return [];
    const claims=h===g.history?.at(-1)&&g.phase==='reveal'?g.queue:h.events;
    const sources=[...(h.traps||[]),...carriedSources(g,h)];
    for(const b of claims)if(b.chain)for(const pot of b.chain.pots){
      sources.push({seat:b.seat,kind:'chain',pot,value:R.chainBonus(g,b.chain)});
    }
    return sources.flatMap(a=>attackEffects(g,h,a)
      .filter(e=>e.target!==a.seat&&e.delta>0)
      .map(e=>({kind:a.kind,carried:!!a.carried,seat:a.seat,pot:a.pot,value:a.value,
        target:e.target,actual:e.actual,without:e.without,delta:e.delta})));
  }
  function reviews(g,h,seat=0,names=[]){
    if(!h?.counts||h.events?.length!==g.n||new Set(h.events.map(e=>e.seat)).size!==g.n)return [];
    const mine=h.events.find(e=>e.seat===seat);
    if(!mine)return [];
    const view={n:g.n,phase:g.phase,round:h.round,turn:h.turn,special:g.special,options:g.options,
      players:g.players.map(({hero,perks})=>({hero,perks}))};
    const variants=[];
    // Keep only the card that determined reveal order.
    // The comparison is for this turn only. Future hand/gauge value is unknown.
    if(mine.chain)variants.push(['chain',mine]);
    else if(mine.second)variants.push([R.comboKind(mine.card,mine.second),{...mine,second:null,third:null}]);
    const traps=h.traps?.filter(a=>a.pot===mine.pot)||[];
    const singleTrap=traps.length===1&&traps[0].value===h.charges?.[mine.pot]?traps[0]:null;
    const source=singleTrap?(singleTrap.seat===seat?'내 덫':(names[singleTrap.seat]||'상대')+'의 덫'):
      '첫 카드 +'+h.charges?.[mine.pot];
    if(h.charges?.[mine.pot])variants.push(['incoming',mine]);
    if(mine.reroute)variants.push(['reroute',{...mine,pot:mine.announced,reroute:false,rerouteCost:0}]);
    if(mine.wait)variants.push(['wait',{...mine,wait:false}]);
    if(mine.fake&&mine.announced!==mine.pot)variants.push(['fake',{...mine,pot:mine.announced,fake:false}]);
    if(mine.power)variants.push(['power',{...mine,power:false}]);
    if(R.priority(view,mine)==='rainbow')variants.push(['rainbow',{...mine,noPriority:true}]);

    // Prefer my own penalty to a larger rival swing. A single play can
    // combine e.g. WAIT and Brake. Their independent saves do not add up.
    const outcomes=[];
    for(const [kind,bid] of variants){
      const replay=compareTurn(view,h,mine,bid,kind);
      if(!replay)continue;
      const without=replay.penalties;
      const label=kind==='chain'?comboName(mine.chain):kind==='incoming'?source:
        kind==='straight'&&g.options.freeRuns?(mine.third?'3장 연속':'2장 연속'):
        kind==='rainbow'&&mine.fake?'프리즘으로 먼저 내기':labels[kind];
      const linked=[];
      let best=null;
      for(const e of h.events){
        const target=e.seat;
        if(kind==='incoming'&&target!==seat)continue;
        if(without[target]===undefined||without[target]===e.penalty)continue;
        const delta=e.penalty-without[target];
        const self=target===seat;
        if(!self&&best&&Math.abs(best.delta)>=Math.abs(delta))continue;
        const who=self?'':(names[target]||'상대')+' ';
        const effect=who+'벌점 '+Math.abs(delta)+'장 '+(delta>0?'더 받음':'덜 받음');
        const result={kind,label,text:label+' · '+effect,target,delta,actual:e.penalty,without:without[target]};
        if(kind==='chain'){
          const source=mine.chain.full?R.size(mine)+'장 제출 · 연쇄':'첫 카드';
          result.detail=source+' +'+R.chainBonus(view,mine.chain)+' 없이 '+result.without+'장 · 실제 '+result.actual+'장';
          result.tone=delta>0?'positive':'negative';
          linked.push(result);
          continue;
        }
        best=result;
        if(self)break;
      }
      if(linked.length){
        // Moving a blast earlier can save a different player. Keep both
        // changes in the recap and show the actual target in the reveal.
        outcomes.push(...linked);
      }else if(best){
        const alternative=kind==='pair'||kind==='straight'?mine.card.suit+mine.card.rank+'만 냈다면':
          kind==='wait'?'원래 순서라면':kind==='fake'||kind==='reroute'?'처음 팟에 냈다면':
          kind==='rainbow'?'일반 순서라면':kind==='power'?'브레이크를 안 썼다면':label+' 없이';
        best.detail=alternative+' '+best.without+'장 · 실제 '+best.actual+'장';
        best.tone=(best.target===seat?best.delta<0:best.delta>0)?'positive':'negative';
        outcomes.push(best);
      }else if(kind==='wait'||kind==='power'){
        // The tactic was applied but did not change anyone's penalty. Show
        // the actual movement or clamped reduction; never invent a save.
        const previous=kind==='wait'?replay.order:R.nextSum(view,0,mine.card,bid);
        const actual=kind==='wait'?h.events.indexOf(mine)+1:mine.sum-mine.before;
        const value=kind==='power'?'팟에 더한 숫자 '+previous+' → '+actual:
          previous===actual?'순서 그대로':'순서 '+previous+'번 → '+actual+'번';
        outcomes.push({kind,label,text:label+' · '+value,detail:'받은 벌점은 같아요.',tone:'neutral'});
      }
    }
    const shots=[...(h.traps||[]),...carriedSources(g,h)];
    for(const a of shots)if(a.seat===seat){
      const changes=attackEffects(g,h,a,names);
      for(const change of changes){
        if(a===singleTrap&&change.target===seat&&outcomes.some(e=>e.kind==='incoming'))continue;
        outcomes.push(change);
      }
    }
    const priority=v=>v.kind==='trap'&&v.delta>0&&v.target!==seat?4:v.kind==='chain'&&v.delta>0&&v.target!==seat?3:v.target===seat?2:v.delta?1:0;
    outcomes.sort((a,b)=>priority(b)-priority(a)||Math.abs(b.delta||0)-Math.abs(a.delta||0));
    // Moving a prism already includes the rainbow benefit. Show one
    // explanation for that move, with a separate line if Brake was used.
    if(mine.fake){
      const move=outcomes.find(v=>v.kind==='fake'||v.kind==='rainbow');
      return outcomes.filter(v=>['chain','trap'].includes(v.kind)||v===move||v.kind==='power'||v.kind==='pair'||v.kind==='straight'||v.kind==='incoming');
    }
    return outcomes;
  }
  function review(g,h,seat=0,names=[]){
    const primary=reviews(g,h,seat,names)[0];
    if(!primary?.delta)return null;
    const {detail,tone,...effect}=primary;
    return effect;
  }

  // Rebuild the opening rank from final counts and public penalties. This
  // works for a skipped reveal, a restored multiplayer result and a tie.
  function summary(g,h,names,potNames){
    if(h?.events?.length!==g.n||h.turn!==4)return '';
    const mine=h.events.find(e=>e.seat===0);
    if(!mine)return '';
    const fee=seat=>g.players[seat].handFee||0;
    const opening=e=>g.players[e.seat].total-e.penalty-fee(e.seat)+
      (h.trapRewards?.find(r=>r.seat===e.seat&&r.kind==='hit')?.amount||0);
    const start=opening(mine);
    const prior=1+h.events.filter(e=>opening(e)<start).length;
    const place=R.rank(g,0);
    const change=prior===place?place+'위 유지':prior+'위 → '+place+'위';
    const main='마지막 턴 · '+potNames[mine.pot]+' 팟 벌점 '+mine.penalty+'장 · '+change;
    const hand=fee(0)?g.players[0].hand?.length??g.players[0].handSize:null;
    const feeText=fee(0)?'손패 '+(hand!=null?hand+'장 ':'')+(fee(0)===2?'단독 최다':'공동 최다')+' · 벌점 +'+fee(0)+'장':'';
    const rival=h.events.reduce((best,e)=>e.seat!==0&&e.penalty>(best?.penalty??mine.penalty)?e:best,null);
    const reward=rewardText(h.trapRewards?.find(r=>!r.seat));
    return [main,feeText,reward,rival?names[rival.seat]+' · '+potNames[rival.pot]+' 팟 벌점 '+rival.penalty+'장':''].filter(Boolean).join('\n');
  }
  const api={rewardText,hits,attackEffects,review,reviews,summary,chainBurst};
  if(node)module.exports=api;
  else root.Insight=api;
})(globalThis);
