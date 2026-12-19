/* 승부의 방이 열리는 장면 (2026-12-10 선생님: "하·중·상을 다 깨면 '하·중·상을 모두 깨서 도전의 기회를 얻었습니다' 같은
 *  애니메이션이 뜨고, 그 월드에서 할 수 있는 으스스한 느낌. 아이들이 '여기서 딱 한 번만 도전할 수 있는 게 생기는구나' 알게")
 *  - 게임 페이지: back.js 11번이 끝까지 깬 뒤(선물 상자·마무리 이야기가 끝나고) 부름
 *  - 광장: games.js가 문 앞 「들어갈까요?」 창을 열 때, 아직 이 장면을 못 본 학생이면 부름
 *  window.PLAZA_HID_REVEAL({ w: 'castle', where: 'game' | 'door', coop, onDone }) — coop: 협동 3종(젤리와 팡·거인과 꼬마·자석 친구를 모두 깸) 모양 — 그림은 모두 CSS(그림 파일·인터넷 없이), 소리는 Web Audio로 만듦
 *  무섭지 않게: 어두운 보라 안개·떠오르는 빛 알갱이·삐걱 열리는 문·금빛 열쇠 (괴물·눈알 같은 것은 없음)
 *  시험: window.__hr = { open(), close() }
 */
