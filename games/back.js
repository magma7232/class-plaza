/* 미니게임 공통 도우미 (back.js)
 *
 * 1) 수업 문 확인: 광장 서버가 있는 곳(Cloudflare)에서는 선생님이 수업 문을 열었을 때만 게임을 할 수 있어요.
 *    광장에서 받은 입장권(ticket)으로 '지켜보기 연결'을 하나 열어 두고, 문이 닫히면 바로 게임을 가려요.
 *    서버가 없는 곳(미리보기, 파일로 열기)에서는 확인하지 않아요.
 * 2) 선생님이 "모두 광장으로"를 누르면 10초를 센 뒤 광장으로 돌아가요(게임 화면 위에 숫자가 떠요).
 * 3) 게임을 깨면(게임이 'minigame-clear' 신호를 보내면) 반 별을 하나 보태요.
 *    친구랑 같이 한 방은 방장 기기만 별을 보내요(detail.guest가 true인 친구 기기는 알림만).
 * 4) '광장으로' 버튼: 광장 포탈로 들어왔을 때만 보여요. 잘못 누르지 않게 두 번 눌러야 돌아가요.
 *    위치는 <script src="back.js" data-pos="top-center"> 처럼 바꿀 수 있어요.
 *    (top-left, top-center, top-right, bottom-left, bottom-center, bottom-right, left-middle, right-middle, none=단추 없음)
 */
/* 0) 학년(2026-11-25 선생님: "1~6학년별로 그 학년 문제·그 학년 수준 게임"): 모든 게임이 window.PLAZA_GRADE()로 읽는다(1~6).
 *  순서: 주소 ?grade=N(이 기기에 plaza.grade로 기억) → 기억한 plaza.grade → 예전 퀴즈 기억 plaza.quizGrade → 기본 4.
 *  광장(games.js)이 게임으로 갈 때 grade=N을 넘긴다. 게임은 (window.PLAZA_GRADE ? PLAZA_GRADE() : 4)처럼 쓴다. */
(function () {
  if (window.PLAZA_GRADE) return;
  window.PLAZA_GRADE = function () {
    var g = 0;
    try { g = parseInt(new URLSearchParams(location.search).get("grade"), 10); } catch (e) {}
    if (g >= 1 && g <= 6) { try { if (localStorage.getItem("plaza.grade") !== String(g)) localStorage.setItem("plaza.grade", String(g)); } catch (e) {} return g; }   /* 같으면 안 씀(매 장면 불러도 낡은 패드 부담 없게) */
    try { g = parseInt(localStorage.getItem("plaza.grade"), 10); } catch (e) { g = 0; }
    if (g >= 1 && g <= 6) return g;
    try { g = parseInt(JSON.parse(localStorage.getItem("plaza.quizGrade") || "0"), 10); } catch (e) { g = 0; }
    return g >= 1 && g <= 6 ? g : 4;
  };
})();
/* 0-2) 선생님 기기(2026-11-26): 주소에 teacher=1(광장이 선생님 기기에서만 붙여 줌: 광장 주소 ?teacher 또는 서버 반에 선생님으로 들어옴).
 *  window.PLAZA_TEACHER() → true/false. 학생 주소에는 teacher=1이 없어서 언제나 false. 점검 단추·바로 가기 창은 10번 */
(function () {
  if (window.PLAZA_TEACHER) return;
  var t = false;
  try { t = new URLSearchParams(location.search).get("teacher") === "1"; } catch (e) {}
  window.PLAZA_TEACHER = function () { return t; };
  window.PLAZA_TEACHER_USED = false; // 이 판에서 바로 가기를 썼나(10번)
})();

