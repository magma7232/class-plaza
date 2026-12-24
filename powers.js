/* 특별 능력 목록·기록(2026-12-08 선생님: "그림자 금고(승부의 방)를 풀어서 얻는 특별한 선물에 다양한 기능을")
 * 광장(index.html)·게임 페이지의 선물 상자(games/gift.js)·승부의 방 페이지(games/hidden.html)가 같이 쓰는 약속. 그림·움직임은 광장 묶음 안 캐릭터3D/pipeline/plaza_powers.js
 *
 *  ★ 2026-12-17 선생님: "대시는 모두에게. 슈퍼 점프·하트 발자국은 승부의 방을 깨야 — 아무 승부의 방 1개를 깨면 슈퍼 점프, 또 하나를 깨면 하트 발자국.
 *    승부의 방을 많이 성공할수록 차별성이 있게" → 움직임 능력은 월드가 아니라 '성공한 승부의 방 수'(서로 다른 월드)로 열려요(MOVE, count()):
 *      💨 대시 = 모두 처음부터 · 🚀 슈퍼 점프 = 1번 성공 · 💗 하트 발자국 = 2번 성공 · 3번부터는 새 능력 없이 축하만
 *    (성공 기록은 학생 이름마다 — plaza.hidden[반|이름][월드].r === 1, 서버 반이면 hi.hid가 먼저, 다른 패드 기록은 plaza.pow.u)
 *  (예전 2026-12-08: 월드마다 능력 — 요리사 대시 · 하트 펫 · 피라미드 슈퍼 점프 · 사랑둥이 하트 발자국 · 카드 코드 월드 꼬리)
 *  선생님 기기는 모두 열린 것처럼 미리 보기만(기록은 안 함).
 *  고른 것(꼬리·펫·켜고 끄기)은 이 기기에 저장(plaza.pow · 선생님은 plaza.tpow). 가진 펫은 옷처럼 기기에(plaza.pets).
 *  다른 패드에서 연 능력도 알도록 광장이 서버 기록을 plaza.pow.u에 적어 두고, 게임 페이지는 그것도 함께 봐요.
 *  선물 꼬리(2026-12-10 선생님: "꼬리 효과가 멋있으니 더 많이"): 반짝이 꼬리를 하나라도 연 학생은 선물 상자에서 새 꼬리 8가지도 나와요
 *    (펫과 같은 방식: 가진 꼬리는 기기에 plaza.trails, 고르는 곳은 🏠 나의 집 → 👕 옷장 → 💫 꼬리 — 받아도 저절로 켜지지 않음)
 *  ★ 2026-12-10 다시(선생님: "반짝이 꼬리·선물 상자 꼬리·펫은 전부 선물 상자로만, 승부의 방을 하나라도 성공한 학생에게만 뜨게, 선생님이 원하면 학생에게 풀어 줄 수 있게"):
 *    - 꼬리 14가지(예전 월드 꼬리 6 + 선물 꼬리 8)와 펫 15가지는 모두 선물 상자에서만 나와요. 월드가 꼬리·펫을 바로 주지 않아요(하트 특공대 첫 펫도 없음)
 *    - 상자에 섞이는 조건 giftOpen(): 어느 월드든 승부의 방 도전에 한 번이라도 성공 · 또는 선생님이 「🎁 펫·꼬리 열어 주기」(서버 rec.pwo → hi.pwo, 게임 페이지는 wok.pwo, 기기 기억 plaza.pwo)
 *    - (2026-12-17) 슈퍼 점프·하트 발자국은 성공 수로(위 ★)
 */
