/* battle.js — 전장(기획서 2부) 규칙의 순수 로직.
 * 전장 데모와 시뮬레이션(sim/battle-sim.js)에서 함께 쓴다.
 * 브라우저에서는 window.Battle, Node에서는 require('./battle.js') 로 쓴다.
 *
 * 칩은 내 스택(g.chips)과 하우스 뱅크 사이만 오간다.
 * 뱅크 = 더미(b.pile) + 라인에 나와 있는 말이 든 칩. 쇼다운 뒤 뱅크가 0이면 테이블 통과다.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.Battle = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  // core.js의 무늬 번호와 같다.
  const SPADE = 0, HEART = 1, DIAMOND = 2, CLUB = 3;

  // ── 수치 ────────────────────────────────────────────────────────────
  // 칩 수는 전부 '단위'로 적는다. 1단위는 그 테이블 리밋의 5분의 1이다(tables[].unit).
  // 기본 뱅크와 하우스 수치는 이전 기획서 5.11의 초깃값이다. 52장 기준 비교는 sim/battle-sim.js를 쓴다.
  const C = 'collector', R = 'raker', X = 'bouncer';
  const PARAMS = {
    tiers: [1, 1, 1, 1, 1, 1, 1, 1, 1, 2, 2, 2, 3], // 2~10은 계급 1, J·Q·K는 2, A는 3
    spade: 2,   // 돌격병: 맨 앞 말에게서 계급 × 2단위
    club: 1,    // 폭파병: 모든 말에게서 계급 × 1단위씩
    chain: 0,   // 폭파병이 말을 잡은 행동에는 더미에서 계급 × chain단위를 더 가져온다. 특성 '연쇄 폭파'
    diamond: 1, // 털이꾼: 뱅크 더미에서 계급 × 1단위
    heart: 1,   // 방패병: 방패 계급 × 1개
    idle: 0,    // 라인이 비었을 때 돌격병과 폭파병이 더미에서 가져오는 양(계급 × 단위). 0이면 쉰다
    baseActs: 0,   // 이미 나와 있는 병사가 박자마다 저절로 하는 행동 수. 0이면 깃발이 설 때만 움직인다
    rallyMin: 0.5, // 깃발: 그 스핀에 가장 많이 건 구역에 선다. 건 칩이 리밋 × rallyMin 이상이어야 한다
    // 지원군: 판 중에 족보가 오르면, 방금 들어온 카드와 같은 무늬·숫자의 병사가 더 온다. 드문 족보일수록 등급이 높고 수가 많다.
    // 일반 지원군은 그 판만 싸운다. 정예부터는 '상주 병사'가 되어 런이 끝날 때까지 전장에 남는다.
    reinforce: {
      // core.js의 족보 순서(하이카드, 원페어, 투페어, 트립스, 스트레이트, 플러시, 풀하우스, 포카드, 스트레이트 플러시, 파이브카드)대로 [등급, 수]
      byCat: [null, [0, 1], [0, 2], [1, 1], [1, 2], [2, 2], [2, 1], [3, 1], [3, 2], [3, 3]],
      tiers: [1, 2, 4, 7], // 등급(0 일반, 1 정예, 2 영웅, 3 전설)의 계급
      stay: [0, 2, 2, 2],  // 등급별로 남는 기간: 0 그 판, 1 그 테이블, 2 런이 끝날 때까지
      auto: [0, 0, 1, 1],  // 등급별로, 깃발이 없어도 박자마다 스스로 하는 행동 수. 영웅부터는 알아서 싸운다
      slots: 1,            // 상주 병사를 둘 수 있는 자리. 꽉 차면 등급이 가장 낮은(같으면 가장 오래된) 병사와 바꾼다
      open: [0, 0, 0, 0],  // 무늬(♠ ♥ ♦ ♣)마다 열려 있는 가장 높은 등급. 특성으로 연다. 잠긴 등급은 열려 있는 등급으로 대신 온다
      extra: 0,            // 지원군이 올 때마다 일반 병사가 더 오는 수
    },
    vanguard: 0,     // 판의 첫 병사가 들어오며 더 하는 행동 수
    startShields: 0, // 판마다 들고 시작하는 방패
    riposte: 0,      // 방패가 막을 때마다 그 말에게서 빼앗는 양(단위)
    pieces: {
      // chips: 들고 나오는 칩(단위), eta: 도착까지 박자
      collector: { chips: 5, eta: 3, steal: 2 }, // 도착하면 박자마다 스택에서 steal단위
      raker: { chips: 8, eta: 4, rake: 0.5 },     // 도착하면 팟의 rake만큼 걷어 가고 돌아간다
      bouncer: { chips: 10, eta: 4 },             // 도착하면 맨 앞 병사를 내쫓고 돌아간다
    },
    heatPer: 2,        // 경계: 한 판에 건 칩이 리밋 × heatPer를 넘을 때마다 하우스가 말을 하나 더 보낸다. 0이면 끈다
    heatKind: 'raker', // 경계로 나오는 말
    heatEta: 2,        // 그 말이 도착하기까지의 박자
    // 테이블별: unit 1단위의 칩 수, bank 뱅크, script 판마다 나오는 말,
    // heat false면 경계가 없다, heatMul 경계 기준에 곱하는 값, etaAdd 대본으로 나오는 말의 도착 박자에 더하는 값,
    // greenEta 초록 칸에 떨어지면 나오는 바운서의 도착 박자(없으면 안 나옴)
    tables: [
      { unit: 2, bank: 170, heat: false, script: [[C, C], [C, C], [C, C, C]] },
      { unit: 4, bank: 450, script: [[C, C], [C, C], [C, C, R]] },
      { unit: 8, bank: 1150, greenEta: 2, script: [[C, C], [C, C, C], [C, C, C, X]] },
      { unit: 16, bank: 2600, etaAdd: -1, script: [[C, C, C], [C, C, C, R], [C, C, C, X]] },
      { unit: 32, bank: 7800, script: [[C, C, C], [C, C, C, R], [C, C, C, R, X]] },
    ],
  };

  // 기본 수치에 바꿀 것만 얹는다(시뮬레이션에서 수치를 바꿔 볼 때 쓴다).
  function withParams(over) {
    const P = JSON.parse(JSON.stringify(PARAMS));
    (function merge(dst, src) {
      for (const k of Object.keys(src || {})) {
        if (src[k] && typeof src[k] === 'object' && !Array.isArray(src[k]) && dst[k] && typeof dst[k] === 'object') merge(dst[k], src[k]);
        else dst[k] = src[k];
      }
    })(P, over);
    return P;
  }

  function newStats() {
    return { soldierGain: 0, stolen: 0, raked: 0, savedPot: 0, savedChips: 0,
      ejected: 0, broken: 0, blocked: 0, kills: 0, heatSpawns: 0, showdown: 0,
      fromBank: 0, lostStakes: 0, aid: [0, 0, 0, 0], replaced: 0 };
  }

  // ── 테이블 ──────────────────────────────────────────────────────────
  // table: core.js의 테이블, tableIndex: 몇 번째 테이블인지, P: 수치(없으면 기본값)
  // carry: 앞 테이블에서 넘어온 병사(전설 지원군). carryOver()가 돌려준 것을 그대로 넣는다
  function newBattle(table, tableIndex, P, carry) {
    P = P || PARAMS;
    const tb = P.tables[Math.min(tableIndex, P.tables.length - 1)];
    return {
      P, tb, u: tb.unit, limit: table.limit,
      pile: tb.bank != null ? tb.bank : table.target,
      pieces: [], soldiers: (carry || []).map((s) => Object.assign({}, s)), shields: 0,
      resting: [], // 바운서에게 쫓겨난 상주 병사. 이 테이블이 끝날 때까지 쉰다
      staked: 0, heat: 0, seq: 0,
      cat: 0,     // 이번 판에 올라 본 가장 높은 족보(지원군은 족보마다 한 번만 온다)
      entered: 0, // 이번 판에 들어온 카드 병사 수
      stats: newStats(),
    };
  }

  // 다음 테이블까지 따라가는 병사(상주 병사). 쫓겨나 쉬던 병사도 돌아온다.
  function carryOver(b) {
    return b.soldiers.concat(b.resting).filter((s) => s.stay > 1).map((s) => Object.assign({}, s));
  }

  function bankTotal(b) {
    let s = b.pile;
    for (const p of b.pieces) s += p.chips;
    return s;
  }

  // 말은 뱅크 더미에서 칩을 떼어 들고 나온다. 더미가 비었으면 나오지 못한다.
  function spawn(b, kind, eta) {
    const spec = b.P.pieces[kind];
    const chips = Math.min(spec.chips * b.u, b.pile);
    if (chips <= 0) return null;
    b.pile -= chips;
    const p = { kind, chips, eta: eta != null ? eta : spec.eta, arrived: false, seq: b.seq++ };
    b.pieces.push(p);
    return p;
  }

  // 판 시작: 지난 판의 병사와 방패는 물러나고, 대본에 적힌 말이 나온다. 살아남은 말은 그대로 남는다.
  // 정예 이상의 지원군은 물러나지 않는다.
  function startHand(b, handIndex) {
    b.soldiers = b.soldiers.filter((s) => s.stay > 0);
    b.shields = b.P.startShields || 0;
    b.staked = 0;
    b.heat = 0;
    b.cat = 0;
    b.entered = 0;
    const script = b.tb.script || [];
    const wave = script.length ? script[Math.min(handIndex, script.length - 1)] : [];
    for (const kind of wave) spawn(b, kind, Math.max(1, b.P.pieces[kind].eta + (b.tb.etaAdd || 0)));
  }

  // 맨 앞 말: 도착이 가장 가까운 말. 같으면 먼저 나온 말.
  function front(b) {
    let best = null;
    for (const p of b.pieces) {
      if (!best || p.eta < best.eta || (p.eta === best.eta && p.seq < best.seq)) best = p;
    }
    return best;
  }

  function removePiece(b, p) {
    const i = b.pieces.indexOf(p);
    if (i >= 0) b.pieces.splice(i, 1);
  }

  function takePile(b, g, amount) {
    const x = Math.min(amount, b.pile);
    if (x <= 0) return 0;
    b.pile -= x; g.chips += x; b.stats.soldierGain += x;
    return x;
  }

  function takePiece(b, g, p, amount) {
    const x = Math.min(amount, p.chips);
    if (x <= 0) return 0;
    p.chips -= x; g.chips += x; b.stats.soldierGain += x;
    if (p.chips <= 0) { removePiece(b, p); b.stats.kills++; }
    return x;
  }

  // 병사 한 명의 행동 한 번.
  function act(b, g, s) {
    let suit = s.suit, tier = s.tier;
    if (s.joker) {
      // 광대: 전장에서 가장 센 동료를 따라 한다. 혼자면 계급 2 털이꾼처럼 군다.
      let m = null;
      for (const o of b.soldiers) if (!o.joker && (!m || o.tier > m.tier)) m = o;
      if (m) { suit = m.suit; tier = m.tier; } else { suit = DIAMOND; tier = 2; }
    }
    const P = b.P, u = b.u;
    if (suit === HEART) { b.shields += P.heart * tier; return; }
    if (suit === DIAMOND) { takePile(b, g, P.diamond * tier * u); return; }
    if (b.pieces.length === 0) { takePile(b, g, P.idle * tier * u); return; }
    if (suit === SPADE) { takePiece(b, g, front(b), P.spade * tier * u); return; }
    const kills = b.stats.kills;
    for (const p of b.pieces.slice()) takePiece(b, g, p, P.club * tier * u);
    if (P.chain > 0 && b.stats.kills > kills) takePile(b, g, P.chain * tier * u);
  }

  // 하우스 차례: 남은 박자를 줄이고, 도착한 말은 행동한다. 방패 하나가 행동 한 번을 막는다.
  // 이번 박자에 도착하는 말이 먼저 행동하고, 이미 와 있던 수금원이 그다음이다. 그래서 방패는 새로 도착하는 말부터 막는다.
  function houseTurn(b, g) {
    const P = b.P, u = b.u, S = b.stats;
    const arriving = [], present = [];
    for (const p of b.pieces.slice().sort((x, y) => x.seq - y.seq)) {
      if (p.arrived) { present.push(p); continue; }
      p.eta -= 1;
      if (p.eta > 0) continue;
      p.eta = 0; p.arrived = true;
      arriving.push(p);
    }
    // 같은 박자에 방패가 없었다면 잃었을 금액. 여러 적이 같은 팟을 중복해서 세지 않는다.
    const chipsBefore = g.chips, potBefore = g.pot;
    let exposedChips = chipsBefore, exposedPot = potBefore;
    const stolenBefore = S.stolen, rakedBefore = S.raked;
    for (const p of arriving.concat(present)) {
      let blocked = false;
      if (p.kind === 'collector') exposedChips -= Math.min(P.pieces.collector.steal * u, exposedChips);
      if (p.kind === 'raker') exposedPot -= Math.floor(exposedPot * P.pieces.raker.rake);
      if (b.shields > 0) {
        b.shields--; blocked = true; S.blocked++;
        if (P.riposte > 0) takePiece(b, g, p, P.riposte * u);
      }
      if (p.kind === 'collector') {
        if (!blocked) {
          const x = Math.min(P.pieces.collector.steal * u, g.chips);
          g.chips -= x; p.chips += x; S.stolen += x; // 가져간 칩은 수금원이 들고 있다. 잡으면 되찾는다
        }
        continue;
      }
      if (!blocked) {
        if (p.kind === 'raker') {
          const x = Math.floor(g.pot * P.pieces.raker.rake);
          g.pot -= x; S.raked += x;
        } else if (p.kind === 'bouncer' && b.soldiers.length) {
          // 맨 앞 병사를 내쫓는다. 카드에서 나온 병사면 그 카드가 꽝이 되고, 지원군이면 패는 그대로다.
          // 상주 병사는 이 테이블이 끝날 때까지 쉬다가 다음 테이블에 돌아온다.
          const s = b.soldiers.shift();
          S.ejected++;
          if (s.at >= 0) { g.items[s.at] = { kind: 'blank' }; S.broken++; }
          else if (s.stay > 1) b.resting.push(s);
        }
      }
      b.pile += p.chips; // 레이커와 바운서는 한 번 행동하고 더미로 돌아간다
      removePiece(b, p);
    }
    // 반격으로 새로 얻은 칩은 방패가 보호한 금액에 합산하지 않는다.
    S.savedChips += Math.max(0, chipsBefore - exposedChips - (S.stolen - stolenBefore));
    S.savedPot += Math.max(0, potBefore - exposedPot - (S.raked - rakedBefore));
  }

  // 깃발 구역: 이번 스핀에 가장 많이 건 구역. 그 금액이 리밋 × rallyMin 이상일 때만 선다.
  // 같은 금액이면 먼저 건 쪽이다. bets: [{type, key, stake}]
  function rallyOf(bets, limit, P) {
    P = P || PARAMS;
    let best = null;
    for (const x of bets) if (x.stake > 0 && (!best || x.stake > best.stake)) best = x;
    if (!best || !(P.rallyMin > 0) || best.stake < P.rallyMin * limit) return null;
    return { type: best.type, key: best.key };
  }

  // 병사가 그 구역에 속하는가. 광대는 어느 구역에나 속한다.
  function inRally(area, s) {
    if (!area) return false;
    if (s.joker) return true;
    if (area.type === 'suit') return s.suit === area.key;
    if (area.type === 'rank') return s.rank === area.key;
    return ((s.suit === HEART || s.suit === DIAMOND) ? 'red' : 'black') === area.key;
  }

  // 병사들의 차례. 이번 박자에 들어온 병사(joined)는 들어오면서 한 번 행동하고, 깃발 구역의 병사는 한 번씩 더 행동한다.
  function soldiersTurn(b, g, joined, rally) {
    const base = b.P.baseActs;
    for (const s of b.soldiers.slice()) {
      let n = (joined && joined.includes(s) ? 1 + (s.lead || 0) : (s.auto || base)) + (inRally(rally, s) ? 1 : 0);
      while (n-- > 0) act(b, g, s);
    }
  }

  // 족보가 cat으로 올랐을 때 오는 지원군. fresh: 족보를 올린 병사.
  function reinforcements(b, fresh, cat) {
    const R = b.P.reinforce;
    const spec = R && R.byCat[cat];
    if (!spec) return [];
    let suit = fresh.suit, rank = fresh.rank;
    if (fresh.joker) {
      // 광대가 족보를 올렸으면 전장에서 가장 센 동료의 무늬로 온다. 혼자면 털이꾼이다.
      let m = null;
      for (const o of b.soldiers) if (!o.joker && (!m || o.tier > m.tier)) m = o;
      suit = m ? m.suit : DIAMOND; rank = -1;
    }
    const mk = (rarity) => {
      b.stats.aid[rarity]++;
      return { rank, suit, tier: R.tiers[rarity], joker: false, at: -1, aid: true, rarity, stay: R.stay[rarity], auto: (R.auto && R.auto[rarity]) || 0 };
    };
    const rarity = Math.min(spec[0], (R.open && R.open[suit]) || 0);
    const out = [];
    for (let i = 0; i < spec[1]; i++) out.push(mk(rarity));
    for (let i = 0; i < (R.extra || 0); i++) out.push(mk(0));
    return out;
  }

  // 상주 병사가 자리(slots)보다 많으면 등급이 가장 낮은(같으면 가장 오래된) 병사부터 내보낸다.
  function trimStayers(b) {
    const R = b.P.reinforce;
    if (!R || R.slots == null) return;
    for (;;) {
      const all = b.soldiers.concat(b.resting).filter((s) => s.stay > 0);
      if (all.length <= R.slots) return;
      let worst = all[0];
      for (const s of all) if (s.rarity < worst.rarity) worst = s;
      let i = b.soldiers.indexOf(worst);
      if (i >= 0) b.soldiers.splice(i, 1);
      else { i = b.resting.indexOf(worst); b.resting.splice(i, 1); }
      b.stats.replaced++;
    }
  }

  // 공 하나가 멈춘 뒤의 한 박자.
  //  g  : { chips, pot, items } — 게임 쪽 상태. 여기서 직접 바꾼다
  //  ev : { item 멈춘 칸의 카드, at 그 카드의 패 안 자리, lost 빗나가서 잃은 칩(보험 환급 제외),
  //         staked 이 스핀에 건 칩, rally 깃발 구역(rallyOf의 결과),
  //         cat 이 카드까지 넣은 패의 족보(core.js의 CATS 번호). 주면 족보가 오를 때 지원군이 온다 }
  function beat(b, g, ev) {
    const P = b.P;
    if (ev.lost > 0) { b.pile += ev.lost; b.stats.lostStakes += ev.lost; }
    let fresh = null;
    if (ev.item && ev.item.kind === 'card') fresh = { rank: ev.item.rank, suit: ev.item.suit, tier: P.tiers[ev.item.rank], joker: false, at: ev.at, stay: 0 };
    else if (ev.item && ev.item.kind === 'joker') fresh = { rank: -1, suit: -1, tier: 0, joker: true, at: ev.at, stay: 0 };
    const joined = [];
    if (fresh) {
      b.entered++;
      if (b.entered === 1 && P.vanguard > 0) fresh.lead = P.vanguard;
      b.soldiers.push(fresh);
      joined.push(fresh);
    }
    if (ev.cat != null && ev.cat > b.cat) {
      if (fresh) for (const r of reinforcements(b, fresh, ev.cat)) { b.soldiers.push(r); joined.push(r); }
      b.cat = ev.cat;
    }
    soldiersTurn(b, g, joined, ev.rally || null);
    trimStayers(b); // 새로 온 병사도 이번 박자에는 함께 싸우고, 그 뒤에 자리를 정리한다
    houseTurn(b, g);
    if (ev.item && ev.item.kind === 'blank' && b.tb.greenEta) spawn(b, 'bouncer', b.tb.greenEta);
    if (heatOn(b) && ev.staked > 0) {
      b.staked += ev.staked;
      const per = P.heatPer * (b.tb.heatMul || 1) * b.limit;
      while (b.staked > (b.heat + 1) * per) {
        b.heat++;
        if (spawn(b, P.heatKind || 'collector', P.heatEta)) b.stats.heatSpawns++;
      }
    }
  }

  function heatOn(b) {
    return b.P.heatPer > 0 && b.tb.heat !== false;
  }

  // 이번 스핀에 total칩을 더 걸면 경계가 몇 번 차는가.
  function heatCrossings(b, total) {
    if (!heatOn(b) || total <= 0) return 0;
    const per = b.P.heatPer * (b.tb.heatMul || 1) * b.limit;
    let heat = b.heat, n = 0;
    while (b.staked + total > (heat + 1) * per) { heat++; n++; }
    return n;
  }

  // 쇼다운: amount칩을 뱅크에서 가져온다. 더미부터, 모자라면 말이 든 칩에서. 그래도 모자라면 넘친 만큼은 그냥 받는다.
  function showdown(b, g, amount) {
    g.chips += amount;
    b.stats.showdown += amount;
    let need = amount;
    const x = Math.min(need, b.pile);
    b.pile -= x; need -= x;
    if (need > 0) {
      const order = b.pieces.slice().sort((p, q) => p.eta - q.eta || p.seq - q.seq);
      for (const p of order) {
        const y = Math.min(need, p.chips);
        p.chips -= y; need -= y;
        if (p.chips <= 0) removePiece(b, p);
        if (need <= 0) break;
      }
    }
    b.soldiers = b.soldiers.filter((s) => s.stay > 0);
    b.shields = 0;
    b.stats.fromBank += amount - need;
    return { overflow: need };
  }

  // ── 내다보기 ────────────────────────────────────────────────────────
  // 이 카드가 지금 들어오고, 그 뒤로는 새 병사도 깃발도 없이 하우스만 움직인다고 볼 때 어떻게 되는가.
  // 상태는 바꾸지 않는다. 봇이 밀기와 베팅을 고를 때, 나중에는 화면 안내에도 쓴다.
  //  dChips  : 전장에서 스택이 늘거나 준 칩
  //  potKeep : 레이커를 겪고 남는 팟의 비율(1이면 그대로)
  //  items   : 바운서를 겪은 뒤의 패
  //  threat  : 판이 끝날 때 라인에 남아 있는 수금원이 든 칩(다음 판의 부담)
  const SCALE = 1048576;
  //  cat     : 이 카드까지 넣은 패의 족보(지원군을 내다보려면 준다)
  function project(b, g, item, rally, beatsAfter, cat) {
    const c = {
      P: b.P, tb: Object.assign({}, b.tb, { greenEta: 0 }), u: b.u, limit: b.limit,
      pile: b.pile, pieces: b.pieces.map((p) => Object.assign({}, p)),
      soldiers: b.soldiers.map((s) => Object.assign({}, s)), shields: b.shields, resting: b.resting.slice(),
      staked: 0, heat: 0, seq: b.seq, cat: b.cat, entered: b.entered, stats: newStats(),
    };
    const gg = { chips: g.chips, pot: SCALE, items: g.items.concat([item]) };
    beat(c, gg, { item, at: gg.items.length - 1, lost: 0, staked: 0, rally, cat });
    for (let k = 0; k < beatsAfter; k++) {
      soldiersTurn(c, gg, null, null);
      houseTurn(c, gg);
    }
    let threat = 0;
    for (const p of c.pieces) if (p.kind === 'collector') threat += p.chips;
    return { dChips: gg.chips - g.chips, potKeep: gg.pot / SCALE, items: gg.items, threat };
  }

  return {
    SPADE, HEART, DIAMOND, CLUB, PARAMS, withParams,
    newBattle, carryOver, bankTotal, spawn, startHand, beat, showdown,
    rallyOf, inRally, heatCrossings, project,
  };
});
