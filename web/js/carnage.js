// M12b carnage (user t388u: "more blood & ambient bodies & lootables debris stunt ramps for cars 77"). Data: data/east/carnage.json
// from tools/m12_carnage.py — east bank only, every item OFF the car lanes (road buffer), ramps + their run-ups and landings touch no
// road at all and stay 90 m+ from every bridge (bus route never blocked). All instanced. Ramps: plywood kicker, dirt jump, tipped
// flatbed trailer, plank-over-jersey-barriers; walkable/skateable platforms (window.__RAMPAT for cars), coping grind rails on the
// plywood/barrier lips, colliders only on visible faces (no invisible walls). Corpses register as searchable 'body' lootables.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { psxMaterial } from './psx.js';
import { boxPlatform } from './world.js';
const hs = (n) => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
function dotTex() { const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'); g.fillStyle = '#fff';
  g.beginPath(); g.ellipse(32, 32, 18, 14, 0.3, 0, 6.283); g.fill();
  for (let i = 0; i < 26; i++) { const a = Math.random() * 6.283, r = 14 + Math.random() * 14; g.beginPath(); g.arc(32 + Math.cos(a) * r, 32 + Math.sin(a) * r, 1 + Math.random() * 3.5, 0, 6.283); g.fill(); }
  for (let i = 0; i < 5; i++) { const a = Math.random() * 6.283; g.save(); g.translate(32, 32); g.rotate(a); g.fillRect(12, -1.5, 14 + Math.random() * 6, 3); g.restore(); }
  const t = new THREE.CanvasTexture(c); t.magFilter = THREE.NearestFilter; t.minFilter = THREE.NearestFilter; t.generateMipmaps = false; return t; }
function smearTex() { const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'); g.fillStyle = '#fff';
  for (let k = 0; k < 4; k++) { const y = 18 + k * 9 + Math.random() * 4; g.globalAlpha = 0.55 + Math.random() * 0.45; g.beginPath(); g.moveTo(6, y); g.quadraticCurveTo(32, y - 6 + Math.random() * 12, 58, y + Math.random() * 6); g.lineWidth = 2 + Math.random() * 4; g.strokeStyle = '#fff'; g.stroke(); }
  g.globalAlpha = 1; for (let i = 0; i < 14; i++) { g.beginPath(); g.arc(Math.random() * 64, 14 + Math.random() * 40, 1 + Math.random() * 2, 0, 6.283); g.fill(); }
  const t = new THREE.CanvasTexture(c); t.magFilter = THREE.NearestFilter; t.minFilter = THREE.NearestFilter; t.generateMipmaps = false; return t; }
// wedge: deck from (u=-L/2,h=0) up to (u=L/2,h=H), vertical back, skirt 0.6 below ground. local x=u (forward), y up, z=-v
function wedge(L, W, H, back = true) {
  const x0 = -L / 2, x1 = L / 2, z0 = -W / 2, z1 = W / 2, d = -0.6, P = [], UV = [];
  const quad = (a, b, c, e, u = [0, 0, 1, 0, 1, 1, 0, 1]) => { P.push(...a, ...b, ...c, ...a, ...c, ...e); UV.push(u[0], u[1], u[2], u[3], u[4], u[5], u[0], u[1], u[4], u[5], u[6], u[7]); };
  const tri = (a, b, c) => { P.push(...a, ...b, ...c); UV.push(0, 0, 1, 0, 1, 1); };
  const sl = Math.hypot(L, H) / 2;
  quad([x0, 0, z1], [x1, H, z1], [x1, H, z0], [x0, 0, z0], [0, 0, sl, 0, sl, W / 2, 0, W / 2]);              // deck
  quad([x0, d, z1], [x1, d, z1], [x1, H, z1], [x0, 0, z1], [0, 0, L / 2, 0, L / 2, (H - d) / 2, 0, -d / 2]);    // side +z
  quad([x1, d, z0], [x0, d, z0], [x0, 0, z0], [x1, H, z0], [0, 0, L / 2, 0, L / 2, -d / 2, 0, (H - d) / 2]);    // side -z
  if (back) quad([x1, d, z1], [x1, d, z0], [x1, H, z0], [x1, H, z1], [0, 0, W / 2, 0, W / 2, (H - d) / 2, 0, (H - d) / 2]);
  quad([x0, d, z0], [x0, d, z1], [x0, 0, z1], [x0, 0, z0]);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(UV, 2)); g.computeVertexNormals(); return g; }
