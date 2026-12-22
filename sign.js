/* 우리 집 간판 고르기·뽑기 — 2026-12-02 선생님: "간판 종류 8개, 학생들이 뽑기로 뽑아서 바꾸게, 글자색도 바꾸게(검은 간판에 검은 글씨면 안 보이니까)"
 * - 광장 「🏠 광장으로」 단추 옆 「🏷️ 우리 집 간판」 → 창: 미리 보기 · 간판 8종(가진 것만 고름, 없는 것은 ?) · 글자색(기본 + 8색) · 🎁 간판 뽑기(코인 1개, 아직 없는 간판만 나옴)
 * - 서버 반: 뽑기는 coin.js 편지(cop k:'plq') — 서버가 골라 줌(같은 간판 두 번 안 나옴), 고르기는 {t:'plqset'} → 반 친구 모두의 화면에 그 집 간판이 바뀜(net.js relabel)
 * - 서버 없는 시험판: 이 기기에만(localStorage plaza.plq)
 * - 간판 그림은 캐릭터3D/pipeline/plaza_plaque.js(PLAZA_PLAQUE, 힉스필드 그림 8장 plaque/plaques.webp)
 * - 집 모양(2026-12-02 선생님: "집 디자인도 간판처럼 뽑기로 얻고, 자기가 골라서"): 0 기본 집 + 트리포 집 7종(딸기·빵·곰돌이·구름·컵케이크·수박·찻주전자).
 *   뽑기는 cop k:'hse'(코인 1개, 아직 없는 모양만), 고르기는 plqset의 h. 3D 모양은 캐릭터3D/pipeline/plaza_models.js(PLM.house)
 * 시험 손잡이 window.PLAZA_SIGN: open·close·state·draw(결과를 기다리는 Promise)·pick(s)·color(c)·drawHouse()·pickHouse(h)
 */
