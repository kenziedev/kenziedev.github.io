'use strict';
const comboLabel=b=>b?.chain?chainName(b.chain):b?.plan?chainName(b.plan):!b?.second?'':Rush.comboKind(b.card,b.second)==='straight'?(b.third?'3장 연속':'2장 연속'):'페어';
const comboCards=b=>Rush.cards(b.plan?.full&&!b.chain?{...b,chain:b.plan}:b);
const newCard=(p,c)=>p.drawnIds?.includes(c.id)||p.drawnId===c.id;
function refillHint(b){
 if(!g.options.fullChains||!b.card||b.partial||finalTurn())return '';
 const bid=previewBid(b),before=g.players[0].hand.length;
 const n=Rush.refillCount(g,bid,before);
 return (g.turn===4?'2라운드':'다음 턴')+' '+n+'장 보충 · 손패 '+(before-Rush.size(bid)+n)+'장';
}
function handName(b){
 const cards=comboCards(b);
 if(b.second&&Rush.comboKind(b.card,b.second)==='straight')cards.reverse();
 return cards.map(cardName).join((b.chain||b.plan)?.full?' · ':' + ');
}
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
 '<p><b>터지지 않고 카드가 남은 팟</b>은 보통 2 내려가요. 예를 들어 한도가 18이고 합계가 16이면 17까지만 내려가요. 빈 팟의 한도는 그대로예요.</p>'+
 '<p>시작 한도보다 최대 4 높아지거나 6 낮아져요.</p>':'';
 const carry=g.options.keepCards?'<h3>팟에 남은 카드</h3><p>2라운드에는 뒤집어 둔 카드의 숫자를 더하지 않아요. 그 팟이 터지면 뒤집어 둔 카드도 함께 가져가요.</p>':'';
 const effects=g.options.chain?'<p>한도를 정한 뒤 '+(g.options.traps?'덫과 ':'')+'콤보 효과를 팟 중앙 숫자에 더해요. 이미 한도에 닿았어도 첫 카드가 들어올 때 터져요.</p>':'';
 return adaptive+effects+carry;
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
 return g.options.keepCards?'팟에 남은 카드는 뒤집고 합계는 0으로 돌려요. '+(g.options.traps?'덫이 있으면 그만큼 더해요. ':'')+'팟이 터지면 뒤집은 카드도 벌점에 포함돼요.':g.options.carry?'팟의 카드와 합계가 그대로 이어져요.':'팟에 남은 카드를 모두 치워요.';
}
function refillCopy(options){
 if(options.fullChains)return '처음에는 6장을 받아요. 다음 턴에는 이번에 낸 장수에 따라 카드를 더 받아요.<br><b>1~2장 내면 1장 · 3장 내면 2장 · 4장 내면 3장</b><br>그래도 손패가 3장보다 적으면 3장까지 채워요. 덱이 비면 터진 팟의 카드를 섞어서 다시 써요. 벌점은 그대로예요.';
 return '처음에 6장을 받아요. 몇 장을 내든 다음 턴에 새로 받는 카드는 1장이에요. 2라운드 첫 턴에도 1장을 받아요.';
}
function basicComboHelp(options){
 const run=options.freeRuns?
  '<p><b>연속은 횟수 제한이 없어요.</b> 같은 무늬로 숫자가 이어지는 2장이나 3장을 내요. ♥3과 ♥4를 내면 팟에 7을 더해요. 빛나는 ♥5까지 누르면 3 + 4 + 5 = 12가 돼요.</p>':
  '<p><b>연속</b>은 무늬가 같고 숫자가 이어지는 두 장이에요. ♥3과 ♥4를 내면 팟에 7을 더해요.</p>';
 return '<p>함께 낼 수 있는 카드는 테두리가 빛나요. 선택을 취소하려면 같은 카드를 다시 누르세요.</p>'+
  run+'<p>연속을 한 번 낼 때마다 게이지가 1칸 차요. A는 1이라서 K와 이어지지 않아요. 조커는 혼자만 낼 수 있어요.</p>'+
  '<p><b>페어</b>는 같은 숫자 두 장이에요. ♥4와 ♣4를 내면 팟에 8을 더해요.</p>';
}
function comboHelp(){
 return '<h3>'+(g.options.freeRuns?'연속과 페어':'두 장 내기 · 라운드당 '+comboMax()+'번')+'</h3>'+basicComboHelp(g.options)+
 '<p>가장 큰 숫자로 순서를 정해요. 팟이 터지면 방금 낸 카드도 모두 벌점에 포함돼요.</p>'+linkRules();
}
function partners(c){
 if(!g.options.combo||routing())return [];
 const p=g.players[0];
 return p.hand.filter(other=>Rush.canCombo(g,p,c,other));
}
// Surface the rare three-card option before the first tap. Only the
// active player's hand is inspected, including in a friend match.
function runExample(s){
 if(!g.options.freeRuns||s.second||s.plan||g.locked?.[0]?.chain||routing()||g.tutorial)return null;
 const hand=g.players[0].hand;
 for(const middle of hand){
   if(!middle.suit)continue;
   const neighbor=n=>hand.find(c=>c.suit===middle.suit&&c.value===middle.value+n);
   const low=neighbor(-1),high=neighbor(1);
   if(low&&high&&(!s.card||[low,middle,high].includes(s.card)))return [low,middle,high];
 }
 return null;
}
function extendsRun(s,c){
 return g.options.freeRuns&&s.second&&!s.third&&!s.chain&&!s.plan&&!routing()&&Rush.straight3(s.card,s.second,c);
}
function selectFace(c){
 const s=selection;
 if(g.locked?.[0]?.chain)return;
 if(routing()){s.card=s.card===c?null:c;return}
 if(s.plan?.full){
   const included=comboCards(s).some(x=>x.id===c.id);
   clearPlan();s.card=s.second=null;
   if(included)return;
 }
 if(s.plan&&s.plan.proof.some(q=>q.id===c.id)){clearPlan();return}
 if(s.partial===c){s.partial=null;return}
 const match=armedProof(c,s);
 if(match){
   if(match.full&&match.kind==='twoPair'&&!s.partial){s.partial=c;return}
   selectPlan(match);return;
 }
 s.partial=null;
 if(s.plan)clearPlan();
 if(c===s.card||c===s.second||c===s.third){
   // Removing the middle rank leaves a gap. Keep just the lead card.
   const remain=comboCards(s).filter(x=>x!==c);
   s.card=remain[0]||null;
   s.second=remain[1]&&Rush.comboKind(s.card,remain[1])?remain[1]:null;
   s.third=null;
 }else if(extendsRun(s,c)){
   Object.assign(s,Rush.normalizeBid({...s,third:c}));Pulse.play('save');
 }else if(!s.second&&s.card&&partners(s.card).includes(c)){
   Object.assign(s,Rush.normalizeBid({...s,second:c}));Pulse.play('save');
 }else{s.card=c;s.second=s.third=null}
}
function paintCombo(b,c,s,p){
 const chosen=c===s.card||c===s.second||c===s.third||c===s.partial||
   !!((s.plan||s.chain)?.full&&(s.plan||s.chain).proof.some(q=>q.id===c.id));
 pressed(b,chosen);
 if(!g.options.combo)return;
 const extend=!chosen&&extendsRun(s,c);
 let links=s.second?[]:partners(c);
 if(s.card&&!chosen)links=links.includes(s.card)?[s.card]:[];
 const pair=links.some(x=>Rush.comboKind(c,x)==='pair');
 const run=links.some(x=>Rush.comboKind(c,x)==='straight');
 const text=extend?'3장 연속':pair&&run?'페어·연속':pair?'페어':run?'연속':'';
 const badge=b.querySelector('.linkTag');
 badge.textContent=text;badge.hidden=!text;badge.className='linkTag '+(pair&&run?'both':pair?'pair':'run');
 b.classList.toggle('partner',!!s.card&&!chosen&&!!text);
 b.classList.toggle('double',!!s.second&&chosen);
 const title=verbose(c)+(newCard(p,c)?' · 새 카드':'')+(extend?' · 3장 연속으로 함께 내기':links.length?' · '+links.map(cardName).join(', ')+'와 콤보 가능':'');
 b.title=title;b.setAttribute('aria-label',title);linkHand(b,c,s);
}
function comboReview(h){
 if(!g.options.combo)return '';
 const used=h.events.filter(e=>e.second);
 if(!used.length)return chainReview(h);
 return openChains(used.filter(e=>e.chain))+chainReview(h)+'<div class="comboReview">'+used.map(e=>{
  const index=h.events.indexOf(e);
  const other=h.events.slice(index+1).find(x=>x.pot===e.pot&&x.penalty);
  const result=e.penalty?'벌점 +'+e.penalty+'장':other?names[other.seat]+' +'+other.penalty+'장':'팟에 '+Rush.size(e)+'장 추가';
  return '<div><b>'+names[e.seat]+' · '+comboLabel(e)+'</b> '+handName(e)+' <span>'+result+'</span></div>';
 }).join('')+'</div>';
}
function roundRecap(end){
 if(!g.options.refill)return '';
 const me=g.players[0],events=g.history.flatMap(h=>h.events),doubles=events.filter(e=>e.second);
 const plays=doubles.filter(e=>!e.seat),linked=doubles.filter(e=>e.chain).length;
 const refill=g.history.at(-1)?.events.find(e=>e.seat===0)?.refillCount??1;
 return '<div class="drawSummary">'+(!end?'<b>남은 '+me.hand.length+'장 + 새 카드 '+refill+'장'+(g.options.combo?(g.options.freeRuns?' · 페어 계열 ':' · 콤보 ')+comboMax()+'회':'')+'</b>':
 '')+
 (g.options.combo?'<span>내 콤보 '+plays.length+'회 · 전체 '+doubles.length+'회'+(linked?' · 투페어·트리플 '+linked+'회':'')+'</span>':'')+'</div>';
}
function historyFaces(e){
 return '<span class="faceList">'+comboCards(e).map(c=>'<span class="tinyface '+(c.red?'hot':'')+'">'+(c.value?cardName(c):'★')+'</span>').join('')+'</span>';
}