(function () {
  "use strict";
  var me = document.currentScript;
  var q = new URLSearchParams(location.search);
  // 반 코드: 보통은 room. 새 게임 4개는 room이 자기 방 번호라서 광장이 classroom으로 넘긴다(games.js)
  var ROOM = q.get("classroom") || q.get("room");
  var FONT = "font-family:system-ui,-apple-system,'Apple SD Gothic Neo','Malgun Gothic',sans-serif;";

  function plazaHome() {
    // 광장은 back.js가 든 games 폴더의 한 칸 위(깃허브 페이지처럼 사이트가 하위 폴더에 있어도 맞게: .../class-plaza/)
    var u;
    try {
      u = new URL("../", me && me.src ? me.src : location.href);
    } catch (e) {
      u = new URL("/", location.href);
    }
    if (ROOM) u.searchParams.set("room", ROOM);
    return u.toString();
  }
  // 광장으로 돌아갈 주소(같은 사이트만)
  function backTarget() {
    var b = q.get("back");
    if (b) {
      try {
        var bu = new URL(b, location.href);
        if (bu.origin === location.origin) return bu;
      } catch (e) {}
    }
    var h = new URL(plazaHome());
    h.searchParams.set("back", "1");
    return h;
  }
  function onBody(fn) {
    if (document.body) fn();
    else document.addEventListener("DOMContentLoaded", fn);
  }

  // ---------- 1) 수업 문 ----------
  var blocked = null;
  function block() {
    if (blocked) return;
    blocked = document.createElement("div");
    blocked.style.cssText = "position:fixed;inset:0;z-index:2147483600;display:flex;align-items:center;justify-content:center;background:rgba(30,45,70,.88);" + FONT;
    blocked.innerHTML =
      '<div style="background:#fff;border-radius:24px;padding:26px 24px;width:420px;max-width:88vw;text-align:center;box-shadow:0 12px 40px rgba(0,0,0,.3);color:#2b3a4f">' +
      '<div style="font-size:44px">🔒</div><div style="font-size:24px;font-weight:900;margin:6px 0">지금은 수업 시간이 아니에요</div>' +
      '<div style="font-size:16px;color:#5a6b80;font-weight:700;line-height:1.5">선생님이 수업 문을 열면<br>광장에서 들어올 수 있어요.</div>' +
      '<button type="button" style="margin-top:16px;border:0;border-radius:999px;padding:12px 22px;font-size:17px;font-weight:900;background:#2f8cff;color:#fff;' + FONT + '">🏠 광장으로</button></div>';
    blocked.querySelector("button").onclick = function () {
      location.href = plazaHome();
    };
    ["pointerdown", "touchstart", "mousedown", "keydown"].forEach(function (t) {
      blocked.addEventListener(t, function (e) {
        e.stopPropagation();
      }, true);
    });
    onBody(function () {
      document.body.appendChild(blocked);
    });
    try {
      window.dispatchEvent(new Event("blur"));
    } catch (e) {}
  }

  // 학생 명단(2026-12-06): 게임 중에 선생님이 내 이름을 지우거나(del) 고치거나(ren, to) 집을 바꾸면(swap) 알리고 광장으로
  //  del: 이 기기의 내 이름을 지우고 광장 처음 화면(이름 다시 적기) · ren: 새 이름으로 광장에 바로 · swap: 광장에 바로(바뀐 집)
  function removed(m) {
    dead = true;
    freeze(false);
    var why = m.why === "ren" && m.to ? "ren" : m.why === "swap" ? "swap" : "del";
    var me0 = q.get("name") || "";
    try { window.dispatchEvent(new CustomEvent("plaza-removed", { detail: { why: why, to: m.to } })); } catch (e) {} // 게임이 마지막으로 저장하고 멈추게(비밀 텃밭 persist.js) — 아래에서 그 저장을 새 이름으로 옮김
    try {
      var cur = localStorage.getItem("uriban-name") || "";
      if (why === "del" && (!me0 || cur === me0)) localStorage.removeItem("uriban-name");
      if (why === "ren") localStorage.setItem("uriban-name", String(m.to).slice(0, 10));
      // 그림자 금고 기록·받을 코인도 새 이름으로(지웠으면 버림) — 광장 net.js forgetName과 같게(2026-12-06 검토)
      if (me0 && why !== "swap") {
        var w0 = String(ROOM || "") + "|" + me0, w1 = why === "ren" ? String(ROOM || "") + "|" + String(m.to).slice(0, 10) : "";
        var hd = JSON.parse(localStorage.getItem("plaza.hidden") || "null");
        if (hd && typeof hd === "object" && hd[w0]) { if (w1 && !hd[w1]) hd[w1] = hd[w0]; delete hd[w0]; localStorage.setItem("plaza.hidden", JSON.stringify(hd)); }
        var hp = JSON.parse(localStorage.getItem("plaza.hidPend") || "null");
        if (Array.isArray(hp) && hp.some(function (x) { return x && x.who === w0; })) {
          hp = w1 ? hp.map(function (x) { if (x && x.who === w0) x.who = w1; return x; }) : hp.filter(function (x) { return x && x.who !== w0; });
          localStorage.setItem("plaza.hidPend", JSON.stringify(hp));
        }
        // 특별 능력(2026-12-08, powers.js): 서버 기록을 적어 둔 것·본 능력 알림도(net.js forgetName과 같게)
        var pu = JSON.parse(localStorage.getItem("plaza.pow.u") || "null");
        if (pu && pu.who === w0) { if (w1) { pu.who = w1; localStorage.setItem("plaza.pow.u", JSON.stringify(pu)); } else localStorage.removeItem("plaza.pow.u"); }
        var fp = JSON.parse(localStorage.getItem("plaza.farmPet") || "null"); // 비밀 텃밭 감자·고구마 펫(2026-12-24)
        if (fp && typeof fp === "object" && fp[w0]) { if (w1) fp[w1] = 1; delete fp[w0]; localStorage.setItem("plaza.farmPet", JSON.stringify(fp)); }
        var ps = JSON.parse(localStorage.getItem("plaza.pow.seen") || "null");
        if (ps && typeof ps === "object" && ps[w0]) { if (w1 && !ps[w1]) ps[w1] = ps[w0]; delete ps[w0]; localStorage.setItem("plaza.pow.seen", JSON.stringify(ps)); }
        // 비밀 텃밭 이어 하기 저장(2026-12-22, 텃밭/src/persist.js): 이름을 고치면 새 이름으로, 지우면 지움(같은 이름의 새 학생에게 남지 않게)
        var fk = "farm.save@" + me0, fv = localStorage.getItem(fk);
        if (fv != null) { if (why === "ren" && localStorage.getItem("farm.save@" + String(m.to).slice(0, 10)) == null) localStorage.setItem("farm.save@" + String(m.to).slice(0, 10), fv); localStorage.removeItem(fk); }
        var fc = localStorage.getItem("farm.clear1@" + me0);
        if (fc != null) { if (why === "ren") localStorage.setItem("farm.clear1@" + String(m.to).slice(0, 10), fc); localStorage.removeItem("farm.clear1@" + me0); }
        localStorage.removeItem("farm.wipe@" + me0);
      }
    } catch (e) {}
    if (blocked) return;
    blocked = document.createElement("div");
    blocked.style.cssText = "position:fixed;inset:0;z-index:2147483600;display:flex;align-items:center;justify-content:center;background:rgba(30,45,70,.88);" + FONT;
    var T = { del: ["\ud83d\udccb", "선생님이 명단을 정리했어요", "이 이름은 우리 반 명단에서 지워졌어요.<br>광장에서 내 이름을 다시 적고 들어와요."], ren: ["\u270f\ufe0f", "선생님이 이름을 고쳐 주셨어요", "집과 기록은 그대로예요.<br>새 이름으로 광장에 다시 들어가요."], swap: ["\ud83c\udfe0", "선생님이 집을 바꿔 주셨어요", "광장에 다시 들어가면 새 집이에요."] }[why];
    blocked.innerHTML =
      '<div style="background:#fff;border-radius:24px;padding:26px 24px;width:420px;max-width:88vw;text-align:center;box-shadow:0 12px 40px rgba(0,0,0,.3);color:#2b3a4f">' +
      '<div style="font-size:44px">' + T[0] + '</div><div style="font-size:24px;font-weight:900;margin:6px 0">' + T[1] + '</div>' +
      '<div style="font-size:16px;color:#5a6b80;font-weight:700;line-height:1.5">' + T[2] + '</div>' +
      '<button type="button" style="margin-top:16px;border:0;border-radius:999px;padding:12px 22px;font-size:17px;font-weight:900;background:#2f8cff;color:#fff;' + FONT + '">🏠 광장으로</button></div>';
    blocked.querySelector("button").onclick = function () {
      var u = why === "del" ? new URL(plazaHome()) : backTarget();
      if (why !== "del") { u.searchParams.set("back", "1"); u.searchParams.delete("name"); }
      location.href = u.toString();
    };
    ["pointerdown", "touchstart", "mousedown", "keydown"].forEach(function (t) {
      blocked.addEventListener(t, function (e) { e.stopPropagation(); }, true);
    });
    onBody(function () { document.body.appendChild(blocked); });
    try { window.dispatchEvent(new Event("blur")); } catch (e) {}
  }

  // 지켜보기 연결: 수업 문 닫힘, 모두 광장으로, 게임 깬 소식
  var ws = null,
    wsOk = false,
    dead = false,
    tries = 0,
    pingT = null,
    clears = [];
  function wsUrl() {
    return (location.protocol === "https:" ? "wss:" : "ws:") + "//" + location.host + "/ws?room=" + encodeURIComponent(ROOM);
  }
  function connect() {
    if (dead) return;
    try {
      ws = new WebSocket(wsUrl());
    } catch (e) {
      return retry();
    }
    var opened = false;
    ws.onopen = function () {
      opened = true;
      ws.send(JSON.stringify({ t: "watch", name: q.get("name") || (function () { try { return localStorage.getItem("uriban-name") || ""; } catch (e) { return ""; } })() || "친구", ticket: q.get("ticket"), teacher: q.get("teacher") === "1", w: WKEY, pd: paidIn() })); // w·pd: 어느 게임인지·코인을 내고 들어왔는지(감염 술래잡기 돌려주기, 2026-12-23) · teacher: 선생님이 해 본 게임은 월드 깬 수에 안 셈
      clearInterval(pingT);
      pingT = setInterval(function () {
        try {
          ws.send("ping");
        } catch (e) {}
      }, 30000);
    };
    ws.onmessage = function (ev) {
      if (ev.data === "pong") return;
      var m;
      try {
        m = JSON.parse(ev.data);
      } catch (e) {
        return;
      }
      if (m.t === "wok") {
        wsOk = true;
        tries = 0;
        if (m.recall) startRecall(m.recall);
        if ("frz" in m) freeze(!!m.frz, m.frzLeft); // 얼음인 동안 새로 연 게임·다시 붙은 게임도 얼어요(옛 서버는 칸 없음). frzLeft: 저절로 풀리기까지 남은 ms(2026-12-01)
        if (m.gr && typeof m.gr === "object") for (var gk in m.gr) greset(gk, m.gr[gk]); // 선생님이 이 학생의 게임 진행을 처음부터로(2026-12-02, 요리사 장)
        if ("pwo" in m) pwoSet(m.pwo); // 선생님이 펫·꼬리를 열어 줌(2026-12-10) → 이 게임의 선물 상자도 알게
        flushClears();
      } else if (m.t === "freeze") {
        freeze(!!m.on, m.left);
      } else if (m.t === "closed") {
        dead = true;
        freeze(false); // 수업 문이 닫히면 얼음도 풀어요(얼음 판이 「수업 시간이 아니에요」를 덮지 않게, 2026-12-01)
        block();
      } else if (m.t === "recall") { if (m.why === "tag") tagBack(m); startRecall(m.sec | 0, !!m.cd, m.why === "tag" ? m : null); }
      else if (m.t === "greset") greset(m.g, m.n);
      else if (m.t === "pwopen" && m.v != null && !("ok" in m)) pwoSet(m.v);
      else if (m.t === "removed") removed(m); // 학생 명단(2026-12-06): 선생님이 내 이름을 지움·고침·집을 바꿈
      else if (m.t === "hid") { try { window.dispatchEvent(new CustomEvent("plaza-hid", { detail: m })); } catch (e) {} } // 그림자 금고(히든 방, games/hidden.html) 서버 답
      else if (m.t === "farm") { try { window.dispatchEvent(new CustomEvent("plaza-farm", { detail: m })); } catch (e) {} } // 비밀 텃밭 이어 하기 사본(games/farm.html, 2026-12-22) 서버 답
    };
    // 선생님이 열어 준 펫·꼬리: powers.js teacherOpen()이 읽는 기기 기억 plaza.pwo {반|이름: 1}
    function pwoSet(v) {
      try {
        var q = new URLSearchParams(location.search), room = q.get("classroom") || q.get("room") || "", nm = q.get("name") || "";
        if (!room || !nm) return;
        var k = room + "|" + nm, o = JSON.parse(localStorage.getItem("plaza.pwo") || "null");
        if (!o || typeof o !== "object") o = {};
        if (v) o[k] = 1; else delete o[k];
        localStorage.setItem("plaza.pwo", JSON.stringify(o));
        window.PLAZA_POWERS && PLAZA_POWERS.fire && PLAZA_POWERS.fire();
      } catch (e) {}
    }
    function greset(g, n) { try { window.dispatchEvent(new CustomEvent("plaza-greset", { detail: { g: String(g), n: n | 0 } })); } catch (e) {} }
    ws.onclose = function (ev) {
      clearInterval(pingT);
      wsOk = false;
      if (ev.code === 4001) {
        dead = true;
        freeze(false);
        block();
        return;
      }
      if (!opened && tries === 2) checkTicket(); // 연결이 잘 안 되면 입장권만 한 번 확인해요
      retry();
    };
  }
  // 게임 쪽에서 이 지켜보기 연결로 편지 보내기(그림자 금고 games/hidden.html이 씀, 2026-12-06). 연결이 없으면 false
  window.PLAZA_WATCH = {
    send: function (o) { if (!ws || !wsOk || ws.readyState !== 1) return false; try { ws.send(JSON.stringify(o)); return true; } catch (e) { return false; } },
    get ok() { return !!(ws && wsOk && ws.readyState === 1); },
    get room() { return ROOM || ""; },
  };
  function retry() {
    if (dead) return;
    tries++;
    setTimeout(connect, Math.min(15000, 1000 * Math.pow(2, Math.min(tries, 4))));
  }
  function checkTicket() {
    fetch("/api/ticket?room=" + encodeURIComponent(ROOM) + "&t=" + encodeURIComponent(q.get("ticket") || ""), { cache: "no-store" })
      .then(function (r) {
        return r.json();
      })
      .then(function (j) {
        if (!j || !j.ok) {
          dead = true;
          block();
        }
      })
      .catch(function () {});
  }
  function flushClears() {
    while (wsOk && clears.length) {
      try {
        var c = clears.shift();
        // w·fin: 월드 잠금(2026-11-25) — 어느 월드(게임 파일 이름)를 끝까지 깼는지. 친구 기기는 반 별 없이 깬 기록만(wclr)
        ws.send(JSON.stringify(c.guest ? { t: "wclr", w: c.w } : { t: "clear", game: c.game, team: c.team, w: c.w, fin: c.fin }));
      } catch (e) {
        break;
      }
    }
  }
  // 얼음(2026-11-30 선생님: "얼음이면 학생 패드는 광장·집·게임 어디에 있든 선생님이 풀 때까지 아무것도 못 하게"):
  // 서버가 이 지켜보기 연결로 {t:'freeze', on}을 보내면 ../freeze.js(광장과 같이 씀)가 화면을 덮고 누르기를 막고 게임을 멈춰요(친구 판은 입력만 막음).
  // 선생님 기기(teacher=1)는 얼지 않아요. 받는 편지만 늘어서(보내는 편지는 그대로) 무료 사용량은 그대로예요
  var frzOn = false, frzLoading = false;
  function loadFreeze(cb) {
    if (window.PLAZA_FREEZE) return cb && cb();
    if (frzLoading) { if (cb) setTimeout(function () { loadFreeze(cb); }, 300); return; }
    frzLoading = true;
    var sc = document.createElement("script");
    try { sc.src = new URL("../freeze.js?v=2", me && me.src ? me.src : location.href).href; } catch (e) { sc.src = "../freeze.js?v=2"; }
    sc.onload = function () { cb && cb(); };
    sc.onerror = function () { frzLoading = false; };
    (document.head || document.documentElement).appendChild(sc);
  }
  var frzLeft = 0;
  function freeze(on, left) {
    if (window.PLAZA_TEACHER && PLAZA_TEACHER()) return;
    frzOn = on;
    frzLeft = on && left > 0 ? left : 0;
    if (!on && !window.PLAZA_FREEZE) return;
    loadFreeze(function () { PLAZA_FREEZE.set(frzOn, { hold: true, left: frzLeft }); });
  }
  var helloTries = 0;
  function hello() {
    fetch("/api/hello", { cache: "no-store" })
      .then(function (r) {
        return r.ok
          ? r.json().catch(function () {
              return null;
            })
          : null;
      })
      .then(function (j) {
        if (!j || j.app !== "uriban-plaza") return; // 광장 서버가 없는 곳
        if (!ROOM || !q.get("ticket")) return block();
        connect();
        if (!(window.PLAZA_TEACHER && PLAZA_TEACHER())) loadFreeze(); // 얼음 판을 미리(작은 파일 하나)
      })
      .catch(function () {
        // 인터넷이 잠깐 끊겼으면 조금 뒤에 다시 물어봐요
        if (++helloTries < 6) setTimeout(hello, 2000 * helloTries);
      });
  }
  hello();

  // ---------- 감염 술래잡기로 부름(2026-12-23): 돌려받은 것에 이 기기 기록을 맞춤(광장 coin.js tagBack·hidVoid와 같게) ----------
  function lsj(k) { try { return JSON.parse(localStorage.getItem(k) || "null"); } catch (e) { return null; } }
  function whoKey() { return String(ROOM || "") + "|" + (q.get("name") || ""); }
  // 이 게임에 코인을 내고 들어왔나(광장 coin.js pay()가 plaza.coinEnt에 적음)
  function paidIn() { var E = lsj("plaza.coinEnt"); return E && E.wid === WKEY && E.who === whoKey() ? 1 : 0; }
  function tagBack(m) {
    try {
      if (unpay() && !m.ref) m.ref = "coin"; // 코인 내기 편지가 서버에 닿기 전에 불려 옴: 낸 적 없는 것으로(코인이 나중에 빠지지 않게)
      if (m.ref === "coin") { localStorage.removeItem("plaza.coinPass"); localStorage.removeItem("plaza.coinEnt"); }
      if (Array.isArray(m.void) && tagVoid(m.void) && m.ref === "ticket") m.ref = null; // 이미 성공한 도전뿐이면 '돌려받았어요'라고 하지 않음(성공 편지를 다시 보냄)
    } catch (e) {}
    try { window.dispatchEvent(new CustomEvent("plaza-tagcall", { detail: m })); } catch (e) {} // 승부의 방(hidden.html)은 바로 멈춤
  }
  // 광장 코인 대기함(plaza.coinQ)에 이 게임의 코인 내기가 아직 남아 있으면(서버 답을 못 받음) 뺌
  function unpay() {
    var b = lsj("plaza.coinQ"), k = whoKey();
    if (!b || !Array.isArray(b.ops) || !paidIn()) return false;
    var L = b.ops.filter(function (o) { return !(o && o.k === "pay" && o.w === WKEY && o.who === k); });
    if (L.length === b.ops.length) return false;
    b.ops = L;
    localStorage.setItem("plaza.coinQ", JSON.stringify(b));
    return true;
  }
  // 물린 도전 [[월드, 문제, 몇 번째]]: 앞 도전까지 한 것으로(첫 도전이면 기록 없음). 탈락(r 2)으로 끝난 것도 서버가 모르고 물렸으니 같이 되돌림.
  // 이미 성공한 도전(r 1)은 그대로(성공 편지를 다시 보내면 서버가 살림). 물린 것이 모두 성공한 도전이면 true
  function tagVoid(L) {
    var a = lsj("plaza.hidden"), k = whoKey(), ch = false, won = 0;
    if (!a || typeof a !== "object" || !a[k]) return false;
    L.forEach(function (x) {
      var r = x && a[k][x[0]], ti = r ? (r.ti | 0) || 1 : 0;
      if (r && r.r === 1 && String(r.p) === String(x[1]) && ti === ((x[2] | 0) || 1)) won++;
      if (!r || r.r === 1 || String(r.p) !== String(x[1]) || ti !== ((x[2] | 0) || 1)) return;
      ch = true;
      if (ti <= 1) { delete a[k][x[0]]; return; }
      var u = Array.isArray(r.u) ? r.u.slice() : [], p = u.pop() || "";
      a[k][x[0]] = { s: r.s, dl: Date.now(), p: p, r: 2, m: 3, e: Date.now(), ti: ti - 1, u: u };
    });
    if (ch) localStorage.setItem("plaza.hidden", JSON.stringify(a));
    return won > 0 && won === L.length;
  }

  // ---------- 2) 모두 광장으로 ----------
  var rc = null,
    rcT = null,
    rcTag = "",
    rcEnd = 0; // 술래잡기 부름을 세고 있으면 끝나는 때(다시 붙을 때마다 5초를 처음부터 세지 않게)
  function startRecall(sec, cd, tag) { // tag: 감염 술래잡기(2026-12-23) — 돌려받은 것도 한 줄로 · cd: 「🏠 광장으로 모두 돌아오기」(2026-12-17) — "N초 후에 광장으로 돌아갑니다"
    clearInterval(rcT);
    if (!sec) {
      rcEnd = 0;
      if (rc) rc.style.display = "none";
      return;
    }
    if (!rc) {
      rc = document.createElement("div");
      rc.style.cssText = "position:fixed;left:50%;top:calc(12px + env(safe-area-inset-top,0px));transform:translateX(-50%);z-index:2147483610;pointer-events:none;text-align:center;" + FONT;
      rc.innerHTML =
        '<div style="display:inline-block;background:rgba(255,255,255,.96);border-radius:999px;padding:8px 18px;font-size:18px;font-weight:900;color:#d6336c;box-shadow:0 6px 18px rgba(30,60,100,.28)">📣 선생님이 불러요! 곧 광장으로 가요</div>' +
        '<div data-n style="font-size:84px;font-weight:900;color:#fff;line-height:1.05;text-shadow:0 4px 0 #d6336c,0 8px 26px rgba(120,20,60,.45)">10</div>';
      onBody(function () {
        document.body.appendChild(rc);
      });
    }
    rc.style.display = "";
    if (tag && tag.ref) rcTag = tag.ref === "ticket" ? "하던 도전은 없던 것으로 하고, 도전권 1개를 돌려받았어요" : "낸 코인 1개를 돌려받았어요";
    var rf = rc.querySelector("[data-ref]");
    if (rf) rf.remove();
    if (tag && rcTag) {
      rf = document.createElement("div");
      rf.setAttribute("data-ref", "");
      rf.style.cssText = "margin:6px auto 0;width:max-content;max-width:90vw;box-sizing:border-box;background:rgba(43,138,62,.95);color:#fff;border-radius:999px;padding:6px 16px;font-size:16px;font-weight:900";
      rf.textContent = rcTag;
      rc.insertBefore(rf, rc.querySelector("[data-n]"));
    }
    var end = Date.now() + sec * 1000;
    if (tag && rcEnd > Date.now()) end = Math.min(end, rcEnd);
    rcEnd = tag ? end : 0;
    var tick = function () {
      var left = Math.ceil((end - Date.now()) / 1000);
      if (left <= 0) {
        clearInterval(rcT);
        try {
          window.dispatchEvent(new CustomEvent("plaza-recall"));
        } catch (e) {}
        var u = backTarget();
        u.searchParams.set("gather", "1");
        location.href = u.toString();
        return;
      }
      rc.querySelector("[data-n]").textContent = left;
      rc.firstChild.textContent = tag ? "감염 술래잡기를 시작해요! " + left + "초 뒤에 광장으로 가요" : cd ? "🏠 " + left + "초 후에 광장으로 돌아갑니다" : "📣 선생님이 불러요! 곧 광장으로 가요";
    };
    tick();
    rcT = setInterval(tick, 200);
  }

  // ---------- 3) 게임을 깨면 반 별 하나 ----------
  // 월드 이름 = 게임 파일 이름(games/castle.html → castle, games/sarang/index.html → sarang). 7번·광장 games.js의 wid와 같음
  var WKEY = (function () { var a = location.pathname.split("/").filter(Boolean), k = (a[a.length - 1] || "").replace(/\.html?$/i, ""); return !k || k === "index" ? a[a.length - 2] || "" : k; })();
  // 친구랑 같이 한 방은 한 팀이라서 별도 하나예요: 방장 기기만 보내고, 친구 기기(guest)는 알림만 보여 줘요.
  var toastEl = null;
  window.addEventListener("minigame-clear", function (e) {
    var d = (e && e.detail) || {};
    var team = Math.max(1, Math.min(4, d.team | 0 || 1));
    if (!ROOM || !q.get("ticket")) return;
    var fin = window.PLAZA_IS_FINAL ? !!window.PLAZA_IS_FINAL(d) : true; // 끝까지 깼나(7번)
    if (window.PLAZA_TEACHER && window.PLAZA_TEACHER()) return; // 선생님 기기가 깬 것은 반 별·월드 깬 수에 안 셈(2026-11-26, 서버를 다시 올리지 않아도 되게 여기서 막음)
    if (!d.guest) {
      clears.push({ game: String(d.game || "game"), team: team, w: WKEY, fin: fin });
      flushClears();
    } else if (fin) {
      clears.push({ guest: 1, w: WKEY });
      flushClears();
    }
    if (!toastEl) {
      toastEl = document.createElement("div");
      toastEl.style.cssText = "position:fixed;left:50%;bottom:calc(18px + env(safe-area-inset-bottom,0px));transform:translateX(-50%);z-index:2147483400;pointer-events:none;background:rgba(255,255,255,.96);border-radius:999px;padding:10px 20px;font-size:17px;font-weight:900;color:#e8590c;box-shadow:0 6px 18px rgba(30,60,100,.28);transition:opacity .4s;" + FONT;
      onBody(function () {
        document.body.appendChild(toastEl);
      });
    }
    toastEl.textContent = team > 1 ? "⭐ 우리 팀이 반 별 +1! 광장이 조금씩 바뀌어요" : "⭐ 반 별 +1! 광장이 조금씩 바뀌어요";
    toastEl.style.opacity = "1";
    clearTimeout(toastEl._t);
    toastEl._t = setTimeout(function () {
      toastEl.style.opacity = "0";
    }, 3200);
  });

  // ---------- 4) '광장으로' 버튼 ----------
  // 2026-12-22 선생님: "선생님 전용 창이 게임 속에 있는데 이게 계속 화면을 가려"
  //  → 선생님 기기는 🏠·⛶·👩‍🏫 세 단추 대신 화면 가장자리에 붙은 작은 탭(#plazaTeach) 하나. 누르면 바로 가기 창(10번)이 열리고
  //    그 창 맨 위에 「🏠 광장으로」「⛶ 전체 화면」. 창은 바깥을 누르거나 바로 가기를 고르면 닫힘. 저절로 열리지 않음.
  //  → 학생 기기의 '🏠 광장으로'는 처음 8초만 글자, 그다음은 작은 🏠 동그라미(누르면 '한 번 더 누르면 광장으로'로 펼쳐짐)
  var teach = !!(window.PLAZA_TEACHER && window.PLAZA_TEACHER());
  var fromPlaza = q.get("from") === "plaza" && !!q.get("back");
  var pos = (me && me.getAttribute("data-pos")) || "top-center";
  if (!teach) {
    if (!fromPlaza) return;
    if (pos === "none") return; // 게임에 자기 '광장으로' 단추가 있으면(새 게임 4개: ?back= 주소로 만든 단추) 두 개가 되지 않게
  }
  // 선생님 탭: 게임에 자기 '광장으로'가 있거나(data-pos none) 광장에서 오지 않았으면 탭에 🏠 줄이 없음
  var hasBack = fromPlaza && pos !== "none";
  if (pos === "none") pos = "left-middle";
  var back = hasBack ? backTarget().toString() : "";
  var P = {
    "top-left": "top:calc(8px + env(safe-area-inset-top,0px));left:calc(8px + env(safe-area-inset-left,0px));",
    "top-center": "top:calc(8px + env(safe-area-inset-top,0px));left:50%;transform:translateX(-50%);",
    "top-right": "top:calc(8px + env(safe-area-inset-top,0px));right:calc(8px + env(safe-area-inset-right,0px));",
    "bottom-left": "bottom:calc(8px + env(safe-area-inset-bottom,0px));left:calc(8px + env(safe-area-inset-left,0px));",
    "bottom-center": "bottom:calc(8px + env(safe-area-inset-bottom,0px));left:50%;transform:translateX(-50%);",
    "bottom-right": "bottom:calc(8px + env(safe-area-inset-bottom,0px));right:calc(8px + env(safe-area-inset-right,0px));",
    "left-middle": "top:38%;left:calc(8px + env(safe-area-inset-left,0px));",
    "right-middle": "top:38%;right:calc(8px + env(safe-area-inset-right,0px));",
  };
  // 선생님 탭 자리: 그 게임의 '광장으로' 자리와 같은 쪽 가장자리에 딱 붙임
  var TP = {
    "top-left": "top:calc(8px + env(safe-area-inset-top,0px));left:0;",
    "top-center": "top:0;left:50%;transform:translateX(-50%);",
    "top-right": "top:calc(8px + env(safe-area-inset-top,0px));right:0;",
    "bottom-left": "bottom:calc(8px + env(safe-area-inset-bottom,0px));left:0;",
    "bottom-center": "bottom:0;left:50%;transform:translateX(-50%);",
    "bottom-right": "bottom:calc(8px + env(safe-area-inset-bottom,0px));right:0;",
    "left-middle": "top:38%;left:0;",
    "right-middle": "top:38%;right:0;",
  };
  var TAB = /center/.test(pos) ? (/^bottom/.test(pos) ? "edgeB" : "edgeT") : /right/.test(pos) ? "sideR" : "sideL";
  var css = document.createElement("style");
  css.textContent =
    "#plazaBack{position:fixed;" + (P[pos] || P["top-center"]) +
    "z-index:2147483000;font:800 15px/1 system-ui,-apple-system,'Apple SD Gothic Neo','Malgun Gothic',sans-serif;" +
    "padding:9px 14px;border-radius:999px;border:2px solid rgba(255,255,255,.9);background:rgba(47,140,255,.92);color:#fff;" +
    "box-shadow:0 3px 10px rgba(0,0,0,.25);cursor:pointer;touch-action:manipulation;-webkit-tap-highlight-color:transparent;white-space:nowrap}" +
    "#plazaBack.ask{background:rgba(214,51,108,.95)}" +
    "#plazaBack.mini{width:38px;height:38px;padding:0;font-size:19px;display:flex;align-items:center;justify-content:center}" +
    // 선생님 탭: 화면 가장자리에 붙은 작은 손잡이(살짝 비침, 누르기 쉬운 크기만)
    "#plazaTeach.ptab{position:fixed;" + (TP[pos] || TP["left-middle"]) + "z-index:2147483000;opacity:.8;padding:0;display:flex;align-items:center;justify-content:center;font-size:17px;line-height:1;" +
    "border:2px solid rgba(255,255,255,.9);background:rgba(112,72,232,.94);color:#fff;box-shadow:0 2px 6px rgba(0,0,0,.25);cursor:pointer;touch-action:manipulation;-webkit-tap-highlight-color:transparent}" +
    "#plazaTeach.ptab.sideL{width:30px;height:44px;border-radius:0 14px 14px 0;border-left:0}" +
    "#plazaTeach.ptab.sideR{width:30px;height:44px;border-radius:14px 0 0 14px;border-right:0}" +
    "#plazaTeach.ptab.edgeT{width:46px;height:30px;border-radius:0 0 14px 14px;border-top:0}" +
    "#plazaTeach.ptab.edgeB{width:46px;height:30px;border-radius:14px 14px 0 0;border-bottom:0}" +
    "#plazaTeach.ptab.on{opacity:1}" +
    // 선생님 🏠 탭(2026-12-22 선생님: "광장으로 어떻게 나오지? 패드에서는 터치로 나가는 기능이 꼭"): 👩‍🏫 탭 바로 옆에 같은 모양, 누르면 「한 번 더 누르면 광장으로」
    "#plazaTHome{position:fixed;z-index:2147483000;padding:0;display:flex;align-items:center;justify-content:center;font:800 17px/1 system-ui,-apple-system,'Apple SD Gothic Neo','Malgun Gothic',sans-serif;opacity:.85;" +
    "border:2px solid rgba(255,255,255,.9);background:rgba(47,140,255,.94);color:#fff;box-shadow:0 2px 6px rgba(0,0,0,.25);cursor:pointer;touch-action:manipulation;-webkit-tap-highlight-color:transparent;white-space:nowrap}" +
    "#plazaTHome.sideL,#plazaTHome.sideR{min-width:30px;height:44px}#plazaTHome.sideL{border-radius:0 14px 14px 0;border-left:0}#plazaTHome.sideR{border-radius:14px 0 0 14px;border-right:0}" +
    "#plazaTHome.edgeT,#plazaTHome.edgeB{width:46px;height:30px}#plazaTHome.edgeT{border-radius:0 0 14px 14px;border-top:0}#plazaTHome.edgeB{border-radius:14px 14px 0 0;border-bottom:0}" +
    "#plazaTHome.ask{opacity:1;width:auto;padding:0 12px;background:rgba(214,51,108,.96);font-size:15px}" +
    "#plazaFS{position:fixed;z-index:2147483000;width:38px;height:38px;padding:0;display:flex;align-items:center;justify-content:center;border-radius:50%;" +
    "border:2px solid rgba(255,255,255,.9);background:rgba(47,140,255,.92);color:#fff;box-shadow:0 3px 10px rgba(0,0,0,.25);cursor:pointer;touch-action:manipulation;-webkit-tap-highlight-color:transparent}";
  document.head.appendChild(css);
  var b = document.createElement("button");
  b.type = "button";
  var mini = false;
  if (teach) {
    // 선생님 탭(10번이 이 단추를 바로 가기 창 손잡이로 씀). 🏠·⛶는 창 맨 위 줄로 들어감
    b.id = "plazaTeach";
    b.className = "ptab " + TAB;
    b.textContent = "👩‍🏫";
    b.setAttribute("aria-label", "선생님 점검");
    window.__plazaTab = { el: b, back: hasBack ? function () { location.href = back; } : null };
    if (hasBack) {
      var th = document.createElement("button");
      th.type = "button"; th.id = "plazaTHome"; th.className = TAB; th.textContent = "🏠"; th.setAttribute("aria-label", "광장으로");
      var thArm = 0, thT = null;
      var thPlace = function () {   // 👩‍🏫 탭 바로 아래(가로 가장자리 탭이면 바로 옆)
        var r = b.getBoundingClientRect(); if (!r.width) return;
        th.style.top = th.style.left = th.style.right = th.style.bottom = "";
        if (TAB === "sideL") { th.style.left = "0px"; th.style.top = Math.round(r.bottom + 8) + "px"; }
        else if (TAB === "sideR") { th.style.right = "0px"; th.style.top = Math.round(r.bottom + 8) + "px"; }
        else { th.style.left = Math.round(r.right + 8) + "px"; if (TAB === "edgeT") th.style.top = "0px"; else th.style.bottom = "0px"; }
      };
      var thOff = function () { thArm = 0; th.classList.remove("ask"); th.textContent = "🏠"; };
      th.addEventListener("click", function (e) {
        e.preventDefault(); e.stopPropagation();
        if (!thArm) { thArm = 1; th.classList.add("ask"); th.textContent = "한 번 더 누르면 광장으로"; clearTimeout(thT); thT = setTimeout(thOff, 3000); return; }
        location.href = back;
      });
      ["pointerdown", "touchstart", "mousedown"].forEach(function (t) { th.addEventListener(t, function (e) { e.stopPropagation(); }, { passive: true }); });
      onBody(function () { document.body.appendChild(th); setTimeout(thPlace, 0); });
      setInterval(thPlace, 1000); window.addEventListener("resize", function () { setTimeout(thPlace, 120); });
    }
  } else {
    b.id = "plazaBack";
    b.textContent = "🏠 광장으로";
    b.setAttribute("aria-label", "광장으로");
    // 처음 8초만 글자, 그다음은 작은 🏠 동그라미(게임 화면을 덜 가리게). 누르면 '한 번 더 누르면 광장으로'로 펼쳐짐
    setTimeout(function () {
      if (armed) { mini = true; return; }   // 펼쳐진 동안은 그대로, 접힐 때(disarm) 작아짐
      mini = true; b.classList.add("mini"); b.textContent = "🏠"; placeFs(); setTimeout(dodge, 30);
    }, 8000);
  }
  // 전체 화면 켜기·끄기 단추(2026-11-26, fullscreen.js): '광장으로' 단추 바로 옆에 붙어서 함께 비켜 앉음
  var fsSide = /right/.test(pos) ? "left" : "right", fs = null;
  var FS_IN = '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/></svg>';
  var FS_OUT = '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5"/></svg>';
  function fsIcon() { if (fs) { var on = window.PLAZA_FS && window.PLAZA_FS.on(); fs.innerHTML = on ? FS_OUT : FS_IN; fs.setAttribute("aria-label", on ? "전체 화면 끄기" : "전체 화면"); } }
  function makeFs() {
    if (teach || fs || !window.PLAZA_FS || !window.PLAZA_FS.supported) return;   // 선생님은 ⛶가 탭 창 안에
    fs = document.createElement("button");
    fs.id = "plazaFS"; fs.type = "button"; fs.className = "plazaFsBtn";
    fs.addEventListener("click", function (e) { e.preventDefault(); e.stopPropagation(); window.PLAZA_FS.toggle(); });
    ["pointerdown", "touchstart", "mousedown"].forEach(function (t) { fs.addEventListener(t, function (e) { e.stopPropagation(); }, { passive: true }); });
    window.PLAZA_FS.sub(function () { fsIcon(); setTimeout(dodge, 150); });
    fsIcon();
    onBody(function () { document.body.appendChild(fs); dodge(); });
  }
  // 옆에 붙는 작은 동그라미 단추들(⛶ 전체 화면, 👩‍🏫 선생님 점검 10번): '광장으로' 옆에 차례로 붙고 함께 비켜 앉음
  var side = [];
  function sideOn() { var n = 0; if (fs && fs.isConnected) n++; side.forEach(function (x) { if (x.isConnected) n++; }); return n; }
  function isSide(el) { if (fs && (el === fs || fs.contains(el))) return true; for (var i = 0; i < side.length; i++) if (el === side[i] || side[i].contains(el)) return true; return false; }
  function placeFs() {
    var r = b.getBoundingClientRect(), k = 0;
    [fs].concat(side).forEach(function (x) {
      if (!x || !x.isConnected) return;
      x.style.top = Math.round(r.top + (r.height - 38) / 2) + "px";
      x.style.left = Math.round(fsSide === "right" ? r.right + 6 + 44 * k : r.left - 6 - 38 - 44 * k) + "px";
      k++;
    });
  }
  window.__plazaDock = function (btn) {   // (예전 방식) 다른 작은 단추를 '광장으로' 옆에 붙임
    side.push(btn);
    onBody(function () { document.body.appendChild(btn); placeFs(); dodge(); });
  };
  window.addEventListener("plaza-fs-ready", makeFs);
  var armed = 0,
    timer = null;
  function disarm() {
    armed = 0;
    b.classList.remove("ask");
    b.classList.toggle("mini", mini);
    b.textContent = mini ? "🏠" : "🏠 광장으로";
    [fs].concat(side).forEach(function (x) { if (x) x.style.visibility = ""; });
    placeFs();
  }
  b.addEventListener("click", function (e) {
    e.preventDefault();
    e.stopPropagation();
    if (teach) {   // 선생님 탭: 바로 가기 창 열고 닫기(10번)
      var M = window.PLAZA_TEACHER_MENU;
      if (M) (M.isOpen && M.isOpen()) ? M.close() : M();
      return;
    }
    if (!armed) {
      armed = 1;
      b.classList.remove("mini");
      b.classList.add("ask");
      b.textContent = "한 번 더 누르면 광장으로";
      [fs].concat(side).forEach(function (x) { if (x) x.style.visibility = "hidden"; });   // 길어진 단추가 ⛶ 자리를 덮음 → 그동안 ⛶는 숨김(검토: 두 번째 누름이 ⛶에 맞을 뻔)
      clearTimeout(timer);
      timer = setTimeout(disarm, 3000);
      return;
    }
    location.href = back;
  });
  // 게임이 화면 터치를 가로채지 않게 막아요
  ["pointerdown", "touchstart", "mousedown"].forEach(function (t) {
    b.addEventListener(t, function (e) {
      e.stopPropagation();
    }, { passive: true });
  });
  // 게임의 다른 단추를 가리면 그 단추들 바로 아래(아래쪽 자리면 바로 위)로 비켜 앉아요(2026-11-24: 꿈빛 성 세로 화면에서 💡힌트·🔊를 가렸음).
  // 화면을 돌리거나 게임 화면이 바뀌어 단추가 생기고 없어질 때도 다시 봐요(가벼운 확인만 1초마다)
  // 같은 날 검토에서 고침: 아이가 진짜로 누를 수 있는 단추만 피함(숨김·투명·다른 판에 가려진 것은 빼요), 화면 밖으로는 안 나감,
  // '한 번 더 누르면 광장으로'로 글이 길어진 동안은 움직이지 않음(두 번째 누를 때 단추가 도망가지 않게)
  var up = /^bottom/.test(pos);
  function tappable(el, q) {
    for (var e = el; e && e.nodeType === 1; e = e.parentElement) {
      var cs = getComputedStyle(e);
      if (cs.visibility === "hidden" || +cs.opacity < 0.05) return false;
    }
    if (!document.elementsFromPoint) return true;
    var x = Math.min(Math.max(q.left + q.width / 2, 0), innerWidth - 1), y = Math.min(Math.max(q.top + q.height / 2, 0), innerHeight - 1);
    var list = document.elementsFromPoint(x, y);
    for (var i = 0; i < list.length; i++) {
      if (list[i] === b || b.contains(list[i]) || isSide(list[i])) continue;   // '광장으로' 단추 자신은 건너뛰고 그 밑에서 가장 위에 있는 것
      return list[i] === el || el.contains(list[i]);
    }
    return false;
  }
  function dodge() {
    placeFs();
    if (!b || !b.isConnected || armed) return;
    var r0 = b.getBoundingClientRect();
    var fw = 44 * sideOn();   // ⛶·👩‍🏫 단추 자리까지 함께 비킴
    // 퀴즈 카드처럼 이 단추보다 위에 덮인 판이 있으면 그동안은 자리를 그대로 둬요(덮인 동안 게임 단추가 '안 보임'으로 재져서 단추 위로 돌아오던 것)
    if (document.elementFromPoint) {
      var top = document.elementFromPoint(Math.min(Math.max(r0.left + r0.width / 2, 0), innerWidth - 1), Math.min(Math.max(r0.top + r0.height / 2, 0), innerHeight - 1));
      if (top && top !== b && !b.contains(top) && !isSide(top)) return;
    }
    var cur = parseFloat(up ? b.style.marginBottom : b.style.marginTop) || 0, base = { l: r0.left - (fsSide === "left" ? fw : 0), r: r0.right + (fsSide === "right" ? fw : 0), t: r0.top + (up ? cur : -cur), b: r0.bottom + (up ? cur : -cur) };
    var els = document.querySelectorAll("button,a,[role=button],input,select"), shift = 0;
    for (var tries = 0; tries < 6; tries++) {
      var t = base.t + (up ? -shift : shift), bt = base.b + (up ? -shift : shift), hit = null;
      for (var i = 0; i < els.length; i++) {
        var el = els[i];
        if (el === b || isSide(el) || !el.getClientRects().length) continue;
        var q = el.getBoundingClientRect();
        if (q.width < 4 || q.height < 4 || q.width > innerWidth * 0.6) continue;   // 화면 전체를 덮는 층은 빼요
        if (q.right > base.l + 2 && q.left < base.r - 2 && q.bottom > t + 2 && q.top < bt - 2 && tappable(el, q)) { hit = q; break; }
      }
      if (!hit) break;
      shift = up ? base.b - hit.top + 6 : hit.bottom - base.t + 6;
    }
    // 화면 밖으로는 안 나가요(자리가 모자라면 갈 수 있는 데까지만)
    shift = Math.max(0, Math.min(shift, up ? base.t - 4 : innerHeight - 4 - base.b));
    if (Math.abs(shift - cur) > 1) {
      if (up) b.style.marginBottom = shift ? shift + "px" : "";
      else b.style.marginTop = shift ? shift + "px" : "";
      placeFs();
      try {
        window.dispatchEvent(new Event("plaza-back-moved"));   // 게임이 알림 글 같은 것을 함께 옮길 수 있게(꿈빛 성)
      } catch (e) {}
    }
  }
  onBody(function () {
    b && document.body.appendChild(b);
    dodge();
  });
  setInterval(dodge, 1000);
  window.addEventListener("resize", function () {
    setTimeout(dodge, 120);
  });
  // 퀴즈 카드가 닫히면 바로 다시 봐요(1초를 기다리지 않게). '나중에 ✕'로 닫을 때는 plaza-quiz가 없어서 plaza-pause(paused:false)도 들어요
  window.addEventListener("plaza-quiz", function () {
    setTimeout(dodge, 60);
  });
  window.addEventListener("plaza-pause", function (e) {
    if (e && e.detail && !e.detail.paused) setTimeout(dodge, 60);
  });
})();

