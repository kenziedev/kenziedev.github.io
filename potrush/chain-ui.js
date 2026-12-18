'use strict';
const chainName=c=>c.kind==='twoPair'?'투페어':'트리플';
const bonusDest=c=>c.pots.map(i=>potNames[i]).join('·');
const proofText=c=>c.proof.map(cardName).join(' ');
const claimsPublic=()=>g.locked?.filter(b=>b.chain)??[];
function linkRules(){
 if(!g.options.chain)return '';
 return '<h3>칩 공개 전에 족보 예약</h3><p>팟 위의 족보 버튼을 누르면 낼 두 장이 선택돼요. 직접 페어를 고르고 보라색 표시가 뜬 카드로 족보를 완성해도 돼요. 팟을 고르고 투페어라면 연쇄를 보낼 다른 팟도 고르세요. 칩을 공개하면 <b>낸 페어와 팟이 확정</b>돼요. 공개 후에는 브레이크와 후공만 추가할 수 있어요.</p>'+
 '<p><b>투페어</b>　다른 숫자 한 쌍을 보여 주고 한 곳에 +2를 보내요.<br><b>트리플</b>　같은 숫자 한 장을 더 보여 주고 다른 두 곳에 각각 +2를 보내요.</p>'+
 (g.options.lightChain?'<p>예약한 족보는 팟에 <b>두 장을 놓고 숫자는 한 번만</b> 더해요. K 두 장을 투페어로 내면 +13, 일반 페어로 내면 +26이에요. 팟이 터지면 둘 다 두 장으로 세요.</p>':'')+
 '<p>보여 준 카드는 손에 남아요. 페어·스트레이트와 족보 모두 라운드당 '+comboMax()+'회의 콤보 기회를 함께 써요. 족보 버튼을 건너뛰면 평소처럼 칩 공개 뒤에 카드를 고를 수 있어요.</p>'+
 '<p><b>연쇄 판정</b>　이번 턴 표시된 팟에 첫 카드가 놓일 때만 +2를 더해요. 이때 첫 두 장 콤보도 한 번으로 봐요. 누가 먼저 공개되든 예약은 유효하며 여러 예약은 합쳐져요. 브레이크는 카드 숫자만 깎고 조커도 연쇄 수치는 더해요. </p><p><b>빈 팟은 한 턴 더</b>　아무도 오지 않은 팟의 +2는 다음 턴까지 남아요. 직접 건 연쇄에도 걸릴 수 있어요. 이월된 +2는 이번 턴에 사라지고 새로 건 +2만 다시 넘어가요. 라운드가 끝나면 모두 사라져요.</p>';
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
  else if(c.kind==='triple')content='<b>'+bonusDest(s.chain)+' 각각 +2</b>';
  else content='<b>연쇄 선택</b>'+[0,1,2].filter(i=>i!==s.pot).map(i=>'<button class="sidePick '+tags[i]+'" data-side="'+i+'" aria-pressed="'+(s.side===i)+'">'+potNames[i]+' +2</button>').join('');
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
   if(!s.chain)return now+' · 위에서 <b>연쇄 팟</b>을 고르세요';
   if(!g.options.lightChain)return now+' · '+proofText(s.chain)+' 유지 · 칩과 함께 확정';
   const {sum,limit}=Rush.preview(g,{seat:0,...s});
   const tip=sum<limit&&sum+2>=limit?'<strong>첫 제출 시 연쇄 +2면 폭발</strong>':'첫 제출 기준 · 상대의 새 연쇄 제외';
   return now+' · 칩 공개 시 카드 확정<span class="nextHand">'+tip+'</span>';
 }
 if(s.card&&g.charges?.[s.pot]>0&&g.locked){
   // Keep the mobile HUD to two lines when the last-chip hint is also present.
   const note='첫 제출 기준 · 연쇄 +'+g.charges[s.pot]+' 포함';
   if(g.options.adaptive&&g.turn===3&&text.includes('class="nextHand"')){
     const last=g.players[0].chips.find(i=>i!==s.chip);
     return text.slice(0,text.indexOf('<span class="nextHand">'))+'<span class="nextHand">첫 제출 +'+g.charges[s.pot]+' 포함 · 다음 '+(last===3?'팟 자유':potNames[last])+'</span>';
   }
   return text+'<span class="nextHand">'+note+'</span>';
 }
 if(!g.locked&&!s.card&&planCards().length)return g.options.lightChain?'위의 <b>족보 버튼</b>을 누르면 두 장을 한 장 값으로 내요.':'위의 <b>족보 버튼</b>으로 연쇄를 걸거나 평소처럼 내세요.';
 return text;
}
function sideBadges(el,index){
 const open=g.phase==='bet'&&!g.locked;
 const incoming=g.carried?.[index]??0;
 const n=(g.charges?.[index]??0)+(open&&selection.chain?.pots.includes(index)?2:0);
 const tag=el.querySelector('.chainBadge');
 tag.hidden=!n;el.classList.toggle('sideHeat',!!n);
 if(n){
   const label=incoming?(n===incoming?'이번 턴':'이월 포함'):open?'예약':'첫 카드';
   tag.textContent=label+' +'+n;
   tag.classList.toggle('carried',!!incoming);
   tag.title=incoming?'지난 턴에서 넘어온 +'+incoming+'는 이번 턴까지 적용돼요.':'첫 제출에 더해요.';
   el.setAttribute('aria-label',el.getAttribute('aria-label')+' · '+tag.textContent);
 }
}
function openChains(links){
 if(!links?.length)return '';
 return '<div class="chainList">'+links.map(b=>'<div><strong>'+names[b.seat]+' · '+comboLabel(b)+'</strong> '+potNames[b.pot]+' '+handName(b)+(g.options.lightChain?' (+'+Rush.playValue(b,g)+')':'')+'<br>공개 '+proofText(b.chain)+'　→　<b>'+bonusDest(b.chain)+' +2</b></div>').join('')+'</div>';
}
function chainReview(h){
 if(!h?.charges?.some(n=>n))return '';
 const lines=h.charges.map((x,i)=>{
   if(!x)return '';
   const first=h.events.find(b=>b.pot===i);
   const linked=h.events.find(b=>b.pot===i&&b.penalty&&Insight.chainBurst(g,h,b));
   const e=linked||first;
   const next=h.nextCharges?.[i]||0;
   const empty=h.events.length<g.n?'대기 중':next?'다음 턴 +'+next:'만료';
   const whom=e?names[e.seat]+' '+(e.penalty?(linked?'연쇄 폭발 ':'폭발 ')+'+'+e.penalty+'장':'통과'):empty;
   return '<div class="'+tags[i]+'"><b>'+potNames[i]+' +'+x+'</b> '+whom+'</div>';
 }).join('');
 return '<div class="linkOutcome">'+lines+'</div>';
}


function linkReceipt(h,mine){
 if(!mine.chain)return '';
 return mine.chain.pots.map(i=>{
   const occupied=h.events.some(e=>e.pot===i);
   return potNames[i]+(occupied?' +2 적용':h.nextCharges?.[i]?' +2 이월':' 만료');
 }).join(' · ');
}
