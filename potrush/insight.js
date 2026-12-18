// Compare a completed turn with the same plays minus one tactic at a time.
// Never inspect the draw pile, hands, locked choices or next queue.
(function(root){
  'use strict';
  const node=typeof module!=='undefined'&&module.exports;
  const R=node?require('./rules.js'):root.Rush;
  const labels={wait:'후공',fake:'페이크',power:'브레이크',rainbow:'레인보우 선공'};

  function initial(view,h,pot){
    const first=h.events.find(e=>e.pot===pot);
    const count=h.counts[pot];
    // Older online frames have counts but no sums. If nobody played at the
    // original destination, an empty pot is the only safe value to infer.
    const sum=h.sums?.[pot]??first?.before??(count===0?0:null);
    const chaos=view.special?.pot===pot&&view.special.id==='chaos';
    const limit=h.limits?.[pot]??first?.limit??(chaos?null:R.limit(view,pot));
    if(!Number.isInteger(count)||count<0||!Number.isInteger(sum)||sum<0||!Number.isInteger(limit)||limit<=sum)return null;
    return {sum,count,limit};
  }

  function compareTurn(view,h,mine,alternative){
    const pots=new Set([mine.pot,alternative.pot]);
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
      const penalties=[];
      for(const b of bids){
        const p=state.get(b.pot);
        if(!p)continue;
        const before=p.sum;
        p.sum=R.nextSum(view,before,b.card,b);
        p.count++;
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

  function reviews(g,h,seat=0,names=[]){
    if(!h?.counts||h.events?.length!==g.n||new Set(h.events.map(e=>e.seat)).size!==g.n)return [];
    const mine=h.events.find(e=>e.seat===seat);
    if(!mine)return [];
    const view={n:g.n,phase:g.phase,round:h.round,turn:h.turn,special:g.special,options:g.options,
      players:g.players.map(({hero,perks})=>({hero,perks}))};
    const variants=[];
    if(mine.wait)variants.push(['wait',{...mine,wait:false}]);
    if(mine.fake&&mine.announced!==mine.pot)variants.push(['fake',{...mine,pot:mine.announced,fake:false}]);
    if(mine.power)variants.push(['power',{...mine,power:false}]);
    if(R.priority(view,mine)==='rainbow')variants.push(['rainbow',{...mine,noPriority:true}]);

    // Prefer my own penalty to a larger rival swing. A single play can
    // combine e.g. WAIT and Brake. Their independent saves do not add up.
    const outcomes=[];
    for(const [kind,bid] of variants){
      const replay=compareTurn(view,h,mine,bid);
      if(!replay)continue;
      const without=replay.penalties;
      const label=kind==='rainbow'&&mine.fake?'프리즘 선공':labels[kind];
      let best=null;
      for(const e of h.events){
        const target=e.seat;
        if(without[target]===undefined||without[target]===e.penalty)continue;
        const delta=e.penalty-without[target];
        const self=target===seat;
        if(!self&&best&&Math.abs(best.delta)>=Math.abs(delta))continue;
        const how=label+(kind==='fake'||kind==='power'?'로':'으로');
        const effect=self?Math.abs(delta)+'장 '+(delta<0?'회피':'더 받음'):
          (names[target]||'상대')+' '+(delta>0?'+':'−')+Math.abs(delta)+'장';
        best={kind,label,text:how+' '+effect,target,delta,actual:e.penalty,without:without[target]};
        if(self)break;
      }
      if(best){
        const who=best.target===seat?'나':names[best.target]||'상대';
        best.detail=who+' · '+label+' 없이 '+best.without+'장 / 실제 '+best.actual+'장';
        best.tone=(best.target===seat?best.delta<0:best.delta>0)?'positive':'negative';
        outcomes.push(best);
      }else if(kind==='wait'||kind==='power'){
        // The tactic was applied but did not change anyone's penalty. Show
        // the actual movement or clamped reduction; never invent a save.
        const previous=kind==='wait'?replay.order:R.nextSum(view,0,mine.card,bid);
        const actual=kind==='wait'?h.events.indexOf(mine)+1:mine.sum-mine.before;
        const value=kind==='power'?'합산값 '+previous+' → '+actual:
          previous===actual?actual+'번째 유지':previous+'번째 → '+actual+'번째';
        outcomes.push({kind,label,text:label+' · '+value,detail:'장수 변화 없음',tone:'neutral'});
      }
    }
    const priority=v=>v.target===seat?2:v.delta?1:0;
    outcomes.sort((a,b)=>priority(b)-priority(a)||Math.abs(b.delta||0)-Math.abs(a.delta||0));
    // Moving a prism already includes the rainbow benefit. Show one
    // explanation for that move, with a separate line if Brake was used.
    if(mine.fake){
      const move=outcomes.find(v=>v.kind==='fake'||v.kind==='rainbow');
      return outcomes.filter(v=>v===move||v.kind==='power');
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
    const start=g.players[0].total-mine.penalty;
    const prior=1+h.events.filter(e=>g.players[e.seat].total-e.penalty<start).length;
    const place=R.rank(g,0);
    const change=prior===place?place+'위 유지':prior+'위 → '+place+'위';
    const main='마지막 턴 · 나 '+potNames[mine.pot]+' +'+mine.penalty+'장 · '+change;
    const rival=h.events.reduce((best,e)=>e.seat!==0&&e.penalty>(best?.penalty??mine.penalty)?e:best,null);
    return main+(rival?'\n'+names[rival.seat]+' '+potNames[rival.pot]+' +'+rival.penalty+'장':'');
  }
  const api={review,reviews,summary};
  if(node)module.exports=api;
  else root.Insight=api;
})(globalThis);
