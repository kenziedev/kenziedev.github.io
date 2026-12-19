/* 0x72 Dungeon Tileset II v1.7. 이동, 사거리와 조준 모두 928 × 672 맵 좌표를 쓴다. */
globalThis.CrossStage = (() => {
  'use strict';
  const field = document.getElementById('field');
  const W = field.width = 928, H = field.height = 672;
  const ctx = field.getContext('2d');
  ctx.imageSmoothingEnabled = false;
  const sheet = new Image();
  sheet.src = 'assets/grove/units.png';
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  const directions = [[0,-1], [1,0], [0,1], [-1,0]];
  const colors = ['#82deff', '#ff5963', '#ffad42', '#64ffbf'];
  const ink = '#251c30', gold = '#ffed73';
  // assets/quest/sprites.js의 8열 시트에서 타격 부분만 재생한다.
  // 파일명, 셀 너비·높이, 시작 인덱스, 장수, 타격점, 배율, 재생 시간(초).
  const clips = [
    ['x-slash',          80,  80, 0,  8, 40,  40, 1.4, 0.24],
    ['fireball-impact',  96,  64, 4, 10, 68,  38, 1.1, 0.30],
    ['crit-hit',         96,  80, 0,  7, 48,  40, 0.72,0.20],
    ['frost',            80,  64, 0,  9, 40,  31, 1,   0.26],
    ['lightning-strike', 96, 128, 0, 14, 38, 118, 1.2, 0.40]
  ].map(([name,w,h,first,count,ox,oy,scale,duration]) => {
    const image = new Image();
    image.src = 'assets/quest/fx/' + name + '.png';
    return { image, w, h, first, count, ox, oy, scale, duration };
  });
  // 첫 대기 프레임의 x, y, 셀 너비·높이, 배율, 실제 몸통 중심, 몸통 높이
  const sprites = {
    hatch:  [368, 40, 16,16, 4, 9,10],
    shade:  [368, 64, 16,16, 4, 9,12],
    wyvern: [368, 88, 16,16, 4, 8,14],
    mage:   [368,201, 16,23, 4, 9,15],
    iron:   [ 16,380, 32,36, 3,16,26],
    dragon: [ 16,428, 32,36, 3,16,30]
  };
  const actors = new Map();
  let time = 0, wave, phase, shots = [], hits = [], bursts = [];
  const clamp = (x, lo, hi) => Math.max(lo, Math.min(hi, x));
  const pixel = (x, y, w, h, color) => {
    ctx.fillStyle = color;
    ctx.fillRect(Math.round(x), Math.round(y), w, h);
  };
  const dot = (x, y, size, color) => pixel(x-size/2, y-size/2, size, size, color);

  function place(e, dense = false) {
    const [dx, dy] = directions[e.lane];
    const spec = sprites[e.kind];
    const scale = spec[4] - Number(dense);
    const height = scale * spec[6];
    return {
      id: e.id, kind: e.kind, dx, dy, height, scale, dense, max: e.max, hp: e.hp,
      ...Keep.point(e),
      arrived: e.x >= 1, slow: e.slow > 0
    };
  }

  function layout(enemies) {
    const count = [0, 0, 0, 0];
    const living = new Set();
    for (const e of enemies) if (e.hp > 0) count[e.lane]++;
    for (const e of enemies) {
      if (e.hp <= 0) continue;
      const p = place(e, count[e.lane] >= (e.lane % 2 ? 7 : 4));
      const a = actors.get(e.id);
      if (a) Object.assign(a, p);
      else actors.set(e.id, p);
      living.add(e.id);
    }
    return living;
  }

  function addBurst(a, clip, at, manual, flip) {
    if (!clip?.image.naturalWidth || reduce.matches) return;
    // 근접한 동시 타격은 한 번만 강조한다. 직접 누른 포격은 우선 표시한다.
    if (manual) bursts = bursts.filter(b => b.a !== a);
    else if (bursts.length >= 4 || bursts.some(b =>
      b.a === a || (at - b.at < 0.15 && Math.hypot(b.a.x-a.x, b.a.y-a.y) < 42))) return;
    bursts.push({ a, clip, at, manual, flip });
  }

  // 한 발의 관통·폭발은 투사체 하나와 여러 피격으로, 동시 피해는 합계로 표시한다.
  function receive(events, army) {
    const fired = new Set();
    for (const e of events) {
      if (e.type === 'hurt') {
        const a = actors.get(e.id);
        if (a) a.strike = time;
        const [dx, dy] = directions[e.lane];
        const last = hits.find(h => h.hurt && h.dx === dx && h.dy === dy && time - h.at < 0.32);
        if (last) last.amount += e.damage;
        else hits.push({ x: W/2 + dx*62, y: H/2 + dy*(dy < 0 ? 98 : 54), dx, dy, hurt: true,
          amount: e.damage, color: '#ff7979', at: time });
        continue;
      }
      if (e.type !== 'hit') continue;
      const a = actors.get(e.id) || place(e);
      const manual = e.unitId === -1;
      const unit = manual ? null : army.find(u => u.id === e.unitId && u.x != null && u.y != null);
      const color = manual ? gold : colors[e.suit];
      const clip = clips[manual ? 4 : e.suit];
      const duration = reduce.matches ? 0 : manual ? 0.06 : unit ? 0.12 : 0;
      if (duration && (manual || !fired.has(e.unitId))) {
        fired.add(e.unitId);
        const ox = manual ? a.x : unit.x, oy = manual ? a.y - 145 : unit.y;
        if (!manual || !clip.image.naturalWidth)
          shots.push({ a, ox, oy, manual, suit: e.suit, color, start: time, duration });
        addBurst(a, clip, manual ? time : time + duration, manual, ox > a.x);
      }
      const at = time + duration;
      const previous = hits.find(h => h.a === a && Math.abs(h.at - at) < 0.28);
      if (previous) {
        previous.amount += e.damage;
        if (previous.color !== color) previous.color = '#fff2ca';
        if (manual) previous.manual = true;
      } else {
        for (const h of hits) if (h.a === a) h.until = at;
        hits.push({ a, at, color, manual, suit: e.suit, amount: e.damage });
      }
      a.flash = at;
      if (e.kill) {
        // 사망한 적은 현재 목록에서 이미 사라지므로 마지막 피격 위치를 사용한다.
        Object.assign(a, Keep.point(e));
        a.dead = at;
        actors.set(a.id, a);
      }
    }
  }

  function body(a) {
    if (!sheet.naturalWidth) return;
    const [sx, sy, sw, sh, , center, height] = sprites[a.kind];
    const scale = a.scale;
    const age = time - a.dead;
    const running = !a.arrived && a.dead == null;
    const frame = reduce.matches ? 0 : Math.floor(time * (running ? 10 : 6) + (Number(a.id) || 0)) % 4;
    const hit = time - a.flash;
    const hurt = hit >= 0 && hit < 0.14;
    const lunge = (start, len) => time - start < len && time >= start ?
      Math.sin((time - start) / len * Math.PI) : 0;
    const recoil = reduce.matches ? 0 : 7*lunge(a.flash, 0.16) - 14*lunge(a.strike, 0.23);
    const x = Math.round(a.x + a.dx*recoil), y = Math.round(a.y + a.dy*recoil);
    ctx.save();
    if (age >= 0) {
      ctx.globalAlpha = Math.max(0, 1 - age/0.24);
      if (!reduce.matches) {
        ctx.translate(x, y + a.height/2);
        ctx.scale(1, Math.max(0.01, 1-age/0.22));
        ctx.translate(-x, -y - a.height/2);
      }
    }
    const radius = sw === 32 ? 10*scale : 5*scale;
    const feet = y + a.height/2;
    const shade = a.arrived ? '#bc2b47' : a.slow ? '#4dbb97' : '#40263491';
    pixel(x-radius, feet-5, 2*radius, 7, shade);
    pixel(x-radius+6, feet+2, 2*radius-12, 3, shade);
    ctx.translate(x, y);
    if (a.dx > 0 || (a.dy && a.x > W/2)) ctx.scale(-1, 1);
    if (hurt && !reduce.matches) ctx.filter = 'brightness(1.55)';
    ctx.drawImage(sheet, sx + ((running ? 4 : 0) + frame)*sw, sy, sw, sh,
      -center*scale, (height/2-sh)*scale, sw*scale, sh*scale);
    ctx.restore();
  }

  // 적의 전투 좌표는 고정하고, 겹친 체력 막대만 가까운 빈 곳으로 옮긴다.
  function barPosition(a, width, height, placed) {
    const x = Math.round(clamp(a.x - width/2, 4, W-width-4));
    const side = a.dy || (a.y < H/2 ? -1 : 1);
    for (let row = 0; row <= placed.length + 3; ++row) {
      for (const sign of [side, -side]) {
        const y = Math.round(a.y + sign*(a.height/2 + 5 + row*(height+6)) - (sign < 0 ? height : 0));
        if (y < 4 || y + height > H-4) continue;
        if (x < W/2+57 && x+width > W/2-57 && y < H/2+45 && y+height > H/2-96) continue;
        if (placed.some(b => x < b.x + b.width + 5 && x + width + 5 > b.x &&
            y < b.y + b.height + 5 && y + height + 5 > b.y)) continue;
        let clear = true;
        for (const other of actors.values()) {
          if (other.dead != null || other === a) continue;
          if (Math.abs(other.x-a.x) < width/2 + 8 && Math.abs(other.y-y-height/2) < height/2+8) {
            clear = false;
            break;
          }
        }
        if (clear) return { x, y, width, height };
      }
    }
    return { x, y: Math.round(clamp(a.y - a.height/2 - height - 5, 4, H-height-4)), width, height };
  }

  function health(a, focused, placed) {
    const boss = a.kind === 'dragon';
    const big = focused || boss;
    const width = big ? (a.dense ? 46 : 60) : a.dense ? 32 : a.kind === 'iron' ? 54 : 40;
    const height = big ? 18 : 9;
    a.bar = barPosition(a, width, height, placed);
    placed.push(a.bar);
    const { x, y } = a.bar;
    if (focused) {
      pixel(x-3, y-3, width+6, height+6, gold);
      for (const sign of [-1, 1]) {
        const offset = a.height/2 + 10;
        for (let i = 0; i < 3; ++i) {
          pixel(a.x + sign*(offset - i*3) - 2, a.y-8+i*3, 4, 16-i*6, gold);
        }
      }
    }
    pixel(x, y, width, height, ink);
    const fill = Math.max(1, Math.round((width-4)*a.hp/a.max));
    pixel(x+2, y+2, fill, height-4, boss ? '#c448bc' : '#ea4755');
    pixel(x+2, y+2, fill, 2, boss ? '#f696ff' : '#ff9075');
    if (big) number(a.hp, a.x, y + height/2, '#fff8df', 15);
  }

  function number(value, x, y, color, size) {
    ctx.font = 'bold ' + size + 'px Galmuri, monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineWidth = size > 16 ? 4 : 3;
    ctx.strokeStyle = ink;
    ctx.lineJoin = 'round';
    ctx.strokeText(value, Math.round(x), Math.round(y));
    ctx.fillStyle = color;
    ctx.fillText(value, Math.round(x), Math.round(y));
  }

  function projectile(p) {
    const t = (time - p.start) / p.duration;
    const { a, ox, oy, manual, color, suit } = p;
    const dx = a.x - ox, dy = a.y - oy;
    const x = ox + t*dx, y = oy + t*dy;
    for (let i = 1; i <= 5; ++i) {
      const f = i * 0.024;
      if (f < t) dot(x-dx*f, y-dy*f, 9-i, color);
    }
    if (!manual && suit === 2 && sheet.naturalWidth) {
      ctx.save();
      ctx.translate(Math.round(x), Math.round(y));
      ctx.rotate(Math.atan2(dy,dx) + Math.PI/2);
      ctx.drawImage(sheet, 324,202,7,21, -7,-21,14,42);
      ctx.restore();
    } else {
      const size = manual ? 21 : suit === 1 ? 16 : 11;
      dot(x, y, size+4, ink);
      dot(x, y, size, color);
      dot(x-1, y-1, Math.floor(size/2), '#ffffe1');
    }
  }

  function burstFrame({ a, clip, at, manual, flip }) {
    const age = time - at;
    if (age < 0) return;
    const { image, w, h, first, count, duration, ox, oy } = clip;
    const i = first + Math.min(count-1, Math.floor(age / duration * count));
    const scale = clip.scale * (a.dense && !manual ? 0.77 : 1);
    ctx.save();
    ctx.globalAlpha = manual ? 1 : a.kind === 'dragon' || a.dense ? 0.8 : 0.94;
    ctx.translate(Math.round(a.x), Math.round(a.y));
    ctx.scale(flip ? -scale : scale, scale);
    ctx.drawImage(image, i%8*w, Math.floor(i/8)*h, w, h, -ox, -oy, w, h);
    ctx.restore();
  }

  function impact(f) {
    const age = time - f.at;
    if (age < 0) return;
    const { x, y, dx, dy } = f.a || f;
    const burst = f.manual || f.a?.dead === f.at || f.hurt;
    const t = age / (burst ? 0.32 : 0.21);
    ctx.save();
    if (t < 1 && !reduce.matches && !bursts.some(b => b.a === f.a && time >= b.at)) {
      const radius = (burst ? 36 : 21) * Math.sqrt(t);
      const n = burst ? 8 : 4;
      for (let i = 0; i < n; ++i) {
        const angle = i * 2*Math.PI/n + (f.suit || 0);
        const r = i%2 ? 0.72*radius : radius;
        dot(x + Math.cos(angle)*r, y + Math.sin(angle)*r, Math.ceil(8*(1-t)),
          i%3 ? f.color : '#fffbd5');
      }
      if (t < 0.3) {
        pixel(x-13, y-2, 26, 5, '#fffdd3');
        pixel(x-2, y-13, 5, 26, '#fffdd3');
      }
    }
    const lift = reduce.matches ? 0 : Math.min(18, age*50);
    ctx.globalAlpha = clamp((0.58-age)*6, 0, 1);
    const tx = dy ? W/2 + (x < W/2 ? -1 : 1) * 58 : x;
    const ty = dy ? y + 6 - lift : H/2 + (y < H/2 ? -29 : 43) - lift;
    number('−' + f.amount, clamp(tx,28,W-28), clamp(ty,16,H-16),
      f.color, f.manual || f.hurt ? 22 : f.a?.dense ? 16 : 19);
    ctx.restore();
  }

  function render(s, events = [], dt = 0) {
    ctx.clearRect(0, 0, W, H);
    if (wave !== s.wave || phase !== s.phase && s.phase === 'plan') {
      actors.clear(); hits = []; shots = []; bursts = [];
    }
    wave = s.wave; phase = s.phase;
    if (phase === 'plan') return;
    time += dt;
    bursts = reduce.matches ? [] : bursts.filter(b => time - b.at < b.clip.duration);
    const living = layout(s.enemies);
    receive(events, s.army);
    for (const [id, a] of actors) {
      if (a.dead != null ? time - a.dead >= 0.24 : !living.has(id)) actors.delete(id);
    }
    shots = reduce.matches ? [] : shots.filter(p => time - p.start < p.duration);
    hits = hits.filter(f => time - f.at < 0.58 && !(time >= f.until));
    const order = [...actors.values()].sort((a,b) => Number(a.id === s.focus) - Number(b.id === s.focus) || a.y - b.y);
    for (const a of order) body(a);
    for (const shot of shots) projectile(shot);
    for (const burst of bursts) burstFrame(burst);
    for (const hit of hits) impact(hit);
    const placed = [];
    for (const a of order) if (a.dead == null) health(a, a.id === s.focus, placed);
  }

  function target(clientX, clientY) {
    if (phase !== 'battle') return null;
    const r = field.getBoundingClientRect();
    const x = (clientX - r.left) * W/r.width, y = (clientY - r.top) * H/r.height;
    if (x < 0 || x > W || y < 0 || y > H || Math.hypot(x-W/2, y-H/2) < 44) return null;
    let best = Infinity, id = null;
    for (const a of actors.values()) {
      if (a.dead != null) continue;
      const b = a.bar;
      const bar = x >= b.x && x <= b.x+b.width && y >= b.y && y <= b.y+b.height;
      const distance = Math.hypot(x-a.x, y-a.y);
      const radius = Math.max(a.height/2 + 6, clamp(22 * W/r.width, 35, 56));
      if (!bar && distance > radius) continue;
      const score = bar ? Math.abs(x-a.x) - 40 : distance;
      if (score < best) { best = score; id = a.id; }
    }
    return id;
  }
  return { render, target };
})();