(function () {
  "use strict";
  if (window.PLAZA_SIGN) return;
  var HCOST = (window.PLAZA_COIN && PLAZA_COIN.cfg && PLAZA_COIN.cfg.HSE) || 20; // 집 모양 뽑기(2026-12-03 선생님: 코인 20개를 모아야 집 하나)
  var PLQ_COST = (window.PLAZA_COIN && PLAZA_COIN.cfg && PLAZA_COIN.cfg.PLQ_COST) || 12; // 집 간판 뽑기 값(2026-12-03 선생님: 코인 12개, coin.js CFG·서버 PLQ_COST와 같게)
  var NEAR = 8; // 내 집에서 이만큼(m) 안에 있을 때만 꾸미기 단추
  function jget(k, d) { try { var v = JSON.parse(localStorage.getItem(k)); return v == null ? d : v; } catch (e) { return d; } }
  function jput(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
  function online() { return !!(window.NET && NET.online); }
  function isT() { return !!(window.NET && NET.online && NET.role === "teacher"); }
  function G() { return window.NET && NET.G; }
  function clean(p) {
    p = p && typeof p === "object" ? p : {};
    var own = Array.isArray(p.own) ? p.own.filter(function (x) { return x >= 1 && x <= 7; }) : [];
    var s = p.s | 0, c = p.c == null ? -1 : p.c | 0;
    if (s < 0 || s > 7 || (s && own.indexOf(s) < 0)) s = 0;
    if (c < -1 || c > 7) c = -1;
    var ho = Array.isArray(p.ho) ? p.ho.filter(function (x) { return x >= 1 && x <= 7; }) : [];
    ho = ho.filter(function (x, i) { return ho.indexOf(x) === i; });
    var h = p.h | 0;
    if (h < 0 || h > 7 || (h && ho.indexOf(h) < 0)) h = 0;
    return { own: own.filter(function (x, i) { return own.indexOf(x) === i; }), s: s, c: c, ho: ho, h: h };
  }
  // 서버 없는 시험판: 이 기기 기억을 한 번 읽어 두고 그 뒤로는 이것을 씀(2026-12-06 선생님: "이미 뽑은 간판·집이 또 나와요"
  //  — 저장소가 막힌 기기·창(앱 안 미리 보기 등)에서는 읽을 때마다 빈 기록이 와서, 코인은 줄었는데 뽑은 것은 잊어 같은 것이 다시 나왔음)
  var MEM = null;
  // 시험판 선생님(?teacher)이 고른 간판·집은 따로(plaza.plq.t): 예전엔 '모두 열림'이 학생 기록(plaza.plq)에 적혀, 같은 패드의 학생 시험판에서도 다 뽑은 것으로 보였음(2026-12-22)
  function LK() { return simT() ? "plaza.plq.t" : "plaza.plq"; }
  function local() { if (!MEM) MEM = clean(jget(LK(), null) || (simT() ? jget("plaza.plq", null) : null)); return clean(MEM); }
  var ALL7 = [1, 2, 3, 4, 5, 6, 7];
  // 선생님(서버 반, 선생님 집이 있을 때)은 간판·집 모양이 모두 열려 있어요(2026-12-17 선생님: "선생님은 관리자 모드라서 모든 게 다 열려 있게")
  // 서버 없는 시험판의 선생님(주소 ?teacher)도 똑같이 모두 열림(2026-12-17 시험판·진짜 서버 비교에서 찾음)
  function simT() { try { return !online() && new URLSearchParams(location.search).has("teacher"); } catch (e) { return false; } }
  function tAll() { return (isT() && NET.myPlot != null) || simT(); }
  function me() { if (tAll()) { var q = (online() ? NET.plqMe : local()) || {}; return clean({ own: ALL7, ho: ALL7, s: q.s, c: q.c, h: q.h }); } return online() ? clean(NET.plqMe) : local(); }
  function setMe(p) {
    p = clean(p);
    if (online()) {
      NET.plqMe = p;
      NET.plqs = NET.plqs || {};
      if (NET.name) NET.plqs[NET.name] = [p.s, p.c, p.h];
      try { NET.relabel(); } catch (e) {}
    } else {
      MEM = clean(p);
      jput(LK(), MEM);
      applyLocal();
    }
  }
  // 서버 없는 시험판: 내 집 간판 칸에 이 기기 기억을 넣고 다시 그림
  function applyLocal() {
    var g = G();
    if (!g || !g.SG || !g.SG.items || online()) return;
    var p = local();
    for (var k = 0; k < g.D.length; k++) {
      if (g.D[k].mine && g.SG.items[k]) { g.SG.items[k][2] = p.s; g.SG.items[k][3] = p.c; }
      // 집 모양: 내 집은 고른 것, 시험판 가짜 친구 집은 이름으로 이것저것(셋 중 하나는 기본 집)
      if (window.PLM) {
        if (g.D[k].mine) PLM.house(k, p.h);
        else if (g.SG.items[k]) { var t = String(g.SG.items[k][0] || ""), hh = 7; for (var i = 0; i < t.length; i++) hh = (hh * 31 + t.charCodeAt(i)) >>> 0; PLM.house(k, /빈 집/.test(t) || hh % 3 === 0 ? 0 : hh % 7 + 1); }
      }
    }
    try { g.SG.draw(g.SG.tex.userData.g); g.SG.tex.needsUpdate = true; } catch (e) {}
  }
  function myText() { return online() && NET.name ? NET.name + " 집" : "나의 집"; }
  function coins() { return window.PLAZA_COIN && PLAZA_COIN.coins ? PLAZA_COIN.coins() : 0; }
  function draw(cv, s, c, text) {
    var g = cv.getContext("2d");
    g.clearRect(0, 0, cv.width, cv.height);
    window.PLAZA_PLAQUE && PLAZA_PLAQUE(g, text, false, 0, 0, cv.width, cv.height, false, window.PLAZA_PLAQUE.font, s, c);
  }

  // ---------- 단추 ----------
  var btn = null, ov = null, busy = false, msg = "";
  var css = document.createElement("style");
  css.textContent =
    "#signBtn{position:fixed;z-index:5;border:0;border-radius:999px;padding:7px 12px;font:900 15px/1 sans-serif;font-family:inherit;color:#a0410c;background:rgba(255,255,255,.93);box-shadow:0 2px 8px rgba(30,60,100,.18);cursor:pointer}" +
    "#signBtn[hidden]{display:none}#signBtn:active{transform:scale(.94)}" +
    "#sgOv{position:fixed;inset:0;z-index:60;display:flex;align-items:flex-start;justify-content:center;overflow:auto;background:rgba(30,20,40,.45);font-family:inherit}" +
    "#sgCard{margin:auto 0;background:#fffaf2;border-radius:22px;padding:14px 16px 16px;width:min(560px,94vw);box-shadow:0 10px 30px rgba(0,0,0,.3);color:#4a2f18}" +
    "#sgCard .h{display:flex;align-items:center;justify-content:space-between;font-size:20px;font-weight:900}#sgCard .x{border:0;background:#f1e6d8;border-radius:50%;width:36px;height:36px;font-size:18px;font-weight:900;cursor:pointer;color:#7a5a3a}" +
    "#sgCard .pv{display:block;margin:8px auto 2px;width:100%;max-width:480px;aspect-ratio:3/1;border-radius:14px;background:radial-gradient(circle at 50% 40%,#d9f2c8,#9fd17f)}" +
    "#sgCard .cap{text-align:center;font-size:12px;font-weight:800;color:#8a7a6a;margin-bottom:6px}" +
    "#sgCard .lb{font-size:14px;font-weight:900;margin:10px 2px 6px}" +
    "#sgCard .gr{display:grid;grid-template-columns:repeat(4,1fr);gap:6px}" +
    "#sgCard .it{position:relative;border:3px solid transparent;border-radius:12px;background:#f3eadf;padding:3px 3px 2px;cursor:pointer;font-family:inherit}" +
    "#sgCard .it canvas{display:block;width:100%;aspect-ratio:3/1}#sgCard .it small{display:block;font-size:11px;font-weight:800;color:#6a5340;margin-top:1px}" +
    "#sgCard .it.on{border-color:#ff8a3d;background:#fff0e0}#sgCard .it.lock{cursor:default}#sgCard .it.lock canvas{filter:grayscale(1) brightness(.55);opacity:.55}" +
    "#sgCard .it.lock b{position:absolute;left:0;right:0;top:22%;text-align:center;font-size:24px;color:#fff;text-shadow:0 2px 4px rgba(0,0,0,.5)}" +
    "#sgCard .cl{display:flex;flex-wrap:wrap;gap:6px}#sgCard .cb{min-width:44px;height:38px;border-radius:12px;border:3px solid #fff;box-shadow:0 0 0 1px #d8c8b4;cursor:pointer;font:900 12px sans-serif;font-family:inherit}" +
    "#sgCard .cb.on{box-shadow:0 0 0 3px #ff8a3d}#sgCard .cb.df{background:#fff;color:#6a5340;padding:0 8px}" +
    "#sgCard .gacha{display:block;width:100%;margin-top:12px;border:0;border-radius:999px;padding:13px;font:900 18px sans-serif;font-family:inherit;color:#fff;background:linear-gradient(#ff9f43,#f76707);box-shadow:0 4px 0 #c24f00;cursor:pointer}" +
    "#sgCard .gacha[disabled]{background:#cfc4b8;box-shadow:0 4px 0 #a99b8b;cursor:default}#sgCard .gacha:active:not([disabled]){transform:translateY(3px);box-shadow:0 1px 0 #c24f00}" +
    "#sgCard .hs .it{padding:4px 2px 3px}#sgCard .hs .it .th{display:block;width:100%;aspect-ratio:1/1;background:url(models/house_thumbs.webp) 0 0/700% 100% no-repeat}#sgCard .hs .it canvas{aspect-ratio:1/1}" +
    "#sgCard .hs .it.lock .th{filter:grayscale(1) brightness(.55);opacity:.55}#sgCard .hs .it.lock b{top:30%}" +
    "#sgCard .sec{margin-top:14px;padding-top:10px;border-top:2px dashed #ead9c4}" +
    "#sgCard .nt{text-align:center;font-size:13px;font-weight:800;color:#8a6a4a;margin-top:6px;min-height:18px}#sgCard .nt.ok{color:#2f9e44;font-size:15px}";
  document.head.appendChild(css);

  function canShow() {
    var go = window.PLAZA_GO_CENTER && PLAZA_GO_CENTER.el;
    var g = G();
    if (!(go && !go.hidden && go.getClientRects().length && g && g.D && (!isT() || tAll()))) return false;
    // 움직이는 화면을 가리지 않게 내 집 근처에 왔을 때만(2026-12-03 선생님)
    var h = g.D.filter(function (x) { return x.mine; })[0], Y = g.Y;
    if (!h || !Y || Y.hidden || (g.S && g.S.loc && g.S.loc !== "village")) return false;
    return Math.hypot(Y.x - h.x, Y.z - h.z) < NEAR;
  }
  function place() {
    var go = window.PLAZA_GO_CENTER && PLAZA_GO_CENTER.el;
    if (!btn || !go) return;
    var r = go.getBoundingClientRect();
    btn.style.left = Math.round(r.right + 6) + "px";
    btn.style.top = Math.round(r.top) + "px";
  }
  function mount() {
    btn = document.createElement("button");
    btn.type = "button";
    btn.id = "signBtn";
    btn.className = "ui";
    btn.textContent = "🏷️ 우리 집 꾸미기";
    btn.hidden = true;
    ["pointerdown", "pointerup", "touchstart", "touchend", "mousedown", "mouseup"].forEach(function (t) { btn.addEventListener(t, function (e) { e.stopPropagation(); }, { passive: true }); });
    btn.addEventListener("click", function (e) { e.preventDefault(); e.stopPropagation(); open(); });
    document.body.appendChild(btn);
  }
  var lastOn = null, localDone = false;
  function tick() {
    if (!localDone && !online() && G() && G().SG) { localDone = true; applyLocal(); }
    var on = canShow();
    if (!btn) { if (!on || !document.body) return; mount(); }
    if (lastOn !== on) { lastOn = on; btn.hidden = !on; }
    if (on) place();
  }
  setInterval(tick, 400);

  // ---------- 창 ----------
  var view = null; // 뽑기 연출 중에 미리 보기에 보여 줄 간판
  var hview = null, hmsg = ""; // 집 모양 뽑기 연출 중 빛나는 칸 · 집 모양 알림 글
  function open() {
    if (ov) return;
    msg = "";
    ov = document.createElement("div");
    ov.id = "sgOv";
    ov.innerHTML = '<div id="sgCard"><div class="h"><span>🏷️ 우리 집 간판·모양</span><button type="button" class="x" data-a="x">✕</button></div>' +
      '<canvas class="pv" width="720" height="240"></canvas><div class="cap">친구들 화면에는 이렇게 보여요</div>' +
      '<div class="lb">간판 고르기</div><div class="gr gs"></div>' +
      '<div class="lb">글자색</div><div class="cl"></div>' +
      '<button type="button" class="gacha" data-a="g"></button><div class="nt"></div>' +
      '<div class="sec"><div class="lb">🏠 집 모양 고르기</div><div class="gr hs"></div>' +
      '<button type="button" class="gacha hg" data-a="hg"></button><div class="nt hn"></div></div></div>';
    ["pointerdown", "pointerup", "touchstart", "touchend", "mousedown", "mouseup", "click", "wheel"].forEach(function (t) { ov.addEventListener(t, function (e) { e.stopPropagation(); }, { passive: true }); });
    ov.addEventListener("keydown", function (e) { e.stopPropagation(); }, true);
    if (window.PLZ_TAPOUT) PLZ_TAPOUT(ov, function () { if (!busy) close(); });
    ov.addEventListener("click", function (e) {
      var b = e.target.closest && e.target.closest("button");
      if (!b || busy) return;
      var a = b.getAttribute("data-a");
      if (a === "x") return close();
      if (a === "g") return gacha();
      if (a === "hg") return gachaHouse();
      if (b.hasAttribute("data-h")) return pickHouse(+b.getAttribute("data-h"));
      if (b.hasAttribute("data-s")) return pick(+b.getAttribute("data-s"));
      if (b.hasAttribute("data-c")) return color(+b.getAttribute("data-c"));
    });
    document.body.appendChild(ov);
    render();
  }
  function close() { if (ov && ov.parentNode) ov.parentNode.removeChild(ov); ov = null; view = null; hview = null; busy = false; }
  function render() {
    if (!ov) return;
    var p = me(), STY = window.PLAZA_PLAQUE_STYLES || [], COL = window.PLAZA_PLAQUE_COLORS || [];
    var pv = ov.querySelector(".pv");
    draw(pv, view ? view.s : p.s, view ? -1 : p.c, myText());
    var gr = ov.querySelector(".gs");
    if (!gr.children.length) {
      var h = "";
      for (var i = 0; i < 8; i++) h += '<button type="button" class="it" data-s="' + i + '"><canvas width="240" height="80"></canvas><small></small><b>?</b></button>';
      gr.innerHTML = h;
    }
    [].forEach.call(gr.children, function (b, i) {
      var has = i === 0 || p.own.indexOf(i) >= 0;
      b.classList.toggle("on", i === p.s);
      b.classList.toggle("lock", !has);
      b.querySelector("b").style.display = has ? "none" : "";
      b.querySelector("small").textContent = has ? STY[i].name : "아직 없어요";
      var key = (has ? 1 : 0) + "|" + (i === p.s ? p.c : -1) + "|" + (window.PLAZA_PLAQUE_IMG && PLAZA_PLAQUE_IMG() ? 1 : 0);
      if (b._k !== key) { b._k = key; draw(b.querySelector("canvas"), i, i === p.s ? p.c : -1, has ? "우리 집" : "? ? ?"); }
    });
    var cl = ov.querySelector(".cl");
    if (!cl.children.length) {
      var hh = '<button type="button" class="cb df" data-c="-1">기본</button>';
      COL.forEach(function (c, i) { hh += '<button type="button" class="cb" data-c="' + i + '" title="' + c.name + '" style="background:' + c.v + '"></button>'; });
      cl.innerHTML = hh;
    }
    [].forEach.call(cl.children, function (b) { b.classList.toggle("on", +b.getAttribute("data-c") === p.c); });
    var left = 7 - p.own.length, cn = coins(), gb = ov.querySelector(".gacha");
    gb.hidden = tAll(); ov.querySelector(".hg").hidden = tAll();
    gb.textContent = left ? "🎁 간판 뽑기 (코인 " + PLQ_COST + "개)" : "🎉 간판을 모두 모았어요!";
    gb.disabled = busy || !left || cn < PLQ_COST;
    var nt = ov.querySelector(".nt");
    nt.className = "nt" + (msg && msg.ok ? " ok" : "");
    nt.textContent = tAll() ? "👩‍🏫 선생님은 간판·집 모양을 모두 쓸 수 있어요" : msg ? msg.t : left ? (cn >= PLQ_COST ? "내 코인 " + cn + "개 · 아직 없는 간판 " + left + "개 중 하나가 나와요" : "코인 " + PLQ_COST + "개가 필요해요 (지금 " + cn + "개) · 사과로 문제를 풀어 코인을 모아요") : "";
    // ---- 집 모양 ----
    var NM = window.PLM ? PLM.NAMES : ["기본 집", "딸기 집", "빵 집", "곰돌이 집", "구름 집", "컵케이크 집", "수박 집", "찻주전자 집"];
    var hs = ov.querySelector(".hs");
    if (!hs.children.length) {
      var h3 = '<button type="button" class="it" data-h="0"><canvas width="160" height="160"></canvas><small></small><b>?</b></button>';
      for (var j = 1; j < 8; j++) h3 += '<button type="button" class="it" data-h="' + j + '"><i class="th" style="background-position:' + ((j - 1) / 6 * 100).toFixed(3) + '% 0"></i><small></small><b>?</b></button>';
      hs.innerHTML = h3;
      basicHouse(hs.querySelector("canvas"));
    }
    var showH = hview ? hview.h : p.h;
    [].forEach.call(hs.children, function (b, i) {
      var has = i === 0 || p.ho.indexOf(i) >= 0;
      b.classList.toggle("on", i === showH);
      b.classList.toggle("lock", !has && !(hview && hview.h === i));
      b.querySelector("b").style.display = has || (hview && hview.h === i) ? "none" : "";
      b.querySelector("small").textContent = has ? NM[i] : "아직 없어요";
    });
    var hl = 7 - p.ho.length, hb = ov.querySelector(".hg");
    hb.textContent = hl ? "🎁 집 모양 뽑기 (코인 " + HCOST + "개)" : "🎉 집 모양을 모두 모았어요!";
    hb.disabled = busy || !hl || cn < HCOST;
    var hn = ov.querySelector(".hn");
    hn.className = "nt hn" + (hmsg && hmsg.ok ? " ok" : "");
    hn.textContent = tAll() ? "" : hmsg ? hmsg.t : hl ? (cn >= HCOST ? "아직 없는 집 모양 " + hl + "개 중 하나가 나와요 · 가진 모양은 언제든 바꿀 수 있어요" : "코인 " + HCOST + "개를 모으면 새 집을 뽑아요 · 지금 " + cn + "개") : "";
  }
  // 기본 집 그림(원래 광장 집: 내 집 지붕 색)
  function basicHouse(cv) {
    var g = cv.getContext("2d"), D = G() && G().D, h = D && D.filter(function (x) { return x.mine; })[0];
    var hex = function (n, d) { return typeof n === "number" ? "#" + ("00000" + n.toString(16)).slice(-6) : d; };
    var roof = hex(h && h.roof, "#ff922b"), wall = hex(h && h.wall, "#fff4e0");
    g.clearRect(0, 0, 160, 160);
    g.fillStyle = "#d8c8b0"; g.fillRect(28, 124, 104, 10);
    g.fillStyle = wall; g.fillRect(36, 76, 88, 50);
    g.fillStyle = roof; g.beginPath(); g.moveTo(22, 80); g.lineTo(80, 34); g.lineTo(138, 80); g.closePath(); g.fill();
    g.fillStyle = "#a46a45"; g.fillRect(70, 96, 20, 30);
    g.fillStyle = "#bfe3ff"; g.fillRect(44, 90, 16, 14); g.fillRect(100, 90, 16, 14);
  }
  function pick(s) {
    var p = me();
    if (s !== 0 && p.own.indexOf(s) < 0) return;
    if (p.s === s) return;
    p.s = s;
    p.c = -1; // 간판을 바꾸면 글자색은 그 간판의 기본 색부터(검은 간판에 검은 글씨가 되지 않게)
    save(p);
  }
  function pickHouse(h) {
    var p = me();
    if (h !== 0 && p.ho.indexOf(h) < 0) return;
    if (p.h === h) return;
    p.h = h;
    hmsg = "";
    save(p);
  }
  function color(c) { var p = me(); if (p.c === c) return; p.c = c; save(p); }
  function save(p) {
    setMe(p);
    if (online()) try { NET.cloud.send({ t: "plqset", s: p.s, c: p.c, h: p.h }); } catch (e) {}
    msg = "";
    render();
  }
  // 뽑기: 코인 12개(PLQ_COST) → 아직 없는 간판 하나. 서버 반은 서버가 고름(결과가 올 때까지 미리 보기에서 간판이 빙글빙글)
  function gacha() {
    var p = me(), left = [1, 2, 3, 4, 5, 6, 7].filter(function (x) { return p.own.indexOf(x) < 0; });
    if (!left.length || coins() < PLQ_COST || busy) return Promise.resolve(0);
    busy = true;
    msg = { t: "두근두근… 어떤 간판이 나올까?" };
    var t0 = Date.now(), k = 0, result = 0, timer = null;
    var spin = function () {
      view = { s: left[k++ % left.length] };
      render();
      var el = Date.now() - t0;
      if (result && el > 1600) return land();
      timer = setTimeout(spin, Math.min(260, 70 + el / 12));
    };
    var land = function () {
      clearTimeout(timer);
      view = null;
      var STY = window.PLAZA_PLAQUE_STYLES || [];
      if (result > 0) { msg = { ok: true, t: "🎉 새 간판: " + (STY[result] ? STY[result].name : "") + "!" }; }
      else msg = { t: "앗, 뽑지 못했어요(코인을 확인해 주세요)" };
      busy = false;
      render();
      fin(result);
    };
    var fin;
    var done = new Promise(function (r) { fin = r; });
    spin();
    if (online() && window.PLAZA_COIN && PLAZA_COIN.server && PLAZA_COIN.server()) {
      var gotIt = false;
      PLAZA_COIN.op({ k: "plq" }, function (r) {
        gotIt = true;
        if (r && r.ok && r.pg) { setMe(r.plq || { own: p.own.concat([r.pg]), s: r.pg, c: -1 }); result = r.pg; }
        else { if (r && r.plq) setMe(r.plq); result = -1; }
      });
      setTimeout(function () { if (!gotIt) result = -1; }, 9000); // 서버 답이 없으면(끊김) 멈춤 — 편지는 다시 연결되면 서버가 셈
    } else {
      var pg = left[Math.floor(Math.random() * left.length)];
      if (window.PLAZA_COIN && PLAZA_COIN.op) PLAZA_COIN.op({ k: "plq" }, null);
      p.own.push(pg);
      p.s = pg;
      p.c = -1;
      setMe(p);
      result = pg;
    }
    return done;
  }
  // 집 모양 뽑기: 코인 20개(HCOST) → 아직 없는 모양 하나(서버 반은 서버가 고름). 뽑으면 바로 그 모양으로
  function gachaHouse() {
    var p = me(), left = [1, 2, 3, 4, 5, 6, 7].filter(function (x) { return p.ho.indexOf(x) < 0; });
    if (!left.length || coins() < HCOST || busy) return Promise.resolve(0);
    busy = true;
    hmsg = { t: "두근두근… 어떤 집이 나올까?" };
    var t0 = Date.now(), k = 0, result = 0, timer = null, fin;
    var done = new Promise(function (r) { fin = r; });
    var spin = function () {
      hview = { h: left[k++ % left.length] };
      render();
      var el = Date.now() - t0;
      if (result && el > 1600) return land();
      timer = setTimeout(spin, Math.min(260, 70 + el / 12));
    };
    var land = function () {
      clearTimeout(timer);
      hview = null;
      var NM = window.PLM ? PLM.NAMES : [];
      hmsg = result > 0 ? { ok: true, t: "🎉 새 집 모양: " + (NM[result] || "") + "! 지금 우리 집이 바뀌었어요" } : { t: "앗, 뽑지 못했어요(코인을 확인해 주세요)" };
      busy = false;
      render();
      fin(result);
    };
    spin();
    if (online() && window.PLAZA_COIN && PLAZA_COIN.server && PLAZA_COIN.server()) {
      var gotIt = false;
      PLAZA_COIN.op({ k: "hse" }, function (r) {
        gotIt = true;
        if (r && r.ok && r.pg) { setMe(r.plq || { own: p.own, s: p.s, c: p.c, ho: p.ho.concat([r.pg]), h: r.pg }); result = r.pg; }
        else { if (r && r.plq) setMe(r.plq); result = -1; }
      });
      setTimeout(function () { if (!gotIt) result = -1; }, 9000);
    } else {
      var pg = left[Math.floor(Math.random() * left.length)];
      if (window.PLAZA_COIN && PLAZA_COIN.op) PLAZA_COIN.op({ k: "hse" }, null);
      p.ho.push(pg);
      p.h = pg;
      setMe(p);
      result = pg;
    }
    return done;
  }
  window.PLAZA_SIGN = {
    open: open,
    close: close,
    refresh: function () { if (ov) render(); },
    state: function () { var p = me(); return { own: p.own.slice(), s: p.s, c: p.c, ho: p.ho.slice(), h: p.h, open: !!ov, busy: busy, coins: coins(), btn: !!(btn && !btn.hidden) }; },
    drawHouse: gachaHouse,
    pickHouse: pickHouse,
    draw: gacha,
    pick: pick,
    color: color,
  };
})();
