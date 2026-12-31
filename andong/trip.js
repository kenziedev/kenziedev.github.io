import {places} from './places.js?v=drive5';
import {roads as originalRoads} from './roads.js';
import {outbound} from './outbound.js?v=drive5';
import {routePair} from './reroute.js';
import {extra} from './connections.js';
const roads={...originalRoads,...outbound};

// Time, place, pin label, title, category, excerpt, details, optional navigation destination.
const plan = [
  [
    ['05:45','home','서울 출발','개포상록스타힐스','출발','일원동에서 안동으로 출발해요.','안동까지는 휴게소에서 한 번 쉬는 여유를 두세요.'],
    ['06:20','haebang','해방촌오거리','해방촌오거리','경유지','해방촌에 잠시 들렀다가 경부고속도로로 출발해요.','신흥로와 소월로20길이 만나는 오거리예요. 아침 정체에 따라 도착 시각이 달라질 수 있어요. 다음 카드에서 주유소 이름과 진행 방향을 확인하세요.'],
    ['07:45','fuel','여주 주유소','여주휴게소 주유소 · 강릉방향','주유','영동고속도로 강릉방향에서 경유를 넣고 잠시 쉬어요.','해방촌을 거치면 개포에서 약 93km예요. 여주분기점 전에 강릉방향 휴게소로 들어가세요. 12월 30일 조회한 경유 가격은 여주 1,756원/L, 용인 1,764원/L였어요. 10분 정도 쉬고 중부내륙고속도로로 이동해요.'],
    ['10:05','aden','아덴','무릉유원지 아덴','카페','강이 보이는 창가에서 커피 한 잔과 오전 업무.','오전 10시부터 문을 열어요. 해방촌 경유와 주유 시간을 포함한 도착 예상 시각이에요. 오전 업무를 마치고 12시 10분쯤 일직식당으로 이동해요.'],
    ['12:30','iljik','일직식당','일직식당 본점','점심','안동 간고등어구이 정식으로 든든한 첫 끼.','관광단지로 346-29에 있는 본점이에요. 주차 후 대기를 확인하세요. 구이정식은 1인 17,000원, 둘이 34,000원이에요. 조림은 최소 주문 인원을 먼저 물어보세요.'],
    ['12:30','mujumu','무주무손국수','무주무손국수','점심','손국수와 메밀묵밥을 하나씩 나눠 먹어요.','손국수와 메밀묵밥은 각각 9,000원. 저녁 찜닭을 위해 점심은 가볍게 먹고 여유 있게 출발해요.'],
    ['14:00','train','월영열차','월영열차 · 와룡빛터널','체험','옛 철길을 따라 낙동강을 달리고 빛터널을 걸어요.','임청각역에서 왕복 열차표를 구입해요. 성인 열차 3,000원, 터널 입장 5,000원으로 둘이 16,000원이에요. 업무가 길어지면 3시쯤 도착해 현장 운행 시간을 확인하세요. 1월 1일은 휴관이에요.'],
    ['15:45','mammoth','맘모스베이커리','맘모스베이커리 본점','간식','크림치즈빵과 유자파운드를 호텔 간식으로 포장해요.','구시장 공영주차장에서 걸어서 약 7분이에요. 주말 오후에 일찍 마감한 후기가 있어 빵부터 사요. 품절이면 버버리찰떡 낱개 포장도 좋아요. 문화의거리 주차권은 구시장 주차장과 별개예요.','market'],
    ['16:05','achaga','아차가','아차가 젤라또','간식','양반쌀과 안동사과, 한 컵에 두 가지 맛을 나눠요.','맘모스에서 약 40m예요. 후기 기준 두 가지 맛 한 컵 5,000원. 주말 25분 대기 사례가 있으니 줄이 길면 건너뛰어도 돼요. 월요일 정기 휴무, 보통 12~18시 영업이에요.','market'],
    ['17:30','chicken','중앙찜닭','구시장 중앙찜닭','저녁','보통맛 찜닭 한 마리에 당면과 공깃밥까지.','구시장 찜닭골목에 있어요. 둘이 찜닭 중자 32,000원에 공깃밥을 추가해 보세요. 식사 후 주차장으로 돌아가 호텔로 출발해요.','market'],
    ['19:30','hotel','스탠포드 호텔','스탠포드 호텔 안동','체크인','객실에서 포장해 온 간식을 먹으며 쉬어요.','가져온 간식을 꺼내고 객실에서 〈2027 카운트다운 쇼 LIGHT NOW〉를 보며 새해를 맞아요. 방송은 12월 31일 밤 11시부터예요.']
  ],[
    ['11:30','hotel','호텔 출발','스탠포드 호텔 안동','출발','늦잠을 자고 여유롭게 예끼마을로 떠나요.','새해 첫 아침은 호텔에서 느긋하게 보내요. 예끼마을에서는 선성수상길 주차장에 차를 두고 점심과 산책을 함께 즐겨요.'],
    ['12:30','memil','메밀꽃피면','메밀꽃피면 · 미오기비빔밥','점심','산나물을 올린 미오기비빔밥으로 가볍게 먹어요.','단품 미오기비빔밥은 1인 9,000원 선이에요. 예약이 필요한 미오기정식과 구분해서 주문하세요. 신정 영업은 전화로 확인하고 쉬는 날이면 같은 골목 민속식당의 청국장 정식도 좋아요.','park'],
    ['13:30','walk','선성수상길','예끼마을 · 선성수상길','산책','안동호 물 위를 걸어 옛 학교 터에서 사진을 남겨요.','선성수상길은 편도 약 1km예요. 풍금이 있는 중간 지점에서 돌아와도 좋아요. 날씨에 따라 통제되면 예끼마을 벽화 골목만 산책해요.','park'],
    ['14:40','dosan','도산서원','도산서원','관광','강을 바라보며 고즈넉한 서원 마당을 거닐어요.','겨울철 입장 마감은 오후 4시 30분이에요. 서원 관람 후 35번 국도로 안동 시내에 돌아가요. 여유가 있으면 가송리 쪽 드라이브도 좋아요.'],
    ['17:30','galbi','안동본가갈비','안동본가갈비','저녁','생갈비부터 굽고 마늘양념갈비를 맛봐요.','중앙문화의거리 공영주차장에 차를 두고 음식의길을 따라 약 2분 걸어요. 한우 생갈비 1인분과 한우 마늘양념갈비 2인분은 96,000원. 신정 영업은 미리 확인하세요.','center'],
    ['19:40','bridge','월영교','월영교 야경','야경','다리 위를 걷고 밤 8시 미디어아트를 감상해요.','겨울 금~일요일은 20시부터 약 25분간 상영하는 정기 일정이에요. 날씨와 현장 공지를 확인하고 추우면 짧게 산책해요.'],
    ['21:10','hotel','호텔 복귀','스탠포드 호텔 안동','휴식','호텔에서 따뜻하게 하루를 마무리해요.','한지 체험을 할 예정이라면 전화로 예약 여부를 확인해 두세요.']
  ],[
    ['10:30','hotel','호텔 출발','스탠포드 호텔 안동','체크아웃','짐을 챙겨 체크아웃하고 풍산읍으로 가요.','퇴실 전에 짐과 충전기를 한 번 더 확인해요. 체험이 어려우면 호텔 근처 호민지에서 잠깐 산책해도 좋아요.'],
    ['11:00','hanji','안동한지','안동한지 · 한지 뜨기','체험','닥나무로 둘이 직접 한지를 한 장씩 떠 봐요.','토요일 체험은 오전 9시~낮 12시. 약 30분, 1인 5,000원이에요. 사전 예약과 전화 확인이 필요해요. 신청 후 공식 일정표에서 이름 옆의 ‘대’는 예약대기, ‘완’은 예약완료를 뜻해요.'],
    ['12:00','byeong','병산손국수','병산손국수','점심','안동국수 두 그릇에 따뜻한 배추전 한 장.','풍천면 효부골길에 있는 가게예요. 국수 2인분과 배추전 한 장은 약 23,000원이에요. 점심 대기나 재료 소진에 유의하세요.'],
    ['13:00','hahoe','하회마을','안동 하회마을','관광','제1주차장에 주차하고 셔틀로 마을에 들어가요.','입구에서 표를 끊고 셔틀을 탄 후 돌담 골목을 따라 마을 가운데로 걸어요. 삼신당을 찾아가면 소원지를 쓸 수 있어요.'],
    ['13:30','wish','삼신당','삼신당 · 새해 소원지','체험','느티나무 앞에서 새해 소원을 한 장씩 적어요.','비치된 쪽지에 올해 함께 이루고 싶은 소원을 적어 울타리에 걸어보세요. 만송정 솔숲과 낙동강 강변길을 걷고 셔틀로 주차장에 돌아가요.','hahoe'],
    ['15:00','home','서울로','개포상록스타힐스','귀가','일원동으로 돌아가요.','표시된 시각은 귀가 출발 시각이에요. 휴게소에서 한 번 쉬면 약 3시간 30분~4시간 30분을 예상해요. 연휴 교통에 따라 달라질 수 있어요.']
  ]
];
export const tel = {iljik:'054-859-6012',achaga:'054-854-7430',folk:'054-856-0102',ricecake:'054-843-0106',aden:'054-852-7441',train:'054-850-4640',mammoth:'054-857-6000',hotel:'054-288-5300',memil:'054-843-1253',galbi:'054-859-8000',hanji:'054-858-7007',byeong:'054-858-3933'};
// OpenStreetMap / OSRM foot routes. Hahoe shuttle is an estimated road approach to the mapped stop.
const links={"mammoth-chicken":{"meters":310.5,"points":[[36.564685,128.730929],[36.564841,128.731029],[36.56497,128.730244],[36.564993,128.730097],[36.565011,128.729988],[36.565185,128.72922],[36.565476,128.728097],[36.565529,128.727896]]},"memil-walk":{"meters":342,"points":[[36.697427,128.811179],[36.697413,128.811419],[36.697921,128.811437],[36.697914,128.811768],[36.697908,128.812113],[36.697899,128.812448],[36.698188,128.812467],[36.698259,128.812472],[36.698787,128.812489],[36.699463,128.812511]]},"market-mammoth":{"meters":499.5,"points":[[36.565069,128.726482],[36.565132,128.726512],[36.565379,128.726685],[36.565008,128.72786],[36.565476,128.728097],[36.565185,128.72922],[36.565011,128.729988],[36.564993,128.730097],[36.56497,128.730244],[36.564841,128.731029],[36.564685,128.730929]]},"park-memil":{"meters":309,"points":[[36.698161,128.813679],[36.698183,128.813469],[36.698182,128.813445],[36.69819,128.813177],[36.698199,128.812857],[36.698188,128.812467],[36.697899,128.812448],[36.697908,128.812113],[36.697914,128.811768],[36.697921,128.811437],[36.697413,128.811419],[36.697427,128.811179]]},"chicken-market":{"meters":203.1,"points":[[36.565529,128.727896],[36.565772,128.726965],[36.56572,128.726878],[36.565434,128.726481],[36.565379,128.726685],[36.565132,128.726512],[36.565069,128.726482]]},"walk-park":{"meters":249.1,"points":[[36.699463,128.812511],[36.698787,128.812489],[36.698795,128.812872],[36.698473,128.812865],[36.698199,128.812857],[36.69819,128.813177],[36.698182,128.813445],[36.698183,128.813469],[36.698161,128.813679]]},"hahoe-bus":{"meters":1749.5,"points":[[36.55086,128.529402],[36.551197,128.529891],[36.551148,128.529959],[36.551103,128.530092],[36.550869,128.529991],[36.550695,128.529784],[36.550383,128.529303],[36.55016,128.52894],[36.549973,128.528735],[36.549799,128.52873],[36.549616,128.528751],[36.549469,128.528752],[36.549272,128.52868],[36.549077,128.528504],[36.548765,128.528208],[36.548587,128.528023],[36.548517,128.5279],[36.548458,128.527826],[36.548397,128.527707],[36.548281,128.527485],[36.548182,128.527311],[36.548081,128.527187],[36.547951,128.52711],[36.547677,128.527053],[36.547263,128.527011],[36.547048,128.527022],[36.546885,128.527055],[36.546566,128.527111],[36.545707,128.527319],[36.545176,128.527435],[36.544974,128.52746],[36.544727,128.527553],[36.544592,128.527528],[36.544515,128.527478],[36.544216,128.527198],[36.543892,128.527061],[36.543618,128.52693],[36.543436,128.526829],[36.543204,128.526634],[36.543058,128.526435],[36.542915,128.526048],[36.542678,128.525316],[36.542543,128.525092],[36.541961,128.524439],[36.540894,128.523295],[36.540646,128.523021],[36.540503,128.522834],[36.540258,128.522482],[36.540164,128.522209],[36.540135,128.521954],[36.540227,128.520822]]},"bus-wish":{"meters":411.6,"points":[[36.540246,128.520772],[36.540231,128.520769],[36.54011,128.520756],[36.539936,128.520733],[36.539798,128.520672],[36.53959,128.520285],[36.539497,128.520147],[36.539338,128.519797],[36.539273,128.519654],[36.539245,128.519593],[36.539012,128.519149],[36.538875,128.518971],[36.538849,128.518853],[36.538857,128.518788],[36.538862,128.518747],[36.538885,128.518626],[36.538931,128.518419],[36.538985,128.51815],[36.538929,128.517988],[36.538899,128.517807],[36.538898,128.517681],[36.539298,128.517629],[36.53931,128.517489]]}};

