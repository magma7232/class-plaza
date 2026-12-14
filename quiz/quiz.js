/* 게임 속 퀴즈 (quiz/quiz.js) — 2026-11-24 선생님 요청
 * "많이 내지는 않더라도 드문드문 퀴즈가 나오거나, 퀴즈를 풀면 좋은 효과가 있어서 학업 문제에도 신경 쓰도록. 게임 속에서 부가적으로 푸는 느낌"
 *
 * back.js 6번이 이 파일을 불러와요 → back.js를 쓰는 모든 포털 게임에 저절로 들어가요(게임마다 고칠 것 없음).
 * - 게임을 2~3분쯤 열심히 하면(화면을 누르거나 조이스틱을 미는 동안만 셈) 구석에 작은 "❓ 퀴즈" 말풍선이 떠요.
 *   누르지 않아도 돼요. 1분 30초 동안 안 누르면 살짝 사라졌다가 나중에 다시 와요. 게임을 막지 않아요.
 * - 누르면 퀴즈 카드가 열리고 게임은 잠깐 멈춰요(친구와 연결된 판은 친구 화면이 멈추지 않게 멈추지 않고 손만 놓아요).
 *   게임이 바쁠 때(하트 특공대 레벨 업 문제처럼 그 게임의 시간 제한 창이 떠 있을 때)는 말풍선을 숨겨요(GAME_BUSY).
 *   보기 4개는 섞여서 나와요. 2026-11-30부터 모든 카드가 하트 특공대 퀴즈 모양 + 시간 제한(기본 20초, 1~2학년 30초) + 한 번만 골라요(힌트·다시 고르기 없음).
 * - 하루 6문제까지(드문드문). 처음에 맞힌 문제 2개마다 선물 상자(맞힌 그때 gift.js에 'plaza-gift', 하루 3개까지).
 * - 카드를 닫을 때 'plaza-quiz' 신호 {correct, second, grade, subject, game}를 보내요 → 게임이 받아서 게임 속 보너스를 줄 수 있어요.
 *   correct: 고른 답이 정답(한 번만) · second: 이제 늘 false(예전 이름) · timeout: 시간이 다 됨
 * - 학년: window.PLAZA_GRADE()(back.js·광장 grade.js — 선생님이 광장에서 고른 학년, 주소 ?grade=3). 없으면 예전처럼 ?grade·plaza.quizGrade·기본 4학년(DEFAULT_GRADE).
 *   다른 학교·학년에서 쓸 때는 아래 DEFAULT_GRADE 숫자 하나만 바꾸면 돼요. 문제는 quiz/bank.js.
 * - 끄기: 주소 ?quiz=0, 또는 게임의 <script src="back.js" data-quiz="off">.
 *   말풍선 자리: data-quiz-pos="right-middle" 처럼(아래 POS 이름), 지금 게임들의 자리는 아래 GAME_POS.
 *   게임이 알려 줄 수 있는 것: window.PLAZA_QUIZ_NOPAUSE(친구 판이라 멈추면 안 됨) · window.PLAZA_QUIZ_BUSY(지금 퀴즈를 띄우면 안 됨), 값 또는 함수.
 * ★ 2026-11-24 선생님: "문제를 풀면 확실한 어드밴티지가 있어서 학생들이 잘 풀고 싶어 하게" → **맞히면 그 게임에서 강한 아이템**.
 *   게임이 window.PLAZA_QUIZ_REWARD = { icon: '⚡', big: '처음에 맞히면 받는 힘', small: '힌트 보고 맞히면 받는 힘' } (또는 이 모양을 돌려주는 함수)를 알려 주면
 *   말풍선에 그림(⚡)이 붙고, 카드 위에 "맞히면 → …"이 보이고, 맞힌 뒤에 받은 힘을 크게 보여 줘요.
 *   카드를 닫을 때 'plaza-quiz' 신호 detail.reward = 'big'(처음에 맞힘) | 'small'(힌트 보고 맞힘) | null(못 맞힘·그냥 닫음) → 게임이 그 힘을 줘요.
 *   (correct·second는 예전 그대로라 예전 게임 코드도 그대로 돌아가요. small 글이 없으면 힌트 보고 맞혀도 big 힘의 절반쯤을 주는 게 게임의 몫)
 *   말풍선은 더 자주(열심히 1분 30초~2분 10초), 하루 12문제까지.
 * 저장(이 기기): plaza.quizLog 오늘 푼 기록 · plaza.quizSeen 최근에 낸 문제 · plaza.quizGrade 학년
 * 시험 손잡이: window.PLAZA_QUIZ (ff(초)·show()·open()·answer(i)·next()·close()·state()·reset()), 주소 ?quizfast=1 은 5초 만에 말풍선
 */
