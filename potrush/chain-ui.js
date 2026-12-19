'use strict';
const chainName=c=>c.kind==='twoPair'?'투페어':'트리플';
const bonusDest=c=>c.pots.map(i=>potNames[i]).join('·');
const proofText=c=>c.proof.map(cardName).join(' ');
const claimsPublic=()=>g.locked?.filter(b=>b.chain)??[];
function miniCards(cards){
 return '<span class="pairFaces" aria-hidden="true">'+cards.map(c=>'<i class="'+(c.red?'redFace':'')+'">'+c.rank+'<small>'+c.suit+'</small></i>').join('')+'</span>';
}
function pairEstimate(bid,chain){
 const pot=selection.pot;
 if(pot==null||isDark(pot))return null;
 return Rush.preview(g,{...bid,plan:null,chain,pot,seat:0});
}
function pairGuide(options,plans=null){
 const sample=value=>Rush.deck.filter(c=>c.value===value);
 const [card,second,third]=sample(8);
 const examples=plans||[
   {kind:'twoPair',bid:{card,second},proof:sample(9).slice(0,2)},
   {kind:'triple',bid:{card,second},proof:[third]}
 ];
 const bid=examples[0].bid,rank=bid.card.rank;
 const target=plans&&selection.pot!=null&&!isDark(selection.pot)?selection.pot:null;
 const model={options};
 const showValue=chain=>{
   const value=Rush.playValue({...bid,chain},model);
   if(target==null)return '팟 +'+value;
   const {sum,limit}=pairEstimate(bid,chain);
   const start=shownSum(target);
   return start+' + '+(sum-start)+' = '+sum+(sum>=limit?' · 폭발':'');
 };
 const heading=target==null?'':('<div class="pairEstimate">'+potNames[target]+' 팟 한도 '+Rush.limit(g,target)+' · 내가 먼저 낼 때</div>');
 return '<section class="pairGuide"><div class="pairTitle">'+miniCards([bid.card,bid.second])+'<strong>'+(plans?'':'예시 · ')+rank+' 두 장을 낼 때</strong></div>'+heading+
  '<div class="pairCase"><div><b>페어</b><strong>'+showValue(null)+'</strong></div><span>'+rank+' 두 장을 직접 눌러요. <span class="pairMath">'+bid.card.value+' + '+bid.second.value+' = '+Rush.playValue({...bid,chain:null},model)+'</span></span></div>'+
  examples.map(p=>{
   const triple=p.kind==='triple',extra=Rush.chainBonus(model,p);
   const remain=p.proof[0].rank+(triple?' 한 장':' 두 장');
   return '<div class="pairCase '+p.kind+'"><div><b>'+chainName(p)+(plans?'':triple?' · 같은 숫자 3장':' · 두 쌍')+'</b><strong>'+showValue(p)+'</strong></div>'+
     '<div class="pairKeep">'+miniCards(p.proof)+'<span>'+remain+'은 보여 주고 손에 남겨요.</span></div>'+
     '<span>'+(triple?'나머지 두 팟의 첫 카드에 각각 ':'다른 팟을 고르면 그 팟의 첫 카드에 ')+'<b>'+extra+'</b>를 더해요.</span></div>';
  }).join('')+
  (plans?'':'<div class="pairNote">'+(options.lightChain?'예를 들어 합계가 4, 한도가 18인 팟에 먼저 내면 페어는 20이 되어 터져요. 투페어나 트리플은 12가 돼요. ':'')+'어떤 방법을 써도 팟에는 카드 2장이 쌓여요.</div>')+
  '</section>';
}
function showPairGuide(plans){
 if(Online.active())return Online.open();
 const s=selection;
 const rank=plans.find(p=>p.bid.card.value===s.card?.value)?.bid.card.value??plans[0].bid.card.value;
 const matching=plans.filter(p=>p.bid.card.value===rank).map(p=>{
   if(!s.second||s.card.value!==rank||s.second.value!==rank)return p;
   const live=Rush.chainOptions(g.players[0],{...s,seat:0,pot:s.pot??0}).find(c=>c.kind===p.kind);
   return live?{...p,bid:s,proof:live.proof}:p;
 });
 openModal('pairGuide','내 손패로 비교하기',pairGuide(g.options,matching)+
   '<p>'+matching.map(chainName).join(' 또는 ')+' 버튼은 칩을 공개하기 전에 누르세요. 팟에는 항상 카드 2장이 쌓여요.</p>'+
   '<button class="action" id="pairDone">계속하기</button><button class="pairMore" id="pairMore">상대 칩과 전체 규칙 보기</button>');
 $('pairDone').onclick=()=>dialog.close();
 $('pairMore').onclick=showIntel;
}
function trapHelp(options){
 const cost=options.trapCost;
 return '<p><b>덫은 이번 턴에 놓고 다음 턴에 발동해요.</b> 칩 공개 전에 팟을 고르면 칩을 공개할 때 게이지 '+cost+'칸을 써요.</p>'+
  '<p>다음 턴 시작 때 팟에 카드가 <b>5장</b> 있으면 덫은 <b>+6</b>이에요. 이 숫자는 팟 중앙에 이미 포함돼요. 중앙이 6/14일 때 처음으로 5를 내면 <b>6 + 5 = 11</b>이 돼요.</p>'+
  '<p>빈 팟은 +1이고 쌓인 카드 한 장마다 1씩 늘어요. 덫 하나당 최대 +9예요. 같은 팟의 덫은 모두 더해요. 내 카드도 걸릴 수 있어요.</p>'+
  (options.trapRewards?'<p>덫 때문에 상대가 벌점을 더 받으면 <b>내 벌점이 1장 줄어요.</b> 아무도 그 팟에 내지 않으면 게이지 1칸을 돌려받아요. 턴이 끝날 때 덫 하나당 한 번씩만 받아요.</p>':'')+
  '<p>1라운드 4턴에 놓은 덫은 2라운드 첫 턴에 발동해요. 뒤집어 둔 카드도 세요. 경기 마지막 턴에는 덫을 놓을 수 없어요.</p>';
}
function linkRules(){
 if(!g.options.chain)return '';
 return '<h3>칩 공개 전에 고르는 투페어와 트리플</h3>'+
 '<p><b>낼 카드 두 장</b>이 그려진 버튼을 누르세요. 투페어는 다른 팟 한 곳을 더 고르세요. 칩을 공개하면 낼 카드와 팟이 확정돼요.</p>'+pairGuide(g.options)+
 '<p>'+(g.options.freeRuns?'페어·투페어·트리플은':'페어, 연속, 투페어, 트리플은')+' 한 라운드에 모두 합쳐 '+comboMax()+'번까지 쓸 수 있어요.</p>'+
 '<p>다른 팟에 보낸 숫자는 <b>팟 중앙에 이미 포함돼요.</b> 여러 효과가 겹치면 모두 더해요. 누가 먼저 내든 첫 카드에만 적용돼요. 두 장을 같이 내도 한 번만 적용되고 조커나 브레이크로 줄일 수 없어요.</p>'+
 '<p>아무도 그 팟에 내지 않으면 다음 턴까지 효과가 남아요. 라운드가 끝나면 사라져요.</p>';
}
function planCards(){
 const p=g.players[0],s=selection;
 if(!g.options.chain||g.phase!=='bet'||g.locked||p.comboUsed||netBusy())return [];
 const out=[],seen=new Set();
 for(let i=0;i<p.hand.length;i++)for(let j=i+1;j<p.hand.length;j++){
  const a=p.hand[i],b=p.hand[j];
  if(Rush.comboKind(a,b)!=='pair')continue;
  const m=Rush.normalizeBid({seat:0,card:a,second:b,chip:s.chip??0,pot:s.pot??0});
  for(const c of Rush.chainOptions(p,m)){
   const key=c.kind+':'+a.value;
   if(seen.has(key))continue;
   seen.add(key);out.push({key,bid:m,proof:c.proof,kind:c.kind});
  }
 }
 return out;
}
function clearPlan(){
 const s=selection;
 s.plan=null;s.chain=null;s.side=null;
}
function selectPlan(plan){
 if(g.locked||playing||netBusy()||g.phase!=='bet')return;
 const s=selection;
 if(s.plan){clearPlan();sound(2);refresh();return}
 s.third=null;
 const same=s.card&&s.second&&s.card.value===plan.bid.card.value&&s.card.value===s.second.value;
 if(!same){
   s.card=plan.bid.card;s.second=plan.bid.second;
 }
 const live=Rush.chainOptions(g.players[0],{...s,seat:0,pot:s.pot??0}).find(c=>c.kind===plan.kind&&c.proof[0].value===plan.proof[0].value);
 if(!live)return;
 s.plan={kind:live.kind,proof:live.proof};s.side=null;
 Pulse.play('save');refresh();
}
function refreshPlan(){
 const s=selection;
 if(g.locked||!s.plan)return;
 if(s.pot==null||s.pot===s.side)s.side=null;
 s.chain=null;
 if(s.pot==null)return;
 const c=Rush.chainOptions(g.players[0],{...s,seat:0}).find(c=>c.kind===s.plan.kind&&
   c.proof[0].value===s.plan.proof[0].value&&(c.kind==='triple'||c.pots[0]===s.side));
 if(c)s.chain=c;
}
function renderChainBar(){
 const row=$('chainBar'),intel=$('intel'),s=selection;
 const plans=planCards();
 const active=plans.length>0;
 row.hidden=!active;intel.hidden=active;
 if(!active){row.replaceChildren();return}
 let content='';
 if(s.plan){
  const c=s.plan;
  if(s.pot==null)content='<b>'+s.card.rank+' 두 장을 낼 팟 선택</b>';
  else if(c.kind==='triple')content='<b>'+bonusDest(s.chain)+' 각각 +'+Rush.chainBonus(g,c)+'</b>';
  else content='<b>첫 카드에 +'+Rush.chainBonus(g,c)+'</b>'+[0,1,2].filter(i=>i!==s.pot).map(i=>'<button class="sidePick '+tags[i]+'" data-side="'+i+'" aria-pressed="'+(s.side===i)+'">'+potNames[i]+' +'+Rush.chainBonus(g,c)+'</button>').join('');
  content+='<button id="noLink" class="noLink">취소</button>';
 }else{
   const ranks=plans.filter(p=>s.card?.value===p.bid.card.value&&(!s.second||s.second.value===s.card.value));
   const show=plans.length>3&&ranks.length?ranks:plans;
   const label=comboMax()>1?(g.options.freeRuns?'페어 계열 ':'콤보 ')+comboLeft(g.players[0])+'회':'두 장 내기';
   content=(show.length<=2?'<b>'+label+'</b>':'')+show.map(p=>{
     const detail='내는 카드 '+handName(p.bid)+' · 보여 주고 손에 남기는 카드 '+proofText(p)+' · 팟 +'+Rush.playValue({...p.bid,chain:p},g);
     return '<button class="declare '+p.kind+'" data-plan="'+plans.indexOf(p)+'" title="'+detail+'" aria-label="'+chainName(p)+' · '+detail+'">'+
      '<span>'+chainName(p)+'</span>'+miniCards([p.bid.card,p.bid.second])+'</button>';
   }).join('');
 }
 row.innerHTML=content+'<button class="linkInfo" aria-label="내 카드로 페어와 효과 비교하기">'+icon('help')+'</button>';
 row.querySelector('.linkInfo').onclick=()=>showPairGuide(plans);
 row.querySelectorAll('[data-plan]').forEach(b=>b.onclick=()=>selectPlan(plans[+b.dataset.plan]));
 row.querySelectorAll('[data-side]').forEach(b=>b.onclick=()=>{
   if(g.locked||!s.plan)return;
   s.side=+b.dataset.side;sound(3);refresh();
 });
 if($('noLink'))$('noLink').onclick=()=>selectPlan(null);
}
function armedProof(c,s){
 if(!g.options.chain||g.locked||netBusy()||s.plan||!s.second||s.card.value!==s.second.value||s.card===c||s.second===c)return null;
 const opts=Rush.chainOptions(g.players[0],{...s,seat:0,pot:s.pot??0});
 const option=opts.find(t=>t.proof.some(k=>k.id===c.id));
 return option?{bid:s,...option}:null;
}
function linkHand(b,c,s){
 if(!g.options.chain)return;
 const data=s.plan??s.chain;
 const proof=data?.proof.some(k=>k.id===c.id);
 const tag=b.querySelector('.linkTag');
 const offer=armedProof(c,s);
 if(offer){tag.hidden=false;tag.textContent=chainName(offer);tag.className='linkTag activate';b.title=cardName(c)+' · '+chainName(offer)+' 선택';b.setAttribute('aria-label',b.title)}
 if(data&&(s.card===c||s.second===c)){tag.hidden=false;tag.textContent='내기';tag.className='linkTag played';b.setAttribute('aria-label',cardName(c)+' · 팟에 내는 카드')}
 if(proof){tag.hidden=false;tag.textContent='남김';tag.className='linkTag proof';b.title=cardName(c)+' · 공개한 뒤 손에 남아요';b.setAttribute('aria-label',b.title)}
 b.classList.toggle('proofCard',!!proof);
 b.disabled=!!g.locked?.[0].chain;
}
function linkMessage(s,text){
 if(!g.options.chain)return text;
 if(needLock()&&s.plan){
   if(s.pot==null)return '<b>'+s.card.rank+' 두 장</b>을 내고 '+s.plan.proof[0].rank+(s.plan.kind==='triple'?' 한 장':' 두 장')+'은 보여만 줘요.';
   const estimate=pairEstimate(s,s.plan);
   const add=estimate?cardAddition(estimate):Rush.playValue({...s,chain:s.plan},g);
   const now='<b>'+potNames[s.pot]+' 팟 +'+add+'</b>';
   if(!s.chain)return now+' · 다른 팟을 하나 고르세요.';
   return now+' · '+bonusDest(s.chain)+(s.chain.kind==='triple'?' 각각':'')+' +'+Rush.chainBonus(g,s.plan)+' 포함';
 }
 if(s.card&&g.charges?.[s.pot]>0&&g.locked){
   // Keep the mobile HUD to two lines when the last-chip hint is also present.
   const note='팟에 +'+g.charges[s.pot]+' 포함 · 첫 카드에만 적용';
   if(g.options.adaptive&&g.turn===3&&text.includes('class="nextHand"')){
     const last=g.players[0].chips.find(i=>i!==s.chip);
     return text.slice(0,text.indexOf('<span class="nextHand">'))+'<span class="nextHand">첫 카드 +'+g.charges[s.pot]+' 포함 · 다음 '+(last===3?'레인보우':potNames[last])+'</span>';
   }
   return text+'<span class="nextHand">'+note+'</span>';
 }
 if(!g.locked&&!s.attack&&(!s.card||s.second&&s.card.value===s.second.value)){
   const p=planCards().find(p=>!s.card||s.card.value===p.bid.card.value);
   if(p){
     const ordinary=Rush.playValue(p.bid,g),special=Rush.playValue({...p.bid,chain:p},g);
     const pair='<b>'+p.bid.card.rank+' 두 장</b>';
     if(ordinary===special)return pair+'을 내면 팟에 +'+ordinary;
     const keep=p.proof[0].rank+(p.kind==='triple'?' 한 장':' 두 장');
     const bid=s.second?s:p.bid,base=pairEstimate(bid,null);
     if(base){
       const alt=pairEstimate(bid,p);
       const result=x=>'<b>'+x.sum+'/'+x.limit+'</b>'+(x.sum>=x.limit?' 폭발':'');
       return pair+' → '+potNames[s.pot]+' 예상 '+result(base)+'<span class="nextHand">'+keep+'도 보여 주면 '+result(alt)+'</span>';
     }
     return pair+'을 내면 팟에 <b>+'+ordinary+'</b><span class="nextHand">'+keep+'도 보여 주면 <b>+'+special+'</b> ('+chainName(p)+')</span>';
   }
 }
 return text;
}
// A charge belongs to the first card, not to the stored pile. During chip
// selection a local declaration can be cancelled. At lock Rush includes it
// in charges, which also handles reveal, replay and reconnect.
function draftChain(i){
 return g.phase==='bet'&&!g.locked&&selection.chain?.pots.includes(i)?selection.chain:null;
}
function potBonus(i){
 const draft=draftChain(i);
 return (g.charges?.[i]??0)+(draft?Rush.chainBonus(g,draft):0);
}
function shownSum(i){return g.pots[i].sum+potBonus(i)}
function cardAddition(calc){return calc.add-(calc.bonus||0)}
function bonusInfo(i,bonus){
 if(!bonus)return {label:'',trap:0};
 const traps=(g.traps||[]).filter(t=>t.pot===i);
 const trap=traps.reduce((sum,t)=>sum+t.value,0);
 if(trap===bonus)return {label:traps.length>1?'덫 '+traps.length+'개':'덫',trap};
 if(trap)return {label:'덫·콤보',trap};
 if(g.carried?.[i]===bonus)return {label:'지난 턴',trap};
 const chain=draftChain(i)||(g.locked||g.queue||[]).find(b=>b.chain?.pots.includes(i))?.chain;
 return {label:chain&&Rush.chainBonus(g,chain)===bonus?chainName(chain):'콤보',trap};
}
function sideBadges(el,index,bonus){
 const armed=g.phase==='bet'&&!g.locked&&selection.attack?.pot===index;
 const next=Number(armed)+(g.attacks||[]).filter(a=>a.pot===index).length;
 const pending=next>0&&g.phase==='bet';
 const tag=el.querySelector('.chainBadge');
 const {label:source,trap}=bonusInfo(index,bonus);
 tag.hidden=!(bonus||pending);
 tag.classList.toggle('dangerTrap',!!trap);
 tag.classList.toggle('twoTurns',!!bonus&&pending);
 tag.classList.toggle('nextTrap',pending&&!bonus);
 tag.classList.toggle('carried',!!bonus&&!!g.carried?.[index]&&!trap);
 el.classList.toggle('sideHeat',!!bonus);
 const label=bonus?source+' +'+bonus+' 포함':'';
 const hint=pending?'다음 턴 덫'+(next>1?'×'+next:''):'';
 tag.textContent=[label,hint].filter(Boolean).join('\n');
 if(tag.hidden){tag.title='';return}
 const parts=trap&&bonus>trap?' (덫 '+trap+' + 콤보 '+(bonus-trap)+')':'';
 const now=bonus?label+parts+(draftChain(index)?' (칩 공개 전 예상)':''):'';
 const explanation=[now,hint].filter(Boolean).join(' · ');
 const first=bonus?'이번 턴 첫 카드에만 적용돼요.':'';
 const later=pending?'새 덫은 다음 턴에 발동해요.':'';
 tag.title=[first,later].filter(Boolean).join(' ');
 el.title+='\n'+explanation+' · '+tag.title;
 el.setAttribute('aria-label',el.getAttribute('aria-label')+' · '+explanation);
}
function openChains(links){
 if(!links?.length)return '';
 return '<div class="chainList">'+links.map(b=>'<div><strong>'+names[b.seat]+' · '+comboLabel(b)+'</strong> '+potNames[b.pot]+' '+handName(b)+(g.options.lightChain?' (+'+Rush.playValue(b,g)+')':'')+'<br>손에 남김 '+proofText(b.chain)+' · <b>'+bonusDest(b.chain)+' 첫 카드 +'+Rush.chainBonus(g,b.chain)+'</b></div>').join('')+'</div>';
}
function chainReview(h){
 const records=h?.attacks||[],live=h?.traps||[];
 if(!h?.charges?.some(n=>n)&&!records.length)return '';
 const log=[...live,...records].map(a=>{
   const next=a.kind==='trap'&&!live.includes(a);
   const who=names[a.seat]+' · '+(next?'다음 턴 덫':gaugeAttackName(a.kind));
   if(next){
     let count=h.counts[a.pot];
     for(const e of h.events)if(e.pot===a.pot)count=e.penalty?0:count+Rush.size(e);
     const size=h.events.length===g.n?' · '+count+'장 → +'+Rush.trapBonus(count):' · 대기';
     return '<div class="'+tags[a.pot]+'"><b>'+who+' → '+potNames[a.pot]+'</b>'+size+'</div>';
   }
   const effect=Insight.attackEffects(g,h,a,names).map(x=>x.text).join(' · ');
   const reward=h.trapRewards?.find(x=>x.seat===a.seat&&x.pot===a.pot);
   const note=h.events.length<g.n?'판정 중':effect?(a.seat===0?'':effect.replaceAll(gaugeAttackName(a.kind)+' · ','')):reward?'':(!h.events.some(e=>e.pot===a.pot)?'진입 없음':'직접 벌점 변화 없음');
   const paid=reward?
     '<span class="trapReceipt'+(reward.amount?' credited':'')+'">'+(a.seat?names[a.seat]+' · ':'')+Insight.rewardText(reward)+'</span>':'';
   return '<div class="'+tags[a.pot]+'"><b>'+who+' → '+potNames[a.pot]+' +'+a.value+'</b> '+note+paid+'</div>';
 }).join('');
 const lines=h.charges.map((x,i)=>{
   if(!x||live.some(a=>a.pot===i&&a.value===x))return '';
   const first=h.events.find(b=>b.pot===i);
   const linked=h.events.find(b=>b.pot===i&&b.penalty&&Insight.chainBurst(g,h,b));
   const e=linked||first;
   const next=h.nextCharges?.[i]||0;
   const empty=h.events.length<g.n?'대기 중':next?'다음 턴 +'+next:'만료';
   const whom=e?names[e.seat]+' '+(e.penalty?(linked?'추가 효과로 폭발 ':'폭발 ')+'+'+e.penalty+'장':'통과'):empty;
   return '<div class="'+tags[i]+'"><b>'+potNames[i]+' +'+x+'</b> '+whom+'</div>';
 }).join('');
 return '<div class="linkOutcome">'+log+lines+'</div>';
}


function linkReceipt(h,mine){
 if(!mine.chain)return '';
 return mine.chain.pots.map(i=>{
   const occupied=h.events.some(e=>e.pot===i);
   const n=Rush.chainBonus(g,mine.chain);return potNames[i]+(occupied?' +'+n+' 적용':h.nextCharges?.[i]?' +'+n+' 다음 턴':' 종료');
 }).join(' · ');
}
