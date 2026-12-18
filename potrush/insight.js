// Explain one difference between a completed turn and the same plays without
// one tactic. Never inspect the draw pile, hands, locked choices or next queue.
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
    return replay(bids,false);
  }

  function review(g,h,seat=0,names=[]){
    if(!h?.counts||h.events?.length!==g.n||new Set(h.events.map(e=>e.seat)).size!==g.n)return null;
    const mine=h.events.find(e=>e.seat===seat);
    if(!mine)return null;
    const view={n:g.n,phase:g.phase,round:h.round,turn:h.turn,special:g.special,options:g.options,
      players:g.players.map(({hero,perks})=>({hero,perks}))};
    const variants=[];
    if(mine.wait)variants.push(['wait',{...mine,wait:false}]);
    if(mine.fake&&mine.announced!==mine.pot)variants.push(['fake',{...mine,pot:mine.announced,fake:false}]);
    if(mine.power)variants.push(['power',{...mine,power:false}]);
    if(R.priority(view,mine)==='rainbow')variants.push(['rainbow',{...mine,noPriority:true}]);

    // Prefer a change to my own penalty, then the largest swing at another
    // seat. Never add overlapping effects or claim we predicted an intention.
    let best=null;
    for(const [kind,bid] of variants){
      const without=compareTurn(view,h,mine,bid);
      if(!without)continue;
      for(const e of h.events){
        const target=e.seat;
        if(without[target]===undefined||without[target]===e.penalty)continue;
        const delta=e.penalty-without[target];
        const self=target===seat;
        if(!self&&best&&Math.abs(best.delta)>=Math.abs(delta))continue;
        const label=kind==='rainbow'&&mine.fake?'프리즘 선공':labels[kind];
        const how=label+(kind==='fake'||kind==='power'?'로':'으로');
        const effect=self?Math.abs(delta)+'장 '+(delta<0?'회피':'더 받음'):
          (names[target]||'상대')+' '+(delta>0?'+':'−')+Math.abs(delta)+'장';
        best={kind,label,text:how+' '+effect,target,delta,actual:e.penalty,without:without[target]};
        if(self)return best;
      }
    }
    return best;
  }
  const api={review};
  if(node)module.exports=api;
  else root.Insight=api;
})(globalThis);
