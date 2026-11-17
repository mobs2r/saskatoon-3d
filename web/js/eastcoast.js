// M5a — the east coast of the island. East of Broadway the 2007 city now ends at the sea: the land is the same LiDAR bluff
// (~34 m over the water), cut by a coastline that runs from the south coast up to the river. Like the south coast it is
// varied and seamless: cliffs, two beaches under grassy bluffs, a seawall promenade, the East Harbour (8th Street runs down
// a cove to a working fishing harbour: quay, piers, moored boats, fish plant, harbour office) and the Nutana fishing docks.
// Everything east of the line (and anything the cut lowered) is removed from the scene before it is built; the old C.D.C.P.
// east fence is gone — the sea is the edge. The terrain cut is idempotent (h = min(h, profile)) so it can be applied to the
// LiDAR raster and again on top of the synthetic south land without seams.
import * as THREE from 'three';
import { V } from './world.js';
import { Kit, mat, signTex, drapeSlab, sstep, rng } from './kit3.js';
import { YR } from './south.js';

const wig = (y, a, b, c) => a * Math.sin(y / 41 + b) + c * Math.sin(y / 13.7 + b * 2) + 3 * Math.sin(y / 5.3 + b);
// y-ranges from south to north
export const ESEG = [
  [-1e9, -1700, 'cliff', (y) => 472 + wig(y, 12, 0.3, 6)],
  [-1700, -1450, 'docks', () => 462],
  [-1450, -1050, 'cliff', (y) => 492 + wig(y, 14, 1.7, 7)],
  [-1050, -700, 'beach', (y) => 540 + 16 * Math.sin(y / 90)],
  [-700, -300, 'seawall', () => 500],
  [-300, 230, 'harbour', () => 505],
  [230, 620, 'beach', (y) => 535 + 14 * Math.sin(y / 70 + 1)],
  [620, 1e9, 'cliff', (y) => 488 + wig(y, 10, 2.9, 5)],
];
const QP = { harbour: [45, 0.35], seawall: [14, 0.5], docks: [30, 0.35] };   // flat apron width (m), bank grade above it
const BL = 22;
export function eastAt(y) {
  let i = ESEG.findIndex(s => y >= s[0] && y < s[1]); if (i < 0) i = 0;
  const s = ESEG[i], w = {}, cxs = {};
  const add = (seg, f) => { w[seg[2]] = (w[seg[2]] || 0) + f; cxs[seg[2]] = seg[3](y); };
  if (i > 0 && y < s[0] + BL) { const p = ESEG[i - 1], t = sstep(s[0] - BL, s[0] + BL, y); add(p, 1 - t); add(s, t); return { cx: p[3](y) * (1 - t) + s[3](y) * t, w }; }
  if (i < ESEG.length - 1 && y > s[1] - BL) { const n = ESEG[i + 1], t = sstep(s[1] - BL, s[1] + BL, y); add(s, 1 - t); add(n, t); return { cx: s[3](y) * (1 - t) + n[3](y) * t, w }; }
  add(s, 1); return { cx: s[3](y), w };
}
export const eastX = (y) => eastAt(y).cx;
export const eastType = (y) => { const { w } = eastAt(y); let b = null, bw = -1; for (const k in w) if (w[k] > bw) { bw = w[k]; b = k; } return b; };
const nz = (x, y) => Math.sin(x * 1.7) * Math.cos(y * 1.3) * 0.6 + Math.sin(x * 0.53 + y * 0.31) * 0.9;
// the terrain profile ceiling at a point (heights above it are cut down to it)
export function eastProfile(x, y) {
  const { cx, w } = eastAt(y), d = cx - x; if (d > 260) return Infinity;
  let P = 0, ws = 0;
  for (const k in w) { let p;
    if (k === 'cliff') p = d >= 0 ? -4 + d * 3.2 + nz(x, y) * 1.5 : Math.max(-10, -4 + d * 0.3);
    else if (k === 'beach') p = d >= 40 ? 3 + (d - 40) * 0.42 : d >= -30 ? -2.4 + 5.4 * sstep(-30, 40, d) : Math.max(-8, -2.4 + (d + 30) * 0.12);
    else { const [Q, g] = QP[k]; p = d >= 0 ? (d < Q ? 3.0 : 3.0 + (d - Q) * g) : -6.5; }
    P += p * w[k]; ws += w[k]; }
  return P / ws;
}
export const eastCut = (x, y, h) => Math.min(h, eastProfile(x, y));