/* 시험판(2026-11-18): 게임 화면을 실제로 보고 있는 시간을 광장에 알려 준다 → 5분 넘게 놀고 돌아가면 선물 상자.
 * 광장의 games.js가 포털에 들어갈 때 localStorage plaza.enter = {t: 들어간 때}를 적고, 여기서 10초마다 last(마지막으로 본 때)를 적는다.
 * 앱을 바꾸거나 화면이 꺼져 있던 동안(박동이 30초 넘게 끊긴 동안)은 idle로 빼서 세지 않는다. 광장은 (last - t - idle)로 판단한다 */
(function () {
  function beat() {
    try {
      if (document.visibilityState && document.visibilityState !== "visible") return;
      var e = JSON.parse(localStorage.getItem("plaza.enter") || "null");
      if (!e || !e.t) return;
      var now = Date.now();
      if (e.last && now - e.last > 30000) e.idle = (e.idle || 0) + (now - e.last - 10000);
      e.last = now;
      localStorage.setItem("plaza.enter", JSON.stringify(e));
    } catch (er) {}
  }
  beat();
  setInterval(beat, 10000);
  document.addEventListener("visibilitychange", beat);
})();

/* 5) 선물 상자(gift.js): 게임을 깨거나 오래 열심히 하면 광장에서 쓸 옷·집 가구/소품을 받아요(2026-11-19).
 * 모든 포털 게임이 back.js를 쓰므로 여기서 한 번만 불러와요. 자세한 규칙은 gift.js 맨 위 */
