/* 우리 반 광장 마을 · 통신 어댑터 (net.js)
 *
 * 게임과 통신을 잇는 "콘센트" 역할을 해요. 게임 코드는 이 파일의 NET.* 만 부르고,
 * 실제로 누가 편지를 배달하는지는 여기서만 정해요.
 *
 *   광장(모이기·OX 퀴즈·팀 대결·반 전체 월드) → Cloudflare 서버(CloudLink)
 *   모둠 월드(구름 빵집)                     → PeerJS로 모둠끼리 직접 연결(GroupLink)
 *                                              연결이 안 되면 그 모둠만 자동으로 Cloudflare로 전해요.
 *   혼자 월드(그림자 숲)                      → 통신 없이 각자 기기에서
 *
 * 서버가 없을 때(미리보기, 파일로 열기)는 지금처럼 가짜 친구 24명과 노는 시험판으로 켜져요.
 *
 * 다른 서비스로 옮기고 싶으면 CloudLink 의 connect/send 부분만 바꾸면 돼요.
 */
(function () {
  "use strict";

  // ----- 바꿀 수 있는 설정 -----
  var CONFIG = Object.assign(
    {
      server: "", // 비워 두면 게임이 올라간 주소를 그대로 써요
      peer: window.PEER_OPTS || {}, // PeerJS 연결 설정은 peer-config.js 에서 바꿔요. 비워 두면 PeerJS 무료 연결 서버를 써요
      sendEvery: 0.1, // 내 위치를 보내는 간격(초) — 2026-12-03 선생님: 초당 10번(예전 5번은 친구가 끊겨 보임)
      groupWait: 10, // 모둠 방장이 친구를 기다리는 최대 시간(초)
      classWait: 12, // 반 전체·팀 대결에서 선생님 기기가 기다리는 최대 시간(초)
      p2pTimeout: 8, // PeerJS 연결을 기다리는 시간(초). 넘으면 Cloudflare로 전해요
    },
    window.NET_CONFIG || {}
  );

  var FUR = [16114632, 13011546, 15907014, 12573941, 16769162, 16448250, 12171716, 16229212, 11069129, 13482224, 9136970, 16765352];
  var SHIRT = [16739179, 5090295, 5361510, 16766011, 8675063, 16749099, 2148759, 15754645, 16777215, 3382e3];

  function $(id) {
    return document.getElementById(id);
  }
  function now() {
    return performance.now() / 1000;
  }
  function rid(n) {
    var s = "",
      c = "abcdefghijkmnopqrstuvwxyz23456789";
    for (var i = 0; i < n; i++) s += c[Math.floor(Math.random() * c.length)];
    return s;
  }
  function hash(str) {
    var h = 2166136261;
    for (var i = 0; i < str.length; i++) {
      h ^= str.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return h >>> 0;
  }
  function store(k, v) {
    try {
      if (v === undefined) return localStorage.getItem(k);
      localStorage.setItem(k, v);
    } catch (e) {}
    return null;
  }
  function shuffle(a) {
    for (var i = a.length - 1; i > 0; i--) {
      var j = Math.floor(Math.random() * (i + 1)),
        t = a[i];
      a[i] = a[j];
      a[j] = t;
    }
    return a;
  }
  function roomSlug(r) {
    return String(r || "").trim().toLowerCase().replace(/\s+/g, "");
  }

  // ======================================================================
  // CloudLink: Cloudflare 서버와의 연결 (자동 재연결 포함)
  // ======================================================================
  function CloudLink(net) {
    this.net = net;
    this.ws = null;
    this.ready = false;
    this.wantOpen = false;
    this.retry = 0;
    this.joinMsg = null;
  }
  CloudLink.prototype.url = function (room) {
    var base = CONFIG.server || location.origin;
    return base.replace(/^http/, "ws") + "/ws?room=" + encodeURIComponent(room);
  };
  CloudLink.prototype.open = function (room, joinMsg) {
    var self = this;
    this.room = room;
    this.joinMsg = joinMsg;
    this.wantOpen = true;
    var ws;
    try {
      ws = new WebSocket(this.url(room));
    } catch (e) {
      this.net.onCloudClosed(true);
      return;
    }
    this.ws = ws;
    this.lastRecv = Date.now(); // 새 연결을 만드는 동안 오래된 '마지막 소식' 때문에 바로 끊지 않게(검토)
    ws.onopen = function () {
      self.retry = 0;
      self.lastRecv = Date.now();
      self.closingSince = 0;
      ws.send(JSON.stringify(self.joinMsg));
    };
    ws.onmessage = function (ev) {
      self.lastRecv = Date.now();
      if (ev.data === "pong") return;
      var m;
      try {
        m = JSON.parse(ev.data);
      } catch (e) {
        return;
      }
      if (m.t === "hi") self.ready = true;
      self.net.onCloud(m);
    };
    ws.onclose = function (ev) {
      self.ready = false;
      if (self.ws !== ws) return;
      self.ws = null;
      if (ev && (ev.code === 4000 || ev.code === 4001) && self.net.setFreeze && self.net.started) self.net.setFreeze(false); // 얼음 판이 안내 판을 덮지 않게(2026-12-01)
      if (ev && ev.code === 4000) return self.net.kicked(); // 다른 기기·창에서 같은 이름으로 들어옴
      if (ev && ev.code === 4001) { if (self.net.started && self.net.classClosed) self.net.classClosed(); return; } // 수업 문 닫힘('closed' 편지를 못 받았어도 안내)
      if (ev && ev.code === 1012) {
        // 선생님이 백업을 되돌렸어요: 되돌린 집으로 다시 들어와요(옛 집으로 덮어쓰지 않게)
        try {
          var u = new URL(location.href);
          u.searchParams.set("back", "1");
          location.replace(u.href);
        } catch (e) {
          location.reload();
        }
        return;
      }
      self.net.onCloudClosed(false);
      if (!self.wantOpen) return;
      var wait = Math.min(10, 1 + self.retry * 2);
      self.retry++;
      setTimeout(function () {
        if (self.wantOpen && !self.ws) self.open(self.room, self.joinMsg);
      }, wait * 1000);
    };
    ws.onerror = function () {};
    // 살아 있음 확인 'ping': 10초마다(예전 5초), 사과 문제 카드를 보는 동안은 25초마다 — 무료 요금제는 받은 편지 20개 = 요청 1개(2026-11-30)
    // 70초 넘게 아무 소식이 없으면 새로 연결(25초 ping이면 서버 pong이 그 안에 옴)
    if (!this.pingTimer)
      this.pingTimer = setInterval(function () {
        var w = self.ws;
        if (!w) return;
        var gap = NET.quiet && NET.quiet() ? 25000 : 10000;
        if (w.readyState === 1 && Date.now() - (self.pingAt || 0) >= gap - 500) {
          self.pingAt = Date.now();
          w.send("ping");
        }
        // 오래 아무 소식이 없으면 연결을 새로 만들어요
        if (Date.now() - (self.lastRecv || Date.now()) > 70000 || (w.readyState === 2 && Date.now() - (self.closingSince || (self.closingSince = Date.now())) > 5000)) {
          self.closingSince = 0;
          self.ws = null;
          self.ready = false;
          try {
            w.onclose = null;
            w.close();
          } catch (e) {}
          self.net.onCloudClosed(false);
          if (self.wantOpen) self.open(self.room, self.joinMsg);
        }
      }, 5000);
  };
  // 화면을 껐다 켜면(안드로이드) 웹소켓이 열린 것처럼 보여도 죽어 있을 때가 있어요
  // → 'ping'을 보내 보고 3.5초 안에 아무 소식이 없을 때만 새로 연결(멀쩡한 연결은 그대로: 다시 들어오면 서버가 새 번호를 줘서 모둠·방장이 바뀜)
  // 닫히는 중인 연결(다른 기기에서 같은 이름으로 들어와 서버가 끊은 것 등)은 원래 onclose가 처리하게 둬요(검토)
  CloudLink.prototype.wake = function () {
    var self = this;
    if (!this.wantOpen || NET.kickedOut || this.probing) return;
    var w = this.ws;
    if (w && w.readyState >= 2) return;
    var t0 = Date.now();
    if (w && w.readyState === 1)
      try {
        w.send("ping");
      } catch (e) {}
    this.probing = setTimeout(function () {
      self.probing = 0;
      if (!self.wantOpen || NET.kickedOut) return;
      var w2 = self.ws;
      if (!w2) return void self.open(self.room, self.joinMsg); // (끊긴 채 다시 잇기 시계가 멈춰 있었으면)
      if (w2 !== w || w2.readyState !== 1 || (self.lastRecv || 0) >= t0) return; // 그사이 새 연결·닫히는 중·소식이 옴
      self.ws = null;
      self.ready = false;
      try {
        w2.onclose = null;
        w2.close();
      } catch (e) {}
      self.net.onCloudClosed(false);
      self.open(self.room, self.joinMsg);
    }, 3500);
  };
  CloudLink.prototype.close = function () {
    this.wantOpen = false;
    if (this.ws)
      try {
        this.ws.close();
      } catch (e) {}
    this.ws = null;
  };
  CloudLink.prototype.send = function (obj) {
    if (!this.ws || this.ws.readyState !== 1 || !this.ready) return false;
    this.ws.send(JSON.stringify(obj));
    return true;
  };

  // ======================================================================
  // GroupLink: 모둠 월드용. PeerJS로 직접 연결하고, 안 되면 Cloudflare로 전해요.
  // 방장(host)이 별과 점수를 정하고, 모둠 친구들은 방장 화면을 따라가요.
  // ======================================================================
  function GroupLink(net, opts) {
    this.net = net;
    this.key = opts.key; // 모둠을 구별하는 이름
    this.isHost = opts.isHost;
    this.hostId = opts.hostId; // 방장의 반 접속 id
    this.onData = opts.onData;
    this.conns = {}; // (방장) 친구 id -> PeerJS 연결
    this.conn = null; // (친구) 방장으로 가는 PeerJS 연결
    this.p2p = false;
    this.started = now();
    this.dead = false;
    net.cloud.send({ t: "setg", g: this.key });
    this.start();
  }
  GroupLink.prototype.peerIdFor = function () {
    return ("uriban-" + hash(this.net.room) + "-" + this.key).replace(/[^a-zA-Z0-9-]/g, "-");
  };
  GroupLink.prototype.start = function () {
    var self = this;
    if (typeof window.Peer !== "function") return; // PeerJS를 못 불러오면 서버로만 전해요
    try {
      if (this.isHost) {
        this.peer = new window.Peer(this.peerIdFor(), CONFIG.peer);
        this.peer.on("connection", function (c) {
          var who = c.metadata && c.metadata.id;
          if (!who) return;
          c.on("open", function () {
            self.conns[who] = c;
            self.p2p = true;
          });
          c.on("data", function (d) {
            if (!self.dead) self.onData(d, who, "p2p");
          });
          c.on("close", function () {
            if (self.conns[who] === c) delete self.conns[who];
          });
        });
      } else {
        this.peer = new window.Peer(undefined, CONFIG.peer);
        this.peer.on("open", function () {
          self.connectToHost();
        });
      }
      this.peer.on("error", function () {
        // 방장이 아직 준비가 안 됐으면 조금 뒤에 다시 시도해요
        if (!self.isHost && !self.dead && now() - self.started < CONFIG.p2pTimeout + 20)
          setTimeout(function () {
            self.connectToHost();
          }, 1500);
      });
    } catch (e) {
      this.peer = null;
    }
  };
  GroupLink.prototype.connectToHost = function () {
    var self = this;
    if (this.dead || !this.peer || this.peer.destroyed || (this.conn && this.conn.open)) return;
    try {
      var c = this.peer.connect(this.peerIdFor(), { metadata: { id: this.net.id }, serialization: "json" });
      c.on("open", function () {
        self.conn = c;
        self.p2p = true;
      });
      c.on("data", function (d) {
        if (!self.dead) self.onData(d, self.hostId, "p2p");
      });
      c.on("close", function () {
        if (self.conn === c) self.conn = null;
      });
    } catch (e) {}
  };
  // 방장 → 모둠 친구 모두, 친구 → 방장
  GroupLink.prototype.send = function (msg, members) {
    if (this.dead) return;
    if (this.isHost) {
      var needCloud = false;
      for (var i = 0; i < members.length; i++) {
        var c = this.conns[members[i]];
        if (c && c.open) c.send(msg);
        else needCloud = true;
      }
      if (needCloud) this.net.cloud.send({ t: "g", m: msg });
    } else {
      if (this.conn && this.conn.open) this.conn.send(msg);
      else this.net.cloud.send({ t: "g", m: msg, to: this.hostId });
    }
  };
  GroupLink.prototype.status = function () {
    if (this.isHost) return Object.keys(this.conns).length ? "p2p" : now() - this.started > CONFIG.p2pTimeout ? "cloud" : "wait";
    return this.conn && this.conn.open ? "p2p" : now() - this.started > CONFIG.p2pTimeout ? "cloud" : "wait";
  };
  GroupLink.prototype.close = function () {
    this.dead = true;
    try {
      if (this.peer) this.peer.destroy();
    } catch (e) {}
    this.net.cloud.send({ t: "setg", g: null });
  };

  // ======================================================================
  // NET: 게임과 통신을 잇는 본체
  // ======================================================================
  var NET = {
    online: false,
    role: null,
    id: null,
    name: "",
    room: "",
    G: null,
    peers: {}, // id -> {id,name,role,look,e,tx,tz,ta,fl,l,seen,gpos}
    replaying: false,
    allow: {},
    world: null, // 선생님이 연 월드 정보 {i, mode, sess, assign, hosts, hostId, opened}
    arena: null, // 지금 들어가 있는 월드 활동 상태
    sendT: 0,
    lastSent: null,
    lastL: null,
    pendingHi: null,
  };
  window.NET = NET;
  // 깨어날 때(화면 켜짐·앱으로 돌아옴): 서버 연결 확인
  function onWake() {
    if (document.visibilityState === "hidden") return;
    if (NET.cloud && NET.started) NET.cloud.wake();
  }
  document.addEventListener("visibilitychange", onWake);
  addEventListener("pageshow", onWake);
  addEventListener("online", onWake);
  // 이 자리로 다시 불러오기(반 코드·이름 그대로 바로 들어옴): 그림 문맥이 안 돌아오거나 뒤로-앞으로 캐시에서 되살아났을 때
  function stashTeacherPw() {
    try {
      if (NET.online && NET.role === "teacher" && NET.pw) sessionStorage.setItem("uriban-tpw", NET.pw); // 이 탭에서만(창을 닫으면 사라짐), 돌아와 들어오면 바로 지움
    } catch (e) {}
  }
  // 선생님이 포털로 게임에 갔다가 돌아오면(주소에 back=1) 비밀번호를 다시 치지 않게
  addEventListener("pagehide", stashTeacherPw);
  window.PLAZA_RELOAD_BACK = function () {
    try {
      if (NET.online) {
        stashTeacherPw();
        var u = new URL(location.href);
        u.searchParams.set("back", "1");
        location.replace(u.href);
        return;
      }
    } catch (e) {}
    location.reload();
  };

  // 들어온 역할을 주소에 남겨 둬요(2026-12-01 점검: 로그인 화면의 「선생님으로 들어가기」로 들어온 선생님이 게임에서 돌아오거나(back=1)
  // 다시 불러오면 주소에 teacher가 없어서, 기기에 남은 학생 이름(uriban-name)으로 학생 로그인 → 그 이름의 진짜 학생이 튕겼음).
  // 선생님이면 ?teacher를 붙이고(돌아올 주소 backUrl·PLAZA_RELOAD_BACK이 이 주소를 그대로 씀), 학생이면 떼요. 화면은 바뀌지 않아요(replaceState)
  NET.markRole = function (role) {
    try {
      var u = new URL(location.href), has = u.searchParams.has("teacher");
      if (role === "teacher" && !has) u.searchParams.set("teacher", "");
      else if (role === "student" && has) u.searchParams.delete("teacher");
      else return;
      if (NET.room && !u.searchParams.get("room")) u.searchParams.set("room", NET.room); // 반 코드도(돌아올 때 바로 같은 반으로)
      history.replaceState(history.state, "", u.toString().replace(/([?&]teacher)=(&|$)/, "$1$2"));
    } catch (e) {}
  };

  // ---------------------------------------------------------------- 시작
  NET.boot = function (startGame) {
    NET.startGame = startGame;
    if (location.protocol === "file:" && !CONFIG.server) return startGame();
    var done = false;
    var back = /[?&]back=1(&|$)/.test(location.search);
    function dropPw() {
      try {
        sessionStorage.removeItem("uriban-tpw");
      } catch (e) {}
    }
    // 다시 불러오기(back=1)는 화면을 막 켜서 와이파이가 늦게 붙을 수 있어 조금 더 기다려요(검토: 3초면 가짜 친구 시험판으로 켜졌음)
    // 2026-12-01: 진짜 서버 주소(workers.dev)에서는 서버 답이 늦어도(첫 접속·학교 와이파이) 가짜 친구 시험판으로 넘어가지 않고
    // '연결하는 중'을 보여 주며 계속 다시 물어요(예전: 3초 안에 답이 없으면 시험판으로 켜져 학생이 '시험판이에요'를 봤음)
    var onServer = !!CONFIG.server || /\.workers\.dev$/i.test(location.hostname);
    var wait = null;
    function waitBox(slow) {
      if (!wait) {
        wait = document.createElement("div");
        wait.id = "netWait";
        wait.style.cssText = "position:fixed;inset:0;z-index:61;display:flex;align-items:center;justify-content:center;background:linear-gradient(160deg,#dff1ff,#fef6e4);font-family:inherit;text-align:center;color:#3a4a60";
        document.body.appendChild(wait);
      }
      wait.innerHTML = '<div style="background:#fff;border-radius:26px;padding:26px 24px;box-shadow:0 12px 40px rgba(30,60,100,.22);width:min(420px,88vw)"><div style="font-size:24px;font-weight:900;margin-bottom:8px">🏡 우리 반 광장에 연결하는 중…</div>' +
        (slow ? '<div style="font-size:15px;font-weight:700;color:#5a6b80;line-height:1.6">조금 오래 걸려요. 와이파이가 켜져 있는지 봐 주세요.</div><button id="netWaitRe" style="margin-top:14px;border:0;border-radius:999px;padding:12px 26px;font-size:17px;font-weight:900;background:#2f8cff;color:#fff">다시 해 보기</button>' :
        '<div style="font-size:15px;font-weight:700;color:#5a6b80">잠깐만 기다려 주세요</div>') + "</div>";
      var re = document.getElementById("netWaitRe");
      if (re) re.onclick = function () { location.reload(); };
    }
    function waitOff() {
      if (wait && wait.parentNode) wait.parentNode.removeChild(wait);
      wait = null;
    }
    var timer = onServer
      ? setTimeout(function () { if (!done) waitBox(false); }, 1500)
      : setTimeout(function () {
          if (!done) {
            done = true;
            dropPw();
            startGame();
          }
        }, back ? 9000 : 3000);
    var slowT = onServer ? setTimeout(function () { if (!done) waitBox(true); }, 15000) : 0;
    var t0 = Date.now();
    (function hello() {
      fetch((CONFIG.server || "") + "/api/hello", { cache: "no-store" })
        .then(function (r) {
          return r.ok ? r.json() : null;
        })
        .then(function (j) {
          if (done) return;
          if (onServer && !(j && j.app === "uriban-plaza")) return void setTimeout(hello, 2000); // 서버 주소면 시험판으로 안 넘어가고 다시
          done = true;
          clearTimeout(timer);
          clearTimeout(slowT);
          waitOff();
          if (j && j.app === "uriban-plaza") NET.showLogin();
          else dropPw(), startGame();
        })
        .catch(function () {
          if (done) return;
          if (onServer) return void setTimeout(hello, 2000); // 서버 주소: 붙을 때까지 다시(시험판으로 안 넘어감)
          if (back && Date.now() - t0 < 7000) return void setTimeout(hello, 1500); // 와이파이가 아직 안 붙었으면 한 번 더
          done = true;
          clearTimeout(timer);
          dropPw();
          startGame();
        });
    })();
  };

  NET.showLogin = function () {
    var q = new URLSearchParams(location.search);
    var room = q.get("room") || q.get("반") || store("uriban-room") || "";
    var name = store("uriban-name") || "";
    var teacherMode = q.has("teacher");
    var css = document.createElement("style");
    css.textContent =
      "#netLogin{position:fixed;inset:0;z-index:60;display:flex;align-items:center;justify-content:center;background:linear-gradient(160deg,#dff1ff,#fef6e4);font-family:inherit}" +
      "#netLogin .box{width:min(420px,90vw);background:#fff;border-radius:26px;padding:24px 22px 20px;box-shadow:0 12px 40px rgba(30,60,100,.22);text-align:center}" +
      "#netLogin h1{margin:0 0 4px;font-size:26px}#netLogin p{margin:0 0 14px;color:#5a6b80;font-weight:600;font-size:15px;line-height:1.5}" +
      "#netLogin label{display:block;text-align:left;font-size:14px;font-weight:800;color:#5a6b80;margin:10px 4px 4px}" +
      "#netLogin input{width:100%;box-sizing:border-box;border:2px solid #dbe4ee;border-radius:14px;padding:13px;font-size:19px;font-weight:800;-webkit-user-select:text;user-select:text}" +
      "#netLogin input:focus{border-color:#2f8cff}" +
      "#netLogin button{display:block;width:100%;border-radius:999px;padding:15px;font-size:19px;font-weight:900;margin-top:14px;background:#2f8cff;color:#fff}" +
      "#netLogin .sub{background:none;color:#5a6b80;font-size:14px;padding:8px;margin-top:6px;text-decoration:underline}" +
      "#netLogin .err{color:#d6336c;font-weight:800;font-size:15px;min-height:20px;margin-top:10px}" +
      "#netLogin .back{display:none;font-size:22px;font-weight:900;color:#3d4d61}#netLogin.auto .box{display:none}#netLogin.auto .back{display:block}" +
      "#netChip{position:fixed;left:calc(10px + env(safe-area-inset-left));bottom:calc(10px + env(safe-area-inset-bottom));z-index:5;padding:5px 11px;border-radius:999px;background:rgba(255,255,255,.88);font-size:13px;font-weight:800;color:#3d4d61;pointer-events:none;box-shadow:0 2px 8px rgba(30,60,100,.15)}" +
      "#netPanel .pb,#netGate .pb{font-size:14px}#netLink{font-size:12px;word-break:break-all;color:#3d4d61;background:#f3f6fa;border-radius:10px;padding:8px;margin:6px 0;font-weight:700;-webkit-user-select:text;user-select:text}";
    document.head.appendChild(css);
    var d = document.createElement("div");
    d.id = "netLogin";
    d.innerHTML =
      '<div class="box"><h1>🏡 우리 반 광장 마을</h1><p id="nlWho">이름을 적고 들어와요</p>' +
      '<label for="nlRoom">반 코드</label><input id="nlRoom" maxlength="20" autocomplete="off" placeholder="예: 4-2반">' +
      '<div id="nlNameBox"><label for="nlName">내 이름</label><input id="nlName" maxlength="10" autocomplete="off" placeholder="예: 김하늘"></div>' +
      '<div id="nlPwBox" hidden><label for="nlPw">선생님 비밀번호</label><input id="nlPw" type="password" maxlength="40" placeholder="처음이면 새로 정해요(4글자 이상)"></div>' +
      '<button id="nlGo">들어가기</button><div class="err" id="nlErr"></div></div>' + // 「선생님으로 들어가기」 단추는 없앰(2026-12-02 선생님: 학생이 눌러 자기 반을 만들어 놀 수 있어서) — 선생님은 선생님 주소(?teacher)로

      '<div class="back">🏡 광장으로 돌아가는 중…</div>';
    document.body.appendChild(d);
    $("nlRoom").value = room;
    $("nlName").value = name;
    var setTeacher = function (on) {
      teacherMode = on;
      $("nlNameBox").hidden = on;
      $("nlPwBox").hidden = !on;
      $("nlWho").textContent = on ? "선생님 비밀번호로 들어와요" : "이름을 적고 들어와요";
    };
    setTeacher(teacherMode);
    if (room && q.get("room")) $("nlRoom").parentNode && ($("nlRoom").readOnly = false);
    var go = function () {
      var r = $("nlRoom").value.trim();
      var n = $("nlName").value.trim();
      var pw = $("nlPw").value;
      $("nlErr").textContent = "";
      if (!r) return ($("nlErr").textContent = "반 코드를 적어 주세요"), $("nlRoom").focus();
      if (!teacherMode && !n) return ($("nlErr").textContent = "이름을 적어 주세요"), $("nlName").focus();
      if (teacherMode && pw.length < 4) return ($("nlErr").textContent = "비밀번호는 4글자 이상이에요"), $("nlPw").focus();
      store("uriban-room", r);
      if (!teacherMode) store("uriban-name", n);
      $("nlGo").disabled = true;
      $("nlGo").textContent = "들어가는 중…";
      NET.connect(r, teacherMode ? "teacher" : "student", n, pw);
    };
    $("nlGo").onclick = go;
    // 미니게임에서 돌아오면 같은 이름으로 바로 들어가요(2026-11-27 선생님: "광장으로 갈 때 자동 로그인 화면 없이 바로" →
    // 입력 칸은 숨기고 '광장으로 돌아가는 중…'만, 들어가지 못하면(오류) 그때 입력 칸을 다시 보여 줌 — NET.loginError가 auto를 뗌)
    var autoBack = function () { d.classList.add("auto"); setTimeout(go, 50); };
    // 선생님 비밀번호가 이 탭에 잠깐 맡겨져 있으면(선생님이 게임에 갔다 왔거나 다시 불러옴) 주소에 teacher가 없어도 선생님으로(2026-12-01)
    var tpw = null;
    if (q.get("back") === "1") {
      try {
        tpw = sessionStorage.getItem("uriban-tpw");
        sessionStorage.removeItem("uriban-tpw");
      } catch (e) {}
    }
    if (tpw && room) {
      setTeacher(true);
      $("nlPw").value = tpw;
      autoBack();
    } else if (q.get("back") === "1" && !teacherMode && room && name) autoBack();
    ["nlRoom", "nlName", "nlPw"].forEach(function (k) {
      $(k).addEventListener("keydown", function (e) {
        if (e.key === "Enter") go();
      });
    });
  };

  NET.loginError = function (msg) {
    var b = $("nlGo");
    if (b) {
      b.disabled = false;
      b.textContent = "들어가기";
    }
    if ($("nlErr")) $("nlErr").textContent = msg;
    var L = document.getElementById("netLogin");
    if (L) L.classList.remove("auto");   // 바로 들어가기가 안 됐으면 입력 칸을 다시 보여 줌
  };

  NET.connect = function (room, role, name, pw) {
    NET.room = room;
    NET.roomSlug = roomSlug(room);
    NET.role = role;
    NET.name = role === "teacher" ? "선생님" : name;
    NET.pw = pw;
    var cid = sessionStorage.getItem("uriban-cid");
    if (!cid) {
      cid = rid(12);
      try {
        sessionStorage.setItem("uriban-cid", cid);
      } catch (e) {}
    }
    var h = hash(NET.name);
    NET.look = [h % FUR.length, (h >>> 5) % SHIRT.length, 0];
    NET.cloud = new CloudLink(NET);
    var lk = NET.myLook();
    NET.lkSent = JSON.stringify(lk);
    NET.cloud.open(room, { t: "join", cid: cid, role: role, name: name, pw: pw, look: NET.look, lk: lk });
  };

  // ---------------------------------------------------------------- 서버에서 온 편지
  NET.onCloud = function (m) {
    if (window.PLAZA_COIN) { try { PLAZA_COIN.onCloud(m); } catch (e) {} } // 사과 코인(coin.js): hi·coin·coinon·coins
    if (window.PLAZA_MAIL) { try { PLAZA_MAIL.onCloud(m); } catch (e) {} } // 우체통(mail.js, 2026-12-17): hi·mnew·mlist·inbox·mpost·msend·coins
    if (window.PLAZA_WISH) { try { PLAZA_WISH.onCloud(m); } catch (e) {} } // 분수 코인·산신령·대왕 사과(wish.js, 2026-12-22): hi.wish
    if (window.PLAZA_WX) { try { PLAZA_WX.onCloud(m); } catch (e) {} } // 광장 날씨(plaza_weather.js, 2026-12-22): hi.wx · wx
    if (window.TAG) { try { TAG.onCloud(m); } catch (e) { console.warn("tag", e); } } // 감염 술래잡기(tag.js, 2026-12-23): hi.tag · tag · roster
    switch (m.t) {
      case "err":
        NET.cloud.close();
        if (!NET.started) NET.loginError(m.m);
        else {
          // 다시 붙다가 막혔으면(잠깐 문 닫힘·방이 꽉 참) 조금 뒤 다시 해 봐요(검토: 그대로 멈춰 있었음)
          NET.status("⚠️ " + m.m);
          clearTimeout(NET.errRetry);
          NET.errRetry = setTimeout(function () {
            if (!NET.cloud.ws && !NET.kickedOut) NET.cloud.open(NET.cloud.room, NET.cloud.joinMsg);
          }, 20000);
        }
        return;
      case "hi":
        NET.id = m.id;
        NET.role = m.role;
        NET.usage = m.usage;
        NET.gateUntil = m.gate || 0;
        NET.gateAuto = !!m.gauto; // 선생님이 들어와서 저절로 열린 문(2026-12-01)
        NET.ticket = m.ticket || null;
        NET.myPlot = typeof m.plot === "number" ? m.plot : null;
        NET.plots = Object.create(null); // 이름이 "constructor" 같은 학생도 엉뚱한 값을 안 읽게(2026-12-01)
        for (var pk in m.plots || {}) if (Object.prototype.hasOwnProperty.call(m.plots, pk)) NET.plots[pk] = m.plots[pk];
        NET.yards = m.yards || {};
        NET.plqs = m.plqs && typeof m.plqs === "object" ? m.plqs : {}; // 집 간판(2026-12-02): {이름: [간판, 글자색, 집 모양]}
        NET.plqMe = m.saved && m.saved.plq ? m.saved.plq : null; // 내가 뽑은 간판들 {own, s, c}
        NET.prog = m.prog || { stars: 0, mood: "auto" };
        if (typeof m.board === "string") NET.boardText = m.board;
        NET.recallLeft = m.recall || 0;
        NET.fr3d = m.fr3d !== false; // 옛 서버(칸 없음)는 켬 — 그래도 친구 모습(lk)이 안 오니 모두 구슬 캐릭터
        NET.frz = !!m.frz; // 얼음(2026-11-30, 옛 서버는 칸 없음 = 얼음 아님)
        NET.wx = typeof m.wx === "string" ? m.wx : null; // 광장 날씨(2026-12-22): 광장 그림(plaza_weather.js)이 늦게 오면 이것을 읽음
        NET.frzLeft = m.frz && m.frzLeft > 0 ? m.frzLeft : 0; // 저절로 풀리기까지 남은 ms(2026-12-01, 옛 서버는 없음)
        NET.frzKnown = "frz" in m;
        if (m.fresh && m.role === "student") NET.forgetName(NET.name); // 학생 명단(2026-12-06): 명단에 처음 오른 이름 → 이 기기에 남은 같은 이름의 옛 기록(지운 학생)을 지움
        NET.hid = m.hid && typeof m.hid === "object" ? m.hid : null; // 그림자 금고 요약(2026-12-06) {월드: [r, 남은 ms]} — games.js hidRec이 이 기기 기록보다 먼저 봄
        NET.hidAt = Date.now();
        NET.htk = Math.max(0, m.htk | 0); // 선생님이 더 준 승부의 방 도전권(2026-12-17, 옛 서버는 칸 없음 → 0)
        NET.pwo = "pwo" in m ? (m.pwo ? 1 : 0) : null; // 선생님이 펫·꼬리를 열어 줌(2026-12-10, 옛 서버는 칸 없음 → 기기 기억)
        if (m.grade >= 1 && m.grade <= 6 && window.PLAZA_SET_GRADE) PLAZA_SET_GRADE(m.grade, "server"); // 선생님이 정한 우리 반 학년(grade.js)
        else if (m.role === "teacher" && window.PLAZA_GRADE && NET.cloud) { try { NET.cloud.send({ t: "grade", g: PLAZA_GRADE() }); } catch (e) {} } // 반 학년을 아직 안 정했으면 선생님 기기의 학년(🎓 표시)을 반 학년으로(검토)
        if (window.PLAZA_WORLDS) { if (m.worlds) PLAZA_WORLDS.onServer(m.worlds, true); else if (PLAZA_WORLDS.noServer) PLAZA_WORLDS.noServer(); } // 월드 잠금(worlds.js)
        if (!NET.started) {
          NET.online = true;
          NET.started = true;
          NET.pendingHi = m;
          NET.markRole(m.role);
          var l = $("netLogin");
          if (l) l.remove();
          NET.startGame(); // 게임이 켜지면서 NET.attach 를 불러요
        } else {
          NET.applyPeers(m.peers, true);
          NET.lastSent = null;
          if (NET.visiting) NET.visiting.fresh = false; // 끊긴 동안 집주인이 방을 바꿨을 수 있음(tagFresh)
          NET.status();
          NET.relabel();
          NET.setBoard(NET.boardText, false);
          NET.applyProg(false);
          if (NET.recallLeft) NET.startRecall(NET.recallLeft, true); // 모이는 중에 들어옴 = 늦게 온 학생
          NET.setFreeze(NET.frz, NET.frzLeft);
        }
        return;
      case "freeze":
        NET.frzKnown = true;
        NET.setFreeze(!!m.on, m.left);
        return;
      case "yard": // 친구가 마당을 바꿈(2026-11-30) → 그 집 앞 마당을 다시 그림
        NET.yards = NET.yards || {};
        if (typeof m.k === "number") {
          NET.yards[m.k] = m.yard || [];
          NET.queueYard(m.k);
        }
        return;
      case "join":
        NET.addPeer({ id: m.id, name: m.name, role: m.role, look: m.look, lk: m.lk });
        NET.status();
        return;
      case "look": // 친구가 동물·옷을 바꿨거나 선생님이 보이기/숨기기
        var PL = NET.peers[m.id];
        if (PL) NET.setLook(PL, m.lk || null);
        return;
      case "fr3d":
        NET.fr3d = m.on !== false;
        NET.updateFr3dBtn && NET.updateFr3dBtn();
        return;
      case "leave":
        NET.removePeer(m.id);
        NET.status();
        return;
      case "mv":
        for (var id in m.d) {
          var P = NET.peers[id];
          if (!P) continue;
          var a = m.d[id];
          // 받은 두 자리 사이 속도(친구 화면에서 다음 소식까지 살짝 앞을 그려 끊김 없게)
          var tN = now(), gap = tN - (P.rcvT || 0); // now()는 초(2026-12-23: /1000이 붙어 있어 앞 예측이 한 번도 안 켜졌음)
          if (P.hasPos && gap > 0.04 && gap < 0.6) {
            var gp = Math.max(0.09, gap); // 편지가 몰려 오면 빠르기가 튀지 않게
            P.vx = (a[0] - P.tx) / gp;
            P.vz = (a[1] - P.tz) / gp;
          } else P.vx = P.vz = 0;
          P.rcvT = tN;
          P.tx = a[0];
          P.tz = a[1];
          P.ta = a[2];
          // 점프(2026-12-23): 깃발 비트 20 = 공중 · 21 = 슈퍼 점프 · 22 = 뛸 때마다 바뀌는 표시(0.1초 안에 내렸다 다시 뛰어도 앎). 뛰는 순간 그 친구도 띄움
          var fn = a[3] | 0, fo = P.fl | 0;
          if (fn & (1 << 20) && P.hasPos && (!(fo & (1 << 20)) || (fn ^ fo) & (1 << 22)) && P.e && !P.e.hidden && !(P.e.hopY > 0.25)) { P.e.hopY = 0; P.e.hopV = fn & (1 << 21) ? 7.6 : 5.2; }
          P.fl = fn;
          P.l = a[a.length - 1];
          P.seen = now();
          P.hasPos = true;
        }
        return;
      case "emo":
        var Q = NET.peers[m.from];
        if (Q && Q.e && !Q.e.hidden && NET.G) {
          NET.G.fns.Kt(Q.e, m.e, 2.2);
          if (Q.e.hopY === 0) Q.e.hopV = 3.2;
          if (m.e === "👋") Q.e.wave = 1.4;
        }
        return;
      case "ev":
        if (NET.G) NET.replay(m.e, m.from);
        return;
      case "bc":
        if (NET.G) NET.onBroadcast(m.m, m.from);
        return;
      case "g":
        if (NET.G && NET.arena && NET.arena.link) NET.onGroupData(m.m, m.from, "cloud");
        return;
      case "htk": // 선생님이 나에게 승부의 방 도전권을 줌(2026-12-17)
        if (m.v != null && !("ok" in m)) {
          NET.htk = Math.max(0, m.v | 0);
          if (m.n > 0 && NET.G) try { NET.G.fns.Kt(NET.G.Y, "🗝️ 선생님이 승부의 방 도전권 " + m.n + "개를 주셨어요!", 4); } catch (e) {}
        }
        return;
      case "pwopen": // 선생님이 나에게 펫·꼬리 선물 상자를 열어 줌·잠금(2026-12-10)
        if (m.v != null && !("ok" in m)) {
          NET.pwo = m.v ? 1 : 0;
          try { window.PLAZA_POWERS && (PLAZA_POWERS.cacheUnlock(), PLAZA_POWERS.fire()); } catch (e) {}
          if (m.v && NET.G) try { NET.G.fns.Kt(NET.G.Y, "🎁 선생님이 펫·꼬리 선물 상자를 열어 주셨어요!", 4); } catch (e) {}
        }
        return;
      case "plq": // 누군가 간판을 바꿈(뽑기·고르기) → 그 집 간판 다시 그림
        if (typeof m.name === "string") {
          NET.plqs = NET.plqs || {};
          NET.plqs[m.name] = [m.s | 0, m.c == null ? -1 : m.c | 0, m.h | 0];
          if (m.name === NET.name && NET.plqMe) { NET.plqMe.s = m.s | 0; NET.plqMe.c = m.c == null ? -1 : m.c | 0; if (m.h != null) NET.plqMe.h = m.h | 0; }
          NET.relabel();
          try { window.PLAZA_SIGN && PLAZA_SIGN.refresh && PLAZA_SIGN.refresh(); } catch (e) {}
        }
        return;
      case "usage":
        NET.usage = m.u;
        NET.updatePanel();
        return;
      case "gate":
        NET.gateUntil = m.until;
        NET.gateAuto = !!m.auto;
        NET.ticket = m.ticket;
        NET.updatePanel();
        return;
      case "closed":
        NET.setFreeze(false); // 수업 문이 닫히면 얼음도 풀어요(얼음 판 밑에 「수업 문이 닫혔어요」가 깔려 30분 얼어 있었음, 2026-12-01)
        NET.classClosed();
        return;
      case "board":
        NET.setBoard(m.text || "", true);
        return;
      case "grade":
        if (window.PLAZA_SET_GRADE) PLAZA_SET_GRADE(m.g, "server");
        return;
      case "worlds":
        if (window.PLAZA_WORLDS) PLAZA_WORLDS.onServer(m.w, false); // 월드 잠금: 선생님이 바꿨거나 순서대로 모드로 저절로 열림
        return;
      case "plot":
        var oldK = NET.plots[m.name];
        for (var pn in NET.plots) if (NET.plots[pn] === m.k && pn !== m.name) delete NET.plots[pn]; // 돌려받은 집은 옛 주인 이름을 지워요
        if (m.k == null) delete NET.plots[m.name];
        else NET.plots[m.name] = m.k;
        // 선생님 집이 바뀜(학생 명단 창 「집 바꾸기」, 2026-12-16) → 이 선생님 기기는 같은 반으로 다시 들어와 '나의 집'을 새 자리로
        if (NET.role === "teacher" && m.name === "선생님" && NET.started && typeof m.k === "number" && m.k !== NET.myPlot && window.PLAZA_RELOAD_BACK) return PLAZA_RELOAD_BACK();
        NET.relabel();
        // 내가 들어온 뒤 새로 주인이 생긴 집에도 울타리·마당(2026-11-30: 예전엔 다시 들어와야 보였음). 돌려받은 집은 마당을 비움
        if (typeof m.k === "number") { if (NET.yards) delete NET.yards[m.k]; NET.queueYard(m.k); }
        if (typeof oldK === "number" && oldK !== m.k && ownerOf(oldK) == null) NET.queueYard(oldK, true);
        return;
      case "recall":
        NET.startRecall(m.sec | 0, false, !!m.cd, m.why, false, m.ref);
        return;
      case "grain": // 선생님 특별 능력 「✨ 황금 사과 비」(2026-12-17)
        NET.goldRain(false);
        return;
      case "prog":
        var before = NET.prog ? NET.prog.stars : 0;
        NET.prog = { stars: m.stars | 0, mood: m.mood || "auto" };
        NET.applyProg(m.stars > before && m.name ? m : null);
        return;
      case "home":
        if (m.up) NET.onHomeUp(m);
        else NET.onHome(m);
        return;
      case "roster": // 학생 명단(선생님 판 roster.js, 2026-12-06)
        if (window.PLAZA_ROSTER) PLAZA_ROSTER.onCloud(m);
        return;
      case "removed": // 선생님이 내 이름을 지웠거나 고쳤거나 집을 바꿈(2026-12-06)
        NET.removed(m);
        return;
    }
  };
  // 같은 이름으로 다른 기기에서 들어오면 이 화면은 멈추고 알려 줘요(저장이 몰래 사라지지 않게)
  NET.kicked = function () {
    if (NET.rmBy) return; // 선생님이 명단을 바꿔서 끊긴 것(removed 안내가 이미 떠 있음)
    NET.kickedOut = true;
    if (NET.cloud) NET.cloud.wantOpen = false;
    if ($("netKicked")) return;
    var d = document.createElement("div");
    d.id = "netKicked";
    d.style.cssText = "position:fixed;inset:0;z-index:70;display:flex;align-items:center;justify-content:center;background:rgba(30,45,70,.72);font-family:inherit";
    d.innerHTML = '<div style="background:#fff;border-radius:24px;padding:26px 24px;max-width:88vw;width:420px;text-align:center;box-shadow:0 12px 40px rgba(0,0,0,.3)"><div style="font-size:44px">📱</div><div style="font-size:22px;font-weight:900;margin:6px 0">다른 기기에서 같은 이름으로 들어왔어요</div><div style="font-size:16px;color:#5a6b80;font-weight:700;line-height:1.5">내 기기가 맞다면 다시 들어와요.<br>친구와 이름이 같다면 선생님께 말해요.</div><button type="button" style="margin-top:14px;border:0;border-radius:999px;padding:12px 22px;font-size:17px;font-weight:900;background:#2f8cff;color:#fff">다시 들어가기</button></div>';
    d.querySelector("button").onclick = function () {
      location.reload();
    };
    document.body.appendChild(d);
  };
  // 수업 문이 닫히면 학생 화면을 멈춰요
  NET.classClosed = function () {
    if (NET.role !== "student" || NET.closedShown) return;
    NET.closedShown = true;
    NET.cloud.close();
    var d = document.createElement("div");
    d.style.cssText = "position:fixed;inset:0;z-index:70;display:flex;align-items:center;justify-content:center;background:rgba(30,45,70,.72);font-family:inherit";
    d.innerHTML = '<div style="background:#fff;border-radius:24px;padding:26px 24px;max-width:88vw;width:420px;text-align:center;box-shadow:0 12px 40px rgba(0,0,0,.3)"><div style="font-size:44px">🔒</div><div style="font-size:24px;font-weight:900;margin:6px 0">수업 문이 닫혔어요</div><div style="font-size:16px;color:#5a6b80;font-weight:700;line-height:1.5">오늘 활동은 여기까지예요.<br>다음 수업 때 다시 만나요!</div></div>';
    document.body.appendChild(d);
  };

  // ---------------------------------------------------------------- 학생 명단(2026-12-06)
  // 선생님이 명단에서 내 이름을 지움(del) · 이름을 고침(ren, to = 새 이름) · 집을 바꿈(swap) → 서버가 {t:'removed'}를 보내고 끊음(4000)
  //  del: 이 기기의 내 이름·이름별 기록을 지우고 처음 화면(이름 칸 비움)으로 → 내 이름을 다시 적고 들어옴
  //  ren·swap: 집·기록은 그대로 → 잠깐 뒤 (새 이름으로) 저절로 다시 들어옴
  NET.removed = function (m) {
    if (NET.role !== "student" || NET.rmBy) return;
    var old = NET.name, to = typeof m.to === "string" ? m.to.slice(0, 10) : "";
    var why = (m.why === "ren" && to) || m.why === "swap" ? m.why : "del";
    NET.rmBy = why;
    NET.kickedOut = true;
    if (NET.cloud) NET.cloud.wantOpen = false;
    try { NET.setFreeze(false); } catch (e) {}
    if (why === "del") {
      NET.forgetName(old);
      try { if (localStorage.getItem("uriban-name") === old) localStorage.removeItem("uriban-name"); localStorage.removeItem("uriban-hub-home-v2"); } catch (e) {}
    } else if (why === "ren") {
      NET.forgetName(old, to);
      store("uriban-name", to);
    }
    var go = function () {
      try {
        var u = new URL(location.href);
        u.searchParams.delete("name");
        if (why === "del") u.searchParams.delete("back");
        else u.searchParams.set("back", "1"); // 같은(새) 이름으로 바로 들어가기
        location.replace(u.href);
      } catch (e) { location.reload(); }
    };
    var T = {
      del: ["\ud83d\udccb", "선생님이 명단을 정리했어요", "<b>" + esc(old) + "</b> 이름은 우리 반 명단에서 지워졌어요.<br>내 이름을 다시 적고 들어와요.", "다시 들어가기"],
      ren: ["\u270f\ufe0f", "선생님이 이름을 고쳐 주셨어요", "새 이름: <b>" + esc(to) + "</b><br>집과 기록은 그대로예요. 곧 다시 들어가요.", "바로 들어가기"],
      swap: ["\ud83c\udfe0", "선생님이 집을 바꿔 주셨어요", "새 집으로 곧 다시 들어가요.", "바로 들어가기"],
    }[why];
    var d = document.createElement("div");
    d.id = "netRemoved";
    d.style.cssText = "position:fixed;inset:0;z-index:2147483400;display:flex;align-items:center;justify-content:center;background:rgba(30,45,70,.72);font-family:inherit";
    d.innerHTML = '<div style="background:#fff;border-radius:24px;padding:26px 24px;max-width:88vw;width:440px;text-align:center;box-shadow:0 12px 40px rgba(0,0,0,.3)"><div style="font-size:44px">' + T[0] + '</div><div style="font-size:23px;font-weight:900;margin:6px 0">' + T[1] + '</div><div style="font-size:17px;color:#5a6b80;font-weight:700;line-height:1.55">' + T[2] + '</div><button type="button" style="margin-top:16px;border:0;border-radius:999px;padding:13px 26px;font-size:18px;font-weight:900;background:#2f8cff;color:#fff;height:auto">' + T[3] + "</button></div>";
    ["pointerdown", "touchstart", "mousedown", "keydown"].forEach(function (t) { d.addEventListener(t, function (e) { e.stopPropagation(); }, true); });
    d.querySelector("button").onclick = go;
    document.body.appendChild(d);
    if (why !== "del") setTimeout(go, 3500);
  };
  // 이 기기에 이름마다 따로 남긴 기록: to가 없으면 지우고(지운 학생), 있으면 새 이름으로 옮겨요(이름 고치기)
  // 옷·동물·깬 게임 기록은 이름이 아니라 기기에 남는 것이라 그대로예요(같은 패드를 쓰는 학생이 이어서 씀)
  NET.forgetName = function (name, to) {
    if (!name) return;
    var room = String(NET.room || ""), w0 = room + "|" + name, w1 = to ? room + "|" + to : "";
    if (window.PLAZA_WISH && PLAZA_WISH.forget) { try { PLAZA_WISH.forget(w0, w1); } catch (e) {} } // 분수 코인·톱·대왕 사과 기록(wish.js, 2026-12-22)
    try {
      var cq = JSON.parse(localStorage.getItem("plaza.coinQ") || "null"); // 아직 서버 답을 못 받은 사과 코인 편지(coin.js)
      if (cq && Array.isArray(cq.ops)) {
        cq.ops = to ? cq.ops.map(function (o) { if (o && o.who === w0) o.who = w1; return o; }) : cq.ops.filter(function (o) { return o && o.who !== w0; });
        if (cq.who === w0) cq.who = w1;
        localStorage.setItem("plaza.coinQ", JSON.stringify(cq));
      }
      var ql = JSON.parse(localStorage.getItem("plaza.qLeft") || "null"); // 사과 하나로 받은 남은 문제
      if (ql && ql.who === w0) { if (to) ql.who = w1; else ql.n = 0; localStorage.setItem("plaza.qLeft", JSON.stringify(ql)); }
      // 오늘은 내가 요리사! 장 진행(이름마다). 지울 때는 빈 기록으로(키를 없애면 패드의 예전 기록을 다시 옮겨 와서), 「처음부터」 번호는 서버 기록과 함께 새로
      var ck = "jangteo3d.chapters@", gk = "jangteo3d.gr@", cv = localStorage.getItem(ck + name), gv = localStorage.getItem(gk + name);
      if (to) {
        if (cv != null && localStorage.getItem(ck + to) == null) localStorage.setItem(ck + to, cv);
        if (gv != null && localStorage.getItem(gk + to) == null) localStorage.setItem(gk + to, gv);
        localStorage.removeItem(ck + name);
      } else if (cv != null) localStorage.setItem(ck + name, '{"c":[0,0,0,0],"s":[0,0,0,0],"f":[0,0,0,0]}');
      localStorage.removeItem(gk + name);
      // 그림자 금고(2026-12-06): 이름마다 기록·받을 코인. 지운 이름의 기록이 같은 이름의 새 학생에게 남지 않게, 바꾼 이름은 따라가게
      var hd = JSON.parse(localStorage.getItem("plaza.hidden") || "null");
      if (hd && typeof hd === "object" && hd[w0]) {
        if (to && !hd[w1]) hd[w1] = hd[w0];
        delete hd[w0];
        localStorage.setItem("plaza.hidden", JSON.stringify(hd));
      }
      var hp = JSON.parse(localStorage.getItem("plaza.hidPend") || "null");
      if (Array.isArray(hp) && hp.some(function (x) { return x && x.who === w0; })) {
        hp = to ? hp.map(function (x) { if (x && x.who === w0) x.who = w1; return x; }) : hp.filter(function (x) { return x && x.who !== w0; });
        localStorage.setItem("plaza.hidPend", JSON.stringify(hp));
      }
      // 특별 능력(2026-12-08, powers.js): 서버 기록을 적어 둔 것·본 능력 알림도 이름을 따라가게(지운 학생이면 지움)
      var pu = JSON.parse(localStorage.getItem("plaza.pow.u") || "null");
      if (pu && pu.who === w0) { if (to) { pu.who = w1; localStorage.setItem("plaza.pow.u", JSON.stringify(pu)); } else localStorage.removeItem("plaza.pow.u"); }
      var po = JSON.parse(localStorage.getItem("plaza.pwo") || "null"); // 선생님이 열어 준 펫·꼬리(2026-12-10)
      if (po && typeof po === "object" && po[w0]) { if (to) po[w1] = 1; delete po[w0]; localStorage.setItem("plaza.pwo", JSON.stringify(po)); }
      var fp = JSON.parse(localStorage.getItem("plaza.farmPet") || "null"); // 비밀 텃밭 감자·고구마 펫을 받음(2026-12-24)
      if (fp && typeof fp === "object" && fp[w0]) { if (to) fp[w1] = 1; delete fp[w0]; localStorage.setItem("plaza.farmPet", JSON.stringify(fp)); }
      var ps = JSON.parse(localStorage.getItem("plaza.pow.seen") || "null");
      if (ps && typeof ps === "object" && ps[w0]) { if (to && !ps[w1]) ps[w1] = ps[w0]; delete ps[w0]; localStorage.setItem("plaza.pow.seen", JSON.stringify(ps)); }
      // 비밀 텃밭 이어 하기 저장(2026-12-22, 텃밭/src/persist.js): 이름마다 farm.save@이름 — 고치면 새 이름으로, 지우면 지움
      var fv = localStorage.getItem("farm.save@" + name);
      if (fv != null) { if (to && localStorage.getItem("farm.save@" + to) == null) localStorage.setItem("farm.save@" + to, fv); localStorage.removeItem("farm.save@" + name); }
      var fc = localStorage.getItem("farm.clear1@" + name); // 텃밭 하를 끝까지 깬 기록(상 열림·감자 고구마 펫)
      if (fc != null) { if (to) localStorage.setItem("farm.clear1@" + to, fc); localStorage.removeItem("farm.clear1@" + name); }
      localStorage.removeItem("farm.wipe@" + name);
    } catch (e) {}
  };

  // ---------------------------------------------------------------- 얼음(2026-11-30)
  // 선생님 판 「❄️ 얼음」 하나: 누르면 얼음, 다시 누르면 풀림. 서버가 기억해서 얼음인 동안 새로 들어오거나 다시 붙은 학생도 얼어요(hi.frz).
  // 학생 화면은 freeze.js(광장·게임 같이 씀)가 덮는 판 + 누르기·자판 막기. 광장은 그림은 계속 돌고(친구 연결·위치), 내 캐릭터만 멈춰요
  NET.frz = false;
  // 학생 명단 창(roster.js, 2026-12-06): 선생님 판이 만들어질 때 불러요(학생 기기·서버 없는 시험판은 안 받음)
  NET.loadRoster = function () {
    if (window.PLAZA_ROSTER) return PLAZA_ROSTER.addButton();
    if (NET.rosterLoading) return;
    NET.rosterLoading = true;
    var sc = document.createElement("script");
    sc.src = "roster.js" + (/^http/.test(location.protocol) ? "?t=" + Date.now() : ""); // 선생님 기기만 한 번 받음 → 늘 새것
    sc.onerror = function () { NET.rosterLoading = false; };
    document.head.appendChild(sc);
  };
  NET.loadFreeze = function (cb) {
    if (window.PLAZA_FREEZE) return cb && cb();
    (NET.frzWait = NET.frzWait || []).push(cb);
    if (NET.frzLoading) return;
    NET.frzLoading = true;
    var sc = document.createElement("script");
    sc.src = "freeze.js?v=2";
    sc.onload = function () { var w = NET.frzWait; NET.frzWait = []; w.forEach(function (f) { f && f(); }); };
    sc.onerror = function () { NET.frzLoading = false; };
    document.head.appendChild(sc);
  };
  // left: 서버가 알려 준 '저절로 풀리기까지 남은 ms'(2026-12-01, 옛 서버는 없음 → 30분). 선생님 칩도 그때 「얼음 중」을 거둬요
  NET.setFreeze = function (on, left) {
    NET.frz = !!on;
    NET.frzLeft = on && left > 0 ? left : 0;
    clearTimeout(NET.frzEndT);
    if (on) NET.frzEndT = setTimeout(function () { if (!NET.frz) return; NET.frz = false; if (NET.role === "teacher") NET.updateFreezeBtn(); }, (left > 0 ? Math.min(left, 30 * 60 * 1000) : 30 * 60 * 1000) + 300);
    if (NET.role === "teacher") return NET.updateFreezeBtn();
    if (!on && !window.PLAZA_FREEZE) return;
    NET.loadFreeze(function () {
      var was = PLAZA_FREEZE.on();
      PLAZA_FREEZE.set(NET.frz, { hold: false, left: NET.frzLeft });
      var G = NET.G;
      if (NET.frz && !was && G && G.Y) {
        try { G.tp(G.Y.x, G.Y.z, G.Y.ang); } catch (e) {} // 누르고 간 걷기 목표(톡 눌러 걷기)를 멈춰요
        NET.lastSent = null;
      }
    });
  };
  // 선생님 판 단추·얼음 중 표시
  NET.updateFreezeBtn = function () {
    var b = $("npFreeze");
    if (b) {
      b.classList.toggle("sel", NET.frz);
      b.innerHTML = NET.frz ? "☀️ 얼음 풀기 (땡!)<small>지금 학생 화면이 얼어 있어요</small>" : "❄️ 얼음<small>누르면 학생 화면이 모두 멈춰요</small>";
      b.style.background = NET.frz ? "#ffe066" : "";
    }
    var c = $("frzChip");
    if (NET.role === "teacher" && NET.frz) {
      if (!c) {
        c = document.createElement("button");
        c.id = "frzChip";
        c.type = "button";
        c.style.cssText = "position:fixed;left:50%;bottom:calc(14px + env(safe-area-inset-bottom,0px));transform:translateX(-50%);z-index:59;border:3px solid #74c0fc;border-radius:999px;background:#e7f5ff;color:#1864ab;font-weight:900;font-size:16px;line-height:1.2;font-family:inherit;padding:8px 16px;box-shadow:0 6px 18px rgba(30,60,100,.25)";
        c.onclick = function () { NET.freezeToggle(); };
        document.body.appendChild(c);
      }
      c.textContent = "❄️ 얼음 중 · 누르면 풀기";
      c.hidden = false;
    } else if (c) c.hidden = true;
  };
  NET.freezeToggle = function () {
    if (NET.role !== "teacher" || !NET.cloud) return;
    if (!NET.frzKnown) {
      NET.G && NET.G.fns.Ln("❄️ 얼음", "서버를 새로 올려야 쓸 수 있어요", "수업이 끝난 뒤 서버를 다시 올리면 생겨요", 5);
      return;
    }
    NET.cloud.send({ t: "freeze", on: !NET.frz });
  };

  NET.onCloudClosed = function () {
    if (NET.started) NET.status("🔄 다시 연결하는 중…");
    else NET.loginError("서버에 연결하지 못했어요. 잠시 뒤 다시 눌러 주세요");
  };

  // ---------------------------------------------------------------- 게임과 연결
  NET.attach = function (G) {
    NET.G = G;
    if (window.TAG) setTimeout(function () { try { TAG.attach(G); } catch (e) { console.warn("tag", e); } }, 0); // 감염 술래잡기(tag.js): 선생님 판 단추 + 이미 하고 있으면 그 화면. 아래에서 role·이름표를 다 정한 뒤에
    if (!NET.online) return;
    var Y = G.Y;
    // 가짜 친구는 모두 숨기고, 그 자리를 진짜 친구에게 줘요
    NET.slots = [];
    for (var i = 1; i < G.ii.length; i++) {
      var e = G.ii[i];
      if (e === G.Ct) continue;
      e.hidden = true;
      e.remote = true;
      e.netId = null;
      NET.slots.push(e);
    }
    G.cn.length = 0;
    G.on.length = 0;
    // 내 모습
    Y.name = NET.name;
    if (Y.lab) Y.lab.textContent = NET.name;
    Y.fur = FUR[NET.look[0]];
    Y.shirt = SHIRT[NET.look[1]];
    if (NET.role === "teacher") { Y.fur = 16774374; Y.shirt = 3890139; Y.sc = 1.18; } // 크기도 학생 화면의 선생님 자리(Ct.sc 1.18)와 같게(2026-11-30: 내 화면 = 학생 화면) · 선생님이 '원래 모습'을 고르면 학생 화면의 원래 선생님 자리(Ct)와 같은 색(2026-11-30)
    G.setLook(Y);
    if (NET.role === "teacher") {
      Y.hidden = NET.teacherWatching(G); // 반 활동(모이기·OX 퀴즈·월드)을 진행할 때만 보이지 않는 카메라, 자유 시간에는 내 캐릭터로 포털도 들어가요(2026-11-26)
      Y.out = true;
    } else {
      $("bTeacher").hidden = true;
    }
    // 시작 상자 문구
    var sb = document.querySelector("#startBox p");
    if (sb) sb.innerHTML = NET.role === "teacher" ? "선생님 화면이에요.<br>오른쪽 위 <b>👩‍🏫 선생님</b>으로 활동을 시작해요." : "<b>" + esc(NET.name) + "</b>, 어서 와요!<br>친구들과 광장에서 만나요.";
    var h1 = document.querySelector("#startBox h1");
    if (h1) h1.textContent = "🏡 " + NET.room + " 광장 마을";
    document.title = NET.room + " 광장 마을";
    var hi = NET.pendingHi;
    NET.pendingHi = null;
    if (NET.role === "student" || NET.myPlot != null) {
      // 선생님 집이 있는 서버(2026-12-16)면 선생님도 학생처럼 내 집 기록("선생님")을 불러와요
      G.loadHome(hi.saved && hi.saved.home ? hi.saved.home : null);
      if (hi.saved && hi.saved.home && hi.saved.home.wall && window.HOME && HOME.adoptWall) HOME.adoptWall(hi.saved.home.wall); // 서버의 내 벽지(첫 저장이 덮어쓰지 않게)
    }
    else {
      // 선생님 화면: '내 집' 자리에 그 집 주인의 마당을 보여 줘요
      var mi = G.D.findIndex(function (h) {
        return h.mine;
      });
      if (mi >= 0 && NET.yards && NET.yards[mi]) G.loadHome({ yard: NET.yards[mi], room: [] });
    }
    if (hi.saved && typeof hi.saved.apples === "number") G.setYf(hi.saved.apples);
    NET.lastApples = G.Yf;
    NET.applyPeers(hi.peers, false);
    for (var pid in NET.peers) if (!NET.peers[pid].e && NET.peers[pid].role === "student") NET.giveSlot(NET.peers[pid]);
    var chip = document.createElement("div");
    chip.id = "netChip";
    document.body.appendChild(chip);
    NET.buildPanel();
    NET.buildExtras();
    NET.status();
    NET.relabel();
    NET.setBoard(NET.boardText, false);
    NET.applyProg(false);
    if (NET.recallLeft) NET.startRecall(NET.recallLeft, true); // 모이는 중에 들어옴 = 늦게 온 학생
    NET.setFreeze(NET.frz, NET.frzLeft);
    if (NET.role === "student") NET.loadFreeze(); // 얼음이 오면 바로 덮을 수 있게 미리(작은 파일). 미리 불러야 누르고 있는 손가락도 기억해 두었다가 얼음 때 놓아요
    if (NET.role === "student" && new URLSearchParams(location.search).get("gather") === "1") {
      try {
        var u2 = new URL(location.href);
        u2.searchParams.delete("gather");
        history.replaceState(null, "", u2.toString());
      } catch (e) {}
      setTimeout(function () {
        if (window.TAG && TAG.on()) NET.tagGather(true); // 감염 술래잡기로 불려 온 학생(2026-12-23)
        else NET.gatherNow(true, true); // 늦게 온 학생: 이미 선 친구 자리를 피해요
      }, 900);
    }
    if (NET.role === "teacher" && !(NET.gateUntil > Date.now())) {
      setTimeout(function () {
        G.fns.go(true);
        G.fns.Ln("🚪 수업 문이 닫혀 있어요", "오른쪽 패널에서 '열기'를 눌러야 학생들이 들어와요", null, 8);
      }, 600);
    }
  };

  function esc(s) {
    return String(s).replace(/[&<>"]/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c];
    });
  }

  NET.applyPeers = function (list, full) {
    var seen = {};
    for (var i = 0; i < list.length; i++) {
      var p = list[i];
      seen[p.id] = 1;
      var P = NET.addPeer(p);
      if (p.p) {
        P.tx = p.p[0];
        P.tz = p.p[1];
        P.ta = p.p[2];
        P.fl = p.p[3] | 0;
        P.l = p.l;
        P.snap = true;
        P.hasPos = true;
      }
    }
    if (full)
      for (var id in NET.peers) if (!seen[id]) NET.removePeer(id);
  };

  NET.addPeer = function (p) {
    var P = NET.peers[p.id];
    if (!P) {
      P = NET.peers[p.id] = { id: p.id, name: p.name, role: p.role, look: p.look || [0, 0, 0], lk: null, e: null, tx: 0, tz: 0, ta: 0, fl: 0, l: null, seen: 0, snap: true };
    } else {
      P.name = p.name;
      P.role = p.role;
    }
    if (p.lk !== undefined) NET.setLook(P, p.lk);
    if (NET.G && !P.e && P.role === "student") NET.giveSlot(P);
    return P;
  };

  NET.setLook = function (P, lk) {
    P.lk = lk && typeof lk === "object" ? lk : null;
    if (P.e && P.role === "student") P.e.look3 = P.lk;
  };
  NET.giveSlot = function (P) {
    var e = null;
    // 둥근 귀 칸 먼저: 원래 모습(구슬)의 '나'는 둥근 귀라서, 친구 화면에서도 같은 귀로 보이게(예전엔 칸마다 귀가 달라 기기마다 토끼·고양이 귀로 보였음)
    for (var i = 0; i < NET.slots.length; i++)
      if (!NET.slots[i].netId && (!e || (NET.slots[i].ear === "round" && e.ear !== "round"))) {
        e = NET.slots[i];
        if (e.ear === "round") break;
      }
    if (!e) return; // 칸이 모자라요(32명 넘음)
    e.netId = P.id;
    e.name = P.name;
    if (e.lab) e.lab.textContent = P.name;
    e.fur = FUR[(P.look[0] | 0) % FUR.length];
    e.shirt = SHIRT[(P.look[1] | 0) % SHIRT.length];
    NET.G.setLook(e);
    e.hidden = true;
    e.out = false;
    e.team = -1;
    e.score = 0;
    e.goal = null;
    e.act = "remote";
    e.cheer = 0;
    e.sad = 0;
    e.look3 = P.lk;
    P.e = e;
    P.snap = true;
  };

  NET.removePeer = function (id) {
    var P = NET.peers[id];
    if (!P) return;
    if (P.e) {
      P.e.netId = null;
      P.e.hidden = true;
      P.e.look3 = null;
    }
    if (P === NET.tchP) NET.tchP = null;
    delete NET.peers[id];
  };

  NET.idOf = function (E) {
    if (!NET.G) return null;
    return E === NET.G.Y ? NET.id : E.netId;
  };
  // 선생님 기기: 반 활동을 진행하는 동안만 내 캐릭터를 숨기고(보이지 않는 카메라), 자유 시간에는 보여요.
  // 예전에는 늘 숨겨서, 패드 화면을 껐다 켜며 다시 들어오면(새로 불러오기) 갑자기 내 캐릭터가 사라지고 포털에도 못 들어갔어요(2026-11-26 선생님)
  // 2026-11-30: 모이기(gather)는 빼요 — 학생들이 선생님 앞에 모이는 때라 선생님 캐릭터가 보여야 하고, 예전에는 모이기 45초 동안 선생님이 사라졌어요
  NET.teacherWatching = function (G) {
    var S = G && G.S;
    return !!S && ((S.mode !== "free" && S.mode !== "gather") || S.loc === "arena");
  };
  // ---------------------------------------------------------------- OX 퀴즈: 틀리면 원 밖에서 구경(2026-11-30 선생님)
  // "틀린 학생은 자동으로 원 밖으로 나가고, 그 퀴즈가 끝날 때까지 원 안에 다시 못 들어오게"
  // 판정은 원래대로 선생님 기기(O·X 판 위에 서 있는지)가 하고 모두에게 'nf'로 알림 → 내 기기에서 Y.out = true(원래 코드가 관중석으로 걸어가게 함).
  // 여기서는 매 장면: 원(광장 둥근 바닥, 가운데 (0, 2) 반지름 9) 밖으로 나간 뒤에는 다시 들어오지 못하게 밀어내고,
  // 5초가 지나도 원 안에 있으면(조이스틱으로 버팀 등) 관중석으로 바로 옮김. 서버가 없는 시험판(가짜 친구)에서도 같은 규칙
  var OXR = { x: 0, z: 2, r: 9.3 };
  NET.oxGuard = function (dt) {
    var G = NET.G;
    if (!G || !G.Y || !G.Ye) return;
    var Y = G.Y, S = G.S, Q = G.Ye;
    if (!Q.on || S.loc !== "village" || !Y.out || Y.hidden || (NET.online && NET.role === "teacher")) { Y.oxT = 0; Y.oxLeft = false; return; }
    var tn = now(); // 실제 시계(낡은 패드는 장면 시계가 느려서 '5초'가 한참 걸릴 수 있음)
    var dx = Y.x - OXR.x, dz = Y.z - OXR.z, d = Math.hypot(dx, dz);
    if (d >= OXR.r) { Y.oxLeft = true; return; }
    if (!Y.oxLeft) {
      if (!Y.oxT) Y.oxT = tn;
      if (tn - Y.oxT < 5) return; // 원래 코드가 관중석으로 걸어가는 중
      var sx = (Math.random() - 0.5) * 9, sz = 13.4 + Math.random() * 1.4; // 관중석(원 밖 앞쪽 벤치 줄)
      if (G.tp) G.tp(sx, sz, Math.PI); else { Y.x = sx; Y.z = sz; }
      Y.oxLeft = true;
      NET.lastSent = null;
      return;
    }
    if (d < 0.01) { dx = 0; dz = 1; d = 1; }
    Y.x = OXR.x + (dx / d) * OXR.r;
    Y.z = OXR.z + (dz / d) * OXR.r;
    if (!NET.oxSaidT || tn - NET.oxSaidT > 4) {
      NET.oxSaidT = tn;
      try { G.fns.Kt(Y, "📣 퀴즈가 끝날 때까지 응원해요", 2); } catch (e) {}
    }
  };
  // ---------------------------------------------------------------- 친구 화면에 보일 내 모습(2026-11-29)
  // 학생: {c: 고른 동물 id | "orig", w: [입은 아이템 id…]} — 친구 화면(plaza_friends.js)이 그 동물·옷으로 그려요
  // 선생님: {c: "teacher", v: 1|0} — 1이면 학생 화면에 하트 선생님이 보여요(자유 시간에만, 반 활동 중에는 0)
  NET.tvisible = function () {
    return store("plaza.tvis") !== "0"; // 기본은 보이기. 선생님 패널 「👩‍🏫 내 캐릭터 숨기기」 = 몰래 보기
  };
  NET.tcrown = function () {
    return store("plaza.tcrown") !== "0"; // 하트 선생님 👑 왕관(기본 씀). 선생님 패널 「👑 왕관」
  };
  NET.myLook = function () {
    var L = window.CHAR_LIST || [], known = function (id) { return L.some(function (x) { return x.id === id; }); };
    if (NET.role === "teacher") {
      // 2026-11-30: 선생님도 고른 모습 그대로(하트 선생님 = "teacher" · 동물 · 원래 모습). 동물·원래 모습이면 입은 옷도
      var tc = null, tw = [];
      try {
        // 2026-11-30: 내 화면에 지금 그린 모습 그대로(CHARS.look: 바꾸는 중이면 앞 모습, 옷은 실제로 입힌 것) — 내 화면 = 학생 화면
        if (window.CHARS && CHARS.look && NET.G) { var tl = CHARS.look(); tc = tl.c; tw = tl.w; }
        else tc = store("plaza.tchar");
      } catch (e) {}
      if (!(tc === "orig" || known(tc))) { tc = "teacher"; tw = []; }
      return withPw({ c: tc, w: tw.slice(0, 10), v: (NET.tvisible() || (window.TAG && TAG.on())) && !(NET.G && NET.teacherWatching(NET.G)) ? 1 : 0, cr: NET.tcrown() ? 1 : 0 });
    }
    var C = window.CHARS, c = null, w = [];
    try {
      if (C && NET.G && C.look) {
        var L2 = C.look(); // 내 화면에 지금 그린 모습 그대로(2026-11-30)
        c = L2.c;
        w = L2.w;
      } else {
        c = store("plaza.char");
        var m2 = JSON.parse(store("plaza.wear") || "{}"), own = JSON.parse(store("plaza.items") || "[]");
        for (var s2 in m2) if (own.indexOf(m2[s2]) >= 0) w.push(m2[s2]);
      }
    } catch (e) {}
    if (!known(c)) c = "orig";
    return withPw({ c: c, w: w.slice(0, 10) });
  };
  // 특별 능력(2026-12-08, powers.js): 친구 화면에 내 꼬리·펫·발자국 {t, p, f}. 서버를 다시 배포해야 친구에게 전해짐(옛 서버는 이 칸을 버림)
  function withPw(lk) {
    try { var pw = window.PLAZA_POWERS && PLAZA_POWERS.lookPw(); if (pw) lk.pw = pw; } catch (e) {}
    return lk;
  }
  // 바뀌었으면 서버에(1초에 한 번 살펴봄). 다시 연결할 때도 새 모습으로 들어가게 들어가기 편지도 고쳐 둬요
  NET.lookTick = function (dt) {
    NET.lkT = (NET.lkT || 0) - dt;
    if (NET.lkT > 0 || !NET.cloud) return;
    NET.lkT = 1;
    var lk = NET.myLook(), s = JSON.stringify(lk);
    if (NET.cloud.joinMsg) NET.cloud.joinMsg.lk = lk;
    if (lk.v && s !== NET.lkSent) NET.lastSent = null; // 선생님이 다시 보이면 지금 자리를 바로 보냄(숨어 있는 동안 움직였을 수 있어서)
    if (s !== NET.lkSent && NET.cloud.send({ t: "look", lk: lk })) NET.lkSent = s;
  };
  // 학생 화면: 보이기로 한 선생님 기기 하나에 원래 '선생님' 자리(Ct, 파란 이름표)를 줘요. 아무도 없으면 숨김(가짜 선생님이 무대에 서 있지 않게)
  NET.pickTeacher = function () {
    var G = NET.G, Ct = G.Ct, best = null;
    for (var id in NET.peers) {
      var P = NET.peers[id];
      if (P.role === "teacher" && P.lk && P.lk.v && P.hasPos && (!best || P === NET.tchP)) best = P;
    }
    // 감염 술래잡기 동안 선생님 기기가 둘이면(컴퓨터·패드) 서버와 같게 '가장 최근에 움직인' 기기(1초 넘게 앞설 때만 바꿈, 2026-12-23)
    if (best && window.TAG && TAG.live()) for (id in NET.peers) {
      P = NET.peers[id];
      if (P !== best && P.role === "teacher" && P.lk && P.lk.v && P.hasPos && (P.rcvT || 0) > (best.rcvT || 0) + 1) best = P;
    }
    if (best !== NET.tchP) {
      if (NET.tchP) NET.tchP.e = null;
      NET.tchP = best;
      if (best) {
        best.e = Ct;
        best.snap = true;
        Ct.netId = best.id;
        Ct.baseY = 0;
        Ct.sc = 1.18;
        Ct.out = true;
        Ct.act = "remote";
        Ct.hidden = true;
      } else Ct.netId = null;
    }
    if (!best) Ct.hidden = true;
  };
  NET.peerOf = function (E) {
    var id = NET.idOf(E);
    return id ? NET.peers[id] : null;
  };
  NET.studentCount = function () {
    var n = 0;
    for (var id in NET.peers) if (NET.peers[id].role === "student") n++;
    return n + (NET.role === "student" ? 1 : 0);
  };

  // ---------------------------------------------------------------- 매 순간
  NET.tick = function (dt) {
    var G = NET.G;
    if (window.TAG && G) TAG.frame(dt); // 감염 술래잡기 시험판(가짜 친구 움직임)
    if (!G || !NET.online) return;
    if (NET.yardQ.length) NET.yardStep(); // 미뤄 둔 친구 마당 하나
    NET.tagNear(); // 감염 술래잡기: 가까운 친구 집 방 모습 미리 받기
    var S = G.S,
      Y = G.Y;
    if (NET.role === "teacher") {
      Y.hidden = NET.teacherWatching(G);
      Y.out = true;
    }
    // 월드에서 나왔는지 확인
    if (NET.arena && S.loc !== "arena") NET.leaveArena();

    // 내 위치 보내기
    NET.sendT -= dt;
    var l = NET.myLoc();
    // 사과 문제 카드를 보는 동안은 위치·모습 편지를 쉼(2026-11-30 선생님: 무료 사용량 아끼기 — 서버는 받은 편지 20개를 요청 1개로 셈). 카드를 닫으면 바로 지금 자리를 보냄
    var quiet = NET.quiet();
    if (quiet) NET.wasQuiet = true;
    else if (NET.wasQuiet) { NET.wasQuiet = false; NET.lastSent = null; NET.sendT = 0; }
    if (!quiet) NET.lookTick(dt);
    // 선생님도 '보이기'이고 자유 시간이면 위치를 보내요(학생 화면의 하트 선생님). 숨기기면 안 보냄
    // 감염 술래잡기에 참가하는 선생님은 '몰래 보기'여도 위치를 보내요(서버가 자리로 감염을 정함, 2026-12-23)
    var sendMe = NET.role === "student" || (NET.role === "teacher" && !Y.hidden && (NET.tvisible() || !!(window.TAG && TAG.on())));
    // 점프는 뛰는 순간·내려온 순간 바로 보냄(주기를 안 기다림): 학생 화면에서 선생님이 내려오는 때를 맞춰 잡을 수 있게
    var jf = window.PLZ_TAG && PLZ_TAG.air ? PLZ_TAG.air() : 0;
    if (sendMe && !quiet && l && (NET.sendT <= 0 || l !== NET.lastL || (NET.lastSent && ((NET.lastSent[3] ^ jf) & (7 << 20))))) {
      NET.sendT = CONFIG.sendEvery;
      var fl = (Y.moving ? 1 : 0) | (Y.run ? 2 : 0);
      // 자세(앉기·눕기·그네·미끄럼틀, plaza_pose.js)도 같은 숫자에 덧붙임 — 서버는 숫자를 그대로 전해 주고 옛 기기는 모르는 자리라 무시(서버를 다시 올리지 않아도 됨)
      var pzc = window.PLAZA_POSE && PLAZA_POSE.cur;
      if (pzc && window.PLZ_PK) fl |= PLZ_PK.enc(pzc.k, pzc.y, pzc.tilt);
      fl |= jf;
      var q = S.loc === "room" ? roomMap(Y.x, Y.z, roomNow(), ROOM0) : null; // 방 안 자리는 보통 방 크기로(위 roomMap)
      var p = [q ? q[0] : Y.x, q ? q[1] : Y.z, Y.ang, fl];
      var L = NET.lastSent;
      var changed = !L || l !== NET.lastL || Math.abs(L[0] - p[0]) > 0.04 || Math.abs(L[1] - p[1]) > 0.04 || Math.abs(L[2] - p[2]) > 0.15 || L[3] !== fl;
      if (changed && NET.cloudMoves(l)) {
        if (NET.cloud.send({ t: "mv", p: p, l: l })) {
          NET.lastSent = p;
          NET.lastL = l;
        }
      }
    }

    NET.tagFresh(); // 감염 술래잡기로 들어간 집의 방 모습이 새것인지 한 번 더

    // 친구 모습 움직이기
    NET.pickTeacher();
    var on = G.on;
    on.length = 0;
    if (NET.role === "student") on.push(Y);
    for (var id in NET.peers) {
      var P = NET.peers[id],
        e = P.e;
      if (!e) continue;
      var vis = NET.visible(P);
      if (!vis) {
        e.hidden = true;
        P.snap = true;
        continue;
      }
      var tx = P.tx,
        tz = P.tz,
        ta = P.ta,
        f = P.fl;
      if (NET.arena && NET.arena.mode === "group" && P.gpos) {
        tx = P.gpos[0];
        tz = P.gpos[1];
        ta = P.gpos[2];
        f = P.gpos[3] | 0;
      }
      // 걷는 중이면 마지막 소식 뒤 지난 시간만큼(0.15초까지) 앞을 예측
      if (tx === P.tx && (f & 1) && P.vx != null && P.rcvT) {
        var age = Math.min(0.15, now() - P.rcvT), sp = Math.hypot(P.vx, P.vz);
        if (sp < 12) { tx += P.vx * age; tz += P.vz * age; }
      }
      if (S.loc === "room") { var rq = roomMap(tx, tz, ROOM0, roomNow()); tx = rq[0]; tz = rq[1]; } // 같은 집 안의 친구: 내 방 크기로
      if (e.hidden || P.snap) {
        e.x = tx;
        e.z = tz;
        e.ang = ta;
        P.snap = false;
        if (NET.arena && !NET.arena.local) NET.arenaFriendAppears(P, e);
      }
      e.hidden = false;
      var dx = tx - e.x,
        dz = tz - e.z,
        dist = Math.hypot(dx, dz);
      if (dist > 6) {
        e.x = tx;
        e.z = tz;
      } else {
        var k = Math.min(1, dt * 12);
        e.x += dx * k;
        e.z += dz * k;
      }
      e.moving = dist > 0.05 || !!(f & 1);
      e.run = !!(f & 2);
      // 친구 자세(PLZ_PK.dec): 높이·기울기는 0.1초마다 오므로 부드럽게 따라감. 실제 모양은 plaza_pose.js가 그림
      var pzw = window.PLZ_PK ? PLZ_PK.dec(f) : null, pzk = Math.min(1, dt * 14);
      if (pzw && e.pzWant && e.pzWant.k === pzw.k) { e.pzWant.y += (pzw.y - e.pzWant.y) * pzk; e.pzWant.tilt += (pzw.tilt - e.pzWant.tilt) * pzk; }
      else e.pzWant = pzw;
      if (pzw) { e.moving = pzw.k === "climb"; e.run = false; }
      if (e.moving) e.phase += dt * (e.run ? 13 : 10.5);
      G.fns.oo(e, ta, dt);
      e.breath += dt * 2.2;
      G.fns.$l(e, dt);
      if (e.cheer > 0 && e.hopY === 0 && !e.moving) e.hopV = 3.4;
      if (P.role !== "teacher") on.push(e); // 선생님은 활동 인원에 안 셈
    }

    NET.tickWorld(dt);
    if (NET.arena) NET.tickArena(dt);
    // 선생님은 모둠·혼자 월드에 들어가지 않으니 '들어가기' 버튼을 숨겨요
    var act = $("act");
    if (act) {
      var W = NET.world;
      var hideAct = NET.role === "teacher" && W && S.mode === "rush" && (W.mode === "group" || W.mode === "solo");
      act.style.visibility = hideAct ? "hidden" : "";
    }

    // 사과 개수가 바뀌면 저장
    NET.saveT = (NET.saveT || 0) - dt;
    if (NET.saveT <= 0) {
      NET.saveT = 10;
      if ((NET.role === "student" || NET.myPlot != null) && G.Yf !== NET.lastApples) NET.saveHome(); // 선생님 집이 있으면 선생님도(2026-12-17)
    }
    NET.statusT = (NET.statusT || 0) - dt;
    if (NET.statusT <= 0) {
      NET.statusT = 2;
      NET.status();
    }
    if (NET.role === "teacher") {
      NET.usageT = (NET.usageT || 0) - dt;
      if (NET.usageT <= 0) {
        NET.usageT = 60;
        NET.cloud.send({ t: "usage" });
      }
    }
  };

  // 조용히(편지를 아낌): 사과 문제 카드(coin.js)를 보고 있을 때
  NET.quiet = function () {
    try { return !!(window.PLAZA_COIN && PLAZA_COIN.isOpen && PLAZA_COIN.isOpen()); } catch (e) { return false; }
  };
  function mineK() {
    for (var D = NET.G.D, k = 0; k < D.length; k++) if (D[k].mine) return k;
    return "x";
  }
  // 방 안 자리 맞추기(2026-12-24): 방 크기(작은·보통·넓은)는 기기마다 달라서, 같은 집에 있어도 서로 다른 자리에 보였어요(넓은 방의 구석 = 작은 방의 벽 밖).
  //  → 서버로 보낼 때는 보통 방(14×10) 자리로 바꾸고, 받아 그릴 때 내 방 크기로 되돌려요. 벽은 벽끼리·문은 문끼리 맞음(문턱은 그대로). 서버의 감염 거리도 이 자리로 재요.
  //    서로 보통 방이면 숫자가 하나도 안 바뀜. 방 한가운데 = (0, -230)(plaza_inject.py Ae)
  var ROOM0 = { w: 14, d: 10 }, EDGE = 0.44;
  function roomMap(x, z, a, b) { // a 크기 방의 자리 → b 크기 방의 자리
    if (a.w === b.w && a.d === b.d) return [x, z];
    var f = a.d / 2 - (z + 230), f0 = 0.35, back = 0.47; // f = 앞벽(문)에서 안쪽으로 들어온 거리
    if (f > f0) f = f0 + ((f - f0) * (b.d - f0 - back)) / (a.d - f0 - back);
    return [(x * (b.w / 2 - EDGE)) / (a.w / 2 - EDGE), b.d / 2 - f - 230];
  }
  function roomNow() { return (window.HOME && HOME.roomSize && HOME.roomSize()) || ROOM0; }
  NET.roomMap = roomMap; // 점검용
  // 내가 지금 어디에 있는지(다른 친구 화면에서 보일지 정해요)
  NET.myLoc = function () {
    var S = NET.G.S;
    if (S.loc === "village") return "v";
    if (S.loc === "room") return "h:" + (NET.visiting ? NET.visiting.k : NET.myPlot != null ? NET.myPlot : NET.online ? "x" : mineK()); // 시험판도 내 집 번호로(감염 술래잡기에서 같은 집인지 봄)
    if (S.loc === "arena") {
      var A = NET.arena;
      if (!A) return "w";
      if (A.mode === "solo") return "s";
      if (A.mode === "group") return "g";
      return "a:" + A.sess;
    }
    return "v";
  };
  // 서버로 위치를 보낼지(모둠·혼자 월드에서는 한 번만 알리고 보내지 않아요)
  NET.cloudMoves = function (l) {
    if (l === "s" || l === "g" || l === "r" || l === "w") return l !== NET.lastL;
    return true;
  };
  NET.visible = function (P) {
    var S = NET.G.S;
    if (P.role === "teacher" && (P !== NET.tchP || !P.lk || !P.lk.v || S.loc === "arena")) return false;
    if (S.loc === "village") return P.l === "v";
    if (S.loc === "room") return P.l === NET.myLoc(); // 같은 집 안에 있는 친구만 보여요
    if (S.loc === "arena") {
      var A = NET.arena;
      if (!A) return false;
      if (A.mode === "solo") return false;
      if (A.mode === "group") return A.assign[P.id] === A.g && !!P.gpos && now() - (P.gposT || 0) < 4;
      return P.l === "a:" + A.sess;
    }
    return false;
  };

  // ---------------------------------------------------------------- 선생님 명령 나누기
  // 게임 함수 맨 앞에서 불러요. true를 돌려주면 그 함수는 실행하지 않아요.
  NET.gate = function (name, arg) {
    if ((name === "ua" || name === "ho" || name === "pa") && !NET.replaying && window.TAG && TAG.live() && (!NET.online || NET.role === "teacher")) return NET.tagBusy(); // 감염 술래잡기 중에는 모이기·OX 퀴즈를 시작하지 않음(2026-12-23)
    if (!NET.online) return false;
    if (NET.replaying) return false;
    if (NET.allow[name] && NET.allow[name] > now()) return false;
    var T = NET.role === "teacher";
    var A = NET.arena;
    switch (name) {
      case "ua":
      case "ma":
        if (!T) return true;
        NET.ev({ f: name });
        NET.allow[name] = now() + 4;
        return false;
      case "ho":
      case "pa":
      case "nf":
      case "zf":
        return !T;
      case "lc":
        if (!T) return true;
        NET.openWorld(arg);
        NET.allow.lc = now() + 4;
        return false;
      case "cc": {
        var W = NET.world;
        if (T && W && (W.mode === "group" || W.mode === "solo")) return true; // 선생님은 광장에 남아요
        return false;
      }
      case "em":
      case "om":
        if (A && !A.local && !A.host) return true;
        return false;
    }
    return false;
  };
  NET.may = function () {
    return !NET.online || NET.role === "teacher";
  };
  NET.ev = function (e) {
    NET.cloud.send({ t: "ev", e: e });
  };
  NET.after = function (name, data) {
    if (!NET.online) return;
    var G = NET.G,
      T = NET.role === "teacher";
    switch (name) {
      case "ho":
        if (T) NET.ev({ f: "ho", list: G.Ye.list });
        else if (NET.pendingList) {
          G.Ye.list = NET.pendingList;
          NET.pendingList = null;
        }
        return;
      case "pa":
        if (T) NET.ev({ f: "pa", q: G.Ye.q, n: G.Ye.n, idx: G.Ye.idx });
        return;
      case "nf":
        if (T) {
          var surv = [],
            lose = [];
          data.surv.forEach(function (E) {
            var id = NET.idOf(E);
            if (id) surv.push(id);
          });
          data.lose.forEach(function (E) {
            var id = NET.idOf(E);
            if (id) lose.push(id);
          });
          NET.ev({ f: "nf", ans: data.ans, surv: surv, lose: lose });
        }
        return;
      case "j0":
        NET.enterArena();
        return;
      case "am":
        if (NET.arena && !NET.arena.local && !NET.arena.host) {
          var btns = document.querySelectorAll("#cBtns button");
          if (btns.length > 1) btns[0].remove();
        }
        return;
    }
  };
  // 정답 판정: 학생 기기는 선생님 기기가 정한 결과를 따라요
  NET.isRight = function (E, local) {
    if (!NET.online || NET.role === "teacher" || !NET.pendingNf) return local;
    var id = NET.idOf(E);
    if (NET.pendingNf.surv[id]) return true;
    if (NET.pendingNf.lose[id]) return false;
    return local;
  };

  // 선생님 기기에서 온 명령을 내 기기에서 똑같이 실행해요
  NET.replay = function (e, from) {
    var G = NET.G,
      Ye = G.Ye,
      t = now();
    NET.replaying = true;
    try {
      switch (e.f) {
        case "ua":
          NET.allow.ua = t + 4;
          // 학생이 집·월드 안이면 하지 않아요: 같이 온 recall이 gatherNow로 데리고 나오는데, ua도 문을 나서게 하면 화면 전환(ra)이 겹쳐 앞 것이 사라짐(2026-11-30)
          if (NET.role === "student" && (G.S.loc !== "village" || G.S.deco)) break;
          G.fns.ua();
          break;
        case "ho":
          NET.allow.ho = t + 4;
          NET.pendingList = e.list;
          G.fns.ho();
          break;
        case "pa":
          if (!Ye.on) {
            NET.allow.ho = t + 4;
            G.fns.ho();
          }
          Ye.idx = Math.max(0, (e.idx | 0) - 1);
          Ye.list[Ye.idx] = e.q;
          Ye.n = (e.n | 0) - 1;
          if (G.S.loc === "village") G.fns.pa();
          break;
        case "nf":
          if (!Ye.q || G.S.loc !== "village") break;
          var surv = {},
            lose = {};
          (e.surv || []).forEach(function (id) {
            surv[id] = 1;
          });
          (e.lose || []).forEach(function (id) {
            lose[id] = 1;
          });
          NET.pendingNf = { surv: surv, lose: lose };
          if (Ye.q.a !== e.ans) Ye.q.a = e.ans;
          G.fns.Nf();
          NET.pendingNf = null;
          break;
        case "ma":
          G.fns.ma();
          break;
        case "lc":
          NET.allow.lc = t + 4;
          NET.setWorld(e, from);
          G.fns.lc(e.i);
          break;
        case "home":
          NET.allow.ua = t + 4;
          NET.runHome();
          break;
      }
    } finally {
      NET.replaying = false;
    }
  };

  NET.teacherHome = function () {
    if (NET.role !== "teacher") return;
    NET.ev({ f: "home" });
    NET.world = null;
    NET.replaying = true;
    try {
      NET.runHome();
    } finally {
      NET.replaying = false;
    }
  };
  // 2026-11-30 선생님: "「🏠 광장으로 돌아오기」를 누르면 내(하트 선생님) 캐릭터가 사라졌다가 3분쯤 뒤에 다시 나와요"
  // 까닭: 원래 코드는 돌아올 곳(집·월드·열린 문)이 없으면 '모이기'(ua, 📣 광장으로 모여라!)를 시작했어요. 모이기 동안 선생님 기기는
  // 보이지 않는 카메라(teacherWatching)라 캐릭터가 숨고, 모이기는 장면 시계로 45초(낡은 패드·느린 화면에서는 몇 분) 뒤에야 끝났어요.
  // 월드 문을 닫은 뒤(첫 번째 누름) 한 번 더 누르거나, 학생들이 게임에 들어가 문이 이미 닫힌 뒤에 누르면 늘 이렇게 됐어요.
  // → 돌아오기는 '자유 시간으로 돌아오기'만: 집·월드·열린 문에서 돌아오고, 모이기·OX 퀴즈 중이면 끝내고, 이미 자유 시간이면 그대로(모이기는 「📣 광장으로 모여라!」로만)
  NET.runHome = function () {
    var G = NET.G,
      S = G.S;
    if (S.loc === "room") G.fns.po();
    else if (S.loc === "arena" || S.mode === "rush") G.fns._a();
    else if (S.mode !== "free") {
      if (G.Ye && (G.Ye.on || S.mode === "quizEnd")) G.fns.Ff();
      G.fns.lo();
    }
  };

  // ---------------------------------------------------------------- 월드
  // 선생님이 월드 문을 열 때: 팀·모둠을 나누고 모두에게 알려요
  NET.openWorld = function (i) {
    var G = NET.G,
      W = G.Te[i];
    var ids = [];
    for (var id in NET.peers) if (NET.peers[id].role === "student") ids.push(id);
    shuffle(ids);
    var assign = {},
      hosts = {};
    var n = W.mode === "team" ? 4 : W.mode === "group" ? 5 : 1;
    ids.forEach(function (id, k) {
      var g = W.mode === "team" || W.mode === "group" ? k % n : 0;
      assign[id] = g;
      if (W.mode === "group" && hosts[g] == null) hosts[g] = id;
    });
    var e = { f: "lc", i: i, mode: W.mode, sess: rid(5), assign: assign, hosts: hosts };
    NET.ev(e);
    NET.setWorld(e, NET.id);
  };
  NET.setWorld = function (e, from) {
    if (NET.groupLink) {
      NET.groupLink.close();
      NET.groupLink = null;
    }
    NET.world = { i: e.i, mode: e.mode, sess: e.sess, assign: e.assign || {}, hosts: e.hosts || {}, hostId: from, opened: now(), gs: {} };
    var W = NET.world;
    // 모둠 월드면 걸어가는 동안 미리 모둠끼리 연결해 둬요
    if (W.mode === "group" && NET.role === "student" && W.assign[NET.id] != null) {
      var g = W.assign[NET.id];
      var hostId = W.hosts[g];
      NET.groupLink = new GroupLink(NET, {
        key: W.sess + "-g" + g,
        isHost: hostId === NET.id,
        hostId: hostId,
        onData: function (d, who, via) {
          NET.onGroupData(d, who, via);
        },
      });
    }
  };

  // 월드 문이 열려 있는 동안(광장)
  NET.tickWorld = function (dt) {
    var G = NET.G,
      W = NET.world,
      S = G.S;
    if (!W) return;
    if (S.mode !== "rush" && S.loc !== "arena" && !NET.arena) {
      // 문이 닫혔으면(광장으로 돌아옴) 월드 정보 지우기
      if (now() - W.opened > 3) {
        if (NET.groupLink) {
          NET.groupLink.close();
          NET.groupLink = null;
        }
        NET.world = null;
      }
      return;
    }
    if (NET.role === "teacher" && S.loc === "village" && S.mode === "rush") {
      if (W.mode === "class" || W.mode === "team") {
        // 학생이 모두 들어갔거나 시간이 지나면 선생님 기기도 들어가요(방장)
        var all = true,
          any = false;
        for (var id in NET.peers) {
          var P = NET.peers[id];
          if (P.role !== "student") continue;
          any = true;
          if (P.l !== "a:" + W.sess) all = false;
        }
        if ((any && all) || now() - W.opened > CONFIG.classWait) {
          if (G.ve.st === "rush") G.fns.cc();
        }
      } else {
        NET.bannerT = (NET.bannerT || 0) - dt;
        if (NET.bannerT <= 0) {
          NET.bannerT = 2;
          var T = G.Te[W.i];
          if (W.mode === "group") {
            var parts = [];
            for (var g = 0; g < 5; g++) parts.push(g + 1 + "모둠 " + (W.gs[g] || 0));
            G.fns.Ln(T.emoji + " " + T.name + " · 모둠 활동 중", parts.join(" · "), "모두 돌아오게 하려면 🏠 광장으로 돌아오기", 3);
          } else if (T.ext) {
            G.fns.Ln(T.emoji + " " + T.name, "학생들이 각자 패드에서 " + T.name + "에 들어가 있어요", "게임 화면의 🏠 광장으로 버튼으로 돌아와요", 3);
          } else {
            G.fns.Ln(T.emoji + " " + T.name + " · 혼자 활동 중", "학생들이 각자 별을 모으고 있어요", "모두 돌아오게 하려면 🏠 광장으로 돌아오기", 3);
          }
        }
      }
    }
  };

  NET.kfWait = function () {
    var A = NET.arenaPreview();
    return !!(NET.online && A && A.mode !== "solo");
  };
  // kf 가 enterArena 보다 먼저 불려서, 월드 정보로 미리 판단해요
  NET.arenaPreview = function () {
    if (!NET.online || !NET.G) return null;
    var W = NET.world,
      i = NET.G.ve.wi;
    var mode = NET.G.Te[i] ? NET.G.Te[i].mode : "solo";
    if (!W || W.i !== i) return { mode: "solo" };
    return { mode: mode };
  };

  NET.fixTeams = function (mode) {
    if (!NET.online || !NET.world) return;
    var W = NET.world;
    var on = NET.G.on;
    for (var k = 0; k < on.length; k++) {
      var E = on[k],
        id = NET.idOf(E);
      if (mode === "team" || mode === "group") E.team = W.assign[id] != null ? W.assign[id] : 0;
    }
  };

  NET.enterArena = function () {
    var G = NET.G,
      W = NET.world,
      i = G.ve.wi;
    var mode = G.Te[i].mode;
    var A = (NET.arena = { mode: mode, sess: W ? W.sess : "", local: false, host: false, claimed: {}, uid: 0, snapT: 0, posT: 0, gsT: 0, lastSnap: now(), entered: now() });
    if (!NET.online || !W || W.i !== i || mode === "solo") {
      A.mode = "solo";
      A.local = true;
      A.host = true;
      return;
    }
    A.assign = W.assign;
    if (mode === "group" && W.assign[NET.id] == null) {
      // 월드 문이 열린 뒤에 들어온 학생은 혼자 해요
      A.mode = "solo";
      A.local = true;
      A.host = true;
      return;
    }
    if (mode === "group") {
      A.g = W.assign[NET.id];
      A.hostId = W.hosts[A.g];
      A.host = A.hostId === NET.id;
      A.link = NET.groupLink;
      A.members = [];
      for (var id in W.assign) if (W.assign[id] === A.g && id !== NET.id) A.members.push(id);
    } else {
      A.hostId = W.hostId;
      A.host = NET.role === "teacher";
    }
    if (NET.role === "teacher") {
      // 선생님은 보이지 않게, 경기장 가운데에서 지켜봐요
      G.Y.x = G.arena[0];
      G.Y.z = G.arena[1] + 1.5;
    }
    G.fns.Ln(G.Te[i].emoji + " " + G.Te[i].name, "친구들이 들어오면 시작해요", A.mode === "group" ? (A.host ? "내가 우리 모둠 방장이에요" : "우리 모둠 친구들과 연결하는 중…") : null);
  };

  var TEAM_COL = [16739179, 5090295, 16766011, 5361510],
    GROUP_COL = [16749099, 8675063, 2148759, 15754645, 3382e3];
  NET.arenaFriendAppears = function (P, e) {
    var A = NET.arena,
      G = NET.G;
    if (A.host && (G.ve.st === "wait" || G.ve.st === "count")) e.score = 0;
    e.out = false;
    if ((A.mode === "team" || A.mode === "group") && A.assign && A.assign[P.id] != null) {
      e.team = A.assign[P.id];
      G.ring(e, (A.mode === "team" ? TEAM_COL : GROUP_COL)[e.team % 5] || 16777215);
    }
  };

  NET.leaveArena = function () {
    var A = NET.arena;
    NET.arena = null;
    if (NET.role === "teacher" && NET.G) {
      // 선생님 카메라를 광장 가운데로
      NET.G.Y.x = 0;
      NET.G.Y.z = 6;
    }
    if (A && A.mode === "group" && NET.groupLink) {
      NET.groupLink.close();
      NET.groupLink = null;
    }
    for (var id in NET.peers) NET.peers[id].gpos = null;
  };

  // 월드 활동 중 매 순간
  NET.tickArena = function (dt) {
    var G = NET.G,
      A = NET.arena,
      ve = G.ve,
      Y = G.Y;
    if (A.local) return;
    var t = now();
    // 방장: 모두 들어왔으면 시작
    if (A.host && ve.st === "wait") {
      var ready = false;
      if (A.mode === "group") {
        ready = A.members.every(function (id) {
          var P = NET.peers[id];
          return !P || (P.gpos && t - (P.gposT || 0) < 3);
        });
        if (t - A.entered > CONFIG.groupWait) ready = true;
      } else ready = true; // 선생님 기기는 학생이 다 들어간 뒤에 들어와요
      if (ready) {
        ve.st = "count";
        ve.t = 3.8;
        ve.lastCount = 4;
      }
    }
    if (A.host) {
      A.snapT -= dt;
      if (A.snapT <= 0) {
        A.snapT = 0.2;
        NET.sendSnapshot();
      }
      if (A.mode === "group") {
        A.gsT -= dt;
        if (A.gsT <= 0) {
          A.gsT = 2;
          var s = 0;
          G.on.forEach(function (E) {
            s += E.score || 0;
          });
          NET.cloud.send({ t: "bc", m: { k: "gs", sess: A.sess, g: A.g, s: s } });
          if (NET.world) NET.world.gs[A.g] = s;
        }
      }
    } else {
      // 모둠 친구: 내 위치를 방장에게
      if (A.mode === "group" && A.link) {
        A.posT -= dt;
        if (A.posT <= 0) {
          A.posT = CONFIG.sendEvery;
          A.link.send({ k: "p", p: [Y.x, Y.z, Y.ang, (Y.moving ? 1 : 0) | (Y.run ? 2 : 0)] });
        }
      }
      // 별에 닿으면 방장에게 "내가 주웠어요"
      if (NET.role === "student" && (ve.st === "play" || ve.st === "count")) {
        for (var k = 0; k < G.xi.length; k++) {
          var o = G.xi[k];
          if (!o.uid || A.claimed[o.uid]) continue;
          if (o.st !== "ground" && !(o.st === "fall" && o.y < 1.3)) continue;
          if ((o.x - Y.x) * (o.x - Y.x) + (o.z - Y.z) * (o.z - Y.z) > 0.72) continue;
          A.claimed[o.uid] = 1;
          var m = { k: "claim", sess: A.sess, u: o.uid };
          if (A.mode === "group") A.link && A.link.send(m);
          else NET.cloud.send({ t: "bc", to: A.hostId, m: m });
          o.st = "pop";
          o.t = 0;
          G.fns.fs(o.x, 0.7, o.z, o.gold ? 14 : 7, o.gold ? 16755021 : 16774048, 2);
          G.ht.star(o.gold);
          G.fns.Kt(Y, "+" + (o.gold ? 3 : 1) + " " + (ve.wi === 0 ? "🍞" : "⭐"), 0.9);
        }
      }
      // 방장 연결이 오래 끊기면 돌아갈 수 있게
      if (t - A.lastSnap > 10 && !A.lostShown && t - A.entered > 15) {
        A.lostShown = true;
        G.fns.sa("연결이 끊겼어요", "방장과 연결이 안 돼요", "<div>광장으로 돌아가서 다시 해 봐요</div>", [
          {
            label: "🏠 광장으로",
            main: true,
            fn: function () {
              G.fns.$i();
              G.fns._a();
            },
          },
        ]);
      }
    }
  };

  // 방장이 보내는 화면 정보(별·점수·남은 시간)
  NET.sendSnapshot = function () {
    var G = NET.G,
      A = NET.arena,
      ve = G.ve;
    var stars = [];
    for (var k = 0; k < G.xi.length; k++) {
      var o = G.xi[k];
      if (o.st === "fall" && o._seen !== "fall") o.uid = ++A.uid;
      if (!o.uid) o.uid = ++A.uid;
      o._seen = o.st;
      if (o.st !== "fall" && o.st !== "ground") continue;
      stars.push([o.uid, r2(o.x), r2(o.z), r2(o.y), o.st === "fall" ? 0 : 1, o.gold ? 1 : 0]);
    }
    var sc = {};
    G.on.forEach(function (E) {
      var id = NET.idOf(E);
      if (id) sc[id] = E.score || 0;
    });
    var m = { k: "ast", sess: A.sess, st: ve.st, t: r2(ve.t), total: ve.total, goal: ve.goal, stars: stars, sc: sc };
    if (A.mode === "group") {
      var pos = {};
      var Y = G.Y;
      pos[NET.id] = [r2(Y.x), r2(Y.z), r2(Y.ang), (Y.moving ? 1 : 0) | (Y.run ? 2 : 0)];
      A.members.forEach(function (id) {
        var P = NET.peers[id];
        if (P && P.gpos && now() - P.gposT < 4) pos[id] = P.gpos;
      });
      m.pos = pos;
      A.link && A.link.send(m, A.members);
    } else NET.cloud.send({ t: "bc", m: m });
  };
  function r2(x) {
    return Math.round(x * 100) / 100;
  }

  NET.onBroadcast = function (m, from) {
    if (!m || !m.k) return;
    var W = NET.world;
    if (m.k === "gs") {
      if (W && W.sess === m.sess) W.gs[m.g] = m.s;
      return;
    }
    if (!W || m.sess !== W.sess) return;
    if (m.k === "ast" && W.hostId && from !== W.hostId) return; // 화면 정보는 월드를 연 선생님 기기에서 온 것만
    if (m.k === "ast") {
      var G = NET.G;
      // 아직 광장에 있는데 활동이 시작됐으면 바로 들어가요
      if (!NET.arena && G.S.loc === "village" && G.S.mode === "rush" && m.st !== "wait" && G.ve.st === "rush" && NET.role === "student") {
        G.fns.cc();
        return;
      }
      if (NET.arena && !NET.arena.host) NET.applySnapshot(m);
      return;
    }
    if (m.k === "claim" && NET.arena && NET.arena.host) NET.applyClaim(m.u, from);
  };

  NET.onGroupData = function (m, who, via) {
    var A = NET.arena;
    if (!m || !m.k) return;
    if (m.k === "p") {
      var P = NET.peers[who];
      if (P) {
        P.gpos = m.p;
        P.gposT = now();
      }
      return;
    }
    if (!A) return;
    if (m.k === "ast" && !A.host) {
      if (m.pos)
        for (var id in m.pos) {
          if (id === NET.id) continue;
          var Q = NET.peers[id];
          if (Q) {
            Q.gpos = m.pos[id];
            Q.gposT = now();
          }
        }
      NET.applySnapshot(m);
      return;
    }
    if (m.k === "claim" && A.host) NET.applyClaim(m.u, who);
  };

  // 친구 기기: 방장 화면을 따라가요
  NET.applySnapshot = function (m) {
    var G = NET.G,
      A = NET.arena,
      ve = G.ve,
      Y = G.Y;
    if (!A) return;
    A.lastSnap = now();
    if (A.lostShown) {
      A.lostShown = false;
      G.fns.$i();
    }
    // 진행 단계 맞추기
    if (m.st === "count" && (ve.st === "wait" || ve.st === "result")) {
      if (ve.st === "result") NET.replayFn("em");
      ve.st = "count";
      ve.t = m.t;
      ve.lastCount = 4;
    } else if (m.st === "count" && ve.st === "count") {
      if (Math.abs(ve.t - m.t) > 0.4) ve.t = m.t;
    } else if (m.st === "play") {
      if (ve.st === "wait" || ve.st === "count") {
        ve.st = "play";
        ve.spawnT = 0;
        ve.lastSec = 31;
        ve.t = m.t;
      } else if (ve.st === "play" && Math.abs(ve.t - m.t) > 0.5) ve.t = m.t;
    } else if (m.st === "result" && ve.st === "play") {
      NET.applyScores(m);
      NET.replayFn("om");
    }
    ve.total = m.total;
    if (m.goal) ve.goal = m.goal;
    NET.applyScores(m);
    // 별 맞추기
    var map = {};
    for (var k = 0; k < G.xi.length; k++) if (G.xi[k].uid) map[G.xi[k].uid] = G.xi[k];
    var keep = {};
    for (var s = 0; s < m.stars.length; s++) {
      var a = m.stars[s],
        o = map[a[0]];
      keep[a[0]] = 1;
      if (o && o.st === "pop") continue; // 내가 주운 별
      if (!o) {
        o = null;
        for (var j = 0; j < G.xi.length; j++)
          if (G.xi[j].st === "gone") {
            o = G.xi[j];
            break;
          }
        if (!o) {
          o = {};
          G.xi.push(o);
        }
        o.uid = a[0];
        o.t = 0;
        o.p = Math.random() * 6;
        o.claim = null;
        o.claimD = 99;
        o.y = a[3];
      }
      o.x = a[1];
      o.z = a[2];
      o.gold = !!a[5];
      o.life = 99;
      if (a[4] === 1) {
        o.st = "ground";
        o.y = 0.55;
      } else {
        o.st = "fall";
        if (Math.abs(o.y - a[3]) > 0.8) o.y = a[3];
      }
    }
    for (var u in map) {
      var q = map[u];
      if (q.uid == u && !keep[u] && (q.st === "fall" || q.st === "ground")) {
        q.st = "pop";
        q.t = 0;
      }
    }
  };
  NET.applyScores = function (m) {
    var G = NET.G;
    if (!m.sc) return;
    G.on.forEach(function (E) {
      var id = NET.idOf(E);
      if (id && m.sc[id] != null) E.score = m.sc[id];
    });
  };
  NET.replayFn = function (name) {
    var G = NET.G;
    NET.replaying = true;
    try {
      if (name === "em") {
        G.fns.$i();
        G.fns.em();
        G.ve.st = "wait";
      } else if (name === "om") G.fns.om();
    } finally {
      NET.replaying = false;
    }
  };

  // 방장 기기: 친구가 별을 주웠다고 하면 점수를 줘요(먼저 온 사람만)
  NET.applyClaim = function (uid, who) {
    var G = NET.G,
      ve = G.ve;
    if (ve.st !== "play" && ve.st !== "count") return;
    var P = NET.peers[who];
    if (!P || !P.e) return;
    for (var k = 0; k < G.xi.length; k++) {
      var o = G.xi[k];
      if (o.uid !== uid) continue;
      if (o.st !== "ground" && o.st !== "fall") return;
      var v = o.gold ? 3 : 1;
      P.e.score += v;
      ve.total += v;
      o.st = "pop";
      o.t = 0;
      G.fns.fs(o.x, 0.7, o.z, o.gold ? 14 : 7, o.gold ? 16755021 : 16774048, 2);
      return;
    }
  };

  NET.host = function () {
    if (!NET.online) return true;
    var A = NET.arena;
    if (!A) return true;
    return A.local || A.host;
  };

  // 모둠 점수판: 우리 모둠은 내 화면에서, 다른 모둠은 서버로 받은 점수로
  NET.gaOverride = function (n) {
    var A = NET.arena,
      W = NET.world;
    if (!A || A.mode !== "group" || !W) return null;
    var arr = new Array(n).fill(0);
    for (var g in W.gs) if (+g < n) arr[+g] = W.gs[g];
    var mine = 0;
    NET.G.on.forEach(function (E) {
      mine += E.score || 0;
    });
    if (A.g != null && A.g < n) arr[A.g] = mine;
    return arr;
  };

  // ---------------------------------------------------------------- 그 밖에
  NET.emo = function (e) {
    if (NET.online) NET.cloud.send({ t: "emo", e: e });
  };

  // now: 기다리지 않고 바로 보내요(방 크기를 바꾸고 다시 불러오기 직전처럼). rs: 내 방 크기(0 작은 방·1 보통 방·2 넓은 방) — 기기를 바꿔도 같은 크기로 열려요
  NET.saveHome = function (now) {
    if (!NET.online || !NET.G || !(NET.role === "student" || NET.myPlot != null)) return; // 선생님 집이 있으면 선생님도 저장(2026-12-16)
    clearTimeout(NET.saveTimer);
    function send() {
      var G = NET.G;
      NET.lastApples = G.Yf;
      // 친구 집을 구경하는 동안에는 내 방 목록을 따로 보관해 둔 것으로 저장해요
      var room = NET.visiting && NET.myRoom ? NET.myRoom : G.Wi.room.list;
      var rs = window.HOME && HOME.roomSize ? HOME.roomSize().k : undefined;
      var wall = window.HOME && HOME.myWall ? HOME.myWall() : undefined; // 벽지도 같이(친구가 놀러 오면 내 벽지로 보여요)
      if (window.HOMEFIT) room = HOMEFIT.pack(room); // 새 방 크기 좌표라는 표시(_rv2)를 맨 앞에(2026-12-06 방 약 2배 — 옛 저장과 구별, 서버는 그대로)
      NET.cloud.send({ t: "save", d: { home: { yard: window.YARDV ? YARDV.enc(G.Wi.yard.list) : G.Wi.yard.list, room: room, rs: rs, wall: wall }, apples: G.Yf } });
    }
    if (now) send();
    else NET.saveTimer = setTimeout(send, 1500);
  };

  NET.status = function (msg) {
    var c = $("netChip");
    if (!c) return;
    if (msg) {
      c.textContent = msg;
      NET.statusMsgUntil = now() + 6;
      return;
    }
    if (NET.statusMsgUntil && now() < NET.statusMsgUntil) return;
    var ok = NET.cloud && NET.cloud.ready;
    var n = NET.studentCount();
    var txt = ok ? "💚 " + NET.room + " · 친구 " + n + "명" : "🔄 다시 연결하는 중…";
    if (NET.groupLink && NET.arena && NET.arena.mode === "group") {
      var s = NET.groupLink.status();
      txt += s === "p2p" ? " · 모둠 직접 연결" : s === "cloud" ? " · 모둠 서버 연결" : " · 모둠 연결 중";
    }
    c.textContent = txt;
    NET.updatePanel();
  };

  // 비밀번호에 한글이 있으면 fetch가 머리글(header)에 못 넣어 백업·되돌리기가 늘 실패했음(2026-12-22 점검) → UTF-8 바이트로 풀어서 보냄(서버는 다시 한글로 읽음, 서버는 그대로)
  function pwHead(v) { try { return unescape(encodeURIComponent(String(v || ""))); } catch (e) { return String(v || ""); } }
  // 선생님 패널에 접속 정보와 백업 버튼을 붙여요
  NET.buildPanel = function () {
    if (NET.role !== "teacher") return;
    var panel = $("panel");
    var note = $("pNote");
    if (note) note.innerHTML = "";
    var box = document.createElement("div");
    box.id = "netPanel";
    var link = location.origin + location.pathname + "?room=" + encodeURIComponent(NET.room);
    // 🚪 수업 문은 패널 맨 위에(2026-11-29 선생님: "1·2·3시간 열기가 없어졌네?" — 패널 맨 아래라 한참 내려야 보였음)
    var gbox = document.createElement("div");
    gbox.id = "netGate";
    gbox.innerHTML =
      // 얼음(2026-11-30): 패널 맨 위 단추 하나(누르면 얼음, 다시 누르면 풀림)
      '<div class="pg"><button class="pb wide main" id="npFreeze"></button></div>' +
      '<h3>🚪 수업 문</h3><div id="npGateTxt" style="font-size:14px;font-weight:800;margin:2px 2px 8px"></div>' +
      '<div class="pg"><button class="pb" data-h="1">1시간 열기</button><button class="pb" data-h="2">2시간 열기</button><button class="pb" data-h="3">3시간 열기</button><button class="pb" data-h="0">지금 닫기</button></div>' +
      // 선생님 캐릭터(2026-11-29 선생님: "집중할 때는 선생님 캐릭터를 보고, 숨기면 몰래 관리 감독") — 반 활동(모이기·OX·월드) 중에는 언제나 숨김
      // 2026-11-30: 선생님도 캐릭터를 고름(하트 선생님은 선생님만) · 무엇이든 머리 위 ❤ + 「선생님」 이름표 · 하트 선생님 👑 왕관
      '<h3 style="margin-top:12px">👩‍🏫 내 캐릭터</h3><div class="pg"><button class="pb" id="npTvOn">👀 학생들에게 보이기</button><button class="pb" id="npTvOff">🙈 숨기기<small>몰래 보기</small></button>' +
      '<button class="pb" id="npChar">🐾 캐릭터 고르기<small id="npCharV">하트 선생님</small></button><button class="pb" id="npCrown">👑 왕관<small id="npCrownV">쓰기</small></button></div>' +
      // 친구 모습: 낡은 패드가 느리면 선생님이 끌 수 있게(2026-11-29 선생님: "화질이 너무 떨어지면 모두 기본 캐릭터로 보여도 괜찮아")
      '<h3 style="margin-top:12px">🐾 친구 모습</h3><div class="pg"><button class="pb" id="npFrOn">3D 동물·옷<small>고른 그대로</small></button><button class="pb" id="npFrOff">기본 캐릭터<small>패드가 느릴 때</small></button></div>';
    var gateTop = function () { if (panel.firstChild !== gbox) panel.insertBefore(gbox, panel.firstChild); };
    gateTop(); setTimeout(gateTop, 1500); setTimeout(gateTop, 5000);   // 학년·월드·코인 칸이 뒤에 맨 위로 붙어도 수업 문이 맨 위
    box.innerHTML =
      '<h3>🌐 우리 반 접속</h3><div id="netLink">' + esc(link) + "</div>" +
      '<div class="pg"><button class="pb" id="npCopy">주소 복사</button><button class="pb" id="npUsage">오늘 사용량<small id="npUsageV">-</small></button>' +
      '<button class="pb" id="npBackup">💾 기록 백업<small>파일로 내려받기</small></button><button class="pb" id="npRestore">📂 백업 불러오기<small>파일 고르기</small></button></div>' +
      '<input type="file" id="npFile" accept=".json,application/json" hidden><div id="pNote2" style="font-size:12px;color:#7a8a9c;line-height:1.5;margin-top:8px"></div>';
    panel.appendChild(box);
    NET.loadRoster(); // 👥 학생 명단(2026-12-06)
    NET.updateFr3dBtn = function () {
      var on = NET.tvisible();
      var cur = window.CHARS && CHARS.cur, ci = (window.CHAR_LIST || []).find(function (x) { return x.id === cur; });
      $("npCharV") && ($("npCharV").textContent = ci ? ci.name : cur === "orig" ? "원래 모습" : "하트 선생님");
      $("npCrownV") && ($("npCrownV").textContent = NET.tcrown() ? "쓰는 중" : "벗음");
      $("npCrown") && $("npCrown").classList.toggle("sel", NET.tcrown());
      $("npTvOn") && $("npTvOn").classList.toggle("sel", on);
      $("npTvOff") && $("npTvOff").classList.toggle("sel", !on);
      $("npFrOn") && $("npFrOn").classList.toggle("sel", NET.fr3d !== false);
      $("npFrOff") && $("npFrOff").classList.toggle("sel", NET.fr3d === false);
    };
    $("npTvOn").onclick = function () {
      store("plaza.tvis", "1");
      NET.lkT = 0;
      NET.updateFr3dBtn();
      NET.G && NET.G.fns.Ln("👩‍🏫 하트 선생님이 보여요", "자유 시간에 학생들 화면에 선생님 캐릭터가 나와요", null, 4);
    };
    $("npTvOff").onclick = function () {
      store("plaza.tvis", "0");
      NET.lkT = 0;
      NET.updateFr3dBtn();
      NET.G && NET.G.fns.Ln("🙈 몰래 보는 중", "학생 화면에서 안 보여요 · 내 화면에는 흐리게", null, 4);
    };
    $("npChar").onclick = function () {
      if (window.CHARS) CHARS.open();
    };
    $("npCrown").onclick = function () {
      store("plaza.tcrown", NET.tcrown() ? "0" : "1");
      NET.lkT = 0;
      NET.updateFr3dBtn();
    };
    setInterval(function () { NET.updateFr3dBtn && NET.updateFr3dBtn(); }, 2000);   // 고르기 창에서 바꾼 캐릭터 이름
    $("npFrOn").onclick = function () {
      NET.cloud.send({ t: "fr3d", on: true });
    };
    $("npFrOff").onclick = function () {
      NET.cloud.send({ t: "fr3d", on: false });
    };
    NET.updateFr3dBtn();
    $("npFreeze").onclick = function () { NET.freezeToggle(); };
    NET.updateFreezeBtn();
    gbox.querySelectorAll("[data-h]").forEach(function (b) {
      b.onclick = function () {
        NET.cloud.send({ t: "gate", hours: +b.getAttribute("data-h") });
      };
    });
    $("npCopy").onclick = function () {
      try {
        navigator.clipboard.writeText(link);
        $("npCopy").textContent = "복사했어요!";
      } catch (e) {
        $("npCopy").textContent = "위 주소를 눌러 복사";
      }
      setTimeout(function () {
        $("npCopy").textContent = "주소 복사";
      }, 2000);
    };
    $("npUsage").onclick = function () {
      NET.cloud.send({ t: "usage" });
    };
    $("npBackup").onclick = function () {
      fetch((CONFIG.server || "") + "/api/backup?room=" + encodeURIComponent(NET.room), { headers: { "x-teacher-pw": pwHead(NET.pw) } })
        .then(function (r) {
          return r.json();
        })
        .then(function (j) {
          if (!j.ok) return alert(j.error || "내려받지 못했어요");
          var blob = new Blob([JSON.stringify(j, null, 2)], { type: "application/json" });
          var a = document.createElement("a");
          var d = new Date();
          a.href = URL.createObjectURL(blob);
          a.download = NET.room + "-기록-" + d.getFullYear() + String(d.getMonth() + 1).padStart(2, "0") + String(d.getDate()).padStart(2, "0") + ".json";
          document.body.appendChild(a);
          a.click();
          setTimeout(function () {
            URL.revokeObjectURL(a.href);
            a.remove();
          }, 1000);
        })
        .catch(function () {
          alert("내려받지 못했어요");
        });
    };
    $("npRestore").onclick = function () {
      $("npFile").click();
    };
    $("npFile").onchange = function () {
      var f = $("npFile").files[0];
      if (!f) return;
      f.text().then(function (txt) {
        if (!confirm("이 백업 파일로 학생 기록을 되돌릴까요?")) return;
        fetch((CONFIG.server || "") + "/api/restore?room=" + encodeURIComponent(NET.room), { method: "POST", headers: { "x-teacher-pw": pwHead(NET.pw), "content-type": "application/json" }, body: txt })
          .then(function (r) {
            return r.json();
          })
          .then(function (j) {
            alert(j.ok ? "학생 " + j.restored + "명의 기록을 되돌렸어요" : j.error || "되돌리지 못했어요");
          });
      });
      $("npFile").value = "";
    };
    NET.updatePanel();
  };

  // ================================================================ 집 · 칠판 · 모두 광장으로 · 반 별
  function josa(name) {
    var c = String(name).charCodeAt(String(name).length - 1) - 44032;
    return c >= 0 && c < 11172 && c % 28 !== 0 ? "이네" : "네";
  }
  function objJosa(word) {
    var c = String(word).charCodeAt(String(word).length - 1) - 44032;
    return c >= 0 && c < 11172 && c % 28 !== 0 ? "을" : "를";
  }
  function shortName(n) {
    n = String(n || "");
    return n.length > 5 ? n.slice(0, 5) : n;
  }
  function ownerOf(k) {
    for (var n in NET.plots || {}) if (NET.plots[n] === k) return n;
    return null;
  }

  // 마을을 만들기 전에 불러요: 내 집 자리와 주인 있는 집을 표시해요
  NET.pickHome = function (D) {
    if (!NET.online) return;
    var owned = {};
    for (var n in NET.plots || {}) owned[NET.plots[n]] = 1;
    for (var k = 0; k < D.length; k++) {
      D[k].owned = !!owned[k];
      delete D[k].fence; // 마당과 겹치지 않게 — 나중에 주인이 생기는 집도 있어서(2026-11-30) 서버 반에서는 모든 집의 작은 울타리를 뺌
    }
    var mk = (NET.role === "student" || NET.role === "teacher") && NET.myPlot != null && D[NET.myPlot] ? NET.myPlot : -1;
    if (mk >= 0) {
      for (var j = 0; j < D.length; j++) D[j].mine = false;
      D[mk].mine = true;
      delete D[mk].fence;
    }
  };
  // 친구들의 마당(집 번호별)
  NET.yardsByHouse = function () {
    return NET.yards || {};
  };
  // 집 이름표를 진짜 주인 이름으로 바꿔요
  NET.relabel = function () {
    var G = NET.G;
    if (!G || !G.SG || !G.SG.items || !G.SG.tex) return;
    var SG = G.SG,
      D = G.D,
      T = NET.role === "teacher" && NET.myPlot == null, // 집이 없는 선생님(옛 서버): '내 집' 자리를 그 집 주인 이름으로. 선생님 집이 있으면 학생처럼 「⭐ 나의 집」(2026-12-16)
      mine = -1;
    for (var k = 0; k < D.length; k++) {
      var o = ownerOf(k),
        lab;
      if (D[k].mine) mine = k;
      // 집 간판(2026-12-02 선생님: "대웅전처럼 크게 '박주하 집'"): 친구 집은 성까지 다 쓴 이름 + " 집", 내 집은 「⭐ 나의 집」(금빛 간판)
      var pq = o && NET.plqs ? NET.plqs[o] : null; // 그 학생이 고른 간판·글자색(없으면 나무 현판·기본 색)
      if (D[k].mine && !T) lab = ["⭐ 나의 집", true];
      else if (o) lab = [o + " 집", false];
      else lab = ["빈 집", false];
      lab.push(pq ? pq[0] | 0 : 0, pq ? (pq[1] == null ? -1 : pq[1] | 0) : -1);
      SG.items[k] = lab;
      if (window.PLM) PLM.house(k, pq ? pq[2] | 0 : 0); // 집 모양(2026-12-02, 0 = 기본 집, 1~7 트리포 집 — plaza_models.js)
      D[k].label = D[k].mine && !T ? "나의 집" : o ? shortName(o) + josa(shortName(o)) : "빈 집"; // 알림 글(「주하네 집이에요」)·ownerName에 쓰는 이름은 예전 그대로
    }
    var mo = mine >= 0 ? ownerOf(mine) : null;
    SG.items[D.length] = T ? ["🌷 " + (mo ? shortName(mo) + josa(shortName(mo)) + " 마당" : "빈 마당"), false] : ["🌷 나의 마당", true];
    try {
      SG.draw(SG.tex.userData.g);
      SG.tex.needsUpdate = true;
    } catch (e) {}
  };

  // ---------------------------------------------------------------- 친구 집 구경
  NET.knock = function (k) {
    if (!NET.online) return NET.fakeKnock(k);
    var G = NET.G,
      o = ownerOf(k);
    if (!o) {
      G.fns.Kt(G.Y, "빈 집이에요 🏠", 2);
      return;
    }
    if (NET.knocking && now() - NET.knocking.t < 4) return;
    if (G.S.mode !== "free" && G.S.mode !== "gather") {
      G.fns.Kt(G.Y, "지금은 활동 중이에요", 2);
      return;
    }
    NET.knocking = { k: k, owner: o, t: now() };
    NET.cloud.send({ t: "home?", name: o });
    G.fns.Kt(G.Y, "똑똑! 🚪", 1.2);
  };
  NET.onHome = function (m) {
    if (NET.tagHome(m)) return; // 감염 술래잡기로 이미 들어간 집의 방 모습(2026-12-24)
    var K = NET.knocking,
      G = NET.G;
    NET.knocking = null;
    if (NET.visiting) return; // 이미 다른 집에 들어가는 중(내 방 보관이 친구 방으로 바뀌지 않게, 검토)
    if (!K || !G || K.owner !== m.name) return;
    if (G.S.loc !== "village" || G.S.deco || (G.S.mode !== "free" && G.S.mode !== "gather")) return;
    var h = G.D[K.k];
    if (Math.hypot(G.Y.x - h.x, G.Y.z - (h.z + 2.05)) > 2.6) return; // 문 앞에서 멀어졌어요
    NET.myRoom = G.Wi.room.list.map(function (x) {
      return { id: x.id, c: x.c, r: x.r, rot: x.rot };
    });
    NET.visiting = { k: K.k, owner: K.owner };
    var room = m.home && Array.isArray(m.home.room) ? m.home.room : G.Wi.room.start;
    G.loadRoom(room, m.home && Array.isArray(m.home.room) ? m.home.rs : undefined); // 친구 방 크기가 다르면 내 방 크기에 맞춰 보여 줘요(plaza_home.js HOME.remap)
    if (window.HOME && HOME.showWall) HOME.showWall(m.home && m.home.wall); // 친구 벽지(구경하는 동안만, 저장 안 함)
    G.fns.fc();
    visitWatch();
  };
  function visitWatch() {
    var G = NET.G;
    // 들어가지 못했으면 원래대로 돌려 둬요. 낡은 패드는 문 여는 장면이 늦게 끝나서 넉넉히 기다려요(1.5초만 보면 친구 방 대신 내 방이 열렸음)
    var V = NET.visiting,
      t0 = now();
    var chk = setInterval(function () {
      if (NET.visiting !== V || G.S.loc === "room") return clearInterval(chk);
      if (now() - t0 > 8) {
        clearInterval(chk);
        NET.endVisit();
      }
    }, 300);
  }
  // ---------- 감염 술래잡기: 주인이 있는 집에 들어가 숨기(2026-12-24 선생님) ----------
  // 급히 뛰어 들어가므로 똑똑(서버 답 기다리기·4초 막기·문 앞 거리 보기) 없이 바로 문 장면을 켜고, 방 모습은 뒤따라 온 답으로 채워요.
  // 문 7m 안에 오면 미리 물어봐서(집마다 60초에 한 번) 거의 언제나 들어가기 전에 와 있음. NET.visiting·NET.myRoom 흐름은 구경할 때와 같음(내 방은 저장되지 않음)
  // 새 답이 오면 언제나 새것으로 바꿈. 들어간 뒤에도 한 번 더 물어봐서(tagFresh) 같은 집에 있는 사람은 모두 같은 방을 봄(예전에는 첫 답이 새로고침할 때까지 굳었음)
  var tagHomes = {}; // 집 번호 → {n 주인, t 물어본 때, h 받은 집(없으면 null), ok 답을 받은 적 있음, w 답 기다리는 중}
  function askHome(k, o, force) {
    var H = tagHomes[k];
    if (!H || H.n !== o) H = tagHomes[k] = { n: o, t: -99, h: null, ok: false, w: false };
    if (!force && now() - H.t < (H.ok && !H.w ? 60 : 3)) return H;
    if (NET.cloud.send({ t: "home?", name: o })) { H.t = now(); H.w = true; }
    return H;
  }
  function homeKey(h) { return h && Array.isArray(h.room) ? JSON.stringify([h.room, h.rs, h.wall]) : JSON.stringify([null, null, h && h.wall]); }
  function tagOwner(k) { return NET.online ? ownerOf(k) : NET.ownerName(k); }
  function showHome(G, h) {
    G.loadRoom(h && Array.isArray(h.room) ? h.room : G.Wi.room.start, h && Array.isArray(h.room) ? h.rs : undefined);
    if (window.HOME && HOME.showWall) HOME.showWall(h && h.wall);
    if (NET.visiting) NET.visiting.key = homeKey(h);
    roomFree();
  }
  // 방 안에 있는데 방 모습이 바뀜 → 새 가구 속이거나 가구에 둘러싸였으면 가까운 빈자리로(plaza_tag.js roomFree). 새 자리를 친구들에게 바로
  function roomFree() {
    if (NET.G.S.loc === "room" && window.PLZ_TAG && PLZ_TAG.roomFree && PLZ_TAG.roomFree()) { NET.lastSent = null; NET.sendT = 0; }
  }
  function tagPut(o, h) { // 주인 o의 방 모습을 새것으로
    var hit = false;
    for (var k in tagHomes) if (tagHomes[k].n === o) { hit = hit || tagHomes[k].w; tagHomes[k].h = h || null; tagHomes[k].ok = true; tagHomes[k].w = false; }
    return hit;
  }
  NET.tagHome = function (m) {
    var o = m.name, hit = tagPut(o, m.home), V = NET.visiting;
    if (V && V.tag && V.owner === o) { hit = true; if (V.key !== homeKey(m.home)) showHome(NET.G, m.home); } // 달라졌을 때만 다시 그림
    return hit && !(NET.knocking && NET.knocking.owner === o); // 보통 때 똑똑한 답이면 원래 흐름으로
  };
  // 집에 들어간 뒤(서버도 내가 그 집에 있는 줄 안 다음) 한 번 더 물어봄: 미리 받은 것이 옛것이어도 새 방으로. 그 뒤에 바뀌는 것은 서버가 homeup으로 알려 줌. 다시 연결되면 또 물어봄
  NET.tagFresh = function () {
    var V = NET.visiting;
    if (!V || !V.tag || V.fresh || !NET.online || NET.G.S.loc !== "room" || !NET.lastSent || NET.lastL !== NET.myLoc()) return;
    askHome(V.k, V.owner, true);
    if (tagHomes[V.k].w) V.fresh = true;
  };
  var nearT = 0;
  NET.tagNear = function () { // 0.4초마다(NET.tick): 문 가까이 오면 미리 물어봄
    if (!NET.online || now() < nearT || !window.PLZ_TAG || !PLZ_TAG.houses || !PLZ_TAG.houses()) return;
    nearT = now() + 0.4;
    var G = NET.G, Y = G.Y;
    if (G.S.loc !== "village") return;
    for (var k = 0; k < G.D.length; k++) {
      var h = G.D[k];
      if (h.mine && NET.myPlot != null || Math.hypot(Y.x - h.x, Y.z - h.z - 2.05) > 7) continue;
      var o = ownerOf(k);
      if (o) askHome(k, o);
    }
  };
  NET.tagSay = function (w, o) {
    var G = NET.G;
    G.fns.Kt(G.Y, w === "back" ? "잠시 뒤에 다시 들어갈 수 있어요" : "빈 집이에요 🏠", 2);
  };
  // 집 k의 문에 닿음(plaza_tag.js door). 들어가기 시작하면 true
  NET.tagEnter = function (k) {
    var G = NET.G, h = G && G.D[k];
    if (!h || G.S.loc !== "village" || G.S.deco || G.S.mode !== "free" || NET.visiting) return false;
    if (h.mine && !(NET.online && NET.role === "teacher" && NET.myPlot == null)) { G.fns.fc(); return true; }
    var o = tagOwner(k);
    if (!o) { if (now() > NET.tagEmptyT) { NET.tagEmptyT = now() + 2.5; NET.tagSay("empty"); } return false; }
    var H = NET.online ? askHome(k, o) : { ok: true, h: NET.fakeHome(o, k) };
    NET.knocking = null;
    NET.myRoom = G.Wi.room.list.map(function (x) { return { id: x.id, c: x.c, r: x.r, rot: x.rot }; });
    NET.visiting = { k: k, owner: o, tag: true };
    showHome(G, H.h);
    G.fns.fc();
    visitWatch();
    return true;
  };
  NET.tagEmptyT = 0;
  NET.visitBanner = function () {
    var V = NET.visiting;
    if (V) NET.G.fns.Ln("🏠 " + V.owner + josa(V.owner) + " 집", "구경하러 왔어요! 물건은 바꿀 수 없어요", "문으로 나가면 다시 마을이에요", 5);
  };
  NET.visitDoor = function () {
    var h = NET.G.D[NET.visiting ? NET.visiting.k : 0];
    return { x: h.x, z: h.z + 2.05 };
  };
  // 구경하는 동안 친구가 방을 바꿈(2026-11-30) → 지금 보고 있는 방을 새것으로. 서버는 그 집 안(l = h:집 번호)에 있는 사람에게만 보내요
  NET.onHomeUp = function (m) {
    var G = NET.G, V = NET.visiting;
    if (m.home) tagPut(m.name, m.home); // 나갔다가 다시 들어와도 새 방으로
    if (!G || !V || V.owner !== m.name || G.S.loc !== "room" || !m.home) return;
    showHome(G, m.home);
    NET.homeUpN = (NET.homeUpN || 0) + 1; // 점검용
  };
  // 집 k의 마당을 서버 기록대로 다시 그림(친구 집: 원본 '친구들의 마당' PLAZA_YARD · 선생님 화면의 '내 집' 자리: loadHome)
  NET.drawYard = function (k, gone) {
    var G = NET.G;
    if (!G || !G.D || !G.D[k]) return;
    var y = NET.yards && NET.yards[k];
    if (G.D[k].mine) {
      if (NET.role === "teacher" && NET.myPlot == null) G.loadHome({ yard: Array.isArray(y) ? y : null, room: [] });
      return; // 학생의 내 집은 내 기기 것 그대로
    }
    if (window.PLAZA_YARD) {
      try { PLAZA_YARD(k, gone ? false : Array.isArray(y) ? y : null); } catch (e) { console.warn("yard", e); }
    }
  };
  // 마당 다시 짓기 미루기(2026-12-01 점검: 가득 찬 마당 한 집 = 6~10ms, 낡은 패드는 4배. 학생이 놓을 때마다 모든 기기가 지었음)
  //  → 화면 가까운 집(내 캐릭터에서 YARD_NEAR m 안)이고 마을에 있으면 바로, 나머지는 줄에 넣고 한 장면에 하나씩(NET.tick).
  //    같은 집이 여러 번 오면 마지막 것만(그릴 때 NET.yards의 최신 마당을 읽음)
  var YARD_NEAR = 26;
  NET.yardQ = []; // [k, gone]
  NET.yardDrawn = 0; // 점검용: 실제로 지은 수
  function yardNear(k) {
    var G = NET.G, h = G && G.D && G.D[k];
    if (!h || !G.Y || G.S.loc !== "village") return false;
    return Math.hypot(h.x - G.Y.x, h.z - G.Y.z) < YARD_NEAR;
  }
  NET.queueYard = function (k, gone) {
    for (var i = NET.yardQ.length - 1; i >= 0; i--) if (NET.yardQ[i][0] === k) NET.yardQ.splice(i, 1);
    if (yardNear(k)) { NET.yardDrawn++; NET.drawYard(k, gone); return; }
    NET.yardQ.push([k, !!gone]);
  };
  NET.yardStep = function () {
    if (!NET.yardQ.length) return;
    // 가까운 집이 줄에 있으면 그것부터(내가 걸어서 다가간 집)
    var at = 0;
    for (var i = 0; i < NET.yardQ.length; i++) if (yardNear(NET.yardQ[i][0])) { at = i; break; }
    var q = NET.yardQ.splice(at, 1)[0];
    NET.yardDrawn++;
    NET.drawYard(q[0], q[1]);
  };
  NET.endVisit = function () {
    if (!NET.visiting) return;
    NET.visiting = null;
    NET.G.loadRoom(NET.myRoom || []);
    NET.myRoom = null;
    if (window.HOME && HOME.restoreWall) HOME.restoreWall();
  };

  // ---------------------------------------------------------------- 서버가 없을 때(시험판): 가짜 친구 집 구경
  // 집 이름표의 친구(하늘이네·바다네 …) 집 문 앞에서 똑똑 → 그 친구가 꾸민 방을 구경해요.
  // 방은 친구 이름과 집 번호로 정해서(같은 친구 집은 늘 같은 방), 진짜 서버 때와 같은 화면 흐름(NET.onHome → visiting)을 써요.
  function seeded(str) {
    var h = hash(str) || 1;
    return function () {
      h ^= h << 13;
      h ^= h >>> 17;
      h ^= h << 5;
      return ((h >>> 0) % 100000) / 100000;
    };
  }
  NET.ownerName = function (k) {
    var h = NET.G && NET.G.D[k];
    if (!h) return null;
    if (h.owner) return h.owner; // plaza_inject.py가 원래 이름(하늘·별이…)을 적어 둬요
    return String(h.label || "").replace(/(이네|네)$/, "") || null;
  };
  // 방 꾸미기 주제: 침대·벽지·소품을 어울리게 골라요
  var THEMES = [
    { bed: "bed_princess", wall: "wp_pink", want: ["teddy", "starlamp", "plant", "gift", "clock_round", "lamp"] },
    { bed: "bed_rocket", wall: "wp_star", want: ["clock_star", "starlamp", "tv", "shelf", "dino", "lamp"] },
    { bed: "bed_car", wall: "wp_sky", want: ["dino", "tv", "shelf", "clock_alarm", "plant", "gift"] },
    { bed: "bed_cloud", wall: "wp_sky", want: ["plant", "plant", "aquarium", "lamp", "clock_round", "teddy"] },
    { bed: "bed_bunk", wall: "wp_lemon", want: ["piano", "clock_cuckoo", "shelf", "shelf", "plant", "teddy"] },
    { bed: "bed", wall: "wp_mint", want: ["aquarium", "plant", "plant", "shelf", "clock_grand", "lamp"] },
    { bed: "bed_bunk", wall: "wp_rainbow", want: ["gift", "dino", "teddy", "tv", "starlamp", "clock_cuckoo"] },
    { bed: "bed", wall: "wp_default", want: ["shelf", "tv", "lamp", "plant", "clock_round", "piano"] },
  ];
  NET.fakeHome = function (name, k) {
    var G = NET.G,
      s = G.Wi.room,
      cols = s.cols,
      rows = s.rows,
      defs = s.defs,
      rnd = seeded("home:" + name + ":" + k);
    var pick = function (a) {
      return a[Math.floor(rnd() * a.length)];
    };
    var th = THEMES[Math.floor(rnd() * THEMES.length)];
    var used = {},
      list = [];
    var mid = cols / 2;
    // 문(앞줄 가운데 두 칸)에서 방 가운데까지 길은 비워 둬요
    for (var r = rows - 3; r < rows; r++) {
      used[mid - 1 + "," + r] = 1;
      used[mid + "," + r] = 1;
    }
    (s.reserved ? Array.from(s.reserved) : []).forEach(function (key) {
      used[key] = 1;
    });
    var size = function (id, rot) {
      var d = defs[id];
      return rot % 2 ? [d.d || 1, d.w || 1] : [d.w || 1, d.d || 1];
    };
    var put = function (id, c, r, rot) {
      if (!defs[id]) return false;
      var same = list.filter(function (it) {
        return it.id === id;
      }).length;
      if (same >= (id === "plant" || id === "shelf" ? 2 : 1) && id !== th.bed) return false; // 같은 물건은 한두 개만

      var sz = size(id, rot);
      if (c < 0 || r < 0 || c + sz[0] > cols || r + sz[1] > rows) return false;
      for (var x = c; x < c + sz[0]; x++) for (var y = r; y < r + sz[1]; y++) if (used[x + "," + y]) return false;
      for (x = c; x < c + sz[0]; x++) for (y = r; y < r + sz[1]; y++) used[x + "," + y] = 1;
      list.push({ id: id, c: c, r: r, rot: rot });
      return true;
    };
    var tryAt = function (id, spots, rot) {
      for (var i = 0; i < spots.length; i++) if (put(id, spots[i][0], spots[i][1], rot || 0)) return true;
      return false;
    };
    var shuffled = function (a) {
      for (var i = a.length - 1; i > 0; i--) {
        var j = Math.floor(rnd() * (i + 1)),
          t = a[i];
        a[i] = a[j];
        a[j] = t;
      }
      return a;
    };
    var left = rnd() < 0.5;
    // 1) 침대: 뒷벽 구석
    put(th.bed, left ? 0 : cols - 1, 0, 0);
    // 2) 러그와 소파(또는 식탁) — 방 가운데쯤
    var rc = Math.max(1, Math.min(cols - 3, Math.floor(mid - 1 + (rnd() - 0.5) * 3)));
    put("rug", rc, 1, 0);
    if (rnd() < 0.6) {
      put("sofa", rc, 3, 2) || put("sofa", rc + 1, 3, 2);
    }
    var tc = left ? cols - 3 : 1;
    if (rnd() < 0.7 && put("table", tc, 3, 0)) put("chair", tc, 4, 2) || put("chair", tc + 1, 3, 3);
    // 3) 주제 소품: 시계는 벽에, 나머지는 뒷벽·옆벽을 따라
    var back = [],
      sides = [];
    for (var c = 0; c < cols; c++) back.push([c, 0]);
    for (r = 1; r < rows - 1; r++) {
      sides.push([0, r]);
      sides.push([cols - 1, r]);
    }
    var wants = th.want.slice();
    if (rnd() < 0.5) wants.push(pick(["plant", "teddy", "gift", "lamp", "dino"]));
    wants.forEach(function (id) {
      var d = defs[id];
      if (!d) return;
      if (d.wall) {
        // 벽시계: 왼쪽·오른쪽 벽(옆벽 줄) 중 하나
        var wr = 1 + Math.floor(rnd() * (rows - 2));
        list.push(rnd() < 0.5 ? { id: id, c: 0, r: wr, rot: 3 } : { id: id, c: cols - 1, r: wr, rot: 1 });
        return;
      }
      if (!tryAt(id, shuffled(back.slice()), 0)) tryAt(id, shuffled(sides.slice()), 0);
    });
    // 4) 조금 더 채우기(친구마다 개수가 달라요)
    var extra = 1 + Math.floor(rnd() * 3);
    for (var e = 0; e < extra; e++) tryAt(pick(["plant", "teddy", "lamp", "gift", "shelf"]), shuffled(sides.slice()), 0);
    return { room: window.HOMEFIT ? HOMEFIT.pack(list) : list, rs: G.Wi && window.HOME && HOME.roomSize ? HOME.roomSize().k : undefined, wall: th.wall };
  };
  NET.fakeKnock = function (k) {
    var G = NET.G;
    if (!G) return;
    var name = NET.ownerName(k);
    var h = G.D[k];
    if (!name || !h || h.mine || NET.visiting) return;
    if (NET.knocking && now() - NET.knocking.t < 3) return;
    if (G.S.mode !== "free" && G.S.mode !== "gather") {
      G.fns.Kt(G.Y, "지금은 활동 중이에요", 2);
      return;
    }
    NET.knocking = { k: k, owner: name, t: now() };
    G.fns.Kt(G.Y, "똑똑! 🚪", 1.2);
    setTimeout(function () {
      NET.onHome({ t: "home", name: name, home: NET.fakeHome(name, k) });
    }, 700);
  };

  // ---------------------------------------------------------------- 칠판
  NET.boardText = NET.boardText || "";
  function wrapText(a, text, maxW) {
    var out = [];
    String(text).split(/\n/).forEach(function (para) {
      var parts = para.split(/(\s+)/),
        line = "";
      parts.forEach(function (w) {
        if (!w) return;
        if (a.measureText(line + w).width <= maxW) {
          line += w;
          return;
        }
        if (line.trim()) out.push(line.trim());
        line = "";
        w = w.trim();
        if (!w) return;
        var cur = "";
        for (var ch of w) {
          if (cur && a.measureText(cur + ch).width > maxW) {
            out.push(cur);
            cur = ch;
          } else cur += ch;
        }
        line = cur;
      });
      if (line.trim() || !out.length) out.push(line.trim());
    });
    return out;
  }
  NET.drawBoard = function (a, l, u, font, rr) {
    a.fillStyle = "#26415e";
    a.fillRect(0, 0, l, u);
    a.fillStyle = "#2f5274";
    rr(a, 12, 12, l - 24, u - 24, 22);
    a.fill();
    a.textAlign = "center";
    a.textBaseline = "middle";
    var txt = String(NET.boardText || "").trim();
    if (!txt) {
      a.fillStyle = "#ffd43b";
      a.font = "900 46px " + font;
      a.fillText("🏡 우리 반 광장", l / 2, 92);
      a.fillStyle = "#cfe3f5";
      a.font = "700 24px " + font;
      a.fillText(NET.online ? (NET.role === "teacher" ? "패널의 📝 칠판에 쓰기로 글을 써요" : "선생님 말씀이 여기에 나와요") : "선생님 말씀이 여기에 나와요", l / 2, 160);
      return;
    }
    var sizes = [52, 44, 38, 33, 28, 24],
      lines = [],
      sz = 24;
    for (var i = 0; i < sizes.length; i++) {
      sz = sizes[i];
      a.font = "800 " + sz + "px " + font;
      lines = wrapText(a, txt, l - 60);
      if (lines.length * sz * 1.22 <= u - 44) break;
    }
    var lh = sz * 1.22,
      y0 = u / 2 - ((lines.length - 1) * lh) / 2;
    a.fillStyle = "#ffffff";
    lines.forEach(function (ln, j) {
      a.fillText(ln, l / 2, y0 + j * lh);
    });
  };
  NET.setBoard = function (text, fresh) {
    NET.boardText = text || "";
    var G = NET.G;
    if (G && G.fns && G.fns.ms && !G.Ye.on && G.S.mode !== "quizEnd") G.fns.ms({ mode: "idle" });
    var b = $("boardBtn");
    if (b) {
      b.hidden = !NET.boardText;
      if (fresh && NET.boardText && NET.role !== "teacher") b.classList.add("new");
    }
    var bt = $("bvText");
    if (bt) bt.textContent = NET.boardText;
    var ta = $("npBoard");
    if (ta && document.activeElement !== ta) ta.value = NET.boardText;
    if (fresh && NET.boardText && G && NET.role === "student") G.fns.Ln("📋 칠판에 새 글", NET.boardText.replace(/\s+/g, " ").slice(0, 60), "오른쪽 위 📋 칠판을 누르면 크게 볼 수 있어요", 8);
  };

  // ---------------------------------------------------------------- 10초 뒤 모두 광장으로
  // 2026-11-30 선생님: 「광장으로 모이기」를 누르면 걸어오는 게 아니라 순간이동으로 바로 모이게(집 안에 있는 학생도 나와서).
  // 광장에 있는 학생은 바로(수 세기 없음), 포털 게임 안의 학생은 back.js가 짧게(4초) "선생님이 불러요!"를 보여 준 뒤 광장으로 돌아와 순간이동(gather=1).
  // 옛 서버도 recall {sec}을 알아서 그대로 돼요(옛 광장은 4초를 센 뒤 모임)
  // 4초 안에 한 번 더 누르면 게임 속 친구 부르기만 취소(광장 학생은 이미 모였음)
  NET.recall = function () {
    if (NET.role !== "teacher" || NET.tagBusy()) return;
    if (NET.recallAt && Date.now() - NET.recallAt < 4000) {
      NET.recallAt = 0;
      NET.cloud.send({ t: "recall", sec: 0 });
    } else {
      NET.recallAt = Date.now();
      NET.cloud.send({ t: "recall", sec: 4 });
      setTimeout(NET.updateGatherBtn, 4100);
    }
    NET.updateGatherBtn();
  };
  // 선생님 특별 능력 「✨ 황금 사과 비」(2026-12-17 선생님: "한 번에 나무에서 모두 황금 사과가 우수수"): 선생님이 누르면 서버가 모두에게 grain → 기기마다 자기 나무에서 떨어짐
  NET.goldRain = function (send) {
    if (send) { if (NET.role === "teacher" && NET.cloud) NET.cloud.send({ t: "grain" }); return; } // 서버가 선생님 기기에도 다시 보내 줘요
    var G = NET.G;
    if (!G || !window.HOME || !HOME.goldRain) return;
    HOME.goldRain(3);
    if (G.S && G.S.loc === "village") try { G.fns.Ln("✨ 황금 사과 비", NET.role === "teacher" ? "사과나무마다 황금 사과가 떨어졌어요!" : "선생님이 황금 사과 비를 내려 주셨어요!", "10초 안에 주워요!", 6); } catch (e) {}
  };
  // 「🏠 광장으로 모두 돌아오기」(2026-12-17 선생님: "누르면 5초 후에 광장으로 돌아갑니다 하고 모두 광장으로"): 광장에 있는 학생도 5초를 센 뒤 모여요(cd)
  NET.homeAll = function () {
    if (NET.tagBusy()) return;
    if (NET.online) {
      if (NET.role !== "teacher" || !NET.cloud) return;
      NET.recallAt = 0;
      NET.cloud.send({ t: "recall", sec: 5, cd: 1 }); // 서버가 선생님 기기에도 보내 줘요(옛 서버는 cd를 모름 → 광장 학생은 바로 모임)
      return;
    }
    NET.startRecall(5, false, true); // 서버 없는 시험판: 이 화면에서만
  };
  // why "tag" = 감염 술래잡기 모이기(2026-12-23): 글이 다르고, 다 세면 줄 서는 자리로 순간이동만(「선생님을 봐요」 안내·모이기 모드 없음).
  // watch = 시험판에서 선생님이 참가하지 않음(세기만 보여 주고 나는 그대로). ref = 돌려받은 것 "coin" | "ticket"
  NET.startRecall = function (sec, late, cd, why, watch, ref) {
    var tag = why === "tag";
    if (!tag && window.TAG && TAG.on()) return; // 술래잡기에 참가하는 동안에는 다른 모이기를 안 함(한곳에 모이면 모두 감염됨)
    if (!$("recallBox")) {
      var rb0 = document.createElement("div");
      rb0.id = "recallBox";
      rb0.hidden = true;
      rb0.style.cssText = "position:fixed;left:50%;top:max(26%,264px);transform:translate(-50%,-50%);z-index:58;text-align:center;pointer-events:none";
      rb0.innerHTML = '<div class="rcT" style="display:inline-block;background:rgba(255,255,255,.95);border-radius:999px;padding:8px 20px;font-size:20px;font-weight:900;color:#d6336c;box-shadow:0 6px 18px rgba(30,60,100,.25)"></div><div id="rcNum" style="font-size:96px;font-weight:900;color:#fff;text-shadow:0 4px 0 #d6336c,0 8px 26px rgba(120,20,60,.45)">5</div>';
      document.body.appendChild(rb0);
    }
    var rcT = $("recallBox").querySelector(".rcT");
    if (rcT) rcT.textContent = tag ? "감염 술래잡기를 해요! 광장으로 모여요" : cd ? "🏠 " + sec + "초 후에 광장으로 돌아갑니다" : "📣 모두 광장으로 모여요!";
    NET.tagCount = 0;
    if (tag) NET.tagRef = ref ? { v: ref, at: Date.now() } : null; // 돌려받은 것은 tag.js 모이기 카드에
    if (sec > 0 && NET.G && !cd) { // 광장에 있으면 수를 세지 않고 바로 모여요
      clearInterval(NET.recallT);
      NET.recallT = null;
      NET.recallLeft = 0;
      var rb = $("recallBox");
      if (rb) rb.hidden = true;
      NET.gatherNow(false, !!late);
      return;
    }
    clearInterval(NET.recallT);
    NET.recallT = null;
    var el = $("recallBox");
    NET.recallLeft = 0;
    if (!el) return;
    if (!sec) {
      el.hidden = true;
      NET.updateGatherBtn();
      return;
    }
    var end = Date.now() + sec * 1000,
      last = -1;
    el.hidden = !!(tag && window.TAG); // 술래잡기 모이기는 tag.js 카드가 같은 자리에서 세어 줌(NET.tagCount)
    var tick = function () {
      var left = Math.ceil((end - Date.now()) / 1000);
      NET.tagCount = tag ? Math.max(0, left) : 0;
      if (left <= 0) {
        clearInterval(NET.recallT);
        NET.recallT = null;
        el.hidden = true;
        NET.updateGatherBtn();
        if (tag) { if (!watch) NET.tagGather(); }
        else if (NET.online) NET.gatherNow(false);
        else if (NET.G) NET.G.fns.ua(); // 서버 없는 시험판: 가짜 친구들을 모으고 나는 무대 앞으로(PLZ_GATHER_ME)
        return;
      }
      if (left !== last) {
        last = left;
        if (cd && !tag && rcT) rcT.textContent = "🏠 " + left + "초 후에 광장으로 돌아갑니다";
        $("rcNum").textContent = left;
        $("rcNum").classList.remove("pop");
        void $("rcNum").offsetWidth;
        $("rcNum").classList.add("pop");
        try {
          if (left <= 3) NET.G.ht.ding();
          else NET.G.ht.click();
        } catch (e) {}
      }
    };
    tick();
    NET.recallT = setInterval(tick, 200);
    NET.updateGatherBtn();
  };
  NET.updateGatherBtn = function () {
    var b = $("pGather");
    if (b && NET.online) b.innerHTML = NET.recallAt && Date.now() - NET.recallAt < 4000 ? "⏹ 게임 속 친구 부르기 취소<small>광장 친구는 이미 모였어요</small>" : "📣 광장으로 모이기<small>바로 순간이동 · 게임 속 친구도</small>";
  };
  // 모이는 자리(2026-11-30): 예전엔 무작위 원 안이라 20명이 모이면 서로 겹쳐서 캐릭터가 묻혔어요 → 이름 순서로 줄을 서요(한 줄에 7명, 무대 쪽을 봄)
  // 기기마다 같은 학생 목록이면 같은 자리(서버가 이름 순서를 따로 정하지 않아도 됨). 막힌 곳(나무·의자)이면 조금 옆·뒤로
  var GATHER = { z0: 1.6, dx: 1.35, dz: 1.6, row: 7, tx: 0, tz: -1.2 }; // 뒷줄(카메라 쪽)은 반 칸 비켜 서서 앞줄 친구를 가리지 않게
  function gatherAdjust(G, x, z) {
    if (G && G.blk) {
      var tries = [[0, 0], [0.45, 0], [-0.45, 0], [0, 0.5], [0.6, 0.5], [-0.6, 0.5], [0, -0.5], [0.9, 0], [-0.9, 0]];
      for (var k = 0; k < tries.length; k++) if (!G.blk(x + tries[k][0], z + tries[k][1], 0.35)) return [x + tries[k][0], z + tries[k][1]];
    }
    return [x, z];
  }
  // late: 이미 친구들이 줄을 선 뒤에 온 학생(게임에서 늦게 돌아옴 gather=1 · 모이는 중에 다시 들어옴)
  //  → 그 기기가 아는 이름 목록이 늘어나 계산한 자리가 이미 선 친구와 겹칠 수 있었음(2026-12-01 점검).
  //    그래서 줄 자리를 앞줄·가운데부터 훑어 '친구가 이미 서 있는 자리'는 건너뛰고 빈자리에 서요.
  //    늦게 온 학생이 여럿이면 아직 줄에 안 선 학생들의 이름 순서로 빈자리를 나눠 가져서 서로도 안 겹쳐요
  var GATHER_NEAR = 0.8;
  NET.gatherSpot = function (late) {
    var names = [NET.name];
    for (var id in NET.peers) if (NET.peers[id].role === "student" && NET.peers[id].name !== NET.name) names.push(NET.peers[id].name);
    names.sort(function (a, b) { return a < b ? -1 : a > b ? 1 : 0; });
    var i = Math.max(0, names.indexOf(NET.name)), n = names.length, R = GATHER.row;
    var row = Math.floor(i / R), col = i % R, cnt = Math.min(R, n - row * R);
    var x = (col - (cnt - 1) / 2) * GATHER.dx + (row % 2 ? GATHER.dx / 2 : 0), z = GATHER.z0 + row * GATHER.dz;
    var G = NET.G;
    var a = gatherAdjust(G, x, z);
    var out = { x: a[0], z: a[1], i: i, n: n };
    if (!late) return out;
    // 친구들이 지금 서 있는 곳(받은 위치)
    var stand = [];
    for (var pid in NET.peers) {
      var P = NET.peers[pid];
      if (P.role !== "student" || !P.hasPos || P.name === NET.name) continue;
      if (P.l && P.l !== "v" && String(P.l).charAt(0) !== "v") continue; // 집 안·월드 안 친구는 줄에 없음
      stand.push({ n: P.name, x: P.tx, z: P.tz });
    }
    var taken = function (px, pz) {
      for (var k = 0; k < stand.length; k++) if (Math.hypot(stand[k].x - px, stand[k].z - pz) < GATHER_NEAR) return true;
      return false;
    };
    if (!taken(out.x, out.z)) return out;
    // 줄 자리 후보: 앞줄부터, 줄마다 가운데에서 바깥으로(뒷줄은 반 칸 비킴). 줄 끝을 맞춘 자리와 꽉 찬 줄 자리를 같이 봐요
    var cand = [], rows = Math.max(2, Math.ceil((n + stand.length) / R) + 2);
    for (var r = 0; r < rows; r++) {
      var zz = GATHER.z0 + r * GATHER.dz, off = r % 2 ? GATHER.dx / 2 : 0, xs = [];
      for (var c = 0; c < R; c++) xs.push((c - (R - 1) / 2) * GATHER.dx + off);
      xs.sort(function (p, q) { return Math.abs(p) - Math.abs(q); });
      for (var c2 = 0; c2 < xs.length; c2++) {
        var aa = gatherAdjust(G, xs[c2], zz);
        cand.push(aa);
      }
    }
    var free = cand.filter(function (q) { return !taken(q[0], q[1]); });
    // 아직 줄에 안 선 학생(나 포함)의 이름 순서 = 빈자리 차례
    var placed = {};
    for (var s2 = 0; s2 < stand.length; s2++)
      for (var c3 = 0; c3 < cand.length; c3++) if (Math.hypot(stand[s2].x - cand[c3][0], stand[s2].z - cand[c3][1]) < GATHER_NEAR) { placed[stand[s2].n] = 1; break; }
    var wait = names.filter(function (nm) { return nm === NET.name || !placed[nm]; });
    var j = Math.max(0, wait.indexOf(NET.name));
    var pick = free[Math.min(j, free.length - 1)];
    if (pick) { out.x = pick[0]; out.z = pick[1]; out.late = 1; }
    return out;
  };
  // 모이거나 돌아올 때 옆에 열어 둔 창(간판·옷장·선생님 줄 창)을 닫음(2026-12-22: 간판 창을 연 채 모이면 창이 광장을 가린 채 남았음). 쓰던 편지·풀던 문제는 그대로 둠(감염 술래잡기는 tag.js closeAll이 편지 창도 닫지만 쓰던 글은 남김)
  NET.closeSide = function () {
    try { var sg = window.PLAZA_SIGN && PLAZA_SIGN.state(); if (sg && sg.open && !sg.busy) PLAZA_SIGN.close(); } catch (e) {}
    try { var wd = $("wardrobe"), x = wd && !wd.hidden && wd.querySelector(".wd-x"); if (x) x.click(); } catch (e) {}
    try { window.dispatchEvent(new CustomEvent("plz-tmenu", { detail: "gather" })); } catch (e) {}
  };
  // 감염 술래잡기 모이기(2026-12-23): 참가하는 사람만 줄 서는 자리로 순간이동. 집·꾸미기·월드 안이면 저장하고 나온 뒤(uc)
  NET.tagGather = function (late) {
    var G = NET.G;
    if (!G || (window.TAG && !TAG.on())) return; // 세는 사이에 그만했으면 그대로
    NET.closeSide();
    G.fns.uc(function () {
      if (G.S.mode !== "free") try { if (G.Ye && (G.Ye.on || G.S.mode === "quizEnd")) G.fns.Ff(); G.fns.lo(); } catch (e) {} // 모이기·OX 퀴즈가 남아 있으면 끝냄
      if (NET.role === "teacher" || !NET.online) G.tp(GATHER.tx, GATHER.tz, 0);
      else { var sp = NET.gatherSpot(!!late); NET.lastGather = sp; G.tp(sp.x, sp.z, Math.PI); }
      NET.lastSent = null;
      NET.sendT = 0;
    });
  };
  // 술래잡기 중에는 선생님 판의 모이기·돌아오기·OX 퀴즈를 막음(한곳에 모이면 모두 감염되므로 먼저 「그만하기」)
  NET.tagBusy = function () {
    if (!window.TAG || !TAG.live()) return false;
    try { NET.G.fns.Kt(NET.G.Y, "감염 술래잡기를 먼저 그만해 주세요", 3); } catch (e) {}
    return true;
  };
  NET.gatherNow = function (quiet, late) {
    var G = NET.G;
    if (!G) return;
    NET.closeSide();
    if (NET.role === "teacher") {
      NET.allow.ua = 0;
      G.fns.uc(function () {
        G.fns.ua();
        G.tp(GATHER.tx, GATHER.tz, 0); // 학생들 앞(무대 쪽)에 서서 학생들을 봐요. 모이기 동안에도 숨지 않음(teacherWatching)
        NET.lastSent = null;
      });
      return;
    }
    G.fns.uc(function () {
      var sp = NET.gatherSpot(late);
      NET.lastGather = sp; // 점검용
      G.tp(sp.x, sp.z, Math.PI);
      NET.lastSent = null; // 새 자리를 바로 친구들에게
      NET.sendT = 0;
      if (!quiet) G.fns.Ln("📣 선생님", "모두 광장에 모였어요!", "선생님을 봐요", 5);
    });
  };

  // 「📣 광장으로 모여라!」(원래 ua) 때 '나'도 광장으로(2026-12-17 선생님: "시험판에서 광장으로 모여라를 누르니 내가 안 보여").
  // 모이기 동안 카메라는 '나'와 광장 가운데의 중간을 봐서, 멀리 있던 선생님(시험판·진짜 서버 모두)은 화면 밖으로 빠졌어요.
  // 선생님 = 학생들 앞(무대 쪽, gatherNow와 같은 자리) · 서버 없는 시험판 학생 = 멀리 있을 때만 앞줄로. 서버 반 학생은 gatherNow가 자리를 줘요
  window.PLZ_GATHER_ME = function () {
    var G = NET.G;
    if (!G || !G.Y || !G.tp) return;
    var Y = G.Y, T = false;
    try { T = window.PLAZA_GAMES && PLAZA_GAMES.isTeacher ? PLAZA_GAMES.isTeacher() : NET.role === "teacher"; } catch (e) {}
    if (T) { if (Math.hypot(Y.x - GATHER.tx, Y.z - GATHER.tz) > 1.2) { G.tp(GATHER.tx, GATHER.tz, 0); NET.lastSent = null; } return; }
    if (!NET.online && Math.hypot(Y.x, Y.z - 6) > 9) G.tp(0, 7.5, Math.PI);
  };

  // ---------------------------------------------------------------- 반 별(게임을 깬 횟수)과 광장 변화
  // 별 40개까지는 단계마다 새것이 생겨요(꽃 → 풍선 → 노을 → 별밤 불꽃 → 무지개).
  // 그 뒤로는 별 8개마다 하루가 흘러가요(아침 → 노을 → 별밤 → 아침 …). 그래서 광장이 계속 바뀌어요.
  var STAGES = [0, 3, 8, 15, 25, 40];
  var STAGE_NAME = ["", "🌸 꽃이 활짝 피었어요", "🎈 축제 풍선이 떴어요", "🌇 노을빛 광장이 되었어요", "🌙 별밤 불꽃놀이가 시작돼요", "🌈 무지개가 떴어요"];
  var CYCLE = 8,
    CYCLE_MOOD = ["day", "sunset", "night"],
    CYCLE_NAME = ["☀️ 새 아침! 무지개가 다시 떴어요", "🌇 다시 노을이 져요", "🌙 별밤 불꽃놀이 시간이에요"];
  // 반 별 알림에 쓰는 게임 이름(게임이 minigame-clear에 보내는 game 값 → 광장 games.js의 이름, 2026-12-01: 예전엔 3개뿐이라 「미니게임」으로 나왔음)
  var GAME_NAME = {
    jangteo: "오늘은 내가 요리사!", jangteo3d: "오늘은 내가 요리사!", heart: "하트 특공대", sarang: "사랑둥이 대모험",
    castle: "꿈빛 성 탐정단", island: "하트섬 원정대", starlight: "하트별 구조대", cards: "하트 카드 대결",
    jelly: "젤리와 팡", giant: "거인과 꼬마", magnet: "자석 친구", pyramid: "피라미드 대탈출", pyramid_run: "피라미드 대탈출",
  };
  NET.stageOf = function (n) {
    var st = 0;
    for (var i = 0; i < STAGES.length; i++) if (n >= STAGES[i]) st = i;
    return st;
  };
  // 별 n개일 때 광장 모습: 단계(st), 분위기(mood), 이름(name), 다음 변화까지 별(next), 바뀜 확인용 열쇠(key)
  NET.progView = function (n) {
    n = Math.max(0, n | 0);
    var st = NET.stageOf(n),
      last = STAGES[STAGES.length - 1];
    if (n < last) return { st: st, mood: st === 3 ? "sunset" : st === 4 ? "night" : "day", name: STAGE_NAME[st], next: STAGES[st + 1], key: "s" + st };
    var c = Math.floor((n - last) / CYCLE),
      ph = c % 3;
    return { st: st, mood: CYCLE_MOOD[ph], name: c === 0 ? STAGE_NAME[st] : CYCLE_NAME[ph], next: last + (c + 1) * CYCLE, key: "c" + c };
  };
  NET.applyProg = function (ev) {
    var G = NET.G;
    if (!G || !G.TX) return;
    var P = NET.prog || { stars: 0, mood: "auto" },
      V = NET.progView(P.stars);
    G.TX.setStage(V.st);
    G.TX.setMood(P.mood && P.mood !== "auto" ? P.mood : V.mood);
    var chip = $("starChip");
    if (chip) {
      chip.hidden = false;
      chip.innerHTML = "⭐ " + P.stars + "<small>/" + V.next + "</small>";
    }
    if (ev) {
      G.TX.celebrate();
      var up = NET.progView(P.stars - 1).key !== V.key,
        gn = (Object.prototype.hasOwnProperty.call(GAME_NAME, ev.game) && GAME_NAME[ev.game]) || "미니게임",
        who = (ev.team | 0) > 1 ? ev.name + " 팀이 " : ev.name + " 친구가 ";
      G.fns.Ln(up ? V.name : "⭐ 반 별 +1", who + (gn === "미니게임" ? gn : "「" + gn + "」") + objJosa(gn) + " 깼어요!", "반 별 " + V.next + "개가 되면 광장이 또 바뀌어요", 6);
    }
    NET.updateProgPanel();
  };
  NET.updateProgPanel = function () {
    var el = $("npStars");
    if (!el) return;
    var P = NET.prog || { stars: 0, mood: "auto" },
      V = NET.progView(P.stars);
    el.innerHTML = "⭐ <b>" + P.stars + "</b>개 · " + (V.name || "아직 그대로예요") + "<br><small>다음 변화: 별 " + V.next + "개</small>";
    document.querySelectorAll("#netExtra [data-mood]").forEach(function (b) {
      b.classList.toggle("sel", b.getAttribute("data-mood") === (P.mood || "auto"));
    });
  };

  // ---------------------------------------------------------------- 화면 조각들
  NET.buildExtras = function () {
    if (!document.getElementById("netExtraCss")) {
      var css = document.createElement("style");
      css.id = "netExtraCss";
      css.textContent =
        "#starChip,#boardBtn{font-weight:900}#starChip small{font-size:11px;opacity:.7;margin-left:2px}" +
        "#boardBtn.new{animation:nbPulse 1s ease-in-out infinite;background:#ffd43b!important}@keyframes nbPulse{50%{transform:scale(1.08)}}" +
        "#boardView{position:fixed;inset:0;z-index:60;display:flex;align-items:center;justify-content:center;background:rgba(20,35,60,.55)}" +
        "#boardView .bv{width:min(640px,92vw);background:#26415e;border:8px solid #b07a43;border-radius:22px;padding:22px 22px 18px;box-shadow:0 14px 40px rgba(0,0,0,.35);text-align:center}" +
        "#boardView .bvT{color:#ffd43b;font-size:18px;font-weight:900;margin-bottom:10px}#bvText{color:#fff;font-size:clamp(22px,4.6vw,38px);font-weight:800;line-height:1.45;white-space:pre-wrap;word-break:keep-all;overflow-wrap:anywhere}" +
        "#boardView button{margin-top:16px;border:0;border-radius:999px;padding:10px 26px;font-size:17px;font-weight:900;background:#ffd43b;color:#5c3d00}" +
        "#recallBox{position:fixed;left:50%;top:26%;transform:translate(-50%,-50%);z-index:58;text-align:center;pointer-events:none}" +
        "#recallBox .rcT{display:inline-block;background:rgba(255,255,255,.95);border-radius:999px;padding:8px 20px;font-size:20px;font-weight:900;color:#d6336c;box-shadow:0 6px 18px rgba(30,60,100,.25)}" +
        "#rcNum{font-size:120px;font-weight:900;color:#fff;text-shadow:0 5px 0 #d6336c,0 10px 30px rgba(120,20,60,.4);line-height:1.1}#rcNum.pop{animation:rcPop .4s ease-out}@keyframes rcPop{0%{transform:scale(1.5)}100%{transform:scale(1)}}" +
        "#netExtra textarea{width:100%;box-sizing:border-box;min-height:64px;border:2px solid #d0dbe8;border-radius:12px;padding:8px 10px;font:700 15px/1.4 sans-serif;font-family:inherit;resize:vertical;-webkit-user-select:text;user-select:text}" +
        "#netExtra .pb.sel{outline:3px solid #2f8cff}#npStars{font-size:14px;font-weight:800;margin:2px 2px 8px;color:#3d4d61}#npStars small{color:#7a8a9c}" +
        "body.moodNight #vig{opacity:1}";
      document.head.appendChild(css);
    }
    // 오른쪽 위: 반 별과 칠판 단추
    var topR = $("topR");
    if (topR && !$("starChip")) {
      var sc = document.createElement("button");
      sc.id = "starChip";
      sc.className = "card";
      sc.hidden = true;
      sc.title = "우리 반이 미니게임을 깰 때마다 별이 하나씩 모여요";
      sc.onclick = function () {
        var P = NET.prog || { stars: 0 },
          V = NET.progView(P.stars);
        NET.G.fns.Ln("⭐ 반 별 " + P.stars + "개", V.name || "미니게임을 깨면 별이 모여요", "별 " + V.next + "개가 되면 광장이 바뀌어요", 5);
      };
      topR.insertBefore(sc, topR.firstChild);
      var bb = document.createElement("button");
      bb.id = "boardBtn";
      bb.className = "card";
      bb.hidden = true;
      bb.textContent = "📋 칠판";
      bb.onclick = function () {
        bb.classList.remove("new");
        $("boardView").hidden = false;
      };
      topR.insertBefore(bb, sc.nextSibling);
    }
    if (!$("boardView")) {
      var bv = document.createElement("div");
      bv.id = "boardView";
      bv.hidden = true;
      bv.innerHTML = '<div class="bv"><div class="bvT">📋 선생님 칠판</div><div id="bvText"></div><button type="button">닫기</button></div>';
      bv.onclick = function (e) {
        if (e.target === bv || e.target.tagName === "BUTTON") bv.hidden = true;
      };
      document.body.appendChild(bv);
    }
    if (!$("recallBox")) {
      var rb = document.createElement("div");
      rb.id = "recallBox";
      rb.hidden = true;
      rb.innerHTML = '<div class="rcT">📣 모두 광장으로 모여요!</div><div id="rcNum">10</div>';
      document.body.appendChild(rb);
    }
    if (NET.role !== "teacher") return;
    // 선생님 패널: 칠판 쓰기, 반 별
    var panel = $("panel");
    if (!panel || $("netExtra")) return;
    var box = document.createElement("div");
    box.id = "netExtra";
    box.innerHTML =
      '<h3>📝 칠판에 쓰기</h3><textarea id="npBoard" maxlength="120" placeholder="예) 10시 20분까지 뚝딱 장터 2판!&#10;다 하면 광장 분수 앞에 모여요"></textarea>' +
      '<div class="pg"><button class="pb main" id="npBoardGo">칠판에 쓰기</button><button class="pb" id="npBoardClr">지우기</button></div>' +
      '<h3>⭐ 반 별과 광장 분위기</h3><div id="npStars"></div>' +
      '<div class="pg"><button class="pb" data-mood="auto">자동<small>별에 따라</small></button><button class="pb" data-mood="day">☀️ 낮</button><button class="pb" data-mood="sunset">🌇 노을</button><button class="pb" data-mood="night">🌙 밤</button></div>' +
      '<div class="pg" style="margin-top:6px"><button class="pb" id="npStarReset">별 0개로</button></div>';
    var first = panel.firstElementChild;
    panel.insertBefore(box, first ? first.nextElementSibling && first.nextElementSibling.nextElementSibling : null);
    $("npBoard").value = NET.boardText || "";
    $("npBoardGo").onclick = function () {
      NET.cloud.send({ t: "board", text: $("npBoard").value.trim() });
      $("npBoard").blur();
    };
    $("npBoardClr").onclick = function () {
      $("npBoard").value = "";
      NET.cloud.send({ t: "board", text: "" });
    };
    box.querySelectorAll("[data-mood]").forEach(function (b) {
      b.onclick = function () {
        NET.cloud.send({ t: "mood", mood: b.getAttribute("data-mood") });
      };
    });
    var armed = 0;
    $("npStarReset").onclick = function () {
      if (!armed) {
        armed = 1;
        $("npStarReset").textContent = "한 번 더 누르면 0개";
        setTimeout(function () {
          armed = 0;
          var r = $("npStarReset");
          if (r) r.textContent = "별 0개로";
        }, 3000);
        return;
      }
      armed = 0;
      $("npStarReset").textContent = "별 0개로";
      NET.cloud.send({ t: "mood", reset: true });
    };
    NET.updateGatherBtn();
    NET.updateProgPanel();
  };

  NET.updatePanel = function () {
    if (NET.role !== "teacher") return;
    var v = $("npUsageV");
    if (v && NET.usage) v.textContent = "무료 한도의 " + NET.usage.percent + "%";
    var gt = $("npGateTxt");
    if (gt) {
      var open = NET.gateUntil && NET.gateUntil > Date.now();
      if (open && NET.gateAuto) gt.innerHTML = '<span style="color:#2b8a3e">🔓 열려 있어요 · 선생님이 들어와 있어서 저절로 열렸어요</span><br><span style="font-size:12px;color:#7a8a9c;font-weight:700">선생님·학생이 모두 나가고 10분 뒤 저절로 닫혀요. 수업 시간만큼 꼭 열어 두려면 아래 「○시간 열기」</span>';
      else if (open) {
        var d = new Date(NET.gateUntil);
        gt.innerHTML = '<span style="color:#2b8a3e">🔓 열려 있어요 · ' + (d.getHours() < 12 ? "오전 " : "오후 ") + (((d.getHours() + 11) % 12) + 1) + ":" + String(d.getMinutes()).padStart(2, "0") + "에 저절로 닫혀요</span>";
      } else gt.innerHTML = '<span style="color:#c92a2a">🔒 닫혀 있어요 · 학생이 들어올 수 없어요</span>';
    }
    var n2 = $("pNote2");
    if (n2) n2.textContent = "지금 학생 " + NET.studentCount() + "명이 들어와 있어요. 사용량은 매일 오전 9시에 0으로 돌아가요.";
  };
})();
