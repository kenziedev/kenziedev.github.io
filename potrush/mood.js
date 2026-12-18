'use strict';
// Transient reactions take only a public event and a seat. No bids or RNG are read.
const Mood=(()=>{
  const remarks={
    thinking:['잠깐, 계산 중…','흠… 몇 장이지?','경우의 수가…'],
    nervous:['설마…','제발, 제발…','잠깐만!'],
    rainbow:['내가 먼저!','무지개 출동!','한발 앞서지!'],
    safe:['휴, 살았다!','아슬아슬했네!','세이프!'],
    laugh:['이걸 먹네!','잘 먹었다냥!','앗, 네 차례다!'],
    hit:['이걸 내가?!','아, 한 끗인데!','너무 많잖아!'],
    lead:['왕관은 내 거!','따라와 봐!','이대로 가자!'],
    lost:['내 왕관!','다시 뺏어 올 거야!','두고 봐!']
  };
  const signature=[null,
    {lead:'역시 나다냥!',hit:'이게 뭐냥!',laugh:'맛있게 먹어냥!'},
    {nervous:'무서워…',safe:'휴, 안 걸렸다!',hit:'으아아악!'},
    {rainbow:'내가 먼저, 개굴!',safe:'살았다, 개굴!',laugh:'개굴개굴!'},
    {thinking:'계산 중…',hit:'계산이 틀렸어!',safe:'계산대로야!'},
    {lost:'내 1위 돌려줘!',hit:'승부는 이제부터!',lead:'이번엔 안 뺏겨!'}
  ];
  // Left eye, right eye, row, width, height, face colour on each 16px sprite.
  const faces=[null,[2,11,7,2,2,'#f4b860'],[3,8,5,2,2,'#fbfbff'],
    [4,10,3,1,1,'#7bd389'],[4,9,4,1,1,'#ff6b81'],[3,11,5,2,1,'#6a5a7a']];
  const ink='#151528',ice='#9af8ff',gold='#ffdd58';
  const times={};
  let current=null;

  function expression(seat,cue){
    const [left,right,y,w,h,skin]=faces[seat];
    const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
    svg.setAttribute('viewBox','0 0 16 16');
    svg.setAttribute('aria-hidden','true');
    svg.setAttribute('class','mood-art');
    svg.setAttribute('shape-rendering','crispEdges');
    const rect=(x,y,w,h,color=ink)=>'<rect x="'+x+'" y="'+y+'" width="'+w+'" height="'+h+'" fill="'+color+'"/>';
    const pixel=(x,y,color)=>rect(x,y,1,1,color);
    const spark=(x,y,color)=>rect(x-1,y,3,1,color)+rect(x,y-1,1,3,color)+pixel(x,y,'#fff');
    let art='';
    if(cue==='rainbow'){
      art=rect(left-2,y-1,right-left+5,1)+rect(left-1,y+1,right-left+3,1);
      for(const x of [left,right]){
        art+=rect(x-2,y-1,5,3)+rect(x-1,y+2,3,1)+pixel(x-1,y,ice)+pixel(x-2,y+1,'#84a7ff')+pixel(x+1,y,'#fa82c6');
      }
      art+=spark(14,seat===3?7:2,gold);
    }else if(cue==='thinking'){
      for(const x of [left,right]){
        art+=rect(x-2,y-2,5,5)+rect(x-1,y-1,3,3,ice)+rect(x,y,2,2,'#2f527e')+pixel(x-1,y-1,'white');
      }
      art+=rect(left+2,y-1,right-left-4,1)+spark(14,2,gold);
    }else if(cue==='nervous'){
      art+=rect(13,1,2,5,ink)+rect(12,3,4,4,ink)+rect(13,2,2,4,'#46bfff')+pixel(13,4,'white');
    }else{
      for(const x of [left,right]){
        art+=rect(x,y,w,h,skin);
        if(cue==='hit'){
          art+=pixel(x-1,y-1)+pixel(x+1,y+1)+pixel(x,y)+pixel(x+1,y-1)+pixel(x-1,y+1);
        }else if(cue==='lost'){
          const d=x===left?1:-1;
          art+=pixel(x-d,y-1)+pixel(x,y)+pixel(x+d,y+1)+pixel(x,y+1);
        }else if(cue==='lead'&&x===left){
          art+=rect(x,y,w,2)+pixel(x,y,'#fff');
        }else{
          art+=pixel(x-1,y+1)+pixel(x,y)+pixel(x+1,y+1);
        }
      }
      if(cue==='hit')art+=spark(8,1,gold);
      if(cue==='lost'){
        for(const [x,y] of [[11,1],[12,2],[15,1],[14,2],[11,5],[12,4],[15,5],[14,4]]){
          art+=pixel(x,y,'#ff454a');
        }
        art+=pixel(13,3,'#fffed8');
      }
      if(cue==='laugh'){
        const m=seat===3?8:y+2;
        art+=rect(6,m,4,3)+rect(7,m+2,2,1,'#ff8391')+rect(6,m,4,1,'#fff6de');
      }
      if(cue==='lead')art+=spark(13,2,gold);
      if(cue==='safe')art+=spark(14,8,ice);
    }
    svg.innerHTML=art;
    return svg;
  }

  function clear(){
    if(!current)return;
    const {timer,art,bubble,portrait,resize}=current;
    current=null;
    clearTimeout(timer);
    window.removeEventListener('resize',place);
    window.removeEventListener('scroll',place,true);
    resize?.disconnect();
    portrait.removeAttribute('data-mood');
    art.remove();
    bubble.remove();
  }
  function place(){
    if(!current)return;
    const {bot,portrait,bubble}=current;
    if(!portrait.isConnected){clear();return}
    const box=bot.getBoundingClientRect(),face=portrait.getBoundingClientRect();
    const width=bubble.offsetWidth,height=bubble.offsetHeight;
    const center=face.left+face.width/2;
    const x=Math.max(7,Math.min(center-width/2,window.innerWidth-width-7));
    const below=box.bottom+7;
    const room=document.getElementById('pots')?.getBoundingClientRect().top??window.innerHeight;
    const top=document.querySelector('header')?.getBoundingClientRect().bottom??0;
    const above=room-below<height&&box.top-top>height+18;
    const y=above?box.top-height-7:below;
    bubble.classList.toggle('mood-up',above);
    bubble.style.left=Math.round(x)+'px';
    bubble.style.top=Math.round(y)+'px';
    bubble.style.setProperty('--tip',Math.round(Math.max(12,Math.min(width-12,center-x)))+'px');
  }
  function show(seat,cue,speed=1){
    if(onlineHuman(seat))return;
    clear();
    const bot=document.getElementById('seat'+seat);
    const portrait=bot?.querySelector('.portrait');
    if(!faces[seat]||!portrait||!remarks[cue]||document.hidden||document.querySelector('dialog[open]'))return;
    const key=seat+'-'+cue;
    const index=times[key]||0;
    times[key]=index+1;
    const lines=remarks[cue],specific=signature[seat][cue];
    const bubble=document.createElement('span');
    bubble.className='mood-line';
    bubble.dataset.tone=cue;
    bubble.setAttribute('aria-hidden','true');
    bubble.textContent=specific&&index%3===0?specific:lines[index%lines.length];
    const art=expression(seat,cue);
    portrait.setAttribute('data-mood',cue);
    portrait.append(art);
    document.body.append(bubble);
    const resize=typeof ResizeObserver==='function'?new ResizeObserver(place):null;
    current={bot,portrait,bubble,art,resize,timer:setTimeout(clear,Math.max(500,1640/speed))};
    place();
    resize?.observe(portrait);
    resize?.observe(bubble);
    window.addEventListener('resize',place);
    window.addEventListener('scroll',place,true);
  }
  return {show,clear};
})();