(function () {
  try {
    var me = document.currentScript;
    if (window.PLAZA_GIFT || !me || !me.src) return;
    var s = document.createElement("script");
    s.src = new URL("gift.js", me.src).href;
    (document.head || document.documentElement).appendChild(s);
  } catch (e) {}
})();

/* 6) 퀴즈(quiz/quiz.js): 게임을 2~3분 열심히 하면 구석에 작은 "❓ 퀴즈" 말풍선이 떠요. 누르면 학년 문제 하나(게임은 잠깐 멈춤),
 * 맞히면 반짝·정답!(맞힌 문제 2개마다 선물 상자), 틀리면 힌트. 하루 6문제까지. 안 눌러도 돼요(2026-11-24).
 * 모든 포털 게임이 back.js를 쓰므로 여기서 한 번만 불러와요. 자세한 규칙·끄는 법은 quiz.js 맨 위, 문제는 quiz/bank.js */
(function () {
  try {
    var me = document.currentScript;
    if (window.PLAZA_QUIZ || !me || !me.src) return;
    // 꼭 푸는 문제(PLAZA_QUIZ.ask, 2026-11-25): quiz.js가 오기 전에 게임이 부르면 줄을 세워 두고, quiz.js가 와서 차례로 냄.
    // quiz.js를 못 받으면(파일 없음·끊김) 통과로 돌려줘서 게임이 막히지 않게
    var q = [], pass = function () { return { correct: true, first: false, tries: 0, skipped: true }; };
    window.PLAZA_QUIZ = { __stub: true, __q: q, ask: function (o) { return new Promise(function (r) { q.push([o, r]); }); } };
    var s = document.createElement("script");
    s.src = new URL("../quiz/quiz.js", me.src).href;
    s.onerror = function () { if (window.PLAZA_QUIZ && window.PLAZA_QUIZ.__stub) { window.PLAZA_QUIZ = { off: true, ask: function () { return Promise.resolve(pass()); } }; } q.splice(0).forEach(function (x) { x[1](pass()); }); };
    (document.head || document.documentElement).appendChild(s);
  } catch (e) {}
})();

