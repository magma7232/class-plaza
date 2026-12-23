/* 우체통 쪽지 — 2026-12-17 선생님: "무대 왼쪽 앞 우체통에서 학생이 선생님에게 쪽지 · 선생님은 보고 답장 ·
 * 학생 집마다 작은 우체통 — 선생님이 보낸 편지는 거기로, 학생이 혼자 확인 · 학생끼리는 쪽지 못 주고받게"
 * 2026-12-17 두 번째: 쪽지는 하루 2개 · 흔들기처럼 큰 동그란 단추 · 편지가 오면 우체통 위에 귀여운 느낌표(선생님 큰 우체통 / 받은 학생 패드의 우리 집 우체통만) ·
 *   받은 편지함(읽어도 안 사라짐, 눌러서 크게 보기) · 이모티콘 · 글자 크게 · 선생님은 받은 쪽지 지우기
 * - 학생: 큰 우체통(PLZ_MAILBOX.big) 가까이 → 「✉️ 편지 쓰기」, 우리 집 근처 → 「📬 편지함」(큰 동그란 단추, #act 자리)
 * - 선생님: 선생님 줄(#tchBar)의 「📮 쪽지」(어디서나) · 큰 우체통 앞 「📮 쪽지 보기」 → 받은 쪽지 · 답장 · 지우기 · 학생에게 편지 쓰기(고른 학생만)
 * - 서버 편지(광장서버 mailMsg): 학생 mpost{id,text}·minbox·mopen{id} / 선생님 mlist·mread{id}·mdel{id|all}·msend{names,text,re}
 *   받는 것: hi.mailIn·hi.mailNew·hi.mailLeft·mnew·mlist·inbox·mpost(받았음, left)·msend·coins(학생 목록)
 * - 서버가 없는 시험판: 이 기기에만(plaza.mail.sim = 선생님이 받는 쪽지, plaza.mail.simIn = 학생 우체통, plaza.mail.day = 오늘 보낸 수)
 * 학생 → 학생은 길이 없음(서버도 학생 편지는 선생님에게만 보냄)
 * 시험 손잡이 window.PLAZA_MAIL: open(kind)·close·state()·onCloud
 */
