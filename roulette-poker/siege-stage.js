/* 공성전의 좌표는 CSS 확대 전의 전장 픽셀, 애니메이션 시간은 초. */
globalThis.SiegeStage = (() => {
  'use strict';
  const field = document.getElementById('field');
  const ctx = field.getContext('2d');
  const atlas = globalThis.QuestAtlas, art = globalThis.SiegeArt;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const suits = ['♠︎', '♥︎', '♦︎', '♣︎'];
  const colors = ['#a1dcff', '#ff8b9a', '#ffc777', '#89f9d1'];
  const impacts = ['frost', 'fireball-impact', 'spear-thrust', 'wind-slash-wave'];
  const finishers = ['x-slash', 'fire-pillar', 'lightning-strike', 'tornado'];
  const sheets = {};
  for (const [folder, items] of [['units', atlas.units], ['fx', atlas.fx]]) {
    for (const key of Object.keys(items)) {
      const image = sheets[key] = new Image();
      image.src = 'assets/quest/' + folder + '/' + key + '.png';
    }
  }

  const clamp = (x, min, max) => Math.max(min, Math.min(max, x));
  const actions = new Map(), rows = new Map(), pushes = new Map();
  let clock = 0, phase, wave, fighters = [], effects = [], fallen = [];
  let w, h, small, top, floor, unit, gate, column, label, fort;

  function resize() {
    w = field.clientWidth;
    h = field.clientHeight;
    if (!w || !h) return false;
    const ratio = Math.min(2, devicePixelRatio || 1);
    const width = Math.round(w * ratio), height = Math.round(h * ratio);
    if (field.width !== width || field.height !== height) {
      field.width = width;
      field.height = height;
    }
    ctx.setTransform(width / w, 0, 0, height / h, 0, 0);
    ctx.imageSmoothingEnabled = false;
    small = w < 650;
    top = small ? 33 : 48;
    floor = h - (small ? 28 : 43);
    unit = Math.min(w / (small ? 830 : 1110), (floor - top) / (small ? 235 : 186));
    column = 98 * unit;
    label = small ? 14 : 20;
    fort = w - (small ? 81 : 155);
    gate = fort - column * 2 - 9 * unit;
    return true;
  }

  function box(key, x, bottom, maxW, maxH) {
    const [, , width, height] = atlas.units[key].position;
    const scale = Math.min(maxW / width, maxH / height);
    return { key, x, bottom, scale, width: width * scale, height: height * scale,
      y: bottom - height * scale / 2 };
  }

  // 문양마다 가장 높은 등급의 대표만 출전시키고 나머지는 표찰에 합산한다.
  function army(units) {
    const groups = [];
    for (const { suit, tier } of units) {
      const g = groups[suit] ||= { suit, tier, count: 0 };
      g.count++;
      g.tier = Math.max(tier, g.tier);
    }
    const half = (floor - top) / 2;
    return groups.map(g => {
      const x = fort - column * (g.suit % 2 ? 0.5 : 1.5);
      const bottom = floor - label - (g.suit < 2 ? 0 : half);
      return { ...g, ...box(art.keys[g.suit][g.tier], x, bottom, column * 0.95, half - label - 1) };
    });
  }

  const preview = [
    ['hatch','wyvern','hatch'], ['shade','mage','wyvern'], ['iron','hatch','shade'],
    ['shade','wyvern','mage','hatch'], ['shade','dragon','wyvern']
  ];
  const dimensions = {
    hatch: [112, 82], shade: [108, 80], wyvern: [131, 101],
    mage: [93, 105], iron: [128, 118], dragon: [157, 136]
  };

  function enemies(s) {
    const ready = s.phase === 'ready';
    let list = s.enemies.filter(e => e.hp > 0).sort((a,b) => b.x - a.x);
    if (ready && !list.length) list = preview[s.wave - 1].map(kind => ({ kind }));
    const start = 70 * unit, end = gate - 69 * unit;
    const lanes = [[], []];
    for (const [i, e] of list.entries()) {
      const progress = ready ? 0.97 - i * 0.8 / Math.max(1, list.length - 1) : e.x;
      const x = start + (end - start) * progress;
      let row = ready ? i % 2 : rows.get(e.id);
      if (row == null) {
        row = ['shade', 'wyvern'].includes(e.kind) ? 1 : 0;
        const space = lane => (lanes[lane].at(-1)?.x ?? Infinity) - x;
        if (space(row) < 100 * unit && (space(1-row) > space(row) ||
            lanes[row].length > lanes[1-row].length + 1)) row = 1-row;
      }
      if (!ready) rows.set(e.id, row);
      lanes[row].push({ ...e, progress, x, row });
    }
    // 성문 정체 시 각 줄에서만 간격을 좁힌다. 전투 판정용 x는 변경하지 않는다.
    for (const lane of lanes) {
      if (!lane.length) continue;
      const intervals = Math.max(1, lane.length - 1);
      const gap = Math.min((end - start) / intervals, clamp((lane[0].x - start) / intervals, 74*unit, 102*unit));
      let edge = end;
      lane.forEach((e, i) => {
        const x = clamp(e.x, start + (lane.length - i - 1) * gap, edge);
        const [bw, bh] = dimensions[e.kind];
        const bottom = e.row ? top + (floor - top) * 0.57 : ready ? h * 0.83 : floor - label + 6;
        const height = e.row ? bottom - top - label : floor - top - 2 * label;
        const width = Math.min(2 * Math.min(x, gate - x) - 4, bw * unit,
          e.kind === 'dragon' || lane.length < 4 ? Infinity : Math.max(74 * unit, gap * 1.28));
        e.barWidth = Math.round(Math.min(small ? 38 : 70, gap - 3));
        const push = pushes.get(e.id);
        const t = push ? clamp((clock - push.at) / 0.22, 0, 1) : 1;
        const cx = t === 1 ? x : x + (push.from * w - x) * (1 - t) ** 2;
        e.lift = t < 1 && push.pushed ? label * Math.sin(Math.PI * t) : 0;
        Object.assign(e, box(e.kind, cx, bottom - e.lift, width, Math.min(bh * unit, height)));
        e.normalX = cx / w;
        edge = x - gap;
      });
    }
    return lanes[1].concat(lanes[0]);
  }

  function shadow(x, y, radius, color) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.ellipse(x, y, radius, Math.max(2, radius * 0.17), 0, 0, 2 * Math.PI);
    ctx.fill();
  }

  function actor(a, ally = false) {
    const image = sheets[a.key];
    if (!image.naturalWidth) return;
    const spec = atlas.units[a.key], size = spec.size;
    const [ox, oy, width, height] = spec.position;
    const action = a.death || actions.get(ally ? 'hero' + a.suit : a.id);
    const anim = action?.anim || 'idle';
    const t = action ? clamp((clock - action.at) / action.duration, 0, 1) : 0;
    const frames = spec[anim]?.length ? spec[anim] : spec.idle;
    const idle = reduced.matches ? 0 : Math.floor(clock * 10 + (ally ? a.suit : Number(a.id) || 0) * 3);
    const frame = action ? Math.min(frames.length - 1, Math.floor(t * frames.length)) : idle % frames.length;
    const [sx, sy] = frames[frame];
    const arc = reduced.matches ? 0 : Math.sin(t * Math.PI);
    const dx = anim === 'attack' ? arc * (ally ? -19 : 13) : anim === 'hit' ? -8 * arc : 0;
    const lift = ally && anim === 'attack' ? -10 * arc : 0;
    ctx.save();
    if (a.death) ctx.globalAlpha = Math.min(1, (1 - t) * 3);
    shadow(a.x, a.row ? h * 0.82 : a.bottom - 1, a.width * 0.43, a.row ? '#100e264d' : '#100e2699');
    if (ally) shadow(a.x, a.bottom - 2, a.width * 0.36, art.colors[a.tier] + '55');
    ctx.translate(Math.round(a.x + dx * unit), Math.round(a.bottom + lift * unit));
    if (ally) ctx.scale(-1, 1);
    // 동작이 바뀌어도 대기 자세에서 측정한 발 위치에 맞춘다.
    ctx.drawImage(image, sx, sy, size, size, -(ox + width / 2) * a.scale,
      -(oy + height) * a.scale, size * a.scale, size * a.scale);
    ctx.restore();
  }

  function text(value, x, y, size, color, stroke = 0) {
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = 'bold ' + size + 'px Arial, "Apple Symbols", sans-serif';
    if (stroke) {
      ctx.lineWidth = stroke;
      ctx.lineJoin = 'round';
      ctx.strokeStyle = '#151328';
      ctx.strokeText(value, x, y);
    }
    ctx.fillStyle = color;
    ctx.fillText(value, x, y);
  }

  function badge(g) {
    const size = small ? 12 : 17;
    const bw = size * (g.count < 10 ? 2.45 : 3);
    const x = Math.round(g.x - bw/2), y = Math.round(g.bottom);
    ctx.fillStyle = art.colors[g.tier];
    ctx.fillRect(x, y, bw, label);
    ctx.fillStyle = '#161129';
    ctx.fillRect(x + 1, y + 1, bw - 2, label - 2);
    text(suits[g.suit], x + size * 0.68, y + label/2 + 1, size, colors[g.suit]);
    text(g.count, g.x + size * 0.55, y + label/2 + 1, size, '#fff4d8');
  }

  function health(e, focus) {
    if (!e.max) return;
    const selected = e.id === focus;
    const bh = small ? 12 : 17;
    const mark = e.progress >= Siege.PUSH_LINE ? bh - 1 : 0;
    const bw = selected ? (small ? 37 : 66) : e.barWidth;
    const x = Math.round(e.x - bw / 2);
    const y = Math.round(e.row ? Math.max(top, e.bottom - e.height - bh - 2) : floor - bh - e.lift);
    e.bar = { x, y, bw, bh };
    if (selected) {
      ctx.fillStyle = '#ffde76';
      ctx.fillRect(x - 2, y - 2, bw + 4, bh + 4);
      if (y > top + bh + 4) text('▼', e.x, Math.max(top + bh/2, Math.min(e.bottom - e.height, y) - bh/2 - 3), bh, '#ffdf76', 3);
    }
    ctx.fillStyle = '#23172f';
    ctx.fillRect(x, y, bw, bh);
    if (mark) {
      // 밀기 가능 여부는 화면에서 줄 세운 좌표가 아니라 엔진의 실제 거리로 판정한다.
      ctx.fillStyle = e.progress >= 1 ? '#ff475c' : '#58ffdb';
      ctx.beginPath();
      ctx.moveTo(x + 1, y + bh / 2);
      ctx.lineTo(x + mark - 1, y + 1);
      ctx.lineTo(x + mark - 1, y + bh - 1);
      ctx.fill();
    }
    ctx.fillStyle = e.kind === 'dragon' ? '#c253cc' : '#e85862';
    ctx.fillRect(x + mark + 2, y + 2, Math.max(1, Math.round((bw - mark - 4) * e.hp / e.max)), bh - 4);
    if (bw - mark >= (small ? 20 : 36))
      text(e.hp, e.x + mark / 2, y + bh/2 + 0.5, small ? (bw - mark < 23 ? 10 : 11) : 15, '#fff8e7', 2);
  }

  function animate(id, anim, duration) {
    actions.set(id, { anim, duration, at: clock });
  }

  function effect(key, x, y, width, duration, value, color, targetId) {
    // 여러 부대가 동시에 때린 한 대상에는 합산한 숫자를 한 번만 표시한다.
    if (value) {
      const sum = effects.find(f => f.value && f.targetId === targetId && clock - f.at < 0.085);
      if (sum) {
        sum.value += value;
        if (sum.color !== color) sum.color = '#ffe397';
        return;
      }
    }
    effects.push({ key, x: x/w, y: y/h, width, duration, value, color, targetId, at: clock });
  }

  function eventsForFrame(events, allies, previous) {
    for (const ev of events) {
      if (ev.type === 'summon') {
        for (const suit of new Set(ev.units.map(u => u.suit))) {
          const a = allies[suit];
          if (a) effect('level-up', a.x, a.y, 100, 0.65);
        }
      } else if (ev.type === 'hurt') {
        const front = fighters.find(e => e.id === ev.id) ||
          fighters.reduce((a, b) => a && a.x >= b.x ? a : b, null);
        if (front) animate(front.id, 'attack', 0.35);
        effect('guard-crush-shatter', fort + (w-fort) * 0.47, h * 0.63, 164, 0.53, ev.damage, '#ff8899');
      } else if (ev.type === 'hit') {
        const a = allies[ev.suit];
        const e = fighters.find(f => f.id === ev.id) || previous.find(f => f.id === ev.id)
          || box(ev.kind, 70*unit + (gate - 139*unit)*ev.x, floor - label, 110*unit, 92*unit);
        if (ev.kill) {
          fallen.push({ ...e, death: { anim: 'death', duration: 0.48, at: clock } });
          rows.delete(ev.id);
        } else animate(e.id, 'hit', 0.17);
        if (a) {
          const id = 'hero' + a.suit;
          if (!actions.has(id)) {
            animate(id, 'attack', 0.38);
            if (a.suit === 1 && a.tier >= 3) effect('phoenix-burst', a.x, a.y, 144, 0.63);
          }
          effects.push({ from: a.x/w, fromY: a.y/h, x: e.x/w, y: e.y/h,
            color: colors[a.suit], duration: 0.19, at: clock });
        }
        const manual = ev.suit === -1;
        const heavy = manual || ev.kill || a?.tier >= 3;
        const key = manual ? 'crit-hit' : (heavy ? finishers : impacts)[ev.suit];
        effect(key, e.x, e.y, heavy ? 140 : 108, heavy ? 0.45 : 0.31,
          ev.damage, manual ? '#fff190' : colors[ev.suit], ev.id);
      }
    }
  }

  function pushWave(ev) {
    if (!ev.pushed || reduced.matches) return;
    let left = gate;
    for (const e of fighters) {
      // 뒤쪽 적이 새 자리에 먼저 순간이동해 피격 대상을 가리지 않게 한다.
      const pushed = ev.pushedIds ? ev.pushedIds.includes(e.id) : e.progress >= Siege.PUSH_LINE;
      pushes.set(e.id, { at: clock, from: e.normalX, pushed });
      if (!pushed) continue;
      left = Math.min(left, e.x);
      animate(e.id, 'hit', 0.22);
    }
    effects.push({ wave: true, to: Math.max(0, left - 148 * unit) / w, duration: 0.32, at: clock });
  }

  function drawEffect(f) {
    const t = (clock - f.at) / f.duration;
    if (f.wave) {
      const image = sheets['wind-slash-wave'];
      if (!image.naturalWidth) return;
      const [fw, fh, cols, count] = atlas.fx['wind-slash-wave'];
      const i = 2 + Math.floor(t * (count - 2));
      const x = gate + (f.to * w - gate) * (1 - (1 - t) ** 2);
      ctx.save();
      ctx.translate(x, (top + floor) * 0.5);
      ctx.scale(-1, 1);
      ctx.drawImage(image, i%cols * fw, Math.floor(i/cols)*fh, fw, fh,
        -113 * unit, -86 * unit, 226 * unit, 172 * unit);
      ctx.restore();
      return;
    }
    const x = f.x * w, y = f.y * h;
    if (f.from != null) {
      if (reduced.matches) return;
      const dx = f.from * w - x, dy = f.fromY * h - y;
      const tail = 1 - t, head = Math.max(0, 0.64 - t * 2);
      ctx.strokeStyle = f.color;
      ctx.lineWidth = 3 * unit;
      ctx.globalAlpha = 0.8 * tail;
      ctx.beginPath();
      ctx.moveTo(x + dx*tail, y + dy*tail);
      ctx.lineTo(x + dx*head, y + dy*head);
      ctx.stroke();
      ctx.globalAlpha = 1;
      return;
    }
    const image = sheets[f.key];
    if (!image.naturalWidth || (reduced.matches && t > 0.3)) return;
    const [fw, fh, cols, n] = atlas.fx[f.key];
    const i = Math.floor(t * n);
    const scale = Math.min(f.width / fw, 178 / fh) * unit;
    ctx.drawImage(image, i%cols * fw, Math.floor(i/cols)*fh, fw, fh,
      x - fw*scale/2, y - fh*scale/2, fw*scale, fh*scale);
  }

  function damage(f) {
    const age = clock - f.at;
    const rise = reduced.matches ? 0 : 43 * Math.min(1, age / 0.48);
    const size = small ? (fighters.length >= 7 ? 12 : 14) : 24;
    const y = Math.max(top + (small ? 41 : 54), f.y*h - (16 + rise)*unit);
    ctx.globalAlpha = clamp((0.64 - age) * 6, 0, 1);
    text('−' + f.value, f.x*w, y, size, f.color, small ? 2.5 : 4);
    ctx.globalAlpha = 1;
  }

  function render(s, events = [], dt = 0) {
    if (!resize()) return;
    if (wave !== s.wave || (s.phase === 'ready' && phase !== 'ready')) {
      fighters = []; effects = []; fallen = []; rows.clear(); actions.clear(); pushes.clear();
    }
    wave = s.wave;
    phase = s.phase;
    clock += dt;
    for (const [id, a] of actions) if (clock - a.at >= a.duration) actions.delete(id);
    for (const [id, push] of pushes) if (clock - push.at >= 0.22) pushes.delete(id);
    effects = effects.filter(f => clock - f.at < (f.value ? 0.64 : f.duration));
    fallen = fallen.filter(a => clock - a.death.at < a.death.duration);
    const allies = army(s.army);
    const previous = fighters;
    for (const ev of events) if (ev.type === 'summon') pushWave(ev);
    fighters = enemies(s);
    eventsForFrame(events, allies, previous);
    ctx.clearRect(0, 0, w, h);
    fallen.forEach(a => actor(a));
    fighters.forEach(a => actor(a));
    allies.forEach(a => actor(a, true));
    for (const f of effects) if (clock - f.at < f.duration) drawEffect(f);
    for (const f of effects) if (f.value) damage(f);
    allies.forEach(badge);
    for (const e of fighters) if (e.id !== s.focus) health(e, s.focus);
    const focus = fighters.find(e => e.id === s.focus);
    if (focus) health(focus, s.focus);
  }

  function target(clientX, clientY) {
    const rect = field.getBoundingClientRect();
    const x = (clientX - rect.left) * w / rect.width;
    const y = (clientY - rect.top) * h / rect.height;
    if (x < 0 || x > gate || y < top || y > floor) return null;
    let best = Infinity, id = null;
    for (const e of fighters) {
      if (e.id == null) continue;
      const dx = (x-e.x) / Math.max(22, e.width/2);
      const dy = (y-e.y) / Math.max(22, e.height/2);
      const b = e.bar;
      const bar = b && x >= b.x && x < b.x+b.bw && y >= b.y && y < b.y+b.bh;
      if (!bar && (Math.abs(dx) > 1.05 || Math.abs(dy) > 1.05)) continue;
      const score = bar ? Math.abs(dx) * 0.1 : 1 + dx*dx + dy*dy;
      if (score <= best) { best = score; id = e.id; }
    }
    return id;
  }

  return { render, target };
})();
