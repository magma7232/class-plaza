/* 자동 생성(plaza_inject.py): 친구 옷 뜨기 일꾼 — 고치려면 캐릭터3D/pipeline/items3d.js · plaza_friends.js */
self.window = self;
try { importScripts("chars/items3d_mesh.js?v=1"); } catch (e) { }   /* 트리포 아이템 모양(2026-12-08) */
/* 아이템 3D 모양 — 그림 파일 없이 코드로 만든다 (광장 char3d.js와 게임이 같이 쓴다)
 * ITEMS3D.CATALOG[id] = {slot, name, emoji, rarity(1 보통, 2 희귀, 3 전설), bone}
 * ITEMS3D.build(id, anchors, {raw}) → {pos, col, idx, bone}  (raw: 미리 칠하지 않은 색 — 빛 계산하는 게임용)  (캐릭터 묶음 좌표: 키 1, Y 위, +Z 앞, 발바닥 y=0)
 *   anchors: glb_pack.py가 잰 자리 (crown 머리 꼭대기, head_y·head_r 머리 가장 넓은 높이·반지름, eye_y 눈 높이, face_z 얼굴 앞,
 *            neck_y·neck_r·neck_zf·neck_zb 목, chest_y 가슴, back_z 등 표면, belly_z 가슴 앞 표면)
 * 색은 광장 캐릭터와 같은 방식으로 미리 칠한다(위를 보는 면은 따뜻하게, 아래는 푸르게)
 */
(function () {
  var SE = [0.68, 0.71, 0.87], PE = [1.06, 1.04, 0.97];
  function hex(h) { return [((h >> 16) & 255) / 255, ((h >> 8) & 255) / 255, (h & 255) / 255]; }
  function shade(c, ny) {
    var lam = 0.32 + 0.68 * ny, ut = Math.max(0, Math.min(1, (lam - 0.02) / 0.6)), q = 0.93 + 0.07 * ny;
    ut = ut * ut * (3 - 2 * ut);
    return [c[0] * (SE[0] + (PE[0] - SE[0]) * ut) * q, c[1] * (SE[1] + (PE[1] - SE[1]) * ut) * q, c[2] * (SE[2] + (PE[2] - SE[2]) * ut) * q];
  }
  // 회전(라디안, X→Y→Z 순서) + 크기 + 옮기기
  function X(t, r, s) {
    t = t || [0, 0, 0]; r = r || [0, 0, 0]; s = s === undefined ? 1 : s;
    var sv = typeof s === 'number' ? [s, s, s] : s;
    var cx = Math.cos(r[0]), sx = Math.sin(r[0]), cy = Math.cos(r[1]), sy = Math.sin(r[1]), cz = Math.cos(r[2]), sz = Math.sin(r[2]);
    return function (p) {
      var x = p[0] * sv[0], y = p[1] * sv[1], z = p[2] * sv[2], t1;
      t1 = y * cx - z * sx; z = y * sx + z * cx; y = t1;          // X
      t1 = x * cy + z * sy; z = -x * sy + z * cy; x = t1;         // Y
      t1 = x * cz - y * sz; y = x * sz + y * cz; x = t1;          // Z
      return [x + t[0], y + t[1], z + t[2]];
    };
  }
  // raw: 빛을 직접 계산하는 게임용(미리 칠하지 않은 원래 색)
  // S: 몸 모양(prepBody) — 몸에 입는 옷(윗옷·바지·신발·손목)만. sj·sw(뼈 번호·가중치 4개씩)·src·bar·off(몸 세모 위 자리)는 그때만 채운다
  // io: 2D 그림에서 윗옷 위에 그릴 부분(멜빵바지의 가슴판·멜빵), layer2가 켜진 동안 만든 세모
  function M(raw, S) { this.p = []; this.n = []; this.c = []; this.i = []; this.io = []; this.raw = !!raw; this.S = S || null; this.sj = []; this.sw = []; this.src = []; this.bar = []; this.off = []; this.layer2 = false; }
  // 매개변수 곡면 f(u, v) → 점 (u, v: 0..1). 방향(normal)은 차분으로 구하고 inside(안쪽 점)에서 바깥을 보게 맞춘다
  M.prototype.surf = function (f, nu, nv, col, inside) {
    var base = this.p.length / 3, e = 1e-3;
    for (var j = 0; j <= nv; j++) for (var i = 0; i <= nu; i++) {
      var u = i / nu, v = j / nv, P = f(u, v);
      var a1 = f(Math.min(1, u + e), v), a0 = f(Math.max(0, u - e), v), b1 = f(u, Math.min(1, v + e)), b0 = f(u, Math.max(0, v - e));
      var ax = a1[0] - a0[0], ay = a1[1] - a0[1], az = a1[2] - a0[2], bx = b1[0] - b0[0], by = b1[1] - b0[1], bz = b1[2] - b0[2];
      var nx = ay * bz - az * by, ny = az * bx - ax * bz, nz = ax * by - ay * bx, L = Math.hypot(nx, ny, nz);
      var In = typeof inside === 'function' ? inside(P, u, v) : inside;
      if (L < 1e-12) {
        // 극점·원판 가운데·고깔 끝(한 방향 차분이 0): 안쪽 점에서 이 점으로(타원체 극점·뚜껑 가운데는 정확).
        // 예전처럼 '위'로 두면 돌려 놓은 원판(사탕·메달)·깃털 끝이 90°쯤 틀려 게임에서 가운데만 밝게 보였다(검토에서 찾음)
        var qx = In ? P[0] - In[0] : 0, qy = In ? P[1] - In[1] : 0, qz = In ? P[2] - In[2] : 0, Lq = Math.hypot(qx, qy, qz);
        if (Lq > 1e-9) { nx = qx; ny = qy; nz = qz; L = Lq; }
        else {   // 안쪽 점과 겹치면(고깔 끝) 조금 옆에서 다시 잰다
          var v2 = v > 0.5 ? v - 0.02 : v + 0.02, c1 = f(Math.min(1, u + e), v2), c0 = f(Math.max(0, u - e), v2), d1 = f(u, Math.min(1, v2 + e)), d0 = f(u, Math.max(0, v2 - e));
          ax = c1[0] - c0[0]; ay = c1[1] - c0[1]; az = c1[2] - c0[2]; bx = d1[0] - d0[0]; by = d1[1] - d0[1]; bz = d1[2] - d0[2];
          nx = ay * bz - az * by; ny = az * bx - ax * bz; nz = ax * by - ay * bx; L = Math.hypot(nx, ny, nz);
          if (L < 1e-12) { ny = 1; nx = nz = 0; L = 1; }
          // 바깥 쪽은 옆 점으로 정한다(끝점은 안쪽 점과 같은 자리라 아래에서 못 정함 — 풍선 매듭 끝이 거꾸로였다)
          var P2 = f(u, v2), I2 = typeof inside === 'function' ? inside(P2, u, v2) : inside;
          if (I2 && (P2[0] - I2[0]) * nx + (P2[1] - I2[1]) * ny + (P2[2] - I2[2]) * nz < 0) { nx = -nx; ny = -ny; nz = -nz; }
        }
      }
      nx /= L; ny /= L; nz /= L;
      if (In && (P[0] - In[0]) * nx + (P[1] - In[1]) * ny + (P[2] - In[2]) * nz < 0) { nx = -nx; ny = -ny; nz = -nz; }
      this.p.push(P[0], P[1], P[2]); this.n.push(nx, ny, nz);
      var c0 = typeof col === 'function' ? col(u, v, P, [nx, ny, nz]) : col, cc = this.raw ? c0 : shade(c0, ny);
      this.c.push(cc[0], cc[1], cc[2]);
    }
    // 세모마다 감는 방향을 바깥 방향(n)에 맞춘다. 매개변수 순서대로만 감으면 고깔·고리·왕관 띠는 안쪽으로 감겨서
    // 2D 그림의 뒷면 테두리(BackSide)가 아이템을 통째로 덮고, 게임의 양면 재질은 방향을 뒤집어 그늘이 거꾸로 졌다(검토에서 찾음)
    var Pp = this.p, Nn = this.n, Ii = this.layer2 ? this.io : this.i;
    function tri(a, b, c) {
      var a3 = a * 3, b3 = b * 3, c3 = c * 3;
      var ux = Pp[b3] - Pp[a3], uy = Pp[b3 + 1] - Pp[a3 + 1], uz = Pp[b3 + 2] - Pp[a3 + 2];
      var wx = Pp[c3] - Pp[a3], wy = Pp[c3 + 1] - Pp[a3 + 1], wz = Pp[c3 + 2] - Pp[a3 + 2];
      var d = (uy * wz - uz * wy) * (Nn[a3] + Nn[b3] + Nn[c3]) + (uz * wx - ux * wz) * (Nn[a3 + 1] + Nn[b3 + 1] + Nn[c3 + 1]) + (ux * wy - uy * wx) * (Nn[a3 + 2] + Nn[b3 + 2] + Nn[c3 + 2]);
      if (d < 0) Ii.push(a, c, b); else Ii.push(a, b, c);
    }
    // 한 바퀴 돌아 만나는 이음매(u 1 = 0, v 1 = 0)는 sin 오차로 아주 조금 어긋나 그 틈으로 뒤쪽 어두운 점이 '지지직' 비쳤다 → 똑같은 자리로
    var snap = function (d, s) { d = (base + d) * 3; s = (base + s) * 3; if (Math.abs(Pp[d] - Pp[s]) + Math.abs(Pp[d + 1] - Pp[s + 1]) + Math.abs(Pp[d + 2] - Pp[s + 2]) < 1e-5) { Pp[d] = Pp[s]; Pp[d + 1] = Pp[s + 1]; Pp[d + 2] = Pp[s + 2]; } };
    for (j = 0; j <= nv; j++) snap(j * (nu + 1) + nu, j * (nu + 1));
    for (i = 0; i <= nu; i++) snap(nv * (nu + 1) + i, i);
    for (j = 0; j < nv; j++) for (i = 0; i < nu; i++) {
      var k = base + j * (nu + 1) + i;
      tri(k, k + 1, k + nu + 1); tri(k + 1, k + nu + 2, k + nu + 1);
    }
    return this;
  };
  var TAU = Math.PI * 2;
  // 타원체(v0~v1: 위에서 아래로 0~π)
  M.prototype.ell = function (rx, ry, rz, col, T, o) {
    o = o || {}; var v0 = o.v0 || 0, v1 = o.v1 === undefined ? Math.PI : o.v1, c = T([0, 0, 0]);
    return this.surf(function (u, v) {
      var ph = u * TAU, th = v0 + (v1 - v0) * v;
      return T([rx * Math.sin(th) * Math.cos(ph), ry * Math.cos(th), rz * Math.sin(th) * Math.sin(ph)]);
    }, o.nu || 16, o.nv || 10, col, o.inside || c);
  };
  // 둥근 상자(초타원체, e가 작을수록 네모)
  M.prototype.box = function (rx, ry, rz, e, col, T, o) {
    o = o || {}; var c = T([0, 0, 0]);
    function sp(w, p) { var s = Math.sin(w); return (s < 0 ? -1 : 1) * Math.pow(Math.abs(s), p); }
    function cp(w, p) { var s = Math.cos(w); return (s < 0 ? -1 : 1) * Math.pow(Math.abs(s), p); }
    return this.surf(function (u, v) {
      var ph = u * TAU, th = v * Math.PI;
      return T([rx * sp(th, e) * cp(ph, e), ry * cp(th, e), rz * sp(th, e) * sp(ph, e)]);
    }, o.nu || 16, o.nv || 12, col, c);
  };
  // 원뿔대(아래 반지름 r0 → 위 r1, 높이 h, y=0에서 위로). cap: 바닥·뚜껑 덮기
  M.prototype.frus = function (r0, r1, h, col, T, o) {
    o = o || {}; var nu = o.nu || 18;
    this.surf(function (u, v) { var ph = u * TAU, r = r0 + (r1 - r0) * v; return T([r * Math.cos(ph), h * v, r * Math.sin(ph)]); },
      nu, o.nv || 2, col, function (P, u, v) { return T([0, h * v, 0]); });
    if (o.cap !== false) {
      if (r0 > 0) this.surf(function (u, v) { var ph = u * TAU; return T([r0 * v * Math.cos(ph), 0, r0 * v * Math.sin(ph)]); }, nu, 1, col, T([0, h * 0.5, 0]));
      if (r1 > 0) this.surf(function (u, v) { var ph = u * TAU; return T([r1 * v * Math.cos(ph), h, r1 * v * Math.sin(ph)]); }, nu, 1, col, T([0, h * 0.5, 0]));
    }
    return this;
  };
  // 고리(XZ 평면의 타원 R1×R2, 굵기 r). a0~a1: 일부만
  M.prototype.ring = function (R1, R2, r, col, T, o) {
    o = o || {}; var a0 = o.a0 || 0, a1 = o.a1 === undefined ? TAU : o.a1;
    function core(u) { var ph = a0 + (a1 - a0) * u; return [R1 * Math.cos(ph), 0, R2 * Math.sin(ph), ph]; }
    return this.surf(function (u, v) {
      var c = core(u), th = v * TAU, d = [Math.cos(c[3]), 0, Math.sin(c[3])];
      return T([c[0] + r * (Math.cos(th) * d[0]), r * Math.sin(th), c[2] + r * Math.cos(th) * d[2]]);
    }, o.nu || 28, o.nv || 8, col, function (P, u) { var c = core(u); return T([c[0], 0, c[2]]); });
  };
  // 두 점 사이 원기둥(끈·안경다리)
  M.prototype.seg = function (p0, p1, r, col, o) {
    o = o || {};
    var d = [p1[0] - p0[0], p1[1] - p0[1], p1[2] - p0[2]], L = Math.hypot(d[0], d[1], d[2]) || 1e-6;
    d = [d[0] / L, d[1] / L, d[2] / L];
    var a = Math.abs(d[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0];
    var e1 = [d[1] * a[2] - d[2] * a[1], d[2] * a[0] - d[0] * a[2], d[0] * a[1] - d[1] * a[0]], l1 = Math.hypot(e1[0], e1[1], e1[2]);
    e1 = [e1[0] / l1, e1[1] / l1, e1[2] / l1];
    var e2 = [d[1] * e1[2] - d[2] * e1[1], d[2] * e1[0] - d[0] * e1[2], d[0] * e1[1] - d[1] * e1[0]], fl = o.flat || 1;
    function at(t, ph, rr) {
      return [p0[0] + d[0] * t + (e1[0] * Math.cos(ph) * fl + e2[0] * Math.sin(ph)) * rr, p0[1] + d[1] * t + (e1[1] * Math.cos(ph) * fl + e2[1] * Math.sin(ph)) * rr,
        p0[2] + d[2] * t + (e1[2] * Math.cos(ph) * fl + e2[2] * Math.sin(ph)) * rr];
    }
    return this.surf(function (u, v) { return at(L * v, u * TAU, r); }, o.nu || 8, 1, col, function (P, u, v) { return at(L * v, 0, 0); });
  };
  // 평면 곡선을 따라 가는 관(하트 안경 테). curve(t) → [x, y] (XY 평면), T로 옮김. o.open: 끝이 열린 곡선(해적 모자 금테)
  M.prototype.loop = function (curve, r, col, T, o) {
    o = o || {}; var e = 1e-3;
    function frame(u) {
      // 닫힌 곡선은 앞쪽으로 감고, 열린 곡선은 양쪽 끝에서 안쪽으로만 재서 마지막 마디가 꼬이지 않게(검토에서 찾음)
      var a = o.open ? Math.max(0, u - e) : u, b = o.open ? Math.min(1, u + e) : (u + e) % 1;
      var c = curve(u), c0 = curve(a), c2 = curve(b), tx = c2[0] - c0[0], ty = c2[1] - c0[1], l = Math.hypot(tx, ty) || 1;
      return [c, [ty / l, -tx / l]];
    }
    return this.surf(function (u, v) {
      var f = frame(u), th = v * TAU;
      return T([f[0][0] + f[1][0] * Math.cos(th) * r, f[0][1] + f[1][1] * Math.cos(th) * r, Math.sin(th) * r]);
    }, o.nu || 40, o.nv || 6, col, function (P, u) { var c = curve(u); return T([c[0], c[1], 0]); });
  };
  // 곡선을 따라 가는 관(뿔·용·마이크 줄): curve(t) → 점, rad: 굵기(수 또는 t → 수)
  M.prototype.tube = function (curve, rad, col, o) {
    o = o || {}; var e = 1e-3, up0 = o.up || [0, 1, 0];
    function fr(t) {
      var a = curve(Math.max(0, t - e)), b = curve(Math.min(1, t + e)), tg = nrm3(sub3(b, a));
      var up = Math.abs(dot3(tg, up0)) > 0.95 ? (Math.abs(tg[0]) < 0.9 ? [1, 0, 0] : [0, 0, 1]) : up0;
      var e1 = nrm3(crs3(tg, up)), e2 = crs3(tg, e1); return [curve(t), e1, e2];
    }
    return this.surf(function (u, v) {
      var f = fr(v), th = u * TAU, r = typeof rad === 'function' ? rad(v) : rad, c = Math.cos(th), s = Math.sin(th);
      return [f[0][0] + (f[1][0] * c + f[2][0] * s) * r, f[0][1] + (f[1][1] * c + f[2][1] * s) * r, f[0][2] + (f[1][2] * c + f[2][2] * s) * r];
    }, o.nu || 8, o.nv || 16, col, function (P, u, v) { return curve(v); });
  };
  // 납작한 띠(히어로 스카프 꼬리): curve(t) 가운데 선, nrm(t) 띠 면이 보는 쪽, w 너비
  M.prototype.ribbon = function (curve, nrm, w, col, o) {
    o = o || {}; var e = 1e-3;
    return this.surf(function (u, v) {
      var c = curve(v), tg = nrm3(sub3(curve(Math.min(1, v + e)), curve(Math.max(0, v - e)))), n = typeof nrm === 'function' ? nrm(v) : nrm, sd = nrm3(crs3(tg, n)), ww = (typeof w === 'function' ? w(v) : w) * (u - 0.5);
      return [c[0] + sd[0] * ww, c[1] + sd[1] * ww, c[2] + sd[2] * ww];
    }, o.nu || 2, o.nv || 18, col, function (P, u, v) { var c = curve(v), n = typeof nrm === 'function' ? nrm(v) : nrm; return [c[0] - n[0] * 0.05, c[1] - n[1] * 0.05, c[2] - n[2] * 0.05]; });
  };
  // 평평한 모양(별·하트·렌즈): shape(t) → [x, y](XY 평면)을 T로 옮김. 앞(+Z)을 본다
  M.prototype.flat = function (shape, col, T, o) {
    o = o || {};
    return this.surf(function (u, v) { var s = shape(u); return T([s[0] * v, s[1] * v, 0]); }, o.nu || 40, 1, col, T([0, 0, -0.05]));
  };
  // 트리포(힉스필드)로 만든 고퀄리티 모양(2026-12-08): window.ITEMS3D_MESH[key](chars/items3d_mesh.js, item_mesh_pack.mjs가 만듦)
  //   모양 좌표는 가장 긴 쪽이 1(−0.5..0.5), 앞 +Z·위 +Y. T로 옮기고 키움. 꼭짓점 색(그림을 구운 색) + 금속 반짝(o.shine)
  //   모양 파일이 아직 없으면 false → 아이템의 fb(코드 모양)로 그림(파일은 그때 받기 시작, 받으면 'items3d-mesh' 신호로 다시 입힘)
  function b64u8(t) { var b = atob(t), u = new Uint8Array(b.length); for (var i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return u; }
  function meshData(key) {
    var d = typeof window !== 'undefined' && window.ITEMS3D_MESH && window.ITEMS3D_MESH[key]; if (!d) return null;
    if (!d.P) {
      var q = new Uint16Array(b64u8(d.pos).buffer), cc = b64u8(d.col), ix = new Uint16Array(b64u8(d.idx).buffer), n = d.n, P = new Float32Array(n * 3), N = new Float32Array(n * 3), Cf = new Float32Array(n * 3);
      for (var i = 0; i < n * 3; i++) { P[i] = (q[i] / 65535 - 0.5) * 2 * d.ext[i % 3]; Cf[i] = cc[i] / 255; }
      for (var t = 0; t < ix.length; t += 3) {   // 매끈한 방향(세모 넓이 무게)
        var a = ix[t] * 3, b = ix[t + 1] * 3, c = ix[t + 2] * 3, ux = P[b] - P[a], uy = P[b + 1] - P[a + 1], uz = P[b + 2] - P[a + 2], wx = P[c] - P[a], wy = P[c + 1] - P[a + 1], wz = P[c + 2] - P[a + 2];
        var nx = uy * wz - uz * wy, ny = uz * wx - ux * wz, nz = ux * wy - uy * wx;
        [a, b, c].forEach(function (k) { N[k] += nx; N[k + 1] += ny; N[k + 2] += nz; });
      }
      for (i = 0; i < n; i++) { var L = Math.hypot(N[i * 3], N[i * 3 + 1], N[i * 3 + 2]) || 1; N[i * 3] /= L; N[i * 3 + 1] /= L; N[i * 3 + 2] /= L; }
      d.P = P; d.N = N; d.C = Cf; d.I = ix; d.pos = d.col = d.idx = null;
    }
    return d;
  }
  M.prototype.mesh = function (key, T, o) {
    var d = meshData(key); if (!d) return false;
    o = o || {}; var base = this.p.length / 3, P = d.P, N = d.N, Cf = d.C, sh = o.shine === undefined ? 0.35 : o.shine, Hh = nrm3([0.35, 0.75, 0.56]);
    for (var i = 0; i < d.n; i++) {
      var p = [P[i * 3], P[i * 3 + 1], P[i * 3 + 2]], w = T(p), w2 = T([p[0] + N[i * 3] * 0.01, p[1] + N[i * 3 + 1] * 0.01, p[2] + N[i * 3 + 2] * 0.01]), n = nrm3(sub3(w2, w));
      var c = [Cf[i * 3], Cf[i * 3 + 1], Cf[i * 3 + 2]], sp = Math.pow(Math.max(0, dot3(n, Hh)), 12) * sh, rim = Math.pow(1 - Math.abs(n[2]), 3) * 0.12;
      c = [Math.min(1, c[0] * (1 + sp) + sp * 0.25 + rim * 0.6), Math.min(1, c[1] * (1 + sp) + sp * 0.22 + rim * 0.45), Math.min(1, c[2] * (1 + sp * 0.6) + sp * 0.12 + rim * 0.2)];
      if (o.tint) c = o.tint(c, n);
      this.p.push(w[0], w[1], w[2]); this.n.push(n[0], n[1], n[2]);
      var cc = this.raw ? c : shade(c, n[1]); this.c.push(cc[0], cc[1], cc[2]);
    }
    var Ii = this.layer2 ? this.io : this.i;
    for (var t = 0; t < d.I.length; t++) Ii.push(base + d.I[t]);
    return true;
  };
  // 금속 색(2026-12-08 황금 아이템): 방향에 따라 하늘빛 밝은 띠·아래 짙은 색·작은 반짝 — 코드로 만든 아이템도 '진짜 금'처럼
  function MET(base, k) {
    var b = hex(base), k2 = k || 1;
    return function (u, v, P, n) {
      n = n || [0, 1, 0];
      var env = 0.62 + 0.38 * Math.sin(n[1] * 2.6 + n[2] * 1.3 + 0.4), sp = Math.pow(Math.max(0, n[0] * 0.3 + n[1] * 0.7 + n[2] * 0.65), 18) * 0.9, lo = Math.max(0, -n[1]) * 0.25;
      var o = [b[0] * (env + 0.25) * k2 + sp * 0.9 - lo * 0.2, b[1] * (env + 0.18) * k2 + sp * 0.8 - lo * 0.25, b[2] * (env + 0.05) * k2 + sp * 0.55 - lo * 0.3];
      return [Math.max(0, Math.min(1, o[0])), Math.max(0, Math.min(1, o[1])), Math.max(0, Math.min(1, o[2]))];
    };
  }
  var GOLD = MET(0xffc22e), GOLDD = MET(0xe39a12, 0.92), SILV = MET(0xd9e2ee);
  function sub3(a, b) { return [a[0] - b[0], a[1] - b[1], a[2] - b[2]]; }
  function dot3(a, b) { return a[0] * b[0] + a[1] * b[1] + a[2] * b[2]; }
  function crs3(a, b) { return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]; }
  function nrm3(a) { var l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; }
  // 뾰족한 별(꼭짓점 5개, 안쪽 반지름 비율 k)
  function starS(R, k) { return function (t) { var a = t * TAU, q = a / (TAU / 10), i = Math.floor(q), f = q - i, r0 = i % 2 ? R * k : R, r1 = i % 2 ? R : R * k, r = r0 + (r1 - r0) * f; return [Math.cos(a + Math.PI / 2) * r, Math.sin(a + Math.PI / 2) * r]; }; }
  function heartS(k) { return function (t) { var a = t * TAU, x = 16 * Math.pow(Math.sin(a), 3), y = 13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a); return [x * k, y * k]; }; }
  // nrm: surf()가 안쪽 점을 보고 바깥으로 맞춘 방향. 감는 방향으로 다시 구하면(computeVertexNormals) 고깔·고리가 안쪽을 봐서
  // 2D 그림 테두리가 사라지고 게임에서 그늘이 거꾸로 졌다(검토에서 찾음) → 이 방향을 그대로 쓴다
  // upright: 손 아이템. 손 뼈의 회전은 따르지 않고 위치만 따라간다(손을 흔들 때 거꾸로 뒤집히거나 풍선이 땅에 닿지 않게)
  M.prototype.out = function (bone, upright) {
    var n = this.p.length / 3, ii = this.i.concat(this.io);
    var o = { pos: new Float32Array(this.p), nrm: new Float32Array(this.n), col: new Float32Array(this.c), idx: n < 65536 ? new Uint16Array(ii) : new Uint32Array(ii), bone: bone, upright: !!upright, verts: n };
    if (this.S) {
      // 몸에 입는 옷: 꼭짓점마다 뼈 가중치(three.js SkinnedMesh용 skinIndex·skinWeight)와 몸 세모 위 자리(광장 char3d.js가 몸 계산을 다시 쓰는 빠른 길)
      var S = this.S, db = S.bi[bone] || 0, sj = new Uint16Array(n * 4), sw = new Float32Array(n * 4), src = new Int32Array(n * 3), bar = new Float32Array(n * 2), off = new Float32Array(n);
      for (var v = 0; v < n; v++) {
        if (this.sw[v * 4] === undefined) { sj[v * 4] = db; sw[v * 4] = 1; src[v * 3] = src[v * 3 + 1] = src[v * 3 + 2] = -1; continue; }
        for (var k = 0; k < 4; k++) { sj[v * 4 + k] = this.sj[v * 4 + k]; sw[v * 4 + k] = this.sw[v * 4 + k]; }
        if (this.src[v * 3] === undefined) { src[v * 3] = src[v * 3 + 1] = src[v * 3 + 2] = -1; continue; }
        src[v * 3] = this.src[v * 3]; src[v * 3 + 1] = this.src[v * 3 + 1]; src[v * 3 + 2] = this.src[v * 3 + 2];
        bar[v * 2] = this.bar[v * 2]; bar[v * 2 + 1] = this.bar[v * 2 + 1]; off[v] = this.off[v];
      }
      o.skinned = true; o.sj = sj; o.sw = sw; o.src = src; o.bar = bar; o.off = off;
      o.over = this.io.length ? { start: this.i.length, count: this.io.length } : null;
    }
    return o;
  };

  // ======== 몸에 입는 옷(2026-11-19): 윗옷·바지·신발·손목 ========
  // 동물마다 몸 모양이 달라서(새 동물이 매일 옴) 옷을 따로 만들지 않고, 그 동물의 몸 세모에서 옷 자리만 골라 바깥으로 조금 띄운다.
  // 몸과 같은 뼈 가중치를 쓰니 걷기·손 흔들기·앉기에 몸과 똑같이 휘고, 겨드랑이·엉덩이에서 찢어지지 않는다.
  // body = {pos, nrm(Float32 3개씩, 쉬는 자세), j(뼈 번호 4개씩), w(가중치 4개씩), idx(세모), bones:[{name, rest:[x,y,z]}]} — bodyFromPack(캐릭터 묶음)
  var NCH = 17, CX = 0, CY = 1, CZ = 2, CNX = 3, CNY = 4, CNZ = 5, MT = 6, MN = 7, MH = 8, MA = 9, ML = 10, MF = 11, MO = 12, AT = 13, LT = 14, TL = 15, MS = 16;   // MS: 팔 가중치를 몸 겉면을 따라 고르게 편 값(소매 끝 자르기)
  function v3(a) { return [a[0], a[1], a[2]]; }
  function sub(a, b) { return [a[0] - b[0], a[1] - b[1], a[2] - b[2]]; }
  function dot(a, b) { return a[0] * b[0] + a[1] * b[1] + a[2] * b[2]; }
  function len(a) { return Math.hypot(a[0], a[1], a[2]); }
  function nrmz(a) { var l = len(a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; }
  function crs(a, b) { return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]; }
  function sstep(a, b, x) { var t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); }
  // 뼈 이름 → 몸 부위(0 몸통, 1 목, 2 머리, 3·4 왼·오른팔, 5·6 왼·오른다리, 7·8 왼·오른발, 9 그 밖(꼬리·귀))
  function boneGroup(n) {
    if (/^(pelvis|spine|chest|hips|root)/i.test(n)) return 0;
    if (/^neck/i.test(n)) return 1;
    if (/^head/i.test(n)) return 2;
    var s = /_L$/.test(n) ? 0 : /_R$/.test(n) ? 1 : -1;
    if (s >= 0 && /^(shoulder|upperarm|forearm|hand|finger)/i.test(n)) return 3 + s;
    if (s >= 0 && /^(thigh|shin|calf)/i.test(n)) return 5 + s;
    if (s >= 0 && /^(foot|toe)/i.test(n)) return 7 + s;
    return 9;
  }
  // 뼈 사슬(어깨→팔꿈치→손목→손끝)에서 점이 몇 번째 마디쯤인지: 0 시작, 1 다음 관절 …
  function chainT(p, pts) {
    var best = 1e9, t = 0;
    for (var i = 0; i < pts.length - 1; i++) {
      var d = sub(pts[i + 1], pts[i]), L2 = dot(d, d) || 1e-9, u = dot(sub(p, pts[i]), d) / L2;
      var uc = i === 0 ? Math.min(1, u) : i === pts.length - 2 ? Math.max(0, u) : Math.max(0, Math.min(1, u));
      var q = [pts[i][0] + d[0] * uc, pts[i][1] + d[1] * uc, pts[i][2] + d[2] * uc], dd = len(sub(p, q));
      if (dd < best) { best = dd; t = i + uc; }
    }
    return t;
  }
  function prepBody(B) {
    if (B._prep) return B._prep;
    var nv = B.pos.length / 3, P = B.pos, N = B.nrm, J = B.j, W = B.w, names = B.bones.map(function (b) { return b.name; }), bi = {};
    names.forEach(function (n, k) { bi[n] = k; });
    var grp = names.map(boneGroup), R = function (n, d) { var k = bi[n]; return k === undefined ? d : v3(B.bones[k].rest); };
    var ws = 0; for (var q = 0; q < Math.min(nv, 50) * 4; q++) ws += W[q];
    var wk = ws > Math.min(nv, 50) * 2 ? 1 / 255 : 1;   // 가중치가 0~255로 왔으면 0~1로
    var S = { B: B, nv: nv, bi: bi, names: names, R: R, wk: wk, ch: new Float32Array(nv * NCH) }, o;
    var arm = [0, 1].map(function (s) {
      var sx = s ? '_R' : '_L', sh = R('upperarm' + sx, [s ? -0.15 : 0.15, 0.44, 0]), el = R('forearm' + sx, [s ? -0.22 : 0.22, 0.39, 0]), wr = R('hand' + sx, [s ? -0.3 : 0.3, 0.33, 0]);
      var d = sub(wr, el), tip = [wr[0] + d[0], wr[1] + d[1], wr[2] + d[2]];
      return [sh, el, wr, tip];
    });
    var leg = [0, 1].map(function (s) {
      var sx = s ? '_R' : '_L', hp = R('thigh' + sx, [s ? -0.1 : 0.1, 0.17, 0]), kn = R('shin' + sx, [hp[0], 0.1, hp[2]]), an = R('foot' + sx, [hp[0], 0.045, hp[2]]);
      return [hp, kn, an, [an[0], -0.02, an[2]]];
    });
    S.arm = arm; S.leg = leg;
    var C = S.ch, m = new Float32Array(10);
    for (var v = 0; v < nv; v++) {
      m.fill(0);
      for (var k = 0; k < 4; k++) { var wv = W[v * 4 + k] * wk; if (wv > 0) m[grp[J[v * 4 + k]] === undefined ? 9 : grp[J[v * 4 + k]]] += wv; }
      o = v * NCH; var p = [P[v * 3], P[v * 3 + 1], P[v * 3 + 2]];
      C[o] = p[0]; C[o + 1] = p[1]; C[o + 2] = p[2]; C[o + 3] = N[v * 3]; C[o + 4] = N[v * 3 + 1]; C[o + 5] = N[v * 3 + 2];
      C[o + MT] = m[0]; C[o + MN] = m[1]; C[o + MH] = m[2]; C[o + MA] = m[3] + m[4]; C[o + ML] = m[5] + m[6]; C[o + MF] = m[7] + m[8]; C[o + MO] = m[9];
      // 팔·다리 마디: 왼쪽(+x)·오른쪽 중 그 꼭짓점이 속한 쪽(가중치가 큰 쪽, 같으면 x 부호)
      var sa = m[3] > m[4] ? 0 : m[4] > m[3] ? 1 : p[0] >= 0 ? 0 : 1, sl = (m[5] + m[7]) > (m[6] + m[8]) ? 0 : (m[6] + m[8]) > (m[5] + m[7]) ? 1 : p[0] >= 0 ? 0 : 1;
      C[o + AT] = chainT(p, arm[sa]); C[o + LT] = chainT(p, leg[sl]);
    }
    // MS: 팔 가중치(MA)를 이웃 꼭짓점과 여러 번 평균(그림 이음매로 갈라진 같은 자리 꼭짓점은 하나로) — 꼭짓점마다 들쭉날쭉한 가중치로 소매 끝을 가르면 톱니가 됐다
    (function () {
      var wl = new Int32Array(nv), mp = {}, IX = B.idx, a = new Float32Array(nv), nb = [], q, k2;
      for (q = 0; q < nv; q++) { var key = Math.round(P[q * 3] * 2e4) + ',' + Math.round(P[q * 3 + 1] * 2e4) + ',' + Math.round(P[q * 3 + 2] * 2e4); if (mp[key] === undefined) mp[key] = q; wl[q] = mp[key]; nb.push(null); }
      for (q = 0; q < IX.length; q += 3) for (k2 = 0; k2 < 3; k2++) { var u = wl[IX[q + k2]], w = wl[IX[q + (k2 + 1) % 3]]; if (u === w) continue; (nb[u] = nb[u] || []).push(w); (nb[w] = nb[w] || []).push(u); }
      for (q = 0; q < nv; q++) a[q] = C[q * NCH + MA];
      for (var it = 0; it < 8; it++) {
        var b2 = new Float32Array(nv);
        for (q = 0; q < nv; q++) { if (wl[q] !== q) continue; var L = nb[q], t = a[q]; if (L) { for (k2 = 0; k2 < L.length; k2++) t += a[L[k2]]; t /= L.length + 1; } b2[q] = t; }
        for (q = 0; q < nv; q++) a[q] = b2[wl[q]];
      }
      for (q = 0; q < nv; q++) C[q * NCH + MS] = a[q];
    })();
    // 꼬리: 몸통 가중치인데 등 가운데에서 뒤로 튀어나온 곳(공룡 꼬리·등 판, 토끼·고양이·펭귄 꼬리는 골반 뼈만 따라감).
    // 높이마다 너비의 40~60% 자리의 등 깊이보다 3cm 넘게 뒤로 나온 가운데 부분. (몸통 너비만 보거나 타원으로 어림하면 곰 엉덩이·등이 꼬리로 잡혀 옷 뒤가 뚫렸다)
    var hw = new Float32Array(120), zm = new Float32Array(120), chY = R('chest', [0, 0.4, 0])[1];
    for (v = 0; v < nv; v++) { o = v * NCH; if (C[o + MT] > 0.3) { var bn = Math.max(0, Math.min(119, Math.round(C[o + 1] * 100))); hw[bn] = Math.max(hw[bn], Math.abs(C[o])); } }
    for (v = 0; v < nv; v++) {
      o = v * NCH; if (C[o + MT] < 0.3 || C[o + 2] > 0) continue;
      bn = Math.max(0, Math.min(119, Math.round(C[o + 1] * 100))); var xr = Math.abs(C[o]) / (hw[bn] || 1);
      if (xr > 0.4 && xr < 0.6) zm[bn] = Math.min(zm[bn], C[o + 2]);
    }
    for (v = 0; v < nv; v++) {
      o = v * NCH; var y = C[o + 1], tl = 1;
      if (C[o + MT] > 0.3 && C[o + 2] < 0) {
        bn = Math.max(1, Math.min(118, Math.round(y * 100)));
        var zb = Math.min(zm[bn - 1], zm[bn], zm[bn + 1]);
        // 가슴 위(등 위쪽)는 둥근 등이 꼬리로 잡히지 않게 훨씬 더 튀어나와야(공룡 등 판)
        if (zb < -0.02) tl = C[o + 2] - zb + (y < chY ? 0.03 : 0.06) + Math.max(0, Math.abs(C[o]) - 0.45 * (hw[bn] || 0.15)) * 2;
      }
      C[o + TL] = Math.min(tl, (0.5 - C[o + MO]) * 0.2);
    }
    // 꼬리 상자(2026-11-24 여우): 꼬리가 몸통만큼 넓고 가슴·목 높이까지 올라오면 위 어림이 꼬리 뒤를 '등'으로 잡아 옷이 꼬리를 감쌌다.
    // 묶음 anchors.tail_box = [[y0, y1, z], ...]: 높이 y0~y1에서 z보다 뒤(더 작은 z)는 꼬리 (chars.json anchors_override로 넣음, bodyFromPack이 tailBox로 넘김)
    var tb = B.tailBox;
    if (tb) for (v = 0; v < nv; v++) {
      o = v * NCH;
      for (var bq = 0; bq < tb.length; bq++) if (C[o + 1] >= tb[bq][0] && C[o + 1] <= tb[bq][1]) C[o + TL] = Math.min(C[o + TL], C[o + 2] - tb[bq][2]);
    }
    // 자주 쓰는 자리(키 1 기준): 엉덩이 관절·허리·손목(둘레 굵기)·발
    var hip = (R('thigh_L', [0, 0.17, 0])[1] + R('thigh_R', [0, 0.17, 0])[1]) / 2, pel = R('pelvis', [0, hip + 0.02, 0])[1], spn = R('spine', [0, pel + 0.1, 0])[1];
    S.hipY = hip; S.waistY = (pel + spn) / 2 + 0.01; S.chestY = chY; S.neckY = R('neck', [0, chY + 0.1, 0])[1];
    S.armSeg = (len(sub(arm[0][1], arm[0][0])) + len(sub(arm[1][1], arm[1][0]))) / 2 || 0.08;
    S.legSeg = (len(sub(leg[0][1], leg[0][0])) + len(sub(leg[0][2], leg[0][1]))) / 2 || 0.06;
    S.foot = [0, 1].map(function (s) {
      var a = leg[s][2], x0 = 9, x1 = -9, z0 = 9, z1 = -9, y1 = 0;
      for (var v = 0; v < nv; v++) {
        var o = v * NCH; if (C[o + MF] < 0.5 || (s ? C[o] > 0 : C[o] < 0)) continue;
        x0 = Math.min(x0, C[o]); x1 = Math.max(x1, C[o]); z0 = Math.min(z0, C[o + 2]); z1 = Math.max(z1, C[o + 2]); y1 = Math.max(y1, C[o + 1]);
      }
      if (x1 < x0) { x0 = a[0] - 0.08; x1 = a[0] + 0.08; z0 = a[2] - 0.05; z1 = a[2] + 0.12; y1 = 0.09; }
      return { a: a, x0: x0, x1: x1, z0: z0, z1: z1, top: y1, cx: (x0 + x1) / 2, cz: (z0 + z1) / 2, hw: (x1 - x0) / 2, hl: (z1 - z0) / 2 };
    });
    // 몸 표면 높이 재기(신발 끈·단추를 표면 위에): 가장 가까운 꼭짓점
    S.near = function (p, ok) {
      var best = -1, bd = 1e9;
      for (var v = 0; v < nv; v++) {
        var o = v * NCH; if (ok && !ok(C, o)) continue;
        var dx = C[o] - p[0], dy = C[o + 1] - p[1], dz = C[o + 2] - p[2], d = dx * dx + dy * dy + dz * dz;
        if (d < bd) { bd = d; best = v; }
      }
      return best;
    };
    // 그림 이음매에서 갈라진 같은 자리 꼭짓점 → 대표 하나(옷이 이음매에서 실금처럼 벌어지지 않게)
    var RP = {}; S.rep = new Int32Array(nv);
    for (v = 0; v < nv; v++) { var kk = P[v * 3].toFixed(5) + ',' + P[v * 3 + 1].toFixed(5) + ',' + P[v * 3 + 2].toFixed(5); S.rep[v] = RP[kk] === undefined ? (RP[kk] = v) : RP[kk]; }
    try { Object.defineProperty(B, '_prep', { value: S, enumerable: false, configurable: true }); } catch (e) { B._prep = S; }
    return S;
  }
  // 몸 위의 점(몸 세모 a,b,c 안 무게 u,v,w)과 그 자리의 정보(통로 16개)
  function pv(u, v, w, I) { return { u: u, v: v, w: w, I: I }; }
  function lerpPV(p, q, t) {
    var I = new Float32Array(NCH);
    for (var k = 0; k < NCH; k++) I[k] = p.I[k] + (q.I[k] - p.I[k]) * t;
    return pv(p.u + (q.u - p.u) * t, p.v + (q.v - p.v) * t, p.w + (q.w - p.w) * t, I);
  }
  // 다각형을 f >= 0 쪽과 < 0 쪽으로 나눈다(볼록 다각형). cut: 새로 생긴 두 점(옷 끝단 테두리용)
  function splitPoly(poly, f, vals) {
    var n = poly.length, inn = [], out = [], cut = [];
    for (var i = 0; i < n; i++) {
      var a = poly[i], b = poly[(i + 1) % n], fa = vals[i], fb = vals[(i + 1) % n];
      if (fa >= 0) inn.push(a); else out.push(a);
      if ((fa >= 0) !== (fb >= 0)) { var x = lerpPV(a, b, fa / (fa - fb)); inn.push(x); out.push(x); cut.push(x); }
    }
    return [inn.length >= 3 ? inn : null, out.length >= 3 ? out : null, cut];
  }
  function colKey(c) { return Math.round(c[0] * 255) + ',' + Math.round(c[1] * 255) + ',' + Math.round(c[2] * 255); }
  // 껍데기 만들기. g = {cover(I): 0 이상이면 옷, off: 띄우는 거리(수 또는 I → 수), paint(I): 색, cuts: [I → 수](색 경계를 또렷하게 자를 함수들),
  //                    rim: 끝단 테두리 색(없으면 옷 색을 조금 어둡게), layer2(I): 2D 그림에서 윗옷 위에 그릴 곳}
  // 윗옷 덮을 곳에서 볼·어깨에 홀로 떨어진 작은 조각은 버림
  function dropBits(S, IX, nt, fv) {
    var nv = S.nv, R = S.rep, t, k, v;
    var par = new Int32Array(nv), sz = new Int32Array(nv); for (v = 0; v < nv; v++) par[v] = v;
    var find = function (x) { while (par[x] !== x) x = par[x] = par[par[x]]; return x; };
    for (t = 0; t < nt; t++) for (k = 0; k < 3; k++) { var p = R[IX[t * 3 + k]], q = R[IX[t * 3 + (k + 1) % 3]]; if (fv[p] >= 0 && fv[q] >= 0) { p = find(p); q = find(q); if (p !== q) par[p] = q; } }
    var big = 0; for (v = 0; v < nv; v++) if (fv[v] >= 0 && R[v] === v) { var g = find(v); if (++sz[g] > big) big = sz[g]; }
    for (v = 0; v < nv; v++) if (fv[v] >= 0 && R[v] === v && sz[find(v)] < big * 0.08) fv[v] = -0.02;
  }
  M.prototype.shell = function (g) {
    var S = this.S; if (!S) return this;
    var B = S.B, P = B.pos, N = B.nrm, J = B.j, W = B.w, IX = B.idx, C = S.ch, nt = IX.length / 3, self = this;
    var keys = {}, rimAcc = [], cuts = g.cuts || [], clips = g.clip || [], off = typeof g.off === 'function' ? g.off : function () { return g.off || 0.008; };
    if (g.cover.thin) { var offT = off, thin = g.cover.thin; off = function (I) { return offT(I) * thin(I); }; }
    // 소매 끝 평면(coverTop의 clips)·접은 단(cuffD < 0.016: 색을 조금 어둡게, 2.5mm 더 띄움)
    if (g.cover.clips) {
      clips = clips.concat(g.cover.clips);
      var cuffD = g.cover.cuffD, off0 = off, paint0 = g.paint, CU = 0.016;
      cuts = cuts.concat([function (I) { return cuffD(I) - CU; }]);
      off = function (I) { return off0(I) + 0.0025 * (1 - sstep(CU - 0.004, CU, cuffD(I))); };
      g = Object.assign({}, g, { paint: function (I) { var c = paint0 ? paint0(I) : [0.8, 0.8, 0.8]; return cuffD(I) < CU ? dk(c, 0.88) : c; } });
    }
    var fv = new Float32Array(S.nv), I0 = function (v) { return C.subarray(v * NCH, v * NCH + NCH); }, WJ = new Int32Array(12), WW = new Float64Array(12), QI = new Float32Array(NCH);
    for (var v = 0; v < S.nv; v++) fv[v] = g.cover(I0(v));
    if (g.cover.one) dropBits(S, IX, nt, fv);
    function emitVert(tri, a, b, c, p, col, rim, I) {
      var u = p.u, vv = p.v, w = p.w, e = 1e-4, key;
      // 같은 자리·같은 색이면 같은 꼭짓점(몸 꼭짓점·몸 변 위·세모 안)
      var zs = (u < e ? 1 : 0) + (vv < e ? 1 : 0) + (w < e ? 1 : 0);
      // 몸 꼭짓점·몸 변 위의 점은 (그 꼭짓점, 무게 1) / (두 끝, 1-t·t)로 바꿔 둔다 → 광장 char3d.js가 몸 꼭짓점 하나만 보는 빠른 길을 탄다
      if (zs >= 2) { a = b = c = (u >= vv && u >= w ? a : vv >= w ? b : c); u = 1; vv = w = 0; key = 'v' + a; }
      else if (zs === 1) {
        var i0, i1, t;
        if (u < e) { i0 = b; i1 = c; t = w; } else if (vv < e) { i0 = a; i1 = c; t = w; } else { i0 = a; i1 = b; t = vv; }
        if (i0 > i1) { var tmp = i0; i0 = i1; i1 = tmp; t = 1 - t; }
        t = Math.round(t * 8192) / 8192; a = i0; b = c = i1; u = 1 - t; vv = t; w = 0;
        key = 'e' + i0 + '_' + i1 + '_' + Math.round(t * 8192);
      } else { u = Math.round(u * 8192) / 8192; vv = Math.round(vv * 8192) / 8192; w = 1 - u - vv; key = 't' + tri + '_' + Math.round(u * 8192) + '_' + Math.round(vv * 8192); }
      key += (rim ? 'r' + rim : '') + '|' + colKey(col);
      if (keys[key] !== undefined) return keys[key];
      var px = u * P[a * 3] + vv * P[b * 3] + w * P[c * 3], py = u * P[a * 3 + 1] + vv * P[b * 3 + 1] + w * P[c * 3 + 1], pz = u * P[a * 3 + 2] + vv * P[b * 3 + 2] + w * P[c * 3 + 2];
      var nx = u * N[a * 3] + vv * N[b * 3] + w * N[c * 3], ny = u * N[a * 3 + 1] + vv * N[b * 3 + 1] + w * N[c * 3 + 1], nz = u * N[a * 3 + 2] + vv * N[b * 3 + 2] + w * N[c * 3 + 2], L = Math.hypot(nx, ny, nz) || 1;
      nx /= L; ny /= L; nz /= L;
      // 띄우는 거리도 같은 자리면 같게(색이 달라 따로 만든 두 꼭짓점이 벌어지면 그 틈으로 속이 점점이 보였다)
      var J0 = QI; for (var q0 = 0; q0 < NCH; q0++) J0[q0] = u * C[a * NCH + q0] + vv * C[b * NCH + q0] + w * C[c * NCH + q0];
      var o = rim === 'i' ? -0.003 : off(J0);
      var id = self.p.length / 3;
      self.p.push(px + nx * o, py + ny * o, pz + nz * o); self.n.push(nx, ny, nz);
      var cc = self.raw ? col : shade(col, ny); self.c.push(cc[0], cc[1], cc[2]);
      // 뼈 가중치: 세 꼭짓점 가중치를 무게대로 섞어 큰 것 4개
      // 세 꼭짓점 뼈 가중치를 무게대로 더해 큰 것 4개(낡은 패드: 꼭짓점마다 객체·정렬을 만들지 않게 작은 배열로)
      var nj = 0, cv3 = [a, b, c], cb3 = [u, vv, w];
      for (var q = 0; q < 3; q++) { if (cb3[q] <= 0) continue; for (var k = 0; k < 4; k++) { var wt = W[cv3[q] * 4 + k] * S.wk * cb3[q]; if (wt <= 0) continue; var jj = J[cv3[q] * 4 + k], f = 0; for (; f < nj; f++) if (WJ[f] === jj) { WW[f] += wt; break; } if (f === nj) { WJ[nj] = jj; WW[nj++] = wt; } } }
      var sm = 0;
      for (k = 0; k < 4; k++) {
        var bi = -1; for (f = 0; f < nj; f++) if (WW[f] > 0 && (bi < 0 || WW[f] > WW[bi])) bi = f;
        self.sj[id * 4 + k] = bi < 0 ? 0 : WJ[bi]; self.sw[id * 4 + k] = bi < 0 ? 0 : WW[bi]; if (bi >= 0) { sm += WW[bi]; WW[bi] = -1; }
      }
      for (k = 0; k < 4; k++) self.sw[id * 4 + k] /= sm || 1;
      self.src[id * 3] = a; self.src[id * 3 + 1] = b; self.src[id * 3 + 2] = c; self.bar[id * 2] = u; self.bar[id * 2 + 1] = vv; self.off[id] = o;
      keys[key] = id;
      return id;
    }
    function emitTri(ia, ib, ic, L2) {
      var Pp = self.p, Nn = self.n, a3 = ia * 3, b3 = ib * 3, c3 = ic * 3;
      var ux = Pp[b3] - Pp[a3], uy = Pp[b3 + 1] - Pp[a3 + 1], uz = Pp[b3 + 2] - Pp[a3 + 2], wx = Pp[c3] - Pp[a3], wy = Pp[c3 + 1] - Pp[a3 + 1], wz = Pp[c3 + 2] - Pp[a3 + 2];
      var d = (uy * wz - uz * wy) * (Nn[a3] + Nn[b3] + Nn[c3]) + (uz * wx - ux * wz) * (Nn[a3 + 1] + Nn[b3 + 1] + Nn[c3 + 1]) + (ux * wy - uy * wx) * (Nn[a3 + 2] + Nn[b3 + 2] + Nn[c3 + 2]);
      (L2 ? self.io : self.i).push(ia, d < 0 ? ic : ib, d < 0 ? ib : ic);
    }
    // 끝단 두께 세모: 몸 방향은 세모와 거의 수직이라 감는 방향이 들쭉날쭉했다(장터·2D 테두리에서 톱니) → 끝단 바깥쪽(tg)을 보게
    function emitRim(ia, ib, ic, tg, L2) {
      var Pp = self.p, a3 = ia * 3, b3 = ib * 3, c3 = ic * 3;
      var ux = Pp[b3] - Pp[a3], uy = Pp[b3 + 1] - Pp[a3 + 1], uz = Pp[b3 + 2] - Pp[a3 + 2], wx = Pp[c3] - Pp[a3], wy = Pp[c3 + 1] - Pp[a3 + 1], wz = Pp[c3 + 2] - Pp[a3 + 2];
      var d = (uy * wz - uz * wy) * tg[0] + (uz * wx - ux * wz) * tg[1] + (ux * wy - uy * wx) * tg[2];
      (L2 ? self.io : self.i).push(ia, d < 0 ? ic : ib, d < 0 ? ib : ic);
    }
    function centroid(poly) { var I = new Float32Array(NCH); poly.forEach(function (p) { for (var k = 0; k < NCH; k++) I[k] += p.I[k] / poly.length; }); return I; }
    for (var t = 0; t < nt; t++) {
      var a = S.rep[IX[t * 3]], b = S.rep[IX[t * 3 + 1]], c = S.rep[IX[t * 3 + 2]], fa = fv[a], fb = fv[b], fc = fv[c];
      if (fa < 0 && fb < 0 && fc < 0) continue;
      var poly = [pv(1, 0, 0, I0(a)), pv(0, 1, 0, I0(b)), pv(0, 0, 1, I0(c))], rimCuts = [];
      if (fa < 0 || fb < 0 || fc < 0) { var sp = splitPoly(poly, null, [fa, fb, fc]); poly = sp[0]; if (!poly) continue; if (sp[2].length === 2) rimCuts.push(sp[2]); }
      // clip: 더 자를 평면들(팔찌 띠처럼 세모보다 가는 띠도 곧게). 자른 곳마다 끝단 두께
      for (var ci = 0; poly && ci < clips.length; ci++) {
        var cv = poly.map(function (x) { return clips[ci](x.I); });
        if (cv.every(function (x) { return x >= 0; })) continue;
        var sc = splitPoly(poly, null, cv); poly = sc[0]; if (sc[2].length === 2) rimCuts.push(sc[2]);
      }
      if (!poly) continue;
      // 나중 평면에 잘려 나간 쪽의 끝단은 버린다
      rimCuts = rimCuts.filter(function (rc) { return clips.every(function (cf) { return cf(rc[0].I) > -1e-6 && cf(rc[1].I) > -1e-6; }); });
      var polys = [poly];
      for (var q = 0; q < cuts.length; q++) {
        // 자르는 함수: 함수 하나(0에서 자름) 또는 {s: 곧은 값(높이 등), w: 간격, o: 시작} — 줄무늬처럼 간격마다 곧게 자른다
        // (sin 같은 굽은 함수로 자르면 세모 안에서 0 지점이 틀려 줄무늬가 들쭉날쭉했다)
        var cq = cuts[q], fns = [];
        if (typeof cq === 'function') fns = [cq];
        else {
          var lo = 1e9, hi = -1e9;
          polys.forEach(function (pp) { pp.forEach(function (x) { var s = cq.s(x.I); if (s < lo) lo = s; if (s > hi) hi = s; }); });
          // 한 세모가 너무 많은 줄에 걸치면(끊어진 함수) 자르지 않는다
          if ((hi - lo) / cq.w < 24) for (var lv = Math.ceil((lo - (cq.o || 0)) / cq.w); lv * cq.w + (cq.o || 0) <= hi; lv++) (function (L) { fns.push(function (I) { return cq.s(I) - L; }); })(lv * cq.w + (cq.o || 0));
        }
        // 굽은 함수로 자른 새 점은 그 함수 값이 정확히 0이 아니라서, 아주 드물게 조각이 끝없이 늘어날 수 있다 → 한 세모에서 48조각까지만
        for (var fi = 0; fi < fns.length && polys.length < 48; fi++) {
          var nx = [];
          for (var k = 0; k < polys.length; k++) {
            var pp = polys[k], vals = pp.map(function (x) { return fns[fi](x.I); }), allIn = vals.every(function (x) { return x >= 0; }), allOut = vals.every(function (x) { return x < 0; });
            if (allIn || allOut) { nx.push(pp); continue; }
            var s2 = splitPoly(pp, null, vals); if (s2[0]) nx.push(s2[0]); if (s2[1]) nx.push(s2[1]);
          }
          polys = nx;
        }
      }
      for (k = 0; k < polys.length; k++) {
        var pl = polys[k], Ic = centroid(pl), col = g.paint ? g.paint(Ic) : [0.8, 0.8, 0.8], L2 = g.layer2 ? !!g.layer2(Ic) : false;
        var ids = pl.map(function (x) { return emitVert(t, a, b, c, x, col, null); });
        for (var r = 1; r < ids.length - 1; r++) emitTri(ids[0], ids[r], ids[r + 1], L2);
      }
      // 옷 끝단 두께(밖 껍데기 → 몸 안쪽 조금): 끝이 종이처럼 얇아 보이지 않고, 아래에서 옷 속(몸과 껍데기 사이 틈)이 안 보이게
      for (var ri = 0; g.rim !== false && ri < rimCuts.length; ri++) {
        var p0 = rimCuts[ri][0], p1 = rimCuts[ri][1], Im = lerpPV(p0, p1, 0.5).I;
        if (Math.hypot(p0.I[0] - p1.I[0], p0.I[1] - p1.I[1], p0.I[2] - p1.I[2]) < 1e-6) continue;
        var rc = typeof g.rim === 'function' ? g.rim(Im) : g.rim || (function (cc) { return [cc[0] * 0.82, cc[1] * 0.82, cc[2] * 0.82]; })(g.paint ? g.paint(Im) : [0.8, 0.8, 0.8]);
        var L2r = g.layer2 ? !!g.layer2(Im) : false, Cin = centroid(poly);
        var o0 = emitVert(t, a, b, c, p0, rc, 'o'), o1 = emitVert(t, a, b, c, p1, rc, 'o'), i0 = emitVert(t, a, b, c, p0, rc, 'i'), i1 = emitVert(t, a, b, c, p1, rc, 'i');
        var tg = [Im[0] - Cin[0], Im[1] - Cin[1], Im[2] - Cin[2]];   // 옷 안쪽 → 끝단 쪽(테두리 방향을 바깥으로 기울이기)
        rimAcc.push([o0, tg], [o1, tg], [i0, tg], [i1, tg]);
        emitRim(o0, o1, i1, tg, L2r); emitRim(o0, i1, i0, tg, L2r);
      }
    }
    // 끝단 테두리 꼭짓점 방향: 몸 표면 방향을 끝단 바깥쪽으로 기울인다(2D 그림 테두리가 끝단에도 생기게)
    var tsum = {};
    rimAcc.forEach(function (q) { var s = tsum[q[0]] || (tsum[q[0]] = [0, 0, 0]); s[0] += q[1][0]; s[1] += q[1][1]; s[2] += q[1][2]; });
    Object.keys(tsum).forEach(function (id) {
      var n = [self.n[id * 3], self.n[id * 3 + 1], self.n[id * 3 + 2]], tg = tsum[id], dn = dot(tg, n);
      tg = nrmz([tg[0] - n[0] * dn, tg[1] - n[1] * dn, tg[2] - n[2] * dn]);
      var r = nrmz([n[0] * 0.45 + tg[0], n[1] * 0.45 + tg[1], n[2] * 0.45 + tg[2]]);
      self.n[id * 3] = r[0]; self.n[id * 3 + 1] = r[1]; self.n[id * 3 + 2] = r[2];
    });
    return this;
  };
  // 작은 장식(단추·주머니·신발 밑창·팔찌)을 붙일 곳: 뼈 이름이면 그 뼈만, 점이면 그 자리에서 가장 가까운 몸 꼭짓점의 가중치(그 자리 살과 같이 움직임)
  M.prototype.part = function (at, fn, ok) {
    var s = this.p.length / 3; fn(); var e = this.p.length / 3, S = this.S;
    if (!S) return this;
    var Jv = [0, 0, 0, 0], Wv = [1, 0, 0, 0];
    if (typeof at === 'string') Jv[0] = S.bi[at] || 0;
    else { var v = S.near(at, ok); if (v >= 0) for (var k = 0; k < 4; k++) { Jv[k] = S.B.j[v * 4 + k]; Wv[k] = S.B.w[v * 4 + k] * S.wk; } }
    for (var q = s; q < e; q++) for (k = 0; k < 4; k++) { this.sj[q * 4 + k] = Jv[k]; this.sw[q * 4 + k] = Wv[k]; }
    return this;
  };
  // 캐릭터 묶음(glb_pack.py) → body. 한 번 풀면 묶음에 붙여 둔다
  function bodyFromPack(D) {
    if (!D) return null;
    if (D._body) return D._body;
    function dec(s, T) { var bin = atob(s), u = new Uint8Array(bin.length); for (var i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i); return new T(u.buffer); }
    var nv = D.v, pq = dec(D.pos, Int16Array), nq = dec(D.nrm, Int8Array), Jq = dec(D.j, Uint8Array), Wq = dec(D.w, Uint8Array);
    var pos = new Float32Array(nv * 3), nrm = new Float32Array(nv * 3), w = new Float32Array(nv * 4);
    for (var v = 0; v < nv; v++) {
      for (var c = 0; c < 3; c++) { pos[v * 3 + c] = D.lo[c] + (pq[v * 3 + c] + 32768) * D.sc[c]; nrm[v * 3 + c] = nq[v * 3 + c] / 127; }
      var t = 0; for (c = 0; c < 4; c++) t += Wq[v * 4 + c];
      for (c = 0; c < 4; c++) w[v * 4 + c] = Wq[v * 4 + c] / (t || 1);
    }
    var body = { pos: pos, nrm: nrm, j: Jq, w: w, idx: dec(D.idx, D.idx32 ? Uint32Array : Uint16Array), bones: D.bones.map(function (b) { return { name: b.name, rest: restOf(b.ibm) }; }), tailBox: D.anchors && D.anchors.tail_box };
    try { Object.defineProperty(D, '_body', { value: body, enumerable: false, configurable: true }); } catch (e) { D._body = body; }
    return body;
  }
  // 묶음 행렬(열 우선)의 역행렬의 이동 부분 = 뼈의 쉬는 자세 위치
  function restOf(m) {
    var a = m[0], b = m[4], c = m[8], d = m[1], e = m[5], f = m[9], g = m[2], h = m[6], i = m[10];
    var C00 = e * i - f * h, C01 = -(d * i - f * g), C02 = d * h - e * g, det = a * C00 + b * C01 + c * C02 || 1;
    var r = [[C00, -(b * i - c * h), b * f - c * e], [C01, a * i - c * g, -(a * f - c * d)], [C02, -(a * h - b * g), a * e - b * d]], t = [m[12], m[13], m[14]];
    return [0, 1, 2].map(function (q) { return -(r[q][0] * t[0] + r[q][1] * t[1] + r[q][2] * t[2]) / det; });
  }

  // ---------------- 아이템 ----------------
  // 공통 치수: r 머리 반지름, top 머리 꼭대기, cz 머리 가운데 앞뒤, eyeZ(x) 눈 높이에서 얼굴 표면 앞(z)
  function dims(A) {
    var r = A.head_r || 0.22, top = A.crown || 0.9, cz = (A.face_z || 0.2) - r;
    return {
      hy: A.head_y || top - r, ht: A.height || 1,
      r: r, top: top, cz: cz, eye: A.eye_y || top - r * 0.8,
      // 눈 자리(2026-12-22): 진짜 눈 가운데 x(eye_x)와 눈 높이의 얼굴 겉면(eyz: x 2cm마다 z) — 예전엔 머리 비율로 어림해서 안경이 눈썹에 걸리거나 얼굴에서 떠 있었다
      ex: A.eye_x || r * 0.36, noseT: A.nose_t || 0, lip: A.lip || null, nosP: A.nose || null,   // lip [입꼬리 위 높이, 가운데 앞 z, 옆(x 6cm) 앞 z] · nose [코 가운데 높이, 앞 z]
      eyeZ: function (x) {
        var T = A.eyz, f = Math.abs(x) / 0.02, i = Math.floor(f);
        if (T && i < T.length - 1) return T[i] + (T[i + 1] - T[i]) * (f - i) + 0.012;
        return (T ? Math.min(T[T.length - 1], cz + Math.sqrt(Math.max(0, r * r - x * x))) : cz + Math.sqrt(Math.max(0, r * r - x * x))) + 0.012;
      },
      NK: neckModel(A),
      ny: A.neck_y || 0.45, nr: A.neck_r || 0.17, nzf: A.neck_zf || 0.11, nzb: A.neck_zb || -0.12,
      ch: A.chest_y || 0.36, bz: A.back_z || -0.15, fz: A.belly_z || 0.15,
      // 높이 y에서 몸 앞면(가운데)의 z: 목 앞(neck_zf) → 가슴 앞(belly_z)을 잇고, 그 아래는 배가 조금 더 나온다.
      // 목 높이 값만 쓰면 가슴이 앞으로 나온 동물에서 목걸이 가운데·넥타이·스카프 끝이 가슴 속에 묻혔다(점검에서 찾음)
      fzAt: function (y) {
        var ny = A.neck_y || 0.45, ch = A.chest_y || 0.36, f0 = A.neck_zf || 0.11, f1 = A.belly_z || 0.15;
        if (y >= ny) return f0;
        if (y >= ch) return f0 + (f1 - f0) * (ny - y) / Math.max(0.03, ny - ch);
        return f1 + Math.min(0.03, (ch - y) * 0.2);
      },
      // 손: 오른손 손목(hand_r)에서 손끝 쪽(hand_r_dir)으로 조금 간 곳 = 손에 쥐는 자리
      hand: (function () { var h = A.hand_r || [-0.3, 0.32, 0.0], d = A.hand_r_dir || [-0.8, -0.6, 0]; return [h[0] + d[0] * 0.045, h[1] + d[1] * 0.045, h[2] + d[2] * 0.045 + 0.02]; })(),
      H: headModel(A, r, top, cz),
      muz: A.muz || null   // 주둥이·코 공 [[x, y, z, rx, ry, rz], …](원래 모습만 — 잰 머리 모양 hprof에 주둥이가 안 들어 있어서, 마스크가 주둥이를 덮게)
    };
  }
  // ---- 목·어깨·가슴 겉면(2026-12-22): 목걸이·메달 끈·넥타이가 몸에 묻히거나 떠 있던 것 → 잰 겉면(nprof)을 따라 걸침 ----
  // nprof = {y: 맨 위 높이, d: 간격, m: 층 수, n: 둘레 칸, z: 가운데 앞뒤, r: [...]}: 높이마다 (0, y, z)에서 둘레 각 a(0 = +x, π/2 = 앞)로 겉면까지 거리
  function neckModel(A) {
    var N = A.nprof, ny = A.neck_y || 0.45, nr = A.neck_r || 0.17, zf = A.neck_zf || 0.11, zb = A.neck_zb || -0.12, zc = N ? N.z : (zf + zb) / 2;
    // 빈 칸(그 높이에 몸이 없음 = 0)은 바로 아래 높이 값으로
    var F = N ? N.r.slice() : null; if (N) for (var l = N.m - 2; l >= 0; l--) for (var c0 = 0; c0 < N.n; c0++) if (!(F[l * N.n + c0] > 0)) F[l * N.n + c0] = F[(l + 1) * N.n + c0];
    function R(a, y) {
      if (!N) {   // 잰 값이 없으면 목 타원 + 아래로 갈수록 가슴·등까지 넓게
        var k = Math.max(0, Math.min(1, (ny - y) / Math.max(0.04, ny - (A.chest_y || 0.36)))), s = Math.sin(a), c = Math.cos(a);
        var rz = s > 0 ? (zf - zc) * (1 - k) + ((A.belly_z || 0.15) - zc) * k : (zc - zb) * (1 - k) + (zc - (A.back_z || -0.15)) * k, rx = nr * (0.92 + 0.12 * k);
        return 1 / Math.hypot(c / rx, s / rz);
      }
      var f = Math.max(0, Math.min(N.m - 1.0001, (N.y - y) / N.d)), i = Math.floor(f), t = f - i, g = a / TAU * N.n; g = ((g % N.n) + N.n) % N.n;
      var j = Math.floor(g) % N.n, j1 = (j + 1) % N.n, u = g - Math.floor(g), q = function (l) { return F[l * N.n + j] * (1 - u) + F[l * N.n + j1] * u; };
      return q(i) * (1 - t) + q(i + 1) * t;
    }
    var K = { zc: zc, R: R };
    // 점이 몸속인지(어깨 위 겉면 찾기)
    K.inside = function (x, y, z) {
      var r = Math.hypot(x, z - zc), a = Math.atan2(z - zc, x);
      if (!N) return y < ny - 0.005 && r < R(a, y);
      if (y > N.y) return false;
      var i = Math.min(N.m - 1, Math.round((N.y - y) / N.d)), g = Math.round(a / TAU * N.n); g = ((g % N.n) + N.n) % N.n;
      return N.r[i * N.n + g] > 0 && r < R(a, y);
    };
    K.at = function (a, y, off) { var q = R(a, y) + (off || 0); return [Math.cos(a) * q, y, zc + Math.sin(a) * q]; };
    // 겉면 바깥 방향
    K.nrm = function (a, y) { var p = K.at(a - 0.12, y), q = K.at(a + 0.12, y), u = K.at(a, y - 0.012), v = K.at(a, y + 0.012), n = nrm3(crs3(sub3(q, p), sub3(v, u))), d = [Math.cos(a), 0, Math.sin(a)]; return dot3(n, d) < 0 ? [-n[0], -n[1], -n[2]] : n; };
    // 목에 걸친 줄의 한 점: 둘레 t(0~1, 앞 가운데에서 시작), drop 앞이 내려간 만큼, k 클수록 V자, off 겉면에서 띄움
    K.hang = function (t, drop, k, off) {
      var a = Math.PI / 2 + t * TAU, s = (Math.sin(a) + 1) / 2, y = ny - 0.012 - drop * Math.pow(s, k || 3), n = K.nrm(a, y), p = K.at(a, y, 0);
      return { p: [p[0] + n[0] * off, p[1] + n[1] * off, p[2] + n[2] * off], n: n, a: a };
    };
    K.front = function (y, off) { return K.at(Math.PI / 2, y, off); };
    return K;
  }
  // 몸 모양에서 목 둘레 겉면 재기(원래 모습 orig_rig.js가 씀. 동물은 pack_fix.py가 같은 방법으로 재어 anchors.nprof에 넣음)
  function neckProf(pos, idx, skip, ny, zc) {
    var n = 24, mm = 13, d = 0.015, y0 = ny + 0.03, r = [], nt = idx.length / 3;
    for (var l = 0; l < mm; l++) {
      var y = y0 - l * d + 1e-5, row = []; for (var j = 0; j < n; j++) row.push(0);
      for (var t = 0; t < nt; t++) {
        var v = [idx[t * 3], idx[t * 3 + 1], idx[t * 3 + 2]]; if (skip(v[0])) continue;
        var S = []; for (var e = 0; e < 3; e++) { var a = v[e] * 3, b = v[(e + 1) % 3] * 3, ya = pos[a + 1] - y, yb = pos[b + 1] - y; if ((ya < 0) !== (yb < 0)) { var k = ya / (ya - yb); S.push([pos[a] + (pos[b] - pos[a]) * k, pos[a + 2] + (pos[b + 2] - pos[a + 2]) * k - zc]); } }
        if (S.length < 2) continue;
        for (j = 0; j < n; j++) { var c = Math.cos(j / n * TAU), s = Math.sin(j / n * TAU), h0 = S[0][0] * s - S[0][1] * c, h1 = S[1][0] * s - S[1][1] * c; if ((h0 < 0) === (h1 < 0)) continue; var q = h0 / (h0 - h1), R = (S[0][0] + (S[1][0] - S[0][0]) * q) * c + (S[0][1] + (S[1][1] - S[0][1]) * q) * s; if (R > row[j]) row[j] = R; }
      }
      r = r.concat(row.map(function (x) { return +x.toFixed(4); }));
    }
    return { y: +y0.toFixed(4), d: d, m: mm, n: n, z: zc, r: r };
  }
  var OVER = 0.009;   // 목에 거는 것은 윗옷(두께 약 1cm) 위로 보이게 이만큼 띄움(예전엔 메달 끈이 티셔츠 속에 묻혔음)
  // 목에 건 줄: 겉면을 따라 도는 납작한 끈(w 반너비, h 반두께)
  function hangRope(m, D, drop, k, w, h, col, nu) {
    var N = 72, pts = []; for (var i = 0; i < N; i++) pts.push(D.NK.hang(i / N, drop, k, h * 0.7 + OVER));
    function fr(u) {
      var f = (u % 1) * N, i = Math.floor(f) % N, j = (i + 1) % N, t = f - Math.floor(f), A = pts[i], B = pts[j], p = [0, 1, 2].map(function (q) { return A.p[q] * (1 - t) + B.p[q] * t; }), n = nrm3([0, 1, 2].map(function (q) { return A.n[q] * (1 - t) + B.n[q] * t; }));
      var g = nrm3(sub3(pts[(i + 2) % N].p, pts[(i + N - 1) % N].p)), s = nrm3(crs3(n, g)); return { p: p, n: n, s: s };
    }
    m.surf(function (u, v) { var F = fr(u), a = v * TAU, x = Math.cos(a) * w, y = Math.sin(a) * h; return [F.p[0] + F.s[0] * x + F.n[0] * y, F.p[1] + F.s[1] * x + F.n[1] * y, F.p[2] + F.s[2] * x + F.n[2] * y]; },
      nu || 72, 8, col, function (P, u) { return fr(u).p; });
  }
  // 줄을 따라 같은 간격으로 놓을 자리들
  function hangSpots(D, drop, k, off, n) {
    var N = 240, L = [0], P = []; for (var i = 0; i <= N; i++) { P.push(D.NK.hang(i / N, drop, k, off + OVER)); if (i) L.push(L[i - 1] + Math.hypot.apply(null, sub3(P[i].p, P[i - 1].p))); }
    var out = [], j = 0; if (n < 0) n = Math.max(6, Math.round(L[N] / -n));
    for (var q = 0; q < n; q++) { var w = L[N] * q / n; while (j < N - 1 && L[j + 1] < w) j++; out.push(P[j + 1 - (w - L[j] < L[j + 1] - w ? 1 : 0)]); }
    return out;
  }
  // 겉면에 붙은 작은 판: 점 p·방향 n에 맞춘 자리(x 오른쪽, y 위, z 바깥)
  function onSkin(H, dz) { var n = H.n, x = nrm3(crs3([0, 1, 0], n)), y = crs3(n, x), p = H.p; return function (v) { var z = v[2] + (dz || 0); return [p[0] + x[0] * v[0] + y[0] * v[1] + n[0] * z, p[1] + x[1] * v[0] + y[1] * v[1] + n[1] * z, p[2] + x[2] * v[0] + y[2] * v[1] + n[2] * z]; }; }
  // 가방 끈: x = s·x0 옆 자리에서 몸 겉면을 따라 가슴 앞 → 어깨 위 → 등으로 한 바퀴(예전엔 어깨에서 몸속에 묻히거나 떠 있었음)
  function overStrap(m, D, s, x0, w, col) {
    var NK = D.NK, cy = D.ny - 0.1, cz = NK.zc, N = 26, P = [], q;
    for (q = 0; q <= N; q++) {
      var ph = -0.45 + (Math.PI + 0.9) * q / N, c = Math.cos(ph), sn = Math.sin(ph), r = 0.03;
      while (r < 0.3 && NK.inside(x0, cy + sn * r, cz + c * r)) r += 0.003;
      P.push(r);
    }
    for (var it = 0; it < 2; it++) P = P.map(function (r, k) { return Math.max(r, (P[Math.max(0, k - 1)] + 2 * r + P[Math.min(N, k + 1)]) / 4); });
    var pts = P.map(function (r, k) { var ph = -0.45 + (Math.PI + 0.9) * k / N; return [0, cy + Math.sin(ph) * (r + 0.011), cz + Math.cos(ph) * (r + 0.011)]; });
    function at(u) { var f = u * N, i = Math.min(N - 1, Math.floor(f)), t = f - i, A = pts[i], B = pts[i + 1]; return [s * x0, A[1] * (1 - t) + B[1] * t, A[2] * (1 - t) + B[2] * t]; }
    m.surf(function (u, v) {
      var p = at(u), a = at(Math.max(0, u - 0.03)), b = at(Math.min(1, u + 0.03)), n = nrm3([0, -(b[2] - a[2]), b[1] - a[1]]), an = v * TAU, x = Math.cos(an) * w, y = Math.sin(an) * 0.007;
      if (n[1] * (p[1] - cy) + n[2] * (p[2] - cz) < 0) n = [0, -n[1], -n[2]];
      return [p[0] + x, p[1] + n[1] * y, p[2] + n[2] * y];
    }, 36, 8, col, function (P, u) { return at(u); });
  }
  // ---- 머리 모양(2026-11-25): head_measure.mjs가 잰 머리 타원체(hfit)·방향마다 겉면 거리(hprof)·귀(ears) ----
  // 선생님: "헤드폰·털 귀마개가 귀를 뚫고 지나가, 땀 머리띠는 앞에서 끊어져 있어" — 머리를 공 하나로만 보던 것을 실제 머리 겉면과 귀로.
  // 잰 값이 없는 옛 묶음은 공(예전과 같음)
  var HE = 13, HA = 24;
  function headModel(A, r, top, cz) {
    var f = A.hfit || [A.head_y || top - r, cz, r, Math.max(0.12, top - (A.head_y || top - r)), r], pr = A.hprof && A.hprof.length === HE * HA ? A.hprof : null;
    var H = { c: [0, f[0], f[1]], rx: f[2], ry: f[3], rz: f[4], measured: !!pr, ears: [] };
    // 방향 d(단위)로 가운데에서 겉면까지 거리
    H.R = function (d) {
      if (!pr) return 1 / Math.hypot(d[0] / H.rx, d[1] / H.ry, d[2] / H.rz);
      var el = Math.asin(Math.max(-1, Math.min(1, d[1]))) * 180 / Math.PI, az = Math.atan2(d[2], d[0]) * 180 / Math.PI;
      if (az < 0) az += 360;
      var fi = Math.max(0, Math.min(HE - 1.0001, (el + 40) / 10)), i0 = Math.floor(fi), ti = fi - i0, fj = az / 15, j0 = Math.floor(fj) % HA, j1 = (j0 + 1) % HA, tj = fj - Math.floor(fj);
      var a = pr[i0 * HA + j0] * (1 - tj) + pr[i0 * HA + j1] * tj, b = pr[(i0 + 1) * HA + j0] * (1 - tj) + pr[(i0 + 1) * HA + j1] * tj;
      return a * (1 - ti) + b * ti;
    };
    // 높이각 el·둘레 az(라디안: 0 = 오른쪽 +x, π/2 = 앞)에서 겉면 + off
    H.dir = function (el, az) { return [Math.cos(el) * Math.cos(az), Math.sin(el), Math.cos(el) * Math.sin(az)]; };
    H.at = function (el, az, off) { var d = H.dir(el, az), R = H.R(d) + (off || 0); return [H.c[0] + d[0] * R, H.c[1] + d[1] * R, H.c[2] + d[2] * R]; };
    // 겉면 바깥 방향(이웃 점으로 잰 면 방향)
    H.nrm = function (el, az) {
      if (Math.cos(el) < 1e-4) return H.dir(el, az);   // 머리 꼭대기 극점: 둘레 방향 차이가 0이라 바로 위 방향
      var e = 0.03, p0 = H.at(el - e, az), p1 = H.at(el + e, az), q0 = H.at(el, az - e), q1 = H.at(el, az + e);
      var n = nrm3(crs3(sub3(q1, q0), sub3(p1, p0))), d = H.dir(el, az);
      return dot3(n, d) < 0 ? [-n[0], -n[1], -n[2]] : n;
    };
    (A.ears || []).forEach(function (E) {
      var ax = nrm3(sub3(E.t, E.b)), e1 = nrm3(E.e1), e2 = crs3(ax, e1), L = Math.hypot(E.t[0] - E.b[0], E.t[1] - E.b[1], E.t[2] - E.b[2]);
      H.ears.push({ b: E.b, t: E.t, ax: ax, e1: e1, e2: e2, L: L, s: E.s.map(function (q) { return { t: q[0], c: [q[1], q[2], q[3]], a: Math.max(0.008, q[4]), b: Math.max(0.008, q[5]), pg: q[6] && q[6].length === 48 ? q[6] : null }; }) });
    });
    // 점 p에서 가장 가까운 귀 겉면까지 어림 거리(음수 = 귀 속). 마디마다 납작한 타원체로 봄
    H.earDist = function (p) {
      var best = 1;
      H.ears.forEach(function (E) {
        var hl = E.L * 1.12 / Math.max(1, E.s.length - 1) * 0.75;
        E.s.forEach(function (S) {
          var d = sub3(p, S.c), x = dot3(d, E.e1) / S.a, y = dot3(d, E.e2) / S.b, z = dot3(d, E.ax) / hl, q = Math.hypot(x, y, z);
          var dd = (q - 1) * Math.min(S.a, S.b, hl);
          if (dd < best) best = dd;
        });
      });
      return best;
    };
    return H;
  }
  // 머리 겉면을 따라 가는 띠(헤드폰 머리띠·땀 머리띠): path(u) → [el, az] (u 0..1), w 너비, th 두께, gap 띄우기, col(u, v) 또는 색
  // 단면은 둥근 네모(v 0..1이 한 바퀴). closed: 고리
  function strap(m, H, path, w, th, gap, col, o) {
    o = o || {}; var nu = o.nu || 48, e = 1e-3;
    // 겉면 거리를 길 따라 고르게(잰 값의 작은 들쭉날쭉 → 띠가 물결치지 않게): 이웃 중 큰 값 → 평균
    var NR = 96, RR = [], RS = [];
    for (var k0 = 0; k0 <= NR; k0++) { var q0 = path(k0 / NR); RR.push(H.R(H.dir(q0[0], q0[1]))); }
    for (k0 = 0; k0 <= NR; k0++) { var a = 0, c = 0; for (var d0 = -4; d0 <= 4; d0++) { var kk = k0 + d0; if (o.closed) kk = (kk + NR) % NR; else if (kk < 0 || kk > NR) continue; var mx = 0; for (var d1 = -2; d1 <= 2; d1++) { var k2 = kk + d1; if (o.closed) k2 = (k2 + NR) % NR; else k2 = Math.max(0, Math.min(NR, k2)); mx = Math.max(mx, RR[k2]); } a += mx; c++; } RS.push(a / c); }
    function base(u) {
      var q = path(u), x = u * NR, i = Math.min(NR - 1, Math.floor(x)), f = x - i, R = RS[i] + (RS[i + 1] - RS[i]) * f, d = H.dir(q[0], q[1]), r = R + gap + th / 2;
      return { p: [H.c[0] + d[0] * r, H.c[1] + d[1] * r, H.c[2] + d[2] * r], n: H.nrm(q[0], q[1]) };
    }
    function frameAt(u) {
      var b = base(u), a0 = base(o.closed ? (u - e + 1) % 1 : Math.max(0, u - e)), a1 = base(o.closed ? (u + e) % 1 : Math.min(1, u + e));
      var tg = nrm3(sub3(a1.p, a0.p)), n = nrm3(sub3(b.n, [tg[0] * dot3(b.n, tg), tg[1] * dot3(b.n, tg), tg[2] * dot3(b.n, tg)])), bn = crs3(tg, n);
      return [b.p, n, bn];
    }
    var cache = [];
    for (var k = 0; k <= nu; k++) cache.push(frameAt(k / nu));
    return m.surf(function (u, v) {
      var k = Math.round(u * nu), F = cache[o.closed && k === nu ? 0 : k], a = v * TAU, c = Math.cos(a), s = Math.sin(a);
      var px = (c < 0 ? -1 : 1) * Math.pow(Math.abs(c), 0.45) * w / 2, py = (s < 0 ? -1 : 1) * Math.pow(Math.abs(s), 0.6) * th / 2;
      return [F[0][0] + F[2][0] * px + F[1][0] * py, F[0][1] + F[2][1] * px + F[1][1] * py, F[0][2] + F[2][2] * px + F[1][2] * py];
    }, nu, o.nv || 12, col, function (P, u) { var k = Math.round(u * nu), F = cache[o.closed && k === nu ? 0 : k]; return F[0]; });
  }
  var C = {
    red: hex(0xe8464e), red2: hex(0xc7333c), white: hex(0xfaf7f2), straw: hex(0xf3d37b), straw2: hex(0xe2bb5a), pink: hex(0xff79b4), pink2: hex(0xff4f9a),
    green: hex(0x6bbf59), yellow: hex(0xffd84f), purple: hex(0x6c4fd6), gold: hex(0xffc934), gold2: hex(0xe0a414), ruby: hex(0xe8364f), sapph: hex(0x3d7bff),
    frame: hex(0x4a3426), lens: hex(0x1f2433), scarf: hex(0xfc9496), scarf2: hex(0xff6f7d), mint: hex(0xa2d094), mint2: hex(0xb6e0a6), mint3: hex(0xe2f4d8),
    strap: hex(0x86bf76), blue: hex(0x3c7bf0), cape: hex(0xd8353f), feather: hex(0xfdfdff), feather2: hex(0xcfe3ff), silver: hex(0xdfe6ee), flame: hex(0xffa21f), flame2: hex(0xffe066), gray: hex(0x5b6472)
  };
  // ---- 몸에 입는 옷의 자리(cover: 0 이상이면 옷) ----
  // 윗옷: sleeve 소매 끝(팔 마디 0 어깨 · 1 팔꿈치 · 2 손목, 0이면 민소매), hem 밑단(엉덩이 관절 높이 + 값), neck 목둘레를 목 높이에서 내리는 만큼, v 앞 V자 깊이
  function coverTop(S, o) {
    o = o || {};
    var hem = S.hipY + (o.hem === undefined ? 0.014 : o.hem), nk = S.neckY - (o.neck === undefined ? 0.012 : o.neck), sl = o.sleeve || 0, seg = S.armSeg;
    // 소매 끝(2026-11-25 선생님: "반팔 소매가 누더기처럼 지그재그") — 팔 마디 값(AT)은 세모 안에서 곧게 섞이지 않아 0 자리가 들쭉날쭉했다 →
    // 소매는 조금 넉넉히 덮고(cover), 끝은 그 자리 팔 뼈에 수직인 평면으로 곧게 자른다(clips). 끝 1.6cm는 접어 올린 단(cuff: 조금 어둡고 도톰하게)
    var sp = [0, 1].map(function (s) {
      var ch = S.arm[s], k = Math.min(2, Math.floor(sl)), f = sl - k, a = ch[k], b = ch[k + 1], d = nrmz(sub(b, a));
      return { p: [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, a[2] + (b[2] - a[2]) * f], d: d };
    });
    function sideD(I, s) { var q = sp[s]; return (q.p[0] - I[CX]) * q.d[0] + (q.p[1] - I[CY]) * q.d[1] + (q.p[2] - I[CZ]) * q.d[2]; }   // 어깨 쪽이 +
    function armK(I) { return (1 - sstep(0.04, 0.18, I[MS])) * 0.3; }   // 몸통(고르게 편 팔 가중치가 작음)은 자르지 않게 크게
    var cf = function (I) {
      var y = I[CY], ax = Math.abs(I[CX]), neckY = nk + Math.max(0, ax - 0.12) * 1.2;
      if (o.v && I[CNZ] > 0) neckY -= Math.max(0, o.v - ax * (o.vk || 2.4)) * sstep(0.05, 0.4, I[CNZ]);
      var fT = Math.min(y - hem, neckY - y), fA = sl > 0 ? (sl + 0.3 - I[AT]) * seg : -0.03, wa = sstep(0.3, 0.7, I[MA]);
      // 머리: 머리 뼈 가중치는 목 둘레에서 들쭉날쭉해서(목둘레가 톱니처럼 보임) 머리를 공으로 보고 그 밖만
      var hd = Math.hypot(I[CX] - S.H.c[0], I[CY] - S.H.c[1], I[CZ] - S.H.c[2]) - S.H.r * (o.hr || 0.92);
      if (y > nk - 0.02) hd = Math.min(hd, (I[CNY] + 0.12) * 0.12 + Math.max(0, nk - y) * 6 + Math.max(0, 0.15 - ax) * 2);   // 목선 위에서 아래를 보는 면 = 볼 밑(머리)이지 어깨가 아님 — 볼에 옷 조각이 붙던 것
      // 다리 가중치로 빼면 허벅지 앞이 빠져 밑단이 V자로 가랑이까지 내려갔다 → 밑단 높이로만 자른다(발만 뺌)
      return Math.min(fT * (1 - wa) + fA * wa, hd, (0.85 - I[MH]) * 0.15, (0.5 - I[MF]) * 0.15, I[TL]);
    };
    cf.one = 1;
    if (sl > 0) {
      cf.clips = [0, 1].map(function (s) { return function (I) { return ((s ? I[CX] < 0 : I[CX] >= 0) ? sideD(I, s) : 0.3) + armK(I); }; });
      cf.cuffD = function (I) { var s = I[CX] >= 0 ? 0 : 1; return sideD(I, s) + armK(I); };
    }
    return cf;
  }
  // 바지: leg 바지 끝(다리 마디 0 엉덩이 · 1 무릎 · 2 발목), waist 허리 높이 더하기
  function coverPants(S, o) {
    o = o || {};
    var wy = S.waistY + (o.waist || 0), le = o.leg || 1.9, seg = S.legSeg;
    var cf = function (I) {
      var y = I[CY], wl = sstep(0.3, 0.7, I[ML] + I[MF]), fT = wy - y, fL = (le - I[LT]) * seg;
      return Math.min(fT, fT * (1 - wl) + fL * wl, (0.5 - I[MA]) * 0.15, (0.45 - I[MF] * (o.foot ? 0 : 1)) * 0.15, I[TL], (0.4 - I[MH]) * 0.15);
    };
    cf.thin = function (I) { return 1 - 0.6 * sstep(S.hipY + 0.008, S.hipY + 0.03, I[CY]); };   // 허리 쪽은 얇게 — 윗옷 밑에서 바지 허리가 점점이 비치지 않게
    return cf;
  }
  // 신발: top 발목 관절 높이 + 값까지(장화는 크게), front 앞쪽만(슬리퍼: 발 가운데 z + 값보다 앞)
  function coverShoes(S, o) {
    o = o || {};
    var top = (S.foot[0].a[1] + S.foot[1].a[1]) / 2 + (o.top === undefined ? 0.012 : o.top), tilt = o.tilt === undefined ? ((o.top || 0) < 0.05 && o.front === undefined ? TILT : 0) : o.tilt;
    return function (I) {
      // 입구는 발등 쪽으로 갈수록 높게(예전엔 똑바로 잘려서 발등 살이 다 나오고 신발 끈이 맨살 위에 떠 있었다)
      var tp = top; if (tilt) tp += tilt * Math.max(0, I[CZ] - S.foot[I[CX] >= 0 ? 0 : 1].a[2]);
      var f = Math.min(tp - I[CY], (I[ML] + I[MF] - 0.55) * 0.15, (0.5 - I[MA]) * 0.2, I[TL]);
      if (o.front !== undefined) { var F = S.foot[I[CX] >= 0 ? 0 : 1]; f = Math.min(f, I[CZ] - (F.cz + o.front)); }
      return f;
    };
  }
  // 몸 앞(dir 1)·뒤(-1) 표면의 z: 그 높이·x에서 몸통 꼭짓점 중 가장 앞(뒤)
  // 몸통 세모(팔·머리·꼬리 빼고)만 모아 둔 것: 겉면 z를 세모에서 정확히 잼(예전엔 가까운 꼭짓점만 봐서, 꼭짓점이 드문 가슴에서는 엉뚱한 깊이 → 단추·끈·무늬가 옷 속에 묻혔음)
  function torsoTris(S) {
    if (S.tt) return S.tt;
    var C2 = S.ch, I = S.B.idx, L = [];
    for (var t = 0; t < I.length; t += 3) { var ok = true; for (var k = 0; k < 3; k++) { var o = I[t + k] * NCH; if (C2[o + MA] > 0.75 || C2[o + MH] > 0.75 || (S.B.tailBox && C2[o + TL] < 0)) ok = false; } if (ok) L.push(I[t] * NCH, I[t + 1] * NCH, I[t + 2] * NCH); }
    return S.tt = L;
  }
  function surfZ(S, x, y, dir, tol) {
    var T = torsoTris(S), c = S.ch, hit = null;
    for (var t = 0; t < T.length; t += 3) {
      var a = T[t], b = T[t + 1], d = T[t + 2], ay = c[a + 1], by = c[b + 1], dy = c[d + 1];
      if ((ay < y && by < y && dy < y) || (ay > y && by > y && dy > y)) continue;
      var ax = c[a], bx = c[b], dx = c[d]; if ((ax < x && bx < x && dx < x) || (ax > x && bx > x && dx > x)) continue;
      var den = (by - dy) * (ax - dx) + (dx - bx) * (ay - dy); if (Math.abs(den) < 1e-12) continue;
      var u = ((by - dy) * (x - dx) + (dx - bx) * (y - dy)) / den, v = ((dy - ay) * (x - dx) + (ax - dx) * (y - dy)) / den, w = 1 - u - v;
      if (u < -1e-4 || v < -1e-4 || w < -1e-4) continue;
      var z = u * c[a + 2] + v * c[b + 2] + w * c[d + 2]; if (hit === null || (dir > 0 ? z > hit : z < hit)) hit = z;
    }
    return hit === null ? surfNear(S, x, y, dir, tol) : hit;
  }
  // 겉면이 기운 만큼(옷은 겉면 방향으로 뜨니 z로는 더 나옴): 앞으로 띄울 거리에 곱함
  function slopeK(S, x, y) { var e = 0.012, a = (frontZ(S, x + e, y) - frontZ(S, x - e, y)) / (2 * e), b = (frontZ(S, x, y + e) - frontZ(S, x, y - e)) / (2 * e); return Math.min(1.8, Math.hypot(1, a, b)); }
  function surfNear(S, x, y, dir, tol) {
    var C2 = S.ch, best = dir > 0 ? -1 : 1, t = tol || 0.012;
    for (var v = 0; v < S.nv; v++) {
      var o = v * NCH; if (Math.abs(C2[o] - x) > t || Math.abs(C2[o + 1] - y) > t || C2[o + MA] > 0.5 || C2[o + MH] > 0.5) continue;
      if (dir < 0 && S.B.tailBox && C2[o + TL] < 0) continue;   // 꼬리 상자가 있는 동물(여우): 꼬리 뒤가 아니라 등 표면에(후드 등)
      if (dir > 0 ? C2[o + 2] > best : C2[o + 2] < best) best = C2[o + 2];
    }
    return Math.abs(best) === 1 ? (dir > 0 ? 0.15 : -0.15) : best;
  }
  var TILT = 0.42;
  // 발등 앞선: 발 가운데 세로 단면에서 높이마다 가장 앞 z → 신발 입구(top 높이, 앞으로 기운 평면)에서 d만큼 앞코 쪽으로 내려온 겉면의 자리·방향(신발 끈·리본을 발등에 꼭 붙게)
  function instep(S, s, top, d) {
    var F = S.foot[s], C2 = S.ch, L = [], n = 24, y0 = 0.015, dy = 0.006;
    for (var k = 0; k < n; k++) L.push(-9);
    for (var v = 0; v < S.nv; v++) {
      var o = v * NCH; if (C2[o + ML] + C2[o + MF] < 0.5 || (s ? C2[o] > 0 : C2[o] < 0) || Math.abs(C2[o] - F.cx) > 0.02 || C2[o + 2] < F.a[2]) continue;
      var q = Math.round((C2[o + 1] - y0) / dy); for (var e = -1; e <= 1; e++) if (q + e >= 0 && q + e < n && C2[o + 2] > L[q + e]) L[q + e] = C2[o + 2];
    }
    var P = []; for (k = 0; k < n; k++) if (L[k] > -9) P.push([y0 + k * dy, L[k]]);
    P = P.map(function (p, i) { var a = P[Math.max(0, i - 1)], b = P[Math.min(P.length - 1, i + 1)]; return [p[0], (a[1] + 2 * p[1] + b[1]) / 4]; });
    var i = P.length - 1; while (i > 1 && P[i][0] > F.a[1] + top + (top < 0.05 ? TILT : 0) * (P[i][1] - F.a[2])) i--;
    var p = P[i] || [0.06, F.z1]; while (i > 0) { var h = Math.hypot(P[i - 1][0] - p[0], P[i - 1][1] - p[1]); if (h >= d) { p = [p[0] + (P[i - 1][0] - p[0]) * d / h, p[1] + (P[i - 1][1] - p[1]) * d / h]; break; } d -= h; i--; p = P[i]; }
    var A = P[Math.min(P.length - 1, i + 2)] || p, B = P[Math.max(0, i - 2)] || p, ty = B[0] - A[0], tz = B[1] - A[1], l = Math.hypot(ty, tz) || 1;
    return { x: F.cx, y: p[0], z: p[1], ny: tz / l, nz: -ty / l, rx: Math.atan2(ty, tz) };   // 앞코로 내려가는 방향 (ty, tz), 겉면 방향 (ny, nz)
  }
  // 다리(발목 위) 바깥 반지름: 그 높이에서 다리 축(엉덩이 관절 x·z)까지 가장 먼 꼭짓점
  function legR(S, s, y) {
    var C2 = S.ch, ax = S.leg[s][2], r = 0;
    for (var v = 0; v < S.nv; v++) {
      var o = v * NCH; if (C2[o + ML] + C2[o + MF] < 0.5 || (s ? C2[o] > 0 : C2[o] < 0) || Math.abs(C2[o + 1] - y) > 0.008) continue;
      r = Math.max(r, Math.hypot(C2[o] - ax[0], C2[o + 2] - ax[2]));
    }
    return r || 0.05;
  }
  // 다리 바깥 옆면의 x(그 높이에서 다리 꼭짓점 중 가장 바깥)
  function sideX(S, s, y) {
    var C2 = S.ch, best = 0;
    for (var v = 0; v < S.nv; v++) { var o = v * NCH; if (C2[o + ML] + C2[o + MF] < 0.5 || Math.abs(C2[o + 1] - y) > 0.01) continue; var x = s ? -C2[o] : C2[o]; if (x > best) best = x; }
    return (s ? -1 : 1) * (best || 0.15);
  }
  // 물방울 무늬: 고르게 흩은 점(격자 + 흔들기)에서 반지름 r 안. 0 이상이면 점 안
  function hash3(i, j, k) { var h = Math.sin(i * 127.1 + j * 311.7 + k * 74.7) * 43758.5453; return h - Math.floor(h); }
  function dotsF(sp, r, seed) {
    return function (I) {
      var x = I[CX] / sp, y = I[CY] / sp, z = I[CZ] / sp, i0 = Math.floor(x), j0 = Math.floor(y), k0 = Math.floor(z), bd = 9;
      for (var i = i0 - 1; i <= i0 + 1; i++) for (var j = j0 - 1; j <= j0 + 1; j++) for (var k = k0 - 1; k <= k0 + 1; k++) {
        var px = i + 0.2 + 0.6 * hash3(i, j, k + (seed || 0)), py = j + 0.2 + 0.6 * hash3(j, k, i + 7 + (seed || 0)), pz = k + 0.2 + 0.6 * hash3(k, i, j + 13 + (seed || 0));
        var d = (x - px) * (x - px) + (y - py) * (y - py) + (z - pz) * (z - pz); if (d < bd) bd = d;
      }
      return r / sp - Math.sqrt(bd);
    };
  }
  // 얼룩무늬·은하수 구름: 부드럽게 오르내리는 값(-3 ~ 3)
  function blob3(a, s) { return function (I) { var x = I[CX] * a, y = I[CY] * a, z = I[CZ] * a; return Math.sin(x * 1.7 + y * 0.6 + (s || 0)) + Math.sin(y * 1.9 - z * 1.3 + 1.7 * (s || 1)) + Math.sin(z * 1.5 + x * 1.1 + 2.3); }; }
  // 신발은 바닥 쪽으로는 띄우지 않는다(땅속으로 들어가지 않게)
  function shoeOff(d) { return function (I) { return d * (1 - 0.9 * Math.max(0, -I[CNY])); }; }
  // 무늬 도우미: 높이 줄무늬(w 두께) — cuts에 넣는 {s,w,o}와 색 고르기 band(I) → 몇 번째 줄인지
  function stripeY(w, o) { return { s: function (I) { return I[CY]; }, w: w, o: o || 0, band: function (I) { return Math.floor((I[CY] - (o || 0)) / w); } }; }
  function mix(a, b, t) { return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]; }
  function dk(c, k) { return [c[0] * k, c[1] * k, c[2] * k]; }
  var ITEMS = {
    cap_red: { slot: 'head', name: '빨간 야구 모자', emoji: '🧢', rarity: 1, bone: 'head', holes: true, make: function (m, D) {
      var y0 = D.top - D.r * 0.5;
      m.ell(D.r * 0.96, D.r * 0.64, D.r * 0.98, C.red, X([0, y0, D.cz - 0.01]), { v1: Math.PI / 2 });
      m.ell(D.r * 0.64, 0.014, D.r * 0.52, C.red2, X([0, y0 + 0.012, D.cz + D.r * 0.9], [0.12, 0, 0]));   // 챙
      m.ell(0.02, 0.016, 0.02, C.white, X([0, y0 + D.r * 0.64, D.cz - 0.01]));                             // 꼭지 단추
      m.ring(D.r * 0.965, D.r * 0.985, 0.012, C.white, X([0, y0 + 0.004, D.cz - 0.01]));                    // 흰 띠
    } },
    straw_hat: { slot: 'head', name: '밀짚모자', emoji: '👒', rarity: 1, bone: 'head', holes: true, make: function (m, D) {
      var y0 = D.top - D.r * 0.42, weave = function (u, v, P) { var k = 0.93 + 0.07 * Math.sin(P[0] * 160) * Math.sin(P[2] * 160); return [C.straw[0] * k, C.straw[1] * k, C.straw[2] * k]; };
      m.ell(D.r * 1.6, 0.016, D.r * 1.6, weave, X([0, y0, D.cz]), { nu: 28, nv: 10 });
      m.frus(D.r * 0.8, D.r * 0.72, D.r * 0.42, weave, X([0, y0, D.cz]), { cap: false });
      m.ell(D.r * 0.72, D.r * 0.18, D.r * 0.72, weave, X([0, y0 + D.r * 0.42, D.cz]), { v1: Math.PI / 2 });
      m.frus(D.r * 0.81, D.r * 0.79, D.r * 0.13, C.red, X([0, y0 + 0.005, D.cz]), { cap: false });
    } },
    bow: { slot: 'head', name: '큰 리본', emoji: '🎀', rarity: 1, bone: 'head', make: function (m, D) {
      // 머리 위 앞쪽(이마 오른쪽 위)에 크게: 귀 뒤에 숨지 않게
      var c = [D.r * 0.34, D.top - D.r * 0.1, D.cz + D.r * 0.42], tilt = -0.35;
      m.ell(D.r * 0.42, D.r * 0.28, D.r * 0.15, C.pink, X([c[0] - D.r * 0.36, c[1] + D.r * 0.06, c[2] - 0.01], [0.25, 0.2, tilt + 0.35]));
      m.ell(D.r * 0.42, D.r * 0.28, D.r * 0.15, C.pink, X([c[0] + D.r * 0.33, c[1] - D.r * 0.18, c[2] - 0.01], [0.25, -0.2, tilt - 0.35]));
      m.ell(D.r * 0.14, D.r * 0.14, D.r * 0.13, C.pink2, X(c, [0.25, 0, tilt]));
      m.ell(D.r * 0.12, D.r * 0.26, D.r * 0.06, C.pink2, X([c[0] - D.r * 0.08, c[1] - D.r * 0.24, c[2] + 0.005], [0.25, 0, tilt + 0.25]));   // 늘어진 끈
    } },
    flower_crown: { slot: 'head', name: '꽃 화관', emoji: '🌸', rarity: 2, bone: 'head', make: function (m, D) {
      // 2026-11-25: 머리 겉면을 따라 도는 넝쿨(귀를 피해 뒤가 내려감), 꽃은 앞쪽 — 귀에 닿는 자리 꽃은 뺌
      var H = D.H, y0 = D.top - D.r * 0.27, Rf = H.R([0, 0, 1]), elf = Math.asin(Math.max(-0.9, Math.min(0.95, (y0 - H.c[1]) / Rf)));
      var path = aroundPath(D, elf, 0.016, 0.014, [0.15, 0.3, 0, 0.45, 0.6, 0.75]);
      strap(m, H, path, 0.03, 0.026, 0.006, C.green, { closed: true, nu: 64, nv: 10 });
      var cols = [C.pink, C.white, C.yellow, C.pink, C.white, C.yellow, C.pink];
      for (var k = 0; k < 7; k++) {
        var u = ((k - 3) * 0.48 / TAU + 1) % 1, ea = path(u), p = H.at(ea[0], ea[1], 0.026), n = H.nrm(ea[0], ea[1]);
        if (H.earDist(p) < 0.03) continue;
        var e1 = nrm3(crs3(n, Math.abs(n[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0])), e2 = crs3(n, e1);
        for (var q = 0; q < 5; q++) {
          var b = q / 5 * TAU, c = [p[0] + (e1[0] * Math.cos(b) + e2[0] * Math.sin(b)) * 0.022, p[1] + (e1[1] * Math.cos(b) + e2[1] * Math.sin(b)) * 0.022, p[2] + (e1[2] * Math.cos(b) + e2[2] * Math.sin(b)) * 0.022];
          m.ell(0.022, 0.022, 0.012, cols[k], (function (c, n) { var a1 = nrm3(crs3(n, [0, 1, 0.001])), a2 = crs3(n, a1); return function (v) { return [c[0] + a1[0] * v[0] + a2[0] * v[1] + n[0] * v[2], c[1] + a1[1] * v[0] + a2[1] * v[1] + n[1] * v[2], c[2] + a1[2] * v[0] + a2[2] * v[1] + n[2] * v[2]]; }; })(c, n), { nu: 8, nv: 5 });
        }
        m.ell(0.014, 0.014, 0.014, k % 3 === 2 ? C.flame : C.yellow, X([p[0] + n[0] * 0.01, p[1] + n[1] * 0.01, p[2] + n[2] * 0.01]), { nu: 8, nv: 5 });
      }
    } },
    wizard_hat: { slot: 'head', name: '마법사 모자', emoji: '🧙', rarity: 2, bone: 'head', holes: true, make: function (m, D) {
      var y0 = D.top - D.r * 0.4;
      m.ell(D.r * 1.32, 0.016, D.r * 1.32, C.purple, X([0, y0, D.cz]), { nu: 28 });
      m.frus(D.r * 0.82, D.r * 0.46, D.r * 1.0, C.purple, X([0, y0, D.cz]), { cap: false });
      m.frus(D.r * 0.46, 0.012, D.r * 0.95, C.purple, X([0, y0 + D.r * 0.98, D.cz - 0.01], [-0.42, 0, 0]), { cap: false });
      m.frus(D.r * 0.83, D.r * 0.81, D.r * 0.16, C.gold, X([0, y0 + 0.004, D.cz]), { cap: false });
      var st = [[0.4, 0.55], [-0.35, 0.8], [0.1, 1.25]];
      for (var k = 0; k < 3; k++) {
        var h = D.r * st[k][1], rr = D.r * 0.82 - (D.r * 0.36) * Math.min(1, h / D.r);
        m.ell(0.02, 0.02, 0.012, C.yellow, X([Math.sin(st[k][0]) * rr, y0 + h, D.cz + Math.cos(st[k][0]) * rr]), { nu: 8, nv: 5 });
      }
    } },
    crown: { slot: 'head', name: '왕관', emoji: '👑', rarity: 3, bone: 'head', make: function (m, D) {
      var y0 = D.top - D.r * 0.24, R = D.r * 0.6, H = D.r * 0.3;
      m.frus(R, R * 1.05, H, C.gold, X([0, y0, D.cz]), { cap: false, nu: 24 });
      m.ring(R * 1.0, R * 1.0, 0.012, C.gold2, X([0, y0, D.cz]));
      for (var k = 0; k < 5; k++) {
        var a = Math.PI / 2 + k / 5 * TAU, px = Math.cos(a) * R * 1.03, pz = D.cz + Math.sin(a) * R * 1.03;
        m.frus(0.04, 0.004, H * 0.9, C.gold, X([px, y0 + H * 0.95, pz]), { nu: 10 });
        m.ell(0.018, 0.018, 0.018, C.gold2, X([px, y0 + H * 1.9, pz]), { nu: 8, nv: 5 });
        m.ell(0.022, 0.026, 0.012, k === 0 ? C.ruby : C.sapph, X([px * 1.03, y0 + H * 0.5, D.cz + (pz - D.cz) * 1.03], [0, -a + Math.PI / 2, 0]), { nu: 10, nv: 6 });
      }
    } },
    glasses_round: { slot: 'face', name: '동그란 안경', emoji: '👓', rarity: 1, bone: 'head', make: function (m, D) {
      var dx = D.ex, R = D.r * 0.2, y = D.eye;
      for (var s = -1; s <= 1; s += 2) {
        var z = D.eyeZ(dx);
        m.loop(function (t) { return [Math.cos(t * TAU) * R, Math.sin(t * TAU) * R]; }, 0.011, C.frame, X([s * dx, y, z], [0, s * 0.25, 0]));
      }
      eyeLegs(m, D, dx + R * 0.95, 0.01, 0.009, C.frame);
      m.seg([-dx + R * 0.95, y + 0.012, D.eyeZ(0) - 0.004], [dx - R * 0.95, y + 0.012, D.eyeZ(0) - 0.004], 0.009, C.frame);
    } },
    sunglasses: { slot: 'face', name: '선글라스', emoji: '🕶️', rarity: 2, bone: 'head', make: function (m, D) {
      var dx = D.ex, y = D.eye, lensCol = function (u, v) { return v < 0.32 ? [0.36, 0.4, 0.5] : C.lens; };
      for (var s = -1; s <= 1; s += 2) {
        var z = D.eyeZ(dx);
        m.box(D.r * 0.22, D.r * 0.16, 0.012, 0.55, lensCol, X([s * dx, y, z + 0.004], [0, s * 0.25, 0]));
      }
      eyeLegs(m, D, dx + D.r * 0.2, 0.02, 0.009, C.lens);
      m.seg([-dx + D.r * 0.18, y + 0.03, D.eyeZ(0)], [dx - D.r * 0.18, y + 0.03, D.eyeZ(0)], 0.01, C.lens);
    } },
    heart_glasses: { slot: 'face', name: '하트 안경', emoji: '💗', rarity: 2, bone: 'head', make: function (m, D) {
      var dx = D.ex, y = D.eye, k = D.r * 0.0135;
      function heart(t) { var a = t * TAU, x = 16 * Math.pow(Math.sin(a), 3), yy = 13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a); return [x * k, yy * k + 0.004]; }
      for (var s = -1; s <= 1; s += 2) {
        var z = D.eyeZ(dx);
        m.loop(heart, 0.012, C.pink2, X([s * dx, y, z + 0.002], [0, s * 0.25, 0]), { nu: 56 });
      }
      eyeLegs(m, D, dx + D.r * 0.21, 0.01, 0.009, C.pink2);
      m.seg([-dx + D.r * 0.2, y + 0.02, D.eyeZ(0)], [dx - D.r * 0.2, y + 0.02, D.eyeZ(0)], 0.009, C.pink2);
    } },
    scarf_pink: { slot: 'neck', name: '분홍 스카프', emoji: '🧣', rarity: 1, bone: 'neck', make: function (m, D) {
      var zc = (D.nzf + D.nzb) / 2, Rz = (D.nzf - D.nzb) / 2 + 0.012, Rx = D.nr * 0.9 + 0.012, y = D.ny - 0.005;
      m.ring(Rx, Rz, 0.042, C.scarf, X([0, y, zc]), { nu: 32, nv: 10 });
      var tilt = Math.atan2(D.fzAt(y - 0.15) - D.fzAt(y - 0.05), 0.1);   // 가슴이 앞으로 나온 만큼 끝자락도 앞으로 기울인다
      var TB = X([Rx * 0.42, y - 0.1, Math.max(D.nzf + 0.025, D.fzAt(y - 0.1) + 0.02)], [-tilt, 0, -0.12]);
      m.box(0.055, 0.1, 0.022, 0.6, C.scarf, TB);            // 늘어진 끝
      // 하트 무늬: 끝자락과 같은 자리·기울기로 붙인다(따로 계산하면 기운 끝자락 속에 묻혔다 — 검토에서 찾음)
      for (var s = -1; s <= 1; s += 2) (function (Lh) {
        m.ell(0.016, 0.014, 0.008, C.white, function (p) { return TB(Lh(p)); }, { nu: 8, nv: 5 });
      })(X([s * 0.012, -0.05, 0.024], [0, 0, -s * 0.6]));
    } },
    bowtie: { slot: 'neck', name: '빨간 나비넥타이', emoji: '🎀', rarity: 1, bone: 'neck', make: function (m, D) {
      hangRope(m, D, 0.018, 2, 0.013, 0.007, C.red2);   // 목 띠
      var p = D.NK.front(D.ny - 0.032, 0.02);
      m.frus(0.012, 0.055, 0.075, C.red, X([p[0] + 0.01, p[1], p[2]], [0, 0, -Math.PI / 2], [1, 1, 0.45]));
      m.frus(0.012, 0.055, 0.075, C.red, X([p[0] - 0.01, p[1], p[2]], [0, 0, Math.PI / 2], [1, 1, 0.45]));
      m.ell(0.02, 0.024, 0.016, C.red2, X([p[0], p[1], p[2] + 0.004]));
    } },
    medal: { slot: 'neck', name: '금메달', emoji: '🥇', rarity: 3, bone: 'chest', make: function (m, D) {
      var py = D.ny - 0.125, dr = 0.075;   // 끈: 목 뒤에서 가슴 앞까지 몸을 따라 V자, 왼쪽 파랑·오른쪽 빨강
      hangRope(m, D, dr, 5, 0.013, 0.005, function (u) { return u < 0.5 ? C.blue : C.red; });
      var H = { p: D.NK.front(py, 0.02), n: D.NK.nrm(Math.PI / 2, py) }, T = onSkin(H), J = D.NK.front(D.ny - 0.012 - dr, 0.018);
      m.ring(0.012, 0.012, 0.005, C.gold2, X([0, J[1] - 0.004, J[2]], [Math.PI / 2, 0, 0]), { nu: 14, nv: 6 });
      m.frus(0.05, 0.05, 0.014, C.gold, function (v) { return T([v[0], -v[2], v[1] - 0.007]); }, { nu: 26 });
      m.loop(function (t) { return [Math.cos(t * TAU) * 0.05, Math.sin(t * TAU) * 0.05]; }, 0.007, C.gold2, function (v) { return T([v[0], v[1], v[2] + 0.006]); });
      m.flat(starS(0.026, 0.45), C.gold2, function (v) { return T([v[0], v[1], v[2] + 0.009]); }, { nu: 20 });
    } },
    backpack_mint: { slot: 'back', name: '민트 배낭', emoji: '🎒', rarity: 1, bone: 'chest', make: function (m, D) {
      var k = D.nr / 0.19, y = D.ch - 0.01, z = D.bz - 0.045 * k;
      m.box(0.13 * k, 0.1 * k, 0.055 * k, 0.35, C.mint, X([0, y, z]));
      m.box(0.135 * k, 0.045 * k, 0.03 * k, 0.4, C.mint2, X([0, y + 0.06 * k, z - 0.035 * k]));
      m.ell(0.016, 0.016, 0.01, C.mint3, X([0, y + 0.03 * k, z - 0.067 * k]), { nu: 8, nv: 6 });
      // 끈: 등에서 어깨 위로 넘어와 가슴 위쪽에서 끝난다(배까지 내려오면 배 위에 초록 얼룩처럼 보임)
      for (var s = -1; s <= 1; s += 2) {
        overStrap(m, D, s, 0.095 * k, 0.014, C.strap);
      }
    } },
    cape_red: { slot: 'back', name: '빨간 망토', emoji: '🦸', rarity: 2, bone: 'chest', make: function (m, D) {
      var yt = D.ny - 0.01, yb = Math.max(0.1, D.ch - 0.2), zc = (D.nzf + D.nzb) / 2;
      var rt = D.nr * 0.98, rb = D.nr * 1.4, zt = -D.nzb + 0.012 - zc * 0, zb2 = -D.bz + 0.06;
      m.surf(function (u, v) {
        var ph = Math.PI + 0.25 + u * (Math.PI - 0.5), y = yt + (yb - yt) * v + (v > 0.97 ? 0.012 * Math.sin(u * 30) : 0);
        var rx = rt + (rb - rt) * v, rz = capeZ(D, zc, y, zt + (zb2 - zt) * v);
        return [rx * Math.cos(ph), y, zc + rz * Math.sin(ph)];
      }, 20, 8, C.cape, function (P) { return [0, P[1], zc]; });
      m.ring(D.nr * 0.92, (D.nzf - D.nzb) / 2 + 0.01, 0.018, C.red2, X([0, yt + 0.008, zc]));
      m.ell(0.02, 0.02, 0.012, C.gold, X([0, yt + 0.004, D.nzf + 0.018]), { nu: 10, nv: 6 });
    } },
    angel_wings: { slot: 'back', name: '천사 날개', emoji: '👼', rarity: 3, bone: 'chest', make: function (m, D) {
      var y = D.ch + 0.05, z = D.bz - 0.03, col = function (u, v) { return v > 0.75 ? C.feather2 : C.feather; };
      for (var s = -1; s <= 1; s += 2) for (var q = 0; q < 4; q++) {
        var ang = 0.55 + q * 0.32, len = 0.16 - q * 0.025;
        m.ell(0.042, len, 0.016, col, X([s * (0.07 + Math.sin(ang) * len * 0.9), y + Math.cos(ang) * len * 0.35 - q * 0.02, z - 0.02 - q * 0.004], [-0.35, s * 0.35, -s * ang]), { nu: 10, nv: 8 });
      }
    } },
    rocket_pack: { slot: 'back', name: '로켓 배낭', emoji: '🚀', rarity: 3, bone: 'chest', make: function (m, D) {
      var y = D.ch - 0.12, z = D.bz - 0.058, band = function (u, v, P) { return P[1] > y + 0.11 && P[1] < y + 0.14 ? C.red : C.silver; };
      m.box(0.05, 0.07, 0.025, 0.4, C.gray, X([0, y + 0.1, z + 0.02]));
      for (var s = -1; s <= 1; s += 2) {
        var x = s * 0.058;
        m.frus(0.044, 0.044, 0.18, band, X([x, y, z]), { nu: 14 });
        m.frus(0.044, 0.004, 0.07, C.red, X([x, y + 0.18, z]), { nu: 14 });
        m.ell(0.012, 0.04, 0.03, C.red, X([x + s * 0.04, y + 0.02, z], [0, 0, -s * 0.3]), { nu: 8, nv: 6 });
        m.frus(0.034, 0.002, 0.075, C.flame, X([x, y, z], [Math.PI, 0, 0]), { nu: 12 });
        m.frus(0.018, 0.001, 0.045, C.flame2, X([x, y - 0.002, z], [Math.PI, 0, 0]), { nu: 10 });
      }
    } },

    // ======== 2026-11-18 더한 24가지 (모두 40가지) ========
    // ---- 머리 ----
    party_hat: { slot: 'head', name: '파티 고깔모자', emoji: '🥳', rarity: 1, bone: 'head', holes: true, make: function (m, D) {
      var p = [D.r * 0.12, D.top - D.r * 0.14, D.cz], h = D.r * 1.1, st = function (u, v, P) { var k = Math.floor((v * 5 + u * 2) % 3); return [hex(0xff6fa8), hex(0xffd84f), hex(0x5fb8ff)][k]; };
      m.frus(D.r * 0.42, 0.012, h, st, X(p, [0, 0, -0.2]), { nu: 18, nv: 8 });
      m.ell(0.035, 0.035, 0.035, C.white, X([p[0] + Math.sin(0.2) * h, p[1] + Math.cos(0.2) * h, p[2]]), { nu: 10, nv: 6 });
      m.ring(D.r * 0.42, D.r * 0.42, 0.012, C.yellow, X(p, [0, 0, -0.2]));
    } },
    beanie: { slot: 'head', name: '털모자', emoji: '🧶', rarity: 1, bone: 'head', holes: true, make: function (m, D) {
      var y0 = D.top - D.r * 0.52, rib = function (u, v, P) { var k = 0.9 + 0.1 * Math.sin(u * 2 * Math.PI * 22); return [0.95 * k, 0.45 * k, 0.32 * k]; };
      m.ell(D.r * 1.0, D.r * 0.72, D.r * 1.0, rib, X([0, y0, D.cz]), { v1: Math.PI / 2, nu: 24 });
      m.frus(D.r * 1.03, D.r * 1.02, D.r * 0.24, hex(0xc94f3a), X([0, y0 - D.r * 0.06, D.cz]), { cap: false, nu: 24 });
      m.ell(D.r * 0.24, D.r * 0.24, D.r * 0.24, hex(0xfff3e0), X([0, y0 + D.r * 0.78, D.cz]), { nu: 12, nv: 8 });
    } },
    hard_hat: { slot: 'head', name: '노란 안전모', emoji: '⛑️', rarity: 1, bone: 'head', holes: true, make: function (m, D) {
      var y0 = D.top - D.r * 0.5, Y = hex(0xffcf2e);
      m.ell(D.r * 0.98, D.r * 0.68, D.r * 1.0, Y, X([0, y0, D.cz]), { v1: Math.PI / 2, nu: 22 });
      m.ell(D.r * 1.18, 0.016, D.r * 1.3, hex(0xf2b705), X([0, y0, D.cz + D.r * 0.12]), { nu: 24 });
      m.box(D.r * 0.12, D.r * 0.1, D.r * 0.9, 0.5, hex(0xf2b705), X([0, y0 + D.r * 0.62, D.cz]));
    } },
    pirate_hat: { slot: 'head', name: '해적 모자', emoji: '🏴‍☠️', rarity: 2, bone: 'head', holes: true, make: function (m, D) {
      var y0 = D.top - D.r * 0.42, B = hex(0x2a2530);
      m.ell(D.r * 0.86, D.r * 0.5, D.r * 0.82, B, X([0, y0, D.cz]), { v1: Math.PI / 2 });
      m.ell(D.r * 1.45, D.r * 0.6, 0.05, B, X([0, y0 + D.r * 0.22, D.cz + 0.01]), { nu: 26, nv: 10, v1: Math.PI / 2 });
      m.loop(function (t) { var a = t * Math.PI; return [Math.cos(a) * D.r * 1.45, Math.sin(a) * D.r * 0.6]; }, 0.012, C.gold, X([0, y0 + D.r * 0.22, D.cz + 0.06]), { nu: 30, open: true });
      m.ell(0.035, 0.032, 0.012, C.white, X([0, y0 + D.r * 0.45, D.cz + 0.065]), { nu: 10, nv: 6 });                    // 해골
      m.ell(0.009, 0.009, 0.005, B, X([-0.012, y0 + D.r * 0.46, D.cz + 0.076]), { nu: 6, nv: 4 }); m.ell(0.009, 0.009, 0.005, B, X([0.012, y0 + D.r * 0.46, D.cz + 0.076]), { nu: 6, nv: 4 });
    } },
    santa_hat: { slot: 'head', name: '산타 모자', emoji: '🎅', rarity: 2, bone: 'head', holes: hex(0xfaf7f2), make: function (m, D) {
      // 2026-11-25 선생님: "산타 모자 오류" — 원뿔 두 개를 꺾어 붙여 고깔이 딴 조각처럼 꺾여 보였다 → 한 줄기로 부드럽게 휘어 늘어진 고깔
      var y0 = D.top - D.r * 0.45, b = [0, y0, D.cz], R0 = D.r * 0.92;
      var P1 = [0, y0 + D.r * 1.05, D.cz - D.r * 0.05], P2 = [D.r * 0.62, y0 + D.r * 0.78, D.cz - D.r * 0.32];
      var cv = function (t) { var a = (1 - t) * (1 - t), bb = 2 * t * (1 - t), c = t * t; return [a * b[0] + bb * P1[0] + c * P2[0], a * b[1] + bb * P1[1] + c * P2[1], a * b[2] + bb * P1[2] + c * P2[2]]; };
      m.tube(cv, function (t) { return 0.022 + (R0 - 0.022) * Math.pow(1 - t, 1.25); }, C.red, { nu: 24, nv: 26, up: [0, 0, 1] });
      var tip = cv(1);
      m.ell(0.042, 0.042, 0.042, C.white, X(tip), { nu: 12, nv: 8 });
      m.ring(D.r * 0.94, D.r * 0.94, 0.038, C.white, X([0, y0 + 0.012, D.cz]), { nu: 34, nv: 10 });
    } },
    sprout: { slot: 'head', name: '새싹', emoji: '🌱', rarity: 1, bone: 'head', make: function (m, D) {
      var b = [D.r * 0.04, D.top - 0.01, D.cz + D.r * 0.15], t = [b[0], b[1] + D.r * 0.42, b[2]];
      m.seg(b, t, 0.009, C.green);
      m.ell(D.r * 0.24, 0.012, D.r * 0.12, hex(0x7ccf5c), X([t[0] - D.r * 0.2, t[1] + 0.01, t[2]], [0, 0, 0.45]), { nu: 12, nv: 6 });
      m.ell(D.r * 0.24, 0.012, D.r * 0.12, hex(0x8fdc6c), X([t[0] + D.r * 0.2, t[1] + 0.02, t[2]], [0, 0, -0.45]), { nu: 12, nv: 6 });
    } },
    // ---- 얼굴 ----
    star_glasses: { slot: 'face', name: '별 안경', emoji: '🤩', rarity: 2, bone: 'head', make: function (m, D) {
      var dx = D.ex, y = D.eye, R = D.r * 0.24, Y = hex(0xffcf2e);
      var star = starS(R * 1.12, 0.6);
      for (var s = -1; s <= 1; s += 2) {
        var z = D.eyeZ(dx);
        m.loop(star, 0.012, Y, X([s * dx, y, z + 0.002], [0, s * 0.25, 0]), { nu: 60 });
      }
      eyeLegs(m, D, dx + R * 0.9, 0.01, 0.009, Y);
      m.seg([-dx + R * 0.7, y + 0.015, D.eyeZ(0)], [dx - R * 0.7, y + 0.015, D.eyeZ(0)], 0.009, Y);
    } },
    monocle: { slot: 'face', name: '외알 안경', emoji: '🧐', rarity: 2, bone: 'head', make: function (m, D) {
      var dx = -D.ex, y = D.eye, R = D.r * 0.21, z = D.eyeZ(dx);
      m.loop(function (t) { return [Math.cos(t * TAU) * R, Math.sin(t * TAU) * R]; }, 0.012, C.gold, X([dx, y, z + 0.004], [0, -0.25, 0]));
      // 줄: 알 바깥에서 볼 겉면을 따라 살짝 처져 귀 쪽으로
      var H = D.H, a0 = Math.atan2(D.ex + R * 0.9, z - H.c[2]);
      m.tube(function (t) { var a = a0 + (1.75 - a0) * t, az = Math.PI / 2 + a, yy = y - 0.01 - D.r * 0.26 * Math.sin(Math.PI * t) + 0.03 * t, e = 0; for (var k = 0; k < 4; k++) e = Math.asin(Math.max(-0.8, Math.min(0.8, (yy - H.c[1]) / H.R(H.dir(e, az))))); return H.at(e, az, 0.006); }, 0.005, C.gold2, { nu: 6, nv: 24 });
    } },
    mustache: { slot: 'face', name: '콧수염', emoji: '🧔', rarity: 1, bone: 'head', make: function (m, D) {
      var L = D.lip, y = L ? L[0] : D.eye - D.r * 0.42, z = L ? L[1] + 0.006 : D.eyeZ(0) + 0.004, dz = L ? Math.min(0.05, Math.max(0.012, L[1] - L[2])) : 0.03, B = hex(0x4a2e1e);   // 코와 입 사이, 주둥이 겉면에
      for (var s = -1; s <= 1; s += 2) {
        m.ell(D.r * 0.2, D.r * 0.07, 0.03, B, X([s * D.r * 0.15, y, z - 0.008], [0, s * 0.35, s * -0.2]), { nu: 14, nv: 7 });
        m.ell(D.r * 0.07, D.r * 0.06, 0.025, B, X([s * D.r * 0.33, y + D.r * 0.05, z - dz], [0, s * 0.6, 0]), { nu: 10, nv: 6 });
      }
    } },
    ski_goggles: { slot: 'face', name: '스키 고글', emoji: '🥽', rarity: 2, bone: 'head', make: function (m, D) {
      var y = D.eye + D.r * 0.02, z = D.eyeZ(0) + 0.006, lens = function (u, v) { return v < 0.45 ? hex(0xff9a3c) : hex(0x8a5cff); };
      m.box(D.r * 0.74, D.r * 0.24, 0.03, 0.5, lens, X([0, y, z - 0.01]));
      eyeLegs(m, D, D.r * 0.6, D.r * 0.02, 0.014, hex(0x34384a), { back: 1 });
    } },
    // ---- 목 ----
    bell_collar: { slot: 'neck', name: '방울 목걸이', emoji: '🔔', rarity: 1, bone: 'neck', make: function (m, D) {
      var zc = (D.nzf + D.nzb) / 2, Rz = (D.nzf - D.nzb) / 2 + 0.008, Rx = D.nr * 0.9 + 0.008, y = D.ny - 0.02;
      m.ring(Rx, Rz, 0.02, C.red, X([0, y, zc]), { nu: 32 });
      var bzz = Math.max(zc + Rz + 0.02, D.fzAt(y - 0.035) + 0.026);
      m.ell(0.034, 0.034, 0.034, C.gold, X([0, y - 0.035, bzz]), { nu: 12, nv: 8 });
      m.ring(0.034, 0.034, 0.005, C.gold2, X([0, y - 0.035, bzz]));
    } },
    pearl_necklace: { slot: 'neck', name: '진주 목걸이', emoji: '📿', rarity: 2, bone: 'chest', make: function (m, D) {
      hangSpots(D, 0.055, 2.4, 0.011, -0.0255).forEach(function (H) { m.ell(0.0135, 0.0135, 0.0135, hex(0xfdf8f0), X(H.p), { nu: 10, nv: 7 }); });
    } },
    lei: { slot: 'neck', name: '꽃목걸이', emoji: '🌺', rarity: 2, bone: 'chest', make: function (m, D) {
      var cols = [hex(0xff6fa8), hex(0xffd84f), hex(0xff9a3c), hex(0xffffff)], ctr = [hex(0xffe27a), hex(0xff8a3c), hex(0xffe27a), hex(0xffc93a)];
      hangRope(m, D, 0.07, 2.4, 0.012, 0.01, hex(0x5bb45a));
      hangSpots(D, 0.07, 2.4, 0.016, -0.043).forEach(function (H, k) {   // 꽃은 몸 바깥을 보고 촘촘히
        var T = onSkin(H);
        for (var q = 0; q < 5; q++) { var b = q / 5 * TAU + k; m.ell(0.0145, 0.0145, 0.007, cols[k % 4], function (v) { return T([v[0] + Math.cos(b) * 0.0165, v[1] + Math.sin(b) * 0.0165, v[2]]); }, { nu: 8, nv: 5 }); }
        m.ell(0.009, 0.009, 0.007, ctr[k % 4], function (v) { return T([v[0], v[1], v[2] + 0.005]); }, { nu: 7, nv: 5 });
      });
    } },
    necktie: { slot: 'neck', name: '파란 넥타이', emoji: '👔', rarity: 1, bone: 'chest', make: function (m, D) {
      var B = hex(0x3a6fd8), B2 = hex(0x5a8ff0), y0 = D.ny - 0.03, y1 = D.ch - 0.055, k0 = 0.62;
      hangRope(m, D, 0.018, 2, 0.013, 0.007, B);   // 목 띠
      var kn = D.NK.front(y0, 0.021); m.box(0.024, 0.021, 0.014, 0.5, B, X(kn));
      // 자락: 가슴·배 겉면을 따라 내려가며 넓어지고 끝은 뾰족하게(빗줄무늬)
      m.surf(function (u, v) {
        var y = y0 - 0.012 + (y1 - y0) * v, w = v < 0.86 ? 0.014 + 0.02 * v / 0.86 : 0.034 * (1 - v) / 0.14, x = (u - 0.5) * 2 * w, zf = D.NK.front(y, 0)[2];
        return [x, y, zf + 0.024 - Math.abs(x) * 0.12];
      }, 8, 26, function (u, v, P) { return Math.floor(P[1] * 46 + P[0] * 34 + 90) % 2 ? B : B2; }, function (P) { return [P[0], P[1], P[2] - 0.05]; });
    } },
    // ---- 등 ----
    turtle_shell: { slot: 'back', name: '거북 등껍질', emoji: '🐢', rarity: 2, bone: 'chest', make: function (m, D) {
      var k = D.nr / 0.19, c = [0, D.ch - 0.04, D.bz - 0.005], hexc = function (u, v, P) { var a = Math.floor(P[0] * 18 + 50) + Math.floor(P[1] * 18 + 50); return a % 3 ? hex(0x5aa84a) : hex(0x3f8a36); };
      // 반구(위쪽 절반)를 X축으로 -90도 돌려 등 뒤(-Z)로 볼록하게: 깊이 0.09, 높이 ±0.2
      m.ell(0.17 * k, 0.09 * k, 0.2 * k, hexc, X(c, [-Math.PI / 2, 0, 0]), { v1: Math.PI / 2, nu: 20, nv: 10 });
      m.ring(0.17 * k, 0.2 * k, 0.014, hex(0xd8b45a), X(c, [-Math.PI / 2, 0, 0]), { nu: 32 });
    } },
    butterfly_wings: { slot: 'back', name: '나비 날개', emoji: '🦋', rarity: 2, bone: 'chest', make: function (m, D) {
      var y = D.ch + 0.03, z = D.bz - 0.025, col = function (u, v) { return v < 0.3 ? hex(0x3a2a5a) : v < 0.55 ? hex(0xff8a3c) : hex(0x5fb8ff); };
      for (var s = -1; s <= 1; s += 2) {
        m.ell(0.13, 0.1, 0.012, col, X([s * 0.13, y + 0.05, z - 0.02], [-0.25, s * 0.3, -s * 0.35]), { nu: 14, nv: 8 });
        m.ell(0.09, 0.08, 0.012, col, X([s * 0.1, y - 0.07, z - 0.015], [-0.25, s * 0.3, s * 0.45]), { nu: 12, nv: 8 });
      }
    } },
    dragon_wings: { slot: 'back', name: '용 날개', emoji: '🐉', rarity: 3, bone: 'chest', make: function (m, D) {
      var y = D.ch + 0.06, z = D.bz - 0.03, P = hex(0x7b4fd6), P2 = hex(0x9a74ef);
      for (var s = -1; s <= 1; s += 2) {
        var root = [s * 0.06, y, z], tip = [s * 0.34, y + 0.16, z - 0.06];
        m.seg(root, tip, 0.012, P);
        m.surf(function (u, v) {
          var ex = s * (0.06 + 0.28 * u), ey = y + 0.16 * u, sc = 1 - 0.15 * Math.sin(u * Math.PI * 4);
          return [ex, ey - v * (0.22 * (1 - u * 0.6)) * sc, z - 0.04 * u - 0.01];
        }, 16, 6, P2, [s * 0.15, y - 0.05, z + 0.2]);
      }
    } },
    guitar: { slot: 'back', name: '기타', emoji: '🎸', rarity: 2, bone: 'chest', make: function (m, D) {
      var T = X([0.02, D.ch - 0.05, D.bz - 0.04], [0, 0, 0.5]), W = hex(0xd88a3a), Dk = hex(0x5a3a22);
      m.ell(0.09, 0.08, 0.03, W, function (p) { return T([p[0], p[1] - 0.06, p[2]]); }, { nu: 18, nv: 10 });
      m.ell(0.07, 0.065, 0.03, W, function (p) { return T([p[0], p[1] + 0.05, p[2]]); }, { nu: 16, nv: 10 });
      m.ell(0.025, 0.025, 0.008, Dk, function (p) { return T([p[0], p[1] - 0.01, p[2] - 0.03]); }, { nu: 10, nv: 6 });
      m.seg(T([0, 0.1, -0.01]), T([0, 0.3, -0.01]), 0.012, Dk, { flat: 1.6 });
      m.box(0.022, 0.03, 0.012, 0.5, Dk, function (p) { return T([p[0], p[1] + 0.32, p[2] - 0.01]); });
    } },
    // ---- 손 (오른손에 쥠, 손을 흔들면 같이 흔들림) ----
    lollipop: { slot: 'hand', name: '막대사탕', emoji: '🍭', rarity: 1, bone: 'hand_R', make: function (m, D) {
      var h = D.hand, top = [h[0], h[1] + 0.16, h[2] + 0.01], sw = function (u, v, P) { var a = Math.atan2(P[1] - top[1], P[0] - top[0]), r = Math.hypot(P[1] - top[1], P[0] - top[0]); return Math.sin(a * 2 + r * 120) > 0 ? hex(0xff5c9a) : hex(0xfff3f8); };
      m.seg([h[0], h[1] - 0.02, h[2]], top, 0.008, C.white);
      m.frus(0.06, 0.06, 0.02, sw, X([top[0], top[1], top[2] - 0.01], [Math.PI / 2, 0, 0]), { nu: 24 });
    } },
    magic_wand: { slot: 'hand', name: '마법봉', emoji: '✨', rarity: 2, bone: 'hand_R', make: function (m, D) {
      var h = D.hand, top = [h[0] - 0.03, h[1] + 0.2, h[2] + 0.02], Y = hex(0xffd84f);
      m.seg([h[0] + 0.01, h[1] - 0.03, h[2]], top, 0.009, hex(0x6c4fd6));
      function star(t) { var a = t * TAU + Math.PI / 2, k = 0.55 + 0.45 * Math.cos(5 * (a - Math.PI / 2)); return [Math.cos(a) * 0.055 * k, Math.sin(a) * 0.055 * k]; }
      m.surf(function (u, v) { var c = star(u); return [top[0] + c[0] * v, top[1] + c[1] * v + 0.03, top[2]]; }, 40, 2, Y, [top[0], top[1] + 0.03, top[2] - 0.05]);
      m.surf(function (u, v) { var c = star(u); return [top[0] + c[0] * v, top[1] + c[1] * v + 0.03, top[2] - 0.012]; }, 40, 2, Y, [top[0], top[1] + 0.03, top[2] + 0.05]);
    } },
    balloon: { slot: 'hand', name: '풍선', emoji: '🎈', rarity: 1, bone: 'hand_R', hs: 1.1, make: function (m, D) {
      var h = D.hand, b = [h[0] - 0.05, D.top + 0.2, h[2] - 0.05];
      m.seg([h[0], h[1], h[2]], [b[0], b[1] - 0.12, b[2]], 0.003, hex(0xf4f4f4), { nu: 4 });
      m.ell(0.1, 0.12, 0.1, hex(0xff4f6e), X(b), { nu: 18, nv: 12 });
      m.frus(0.012, 0.0, 0.02, hex(0xd8344f), X([b[0], b[1] - 0.12, b[2]], [Math.PI, 0, 0]), { nu: 8 });
      m.ell(0.025, 0.035, 0.01, hex(0xffd0da), X([b[0] - 0.04, b[1] + 0.04, b[2] + 0.085]), { nu: 8, nv: 5 });
    } },
    flower: { slot: 'hand', name: '꽃 한 송이', emoji: '🌷', rarity: 1, bone: 'hand_R', make: function (m, D) {
      var h = D.hand, top = [h[0] - 0.01, h[1] + 0.15, h[2] + 0.01];
      m.seg([h[0], h[1] - 0.02, h[2]], top, 0.007, C.green);
      m.ell(0.035, 0.012, 0.018, hex(0x7ccf5c), X([h[0] - 0.03, h[1] + 0.07, h[2]], [0, 0, 0.6]), { nu: 8, nv: 5 });
      for (var q = 0; q < 5; q++) { var a = q / 5 * TAU; m.ell(0.026, 0.02, 0.012, hex(0xff6fa8), X([top[0] + Math.cos(a) * 0.026, top[1] + Math.sin(a) * 0.026, top[2]], [0, 0, a]), { nu: 8, nv: 5 }); }
      m.ell(0.016, 0.016, 0.014, C.yellow, X([top[0], top[1], top[2] + 0.008]), { nu: 8, nv: 5 });
    } },
    ice_cream: { slot: 'hand', name: '아이스크림', emoji: '🍦', rarity: 1, bone: 'hand_R', make: function (m, D) {
      var h = D.hand, c = [h[0], h[1] + 0.02, h[2] + 0.01], waf = function (u, v, P) { return (Math.floor(u * 10) + Math.floor(v * 4)) % 2 ? hex(0xe0a35a) : hex(0xc9873e); };
      m.frus(0.004, 0.045, 0.11, waf, X(c), { nu: 16, nv: 4, cap: false });
      m.ell(0.05, 0.045, 0.05, hex(0xffa6c8), X([c[0], c[1] + 0.13, c[2]]), { nu: 14, nv: 8 });
      m.ell(0.042, 0.04, 0.042, hex(0x9fe3c4), X([c[0], c[1] + 0.195, c[2]]), { nu: 14, nv: 8 });
      m.ell(0.014, 0.014, 0.014, hex(0xe8364f), X([c[0], c[1] + 0.245, c[2]]), { nu: 8, nv: 5 });
    } },
    trophy: { slot: 'hand', name: '황금 트로피', emoji: '🏆', rarity: 3, bone: 'hand_R', make: function (m, D) {
      var h = D.hand, b = [h[0], h[1] - 0.01, h[2] + 0.02];
      m.box(0.035, 0.015, 0.035, 0.5, C.gold2, X(b));
      m.frus(0.012, 0.012, 0.05, C.gold, X([b[0], b[1] + 0.012, b[2]]), { nu: 10 });
      m.frus(0.02, 0.055, 0.075, C.gold, X([b[0], b[1] + 0.06, b[2]]), { nu: 18 });
      for (var s = -1; s <= 1; s += 2) m.ring(0.025, 0.025, 0.007, C.gold2, X([b[0] + s * 0.055, b[1] + 0.1, b[2]], [Math.PI / 2, 0, 0]), { a0: s > 0 ? -1.6 : 1.55, a1: s > 0 ? 1.6 : 4.7 });
      m.ell(0.016, 0.016, 0.008, C.ruby, X([b[0], b[1] + 0.1, b[2] + 0.045]), { nu: 8, nv: 5 });
    } }
  };

  // ======== 2026-11-19 더한 70가지(머리 10 · 안경 10 · 목 10 · 윗옷 10 · 바지 10 · 신발 10 · 팔찌 10) — 모두 110가지 ========
  // 선생님 요청: "머리에 쓰는 것 10개(헤드셋 등도), 옷 10, 목도리 10, 신발·바지·팔찌·안경 10개씩". 3D 모양·색으로 알아보게, 귀엽지만 유치하지 않게
  // 윗옷·바지·신발은 그 동물의 몸 세모에서 뜬 껍데기(위 shell), 팔찌·장식은 뼈에 붙인 작은 모양
  // ---- 머리 도우미: 양쪽 귀 자리(머리 가장 넓은 높이)의 컵 + 머리 위로 넘어가는 띠 ----
  function headBand(m, D, rad, col, o) {
    o = o || {};
    var Rx = D.r + (o.out || 0.022), Ry = D.top - D.hy + (o.up || 0.026), z = D.cz + (o.z || -0.012);
    m.loop(function (t) { var a = Math.PI * (0.06 + 0.88 * t); return [Math.cos(a) * Rx, Math.sin(a) * Ry]; }, rad, col, X([0, D.hy, z]), { nu: 34, nv: 7, open: true });
    return { x: Rx, z: z };
  }
  // ---- 머리 감싸기(2026-11-25): 모자 꼭짓점이 머리 겉면 안에 있으면 바깥으로 민다 ----
  // 머리 모양이 동물마다 달라(고양이는 이마가 넓고 높다) 공 모양에 맞춘 모자 앞으로 이마가 뚫고 나왔다 → 머리 가운데에서 그 방향 겉면 + gap 밖으로
  // 꼭짓점마다 따로(또는 방향 칸마다) 밀면 모자 몸통·띠·챙의 꼭짓점 간격이 달라 겹친 띠가 들쭉날쭉 깜빡였다 →
  // 모자 전체를 머리 가운데 기준으로 같은 비율로 키운다. 방향 칸마다 '모자의 가장 바깥 겹'이 머리 겉보다 안이면 머리가 보이는 곳(테두리 끝 칸은 빼려고 위쪽 칸·가운데값)
  function wrapHead(m, D, v0, gap) {
    var H = D.H, P = m.p, n = P.length / 3, g = gap || 0.006, NE = 26, NA = 36, mxL = new Float32Array(NE * NA), cnt = new Int32Array(NE * NA);
    if (!H.measured) return 1;
    for (var v = v0; v < n; v++) {
      var d = [P[v * 3] - H.c[0], P[v * 3 + 1] - H.c[1], P[v * 3 + 2] - H.c[2]], L = Math.hypot(d[0], d[1], d[2]);
      if (L < 1e-6) continue;
      var el = Math.asin(Math.max(-1, Math.min(1, d[1] / L))) * 180 / Math.PI, az = Math.atan2(d[2], d[0]) * 180 / Math.PI; if (az < 0) az += 360;
      var k = Math.max(0, Math.min(NE - 1, Math.round((el + 60) / 6))) * NA + Math.round(az / 10) % NA;
      if (L > mxL[k]) mxL[k] = L; cnt[k]++;
    }
    var ks = [];
    for (var i = 0; i < NE; i++) for (var j = 0; j < NA; j++) {
      var q = i * NA + j; if (cnt[q] < 2) continue;
      var e2 = (-60 + i * 6) * Math.PI / 180, a2 = j * 10 * Math.PI / 180, u = H.dir(e2, a2);
      if (e2 < 0.5) continue;   // 높이각 29° 아래는 모자 끝(테두리) 칸이 섞여서 안 봄
      var Rs = H.R(u); if (H.earDist([H.c[0] + u[0] * Rs, H.c[1] + u[1] * Rs, H.c[2] + u[2] * Rs]) < 0.03) continue;
      // 이웃 칸까지 보고 가장 바깥 겹(칸 경계에 걸린 꼭짓점)
      var best = 0; for (var a = -1; a <= 1; a++) for (var c = -1; c <= 1; c++) { var ii = i + a; if (ii < 0 || ii >= NE) continue; best = Math.max(best, mxL[ii * NA + (j + c + NA) % NA]); }
      var R = Math.min(Rs, 1.08 / Math.hypot(u[0] / H.rx, u[1] / H.ry, u[2] / H.rz)) + g;
      if (best < R) ks.push(R / best);
    }
    if (!ks.length) return 1;
    ks.sort(function (x, y) { return x - y; });
    var kk = Math.min(1.15, ks[Math.floor(ks.length * 0.8)]);
    if (kk <= 1.0005) return 1;
    for (v = v0; v < n; v++) for (c = 0; c < 3; c++) P[v * 3 + c] = H.c[c] + (P[v * 3 + c] - H.c[c]) * kk;
    return kk;
  }
  // ---- 귀 구멍 테두리(2026-11-25): 모자를 뚫고 나온 귀 둘레에 고리를 둘러 '귀 구멍을 낸 모자'처럼 ----
  // 귀 가운데 줄(마디 가운데를 이은 선)과 둘레 4줄이 모자 세모를 지나는 마지막 자리(귀 끝 쪽)에, 그 자리 귀 단면보다 조금 큰 타원 고리.
  // 고리 면은 귀 방향과 모자 면 방향의 가운데로 눕혀 모자 겉에 붙게. col: 고리 색(없으면 맞은 자리 모자 색을 조금 어둡게)
  function earHoles(m, D, i0, col) {
    var H = D.H, P = m.p, I = m.i, holes = 0;
    if (!H.ears.length) return 0;
    var cand = null, cbb = null;   // 이 귀 둘레 상자에 걸친 모자 세모만(낡은 패드에서 모자 하나에 1초 넘게 걸리지 않게)
    function hit(a, b) {   // 선분 a→b가 모자 세모와 만나는 곳들 [t, 세모 첫 꼭짓점, 면 방향]
      var d = sub3(b, a), out = [], s0 = Math.min(a[0], b[0]), s1 = Math.max(a[0], b[0]), t0 = Math.min(a[1], b[1]), t1 = Math.max(a[1], b[1]), u0 = Math.min(a[2], b[2]), u1 = Math.max(a[2], b[2]);
      for (var qi = 0; qi < cand.length; qi++) { var q = cand[qi], bb = qi * 6;
        if (cbb[bb] > s1 || cbb[bb + 1] < s0 || cbb[bb + 2] > t1 || cbb[bb + 3] < t0 || cbb[bb + 4] > u1 || cbb[bb + 5] < u0) continue;
        var A = I[q] * 3, B = I[q + 1] * 3, Cc = I[q + 2] * 3, e1 = [P[B] - P[A], P[B + 1] - P[A + 1], P[B + 2] - P[A + 2]], e2 = [P[Cc] - P[A], P[Cc + 1] - P[A + 1], P[Cc + 2] - P[A + 2]];
        var h = crs3(d, e2), det = dot3(e1, h); if (Math.abs(det) < 1e-12) continue;
        var f = 1 / det, sv = [a[0] - P[A], a[1] - P[A + 1], a[2] - P[A + 2]], u = f * dot3(sv, h); if (u < 0 || u > 1) continue;
        var qv = crs3(sv, e1), v = f * dot3(d, qv); if (v < 0 || u + v > 1) continue;
        var t = f * dot3(e2, qv); if (t < 0 || t > 1) continue;
        out.push([t, I[q], nrm3(crs3(e1, e2))]);
      }
      return out;
    }
    H.ears.forEach(function (E) {
      var S = E.s.slice().sort(function (x, y) { return x.t - y.t; }).filter(function (q) { return q.pg; });
      if (S.length < 2) return;
      var lo = [9, 9, 9], hi = [-9, -9, -9];
      S.forEach(function (q) { for (var j = 0; j < 48; j++) { var c3 = j % 3; if (q.pg[j] < lo[c3]) lo[c3] = q.pg[j]; if (q.pg[j] > hi[c3]) hi[c3] = q.pg[j]; } });
      cand = []; var bbs = [];
      for (var q0 = i0; q0 < I.length; q0 += 3) {
        var ok = true, tb = [];
        for (var c4 = 0; c4 < 3 && ok; c4++) { var a0 = P[I[q0] * 3 + c4], a1 = P[I[q0 + 1] * 3 + c4], a2 = P[I[q0 + 2] * 3 + c4], mn = Math.min(a0, a1, a2), mx = Math.max(a0, a1, a2); if (mx < lo[c4] - 0.002 || mn > hi[c4] + 0.002) ok = false; tb.push(mn - 1e-4, mx + 1e-4); }
        if (ok) { cand.push(q0); bbs.push.apply(bbs, tb); }
      }
      cbb = new Float32Array(bbs);
      // 귀 겉면 '세로줄' 16개(단면마다 같은 번호의 점을 이은 선)가 모자 세모를 지나는 마지막 자리(귀 끝 쪽) = 귀 살갗과 모자 겉면이 만나는 선
      var ring = [], nOk = 0, vHit = -1;
      for (var i = 0; i < 16; i++) {
        var bestT = -1, bp = null;
        for (var k = 0; k < S.length - 1; k++) {
          var a = [S[k].pg[i * 3], S[k].pg[i * 3 + 1], S[k].pg[i * 3 + 2]], b = [S[k + 1].pg[i * 3], S[k + 1].pg[i * 3 + 1], S[k + 1].pg[i * 3 + 2]];
          hit(a, b).forEach(function (h) { var T = k + h[0]; if (T > bestT) { bestT = T; bp = [a[0] + (b[0] - a[0]) * h[0], a[1] + (b[1] - a[1]) * h[0], a[2] + (b[2] - a[2]) * h[0]]; vHit = h[1]; } });
        }
        ring.push(bp); if (bp) nOk++;
      }
      // 반 넘게 만나야(귀 옆이 모자 끝을 살짝 스치는 정도면 고리를 두르지 않음). 빈 점은 양옆 이웃 사이로 메움
      if (nOk < 10) return;
      for (i = 0; i < 16; i++) if (!ring[i]) {
        var l = i, r = i; do { l = (l + 15) % 16; } while (!ring[l]); do { r = (r + 1) % 16; } while (!ring[r]);
        var dl = (i - l + 16) % 16, dr = (r - i + 16) % 16, f = dl / (dl + dr);
        ring[i] = [ring[l][0] + (ring[r][0] - ring[l][0]) * f, ring[l][1] + (ring[r][1] - ring[l][1]) * f, ring[l][2] + (ring[r][2] - ring[l][2]) * f];
        ring[i].fill = 1;
      }
      // 귀 바깥으로 0.006(고리 가운데 → 점 방향, 축 성분은 뺌)
      var cx = [0, 0, 0]; ring.forEach(function (q) { cx[0] += q[0] / 16; cx[1] += q[1] / 16; cx[2] += q[2] / 16; });
      ring = ring.map(function (q) { var d = sub3(q, cx), dd = dot3(d, E.ax); d = nrm3([d[0] - E.ax[0] * dd, d[1] - E.ax[1] * dd, d[2] - E.ax[2] * dd]); return [q[0] + d[0] * 0.006, q[1] + d[1] * 0.006, q[2] + d[2] * 0.006]; });
      var cc = col || dk([m.c[vHit * 3], m.c[vHit * 3 + 1], m.c[vHit * 3 + 2]], m.raw ? 0.86 : 0.92);
      m.tube(function (t) {   // 닫힌 캣멀롬 곡선(16점 사이를 부드럽게)
        var x = t * 16, i1 = Math.floor(x) % 16, u = x - Math.floor(x), P0 = ring[(i1 + 15) % 16], P1 = ring[i1], P2 = ring[(i1 + 1) % 16], P3 = ring[(i1 + 2) % 16], u2 = u * u, u3 = u2 * u;
        return [0, 1, 2].map(function (j) { return 0.5 * (2 * P1[j] + (-P0[j] + P2[j]) * u + (2 * P0[j] - 5 * P1[j] + 4 * P2[j] - P3[j]) * u2 + (-P0[j] + 3 * P1[j] - 3 * P2[j] + P3[j]) * u3); });
      }, 0.009, cc, { nu: 8, nv: 48 });
      holes++;
    });
    return holes;
  }
  // ---- 헤드폰·귀마개·헤드셋(2026-11-25): 귀를 피하는 자리 고르기 ----
  // 컵: 머리 옆(높이각·앞뒤를 조금씩 바꿔 가며) 귀에 닿지 않는 첫 자리. 머리띠: 두 컵을 잇고 머리 위로 넘어가는 활 —
  // 뒤로(또는 앞으로) 눕히는 각 β를 바꿔 가며 귀와 띠 사이가 비는 첫 각(곰 둥근 귀·고양이 세모 귀·토끼 긴 귀는 귀 뒤로, 귀 없는 펭귄은 똑바로)
  // o: {r 컵 반지름, h 컵 두께, w 띠 너비, th 띠 두께}
  function legAt(S, s, y, a) {   // 다리 둘레 각 a에서 겉면까지
    var C2 = S.ch, ax = S.leg[s][2], c = Math.cos(a), n = Math.sin(a), r = 0;
    for (var v = 0; v < S.nv; v++) {
      var o = v * NCH; if (C2[o + ML] + C2[o + MF] < 0.5 || (s ? C2[o] > 0 : C2[o] < 0) || Math.abs(C2[o + 1] - y) > 0.014) continue;
      var dx = C2[o] - ax[0], dz = C2[o + 2] - ax[2], q = Math.hypot(dx, dz); if (q > 1e-4 && (dx * c + dz * n) / q > 0.95) r = Math.max(r, q);
    }
    return r;
  }
  function headset(D, o) {
    var H = D.H, r = o.r, h = o.h, cl = 0.006;
    function cupAt(el, az) {
      var p = H.at(el, az, -0.004), n = H.nrm(el, az);
      return { el: el, az: az, p: p, n: n };
    }
    function cupClear(c) {
      var n = c.n, e1 = nrm3(crs3(n, Math.abs(n[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0])), e2 = crs3(n, e1), worst = 9;
      for (var k = 0; k < 12; k++) for (var q = 0; q <= 2; q++) {
        var a = k / 12 * TAU, rr = r * 1.06, hh = h * q / 2, p = [c.p[0] + n[0] * hh + (e1[0] * Math.cos(a) + e2[0] * Math.sin(a)) * rr, c.p[1] + n[1] * hh + (e1[1] * Math.cos(a) + e2[1] * Math.sin(a)) * rr, c.p[2] + n[2] * hh + (e1[2] * Math.cos(a) + e2[2] * Math.sin(a)) * rr];
        worst = Math.min(worst, H.earDist(p));
      }
      return worst;
    }
    // +x 쪽 컵 자리를 고르고 반대쪽은 거울로(좌우 귀 모양이 조금 달라도 컵은 같은 높이)
    var tries = [[0, 0], [-0.1, 0], [0, 0.18], [-0.1, 0.18], [-0.2, 0], [0, -0.18], [-0.2, 0.18], [-0.1, -0.18], [-0.3, 0.1], [-0.3, 0.3]], best = null, bestV = -9;
    for (var i = 0; i < tries.length; i++) {
      var L = cupAt(tries[i][0], tries[i][1]), R = cupAt(tries[i][0], Math.PI - tries[i][1]), v = Math.min(cupClear(L), cupClear(R));
      if (v > cl) { best = [L, R]; break; }
      if (v > bestV) { bestV = v; best = [L, R]; }
    }
    var cL = best[0], cR = best[1];
    // 머리띠 길: d(a) = k·cos a·ex + sin a·u(β) + (1 − sin a)·mid 를 겉면에 (a: 0 왼쪽 컵 → π 오른쪽 컵)
    var dL = H.dir(cL.el, cL.az), dR = H.dir(cR.el, cR.az), ex = [1, 0, 0], k = (dL[0] - dR[0]) / 2, mid = [0, (dL[1] + dR[1]) / 2, (dL[2] + dR[2]) / 2];
    function bandDir(a, beta) { var u = [0, Math.cos(beta), -Math.sin(beta)], sn = Math.sin(a), cs = Math.cos(a); return nrm3([k * cs * ex[0] + (1 - sn) * mid[0], sn * u[1] + (1 - sn) * mid[1], sn * u[2] + (1 - sn) * mid[2]]); }
    function elaz(d) { return [Math.asin(Math.max(-1, Math.min(1, d[1]))), Math.atan2(d[2], d[0])]; }
    var gap = o.gap || 0.005, need = o.w / 2 + 0.008, betas = o.betas || [0, 0.15, 0.3, 0.45, 0.6, 0.75, 0.9, 1.05, 1.2, -0.12, -0.25], bb = 0, bv = -9;
    for (i = 0; i < betas.length; i++) {
      var worst = 9;
      for (var q = 2; q <= 38; q++) {
        var a = q / 40 * Math.PI, ea = elaz(bandDir(a, betas[i])), p = H.at(ea[0], ea[1], gap + o.th / 2);
        // 컵 속에 들어간 띠 끝은 안 봄
        if (Math.hypot(p[0] - cL.p[0], p[1] - cL.p[1], p[2] - cL.p[2]) < r * 1.1 || Math.hypot(p[0] - cR.p[0], p[1] - cR.p[1], p[2] - cR.p[2]) < r * 1.1) continue;
        worst = Math.min(worst, H.earDist(p));
      }
      if (worst > need) { bb = betas[i]; bv = worst; break; }
      if (worst > bv) { bv = worst; bb = betas[i]; }
    }
    return { L: cL, R: cR, beta: bb, path: function (u) { return elaz(bandDir(u * Math.PI, bb)); }, gap: gap };
  }
  // 머리 둘레를 한 바퀴 도는 길(땀 머리띠·꽃 화관): 앞 높이각 elf에서 뒤로 갈수록 tilt만큼 내려감. 귀와 띠(반폭 hw) 사이가 비는 첫 tilt
  function aroundPath(D, elf, hw, gap, tilts) {
    var H = D.H, Rf = H.R([0, 0, 1]), best = tilts[0], bv = -9;
    function path(tl) { return function (u) { var az = Math.PI / 2 + u * TAU; return [elf - tl * (1 - Math.cos(az - Math.PI / 2)) / 2, az]; }; }
    for (var i = 0; i < tilts.length; i++) {
      var worst = 9, P = path(tilts[i]);
      for (var q = 0; q < 48; q++) { var ea = P(q / 48); for (var dv = -1; dv <= 1; dv += 2) worst = Math.min(worst, H.earDist(H.at(ea[0] + dv * hw / Rf, ea[1], gap))); }
      if (worst > 0.006) { best = tilts[i]; break; }
      if (worst > bv) { bv = worst; best = tilts[i]; }
    }
    return path(best);
  }
  // 머리띠 위 자리 u(0..1)의 틀: 겉면 점(띠 위로 lift) · 위(n, 겉면 바깥) · 옆(+x 쪽) → T(지역 좌표 x 옆, y 바깥, z 앞)
  function onBand(D, hs, u, lift, rz) {
    var q = hs.path(u), n = D.H.nrm(q[0], q[1]), p = D.H.at(q[0], q[1], hs.gap + lift), sd = nrm3(sub3([1, 0, 0], [n[0] * n[0], n[0] * n[1], n[0] * n[2]])), fw = crs3(sd, n);
    var cz = Math.cos(rz || 0), sz = Math.sin(rz || 0), ex = [sd[0] * cz + n[0] * sz, sd[1] * cz + n[1] * sz, sd[2] * cz + n[2] * sz], ey = [n[0] * cz - sd[0] * sz, n[1] * cz - sd[1] * sz, n[2] * cz - sd[2] * sz];
    return function (v) { return [p[0] + ex[0] * v[0] + ey[0] * v[1] + fw[0] * v[2], p[1] + ex[1] * v[0] + ey[1] * v[1] + fw[1] * v[2], p[2] + ex[2] * v[0] + ey[2] * v[1] + fw[2] * v[2]]; };
  }
  // 컵 하나: 머리 겉 자리 c.p에서 바깥(c.n)으로 h 두께. faceCol: 바깥 판 색, ring: 바깥 테두리 고리 색
  function cupOn(m, c, r0, h, col, faceCol, o) {
    o = o || {};
    var n = c.n, e1 = nrm3(crs3(n, Math.abs(n[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0])), e2 = crs3(n, e1);
    var T = function (p) { return [c.p[0] + e1[0] * p[0] + n[0] * p[1] + e2[0] * p[2], c.p[1] + e1[1] * p[0] + n[1] * p[1] + e2[1] * p[2], c.p[2] + e1[2] * p[0] + n[2] * p[1] + e2[2] * p[2]]; };
    m.frus(r0, r0 * 0.92, h, col, T, { nu: 22 });
    if (faceCol) m.frus(r0 * 0.62, r0 * 0.5, h + 0.006, faceCol, T, { nu: 16 });
    return T;
  }
  function earCup(m, D, s, r0, h, col, faceCol, z) {
    var x = s * (D.r - 0.004), T = X([x, D.hy - 0.004, z], [0, 0, -s * Math.PI / 2]);
    m.frus(r0, r0 * 0.92, h, col, T, { nu: 20 });
    if (faceCol) m.frus(r0 * 0.62, r0 * 0.5, h + 0.006, faceCol, T, { nu: 16 });
  }
  // ---- 안경 도우미: 두 눈 자리마다 f(s, T, z). 다리·코받침도 ----
  function eyes(m, D, f) { var dx = D.ex; for (var s = -1; s <= 1; s += 2) { var z = D.eyeZ(dx); f(s, X([s * dx, D.eye, z + 0.003], [0, s * 0.25, 0]), z, s * dx); } }
  function temples(m, D, w, col, rad) { eyeLegs(m, D, D.ex + w, 0.012, rad || 0.009, col); }
  // 안경다리·고글 끈(2026-12-22): 렌즈 바깥 끝(x)에서 머리 겉면을 따라 옆으로 — 예전엔 곧은 막대라 볼·관자놀이 속으로 들어갔다가 점처럼 다시 나왔음
  // back = 1이면 머리 뒤로 한 바퀴 도는 끈, 아니면 귀 밑쯤에서 끝나는 다리
  function eyeLegs(m, D, x, dy, rad, col, o) {
    o = o || {}; var H = D.H, y = D.eye + (dy || 0), z = D.eyeZ(Math.min(x, D.r * 0.95)) - H.c[2], a0 = Math.atan2(x, z) - 0.1;
    function el(az, yy) { var e = 0, R; for (var k = 0; k < 4; k++) { R = H.R(H.dir(e, az)); e = Math.asin(Math.max(-0.8, Math.min(0.8, (yy - H.c[1]) / R))); } return e; }
    if (o.back) { strap(m, H, function (u) { var a = a0 + (TAU - 2 * a0) * u, az = Math.PI / 2 - a; return [el(az, y + (o.up || 0) * Math.sin(Math.PI * u)), az]; }, rad * 2.6, rad * 1.2, 0.001, col, { nu: 44, nv: 10 }); return; }
    for (var s = -1; s <= 1; s += 2) (function (s) {
      var a1 = Math.max(a0 + 0.5, 1.72); strap(m, H, function (u) { var a = a0 + (a1 - a0) * u, az = Math.PI / 2 - s * a; return [el(az, y + 0.012 * u - 0.03 * Math.pow(Math.max(0, u - 0.8) / 0.2, 2)), az]; }, rad * 2.1, rad * 1.5, 0.001, col, { nu: 18, nv: 9 });
    })(s);
  }
  function bridge(m, D, w, col, rad, dy) { var x = Math.max(0.012, D.ex - w), y = D.eye + (dy || 0.014), z = D.eyeZ(0) + 0.002, z1 = D.eyeZ(x) + 0.001; m.tube(function (t) { var q = t * 2 - 1; return [q * x, y + 0.006 * (1 - q * q), z1 + (Math.max(z, z1) - z1) * (1 - q * q)]; }, rad || 0.009, col, { nu: 10, nv: 8 }); }
  function superE(Rx, Ry, p) { return function (t) { var a = t * TAU, c = Math.cos(a), s = Math.sin(a); return [(c < 0 ? -1 : 1) * Math.pow(Math.abs(c), p) * Rx, (s < 0 ? -1 : 1) * Math.pow(Math.abs(s), p) * Ry]; }; }
  // 얼굴을 따라 휘는 띠(고글·바이저): 얼굴 앞에서 x를 따라 eyeZ로 휜다
  function visor(m, D, w, h, y0, col, o) {
    o = o || {};
    m.surf(function (u, v) { var x = (u - 0.5) * 2 * w, z = D.eyeZ(Math.min(Math.abs(x), D.r * 0.98)) + (o.dz || 0.02) - Math.pow(Math.abs(x) / D.r, 2) * 0.02; var nb = D.noseT ? Math.max(0, D.noseT + 0.006 - (y0 - 0.5 * h)) * Math.exp(-Math.pow(x / 0.05, 2)) : 0; return [x, y0 + (v - 0.5) * h + nb * (1 - v), z]; },   /* 가운데 아래는 코 위로 파임 */
      o.nu || 20, o.nv || 6, col, function (P) { return [0, P[1], D.cz]; });
  }
  // ---- 목도리 도우미: 목 둘레 고리(색 띠를 또렷하게 나눠서) + 늘어진 끝 ----
  function neckRing(m, D, thick, cols, o) {
    o = o || {};
    var zc = (D.nzf + D.nzb) / 2, Rz = (D.nzf - D.nzb) / 2 + (o.gap || 0.012), Rx = D.nr * 0.9 + (o.gap || 0.012), y = D.ny - (o.dy || 0.005), n = cols.length;
    for (var k = 0; k < n; k++) m.ring(Rx, Rz, thick, cols[k], X([0, y, zc]), { nu: Math.max(3, Math.round(32 / n)), nv: 10, a0: k / n * TAU + (o.ph || 0), a1: (k + 1) / n * TAU + (o.ph || 0) + 0.002 });
    return { zc: zc, Rx: Rx, Rz: Rz, y: y };
  }
  // 늘어진 끝: 가슴 앞(fzAt)을 따라 기울여 x 자리에. cols: 위에서부터 띠 색(또렷하게 나눈 상자들)
  function scarfTail(m, D, x, len, wid, cols, o) {
    o = o || {};
    var y = D.ny - 0.005, n = cols.length, hh = len / n, zAt = function (yy) { var a = Math.PI / 2; for (var q = 0; q < 8; q++) a = Math.acos(Math.max(-0.9, Math.min(0.9, x / Math.max(0.08, D.NK.R(a, yy))))); return D.NK.at(a, yy, 0)[2]; };
    var ya = y - 0.03, yb2 = y - 0.018 - len, za = zAt(ya), zb3 = zAt(Math.max(yb2, D.ny - 0.13)), tilt = Math.atan2(zb3 - za, Math.max(0.03, ya - Math.max(yb2, D.ny - 0.13)));   // 고리 바로 밑에서 시작해 가슴 겉면을 따라(예전엔 고리와 떨어져 보였음)
    var TB = X([x, y - 0.014 - len / 2, (za + zb3) / 2 + 0.024], [-tilt, 0, o.rz || -0.1]);
    for (var k = 0; k < n; k++) (function (k) { m.box(wid, hh * 0.56, 0.02, 0.55, cols[k], function (p) { return TB([p[0], p[1] + len / 2 - hh * (k + 0.5), p[2]]); }, { nu: 12, nv: 8 }); })(k);
    if (o.fringe) for (var q = 0; q < 5; q++) { var fx = (q - 2) * wid * 0.4; m.seg(TB([fx, -len / 2 + 0.004, 0]), TB([fx, -len / 2 - 0.022, 0]), 0.004, o.fringe, { nu: 5 }); }
    return TB;
  }

  var MORE = {
    // ======== 머리 10 ========
    headphones: { slot: 'head', name: '헤드폰', emoji: '🎧', rarity: 1, bone: 'head', make: function (m, D) {
      // 2026-11-25 선생님: "헤드폰 머리띠가 귀를 뚫고 지나가" → 귀를 피하는 컵 자리·머리띠 각(headset), 띠는 실제 머리 겉면을 따라(strap)
      var B = hex(0x3c7bf0), r0 = D.r * 0.27, hs = headset(D, { r: r0, h: 0.045, w: 0.032, th: 0.015 });
      strap(m, D.H, hs.path, 0.032, 0.015, hs.gap, B);
      strap(m, D.H, function (u) { return hs.path(0.36 + u * 0.28); }, 0.038, 0.012, hs.gap + 0.012, hex(0x2a2f3d), { nu: 18 });   // 머리 위 쿠션
      cupOn(m, hs.L, r0, 0.045, B, hex(0xf2f6ff)); cupOn(m, hs.R, r0, 0.045, B, hex(0xf2f6ff));
    } },
    earmuffs: { slot: 'head', name: '털 귀마개', emoji: '❄️', rarity: 1, bone: 'head', make: function (m, D) {
      var W = hex(0xfffaf2), W2 = hex(0xffe8f1), R = D.r * 0.27, hs = headset(D, { r: R * 1.05, h: R * 1.5, w: 0.018, th: 0.012 });
      strap(m, D.H, hs.path, 0.018, 0.012, hs.gap, hex(0xff8fc0));
      [hs.L, hs.R].forEach(function (c) {
        var n = c.n, e1 = nrm3(crs3(n, Math.abs(n[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0])), e2 = crs3(n, e1), T = function (p) { return [c.p[0] + e1[0] * p[0] + n[0] * p[1] + e2[0] * p[2], c.p[1] + e1[1] * p[0] + n[1] * p[1] + e2[1] * p[2], c.p[2] + e1[2] * p[0] + n[2] * p[1] + e2[2] * p[2]]; };
        m.ell(R, R * 0.75, R, W, function (p) { return T([p[0], p[1] + R * 0.62, p[2]]); }, { nu: 14, nv: 10 });
        for (var q = 0; q < 8; q++) { var a = q / 8 * TAU; (function (a, q) { m.ell(R * 0.42, R * 0.42, R * 0.42, q % 2 ? W : W2, function (p) { return T([p[0] + Math.cos(a) * R * 0.78, p[1] + R * 0.72, p[2] + Math.sin(a) * R * 0.78]); }, { nu: 8, nv: 6 }); })(a, q); }
      });
    } },
    sweatband: { slot: 'head', name: '땀 머리띠', emoji: '🎾', rarity: 1, bone: 'head', make: function (m, D) {
      // 2026-11-25 선생님: "땀 머리띠는 앞에 보면 끊어져 있어" — 공 모양 고리라 공보다 앞으로 나온 이마에 묻혔다 → 실제 머리 겉면을 따라 이어진 띠
      var H = D.H, w = 0.054, th = 0.015, y0 = D.eye + D.r * 0.26 + w / 2, Rf = H.R([0, 0, 1]), elf = Math.asin(Math.max(-0.9, Math.min(0.9, (y0 - H.c[1]) / Rf)));
      var Rd = hex(0xe8464e), col = function (u, v) { var c = Math.cos(v * TAU), t = (c < 0 ? -1 : 1) * Math.pow(Math.abs(c), 0.45); return Math.abs(t) < 0.3 ? C.white : Rd; };
      // 뒤가 내려가는 각(귀가 띠 높이에 있으면 귀 밑으로): 귀와 띠 사이가 비는 첫 값
      var path = aroundPath(D, elf, w / 2, 0.012, [0.12, 0, 0.25, 0.4, 0.55, 0.7]);
      strap(m, H, path, w, th, 0.009, col, { closed: true, nu: 72, nv: 16 });
    } },
    beret: { slot: 'head', name: '베레모', emoji: '🎨', rarity: 1, bone: 'head', holes: true, make: function (m, D) {
      var N = hex(0x34479a), T = X([D.r * 0.08, D.top - D.r * 0.18, D.cz - 0.005], [0.12, 0, -0.26]);
      m.ell(D.r * 1.0, D.r * 0.3, D.r * 0.98, N, T, { nu: 26, nv: 10 });
      m.ring(D.r * 0.86, D.r * 0.84, 0.012, hex(0x24326f), function (p) { return T([p[0], p[1] - D.r * 0.12, p[2]]); }, { nu: 30 });
      m.frus(0.007, 0.004, 0.03, hex(0x24326f), function (p) { return T([p[0], p[1] + D.r * 0.28, p[2]]); }, { nu: 8 });
    } },
    bucket_hat: { slot: 'head', name: '벙거지 모자', emoji: '👒', rarity: 1, bone: 'head', holes: true, make: function (m, D) {
      var y0 = D.top - D.r * 0.48, G = hex(0x7cc9a0), G2 = hex(0x4fa77c);
      m.frus(D.r * 0.92, D.r * 0.8, D.r * 0.42, G, X([0, y0, D.cz]), { cap: false, nu: 26 });
      m.ell(D.r * 0.8, D.r * 0.16, D.r * 0.8, G, X([0, y0 + D.r * 0.42, D.cz]), { v1: Math.PI / 2, nu: 24 });
      m.frus(D.r * 1.42, D.r * 0.92, D.r * 0.2, G, X([0, y0 - D.r * 0.2, D.cz]), { cap: false, nu: 30 });   // 아래로 처진 챙
      m.frus(D.r * 0.93, D.r * 0.91, D.r * 0.12, G2, X([0, y0 + 0.004, D.cz]), { cap: false, nu: 26 });
    } },
    gaming_headset: { slot: 'head', name: '게임 헤드셋', emoji: '🎮', rarity: 2, bone: 'head', make: function (m, D) {
      var K = hex(0x262a35), L = hex(0x44f08a), r0 = D.r * 0.3, hs = headset(D, { r: r0, h: 0.05, w: 0.036, th: 0.017 });
      strap(m, D.H, hs.path, 0.036, 0.017, hs.gap, K);
      [hs.L, hs.R].forEach(function (c) {
        var T = cupOn(m, c, r0, 0.05, K, null);
        m.ring(D.r * 0.21, D.r * 0.21, 0.007, L, function (p) { return T([p[0], p[1] + 0.05, p[2]]); }, { nu: 22 });   // 초록 불빛
        m.ell(D.r * 0.12, 0.006, D.r * 0.12, L, function (p) { return T([p[0], p[1] + 0.052, p[2]]); }, { nu: 10, nv: 6 });
      });
      // 오른쪽(−x) 컵에서 입 앞으로 오는 마이크
      var c = hs.R, p0 = [c.p[0] + c.n[0] * 0.03, c.p[1] - r0 * 0.5, c.p[2] + r0 * 0.5], mouth = [-D.r * 0.3, D.eye - D.r * 0.5, D.eyeZ(D.r * 0.3) + 0.02];
      m.tube(function (t) { return [p0[0] + (mouth[0] - p0[0]) * t, p0[1] + (mouth[1] - p0[1]) * t - Math.sin(t * Math.PI) * 0.03, p0[2] + (mouth[2] - p0[2]) * t + Math.sin(t * Math.PI) * 0.02]; }, 0.007, K, { nu: 6, nv: 12 });
      m.ell(0.016, 0.016, 0.018, L, X(mouth), { nu: 10, nv: 6 });
    } },
    aviator_cap: { slot: 'head', name: '비행사 모자', emoji: '✈️', rarity: 2, bone: 'head', holes: true, make: function (m, D) {
      var Br = hex(0x9a6238), Br2 = hex(0x7a4a28), Fur = hex(0xf3e2c4);
      // 앞을 위로 젖혀 쓴다(앞 테두리가 눈 위로 — 주둥이가 긴 공룡에서 테두리 털이 얼굴을 가로질렀다)
      var TC = X([0, D.hy + 0.01, D.cz], [-0.38, 0, 0]);
      m.ell(D.r * 1.03, D.top - D.hy + 0.02, D.r * 1.06, Br, TC, { v1: Math.PI * 0.5, nu: 26, nv: 10 });
      m.ring(D.r * 1.035, D.r * 1.065, 0.012, Fur, function (p) { return TC([p[0], p[1] + 0.004, p[2]]); }, { nu: 32 });
      for (var s = -1; s <= 1; s += 2) m.ell(0.022, D.r * 0.42, D.r * 0.34, Br2, X([s * (D.r * 0.98), D.hy - D.r * 0.28, D.cz - 0.01], [0, 0, s * 0.12]), { nu: 12, nv: 8 });   // 귀 덮개
      // 이마 위에 올린 고글
      var gy = D.top - D.r * 0.32, gz = D.cz + Math.sqrt(Math.max(0, D.r * D.r - (gy - D.hy) * (gy - D.hy) * 0.8)) * 1.02;
      var gr = D.r * 1.03 * Math.sqrt(Math.max(0.05, 1 - Math.pow((gy - D.hy) / (D.top - D.hy + 0.012), 2))) + 0.006;
      m.ring(gr, gr * 1.01, 0.008, hex(0x5a3a22), X([0, gy, D.cz]), { nu: 32 });
      for (s = -1; s <= 1; s += 2) {
        var T = X([s * D.r * 0.3, gy + 0.01, gz + 0.005], [-0.55, s * 0.3, 0]);
        m.frus(D.r * 0.17, D.r * 0.15, 0.02, hex(0xd9a23a), function (p) { return T([p[0], p[2], -p[1]]); }, { nu: 18 });
        m.ell(D.r * 0.13, D.r * 0.13, 0.008, hex(0x7fd4e8), function (p) { return T([p[0], p[1], p[2] + 0.021]); }, { nu: 14, nv: 6 });
      }
    } },
    cowboy_hat: { slot: 'head', name: '카우보이 모자', emoji: '🤠', rarity: 2, bone: 'head', holes: true, make: function (m, D) {
      var y0 = D.top - D.r * 0.38, Br = hex(0xb07440), Bd = hex(0x5a3a22), R0 = D.r * 0.74;
      m.surf(function (u, v) {   // 챙: 양옆이 위로 말린다
        var a = u * TAU, rr = R0 + v * D.r * 0.9, cx = Math.cos(a), up = Math.pow(v, 1.6) * D.r * 0.42 * Math.pow(Math.abs(cx), 1.5) - v * D.r * 0.06 * Math.max(0, Math.sin(a));
        return [cx * rr, y0 + up, D.cz + Math.sin(a) * rr * 0.95];
      }, 36, 6, Br, function (P) { return [0, P[1] - 0.05, D.cz]; });
      m.frus(R0, D.r * 0.6, D.r * 0.62, Br, X([0, y0, D.cz]), { cap: false, nu: 26 });
      m.ell(D.r * 0.6, D.r * 0.14, D.r * 0.6, Br, X([0, y0 + D.r * 0.62, D.cz]), { v1: Math.PI / 2, nu: 22 });
      m.frus(R0 + 0.002, R0 * 0.98, D.r * 0.13, Bd, X([0, y0 + 0.004, D.cz]), { cap: false, nu: 26 });
    } },
    viking_helmet: { slot: 'head', name: '바이킹 투구', emoji: '⚔️', rarity: 2, bone: 'head', holes: true, make: function (m, D) {
      var y0 = D.top - D.r * 0.6, Sv = hex(0xb8c2cf), G = C.gold, H = hex(0xf6efe0);
      m.ell(D.r * 1.02, D.r * 0.66, D.r * 1.03, Sv, X([0, y0, D.cz]), { v1: Math.PI / 2, nu: 26, nv: 10 });
      m.frus(D.r * 1.04, D.r * 1.03, D.r * 0.15, G, X([0, y0 - D.r * 0.05, D.cz]), { cap: false, nu: 28 });
      m.loop(function (t) { var a = Math.PI * (0.04 + 0.92 * t); return [Math.cos(a) * D.r * 1.035, Math.sin(a) * D.r * 0.69]; }, 0.011, G, X([0, y0, D.cz], [0, Math.PI / 2, 0]), { nu: 26, open: true });
      for (var s = -1; s <= 1; s += 2) (function (s) {
        var b = [s * D.r * 0.9, y0 + D.r * 0.18, D.cz];
        m.tube(function (t) { return [b[0] + s * t * D.r * 0.55, b[1] + t * D.r * 0.25 + t * t * D.r * 0.45, b[2] - t * t * D.r * 0.08]; }, function (t) { return D.r * (0.15 * (1 - t) + 0.015); }, H, { nu: 10, nv: 10 });
        m.ring(D.r * 0.15, D.r * 0.15, 0.008, G, X(b, [0, 0, s * Math.PI / 2 - s * 0.3]), { nu: 16 });
      })(s);
    } },
    halo: { slot: 'head', name: '천사 고리', emoji: '😇', rarity: 3, bone: 'head', make: function (m, D) {
      var y = (D.ht - D.top > 0.12 ? D.ht + 0.03 : D.top + 0.075), R = D.r * 0.6;
      m.ring(R, R, 0.017, hex(0xffcf3a), X([0, y, D.cz - 0.01], [0.12, 0, 0]), { nu: 40, nv: 10 });
      m.ring(R * 0.98, R * 0.98, 0.007, hex(0xfff6c2), X([0, y + 0.014, D.cz - 0.01], [0.12, 0, 0]), { nu: 40, nv: 6 });
      for (var k = 0; k < 3; k++) { var a = 0.6 + k * 2.1; m.flat(starS(0.022, 0.4), hex(0xfff0a0), X([Math.cos(a) * R * 1.25, y + 0.02 + k * 0.012, D.cz + Math.sin(a) * R * 1.1], [0, -a + Math.PI / 2, 0]), { nu: 20 }); }
    } },

    // ======== 피라미드 대탈출 상자에서만 나오는 7가지 (2026-11-20) ========
    // only: 'pyramid' → 광장 선물 상자·게임 선물에는 안 나오고, 피라미드 상자에서 얻으면 옷장에 들어온다(games/uriban_bridge.js의 짝표)
    cat_ears: { slot: 'head', name: '고양이 귀', emoji: '🐱', rarity: 1, only: 'pyramid', bone: 'head', make: function (m, D) {
      // 머리띠는 헤드폰처럼 귀를 피해 가는 길(headset), 세모 귀는 띠 위 머리 꼭대기 양옆
      var B = hex(0x4a4150), P = hex(0xffb0cc), hs = headset(D, { r: 0.012, h: 0.01, w: 0.022, th: 0.012, betas: [0, -0.12, -0.25, -0.38, -0.5, -0.62, -0.75, 0.15, 0.3, 0.45, 0.6, 0.75, 0.9] });   // 머리띠 장식은 귀 앞(머리 위)으로 먼저
      strap(m, D.H, hs.path, 0.022, 0.012, hs.gap, B);
      for (var s = -1; s <= 1; s += 2) {
        var T = onBand(D, hs, 0.5 - s * 0.13, 0.004, -s * 0.3);
        m.frus(D.r * 0.33, 0.01, D.r * 0.56, B, function (p) { return T([p[0], p[1], p[2] * 0.55]); }, { nu: 3 });                                                     // 세모 귀
        m.frus(D.r * 0.19, 0.006, D.r * 0.4, P, function (p) { return T([p[0], p[1] + 0.01, p[2] * 0.4 + D.r * 0.07]); }, { nu: 3 });   // 귀 안쪽 분홍
      }
    } },
    magician_hat: { slot: 'head', name: '마술사 모자', emoji: '🎩', rarity: 2, only: 'pyramid', bone: 'head', holes: true, make: function (m, D) {
      var y0 = D.top - D.r * 0.3, K = hex(0x2f2a3a), R = D.r * 0.54, H = D.r * 0.92;
      m.ell(D.r * 0.98, 0.016, D.r * 0.98, K, X([0, y0, D.cz]), { nu: 28 });                                       // 챙
      m.frus(R, R * 1.07, H, K, X([0, y0, D.cz]), { nu: 24 });                                                       // 높은 통
      m.frus(R * 1.015, R * 1.035, H * 0.24, hex(0xe8464e), X([0, y0 + 0.012, D.cz]), { cap: false, nu: 24 });      // 빨간 띠
      m.flat(starS(0.032, 0.42), C.yellow, X([0, y0 + H * 0.13, D.cz + R * 1.05 + 0.006]), { nu: 20 });             // 띠의 별
    } },
    grad_cap: { slot: 'head', name: '학사모', emoji: '🎓', rarity: 2, only: 'pyramid', bone: 'head', holes: true, make: function (m, D) {
      var y0 = D.top - D.r * 0.36, K = hex(0x2c3150), S = D.r * 0.72, ty = y0 + D.r * 0.34;
      m.ell(D.r * 0.8, D.r * 0.36, D.r * 0.82, K, X([0, y0, D.cz]), { v1: Math.PI / 2, nu: 24 });                  // 머리에 쓰는 둥근 부분
      m.box(S, 0.014, S, 0.25, K, X([0, ty, D.cz], [0, Math.PI / 4, 0]));                                           // 네모 판(마름모로)
      m.ell(0.018, 0.011, 0.018, C.gold, X([0, ty + 0.014, D.cz]), { nu: 8, nv: 5 });                                // 가운데 단추
      var mid = [S * 0.98, ty + 0.012, D.cz + 0.01], end = [S * 1.02, ty - D.r * 0.3, D.cz + 0.02];
      m.seg([0, ty + 0.016, D.cz], mid, 0.005, C.gold); m.seg(mid, end, 0.005, C.gold);
      m.frus(0.02, 0.007, 0.055, C.gold, X([end[0], end[1] - 0.055, end[2]]), { nu: 10 });                           // 술
    } },
    star_antenna: { slot: 'head', name: '별 더듬이', emoji: '⭐', rarity: 2, only: 'pyramid', bone: 'head', make: function (m, D) {
      var B = hex(0x6c4fd6), hs = headset(D, { r: 0.012, h: 0.01, w: 0.02, th: 0.011, betas: [0, -0.12, -0.25, -0.38, -0.5, -0.62, -0.75, 0.15, 0.3, 0.45, 0.6, 0.75, 0.9] });
      strap(m, D.H, hs.path, 0.02, 0.011, hs.gap, B);
      for (var s = -1; s <= 1; s += 2) {
        var T = onBand(D, hs, 0.5 - s * 0.14, 0.004, -s * 0.45), p0 = T([0, 0, 0]), p1 = T([0, D.r * 0.72, 0.02]);
        m.seg(p0, p1, 0.007, hex(0x3a3340));
        m.flat(starS(0.066, 0.44), C.yellow, X([p1[0], p1[1] + 0.03, p1[2] + 0.008], [0, 0, s * 0.2]), { nu: 20 });
        m.flat(starS(0.066, 0.44), C.yellow, X([p1[0], p1[1] + 0.03, p1[2] - 0.004], [0, Math.PI, s * 0.2]), { nu: 20 });   // 뒤에서 봐도 별
      }
    } },
    egg_hat: { slot: 'head', name: '계란프라이 모자', emoji: '🍳', rarity: 2, only: 'pyramid', bone: 'head', holes: true, make: function (m, D) {
      // 앞으로 살짝 기울여 얹는다(납작하게 두면 앞에서 볼 때 흰자 테두리만 보였다)
      var W = hex(0xfffdf6), T = X([0, D.top + D.r * 0.01, D.cz - D.r * 0.08], [0.3, 0, 0]);
      m.surf(function (u, v) {   // 흰자: 울퉁불퉁 동그란 판, 가장자리는 살짝 처짐
        var a = u * TAU, rr = D.r * (0.92 + 0.12 * Math.sin(a * 3 + 0.6) + 0.06 * Math.sin(a * 5)) * v;
        var p = T([Math.cos(a) * rr, 0.012 - Math.pow(v, 2.2) * D.r * 0.08, Math.sin(a) * rr]), H = D.H, d = nrm3(sub3(p, H.c)), g = Math.max(H.R(d) + 0.012 - Math.hypot(p[0] - H.c[0], p[1] - H.c[1], p[2] - H.c[2]), 0); return [p[0] + d[0] * g, p[1] + d[1] * g, p[2] + d[2] * g];   /* 머리가 흰자를 뚫고 나오지 않게 겉면 위로 */
      }, 36, 6, W, function (P) { return [P[0], P[1] - 0.06, P[2]]; });
      m.ell(D.r * 0.36, D.r * 0.24, D.r * 0.36, hex(0xffb81f), function (p) { return T([p[0] + D.r * 0.06, p[1] + 0.012, p[2] + D.r * 0.08]); }, { v1: Math.PI / 2, nu: 20 });   // 노른자
      m.ell(0.022, 0.01, 0.016, hex(0xfff3c4), function (p) { return T([p[0] - D.r * 0.04, p[1] + D.r * 0.22, p[2] + D.r * 0.02]); }, { nu: 8, nv: 5 });                // 반짝
    } },
    pharaoh_nemes: { slot: 'head', name: '파라오 두건', emoji: '🏺', rarity: 3, only: 'pyramid', bone: 'head', holes: true, make: function (m, D) {
      var Bl = hex(0x2f5fd0), Gd = C.gold, y0 = D.top - D.r * 0.55;
      var stripe = function (u, v, P) { return Math.floor((P[1] - y0) * 34 + 20) % 2 ? Gd : Bl; };
      m.ell(D.r * 1.06, D.r * 0.62, D.r * 1.04, stripe, X([0, y0, D.cz - D.r * 0.04]), { v1: Math.PI / 2, nu: 26, nv: 10 });   // 머리 덮개
      m.frus(D.r * 1.07, D.r * 1.07, D.r * 0.12, Gd, X([0, y0 - 0.004, D.cz - D.r * 0.04]), { cap: false, nu: 26 });             // 이마 금띠
      for (var s = -1; s <= 1; s += 2) {   // 양옆으로 늘어진 천(줄무늬)
        var T = X([s * D.r * 0.98, y0 - D.r * 0.38, D.cz - D.r * 0.12], [0.12, 0, s * 0.18]);
        m.box(D.r * 0.13, D.r * 0.44, D.r * 0.3, 0.35, function (u, v, P) { return Math.floor((P[1] - y0) * 34 + 20) % 2 ? Gd : Bl; }, T);
      }
      m.ell(0.024, 0.04, 0.02, Gd, X([0, y0 + D.r * 0.06, D.cz + D.r * 1.03]), { nu: 10, nv: 7 });                              // 이마 장식
      m.ell(0.014, 0.014, 0.01, C.ruby, X([0, y0 + D.r * 0.07, D.cz + D.r * 1.05]), { nu: 8, nv: 5 });
    } },
    kinball_hat: { slot: 'head', name: '꼬마 킨볼 모자', emoji: '💗', rarity: 3, only: 'pyramid', bone: 'head', holes: true, make: function (m, D) {
      var y0 = D.top - D.r * 0.08, R = D.r * 0.5, Pk = hex(0xff7fb6), Pk2 = hex(0xff5c9d);
      m.ring(D.r * 0.5, D.r * 0.5, 0.014, hex(0xfff0f6), X([0, y0, D.cz]), { nu: 28 });                                         // 받침 고리
      m.ell(R, R, R, function (u, v, P) { var a = Math.atan2(P[2] - D.cz, P[0]); return Math.abs(Math.sin(a * 2)) < 0.12 ? Pk2 : Pk; }, X([0, y0 + R * 0.92, D.cz]), { nu: 28, nv: 16 });   // 분홍 큰 공
      m.ell(R * 0.32, R * 0.16, R * 0.2, hex(0xffe3f0), X([-R * 0.38, y0 + R * 1.5, D.cz + R * 0.5], [0, 0, 0.5]), { nu: 10, nv: 6 });  // 반짝
    } },

    // ======== 안경 10 ========
    square_glasses: { slot: 'face', name: '네모 뿔테 안경', emoji: '🤓', rarity: 1, bone: 'head', make: function (m, D) {
      var K = hex(0x24262e), R = D.r * 0.22;
      eyes(m, D, function (s, T) { m.loop(superE(R * 1.08, R * 0.82, 0.45), 0.015, K, T, { nu: 44 }); });
      temples(m, D, R, K, 0.011); bridge(m, D, R, K, 0.011, 0.02);
    } },
    glasses_3d: { slot: 'face', name: '3D 안경', emoji: '🎬', rarity: 1, bone: 'head', make: function (m, D) {
      var W = hex(0xf7f7f2), R = D.r * 0.22;
      eyes(m, D, function (s, T) {
        m.box(R * 1.15, R * 0.86, 0.006, 0.25, W, T);
        m.box(R * 0.9, R * 0.62, 0.006, 0.3, s < 0 ? hex(0xff3d4f) : hex(0x31d0ff), function (p) { return T([p[0], p[1], p[2] + 0.007]); });
      });
      m.box(D.r * 0.08, R * 0.3, 0.006, 0.4, W, X([0, D.eye + R * 0.35, D.eyeZ(0) + 0.002]));
      temples(m, D, R * 1.1, W, 0.009);
    } },
    swim_goggles: { slot: 'face', name: '수경', emoji: '🏊', rarity: 1, bone: 'head', make: function (m, D) {
      var B = hex(0x2f8cff), R = D.r * 0.2;
      eyes(m, D, function (s, T) {
        m.ell(R, R * 0.78, 0.02, hex(0x7fd0ff), T, { nu: 18, nv: 8 });
        m.loop(superE(R * 1.02, R * 0.8, 1), 0.012, B, T, { nu: 36 });
        m.ell(R * 0.3, R * 0.2, 0.006, hex(0xe8f8ff), function (p) { return T([p[0] - R * 0.35, p[1] + R * 0.3, p[2] + 0.016]); }, { nu: 8, nv: 5 });
      });
      bridge(m, D, R, B, 0.007, 0.0);
      eyeLegs(m, D, D.ex + R * 0.95, 0, 0.009, B, { back: 1 });   // 뒤로 도는 끈
    } },
    round_shades: { slot: 'face', name: '동그란 선글라스', emoji: '😎', rarity: 1, bone: 'head', make: function (m, D) {
      var G = hex(0xe0a414), R = D.r * 0.2;
      eyes(m, D, function (s, T) {
        m.frus(R, R, 0.004, hex(0xff8a2a), function (p) { return T([p[0], p[2], p[1]]); }, { nu: 22 });
        m.loop(function (t) { return [Math.cos(t * TAU) * R, Math.sin(t * TAU) * R]; }, 0.008, G, T, { nu: 36 });
        m.ell(R * 0.28, R * 0.18, 0.004, hex(0xffd7a0), function (p) { return T([p[0] - R * 0.35, p[1] + R * 0.35, p[2] + 0.006]); }, { nu: 8, nv: 5 });
      });
      temples(m, D, R, G, 0.006); bridge(m, D, R, G, 0.006, 0.015);
    } },
    lab_goggles: { slot: 'face', name: '실험 보안경', emoji: '🔬', rarity: 1, bone: 'head', make: function (m, D) {
      var F = hex(0x6c7a8f), R = D.r * 0.23;
      eyes(m, D, function (s, T) {
        m.box(R * 1.02, R * 0.78, 0.016, 0.5, hex(0xcff0ff), T);
        m.loop(superE(R * 1.05, R * 0.82, 0.55), 0.015, F, T, { nu: 40 });
        m.box(R * 0.25, R * 0.12, 0.004, 0.5, C.white, function (p) { return T([p[0] - R * 0.4, p[1] + R * 0.4, p[2] + 0.018]); });
      });
      bridge(m, D, R, F, 0.012, 0.01);
      eyeLegs(m, D, D.ex + R * 0.98, 0.006, 0.01, hex(0x2a2f3d), { back: 1 });
    } },
    rainbow_visor: { slot: 'face', name: '무지개 고글', emoji: '🌈', rarity: 2, bone: 'head', make: function (m, D) {
      var RB = [0xff5a5a, 0xff9a3c, 0xffd84f, 0x6bd16b, 0x4fa8ff, 0x9a6bff].map(hex);
      visor(m, D, D.r * 0.82, D.r * 0.36, D.eye + 0.004, function (u, v) { return RB[Math.min(5, Math.floor((1 - v) * 6))]; }, { nv: 12, dz: 0.024 });
      eyeLegs(m, D, D.r * 0.8, 0.004, 0.011, C.white);
    } },
    flower_glasses: { slot: 'face', name: '꽃 안경', emoji: '🌼', rarity: 2, bone: 'head', make: function (m, D) {
      var P = hex(0xff6fa8), R = D.r * 0.22;
      eyes(m, D, function (s, T) {
        m.loop(function (t) { var a = t * TAU, rr = R * (0.84 + 0.2 * Math.cos(5 * a)); return [Math.cos(a) * rr, Math.sin(a) * rr]; }, 0.012, P, T, { nu: 60 });
        for (var q = 0; q < 5; q++) { var a = q / 5 * TAU; m.ell(0.01, 0.01, 0.008, C.yellow, function (p) { return T([p[0] + Math.cos(a) * R * 1.04, p[1] + Math.sin(a) * R * 1.04, p[2] + 0.004]); }, { nu: 8, nv: 5 }); }
      });
      temples(m, D, R, P, 0.009); bridge(m, D, R * 0.9, hex(0x6bbf59), 0.009, 0.016);
    } },
    cyber_visor: { slot: 'face', name: '사이버 바이저', emoji: '🤖', rarity: 2, bone: 'head', make: function (m, D) {
      var Cy = hex(0x3ff0ff), K = hex(0x23283a);
      visor(m, D, D.r * 0.86, D.r * 0.32, D.eye + 0.006, function (u, v) { return v > 0.62 && v < 0.8 ? hex(0xd8ffff) : Cy; }, { nv: 8, dz: 0.022 });
      for (var e = -1; e <= 1; e += 2) m.loop(function (t) { return [(t - 0.5) * 2 * D.r * 0.88, 0]; }, 0.008, K, function (p) { var x = p[0]; return [x, D.eye + 0.006 + e * D.r * 0.165 + (e < 0 && D.noseT ? Math.max(0, D.noseT + 0.006 - (D.eye + 0.006 - D.r * 0.16)) * Math.exp(-Math.pow(x / 0.05, 2)) : 0), D.eyeZ(Math.min(Math.abs(x), D.r * 0.98)) + 0.022 - Math.pow(Math.abs(x) / D.r, 2) * 0.02]; }, { nu: 24, open: true });
      eyeLegs(m, D, D.r * 0.8, 0.006, 0.014, K);
    } },
    eye_patch: { slot: 'face', name: '해적 안대', emoji: '🏴‍☠️', rarity: 2, bone: 'head', make: function (m, D) {
      var K = hex(0x1f1c24), dx = D.ex, z = D.eyeZ(dx);
      m.ell(D.r * 0.21, D.r * 0.18, 0.014, K, X([dx, D.eye, z + 0.004], [0, 0.25, 0]), { nu: 18, nv: 8 });
      m.flat(function (t) { var a = t * TAU; return [Math.cos(a) * 0.012 * (0.6 + 0.4 * Math.cos(2 * a)), Math.sin(a) * 0.016]; }, C.white, X([dx, D.eye + 0.004, z + 0.02], [0, 0.25, 0]), { nu: 16 });   // 작은 해골 무늬 자리
      // 끈 하나: 안대 위에서 이마를 비스듬히 넘어 머리 뒤로 돌아 안대 옆으로(머리 겉면을 따라)
      var H = D.H; m.tube(function (t) {
        var e = 0, yy, az = Math.PI / 2 - 0.30 + t * (TAU - 0.45);
        yy = D.eye + D.r * 0.12 * (1 - t) + D.r * 0.42 * Math.pow(Math.sin(Math.PI * Math.min(1, t * 1.25)), 1.2) * (1 - 0.5 * t);
        for (var k = 0; k < 4; k++) e = Math.asin(Math.max(-0.85, Math.min(0.85, (yy - H.c[1]) / H.R(H.dir(e, az))))); return H.at(e, az, 0.005);
      }, 0.0065, K, { nu: 6, nv: 60 });
    } },
    diamond_shades: { slot: 'face', name: '다이아 선글라스', emoji: '💎', rarity: 3, bone: 'head', make: function (m, D) {
      var G = C.gold, R = D.r * 0.25, dia = function (t) { var a = t * TAU, c = Math.cos(a), s = Math.sin(a), k = 1 / (Math.abs(c) + Math.abs(s)); return [c * k * R * 1.05, s * k * R * 0.9]; };
      eyes(m, D, function (s, T) {
        m.flat(dia, hex(0x8fe3ff), function (p) { return T([p[0], p[1], p[2] + 0.002]); }, { nu: 48 });
        m.loop(dia, 0.01, G, T, { nu: 48 });
        m.ell(R * 0.32, 0.005, 0.004, C.white, function (p) { return T([p[0] - R * 0.2, p[1] + R * 0.2, p[2] + 0.008]); }, { nu: 8, nv: 4 });
        m.ell(0.005, R * 0.32, 0.004, C.white, function (p) { return T([p[0] - R * 0.2, p[1] + R * 0.2, p[2] + 0.008]); }, { nu: 8, nv: 4 });
        m.ell(0.013, 0.013, 0.01, hex(0xff5fa8), function (p) { return T([p[0] + s * R * 1.05, p[1], p[2] + 0.006]); }, { nu: 10, nv: 6 });
      });
      temples(m, D, R * 1.05, G, 0.009); bridge(m, D, R * 0.95, G, 0.009, 0.0);
    } },

    // ======== 목 10 ========
    scarf_stripe: { slot: 'neck', name: '줄무늬 목도리', emoji: '🧣', rarity: 1, bone: 'neck', make: function (m, D) {
      var Rd = hex(0xe8464e), W = hex(0xfaf5ec), cols = []; for (var k = 0; k < 14; k++) cols.push(k % 2 ? W : Rd);
      var r = neckRing(m, D, 0.04, cols);
      scarfTail(m, D, r.Rx * 0.45, 0.13, 0.05, [Rd, W, Rd, W, Rd], { fringe: Rd });
    } },
    scarf_check: { slot: 'neck', name: '체크 목도리', emoji: '💙', rarity: 1, bone: 'neck', make: function (m, D) {
      var B = hex(0x3a6fd8), B2 = hex(0x234a9e), Y = hex(0xffd84f), tart = function (u, v, P) { var a = Math.floor(u * 24) % 3 === 0, b = Math.floor(P[1] * 70) % 3 === 0; return a && b ? B2 : a || b ? (Math.floor(u * 24) % 6 === 3 ? Y : B2) : B; };
      var zc = (D.nzf + D.nzb) / 2, Rz = (D.nzf - D.nzb) / 2 + 0.012, Rx = D.nr * 0.9 + 0.012, y = D.ny - 0.005;
      m.ring(Rx, Rz, 0.04, function (u, v, P) { return Math.floor(u * 24) % 3 === 0 ? B2 : Math.floor(v * 6) % 3 === 0 ? hex(0x5a8ff0) : B; }, X([0, y, zc]), { nu: 48, nv: 12 });
      scarfTail(m, D, Rx * 0.45, 0.13, 0.05, [B, B2, B, Y, B], { fringe: B2 });
    } },
    bandana: { slot: 'neck', name: '반다나', emoji: '🔹', rarity: 1, bone: 'neck', make: function (m, D) {
      var B = hex(0x4fa8ff), y = D.ny - 0.012, w = D.nr * 0.82, ap = D.ny - 0.12;
      neckRing(m, D, 0.012, [B], { dy: 0.012, gap: 0.006 });
      // 앞으로 늘어진 세모: 가슴 앞을 따라(fzAt) 조금 휘게
      var at = function (x, yy) { return D.fzAt(yy) + 0.018 - x * x * 2.2 + 0.004; };
      m.surf(function (u, v) { var x = (u - 0.5) * 2 * w * (1 - v), yy = y + (ap - y) * v; return [x, yy, Math.max(at(x, yy), D.nzf * (1 - v) + 0.01)]; }, 14, 8, B, function (P) { return [P[0], P[1], P[2] - 0.05]; });
      for (var k = 0; k < 5; k++) { var dx = [-0.45, 0.45, 0, -0.2, 0.22][k] * w, dy = [0.2, 0.2, 0.45, 0.68, 0.7][k] * 0.55, yy = y + (ap - y) * dy * 1.3; if (Math.abs(dx) > w * (1 - dy * 1.3) * 0.8) continue; m.ell(0.01, 0.01, 0.004, C.white, X([dx, yy, at(dx, yy) + 0.006]), { nu: 8, nv: 4 }); }
      m.ell(0.022, 0.02, 0.018, hex(0x2f8cff), X([0, y + 0.004, D.nzb - 0.014]), { nu: 10, nv: 6 });   // 뒤 매듭
    } },
    pompom_scarf: { slot: 'neck', name: '방울 목도리', emoji: '⛄', rarity: 1, bone: 'neck', make: function (m, D) {
      var G = hex(0x5bbf6a), G2 = hex(0x48a858), rib = function (u) { return Math.floor(u * 40) % 2 ? G : G2; };
      var zc = (D.nzf + D.nzb) / 2, Rz = (D.nzf - D.nzb) / 2 + 0.012, Rx = D.nr * 0.9 + 0.012, y = D.ny - 0.005;
      m.ring(Rx, Rz, 0.042, rib, X([0, y, zc]), { nu: 40, nv: 10 });
      var TB = scarfTail(m, D, -Rx * 0.42, 0.11, 0.05, [G, G2, G], { rz: 0.1 });
      for (var s = -1; s <= 1; s += 2) m.ell(0.02, 0.02, 0.02, C.white, function (p) { return TB([p[0] + s * 0.022, p[1] - 0.07, p[2] + 0.004]); }, { nu: 10, nv: 8 });
    } },
    fur_collar: { slot: 'neck', name: '하얀 털 목도리', emoji: '☁️', rarity: 2, bone: 'neck', make: function (m, D) {
      var zc = (D.nzf + D.nzb) / 2, Rz = (D.nzf - D.nzb) / 2 + 0.018, Rx = D.nr * 0.9 + 0.018, y = D.ny - 0.01;
      m.ring(Rx, Rz, 0.04, hex(0xf4ece0), X([0, y, zc]), { nu: 32, nv: 10 });
      for (var k = 0; k < 36; k++) {
        var a = k / 36 * TAU + (k % 2) * 0.09, j = hash3(k, 3, 9), front = Math.sin(a) > 0, zf = (front ? Math.max(Rz, D.fzAt(y) + 0.02 - zc) : Rz) + 0.012, up = k % 2 ? 0.016 : -0.012;
        m.ell(0.024 + j * 0.01, 0.022 + j * 0.006, 0.024, k % 3 ? hex(0xfffcf6) : hex(0xeee5d6), X([Math.cos(a) * (Rx + 0.012), y + up, zc + Math.sin(a) * zf]), { nu: 8, nv: 6 });
      }
    } },
    soccer_scarf: { slot: 'neck', name: '축구 응원 머플러', emoji: '⚽', rarity: 1, bone: 'neck', make: function (m, D) {
      var B = hex(0x2f6fe0), Y = hex(0xffd23a);
      var r = neckRing(m, D, 0.032, [B, Y, B, Y, B, Y, B, Y, B, Y]);
      for (var s = -1; s <= 1; s += 2) scarfTail(m, D, s * r.Rx * 0.55, 0.16, 0.042, [B, Y, B, Y, B], { fringe: C.white, rz: s * 0.05 });
    } },
    rainbow_scarf: { slot: 'neck', name: '무지개 목도리', emoji: '🌈', rarity: 2, bone: 'neck', make: function (m, D) {
      var RB = [0xff5a5a, 0xff9a3c, 0xffd84f, 0x6bd16b, 0x4fa8ff, 0x9a6bff].map(hex);
      var r = neckRing(m, D, 0.04, RB.concat(RB));
      scarfTail(m, D, r.Rx * 0.45, 0.15, 0.05, RB, { fringe: C.white });
    } },
    hero_scarf: { slot: 'neck', name: '히어로 스카프', emoji: '🦸', rarity: 2, bone: 'neck', make: function (m, D) {
      var Rd = hex(0xe8323f), Rd2 = hex(0xc22030);
      var r = neckRing(m, D, 0.032, [Rd]);
      var kz = r.zc - r.Rz - 0.01;
      m.ell(0.026, 0.022, 0.02, Rd2, X([0.02, r.y - 0.004, kz]), { nu: 10, nv: 6 });   // 뒤 매듭
      // 바람에 날리는 두 꼬리(뒤로 길게, 물결)
      for (var s = 0; s < 2; s++) (function (s) {
        var sx = s ? -1 : 1, L = D.r * (s ? 0.95 : 1.15);
        m.ribbon(function (t) { return [0.02 + sx * (0.03 + t * L * 0.38), r.y - 0.01 - t * L * 0.5 + Math.sin(t * 5 + s) * 0.012 * t, kz - 0.01 - t * L * 0.75]; },
          function (t) { return nrm3([sx * 0.5, 0.75, 0.25]); }, function (t) { return 0.05 * (1 - t * 0.45); }, s ? Rd2 : Rd, { nv: 20 });
      })(s);
    } },
    galaxy_scarf: { slot: 'neck', name: '은하수 스카프', emoji: '🌌', rarity: 2, bone: 'neck', make: function (m, D) {
      var N = hex(0x2c2f7a), N2 = hex(0x4a3fa8);
      var r = neckRing(m, D, 0.04, [N, N2, N, N2, N, N2]);
      var TB = scarfTail(m, D, r.Rx * 0.45, 0.13, 0.05, [N, N2, N]);
      for (var k = 0; k < 9; k++) {
        var a = Math.PI * (0.12 + 0.76 * k / 8), y = r.y + (k % 2 ? 0.02 : -0.016), zf = Math.max(r.Rz, D.fzAt(y) + 0.02 - r.zc) + 0.028;
        m.flat(starS(0.013, 0.42), k % 3 ? hex(0xfff3a0) : C.white, X([Math.cos(a) * (r.Rx + 0.026), y, r.zc + Math.sin(a) * zf], [0, Math.PI / 2 - a, 0]), { nu: 20 });
      }
      m.flat(starS(0.016, 0.42), hex(0xfff3a0), function (p) { return TB([p[0], p[1] - 0.02, p[2] + 0.024]); }, { nu: 20 });
    } },
    flame_boa: { slot: 'neck', name: '불꽃 깃털 목도리', emoji: '🔥', rarity: 3, bone: 'neck', make: function (m, D) {
      var zc = (D.nzf + D.nzb) / 2, Rz = (D.nzf - D.nzb) / 2 + 0.016, Rx = D.nr * 0.9 + 0.016, y = D.ny - 0.01, cols = [0xff4a2a, 0xff9a1f, 0xffd23a, 0xff6a2a].map(hex);
      m.ring(Rx, Rz, 0.026, hex(0xff7a1f), X([0, y, zc]), { nu: 32 });
      for (var k = 0; k < 26; k++) {
        var a = k / 26 * TAU, row = k % 2, zf = Math.sin(a) > 0 ? Math.max(Rz, D.fzAt(y) + 0.02 - zc) : Rz, c = [Math.cos(a) * (Rx + 0.01), y - row * 0.016, zc + Math.sin(a) * (zf + 0.01)];
        m.ell(0.014, 0.05, 0.008, cols[k % 4], X(c, [0.5 * Math.sin(a) - 0.2, Math.PI / 2 - a, -0.9 * Math.cos(a) + (row ? 0.4 : -0.4) * Math.sin(a)]), { nu: 8, nv: 6 });
      }
    } }
  };
  Object.keys(MORE).forEach(function (k) { ITEMS[k] = MORE[k]; });

  // ---- 옷 도우미 ----
  function frontZ(S, x, y) { return surfZ(S, x, y, 1); }
  function backZ(S, x, y) { return surfZ(S, x, y, -1); }
  // 앞 가운데 단추 n개(y0 → y1), 몸 앞 표면 + d
  function buttons(m, S, n, y0, y1, d, col, r) {
    for (var k = 0; k < n; k++) (function (y) { var z = frontZ(S, 0, y) + d * slopeK(S, 0, y); m.part([0, y, z - d], function () { m.ell(r || 0.009, r || 0.009, 0.005, col, X([0, y, z]), { nu: 10, nv: 6 }); }); })(y0 + (y1 - y0) * (n > 1 ? k / (n - 1) : 0.5));
  }
  // 가슴 무늬(별·하트·방패·배지): 몸 앞 겉면을 따라 휘는 얇은 천 조각(예전엔 몸 세모를 색으로 갈라서 가장자리가 들쭉날쭉했음)
  // sh(t) → [x, y] 둘레, lift 몸에서 띄움(윗옷 두께보다 조금 더)
  function decal(m, S, cx, cy, sh, col, lift, n) {
    var xs = 0, ys = 0; for (var q = 0; q < 24; q++) { var e = sh(q / 24); xs = Math.max(xs, Math.abs(e[0])); ys = Math.max(ys, Math.abs(e[1])); }
    var P = []; for (var i = -2; i <= 2; i++) for (var j = -2; j <= 2; j++) { var a = i / 2 * xs, b = j / 2 * ys; P.push([a, b, frontZ(S, cx + a, cy + b)]); }
    // 점 25개에 맞춘 부드러운 휜 면 z = c0 + c1x + c2y + c3x² + c4y² + c5xy
    var A = [], N = 6; for (i = 0; i < N; i++) { A.push([]); for (j = 0; j <= N; j++) A[i].push(i === j ? 1e-9 : 0); }
    var B = function (x, y) { return [1, x, y, x * x, y * y, x * y]; };
    P.forEach(function (p) { var g = B(p[0] / xs, p[1] / ys); for (var i = 0; i < N; i++) { for (var j = 0; j < N; j++) A[i][j] += g[i] * g[j]; A[i][N] += g[i] * p[2]; } });
    for (i = 0; i < N; i++) { var pv = A[i][i]; for (j = i; j <= N; j++) A[i][j] /= pv; for (var k = 0; k < N; k++) if (k !== i) { var h = A[k][i]; for (j = i; j <= N; j++) A[k][j] -= h * A[i][j]; } }
    var Z = function (x, y) { var g = B(x / xs, y / ys), z = 0; for (var i = 0; i < N; i++) z += g[i] * A[i][N]; return z; };
    var up = 0; P.forEach(function (p) { var o = Math.abs(p[0] / xs) + Math.abs(p[1] / ys); if (o <= 1.01) up = Math.max(up, p[2] - Z(p[0], p[1])); });   // 겉면이 더 나온 만큼 더 띄움
    lift = lift * slopeK(S, cx, cy) + Math.min(0.006, up);
    m.part([cx, cy, frontZ(S, cx, cy)], function () {
      m.surf(function (u, v) { var s = Math.min(1, v * 1.25), p = sh(u), x = p[0] * s, y = p[1] * s; return [cx + x, cy + y, Z(x, y) + lift - (v > 0.9 ? 0.008 : 0)]; }, n || 40, 5, col, function (p) { return [p[0], p[1], p[2] - 0.05]; });
    });
  }
  function shieldS(w, h, d) { var Q = [[0, h], [w, h], [w, -h * 0.1], [w * 0.62, -d * 0.62], [0, -d], [-w * 0.62, -d * 0.62], [-w, -h * 0.1], [-w, h]]; return function (t) { var q = ((t % 1) + 1) % 1 * 8, i = Math.floor(q) % 8, f = q - Math.floor(q), a = Q[i], b = Q[(i + 1) % 8]; return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f]; }; }
  // 망토 등쪽 깊이: 곧은 선보다 등이 더 나온 높이에서는 등 겉면 + 옷·후드 두께만큼 뒤로(윗옷이 망토를 뚫지 않게)
  function capeZ(D, zc, y, z) { var b = D.NK.R(-Math.PI / 2, y) - D.NK.zc + zc + 0.045, d = b - z; return z + (d <= -0.02 ? 0 : d >= 0.02 ? d : (d + 0.02) * (d + 0.02) / 0.08); }
  // 등에 늘어진 모자(후드): 목 뒤 아래, 등 표면 위(납작하게 — 두꺼우면 등에 멘 것·날개 가운데를 덮었음)
  function hood(m, S, D, col, inner) {
    var k = (D.nr || 0.19) / 0.19, y = S.neckY - 0.035, z = backZ(S, 0, y) - 0.012;
    m.part([0, y, z + 0.012], function () {
      m.ell(0.12 * k, 0.07 * k, 0.022 * k, col, X([0, y, z - 0.002 * k], [-0.35, 0, 0]), { nu: 18, nv: 10 });
      m.ell(0.085 * k, 0.034 * k, 0.012 * k, inner, X([0, y + 0.03 * k, z - 0.006 * k], [-0.35, 0, 0]), { nu: 14, nv: 6 });
    });
  }
  function isArm(I) { return I[MA] > 0.5; }
  // 팔 마디 t(0 어깨 · 1 팔꿈치 · 2 손목) 자리의 팔 뼈에 수직인 평면: 그보다 손 쪽이면 +(몸통은 −로 크게). 팔 색 경계·팔 줄무늬를 곧게(AT·MA로 가르면 톱니)
  function armPlane(S, t) {
    var sp = [0, 1].map(function (s) { var ch = S.arm[s], k = Math.min(2, Math.floor(t)), f = t - k, a = ch[k], b = ch[k + 1]; return { p: [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, a[2] + (b[2] - a[2]) * f], d: nrmz(sub(b, a)) }; });
    return function (I) { var q = sp[I[CX] >= 0 ? 0 : 1]; return (I[CX] - q.p[0]) * q.d[0] + (I[CY] - q.p[1]) * q.d[1] + (I[CZ] - q.p[2]) * q.d[2] - (1 - sstep(0.04, 0.18, I[MS])) * 0.3; };
  }
  // 호랑이 무늬: 비스듬한 곧은 줄(배 쪽 가운데는 비움). 곧은 평면으로 잘라 줄 가장자리가 또렷함
  function tigerCuts() {
    var P = 0.084, W = 0.03, sl = function (I) { return I[CY] + Math.abs(I[CX]) * 0.35; }, side = function (I) { return Math.abs(I[CX]) - 0.055; }, back = function (I) { return -I[CNZ] - 0.05; };
    var OR = hex(0xffa038), OR2 = hex(0xe07f20), ST = hex(0x553628), CM = hex(0xfff2d9);
    return { OR: OR, OR2: OR2, ST: ST, CM: CM, cuts: [function (I) { return I[CX]; }, { s: sl, w: P, o: 0 }, { s: sl, w: P, o: W }, side, back],
      paint: function (I) { var v = sl(I) / P; v -= Math.floor(v); return v * P < W && (side(I) >= 0 || back(I) >= 0) ? ST : OR; } };
  }
  var MORE2 = {
    // ======== 윗옷 10 ========
    tee_stripe: { slot: 'top', name: '줄무늬 티셔츠', emoji: '👕', rarity: 1, bone: 'chest', make: function (m, D, S) {
      var NAVY = hex(0x2c4a8c), WH = hex(0xf6f4ee), st = stripeY(0.03);
      m.shell({ cover: coverTop(S, { sleeve: 0.62 }), off: 0.009, cuts: [st], paint: function (I) { return st.band(I) & 1 ? NAVY : WH; }, rim: NAVY });
    } },
    hoodie_red: { slot: 'top', name: '빨간 후드티', emoji: '🧥', rarity: 1, bone: 'chest', make: function (m, D, S) {
      var Rd = hex(0xe0434b), Rd2 = hex(0xb92f38), hem = S.hipY + 0.006;
      var band = function (I) { return hem + 0.016 - I[CY]; }, px = function (I) { return 0.075 - Math.abs(I[CX]); }, py0 = function (I) { return I[CY] - (hem + 0.022); }, py1 = function (I) { return hem + 0.085 - I[CY]; }, pz = function (I) { return I[CNZ] - 0.3; };
      m.shell({ cover: coverTop(S, { sleeve: 1.84, hem: 0.006 }), off: 0.011, cuts: [band, px, py0, py1, pz],
        paint: function (I) { return band(I) >= 0 || (px(I) >= 0 && py0(I) >= 0 && py1(I) >= 0 && pz(I) >= 0 && !isArm(I)) ? Rd2 : Rd; }, rim: Rd2 });
      hood(m, S, D, Rd, Rd2);
      for (var s = -1; s <= 1; s += 2) (function (s) {   // 끈 두 개
        var y0 = S.neckY - 0.03, z0 = frontZ(S, s * 0.03, y0) + 0.0125 * slopeK(S, s * 0.03, y0), y1 = y0 - 0.065, z1 = frontZ(S, s * 0.032, y1) + 0.0135 * slopeK(S, s * 0.032, y1);
        m.part([s * 0.03, y0, z0 - 0.014], function () { m.seg([s * 0.03, y0, z0], [s * 0.032, y1, z1], 0.0036, C.white, { nu: 6 }); m.ell(0.007, 0.007, 0.0055, C.white, X([s * 0.032, y1, z1]), { nu: 8, nv: 5 }); });
      })(s);
    } },
    // 비밀 텃밭 호랑이 옷(2026-12-24 선생님: "텃밭에서 나온 옷도 광장에서"). only: 'farm' → 선물 상자에는 안 나오고, 텃밭에서 호랑이 옷을 얻으면 옷장에 윗옷·바지가 같이 들어온다(텃밭/src/plaza.js). 텃밭 안 모습도 이 두 벌
    tiger_top: { slot: 'top', name: '호랑이 윗옷', emoji: '🐯', rarity: 3, only: 'farm', bone: 'chest', make: function (m, D, S) {
      var T = tigerCuts(), Cm = T.CM, yb = (S.neckY + S.hipY) / 2 - 0.02, hb = (S.neckY - S.hipY) * 0.42, hem = S.hipY + 0.006;
      var bel = function (I) { var u = I[CX] / 0.095, v = (I[CY] - yb) / hb; return 1 - Math.sqrt(u * u + v * v); }, fz = function (I) { return I[CNZ] - 0.25; };
      m.shell({ cover: coverTop(S, { sleeve: 1.84, hem: 0.006 }), off: 0.011, cuts: T.cuts.concat([bel, fz]),
        paint: function (I) { return bel(I) >= 0 && fz(I) >= 0 && !isArm(I) ? Cm : T.paint(I); }, rim: T.OR2 });
      hood(m, S, D, T.OR, T.ST);
      for (var s = -1; s <= 1; s += 2) (function (s) {   // 끈 두 개(크림색 방울)
        var y0 = S.neckY - 0.03, z0 = frontZ(S, s * 0.03, y0) + 0.0125 * slopeK(S, s * 0.03, y0), y1 = y0 - 0.06, z1 = frontZ(S, s * 0.032, y1) + 0.0135 * slopeK(S, s * 0.032, y1);
        m.part([s * 0.03, y0, z0 - 0.014], function () { m.seg([s * 0.03, y0, z0], [s * 0.032, y1, z1], 0.0036, T.ST, { nu: 6 }); m.ell(0.0085, 0.0085, 0.007, C.white, X([s * 0.032, y1, z1]), { nu: 8, nv: 5 }); });
      })(s);
    } },
    raincoat: { slot: 'top', name: '노란 우비', emoji: '☔', rarity: 1, bone: 'chest', make: function (m, D, S) {
      var Y = hex(0xffd23a), Y2 = hex(0xe8b51a), G = hex(0xdfe4ec), hem = S.hipY - 0.004, by = hem + 0.06;
      var b0 = function (I) { return I[CY] - by; }, b1 = function (I) { return by + 0.014 - I[CY]; };
      m.shell({ cover: coverTop(S, { sleeve: 1.86, hem: -0.004 }), off: 0.013, cuts: [b0, b1], paint: function (I) { return b0(I) >= 0 && b1(I) >= 0 ? G : Y; }, rim: Y2 });
      hood(m, S, D, Y, Y2);
      buttons(m, S, 3, S.neckY - 0.05, hem + 0.03, 0.017, C.white, 0.01);
    } },
    soccer_jersey: { slot: 'top', name: '축구 유니폼', emoji: '⚽', rarity: 1, bone: 'chest', make: function (m, D, S) {
      var B = hex(0x2f6fe0), W = hex(0xf8f8f4), yc = (S.chestY + S.waistY) / 2 + 0.01;
      // 등 번호 10(뒤에서 볼 때 왼쪽이 1)
      var back = function (I) { return -I[CNZ] - 0.35; };
      var one = [function (I) { return I[CX] - 0.035; }, function (I) { return 0.056 - I[CX]; }, function (I) { return I[CY] - (yc - 0.045); }, function (I) { return yc + 0.045 - I[CY]; }];
      var ell = function (I) { var u = (I[CX] + 0.032) / 0.034, v = (I[CY] - yc) / 0.046; return Math.sqrt(u * u + v * v); }, o0 = function (I) { return 1 - ell(I); }, o1 = function (I) { return ell(I) - 0.58; };
      m.shell({ cover: coverTop(S, { sleeve: 0.6 }), off: 0.009, cuts: [back].concat(one, [o0, o1]), rim: W,
        paint: function (I) {
          if (isArm(I)) return B;
          if (back(I) >= 0 && ((one.every(function (f) { return f(I) >= 0; })) || (o0(I) >= 0 && o1(I) >= 0))) return W;
          return B;
        } });
      decal(m, S, 0.07, S.chestY + 0.02, function (t) { return [Math.cos(t * TAU) * 0.018, Math.sin(t * TAU) * 0.018]; }, hex(0xffd23a), 0.013, 20);
    } },
    heart_sweater: { slot: 'top', name: '하트 스웨터', emoji: '💖', rarity: 1, bone: 'chest', make: function (m, D, S) {
      var Mt = hex(0x8fd6c0), Mt2 = hex(0x6fbea8), Rd = hex(0xff4f6e), yc = S.chestY - 0.005, hem = S.hipY + 0.012, s0 = 0.045;
      var band = function (I) { return hem + 0.016 - I[CY]; };
      m.shell({ cover: coverTop(S, { sleeve: 1.8 }), off: 0.011, cuts: [band], rim: Mt2, paint: function (I) { return band(I) >= 0 ? Mt2 : Mt; } });
      decal(m, S, 0, yc + 0.004, heartS(s0 / 15), Rd, 0.015, 48);
    } },
    hawaiian_shirt: { slot: 'top', name: '하와이안 셔츠', emoji: '🌺', rarity: 2, bone: 'chest', make: function (m, D, S) {
      var T = hex(0x1fb5c8), P = hex(0xff7aa8), Wf = hex(0xfff3f6), Y = hex(0xffe066), L = hex(0x3f9a5a);
      var f1 = dotsF(0.07, 0.019, 1), f2 = dotsF(0.07, 0.007, 1), lf = dotsF(0.055, 0.011, 5);
      m.shell({ cover: coverTop(S, { sleeve: 0.6, v: 0.07 }), off: 0.009, cuts: [f1, f2, lf], rim: hex(0x168a99),
        paint: function (I) { if (f2(I) >= 0) return Y; if (f1(I) >= 0) return hash3(Math.floor(I[CX] * 14), Math.floor(I[CY] * 14), 2) > 0.5 ? P : Wf; if (lf(I) >= 0) return L; return T; } });
      // 깃: 목 앞 양쪽으로 접힌 깃
      for (var s = -1; s <= 1; s += 2) (function (s) {
        var y = S.neckY - 0.045, x = s * 0.04, z = frontZ(S, x, y) + 0.012 * slopeK(S, x, y);
        m.part([x, y, z - 0.012], function () { m.flat(function (t) { var a = t * TAU; return [Math.cos(a) * 0.026, Math.sin(a) * 0.04 * (Math.sin(a) > 0 ? 1 : 0.7)]; }, T, X([x, y, z], [0.35, s * 0.5, s * 0.55]), { nu: 18 }); });
      })(s);
      buttons(m, S, 2, S.neckY - 0.12, S.hipY + 0.06, 0.013, Wf, 0.007);
    } },
    space_suit: { slot: 'top', name: '우주복', emoji: '🚀', rarity: 2, bone: 'chest', make: function (m, D, S) {
      var W = hex(0xf2f4f8), G = hex(0x9aa6b8), B = hex(0x3a5bd8), O = hex(0xff8a2a), yc = S.chestY - 0.01;
      var px = function (I) { return 0.058 - Math.abs(I[CX]); }, py0 = function (I) { return I[CY] - (yc - 0.035); }, py1 = function (I) { return yc + 0.035 - I[CY]; }, front = function (I) { return I[CNZ] - 0.35; };
      var belt0 = function (I) { return I[CY] - (S.hipY + 0.03); }, belt1 = function (I) { return S.hipY + 0.048 - I[CY]; }, elb0 = armPlane(S, 0.9), e1p = armPlane(S, 1.08), elb1 = function (I) { return -e1p(I); };
      m.shell({ cover: coverTop(S, { sleeve: 1.86 }), off: 0.012, cuts: [px, py0, py1, front, belt0, belt1, elb0, elb1], rim: G,
        paint: function (I) {
          if (elb0(I) >= 0 && elb1(I) >= 0) return O;
          if (isArm(I)) return W;
          if (front(I) >= 0 && px(I) >= 0 && py0(I) >= 0 && py1(I) >= 0) return B;
          if (belt0(I) >= 0 && belt1(I) >= 0) return G;
          return W;
        } });
      var z = frontZ(S, 0, yc) + 0.015 * slopeK(S, 0, yc), cols = [hex(0xff4f5e), hex(0xffd84f), hex(0x5fe08a)];
      for (var k = 0; k < 3; k++) (function (k) { var x = (k - 1) * 0.026; m.part([x, yc, z - 0.015], function () { m.ell(0.009, 0.009, 0.006, cols[k], X([x, yc + 0.006, frontZ(S, x, yc) + 0.016]), { nu: 10, nv: 6 }); }); })(k);
    } },
    tuxedo: { slot: 'top', name: '턱시도', emoji: '🤵', rarity: 2, bone: 'chest', make: function (m, D, S) {
      var K = hex(0x24252e), Kl = hex(0x40424e), W = hex(0xfafaf6), hem = S.hipY + 0.006, vy = hem + 0.035;
      var vw = function (I) { return (I[CY] - vy) * 0.5 - Math.abs(I[CX]); }, lap = function (I) { return (I[CY] - vy) * 0.5 + 0.018 - Math.abs(I[CX]); }, front = function (I) { return I[CNZ] - 0.2; };
      m.shell({ cover: coverTop(S, { sleeve: 1.84, hem: 0.006 }), off: 0.011, cuts: [vw, lap, front], rim: function (I) { return isArm(I) ? W : K; },
        paint: function (I) { if (isArm(I) || front(I) < 0) return K; return vw(I) >= 0 ? W : lap(I) >= 0 ? Kl : K; } });
      for (var k = 0; k < 2; k++) (function (y) { var x = 0.02, z = frontZ(S, x, y) + 0.013; m.part([x, y, z - 0.013], function () { m.ell(0.008, 0.008, 0.005, K, X([x, y, z]), { nu: 10, nv: 6 }); }); })(vy - 0.005 - k * 0.024);
      for (k = 0; k < 2; k++) (function (y) { var z = frontZ(S, 0, y) + 0.013; m.part([0, y, z - 0.013], function () { m.ell(0.005, 0.005, 0.004, K, X([0, y, z]), { nu: 8, nv: 5 }); }); })(vy + 0.03 + k * 0.03);
    } },
    varsity_jacket: { slot: 'top', name: '야구 점퍼', emoji: '⚾', rarity: 2, bone: 'chest', make: function (m, D, S) {
      var N = hex(0x24356b), Cr = hex(0xf3ead6), Y = hex(0xffc934), hem = S.hipY + 0.008, sx = 0.062, sy = S.chestY + 0.005;
      var arm = armPlane(S, 0.45), b0 = function (I) { return hem + 0.02 - I[CY]; }, b1 = function (I) { return I[CY] - (hem + 0.008); }, b2 = function (I) { return hem + 0.013 - I[CY]; };
      m.shell({ cover: coverTop(S, { sleeve: 1.84, hem: 0.008 }), off: 0.012, cuts: [arm, b0, b1, b2], rim: N,
        paint: function (I) {
          if (arm(I) >= 0) return Cr;
          if (b0(I) >= 0) return b1(I) >= 0 && b2(I) >= 0 ? Cr : N;
          return N;
        } });
      decal(m, S, sx, sy, starS(0.031, 0.5), Y, 0.016, 40);
      buttons(m, S, 3, S.neckY - 0.06, hem + 0.035, 0.015, Cr, 0.007);
    } },
    knight_armor: { slot: 'top', name: '기사 갑옷', emoji: '🛡️', rarity: 3, bone: 'chest', make: function (m, D, S) {
      var Sv = hex(0xc9d2de), Sv2 = hex(0xe8eef6), Gm = hex(0x8f98a6), G = C.gold, B = hex(0x2f55c8), hem = S.hipY + 0.006, yc = S.chestY - 0.005;
      var band = function (I) { return hem + 0.016 - I[CY]; };
      var armB = armPlane(S, 0.5);
      m.shell({ cover: coverTop(S, { sleeve: 1.8, hem: 0.006 }), off: 0.012, cuts: [band, armB], rim: G,
        paint: function (I) {
          if (armB(I) >= 0) return Gm;
          if (band(I) >= 0) return G;
          return Sv;   // (위를 보는 면을 밝게 가르던 것은 세모마다 얼룩져 보여 뺌 — 빛은 게임이 칠함)
        } });
      decal(m, S, 0, yc, shieldS(0.042, 0.042, 0.056), G, 0.016, 48); decal(m, S, 0, yc, shieldS(0.033, 0.033, 0.045), B, 0.0185, 48);
      decal(m, S, 0, yc - 0.002, function (t) { var Q = [[8, 26], [8, 14], [22, 14], [22, 0], [8, 0], [8, -30], [-8, -30], [-8, 0], [-22, 0], [-22, 14], [-8, 14], [-8, 26]], q = ((t % 1) + 1) % 1 * 12, i = Math.floor(q) % 12, w = q - Math.floor(q), a = Q[i], b = Q[(i + 1) % 12]; return [(a[0] + (b[0] - a[0]) * w) / 1000, (a[1] + (b[1] - a[1]) * w) / 1000]; }, G, 0.021, 48);
      for (var s = 0; s < 2; s++) (function (s) {   // 어깨 보호대(위팔 뼈)
        var sh = S.arm[s][0], el = S.arm[s][1], sx = s ? -1 : 1, c = [sh[0] + (el[0] - sh[0]) * 0.3 + sx * 0.008, sh[1] + 0.03, sh[2]];
        m.part('upperarm_' + (s ? 'R' : 'L'), function () {
          m.ell(0.074, 0.05, 0.07, Sv2, X(c, [0, 0, -sx * 0.5]), { v1: Math.PI * 0.55, nu: 18, nv: 8 });
          m.ring(0.073, 0.069, 0.007, G, X(c, [0, 0, -sx * 0.5]), { nu: 24 });
          m.ell(0.008, 0.008, 0.008, G, X([c[0] + sx * 0.03, c[1] + 0.035, c[2] + 0.025]), { nu: 8, nv: 5 });
        });
      })(s);
    } },

    // ======== 바지 10 ========
    jeans: { slot: 'pants', name: '청바지', emoji: '👖', rarity: 1, bone: 'pelvis', make: function (m, D, S) {
      var DEN = hex(0x3f6fb5), BELT = hex(0x6b4426), ST = hex(0xe8a23a), wy = S.waistY;
      var belt = function (I) { return I[CY] - (wy - 0.014); }, seam = function (I) { return 0.0035 - Math.abs(I[CX]); }, fly = function (I) { return I[CY] - (S.hipY + 0.03); }, bk = function (I) { return 0.016 - Math.abs(I[CX]); };
      m.shell({ cover: coverPants(S, { leg: 1.88 }), off: 0.007, cuts: [belt, seam, fly, bk], rim: hex(0x6d95d0),
        paint: function (I) { if (belt(I) >= 0) return bk(I) >= 0 && I[CNZ] > 0.3 ? C.gold : BELT; if (seam(I) >= 0 && fly(I) >= 0 && I[CNZ] > 0.3) return ST; return DEN; } });
    } },
    shorts_khaki: { slot: 'pants', name: '반바지', emoji: '🏖️', rarity: 1, bone: 'pelvis', make: function (m, D, S) {
      var K = hex(0xc9a86b), K2 = hex(0xa88a52), wb = function (I) { return I[CY] - (S.waistY - 0.012); };
      m.shell({ cover: coverPants(S, { leg: 0.85 }), off: 0.007, cuts: [wb], paint: function (I) { return wb(I) >= 0 ? K2 : K; }, rim: K2 });
    } },
    track_pants: { slot: 'pants', name: '운동복 바지', emoji: '🏃', rarity: 1, bone: 'pelvis', make: function (m, D, S) {
      var N = hex(0x2a3b6e), W = hex(0xf6f6f2);
      var side = function (I) { return (I[CX] >= 0 ? 1 : -1) * I[CNX]; }, s0 = function (I) { return side(I) - 0.8; }, s1 = function (I) { return 0.88 - side(I); }, s2 = function (I) { return side(I) - 0.94; };
      var wb = function (I) { return I[CY] - (S.waistY - 0.012); };
      m.shell({ cover: coverPants(S, { leg: 1.9 }), off: 0.007, cuts: [s0, s1, s2, wb], rim: W,
        paint: function (I) { if (wb(I) >= 0) return hex(0x1f2c55); return (s0(I) >= 0 && s1(I) >= 0) || s2(I) >= 0 ? W : N; } });
      var wy = S.waistY - 0.012, z = frontZ(S, 0, wy);
      m.part([0, wy, z], function () { for (var s = -1; s <= 1; s += 2) m.seg([s * 0.008, wy, z + 0.009], [s * 0.014, wy - 0.03, frontZ(S, s * 0.014, wy - 0.03) + 0.01], 0.003, W, { nu: 5 }); });
    } },
    overalls: { slot: 'pants', name: '멜빵바지', emoji: '👷', rarity: 1, bone: 'pelvis', make: function (m, D, S) {
      var DEN = hex(0x4f86d8), DEN2 = hex(0x3a6bb8), Y = hex(0xffc934), wy = S.waistY, bt = S.chestY + 0.012, bw = 0.072, sx = 0.07;
      m.shell({ cover: coverPants(S, { leg: 1.6 }), off: 0.007, paint: function () { return DEN; }, rim: hex(0x8fb4ea) });
      // 가슴판·멜빵: 윗옷 위에 오게 더 띄우고(0.016), 2D 그림에서도 윗옷 다음에 그린다(layer2)
      var pk = function (I) { return Math.min(0.03 - Math.abs(I[CX]), I[CY] - (bt - 0.045), bt - 0.012 - I[CY]); };
      m.shell({ cover: function (I) {
        var y = I[CY], ax = Math.abs(I[CX]), front = I[CNZ] - 0.15, hd = Math.hypot(I[CX] - S.H.c[0], I[CY] - S.H.c[1], I[CZ] - S.H.c[2]) - S.H.r;
        var bib = Math.min(bt - y, bw - ax, front * 0.2, y - (wy - 0.03));
        var strap = Math.min(0.014 - Math.abs(ax - sx), y - (I[CZ] > 0 ? bt - 0.01 : wy - 0.02), hd);
        return Math.min(Math.max(bib, strap), (0.5 - I[MA]) * 0.15, (0.6 - I[MH]) * 0.15, I[TL]);   // 멜빵이 꼬리 위로 가지 않게
      }, off: 0.016, cuts: [pk], paint: function (I) { return pk(I) >= 0 && I[CNZ] > 0.2 ? DEN2 : DEN; }, rim: DEN2, layer2: function () { return true; } });
      m.layer2 = true;
      for (var s = -1; s <= 1; s += 2) (function (s) { var y = bt - 0.008, x = s * sx, z = frontZ(S, x, y) + 0.022; m.part([x, y, z - 0.022], function () { m.ell(0.011, 0.011, 0.006, Y, X([x, y, z]), { nu: 10, nv: 6 }); }); })(s);
      m.layer2 = false;
    } },
    pajama_pants: { slot: 'pants', name: '땡땡이 잠옷 바지', emoji: '🌙', rarity: 1, bone: 'pelvis', make: function (m, D, S) {
      var B = hex(0x9fc8ff), W = hex(0xffffff), dt = dotsF(0.042, 0.01, 3), wb = function (I) { return I[CY] - (S.waistY - 0.014); };
      m.shell({ cover: coverPants(S, { leg: 1.92 }), off: 0.008, cuts: [dt, wb], paint: function (I) { return wb(I) >= 0 ? hex(0xc4ddff) : dt(I) >= 0 ? W : B; }, rim: hex(0xc4ddff) });
    } },
    tiger_pants: { slot: 'pants', name: '호랑이 바지', emoji: '🐯', rarity: 3, only: 'farm', bone: 'pelvis', make: function (m, D, S) {
      var T = tigerCuts(), wb = function (I) { return I[CY] - (S.waistY - 0.014); };
      m.shell({ cover: coverPants(S, { leg: 1.92 }), off: 0.008, cuts: T.cuts.concat([wb]), paint: function (I) { return wb(I) >= 0 ? T.OR2 : T.paint(I); }, rim: T.OR2 });
    } },
    camo_pants: { slot: 'pants', name: '얼룩무늬 바지', emoji: '🌿', rarity: 2, bone: 'pelvis', make: function (m, D, S) {
      var cols = [0x4a5a30, 0x6f7f45, 0x8a6b45, 0xb8a878].map(hex), n = blob3(38, 2);
      m.shell({ cover: coverPants(S, { leg: 1.88 }), off: 0.008, cuts: [function (I) { return n(I) + 0.9; }, function (I) { return n(I); }, function (I) { return n(I) - 0.9; }], rim: cols[0],
        paint: function (I) { var v = n(I); return cols[v < -0.9 ? 0 : v < 0 ? 1 : v < 0.9 ? 3 : 2]; } });
      for (var s = 0; s < 2; s++) (function (s) {   // 허벅지 옆 주머니
        var L = S.leg[s], sx = s ? -1 : 1, y = (L[0][1] + L[1][1]) / 2 + 0.004, x = sideX(S, s, y) + sx * 0.012;
        m.part('thigh_' + (s ? 'R' : 'L'), function () { m.box(0.008, 0.022, 0.024, 0.4, cols[1], X([x, y, L[2][2] + 0.004])); m.box(0.009, 0.006, 0.025, 0.4, cols[0], X([x + sx * 0.001, y + 0.018, L[2][2] + 0.004])); });
      })(s);
    } },
    rainbow_pants: { slot: 'pants', name: '무지개 바지', emoji: '🌈', rarity: 2, bone: 'pelvis', make: function (m, D, S) {
      var RB = [0x9a6bff, 0x4fa8ff, 0x6bd16b, 0xffd84f, 0xff9a3c, 0xff5a5a].map(hex), y0 = S.leg[0][2][1] - 0.005, w = (S.waistY - y0) / 6, st = stripeY(w, y0);
      m.shell({ cover: coverPants(S, { leg: 1.9 }), off: 0.007, cuts: [st], paint: function (I) { return RB[Math.max(0, Math.min(5, st.band(I)))]; }, rim: C.white });
    } },
    tartan_pants: { slot: 'pants', name: '빨간 체크 바지', emoji: '❤️', rarity: 2, bone: 'pelvis', make: function (m, D, S) {
      var Rd = hex(0xd8343f), Rd2 = hex(0x9e1f2b), K = hex(0x3a1018), Y = hex(0xffd23a), w = 0.022;
      var cx = { s: function (I) { return I[CX]; }, w: w }, cy = { s: function (I) { return I[CY]; }, w: w };
      m.shell({ cover: coverPants(S, { leg: 1.88 }), off: 0.007, cuts: [cx, cy], rim: K,
        paint: function (I) { var bx = ((Math.floor(I[CX] / w) % 4) + 4) % 4, by = ((Math.floor(I[CY] / w) % 4) + 4) % 4, a = bx === 0, b = by === 0; return a && b ? K : a || b ? Rd2 : Rd; } });
    } },
    soccer_shorts: { slot: 'pants', name: '축구 반바지', emoji: '🥅', rarity: 2, bone: 'pelvis', make: function (m, D, S) {
      var W = hex(0xf8f8f4), B = hex(0x2f6fe0), side = function (I) { return (I[CX] >= 0 ? 1 : -1) * I[CNX] - 0.86; }, wb = function (I) { return I[CY] - (S.waistY - 0.014); };
      m.shell({ cover: coverPants(S, { leg: 0.8 }), off: 0.007, cuts: [side, wb], paint: function (I) { return wb(I) >= 0 || side(I) >= 0 ? B : W; }, rim: B });
    } },
    galaxy_pants: { slot: 'pants', name: '은하수 바지', emoji: '🌌', rarity: 3, bone: 'pelvis', make: function (m, D, S) {
      var N1 = hex(0x22205e), N2 = hex(0x3e2d8f), P = hex(0x8a5ad8), Pk = hex(0xd875cf), Y = hex(0xfff2a0), n = blob3(30, 5), st = dotsF(0.03, 0.0055, 9);
      m.shell({ cover: coverPants(S, { leg: 1.9 }), off: 0.008, cuts: [function (I) { return n(I) - 0.6; }, function (I) { return n(I) - 1.5; }, function (I) { return n(I) + 0.8; }, st], rim: P,
        paint: function (I) { if (st(I) >= 0) return Y; var v = n(I); return v > 1.5 ? Pk : v > 0.6 ? P : v > -0.8 ? N2 : N1; } });
    } },

    // ======== 신발 10 ========
    sneakers_red: { slot: 'shoes', name: '빨간 운동화', emoji: '👟', rarity: 1, bone: 'foot_L', make: function (m, D, S) {
      var R = hex(0xe5404a), W = hex(0xf7f5f0), sole = function (I) { return 0.016 - I[CY]; }, toeA = function (I) { return I[CZ] - (S.foot[I[CX] >= 0 ? 0 : 1].z1 - 0.032); }, toeB = function (I) { return 0.04 - I[CY]; }, toe = function (I) { return Math.min(toeA(I), toeB(I)); };
      m.shell({ cover: coverShoes(S, { top: 0.03 }), off: shoeOff(0.011), cuts: [sole, toeA, toeB], paint: function (I) { return sole(I) >= 0 || toe(I) >= 0 ? W : R; }, rim: W });
      laces(m, S, W, 3);
    } },
    rain_boots: { slot: 'shoes', name: '노란 장화', emoji: '👢', rarity: 1, bone: 'foot_L', make: function (m, D, S) {
      var Y = hex(0xffd23a), K = hex(0x4a4a52), sole = function (I) { return 0.013 - I[CY]; }, top = (S.foot[0].a[1] + S.foot[1].a[1]) / 2 + 0.075, hl = function (I) { return I[CY] - (top - 0.012); };
      m.shell({ cover: coverShoes(S, { top: 0.075 }), off: shoeOff(0.012), cuts: [sole, hl], paint: function (I) { return sole(I) >= 0 ? K : hl(I) >= 0 ? hex(0xffe27a) : Y; }, rim: hex(0xe8b51a) });
    } },
    indoor_shoes: { slot: 'shoes', name: '실내화', emoji: '🥿', rarity: 1, bone: 'foot_L', make: function (m, D, S) {
      var W = hex(0xf7f7f2), B = hex(0x3f7fe0), sole = function (I) { return 0.014 - I[CY]; }, toeA = function (I) { return I[CZ] - (S.foot[I[CX] >= 0 ? 0 : 1].z1 - 0.034); }, toeB = function (I) { return 0.038 - I[CY]; }, toe = function (I) { return Math.min(toeA(I), toeB(I)); };
      m.shell({ cover: coverShoes(S, { top: 0.022 }), off: shoeOff(0.01), cuts: [sole, toeA, toeB], paint: function (I) { return sole(I) >= 0 || toe(I) >= 0 ? B : W; }, rim: B });
    } },
    hiking_boots: { slot: 'shoes', name: '등산화', emoji: '🥾', rarity: 1, bone: 'foot_L', make: function (m, D, S) {
      var Br = hex(0x8a5a32), K = hex(0x3a2a20), T = hex(0xc89a6a), sole = function (I) { return 0.016 - I[CY]; }, toeA = function (I) { return I[CZ] - (S.foot[I[CX] >= 0 ? 0 : 1].z1 - 0.026); }, toeB = function (I) { return 0.034 - I[CY]; }, toe = function (I) { return Math.min(toeA(I), toeB(I)); };
      m.shell({ cover: coverShoes(S, { top: 0.052 }), off: shoeOff(0.012), cuts: [sole, toeA, toeB], paint: function (I) { return sole(I) >= 0 ? K : toe(I) >= 0 ? hex(0x6e4424) : Br; }, rim: T });
      laces(m, S, hex(0xe8464e), 4, 0.052);
    } },
    slippers: { slot: 'shoes', name: '슬리퍼', emoji: '🌊', rarity: 1, bone: 'foot_L', make: function (m, D, S) {
      var B = hex(0x4fa3ff), G = hex(0xe8ecf2);
      m.shell({ cover: function (I) {
        var F = S.foot[I[CX] >= 0 ? 0 : 1], ok = Math.min((I[ML] + I[MF] - 0.55) * 0.15, (0.5 - I[MA]) * 0.2, I[TL]);
        var sole = 0.012 - I[CY], strap = Math.min(I[CZ] - (F.cz - 0.012), F.cz + 0.04 - I[CZ], F.a[1] + 0.01 - I[CY]);
        return Math.min(ok, Math.max(sole, strap));
      }, off: shoeOff(0.011), paint: function (I) { return I[CY] < 0.012 ? G : B; }, rim: hex(0x2f7fe0) });
    } },
    soccer_cleats: { slot: 'shoes', name: '축구화', emoji: '⚽', rarity: 2, bone: 'foot_L', make: function (m, D, S) {
      var Gn = hex(0x7be03a), K = hex(0x23262e), W = hex(0xf8f8f4), B = hex(0x2f6fe0), sole = function (I) { return 0.015 - I[CY]; };
      // 옆에 검은 줄 두 개(신발 가운데 기준 비스듬히) — 발 전체를 줄마다 자르면 꼭짓점이 너무 많아져서 줄 두 개만 곧게 자른다
      var sd = function (I) { return (I[CX] >= 0 ? 1 : -1) * I[CNX] - 0.55; }, sv = function (I) { var F = S.foot[I[CX] >= 0 ? 0 : 1]; return I[CZ] - F.cz + (I[CY] - 0.03) * 0.8; };
      var stc = [function (I) { return sv(I) + 0.013; }, function (I) { return sv(I) + 0.005; }, function (I) { return sv(I) - 0.005; }, function (I) { return sv(I) - 0.013; }];
      m.shell({ cover: coverShoes(S, { top: 0.024 }), off: shoeOff(0.011), cuts: [sole, sd].concat(stc), rim: K,
        paint: function (I) { if (sole(I) >= 0) return K; var v = sv(I); if (sd(I) >= 0 && ((v > -0.013 && v < -0.005) || (v > 0.005 && v < 0.013))) return K; return Gn; } });
      // 긴 양말(무릎 아래까지): 흰색, 위에 파란 줄 두 개
      var y0 = (S.foot[0].a[1] + S.foot[1].a[1]) / 2 + 0.02, k0 = (S.leg[0][1][1] + S.leg[1][1][1]) / 2, sk = { s: function (I) { return I[CY]; }, w: 0.009, o: k0 - 0.03 };
      m.shell({ cover: function (I) { return Math.min((I[LT] - 1.02) * S.legSeg, I[CY] - y0 + 0.004, (I[ML] + I[MF] - 0.55) * 0.15, (0.5 - I[MA]) * 0.2, I[TL]); }, off: 0.0095, cuts: [sk],
        paint: function (I) { var b = Math.floor((I[CY] - sk.o) / sk.w); return b === 1 || b === 2 ? B : W; }, rim: W });
    } },
    glitter_shoes: { slot: 'shoes', name: '반짝이 구두', emoji: '👠', rarity: 2, bone: 'foot_L', make: function (m, D, S) {
      var P = hex(0xff7ab8), P2 = hex(0xe8559a), W = hex(0xfff6fb), sole = function (I) { return 0.012 - I[CY]; }, gl = dotsF(0.02, 0.0042, 4);
      var strap = function (I) { var F = S.foot[I[CX] >= 0 ? 0 : 1]; return 0.009 - Math.abs(I[CZ] - F.cz - 0.004); };
      m.shell({ cover: function (I) { var base = coverShoes(S, { top: -0.003 })(I), F = S.foot[I[CX] >= 0 ? 0 : 1]; return Math.max(base, Math.min(strap(I), F.a[1] + 0.022 - I[CY], (I[ML] + I[MF] - 0.55) * 0.15, (0.5 - I[MA]) * 0.2)); },
        off: shoeOff(0.011), cuts: [sole, gl], paint: function (I) { return sole(I) >= 0 ? P2 : gl(I) >= 0 ? W : P; }, rim: P2 });
      for (var s = 0; s < 2; s++) (function (s) {
        var Q = instep(S, s, -0.003, 0.006), x = Q.x, y = Q.y + Q.ny * 0.013, z = Q.z + Q.nz * 0.013, tx = Math.atan2(Q.ny, Q.nz);
        m.part('foot_' + (s ? 'R' : 'L'), function () { for (var q = -1; q <= 1; q += 2) m.ell(0.014, 0.009, 0.006, P2, X([x + q * 0.012, y, z], [-tx, 0, q * 0.3]), { nu: 10, nv: 6 }); m.ell(0.006, 0.006, 0.006, P2, X([x, y + Q.ny * 0.003, z + Q.nz * 0.003]), { nu: 8, nv: 5 }); });
      })(s);
    } },
    fur_boots: { slot: 'shoes', name: '털 부츠', emoji: '🥾', rarity: 2, bone: 'foot_L', make: function (m, D, S) {
      var T = hex(0xc8915a), Br = hex(0x6e4424), W = hex(0xfff8ee), sole = function (I) { return 0.014 - I[CY]; }, topY = (S.foot[0].a[1] + S.foot[1].a[1]) / 2 + 0.06;
      m.shell({ cover: coverShoes(S, { top: 0.06 }), off: shoeOff(0.012), cuts: [sole], paint: function (I) { return sole(I) >= 0 ? Br : T; }, rim: W });
      for (var s = 0; s < 2; s++) (function (s) {   // 위쪽 털(정강이 둘레 방울)
        var ax = S.leg[s][2], r = legR(S, s, topY) + 0.008;
        m.part('shin_' + (s ? 'R' : 'L'), function () { 
          var nb = 16, RR = []; for (var q = 0; q < nb; q++) { var a = q / nb * TAU, g = legAt(S, s, topY, a) || r - 0.008; RR.push(Math.min(g, Math.cos(a) * (s ? -1 : 1) < -0.3 ? Math.max(0.02, (Math.abs(ax[0]) - 0.004) / Math.max(0.3, Math.abs(Math.cos(a)))) : 9)); }
          RR = RR.map(function (x, k) { return (RR[(k + nb - 1) % nb] + 2 * x + RR[(k + 1) % nb]) / 4; });
          for (q = 0; q < nb; q++) { a = q / nb * TAU; m.ell(0.0185, 0.016, 0.0185, q % 2 ? W : hex(0xf3ead8), X([ax[0] + Math.cos(a) * (RR[q] + 0.004), topY + 0.002 + (q % 2) * 0.004, ax[2] + Math.sin(a) * (RR[q] + 0.004)]), { nu: 8, nv: 6 }); } });
      })(s);
    } },
    roller_skates: { slot: 'shoes', name: '롤러스케이트', emoji: '🛹', rarity: 2, bone: 'foot_L', make: function (m, D, S) {
      var W = hex(0xf8f6f2), P = hex(0xff5fa8), Gy = hex(0x8a93a3), Wh = [hex(0xffd23a), hex(0x9a6bff)], sole = function (I) { return 0.014 - I[CY]; };
      m.shell({ cover: coverShoes(S, { top: 0.04 }), off: shoeOff(0.012), cuts: [sole], paint: function (I) { return sole(I) >= 0 ? P : W; }, rim: P });
      laces(m, S, P, 3);
      for (var s = 0; s < 2; s++) (function (s) {
        var F = S.foot[s];
        m.part('foot_' + (s ? 'R' : 'L'), function () {
          m.box(F.hw * 0.95, 0.005, F.hl * 0.92, 0.5, Gy, X([F.cx, 0.006, F.cz]));
          for (var q = 0; q < 4; q++) { var side = q % 2 ? 1 : -1, z = F.z0 + F.hl * 2 * (q < 2 ? 0.24 : 0.76), x = F.cx + side * (F.hw + 0.004);
            m.frus(0.016, 0.016, 0.012, Wh[q < 2 ? 0 : 1], X([x - side * 0.006, 0.016, z], [0, 0, -side * Math.PI / 2]), { nu: 14 }); }
          m.frus(0.012, 0.011, 0.016, P, X([F.cx, 0.002, F.z1 + 0.004], [Math.PI / 2 - 0.4, 0, 0]), { nu: 10 });   // 앞 멈춤 고무
        });
      })(s);
    } },
    winged_shoes: { slot: 'shoes', name: '날개 신발', emoji: '🕊️', rarity: 3, bone: 'foot_L', make: function (m, D, S) {
      var G = hex(0xffc934), W = hex(0xfdfdff), Bl = hex(0xcfe3ff), sole = function (I) { return 0.015 - I[CY]; };
      m.shell({ cover: coverShoes(S, { top: 0.032 }), off: shoeOff(0.011), cuts: [sole], paint: function (I) { return sole(I) >= 0 ? W : G; }, rim: W });
      for (var s = 0; s < 2; s++) (function (s) {
        var F = S.foot[s], sx = s ? -1 : 1, x = F.cx + sx * (F.hw + 0.006), y = F.a[1] + 0.012, z = F.cz - F.hl * 0.25;
        m.part('foot_' + (s ? 'R' : 'L'), function () {
          for (var q = 0; q < 3; q++) { var ang = 0.5 + q * 0.32, len = 0.072 - q * 0.012; m.ell(0.009, len, 0.021, function (u, v) { return v < 0.3 ? Bl : W; }, X([x + sx * 0.004, y + Math.cos(ang) * len * 0.8, z - Math.sin(ang) * len * 0.9], [ang, 0, -sx * 0.25]), { nu: 8, nv: 8 }); }
        });
      })(s);
    } },

    // ======== 팔찌 10 (왼손목, 땀 밴드·황금 팔찌는 양쪽) ========
    // 동물마다 팔 단면이 제각각(곰 팔은 앞뒤로 두껍고, 뼈 선이 팔 가운데에서 비켜 있음)이라 딱딱한 고리는 뜨거나 묻혔다(크게 확대해서 찾음)
    // → 옷처럼 손목 바로 위 팔 살에서 뜬 띠(껍데기) + 띠 위 꼭짓점에 붙인 장식(시계 얼굴·구슬·보석·용 머리)
    band_rubber: { slot: 'wrist', name: '고무줄 팔찌', emoji: '🌈', rarity: 1, bone: 'forearm_L', make: function (m, D, S) {
      var cols = [hex(0xff6fa8), hex(0xffd84f), hex(0x4fc3f7)];
      // 세 줄(사이는 살이 조금 보이게): 줄마다 따로 뜬 띠
      for (var k = 0; k < 3; k++) m.shell({ cover: bandCover(S, 0, -0.016 + k * 0.011, -0.008 + k * 0.011), clip: bandClip(S, -0.016 + k * 0.011, -0.008 + k * 0.011), off: 0.008 + WOFF, paint: (function (c) { return function () { return c; }; })(cols[k]) });
    } },
    bead_bracelet: { slot: 'wrist', name: '구슬 팔찌', emoji: '📿', rarity: 1, bone: 'forearm_L', make: function (m, D, S) {
      var cols = [0xff5a5a, 0xffd84f, 0x6bd16b, 0x4fa8ff, 0x9a6bff, 0xff9ac8].map(hex), B = wristBand(S, 0);
      m.shell({ cover: bandCover(S, 0, -0.002, 0.002), clip: bandClip(S, -0.002, 0.002), off: 0.004 + WOFF, paint: function () { return hex(0xf2e6d8); }, rim: false });
      bandRing(S, B, 11).forEach(function (q, k) { var r = 0.0105; m.part(q.p, function () { m.ell(r, r, r, cols[k % 6], X([q.p[0] + q.n[0] * (r + 0.002 + WOFF), q.p[1] + q.n[1] * (r + 0.002 + WOFF), q.p[2] + q.n[2] * (r + 0.002 + WOFF)]), { nu: 8, nv: 6 }); }); });
    } },
    sweatbands: { slot: 'wrist', name: '땀 밴드', emoji: '💪', rarity: 1, bone: 'forearm_L', make: function (m, D, S) {
      var Rd = hex(0xe8464e), W = hex(0xfaf7f2), m0 = function (I) { return bandD(S, I) + 0.0055; }, m1 = function (I) { return 0.0055 - bandD(S, I); }, mid = function (I) { return Math.min(m0(I), m1(I)); };
      m.shell({ cover: bandCover(S, 2, -0.016, 0.016), clip: bandClip(S, -0.016, 0.016), off: 0.011 + WOFF, cuts: [m0, m1], paint: function (I) { return mid(I) >= 0 ? W : Rd; }, rim: Rd });
    } },
    friendship_band: { slot: 'wrist', name: '우정 팔찌', emoji: '🤝', rarity: 1, bone: 'forearm_L', make: function (m, D, S) {
      // 땋은 실: 비스듬한 줄무늬 세 가지 색
      var cols = [hex(0xff8a2a), hex(0x31c4b8), hex(0xff6fa8)], st = { s: function (I) { return bandD(S, I) + I[CY] * 0.5 + I[CZ] * 0.5; }, w: 0.006 };
      m.shell({ cover: bandCover(S, 0, -0.007, 0.007), clip: bandClip(S, -0.007, 0.007), off: 0.008 + WOFF, cuts: [st], paint: function (I) { return cols[((Math.floor(st.s(I) / 0.007) % 3) + 3) % 3]; }, rim: cols[1] });
    } },
    wrist_watch: { slot: 'wrist', name: '손목시계', emoji: '⌚', rarity: 1, bone: 'forearm_L', make: function (m, D, S) {
      var Br = hex(0x8a5a32), B = wristBand(S, 0);
      m.shell({ cover: bandCover(S, 0, -0.0065, 0.0065), clip: bandClip(S, -0.0065, 0.0065), off: 0.007 + WOFF, paint: function () { return Br; }, rim: hex(0x6a4222) });
      var q = bandPick(S, B, [1, 0.7, 0.35]); if (!q) return;
      var F = surfFrame(q, B.ax, 0.009 + WOFF);
      m.part(q.p, function () {
        m.frus(0.022, 0.022, 0.008, C.gold, function (p) { return F([p[0], p[2], p[1] - 0.004]); }, { nu: 20 });
        m.frus(0.017, 0.017, 0.002, C.white, function (p) { return F([p[0], p[2], p[1] + 0.004]); }, { nu: 18 });
        m.box(0.002, 0.01, 0.0012, 0.5, hex(0x222222), function (p) { return F([p[0], p[1] + 0.005, p[2] + 0.0068]); });
        m.box(0.007, 0.002, 0.0012, 0.5, hex(0x222222), function (p) { return F([p[0] + 0.0035, p[1], p[2] + 0.0068]); });
      });
    } },
    smart_watch: { slot: 'wrist', name: '스마트 워치', emoji: '📱', rarity: 2, bone: 'forearm_L', make: function (m, D, S) {
      var K = hex(0x23262e), B = wristBand(S, 0);
      m.shell({ cover: bandCover(S, 0, -0.007, 0.007), clip: bandClip(S, -0.007, 0.007), off: 0.007 + WOFF, paint: function () { return K; }, rim: K });
      var q = bandPick(S, B, [1, 0.7, 0.35]); if (!q) return;
      var F = surfFrame(q, B.ax, 0.009 + WOFF);
      m.part(q.p, function () {
        m.box(0.02, 0.024, 0.007, 0.3, K, F);
        m.box(0.0155, 0.019, 0.002, 0.3, hex(0x3fe0ff), function (p) { return F([p[0], p[1], p[2] + 0.0068]); });
        m.flat(heartS(0.0006), hex(0xff4f7e), function (p) { return F([p[0], p[1] + 0.002, p[2] + 0.0093]); }, { nu: 24 });
      });
    } },
    star_charm: { slot: 'wrist', name: '별 팔찌', emoji: '⭐', rarity: 2, bone: 'forearm_L', make: function (m, D, S) {
      var G = C.gold, B = wristBand(S, 0);
      m.shell({ cover: bandCover(S, 0, -0.0028, 0.0028), clip: bandClip(S, -0.0028, 0.0028), off: 0.006 + WOFF, paint: function () { return G; }, rim: C.gold2 });
      // 별 셋: 띠에서 아래·앞·바깥을 보는 곳에 달랑
      [[0.3, -1, 0.5], [1, -0.6, 0.3], [0.2, -0.5, 1]].forEach(function (dir, k) {
        var q = bandPick(S, B, dir); if (!q) return;
        var F = surfFrame(q, B.ax, 0.012 + WOFF);
        m.part(q.p, function () { m.flat(starS(0.016, 0.45), k === 1 ? hex(0xfff3a0) : G, F, { nu: 20 }); m.seg(q.p, F([0, 0, -0.002]), 0.002, G, { nu: 4 }); });
      });
    } },
    flower_band: { slot: 'wrist', name: '꽃 팔찌', emoji: '🌸', rarity: 2, bone: 'forearm_L', make: function (m, D, S) {
      var G = hex(0x5bbf6a), B = wristBand(S, 0);
      m.shell({ cover: bandCover(S, 0, -0.0035, 0.0035), clip: bandClip(S, -0.0035, 0.0035), off: 0.006 + WOFF, paint: function () { return G; }, rim: hex(0x3f9a4f) });
      bandRing(S, B, 5).forEach(function (q, k) {
        var F = surfFrame(q, B.ax, 0.009 + WOFF), col = k % 2 ? hex(0xff8ac0) : C.white;
        m.part(q.p, function () { for (var j = 0; j < 5; j++) { var b = j / 5 * TAU; m.ell(0.0075, 0.0075, 0.005, col, function (p) { return F([p[0] + Math.cos(b) * 0.0085, p[1] + Math.sin(b) * 0.0085, p[2]]); }, { nu: 6, nv: 4 }); } m.ell(0.005, 0.005, 0.005, C.yellow, function (p) { return F([p[0], p[1], p[2] + 0.003]); }, { nu: 6, nv: 4 }); });
      });
    } },
    gold_cuffs: { slot: 'wrist', name: '황금 팔찌', emoji: '✨', rarity: 2, bone: 'forearm_L', make: function (m, D, S) {
      var edge = function (I) { return 0.014 - Math.abs(bandD(S, I)); };
      m.shell({ cover: bandCover(S, 2, -0.019, 0.019), clip: bandClip(S, -0.019, 0.019), off: 0.012 + WOFF, cuts: [edge], paint: function (I) { return edge(I) >= 0 ? C.gold : C.gold2; }, rim: C.gold2 });
      for (var s = 0; s < 2; s++) (function (s) {
        var B = wristBand(S, s), q = bandPick(S, B, [s ? -1 : 1, 0.7, 0.35]); if (!q) return;
        var F = surfFrame(q, B.ax, 0.014 + WOFF);
        m.part(q.p, function () { m.ell(0.009, 0.011, 0.006, C.ruby, F, { nu: 10, nv: 6 }); });
      })(s);
    } },
    dragon_band: { slot: 'wrist', name: '용 팔찌', emoji: '🐉', rarity: 3, bone: 'forearm_L', make: function (m, D, S) {
      // 비스듬히 감긴 용: 팔 축에서 기운 평면 두 개로 자른 띠(초록 + 노란 배) + 띠 위 한쪽에 머리, 반대쪽에 꼬리
      var Gn = hex(0x3fbf6a), Gd = hex(0x2a8f4a), Y = hex(0xffd23a), B = wristBand(S, 0);
      var tl = nrmz([B.ax[0] + B.e1[0] * 0.5, B.ax[1] + B.e1[1] * 0.5, B.ax[2] + B.e1[2] * 0.5]);
      var td = function (I) { return (I[CX] - B.c[0]) * tl[0] + (I[CY] - B.c[1]) * tl[1] + (I[CZ] - B.c[2]) * tl[2]; };
      var c0 = function (I) { return td(I) + 0.0025; }, c1 = function (I) { return 0.0025 - td(I); };
      m.shell({ cover: bandCover(S, 0, -0.03, 0.03), clip: [function (I) { return td(I) + 0.0085; }, function (I) { return 0.0085 - td(I); }], off: 0.009 + WOFF, cuts: [c0, c1],
        paint: function (I) { return c0(I) >= 0 && c1(I) >= 0 ? Y : Gn; }, rim: Gd });
      var q = bandPick(S, B, [1, 0.6, 0.4]), qt = bandPick(S, B, [-0.6, -0.8, -0.2]); if (!q || !qt) return;
      var F = surfFrame(q, tl, 0.012 + WOFF), Ft = surfFrame(qt, tl, 0.008 + WOFF);
      m.part(q.p, function () {
        m.ell(0.017, 0.012, 0.011, Gd, F, { nu: 10, nv: 7 });
        m.ell(0.009, 0.007, 0.007, Gn, function (p) { return F([p[0], p[1] + 0.012, p[2] - 0.001]); }, { nu: 8, nv: 5 });   // 주둥이
        for (var s = -1; s <= 1; s += 2) {
          m.ell(0.003, 0.003, 0.003, C.white, function (p) { return F([p[0] + s * 0.007, p[1] + 0.004, p[2] + 0.009]); }, { nu: 6, nv: 4 });
          m.frus(0.0032, 0.0004, 0.013, Y, function (p) { return F([p[0] + s * 0.006 + s * p[1] * 0.4, p[2] - 0.006 - p[1] * 0.6, p[1] * 0.5 + 0.006]); }, { nu: 6 });   // 뿔
        }
      });
      m.part(qt.p, function () { m.frus(0.006, 0.0008, 0.02, Gd, function (p) { return Ft([p[0], -p[1], p[2]]); }, { nu: 8 }); m.ell(0.007, 0.004, 0.002, Y, function (p) { return Ft([p[0], -0.02, p[2] + 0.001]); }, { nu: 8, nv: 4 }); });   // 꼬리
    } }
  };
  // ---- 팔찌 도우미 ----
  // 팔찌는 긴 소매 위에 오게(윗옷 가장 많이 띄운 것 0.013보다 더) 띠·장식을 모두 WOFF만큼 더 띄운다(같은 거리면 겹쳐 깜빡이고, 아래면 2D와 3D 순서가 달랐다 — 검토에서 찾음)
  var WOFF = 0.0085;
  // 팔찌 띠 자리: s 0 왼팔(+x) · 1 오른팔 · 2 양팔. 손목 바로 위 팔 방향(armBand가 잰 실제 팔 축)으로 d0~d1 사이 띠(미터, +가 손 쪽)
  // 팔 마디 값(뼈 선 기준)으로 자르면 뼈가 팔 살 가운데에서 비켜 있어 가는 띠가 조각조각 끊겼다 → 팔 축에 수직인 평면으로 곧게
  function wristBand(S, s) {
    S._wb = S._wb || [];
    if (S._wb[s]) return S._wb[s];
    // 팔 방향 = 팔꿈치→손목 뼈 방향(팔 꼭짓점의 주성분은 짧고 두꺼운 아기 동물 팔에서 앞뒤 방향이 나와 틀렸다).
    // 띠 가운데: 손목 뼈에서 팔꿈치 쪽으로 1.2cm 평면 위 팔 단면의 가운데(뼈 선은 팔 살 가운데에서 비켜 있음)
    var C2 = S.ch, w = S.arm[s][2], ax = nrmz(sub(w, S.arm[s][1])), dc = -0.012, c = [0, 0, 0], n = 0, all = [];
    for (var v = 0; v < S.nv; v++) {
      var o = v * NCH; if (C2[o + MA] < 0.55 || (s ? C2[o] > 0 : C2[o] < 0) || C2[o + AT] < 0.9 || C2[o + AT] > 3.2) continue;
      var d = (C2[o] - w[0]) * ax[0] + (C2[o + 1] - w[1]) * ax[1] + (C2[o + 2] - w[2]) * ax[2];
      all.push([v, d]); if (Math.abs(d - dc) < 0.008) { c[0] += C2[o]; c[1] += C2[o + 1]; c[2] += C2[o + 2]; n++; }
    }
    if (n) { c = [c[0] / n, c[1] / n, c[2] / n]; var k = dc - dot(sub(c, w), ax); c = [c[0] + ax[0] * k, c[1] + ax[1] * k, c[2] + ax[2] * k]; }
    else c = [w[0] + ax[0] * dc, w[1] + ax[1] * dc, w[2] + ax[2] * dc];
    var e1 = nrmz(crs(ax, Math.abs(ax[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0])), e2 = crs(ax, e1);
    var ids = all.filter(function (q) { return Math.abs(q[1] - dc) < 0.02; }).map(function (q) { return q[0]; });
    return (S._wb[s] = { ids: ids, c: c, ax: ax, e1: e1, e2: e2 });
  }
  function bandD(S, I) { var B = wristBand(S, I[CX] >= 0 ? 0 : 1); return (I[CX] - B.c[0]) * B.ax[0] + (I[CY] - B.c[1]) * B.ax[1] + (I[CZ] - B.c[2]) * B.ax[2]; }
  // 넓게 팔 자리를 고르고(cover) 띠 양 끝은 팔 축에 수직인 두 평면으로 곧게 자른다(clip) → m.shell({cover, clip, …})
  function bandCover(S, s, d0, d1) {
    return function (I) {
      if ((s === 0 && I[CX] < 0) || (s === 1 && I[CX] > 0)) return -1;
      var d = bandD(S, I);
      return Math.min(d - d0 + 0.012, d1 - d + 0.012, (I[MA] - 0.55) * 0.2, (I[AT] - 0.9) * 0.1, (3.2 - I[AT]) * 0.1);
    };
  }
  function bandClip(S, d0, d1) { return [function (I) { return bandD(S, I) - d0; }, function (I) { return d1 - bandD(S, I); }]; }
  // 그 팔 띠 자리의 꼭짓점들 · 가운데 · 팔 방향(띠 앞뒤 가운데를 이은 방향) · 둘레 기준 e1·e2
  function armBand(S, s, t0, t1) {
    var C2 = S.ch, ids = [], c = [0, 0, 0], ca = [0, 0, 0], cb = [0, 0, 0], na = 0, nb = 0, tm = (t0 + t1) / 2;
    for (var v = 0; v < S.nv; v++) {
      var o = v * NCH; if (C2[o + MA] < 0.55 || (s ? C2[o] > 0 : C2[o] < 0) || C2[o + AT] < t0 || C2[o + AT] > t1) continue;
      ids.push(v); c[0] += C2[o]; c[1] += C2[o + 1]; c[2] += C2[o + 2];
      if (C2[o + AT] < tm) { ca[0] += C2[o]; ca[1] += C2[o + 1]; ca[2] += C2[o + 2]; na++; } else { cb[0] += C2[o]; cb[1] += C2[o + 1]; cb[2] += C2[o + 2]; nb++; }
    }
    var n = ids.length || 1; c = [c[0] / n, c[1] / n, c[2] / n];
    var ax = na && nb ? nrmz(sub([cb[0] / nb, cb[1] / nb, cb[2] / nb], [ca[0] / na, ca[1] / na, ca[2] / na])) : nrmz(sub(S.arm[s][2], S.arm[s][1]));
    var e1 = nrmz(crs(ax, Math.abs(ax[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0])), e2 = crs(ax, e1);
    return { ids: ids, c: c, ax: ax, e1: e1, e2: e2 };
  }
  function vtx(S, v) { var o = v * NCH, C2 = S.ch; return { v: v, p: [C2[o], C2[o + 1], C2[o + 2]], n: nrmz([C2[o + 3], C2[o + 4], C2[o + 5]]) }; }
  // 띠에서 dir 쪽을 가장 잘 보는 꼭짓점(시계 얼굴은 손등 쪽: 몸 바깥·위·앞)
  function bandPick(S, B, dir) {
    if (!B.ids.length) return null;   // 팔 꼭짓점을 못 찾으면(뼈 이름이 다른 동물) 장식을 붙이지 않는다
    var d = nrmz(dir), best = -9, bv = B.ids[0];
    // 띠 가운데(팔 축 방향 거리 0) 가까운 곳 중에서
    B.ids.forEach(function (v) { var o = v * NCH, C2 = S.ch, dd = (C2[o] - B.c[0]) * B.ax[0] + (C2[o + 1] - B.c[1]) * B.ax[1] + (C2[o + 2] - B.c[2]) * B.ax[2], k = C2[o + 3] * d[0] + C2[o + 4] * d[1] + C2[o + 5] * d[2] - Math.abs(dd) * 25; if (k > best) { best = k; bv = v; } });
    return vtx(S, bv);
  }
  // 띠 둘레에 고르게 n개(가운데 마디 가까운 꼭짓점 중 각도마다 하나)
  function bandRing(S, B, n) {
    var C2 = S.ch, out = [], bestK = [];
    for (var k = 0; k < n; k++) bestK.push([-1, 9]);
    B.ids.forEach(function (v) {
      var o = v * NCH, d = [C2[o] - B.c[0], C2[o + 1] - B.c[1], C2[o + 2] - B.c[2]], a = (Math.atan2(dot(d, B.e2), dot(d, B.e1)) / TAU + 1) % 1;
      var k = Math.floor(a * n) % n, err = Math.abs(a * n - k - 0.5) * 0.004 + Math.abs(dot(d, B.ax));
      if (err < bestK[k][1]) bestK[k] = [v, err];
    });
    bestK.forEach(function (b) { if (b[0] >= 0) out.push(vtx(S, b[0])); });
    return out;
  }
  // 몸 표면 점 q에서 바깥(q.n)을 보는 작은 판 좌표: x 둘레 방향, y 팔 방향, z 바깥. lift만큼 띄움
  function surfFrame(q, ax, lift) {
    var z = q.n, y = nrmz(sub(ax, [z[0] * dot(ax, z), z[1] * dot(ax, z), z[2] * dot(ax, z)])), x = crs(y, z), c = [q.p[0] + z[0] * lift, q.p[1] + z[1] * lift, q.p[2] + z[2] * lift];
    return function (p) { return [c[0] + x[0] * p[0] + y[0] * p[1] + z[0] * p[2], c[1] + x[1] * p[0] + y[1] * p[1] + z[1] * p[2], c[2] + x[2] * p[0] + y[2] * p[1] + z[2] * p[2]]; };
  }

  // 신발 끈: 두 발 윗면 앞쪽에 가로 막대 n개
  function laces(m, S, col, n, top) {
    for (var s = 0; s < 2; s++) (function (s) {
      var F = S.foot[s];
      m.part('foot_' + (s ? 'R' : 'L'), function () {
        for (var k = 0; k < n; k++) {
          var q = instep(S, s, top === undefined ? 0.03 : top, 0.017 + 0.0115 * k), c = [q.x, q.y + q.ny * 0.0125, q.z + q.nz * 0.0125];
          m.box(F.hw * 0.42, 0.0035, 0.0045, 0.5, col, function (p) { return [c[0] + p[0], c[1] + q.ny * p[1] - q.nz * p[2], c[2] + q.nz * p[1] + q.ny * p[2]]; });
        }
      });
    })(s);
  }
  Object.keys(MORE2).forEach(function (k) { ITEMS[k] = MORE2[k]; });
  // ======== 2026-11-25 손에 드는 것 9가지 더(선생님: "손에 들고 있는 건 좀 더 다양했으면") — 모두 15가지 ========
  // 밝고 신나게, 남학생도 좋아하게(탐정 돋보기·손전등·과학 실험·마이크), 무섭거나 다치게 하는 물건은 없음
  var HAND2 = {
    magnifier: { slot: 'hand', name: '탐정 돋보기', emoji: '🔍', rarity: 1, bone: 'hand_R', make: function (m, D) {
      var h = D.hand, c = [h[0] - 0.01, h[1] + 0.135, h[2] + 0.015], Br = hex(0x8a5a34);
      m.seg([h[0], h[1] - 0.035, h[2]], [c[0], c[1] - 0.05, c[2]], 0.012, Br, { nu: 10 });
      m.ring(0.052, 0.052, 0.011, C.gold, X(c, [Math.PI / 2, 0, 0]), { nu: 30, nv: 8 });
      m.frus(0.046, 0.046, 0.008, hex(0xbfe8ff), X([c[0], c[1], c[2] - 0.004], [Math.PI / 2, 0, 0]), { nu: 26 });
      m.ell(0.014, 0.01, 0.004, C.white, X([c[0] - 0.018, c[1] + 0.02, c[2] + 0.006], [0, 0, 0.6]), { nu: 8, nv: 4 });   // 반짝 빛
    } },
    flashlight: { slot: 'hand', name: '손전등', emoji: '🔦', rarity: 1, bone: 'hand_R', make: function (m, D) {
      // 앞·바깥쪽 위로 비스듬히(앞에서 봐도 손전등 몸이 보이게)
      var h = D.hand, O = hex(0xff8a2a), K = hex(0x3a3f4b), T = function (v) { return X([h[0], h[1] + 0.005, h[2]], [Math.PI / 2 - 0.35, 0, 0.75])([v[0], v[1] - 0.05, v[2]]); };
      m.frus(0.021, 0.021, 0.11, O, T, { nu: 16 });
      m.frus(0.024, 0.034, 0.04, K, function (v) { return T([v[0], v[1] + 0.1, v[2]]); }, { nu: 18 });
      m.frus(0.03, 0.03, 0.006, hex(0xfff6b0), function (v) { return T([v[0], v[1] + 0.138, v[2]]); }, { nu: 18 });   // 유리
      m.box(0.008, 0.014, 0.006, 0.5, K, function (v) { return T([v[0], v[1] + 0.05, v[2] - 0.022]); });             // 단추
    } },
    pinwheel: { slot: 'hand', name: '바람개비', emoji: '🌀', rarity: 1, bone: 'hand_R', make: function (m, D) {
      var h = D.hand, c = [h[0] - 0.01, h[1] + 0.2, h[2] + 0.02], cols = [hex(0xff5c7a), hex(0xffd84f), hex(0x4fb6ff), hex(0x6bd36b)];
      m.seg([h[0], h[1] - 0.035, h[2]], [c[0], c[1], c[2] - 0.01], 0.007, C.white, { nu: 8 });
      for (var k = 0; k < 4; k++) (function (k) {
        var a = k * Math.PI / 2, tri = function (t) { var pts = [[0, 0], [0.075, 0.012], [0.02, 0.075]], i = Math.floor(t * 3) % 3, f = t * 3 - Math.floor(t * 3), p = pts[i], q = pts[(i + 1) % 3]; return [p[0] + (q[0] - p[0]) * f, p[1] + (q[1] - p[1]) * f]; };
        m.flat(tri, cols[k], X([c[0], c[1], c[2] + 0.003], [0, 0, a]), { nu: 30 });
        m.flat(tri, dk(cols[k], 0.85), X([c[0], c[1], c[2] - 0.003], [0, Math.PI, -a]), { nu: 30 });   // 뒤에서 봐도
      })(k);
      m.ell(0.012, 0.012, 0.012, C.white, X([c[0], c[1], c[2] + 0.006]), { nu: 8, nv: 5 });
    } },
    cotton_candy: { slot: 'hand', name: '솜사탕', emoji: '🍭', rarity: 1, bone: 'hand_R', make: function (m, D) {
      var h = D.hand, c = [h[0] - 0.005, h[1] + 0.17, h[2] + 0.01], P1 = hex(0xffa8d2), P2 = hex(0xffc8e4);
      m.seg([h[0], h[1] - 0.035, h[2]], [c[0], c[1] - 0.04, c[2]], 0.006, hex(0xf5f0e6), { nu: 8 });
      var puffs = [[0, 0, 0, 0.055], [0.04, 0.02, 0.01, 0.04], [-0.04, 0.015, 0.0, 0.042], [0.0, 0.05, -0.01, 0.042], [0.02, -0.03, 0.02, 0.036], [-0.02, -0.025, -0.02, 0.036], [0.0, 0.01, 0.04, 0.04], [0.01, 0.02, -0.04, 0.038]];
      puffs.forEach(function (q, i) { m.ell(q[3], q[3] * 0.92, q[3], i % 2 ? P2 : P1, X([c[0] + q[0], c[1] + q[1], c[2] + q[2]]), { nu: 12, nv: 8 }); });
    } },
    microphone: { slot: 'hand', name: '노래 마이크', emoji: '🎤', rarity: 2, bone: 'hand_R', make: function (m, D) {
      var h = D.hand, b = [h[0], h[1] - 0.04, h[2] + 0.01], K = hex(0x2c3140);
      m.frus(0.014, 0.022, 0.11, K, X(b), { nu: 16 });
      m.frus(0.024, 0.024, 0.012, hex(0xff5c9a), X([b[0], b[1] + 0.1, b[2]]), { nu: 18 });   // 분홍 띠
      m.ell(0.036, 0.036, 0.036, C.silver, X([b[0], b[1] + 0.14, b[2]]), { nu: 16, nv: 10 });
      m.ring(0.036, 0.036, 0.004, hex(0xaab3c0), X([b[0], b[1] + 0.14, b[2]]), { nu: 24, nv: 5 });
    } },
    umbrella: { slot: 'hand', name: '무지개 우산', emoji: '☂️', rarity: 1, bone: 'hand_R', hs: 1, make: function (m, D) {
      // 머리(귀 끝까지) 위로 펼친 우산 — 손에서 위로 곧게
      var h = D.hand, top = D.top; (D.H.ears || []).forEach(function (E) { top = Math.max(top, E.t[1]); });
      var cy = top + 0.1, c = [h[0] * 0.5, cy, h[2] - 0.02], R = 0.27, cols = [hex(0xff5c7a), hex(0xffa53a), hex(0xffd84f), hex(0x6bd36b), hex(0x4fb6ff), hex(0x9a7bff)];
      m.seg([h[0], h[1] - 0.05, h[2]], [c[0], cy + 0.11, c[2]], 0.008, hex(0x6a6f7c), { nu: 8 });
      m.tube(function (t) { var a = Math.PI * (1 - t) * 0.9; return [h[0] + 0.02 - Math.cos(a) * 0.02 * 0, h[1] - 0.05 - Math.sin(a) * 0.035, h[2] + Math.cos(a) * 0.035 - 0.035]; }, 0.008, hex(0x8a5a34), { nu: 6, nv: 10 });   // 손잡이 고리
      m.surf(function (u, v) { var a = u * TAU, r = R * v, y = 0.12 * (1 - v * v) - 0.025 * Math.pow(Math.abs(Math.cos(a * 4)), 2) * v; return [c[0] + Math.cos(a) * r, cy + y, c[2] + Math.sin(a) * r]; }, 48, 8,
        function (u) { return cols[Math.floor(u * 8) % 6]; }, [c[0], cy - 0.2, c[2]]);
      m.ell(0.014, 0.018, 0.014, hex(0x6a6f7c), X([c[0], cy + 0.125, c[2]]), { nu: 8, nv: 5 });
    } },
    bug_net: { slot: 'hand', name: '잠자리채', emoji: '🦋', rarity: 1, bone: 'hand_R', make: function (m, D) {
      var h = D.hand, a = [h[0], h[1] - 0.06, h[2] - 0.01], c = [h[0] - 0.09, h[1] + 0.3, h[2] + 0.08], G = hex(0x4fbf7a);
      m.seg(a, c, 0.008, hex(0xd9b27a), { nu: 8 });
      var T = X(c, [0.5, 0, 0.35]);
      m.ring(0.075, 0.075, 0.007, G, T, { nu: 28, nv: 6 });
      m.surf(function (u, v) { var q = u * TAU, r = 0.075 * (1 - v * 0.75), y = -0.12 * v; return T([Math.cos(q) * r, y - 0.03 * Math.sin(v * Math.PI) * 0, Math.sin(q) * r]); }, 24, 6,
        function (u, v) { return (Math.floor(u * 24) + Math.floor(v * 6)) % 2 ? hex(0xf4fbff) : hex(0xd8ecf7); }, T([0, -0.04, 0]));
    } },
    class_flag: { slot: 'hand', name: '우리 반 깃발', emoji: '🚩', rarity: 1, bone: 'hand_R', make: function (m, D) {
      var h = D.hand, tp = [h[0] - 0.005, h[1] + 0.3, h[2] + 0.005], Rd = hex(0xff5c7a);
      m.seg([h[0], h[1] - 0.04, h[2]], tp, 0.007, hex(0xe8e2d6), { nu: 8 });
      m.ell(0.013, 0.013, 0.013, C.gold, X(tp), { nu: 8, nv: 5 });
      // 바람에 살짝 휜 세모 깃발(앞뒤 두 장) + 가운데 노란 하트
      var fl = function (u, v, dz) { var x = -0.15 * u, y = -0.015 - 0.11 * v * (1 - u * 0.55) - 0.028 * u, z = Math.sin(u * 3.2) * 0.012 + dz; return [tp[0] + x, tp[1] + y, tp[2] + z]; };
      m.surf(function (u, v) { return fl(u, v, 0.003); }, 14, 4, Rd, [tp[0] - 0.06, tp[1] - 0.06, tp[2] - 0.05]);
      m.surf(function (u, v) { return fl(u, v, -0.003); }, 14, 4, dk(Rd, 0.88), [tp[0] - 0.06, tp[1] - 0.06, tp[2] + 0.05]);
      m.flat(heartS(0.0016), C.yellow, X([tp[0] - 0.055, tp[1] - 0.06, tp[2] + Math.sin(0.37 * 3.2) * 0.012 + 0.006]), { nu: 24 });
      m.flat(heartS(0.0016), C.yellow, X([tp[0] - 0.055, tp[1] - 0.06, tp[2] + Math.sin(0.37 * 3.2) * 0.012 - 0.006], [0, Math.PI, 0]), { nu: 24 });
    } },
    science_flask: { slot: 'hand', name: '과학 실험 병', emoji: '🧪', rarity: 2, bone: 'hand_R', make: function (m, D) {
      var h = D.hand, b = [h[0], h[1] - 0.03, h[2] + 0.02], Gl = hex(0xd9f3ff), Lq = hex(0x5cf09a);
      m.frus(0.05, 0.016, 0.085, Gl, X(b), { nu: 20 });
      m.frus(0.016, 0.016, 0.04, Gl, X([b[0], b[1] + 0.085, b[2]]), { nu: 14 });
      m.frus(0.019, 0.019, 0.008, hex(0x8a5a34), X([b[0], b[1] + 0.122, b[2]]), { nu: 14 });   // 마개
      m.frus(0.0515, 0.036, 0.035, Lq, X([b[0], b[1] + 0.002, b[2]]), { nu: 20 });            // 초록 물약(유리 겉에 붙여 보이게)
      [[0.012, 0.16, 0.0, 0.012], [-0.01, 0.185, 0.005, 0.009], [0.006, 0.205, -0.004, 0.007]].forEach(function (q) { m.ell(q[3], q[3], q[3], hex(0xb8ffd6), X([b[0] + q[0], b[1] + q[1], b[2] + q[2]]), { nu: 8, nv: 5 }); });   // 뽀글 거품
    } }
  };
  Object.keys(HAND2).forEach(function (k) { ITEMS[k] = HAND2[k]; });
  // ======== 2026-12-08 더한 아이템(선생님: "장착 아이템 약 2배 · 황금 아이템은 정말 간지 나게") ========
  //  ★ 전설(황금·트리포): mesh = 힉스필드 트리포 모양(chars/items3d_mesh.js), 받기 전·없을 때는 fb(코드 모양)
  //  모양 좌표: 트리포 모양은 가장 긴 쪽 1, 앞 +Z. 자리는 다른 아이템과 같은 잰 값(D)으로
  function MESHIT(o) {   // 트리포 모양 아이템 하나
    return { slot: o.slot, name: o.name, emoji: o.emoji, rarity: o.rarity || 3, bone: o.bone, mesh: o.key, holes: o.holes, hs: o.hs, make: function (m, D, S) {
      if (!m.mesh(o.key, o.T(D), { shine: o.shine })) { if (typeof window !== 'undefined' && window.ITEMS3D && window.ITEMS3D._needMesh) window.ITEMS3D._needMesh(); o.fb(m, D, S); }
    } };
  }
  function bk(D) { return D.nr / 0.19; }
  function GI(f, I) { return f(0, 0, null, [I[CNX], I[CNY], I[CNZ]]); }   // 몸에 입는 옷 칠하기에 금속 색(겉면 방향으로)
  function sparkle(m, p, r, col) {   // 작은 네 갈래 반짝(앞을 봄)
    var c = col || hex(0xfffbe0);
    m.flat(function (t) { var a = t * TAU, q = 0.32 + 0.68 * Math.pow(Math.abs(Math.cos(a * 2)), 6); return [Math.cos(a) * r * q, Math.sin(a) * r * q]; }, c, X(p), { nu: 32 });
  }
  function bandOn(m, D, el0, w, h, col, knots) {   // 머리 둘레 띠(땀 머리띠·화관과 같은 길)
    var H = D.H, Rf = H.R([0, 0, 1]), elf = Math.asin(Math.max(-0.9, Math.min(0.95, (el0 - H.c[1]) / Rf)));
    var path = aroundPath(D, elf, 0.016, 0.014, knots || [0.15, 0.3, 0, 0.45, 0.6, 0.75]);
    strap(m, H, path, w, h, 0.006, col, { closed: true, nu: 64, nv: 10 });
    return path;
  }
  function hdAt(D, ea, off) { var H = D.H, p = H.at(ea[0], ea[1], off || 0), n = H.nrm(ea[0], ea[1]), a1 = nrm3(crs3(n, [0, 1, 0.001])), a2 = crs3(n, a1); return { p: p, n: n, T: function (v) { return [p[0] + a1[0] * v[0] + a2[0] * v[1] + n[0] * v[2], p[1] + a1[1] * v[0] + a2[1] * v[1] + n[1] * v[2], p[2] + a1[2] * v[0] + a2[2] * v[1] + n[2] * v[2]]; } }; }
  function lensPair(m, D, R, frame, lens, o) {   // 안경 두 알(동그란 안경과 같은 자리) + 다리
    o = o || {}; var dx = D.ex, y = D.eye + (o.dy || 0);
    for (var s = -1; s <= 1; s += 2) {
      var z = D.eyeZ(dx) + 0.016, Tl = X([s * dx, y, z]);
      if (o.shape) { m.flat(o.shape, lens, X([s * dx, y, z - 0.002]), { nu: 40 }); m.flat(o.shape, frame, X([s * dx, y, z - 0.004], 0, 1.18), { nu: 40 }); }
      else { m.ring(R, R, o.th || 0.008, frame, X([s * dx, y, z], [Math.PI / 2, 0, 0]), { nu: 28, nv: 6 }); m.ell(R, R, 0.004, lens, Tl, { nu: 20, nv: 4 }); }
    }
    eyeLegs(m, D, dx + R, (o.dy || 0) + 0.004, 0.006, frame);
    m.seg([-dx + R * 0.9, y + 0.008, D.eyeZ(0) + 0.018], [dx - R * 0.9, y + 0.008, D.eyeZ(0) + 0.018], 0.005, frame, { nu: 5 });
  }
  function nkRing(m, D, rr, col, dy) { var zc = (D.nzf + D.nzb) / 2, rz = (D.nzf - D.nzb) / 2 + (rr || 0.012); m.ring(D.nr + (rr || 0.012), rz, 0.009, col, X([0, D.ny - (dy || 0.02), zc]), { nu: 32, nv: 6 }); return { y: D.ny - (dy || 0.02), zf: zc + rz }; }
  function pendant(m, D, drop, fn) {   // 목걸이 끝에 달린 것: 가슴 앞(목 앞보다 조금 아래)
    var y = D.ny - (drop || 0.07); fn(D.NK.front(y, 0.022));
  }
  var MORE3 = {
    // ---------- ★ 트리포(힉스필드) 고퀄리티 전설 8 ----------
    gold_dragon_wings: MESHIT({ slot: 'back', name: '황금 용 날개', emoji: '🐲', key: 'gold_dragon_wings', bone: 'chest', shine: 0.5,
      T: function (D) { var s = 0.76 * bk(D); return X([0, D.ch + 0.12, D.bz + 0.014], [0, Math.PI, 0], s); }, fb: function (m, D) { ITEMS.dragon_wings.make(m, D); } }),
    phoenix_wings: MESHIT({ slot: 'back', name: '불사조 날개', emoji: '🔥', key: 'phoenix_wings', bone: 'chest', shine: 0.4,
      T: function (D) { var s = 0.74 * bk(D); return X([0, D.ch + 0.12, D.bz + 0.014], [0, Math.PI, 0], s); }, fb: function (m, D) { ITEMS.angel_wings.make(m, D); } }),
    royal_crown: MESHIT({ slot: 'head', name: '보석 왕관', emoji: '💎', key: 'royal_crown', bone: 'head', shine: 0.55,
      T: function (D) { var s = D.r * 1.22; return X([0, D.top - D.r * 0.3 + 0.47 * s, D.cz], 0, s); }, fb: function (m, D) { ITEMS.crown.make(m, D); } }),
    winged_helmet: MESHIT({ slot: 'head', name: '황금 날개 투구', emoji: '⚜️', key: 'winged_helmet', bone: 'head', holes: true, shine: 0.5,
      T: function (D) { var s = D.r * 2.25; return X([0, D.top + D.r * 0.3 - 0.36 * s, D.cz + D.r * 0.04], 0, s); }, fb: function (m, D) { ITEMS.viking_helmet.make(m, D); } }),
    hero_sword: MESHIT({ slot: 'hand', name: '용사의 황금 검', emoji: '⚔️', key: 'hero_sword', bone: 'hand_R', shine: 0.6,
      T: function (D) { var s = 0.36, h = D.hand; return X([h[0], h[1] + 0.33 * s, h[2] + 0.012], [0, 0, 0.08], s); },
      fb: function (m, D) { var h = D.hand; m.box(0.016, 0.12, 0.005, 0.3, SILV, X([h[0], h[1] + 0.17, h[2] + 0.01])); m.box(0.05, 0.01, 0.012, 0.4, GOLD, X([h[0], h[1] + 0.045, h[2] + 0.01])); m.frus(0.01, 0.01, 0.07, GOLDD, X([h[0], h[1] - 0.03, h[2] + 0.01]), { nu: 8 }); } }),
    star_scepter: MESHIT({ slot: 'hand', name: '별빛 공주 지팡이', emoji: '🌟', key: 'star_scepter', bone: 'hand_R', shine: 0.5,
      T: function (D) { var s = 0.31, h = D.hand; return X([h[0], h[1] + 0.3 * s, h[2] + 0.012], 0, s); }, fb: function (m, D) { ITEMS.magic_wand.make(m, D); } }),
    lion_shield: MESHIT({ slot: 'back', name: '황금 사자 방패', emoji: '🦁', key: 'lion_shield', bone: 'chest', shine: 0.5,
      T: function (D) { var s = 0.42 * bk(D); return X([0, D.ch + 0.03, D.bz - 0.03 - 0.1 * s], [0, Math.PI, 0], s); },
      fb: function (m, D) { var k = bk(D); m.frus(0.14 * k, 0.14 * k, 0.025, GOLD, X([0, D.ch, D.bz - 0.03], [-Math.PI / 2, 0, 0]), { nu: 28 }); m.frus(0.1 * k, 0.1 * k, 0.03, C.ruby, X([0, D.ch, D.bz - 0.032], [-Math.PI / 2, 0, 0]), { nu: 24 }); } }),
    star_guitar: MESHIT({ slot: 'back', name: '황금 별 기타', emoji: '🎸', key: 'star_guitar', bone: 'chest', shine: 0.45,
      T: function (D) { var s = 0.56 * bk(D); return X([0.02, D.ch + 0.01, D.bz - 0.045], [0, Math.PI, -0.5], s); }, fb: function (m, D) { ITEMS.guitar.make(m, D); } }),

    // ---------- ★ 황금 세트(코드로, 금속 반짝) ----------
    gold_laurel: { slot: 'head', name: '황금 월계관', emoji: '🏅', rarity: 3, bone: 'head', make: function (m, D) {
      var H = D.H, path = bandOn(m, D, D.top - D.r * 0.3, 0.02, 0.014, GOLDD);
      for (var k = 0; k < 22; k++) {
        var u = k / 22; if (u > 0.43 && u < 0.57) continue;   // 앞 가운데는 비워 둠(진짜 월계관처럼)
        var ea = path(u), hh = hdAt(D, ea, 0.018); if (H.earDist(hh.p) < 0.028) continue;
        var tw = (u < 0.5 ? 1 : -1) * 0.9;
        m.ell(0.017, 0.042, 0.008, GOLD, function (p) { return hh.T([p[0] * Math.cos(tw) - p[1] * Math.sin(tw), p[0] * Math.sin(tw) + p[1] * Math.cos(tw), p[2]]); }, { nu: 8, nv: 5 });
      }
      var f = hdAt(D, path(0.5), 0.02); m.ell(0.014, 0.014, 0.01, C.ruby, f.T, { nu: 10, nv: 6 });
    } },
    star_halo: { slot: 'head', name: '황금 별 후광', emoji: '💫', rarity: 3, bone: 'head', make: function (m, D) {
      var y = D.top + 0.09, R = D.r * 0.72, z = D.cz - D.r * 0.15;
      m.ring(R, R, 0.012, GOLD, X([0, y, z], [0.18, 0, 0]), { nu: 44, nv: 8 });
      for (var k = 0; k < 7; k++) { var a = k / 7 * TAU + 0.3, px = Math.cos(a) * R, pz = Math.sin(a) * R; m.flat(starS(0.034, 0.42), GOLD, X([px, y + 0.004 + pz * 0.18, z + pz], [0, -a + Math.PI / 2, 0]), { nu: 20 }); m.flat(starS(0.034, 0.42), GOLD, X([px, y + 0.004 + pz * 0.18, z + pz], [0, -a - Math.PI / 2, 0]), { nu: 20 }); }
      sparkle(m, [R * 0.6, y + 0.05, z + R * 0.6], 0.02); sparkle(m, [-R * 0.7, y + 0.035, z + R * 0.5], 0.016);
    } },
    gold_headphones: { slot: 'head', name: '황금 헤드폰', emoji: '🎧', rarity: 2, bone: 'head', make: function (m, D) {
      var r0 = D.r * 0.28, hs = headset(D, { r: r0, h: 0.048, w: 0.034, th: 0.016 });
      strap(m, D.H, hs.path, 0.034, 0.016, hs.gap, GOLD);
      strap(m, D.H, function (u) { return hs.path(0.36 + u * 0.28); }, 0.04, 0.012, hs.gap + 0.013, hex(0x2a2230), { nu: 18 });
      cupOn(m, hs.L, r0, 0.048, GOLD, hex(0x2a2230)); cupOn(m, hs.R, r0, 0.048, GOLD, hex(0x2a2230));
      [hs.L, hs.R].forEach(function (c) { m.flat(starS(r0 * 0.5, 0.45), hex(0xfff3b0), X([c.p[0] + c.n[0] * 0.052, c.p[1] + c.n[1] * 0.052, c.p[2] + c.n[2] * 0.052], [0, Math.atan2(c.n[0], c.n[2]), 0]), { nu: 20 }); });
    } },
    gold_shades: { slot: 'face', name: '황금 스타 선글라스', emoji: '🕶️', rarity: 3, bone: 'head', make: function (m, D) {
      lensPair(m, D, 0, GOLD, hex(0x3a2a5a), { shape: starS(D.r * 0.27, 0.5), dy: 0.004 });
      sparkle(m, [D.r * 0.5, D.eye + D.r * 0.2, D.eyeZ(D.r * 0.36) + 0.03], 0.016);
    } },
    gold_chain: { slot: 'neck', name: '황금 별 목걸이', emoji: '⭐', rarity: 3, bone: 'chest', make: function (m, D) {
      var dr = 0.075, k = 3;
      hangSpots(D, dr, k, 0.008, -0.019).forEach(function (H, q) { var T = onSkin(H), g = D.NK.hang(H.a / TAU - 0.25 + 0.01, dr, k, 0.008 + OVER).p, d = nrm3(sub3(g, H.p)), n = q % 2 ? H.n : nrm3(crs3(d, H.n)), s = crs3(n, d);
        m.ring(0.0135, 0.009, 0.0042, q % 2 ? GOLD : GOLDD, function (v) { return [0, 1, 2].map(function (c) { return H.p[c] + d[c] * v[0] + n[c] * v[1] + s[c] * v[2]; }); }, { nu: 10, nv: 5 }); });
      pendant(m, D, dr + 0.05, function (p) { m.flat(starS(0.05, 0.45), GOLD, X(p), { nu: 24 }); m.flat(starS(0.05, 0.45), GOLDD, X([p[0], p[1], p[2] - 0.006]), { nu: 24 }); m.ell(0.015, 0.015, 0.008, C.sapph, X([p[0], p[1], p[2] + 0.004]), { nu: 10, nv: 6 }); });
    } },
    gold_cape: { slot: 'back', name: '황금 히어로 망토', emoji: '🦸', rarity: 3, bone: 'chest', make: function (m, D) {
      var yt = D.ny - 0.01, yb = Math.max(0.08, D.ch - 0.24), zc = (D.nzf + D.nzb) / 2, rt = D.nr * 0.98, rb = D.nr * 1.5, zt = -D.nzb + 0.012, zb2 = -D.bz + 0.07;
      var cl = function (u, v, P, n) { return v > 0.93 ? GOLD(u, v, P, n) : mix(hex(0xb8202e), hex(0x6a1020), v * 0.6); };
      m.surf(function (u, v) { var ph = Math.PI + 0.22 + u * (Math.PI - 0.44), y = yt + (yb - yt) * v + (v > 0.95 ? 0.014 * Math.sin(u * 28) : 0), rx = rt + (rb - rt) * v, rz = capeZ(D, zc, y, zt + (zb2 - zt) * v); return [rx * Math.cos(ph), y, zc + rz * Math.sin(ph)]; }, 22, 10, cl, function (P) { return [0, P[1], zc]; });
      m.ring(D.nr * 0.93, (D.nzf - D.nzb) / 2 + 0.012, 0.02, GOLD, X([0, yt + 0.008, zc]), { nu: 32 });
      m.flat(starS(0.03, 0.45), GOLD, X([0, yt + 0.004, D.nzf + 0.024]), { nu: 24 });
      // 등에 큰 별: 망토 겉면을 따라(예전엔 납작한 별이 망토 속에 묻혀 있었음)
      var cy = (yt + yb) / 2, bigS = starS(0.07, 0.45);
      m.part([0, cy, zc - capeZ(D, zc, cy, (zt + zb2) / 2)], function () { m.surf(function (u, v) { var q = bigS(u), w = Math.min(1, v * 1.25), x = -q[0] * w, y = cy + q[1] * w, k2 = (yt - y) / (yt - yb), rx = rt + (rb - rt) * k2, rz = capeZ(D, zc, y, zt + (zb2 - zt) * k2); return [x, y, zc - rz * Math.sqrt(Math.max(0, 1 - x * x / rx / rx)) - 0.009 + (v > 0.9 ? 0.012 : 0)]; }, 50, 5, GOLD, function (p) { return [p[0], p[1], p[2] + 0.05]; }); });
    } },
    gold_suit: { slot: 'top', name: '황금 왕자 재킷', emoji: '🤴', rarity: 3, bone: 'chest', make: function (m, D, S) {
      var W = hex(0xfaf7f2), R = hex(0xc0283a), hem = S.hipY + 0.006;
      var v = function (I) { return 0.016 + (I[CY] - S.chestY) * 0.6 - Math.abs(I[CX]); }, front = function (I) { return I[CNZ] - 0.35; }, sash = function (I) { return 0.016 - Math.abs(I[CY] - S.chestY + I[CX] * 0.9 + 0.01); };
      var band = function (I) { return hem + 0.014 - I[CY]; }, armB = armPlane(S, 1.75);
      m.shell({ cover: coverTop(S, { sleeve: 1.84, hem: 0.006 }), off: 0.011, cuts: [v, front, sash, band, armB], rim: hex(0xe0a414),
        paint: function (I, n) { if (armB(I) >= 0 || band(I) >= 0) return GI(GOLDD, I); if (front(I) >= 0 && v(I) >= 0) return W; if (front(I) >= 0 && sash(I) >= 0) return R; return GI(GOLD, I); } });
      for (var s = 0; s < 2; s++) (function (s) {   // 어깨 술(견장)
        var sh = S.arm[s][0], sx = s ? -1 : 1;
        m.part('upperarm_' + (s ? 'R' : 'L'), function () { m.ell(0.045, 0.014, 0.04, GOLD, X([sh[0] + sx * 0.012, sh[1] + 0.03, sh[2]], [0, 0, -sx * 0.4]), { nu: 14, nv: 6 }); for (var q = 0; q < 5; q++) m.seg([sh[0] + sx * (0.02 + q * 0.006), sh[1] + 0.02, sh[2] - 0.02 + q * 0.01], [sh[0] + sx * (0.03 + q * 0.006), sh[1] - 0.01, sh[2] - 0.02 + q * 0.01], 0.003, GOLDD, { nu: 4 }); });
      })(s);
      buttons(m, S, 3, S.neckY - 0.06, hem + 0.04, 0.012, GOLD, 0.008);
    } },
    gold_pants: { slot: 'pants', name: '황금 왕자 바지', emoji: '👑', rarity: 2, bone: 'pelvis', make: function (m, D, S) {
      var Wh = hex(0xfaf7f2), wb = function (I) { return I[CY] - (S.waistY - 0.014); }, side = function (I) { return (I[CX] >= 0 ? 1 : -1) * I[CNX] - 0.86; };
      m.shell({ cover: coverPants(S, { leg: 1.88 }), off: 0.008, cuts: [wb, side], rim: C.gold2, paint: function (I) { return wb(I) >= 0 || side(I) >= 0 ? GI(GOLD, I) : Wh; } });
    } },
    gold_sneakers: { slot: 'shoes', name: '황금 운동화', emoji: '👟', rarity: 3, bone: 'foot_L', make: function (m, D, S) {
      var W = hex(0xfaf7f2), sole = function (I) { return 0.016 - I[CY]; }, toeA = function (I) { return I[CZ] - (S.foot[I[CX] >= 0 ? 0 : 1].z1 - 0.03); }, toeB = function (I) { return 0.04 - I[CY]; }, toe = function (I) { return Math.min(toeA(I), toeB(I)); };
      m.shell({ cover: coverShoes(S, { top: 0.034 }), off: shoeOff(0.011), cuts: [sole, toeA, toeB], paint: function (I) { return sole(I) >= 0 ? W : toe(I) >= 0 ? GI(GOLDD, I) : GI(GOLD, I); }, rim: C.gold2 });
      laces(m, S, W, 3);
      for (var s = 0; s < 2; s++) { var F = S.foot[s], sx = s ? -1 : 1; m.part('foot_' + (s ? 'R' : 'L'), function () { m.ell(0.006, 0.018, 0.016, hex(0xfff3b0), X([F.cx + sx * (F.hw + 0.008), 0.03, F.cz - 0.01], [0, 0, 0]), { nu: 8, nv: 5 }); }); }
    } },
    gold_watch: { slot: 'wrist', name: '황금 시계', emoji: '⌚', rarity: 2, bone: 'forearm_L', make: function (m, D, S) {
      var B = wristBand(S, 0);
      m.shell({ cover: bandCover(S, 0, -0.0075, 0.0075), clip: bandClip(S, -0.0075, 0.0075), off: 0.007 + WOFF, paint: function (I) { return GI(GOLD, I); }, rim: C.gold2 });
      var q = bandPick(S, B, [1, 0.7, 0.35]); if (!q) return;
      var F = surfFrame(q, B.ax, 0.009 + WOFF);
      m.part(q.p, function () {
        m.frus(0.024, 0.024, 0.009, GOLD, function (p) { return F([p[0], p[2], p[1] - 0.004]); }, { nu: 20 });
        m.frus(0.018, 0.018, 0.002, hex(0x1d2a5a), function (p) { return F([p[0], p[2], p[1] + 0.005]); }, { nu: 18 });
        for (var k = 0; k < 4; k++) { var a = k / 4 * TAU; m.ell(0.0025, 0.0025, 0.0015, hex(0xfff3b0), function (p) { return F([p[0] + Math.cos(a) * 0.013, p[1] + Math.sin(a) * 0.013, p[2] + 0.0075]); }, { nu: 6, nv: 4 }); }
        m.box(0.0018, 0.01, 0.0012, 0.5, C.gold, function (p) { return F([p[0], p[1] + 0.005, p[2] + 0.0078]); });
      });
    } },
    gold_mic: { slot: 'hand', name: '황금 마이크', emoji: '🎤', rarity: 3, bone: 'hand_R', make: function (m, D) {
      var h = D.hand, b = [h[0], h[1] - 0.04, h[2] + 0.02];
      m.frus(0.012, 0.02, 0.12, GOLD, X(b), { nu: 14 });
      m.ell(0.036, 0.036, 0.036, function (u, v, P) { return (Math.floor(u * 12) + Math.floor(v * 8)) % 2 ? hex(0xfff3c8) : hex(0xd8a020); }, X([b[0], b[1] + 0.15, b[2]]), { nu: 16, nv: 10 });
      m.ring(0.03, 0.03, 0.006, C.ruby, X([b[0], b[1] + 0.125, b[2]]), { nu: 20 });
      sparkle(m, [b[0] + 0.04, b[1] + 0.2, b[2] + 0.03], 0.016);
    } },

    // ---------- 머리 ----------
    bunny_band: { slot: 'head', name: '토끼 귀 머리띠', emoji: '🐰', rarity: 1, bone: 'head', make: function (m, D) {
      var W = hex(0xfffaf4), P = hex(0xffb3cf), hs = headset(D, { r: 0.012, h: 0.01, w: 0.022, th: 0.012, betas: [0, -0.12, -0.25, -0.38, -0.5, -0.62, -0.75, 0.15, 0.3, 0.45, 0.6, 0.75, 0.9] });
      strap(m, D.H, hs.path, 0.022, 0.012, hs.gap, P);
      for (var s = -1; s <= 1; s += 2) { var T = onBand(D, hs, 0.5 - s * 0.1, 0.004, -s * 0.15); m.ell(D.r * 0.18, D.r * 0.62, D.r * 0.1, W, function (p) { return T([p[0], p[1] + D.r * 0.55, p[2]]); }, { nu: 12, nv: 10 }); m.ell(D.r * 0.1, D.r * 0.46, D.r * 0.05, P, function (p) { return T([p[0], p[1] + D.r * 0.55, p[2] + D.r * 0.07]); }, { nu: 10, nv: 8 }); }
    } },
    chef_hat: { slot: 'head', name: '요리사 모자', emoji: '👨‍🍳', rarity: 1, bone: 'head', holes: true, make: function (m, D) {
      var W = hex(0xfdfdfb), y0 = D.top - D.r * 0.42;
      m.frus(D.r * 0.84, D.r * 0.84, D.r * 0.32, W, X([0, y0, D.cz]), { cap: false, nu: 26 });
      for (var k = 0; k < 6; k++) { var a = k / 6 * TAU; m.ell(D.r * 0.45, D.r * 0.42, D.r * 0.45, W, X([Math.cos(a) * D.r * 0.42, y0 + D.r * 0.62, D.cz + Math.sin(a) * D.r * 0.42]), { nu: 12, nv: 8 }); }
      m.ell(D.r * 0.5, D.r * 0.45, D.r * 0.5, W, X([0, y0 + D.r * 0.8, D.cz]), { nu: 14, nv: 9 });
    } },
    detective_hat: { slot: 'head', name: '탐정 모자', emoji: '🕵️', rarity: 2, bone: 'head', holes: true, make: function (m, D) {
      var y0 = D.top - D.r * 0.5, ck = function (u, v, P) { return (Math.floor(P[0] * 70 + 50) + Math.floor(P[1] * 70 + 50) + Math.floor(P[2] * 70 + 50)) % 2 ? hex(0xb08a5a) : hex(0x8a6a42); };
      m.ell(D.r * 0.98, D.r * 0.68, D.r * 1.0, ck, X([0, y0, D.cz]), { v1: Math.PI / 2, nu: 20, nv: 8 });
      m.ell(D.r * 0.5, 0.012, D.r * 0.42, ck, X([0, y0 + 0.01, D.cz + D.r * 0.92], [0.18, 0, 0]));
      m.ell(D.r * 0.5, 0.012, D.r * 0.42, ck, X([0, y0 + 0.01, D.cz - D.r * 0.92], [-0.18, 0, 0]));
      m.ell(0.018, 0.014, 0.018, hex(0x6a4a2a), X([0, y0 + D.r * 0.68, D.cz]), { nu: 8, nv: 5 });
    } },
    sailor_hat: { slot: 'head', name: '세일러 모자', emoji: '⚓', rarity: 1, bone: 'head', holes: true, make: function (m, D) {
      var W = hex(0xfbfbf8), N = hex(0x24407e), y0 = D.top - D.r * 0.3;
      m.frus(D.r * 0.82, D.r * 0.78, D.r * 0.26, W, X([0, y0, D.cz]), { nu: 26 });
      m.ell(D.r * 0.78, D.r * 0.08, D.r * 0.78, W, X([0, y0 + D.r * 0.26, D.cz]), { nu: 26, nv: 6 });
      m.frus(D.r * 0.83, D.r * 0.83, D.r * 0.08, N, X([0, y0 + 0.004, D.cz]), { cap: false, nu: 26 });
      m.flat(heartS(0.0014), N, X([0, y0 + D.r * 0.16, D.cz + D.r * 0.81]), { nu: 24 });
    } },
    bear_beanie: { slot: 'head', name: '곰돌이 털모자', emoji: '🧸', rarity: 1, bone: 'head', holes: true, make: function (m, D) {
      var B = hex(0xc0864e), B2 = hex(0xa06c3a), y0 = D.top - D.r * 0.62;
      m.ell(D.r * 1.02, D.r * 0.82, D.r * 1.03, B, X([0, y0, D.cz]), { v1: Math.PI / 2, nu: 22, nv: 9 });
      m.frus(D.r * 1.03, D.r * 1.03, D.r * 0.18, B2, X([0, y0 - 0.004, D.cz]), { cap: false, nu: 26 });
      for (var s = -1; s <= 1; s += 2) { m.ell(D.r * 0.26, D.r * 0.26, D.r * 0.12, B, X([s * D.r * 0.62, y0 + D.r * 0.72, D.cz - 0.01], [0, s * 0.3, 0]), { nu: 12, nv: 8 }); m.ell(D.r * 0.14, D.r * 0.14, D.r * 0.06, hex(0xf4c8a0), X([s * D.r * 0.62, y0 + D.r * 0.72, D.cz + D.r * 0.08 - 0.01], [0, s * 0.3, 0]), { nu: 10, nv: 6 }); }
    } },
    ninja_band: { slot: 'head', name: '닌자 머리띠', emoji: '🎌', rarity: 1, bone: 'head', make: function (m, D) {
      var Bl = hex(0x2b3fa0), path = bandOn(m, D, D.eye + D.r * 0.42, 0.034, 0.008, Bl);
      var f = hdAt(D, path(0.5), 0.012); m.box(0.04, 0.02, 0.004, 0.25, SILV, f.T);
      var bkk = hdAt(D, path(0), 0.01); for (var s = -1; s <= 1; s += 2) m.ribbon(function (t) { return [bkk.p[0] + s * 0.02 + s * 0.05 * t, bkk.p[1] - 0.09 * t, bkk.p[2] - 0.01 - 0.03 * t]; }, [0, 0, -1], 0.024, Bl, { nv: 8 });
    } },
    tiara: { slot: 'head', name: '반짝 티아라', emoji: '👸', rarity: 2, bone: 'head', make: function (m, D) {
      var H = D.H, y0 = D.top - D.r * 0.25, R = D.r * 0.66;
      m.surf(function (u, v) { var a = Math.PI * (0.15 + 0.7 * u), hh = (0.02 + 0.05 * Math.pow(Math.cos((u - 0.5) * Math.PI), 4) + 0.012 * Math.abs(Math.sin(u * Math.PI * 7))) * v; return [Math.cos(a) * R, y0 + hh, D.cz + Math.sin(a) * R * 1.02]; }, 30, 2, SILV, [0, y0, D.cz]);
      m.ell(0.016, 0.02, 0.008, hex(0xff5fa8), X([0, y0 + 0.04, D.cz + R * 1.02 + 0.004]), { nu: 10, nv: 6 });
      [-0.25, 0.25].forEach(function (d) { var a = Math.PI / 2 + d; m.ell(0.009, 0.009, 0.006, hex(0x7ad8ff), X([Math.cos(a) * R, y0 + 0.032, D.cz + Math.sin(a) * R * 1.02 + 0.004]), { nu: 8, nv: 5 }); });
    } },
    propeller_cap: { slot: 'head', name: '프로펠러 모자', emoji: '🚁', rarity: 2, bone: 'head', holes: true, make: function (m, D) {
      var y0 = D.top - D.r * 0.5, seg8 = function (u) { return [hex(0xff5a5a), hex(0xffd84f), hex(0x4fc3f7), hex(0x6bd16b)][Math.floor(u * 8) % 4]; };
      m.ell(D.r * 0.98, D.r * 0.66, D.r * 1.0, function (u) { return seg8(u); }, X([0, y0, D.cz]), { v1: Math.PI / 2, nu: 24, nv: 8 });
      m.ell(D.r * 0.6, 0.013, D.r * 0.5, hex(0x2c4a8c), X([0, y0 + 0.012, D.cz + D.r * 0.9], [0.12, 0, 0]));
      var t = [0, y0 + D.r * 0.66, D.cz]; m.frus(0.006, 0.006, 0.04, SILV, X(t), { nu: 6 });
      for (var s = -1; s <= 1; s += 2) m.ell(0.07, 0.006, 0.018, s > 0 ? hex(0xff5a5a) : hex(0x4fc3f7), X([s * 0.07, t[1] + 0.04, t[2]], [0.25 * s, 0.4, 0]), { nu: 10, nv: 4 });
      m.ell(0.01, 0.01, 0.01, hex(0xffd84f), X([0, t[1] + 0.045, t[2]]), { nu: 8, nv: 5 });
    } },
    unicorn_horn: { slot: 'head', name: '유니콘 뿔', emoji: '🦄', rarity: 2, bone: 'head', make: function (m, D) {
      var hs = headset(D, { r: 0.012, h: 0.01, w: 0.02, th: 0.012, betas: [0, -0.12, -0.25, -0.38, -0.5, -0.62, -0.75, 0.15, 0.3, 0.45, 0.6, 0.75, 0.9] }), T = onBand(D, hs, 0.5, 0.006, 0);
      strap(m, D.H, hs.path, 0.02, 0.012, hs.gap, hex(0xffb3dc));
      m.frus(D.r * 0.2, 0.004, D.r * 0.9, function (u, v, P) { return Math.sin(v * 22 + u * TAU) > 0 ? hex(0xfff4c0) : hex(0xffc8e8); }, function (p) { return T([p[0], p[1], p[2]]); }, { nu: 14, nv: 12 });
      for (var s = -1; s <= 1; s += 2) { var T2 = onBand(D, hs, 0.5 - s * 0.16, 0.004, 0); for (var q = 0; q < 5; q++) { var b = q / 5 * TAU; m.ell(0.012, 0.012, 0.007, q % 2 ? hex(0xb9a6ff) : hex(0xff9ccc), function (p) { return T2([p[0] + Math.cos(b) * 0.013, p[1] + Math.sin(b) * 0.013 + 0.01, p[2]]); }, { nu: 6, nv: 4 }); } }
    } },
    devil_horns: { slot: 'head', name: '악마둥이 뿔', emoji: '😈', rarity: 2, bone: 'head', make: function (m, D) {
      var Rd = hex(0xe8364f), hs = headset(D, { r: 0.012, h: 0.01, w: 0.02, th: 0.012, betas: [0, -0.12, -0.25, -0.38, -0.5, -0.62, -0.75, 0.15, 0.3, 0.45, 0.6, 0.75, 0.9] });
      strap(m, D.H, hs.path, 0.02, 0.012, hs.gap, hex(0x3a2440));
      for (var s = -1; s <= 1; s += 2) { var T = onBand(D, hs, 0.5 - s * 0.12, 0.004, -s * 0.5); m.tube(function (t) { return T([s * -0.03 * t * t, D.r * 0.42 * t, 0]); }, function (t) { return D.r * 0.13 * (1 - t) + 0.003; }, Rd, { nv: 10 }); }
    } },
    star_pin: { slot: 'head', name: '별 머리핀', emoji: '🌠', rarity: 1, bone: 'head', make: function (m, D) {
      var cols = [hex(0xffd84f), hex(0xff8ac0), hex(0x7ad8ff)];
      [[0.25, 0.5, 0.03], [0.42, 0.35, 0.024], [0.18, 0.75, 0.02]].forEach(function (q, k) { var f = hdAt(D, [q[0], q[1]], 0.016); m.flat(starS(q[2], 0.45), cols[k], f.T, { nu: 20 }); });
    } },
    frog_hat: { slot: 'head', name: '개구리 모자', emoji: '🐸', rarity: 1, bone: 'head', holes: true, make: function (m, D) {
      var G = hex(0x7ccf5c), y0 = D.top - D.r * 0.6;
      m.ell(D.r * 1.02, D.r * 0.8, D.r * 1.03, G, X([0, y0, D.cz]), { v1: Math.PI / 2, nu: 22, nv: 9 });
      for (var s = -1; s <= 1; s += 2) { var c = [s * D.r * 0.4, y0 + D.r * 0.82, D.cz + D.r * 0.3]; m.ell(D.r * 0.24, D.r * 0.22, D.r * 0.22, G, X(c), { nu: 12, nv: 8 }); m.ell(D.r * 0.16, D.r * 0.16, D.r * 0.08, C.white, X([c[0], c[1] + 0.005, c[2] + D.r * 0.17]), { nu: 10, nv: 6 }); m.ell(D.r * 0.08, D.r * 0.09, D.r * 0.05, hex(0x222222), X([c[0], c[1] + 0.005, c[2] + D.r * 0.22]), { nu: 8, nv: 5 }); }
    } },
    pilot_goggles_hat: { slot: 'head', name: '탐험가 모자', emoji: '🧭', rarity: 2, bone: 'head', holes: true, make: function (m, D) {
      var K = hex(0xd8c08a), K2 = hex(0x8a5a32), y0 = D.top - D.r * 0.48;
      m.ell(D.r * 1.45, 0.016, D.r * 1.45, K, X([0, y0, D.cz]), { nu: 28 });
      m.ell(D.r * 0.84, D.r * 0.62, D.r * 0.86, K, X([0, y0, D.cz]), { v1: Math.PI / 2, nu: 22, nv: 8 });
      m.frus(D.r * 0.86, D.r * 0.84, D.r * 0.13, K2, X([0, y0 + 0.004, D.cz]), { cap: false, nu: 26 });
      m.flat(starS(0.022, 0.45), C.gold, X([0, y0 + D.r * 0.07, D.cz + D.r * 0.87]), { nu: 20 });
    } },

    // ---------- 안경·얼굴 ----------
    butterfly_mask: { slot: 'face', name: '나비 가면', emoji: '🦋', rarity: 2, bone: 'head', make: function (m, D) {
      var P = hex(0xb86bff), P2 = hex(0xff8ac0), y = D.eye + 0.004;
      for (var s = -1; s <= 1; s += 2) { var x = s * D.ex, z = D.eyeZ(D.ex) + 0.006; m.ell(D.r * 0.32, D.r * 0.24, 0.006, P, X([x, y + D.r * 0.05, z], [0, s * 0.42, s * 0.3]), { nu: 18, nv: 6 }); m.ell(D.r * 0.14, D.r * 0.1, 0.007, hex(0x2a1e3a), X([x, y, z + 0.004], [0, s * 0.3, 0]), { nu: 14, nv: 5 }); sparkle(m, [x + s * D.r * 0.22, y + D.r * 0.2, z + 0.008], 0.012, P2); }
      eyeLegs(m, D, D.ex + D.r * 0.26, 0.01, 0.007, P);
    } },
    sport_shades: { slot: 'face', name: '스포츠 고글', emoji: '🥽', rarity: 1, bone: 'head', make: function (m, D) {
      var y = D.eye + 0.004, z = D.eyeZ(0) + 0.02, R = D.r * 0.95;
      m.surf(function (u, v) { var a = Math.PI * (0.22 + 0.56 * u), hh = (v - 0.5) * D.r * 0.34 * (1 - 0.25 * Math.abs(u - 0.5)); if (D.noseT) hh += (1 - v) * Math.max(0, D.noseT + 0.008 - (y - D.r * 0.17)) * Math.exp(-Math.pow(Math.cos(a) * R * 0.85 / 0.045, 2)); return [Math.cos(a) * R * 0.85, y + hh, z - R * 0.62 + Math.sin(a) * R * 0.62]; }, 24, 3, function (u) { return mix(hex(0xff6a3a), hex(0x8a3aff), u); }, [0, y, D.cz]);
      eyeLegs(m, D, R * 0.66, 0.006, 0.01, hex(0x23262e));
    } },
    clown_nose: { slot: 'face', name: '빨간 코', emoji: '🔴', rarity: 1, bone: 'head', make: function (m, D) {
      var N = D.nosP, r = D.r * 0.17, y = N ? N[0] : D.eye - D.r * 0.22, z = N ? N[1] + r * 0.35 : D.eyeZ(0) + r * 0.7;   // 진짜 코 위에
      m.ell(r, r, r, hex(0xff3b3b), X([0, y, z]), { nu: 16, nv: 10 }); m.ell(r * 0.3, r * 0.22, r * 0.2, hex(0xffc0c0), X([-r * 0.35, y + r * 0.45, z + r * 0.8]), { nu: 8, nv: 5 });
    } },
    big_frames: { slot: 'face', name: '왕 뿔테 안경', emoji: '🤓', rarity: 1, bone: 'head', make: function (m, D) {
      lensPair(m, D, D.r * 0.27, hex(0x2a2a2a), hex(0xe8f2ff), { th: 0.014 });
    } },
    // 마스크(2026-12-22 선생님: "미세먼지가 심해서 다들 강제로 마스크를 … 마스크도 하나의 도구로"): 코·입을 덮는 흰 마스크 + 머리 뒤로 두르는 끈.
    // 잰 머리 겉면(H)을 따라 뜨고, 원래 모습은 주둥이 공(D.muz)까지 덮음. 광장 미세먼지 날씨에는 모두 이것을 씀(plaza_weather.js)
    dust_mask: { slot: 'face', name: '마스크', emoji: '😷', rarity: 1, bone: 'head', make: function (m, D) {
      var H = D.H, c = H.c, MZ = D.muz;
      function hitMuz(d) {   // 머리 가운데에서 d 방향으로 주둥이 공 겉면까지(안 맞으면 0)
        var best = 0;
        (MZ || []).forEach(function (E) {   // 주둥이·코 공 여러 개 [x, y, z, rx, ry, rz]
          var ox = (c[0] - E[0]) / E[3], oy = (c[1] - E[1]) / E[4], oz = (c[2] - E[2]) / E[5], dx = d[0] / E[3], dy = d[1] / E[4], dz = d[2] / E[5];
          var a = dx * dx + dy * dy + dz * dz, b = 2 * (ox * dx + oy * dy + oz * dz), q = ox * ox + oy * oy + oz * oz - 1, k = b * b - 4 * a * q;
          if (k >= 0) best = Math.max(best, (-b + Math.sqrt(k)) / (2 * a));
        });
        return best;
      }
      function Rm(el, az) { var d = H.dir(el, az); return Math.max(H.R(d), hitMuz(d)); }
      function Rs(el, az) { var b = 0; for (var i = -1; i <= 1; i++) for (var j = -1; j <= 1; j++) b = Math.max(b, Rm(el + i * 0.07, az + j * 0.09)); return b; }   // 이웃 중 큰 값(주둥이 가장자리에서 마스크가 얼굴 속으로 안 들어가게)
      // 높이(y)로 위·아래 끝을 정함: 높이각만 쓰면 주둥이가 긴 동물(여우)은 겉면이 멀어서 마스크가 턱 밑으로 내려갔다
      function elAt(ty, az) { var el = 0; for (var k = 0; k < 6; k++) el = Math.max(-0.68, Math.asin(Math.max(-0.99, Math.min(0.99, (ty - c[1]) / Rs(el, az))))); return el; }
      var yT = D.eye - D.r * 0.12, yB = yT - D.r * 0.66, A = 1.2;
      var W = hex(0xf4f8fc), P = hex(0xd3dfec), E = hex(0xb9d0ea);
      var NU = 22, NV = 9, G = [], TB = [];   // 겉면 거리를 미리 재 둠(surf가 같은 점을 여러 번 물음)
      for (var i = 0; i <= NU; i++) { var u0 = i / NU, az0 = Math.PI / 2 + (u0 - 0.5) * 2 * A, q = Math.pow(2 * u0 - 1, 2), nb = 0.2 * Math.exp(-Math.pow((u0 - 0.5) * 2 * A / 0.34, 2));   // nb: 가운데는 콧등까지 올려 코를 덮음(2026-12-22)
        TB.push([elAt(yT + D.r * (nb - 0.12 * q), az0), elAt(yB + D.r * 0.08 * q, az0)]); }
      for (var j = 0; j <= NV; j++) for (i = 0; i <= NU; i++) { var u = i / NU, v = j / NV, az = Math.PI / 2 + (u - 0.5) * 2 * A, el = TB[i][0] + v * (TB[i][1] - TB[i][0]); G.push([el, az, Rs(el, az)]); }
      m.surf(function (u, v) {
        var i = Math.round(u * NU), j = Math.round(v * NV), g = G[j * (NU + 1) + i], d = H.dir(g[0], g[1]), r = g[2] + 0.011 + 0.014 * Math.sin(Math.PI * u) * Math.sin(Math.PI * v);
        return [c[0] + d[0] * r, c[1] + d[1] * r, c[2] + d[2] * r];
      }, NU, NV, function (u, v) { return v < 0.09 || v > 0.92 || u < 0.05 || u > 0.95 ? E : Math.abs(v - 0.36) < 0.05 || Math.abs(v - 0.64) < 0.05 ? P : W; }, c);
      // 끈: 마스크 양옆에서 머리 뒤로
      var elS = (TB[0][0] + TB[0][1]) / 2, a0 = Math.PI / 2 + A * 0.98, a1 = Math.PI / 2 - A * 0.98 + TAU;
      strap(m, H, function (u) { return [elS, a0 + (a1 - a0) * u]; }, 0.016, 0.007, 0.004, hex(0xcfdbe8), { nu: 30, nv: 6 });
    } },
    hero_mask: { slot: 'face', name: '히어로 가면', emoji: '🦹', rarity: 2, bone: 'head', make: function (m, D) {
      var R = hex(0xe8364f), y = D.eye + 0.004, z = D.eyeZ(0) + 0.008;
      m.surf(function (u, v) { var x = (u - 0.5) * D.r * 1.6, ax = Math.abs(x), hh = (v - 0.5) * D.r * (0.42 - 0.14 * Math.pow(ax / (D.r * 0.8), 2)); if (D.noseT) hh += (1 - v) * Math.max(0, D.noseT + 0.006 - (y - D.r * 0.2)) * Math.exp(-Math.pow(x / 0.045, 2)); return [x, y + hh, D.eyeZ(ax) + 0.01]; }, 30, 3, R, [0, y, D.cz]);
      for (var s = -1; s <= 1; s += 2) m.ell(D.r * 0.12, D.r * 0.09, 0.004, hex(0xfafafa), X([s * D.ex, y, D.eyeZ(D.ex) + 0.01], [0, s * 0.25, 0]), { nu: 14, nv: 5 });
      eyeLegs(m, D, D.r * 0.76, 0.004, 0.009, R, { back: 1 });
    } },

    // ---------- 목 ----------
    bead_necklace: { slot: 'neck', name: '구슬 목걸이', emoji: '📿', rarity: 1, bone: 'chest', make: function (m, D) {
      var cols = [0xff6fa8, 0xffd84f, 0x7ad8ff, 0xb9a6ff, 0x8be08a].map(hex);
      hangRope(m, D, 0.05, 2.4, 0.0045, 0.0045, hex(0xf4ece0));
      hangSpots(D, 0.05, 2.4, 0.01, -0.0275).forEach(function (H, k) { m.ell(0.0135, 0.0135, 0.0135, cols[k % 5], X(H.p), { nu: 10, nv: 7 }); });
    } },
    heart_locket: { slot: 'neck', name: '하트 목걸이', emoji: '💗', rarity: 2, bone: 'chest', make: function (m, D) {
      hangRope(m, D, 0.055, 4, 0.0055, 0.005, SILV); pendant(m, D, 0.085, function (p) { m.flat(heartS(0.0019), hex(0xff4f7e), X(p), { nu: 30 }); m.flat(heartS(0.0022), SILV, X([p[0], p[1], p[2] - 0.004]), { nu: 30 }); sparkle(m, [p[0] + 0.015, p[1] + 0.012, p[2] + 0.004], 0.008); });
    } },
    whistle: { slot: 'neck', name: '호루라기', emoji: '📯', rarity: 1, bone: 'chest', make: function (m, D) {
      hangRope(m, D, 0.07, 5, 0.008, 0.005, hex(0xff5a5a)); pendant(m, D, 0.095, function (p) { m.frus(0.014, 0.014, 0.05, SILV, X([p[0] + 0.02, p[1], p[2] + 0.006], [0, 0, Math.PI / 2]), { nu: 12 }); m.ell(0.02, 0.02, 0.018, SILV, X([p[0] - 0.012, p[1] - 0.004, p[2] + 0.006]), { nu: 12, nv: 8 }); });
    } },
    camera_neck: { slot: 'neck', name: '사진기', emoji: '📷', rarity: 2, bone: 'chest', make: function (m, D) {
      hangRope(m, D, 0.075, 4, 0.009, 0.005, hex(0x3a2a20)); pendant(m, D, 0.115, function (p) { var c = [p[0], p[1], p[2] + 0.018]; m.box(0.05, 0.032, 0.018, 0.3, hex(0x2a2e38), X(c)); m.frus(0.02, 0.02, 0.022, hex(0x1a1c22), X([c[0], c[1], c[2] + 0.016], [Math.PI / 2, 0, 0]), { nu: 16 }); m.ell(0.014, 0.014, 0.004, hex(0x6ab8ff), X([c[0], c[1], c[2] + 0.04]), { nu: 12, nv: 4 }); m.box(0.01, 0.006, 0.006, 0.4, hex(0xff5a5a), X([c[0] + 0.035, c[1] + 0.034, c[2]])); });
    } },
    towel_scarf: { slot: 'neck', name: '노란 목도리', emoji: '🧣', rarity: 1, bone: 'chest', make: function (m, D) {
      var Y = hex(0xffc93a), Y2 = hex(0xe8a51a), r = neckRing(m, D, 0.036, [Y, Y2, Y, Y2, Y, Y2, Y, Y2]);
      scarfTail(m, D, r.Rx * 0.42, 0.13, 0.05, [Y, Y2, Y, Y2, Y], { fringe: Y2 });
    } },
    star_bowtie: { slot: 'neck', name: '별 나비넥타이', emoji: '🎀', rarity: 1, bone: 'chest', make: function (m, D) {
      var B = hex(0x3c7bf0), f = D.NK.front(D.ny - 0.03, 0.018), y = f[1], z = f[2];
      hangRope(m, D, 0.018, 2, 0.013, 0.007, hex(0x2a5cc0));
      for (var s = -1; s <= 1; s += 2) m.frus(0.012, 0.05, 0.07, B, X([s * 0.008, y, z], [0, 0, -s * Math.PI / 2], [1, 1, 0.45]));
      m.ell(0.018, 0.02, 0.014, hex(0x2a5cc0), X([0, y, z + 0.003]), { nu: 10, nv: 6 });
      m.flat(starS(0.022, 0.45), C.yellow, X([0, y, z + 0.02]), { nu: 20 });
    } },

    // ---------- 등 ----------
    bear_backpack: { slot: 'back', name: '곰돌이 가방', emoji: '🧸', rarity: 1, bone: 'chest', make: function (m, D) {
      var k = bk(D), B = hex(0xc0864e), y = D.ch - 0.01, z = D.bz - 0.05 * k;
      m.ell(0.12 * k, 0.12 * k, 0.06 * k, B, X([0, y, z]), { nu: 18, nv: 10 });
      for (var s = -1; s <= 1; s += 2) { m.ell(0.04 * k, 0.04 * k, 0.025 * k, B, X([s * 0.085 * k, y + 0.1 * k, z]), { nu: 10, nv: 6 }); m.ell(0.012, 0.012, 0.006, hex(0x222222), X([s * 0.035 * k, y + 0.03 * k, z - 0.058 * k]), { nu: 6, nv: 4 }); }
      m.ell(0.04 * k, 0.03 * k, 0.02 * k, hex(0xf4d6b0), X([0, y - 0.015 * k, z - 0.055 * k]), { nu: 10, nv: 6 }); m.ell(0.012, 0.009, 0.006, hex(0x222222), X([0, y - 0.005 * k, z - 0.075 * k]), { nu: 6, nv: 4 });
      for (var s2 = -1; s2 <= 1; s2 += 2) { overStrap(m, D, s2, 0.095 * k, 0.014, hex(0xa06c3a)); }
    } },
    fairy_wings: { slot: 'back', name: '요정 날개', emoji: '🧚', rarity: 2, bone: 'chest', make: function (m, D) {
      var y = D.ch + 0.04, z = D.bz - 0.03, col = function (u, v) { return mix(hex(0xc8f0ff), hex(0xffc8f0), v); };
      for (var s = -1; s <= 1; s += 2) { m.ell(0.1, 0.13, 0.008, col, X([s * 0.11, y + 0.07, z - 0.02], [-0.2, s * 0.3, -s * 0.6]), { nu: 16, nv: 8 }); m.ell(0.07, 0.09, 0.008, col, X([s * 0.09, y - 0.06, z - 0.02], [-0.2, s * 0.3, -s * 2.2]), { nu: 14, nv: 8 }); sparkle(m, [s * 0.16, y + 0.12, z - 0.03], 0.014); }
    } },
    bat_wings: { slot: 'back', name: '박쥐 날개', emoji: '🦇', rarity: 2, bone: 'chest', make: function (m, D) {
      var y = D.ch + 0.06, z = D.bz - 0.03, K = hex(0x3a2a52), K2 = hex(0x5a3a7a);
      for (var s = -1; s <= 1; s += 2) { m.seg([s * 0.05, y, z], [s * 0.3, y + 0.12, z - 0.04], 0.01, K); m.surf(function (u, v) { var x = s * (0.05 + 0.25 * u), sc = 1 - 0.35 * Math.abs(Math.sin(u * Math.PI * 3)); return [x, y + 0.12 * u - v * 0.16 * (1 - u * 0.5) * sc, z - 0.035 * u - 0.01]; }, 18, 5, K2, [s * 0.15, y - 0.05, z + 0.2]); }
    } },
    quiver: { slot: 'back', name: '화살통', emoji: '🏹', rarity: 2, bone: 'chest', make: function (m, D) {
      var k = bk(D), T = X([0.03, D.ch - 0.02, D.bz - 0.04 * k], [0.1, 0, -0.45]);
      m.frus(0.04 * k, 0.045 * k, 0.24 * k, hex(0x8a5a32), T, { nu: 14 });
      m.frus(0.046 * k, 0.046 * k, 0.03 * k, C.gold, function (p) { return T([p[0], p[1] + 0.2 * k, p[2]]); }, { cap: false, nu: 14 });
      for (var q = 0; q < 3; q++) { var dx = (q - 1) * 0.02; m.seg(T([dx, 0.2 * k, 0]), T([dx, 0.32 * k, 0.005 * q]), 0.004, hex(0xe8d8b8), { nu: 5 }); m.frus(0.012, 0.001, 0.03, [hex(0xff5a5a), hex(0x4fc3f7), hex(0xffd84f)][q], function (p) { return T([p[0] + dx, p[1] + 0.32 * k, p[2] * 0.3 + 0.005 * q]); }, { nu: 4 }); }
    } },
    skateboard_back: { slot: 'back', name: '스케이트보드', emoji: '🛹', rarity: 2, bone: 'chest', make: function (m, D) {
      var k = bk(D), T = X([0, D.ch - 0.03, D.bz - 0.035], [0, 0, 0.35]);
      m.box(0.055 * k, 0.2 * k, 0.008, 0.6, function (u, v, P) { return Math.sin(P[1] * 60 + P[0] * 40) > 0 ? hex(0xff5a8a) : hex(0x7a4af0); }, T);
      for (var a = -1; a <= 1; a += 2) for (var b = -1; b <= 1; b += 2) m.ell(0.016, 0.016, 0.012, hex(0xffe066), function (p) { return T([p[0] + a * 0.04 * k, p[1] + b * 0.14 * k, p[2] - 0.02]); }, { nu: 10, nv: 6 });
    } },
    bee_wings: { slot: 'back', name: '꿀벌 날개', emoji: '🐝', rarity: 1, bone: 'chest', make: function (m, D) {
      var y = D.ch + 0.05, z = D.bz - 0.025, col = hex(0xeaf6ff);
      for (var s = -1; s <= 1; s += 2) { m.ell(0.07, 0.1, 0.006, col, X([s * 0.08, y + 0.04, z], [-0.2, s * 0.3, -s * 0.8]), { nu: 14, nv: 8 }); m.ell(0.05, 0.07, 0.006, col, X([s * 0.07, y - 0.04, z], [-0.2, s * 0.3, -s * 2.0]), { nu: 12, nv: 7 }); }
    } },
    kite_back: { slot: 'back', name: '방패연', emoji: '🎏', rarity: 2, bone: 'chest', make: function (m, D) {
      var k = bk(D), T = X([0, D.ch + 0.04, D.bz - 0.03], [0, 0, 0]), W = 0.11 * k, Hh = 0.14 * k;
      m.box(W, Hh, 0.005, 0.15, function (u, v, P) { var x = P[0], y = P[1] - (D.ch + 0.04); return Math.hypot(x, y) < 0.035 * k ? hex(0xffffff) : y > 0 ? hex(0xe8364f) : hex(0x2f55c8); }, T);
      m.ell(0.035 * k, 0.035 * k, 0.004, hex(0xffd84f), X([0, D.ch + 0.04, D.bz - 0.038]), { nu: 18, nv: 4 });
    } },

    // ---------- 손 ----------
    donut: { slot: 'hand', name: '딸기 도넛', emoji: '🍩', rarity: 1, bone: 'hand_R', make: function (m, D) {
      var h = D.hand, c = [h[0], h[1] + 0.06, h[2] + 0.02];
      m.ring(0.045, 0.045, 0.022, function (u, v, P, n) { return n && n[2] > 0.1 ? (Math.sin(u * 60) * Math.sin(v * 9) > 0.7 ? [hex(0xffffff), hex(0x7ad8ff), hex(0xffd84f)][Math.floor(u * 30) % 3] : hex(0xff8ac0)) : hex(0xd8a05a); }, X(c, [Math.PI / 2, 0, 0]), { nu: 28, nv: 12 });
    } },
    baseball_bat: { slot: 'hand', name: '야구 방망이', emoji: '⚾', rarity: 1, bone: 'hand_R', make: function (m, D) {
      var h = D.hand; m.frus(0.012, 0.03, 0.26, hex(0xd8a86a), X([h[0], h[1] - 0.04, h[2] + 0.01], [0, 0, 0.15]), { nu: 14 }); m.ell(0.018, 0.008, 0.018, hex(0xd8a86a), X([h[0], h[1] - 0.045, h[2] + 0.01]), { nu: 10, nv: 4 }); m.frus(0.0135, 0.0135, 0.05, hex(0x2a2a2a), X([h[0], h[1] - 0.03, h[2] + 0.01], [0, 0, 0.15]), { cap: false, nu: 12 });
    } },
    racket: { slot: 'hand', name: '배드민턴 라켓', emoji: '🏸', rarity: 1, bone: 'hand_R', make: function (m, D) {
      var h = D.hand, c = [h[0], h[1] + 0.2, h[2] + 0.01]; m.seg([h[0], h[1] - 0.03, h[2] + 0.01], [c[0], c[1] - 0.06, c[2]], 0.006, hex(0x4fc3f7)); m.ring(0.04, 0.055, 0.005, hex(0x4fc3f7), X(c, [Math.PI / 2, 0, 0]), { nu: 26, nv: 5 });
      m.ell(0.038, 0.053, 0.002, function (u, v, P) { return Math.abs(Math.sin(P[0] * 260)) < 0.25 || Math.abs(Math.sin(P[1] * 260)) < 0.25 ? hex(0xffffff) : hex(0xcfe8ff); }, X(c), { nu: 20, nv: 6 });
    } },
    folding_fan: { slot: 'hand', name: '부채', emoji: '🎐', rarity: 1, bone: 'hand_R', make: function (m, D) {
      var h = D.hand, c = [h[0], h[1] - 0.01, h[2] + 0.02];
      m.surf(function (u, v) { var a = Math.PI * (0.2 + 0.6 * u), r = 0.04 + 0.12 * v; return [c[0] + Math.cos(a) * r, c[1] + Math.sin(a) * r, c[2] + 0.004 * Math.sin(u * 40)]; }, 24, 3, function (u, v) { return v > 0.75 ? hex(0xe8364f) : Math.floor(u * 12) % 2 ? hex(0xfff3e0) : hex(0xffe0c8); }, [c[0], c[1] + 0.08, c[2] - 0.05]);
      m.seg([c[0], c[1] - 0.02, c[2]], [c[0], c[1] + 0.04, c[2]], 0.006, hex(0x8a5a32), { nu: 6 });
    } },
    bouquet: { slot: 'hand', name: '꽃다발', emoji: '💐', rarity: 2, bone: 'hand_R', make: function (m, D) {
      var h = D.hand, c = [h[0], h[1] + 0.02, h[2] + 0.02];
      m.frus(0.01, 0.05, 0.1, hex(0xfff0f6), X(c), { nu: 14, cap: false });
      [[0, 0.13, 0, 0xff5a8a], [0.03, 0.12, 0.01, 0xffd84f], [-0.03, 0.12, 0.01, 0xb9a6ff], [0.015, 0.14, -0.025, 0xffffff], [-0.015, 0.11, 0.03, 0xff8a3a]].forEach(function (q) { var p = [c[0] + q[0], c[1] + q[1], c[2] + q[2]]; for (var j = 0; j < 5; j++) { var b = j / 5 * TAU; m.ell(0.014, 0.014, 0.009, hex(q[3]), X([p[0] + Math.cos(b) * 0.013, p[1] + 0.006, p[2] + Math.sin(b) * 0.013]), { nu: 6, nv: 4 }); } m.ell(0.008, 0.008, 0.008, C.yellow, X([p[0], p[1] + 0.012, p[2]]), { nu: 6, nv: 4 }); });
      m.ell(0.025, 0.02, 0.012, hex(0xff5a8a), X([c[0], c[1] + 0.03, c[2] + 0.04]), { nu: 10, nv: 6 });
    } },
    giant_pencil: { slot: 'hand', name: '왕 연필', emoji: '✏️', rarity: 1, bone: 'hand_R', make: function (m, D) {
      var h = D.hand, T = X([h[0], h[1] - 0.05, h[2] + 0.012], [0, 0, 0.12]);
      m.frus(0.016, 0.016, 0.22, function (u) { return Math.floor(u * 6) % 2 ? hex(0xffc93a) : hex(0xffd84f); }, T, { nu: 6 });
      m.frus(0.016, 0.002, 0.05, function (u, v) { return v > 0.6 ? hex(0x333333) : hex(0xf2c89a); }, function (p) { return T([p[0], p[1] + 0.22, p[2]]); }, { nu: 6, nv: 4 });
      m.frus(0.017, 0.017, 0.03, hex(0xff8ab0), function (p) { return T([p[0], p[1] - 0.03, p[2]]); }, { nu: 10 });
    } },
    teddy: { slot: 'hand', name: '곰 인형', emoji: '🧸', rarity: 2, bone: 'hand_R', make: function (m, D) {
      var h = D.hand, B = hex(0xd8a06a), c = [h[0], h[1] + 0.02, h[2] + 0.04];
      m.ell(0.05, 0.06, 0.045, B, X(c), { nu: 14, nv: 9 }); m.ell(0.045, 0.042, 0.04, B, X([c[0], c[1] + 0.085, c[2]]), { nu: 14, nv: 9 });
      for (var s = -1; s <= 1; s += 2) { m.ell(0.017, 0.017, 0.01, B, X([c[0] + s * 0.035, c[1] + 0.12, c[2]]), { nu: 8, nv: 5 }); m.ell(0.006, 0.006, 0.004, hex(0x222222), X([c[0] + s * 0.016, c[1] + 0.092, c[2] + 0.04]), { nu: 6, nv: 4 }); m.ell(0.018, 0.026, 0.016, B, X([c[0] + s * 0.05, c[1] + 0.01, c[2] + 0.01], [0, 0, s * 0.6]), { nu: 8, nv: 5 }); }
      m.ell(0.016, 0.012, 0.01, hex(0xf4d6b0), X([c[0], c[1] + 0.075, c[2] + 0.04]), { nu: 8, nv: 5 }); m.flat(heartS(0.0011), hex(0xff5a8a), X([c[0], c[1] + 0.005, c[2] + 0.046]), { nu: 20 });
    } },
    basketball: { slot: 'hand', name: '농구공', emoji: '🏀', rarity: 1, bone: 'hand_R', make: function (m, D) {
      var h = D.hand, c = [h[0], h[1] + 0.06, h[2] + 0.03];
      m.ell(0.06, 0.06, 0.06, function (u, v, P) { var x = P[0] - c[0], y = P[1] - c[1], z = P[2] - c[2]; return Math.abs(x) < 0.003 || Math.abs(y) < 0.003 || Math.abs(Math.hypot(x, z) - 0.042) < 0.003 ? hex(0x2a1a10) : hex(0xff7a2a); }, X(c), { nu: 22, nv: 14 });
    } },
    story_book: { slot: 'hand', name: '동화책', emoji: '📖', rarity: 1, bone: 'hand_R', make: function (m, D) {
      var h = D.hand, c = [h[0], h[1] + 0.05, h[2] + 0.03];
      m.box(0.055, 0.075, 0.016, 0.15, hex(0x5a8af0), X(c)); m.box(0.052, 0.072, 0.013, 0.15, hex(0xfffaf0), X([c[0] + 0.004, c[1], c[2]]));
      m.flat(starS(0.02, 0.45), C.yellow, X([c[0], c[1] + 0.01, c[2] + 0.018]), { nu: 20 });
    } },
    heart_balloon: { slot: 'hand', name: '하트 풍선', emoji: '💝', rarity: 1, bone: 'hand_R', hs: 1.1, make: function (m, D) {
      var h = D.hand, b = [h[0] - 0.05, D.top + 0.18, h[2] - 0.05];
      m.seg([h[0], h[1], h[2]], [b[0], b[1] - 0.1, b[2]], 0.003, hex(0xf4f4f4), { nu: 4 });
      m.surf(function (u, v) { var s = heartS(0.0055)(u), k = Math.sin(v * Math.PI); return [b[0] + s[0] * (0.25 + 0.75 * k), b[1] + s[1] * (0.25 + 0.75 * k) + 0.01, b[2] + Math.cos(v * Math.PI) * 0.05]; }, 32, 10, hex(0xff3b6a), b);
      m.ell(0.02, 0.03, 0.008, hex(0xffc0d0), X([b[0] - 0.035, b[1] + 0.04, b[2] + 0.05]), { nu: 8, nv: 5 });
    } },
    pizza_slice: { slot: 'hand', name: '피자 한 조각', emoji: '🍕', rarity: 1, bone: 'hand_R', make: function (m, D) {
      var h = D.hand, c = [h[0], h[1] + 0.02, h[2] + 0.03];
      m.surf(function (u, v) { var a = Math.PI * (0.42 + 0.16 * u), r = 0.14 * v; return [c[0] + Math.cos(a) * r, c[1] + Math.sin(a) * r, c[2]]; }, 10, 6, function (u, v, P) { return v > 0.88 ? hex(0xd8903a) : hex(0xffd23a); }, [c[0], c[1] + 0.07, c[2] - 0.05]);
      [[0, 0.06], [0.012, 0.1], [-0.012, 0.09]].forEach(function (q) { m.ell(0.012, 0.012, 0.004, hex(0xd8364a), X([c[0] + q[0], c[1] + q[1], c[2] + 0.004]), { nu: 10, nv: 4 }); });
    } },
    glow_sword: { slot: 'hand', name: '빛나는 검', emoji: '🗡️', rarity: 2, bone: 'hand_R', make: function (m, D) {
      var h = D.hand; m.frus(0.012, 0.012, 0.06, SILV, X([h[0], h[1] - 0.03, h[2] + 0.012]), { nu: 10 }); m.frus(0.012, 0.012, 0.22, hex(0x8ff0ff), X([h[0], h[1] + 0.03, h[2] + 0.012]), { nu: 12 }); m.frus(0.006, 0.006, 0.225, hex(0xffffff), X([h[0], h[1] + 0.03, h[2] + 0.014]), { nu: 8 }); m.ell(0.012, 0.01, 0.012, hex(0x8ff0ff), X([h[0], h[1] + 0.25, h[2] + 0.012]), { nu: 10, nv: 5 });
    } },
    watering_can: { slot: 'hand', name: '물뿌리개', emoji: '🚿', rarity: 1, bone: 'hand_R', make: function (m, D) {
      var h = D.hand, c = [h[0], h[1] - 0.04, h[2] + 0.03], G = hex(0x6bd16b);
      m.frus(0.045, 0.04, 0.07, G, X(c), { nu: 16 }); m.seg([c[0] + 0.035, c[1] + 0.02, c[2]], [c[0] + 0.1, c[1] + 0.09, c[2]], 0.008, G); m.frus(0.006, 0.018, 0.02, G, X([c[0] + 0.1, c[1] + 0.09, c[2]], [0, 0, -0.8]), { nu: 10 });
      m.ring(0.02, 0.025, 0.005, G, X([c[0] - 0.035, c[1] + 0.06, c[2]], [0, Math.PI / 2, 0]), { nu: 16 });
    } },

    // ---------- 윗옷(몸에 입는 껍데기) ----------
    plaid_shirt: { slot: 'top', name: '체크 셔츠', emoji: '👔', rarity: 1, bone: 'chest', make: function (m, D, S) {
      var R = hex(0xd8404a), R2 = hex(0x9a2a34), Kk = hex(0x2a2a34), sx = { s: function (I) { return I[CX] + I[CZ] * 0.3; }, w: 0.028 }, sy = stripeY(0.028);
      m.shell({ cover: coverTop(S, { sleeve: 1.8 }), off: 0.01, cuts: [sx, sy], paint: function (I) { var a = Math.floor(sx.s(I) / 0.028) & 1, b = sy.band(I) & 1; return a && b ? Kk : a || b ? R2 : R; }, rim: Kk });
      buttons(m, S, 4, S.neckY - 0.04, S.hipY + 0.03, 0.009, C.white, 0.006);
    } },
    star_tee: { slot: 'top', name: '별 티셔츠', emoji: '⭐', rarity: 1, bone: 'chest', make: function (m, D, S) {
      var B = hex(0x3a6ae0), Y = hex(0xffd84f), yc = S.chestY - 0.01, st = starS(0.05, 0.45);
      m.shell({ cover: coverTop(S, { sleeve: 0.62 }), off: 0.009, cuts: [], paint: function () { return B; }, rim: hex(0x2a4ab0) });
      decal(m, S, 0, yc, st, Y, 0.013, 40);
    } },
    santa_coat: { slot: 'top', name: '산타 옷', emoji: '🎅', rarity: 2, bone: 'chest', make: function (m, D, S) {
      var R = hex(0xd8303a), W = hex(0xfdfdf8), K = hex(0x2a2a2a), hem = S.hipY + 0.004;
      var band = function (I) { return hem + 0.022 - I[CY]; }, mid = function (I) { return 0.013 - Math.abs(I[CX]); }, front = function (I) { return I[CNZ] - 0.4; }, belt = function (I) { return 0.012 - Math.abs(I[CY] - S.waistY - 0.01); }, cuff = armPlane(S, 1.75);
      m.shell({ cover: coverTop(S, { sleeve: 1.88, hem: 0.004 }), off: 0.012, cuts: [band, mid, front, belt, cuff], rim: W,
        paint: function (I) { if (cuff(I) >= 0 || band(I) >= 0) return W; if (belt(I) >= 0) return K; if (front(I) >= 0 && mid(I) >= 0) return W; return R; } });
      var by = S.waistY + 0.01, bz = frontZ(S, 0, by); m.part([0, by, bz], function () { m.box(0.018, 0.013, 0.004, 0.4, C.gold, X([0, by, bz + 0.012])); });
    } },
    sailor_top: { slot: 'top', name: '세일러 셔츠', emoji: '⚓', rarity: 2, bone: 'chest', make: function (m, D, S) {
      var W = hex(0xfbfbf8), N = hex(0x24407e), R = hex(0xe8364f), nk = S.neckY;
      var col = function (I) { return (I[CNZ] < -0.2 ? nk - 0.09 : nk - 0.02 - Math.abs(I[CX]) * 0) - I[CY] < 0 ? 1 : -1; };
      var cv = function (I) { return Math.min(I[CY] - (nk - 0.09), 0.06 - Math.abs(I[CX]) - (nk - I[CY]) * 0.4) * (I[CNZ] < -0.1 ? 1 : 0) + (I[CNZ] < -0.1 ? 0 : (0.02 - (nk - I[CY]) - Math.abs(I[CX]) * 0.6)); }, cuff = armPlane(S, 0.5);
      m.shell({ cover: coverTop(S, { sleeve: 0.62 }), off: 0.009, cuts: [cv, cuff], paint: function (I) { return cuff(I) >= 0 ? N : cv(I) >= 0 ? N : W; }, rim: N });
      var y = nk - 0.05, z = frontZ(S, 0, y); m.part([0, y, z], function () { for (var s = -1; s <= 1; s += 2) m.ell(0.024, 0.014, 0.008, R, X([s * 0.02, y, z + 0.012], [0, 0, s * 0.3]), { nu: 10, nv: 6 }); m.ell(0.01, 0.01, 0.008, R, X([0, y, z + 0.014]), { nu: 8, nv: 5 }); });
    } },
    pajama_top: { slot: 'top', name: '구름 잠옷', emoji: '☁️', rarity: 1, bone: 'chest', make: function (m, D, S) {
      var B = hex(0xaedcff), W = hex(0xffffff), d = dotsF(0.06, 0.02, 3);
      m.shell({ cover: coverTop(S, { sleeve: 1.8 }), off: 0.011, cuts: [d], paint: function (I) { return d(I) >= 0 ? W : B; }, rim: hex(0x7ab8f0) });
      buttons(m, S, 3, S.neckY - 0.05, S.hipY + 0.04, 0.01, hex(0xffd84f), 0.007);
    } },
    rainbow_tee: { slot: 'top', name: '무지개 티셔츠', emoji: '🌈', rarity: 2, bone: 'chest', make: function (m, D, S) {
      var cols = [0xff5a5a, 0xff9a3a, 0xffd84f, 0x6bd16b, 0x4fa8ff, 0x9a6bff].map(hex), st = stripeY(0.024, S.hipY);
      m.shell({ cover: coverTop(S, { sleeve: 0.62 }), off: 0.009, cuts: [st], paint: function (I) { return cols[((st.band(I) % 6) + 6) % 6]; }, rim: C.white });
    } },

    // ---------- 바지 ----------
    denim_shorts: { slot: 'pants', name: '청 반바지', emoji: '👖', rarity: 1, bone: 'pelvis', make: function (m, D, S) {
      var DEN = hex(0x5a8ad8), wb = function (I) { return I[CY] - (S.waistY - 0.012); };
      m.shell({ cover: coverPants(S, { leg: 0.8 }), off: 0.007, cuts: [wb], paint: function (I) { return wb(I) >= 0 ? hex(0x3f6fb5) : DEN; }, rim: hex(0xdde8ff) });
    } },
    flower_pants: { slot: 'pants', name: '꽃무늬 바지', emoji: '🌼', rarity: 1, bone: 'pelvis', make: function (m, D, S) {
      var G = hex(0x8fd6a0), d = dotsF(0.05, 0.012, 7), d2 = dotsF(0.05, 0.005, 7);
      m.shell({ cover: coverPants(S, { leg: 1.7 }), off: 0.007, cuts: [d, d2], paint: function (I) { return d2(I) >= 0 ? C.yellow : d(I) >= 0 ? C.white : G; }, rim: hex(0x5fae70) });
    } },
    stripe_leggings: { slot: 'pants', name: '줄무늬 레깅스', emoji: '🦓', rarity: 1, bone: 'pelvis', make: function (m, D, S) {
      var st = stripeY(0.022); m.shell({ cover: coverPants(S, { leg: 1.92 }), off: 0.006, cuts: [st], paint: function (I) { return st.band(I) & 1 ? hex(0x9a6bff) : hex(0xfff3fa); }, rim: hex(0x7a4ad8) });
    } },
    cargo_pants: { slot: 'pants', name: '카고 바지', emoji: '🧗', rarity: 1, bone: 'pelvis', make: function (m, D, S) {
      var K = hex(0x7a8a5a), K2 = hex(0x5a6a3a), pk = function (I) { var y = I[CY] - (S.hipY - 0.07); return Math.min(0.03 - Math.abs(y), (I[CX] >= 0 ? 1 : -1) * I[CNX] - 0.7); };
      m.shell({ cover: coverPants(S, { leg: 1.86 }), off: 0.008, cuts: [pk], paint: function (I) { return pk(I) >= 0 ? K2 : K; }, rim: K2 });
    } },
    santa_pants: { slot: 'pants', name: '산타 바지', emoji: '🎄', rarity: 2, bone: 'pelvis', make: function (m, D, S) {
      var R = hex(0xd8303a), lowY = 0.075, cf = function (I) { return lowY - I[CY]; };
      m.shell({ cover: coverPants(S, { leg: 1.86 }), off: 0.008, cuts: [cf], paint: function (I) { return cf(I) >= 0 ? hex(0xfdfdf8) : R; }, rim: hex(0xfdfdf8) });
    } },

    // ---------- 신발 ----------
    sneakers_blue: { slot: 'shoes', name: '파란 운동화', emoji: '👟', rarity: 1, bone: 'foot_L', make: function (m, D, S) {
      var B = hex(0x3c7bf0), W = hex(0xf7f5f0), sole = function (I) { return 0.016 - I[CY]; }, sd = function (I) { return (I[CX] >= 0 ? 1 : -1) * I[CNX] - 0.75; };
      m.shell({ cover: coverShoes(S, { top: 0.03 }), off: shoeOff(0.011), cuts: [sole, sd], paint: function (I) { return sole(I) >= 0 ? W : sd(I) >= 0 ? hex(0xffd84f) : B; }, rim: W });
      laces(m, S, W, 3);
    } },
    high_tops: { slot: 'shoes', name: '하이탑 운동화', emoji: '🏀', rarity: 1, bone: 'foot_L', make: function (m, D, S) {
      var R = hex(0x2a2a34), W = hex(0xfafafa), sole = function (I) { return 0.016 - I[CY]; }, toeA = function (I) { return I[CZ] - (S.foot[I[CX] >= 0 ? 0 : 1].z1 - 0.03); }, toeB = function (I) { return 0.038 - I[CY]; }, toe = function (I) { return Math.min(toeA(I), toeB(I)); };
      m.shell({ cover: coverShoes(S, { top: 0.065 }), off: shoeOff(0.012), cuts: [sole, toeA, toeB], paint: function (I) { return sole(I) >= 0 || toe(I) >= 0 ? W : R; }, rim: hex(0xe8364f) });
      laces(m, S, W, 4, 0.065);
    } },
    shiny_shoes: { slot: 'shoes', name: '반짝 구두', emoji: '👞', rarity: 2, bone: 'foot_L', make: function (m, D, S) {
      var sole = function (I) { return 0.012 - I[CY]; };
      m.shell({ cover: coverShoes(S, { top: 0.024 }), off: shoeOff(0.01), cuts: [sole], paint: function (I) { return sole(I) >= 0 ? hex(0x3a2a20) : hex(0xd8304a); }, rim: hex(0xa01a2a) });
      for (var s = 0; s < 2; s++) (function (Q) { m.part('foot_' + (s ? 'R' : 'L'), function () { m.flat(heartS(0.0011), hex(0xfff0f4), X([Q.x, Q.y + Q.ny * 0.0135, Q.z + Q.nz * 0.0135], [-Math.atan2(Q.ny, Q.nz), 0, 0]), { nu: 20 }); }); })(instep(S, s, 0.024, 0.024));
    } },
    star_sneakers: { slot: 'shoes', name: '별 운동화', emoji: '🌟', rarity: 2, bone: 'foot_L', make: function (m, D, S) {
      var W = hex(0xf7f5f0), P = hex(0xb86bff), sole = function (I) { return 0.016 - I[CY]; };
      m.shell({ cover: coverShoes(S, { top: 0.032 }), off: shoeOff(0.011), cuts: [sole], paint: function (I) { return sole(I) >= 0 ? hex(0xffd84f) : P; }, rim: W });
      laces(m, S, W, 3);
      for (var s = 0; s < 2; s++) { var F = S.foot[s], sx = s ? -1 : 1; m.part('foot_' + (s ? 'R' : 'L'), function () { m.flat(starS(0.016, 0.45), hex(0xffd84f), X([F.cx + sx * (F.hw + 0.012), 0.03, F.cz], [0, sx * Math.PI / 2, 0]), { nu: 20 }); }); }
    } },
    cowboy_boots: { slot: 'shoes', name: '카우보이 부츠', emoji: '🤠', rarity: 2, bone: 'foot_L', make: function (m, D, S) {
      var Br = hex(0x9a6a3a), K = hex(0x5a3a20), sole = function (I) { return 0.014 - I[CY]; }, top = (S.foot[0].a[1] + S.foot[1].a[1]) / 2 + 0.07, hl = function (I) { return I[CY] - (top - 0.015); };
      m.shell({ cover: coverShoes(S, { top: 0.07 }), off: shoeOff(0.012), cuts: [sole, hl], paint: function (I) { return sole(I) >= 0 ? K : hl(I) >= 0 ? hex(0xc89a5a) : Br; }, rim: K });
    } },

    // ---------- 팔찌 ----------
    heart_band: { slot: 'wrist', name: '하트 팔찌', emoji: '💞', rarity: 1, bone: 'forearm_L', make: function (m, D, S) {
      var P = hex(0xff8ac0), B = wristBand(S, 0);
      m.shell({ cover: bandCover(S, 0, -0.004, 0.004), clip: bandClip(S, -0.004, 0.004), off: 0.006 + WOFF, paint: function () { return P; }, rim: hex(0xe85a9a) });
      bandRing(S, B, 4).forEach(function (q) { var F = surfFrame(q, B.ax, 0.01 + WOFF); m.part(q.p, function () { m.flat(heartS(0.0006), hex(0xff3b6a), F, { nu: 20 }); }); });
    } },
    pearl_bracelet: { slot: 'wrist', name: '진주 팔찌', emoji: '⚪', rarity: 2, bone: 'forearm_L', make: function (m, D, S) {
      var B = wristBand(S, 0);
      m.shell({ cover: bandCover(S, 0, -0.002, 0.002), clip: bandClip(S, -0.002, 0.002), off: 0.004 + WOFF, paint: function () { return hex(0xf2ece2); }, rim: false });
      bandRing(S, B, 12).forEach(function (q) { var r = 0.009; m.part(q.p, function () { m.ell(r, r, r, function (u, v, P, n) { var sp = Math.pow(Math.max(0, n ? n[1] * 0.7 + n[2] * 0.7 : 0), 10); return [0.96 + sp * 0.04, 0.93 + sp * 0.07, 0.9 + sp * 0.1]; }, X([q.p[0] + q.n[0] * (r + 0.002 + WOFF), q.p[1] + q.n[1] * (r + 0.002 + WOFF), q.p[2] + q.n[2] * (r + 0.002 + WOFF)]), { nu: 8, nv: 6 }); }); });
    } },
    gem_bracelet: { slot: 'wrist', name: '보석 팔찌', emoji: '💎', rarity: 2, bone: 'forearm_L', make: function (m, D, S) {
      var B = wristBand(S, 0), cols = [C.ruby, C.sapph, hex(0x3fd88a), hex(0xb86bff)];
      m.shell({ cover: bandCover(S, 0, -0.005, 0.005), clip: bandClip(S, -0.005, 0.005), off: 0.006 + WOFF, paint: function () { return C.gold; }, rim: C.gold2 });
      bandRing(S, B, 6).forEach(function (q, k) { var F = surfFrame(q, B.ax, 0.011 + WOFF); m.part(q.p, function () { m.ell(0.007, 0.009, 0.005, cols[k % 4], F, { nu: 8, nv: 5 }); }); });
    } },
    lightning_band: { slot: 'wrist', name: '번개 팔찌', emoji: '⚡', rarity: 2, bone: 'forearm_L', make: function (m, D, S) {
      var Y = hex(0xffd23a), K = hex(0x23262e), st = { s: function (I) { return bandD(S, I) + Math.abs(((I[CY] * 120) % 2 + 2) % 2 - 1) * 0.006; }, w: 0.006 };
      m.shell({ cover: bandCover(S, 2, -0.012, 0.012), clip: bandClip(S, -0.012, 0.012), off: 0.01 + WOFF, cuts: [st], paint: function (I) { return Math.abs(st.s(I)) < 0.004 ? Y : K; }, rim: Y });
    } },
    sport_band: { slot: 'wrist', name: '파랑 땀 밴드', emoji: '🎽', rarity: 1, bone: 'forearm_L', make: function (m, D, S) {
      var Bl = hex(0x3c7bf0), W = hex(0xfafafa), m0 = function (I) { return bandD(S, I) + 0.004; }, m1 = function (I) { return 0.004 - bandD(S, I); };
      m.shell({ cover: bandCover(S, 2, -0.014, 0.014), clip: bandClip(S, -0.014, 0.014), off: 0.011 + WOFF, cuts: [m0, m1], paint: function (I) { return m0(I) >= 0 && m1(I) >= 0 ? W : Bl; }, rim: Bl });
    } }
  };
  Object.keys(MORE3).forEach(function (k) { ITEMS[k] = MORE3[k]; });
  // 점검용(옷장에 안 나옴): 잰 귀(마디마다 타원체)와 머리 겉면 점 — items3d_preview.mjs로 "_ears"
  ITEMS._ears = { slot: 'head', name: '귀 점검', emoji: '?', rarity: 1, bone: 'head', make: function (m, D) {
    var H = D.H;
    H.ears.forEach(function (E, k) { E.s.forEach(function (S) { m.surf(function (u, v) { var a = u * TAU, b = v * Math.PI, x = Math.sin(b) * Math.cos(a) * S.a, y = Math.sin(b) * Math.sin(a) * S.b, z = Math.cos(b) * 0.01; return [S.c[0] + E.e1[0] * x + E.e2[0] * y + E.ax[0] * z, S.c[1] + E.e1[1] * x + E.e2[1] * y + E.ax[1] * z, S.c[2] + E.e1[2] * x + E.e2[2] * y + E.ax[2] * z]; }, 12, 6, k ? hex(0x2060ff) : hex(0xff3030), S.c); }); });
    for (var i = 0; i < HE; i++) for (var j = 0; j < HA; j++) { var p = H.at((-40 + i * 10) * Math.PI / 180, j * 15 * Math.PI / 180, 0.004); m.ell(0.006, 0.006, 0.006, hex(0x20c020), X(p), { nu: 5, nv: 3 }); }
  } };

  var MESHV = 1, meshQ = 0;
  function meshURL() {
    if (typeof window === 'undefined') return null;
    if (window.ITEMS3D_MESH_URL) return window.ITEMS3D_MESH_URL;
    if (typeof location === 'undefined') return null;
    return (/\/games\//.test(location.pathname) ? '../' : '') + 'chars/items3d_mesh.js?v=' + MESHV;
  }
  function needMesh() {
    if (meshQ || typeof document === 'undefined' || !document.head) return;
    var u = meshURL(); if (!u) return; meshQ = 1;
    var sc = document.createElement('script'); sc.src = u; sc.async = true;
    sc.onload = function () { meshQ = 3; try { window.dispatchEvent(new Event('items3d-mesh')); } catch (e) { } };
    sc.onerror = function () { meshQ = 2; };
    document.head.appendChild(sc);
  }
  try {   // 입은 옷(기기 기억·주소)에 트리포 아이템이 있으면 처음부터 받기 시작
    if (typeof window !== 'undefined' && typeof document !== 'undefined' && !(window.ITEMS3D_MESH && window.ITEMS3D_MESH.royal_crown)) {
      var wl = [], wm = JSON.parse(localStorage.getItem('plaza.wear') || '{}'); if (wm && typeof wm === 'object') for (var ws in wm) wl.push(wm[ws]);
      var wq = /[?&]wear=([^&]*)/.exec(location.search); if (wq) wl = wl.concat(decodeURIComponent(wq[1]).split(','));
      if (wl.some(function (id) { return ITEMS[id] && ITEMS[id].mesh; })) setTimeout(needMesh, 0);
    }
  } catch (e) { }
  var BODY_SLOTS = { top: 1, pants: 1, shoes: 1, wrist: 1 };   // 몸 모양(body)이 있어야 만들 수 있는 자리
  var CATALOG = {};
  Object.keys(ITEMS).forEach(function (id) { if (id.charAt(0) === '_') return; var t = ITEMS[id]; CATALOG[id] = { id: id, slot: t.slot, name: t.name, emoji: t.emoji, rarity: t.rarity, bone: t.bone, upright: t.slot === 'hand', skin: !!BODY_SLOTS[t.slot], only: t.only || undefined }; });   // only: 그 게임 상자에서만 나옴(예: 'pyramid')
  window.ITEMS3D = {
    CATALOG: CATALOG,
    neckProf: neckProf,
    // 옷장 칸 순서(2026-11-19: 9자리). 2D 그림 겹치는 순서는 LAYER2D
    SLOTS: [['head', '머리'], ['face', '안경'], ['neck', '목'], ['top', '윗옷'], ['pants', '바지'], ['shoes', '신발'], ['wrist', '팔찌'], ['back', '등'], ['hand', '손']],
    // 2D 그림(하트 특공대·옷장 아이콘) 겹치는 순서: 등(몸 뒤) → 몸 → 등의 몸 앞 부분 → 아래 목록 → (멜빵바지 가슴판 'over'는 윗옷 다음)
    LAYER2D: ['pants', 'shoes', 'top', 'over', 'wrist', 'neck', 'face', 'head', 'hand'],
    RARITY: { 1: '보통', 2: '희귀', 3: '전설' },
    bodyFromPack: bodyFromPack,
    isMesh: function (id) { return !!(ITEMS[id] && ITEMS[id].mesh); },
    // 트리포 모양 파일(chars/items3d_mesh.js) 받기: 처음 그 아이템을 만들 때(또는 입은 옷에 있으면 바로) — 받으면 'items3d-mesh' 신호(char3d·orig_rig·item_icon이 다시 입힘)
    _needMesh: needMesh,
    _dbg: { prepBody: prepBody, coverTop: coverTop, coverPants: coverPants, coverShoes: coverShoes },   // 점검용
    // o.raw: 미리 칠하지 않은 색 · o.body: 몸 모양(bodyFromPack). 윗옷·바지·신발·팔찌는 body가 없으면 null
    build: function (id, A, o) {
      var t = ITEMS[id];
      if (!t) return null;
      var S = null;
      var Dm = dims(A || {});
      if (BODY_SLOTS[t.slot]) {
        if (!o || !o.body) return null;
        S = prepBody(o.body); S.H = A && A.hball ? { c: [0, A.hball[0], A.hball[1]], r: A.hball[2] } : { c: [0, Dm.hy, Dm.cz], r: Math.min(Dm.r, (Dm.hy - S.neckY + 0.047) / 0.92) }; Dm.S = S;   // 공 밑이 목선보다 3.5cm 넘게 내려가면 줄임(사자·여우·햄스터: 머리 공이 등·어깨를 훤히 파냈음)
          // hball: 윗옷 목둘레를 자르는 머리 공(원래 모습은 머리가 납작해서 공을 위로 — orig_rig.js)
      }
      var m = new M(o && o.raw, S);
      // 덮어쓰는 모자: 머리 가운데 앞뒤(cz)를 잰 머리 가운데로(예전 값 face_z − head_r는 머리가 넓은 동물에서 3~8cm 뒤라 이마가 모자 앞을 뚫었다)
      if (t.holes && Dm.H.measured) { var Dh = {}; for (var kk in Dm) Dh[kk] = Dm[kk]; Dh.cz = Dm.H.c[2]; Dm = Dh; }
      if (t.slot === 'back') { Dm.bz = Math.min(Dm.bz, Dm.NK.zc - Dm.NK.R(-Math.PI / 2, Dm.ch + 0.04)) - 0.014; Dm.nzb -= 0.01; }   // 등에 메는 것은 윗옷 두께만큼 뒤로(후드티·조끼가 망토·가방을 뚫고 나오지 않게)
      t.make(m, Dm, S);
      // 손에 드는 것: 쥔 자리를 가운데로 조금 크게(2026-11-25 선생님: "손에 든 것이 좀 작다, 약간씩만 키우면") — 아이템마다 hs로 바꿈
      if (t.slot === 'hand') { var hk = t.hs === undefined ? 1.2 : t.hs, hp = Dm.hand; if (hk !== 1) for (var q = 0; q < m.p.length; q += 3) for (var c3 = 0; c3 < 3; c3++) m.p[q + c3] = hp[c3] + (m.p[q + c3] - hp[c3]) * hk; }
      if (t.holes) { wrapHead(m, Dm, 0); o && o.noHoles || earHoles(m, Dm, 0, t.holes === true ? null : t.holes); }   // noHoles: 아이템만 따로 그릴 때(귀가 없어 고리만 떠 보임)   // 머리에 덮어쓰는 모자: 머리가 뚫고 나오지 않게 감싸고, 귀가 뚫고 나온 자리에 테두리
      return m.out(t.bone, t.slot === 'hand');
    }
  };
})();

var BODIES = {};
onmessage = function (ev) {
  var m = ev.data;
  if (m.t === "body") { BODIES[m.key] = m.body; return; }
  if (m.t !== "build") return;
  var g = null, err = null;
  try { g = self.ITEMS3D.build(m.id, m.anchors, m.body ? { raw: m.raw, body: BODIES[m.body] } : { raw: m.raw }); } catch (e) { err = String(e && e.stack || e); }
  if (!g) return postMessage({ rq: m.rq, g: null, err: err });
  delete g.src; delete g.bar; delete g.off;   // 화면 쪽은 뼈 가중치(sj·sw)만 씀
  var tr = [g.pos.buffer, g.nrm.buffer, g.col.buffer, g.idx.buffer];
  if (g.skinned) tr.push(g.sj.buffer, g.sw.buffer);
  postMessage({ rq: m.rq, g: g }, tr);
};
