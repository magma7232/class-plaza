/* 학생 명단 관리(2026-12-06 선생님: "실수로 홍길동이라는 이름으로 들어오면 그 이름의 집이 영구히 남더라 →
 * 학생을 지우면 정보가 아예 지워지고 집은 원래 빈집으로, 전학생이 오면 내가 추가할 수도 있게")
 *
 * 선생님 기기(서버 반 ?teacher&room=…)에서만: 선생님 판 「👥 학생 명단」 → 창 하나.
 *  - 학생 목록: 지금 들어와 있음(초록 점) · 집 번호 · 코인 · 아직 안 들어온 전학생
 *  - 학생을 누르면: 이름 고치기 · 집 바꾸기 · 지우기(정말 지울까요? → 휴지통, 7일 동안 「되돌리기」)
 *  - 전학생 추가(집이 바로 생김) · 명단에 있는 이름만 들어오기(켜면 처음 보는 이름은 "선생님께 이름을 확인해요")
 * 서버 편지(광장서버 src/index.js 「학생 명단」): rlist·rdel·rundo·radd·rren·rswap·ronly → {t:'roster', list, only, trash, did}
 * 옛 서버는 모르는 편지라 답이 없음 → 창에 「서버를 새로 올려야 쓸 수 있어요」. 서버 없는 시험판 광장에는 단추가 없어요(net.js가 선생님 판을 만들 때만 불러요)
 */
