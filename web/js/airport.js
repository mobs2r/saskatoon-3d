// m54 — EXE International Airport: a parody of the 2009 Saskatoon airport, laid out from OSM (tools/m54_build_airport.py →
// data/east/airport.json). Runways 09/27 + 15/33 with markings, taxiways, aprons, the pre-2012 terminal (the round-ended pier
// is the 2012–15 expansion and is left out), the tower, hangars, parking, Airport Drive, a few parked period airliners and
// ground vehicles. Everything is solid where it looks solid and walkable / skateable on top; runway lanes stay clear.
import * as THREE from 'three';
import { V, buildBuildings, buildRoadTile, boxPlatform } from './world.js';
import { Kit, mat, signTex, ctex, pip, sstep } from './kit3.js';
import { buildFlagpoles } from './flags.js';

// ---------- terrain: smooth the plateau under the airfield (runs on the raw 8 m grid before the coast cut) ----------
export function flattenAirfield(A, G, H) {
  if (!A) return;
  const X0 = -4400, X1 = -900, Y0 = 5250, Y1 = 7450, st = G.step;
  const i0 = Math.max(0, Math.floor((X0 - G.x0) / st)), i1 = Math.min(G.w - 1, Math.ceil((X1 - G.x0) / st));
  const j0 = Math.max(0, Math.floor((Y0 - G.y0) / st)), j1 = Math.min(G.h - 1, Math.ceil((Y1 - G.y0) / st));
  const W = i1 - i0 + 1, Hn = j1 - j0 + 1, src = new Float32Array(W * Hn);
  for (let j = 0; j < Hn; j++) for (let i = 0; i < W; i++) src[j * W + i] = H[(j0 + j) * G.w + i0 + i];
  // separable box blur ×3 (≈ gaussian σ ≈ 70 m)
  const blur = (a, R) => { const t = new Float32Array(a.length);
    for (let j = 0; j < Hn; j++) { let s = 0, n = 0; for (let i = -R; i <= R; i++) { const ii = Math.min(W - 1, Math.max(0, i)); s += a[j * W + ii]; n++; }
      for (let i = 0; i < W; i++) { t[j * W + i] = s / n; const add = Math.min(W - 1, i + R + 1), rem = Math.max(0, i - R); s += a[j * W + add] - a[j * W + rem]; } }
    for (let i = 0; i < W; i++) { let s = 0, n = 0; for (let j = -R; j <= R; j++) { const jj = Math.min(Hn - 1, Math.max(0, j)); s += t[jj * W + i]; n++; }
      for (let j = 0; j < Hn; j++) { a[j * W + i] = s / n; const add = Math.min(Hn - 1, j + R + 1), rem = Math.max(0, j - R); s += t[add * W + i] - t[rem * W + i]; } } };
  const B = Float32Array.from(src); blur(B, 10); blur(B, 10); blur(B, 10);
  const segs = [];
  for (const r of A.runways) segs.push([r.a, r.b, r.w / 2]);
  for (const t of A.taxiways) for (let k = 0; k < t.pts.length - 1; k++) segs.push([t.pts[k], t.pts[k + 1], t.w / 2]);
  const polys = A.aprons.map(a => a.f).concat([A.terminal.f], (A.parking || []).map(p => p.f));
  const pbb = polys.map(f => { let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; for (const [x, y] of f) { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); } return [x0, y0, x1, y1]; });
  const dSeg = (x, y, a, b) => { const dx = b[0] - a[0], dy = b[1] - a[1], L2 = dx * dx + dy * dy || 1, t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (y - a[1]) * dy) / L2)); return Math.hypot(x - a[0] - dx * t, y - a[1] - dy * t); };
  for (let j = 0; j < Hn; j++) for (let i = 0; i < W; i++) {
    const x = G.x0 + (i0 + i) * st, y = G.y0 + (j0 + j) * st;
    let d = 1e9; for (const [a, b, hw] of segs) { const q = dSeg(x, y, a, b) - hw; if (q < d) d = q; }
    if (d > 0) for (let k = 0; k < polys.length; k++) { const b = pbb[k]; if (x < b[0] || x > b[2] || y < b[1] || y > b[3]) continue; if (pip(x, y, polys[k])) { d = 0; break; } }
    const w = 1 - sstep(70, 260, d); if (w <= 0) continue;
    H[(j0 + j) * G.w + i0 + i] = Math.round(src[j * W + i] * (1 - w) + B[j * W + i] * w);
  }
}

// ---------- landcover: the OSM raster paints lots / aprons as 4 m stair-stepped asphalt. Inside the airport block, clear
// asphalt / concrete / gravel classes that no road, lot, apron or the terminal actually covers (they read as jaggies from the air).
export function paintAirportLc(tex, L, padM, A, roads) {
  if (!A || !tex || !tex.image || tex.userData.airportPaint) return;
  const RX0 = -2320, RX1 = -1120, RY0 = 5440, RY1 = 6440, st = L.step, img = tex.image, pad = Math.max(0, Math.round(padM / st));
  const x0 = L.x0 - pad * st, H = img.height;
  const i0 = Math.floor((RX0 - x0) / st), i1 = Math.ceil((RX1 - x0) / st), j0 = Math.floor(H - 1 - (RY1 - L.y0) / st), j1 = Math.ceil(H - 1 - (RY0 - L.y0) / st);
  const w = i1 - i0 + 1, h = j1 - j0 + 1;
  const c = document.createElement('canvas'); c.width = img.width; c.height = img.height; const ctx = c.getContext('2d'); ctx.drawImage(img, 0, 0);
  const src = ctx.getImageData(i0, j0, w, h), d = src.data;
  const mk = document.createElement('canvas'); mk.width = w; mk.height = h; const g = mk.getContext('2d');
  const tp = (x, y) => [(x - x0) / st - i0, (H - 1 - (y - L.y0) / st) - j0];
  g.fillStyle = '#fff'; g.strokeStyle = '#fff'; g.lineCap = 'round'; g.lineJoin = 'round';
  const fillP = (f, grow) => { g.beginPath(); f.forEach((p, k) => { const [u, v] = tp(p[0], p[1]); k ? g.lineTo(u, v) : g.moveTo(u, v); }); g.closePath(); g.fill(); if (grow) { g.lineWidth = grow / st; g.stroke(); } };
  // lots, aprons and the terminal have their own meshes: no raster under them. Keep paint only well inside road strips.
  for (const r of roads) { const P = r.pts; if (!P || P.length < 2 || r.k === 'service') continue; let hit = false; for (const q of P) if (q[0] > RX0 - 40 && q[0] < RX1 + 40 && q[1] > RY0 - 40 && q[1] < RY1 + 40) { hit = true; break; } if (!hit) continue;
    g.lineWidth = Math.max(1, ((r.w || 8) - 2.5) / st); g.beginPath(); P.forEach((q, k) => { const [u, v] = tp(q[0], q[1]); k ? g.lineTo(u, v) : g.moveTo(u, v); }); g.stroke(); }
  const m = g.getImageData(0, 0, w, h).data;
  let n = 0; for (let k = 0; k < w * h; k++) { const cl = d[k * 4]; if ((cl === 6 || cl === 7 || cl === 13) && m[k * 4] < 128) { d[k * 4] = 1; n++; } }
  ctx.putImageData(src, i0, j0); tex.image = c; tex.needsUpdate = true; tex.userData.airportPaint = n || 1;
}

