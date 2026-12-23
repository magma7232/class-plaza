/* 사과 문제 · 코인 (coin.js) — 2026-11-26 선생님 요청
 * "광장에서 사과나무를 흔들면 사과가 떨어지잖아. 사과 1개로 문제 1개. 20문제를 맞히면 1코인. 그 코인으로 각 게임에 들어가게(공부를 안 하면 게임에 못 들어가게).
 *  2026-11-30 바뀜: 사과 1개 = 문제 5개(CFG.APPLE_Q). 사과를 쓰면 5문제를 이어서 풀고, 다 못 풀고 닫으면 남은 문제는 다음에 「📝 문제 풀기」로 이어서(사과 안 씀).
 *  황금 사과가 랜덤으로 뜨는데, 황금 사과 문제를 맞히면 5문제 정답으로. 선생님은 원하는 학생에게 코인을 원하는 만큼 줄 수 있게."
 *
 * - 광장 왼쪽 위 🍎 아래 줄: 「📝 문제 풀기」 · 🪙 내 코인 · 코인까지 13/20 · ✨🍎 황금 사과.
 *   📝를 누르면 사과 1개를 쓰고 학년 문제(quiz/bank.js QUIZ_BANK[PLAZA_GRADE()]) 5개를 차례로(사과 하나로 5문제). 맞히면 +1, 틀리면 정답을 보여 줌. 2026-11-30: 하트 특공대 퀴즈 카드 모양 + 시간 제한 20초(1~2학년 30초) + 한 번만(시간 끝 = 못 맞힘).
 *   황금 사과가 있으면 「✨ 황금 사과 문제(맞히면 +5)」를 고를 수 있음. 20이 되면 🪙 +1(남는 수는 다음 코인으로).
 * - 포털·명소 문·꿈빛 성 문 「들어갈까요?」: 🪙 1개를 내고 들어감(games.js가 PLAZA_COIN.entry/pay를 씀).
 *   코인이 없으면 못 들어가고 「📝 문제 풀러 가기」. 선생님 기기·코인 입장 끔(선생님 판, 서버 반) · 주소 ?coin=0 은 그냥 들어감.
 *   방금 코인을 내고 들어간 게임은 3분 동안 다시 들어가도 안 냄(낡은 패드에서 게임이 튕기거나 잘못 나왔을 때).
 *   선생님이 「다 같이 들어가기」로 연 포털은 원래처럼 바로 들어감(코인 안 냄).
 * - 저장: 서버 반(광장 서버가 사과 코인을 알면 hi.coin)은 **서버가 기준**. 광장은 '맞힘·황금 주움·입장'을 편지(cop)로 보내고 서버가 셈해서 답함.
 *   편지는 답을 받을 때까지 이 기기에 적어 두었다가 다시 연결되면 다시 보냄(번호가 같으면 서버가 두 번 세지 않음).
 *   서버가 없는 공개 주소·파일, 사과 코인을 모르는 옛 서버: 이 기기에 저장(plaza.coin)하고 같은 규칙. 사과 수도 이 기기에(plaza.apples).
 * - 선생님 판 「사과 코인」: 「자유 입장」/「코인 입장」 고르기(2026-11-30, 예전 켜기·끄기 단추), 코인 주기(학생 고르기 + 숫자, 빼기도, 모두에게). 서버 반에서만 학생 기기로 감.
 * - 사과나무(둥근 나무 모두)·뭉텅이·쉬는 시간·다시 열리기는 plaza_home.js가 아래 숫자(BUNCHES…)로 정함: 한 학생이 10분쯤 열심히 하면 20문제가 되게(재 본 것은 README).
 * 시험 손잡이: window.PLAZA_COIN (state·open·answer(i)·correctIndex()·close·give·…), 주소 ?coin=0 끔
 */
