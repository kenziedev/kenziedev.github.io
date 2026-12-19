'use strict';
const comboLabel=b=>b?.chain?chainName(b.chain):b?.plan?chainName(b.plan):!b?.second?'':Rush.comboKind(b.card,b.second)==='straight'?'스트레이트':'페어';
const comboCards=b=>b.second?[b.card,b.second]:[b.card];
function handName(b){return comboCards(b).map(cardName).join(' + ')}
const comboMax=()=>g.options.comboMax||1;
const comboLeft=p=>p.comboUsed?0:comboMax()-(p.combos||0);
// Before choosing a side pot, show the same main-pot cost as a completed claim.
// Only the completed claim can ever be passed to Rush.lock.
function previewBid(b){
 return g.options.lightChain&&b.plan&&!b.chain?{...b,chain:b.plan}:b;
}
function potHelp(){
 const adaptive=g.options.adaptive?'<p>라운드마다 '+g.options.bases.map((v,i)=>'<b>'+potNames[i]+' '+v+'</b>').join(' · ')+'로 시작해요.</p>'+
 '<p><b>터진 팟</b>은 다음 턴에 한도가 최대 4 올라요. 한 턴에 여러 번 터져도 한 번만 올라요.</p>'+
 '<p><b>터지지 않고 카드가 남은 팟</b>은 보통 2 내려가요. 예를 들어 한도가 18이고 합계가 16이면 17까지만 내려가요. 한도는 합계보다 항상 1 이상 커요. 빈 채로 있으면 그대로예요.</p>'+
 '<p>시작 한도보다 최대 4 높아지거나 6 낮아져요.</p>':'';
 const carry=g.options.keepCards?'<h3>팟에 남은 카드</h3><p>2라운드 첫 턴에는 팟에 남은 카드를 뒤집고 합계를 0으로 돌려요. 그 팟이 터지면 뒤집어 둔 카드도 함께 가져가요.</p>':'';
 return adaptive+carry;
}
// Shared by the first-game menu and the in-game rulebook.
function ruleSection(label,body){
 return body?'<details class="ruleSection"><summary>'+label+'</summary><div>'+body+'</div></details>':'';
}
function potExample(limit){
 const sum=limit-3;
 return '<div class="potExample"><div><strong>'+sum+' / '+limit+'</strong><span>팟에 카드 2장</span></div>'+
  '<div><b>왼쪽은 합계, 오른쪽은 한도</b><span>내가 3을 먼저 내면 <span class="pairMath">'+sum+' + 3 = '+limit+'</span></span></div></div>'+
  '<p>합계가 한도에 닿거나 넘으면 팟이 터져요. 내가 터뜨리면 쌓인 카드 2장과 방금 낸 1장을 가져가서 <b>벌점 3장</b>을 받아요. 팟은 바로 비워져요.</p>';
}
function brakeHelp(capacity=4,reduction=3){
 return '<p>팟을 터뜨려 카드 3장을 받으면 게이지도 3칸 차요. 가져간 카드 한 장당 한 칸이에요. <b>'+capacity+'칸</b>을 모으면 칩을 공개한 뒤 브레이크를 누를 수 있어요.</p>'+
 '<p>브레이크는 팟에 더할 숫자를 최대 '+reduction+' 줄여요. <b>7을 내면 7 − '+reduction+' = '+(7-reduction)+'</b>로 줄어요. 순서는 7로 정해요. 0보다 작아지지는 않아요.</p>'+
 '<p>카드를 내기 전에 다시 누르면 취소돼요. 실제로 숫자를 줄였을 때만 게이지를 모두 써요.</p>';
}
function turnHelp(options){
 return '<ol class="playSteps"><li><b>팟을 고르세요.</b> 같은 색 칩이 선택돼요. 칩은 라운드마다 색별로 한 번씩 써요. 레인보우 칩은 어느 팟이든 갈 수 있어요.</li>'+
  (options.blind?'<li><b>칩을 공개하세요.</b> 상대가 고른 팟이 보여요. 미리 고른 카드는 바꿀 수 있어요.'+(options.chain?' 투페어와 트리플은 이때 카드와 팟이 확정돼요.':'')+'</li>':'')+
  '<li><b>카드를 고르고 내세요.</b> 예상 합계는 내가 먼저 낼 때의 숫자예요. 상대가 먼저 내면 달라질 수 있어요.</li></ol>';
}
function handPenaltyHelp(){
 return '<p>경기가 끝났을 때 손에 남은 카드가 가장 많은 사람에게만 벌점을 더해요. <b>혼자 가장 많으면 2장</b>, 여럿이 같으면 그 사람마다 <b>1장</b>이에요. 모두 같으면 0장이에요.</p>'+
  '<p>예를 들어 5장, 5장, 4장, 3장이 남으면 5장씩 남긴 두 사람만 벌점 1장씩 받아요. 주황색 ‘최다’는 지금 손에 카드가 가장 많다는 뜻이에요. 마지막 턴에는 지금 손패로 예상한 추가 벌점을 표시해요.</p>';
}
function handHelp(){
 return g.options.handTax?'<h3>마지막 손패 벌점</h3>'+handPenaltyHelp():'';
}
function roundPotNote(){
 return g.options.keepCards?'팟에 남은 카드는 뒤집어 두고 합계만 0으로 돌려요. 나중에 터지면 뒤집은 카드도 벌점에 포함돼요.':g.options.carry?'팟의 카드와 합계가 그대로 이어져요.':'팟에 남은 카드를 모두 치워요.';
}
function refillCopy(){
 return '손에 카드 6장을 들고 시작해요. 한 장을 내든 두 장을 내든 다음 턴에 새 카드 1장을 받아요. 2라운드 첫 턴도 마찬가지예요.';
}
function basicComboHelp(){
 return '<p>카드 한 장을 누르면 함께 낼 수 있는 카드가 빛나요. 그중 한 장을 더 누르세요. 선택한 카드를 다시 누르면 선택이 풀려요.</p>'+
  '<p><b>페어</b>는 같은 숫자 두 장이에요. 하트 4와 클로버 4를 내면 팟에 8을 더해요.</p>'+
  '<p><b>연속(스트레이트)</b>은 무늬가 같고 숫자가 이어지는 두 장이에요. 하트 3과 하트 4를 내면 팟에 7을 더하고 게이지 1칸을 얻어요. A는 1이라서 K와 이어지지 않아요. 조커는 혼자만 낼 수 있어요.</p>';
}
function comboHelp(){
 return '<h3>두 장 내기 · 라운드당 '+comboMax()+'번</h3>'+basicComboHelp()+
 '<p>두 장 중 큰 숫자로 순서를 정해요. 예를 들어 3과 4를 같이 내면 4로 순서를 정하고 팟에는 7을 더해요. 팟이 터지면 내 카드 두 장도 벌점에 포함돼요.</p>'+linkRules();
}
function partners(c){
 if(!g.options.combo||g.players[0].comboUsed||routing())return [];
 return g.players[0].hand.filter(other=>c!==other&&Rush.comboKind(c,other));
}
function selectFace(c){
 const s=selection;
 if(g.locked?.[0]?.chain)return;
 if(routing()){s.card=s.card===c?null:c;return}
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
 const text=pair&&run?'페어·연속':pair?'페어':run?'연속':'';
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
  const result=e.penalty?'벌점 +'+e.penalty+'장':other?names[other.seat]+' +'+other.penalty+'장':'팟에 두 장 추가';
  return '<div><b>'+names[e.seat]+' · '+comboLabel(e)+'</b> '+handName(e)+' <span>'+result+'</span></div>';
 }).join('')+'</div>';
}
function roundRecap(end){
 if(!g.options.refill)return '';
 const me=g.players[0],events=g.history.flatMap(h=>h.events),doubles=events.filter(e=>e.second);
 const plays=doubles.filter(e=>!e.seat),linked=doubles.filter(e=>e.chain).length;
 return '<div class="drawSummary">'+(!end?'<b>남은 '+me.hand.length+'장 + 새 카드 1장'+(g.options.combo?' · 콤보 '+comboMax()+'회':'')+'</b>':
 '')+
 (g.options.combo?'<span>내 콤보 '+plays.length+'회 · 전체 '+doubles.length+'회'+(linked?' · 투페어·트리플 '+linked+'회':'')+'</span>':'')+'</div>';
}
function historyFaces(e){
 return '<span class="faceList">'+comboCards(e).map(c=>'<span class="tinyface '+(c.red?'hot':'')+'">'+(c.value?cardName(c):'★')+'</span>').join('')+'</span>';
}