// ---------- geometry batches (one merged mesh per material) ----------
class Batch {
  constructor() { this.m = new Map(); }
  get(mt) { let b = this.m.get(mt); if (!b) this.m.set(mt, b = { p: [], n: [], uv: [] }); return b; }
  tri(mt, a, b, c, ua, ub, uc, up = true) { const B = this.get(mt); for (const v of [a, b, c]) B.p.push(v.x, v.y, v.z); B.uv.push(...ua, ...ub, ...uc);
    if (up) B.n.push(0, 1, 0, 0, 1, 0, 0, 1, 0); else { const n = new THREE.Vector3().subVectors(b, a).cross(new THREE.Vector3().subVectors(c, a)).normalize(); for (let k = 0; k < 3; k++) B.n.push(n.x, n.y, n.z); } }
  quad(mt, a, b, c, d, ua, ub, uc, ud, up = true) { this.tri(mt, a, b, c, ua, ub, uc, up); this.tri(mt, a, c, d, ua, uc, ud, up); }
  build(grp) { for (const [mt, B] of this.m) { if (!B.p.length) continue; const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(B.p, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(B.n, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(B.uv, 2)); g.computeBoundingSphere();
    const me = new THREE.Mesh(g, mt); me.frustumCulled = false; grp.add(me); } this.m.clear(); }
}
const decal = (m, k = 1) => { m.polygonOffset = true; m.polygonOffsetFactor = -1 * k; m.polygonOffsetUnits = -2 * k; return m; };

export function buildAirport({ root, S, ground, T, col, A }) {
  if (!A) return null;
  const grp = new THREE.Group(); grp.name = 'airport'; root.add(grp);
  const gz = (x, y) => ground.at(x, y);
  const Bt = new Batch(), K = new Kit({ col, ground, name: 'airport-kit' });
  // materials
  const rwM = decal(mat({ map: T.asphalt, tint: 0x969490 }), 1), twM = decal(mat({ map: T.asphalt, tint: 0xa8a69f }), 1);
  const apM = decal(mat({ map: T.concrete, tint: 0xc4c0b6 }), 1), pkM = decal(mat({ map: T.asphalt, tint: 0xa4a29c }), 1);
  const whiteM = decal(mat(0xe6e4dc), 3), yellowM = decal(mat(0xd6a826), 3), shoulderM = decal(mat({ map: T.asphalt_old || T.asphalt, tint: 0x6e6c66 }), 1);
  const conc = mat({ map: T.concrete, tint: 0xd0c8b8 }), concD = mat({ map: T.concrete, tint: 0x9c968a }), steel = mat({ map: T.steel, tint: 0xa8acae });
  const dark = mat(0x26282a), glassM = mat(0x2e4650), roofM = mat({ map: T.concrete, tint: 0x8a8680 }), redM = mat(0xb02a22), orangeM = mat(0xe06a18);
  const greenL = mat(0x30c050), whiteL = mat(0xe8e2a0), tugY = mat(0xd9a414), cartG = mat(0x5a6670), cartB = mat(0x2a4a7a), truckW = mat(0xe8e6e0), tankW = mat(0xd8d6d0), trimR = mat(0xa8462e);
  const LIFT = { ap: 0.22, pk: 0.22, tw: 0.26, rw: 0.3, mk: 0.33 };   // m54: coarse far terrain LOD poked through at 0.12

  // ---- ribbon along a straight run in runway-local coords: s along [s0,s1], o across [o0,o1]
  const rect = (mt, a, b, s0, s1, o0, o1, lift, uvs = 8) => {
    const L = Math.hypot(b[0] - a[0], b[1] - a[1]), fx = (b[0] - a[0]) / L, fy = (b[1] - a[1]) / L, nx = -fy, ny = fx;
    const P = (s, o) => { const x = a[0] + fx * s + nx * o, y = a[1] + fy * s + ny * o; return [V(x, y, gz(x, y) + lift), [x / uvs, y / uvs]]; };
    const n = Math.max(1, Math.ceil((s1 - s0) / 24)), m = Math.max(1, Math.ceil((o1 - o0) / 24));
    for (let i = 0; i < n; i++) for (let k = 0; k < m; k++) {
      const sa = s0 + (s1 - s0) * i / n, sb = s0 + (s1 - s0) * (i + 1) / n, oa = o0 + (o1 - o0) * k / m, ob = o0 + (o1 - o0) * (k + 1) / m;
      const [p1, u1] = P(sa, oa), [p2, u2] = P(sb, oa), [p3, u3] = P(sb, ob), [p4, u4] = P(sa, ob);
      Bt.quad(mt, p1, p2, p3, p4, u1, u2, u3, u4);
    }
  };
  // ---- polyline ribbon with mitred joins
  const ribbon = (mt, pts, w, lift, uvs = 8) => {
    const P = []; for (let i = 0; i < pts.length - 1; i++) { const [x0, y0] = pts[i], [x1, y1] = pts[i + 1], L = Math.hypot(x1 - x0, y1 - y0), n = Math.max(1, Math.ceil(L / 16)); for (let k = 0; k < n; k++) P.push([x0 + (x1 - x0) * k / n, y0 + (y1 - y0) * k / n]); }
    P.push(pts[pts.length - 1]);
    const off = P.map((p, i) => { const a = P[Math.max(0, i - 1)], b = P[Math.min(P.length - 1, i + 1)]; let dx = b[0] - a[0], dy = b[1] - a[1]; const L = Math.hypot(dx, dy) || 1; return [-dy / L, dx / L]; });
    for (let i = 0; i < P.length - 1; i++) {
      const v = (p, o, s) => { const x = p[0] + o[0] * s, y = p[1] + o[1] * s; return [V(x, y, gz(x, y) + lift), [x / uvs, y / uvs]]; };
      const [a1, ua1] = v(P[i], off[i], w / 2), [a2, ua2] = v(P[i], off[i], -w / 2), [b1, ub1] = v(P[i + 1], off[i + 1], w / 2), [b2, ub2] = v(P[i + 1], off[i + 1], -w / 2);
      Bt.quad(mt, a2, b2, b1, a1, ua2, ub2, ub1, ua1);
    }
    // round-ish caps so joins between taxiways do not leave notches
    for (const e of [P[0], P[P.length - 1]]) { const N = 8, c = V(e[0], e[1], gz(e[0], e[1]) + lift - 0.01);
      for (let k = 0; k < N; k++) { const t0 = k / N * Math.PI * 2, t1 = (k + 1) / N * Math.PI * 2, r = w / 2;
        const q0 = [e[0] + Math.cos(t0) * r, e[1] + Math.sin(t0) * r], q1 = [e[0] + Math.cos(t1) * r, e[1] + Math.sin(t1) * r];
        Bt.tri(mt, c, V(q0[0], q0[1], gz(q0[0], q0[1]) + lift - 0.01), V(q1[0], q1[1], gz(q1[0], q1[1]) + lift - 0.01), [e[0] / uvs, e[1] / uvs], [q0[0] / uvs, q0[1] / uvs], [q1[0] / uvs, q1[1] / uvs]); } }
  };
  // ---- draped polygon (earcut + subdivision so it follows the ground)
  const slab = (mt, ring, lift, uvs = 6, maxE = 14) => {
    let r = ring.slice(); if (r.length > 3 && r[0][0] === r[r.length - 1][0] && r[0][1] === r[r.length - 1][1]) r.pop();
    const tris = THREE.ShapeUtils.triangulateShape(r.map(p => new THREE.Vector2(p[0], p[1])), []);
    const emit = (a, b, c, n) => { const e1 = Math.hypot(b[0] - a[0], b[1] - a[1]), e2 = Math.hypot(c[0] - b[0], c[1] - b[1]), e3 = Math.hypot(a[0] - c[0], a[1] - c[1]), m = Math.max(e1, e2, e3);
      if (m > maxE && n < 12) { if (m === e1) { const q = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]; emit(a, q, c, n + 1); emit(q, b, c, n + 1); } else if (m === e2) { const q = [(b[0] + c[0]) / 2, (b[1] + c[1]) / 2]; emit(a, b, q, n + 1); emit(a, q, c, n + 1); } else { const q = [(c[0] + a[0]) / 2, (c[1] + a[1]) / 2]; emit(a, b, q, n + 1); emit(q, b, c, n + 1); } return; }
      const P = (p) => V(p[0], p[1], gz(p[0], p[1]) + lift), U = (p) => [p[0] / uvs, p[1] / uvs];
      // ShapeUtils winding is CW in map space for CCW input; make every tri face up
      const cr = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
      if (cr > 0) Bt.tri(mt, P(a), P(b), P(c), U(a), U(b), U(c)); else Bt.tri(mt, P(a), P(c), P(b), U(a), U(c), U(b)); };
    for (const t of tris) emit(r[t[0]], r[t[1]], r[t[2]], 0);
  };