(function () {
  "use strict";
  if (window.PLAZA_MAIL) return;
  var MAXLEN = 200, DAY = 2;
  var EMO = "😀 😄 😊 😍 😘 😂 😢 😭 😮 😴 🤔 😎 👍 👏 🙏 ✌️ ❤️ 💖 💕 ⭐ 🌈 🌸 🍎 🍰 🎉 🎁 ⚽ 🐶 🐱 🐰 🐻 🐼".split(" "); // 낡은 패드에서도 보이는 것만(2018년 전)
  function jget(k, d) { try { var v = JSON.parse(localStorage.getItem(k)); return v == null ? d : v; } catch (e) { return d; } }
  function jput(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
  function G() { return window.NET && NET.G; }
  function online() { return !!(window.NET && NET.online && NET.cloud); }
  function isT() {
    if (window.PLAZA_GAMES && PLAZA_GAMES.isTeacher) return PLAZA_GAMES.isTeacher();
    try { return online() ? NET.role === "teacher" : new URLSearchParams(location.search).has("teacher"); } catch (e) { return false; }
  }
  function send(o) { try { if (NET.cloud && NET.cloud.ws && NET.cloud.ws.readyState === 1) { NET.cloud.send(o); return true; } } catch (e) {} return false; }
  function esc(t) { return String(t == null ? "" : t).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
  function sound(n) { try { var h = G() && G().ht; if (h && h[n]) h[n](); } catch (e) {} }
  function toast(a, b, s) { try { G().fns.Ln(a, b, null, s || 4); } catch (e) {} }
  function when(at) {
    var d = new Date(at), now = new Date(), hm = d.getHours() + ":" + ("0" + d.getMinutes()).slice(-2);
    return d.toDateString() === now.toDateString() ? "오늘 " + hm : d.getMonth() + 1 + "월 " + d.getDate() + "일 " + hm;
  }
  function today() { var d = new Date(); return d.getFullYear() + "-" + (d.getMonth() + 1) + "-" + d.getDate(); }

  // ---------- 상태 ----------
  var S = {
    inbox: null, // 학생: 선생님 편지 [{id,t,at,rd,q}]
    inUn: 0, // 학생: 안 읽은 편지 수
    left: DAY, // 학생: 오늘 더 보낼 수 있는 쪽지
    notes: null, // 선생님: 학생 쪽지 [{id,n,t,at,rd,re}]
    tUn: 0, // 선생님: 안 읽은 쪽지 수
    kids: null, // 선생님: 학생 이름 목록(편지 쓰기)
  };
  var pend = jget("plaza.mailPend", []); // 보냈지만 서버가 받았다고 하기 전의 쪽지(다시 붙으면 다시 보냄 — 같은 번호는 서버가 한 번만)
  if (!Array.isArray(pend)) pend = [];
  function savePend() { jput("plaza.mailPend", pend); }
  function who() { return (NET && NET.room || "") + "|" + (NET && NET.name || ""); }

  // 서버 없는 시험판
  function simNotes() {
    var L = jget("plaza.mail.sim", null);
    if (!Array.isArray(L)) {
      var now = Date.now();
      L = [ // 시험판 예시(선생님이 답장 화면을 볼 수 있게)
        { id: "ex1", n: "하늘", t: "선생님 오늘 체육 시간 너무 재밌었어요! 내일도 피구 해요~ 😄", at: now - 3600e3, rd: 0, re: 0 },
        { id: "ex2", n: "도윤", t: "요리사 게임 3장이 너무 어려워요 😢 힌트 주세요!", at: now - 600e3, rd: 0, re: 0 },
      ];
      jput("plaza.mail.sim", L);
    }
    return L;
  }
  function simIn() { var L = jget("plaza.mail.simIn", []); return Array.isArray(L) ? L : []; }
  function simLeft() { var d = jget("plaza.mail.day", null); return Math.max(0, DAY - (d && d.d === today() ? d.n | 0 : 0)); }
  function simUse() { var d = jget("plaza.mail.day", null); jput("plaza.mail.day", { d: today(), n: (d && d.d === today() ? d.n | 0 : 0) + 1 }); }
  function left() { return online() ? S.left : simLeft(); }
  function unread(L) { return (L || []).filter(function (x) { return !x.rd || x.c || x.g; }).length; }
  function inList() { return online() ? S.inbox : simIn(); }
  function inUnread() { return online() ? S.inUn : unread(simIn()); }
  function notes() { return online() ? S.notes : simNotes(); }
  function tUnread() { return online() ? S.tUn : unread(simNotes()); }

  // ---------- 서버 편지 ----------
  function onCloud(m) {
    if (!m || typeof m.t !== "string") return;
    switch (m.t) {
      case "hi":
        S.inbox = null; S.notes = null;
        S.inUn = m.mailIn | 0;
        S.tUn = m.mailNew | 0;
        S.left = "mailLeft" in m ? Math.max(0, m.mailLeft | 0) : DAY;
        if (m.role === "student") { pend.forEach(function (p) { if (p.who === who()) send({ t: "mpost", id: p.id, text: p.text }); }); send({ t: "minbox" }); }
        refresh();
        return;
      case "mnew": // 선생님: 새 쪽지
        S.tUn = m.un | 0;
        if (S.notes && m.m) S.notes.push(m.m);
        sound("pop");
        toast("📮 새 쪽지", (m.m && m.m.n ? m.m.n + " 학생이" : "학생이") + " 쪽지를 보냈어요", 4);
        refresh();
        return;
      case "mlist":
        S.notes = Array.isArray(m.list) ? m.list : [];
        S.tUn = m.un | 0;
        refresh();
        return;
      case "inbox":
        var before = S.inUn;
        S.inbox = Array.isArray(m.list) ? m.list : [];
        S.inUn = unread(S.inbox);
        if (m.fresh && S.inUn > before) { sound("fanfare"); toast("📬 선생님 편지", "선생님 편지가 우리 집 우체통에 왔어요!", 5); }
        refresh();
        return;
      case "mpost":
        if ("left" in m) S.left = Math.max(0, m.left | 0);
        var mine = cur && cur.kind === "write" && cur.sent === m.id;
        if (m.ok) { pend = pend.filter(function (p) { return p.id !== m.id; }); savePend(); if (mine) { cur.done = 1; draw(); } }
        else {
          pend = pend.filter(function (p) { return p.id !== m.id; }); savePend();
          if (mine) { cur.sent = null; cur.msg = m.full ? "오늘은 쪽지를 다 보냈어요. 내일 또 보내요!" : "잠깐만요, 다시 눌러 주세요."; draw(); }
        }
        return;
      case "mgot": // 편지에 든 코인·선물 상자를 받음(서버가 처음 열 때 한 번만)
        gotReward(m.c | 0, m.g | 0, m.id);
        return;
      case "msend":
        if (cur && cur.busy) { cur.busy = 0; cur.msg = (m.ok | 0) + "명에게 편지를 보냈어요"; cur.reply = null; draw(); }
        return;
      case "coins":
        if (Array.isArray(m.list)) { S.kids = m.list.map(function (s) { return s.name; }).filter(Boolean); if (cur && cur.kind === "teacher") draw(); }
        return;
    }
  }

  // ---------- 편지와 함께 온 보상(2026-12-17 선생님: "말 잘 들은 학생에게 비밀리에 코인·선물 상자") ----------
  function giftKey() { return "plaza.mailGift|" + who(); }
  function gotReward(c, g, id) {
    if (!c && !g) return;
    if (cur && cur.kind === "inbox") { cur.got = { id: id, t: rewardTxt({ c: c, g: g }) + "를" }; draw(); }
    sound("fanfare");
    toast("🎁 선생님 선물", "편지와 함께 " + [c ? "코인 " + c + "개" : "", g ? "선물 상자 " + g + "개" : ""].filter(Boolean).join(" · ") + "를 받았어요!", 5);
    if (g) { try { localStorage.setItem(giftKey(), String((parseInt(localStorage.getItem(giftKey()), 10) || 0) + g)); } catch (e) {} }
  }
  // 받은 선물 상자는 편지 창을 닫은 뒤 하나씩 열어 줌(다시 들어와도 남은 것은 이어서)
  setInterval(function () {
    var n = 0; try { n = parseInt(localStorage.getItem(giftKey()), 10) || 0; } catch (e) {}
    if (n <= 0 || ov || !window.CHARS || !CHARS.giftNow) return;
    var id = null; try { id = CHARS.giftNow(); } catch (e) {}
    if (id) { try { localStorage.setItem(giftKey(), String(n - 1)); } catch (e) {} }
  }, 900);
  function rewardTxt(x) { return [x.c ? "코인 " + x.c + "개" : "", x.g ? "선물 상자 " + x.g + "개" : ""].filter(Boolean).join(" · "); }

  // ---------- 모양 ----------
  var css = document.createElement("style");
  css.textContent =
    // 큰 동그란 단추(흔들기 단추 #act와 같은 모양, 빨간 우체통 색)
    "#mailAct{position:fixed;z-index:5;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:2px;padding:0;width:100px;height:100px;border-radius:50%;--c:#ff6b7a;--d:#c23a48;background:var(--c);color:#fff;border:3px solid var(--d);box-shadow:0 5px 0 var(--d),0 9px 16px rgba(25,45,80,.24);font:900 15px/1.12 sans-serif;font-family:inherit;cursor:pointer;touch-action:manipulation;-webkit-tap-highlight-color:transparent;transition:transform .06s,box-shadow .06s}" +
    "#mailAct[hidden]{display:none}#mailAct:active{transform:translateY(4px);box-shadow:0 1px 0 var(--d),0 4px 8px rgba(25,45,80,.2)}" +
    "#mailAct .e{font-size:30px;line-height:1}#mailAct .tx{text-shadow:0 1px 0 rgba(0,0,0,.18);word-break:keep-all;text-align:center}" +
    "#mailAct b{position:absolute;top:-4px;right:-4px;min-width:28px;height:28px;padding:0 7px;border-radius:14px;background:#ffd23f;color:#b72f3c;font-size:16px;line-height:28px;border:2px solid #fff;box-shadow:0 2px 4px rgba(0,0,0,.2)}" +
    "#tchMail{background:linear-gradient(#ff6b7a,#e8434f)!important;color:#fff}#tchMail b{display:inline-block;margin-left:4px;padding:1px 6px;border-radius:9px;background:#fff;color:#e8434f;font-size:12px}" +
    "#mlOv{position:fixed;inset:0;z-index:60;display:flex;align-items:flex-start;justify-content:center;overflow:auto;background:rgba(30,20,40,.45);font-family:inherit}" +
    "#mlCard{word-break:keep-all;overflow-wrap:anywhere;margin:auto 0;background:#fffaf2;border-radius:24px;padding:16px 18px 18px;width:min(620px,95vw);box-shadow:0 10px 30px rgba(0,0,0,.3);color:#4a2f18}" +
    "#mlCard .h{display:flex;align-items:center;justify-content:space-between;font-size:24px;font-weight:900;gap:8px}#mlCard .x,#mlCard .bk{flex:none;border:0;background:#f1e6d8;border-radius:999px;min-width:44px;height:44px;font-size:20px;font-weight:900;cursor:pointer;color:#7a5a3a;font-family:inherit}" +
    "#mlCard .bk{padding:0 14px;font-size:17px}" +
    "#mlCard .sub{font-size:17px;font-weight:800;color:#8a6a4a;margin:6px 2px 12px}#mlCard .sub b{color:#e8434f}" +
    "#mlCard textarea{display:block;box-sizing:border-box;width:100%;min-height:150px;resize:vertical;border:3px solid #f0d9c2;border-radius:16px;padding:12px 14px;font:700 22px/1.5 sans-serif;font-family:inherit;color:#4a2f18;background:#fff url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='10' height='33'%3E%3Cpath d='M0 32.5h10' stroke='%23f5e3cf'/%3E%3C/svg%3E\") 0 12px repeat;outline:none}" +
    "#mlCard textarea:focus{border-color:#ff8a8a}" +
    "#mlCard .emo{display:flex;flex-wrap:wrap;gap:4px;margin:8px 0 2px}#mlCard .emo button{border:0;background:#fff;border-radius:12px;width:44px;height:44px;font-size:26px;line-height:1;cursor:pointer;box-shadow:0 0 0 2px #f3e6d6 inset;padding:0}#mlCard .emo button:active{transform:scale(.9)}" +
    "#mlCard .cnt{text-align:right;font-size:14px;font-weight:800;color:#a08a74;margin:3px 4px 0}" +
    "#mlCard .go{display:block;width:100%;margin-top:10px;border:0;border-radius:999px;padding:15px;font:900 21px sans-serif;font-family:inherit;color:#fff;background:linear-gradient(#ff7b86,#e8434f);box-shadow:0 4px 0 #b72f3c;cursor:pointer}" +
    "#mlCard .go[disabled]{background:#cfc4b8;box-shadow:0 4px 0 #a99b8b;cursor:default}#mlCard .go:active:not([disabled]){transform:translateY(3px);box-shadow:0 1px 0 #b72f3c}" +
    "#mlCard .msg{text-align:center;font-size:17px;font-weight:800;color:#2f9e44;min-height:20px;margin-top:8px}#mlCard .msg.w{color:#c25b00}" +
    "#mlCard .done{text-align:center;padding:18px 4px 6px}#mlCard .done .big{font-size:64px;line-height:1}#mlCard .done p{font-size:22px;font-weight:900;margin:12px 0 4px}#mlCard .done small{font-size:17px;font-weight:800;color:#8a6a4a}" +
    "#mlCard .ls{display:flex;flex-direction:column;gap:10px;max-height:min(64vh,560px);overflow:auto;padding:2px}" +
    "#mlCard .env{display:flex;align-items:center;gap:12px;width:100%;text-align:left;border:0;background:#fff;border-radius:16px;padding:12px 14px;box-shadow:0 1px 0 #ead9c4,0 0 0 2px #f3e6d6 inset;cursor:pointer;font-family:inherit;color:inherit}" +
    "#mlCard .env.new{box-shadow:0 0 0 3px #ff8a8a inset;background:#fff5f6}#mlCard .env .ic{font-size:34px;flex:none}#mlCard .env .bd{flex:1;min-width:0}" +
    "#mlCard .env .pv{display:block;font-size:19px;font-weight:700;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}#mlCard .env .at{display:block;font-size:14px;font-weight:800;color:#a08a74}" +
    "#mlCard .paper{background:#fff url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='10' height='36'%3E%3Cpath d='M0 35.5h10' stroke='%23f5e3cf'/%3E%3C/svg%3E\") 0 10px repeat;border-radius:18px;padding:16px 18px;box-shadow:0 0 0 3px #f3e6d6 inset;margin-top:6px}" +
    "#mlCard .paper .from{font-size:18px;font-weight:900;color:#b72f3c}#mlCard .paper .at{float:right;font-size:14px;font-weight:800;color:#a08a74}" +
    "#mlCard .paper .tx{font-size:24px;font-weight:700;line-height:1.5;white-space:pre-wrap;word-break:break-word;margin-top:8px}" +
    "#mlCard .q{font-size:17px;font-weight:700;color:#8a7a6a;background:#f7efe5;border-radius:12px;padding:8px 11px;margin-top:10px;white-space:pre-wrap;word-break:break-word}" +
    "#mlCard .lt{position:relative;background:#fff;border-radius:16px;padding:12px 14px;box-shadow:0 1px 0 #ead9c4,0 0 0 2px #f3e6d6 inset}" +
    "#mlCard .lt.new{box-shadow:0 0 0 3px #ff8a8a inset}#mlCard .lt .who{font-size:18px;font-weight:900;color:#b72f3c}#mlCard .lt .at{float:right;font-size:14px;font-weight:800;color:#a08a74}" +
    "#mlCard .lt .tx{font-size:21px;font-weight:700;line-height:1.45;white-space:pre-wrap;word-break:break-word;margin-top:4px}" +
    "#mlCard .tag{display:inline-block;margin-left:6px;font-size:13px;font-weight:900;color:#fff;background:#e8434f;border-radius:8px;padding:1px 7px;vertical-align:2px}#mlCard .tag.ok{background:#40a35a}" +
    "#mlCard .bt{display:flex;flex-wrap:wrap;gap:6px;margin-top:10px}#mlCard .bt button,#mlCard .tb button{border:0;border-radius:999px;padding:10px 15px;font:900 16px sans-serif;font-family:inherit;cursor:pointer;background:#ffe3e5;color:#b72f3c;min-height:44px}" +
    "#mlCard .bt button.del{background:#f1e6d8;color:#7a5a3a}#mlCard .tb{display:flex;flex-wrap:wrap;gap:6px;margin:10px 0 12px}#mlCard .tb button.on{background:#e8434f;color:#fff}" +
    "#mlCard .rw{display:flex;flex-wrap:wrap;align-items:center;gap:8px;margin:10px 0 0;padding:10px 12px;border-radius:14px;background:#fff6d8;box-shadow:0 0 0 2px #f6dc8a inset;font-size:17px;font-weight:900;color:#7a5200}" +
    "#mlCard .rw .it{display:flex;align-items:center;gap:4px}#mlCard .rw button{border:0;border-radius:10px;min-width:40px;height:40px;font:900 17px sans-serif;font-family:inherit;background:#fff;color:#7a5200;box-shadow:0 0 0 2px #f0cf6a inset;cursor:pointer}" +
    "#mlCard .rw .n{min-width:34px;text-align:center;font-size:20px}#mlCard .rw small{flex-basis:100%;font-size:13px;color:#a07a2a}" +
    "#mlCard .gotr{margin-top:12px;padding:10px 14px;border-radius:14px;background:#fff6d8;font-size:19px;font-weight:900;color:#7a5200}" +
    "#mlCard .em{text-align:center;padding:28px 6px;font-size:18px;font-weight:800;color:#8a7a6a;line-height:1.5}" +
    "#mlCard .kd{display:flex;flex-wrap:wrap;gap:6px;margin:4px 0 10px}#mlCard .kd button{border:0;border-radius:999px;padding:10px 14px;font:900 17px sans-serif;font-family:inherit;cursor:pointer;background:#f3eadf;color:#6a5340;min-height:44px}#mlCard .kd button.on{background:#e8434f;color:#fff}";
  document.head.appendChild(css);

  // ---------- 큰 동그란 단추 ----------
  var btn = null, tBtn = null, ov = null, cur = null;
  function near(p, r) { var g = G(), Y = g && g.Y; return !!(p && Y && !Y.hidden && Math.hypot(Y.x - p.x, Y.z - p.z) < r); }
  function inVillage() { var g = G(); return !!(g && g.S && (!g.S.loc || g.S.loc === "village")); }
  function myHouse() { var g = G(); if (!g || !g.D) return -1; for (var k = 0; k < g.D.length; k++) if (g.D[k].mine) return k; return -1; }
  function shown(el) { return !!(el && !el.hidden && el.getClientRects().length); }
  function what() { // 지금 띄울 단추: "write" | "inbox" | "teacher" | ""
    var g = G(), go = window.PLAZA_GO_CENTER && PLAZA_GO_CENTER.el, MB = window.PLZ_MAILBOX && PLZ_MAILBOX.big;
    if (!g || !go || !shown(go) || !inVillage() || ov) return "";
    if (MB && near(MB, MB.r)) return isT() ? "teacher" : "write";
    if (isT()) return "";
    var k = myHouse(), sp = window.PLZ_MAILBOX && PLZ_MAILBOX.spots()[k];
    if (k >= 0 && near(sp, 3.2)) return "inbox";
    return "";
  }
  // 흔들기 단추(#act) 자리: 그 단추가 비어 있으면 그 자리, 떠 있으면 그 왼쪽(😊 단추도 비킴)
  function place() {
    if (!btn) return;
    var act = document.getElementById("act"), emo = document.getElementById("emoBtn"), cs = act ? getComputedStyle(act) : null;
    var sz = cs && parseFloat(cs.width) > 40 ? parseFloat(cs.width) : 100;
    btn.style.width = btn.style.height = sz + "px";
    var right = cs ? parseFloat(cs.right) || 22 : 22, bottom = cs ? parseFloat(cs.bottom) || 26 : 26;
    if (shown(act)) {
      var r = act.getBoundingClientRect(), L = r.left;
      if (shown(emo)) { var e = emo.getBoundingClientRect(); if (e.bottom > r.top && e.top < r.bottom) L = Math.min(L, e.left); }
      right = innerWidth - L + 12;
    }
    btn.style.right = Math.round(right) + "px";
    btn.style.bottom = Math.round(bottom) + "px";
  }
  function guard(el) {
    ["pointerdown", "pointerup", "touchstart", "touchend", "mousedown", "mouseup"].forEach(function (t) { el.addEventListener(t, function (e) { e.stopPropagation(); }, { passive: true }); });
  }
  var lastKey = "", built = 0, lastFlag = null, lastBig = null, t0 = performance.now();
  function tick() {
    var g = G();
    if (!g) return;
    if (!built && g.D && g.D.length && window.PLZ_MAILBOX) built = PLZ_MAILBOX.houses(g.D) ? 1 : 0;
    // 느낌표: 내 집 우체통(학생, 안 읽은 편지가 있을 때 — 이 기기에서만) · 큰 우체통(선생님 기기, 안 읽은 쪽지가 있을 때)
    if (window.PLZ_MAILBOX) {
      var mh = myHouse(), on = !isT() && inUnread() > 0 && mh >= 0, fkey = mh + "|" + on;
      if (fkey !== lastFlag && mh >= 0) { lastFlag = fkey; PLZ_MAILBOX.flag(mh, on); }
      var bon = isT() && tUnread() > 0;
      if (bon !== lastBig && PLZ_MAILBOX.bigMark) { lastBig = bon; PLZ_MAILBOX.bigMark(bon); }
    }
    // 단추
    var w = what(), n = w === "inbox" ? inUnread() : w === "teacher" ? tUnread() : 0;
    var key = w + "|" + n;
    if (key !== lastKey) {
      lastKey = key;
      if (w && !btn) { btn = document.createElement("button"); btn.type = "button"; btn.id = "mailAct"; btn.className = "ui"; guard(btn); btn.addEventListener("click", function (e) { e.preventDefault(); e.stopPropagation(); open(btn.dataset.k); }); document.body.appendChild(btn); }
      if (btn) {
        btn.hidden = !w;
        btn.dataset.k = w;
        var ic = w === "write" ? "✉️" : w === "inbox" ? "📬" : "📮", tx = w === "write" ? "편지<br>쓰기" : w === "inbox" ? "편지함" : "쪽지<br>보기";
        btn.innerHTML = w ? '<span class="e">' + ic + '</span><span class="tx">' + tx + "</span>" + (n ? "<b>" + n + "</b>" : "") : "";
      }
    }
    if (btn && !btn.hidden) place();
    // 선생님 줄에 「📮 쪽지」(어디서나)
    var bar = document.getElementById("tchBar");
    if (bar && isT()) {
      if (!tBtn || tBtn.parentNode !== bar) { tBtn = document.createElement("button"); tBtn.type = "button"; tBtn.id = "tchMail"; tBtn.title = "학생들이 큰 우체통으로 보낸 쪽지 · 답장 · 학생에게 편지"; tBtn.onclick = function (e) { e.stopPropagation(); open("teacher"); }; bar.appendChild(tBtn); tBtn._n = -1; }
      var tn = tUnread();
      if (tBtn._n !== tn) { tBtn._n = tn; tBtn.innerHTML = "📮 쪽지" + (tn ? "<b>" + tn + "</b>" : ""); }
    }
  }
  setInterval(tick, 300);
  (function loop() { requestAnimationFrame(loop); if (window.PLZ_MAILBOX) PLZ_MAILBOX.tick((performance.now() - t0) / 1000); })();

  // ---------- 창 ----------
  function open(kind) {
    if (!kind) return;
    close();
    cur = { kind: kind, text: "", msg: "", tab: "notes", sel: {}, view: null };
    // 감염 술래잡기가 시작되어 닫힌 창(close(true)): 쓰던 글을 다시 채움(한 번)
    var dr = jget("plaza.mailDraft", null);
    if (dr && dr.who === who() && dr.kind === kind) {
      try { localStorage.removeItem("plaza.mailDraft"); } catch (e) {}
      cur.text = String(dr.text || "").slice(0, MAXLEN);
      if (kind === "teacher") { cur.tab = dr.tab || "notes"; cur.reply = dr.reply || null; cur.sel = dr.sel || {}; cur.rc = dr.rc | 0; cur.rg = dr.rg | 0; }
    }
    ov = document.createElement("div");
    ov.id = "mlOv";
    ov.innerHTML = '<div id="mlCard"></div>';
    ["pointerdown", "pointerup", "pointermove", "touchstart", "touchend", "touchmove", "mousedown", "mouseup", "mousemove", "click", "wheel", "contextmenu"].forEach(function (t) { ov.addEventListener(t, function (e) { e.stopPropagation(); }, { passive: true }); });
    ov.addEventListener("keydown", function (e) { e.stopPropagation(); if (e.key === "Escape") close(); }, true); // 글을 쓰는 동안 캐릭터가 움직이지 않게
    ov.addEventListener("keyup", function (e) { e.stopPropagation(); }, true);
    ov.addEventListener("input", onInput);
    ov.addEventListener("click", onClick);
    if (window.PLZ_TAPOUT) PLZ_TAPOUT(ov, function () { if (!typing()) close(); });
    document.body.appendChild(ov);
    if (kind === "inbox") { if (online()) send({ t: "minbox" }); }
    if (kind === "teacher") { if (online()) { send({ t: "mlist" }); send({ t: "clist" }); } }
    draw();
    var ta = ov.querySelector("textarea"); if (ta) setTimeout(function () { try { ta.focus(); } catch (e) {} }, 60);
  }
  function typing() { var a = document.activeElement; return !!(a && a.tagName === "TEXTAREA" && a.value.trim()); }
  function close(keep) { // keep: 쓰던 글을 이 기기에 적어 둠(내가 닫은 것이 아닐 때)
    if (keep === true && cur && !cur.sent && !cur.done && (cur.text || "").trim()) jput("plaza.mailDraft", { who: who(), kind: cur.kind, text: cur.text, tab: cur.tab, reply: cur.reply || null, sel: cur.sel, rc: cur.rc | 0, rg: cur.rg | 0 });
    if (ov && ov.parentNode) ov.parentNode.removeChild(ov);
    ov = null; cur = null; lastKey = "";
  }
  function syncBtn() {
    if (!ov || !cur) return;
    var c = ov.querySelector(".cnt"); if (c) c.textContent = cur.text.length + " / " + MAXLEN;
    var g = ov.querySelector(".go[data-a=post],.go[data-a=rsend],.go[data-a=wsend]");
    if (g) g.disabled = !cur.text.trim() || (g.getAttribute("data-a") === "wsend" && !Object.keys(cur.sel).length) || (g.getAttribute("data-a") === "post" && left() <= 0);
  }
  function onInput(e) {
    if (!cur || e.target.tagName !== "TEXTAREA") return;
    cur.text = e.target.value.slice(0, MAXLEN);
    syncBtn();
  }
  // 이모티콘: 글 칸의 커서 자리에 넣기
  function addEmo(em) {
    var ta = ov && ov.querySelector("textarea");
    if (!ta) return;
    var a = ta.selectionStart == null ? ta.value.length : ta.selectionStart, b = ta.selectionEnd == null ? a : ta.selectionEnd;
    var v = ta.value.slice(0, a) + em + ta.value.slice(b);
    if (v.length > MAXLEN) return;
    ta.value = v; cur.text = v;
    try { ta.focus({ preventScroll: true }); ta.setSelectionRange(a + em.length, a + em.length); } catch (er) {}
    syncBtn();
  }
  function onClick(e) {
    var b = e.target.closest && e.target.closest("button");
    if (!b || !cur) return;
    var a = b.getAttribute("data-a"), id = b.getAttribute("data-id");
    if (a === "x") return close();
    if (a === "emo") return addEmo(b.textContent);
    if (a === "rc" || a === "rg") { var v = +b.getAttribute("data-v"); if (a === "rc") cur.rc = Math.max(0, Math.min(50, (cur.rc | 0) + v)); else cur.rg = Math.max(0, Math.min(10, (cur.rg | 0) + v)); return draw(); }
    if (a === "post") return post();
    if (a === "again") { cur.done = 0; cur.sent = null; cur.text = ""; cur.msg = ""; return draw(); }
    if (a === "read") { cur.view = id; markOne(id); return draw(); }
    if (a === "back") { cur.view = null; cur.got = null; return draw(); }
    if (a === "tab") { cur.tab = b.getAttribute("data-v"); cur.reply = null; cur.text = ""; cur.msg = ""; return draw(); }
    if (a === "reply") { cur.reply = id; cur.text = ""; cur.msg = ""; draw(); var ta = ov.querySelector("textarea"); if (ta) ta.focus(); return; }
    if (a === "cancel") { cur.reply = null; cur.text = ""; return draw(); }
    if (a === "rsend") return tSend([noteOf(cur.reply).n], cur.reply);
    if (a === "del") { if (!confirmIn(b, "정말 지울까요?")) return; return tDel(id); }
    if (a === "delall") { if (!confirmIn(b, "읽은 쪽지를 모두 지울까요? (한 번 더 누르면 지워요)")) return; return tDelAll(); }
    if (a === "kid") { var n = b.getAttribute("data-n"); if (cur.sel[n]) delete cur.sel[n]; else cur.sel[n] = 1; return draw(); }
    if (a === "kall") { var all = kids(), on = all.every(function (k) { return cur.sel[k]; }); cur.sel = {}; if (!on) all.forEach(function (k) { cur.sel[k] = 1; }); return draw(); }
    if (a === "wsend") return tSend(Object.keys(cur.sel), null);
  }
  // 지우기는 같은 단추를 3초 안에 한 번 더 누르면(낡은 패드에서는 confirm 창이 막힐 때가 있어서)
  function confirmIn(b, txt) {
    if (b._sure && Date.now() - b._sure < 3000) return true;
    b._sure = Date.now(); b._old = b._old || b.textContent; b.textContent = "한 번 더 누르면 지워요";
    setTimeout(function () { if (b.isConnected) { b.textContent = b._old; b._sure = 0; } }, 3000);
    return false;
  }
  function noteOf(id) { return (notes() || []).filter(function (x) { return x.id === id; })[0] || {}; }
  function kids() {
    if (online()) return S.kids || [];
    var L = [], g = G();
    try { (g.D || []).forEach(function (h) { if (h.owner && !h.mine) L.push(h.owner); }); } catch (e) {}
    simNotes().forEach(function (x) { if (L.indexOf(x.n) < 0) L.push(x.n); });
    return L;
  }

  // 학생: 쪽지 보내기(하루 2개)
  function post() {
    var t = (cur.text || "").trim().slice(0, MAXLEN);
    if (!t || left() <= 0) return;
    var id = Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
    if (online()) {
      pend.push({ id: id, text: t, who: who() }); savePend();
      cur.sent = id; cur.msg = "";
      if (!send({ t: "mpost", id: id, text: t })) cur.msg = "인터넷이 다시 연결되면 보내져요";
      draw();
    } else {
      var L = simNotes(); L.push({ id: id, n: (window.NET && NET.name) || "나", t: t, at: Date.now(), rd: 0, re: 0 }); jput("plaza.mail.sim", L);
      simUse();
      cur.done = 1; draw();
    }
    sound("pop");
  }
  // 선생님: 답장 · 편지 쓰기
  function tSend(names, re) {
    var t = (cur.text || "").trim().slice(0, MAXLEN);
    names = names.filter(Boolean);
    if (!t || !names.length) return;
    if (online()) {
      cur.busy = 1; cur.msg = "보내는 중…";
      send({ t: "msend", names: names, text: t, re: re || "", coin: cur.rc | 0, gift: cur.rg | 0 });
    } else {
      var L = simIn(), now = Date.now(), o = re ? noteOf(re) : null;
      L.push(Object.assign({ id: now.toString(36), t: t, at: now, rd: 0 }, o && o.t ? { q: o.t } : {}, cur.rc ? { c: cur.rc } : {}, cur.rg ? { g: cur.rg } : {})); jput("plaza.mail.simIn", L.slice(-60));
      if (re) { var N = simNotes(); N.forEach(function (x) { if (x.id === re) { x.re = (x.re | 0) + 1; x.rd = 1; } }); jput("plaza.mail.sim", N); }
      cur.msg = names.length + "명에게 편지를 보냈어요 (시험판: 이 기기 학생 우체통으로)";
      cur.reply = null;
    }
    cur.text = ""; cur.rc = 0; cur.rg = 0;
    draw();
    sound("pop");
  }
  function tDel(id) {
    if (online()) { send({ t: "mdel", id: id }); if (S.notes) S.notes = S.notes.filter(function (x) { return x.id !== id; }); }
    else jput("plaza.mail.sim", simNotes().filter(function (x) { return x.id !== id; }));
    draw();
  }
  function tDelAll() {
    if (online()) { send({ t: "mdel", all: 1 }); if (S.notes) S.notes = S.notes.filter(function (x) { return !x.rd; }); }
    else jput("plaza.mail.sim", simNotes().filter(function (x) { return !x.rd; }));
    cur.msg = "읽은 쪽지를 지웠어요";
    draw();
  }

  function head(title, back) { return '<div class="h">' + (back ? '<button type="button" class="bk" data-a="back">← 편지함</button>' : "") + "<span>" + title + '</span><button type="button" class="x" data-a="x" aria-label="닫기">✕</button></div>'; }
  function box(btnA, btnT, ph, off) {
    var rw = btnA === "post" ? "" : '<div class="rw">🎁 함께 줄 선물' +
      '<span class="it">코인 <button type="button" data-a="rc" data-v="-1">−</button><span class="n">' + (cur.rc | 0) + '</span><button type="button" data-a="rc" data-v="1">+</button><button type="button" data-a="rc" data-v="5">+5</button></span>' +
      '<span class="it">선물 상자 <button type="button" data-a="rg" data-v="-1">−</button><span class="n">' + (cur.rg | 0) + '</span><button type="button" data-a="rg" data-v="1">+</button></span>' +
      "<small>받은 학생이 편지를 열 때 한 번만 알려 줘요. 선물이 없는 편지에는 아무것도 안 보이고, 받은 뒤에도 편지에 남지 않아요.</small></div>";
    return rw + '<textarea maxlength="' + MAXLEN + '" placeholder="' + esc(ph) + '">' + esc(cur.text) + "</textarea>" +
      '<div class="emo">' + EMO.map(function (e) { return '<button type="button" data-a="emo">' + e + "</button>"; }).join("") + "</div>" +
      '<div class="cnt">' + cur.text.length + " / " + MAXLEN + "</div>" +
      '<button type="button" class="go" data-a="' + btnA + '"' + (cur.text.trim() && !off ? "" : " disabled") + ">" + btnT + "</button>";
  }
  function draw() {
    if (!ov || !cur) return;
    var c = ov.querySelector("#mlCard"), h = "", focus = document.activeElement && document.activeElement.tagName === "TEXTAREA";
    if (cur.kind === "write") {
      h = head("✉️ 선생님께 편지");
      var lf = left();
      if (cur.done) h += '<div class="done"><div class="big">📮</div><p>선생님께 편지를 보냈어요!</p><small>선생님 답장은 우리 집 우체통으로 와요<br>오늘 남은 편지 ' + lf + "개</small></div>" + (lf > 0 ? '<button type="button" class="go" data-a="again">하나 더 쓰기</button>' : "");
      else if (cur.sent) h += '<div class="done"><div class="big">✉️</div><p>보내는 중…</p><small>' + esc(cur.msg) + "</small></div>";
      else if (lf <= 0) h += '<div class="done"><div class="big">🌙</div><p>오늘은 편지를 다 보냈어요</p><small>편지는 하루에 ' + DAY + "개까지 보낼 수 있어요. 내일 또 보내요!</small></div>";
      else h += '<div class="sub">선생님만 읽을 수 있어요. 오늘 남은 편지 <b>' + lf + "개</b></div>" + box("post", "📮 우체통에 넣기", "선생님께 하고 싶은 말") + '<div class="msg w">' + esc(cur.msg) + "</div>";
    } else if (cur.kind === "inbox") {
      var L = inList(), v = cur.view && (L || []).filter(function (x) { return x.id === cur.view; })[0];
      if (v) {
        h = head("💌 선생님 편지", true) + '<div class="paper"><span class="from">💌 선생님</span><span class="at">' + when(v.at) + '</span><div class="tx">' + esc(v.t) + "</div>" +
          (v.q ? '<div class="q">내가 보낸 편지: ' + esc(v.q) + "</div>" : "") + "</div>" +
          (cur.got && cur.got.id === v.id ? '<div class="gotr">🎁 선생님이 ' + esc(cur.got.t) + " 보내 주셨어요!</div>" : ""); // 이번에 열 때만(편지에 남지 않음)
      } else {
        h = head("📬 받은 편지함") + '<div class="sub">선생님이 보낸 편지예요. 나만 볼 수 있어요. 눌러서 읽어요.</div>';
        if (!L) h += '<div class="em">편지를 꺼내는 중…</div>';
        else if (!L.length) h += '<div class="em">아직 편지가 없어요.<br>광장 무대 옆 큰 우체통으로 선생님께 편지를 보내 보세요!</div>';
        else {
          h += '<div class="ls">';
          L.slice().reverse().forEach(function (x) {
            h += '<button type="button" class="env' + (x.rd ? "" : " new") + '" data-a="read" data-id="' + esc(x.id) + '"><span class="ic">' + (x.rd ? "📄" : "💌") + '</span><span class="bd"><span class="pv">' + esc(x.t) + "</span>" +
              '<span class="at">' + when(x.at) + (x.rd ? "" : ' <span class="tag">새 편지</span>') + "</span></span></button>";
          });
          h += "</div>";
        }
      }
    } else {
      var N = notes();
      h = head("📮 학생 쪽지") + '<div class="tb"><button type="button" data-a="tab" data-v="notes"' + (cur.tab === "notes" ? ' class="on"' : "") + ">받은 쪽지</button>" +
        '<button type="button" data-a="tab" data-v="write"' + (cur.tab === "write" ? ' class="on"' : "") + ">✉️ 학생에게 편지 쓰기</button></div>";
      if (cur.tab === "write") {
        var K = kids(), nk = Object.keys(cur.sel).length;
        h += '<div class="sub">편지를 받을 학생을 골라요. 그 학생의 집 우체통으로 가요(그 학생만 봐요).</div>';
        if (!K.length) h += '<div class="em">' + (online() && !S.kids ? "학생 목록을 불러오는 중…" : "아직 들어온 학생이 없어요") + "</div>";
        else {
          h += '<div class="kd"><button type="button" data-a="kall">모두</button>';
          K.forEach(function (n) { h += '<button type="button" data-a="kid" data-n="' + esc(n) + '"' + (cur.sel[n] ? ' class="on"' : "") + ">" + esc(n) + "</button>"; });
          h += "</div>" + box("wsend", "💌 " + (nk ? nk + "명에게 " : "") + "편지 보내기", "학생에게 쓸 편지", !nk);
        }
      } else if (!N) h += '<div class="em">쪽지를 불러오는 중…</div>';
      else if (!N.length) h += '<div class="em">아직 받은 쪽지가 없어요.</div>';
      else {
        h += '<div class="ls">';
        N.slice().reverse().forEach(function (x) {
          var isNew = !x.rd || (cur.seen && cur.seen[x.id]);
          h += '<div class="lt' + (isNew ? " new" : "") + '"><span class="who">' + esc(x.n) + (isNew ? '<span class="tag">새 쪽지</span>' : "") + (x.re ? '<span class="tag ok">답장함</span>' : "") + '</span><span class="at">' + when(x.at) + '</span><div class="tx">' + esc(x.t) + "</div>";
          if (cur.reply === x.id) h += '<div style="margin-top:8px">' + box("rsend", "💌 " + esc(x.n) + "에게 답장 보내기", esc(x.n) + "에게 쓸 답장") + '<div class="bt"><button type="button" class="del" data-a="cancel">그만 쓰기</button></div></div>';
          else h += '<div class="bt"><button type="button" data-a="reply" data-id="' + esc(x.id) + '">💌 답장</button><button type="button" class="del" data-a="del" data-id="' + esc(x.id) + '">지우기</button></div>';
          h += "</div>";
        });
        h += '</div><div class="bt"><button type="button" class="del" data-a="delall">🗑️ 읽은 쪽지 모두 지우기</button></div>';
        markNotes(N);
      }
      h += '<div class="msg">' + esc(cur.msg) + "</div>";
    }
    c.innerHTML = h;
    if (focus) { var ta = c.querySelector("textarea"); if (ta) { ta.focus(); ta.setSelectionRange(ta.value.length, ta.value.length); } }
  }
  // 편지는 눌러서 열 때 읽음으로(편지함에는 그대로 남음)
  function markOne(id) {
    var L = inList() || [], x = L.filter(function (y) { return y.id === id; })[0];
    var rw = !!(x && (x.c || x.g));
    if (!x || (x.rd && !rw)) return;
    if (online()) { send({ t: "mopen", id: id }); x.rd = 1; S.inUn = unread(L); } // 선물은 서버가 mgot으로 알려 줌
    else {
      var c = x.c | 0, g = x.g | 0, A = simIn();
      A.forEach(function (y) { if (y.id === id) { y.rd = 1; delete y.c; delete y.g; } }); jput("plaza.mail.simIn", A);
      if (rw) {
        if (c && window.PLAZA_COIN && PLAZA_COIN.setLocal) { var st = PLAZA_COIN.state(); PLAZA_COIN.setLocal({ c: st.c + c, p: st.p, g: st.g }); }
        gotReward(c, g, id);
      }
    }
  }
  // 선생님: 목록을 본 쪽지는 읽음으로(이번 창에서는 '새 쪽지' 표시를 남겨 둠)
  function markNotes(N) {
    cur.seen = cur.seen || {};
    var un = N.filter(function (x) { return !x.rd && !cur.seen[x.id]; });
    if (!un.length) return;
    un.forEach(function (x) { cur.seen[x.id] = 1; });
    if (online()) { un.forEach(function (x) { send({ t: "mread", id: x.id }); }); S.tUn = 0; }
    else { var A = simNotes(); A.forEach(function (x) { x.rd = 1; }); jput("plaza.mail.sim", A); }
  }
  function refresh() { if (ov && cur && !(document.activeElement && document.activeElement.tagName === "TEXTAREA")) draw(); }

  window.PLAZA_MAIL = { onCloud: onCloud, open: open, close: close, state: function () { return { S: S, cur: cur, btn: btn && !btn.hidden ? btn.dataset.k : "", pend: pend.length, left: left() }; } };
})();
