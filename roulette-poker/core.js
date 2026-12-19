/* core.js — 룰렛 포커 휠 빌더의 순수 게임 로직.
 * 화면 코드(game.js)와 시뮬레이션(sim/sim.js)이 같은 규칙을 쓰도록 한 파일에 모았다.
 * 브라우저에서는 window.Core, Node에서는 require('./core.js') 로 쓴다.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.Core = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  // ── 카드 ────────────────────────────────────────────────────────────
  // 표준 덱 52장. 초록 칸과 조커는 덱 크기와 배당의 기준에 포함하지 않는다.
  const RANKS = ['2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K', 'A'];
  const SUITS = [
    { key: 'S', sym: '♠', name: '스페이드', color: 'black' },
    { key: 'H', sym: '♥', name: '하트', color: 'red' },
    { key: 'D', sym: '♦', name: '다이아', color: 'red' },
    { key: 'C', sym: '♣', name: '클로버', color: 'black' },
  ];
  const DECK_SIZE = RANKS.length * SUITS.length;
  // 휠은 무늬별 네 구역(♠ ♥ ♣ ♦)이고, 구역 안에서는 2부터 A까지 차례로 놓인다.
  // 그래서 옆 칸은 같은 무늬의 이웃 숫자다. 밀기는 숫자를 한 칸 옮기는 도구가 된다.
  const WHEEL_SUIT_ORDER = [0, 1, 3, 2];

  // ── 족보 ────────────────────────────────────────────────────────────
  // 기본 배수가 낮은 것부터. 표준 덱에서는 풀하우스가 플러시보다 높다.
  const CATS = [
    { key: 'high', name: '하이카드', mult: 1 },
    { key: 'pair', name: '원페어', mult: 2 },
    { key: 'two', name: '투페어', mult: 3 },
    { key: 'trips', name: '트립스', mult: 5 },
    { key: 'straight', name: '스트레이트', mult: 8 },
    { key: 'flush', name: '플러시', mult: 12 },
    { key: 'full', name: '풀하우스', mult: 15 },
    { key: 'quads', name: '포카드', mult: 25 },
    { key: 'sflush', name: '스트레이트 플러시', mult: 50 },
    { key: 'five', name: '파이브카드', mult: 80 },
  ];
  const CAT = {};
  CATS.forEach((c, i) => { CAT[c.key] = i; });

  // A는 A-2-3-4-5와 10-J-Q-K-A 양쪽 끝에서만 쓴다.
  const STRAIGHT_WINDOWS = [
    [RANKS.indexOf('A'), 0, 1, 2, 3],
    ...Array.from({ length: RANKS.length - 4 }, (_, r) => [r, r + 1, r + 2, r + 3, r + 4]),
  ];
  // 족보 전수 계산과 봇 탐색에서 같은 창을 반복해서 읽으므로 랭크별 비트로도 보관한다.
  const STRAIGHT_MASKS = STRAIGHT_WINDOWS.map((win) => win.reduce((mask, r) => mask | (1 << r), 0));

  // ── 테이블(스테이지) ────────────────────────────────────────────────
  // limit: 한 스핀에 걸 수 있는 총액, seed: 매 판 팟에 미리 놓이는 칩,
  // target: 이 테이블에서 벌어야 하는 순수익, greens: 초록 칸 수.
  // rule 'nohigh': 하이카드로 끝나면 팟을 잃는다(배수 0).
  const TABLES = [
    { name: '골목 테이블', limit: 10, seed: 5, target: 150, greens: 1 },
    { name: '뒷방 테이블', limit: 20, seed: 10, target: 450, greens: 1 },
    { name: '카지노 플로어', limit: 40, seed: 20, target: 1300, greens: 2 },
    { name: '하이롤러 룸', limit: 80, seed: 40, target: 3600, greens: 2 },
    { name: '오너의 테이블', limit: 160, seed: 80, target: 10000, greens: 3, rule: 'nohigh' },
  ];
  // 테이블 규칙을 반영한 족보 배수.
  function tableMults(cfg, table) {
    const m = cfg.mults.slice();
    if (table.rule === 'nohigh') m[0] = 0;
    return m;
  }
  const START_CHIPS = 100;

  function newConfig() {
    return {
      spinsPerHand: 5,
      handsPerTable: 3,
      nudgesPerHand: 1,
      mults: CATS.map((c) => c.mult),
      payoutBonus: { color: 0, suit: 0, rank: 0 },
      insurance: false, // 판마다 처음으로 하나도 못 맞힌 스핀의 베팅을 돌려받는다
      goldSeeds: 3, // 황금 칸에 떨어지면 팟에 더해지는 칩 = 테이블 기본 팟 × goldSeeds
    };
  }

  // ── 휠 ──────────────────────────────────────────────────────────────
  let nextPocketId = 1;
  function cardPocket(rank, suit) {
    return { id: nextPocketId++, kind: 'card', rank, suit, sealed: false, gold: false };
  }
  function specialPocket(kind) {
    return { id: nextPocketId++, kind, rank: -1, suit: -1, sealed: false, gold: false };
  }

  function syncIds(wheel) {
    for (const p of wheel) if (p.id >= nextPocketId) nextPocketId = p.id + 1;
  }

  function makeWheel(greens) {
    const wheel = [];
    for (const s of WHEEL_SUIT_ORDER) {
      for (let r = 0; r < RANKS.length; r++) wheel.push(cardPocket(r, s));
    }
    setHouseCount(wheel, greens == null ? 1 : greens);
    return wheel;
  }

  function isHouse(p) { return p.kind === 'green' || p.kind === 'joker'; }

  // 초록 칸(조커로 바뀐 칸 포함)이 n개가 될 때까지, 기존 초록 칸에서 가장 먼 자리에 끼워 넣는다.
  function setHouseCount(wheel, n) {
    while (wheel.filter(isHouse).length < n) {
      const len = wheel.length;
      const houseIdx = [];
      wheel.forEach((p, i) => { if (isHouse(p)) houseIdx.push(i); });
      let at = 0;
      if (houseIdx.length) {
        let best = -1;
        for (let gap = 0; gap < len; gap++) {
          // gap: wheel[gap] 앞에 끼워 넣는 자리
          let d = Infinity;
          for (const h of houseIdx) {
            const cw = ((gap - h - 1) % len + len) % len; // h 다음 칸부터 gap 앞까지 사이의 칸 수
            const ccw = ((h - gap) % len + len) % len;
            d = Math.min(d, cw, ccw);
          }
          if (d > best) { best = d; at = gap; }
        }
      }
      wheel.splice(at, 0, specialPocket('green'));
    }
    return wheel;
  }

  const cardId = (rank, suit) => rank * 4 + suit;

  function isOpen(wheel, closed, i) {
    return !wheel[i].sealed && !closed.includes(i);
  }
  function openIndices(wheel, closed) {
    const out = [];
    for (let i = 0; i < wheel.length; i++) if (isOpen(wheel, closed, i)) out.push(i);
    return out;
  }

  // 지금 공이 들어갈 수 있는 카드별 칸 수. 같은 카드가 여러 칸이면 2 이상.
  function liveCards(wheel, closed) {
    const m = new Map();
    for (let i = 0; i < wheel.length; i++) {
      const p = wheel[i];
      if (p.kind !== 'card' || !isOpen(wheel, closed, i)) continue;
      const id = cardId(p.rank, p.suit);
      m.set(id, (m.get(id) || 0) + 1);
    }
    return m;
  }

  // ── 베팅 ────────────────────────────────────────────────────────────
  // 베팅은 세 가지 구역뿐이다: 색(red/black), 무늬(0~3), 숫자(랭크 0~12).
  function inArea(bet, rank, suit) {
    if (bet.type === 'color') return SUITS[suit].color === bet.key;
    if (bet.type === 'suit') return suit === bet.key;
    if (bet.type === 'rank') return rank === bet.key;
    return false;
  }

  // 구역 안에 살아 있는 카드 종류 수.
  function areaLiveCount(live, bet) {
    let n = 0;
    for (const id of live.keys()) if (inArea(bet, Math.floor(id / 4), id % 4)) n++;
    return n;
  }

  // 배당 = 52 ÷ (구역 안에 살아 있는 카드 종류 수) − 1. 살아 있는 카드가 없으면 걸 수 없다(null).
  function payoutFor(cfg, live, bet) {
    const n = areaLiveCount(live, bet);
    if (n === 0) return null;
    return DECK_SIZE / n - 1 + ((cfg.payoutBonus && cfg.payoutBonus[bet.type]) || 0);
  }

  // ── 스핀 ────────────────────────────────────────────────────────────
  function spin(wheel, closed, rng) {
    const open = openIndices(wheel, closed);
    return open[Math.floor((rng || Math.random)() * open.length)];
  }

  // 밀기: dir(+1 시계 방향, −1 반시계 방향)으로 가장 가까운 열린 칸.
  function neighbor(wheel, closed, idx, dir) {
    const len = wheel.length;
    for (let step = 1; step < len; step++) {
      const j = ((idx + dir * step) % len + len) % len;
      if (isOpen(wheel, closed, j)) return j;
    }
    return null;
  }

  function pocketItem(p) {
    if (p.kind === 'card') return { kind: 'card', rank: p.rank, suit: p.suit };
    if (p.kind === 'joker') return { kind: 'joker' };
    return { kind: 'blank' };
  }

  // 공이 idx 칸에 멈췄을 때의 정산. 상태는 바꾸지 않고 결과만 돌려준다.
  //  profit   : 팟에 더해지는 칩(맞힌 베팅의 수익 + 황금 칸 보너스)
  //  lost     : 잃은 원금
  //  refund   : 보험으로 돌려받는 칩
  function settle(cfg, table, wheel, closed, bets, idx, insuranceReady) {
    const p = wheel[idx];
    const live = liveCards(wheel, closed);
    const res = { item: pocketItem(p), profit: 0, lost: 0, refund: 0, gold: 0, wins: [], misses: [] };
    for (const bet of bets) {
      if (!bet.stake) continue;
      const pay = payoutFor(cfg, live, bet);
      const hit = p.kind === 'joker' ? pay != null : p.kind === 'card' && inArea(bet, p.rank, p.suit);
      if (hit) {
        const gain = Math.floor(bet.stake * pay + 1e-9);
        res.profit += gain;
        res.wins.push({ bet, pay, gain });
      } else {
        res.lost += bet.stake;
        res.misses.push({ bet });
      }
    }
    if (p.gold) {
      res.gold = Math.round(table.seed * cfg.goldSeeds);
      res.profit += res.gold;
    }
    if (cfg.insurance && insuranceReady && res.lost > 0 && res.wins.length === 0) {
      res.refund = res.lost;
    }
    return res;
  }

  // ── 족보 판정 ───────────────────────────────────────────────────────
  // items: {kind:'card',rank,suit} | {kind:'joker'}(와일드) | {kind:'blank'}(초록 칸에서 나온 꽝)
  // 다섯 장 이하의 묶음에서 만들 수 있는 족보를 모두 찾아 배수가 가장 높은 것을 고른다.
  function evalUpToFive(items, mults) {
    let w = 0;
    const cnt = new Array(RANKS.length).fill(0);
    let ranks = 0;
    let suit = -1, sameSuit = true, reals = 0;
    for (const it of items) {
      if (it.kind === 'joker') w++;
      else if (it.kind === 'card') {
        reals++;
        cnt[it.rank]++;
        ranks |= 1 << it.rank;
        if (suit === -1) suit = it.suit; else if (suit !== it.suit) sameSuit = false;
      }
    }
    const total = reals + w;
    let c1 = 0, c2 = 0, distinct = 0;
    for (const c of cnt) {
      if (c > 0) distinct++;
      if (c > c1) { c2 = c1; c1 = c; } else if (c > c2) c2 = c;
    }
    const need = (k, c) => Math.max(0, k - c);
    // 중복 랭크가 없고 실제 카드가 한 창에 다 들어가면 나머지는 조커로 채운다.
    const fits = total === 5 && distinct === reals && STRAIGHT_MASKS.some((mask) => (mask & ranks) === ranks);
    const made = [CAT.high];
    if (c1 + w >= 2) made.push(CAT.pair);
    if (total >= 4 && need(2, c1) + need(2, c2) <= w) made.push(CAT.two);
    if (c1 + w >= 3) made.push(CAT.trips);
    if (fits) made.push(CAT.straight);
    if (total === 5 && distinct <= 2 && need(3, c1) + need(2, c2) <= w) made.push(CAT.full);
    if (total === 5 && sameSuit) made.push(CAT.flush);
    if (c1 + w >= 4) made.push(CAT.quads);
    if (fits && sameSuit) made.push(CAT.sflush);
    if (c1 + w >= 5) made.push(CAT.five);
    let best = 0;
    for (const c of made) if (mults[c] > mults[best] || (mults[c] === mults[best] && c > best)) best = c;
    return best;
  }

  // 여섯 장 이상이면 가장 좋은 다섯 장을 고른다.
  function evaluate(items, mults) {
    mults = mults || CATS.map((c) => c.mult);
    if (items.length <= 5) {
      const cat = evalUpToFive(items, mults);
      return { cat, mult: mults[cat], name: CATS[cat].name, used: items.map((_, i) => i) };
    }
    let best = null;
    const n = items.length;
    const pick = [];
    (function rec(start) {
      if (pick.length === 5) {
        const cat = evalUpToFive(pick.map((i) => items[i]), mults);
        if (!best || mults[cat] > best.mult || (mults[cat] === best.mult && cat > best.cat)) {
          best = { cat, mult: mults[cat], name: CATS[cat].name, used: pick.slice() };
        }
        return;
      }
      for (let i = start; i < n; i++) { pick.push(i); rec(i + 1); pick.pop(); }
    })(0);
    return best;
  }

  // 공을 하나 확정할 때마다 호출한다. 빈칸도 한 자리를 차지하며, 이미 쓴 밀기와
  // 관계없이 세 번째 공에서만 하이카드 구제 기회를 준다.
  function nudgeBonus(items, cfg) {
    return items.length === 3 && evaluate(items, cfg.mults).cat === CAT.high ? 1 : 0;
  }

  // 아직 덜 모인 패가 플러시·스트레이트까지 몇 장 남았는지(화면 안내용).
  // 두 장 이하로 남았고 남은 스핀으로 채울 수 있을 때만 알려 준다.
  function draws(items, spinsPerHand) {
    const out = { flush: null, straight: null };
    const slotsLeft = spinsPerHand - items.length;
    if (slotsLeft <= 0) return out;
    const cards = items.filter((it) => it.kind === 'card');
    const w = items.filter((it) => it.kind === 'joker').length;
    const suitCnt = [0, 0, 0, 0];
    cards.forEach((c) => { suitCnt[c.suit]++; });
    let bs = 0;
    for (let x = 1; x < 4; x++) if (suitCnt[x] > suitCnt[bs]) bs = x;
    const fNeed = 5 - (suitCnt[bs] + w);
    if (fNeed >= 1 && fNeed <= 2 && fNeed <= slotsLeft) out.flush = { suit: bs, need: fNeed };
    const has = new Set(cards.map((c) => c.rank));
    let best = null;
    for (const win of STRAIGHT_WINDOWS) {
      const missing = win.filter((r) => !has.has(r));
      const need = missing.length - w;
      if (need < 1 || need > 2 || need > slotsLeft) continue;
      if (!best || need < best.need) best = { need, ranks: new Set(missing) };
      else if (need === best.need) missing.forEach((r) => best.ranks.add(r));
    }
    if (best) out.straight = { need: best.need, ranks: Array.from(best.ranks) };
    return out;
  }

  // ── 휠 개조(업그레이드) ─────────────────────────────────────────────
  // 각 업그레이드는 make(rng, state)로 구체적인 제안 한 장을 만들고, apply(state)로 적용한다.
  function shuffled(arr, rng) {
    const a = arr.slice();
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }
  const cardPockets = (wheel) => wheel.filter((p) => p.kind === 'card' && !p.sealed);

  const UPGRADES = [
    {
      key: 'dye', axis: '휠',
      make(rng, st) {
        const suit = Math.floor(rng() * 4);
        const pool = cardPockets(st.wheel).filter((p) => p.suit !== suit);
        if (pool.length < 4) return null;
        const ids = shuffled(pool, rng).slice(0, 4).map((p) => p.id);
        return {
          title: `${SUITS[suit].sym} 물들이기`,
          text: `다른 무늬 칸 4개가 ${SUITS[suit].sym}로 바뀝니다. ${SUITS[suit].sym} 베팅이 더 자주 맞고 플러시가 가까워집니다.`,
          data: { suit, ids },
        };
      },
      apply(st, d) { st.wheel.forEach((p) => { if (d.ids.includes(p.id)) p.suit = d.suit; }); },
    },
    {
      key: 'promote', axis: '휠',
      make(rng, st) {
        const rank = RANKS.indexOf('10') + Math.floor(rng() * 5); // 10, J, Q, K, A 중 하나
        const pool = cardPockets(st.wheel).filter((p) => p.rank !== rank);
        if (pool.length < 3) return null;
        const ids = shuffled(pool, rng).slice(0, 3).map((p) => p.id);
        return {
          title: `${RANKS[rank]} 늘리기`,
          text: `다른 숫자 칸 3개가 ${RANKS[rank]}로 바뀝니다. ${RANKS[rank]} 베팅이 더 자주 맞고 페어가 쉬워집니다.`,
          data: { rank, ids },
        };
      },
      apply(st, d) { st.wheel.forEach((p) => { if (d.ids.includes(p.id)) p.rank = d.rank; }); },
    },
    {
      key: 'seal', axis: '휠',
      make(rng, st) {
        const ranks = [];
        for (let r = 0; r < RANKS.length; r++) if (cardPockets(st.wheel).some((p) => p.rank === r)) ranks.push(r);
        if (ranks.length <= 5) return null;
        const rank = ranks[Math.floor(rng() * ranks.length)];
        const ids = cardPockets(st.wheel).filter((p) => p.rank === rank).map((p) => p.id);
        return {
          title: `${RANKS[rank]} 봉인`,
          text: `${RANKS[rank]} 칸 ${ids.length}개를 막습니다. 휠이 좁아져 남은 칸 전부가 더 자주 맞습니다.`,
          data: { ids },
        };
      },
      apply(st, d) { st.wheel.forEach((p) => { if (d.ids.includes(p.id)) p.sealed = true; }); },
    },
    {
      key: 'joker', axis: '휠',
      make(rng, st) {
        const g = st.wheel.find((p) => p.kind === 'green');
        if (!g) return null;
        return {
          title: '초록 칸 뒤집기',
          text: '초록 칸 하나가 조커가 됩니다. 조커에 떨어지면 건 베팅이 모두 맞고, 패에서는 어떤 카드로든 쓰입니다.',
          data: { id: g.id },
        };
      },
      apply(st, d) { const p = st.wheel.find((q) => q.id === d.id); if (p) p.kind = 'joker'; },
    },
    {
      key: 'gold', axis: '휠',
      make(rng, st) {
        const pool = cardPockets(st.wheel).filter((p) => !p.gold);
        if (pool.length < 6) return null;
        const ids = shuffled(pool, rng).slice(0, 6).map((p) => p.id);
        return {
          title: '황금 칸 6개',
          text: `무작위 칸 6개가 황금 칸이 됩니다. 공이 들어가면 팟에 기본 팟의 ${st.cfg.goldSeeds}배가 더해집니다.`,
          data: { ids },
        };
      },
      apply(st, d) { st.wheel.forEach((p) => { if (d.ids.includes(p.id)) p.gold = true; }); },
    },
    {
      key: 'nudge', axis: '공',
      make() {
        return { title: '밀기 +1', text: '판마다 공을 옆 칸으로 밀 수 있는 횟수가 1회 늘어납니다.', data: {} };
      },
      apply(st) { st.cfg.nudgesPerHand += 1; },
    },
    {
      key: 'sixth', axis: '공',
      make(rng, st) {
        if (st.cfg.spinsPerHand >= 7) return null;
        return {
          title: '공 하나 더',
          text: `판마다 공을 ${st.cfg.spinsPerHand + 1}번 굴립니다. 족보는 가장 좋은 다섯 장으로 계산합니다.`,
          data: {},
        };
      },
      apply(st) { st.cfg.spinsPerHand += 1; },
    },
    {
      key: 'pairs', axis: '족보',
      make() {
        return { title: '페어 장인', text: '원페어, 투페어, 트립스의 배수가 1씩 오릅니다.', data: {} };
      },
      apply(st) { ['pair', 'two', 'trips'].forEach((k) => { st.cfg.mults[CAT[k]] += 1; }); },
    },
    {
      key: 'runs', axis: '족보',
      make() {
        return { title: '줄 세우기', text: '스트레이트, 플러시, 스트레이트 플러시의 배수가 2배가 됩니다.', data: {} };
      },
      apply(st) { ['straight', 'flush', 'sflush'].forEach((k) => { st.cfg.mults[CAT[k]] *= 2; }); },
    },
    {
      key: 'suitpay', axis: '칩',
      make() {
        return { title: '무늬 배당 +2', text: '무늬 베팅의 배당이 2 오릅니다. 처음 휠 기준 3배에서 5배가 됩니다.', data: {} };
      },
      apply(st) { st.cfg.payoutBonus.suit += 2; },
    },
    {
      key: 'rankpay', axis: '칩',
      make() {
        return { title: '숫자 배당 +3', text: '숫자 베팅의 배당이 3 오릅니다. 처음 휠 기준 12배에서 15배가 됩니다.', data: {} };
      },
      apply(st) { st.cfg.payoutBonus.rank += 3; },
    },
    {
      key: 'insurance', axis: '칩',
      make(rng, st) {
        if (st.cfg.insurance) return null;
        return { title: '보험', text: '판마다 처음으로 하나도 못 맞힌 스핀에서는 건 칩을 그대로 돌려받습니다.', data: {} };
      },
      apply(st) { st.cfg.insurance = true; },
    },
    {
      key: 'extrahand', axis: '테이블',
      make(rng, st) {
        if (st.cfg.handsPerTable >= 5) return null;
        return { title: '한 판 더', text: `테이블마다 ${st.cfg.handsPerTable + 1}판을 할 수 있습니다.`, data: {} };
      },
      apply(st) { st.cfg.handsPerTable += 1; },
    },
  ];
  const UPGRADE_BY_KEY = {};
  UPGRADES.forEach((u) => { UPGRADE_BY_KEY[u.key] = u; });

  // 서로 다른 종류의 제안 n장을 뽑는다. st = {wheel, cfg}
  function rollOffers(st, n, rng) {
    rng = rng || Math.random;
    const offers = [];
    for (const u of shuffled(UPGRADES, rng)) {
      const o = u.make(rng, st);
      if (!o) continue;
      offers.push({ key: u.key, axis: u.axis, title: o.title, text: o.text, data: o.data });
      if (offers.length === n) break;
    }
    return offers;
  }
  function applyOffer(st, offer) {
    UPGRADE_BY_KEY[offer.key].apply(st, offer.data);
  }

  return {
    RANKS, SUITS, DECK_SIZE, CATS, CAT, TABLES, START_CHIPS, STRAIGHT_WINDOWS, tableMults,
    newConfig, makeWheel, syncIds, setHouseCount, isHouse, cardId,
    isOpen, openIndices, liveCards,
    inArea, areaLiveCount, payoutFor,
    spin, neighbor, pocketItem, settle,
    evaluate, draws, nudgeBonus,
    UPGRADES, rollOffers, applyOffer,
  };
});