  // ================= airside surfaces =================
  for (const ap of A.aprons) slab(apM, ap.f, LIFT.ap, 6);
  for (const t of A.taxiways) ribbon(twM, t.pts, t.w, LIFT.tw, 8);
  // taxiway yellow centrelines (0.5 m)
  for (const t of A.taxiways) for (let k = 0; k < t.pts.length - 1; k++) rect(yellowM, t.pts[k], t.pts[k + 1], 0, Math.hypot(t.pts[k + 1][0] - t.pts[k][0], t.pts[k + 1][1] - t.pts[k][1]), -0.25, 0.25, LIFT.tw + 0.025);
  // runways + markings
  const numTex = new Map();
  const numMat = (txt) => { if (numTex.has(txt)) return numTex.get(txt);
    const tx = ctex(128, 256, (g, w, h) => { g.clearRect(0, 0, w, h); g.fillStyle = '#ece9e0'; g.font = 'bold 150px Questrial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.save(); g.translate(w / 2, h / 2); g.scale(0.62, 1.55); g.fillText(txt, 0, 0); g.restore(); }, false);
    const m = decal(mat({ map: tx, alphaTest: 0.5 }), 3); numTex.set(txt, m); return m; };
  const numQuad = (txt, a, fx, fy, s, o, w, h, lift) => {   // digit block standing upright for a pilot landing in +f
    const nx = -fy, ny = fx, m = numMat(txt);
    const P = (ss, oo) => { const x = a[0] + fx * ss + nx * oo, y = a[1] + fy * ss + ny * oo; return V(x, y, gz(x, y) + lift); };
    Bt.quad(m, P(s, o + w / 2), P(s, o - w / 2), P(s + h, o - w / 2), P(s + h, o + w / 2), [0, 0], [1, 0], [1, 1], [0, 1]);
  };
  const RW = [];
  for (const r of A.runways) {
    const a = r.a, b = r.b, L = Math.hypot(b[0] - a[0], b[1] - a[1]), hw = r.w / 2, fx = (b[0] - a[0]) / L, fy = (b[1] - a[1]) / L;
    RW.push({ a, b, L, hw, fx, fy });
    rect(shoulderM, a, b, -60, L + 60, -hw - 7.5, -hw, LIFT.rw - 0.02, 8); rect(shoulderM, a, b, -60, L + 60, hw, hw + 7.5, LIFT.rw - 0.02, 8);
    rect(rwM, a, b, -60, L + 60, -hw, hw, LIFT.rw, 10);
    const mk = LIFT.mk;
    rect(whiteM, a, b, 0, L, hw - 1.8, hw - 0.9, mk); rect(whiteM, a, b, 0, L, -hw + 0.9, -hw + 1.8, mk);   // edge stripes
    for (let s = 120; s < L - 120; s += 60) rect(whiteM, a, b, s, s + 36, -0.45, 0.45, mk);                     // centreline dashes
    for (const [s0, dir, txt] of [[0, 1, r.la], [L, -1, r.lb]]) {   // each end: piano keys, number, touchdown + aiming point
      const S0 = (s) => dir > 0 ? s : L - s, kd = hw > 25 ? 12 : 8, kw = 1.8, gap = (hw - 3 - kd * kw) / (kd - 0.5);
      for (let k = 0; k < kd; k++) { const o = 3 + k * (kw + gap); for (const sg of [1, -1]) { const o0 = sg * o, o1 = sg * (o + kw); rect(whiteM, a, b, Math.min(S0(6), S0(36)), Math.max(S0(6), S0(36)), Math.min(o0, o1), Math.max(o0, o1), mk); } }
      // number: two digits side by side, read by a pilot landing in direction dir
      const e = dir > 0 ? a : b, f = [dir * fx, dir * fy];
      const dig = String(txt).padStart(2, '0');
      numQuad(dig[0], e, f[0], f[1], 48, 4.2, 7, 18, mk); numQuad(dig[1], e, f[0], f[1], 48, -4.2, 7, 18, mk);
      for (const s of [150, 450]) for (const sg of [1, -1]) { const o = sg * (hw * 0.45); rect(whiteM, a, b, Math.min(S0(s), S0(s + 22)), Math.max(S0(s), S0(s + 22)), Math.min(o - 3.4, o + 3.4), Math.max(o - 3.4, o + 3.4), mk); }
      for (const sg of [1, -1]) { const o = sg * (hw * 0.5); rect(whiteM, a, b, Math.min(S0(300), S0(345)), Math.max(S0(300), S0(345)), Math.min(o - 4.5, o + 4.5), Math.max(o - 4.5, o + 4.5), mk); }
    }
    // edge lights every 90 m (frangible stubs, no colliders; the lanes stay clear)
    for (let s = 0; s <= L + 0.1; s += 90) for (const sg of [1, -1]) { const o = sg * (hw + 1.5), x = a[0] + fx * s - fy * o, y = a[1] + fy * s + fx * o; K.box(x, y, gz(x, y), 0.25, 0.25, 0.45, s < 1 || s > L - 1 ? greenL : whiteL); }
  }
  // parking lots
  for (const p of A.parking || []) slab(pkM, p.f, LIFT.pk, 5);
  // lot lights on a 42 m grid inside each lot (solid poles with skateable bases)
  for (const p of A.parking || []) { const f = p.f; let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; for (const [x, y] of f) { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); }
    for (let x = x0 + 21; x < x1; x += 42) for (let y = y0 + 21; y < y1; y += 42) { if (!pip(x, y, f) || !pip(x + 6, y, f) || !pip(x - 6, y, f) || !pip(x, y + 6, f) || !pip(x, y - 6, f)) continue; const g = gz(x, y);
      K.box(x, y, g, 0.7, 0.7, 0.6, concD, { c: true, top: true }); K.cyl(x, y, g + 0.6, 0.11, 8.4, steel, { c: true, seg: 6 }); K.box(x, y, g + 9.0, 1.6, 0.5, 0.25, dark); } }

  // ================= roads (Airport Drive loop, Airport Road, Wayne Hicks Lane, airside service track) =================
  try { grp.add(buildRoadTile(A.roads.filter(r => r.k !== 'service'), ground, T)); } catch (e) { console.warn('airport roads', e); }
  // service lanes (curb lanes, lot access, the airside perimeter track): buildRoadTile drops service ways outside car corridors
  const svcM = decal(mat({ map: T.asphalt_old || T.asphalt, tint: 0xb4b0a8 }), 1);
  for (const r of A.roads) if (r.k === 'service') ribbon(svcM, r.pts, Math.max(5, r.w), LIFT.tw - 0.02, 8);

  // ================= buildings: hangars, ops, FBOs (OSM footprints, flat roofs) =================
  try { grp.add(buildBuildings({ buildings: A.buildings, tint: {} }, ground, T, col, () => true).group); } catch (e) { console.warn('airport bld', e); }
  // hangar doors on the face nearest the airside
  const airPts = []; for (const t of A.taxiways) for (const p of t.pts) airPts.push(p); for (const ap of A.aprons) for (const p of ap.f) airPts.push(p);
  const doorM = mat({ map: T.steel, tint: 0x7f8a92 });
  for (const b of A.buildings) { if (!b.hangar) continue; const f = b.f; let best = null;
    for (let i = 0; i < f.length; i++) { const p = f[i], q = f[(i + 1) % f.length], L = Math.hypot(q[0] - p[0], q[1] - p[1]); if (L < 10) continue; const mx = (p[0] + q[0]) / 2, my = (p[1] + q[1]) / 2;
      let d = 1e9; for (const s of airPts) d = Math.min(d, Math.hypot(s[0] - mx, s[1] - my)); if (!best || d < best.d) best = { d, p, q, L, mx, my }; }
    if (!best) continue; const { p, q, L, mx, my } = best, a = Math.atan2(q[1] - p[1], q[0] - p[0]);
    let cx = 0, cy = 0; for (const v of f) { cx += v[0]; cy += v[1]; } cx /= f.length; cy /= f.length;
    let nx = Math.sin(a), ny = -Math.cos(a); if ((mx - cx) * nx + (my - cy) * ny < 0) { nx = -nx; ny = -ny; }
    let gmin = 1e9; for (const v of f) gmin = Math.min(gmin, gz(v[0], v[1]));
    K.box(mx + nx * 0.12, my + ny * 0.12, gmin, L * 0.82, 0.12, b.e * 0.78, doorM, { a });
  }

  // ================= terminal (2009 footprint) =================
  const TF = A.terminal.f.slice(); { let ar = 0; for (let i = 0; i < TF.length; i++) { const p = TF[i], q = TF[(i + 1) % TF.length]; ar += p[0] * q[1] - q[0] * p[1]; } if (ar < 0) TF.reverse(); }
  let tmin = 1e9; for (const p of TF) tmin = Math.min(tmin, gz(p[0], p[1]));
  const tTop = tmin + A.terminal.e, tBase = tmin - 0.6;
  const facade = ctex(256, 256, (g, w, h) => {   // one 6 m bay, full 11.6 m height: plinth, glazed hall, band, ribbon window, fascia
    const Y = (m) => h - (m + 0.6) / 11.6 * h;
    g.fillStyle = '#d8cdb6'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#5c5850'; g.fillRect(0, Y(0.1), w, h - Y(0.1));
    g.fillStyle = '#3c5a66'; g.fillRect(0, Y(4.3), w, Y(0.1) - Y(4.3));
    g.fillStyle = 'rgba(190,220,230,0.35)'; for (let i = 0; i < 4; i++) g.fillRect(i * w / 4 + 6, Y(4.1), 10, Y(0.4) - Y(4.1));
    g.fillStyle = '#9aa0a2'; for (let i = 0; i <= 4; i++) g.fillRect(i * w / 4 - 2, Y(4.3), 4, Y(0.1) - Y(4.3)); g.fillRect(0, Y(2.4), w, 3);
    g.fillStyle = '#c9bea6'; g.fillRect(0, Y(6.2), w, Y(4.3) - Y(6.2));
    g.fillStyle = '#2f4e5a'; g.fillRect(0, Y(8.9), w, Y(6.2) - Y(8.9));
    g.fillStyle = '#9aa0a2'; for (let i = 0; i <= 2; i++) g.fillRect(i * w / 2 - 2, Y(8.9), 4, Y(6.2) - Y(8.9));
    g.fillStyle = '#e2d8c2'; g.fillRect(0, 0, w, Y(9.4)); g.fillStyle = '#a8462e'; g.fillRect(0, Y(9.4), w, 5);   // 90s rust trim line
  }, true);
  const facM = mat({ map: facade });
  { let per = 0; for (let i = 0; i < TF.length; i++) { const p = TF[i], q = TF[(i + 1) % TF.length], L = Math.hypot(q[0] - p[0], q[1] - p[1]); if (L < 0.05) continue;
      // footprint is CCW (shapely exterior) → outward normal on the right of p→q
      Bt.quad(facM, V(p[0], p[1], tBase), V(q[0], q[1], tBase), V(q[0], q[1], tTop), V(p[0], p[1], tTop), [per / 6, 0], [(per + L) / 6, 0], [(per + L) / 6, 1], [per / 6, 1], false); per += L; }
    let area = 0; for (let i = 0; i < TF.length; i++) { const p = TF[i], q = TF[(i + 1) % TF.length]; area += p[0] * q[1] - q[0] * p[1]; }
    if (area < 0) console.warn('terminal footprint CW');
    slab(roofM, TF.map(p => p), 0, 5, 1e9);   // flat roof: reuse slab with lift 0 then lift to tTop below
    col.addRing(TF, true, { zTop: tTop, kind: 'wall' });
    let mnx = 1e9, mny = 1e9, mxx = -1e9, mxy = -1e9; for (const [x, y] of TF) { mnx = Math.min(mnx, x); mny = Math.min(mny, y); mxx = Math.max(mxx, x); mxy = Math.max(mxy, y); }
    col.addPlatform({ minx: mnx, miny: mny, maxx: mxx, maxy: mxy, top: tTop, h: (x, y) => pip(x, y, TF) ? tTop : null });
  }
  // the roof slab went in at ground height: move those verts up to the roof (last-added roofM batch)
  { const B = Bt.get(roofM); for (let i = 1; i < B.p.length; i += 3) B.p[i] = tTop + 0.02; }
  // rooftop plant + parapet caps (skate ledges)
  const tc = TF.reduce((s, p) => [s[0] + p[0] / TF.length, s[1] + p[1] / TF.length], [0, 0]);
  for (const [dx, dy, sx, sy, h] of [[0, 0, 14, 9, 2.6], [22, 24, 9, 6, 2.0], [-18, -20, 8, 6, 1.6], [34, 46, 6, 5, 1.4]]) { const x = tc[0] + dx, y = tc[1] + dy; if (!pip(x, y, TF)) continue; K.box(x, y, tTop, sx, sy, h, concD, { a: 0.83, c: true, top: true }); }
  // landside face: the long straight SE edge
  let LS = null; for (let i = 0; i < TF.length; i++) { const p = TF[i], q = TF[(i + 1) % TF.length], L = Math.hypot(q[0] - p[0], q[1] - p[1]); if (!LS || L > LS.L) { const mx = (p[0] + q[0]) / 2, my = (p[1] + q[1]) / 2; if (mx - tc[0] - (my - tc[1]) > 0) LS = { p, q, L, mx, my }; } }
  if (LS) {
    const a = Math.atan2(LS.q[1] - LS.p[1], LS.q[0] - LS.p[0]), ux = Math.cos(a), uy = Math.sin(a); let nx = uy, ny = -ux; if ((LS.mx - tc[0]) * nx + (LS.my - tc[1]) * ny < 0) { nx = -nx; ny = -ny; }
    const cz = gz(LS.mx + nx * 6, LS.my + ny * 6);
    // canopy over the curb (walkable / skateable top), columns with colliders
    const cl = Math.min(80, LS.L - 10);
    K.box(LS.mx + nx * 4.5, LS.my + ny * 4.5, cz + 4.4, cl, 9, 0.5, conc, { a, top: true });
    K.box(LS.mx + nx * 8.9, LS.my + ny * 8.9, cz + 4.2, cl, 0.25, 0.9, trimR, { a });
    for (let s = -cl / 2 + 3; s <= cl / 2 - 3 + 0.01; s += 10) { const x = LS.mx + ux * s + nx * 8.2, y = LS.my + uy * s + ny * 8.2; K.cyl(x, y, cz, 0.28, 4.4, steel, { c: true, seg: 8 }); }
    // sign band above the canopy: parody name, never the real one
    const sg = signTex(1024, 96, '#1f2c42', [{ t: 'EXE  INTERNATIONAL  AIRPORT', size: 62, color: '#f1ede2' }], { grime: 60 });
    const sm = mat({ map: sg });
    K.plane(LS.mx + nx * 0.2, LS.my + ny * 0.2, tmin + 7.6, 40, 3.75, sm, Math.atan2(nx, -ny));
    // curb: low skateable kerb + bollards; flagpoles (Canada + Métis) on the island
    K.box(LS.mx + nx * 9.6, LS.my + ny * 9.6, cz, cl, 0.35, 0.16, conc, { a, c: false, top: true });
    K.grind?.('rail_abs', [[LS.mx - ux * cl / 2 + nx * 9.6, LS.my - uy * cl / 2 + ny * 9.6, cz + 0.16], [LS.mx + ux * cl / 2 + nx * 9.6, LS.my + uy * cl / 2 + ny * 9.6, cz + 0.16]]);
    const fx0 = LS.mx + nx * 22, fy0 = LS.my + ny * 22;
    try { grp.add(buildFlagpoles(ground, [{ x: fx0 - ux * 6, y: fy0 - uy * 6, h: 10, flag: 'canada', yaw: 0.7 }, { x: fx0, y: fy0, h: 10, flag: 'metis', yaw: 0.7 }, { x: fx0 + ux * 6, y: fy0 + uy * 6, h: 10, flag: 'canada', yaw: 0.7 }], col)); } catch (e) { console.warn('airport flags', e); }
    A._front = { x: LS.mx, y: LS.my, nx, ny, ux, uy };
  }
  // jet bridges (4 of the 2009 bridges that survive in OSM on the old block)
  const brM = mat({ map: T.steel, tint: 0xb8b4aa });
  for (const br of A.bridges) {
    const z0 = gz(br[0][0], br[0][1]) + 3.4;
    for (let i = 0; i < br.length - 1; i++) { const p = br[i], q = br[i + 1], L = Math.hypot(q[0] - p[0], q[1] - p[1]), a = Math.atan2(q[1] - p[1], q[0] - p[0]);
      K.box((p[0] + q[0]) / 2, (p[1] + q[1]) / 2, z0, L + 1.2, 2.9, 2.9, brM, { a, top: true });
      col.addBox((p[0] + q[0]) / 2, (p[1] + q[1]) / 2, L + 1.2, 2.9, a, { zTop: z0 + 2.9, zBot: z0, kind: 'wall' }); }
    const m = br[br.length - 2], [lx, ly] = [m[0], m[1]], gl = gz(lx, ly);
    K.box(lx, ly, gl, 1.2, 3.2, 0.6, dark, { c: true, top: true }); K.cyl(lx - 0.9, ly, gl + 0.6, 0.22, z0 - gl - 0.6, steel, { c: true, seg: 6 }); K.cyl(lx + 0.9, ly, gl + 0.6, 0.22, z0 - gl - 0.6, steel, { c: true, seg: 6 });
    K.cyl(br[0][0], br[0][1], gz(br[0][0], br[0][1]), 1.6, z0 + 2.9 - gz(br[0][0], br[0][1]), concD, { c: true, top: true, seg: 8 });   // rotunda
  }

  // ================= control tower =================
  { const tf = A.tower.f, [cx, cy] = A.tower.c; let g0 = 1e9; for (const p of tf) g0 = Math.min(g0, gz(p[0], p[1]));
    const ring = tf.slice(); let ar = 0; for (let i = 0; i < ring.length; i++) { const p = ring[i], q = ring[(i + 1) % ring.length]; ar += p[0] * q[1] - q[0] * p[1]; } if (ar < 0) ring.reverse();
    const bt = g0 + 7.5; let per = 0;
    for (let i = 0; i < ring.length; i++) { const p = ring[i], q = ring[(i + 1) % ring.length], L = Math.hypot(q[0] - p[0], q[1] - p[1]); Bt.quad(facM, V(p[0], p[1], g0 - 0.5), V(q[0], q[1], g0 - 0.5), V(q[0], q[1], bt), V(p[0], p[1], bt), [per / 6, 0.2], [(per + L) / 6, 0.2], [(per + L) / 6, 0.85], [per / 6, 0.85], false); per += L; }
    slab(roofM, ring, 0, 5, 1e9);   // lifted with the other roof verts below
    col.addRing(ring, true, { zTop: bt, kind: 'wall' });
    let mnx = 1e9, mny = 1e9, mxx = -1e9, mxy = -1e9; for (const [x, y] of ring) { mnx = Math.min(mnx, x); mny = Math.min(mny, y); mxx = Math.max(mxx, x); mxy = Math.max(mxy, y); }
    col.addPlatform({ minx: mnx, miny: mny, maxx: mxx, maxy: mxy, top: bt, h: (x, y) => pip(x, y, ring) ? bt : null });
    A._towerRoof = { ring, bt };
    const sx = cx, sy = cy, H = 31;
    K.cyl(sx, sy, bt, 3.0, H - 7.5, conc, { c: true, seg: 8 });
    K.cyl(sx, sy, g0 + H, 4.0, 1.0, concD, { r2: 4.8, seg: 8, top: true });
    K.cyl(sx, sy, g0 + H + 1.0, 4.8, 3.6, glassM, { r2: 5.2, seg: 8 });
    K.cyl(sx, sy, g0 + H + 4.6, 5.6, 0.7, concD, { r2: 5.0, seg: 8, top: true });
    K.cyl(sx, sy, g0 + H + 5.3, 0.12, 6, steel, { seg: 4 }); K.cyl(sx + 2, sy + 1, g0 + H + 5.3, 0.08, 3.5, steel, { seg: 4 });
    K.box(sx, sy, g0 + H + 10.8, 0.4, 0.4, 0.4, redM);
  }
  // lift the tower base roof slab too (both roof slabs share roofM; terminal roof already at tTop, tower roof needs bt)
  { const B = Bt.get(roofM), tr = A._towerRoof; if (tr) for (let i = 0; i < B.p.length; i += 3) { const x = B.p[i], y = -B.p[i + 2]; if (pip(x, y, tr.ring)) B.p[i + 1] = tr.bt + 0.02; } }

  // ================= parked period airliners + ground vehicles (on aprons only) =================
  const onLane = (x, y, pad) => { for (const r of RW) { const dx = x - r.a[0], dy = y - r.a[1], s = dx * r.fx + dy * r.fy, o = -dx * r.fy + dy * r.fx; if (s > -80 && s < r.L + 80 && Math.abs(o) < r.hw + 8 + pad) return true; }
    for (const t of A.taxiways) for (let k = 0; k < t.pts.length - 1; k++) { const a = t.pts[k], b = t.pts[k + 1], ddx = b[0] - a[0], ddy = b[1] - a[1], L2 = ddx * ddx + ddy * ddy || 1, u = Math.max(0, Math.min(1, ((x - a[0]) * ddx + (y - a[1]) * ddy) / L2)); if (Math.hypot(x - a[0] - ddx * u, y - a[1] - ddy * u) < t.w / 2 + pad) return true; } return false; };
  const white = mat(0xeceae4), grey = mat(0x9a9c9e), belly = mat(0x6c7074);
  const liv = {
    westjest: { name: 'WestJest', tail: mat(0x0f8f9a), stripe: mat(0x1d3a6e), font: '#1d3a6e' },
    canuck: { name: 'Air Canuck', tail: mat(0xb81f2a), stripe: mat(0x3a3d42), font: '#3a3d42' },
    express: { name: 'Canuck Express', tail: mat(0xb81f2a), stripe: mat(0xb81f2a), font: '#b81f2a' },
  };
  const name = new Map();
  const nameMat = (L) => { if (!name.has(L.name)) name.set(L.name, mat({ map: signTex(512, 64, '#eceae4', [{ t: L.name, size: 46, color: L.font }], { grime: 20 }) })); return name.get(L.name); };
  const plane = (x, y, hd, kind, L) => {
    const sp = kind === 'dash8' ? { len: 22.3, r: 1.35, span: 25.9, zc: 2.6, fin: 6.0, high: 1 } : kind === 'a320' ? { len: 37.6, r: 1.98, span: 34.1, zc: 3.0, fin: 6.4 } : { len: 33.6, r: 1.88, span: 34.3, zc: 2.9, fin: 6.6 };
    const fx = Math.cos(hd), fy = Math.sin(hd), lx = -fy, ly = fx, g = gz(x, y), zc = g + sp.zc;
    const at = (u, v) => [x + fx * u + lx * v, y + fy * u + ly * v];
    const body = sp.len - 2 * sp.r * 1.6;
    // fuselage (cylinder along heading), nose + tail cones
    K.cyl(x, y, zc - body / 2, sp.r, body, white, { rz: Math.PI / 2, a: hd, seg: 10 });
    { const [nx_, ny_] = at(body / 2 + sp.r * 0.8, 0); K.cyl(nx_, ny_, zc - sp.r * 0.8, sp.r, sp.r * 1.6, white, { r2: sp.r * 0.25, rz: -Math.PI / 2, a: hd, seg: 10 }); }
    { const [tx, ty] = at(-body / 2 - sp.r * 1.1, 0); K.cyl(tx, ty, zc - sp.r * 1.1 + sp.r * 0.35, sp.r, sp.r * 2.2, white, { r2: sp.r * 0.3, rz: Math.PI / 2, a: hd, seg: 10 }); }
    // cheat-line + name on both sides, cockpit windows
    for (const sgn of [1, -1]) { const [px, py] = at(0, sgn * (sp.r + 0.02)); K.box(px, py, zc - 0.55, body * 0.98, 0.04, 0.32, L.stripe, { a: hd });
      const [qx, qy] = at(body * 0.12, sgn * (sp.r + 0.03)); K.plane(qx, qy, zc + 0.75, body * 0.42, body * 0.42 / 8, nameMat(L), hd + (sgn > 0 ? Math.PI : 0));
      const [wx, wy] = at(body / 2 + sp.r * 0.35, sgn * sp.r * 0.72); K.box(wx, wy, zc + 0.35, 1.0, 0.05, 0.4, dark, { a: hd + sgn * 0.5 }); }
    // wings (swept boxes), engines, stabs, fin
    const wz = sp.high ? zc + sp.r * 0.85 : zc - sp.r * 0.55, sw = sp.high ? 0.02 : 0.42, half = sp.span / 2;
    for (const sgn of [1, -1]) {
      const a2 = hd - sgn * sw, ux = Math.cos(a2 + sgn * Math.PI / 2), uy = Math.sin(a2 + sgn * Math.PI / 2), [rx, ry] = at(sp.high ? 0.5 : -0.5, 0);
      const cx = rx + ux * (half / 2 + sp.r * 0.3), cy = ry + uy * (half / 2 + sp.r * 0.3);
      K.box(cx, cy, wz, sp.high ? 2.6 : 4.2, half, 0.32, grey, { a: hd - sgn * sw * 0.9, top: true });
      const [ex, ey] = [rx + ux * half * 0.36 - fx * 0.0, ry + uy * half * 0.36];
      if (kind === 'dash8') { K.cyl(ex + fx * 1.2, ey + fy * 1.2, wz - 0.4 - 1.6, 0.55, 3.2, white, { rz: -Math.PI / 2, a: hd, seg: 8 }); K.box(ex + fx * 3.0, ey + fy * 3.0, wz - 0.4 - 1.6, 0.1, 3.8, 0.25, dark, { a: hd }); }
      else { const ez = wz - 1.1; K.cyl(ex + fx * 1.4, ey + fy * 1.4, ez - 1.6, 0.85, 3.2, grey, { rz: -Math.PI / 2, a: hd, seg: 10, r2: 0.9 }); col.addCircle(ex + fx * 1.4, ey + fy * 1.4, 1.0, { zTop: ez + 0.9, kind: 'wall' }); }
      const sh = sp.high ? 4.0 : sp.span * 0.2, [sx, sy] = at(-body / 2 - sp.r * 1.4, sgn * (sh / 2 + (sp.high ? 0.2 : sp.r * 0.45))); K.box(sx, sy, sp.high ? zc + sp.r + sp.fin - 0.4 : zc + 0.2, 2.6, sh, 0.2, sp.high ? L.tail : grey, { a: hd - sgn * sw * 0.8, top: true });
    }
    { const [tx, ty] = at(-body / 2 - sp.r * 1.2, 0); K.box(tx + fx * 0.6, ty + fy * 0.6, zc + sp.r * 0.6, 6.4, 0.35, sp.fin * 0.45, L.tail, { a: hd }); K.box(tx - fx * 0.9, ty - fy * 0.9, zc + sp.r * 0.6 + sp.fin * 0.45, 4.0, 0.33, sp.fin * 0.55, L.tail, { a: hd }); K.box(tx - fx * 0.4, ty - fy * 0.4, zc + sp.r * 0.6 + sp.fin * 0.45, 3.0, 0.38, 0.6, L.stripe, { a: hd }); }
    // gear
    for (const [u, v] of [[body / 2 + sp.r * 0.2, 0], [-1.0, 2.6], [-1.0, -2.6]]) { const [gx, gy] = at(u, v); K.cyl(gx, gy, g, 0.45, 0.5, dark, { rz: Math.PI / 2, a: hd + Math.PI / 2, seg: 8 }); K.cyl(gx, gy, g + 0.4, 0.09, zc - sp.r * 0.8 - g - 0.4, steel, { seg: 5 }); }
    // collision: solid fuselage, skateable top; wings are platforms you can walk under
    col.addBox(x, y, sp.len - 1.2, sp.r * 2, hd, { zTop: zc + sp.r, zBot: g - 0.5, kind: 'wall' });
    col.addPlatform(boxPlatform(x, y, body, sp.r * 0.9, hd, zc + sp.r));
    return { at, fx, fy, lx, ly, g, sp };
  };
  const tug = (x, y, a) => { const g = gz(x, y), fx = Math.cos(a), fy = Math.sin(a); K.box(x, y, g + 0.35, 3.0, 1.6, 0.8, tugY, { a, c: true, top: true }); K.box(x - fx * 0.7, y - fy * 0.7, g + 1.15, 1.1, 1.4, 0.9, dark, { a, c: true, top: true });
    for (const [u, v] of [[1, 0.8], [1, -0.8], [-1, 0.8], [-1, -0.8]]) K.cyl(x + fx * u - fy * v, y + fy * u + fx * v, g, 0.35, 0.3, dark, { rz: Math.PI / 2, a: a + Math.PI / 2, seg: 8 }); };
  const cart = (x, y, a) => { const g = gz(x, y); K.box(x, y, g + 0.35, 3.0, 1.6, 0.12, steel, { a, top: true }); K.box(x, y, g + 0.47, 2.8, 1.5, 1.4, cartG, { a, c: true, top: true }); K.box(x, y, g + 1.87, 3.0, 1.6, 0.06, cartB, { a, top: true }); };
  const fuel = (x, y, a) => { const g = gz(x, y), fx = Math.cos(a), fy = Math.sin(a); K.box(x + fx * 3.2, y + fy * 3.2, g + 0.5, 2.0, 2.4, 2.0, truckW, { a, c: true, top: true }); K.box(x - fx * 1.2, y - fy * 1.2, g + 0.5, 6.4, 2.4, 0.4, dark, { a, c: true });
    K.cyl(x - fx * 1.2, y - fy * 1.2, g + 0.9 - 3.0, 1.15, 6.0, tankW, { rz: Math.PI / 2, a, seg: 10 }); col.addBox(x - fx * 1.2, y - fy * 1.2, 6.2, 2.4, a, { zTop: g + 3.1, kind: 'wall' }); col.addPlatform(boxPlatform(x - fx * 1.2, y - fy * 1.2, 6.0, 1.2, a, g + 3.15));
    K.box(x - fx * 1.2, y - fy * 1.2, g + 1.2, 6.1, 2.42, 0.4, redM, { a }); };
  const stairs = (x, y, a) => { const g = gz(x, y), fx = Math.cos(a), fy = Math.sin(a); K.box(x, y, g + 0.4, 5.0, 2.2, 0.6, truckW, { a, c: true, top: true });
    for (let k = 0; k < 8; k++) K.box(x - fx * (1.8 - k * 0.45), y - fy * (1.8 - k * 0.45), g + 1.0 + k * 0.33, 0.5, 1.4, 0.12, steel, { a, top: true }); };
  const sites = [];
  const place = (b, kind, L) => { const door = b[b.length - 1];
    // nose-in, heading toward the terminal (perpendicular to the bridge run), door on the left at the bridge head
    const run = Math.atan2(b[0][1] - b[1][1], b[0][0] - b[1][0]);   // from bridge head back to the terminal
    const fx = Math.cos(run), fy = Math.sin(run), lx = -fy, ly = fx;
    const sp = kind === 'a320' ? { len: 37.6, r: 1.98 } : { len: 33.6, r: 1.88 };
    const cx = door[0] - fx * (sp.len / 2 - 5.5) - lx * (sp.r + 0.4), cy = door[1] - fy * (sp.len / 2 - 5.5) - ly * (sp.r + 0.4);
    return plane(cx, cy, run, kind, L); };
  if (A.bridges[0]) sites.push(place(A.bridges[0], '737', liv.westjest));
  if (A.bridges[2]) sites.push(place(A.bridges[2], 'a320', liv.canuck));
  // a Dash 8 on a ground-loading stand just past the bridges, nose toward the terminal
  if (A.bridges[3]) { const b = A.bridges[3], run = Math.atan2(b[0][1] - b[1][1], b[0][0] - b[1][0]), fx = Math.cos(run), fy = Math.sin(run);
    const x = b[0][0] - fx * 34 - fy * 38, y = b[0][1] - fy * 34 + fx * 38; if (!onLane(x, y, 16)) sites.push(plane(x, y, run, 'dash8', liv.express)); }
  // ground vehicles around each airliner (right side + behind the wing), skipped if they would sit on a lane
  for (const s of sites) { const { at, fx, fy } = s, hd = Math.atan2(fy, fx);
    const P = (u, v) => at(u, v);
    const items = [[() => tug, P(-4, -9), hd + Math.PI / 2], [() => cart, P(-8.5, -11), hd], [() => cart, P(-12.3, -11), hd], [() => fuel, P(1.5, -14), hd + 0.15], [() => stairs, P(s.sp.len * 0.36, -s.sp.r - 2.2), hd]];
    for (const [f, [x, y], a] of items) if (!onLane(x, y, 3)) f()(x, y, a); }
  // windsock by the 27 threshold, clear of the strip
  { const r = RW[0]; if (r) { const s = 260, o = r.hw + 95, x = r.a[0] + r.fx * s - r.fy * o, y = r.a[1] + r.fy * s + r.fx * o, g = gz(x, y);
    K.cyl(x, y, g, 0.08, 6, steel, { c: true, seg: 6 }); K.cyl(x + 1.2, y, g + 5.6, 0.45, 2.6, orangeM, { r2: 0.2, rz: Math.PI / 2, seg: 8 }); } }
  // entrance monument on Airport Drive
  { const x = -1772, y = 5600, g = gz(x, y), a = Math.PI / 2 - 0.12;
    const sm = mat({ map: signTex(512, 160, '#1f2c42', [{ t: 'EXE', size: 84, color: '#f1ede2', y: 58 }, { t: 'INTERNATIONAL AIRPORT', size: 34, color: '#d6cbb0', y: 122 }], { grime: 40 }) });
    K.box(x, y, g, 7.0, 1.2, 0.6, concD, { a, c: true, top: true }); K.box(x, y, g + 0.6, 6.4, 0.8, 2.2, conc, { a, c: true, top: true });
    const c = Math.cos(a), s = Math.sin(a); for (const sg of [1, -1]) K.plane(x - s * 0.42 * sg, y + c * 0.42 * sg, g + 1.7, 6.0, 1.9, sm, a + (sg > 0 ? Math.PI : 0)); }

  Bt.build(grp); K.build(grp);
  return { grp, runways: RW };
}
