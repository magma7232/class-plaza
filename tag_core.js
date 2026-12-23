/* 감염 술래잡기 — 규칙(2026-12-23 선생님)
 * 광장 화면(tag.js)·광장 서버(광장서버/src/index.js)·빠르기 시험(뚝딱장터3D/tests/tag_sim.mjs)이 모두 이 파일 하나를 같이 써요.
 * 숫자는 맨 위 CFG 한 곳만 고치면 돼요(서버 반은 서버도 다시 올려야 바뀜).
 *
 * 차례: wait(모이기) → roll(룰렛) → tell(누가 감염자인지) → hide(도망갈 시간, 감염자는 못 움직임) → run(술래잡기) → end(결과)
 * 코인: 모두 감염 = 첫 감염자 2 · 나머지 1 · 마지막에 감염된 학생 3명 0 / 살아남은 학생이 있으면 = 생존자마다 4 · 감염자 0
 * 집(2026-12-24 선생님: "집 주인이 있는 곳은 들어갈 수 있게, 숨바꼭질 느낌으로"): 주인이 있는 집에 들어가 숨을 수 있어요. 같은 곳(who의 l이 같음)에 있는 사람끼리만 감염되고,
 *   문을 지난 뒤 DOOR초는 감염시키지도 감염되지도 않아요. 모이기·룰렛·발표 동안은 마을에 있어야 온 것으로 봐요.
 * 선생님(2026-12-24): 슈퍼 점프로 공중에 있으면 안 잡히고, 내려온 순간(LAND초)에는 바로 다시 뛰어도 잡혀요(아래 air). 참가 학생이 모두 감염되고 선생님만 남으면 시간 끝까지 계속,
 *   끝까지 선생님만 남으면 학생 코인은 「모두 감염」과 똑같이.
 * 가짜 친구·진짜 서버 모두 step(st, 지금, 자리)만 0.1초마다 불러요. st는 그대로 JSON으로 저장할 수 있어요.
 */