/* 6-1) 공통 효과음(sfx.js, 2026-12-22): 쿵·지지직·쨍그랑… 게임이 다 뜬 뒤 천천히 받아요(약 0.6MB, 한 번 받으면 모든 게임이 같이 씀).
 * 게임은 'psfx-ready' 신호를 받으면 PSFX.use로 쓸 소리만 풀고, 못 받으면 원래 소리를 써요. 비밀 텃밭은 자기 소리가 파일 안에 있어서 안 받아요 */
(function () {
  try {
    var me = document.currentScript;
    if (window.PSFX || !me || !me.src || /\/farm[^\/]*\.html$/i.test(location.pathname)) return;
    var src = new URL("sfx.js", me.src).href;
    var go = function () { setTimeout(function () { if (window.PSFX) return; var s = document.createElement("script"); s.async = true; s.src = src; document.head.appendChild(s); }, 1200); };
    if (document.readyState === "complete") go(); else window.addEventListener("load", go);
  } catch (e) {}
})();

/* 7) 이야기 영상(story/story.js, 원본 이야기장면/src): 광장에서 게임에 들어오면 먼저 '하트 왕국 이야기' 3D 영상(이 게임을 왜 하는지),
 * 게임을 깨면 마무리 영상. 처음 하는 학생은 건너뛰기 없이, 한 번 깬 학생은 건너뛰기(2026-11-24 선생님).
 * 여기서는 깬 게임을 이 기기에 적어 두고(plaza.cleared), 광장에서 왔을 때만 story.js를 불러와요 */
(function () {
  try {
    var me = document.currentScript;
    var q = new URLSearchParams(location.search);
    var parts = location.pathname.split("/").filter(Boolean);
    var key = (parts[parts.length - 1] || "").replace(/\.html?$/i, "");
    if (!key || key === "index") key = parts[parts.length - 2] || "";
    // '끝까지 깼다'의 뜻(게임마다): 중간 단계를 깼다는 신호는 세지 않아요. 마무리 이야기(story.js)도 이것을 물어봐요
    var FINAL = {
      sarang: function (d) { return !d.boss || d.boss === "devil"; }, // 사랑둥이 대모험: 마지막 악마둥이
      heart: function (d) { return (d.level | 0) >= 7; },              // 하트 특공대: LEVEL 7(2026-11-25 선생님: 7단계까지 가야 다음 이야기, 최고 15)
      jangteo3d: function (d) { return !!d.final; },                  // 뚝딱 장터 3D: 모험 주방 바닷속·하늘·우주를 끝까지
      jelly: function (d) { return !!d.final; }, giant: function (d) { return !!d.final; }, magnet: function (d) { return !!d.final; }, pyramid_run: function (d) { return !!d.final; }
    };
    window.PLAZA_IS_FINAL = function (d) { d = d || {}; if (d.show || d.practice) return false; var f = FINAL[key]; return f ? !!f(d) : true; };
    var memCleared = false; // 저장소가 가득 차서 못 적었을 때도 이 판에서는 깬 것으로
    window.addEventListener("minigame-clear", function (e) {
      var d = (e && e.detail) || {};
      if (!window.PLAZA_IS_FINAL(d)) return;
      memCleared = true;
      if (window.PLAZA_TEACHER && window.PLAZA_TEACHER()) return; // 선생님 기기 점검은 깬 기록에 안 적음
      try {
        var c = JSON.parse(localStorage.getItem("plaza.cleared") || "{}");
        if (!c[key]) { c[key] = new Date().toISOString().slice(0, 10); localStorage.setItem("plaza.cleared", JSON.stringify(c)); }
      } catch (er) {}
    });
    // 게임 속 이야기(대사) 건너뛰기도 같은 규칙: 광장에서 온 학생은 그 게임을 한 번 끝까지 깬 뒤에만(선생님 기기·광장 밖에서 연 것은 언제나)
    window.PLAZA_CAN_SKIP = function () {
      try {
        if (q.get("from") !== "plaza" || q.get("teacher") === "1" || q.get("story") === "skip" || memCleared) return true;
        return !!JSON.parse(localStorage.getItem("plaza.cleared") || "{}")[key];
      } catch (er) { return true; }
    };
    if (window.PLAZA_STORY || !me || !me.src) return;
    var st = q.get("story");
    if (st === "0" || (q.get("from") !== "plaza" && st !== "1" && st !== "skip")) return;
    var s = document.createElement("script");
    s.src = new URL("../story/story.js", me.src).href;
    (document.head || document.documentElement).appendChild(s);
  } catch (e) {}
})();

