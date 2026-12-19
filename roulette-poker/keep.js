/* 수정 방어전. 계획 시간에는 소환만 진행하고, 전투 시간에는 배치를 고정한다. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./siege.js'));
  else root.Keep = factory(root.Siege);
})(globalThis, function (Siege) {
  'use strict';

  const { ODDS, TIERS, COOLDOWN } = Siege;
  const SUMMON = 1.4, HZ = 30;
  const STRENGTH = [1, 1.3, 1.75, 2.35, 3];
  const RANGES = [150, 174, 210, 190];
  const DIR = [[0, -1], [1, 0], [0, 1], [-1, 0]];
  const EDGE = [282, 426, 282, 426], STOP = [124, 94, 88, 94];
  const CX = 464, CY = 336;

  // x는 적에게는 경로 진행도, 용병에게는 928×672 지도상의 가로 좌표다.
  function point(e) {
    const [dx, dy] = DIR[e.lane];
    const d = EDGE[e.lane] - (EDGE[e.lane] - STOP[e.lane]) * e.x;
    const side = e.offset ?? 0;
    return { x: CX + dx * d - dy * side, y: CY + dy * d + dx * side };
  }

  const range = u => RANGES[u.suit];
  const WAVES = [
    { mana: 3, duration: 14, forecast: [7, 3, 0, 0], hp: 60 },
    { mana: 3, duration: 16, forecast: [2, 0, 5, 7], hp: 95 },
    { mana: 4, duration: 18, forecast: [3, 5, 8, 4], hp: 130 },
    { mana: 4, duration: 20, forecast: [7, 10, 4, 5], hp: 163 },
    { mana: 5, duration: 22, forecast: [13, 6, 5, 8], hp: 195, bossLane: 0 },
  ];
  // 체력 계수, 이동 속도, 수정 피해, 공격 간격.
  const ENEMY = {
    hatch:  [0.72, 0.124, 3, 1.4], // 고블린
    wyvern: [1.05, 0.156, 5, 1.5], // 해골
    shade:  [0.65, 0.200, 4, 1.2], // 유령
    mage:   [0.86, 0.110, 9, 1.6], // 주술사
    iron:   [2.35, 0.084, 10, 2],  // 트롤
    dragon: [6, 0.092, 18, 1.8],   // 저주받은 기사
  };
  const ORDER = ['hatch', 'wyvern', 'hatch', 'mage', 'shade', 'iron', 'wyvern', 'hatch'];

  function schedule(wave) {
    const w = WAVES[wave - 1], list = [];
    const main = Math.max(...w.forecast);
    w.forecast.forEach((count, lane) => {
      for (let i = 0; i < count; i++) {
        let kind = ORDER[i % ORDER.length];
        if (wave < 3 && kind === 'iron') kind = 'hatch';
        if (wave === 1 && ['mage', 'shade'].includes(kind)) kind = 'hatch';
        if (lane === w.bossLane && i === 4) kind = 'dragon';
        const [scale, speed, damage, interval] = ENEMY[kind];
        const hp = Math.round(w.hp * scale);
        // 주공은 시작부터 끝까지 이어지고 다른 길에서는 엇갈려 등장한다.
        const t = count === main ? i / (count - 1) : (i + 0.5) / count;
        const at = Math.round(HZ * w.duration * t);
        const offset = [0, 22, -22, 11, -11][i % 5];
        list.push({ at, kind, lane, hp, max: hp, x: 0, offset, speed, damage, interval, slow: 0, wait: 0.5 });
      }
    });
    list.sort((a, b) => a.at - b.at);
    list.forEach((e, i) => { e.id = wave * 100 + i; });
    return list;
  }

  function prepare(s, wave) {
    const w = WAVES[wave - 1], queue = schedule(wave);
    Object.assign(s, {
      wave, phase: 'plan', budget: w.mana, mana: w.mana, duration: w.duration,
      forecast: w.forecast.slice(), bossLane: w.bossLane ?? -1, total: queue.length,
      enemies: [], queue, spawned: 0, kills: 0, focus: null, cooldown: 0, time: 0,
      ticks: 0, fraction: 0, pending: null, summonIn: 0, choices: [], volleys: [],
    });
    return s;
  }

  function newRun() {
    return prepare({
      hp: 100, maxHp: 100, deck: Array.from({ length: 52 }, (_, i) => i),
      army: [], strength: [0, 0, 0, 0], bonus: [1, 1, 1, 1], power: 40, events: [],
    }, 1);
  }

  function roll(s, rng = Math.random) {
    if (s.phase !== 'plan' || s.pending || s.mana <= 0) return null;
    // 기존 룰렛의 비복원 추첨과 직업·희귀도 판정만 별도 상태에서 실행한다.
    const r = Siege.roll({ phase: 'battle', mana: s.mana, deck: s.deck }, rng);
    r.units.forEach((unit, i) => {
      unit.id = s.army.length + i + 1;
      unit.x = unit.y = null;
    });
    s.pending = r;
    s.mana--;
    s.summonIn = SUMMON;
    return r;
  }

  function fits(army, unitId, x, y) {
    if (!Number.isFinite(x) || !Number.isFinite(y) || x < 24 || x > 904 || y < 24 || y > 648) return false;
    if ((x - CX) ** 2 + (y - CY) ** 2 < 70 ** 2) return false;
    return !army.some(u => u.id !== unitId && u.x !== null && Math.abs(x - u.x) < 48 && Math.abs(y - u.y) < 48);
  }

  function canPlace(s, unitId, x, y) {
    if (s.phase !== 'plan' || !s.army.some(u => u.id === unitId)) return false;
    return (x === null && y === null) || fits(s.army, unitId, x, y);
  }

  function place(s, unitId, x, y) {
    if (!canPlace(s, unitId, x, y)) return false;
    const unit = s.army.find(u => u.id === unitId);
    unit.x = x;
    unit.y = y;
    return true;
  }

  const weight = (s, u) => STRENGTH[u.tier] * s.bonus[u.suit];

  // 진입로 중앙을 비워 두고 길 옆의 원하는 지점부터 나선형으로 빈 곳을 찾는다.
  function suggest(placed, u, lane, count) {
    const dir = count % 2 ? 1 : -1;
    const depth = 0.52 + 0.15 * Math.sin(count * 1.67 + lane * 0.6);
    const center = point({ lane, x: depth });
    const aim = point({ lane, x: depth, offset: dir * (68 + (range(u) - 138) * 0.35) });
    let spare = null;
    for (let k = 0; k < 1800; k++) {
      const r = 15 * Math.sqrt(k), a = k * 2.399963 + u.id;
      const x = Math.round(aim.x + r * Math.cos(a)), y = Math.round(aim.y + r * Math.sin(a));
      if (Math.abs(x - CX) < 60 || Math.abs(y - CY) < 60 || !fits(placed, u.id, x, y)) continue;
      const pos = { id: u.id, x, y };
      if ((center.x - x) ** 2 + (center.y - y) ** 2 <= range(u) ** 2) return pos;
      if (!spare) spare = pos;
      if (r > range(u) + 100) break;
    }
    return spare;
  }

  function auto(s) {
    if (s.phase !== 'plan' || !s.army.length) return false;
    const demand = [0, 0, 0, 0], assigned = [0, 0, 0, 0], counts = [0, 0, 0, 0];
    for (const e of s.queue) demand[e.lane] += e.max * (0.7 + 2 * e.speed);
    const sorted = s.army.slice().sort((a, b) => weight(s, b) - weight(s, a) || a.id - b.id);
    const placed = [];
    for (const u of sorted) {
      const force = weight(s, u);
      const unmet = demand.map((need, i) => need / (assigned[i] + force * 0.5));
      const lane = unmet.indexOf(Math.max(...unmet));
      const pos = suggest(placed, u, lane, counts[lane]++);
      if (!pos) return false;
      placed.push(pos);
      assigned[lane] += force;
    }
    sorted.forEach((u, i) => { u.x = placed[i].x; u.y = placed[i].y; });
    return true;
  }

  function spawn(s) {
    while (s.spawned < s.total && s.queue[s.spawned].at <= s.ticks) {
      s.enemies.push({ ...s.queue[s.spawned++] });
    }
  }

  function start(s) {
    if (s.phase !== 'plan' || s.pending || s.mana === s.budget ||
        !s.army.length || s.army.some(u => !fits(s.army, u.id, u.x, u.y))) return false;
    s.mana = 0;
    s.phase = 'battle';
    // 용병별로 독립 사격한다. 한 초 동안 발사 시점만 분산한다.
    s.volleys = Array.from({ length: HZ }, () => []);
    for (const u of s.army) s.volleys[((u.id - 1) * 13) % HZ].push(u);
    spawn(s);
    return true;
  }

  function hit(s, e, unitId, suit, amount) {
    const damage = Math.min(e.hp, Math.max(1, Math.round(amount)));
    e.hp -= damage;
    const kill = e.hp === 0;
    if (kill) {
      s.kills++;
      if (s.focus === e.id) s.focus = null;
      s.enemies.splice(s.enemies.indexOf(e), 1);
    }
    s.events.push({ type: 'hit', id: e.id, kind: e.kind, lane: e.lane, x: e.x, offset: e.offset, unitId, suit, damage, kill });
  }

  function reaches(u, enemy) {
    const p = point(enemy);
    return (p.x - u.x) ** 2 + (p.y - u.y) ** 2 <= range(u) ** 2;
  }

  function volley(s, u) {
    let target = null;
    for (const e of s.enemies) {
      if (!reaches(u, e)) continue;
      if (e.id === s.focus) { target = e; break; }
      if (!target || e.x > target.x) target = e;
    }
    if (!target) return;
    const suit = u.suit, damage = 5 * weight(s, u);
    hit(s, target, u.id, suit, damage * (suit === 0 ? 1.4 : 1));
    if (suit === 3) target.slow = 0.9;
    if (suit !== 1 && suit !== 2) return;
    const center = point(target), dx = center.x - u.x, dy = center.y - u.y;
    const dist = Math.hypot(dx, dy);
    const extras = [];
    for (const e of s.enemies) {
      if (e === target || !reaches(u, e)) continue;
      const p = point(e), x = p.x - center.x, y = p.y - center.y;
      // 폭발은 원형, 관통은 발사 방향으로 표적 뒤의 좁은 통로를 친다.
      if (suit === 1 ? x * x + y * y > 64 ** 2 :
        !dist || x * dx + y * dy < 0 || Math.abs(dx * y - dy * x) > 26 * dist) continue;
      extras.push({ e, distance: x * x + y * y });
    }
    extras.sort((a, b) => a.distance - b.distance);
    for (const { e } of extras.slice(0, 2)) hit(s, e, u.id, suit, damage * (suit === 1 ? 0.5 : 0.35));
  }

  function finish(s) {
    if (s.kills !== s.total) return;
    if (s.wave === WAVES.length) {
      s.phase = 'won';
      return;
    }
    s.phase = 'choice';
    const first = s.deck[0] % 13 + 2;
    const suit = s.strength.indexOf(Math.max(...s.strength));
    const heal = Math.min(30, s.maxHp - s.hp);
    s.choices = [
      { id: 'compress', title: '덱 압축', desc: `${first}·${first + 1} 전부 제거 · ${s.deck.length} → ${s.deck.length - 8}장` },
      { id: 'boost', suit, title: '♠♥♦♣'[suit] + ' 부대 강화', desc: '이번 원정 동안 부대 공격력 +30%' },
      heal ? { id: 'repair', title: '수정 복구', desc: `수정 체력 +${heal} · ${s.hp} → ${s.hp + heal}` }
        : { id: 'support', title: '포격 강화', desc: `포격 피해 ${s.power} → ${s.power + 25}` },
    ];
  }

  function strike(s, id) {
    if (s.phase !== 'battle') return false;
    const e = s.enemies.find(e => e.id === id);
    if (!e) return false;
    s.focus = id;
    if (s.cooldown > 0) return false;
    s.cooldown = COOLDOWN;
    hit(s, e, -1, -1, s.power);
    finish(s);
    return true;
  }

  function choose(s, id) {
    if (s.phase !== 'choice') return false;
    const choice = s.choices.find(c => c.id === id);
    if (!choice) return false;
    if (id === 'compress') {
      const min = s.deck[0] % 13 + 2;
      s.deck = s.deck.filter(c => c % 13 >= min);
    }
    if (id === 'boost') s.bonus[choice.suit] += 0.3;
    if (id === 'support') s.power += 25;
    if (id === 'repair') s.hp = Math.min(s.maxHp, s.hp + 30);
    prepare(s, s.wave + 1);
    return true;
  }

  const tickDown = seconds => seconds <= 1 / HZ + 1e-9 ? 0 : seconds - 1 / HZ;
  function tick(s) {
    s.time = ++s.ticks / HZ;
    s.cooldown = tickDown(s.cooldown);
    spawn(s);
    for (const g of s.volleys[(s.ticks - 1) % HZ]) volley(s, g);
    for (const e of s.enemies) {
      e.x = Math.min(1, e.x + e.speed * (e.slow > 0 ? 0.55 : 1) / HZ);
      e.slow = tickDown(e.slow);
      if (e.x < 1) continue;
      e.wait = tickDown(e.wait);
      if (e.wait) continue;
      const damage = Math.min(s.hp, e.damage);
      s.hp -= damage;
      e.wait = e.interval;
      s.events.push({ type: 'hurt', id: e.id, lane: e.lane, damage });
      if (!s.hp) {
        s.phase = 'lost';
        return;
      }
    }
    finish(s);
  }

  function step(s, dt) {
    if (!Number.isFinite(dt) || dt <= 0) return false;
    if (s.phase === 'plan' && s.pending) {
      s.summonIn -= dt;
      if (s.summonIn <= 1e-9) {
        const { units } = s.pending;
        s.summonIn = 0;
        s.pending = null;
        s.army.push(...units);
        for (const u of units) s.strength[u.suit] += STRENGTH[u.tier];
        s.events.push({ type: 'summon', units });
      }
      return true;
    }
    if (s.phase !== 'battle') return false;
    s.fraction += dt * HZ;
    while (s.fraction >= 1 - 1e-9 && s.phase === 'battle') {
      s.fraction -= 1;
      tick(s);
    }
    return true;
  }

  return { TIERS, ODDS, COOLDOWN, SUMMON, newRun, roll, place, canPlace, range, point, auto, start, step, strike, choose };
});