export function prepEast(S, ground) {
  // 1) the LiDAR raster (terrain mesh + physics both read it); keep a copy of the uncut raster for the removal test
  const G = ground, H = G.H; let n = 0; const Hc = H.slice();
  const raw = (x, y) => { let fx = (x - G.x0) / G.step, fy = (y - G.y0) / G.step; fx = Math.min(Math.max(fx, 0), G.w - 1.001); fy = Math.min(Math.max(fy, 0), G.h - 1.001); const i = Math.floor(fx), j = Math.floor(fy), a = fx - i, b = fy - j, W = G.w; const h00 = Hc[j * W + i], h10 = Hc[j * W + i + 1], h01 = Hc[(j + 1) * W + i], h11 = Hc[(j + 1) * W + i + 1]; return a >= b ? h00 + (h10 - h00) * a + (h11 - h10) * b : h00 + (h11 - h01) * a + (h01 - h00) * b; };
  for (let j = 0; j < G.h; j++) { const y = G.y0 + j * G.step, cxMin = eastX(y) - 262; for (let i = Math.max(0, Math.floor((cxMin - G.x0) / G.step)); i < G.w; i++) { const x = G.x0 + i * G.step, k = j * G.w + i, h = eastCut(x, y, H[k]); if (h !== H[k]) { H[k] = h; n++; } } }
  // 2) the synthetic south land (and the rail grade) on top: same cut, idempotent
  const prev = ground.at.bind(ground); ground.at = (x, y) => { const h = prev(x, y); return y < YR ? eastCut(x, y, h) : h; };
  // 3) the sea + bounds: open water east of the line; the play area runs out over the water (no fence — the sea is the edge)
  const seaPrev = S.seaAt; S.seaAt = (x, y) => (seaPrev?.(x, y)) || (x > eastX(y) - 3 && ground.at(x, y) < 0.05);
  S.meta.eastX = Array.from({ length: 64 }, (_, i) => eastX(-2400 + i / 63 * 3700));   // river shader: open water east of this
  const B = S.play.bounds; S.play.bounds = [B[0], B[1], 720, B[3]]; S.play.fineMaxX = 610;
  (S.play.extra ||= []).push([150, 560, 600, 1130]);   // Nutana north of 12th St up to the river bank, now open
  // 4) remove what the sea took (and what the cut lowered): buildings, roads, trees, props, benches, grinds...
  const origAt = (x, y) => y < YR ? prev(x, y) : raw(x, y);
  const lowered = (x, y, tol) => { const p = eastProfile(x, y); return p !== Infinity && origAt(x, y) - p > tol; };
  const cut = (x, y, tol = 0.4) => x > eastX(y) - 5 || lowered(x, y, tol);
  let nb = 0; S.buildings = S.buildings.filter(b => { const f = b.f || []; const bad = f.some(([x, y]) => cut(x, y, 0.6)); if (bad) nb++; return !bad; });
  const pt = (arr, xi = 0, yi = 1, tol = 0.3) => (arr || []).filter(p => !cut(p[xi], p[yi], tol));
  S.trees = pt(S.trees); S.props = pt(S.props, 1, 2);
  for (const k of ['benches', 'plinths', 'barriers', 'tapes']) if (Array.isArray(S[k])) S[k] = S[k].filter(o => { const p = Array.isArray(o) ? (typeof o[0] === 'number' ? o : o[0]) : (o.p || o.pts?.[0] || [o.x, o.y]); return !(p && typeof p[0] === 'number' && cut(p[0], p[1], 0.3)); });
  if (Array.isArray(S.grind)) S.grind = S.grind.filter(g => { const P = g.pts || g.p || g; return !(Array.isArray(P) && P.some(q => Array.isArray(q) && typeof q[0] === 'number' && cut(q[0], q[1], 0.3))); });
  { const out = []; for (const r of S.roads) { if (!r.pts.some(([x, y]) => x > eastX(y) - 270)) { out.push(r); continue; }
      let run = [], hr = []; const flush = () => { if (run.length >= 2) out.push({ ...r, pts: run, h: r.h ? hr : r.h, endE: true }); run = []; hr = []; };
      r.pts.forEach((q, i) => { if (cut(q[0], q[1], 0.3) || r.br) flush(); else { run.push(q); if (r.h) hr.push(r.h[i]); } }); flush(); }
    S.roads = out; }
  // 5) new streets: 8th Street runs on down the cove to the East Harbour; Harbour Road along the apron; docks lane
  const R = (n, k, w, pts) => S.roads.push({ n, k, w, pts });
  R('8th Street East', 'secondary', 12, [[372, -46], [400, -44], [430, -42], [458, -42], [468, -42]]);
  R('East Harbour Road', 'tertiary', 10, [[468, -280], [468, -200], [468, -120], [468, -42], [468, 40], [468, 120], [468, 208]]);
  R('Ruth Street East', 'tertiary', 10.5, [[338, -1651], [370, -1652], [400, -1652], [425, -1653], [446, -1653]]);   // down the bank to the fishing docks
  console.log('east coast: raster cells cut', n, 'buildings removed', nb, 'roads', S.roads.length);
}

