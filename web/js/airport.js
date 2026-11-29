// m54 — EXE International Airport: a parody of the 2009 Saskatoon airport, laid out from OSM (tools/m54_build_airport.py →
// data/east/airport.json). Runways 09/27 + 15/33 with markings, taxiways, aprons, the pre-2012 terminal (the round-ended pier
// is the 2012–15 expansion and is left out), the tower, hangars, parking, Airport Drive, a few parked period airliners and
// ground vehicles. Everything is solid where it looks solid and walkable / skateable on top; runway lanes stay clear.
import * as THREE from 'three';
import { V, buildBuildings, buildRoadTile, boxPlatform, glowMaterial } from './world.js';
import { Kit, mat, signTex, ctex, pip, sstep, rng } from './kit3.js';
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
  ctx.putImageData(src, i0, j0);
  // m56: landside (terminal, hangars, industrial blocks S/E of the field) read as dusty tan lawn from the air. Repaint lawn classes
  // (1/2/4) to class 15 = airport grass, with the blend weight in blue (0..127, under the shader's snow threshold) ramping in over
  // ~160 m so it meets the city lawn without a seam. Roads / lots / gravel classes are left alone, so they stay crisp. No mesh.
  { const LX0 = -2420, LX1 = -700, LY0 = 4980, LY1 = 6460, RAMP = 160, AX0 = -4480, AY1 = 7620;   // m56 q2: also under the airside turf (gaps by the runway read as a lawn seam)
    const a0 = Math.max(0, Math.floor((AX0 - x0) / st)), a1 = Math.min(img.width - 1, Math.ceil((LX1 - x0) / st));
    const b0 = Math.max(0, Math.floor(H - 1 - (AY1 - L.y0) / st)), b1 = Math.min(H - 1, Math.ceil(H - 1 - (LY0 - L.y0) / st));
    const ww = a1 - a0 + 1, hh = b1 - b0 + 1, im2 = ctx.getImageData(a0, b0, ww, hh), e = im2.data;
    const fd = (u) => { u = Math.max(0, Math.min(1, u)); return u * u * (3 - 2 * u); };
    let n2 = 0;
    for (let jj = 0; jj < hh; jj++) for (let ii = 0; ii < ww; ii++) { const k = (jj * ww + ii) * 4, cl = e[k]; if (cl !== 1 && cl !== 2 && cl !== 4) continue;
      const x = x0 + (a0 + ii) * st, y = L.y0 + (H - 1 - (b0 + jj)) * st;
      const t1 = (x > LX0 && y < LY1) ? fd(Math.min(x - LX0, LX1 - x, y - LY0, LY1 - y) / RAMP) : 0;
      const t2 = (x <= -2100 && x >= AX0) ? fd(Math.min(x - AX0, y - LY0) / RAMP) * fd(Math.hypot(Math.max(0, x + 4300), Math.max(0, y - 6420)) / RAMP) * (x < -4300 && y < 6420 ? 0 : 1) : 0;
      const t = Math.max(t1, t2); if (t <= 0.02) continue;
      e[k] = 15; e[k + 1] = 0; e[k + 2] = Math.round(t * 127); n2++; }
    ctx.putImageData(im2, a0, b0); tex.userData.airportGrass = n2; }
  tex.image = c; tex.needsUpdate = true; tex.userData.airportPaint = n || 1;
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

