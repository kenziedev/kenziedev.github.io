'use strict';
const comboLabel=b=>b?.chain?chainName(b.chain):b?.plan?chainName(b.plan):!b?.second?'':Rush.comboKind(b.card,b.second)==='straight'?'스트레이트':'페어';
const comboCards=b=>b.second?[b.card,b.second]:[b.card];
function handName(b){return comboCards(b).map(cardName).join(' + ')}
function refillCopy(){
 return '6장으로 시작해 마지막 턴을 제외하고 매 턴 한 장씩 받아요. 2라운드에도 남은 패를 그대로 쓰고 한 장만 더 받아요.';
}
function comboHelp(){
 return linkRules()+'<h3>라운드마다 한 번, 두 장을 한 팟에</h3><p><b>페어</b>는 무늬가 다른 같은 숫자 두 장이에요. <b>스트레이트</b>는 같은 무늬의 연속 두 장이고 공개 후 브레이크 한 칸을 얻어요. A는 1이고 K와 이어지지 않아요. 조커는 혼자만 낼 수 있어요.</p>'+
 '<p>표시된 카드를 차례로 누르세요. 선택한 카드를 다시 누르면 그 장만 빠져요. 다른 숫자를 누르면 한 장으로 바뀌어요.</p>'+
 '<p>레인보우와 후공을 먼저 적용하고 두 장 중 큰 카드로 순서를 정해요. 같은 숫자면 빨간 무늬가 우선이에요. 두 장을 더한 다음 <b>한 번만</b> 터지는지 확인해요. 브레이크도 합계에서 한 번만 빼요. 터지면 내 두 장까지 가져가고, 보충은 한 장이에요.</p>';
}
function partners(c){
 if(!g.options.combo||g.players[0].comboUsed)return [];
 return g.players[0].hand.filter(other=>c!==other&&Rush.comboKind(c,other));
}
function selectFace(c){
 const s=selection;
 if(g.locked?.[0]?.chain)return;
 if(s.plan&&s.plan.proof.some(q=>q.id===c.id)){clearPlan();return}
 const match=armedProof(c,s);
 if(match){selectPlan(match);return}
 if(s.plan)clearPlan();
 if(c===s.card){s.card=s.second||null;s.second=null}
 else if(c===s.second){s.second=null}
 else if(!s.second&&s.card&&partners(s.card).includes(c)){
   Object.assign(s,Rush.normalizeBid({...s,second:c}));Pulse.play('save');
 }else{s.card=c;s.second=null}
}
function paintCombo(b,c,s,p){
 const chosen=c===s.card||c===s.second;
 pressed(b,chosen);
 if(!g.options.combo)return;
 let links=partners(c);
 if(s.card&&!chosen)links=!s.second&&links.includes(s.card)?[s.card]:[];
 if(chosen&&s.second)links=[];
 const pair=links.some(x=>Rush.comboKind(c,x)==='pair');
 const run=links.some(x=>Rush.comboKind(c,x)==='straight');
 const text=pair&&run?'둘 다':pair?'페어':run?'연속':'';
 const badge=b.querySelector('.linkTag');
 badge.textContent=text;badge.hidden=!text;badge.className='linkTag '+(pair&&run?'both':pair?'pair':'run');
 b.classList.toggle('partner',!!s.card&&!chosen&&!!text);
 b.classList.toggle('double',!!s.second&&chosen);
 const title=verbose(c)+(p.drawnId===c.id?' · 새 카드':'')+(links.length?' · '+links.map(cardName).join(', ')+'와 콤보 가능':'');
 b.title=title;b.setAttribute('aria-label',title);linkHand(b,c,s);
}
function comboReview(h){
 if(!g.options.combo)return '';
 const used=h.events.filter(e=>e.second);
 if(!used.length)return chainReview(h);
 return openChains(used.filter(e=>e.chain))+chainReview(h)+'<div class="comboReview">'+used.map(e=>{
  const index=h.events.indexOf(e);
  const other=h.events.slice(index+1).find(x=>x.pot===e.pot&&x.penalty);
  const result=e.penalty?'직접 획득 +'+e.penalty+'장':other?names[other.seat]+' +'+other.penalty+'장':'팟에 두 장 추가';
  return '<div><b>'+names[e.seat]+' · '+comboLabel(e)+'</b> '+handName(e)+' <span>'+result+'</span></div>';
 }).join('')+'</div>';
}
function roundRecap(end){
 if(!g.options.refill)return '';
 const me=g.players[0],events=g.history.flatMap(h=>h.events),doubles=events.filter(e=>e.second);
 const plays=doubles.filter(e=>!e.seat),linked=doubles.filter(e=>e.chain).length;
 return '<div class="drawSummary">'+(!end?'<b>남은 '+me.hand.length+'장 유지 · 새 카드 1장'+(g.options.combo?' · 콤보 회복':'')+'</b>':
 '<b>클래식 · 4인전</b>')+
 (g.options.combo?'<span>내 콤보 '+plays.length+'회　/　전체 '+doubles.length+'회'+(g.options.chain?' · 연쇄 '+linked+'회':'')+'</span>':'')+'</div>';
}
function historyFaces(e){
 return '<span class="faceList">'+comboCards(e).map(c=>'<span class="tinyface '+(c.red?'hot':'')+'">'+(c.value?cardName(c):'★')+'</span>').join('')+'</span>';
}