export function buildEast({ scene, S, ground, T, col, DAY }) {
  const K = new Kit({ col, ground, name: 'east' });
  const grass = mat({ map: T.grass_dormant, vertexColors: true }), conc = mat({ map: T.concrete, tint: 0xc8c4bc }), conc2 = mat({ map: T.concrete, tint: 0x9a968e }), asph = mat({ map: T.asphalt, tint: 0xb0b0b0 });
  const rock = mat({ map: T.concrete, tint: 0x8a8781 }), planks = mat({ map: T.planks, tint: 0xa89070 }), plankW = mat({ map: T.planks, tint: 0x7a6a58 }), wood = mat({ map: T.board, tint: 0x6a5038 });
  const steel = mat({ map: T.steel, tint: 0x8a9094 }), rust = mat({ map: T.steel, tint: 0x8a5a3a }), white = mat(0xe8e6e0), black = mat(0x1a1a1a), yellow = mat(0xd8a820), red = mat(0xb02a22), navy = mat(0x22304a), tire = mat(0x141414);
  const Y0 = -2140, Y1 = 1140, r = rng(2007);
  // ---------- coast skin: re-draws the cut band over the LiDAR + south terrain; per-triangle material (grass / rock / sand / wet / apron) ----------
  { const s = 2, X0 = 300, X1 = 620, W = (X1 - X0) / s + 1, Hh = (Y1 - Y0) / s + 1, pos = new Float32Array(W * Hh * 3), colA = new Float32Array(W * Hh * 3), uv = new Float32Array(W * Hh * 2), keep = new Uint8Array(W * Hh), cls = new Uint8Array(W * Hh);
    for (let j = 0; j < Hh; j++) { const y = Y0 + j * s, cx = eastX(y), ty = eastType(y); for (let i = 0; i < W; i++) { const x = X0 + i * s, k = j * W + i, d = cx - x, h = ground.at(x, y), v = V(x, y, h);
      pos.set([v.x, v.y, v.z], k * 3); uv.set([x / 8, y / 8], k * 2);
      const sl = Math.abs(ground.at(x + 1.5, y) - ground.at(x - 1.5, y)) + Math.abs(ground.at(x, y + 1.5) - ground.at(x, y - 1.5));
      let c = 0; if (h < 0.4) c = 3; else if (sl > 2.6) c = 1; else if (ty === 'beach' && d < 44) c = 2; else if (QP[ty] && d >= 0 && d < QP[ty][0] + 1) c = 4;
      cls[k] = c; colA.set([1, 1, 1], k * 3);
      const p = eastProfile(x, y); keep[k] = p !== Infinity && (p < h + 0.05 || d < 50) ? 1 : 0; } }
    const idxs = [[], [], [], [], []], PRI = [0, 4, 2, 3, 1];   // precedence when a triangle mixes classes: rock > wet > sand > apron > grass
    for (let j = 0; j < Hh - 1; j++) for (let i = 0; i < W - 1; i++) { const a = j * W + i, b = a + 1, c = a + W, d = c + 1; if (!(keep[a] | keep[b] | keep[c] | keep[d])) continue;
      for (const tri of [[a, b, d], [a, d, c]]) { let best = 0; for (const q of tri) if (PRI[cls[q]] > PRI[best]) best = cls[q]; { const L = idxs[best]; L.push(tri[0], tri[1], tri[2]); } } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.BufferAttribute(colA, 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    const all = []; idxs.forEach((L, m) => { g.addGroup(all.length, L.length, m); for (const v of L) all.push(v); }); g.setIndex(all); g.computeVertexNormals();
    const mats = [mat({ map: T.grass_dormant, vertexColors: true }), mat({ map: T.concrete, tint: 0x8a8580, vertexColors: true }), mat({ map: T.dirt, tint: 0xd8c8a0, vertexColors: true }), mat({ map: T.concrete, tint: 0x4e4b47, vertexColors: true }), mat({ map: T.concrete, tint: 0xa8a49c, vertexColors: true })];
    for (const m of mats) { m.polygonOffset = true; m.polygonOffsetFactor = -2; m.polygonOffsetUnits = -6; }
    const m = new THREE.Mesh(g, mats); m.frustumCulled = false; m.name = 'east-coast-skin'; scene.add(m); }
  // ---------- quays: walls, copes (grindable), aprons, bollards + tyre fenders ----------
  const QUAYS = []; { let run = null; for (let y = Y0; y <= Y1; y += 2) { const t = eastType(y), q = QP[t] && eastAt(y).w[t] > 0.98; if (q) { if (!run || run.t !== t) QUAYS.push(run = { t, pts: [] }); run.pts.push([eastX(y), y]); } else run = null; } }
  for (const q of QUAYS) { const a = q.pts[0], b = q.pts[q.pts.length - 1]; if (b[1] - a[1] < 6) continue; const x = a[0], ap = QP[q.t][0];
    scene.add(drapeSlab(ground, [[x - ap, a[1]], [x, a[1]], [x, b[1]], [x - ap, b[1]]], 4, q.t === 'seawall' ? conc : conc2, 0.05, 6));
    K.box(x + 0.6, (a[1] + b[1]) / 2, -6.5, b[1] - a[1], 1.2, 9.5, conc2, { a: Math.PI / 2, rep: 3 });
    K.box(x - 0.25, (a[1] + b[1]) / 2, 3.0, b[1] - a[1], 0.5, 0.18, conc, { a: Math.PI / 2, rep: 2 }); K.grind('rail_abs', [[x - 0.25, a[1], 3.18], [x - 0.25, b[1], 3.18]]);
    if (q.t !== 'seawall') for (let y = a[1] + 6; y < b[1] - 3; y += 14) { K.cyl(x - 0.9, y, 3.0, 0.22, 0.65, black, { r2: 0.3, c: true }); K.cyl(x + 0.05, y + 7, 0.9, 0.55, 0.32, tire, { rz: Math.PI / 2 }); }
    // the bank above the apron: a stepped concrete retaining wall on the seawall, grass elsewhere
    if (q.t === 'seawall') { for (let y = a[1]; y < b[1]; y += 2.4) K.box(x - 0.4, y, 3.0, 0.08, 0.08, 1.05, steel); K.box(x - 0.4, (a[1] + b[1]) / 2, 4.02, 0.07, b[1] - a[1], 0.09, steel); K.box(x - 0.4, (a[1] + b[1]) / 2, 3.55, 0.05, b[1] - a[1], 0.05, steel);
      K.grind('rail_abs', [[x - 0.4, a[1], 4.08], [x - 0.4, b[1], 4.08]]); col.addSeg([x - 0.4, a[1]], [x - 0.4, b[1]], { zTop: 4.1, kind: 'rail' });
      for (let y = a[1] + 16; y < b[1] - 8; y += 34) { K.box(x - 5, y, 3.0, 1.8, 0.5, 0.45, wood, { c: true, top: true, kind: 'bench', a: Math.PI / 2 }); } }
    // quay lamps (lit at night)
    for (let y = a[1] + 10; y < b[1] - 4; y += 40) { const lx = x - (q.t === 'seawall' ? 1.4 : 2.0); K.cyl(lx, y, 3.0, 0.1, 6.4, steel); K.box(lx + 0.6, y, 9.3, 1.4, 0.3, 0.18, steel); K.box(lx + 1.1, y, 9.15, 0.5, 0.35, 0.15, mat({ tint: 0xffe0a0 }));
      DAY?.addLight({ pos: V(lx + 1.1, y, 9), col: new THREE.Color(1.6, 1.0, 0.45), r: 16, pri: 0.3, k: () => ((DAY.n || 0) > 0.35 ? 1 : 0) }); }
  }
  // ---------- boats ----------
  const hullM = [mat(0xe8e4dc), mat(0x2a4a6a), mat(0x8a2a22), mat(0x3a5a3a), mat(0xd8c8a0)], cabin = mat(0xf0eee8), glass = mat(0x22303a);
  const hullGeo = (L, W, Hd) => { const s = new THREE.Shape(); s.moveTo(-L / 2, -W / 2); s.lineTo(L / 2 - L * 0.22, -W / 2); s.quadraticCurveTo(L / 2, -W * 0.2, L / 2, 0); s.quadraticCurveTo(L / 2, W * 0.2, L / 2 - L * 0.22, W / 2); s.lineTo(-L / 2, W / 2); s.lineTo(-L / 2, -W / 2);
    const g = new THREE.ExtrudeGeometry(s, { depth: Hd, bevelEnabled: false }); g.rotateX(-Math.PI / 2); return g; };
  const boat = (x, y, a, kind, name) => { const rr = rng(Math.abs(x * 13 + y) | 0), hm = hullM[Math.floor(rr() * hullM.length)], [L, W, Hd] = { fish: [12, 3.8, 2.0], trawler: [19, 5.6, 2.8], skiff: [5, 1.9, 0.8], cruiser: [10, 3.4, 1.7] }[kind], z0 = kind === 'trawler' ? -1.2 : -0.6;
    const g = hullGeo(L, W, Hd); g.rotateY(a); g.translate(x, z0, -y); K.geo(g, hm); const c = Math.cos(a), s2 = Math.sin(a), P = (u, v) => [x + c * u - s2 * v, y + s2 * u + c * v];
    K.box(...P(0, 0), z0 + Hd - 0.02, L * 0.92, W * 0.92, 0.06, planks, { a, top: true }); col.addBox(x, y, L * 0.98, W, a, { zTop: z0 + Hd, kind: 'boat' });
    if (kind === 'fish' || kind === 'trawler') { K.box(...P(-L * 0.2, 0), z0 + Hd, L * 0.26, W * 0.7, 2.3, cabin, { a, c: true, top: true }); K.box(...P(-L * 0.2 + L * 0.13 + 0.02, 0), z0 + Hd + 1.25, 0.05, W * 0.6, 0.7, glass, { a });
      K.cyl(...P(L * 0.18, 0), z0 + Hd, 0.1, kind === 'trawler' ? 9 : 5.5, steel); K.beam([...P(L * 0.18, 0), z0 + Hd + 4], [...P(-L * 0.45, 0), z0 + Hd + 1.2], 0.05, steel);
      if (kind === 'trawler') { K.box(...P(-L * 0.42, 0), z0 + Hd, 1.2, W * 0.8, 2.6, rust, { a }); K.cyl(...P(L * 0.05, 0), z0 + Hd, 0.9, 1.2, mat(0x3a5a3a), { rx: Math.PI / 2, a }); } }
    if (kind === 'cruiser') { K.box(...P(-L * 0.05, 0), z0 + Hd, L * 0.45, W * 0.8, 1.5, cabin, { a, c: true, top: true }); }
    if (name) { const t = signTex(512, 64, null, [{ t: name, size: 40, color: '#f0ece0' }], { grime: 0 }); K.plane(...P(L * 0.28, -W / 2 - 0.03), z0 + Hd * 0.7, L * 0.3, L * 0.04, mat({ map: t, alphaTest: 0.3 }), a); } };
  // ---------- East Harbour (y -300..230): two piers off the quay, fishing fleet, fish plant, harbour office, ice house, crane ----------
  { const xq = eastX(0), deck = 1.4, names = ['NORTHERN LIGHT', 'MARY-ANNE II', 'CREE STAR', 'SASKATOON BELLE', 'TWO BROTHERS', 'ICE MAIDEN', 'PRAIRIE GULL'];
    let ni = 0;
    for (const py of [-150, 60]) { const L = 70;
      K.box(xq + L / 2, py, deck - 0.3, L, 4, 0.3, planks, { top: true, rep: 1.5 }); for (let u = 3; u < L; u += 6) for (const s2 of [-1.8, 1.8]) K.cyl(xq + u, py + s2, -4, 0.18, deck + 4.1, wood);
      K.grind('rail_abs', [[xq + 1, py - 1.9, deck], [xq + L, py - 1.9, deck]]);
      for (let u = 12; u < L - 4; u += 16) for (const s2 of [-1, 1]) if (r() < 0.8) boat(xq + u, py + s2 * 6.2, s2 > 0 ? 0 : Math.PI, r() < 0.3 ? 'trawler' : r() < 0.8 ? 'fish' : 'skiff', names[ni++ % names.length]);
      for (let u = 6; u < L; u += 10) { K.cyl(xq + u, py + 2.1, deck, 0.12, 0.5, black); K.cyl(xq + u, py - 2.1, deck, 0.12, 0.5, black); } }
    // fish plant (big shed with roll-up doors facing the quay) + harbour office + ice house on the apron/bank toe
    const shed = mat({ map: T.steel, tint: 0xa8aca6 }), shedR = mat({ map: T.steel, tint: 0x3a5a6a }), board2 = mat({ map: T.board, tint: 0xe0dccc });
    K.box(xq - 17, -230, 3, 20, 52, 8.5, shed, { c: true, rep: 4 }); K.box(xq - 17, -230, 11.5, 22, 54, 0.6, shedR, { top: true });
    for (let k = -2; k <= 2; k++) K.box(xq - 6.95, -230 + k * 9.5, 3, 0.1, 5, 4.8, mat(0x3a3e42));
    { const st = signTex(1024, 128, '#e8e4d8', [{ t: 'EAST HARBOUR FISH CO-OP', size: 60, color: '#1c3a5a' }], { border: '#1c3a5a' }); K.plane(xq - 6.9, -230, 9.6, 30, 3.4, mat({ map: st }), Math.PI / 2); }
    K.box(xq - 15, 150, 3, 12, 16, 4.4, board2, { c: true, top: true }); K.box(xq - 15, 150, 7.4, 13, 17, 0.4, red, { top: true });
    { const st = signTex(512, 128, '#1c2a44', [{ t: 'HARBOUR MASTER', size: 50, color: '#f0ece0' }]); K.plane(xq - 8.95, 150, 5.6, 8, 2, mat({ map: st }), Math.PI / 2); }
    K.box(xq - 16, 100, 3, 10, 10, 6, mat({ map: T.board, tint: 0x5a6a78 }), { c: true, top: true });
    { const st = signTex(512, 128, '#f0ece0', [{ t: 'ICE', size: 80, color: '#1c3a8a' }]); K.plane(xq - 10.95, 100, 6.5, 4, 1.4, mat({ map: st }), Math.PI / 2); }
    // a jib crane on the quay, fish totes, drums, nets
    { const cx2 = xq - 4, cy2 = -60; K.cyl(cx2, cy2, 3, 0.5, 12, yellow, { c: true }); K.beam([cx2, cy2, 14.6], [cx2 + 10, cy2, 14.2], 0.35, yellow); K.beam([cx2, cy2, 10], [cx2 + 8, cy2, 14.2], 0.12, yellow); K.beam([cx2 + 9.5, cy2, 14.2], [cx2 + 9.5, cy2, 6], 0.03, black); }
    const tote = [mat(0x2a6aa8), mat(0xc8a020), mat(0xa83a2a)]; for (let i = 0; i < 30; i++) { const x = xq - 6 - r() * 30, y = -280 + r() * 500; if (Math.abs(y + 150) < 4 || Math.abs(y - 60) < 4 || Math.abs(x - 468) < 7 || (y > -258 && y < -202) || (y > 90 && y < 160)) continue; K.box(x, y, 3, 1.2, 1.0, 0.75, tote[i % 3], { c: true, top: true, a: r() * 3 }); }
    for (let i = 0; i < 14; i++) { const x = xq - 8 - r() * 24, y = -100 + r() * 300; if (Math.abs(x - 468) < 7 || (y > 90 && y < 160)) continue; K.cyl(x, y, 3, 0.3, 0.9, rust, { c: true, top: true }); }
    // sign at the top of the 8th Street ramp
    { const st = signTex(1024, 256, '#1c3a5a', [{ t: 'EAST HARBOUR', size: 92, y: 110 }, { t: 'FISH · ICE · FUEL — DEAD SLOW', size: 40, y: 196, color: '#d8e0e8' }], { border: '#e8e8e8' });
      const x = 395, y = -30, z = ground.at(x, y); K.box(x - 5, y, z, 0.35, 0.35, 5.5, steel); K.box(x + 5, y, z, 0.35, 0.35, 5.5, steel); K.plane(x, y, z + 4.1, 10, 2.5, mat({ map: st, side: THREE.DoubleSide }), 0); }
  }
  // ---------- Nutana fishing docks (y -1700..-1450): floating docks, boat sheds, boat launch ----------
  { const xq = eastX(-1580), deck = 1.1;
    for (const py of [-1660, -1600, -1530]) { K.box(xq + 25, py, deck - 0.25, 50, 2.6, 0.25, plankW, { top: true, rep: 1.5 }); for (let u = 2; u < 50; u += 6) for (const s2 of [-1.4, 1.4]) K.cyl(xq + u, py + s2, -3, 0.15, deck + 3.4, wood);
      for (let u = 8; u < 48; u += 10) for (const s2 of [-1, 1]) if (r() < 0.6) boat(xq + u, py + s2 * 4.2, s2 > 0 ? 0 : Math.PI, r() < 0.5 ? 'skiff' : 'fish'); }
    const bh = mat({ map: T.board, tint: 0x6a5a48 }), bhR = mat({ map: T.steel, tint: 0x5a6a4a });
    for (let i = 0; i < 4; i++) { const y = -1690 + i * 26; if (Math.abs(y + 1653) < 9) continue; K.box(xq - 16, y, 3, 18, 14, 5.5, bh, { c: true, rep: 3 }); K.box(xq - 16, y, 8.5, 19, 15, 0.45, bhR, { top: true }); K.box(xq - 6.95, y, 3, 0.1, 8, 4.2, mat(0x2a2a2a)); }
    { const y = -1478; for (let k = 0; k < 12; k++) { const x = xq + 1 + k * 3, z = ground.at(x, y); K.box(x, y, Math.min(z, 3) - 0.25, 3.05, 6, 0.3, conc2, { a: 0 }); } }
    { const st = signTex(512, 128, '#3a2a1e', [{ t: 'NUTANA FISHING DOCKS', size: 42, color: '#f0e0c0' }]); const x = xq - 8, y = -1642, z = ground.at(x, y); K.box(x, y - 3, z, 0.25, 0.25, 4, wood); K.box(x, y + 3, z, 0.25, 0.25, 4, wood); K.plane(x + 0.15, y, z + 3.1, 6, 1.5, mat({ map: st, side: THREE.DoubleSide }), Math.PI / 2); }
  }
  // ---------- beaches: driftwood, lifeguard chairs, warning signs, a stair down the bluff ----------
  for (const [ya, yb] of [[-1040, -710], [240, 610]]) {
    for (let i = 0; i < 18; i++) { const y = ya + r() * (yb - ya), x = eastX(y) - 4 - r() * 30, z = ground.at(x, y); if (z < 0.2) continue; K.cyl(x, y, z + 0.15, 0.18 + r() * 0.12, 3 + r() * 4, mat({ map: T.bark, tint: 0x9a9080 }), { rz: Math.PI / 2, a: r() * 6 }); }
    const ly = (ya + yb) / 2, lx = eastX(ly) - 26, lz = ground.at(lx, ly); for (const [dx, dy] of [[-0.7, -0.7], [0.7, -0.7], [-0.7, 0.7], [0.7, 0.7]]) K.box(lx + dx, ly + dy, lz, 0.12, 0.12, 2.6, white); K.box(lx, ly, lz + 2.6, 1.8, 1.8, 0.12, white, { top: true }); K.box(lx, ly, lz + 2.72, 1.2, 0.5, 0.6, red);
    { const st = signTex(512, 256, '#f2f0e8', [{ t: 'NO LIFEGUARD ON DUTY', size: 40, color: '#c81e14', y: 80 }, { t: 'SWIM AT YOUR OWN RISK', size: 32, color: '#1a1a1a', y: 150 }, { t: 'WATER TEMP 2°C', size: 28, color: '#1a1a1a', y: 205 }]);
      const sx = lx - 18, sy = ly + 12, sz = ground.at(sx, sy); K.box(sx, sy, sz, 0.12, 0.12, 2.2, steel); K.plane(sx + 0.08, sy, sz + 2.1, 1.6, 0.8, mat({ map: st, side: THREE.DoubleSide }), Math.PI / 2); }
    // timber stair down the bluff face (the bank between ~d 40 and 110): treads that follow the ground, a hand rail
    { const sy = ya + (yb - ya) * 0.3, cx = eastX(sy); let px = cx - 112, pz = ground.at(px, sy); for (let x = cx - 110; x <= cx - 38; x += 1.2) { const z = ground.at(x, sy); K.box(x, sy, z - 0.05, 1.2, 2.2, 0.22, plankW, { top: true }); if (Math.round(x * 10) % 6 === 0) K.cyl(x, sy + 1.2, z, 0.05, 1.0, wood); px = x; pz = z; } }
  }
  // ---------- cliffs: talus + outcrops, a guard rail along the top where the streets end ----------
  { const g = new THREE.DodecahedronGeometry(1, 0), list = [];
    for (let y = Y0; y < Y1; y += 3) { if (eastType(y) !== 'cliff') continue; const cx = eastX(y); for (let k = 0; k < 2; k++) { const x = cx - 2 + r() * 10, z = ground.at(x, y); list.push([x, y + r() * 2, z, 1.4 + r() * 2.4, r() * 6]); }
      if (r() < 0.25) { const x = cx - 4 - r() * 6, z = ground.at(x, y); list.push([x, y, z - 1, 2 + r() * 2.5, r() * 6]); } }
    const im = new THREE.InstancedMesh(g, rock, list.length), m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler();
    list.forEach(([x, y, z, sc, a], i) => { e.set(a, a * 1.7, a * 0.3); q.setFromEuler(e); m4.compose(V(x, y, z), q, new THREE.Vector3(sc * 1.3, sc, sc * 1.1)); im.setMatrixAt(i, m4); });
    im.frustumCulled = false; scene.add(im);
    // guard rail (galvanised W-beam on posts) on the cliff tops, set back from the edge
    for (let y = Y0; y < Y1; y += 4) { if (eastType(y) !== 'cliff' || eastAt(y).w.cliff < 0.99) continue; const x = eastX(y) - 16, z = ground.at(x, y), z2 = ground.at(x, y + 4); if (z < 6) continue;
      K.box(x, y, z, 0.15, 0.15, 0.85, steel); K.beam([x, y, z + 0.7], [x, y + 4, z2 + 0.7], 0.14, steel); col.addSeg([x, y], [x, y + 4], { zTop: z + 0.85, kind: 'rail' }); } }
  // ---------- K-rail barriers where cut streets end at the bluff / cliff top ----------
  const NEWS = [[372, -46], [338, -1651]];
  for (const rd of S.roads) { if (!rd.endE || ['footway', 'path', 'steps', 'cycleway', 'service', 'track'].includes(rd.k)) continue; const P = rd.pts; if (P.length < 2) continue;
    const [a, b] = P[P.length - 1][0] >= P[0][0] ? [P[P.length - 2], P[P.length - 1]] : [P[1], P[0]]; if (b[0] < 340 || eastX(b[1]) - b[0] > 265 || NEWS.some(q => Math.hypot(q[0] - b[0], q[1] - b[1]) < 25)) continue;
    const ang = Math.atan2(b[1] - a[1], b[0] - a[0]), nx = -Math.sin(ang), ny = Math.cos(ang), hw = (rd.w || 9) / 2; for (let v = -hw; v <= hw; v += 2.1) { const x = b[0] + nx * v, y = b[1] + ny * v, z = ground.at(x, y); K.box(x, y, z, 2.0, 0.6, 0.8, conc, { a: ang + Math.PI / 2, c: true, top: true }); } }
  // ---------- shore ice pans ----------
  { const n = 120, pans = new THREE.InstancedMesh(new THREE.CircleGeometry(1, 7).rotateX(-Math.PI / 2), mat({ map: T.ice, tint: 0xf2f4f6 }), n), m4 = new THREE.Matrix4(), q = new THREE.Quaternion();
    for (let i = 0; i < n; i++) { const y = Y0 + 40 + r() * (Y1 - Y0 - 80), t = eastType(y); const x = eastX(y) + (t === 'beach' ? 34 : 4) + r() * 45, sc = 1.5 + r() * 5; if (t === 'harbour' && x < eastX(y) + 75) continue; m4.compose(V(x, y, 0.1), q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), r() * 6), new THREE.Vector3(sc, 1, sc * (0.6 + r() * 0.5))); pans.setMatrixAt(i, m4); }
    pans.frustumCulled = false; scene.add(pans); }
  K.build(scene);
  const paved = (x, y) => { const t = eastType(y), d = eastX(y) - x; return !!(QP[t] && d > 0 && d < QP[t][0]); };
  return { grp: K.grp, paved, eastX, eastType };
}
