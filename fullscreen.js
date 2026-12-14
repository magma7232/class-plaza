/* 전체 화면 (2026-11-26 선생님: "크롬에서 들어간 다음에 전체 화면을 눌러서 위 바나 밑 바가 안 보이도록")
 * 갤럭시탭 크롬은 위 탭 줄·주소창과 아래 안드로이드 단추 줄 때문에 게임 화면이 낮아진다 → 손가락으로 처음 누를 때 전체 화면으로.
 * - 광장(grade.js가 불러옴)과 모든 포털 게임(games/back.js가 불러옴)이 같이 쓴다.
 * - 안드로이드 크롬은 '누르는 동작 안에서만' 전체 화면을 허락한다 → 첫 터치(손가락)에 requestFullscreen. 마우스(선생님 컴퓨터)는 저절로 안 함.
 * - 페이지가 바뀌면(광장 → 게임 → 광장) 전체 화면이 풀린다 → 새 페이지에서 다시 첫 터치에.
 * - ⛶ 단추로 끄면 이 탭에서는 저절로 다시 켜지 않음(sessionStorage 'plaza.fs.off'), 다시 ⛶를 누르면 켜짐.
 * - 아이폰 사파리는 전체 화면을 못 해서 그냥 넘어감(단추도 안 나옴). 아이패드(16.4+)는 됨. 실패해도 조용히.
 * - 글 칸(이름·반 코드)을 누를 때는 건너뜀(자판이 뜨는 동안 화면이 바뀌어 칸이 가려지지 않게) → 다음 다른 곳을 누를 때
 * - '홈 화면에 추가'로 연 광장은 처음부터 전체 화면(manifest.json, display: fullscreen).
 * Claude 없이도 그대로 돌아감(브라우저 기본 기능만, 인터넷·서버 필요 없음).
 */
