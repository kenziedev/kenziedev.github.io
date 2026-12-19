/* game.js — 화면과 진행. 규칙 계산은 전부 core.js(Core)가 맡는다. */
(function () {
  'use strict';
  const C = window.Core;
  const RANKS = C.RANKS, SUITS = C.SUITS, CATS = C.CATS, TABLES = C.TABLES;
  const $ = (id) => document.getElementById(id);
  const fmt = (n) => Math.round(n).toLocaleString('ko-KR');
  const signed = (n) => (n < 0 ? '−' : '+') + fmt(Math.abs(n));
  const payText = (p) => '×' + (Number.isInteger(p) ? p : p.toFixed(1));

  // 베팅판 칸에 적는 짧은 족보 이름
  const SHORT = { high: '', pair: '페어', two: '투페어', trips: '트립스', straight: '스트', full: '풀하', flush: '플러시', quads: '포카', sflush: '스플', five: '파이브' };
  const BOARD_SUITS = [0, 1, 3, 2]; // 휠과 같은 순서: ♠ ♥ ♣ ♦
  const CHIP_FRACS = [0.1, 0.25, 0.5, 1]; // 칩 크기 = 테이블 리밋의 몇 배
  const BEST_KEY = 'wheel-poker-best';
  const SNAPSHOT_VERSION = 2; // v1의 36장 휠은 랭크 번호와 족보 순서가 다르다.
  const reduceMotion = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);

  let S = null; // 게임 상태. 전부 JSON으로 옮길 수 있는 값만 넣는다.
  let stable = null; // 새 버전이 올라와 페이지가 다시 열릴 때 되살릴 복사본
  let animating = false;
  let wheelDirty = true;
  let ballAngle = 0;
  let preview = { idx: null, ids: [] };
  let notice = '';
  let lastPot = null;
  let shownItems = 0; // 이미 화면에 그린 패의 장수. 새 카드만 한 번 움직이게 한다.
  let restartArmed = 0;

  // ── 상태 ────────────────────────────────────────────────────────────
  const table = () => TABLES[S.tableIndex];
  const mults = () => C.tableMults(S.cfg, table());
  const staked = () => S.bets.reduce((a, b) => a + b.stake, 0);
  const cap = () => Math.min(table().limit, S.chips);
  const chipValue = (f) => Math.max(1, Math.round(table().limit * f));
  const commit = () => { stable = JSON.parse(JSON.stringify(S)); };

  function newRun() {
    const fast = S ? S.fast : false;
    S = {
      v: SNAPSHOT_VERSION, phase: 'bet', ended: null,
      tableIndex: 0, handIndex: 0, spinIndex: 0,
      chips: C.START_CHIPS, tableStart: C.START_CHIPS,
      cfg: C.newConfig(), wheel: C.makeWheel(TABLES[0].greens),
      closed: [], items: [], pot: 0, nudgesLeft: 0, insuranceReady: true, handLost: 0,
      bets: [], lastBets: [], chipFrac: 0.5,
      landed: null, lastSpin: null, result: null, offers: [], upgrades: [],
      stats: { bestCat: 0, bestPayout: 0, cleared: 0 },
      fast,
    };
    startTable();
  }

  function startTable() {
    C.setHouseCount(S.wheel, table().greens);
    S.tableStart = S.chips;
    S.handIndex = 0;
    S.lastBets = [];
    wheelDirty = true;
    startHand();
  }

  function startHand() {
    S.closed = []; S.items = []; S.bets = [];
    S.pot = table().seed;
    S.nudgesLeft = S.cfg.nudgesPerHand;
    S.insuranceReady = true;
    S.handLost = 0; S.spinIndex = 0;
    S.landed = null; S.lastSpin = null; S.result = null;
    S.phase = 'bet';
    notice = '';
  }

  // ── 베팅 ────────────────────────────────────────────────────────────
  function addBet(type, key) {
    if (S.phase !== 'bet') return;
    const live = C.liveCards(S.wheel, S.closed);
    if (C.payoutFor(S.cfg, live, { type, key }) == null) return;
    const add = Math.min(chipValue(S.chipFrac), cap() - staked());
    if (add <= 0) {
      notice = S.chips <= staked() ? '가진 칩을 모두 걸었습니다.' : `이 테이블에서는 한 번에 ${fmt(table().limit)}칩까지 걸 수 있습니다.`;
      render();
      return;
    }
    const b = S.bets.find((x) => x.type === type && x.key === key);
    if (b) b.stake += add; else S.bets.push({ type, key, stake: add });
    notice = '';
    commit(); render();
  }
  function removeBet(type, key) {
    if (S.phase !== 'bet') return;
    S.bets = S.bets.filter((x) => !(x.type === type && x.key === key));
    notice = '';
    commit(); render();
  }
  function clearBets() {
    if (S.phase !== 'bet') return;
    S.bets = [];
    notice = '';
    commit(); render();
  }
  function repeatBets() {
    if (S.phase !== 'bet') return;
    const live = C.liveCards(S.wheel, S.closed);
    let left = cap();
    S.bets = [];
    for (const b of S.lastBets) {
      if (C.payoutFor(S.cfg, live, b) == null) continue;
      const st = Math.min(b.stake, left);
      if (st > 0) { S.bets.push({ type: b.type, key: b.key, stake: st }); left -= st; }
    }
    notice = S.bets.length ? '' : '지난 스핀에 건 자리가 모두 닫혔습니다.';
    commit(); render();
  }

  // ── 스핀 → 밀기 → 정산 ──────────────────────────────────────────────
  function spin() {
    if (S.phase !== 'bet' || animating) return;
    S.chips -= staked();
    S.lastBets = S.bets.map((b) => ({ type: b.type, key: b.key, stake: b.stake }));
    S.phase = 'spin';
    S.landed = C.spin(S.wheel, S.closed, Math.random);
    notice = '';
    render();
    animateSpin(S.landed, () => {
      const canNudge = S.nudgesLeft > 0 && C.neighbor(S.wheel, S.closed, S.landed, 1) != null;
      if (canNudge) { S.phase = 'landed'; commit(); render(); } else settle();
    });
  }

  function nudge(dir) {
    if (S.phase !== 'landed' || animating || S.nudgesLeft <= 0) return;
    const to = C.neighbor(S.wheel, S.closed, S.landed, dir);
    if (to == null) return;
    const from = S.landed;
    S.nudgesLeft--;
    S.landed = to;
    preview.idx = null;
    render();
    animateNudge(from, to, dir, () => {
      if (S.nudgesLeft > 0) { commit(); render(); } else settle();
    });
  }

  function settle() {
    if (S.phase !== 'landed' && S.phase !== 'spin') return;
    const res = C.settle(S.cfg, table(), S.wheel, S.closed, S.bets, S.landed, S.insuranceReady);
    const back = res.wins.reduce((a, w) => a + w.bet.stake, 0);
    S.chips += back + res.refund;
    if (res.refund > 0) S.insuranceReady = false;
    S.pot += res.profit;
    S.handLost += res.lost - res.refund;
    S.items.push(res.item);
    S.closed.push(S.landed);
    // 빈칸도 한 자리다. 미리보기나 밀기 도중에는 추가 횟수를 지급하지 않는다.
    const bonus = C.nudgeBonus(S.items, S.cfg);
    S.nudgesLeft += bonus;
    S.lastSpin = {
      item: res.item, lost: res.lost, refund: res.refund, gold: res.gold, bonus,
      wins: res.wins.map((w) => ({ type: w.bet.type, key: w.bet.key, gain: w.gain })),
    };
    S.landed = null;
    S.bets = [];
    S.spinIndex++;
    preview.idx = null;
    if (S.spinIndex >= S.cfg.spinsPerHand) endHand(); else S.phase = 'bet';
    commit(); render();
  }

  function endHand() {
    const ev = C.evaluate(S.items, mults());
    const payout = S.pot * ev.mult;
    S.chips += payout;
    const t = table();
    const cleared = S.chips - S.tableStart >= t.target;
    const failed = !cleared && S.handIndex + 1 >= S.cfg.handsPerTable;
    S.result = { cat: ev.cat, mult: ev.mult, pot: S.pot, payout, lost: S.handLost, net: payout - S.handLost, cleared, failed };
    if (CATS[ev.cat].mult > CATS[S.stats.bestCat].mult) S.stats.bestCat = ev.cat;
    S.stats.bestPayout = Math.max(S.stats.bestPayout, payout);
    if (cleared) S.stats.cleared = S.tableIndex + 1;
    if (cleared && S.tableIndex === TABLES.length - 1) S.ended = 'won';
    else if (failed) S.ended = 'lost';
    if (cleared || S.ended) saveBest();
    S.phase = 'handEnd';
  }

  function nextHand() {
    if (S.phase !== 'handEnd' || S.ended || S.result.cleared) return;
    S.handIndex++;
    startHand();
    commit(); render();
  }

  function openShop() {
    if (S.phase !== 'handEnd' || S.ended || !S.result.cleared) return;
    S.offers = C.rollOffers({ wheel: S.wheel, cfg: S.cfg }, 3, Math.random);
    S.closed = []; S.items = []; S.pot = 0; S.lastSpin = null;
    S.phase = 'shop';
    notice = '';
    commit(); render();
  }

  function pick(i) {
    if (S.phase !== 'shop' || !S.offers[i]) return;
    const o = S.offers[i];
    C.applyOffer({ wheel: S.wheel, cfg: S.cfg }, o);
    S.upgrades.push({ title: o.title, axis: o.axis });
    S.offers = [];
    S.tableIndex++;
    preview.ids = [];
    startTable();
    commit(); render();
  }

  // ── 최고 기록(이 브라우저에만 남는다) ───────────────────────────────
  function loadBest() {
    try { return JSON.parse(localStorage.getItem(BEST_KEY)) || { cleared: 0, wins: 0 }; } catch (e) { return { cleared: 0, wins: 0 }; }
  }
  function saveBest() {
    try {
      const b = loadBest();
      b.cleared = Math.max(b.cleared || 0, S.stats.cleared);
      if (S.ended === 'won') b.wins = (b.wins || 0) + 1;
      localStorage.setItem(BEST_KEY, JSON.stringify(b));
    } catch (e) { /* 저장소를 못 써도 게임은 그대로 된다 */ }
  }

  // ── 글자 ────────────────────────────────────────────────────────────
  function itemLabel(it) {
    if (it.kind === 'card') return RANKS[it.rank] + SUITS[it.suit].sym;
    return it.kind === 'joker' ? '조커' : '꽝';
  }
  function betName(b) {
    if (b.type === 'color') return b.key === 'red' ? '빨강' : '검정';
    if (b.type === 'suit') return SUITS[b.key].sym;
    return '숫자 ' + RANKS[b.key];
  }
  function spinMessage(ls) {
    let head;
    if (ls.item.kind === 'blank') head = '초록 칸에 떨어져 패에 꽝이 들어갑니다.';
    else if (ls.item.kind === 'joker') head = '조커에 떨어졌습니다.';
    else head = `${itemLabel(ls.item)}가 들어왔습니다.`;
    const parts = [];
    ls.wins.forEach((w) => parts.push(`${betName(w)} 적중으로 팟 ${signed(w.gain)}`));
    if (ls.gold) parts.push(`황금 칸으로 팟 ${signed(ls.gold)}`);
    if (ls.refund) parts.push(`보험으로 ${fmt(ls.refund)}칩 환급`);
    else if (ls.lost) parts.push(`빗나간 칩 ${fmt(ls.lost)}`);
    if (ls.bonus) parts.push(`세 장째 하이카드로 밀기 +${ls.bonus}회`);
    return parts.length ? `${head} ${parts.join(', ')}.` : head;
  }

  // ── 휠 그리기 ───────────────────────────────────────────────────────
  const CX = 260, CY = 260, R_RIM = 252, R_OUT = 243, R_IN = 176, R_LABEL = 217, R_SEAT = 191, R_TRACK = 159, R_HUB = 141;
  const step = () => 360 / S.wheel.length;
  function polar(r, deg) {
    const a = (deg * Math.PI) / 180;
    return [CX + r * Math.sin(a), CY - r * Math.cos(a)];
  }
  function sector(r1, r2, a1, a2) {
    const p1 = polar(r2, a1), p2 = polar(r2, a2), p3 = polar(r1, a2), p4 = polar(r1, a1);
    const f = (p) => p[0].toFixed(2) + ' ' + p[1].toFixed(2);
    return `M${f(p1)} A${r2} ${r2} 0 0 1 ${f(p2)} L${f(p3)} A${r1} ${r1} 0 0 0 ${f(p4)} Z`;
  }
  function pocketClass(p) {
    if (p.sealed) return 'sealed';
    if (p.kind === 'card') return SUITS[p.suit].color;
    return p.kind;
  }
  function pocketLabel(p, angle) {
    const text = (radius, label, cls = '') => {
      const [x, y] = polar(radius, angle);
      return `<text x="${x.toFixed(1)}" y="${y.toFixed(1)}" class="lbl${cls}">${label}</text>`;
    };
    // 53칸 이상에서도 '10'과 무늬가 옆 칸을 가리지 않도록 두 동심원에 따로 적는다.
    if (p.kind === 'card') return text(R_LABEL - 8, RANKS[p.rank]) + text(R_LABEL + 10, SUITS[p.suit].sym, ' s');
    return text(R_LABEL, p.kind === 'joker' ? '★' : '0');
  }

  function renderWheel() {
    const st = step();
    let h = '<defs><pattern id="hatch" width="7" height="7" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">' +
      '<rect width="7" height="7" class="hatch-bg"/><line x1="0" y1="0" x2="0" y2="7" class="hatch-ln"/></pattern></defs>';
    h += `<circle cx="${CX}" cy="${CY}" r="${R_RIM}" class="rim"/>`;
    S.wheel.forEach((p, i) => {
      const a1 = (i - 0.5) * st, a2 = (i + 0.5) * st;
      h += `<g class="pocket ${pocketClass(p)}" data-i="${i}" data-id="${p.id}">`;
      h += `<path class="cell" d="${sector(R_IN, R_OUT, a1, a2)}"/>`;
      h += `<path class="betmark" d="${sector(R_OUT + 2, R_RIM - 1.5, a1 + 0.7, a2 - 0.7)}"/>`;
      if (!p.sealed) {
        if (p.gold) h += `<path class="goldband" d="${sector(R_IN + 0.5, R_IN + 6, a1 + 0.8, a2 - 0.8)}"/>`;
        const d = polar(R_OUT - 6, i * st);
        h += pocketLabel(p, i * st);
        h += `<circle class="outdot" cx="${d[0].toFixed(1)}" cy="${d[1].toFixed(1)}" r="3"/>`;
      }
      h += '</g>';
    });
    h += `<circle cx="${CX}" cy="${CY}" r="${R_IN - 0.5}" class="track"/>`;
    // 구역 표시: 무늬마다 그 무늬 칸들의 가운데 방향에 큰 기호를 놓는다.
    for (const s of BOARD_SUITS) {
      let x = 0, y = 0, n = 0;
      S.wheel.forEach((p, i) => {
        if (p.kind === 'card' && !p.sealed && p.suit === s) { const a = (i * st * Math.PI) / 180; x += Math.sin(a); y += Math.cos(a); n++; }
      });
      if (n < 3) continue;
      const z = polar(R_TRACK, (Math.atan2(x, y) * 180) / Math.PI);
      h += `<text x="${z[0].toFixed(1)}" y="${z[1].toFixed(1)}" class="zone ${SUITS[s].color}">${SUITS[s].sym}</text>`;
    }
    h += `<circle cx="${CX}" cy="${CY}" r="${R_HUB}" class="hub"/>`;
    h += '<g id="balls"></g><circle id="ball" r="8.5" class="ball" visibility="hidden"/>';
    $('wheel').innerHTML = h;
    wheelDirty = false;
  }

  function setBall(r, deg, show) {
    const b = $('ball');
    if (!b) return;
    const p = polar(r, deg);
    b.setAttribute('cx', p[0].toFixed(2));
    b.setAttribute('cy', p[1].toFixed(2));
    b.setAttribute('visibility', show === false ? 'hidden' : 'visible');
  }

  function renderWheelState(view) {
    const st = step();
    document.querySelectorAll('#wheel .pocket').forEach((g) => {
      const i = Number(g.dataset.i);
      const p = S.wheel[i];
      const open = C.isOpen(S.wheel, S.closed, i);
      const isCard = p.kind === 'card' && open;
      g.classList.toggle('closed', S.closed.includes(i));
      g.classList.toggle('bet', isCard && S.bets.some((b) => C.inArea(b, p.rank, p.suit)));
      g.classList.toggle('out', isCard && view.outs.has(C.cardId(p.rank, p.suit)));
      g.classList.toggle('landed', S.phase === 'landed' && S.landed === i);
      g.classList.toggle('preview', preview.idx === i || preview.ids.includes(p.id));
    });
    $('balls').innerHTML = S.closed.map((i) => {
      const p = polar(R_SEAT, i * st);
      return `<circle cx="${p[0].toFixed(1)}" cy="${p[1].toFixed(1)}" r="8.5" class="ball"/>`;
    }).join('');
    if (S.phase === 'landed' && !animating) { ballAngle = S.landed * st; setBall(R_SEAT, ballAngle); }
    else if (S.phase !== 'spin' && S.phase !== 'landed') setBall(R_SEAT, ballAngle, false);
  }

  // 공 굴리기. 화면이 가려져 프레임이 안 돌아도 멈추지 않도록 타이머로 한 번 더 끝낸다.
  function animateSpin(idx, done) {
    animating = true;
    const st = step();
    const quick = S.fast || reduceMotion || document.hidden;
    const target = idx * st + (Math.random() - 0.5) * st * 0.3;
    const from = ((ballAngle % 360) + 360) % 360;
    const turns = quick ? 1 : 3 + Math.floor(Math.random() * 2);
    const delta = ((((target - from) % 360) + 360) % 360) + turns * 360;
    const dur = quick ? 420 : 2700 + Math.random() * 500;
    const t0 = performance.now();
    let finished = false;
    const finish = () => {
      if (finished) return;
      finished = true;
      ballAngle = idx * st;
      setBall(R_SEAT, ballAngle);
      animating = false;
      done();
    };
    const frame = (now) => {
      if (finished) return;
      const t = Math.min(1, (now - t0) / dur);
      const e = 1 - Math.pow(1 - t, 3.2);
      const drop = t < 0.8 ? 0 : (t - 0.8) / 0.2;
      // 끝에서 바깥 칸으로 떨어지며 살짝 튄다.
      const bounce = drop * drop * (3 - 2 * drop) + Math.sin(drop * Math.PI) * 0.12;
      setBall(R_TRACK + (R_SEAT - R_TRACK) * bounce, from + delta * e);
      if (t < 1) requestAnimationFrame(frame); else finish();
    };
    requestAnimationFrame(frame);
    setTimeout(finish, dur + 250);
  }

  function animateNudge(fromIdx, toIdx, dir, done) {
    animating = true;
    const st = step(), len = S.wheel.length;
    const steps = (((toIdx - fromIdx) * dir) % len + len) % len;
    const from = fromIdx * st, delta = dir * steps * st;
    const dur = S.fast || reduceMotion || document.hidden ? 120 : 260;
    const t0 = performance.now();
    let finished = false;
    const finish = () => {
      if (finished) return;
      finished = true;
      ballAngle = toIdx * st;
      setBall(R_SEAT, ballAngle);
      animating = false;
      done();
    };
    const frame = (now) => {
      if (finished) return;
      const t = Math.min(1, (now - t0) / dur);
      setBall(R_SEAT, from + delta * (1 - Math.pow(1 - t, 2)));
      if (t < 1) requestAnimationFrame(frame); else finish();
    };
    requestAnimationFrame(frame);
    setTimeout(finish, dur + 200);
  }

  // ── 화면 조각 ───────────────────────────────────────────────────────
  // 여러 조각이 함께 쓰는 계산: 지금 족보, 살아 있는 카드, 족보를 올려 주는 카드(아웃츠).
  function buildView() {
    const m = mults();
    const live = C.liveCards(S.wheel, S.closed);
    const cur = C.evaluate(S.items, m);
    const after = new Map();
    const outs = new Set();
    const inPlay = S.phase === 'bet' || S.phase === 'spin' || S.phase === 'landed';
    if (inPlay) {
      for (const id of live.keys()) {
        const ev = C.evaluate(S.items.concat([{ kind: 'card', rank: Math.floor(id / 4), suit: id % 4 }]), m);
        after.set(id, ev);
        if (ev.mult > cur.mult) outs.add(id);
      }
    }
    return { m, live, cur, after, outs, draws: inPlay ? C.draws(S.items, S.cfg.spinsPerHand) : { flush: null, straight: null } };
  }

  function renderTop() {
    $('route').innerHTML = TABLES.map((t, i) => {
      const cls = i < S.stats.cleared ? 'done' : i === S.tableIndex ? 'now' : 'todo';
      return `<li class="${cls}"><span>${i + 1}</span>${t.name}</li>`;
    }).join('');
    const b = loadBest();
    $('best').textContent = b.wins ? `완주 ${b.wins}회` : b.cleared ? `최고 기록: 테이블 ${b.cleared}개 통과` : '';
    $('fast').checked = !!S.fast;
    $('restart').textContent = restartArmed ? '한 번 더 누르면 새로 시작' : '새 게임';
  }

  function renderCenter(view) {
    if (S.phase === 'shop') {
      $('center').innerHTML = '<div class="c-label">다음 테이블 전</div><div class="c-shop">휠 개조</div>';
      lastPot = null;
      return;
    }
    const bump = lastPot != null && S.pot > lastPot ? ' bump' : '';
    lastPot = S.pot;
    const name = S.items.length ? CATS[view.cur.cat].name : '빈 패';
    $('center').innerHTML =
      `<div class="c-label">팟</div><div class="c-pot${bump}">${fmt(S.pot)}</div>` +
      `<div class="c-mult">×${view.cur.mult} <span>${name}</span></div>` +
      `<div class="c-total">${S.phase === 'handEnd' ? '받은 칩' : '지금 끝나면'} <b>${fmt(S.pot * view.cur.mult)}</b></div>`;
  }

  function renderHud(view) {
    const t = table();
    const profit = S.chips - S.tableStart;
    const inPlay = S.phase === 'bet' || S.phase === 'spin' || S.phase === 'landed';
    const projected = profit + (inPlay ? S.pot * view.cur.mult : 0);
    const pct = (x) => Math.max(0, Math.min(100, (100 * x) / t.target)).toFixed(1);
    const info = [`리밋 ${fmt(t.limit)}`, `기본 팟 ${fmt(t.seed)}`, `초록 칸 ${S.wheel.filter((p) => p.kind === 'green').length}개`];
    const ballNow = Math.min(S.spinIndex + 1, S.cfg.spinsPerHand);
    $('hud').innerHTML =
      `<div class="hud-table"><b>${t.name}</b><span>${info.join(' · ')}</span>${t.rule === 'nohigh' ? '<span class="rule">하이카드로 끝나면 팟을 잃습니다</span>' : ''}</div>` +
      `<div class="hud-goal"><span>테이블 수익</span><b class="${profit < 0 ? 'neg' : ''}">${signed(profit)}</b><em>목표 ${signed(t.target)}</em>` +
      (inPlay ? `<small>이 판이 지금 끝나면 ${signed(projected)}</small>` : '') + '</div>' +
      `<div class="bar"><i class="ghost-fill" style="width:${pct(projected)}%"></i><i class="fill" style="width:${pct(profit)}%"></i></div>` +
      '<div class="hud-row">' +
      `<div class="stat"><span>칩</span><b>${fmt(S.chips)}</b></div>` +
      `<div class="stat"><span>판</span><b>${S.handIndex + 1} <em>/ ${S.cfg.handsPerTable}</em></b></div>` +
      `<div class="stat"><span>공</span><b>${ballNow} <em>/ ${S.cfg.spinsPerHand}</em></b></div>` +
      `<div class="stat"><span>밀기</span><b>${S.nudgesLeft}</b></div>` +
      '</div>';
  }

  function renderHand(view) {
    const n = S.cfg.spinsPerHand;
    const used = new Set(S.items.length > 5 ? view.cur.used : S.items.map((_, i) => i));
    const freshIdx = S.items.length > shownItems ? S.items.length - 1 : -1;
    shownItems = S.items.length;
    let h = '<div class="slots">';
    for (let i = 0; i < n; i++) {
      const it = S.items[i];
      const fresh = i === freshIdx ? ' fresh' : '';
      if (!it) h += `<div class="card empty">${i + 1}</div>`;
      else if (it.kind === 'card') h += `<div class="card ${SUITS[it.suit].color}${used.has(i) ? '' : ' unused'}${fresh}"><b>${RANKS[it.rank]}</b><i>${SUITS[it.suit].sym}</i></div>`;
      else if (it.kind === 'joker') h += `<div class="card joker${fresh}"><b>★</b><i>조커</i></div>`;
      else h += `<div class="card blank${fresh}"><b>꽝</b><i>초록 칸</i></div>`;
    }
    h += '</div><div class="hand-info">';
    h += `<b>${S.items.length ? CATS[view.cur.cat].name : '빈 패'}</b><span class="x">×${view.cur.mult}</span>`;
    if (view.draws.flush) h += `<span class="note">${SUITS[view.draws.flush.suit].sym} 플러시까지 ${view.draws.flush.need}장</span>`;
    if (view.draws.straight) h += `<span class="note">스트레이트까지 ${view.draws.straight.need}장</span>`;
    h += '</div>';
    $('hand').innerHTML = h;
  }

  function renderLog() {
    let msg = notice;
    if (!msg && S.phase === 'shop') msg = '개조에 마우스를 올리면 바뀔 칸이 휠에 표시됩니다.';
    if (!msg && S.lastSpin) msg = spinMessage(S.lastSpin);
    if (!msg) {
      msg = `${S.handIndex + 1}번째 판입니다. 팟은 기본 ${fmt(table().seed)}칩에서 시작합니다.`;
      if (table().rule === 'nohigh') msg += ' 이 테이블에서는 페어 이상을 만들어야 팟을 받습니다.';
    }
    $('log').textContent = msg;
  }

  function renderBoard(view, locked) {
    const total = new Map(); // 카드별 칸 수(봉인된 칸 제외)
    S.wheel.forEach((p) => {
      if (p.kind === 'card' && !p.sealed) { const id = C.cardId(p.rank, p.suit); total.set(id, (total.get(id) || 0) + 1); }
    });
    const spot = (type, key, label, cls) => {
      const pay = C.payoutFor(S.cfg, view.live, { type, key });
      const b = S.bets.find((x) => x.type === type && x.key === key);
      return `<button class="spot ${cls}${b ? ' has-bet' : ''}${pay == null ? ' dead' : ''}" data-act="bet" data-type="${type}" data-key="${key}"` +
        `${locked || pay == null ? ' disabled' : ''} aria-label="${betName({ type, key })} 베팅, 배당 ${pay == null ? '없음' : payText(pay)}${b ? ', 건 칩 ' + b.stake : ''}">` +
        `<span class="spot-label">${label}</span><span class="spot-pay">${pay == null ? '닫힘' : payText(pay)}</span>` +
        `${b ? `<span class="stake">${fmt(b.stake)}</span>` : ''}</button>`;
    };
    let h = `<div class="board"><div id="rank-strip"><div class="grid" style="--rank-count:${RANKS.length}"><div class="corner">무늬<br>숫자</div>`;
    for (let r = 0; r < RANKS.length; r++) h += spot('rank', r, RANKS[r], 'rank');
    for (const s of BOARD_SUITS) {
      h += spot('suit', s, SUITS[s].sym, 'suit ' + SUITS[s].color);
      for (let r = 0; r < RANKS.length; r++) {
        const id = C.cardId(r, s);
        const n = view.live.get(id) || 0, all = total.get(id) || 0;
        let cls = 'cell ' + SUITS[s].color, tag = '';
        if (!all) cls += ' gone';
        else if (!n) cls += ' dead';
        else if (view.outs.has(id)) { cls += ' out'; tag = SHORT[CATS[view.after.get(id).cat].key]; }
        else if ((view.draws.flush && view.draws.flush.suit === s) || (view.draws.straight && view.draws.straight.ranks.includes(r))) cls += ' way';
        h += `<div class="${cls}">${all ? `<span class="pip">${RANKS[r]}${SUITS[s].sym}</span>` : ''}` +
          `${n > 1 ? `<span class="dup">${n}칸</span>` : ''}${tag ? `<span class="tag">${tag}</span>` : ''}</div>`;
      }
    }
    h += '</div></div><div class="colors">' + spot('color', 'red', '빨강', 'color red') + spot('color', 'black', '검정', 'color black') + '</div></div>';
    return h;
  }

  function renderControls() {
    if (S.phase === 'bet') {
      const st = staked();
      const chips = CHIP_FRACS.map((f, i) =>
        `<button class="chip${S.chipFrac === f ? ' on' : ''}" data-act="chip" data-frac="${f}" aria-pressed="${S.chipFrac === f}" aria-label="한 번에 ${chipValue(f)}칩씩 놓기, 단축키 ${i + 1}">${fmt(chipValue(f))}</button>`).join('');
      return '<div class="controls">' +
        `<div class="chip-row"><span class="mini">칩 크기</span>${chips}<span class="spacer"></span>` +
        `<button class="ghost" data-act="repeat"${S.lastBets.length ? '' : ' disabled'}>다시 걸기</button>` +
        `<button class="ghost" data-act="clear"${st ? '' : ' disabled'}>모두 빼기</button></div>` +
        `<button class="primary" data-act="spin">${st ? '공 굴리기' : '걸지 않고 굴리기'}<small>건 칩 ${fmt(st)} / ${fmt(cap())}</small></button>` +
        '<p class="hint">판에서 색, 무늬, 숫자를 누를 때마다 고른 크기만큼 칩이 놓입니다. 우클릭이나 Shift+클릭으로 뺍니다. 스페이스바로 공을 굴립니다.</p></div>';
    }
    if (S.phase === 'spin') return '<div class="controls"><button class="primary" disabled>공이 구르는 중</button></div>';
    if (S.phase === 'landed') {
      const m = mults();
      const btn = (dir) => {
        const idx = dir === 0 ? S.landed : C.neighbor(S.wheel, S.closed, S.landed, dir);
        if (idx == null) return '<span></span>';
        const res = C.settle(S.cfg, table(), S.wheel, S.closed, S.bets, idx, S.insuranceReady);
        const ev = C.evaluate(S.items.concat([res.item]), m);
        const lab = itemLabel(res.item);
        const to = res.item.kind === 'blank' ? '으로' : '로';
        const head = dir === 0 ? `${lab} 받기` : dir < 0 ? `↺ ${lab}${to} 밀기` : `${lab}${to} 밀기 ↻`;
        const bits = [`${CATS[ev.cat].name} ×${ev.mult}`];
        if (res.profit > 0) bits.push(`팟 ${signed(res.profit)}`);
        if (res.lost - res.refund > 0) bits.push(`잃음 ${fmt(res.lost - res.refund)}`);
        return `<button class="${dir === 0 ? 'primary' : 'nudge'}" data-act="${dir === 0 ? 'keep' : 'nudge'}" data-dir="${dir}" data-preview="${idx}"><b>${head}</b><small>${bits.join(' · ')}</small></button>`;
      };
      return `<div class="controls"><div class="nudge-row">${btn(-1)}${btn(0)}${btn(1)}</div>` +
        `<p class="hint">밀기가 ${S.nudgesLeft}회 남았습니다. 방향키 ←, →로 밀고 스페이스바로 그대로 받습니다.</p></div>`;
    }
    return '';
  }

  function summary() {
    const won = S.ended === 'won';
    return '<div class="summary">' +
      `<h2>${won ? '다섯 테이블을 모두 통과했습니다' : `${table().name}에서 멈췄습니다`}</h2>` +
      `<dl><div><dt>최종 칩</dt><dd>${fmt(S.chips)}</dd></div><div><dt>통과한 테이블</dt><dd>${S.stats.cleared} / ${TABLES.length}</dd></div>` +
      `<div><dt>가장 좋은 족보</dt><dd>${CATS[S.stats.bestCat].name}</dd></div><div><dt>한 판에 받은 최고 칩</dt><dd>${fmt(S.stats.bestPayout)}</dd></div></dl>` +
      '<button class="primary" data-act="restart-now">새 게임</button></div>';
  }

  function renderResult() {
    const r = S.result, t = table();
    const profit = S.chips - S.tableStart;
    const handsLeft = S.cfg.handsPerTable - S.handIndex - 1;
    let goal, next;
    if (r.cleared) goal = `테이블 수익 <b>${signed(profit)}</b>. 목표 ${signed(t.target)}을 넘었습니다.`;
    else if (r.failed) goal = `테이블 수익 <b>${signed(profit)}</b>. 목표 ${signed(t.target)}에 ${fmt(t.target - profit)}칩이 모자랐습니다.`;
    else goal = `테이블 수익 <b>${signed(profit)}</b>. 목표까지 ${fmt(t.target - profit)}칩, 남은 판 ${handsLeft}.`;
    if (S.ended) next = summary();
    else if (r.cleared) next = '<button class="primary" data-act="shop">휠 개조하러 가기</button>';
    else next = `<button class="primary" data-act="next">다음 판<small>${S.handIndex + 2} / ${S.cfg.handsPerTable}</small></button>`;
    return `<div class="result${r.cleared ? ' cleared' : ''}">` +
      `<div class="kicker">${S.handIndex + 1}번째 판 결과</div>` +
      `<div class="r-hand">${CATS[r.cat].name} <span>×${r.mult}</span></div>` +
      `<div class="r-math">팟 ${fmt(r.pot)} × ${r.mult} = <b>${fmt(r.payout)}</b>칩</div>` +
      `<div class="r-net">이 판에서 잃은 칩 ${fmt(r.lost)} · 판 순수익 <b class="${r.net >= 0 ? 'pos' : 'neg'}">${signed(r.net)}</b></div>` +
      `<div class="r-goal">${goal}</div>${next}</div>`;
  }

  function renderShop() {
    const next = TABLES[S.tableIndex + 1];
    const houses = S.wheel.filter(C.isHouse).length, jokers = S.wheel.filter((p) => p.kind === 'joker').length;
    const nextGreens = Math.max(houses, next.greens) - jokers;
    const offers = S.offers.map((o, i) => {
      const ids = o.data.ids || (o.data.id != null ? [o.data.id] : []);
      return `<button class="offer" data-act="pick" data-i="${i}" data-ids="${ids.join(',')}">` +
        `<span class="axis">${o.axis}</span><b>${o.title}</b><span class="desc">${o.text}</span></button>`;
    }).join('');
    return '<div class="shop">' +
      `<div class="kicker">${table().name} 통과 · 개조 하나를 고르세요</div><div class="offers">${offers}</div>` +
      `<p class="hint">다음은 ${next.name}입니다. 리밋 ${fmt(next.limit)}, 목표 ${signed(next.target)}, 초록 칸 ${nextGreens}개${next.rule === 'nohigh' ? ', 하이카드로 끝나면 팟을 잃습니다' : ''}.</p></div>`;
  }

  function renderPanel(view) {
    const left = $('rank-strip')?.scrollLeft || 0;
    let h;
    if (S.phase === 'handEnd') h = renderResult();
    else if (S.phase === 'shop') h = renderShop();
    else h = renderBoard(view, S.phase !== 'bet') + renderControls();
    $('panel').innerHTML = h;
    if (left && $('rank-strip')) $('rank-strip').scrollLeft = left;
  }

  function renderRules() {
    const cfg = C.newConfig(), first = TABLES[0], wheel = C.makeWheel(first.greens);
    const live = C.liveCards(wheel, []);
    const payout = (type, key) => payText(C.payoutFor(cfg, live, { type, key }));
    const bet = { type: 'rank', key: RANKS.indexOf('8'), stake: first.limit };
    const hit = wheel.findIndex((p) => p.kind === 'card' && p.rank === bet.key);
    const example = C.settle(cfg, first, wheel, [], [bet], hit, false);
    $('wheel-note').textContent = `기본 휠은 카드 ${C.DECK_SIZE}장과 초록 칸 ${first.greens}개입니다. 밀면 닫힌 칸을 건너뛰어 가장 가까운 열린 칸으로 갑니다.`;
    $('nudge-rule').textContent = `판마다 기본 밀기 ${cfg.nudgesPerHand}회가 있습니다. 세 번째 공을 확정한 뒤 하이카드라면 밀기 1회를 더 받습니다. 꽝도 한 자리로 셉니다.`;
    $('bet-example').textContent = `처음 배당은 색 ${payout('color', 'red')}, 무늬 ${payout('suit', 0)}, 숫자 ${payout('rank', bet.key)}입니다. 첫 공에 숫자 8에 ${bet.stake}칩을 걸어 맞히면 팟에 ${example.profit}칩이 쌓입니다.`;
  }

  function renderRef(view) {
    const m = mults();
    const hasDup = Array.from(view.live.values()).some((n) => n > 1) || S.wheel.some((p) => p.kind === 'joker');
    $('cats').innerHTML = CATS.map((c, i) => {
      if (c.key === 'five' && !hasDup) return '';
      const on = S.items.length && view.cur.cat === i && S.phase !== 'shop';
      return `<span class="cat${on ? ' on' : ''}"><b>${c.name}</b> ×${m[i]}</span>`;
    }).join('');
    $('mods').innerHTML = S.upgrades.length
      ? '내 개조: ' + S.upgrades.map((u) => `<b>${u.title}</b>`).join(', ')
      : '아직 개조가 없습니다. 테이블을 통과하면 하나씩 고릅니다.';
  }

  function render() {
    if (wheelDirty) renderWheel();
    const view = buildView();
    renderTop();
    renderCenter(view);
    renderHud(view);
    renderHand(view);
    renderLog();
    renderPanel(view);
    renderRef(view);
    renderWheelState(view);
  }

  // ── 입력 ────────────────────────────────────────────────────────────
  const betKey = (el) => (el.dataset.type === 'color' ? el.dataset.key : Number(el.dataset.key));

  function restart(force) {
    if (!force && !S.ended && Date.now() - restartArmed > 3000) {
      restartArmed = Date.now();
      renderTop();
      setTimeout(() => { if (Date.now() - restartArmed >= 3000) { restartArmed = 0; renderTop(); } }, 3100);
      return;
    }
    if (animating) return;
    restartArmed = 0;
    lastPot = null;
    newRun();
    commit(); render();
  }

  document.addEventListener('click', (e) => {
    const el = e.target.closest('[data-act]');
    if (!el || el.disabled) return;
    const act = el.dataset.act;
    if (act === 'bet') { if (e.shiftKey) removeBet(el.dataset.type, betKey(el)); else addBet(el.dataset.type, betKey(el)); }
    else if (act === 'chip') { S.chipFrac = Number(el.dataset.frac); commit(); render(); }
    else if (act === 'clear') clearBets();
    else if (act === 'repeat') repeatBets();
    else if (act === 'spin') spin();
    else if (act === 'keep' && !animating) settle();
    else if (act === 'nudge') nudge(Number(el.dataset.dir));
    else if (act === 'next') nextHand();
    else if (act === 'shop') openShop();
    else if (act === 'pick') pick(Number(el.dataset.i));
    else if (act === 'restart') restart(false);
    else if (act === 'restart-now') restart(true);
  });

  document.addEventListener('contextmenu', (e) => {
    const el = e.target.closest('[data-act="bet"]');
    if (!el) return;
    e.preventDefault();
    removeBet(el.dataset.type, betKey(el));
  });

  // 밀 칸과 개조로 바뀔 칸을 휠에 미리 보여 준다.
  function setPreview(el) {
    const idx = el && el.dataset.preview != null ? Number(el.dataset.preview) : null;
    const ids = el && el.dataset.ids ? el.dataset.ids.split(',').map(Number) : [];
    if (idx === preview.idx && ids.join() === preview.ids.join()) return;
    preview = { idx, ids };
    renderWheelState(buildView());
  }
  ['mouseover', 'focusin'].forEach((ev) => document.addEventListener(ev, (e) => {
    const el = e.target.closest ? e.target.closest('[data-preview], [data-ids]') : null;
    if (el) setPreview(el);
  }));
  ['mouseout', 'focusout'].forEach((ev) => document.addEventListener(ev, (e) => {
    const el = e.target.closest ? e.target.closest('[data-preview], [data-ids]') : null;
    if (el && !(e.relatedTarget && el.contains(e.relatedTarget))) setPreview(null);
  }));

  $('fast').addEventListener('change', (e) => { S.fast = e.target.checked; commit(); });

  function primary() {
    if (animating) return;
    if (S.phase === 'bet') spin();
    else if (S.phase === 'landed') settle();
    else if (S.phase === 'handEnd' && !S.ended) { if (S.result.cleared) openShop(); else nextHand(); }
  }
  document.addEventListener('keydown', (e) => {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    const tag = e.target && e.target.tagName;
    if (tag === 'INPUT' || tag === 'SUMMARY') return;
    if (e.key === ' ' || e.code === 'Space') { e.preventDefault(); if (!e.repeat) primary(); }
    else if (e.key === 'ArrowLeft' && S.phase === 'landed') { e.preventDefault(); nudge(-1); }
    else if (e.key === 'ArrowRight' && S.phase === 'landed') { e.preventDefault(); nudge(1); }
    else if (S.phase === 'bet' && e.key >= '1' && e.key <= '4') { S.chipFrac = CHIP_FRACS[Number(e.key) - 1]; commit(); render(); }
  });
  // 스페이스바가 포커스된 버튼을 한 번 더 누르지 않게 한다.
  document.addEventListener('keyup', (e) => {
    const tag = e.target && e.target.tagName;
    if ((e.key === ' ' || e.code === 'Space') && tag !== 'INPUT' && tag !== 'SUMMARY') e.preventDefault();
  });

  // ── 시작 ────────────────────────────────────────────────────────────
  function start(data) {
    if (data && data.v === SNAPSHOT_VERSION && Array.isArray(data.wheel) &&
        data.wheel.filter((p) => p.kind === 'card').length === C.DECK_SIZE && TABLES[data.tableIndex]) {
      S = data;
      C.syncIds(S.wheel);
      if (S.phase === 'spin') { S.chips += staked(); S.phase = 'bet'; S.landed = null; }
    } else {
      newRun();
      if (data && data.v === 1) {
        S.fast = !!data.fast;
        notice = `기존 36장 판은 이어 할 수 없어 ${C.DECK_SIZE}장으로 새 판을 시작합니다. 최고 기록은 유지됩니다.`;
      }
    }
    wheelDirty = true;
    renderRules();
    commit();
    render();
  }
  const hot = window.claude && window.claude.hot;
  if (hot && hot.snapshot) hot.snapshot(() => stable);
  if (hot && hot.ready) hot.ready(start); else start((hot && hot.data) || {});
})();
