/* 분수에 코인 던지기 · 산신령 · 대왕 사과 · 비밀 텃밭 입장권 (wish.js) — 2026-12-22
 * 선생님(12-19, 12-21): "분수에 코인을 던지면 산신령이 나와서 선물 상자를 주는데 그 안에 톱 · 2~5코인 중 언제 나올지는 무작위
 *  (2코인 10% · 3코인 20% · 4코인 30% · 5코인 40%, 앞 학생과 상관없이) · 분수에 가면 '여기에 코인을 던지면 좋은 일이 있을 수도..?'
 *  · 톱으로 대왕 사과를 자르면 씨앗 2개(감자·고구마) = 입장권 · 씨앗 2개를 가진 사람만 비밀 텃밭에".
 * - 분수(0, 37.5) 가까이: 위에 말풍선 「여기에 코인을 던지면 좋은 일이 있을 수도..?」 + 큰 동그란 단추 「코인 던지기」(#wishAct, 흔들기 단추 #act 자리)
 *   → 「코인 1개를 던질까요?」 → 코인이 날아가 퐁(물보라) → 대개 「물결이 반짝였어요.」, 산신령이 나오는 차례면 빛 기둥과 함께 산신령 → 선물 상자 → 톱
 *   산신령은 2·3·4·5번째 던질 때 10·20·30·40%(합 100%, 늦어도 5번째). 학생마다 따로 뽑음(서버 반은 서버가, 아니면 이 기기에서)
 * - 우리 집 옆 대왕 사과(3D, 캐릭터3D/pipeline/plaza_wish.js): 톱이 있으면 가까이에서 「톱으로 자르기」 → 반으로 갈라져 누움 → 씨감자·고구마 순
 *   → 「이제 비밀 텃밭에 들어갈 수 있어요」. 자른 사과는 그대로 남음
 * - 비밀 텃밭 문(games.js farm): PLAZA_WISH.ticket()이 참일 때만 들어감(선생님 기기는 언제나). 아니면 문 창에 할 일 세 줄
 * - 저장: 서버 반 = 서버 학생 기록 rec.wish {n, saw, cut}(cop k:'wish'·'cut', 코인은 서버가 뺌). 서버가 없으면 이 기기 plaza.wish {"반|이름": {n, saw, cut}}
 *   선생님 기기 = 이 화면에서만(저장 안 함, 새로고침하면 처음부터) — 학생에게 어떻게 보이는지 해 보기용, 코인도 안 씀
 * 시험 손잡이: window.PLAZA_WISH (state·ticket·toss·cut·open·reset·onCloud·forget)
 */