(function () {
  "use strict";
  if (window.PLAZA_FS) return;
  var d = document, el = d.documentElement;
  var req = el.requestFullscreen || el.webkitRequestFullscreen;
  var supported = !!(req && (d.fullscreenEnabled || d.webkitFullscreenEnabled));
  var standalone = false;
  try { standalone = matchMedia("(display-mode: standalone)").matches; } catch (e) {}   // F11 같은 브라우저 전체 화면을 '홈 화면 앱'으로 잘못 알지 않게 fullscreen 모드는 안 봄
  function isOn() { return !!(d.fullscreenElement || d.webkitFullscreenElement); }
  function offWanted() { try { return sessionStorage.getItem("plaza.fs.off") === "1"; } catch (e) { return false; } }
  function setOff(v) { try { if (v) sessionStorage.setItem("plaza.fs.off", "1"); else sessionStorage.removeItem("plaza.fs.off"); } catch (e) {} }
  var subs = [];
  function changed() { for (var i = 0; i < subs.length; i++) { try { subs[i](isOn()); } catch (e) {} } }
  var lastReq = 0;
  function enter() {
    if (!supported || isOn() || Date.now() - lastReq < 1000) return;   // 한 번 누르면 pointerup·touchend가 둘 다 와서 1초 안에 두 번은 안 부름
    lastReq = Date.now();
    window.__plazaFsCalls = (window.__plazaFsCalls || 0) + 1;   // 점검용: 몇 번 불렀는지
    try {
      var p = req.call(el, { navigationUI: "hide" });
      if (p && p.catch) p.catch(function () {});
    } catch (e) {}
  }
  function exit() {
    try {
      var p = (d.exitFullscreen || d.webkitExitFullscreen).call(d);
      if (p && p.catch) p.catch(function () {});
    } catch (e) {}
  }
  window.PLAZA_FS = {
    supported: supported && !standalone,
    on: isOn,
    enter: function () { setOff(false); lastReq = 0; enter(); },
    toggle: function () { if (isOn()) { setOff(true); exit(); } else { setOff(false); lastReq = 0; enter(); } },
    sub: function (fn) { subs.push(fn); },
  };
  d.addEventListener("fullscreenchange", changed);
  d.addEventListener("webkitfullscreenchange", changed);
  // ---- 가로로 돌려 주세요(2026-11-26 선생님: "패드 세로로 하지 말고 무조건 가로로 돌려야 한다고 안내") ----
  // 손가락 기기(패드·휴대폰)를 세로로 들면 화면 전체를 덮는 안내. 마우스 컴퓨터(선생님)는 창이 좁아도 안 띄움.
  // 판은 누르기를 막지 않는다(pointer-events:none) — 게임 단추 자리 계산·점검(elementsFromPoint)을 흐트러뜨리지 않게. 화면이 다 덮여서 어차피 못 함.
  // 전체 화면이 되면 화면 방향을 가로로 묶어 봄(안드로이드 크롬, 안 되면 조용히). 주소에 rot=0이면 안 띄움(점검 사진용).
  (function () {
    var noRot = false;
    try { noRot = new URLSearchParams(location.search).get("rot") === "0"; } catch (e) {}
    var touchDev = false;
    try { touchDev = matchMedia("(pointer: coarse)").matches || (navigator.maxTouchPoints > 0 && matchMedia("(hover: none)").matches); } catch (e) {}
    if (noRot || !touchDev) return;
    // 글씨 섞임 막기(2026-11-30): 이 글의 글자를 주아가 다 가졌을 때만 주아, 하나라도 없으면(잘라 넣은 주아·아직 안 받아진 구글 주아·인터넷 없음) 기기 글꼴 한 가지로
    //   — 하트 특공대처럼 쓰는 글자만 잘라 넣은 주아에서 아이템 이름의 '희'·'놓아'만 다른 글꼴로 섞여 보였음. gift.js·room_ui.js·fullscreen.js가 같은 함수를 씀
    window.PLAZA_FONTFOR = window.PLAZA_FONTFOR || (function () {
      var JUA = "Jua,system-ui,-apple-system,'Apple SD Gothic Neo','Malgun Gothic',sans-serif",
        SYS = "system-ui,-apple-system,'Apple SD Gothic Neo','Malgun Gothic','Noto Sans KR',sans-serif", yes = {}, g = null;
      function hasJua() { var y = false; try { document.fonts.forEach(function (f) { if (/^["']?Jua["']?$/.test(f.family)) y = true; }); } catch (e) { } return y; }
      function px(font, ch) { g.clearRect(0, 0, 48, 48); g.font = font; g.fillText(ch, 4, 38); var d = g.getImageData(0, 0, 48, 48).data, h = 0; for (var i = 3; i < d.length; i += 8) h = (h * 31 + d[i]) | 0; return h; }
      function ok(ch) {
        if (yes[ch]) return true;
        try { if (!g) { var c = document.createElement('canvas'); c.width = c.height = 48; g = c.getContext('2d', { willReadFrequently: true }); } if (px('36px Jua, monospace', ch) !== px('36px monospace', ch)) yes[ch] = true; } catch (e) { }
        return !!yes[ch];
      }
      function f(text) { if (!hasJua()) return SYS; var s = String(text || ''); for (var i = 0; i < s.length; i++) { var ch = s.charAt(i); if (/[가-힣A-Za-z0-9]/.test(ch) && !ok(ch)) return SYS; } return JUA; }
      f.prep = function (text) { try { if (hasJua() && document.fonts.load) return document.fonts.load('36px Jua', String(text || '')).catch(function () { }); } catch (e) { } return Promise.resolve(); };
      f.SYS = SYS; f.JUA = JUA;
      return f;
    })();
    var ov = null;
    function build() {
      if (ov || !d.body) return;
      var st = d.createElement("style");
      st.textContent = "#plazaRot{position:fixed;inset:0;z-index:2147483646;display:none;align-items:center;justify-content:center;flex-direction:column;gap:18px;" +
        "background:linear-gradient(160deg,#ffe3ef,#e4e6ff);color:#3a1830;font-family:'Jua','Noto Sans KR',sans-serif;text-align:center;pointer-events:none;padding:24px}" +
        "#plazaRot.on{display:flex}#plazaRot .pad{width:96px;height:140px;border:9px solid #3a1830;border-radius:18px;background:#fff;position:relative;animation:plazaRotA 2.2s ease-in-out infinite}" +
        "#plazaRot .pad:after{content:'';position:absolute;left:50%;bottom:6px;width:16px;height:4px;margin-left:-8px;border-radius:2px;background:#3a1830}" +
        "#plazaRot b{font-size:clamp(26px,7vw,40px);line-height:1.3}#plazaRot span{font-size:clamp(16px,4.2vw,22px);opacity:.8}" +
        "@keyframes plazaRotA{0%,25%{transform:rotate(0)}55%,100%{transform:rotate(-90deg)}}" +
        "#plazaRot .pad.pt{animation-name:plazaRotB}@keyframes plazaRotB{0%,25%{transform:rotate(-90deg)}55%,100%{transform:rotate(0)}}";
      d.head.appendChild(st);
      ov = d.createElement("div"); ov.id = "plazaRot";
      d.body.appendChild(ov);
    }
    // 세로로만 하는 게임(하트 카드 대결, 2026-12-15): 게임이 window.PLAZA_ORIENT = "portrait"를 두면 반대로 — 가로로 들면 '세로로 돌려 주세요', 전체 화면이면 세로로 묶음.
    // 이 파일은 게임 스크립트보다 늦게 오지만, 게임이 나중에 바꿔도 되게 확인할 때마다 읽음
    var want = function () { return window.PLAZA_ORIENT === "portrait" ? "portrait" : "landscape"; }, shown = "";
    function check() {
      build(); if (!ov) return;
      var w = want(), W = window.innerWidth, H = window.innerHeight;
      if (shown !== w) {
        shown = w;
        ov.innerHTML = w === "portrait" ? '<div class="pad pt"></div><b>패드를 세로로 돌려 주세요</b><span>세로 화면에서만 할 수 있어요</span>'
          : '<div class="pad"></div><b>패드를 가로로 돌려 주세요</b><span>가로 화면에서만 할 수 있어요</span>';
        ov.style.fontFamily = window.PLAZA_FONTFOR(ov.textContent);
      }
      var bad = w === "portrait" ? W > H * 1.05 : H > W * 1.05;
      if (ov.classList.contains("on") !== bad) ov.classList.toggle("on", bad);
    }
    window.PLAZA_ROT = { check: check, get on() { return !!(ov && ov.classList.contains("on")); } };
    addEventListener("resize", check); addEventListener("orientationchange", function () { setTimeout(check, 200); });
    if (d.readyState === "loading") d.addEventListener("DOMContentLoaded", check); else check();
    subs.push(function (on) {   // 전체 화면이 되면 가로로 묶기(세로로 들고 있어도 화면이 가로로 돌아감, 세로 게임은 세로로)
      if (!on) return;
      try { var p = screen.orientation && screen.orientation.lock && screen.orientation.lock(want()); if (p && p.catch) p.catch(function () {}); } catch (e) {}
    });
  })();
  if (!supported || standalone) return;
  // 첫 터치(손가락)에 전체 화면. 펜·마우스는 건너뜀. pointerup/touchend는 '사용자 동작'으로 인정됨
  var touched = false;
  function first(e) {
    if (e.type === "pointerup" && e.pointerType && e.pointerType !== "touch") return;
    if (e.type === "touchend" && e.changedTouches && e.changedTouches[0] && e.changedTouches[0].touchType === "stylus") return;
    if (touched && isOn()) return;
    touched = true;
    if (e.type === "pointerup" && window.PointerEvent && "ontouchend" in window) return;   // 손가락이면 곧 touchend가 옴 → 그때 한 번만
    if (offWanted()) return;
    var t = e.target;
    if (t && t.closest && t.closest("#plazaFS,#bFS,.plazaFsBtn")) return;   // ⛶ 단추 자신은 단추가 알아서
    if (t && t.closest && t.closest("input,textarea,select,label,[contenteditable]")) return;   // 글 칸: 자판이 뜨는 동안은 안 함
    enter();
  }
  d.addEventListener("pointerup", first, true);
  d.addEventListener("touchend", first, { capture: true, passive: true });
})();