(function (g) {
  "use strict";
  var CFG = {
    WAIT_MIN: 8, WAIT_MAX: 45,   // 모이기: 적어도 8초(5초 세고 모임), 못 온 친구를 45초까지 기다림
    ROLL: 7, TELL: 5, HIDE: 10,  // 룰렛 · 「○○ 학생이 감염자」 · 도망갈 시간(초)
    SEC: 300, SECS: [180, 300, 420],   // 술래잡기 시간(기본 5분), 고를 수 있는 시간
    R: 1.05,                     // 이만큼 가까우면 감염(m). 몸이 닿을 만큼
    TURN: 2.5,                   // 막 감염된 사람은 이만큼 멈춰서 변신(그동안 감염시키지도 못함)
    SPD: 1.2, SPD_ADD: 0.1, SPD_MAX: 1.5,   // 감염자 빠르기 배수. 아무도 못 잡으면 조금씩 빨라짐
    SLOW1: 45, SLOW2: 20,        // 마지막 감염 뒤 45초부터 20초마다 +0.1(너무 오래 못 잡을 때만)
    AR: { 180: 5, 300: 18, 420: 0 }, ARD: 5,   // 감염자 발밑 화살표: 첫 감염이 나올 때까지는 늘 보이고, 그 뒤에는 이만큼(초) 조용할 때마다 마지막 5초만 보임(0 = 안 보임).
                                 // 늘 보이게 하면 빠르기 1.2배로도 2분이면 모두 감염돼요(tests/tag_sim.mjs, 2026-12-23).
                                 // 2026-12-24 집에 숨을 수 있게 되자 5분 20명 '모두 감염'이 56% → 30%로 내려가서 300을 45 → 18로(다시 63%)
    FREE: 0.2,                   // 생존자가 참가자의 이만큼(적어도 2명) 이하로 남으면 빨라지기·화살표를 끔(마지막까지 버틸 수 있게). 첫 감염 전에는 상관없음
    AWAY: 40,                    // 생존자가 나가 있던 시간을 모두 더해 이만큼 넘으면 구경
    KEEP: 10,                    // 끝나는 순간 연결이 끊겨 있어도 이만큼(초)까지는 생존자로 인정(와이파이가 잠깐 끊긴 것)
    LOST: 12,                    // 감염자가 모두 나가고 이만큼 지나면 새 감염자를 뽑음
    LATE: 60,                    // 술래잡기가 시작되고 이만큼 안에 오면 생존자로 들어옴
    END: 25,                     // 결과를 보여 주는 시간
    DOOR: 1.2, DOOR2: 6,         // 문을 지난 뒤 이만큼은 감염시키지도 감염되지도 않음 · 앞서 문을 지난 지 이만큼 안에 또 지난 생존자는 봐주지 않음(들락날락하며 영영 안 잡히는 것 막기)
    LAND: 0.25, FLY: 2.5,        // 선생님 슈퍼 점프: 내려온 뒤 이만큼은 땅에 있는 것으로 봄(4학년이 때를 맞춰 잡게) · 한 번 뛰어 이만큼 넘게 떠 있다면 소식이 끊긴 것 → 내려온 것으로
    COIN: { first: 2, inf: 1, surv: 4, last: 3 },   // last: 마지막에 감염된 이 수만큼은 0
    MIN: 2
  };
  var T = "선생님";
  function rnd(a, r) { return a[Math.min(a.length - 1, Math.floor(r() * a.length))]; }
  // names: 참가하는 이름들(선생님이 참가하면 "선생님"도)
  function create(o) {
    var ps = {}, ns = [];
    (o.names || []).forEach(function (n) { n = String(n); if (ns.indexOf(n) < 0) { ns.push(n); ps["$" + n] = { s: "w", aw: 0 }; } });
    return { id: o.id || String(o.now), ph: "wait", t0: o.now, t1: o.now + CFG.WAIT_MAX * 1000, sec: o.sec || CFG.SEC, ns: ns, ps: ps, first: null, inf: [], last: 0, lost: 0, tk: o.now, pz: 0, go: 0 };
  }
  // s: w 아직 안 옴 · a 생존 · i 감염 · o 빠짐(구경)
  function P(st, n) { return st.ps["$" + n]; }
  function by(st, s) { return st.ns.filter(function (n) { return P(st, n).s === s; }); }
  function kids(a) { return a.filter(function (n) { return n !== T; }); }
  function phase(st, ph, now, sec) { st.ph = ph; st.t0 = now; st.t1 = now + sec * 1000; }
  function infect(st, n, from, now, ev) {
    var p = P(st, n);
    p.s = "i"; p.ti = now;
    st.inf.push({ n: n, by: from });
    st.last = now;
    ev.push({ k: "inf", n: n, by: from, no: st.inf.length });
  }
  function pick(st, now, who, ev, r) {
    var c = by(st, "a").filter(function (n) { return who(n).on && who(n).v; });
    if (!c.length) c = by(st, "a").filter(function (n) { return who(n).on; });
    if (!c.length) return null;
    return rnd(c, r);
  }
  function finish(st, now, ev, stop) {
    // full: 학생이 모두 감염됨(선생님이 살아남았어도 학생 코인은 똑같이)
    var surv = stop ? [] : by(st, "a"), full = !stop && !kids(surv).length && real(st).length > 1, all = full && !surv.length, coin = [], C = CFG.COIN;
    var ki = st.inf.filter(function (x) { return x.n !== T && !x.x; }).map(function (x) { return x.n; });
    if (full) {
      var lastN = ki.slice(1).slice(-C.last);   // 첫 감염자는 언제나 2코인
      if (ki[0] !== st.first) lastN = ki.slice(-C.last);   // 선생님이 첫 감염자일 때
      ki.forEach(function (n) { var c = n === st.first ? C.first : lastN.indexOf(n) >= 0 ? 0 : C.inf; coin.push([n, c]); });
    } else if (!stop) {
      kids(surv).forEach(function (n) { coin.push([n, C.surv]); });
      ki.forEach(function (n) { coin.push([n, 0]); });
    }
    st.res = { stop: stop ? 1 : 0, all: all ? 1 : 0, full: full ? 1 : 0, tch: surv.length === 1 && surv[0] === T ? 1 : 0, surv: surv, inf: st.inf.map(function (x) { return x.n; }), coin: coin, t: Math.max(0, Math.round((now - (st.r0 || now)) / 1000)) };
    phase(st, "end", now, CFG.END);
    ev.push({ k: "end" });
  }
  // 선생님이 지금 안 잡히는지(슈퍼 점프로 공중에 있음). 서버·시험판이 같이 씀. m = 그 기기를 기억하는 빈 객체, f = 움직임 깃발(비트 20 공중 · 21 슈퍼 점프 · 22 뛸 때마다 바뀜)
  //  내려온 때부터 LAND초는 바로 다시 뛰었어도 땅에 있는 것으로 봄. 22번이 바뀌었는데 땅 소식이 없었으면 그 사이에 한 번 내려온 것. 편지가 올 때마다 + 0.1초마다 불러도 됨
  function air(m, f, now) {
    var up = !!(f & 1 << 20) && !!(f & 1 << 21), n = f >> 22 & 1;
    if (m.n === undefined) { m.n = n; m.up = up; m.t = now; m.d = -1e12; }   // m.t: 뛴 때 · m.d: 내려온 때
    if (m.up && (!up || n !== m.n)) m.d = now;
    if (up && (!m.up || n !== m.n)) m.t = now;
    m.up = up; m.n = n;
    return up && now - m.d >= CFG.LAND * 1000 && now - m.t < CFG.FLY * 1000;
  }
  // who(이름) → {on: 연결됨, v: 놀 수 있는 곳(마을 또는 주인 있는 집)에 있음, l: 그곳("v" · "h:12"), new: 막 붙어서 아직 자리를 모름, x, z, air: 선생님이 공중에 떠 있음}. 돌려주는 것 = 이번에 생긴 일 목록(비어 있으면 알릴 것 없음)
  function step(st, now, who, r) {
    var ev = [], dt;
    r = r || Math.random;
    if (st.pz || st.ph === "off") return ev;
    dt = Math.max(0, Math.min(2000, now - st.tk)) / 1000; st.tk = now;
    var i, j, n, p, w, here = {};
    st.ns.forEach(function (n) { here["$" + n] = who(n) || { on: false }; });
    if (st.ph !== "end") for (i = 0; i < st.ns.length; i++) {
      n = st.ns[i]; p = P(st, n); w = here["$" + n];
      if (w.on && !w.new && w.l && w.l !== p.l) {   // 문을 지남(처음 안 자리·예전에 저장된 판에는 p.l이 없어서 그냥 적기만)
        if (p.l) { p.dq = p.lt && now - p.lt < CFG.DOOR2 * 1000 ? 1 : 0; p.lt = now; }
        p.l = w.l;
      }
      if (p.s === "w" && w.on && w.v && (st.ph === "run" || st.ph === "hide" || (w.l || "v") === "v")) { p.s = "a"; ev.push({ k: "come", n: n }); }
      p.of = w.on && w.v ? 0 : (p.of || 0) + dt;   // 연속으로 안 보인 시간(끝날 때 KEEP까지 봐줌)
      if (p.s === "a" && !(w.on && w.v) && (st.ph === "run" || st.ph === "hide")) { p.aw += dt; if (p.aw > CFG.AWAY) { p.s = "o"; ev.push({ k: "out", n: n }); } }
    }
    if (st.ph === "wait") {
      var need = by(st, "w").length, el = (now - st.t0) / 1000;
      if (el >= CFG.WAIT_MIN && (!need || st.go) || now >= st.t1) {
        var f = by(st, "a").filter(function (n) { return here["$" + n].on; });
        if (f.length < CFG.MIN) { finish(st, now, ev, true); st.res.few = 1; return ev; }
        st.first = pick(st, now, function (n) { return here["$" + n]; }, ev, r);
        if (st.first === null) { finish(st, now, ev, true); st.res.few = 1; return ev; }
        phase(st, "roll", now, CFG.ROLL); st.seed = Math.floor(r() * 1e9);
        ev.push({ k: "roll" });
      }
      return ev;
    }
    if (st.ph === "roll") { if (now >= st.t1) { phase(st, "tell", now, CFG.TELL); ev.push({ k: "tell" }); } return ev; }
    if (st.ph === "tell") {
      if (now >= st.t1) {
        phase(st, "hide", now, CFG.HIDE);
        if (P(st, st.first).s !== "i") infect(st, st.first, null, now, ev);
        ev.push({ k: "hide" });
      }
      return ev;
    }
    if (st.ph === "hide") { if (now >= st.t1) { phase(st, "run", now, st.sec); st.r0 = st.last = now; st.k = CFG.SPD; ev.push({ k: "run" }); } return ev; }
    if (st.ph === "run") {
      if (now - st.t0 > CFG.LATE * 1000) by(st, "w").forEach(function (n) { P(st, n).s = "o"; ev.push({ k: "out", n: n }); });
      var A = by(st, "a"), I = by(st, "i"), on = 0;
      for (i = 0; i < I.length; i++) {
        w = here["$" + I[i]];
        if (!w.on) continue;
        on++;
        if (!w.v || w.air || door(P(st, I[i]), now) || now - P(st, I[i]).ti < CFG.TURN * 1000 && I[i] !== st.first) continue;
        for (j = 0; j < A.length; j++) {
          var q = here["$" + A[j]];
          if (P(st, A[j]).s !== "a" || !q.on || !q.v || q.air || q.l !== w.l) continue;   // 같은 곳에 있는 사람끼리만(집 안 자리와 마을 자리는 숫자가 같아도 다른 곳). air: 선생님이 슈퍼 점프로 공중에 있는 동안은 안 잡히고, 내려왔을 때 잡힘
          if (!P(st, A[j]).dq && door(P(st, A[j]), now)) continue;
          if ((q.x - w.x) * (q.x - w.x) + (q.z - w.z) * (q.z - w.z) < CFG.R * CFG.R) infect(st, A[j], I[i], now, ev);
        }
      }
      // 감염자가 모두 나감 → 새 감염자
      st.lost = on ? 0 : st.lost + dt;
      if (st.lost > CFG.LOST && kids(A).length) {   // 선생님만 살아 있으면 뽑지 않고 기다림
        n = pick(st, now, function (n) { return here["$" + n]; }, ev, r);
        if (n !== null) {
          var one = real(st);
          if (one.length === 1) { one[0].x = 1; P(st, one[0].n).s = "o"; st.first = n; }   // 아무도 감염시키지 못하고 나감 → 새 학생이 첫 감염자
          infect(st, n, null, now, ev); ev[ev.length - 1].re = 1; st.lost = 0;
        }
      }
      // 이제 막 감염되어 변신 중일 때도 생존자가 없으면 끝
      if (!by(st, "a").length && !by(st, "w").length || !by(st, "a").length && real(st).length > 1) { finish(st, now, ev); return ev; }
      var tc = only(st) ? 1 : 0;
      if (tc !== (st.tc || 0)) { st.tc = tc; if (tc) ev.push({ k: "tch" }); }   // 학생이 모두 감염되고 선생님만 남음 → 시간 끝까지 모두가 선생님을 쫓음
      if (now >= st.t1) {
        by(st, "a").forEach(function (n) { var w = here["$" + n]; if (w.on && !w.v && !w.new || P(st, n).of > CFG.KEEP) P(st, n).s = "o"; });   // 끝날 때 광장에 있어야 생존자(잠깐 끊긴 것은 봐줌)
        finish(st, now, ev); return ev;
      }
      var k = spd(st, now);
      if (k !== st.k) { ev.push({ k: "spd", up: k > st.k ? 1 : 0 }); st.k = k; }
      var ar = arrow(st, now) ? 1 : 0;
      if (ar !== st.ar) { st.ar = ar; ev.push({ k: "ar", on: ar }); }
      return ev;
    }
    if (st.ph === "end" && now >= st.t1) { st.ph = "off"; ev.push({ k: "off" }); }
    return ev;
  }
  function real(st) { return st.inf.filter(function (x) { return !x.x; }); }   // x = 아무도 감염시키지 못하고 나간 첫 감염자(셈에서 뺌)
  function alone(st) { return real(st).length < 2; }   // 아직 첫 감염자 혼자
  function door(p, now) { return !!p.lt && now - p.lt < CFG.DOOR * 1000; }   // 막 문을 지남
  function only(st) { return !alone(st) && by(st, "a").join() === T && !by(st, "w").length; }   // 선생님만 살아 있음
  function last(st) { var a = kids(by(st, "a")).length; return !alone(st) && a > 0 && a <= Math.max(2, Math.round(kids(st.ns).length * CFG.FREE)); }   // 선생님은 빼고 셈
  function spd(st, now) {
    if (st.ph !== "run" || last(st)) return CFG.SPD;
    var s = (now - st.last) / 1000 - CFG.SLOW1;
    return s < 0 ? CFG.SPD : Math.min(CFG.SPD_MAX, Math.round((CFG.SPD + CFG.SPD_ADD * (1 + Math.floor(s / CFG.SLOW2))) * 100) / 100);
  }
  // 지금 감염자에게 화살표(가장 가까운 생존자 쪽)를 보여 줄까
  function arrow(st, now) {
    if (st.ph !== "run") return false;
    if (alone(st) || only(st)) return true;
    if (last(st)) return false;
    var p = CFG.AR[st.sec]; if (p === undefined) p = CFG.AR[300];
    return p > 0 && (now - st.last) / 1000 % p >= p - CFG.ARD;
  }
  function stop(st, now) { var ev = []; if (st.ph !== "end" && st.ph !== "off") finish(st, now, ev, true); return ev; }
  function pause(st, now) { if (!st.pz) st.pz = now; }
  function resume(st, now) {
    if (!st.pz) return;
    var d = now - st.pz; st.pz = 0;
    ["t0", "t1", "last", "r0", "tk"].forEach(function (k) { if (st[k]) st[k] += d; });
    st.ns.forEach(function (n) { var p = P(st, n); if (p.ti) p.ti += d; if (p.lt) p.lt += d; });
  }
  // 화면으로 보내는 모습. left·turn은 남은 ms라서 기기 시계가 달라도 돼요
  function pub(st, now) {
    if (!st || st.ph === "off") return null;
    var t = st.pz || now, turn = {};
    st.inf.forEach(function (x) { var l = P(st, x.n).ti + CFG.TURN * 1000 - t; if (l > 0 && x.n !== st.first) turn[x.n] = Math.round(l); });
    return {
      id: st.id, ph: st.ph, left: Math.max(0, Math.round(st.t1 - t)), sec: st.sec, pz: st.pz ? 1 : 0, ns: st.ns,
      first: st.ph === "wait" ? null : st.first, seed: st.seed || 0, k: st.k || CFG.SPD, ar: arrow(st, t) ? 1 : 0,
      surv: by(st, "a"), inf: st.inf.filter(function (x) { return !x.x; }).map(function (x) { return x.n; }), wait: by(st, "w"), out: by(st, "o"), turn: turn, res: st.res || null
    };
  }
  g.TAG_CORE = { CFG: CFG, T: T, create: create, step: step, stop: stop, pause: pause, resume: resume, pub: pub, spd: spd, arrow: arrow, air: air };
})(typeof globalThis !== "undefined" ? globalThis : window);
