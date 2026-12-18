'use strict';
const Album=(()=>{
  const key='pot-rush.album.v1', seen=new WeakSet();
  const avatars=['판다','솜토끼','홍여우','부엉이','펭귄'];
  const backs=['바다','장미','숲','노을','별빛'];
  const shelves={avatar:avatars,back:backs};
  // Progress is based on completed games only. The save contains no cards or hidden choices.
  const goals=[
    ['첫 발걸음','한 판 끝까지 플레이','games',1,'avatar',2],
    ['첫 왕관','첫 우승 달성','wins',1,'avatar',3],
    ['단골손님','세 판 끝까지 플레이','games',3,'avatar',4],
    ['가벼운 손','한 라운드에서 0장 획득','clean',1,'back',2],
    ['무지개 너머','한 판에 레인보우로 두 번 무사 통과','safe',2,'back',3],
    ['별을 따다','두 번 우승','wins',2,'back',4]
  ];
  const unlocked=(type,i)=>i<2||goals.some(([,,stat,need,k,n])=>type===k&&i===n&&save[stat]>=need);
  const itemName=(type,i)=>shelves[type][i]+(type==='back'?' 덱':'');
  const integer=(n,max=1e9)=>Number.isInteger(n)&&n>=0&&n<=max;
  function parse(data){
    const s={games:0,wins:0,streak:0,best:0,low:null,clean:0,safe:0,avatar:0,back:0,recent:[]};
    if(!data||typeof data!=='object')return s;
    for(const k of Object.keys(s))if(k!=='recent'&&integer(data[k]))s[k]=data[k];
    if(Array.isArray(data.recent)){
      s.recent=data.recent.filter(r=>r&&integer(r.n,6)&&r.n>=4&&integer(r.level,2)&&
        integer(r.rank,r.n)&&r.rank>0&&integer(r.total,48)).slice(0,6);
    }
    return s;
  }
  let save=parse(), persistent=true;
  function load(){
    if(!persistent)return;
    try{
      save=parse(JSON.parse(localStorage.getItem(key)));
      for(const k of Object.keys(shelves))if(!unlocked(k,save[k]))save[k]=0;
    }catch(e){
      // A malformed save can be replaced. A blocked storage API needs an in-memory fallback.
      if(!(e instanceof SyntaxError))persistent=false;
    }
  }
  function store(){
    try{localStorage.setItem(key,JSON.stringify(save))}
    catch{persistent=false}
  }
  load();
  function record(g){
    if(g.phase!=='end'||seen.has(g))return [];
    seen.add(g);load();
    const previous=goals.map(([,,stat,need])=>save[stat]>=need);
    const me=g.players[0],rank=Rush.rank(g,0),won=rank===1;
    const tied=g.players.slice(1).some(p=>Rush.rank(g,p.seat)===rank);
    const duel=g.duel?.draws.some(d=>d.seat===0)??false;
    const escaped=g.history.flatMap(h=>h.events).filter(e=>e.seat===0&&e.chip===3&&!e.penalty).length;
    save.games++;
    if(won)save.wins++;
    save.streak=won?save.streak+1:0;
    save.best=Math.max(save.best,save.streak);
    save.low=save.low===null?me.total:Math.min(save.low,me.total);
    if(me.caught.includes(0))save.clean=1;
    save.safe=Math.max(save.safe,escaped);
    save.recent.unshift({rank,tied,duel,n:g.n,level:g.level,total:me.total});
    save.recent.length=Math.min(save.recent.length,6);
    store();
    return goals.filter(([,,stat,need],i)=>!previous[i]&&save[stat]>=need).map(([,,,,type,i])=>itemName(type,i));
  }

  // Original 16px portraits. Each line contains the left half of the sprite.
  const palette={'#':'#101828',w:'#fff9e8',p:'#ff9aa5',o:'#ff9838',r:'#d96132',
    a:'#ac8bff',v:'#62478e',b:'#33457c',s:'#bbcfe5',y:'#ffe370'};
  const svg=(w,h,content)=>'data:image/svg+xml,'+encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 '+w+' '+h+'" shape-rendering="crispEdges">'+content+'</svg>');
  function face(half){
    const paths={};
    half.forEach((pixels,y)=>{
      const row=pixels+[...pixels].reverse().join('');
      for(let x=0;x<16;x++){
        const c=row[x];
        if(c!=='.')paths[c]=(paths[c]||'')+'M'+x+' '+y+'h1v1h-1z';
      }
    });
    return svg(16,16,Object.entries(paths).map(([c,d])=>'<path fill="'+palette[c]+'" d="'+d+'"/>').join(''));
  }
  const portraits=[null,
    face(['..###...','.#www#..','.#wpw#..','.#wpw#..','.#wpw#..','.#www###','.#wwwwww',
      '#wwwwwww','#www##ww','#www##ww','#wppwwwp','#wwwwww#','.#swww#w','..#sswww','...#####']),
    face(['........','.##.....','.#o#....','.#wo#...','.#wwo###','.#rooooo','#ooooooo',
      '#ooo##oo','#www##oo','#wwwwwoo','.#wwww##','.#swwww#','..#swwww','...#ssww','....####']),
    face(['........','.#......','.#v#....','.#vv####','.#aaaaaa','.#awwwwa','#awwwwww',
      '#aw##www','#aw##www','#vwwwwwy','#vvwwwyy','.#vvvvvy','.#vaawwa','..#vvvaa','...#####']),
    face(['........','....####','...#bbbb','..#bbssb','.#bbbbbb','.#bbwwwb','#bbwwwww',
      '#bww##ww','#bww##ww','#bppwwyy','#bwwwyyy','.#bwwwwo','.#swwwww','..#sswww','...#####'])
  ];
  const faces=i=>'<img class="avatar" draggable="false" alt="" src="'+(portraits[i]||asset('assets/avatars/panda-face.png'))+'">';
  // Tile patterns and emblems remain legible even in the small opponent racks.
  function deck(color,mid,bright,pattern){
    const squares=pattern.map((row,y)=>[...row].map((p,x)=>p==='.'?'':'M'+(x+9)+' '+(y+15)+'h1v1h-1z').join('')).join('');
    return svg(28,40,'<rect width="28" height="40" rx="2" fill="#081623"/>'+
      '<rect x="1" y="1" width="26" height="38" rx="1" fill="'+bright+'"/>'+
      '<rect x="2" y="2" width="24" height="36" fill="'+color+'"/>'+
      '<pattern id="tiles" width="4" height="4" patternUnits="userSpaceOnUse"><path fill="'+mid+'" d="M0 0h2v2H0zM2 2h2v2H2z"/></pattern>'+
      '<rect x="4" y="4" width="20" height="32" fill="url(#tiles)"/>'+
      '<path fill="'+color+'" d="M12 9h4v2h2v2h2v2h2v3h2v4h-2v3h-2v2h-2v2h-2v2h-4v-2h-2v-2H8v-2H6v-3H4v-4h2v-3h2v-2h2v-2h2z"/>'+
      '<path fill="'+bright+'" d="M4 4h3v3H4zM21 4h3v3h-3zM4 33h3v3H4zM21 33h3v3h-3z'+squares+'"/>');
  }
  const patterns=[null,null,
    deck('#074845','#0d8e72','#a3ffd1',['....##....','...####...','..######..','...####...','..######..','.########.','..######..','##########','....##....','....##....']),
    deck('#803149','#ed6256','#ffeb89',['....##....','.#......#.','...####...','..######..','#.######.#','#.######.#','..######..','...####...','.#......#.','....##....']),
    deck('#201b56','#6542a3','#ffe597',['....##....','....##....','...####...','..######..','##########','##########','..######..','...####...','....##....','....##....'])
  ];
  const backsides=i=>i<2?Art.card({col:1,row:3-i},'back'):
    '<span class="card back" aria-hidden="true" style="background-image:url(&quot;'+patterns[i]+'&quot;);background-size:100% 100%"></span>';
  const picture=(k,i)=>k==='avatar'?faces(i):backsides(i);

  function stats(){
    const {games,wins,streak,best,low,recent}=save;
    const rows=recent.map(r=>'<div class="al-history"><b class="'+(r.rank===1?'al-won':'')+'">'+
      (r.tied?'공동 ':'')+r.rank+'위</b><span>'+r.n+'인 · '+levels[r.level]+'</span><span>'+(r.duel?'연장':'')+'</span><b>'+r.total+'장</b></div>').join('');
    return '<div class="al-banner">'+faces(save.avatar)+'<div><b>'+games+'전 '+wins+'승</b><span>승률 '+(games?Math.round(wins/games*100)+'%':'–')+'</span></div>'+backsides(save.back)+'</div>'+
      '<div class="al-numbers">'+[['현재 연승',streak],['최고 연승',best],['최저 합계',low===null?'–':low+'장']].map(([label,n])=>'<div>'+label+'<b>'+n+'</b></div>').join('')+'</div>'+
      '<h3>최근 경기</h3>'+(rows||'<div class="al-empty">첫 경기를 마치면 홍여우를 만날 수 있어요.</div>')+
      '<p class="al-note">공동 우승도 1승으로 기록해요.</p>';
  }
  function achievements(){
    return goals.map(([title,task,stat,need,k,i])=>{
      const done=save[stat]>=need;
      return '<div class="al-goal'+(done?' al-done':'')+'"><div>'+picture(k,i)+'</div><div><b>'+title+'</b><span>'+task+'</span></div>'+
        '<div><b>'+(done?icon('tick')+' 달성':save[stat]+' / '+need)+'</b><span>'+itemName(k,i)+'</span></div></div>';
    }).join('');
  }
  function collection(){
    return Object.entries(shelves).map(([k,list])=>'<h3>'+(k==='avatar'?'내 캐릭터':'카드 뒷면')+'</h3><div class="al-shelf">'+
      list.map((name,i)=>{
        const locked=!unlocked(k,i),selected=i===save[k];
        return '<button class="al-tile'+(locked?' al-locked':'')+'" data-kind="'+k+'" data-idx="'+i+
          '" aria-pressed="'+selected+'" aria-label="'+name+(locked?' 해금 조건 보기':' 선택')+'">'+picture(k,i)+'<b>'+name+'</b>'+
          '<span>'+(locked?'잠김':selected?'사용 중':'선택')+'</span></button>';
      }).join('')+'</div>').join('')+
      '<div id="al-hint" role="status">잠긴 수집품을 누르면 획득 조건이 보여요.</div>';
  }
  function open(page=0){
    load();
    const count=goals.filter(([,,stat,need])=>save[stat]>=need).length;
    const tabs=['전적','업적 '+count+'/6','수집품 '+(count+4)+'/10'];
    openModal('album','전적과 수집품','<div class="options al-tabs">'+tabs.map(t=>'<button class="opt">'+t+'</button>').join('')+
      '</div><div id="al-panel"></div><p class="al-note" id="al-save"></p>');
    const panel=$('al-panel'),buttons=[...dialog.querySelectorAll('.al-tabs button')];
    function storageNote(){
      $('al-save').textContent=persistent?'전적과 수집품은 이 브라우저에 저장돼요.':'저장이 차단돼 있어 이 탭에서만 기록이 유지돼요.';
    }
    function select(tile){
      const {kind,idx}=tile.dataset,i=Number(idx);
      const hint=$('al-hint');
      if(!unlocked(kind,i)){
        const task=goals.find(([,,,,k,n])=>k===kind&&n===i)[1];
        hint.textContent=itemName(kind,i)+' · '+task;
        return;
      }
      save[kind]=i;store();storageNote();
      for(const el of panel.querySelectorAll('[data-kind="'+kind+'"]')){
        const selected=el===tile;
        el.setAttribute('aria-pressed',selected);
        if(!el.classList.contains('al-locked'))el.lastElementChild.textContent=selected?'사용 중':'선택';
      }
      hint.textContent=itemName(kind,i)+' 선택 완료';
      sound(6);cosmeticsChanged();
    }
    function show(i){
      buttons.forEach((el,j)=>el.setAttribute('aria-pressed',i===j));
      panel.innerHTML=[stats,achievements,collection][i]();
      panel.querySelectorAll('.al-tile').forEach(tile=>tile.onclick=()=>select(tile));
    }
    buttons.forEach((b,i)=>b.onclick=()=>show(i));
    show(page);storageNote();
  }
  return {open,record,faces,avatar:()=>faces(save.avatar),back:()=>backsides(save.back)};
})();
