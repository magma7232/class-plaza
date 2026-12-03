/* 얼음(2026-11-30 선생님: "선생님이 얼음 버튼을 누르면 학생 패드는 광장·집·게임 어디에 있든 아무것도 못 하게. 선생님 말에 집중하게")
 *
 * 광장(net.js)과 모든 포털 게임(games/back.js)이 같이 쓰는 작은 조각이에요. 서버 반(room)일 때만 불러요.
 *   PLAZA_FREEZE.set(true|false, {hold: 게임이면 true})  · PLAZA_FREEZE.on() → 지금 얼음인지
 *   window.PLAZA_FROZEN() → 얼음인지(퀴즈 카드 quiz.js·사과 문제 coin.js가 얼음 동안 시간 막대를 멈출 때 씀)
 *
 * 얼음이면
 *  - 화면 전체에 밝은 얼음 판(얼음 친구 그림 + "얼음! 선생님 말씀을 들어요"). 뒤 화면이 흐리게 보여요(흐림 효과는 낡은 패드에 무거워서 안 씀)
 *  - 누르기·자판을 막아요(창 맨 앞 capture에서). 손을 떼는 것(pointerup·touchend·keyup)은 막지 않아서 누르고 있던 조이스틱·방향키는 풀려요
 *  - 게임(hold)은 그림 그리기(requestAnimationFrame)를 붙잡아 진행도 멈춰요(퀴즈 카드와 같은 방법).
 *    친구랑 연결된 판(PeerJS·WebSocket으로 자주 보냄)은 붙잡지 않고 입력만 막아요 — 멈추면 친구 연결이 끊긴 것으로 보일 수 있어서
 *  - 배경 음악은 작게(BGM.duck)
 *  - 30분이 지나면 저절로 풀려요(선생님이 깜빡해도 다음 시간까지 얼어 있지 않게. 서버도 같은 30분 — 서버가 남은 시간 left를 주면 그만큼만)
 *  - 얼음을 켜는 순간 누르고 있던 손가락·마우스는 pointercancel·touchcancel·mouseup으로 '놓음'을 보내요(조이스틱이 계속 밀리지 않게)
 */