export function buildAirport({ root, S, ground, T, col, A, roads: ROADS }) {
  if (!A) return null;
  const grp = new THREE.Group(); grp.name = 'airport'; root.add(grp);
  const gz = (x, y) => ground.at(x, y);
  const Bt = new Batch(), K = new Kit({ col, ground, name: 'airport-kit' });
  // materials
  const rwM = decal(mat({ map: T.asphalt, tint: 0x969490 }), 1), twM = decal(mat({ map: T.asphalt, tint: 0xa8a69f }), 1);
  const apM = decal(mat({ map: T.concrete, tint: 0xc4c0b6 }), 1), pkM = decal(mat({ map: T.concrete, tint: 0xb2b0aa }), 1);
  const whiteM = decal(mat(0xe6e4dc), 3), yellowM = decal(mat(0xd6a826), 3), shoulderM = decal(mat({ map: T.asphalt, tint: 0xbab6ac }), 1);   // m56: shoulders read as black gutters (asphalt_old + dark tint)
  const conc = mat({ map: T.concrete, tint: 0xd0c8b8 }), concD = mat({ map: T.concrete, tint: 0x9c968a }), steel = mat({ map: T.steel, tint: 0xa8acae });
  const dark = mat(0x26282a), glassM = mat(0x2e4650), roofM = mat({ map: T.concrete, tint: 0xb4b0a8 }), redM = mat(0xb02a22), orangeM = mat(0xe06a18);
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

  // ================= m55 airfield grass: mown autumn turf over the airside (the lawn shader reads as dusty dirt from the air) =================
  // Adaptive draped mesh (64 m cells, split to 8 m where the ground bends or an edge crosses), clipped smoothly along the airside
  // boundary, car roads and the shoreline. Pavement keeps a stronger polygon offset, so runways / taxiways / aprons stay crisp on top.
  const AIRSIDE_B = [[-2100, 5100], [-2100, 6000], [-2020, 6113], [-1872, 6250], [-1789, 6305], [-1450, 6232], [-1217, 6180], [-860, 6160]];
  {
    const X0 = -4480, X1 = -860, Y0 = 5100, Y1 = 7520, LIFTG = 0.19;
    const dSeg = (x, y, a, b) => { const dx = b[0] - a[0], dy = b[1] - a[1], L2 = dx * dx + dy * dy || 1, t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (y - a[1]) * dy) / L2)); return Math.hypot(x - a[0] - dx * t, y - a[1] - dy * t); };
    const yB = (x) => { for (let i = 2; i < AIRSIDE_B.length; i++) { const p = AIRSIDE_B[i - 1], q = AIRSIDE_B[i]; if (x <= q[0]) return p[1] + (q[1] - p[1]) * (x - p[0]) / (q[0] - p[0]); } return AIRSIDE_B[AIRSIDE_B.length - 1][1]; };
    const landside = (x, y) => x > -2100 && y < yB(x);
    const fB = (x, y) => { let d = 1e9; for (let i = 0; i < AIRSIDE_B.length - 1; i++) d = Math.min(d, dSeg(x, y, AIRSIDE_B[i], AIRSIDE_B[i + 1])); if (x < -2100 && y < 6000) d = Math.min(d, -2100 - x); return landside(x, y) ? -d : d; };
    const cr = []; for (const r of (ROADS || A.roads)) if (r.k !== 'service' && r.pts && r.pts.length > 1 && r.pts.some(q => q[0] > X0 - 60 && q[0] < X1 + 60 && q[1] > Y0 - 60 && q[1] < Y1 + 60)) for (let k = 0; k < r.pts.length - 1; k++) { const a = r.pts[k], b = r.pts[k + 1];
      cr.push([a, b, (r.w || 8) / 2 + 1.2, Math.min(a[0], b[0]) - 40, Math.max(a[0], b[0]) + 40, Math.min(a[1], b[1]) - 40, Math.max(a[1], b[1]) + 40]); }
    const fR = (x, y) => { let d = 1e9; for (const [a, b, hw, x0, x1, y0, y1] of cr) { if (x < x0 || x > x1 || y < y0 || y > y1) continue; d = Math.min(d, dSeg(x, y, a, b) - hw); } return d; };
    // m55b: the landside open ground inside the airport block (x -2100..-1120, y >= 5440: lc lots already cleared there) is mown too
    // (m55b tried mowing the landside too: city road strips sit only 8-14 cm up and 16 m cells cannot clip them cleanly, so it stays airside-only)
    const fRegion = (x, y) => fB(x, y);
    const field = (x, y) => Math.min(fRegion(x, y), fR(x, y), (gz(x, y) - 2.2) * 4, (x < -4300 && y < 6420) ? -1 : 1e9);
    // pavement rectangles (runways + taxiway segments) to skip cells that are fully paved over
    const pav = []; for (const r of A.runways) pav.push([r.a, r.b, r.w / 2 + 7]); for (const t of A.taxiways) for (let k = 0; k < t.pts.length - 1; k++) pav.push([t.pts[k], t.pts[k + 1], t.w / 2]);
    const paved = (x, y, m) => { for (const [a, b, hw] of pav) if (dSeg(x, y, a, b) < hw - m) return true; return false; };
    // turf tile: 24 m across the mowing direction (light / dark bands), straw + olive blades
    // m56: 256 px over 32 m (12.5 cm texels) with finer, lower-contrast blades: the 128 px tile magnified into camo blotches at eye level
    const turf = ctex(256, 256, (g, w, h) => { const R = rng(55);
      g.fillStyle = '#96906a'; g.fillRect(0, 0, w, h);
      for (let i = 0; i < 14000; i++) { const t = R(), c = t < 0.28 ? [128, 128, 86] : t < 0.5 ? [142, 138, 94] : t < 0.84 ? [160, 151, 106] : [174, 163, 117];
        const k = 0.92 + R() * 0.16; g.fillStyle = `rgb(${c[0] * k | 0},${c[1] * k | 0},${c[2] * k | 0})`; g.fillRect(R() * w | 0, R() * h | 0, 1, 1 + (R() * 3 | 0)); }
      const im = g.getImageData(0, 0, w, h), d = im.data;
      for (let y = 0; y < h; y++) { const band = 1 + 0.014 * Math.tanh(Math.sin((y + 0.5) / h * Math.PI * 2) * 3); for (let x = 0; x < w; x++) { const k = (y * w + x) * 4; d[k] = Math.min(255, d[k] * band); d[k + 1] = Math.min(255, d[k + 1] * band); d[k + 2] = Math.min(255, d[k + 2] * band); } }
      g.putImageData(im, 0, 0); }, true);
    const grassM = mat({ map: turf, vertexColors: true, upFlat: true }); grassM.polygonOffset = true; grassM.polygonOffsetFactor = -0.5; grassM.polygonOffsetUnits = -1;
    const DX = -0.9773, DY = 0.2117;   // 09/27 heading: mowing runs parallel to the main runway
    const hsh = (i, j) => { const n = Math.abs(Math.sin(i * 12.9898 + j * 78.233) * 43758.5453); return n - Math.floor(n); };
    const vn = (x, y) => { const i = Math.floor(x), j = Math.floor(y), fx = x - i, fy = y - j, u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy);
      return hsh(i, j) * (1 - u) * (1 - v) + hsh(i + 1, j) * u * (1 - v) + hsh(i, j + 1) * (1 - u) * v + hsh(i + 1, j + 1) * u * v; };
    const pos = [], uvA = [], colA = [];
    const vert = (x, y) => { const z = gz(x, y) + LIFTG, n = vn(x / 260, y / 260) * 0.7 + vn(x / 90 + 5.3, y / 90 + 1.7) * 0.3;
      const straw = sstep(0.42, 0.66, n), green = 1 - sstep(0.28, 0.46, n);
      let rr = 1.0 + 0.10 * straw - 0.06 * green, gg = 1.0 + 0.04 * straw + 0.03 * green, bb = 0.97 - 0.08 * straw - 0.02 * green;
      // fade toward the surrounding lawn tone near the fence line and the outer edges so the airside meets it softly
      const eD = Math.min(/* m56: landside is now class-15 airport grass, so no fade at the fence / E / S edges */ (x < -4220 && y < 6500) ? Math.hypot(Math.max(0, x + 4300), Math.max(0, y - 6420)) : 1e9), tone = sstep(4, 110, eD);
      rr = rr * tone + 1.30 * (1 - tone); gg = gg * tone + 1.08 * (1 - tone); bb = bb * tone + 1.38 * (1 - tone);
      return { x, y, z, u: (x * DX + y * DY) / 32, v: (-x * DY + y * DX) / 32, c: [rr, gg, bb] }; };
    const emit = (P, Q, R) => { for (const p of [P, Q, R]) { const w = V(p.x, p.y, p.z); pos.push(w.x, w.y, w.z); uvA.push(p.u, p.v); colA.push(...p.c); } };
    const lerpP = (a, b, t) => ({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t, z: a.z + (b.z - a.z) * t, u: a.u + (b.u - a.u) * t, v: a.v + (b.v - a.v) * t, c: a.c.map((c, k) => c + (b.c[k] - c) * t), f: 0 });
    const clipEmit = (tri) => { const out = []; for (let k = 0; k < 3; k++) { const c = tri[k], n = tri[(k + 1) % 3]; if (c.f >= 0) out.push(c); if ((c.f >= 0) !== (n.f >= 0)) out.push(lerpP(c, n, c.f / (c.f - n.f))); }
      for (let k = 1; k + 1 < out.length; k++) emit(out[0], out[k], out[k + 1]); };
    const TS = {}; A._turfStats = TS;
    const leaf = (x, y, s) => { TS[s] = (TS[s] || 0) + 1; const C = [[x, y], [x + s, y], [x + s, y + s], [x, y + s]].map(([px, py]) => { const v = vert(px, py); v.f = field(px, py); return v; });
      if (C.every(v => v.f < 0)) return; if (C.every(v => paved(v.x, v.y, 2)) && paved(x + s / 2, y + s / 2, 2)) return;
      for (const t of [[C[0], C[1], C[2]], [C[0], C[2], C[3]]]) { if (t.every(v => v.f >= 0)) emit(t[0], t[1], t[2]); else clipEmit(t); } };
    const node = (x, y, s) => {
      const cx = x + s / 2, cy = y + s / 2;
      let need = false;
      if (s > 8) {
        const fc = field(cx, cy), f0 = field(x, y), f1 = field(x + s, y), f2 = field(x + s, y + s), f3 = field(x, y + s);
        if (s > 16 && (Math.abs(fc) < s * 0.72 || Math.min(fc, f0, f1, f2, f3) < 0 && Math.max(fc, f0, f1, f2, f3) > 0)) need = true;   // an edge is near: refine (8 m only on the fence line / roads)
        if (!need && s > 16) { const z0 = gz(x, y), z1 = gz(x + s, y), z2 = gz(x + s, y + s), z3 = gz(x, y + s); const st = s / 4;
          for (let j = 0; j <= 4 && !need; j++) for (let i = 0; i <= 4; i++) { const u = i / 4, v = j / 4, bl = z0 * (1 - u) * (1 - v) + z1 * u * (1 - v) + z2 * u * v + z3 * (1 - u) * v; const dz = gz(x + i * st, y + j * st) - bl; if (dz > 0.16 || dz < -0.5) { need = true; break; } } }
        if (!need && Math.max(fc, f0, f1, f2, f3) < 0) return;
      }
      if (need && s > 8) { TS['r' + s] = (TS['r' + s] || 0) + 1; const h = s / 2; node(x, y, h); node(x + h, y, h); node(x, y + h, h); node(x + h, y + h, h); return; }
      leaf(x, y, s);
    };
    for (let y = Y0; y < Y1; y += 128) for (let x = X0; x < X1; x += 128) node(x, y, 128);
    if (pos.length) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uvA, 2));
      g.setAttribute('color', new THREE.Float32BufferAttribute(colA, 3)); const nn = new Float32Array(pos.length); for (let i = 1; i < nn.length; i += 3) nn[i] = 1; g.setAttribute('normal', new THREE.BufferAttribute(nn, 3));
      g.computeBoundingSphere(); const me = new THREE.Mesh(g, grassM); me.name = 'airport-turf'; me.frustumCulled = false; grp.add(me); A._turfTris = pos.length / 9; }
  }

  // ================= airside surfaces =================
  for (const ap of A.aprons) slab(apM, ap.f, LIFT.ap, 6);
  for (const t of A.taxiways) ribbon(twM, t.pts, t.w, LIFT.tw, 8);
  // taxiway yellow centrelines (0.5 m)
  for (const t of A.taxiways) for (let k = 0; k < t.pts.length - 1; k++) rect(yellowM, t.pts[k], t.pts[k + 1], 0, Math.hypot(t.pts[k + 1][0] - t.pts[k][0], t.pts[k + 1][1] - t.pts[k][1]), -0.25, 0.25, LIFT.tw + 0.025);
  // runways + markings
  const numTex = new Map();
  const numMat = (txt) => { if (numTex.has(txt)) return numTex.get(txt);
    const tx = ctex(128, 256, (g, w, h) => { g.clearRect(0, 0, w, h); g.fillStyle = '#ece9e0'; g.font = 'bold 150px Questrial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.save(); g.translate(w / 2, h / 2); g.scale(0.62, 1.55); g.fillText(txt, 0, 0); g.strokeStyle = '#ece9e0'; g.lineWidth = 14; g.lineJoin = 'round'; g.strokeText(txt, 0, 0); g.restore(); }, false);
    // m56: alpha-tested digits lost their thin strokes in the mip chain (read as tiny '2 7' from the approach). Fatter strokes, no mips.
    tx.generateMipmaps = false; tx.minFilter = THREE.LinearFilter;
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
  }
  // ================= m55 runway furniture: edge / threshold lights, threshold bars, distance-remaining + taxi signs, hold bars, PAPI, approach lights =================
  {
    const LG = { p: [], c: [] }, glowM = glowMaterial(); glowM.side = THREE.DoubleSide;
    const lens = (x, y, z, s, hx) => { const c = new THREE.Color(hx), h = s / 2;
      const P = [[-h, -h, 0], [h, -h, 0], [h, h, 0], [-h, h, 0], [-h, -h, s], [h, -h, s], [h, h, s], [-h, h, s]].map(([dx, dy, dz]) => V(x + dx, y + dy, z + dz));
      for (const [q0, q1, q2, q3] of [[4, 7, 6, 5], [0, 4, 5, 1], [1, 5, 6, 2], [2, 6, 7, 3], [3, 7, 4, 0]]) for (const k of [q0, q1, q2, q0, q2, q3]) { LG.p.push(P[k].x, P[k].y, P[k].z); LG.c.push(c.r, c.g, c.b); } };
    const dS = (x, y, a, b) => { const dx = b[0] - a[0], dy = b[1] - a[1], L2 = dx * dx + dy * dy || 1, t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (y - a[1]) * dy) / L2)); return Math.hypot(x - a[0] - dx * t, y - a[1] - dy * t); };
    const nearRoad = (x, y, m) => { for (const r of A.roads) { if (!r.pts) continue; for (let k = 0; k < r.pts.length - 1; k++) if (dS(x, y, r.pts[k], r.pts[k + 1]) < (r.w || 6) / 2 + m) return true; } return false; };
    const inBld = (x, y) => A.buildings.some(b => pip(x, y, b.f)) || pip(x, y, A.terminal.f);
    const stemM = mat(0x4a4c48), signBk = mat(0x161616), WHITE_L = 0xfff4d6, GREEN_L = 0x38ff6a, RED_L = 0xff3a28, AMBER_L = 0xffb030;
    const digitTex = new Map(); const digitM = (t, bg = '#141414', fg = '#f4f4f0') => { const k = t + bg + fg; if (!digitTex.has(k)) digitTex.set(k, mat({ map: signTex(128, 96, bg, [{ t, size: 76, color: fg }], { border: '#2a2a2a', bw: 4, grime: 10 }) })); return digitTex.get(k); };
    RW.forEach((r, ri) => {
      const { a, b, L, hw, fx, fy } = r, nx = -fy, ny = fx, P = (s, o) => [a[0] + fx * s + nx * o, a[1] + fy * s + ny * o];
      // edge lights every 60 m (white, amber on the last 600 m of each landing direction), on short frangible stems
      for (let s = 0; s <= L + 0.1; s += 60) for (const sg of [1, -1]) { const [x, y] = P(s, sg * (hw + 1.5)), g = gz(x, y) + LIFT.rw;
        K.box(x, y, g - 0.3, 0.14, 0.14, 0.62, stemM); lens(x, y, g + 0.34, 0.42, s < 1 || s > L - 1 ? GREEN_L : (s > L - 600 || s < 600) ? AMBER_L : WHITE_L); }
      // threshold / end bars: split green (approach side) / red (runway side) fixtures every 3 m, with wing bars past the edges
      for (const [sT, dir] of [[0, 1], [L, -1]]) {
        for (let o = -hw - 15; o <= hw + 15.01; o += 3) { const [xg, yg] = P(sT - dir * 1.4, o), [xr, yr] = P(sT - dir * 0.8, o), g = gz(xg, yg) + LIFT.rw;
          if (Math.abs(o) > hw + 1) K.box(xg, yg, g - 0.3, 0.14, 0.14, 0.6, stemM); lens(xg, yg, g + 0.1, 0.4, GREEN_L); if (Math.abs(o) <= hw) lens(xr, yr, g + 0.1, 0.4, RED_L); }
        rect(whiteM, a, b, Math.min(sT + dir * 1.5, sT + dir * 3.3), Math.max(sT + dir * 1.5, sT + dir * 3.3), -hw + 1.0, hw - 1.0, LIFT.mk);   // painted threshold bar
      }
      // distance-remaining boards every 1000 ft on the left of the 27 / 15 roll: front shows thousands of feet left toward b, back toward a
      for (let k = 1; k * 304.8 < L - 150; k++) { const s = k * 304.8, rem = Math.floor((L - s) / 304.8), done = k; if (rem < 1) continue;
        const [x, y] = P(s, hw + 22), g = gz(x, y), ra = Math.atan2(fy, fx);
        K.box(x, y, g, 0.25, 1.9, 0.55, stemM, { a: ra, c: true }); K.box(x, y, g + 0.55, 0.22, 1.9, 1.2, signBk, { a: ra, c: true, top: true });
        K.plane(x - fx * 0.12, y - fy * 0.12, g + 1.15, 1.8, 1.1, digitM(String(rem)), Math.atan2(-fx, fy)); K.plane(x + fx * 0.12, y + fy * 0.12, g + 1.15, 1.8, 1.1, digitM(String(done)), Math.atan2(fx, -fy)); }
      // PAPI: four boxes left of each touchdown zone, inner two red / outer two white (on the glide path)
      for (const [sT, dir] of [[0, 1], [L, -1]]) { const s = sT + dir * 320;
        for (let k = 0; k < 4; k++) { const o = dir * (hw + 15 + 9 * k), [x, y] = P(s, o), g = gz(x, y) + 0.05, ra = Math.atan2(fy, fx);
          K.box(x, y, g, 1.0, 1.8, 0.35, stemM, { a: ra, c: true }); K.box(x, y, g + 0.35, 1.2, 2.0, 0.75, mat(0xd8d4c8), { a: ra, c: true, top: true });
          const col = k < 2 ? RED_L : WHITE_L; for (const v of [-0.5, 0.5]) { const [lx, ly] = P(s - dir * 0.66, o + v); lens(lx, ly, g + 0.55, 0.34, col); } } }
      // approach light row on the main runway (both ends): 5-light crossbars every 30 m out to 420 m, a 30 m bar at 300 m
      if (hw > 25) for (const [sT, dir] of [[0, -1], [L, 1]]) { const gT = gz(...P(sT, 0)) + 0.6;
        for (let k = 1; k <= 14; k++) { const s = sT + dir * 30 * k, [x, y] = P(s, 0), g = gz(x, y); if (g < 2.0 || nearRoad(x, y, 4) || inBld(x, y)) continue;
          const top = Math.max(g + 0.8, gT), half = k === 10 ? 15 : 2.25;
          K.cyl(x, y, g, 0.09, top - g, steel, { c: true, seg: 6 }); K.box(x, y, top - 0.08, 0.12, half * 2 + 0.3, 0.12, steel, { a: Math.atan2(fy, fx) });
          for (let o = -half; o <= half + 0.01; o += (k === 10 ? 1.5 : 1.125)) { const [lx, ly] = P(s, o); lens(lx, ly, top + 0.06, 0.42, WHITE_L); } } }
    });
    // taxi signs + hold bars where taxiways meet a runway
    const tws = A.taxiways.map((t, i) => ({ t, i })); let li = 2;
    const letter = (t) => { if (t.w >= 23) { const p = t.pts, d = Math.hypot(p[p.length - 1][0] - p[0][0], p[p.length - 1][1] - p[0][1]); return Math.abs(p[p.length - 1][0] - p[0][0]) / d > 0.8 ? 'A' : 'B'; } return 'CDEFGHJKLMNPQRSTU'[(li++ - 2) % 17]; };
    const holdM = mat({ map: signTex(256, 64, '#b0201a', [{ t: '', size: 10 }], { grime: 10 }) });
    for (const { t } of tws) { const name = letter(t);
      for (const end of [0, 1]) { const pts = end ? t.pts.slice().reverse() : t.pts; const e = pts[0];
        for (const r of RW) { if (dS(e[0], e[1], r.a, r.b) > r.hw + 12) continue;
          // walk out along the taxiway to 45 m past the runway edge
          let px = e[0], py = e[1], dx = 0, dy = 0, seg = 0, ok = false;
          for (let step = 0; step < 400; step++) { const q = pts[Math.min(seg + 1, pts.length - 1)]; let vx = q[0] - px, vy = q[1] - py; const Lq = Math.hypot(vx, vy); if (Lq < 1) { if (seg + 2 >= pts.length) break; seg++; continue; }
            dx = vx / Lq; dy = vy / Lq; px += dx; py += dy; if (dS(px, py, r.a, r.b) >= r.hw + 45) { ok = true; break; } }
          if (!ok) continue;
          const ra = Math.atan2(dy, dx), w = t.w;
          // hold-short marking: two solid (taxiway side) + two dashed (runway side) yellow lines across the taxiway
          for (const [off, dash] of [[0.9, false], [0.3, false], [-0.3, true], [-0.9, true]]) { const cx = px + dx * off, cy = py + dy * off;
            if (!dash) rect(yellowM, [cx - dy * w / 2, cy + dx * w / 2], [cx + dy * w / 2, cy - dx * w / 2], 0, w, -0.15, 0.15, LIFT.tw + 0.03);
            else for (let s = 0; s < w; s += 2.0) rect(yellowM, [cx - dy * w / 2, cy + dx * w / 2], [cx + dy * w / 2, cy - dx * w / 2], s, Math.min(w, s + 1.0), -0.15, 0.15, LIFT.tw + 0.03); }
          // sign on the pilot's left as they roll toward the runway (heading -d): left of -d is (dy, -dx)
          const sx = px + dy * (w / 2 + 9), sy = py - dx * (w / 2 + 9), g = gz(sx, sy), rn = `${r === RW[0] ? '27-09' : '15-33'}`;
          K.box(sx, sy, g, 2.6, 0.25, 0.5, stemM, { a: ra + Math.PI / 2, c: true }); K.box(sx, sy, g + 0.5, 3.0, 0.3, 1.0, signBk, { a: ra + Math.PI / 2, c: true, top: true });
          const fm = mat({ map: signTex(384, 128, '#141414', [{ t: name, size: 84, color: '#f2c018', x: 64 }, { t: rn, size: 70, color: '#fff', x: 250 }], { grime: 10, draw: (g2) => { g2.fillStyle = '#b01e18'; g2.fillRect(128, 0, 256, 128); } }) });
          const bm = mat({ map: signTex(128, 128, '#f2c018', [{ t: name, size: 90, color: '#141414' }], { grime: 10 }) });
          K.plane(sx + dx * 0.16, sy + dy * 0.16, g + 1.0, 3.0, 1.0, fm, Math.atan2(dx, -dy)); K.plane(sx - dx * 0.16, sy - dy * 0.16, g + 1.0, 1.0, 1.0, bm, Math.atan2(-dx, dy));
        } } }
    // windsocks: striped orange / white socks on tall masts, white gravel circle at the foot
    const sockO = mat(0xec6a16), sockW = mat(0xf2f0ea), circleM = decal(mat({ map: T.concrete, tint: 0xe6e2d8 }), 2);
    const sock = (x, y) => { const g = gz(x, y), wa = 0.65, cx = Math.cos(wa), cy = Math.sin(wa);
      slab(circleM, Array.from({ length: 14 }, (_, k) => [x + Math.cos(k / 14 * Math.PI * 2) * 6, y + Math.sin(k / 14 * Math.PI * 2) * 6]), LIFT.ap, 4);
      K.cyl(x, y, g, 0.12, 8.6, steel, { c: true, seg: 6 }); K.cyl(x, y, g + 8.2, 0.55, 0.12, steel, { seg: 8 });
      for (let k = 0; k < 5; k++) { const r0 = 0.6 - k * 0.07, r1 = 0.6 - (k + 1) * 0.07, d = 0.45 + k * 0.78 + 0.39; K.cyl(x + cx * d, y + cy * d, g + 8.25 - 0.39 - 0.05 * k, r1, 0.78, k % 2 ? sockW : sockO, { r2: r0, rz: Math.PI / 2, a: wa, seg: 8, open: true }); } };
    { const r = RW[0]; if (r) { const s = 260, o = r.hw + 95; sock(r.a[0] + r.fx * s - r.fy * o, r.a[1] + r.fy * s + r.fx * o); } }
    sock(-1700, 6540);
    { const r = RW[1]; if (r) { const s = r.L - 260, o = -(r.hw + 80); sock(r.a[0] + r.fx * s - r.fy * o, r.a[1] + r.fy * s + r.fx * o); } }
    if (LG.p.length) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(LG.p, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(LG.c, 3)); g.computeBoundingSphere();
      const me = new THREE.Mesh(g, glowM); me.name = 'airport-lights'; me.frustumCulled = false; grp.add(me); }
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
  const svcM = decal(mat({ map: T.concrete, tint: 0xa8a6a0 }), 1);
  for (const r of A.roads) if (r.k === 'service') ribbon(svcM, r.pts, Math.max(5, r.w), LIFT.tw - 0.02, 8);

  // ================= buildings: hangars, ops, FBOs (OSM footprints) — m55: per-building cladding / roof colours, some low gables =================
  const hB = (n) => { const v = Math.sin(n * 12.9898 + 4.1) * 43758.5453; return v - Math.floor(v); };
  const PALW = [0xc9ced2, 0xe6dec8, 0xb4c4ae, 0xdcd8d0, 0xa8b8ca, 0xeeece6, 0xc9b89c, 0x9fa9b0, 0xd6c8a8, 0xb9bec2];
  const PALR = [0xdcdedc, 0xa65a46, 0x7e988a, 0xf0f0ea, 0x707274, 0xb9bdbe, 0x5f7f9c, 0xc8c2b4];
  const BLD = A.buildings.map((b, i) => { const id = b.id ?? (900000 + i), h1 = hB(id % 99991), h2 = hB(id % 7919 + 3), h3 = hB(id % 104729 + 11), o = { ...b, id };
    o.c = PALW[Math.floor(h1 * PALW.length)]; o.rc = PALR[Math.floor(h2 * PALR.length)];
    if (b.hangar) { o.cl = h3 < 0.5 ? 15 : 3; o.vs = 6; if (b.f.length === 4 && h3 > 0.35) { o.r = 'gable'; o.p = 9 + Math.round(h1 * 6); } }
    else { o.cl = [13, 7, 15, 11, 2, 3, 13][Math.floor(h3 * 7)]; if (o.cl === 11) o.c = 0xf4ece4; }
    return o; });
  try { grp.add(buildBuildings({ buildings: BLD, tint: {} }, ground, T, col, () => true).group); } catch (e) { console.warn('airport bld', e); }
  // rooftop plant on the flat roofs, a few skylight strips on big flat hangars
  for (const b of BLD) { if (b.r === 'gable') continue; const f = b.f; let ar = 0, cx = 0, cy = 0; for (let i = 0; i < f.length; i++) { const p = f[i], q = f[(i + 1) % f.length]; ar += p[0] * q[1] - q[0] * p[1]; cx += p[0]; cy += p[1]; } ar = Math.abs(ar) / 2; cx /= f.length; cy /= f.length;
    if (ar < 250) continue; let gmin = 1e9; for (const v of f) gmin = Math.min(gmin, gz(v[0], v[1])); const top = gmin + b.e, e0 = f[0], e1 = f[1], ea = Math.atan2(e1[1] - e0[1], e1[0] - e0[0]);
    const n = ar > 1500 ? 3 : ar > 700 ? 2 : 1; for (let k = 0; k < n; k++) { const ox = (hB(b.id + k * 7) - 0.5) * Math.sqrt(ar) * 0.35, oy = (hB(b.id + k * 13 + 1) - 0.5) * Math.sqrt(ar) * 0.35, x = cx + ox, y = cy + oy; if (!pip(x, y, f)) continue;
      K.box(x, y, top, 2.6 + hB(b.id + k) * 2, 1.8 + hB(b.id + k + 5) * 1.4, 1.2 + hB(b.id + k + 9) * 0.8, k % 2 ? concD : steel, { a: ea, c: true, top: true }); } }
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
    // m55: the frontage is one straight run of the footprint, s 0..114 from its NE corner (P0). o = metres out from the glass.
    const P0 = [-1871.5, 6206.3], ux = -0.6753730, uy = -0.7374763, nx = -uy, ny = ux, a = Math.atan2(uy, ux);
    const F = (s, o) => [P0[0] + ux * s + nx * o, P0[1] + uy * s + ny * o];
    const gF = (s, o) => { const [x, y] = F(s, o); return gz(x, y); };
    const faceOut = Math.atan2(nx, -ny), faceIn = Math.atan2(-nx, ny), faceUp = Math.atan2(-ux, uy), faceDn = Math.atan2(ux, -uy);
    const sl = (mt, pts, lift, uvs = 6) => slab(mt, pts.map(([s, o]) => F(s, o)), lift, uvs, 12);
    const quadSO = (mt, s0, s1, o0, o1, lift) => { const n = Math.max(1, Math.ceil((s1 - s0) / 20)), m = Math.max(1, Math.ceil((o1 - o0) / 20));
      for (let i = 0; i < n; i++) for (let k = 0; k < m; k++) { const sa = s0 + (s1 - s0) * i / n, sb = s0 + (s1 - s0) * (i + 1) / n, oa = o0 + (o1 - o0) * k / m, ob = o0 + (o1 - o0) * (k + 1) / m;
        const P = (s, o) => { const [x, y] = F(s, o); return [V(x, y, gz(x, y) + lift), [x / 4, y / 4]]; };
        const [p1, u1] = P(sa, oa), [p2, u2] = P(sb, oa), [p3, u3] = P(sb, ob), [p4, u4] = P(sa, ob);
        Bt.quad(mt, p1, p2, p3, p4, u1, u2, u3, u4); } };
    const curbM = decal(mat({ map: T.asphalt, tint: 0xb0aea8 }), 1), lotM = decal(mat({ map: T.concrete, tint: 0xb4b2ac }), 1);
    const walkM = mat({ map: T.concrete, tint: 0xcdc6b6 }), kerbM = mat({ map: T.concrete, tint: 0xb8b2a4 }), blueS = mat(0x1d4f8a);
    const RL = 0.22, ML = RL + 0.03;   // road / paint lift
    // --- curb road: departures/arrivals lanes peel off Airport Drive at both ends and run along the glass
    sl(curbM, [[-60, 28.6], [-40, 9.8], [140, 9.8], [153, 30.2], [137, 26.2], [-16, 26.2], [-43, 26.4], [-52, 27.4]], RL, 6);
    for (const o of [13.5, 17.1]) for (let s = -32; s < 134; s += 9) quadSO(whiteM, s, s + 3.2, o - 0.08, o + 0.08, ML);
    quadSO(yellowM, -30, 132, 20.45, 20.6, ML);
    // zebra crossings: curb road + median gap + Airport Drive, into the short-term lot
    const XW = [12, 54, 98];
    for (const c of XW) for (let o = 10.3; o < 33.6; o += 1.25) quadSO(whiteM, c - 1.7, c + 1.7, o, o + 0.62, ML + 0.01);
    // --- sidewalk under the canopy (raised, skateable), kerb face to the curb lane
    for (let s0 = -34; s0 < 116; s0 += 30) { const s1 = Math.min(116, s0 + 30), sm = (s0 + s1) / 2, [x, y] = F(sm, 1.55);
      let g0 = 1e9, g1 = -1e9; for (const s of [s0, sm, s1]) for (const o of [-6.5, 9.6]) { const g = gF(s, o); g0 = Math.min(g0, g); g1 = Math.max(g1, g); }
      K.box(x, y, g0 - 0.2, s1 - s0, 16.1, (g0 + g1) / 2 + 0.42 - (g0 - 0.2), walkM, { a, top: true, rep: 4 }); }
    K.grind?.('rail_abs', [[...F(-34, 9.6), gF(-34, 9.6) + 0.42], [...F(116, 9.6), gF(116, 9.6) + 0.42]]);
    // --- median island with gaps at the crossings, lamp standards
    { const cuts = [-22, ...XW.flatMap(c => [c - 2.4, c + 2.4]), 126];
      for (let i = 0; i < cuts.length; i += 2) { const s0 = cuts[i], s1 = cuts[i + 1], sm = (s0 + s1) / 2, [x, y] = F(sm, 22.7), g = Math.min(gF(s0, 22.7), gF(s1, 22.7));
        K.box(x, y, g - 0.1, s1 - s0, 3.6, 0.52 + (gF(sm, 22.7) - g), kerbM, { a, top: true, c: true, zBot: g - 0.3 }); } }
    for (const s of [-12, 33, 76, 118]) { const [x, y] = F(s, 22.7), g = gF(s, 22.7) + 0.42; K.cyl(x, y, g, 0.13, 9.0, steel, { c: true, seg: 6 }); K.box(x + nx * 0.9, y + ny * 0.9, g + 8.8, 2.2, 0.5, 0.25, dark, { a: a + Math.PI / 2 }); K.box(x - nx * 0.9, y - ny * 0.9, g + 8.8, 2.2, 0.5, 0.25, dark, { a: a + Math.PI / 2 }); }
    // --- canopy along the whole frontage (skateable top), columns, fascia trim
    const cs = 51, cl = 118, [ccx, ccy] = F(cs, 4.5), cz = gF(cs, 6) + 0.42;
    K.box(ccx, ccy, cz + 4.4, cl, 9, 0.5, conc, { a, top: true });
    { const [x, y] = F(cs, 8.9); K.box(x, y, cz + 4.2, cl, 0.25, 0.9, trimR, { a }); }
    for (let s = cs - cl / 2 + 3; s <= cs + cl / 2 - 3 + 0.01; s += 10) { const [x, y] = F(s, 8.2); K.cyl(x, y, gF(s, 8.2) + 0.42, 0.28, cz + 4.4 - gF(s, 8.2) - 0.42, steel, { c: true, seg: 8 }); }
    // name band on the glass above the canopy (parody name only)
    const sg = signTex(1024, 96, '#1f2c42', [{ t: 'EXE  INTERNATIONAL  AIRPORT', size: 62, color: '#f1ede2' }], { grime: 60 });
    { const [x, y] = F(cs, 0.2); K.plane(x, y, tmin + 7.6, 40, 3.75, mat({ map: sg }), faceOut); }
    // entrance doors (dark glass + frames) and hanging DEPARTURES / ARRIVALS boards under the canopy edge
    for (const s of [16, 36, 72, 92]) { const [x, y] = F(s, 0.25), g = gF(s, 1) + 0.42; K.box(x, y, g, 6.2, 0.3, 3.0, glassM, { a }); K.box(x, y, g + 3.0, 6.6, 0.4, 0.35, steel, { a }); K.box(x, y, g, 0.2, 0.4, 3.0, steel, { a }); }
    const boardM = (t, c) => mat({ map: signTex(512, 96, '#1b2433', [{ t, size: 52, color: c }], { grime: 30 }) });
    for (const [s, t, c] of [[26, 'DEPARTURES', '#f2c94c'], [82, 'ARRIVALS', '#f1ede2']]) { const [x, y] = F(s, 8.95); const z = cz + 3.0;
      K.box(x, y, z, 7.4, 0.25, 1.35, dark, { a }); K.plane(x + nx * 0.14, y + ny * 0.14, z + 0.68, 7.0, 1.3, boardM(t, c), faceOut); K.plane(x - nx * 0.14, y - ny * 0.14, z + 0.68, 7.0, 1.3, boardM(t, c), faceIn);
      K.box(x - ux * 3, y - uy * 3, z + 1.35, 0.08, 0.08, cz + 4.4 - z - 1.35, steel); K.box(x + ux * 3, y + uy * 3, z + 1.35, 0.08, 0.08, cz + 4.4 - z - 1.35, steel); }
    // flagpoles on the island just past the canopy (Canada, Métis, Canada)
    { const [fx0, fy0] = F(-26, 3); try { grp.add(buildFlagpoles(ground, [{ x: fx0 - ux * 5, y: fy0 - uy * 5, h: 10, flag: 'canada', yaw: 0.7 }, { x: fx0, y: fy0, h: 10, flag: 'metis', yaw: 0.7 }, { x: fx0 + ux * 5, y: fy0 + uy * 5, h: 10, flag: 'canada', yaw: 0.7 }], col)); } catch (e) { console.warn('airport flags', e); } }
    // taxi stand (arrivals end) + transit shelter (departures end)
    { const [x, y] = F(108, 8.6), g = gF(108, 8.6) + 0.42; K.cyl(x, y, g, 0.06, 3.0, steel, { c: true, seg: 6 });
      const tm = mat({ map: signTex(256, 128, '#e8b81c', [{ t: 'TAXI', size: 74, color: '#151515' }], { grime: 20 }) });
      K.plane(x + nx * 0.05, y + ny * 0.05, g + 2.6, 1.0, 0.5, tm, faceOut); K.plane(x - nx * 0.05, y - ny * 0.05, g + 2.6, 1.0, 0.5, tm, faceIn); }
    { const s = -15, [x, y] = F(s, 6.6), g = gF(s, 6.6) + 0.42, frame = mat(0x3a4048), gl = mat(0x8fa4ae);
      K.box(x, y, g + 2.3, 4.6, 1.8, 0.12, frame, { a, top: true }); K.box(x - nx * 0.85, y - ny * 0.85, g, 4.6, 0.06, 2.3, gl, { a, c: true });
      for (const sg of [-1, 1]) K.box(x + ux * 2.25 * sg, y + uy * 2.25 * sg, g, 0.08, 1.8, 2.3, gl, { a, c: true });
      K.box(x - nx * 0.4, y - ny * 0.4, g + 0.45, 3.2, 0.4, 0.06, steel, { a, top: true });
      const [px, py] = F(s + 3.4, 8.9); K.cyl(px, py, g, 0.05, 2.8, steel, { c: true, seg: 6 });
      const bm = mat({ map: signTex(256, 128, '#1d4f8a', [{ t: 'TRANSIT', size: 46, color: '#fff', y: 46 }, { t: 'AIRPORT · DOWNTOWN', size: 22, color: '#d8e4f0', y: 96 }], { grime: 20 }) });
      K.plane(px + ux * 0.04, py + uy * 0.04, g + 2.4, 0.9, 0.45, bm, faceDn); K.plane(px - ux * 0.04, py - uy * 0.04, g + 2.4, 0.9, 0.45, bm, faceUp); }
    // entry gantry over the split, read by drivers coming down Airport Drive
    { const s = -46, z0 = gF(s, 20); const [x1, y1] = F(s, 6), [x2, y2] = F(s, 35.5);
      K.cyl(x1, y1, gF(s, 6), 0.22, 6.4, steel, { c: true, seg: 8 }); K.cyl(x2, y2, gF(s, 35.5), 0.22, 6.4, steel, { c: true, seg: 8 });
      const [bx, by] = F(s, 20.75); K.box(bx, by, z0 + 6.0, 0.4, 29.5, 0.4, steel, { a });
      const gm = mat({ map: signTex(1024, 128, '#1f5a3a', [{ t: 'DEPARTURES · ARRIVALS  ↙       P1 SHORT-TERM  ↘', size: 46, color: '#f2f2ea' }], { border: '#e8e8e0', bw: 4, grime: 30 }) });
      K.plane(bx - ux * 0.25, by - uy * 0.25, z0 + 5.4, 16, 2.0, gm, faceUp); K.box(bx, by, z0 + 4.4, 0.3, 16.2, 2.05, dark, { a }); }
    // --- P1 short-term lot right across the drive: kerbed, striped, lit, signed
    sl(lotM, [[-34, 34.4], [140, 34.4], [140, 68], [-34, 68]], RL, 5);
    { const cuts = [-25, ...XW.flatMap(c => [c - 2.2, c + 2.2]), 131];
      for (let i = 0; i < cuts.length; i += 2) { const s0 = cuts[i], s1 = cuts[i + 1], [x, y] = F((s0 + s1) / 2, 34.75), g = Math.min(gF(s0, 34.75), gF(s1, 34.75)); K.box(x, y, g, s1 - s0, 0.7, RL + 0.16 + Math.abs(gF(s0, 34.75) - gF(s1, 34.75)) * 0.5, kerbM, { a, top: true }); } }
    { const [x, y] = F(53, 68.2); K.box(x, y, gF(53, 68.2) - 0.1, 174, 5.4, RL + 0.26, walkM, { a, top: true }); }
    const ROWS = [[35.4, 40.9], [47.9, 53.4], [53.4, 58.9]], skip = (s) => (s > 12.5 && s < 23) || XW.some(c => Math.abs(s - c) < 2.3);
    const stalls = [];
    for (const [o0, o1] of ROWS) { for (let s = -24; s <= 130; s += 2.7) { quadSO(whiteM, s - 0.06, s + 0.06, o0, o1, ML); const sc = s + 1.35; if (sc < 130 && !skip(sc) && !skip(s) && !skip(s + 2.7)) stalls.push([sc, (o0 + o1) / 2, o0 < 47 ? 1 : (o0 < 53 ? -1 : 1)]); } }
    quadSO(whiteM, -24, 130, 53.34, 53.46, ML);
    for (const c of XW) for (let o = 35.6; o < 66; o += 1.25) quadSO(whiteM, c - 1.2, c + 1.2, o, o + 0.62, ML);   // walkways through the lot
    for (const s of [-10, 32, 76, 118]) for (const o of [44.4, 62.4]) { const [x, y] = F(s, o), g = gF(s, o) + RL; K.box(x, y, g, 0.7, 0.7, 0.6, concD, { c: true, top: true }); K.cyl(x, y, g + 0.6, 0.11, 8.4, steel, { c: true, seg: 6 }); K.box(x, y, g + 9.0, 1.6, 0.5, 0.25, dark, { a }); }
    { const pm = mat({ map: signTex(256, 256, '#1d4f8a', [{ t: 'P1', size: 120, color: '#fff', y: 96 }, { t: 'SHORT-TERM', size: 34, color: '#fff', y: 186 }, { t: '$2 / 30 MIN', size: 26, color: '#cfe0f2', y: 226 }], { border: '#fff', bw: 6, grime: 20 }) });
      for (const s of [-30, 136]) { const [x, y] = F(s, 37.2), g = gF(s, 37.2) + RL; K.cyl(x - ux * 0.8, y - uy * 0.8, g, 0.06, 3.4, steel, { c: true, seg: 6 }); K.cyl(x + ux * 0.8, y + uy * 0.8, g, 0.06, 3.4, steel, { c: true, seg: 6 });
        K.plane(x - nx * 0.05, y - ny * 0.05, g + 2.6, 1.9, 1.9, pm, faceIn); K.plane(x + nx * 0.05, y + ny * 0.05, g + 2.6, 1.9, 1.9, pm, faceOut); }
      const [x, y] = F(-20, 66.2), g = gF(-20, 66.2) + RL + 0.26; K.box(x, y, g, 1.0, 0.7, 1.6, blueS, { a, c: true, top: true }); K.box(x, y, g + 1.6, 1.2, 0.9, 0.12, dark, { a }); }   // pay station
    A._front = { x: F(cs, 0)[0], y: F(cs, 0)[1], nx, ny, ux, uy, F, stalls, RL };
  }
  // ================= m55: hangar forecourts, airside perimeter fence, work vehicles, car spots (for data/east/parked.json) =================
  const CARS = [];
  {
    const dS = (x, y, a, b) => { const dx = b[0] - a[0], dy = b[1] - a[1], L2 = dx * dx + dy * dy || 1, t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (y - a[1]) * dy) / L2)); return Math.hypot(x - a[0] - dx * t, y - a[1] - dy * t); };
    const inAnyB = (x, y, m = 0) => A.buildings.some(b => pip(x, y, b.f)) || pip(x, y, A.terminal.f);
    const nearTw = (x, y, m) => A.taxiways.some(t => { for (let k = 0; k < t.pts.length - 1; k++) if (dS(x, y, t.pts[k], t.pts[k + 1]) < t.w / 2 + m) return true; return false; }) || A.runways.some(r => dS(x, y, r.a, r.b) < r.w / 2 + 12 + m);
    const nearRd = (x, y, m) => A.roads.some(r => { if (!r.pts) return false; for (let k = 0; k < r.pts.length - 1; k++) if (dS(x, y, r.pts[k], r.pts[k + 1]) < (r.w || 6) / 2 + m) return true; return false; });
    const inApron = (x, y) => A.aprons.some(ap => pip(x, y, ap.f));
    // concrete forecourt in front of each hangar door, out toward the taxiway
    for (const b of A.buildings) { if (!b.hangar) continue; const f = b.f; let best = null;
      for (let i = 0; i < f.length; i++) { const p = f[i], q = f[(i + 1) % f.length], L = Math.hypot(q[0] - p[0], q[1] - p[1]); if (L < 10) continue; const mx = (p[0] + q[0]) / 2, my = (p[1] + q[1]) / 2;
        let d = 1e9; for (const s of airPts) d = Math.min(d, Math.hypot(s[0] - mx, s[1] - my)); if (!best || d < best.d) best = { d, p, q, L, mx, my }; }
      if (!best) continue; let cx = 0, cy = 0; for (const v of f) { cx += v[0]; cy += v[1]; } cx /= f.length; cy /= f.length;
      const { p, q, mx, my } = best, ex = (q[0] - p[0]) / best.L, ey = (q[1] - p[1]) / best.L; let nx = ey, ny = -ex; if ((mx - cx) * nx + (my - cy) * ny < 0) { nx = -nx; ny = -ny; }
      const D = Math.min(28, Math.max(10, best.d - 4)); slab(apM, [[p[0] + nx * 0.2, p[1] + ny * 0.2], [q[0] + nx * 0.2, q[1] + ny * 0.2], [q[0] + nx * D, q[1] + ny * D], [p[0] + nx * D, p[1] + ny * D]], LIFT.ap - 0.01, 6);
      b._door = { mx, my, nx, ny, ex, ey, L: best.L, D }; }
    // chain-link fence on the airside line, gapped at every taxiway, apron, road and building it meets
    const chainM = mat({ map: T.chainlink || T.steel, tint: 0xb8bcbc, alphaTest: 0.35, side: THREE.DoubleSide }), postM = mat(0x8c9094);
    for (let i = 0; i < AIRSIDE_B.length - 1; i++) { const p = AIRSIDE_B[i], q = AIRSIDE_B[i + 1], L = Math.hypot(q[0] - p[0], q[1] - p[1]), n = Math.ceil(L / 9), ex = (q[0] - p[0]) / L, ey = (q[1] - p[1]) / L, ea = Math.atan2(ey, ex);
      for (let k = 0; k < n; k++) { const s0 = k * L / n, s1 = (k + 1) * L / n, x0 = p[0] + ex * s0, y0 = p[1] + ey * s0, x1 = p[0] + ex * s1, y1 = p[1] + ey * s1, xm = (x0 + x1) / 2, ym = (y0 + y1) / 2;
        if ([[x0, y0], [xm, ym], [x1, y1]].some(([x, y]) => nearTw(x, y, 10) || nearRd(x, y, 4) || inAnyB(x, y) || inApron(x, y) || gz(x, y) < 2.5)) continue;
        const g0 = Math.min(gz(x0, y0), gz(x1, y1));
        { const pg = new THREE.PlaneGeometry(s1 - s0, 2.5), uv = pg.attributes.uv; for (let j = 0; j < uv.count; j++) uv.setXY(j, uv.getX(j) * (s1 - s0) / 2.4, uv.getY(j) * 2.5 / 2.4); pg.rotateY(ea); pg.translate(xm, g0 + 1.15, -ym); K.geo(pg, chainM); }
        col.addBox(xm, ym, s1 - s0, 0.12, ea, { zTop: g0 + 2.4, kind: 'wall' });
        K.box(x0, y0, g0 - 0.1, 0.1, 0.1, 2.75, postM); if (k === n - 1) K.box(x1, y1, g0 - 0.1, 0.1, 0.1, 2.75, postM); } }
    // work vehicles on the forecourts (box trucks, a tug), never on a lane
    const boxW = mat(0xeeeeea), cabC = [mat(0x2a4a7a), mat(0xb02a22), mat(0xe8e6e0), mat(0x2e6a3e)];
    const boxTruck = (x, y, a, k) => { const g = gz(x, y) + LIFT.ap, fx = Math.cos(a), fy = Math.sin(a);
      K.box(x - fx * 1.0, y - fy * 1.0, g + 0.6, 5.2, 2.4, 2.6, boxW, { a, c: true, top: true }); K.box(x + fx * 2.4, y + fy * 2.4, g + 0.5, 1.8, 2.3, 1.9, cabC[k % 4], { a, c: true, top: true });
      K.box(x + fx * 3.25, y + fy * 3.25, g + 1.4, 0.06, 2.0, 0.8, glassM, { a });
      for (const [u, v] of [[2.3, 1.05], [2.3, -1.05], [-2.4, 1.05], [-2.4, -1.05]]) K.cyl(x + fx * u - fy * v, y + fy * u + fx * v, g, 0.45, 0.32, dark, { rz: Math.PI / 2, a: a + Math.PI / 2, seg: 8 }); };
    let vk = 0;
    for (const b of A.buildings) { const d = b._door; if (!d) continue; const h = hB(b.id % 7777 + 2);
      const x = d.mx + d.nx * (d.D * 0.55) + d.ex * d.L * 0.32 * (h < 0.5 ? 1 : -1), y = d.my + d.ny * (d.D * 0.55) + d.ey * d.L * 0.32 * (h < 0.5 ? 1 : -1);
      if (nearTw(x, y, 4) || inAnyB(x, y)) continue; const a = Math.atan2(d.ey, d.ex) + (h < 0.25 || h > 0.75 ? 0 : Math.PI);
      if (vk % 3 === 2) { const tg = gz(x, y) + LIFT.ap; K.box(x, y, tg + 0.35, 3.0, 1.6, 0.8, mat(0xd9a414), { a, c: true, top: true }); K.box(x - Math.cos(a) * 0.7, y - Math.sin(a) * 0.7, tg + 1.15, 1.1, 1.4, 0.9, dark, { a, c: true, top: true }); }
      else boxTruck(x, y, a, vk); vk++;
      // a staff pickup beside the door
      const px = d.mx + d.nx * 4 - d.ex * d.L * 0.45 * (h < 0.5 ? 1 : -1), py = d.my + d.ny * 4 - d.ey * d.L * 0.45 * (h < 0.5 ? 1 : -1);
      if (!nearTw(px, py, 3) && !inAnyB(px, py)) CARS.push({ m: h < 0.5 ? 'f150' : 'silverado', x: px, y: py, a: Math.atan2(d.ny, d.nx) * 180 / Math.PI, c: ['white', 'silver', 'navy', 'maroon', 'black'][vk % 5], lift: LIFT.ap }); }
    // cars beside the ops / FBO buildings (landside), parallel to their longest wall
    for (const b of A.buildings) { if (b.hangar) continue; const f = b.f; let best = null; for (let i = 0; i < f.length; i++) { const p = f[i], q = f[(i + 1) % f.length], L = Math.hypot(q[0] - p[0], q[1] - p[1]); if (!best || L > best.L) best = { p, q, L }; }
      if (!best || best.L < 12) continue; let cx = 0, cy = 0; for (const v of f) { cx += v[0]; cy += v[1]; } cx /= f.length; cy /= f.length;
      const ex = (best.q[0] - best.p[0]) / best.L, ey = (best.q[1] - best.p[1]) / best.L, mx = (best.p[0] + best.q[0]) / 2, my = (best.p[1] + best.q[1]) / 2; let nx = ey, ny = -ex; if ((mx - cx) * nx + (my - cy) * ny < 0) { nx = -nx; ny = -ny; }
      const nC = Math.min(5, Math.floor(best.L / 7)); for (let k = 0; k < nC; k++) { const h = hB(b.id % 5003 + k * 3); if (h < 0.3) continue; const s = (k - (nC - 1) / 2) * 3.0, x = mx + ex * s + nx * 4.5, y = my + ey * s + ny * 4.5;
        if (inAnyB(x, y) || nearTw(x, y, 3) || nearRd(x, y, 1)) continue; CARS.push({ m: ['civic', 'sunfire', 'caravan', 'f150', 'silverado', 'crownvic'][Math.floor(h * 6)], x, y, a: Math.atan2(ny, nx) * 180 / Math.PI + (h > 0.6 ? 180 : 0), c: ['silver', 'white', 'maroon', 'darkgreen', 'navy', 'black', 'champagne', 'red'][Math.floor(hB(k + b.id % 101) * 8)], lift: 0 }); } }
    // P1 short-term stalls (~55 % full), curb drop-offs and the taxi rank, a few rows in the long-term lot
    const Fr = A._front; if (Fr) { const { F, stalls, RL, ux, uy, nx, ny } = Fr, hd = Math.atan2(uy, ux) * 180 / Math.PI, nd = Math.atan2(ny, nx) * 180 / Math.PI;
      const MOD = ['civic', 'sunfire', 'caravan', 'civic', 'crownvic', 'f150', 'silverado', 'sunfire'], COL = ['silver', 'white', 'maroon', 'darkgreen', 'navy', 'black', 'champagne', 'red', 'silver', 'white'];
      stalls.forEach(([s, o, sd], i) => { const h = hB(i * 3.7 + 1.3); if (h > 0.55) return; const [x, y] = F(s, o); CARS.push({ m: MOD[Math.floor(hB(i + 0.7) * MOD.length)], x, y, a: nd + (sd > 0 ? 180 : 0) + (hB(i + 9.1) - 0.5) * 4, c: COL[Math.floor(hB(i + 4.4) * COL.length)], lift: RL }); });
      for (const s of [100, 106.6, 113.2]) { const [x, y] = F(s, 11.7); CARS.push({ m: 'crownvic', x, y, a: hd, c: 'yellow', lift: RL }); }
      for (const [s, m, c] of [[18, 'caravan', 'champagne'], [31, 'civic', 'navy'], [78, 'f150', 'white']]) { const [x, y] = F(s, 11.7); CARS.push({ m, x, y, a: hd, c, lift: RL }); }
      const big = (A.parking || []).find(p => pip(...F(40, 120), p.f));
      if (big) for (let o = 80; o < 205; o += 16) for (const oo of [o, o + 5.6]) for (let s = -60; s < 150; s += 2.8) { const [x, y] = F(s, oo), h = hB(s * 1.7 + oo * 3.1); if (h > 0.78 - (oo - 80) / 150 - Math.abs(s - 45) / 260 || !pip(x, y, big.f) || nearRd(x, y, 2) || !pip(...F(s, oo + 3), big.f) || !pip(...F(s, oo - 3), big.f)) continue;
        CARS.push({ m: MOD[Math.floor(hB(h * 91) * MOD.length)], x, y, a: nd + (oo === o ? 180 : 0), c: COL[Math.floor(hB(h * 37) * COL.length)], lift: LIFT.pk }); } }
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

  // ================= m57 parked airliners: lofted low-poly 737-700 / A320 / Dash 8-100 (PS1 budget) + jet bridges to the L1 door + GSE =================
  const onLane = (x, y, pad) => { for (const r of RW) { const dx = x - r.a[0], dy = y - r.a[1], s = dx * r.fx + dy * r.fy, o = -dx * r.fy + dy * r.fx; if (s > -80 && s < r.L + 80 && Math.abs(o) < r.hw + 8 + pad) return true; }
    for (const t of A.taxiways) for (let k = 0; k < t.pts.length - 1; k++) { const a = t.pts[k], b = t.pts[k + 1], ddx = b[0] - a[0], ddy = b[1] - a[1], L2 = ddx * ddx + ddy * ddy || 1, u = Math.max(0, Math.min(1, ((x - a[0]) * ddx + (y - a[1]) * ddy) / L2)); if (Math.hypot(x - a[0] - ddx * u, y - a[1] - ddy * u) < t.w / 2 + pad) return true; } return false; };
  const wingM = mat(0xb4b8bc), engM = mat(0xc8cacc), intakeM = mat(0x1c1e20), gearM = mat(0x7a7e82), tyreM = mat(0x1e1e1e), propM = mat(0x2a2a2a), glassD = mat(0x1a2630);
  // parody liveries of still-operating carriers (verified 2026): WestJet -> WestJest, Air Canada -> Air Canuck, Air Canada Jazz (2009 brand; Jazz Aviation) -> Air Canuck Jive
  const LIV = {
    westjest: { name: 'WestJest', body: '#f2f1ec', belly: '#d9d9d4', font: '#1d3a6e', lines: ['#1d3a6e', '#0f8f9a'], tail: 'westjest', tailHex: 0x0f8f9a },
    canuck: { name: 'AIR CANUCK', body: '#dde6eb', belly: '#9aa4ac', font: '#2e3a46', lines: [], tail: 'roundel', tailHex: 0xc8102e, spacing: 3 },
    jive: { name: 'Air Canuck Jive', body: '#dde6eb', belly: '#9aa4ac', font: '#2e3a46', lines: [], tail: 'roundel', tailHex: 0xc8102e },
  };
  const SPEC = {
    '737': { len: 33.6, r: 1.88, zc: 2.95, half: 17.15, cr: 6.4, ct: 1.3, uLE: 3.4, sw: 0.5, dih: 0.105, tr: 0.55, tt: 0.15, low: 1, eng: 'jet', engV: 4.9, engR: 0.86, engL: 4.2, fin: 6.4, finC: 6.6, finSw: 0.62, tpH: 6.6, tpC: 3.4, tip: 'winglet', d1: 4.4, win: 0.53, track: 2.85, nose: 4.6 },
    'a320': { len: 37.6, r: 1.98, zc: 3.05, half: 17.05, cr: 6.8, ct: 1.6, uLE: 4.0, sw: 0.47, dih: 0.09, tr: 0.6, tt: 0.16, low: 1, eng: 'jet', engV: 5.75, engR: 0.92, engL: 4.4, fin: 6.0, finC: 6.4, finSw: 0.66, tpH: 6.2, tpC: 3.4, tip: 'fence', d1: 4.9, win: 0.53, track: 3.8, nose: 5.1 },
    'dash8': { len: 22.3, r: 1.35, zc: 2.25, half: 12.95, cr: 2.6, ct: 1.5, uLE: 1.9, sw: 0.04, dih: 0.035, tr: 0.38, tt: 0.2, low: 0, eng: 'prop', engV: 4.1, engR: 0.62, engL: 6.2, fin: 4.6, finC: 4.6, finSw: 0.55, tpH: 3.95, tpC: 2.1, tip: '', d1: 2.6, win: 0.66, track: 4.1, nose: 2.2 },
  };
  // livery texture: 5 rows (top body | upper facet: titles + cockpit | side facet: windows + doors | lower facet: cheatline | belly). u runs nose->tail on the left side, tail->nose on the right (mirrored layout, text reads normally on both)
  const livTex = new Map();
  const livMat = (L, kind, left) => { const key = L.name + kind + left; if (livTex.has(key)) return livTex.get(key); const sp = SPEC[kind], ppm = 48, W = Math.ceil(sp.len * ppm), RH = 48, H = RH * 5;
    const t = ctex(W, H, (g) => { const X = (pos) => left ? pos * ppm : W - pos * ppm;
      g.fillStyle = L.body; g.fillRect(0, 0, W, RH * 4); g.fillStyle = L.belly; g.fillRect(0, RH * 4, W, RH);
      const gr = g.createLinearGradient(0, RH * 3, 0, RH * 4); gr.addColorStop(0, L.body); gr.addColorStop(0.55, L.body); gr.addColorStop(1, L.belly); g.fillStyle = gr; g.fillRect(0, RH * 3, W, RH);
      // cheatlines under the window row
      L.lines.forEach((c, i) => { g.fillStyle = c; g.fillRect(0, RH * 2 + 26 + i * 7, W, 6); });
      const tail0 = sp.len * 0.74, d2 = sp.len - (kind === 'dash8' ? 3.2 : 4.6);
      // passenger windows (skip doors / overwing exits spacing kept simple)
      g.fillStyle = '#26323c';
      for (let p = sp.d1 + 1.6; p < Math.min(tail0, d2 - 1.2); p += sp.win) { const x = X(p); g.beginPath(); g.roundRect ? g.roundRect(x - 4.5, RH * 2 + 6, 9, 14, 3) : g.rect(x - 4.5, RH * 2 + 6, 9, 14); g.fill(); }
      // doors: L1/R1 + rear, outlined, with a small window; overwing exits
      const door = (p, w, y0, y1, faint) => { const x = X(p); g.strokeStyle = faint ? 'rgba(90,98,106,0.45)' : 'rgba(70,78,86,0.9)'; g.lineWidth = faint ? 1.5 : 2; g.strokeRect(x - w * ppm / 2, y0, w * ppm, y1 - y0); if (!faint) { g.fillStyle = '#26323c'; g.fillRect(x - 4, y0 + 18, 8, 11); } };
      door(sp.d1, 0.86, RH + 2, RH * 2 + 40); door(d2, 0.8, RH + 4, RH * 2 + 40);
      if (kind !== 'dash8') for (const p of [sp.len * 0.47, sp.len * 0.47 + 1.0]) door(p, 0.5, RH + 34, RH * 2 + 26, true);
      // cockpit windows on the upper facet near the nose
      g.fillStyle = '#1c2630'; for (let k = 0; k < 3; k++) { const x0 = X(0.55 + k * 0.62), x1 = X(1.05 + k * 0.62); g.beginPath(); g.moveTo(x0, RH + 30); g.lineTo(x1, RH + 26); g.lineTo(x1, RH + 44); g.lineTo(x0, RH + 46); g.closePath(); g.fill(); }
      // title: fit between the L1 door and the wing root, never cropped
      const p0 = kind === 'dash8' ? 13.3 : sp.d1 + 1.4, p1 = kind === 'dash8' ? 17.2 : Math.min(sp.len * 0.46, tail0) - 0.6, /* m57: Dash 8 titles aft of the nacelles */ room = (p1 - p0) * ppm; let fs = 36; g.font = `bold ${fs}px Questrial, sans-serif`;
      const txt = L.spacing ? L.name.split('').join(String.fromCharCode(8202)) : L.name; let tw = g.measureText(txt).width; if (tw > room) { fs = Math.floor(fs * room / tw); g.font = `bold ${fs}px Questrial, sans-serif`; tw = g.measureText(txt).width; }
      g.fillStyle = L.font; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(txt, X((p0 + p1) / 2), RH + 21);   // canvas y 48..96 = upper facet (v 0.6..0.8)
    }, false);
    const m = mat({ map: t }); livTex.set(key, m); return m; };
  const finTex = new Map();
  const finMat = (L) => { if (finTex.has(L.tail)) return finTex.get(L.tail);
    const t = ctex(256, 256, (g, w, h) => {
      if (L.tail === 'westjest') { g.fillStyle = '#0f8f9a'; g.fillRect(0, 0, w, h); g.fillStyle = '#1d3a6e'; g.beginPath(); g.moveTo(0, 0); g.lineTo(w, 0); g.lineTo(w, h * 0.35); g.lineTo(0, h * 0.75); g.closePath(); g.fill(); g.strokeStyle = '#f2f1ec'; g.lineWidth = 6; g.beginPath(); g.moveTo(0, h * 0.8); g.lineTo(w, h * 0.4); g.stroke(); }
      else { g.fillStyle = '#c8102e'; g.fillRect(0, 0, w, h); g.fillStyle = '#f4f2ee'; g.beginPath(); g.arc(w * 0.5, h * 0.46, w * 0.27, 0, 7); g.fill();
        // simplified maple leaf in the roundel
        const cx = w * 0.5, cy = h * 0.47, s = w * 0.2, P = [[0, -1], [0.18, -0.62], [0.42, -0.72], [0.34, -0.3], [0.78, -0.42], [0.62, -0.12], [0.88, 0.04], [0.42, 0.28], [0.5, 0.5], [0.06, 0.4], [0.06, 0.9], [-0.06, 0.9], [-0.06, 0.4], [-0.5, 0.5], [-0.42, 0.28], [-0.88, 0.04], [-0.62, -0.12], [-0.78, -0.42], [-0.34, -0.3], [-0.42, -0.72], [-0.18, -0.62]];
        g.fillStyle = '#c8102e'; g.beginPath(); P.forEach(([px, py], i) => { const X = cx + px * s, Y = cy + py * s; i ? g.lineTo(X, Y) : g.moveTo(X, Y); }); g.closePath(); g.fill(); }
    }, false);
    const m = mat({ map: t }); finTex.set(L.tail, m); return m; };
  const tailSolid = new Map(); const tailM = (L) => { if (!tailSolid.has(L.tail)) tailSolid.set(L.tail, mat(L.tailHex)); return tailSolid.get(L.tail); };
  // convex polygon (map [x,y,h]) as a fan, wound so its normal points along `out`; both = also emit the back
  const _e1 = new THREE.Vector3(), _e2 = new THREE.Vector3(), _n = new THREE.Vector3();
  const face = (m, P, UV, out, both) => { const Vs = P.map(p => V(p[0], p[1], p[2])), o = V(out[0], out[1], out[2]);
    for (let k = 1; k < Vs.length - 1; k++) { let a = Vs[0], b = Vs[k], c = Vs[k + 1], ua = UV ? UV[0] : [0, 0], ub = UV ? UV[k] : [0, 0], uc = UV ? UV[k + 1] : [0, 0];
      _e1.subVectors(b, a); _e2.subVectors(c, a); _n.crossVectors(_e1, _e2); if (_n.lengthSq() < 1e-12) continue;
      if (_n.dot(o) < 0) { [b, c] = [c, b]; [ub, uc] = [uc, ub]; }
      Bt.tri(m, a, b, c, ua, ub, uc, false); if (both) Bt.tri(m, a, c, b, ua, uc, ub, false); } };
  const cen = (P) => { const c = [0, 0, 0]; for (const p of P) { c[0] += p[0]; c[1] += p[1]; c[2] += p[2]; } return c.map(v => v / P.length); };
  const sub3 = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
  // closed convex prism between two matching polygons (top / bottom or left / right skins)
  const pslab = (m, A_, B_, mSide) => { const C = cen(A_.concat(B_)); face(m, A_, null, sub3(cen(A_), C)); face(m, B_, null, sub3(cen(B_), C));
    for (let i = 0; i < A_.length; i++) { const j = (i + 1) % A_.length, Q = [A_[i], A_[j], B_[j], B_[i]]; face(mSide || m, Q, null, sub3(cen(Q), C)); } };
  // 10-gon cross-section with flat vertical sides (facet 9 = left side, 4 = right side)
  const SEC = []; for (let k = 0; k < 10; k++) { const ph = (18 + 36 * k) * Math.PI / 180; SEC.push([Math.cos(ph), Math.sin(ph)]); }
  const SEC8 = []; for (let k = 0; k < 8; k++) { const ph = (22.5 + 45 * k) * Math.PI / 180; SEC8.push([Math.cos(ph), Math.sin(ph)]); }
  const SEC12 = []; for (let k = 0; k < 12; k++) { const ph = (15 + 30 * k) * Math.PI / 180; SEC12.push([Math.cos(ph), Math.sin(ph)]); }
  // m58: obstacle registry (2D convex footprint + lowest underside z) so GSE never clips an aircraft, a jet bridge or other GSE
  const OBS = [], obsRect = (cx, cy, a, len, wid) => { const c = Math.cos(a), s = Math.sin(a), P = (u, v) => [cx + c * u - s * v, cy + s * u + c * v]; return [P(-len / 2, -wid / 2), P(len / 2, -wid / 2), P(len / 2, wid / 2), P(-len / 2, wid / 2)]; };
  const addObs = (poly, zMin, tag) => OBS.push({ poly: poly.map(p => [p[0], p[1]]), zMin, tag });
  const sat = (A_, B_) => { for (const P of [A_, B_]) for (let i = 0; i < P.length; i++) { const j = (i + 1) % P.length, nx = P[j][1] - P[i][1], ny = P[i][0] - P[j][0]; let a0 = 1e9, a1 = -1e9, b0 = 1e9, b1 = -1e9;
      for (const q of A_) { const d = q[0] * nx + q[1] * ny; a0 = Math.min(a0, d); a1 = Math.max(a1, d); } for (const q of B_) { const d = q[0] * nx + q[1] * ny; b0 = Math.min(b0, d); b1 = Math.max(b1, d); } if (a1 < b0 || b1 < a0) return false; } return true; };
  const clashes = (poly, zTop) => OBS.filter(o => zTop > o.zMin - 0.3 && sat(poly, o.poly)).map(o => o.tag);
  // generic loft along the heading: st = [[u, r, w(centre offset), sv(optional width scale)]] in order; sec = cross-section; mOf(i,k) -> material
  const loft = (F, st, sec, mOf, capA, capB) => { const R = st.map(([u, r, w, sv]) => sec.map(([c, s]) => F(u, c * r * (sv || 1), w + s * r)));
    for (let i = 0; i < st.length - 1; i++) for (let k = 0; k < sec.length; k++) { const k2 = (k + 1) % sec.length, Q = [R[i][k], R[i][k2], R[i + 1][k2], R[i + 1][k]];
      const mid = cen(Q), cc = F((st[i][0] + st[i + 1][0]) / 2, 0, (st[i][2] + st[i + 1][2]) / 2); const [m, uv] = mOf(i, k); face(m, Q, uv, sub3(mid, cc)); }
    if (capA) face(capA, R[0], null, sub3(cen(R[0]), cen(R[1]))); if (capB) face(capB, R[R.length - 1], null, sub3(cen(R[R.length - 1]), cen(R[R.length - 2])));
    return R; };
  const wheel = (x, y, a, R, wdt) => K.cyl(x, y, R - wdt / 2 + gz(x, y), R, wdt, tyreM, { rz: Math.PI / 2, a: a + Math.PI / 2, seg: 8 });
  const airliner = (x, y, hd, kind, L) => {
    const sp = SPEC[kind], fx = Math.cos(hd), fy = Math.sin(hd), lx = -fy, ly = fx, g = gz(x, y), zc = g + sp.zc, Ln = sp.len, r = sp.r;
    const F = (u, v, w) => [x + fx * u + lx * v, y + fy * u + ly * v, zc + w];
    const at = (u, v) => [x + fx * u + lx * v, y + fy * u + ly * v];
    // fuselage stations tail -> nose: [u, radius, centre offset]
    const up = kind === 'dash8' ? 0.78 : 0.6;
    const ST = [[-Ln / 2, 0.12 * r, up * r], [-Ln / 2 + 0.06 * Ln, 0.45 * r, up * 0.72 * r], [-Ln / 2 + 0.17 * Ln, 0.8 * r, up * 0.3 * r], [-Ln / 2 + 0.27 * Ln, r, 0], [Ln / 2 - 0.14 * Ln, r, 0],
      [Ln / 2 - 0.075 * Ln, 0.88 * r, -0.06 * r], [Ln / 2 - 0.035 * Ln, 0.62 * r, -0.16 * r], [Ln / 2 - 0.01 * Ln, 0.3 * r, -0.26 * r], [Ln / 2, 0.05 * r, -0.3 * r]];
    const prof = (u) => { for (let i = 0; i < ST.length - 1; i++) if (u >= ST[i][0] && u <= ST[i + 1][0]) { const t = (u - ST[i][0]) / (ST[i + 1][0] - ST[i][0]); return [ST[i][1] + (ST[i + 1][1] - ST[i][1]) * t, ST[i][2] + (ST[i + 1][2] - ST[i][2]) * t]; } return u < 0 ? [ST[0][1], ST[0][2]] : [ST[ST.length - 1][1], ST[ST.length - 1][2]]; };
    const mL = livMat(L, kind, true), mR = livMat(L, kind, false);
    const ROWV = { top: 0.9, upper: [0.6, 0.8], side: [0.4, 0.6], lower: [0.2, 0.4], belly: 0.1 };
    const uOf = (i, left) => { const pos = Ln / 2 - ST[i][0]; return left ? pos / Ln : 1 - pos / Ln; };
    // facet -> [material, uv]: left facets 8 (lower), 9 (side), 0 (upper); right 5, 4, 3; top 1, 2; belly 6, 7
    const fus = (i, k) => { const left = (k === 8 || k === 9 || k === 0 || k === 1 || k === 6), m = left ? mL : mR, u0 = uOf(i, left), u1 = uOf(i + 1, left);
      let v0, v1; // v at SEC[k] and SEC[k+1]
      if (k === 9) [v0, v1] = [0.4, 0.6]; else if (k === 0) [v0, v1] = [0.6, 0.8]; else if (k === 8) [v0, v1] = [0.2, 0.4];
      else if (k === 4) [v0, v1] = [0.6, 0.4]; else if (k === 3) [v0, v1] = [0.8, 0.6]; else if (k === 5) [v0, v1] = [0.4, 0.2];
      else if (k === 1 || k === 2) [v0, v1] = [0.9, 0.9]; else [v0, v1] = [0.1, 0.1];
      return [m, [[u0, v0], [u0, v1], [u1, v1], [u1, v0]]]; };
    loft(F, ST.map(([u, rr, w]) => [u, rr, w]), SEC.map(([c, s]) => [c, s * 1.04]), fus, mL, mL);
    // wings: swept, tapered, dihedral; low wing on the jets, shoulder wing on the Dash 8
    const vr = sp.low ? r * 0.72 : 0.3, wr = sp.low ? -0.62 * r : r * 1.04 + 0.16,   /* m58: Dash 8 wing sits on the crown (faired), not through the cabin */ tanS = Math.tan(sp.sw), wingTopW = [];
    for (const sg of [1, -1]) {
      const span = sp.half - vr, rLE = [sp.uLE, sg * vr, wr], tLE = [sp.uLE - span * tanS, sg * sp.half, wr + span * Math.tan(sp.dih)];
      const top = [F(rLE[0], rLE[1], rLE[2]), F(tLE[0], tLE[1], tLE[2]), F(tLE[0] - sp.ct, tLE[1], tLE[2]), F(rLE[0] - sp.cr, rLE[1], rLE[2])];
      const bot = [F(rLE[0], rLE[1], rLE[2] - sp.tr), F(tLE[0], tLE[1], tLE[2] - sp.tt), F(tLE[0] - sp.ct, tLE[1], tLE[2] - sp.tt * 0.6), F(rLE[0] - sp.cr, rLE[1], rLE[2] - sp.tr * 0.5)];
      { const AF = [[0, -0.5], [0.07, -0.1], [0.3, 0], [0.8, -0.1], [1, -0.42], [0.6, -1], [0.14, -0.92]]   /* m63: flatter upper skin so the wing reads full-chord from above */, sec = (le, c, t) => AF.map(([a, b]) => F(le[0] - a * c, le[1], le[2] + b * t));
        pslab(wingM, sec(rLE, sp.cr, sp.tr), sec(tLE, sp.ct, sp.tt)); }   // m58: 7-point airfoil (round LE, thin TE) instead of a flat plate
      addObs(top, Math.min(...bot.map(p => p[2])) - 0.15, 'wing:' + kind);
      wingTopW.push({ sg, rLE, tLE, top });
      if (sp.tip === 'winglet') { const b0 = F(tLE[0] - 0.1, tLE[1], tLE[2]), b1 = F(tLE[0] - sp.ct, tLE[1], tLE[2]), t0 = F(tLE[0] - 1.5, tLE[1] + sg * 0.35, tLE[2] + 2.3), t1 = F(tLE[0] - 2.2, tLE[1] + sg * 0.35, tLE[2] + 2.3); face(tailM(L), [b0, b1, t1, t0], null, [lx * sg, ly * sg, 0], true); }
      if (sp.tip === 'fence') { const b0 = F(tLE[0] + 0.2, tLE[1], tLE[2] - 0.35), b1 = F(tLE[0] - 1.0, tLE[1], tLE[2] - 0.35), t0 = F(tLE[0] - 0.35, tLE[1], tLE[2] + 0.55), t1 = F(tLE[0] - 1.0, tLE[1], tLE[2] + 0.55); face(tailM(L), [b0, b1, t1, t0], null, [lx * sg, ly * sg, 0], true); }
      // walkable wing tops
      const poly = top.map(p => [p[0], p[1]]); let mnx = 1e9, mny = 1e9, mxx = -1e9, mxy = -1e9; for (const [px, py] of poly) { mnx = Math.min(mnx, px); mny = Math.min(mny, py); mxx = Math.max(mxx, px); mxy = Math.max(mxy, py); }
      const wTopAt = (px, py) => { const v = Math.abs((px - x) * lx + (py - y) * ly); return zc + wr + Math.max(0, v - vr) * Math.tan(sp.dih) + 0.02; };
      col.addPlatform({ minx: mnx, miny: mny, maxx: mxx, maxy: mxy, top: zc + wr + span * Math.tan(sp.dih), h: (px, py) => pip(px, py, poly) ? wTopAt(px, py) : null });
      // engines
      const v = sg * sp.engV, leU = sp.uLE - (sp.engV - vr) * tanS, wingW = wr + (sp.engV - vr) * Math.tan(sp.dih);
      if (sp.eng === 'jet') { const R0 = sp.engR, ec = wingW - 0.12 - R0 * 0.55, u0 = leU + 2.3, EF = (u, vv, w) => F(u, v + vv, w);
        loft(EF, [[u0 - sp.engL - 0.6, R0 * 0.25, ec], [u0 - sp.engL, R0 * 0.62, ec], [u0 - 2.2, R0 * 0.96, ec - 0.03], [u0 - 0.55, R0, ec - 0.04], [u0, R0 * 0.93, ec - 0.02]], SEC12, () => [engM, null], engM, intakeM);
        addObs(obsRect(...at(u0 - sp.engL / 2, v), hd, sp.engL + 1.6, R0 * 2 + 0.4), g, 'engine:' + kind);
        // pylon
        K.box(...at(u0 - 2.6, v), zc + ec + R0 * 0.6, 3.2, 0.32, wingW - sp.tr * 0.7 - ec - R0 * 0.6 + 0.2, wingM, { a: hd });
        col.addCircle(...at(u0 - 1.8, v), R0 + 0.1, { zTop: zc + ec + R0, kind: 'wall' }); }
      else { // m58: Dash 8 nacelle hangs under the wing (top buried in the wing), runs past the trailing edge; prop at its nose; mains retract into it
        const R0 = sp.engR, cLoc = sp.cr - (sp.cr - sp.ct) * (sp.engV - vr) / (sp.half - vr), tLoc = sp.tr - (sp.tr - sp.tt) * (sp.engV - vr) / (sp.half - vr), wb = wingW - tLoc;
        const ec = wb - 0.48, u0 = leU + 2.2, uEnd = leU - cLoc - 1.4, EF = (u, vv, w) => F(u, v + vv, w), NS = SEC12.map(([c, s]) => [c, s * 1.3]);
        loft(EF, [[u0, R0 * 0.62, ec + 0.04], [u0 - 0.45, R0 * 0.94, ec], [u0 - 1.5, R0, ec], [leU - cLoc * 0.55, R0 * 0.96, ec + 0.04], [uEnd + 0.6, R0 * 0.6, ec + 0.3], [uEnd, R0 * 0.22, ec + 0.45]], NS, () => [engM, null], intakeM, engM);
        loft(EF, [[u0, R0 * 0.6, ec], [u0 + 0.35, R0 * 0.45, ec], [u0 + 0.75, R0 * 0.08, ec]], SEC8, () => [propM, null], null, null);   // spinner
        for (let b = 0; b < 4; b++) { const ang = Math.PI / 4 + b * Math.PI / 2, c = Math.cos(ang), s = Math.sin(ang), pu = u0 + 0.22;
          const q = (rad, wd) => [F(pu + wd * 0.2, v + c * rad - s * wd, ec + s * rad + c * wd), F(pu - wd * 0.2, v + c * rad + s * wd, ec + s * rad - c * wd)];
          const [a0, a1] = q(0.35, 0.15), [b0, b1] = q(1.95, 0.08); face(propM, [a0, b0, b1, a1], null, [fx, fy, 0], true); }
        // exhaust stub on the outboard flank
        K.box(...at(leU - cLoc * 0.35, v + sg * R0 * 0.85), zc + ec + 0.1, 0.9, 0.18, 0.28, intakeM, { a: hd });
        // main gear: oleo + drag brace from the nacelle bay, twin wheels, open bay doors
        const gu = leU - cLoc * 0.5, nb = zc + ec - R0 * 1.18;
        K.beam([...at(gu, v), nb + 0.1], [...at(gu, v), g + 0.42], 0.17, gearM); K.beam([...at(gu, v), g + 0.95], [...at(gu + 1.1, v), nb + 0.05], 0.09, gearM);
        for (const dv of [-0.3, 0.3]) wheel(...at(gu, v + dv), hd, 0.42, 0.3);
        for (const d of [1, -1]) K.box(...at(gu - 0.1, v + d * R0 * 0.5), nb - 0.5, 1.3, 0.04, 0.5, gearM, { a: hd });
        col.addBox(...at((u0 + uEnd) / 2, v), u0 - uEnd, R0 * 2, hd, { zTop: zc + ec + R0 * 1.2, zBot: nb, kind: 'wall' });
        addObs(obsRect(...at((u0 + uEnd) / 2, v), hd, u0 - uEnd + 0.8, R0 * 2 + 0.4), nb, 'nacelle:' + kind);
        addObs(obsRect(...at(u0 + 0.2, v), hd, 0.9, 4.1), zc + ec - 2.0, 'prop:' + kind);
        addObs(obsRect(...at(gu, v), hd, 1.4, 1.2), g, 'gear:' + kind); }
    }
    if (!sp.low) { const bodyM = mat(parseInt(L.body.slice(1), 16)), sv = 1.0 / 0.62;   // m58: wing-to-body fairing on the crown
      loft(F, [[sp.uLE + 1.6, 0.12, 1.35, sv], [sp.uLE + 0.3, 0.62, 0.95, sv], [sp.uLE - sp.cr + 0.1, 0.62, 0.95, sv], [sp.uLE - sp.cr - 1.9, 0.14, 1.25, sv]], SEC8, () => [bodyM, null], bodyM, bodyM); }
    // fin (swept, tapered) + rudder edge, livery art on both skins
    const rootLE = -Ln / 2 + (kind === 'dash8' ? 0.27 : 0.3) * Ln, cF = sp.finC, topW = (u) => { const [rr, w] = prof(u); return w + rr * 1.04 - 0.08; };
    const tipLEu = rootLE - sp.fin * Math.tan(sp.finSw), tipC = cF * (kind === 'dash8' ? 0.62 : 0.36), finTop = Math.max(topW(rootLE), topW(rootLE - cF)) + sp.fin;
    const fT = [0.22, 0.08], finSkin = (sg) => [F(rootLE, sg * fT[0], topW(rootLE)), F(tipLEu, sg * fT[1], finTop), F(tipLEu - tipC, sg * fT[1], finTop), F(rootLE - cF, sg * fT[0] * 0.5, topW(rootLE - cF))];
    { const Lf = finSkin(1), Rf = finSkin(-1), fm = finMat(L), uvL = [[0, 0], [(rootLE - tipLEu) / cF, 1], [(rootLE - tipLEu + tipC) / cF, 1], [1, 0]], uvR = uvL.map(([u, v]) => [1 - u, v]);
      face(fm, Lf, uvL, [lx, ly, 0]); face(fm, Rf, uvR, [-lx, -ly, 0]); const C = cen(Lf.concat(Rf)); for (let i = 0; i < 4; i++) { const j = (i + 1) % 4, Q = [Lf[i], Lf[j], Rf[j], Rf[i]]; face(tailM(L), Q, null, sub3(cen(Q), C)); } }
    // tailplanes: low on the jets, T-tail on the Dash 8
    for (const sg of [1, -1]) { const tLE = kind === 'dash8' ? tipLEu + 0.2 : -Ln / 2 + 0.15 * Ln, w0 = kind === 'dash8' ? finTop - 0.05 : prof(tLE)[1] + 0.15, v0 = kind === 'dash8' ? 0.1 : prof(tLE)[0] * 0.7, hs = sp.tpH - v0;
      const tS = Math.tan(kind === 'dash8' ? 0.2 : 0.6), d = kind === 'dash8' ? 0 : 0.12, c0 = sp.tpC, c1 = sp.tpC * 0.4;
      const top = [F(tLE, sg * v0, w0), F(tLE - hs * tS, sg * sp.tpH, w0 + hs * d), F(tLE - hs * tS - c1, sg * sp.tpH, w0 + hs * d), F(tLE - c0, sg * v0, w0)];
      pslab(kind === 'dash8' ? tailM(L) : wingM, top, top.map(p => [p[0], p[1], p[2] - 0.18])); addObs(top, Math.min(...top.map(p => p[2])) - 0.3, 'tailplane:' + kind); }
    // nose gear + mains (jets)
    { const nu = Ln / 2 - sp.nose, belly = prof(nu)[1] - prof(nu)[0]; K.beam([...at(nu, 0), zc + belly + 0.1], [...at(nu, 0), g + 0.36], 0.14, gearM); for (const dv of [-0.22, 0.22]) wheel(...at(nu, dv), hd, 0.36, 0.22); }
    if (sp.low) { const mu = sp.uLE - sp.cr * 0.66; for (const sg of [1, -1]) { const v = sg * sp.track; K.beam([...at(mu, v), zc + wr - sp.tr], [...at(mu, v), g + 0.55], 0.2, gearM); for (const du of [0]) for (const dv of [-0.35, 0.35]) wheel(...at(mu + du, v + dv), hd, 0.55, 0.36); } }
    // collision: solid fuselage, skateable crown
    col.addBox(x, y, Ln - 1.2, r * 2, hd, { zTop: zc + r, zBot: g - 0.5, kind: 'wall' });
    addObs(obsRect(x, y, hd, Ln, r * 2), zc - r * 0.95, 'fuselage:' + kind); addObs(obsRect(...at(Ln / 2 - sp.nose, 0), hd, 1.2, 1.0), g, 'nosegear:' + kind);
    if (sp.low) for (const sg of [1, -1]) addObs(obsRect(...at(sp.uLE - sp.cr * 0.66, sg * sp.track), hd, 1.6, 1.4), g, 'maingear:' + kind);
    col.addPlatform(boxPlatform(x, y, Ln * 0.62, r * 0.9, hd, zc + r * 1.04));
    const doorU = Ln / 2 - sp.d1;
    return { x, y, at, fx, fy, lx, ly, g, sp, kind, hd, zc, vr, door: at(doorU, r), doorU, sill: zc - 0.35 * r / 1.88 * 1.0 - (kind === 'dash8' ? 0.4 : 0) };
  };
  const sites = [];
  const SITE_BR = new Map();
  const place = (b, kind, L) => { const door = b[b.length - 1];
    // nose-in, heading toward the terminal (perpendicular to the bridge run), L1 door on the left at the bridge head
    const run = Math.atan2(b[0][1] - b[1][1], b[0][0] - b[1][0]);
    const fx = Math.cos(run), fy = Math.sin(run), lx = -fy, ly = fx, sp = SPEC[kind];
    const cx = door[0] - fx * (sp.len / 2 - sp.d1) - lx * (sp.r + 1.0), cy = door[1] - fy * (sp.len / 2 - sp.d1) - ly * (sp.r + 1.0);
    return airliner(cx, cy, run, kind, L); };
  if (A.bridges[0]) { const s = place(A.bridges[0], '737', LIV.westjest); sites.push(s); SITE_BR.set(0, s); }
  if (A.bridges[2]) { const s = place(A.bridges[2], 'a320', LIV.canuck); sites.push(s); SITE_BR.set(2, s); }
  // a Dash 8 on a ground-loading stand just past the bridges, nose toward the terminal
  // m57: was 2 m off the A320's nose (overlapping); now on its own stand on the far side of bridge 4, clear of the tunnel
  if (A.bridges[3]) { const b = A.bridges[3], run = Math.atan2(b[0][1] - b[1][1], b[0][0] - b[1][0]), fx = Math.cos(run), fy = Math.sin(run), lx = -fy, ly = fx;
    for (const [du, dl] of [[-8, -18], [-14, -20], [-20, -22]]) { const x = b[1][0] + fx * du + lx * dl, y = b[1][1] + fy * du + ly * dl; if (!onLane(x, y, 14)) { sites.push(airliner(x, y, run, 'dash8', LIV.jive)); A._dash8 = [x, y, run]; break; } } }

  // jet bridges: rotunda -> tunnel -> head; where an aircraft is parked the head swings to its L1 door, the tunnel slopes to the sill and an accordion canopy meets the skin
  const brM = mat({ map: T.steel, tint: 0xb8b4aa }), canopyM = mat(0x2c2e30), brGlass = mat(0x36505c);
  const tunnel = (p, q, zp, zq, w, h) => { const a = Math.atan2(q[1] - p[1], q[0] - p[0]), nx = -Math.sin(a) * w / 2, ny = Math.cos(a) * w / 2;
    const P0 = [p[0] + nx, p[1] + ny], P1 = [p[0] - nx, p[1] - ny], Q0 = [q[0] + nx, q[1] + ny], Q1 = [q[0] - nx, q[1] - ny];
    const bot = [[...P0, zp], [...P1, zp], [...Q1, zq], [...Q0, zq]], top = bot.map(v => [v[0], v[1], v[2] + h]); pslab(brM, top, bot);
    // glazed strip along both sides
    for (const [A0, B0] of [[P0, Q0], [P1, Q1]]) { const k = 0.03 / (w / 2);
      const off = (P) => [P[0] + (P[0] - (P === A0 ? p : q)[0]) * k, P[1] + (P[1] - (P === A0 ? p : q)[1]) * k];
      const a0 = off(A0), b0 = off(B0); face(brGlass, [[...a0, zp + 1.1], [...b0, zq + 1.1], [...b0, zq + 2.0], [...a0, zp + 2.0]], null, [nx * (A0 === P0 ? 1 : -1), ny * (A0 === P0 ? 1 : -1), 0]); }
    addObs([P0, P1, Q1, Q0], Math.min(zp, zq), 'bridge-tunnel');
    const L = Math.hypot(q[0] - p[0], q[1] - p[1]); col.addBox((p[0] + q[0]) / 2, (p[1] + q[1]) / 2, L, w, a, { zTop: Math.max(zp, zq) + h, zBot: Math.min(zp, zq), kind: 'wall' }); };
  A.bridges.forEach((br, bi) => {
    const gr = gz(br[0][0], br[0][1]), z0 = gr + 3.4, s = SITE_BR.get(bi);
    K.cyl(br[0][0], br[0][1], gr, 1.6, z0 + 2.9 - gr, concD, { c: true, top: true, seg: 8 });   // rotunda
    addObs(obsRect(br[0][0], br[0][1], 0, 3.4, 3.4), gr, 'bridge-rotunda');
    if (!s) { for (let i = 0; i < br.length - 1; i++) tunnel(br[i], br[i + 1], z0, z0, 2.9, 2.9); const m = br[br.length - 2], gl = gz(m[0], m[1]);
      addObs(obsRect(m[0], m[1], 0, 3.0, 3.6), gl, 'bridge-bogie'); K.box(m[0], m[1], gl, 1.2, 3.2, 0.6, dark, { c: true, top: true }); K.cyl(m[0] - 0.9, m[1], gl + 0.6, 0.22, z0 - gl - 0.6, steel, { c: true, seg: 6 }); K.cyl(m[0] + 0.9, m[1], gl + 0.6, 0.22, z0 - gl - 0.6, steel, { c: true, seg: 6 }); return; }
    const sill = s.sill, cabC = [s.door[0] + s.lx * 2.55, s.door[1] + s.ly * 2.55];   // cab 3.1 m deep, its face 1.0 m off the skin + canopy
    const head = br[1], zh = sill + (z0 - sill) * 0.15;
    tunnel(br[0], head, z0, zh, 2.9, 2.8); tunnel(head, cabC, zh, sill, 2.9, 2.8);
    // cab (square to the fuselage) + accordion canopy onto the door
    K.box(cabC[0], cabC[1], sill - 0.15, 3.2, 3.1, 2.95, brM, { a: s.hd, c: true, top: true }); addObs(obsRect(cabC[0], cabC[1], s.hd, 3.4, 3.3), sill - 0.15, 'bridge-cab');
    K.box(cabC[0] + s.fx * 0, cabC[1], sill + 1.0, 3.22, 3.12, 0.8, brGlass, { a: s.hd });
    { const cx = s.door[0] + s.lx * 0.55, cy = s.door[1] + s.ly * 0.55; K.box(cx, cy, sill - 0.05, 1.5, 1.0, 2.25, canopyM, { a: s.hd });
      for (let k = 0; k < 3; k++) K.box(cx + s.lx * (-0.35 + k * 0.35), cy + s.ly * (-0.35 + k * 0.35), sill - 0.1, 1.62, 0.08, 2.35, brM, { a: s.hd }); }
    // drive bogie under the head
    { const gx = (head[0] + cabC[0]) / 2, gy = (head[1] + cabC[1]) / 2, gl = gz(gx, gy), zt = (zh + sill) / 2; K.box(gx, gy, gl + 0.3, 1.2, 3.0, 0.6, dark, { a: s.hd, c: true }); addObs(obsRect(gx, gy, s.hd, 1.6, 3.4), gl, 'bridge-bogie');
      for (const sg of [1, -1]) K.beam([gx + s.fx * sg * 0.9, gy + s.fy * sg * 0.9, gl + 0.9], [gx + s.fx * sg * 0.9, gy + s.fy * sg * 0.9, zt], 0.3, steel);
      for (const sg of [1, -1]) wheel(gx + s.lx * sg * 1.3, gy + s.ly * sg * 1.3, s.hd, 0.4, 0.35); }
  });

  // ground support equipment around each airliner (service side = right), skipped where it would sit on a lane
  const gseY = mat(0xd9a414), gseW = mat(0xe8e6e0), gseB = mat(0x2a4a7a), gseG = mat(0x5a6670), tankM = mat(0xd8d6d0);
  const truckCab = (x, y, a, z, m) => { const c = Math.cos(a), s = Math.sin(a); K.box(x, y, z, 2.1, 2.3, 1.9, m, { a, c: true, top: true }); K.box(x + c * 1.06, y + s * 1.06, z + 0.85, 0.04, 2.0, 0.85, glassD, { a }); for (const sg of [1, -1]) K.box(x + c * 0.2 - s * sg * 1.16, y + s * 0.2 + c * sg * 1.16, z + 0.95, 1.0, 0.04, 0.7, glassD, { a }); };
  const wheels4 = (x, y, a, len, trk, R) => { const c = Math.cos(a), s = Math.sin(a); for (const du of [len / 2, -len / 2]) for (const dv of [trk / 2, -trk / 2]) wheel(x + c * du - s * dv, y + s * du + c * dv, a, R, 0.3); };
  const tugTrain = (x, y, a, n) => { const c = Math.cos(a), s = Math.sin(a), g = gz(x, y);
    // tug: low yellow body, open cab frame + roof
    K.box(x, y, g + 0.3, 2.8, 1.5, 0.75, gseY, { a, c: true, top: true }); K.box(x - c * 0.5, y - s * 0.5, g + 1.05, 0.9, 1.2, 0.5, dark, { a });
    for (const [du, dv] of [[0.2, 0.65], [0.2, -0.65], [-1.2, 0.65], [-1.2, -0.65]]) K.box(x + c * du - s * dv, y + s * du + c * dv, g + 1.05, 0.08, 0.08, 1.05, dark, { a });
    K.box(x - c * 0.5, y - s * 0.5, g + 2.1, 1.6, 1.5, 0.08, gseY, { a }); wheels4(x, y, a, 1.8, 1.5, 0.32);
    // baggage carts with curtain sides and a roof
    for (let k = 0; k < n; k++) { const d = 3.1 + k * 3.6, cx = x - c * d, cy = y - s * d, gc = gz(cx, cy);
      K.box(cx, cy, gc + 0.35, 2.9, 1.5, 0.12, steel, { a, top: true }); K.box(cx, cy, gc + 0.47, 2.7, 1.42, 1.25, gseG, { a, c: true });
      for (const sg of [1, -1]) K.box(cx - s * sg * 0.73, cy + c * sg * 0.73, gc + 0.55, 2.6, 0.04, 1.1, gseB, { a });
      K.box(cx, cy, gc + 1.72, 2.95, 1.55, 0.08, gseB, { a, top: true }); wheels4(cx, cy, a, 1.9, 1.3, 0.22);
      K.beam([cx + c * 1.45, cy + s * 1.45, gc + 0.4], [cx + c * 2.15, cy + s * 2.15, gc + 0.4], 0.07, dark); } };
  const beltLoader = (x0, y0, x1, y1, z1) => {   // conveyor from the ground (x0,y0) up to a hold door at (x1,y1,z1)
    const a = Math.atan2(y1 - y0, x1 - x0), c = Math.cos(a), s = Math.sin(a), L = Math.hypot(x1 - x0, y1 - y0), g0 = gz(x0, y0), mx = (x0 + x1) / 2, my = (y0 + y1) / 2, gm = gz(mx, my);
    K.box(mx - c * 0.6, my - s * 0.6, gm + 0.3, L * 0.72, 1.7, 0.55, gseW, { a, c: true }); wheels4(mx - c * 0.6, my - s * 0.6, a, L * 0.55, 1.7, 0.3);
    const nx = -s * 0.42, ny = c * 0.42, za = g0 + 0.7, zb = z1 - 0.1;
    const belt = [[x0 + nx, y0 + ny, za], [x1 + nx, y1 + ny, zb], [x1 - nx, y1 - ny, zb], [x0 - nx, y0 - ny, za]]; pslab(dark, belt, belt.map(p => [p[0], p[1], p[2] - 0.22]), gseW);
    for (const sg of [1, -1]) K.beam([x0 + nx * sg * 1.15, y0 + ny * sg * 1.15, za + 0.3], [x1 + nx * sg * 1.15, y1 + ny * sg * 1.15, zb + 0.3], 0.06, gseY);
    K.beam([mx - c * 0.6, my - s * 0.6, gm + 0.85], [mx + c * 1.2, my + s * 1.2, (za + zb) / 2 - 0.2], 0.16, steel);
    const kx = x0 + c * 1.6 - s * 1.25, ky = y0 + s * 1.6 + c * 1.25; K.box(kx, ky, g0 + 0.55, 1.3, 0.9, 1.2, gseW, { a }); K.box(kx + c * 0.66, ky + s * 0.66, g0 + 1.2, 0.04, 0.8, 0.5, glassD, { a }); };
  const fuelTruck = (x, y, a) => { const c = Math.cos(a), s = Math.sin(a), g = gz(x, y);
    K.box(x - c * 0.9, y - s * 0.9, g + 0.55, 7.4, 2.3, 0.35, dark, { a }); truckCab(x + c * 3.6, y + s * 3.6, a, g + 0.6, gseW);
    loft((u, v, w) => [x + c * u - s * v, y + s * u + c * v, g + w], [[-4.75, 0.6, 2.0], [-4.6, 1.05, 2.0], [1.9, 1.05, 2.0], [2.05, 0.6, 2.0]], SEC8.map(([cc, ss]) => [cc * 1.05, ss * 0.95]), () => [tankM, null], tankM, tankM);
    K.box(x - c * 1.3, y - s * 1.3, g + 1.75, 6.5, 2.32, 0.28, redM, { a });
    K.box(x - c * 4.6, y - s * 4.6, g + 0.9, 0.5, 2.0, 1.0, steel, { a }); for (let k = 0; k < 5; k++) K.box(x - c * 4.95 + 0, y - s * 4.95, g + 0.9 + k * 0.38, 0.06, 0.5, 0.05, steel, { a });
    wheels4(x - c * 1.6, y - s * 1.6, a, 3.0, 2.1, 0.5); wheels4(x + c * 3.2, y + s * 3.2, a, 0.01, 2.1, 0.5);
    col.addBox(x - c * 1.3, y - s * 1.3, 6.6, 2.3, a, { zTop: g + 3.0, kind: 'wall' }); col.addPlatform(boxPlatform(x - c * 1.3, y - s * 1.3, 6.2, 1.2, a, g + 3.0)); };
  const cateringTruck = (x, y, a, zDoor) => {   // a points from the truck toward the aircraft; box raised on a scissor lift to the door sill
    const c = Math.cos(a), s = Math.sin(a), g = gz(x, y); K.box(x, y, g + 0.5, 7.0, 2.3, 0.35, dark, { a }); truckCab(x - c * 2.6, y - s * 2.6, a + Math.PI, g + 0.6, gseW); wheels4(x, y, a, 4.2, 2.1, 0.45);
    const bx = x + c * 1.0, by = y + s * 1.0, zb = Math.max(g + 1.4, zDoor);
    for (const sg of [1, -1]) { const ox = -s * sg * 0.9, oy = c * sg * 0.9; K.beam([bx - c * 1.8 + ox, by - s * 1.8 + oy, g + 0.85], [bx + c * 1.8 + ox, by + s * 1.8 + oy, zb], 0.12, steel); K.beam([bx + c * 1.8 + ox, by + s * 1.8 + oy, g + 0.85], [bx - c * 1.8 + ox, by - s * 1.8 + oy, zb], 0.12, steel); }
    K.box(bx, by, zb, 4.6, 2.4, 2.5, gseW, { a, c: true, top: true }); K.box(bx, by, zb + 1.7, 4.62, 2.42, 0.32, cartB, { a });
    K.box(bx + c * 2.6, by + s * 2.6, zb, 0.7, 1.8, 0.08, steel, { a, top: true }); };
  // m58: every GSE item tries a list of candidate spots; a spot is used only if its footprint (with its height) clears every aircraft part, jet bridge and already-placed GSE, and is off the lanes
  const GSE_LOG = [];
  const tryPlace = (site, item, cands, fp, draw) => { for (let i = 0; i < cands.length; i++) { const c = cands[i], F_ = fp(...c), hit = clashes(F_.poly, F_.zTop), lane = onLane(F_.cx, F_.cy, 3);
      if (!hit.length && !lane) { draw(...c); addObs(F_.poly, F_.zBase, 'gse:' + item); GSE_LOG.push({ site, item, cand: i, ok: true }); return true; } GSE_LOG.push({ site, item, cand: i, ok: false, hit: hit.slice(0, 3), lane }); } return false; };
  const fpBox = (x, y, a, du0, du1, wid, zTop) => {   /* 0.5 m clearance all round */ const c = Math.cos(a), s = Math.sin(a), m = (du0 + du1) / 2, cx = x + c * m, cy = y + s * m, g = gz(x, y); return { poly: obsRect(cx, cy, a, du1 - du0 + 1.0, wid + 1.0), zTop: g + zTop, zBase: g, cx, cy }; };
  for (const s of sites) { const { at, hd, sp, kind, zc } = s, r = sp.r, Ln = sp.len, R = (u, v) => at(u, -v);   // right side = -l
    if (kind !== 'dash8') { const cp = R(Ln / 2 - sp.d1 - 0.2, r + 4.0), a = hd + Math.PI / 2;
      tryPlace(kind, 'catering', [[cp[0], cp[1], a]], (x, y, a) => { const f = fpBox(x, y, a, -3.7, 3.3, 2.5, 0); f.zTop = Math.max(f.zBase + 1.4, s.sill) + 2.5; return f; }, (x, y, a) => cateringTruck(x, y, a, s.sill)); }
    const holdZ = kind === 'dash8' ? zc + 0.1 : zc - r * 0.55;
    const aftUs = kind === 'dash8' ? [-0.3, -0.27, -0.33].map(k => k * Ln) : [-0.265, -0.245, -0.285].map(k => k * Ln)   /* m63: aft hold, well clear of the trailing edge */;
    let aftU = aftUs[0];
    tryPlace(kind, 'belt', aftUs.map(u => [...R(u, r + 7.2), ...R(u, r + 0.35), u]), (x0, y0, x1, y1) => { const a = Math.atan2(y1 - y0, x1 - x0), L = Math.hypot(x1 - x0, y1 - y0); const f = fpBox(x0, y0, a, -0.3, L - 1.0, 3.8, 0); f.zTop = holdZ + 0.4; return f; },
      (x0, y0, x1, y1, u) => { aftU = u; beltLoader(x0, y0, x1, y1, holdZ); });
    const nC = kind === 'dash8' ? 2 : 3, tugLen = 3.1 + (nC - 1) * 3.6 + 1.5;
    tryPlace(kind, 'tug', [[aftU - 1.0, r + 10.5], [aftU - 1.0, r + 12.5], [aftU - 4.0, r + 11.0], [aftU + 8.0, r + 11.0], [aftU - 1.0, r + 15.0]].map(([u, v]) => [...R(u, v), hd]),
      (x, y, a) => fpBox(x, y, a, -tugLen, 1.5, 1.8, 2.2), (x, y, a) => tugTrain(x, y, a, nC));
    if (kind !== 'dash8') { const tanS = Math.tan(sp.sw), LEu = (v) => sp.uLE - (v - s.vr) * tanS, chord = (v) => sp.cr - (sp.cr - sp.ct) * (v - s.vr) / (sp.half - s.vr);
      const wingBot = (v) => zc + (-0.62 * r) + (v - s.vr) * Math.tan(sp.dih) - (sp.tr - (sp.tr - sp.tt) * (v - s.vr) / (sp.half - s.vr)) * 0.9;
      const cands = []; for (const da of [-0.12, 0]) for (const gap of [1.6, 2.6]) for (const dv of [5.0, 6.4, 7.8]) { const v = sp.engV + dv; cands.push([...R(LEu(v) + gap + 5.0, v), hd + da, v, 1]); }   // m58: nose angled away from the fuselage, clear of the catering truck
      for (const dv of [4.2, 5.6]) { const v = sp.engV + dv; cands.push([...R(LEu(v) - chord(v) - 1.6 - 4.7, v), hd, v, 0]); }
      tryPlace(kind, 'fuel', cands, (x, y, a) => fpBox(x, y, a, -5.0, 4.7, 2.5, 3.1), (x, y, a, v, ahead) => { fuelTruck(x, y, a);
        if (ahead) { const c = Math.cos(a), sn = Math.sin(a), rx = x - c * 5.0, ry = y - sn * 5.0, w = R(LEu(v) - 0.6, v); K.beam([rx, ry, gz(rx, ry) + 1.0], [w[0], w[1], wingBot(v) - 0.05], 0.07, intakeM); } }); }   // refuel hose to the wing underside
    if (kind === 'dash8') { const st = at(Ln / 2 - sp.d1, r + 0.2), g = s.g; for (let k = 0; k < 5; k++) { const p = at(Ln / 2 - sp.d1, r + 0.35 + k * 0.32); K.box(p[0], p[1], g + 0.1 + (4 - k) * 0.33, 0.85, 0.32, 0.08, steel, { a: hd, top: true }); } }
  }
  globalThis.__EXE_GSE = GSE_LOG; globalThis.__EXE_OBS = OBS; globalThis.__EXE_SITES = sites.map(s => ({ kind: s.kind, x: s.x, y: s.y, hd: s.hd, zc: s.zc, g: s.g }));
  // (m55: windsocks moved to the runway furniture block)
  // entrance monument on Airport Drive
  { const x = -1772, y = 5600, g = gz(x, y), a = Math.PI / 2 - 0.12;
    const sm = mat({ map: signTex(512, 160, '#1f2c42', [{ t: 'EXE', size: 84, color: '#f1ede2', y: 58 }, { t: 'INTERNATIONAL AIRPORT', size: 34, color: '#d6cbb0', y: 122 }], { grime: 40 }) });
    K.box(x, y, g, 7.0, 1.2, 0.6, concD, { a, c: true, top: true }); K.box(x, y, g + 0.6, 6.4, 0.8, 2.2, conc, { a, c: true, top: true });
    const c = Math.cos(a), s = Math.sin(a); for (const sg of [1, -1]) K.plane(x - s * 0.42 * sg, y + c * 0.42 * sg, g + 1.7, 6.0, 1.9, sm, a + (sg > 0 ? Math.PI : 0)); }

  Bt.build(grp); K.build(grp);
  return { grp, runways: RW, cars: CARS };
}