/* 8) 난이도 3단계 · 난이도별 첫 클리어 선물(2026-11-26 처음 4단계 → 2026-11-30 선생님: "하·중·상 세 가지로.
 *  새 하 = 예전 하, 새 상 = 예전 최상(가장 어려운 단계는 그대로), 새 중 = 예전 중과 상의 가운데. 좋은 선물은 상을 깰 때").
 *  게임이 쓰는 약속:
 *   - window.PLAZA_DIFF_GAME = '게임이름'  (없으면 파일 이름: castle·heart·island·starlight·sarang·jelly…, 3번 WKEY와 같음)
 *   - PLAZA_DIFF(game) → 1 하 · 2 중 · 3 상(기본 1 하, 2026-11-27부터 들어올 때마다 하에서 시작 — 기기에 기억 안 함). 주소 ?diff=N이 먼저(시험용, 예전 4는 3으로)
 *   - PLAZA_SET_DIFF(game, d) · PLAZA_DIFF_NAMES {1:'하',2:'중',3:'상'} · PLAZA_DIFF_MAX = 3 · PLAZA_DIFF_CLEARED(game) → {1:'날짜',…}
 *   - PLAZA_DIFF_BUTTON(game, 부모요소, onChange) → 처음 화면 공통 단추(누를 때마다 하→중→상→하, 깬 난이도 ✔, 상은 🌟좋은 선물).
 *     돌려받은 단추에 .refresh() · .set(d). back.js는 게임 파일보다 늦게 읽히므로 게임은 DOMContentLoaded 뒤에 부르거나
 *     window.PLAZA_DIFF_ON(fn)(back.js가 오면 fn 실행)을 쓴다.
 *   - 친구 판은 방장 난이도: 게임이 시작 소식에 실어 보내고, 친구 기기는 그 값으로 놀고 깼을 때 같은 diff를 보낸다(자기 기억은 안 바꿈).
 *   - 끝까지 깼을 때 'minigame-clear' detail에 diff: 1~3. gift.js가 그 게임을 그 난이도로 '처음' 깼으면 상자 하나(상은 금빛 좋은 상자),
 *     이미 깬 난이도면 예전 규칙(하루 깬 선물)대로 — 같은 깸에 상자 두 개가 뜨지 않게 gift.js가 하나만 준다.
 *   - 깬 기록: 새 기록은 'plaza.diffClear3'. 예전 4단계 기록 'plaza.diffClear'는 읽기만 해서 하→하, 중·상→중, 최상→상으로 셈
 *     (예전 최상 좋은 선물을 받은 학생은 새 상도 깬 것 → 좋은 선물을 또 받지 않음, 예전 상만 깬 학생은 새 상(=예전 최상)을 깨면 처음 좋은 선물).
 *   - 깼을 때 화면 아래 작은 띠 '하 ✔ 중 ✔ 상 ☐'. 점검용 window.__diffReset() */
(function () {
  if (window.PLAZA_DIFF) return;
  var MAX = 3;
  var NAMES = { 1: "하", 2: "중", 3: "상" };
  var COL = { 1: "#2f9e44", 2: "#1c7ed6", 3: "#9c36b5" };
  var parts = location.pathname.split("/").filter(Boolean);
  var WK = (parts[parts.length - 1] || "").replace(/\.html?$/i, "");
  if (!WK || WK === "index") WK = parts[parts.length - 2] || "game";
  function G(g) { return String(g || window.PLAZA_DIFF_GAME || WK); }
  function ok(d) { d = d | 0; return d === 4 ? 3 : d >= 1 && d <= MAX ? d : 0; }   // 예전 주소·옛 판 소식의 4(최상)는 새 3(상)
  function jget(k, d) { try { var v = JSON.parse(localStorage.getItem(k)); return v == null ? d : v; } catch (e) { return d; } }
  var mem = {}, memClr = {};   // 저장소가 막힌 기기(사생활 모드)에서도 이 판 동안은 기억
  window.PLAZA_DIFF_NAMES = NAMES;
  window.PLAZA_DIFF_MAX = MAX;
  var OLD4 = { 1: 1, 2: 2, 3: 2, 4: 3 };   // 예전 4단계 깬 기록 → 새 3단계
  try { localStorage.removeItem("plaza.diff." + G()); } catch (e) {}   // 예전에 기억해 둔 난이도(상 등)를 지움: back.js보다 먼저 저장소를 직접 읽는 게임도 하부터
  window.PLAZA_DIFF = function (g) {
    g = G(g);
    var d = 0;
    try { d = ok(parseInt(new URLSearchParams(location.search).get("diff"), 10)); } catch (e) {}
    if (d) return d;   // 시험용 주소 값은 기억하지 않음(검토)
    if (mem[g]) return mem[g];
    return 1;   // 2026-11-27 선생님: "기본은 상이 아니라 하로, 항상 하부터" → 게임에 들어올 때마다 하에서 시작(기기에 기억하지 않음)
  };
  window.PLAZA_SET_DIFF = function (g, d) {
    g = G(g); d = ok(d) || 1; mem[g] = d;   // 이 판(페이지) 동안만 기억 — 다시 들어오면 하부터
    return d;
  };
  window.PLAZA_DIFF_CLEARED = function (g) {
    g = G(g);
    var all = jget("plaza.diffClear3", {}), c = (all && typeof all === "object" && all[g]) || {}, o = {};
    var old = jget("plaza.diffClear", {}), oc = (old && typeof old === "object" && old[g]) || {};
    for (var j = 1; j <= 4; j++) if (oc[j] && !o[OLD4[j]]) o[OLD4[j]] = oc[j];   // 예전 기록(읽기만)
    for (var k = 1; k <= MAX; k++) if (c[k] || (memClr[g] && memClr[g][k])) o[k] = c[k] || memClr[g][k];
    return o;
  };
  // 그 게임을 그 난이도로 처음 깼으면 적고 true(gift.js가 부름). 이미 깼으면 false
  window.PLAZA_DIFF_CLAIM = function (g, d) {
    g = G(g); d = ok(d); if (!d) return false;
    if (window.PLAZA_TEACHER && window.PLAZA_TEACHER()) return false; // 선생님 기기는 기록 안 함(선물 상자는 gift.js가 '점검' 표시로 보여만 줌)
    if (window.PLAZA_DIFF_CLEARED(g)[d]) return false;
    var day = new Date().toISOString().slice(0, 10);
    (memClr[g] = memClr[g] || {})[d] = day;
    try {
      var all = jget("plaza.diffClear3", {}); if (!all || typeof all !== "object") all = {};
      (all[g] = all[g] || {})[d] = day;
      localStorage.setItem("plaza.diffClear3", JSON.stringify(all));
    } catch (e) {}
    return true;
  };
  window.__diffReset = function () {
    mem = {}; memClr = {};
    try {
      localStorage.removeItem("plaza.diffClear"); localStorage.removeItem("plaza.diffClear3");
      for (var i = localStorage.length - 1; i >= 0; i--) { var k = localStorage.key(i); if (k && k.indexOf("plaza.diff.") === 0) localStorage.removeItem(k); }
    } catch (e) {}
    btns.forEach(function (b) { b.refresh(); });
  };
  // ---- 공통 단추 ----
  var CSS = ".pdBtn{all:unset;box-sizing:border-box;display:inline-flex;flex-direction:column;align-items:center;gap:3px;cursor:pointer;touch-action:manipulation;-webkit-tap-highlight-color:transparent;" +
    "min-width:150px;padding:7px 14px 8px;border-radius:16px;background:#fff;color:#2b3a4f;border:3px solid var(--pd,#e8590c);box-shadow:0 4px 0 var(--pd,#e8590c),0 6px 14px rgba(0,0,0,.18);" +
    "font-family:inherit;line-height:1.15;text-align:center;user-select:none;-webkit-user-select:none;transition:transform .08s}" +
    ".pdBtn:active{transform:translateY(3px);box-shadow:0 1px 0 var(--pd,#e8590c),0 3px 8px rgba(0,0,0,.18)}" +
    ".pdBtn .pdV{font-size:19px;font-weight:900;color:var(--pd,#e8590c);white-space:nowrap}.pdBtn .pdV small{font-size:12px;color:#7a8799;font-weight:700;margin-left:4px}" +
    ".pdBtn .pdP{display:flex;gap:4px;font-size:12px;font-weight:800;white-space:nowrap}" +
    ".pdBtn .pdP i{font-style:normal;padding:1px 6px;border-radius:999px;background:#eef1f5;color:#8a96a8}" +
    ".pdBtn .pdP i.on{background:var(--pd,#e8590c);color:#fff}.pdBtn .pdP i.ok{box-shadow:inset 0 0 0 2px #40c057}" +
    ".pdBtn .pdS{font-size:12px;font-weight:800;color:#5a6a80;white-space:nowrap}.pdBtn.d3 .pdS{color:#b8860b}" +
    ".pdBtn.d3{background:linear-gradient(180deg,#fffaf0,#fff3c4)}" +
    "#pdStrip{position:fixed;left:50%;bottom:calc(66px + env(safe-area-inset-bottom,0px));transform:translateX(-50%);z-index:2147483350;pointer-events:none;" +
    "display:flex;align-items:center;gap:6px;padding:7px 14px;border-radius:999px;background:rgba(255,255,255,.96);box-shadow:0 6px 18px rgba(30,60,100,.28);" +
    "font:900 15px/1.1 system-ui,-apple-system,'Apple SD Gothic Neo','Malgun Gothic',sans-serif;color:#2b3a4f;transition:opacity .5s;white-space:nowrap;max-width:94vw}" +
    "#pdStrip i{font-style:normal;padding:3px 8px;border-radius:999px;background:#eef1f5;color:#8a96a8}#pdStrip i.ok{background:#d3f9d8;color:#2b8a3e}#pdStrip i.now{box-shadow:inset 0 0 0 2px #e8590c}";
  function style() {
    if (document.getElementById("pdCss")) return;
    var s = document.createElement("style"); s.id = "pdCss"; s.textContent = CSS;
    (document.head || document.documentElement).appendChild(s);
  }
  var btns = [];
  window.PLAZA_DIFF_BUTTON = function (g, parent, onChange) {
    g = G(g); style();
    var b = document.createElement("button");
    b.type = "button"; b.className = "pdBtn"; b.setAttribute("data-diff-btn", g);
    b.refresh = function () {
      var d = window.PLAZA_DIFF(g), c = window.PLAZA_DIFF_CLEARED(g), p = "";
      for (var k = 1; k <= MAX; k++) p += '<i class="' + (k === d ? "on " : "") + (c[k] ? "ok" : "") + '">' + NAMES[k] + (c[k] ? "✔" : "") + "</i>";
      b.className = "pdBtn d" + d;
      b.style.setProperty("--pd", COL[d]);
      b.innerHTML = '<span class="pdV">난이도 ' + NAMES[d] + "<small>바꾸기 ▶</small></span>" +
        '<span class="pdP">' + p + "</span>" +
        '<span class="pdS">' + (c[d] ? "✔ 깼어요! 다른 난이도도 선물 있어요" : d === MAX ? "🌟 깨면 좋은 선물 상자!" : "🎁 깨면 선물 상자") + "</span>";
      b.setAttribute("aria-label", "난이도 " + NAMES[d]);
    };
    b.set = function (d) { window.PLAZA_SET_DIFF(g, d); b.refresh(); };
    b.addEventListener("click", function (e) {
      e.preventDefault(); e.stopPropagation();
      var d = window.PLAZA_SET_DIFF(g, (window.PLAZA_DIFF(g) % MAX) + 1);   // 하→중→상→하
      btns.forEach(function (x) { x.getAttribute("data-diff-btn") === g && x.refresh(); });
      try { onChange && onChange(d); } catch (er) {}
    });
    ["pointerdown", "touchstart", "mousedown"].forEach(function (k) { b.addEventListener(k, function (e) { e.stopPropagation(); }, { passive: true }); });   // 처음 화면 '누르면 시작' 같은 데에 안 새게
    b.refresh();
    btns = btns.filter(function (x) { return x.isConnected; }); btns.push(b);
    if (parent) parent.appendChild(b);
    return b;
  };
  // ---- 깼을 때 작은 띠 ----
  // 낮은 화면(1024×600·휴대폰)에서는 끝 화면 글·단추를 덮을 수 있어 가장 덜 겹치는 자리로(2026-12-22)
  var SPOTS = [["auto", "calc(66px + env(safe-area-inset-bottom,0px))"], ["auto", "calc(6px + env(safe-area-inset-bottom,0px))"], ["calc(6px + env(safe-area-inset-top,0px))", "auto"]];
  function placeStrip() {
    if (!strip || !strip.isConnected) return;
    try {
      var texts = [], w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT), n, r = document.createRange();
      while ((n = w.nextNode()) && texts.length < 400) {
        var el = n.parentElement;
        if (!n.nodeValue.trim() || !el || strip.contains(el) || /^(SCRIPT|STYLE|NOSCRIPT|TEMPLATE)$/.test(el.tagName)) continue;
        r.selectNodeContents(n); var q = r.getBoundingClientRect();
        if (q.width < 2 || q.height < 2 || q.bottom < 0 || q.top > innerHeight || q.right < 0 || q.left > innerWidth) continue;
        if (el.checkVisibility && !el.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true })) continue;
        texts.push(q);
      }
      [].forEach.call(document.querySelectorAll("button,img,[role=button]"), function (el) {   // 단추·그림도 안 덮게
        if (strip.contains(el) || (el.checkVisibility && !el.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true }))) return;
        var q = el.getBoundingClientRect(); if (q.width > 4 && q.height > 4 && q.width < innerWidth * 0.6) texts.push(q);
      });
      var best = null, bs = 1e9;
      for (var i = 0; i < SPOTS.length; i++) {
        strip.style.top = SPOTS[i][0]; strip.style.bottom = SPOTS[i][1];
        var b = strip.getBoundingClientRect(), a = 0;
        texts.forEach(function (t) { var x = Math.min(b.right, t.right) - Math.max(b.left, t.left), y = Math.min(b.bottom, t.bottom) - Math.max(b.top, t.top); if (x > 0 && y > 0) a += x * y; });
        if (a < bs - 1) { bs = a; best = SPOTS[i]; }
        if (a < 1) break;
      }
      strip.style.top = best[0]; strip.style.bottom = best[1];
    } catch (e) {}
  }
  var strip = null, stripT = 0;
  function showStrip(g, now) {
    if (!document.body) return;
    style();
    if (!strip) { strip = document.createElement("div"); strip.id = "pdStrip"; document.body.appendChild(strip); }
    var c = window.PLAZA_DIFF_CLEARED(g), h = "🏅";
    for (var k = 1; k <= MAX; k++) h += '<i class="' + (c[k] ? "ok" : "") + (k === now ? " now" : "") + '">' + NAMES[k] + " " + (c[k] ? "✔" : "☐") + "</i>";
    strip.innerHTML = h;
    strip.style.opacity = "1";
    [0, 500, 1500, 3000].forEach(function (ms) { setTimeout(placeStrip, ms); });   // 끝 화면 글이 늦게 떠도 비켜 앉게
    clearTimeout(stripT);
    stripT = setTimeout(function () { strip.style.opacity = "0"; }, 7000);
  }
  window.PLAZA_DIFF_STRIP = showStrip;
  window.addEventListener("minigame-clear", function (e) {
    var d = (e && e.detail) || {};
    if (!ok(d.diff)) return;
    if (window.PLAZA_IS_FINAL && !window.PLAZA_IS_FINAL(d)) return;
    var g = G(d.diffGame);
    setTimeout(function () { showStrip(g, ok(d.diff)); btns.forEach(function (b) { b.refresh(); }); }, 60);   // gift.js가 먼저 적게
  });
  // 게임이 back.js보다 먼저 읽혀도 단추를 붙일 수 있게
  var wait = window.__plazaDiffWait || [];
  window.PLAZA_DIFF_ON = function (fn) { try { fn(); } catch (e) { console.error(e); } };
  wait.forEach(function (fn) { window.PLAZA_DIFF_ON(fn); });
  try { window.dispatchEvent(new Event("plaza-diff-ready")); } catch (e) {}
})();