(function () {
  "use strict";
  if (window.PLAZA_FREEZE) return;
  var on = false, since = 0, ov = null, held = null, rafO = null, cafO = null, fakeN = 0, fakeMap = {}, holding = false, safeT = null;
  var MAX_MS = 30 * 60 * 1000;
  // 움직임(pointermove·mousemove·touchmove)도 막아요(2026-12-01 점검: 얼음 직전에 누르던 손가락으로 조이스틱을 계속 밀 수 있었음).
  // 손 떼기(pointerup·pointercancel·touchend·touchcancel·mouseup·keyup)는 막지 않아요 — 게임이 누르던 것을 놓을 수 있게
  var BLOCK = ["pointerdown", "pointermove", "mousedown", "mousemove", "touchstart", "touchmove", "click", "dblclick", "auxclick", "contextmenu", "keydown", "keypress", "wheel", "gesturestart"];

  // 손가락 움직임·바퀴는 passive로(창 전체에 passive가 아닌 touchmove를 걸면 낡은 패드에서 화면 넘기기가 느려짐)
  var PASSIVE = { touchstart: 1, touchmove: 1, wheel: 1 };

  // ---------- 지금 누르고 있는 손가락·마우스 기억(얼음을 켤 때 게임에 '놓았어요'를 보내려고) ----------
  // 광장·게임 조이스틱은 누르는 동안 방향(dx·dy)을 기억하고 있어서, 움직임 편지를 막아도 그 방향으로 계속 걸었어요.
  // 그래서 얼음을 켜는 순간, 누르고 있던 것마다 pointercancel(+ lostpointercapture)·touchcancel·mouseup을 그 물건에 보내요.
  // 모든 게임(광장·꿈빛 성·하트섬·하트별 구조대·요리사·하트 특공대·사랑둥이·새게임4종)이 pointercancel을 '손 뗌'으로 받아요.
  // 이 기억은 얼음 판(stop)보다 먼저 걸어야 해요(stopImmediatePropagation에 안 막히게)
  var ptrs = {}, tchs = {}, mouseT = null;
  function track(e) {
    var t = e.type;
    if (t === "pointerdown") { if (!on) ptrs[e.pointerId] = { t: e.target, type: e.pointerType, prim: e.isPrimary, x: e.clientX, y: e.clientY }; }
    else if (t === "pointerup" || t === "pointercancel") delete ptrs[e.pointerId];
    else if (t === "touchstart") { if (!on) for (var i = 0; i < e.changedTouches.length; i++) { var c = e.changedTouches[i]; tchs[c.identifier] = { t: c.target, x: c.clientX, y: c.clientY }; } }
    else if (t === "touchend" || t === "touchcancel") { for (var j = 0; j < e.changedTouches.length; j++) delete tchs[e.changedTouches[j].identifier]; }
    else if (t === "mousedown") { if (!on) mouseT = e.target; }
    else if (t === "mouseup") mouseT = null;
  }
  ["pointerdown", "pointerup", "pointercancel", "touchstart", "touchend", "touchcancel", "mousedown", "mouseup"].forEach(function (t) {
    window.addEventListener(t, track, { capture: true, passive: true });
  });
  function live(el) { return el && el.isConnected ? el : window; }
  function letGo() {
    var k, a;
    for (k in ptrs) {
      a = ptrs[k];
      delete ptrs[k];
      var o = { pointerId: +k, pointerType: a.type || "touch", isPrimary: !!a.prim, clientX: a.x, clientY: a.y, bubbles: true, cancelable: false, composed: true };
      try { live(a.t).dispatchEvent(new PointerEvent("pointercancel", o)); } catch (e) {}
      try { live(a.t).dispatchEvent(new PointerEvent("lostpointercapture", o)); } catch (e) {}
      try { if (a.t && a.t.releasePointerCapture && a.t.hasPointerCapture && a.t.hasPointerCapture(+k)) a.t.releasePointerCapture(+k); } catch (e) {}
    }
    var ts = [];
    for (k in tchs) {
      a = tchs[k];
      delete tchs[k];
      try { ts.push({ el: live(a.t), tc: new Touch({ identifier: +k, target: a.t && a.t.isConnected ? a.t : document.body, clientX: a.x, clientY: a.y }) }); } catch (e) {}
    }
    ts.forEach(function (x) {
      try { x.el.dispatchEvent(new TouchEvent("touchcancel", { changedTouches: [x.tc], touches: [], targetTouches: [], bubbles: true, cancelable: false, composed: true })); } catch (e) {}
    });
    if (mouseT) {
      var mt = live(mouseT);
      mouseT = null;
      try { mt.dispatchEvent(new MouseEvent("mouseup", { bubbles: true, cancelable: true, composed: true })); } catch (e) {}
    }
  }

  function stop(e) {
    if (!on) return;
    e.stopImmediatePropagation();
    if (!PASSIVE[e.type] && e.cancelable) { try { e.preventDefault(); } catch (x) {} }
  }
  BLOCK.forEach(function (t) { window.addEventListener(t, stop, { capture: true, passive: !!PASSIVE[t] }); });

  // ---------- 게임 멈추기: requestAnimationFrame 붙잡기(quiz.js와 같은 방법, 번호는 -20억부터라 퀴즈·이야기 영상 번호와 안 겹침) ----------
  function hold() {
    if (!rafO) {
      rafO = window.requestAnimationFrame; cafO = window.cancelAnimationFrame;
      window.requestAnimationFrame = function (cb) {
        if (!held) return rafO.call(window, cb);
        var id = -2e9 - (++fakeN); held.push([id, cb]); return id;
      };
      window.cancelAnimationFrame = function (id) {
        if (typeof id === "number" && id <= -2e9) {
          if (held) for (var i = 0; i < held.length; i++) if (held[i][0] === id) { held.splice(i, 1); return; }
          if (fakeMap[id]) { cafO.call(window, fakeMap[id]); delete fakeMap[id]; return; }
        }
        return cafO.call(window, id);
      };
    }
    if (!held) held = [];
  }
  function release() {
    var h = held; held = null;
    if (!h) return;
    h.forEach(function (p) {
      var id = p[0], cb = p[1];
      fakeMap[id] = rafO.call(window, function (t) { delete fakeMap[id]; cb(t); });
    });
  }
  // 친구랑 연결된 판인지: 퀴즈(quiz.js)가 재는 것을 같이 씀. 게임이 직접 알려 주는 PLAZA_QUIZ_NOPAUSE도
  function coop() {
    var np = window.PLAZA_QUIZ_NOPAUSE;
    try { if (typeof np === "function" ? np() : np) return true; } catch (e) {}
    try { if (window.PLAZA_QUIZ && PLAZA_QUIZ.coop) return !!PLAZA_QUIZ.coop(); } catch (e) {}
    return false;
  }
  function fire(name, detail) { try { window.dispatchEvent(detail === undefined ? new Event(name) : new CustomEvent(name, { detail: detail })); } catch (e) {} }

  // ---------- 얼음 판 ----------
  var CSS =
    "#plazaFreeze{position:fixed;inset:0;z-index:2147483580;display:flex;align-items:center;justify-content:center;background:rgba(206,234,255,.62);" +
    "font-family:system-ui,-apple-system,'Apple SD Gothic Neo','Malgun Gothic','Noto Sans KR',sans-serif;-webkit-user-select:none;user-select:none;touch-action:none;-webkit-touch-callout:none}" +
    "#plazaFreeze .fz{background:#fff;border:5px solid #9fd4ff;border-radius:30px;padding:18px 28px 20px;width:min(460px,86vw);text-align:center;box-shadow:0 14px 40px rgba(40,90,150,.28);box-sizing:border-box}" +
    "#plazaFreeze svg{display:block;margin:0 auto 4px;width:min(150px,30vh);height:auto;animation:fzBob 2.4s ease-in-out infinite}" +
    "#plazaFreeze .fzT{font-size:clamp(28px,5.4vw,42px);font-weight:900;color:#1c7ed6;line-height:1.15;letter-spacing:-.5px}" +
    "#plazaFreeze .fzS{font-size:clamp(17px,2.6vw,21px);font-weight:800;color:#3d4d61;margin-top:6px;line-height:1.4}" +
    "#plazaFreeze .fzN{font-size:14px;font-weight:700;color:#7a8a9c;margin-top:8px}" +
    "@keyframes fzBob{50%{transform:translateY(-6px) rotate(-3deg)}}" +
    "@media (max-height:460px){#plazaFreeze .fz{padding:10px 20px 12px}#plazaFreeze svg{width:min(96px,26vh)}#plazaFreeze .fzN{display:none}}";
  // 얼음 친구: 웃는 얼음 조각 + 반짝이(코드로 그림, 파일 없음)
  var ICE =
    '<svg viewBox="0 0 160 150" aria-hidden="true">' +
    '<g fill="#d0ebff"><path d="M18 30l4 9 9 4-9 4-4 9-4-9-9-4 9-4z"/><path d="M140 18l3 7 7 3-7 3-3 7-3-7-7-3 7-3z"/><path d="M146 96l3 6 6 3-6 3-3 6-3-6-6-3 6-3z"/></g>' +
    '<rect x="32" y="26" width="96" height="100" rx="22" fill="#a5d8ff" stroke="#4dabf7" stroke-width="5"/>' +
    '<path d="M44 40q8-6 22-6" stroke="#fff" stroke-width="7" stroke-linecap="round" fill="none" opacity=".9"/>' +
    '<path d="M46 56v18" stroke="#fff" stroke-width="6" stroke-linecap="round" opacity=".7"/>' +
    '<circle cx="64" cy="76" r="7" fill="#1f3b57"/><circle cx="96" cy="76" r="7" fill="#1f3b57"/>' +
    '<circle cx="66.5" cy="73.5" r="2.4" fill="#fff"/><circle cx="98.5" cy="73.5" r="2.4" fill="#fff"/>' +
    '<ellipse cx="54" cy="90" rx="7" ry="4.5" fill="#ffc9c9"/><ellipse cx="106" cy="90" rx="7" ry="4.5" fill="#ffc9c9"/>' +
    '<path d="M70 92q10 10 20 0" stroke="#1f3b57" stroke-width="5" stroke-linecap="round" fill="none"/>' +
    '<path d="M22 118q10-8 18-2M138 118q-10-8-18-2" stroke="#4dabf7" stroke-width="6" stroke-linecap="round" fill="none"/>' +
    "</svg>";
  function build() {
    if (ov) return ov;
    if (!document.getElementById("plazaFreezeCss")) {
      var st = document.createElement("style");
      st.id = "plazaFreezeCss";
      st.textContent = CSS;
      (document.head || document.documentElement).appendChild(st);
    }
    ov = document.createElement("div");
    ov.id = "plazaFreeze";
    ov.setAttribute("role", "alertdialog");
    ov.innerHTML = '<div class="fz">' + ICE + '<div class="fzT">얼음!</div><div class="fzS">선생님 말씀을 들어요</div><div class="fzN">선생님이 얼음을 풀면 다시 움직여요</div></div>';
    return ov;
  }
  function show() {
    build();
    var add = function () { if (on && !ov.parentNode) document.body.appendChild(ov); };
    if (document.body) add(); else document.addEventListener("DOMContentLoaded", add);
  }
  function hide() { if (ov && ov.parentNode) ov.parentNode.removeChild(ov); }

  // 저절로 풀리는 때: 서버가 남은 시간(left, ms)을 알려 주면 그만큼만(2026-12-01 점검: 늦게 연 게임·다시 들어온 광장이 그때부터 새 30분을 세서
  // 늦게 온 학생은 최대 60분 얼어 있었음). 옛 서버(left 없음)는 30분
  function arm(opt) {
    clearTimeout(safeT);
    var ms = opt && +opt.left > 0 ? Math.min(+opt.left, MAX_MS) : MAX_MS;
    safeT = setTimeout(function () { set(false); }, ms + 300);
  }
  function set(v, opt) {
    v = !!v;
    if (v === on) { if (on && opt && +opt.left > 0) arm(opt); return; }
    on = v;
    clearTimeout(safeT);
    if (on) {
      since = Date.now();
      letGo(); // 누르고 있던 손가락·마우스를 놓았다고 게임에 알려요(조이스틱이 계속 밀리지 않게)
      fire("blur"); // 누르고 있던 방향키·조이스틱을 놓아요(back.js 수업 문 판과 같은 방법)
      show();
      holding = !!(opt && opt.hold) && !coop();
      if (holding) hold();
      try { if (window.BGM && BGM.duck) BGM.duck(0.15); } catch (e) {}
      arm(opt);
      fire("plaza-freeze", { on: true, hold: holding });
    } else {
      hide();
      if (holding) release();
      holding = false;
      try { if (window.BGM && BGM.duck) BGM.duck(1); } catch (e) {}
      fire("blur");
      fire("focus");
      fire("plaza-freeze", { on: false });
    }
  }
  window.PLAZA_FREEZE = { set: set, letGo: letGo, on: function () { return on; }, holding: function () { return holding; } };
  window.PLAZA_FROZEN = function () { return on; };
})();
