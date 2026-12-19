/* 금고 앞 전장. Battle 상태는 읽기만 하고, 모든 좌표는 600 × 148 기준이다. */
(function () {
  'use strict';

  const repeat = (n, f) => Array.from({ length: n }, (_, i) => f(i)).join('');
  const rect = (x, y, w, h, c) => `<path fill="${c}" d="M${x} ${y}h${w}v${h}h-${w}z"/>`;
  const path = (c, d) => `<path fill="${c}" d="${d}"/>`;
  const use = (name, x, y, s = 1) => `<use href="#fld-${name}" transform="translate(${x} ${y}) scale(${s})"/>`;
  const group = (x, y, contents, s = 1) => `<g transform="translate(${x} ${y}) scale(${s})">${contents}</g>`;
  const halo = (x, y, radius, id) => `<circle cx="${x}" cy="${y}" r="${radius}" fill="url(#fld-${id})"/>`;
  const glint = (x, y, delay) => `<g class="fld-glint" style="animation-delay:-${delay}s">${use('glint', x, y)}</g>`;

  // 팔레트의 한 문자는 한 픽셀이다. 같은 색의 가로 구간을 한 경로로 묶는다.
  function sprite(rows, palette) {
    const shapes = {};
    rows.trim().split(/\s+/).forEach((line, y) => {
      for (let x = 0; x < line.length;) {
        const col = line[x];
        let end = x + 1;
        while (line[end] === col) end++;
        if (col !== '.') shapes[col] = (shapes[col] || '') + `M${x} ${y}h${end - x}v1H${x}z`;
        x = end;
      }
    });
    return Object.keys(shapes).map(c => path(palette[c], shapes[c])).join('');
  }

  const css = `<style>
    @keyframes fld-bob {50% {transform:translateY(-2px)}}
    @keyframes fld-shimmer {0%,70%,100%{opacity:.12}80%{opacity:1}88%{opacity:.6}}
    @keyframes fld-hit {0%,100%{transform:none}35%{transform:translate(-5px,1px)}72%{transform:translate(3px,-1px)}}
    @keyframes fld-hop {0%,100%{transform:none}45%{transform:translate(5px,-8px)}}
    @keyframes fld-burst {0%{opacity:0;transform:translateY(7px)}15%,57%{opacity:1}100%{opacity:0;transform:translateY(-14px)}}
    @keyframes fld-fly {0%{opacity:0}8%,83%{opacity:1}45%{transform:translate(-184px,-55px)}100%{transform:translate(-364px,16px);opacity:0}}
    .fld-bob {animation:fld-bob 1.8s steps(2,end) infinite}
    .fld-glint {animation:fld-shimmer 3.6s steps(4,end) infinite}
    .fld-hop {animation:fld-hop .36s steps(5,end)}
    .fld-hit {animation:fld-hit .3s steps(4,end)}
    .fld-burst {opacity:0;animation:fld-burst .82s steps(10,end)}
    .fld-fly {opacity:0;animation:fld-fly .72s ease-in-out}
    .fld-num {font:900 15px Menlo,Consolas,monospace;text-anchor:middle;fill:#fff7da}
    @media (prefers-reduced-motion:reduce) {
      .fld-bob,.fld-glint,.fld-hop,.fld-hit,.fld-burst,.fld-fly {animation:none}
    }
  </style>`;

  const ink = '#080e1a';
  const ivory = '#fff4d8';
  const gold = '#ffd66b';
  const suitColors = ['#7ec7ff', '#ff798a', '#ffb356', '#66e8bb', '#c9a1ff'];
  const suitShapes = [
    'M-1 -5h2v2h2v2h2v4H1v1h1v1h-4V4h1V3h-4v-4h2v-2h2z',
    'M-4 -4h3v1h2v-1h3v1h1v4H4v1H3v1H2v1H1v1h-2V4h-1V3h-1V2h-1V1h-1v-4h1z',
    'M-1 -6h2v2h2v2h1v1h1v2H4v1H3v2H1v2h-2V4h-2V2h-1V1h-1v-2h1v-1h1v-2h2z',
    'M-2 -5h4v3H1v2h1v-1h3v3H4v1H2V2H1v2h1v1h-4V4h1V2h-1v1h-2V2h-1v-3h3v1h1v-2h-1z',
    'M-1 -6h2v3h1v1h3v2H2v1H1v4h-2V1h-1V0h-3v-2h3v-1h1z'
  ];
  const suit = (n, x, y, scale, color = suitColors[n]) => group(x, y, path(color, suitShapes[n]), scale);

  const sceneryDefs = `
    <linearGradient id="fld-sky" x2="0" y2="1"><stop stop-color="#081727"/><stop offset=".7" stop-color="#276063"/><stop offset="1" stop-color="#214b54"/></linearGradient>
    <linearGradient id="fld-fade" x2="0" y2="1"><stop stop-color="#030a16" stop-opacity=".95"/><stop offset=".39" stop-color="#05101c" stop-opacity="0"/><stop offset="1" stop-color="#050d14" stop-opacity=".55"/></linearGradient>
    <radialGradient id="fld-sun"><stop stop-color="#ffcf57" stop-opacity=".75"/><stop offset="1" stop-color="#eba537" stop-opacity="0"/></radialGradient>
    <radialGradient id="fld-teal"><stop stop-color="#78ffdc" stop-opacity=".77"/><stop offset="1" stop-color="#2dffcf" stop-opacity="0"/></radialGradient>
    <radialGradient id="fld-ruby"><stop stop-color="#ff6953" stop-opacity=".67"/><stop offset="1" stop-color="#ff4843" stop-opacity="0"/></radialGradient>
    <g id="fld-glint">${path('#ffe68c', 'M-1 -6h2v4h1v1h4v2H2v1H1v4h-2V2h-1V1h-4v-2h4v-1h1z')}${rect(-1,-2,2,4,'#fff')}</g>
    <g id="fld-pillar">
      <path fill="#091327" d="M-9 0H9V17H7V73H9V84H12V92H-12V84H-9V73H-7V17H-9z"/>
      <path fill="#1f3b45" d="M-6 17H6V73H-6zM-9 8H9V14H-9zM-8 75H8V82H-8zM-11 85H11V89H-11z"/>
      <path fill="#33575a" d="M-5 18H-3V72H-5zM2 18H3V72H2z"/>
      <path fill="#886344" d="M-10 7H10V9H-10zM-8 14H8V16H-8zM-8 73H8V75H-8zM-10 83H10V85H-10z"/>
      <path fill="#b89f60" d="M-7 14H3V15H-7zM-8 73H1V74H-8z"/>
      ${halo(0,36,26,'sun')}
      <path fill="#60342a" d="M-5 25H5V44H-5z"/><path fill="#df8f41" d="M-4 26H4V42H-4z"/>
      <path fill="#ffdd80" d="M-3 25H3V42H-3zM-1 23H1V44H-1z"/>
      <path fill="#fffedb" d="M-1 27H1V40H-1z"/>
    </g>`;

  function street() {
    // 창밖 빌딩과 간판은 고정 배치해 렌더링 사이에 위치가 변하지 않는다.
    const skyline = repeat(39, i => {
      const x = i * 16, h = 16 + ((i * 13 + i * i) % 17) * 2;
      return rect(x, 79 - h, 14, h, i % 2 ? '#123240' : '#183849')
        + rect(x + 3, 77 - h, 8, 2, '#153645')
        + repeat(Math.floor(h / 6), j => rect(x + 2 + (i * j % 3) * 4, 82 - h + j * 6, 2, 3, j % 4 ? '#3b7a76' : '#b88862'));
    });
    const windows = repeat(5, i => group(66 + i*112, 0,
      path('#081728','M-56 0H56V76H46V31H42V23H36V17H28V13H18V10H-18V13H-28V17H-36V23H-42V31H-46V76H-56z')
      + path('#725338','M-46 30H-43V21H-37V15H-29V11H-19V8H19V11H29V15H37V21H43V30H46V32H41V23H35V17H27V13H17V10H-17V13H-27V17H-35V23H-41V32H-46z')
      + path('#132636','M-46 38H46V41H-46zM-23 12H-19V78H-23zM19 12H23V78H19z')
      + '<path fill="#88ecdb" opacity=".06" d="M-18 14H-6L-32 73H-44zM-1 14H4L-22 73H-27z"/>'
      + (i === 2 ? '' : halo(0, 34, 34, i % 2 ? 'ruby' : 'teal') + suit([0,1,2,3,2][i], 0, 34, 2.1, i % 2 ? '#ffa698' : '#69dfce'))));
    return rect(0,0,600,90,'url(#fld-sky)')
      + repeat(42, i => rect((i * 91) % 600, 12 + (i * 31) % 34, i % 3 ? 1 : 2, 2, '#79abad'))
      + skyline + windows
      + rect(0,76,600,22,'#0a1d26') + rect(0,77,600,2,'#89603a')
      + repeat(25,i => rect(i*24,81,22,9,'#1e393e') + rect(i*24+1,82,20,7,'#102532'))
      + repeat(6,i => use('pillar', 10+i*112, 0))
      + rect(0,92,600,2,'#3f5d51') + rect(0,94,600,3,'#081923');
  }

  function floor(table) {
    const rows = [97, 103, 112, 126, 148];
    const tiles = repeat(4, row => {
      const y = rows[row], z = rows[row+1], top = 26 + (y-97)*.66, bottom = 26 + (z-97)*.66;
      return repeat(13, i => {
        const k = 2 * (i-6) + row%2;
        return path(table ? '#452f44' : '#20524c',
          `M${300+k*top} ${y}h${top}L${300+(k+1)*bottom} ${z}h-${bottom}z`);
      });
    });
    return rect(0,97,600,51,table ? '#251e34' : '#102e36') + tiles
      + rect(0,0,600,148,'url(#fld-fade)')
      + rect(0,131,600,2,'#997842') + rect(0,134,600,1,'#523329')
      + repeat(30,i => group(i*20,141,path('#976436','M-1 -3H1V-1H3V1H1V3H-1V1H-3V-1H-1z') + rect(6,0,9,1,'#5b4738')));
  }

  function chandelier() {
    return group(290, 0, halo(0,13,76,'sun')
      + path('#af7037','M-2 0H2V7H8V11H16V16H26V20H-26V16H-16V11H-8V7H-2z')
      + path('#efaf49','M-17 11H17V13H-17zM-30 15H30V18H-30zM-17 21H17V24H-17z')
      + repeat(9, i => {
        const x = (i-4)*7, y = 33 - Math.abs(i-4)*3;
        return rect(x-1,18,2,y-18,'#bd7533') + rect(x-2,y-6,4,7,'#ffa64a') + rect(x-1,y-6,2,9,'#fff4af');
      }) + rect(-2,30,4,7,'#faad4c') + suit(2,0,39,1.1,'#ffe38e') + glint(0,39,.8));
  }

  // 플레이어 쪽의 마스코트. 실제 병사와 구분되도록 모자와 커다란 카드가 있다.
  const dealer = sprite(`
    .........###########........
    ........#dbbbbbbbbbb#.......
    ........#bmmdmmmdddb#.......
    ........#bmdddddddd##.......
    .....##.#bdddddd##dd#.##....
    ....#mb##fffffeeeegr##mb#...
    ....#bvb#rrrcceeeegr#bvb#...
    ....#bv################b#...
    ....#bbbmmbbbbbbbbbbbbbbb#..
    ....#bbbbdddbbbbbddddddbb#..
    .....#bddddddddddddddddd#...
    .....#bd#######ddd######d#..
    ....#bd##wwttt#####wwttt##..
    ....#bd##wtttt#####wtttt##..
    ....#bd##tt#tt#####tt#tt##..
    ....#bd##tt#tt#####tt#tt##..
    .....#bd##ttt##bbw##ttt##...
    .....#bbd#####gwgww#####d#..
    ......#bbbddwwww#wwwwdd#....
    .......##bbdwwwwwwwwd##.....
    ......#rr###########rr#.....
    ....##rfrrrrrrfffffrrc#.....
    ..##ffrc#bbmccrrrccmbb##....
    .#rrrcc#bbbmwrrrwwmbbbb#....
    #rccc##dmbbbw#r#wwbbbbdw#...
    .###.#dmbbdbbw#wwbbdd#ww#...
    .....#bbdd#bbbwbbbdd#..##...
    ......#wwg#dbbeebbd#........
    .......###dbddddbbd#........
    .........#dddb##ddd#........
    ........#bbbm#.#bbbm#.......
    ........######.######.......
  `, {
    '#':ink, d:'#192335', b:'#324660', m:'#65889a', v:'#d5787b', f:'#ff8962', c:'#812338',
    r:'#e53e47', g:'#f8b649', e:'#ffdc72', w:'#fff6d9', t:'#60efce'
  });
  function chips(x, y, n, c) {
    const [dark, light] = c;
    return group(x, y, repeat(n, i => group(0, -i*5, rect(-9,-7,18,8,ink)
      + rect(-8,-6,16,6,dark) + rect(-7,-6,14,2,light) + rect(-7,-3,3,2,ivory) + rect(3,-3,3,2,ivory)))
      + rect(-6,-5*n-2,12,1,light) + rect(-3,-5*n-1,6,1,ivory));
  }
  const amber = ['#c07020', '#ffd84f'];
  const scarlet = ['#ae2f42', '#ff7965'];
  const mint = ['#127464', '#60f9c3'];
  function leader() {
    const card = group(75,88, '<g transform="rotate(12)">' + rect(-2,-2,24,32,ink)
      + rect(0,0,20,28,ivory) + rect(0,25,20,3,'#d1a77c') + suit(1,10,13,1.1,'#e13849')
      + rect(2,2,3,3,'#e13849') + rect(15,21,3,3,'#e13849') + '</g>');
    return halo(46,79,74,'teal') + rect(12,116,85,8,ink)
      + chips(16,117,6,scarlet) + '<g class="fld-bob">'
      + group(6,25, dealer, 3) + card + '</g>'
      + chips(29,125,4,amber) + chips(10,127,3,mint)
      + chips(90,128,2,scarlet) + chips(75,131,1,amber) + glint(23,103,.6) + glint(61,41,2.3);
  }

  // 2픽셀 간격으로 금고의 동심원을 그리고 경첩과 다이얼을 얹는다.
  function disk(radius, color, y = 0) {
    const r = radius / 2;
    return path(color, repeat(radius, i => {
      const w = Math.round(Math.sqrt(r*r - (i-r+.5)**2)) * 2;
      return `M-${w} ${i*2-radius+y}h${w*2}v2h-${w*2}z`;
    }));
  }
  function vault() {
    const door = disk(48,ink,3) + disk(46,'#823f22') + disk(44,'#d88c32',-2) + disk(42,'#ffda68',-4)
      + disk(40,'#9c5122') + disk(38,'#dc8727') + disk(36,'#ffbd42',-2)
      + repeat(12, i => {
        const x = Math.round(Math.cos(i*Math.PI/6)*17)*2, y = Math.round(Math.sin(i*Math.PI/6)*17)*2;
        return rect(x-2,y-3,5,6,'#703e22') + rect(x-2,y-3,4,4,'#fff6a6');
      })
      + disk(30,'#693621') + disk(28,'#ac5920',2) + disk(26,'#f4a130',2)
      + disk(24,'#ffd058') + disk(20,'#e49128')
      + repeat(6, i => `<g transform="rotate(${i*60})">${rect(-4,-23,8,20,'#703626')}${rect(-3,-22,6,16,'#eda345')}${rect(-3,-23,3,15,'#ffe89d')}</g>`)
      + disk(12,'#763724',1) + disk(10,'#fff2a1',-1) + disk(8,'#e99a30') + disk(6,'#4c2930') + rect(-1,-4,2,4,ivory);
    return group(542,70, halo(0,0,85,'sun')
      + rect(-54,-51,106,109,ink) + rect(-51,-48,100,100,'#6c3d2e')
      + rect(-49,-46,96,95,'#bd7938') + rect(-47,-44,92,91,'#433337')
      + rect(-51,-49,100,3,'#f9bc58') + rect(-50,52,100,3,'#995129')
      + rect(-47,54,16,6,ink) + rect(32,54,16,6,ink)
      + door + repeat(2, i => group(40, i*42-30, rect(0,0,14,20,ink) + rect(2,2,10,16,'#cf812b')
        + rect(2,3,10,5,'#ffcd5b') + rect(4,3,3,13,'#ffec90')))
      + glint(-31,-31,1) + glint(26,31,2.6) + glint(-4,-10,.3))
      + chips(576,118,5,amber) + chips(555,124,2,amber) + chips(591,124,3,scarlet) + chips(522,126,1,amber);
  }

  const thief = `
    ......#######......
    .....#hhwwhhm#.....
    ....#hhmmmmmmh#....
    ....#mmmlmmmmmh#...
    ...#mwwwwwwwwww#...
    ...#hwwwwwwwwww#...
    ..#mmg##########...
    ..#mlg#dddhdddh#...
    ..#llg#ddhhddhh#...
    ...#lg#ddhhddhh#...
    ....#gg########....
    ...#hhmmmmmmmm#....
    .##mmllgggggml##...
    #mlll#mhwwwmmlgm#..
    .ll##gmmwhmmmlg##..
    .##.#llllgglll#....
    ....#mllllmlll#....
    ....#ml###lmm#.....
    ...#ggm#.#ggmm#....
    ...#####.######....
  `;
  const collector = `
    ......########.....
    .....#hlllllld#....
    ....#hlllddddd#....
    ....#llddddddd#....
    ....#bbbbbbbbm#....
    ..##mmmmmmmmmmm###.
    .#hhlllldddddddddd#
    ..###############..
    ...#rhhhhhhhhhg#...
    ...#dddbdddbddg#...
    ...#ddbbddbbddg#...
    ....#wwwwwwwwg#....
    ...##ldggggdll##...
    ..#llhlwbbwdlhll#..
    .#llldlwbwlddlll#..
    .#gggddlbdlddggg#..
    .#wwwdddbddddwww#..
    ..###lddddddll##...
    ....#dll##llld#....
    ...#hll#..#hlll#...
    ...#####..######...
  `;
  const raker = `
    ......#######......
    .....#hhlllld##....
    ....#hllmdddlld#...
    ...#hllmdlllddll#..
    ..#hllmlldddldll#..
    ..#hlmlddddddldl#..
    ..#lmldddddddldl#..
    ..#mm########ldl#..
    ..#d##b###b###ld#..
    ..#d#bb##bb###ld#..
    ..#dm#########ld#..
    ...#ddgwwwggdlld#..
    ...#hldlwwddlmld#..
    ..#hllllddmllmll#..
    ..#hlldbbbdlllldl#.
    ..#ggdddbdddllldl#.
    ..#wwlddddddllldl#.
    ...#llddllllddlll#.
    ..#ldddllllddlddll#
    ..##gdd####gdd####.
    ...####...####.....
  `;
  const heroes = suitColors.map((h,i) => sprite(thief,{
    '#':ink, h, w:ivory, d:'#0c1626', g:'#c8a77a',
    m:['#4079cb','#d43460','#db742e','#199f75','#9361d2'][i],
    l:['#2b446f','#742347','#8f3630','#0d6058','#542c8b'][i]
  }));
  const enemies = {
    collector: sprite(collector, { '#':ink, h:'#59738b', l:'#303f59', d:'#151831', g:'#cb997a', w:ivory, b:'#ffb378', m:'#ad2e4a', r:'#f5827b' }),
    bouncer: sprite(collector, { '#':ink, h:'#999cb6', l:'#4d4064', d:'#202035', g:'#b69a6b', w:ivory, b:gold, m:'#956625', r:'#ed8a65' }),
    raker: sprite(raker,{ '#':ink, h:'#c29ef1', l:'#7847a6', d:'#381f60', b:'#ff7e83', g:'#bc7c64', w:ivory, m:'#ea70c3' })
  };

  function weapon(index) {
    if (index === 0) return path(ink, 'M12 3h5v13h-5zM10 10h9v3h-9z')
      + rect(13,4,3,7,'#70bded') + rect(13,4,1,7,ivory) + rect(11,11,7,1,gold) + rect(14,12,1,3,'#b86135');
    if (index === 1) return path(ink,'M10 10h9v6h-1v1h-2v1h-3v-1h-2v-1h-1z')
      + path(gold,'M11 11h7v4h-1v1h-2v1h-1v-1h-2v-1h-1z') + suit(1,14.5,13.5,.44,'#be2a48');
    if (index === 3) return group(14,13,disk(4,ink) + rect(-2,-2,2,1,'#8ec9c3') + rect(1,-5,1,2,gold) + rect(2,-6,2,2,'#ff7946'));
    return path(ink,'M11 10h7v7h-7z') + suit(index,14.5,13.5,.52) + rect(14,12,1,2,ivory);
  }

  const chars = heroes.map((h,i) => `<g id="fld-unit${i}">${h}${suit(i,9.5,4.7,.46,'#232537')}${weapon(i)}</g>`).join('')
    + Object.entries(enemies).map(([kind, body]) => `<g id="fld-${kind}">${body}${kind === 'raker'
      ? path(ink,'M2 2h2v18H2zM-2 2h4v4h-4v-1z') + rect(2,3,1,16,'#e49d54') + rect(-2,2,8,1,'#ffd790') + repeat(3,i=>rect(i*2-1,3,1,3,'#cc975b'))
      : rect(0,12,6,6,ink) + rect(1,13,4,4,'#d0823a') + rect(1,13,3,2,'#ffda69') + rect(2,11,2,1,'#fee7a7')}</g>`).join('');

  const shadow = (x, y, w) => group(x, y, rect(-w,-1,2*w,4,ink) + rect(4-w,3,2*w-8,1,ink));
  const number = (n, x, y) => `<text class="fld-num" x="${x}" y="${y}" shape-rendering="auto">${n}</text>`;
  function stackCount(n, x) {
    if (n < 2) return '';
    return group(x,125,rect(-14,-6,28,16,ink) + number('×'+n, 0,7));
  }
  function pack(items, key) {
    const groups = new Map();
    for (const item of items) {
      const id = key(item);
      if (groups.has(id)) groups.get(id).n++;
      else groups.set(id,{item, n:1});
    }
    return Array.from(groups.values());
  }

  function playerSide(b, rally, event) {
    const units = pack(b.soldiers, s => [s.suit, s.rank, s.rarity || 0].join('/'));
    const step = Math.min(48,204/Math.max(1,units.length));
    const scale = Math.min(2.3,step/19);
    return units.map(({item:s, n}, i) => {
      const x = Math.round(107 + (i+.5)*step);
      const suitId = s.joker ? 4 : s.suit, active = window.Battle.inRally(rally,s);
      const rank = (window.Core && window.Core.RANKS[s.rank]) || '★';
      const elite = s.rarity > 0;
      const tagY = 113 - Math.round(scale*20);
      const flag = active ? group(elite ? 6 : 0,-22, path(gold,'M-3 0V-15H-1V-13H10L7 -9L10 -5H-1V0z') + rect(0,-12,6,6,'#ed553e')) : '';
      const crown = elite ? group(active ? -7 : 0,-24,path(gold,'M-7 -8L-3 -4L0 -10L3 -4L7 -8V0H-7z') + rect(-1,-4,2,2,'#8034ae')) : '';
      const status = group(0,tagY, rect(-16,-23,32,20,active ? gold : elite ? '#db9aff' : ink) + rect(-15,-22,30,18,ink)
        + number(rank,-6,-8) + suit(suitId,9,-13,rank === '10' ? .9 : 1) + crown + flag);
      const model = use('unit'+suitId, -9.5*scale, -20*scale, scale);
      return group(x,0, (active || elite ? halo(0,92,41,elite ? 'sun':'teal') : '')
        + shadow(0,117,18) + (active ? rect(-15,120,30,2,gold) : '')
        + group(0,117,`<g class="fld-bob" style="animation-delay:-${.34*i}s"><g class="${event && active ? 'fld-hop':'fld-static'}">${model}</g></g>`)
        + (elite ? glint(16,tagY+3,.2) + suit(4,-12,tagY+2,1,gold) : '')
        + status + stackCount(n,0) + (event && event.aid && i === units.length-1 ? burst(0,tagY+8,'#91ffdb') : ''));
    }).join('');
  }

  function houseSide(b,event) {
    const sorted = b.pieces.slice().sort((a,c) => a.eta-c.eta || a.seq-c.seq);
    const groups = sorted.length <= 3 ? sorted.map(item => ({item,n:1})) : pack(sorted,p => p.kind+p.eta);
    const step = Math.min(54,120/Math.max(1,groups.length-1)), scale = Math.min(2.4,step/20);
    return groups.map(({item:p, n},i) => {
      const x = Math.min(464-(groups.length-1-i)*step, 344+i*step + Math.min(4,p.eta)*19);
      const y = 116 - Math.round(21*scale) - 20;
      const color = p.eta <= 1 ? '#ff775b' : p.kind === 'raker' ? '#e391ff' : '#f6bb74';
      const delay = (p.seq+2)*.47;
      return group(Math.round(x),0, (p.eta <= 1 ? halo(0,88,43,'ruby') : '')
        + shadow(0,117,20)
        + group(0,117,`<g class="fld-bob" style="animation-delay:-${delay}s"><g class="${event && event.gain && !i ? 'fld-hit':'fld-static'}">${use(p.kind, -9.5*scale,-21*scale,scale)}</g></g>`)
        + group(0,y, rect(-12,-9,24,20,ink) + rect(-11,-8,22,18,p.eta <= 1 ? '#a42a3c':'#281d2a')
          + rect(-10,-9,20,2,color) + path(color,'M-4 10h8l-4 4z') + number(p.arrived ? '!' : p.eta,0,6))
        + stackCount(n,0));
    }).join('');
  }

  function burst(x,y,color) {
    return group(x,y,`<g class="fld-burst">${repeat(7,i=>suit(4,(i*7)%42-19,(i*13)%23-10,i%2 ? .8 : 1.2,color))}</g>`);
  }

  function effects(b, ev) {
    const shield = group(316,89,path('#1e697f','M-9 -10h18V2H7v4H5v2H3v2h-6V8h-2V6h-2V2h-2z')
      + path('#9efbe6','M-7 -8h14V1H5v4H3v2h-6V5h-2V1h-2z') + suit(1,0,-1,1,'#157782'));
    return (b.shields ? shield : '') + (!ev ? '' :
      (ev.gain ? repeat(3, i => `<g class="fld-fly" style="animation-delay:${i*.085}s">${chips(431+i*9,99-i*3,1,amber)}</g>`) : '')
      + (ev.blocked || ev.shields ? `<g class="fld-burst">${shield}</g>` + burst(316,84,'#94ffdf') : '')
      + (ev.stolen || ev.raked ? burst(65,83,'#ff795e') : ''));
  }

  const hall = street();
  const props = chandelier() + vault() + leader();
  const backdrop = [0,1].map(t => hall + floor(t) + props);
  function render(b, rally, event, tableIndex = 0) {
    const description = `아군 ${b.soldiers.length}명, 방패 ${b.shields}개, 적 ${b.pieces.length}명`;
    return `<svg xmlns="http://www.w3.org/2000/svg" class="fld-scene" viewBox="0 0 600 148" width="100%" style="display:block;height:auto" shape-rendering="crispEdges" role="img" aria-label="${description}">
      ${css}<defs>${sceneryDefs}${chars}</defs>
      ${backdrop[tableIndex ? 1 : 0]}${playerSide(b,rally,event)}${houseSide(b,event)}${effects(b,event)}
    </svg>`;
  }
  window.Field = { render };
})();
