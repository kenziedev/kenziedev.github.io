'use strict';
const chainName=c=>c.kind==='twoPair'?'투페어':'트리플';
const bonusDest=c=>c.pots.map(i=>potNames[i]).join('·');
const proofText=c=>c.proof.map(cardName).join(' ');
const claimsPublic=()=>g.locked?.filter(b=>b.chain)??[];
function linkRules(){
 if(!g.options.chain)return '';
 const attackHelp=g.options.traps?'<h3>덫과 브레이크</h3><p>칩을 공개하기 전에 덫을 놓으면 공개할 때 게이지 <b>'+g.options.trapCost+'칸</b>을 써요. 4칸을 모으면 칩 공개 후 브레이크를 쓸 수 있어요.</p>'+
 '<p>덫은 <b>다음 턴 첫 카드</b>에만 발동해요. 턴이 시작될 때 팟에 쌓인 카드 수에 1을 더한 만큼 카드 값이 올라요. 0장이면 +1, 4장이면 +5, 최대 +9예요. 여러 덫과 연쇄는 더해서 계산하고, 내 덫에 나도 걸릴 수 있어요.</p>'+
 (g.options.trapRewards?
   '<p><b>덫 보상</b>　아무도 그 팟에 내지 않으면 게이지 1칸을 돌려받아요. 내 덫으로 상대가 벌점을 더 받으면 내 벌점이 1장 줄어요. 보상은 턴이 끝날 때 덫마다 한 번씩 적용돼요. 게이지는 최대 4칸, 벌점은 최소 0장이에요.</p>':'')+
 '<p>1라운드 마지막에 놓은 덫은 2라운드 첫 턴에 발동해요. 이때 팟에 남은 카드도 세요. 덫은 한 턴 뒤 사라지며 경기 마지막 턴에는 놓을 수 없어요.</p>':'';
 const pair=Rush.chainBonus(g,{kind:'twoPair'}),triple=Rush.chainBonus(g,{kind:'triple'});
 return attackHelp+'<h3>족보 예약</h3><p>칩을 공개하기 전에 족보 버튼을 누르세요. 페어를 직접 고르고 보라색으로 표시된 카드를 눌러도 돼요. 투페어는 연쇄를 보낼 팟도 고르세요. 칩을 공개하면 <b>페어와 팟이 확정</b>돼요. 이후에는 브레이크와 후공만 추가할 수 있어요.</p>'+
 '<p><b>투페어</b>　다른 숫자 한 쌍을 보여 주면 다른 팟 하나에 +'+pair+'<br><b>트리플</b>　같은 숫자 한 장을 더 보여 주면 다른 두 팟에 각각 +'+triple+'</p>'+
 (g.options.lightChain?'<p>족보를 예약하면 <b>두 장을 내도 숫자는 한 번만</b> 더해요. K 두 장을 투페어로 내면 +13, 일반 페어로 내면 +26이에요. 팟이 터지면 두 경우 모두 2장으로 세요.</p>':'')+
 '<p>족보를 보여 줄 때 쓴 여분의 카드는 손에 남아요. 한 라운드에 페어, 스트레이트, 투페어, 트리플을 합쳐 '+comboMax()+'번까지 쓸 수 있어요.</p>'+
 '<p><b>연쇄</b>　해당 팟에 처음 낸 카드에만 적용돼요. 두 장을 함께 내도 한 번만 더해요. 여러 연쇄가 겹치면 모두 더하고, 내 연쇄에 나도 걸릴 수 있어요. 조커나 브레이크를 써도 연쇄로 더해지는 값은 그대로예요.</p><p>아무도 그 팟에 내지 않으면 연쇄는 다음 턴까지 남아요. 라운드가 끝나면 모두 사라져요.</p>';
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
  if(s.pot==null)content='<b>'+chainName(c)+(g.options.lightChain?' +'+s.card.value:'')+' · 낼 팟 선택</b>';
  else if(c.kind==='triple')content='<b>'+bonusDest(s.chain)+' 각각 +'+Rush.chainBonus(g,c)+'</b>';
  else content='<b>연쇄 선택</b>'+[0,1,2].filter(i=>i!==s.pot).map(i=>'<button class="sidePick '+tags[i]+'" data-side="'+i+'" aria-pressed="'+(s.side===i)+'">'+potNames[i]+' +'+Rush.chainBonus(g,c)+'</button>').join('');
  content+='<button id="noLink" class="noLink">취소</button>';
 }else{
   const ranks=plans.filter(p=>s.card?.value===p.bid.card.value&&(!s.second||s.second.value===s.card.value));
   const show=plans.length>3&&ranks.length?ranks:plans;
   const label=comboMax()>1?'콤보 '+comboLeft(g.players[0])+'회':'연쇄';
   content=(show.length<=2?'<b>'+label+'</b>':'')+show.map(p=>{
     const detail=handName(p.bid)+' 제출 · '+proofText(p)+' 공개'+(g.options.lightChain?' · 한 장 값 +'+p.bid.card.value:'');
     return '<button class="declare '+p.kind+'" data-plan="'+plans.indexOf(p)+'" title="'+detail+'" aria-label="'+chainName(p)+' · '+detail+'">'+
      '<span>'+chainName(p)+'</span> '+(g.options.lightChain?'+'+p.bid.card.value:p.bid.card.rank+'×2')+'</button>';
   }).join('');
 }
 row.innerHTML=content+'<button class="linkInfo" aria-label="족보와 연쇄 규칙">'+icon('help')+'</button>';
 row.querySelector('.linkInfo').onclick=showIntel;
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
 if(offer){tag.hidden=false;tag.textContent=chainName(offer);tag.className='linkTag activate';b.title=cardName(c)+' · '+chainName(offer)+' 예약';b.setAttribute('aria-label',b.title)}
 if(proof){tag.hidden=false;tag.textContent='공개';tag.className='linkTag proof';b.title=cardName(c)+' · 공개한 뒤 손에 남아요';b.setAttribute('aria-label',b.title)}
 b.classList.toggle('proofCard',!!proof);
 b.disabled=!!g.locked?.[0].chain;
}
function linkMessage(s,text){
 if(!g.options.chain)return text;
 if(needLock()&&s.plan){
   if(s.pot==null)return g.options.lightChain?'<b>'+handName(s)+'</b> 제출 · '+proofText(s.plan)+' 공개 후 유지':'낼 팟을 고르세요 · <b>'+proofText(s.plan)+'</b> 공개 후 유지';
   const now=potNames[s.pot]+' '+previewText(s);
   if(!s.chain)return now+' · <b>연쇄</b>를 보낼 팟을 고르세요';
   if(!g.options.lightChain)return now+' · '+proofText(s.chain)+' 유지 · 칩과 함께 확정';
   const {sum,limit}=Rush.preview(g,{seat:0,...s});
   const diff=limit-sum;
   const tip=diff>0&&diff<=Rush.chainBonus(g,{kind:'twoPair'})?'<strong>첫 카드에 +'+diff+' 이상이면 폭발</strong>':'상대의 연쇄에 따라 달라질 수 있어요.';
   return now+' · 칩 공개 시 카드 확정<span class="nextHand">'+tip+'</span>';
 }
 if(s.card&&g.charges?.[s.pot]>0&&g.locked){
   // Keep the mobile HUD to two lines when the last-chip hint is also present.
   const note='첫 카드에 +'+g.charges[s.pot]+' 적용';
   if(g.options.adaptive&&g.turn===3&&text.includes('class="nextHand"')){
     const last=g.players[0].chips.find(i=>i!==s.chip);
     return text.slice(0,text.indexOf('<span class="nextHand">'))+'<span class="nextHand">첫 카드 +'+g.charges[s.pot]+' 포함 · 다음 '+(last===3?'레인보우':potNames[last])+'</span>';
   }
   return text+'<span class="nextHand">'+note+'</span>';
 }
 if(!g.locked&&!s.card&&planCards().length)return g.options.lightChain?'<b>족보</b>를 고르면 두 장을 내도 한 장 값만 더해요.':'위의 <b>족보 버튼</b>으로 연쇄를 걸거나 평소처럼 내세요.';
 return text;
}
function sideBadges(el,index){
 const open=g.phase==='bet'&&!g.locked;
 const incoming=g.carried?.[index]??0;
 const armed=open&&selection.attack?.pot===index;
 const traps=(g.traps||[]).filter(a=>a.pot===index);
 const n=(g.charges?.[index]??0)+(open&&selection.chain?.pots.includes(index)?Rush.chainBonus(g,selection.chain):0);
 const next=Number(armed)+(g.attacks||[]).filter(a=>a.pot===index).length;
 const pending=next>0&&g.phase==='bet';
 const tag=el.querySelector('.chainBadge');
 tag.hidden=!(n||pending);
 tag.classList.toggle('dangerTrap',!!n&&!!traps.length);
 tag.classList.toggle('nextTrap',pending&&!n);
 tag.classList.toggle('carried',!!incoming&&!traps.length);
 el.classList.toggle('sideHeat',!!n);
 if(n||pending){
   const label=traps.length?(n===traps.reduce((s,t)=>s+t.value,0)?'덫':'합계'):incoming?'이월':open?'예약':'첫 카드';
   const hint=pending?'다음 덫'+(next>1?'×'+next:''):'';
   tag.textContent=(n?label+' +'+n+(pending?' · ':''):'')+hint;
   tag.title=(n?'이번 턴 첫 카드 +'+n+' ':'')+(pending?'다음 턴이 시작될 때 쌓인 카드 수로 덫의 위력이 정해져요.':'');
   el.setAttribute('aria-label',el.getAttribute('aria-label')+' · '+tag.textContent);
 }
}
function openChains(links){
 if(!links?.length)return '';
 return '<div class="chainList">'+links.map(b=>'<div><strong>'+names[b.seat]+' · '+comboLabel(b)+'</strong> '+potNames[b.pot]+' '+handName(b)+(g.options.lightChain?' (+'+Rush.playValue(b,g)+')':'')+'<br>공개 '+proofText(b.chain)+'　→　<b>'+bonusDest(b.chain)+' +'+Rush.chainBonus(g,b.chain)+'</b></div>').join('')+'</div>';
}
function chainReview(h){
 const records=h?.attacks||[],live=h?.traps||[];
 if(!h?.charges?.some(n=>n)&&!records.length)return '';
 const log=[...live,...records].map(a=>{
   const next=a.kind==='trap'&&!live.includes(a);
   const who=names[a.seat]+' · '+(next?'다음 턴 덫':gaugeAttackName(a.kind));
   if(next){
     let count=h.counts[a.pot];
     for(const e of h.events)if(e.pot===a.pot)count=e.penalty?0:count+(e.second?2:1);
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
   const n=Rush.chainBonus(g,mine.chain);return potNames[i]+(occupied?' +'+n+' 적용':h.nextCharges?.[i]?' +'+n+' 이월':' 만료');
 }).join(' · ');
}
