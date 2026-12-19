/* 두 테이블 데모. 입력과 화면은 따로 두고, 미리보기와 확정에 같은 정산을 쓴다. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory(require('./core.js'), require('./battle.js'));
  } else root.Demo = factory(root.Core, root.Battle);
})(typeof self !== 'undefined' ? self : this, function (Core, Battle) {
  'use strict';

  const tables = Core.TABLES.slice(0, 2);

  function startHand(s) {
    Battle.startHand(s.b, s.handIndex);
    s.phase = 'bet';
    s.handStart = s.g.chips;
    s.g.pot = tables[s.tableIndex].seed;
    s.g.items = [];
    s.closed = [];
    s.bets = [];
    s.nudges = s.cfg.nudgesPerHand;
    s.insuranceReady = s.cfg.insurance;
    s.landed = s.last = s.result = null;
    s.canEdit = s.tableIndex === 0 && s.handIndex === 0;
  }

  function create() {
    // 특성 구매 없이도 트립스부터 상주 병사를 한 명 데려갈 수 있다.
    const params = Battle.withParams({ reinforce: { open: [1, 1, 1, 1], slots: 1 } });
    const s = {
      tableIndex: 0, handIndex: 0, cfg: Core.newConfig(), wheel: Core.makeWheel(tables[0].greens),
      g: { chips: Core.START_CHIPS }, b: Battle.newBattle(tables[0], 0, params),
      edits: [], offers: [], upgrades: [],
    };
    startHand(s);
    return s;
  }

  // 첫 공을 굴리기 전과 첫 쇼다운 직후에 한 번씩. 다음 판을 위한 교환이므로
  // 쇼다운 때는 방금 끝난 판에서 닫힌 카드도 옮길 수 있다.
  function editWindow(s) {
    return s.tableIndex === 0 && s.handIndex === 0 &&
      ((s.phase === 'bet' && s.closed.length === 0) || s.phase === 'result');
  }

  function swap(s, i, j) {
    const card = (k) => Number.isInteger(k) && s.wheel[k] && s.wheel[k].kind === 'card' && !s.wheel[k].sealed;
    if (!s.canEdit || !editWindow(s) || i === j || !card(i) || !card(j)) return false;
    [s.wheel[i], s.wheel[j]] = [s.wheel[j], s.wheel[i]];
    s.edits.push([i, j]);
    s.canEdit = false;
    return true;
  }

  function undo(s) {
    if (s.canEdit || !editWindow(s) || !s.edits.length) return false;
    const [i, j] = s.edits.pop();
    [s.wheel[i], s.wheel[j]] = [s.wheel[j], s.wheel[i]];
    s.canEdit = true;
    return true;
  }

  // 두 번째 교환으로 원래 자리에 돌아온 칸은 편집 표식을 지운다.
  function changedSlots(s) {
    const pos = s.wheel.map((_, i) => i);
    for (const [a, b] of s.edits) [pos[a], pos[b]] = [pos[b], pos[a]];
    return pos.flatMap((p, i) => p === i ? [] : [i]);
  }

  function setBets(s, bets) {
    if (s.phase !== 'bet' || !Array.isArray(bets)) return false;
    const live = Core.liveCards(s.wheel, s.closed);
    let left = Math.min(s.g.chips, tables[s.tableIndex].limit);
    const next = [];
    for (const b of bets) {
      if (!b || !Number.isSafeInteger(b.stake) || b.stake <= 0 || b.stake > left ||
          Core.payoutFor(s.cfg, live, b) == null) return false;
      left -= b.stake;
      // 동액일 때의 깃발은 먼저 건 구역이 갖는다.
      const prior = next.find((x) => x.type === b.type && x.key === b.key);
      if (prior) prior.stake += b.stake;
      else next.push({ type: b.type, key: b.key, stake: b.stake });
    }
    s.bets = next;
    return true;
  }

  function spin(s, rng = Math.random) {
    if (s.phase !== 'bet' || typeof rng !== 'function') return false;
    const idx = Core.spin(s.wheel, s.closed, rng);
    if (idx == null) return false;
    s.landed = idx;
    s.canEdit = false;
    s.phase = 'landed';
    return true;
  }

  function simulate(s, dir) {
    if (s.phase !== 'landed' || ![-1, 0, 1].includes(dir) || (dir && !s.nudges)) return null;
    const idx = dir ? Core.neighbor(s.wheel, s.closed, s.landed, dir) : s.landed;
    if (idx == null) return null;
    const table = tables[s.tableIndex];
    const mults = Core.tableMults(s.cfg, table);
    const { item, profit, lost, refund } = Core.settle(s.cfg, table, s.wheel, s.closed, s.bets, idx, s.insuranceReady);
    // 교전은 스택·팟과 전장만 바꾼다. 원본을 보존해 세 방향을 독립적으로 비교한다.
    const { b, g } = JSON.parse(JSON.stringify({ b: s.b, g: s.g }));
    g.chips -= lost - refund;
    g.pot += profit;
    g.items.push(item);
    const rally = Battle.rallyOf(s.bets, table.limit, b.P);
    Battle.beat(b, g, {
      item, at: g.items.length - 1, lost: lost - refund,
      staked: s.bets.reduce((sum, bet) => sum + bet.stake, 0),
      rally,
      cat: Core.evaluate(g.items, mults).cat,
    });

    const ev = Core.evaluate(g.items, mults);
    const showdown = g.items.length === s.cfg.spinsPerHand;
    const payout = showdown ? Math.floor(g.pot * ev.mult + 1e-9) : 0;
    if (showdown) Battle.showdown(b, g, payout);
    const delta = (key) => b.stats[key] - s.b.stats[key];
    const last = {
      idx, item, ev, rally, profit, lost, refund, blocked: delta('blocked'),
      savedPot: delta('savedPot'), savedChips: delta('savedChips'),
      elite: b.stats.aid[1] - s.b.stats.aid[1],
      aid: b.stats.aid.reduce((n, count, i) => n + count - s.b.stats.aid[i], 0),
      shields: b.shields, stolen: delta('stolen'), raked: delta('raked'), gain: delta('soldierGain'),
      pot: g.pot, payout, net: g.chips - s.g.chips, bank: Battle.bankTotal(b),
    };
    return { b, g, last, showdown };
  }

  function preview(s, dir = 0) {
    const outcome = simulate(s, dir);
    return outcome && outcome.last;
  }

  function resolve(s, dir = 0) {
    const outcome = simulate(s, dir);
    if (!outcome) return false;
    const { b, g, last, showdown } = outcome;
    s.b = b;
    s.g = g;
    s.last = last;
    s.closed.push(last.idx);
    if (dir) s.nudges--;
    if (last.refund) s.insuranceReady = false;
    s.landed = null;
    s.bets = [];
    s.phase = showdown ? 'result' : 'bet';
    if (showdown) {
      const cleared = last.bank === 0;
      s.result = {
        cleared, failed: !cleared && s.handIndex + 1 >= s.cfg.handsPerTable,
        payout: last.payout, net: g.chips - s.handStart, ev: last.ev, pot: last.pot,
      };
      s.canEdit = editWindow(s);
    }
    return true;
  }

  function shopOffers(s, rng) {
    // 공 5개, 밀기 1회, 테이블당 최대 3판을 유지하고 카드 구성을 바꾸는 개조를 보장한다.
    const pool = Core.rollOffers(s, Core.UPGRADES.length, rng)
      .filter((o) => !['nudge', 'sixth', 'extrahand'].includes(o.key));
    const changesDeck = (o) => ['dye', 'promote', 'seal'].includes(o.key);
    const offers = pool.slice(0, 3);
    if (!offers.some(changesDeck)) offers[2] = pool.find(changesDeck);
    return offers;
  }

  function next(s, rng = Math.random) {
    if (s.phase !== 'result' || typeof rng !== 'function') return false;
    s.canEdit = false;
    if (s.result.failed) s.phase = 'lost';
    else if (!s.result.cleared) {
      s.handIndex++;
      startHand(s);
    } else if (s.tableIndex === tables.length - 1) s.phase = 'won';
    else {
      s.offers = shopOffers(s, rng);
      s.closed = [];
      s.phase = 'shop';
    }
    return true;
  }

  function pick(s, i) {
    if (s.phase !== 'shop' || !Number.isInteger(i) || !s.offers[i]) return false;
    Core.applyOffer(s, s.offers[i]);
    s.upgrades.push(s.offers[i]);
    s.offers = [];
    s.tableIndex++;
    s.handIndex = 0;
    const table = tables[s.tableIndex];
    Core.setHouseCount(s.wheel, table.greens);
    s.b = Battle.newBattle(table, s.tableIndex, s.b.P, Battle.carryOver(s.b));
    startHand(s);
    return true;
  }

  return { create, swap, undo, changedSlots, setBets, spin, preview, resolve, next, pick };
});
