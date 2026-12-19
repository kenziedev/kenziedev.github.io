/* Figma 전장. 동료는 무늬와 등급별로 묶고, 적은 도착 순서대로 표시한다. */
window.Field = (() => {
  'use strict';
  const names=['바람 해안','노을 숲'];
  const art=(file,cls='',attrs='')=>`<img alt="" class="${cls}" src="assets/world/${file}.png" draggable="false" ${attrs}>`;
  const hero=['tile_0096','tile_0099','tile_0100','tile_0084','tile_0087'];
  const jobs=['검사','방패병','사냥꾼','마법사','조커'];
  function troops(s,rally,event) {
    const groups=new Map();
    for(const p of s.b.soldiers){
      const i=p.joker?4:p.suit;
      const k=i+'-'+(p.rarity||0);
      const g=groups.get(k)||{i,elite:!!p.rarity,n:0,active:0};
      g.n++;if(Battle.inRally(rally,p))g.active++;groups.set(k,g);
    }
    return [...groups.values()].map(({i,n,elite,active},j)=>{
      const x=groups.size<=2?32+10*j:27+25*j/(groups.size-1);
      const text=(elite?'정예 ':'')+jobs[i]+' '+n+'명'+(active?' · '+active+'명 추가 행동':'');
      return `<span class="unit ally ${elite?'elite':''} ${event&&active?'charge':''}" role="img" aria-label="${text}" title="${text}" style="left:${x}%;--size:${Math.min(6,24/groups.size)}%">
        <small>${elite?'★ ':''}${Core.SUITS[i]?.sym||'★'}${n>1?' ×'+n:''}</small>${art(hero[i])}</span>`;
    }).join('');
  }
  function mobs(s) {
    const groups=new Map();
    for(const p of s.b.pieces.slice().sort((a,b)=>a.eta-b.eta)){
      const key=p.kind+p.eta;
      if(groups.has(key))groups.get(key).n++;
      else groups.set(key,{...p,n:1});
    }
    let list=[...groups.values()];
    if(list.length===1&&list[0].n===2)list=[{...list[0],n:1},{...list[0],n:1}];
    return list.map(({kind,n,eta},i)=>{
      const fly=kind==='raker',x=list.length===1?66:57+15*i/Math.max(1,list.length-1);
      const name=fly?'독수리':'도둑쥐';
      const warning=eta<=1;
      const text=name+' '+n+'마리 · '+(warning?'다음 장':eta+'장 뒤')+(fly?' 공격력 절반 흡수':' 기력 흡수');
      return `<span class="unit enemy ${fly?'flying':''}" role="img" title="${text}" aria-label="${text}" style="left:${x}%;--size:${Math.min(8,24/list.length)}%">
       ${warning||fly||n>1?`<small>${n>1?'×'+n+' ':''}${warning?'!':eta}</small>`:''}
       ${art(fly?'eagle-attack-3':'opossum-3')}</span>`;
    }).join('');
  }
  function render(s,event,rally) {
    const box=document.getElementById('arena'),stage=s.tableIndex;
    const hp=Battle.bankTotal(s.b),max=s.b.tb.bank;
    const caption=event&&[
      event.bonus?'세 장까지 하이카드 · 밀기 +1':'',
      event.aid?(event.elite?'정예 ':'')+'지원군 +'+event.aid:'',
      event.savedPot?'공격력 '+event.savedPot+' 보호':'',
      event.payout?'최종 공격 '+event.payout:event.gain?'공격 '+event.gain:''
    ].filter(Boolean).join(' · ');
    box.className=stage?'forest':'coast';
    box.innerHTML=`<div class="scene">
      ${stage?'':art('tree','tree left')+art('tree','tree right')}
      <div class="lawn"></div>${art('rock','rock')+art('shrooms','mushroom left')+art('shrooms','mushroom right')}
      <span class="unit fox ${event?'charge':''}">${art('player-idle-3')}</span>
      ${troops(s,rally,event)}
      ${hp?mobs(s)+`<span class="unit boss ${event&&(event.payout||event.gain)?'hit':''} ${stage?'winged':''}" role="img" aria-label="${stage?'숲의 여왕벌':'왕개구리'}">${art(stage?'bee-1':'frog-idle-1')}</span>`:''}
      <div class="location"><b>0${stage+1}</b>${names[stage]}<span>${s.handIndex+1} / ${s.cfg.handsPerTable} 턴</span></div>
      <div class="hp"><div>적 체력 <b>${hp.toLocaleString('ko-KR')} / ${max}</b></div>
        <div class="track"><i style="width:${Math.min(100,100*hp/max)}%"></i></div></div>
      ${caption?`<strong class="impact">${caption}</strong>`:''}</div>`;
  }
  return {names,art,render};
})();
