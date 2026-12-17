/* 우체통 쪽지 — 2026-12-17 선생님: "무대 왼쪽 앞 우체통에서 학생이 선생님에게 쪽지 · 선생님은 보고 답장 ·
 * 학생 집마다 작은 우체통 — 선생님이 보낸 편지는 거기로, 학생이 혼자 확인 · 학생끼리는 쪽지 못 주고받게"
 * - 학생: 큰 우체통(PLZ_MAILBOX.big) 가까이 → 「✉️ 선생님께 쪽지 쓰기」, 우리 집 근처 → 「📬 우리 집 우체통 (N)」
 *         선생님 편지가 오면 알림 + 우리 집 우체통 깃발·둥실 봉투(plaza_mail.js)
 * - 선생님: 선생님 줄(#tchBar)의 「📮 쪽지 N」(어디서나) · 큰 우체통 앞에서도 → 쪽지 목록 · 답장 · 학생에게 편지 쓰기(고른 학생만)
 * - 서버 편지(광장서버 mailMsg): 학생 mpost{id,text}·minbox·mopen{id} / 선생님 mlist·mread{id}·mdel{id}·msend{names,text,re}
 *   받는 것: hi.mailIn(학생 안 읽은 편지 수)·hi.mailNew(선생님 안 읽은 쪽지 수)·mnew·mlist·inbox·mpost(받았음)·msend·coins(학생 목록)
 * - 서버가 없는 시험판: 이 기기에만(plaza.mail.sim = 선생님이 받는 쪽지, plaza.mail.simIn = 학생 우체통)
 * 학생 → 학생은 길이 없음(서버도 학생 편지는 선생님에게만 보냄)
 * 시험 손잡이 window.PLAZA_MAIL: open(kind)·close·state()·onCloud
 */