(function () {
  if (window.PLAZA_ROSTER) return;
  var D = null; // 서버가 준 명단 {list, only, trash, houses, keep}
  var ov = null, sel = null, mode = "", dlg = null, toast = null, toastT = 0, pollT = 0, waitT = 0, reqN = 0, busy = "", msg = "", msgErr = false, showTrash = false, swapA = null;
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  function send(o) { try { return window.NET && NET.cloud && NET.cloud.send(o); } catch (e) { return false; } }
  function josa(n, a, b) { var c = String(n).charCodeAt(String(n).length - 1); return c >= 0xac00 && c <= 0xd7a3 && (c - 0xac00) % 28 ? a : b; }
  function coin() { return '<i class="pcoin"></i>'; }

  var css = document.createElement("style");
  css.textContent =
    "#rsOv{position:fixed;left:0;top:0;right:0;bottom:0;z-index:2147482000;display:flex;align-items:center;justify-content:center;background:rgba(24,30,58,.5);padding:10px;box-sizing:border-box;font-family:inherit}" +
    "#rsOv *{box-sizing:border-box}" +
    "#rsCard{position:relative;width:920px;max-width:100%;height:100%;max-height:760px;display:flex;flex-direction:column;background:#fff;border-radius:22px;padding:14px 16px 12px;box-shadow:0 14px 40px rgba(0,0,0,.3);color:#2b3a4f;overflow:hidden}" +
    "#rsCard button{font-family:inherit;cursor:pointer;touch-action:manipulation;border:0;height:auto;min-width:0;flex:none;-webkit-appearance:none}" +
    "#rsCard .rH{display:flex;align-items:center;gap:10px}#rsCard .rH b{font-size:24px;font-weight:900;color:#3b2a00;white-space:nowrap}" +
    "#rsCard .rSum{flex:1;font-size:16px;font-weight:800;color:#5a6b80;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}" +
    "#rsCard .rX{width:46px;height:46px;border-radius:50%;background:#eef1f5;font-size:20px;font-weight:900;color:#3d4d61;padding:0}" +
    "#rsCard .rBar{display:flex;flex-wrap:wrap;align-items:center;gap:10px;margin:10px 0 8px}" +
    "#rsCard .rAdd{background:#2fb35c;color:#fff;border-radius:14px;padding:12px 18px;font-size:18px;font-weight:900;box-shadow:0 3px 0 #23914a}" +
    "#rsCard .rOnly{display:flex;align-items:center;gap:10px;background:#f3f6fa;border-radius:14px;padding:8px 10px 8px 14px;font-size:16px;font-weight:800;color:#3d4d61;text-align:left;line-height:1.25}" +
    "#rsCard .rOnly small{display:block;font-size:13px;font-weight:700;color:#7a8a9c}" +
    "#rsCard .rSw{flex:none;width:58px;height:32px;border-radius:999px;background:#c9d2dc;position:relative;transition:background .15s}" +
    "#rsCard .rSw::after{content:'';position:absolute;left:4px;top:4px;width:24px;height:24px;border-radius:50%;background:#fff;box-shadow:0 1px 3px rgba(0,0,0,.25);transition:left .15s}" +
    "#rsCard .rOnly.on .rSw{background:#2f8cff}#rsCard .rOnly.on .rSw::after{left:30px}" +
    "#rsCard .rTip{font-size:14px;font-weight:700;color:#7a8a9c;margin:0 2px 6px}" +
    "#rsCard .rL{flex:1;min-height:90px;overflow:auto;-webkit-overflow-scrolling:touch;touch-action:pan-y;display:grid;grid-template-columns:repeat(auto-fill,minmax(176px,1fr));gap:8px;align-content:start;padding:2px 2px 6px}" +
    "#rsCard .rS{position:relative;border:3px solid #e3e8f0;background:#f8fafc;border-radius:16px;padding:9px 10px 8px;text-align:left;color:#2b3a4f;min-height:66px}" +
    "#rsCard .rS b{display:block;font-size:19px;font-weight:900;line-height:1.2;word-break:keep-all;overflow-wrap:anywhere;padding-right:4px}" +
    "#rsCard .rS small{display:block;font-size:14px;font-weight:700;color:#6a7a90;margin-top:3px}" +
    "#rsCard .rS .dot{display:inline-block;width:11px;height:11px;border-radius:50%;background:#ced4da;margin-right:6px;vertical-align:2px}#rsCard .rS .dot.y{background:#40c057;box-shadow:0 0 0 3px rgba(64,192,87,.22)}" +
    "#rsCard .rS .tag{display:inline-block;font-size:12px;font-weight:900;color:#1c7ed6;background:#e7f1ff;border-radius:999px;padding:1px 8px;margin-left:4px;vertical-align:1px}" +
    "#rsCard .rS.on{border-color:#ff9f1c;background:#fff4e0;box-shadow:0 3px 0 #ffd7a0}" +
    "#rsCard .rS.sw{border-style:dashed;border-color:#7048e8}#rsCard .rS.swA{border-color:#7048e8;background:#f1ecff}" +
    "#rsCard .rEmpty{grid-column:1/-1;font-size:17px;font-weight:800;color:#6a7a90;padding:16px 6px;text-align:center}" +
    "#rsCard .rAct{display:flex;align-items:center;gap:8px;flex-wrap:wrap;border-top:2px solid #eef1f5;padding-top:10px;margin-top:4px;min-height:60px}" +
    "#rsCard .rAct .who{flex:1;min-width:150px;font-size:19px;font-weight:900;color:#3b2a00;line-height:1.25}#rsCard .rAct .who small{display:block;font-size:14px;font-weight:700;color:#7a8a9c}" +
    "#rsCard .rAct button{border-radius:14px;padding:12px 15px;font-size:17px;font-weight:900;background:#eef3f8;color:#34465e}" +
    "#rsCard .rAct button.del{background:#ffe3e3;color:#c92a2a}#rsCard .rAct button.ren{background:#e7f1ff;color:#1c6fd6}#rsCard .rAct button.swp{background:#f1ecff;color:#5f3dc4}" +
    "#rsCard .rAct .hint{flex:1;font-size:16px;font-weight:800;color:#7a8a9c}" +
    "#rsCard .rTr{margin-top:6px;border-radius:14px;background:#f8f9fb}" +
    "#rsCard .rTrH{width:100%;display:flex;align-items:center;gap:8px;background:none;padding:9px 12px;font-size:16px;font-weight:900;color:#5a6b80;text-align:left}#rsCard .rTrH span{flex:1}" +
    "#rsCard .rTrL{display:flex;flex-wrap:wrap;gap:8px;padding:0 10px 10px;max-height:118px;overflow:auto;touch-action:pan-y}" +
    "#rsCard .rTi{display:flex;align-items:center;gap:8px;background:#fff;border:2px solid #e3e8f0;border-radius:12px;padding:5px 6px 5px 12px;font-size:16px;font-weight:800}" +
    "#rsCard .rTi small{font-size:13px;color:#7a8a9c;font-weight:700}#rsCard .rTi button{background:#fff4e0;color:#b35c00;border-radius:10px;padding:8px 12px;font-size:15px;font-weight:900}" +
    "#rsCard .rMsg{font-size:15px;font-weight:800;color:#2f9e44;min-height:20px;margin:6px 2px 0}#rsCard .rMsg.err{color:#d6336c}" +
    // 묻는 창(지우기·추가·이름 고치기·집 바꾸기): 카드 위쪽에(패드 자판이 아래 절반을 가려도 보이게)
    "#rsCard .rDim{position:absolute;left:0;top:0;right:0;bottom:0;background:rgba(255,255,255,.72);display:flex;align-items:flex-start;justify-content:center;padding:18px 12px;z-index:2}" +
    "#rsCard .rDlg{width:520px;max-width:100%;background:#fff;border-radius:20px;padding:18px 18px 16px;box-shadow:0 10px 34px rgba(30,45,70,.28);border:3px solid #ffd7a0;text-align:center}" +
    "#rsCard .rDlg.red{border-color:#ffc9c9}#rsCard .rDlg h4{margin:0 0 6px;font-size:23px;font-weight:900;color:#3b2a00}" +
    "#rsCard .rDlg p{margin:0 0 12px;font-size:16px;font-weight:700;color:#5a6b80;line-height:1.5}#rsCard .rDlg p b{color:#c92a2a}" +
    "#rsCard .rDlg input{width:100%;border:3px solid #dbe4ee;border-radius:14px;padding:12px 14px;font-size:21px;font-weight:900;text-align:center;font-family:inherit;color:#2b3a4f;-webkit-user-select:text;user-select:text;margin-bottom:6px}" +
    "#rsCard .rDlg input:focus{border-color:#2f8cff;outline:none}" +
    "#rsCard .rDlg .err{color:#d6336c;font-size:15px;font-weight:800;min-height:20px;margin-bottom:6px}" +
    "#rsCard .rDlg .bt{display:flex;gap:10px;justify-content:center}#rsCard .rDlg .bt button{flex:1;max-width:220px;border-radius:999px;padding:14px 10px;font-size:19px;font-weight:900;background:#eef1f5;color:#3d4d61}" +
    "#rsCard .rDlg .bt button.go{background:#2f8cff;color:#fff;box-shadow:0 3px 0 #1c6fd6}#rsCard .rDlg .bt button.go.red{background:#e03131;box-shadow:0 3px 0 #b02525}#rsCard .rDlg .bt button[disabled]{opacity:.5}" +
    // 지운 뒤 잠깐: 「되돌리기」
    "#rsCard .rToast{position:absolute;left:50%;bottom:78px;transform:translateX(-50%);display:flex;align-items:center;gap:12px;background:#2b3a4f;color:#fff;border-radius:999px;padding:8px 8px 8px 18px;font-size:16px;font-weight:800;box-shadow:0 6px 18px rgba(0,0,0,.25);z-index:3;max-width:94%;white-space:nowrap}" +
    "#rsCard .rToast button{background:#ffd43b;color:#3b2a00;border-radius:999px;padding:9px 16px;font-size:16px;font-weight:900}" +
    "#rosterSec .pb small{font-size:12px}" +
    "@media (max-height:640px){#rsCard{padding:10px 12px 8px}#rsCard .rH b{font-size:21px}#rsCard .rBar{margin:6px 0 4px}#rsCard .rAdd{padding:10px 14px;font-size:17px}#rsCard .rS{min-height:58px;padding:7px 9px 6px}#rsCard .rS b{font-size:18px}#rsCard .rAct{padding-top:6px;min-height:52px}#rsCard .rAct button{padding:10px 12px}#rsCard .rTip{display:none}#rsCard .rDim{padding:8px 10px}#rsCard .rDlg{padding:12px 14px 12px}#rsCard .rDlg h4{font-size:21px}#rsCard .rDlg p{margin-bottom:8px}#rsCard .rToast{bottom:64px}}";
  document.head.appendChild(css);

  // ---------------- 선생님 판의 단추(net.js 선생님 판이 만들어진 뒤 불러요)
  function addButton() {
    var panel = document.getElementById("panel");
    if (!panel || document.getElementById("rosterSec")) return;
    var sec = document.createElement("div");
    sec.id = "rosterSec";
    sec.innerHTML = '<h3>👥 학생 명단</h3><div class="pg"><button class="pb wide" id="npRoster">👥 학생 명단 관리<small>전학생 추가 · 이름 고치기 · 지우기</small></button></div>';
    var box = document.getElementById("netPanel");
    if (box && box.parentNode === panel) panel.insertBefore(sec, box);
    else panel.appendChild(sec);
    sec.querySelector("#npRoster").onclick = function () { open(); };
  }

  // ---------------- 창
  function open() {
    if (ov) return;
    ov = document.createElement("div");
    ov.id = "rsOv";
    ov.innerHTML = '<div id="rsCard"></div>';
    ["pointerdown", "pointerup", "pointermove", "touchstart", "touchend", "touchmove", "mousedown", "mouseup", "mousemove", "click", "wheel", "contextmenu"].forEach(function (t) {
      ov.addEventListener(t, function (e) { e.stopPropagation(); }, { passive: true }); // 광장 땅·캐릭터로 새지 않게
    });
    ov.addEventListener("keydown", function (e) {
      e.stopPropagation(); // 이름을 적는 동안 캐릭터가 움직이지 않게
      if (e.key === "Escape") { if (dlg) closeDlg(); else close(); }
      if (e.key === "Enter" && dlg) { var g = ov.querySelector(".rDlg .go"); if (g && !g.disabled) g.click(); }
    }, true);
    ov.addEventListener("keyup", function (e) { e.stopPropagation(); }, true);
    if (window.PLZ_TAPOUT) PLZ_TAPOUT(ov, function () { if (dlg) closeDlg(); else if (mode) { mode = ""; swapA = null; draw(); } else close(); }); // 바깥 톡 = 묻는 창 → 고르기 → 창 순서로 닫기
    ov.addEventListener("click", onClick);
    document.body.appendChild(ov);
    sel = null; mode = ""; dlg = null; swapA = null; msg = ""; busy = ""; showTrash = false;
    draw();
    ask();
    clearInterval(pollT);
    pollT = setInterval(function () { if (ov && !busy && !typing()) send({ t: "rlist" }); }, 6000); // 초록 점(지금 들어와 있음)을 새로
  }
  function close() {
    clearInterval(pollT);
    clearTimeout(waitT);
    if (ov && ov.parentNode) ov.parentNode.removeChild(ov);
    ov = null; dlg = null; mode = ""; toast = null;
  }
  // 명단 달라고 하기(옛 서버면 답이 없음 → 4초 뒤 안내)
  function ask() {
    send({ t: "rlist" });
    clearTimeout(waitT);
    if (!D) waitT = setTimeout(function () { if (ov && !D) { msg = "서버를 새로 올려야 쓸 수 있어요(지금 서버는 학생 명단을 몰라요)"; msgErr = true; draw(); } }, 4000);
  }
  function list() { return D && D.list ? D.list : []; }
  // 이름 칸에 적는 중(한글 자판이 글자를 만드는 중에 창을 다시 그리면 글자가 끊겨요) → 저절로 오는 새 명단으로는 다시 그리지 않음
  function typing() { return !!(dlg && (dlg.kind === "add" || dlg.kind === "ren")); }
  function soft() { if (!typing()) draw(); }
  // 선생님 집(2026-12-16): 명단 맨 위 따로 한 줄 — 집 바꾸기만(가까운 집이 다 찼으면 학생과 바꿔서 선생님 집을 광장 가까이로)
  function tchRow() { return D && D.tk != null ? { name: "선생님", k: D.tk, on: true, tch: 1 } : null; }
  function find(n) { if (n === "선생님") return tchRow(); var L = list(); for (var i = 0; i < L.length; i++) if (L[i].name === n) return L[i]; return null; }

  function draw() {
    if (!ov) return;
    var card = ov.querySelector("#rsCard");
    var L = list(), on = 0, used = 0;
    L.forEach(function (s) { if (s.on) on++; if (s.k != null) used++; });
    if (D && D.tk != null) used++; // 선생님 집도 한 채
    if (sel && !find(sel)) sel = null;
    var h = '<div class="rH"><b>👥 우리 반 학생 명단</b><span class="rSum">' + (D ? "학생 " + L.length + "명 · 지금 들어와 있음 " + on + "명 · 빈 집 " + Math.max(0, (D.houses || 36) - used) + "채" : "") + '</span><button type="button" class="rX" data-a="x" aria-label="닫기">✕</button></div>';
    h += '<div class="rBar"><button type="button" class="rAdd" data-a="add">＋ 전학생 추가</button>' +
      '<button type="button" class="rOnly' + (D && D.only ? " on" : "") + '" data-a="only"><span>명단에 있는 이름만 들어오기<small>' + (D && D.only ? "켜짐 · 처음 보는 이름은 못 들어와요" : "꺼짐 · 누구나 새 이름으로 들어와요") + '</small></span><i class="rSw"></i></button></div>';
    if (mode === "swap") h += '<div class="rTip" style="display:block;color:#5f3dc4">🏠 <b>' + esc(swapA) + '</b>' + josa(swapA, "과", "와") + ' 집을 바꿀 학생을 눌러 주세요</div>';
    else h += '<div class="rTip">학생을 누르면 이름 고치기 · 집 바꾸기 · 지우기를 할 수 있어요. 초록 점 = 지금 들어와 있음</div>';
    h += '<div class="rL">';
    if (!D) h += '<div class="rEmpty">학생 명단을 불러오는 중…</div>';
    else if (!L.length) h += '<div class="rEmpty">아직 학생이 없어요. 학생이 반 코드로 들어오거나 「＋ 전학생 추가」를 누르면 생겨요</div>';
    var TR = tchRow();
    if (TR) {
      var tc = "rS tch" + (sel === "선생님" && mode !== "swap" ? " on" : "") + (mode === "swap" ? (swapA === "선생님" ? " swA" : " sw") : "");
      h += '<button type="button" class="' + tc + '" data-n="선생님" style="background:#fff7e0;border-color:#f0c24b"><b>👩‍🏫 선생님 집</b><small>🏠 ' + (TR.k + 1) + "번 집 · 학생과 집을 바꿀 수 있어요</small></button>";
    }
    L.forEach(function (s) {
      var c = "rS" + (s.name === sel && mode !== "swap" ? " on" : "") + (mode === "swap" ? (s.name === swapA ? " swA" : " sw") : "");
      h += '<button type="button" class="' + c + '" data-n="' + esc(s.name) + '"><b><span class="dot' + (s.on ? " y" : "") + '"></span>' + esc(s.name) + (s.pre ? '<span class="tag">새로 옴</span>' : "") + "</b>" +
        "<small>" + (s.k != null ? "🏠 " + (s.k + 1) + "번 집" : "집 없음") + " · " + coin() + " " + (s.c | 0) + (s.pre ? " · 아직 안 들어옴" : "") + "</small></button>";
    });
    h += "</div>";
    var S = sel ? find(sel) : null;
    h += '<div class="rAct">';
    if (mode === "swap") h += '<span class="hint">바꿀 학생을 고르면 한 번 더 물어봐요</span><button type="button" data-a="swapno">그만두기</button>';
    else if (S && S.tch) h += '<div class="who">👩‍🏫 선생님 집<small>' + (S.k + 1) + '번 집 · 광장 가까운 학생 집과 바꿀 수 있어요</small></div><button type="button" class="swp" data-a="swap">🏠 집 바꾸기</button>';
    else if (S) h += '<div class="who">' + esc(S.name) + "<small>" + (S.on ? "지금 들어와 있어요" : S.pre ? "아직 안 들어왔어요" : "지금은 없어요") + " · " + (S.k != null ? (S.k + 1) + "번 집" : "집 없음") + '</small></div><button type="button" class="ren" data-a="ren">✏️ 이름 고치기</button><button type="button" class="swp" data-a="swap">🏠 집 바꾸기</button><button type="button" class="del" data-a="del">🗑️ 지우기</button>';
    else h += '<span class="hint">위에서 학생을 눌러 골라요</span>';
    h += "</div>";
    var T = D && D.trash ? D.trash : [];
    if (T.length) {
      h += '<div class="rTr"><button type="button" class="rTrH" data-a="trash"><span>🗑️ 지운 학생 ' + T.length + "명 · " + (D.keep || 7) + "일 동안 되돌릴 수 있어요</span>" + (showTrash ? "▲ 접기" : "▼ 보기") + "</button>";
      if (showTrash) {
        h += '<div class="rTrL">';
        T.forEach(function (t) { h += '<div class="rTi">' + esc(t.name) + " <small>" + ago(t.at) + "</small><button type=\"button\" data-u=\"" + esc(t.id) + '">↩️ 되돌리기</button></div>'; });
        h += "</div>";
      }
      h += "</div>";
    }
    h += '<div class="rMsg' + (msgErr ? " err" : "") + '">' + esc(msg) + "</div>";
    if (toast) h += '<div class="rToast"><span>' + esc(toast.text) + '</span><button type="button" data-u="' + esc(toast.id) + '">↩️ 되돌리기</button></div>';
    if (dlg) h += '<div class="rDim">' + dlgHtml() + "</div>";
    // 이름 칸에 적던 글은 다시 그려도 남게
    var inp = card.querySelector(".rDlg input"), keep = inp ? inp.value : null, focused = inp && document.activeElement === inp;
    var sc = card.querySelector(".rL"), st = sc ? sc.scrollTop : 0;
    card.innerHTML = h;
    var sc2 = card.querySelector(".rL");
    if (sc2) sc2.scrollTop = st;
    var inp2 = card.querySelector(".rDlg input");
    if (inp2) {
      if (keep != null && dlg && !dlg.fresh) inp2.value = keep;
      if (dlg) dlg.fresh = false;
      if (focused || dlg.focus) { dlg.focus = false; try { inp2.focus(); var n = inp2.value.length; inp2.setSelectionRange(n, n); } catch (e) { } }
      inp2.oninput = function () { if (dlg) { dlg.err = ""; var er = card.querySelector(".rDlg .err"); if (er) er.textContent = ""; } };
    }
  }
  function ago(t) {
    var d = Math.max(0, Date.now() - (t || 0)), m = Math.floor(d / 60000);
    if (m < 1) return "방금";
    if (m < 60) return m + "분 전";
    var hh = Math.floor(m / 60);
    if (hh < 24) return hh + "시간 전";
    return Math.floor(hh / 24) + "일 전";
  }
  function dlgHtml() {
    var d = dlg, wait = busy ? " disabled" : "";
    if (d.kind === "del")
      return '<div class="rDlg red"><h4>정말 지울까요?</h4><p><b>' + esc(d.name) + "</b> 학생의 집·코인·꾸미기가 모두 지워져요.<br>" + (find(d.name) && find(d.name).on ? "지금 들어와 있으면 광장에서 나가요.<br>" : "") + "그 집은 빈집이 돼요. 잘못 지웠으면 7일 동안 되돌릴 수 있어요.</p>" +
        '<div class="err">' + esc(d.err || "") + '</div><div class="bt"><button type="button" data-a="no">그만두기</button><button type="button" class="go red" data-a="delgo"' + wait + ">🗑️ 지우기</button></div></div>";
    if (d.kind === "add")
      return '<div class="rDlg"><h4>＋ 전학생 추가</h4><p>이름을 적으면 마을에 그 학생 집이 바로 생겨요.<br>학생이 이 이름으로 들어오면 그 집이 내 집이 돼요.</p>' +
        '<input type="text" maxlength="10" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="예: 김하늘"><div class="err">' + esc(d.err || "") + '</div><div class="bt"><button type="button" data-a="no">그만두기</button><button type="button" class="go" data-a="addgo"' + wait + ">추가하기</button></div></div>";
    if (d.kind === "ren")
      return '<div class="rDlg"><h4>✏️ 이름 고치기</h4><p><b style="color:#1c6fd6">' + esc(d.name) + "</b> → 새 이름<br>집·코인·꾸미기는 그대로예요." + (find(d.name) && find(d.name).on ? "<br>들어와 있는 학생은 새 이름으로 다시 들어와요." : "") + "</p>" +
        '<input type="text" maxlength="10" autocomplete="off" autocapitalize="off" spellcheck="false" value="' + esc(d.name) + '"><div class="err">' + esc(d.err || "") + '</div><div class="bt"><button type="button" data-a="no">그만두기</button><button type="button" class="go" data-a="rengo"' + wait + ">고치기</button></div></div>";
    if (d.kind === "swap")
      return '<div class="rDlg"><h4>🏠 집을 바꿀까요?</h4><p><b style="color:#5f3dc4">' + esc(d.a) + "</b> ↔ <b style=\"color:#5f3dc4\">" + esc(d.b) + "</b><br>" + (d.a === "선생님" || d.b === "선생님" ? "두 집 자리가 서로 바뀌어요.<br>꾸민 마당·간판·방은 그대로 따라가요.<br>선생님 화면은 바뀐 집으로 다시 들어와요." : "두 학생의 집 자리가 서로 바뀌어요.<br>꾸민 마당·간판·방은 그대로 따라가요.") + ((find(d.a) && find(d.a).on) || (find(d.b) && find(d.b).on) ? "<br>들어와 있는 학생은 바뀐 집으로 다시 들어와요." : "") + "</p>" +
        '<div class="err">' + esc(d.err || "") + '</div><div class="bt"><button type="button" data-a="no">그만두기</button><button type="button" class="go" data-a="swapgo"' + wait + ">바꾸기</button></div></div>";
    return "";
  }
  function openDlg(o) { dlg = o; dlg.fresh = true; dlg.focus = o.kind === "add" || o.kind === "ren"; draw(); }
  function closeDlg() { dlg = null; busy = ""; draw(); }
  function req(o) {
    o.req = "r" + ++reqN;
    busy = o.req;
    if (!send(o)) { busy = ""; if (dlg) dlg.err = "연결이 잠깐 끊겼어요. 다시 눌러 주세요"; else { msg = "연결이 잠깐 끊겼어요. 다시 눌러 주세요"; msgErr = true; } return draw(); }
    draw();
    clearTimeout(waitT);
    waitT = setTimeout(function () { if (busy === o.req) { busy = ""; if (dlg) dlg.err = "서버 답이 없어요. 서버를 새로 올려야 할 수도 있어요"; else { msg = "서버 답이 없어요"; msgErr = true; } draw(); } }, 6000);
  }
  function onClick(e) {
    if (e.target === ov) return;
    if (e.target.classList && e.target.classList.contains("rDim") && !busy) { if (dlg && dlg.kind === "swap") { mode = ""; swapA = null; } return closeDlg(); } // 묻는 창 바깥(흐린 곳) 톡 = 그만두기
    var b = e.target.closest && e.target.closest("button");
    if (!b || b.disabled) return;
    var a = b.getAttribute("data-a");
    if (b.hasAttribute("data-n")) {
      var n = b.getAttribute("data-n");
      if (mode === "swap") {
        if (n === swapA) { mode = ""; swapA = null; return draw(); }
        return openDlg({ kind: "swap", a: swapA, b: n });
      }
      sel = sel === n ? null : n;
      msg = "";
      return draw();
    }
    if (b.hasAttribute("data-u")) { var id = b.getAttribute("data-u"); toast = null; return req({ t: "rundo", id: id }); }
    if (a === "x") return close();
    if (a === "add") return openDlg({ kind: "add" });
    if (a === "only") { if (!D) return; return req({ t: "ronly", on: !D.only }); }
    if (a === "trash") { showTrash = !showTrash; return draw(); }
    if (a === "del" && sel) return openDlg({ kind: "del", name: sel });
    if (a === "ren" && sel) return openDlg({ kind: "ren", name: sel });
    if (a === "swap" && sel) { mode = "swap"; swapA = sel; msg = ""; return draw(); }
    if (a === "swapno") { mode = ""; swapA = null; return draw(); }
    if (a === "no") { if (dlg && dlg.kind === "swap") { mode = ""; swapA = null; } return closeDlg(); }
    if (a === "delgo" && dlg) return req({ t: "rdel", name: dlg.name });
    if (a === "swapgo" && dlg) return req({ t: "rswap", a: dlg.a, b: dlg.b });
    if (a === "addgo" || a === "rengo") {
      var inp = ov.querySelector(".rDlg input"), v = inp ? inp.value.replace(/[<>&"]/g, "").trim() : "";
      if (!v) { dlg.err = "이름을 적어 주세요"; return draw(); }
      if (a === "rengo" && v === dlg.name) { dlg.err = "지금 이름과 같아요"; return draw(); }
      if (find(v)) { dlg.err = "'" + v + "' 이름이 이미 명단에 있어요"; return draw(); }
      return req(a === "addgo" ? { t: "radd", name: v } : { t: "rren", from: dlg.name, to: v });
    }
  }
  // ---------------- 서버 답
  function onCloud(m) {
    if (!m || m.t !== "roster") return;
    D = m;
    clearTimeout(waitT);
    if (msgErr && /서버를 새로/.test(msg)) msg = "";
    var d = m.did;
    if (!(d && d.req && d.req === busy)) return soft();
    {
      busy = "";
      if (!d.ok) {
        if (dlg) dlg.err = d.m || "안 됐어요";
        else { msg = d.m || "안 됐어요"; msgErr = true; }
      } else {
        dlg = null; mode = ""; swapA = null; msgErr = false;
        if (d.op === "del") { sel = null; msg = ""; showToast(d.name + " 학생을 지웠어요", d.id); }
        else if (d.op === "undo") { msg = "↩️ " + d.name + josa(d.name, "을", "를") + " 되돌렸어요" + (d.k != null ? " (" + (d.k + 1) + "번 집)" : ""); sel = d.name; }
        else if (d.op === "add") { msg = "＋ " + d.name + " 학생을 추가했어요 · " + (d.k + 1) + "번 집이 생겼어요"; sel = d.name; }
        else if (d.op === "ren") { msg = "✏️ " + d.from + " → " + d.name + josa(d.name, "으로", "로") + " 고쳤어요"; sel = d.name; }
        else if (d.op === "swap") { msg = "🏠 " + d.name + josa(d.name, "과", "와") + " " + d.b + "의 집을 바꿨어요"; sel = null; }
        else if (d.op === "only") msg = d.on ? "이제 명단에 있는 이름만 들어올 수 있어요" : "이제 누구나 새 이름으로 들어올 수 있어요";
      }
    }
    draw();
  }
  function showToast(text, id) {
    toast = { text: text, id: id };
    clearTimeout(toastT);
    toastT = setTimeout(function () { toast = null; soft(); }, 12000);
  }

  window.PLAZA_ROSTER = {
    addButton: addButton,
    open: open,
    close: close,
    onCloud: onCloud,
    isOpen: function () { return !!ov; },
    data: function () { return D; }, // 점검용
  };
  addButton();
})();
