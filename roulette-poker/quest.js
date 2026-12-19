/* 원정 전투. 카드 번호는 52칸 룰렛에서의 위치다. 숫자와 무늬가 동시에 한 칸씩 바뀐다. */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.Quest = api;
})(globalThis, function () {
  'use strict';

  const NAMES = ['하이카드', '원페어', '투페어', '트리플', '스트레이트', '플러시', '풀하우스', '포카드', '스트레이트 플러시'];
  const MONSTERS = { hatch: '꼬마 용', wyvern: '비룡', mage: '해골 사제', iron: '갑옷 거인', dragon: '흑룡', shade: '그림자 새' };
  // 위에서부터 [종류, 체력, 행동까지 회전 수, 결계 피해]. 시전자는 돌파 대신 주문을 쓴다.
  const WAVES = [
    [['hatch', 2, 2, 1], ['wyvern', 4, 3, 1], ['hatch', 3, 1, 1]],
    [['wyvern', 5, 1, 1], ['mage', 5, 1, 2]],
    [['iron', 14, 2, 2]],
    [['shade', 4, 1, 1], ['mage', 5, 1, 2], ['shade', 6, 2, 1]],
    [['hatch', 3, 1, 1], ['dragon', 16, 3, 3], ['hatch', 3, 2, 1]],
  ];

  function casting(e) {
    return e.dist === 1 && (e.kind === 'mage' || e.kind === 'dragon');
  }

  function enemies(wave) {
    return WAVES[wave - 1].map(([kind, hp, dist, damage], id) => {
      const e = { id, kind, name: MONSTERS[kind], hp, max: hp, dist, damage };
      e.casts = casting(e);
      return e;
    });
  }

  function newRun(veteran = false, rng = Math.random) {
    return {
      wave: 1, turn: 0, hp: 5, skill: null, level: 0,
      pin: !!veteran && rng() < 0.25, held: null,
      enemies: enemies(1), phase: 'ready', hand: [],
    };
  }

  // 공개 도중의 페어도 판정한다. 키커는 합동기에 참가하지 않는다.
  function evaluate(cards) {
    const groups = new Map();
    const all = cards.map((card, i) => {
      const rank = card % 13;
      if (!groups.has(rank)) groups.set(rank, []);
      groups.get(rank).push(i);
      return i;
    });
    const byCount = [...groups.values()].sort((a, b) => b.length - a.length);
    const first = byCount[0] || [], second = byCount[1] || [];
    const result = (grade, indices) => ({ grade, name: NAMES[grade], indices });
    if (first.length === 4) return result(7, first);
    if (first.length === 3) return second.length === 2 ? result(6, all) : result(3, first);
    if (first.length === 2) return second.length === 2 ? result(2, first.concat(second)) : result(1, first);
    if (cards.length === 5) {
      const flush = cards.every(c => c % 4 === cards[0] % 4);
      const lowAce = groups.has(12) && groups.has(0);
      const rank = i => lowAce && cards[i] % 13 === 12 ? -1 : cards[i] % 13;
      const ordered = all.slice().sort((a, b) => rank(a) - rank(b));
      if (rank(ordered[4]) - rank(ordered[0]) === 4) return result(flush ? 8 : 4, ordered);
      if (flush) return result(5, all);
    }
    return result(0, []);
  }

  function draw(held, rng) {
    const deck = Array.from({ length: 52 }, (_, i) => i);
    const cards = held == null ? [] : deck.splice(held, 1);
    while (cards.length < 5) cards.push(deck.splice(Math.floor(rng() * deck.length), 1)[0]);
    return cards;
  }

  function closest(s) {
    let front = null;
    for (const e of s.enemies) {
      if (e.hp > 0 && (!front || e.dist < front.dist || (e.dist === front.dist && e.id < front.id))) front = e;
    }
    return front;
  }

  function target(s) {
    return closest(s)?.id ?? null;
  }

  function spin(s, targetId = null, rng = Math.random) {
    if (s.phase !== 'ready') return null;
    const cards = draw(s.held, rng);
    s.hand = cards.slice();
    s.held = null;
    s.turn++;
    const combo = evaluate(cards);
    const events = [], canceled = new Set();
    const living = () => s.enemies.filter(e => e.hp > 0);
    const focus = () => s.enemies.find(e => e.hp > 0 && e.id === targetId) || closest(s);
    let kills = 0;

    function attack(type, index, suit, indices, targets, damage, effect) {
      const hits = [];
      for (const enemy of targets) {
        if (!enemy || enemy.hp <= 0) continue;
        const dmg = Math.min(damage, enemy.hp);
        enemy.hp -= dmg;
        const hit = { id: enemy.id, dmg, hp: enemy.hp };
        if (!enemy.hp) {
          enemy.casts = false;
          kills++;
        } else if (effect === 'cancel' && enemy.casts) {
          canceled.add(enemy.id);
          hit.cancel = true;
        } else if (effect === 'push' && !['mage', 'dragon', 'iron'].includes(enemy.kind)) {
          enemy.dist++;
          hit.push = true;
        }
        hits.push(hit);
      }
      events.push({ type, index, suit, indices, hits });
    }

    for (let i = 0; i < cards.length; i++) {
      attack('base', i, cards[i] % 4, [i], [focus()], 1);
    }
    for (const i of combo.indices) {
      if (!closest(s)) break;
      const suit = cards[i] % 4;
      const strike = (targets, damage, effect) => attack('combo', i, suit, combo.indices, targets, damage, effect);
      if (suit === 0) strike([focus()], 2);
      if (suit === 1) strike(living(), 1);
      if (suit === 2) {
        const caster = living().find(e => e.casts && !canceled.has(e.id));
        strike([caster || focus()], 1, caster ? 'cancel' : null);
      }
      if (suit === 3) {
        const front = closest(s).dist;
        strike(living().filter(e => e.dist === front), 1, 'push');
      }
    }
    if (s.skill && closest(s)) {
      const ru = s.skill === 'ru', suit = ru ? 1 : 0;
      const indices = cards.map((_, i) => i).filter(i => cards[i] % 4 === suit);
      if (indices.length >= 2) {
        const strike = (targets, damage) => attack('skill', indices[1], suit, indices, targets, damage);
        const first = focus();
        strike(ru ? living() : [first], ru ? 1 : 3);
        // 불씨는 이번 회전의 처치에, 도약은 렌의 기술로 처치한 대상에 반응한다.
        if (s.level === 2 && closest(s)) {
          if (ru && kills) strike(living(), 1);
          if (!ru && !first.hp) strike([focus()], 2);
        }
      }
    }

    for (const e of living()) {
      if (canceled.has(e.id)) continue;
      if (e.dist > 1) {
        e.dist--;
        e.casts = casting(e);
        continue;
      }
      const dmg = Math.min(s.hp, e.damage);
      s.hp -= dmg;
      if (!e.casts) {
        e.dist = 0;
        e.hp = 0;
      }
      events.push({ type: 'enemy', id: e.id, dmg, hp: s.hp });
      if (!s.hp) break;
    }
    if (!s.hp) s.phase = 'lost';
    else if (!closest(s)) s.phase = s.wave === 5 ? 'won' : 'clear';
    return { cards, ...combo, events };
  }

  function next(s, skill = null, rng = Math.random) {
    if (s.phase !== 'clear' || s.wave >= 5) return false;
    if (s.wave === 1) {
      if (skill !== 'ru' && skill !== 'ren') return false;
      s.skill = skill;
      s.level = 1;
    } else if (s.wave === 3) s.level = 2;
    s.enemies = enemies(++s.wave);
    s.turn = 0;
    s.hand = [];
    s.phase = 'ready';
    return true;
  }

  function hold(s, index) {
    if (!s.pin || s.held != null || !['ready', 'clear'].includes(s.phase) ||
        !Number.isInteger(index) || index < 0 || index >= s.hand.length) return false;
    s.held = s.hand[index];
    s.pin = false;
    return true;
  }

  return { newRun, evaluate, spin, next, hold, target };
});