(function () {
  'use strict';
  var STUB = window.PLAZA_QUIZ && window.PLAZA_QUIZ.__stub ? window.PLAZA_QUIZ : null;   // back.js가 먼저 둔 '꼭 푸는 문제' 줄 서기(quiz.js가 늦게 와도 문제를 건너뛰지 않게)
  if (window.PLAZA_QUIZ && !STUB) return;
  var me = document.currentScript;
  var BASE = (me && me.src) || location.href;
  var Q = new URLSearchParams(location.search);

  var DEFAULT_GRADE = 4;         // 우리 반 4학년. 다른 학년이면 이 숫자만 바꿔요(1~6)
  var ACTIVE_MIN = 90, ACTIVE_MAX = 130;    // 이만큼(초) 열심히 하면 말풍선(2026-11-24: 맞히면 강한 아이템이라 조금 더 자주)
  var BUBBLE_SEC = 90;           // 말풍선이 떠 있는 시간(초)
  var DAY_MAX = 12;              // 하루에 푸는 퀴즈 수
  var GIFT_EVERY = 2;            // 처음에 맞힌 문제 이만큼마다 선물 상자
  var GIFT_MAX = 3;              // 퀴즈 선물은 하루 3개까지(gift.js도 한 게임 하루 3개)
  var CLOSE_SEC = 15;            // 결과가 나온 뒤 이만큼 지나면 저절로 닫힘
  var FAST = Q.has('quizfast');
  if (FAST) ACTIVE_MIN = ACTIVE_MAX = 5;

  // 말풍선 자리 이름(게임 단추와 겹치지 않는 곳). 가운데 자리는 쓰지 않아요(transform을 흔들기 움직임에 써서)
  var POS = {
    'top-left': 'top:calc(10px + env(safe-area-inset-top,0px));left:calc(10px + env(safe-area-inset-left,0px))',
    'top-right': 'top:calc(10px + env(safe-area-inset-top,0px));right:calc(10px + env(safe-area-inset-right,0px))',
    'bottom-left': 'bottom:calc(10px + env(safe-area-inset-bottom,0px));left:calc(10px + env(safe-area-inset-left,0px))',
    'bottom-right': 'bottom:calc(10px + env(safe-area-inset-bottom,0px));right:calc(10px + env(safe-area-inset-right,0px))',
    'left-middle': 'top:50%;left:calc(10px + env(safe-area-inset-left,0px))',
    'right-middle': 'top:50%;right:calc(10px + env(safe-area-inset-right,0px))'
  };
  // 게임마다 단추·점수·조이스틱이 없는 곳(가로 화면 land · 세로 화면 port, 2026-11-24 세 화면 크기에서 실제 판을 재어 고름).
  // 열쇠는 게임 파일 이름. 직접 CSS를 써도 돼요. 조이스틱이 왼쪽에서 시작하는 게임이 많아서 거의 오른쪽에 둬요
  function R(top) { return 'top:' + top + ';right:calc(10px + env(safe-area-inset-right,0px))' }
  var GAME_POS = {
    jangteo3d: { land: 'top:calc(10px + env(safe-area-inset-top,0px));right:345px', port: R('38%') },   // 위쪽 요리 방법·소리·멈춤 단추 줄의 왼쪽(오른쪽 칸은 모험 주방 시간·별·작업 단추)
    heart: { land: R('62%'), port: R('62%') },          // 친구 칸과 '웃게 만든 투덜이' 사이
    sarang: { land: 'top:38%;left:calc(10px + env(safe-area-inset-left,0px))', port: 'top:38%;left:calc(10px + env(safe-area-inset-left,0px))' },   // 고정 조이스틱(왼쪽 아래) 위
    castle: { land: R('38%'), port: R('38%') },
    jelly: { land: R('calc(80px + env(safe-area-inset-top,0px))'), port: R('calc(80px + env(safe-area-inset-top,0px))') },   // 🔊☰ 줄 아래(70px이면 둥둥 뜰 때 🔊와 10px까지 붙어서 2026-11-24 80px로)
    giant: { land: R('53%'), port: R('64%') },          // 세로는 1번 친구 단추, 가로는 오른쪽 단추를 피해서
    magnet: { land: R('53%'), port: R('64%') },
    pyramid_run: { land: R('48%'), port: R('48%') },    // 왼쪽은 아이템 알약이 쌓임
    _: { land: 'right-middle', port: 'right-middle' }
  };

  function fileKey() {
    var p = location.pathname.split('/').filter(Boolean), f = (p.pop() || '').replace(/\.html?$/i, '');
    if (!f || f === 'index') f = p.pop() || 'game';
    try { f = decodeURIComponent(f) } catch (e) { }
    return f;
  }
  var FILE = fileKey();
  var GAME = { jangteo3d: 'jangteo', pyramid_run: 'pyramid' }[FILE] || FILE;   // 'plaza-quiz' 신호의 game(gift.js와 같은 이름)
  var backTag = document.querySelector('script[src*="back.js"]');
  var PASS = function () { return { correct: true, first: false, tries: 0, skipped: true } };   // 퀴즈를 끈 판·문제 모음을 못 받은 판: 꼭 푸는 문제는 그냥 통과(게임이 막히지 않게)
  if (Q.get('quiz') === '0' || (backTag && backTag.getAttribute('data-quiz') === 'off')) {
    window.PLAZA_QUIZ = { off: true, ask: function () { return Promise.resolve(PASS()) } };
    if (STUB) STUB.__q.splice(0).forEach(function (x) { x[1](PASS()) });
    return;
  }

  // 기기 저장소가 막힌 브라우저(시크릿 창 등)에서는 이 페이지 동안만 기억해요(하루 한도·선물이 그래도 지켜지게)
  var MEM = {}, LS = (function () { try { localStorage.setItem('__pq', '1'); localStorage.removeItem('__pq'); return localStorage } catch (e) { return null } })();
  function jget(k, d) { try { var v = JSON.parse(k in MEM || !LS ? MEM[k] : LS.getItem(k)); return v == null ? d : v } catch (e) { return d } }   // 저장소가 가득 차 못 쓴 것(MEM)을 먼저
  function jput(k, v) { var s = JSON.stringify(v); if (LS) { try { LS.setItem(k, s); delete MEM[k]; return } catch (e) { } } MEM[k] = s }
  function jdel(k) { delete MEM[k]; try { LS && LS.removeItem(k) } catch (e) { } }
  function today() { return new Date().toDateString() }
  function grade() {
    if (window.PLAZA_GRADE) { var pg = parseInt(window.PLAZA_GRADE(), 10); if (pg >= 1 && pg <= 6) return pg }   // 학년 공통 약속(back.js·grade.js, 2026-11-25)
    var g = parseInt(Q.get('grade'), 10);
    if (g >= 1 && g <= 6) { jput('plaza.quizGrade', g); return g }
    g = parseInt(jget('plaza.quizGrade', 0), 10);
    return g >= 1 && g <= 6 ? g : DEFAULT_GRADE;
  }
  function log() {
    var l = jget('plaza.quizLog', null);
    if (!l || l.day !== today() || typeof l.n !== 'number') l = { day: today(), n: 0, ok: 0, gift: 0 };
    return l;
  }
  function saveLog(l) { jput('plaza.quizLog', l) }

  // ---------- 친구와 연결된 판인지(그러면 친구 화면이 멈추지 않게 게임을 멈추지 않아요) ----------
  // 1) 이 페이지가 친구에게 자주 보내고 있으면(최근 3초에 3번 넘게: WebRTC 데이터 통로·WebSocket 모두) 친구 판.
  //    back.js의 '지켜보기 연결'은 30초에 한 번만 보내서 걸리지 않아요. 퀴즈가 늦게 불러와져도 이미 열린 연결까지 잡혀요.
  // 2) WebRTC 연결이 열려 있으면(잠깐 끊긴 'disconnected'도) 친구 판 — 보내기가 잠깐 뜸할 때를 위해.
  // 3) 게임이 직접 알려 줄 수도 있어요: window.PLAZA_QUIZ_NOPAUSE = true 또는 () => 친구판인지
  var sends = [], pcs = [];
  (function () {
    [window.RTCDataChannel, window.WebSocket].forEach(function (C) {
      try {
        var P = C && C.prototype, o = P && P.send;
        if (!o || o.__pq) return;
        var w = function () { sends.push(Date.now()); if (sends.length > 8) sends.shift(); return o.apply(this, arguments) };
        w.__pq = 1; P.send = w;
      } catch (e) { }
    });
    try {
      var P = window.RTCPeerConnection && window.RTCPeerConnection.prototype, srd = P && P.setRemoteDescription;
      if (srd && !srd.__pq) {
        var w2 = function () { if (pcs.indexOf(this) < 0) { pcs.push(this); if (pcs.length > 20) pcs.shift() } return srd.apply(this, arguments) };
        w2.__pq = 1; P.setRemoteDescription = w2;
      }
    } catch (e) { }
  })();
  function coop() {
    var np = window.PLAZA_QUIZ_NOPAUSE;
    try { if (typeof np === 'function' ? np() : np) return true } catch (e) { }
    var now = Date.now(), n = 0, i;
    for (i = 0; i < sends.length; i++) if (now - sends[i] < 3000) n++;
    if (n >= 3) return true;
    for (i = 0; i < pcs.length; i++) {
      var s = pcs[i].connectionState || pcs[i].iceConnectionState;
      if (s === 'connected' || s === 'completed' || s === 'disconnected') return true;
    }
    return false;
  }
  // 게임이 바빠서 퀴즈를 띄우면 안 될 때(그 게임의 시간 제한 문제·카드가 떠 있을 때): 말풍선을 잠깐 숨겨요
  var GAME_BUSY = { heart: '#modal:not(.hide)' };   // 하트 특공대: 레벨 업 문제·능력 고르기 창(20초 시계가 돎)
  function busy() {
    var b = window.PLAZA_QUIZ_BUSY;
    try { if (typeof b === 'function' ? b() : b) return true } catch (e) { }
    var sel = GAME_BUSY[FILE], e = sel && document.querySelector(sel);
    return !!(e && e.getClientRects().length);
  }

  // ---------- 게임 잠깐 멈추기: 그림 그리기(requestAnimationFrame)를 붙잡아 두었다가 닫으면 이어서 ----------
  // 태블릿에서 다른 앱을 잠깐 보는 것과 같은 상태라서 모든 게임이 원래 견디는 방식이에요(dt 상한이 있어 닫은 뒤 한꺼번에 튀지 않음)
  var rafO = null, cafO = null, held = null, fakeN = 0, fakeMap = {};
  function hold() {
    if (!rafO) {
      rafO = window.requestAnimationFrame; cafO = window.cancelAnimationFrame;
      window.requestAnimationFrame = function (cb) {
        if (!held) return rafO.call(window, cb);
        var id = -(++fakeN); held.push([id, cb]); return id;
      };
      window.cancelAnimationFrame = function (id) {
        if (typeof id === 'number' && id < 0) {
          if (held) for (var i = 0; i < held.length; i++) if (held[i][0] === id) { held.splice(i, 1); return }
          if (fakeMap[id]) { cafO.call(window, fakeMap[id]); delete fakeMap[id]; return }
          // 퀴즈 것이 아닌 음수 번호(이야기 영상 story.js가 멈춘 동안 준 번호)는 아래로 넘겨요(2026-11-24 검토)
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
      fakeMap[id] = rafO.call(window, function (t) { delete fakeMap[id]; cb(t) });
    });
  }
  var pausedBy = '';
  // 게임이 알려 준 '맞히면 받는 힘'(없으면 null)
  function reward() {
    var r = window.PLAZA_QUIZ_REWARD;
    try { if (typeof r === 'function') r = r() } catch (e) { r = null }
    return r && (r.big || r.small) ? { icon: String(r.icon || '⚡').slice(0, 4), big: String(r.big || r.small || ''), small: String(r.small || r.big || '') } : null;
  }
  function fire(name, detail) { try { window.dispatchEvent(detail === undefined ? new Event(name) : new CustomEvent(name, { detail: detail })) } catch (e) { } }
  function pause() {
    fire('blur');   // back.js처럼: 누르고 있던 방향키·조이스틱을 놓아요
    pausedBy = coop() ? 'coop' : 'hold';
    if (pausedBy === 'hold') hold();
    fire('plaza-pause', { paused: true, by: 'quiz', hold: pausedBy === 'hold' });
  }
  function resume() {
    fire('blur');   // 퀴즈를 보는 동안 눌린 키가 남지 않게
    if (pausedBy === 'hold') release();
    pausedBy = '';
    fire('focus');
    fire('plaza-pause', { paused: false, by: 'quiz' });
  }

  // ---------- 문제 모음 불러오기(처음 필요할 때 한 번) ----------
  var bankState = window.QUIZ_BANK ? 'ok' : '', bankWait = [], bankFailAt = 0;
  function loadBank(cb) {
    if (bankState === 'ok') return cb(true);
    if (bankState === 'fail' && Date.now() - bankFailAt > 60000) bankState = '';   // 인터넷이 잠깐 끊겼으면 1분 뒤 다시
    if (bankState === 'fail') return cb(false);
    bankWait.push(cb);
    if (bankState === 'loading') return;
    bankState = 'loading';
    var u;
    try { u = new URL('bank.js', BASE) } catch (e) { bankState = 'fail'; return done(false) }
    if (/^http/.test(u.protocol)) u.searchParams.set('h', Math.floor(Date.now() / 3.6e6));
    var s = document.createElement('script');
    s.src = u.href;
    s.onload = function () { bankState = window.QUIZ_BANK ? 'ok' : 'fail'; done(bankState === 'ok') };
    s.onerror = function () { bankState = 'fail'; done(false) };
    (document.head || document.documentElement).appendChild(s);
    function done(ok) { if (!ok) bankFailAt = Date.now(); var w = bankWait; bankWait = []; w.forEach(function (f) { f(ok) }) }
  }
  function pickQuestion(g, want) {
    var list = (window.QUIZ_BANK || {})[g] || [];
    if (!list.length) return null;
    var seen = jget('plaza.quizSeen', {});
    if (!seen || typeof seen !== 'object') seen = {};
    var recent = Array.isArray(seen[g]) ? seen[g] : [];
    var i = want;
    if (!(i >= 0 && i < list.length)) {
      // 한 바퀴 다 돌기 전에는 같은 문제를 다시 안 냄(2026-11-27 선생님: "같은 문제가 자주 나와" — 예전엔 최근 60개만 기억했음). 끝 8문제만 섞어 다음 바퀴 첫 문제가 방금 문제와 겹치지 않게
      var keep = Math.max(0, list.length - 8);
      recent = recent.slice(-keep);
      var pool = [];
      var used = {}; for (var u = 0; u < recent.length; u++) used[recent[u]] = 1;   // 학년마다 1400문제가 넘어서(2026-12-03) indexOf 대신 표로
      for (var k = 0; k < list.length; k++) if (!used[k]) pool.push(k);
      if (!pool.length) { pool = list.map(function (_, k) { return k }); recent = [] }
      i = pool[Math.floor(Math.random() * pool.length)];
    }
    recent.push(i);
    seen[g] = recent.slice(-Math.max(60, list.length));
    jput('plaza.quizSeen', seen);
    return { g: g, i: i, item: list[i] };
  }

  // ---------- 화면 ----------
  // 게임마다 주아 글꼴을 필요한 글자만 잘라 넣은 곳이 있어서(하트 특공대 등) 퀴즈는 기기 글꼴로 써요(없는 글자만 다른 글꼴로 섞여 '글자 깨짐'처럼 보이지 않게)
  var FONT = "system-ui,-apple-system,'Apple SD Gothic Neo','Malgun Gothic','Noto Sans KR','Noto Sans CJK KR',sans-serif";
  // 2026-11-30 선생님: "모든 월드의 퀴즈를 하트 특공대 「보스 약점 분석」·「LEVEL UP 힘내기」 카드처럼" →
  //   큰 둥근 분홍 카드 · 위에 그림 + 굵은 보라 제목 + 작은 설명 · 점선 상자 안 문제 · 분홍 동그라미 번호 1~4 보기 2×2 · 줄어드는 시간 막대(남은 초) · 짧은 결과 한 줄
  //   낡은 갤럭시탭을 생각해 흐림·큰 그림자 없이(카드 그림자 하나, 움직임은 transform·opacity만)
  var CSS =
    '#pqBub{position:fixed;z-index:2147482900;display:flex;align-items:center;gap:5px;margin:0;padding:7px 14px 7px 9px;border-radius:999px;' +
    'border:3px solid #fff;background:linear-gradient(135deg,#8a63ff,#ff6fae);color:#fff;font:800 18px/1 ' + FONT + ';white-space:nowrap;' +
    'box-shadow:0 4px 0 rgba(120,40,140,.35);cursor:pointer;touch-action:manipulation;-webkit-tap-highlight-color:transparent;-webkit-user-select:none;user-select:none;' +
    'animation:pqPop .45s ease-out,pqBob 2.6s ease-in-out .45s infinite}' +
    '#pqBub.mid{margin-top:-22px}#pqBub b{display:inline-block;width:26px;height:26px;border-radius:50%;background:#fff;color:#8a63ff;font-size:19px;line-height:26px;text-align:center;font-weight:normal}' +
    '#pqBub[hidden]{display:none}#pqBub.out{transition:opacity .35s,transform .35s;opacity:0;transform:scale(.5);pointer-events:none;animation:none}' +
    '#pqBub em{font-style:normal;font-size:18px;margin-left:1px}' +
    '@keyframes pqBob{0%,100%{transform:translateY(0) rotate(0)}25%{transform:translateY(-4px) rotate(-3deg)}75%{transform:translateY(2px) rotate(3deg)}}' +
    // 막 + 카드
    '#pqOv{position:fixed;left:0;top:0;right:0;bottom:0;z-index:2147483200;display:flex;align-items:center;justify-content:center;padding:8px;box-sizing:border-box;' +
    'background:radial-gradient(ellipse at center,rgba(90,40,110,.4),rgba(60,20,80,.66));font-family:' + FONT + ';animation:pqFade .2s ease-out;-webkit-tap-highlight-color:transparent;' +
    'touch-action:none;overscroll-behavior:contain;-webkit-user-select:none;user-select:none}' +   // 쓸어내려도 화면이 새로고침되지 않게(크롬 당겨서 새로고침)
    '#pqOv *{box-sizing:border-box;font-family:inherit}' +
    '#pqCard{position:relative;width:640px;max-width:100%;max-height:100%;overflow-x:hidden;overflow-y:auto;-webkit-overflow-scrolling:touch;touch-action:pan-y;overscroll-behavior:contain;' +
    'background:linear-gradient(#fffdfe,#fff0f7);border:5px solid #fff;border-radius:30px;padding:16px 20px 18px;color:#3b1d42;text-align:center;' +
    'box-shadow:0 8px 0 rgba(200,90,150,.4),0 16px 30px rgba(50,10,70,.35);animation:pqIn .32s cubic-bezier(.2,1.5,.4,1)}' +
    '#pqCard.qz{background:linear-gradient(#fdfaff,#efe6ff)}' +   // 고르는 반짝이 퀴즈(보라)
    // 위: 그림 + 굵은 보라 제목 + 작은 설명
    '.pq-h{display:flex;align-items:center;justify-content:center;gap:12px;margin:0 30px 12px}' +
    '.pq-ic{flex:none;width:58px;height:58px;border-radius:50%;background:#fff;border:3px solid #ecdcff;display:flex;align-items:center;justify-content:center;font-size:34px;line-height:1;box-shadow:0 4px 0 rgba(122,68,216,.18);animation:pqWob 1s ease-in-out infinite alternate}' +
    '.pq-h div{text-align:left;min-width:0}' +
    '.pq-h b{display:block;font-size:28px;font-weight:900;line-height:1.15;color:#7a44d8;word-break:keep-all}' +
    '.pq-h small{display:block;margin-top:2px;font-size:15px;font-weight:700;line-height:1.3;color:#7a6a94;word-break:keep-all}.pq-h small:empty{display:none}' +
    '.pq-x{position:absolute;right:10px;top:10px;width:38px;height:38px;border:0;border-radius:50%;background:#f3e8f6;color:#8a6a94;font-size:18px;font-weight:900;line-height:38px;padding:0;cursor:pointer;touch-action:manipulation}' +
    // 점선 상자 안 문제
    '.pq-q{font-size:23px;font-weight:800;line-height:1.42;color:#3b1d42;background:#fff;border-radius:20px;padding:14px 16px;border:3px dashed #ffc2dc;margin-bottom:14px;word-break:keep-all;overflow-wrap:break-word}' +
    // 보기 2×2 · 분홍 동그라미 번호
    '.pq-cs{display:grid;grid-template-columns:1fr 1fr;gap:12px}.pq-cs.one{grid-template-columns:1fr}' +
    '.pq-c{display:flex;align-items:center;gap:10px;min-height:60px;margin:0;padding:8px 12px;border-radius:18px;background:#fff;border:3px solid #ffd0e3;box-shadow:0 5px 0 #ffc0da;' +
    'font-size:20px;font-weight:800;line-height:1.3;color:#3b1d42;text-align:left;word-break:keep-all;overflow-wrap:break-word;cursor:pointer;touch-action:manipulation;transition:transform .08s}' +
    '.pq-c i{flex:none;width:30px;height:30px;border-radius:50%;background:#ff6fae;color:#fff;font-style:normal;font-size:17px;font-weight:900;line-height:30px;text-align:center}' +
    '.pq-c:active{transform:translateY(4px);box-shadow:0 1px 0 #ffc0da}.pq-c[disabled]{cursor:default}' +
    '.pq-c.ok{background:linear-gradient(#e8fff3,#bff5da);border-color:#48d394;box-shadow:0 5px 0 #2fb57a;color:#17603f;animation:pqRight .4s}.pq-c.ok i{background:#2fb57a}' +
    '.pq-c.no{background:#ffe6ec;border-color:#ff8aa3;box-shadow:0 5px 0 #ff6f8f;color:#b02a4f;animation:pqShake .4s}.pq-c.no i{background:#ff6f8f}' +
    '.pq-c.dim{opacity:.45}' +
    // 줄어드는 시간 막대 + 남은 초
    '.pq-tr{display:flex;align-items:center;gap:10px;margin-top:16px}' +
    '.pq-tm{flex:1;height:12px;border-radius:9px;background:#f4e3ee;overflow:hidden}' +
    '.pq-tm i{display:block;height:100%;width:100%;border-radius:9px;background:linear-gradient(90deg,#ffd34e,#ff8fb8);transform-origin:left center}' +
    '.pq-tr.low .pq-tm i{background:linear-gradient(90deg,#ff5c7a,#ff9f43)}' +
    '.pq-sec{flex:none;min-width:46px;font-size:17px;font-weight:900;color:#b0306a;text-align:right}.pq-tr.low .pq-sec{color:#e8590c}' +
    // 결과 한 줄
    '.pq-fb{display:flex;align-items:center;gap:12px;margin-top:14px;padding:10px 12px 10px 16px;border-radius:18px;text-align:left;animation:pqPop .3s ease-out}' +
    '.pq-fb div{flex:1;min-width:0}.pq-fb b{display:block;font-size:24px;font-weight:900;line-height:1.2}' +
    '.pq-fb span{display:block;margin-top:2px;font-size:17px;font-weight:800;line-height:1.4;word-break:keep-all}.pq-fb span:empty{display:none}' +
    '.pq-fb.ok{background:#eafff4;color:#1f8a5a;border:3px solid #9be8c2}' +
    '.pq-fb.no{background:#fff1f4;color:#c33a5e;border:3px solid #ffc0cf}' +
    '.pq-go{flex:none;min-height:48px;padding:0 20px;border-radius:999px;border:4px solid #fff;background:linear-gradient(#ffa3cd,#ff6aa8 55%,#f2508f);color:#fff;font-size:18px;font-weight:900;' +
    'box-shadow:0 5px 0 #c33a76;cursor:pointer;touch-action:manipulation;white-space:nowrap}.pq-go:active{transform:translateY(4px);box-shadow:0 1px 0 #c33a76}' +
    // 반짝이
    '.pq-fx{position:absolute;left:0;top:0;right:0;bottom:0;overflow:hidden;pointer-events:none;border-radius:inherit}' +
    '.pq-sp{position:absolute;width:12px;height:12px;margin:-6px 0 0 -6px;border-radius:50%;pointer-events:none;animation:pqSp .9s ease-out forwards}' +
    '.pq-sp.st{width:16px;height:16px;margin:-8px 0 0 -8px;border-radius:2px;transform:rotate(45deg)}' +
    '@keyframes pqSp{0%{transform:translate(0,0) scale(.4) rotate(0);opacity:1}100%{transform:translate(var(--x),var(--y)) scale(1) rotate(160deg);opacity:0}}' +
    '@keyframes pqFade{0%{opacity:0}100%{opacity:1}}' +
    '@keyframes pqIn{0%{transform:scale(.75);opacity:0}100%{transform:scale(1);opacity:1}}' +
    '@keyframes pqPop{0%{transform:scale(.6);opacity:0}70%{transform:scale(1.06)}100%{transform:scale(1);opacity:1}}' +
    '@keyframes pqWob{0%{transform:rotate(-6deg)}100%{transform:rotate(6deg) scale(1.05)}}' +
    '@keyframes pqRight{50%{transform:scale(1.05)}}' +
    '@keyframes pqShake{20%,60%{transform:translateX(-8px)}40%,80%{transform:translateX(8px)}}' +
    // 1024×600 패드(주소창 빼면 높이 약 520) · 휴대폰 가로: 한 화면에 들어가게 조금씩 줄임
    '@media (max-height:620px){#pqCard{padding:12px 16px 14px;border-radius:26px}.pq-h{margin-bottom:8px}.pq-ic{width:48px;height:48px;font-size:28px}.pq-h b{font-size:24px}.pq-h small{font-size:14px}' +
    '.pq-q{font-size:21px;padding:10px 14px;margin-bottom:10px}.pq-cs{gap:10px}.pq-c{min-height:52px;font-size:19px}.pq-tr{margin-top:12px}.pq-fb{margin-top:10px;padding:8px 10px 8px 14px}.pq-fb b{font-size:21px}.pq-fb span{font-size:16px}.pq-go{min-height:44px;font-size:17px}}' +
    '@media (max-height:460px){#pqOv{padding:4px}#pqCard{padding:8px 12px 10px;border-width:4px;border-radius:20px}.pq-h{margin:0 34px 6px;gap:8px}.pq-ic{width:36px;height:36px;font-size:21px;border-width:2px}.pq-h b{font-size:19px}.pq-h small{font-size:12px}' +
    '.pq-q{font-size:18px;padding:7px 10px;margin-bottom:7px;border-radius:14px}.pq-cs{gap:7px}.pq-c{min-height:42px;font-size:16px;padding:5px 9px;border-radius:14px;box-shadow:0 3px 0 #ffc0da}.pq-c i{width:24px;height:24px;font-size:14px;line-height:24px}' +
    '.pq-tr{margin-top:8px}.pq-tm{height:9px}.pq-sec{font-size:14px}.pq-fb{margin-top:7px;padding:5px 8px 5px 12px;gap:8px}.pq-fb b{font-size:17px}.pq-fb span{font-size:13px}.pq-go{min-height:38px;padding:0 14px;font-size:15px;border-width:3px}.pq-x{width:32px;height:32px;line-height:32px;right:6px;top:6px}}' +
    '@media (max-width:420px){#pqCard{padding:10px 12px 12px;border-radius:24px}.pq-h{margin:0 28px 8px;gap:8px}.pq-ic{width:42px;height:42px;font-size:24px}.pq-h b{font-size:21px}.pq-q{font-size:18px;padding:9px 11px;margin-bottom:9px}.pq-cs{gap:8px}.pq-c{min-height:46px;font-size:17px;padding:5px 10px}.pq-tr{margin-top:10px}.pq-fb{flex-wrap:wrap;margin-top:9px;padding:7px 10px}.pq-fb b{font-size:19px}.pq-fb span{font-size:14px}.pq-go{margin-left:auto;min-height:40px}}';
  function style() {
    if (document.getElementById('pqCss')) return;
    var s = document.createElement('style'); s.id = 'pqCss'; s.textContent = CSS;
    (document.head || document.documentElement).appendChild(s);
  }
  // 게임이 화면 터치를 가로채지 않게(조이스틱이 같이 눌리지 않게)
  function guard(el) {
    ['pointerdown', 'pointerup', 'pointermove', 'touchstart', 'touchend', 'touchmove', 'mousedown', 'mouseup', 'mousemove', 'click', 'wheel', 'contextmenu'].forEach(function (t) {
      el.addEventListener(t, function (e) { e.stopPropagation() }, { passive: true });
    });
  }

  // ---------- 말풍선 ----------
  var bub = null, bubT = null, bubLeft = 0;
  function posCss() {
    var tag = backTag && backTag.getAttribute('data-quiz-pos');
    var g = GAME_POS[FILE] || GAME_POS._;
    var port = window.innerHeight > window.innerWidth;
    var p = tag || (port ? g.port : g.land) || 'right-middle';
    return { css: POS[p] || p, mid: /middle$/.test(p) };
  }
  // 정해 둔 자리에 그때 보이는 단추(메뉴 카드·레벨 업 카드 같은 것)가 있으면 다음 빈자리로 옮겨요.
  // 2초마다 단추 자리만 훑어보고(가벼움), 단추 배치가 바뀌었을 때만 자리를 다시 골라요(낡은 패드에서 버벅이지 않게)
  var SPARE = [R('86%'), R('24%'), R('76%'), R('38%'), R('50%'), R('12%'),
    'top:38%;left:calc(10px + env(safe-area-inset-left,0px))', 'top:62%;left:calc(10px + env(safe-area-inset-left,0px))'];
  var probe = null, lastSig = '';
  var BTN_SEL = 'button,[role=button],a[href],input,select,textarea,[onclick],.pad,#joy,#skills,#btnA,#btnB';   // div로 만든 게임 단추·조이스틱도
  function buttonsNow() {   // 지금 눌 수 있는 단추들(다른 판에 가려진 것·안 보이는 것·화면을 덮는 큰 판은 빼요)
    var out = [], W = window.innerWidth, H = window.innerHeight;
    var list = document.querySelectorAll(BTN_SEL);
    for (var i = 0; i < list.length && i < 300; i++) {
      var e = list[i];
      if (e.closest && (e.closest('#pqBub') || e.closest('#pqOv'))) continue;
      var r = e.getBoundingClientRect();
      if (r.width < 2 || r.height < 2 || r.bottom < 0 || r.right < 0 || r.top > H || r.left > W) continue;
      if (r.width * r.height > W * H * 0.25) continue;   // 화면 전체 조이스틱 판 같은 것
      var t = document.elementFromPoint(Math.min(Math.max(r.left + r.width / 2, 0), W - 1), Math.min(Math.max(r.top + r.height / 2, 0), H - 1));
      if (t && (t === e || e.contains(t))) out.push(r);
    }
    return out;
  }
  function placeBubble(force) {
    if (!bub) return;
    var hidden = bub.style.visibility; bub.style.visibility = 'hidden';
    var bs = buttonsNow(), W = window.innerWidth, H = window.innerHeight;
    var sig = W + 'x' + H + ':' + bs.map(function (q) { return Math.round(q.left / 8) + ',' + Math.round(q.top / 8) + ',' + Math.round(q.width / 8) + ',' + Math.round(q.height / 8) }).join(';');
    if (!force && sig === lastSig && bub._pos) { bub.style.visibility = hidden; return }   // 아직 자리를 안 받은 새 말풍선은 꼭 자리를 정해요
    lastSig = sig;
    var first = posCss(), opts = [first];
    SPARE.forEach(function (c) { if (c !== first.css) opts.push({ css: c, mid: false }) });
    if (!probe) { probe = document.createElement('div'); document.body.appendChild(probe) }
    var w = bub.offsetWidth || 96, h = bub.offsetHeight || 44, pad = 10, pick = first;
    for (var i = 0; i < opts.length; i++) {
      probe.style.cssText = 'position:fixed;visibility:hidden;pointer-events:none;width:' + w + 'px;height:' + h + 'px;' + (opts[i].mid ? 'margin-top:-22px;' : '') + opts[i].css;
      var r = probe.getBoundingClientRect(), hit = r.left < 0 || r.top < 0 || r.right > W || r.bottom > H;
      for (var k = 0; !hit && k < bs.length; k++) { var q = bs[k]; hit = q.right > r.left - pad && q.left < r.right + pad && q.bottom > r.top - pad && q.top < r.bottom + pad }
      if (!hit) { pick = opts[i]; break }
    }
    bub.style.visibility = hidden;
    if (bub._pos !== pick.css) {
      bub._pos = pick.css;
      bub.style.cssText = pick.css;
      bub.className = pick.mid ? 'mid' : '';
    }
  }
  function showBubble() {
    if (bub || ov || !document.body) return;
    if (busy()) { active = Math.max(0, target - 5); return }   // 게임이 바쁘면 5초 뒤 다시
    style();
    bub = document.createElement('button');
    bub.id = 'pqBub'; bub.type = 'button';
    var rw = reward();
    bub.innerHTML = '<b>?</b>퀴즈' + (rw ? '<em>' + rw.icon + '</em>' : '');
    bub.setAttribute('aria-label', '퀴즈 풀기');
    guard(bub);
    bub.addEventListener('click', function (e) { e.preventDefault(); if (!busy()) openQuiz() });
    bub.style.visibility = 'hidden';
    document.body.appendChild(bub);
    placeBubble(true);   // 새 말풍선은 늘 자리를 다시 골라요(2026-11-24 검토: 단추 배치가 그대로면 두 번째 말풍선부터 숨김 상태로 남아 안 보였음)
    phase = 'bubble';
    bubLeft = BUBBLE_SEC;
  }
  function hideBubble(soft) {
    if (!bub) return;
    var b = bub; bub = null;
    if (soft) { b.className = 'out'; setTimeout(function () { b.remove() }, 400) } else b.remove();
  }
  window.addEventListener('resize', placeBubble);

  // ---------- 열심히 한 시간 세기(gift.js와 같은 방식) ----------
  var lastIn = 0, active = 0, target = rnd(), phase = 'wait';
  function rnd() { return ACTIVE_MIN + Math.floor(Math.random() * (ACTIVE_MAX - ACTIVE_MIN + 1)) }
  ['pointerdown', 'touchstart', 'touchmove', 'keydown'].forEach(function (k) { window.addEventListener(k, function () { lastIn = Date.now() }, { capture: true, passive: true }) });
  window.addEventListener('pointermove', function (e) { e.buttons && (lastIn = Date.now()) }, { capture: true, passive: true });
  function tick(sec, force) {
    if (ov) return;
    if (window.PLAZA_QUIZ_GATES) { if (phase === 'bubble') { hideBubble(false); phase = 'wait' } return }   // 꼭 푸는 문제로 바꾼 게임: 고르는 말풍선(❓)은 안 띄움
    if (!force && (document.visibilityState === 'hidden' || Date.now() - lastIn > 8000)) return;
    if (phase === 'bubble') {
      if (bub && bub.hidden) return;   // 게임이 바빠서 숨긴 동안은 시간이 안 가요
      bubLeft -= sec;
      if (bubLeft <= 0) { hideBubble(true); phase = 'wait'; active = 0; target = rnd() }
      return;
    }
    if (log().n >= DAY_MAX) return;
    active += sec;
    if (active >= target) {
      active = 0; target = rnd();
      loadBank(function (ok) { if (ok && !ov && log().n < DAY_MAX) showBubble() });
    }
  }
  var chk = 0;
  setInterval(function () {
    if (bub) { var b = busy(); if (bub.hidden !== b) bub.hidden = b }   // 게임 카드가 뜨면 말풍선을 숨기고, 닫히면 다시
    tick(1);
    if (bub && !bub.hidden && ++chk % 2 === 0) placeBubble();
    if (ov && pausedBy === 'hold' && coop()) { release(); pausedBy = 'coop'; }   // 퀴즈를 보는 사이 친구가 들어오면 게임을 다시 돌려요(친구 화면이 멈추지 않게)
  }, 1000);

  // ---------- 퀴즈 카드 ----------
  // 2026-11-30 선생님: 모든 퀴즈가 하트 특공대 카드처럼 — **시간 제한 + 한 번만**. 힌트·다시 고르기·정답 보여 주고 통과는 없어요.
  //   맞힘 → 「⭕ 정답!」 + 게임이 준 받는 힘(big) · 틀림·시간 끝 → 정답 보기를 초록으로 잠깐(약 2.8초) + 게임이 준 놓친 것(lose) → 저절로(또는 「계속하기」) 이어서
  //   시간: 기본 20초(1~2학년 30초), 실제 시계로 재요(게임 그림을 붙잡아 둔 동안에도)
  var DEF_SEC = 20;
  var ov = null, cur = null, closeT = null;
  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e }
  function shuffle(n) { var a = []; for (var i = 0; i < n; i++) a.push(i); for (i = n - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)), t = a[i]; a[i] = a[j]; a[j] = t } return a }
  function secFor(sec, g) { sec = +sec > 0 ? +sec : DEF_SEC; return Math.round(sec * (g <= 2 ? 1.5 : 1) * 10) / 10 }   // 1~2학년은 1.5배(하트 특공대 20초 → 30초와 같은 비율)
  function openQuiz(opt) {
    opt = opt || {};
    if (ov) return false;
    if (!window.QUIZ_BANK) { loadBank(function (ok) { ok && openQuiz(opt) }); return false }
    var g = opt.grade >= 1 && opt.grade <= 6 ? opt.grade : grade(), gate = opt.gate || null;
    var pk = pickQuestion(g, opt.index);
    if (!pk) return false;
    hideBubble(false);
    style();
    var it = pk.item, order = shuffle(4);
    var rw = gate ? null : reward();
    var sec = gate ? gate.time : secFor(0, g);
    cur = { g: g, i: pk.i, s: it.s, item: it, order: order, tries: 0, done: false, correct: false, timeout: false, gift: '', t0: Date.now(), gate: gate, rw: rw, sec: sec };
    ov = el('div'); ov.id = 'pqOv';
    guard(ov);
    // 카드 바깥(어두운 곳)을 짧게 톡 = 닫기(2026-11-30): 고르는 퀴즈는 '나중에'와 같고(답으로 안 침), 꼭 푸는 문제는 답을 다 본 뒤에만('계속하기'와 같음).
    // 누름·뗌이 둘 다 바깥 + 14px·0.7초 안일 때만(카드 안을 끌다 바깥에서 손을 떼도 안 닫힘)
    (function (o) {
      var d = null;
      o.addEventListener('pointerdown', function (e) { d = e.target === o ? { id: e.pointerId, x: e.clientX, y: e.clientY, t: Date.now() } : null });
      o.addEventListener('pointerup', function (e) {
        var a = d; d = null;
        if (e.target !== o || !a || a.id !== e.pointerId || Math.hypot(e.clientX - a.x, e.clientY - a.y) > 14 || Date.now() - a.t > 700) return;
        if (ov === o && cur && (cur.done || !cur.gate) && Date.now() - cur.t0 > 350) closeQuiz();
      });
      o.addEventListener('pointercancel', function () { d = null });
    })(ov);
    var card = el('div'); card.id = 'pqCard';
    if (!gate) card.className = 'qz';
    // 위: 그림 + 굵은 보라 제목 + 작은 설명(게임이 준 title·sub, 학년·과목 꼬리표는 없음)
    var h = el('div', 'pq-h');
    h.appendChild(el('span', 'pq-ic', gate ? (gate.icon || '📚') : (rw ? rw.icon : '✨')));
    var hd = el('div');
    hd.appendChild(el('b', '', gate ? (gate.title || '문제!') : '반짝이 퀴즈!'));   // 꿈 요정 반짝이(사랑둥이 대모험)가 내는 문제 — 이야기·게임·퀴즈가 한 세계로(2026-11-24)
    if (!window.PLAZA_QUIZ_NOSUB) hd.appendChild(el('small', '', gate ? (gate.sub || '') : (rw ? '맞히면 ' + rw.big : '시간 안에 하나를 골라요')));   // 게임이 PLAZA_QUIZ_NOSUB를 켜면 제목만(꿈빛 성 2026-12-07)
    h.appendChild(hd);
    card.appendChild(h);
    if (!gate) {   // 고르는 퀴즈만 '나중에' ✕ (꼭 푸는 문제는 없음)
      var x = el('button', 'pq-x', '✕'); x.type = 'button'; x.setAttribute('aria-label', '나중에');
      x.addEventListener('click', function () { if (!cur || !cur.done) closeQuiz() });
      card.appendChild(x);
    }
    card.appendChild(el('div', 'pq-q', it.q));
    var cs = el('div', 'pq-cs');
    cur.long = it.c.some(function (c) { return c.length > 8 });
    order.forEach(function (ci, k) {
      var b = el('button', 'pq-c'); b.type = 'button';
      b.appendChild(el('i', '', String(k + 1)));
      b.appendChild(document.createTextNode(it.c[ci]));
      b.setAttribute('data-c', ci);
      b.addEventListener('click', function () { if (cur && Date.now() - cur.t0 >= 350) choose(k) });   // 말풍선을 두 번 톡톡 누른 손가락이 바로 보기를 고르지 않게
      cs.appendChild(b);
    });
    card.appendChild(cs);
    // 줄어드는 시간 막대 + 남은 초
    var tr = el('div', 'pq-tr'), tm = el('div', 'pq-tm'), bar = el('i'), sl = el('span', 'pq-sec', Math.ceil(sec) + '초');
    tm.appendChild(bar); tr.appendChild(tm); tr.appendChild(sl); card.appendChild(tr);
    cur.tmEnd = performance.now() + sec * 1000; cur.tmBar = bar; cur.tmBox = tr; cur.tmSec = sl; cur.tmLast = Math.ceil(sec);
    cur.tmT = setInterval(tickTimer, 100);
    card.appendChild(el('div', 'pq-fx'));   // 반짝이 자리(카드 밖으로 튀어나가 스크롤이 생기지 않게)
    ov.appendChild(card);
    document.body.appendChild(ov);
    layoutCard();
    window.addEventListener('keydown', keyGuard, true);
    window.addEventListener('keyup', keyGuard, true);
    phase = 'open';
    pause();
    return true;
  }
  function layoutCard() {   // 보기가 긴 문제는 좁은 화면에서 한 줄에 하나씩
    if (!ov || !cur) return;
    var cs = ov.querySelector('.pq-cs');
    if (cs) cs.className = cur.long && Math.min(window.innerWidth - 16, 640) < 460 ? 'pq-cs one' : 'pq-cs';
  }
  var rzT = null;
  window.addEventListener('resize', function () {
    if (!ov) return;
    layoutCard();
    clearTimeout(rzT);
    rzT = setTimeout(function () { if (held) { release(); hold() } }, 350);   // 게임이 바뀐 크기로 한 장 다시 그리게(뒤가 검게 남지 않게)
  });
  // 컴퓨터 자판: 1~4 = 보기, 답을 본 뒤 Enter·Space·Esc = 계속하기
  function keyGuard(e) {
    if (!ov) return;
    e.stopPropagation();
    if (e.type !== 'keydown' || !cur) return;
    if (!cur.done && /^[1-4]$/.test(e.key) && Date.now() - cur.t0 >= 350) { e.preventDefault(); choose(+e.key - 1) }
    else if (cur.done && /^(Enter| |Escape)$/.test(e.key)) { e.preventDefault(); closeQuiz() }
  }
  function choose(k) {
    if (!cur || cur.done) return;
    var btns = ov.querySelectorAll('.pq-c'), b = btns[k];
    if (!b || b.disabled) return;
    cur.tries = 1;
    done(cur.order[k] === 0, b, false);
  }
  function tickTimer() {
    if (!cur || cur.done || !cur.tmEnd) return;
    // 얼음(freeze.js, 2026-11-30): 선생님이 얼린 동안은 시간이 흐르지 않게 끝나는 때를 그만큼 뒤로 미뤄요
    var tn = performance.now(), fr = window.PLAZA_FROZEN && PLAZA_FROZEN();
    if (fr && cur.tmFz) cur.tmEnd += tn - cur.tmFz;
    cur.tmFz = fr ? tn : 0;
    if (fr) return;
    var ms = cur.tmEnd - tn, left = ms / (cur.sec * 1000);
    cur.tmBar.style.transform = 'scaleX(' + Math.max(0, Math.min(1, left)).toFixed(3) + ')';
    var s = Math.max(0, Math.ceil(ms / 1000));
    if (s !== cur.tmLast) { cur.tmLast = s; cur.tmSec.textContent = s + '초'; if (s <= 5) cur.tmBox.classList.add('low') }
    if (ms <= 0) done(false, null, true);
  }
  // 한 번 고르면(또는 시간이 다 되면) 끝: 정답 보기는 초록, 고른 틀린 보기는 빨강, 나머지는 흐리게 + 결과 한 줄
  function done(ok, pickBtn, timeout) {
    if (!cur || cur.done) return;
    clearInterval(cur.tmT);
    var btns = ov.querySelectorAll('.pq-c'), g = cur.gate, okBtn = null;
    cur.done = true; cur.correct = !!ok; cur.timeout = !!timeout;
    for (var i = 0; i < btns.length; i++) {
      btns[i].disabled = true;
      if (cur.order[i] === 0) { btns[i].classList.add('ok'); okBtn = btns[i] }
      else if (btns[i] === pickBtn) btns[i].classList.add('no');
      else btns[i].classList.add('dim');
    }
    var big = '', sub = '';
    if (!g) {   // 고르는 반짝이 퀴즈: 하루 퀴즈 수·선물 상자
      var l = log(); l.n++;
      if (ok) {
        l.ok++;
        if (l.ok % GIFT_EVERY === 0 && l.gift < GIFT_MAX && giftOk()) {
          // 맞힌 그때 바로 줘요(카드를 닫기 전에 '모두 광장으로'·창 닫기가 있어도 잃지 않게). 선물 카드는 퀴즈 카드 위에 떠요
          var G = window.PLAZA_GIFT, before = G.log().n;
          fire('plaza-gift', { game: 'quiz', place: 'q' + (l.gift + 1), title: '🎁 퀴즈를 맞힌 선물!' });
          if (G.log().n > before) { l.gift++; cur.gift = 'q' + l.gift; sub = '🎁 선물 상자를 받았어요!' }
        } else if (l.n < DAY_MAX && l.gift < GIFT_MAX && giftOk()) sub = '⭐ 한 문제 더 맞히면 선물 상자!';
      }
      saveLog(l);
      if (ok && cur.rw) big = cur.rw.icon + ' ' + cur.rw.big;
    }
    var fb = el('div', 'pq-fb ' + (ok ? 'ok' : 'no')), tx = el('div');
    if (ok) {
      sparkle(okBtn || pickBtn, 18); chime(true);
      tx.appendChild(el('b', '', '⭕ 정답!'));
      tx.appendChild(el('span', '', g ? (g.big || '잘했어요!') : [big, sub].filter(Boolean).join(' · ') || '잘했어요!'));
    } else {
      tx.appendChild(el('b', '', timeout ? '⏰ 시간이 다 됐어요!' : '❌ 아쉬워요!'));
      tx.appendChild(el('span', '', g && g.lose ? g.lose : '초록색이 정답이에요. 꼭 기억해요!'));
    }
    fb.appendChild(tx);
    var go = el('button', 'pq-go', '계속하기 ▶'); go.type = 'button';
    go.addEventListener('click', function () { closeQuiz() });
    fb.appendChild(go);
    var x = ov.querySelector('.pq-x'); if (x) x.remove();
    cur.tmBox.style.display = 'none';   // 시간 막대 자리에 결과(카드 높이가 늘지 않게)
    var card = ov.querySelector('#pqCard'); card.insertBefore(fb, card.querySelector('.pq-fx'));
    try { card.scrollTop = card.scrollHeight } catch (e) { }
    clearTimeout(closeT);
    closeT = setTimeout(function () { closeQuiz() }, (g ? (ok ? 2.2 : 2.8) : (ok ? 3.5 : 3)) * 1000);   // 게임 흐름을 위해 빨리 이어서(틀림은 정답을 볼 수 있게 조금 더)
  }
  function giftOk() {
    var G = window.PLAZA_GIFT;
    if (!G || !G.ready || !G.log) return false;
    try { var gl = G.log(); return gl.n < 6 && ((gl.g || {}).quiz || 0) < GIFT_MAX && !!G.pick() } catch (e) { return false }   // pick(): 다 모은 아이는 null
  }
  function closeQuiz() {
    if (!ov) return;
    clearTimeout(closeT);
    var o = ov, c = cur; ov = null; cur = null;
    if (c && c.tmT) clearInterval(c.tmT);
    o.remove();
    window.removeEventListener('keydown', keyGuard, true);
    window.removeEventListener('keyup', keyGuard, true);
    resume();
    active = 0; target = rnd(); phase = 'wait';
    if (c && c.gate) {   // 꼭 푸는 문제: 게임에 결과를 돌려줌('plaza-quiz' 신호는 안 보냄 — 보상이 두 번 되지 않게)
      // 한 번만 고르니까 first = correct, tries = 1(시간 끝·답 전에 닫힘은 0). revealed는 이제 안 씀(늘 false). 예전 게임 코드가 깨지지 않게 이름은 그대로
      var res = { correct: !!c.correct, first: !!c.correct, tries: c.tries, subject: c.s, grade: c.g, revealed: false, timed: true, timeout: !!c.timeout, sec: c.sec };
      if (!c.done) res.closed = true;   // 답하기 전에 닫힘(선생님 바로 가기 등) = 못 맞힘
      try { c.gate.resolve(res) } catch (e) { }
      setTimeout(nextAsk, 0);
      return;
    }
    if (c && c.done) fire('plaza-quiz', { correct: c.correct, second: false, timeout: c.timeout, grade: c.g, subject: c.s, game: GAME, reward: c.correct ? 'big' : null });
  }
  function sparkle(btn, n) {
    try {
      var card = ov.querySelector('#pqCard'), fx = card.querySelector('.pq-fx'), r = btn.getBoundingClientRect(), cr = card.getBoundingClientRect();
      var cx = r.left - cr.left + r.width / 2 + card.scrollLeft, cy = r.top - cr.top + r.height / 2 + card.scrollTop;
      var cols = ['#ffd43b', '#ff6fae', '#8a63ff', '#38d9a9', '#4dabf7', '#ffa94d'];
      for (var i = 0; i < n; i++) {
        var s = el('span', 'pq-sp' + (i % 3 === 0 ? ' st' : '')), a = Math.PI * 2 * i / n + Math.random() * .4, d = 50 + Math.random() * 60;
        s.style.left = cx + 'px'; s.style.top = cy + 'px'; s.style.background = cols[i % cols.length];
        s.style.setProperty('--x', Math.round(Math.cos(a) * d) + 'px'); s.style.setProperty('--y', Math.round(Math.sin(a) * d) + 'px');
        fx.appendChild(s);
        (function (s) { setTimeout(function () { s.remove() }, 1000) })(s);
      }
    } catch (e) { }
  }
  function chime(big) {   // 게임 소리를 껐으면 울리지 않아요(gift.js와 같은 규칙)
    try {
      var st = window.BGM && BGM.state && BGM.state();
      if (!st || st.pageMute || !st.unlocked) return;
      var A = window.AudioContext || window.webkitAudioContext; if (!A) return;
      var a = chime.a || (chime.a = new A()), t = a.currentTime, notes = big ? [659, 880, 1047, 1319] : [659, 880];
      notes.forEach(function (f, i) {
        var o = a.createOscillator(), g = a.createGain(); o.type = 'triangle'; o.frequency.value = f;
        g.gain.setValueAtTime(0, t + i * .09); g.gain.linearRampToValueAtTime(.1, t + i * .09 + .02); g.gain.exponentialRampToValueAtTime(.001, t + i * .09 + .3);
        o.connect(g); g.connect(a.destination); o.start(t + i * .09); o.stop(t + i * .09 + .35);
      });
    } catch (e) { }
  }

  // ---------- 꼭 푸는 문제(2026-11-25 선생님: "하다 보면 어쩔 수 없이 문제를 풀어야 하고, 풀었을 때 이점이 있게") ----------
  // window.PLAZA_QUIZ.ask({game, title?, sub?, icon?, grade?, big?, lose?, time?}) → Promise {correct, first, tries, timeout, subject, grade, revealed:false, skipped?}
  //   - 그 학년(PLAZA_GRADE) 문제 카드. '나중에 ✕' 없음. 2026-11-30부터 **시간 제한 + 한 번만**: 맞힘 = correct·first true, 틀림·시간 끝 = correct·first false
  //     (힌트·두 번째 기회·정답 보여 주고 통과는 없어요 — 게임마다 못 맞히면 확실한 손해가 있게)
  //   - title: 카드 위 굵은 제목(글자만, 기본 '문제!') · icon: 그 옆 그림(기본 📚) · sub: 제목 아래 작은 한 줄(선택)
  //   - big: 맞힌 뒤 보여 주는 받은 힘 · lose: 못 맞혔을 때 잃은 것(짧게) · time: 초(기본 20, 1~2학년은 1.5배)
  //   - why·small은 예전 이름이라 받아도 안 씀
  //   - 하루 퀴즈 수·선물 상자에 안 셈(최근에 낸 문제는 안 겹치게). 혼자 판은 그동안 게임 멈춤, 친구와 연결된 판은 안 멈춤(고르는 퀴즈와 같은 규칙)
  //   - 여러 번 부르면 줄을 서서 하나씩. 고르는 퀴즈 카드가 열려 있으면 그것을 닫고 바로
  //   - 퀴즈를 끈 판(?quiz=0)·문제 모음을 못 받은 판은 {correct:true, first:false, tries:0, skipped:true}로 바로 통과
  //   - 게임이 window.PLAZA_QUIZ_GATES = true 를 두면 고르는 말풍선(❓)은 안 띄움
  var askQ = [];
  function ask(o) {
    o = o || {};
    return new Promise(function (resolve) { askQ.push({ o: o, resolve: resolve }); if (!(ov && cur && cur.gate)) nextAsk() });
  }
  function nextAsk() {
    if (ov && cur && cur.gate) return;
    var a = askQ.shift();
    if (!a) return;
    loadBank(function (ok) {
      if (ov && cur && cur.gate) { askQ.unshift(a); return }
      if (ov) closeQuiz();   // 고르는 퀴즈 카드가 떠 있으면 닫고(결과 없음) 꼭 푸는 문제를 먼저
      var g = a.o.grade >= 1 && a.o.grade <= 6 ? a.o.grade : undefined;
      var tsec = secFor(a.o.time, g || grade());
      var str = function (v) { return v == null ? '' : String(v) };
      if (!ok || !openQuiz({ grade: g, gate: { title: str(a.o.title), sub: str(a.o.sub), icon: str(a.o.icon), big: str(a.o.big), lose: str(a.o.lose), why: str(a.o.why), time: tsec, game: a.o.game || GAME, resolve: a.resolve } })) {
        a.resolve(PASS()); setTimeout(nextAsk, 0);
      }
    });
  }

  // ---------- 시험 손잡이 ----------
  window.PLAZA_QUIZ = {
    game: GAME,
    cfg: { DEFAULT_GRADE: DEFAULT_GRADE, ACTIVE_MIN: ACTIVE_MIN, ACTIVE_MAX: ACTIVE_MAX, DAY_MAX: DAY_MAX, GIFT_EVERY: GIFT_EVERY, GIFT_MAX: GIFT_MAX, BUBBLE_SEC: BUBBLE_SEC, DEF_SEC: DEF_SEC },
    ff: function (sec) { tick(sec || 1, true) },
    show: function () { loadBank(function (ok) { ok && showBubble() }) },
    open: openQuiz,
    ask: ask,
    asking: function () { return !!(ov && cur && cur.gate) },
    answer: function (k) { choose(k) },
    correctIndex: function () { return cur ? cur.order.indexOf(0) : -1 },
    timeUp: function () { if (cur && !cur.done) done(false, null, true) },   // 점검: 시간 끝을 바로
    coop: coop,   // 친구와 연결된 판인지(얼음 freeze.js가 게임을 붙잡을지 정할 때 씀, 2026-11-30)
    close: closeQuiz,
    load: loadBank,
    reset: function () { jdel('plaza.quizLog'); jdel('plaza.quizSeen'); active = 0; target = rnd(); if (phase !== 'open') { hideBubble(false); phase = 'wait' } },
    busy: busy,
    state: function () {
      return { phase: phase, hidden: !!(bub && bub.hidden), active: active, target: target, bubbleLeft: bub ? bubLeft : 0, grade: grade(), log: log(), paused: pausedBy, held: held ? held.length : -1, coop: coop(), bank: bankState,
        cur: cur ? { grade: cur.g, index: cur.i, subject: cur.s, q: cur.item.q, tries: cur.tries, done: cur.done, correct: cur.correct, timeout: cur.timeout, gate: !!cur.gate, title: cur.gate ? cur.gate.title : '', why: cur.gate ? cur.gate.why : '', big: cur.gate ? cur.gate.big : '', lose: cur.gate ? cur.gate.lose : '', time: cur.sec, left: cur.done ? 0 : Math.max(0, (cur.tmEnd - performance.now()) / 1000) } : null, asks: askQ.length };
    }
  };
  if (STUB) STUB.__q.splice(0).forEach(function (x) { ask(x[0]).then(x[1]) });   // quiz.js가 오기 전에 부른 꼭 푸는 문제
})();
