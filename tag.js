/* 감염 술래잡기 — 광장 화면(글자·창·룰렛·감염 연출·결과, 2026-12-23 선생님)
 *
 * 규칙은 tag_core.js 하나(window.TAG_CORE), 3D 그림·움직임은 plaza_tag.js(window.PLZ_TAG), 이 파일은 글자와 창(window.TAG)만 맡아요.
 *  - 서버 반: 서버가 보내는 {t:"tag", st, ev}를 그대로 보여 주고, 선생님 창은 {t:"tag", op:"start"|"go"|"stop"}만 보내요.
 *  - 서버 없는 시험판: 여기서 TAG_CORE를 0.1초마다 직접 돌려요(가짜 친구 24명 + 나 = 선생님).
 * 보여 주는 사람: 참가한 사람 + 선생님(참가하지 않아도 진행을 봐요). 참가하지 않는 학생에게는 작은 「구경」 표시만.
 * 손잡이: TAG.st · role() · of(이름) · nameOf(e) · entOf(이름) · on() · left() · turn(이름) · open() · close() · near()
 */
(function () {
  "use strict";
  if (window.TAG) return;
  var CORE = window.TAG_CORE, T = "선생님";
  var KEEP = "plaza.tag"; // 지난번 고른 참가 명단·시간(이 기기)
  var st = null, stAt = 0, G = null, known = null; // known: 이 서버가 감염 술래잡기를 아는지(hi에 tag 칸)
  var sim = null; // 시험판 {st, late, tm}

  function $(id) { return document.getElementById(id); }
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  function perf() { return performance.now(); }
  function clock() { return api.clock ? api.clock() : Date.now(); }
  function online() { return !!(window.NET && NET.online); }
  function teacher() { return online() ? NET.role === "teacher" : true; } // 시험판의 나 = 선생님
  function myName() { return online() ? (NET.role === "teacher" ? T : NET.name) : T; }
  function who(n) { return n === T ? T : n + " 학생"; }
  function bat(w) { var c = String(w).charCodeAt(String(w).length - 1); return c >= 0xac00 && c <= 0xd7a3 && (c - 0xac00) % 28 > 0; }
  function jget(k, d) { try { var v = JSON.parse(localStorage.getItem(k)); return v == null ? d : v; } catch (e) { return d; } }
  function jput(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }

  // ================================================================ 지금 모습
  function has(a, n) { return !!a && a.indexOf(n) >= 0; }
  function of(n) {
    if (!st || !has(st.ns, n)) return null;
    return has(st.inf, n) ? "i" : has(st.surv, n) ? "a" : has(st.wait, n) ? "w" : "o";
  }
  function role() { return of(myName()); }
  function live() { return !!st && st.ph !== "end" && st.ph !== "off"; }
  function on() { var r = live() ? role() : null; return r === "a" || r === "i" || r === "w"; }
  function left() { return !st ? 0 : Math.max(0, st.left - (st.pz ? 0 : perf() - stAt)); }
  function turn(n) { var t = st && st.turn && st.turn[n]; return t ? Math.max(0, t - (st.pz ? 0 : perf() - stAt)) : 0; }
  function shows() { return !!st && (teacher() || role() !== null); } // 룰렛·발표·결과를 보는 사람
  function nameOf(e) {
    var g = window.NET && NET.G;
    if (!g || !e) return null;
    if (e === g.Y) return myName();
    if (e === g.Ct) return online() ? (e.netId ? T : null) : null;
    if (online() && !e.netId) return null;
    return e.name || null;
  }
  function entOf(n) {
    var g = window.NET && NET.G;
    if (!g) return null;
    if (n === myName()) return g.Y;
    if (n === T) return online() && g.Ct && g.Ct.netId ? g.Ct : null;
    for (var i = 1; i < g.ii.length; i++) { var e = g.ii[i]; if (e !== g.Ct && e.name === n && (!online() || e.netId)) return e; }
    return null;
  }
  // 내가 있는 곳: "v" 마을 · "h:번호" 집. 시험판의 내 집은 번호가 없어서("h:x") 집 목록에서 찾음
  function place(g) {
    var l = NET.myLoc ? NET.myLoc() : g.S.loc === "village" ? "v" : "x", k;
    if (l === "h:x" && g.D) for (k = 0; k < g.D.length; k++) if (g.D[k].mine) return "h:" + k;
    return l;
  }
  // 내가 생존자면 가장 가까운 감염자까지, 감염자면 가장 가까운 생존자까지(PLZ_TAG가 있으면 그 값)
  function near() {
    try { if (window.PLZ_TAG && PLZ_TAG.near) { var q = PLZ_TAG.near(); if (q && isFinite(q.d)) return q.d; if (q) return 1e9; } } catch (e) {}
    var g = window.NET && NET.G, r = role(), d = 1e9;
    if (!g || !st || r !== "a" && r !== "i") return d;
    (r === "a" ? st.inf : st.surv).forEach(function (n) {
      var e = n === myName() ? null : entOf(n);
      if (e && !e.hidden && (online() || (e.tgL || "v") === place(g))) d = Math.min(d, Math.hypot(e.x - g.Y.x, e.z - g.Y.z));
    });
    return d;
  }

  // ================================================================ 소리(광장 소리 끄기를 따름)
  var AC = null;
  function sndOn() { var b = $("bSound"); return !!b && /🔊/.test(b.textContent); }
  function tone(f, t, d, o) {
    if (!sndOn()) return;
    try {
      if (!AC) { var K = window.AudioContext || window.webkitAudioContext; if (!K) return; AC = new K(); }
      if (AC.state === "suspended") AC.resume();
      o = o || {};
      var a = AC.currentTime + (t || 0), os = AC.createOscillator(), g = AC.createGain();
      os.type = o.w || "triangle";
      os.frequency.setValueAtTime(f, a);
      if (o.to) os.frequency.exponentialRampToValueAtTime(o.to, a + d);
      g.gain.setValueAtTime(0.0001, a);
      g.gain.exponentialRampToValueAtTime(o.v || 0.15, a + Math.min(0.012, d / 3));
      g.gain.exponentialRampToValueAtTime(0.0001, a + d);
      os.connect(g); g.connect(AC.destination);
      os.start(a); os.stop(a + d + 0.03);
    } catch (e) {}
  }
  var snd = {
    row: function (k) { tone(620 + 260 * k, 0, 0.045, { v: 0.09 + 0.07 * k, w: "square", to: 380 + 160 * k }); },
    stop: function () { [[784, 0], [784, 0.2], [1568, 0.42]].forEach(function (x, i) { tone(x[0], x[1], i === 2 ? 0.9 : 0.24, { v: 0.2 }); tone(x[0] * 1.5, x[1], i === 2 ? 0.7 : 0.18, { v: 0.07 }); }); },
    pop: function (i) { tone(300 + (i % 5) * 70, 0, 0.13, { v: 0.13, w: "sine", to: 760 + (i % 5) * 90 }); },
    caught: function () { [[392, 0], [523, 0.09], [659, 0.18], [988, 0.3]].forEach(function (x) { tone(x[0], x[1], 0.22, { v: 0.16, to: x[0] * 1.12 }); }); },
    beat: function (k) { tone(120 + 20 * k, 0, 0.13, { v: 0.16 + 0.07 * k, w: "sine", to: 62 }); tone(104 + 20 * k, 0.17, 0.14, { v: 0.1 + 0.05 * k, w: "sine", to: 55 }); },
    coin: function (i) { tone(988, 0, 0.07, { v: 0.12 }); tone(1319 + i * 60, 0.06, 0.2, { v: 0.12 }); },
    fast: function () { [523, 659, 784, 1047].forEach(function (f, i) { tone(f, i * 0.06, 0.12, { v: 0.12 }); }); }
  };
  function ht(k, a) { try { var h = NET.G.ht; if (h && h[k]) h[k](a); } catch (e) {} }

  // ================================================================ 그림: 초록 젤리 바이러스(SVG)
  var uid = 0;
  // mood: smile · wow(깜짝) · wink · sleep(기다림) · sad
  function virus(mood, cls) {
    var i = "tv" + ++uid, nub = "", k, a, R = 41;
    for (k = 0; k < 9; k++) {
      a = (k / 9) * Math.PI * 2 - Math.PI / 2 + 0.18;
      var r2 = R + (k % 2 ? 9 : 12), x = 60 + Math.cos(a) * r2, y = 62 + Math.sin(a) * r2, x0 = 60 + Math.cos(a) * 32, y0 = 62 + Math.sin(a) * 32;
      nub += '<path d="M' + x0.toFixed(1) + " " + y0.toFixed(1) + "L" + x.toFixed(1) + " " + y.toFixed(1) + '" stroke="#4fbf2c" stroke-width="7" stroke-linecap="round"/><circle cx="' + x.toFixed(1) + '" cy="' + y.toFixed(1) + '" r="' + (k % 2 ? 6 : 7.4) + '" fill="url(#' + i + 'n)"/>';
    }
    var eye = {
      smile: '<g fill="#21401a"><ellipse cx="46" cy="60" rx="6.2" ry="7.6"/><ellipse cx="74" cy="60" rx="6.2" ry="7.6"/></g><g fill="#fff"><circle cx="48.4" cy="56.8" r="2.7"/><circle cx="76.4" cy="56.8" r="2.7"/><circle cx="44.2" cy="63.4" r="1.3"/><circle cx="72.2" cy="63.4" r="1.3"/></g><path d="M50 70q10 12 20 0q-1 13-10 13t-10-13z" fill="#7a2f2f"/><path d="M54.5 78.6q5.5-4 11 0q-2 4.2-5.500 4.200t-5.500-4.200z" fill="#ff8fa3"/>',
      wow: '<g fill="#21401a"><circle cx="45" cy="59" r="8"/><circle cx="75" cy="59" r="8"/></g><g fill="#fff"><circle cx="48" cy="55.600" r="3.300"/><circle cx="78" cy="55.600" r="3.300"/><circle cx="42.500" cy="62.500" r="1.600"/><circle cx="72.500" cy="62.500" r="1.600"/></g><ellipse cx="60" cy="77" rx="5.500" ry="6.500" fill="#7a2f2f"/><ellipse cx="60" cy="80" rx="3.400" ry="2.800" fill="#ff8fa3"/>',
      wink: '<path d="M39 61q7-8 14 0" fill="none" stroke="#21401a" stroke-width="4" stroke-linecap="round"/><ellipse cx="74" cy="60" rx="6.200" ry="7.600" fill="#21401a"/><circle cx="76.400" cy="56.800" r="2.700" fill="#fff"/><path d="M49 70q11 13 22 0q-1 14-11 14t-11-14z" fill="#7a2f2f"/><path d="M54 79q6-4 12 0q-2 4-6 4t-6-4z" fill="#ff8fa3"/>',
      sleep: '<path d="M39 60q7 7 14 0M67 60q7 7 14 0" fill="none" stroke="#21401a" stroke-width="4" stroke-linecap="round"/><path d="M54 74q6 6 12 0" fill="none" stroke="#21401a" stroke-width="3.600" stroke-linecap="round"/>',
      sad: '<g fill="#21401a"><ellipse cx="46" cy="61" rx="6" ry="7.200"/><ellipse cx="74" cy="61" rx="6" ry="7.200"/></g><g fill="#fff"><circle cx="48" cy="58" r="2.600"/><circle cx="76" cy="58" r="2.600"/></g><path d="M52 79q8-8 16 0" fill="none" stroke="#21401a" stroke-width="3.800" stroke-linecap="round"/><path d="M80 68q5 7 0 10q-5-3 0-10z" fill="#8fd8ff"/>'
    }[mood || "smile"];
    return '<svg class="tv ' + (cls || "") + '" viewBox="0 0 120 122" aria-hidden="true"><defs><radialGradient id="' + i + 'b" cx=".38" cy=".3" r=".8"><stop offset="0" stop-color="#d8ff9e"/><stop offset=".42" stop-color="#93ea52"/><stop offset=".82" stop-color="#55c930"/><stop offset="1" stop-color="#3aa620"/></radialGradient><radialGradient id="' + i + 'n" cx=".36" cy=".3" r=".8"><stop offset="0" stop-color="#e2ffb0"/><stop offset=".55" stop-color="#7fdc42"/><stop offset="1" stop-color="#43b024"/></radialGradient></defs>' +
      nub + '<circle cx="60" cy="62" r="39" fill="url(#' + i + 'b)"/><path d="M27 76a36 36 0 0 0 66 0a39 39 0 0 1-66 0z" fill="#2f9a1f" opacity=".28"/><ellipse cx="44" cy="37" rx="12" ry="6.500" transform="rotate(-28 44 37)" fill="#fff" opacity=".75"/><circle cx="59" cy="30.500" r="2.600" fill="#fff" opacity=".7"/>' +
      '<g fill="#ff9aa9" opacity=".62"><ellipse cx="36.500" cy="71" rx="6.200" ry="4"/><ellipse cx="83.500" cy="71" rx="6.200" ry="4"/></g>' + eye + "</svg>";
  }
  var COIN = '<svg class="tc" viewBox="0 0 64 64" aria-hidden="true"><circle cx="32" cy="34.500" r="28" fill="#c47f00"/><circle cx="32" cy="31" r="28" fill="#ffc93a"/><circle cx="32" cy="31" r="21.500" fill="#ffdf7d" stroke="#e9a200" stroke-width="2.500"/><path d="M32 43.500C24 37 19.500 33 19.500 27.800c0-3.800 2.900-6.500 6.300-6.500 2.600 0 4.900 1.500 6.200 3.800 1.300-2.300 3.600-3.800 6.200-3.800 3.400 0 6.300 2.700 6.300 6.500 0 5.200-4.500 9.200-12.500 15.700z" fill="#f08c00"/><path d="M13 22a21 21 0 0 1 12-10" stroke="#fff" stroke-width="4" stroke-linecap="round" fill="none" opacity=".8"/></svg>';
  // 달리는 생존자 표시(파란 방패 하트)
  var SAFE = '<svg class="ts" viewBox="0 0 40 40" aria-hidden="true"><path d="M20 3l14 5v11c0 9-6 15-14 18C12 34 6 28 6 19V8z" fill="#2f8cff"/><path d="M20 6.500l11 3.900V19c0 7-4.500 11.900-11 14.600z" fill="#5aa9ff"/><path d="M20 27c-5-4-7.600-6.500-7.600-9.600 0-2.300 1.700-3.900 3.800-3.900 1.600 0 3 .9 3.800 2.300.8-1.400 2.200-2.300 3.800-2.300 2.100 0 3.800 1.600 3.800 3.900 0 3.100-2.600 5.600-7.600 9.600z" fill="#fff"/></svg>';
  var HOUSE = '<svg class="ts" viewBox="0 0 40 40" aria-hidden="true"><path d="M8 18v17h24V18L20 8z" fill="#ffe8c2"/><path d="M3.500 20L20 5l16.500 15" fill="none" stroke="#f06a5a" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/><path d="M16 35V25a4 4 0 0 1 8 0v10z" fill="#a5673f"/><circle cx="22" cy="30" r="1.200" fill="#ffd43b"/></svg>';
  var CLK = '<svg class="tk" viewBox="0 0 40 40" aria-hidden="true"><path d="M8 7l5-4M32 7l-5-4" stroke="#e8590c" stroke-width="5" stroke-linecap="round"/><circle cx="20" cy="22" r="15.500" fill="#ff922b"/><circle cx="20" cy="22" r="11.500" fill="#fff"/><path d="M20 15v7.500l5 3" stroke="#495057" stroke-width="3.200" stroke-linecap="round" stroke-linejoin="round" fill="none"/></svg>';

  // ================================================================ 모양(CSS)
  var F = "PlaqueFont,system-ui,-apple-system,'Apple SD Gothic Neo','Malgun Gothic','Noto Sans KR',sans-serif";
  var css = document.createElement("style");
  css.textContent =
    // 참가하는 동안 다른 단추·칸은 숨김(점프·이모티콘·소리·선생님·전체 화면은 그대로)
    "body.tagon #act,body.tagon #signBtn,body.tagon #goCenter,body.tagon #coinBar,body.tagon #mailAct,body.tagon #wishAct,body.tagon #wishBub,body.tagon #bBear,body.tagon #decoBtn,body.tagon #homeArrow,body.tagon #count,body.tagon #tchBar,body.tagon #starChip,body.tagon #gradeChip,body.tagon #gradePick,body.tagon #help,body.tagon #score,body.tagon #wardrobe,body.tagon #charPick,body.tagon #tchMenu{display:none!important}" +
    "body.taghud #banner{display:none!important}" +
    ".tv,.tc,.ts,.tk{display:block;flex:none;overflow:visible}" +
    ".nm.tgI{background:linear-gradient(180deg,#5fd23a,#35a31c)!important;color:#fff;text-shadow:0 1px 1px rgba(20,70,10,.5)}" +
    // 위 가운데 작은 띠
    "#tgHud{position:fixed;left:50%;top:calc(10px + env(safe-area-inset-top));transform:translateX(-50%);z-index:6;display:flex;align-items:center;gap:6px;padding:5px 7px;border-radius:999px;background:rgba(255,255,255,.95);box-shadow:0 4px 14px rgba(30,60,40,.24);white-space:nowrap;font-weight:900;color:#2b3a4f}" +
    "#tgHud>span,#tgHud>button{display:flex;align-items:center;gap:5px;height:34px;padding:0 11px 0 6px;border-radius:999px;font-size:17px;line-height:1;font-variant-numeric:tabular-nums}" +
    "#tgHud svg{width:26px;height:26px}#tgHud .t{background:#fff4e0;color:#b34700;font-size:20px;min-width:66px}#tgHud .a{background:#e3f0ff;color:#1864c4}#tgHud .i{background:#e4fbd6;color:#2b7d16}" +
    "#tgHud .r{padding:0 13px;color:#fff;background:#2f8cff}#tgHud .r.i{background:linear-gradient(180deg,#62cf3c,#3aa31f);color:#fff}#tgHud .r.o{background:#8a97a8}" +
    "#tgHud button{padding:0 13px;background:#edf1f6;color:#34465e;font-family:inherit;font-weight:900;touch-action:manipulation;cursor:pointer;border:0}" +
    "#tgHud.low .t{background:#ffe3e3;color:#d92626;animation:tgLow 1s ease-in-out infinite}@keyframes tgLow{50%{transform:scale(1.08)}}" +
    // 알림 줄
    "#tgFeed{position:fixed;left:50%;top:calc(62px + env(safe-area-inset-top));transform:translateX(-50%);z-index:6;display:flex;flex-direction:column;align-items:center;gap:5px;pointer-events:none;max-width:calc(100vw - 20px)}" +
    "#tgFeed div{display:flex;align-items:center;gap:6px;padding:4px 14px 4px 6px;border-radius:999px;background:rgba(28,62,22,.86);color:#fff;font-size:16px;font-weight:800;white-space:nowrap;max-width:100%;box-sizing:border-box;overflow:hidden;text-overflow:ellipsis;animation:tgIn .28s cubic-bezier(.2,1.5,.5,1)}#tgFeed svg{width:26px;height:26px}#tgFeed div.x{opacity:0;transform:translateY(-6px);transition:all .3s}" +
    "#tgFeed div.b{background:rgba(255,146,43,.95);padding-left:14px}@keyframes tgIn{0%{transform:scale(.6);opacity:0}}" +
    // 구경 표시
    "#tgSee{position:fixed;left:50%;top:calc(10px + env(safe-area-inset-top));transform:translateX(-50%);z-index:5;display:flex;align-items:center;gap:6px;padding:4px 13px 4px 6px;border-radius:999px;background:rgba(255,255,255,.93);box-shadow:0 3px 12px rgba(30,60,40,.2);font-size:14px;font-weight:900;color:#2b7d16;white-space:nowrap;pointer-events:none}#tgSee svg{width:24px;height:24px}" +
    // 모이기 카드(누르기는 뒤로 지나감, 단추만 받음)
    "#tgWait{position:fixed;left:50%;top:calc(66px + env(safe-area-inset-top));transform:translateX(-50%);z-index:6;width:min(560px,calc(100vw - 300px));box-sizing:border-box;padding:0 20px 14px;border-radius:26px;background:rgba(255,255,255,.96);border:4px solid #8fe05f;box-shadow:0 10px 30px rgba(30,80,30,.25);text-align:center;pointer-events:none;color:#24452b}" +
    "#tgWait .hd{display:flex;align-items:center;justify-content:center;gap:8px;margin:-26px auto 4px;width:max-content;padding:4px 20px 4px 8px;border-radius:999px;background:linear-gradient(180deg,#7fe04c,#43b125);color:#fff;font:27px/1.1 " + F + ";text-shadow:0 2px 0 rgba(30,100,15,.45);box-shadow:0 4px 0 #2f8a18}#tgWait .hd svg{width:52px;height:52px;margin:-8px 0;animation:tgBob 1.6s ease-in-out infinite}" +
    "@keyframes tgBob{50%{transform:translateY(-5px) rotate(5deg)}}" +
    "#tgWait .ct{font-size:20px;font-weight:900;margin:9px 0 6px;color:#2b3a4f}#tgWait .ct b{font-size:30px;color:#2b9216;font-variant-numeric:tabular-nums}" +
    "#tgWait .rf{display:flex;align-items:center;justify-content:center;gap:5px;font-size:16px;color:#b35c00}#tgWait .rf svg{width:22px;height:22px}#tgWait .bar{height:14px;border-radius:9px;background:#e6efe0;overflow:hidden;margin:0 6px 10px}#tgWait .bar i{display:block;height:100%;border-radius:9px;background:linear-gradient(180deg,#a6f06f,#55c42f);transition:width .4s}" +
    "#tgWait.c .bar{display:none}#tgWait button.s{background:#eef3f8;color:#34465e;box-shadow:0 4px 0 #c5d0dc;margin-right:10px}#tgWait ul{list-style:none;margin:0;padding:0;display:flex;flex-direction:column;gap:6px;text-align:left}#tgWait li{display:flex;align-items:center;gap:10px;padding:7px 12px;border-radius:14px;background:#f1f9ec;font-size:17px;font-weight:800;line-height:1.35;word-break:keep-all}#tgWait li svg{width:30px;height:30px}#tgWait li em{font-style:normal;color:#e8590c}" +
    "#tgWait button{pointer-events:auto;margin-top:10px;border:0;border-radius:999px;padding:11px 24px;font-size:17px;font-weight:900;font-family:inherit;background:#2f8cff;color:#fff;box-shadow:0 4px 0 #1c65c4;touch-action:manipulation;cursor:pointer}" +
    // 룰렛 무대
    "#tgStage{position:fixed;inset:0;z-index:62;display:flex;align-items:center;justify-content:center;pointer-events:none;overflow:hidden;background:radial-gradient(ellipse at 50% 46%,rgba(26,84,40,.62),rgba(10,40,32,.86))}" +
    "#tgStage .ray{position:absolute;left:50%;top:48%;width:130vmin;height:130vmin;margin:-65vmin 0 0 -65vmin;border-radius:50%;background:repeating-conic-gradient(rgba(190,255,130,.16) 0 10deg,rgba(190,255,130,0) 10deg 24deg);-webkit-mask-image:radial-gradient(circle,#000 20%,transparent 70%);mask-image:radial-gradient(circle,#000 20%,transparent 70%);will-change:transform;animation:tgSpin 26s linear infinite}@keyframes tgSpin{to{transform:rotate(360deg)}}" +
    "#tgM{position:relative;width:min(680px,84vw);padding:18px;box-sizing:border-box;border-radius:44px;background:linear-gradient(180deg,#a8f070,#5fcb36 45%,#3ba11f);box-shadow:0 12px 0 #2a7a15,0 26px 50px rgba(0,20,5,.45),inset 0 5px 0 rgba(255,255,255,.55);animation:tgPop .45s cubic-bezier(.2,1.5,.4,1)}@keyframes tgPop{0%{transform:scale(.6);opacity:0}}" +
    "#tgM .sg{position:absolute;left:50%;top:-34px;transform:translateX(-50%);display:flex;align-items:center;padding:8px 28px;border-radius:999px;background:#fff7d6;border:5px solid #ffc93a;color:#7a4600;font:30px/1.1 " + F + ";white-space:nowrap;box-shadow:0 5px 0 #d99a12}" +
    "#tgM .m1,#tgM .m2{position:absolute;width:112px;height:112px;top:-62px;animation:tgBob 1s ease-in-out infinite}#tgM .m1{left:-34px}#tgM .m2{right:-34px;animation-delay:-.5s}" +
    "#tgM .win{position:relative;border-radius:28px;overflow:hidden;background:#fffdf3;box-shadow:inset 0 0 0 6px #2a7a15}#tgM canvas{display:block;width:100%}" +
    "#tgM .ar{position:absolute;top:50%;width:0;height:0;border:20px solid transparent;margin-top:-20px;z-index:2;filter:drop-shadow(0 3px 0 rgba(140,60,0,.55))}#tgM .ar.l{left:6px;border-left:30px solid #ff7a1a;border-right:0}#tgM .ar.r{right:6px;border-right:30px solid #ff7a1a;border-left:0}" +
    "#tgM .bl{position:absolute;width:12px;height:12px;margin:-6px;border-radius:50%;background:#fff3a6;box-shadow:0 0 0 3px rgba(40,110,20,.35);opacity:.45}#tgM .bl.o{animation:tgBl .5s steps(1) infinite}#tgM .bl.e{animation:tgBl .5s steps(1) -.25s infinite}@keyframes tgBl{0%{opacity:1;background:#fff}50%{opacity:.4}}#tgM.hit .bl{animation-duration:.18s}#tgM.hit{animation:tgHit .5s cubic-bezier(.3,1.6,.5,1)}@keyframes tgHit{0%{transform:scale(1)}35%{transform:scale(1.06)}}" +
    // 발표
    "#tgTell{position:relative;width:min(860px,92vw);text-align:center;color:#fff;animation:tgPop .4s cubic-bezier(.2,1.5,.4,1)}#tgTell .v{width:min(210px,34vh);margin:0 auto -8px;animation:tgBob .9s ease-in-out infinite}" +
    "#tgTell .a{font:clamp(30px,5.4vw,58px)/1.25 " + F + ";text-shadow:0 4px 0 rgba(15,60,10,.7);word-break:keep-all}#tgTell .a b{font-weight:400;color:#2c5a12;background:linear-gradient(180deg,#d9ff9f,#92ea52);border-radius:18px;padding:0 .3em;text-shadow:none;box-shadow:0 5px 0 #3b9a1f;margin-right:.08em;white-space:nowrap}" +
    "#tgTell .b{margin:16px auto 0;padding:12px 24px;border-radius:22px;background:rgba(255,255,255,.95);color:#24452b;font-size:clamp(17px,2.5vw,26px);font-weight:900;line-height:1.4;word-break:keep-all;width:max-content;max-width:100%;box-sizing:border-box;opacity:0;transform:translateY(14px);transition:all .35s cubic-bezier(.2,1.4,.5,1)}#tgTell .b.on{opacity:1;transform:none}" +
    "#tgTell .me{display:inline-block;margin-top:10px;padding:6px 20px;border-radius:999px;background:#ff922b;color:#fff;font-size:20px;font-weight:900;box-shadow:0 4px 0 #cc6300}" +
    // 도망갈 시간·큰 알림
    "#tgBig{position:fixed;left:50%;top:calc(104px + env(safe-area-inset-top));transform:translateX(-50%);z-index:6;pointer-events:none;display:flex;align-items:center;gap:16px;padding:10px 26px 10px 12px;border-radius:999px;background:rgba(255,255,255,.95);box-shadow:0 8px 24px rgba(20,60,30,.28);border:4px solid #5aa9ff;white-space:nowrap}" +
    "#tgBig.i{border-color:#6fd444}#tgBig .n{position:relative;width:66px;height:66px;flex:none}#tgBig .n svg{width:66px;height:66px;transform:rotate(-90deg)}#tgBig .n b{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;font:32px/1 " + F + ";color:#1864c4}#tgBig.i .n b{color:#2b7d16}" +
    "#tgBig .x{text-align:left}#tgBig .x b{display:block;font:29px/1.2 " + F + ";color:#1864c4}#tgBig.i .x b{color:#2b7d16}#tgBig .x small{display:block;font-size:16px;font-weight:800;color:#4a5a70;margin-top:2px}" +
    "#tgShout{position:fixed;left:50%;top:30%;transform:translate(-50%,-50%);z-index:6;pointer-events:none;white-space:nowrap;text-align:center;font:clamp(44px,8vw,86px)/1.1 " + F + ";color:#fff;-webkit-text-stroke:0;text-shadow:0 5px 0 #2b7d16,0 0 22px rgba(20,80,10,.55);animation:tgSh 1.5s cubic-bezier(.2,1.3,.4,1) forwards}#tgShout.bl{text-shadow:0 5px 0 #1864c4,0 0 22px rgba(10,50,120,.5)}@keyframes tgSh{0%{transform:translate(-50%,-50%) scale(.3);opacity:0}16%{transform:translate(-50%,-50%) scale(1.12);opacity:1}26%{transform:translate(-50%,-50%) scale(1)}80%{opacity:1}100%{opacity:0;transform:translate(-50%,-56%) scale(1)}}" +
    // 화면 가장자리: 초록 젤리(감염) · 두근두근(생존자)
    "#tgEdge{position:fixed;left:0;top:0;width:100%;height:100%;z-index:4;pointer-events:none;animation:tgFade .6s}@keyframes tgFade{0%{opacity:0}}body.tagon #jumpBtn,body.tagon #emoBtn{z-index:5}" + // 점프 단추가 초록 테두리 밑에 깔려 흐려 보이지 않게
    "#tgBeat{position:fixed;inset:0;z-index:4;pointer-events:none;opacity:0;background:radial-gradient(ellipse 72% 72% at 50% 50%,rgba(255,120,80,0) 58%,rgba(255,112,72,.62) 100%)}#tgBeat.k1{animation:tgBt .8s ease-out}#tgBeat.k2{animation:tgBt2 .7s ease-out}#tgBeat.k3{animation:tgBt3 .5s ease-out}@keyframes tgBt{12%{opacity:.36}30%{opacity:.12}44%{opacity:.3}100%{opacity:0}}@keyframes tgBt2{12%{opacity:.62}30%{opacity:.2}44%{opacity:.5}100%{opacity:0}}@keyframes tgBt3{14%{opacity:.95}32%{opacity:.35}46%{opacity:.8}100%{opacity:.1}}" +
    // 감염되는 순간
    "#tgHit{position:fixed;inset:0;z-index:61;pointer-events:none;display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;transition:opacity .4s}#tgHit.off{opacity:0}#tgHit canvas{position:absolute;left:0;top:0;width:100%;height:100%}" +
    "#tgHit .v{position:relative;width:min(230px,42vh);animation:tgBoing .8s cubic-bezier(.2,1.7,.4,1)}@keyframes tgBoing{0%{transform:scale(0)}45%{transform:scale(1.22,.86)}65%{transform:scale(.92,1.1)}}" +
    "#tgHit .a{position:relative;font:clamp(38px,7vw,74px)/1.15 " + F + ";color:#fff;text-shadow:0 5px 0 #2b7d16,0 0 26px rgba(20,90,10,.7);animation:tgPop .5s .1s cubic-bezier(.2,1.5,.4,1) backwards}#tgHit .b{position:relative;margin-top:10px;padding:9px 24px;border-radius:999px;background:#fff;color:#2b7d16;font-size:clamp(18px,2.6vw,26px);font-weight:900;box-shadow:0 5px 0 #6fd444;animation:tgPop .5s .45s cubic-bezier(.2,1.5,.4,1) backwards}" +
    // 창(선생님 창·결과)
    "#tgOv,#tgRes{position:fixed;inset:0;z-index:63;display:flex;align-items:center;justify-content:center;padding:10px;box-sizing:border-box;background:rgba(18,44,28,.55);font-family:inherit}#tgOv *,#tgRes *{box-sizing:border-box}#tgOv button,#tgRes button{font-family:inherit;border:0;cursor:pointer;touch-action:manipulation;-webkit-appearance:none}" +
    "#tgCard{position:relative;width:900px;max-width:100%;max-height:100%;display:flex;flex-direction:column;background:#fff;border-radius:26px;box-shadow:0 14px 40px rgba(0,0,0,.3);color:#2b3a4f;overflow:hidden;word-break:keep-all}" +
    "#tgCard .h{display:flex;align-items:center;gap:10px;padding:8px 12px 8px 14px;background:linear-gradient(180deg,#8be858,#52c02e);color:#fff}#tgCard .h svg{width:52px;height:52px;margin:-4px 0}#tgCard .h b{flex:1;font:27px/1.15 " + F + ";text-shadow:0 2px 0 rgba(30,100,15,.45)}#tgCard .h button{width:46px;height:46px;border-radius:50%;background:rgba(255,255,255,.92);font-size:20px;font-weight:900;color:#3d4d61}" +
    "#tgCard .bd{flex:1;min-height:0;overflow:auto;-webkit-overflow-scrolling:touch;touch-action:pan-y;padding:10px 16px 6px}" +
    "#tgCard .row{display:flex;align-items:center;gap:8px;flex-wrap:wrap;margin:2px 0 8px}#tgCard .row h4{margin:0;font-size:17px;font-weight:900;flex:1;white-space:nowrap}#tgCard .row h4 small{font-size:14px;color:#6a7a90;font-weight:800;margin-left:4px}" +
    "#tgCard .sb{border-radius:999px;padding:9px 16px;font-size:15px;font-weight:900;background:#eef3f8;color:#34465e}#tgCard .sb.on{background:#2f8cff;color:#fff}" +
    "#tgCard .gr{display:grid;grid-template-columns:repeat(auto-fill,minmax(118px,1fr));gap:7px;margin-bottom:10px}" +
    "#tgCard .nb{position:relative;display:flex;align-items:center;gap:8px;min-height:46px;padding:6px 10px;border-radius:14px;background:#f1f4f8;color:#7a889c;font-size:17px;font-weight:900;text-align:left;box-shadow:inset 0 0 0 2px #dfe6ee}#tgCard .nb i{flex:none;width:24px;height:24px;border-radius:8px;background:#fff;box-shadow:inset 0 0 0 2px #c5d0dc}#tgCard .nb span{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}" +
    "#tgCard .nb.on{background:#e9fbdd;color:#1f5f10;box-shadow:inset 0 0 0 2px #6fd444}#tgCard .nb.on i{background:#4fbf2c url(\"data:image/svg+xml," + encodeURIComponent("<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24'><path d='M5 12.500l4.500 4.500L19 7.500' fill='none' stroke='#fff' stroke-width='3.600' stroke-linecap='round' stroke-linejoin='round'/></svg>") + "\") center/cover;box-shadow:none}#tgCard .nb.tch{grid-column:span 2;background:#fff8e0;box-shadow:inset 0 0 0 2px #ffd873}#tgCard .nb.tch.on{background:#fff0bd;color:#7a4a00;box-shadow:inset 0 0 0 2px #ffb400}#tgCard .nb.off{opacity:.72;border-style:dashed}" +
    "#tgCard .tip{font-size:14px;font-weight:700;color:#6a7a90;line-height:1.45;margin:-2px 0 8px}#tgCard .ft{display:flex;align-items:center;gap:8px;padding:10px 16px 12px;border-top:2px solid #eef2f6;flex-wrap:wrap}#tgCard .ft .s{flex:1;font-size:16px;font-weight:900;white-space:nowrap}" +
    "#tgCard .tl{font-size:15px;font-weight:800;color:#6a7a90}#tgCard .ft .go{margin-left:8px}#tgCard .go,#tgRes .go{border-radius:999px;padding:13px 28px;font-size:19px;font-weight:900;background:#4fbf2c;color:#fff;box-shadow:0 4px 0 #328a17}#tgCard .go.r{background:#fa5252;box-shadow:0 4px 0 #c92a2a}#tgCard .go.g{background:#e9eef4;color:#34465e;box-shadow:0 4px 0 #c5d0dc}#tgCard .go[disabled]{opacity:.45}#tgCard button:active,#tgRes button:active{transform:translateY(2px)}" +
    "#tgCard .q{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;background:rgba(18,44,28,.5);padding:14px}#tgCard .q>div{background:#fff;border-radius:24px;padding:20px 24px 18px;width:min(520px,100%);max-height:100%;overflow:auto;text-align:center;box-shadow:0 12px 34px rgba(0,0,0,.3)}#tgCard .q svg{width:74px;height:74px;margin:0 auto 4px}#tgCard .q b{display:block;font:26px/1.25 " + F + "}#tgCard .q p{font-size:17px;font-weight:800;line-height:1.55;color:#3d4d61;margin:8px 0 14px}#tgCard .q .bt{display:flex;gap:10px;justify-content:center}" +
    "#tgCard .stt{display:flex;align-items:center;gap:14px;padding:12px 16px;border-radius:18px;background:#f1f9ec;margin-bottom:10px}#tgCard .stt b{font:25px/1.2 " + F + ";color:#2b7d16;flex:1}#tgCard .stt em{font-style:normal;font-size:26px;font-weight:900;color:#b34700;font-variant-numeric:tabular-nums}" +
    "#tgCard .ps{display:flex;flex-wrap:wrap;gap:6px;margin:0 0 10px}#tgCard .ps span{padding:6px 13px;border-radius:999px;font-size:15px;font-weight:900;background:#e3f0ff;color:#1864c4}#tgCard .ps.i span{background:#e4fbd6;color:#2b7d16}#tgCard .ps.w span{background:#f1f3f5;color:#6a7a90}" +
    // 결과
    "#tgRes canvas{position:absolute;left:0;top:0;width:100%;height:100%;pointer-events:none}" +
    "#tgRC{position:relative;width:780px;max-width:100%;max-height:100%;display:flex;flex-direction:column;background:#fffef8;border-radius:30px;box-shadow:0 16px 46px rgba(0,0,0,.35);border:5px solid #7fd84f;color:#2b3a4f;animation:tgPop .45s cubic-bezier(.2,1.4,.4,1);word-break:keep-all}#tgRC.sv{border-color:#5aa9ff}" +
    "#tgRC .top{display:flex;align-items:center;justify-content:center;gap:12px;padding:10px 16px 8px;border-radius:24px 24px 0 0;background:linear-gradient(180deg,#8be858,#4cbb29);color:#fff}#tgRC.sv .top{background:linear-gradient(180deg,#6cb6ff,#2f86ee)}#tgRC .top svg{width:68px;height:68px;margin:-10px 0;animation:tgBob 1.2s ease-in-out infinite}#tgRC .top b{font:clamp(26px,4.2vw,40px)/1.15 " + F + ";font-weight:400;text-shadow:0 3px 0 rgba(10,60,20,.35)}" +
    "#tgRC .mine{display:flex;align-items:center;justify-content:center;gap:16px;padding:12px 16px 8px}#tgRC .mine .tc,#tgRC .mine .tv,#tgRC .mine .ts{width:78px;height:78px}#tgRC .mine .tc.zero{filter:grayscale(1) opacity(.4)}#tgRC .mine .n{font:62px/1 " + F + ";color:#e67700;min-width:1.2em;text-align:left}#tgRC .mine .n.zero{color:#94a0b0}#tgRC .mine p{margin:0;font-size:18px;font-weight:900;line-height:1.4;text-align:left}#tgRC .mine p small{display:block;font-size:15px;color:#6a7a90;font-weight:800}" +
    "#tgRC .ls{flex:1;min-height:70px;overflow:auto;-webkit-overflow-scrolling:touch;touch-action:pan-y;margin:4px 14px 0;padding:2px 2px 6px}#tgRC h5{margin:8px 4px 6px;font-size:15px;font-weight:900;color:#5a6b80}#tgRC .g{display:grid;grid-template-columns:repeat(auto-fill,minmax(158px,1fr));gap:6px}" +
    "#tgRC .p{display:flex;align-items:center;gap:7px;padding:5px 10px 5px 6px;border-radius:13px;background:#eefae5;font-size:16px;font-weight:900;min-height:38px}#tgRC .p.s{background:#e6f2ff}#tgRC .p.me{box-shadow:inset 0 0 0 3px #ff922b}#tgRC .p i{flex:none;font-style:normal;min-width:26px;height:26px;padding:0 4px;border-radius:999px;background:#5fc93a;color:#fff;font-size:14px;display:flex;align-items:center;justify-content:center}#tgRC .p.s i{background:#2f8cff}#tgRC .p.f i{background:#ff922b;padding:0 8px;font-size:13px;white-space:nowrap}#tgRC .p span{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}#tgRC .p em{display:flex;align-items:center;gap:3px;font-style:normal;color:#b35c00}#tgRC .p em svg{width:21px;height:21px}#tgRC .p em.z{color:#9aa6b8}" +
    "#tgRC .ft{display:flex;align-items:center;justify-content:center;gap:14px;padding:9px 14px 12px}#tgRC .ft small{font-size:14px;font-weight:800;color:#7a889c}" +
    "#tgLost{position:fixed;left:50%;top:46%;transform:translate(-50%,-50%);z-index:62;pointer-events:none;display:flex;align-items:center;gap:8px;padding:8px 22px 8px 10px;border-radius:999px;background:rgba(255,255,255,.95);box-shadow:0 6px 18px rgba(30,60,100,.25);font-size:20px;font-weight:900;color:#33502a}#tgLost svg{width:44px;height:44px}" +
    "#tgToast{position:fixed;left:50%;top:26%;transform:translate(-50%,-50%);z-index:64;pointer-events:none;display:flex;align-items:center;gap:12px;padding:12px 26px 12px 14px;border-radius:26px;background:rgba(255,255,255,.97);box-shadow:0 10px 30px rgba(20,60,30,.3);border:4px solid #8fe05f;font-size:20px;font-weight:900;color:#24452b;max-width:90vw;box-sizing:border-box;word-break:keep-all;animation:tgPop .4s cubic-bezier(.2,1.4,.4,1)}#tgToast svg{width:58px;height:58px}" +
    "#npTag{background:linear-gradient(180deg,#a8ef78,#74d747);color:#1f5410;display:flex;align-items:center;justify-content:center;gap:8px;text-align:left}#npTag svg{width:38px;height:38px;margin:-4px 0}" +
    // 낮은 화면(휴대폰 가로·패드 크롬)
    "@media (max-height:640px){#tgWait{top:calc(78px + env(safe-area-inset-top))}#tgM .sg{font-size:25px;top:-28px;padding:6px 22px}#tgM .m1,#tgM .m2{width:92px;height:92px;top:-50px}#tgBig{top:calc(98px + env(safe-area-inset-top))}}" +
    "@media (max-height:460px){#tgHud{gap:4px;padding:3px 5px}#tgHud>span,#tgHud>button{height:29px;font-size:15px;padding:0 9px 0 4px}#tgHud svg{width:22px;height:22px}#tgHud .t{font-size:17px;min-width:58px}#tgHud .r,#tgHud button{padding:0 10px}#tgFeed{top:calc(48px + env(safe-area-inset-top))}#tgFeed div{font-size:14px;padding:3px 12px 3px 5px}#tgFeed svg{width:21px;height:21px}" +
    "#tgShout{top:46%}#tgWait{top:calc(70px + env(safe-area-inset-top));width:min(436px,calc(100vw - 280px));padding:0 14px 9px;border-width:3px}#tgWait .hd{font-size:21px;margin-top:-20px;padding:3px 16px 3px 6px}#tgWait .hd svg{width:40px;height:40px}#tgWait .ct{font-size:16px;margin:5px 0 3px}#tgWait .ct b{font-size:22px}#tgWait .bar{height:9px;margin-bottom:6px}#tgWait ul{gap:4px}#tgWait li{font-size:14px;padding:4px 9px;gap:7px;line-height:1.25}#tgWait li svg{width:22px;height:22px}#tgWait button{margin-top:7px;padding:8px 18px;font-size:15px}" +
    "#tgM{padding:13px;border-radius:34px;width:min(560px,74vw)}#tgM .sg{font-size:21px;top:-24px;border-width:4px}#tgM .m1,#tgM .m2{width:76px;height:76px;top:-42px}#tgBig{top:calc(76px + env(safe-area-inset-top));padding:6px 20px 6px 8px;gap:11px;border-width:3px}#tgBig .n,#tgBig .n svg{width:50px;height:50px}#tgBig .n b{font-size:24px}#tgBig .x b{font-size:22px}#tgBig .x small{font-size:14px}" +
    "#tgCard .h{padding:3px 8px 3px 10px}#tgCard .h svg{width:40px;height:40px}#tgCard .h b{font-size:21px}#tgCard .h button{width:38px;height:38px}#tgCard .bd{padding:7px 12px 2px}#tgCard .nb{min-height:40px;font-size:15px}#tgCard .ft{padding:7px 12px 9px}#tgCard .go,#tgRes .go{padding:9px 22px;font-size:17px}#tgCard .q>div{padding:12px 18px 12px}#tgCard .q svg{width:52px;height:52px}#tgCard .q b{font-size:22px}#tgCard .q p{font-size:15px;margin:5px 0 9px}" +
    "#tgRC{border-width:4px;border-radius:24px}#tgRC .top{padding:5px 12px;border-radius:19px 19px 0 0}#tgRC .top svg{width:50px;height:50px;margin:-6px 0}#tgRC .mine{padding:6px 12px 2px}#tgRC .mine .tc,#tgRC .mine .tv,#tgRC .mine .ts{width:50px;height:50px}#tgRC .mine .n{font-size:42px}#tgRC .mine p{font-size:16px}#tgRC .mine p small{font-size:13px}#tgRC .p{font-size:14px;min-height:32px;padding:3px 8px 3px 5px}#tgRC .ft{padding:5px 12px 8px}#tgRC h5{margin:4px 4px 4px;font-size:13px}#tgToast{font-size:17px}#tgToast svg{width:44px;height:44px}}";
  document.head.appendChild(css);

  function el(id, cls, html, z) {
    var d = $(id);
    if (!d) { d = document.createElement("div"); d.id = id; document.body.appendChild(d); }
    if (cls !== undefined && d.className !== cls) d.className = cls;
    if (html !== undefined && d.__h !== html) { d.__h = html; d.innerHTML = html; }
    return d;
  }
  function rm(id) { var d = $(id); if (d && d.parentNode) d.parentNode.removeChild(d); }
  function guard(o) {
    ["pointerdown", "pointerup", "pointermove", "touchstart", "touchend", "touchmove", "mousedown", "mouseup", "mousemove", "click", "wheel", "contextmenu"].forEach(function (t) {
      o.addEventListener(t, function (e) { e.stopPropagation(); }, { passive: true });
    });
  }

  // ================================================================ 캔버스 도우미(룰렛·감염·꽃가루가 그릴 때만 돎)
  var loops = [], raf = 0;
  function run(fn) { loops.push({ f: fn, t0: perf() }); if (!raf) raf = requestAnimationFrame(step); }
  function step() {
    raf = 0;
    var n = perf(), keep = [];
    loops.forEach(function (l) { var go = false; try { go = l.f((n - l.t0) / 1000); } catch (e) { console.warn("tag draw", e); } if (go) keep.push(l); });
    loops = keep;
    if (loops.length) raf = requestAnimationFrame(step);
  }
  function fit(c, w, h, max) {
    var k = Math.min(window.devicePixelRatio || 1, max || 1.5, 1400 / Math.max(w, h));
    c.width = Math.round(w * k); c.height = Math.round(h * k);
    var g = c.getContext("2d"); g.setTransform(k, 0, 0, k, 0, 0);
    return g;
  }
  // 초록 젤리 방울 하나(미리 그려 둠)
  var BLOB = null;
  function blob() {
    if (BLOB) return BLOB;
    BLOB = document.createElement("canvas"); BLOB.width = BLOB.height = 128;
    var g = BLOB.getContext("2d"), a = g.createRadialGradient(48, 42, 6, 64, 64, 60);
    a.addColorStop(0, "#e6ffbd"); a.addColorStop(0.4, "#9cec5c"); a.addColorStop(0.85, "#57c932"); a.addColorStop(1, "#3fae24");
    g.fillStyle = a; g.beginPath(); g.arc(64, 64, 58, 0, 7); g.fill();
    g.globalAlpha = 0.28; g.fillStyle = "#237a12"; g.beginPath(); g.arc(64, 64, 58, 0.25, Math.PI - 0.25); g.arc(64, 44, 60, Math.PI - 0.55, 0.55, true); g.fill();
    g.globalAlpha = 0.85; g.fillStyle = "#fff"; g.beginPath(); g.ellipse(42, 34, 16, 8, -0.6, 0, 7); g.fill(); g.beginPath(); g.arc(64, 23, 3.6, 0, 7); g.fill();
    return BLOB;
  }
  function boing(t) { return t <= 0 ? 0 : t >= 1 ? 1 : 1 - Math.pow(2, -9 * t) * Math.cos(t * 13); }

  // ================================================================ 룰렛: 이름 릴
  var ROWS = 64; // 멈출 때까지 지나가는 이름 수
  function rng(s) { s = s >>> 0 || 7; return function () { s = (s + 0x6d2b79f5) >>> 0; var t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
  function reelNames() {
    var a = st.ns.filter(function (n) { return n !== st.first && !has(st.wait, n); }).sort(), r = rng(st.seed), i, j, t;
    for (i = a.length - 1; i > 0; i--) { j = Math.floor(r() * (i + 1)); t = a[i]; a[i] = a[j]; a[j] = t; }
    return [st.first].concat(a); // 0번 = 뽑힌 이름, ROWS번째 줄이 0번
  }
  // 룰렛이 시작되고 몇 초인지(모든 기기가 서버의 남은 시간으로 셈 → 늦게 봐도 같은 때 멈춤)
  function rollT() { return CORE.CFG.ROLL - left() / 1000; }
  function reelPos(t) {
    var a = 0.45, b = CORE.CFG.ROLL - 1.5, p = Math.max(0, Math.min(1, (t - a) / (b - a)));
    return ROWS * (1 - Math.pow(1 - p, 2.9));
  }
  function startRoll() {
    var names = reelNames(), id = st.id, lastRow = -1, hit = false, bulbs = "", i;
    for (i = 0; i < 26; i++) {
      var top = i < 11, bot = i >= 11 && i < 22, x = top ? 6 + i * 8.8 : bot ? 6 + (i - 11) * 8.8 : i < 24 ? 0 : 100, y = top ? 0 : bot ? 100 : i % 2 ? 66 : 33;
      bulbs += '<i class="bl ' + (i % 2 ? "o" : "e") + '" style="left:' + (x === 0 ? "9px" : x === 100 ? "calc(100% - 9px)" : x + "%") + ";top:" + (y === 0 ? "9px" : y === 100 ? "calc(100% - 9px)" : y + "%") + '"></i>';
    }
    rm("tgStage");
    var S = el("tgStage", "", '<div class="ray"></div><div id="tgM">' + bulbs + '<div class="sg">첫 감염자는 누구일까요?</div>' + virus("wow", "m1") + virus("smile", "m2") + '<div class="win"><i class="ar l"></i><i class="ar r"></i><canvas></canvas></div></div>');
    var M = S.querySelector("#tgM"), c = M.querySelector("canvas"), W = c.parentNode.clientWidth, H = Math.min(Math.round(W * 0.5), Math.round(innerHeight * 0.52));
    c.style.height = H + "px";
    var g = fit(c, W, H, 1.5), rh = H / 3.1, fs = Math.min(rh * 0.74, W / 7.4);
    // 이름을 미리 그려 둠(글자를 매 장면 그리면 낡은 패드에서 무거움)
    var tile = {}, kk = c.width / W;
    function name(n, mode) {
      var k = mode + n;
      if (tile[k]) return tile[k];
      var q = document.createElement("canvas"); q.width = Math.ceil(W * 0.86 * kk); q.height = Math.ceil(rh * 1.2 * kk);
      var h = q.getContext("2d"); h.scale(kk, kk);
      var s = fs * (mode === 2 ? 1.12 : 1);
      h.font = s + "px " + F; h.textAlign = "center"; h.textBaseline = "middle";
      var w = h.measureText(n).width; if (w > W * 0.76) { s *= W * 0.76 / w; h.font = s + "px " + F; }
      if (mode === 2) { h.lineWidth = s * 0.14; h.lineJoin = "round"; h.strokeStyle = "#fff"; h.strokeText(n, W * 0.43, rh * 0.62); }
      h.fillStyle = mode === 2 ? "#2b8a14" : "#33475e"; h.fillText(n, W * 0.43, rh * 0.62);
      return (tile[k] = q);
    }
    var bg = g.createLinearGradient(0, 0, 0, H);
    bg.addColorStop(0, "#c9d6b8"); bg.addColorStop(0.22, "#f6f9ea"); bg.addColorStop(0.5, "#fffef6"); bg.addColorStop(0.78, "#f6f9ea"); bg.addColorStop(1, "#c9d6b8");
    var fx = [];
    run(function () {
      if (!st || st.id !== id || st.ph !== "roll" || !c.isConnected) return false;
      var t = rollT(), p = reelPos(t), base = Math.floor(p), fr = p - base, mid = Math.round(p), end = p >= ROWS - 0.001, i2, y, k, q, sc;
      g.globalAlpha = 1; g.fillStyle = bg; g.fillRect(0, 0, W, H);
      if (end) { var pu = 0.5 + 0.5 * Math.sin(t * 16); g.fillStyle = "rgba(170,245,110," + (0.45 + 0.35 * pu) + ")"; }
      else g.fillStyle = "rgba(150,235,90,.32)";
      g.fillRect(0, H / 2 - rh * 0.56, W, rh * 1.12);
      for (i2 = -2; i2 <= 3; i2++) {
        k = base + i2; y = (i2 - fr) * -1; // 위에서 아래로 굴러 내려옴
        var a = y * 0.62; if (Math.abs(a) > 1.5) continue;
        sc = Math.cos(a); var yy = H / 2 + Math.sin(a) * rh * 1.62;
        q = name(names[((k - ROWS) % names.length + names.length) % names.length], end && k === ROWS ? 2 : 1);
        var z = end && k === ROWS ? 1 + 0.06 * Math.sin(t * 14) : 1;
        g.globalAlpha = end && k !== ROWS ? 0.16 : Math.max(0, 0.25 + 0.75 * Math.pow(sc, 2));
        g.drawImage(q, W / 2 - W * 0.43 * z, yy - rh * 0.62 * sc * z, W * 0.86 * z, rh * 1.2 * sc * z);
      }
      g.globalAlpha = 1; g.strokeStyle = "#4fbf2c"; g.lineWidth = 4;
      g.beginPath(); g.moveTo(0, H / 2 - rh * 0.56); g.lineTo(W, H / 2 - rh * 0.56); g.moveTo(0, H / 2 + rh * 0.56); g.lineTo(W, H / 2 + rh * 0.56); g.stroke();
      if (mid !== lastRow && !end) { if (lastRow >= 0) snd.row(Math.min(1, mid / ROWS)); lastRow = mid; }
      if (end && !hit) {
        hit = true; api.reel = names[((mid - ROWS) % names.length + names.length) % names.length]; // 멈춘 이름(점검용)
        if (t < CORE.CFG.ROLL - 0.6) snd.stop();
        M.classList.add("hit");
        for (i2 = 0; i2 < 26; i2++) fx.push({ x: W / 2 + (Math.random() - 0.5) * W * 0.5, y: H / 2, vx: (Math.random() - 0.5) * 520, vy: -Math.random() * 330 - 40, r: 5 + Math.random() * 13, t: t });
      }
      fx.forEach(function (o) { var d = t - o.t; if (d > 1.3) return; g.globalAlpha = Math.max(0, 1 - d / 1.3); g.drawImage(blob(), o.x + o.vx * d - o.r, o.y + o.vy * d + 420 * d * d - o.r, o.r * 2, o.r * 2); });
      return true;
    });
  }
  function startTell() {
    var n = st.first, me = n === myName();
    rm("tgStage");
    el("tgStage", "", '<div class="ray"></div><div id="tgTell">' + virus(me ? "wow" : "wink", "v") + '<div class="a"><b>' + esc(who(n)) + "</b>" + (bat(who(n)) ? "이" : "가") + ' 감염자입니다</div><div class="b">' + esc(who(n)) + '은 이 월드에 있는 모든 학생들을 감염시키세요</div>' + (me ? '<div class="me">나예요!</div>' : "") + "</div>");
    ht("fanfare");
  }

  // ================================================================ 감염되는 순간 · 화면 가장자리
  function splash() {
    rm("tgHit");
    var d = el("tgHit", "", "<canvas></canvas>" + virus("wink", "v") + '<div class="a">감염되었어요!</div><div class="b">이제 친구들을 감염시키세요</div>');
    var c = d.querySelector("canvas"), W = innerWidth, H = innerHeight, g = fit(c, W, H, 1), B = [], i, m = Math.min(W, H), pops = 0;
    for (i = 0; i < 46; i++) {
      var a = Math.random() * 6.283, e = 0.34 + Math.random() * 0.3; // 가운데 글자는 비우고 둘레에 톡톡
      B.push({ x: W / 2 + Math.cos(a) * W * e, y: H / 2 + Math.sin(a) * H * (e + 0.03), r: m * (0.045 + Math.random() * 0.1), t: 0.02 + i * 0.026 + Math.random() * 0.05, w: Math.random() * 6 });
    }
    snd.caught();
    var T0 = Math.max(2.2, CORE.CFG.TURN);
    run(function (t) {
      if (!c.isConnected) return false;
      g.clearRect(0, 0, W, H);
      var f = Math.max(0, 1 - t / 0.5); if (f > 0) { g.fillStyle = "rgba(190,255,130," + 0.75 * f + ")"; g.fillRect(0, 0, W, H); }
      else if (t < T0) { g.fillStyle = "rgba(60,150,30,.16)"; g.fillRect(0, 0, W, H); }
      var n = 0;
      B.forEach(function (b, k) {
        var q = (t - b.t) / 0.45; if (q <= 0) return; n++;
        var out = Math.max(0, (t - T0 + 0.25 - k * 0.006) / 0.4), s = boing(q) * Math.max(0, 1 - out * out), w = 1 + 0.05 * Math.sin(t * 5 + b.w), r = b.r * s;
        if (r > 0.5) g.drawImage(blob(), b.x - r * w, b.y - r / w, r * 2 * w, r * 2 / w);
      });
      if (n > pops) { if (n % 4 === 0) snd.pop(n); pops = n; }
      if (t > T0 && !d.classList.contains("off")) d.classList.add("off");
      if (t > T0 + 0.5) { if (d.parentNode) d.parentNode.removeChild(d); return false; }
      return true;
    });
  }
  // 초록 젤리 테: 한 번만 그려 두는 그림(움직이지 않아서 가벼움)
  function edge(show) {
    if (!show) return rm("tgEdge");
    var W = innerWidth, H = innerHeight, c = $("tgEdge");
    if (c && c.__k === W + "x" + H) return;
    if (!c) { c = document.createElement("canvas"); c.id = "tgEdge"; document.body.appendChild(c); }
    c.__k = W + "x" + H;
    var g = fit(c, W, H, 1), th = Math.max(9, Math.min(W, H) * 0.02), r = rng(11), i, m = Math.min(W, H) * 0.16;
    // 안쪽으로 은은하게 번지는 초록빛
    [[0, 0, 0, m], [0, H, 0, H - m], [0, 0, m, 0], [W, 0, W - m, 0]].forEach(function (q) {
      var a = g.createLinearGradient(q[0], q[1], q[2], q[3]); a.addColorStop(0, "rgba(110,220,60,.55)"); a.addColorStop(1, "rgba(110,220,60,0)"); g.fillStyle = a; g.fillRect(0, 0, W, H);
    });
    function wave(len, f) { // 물결치는 젤리 가장자리 점들
      var a = [], x = 0; while (x < len) { var w = 46 + r() * 70; a.push([x, Math.min(w, len - x), th * (0.75 + r() * 1.15)]); x += w; } a.forEach(f);
    }
    function path(side) {
      var L = side < 2 ? W : H, seg = [];
      wave(L, function (s) { seg.push(s); });
      return function (g2, o) {
        g2.beginPath();
        var P = function (u, v) { return side === 0 ? [u, v] : side === 1 ? [u, H - v] : side === 2 ? [v, u] : [W - v, u]; }, p = P(0, -4); g2.moveTo(p[0], p[1]);
        p = P(0, th * 0.6 + o); g2.lineTo(p[0], p[1]);
        seg.forEach(function (s) { var a = P(s[0] + s[1] / 2, s[2] * 1.7 + o), b = P(s[0] + s[1], th * 0.6 + o); g2.quadraticCurveTo(a[0], a[1], b[0], b[1]); });
        p = P(L, -4); g2.lineTo(p[0], p[1]); g2.closePath();
      };
    }
    var ps = [0, 1, 2, 3].map(path);
    g.fillStyle = "rgba(40,120,20,.35)"; ps.forEach(function (p) { p(g, 3); g.fill(); });
    g.fillStyle = "#6fd63f"; ps.forEach(function (p) { p(g, 0); g.fill(); });
    g.fillStyle = "rgba(200,255,150,.75)"; ps.forEach(function (p) { p(g, -th * 0.55); g.fill(); });
    for (i = 0; i < 26; i++) { var sd = Math.floor(r() * 4), u = r() * (sd < 2 ? W : H), v = th * (1.7 + r() * 2.1), R = 3 + r() * 6; g.drawImage(blob(), (sd < 2 ? u : sd === 2 ? v : W - v) - R, (sd < 2 ? (sd ? H - v : v) : u) - R, R * 2, R * 2); }
  }

  // ================================================================ 알림들
  function feed(html, cls, sec) {
    var f = el("tgFeed"), d = document.createElement("div");
    d.className = cls || ""; d.innerHTML = html;
    f.appendChild(d);
    while (f.children.length > 2) f.removeChild(f.firstChild);
    setTimeout(function () { d.classList.add("x"); }, (sec || 2.8) * 1000);
    setTimeout(function () { if (d.parentNode) d.parentNode.removeChild(d); }, (sec || 2.8) * 1000 + 320);
  }
  function shout(t, blue) { rm("tgShout"); var d = el("tgShout", blue ? "bl" : ""); d.textContent = t; setTimeout(function () { if (d.parentNode) d.parentNode.removeChild(d); }, 1550); }
  function toast(t, mood, sec) { rm("tgToast"); var d = el("tgToast", "", virus(mood || "smile") + "<span>" + esc(t) + "</span>"), h = $("tgHud"), q = h && h.getClientRects().length ? h.getBoundingClientRect().bottom + 90 + d.offsetHeight / 2 : 0; if (q > window.innerHeight * 0.26) d.style.top = Math.round(q) + "px"; /* 낮은 화면에서 바로 위 감염 소식 두 줄을 덮지 않게 */ setTimeout(function () { if (d.parentNode) d.parentNode.removeChild(d); }, (sec || 4) * 1000); }
  function mmss(ms) { var s = Math.ceil(ms / 1000); return Math.floor(s / 60) + ":" + String(s % 60).padStart(2, "0"); }

  // ================================================================ 결과 화면
  var resT = 0;
  function result() {
    var R = st.res, id = st.id, me = myName(), cm = {}, all = R.all, tch = !!R.tch, full = all || !!R.full, C = CORE.CFG.COIN; // full: 학생이 모두 감염됨(선생님만 살아남은 판도 학생 코인은 「모두 감염」과 똑같이)
    R.coin.forEach(function (x) { cm["$" + x[0]] = x[1]; });
    var my = cm["$" + me], r = role(), sv = !all, h = "", i = 0;
    h += '<div class="top">' + virus(full ? "smile" : "sad") + "<b>" + (all ? "모두 감염되었어요!" : tch ? "선생님만 살아남았어요!" : R.surv.length ? "생존자 " + R.surv.length + "명!" : "술래잡기가 끝났어요") + "</b>" + (all ? virus("wink") : SAFE) + "</div>";
    if (my !== undefined) {
      var why = has(R.surv, me) ? ["끝까지 살아남았어요!", "생존자는 코인 " + C.surv + "개를 받아요"] : !full ? [tch ? "선생님만 살아남았어요" : R.surv.length ? "생존자가 있어요" : "모두 감염시키지 못했어요", "감염자는 코인이 없어요"] : me === st.first ? [tch ? "친구들을 모두 감염시켰어요!" : "모두 감염시켰어요!", "첫 감염자는 코인 " + C.first + "개를 받아요"] : my > 0 ? [tch ? "친구들이 모두 감염되었어요!" : "모두 감염되었어요!", "코인 " + my + "개를 받아요"] : ["끝까지 잘 도망갔어요!", "마지막에 감염된 " + C.last + "명은 코인이 없어요"];
      h += '<div class="mine">' + COIN.replace('class="tc"', 'class="tc' + (my ? "" : " zero") + '"') + '<div class="n' + (my ? "" : " zero") + '" data-n="' + my + '">+0</div><p>' + why[0] + "<small>" + why[1] + "</small></p></div>";
    } else if (me === T && r && r !== "o") h += '<div class="mine">' + (r === "a" ? SAFE : virus(all ? "smile" : "sad")) + "<p>" + (r === "a" ? "끝까지 살아남았어요!" : me === st.first ? all ? "모두 감염시켰어요!" : "모두 감염시키지는 못했어요" : "선생님은 " + (R.inf.indexOf(me) + 1) + "번째로 감염되었어요") + "<small>코인은 학생들만 받아요</small></p></div>"; // 선생님은 코인이 없음
    else if (r === "o") h += '<div class="mine"><p>중간에 나가서 이번에는 구경했어요</p></div>';
    var pc = function (n) { var v = cm["$" + n]; return v === undefined ? "" : '<em class="' + (v ? "" : "z") + '">' + COIN + v + "</em>"; };
    h += '<div class="ls">';
    if (R.surv.length) h += "<h5>끝까지 살아남은 " + (tch ? "사람" : "친구") + "</h5><div class='g'>" + R.surv.map(function (n) { return '<div class="p s' + (n === me ? " me" : "") + '"><i>' + ++i + "</i><span>" + esc(n) + "</span>" + pc(n) + "</div>"; }).join("") + "</div>";
    i = 0;
    var inf = R.inf.filter(function (n) { return has(st.inf, n); });
    if (inf.length) h += "<h5>감염된 순서</h5><div class='g'>" + inf.map(function (n) { i++; return '<div class="p' + (n === st.first ? " f" : "") + (n === me ? " me" : "") + '"><i>' + (n === st.first ? "첫 감염" : i) + "</i><span>" + esc(n) + "</span>" + pc(n) + "</div>"; }).join("") + "</div>";
    h += '</div><div class="ft"><button type="button" class="go">닫기</button><small></small></div>';
    rm("tgRes");
    var d = document.createElement("div"); d.id = "tgRes"; d.innerHTML = '<canvas></canvas><div id="tgRC" class="' + (sv ? "sv" : "") + '">' + h + "</div>";
    guard(d); document.body.appendChild(d);
    var end = perf() + Math.max(6000, left()), sm = d.querySelector(".ft small"), n0 = d.querySelector(".mine .n"), shut = function () { clearInterval(resT); if (d.parentNode) d.parentNode.removeChild(d); };
    api.shutResult = shut;
    d.querySelector(".go").onclick = function () { ht("click"); shut(); };
    clearInterval(resT);
    resT = setInterval(function () { var s = Math.ceil((end - perf()) / 1000); if (s <= 0 || !d.isConnected) return shut(); sm.textContent = s + "초 뒤에 저절로 닫혀요"; }, 250);
    ht(my || all || R.surv.length ? "fanfare" : "ding");
    // 코인이 하나씩 올라감
    if (n0 && my) { var k = 0, iv = setInterval(function () { if (!n0.isConnected) return clearInterval(iv); k++; n0.textContent = "+" + k; snd.coin(k); if (k >= my) clearInterval(iv); }, 330); setTimeout(function () { if (n0.isConnected && k < my) { k = my; n0.textContent = "+" + my; } }, 3500); }
    confetti(d.querySelector("canvas"), all);
    if (!st || st.id !== id) return;
  }
  function confetti(c, green) {
    var W = innerWidth, H = innerHeight, g = fit(c, W, H, 1), P = [], i, col = ["#ffd43b", "#ff8fa3", "#74c0fc", "#b197fc", "#8ce99a", "#ffa94d"];
    for (i = 0; i < 90; i++) P.push({ x: W * Math.random(), y: -20 - Math.random() * H * 0.9, v: 150 + Math.random() * 190, a: Math.random() * 6, s: 6 + Math.random() * 8, c: col[i % 6], b: green && i % 2 });
    run(function (t) {
      if (!c.isConnected) return false;
      g.clearRect(0, 0, W, H);
      P.forEach(function (p) {
        var y = p.y + p.v * t, x = p.x + Math.sin(t * 2 + p.a) * 24; if (y > H + 20) return;
        if (p.b) return void g.drawImage(blob(), x - p.s, y - p.s, p.s * 2, p.s * 2);
        g.save(); g.translate(x, y); g.rotate(p.a + t * 3); g.fillStyle = p.c; g.fillRect(-p.s / 2, -p.s / 2 * Math.abs(Math.cos(t * 5 + p.a)), p.s, p.s * Math.abs(Math.cos(t * 5 + p.a)) + 1); g.restore();
      });
      return t < 7;
    });
  }

  // ================================================================ 시작할 때 다른 창 닫기(풀던 사과 문제는 문제 하나를 돌려줌)
  function closeAll() {
    var q;
    try {
      q = window.PLAZA_COIN && PLAZA_COIN.state();
      if (q && q.open) {
        if (q.q && !q.done && !q.q.gold) { // 답하지 않은 문제: 남은 문제 수를 하나 돌려줌(황금 사과는 답할 때 줄어서 그대로)
          var o = jget("plaza.qLeft", null);
          if (o && typeof o === "object") { o.n = Math.min(PLAZA_COIN.cfg.APPLE_Q, (o.n | 0) + 1); jput("plaza.qLeft", o); }
        }
        PLAZA_COIN.close();
      }
    } catch (e) {}
    try { q = window.PLAZA_MAIL && PLAZA_MAIL.state(); if (q && q.cur) PLAZA_MAIL.close(true); /* 쓰던 글은 적어 두었다가 다시 열 때 채움 */ } catch (e) {}
    try { if (window.NET && NET.closeSide) NET.closeSide(); } catch (e) {}
    try { q = window.PLAZA_WISH && PLAZA_WISH.state(); if (q && q.ov && !q.busy) PLAZA_WISH.close(); } catch (e) {}
    [["charPick", ".cp-close"], ["gift", ".gf-btn"], ["boardView", "button"]].forEach(function (x) { try { var d = $(x[0]), b = d && !d.hidden && d.querySelector(x[1]); if (b) b.click(); } catch (e) {} });
    try { var em = $("emo"); if (em) em.hidden = true; } catch (e) {}
    try {
      var cd = $("card");
      if (cd && !cd.hidden) { var bs = [].slice.call(cd.querySelectorAll("#cBtns button")), no = bs.filter(function (b) { return /^\s*(아니|닫기|나중|취소|그만)/.test(b.textContent); })[0]; if (no) no.click(); else NET.G.fns.$i(); }
    } catch (e) {}
  }

  // ================================================================ 소식이 끊김(2026-12-23 검토)
  // 서버는 하는 동안 적어도 5초마다 tag 편지를 보냄 → LOST초 넘게 없으면 연결이 죽은 것: 새로 연결하고, 그동안 무대·두근두근을 걷고 걷게 함(PLZ_TAG.still도 lost()를 봄).
  // GIVE초가 지나거나 술래잡기 시간이 다 지나면 원래 화면으로(다시 붙으면 hi.tag로 이어짐)
  var LOST = 13, GIVE = 30, wasLost = false, wakeAt = -1e9;
  function lost() { return online() && live() && perf() - stAt > LOST * 1000; }
  function watch() {
    if (online() && live() && NET.kickedOut) return apply(null, []); // 다른 기기에서 들어옴: 안내 판 뒤에서 소리·화면이 계속되지 않게
    if (!lost()) return void (wasLost && !st && (wasLost = false, rm("tgLost")));
    var t = perf();
    if (t - wakeAt > 8000) { wakeAt = t; try { NET.cloud.wake(); } catch (e) {} }
    if (!wasLost) { wasLost = true; ["tgStage", "tgBig", "tgBeat", "tgHit"].forEach(rm); }
    if (t - stAt > GIVE * 1000 || st.ph === "run" && !st.pz && left() <= 0) return apply(null, []);
    if (shows()) el("tgLost", "", virus("sleep") + "<span>다시 연결하고 있어요</span>");
  }
  // ================================================================ 편지를 받아 화면 바꾸기
  var prev = { id: null, ph: null, role: null }, closed = null, nearT = 0, bgm = false, atLoc = null;
  function apply(s, ev) {
    st = s || null; stAt = perf(); api.st = st;
    if (wasLost) { wasLost = false; rm("tgLost"); prev.ph = null; } // 다시 이어짐: 지금 단계 화면을 처음부터 다시
    ev = ev || [];
    var g = window.NET && NET.G;
    if (!g) return;
    sync();
    if (!st) return;
    var me = myName(), show = shows();
    // 막 감염됨(편지 하나를 놓쳤어도 역할이 바뀐 것을 보고 앎)
    if (!show) return;
    var inf = [], re = null;
    ev.forEach(function (e) {
      if (e.k === "inf" && e.by) inf.push(e.n);
      if (e.k === "inf" && e.re) re = e.n;
      if (e.k === "tch") { if (me === T) toast("선생님만 남았어요! 끝까지 도망가세요", "wow", 5); else toast("선생님만 남았어요! 모두 선생님을 잡으세요", "wink", 5); ht("whistle"); }
      if (e.k === "spd" && e.up && role() === "i") { feed("더 빨라졌어요!", "b"); snd.fast(); }
      if (e.k === "ar" && e.on && role() === "i") { feed("화살표가 생존자를 알려 줘요", "b"); ht("ding"); }
      if (e.k === "out" && e.n === me) toast("이번에는 구경해요", "sleep");
      if (e.k === "come" && (st.ph === "hide" || st.ph === "run") && e.n !== me && role()) feed(esc(e.n) + " 도착");
    });
    if (inf.length && st.ph === "run") {
      var o = inf.filter(function (n) { return n !== me; });
      if (o.length) { feed(virus("smile") + "<span>" + esc(o.slice(0, 2).join(", ")) + (o.length > 2 ? " 외 " + (o.length - 2) + "명" : "") + " 감염 · 생존 " + st.surv.length + "명</span>"); ht("pop"); }
    }
    if (re) feed(virus("wow") + "<span>" + esc(who(re)) + (bat(who(re)) ? "이" : "가") + " 새 감염자예요</span>", "", 4);
  }
  // 지금 모습(st)에 맞게 화면을 맞춤(편지가 올 때 + 0.1초마다)
  function sync() {
    var g = window.NET && NET.G, sb = $("start");
    if (!g || !document.body) return;
    G = g;
    if (sb && !sb.hidden && sb.getClientRects().length) { // 아직 「시작하기」 화면
      if (!on() || !online()) return;
      autoStart(); // 게임에서 불려 온 참가 학생: 단추를 누르기 전에 룰렛이 돌고 감염될 수 있어서 저절로 시작
    }
    var r = live() ? role() : null, act = on(), show = live() && shows(), fresh = !!st && prev.id !== st.id, ph = st ? st.ph : null;
    document.body.classList.toggle("tagon", act);
    document.body.classList.toggle("taghud", show);
    if (fresh) { prev = { id: st.id, ph: null, role: null }; if (act) closeAll(); clean(); }
    if (ph !== prev.ph) {
      var from = prev.ph; prev.ph = ph;
      if (ph !== "wait") rm("tgWait");
      if (ph !== "roll" && ph !== "tell") rm("tgStage"); else rm("tgFeed");
      if (ph !== "hide") rm("tgBig");
      if (show && ph === "roll") { if (act) closeAll(); close(); startRoll(); }
      if (show && ph === "tell") { close(); startTell(); }
      if (show && ph === "hide" && from) ht("whistle");
      if (show && ph === "run") { if (from) { shout("시작!", r !== "i"); ht("fanfare"); } if (act) { bgm = true; try { window.BGM && BGM.play("heart"); } catch (e) {} } }
      if (!live()) {
        rm("tgFeed"); rm("tgHit"); rm("tgBeat");
        if (bgm) { bgm = false; try { window.BGM && BGM.play(g.S.loc === "room" ? "home" : "plaza"); } catch (e) {} }
        if (ph === "end" && shows() && closed !== st.id) { rm("tgToast"); /* 결과 창 제목을 알림이 덮지 않게 */
          closed = st.id;
          if (st.res && st.res.stop) { if (from) toast(st.res.few ? "모인 친구가 모자라서 시작하지 못했어요" : "술래잡기를 그만해요", "sleep"); }
          else if (st.res) { close(); result(); }
        }
      }
    }
    if (st && r !== prev.role) {
      if (prev.role === "a" && r === "i" && ph === "run") { splash(); try { navigator.vibrate && navigator.vibrate([60, 40, 120]); } catch (e) {} }
      prev.role = r;
    }
    if (g.S.loc !== atLoc) { atLoc = g.S.loc; if (bgm) try { window.BGM && BGM.play("heart"); } catch (e) {} } // 집에 드나들 때 집·광장 음악으로 바뀌지 않게
    edge(r === "i");
    hud(show); see(); if (show && ph === "wait") wait(); if (show && ph === "hide" && !wasLost) hide(); if (ph === "tell") { var b = $("tgTell"); if (b && left() < (CORE.CFG.TELL - 1.6) * 1000) b.querySelector(".b").classList.add("on"); }
    tags(); if (ov) status();
  }
  // 「시작하기」를 대신 누름. 소리는 화면을 만져야 켤 수 있어서(브라우저 규칙) 첫 터치 때 켬
  function autoStart() {
    var o = $("sOff"), done = false;
    if (!o) return;
    o.click();
    function first(e) {
      if (done) return; done = true;
      ["pointerup", "keydown"].forEach(function (k) { removeEventListener(k, first, true); });
      var b = $("bSound"); if (b && !sndOn() && !(e.target && e.target.closest && e.target.closest("#bSound"))) b.click();
    }
    ["pointerup", "keydown"].forEach(function (k) { addEventListener(k, first, true); });
  }
  function clean() { ["tgWait", "tgStage", "tgBig", "tgFeed", "tgHit", "tgBeat", "tgShout", "tgToast", "tgRes", "tgLost"].forEach(rm); }

  // 위 가운데 칸(너비 w)이 오른쪽·왼쪽 위 단추와 겹치면 한 줄 아래에서 시작
  function topY(w) {
    var tr = $("topR"), ch = $("chip"), x0 = (innerWidth - w) / 2, bx = $("plazaBack"), y = 0;
    [[tr, 0], [ch, 1], [bx, 1]].forEach(function (q) { if (!q[0] || !q[0].getClientRects().length) return; var b = q[0].getBoundingClientRect(); if (b.width && (q[1] ? b.right > x0 - 6 : b.left < x0 + w + 6)) y = Math.max(y, b.bottom + 7); });
    return Math.round(y);
  }
  function hud(show) {
    if (!show || st.ph === "wait" || st.ph === "roll" || st.ph === "tell") return rm("tgHud"); // 모이기는 카드, 룰렛·발표는 큰 무대가 있음
    var r = role(), ph = st.ph, L = left(), h = "", t = ph === "run" ? L : st.sec * 1000;
    var d = el("tgHud");
    if (!d.firstChild) {
      guard(d);
      d.innerHTML = '<span class="t">' + CLK + '<b></b></span><span class="a">' + SAFE + '생존 <b></b></span><span class="i">' + virus("smile") + '감염 <b></b></span><span class="r"></span><button type="button" hidden>진행</button>';
      d.querySelector("button").onclick = function () { ht("click"); open(); };
      d.querySelector("button").hidden = !teacher();
    }
    var set = function (q, v) { var e = d.querySelector(q); if (e.textContent !== v) e.textContent = v; };
    set(".t b", mmss(t)); set(".a b", String(st.surv.length)); set(".i b", String(st.inf.length));
    var R = d.querySelector(".r"), rt = r === "a" ? "생존자" : r === "i" ? "감염자" : r === "w" ? "모이는 중" : "구경";
    if (R.textContent !== rt || !R.__c) { R.__c = 1; R.textContent = rt; R.className = "r " + (r === "i" ? "i" : r === "a" || r === "w" ? "" : "o"); }
    d.classList.toggle("low", ph === "run" && L < 30000);
    // 마지막 10초는 똑딱
    var s = Math.ceil(L / 1000); if (ph === "run" && s <= 10 && s > 0 && d.__s !== s) { d.__s = s; ht("tick", s <= 3); }
    if (ph === "run" && L < 60000 && L > 57000 && d.__m !== st.id) { d.__m = st.id; if (st.sec > 60) feed("1분 남았어요", "b"); }
    // 오른쪽·왼쪽 위 단추와 겹치면 한 줄 아래로
    var top = topY(d.offsetWidth);
    if (d.__t !== top) { d.__t = top; d.style.top = top ? top + "px" : ""; }
    var base = d.offsetTop + d.offsetHeight + 8, fe = $("tgFeed"); if (fe && fe.style.top !== base + "px") fe.style.top = base + "px";
    api._base = base;
  }
  function see() {
    var g = window.NET && NET.G, v = live() && !shows() && g && (g.S.loc === "village" || g.S.loc === "room");
    if (!v) return rm("tgSee");
    var d = el("tgSee"), t = "감염 술래잡기 중 · 구경" + (st.ph === "run" ? " · " + mmss(left()) : "");
    if (!d.firstChild) d.innerHTML = virus("smile") + "<span></span>";
    if (d.lastChild.textContent !== t) d.lastChild.textContent = t;
    var bn = $("banner"), top = bn && !bn.hidden && bn.getClientRects().length ? Math.round(bn.getBoundingClientRect().bottom + 6) + "px" : ""; // 안내 띠가 떠 있으면 그 아래
    if (d.style.top !== top) d.style.top = top;
  }
  function wait() {
    var n = st.ns.length, k = n - st.wait.length, d = $("tgWait"), C = CORE.CFG.COIN;
    if (!d) {
      d = el("tgWait", "", '<div class="hd">' + virus("smile") + '감염 술래잡기</div><div class="ct"></div><div class="bar"><i></i></div><ul>' +
        "<li>" + virus("wink") + "<span>감염자가 가까이 오면 감염돼요</span></li>" +
        "<li>" + HOUSE + "<span>친구 집에 들어가 숨을 수 있어요</span></li>" +
        "<li>" + SAFE + "<span>끝까지 살아남은 생존자는 <em>코인 " + C.surv + "개</em></span></li>" +
        "<li>" + COIN + "<span>모두 감염되면 첫 감염자 <em>" + C.first + "개</em> · 나머지 <em>" + C.inf + "개</em><br>마지막에 감염된 " + C.last + "명은 코인 없음</span></li></ul>" +
        (teacher() ? '<button type="button" class="s">참가 명단</button><button type="button" class="g">기다리지 않고 시작</button>' : ""));
      var b = d.querySelector(".g"), ls = d.querySelector("button.s"); if (b) { guard(ls); ls.onclick = function () { ht("click"); open(); }; guard(b); b.onclick = function () { ht("click"); if (!linked()) return; b.disabled = true; op("go"); setTimeout(function () { b.disabled = false; }, 2500); }; }
    }
    var cnt = NET.tagCount | 0, rf = NET.tagRef && Date.now() - NET.tagRef.at < 60000 && on() ? NET.tagRef.v : "", c = d.querySelector(".ct");
    var t = cnt > 0 && on() ? "<b>" + cnt + "</b>초 후에 광장으로 모여요" : "친구들을 기다려요 <b>" + k + "/" + n + "</b>";
    if (rf) t += '<span class="rf">' + COIN + (rf === "ticket" ? "도전권" : "코인") + " 1개를 돌려받았어요</span>";
    if (c.__h !== t) { c.__h = t; c.innerHTML = t; }
    var bw = Math.round(100 * k / Math.max(1, n)) + "%", bi = d.querySelector(".bar i"); if (bi.style.width !== bw) bi.style.width = bw;
    d.classList.toggle("c", cnt > 0 && on()); // 5초 세는 동안은 막대를 숨김
    var y = Math.max(10, topY(d.offsetWidth)) + (innerHeight < 460 ? 18 : 24); if (d.__y !== y) { d.__y = y; d.style.top = y + "px"; }
  }
  function hide() {
    var r = role(), L = left(), H = CORE.CFG.HIDE * 1000, s = Math.ceil(L / 1000), i = r === "i", d = $("tgBig");
    if (!d || d.__r !== r) {
      rm("tgBig");
      d = el("tgBig", i ? "i" : "", '<div class="n"><svg viewBox="0 0 66 66"><circle cx="33" cy="33" r="28" fill="none" stroke="' + (i ? "#e1f6d4" : "#dcebff") + '" stroke-width="9"/><circle class="c" cx="33" cy="33" r="28" fill="none" stroke="' + (i ? "#5bc935" : "#2f8cff") + '" stroke-width="9" stroke-linecap="round" stroke-dasharray="176"/></svg><b></b></div><div class="x"><b>' + (i ? "아직 움직일 수 없어요" : r === "a" || r === "w" ? "감염자에게서 도망가세요!" : "도망가는 시간이에요") + "</b><small>" + (i ? "시간이 다 되면 친구들을 감염시키세요" : "시간이 다 되면 감염자가 움직여요") + "</small></div>");
      d.__r = r;
    }
    var b = d.querySelector(".n b"); if (b.textContent !== String(s)) { b.textContent = s; if (s <= 3 && s > 0) ht("beep", s === 1); else ht("tick"); }
    d.querySelector(".c").style.strokeDashoffset = (176 * (1 - Math.min(1, L / H))).toFixed(1);
    var y = (api._base || 60) + 6; if (d.__y !== y) { d.__y = y; d.style.top = y + "px"; }
  }
  // 이름표: 감염자는 초록
  function tags() {
    if (!G) return;
    for (var i = 0; i < G.ii.length; i++) { var e = G.ii[i]; if (!e.lab) continue; var v = live() && of(nameOf(e)) === "i"; if (!!e.__tgI !== v) { e.__tgI = v; e.lab.classList.toggle("tgI", v); } }
  }
  // 두근두근: 감염자가 9m 안(가까울수록 빠르고 진하게)
  function beat() {
    if (!live() || lost() || st.pz || st.ph !== "run" || role() !== "a") return void (nearT && (nearT = 0, rm("tgBeat")));
    var t = perf(); if (t < nearT) return;
    var d = near(), k = d < 3.5 ? 3 : d < 6 ? 2 : d < 9 ? 1 : 0;
    if (!k) { nearT = t + 120; return; }
    nearT = t + [0, 1050, 760, 500][k];
    var b = el("tgBeat", ""); void b.offsetWidth; b.className = "k" + k; snd.beat((k - 1) / 2);
  }

  // ================================================================ 시험판(서버 없음): 여기서 규칙을 돌림
  function simWho(n) {
    var g = NET.G, e = n === T ? g.Y : entOf(n), now = clock();
    if (!e) return { on: false };
    if (sim.late["$" + n] > now) return { on: true, v: false, l: null, x: 0, z: 0 };
    if (e === g.Y) { // 나(선생님): 슈퍼 점프로 공중에 있는 동안은 안 잡힘(서버 반은 서버가 같은 깃발을 움직임 편지에서 읽음)
      var l = place(g);
      return { on: true, v: l === "v" || /^h:\d+$/.test(l), l: l, x: e.x, z: e.z, air: CORE.air(sim.fly, window.PLZ_TAG && PLZ_TAG.air ? PLZ_TAG.air() : 0, now) };
    }
    // 가짜 친구: tgL = 들어가 있는 집("h:번호"), tgX·tgZ = 집 안 자리(plaza_tag.js가 적음)
    if (e.tgL && e.tgL !== "v") return { on: true, v: true, l: e.tgL, x: e.tgX != null ? e.tgX : e.x, z: e.tgZ != null ? e.tgZ : e.z };
    return { on: true, v: !e.hidden, l: "v", x: e.x, z: e.z };
  }
  function simStart(names, sec) {
    var g = NET.G, now = clock();
    simStop(true);
    sim = { st: CORE.create({ names: names, sec: sec, now: now }), late: {}, fly: {}, tm: 0, pub: 0, wait: names.slice() };
    names.forEach(function (n, i) { sim.late["$" + n] = now + 5000 + (n !== T && i % 3 === 1 ? 600 + Math.random() * 4200 : i * 25); });
    if (g.S.mode !== "free") { try { if (g.Ye && (g.Ye.on || g.S.mode === "quizEnd")) g.fns.Ff(); g.fns.lo(); } catch (e) {} }
    apply(CORE.pub(sim.st, now), []);
    NET.startRecall(5, false, true, "tag", !has(names, T)); // 화면에 5초 세기(선생님이 참가하면 같이 모임)
    sim.tm = setInterval(simTick, 100);
  }
  // 가짜 친구 한 명이 광장으로(줄 서는 자리)
  function simCome(n) {
    var g = NET.G, e = entOf(n); if (!e || e === g.Y) return;
    var i = sim.st.ns.indexOf(n), row = Math.floor(i / 7), x = ((i % 7) - 3) * 1.5 + (row % 2 ? 0.75 : 0), z = 2 + row * 1.7, k;
    for (k = 0; k < 8 && g.blk && g.blk(x, z, 0.35); k++) z += 0.5;
    e.hidden = false; e.out = false; e.x = x; e.z = z; e.goal = null; e.act = "stand"; e.standFace = Math.PI; e.ang = Math.PI; e.moving = false; e.run = false;
    try { g.fns.fs(x, 1, z, 8, 9300829, 1.4); } catch (er) {}
  }
  function simTick() {
    if (!sim || !NET.G) return;
    var now = clock(), s = sim.st;
    sim.wait = sim.wait.filter(function (n) { if (sim.late["$" + n] > now) return true; simCome(n); return false; });
    var ev = CORE.step(s, now, simWho);
    if (s.ph === "off") { simStop(); return; }
    if (ev.length || now - sim.pub > 1000) { sim.pub = now; apply(CORE.pub(s, now), ev); }
  }
  function simStop(quiet) {
    if (!sim) return;
    clearInterval(sim.tm);
    var ns = sim.st.ns; sim = null;
    ns.forEach(function (n) { var e = entOf(n); if (e && e !== NET.G.Y) { e.goal = null; e.act = "wander"; e.st = "idle"; e.timer = 0.4 + Math.random() * 2.5; e.run = false; } });
    if (!quiet) apply(null, []);
  }

  // ================================================================ 선생님이 누르는 것
  // 서버에 보낼 수 있나(끊긴 동안 누르면 아무 일도 안 일어나고 창만 닫혔음)
  function linked() {
    var c = online() && NET.cloud;
    if (!online() || c && c.ready && c.ws && c.ws.readyState === 1) return true;
    toast("연결을 기다리고 있어요. 잠시 뒤 다시 눌러 주세요", "sleep");
    return false;
  }
  function op(k, names, sec) {
    if (online()) {
      if (k === "start") { // 하던 OX 퀴즈·모이기를 먼저 끝냄(안 끝내면 선생님 기기의 퀴즈가 남아 있다가 술래잡기가 끝난 뒤 다음 문제를 모두에게 보냄)
        try { var g = NET.G, S = g.S; if (S.loc === "village" && (g.Ye && g.Ye.on || S.mode === "quiz" || S.mode === "quizEnd" || S.mode === "gather")) NET.teacherHome(); } catch (e) {}
      }
      var m = { t: "tag", op: k };
      if (k === "start") { m.names = names.filter(function (n) { return n !== T; }); m.tch = has(names, T) ? 1 : 0; m.sec = sec; }
      return NET.cloud && NET.cloud.send(m);
    }
    if (k === "start") simStart(names, sec);
    else if (sim && k === "go") sim.st.go = 1;
    else if (sim && k === "stop") { var now = clock(), ev = CORE.stop(sim.st, now); apply(CORE.pub(sim.st, now), ev); }
  }

  // ================================================================ 선생님 창
  var ov = null, sel = {}, sec = 300, ask = false, roster = null, rT = 0, arm = 0, lastBody = "";
  function kids() { // [{n, on}] 접속한 학생 먼저
    var m = Object.create(null), out = [], id;
    if (!online()) { NET.G.cn.forEach(function (e) { if (e.name) out.push({ n: e.name, on: true }); }); return out; }
    if (roster) roster.forEach(function (x) { m[x.name] = !!x.on; });
    else for (id in NET.plots || {}) if (id !== T) m[id] = false;
    for (id in NET.peers) if (NET.peers[id].role === "student") m[NET.peers[id].name] = true;
    for (id in m) out.push({ n: id, on: m[id] });
    out.sort(function (a, b) { return a.n < b.n ? -1 : a.n > b.n ? 1 : 0; });
    return out;
  }
  function picked(k) {
    if (sel[k.n] !== undefined) return sel[k.n];
    if (!k.on) return false; // 안 들어온 학생은 처음엔 꺼 둠(누르면 켤 수 있음)
    var kp = jget(KEEP, null), v = kp && kp.n && kp.n["$" + k.n];
    return v === undefined || v === null ? true : !!v;
  }
  function open() {
    if (!teacher() || !window.NET || !NET.G) return;
    if (online() && known === false) { try { NET.G.fns.Ln("감염 술래잡기", "서버를 새로 올려야 쓸 수 있어요", "수업이 끝난 뒤 서버를 다시 올리면 생겨요", 5); } catch (e) {} return; }
    close();
    var kp = jget(KEEP, null);
    sel = {}; ask = false; arm = 0; lastBody = ""; sec = kp && CORE.CFG.SECS.indexOf(kp.sec) >= 0 ? kp.sec : CORE.CFG.SEC;
    if (kp && kp.tch !== undefined) sel[T] = !!kp.tch; else sel[T] = false;
    try { NET.G.fns.go(false); } catch (e) {}
    ov = document.createElement("div"); ov.id = "tgOv"; ov.innerHTML = '<div id="tgCard"></div>';
    guard(ov); ov.addEventListener("click", click);
    if (window.PLZ_TAPOUT) PLZ_TAPOUT(ov, close);
    document.body.appendChild(ov);
    if (online()) { roster = null; NET.cloud.send({ t: "rlist" }); rT = setInterval(function () { NET.cloud.send({ t: "rlist" }); }, 6000); }
    draw();
  }
  function close() { if (!ov) return; clearInterval(rT); if (ov.parentNode) ov.parentNode.removeChild(ov); ov = null; }
  function head(t) { return '<div class="h">' + virus("smile") + "<b>" + t + '</b><button type="button" data-a="x" aria-label="닫기">✕</button></div>'; }
  function draw() {
    if (!ov) return;
    var c = ov.querySelector("#tgCard");
    if (live()) { lastBody = ""; return status(true); }
    var L = kids(), on2 = L.filter(function (k) { return k.on; }), off = L.filter(function (k) { return !k.on; }), n = L.filter(picked).length + (sel[T] ? 1 : 0), here = on2.filter(picked).length + (sel[T] ? 1 : 0);
    var bt = function (k) { return '<button type="button" class="nb' + (picked(k) ? " on" : "") + (k.on ? "" : " off") + '" data-n="' + esc(k.n) + '"><i></i><span>' + esc(k.n) + "</span></button>"; };
    var y = c.querySelector(".bd") ? c.querySelector(".bd").scrollTop : 0;
    c.innerHTML = head("감염 술래잡기") + '<div class="bd"><div class="row"><h4>참가할 사람 <small>이름을 눌러 켜고 꺼요</small></h4><button type="button" class="sb" data-a="all">모두 켜기</button><button type="button" class="sb" data-a="none">모두 끄기</button></div>' +
      '<div class="gr"><button type="button" class="nb tch' + (sel[T] ? " on" : "") + '" data-n="' + T + '"><i></i><span>선생님도 참가</span></button>' + on2.map(bt).join("") + "</div>" +
      (on2.length ? "" : '<div class="tip">지금 들어온 학생이 없어요</div>') +
      (off.length ? '<div class="row"><h4>안 들어온 학생 <small>켜 두면 늦게 와도 참가해요</small></h4></div><div class="gr">' + off.map(bt).join("") + "</div>" : "") +
      '</div><div class="ft"><span class="s">참가 ' + n + '명</span><span class="tl">술래잡기 시간</span>' + CORE.CFG.SECS.map(function (s) { return '<button type="button" class="sb' + (s === sec ? " on" : "") + '" data-s="' + s + '">' + (s % 60 ? s + "초" : s / 60 + "분") + "</button>"; }).join("") + '<button type="button" class="go" data-a="ask"' + (here < CORE.CFG.MIN ? " disabled" : "") + ">시작</button></div>" +
      (ask ? '<div class="q"><div>' + virus("wink") + "<b>" + n + "명이 술래잡기를 할까요?</b><p>게임 중인 학생도 모두 광장으로 나와요.<br>코인·도전권은 돌려줘요.</p><div class=\"bt\"><button type=\"button\" class=\"go g\" data-a=\"no\">아니요</button><button type=\"button\" class=\"go\" data-a=\"start\">시작</button></div></div></div>" : "");
    c.querySelector(".bd").scrollTop = y;
  }
  var PHN = { wait: "친구들을 기다려요", roll: "첫 감염자를 뽑고 있어요", tell: "첫 감염자를 알려 주고 있어요", hide: "도망가는 시간이에요", run: "술래잡기를 하고 있어요" };
  function status(force) {
    if (!ov) return;
    var c = ov.querySelector("#tgCard");
    if (!live()) { if (lastBody) { lastBody = ""; draw(); } return; }
    var ps = function (a, k) { return a.length ? '<div class="ps ' + k + '">' + a.map(function (n) { return "<span>" + esc(n) + "</span>"; }).join("") + "</div>" : '<div class="tip">없어요</div>'; };
    var key = st.ph + "|" + st.surv.length + "|" + st.inf.length + "|" + st.wait.length + "|" + st.out.length + "|" + arm;
    if (key !== lastBody || force) {
      lastBody = key;
      var y = c.querySelector(".bd") ? c.querySelector(".bd").scrollTop : 0;
      c.innerHTML = head("감염 술래잡기") + '<div class="bd"><div class="stt"><b>' + (PHN[st.ph] || "") + "</b><em></em></div>" +
        "<div class='row'><h4>" + (st.ph === "wait" ? "모인 사람 " : "생존자 ") + st.surv.length + "명</h4></div>" + ps(st.surv, "a") + (st.ph === "wait" ? "" : "<div class='row'><h4>감염자 " + st.inf.length + "명</h4></div>" + ps(st.inf, "i")) +
        (st.wait.length ? "<div class='row'><h4>아직 안 온 학생 " + st.wait.length + "명</h4></div>" + ps(st.wait, "w") : "") + (st.out.length ? "<div class='row'><h4>구경 " + st.out.length + "명</h4></div>" + ps(st.out, "w") : "") +
        '</div><div class="ft"><span class="s"></span>' + (st.ph === "wait" ? '<button type="button" class="go" data-a="go">기다리지 않고 시작</button>' : "") + '<button type="button" class="go r" data-a="stop">' + (arm ? "한 번 더 누르면 끝나요" : "그만하기") + "</button></div>";
      c.querySelector(".bd").scrollTop = y;
    }
    var em = c.querySelector(".stt em"), t = mmss(left()); if (em && em.textContent !== t) em.textContent = t;
  }
  function click(e) {
    var b = e.target.closest ? e.target.closest("button") : null; if (!b || !ov) return;
    ht("click");
    var a = b.getAttribute("data-a"), n = b.getAttribute("data-n"), s = b.getAttribute("data-s"), L;
    if (a === "x") return close();
    if (n !== null) sel[n] = !b.classList.contains("on");
    else if (s) sec = +s;
    else if (a === "all" || a === "none") kids().forEach(function (k) { if (k.on || a === "none") sel[k.n] = a === "all"; });
    else if (a === "ask") ask = true;
    else if (a === "no") ask = false;
    else if (a === "start") {
      if (!linked()) { ask = false; return draw(); }
      L = kids().filter(picked).map(function (k) { return k.n; });
      var kp = jget(KEEP, null), nn = kp && kp.n || {}; kids().forEach(function (k) { if (k.on || sel[k.n] !== undefined) nn["$" + k.n] = picked(k) ? 1 : 0; });
      jput(KEEP, { n: nn, tch: sel[T] ? 1 : 0, sec: sec });
      if (sel[T]) L.push(T);
      close(); op("start", L, sec); return;
    } else if (a === "go") { if (!linked()) return; b.disabled = true; return op("go"); }
    else if (a === "stop") { if (!arm) { arm = setTimeout(function () { arm = 0; status(); }, 3000); return status(); } clearTimeout(arm); arm = 0; if (!linked()) return status(); close(); return op("stop"); }
    draw();
  }

  // ================================================================ 광장과 연결
  function addButton() { // 선생님 판: OX 퀴즈 바로 아래
    var p = $("panel"), ox = $("oxBox"); if (!p || $("npTag")) return;
    var d = document.createElement("div"); d.className = "pg"; d.style.marginTop = "7px";
    d.innerHTML = '<button type="button" class="pb wide" id="npTag">' + virus("smile") + "<span>감염 술래잡기<small>참가할 학생을 골라 시작해요</small></span></button>";
    if (ox && ox.parentNode) ox.parentNode.insertBefore(d, ox.nextSibling); else p.insertBefore(d, p.firstChild);
    d.firstChild.onclick = function () { ht("click"); open(); };
  }
  var api = window.TAG = {
    st: null, role: role, of: of, nameOf: nameOf, entOf: entOf, on: on, lost: lost, left: left, turn: turn, near: near, live: live,
    open: open, close: close, op: op, virus: virus, splash: splash, closeAll: closeAll,
    clock: null, // 시험용: 다른 시계(ms)를 돌려주는 함수
    sim: function () { return sim; }, tickNow: function () { simTick(); sync(); },
    attach: function (g) { G = g; if (teacher()) addButton(); if (st) sync(); /* apply로 다시 넣으면 마을을 짓는 동안 지난 시간만큼 시계가 늦어짐 */ },
    // 매 장면(net.js NET.tick): 시험판 가짜 친구 움직이기
    frame: function (dt) { if (sim && live() && window.PLZ_TAG && PLZ_TAG.ai && (st.ph === "hide" || st.ph === "run")) { try { PLZ_TAG.ai(dt); } catch (e) { if (!api._ae) { api._ae = 1; console.warn("tag ai", e); } } } },
    onCloud: function (m) {
      if (m.t === "hi") { known = "tag" in m; prev.role = null; apply(m.tag || null, []); }
      else if (m.t === "tag" && m.err) { known = true; apply(m.st || null, []); if (teacher()) toast(m.m || "지금은 할 수 없어요", "sleep"); }
      else if (m.t === "tag") { known = true; apply(m.st || null, Array.isArray(m.ev) ? m.ev : []); }
      else if (m.t === "roster" && ov && !live()) { roster = m.list || []; if (!ask) draw(); }
      else if (m.t === "join" || m.t === "leave") { if (ov && !live() && !ask) setTimeout(draw, 0); }
      else if (m.t === "closed") apply(null, []);
    }
  };
  setInterval(function () { try { watch(); sync(); beat(); } catch (e) { if (!api._e) { api._e = 1; console.warn("tag", e); } } }, 100);
  addEventListener("resize", function () { setTimeout(function () { if (st && role() === "i" && live()) edge(true); }, 150); });
  if (window.NET && NET.G) api.attach(NET.G);
})();