// dirt jump: up 65% of L to H, down the rest, sloped flanks
function hump(L, W, H) {
  const N = 10, M = 6, P = [], UV = [], hu = (u) => { const t = (u + L / 2) / L; return t < 0.65 ? H * Math.pow(t / 0.65, 0.9) : H * Math.max(0, 1 - (t - 0.65) / 0.35 * 0.85); };
  const hv = (v) => { const a = Math.abs(v) / (W / 2); return a < 0.6 ? 1 : Math.max(0, 1 - (a - 0.6) / 0.4); };
  const pt = (i, j) => { const u = -L / 2 + L * i / N, v = -W / 2 - 1 + (W + 2) * j / M, n = (i > 0 && i < N && j > 0 && j < M) ? hs(i * 7.1 + j * 3.3) * 0.06 : 0; return [u, hu(u) * hv(v) - 0.25 * (1 - hv(v)) + n, -v]; };
  for (let i = 0; i < N; i++) for (let j = 0; j < M; j++) { const a = pt(i, j), b = pt(i + 1, j), c = pt(i + 1, j + 1), e = pt(i, j + 1); P.push(...a, ...b, ...c, ...a, ...c, ...e);
    const U = (q) => [q[0] / 2, q[2] / 2]; UV.push(...U(a), ...U(b), ...U(c), ...U(a), ...U(c), ...U(e)); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(UV, 2)); g.computeVertexNormals();
  return { g, h: (u, v) => { if (u < -L / 2 || u > L / 2 || Math.abs(v) > W / 2 + 1) return null; return hu(u) * hv(v) - 0.25 * (1 - hv(v)); } }; }