(function () {
  "use strict";
  if (window.PLAZA_WISH) return;
  var HINT = "여기에 코인을 던지면 좋은 일이 있을 수도..?";
  var NEAR_FTN = 4.6, NEAR_BUB = 8, NEAR_APPLE = 2.9;
  function G() { return window.NET && NET.G; }
  function online() { return !!(window.NET && NET.online); }
  function isT() {
    if (window.PLAZA_GAMES && PLAZA_GAMES.isTeacher) return PLAZA_GAMES.isTeacher();
    try { return online() ? NET.role === "teacher" : new URLSearchParams(location.search).has("teacher"); } catch (e) { return false; }
  }
  function jget(k, d) { try { var v = JSON.parse(localStorage.getItem(k)); return v == null ? d : v; } catch (e) { return d; } }
  function jput(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
  function sound(n) { try { var h = G() && G().ht; if (h && h[n]) h[n](); } catch (e) {} }
  function say(t, s) { try { G().fns.Kt(G().Y, t, s || 2.6); } catch (e) {} }
  function sparkle(x, y, z, n, col, sp) { try { G().fns.fs(x, y, z, n, col, sp); } catch (e) {} }
  function who() { try { var n = online() && NET.name ? NET.name : localStorage.getItem("uriban-name") || ""; return String((online() && NET.room) || "") + "|" + n; } catch (e) { return "|"; } }
  function clean(o) { o = o && typeof o === "object" ? o : {}; var saw = o.saw ? 1 : 0; return { n: Math.max(0, Math.min(99, o.n | 0)), saw: saw, cut: o.cut && saw ? 1 : 0 }; }

  // ---------- 상태 ----------
  var srv = null; // 서버 반: 서버가 알려 준 기록(hi.wish). null = 이 기기에 저장(서버 없음·옛 서버)
  var tmem = null; // 선생님 기기: 이 탭에서만(sessionStorage — 게임에 다녀와도 받은 톱·자른 사과가 그대로. 탭을 새로 열면 처음부터 다시 해 볼 수 있음, 2026-12-22)
  function tget() { try { return JSON.parse(sessionStorage.getItem("plaza.twish") || "null"); } catch (e) { return null; } }
  function tput(s) { tmem = s; try { if (s) sessionStorage.setItem("plaza.twish", JSON.stringify(s)); else sessionStorage.removeItem("plaza.twish"); } catch (e) {} }
  function cur() {
    if (isT()) return tmem || (tmem = clean(tget()));
    if (srv) return srv;
    var a = jget("plaza.wish", {}) || {};
    return clean(a[who()]);
  }
  function put(s) {
    s = clean(s);
    if (isT()) { tput(s); return s; }
    if (srv) { srv = s; return s; }
    var a = jget("plaza.wish", {}) || {};
    a[who()] = s; jput("plaza.wish", a);
    return s;
  }
  // 산신령이 이번(n번째)에 나올 확률: 2·3·4·5번째에 10·20·30·40%가 되게(앞 차례에 안 나왔을 때의 확률) — 서버 index.js wishP와 같게
  function wishP(n) { return n < 2 ? 0 : n === 2 ? 0.1 : n === 3 ? 0.2 / 0.9 : n === 4 ? 0.3 / 0.7 : 1; }
  function coins() { try { return window.PLAZA_COIN ? PLAZA_COIN.coins() | 0 : 0; } catch (e) { return 0; } }
  function useServer() { return !isT() && srv && window.PLAZA_COIN && PLAZA_COIN.server && PLAZA_COIN.server(); }

  // ---------- 서버 편지(net.js onCloud가 불러 줌) ----------
  function onCloud(m) {
    if (!m || m.t !== "hi") return;
    srv = m.role !== "teacher" && m.wish && typeof m.wish === "object" ? clean(m.wish) : null; // 칸이 없으면 옛 서버 → 이 기기 저장
    apple(true);
  }
  // 명단에서 이름을 지우거나 고쳤을 때(net.js forgetName): 이 기기 기록도 같이
  function forget(w0, w1) {
    var a = jget("plaza.wish", null);
    if (!a || typeof a !== "object" || !a[w0]) return;
    if (w1 && !a[w1]) a[w1] = a[w0];
    delete a[w0];
    jput("plaza.wish", a);
  }

  // ---------- 모양 ----------
  var css = document.createElement("style");
  css.textContent =
    "#wishAct{position:fixed;z-index:5;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:3px;padding:0;width:100px;height:100px;border-radius:50%;--c:#ffcf4a;--d:#d99a12;background:var(--c);color:#5a3a00;border:3px solid var(--d);box-shadow:0 5px 0 var(--d),0 9px 16px rgba(25,45,80,.24);font-weight:900;font-size:15px;line-height:1.12;font-family:inherit;cursor:pointer;touch-action:manipulation;-webkit-tap-highlight-color:transparent}" +
    "#wishAct[hidden]{display:none}#wishAct:active{transform:translateY(4px);box-shadow:0 1px 0 var(--d),0 4px 8px rgba(25,45,80,.2)}" +
    "#wishAct.saw{--c:#8fd46a;--d:#4f9a35;color:#1f4a12}#wishAct .ic{width:36px;height:36px;display:block}#wishAct .ic .pcoin{width:36px;height:36px}" +
    "#wishAct .tx{word-break:keep-all;text-align:center}" +
    "#wishBub{position:fixed;z-index:4;left:0;top:0;transform:translate(-50%,-100%);max-width:min(78vw,420px);padding:10px 16px;border-radius:18px;background:#fffdf4;color:#5a3a00;font-weight:900;font-size:19px;line-height:1.35;text-align:center;word-break:keep-all;box-shadow:0 3px 0 rgba(160,110,20,.35),0 6px 14px rgba(40,30,0,.2);border:3px solid #ffd76a;pointer-events:none;transition:opacity .25s}" +
    "#wishBub:after{content:'';position:absolute;left:50%;bottom:-13px;margin-left:-11px;border:11px solid transparent;border-top-color:#ffd76a;border-bottom:0}" +
    "#wishBub[hidden]{display:none}#wishBub.sp{background:#f2f9ff;border-color:#8ec5ff;color:#1d3f63;font-size:21px}#wishBub.sp:after{border-top-color:#8ec5ff}" +
    "#wishOv{position:fixed;inset:0;z-index:70;display:flex;align-items:flex-start;justify-content:center;overflow:auto;background:radial-gradient(ellipse at center,rgba(255,236,170,.35),rgba(40,30,70,.62));font-family:inherit;-webkit-tap-highlight-color:transparent}" +
    "#wishCard{position:relative;isolation:isolate;margin:auto 0;background:linear-gradient(#fffdf6,#fff3da);border:5px solid #fff;border-radius:28px;padding:16px 20px 18px;width:min(560px,94vw);box-sizing:border-box;box-shadow:0 8px 0 rgba(200,150,60,.35),0 16px 30px rgba(40,20,0,.3);color:#4a2f18;text-align:center;animation:wsIn .35s cubic-bezier(.2,1.5,.4,1)}" +
    "#wishCard h2{margin:2px 0 6px;font-size:26px;font-weight:900;color:#b0560f}#wishCard p{margin:6px 0;font-size:19px;font-weight:800;line-height:1.45;word-break:keep-all}#wishCard p.s{font-size:16px;color:#8a6a4a}" +
    "#wishCard .stage{position:relative;height:200px;margin:4px auto 6px;display:flex;align-items:center;justify-content:center;gap:18px}" +
    "#wishCard .box{position:relative;width:150px;height:150px;cursor:pointer;animation:wsWig 1.2s ease-in-out infinite;touch-action:manipulation}" +
    "#wishCard .box canvas{width:150px;height:150px}#wishCard .box.open{animation:none;cursor:default}" +
    "#wishCard .lid{position:absolute;left:0;top:0;width:150px;height:150px;transition:transform .5s cubic-bezier(.3,1.4,.5,1),opacity .5s}#wishCard .box.open .lid{transform:translate(40px,-120px) rotate(28deg);opacity:0}" +
    "#wishCard .rays{z-index:-1;position:absolute;left:50%;top:50%;width:320px;height:320px;margin:-160px 0 0 -160px;border-radius:50%;background:repeating-conic-gradient(rgba(255,220,110,.55) 0 10deg,rgba(255,220,110,0) 10deg 22deg);opacity:0;transform:scale(.4);transition:opacity .4s,transform .6s;pointer-events:none;animation:wsSpin 9s linear infinite}" +
    "#wishCard .stage.open .rays{opacity:1;transform:scale(1)}" +
    "#wishCard .item{position:absolute;left:50%;top:50%;opacity:0;transform:translate(-50%,-40%) scale(.3);transition:opacity .35s .2s,transform .55s .2s cubic-bezier(.2,1.6,.4,1)}#wishCard .stage.open .item{opacity:1;transform:translate(-50%,-50%) scale(1)}" +
    "#wishCard .seed{display:flex;flex-direction:column;align-items:center;gap:2px;font-size:17px;font-weight:900;color:#5a3a20;animation:wsPop .5s cubic-bezier(.2,1.6,.4,1) both}#wishCard .seed:nth-child(2){animation-delay:.18s}#wishCard .seed canvas{width:120px;height:120px}" +
    "#wishCard .go{display:block;width:100%;margin-top:12px;border:0;border-radius:999px;padding:15px;font-size:21px;font-weight:900;font-family:inherit;color:#fff;background:linear-gradient(#ffb13d,#f08a12);box-shadow:0 4px 0 #c46a00;cursor:pointer;touch-action:manipulation}" +
    "#wishCard .go:active{transform:translateY(3px);box-shadow:0 1px 0 #c46a00}#wishCard .go[hidden]{display:none}" +
    "@keyframes wsIn{0%{transform:scale(.7);opacity:0}100%{transform:scale(1);opacity:1}}@keyframes wsWig{0%,100%{transform:rotate(0)}20%{transform:rotate(-6deg)}40%{transform:rotate(5deg)}60%{transform:rotate(-3deg)}}" +
    "@keyframes wsSpin{to{transform:rotate(360deg)}}@keyframes wsPop{0%{transform:scale(.2);opacity:0}100%{transform:scale(1);opacity:1}}" +
    "@media (max-height:460px){#wishCard{padding:10px 16px 12px}#wishCard .stage{height:140px}#wishCard .box,#wishCard .box canvas,#wishCard .lid{width:110px;height:110px}#wishCard h2{font-size:22px}#wishCard p{font-size:17px}#wishCard .seed canvas{width:90px;height:90px}#wishCard .go{padding:11px}}";
  document.head.appendChild(css);
  var SAW_SVG = '<svg class="ic" viewBox="0 0 40 40"><g transform="rotate(-18 20 20)"><path d="M15 15 L37 17 L37 22 L35 25 L33 22 L31 25 L29 22 L27 25 L25 22 L23 25 L21 22 L19 25 L15 24 Z" fill="#e6edf3" stroke="#4e5d6c" stroke-width="1.6" stroke-linejoin="round"/><rect x="2" y="12" width="15" height="14" rx="6" fill="#d9954f" stroke="#5b3a26" stroke-width="1.8"/><rect x="6" y="16" width="7" height="6" rx="3" fill="#ffefd2" stroke="#5b3a26" stroke-width="1.4"/></g></svg>';

  // ---------- 그리기(plaza_wish.js 그림을 창에도) ----------
  function canvasOf(kind, w, h) {
    var c = document.createElement("canvas"); c.width = w; c.height = h;
    var g = c.getContext("2d"), D = window.PLZ_WISH && PLZ_WISH.draw;
    try { if (kind === "box" || kind === "lid") drawBox(g, w, h, kind === "lid"); else if (D && D[kind]) D[kind](g, w, h); } catch (e) {}
    return c;
  }
  // 선물 상자(분홍 상자 + 금빛 끈 + 리본). lid = 뚜껑만(열 때 날아감)
  function drawBox(g, W, Hh, lid) {
    var k = W / 150; g.save(); g.scale(k, k); g.lineJoin = g.lineCap = "round";
    var line = "#7a3a2a";
    if (!lid) {
      g.fillStyle = "rgba(60,30,10,.18)"; g.beginPath(); g.ellipse(75, 138, 56, 8, 0, 0, Math.PI * 2); g.fill();
      var b = g.createLinearGradient(0, 60, 0, 136); b.addColorStop(0, "#ff8fb7"); b.addColorStop(1, "#e2557f");
      g.fillStyle = b; g.beginPath(); g.rect(26, 62, 98, 72); g.fill(); g.lineWidth = 4; g.strokeStyle = line; g.stroke();
      g.fillStyle = "#ffd257"; g.fillRect(66, 62, 18, 72); g.strokeRect(66, 62, 18, 72);
      g.fillStyle = "rgba(255,255,255,.28)"; g.fillRect(32, 68, 10, 60);
    } else {
      var l = g.createLinearGradient(0, 44, 0, 66); l.addColorStop(0, "#ffa6c6"); l.addColorStop(1, "#f06d96");
      g.fillStyle = l; g.beginPath(); g.rect(18, 44, 114, 22); g.fill(); g.lineWidth = 4; g.strokeStyle = line; g.stroke();
      g.fillStyle = "#ffd257"; g.fillRect(64, 44, 22, 22); g.strokeRect(64, 44, 22, 22);
      for (var sd = -1; sd <= 1; sd += 2) { g.beginPath(); g.moveTo(75, 42); g.bezierCurveTo(75 + sd * 18, 14, 75 + sd * 44, 22, 75 + sd * 30, 42); g.closePath(); g.fillStyle = "#ffd257"; g.fill(); g.stroke(); }
      g.beginPath(); g.arc(75, 42, 8, 0, Math.PI * 2); g.fillStyle = "#ffbf2e"; g.fill(); g.stroke();
    }
    g.restore();
  }

  // ---------- 창 ----------
  var ov = null;
  function closeOv() { if (ov) { ov.remove(); ov = null; } }
  function overlay(html) {
    closeOv();
    ov = document.createElement("div"); ov.id = "wishOv";
    ov.innerHTML = '<div id="wishCard">' + html + "</div>";
    ["pointerdown", "pointerup", "touchstart", "touchend", "mousedown", "mouseup", "click"].forEach(function (t) { ov.addEventListener(t, function (e) { e.stopPropagation(); }, { passive: t !== "click" }); });
    document.body.appendChild(ov);
    return ov;
  }
  // 산신령의 선물 상자 → 톱
  function giftCard(done) {
    var o = overlay('<h2>산신령의 선물</h2><p class="s">상자를 눌러 열어 보세요.</p><div class="stage"><div class="rays"></div><div class="box"></div></div><p class="msg"></p><button type="button" class="go" hidden>좋아요</button>');
    var st = o.querySelector(".stage"), box = o.querySelector(".box"), msg = o.querySelector(".msg"), go = o.querySelector(".go"), sub = o.querySelector("p.s");
    box.appendChild(canvasOf("box", 300, 300));
    var lid = canvasOf("lid", 300, 300); lid.className = "lid"; box.appendChild(lid);
    var item = canvasOf("saw", 512, 256); item.className = "item"; item.style.width = "240px"; item.style.height = "120px"; st.appendChild(item);
    var opened = false;
    var openIt = function () {
      if (opened) return; opened = true;
      box.classList.add("open"); st.classList.add("open"); sound("fanfare");
      sub.textContent = "";
      setTimeout(function () { box.style.opacity = "0"; box.style.transition = "opacity .3s"; }, 450);
      setTimeout(function () { msg.innerHTML = "<b style='font-size:24px;color:#2f7a1f'>톱을 받았어요!</b><br>우리 집 옆에 있는 대왕 사과를 이 톱으로 잘라 보세요."; go.hidden = false; }, 650);
    };
    box.addEventListener("click", openIt);
    var auto = setTimeout(openIt, 9000); // 가만히 있어도 열림
    go.addEventListener("click", function () { clearTimeout(auto); sound("click"); closeOv(); done && done(); });
  }
  function seedsCard(done) {
    var o = overlay('<h2>씨앗 2개를 얻었어요!</h2><div class="stage"></div><p>이제 <b>비밀 텃밭</b>에 들어갈 수 있어요.</p><p class="s">광장 남쪽 숲 앞 통나무 아치 문으로 가 보세요.</p><button type="button" class="go">좋아요</button>');
    var st = o.querySelector(".stage");
    [["potato", "씨감자"], ["sweet", "고구마 순"]].forEach(function (a) { var d = document.createElement("div"); d.className = "seed"; d.appendChild(canvasOf(a[0], 240, 240)); var t = document.createElement("span"); t.textContent = a[1]; d.appendChild(t); st.appendChild(d); });
    sound("fanfare");
    o.querySelector(".go").addEventListener("click", function () { sound("click"); closeOv(); done && done(); });
  }

  // ---------- 분수에 코인 던지기 ----------
  var busy = false, spSay = null; // spSay: 산신령 말풍선 글(머리 위에)
  function ask() {
    var g = G(); if (!g || busy) return;
    var s = cur();
    if (s.saw) return;
    var T = isT(), c = coins();
    if (!T && c < 1) {
      g.fns.sa("분수", "코인이 모자라요", "<div>코인 1개가 있어야 던질 수 있어요.<br>사과 문제를 풀어 코인을 모아요.</div>", [
        { label: "알겠어요", main: true, fn: function () { g.fns.$i(); } },
      ]);
      return;
    }
    g.fns.sa("분수", "코인 1개를 던질까요?", T ? "<div>선생님 기기: 코인을 쓰지 않고 해 볼 수 있어요(기록 안 함)</div>" : "<div>내 코인 <b>" + c + "</b>개</div>", [
      { label: "아니요", fn: function () { g.fns.$i(); } },
      { label: "코인 던지기", main: true, fn: function () { g.fns.$i(); toss(); } },
    ]);
  }
  function toss(cb) {
    var g = G(), P = window.PLZ_WISH; if (!g || !P || busy) return false;
    var s0 = cur(); if (s0.saw) return false;
    var T = isT();
    if (!T && coins() < 1) return false;
    busy = true;
    var Y = g.Y, F = P.ftn, dx = Y.x - F.x, dz = Y.z - F.z, d = Math.hypot(dx, dz) || 1; dx /= d; dz /= d;
    var to = { x: F.x + dx * 1.2, z: F.z + dz * 1.2 }, spAt = { x: F.x + dx * 1.9, z: F.z + dz * 1.9 };   // 가운데 하트 기둥 앞 물 위(0.95면 기둥 속에 묻혔다)
    var result = null, landed = false, timer = 0;
    var finish = function () {
      if (!landed || result == null) return;
      clearTimeout(timer);
      if (result === "fail") { busy = false; say("코인이 모자라요.", 2.4); return cb && cb(false); }
      if (result === "wait") { busy = false; say("연결을 기다리고 있어요. 잠시 뒤 다시 해 보세요.", 3); return cb && cb(false); }
      if (result === "spirit") return spirit(spAt, function () { busy = false; cb && cb(true); });
      setTimeout(function () {
        sparkle(to.x, F.water + .3, to.z, 8, 16766011, 1.2); sound("softStar");
        var L = ["물결이 반짝였어요.", "분수 속에서 무언가 빛났어요.", "물빛이 조금 밝아졌어요."];
        say(L[(cur().n - 1) % L.length], 2.6);
        busy = false; cb && cb(false);
      }, 350);
    };
    sound("whoosh");
    P.toss({ x: Y.x, z: Y.z }, to, function () {
      landed = true; sound("pop"); sparkle(to.x, F.water + .1, to.z, 14, 10479871, 1.6);
      finish();
    });
    if (T || !useServer()) {
      if (!T && window.PLAZA_COIN) PLAZA_COIN.op({ k: "wish" }, null); // 이 기기 코인에서 1개
      var s = cur(); s.n++;
      if (Math.random() < wishP(s.n)) s.saw = 1;
      put(s);
      result = s.saw ? "spirit" : "ok";
    } else {
      timer = setTimeout(function () { if (result == null) { result = "wait"; finish(); } }, 9000);
      PLAZA_COIN.op({ k: "wish" }, function (r) {
        var before = srv ? srv.saw : 0;
        if (r && r.wish) srv = clean(r.wish);
        var late = result != null; // 기다리다 그만둔 뒤 온 답
        var got = srv && srv.saw && !before;
        if (late) { if (got && !busy) spirit(spAt, null); return; }
        result = r && r.ok ? (got ? "spirit" : "ok") : r && r.wish && r.wish.saw ? "spirit" : "fail";
        finish();
      });
    }
    return true;
  }
  // 산신령 장면: 빛 기둥과 함께 올라와 두 마디 → 선물 상자(톱) → 한 마디 → 내려감
  function spirit(at, done) {
    var P = window.PLZ_WISH; busy = true;
    sound("bell3"); sparkle(at.x, 1.4, at.z, 26, 16774048, 2.6);
    P.spirit.show(at);
    var lines = ["나는 이 분수를 지키는 산신령이란다.", "정성껏 코인을 던진 너에게 선물을 주마."];
    var i = 0;
    var next = function () {
      if (i < lines.length) { spSay = lines[i++]; P.spirit.talk(true); setTimeout(function () { P.spirit.talk(false); }, 1500); setTimeout(next, 2600); return; }
      spSay = null;
      giftCard(function () {
        spSay = "그 톱으로 너희 집 옆 대왕 사과를 잘라 보거라."; P.spirit.talk(true);
        setTimeout(function () { P.spirit.talk(false); }, 1700);
        setTimeout(function () { spSay = null; sparkle(at.x, 1.4, at.z, 18, 16774048, 2.2); P.spirit.hide(function () { busy = false; done && done(); }); }, 3000);
      });
    };
    setTimeout(next, 1300);
  }
  // ---------- 우리 집 대왕 사과 ----------
  var applePlot = -1, appleCut = null;
  function myHouse() { var g = G(); if (!g || !g.D) return -1; for (var k = 0; k < g.D.length; k++) if (g.D[k].mine) return k; return -1; }
  function apple(force) {
    var g = G(), P = window.PLZ_WISH; if (!g || !P || !g.D) return;
    var k = myHouse();
    if (k < 0) { if (applePlot >= 0) { P.drop(); applePlot = -1; } return; }
    var s = cur();
    if (k !== applePlot || force || appleCut !== !!s.cut) { if (!(busy && k === applePlot)) { P.apple(g.D[k], !!s.cut); applePlot = k; appleCut = !!s.cut; } }
  }
  var tried = 0;
  function cutIt(cb) {
    var g = G(), P = window.PLZ_WISH; if (!g || !P || busy) return false;
    var s = cur(); if (!s.saw || s.cut) return false;
    busy = true;
    var after = function () { appleCut = true; seedsCard(function () { busy = false; cb && cb(true); }); };
    var go = function () { P.cut({ x: g.Y.x, z: g.Y.z }, after); };
    if (useServer()) {
      var ok = null, t = setTimeout(function () { if (ok == null) { ok = false; busy = false; say("연결을 기다리고 있어요. 잠시 뒤 다시 해 보세요.", 3); cb && cb(false); } }, 9000);
      PLAZA_COIN.op({ k: "cut" }, function (r) {
        if (ok != null) { if (r && r.wish) { srv = clean(r.wish); apple(true); } return; }
        clearTimeout(t);
        if (r && r.wish) srv = clean(r.wish);
        ok = !!(r && r.ok && srv && srv.cut);
        if (ok) go(); else { busy = false; say("아직 자를 수 없어요.", 2.4); cb && cb(false); }
      });
    } else { s.cut = 1; put(s); go(); }
    return true;
  }

  // ---------- 단추·말풍선 ----------
  var btn = null, bub = null, lastKey = "", nearAppleSaid = 0;
  function shown(el) { return !!(el && !el.hidden && el.getClientRects().length); }
  function inVillage() { var g = G(); return !!(g && g.S && (!g.S.loc || g.S.loc === "village") && !g.S.deco); }
  function dist(p) { var g = G(), Y = g && g.Y; return p && Y && !Y.hidden ? Math.hypot(Y.x - p.x, Y.z - p.z) : 1e9; }
  function blocked() {
    var card = document.getElementById("card");
    var st = document.getElementById("start");
    return !!(ov || (card && !card.hidden) || (st && !st.hidden && st.getClientRects().length) || (window.PLAZA_COIN && PLAZA_COIN.isOpen && PLAZA_COIN.isOpen()) || document.getElementById("mlOv") || document.getElementById("sgOv"));
  }
  function what() {
    var g = G(), P = window.PLZ_WISH; if (!g || !P || !inVillage() || busy) return "";
    var go = window.PLAZA_GO_CENTER && PLAZA_GO_CENTER.el; if (go && !shown(go)) return "";
    if (blocked()) return "";
    var s = cur();
    if (!s.saw && dist(P.ftn) < NEAR_FTN) return "toss";
    var A = P.spot();
    if (A && s.saw && !s.cut && dist(A) < NEAR_APPLE) return "cut";
    return "";
  }
  function place() {
    var act = document.getElementById("act"), mail = document.getElementById("mailAct"), cs = act ? getComputedStyle(act) : null;
    var sz = cs && parseFloat(cs.width) > 40 ? parseFloat(cs.width) : 100;
    btn.style.width = btn.style.height = sz + "px";
    var right = cs ? parseFloat(cs.right) || 22 : 22, bottom = cs ? parseFloat(cs.bottom) || 26 : 26;
    var L = innerWidth;
    [act, mail, document.getElementById("emoBtn")].forEach(function (e) { if (shown(e)) { var r = e.getBoundingClientRect(); if (r.bottom > innerHeight - bottom - sz - 4) L = Math.min(L, r.left); } });
    if (L < innerWidth) right = innerWidth - L + 12;
    btn.style.right = Math.round(right) + "px";
    btn.style.bottom = Math.round(bottom) + "px";
  }
  function tick() {
    var g = G(); if (!g) return;
    apple(false);
    var w = what();
    var key = w;
    if (key !== lastKey) {
      lastKey = key;
      if (w && !btn) {
        btn = document.createElement("button"); btn.type = "button"; btn.id = "wishAct"; btn.className = "ui";
        ["pointerdown", "pointerup", "touchstart", "touchend", "mousedown", "mouseup"].forEach(function (t) { btn.addEventListener(t, function (e) { e.stopPropagation(); }, { passive: true }); });
        btn.addEventListener("click", function (e) { e.preventDefault(); e.stopPropagation(); if (btn.dataset.k === "toss") ask(); else if (btn.dataset.k === "cut") cutIt(); });
        document.body.appendChild(btn);
      }
      if (btn) {
        btn.hidden = !w; btn.dataset.k = w;
        btn.className = "ui" + (w === "cut" ? " saw" : "");
        btn.innerHTML = w === "toss" ? '<span class="ic"><i class="pcoin"></i></span><span class="tx">코인<br>던지기</span>' : w === "cut" ? SAW_SVG + '<span class="tx">톱으로<br>자르기</span>' : "";
      }
    }
    if (btn && !btn.hidden) place();
    // 대왕 사과 앞에 왔는데 톱이 없으면 한 번 혼잣말(멀어졌다 다시 오면 또)
    var P = window.PLZ_WISH, A = P && P.spot(), s = cur();
    if (A && !s.saw && inVillage() && !busy) {
      var dA = dist(A);
      if (dA < NEAR_APPLE && !nearAppleSaid) { nearAppleSaid = 1; say("아주 커다란 사과예요. 자를 도구가 있으면 좋겠어요.", 3.2); }
      else if (dA > NEAR_APPLE + 2) nearAppleSaid = 0;
    }
  }
  setInterval(tick, 250);
  // 말풍선(분수 위 · 산신령 머리 위): 매 장면 자리
  function bubble() {
    var P = window.PLZ_WISH, g = G();
    var txt = "", at = null, sp = false;
    if (P && g && inVillage()) {
      if (spSay) { txt = spSay; at = P.spirit.head(); sp = true; }
      else if (!busy && !blocked() && dist(P.ftn) < NEAR_BUB) {
        var s = cur();
        if (!s.saw) txt = HINT;
        else if (!s.cut) txt = "산신령의 톱으로 우리 집 옆 대왕 사과를 잘라 보세요.";
        at = { x: P.ftn.x, y: 4.3, z: P.ftn.z };
      }
    }
    if (!txt) { if (bub) bub.hidden = true; return; }
    if (!bub) { bub = document.createElement("div"); bub.id = "wishBub"; document.body.appendChild(bub); }
    var q = P.proj(at.x, at.y, at.z);
    if (!q.on) { bub.hidden = true; return; }
    if (bub.textContent !== txt) bub.textContent = txt;
    bub.className = sp ? "sp" : "";
    bub.hidden = false;
    var bw = bub.offsetWidth, bh = bub.offsetHeight;
    var L = Math.round(Math.max(bw / 2 + 8, Math.min(innerWidth - bw / 2 - 8, q.x))), Tp = Math.round(Math.max(bh + 8, q.y));
    // 위 단추 줄·왼쪽 칸(문제 풀기·광장으로)과 겹치면 아래로 비켜 앉음 — 0.3초에 한 번만 잼(낡은 패드)
    var now = performance.now();
    if (now - fitT > 300 || Math.abs(L - fitL) > 30 || Math.abs(Tp - fitTp) > 30) { fitT = now; fitL = L; fitTp = Tp; fitDy = 0; for (var dy = 0; dy <= 260; dy += 14) { if (!hitUi(L - bw / 2, Tp + dy - bh, bw, bh + 13)) { fitDy = dy; break; } } }
    bub.style.left = L + "px";
    bub.style.top = (Tp + fitDy) + "px";
  }
  var fitT = 0, fitL = 0, fitTp = 0, fitDy = 0;
  // 화면 칸(x, y, w, h) 안에 누를 수 있는 화면 단추·칸이 있는지(말풍선은 누르기를 안 받아 빠짐, 게임 그림판 canvas는 뺌)
  function hitUi(x, y, w, h) {
    // 줄 사이가 넓으면(예전 3줄 = 31px마다) 높이 27px인 선생님 단추 줄이 그 틈에 들어가 말풍선이 단추 뒤에 가려졌음(2026-12-22) → 세로 12px·가로 60px마다
    var nx = Math.max(3, Math.ceil(w / 60)), ny = Math.max(2, Math.ceil(h / 12));
    for (var j = 0; j <= ny; j++) for (var i = 0; i <= nx; i++) {
      var px = x + w * i / nx, py = y + h * j / ny;
      if (px < 0 || py < 0 || px > innerWidth || py > innerHeight) return true;
      var el = document.elementFromPoint(Math.min(innerWidth - 1, px), Math.min(innerHeight - 1, py));
      if (el && el.tagName !== "CANVAS" && el !== document.body && el !== document.documentElement) return true;
    }
    return false;
  }
  var t0 = performance.now(), lt = 0;
  (function loop() {
    requestAnimationFrame(loop);
    var t = (performance.now() - t0) / 1000, dt = Math.min(.1, t - lt); lt = t;
    if (window.PLZ_WISH) { try { PLZ_WISH.tick(t, dt); } catch (e) {} }
    try { bubble(); } catch (e) {}
  })();

  window.PLAZA_WISH = {
    onCloud: onCloud,
    forget: forget,
    state: function () { var s = cur(); return { n: s.n, saw: s.saw, cut: s.cut, srv: !!srv, teacher: isT(), busy: busy, btn: btn && !btn.hidden ? btn.dataset.k : "", bub: bub && !bub.hidden ? bub.textContent : "", ov: !!ov, plot: applePlot }; },
    // 텃밭 입장권: 씨앗 2개(대왕 사과를 자름). 선생님 기기는 언제나
    ticket: function () { return isT() || !!cur().cut; },
    steps: function () { var s = cur(); return { coin: s.n > 0, saw: !!s.saw, cut: !!s.cut }; },
    ask: ask,
    toss: toss,
    cut: cutIt,
    open: function (k) { if (k === "gift") giftCard(null); else if (k === "seeds") seedsCard(null); },
    close: closeOv,
    // 시험용·선생님 기기: 처음부터(서버 기록은 안 바꿈)
    reset: function () { if (isT()) tput(null); else if (!srv) put(null); appleCut = null; apple(true); },
    wishP: wishP,
  };
})();
