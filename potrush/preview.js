'use strict';
// What would the current pot look like if just my selection resolved now?
// Ignore all opponents' cards, even when their chips are public. Rush.preview
// includes only live charges, never a trap being set for the following turn.
const Forecast=(()=>{
  function forPot(i){
    const s=selection,lock=g.locked?.[0],chips=g.players[0].chips;
    if(g.phase!=='bet'||!s?.card||s.partial||isDark(i))return null;
    const bid={seat:0,...s,pot:i};
    if(!lock){
      if(g.mode==='online'&&netBusy()&&i!==s.pot)return null;
      if(!chips.includes(i)&&!chips.includes(3))return null;
      // Once a claim has a main pot, the other two pots are side targets.
      if(s.plan&&s.pot!=null&&s.pot!==i)return null;
      bid.chip=s.manualWild||!chips.includes(i)?3:i;
    }else if(Rush.canReroute(g)){
      if(i!==lock.pot){
        bid.second=bid.third=null;bid.power=bid.wait=false;
      }else if(s.stored){
        // Choosing the original target restores the saved combo and brake.
        if(s.stored.card===s.card){bid.second=s.stored.second;bid.third=s.stored.third}
        bid.power=s.stored.brakeArmed&&s.card.value>0;
      }
    }else if(!Rush.canFake(g)&&i!==s.pot)return null;
    const action=previewBid(bid);
    const calc=Rush.preview(g,action);
    return {action,calc};
  }
  const icons={
    room:'M1 6h2v2h2v2h2V8h2V6h2V4h2V2h2v4h-2v2h-2v2H9v2H7v2H5v-2H3v-2H1z',
    close:'M6 0h4v9H6zm0 11h4v4H6z',
    burst:'M6 0h4v4h2V2h3v4h-2v2h3v3h-4v2h2v3h-4v-3H6v3H2v-3h2v-2H0V8h3V6H1V2h3v2h2z'
  };
  function render(){
    const guided=g.tutorial&&Lesson.index(g)<7;
    g.pots.forEach((pot,i)=>{
      const b=$('pot'+i),badge=b.querySelector('.preview');
      // A guided turn temporarily locks the free choice of rainbow targets.
      const blocked=guided&&i!==selection.pot;
      const next=blocked?null:forPot(i);
      const previous=b.dataset.forecast;
      if(!next){
        if(blocked&&!badge.classList.contains('capShift'))badge.hidden=true;
        if(previous){
          delete b.dataset.forecast;
          badge.classList.remove('prediction');
          badge.removeAttribute('aria-hidden');
          if(badge.querySelector('.fcScale'))badge.replaceChildren();
        }
        return;
      }
      const {action,calc}=next,{sum,limit}=calc;
      const remaining=limit-sum;
      const danger=remaining<=0;
      const state=danger?'burst':remaining<=3?'close':'room';
      const amount=pot.cards.length+Rush.size(action);
      const note=danger?'벌점 '+amount+'장':'한도까지 '+remaining;
      const description='예상 합계 '+sum+', 한도 '+limit+' · '+(danger?'폭발 · ':'')+note;
      const aria=b.getAttribute('aria-label');
      if(!aria.endsWith(description))b.setAttribute('aria-label',aria+' · '+description);
      const title=description+' ('+tableFormula(pot.sum,action.card,{...action,...calc})+') · 상대가 먼저 내면 합계가 달라질 수 있어요.';
      if(!b.title.endsWith(title))b.title+='\n'+title;
      b.dataset.forecast=state;
      badge.classList.remove('capShift');
      badge.classList.add('prediction');
      badge.classList.toggle('danger',danger);
      badge.hidden=false;
      badge.setAttribute('aria-hidden','true');
      const ratio=value=>Math.max(0,Math.min(1,value/limit))*100+'%';
      const start=pot.sum+(calc.bonus||0);
      const base=ratio(Math.min(start,sum)),delta=ratio(Math.min(sum,limit)-start);
      const label=calc.reroute?'우회 +'+calc.rerouteCost:action.power?'브레이크':'예상';
      badge.innerHTML='<span class="fcScale"><i style="width:'+base+'"></i><i style="width:'+delta+'"></i></span>'+
        '<span class="fcSum"><small>'+label+'</small><b>'+sum+'<i>/</i>'+limit+'</b></span>'+
        '<span class="fcNote"><svg viewBox="0 0 16 16" width="16" height="16" fill="currentColor"><path d="'+icons[state]+'"/></svg>'+note+'</span>';
    });
  }
  return {render};
})();