(function () {
  "use strict";
  if (window.PLAZA_MAIL) return;
  var MAXLEN = 200;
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

  // ---------- 상태 ----------
  var S = {
    inbox: null, // 학생: 선생님 편지 [{id,t,at,rd,q}]
    inUn: 0, // 학생: 안 읽은 편지 수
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
        { id: "ex1", n: "하늘", t: "선생님 오늘 체육 시간 너무 재밌었어요! 내일도 피구 해요~", at: now - 3600e3, rd: 0, re: 0 },
        { id: "ex2", n: "도윤", t: "요리사 게임 3장이 너무 어려워요 ㅠㅠ 힌트 주세요!", at: now - 600e3, rd: 0, re: 0 },
      ];
      jput("plaza.mail.sim", L);
    }
    return L;
  }
  function simIn() { var L = jget("plaza.mail.simIn", []); return Array.isArray(L) ? L : []; }
  function unread(L) { return (L || []).filter(function (x) { return !x.rd; }).length; }

  // ---------- 서버 편지 ----------
  function onCloud(m) {
    if (!m || typeof m.t !== "string") return;
    switch (m.t) {
      case "hi":
        S.inbox = null; S.notes = null;
        S.inUn = m.mailIn | 0;
        S.tUn = m.mailNew | 0;
        if (m.role === "student") { pend.forEach(function (p) { if (p.who === who()) send({ t: "mpost", id: p.id, text: p.text }); }); if (S.inUn) send({ t: "minbox" }); }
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
        if (m.ok) { pend = pend.filter(function (p) { return p.id !== m.id; }); savePend(); if (cur && cur.kind === "write" && cur.sent === m.id) { cur.done = 1; draw(); } }
        else if (m.wait && cur && cur.kind === "write" && cur.sent === m.id) { pend = pend.filter(function (p) { return p.id !== m.id; }); savePend(); cur.sent = null; cur.msg = "쪽지는 15초에 하나씩 보낼 수 있어요. 조금 뒤에 다시 보내요."; draw(); }
        return;
      case "msend":
        if (cur && cur.busy) { cur.busy = 0; cur.msg = (m.ok | 0) + "명에게 편지를 보냈어요"; cur.reply = null; cur.writeTo = null; draw(); }
        return;
      case "coins":
        if (Array.isArray(m.list)) { S.kids = m.list.map(function (s) { return s.name; }).filter(Boolean); if (cur && cur.kind === "teacher") draw(); }
        return;
    }
  }

  // ---------- 단추 ----------
  var css = document.createElement("style");
  css.textContent =
    "#mailBtn{position:fixed;z-index:5;border:0;border-radius:999px;padding:7px 12px;font:900 14px/1 sans-serif;font-family:inherit;color:#b72f3c;background:rgba(255,255,255,.95);box-shadow:0 2px 8px rgba(30,60,100,.18);cursor:pointer;white-space:nowrap}" +
    "#mailBtn[hidden]{display:none}#mailBtn:active{transform:scale(.94)}#mailBtn b{display:inline-block;min-width:18px;margin-left:5px;padding:2px 5px;border-radius:9px;background:#e8434f;color:#fff;font-size:12px}" +
    "#tchMail{background:linear-gradient(#ff6b7a,#e8434f)!important;color:#fff}#tchMail b{display:inline-block;margin-left:4px;padding:1px 6px;border-radius:9px;background:#fff;color:#e8434f;font-size:12px}" +
    "#mlOv{position:fixed;inset:0;z-index:60;display:flex;align-items:flex-start;justify-content:center;overflow:auto;background:rgba(30,20,40,.45);font-family:inherit}" +
    "#mlCard{margin:auto 0;background:#fffaf2;border-radius:22px;padding:14px 16px 16px;width:min(560px,94vw);box-shadow:0 10px 30px rgba(0,0,0,.3);color:#4a2f18}" +
    "#mlCard .h{display:flex;align-items:center;justify-content:space-between;font-size:20px;font-weight:900;gap:8px}#mlCard .x{flex:none;border:0;background:#f1e6d8;border-radius:50%;width:36px;height:36px;font-size:18px;font-weight:900;cursor:pointer;color:#7a5a3a}" +
    "#mlCard .sub{font-size:13px;font-weight:800;color:#8a6a4a;margin:4px 2px 10px}" +
    "#mlCard textarea{display:block;box-sizing:border-box;width:100%;min-height:118px;resize:vertical;border:3px solid #f0d9c2;border-radius:14px;padding:10px 12px;font:700 17px/1.45 inherit;font-family:inherit;color:#4a2f18;background:#fff url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='10' height='29'%3E%3Cpath d='M0 28.5h10' stroke='%23f5e3cf'/%3E%3C/svg%3E\") 0 9px repeat;outline:none}" +
    "#mlCard textarea:focus{border-color:#ff8a8a}" +
    "#mlCard .cnt{text-align:right;font-size:12px;font-weight:800;color:#a08a74;margin:3px 4px 0}" +
    "#mlCard .go{display:block;width:100%;margin-top:10px;border:0;border-radius:999px;padding:13px;font:900 18px inherit;font-family:inherit;color:#fff;background:linear-gradient(#ff7b86,#e8434f);box-shadow:0 4px 0 #b72f3c;cursor:pointer}" +
    "#mlCard .go[disabled]{background:#cfc4b8;box-shadow:0 4px 0 #a99b8b;cursor:default}#mlCard .go:active:not([disabled]){transform:translateY(3px);box-shadow:0 1px 0 #b72f3c}" +
    "#mlCard .msg{text-align:center;font-size:14px;font-weight:800;color:#2f9e44;min-height:18px;margin-top:8px}#mlCard .msg.w{color:#c25b00}" +
    "#mlCard .done{text-align:center;padding:16px 4px 6px}#mlCard .done .big{font-size:54px;line-height:1}#mlCard .done p{font-size:18px;font-weight:900;margin:10px 0 4px}#mlCard .done small{font-size:14px;font-weight:800;color:#8a6a4a}" +
    "#mlCard .ls{display:flex;flex-direction:column;gap:9px;max-height:min(62vh,520px);overflow:auto;padding:2px}" +
    "#mlCard .lt{position:relative;background:#fff;border-radius:14px;padding:10px 12px;box-shadow:0 1px 0 #ead9c4,0 0 0 2px #f3e6d6 inset}" +
    "#mlCard .lt.new{box-shadow:0 0 0 3px #ff8a8a inset}#mlCard .lt .who{font-size:14px;font-weight:900;color:#b72f3c}#mlCard .lt .at{float:right;font-size:12px;font-weight:800;color:#a08a74}" +
    "#mlCard .lt .tx{font-size:16px;font-weight:700;line-height:1.45;white-space:pre-wrap;word-break:break-word;margin-top:4px}" +
    "#mlCard .lt .q{font-size:13px;font-weight:700;color:#8a7a6a;background:#f7efe5;border-radius:10px;padding:6px 9px;margin-top:6px;white-space:pre-wrap;word-break:break-word}" +
    "#mlCard .lt .tag{display:inline-block;margin-left:6px;font-size:11px;font-weight:900;color:#fff;background:#e8434f;border-radius:8px;padding:1px 6px;vertical-align:1px}#mlCard .lt .tag.ok{background:#40a35a}" +
    "#mlCard .lt .bt{display:flex;gap:6px;margin-top:8px}#mlCard .lt .bt button,#mlCard .tb button{border:0;border-radius:999px;padding:8px 13px;font:900 14px inherit;font-family:inherit;cursor:pointer;background:#ffe3e5;color:#b72f3c}" +
    "#mlCard .lt .bt button.del{background:#f1e6d8;color:#7a5a3a}#mlCard .tb{display:flex;gap:6px;margin-bottom:10px}#mlCard .tb button.on{background:#e8434f;color:#fff}" +
    "#mlCard .em{text-align:center;padding:26px 6px;font-size:15px;font-weight:800;color:#8a7a6a}" +
    "#mlCard .kd{display:flex;flex-wrap:wrap;gap:6px;margin:4px 0 10px}#mlCard .kd button{border:0;border-radius:999px;padding:8px 12px;font:900 14px inherit;font-family:inherit;cursor:pointer;background:#f3eadf;color:#6a5340}#mlCard .kd button.on{background:#e8434f;color:#fff}";
  document.head.appendChild(css);

  var btn = null, tBtn = null, ov = null, cur = null;
  function near(p, r) { var g = G(), Y = g && g.Y; return !!(p && Y && !Y.hidden && Math.hypot(Y.x - p.x, Y.z - p.z) < r); }
  function inVillage() { var g = G(); return !!(g && g.S && (!g.S.loc || g.S.loc === "village")); }
  function myHouse() { var g = G(); if (!g || !g.D) return -1; for (var k = 0; k < g.D.length; k++) if (g.D[k].mine) return k; return -1; }
  function what() { // 지금 띄울 단추: "write" | "inbox" | "teacher" | ""
    var g = G(), go = window.PLAZA_GO_CENTER && PLAZA_GO_CENTER.el, MB = window.PLZ_MAILBOX && PLZ_MAILBOX.big;
    if (!g || !go || go.hidden || !go.getClientRects().length || !inVillage() || ov) return "";
    if (MB && near(MB, MB.r)) return isT() ? "teacher" : "write";
    if (isT()) return "";
    var k = myHouse(), sp = window.PLZ_MAILBOX && PLZ_MAILBOX.spots()[k];
    if (k >= 0 && (near(sp, 3.2) || near(g.D[k], 8))) return "inbox";
    return "";
  }
  function place() {
    var go = window.PLAZA_GO_CENTER && PLAZA_GO_CENTER.el, sb = document.getElementById("signBtn");
    if (!btn || !go) return;
    var r = sb && !sb.hidden && sb.getClientRects().length ? sb.getBoundingClientRect() : go.getBoundingClientRect();
    btn.style.left = Math.round(r.right + 6) + "px";
    btn.style.top = Math.round(r.top) + "px";
  }
  function guard(el) {
    ["pointerdown", "pointerup", "touchstart", "touchend", "mousedown", "mouseup"].forEach(function (t) { el.addEventListener(t, function (e) { e.stopPropagation(); }, { passive: true }); });
  }
  var lastKey = "", built = 0, lastFlag = null, t0 = performance.now();
  function tick() {
    var g = G();
    if (!g) return;
    if (!built && g.D && g.D.length && window.PLZ_MAILBOX) built = PLZ_MAILBOX.houses(g.D) ? 1 : 0;
    // 내 집 우체통 깃발(학생, 안 읽은 편지가 있을 때)
    var inUn = online() ? S.inUn : unread(simIn());
    var fk = !isT() && inUn > 0 ? myHouse() : -1, fkey = fk + "|" + (fk >= 0);
    if (fkey !== lastFlag && window.PLZ_MAILBOX) { lastFlag = fkey; var mh = myHouse(); if (mh >= 0) PLZ_MAILBOX.flag(mh, fk >= 0); }
    // 단추
    var w = what(), n = w === "inbox" ? inUn : w === "teacher" ? tUnread() : 0;
    var key = w + "|" + n;
    if (key !== lastKey) {
      lastKey = key;
      if (w && !btn) { btn = document.createElement("button"); btn.type = "button"; btn.id = "mailBtn"; btn.className = "ui"; guard(btn); btn.addEventListener("click", function (e) { e.preventDefault(); e.stopPropagation(); open(btn.dataset.k); }); document.body.appendChild(btn); }
      if (btn) {
        btn.hidden = !w;
        btn.dataset.k = w;
        btn.innerHTML = w === "write" ? "✉️ 선생님께 쪽지 쓰기" : w === "inbox" ? "📬 우리 집 우체통" + (n ? "<b>" + n + "</b>" : "") : w === "teacher" ? "📮 학생 쪽지 보기" + (n ? "<b>" + n + "</b>" : "") : "";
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
  function tUnread() { return online() ? S.tUn : unread(simNotes()); }
  setInterval(tick, 300);
  (function loop() { requestAnimationFrame(loop); if (window.PLZ_MAILBOX) PLZ_MAILBOX.tick((performance.now() - t0) / 1000); })();

  // ---------- 창 ----------
  function open(kind) {
    if (!kind) return;
    close();
    cur = { kind: kind, text: "", msg: "", tab: "notes", sel: {} };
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
  function close() { if (ov && ov.parentNode) ov.parentNode.removeChild(ov); ov = null; cur = null; lastKey = ""; }
  function onInput(e) {
    if (!cur || e.target.tagName !== "TEXTAREA") return;
    cur.text = e.target.value.slice(0, MAXLEN);
    var c = ov.querySelector(".cnt"); if (c) c.textContent = cur.text.length + " / " + MAXLEN;
    var g = ov.querySelector(".go[data-a=post],.go[data-a=rsend],.go[data-a=wsend]");
    if (g) g.disabled = !cur.text.trim() || (cur.writeTo && !Object.keys(cur.sel).length && g.getAttribute("data-a") === "wsend");
  }
  function onClick(e) {
    var b = e.target.closest && e.target.closest("button");
    if (!b || !cur) return;
    var a = b.getAttribute("data-a"), id = b.getAttribute("data-id");
    if (a === "x") return close();
    if (a === "post") return post();
    if (a === "again") { cur.done = 0; cur.sent = null; cur.text = ""; cur.msg = ""; return draw(); }
    if (a === "tab") { cur.tab = b.getAttribute("data-v"); cur.reply = null; cur.writeTo = cur.tab === "write" ? 1 : null; cur.text = ""; cur.msg = ""; return draw(); }
    if (a === "reply") { cur.reply = id; cur.text = ""; cur.msg = ""; draw(); var ta = ov.querySelector("textarea"); if (ta) ta.focus(); return; }
    if (a === "cancel") { cur.reply = null; cur.text = ""; return draw(); }
    if (a === "rsend") return tSend([noteOf(cur.reply).n], cur.reply);
    if (a === "del") { if (!confirm("이 쪽지를 지울까요?")) return; return tDel(id); }
    if (a === "kid") { var n = b.getAttribute("data-n"); if (cur.sel[n]) delete cur.sel[n]; else cur.sel[n] = 1; return draw(); }
    if (a === "kall") { var all = kids(), on = all.every(function (k) { return cur.sel[k]; }); cur.sel = {}; if (!on) all.forEach(function (k) { cur.sel[k] = 1; }); return draw(); }
    if (a === "wsend") return tSend(Object.keys(cur.sel), null);
  }
  function noteOf(id) { return (notes() || []).filter(function (x) { return x.id === id; })[0] || {}; }
  function notes() { return online() ? S.notes : simNotes(); }
  function kids() {
    if (online()) return S.kids || [];
    var L = [], g = G();
    try { (g.D || []).forEach(function (h) { if (h.owner && !h.mine) L.push(h.owner); }); } catch (e) {}
    simNotes().forEach(function (x) { if (L.indexOf(x.n) < 0) L.push(x.n); });
    return L;
  }

  // 학생: 쪽지 보내기
  function post() {
    var t = (cur.text || "").trim().slice(0, MAXLEN);
    if (!t) return;
    var id = Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
    if (online()) {
      pend.push({ id: id, text: t, who: who() }); savePend();
      cur.sent = id; cur.msg = "";
      if (!send({ t: "mpost", id: id, text: t })) cur.msg = "인터넷이 다시 연결되면 보내져요";
      draw();
    } else {
      var L = simNotes(); L.push({ id: id, n: (window.NET && NET.name) || "나", t: t, at: Date.now(), rd: 0, re: 0 }); jput("plaza.mail.sim", L);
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
      send({ t: "msend", names: names, text: t, re: re || "" });
    } else {
      var L = simIn(), now = Date.now(), o = re ? noteOf(re) : null;
      L.push(Object.assign({ id: now.toString(36), t: t, at: now, rd: 0 }, o && o.t ? { q: o.t } : {})); jput("plaza.mail.simIn", L.slice(-60));
      if (re) { var N = simNotes(); N.forEach(function (x) { if (x.id === re) { x.re = (x.re | 0) + 1; x.rd = 1; } }); jput("plaza.mail.sim", N); }
      cur.msg = names.length + "명에게 편지를 보냈어요 (시험판: 이 기기 학생 우체통으로)";
      cur.reply = null;
    }
    cur.text = "";
    draw();
    sound("pop");
  }
  function tDel(id) {
    if (online()) send({ t: "mdel", id: id });
    else jput("plaza.mail.sim", simNotes().filter(function (x) { return x.id !== id; }));
    if (online() && S.notes) S.notes = S.notes.filter(function (x) { return x.id !== id; });
    draw();
  }

  function head(title) { return '<div class="h"><span>' + title + '</span><button type="button" class="x" data-a="x" aria-label="닫기">✕</button></div>'; }
  function box(btnA, btnT, ph) {
    return '<textarea maxlength="' + MAXLEN + '" placeholder="' + esc(ph) + '">' + esc(cur.text) + '</textarea><div class="cnt">' + cur.text.length + " / " + MAXLEN + "</div>" +
      '<button type="button" class="go" data-a="' + btnA + '"' + (cur.text.trim() ? "" : " disabled") + ">" + btnT + "</button>";
  }
  function draw() {
    if (!ov || !cur) return;
    var c = ov.querySelector("#mlCard"), h = "", focus = document.activeElement && document.activeElement.tagName === "TEXTAREA";
    if (cur.kind === "write") {
      h = head("✉️ 선생님께 쪽지");
      if (cur.done) h += '<div class="done"><div class="big">📮</div><p>선생님께 쪽지를 보냈어요!</p><small>선생님 답장은 우리 집 우체통으로 와요</small></div><button type="button" class="go" data-a="again">쪽지 하나 더 쓰기</button>';
      else if (cur.sent) h += '<div class="done"><div class="big">✉️</div><p>보내는 중…</p><small>' + esc(cur.msg) + "</small></div>";
      else h += '<div class="sub">선생님만 읽을 수 있어요. 하고 싶은 말을 적어 보세요.</div>' + box("post", "📮 우체통에 넣기", "선생님께 하고 싶은 말") + '<div class="msg w">' + esc(cur.msg) + "</div>";
    } else if (cur.kind === "inbox") {
      var L = online() ? S.inbox : simIn();
      h = head("📬 우리 집 우체통") + '<div class="sub">선생님이 보낸 편지예요. 나만 볼 수 있어요.</div>';
      if (!L) h += '<div class="em">편지를 꺼내는 중…</div>';
      else if (!L.length) h += '<div class="em">아직 편지가 없어요.<br>광장 무대 옆 큰 우체통으로 선생님께 쪽지를 보내 보세요!</div>';
      else {
        h += '<div class="ls">';
        L.slice().reverse().forEach(function (x) {
          h += '<div class="lt' + (x.rd ? "" : " new") + '"><span class="who">💌 선생님' + (x.rd ? "" : '<span class="tag">새 편지</span>') + '</span><span class="at">' + when(x.at) + '</span><div class="tx">' + esc(x.t) + "</div>" +
            (x.q ? '<div class="q">내가 보낸 쪽지: ' + esc(x.q) + "</div>" : "") + "</div>";
        });
        h += "</div>";
        markRead(L);
      }
    } else {
      var N = notes();
      h = head("📮 학생 쪽지") + '<div class="tb"><button type="button" data-a="tab" data-v="notes"' + (cur.tab === "notes" ? ' class="on"' : "") + ">받은 쪽지</button>" +
        '<button type="button" data-a="tab" data-v="write"' + (cur.tab === "write" ? ' class="on"' : "") + ">✉️ 학생에게 편지 쓰기</button></div>";
      if (cur.tab === "write") {
        var K = kids();
        h += '<div class="sub">편지를 받을 학생을 골라요. 고른 학생의 집 우체통으로 가요(그 학생만 봐요).</div>';
        if (!K.length) h += '<div class="em">' + (online() && !S.kids ? "학생 목록을 불러오는 중…" : "아직 들어온 학생이 없어요") + "</div>";
        else {
          h += '<div class="kd"><button type="button" data-a="kall">모두</button>';
          K.forEach(function (n) { h += '<button type="button" data-a="kid" data-n="' + esc(n) + '"' + (cur.sel[n] ? ' class="on"' : "") + ">" + esc(n) + "</button>"; });
          h += "</div>" + box("wsend", "💌 " + (Object.keys(cur.sel).length || "") + (Object.keys(cur.sel).length ? "명에게 " : "") + "편지 보내기", "학생에게 쓸 편지");
          if (!Object.keys(cur.sel).length) h = h.replace('data-a="wsend">', 'data-a="wsend" disabled>');
        }
      } else if (!N) h += '<div class="em">쪽지를 불러오는 중…</div>';
      else if (!N.length) h += '<div class="em">아직 받은 쪽지가 없어요.</div>';
      else {
        h += '<div class="ls">';
        N.slice().reverse().forEach(function (x) {
          h += '<div class="lt' + (x.rd ? "" : " new") + '"><span class="who">' + esc(x.n) + (x.rd ? "" : '<span class="tag">새 쪽지</span>') + (x.re ? '<span class="tag ok">답장함</span>' : "") + '</span><span class="at">' + when(x.at) + '</span><div class="tx">' + esc(x.t) + "</div>";
          if (cur.reply === x.id) h += '<div style="margin-top:8px">' + box("rsend", "💌 " + esc(x.n) + "에게 답장 보내기", esc(x.n) + "에게 쓸 답장") + '<div class="bt"><button type="button" class="del" data-a="cancel">그만 쓰기</button></div></div>';
          else h += '<div class="bt"><button type="button" data-a="reply" data-id="' + esc(x.id) + '">💌 답장</button><button type="button" class="del" data-a="del" data-id="' + esc(x.id) + '">지우기</button></div>';
          h += "</div>";
        });
        h += "</div>";
        markNotes(N);
      }
      h += '<div class="msg">' + esc(cur.msg) + "</div>";
    }
    c.innerHTML = h;
    if (focus) { var ta = c.querySelector("textarea"); if (ta) { ta.focus(); ta.setSelectionRange(ta.value.length, ta.value.length); } }
  }
  // 열어 본 편지·쪽지는 읽음으로(새 표시는 이번 창에서는 남겨 둠)
  function markRead(L) {
    var un = L.filter(function (x) { return !x.rd; });
    if (!un.length) return;
    if (online()) { un.forEach(function (x) { send({ t: "mopen", id: x.id }); }); S.inUn = 0; }
    else { var A = simIn(); A.forEach(function (x) { x.rd = 1; }); jput("plaza.mail.simIn", A); }
  }
  function markNotes(N) {
    var un = N.filter(function (x) { return !x.rd; });
    if (!un.length || cur.marked) return;
    cur.marked = 1;
    if (online()) { un.forEach(function (x) { send({ t: "mread", id: x.id }); }); S.tUn = 0; }
    else { var A = simNotes(); A.forEach(function (x) { x.rd = 1; }); jput("plaza.mail.sim", A); }
  }
  function refresh() { if (ov && cur && !(document.activeElement && document.activeElement.tagName === "TEXTAREA")) draw(); }

  window.PLAZA_MAIL = { onCloud: onCloud, open: open, close: close, state: function () { return { S: S, cur: cur, btn: btn && !btn.hidden ? btn.dataset.k : "", pend: pend.length }; } };
})();