(function () {
  if (window.PLAZA_HID_REVEAL) return;
  var NAMES = {
    sarang: "사랑둥이 대모험", heart: "하트 특공대", jelly: "젤리와 팡", giant: "거인과 꼬마", magnet: "자석 친구",
    pyramid_run: "피라미드 대탈출", jangteo3d: "오늘은 내가 요리사!", castle: "꿈빛 성 탐정단", starlight: "하트별 구조대", island: "하트섬 원정대", cards: "하트 카드 대결",
  };
  var FONT = "font-family:system-ui,-apple-system,'Apple SD Gothic Neo','Noto Sans KR','Malgun Gothic',sans-serif;";
  var CSS =
    "#hrOv{position:fixed;inset:0;z-index:2147483460;overflow:hidden;" + FONT + "color:#f3e8ff;user-select:none;-webkit-user-select:none;touch-action:none;" +
    "background:radial-gradient(ellipse at 50% 55%,rgba(58,28,96,.93) 0%,rgba(20,8,38,.97) 55%,#07020f 100%);opacity:0;transition:opacity .6s}" +
    "#hrOv.in{opacity:1}#hrOv.out{opacity:0;transition:opacity .5s}" +
    "#hrOv .fog{position:absolute;left:-30%;width:160%;height:45%;border-radius:50%;filter:blur(24px);opacity:.55;pointer-events:none}" +
    "#hrOv .f1{bottom:-14%;background:radial-gradient(ellipse,rgba(150,110,210,.55),rgba(150,110,210,0) 70%);animation:hrFog 9s ease-in-out infinite alternate}" +
    "#hrOv .f2{bottom:-6%;background:radial-gradient(ellipse,rgba(90,60,150,.6),rgba(90,60,150,0) 70%);animation:hrFog 12s ease-in-out infinite alternate-reverse}" +
    "#hrOv .f3{top:-22%;height:40%;background:radial-gradient(ellipse,rgba(70,40,120,.5),rgba(70,40,120,0) 70%);animation:hrFog 14s ease-in-out infinite alternate}" +
    "@keyframes hrFog{from{transform:translateX(-6%)}to{transform:translateX(6%)}}" +
    "#hrOv .vig{position:absolute;inset:0;pointer-events:none;box-shadow:inset 0 0 18vmin 6vmin #000;animation:hrFlick 3.2s steps(1) infinite}" +
    "@keyframes hrFlick{0%,100%{opacity:1}47%{opacity:.82}49%{opacity:1}73%{opacity:.88}75%{opacity:1}}" +
    "#hrOv .wisp{position:absolute;bottom:-4vmin;width:1.1vmin;height:1.1vmin;min-width:5px;min-height:5px;border-radius:50%;background:#e6d2ff;" +
    "box-shadow:0 0 1.6vmin .5vmin rgba(190,150,255,.9);opacity:0;animation:hrWisp linear infinite}" +
    "@keyframes hrWisp{0%{transform:translate(0,0);opacity:0}12%{opacity:.9}50%{transform:translate(3vmin,-50vh)}85%{opacity:.7}100%{transform:translate(-2vmin,-105vh);opacity:0}}" +
    "#hrOv .stage{position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);width:min(92vw,620px);height:min(calc(100vh - 15vmin),560px);display:flex;flex-direction:column;align-items:center;justify-content:center;gap:1.6vmin}" +
    // 게임·광장 페이지의 같은 이름 스타일(.gate 등)에 흔들리지 않게
    "#hrOv .badges,#hrOv .gate,#hrOv .tx{position:relative;left:auto;top:auto;right:auto;bottom:auto;float:none;flex:none}" +
    // 하·중·상 도장
    "#hrOv .badges{display:flex;gap:3vmin;transition:transform .7s cubic-bezier(.5,0,.3,1),opacity .7s}" +
    "#hrOv .badges.up{transform:translateY(-2vmin) scale(.62)}" +
    "#hrOv .bd{position:relative;width:min(15vmin,96px);height:min(15vmin,96px);border-radius:50%;display:flex;align-items:center;justify-content:center;" +
    "font-size:min(7.4vmin,46px);font-weight:900;color:#fff;transform:scale(0);opacity:0;box-shadow:0 0 0 .7vmin rgba(255,255,255,.18),0 0 3vmin rgba(200,160,255,.5)}" +
    "#hrOv .bd.on{animation:hrPop .55s cubic-bezier(.3,1.6,.5,1) forwards}" +
    "@keyframes hrPop{0%{transform:scale(0) rotate(-25deg);opacity:0}70%{transform:scale(1.18) rotate(6deg);opacity:1}100%{transform:scale(1);opacity:1}}" +
    "#hrOv .bd i{position:absolute;right:-1vmin;bottom:-1vmin;width:min(7vmin,44px);height:min(7vmin,44px);border-radius:50%;background:#ffd84a;color:#5a3a00;" +
    "font-style:normal;font-size:min(4.6vmin,28px);display:flex;align-items:center;justify-content:center;transform:scale(0);box-shadow:0 0 1.6vmin rgba(255,216,74,.9)}" +
    "#hrOv .bd.on i{animation:hrPop .4s .25s cubic-bezier(.3,1.6,.5,1) forwards}" +
    // 협동 3종 도장: 게임 그림 + 아래 이름
    "#hrOv .badges.l5{gap:2vmin}#hrOv .badges.l5 .bd{width:min(11vmin,72px);height:min(11vmin,72px);font-size:min(5.6vmin,34px)}" +
    "#hrOv .badges.co{gap:5vmin}#hrOv .badges.co .bd{font-size:min(7vmin,44px);margin-bottom:min(4.6vmin,28px)}" +
    "#hrOv .bd b{position:absolute;left:50%;top:100%;transform:translateX(-50%);margin-top:min(1.4vmin,9px);white-space:nowrap;font-size:min(3.3vmin,17px);font-weight:900;color:#f3e8ff;text-shadow:0 .3vmin .8vmin #000}" +
    // 문
    "#hrOv .gate{position:relative;width:min(30vmin,190px);height:min(40vmin,250px);margin-top:.5vmin;opacity:0;transform:translateY(8vmin) scale(.9);transition:opacity .9s,transform 1.1s cubic-bezier(.2,.8,.3,1)}" +
    "#hrOv .gate.on{opacity:1;transform:none}" +
    "#hrOv .beam{position:absolute;left:50%;top:46%;width:min(110vmin,700px);height:min(110vmin,700px);margin:calc(min(110vmin,700px)/-2) 0 0 calc(min(110vmin,700px)/-2);border-radius:50%;" +
    "background:repeating-conic-gradient(from 0deg,rgba(190,150,255,.22) 0 6deg,rgba(190,150,255,0) 6deg 22deg);" +
    "-webkit-mask:radial-gradient(circle,#000 8%,transparent 62%);mask:radial-gradient(circle,#000 8%,transparent 62%);opacity:0;transition:opacity 1s;animation:hrSpin 24s linear infinite}" +
    "#hrOv .gate.open .beam{opacity:1}@keyframes hrSpin{to{transform:rotate(360deg)}}" +
    "#hrOv .arch{position:absolute;inset:0;border-radius:50% 50% 6px 6px/38% 38% 6px 6px;" +
    "background:linear-gradient(180deg,#5d5470,#3a3349 60%,#2a2436);box-shadow:0 0 0 min(1.6vmin,10px) #2b2438,0 0 0 min(2.4vmin,15px) #4b4060,0 1.5vmin 4vmin rgba(0,0,0,.7)}" +
    "#hrOv .hole{position:absolute;left:12%;right:12%;top:12%;bottom:0;border-radius:50% 50% 0 0/36% 36% 0 0;overflow:hidden;" +
    "background:radial-gradient(ellipse at 50% 60%,#fff6ff 0%,#d8b6ff 18%,#8a52e0 45%,#2a1150 80%);perspective:600px}" +
    "#hrOv .lf,#hrOv .rt{position:absolute;top:0;bottom:0;width:50%;background:repeating-linear-gradient(90deg,#4a2f1f 0 18%,#3b2416 18% 20%);transition:transform 1.4s cubic-bezier(.6,0,.3,1)}" +
    "#hrOv .lf{left:0;transform-origin:left center;box-shadow:inset -2px 0 0 #1e120a}#hrOv .rt{right:0;transform-origin:right center;box-shadow:inset 2px 0 0 #1e120a}" +
    "#hrOv .lf::after,#hrOv .rt::after{content:'';position:absolute;top:52%;width:12%;height:7%;border-radius:40%;background:#c9a94a}" +
    "#hrOv .lf::after{right:10%}#hrOv .rt::after{left:10%}" +
    "#hrOv .crack{position:absolute;left:50%;top:0;bottom:0;width:3px;margin-left:-1.5px;background:#e9d6ff;box-shadow:0 0 1.4vmin .4vmin #b88cff;opacity:0;transition:opacity .5s}" +
    "#hrOv .gate.glow .crack{opacity:1}" +
    "#hrOv .gate.open .lf{transform:rotateY(78deg)}#hrOv .gate.open .rt{transform:rotateY(-78deg)}#hrOv .gate.open .crack{opacity:0}" +
    "#hrOv .key{position:absolute;left:50%;top:44%;font-size:min(11vmin,70px);transform:translate(-50%,0) scale(.2);opacity:0;filter:drop-shadow(0 0 1.6vmin #ffd84a);transition:transform 1.2s cubic-bezier(.2,1.3,.4,1),opacity .6s}" +
    "#hrOv .gate.haskey .key{transform:translate(-50%,-12vmin) scale(1);opacity:1;animation:hrBob 2.4s 1.2s ease-in-out infinite}" +
    "@keyframes hrBob{0%,100%{margin-top:0}50%{margin-top:-1.4vmin}}" +
    // 글
    "#hrOv .tx{text-align:center;line-height:1.35;padding:0 2vmin;word-break:keep-all}" +
    "#hrOv .tx p{margin:0;opacity:0;transform:translateY(1.4vmin);transition:opacity .7s,transform .7s}#hrOv .tx p.on{opacity:1;transform:none}" +
    "#hrOv .t1{font-size:min(4.4vmin,24px);font-weight:800;color:#d9c8f5}" +
    "#hrOv .t2{font-size:min(7vmin,40px);font-weight:900;color:#ffe08a;text-shadow:0 0 2vmin rgba(255,200,60,.7),0 .4vmin 0 #5a3a00;margin-top:.6vmin!important;letter-spacing:-.02em}" +
    "#hrOv .t3{font-size:min(4.2vmin,22px);font-weight:800;color:#fff;margin-top:1.2vmin!important}" +
    "#hrOv .t3 b{color:#ffe08a}" +
    "#hrOv .t4{display:inline-block;margin-top:1vmin!important;padding:.6vmin 2.2vmin;border-radius:999px;background:rgba(255,80,110,.18);border:2px solid rgba(255,120,140,.75);" +
    "font-size:min(3.8vmin,19px);font-weight:900;color:#ffc2cc}" +
    "#hrOv .tap{position:absolute;left:0;right:0;bottom:calc(3vmin + env(safe-area-inset-bottom,0px));text-align:center;font-size:min(3.8vmin,18px);font-weight:800;color:#cdb8f0;opacity:0;transition:opacity .6s}" +
    "#hrOv .tap.on{opacity:1;animation:hrBlink 1.4s ease-in-out infinite}@keyframes hrBlink{50%{opacity:.35}}" +
    "#hrOv .fl{position:absolute;inset:0;background:radial-gradient(circle at 50% 46%,rgba(235,215,255,.9),rgba(235,215,255,0) 55%);opacity:0;pointer-events:none}" +
    "#hrOv .fl.on{animation:hrFlash 1s ease-out}@keyframes hrFlash{0%{opacity:0}20%{opacity:1}100%{opacity:0}}" +
    "#hrOv .stage.co{gap:1vmin}#hrOv .stage.co .gate{width:min(26vmin,170px);height:min(34vmin,216px)}" +
    "@media (max-height:640px){#hrOv .gate{width:min(27vmin,170px);height:min(36vmin,224px)}#hrOv .stage.co .gate{width:min(23vmin,150px);height:min(30vmin,190px)}}" +
    "@media (max-height:460px){#hrOv .stage{gap:.8vmin}#hrOv .gate{width:min(24vmin,150px);height:min(31vmin,190px)}#hrOv .bd{width:12vmin;height:12vmin;font-size:6vmin}}" +
    "body:has(#hrOv) #pdStrip{display:none!important}";

  // ---- 소리(파일 없이): 낮게 웅웅·도장 띵·삐걱·쿵 ----
  var AC = null;
  function ac() {
    if (window.BGM && BGM.isOn && !BGM.isOn()) return null;   // 광장에서 소리를 끈 학생
    if (!AC) { try { AC = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { AC = null; } }
    if (AC && AC.state === "suspended") { try { AC.resume(); } catch (e) {} }
    return AC;
  }
  function tone(f, t0, dur, vol, type, f2) {
    var a = ac(); if (!a) return;
    var o = a.createOscillator(), g = a.createGain(), t = a.currentTime + t0;
    o.type = type || "sine"; o.frequency.setValueAtTime(f, t);
    if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + dur);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(a.destination); o.start(t); o.stop(t + dur + 0.05);
  }
  var drone = null;
  function droneOn() {
    var a = ac(); if (!a) return;
    try {
      var g = a.createGain(), lp = a.createBiquadFilter(), os = [];
      lp.type = "lowpass"; lp.frequency.value = 420;
      g.gain.setValueAtTime(0.0001, a.currentTime); g.gain.exponentialRampToValueAtTime(0.07, a.currentTime + 1.2);
      [55, 82.4, 58.3].forEach(function (f, i) { var o = a.createOscillator(); o.type = i === 1 ? "sine" : "triangle"; o.frequency.value = f; o.connect(lp); o.start(); os.push(o); });
      lp.connect(g); g.connect(a.destination);
      drone = { g: g, os: os };
    } catch (e) {}
  }
  function droneOff() {
    var a = AC, d = drone; drone = null; if (!a || !d) return;
    try { d.g.gain.cancelScheduledValues(a.currentTime); d.g.gain.setValueAtTime(d.g.gain.value || 0.07, a.currentTime); d.g.gain.exponentialRampToValueAtTime(0.0001, a.currentTime + 0.8); d.os.forEach(function (o) { o.stop(a.currentTime + 0.9); }); } catch (e) {}
  }
  function creak() {   // 문이 삐걱
    var a = ac(); if (!a) return;
    try {
      var n = a.sampleRate * 1.3, b = a.createBuffer(1, n, a.sampleRate), d = b.getChannelData(0);
      for (var i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (0.5 + 0.5 * Math.sin(i / a.sampleRate * 2 * Math.PI * (18 + 10 * i / n)));
      var s = a.createBufferSource(), bp = a.createBiquadFilter(), g = a.createGain(), t = a.currentTime;
      s.buffer = b; bp.type = "bandpass"; bp.frequency.setValueAtTime(380, t); bp.frequency.linearRampToValueAtTime(240, t + 1.3); bp.Q.value = 9;
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.32, t + 0.15); g.gain.exponentialRampToValueAtTime(0.0001, t + 1.3);
      s.connect(bp); bp.connect(g); g.connect(a.destination); s.start(t);
    } catch (e) {}
  }

  var ov = null, timers = [], done = null, ready = false;
  function later(ms, fn) { timers.push(setTimeout(fn, ms)); }
  function close() {
    if (!ov) return;
    timers.forEach(clearTimeout); timers = [];
    droneOff();
    try { window.BGM && BGM.duck && BGM.duck(1); } catch (e) {}
    var o = ov; ov = null; ready = false;
    removeEventListener("keydown", onKey, true);
    o.classList.add("out");
    setTimeout(function () { o.remove(); }, 520);
    var f = done; done = null;
    try { f && f(); } catch (e) {}
  }
  function onKey(e) {
    if (!ov) return;
    e.stopPropagation();
    if (ready && (e.code === "Space" || e.code === "Enter" || e.code === "Escape")) { e.preventDefault(); close(); }
  }
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }

  window.PLAZA_HID_REVEAL = function (opt) {
    opt = opt || {};
    if (ov || !document.body) return false;
    if (!document.getElementById("hrCss")) { var st = document.createElement("style"); st.id = "hrCss"; st.textContent = CSS; (document.head || document.documentElement).appendChild(st); }
    var nm = opt.name || NAMES[opt.w] || "이 월드";
    // 협동 3종(opt.coop, 2026-12-10): 하·중·상 도장 대신 세 게임 도장, 글도 '협동 게임 3개를 모두 깨서'. 금고는 세 문에 하나씩
    var coop = !!opt.coop, lv5 = opt.w === "cards";   // 하트 카드 대결(2026-12-20): 하·중·상 대신 1~5단계
    var where = coop
      ? (opt.where === "door" ? "협동 게임 문에서 「🗝️ 승부의 방」을 눌러요" : "광장의 <b>협동 게임 문</b>에서 도전할 수 있어요")
      : opt.where === "door"
      ? "이 문에서 「🗝️ 승부의 방」을 눌러 도전할 수 있어요"
      : "광장의 <b>「" + esc(nm) + "」</b> 문에서 도전할 수 있어요";
    var badges = coop
      ? '<div class="badges co"><div class="bd" style="background:#e8a400">🍯<i>✔</i><b>젤리와 팡</b></div><div class="bd" style="background:#7b5ce0">👣<i>✔</i><b>거인과 꼬마</b></div><div class="bd" style="background:#1c7ed6">🧲<i>✔</i><b>자석 친구</b></div></div>'
      : lv5 ? '<div class="badges l5">' + ["#2f9e44", "#1c7ed6", "#9c36b5", "#e8590c", "#c92a2a"].map(function (c, k) { return '<div class="bd" style="background:' + c + '">' + (k + 1) + '<i>✔</i></div>'; }).join("") + "</div>"
      : '<div class="badges"><div class="bd" style="background:#2f9e44">하<i>✔</i></div><div class="bd" style="background:#1c7ed6">중<i>✔</i></div><div class="bd" style="background:#9c36b5">상<i>✔</i></div></div>';
    done = opt.onDone || null;
    ov = document.createElement("div"); ov.id = "hrOv";
    var wisps = "";
    for (var i = 0; i < 16; i++) wisps += '<i class="wisp" style="left:' + (4 + Math.random() * 92).toFixed(1) + "%;animation-duration:" + (6 + Math.random() * 6).toFixed(1) + "s;animation-delay:" + (Math.random() * 6).toFixed(1) + 's"></i>';
    ov.innerHTML = '<div class="fog f3"></div><div class="fog f1"></div><div class="fog f2"></div>' + wisps + '<div class="vig"></div><div class="fl"></div>' +
      '<div class="stage' + (coop ? ' co' : '') + '">' +
      badges +
      '<div class="gate"><div class="beam"></div><div class="arch"></div><div class="hole"><div class="lf"></div><div class="rt"></div><div class="crack"></div></div><div class="key">🗝️</div></div>' +
      '<div class="tx"><p class="t1">' + (coop ? "협동 게임 3개를 모두 깨서" : lv5 ? "1~5단계를 모두 깨서" : "하·중·상을 모두 깨서") + '</p><p class="t2">승부의 방 기회를 얻었습니다!</p>' +
      '<p class="t3">' + where + '</p><p><span class="t4">' + (coop ? "문마다 도전권 2개를 받아요" : "도전권 2개를 받아요") + '</span></p></div>' +
      "</div><div class=\"tap\">화면을 누르면 계속</div>";
    // 누르기: 장면이 다 나온 뒤에만 닫힘, 뒤의 게임·광장으로 새지 않게
    ["pointerdown", "pointerup", "pointermove", "touchstart", "touchend", "touchmove", "mousedown", "mouseup", "click", "wheel", "contextmenu"].forEach(function (k) {
      ov.addEventListener(k, function (e) { e.stopPropagation(); if (k === "pointerup" && ready) close(); }, { passive: true });
    });
    document.body.appendChild(ov);
    addEventListener("keydown", onKey, true);
    try { window.BGM && BGM.duck && BGM.duck(0.25); } catch (e) {}
    var q = function (s) { return ov && ov.querySelector(s); };
    requestAnimationFrame(function () { ov && ov.classList.add("in"); });
    droneOn();
    var bds = ov.querySelectorAll(".bd");
    var gap = bds.length > 3 ? 280 : 420;   // 1~5단계(카드 대결)는 다섯 개를 조금 빨리
    [].forEach.call(bds, function (e, k) { later(500 + k * gap, function () { if (!ov) return; e.classList.add("on"); tone([523, 587, 659, 784, 880][k] || 880, 0, 0.5, 0.18, "triangle"); tone([1046, 1175, 1318, 1568, 1760][k] || 1760, 0.25, 0.35, 0.08); }); });
    later(1950, function () { var b = q(".badges"); b && b.classList.add("up"); var g = q(".gate"); g && g.classList.add("on"); tone(98, 0, 1.6, 0.22, "sine", 70); });
    later(2900, function () { var g = q(".gate"); g && g.classList.add("glow"); tone(880, 0, 0.9, 0.05, "sine", 1760); });
    later(3400, function () { var g = q(".gate"); if (!g) return; g.classList.add("open"); creak(); var f = q(".fl"); f && f.classList.add("on"); });
    later(4200, function () { var g = q(".gate"); g && g.classList.add("haskey"); tone(784, 0, 1.2, 0.12, "sine"); tone(1175, 0.18, 1.2, 0.09, "sine"); tone(1568, 0.36, 1.4, 0.07, "sine"); });
    later(4500, function () { var p = q(".t1"); p && p.classList.add("on"); });
    later(5100, function () { var p = q(".t2"); p && p.classList.add("on"); tone(392, 0, 1.4, 0.14, "triangle"); tone(587, 0, 1.4, 0.08, "triangle"); });
    later(5900, function () { var p = q(".t3"); p && p.classList.add("on"); });
    later(6500, function () { var p = ov && ov.querySelectorAll(".tx p")[3]; p && p.classList.add("on"); tone(196, 0, 1.2, 0.12, "sine", 150); });
    later(7300, function () { ready = true; var t = q(".tap"); t && t.classList.add("on"); });
    later(25000, close);   // 아무도 안 누르면 저절로
    return true;
  };
  window.PLAZA_HID_NAMES = NAMES;
  window.__hr = { open: function () { return !!ov; }, ready: function () { return ready; }, close: close };
})();
