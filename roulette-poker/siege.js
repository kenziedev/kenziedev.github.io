/* 성 수비. 렌더링과 무관하게 초당 30번 전투를 진행한다. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./quest.js'));
  else root.Siege = factory(root.Quest);
})(globalThis, function (Quest) {
  'use strict';

  const TIERS = ['일반', '고급', '희귀', '에픽', '전설'];
  // 하이카드부터 스트레이트 플러시까지. 인원은 패마다, 희귀도는 병사마다 따로 추첨한다.
  const ODDS = [
    { count: [96, 3.7, 0.29, 0.01], tier: [78, 17, 4, 0.75, 0.25] },
    { count: [58, 36, 5.5, 0.5], tier: [55, 29, 12, 3, 1] },
    { count: [8, 64, 24, 4], tier: [31, 32, 25, 8, 4] },
    { count: [3, 36, 48, 13], tier: [17, 30, 30, 16, 7] },
    { count: [0, 23, 53, 24], tier: [10, 25, 33, 20, 12] },
    { count: [0, 16, 50, 34], tier: [5, 22, 34, 24, 15] },
    { count: [0, 8, 44, 48], tier: [2, 12, 33, 31, 22] },
    { count: [0, 1, 24, 75], tier: [0, 6, 22, 40, 32] },
    { count: [0, 0, 0, 100], tier: [0, 0, 10, 40, 50] },
  ];
  const STRENGTH = [1, 1.3, 1.75, 2.35, 3];
  const HZ = 30, COOLDOWN = 3, SUMMON = 1.6, PUSH_LINE = 0.70;
  const BOOST = 0.30, REPAIR = 30, SUPPORT = 25;
  const WAVES = [
    { mana: 3, duration: 14, total: 10, hp: 75 },
    { mana: 3, duration: 16, total: 14, hp: 122 },
    { mana: 4, duration: 18, total: 20, hp: 156 },
    { mana: 4, duration: 20, total: 26, hp: 195 },
    { mana: 5, duration: 22, total: 32, hp: 210 },
  ];
  // 체력 계수, 초당 이동 거리, 성 공격력, 공격 간격(초).
  const ENEMY = {
    hatch:  [0.72, 0.124, 3, 1.4],
    wyvern: [1.05, 0.156, 5, 1.5],
    shade:  [0.65, 0.200, 4, 1.2],
    mage:   [0.86, 0.110, 9, 1.6],
    iron:   [2.35, 0.084, 10, 2],
    dragon: [6, 0.092, 18, 1.8],
  };
  const FLOCK = ['hatch', 'hatch', 'wyvern', 'mage', 'shade', 'hatch', 'wyvern', 'iron'];

  function prepare(s, wave) {
    const w = WAVES[wave - 1];
    Object.assign(s, {
      wave, phase: 'ready', budget: w.mana, mana: w.mana, duration: w.duration, total: w.total,
      time: 0, ticks: 0, fraction: 0, spawned: 0, kills: 0, enemies: [], choices: [],
      focus: null, cooldown: 0, pending: null, summonIn: 0, timers: [0, 0, 0, 0],
    });
    return s;
  }

  function newRun() {
    return prepare({
      hp: 100, maxHp: 100, deck: Array.from({ length: 52 }, (_, i) => i),
      army: [], strength: [0, 0, 0, 0], bonus: [1, 1, 1, 1], power: 40, events: [],
    }, 1);
  }

  function weighted(weights, rng) {
    const x = rng() * 100;
    let sum = 0;
    for (let i = 0; i < weights.length; i++) {
      sum += weights[i];
      if (x < sum) return i;
    }
    return weights.length - 1;
  }

  function take(pool, rng) {
    return pool.splice(Math.floor(rng() * pool.length), 1)[0];
  }

  function recruit(cards, { grade, indices }, rng) {
    const { count, tier } = ODDS[grade];
    const n = 1 + weighted(count, rng);
    const source = indices.length ? indices : [0, 1, 2, 3, 4];
    const bag = [];
    return Array.from({ length: n }, () => {
      if (!bag.length) bag.push(...source);
      return { suit: cards[take(bag, rng)] % 4, tier: weighted(tier, rng) };
    });
  }

  function roll(s, rng = Math.random) {
    if (s.pending || s.mana <= 0 || !['ready', 'battle'].includes(s.phase)) return null;
    const pool = s.deck.slice();
    const cards = Array.from({ length: 5 }, () => take(pool, rng));
    const hand = Quest.evaluate(cards);
    s.pending = { cards, ...hand, units: recruit(cards, hand, rng) };
    s.mana--;
    s.summonIn = SUMMON;
    if (s.phase === 'ready') {
      s.phase = 'battle';
      spawn(s);
    }
    return s.pending;
  }

  function spawn(s) {
    const i = s.spawned++;
    let kind = FLOCK[i % FLOCK.length];
    if (s.wave === 1 && ['mage', 'iron', 'shade'].includes(kind)) kind = 'hatch';
    if (s.wave === 2 && kind === 'iron') kind = 'wyvern';
    if (s.wave === 5 && i === 16) kind = 'dragon';
    const [scale, speed, damage, interval] = ENEMY[kind];
    const hp = Math.round(WAVES[s.wave - 1].hp * scale);
    s.enemies.push({
      id: s.wave * 100 + i, kind, hp, max: hp, x: 0, speed, damage, interval, slow: 0, wait: 0.5,
    });
  }

  // 마지막 웨이브는 초반에 무리가 한꺼번에 달려들고, 흑룡 뒤로도 증원이 이어진다.
  function arrival(s) {
    const fraction = s.spawned / (s.total - 1);
    if (s.wave !== 5) return s.duration * fraction;
    return s.duration * (fraction < 0.5 ? 0.48 * fraction : 1 - 1.52 * (1 - fraction));
  }

  function hit(s, e, suit, amount) {
    const damage = Math.min(e.hp, Math.round(amount));
    e.hp -= damage;
    const kill = e.hp === 0;
    if (kill) {
      s.kills++;
      if (s.focus === e.id) s.focus = null;
      s.enemies.splice(s.enemies.indexOf(e), 1);
    }
    s.events.push({ type: 'hit', id: e.id, kind: e.kind, x: e.x, suit, damage, kill });
  }

  function volley(s, suit) {
    const target = s.enemies.find(e => e.id === s.focus) ||
      s.enemies.reduce((a, b) => b.x > a.x ? b : a);
    const damage = 5 * s.strength[suit] * s.bonus[suit];
    hit(s, target, suit, damage * (suit === 0 ? 1.4 : 1));
    if (suit === 3) target.slow = 0.9;
    if (suit === 1 || suit === 2) {
      // 불새는 목표 주변의 두 적, 창은 목표 뒤쪽의 두 적을 가까운 순으로 친다.
      const others = s.enemies.filter(e => e !== target &&
        (suit === 1 ? Math.abs(e.x - target.x) <= 0.13 : e.x <= target.x));
      others.sort((a, b) => Math.abs(a.x - target.x) - Math.abs(b.x - target.x));
      for (const e of others.slice(0, 2)) hit(s, e, suit, damage * (suit === 1 ? 0.5 : 0.35));
    }
  }

  function offer(s) {
    const first = s.deck[0] % 13;
    const suit = s.strength.indexOf(Math.max(...s.strength));
    const heal = Math.min(REPAIR, s.maxHp - s.hp);
    return [
      { id: 'compress', title: '덱 압축', desc: `${first + 2}·${first + 3} 전부 제거 · ${s.deck.length} → ${s.deck.length - 8}장` },
      { id: 'boost', suit, title: '♠♥♦♣'[suit] + ' 부대 강화', desc: `이번 원정 동안 부대 공격력 +${BOOST * 100}%` },
      heal ? { id: 'repair', title: '성 수리', desc: `성 체력 +${heal} · ${s.hp} → ${s.hp + heal}` }
        : { id: 'support', title: '지원 강화', desc: `지원 공격 피해 ${s.power} → ${s.power + SUPPORT}` },
    ];
  }

  function checkEnd(s) {
    if (s.kills !== s.total || s.pending) return;
    if (s.wave === WAVES.length) s.phase = 'won';
    else {
      s.phase = 'choice';
      s.choices = offer(s);
    }
  }

  function strike(s, enemyId) {
    if (s.phase !== 'battle') return false;
    const e = s.enemies.find(e => e.id === enemyId);
    if (!e) return false;
    s.focus = e.id;
    if (s.cooldown > 0) return false;
    s.cooldown = COOLDOWN;
    hit(s, e, -1, s.power);
    checkEnd(s);
    return true;
  }

  function choose(s, choiceId) {
    if (s.phase !== 'choice') return false;
    const choice = s.choices.find(c => c.id === choiceId);
    if (!choice) return false;
    if (choiceId === 'compress') {
      const min = s.deck[0] % 13 + 2;
      s.deck = s.deck.filter(c => c % 13 >= min);
    }
    if (choiceId === 'boost') s.bonus[choice.suit] += BOOST;
    if (choiceId === 'repair') s.hp = Math.min(s.maxHp, s.hp + REPAIR);
    if (choiceId === 'support') s.power += SUPPORT;
    prepare(s, s.wave + 1);
    return true;
  }

  const tickDown = seconds => seconds <= 1 / HZ + 1e-9 ? 0 : seconds - 1 / HZ;

  function tick(s) {
    s.time = ++s.ticks / HZ;
    s.cooldown = tickDown(s.cooldown);
    if (s.pending) {
      s.summonIn = tickDown(s.summonIn);
      if (!s.summonIn) {
        const units = s.pending.units;
        s.pending = null;
        s.army.push(...units);
        for (const u of units) s.strength[u.suit] += STRENGTH[u.tier];
        // 회전을 누른 때가 아니라 용병이 도착하는 순간의 위치로 판정한다.
        const distance = 0.20 + 0.05 * (units.length - 1);
        const pushedIds = [];
        for (const e of s.enemies) {
          if (e.x < PUSH_LINE) continue;
          const heavy = e.kind === 'iron' || e.kind === 'dragon';
          e.x -= heavy ? distance / 2 : distance;
          // 성 공격을 다시 준비한다. 이동 중에는 공격 대기 시간이 흐르지 않는다.
          e.wait = e.interval;
          pushedIds.push(e.id);
        }
        s.events.push({ type: 'summon', units, pushed: pushedIds.length, pushedIds });
      }
    }
    if (s.spawned < s.total && s.time >= arrival(s)) spawn(s);
    for (let suit = 0; suit < 4; suit++) {
      s.timers[suit] = tickDown(s.timers[suit]);
      if (s.timers[suit] || !s.strength[suit] || !s.enemies.length) continue;
      volley(s, suit);
      s.timers[suit] = 1;
    }
    for (const e of s.enemies) {
      e.x = Math.min(1, e.x + e.speed * (e.slow > 0 ? 0.55 : 1) / HZ);
      e.slow = tickDown(e.slow);
      if (e.x < 1) continue;
      e.wait = tickDown(e.wait);
      if (e.wait > 0) continue;
      const damage = Math.min(s.hp, e.damage);
      s.hp -= damage;
      e.wait = e.interval;
      s.events.push({ type: 'hurt', id: e.id, damage });
      if (!s.hp) {
        s.phase = 'lost';
        s.pending = null;
        s.summonIn = 0;
        return;
      }
    }
    checkEnd(s);
  }

  function step(s, dt) {
    if (s.phase !== 'battle' || !Number.isFinite(dt) || dt <= 0) return false;
    s.fraction += dt * HZ;
    while (s.fraction >= 1 - 1e-9 && s.phase === 'battle') {
      s.fraction -= 1;
      tick(s);
    }
    return true;
  }

  return { TIERS, ODDS, COOLDOWN, SUMMON, PUSH_LINE, newRun, roll, step, strike, choose };
});