/* 9) 전체 화면(2026-11-26, ../fullscreen.js): 손가락으로 처음 누를 때 전체 화면(갤럭시탭 크롬의 위 주소창·아래 단추 줄 없애기).
 * 다 받으면 'plaza-fs-ready' → 4)의 '광장으로' 단추 옆에 ⛶ 켜기·끄기 단추 */
(function () {
  try {
    var me = document.currentScript;
    if (!me || !me.src) return;
    var go = function () { try { window.dispatchEvent(new Event("plaza-fs-ready")); } catch (e) {} };
    if (window.PLAZA_FS) { setTimeout(go, 0); return; }
    var s = document.createElement("script");
    s.src = new URL("../fullscreen.js", me.src).href;
    s.onload = go;
    (document.head || document.documentElement).appendChild(s);
  } catch (e) {}
})();

/* 10) 선생님 점검 도구(2026-11-26 선생님: "마지막 장소·마지막 레벨·깼을 때 화면을 확인하려면 30분씩 걸린다. 선생님 모드로 들어가면
 *  모든 게 해제돼 있고 바로 원하는 판·마지막 단계·끝 화면으로").
 *  - 선생님 기기(PLAZA_TEACHER(), 0-2번)에만 작은 「👩‍🏫」 단추: '🏠 광장으로'·⛶ 옆(4번 비켜 앉기 규칙 그대로).
 *    광장으로 단추가 없는 게임(새 게임 4개·파일로 연 것)은 왼쪽 가운데. 누르면 '바로 가기' 창.
 *  - 게임이 주는 약속: window.PLAZA_TEACHER_JUMPS = function () { return [{ label: '3층부터', fn: function () {…}, group: '층', icon: '🏰' }, …]; }
 *    (배열도 됨, 창을 열 때마다 다시 물음 → 지금 화면에 맞는 목록을 줄 수 있음). back.js는 게임 파일보다 늦게 읽혀도 상관없음(창을 열 때 읽음).
 *    fn이 Promise를 돌려줘도 됨. 오류가 나면 창 아래에 빨간 글. 다른 파일이 덧붙일 때는 window.PLAZA_TEACHER_EXTRA(함수 배열, 이야기 극장의 '화 고르기').
 *  - 바로 가기를 누르면 window.PLAZA_TEACHER_USED = true, 'plaza-teacher-jump' 신호({label}).
 *  - 선생님 기기에서 깬 것은 반 별·월드 깬 수(3번)·깬 기록(7번)·난이도 첫 클리어 기록(8번)에 안 들어감. 선물 상자는 '점검' 표시로 보여 주기만(gift.js).
 *  - 게임은 PLAZA_TEACHER()일 때 잠긴 장·단계를 모두 열어 둔다(학생 기기는 그대로).
 *  - 시험: window.PLAZA_TEACHER_MENU() 창 열기, .close() */