(function () {
  if (window.PLAZA_POWERS) return;
  function jget(k, d) { try { var v = JSON.parse(localStorage.getItem(k)); return v == null ? d : v; } catch (e) { return d; } }
  function jput(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
  var Q = new URLSearchParams(location.search);

  // 승부의 방이 있는 월드(성공 기록을 세는 곳). 2026-12-17부터 월드마다 다른 능력은 없고 모두 kind "gift"(성공 = 수 하나 + 선물 상자에 펫·꼬리)
  var ABIL = {
    jangteo3d: { kind: "gift", icon: "🎁", name: "펫·꼬리 선물 상자", desc: "이제 선물 상자에서 펫과 반짝이 꼬리가 나와요", wn: "오늘은 내가 요리사!" },
    heart: { kind: "gift", icon: "🎁", name: "펫·꼬리 선물 상자", desc: "이제 선물 상자에서 펫과 반짝이 꼬리가 나와요", wn: "하트 특공대" },
    pyramid_run: { kind: "gift", icon: "🎁", name: "펫·꼬리 선물 상자", desc: "이제 선물 상자에서 펫과 반짝이 꼬리가 나와요", wn: "피라미드 대탈출" },
    sarang: { kind: "gift", icon: "🎁", name: "펫·꼬리 선물 상자", desc: "이제 선물 상자에서 펫과 반짝이 꼬리가 나와요", wn: "사랑둥이 대모험" },
    starlight: { kind: "gift", icon: "🎁", name: "펫·꼬리 선물 상자", desc: "이제 선물 상자에서 펫과 반짝이 꼬리가 나와요", wn: "하트별 구조대" },
    giant: { kind: "gift", icon: "🎁", name: "펫·꼬리 선물 상자", desc: "이제 선물 상자에서 펫과 반짝이 꼬리가 나와요", wn: "거인과 꼬마" },
    jelly: { kind: "gift", icon: "🎁", name: "펫·꼬리 선물 상자", desc: "이제 선물 상자에서 펫과 반짝이 꼬리가 나와요", wn: "젤리와 팡" },
    magnet: { kind: "gift", icon: "🎁", name: "펫·꼬리 선물 상자", desc: "이제 선물 상자에서 펫과 반짝이 꼬리가 나와요", wn: "자석 친구" },
    castle: { kind: "gift", icon: "🎁", name: "펫·꼬리 선물 상자", desc: "이제 선물 상자에서 펫과 반짝이 꼬리가 나와요", wn: "꿈빛 성 탐정단" },
    island: { kind: "gift", icon: "🎁", name: "펫·꼬리 선물 상자", desc: "이제 선물 상자에서 펫과 반짝이 꼬리가 나와요", wn: "하트섬 원정대" },
  };
  var ORDER = ["jangteo3d", "heart", "pyramid_run", "sarang", "starlight", "giant", "jelly", "magnet", "castle", "island"];
  // 움직임 능력(2026-12-17): n = 성공한 승부의 방 수가 이만큼이면 열림(0 = 모두에게 처음부터)
  var MOVE = {
    dash: { kind: "dash", n: 0, icon: "💨", name: "대시", desc: "순간 휙! 앞으로 빠르게 달려 나가요" },
    jump: { kind: "jump", n: 1, icon: "🚀", name: "슈퍼 점프", desc: "점프가 두 배 높아져요" },
    foot: { kind: "foot", n: 2, icon: "💗", name: "하트 발자국", desc: "걸을 때 하트 발자국이 남아요" },
  };
  var MOVE_ORDER = ["dash", "jump", "foot"];
  // 펫 15가지(코드로 그린 작은 3D, 모양은 plaza_powers.js). rarity 1 보통 · 2 희귀 · 3 전설
  var PETS = [
    ["pet_snail", "달팽이", "🐌", 1], ["pet_cat", "아기 고양이", "🐱", 1], ["pet_dog", "아기 강아지", "🐶", 1], ["pet_ball", "피구공", "🏐", 1],
    ["pet_chick", "병아리", "🐥", 1], ["pet_apple", "사과 친구", "🍎", 1], ["pet_hamster", "햄스터", "🐹", 1], ["pet_turtle", "아기 거북", "🐢", 1],
    ["pet_slime", "말랑 슬라임", "💧", 2], ["pet_penguin", "아기 펭귄", "🐧", 2], ["pet_bunny", "아기 토끼", "🐰", 2], ["pet_ghost", "꼬마 유령", "👻", 2],
    ["pet_dragon", "아기 용", "🐉", 3], ["pet_star", "별똥이", "🌟", 3], ["pet_robot", "꼬마 로봇", "🤖", 3],
    // 비밀 텃밭을 끝까지 가꾸면 받는 감자와 고구마 — 한 세트라 하나를 고르면 둘이 같이 따라다님(2026-12-24 선생님). 다섯째 칸 = 그 게임에서만(선물 상자에는 안 나옴)
    ["pet_veg", "감자와 고구마", "🥔🍠", 3, "farm"],
  ];
  var FARM_PETS = ["pet_veg"];
  var PET = {};
  PETS.forEach(function (p) { PET[p[0]] = { id: p[0], name: p[1], emoji: p[2], rarity: p[3], kind: "pet", only: p[4] || undefined }; });
  // 선물 상자에서 나오는 꼬리 8가지(2026-12-10). [id, 이름, 그림 글자, 희귀도, 꼬리 모양 t(plaza_powers.js trailEmit), 설명]
  //   그림 글자는 모두 Emoji 0.6(낡은 갤럭시탭에서도 보임). 꼬리를 하나라도 연 학생만 상자에 섞여요(TRAIL_GIFT_ALL = true면 누구나)
  var TRAIL_GIFT_ALL = false;
  // 선물 상자 한 번에 펫·꼬리(특별 선물)가 나올 확률(2026-12-17 선생님: "낮은 확률로") — gift.js pick·plaza_chars.js roll이 같이 씀
  var SPECIAL_P = 0.12;
  var TRAILS = [
    ["tr_note", "음표 꼬리", "🎵", 1, "note", "걸으면 알록달록 음표가 둥실둥실 떠올라요"],
    ["tr_clover", "네잎클로버 꼬리", "🍀", 1, "clover", "걸으면 행운의 네잎클로버가 팔랑팔랑 날려요"],
    ["tr_cloud", "솜구름 꼬리", "☁️", 1, "cloud", "걸으면 뒤에 몽글몽글 솜구름이 피어나요"],
    ["tr_hearts", "하트 풍선 꼬리", "💖", 2, "hearts", "걸으면 분홍 하트가 동동 떠올라요"],
    ["tr_snow", "눈송이 꼬리", "❄️", 2, "snow", "걸으면 반짝이는 눈송이가 사르르 내려요"],
    ["tr_gem", "보석 꼬리", "💎", 2, "gem", "걸으면 알록달록 보석이 톡톡 튀어 올라요"],
    ["tr_galaxy", "은하수 꼬리", "🌌", 3, "galaxy", "걸으면 별빛이 빙글빙글 은하수처럼 감겨요"],
    ["tr_firework", "불꽃놀이 꼬리", "🎆", 3, "firework", "걸으면 뒤에서 작은 불꽃이 펑펑 터져요"],
    // 예전 월드 꼬리 6가지도 이제 선물 상자에서(2026-12-10)
    ["tr_rainbow", "무지개 꼬리", "🌈", 2, "rainbow", "걸으면 뒤에 무지갯빛이 반짝여요"],
    ["tr_star", "별가루 꼬리", "⭐", 1, "star", "걸으면 노란 별이 반짝반짝 떨어져요"],
    ["tr_bubble", "젤리 방울 꼬리", "🍬", 1, "bubble", "걸으면 말랑한 방울이 동동 떠올라요"],
    ["tr_spark", "번개 꼬리", "⚡", 2, "spark", "걸으면 파란 번개가 찌릿찌릿 튀어요"],
    ["tr_fly", "나비 꼬리", "🦋", 2, "fly", "걸으면 작은 나비가 팔랑팔랑 날아요"],
    ["tr_petal", "꽃잎 꼬리", "🌸", 1, "petal", "걸으면 꽃잎이 바람에 살랑 날려요"],
  ];
  var TRAIL = {};
  TRAILS.forEach(function (t) { TRAIL[t[0]] = { id: t[0], name: t[1], emoji: t[2], rarity: t[3], kind: "trail", t: t[4], desc: t[5] }; });

  function isT() {
    try {
      if (window.PLAZA_TEACHER) return !!window.PLAZA_TEACHER(); // 게임 페이지(back.js)
      if (window.NET && NET.online) return NET.role === "teacher"; // 광장 서버 반
      return Q.has("teacher"); // 광장 시험판
    } catch (e) { return false; }
  }
  // 누구의 기록인지: 광장 coin.js who()·games.js hidRec·hidden.html RKEY와 같은 모양("반|이름", 서버 반이 아니면 "local")
  function who() {
    try {
      if (window.NET && NET.online && NET.name) return String(NET.room || "") + "|" + String(NET.name);
      if (window.NET) return "local";
    } catch (e) {}
    var room = Q.get("classroom") || Q.get("room") || "", nm = Q.get("name");
    return room && nm ? room + "|" + nm : "local";
  }
  function unlocked() {
    var o = {};
    if (isT() || Q.has("powall")) { ORDER.forEach(function (w) { o[w] = 1; }); return o; }
    var me = who();
    try {
      var a = jget("plaza.hidden", {}) || {}, r = a[me] || {};
      for (var w in r) if (r[w] && r[w].r === 1 && ABIL[w]) o[w] = 1;
      var c = jget("plaza.pow.u", null);
      if (c && c.who === me && Array.isArray(c.l)) c.l.forEach(function (w) { if (ABIL[w]) o[w] = 1; });
      var S = window.NET && NET.online && NET.hid;
      if (S) for (var k in S) if (S[k] && (S[k][0] | 0) === 1 && ABIL[k]) o[k] = 1;
    } catch (e) {}
    return o;
  }
  // 광장: 서버가 알려 준 성공 기록을 기기에 적어 둠(게임 페이지의 선물 상자가 펫을 넣을지 알게)
  function cacheUnlock() {
    if (isT()) return;
    var u = unlocked(), l = Object.keys(u), me = who(), c = jget("plaza.pow.u", null);
    if (!c || c.who !== me || !Array.isArray(c.l) || c.l.join() !== l.join()) jput("plaza.pow.u", { who: me, l: l });
    // 선생님이 열어 준 펫·꼬리(서버 hi.pwo · pwopen)도 기기에 적어 둠 → 게임 페이지의 선물 상자가 알게
    try { if (window.NET && NET.online && NET.name && NET.pwo != null) { var m = jget("plaza.pwo", null); if (!m || typeof m !== "object") m = {}; if (!!m[me] !== !!NET.pwo) { if (NET.pwo) m[me] = 1; else delete m[me]; jput("plaza.pwo", m); } } } catch (e) {}
  }
  // 처음부터 모두에게 열린 능력(2026-12-16): 대시(예전엔 요리사 승부의 방 = jangteo3d)
  var FREE = { jangteo3d: 1 };
  function has(w) { return !!(FREE[w] || unlocked()[w]); }
  // 성공한 승부의 방 수(서로 다른 월드). u = unlocked() 같은 {월드: 1}
  function count(u) { u = u || unlocked(); var n = 0; for (var w in u) if (u[w] && ABIL[w]) n++; return n; }
  // 성공 수 n에서 열리는 움직임 {dash, jump, foot}
  function movesAt(n) { var o = {}; MOVE_ORDER.forEach(function (k) { o[k] = (n | 0) >= MOVE[k].n ? 1 : 0; }); return o; }
  function moves() { return movesAt(count()); }
  // 성공 수가 a → b로 늘 때 새로 열린 움직임(MOVE 항목 목록)
  function gained(a, b) { return MOVE_ORDER.filter(function (k) { return MOVE[k].n > (a | 0) && MOVE[k].n <= (b | 0); }).map(function (k) { return MOVE[k]; }); }
  // 선생님이 이 학생에게 펫·꼬리를 열어 주었나(서버 반: NET.pwo, 게임 페이지·다른 때: 기기 기억 plaza.pwo {누구: 1|0})
  function teacherOpen() {
    try { if (window.NET && NET.online && NET.pwo != null) return !!NET.pwo; } catch (e) {}
    var m = jget("plaza.pwo", null); return !!(m && typeof m === "object" && m[who()]);
  }
  function setTeacherOpen(v) { var m = jget("plaza.pwo", null); if (!m || typeof m !== "object") m = {}; var k = who(); if (v) m[k] = 1; else delete m[k]; jput("plaza.pwo", m); fire(); }
  // 펫·꼬리가 선물 상자에 섞이나: 어느 월드든 승부의 방 도전 성공 한 번 · 선생님이 열어 줌 · 선생님 미리 보기
  function giftOpen() { if (isT() || TRAIL_GIFT_ALL) return true; return Object.keys(unlocked()).length > 0 || teacherOpen(); }
  // 비밀 텃밭의 감자·고구마 펫을 받은 학생(2026-12-24 선생님: "감자와 고구마도 얻으면 펫 잠금을 해금해서 다른 펫도 선물 상자에서")
  //   이름마다 기기 기억 plaza.farmPet {반|이름: 1}. 펫만 열림(꼬리는 예전처럼 승부의 방·선생님). 부르는 곳: 텃밭/src/plaza.js
  function farmOpen() { var m = jget("plaza.farmPet", null); return !!(m && typeof m === "object" && m[who()]); }
  function setFarmPets() {
    if (isT()) return false;
    var m = jget("plaza.farmPet", null), k = who(), fresh = false;
    if (!m || typeof m !== "object") m = {};
    if (!m[k]) { m[k] = 1; jput("plaza.farmPet", m); fresh = true; }
    FARM_PETS.forEach(function (id) { if (givePet(id)) fresh = true; });
    if (fresh) fire();
    return fresh;
  }
  function petsOn() { return giftOpen() || farmOpen(); }
  function prefKey() { return isT() ? "plaza.tpow" : "plaza.pow"; }
  function prefs() { var p = jget(prefKey(), null); return p && typeof p === "object" ? p : {}; }
  function setPref(k, v) { var p = prefs(); p[k] = v; jput(prefKey(), p); fire(); }
  function ownPets() { if (isT()) return PETS.map(function (p) { return p[0]; }); var v = jget("plaza.pets", []); return Array.isArray(v) ? v.filter(function (i) { return PET[i]; }) : []; }
  function givePet(id) {
    if (!PET[id] || isT()) return false;
    var v = jget("plaza.pets", []); if (!Array.isArray(v)) v = [];
    if (v.indexOf(id) >= 0) return false;
    v.push(id); jput("plaza.pets", v);
    if (!prefs().pet) setPref("pet", id); // 처음 받은 펫은 바로 데리고 다님
    newMark(1);
    fire();
    return true;
  }
  // 선물 꼬리: 승부의 방 도전에 한 번이라도 성공한 학생(또는 선생님이 열어 준 학생)만 상자에서 나와요. 선생님은 모두 가진 것처럼 미리 보기
  function trailsOn() { return giftOpen(); }
  function ownTrails() { if (isT()) return TRAILS.map(function (t) { return t[0]; }); var v = jget("plaza.trails", []); return Array.isArray(v) ? v.filter(function (i) { return TRAIL[i]; }) : []; }
  function giveTrail(id) {
    if (!TRAIL[id] || isT()) return false;
    var v = jget("plaza.trails", []); if (!Array.isArray(v)) v = [];
    if (v.indexOf(id) >= 0) return false;
    v.push(id); jput("plaza.trails", v);
    // 받아도 바로 켜지 않아요 — 🏠 우리 집 👕 옷장 「🌈 꼬리」 칸에서 골라 써요(2026-12-10 선생님: "항상 옷장에서")
    trailMark(1);
    fire();
    return true;
  }
  function trailCatalog() { return trailsOn() ? TRAIL : null; }
  // 옷장 「✨ 특별 능력」 칸에 새 것 표시(새 능력·새 펫·새 꼬리를 받으면 1, 그 칸을 열면 0)
  function newMark(v) { if (v === undefined) return !!jget("plaza.pow.new", 0); if (!isT()) jput("plaza.pow.new", v ? 1 : 0); return !!v; }
  // 옷장 「🌈 꼬리」 칸의 새 것 표시(새 월드 꼬리·선물 꼬리를 받으면 1, 그 칸을 열면 0)
  function trailMark(v) { if (v === undefined) return !!jget("plaza.trail.new", 0); if (!isT()) jput("plaza.trail.new", v ? 1 : 0); return !!v; }
  // 하트 특공대 도전 성공: 처음 펫 하나(보통 펫 중 아직 없는 것). 이미 펫이 있으면 없음. 선생님은 보여 주기만
  function firstPet() {
    return null; // 2026-12-10: 펫도 선물 상자에서만(하트 특공대가 첫 펫을 바로 주지 않음)
    if (!petsOn()) return null;
    var own = isT() ? [] : ownPets();
    if (own.length) return null;
    var pool = PETS.filter(function (p) { return p[3] === 1; });
    var id = pool[Math.floor(Math.random() * pool.length)][0];
    if (!isT()) givePet(id);
    return id;
  }
  // 선물 상자(gift.js·plaza_chars.js)에 섞을 펫 목록: 펫이 열린 학생만, 아직 없는 것만 뽑기에서 고름
  function petCatalog() { return petsOn() ? PET : null; }
  // 지금 켠 효과(내 화면·친구 화면이 같은 것을 그림). 열린 것만
  function active() {
    var m = moves(), p = prefs(), out = { dash: 0, jump: 0, foot: 0, trail: "", pet: "" };
    if (p.dash !== 0) out.dash = 1; // 대시는 모든 학생에게 처음부터(2026-12-16 선생님: "학생들도 대시 능력은 열어 줘")
    if (m.jump && p.jump !== 0) out.jump = 1; // 승부의 방 1번 성공(2026-12-17)
    if (m.foot && p.foot !== 0) out.foot = 1; // 승부의 방 2번 성공
    var tw = p.trail;
    // 꼬리는 옷장 「🌈 꼬리」 칸에서 고른 것만(고른 적이 없으면 꺼짐 — 2026-12-10 선생님: "항상 옷장에서")
    if (tw && TRAIL[tw] && ownTrails().indexOf(tw) >= 0) out.trail = TRAIL[tw].t; // 가진 꼬리만(선물 상자로 받은 것)
    if (p.pet !== "") { var own = ownPets(), pe = p.pet && own.indexOf(p.pet) >= 0 ? p.pet : own[0] || ""; out.pet = pe; }
    return out;
  }
  // 친구에게 보낼 칸(net.js myLook → 서버 lk.pw). 꼬리·펫·발자국만(대시·점프는 움직임으로 보임)
  function lookPw() { var a = active(); return a.trail || a.pet || a.foot ? { t: a.trail, p: a.pet, f: a.foot } : null; }
  var subs = [];
  function fire() { subs.forEach(function (f) { try { f(); } catch (e) {} }); }

  window.PLAZA_POWERS = {
    ABIL: ABIL, ORDER: ORDER, SPECIAL_P: SPECIAL_P, MOVE: MOVE, MOVE_ORDER: MOVE_ORDER, count: count, movesAt: movesAt, moves: moves, gained: gained, PETS: PETS, PET: PET, TRAILS: TRAILS, TRAIL: TRAIL,
    trailsOn: trailsOn, ownTrails: ownTrails, giveTrail: giveTrail, trailCatalog: trailCatalog, trailItem: function (id) { return TRAIL[id] || null; }, newMark: newMark, trailMark: trailMark,
    // 옷장 「✨ 특별 능력」 칸을 보일지: 꼬리가 아닌 능력(대시·점프·발자국·펫)이 하나라도 열렸나. 꼬리는 따로 「🌈 꼬리」 칸(늘 보임)
    free: function (w) { return !!FREE[w]; },
    anyOpen: function () { return true; /* 대시는 모두에게 열려 있어서 「✨ 특별 능력」 칸은 늘 보여요(2026-12-16) */ },
    farmOpen: farmOpen, setFarmPets: setFarmPets,
    giftOpen: giftOpen, teacherOpen: teacherOpen, setTeacherOpen: setTeacherOpen,
    isT: isT, who: who, unlocked: unlocked, has: has, petsOn: petsOn, cacheUnlock: cacheUnlock,
    prefs: prefs, setPref: setPref, ownPets: ownPets, givePet: givePet, firstPet: firstPet, petCatalog: petCatalog,
    petItem: function (id) { return PET[id] || null; },
    active: active, lookPw: lookPw, onChange: function (f) { subs.push(f); }, fire: fire,
  };
})();