(function () {
  "use strict";
  if (window.PLAZA_COIN) return;

  // ---------- 숫자는 여기 한 곳 ----------
  var CFG = {
    NEED: 20, // 이만큼 맞히면 🪙 1 (서버 index.js COIN_NEED와 같게)
    HSE: 20, // 집 모양 뽑기 값(sign.js HCOST·서버 HSE_COST와 같게)
    APPLE_Q: 5, // 사과 1개로 푸는 문제 수(2026-11-30 선생님: 1 → 5). 남은 문제 수는 이 기기에(plaza.qLeft) — 서버는 맞힌 수·코인만 셈
    GUESS_ROW: 4, // 찍기 막기(2026-12-22 선생님): 이만큼 연속으로 틀리면 쉬기
    GUESS_N: 8, GUESS_BAD: 6, // 또는 최근 8문제 가운데 6개가 틀리면(3개 틀리고 1개 맞히기를 되풀이) 쉬기
    GUESS_SEC: 100, // 쉬는 시간(초). 시간이 다 된 문제는 찍은 것이 아니라서 안 셈
    GOLD_STEP: 5, // 황금 사과 문제를 맞히면 이만큼으로 셈
    PLQ_COST: 12, // 집 간판 뽑기 값(2026-12-03 선생님: 1 → 12, 서버 index.js PLQ_COST와 같게)
    GOLD_P: 0.06, // 나무를 흔들어 떨어지는 사과 하나가 황금 사과일 확률(6%)
    // 사과나무(2026-11-26 선생님: "둥근 나무는 모두 사과나무 · 흔들면 뭉텅이 1·2·3·5개 · 2~3초는 또 안 떨어짐 · 연속 3번까지") — plaza_home.js가 씀
    BUNCHES: 3, // 나무 하나에서 연속으로 떨어지는 뭉텅이 수
    BUNCH_SIZES: [1, 2, 3, 5], // 뭉텅이 하나의 사과 수
    BUNCH_W: [30, 35, 25, 10], // 위 크기가 나올 몫(%) → 뭉텅이 평균 약 2.3개, 나무 하나 약 6~7개(사과 자리 8곳 안)
    COOL_SEC: 2.2, // 뭉텅이가 떨어진 뒤 그 나무가 쉬는 시간(초). 흔드는 모습이 0.6초쯤이라 계속 흔들면 2.2~2.8초마다 한 번
    REGROW_SEC: 10, // 다 떨어진 빈 나무가 다시 열리기까지(초). 2026-11-27 선생님: 180초면 나무가 금방 동나서 10초로
    PASS_MIN: 3, // 코인을 내고 들어간 게임은 이만큼(분) 안에 다시 들어가도 안 냄
    PAY_WAIT: 4000, // 서버 답을 이만큼(밀리초) 기다리고, 없으면 이 기기에 적힌 코인 수로 판단
    HID: 35, // 그림자 금고(히든 방, games/hidden.html) 성공 코인(서버 index.js HID_COIN과 같게)
  };
  var Q = new URLSearchParams(location.search);
  var OFF = Q.get("coin") === "0"; // 이 기기만 코인 입장 끔(서버가 없는 날 자유 놀이)

  // ---------- 저장 ----------
  var MEM = {};
  function jget(k, d) { try { var v = JSON.parse(k in MEM ? MEM[k] : localStorage.getItem(k)); return v == null ? d : v; } catch (e) { return d; } }
  function jput(k, v) { var s = JSON.stringify(v); try { localStorage.setItem(k, s); delete MEM[k]; } catch (e) { MEM[k] = s; } }
  function N() { return window.NET; }
  function G() { return window.NET && NET.G; }
  function online() { return !!(N() && NET.online); }
  function isT() {
    if (window.PLAZA_GAMES && PLAZA_GAMES.isTeacher) return PLAZA_GAMES.isTeacher();
    try { return online() ? NET.role === "teacher" : Q.has("teacher"); } catch (e) { return false; }
  }
  function grade() { var g = window.PLAZA_GRADE ? parseInt(PLAZA_GRADE(), 10) : 4; return g >= 1 && g <= 6 ? g : 4; }
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  // 코인 그림(2026-11-30 선생님: 🪙 이모지가 선생님 패드에서 빈 네모 □로 보임 — 🪙는 2020년에 생긴 이모지라 낡은 안드로이드 글꼴에 없음)
  // → 어디서나 똑같이 보이는 작은 금화 그림(SVG를 CSS 배경으로, .pcoin). 글자만 들어가는 곳(단추 글자·3D 말풍선·알림 띠·확인 창)은 '코인' 글자로 써요
  var CI = '<i class="pcoin" aria-label="코인"></i>';
  var COIN_SVG = "<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 32 32'><circle cx='16' cy='17.2' r='14' fill='#c47f00'/><circle cx='16' cy='15.6' r='14' fill='#ffc93a'/>" +
    "<circle cx='16' cy='15.6' r='10.6' fill='#ffb703' stroke='#e08e00' stroke-width='1.6'/>" +
    "<path d='M16 8.4l2.2 4.4 4.8.7-3.5 3.4.8 4.8-4.3-2.3-4.3 2.3.8-4.8-3.5-3.4 4.8-.7z' fill='#ffe27a' stroke='#d08300' stroke-width='1.1' stroke-linejoin='round'/>" +
    "<ellipse cx='10.6' cy='8.6' rx='4.2' ry='2' fill='#fff' opacity='.6' transform='rotate(-35 10.6 8.6)'/></svg>";

  // ---------- 상태 ----------
  // srv: 지금 사과 코인을 아는 서버에 들어와 있음 → st는 서버 숫자(+ 아직 답을 못 받은 편지 효과)
  var srv = false, srvOn = true, base = { c: 0, p: 0, g: 0 }, st = { c: 0, p: 0, g: 0 };
  var local = jget("plaza.coin", null);
  if (!local || typeof local !== "object") local = { c: 0, p: 0, g: 0 };
  function clean(s) { return { c: Math.max(0, s.c | 0), p: Math.max(0, s.p | 0), g: Math.max(0, s.g | 0) }; }
  local = clean(local);
  st = clean(local);
  // 선생님 기기(서버 반): 서버는 학생 코인만 셈(선생님이 보낸 cop은 답이 없음) → 예전엔 답을 기다리는 편지가 쌓이기만 하다가 60개가 넘으면
  // 앞의 것부터 사라져 모은 황금 사과·맞힌 수·코인이 줄었음(2026-12-22 점검). 선생님 것은 이 기기에만 따로 저장(plaza.tcoin)
  var tch = false, LK = "plaza.coin";
  function who() { return online() || (srv && N()) ? String(NET.room || "") + "|" + String(NET.name || "") : ""; } // 첫 hi는 NET.online이 켜지기 전에 와요(2026-12-06: 그때 ""로 보면 기다리던 편지·금고 코인을 놓쳤음)
  // 사과 하나로 받은 문제 중 아직 안 푼 수(이름·반이 바뀌면 0)
  function qLeft() { var o = jget("plaza.qLeft", null); return o && o.who === who() ? Math.max(0, Math.min(CFG.APPLE_Q, o.n | 0)) : 0; }
  function setLeft(n) { jput("plaza.qLeft", { who: who(), n: Math.max(0, n | 0) }); }
  // 찍기 막기: 이 기기·이 이름의 최근 답(1 맞힘·0 틀림)과 쉬는 끝 시각. 새로고침해도 남아요
  function qLock() { var o = jget("plaza.qLock", null); return o && o.who === who() ? o : { who: who(), h: [], until: 0 }; }
  function lockLeft() { var u = qLock().until - Date.now(); return u > 0 ? Math.ceil(Math.min(u, CFG.GUESS_SEC * 1000) / 1000) : 0; }
  function lockTxt() { return lockLeft() + "초"; }
  function noteAns(ok) {
    var o = qLock(), h = o.h.concat(ok ? 1 : 0).slice(-CFG.GUESS_N), row = h.slice(-CFG.GUESS_ROW);
    var bad = function (a) { return a.filter(function (x) { return !x; }).length; };
    var hit = !ok && row.length === CFG.GUESS_ROW && bad(row) === CFG.GUESS_ROW || bad(h) >= CFG.GUESS_BAD;
    jput("plaza.qLock", hit ? { who: who(), h: [], until: Date.now() + CFG.GUESS_SEC * 1000 } : { who: who(), h: h, until: 0 });
    return hit;
  }
  function canQ() { return apples() >= 1 || qLeft() >= 1; } // 사과 문제를 풀 수 있나(남은 문제 또는 사과)
  var box = jget("plaza.coinQ", null); // 아직 서버 답을 못 받은 편지 {who, ops:[]}
  if (!box || !Array.isArray(box.ops)) box = { who: "", ops: [] };
  function saveBox() { jput("plaza.coinQ", box); }
  // 편지 하나의 효과(서버와 같은 셈)
  function apply(s, o) {
    s = { c: s.c, p: s.p, g: s.g };
    if (o.k === "q") {
      var gold = !!o.gold && s.g > 0;
      if (gold) s.g--;
      if (o.ok) s.p += gold ? CFG.GOLD_STEP : 1;
      while (s.p >= CFG.NEED) { s.p -= CFG.NEED; s.c++; }
    } else if (o.k === "gold") { if (s.g < 99) s.g++; }
    else if (o.k === "pay") { if (s.c >= 1 && !o.free) s.c--; }
    else if (o.k === "plq") { if (s.c >= CFG.PLQ_COST) s.c -= CFG.PLQ_COST; } // 집 간판 뽑기(2026-12-03 선생님: 코인 12개)
    else if (o.k === "hse") { if (s.c >= CFG.HSE) s.c -= CFG.HSE; } // 집 모양 뽑기(2026-12-03 선생님: 코인 20개)
    else if (o.k === "hid") { s.c += CFG.HID; } // 그림자 금고 성공 코인(2026-12-06, 서버는 그 월드를 성공으로 적었을 때 한 번만 줌)
    else if (o.k === "wish") { if (s.c >= 1) s.c--; } // 분수에 코인 던지기(2026-12-22, wish.js): 1개 — 톱을 이미 받았으면 서버가 안 빼고 답의 숫자로 맞춰짐
    return s;
  }
  function recompute() {
    if (!srv || tch) { st = clean(local); return; }
    var s = clean(base);
    box.ops.forEach(function (o) { if (o.who === who()) s = apply(s, o); });
    st = s;
  }
  var nid = 0;
  function opId() { return Date.now().toString(36) + "-" + (++nid) + "-" + Math.random().toString(36).slice(2, 6); }
  var waiters = {};
  // 숫자를 바꾸는 일 하나. 서버 반이면 편지로, 아니면 이 기기에서 바로
  function op(o, cb) {
    if (!srv || tch) {
      var before = local.c;
      if (o.k === "pay") {
        var ok = OFF || local.c >= 1;
        if (!OFF) local = apply(local, o);
        jput(LK, local); recompute(); draw(true);
        return cb && cb({ ok: ok, free: OFF });
      }
      local = apply(local, o);
      jput(LK, local); recompute(); draw(true);
      return cb && cb({ ok: true, got: local.c - before });
    }
    o.id = opId();
    o.who = who();
    box.who = o.who;
    box.ops.push(o);
    if (box.ops.length > 60) box.ops.splice(0, box.ops.length - 60);
    saveBox();
    var b0 = st.c;
    recompute(); draw(true);
    if (cb) waiters[o.id] = cb;
    send(o);
    return st.c - b0;
  }
  function send(o) {
    try { if (NET.cloud && NET.cloud.ws && NET.cloud.ws.readyState === 1) NET.cloud.send({ t: "cop", o: { id: o.id, k: o.k, ok: o.ok ? 1 : 0, gold: o.gold ? 1 : 0, w: o.w || "" } }); } catch (e) {}
  }
  function flush() { box.ops.forEach(function (o) { if (o.who === who()) send(o); }); }

  // ---------- 서버 편지(net.js onCloud가 먼저 불러 줌) ----------
  var gift = 0;
  function onCloud(m) {
    if (!m || typeof m.t !== "string") return;
    if (m.t === "recall" && m.why === "tag") return tagBack(m);
    if (m.t === "hid") return void (srv && !tch && hidNo(m));
    if (m.t === "hi") {
      srv = !!(m.coin && typeof m.coin === "object");
      if (!srv) { recompute(); hidClaim(); draw(true); return; } // 옛 서버: 이 기기 저장으로
      base = clean(m.coin);
      srvOn = m.coinOn !== false;
      tch = m.role === "teacher"; LK = tch ? "plaza.tcoin" : "plaza.coin";
      if (tch) { // 선생님: 이 기기 저장으로(쌓여 있던 옛 편지는 지움)
        local = clean(jget(LK, null) || { c: 0, p: 0, g: 0 });
        if (box.ops.length && box.who === who()) { box = { who: "", ops: [] }; saveBox(); }
        recompute(); draw(true); if (tPanel) tDraw();
        return;
      }
      if (m.fresh) { box.ops = box.ops.filter(function (o) { return o.who !== who(); }); saveBox(); if (qLeft()) setLeft(0); var hp0 = jget("plaza.hidPend", []); if (Array.isArray(hp0)) jput("plaza.hidPend", hp0.filter(function (x) { return x && x.who !== who(); })); } // 명단에 처음 오른 이름(2026-12-06): 지운 학생과 같은 이름의 옛 편지·남은 문제는 버림
      if (box.who !== who()) box = { who: who(), ops: box.ops.filter(function (o) { return o.who === who(); }) };
      recompute();
      if (m.hidv) { // 다른 패드에서 물린 도전이 이 기기에 '도전 중'으로 남아 있으면 지움(srv·이름을 안 뒤에, 코인 편지보다 먼저 — 서버가 성공으로 적은 뒤에 코인을 달라고 하게)
        var won = hidVoid(m.hidv);
        if (won) m.hid = Object.assign(m.hid || {}, won);
      }
      flush();
      hidClaim(m.hid);
      if (m.coinGift) { gift += m.coinGift | 0; try { NET.cloud.send({ t: "cseen" }); } catch (e) {} }
      draw(true);
      if (tPanel) tDraw();
      return;
    }
    if (m.t === "coin" && srv && !tch) {
      if (m.s) base = clean(m.s);
      if (m.ack) {
        var cb = waiters[m.ack];
        delete waiters[m.ack];
        box.ops = box.ops.filter(function (o) { return o.id !== m.ack; });
        saveBox();
        recompute();
        if (cb) cb({ ok: !!m.ok, free: !!m.free, got: m.got | 0, plq: m.plq || null, pg: m.pg | 0, wish: m.wish || null });
      } else recompute();
      if (m.why === "give" && m.n) { gift += m.n | 0; try { NET.cloud.send({ t: "cseen" }); } catch (e) {} } // 받았다고 알림(서버가 다음 접속 때 또 알려 주지 않게)
      draw(true);
      return;
    }
    if (m.t === "coinon") { srvOn = !!m.on; draw(true); if (tPanel) tDraw(); return; }
    if (m.t === "coins") { tList = m; if (m.on != null) srvOn = !!m.on; if (tPanel) tDraw(); if (gv) gvDraw(); return; }
  }

  // ---------- 감염 술래잡기 돌려주기(2026-12-23) ----------
  // 서버가 참가 학생을 부르면서 돌려준 것(recall why:"tag", ref)에 이 기기 기록을 맞춤.
  //  ref "coin" = 낸 코인 1개를 돌려받음 → 그 입장권(다시 무료로 들어가기)을 지움(코인 숫자는 서버의 coin 편지로 바뀜)
  //  ref "ticket" = 승부의 방 도전을 물림 → 기기 기록 plaza.hidden과 문 창이 보는 NET.hid·NET.htk
  function tagBack(m) {
    if (m.ref === "coin") { jput("plaza.coinPass", null); jput("plaza.coinEnt", null); }
    var won = m.void ? hidVoid(m.void) : null;
    if (won) {
      m.hid = Object.assign(m.hid || {}, won);
      if (Object.keys(won).length === m.void.length) m.ref = "won"; // 이미 성공한 도전뿐: 돌려받은 것이 아님
      hidClaim(won);
    }
    if ((m.ref === "ticket" || m.ref === "won") && N()) { NET.hid = m.hid && typeof m.hid === "object" ? m.hid : null; NET.hidAt = Date.now(); NET.htk = Math.max(0, m.htk | 0); }
    if (m.ref === "won") m.ref = null;
  }
  // 물린 도전 L = [[월드, 문제, 몇 번째]]: 그 도전이 이 기기에 '하는 중'이거나 '탈락'이면 앞 도전까지 한 것으로(첫 도전이면 기록 없음) — games/back.js tagVoid와 같게
  //  이미 성공한 도전(r 1)이면 서버가 성공 편지를 못 받은 것 → 성공 편지를 다시 보냄(서버가 물린 것을 취소하고 성공으로 적음, 코인은 hidClaim)
  function hidVoid(L) {
    var a = jget("plaza.hidden", null), k = who() || "local", ch = false, won = {}, n = 0;
    if (!Array.isArray(L) || !a || typeof a !== "object" || !a[k]) return null;
    L.forEach(function (x) {
      var r = x && a[k][x[0]], ti = r ? (r.ti | 0) || 1 : 0;
      if (!r || String(r.p) !== String(x[1]) || ti !== ((x[2] | 0) || 1)) return;
      if (r.r === 1) { won[x[0]] = [1, 0, 0, ti]; n++; try { NET.cloud.send({ t: "hid", a: "win", w: x[0], p: r.p, k: ti }); } catch (e) {} return; }
      ch = true;
      if (ti <= 1) { delete a[k][x[0]]; return; }
      var u = Array.isArray(r.u) ? r.u.slice() : [], p = u.pop() || "";
      a[k][x[0]] = { s: r.s, dl: Date.now(), p: p, r: 2, m: 3, e: Date.now(), ti: ti - 1, u: u };
    });
    if (ch) jput("plaza.hidden", a);
    return n ? won : null; // {월드: 성공 요약(hi.hid와 같은 모양)}
  }
  // 성공 편지가 너무 늦어 서버가 안 받음 → 이 기기 기록도 앞 도전까지로(도전권은 서버가 돌려줬으니 다시 도전할 수 있게)
  function hidNo(m) {
    var a = jget("plaza.hidden", null), k = who(), r = a && a[k] && a[k][m.w], ti = r ? (r.ti | 0) || 1 : 0;
    if (!r || r.r !== 1 || !(m.vd || []).some(function (x) { return x && String(x[0]) === String(r.p) && (x[1] | 0) === ti; })) return;
    r.r = 2;
    jput("plaza.hidden", a);
    hidVoid([[m.w, r.p, ti]]);
    if (NET.hid) { if (m.h) NET.hid[m.w] = [m.h.r | 0, m.left | 0, 0, (m.h.ti | 0) || 1]; else delete NET.hid[m.w]; }
  }

  // ---------- 그림자 금고 성공 코인(2026-12-06) ----------
  // 게임 페이지(games/hidden.html)가 성공하면 plaza.hidPend에 {w, who}를 적어 둠 → 광장에 돌아오면 여기서 받음.
  // 서버 반: cop {k:'hid', w} — 서버가 그 학생·월드를 성공으로 적어 두었을 때만 한 번 줌. 서버 없는 시험판: 이 기기 코인에 바로
  // S = 서버 요약 hi.hid {월드: [결과, 남은 ms, 받음]}: 성공했는데 아직 못 받은 금고도 받음(게임 중에 이름이 바뀌어 기기 기록이 옛 이름에 남았을 때 — 검토)
  function hidClaim(S) {
    var P = jget("plaza.hidPend", []);
    if (!Array.isArray(P)) P = [];
    var me = who(), keep = [], ws = {};
    P.forEach(function (x) {
      if (!x || !x.w || (x.who || "") !== me) { keep.push(x); return; }
      ws[String(x.w).slice(0, 24)] = 1;
    });
    if (S && typeof S === "object") for (var w in S) { var a = S[w]; if (Array.isArray(a) && a[0] === 1 && a.length >= 3 && !a[2]) ws[w] = 1; }
    for (var k in ws) if (!box.ops.some(function (o) { return o.k === "hid" && o.w === k && o.who === me; })) op({ k: "hid", w: k }, null);
    if (keep.length !== P.length) jput("plaza.hidPend", keep);
  }
  setTimeout(function () { if (!srv && !(window.NET && NET.online)) hidClaim(); }, 1500); // 서버 없는 광장(공개 주소·파일): 들어오면 바로

  // ---------- 사과 ----------
  function apples() { var g = G(); return g ? g.Yf | 0 : 0; }
  function setApples(n) {
    var g = G();
    if (!g) return;
    g.setYf(Math.max(0, n | 0));
    if (online() && (NET.role === "student" || NET.myPlot != null) && NET.saveHome) { try { NET.saveHome(true); } catch (e) {} } // 쓴 사과는 바로 저장(게임에 바로 들어가도 되돌아오지 않게)
    saveLocalApples();
  }
  // 서버가 없을 때는 사과 수를 이 기기에 기억(예전엔 새로고침하면 0이 됐음 — 이제 사과가 문제를 푸는 값이라서)
  var applesLoaded = false, lastA = -1;
  function saveLocalApples() {
    var g = G();
    if (!g || online() || !applesLoaded) return;
    if (g.Yf !== lastA) { lastA = g.Yf; jput("plaza.apples", g.Yf | 0); }
  }
  function loadLocalApples() {
    var g = G();
    if (applesLoaded || !g) return;
    if (N() && NET.pendingHi) return; // 서버에 들어오는 중이면 서버 저장을 기다려요
    applesLoaded = true;
    if (!online()) { var a = jget("plaza.apples", 0) | 0; if (a > 0 && !(g.Yf > 0)) g.setYf(a); lastA = g.Yf; }
  }

  // ---------- 화면: 왼쪽 위 줄 ----------
  var FONT = "inherit";
  var css = document.createElement("style");
  css.textContent =
    "#coinBar{position:fixed;z-index:5;display:flex;align-items:center;gap:6px;left:calc(10px + env(safe-area-inset-left));top:calc(96px + env(safe-area-inset-top));padding:4px;border-radius:999px;font-weight:900;-webkit-user-select:none;user-select:none}" +
    "#coinBar[hidden]{display:none}" +
    "#cbQuiz{border:0;border-radius:999px;padding:7px 13px;font:900 15px/1 " + FONT + ";font-family:inherit;color:#fff;background:linear-gradient(135deg,#ff7a59,#ff5f8d);box-shadow:0 3px 0 #d9466e;cursor:pointer;touch-action:manipulation;white-space:nowrap}" +
    "#cbQuiz:active{transform:translateY(2px);box-shadow:none}" +
    "#cbQuiz.empty{background:linear-gradient(135deg,#9aa7b8,#7f8ea3);box-shadow:0 3px 0 #66758a}" +
    "#coinBar .cbC{display:flex;align-items:center;gap:3px;font-size:16px;color:#7a4a00;padding:0 2px 0 4px;white-space:nowrap}" +
    "#coinBar .cbC b{min-width:12px;text-align:center}#coinBar .cbC.bump{animation:cbBump .7s ease-out}" +
    "@keyframes cbBump{0%{transform:scale(1)}30%{transform:scale(1.5)}100%{transform:scale(1)}}" +
    "#coinBar .cbP{position:relative;width:112px;height:20px;border-radius:999px;background:#eef1f6;overflow:hidden;box-shadow:inset 0 0 0 2px #e2e6ee}" +
    "#coinBar .cbP i{position:absolute;left:0;top:0;bottom:0;background:linear-gradient(90deg,#ffd43b,#ffa94d);border-radius:999px;transition:width .5s}" +
    "#coinBar .cbP em{position:absolute;left:0;right:0;top:0;bottom:0;font-style:normal;font-size:12px;line-height:20px;text-align:center;color:#5b4300;white-space:nowrap}" +
    "#coinBar .cbG{font-size:14px;color:#9a6b00;padding-right:6px;white-space:nowrap}#coinBar .cbG[hidden]{display:none}" +
    "#coinBar .cbOff{font-size:11px;color:#5a6a80;padding-right:8px;white-space:nowrap}#coinBar .cbOff[hidden]{display:none}" +
    "@media (max-width:520px){#coinBar .cbP{width:84px}#coinBar .cbP em{font-size:10px}#cbQuiz{padding:7px 10px;font-size:14px}}" +
    // 문제 카드(게임 퀴즈 카드 quiz.js와 같은 모양 — 2026-11-30 하트 특공대 퀴즈 카드처럼: 둥근 분홍 카드 · 그림 + 보라 제목 · 점선 상자 문제 · 분홍 번호 보기 2×2 · 시간 막대)
    "#cqOv{position:fixed;left:0;top:0;right:0;bottom:0;z-index:2147483000;display:flex;align-items:center;justify-content:center;padding:8px;box-sizing:border-box;background:radial-gradient(ellipse at center,rgba(90,40,110,.4),rgba(60,20,80,.66));animation:cqFade .2s ease-out;-webkit-tap-highlight-color:transparent;touch-action:none;overscroll-behavior:contain;font-family:system-ui,-apple-system,'Apple SD Gothic Neo','Malgun Gothic','Noto Sans KR','Noto Sans CJK KR',sans-serif}" +
    "#cqOv *{box-sizing:border-box;font-family:inherit}" +
    "#cqCard{position:relative;width:640px;max-width:100%;max-height:100%;overflow-x:hidden;overflow-y:auto;-webkit-overflow-scrolling:touch;touch-action:pan-y;background:linear-gradient(#fffdfe,#fff0f7);border:5px solid #fff;border-radius:30px;padding:12px 18px 16px;color:#3b1d42;box-shadow:0 8px 0 rgba(200,90,150,.4),0 16px 30px rgba(50,10,70,.35);animation:cqIn .32s cubic-bezier(.2,1.5,.4,1)}" +
    "#cqCard.gold{background:linear-gradient(#fffbe8,#fff3cc);box-shadow:0 8px 0 rgba(214,160,30,.45),0 16px 30px rgba(50,10,70,.35)}" +
    ".cq-top{display:flex;flex-wrap:wrap;row-gap:4px;align-items:center;gap:6px;font-size:15px;color:#7a6a94;line-height:1}" +
    ".cq-tag{background:#fff;border:2px solid #f3dcee;border-radius:999px;padding:5px 10px;white-space:nowrap;font-weight:800}.cq-tag.s{background:#ffefd9;color:#b0560f}.cq-tag.g{background:#fff8dc;border-color:#ffe08a;color:#8a4b00}" +
    ".cq-x{margin-left:auto;border:0;background:#f3e8f6;border-radius:999px;padding:8px 12px;font:inherit;font-size:15px;font-weight:800;color:#8a6a94;cursor:pointer;touch-action:manipulation;white-space:nowrap}" +
    ".cq-h{display:flex;align-items:center;justify-content:center;gap:12px;margin:8px 0 10px}" +
    ".cq-ic{flex:none;width:54px;height:54px;border-radius:50%;background:#fff;border:3px solid #ecdcff;display:flex;align-items:center;justify-content:center;font-size:31px;line-height:1;box-shadow:0 4px 0 rgba(122,68,216,.18)}" +
    ".cq-h div{text-align:left;min-width:0}.cq-h b{display:block;font-size:27px;font-weight:900;line-height:1.15;color:#7a44d8}.cq-h small{display:block;margin-top:2px;font-size:15px;font-weight:700;color:#7a6a94}" +
    ".cq-q{font-size:23px;font-weight:800;line-height:1.42;color:#3b1d42;background:#fff;border-radius:20px;padding:14px 16px;border:3px dashed #ffc2dc;margin:0 0 14px;text-align:center;word-break:keep-all;overflow-wrap:break-word}" +
    ".cq-cs{display:grid;grid-template-columns:1fr 1fr;gap:12px}" +
    ".cq-c{display:flex;align-items:center;gap:10px;min-height:60px;margin:0;padding:8px 12px;border-radius:18px;background:#fff;border:3px solid #ffd0e3;box-shadow:0 5px 0 #ffc0da;font:inherit;font-size:20px;font-weight:800;line-height:1.3;color:#3b1d42;text-align:left;word-break:keep-all;overflow-wrap:break-word;cursor:pointer;touch-action:manipulation}" +
    ".cq-c i{flex:none;width:30px;height:30px;border-radius:50%;background:#ff6fae;color:#fff;font-style:normal;font-size:17px;font-weight:900;line-height:30px;text-align:center}" +
    ".cq-c:active{transform:translateY(4px);box-shadow:0 1px 0 #ffc0da}.cq-c[disabled]{cursor:default}" +
    ".cq-c.ok{background:linear-gradient(#e8fff3,#bff5da);border-color:#48d394;box-shadow:0 5px 0 #2fb57a;color:#17603f}.cq-c.ok i{background:#2fb57a}" +
    ".cq-c.no{background:#ffe6ec;border-color:#ff8aa3;box-shadow:0 5px 0 #ff6f8f;color:#b02a4f;animation:cqShake .4s}.cq-c.no i{background:#ff6f8f}" +
    ".cq-c.dim{opacity:.45}" +
    ".cq-tr{display:flex;align-items:center;gap:10px;margin-top:16px}.cq-tm{flex:1;height:12px;border-radius:9px;background:#f4e3ee;overflow:hidden}" +
    ".cq-tm i{display:block;height:100%;width:100%;border-radius:9px;background:linear-gradient(90deg,#ffd34e,#ff8fb8);transform-origin:left center}.cq-tr.low .cq-tm i{background:linear-gradient(90deg,#ff5c7a,#ff9f43)}" +
    ".cq-sec{flex:none;min-width:46px;font-size:17px;font-weight:900;color:#b0306a;text-align:right}.cq-tr.low .cq-sec{color:#e8590c}" +
    ".cq-msg{margin-top:12px;font-size:17px;font-weight:700;line-height:1.45;word-break:keep-all}.cq-msg:empty{display:none}" +
    ".cq-fb{padding:9px 14px;border-radius:18px;animation:cqPop .3s ease-out}.cq-fb b{display:block;font-size:24px;font-weight:900;line-height:1.2}.cq-fb span{display:block;font-size:16px;font-weight:800;margin-top:2px}" +
    ".cq-fb.ok{background:#eafff4;color:#1f8a5a;border:3px solid #9be8c2}.cq-fb.no{background:#fff1f4;color:#c33a5e;border:3px solid #ffc0cf}" +
    ".cq-hint{background:#fff4cc;border-radius:14px;padding:8px 12px;color:#6e5200}" +
    ".cq-big{font-size:30px;font-weight:900;color:#d23d7c;text-align:center;line-height:1.2;animation:cqPop .45s ease-out}.cq-big.no{color:#7a6a94;font-size:24px}" +
    ".cq-sub{text-align:center;color:#7a6a94;font-size:16px;margin-top:4px;font-weight:700}" +
    ".cq-bar{position:relative;height:22px;margin:10px 4px 2px;border-radius:999px;background:#f4e3ee;overflow:hidden}" +
    ".cq-bar i{position:absolute;left:0;top:0;bottom:0;background:linear-gradient(90deg,#ffd43b,#ffa94d);border-radius:999px;transition:width .6s}" +
    ".cq-bar em{position:absolute;left:0;right:0;top:0;bottom:0;font-style:normal;font-size:13px;font-weight:900;line-height:22px;text-align:center;color:#5b4300}" +
    ".cq-coin{margin:6px auto 2px;padding:8px 14px;border-radius:14px;background:linear-gradient(90deg,#fff1c2,#ffe3f1);color:#8a4b00;font-size:21px;font-weight:900;text-align:center;animation:cqPop .5s ease-out}" +
    ".cq-btns{display:flex;flex-wrap:wrap;justify-content:center;gap:8px;margin-top:12px}" +
    ".cq-go{min-height:48px;border:4px solid #fff;border-radius:999px;padding:0 20px;font:inherit;font-size:18px;font-weight:900;background:linear-gradient(#ffa3cd,#ff6aa8 55%,#f2508f);color:#fff;box-shadow:0 5px 0 #c33a76;cursor:pointer;touch-action:manipulation;white-space:nowrap}" +
    ".cq-go.g{background:linear-gradient(#ffe27a,#ffbf2e);box-shadow:0 5px 0 #c4820a;color:#5b3000}.cq-go.n{background:#f3e8f6;color:#6a4a74;box-shadow:0 5px 0 #dccbe3}" +
    ".cq-go:active{transform:translateY(4px);box-shadow:none}.cq-go[disabled]{opacity:.45}" +
    ".cq-pick{display:grid;grid-template-columns:1fr 1fr;gap:12px;margin-top:12px}" +
    ".cq-pk{border:3px solid #ffd0e3;border-radius:18px;background:#fff;box-shadow:0 5px 0 #ffc0da;padding:12px 8px;font:inherit;font-size:18px;font-weight:900;color:#3b1d42;cursor:pointer;touch-action:manipulation;line-height:1.3}" +
    ".cq-pk small{display:block;font-size:13px;color:#7a6a94;font-weight:700;margin-top:3px}.cq-pk.g{border-color:#ffd43b;background:#fff8dc;box-shadow:0 5px 0 #f0c43a}.cq-pk[disabled]{opacity:.45}" +
    ".cq-rest{margin-top:8px;text-align:center;font-size:44px;font-weight:900;color:#ff5f8d;font-variant-numeric:tabular-nums}.cq-lk{margin:8px auto 0;padding:9px 14px;border-radius:14px;background:#ffe9ee;color:#b0305a;font-size:18px;font-weight:900;text-align:center;word-break:keep-all}#cbQuiz.rest{background:linear-gradient(135deg,#9aa7b8,#7f8ea3);box-shadow:0 3px 0 #66758a}" +
    ".cq-tip{margin-top:10px;font-size:16px;line-height:1.55;color:#6a4a74;font-weight:700;word-break:keep-all}" +
    ".cq-fx{position:absolute;left:0;top:0;right:0;bottom:0;overflow:hidden;pointer-events:none;border-radius:inherit}" +
    ".cq-sp{position:absolute;width:12px;height:12px;margin:-6px 0 0 -6px;border-radius:50%;pointer-events:none;animation:cqSp .9s ease-out forwards}" +
    "@keyframes cqSp{0%{transform:translate(0,0) scale(.4);opacity:1}100%{transform:translate(var(--x),var(--y)) scale(1);opacity:0}}" +
    "@keyframes cqFade{0%{opacity:0}100%{opacity:1}}@keyframes cqIn{0%{transform:scale(.75);opacity:0}100%{transform:scale(1);opacity:1}}" +
    "@keyframes cqPop{0%{transform:scale(.6);opacity:0}70%{transform:scale(1.06)}100%{transform:scale(1);opacity:1}}" +
    "@keyframes cqShake{20%,60%{transform:translateX(-8px)}40%,80%{transform:translateX(8px)}}" +
    "@media (max-height:620px){#cqCard{padding:10px 14px 12px;border-radius:26px}.cq-h{margin:6px 0 8px}.cq-ic{width:44px;height:44px;font-size:26px}.cq-h b{font-size:23px}.cq-q{font-size:21px;padding:10px 14px;margin-bottom:10px}.cq-cs{gap:10px}.cq-c{min-height:50px;font-size:19px}.cq-tr{margin-top:12px}.cq-fb b{font-size:21px}.cq-go{min-height:44px;font-size:17px}.cq-bar{height:20px;margin-top:8px}.cq-bar em{line-height:20px}.cq-btns{margin-top:8px}}" +
    "@media (max-height:460px){#cqOv{padding:4px}#cqCard{padding:7px 11px 9px;border-width:4px;border-radius:20px}.cq-top{font-size:12px}.cq-tag{padding:3px 8px}.cq-x{padding:5px 9px;font-size:13px}.cq-h{margin:4px 0 5px;gap:8px}.cq-ic{width:32px;height:32px;font-size:19px;border-width:2px}.cq-h b{font-size:18px}.cq-h small{font-size:12px}" +
    ".cq-q{font-size:17px;padding:6px 10px;margin-bottom:6px;border-radius:14px}.cq-cs{gap:7px}.cq-c{min-height:40px;font-size:16px;padding:4px 9px;border-radius:14px;box-shadow:0 3px 0 #ffc0da}.cq-c i{width:24px;height:24px;font-size:14px;line-height:24px}.cq-tr{margin-top:7px}.cq-msg{font-size:15px;margin-top:6px}.cq-fb{padding:5px 10px}.cq-fb b{font-size:17px}.cq-fb span{font-size:13px}.cq-big{font-size:22px}.cq-go{min-height:36px;padding:0 14px;font-size:15px;border-width:3px}.cq-btns{margin-top:6px}.cq-bar{height:18px;margin-top:5px}.cq-bar em{font-size:11px;line-height:18px}}" +
    "@media (max-width:420px){.cq-h b{font-size:21px}.cq-q{font-size:19px}.cq-c{font-size:17px}}" +
    // 선생님 판 · 코인 주기 창
    ".pcoin{display:inline-block;width:1.15em;height:1.15em;vertical-align:-.22em;margin:0 .06em;font-style:normal;background:url(\"data:image/svg+xml," + encodeURIComponent(COIN_SVG) + "\") center/contain no-repeat}" +
    "#coinSec .cS{font-size:13px;font-weight:800;color:#4b5d75;margin:2px 2px 6px;line-height:1.5}#coinSec .cS:empty{display:none}" +
    // 자유 입장 / 코인 입장 고르기(고른 쪽이 파랗게 + ✔)
    "#coinSec .cEnt .pb{position:relative;border:3px solid transparent;color:#4b5d75;background:#eef3f8}" +
    "#coinSec .cEnt .pb.on{background:#2f8cff;color:#fff;border-color:#1c6fd6;box-shadow:0 3px 0 #1c6fd6}#coinSec .cEnt .pb.on small{opacity:.95}" +
    "#coinSec .cEnt .pb.on::after{content:'\\2714';position:absolute;right:7px;top:5px;font-size:13px;line-height:1}" +
    "#coinSec .cEnt .pb:not(.on){opacity:.82}" +
    "#cgOv{position:fixed;left:0;top:0;right:0;bottom:0;z-index:2147482000;display:flex;align-items:center;justify-content:center;background:rgba(24,30,58,.45);padding:8px;box-sizing:border-box}" +
    "#cgOv *{box-sizing:border-box}" +
    "#cgCard{word-break:keep-all;width:560px;max-width:100%;max-height:100%;display:flex;flex-direction:column;background:#fff;border-radius:20px;padding:12px;box-shadow:0 14px 40px rgba(0,0,0,.3);font-family:inherit}" +
    "#cgCard .cgH{display:flex;align-items:center;gap:8px;font-size:18px;font-weight:900;color:#5b3000}#cgCard .cgH b{flex:1}" +
    "#cgCard .cgX{border:0;width:38px;height:38px;border-radius:50%;background:#eef1f5;font-size:17px;font-weight:900;font-family:inherit;cursor:pointer}" +
    "#cgCard .cgN{font-size:12px;color:#6a7a90;font-weight:700;margin:2px 2px 6px}" +
    "#cgCard .cgL{flex:1;min-height:80px;overflow:auto;-webkit-overflow-scrolling:touch;display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:6px;align-content:start;padding:2px}" +
    "#cgCard .cgS{border:2px solid #e3e8f0;background:#f8fafc;border-radius:12px;padding:7px 8px;text-align:left;font:800 14px/1.3 sans-serif;font-family:inherit;color:#2b3a4f;cursor:pointer;touch-action:manipulation}" +
    "#cgCard .cgS small{display:block;font-size:12px;color:#7a6a40;font-weight:700}#cgCard .cgS.on{border-color:#ff9f1c;background:#fff4e0}" +
    "#cgCard .cgS .dot{display:inline-block;width:8px;height:8px;border-radius:50%;background:#ced4da;margin-right:4px;vertical-align:1px}#cgCard .cgS .dot.y{background:#40c057}" +
    "#cgCard .cgF{display:flex;flex-wrap:wrap;align-items:center;gap:6px;margin-top:8px}" +
    "#cgCard .cgF button{border:0;border-radius:12px;padding:10px 12px;font:900 15px/1 sans-serif;font-family:inherit;cursor:pointer;touch-action:manipulation;background:#eef1f6;color:#34465e}" +
    "#cgCard .cgF button.m{background:#ff9f1c;color:#fff}#cgCard .cgF button.a{background:#7048e8;color:#fff}#cgCard .cgF button[disabled]{opacity:.45}" +
    "#cgCard .cgF input{width:64px;height:40px;border:2px solid #dbe3f0;border-radius:10px;text-align:center;font:900 18px/1 sans-serif;font-family:inherit}" +
    "#cgCard .cgMsg{font-size:13px;font-weight:800;color:#2f9e44;min-height:18px;margin-top:6px}";
  document.head.appendChild(css);

  var bar = null, lastKey = "", lastC = -1;
  function mountBar() {
    bar = document.createElement("div");
    bar.id = "coinBar";
    bar.className = "card ui";
    bar.hidden = true;
    bar.innerHTML = '<button type="button" id="cbQuiz">📝 문제 풀기</button><span class="cbC" title="내 코인: 게임에 들어갈 때 1개씩 써요">' + CI + '<b>0</b></span>' +
      '<span class="cbP" title="사과로 문제를 맞히면 채워져요"><i></i><em></em></span><span class="cbG" hidden title="황금 사과: 맞히면 5문제로 쳐 줘요">✨🍎<b>0</b></span><span class="cbOff" hidden>코인 없이 입장</span>';
    ["pointerdown", "pointerup", "touchstart", "touchend", "mousedown", "mouseup", "click"].forEach(function (t) { bar.addEventListener(t, function (e) { e.stopPropagation(); }, { passive: true }); });
    bar.querySelector("#cbQuiz").addEventListener("click", function (e) { e.preventDefault(); open(); });
    document.body.appendChild(bar);
  }
  function show() {
    var g = G();
    if (!g || !g.S) return false;
    var s = document.getElementById("start"), c = document.getElementById("count");
    if (s && !s.hidden) return false;
    if (!c || !c.getClientRects().length) return false;
    if (g.S.loc === "arena" || g.S.deco || (g.Y && g.Y.hidden)) return false;
    return true;
  }
  function entryOn() { return !OFF && (!srv || srvOn); }
  function draw(force) {
    if (!bar) { if (!document.body) return; mountBar(); }
    var lf = qLeft(), vis = show(), key = vis + "|" + st.c + "|" + st.p + "|" + st.g + "|" + apples() + "|" + lf + "|" + lockLeft() + "|" + entryOn() + "|" + isT();
    place();
    if (!force && key === lastKey) return;
    lastKey = key;
    bar.hidden = !vis;
    if (!vis) return;
    var cb = bar.querySelector(".cbC");
    cb.querySelector("b").textContent = st.c;
    if (lastC >= 0 && st.c > lastC) { cb.classList.remove("bump"); void cb.offsetWidth; cb.classList.add("bump"); }
    lastC = st.c;
    bar.querySelector(".cbP i").style.width = Math.round(100 * Math.min(1, st.p / CFG.NEED)) + "%";
    bar.querySelector(".cbP em").textContent = "코인까지 " + st.p + "/" + CFG.NEED;
    var gg = bar.querySelector(".cbG");
    gg.hidden = !(st.g > 0);
    gg.querySelector("b").textContent = st.g;
    var qb = bar.querySelector("#cbQuiz");
    qb.classList.toggle("empty", !canQ() && st.g < 1);
    qb.classList.toggle("rest", lockLeft() > 0);
    if (lockLeft()) qb.textContent = "🔒 " + lockTxt() + " 뒤에 풀기";
    else qb.textContent = lf ? "📝 문제 풀기 · " + lf : "📝 문제 풀기"; // 사과 하나로 받은 문제가 남아 있으면 그 수
    var off = bar.querySelector(".cbOff");
    off.hidden = entryOn() && !isT();
    off.textContent = isT() ? "선생님은 무료" : "오늘은 코인 없이 입장";
  }
  // 🍎 사과 수 바로 아래 줄(🎓 학년은 🍎 오른쪽 같은 줄)
  function place() {
    if (!bar) return;
    var c = document.getElementById("count");
    if (!c || !c.getClientRects().length) return;
    var r = c.getBoundingClientRect(), x = Math.round(r.left) + "px", y = Math.round(r.bottom + 6) + "px";
    if (bar.style.left !== x) bar.style.left = x;
    if (bar.style.top !== y) bar.style.top = y;
  }

  // ---------- 문제 모음 불러오기 ----------
  var me = document.currentScript, BASE = (me && me.src) || location.href;
  var bankState = window.QUIZ_BANK ? "ok" : "", bankWait = [];
  function loadBank(cb) {
    if (window.QUIZ_BANK) bankState = "ok";
    if (bankState === "ok") return cb(true);
    bankWait.push(cb);
    if (bankState === "loading") return;
    bankState = "loading";
    var s = document.createElement("script");
    var u = new URL("quiz/bank.js", BASE);
    if (/^http/.test(u.protocol)) u.searchParams.set("h", Math.floor(Date.now() / 3.6e6));
    s.src = u.href;
    var done = function (ok) { bankState = ok ? "ok" : ""; var w = bankWait; bankWait = []; w.forEach(function (f) { f(ok); }); };
    s.onload = function () { done(!!window.QUIZ_BANK); };
    s.onerror = function () { done(false); };
    (document.head || document.documentElement).appendChild(s);
  }
  function pick(g) {
    var list = (window.QUIZ_BANK || {})[g] || [];
    if (!list.length) return null;
    var seen = jget("plaza.quizSeen", {}); // 게임 속 퀴즈와 같은 기록: 최근에 낸 문제는 다시 안 냄
    if (!seen || typeof seen !== "object") seen = {};
    var recent = Array.isArray(seen[g]) ? seen[g] : [];
    // 한 바퀴 다 돌기 전에는 같은 문제를 다시 안 냄(2026-11-27 선생님: "같은 문제가 자주 나와" — 예전엔 최근 60개만 기억했음). 끝 8문제만 섞어 다음 바퀴 첫 문제가 방금 문제와 겹치지 않게
    var keep = Math.max(0, list.length - 8);
    recent = recent.slice(-keep);
    var pool = [];
    var used = {}; for (var u = 0; u < recent.length; u++) used[recent[u]] = 1; // 학년마다 1400문제가 넘어서(2026-12-03) indexOf 대신 표로
    for (var k = 0; k < list.length; k++) if (!used[k]) pool.push(k);
    if (!pool.length) { pool = list.map(function (_, k2) { return k2; }); recent = []; }
    var i = pool[Math.floor(Math.random() * pool.length)];
    recent.push(i);
    seen[g] = recent.slice(-Math.max(60, list.length));
    jput("plaza.quizSeen", seen);
    var it = list[i], ch = it.c.map(function (t, j) { return { t: t, ok: j === 0 }; });
    for (var a = ch.length - 1; a > 0; a--) { var b = Math.floor(Math.random() * (a + 1)), tmp = ch[a]; ch[a] = ch[b]; ch[b] = tmp; }
    return { g: g, i: i, s: it.s, q: it.q, hint: it.hint || "", ch: ch };
  }

  // ---------- 문제 카드 ----------
  var ov = null, card = null, cur = null, busy = false;
  function sound(n) { try { var h = G() && G().ht; if (h && h[n]) n === "beep" ? h.beep(false) : h[n](); } catch (e) {} }
  function keyGuard(e) { if (ov) { e.stopPropagation(); if (e.key === "Escape" && cur && cur.done) close(); } }
  function guard(el) {
    ["pointerdown", "pointerup", "pointermove", "touchstart", "touchend", "touchmove", "mousedown", "mouseup", "mousemove", "click", "wheel", "contextmenu"].forEach(function (t) {
      el.addEventListener(t, function (e) { e.stopPropagation(); }, { passive: true });
    });
  }
  function frame(gold) {
    if (!ov) {
      ov = document.createElement("div");
      ov.id = "cqOv";
      guard(ov);
      // 바깥(어두운 곳) 톡 = 닫기 — 문제를 푸는 중에는 아무 일도 없음(답으로 치지 않음, 2026-11-30)
      if (window.PLZ_TAPOUT) PLZ_TAPOUT(ov, function () { if (cur && cur.done) { sound("click"); close(); } });
      card = document.createElement("div");
      card.id = "cqCard";
      ov.appendChild(card);
      document.body.appendChild(ov);
      window.addEventListener("keydown", keyGuard, true);
      window.addEventListener("keyup", keyGuard, true);
      try { window.dispatchEvent(new Event("blur")); } catch (e) {} // 누르고 있던 방향키를 놓아요
    }
    card.className = gold ? "gold" : "";
    return card;
  }
  function close() {
    if (!ov) return;
    window.removeEventListener("keydown", keyGuard, true);
    window.removeEventListener("keyup", keyGuard, true);
    if (ov.parentNode) ov.parentNode.removeChild(ov);
    ov = card = null;
    if (cur && cur.tmT) clearInterval(cur.tmT);
    cur = null;
    busy = false;
    draw(true);
  }
  function barHtml(p) {
    return '<div class="cq-bar"><i style="width:' + Math.round(100 * Math.min(1, p / CFG.NEED)) + '%"></i><em>' + CI + ' 코인까지 ' + p + " / " + CFG.NEED + "</em></div>";
  }
  function topHtml(extra, noX) {
    return '<div class="cq-top"><span class="cq-tag">🍎 ' + apples() + '</span><span class="cq-tag g">' + CI + ' ' + st.c + "</span>" + (st.g ? '<span class="cq-tag g">✨🍎 ' + st.g + "</span>" : "") + (extra || "") + (noX ? '<span class="cq-tag" style="margin-left:auto;background:#fff;color:#8a96a8">' + noX + "</span>" : '<button type="button" class="cq-x" data-a="x">✕ 닫기</button>') + "</div>";
  }
  // 사과가 없을 때 · 고르기 · 문제
  function open(want) {
    if (busy) return;
    if (ov && cur && !cur.done) return; // 문제를 푸는 중이면 그대로
    sound("click");
    if (lockLeft()) return rest();
    var gd = st.g;
    if (!want && !canQ() && gd < 1) return noApple();
    if (!want && gd >= 1) return choose();
    start(want === "gold" || (!canQ() && gd >= 1));
  }
  // 찍기 막기: 쉬는 동안의 카드(남은 시간이 줄어들고, 끝나면 바로 풀 수 있음). 선생님 기기는 바로 풀기
  function rest() {
    var c = frame(false), me = { done: true };
    if (cur && cur.tmT) clearInterval(cur.tmT);
    cur = me;
    c.innerHTML = topHtml() +
      '<div class="cq-big no" style="margin-top:14px">🔒 잠깐 쉬어요</div><div class="cq-rest"></div>' +
      '<div class="cq-tip" style="text-align:center">틀린 문제가 많아서 ' + CFG.GUESS_SEC + '초 동안 쉬어요.<br>다음에는 문제를 끝까지 읽고 천천히 골라요.</div>' +
      '<div class="cq-btns">' + (isT() ? '<button type="button" class="cq-go" data-a="un">👩‍🏫 바로 풀기</button>' : "") + '<button type="button" class="cq-go n" data-a="x">닫기</button></div>';
    var f = function () {
      if (cur !== me || !card) return clearInterval(me.tmT);
      var e = card.querySelector(".cq-rest");
      if (lockLeft()) { if (e && e.textContent !== lockTxt()) e.textContent = lockTxt(); return; }
      clearInterval(me.tmT);
      if (e) e.textContent = "이제 풀 수 있어요!";
      card.querySelector(".cq-btns").innerHTML = '<button type="button" class="cq-go" data-a="re">📝 문제 풀기</button><button type="button" class="cq-go n" data-a="x">닫기</button>';
    };
    f();
    me.tmT = setInterval(f, 250);
    wire();
  }
  function noApple() {
    var c = frame(false);
    cur = { done: true };
    c.innerHTML = topHtml() +
      '<div class="cq-big no" style="margin-top:14px">🍎 사과가 없어요</div>' +
      '<div class="cq-tip">사과나무 앞에서 <b>「🌳 흔들기」</b>를 눌러 사과를 모아요.<br>빨간 사과가 열린 나무를 찾아봐요. 사과는 조금씩 다시 열려요.<br>사과 1개로 문제 ' + CFG.APPLE_Q + '개 · <b>' + CFG.NEED + '문제를 맞히면 ' + CI + ' 1코인</b> · 코인으로 게임에 들어가요!</div>' +
      '<div class="cq-btns"><button type="button" class="cq-go" data-a="x">알겠어요</button></div>';
    wire();
  }
  function choose() {
    var c = frame(false), a = apples(), lf = qLeft();
    cur = { done: true };
    c.innerHTML = topHtml() +
      '<div class="cq-q" style="text-align:center;margin-top:9px">어떤 사과로 풀까요?</div>' +
      '<div class="cq-pick"><button type="button" class="cq-pk" data-a="n"' + (!canQ() ? " disabled" : "") + '>🍎 사과 문제<small>맞히면 +1 · ' + (lf ? "남은 문제 " + lf + "개" : "사과 1개 = " + CFG.APPLE_Q + "문제 · 사과 " + a + "개") + '</small></button>' +
      '<button type="button" class="cq-pk g" data-a="g">✨ 황금 사과 문제<small>맞히면 +' + CFG.GOLD_STEP + " · 황금 사과 " + st.g + "개</small></button></div>" + barHtml(st.p);
    wire();
  }
  function start(gold) {
    if (lockLeft()) return rest();
    busy = true;
    loadBank(function (ok) {
      busy = false;
      if (!ok) {
        var c0 = frame(false);
        cur = { done: true };
        c0.innerHTML = topHtml() + '<div class="cq-big no" style="margin-top:14px">문제를 못 불러왔어요</div><div class="cq-sub">인터넷을 확인하고 다시 눌러 주세요. (사과는 그대로예요)</div><div class="cq-btns"><button type="button" class="cq-go" data-a="x">닫기</button></div>';
        return wire();
      }
      if (gold ? st.g < 1 : !canQ()) return gold ? open() : noApple();
      var q = pick(grade());
      if (!q) return close();
      // 사과를 먼저 써요(문제를 보고 닫아도 사과는 쓴 것). 사과 1개 = 문제 APPLE_Q개: 남은 문제가 있으면 사과를 안 씀
      var fresh = false;
      if (!gold) {
        if (qLeft() < 1) { setApples(apples() - 1); setLeft(CFG.APPLE_Q); fresh = true; }
        setLeft(qLeft() - 1);
      }
      var no = CFG.APPLE_Q - qLeft(); // 이 사과의 몇 번째 문제
      // 2026-11-30 선생님: 모든 퀴즈를 하트 특공대 카드처럼 — 시간 제한(20초, 1~2학년 30초) + 한 번만. 시간이 다 되면 못 맞힌 것(+0)
      var sec = q.g <= 2 ? 30 : 20;
      cur = { q: q, gold: gold, done: false, t0: Date.now(), no: no, sec: sec, end: performance.now() + sec * 1000, last: sec };
      var c = frame(gold);
      var h = topHtml("", gold ? "✨🍎 1개를 썼어요" : (fresh ? "🍎 1개 → " : "🍎 ") + "문제 " + no + "/" + CFG.APPLE_Q); // 문제를 푸는 동안은 닫기 없음(답을 골라야 끝)
      h += '<div class="cq-h"><span class="cq-ic">' + (gold ? "✨" : "🍎") + "</span><div><b>" + (gold ? "황금 사과 문제!" : "사과 문제!") + "</b><small>맞히면 +" + (gold ? CFG.GOLD_STEP : 1) + " · " + CFG.NEED + "개 모으면 코인 1개</small></div></div>";
      h += '<div class="cq-q">' + esc(q.q) + '</div><div class="cq-cs">';
      q.ch.forEach(function (o, i) { h += '<button type="button" class="cq-c" data-i="' + i + '"><i>' + (i + 1) + "</i>" + esc(o.t) + "</button>"; });
      h += '</div><div class="cq-tr"><div class="cq-tm"><i></i></div><span class="cq-sec">' + sec + '초</span></div><div class="cq-msg"></div><div class="cq-fx"></div>';
      c.innerHTML = h;
      wire();
      var cq = cur;
      cq.tmT = setInterval(function () {   // 실제 시계로(화면이 바빠도)
        if (cur !== cq || cq.done || !card) return clearInterval(cq.tmT);
        var tn = performance.now(), fr = window.PLAZA_FROZEN && PLAZA_FROZEN();   // 얼음(freeze.js) 동안은 시간이 안 흐름(2026-11-30)
        if (fr && cq.fz) cq.end += tn - cq.fz;
        cq.fz = fr ? tn : 0;
        if (fr) return;
        var ms = cq.end - tn, bi = card.querySelector(".cq-tm i"), tr = card.querySelector(".cq-tr"), sl = card.querySelector(".cq-sec");
        if (bi) bi.style.transform = "scaleX(" + Math.max(0, Math.min(1, ms / (cq.sec * 1000))).toFixed(3) + ")";
        var s2 = Math.max(0, Math.ceil(ms / 1000));
        if (s2 !== cq.last) { cq.last = s2; if (sl) sl.textContent = s2 + "초"; if (s2 <= 5 && tr) tr.classList.add("low"); }
        if (ms <= 0) { clearInterval(cq.tmT); answer(-1); }
      }, 100);
    });
  }
  function answer(i) {   // i = -1: 시간이 다 됨
    if (!cur || cur.done || !cur.q) return;
    if (i >= 0 && Date.now() - cur.t0 < 350) return; // 📝를 두 번 톡톡 누른 것이 답이 되지 않게
    var q = cur.q, o = i >= 0 ? q.ch[i] : null;
    if (i >= 0 && !o) return;
    cur.done = true; clearInterval(cur.tmT);
    var ok = !!(o && o.ok), gold = cur.gold, okIdx = 0, lk = i >= 0 && noteAns(ok);
    q.ch.forEach(function (x, j) { if (x.ok) okIdx = j; });
    card.querySelectorAll(".cq-c").forEach(function (b, j) {
      b.disabled = true;
      if (j === okIdx) b.classList.add("ok");
      else if (j === i) b.classList.add("no");
      else b.classList.add("dim");
    });
    var p0 = st.p, c0 = st.c;
    op({ k: "q", ok: ok, gold: gold }, null);
    var got = st.c - c0;
    try { var tp = card.querySelector(".cq-top"); if (tp) tp.outerHTML = topHtml(""); var trr = card.querySelector(".cq-tr"); if (trr) trr.style.display = "none"; } catch (e) {} // 위 칸 숫자를 새로(🪙·✨🍎) + 이제 닫기 · 시간 막대 자리에 결과
    if (gold) { try { if (G() && G().fns && G().fns.Kt) G().fns.Kt(G().Y, ok ? "✨ +" + CFG.GOLD_STEP : "✨", 1.4); } catch (e) {} }
    var msg = card.querySelector(".cq-msg"), h = "";
    if (ok) {
      h += '<div class="cq-fb ok"><b>⭕ 정답! ' + (gold ? "✨ +" + CFG.GOLD_STEP : "+1") + "</b></div>";
      sound(got ? "fanfare" : "ding");
      sparkle(okIdx, gold ? 22 : 12);
    } else {
      h += '<div class="cq-fb no"><b>' + (i < 0 ? "⏰ 시간이 다 됐어요!" : "❌ 아쉬워요!") + "</b><span>초록색이 정답이에요 · 이번 문제는 +0</span></div>";
      sound("beep");
    }
    if (got) {
      h += '<div class="cq-coin">🎉 ' + CI + ' 코인 ' + got + "개를 받았어요! 이제 게임에 들어갈 수 있어요</div>";
      try { var GG = G(); if (GG && GG.fns) { GG.fns.Kt(GG.Y, "코인 +" + got, 2.2); if (GG.fns.fs) GG.fns.fs(GG.Y.x, 1.6, GG.Y.z, 26, 16766011, 2.6); } if (NET.emo) NET.emo("🎉"); } catch (e) {}
    }
    h += barHtml(got ? st.p : Math.max(p0, st.p));
    var a = apples(), lf = qLeft();
    if (lk) h += '<div class="cq-lk">🔒 틀린 문제가 많아서 ' + CFG.GUESS_SEC + '초 동안 쉬어요. 다음에는 문제를 끝까지 읽고 천천히 골라요.</div>';
    h += '<div class="cq-btns">';
    if (lk) { if (isT()) h += '<button type="button" class="cq-go" data-a="un">👩‍🏫 바로 풀기</button>'; }
    else if (st.g >= 1) h += '<button type="button" class="cq-go g" data-a="g">✨ 황금 사과 문제</button>';
    if (lk) { /* 쉬는 동안은 다음 문제 단추 없음 */ }
    else if (lf >= 1) h += '<button type="button" class="cq-go" data-a="n">➡️ 다음 문제 (남은 ' + lf + ")</button>";
    else h += '<button type="button" class="cq-go" data-a="n"' + (a < 1 ? " disabled" : "") + ">🍎 사과 1개로 " + CFG.APPLE_Q + "문제 더 (🍎" + a + ")</button>";
    h += '<button type="button" class="cq-go n" data-a="x">닫기</button></div>';
    msg.innerHTML = h;
    // 진행 막대가 차오르는 움직임(코인을 받았으면 꽉 찼다가 남은 수로)
    var bi = msg.querySelector(".cq-bar i");
    if (bi && got) { bi.style.width = "100%"; setTimeout(function () { if (bi) { bi.style.transition = "none"; bi.style.width = "0%"; void bi.offsetWidth; bi.style.transition = ""; bi.style.width = Math.round(100 * st.p / CFG.NEED) + "%"; } }, 700); }
    wire();
    try { card.scrollTop = card.scrollHeight; } catch (e) {}
  }
  function sparkle(idx, n) {
    var fx = card && card.querySelector(".cq-fx"), b = card && card.querySelectorAll(".cq-c")[idx];
    if (!fx || !b) return;
    var cr = card.getBoundingClientRect(), r = b.getBoundingClientRect(), x = r.left - cr.left + r.width / 2, y = r.top - cr.top + r.height / 2 + card.scrollTop;
    var cols = ["#ffd43b", "#ff8787", "#74c0fc", "#69db7c", "#da77f2", "#ffa94d"];
    for (var k = 0; k < n; k++) {
      var s = document.createElement("i");
      s.className = "cq-sp";
      var an = Math.random() * 6.283, d = 40 + Math.random() * 70;
      s.style.cssText = "left:" + x + "px;top:" + y + "px;background:" + cols[k % cols.length] + ";--x:" + Math.cos(an) * d + "px;--y:" + Math.sin(an) * d + "px";
      fx.appendChild(s);
    }
    setTimeout(function () { if (fx) fx.innerHTML = ""; }, 1000);
  }
  function wire() {
    if (!card) return;
    card.onclick = function (e) {
      var b = e.target.closest && e.target.closest("button");
      if (!b || b.disabled) return;
      if (b.hasAttribute("data-i")) return answer(+b.getAttribute("data-i"));
      var a = b.getAttribute("data-a");
      if (a === "x") {
        if (cur && !cur.done && cur.q) { // 풀다가 닫음: 쓴 사과는 그대로, 못 맞힌 것으로(황금 사과도 씀)
          cur.done = true;
          op({ k: "q", ok: false, gold: cur.gold }, null);
        }
        sound("click");
        return close();
      }
      if (a === "un") jput("plaza.qLock", { who: who(), h: [], until: 0 }); // 선생님 기기만 단추가 있음
      if (a === "un" || a === "re") { if (cur && cur.tmT) clearInterval(cur.tmT); cur = null; return open(); }
      if (a === "n") { cur = null; return start(false); }
      if (a === "g") { cur = null; return start(true); }
    };
  }

  // ---------- 황금 사과(plaza_home.js가 주울 때 부름) ----------
  function addGold() { op({ k: "gold" }, null); }

  // ---------- 게임 들어가기(games.js) ----------
  function passOk(T) { var p = jget("plaza.coinPass", null); return !!(p && T && T.wid && p.wid === T.wid && p.until > Date.now() && p.who === who()); }
  // 들어갈까요? 창에 쓸 것: {free, why, have}
  function entry(T) {
    if (isT()) return { free: true, why: "teacher" };
    if (!entryOn()) return { free: true, why: "off" };
    if (passOk(T)) return { free: true, why: "pass" };
    return { free: false, have: st.c };
  }
  function note(T) {
    var e = entry(T);
    if (e.why === "teacher") return "<div style='margin-top:6px;font-size:13px;color:#7048e8;font-weight:800'>👩‍🏫 선생님은 코인 없이 들어가요</div>";
    if (e.why === "off") return "<div style='margin-top:6px;font-size:13px;color:#2f9e44;font-weight:800'>🎉 오늘은 코인 없이 들어가요</div>";
    if (e.why === "pass") return "<div style='margin-top:6px;font-size:13px;color:#2f9e44;font-weight:800'>" + CI + " 방금 낸 코인으로 다시 들어가요</div>";
    if (e.have >= 1) return "<div style='margin-top:6px;font-size:14px;color:#8a4b00;font-weight:900'>" + CI + " 1개를 내고 들어가요 (내 코인 " + e.have + "개)</div>";
    return "<div style='margin-top:8px;padding:8px 10px;border-radius:12px;background:#fff4e0;font-size:14px;color:#8a4b00;font-weight:900;line-height:1.5'>" + CI + " 코인이 없어요!<br>사과로 문제를 " + CFG.NEED + "개 맞히면 1코인 (지금 " + st.p + "/" + CFG.NEED + ")</div>";
  }
  function label(T) {
    var e = entry(T);
    return e.free ? "🚪 들어가기" : e.have >= 1 ? "코인 1개 내고 들어가기" : "📝 문제 풀러 가기";
  }
  // 코인 내기: cb(true) = 들어가요 · cb(false) = 못 들어감(코인 없음 → 문제 카드)
  function pay(T, cb) {
    var e = entry(T);
    // plaza.coinEnt = 지금 하는 게임에 코인을 내고 들어갔는지(back.js가 서버에 pd로 알림 → 감염 술래잡기가 시작되면 돌려받음). 무료로 들어가면 지움
    if (e.free) { if (e.why !== "pass") jput("plaza.coinEnt", null); return cb(true); }
    if (!(st.c >= 1)) { cb(false); setTimeout(function () { open(); }, 150); return; }
    var done = false;
    var fin = function (ok, free) {
      if (done) return;
      done = true;
      jput("plaza.coinEnt", ok && !free ? { wid: T.wid || "", who: who(), t: Date.now() } : null);
      if (ok) jput("plaza.coinPass", { wid: T.wid || "", until: Date.now() + CFG.PASS_MIN * 60000, who: who() });
      if (!ok) setTimeout(function () { refuse(); }, 150);
      cb(ok);
    };
    var cache = st.c;
    op({ k: "pay", w: T.wid || "" }, function (r) { fin(!!r.ok, !!r.free); });
    if (srv) setTimeout(function () { fin(cache >= 1); }, CFG.PAY_WAIT); // 서버 답이 늦으면 이 기기 숫자로(편지는 다시 연결되면 서버가 셈)
  }
  function refuse() {
    var c = frame(false);
    cur = { done: true };
    c.innerHTML = topHtml() + '<div class="cq-big no" style="margin-top:14px">' + CI + ' 코인이 없어요</div><div class="cq-tip">사과로 문제를 ' + CFG.NEED + "개 맞히면 1코인이에요. 지금 " + st.p + "/" + CFG.NEED + '</div><div class="cq-btns"><button type="button" class="cq-go" data-a="n"' + (!canQ() ? " disabled" : "") + '>📝 문제 풀기</button><button type="button" class="cq-go n" data-a="x">닫기</button></div>';
    wire();
  }

  // ---------- 선생님 판: 코인 입장 켜기·끄기 · 코인 주기 ----------
  var tPanel = null, tList = null, gv = null, gvSel = {}, gvMsg = "";
  function tMount() {
    var panel = document.getElementById("panel");
    if (!panel || tPanel) return;
    tPanel = document.createElement("div");
    tPanel.id = "coinSec";
    // 2026-11-30 선생님: 설명 두 줄을 빼고, 켜기·끄기 단추 하나 대신 「자유 입장」·「코인 입장」 둘 중 고르기(고른 쪽이 파랗게), 코인 주기의 작은 글 뺌
    tPanel.innerHTML = '<h3>' + CI + ' 사과 코인</h3><div class="cS"></div>' +
      '<div class="pg cEnt"><button class="pb" type="button" id="csFree">자유 입장<small>자유롭게 입장하기</small></button><button class="pb" type="button" id="csCoin">코인 입장<small>공부해서 입장하기</small></button></div>' +
      '<div class="pg"><button class="pb wide" type="button" id="csGive">' + CI + ' 코인 주기</button></div>';
    var ws = document.getElementById("worldSec"), gs = document.getElementById("gradeSec"), after = ws || gs;
    if (after && after.nextSibling) panel.insertBefore(tPanel, after.nextSibling);
    else panel.insertBefore(tPanel, panel.firstChild);
    // 자유 입장 = 열린 월드에 코인·문제 없이 들어감(잠긴 월드는 그대로 잠김) · 코인 입장 = 코인 1개를 내고 들어감. 서버 편지는 예전 켜기·끄기와 같음({t:"con", on})
    var setEntry = function (on) {
      if (!srv) return alert("자유 입장·코인 입장 고르기는 서버 반(반 코드로 들어온 광장)에서 돼요.\n서버가 없는 주소에서는 광장 주소 끝에 ?coin=0 을 붙이면 그 기기만 코인 없이 들어가요.");
      if (on === srvOn) return;
      var sent = false;
      try { sent = NET.cloud.send({ t: "con", on: on }); } catch (e) {}
      if (!sent) return alert("서버와 잠깐 연결이 끊겼어요. 조금 뒤 다시 눌러 주세요.");
      srvOn = on; // 바로 고른 쪽을 보여 줌(서버 답 coinon/coins가 오면 그 값으로)
      tDraw();
      draw(true);
    };
    tPanel.querySelector("#csFree").onclick = function () { setEntry(false); };
    tPanel.querySelector("#csCoin").onclick = function () { setEntry(true); };
    tPanel.querySelector("#csGive").onclick = function () { giveOpen(); };
    tDraw();
    setInterval(function () { if (tPanel) tDraw(); }, 2500);
  }
  function tDraw() {
    if (!tPanel) return;
    var t = isT();
    tPanel.hidden = !t;
    if (!t) return;
    var sEl = tPanel.querySelector(".cS"), coinOn = srv ? srvOn : !OFF;
    tPanel.querySelector("#csFree").classList.toggle("on", !coinOn);
    tPanel.querySelector("#csCoin").classList.toggle("on", coinOn);
    var note = srv ? "" : "<span style='color:#c2410c'>서버가 없는 광장이라 코인은 기기마다 따로 저장돼요(이 기기: 주소 ?coin=0 이면 자유 입장).</span>";
    if (sEl.innerHTML !== note) sEl.innerHTML = note;
  }
  function giveOpen() {
    if (!srv) return alert("코인 주기는 서버 반(반 코드로 들어온 광장)에서만 학생 기기로 가요.\n지금은 서버가 없는 광장이에요.");
    if (gv) return;
    gv = document.createElement("div");
    gv.id = "cgOv";
    gv.innerHTML = '<div id="cgCard"><div class="cgH"><b>' + CI + ' 코인 주기</b><button type="button" class="cgX" data-a="x">✕</button></div>' +
      '<div class="cgN">학생을 눌러 고르고(여러 명 가능) 숫자를 정해 「주기」. 빼기(−)도 돼요(0 아래로는 안 내려가요). 초록 점 = 지금 들어와 있음</div><div class="cgL"></div>' +
      '<div class="cgF"><button type="button" data-a="dn">−</button><input type="number" id="cgNum" value="1" min="-99" max="99" step="1" inputmode="numeric"><button type="button" data-a="up">+</button>' +
      '<button type="button" class="m" data-a="give">고른 학생에게 주기</button><button type="button" class="a" data-a="all">모두에게</button><button type="button" data-a="none">고르기 지우기</button><button type="button" data-a="greset" title="고른 학생의 「오늘은 내가 요리사!」 장을 1장부터 다시(집·사과·코인·옷은 그대로)">🍳 요리사 장 처음부터</button>' +
      '<button type="button" data-a="htk" title="고른 학생에게 승부의 방 도전권을 위 숫자만큼 더 줘요(어느 월드에서나 쓸 수 있어요, 빼기도 돼요)">🗝️ 도전권 주기</button><button type="button" data-a="pwo1" title="고른 학생에게도 선물 상자에서 펫·꼬리가 나오게(승부의 방을 아직 못 깼어도)">🎁 펫·꼬리 열어 주기</button><button type="button" data-a="pwo0" title="선생님이 열어 준 것만 다시 잠가요(승부의 방 도전에 성공한 학생은 그대로 열려 있어요)">🔒 펫·꼬리 잠그기</button></div><div class="cgMsg"></div></div>';
    guard(gv);
    gv.addEventListener("keydown", function (e) { e.stopPropagation(); }, true);
    if (window.PLZ_TAPOUT) PLZ_TAPOUT(gv, function () { giveClose(); }); // 바깥 톡 = 닫기(목록을 끌다 바깥에서 떼면 안 닫힘)
    gv.addEventListener("click", function (e) {
      if (e.target === gv) return;
      var b = e.target.closest && e.target.closest("button");
      if (!b || b.disabled) return;
      var a = b.getAttribute("data-a"), inp = gv.querySelector("#cgNum"), n = parseInt(inp.value, 10) || 0;
      if (b.hasAttribute("data-n")) { var nm = b.getAttribute("data-n"); if (gvSel[nm]) delete gvSel[nm]; else gvSel[nm] = 1; return gvDraw(); }
      if (a === "x") return giveClose();
      if (a === "dn" || a === "up") { n = Math.max(-99, Math.min(99, n + (a === "up" ? 1 : -1))); if (!n) n = a === "up" ? 1 : -1; inp.value = n; return gvDraw(); }
      if (a === "none") { gvSel = {}; return gvDraw(); }
      if (a === "pwo1" || a === "pwo0") { // 2026-12-10: 펫·꼬리 선물 상자 열어 주기·잠그기(승부의 방 도전 성공과 따로)
        var pn = Object.keys(gvSel), pv = a === "pwo1" ? 1 : 0;
        if (!pn.length) { gvMsg = "먼저 학생을 골라 주세요"; return gvDraw(); }
        NET.cloud.send({ t: "pwopen", names: pn, v: pv });
        gvMsg = pn.length + "명에게 펫·꼬리 선물 상자를 " + (pv ? "열어 주었어요" : "다시 잠갔어요(승부의 방 도전에 성공한 학생은 그대로)");
        return gvDraw();
      }
      if (a === "htk") { // 2026-12-17: 승부의 방 도전권 더 주기(위 숫자만큼, 빼기도 됨)
        var hn = Object.keys(gvSel);
        if (!hn.length) { gvMsg = "먼저 학생을 골라 주세요"; return gvDraw(); }
        if (!n) { gvMsg = "숫자를 정해 주세요"; return gvDraw(); }
        n = Math.max(-99, Math.min(99, n));
        NET.cloud.send({ t: "htk", names: hn, n: n });
        gvMsg = hn.length + "명에게 승부의 방 도전권 " + (n > 0 ? "+" : "") + n + "개 보냈어요";
        return gvDraw();
      }
      if (a === "greset") { // 2026-12-02: 같은 패드를 쓴 친구·선생님과 깬 판 때문에 장이 다 열려 버린 학생을 1장부터로
        var gn = Object.keys(gvSel);
        if (!gn.length) { gvMsg = "먼저 학생을 골라 주세요"; return gvDraw(); }
        if (!confirm(gn.join(", ") + "\n\n「오늘은 내가 요리사!」 장을 1장부터 다시 시작하게 할까요?\n(집·사과·코인·옷은 그대로예요. 학생이 다음에 요리사 게임을 열 때 바뀌어요)")) return;
        NET.cloud.send({ t: "greset", names: gn, g: "jangteo3d" });
        gvMsg = gn.length + "명의 요리사 장을 1장부터로 바꿨어요";
        return gvDraw();
      }
      if (!n) { gvMsg = "숫자를 정해 주세요"; return gvDraw(); }
      n = Math.max(-99, Math.min(99, n));
      if (a === "give") {
        var names = Object.keys(gvSel);
        if (!names.length) { gvMsg = "먼저 학생을 골라 주세요"; return gvDraw(); }
        NET.cloud.send({ t: "cgive", names: names, n: n });
        gvMsg = names.length + "명에게 코인 " + (n > 0 ? "+" : "") + n + "개 보냈어요";
      } else if (a === "all") {
        if (!confirm(n > 0 ? "우리 반 모두에게 코인 " + n + "개를 줄까요?" : "우리 반 모두에게서 코인 " + -n + "개를 뺄까요?")) return;
        NET.cloud.send({ t: "cgive", all: true, n: n });
        gvMsg = "모두에게 코인 " + (n > 0 ? "+" : "") + n + "개 보냈어요";
      }
      gvDraw();
    });
    gv.querySelector("#cgNum").addEventListener("input", function () { gvDraw(); });
    document.body.appendChild(gv);
    gvMsg = "";
    gvSel = {}; // 열 때마다 새로 고름(지난번 고른 학생에게 또 주지 않게)
    gvDraw();
    try { NET.cloud.send({ t: "clist" }); } catch (e) {}
  }
  function giveClose() { if (gv && gv.parentNode) gv.parentNode.removeChild(gv); gv = null; }
  function gvDraw() {
    if (!gv) return;
    var L = gv.querySelector(".cgL"), list = tList && tList.list ? tList.list : null;
    if (!list) L.innerHTML = '<div style="grid-column:1/-1;font-weight:800;color:#6a7a90;padding:8px">학생 목록을 불러오는 중…</div>';
    else if (!list.length) L.innerHTML = '<div style="grid-column:1/-1;font-weight:800;color:#6a7a90;padding:8px">아직 들어온 학생이 없어요</div>';
    else {
      var h = "";
      list.forEach(function (s) {
        h += '<button type="button" class="cgS' + (gvSel[s.name] ? " on" : "") + '" data-n="' + esc(s.name) + '"><span class="dot' + (s.on ? " y" : "") + '"></span>' + esc(s.name) + "<small>" + CI + " " + s.c + " · " + s.p + "/" + (tList.need || CFG.NEED) + (s.g ? " · ✨🍎" + s.g : "") + (s.hs ? " · ⭐도전 성공" : s.po ? " · 🎁펫·꼬리" : "") + (s.tk ? " · 🗝️" + s.tk : "") + "</small></button>";
      });
      L.innerHTML = h;
    }
    var n = parseInt(gv.querySelector("#cgNum").value, 10) || 0, k = Object.keys(gvSel).length;
    var gb = gv.querySelector('[data-a="give"]');
    gb.textContent = (k ? "고른 " + k + "명에게 " : "고른 학생에게 ") + "코인 " + (n > 0 ? "+" : "") + n;
    gb.disabled = !k || !n;
    gv.querySelector('[data-a="all"]').textContent = "모두에게 코인 " + (n > 0 ? "+" : "") + n;
    gv.querySelector(".cgMsg").textContent = gvMsg;
  }

  // ---------- 매 0.25초: 그리기 · 사과 저장 · 선물 알림 ----------
  function tick() {
    if (!G()) return;
    loadLocalApples();
    saveLocalApples();
    draw(false);
    if (!tPanel && document.getElementById("panel")) tMount();
    if (gift && show() && !ov) {
      var n = gift, g = G();
      gift = 0;
      try {
        g.fns.Ln("🎁 선생님 선물", n > 0 ? "선생님이 코인 " + n + "개를 주셨어요!" : "선생님이 코인을 " + -n + "개 가져가셨어요", null, 4);
        if (n > 0) { sound("fanfare"); g.fns.Kt(g.Y, "코인 +" + n, 2.4); if (g.fns.fs) g.fns.fs(g.Y.x, 1.6, g.Y.z, 26, 16766011, 2.6); }
      } catch (e) { gift = n; }
    }
    // 사과가 생기면 문제 모음을 미리 받아 둠(처음 누를 때 기다리지 않게)
    if (!bankState && (apples() > 0 || st.g > 0)) loadBank(function () {});
  }
  setInterval(tick, 250);

  window.PLAZA_COIN = {
    cfg: CFG,
    onCloud: onCloud,
    addGold: addGold,
    entry: entry,
    note: note,
    label: label,
    pay: pay,
    open: open,
    close: close,
    // 시험용
    isOpen: function () { return !!ov; }, // 문제 카드를 보는 중(net.js가 위치 편지·ping을 아낌)
    state: function () { return { c: st.c, p: st.p, g: st.g, apples: apples(), left: qLeft(), lock: lockLeft(), srv: srv, on: entryOn(), pending: box.ops.length, open: !!ov, q: cur && cur.q ? { s: cur.q.s, g: cur.q.g, gold: cur.gold } : null, done: !!(cur && cur.done) }; },
    answer: answer,
    correctIndex: function () { if (!cur || !cur.q) return -1; for (var i = 0; i < cur.q.ch.length; i++) if (cur.q.ch[i].ok) return i; return -1; },
    op: op, // 숫자를 바꾸는 일(sign.js 간판 뽑기가 씀)
    coins: function () { return st.c; },
    server: function () { return srv && !tch; }, // 코인을 서버가 세는 기기인가(선생님 기기는 이 기기에 저장)
    setLocal: function (s) { local = clean(s); jput(LK, local); recompute(); draw(true); }, // 서버 없는 시험판에서만 씀
    giveOpen: giveOpen,
    list: function () { return tList; },
  };
})();