(function () {
  if (!window.PLAZA_TEACHER || !window.PLAZA_TEACHER() || window.PLAZA_TEACHER_MENU) return;
  var FONT = "font-family:system-ui,-apple-system,'Apple SD Gothic Neo','Malgun Gothic',sans-serif;";
  var css = document.createElement("style");
  css.textContent =
    "#plazaTeach{position:fixed;z-index:2147483000;width:38px;height:38px;padding:0;display:flex;align-items:center;justify-content:center;border-radius:50%;font-size:20px;line-height:1;" +
    "border:2px solid rgba(255,255,255,.9);background:rgba(112,72,232,.94);color:#fff;box-shadow:0 3px 10px rgba(0,0,0,.25);cursor:pointer;touch-action:manipulation;-webkit-tap-highlight-color:transparent}" +
    "#plazaTeach.solo{left:calc(8px + env(safe-area-inset-left,0px));top:38%}" +
    "#ptOv{position:fixed;inset:0;z-index:2147483550;background:rgba(25,30,55,.55);display:flex;align-items:flex-start;justify-content:center;overflow:auto;padding:16px 10px;box-sizing:border-box;" + FONT + "}" +
    "#ptOv .ptC{margin:auto 0;background:#fff;border-radius:20px;padding:14px 14px 12px;width:520px;max-width:100%;box-sizing:border-box;box-shadow:0 12px 40px rgba(0,0,0,.35);color:#2b3a4f}" +
    "#ptOv .ptH{display:flex;align-items:center;gap:8px}#ptOv .ptH b{font-size:20px;font-weight:900;flex:1}" +
    "#ptOv .ptX{all:unset;cursor:pointer;width:36px;height:36px;border-radius:50%;background:#eef1f5;text-align:center;line-height:36px;font-size:18px;font-weight:900}" +
    "#ptOv .ptS{font-size:13px;color:#6a7a90;font-weight:700;margin:2px 0 8px}" +
    "#ptOv .ptG{font-size:13px;font-weight:900;color:#7048e8;margin:8px 2px 4px}" +
    "#ptOv .ptL{display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:6px}" +
    "#ptOv .ptB{all:unset;box-sizing:border-box;cursor:pointer;touch-action:manipulation;padding:10px 10px;border-radius:12px;background:#f3f0ff;border:2px solid #d0bfff;font-size:15px;font-weight:800;color:#3b2a7a;text-align:left;line-height:1.25}" +
    "#ptOv .ptB:active{background:#e5dbff}#ptOv .ptB small{display:block;font-size:11px;font-weight:700;color:#7a6aa8;margin-top:2px}" +
    "#ptOv .ptTop{display:flex;gap:6px;flex-wrap:wrap;margin:0 0 6px}" +
    "#ptOv .ptA{all:unset;box-sizing:border-box;cursor:pointer;touch-action:manipulation;padding:9px 14px;border-radius:999px;background:#2f8cff;color:#fff;font-size:15px;font-weight:900;line-height:1.2}" +
    "#ptOv .ptA.fs{background:#5c6b80}#ptOv .ptA:active{filter:brightness(.9)}" +
    "#ptOv .ptE{color:#e03131;font-size:13px;font-weight:800;margin-top:8px;min-height:1em}" +
    "#ptToast{position:fixed;left:50%;bottom:calc(16px + env(safe-area-inset-bottom,0px));transform:translateX(-50%);z-index:2147483540;pointer-events:none;background:rgba(112,72,232,.95);color:#fff;border-radius:999px;padding:8px 16px;font-size:15px;font-weight:900;transition:opacity .4s;white-space:nowrap;max-width:94vw;overflow:hidden;text-overflow:ellipsis;" + FONT + "}";
  (document.head || document.documentElement).appendChild(css);
  function esc(t) { return String(t == null ? "" : t).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
  var tt = null, ttT = 0;
  function toast(msg, ms) {
    if (!document.body) return;
    if (!tt) { tt = document.createElement("div"); tt.id = "ptToast"; document.body.appendChild(tt); }
    tt.textContent = msg; tt.style.opacity = "1";
    clearTimeout(ttT); ttT = setTimeout(function () { tt.style.opacity = "0"; }, ms || 2600);
  }
  window.PLAZA_TEACHER_TOAST = toast;
  function list() {
    var J = window.PLAZA_TEACHER_JUMPS, a = [];
    try { a = typeof J === "function" ? J() : J; } catch (e) { console.error(e); a = []; }
    a = Array.isArray(a) ? a.slice() : [];
    // 덧붙이는 목록(이야기 극장 story.js의 '화 고르기' 등): window.PLAZA_TEACHER_EXTRA = [함수 → 목록, …]
    (window.PLAZA_TEACHER_EXTRA || []).forEach(function (f) { try { var x = typeof f === "function" ? f() : f; if (Array.isArray(x)) a = a.concat(x); } catch (e) { console.error(e); } });
    return a.filter(function (x) { return x && x.label && typeof x.fn === "function"; });
  }
  var ov = null, TAB = window.__plazaTab || null;
  function close() { if (ov) { ov.remove(); ov = null; } if (TAB) TAB.el.classList.remove("on"); }
  function open() {
    close();
    var items = list();
    ov = document.createElement("div"); ov.id = "ptOv";
    var h = '<div class="ptC" role="dialog" aria-label="선생님 점검"><div class="ptH"><b>👩‍🏫 선생님 점검 · 바로 가기</b><button type="button" class="ptX" aria-label="닫기">✕</button></div>' +
      '<div class="ptS">선생님 기기에서만 보여요 · 반 별·선물·깬 기록에 안 들어가요</div>';
    // 탭 창 맨 위: 🏠 광장으로(선생님은 한 번 누르면 바로) · ⛶ 전체 화면
    var top = "";
    if (TAB && TAB.back) top += '<button type="button" class="ptA" data-a="back">🏠 광장으로</button>';
    if (TAB && window.PLAZA_FS && window.PLAZA_FS.supported) top += '<button type="button" class="ptA fs" data-a="fs">' + (window.PLAZA_FS.on() ? "⛶ 전체 화면 끄기" : "⛶ 전체 화면") + "</button>";
    if (top) h += '<div class="ptTop">' + top + "</div>";
    if (!items.length) h += '<div class="ptS" style="font-size:15px;color:#2b3a4f">이 화면에는 바로 가기가 없어요. 게임을 시작한 뒤 다시 눌러 보세요.</div>';
    var g0 = null, open0 = false;
    items.forEach(function (it, i) {
      var g = it.group || "";
      if (g !== g0) { if (open0) h += "</div>"; h += (g ? '<div class="ptG">' + esc(g) + "</div>" : "") + '<div class="ptL">'; g0 = g; open0 = true; }
      h += '<button type="button" class="ptB" data-i="' + i + '">' + esc((it.icon ? it.icon + " " : "") + it.label) + (it.hint ? "<small>" + esc(it.hint) + "</small>" : "") + "</button>";
    });
    if (open0) h += "</div>";
    h += '<div class="ptE"></div></div>';
    ov.innerHTML = h;
    ["pointerdown", "touchstart", "mousedown", "keydown", "click", "touchend", "pointerup"].forEach(function (t) { ov.addEventListener(t, function (e) { e.stopPropagation(); }, false); });
    ov.addEventListener("click", function (e) {
      if (e.target === ov || (e.target.closest && e.target.closest(".ptX"))) return close();
      var ac = e.target.closest && e.target.closest(".ptA");
      if (ac) {
        var a = ac.getAttribute("data-a");
        close();
        if (a === "back" && TAB && TAB.back) TAB.back();
        else if (a === "fs" && window.PLAZA_FS) window.PLAZA_FS.toggle();
        return;
      }
      var bt = e.target.closest && e.target.closest(".ptB");
      if (!bt) return;
      var it = items[+bt.getAttribute("data-i")];
      if (!it) return;
      var errBox = ov.querySelector(".ptE");
      window.PLAZA_TEACHER_USED = true;
      try { window.dispatchEvent(new CustomEvent("plaza-teacher-jump", { detail: { label: it.label } })); } catch (er) {}
      var fail = function (er) { console.error(er); if (ov && errBox) errBox.textContent = "⚠️ 바로 가기 오류: " + ((er && er.message) || er); else toast("⚠️ 바로 가기 오류: " + ((er && er.message) || er), 5000); };
      try {
        if (!it.keep) close();
        var r = it.fn();
        if (r && typeof r.then === "function") r.then(null, fail);
        toast("👩‍🏫 " + it.label);
      } catch (er) { fail(er); }
    });
    (document.body || document.documentElement).appendChild(ov);
    if (TAB) TAB.el.classList.add("on");
  }
  open.close = close;
  open.isOpen = function () { return !!ov; };
  window.PLAZA_TEACHER_MENU = open;
  if (TAB) {   // 4번이 가장자리 탭을 만들어 두었음(누르면 이 창) → 따로 단추를 만들지 않음
    ["touchend"].forEach(function (t) { TAB.el.addEventListener(t, function (e) { e.stopPropagation(); }, { passive: true }); });
    return;
  }
  var tb = document.createElement("button");
  tb.id = "plazaTeach"; tb.type = "button"; tb.textContent = "👩‍🏫"; tb.setAttribute("aria-label", "선생님 점검");
  tb.addEventListener("click", function (e) { e.preventDefault(); e.stopPropagation(); ov ? close() : open(); });
  ["pointerdown", "touchstart", "mousedown", "touchend"].forEach(function (t) { tb.addEventListener(t, function (e) { e.stopPropagation(); }, { passive: true }); });
  if (window.__plazaDock) window.__plazaDock(tb);
  else {
    tb.className = "solo";
    var add = function () { document.body.appendChild(tb); };
    if (document.body) add(); else document.addEventListener("DOMContentLoaded", add);
  }
})();

/* 11) 승부의 방이 열리는 장면(2026-12-10 선생님: "하·중·상을 다 깨면(협동 3종은 협동 게임 셋을 다 깨면) '도전의 기회를 얻었습니다' 같은 으스스한 애니메이션 → 아이들이
 *  여기서 딱 한 번 도전할 수 있구나 알게"). 끝까지 깬 신호(minigame-clear, diff 있음)를 받으면 그 게임의 하·중·상 깬 기록(8번)을 보고,
 *  셋 다 깼는데 이 학생이 아직 이 장면을 못 봤으면 → 선물 상자·마무리 이야기·문제 카드가 다 닫힌 뒤 ../hidden_reveal.js를 불러 보여 줌.
 *  본 기록 = 기기 plaza.hidSeen {"이름|월드": 날짜}(광장 문 앞 창에서도 같은 기록을 씀 — 한 번만).
 *  선생님 기기는 깬 기록이 안 남아 저절로는 안 나옴 → 👩‍🏫 바로 가기 「승부의 방 열림 장면 보기」 */
(function () {
  try {
    var me = document.currentScript;
    if (!me || !me.src) return;
    var SRC = new URL("../hidden_reveal.js", me.src).href;
    var HID = ["sarang", "heart", "pyramid_run", "jangteo3d", "castle", "starlight", "island", "cards"];   // 2026-12-20 하트 카드 대결 = 칠교판 놀이(1~5단계를 모두 이기면)   // 승부의 방이 있는 월드(2026-12-17 선생님: 젤리와 팡·거인과 꼬마·자석 친구는 미니게임이라 승부의 방 없음)
    var q = new URLSearchParams(location.search);
    var parts = location.pathname.split("/").filter(Boolean);
    var WK = (parts[parts.length - 1] || "").replace(/\.html?$/i, "");
    if (!WK || WK === "index") WK = parts[parts.length - 2] || "game";
    var isT = function () { return !!(window.PLAZA_TEACHER && window.PLAZA_TEACHER()); };
    var who = function () { var n = q.get("name") || ""; try { n = n || localStorage.getItem("uriban-name") || ""; } catch (e) {} return n || "local"; };
    // 협동 3종(2026-12-10 선생님: 하·중·상 없음 → 젤리와 팡·거인과 꼬마·자석 친구 셋을 다 깨면 열림): 셋째 게임을 끝까지 깬 그 게임 안에서 한 번.
    //  본 기록은 묶음 "이름|coop" + 세 월드 모두(광장 문 앞에서 다시 안 나오게, games.js hidSeen과 같게)
    var COOP = ["jelly", "giant", "magnet"];
    var isCoop = function (w) { return COOP.indexOf(w) >= 0; };
    var jget = function (k) { try { var o = JSON.parse(localStorage.getItem(k) || "{}"); return o && typeof o === "object" ? o : {}; } catch (e) { return {}; } };
    var coopClr = function (now) {   // 셋 중 끝까지 깬 수(plaza.cleared 7번 · 예전 난이도 깬 기록도), now = 방금 깬 게임(저장이 막힌 기기도 셈)
      var c = jget("plaza.cleared"), a = jget("plaza.diffClear3"), b = jget("plaza.diffClear"), n = 0;
      var any = function (o) { return !!(o && typeof o === "object" && Object.keys(o).length); };
      COOP.forEach(function (w) { if (w === now || c[w] || any(a[w]) || any(b[w])) n++; });
      return n;
    };
    // 하트 카드 대결: 컴퓨터 1~5단계를 모두 이겼나(카드 게임 저장 cards.save@이름의 wins, now = 방금 이긴 단계)
    var cardsLv5 = function (now) {
      var w = {}; try { var nm = "", R = window.PLAZA_ROOM; if (R && R.myName) nm = R.myName() || ""; if (!nm) nm = (q.get("join") ? "" : q.get("name")) || localStorage.getItem("uriban-name") || ""; nm = String(nm).trim().slice(0, 12) || "나"; var sv = JSON.parse(localStorage.getItem("cards.save@" + nm) || "null"); w = (sv && sv.wins) || {}; } catch (e) {}
      for (var k = 1; k <= 5; k++) if (!((w[k] | 0) > 0) && k !== (now | 0)) return false;
      return true;
    };
    var seenAll = function () { return jget("plaza.hidSeen"); };
    var seen = function (w) {
      var o = seenAll(), k = who() + "|";
      return isCoop(w) ? !!(o[k + "coop"] || COOP.every(function (c) { return o[k + c]; })) : !!o[k + w];
    };
    var mark = function (w) { try { var o = seenAll(), day = new Date().toISOString().slice(0, 10); (isCoop(w) ? COOP.concat("coop") : [w]).forEach(function (c) { o[who() + "|" + c] = day; }); localStorage.setItem("plaza.hidSeen", JSON.stringify(o)); } catch (e) {} };
    var load = function (cb) {
      if (window.PLAZA_HID_REVEAL) return cb();
      var s = document.createElement("script"); s.src = SRC; s.onload = function () { cb(); };
      (document.head || document.documentElement).appendChild(s);
    };
    // 다른 큰 창이 떠 있으면 기다림(선물 상자 pgCard·이야기 극장 stOv/stVid·문제 카드 pqOv·꿈빛 성 얻었어요 연출 등)
    var busy = function () {
      if (window.PLAZA_STORY && window.PLAZA_STORY.playing) return true;
      return ["pgCard", "stOv", "stVid", "pqOv", "hrOv"].some(function (id) {
        var e = document.getElementById(id);
        if (!e || e.hidden || !e.getClientRects().length) return false;
        var cs = getComputedStyle(e); return cs.display !== "none" && cs.visibility !== "hidden" && +cs.opacity > 0.05;
      });
    };
    var waiting = null;
    var show = function (w, force) {
      if (waiting) return;
      var idle = 0;
      waiting = setInterval(function () {
        if (busy()) { idle = 0; return; }
        idle += 400;
        if (idle < 1600) return;   // 1.6초 동안 조용하면(마무리 이야기는 깬 뒤 1.6초에 시작함)
        clearInterval(waiting); waiting = null;
        if (!force) { if (seen(w)) return; mark(w); }
        load(function () { window.PLAZA_HID_REVEAL && window.PLAZA_HID_REVEAL({ w: w, where: "game", coop: isCoop(w) }); });
      }, 400);
    };
    window.addEventListener("minigame-clear", function (e) {
      var d = (e && e.detail) || {};
      if (window.PLAZA_IS_FINAL && !window.PLAZA_IS_FINAL(d)) return;
      if (isT()) return;
      var w = String(d.diffGame || window.PLAZA_DIFF_GAME || WK);
      if (HID.indexOf(w) < 0) return;
      if (isCoop(w)) { setTimeout(function () { if (coopClr(w) >= 3 && !seen(w)) show(w, false); }, 300); return; }   // 협동 3종: 난이도 없이 셋 다 깼나
      if (w === "cards") { setTimeout(function () { if (cardsLv5(d.lv) && !seen(w)) show(w, false); }, 300); return; }
      if (!(d.diff | 0)) return;
      setTimeout(function () {   // gift.js·8번이 깬 기록을 먼저 적게
        var c = window.PLAZA_DIFF_CLEARED ? window.PLAZA_DIFF_CLEARED(w) : {};
        if (c[1] && c[2] && c[3] && !seen(w)) show(w, false);
      }, 300);
    });
    (window.PLAZA_TEACHER_EXTRA = window.PLAZA_TEACHER_EXTRA || []).push(function () {
      var w = String(window.PLAZA_DIFF_GAME || WK);
      if (!isT() || HID.indexOf(w) < 0) return [];
      return [{ group: "🗝️ 승부의 방", icon: "🗝️", label: "승부의 방 열림 장면 보기", hint: isCoop(w) ? "학생이 협동 게임 3개를 모두 깼을 때 나오는 장면" : w === "cards" ? "학생이 1~5단계를 모두 깼을 때 나오는 장면" : "학생이 하·중·상을 모두 깼을 때 나오는 장면", fn: function () { show(w, true); } }];
    });
    window.__hidReveal = { show: show, seen: seen, coopClr: coopClr, reset: function () { try { localStorage.removeItem("plaza.hidSeen"); } catch (e) {} } };
  } catch (e) {}
})();