const options=[
 ['iljik','일직식당 본점','관광단지로 346-29',36.5707739,128.7791499,'fish'],
 ['achaga','아차가','문화광장길 40-5 1층',36.5649042,128.7312726,'gelato'],
 ['ricecake','버버리찰떡','제비원로 128',36.5638698,128.7211819,'mammoth','간식','호텔에서 둘이 먹을 만큼 낱개로 포장해요.','후기에서 낱개 한 개당 1,400원에 구입했어요. 당일 먹을 양만 골라보세요.'],
 ['folk','민속식당','도산면 선성4길 12-1',36.6974724,128.8116502,'byeong','점심','예끼마을의 청국장 정식으로 따뜻한 한 끼.','신정 영업은 방문 전에 전화로 확인하세요.','park'],
 ['ssam','구이랑쌈밥','정하동 315-7',36.548293,128.7351061,'galbi','점심','낙동강 남쪽 정하동에서 쌈밥과 구이.','하회마을에서는 시내로 돌아와야 해요. 둘이 주문 가능한 구성과 양을 물어보세요.'],
 ['obok','오복갈비','정하동 315-2',36.5488153,128.7354068,'galbi','저녁','생갈비와 마늘양념갈비를 나눠 먹어요.','정하동에 있는 갈비집이에요. 연휴 영업과 주문 단위를 확인하세요.'],
 ['riverside','강변찜닭','운흥동 277-19',36.5615476,128.7269447,'chicken','저녁','시장 밖에서 한적하게 먹고 싶을 때 좋은 찜닭집.','후기에는 천리고가교 아래에 주차했다는 팁이 있어요. 현장 주차 표지부터 확인하세요.'],
 ['mandu','짱만두 웅부점','서동문로 188-1',36.5658294,128.7325736,'byeong','간식','따뜻할 때 먹을 만두를 조금만 포장해요.','문화의거리와 묶어 둘러보기 좋아요.'],
 ['yeonmi','연미사','제비원로 672',36.6064653,128.7061375,'dosan','관광','제비원 석불과 사찰을 조용히 둘러봐요.','이천동 마애여래입상을 함께 볼 수 있어요.'],
 ['buyong','화천서원 · 부용대','풍천면 광덕솔밭길 72',36.54504,128.51825,'dosan','관광','화천서원 앞 주차장에서 부용대 전망대까지 걸어요.','하회마을 강 건너편이라 차로 돌아가요. 전망대는 약 10분 오르막으로, 눈길이면 생략하세요.']
];
const models={mannam:'fuel',yangpyeong:'fuel'};
export const fuelStops=['fuel','mannam','yangpyeong'];
Object.assign(tel,{fuel:'031-881-6132',mannam:'02-573-7430',yangpyeong:'031-8027-2175'});
for(const [id,name,addr,lat,lng,model] of options){
 places[id]={id,name,addr:'경북 안동시 '+addr,lat,lng};models[id]=model;
}
export const refs={
 fuel:['여주 경유 가격 확인','https://www.oilnow.co.kr/gas-station/A0004060'],
 mannam:['서울만남의광장 경유 가격 확인','https://www.oilnow.co.kr/gas-station/A0011826'],
 yangpyeong:['양평 원주방향 주유소 안내','https://www.2ydway.co.kr/pages/restarea-gas'],
 iljik:['일직식당 방문자 후기','https://m.place.naver.com/restaurant/15355074/review/visitor'],
 achaga:['아차가 맛과 대기 후기','https://m.blog.naver.com/vipvip1007/224443089666'],
 trip:['안동 맛집과 여행 후기','https://m.blog.naver.com/jh99716/224516231563']
};
export const catalog=Object.create(null);
const dates0=['2026-12-31','2027-01-01','2027-01-02'];
const origin=[];
const add=([time,id,label,title,kind,desc,info,target=id],d)=>{
 const key=catalog[id]?id+'-'+d+'-'+time:id;
 const transit=id==='home'||id==='haebang'||fuelStops.includes(id);
 catalog[key]={key,id,label,title,defaultTime:time,kind,desc,info,target,place:places[id],nav:places[target],model:models[id]||id,transit};
 if(d>=0&&id!=='mujumu')origin.push({date:dates0[d],time,key,mode:'auto',note:''})
};
plan.forEach((rows,d)=>rows.forEach(r=>add(r,d)));
add(['06:45','mannam','서울만남의광장','서울만남의광장 주유소 · 부산방향','주유','경부고속도로 부산방향에서 일찍 주유해요.','해방촌을 거치면 개포에서 약 28km예요. 12월 30일 경유 가격이 조회처에 따라 1,605원과 1,788원으로 달랐어요. 출발 전에 여주 가격과 비교하세요.'],-1);
add(['07:45','yangpyeong','양평 주유소','양평휴게소 주유소 · 원주방향','주유','광주원주고속도로를 탈 때 들르는 주유소예요.','해방촌을 거치면 개포에서 약 95km예요. 광주원주고속도로 원주방향으로 안내받을 때 골라요. 영동고속도로 여주휴게소와는 다른 경로예요.'],-1);
for(const [id,name,addr,lat,lng,model,kind,desc,info,target] of options){
 if(!catalog[id])add(['12:00',id,name,name,kind,desc,info,target],-1)
}
export const fresh=()=>origin.map(o=>({...o}));
export const days=[],dates=[],isoDates=[];
export const rows=[];
const storageKey='andong:plan:2';
const dateString=d=>d.toISOString().slice(0,10);
export const dateLabel=s=>s.slice(5).replace('-','.')+' '+('일월화수목금토'[new Date(s+'T00:00:00Z').getUTCDay()]);
export const escape=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export function describe(row){
 if(row.key==='custom'){
  const p={...row.pin,id:'custom'};
  return {key:'custom',id:'custom',title:p.name,label:p.name.slice(0,11),kind:'방문',model:'custom',place:p,nav:p,target:'custom',desc:row.note||'직접 고른 장소에 들러요.',info:row.note||p.addr}
 }
 return catalog[row.key];
}
export function clean(input){
 if(!Array.isArray(input)||!input.length||input.length>120)throw Error('일정을 1개 이상, 120개 이내로 구성해 주세요.');
 const out=input.map(r=>{
  const {date,time,key,mode,note}=r;
  if(typeof date!=='string'||!/^\d{4}-\d\d-\d\d$/.test(date)||!Number.isFinite(Date.parse(date))||dateString(new Date(date))!==date||
    typeof time!=='string'||!/^([01]\d|2[0-3]):[0-5]\d$/.test(time)||typeof key!=='string'||(!catalog[key]&&key!=='custom')||
    !['auto','walk','car'].includes(mode)||typeof note!=='string'||note.length>240)throw Error('날짜, 시각, 장소를 확인해 주세요.');
  const result={date,time,key,mode,note};
  if(key==='custom'){
    const p=r.pin;
    if(!p||typeof p.name!=='string'||!p.name.trim()||p.name.length>60||typeof p.addr!=='string'||p.addr.length>140||
      !Number.isFinite(p.lat)||!Number.isFinite(p.lng)||p.lat<32.7||p.lat>39||p.lng<124||p.lng>132)throw Error('국내 지도에서 장소를 지정해 주세요.');
    result.pin={name:p.name.trim(),addr:p.addr.trim()||p.lat.toFixed(5)+', '+p.lng.toFixed(5),lat:p.lat,lng:p.lng}
  }
  return result;
 });
 return out.sort(order);
}
export const order=(a,b)=>(a.date+a.time).localeCompare(b.date+b.time);
function serialize(list){
 const s=JSON.stringify(list.map(r=>[r.date,r.time,r.key,r.mode,r.note,...(r.pin?[r.pin]:[])]));
 return btoa(Array.from(new TextEncoder().encode(s),v=>String.fromCharCode(v)).join('')).replaceAll('+','-').replaceAll('/','_').replace(/=+$/,'')
}
export const isDefault=()=>JSON.stringify(rows)===JSON.stringify(origin);
export const snapshot=()=>serialize(rows);
export function decode(s){
 if(s.length>600000)throw Error('공유 일정이 너무 길어요.');
 const raw=new TextDecoder().decode(Uint8Array.from(atob(s.replaceAll('-','+').replaceAll('_','/')),c=>c.charCodeAt(0)));
 return clean(JSON.parse(raw).map(([date,time,key,mode,note,pin])=>({date,time,key,mode,note,pin})))
}
export function localPlan(){
 try{const s=localStorage.getItem(storageKey);if(s)return decode(s)}catch{}
 return fresh()
}
export function persist(){
 try{if(isDefault())localStorage.removeItem(storageKey);else localStorage.setItem(storageKey,snapshot());return true}catch{return false}
}
const centerWalk=[[36.564709,128.731873],[36.564677,128.732074],[36.564048,128.731892],[36.563766,128.731810]];
const known={...links,...extra,
 'center-galbi':{meters:122.2,points:centerWalk},
 'galbi-center':{meters:122.2,points:[...centerWalk].reverse()}
};
function leg(from,to,kind,signal){
 const key=from.id+'-'+to.id;
 const ready=known[key];
 if(kind==='car'&&roads[key])return {kind,points:roads[key].points,meters:roads[key].km*1000,minutes:roads[key].min};
 if(ready&&((kind==='car')===['aden-iljik','iljik-train'].includes(key)))return {kind,...ready};
 const rev=known[to.id+'-'+from.id];
 if(kind==='walk'&&rev&&['market','park'].some(id=>from.id===id||to.id===id))return {...rev,kind,points:[...rev.points].reverse()};
 return routePair(from,to,kind,{signal}).then(r=>({...r,kind}))
}
function connect(a,b,signal){
 if(!a)return [];
 const move=(x,y,k)=>leg(x,y,k,signal);
 if(b.mode==='auto'&&a.id==='hahoe'&&b.id==='wish')return [{...links['hahoe-bus'],kind:'bus'},{...links['bus-wish'],kind:'walk'}];
 const common=a.target===b.target&&b.target!=='custom';
 const back=(key,kind)=>({...links[key],points:[...links[key].points].reverse(),kind});
 const leaveVillage=()=>[back('bus-wish','walk'),back('hahoe-bus','bus')];
 if(a.id==='wish'&&b.id==='hahoe'&&b.mode==='auto')return leaveVillage();
 if(b.mode==='walk'||(common&&b.mode==='auto'))return [move(a.place,b.place,'walk')];
 const seq=a.id==='wish'&&b.id!=='wish'?leaveVillage():[];
 if(a.id!==a.target&&a.id!=='wish')seq.push(move(a.place,a.nav,'walk'));
 if(!common)seq.push(move(a.nav,b.nav,'car'));
 if(b.id!==b.target&&b.id!=='wish')seq.push(move(b.nav,b.place,'walk'));
 if(b.id==='wish')seq.push({...links['hahoe-bus'],kind:'bus'},{...links['bus-wish'],kind:'walk'});
 return seq.length?seq:[move(a.place,b.place,'walk')]
}
// Keep the current map intact until a shared save succeeds or a refresh is accepted.
export async function prepare(list,signal,update=()=>{}){
 const sorted=clean(list),keys=[...new Set(sorted.map(r=>r.date))];
 const groups=keys.map(k=>sorted.filter(r=>r.date===k).map(row=>({...describe(row),...row})));
 const requests=[];
 for(const group of groups)group.forEach((s,i)=>{
  const a=group[i-1];
  // On foot the car stays where it was parked, including for a custom waypoint.
  if(a?.nav.parking&&s.mode==='walk'){
    s.target=a.target;s.nav=a.nav
  }
  const legs=connect(a,s,signal);
  requests.push(Promise.all(legs).then(parts=>{
   s.motion=parts;s.estimated=parts.some(l=>l.estimated);
   const ride=parts.find(l=>l.kind==='car');
   s.road=ride?{points:ride.points,km:Math.round(ride.meters/100)/10,min:ride.minutes}:null;
   s.walk=null;s.extraWalk=0;
   const walk=parts.filter(l=>l.kind==='walk').reduce((v,l)=>v+l.meters,0);
   if(ride)s.extraWalk=Math.round(walk);
   if(!ride&&i)s.walk=(parts.some(l=>l.kind==='bus')?'셔틀 + ':'')+'도보 '+Math.round(walk)+' m · 약 '+Math.max(1,Math.ceil(walk/70))+'분';
   if(a?.id==='home'&&s.id==='aden'||a?.id==='wish'&&s.id==='home')s.long=true;
   if(s.note)s.desc=s.note;

   update();
  }))
 });
 await Promise.all(requests);
 if(signal?.aborted)throw new DOMException('Cancelled','AbortError');
 return ()=>{
  rows.splice(0,rows.length,...sorted);isoDates.splice(0,isoDates.length,...keys);dates.splice(0,dates.length,...keys.map(dateLabel));days.splice(0,days.length,...groups);
 }
}
export async function build(...args){
 const apply=await prepare(...args);apply()
}