const B = (sx, sy, sz, x, y, z, rx = 0, ry = 0, rz = 0) => { const g = new THREE.BoxGeometry(sx, sy, sz); g.rotateX(rx); g.rotateZ(rz); g.rotateY(ry); g.translate(x, y, z); return g; };
// corpse poses (local x = head direction, y up, z side): [clothes parts], [skin parts]
export function corpse(p) {
  const C = [], K = [];
  if (p === 0) { C.push(B(0.56, 0.2, 0.38, 0, 0.12, 0), B(0.85, 0.16, 0.15, -0.68, 0.09, 0.1), B(0.85, 0.16, 0.15, -0.66, 0.09, -0.12, 0, 0.12), B(0.6, 0.11, 0.12, 0.5, 0.08, 0.3, 0, 0.5), B(0.6, 0.11, 0.12, 0.2, 0.08, -0.32, 0, -0.9));
    K.push(B(0.24, 0.2, 0.2, 0.42, 0.11, 0.02, 0, 0.3), B(0.1, 0.06, 0.1, 0.78, 0.05, 0.48), B(0.1, 0.06, 0.1, 0.02, 0.05, -0.62)); }
  else if (p === 1) { C.push(B(0.56, 0.36, 0.2, 0, 0.18, 0, 0, 0, 0.1), B(0.5, 0.15, 0.15, -0.4, 0.12, 0.25, 0, 0.9), B(0.5, 0.15, 0.15, -0.55, 0.12, 0.05, 0, 0.6), B(0.45, 0.15, 0.15, -0.6, 0.1, 0.45, 0, -0.4), B(0.5, 0.12, 0.12, 0.2, 0.3, 0.18, 0, -0.9));
    K.push(B(0.22, 0.22, 0.2, 0.4, 0.17, 0.05), B(0.09, 0.06, 0.1, 0.25, 0.33, 0.45)); }
  else if (p === 2) { C.push(B(0.56, 0.2, 0.4, 0, 0.11, 0), B(0.9, 0.15, 0.16, -0.7, 0.09, 0.28, 0, 0.35), B(0.9, 0.15, 0.16, -0.7, 0.09, -0.28, 0, -0.35), B(0.62, 0.11, 0.12, 0.25, 0.07, 0.5, 0, -1.2), B(0.62, 0.11, 0.12, 0.25, 0.07, -0.5, 0, 1.2));
    K.push(B(0.24, 0.2, 0.22, 0.42, 0.11, 0, 0.5), B(0.1, 0.06, 0.1, 0.32, 0.05, 0.82), B(0.1, 0.06, 0.1, 0.32, 0.05, -0.82)); }
  else { C.push(B(0.24, 0.55, 0.38, -0.08, 0.36, 0, 0, 0, -0.35), B(0.8, 0.15, 0.15, 0.32, 0.09, 0.11, 0, 0.08), B(0.8, 0.15, 0.15, 0.3, 0.09, -0.11, 0, -0.1), B(0.12, 0.5, 0.12, 0.02, 0.3, 0.27, 0, 0, -0.2), B(0.12, 0.5, 0.12, 0.0, 0.3, -0.27, 0, 0, -0.2));
    K.push(B(0.22, 0.24, 0.2, -0.12, 0.66, 0.0, 0.6, 0, -0.5), B(0.1, 0.1, 0.06, 0.08, 0.06, 0.3)); }
  return [mergeGeometries(C), mergeGeometries(K)];
}
export async function buildCarnage({ scene, ground, T, col, player }) {
  const D = await fetch('data/east/carnage.json?v=' + (window.__BUILD || '')).then(r => r.json());
  const grp = new THREE.Group(); grp.name = 'carnage'; scene.add(grp);
  const W = () => player?.W || window.__player?.W, zAt = (x, y) => { const g = ground.at(x, y), w = W(), s = w?.surface ? w.surface(x, y, g + 1.5) : g; return Math.max(g, Number.isFinite(s) ? s : g); };
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), sc = new THREE.Vector3(), p = new THREE.Vector3(), col3 = new THREE.Color();
  const IM = (geo, mat, n, name) => { const m = new THREE.InstancedMesh(geo, mat, Math.max(1, n)); m.count = 0; m.frustumCulled = false; m.name = name; grp.add(m); return m; };
  const put = (m, x, y, z, yaw, s = 1, sy = s, sz = s, tilt = 0) => { e.set(tilt, yaw, 0, 'YXZ'); q.setFromEuler(e); p.set(x, z, -y); sc.set(s, sy, sz); m4.compose(p, q, sc); m.setMatrixAt(m.count++, m4); return m.count - 1; };
  const R = (d) => d * Math.PI / 180;
  // ---------- ramps ----------
  const TY = D.types, ramps = [], rgrid = new Map(), RC = 16, rk = (i, j) => i * 92821 + j;
  const DS = THREE.DoubleSide, ply = psxMaterial({ map: T.planks, tint: 0xd8c09a, side: DS }), plyS = psxMaterial({ map: T.planks, tint: 0x9a7a54, side: DS }), dirtM = psxMaterial({ map: T.dirt, tint: 0x8a7458, side: DS });
  const rust = psxMaterial({ map: T.steel, tint: 0x7a4a2e, side: DS }), dark = psxMaterial({ tint: 0x1c1c1e, side: DS }), jers = psxMaterial({ map: T.jersey, tint: 0xd8d4cc, side: DS }), stripe = psxMaterial({ map: T.caution, tint: 0xffffff, side: DS });
  const [Lp, Wp, Hp] = TY.ply, [Ld, Wd, Hd] = TY.dirt, [Lt, , Ht] = TY.trailer, Wt = 3.2, [Lb, Wb, Hb] = TY.barrier;
  const H = hump(Ld, Wd, Hd);
  const parts = {
    ply: [[wedge(Lp, Wp, Hp), ply], [mergeGeometries([0.2, 0.5, 0.8].map(t => B(0.1, Hp * t, Wp - 0.1, -Lp / 2 + Lp * t, Hp * t / 2 - 0.02, 0))), plyS], [B(0.12, 0.12, Wp, Lp / 2 - 0.06, Hp + 0.04, 0), dark]],
    dirt: [[H.g, dirtM]],
    trailer: [[wedge(Lt, Wt, Ht), rust], [mergeGeometries([-0.5, 0.5].map(s => B(Lt, 0.22, 0.14, 0, 0, s * (Wt - 0.2)))).rotateZ(Math.atan2(Ht, Lt)).translate(0, Ht / 2 - 0.15, 0), dark],
      [mergeGeometries([-1, 1].flatMap(s => [Lt / 2 - 1.0, Lt / 2 - 2.2].map(u => new THREE.CylinderGeometry(0.48, 0.48, 0.3, 10).rotateX(Math.PI / 2).translate(u, 0.48 + (Ht - 1.4) * 0.5, s * (Wt / 2 + 0.05))))), dark],
      [B(0.25, 0.5, Wt + 0.2, Lt / 2 - 0.12, Ht - 0.1, 0), stripe]],
    barrier: [[mergeGeometries([-0.9, 0.9].map(s => B(0.6, Hb - 0.12, Wb, Lb / 2 - 0.6 - 0.75 + s * 0.4, (Hb - 0.12) / 2 - 0.05, 0).translate(0, 0, 0))), jers],
      [wedge(Lb, Wb, Hb, false), plyS], [B(0.08, 0.08, Wb, Lb / 2 - 0.04, Hb + 0.02, 0), dark]],
  };
  const RM = {}; for (const t in parts) { const n = D.ramps.filter(r => r[3] === t).length; RM[t] = parts[t].map(([g, m], i) => IM(g, m, n, 'ramp_' + t + i)); }
  for (const [x, y, a, t] of D.ramps) {
    const dims = t === 'trailer' ? [Lt, Wt, Ht] : TY[t], [L, Wd2, Hh] = dims, ar = R(a), c = Math.cos(ar), s = Math.sin(ar);
    const g0 = Math.min(ground.at(x - c * L / 2, y - s * L / 2), ground.at(x, y)) - 0.03;
    for (const m of RM[t]) put(m, x, y, g0, ar);
    const hf = t === 'dirt' ? (u, v) => H.h(u, v) : (u, v) => (u < -L / 2 || u > L / 2 || Math.abs(v) > Wd2 / 2) ? null : Hh * (u + L / 2) / L;
    const rp = { x, y, c, s, g0, hf, r: L / 2 + Wd2 / 2 + 1.2, t, H: Hh, L, W: Wd2 };
    const h = (px, py) => { const dx = px - x, dy = py - y, u = dx * c + dy * s, v = -dx * s + dy * c, z = hf(u, v); return z == null ? null : g0 + z; };
    rp.h = h; ramps.push(rp); const r = rp.r; col.addPlatform({ minx: x - r, maxx: x + r, miny: y - r, maxy: y + r, h, ramp: true });
    for (let i = Math.floor((x - r) / RC); i <= Math.floor((x + r) / RC); i++) for (let j = Math.floor((y - r) / RC); j <= Math.floor((y + r) / RC); j++) { const k = rk(i, j); let A = rgrid.get(k); if (!A) rgrid.set(k, A = []); A.push(rp); }
    const P = (u, v) => [x + c * u - s * v, y + s * u + c * v];
    if (t !== 'dirt') {   // visible faces only: the vertical back + the sides in 6 steps (each blocks only where it is taller than a step)
      col.addSeg(P(L / 2, -Wd2 / 2), P(L / 2, Wd2 / 2), { zTop: g0 + Hh, kind: 'ledge' });
      for (const sd of [-1, 1]) for (let k = 0; k < 6; k++) { const u0 = -L / 2 + L * k / 6, u1 = -L / 2 + L * (k + 1) / 6; col.addSeg(P(u0, sd * Wd2 / 2), P(u1, sd * Wd2 / 2), { zTop: g0 + Hh * (u1 + L / 2) / L, kind: 'ledge' }); }
      if (t !== 'trailer') window.__addGrind?.('rail_abs', [[...P(L / 2 - 0.06, -Wd2 / 2 + 0.1), g0 + Hh + 0.08], [...P(L / 2 - 0.06, Wd2 / 2 - 0.1), g0 + Hh + 0.08]]);   // coping
    }
  }
  window.__RAMPAT = (px, py) => { const A = rgrid.get(rk(Math.floor(px / RC), Math.floor(py / RC))); if (!A) return null; let best = null; for (const rp of A) { const z = rp.h(px, py); if (z != null && (best == null || z > best)) best = z; } return best; };
  window.__RAMPS = ramps;
  // ---------- corpses (clothes instanced-colour, skin) ----------
  const CL = [0x3a3c40, 0x5a2a22, 0x2c3a4a, 0x4a4230, 0x6a6a64, 0x283028], SK = psxMaterial({ tint: 0x8a7a6a }), CM = psxMaterial({ tint: 0xffffff });
  const poses = [0, 1, 2, 3].map(corpse), CP = poses.map(([c, k], i) => { const n = D.corpses.filter(q => q[3] === i).length; return [IM(c, CM, n, 'corpse_c' + i), IM(k, SK, n, 'corpse_k' + i)]; });
  const items = [];
  for (const [x, y, a, pose, ci] of D.corpses) { const z = zAt(x, y), [mc, mk] = CP[pose], i = put(mc, x, y, z + 0.01, R(a)); put(mk, x, y, z + 0.01, R(a)); mc.setColorAt(i, col3.setHex(CL[ci % CL.length]));
    items.push({ ms: [mc, mk], i, x, y, a: R(a), dz: 0.01, z });
    (window.__LOOTQ ||= []).push({ kind: 'body', x, y, z, name: 'Body', fac: 'civ' }); }
  // ---------- blood: pools + smears (static, human red) ----------
  const bp = psxMaterial({ map: dotTex(), tint: 0x6a0606, alphaTest: 0.35 }), bs = psxMaterial({ map: smearTex(), tint: 0x5a0505, alphaTest: 0.35 });
  for (const m of [bp, bs]) { m.polygonOffset = true; m.polygonOffsetFactor = -3; m.polygonOffsetUnits = -3; }
  const plane = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), BPm = IM(plane, bp, D.blood.length, 'blood_pool'), BSm = IM(plane, bs, D.blood.length, 'blood_smear');
  for (const [x, y, s, a, k] of D.blood) { const m = k ? BSm : BPm, z = zAt(x, y), i = put(m, x, y, z + 0.035, R(a), s, 1, k ? s * 0.6 : s * 0.8); items.push({ ms: [m], i, x, y, a: R(a), dz: 0.035, z, s: [s, 1, k ? s * 0.6 : s * 0.8] }); }
  // ---------- debris (off the lanes) ----------
  const DG = { tire: [new THREE.TorusGeometry(0.3, 0.11, 5, 10).rotateX(Math.PI / 2).translate(0, 0.1, 0), psxMaterial({ tint: 0x1a1a1a })],
    block: [B(0.4, 0.2, 0.2, 0, 0.1, 0), psxMaterial({ map: T.concrete, tint: 0x9a968e })], plank: [B(1.8, 0.04, 0.2, 0, 0.02, 0), psxMaterial({ map: T.planks, tint: 0x8a7050 })],
    bag: [new THREE.SphereGeometry(0.3, 6, 4).scale(1, 0.6, 0.8).translate(0, 0.16, 0), psxMaterial({ tint: 0x18181a })], can: [new THREE.CylinderGeometry(0.045, 0.045, 0.13, 6).rotateZ(Math.PI / 2).translate(0, 0.045, 0), psxMaterial({ tint: 0x8a8e94 })] };
  const DM = {}; for (const k in DG) DM[k] = IM(DG[k][0], DG[k][1], D.debris.filter(d => d[3] === k).length, 'debris_' + k);
  for (const [x, y, a, k] of D.debris) { const z = zAt(x, y), i = put(DM[k], x, y, z, R(a)); items.push({ ms: [DM[k]], i, x, y, a: R(a), dz: 0, z }); }
  // ---------- loot crates / trash bins (new KINDS crate, bin) ----------
  const crateG = mergeGeometries([B(1.0, 0.8, 0.8, 0, 0.4, 0), B(1.04, 0.08, 0.84, 0, 0.78, 0), B(1.04, 0.08, 0.84, 0, 0.06, 0)]), binG = mergeGeometries([new THREE.CylinderGeometry(0.3, 0.27, 0.9, 10).translate(0, 0.45, 0), new THREE.CylinderGeometry(0.33, 0.33, 0.06, 10).translate(0, 0.93, 0)]);
  const Cm = IM(crateG, psxMaterial({ map: T.planks, tint: 0xa08058 }), D.loot.filter(l => l[3] === 'crate').length, 'loot_crate'), Bm = IM(binG, psxMaterial({ map: T.steel, tint: 0x4a5a48 }), D.loot.filter(l => l[3] === 'bin').length, 'loot_bin');
  for (const [x, y, a, k] of D.loot) { const z = zAt(x, y), crate = k === 'crate', i = put(crate ? Cm : Bm, x, y, z, R(a)); items.push({ ms: [crate ? Cm : Bm], i, x, y, a: R(a), dz: 0, z });
    if (crate) { col.addBox(x, y, 1.0, 0.8, R(a), { zTop: z + 0.82, kind: 'crate' }); col.addPlatform(boxPlatform(x, y, 1.0, 0.8, R(a), z + 0.82)); }
    else col.addCircle(x, y, 0.32, { zTop: z + 0.95, kind: 'bin' });
    (window.__LOOTQ ||= []).push({ kind: crate ? 'crate' : 'bin', x, y, z, name: crate ? 'Supply crate' : 'Trash bin' }); }
  for (const m of grp.children) { m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true; }
  // re-seat near the player on streamed sidewalks/kerbs (tiles load after us): 60 items per tick, within 220 m
  let rr = 0; const dirty = new Set(); window.__TICKS?.push(() => { const P = window.__player?.p; if (!P) return; for (let k = 0; k < 60; k++) { const it = items[rr = (rr + 1) % items.length]; if (Math.abs(it.x - P.x) > 220 || Math.abs(it.y - P.y) > 220) continue;
    const z = zAt(it.x, it.y); if (Math.abs(z - it.z) < 0.02) continue; it.z = z; for (const m of it.ms) { m.getMatrixAt(it.i, m4); m4.decompose(p, q, sc); p.y = z + it.dz; m4.compose(p, q, sc); m.setMatrixAt(it.i, m4); dirty.add(m); } }
    for (const m of dirty) m.instanceMatrix.needsUpdate = true; dirty.clear(); });
  console.log('carnage:', D.ramps.length, 'ramps,', D.corpses.length, 'bodies,', D.blood.length, 'blood,', D.debris.length, 'debris,', D.loot.length, 'loot');
  return { grp, ramps };
}
