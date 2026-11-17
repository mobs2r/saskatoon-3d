// M4b — the island loop railroad (RDR-style): one closed line round the south end of the island — Ruth St cut-off on the north
// (y -1640), the bluff over the port and marina on the south, the east and west cliffs — laid by the Prairie National rail crew
// (parody of CN; their crew came out of the old Chappell Yard night shift) to haul scrap and fuel from the port to the Exhibition.
// An armoured freight runs it non-stop except for the South Yard platform: loco with a plow, armoured gondola, the flatcar gun
// nest you can ride (T at the platform / T to hop off), a bunk boxcar and a caboose. Anything on the rails when she comes gets
// plowed. The rail crew (faction 'railcrew') runs South Yard: foreman, engineer, gunner, track gang.
// prepRail(S, ground) runs right after prepSouth (it grades the right-of-way into the synthetic terrain and clears houses).
import * as THREE from 'three';
import { V } from './world.js';
import { Kit, mat, signTex, sstep } from './kit3.js';
import { makeRigged } from './npc.js';
import { VOICES } from './dialogue.js';
import { FACTIONS, ragdollStart } from './missions.js';
import { YR } from './south.js';

FACTIONS.railcrew ||= { name: 'Rail Crew', turf: 'South Yard & the island loop (Prairie National)', color: '#ff8a2a', blurb: 'What is left of the Chappell Yard night shift. They keep one train running round the island and they remember who shot at it.' };
FACTIONS.buscrew ||= { name: 'Bus Crew', turf: 'the armoured transit loop (never Broadway — Omerta turf)', color: '#3a8ad8', blurb: 'Transit workers who welded a plow to a bus and kept the route going.' };
VOICES.rail ||= { name: 'Rail Crew', pitch: 128, speed: 22, wave: 'sawtooth', vary: 0.1, formant: 640, gain: 0.1 };
VOICES.ida ||= { name: 'Foreman Ida Bilokury', pitch: 205, speed: 26, wave: 'triangle', vary: 0.12, formant: 980, gain: 0.13 };

// M7 phase 1 (island markup: the line rings the island): the loop no longer turns south at x 318 — it runs east past Broadway's
// south end, north up x 520 to the 8th St E corridor (65 m south of 8th, behind the south-side lots), east to the East Harbour
// bluff, south along the east side (200+ m inland of the cliffs), and west along the south bluff back into the South Yard leg.
const CTRL = [[520, -1660], [520, -130], [6640, -130], [6720, -260], [6720, -1880], [700, -1890], [400, -1985], [-1500, -1980], [-1500, -1640], [-760, -1640], [-400, -1652], [0, -1660]];
const CTRL_OLD = [[318, -1667], [318, -1985], [-1500, -1980], [-1500, -1640], [-760, -1640], [-400, -1652], [0, -1660]];   // M4 loop (?rail=old)   // corners (filleted), clockwise seen from above; the north leg keeps ~16 m south of Ruth St
const RAD = 70, STEP = 2, GAUGE = 1.435;
export const YARD = { x0: -430, x1: -170, y0: -1980, y1: -1936 };
const PLAT_X = -290;

let PATH = null;
function makePath(gat) {
  const CT = new URLSearchParams(location.search).get('rail') === 'old' ? CTRL_OLD : CTRL;
  const pts = []; const n = CT.length;
  for (let i = 0; i < n; i++) {
    const P = CT[i], A = CT[(i + n - 1) % n], B = CT[(i + 1) % n];
    const u1 = norm([P[0] - A[0], P[1] - A[1]]), u2 = norm([B[0] - P[0], B[1] - P[1]]);
    const th = Math.acos(Math.max(-1, Math.min(1, u1[0] * u2[0] + u1[1] * u2[1]))), t = RAD * Math.tan(th / 2);
    const t1 = [P[0] - u1[0] * t, P[1] - u1[1] * t], t2 = [P[0] + u2[0] * t, P[1] + u2[1] * t];
    const cr = u1[0] * u2[1] - u1[1] * u2[0], nl = cr > 0 ? [-u1[1], u1[0]] : [u1[1], -u1[0]], C = [t1[0] + nl[0] * RAD, t1[1] + nl[1] * RAD];
    const a0 = Math.atan2(t1[1] - C[1], t1[0] - C[0]); let a1 = Math.atan2(t2[1] - C[1], t2[0] - C[0]); let da = a1 - a0; while (da > Math.PI) da -= 2 * Math.PI; while (da < -Math.PI) da += 2 * Math.PI;
    const k = Math.max(4, Math.ceil(Math.abs(da) * RAD / 4)); for (let j = 0; j <= k; j++) { const a = a0 + da * j / k; pts.push([C[0] + Math.cos(a) * RAD, C[1] + Math.sin(a) * RAD]); }
  }
  pts.push(pts[0]);
  // resample every STEP m
  const X = [], Y = []; let carry = 0;
  for (let i = 0; i < pts.length - 1; i++) { const a = pts[i], b = pts[i + 1], L = Math.hypot(b[0] - a[0], b[1] - a[1]); let s = carry; while (s < L) { X.push(a[0] + (b[0] - a[0]) * s / L); Y.push(a[1] + (b[1] - a[1]) * s / L); s += STEP; } carry = s - L; }
  const N = X.length, L = N * STEP, raw = X.map((x, i) => gat(x, Y[i])), Z = new Array(N);
  const W = 50; for (let i = 0; i < N; i++) { let s = 0, w = 0; for (let j = -W; j <= W; j++) { const k = (i + j + N) % N, ww = 1 - Math.abs(j) / (W + 1); s += raw[k] * ww; w += ww; } Z[i] = Math.max(2.2, s / w); }
  return { X, Y, Z, N, L };
}
function norm(v) { const l = Math.hypot(v[0], v[1]) || 1; return [v[0] / l, v[1] / l]; }
// pose at arc length s: x, y, z (ballast top), heading
function at(s) { const P = PATH; s = ((s % P.L) + P.L) % P.L; const f = s / STEP, i = Math.floor(f) % P.N, j = (i + 1) % P.N, t = f - Math.floor(f);
  return { x: P.X[i] + (P.X[j] - P.X[i]) * t, y: P.Y[i] + (P.Y[j] - P.Y[i]) * t, z: P.Z[i] + (P.Z[j] - P.Z[i]) * t, a: Math.atan2(P.Y[j] - P.Y[i], P.X[j] - P.X[i]) }; }
function nearestS(x, y) { const P = PATH; let bi = 0, bd = 1e18; for (let i = 0; i < P.N; i++) { const d = (P.X[i] - x) ** 2 + (P.Y[i] - y) ** 2; if (d < bd) { bd = d; bi = i; } } return { s: bi * STEP, d: Math.sqrt(bd) }; }

export function prepRail(S, ground) {
  const g0 = ground.at.bind(ground); PATH = makePath(g0); const P = PATH;
  // grade the right-of-way: raster (2 m) of blend weight W and W*Z, bilinear in ground.at
  const X0 = -1600, X1 = 400, Y0 = -2070, Y1 = -1560, G = 2, nx = (X1 - X0) / G + 1, ny = (Y1 - Y0) / G + 1;
  const D = new Float32Array(nx * ny).fill(1e9), ZZ = new Float32Array(nx * ny);
  for (let i = 0; i < P.N; i++) { const x = P.X[i], y = P.Y[i]; const ci = Math.round((x - X0) / G), cj = Math.round((y - Y0) / G);
    for (let a = -9; a <= 9; a++) for (let b = -9; b <= 9; b++) { const ii = ci + a, jj = cj + b; if (ii < 0 || jj < 0 || ii >= nx || jj >= ny) continue; const k = jj * nx + ii, d = Math.hypot(X0 + ii * G - x, Y0 + jj * G - y); if (d < D[k]) { D[k] = d; ZZ[k] = P.Z[i] - 0.05; } } }
  // yard pad: flat at the main-line grade
  const yz = at(nearestS(PLAT_X, -1982).s).z;
  const Wt = new Float32Array(nx * ny), WZ = new Float32Array(nx * ny);
  for (let jj = 0; jj < ny; jj++) for (let ii = 0; ii < nx; ii++) { const k = jj * nx + ii, x = X0 + ii * G, y = Y0 + jj * G; let w = D[k] < 3.6 ? 1 : 1 - sstep(3.6, 17, D[k]), z = ZZ[k];
    const fx = Math.max(YARD.x0 - x, x - YARD.x1, 0), fy = Math.max(YARD.y0 - y, y - YARD.y1, 0), fy2 = Math.hypot(fx, fy), wy = 1 - sstep(0, 18, fy2);
    if (wy > w) { z = w > 0 ? (z * w + (yz - 0.05) * (wy - w)) / wy : yz - 0.05; w = wy; }
    Wt[k] = w; WZ[k] = w * z; }
  const at1 = ground.at; const samp = (A, x, y) => { const fx = (x - X0) / G, fy = (y - Y0) / G, i = Math.floor(fx), j = Math.floor(fy), tx = fx - i, ty = fy - j; const k = j * nx + i; return (A[k] * (1 - tx) + A[k + 1] * tx) * (1 - ty) + (A[k + nx] * (1 - tx) + A[k + nx + 1] * tx) * ty; };
  ground.at = (x, y) => { const h = at1(x, y); if (x <= X0 || x >= X1 - G || y <= Y0 || y >= YR - 2) return h; const w = samp(Wt, x, y); return w < 1e-4 ? h : h * (1 - w) + samp(WZ, x, y); };
  ground.atRail0 = at1;
  // M7: the line now leaves the raster box — a 20 m spatial hash of the path grades the corridor everywhere else (same blend)
  const HC = 20, HH = new Map(), hk = (i, j) => i * 65536 + j; for (let i = 0; i < P.N; i++) { const ci = Math.floor(P.X[i] / HC), cj = Math.floor(P.Y[i] / HC); for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) { const k = hk(ci + a, cj + b); let l = HH.get(k); if (!l) HH.set(k, l = []); if (l[l.length - 1] !== i) l.push(i); } }
  const near = (x, y) => { const l = HH.get(hk(Math.floor(x / HC), Math.floor(y / HC))); if (!l) return null; let bd = 1e9, bi = -1; for (const i of l) { const d = (P.X[i] - x) ** 2 + (P.Y[i] - y) ** 2; if (d < bd) { bd = d; bi = i; } } return bi < 0 ? null : [Math.sqrt(bd), P.Z[bi]]; };
  const inR = (x, y) => !(x <= X0 || x >= X1 - G || y <= Y0 || y >= YR - 2);
  const at2 = ground.at; ground.at = (x, y) => { const h = at2(x, y); if (inR(x, y)) return h; const q = near(x, y); if (!q || q[0] > 17) return h; const w = q[0] < 3.6 ? 1 : 1 - sstep(3.6, 17, q[0]); return h * (1 - w) + (q[1] - 0.05) * w; };
  const railDist = (x, y) => { const q = near(x, y); return q ? q[0] : 1e9; }; window.__RAILDIST = railDist; ground.railDist = railDist;
  // clear the synthetic houses / trees / lamps off the right-of-way and the yard; re-seat what is left in the blend band
  const inBox = (x, y) => x > X0 && x < X1 && y > Y0 && y < Y1;
  const dTrack = (x, y) => { if (!inBox(x, y)) return railDist(x, y); const k = Math.round((y - Y0) / G) * nx + Math.round((x - X0) / G); return D[k] ?? 1e9; };
  const inYard = (x, y, m = 0) => x > YARD.x0 - m && x < YARD.x1 + m && y > YARD.y0 - m && y < YARD.y1 + m;
  const nb0 = S.buildings.length;
  S.buildings = S.buildings.filter(b => { if (!(b.id >= 9.1e9) && inBox(...b.f[0])) return true; const c = b.f.reduce((a, q) => [a[0] + q[0] / b.f.length, a[1] + q[1] / b.f.length], [0, 0]); if (b.f.some(q => dTrack(q[0], q[1]) < 7) || dTrack(c[0], c[1]) < 11 || inYard(c[0], c[1], 8)) return false; if (inBox(c[0], c[1])) b.b = Math.min(...b.f.map(q => ground.at(q[0], q[1]))); return true; });
  S.trees = S.trees.filter(t => !(dTrack(t[0], t[1]) < 5 || inYard(t[0], t[1], 2))); for (const t of S.trees) if (inBox(t[0], t[1]) && t[1] < -1628) t[2] = ground.at(t[0], t[1]);
  S.props = S.props.filter(p => !(typeof p[1] === 'number' && (dTrack(p[1], p[2]) < 4 || inYard(p[1], p[2], 1)))); for (const p of S.props) if (typeof p[1] === 'number' && inBox(p[1], p[2]) && p[2] < -1628) p[3] = ground.at(p[1], p[2]);
  // level crossings: road segments that cross the line
  const PG = new Map(), PC = 40; for (let k = 0; k < P.N; k++) { const key = Math.floor(P.X[k] / PC) + ',' + Math.floor(P.Y[k] / PC); (PG.get(key) || PG.set(key, []).get(key)).push(k); }
  const X = []; const ER = (window.__EASTDATA?.roads || []).filter(r => !['rail', 'footway', 'path', 'steps', 'cycleway'].includes(r.k)); for (const r of S.roads.concat(ER)) { if (r.br || r.tu) continue; for (let i = 0; i < r.pts.length - 1; i++) { const a = r.pts[i], b = r.pts[i + 1]; const cand = new Set();
    const L = Math.hypot(b[0] - a[0], b[1] - a[1]); for (let t = 0; t <= L + PC / 2; t += PC / 2) { const f = Math.min(1, t / (L || 1)), x = a[0] + (b[0] - a[0]) * f, y = a[1] + (b[1] - a[1]) * f; for (let di = -1; di <= 1; di++) for (let dj = -1; dj <= 1; dj++) for (const k of PG.get((Math.floor(x / PC) + di) + ',' + (Math.floor(y / PC) + dj)) || []) cand.add(k); }
    for (const k of cand) { const c = [P.X[k], P.Y[k]], d = [P.X[(k + 1) % P.N], P.Y[(k + 1) % P.N]]; const q = segX(a, b, c, d); if (q && !X.some(o => Math.hypot(o.x - q[0], o.y - q[1]) < 6)) X.push({ x: q[0], y: q[1], s: k * STEP, w: r.w || 8, foot: ['footway', 'path', 'steps', 'cycleway'].includes(r.k), n: r.n || '' }); } } }
  S.railX = X; S.rail = { L: P.L };
  console.log('rail: loop', Math.round(P.L), 'm, crossings', X.length, 'houses cleared', nb0 - S.buildings.length);
}
function segX(a, b, c, d) { const r = [b[0] - a[0], b[1] - a[1]], s = [d[0] - c[0], d[1] - c[1]], den = r[0] * s[1] - r[1] * s[0]; if (Math.abs(den) < 1e-9) return null; const t = ((c[0] - a[0]) * s[1] - (c[1] - a[1]) * s[0]) / den, u = ((c[0] - a[0]) * r[1] - (c[1] - a[1]) * r[0]) / den; return t >= 0 && t <= 1 && u >= 0 && u <= 1 ? [a[0] + r[0] * t, a[1] + r[1] * t] : null; }

// ---------------------------------------------------------------------------------------------------------------------------
export function buildRail({ scene, S, ground, T, col, DAY, player, MS, life }) {
  if (!PATH) return null; const P = PATH, gz = (x, y) => ground.at(x, y);
  const K = new Kit({ col, ground, name: 'rail' });
  const ballastM = mat({ map: T.concrete, tint: 0x6e6a64 }), tieM = mat({ map: T.board, tint: 0x4a3a2c }), railM = mat({ map: T.steel, tint: 0x8a7a6c }), railTop = mat({ map: T.steel, tint: 0xb8b8b4 });
  const steel = mat({ map: T.steel, tint: 0x7a8084 }), rust = mat({ map: T.steel, tint: 0x7a4a30 }), wood = mat({ map: T.board, tint: 0x6a5038 }), conc = mat({ map: T.concrete, tint: 0xb8b4ac });
  const white = mat(0xe8e6e0), black = mat(0x18181a), redM = mat(0xb02a22), yellow = mat(0xd8a820);
  // ---- ballast prism + rails as swept strips ----
  { const pos = [], uv = []; const prof = [[-3.4, -0.5], [-2.0, 0], [2.0, 0], [3.4, -0.5]];
    const vtx = (i, k) => { const a = at(i * STEP), nx = -Math.sin(a.a), ny = Math.cos(a.a), [o, dz] = prof[k]; return [a.x + nx * o, a.y + ny * o, a.z + dz]; };
    for (let i = 0; i < P.N; i++) for (let k = 0; k < 3; k++) { const A = vtx(i, k), B = vtx(i, k + 1), C = vtx(i + 1, k), D = vtx(i + 1, k + 1);
      for (const q of [A, C, D, A, D, B]) { const v = V(q[0], q[1], q[2]); pos.push(v.x, v.y, v.z); uv.push(q[0] / 3, q[1] / 3); } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.computeVertexNormals(); K.geo(g, ballastM); }
  const railStrip = (off, m, mTop, h0 = 0.16, h1 = 0.32, w = 0.075, s0 = 0, s1 = P.L) => { const pos = [], pt = [];
    const n = Math.ceil((s1 - s0) / STEP); const q = (s, o, z) => { const a = at(s), nx = -Math.sin(a.a), ny = Math.cos(a.a); const v = V(a.x + nx * o, a.y + ny * o, a.z + z); return [v.x, v.y, v.z]; };
    for (let i = 0; i < n; i++) { const sa = s0 + i * STEP, sb = Math.min(s1, sa + STEP);
      const L0 = q(sa, off - w / 2, h1), R0 = q(sa, off + w / 2, h1), L1 = q(sb, off - w / 2, h1), R1 = q(sb, off + w / 2, h1), Lb0 = q(sa, off - w / 2, h0), Rb0 = q(sa, off + w / 2, h0), Lb1 = q(sb, off - w / 2, h0), Rb1 = q(sb, off + w / 2, h0);
      pt.push(...L0, ...L1, ...R1, ...L0, ...R1, ...R0); pos.push(...Lb0, ...Lb1, ...L1, ...Lb0, ...L1, ...L0, ...R0, ...R1, ...Rb1, ...R0, ...Rb1, ...Rb0); }
    const mk = (arr, m) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(arr, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(arr.length / 3 * 2), 2)); g.computeVertexNormals(); K.geo(g, m); };
    mk(pos, m); mk(pt, mTop); };
  for (const o of [-GAUGE / 2, GAUGE / 2]) railStrip(o, railM, railTop);
  // grindable rails (chunks)
  for (const o of [-GAUGE / 2, GAUGE / 2]) for (let s0 = 0; s0 < P.L; s0 += 160) { const pts = []; for (let s = s0; s <= Math.min(P.L, s0 + 160); s += 4) { const a = at(s); pts.push([a.x - Math.sin(a.a) * o, a.y + Math.cos(a.a) * o, a.z + 0.32]); } K.grind('rail_abs', pts); }
  // ties: instanced
  { const n = Math.floor(P.L / 0.62), geo = new THREE.BoxGeometry(0.24, 0.16, 2.6); const im = new THREE.InstancedMesh(geo, tieM, n); const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), sc = new THREE.Vector3(1, 1, 1);
    for (let i = 0; i < n; i++) { const a = at(i * 0.62), j = Math.sin(i * 12.9898) * 0.04; e.set(0, a.a + j, 0); q.setFromEuler(e); m4.compose(V(a.x, a.y, a.z + 0.08), q, sc); im.setMatrixAt(i, m4); }
    im.frustumCulled = false; K.grp.add(im); }
  // ---- level crossings: timber pads + crossbucks ----
  const xbTex = signTex(512, 512, null, [{ t: 'RAILWAY', size: 70, color: '#111', y: 210 }, { t: 'CROSSING', size: 70, color: '#111', y: 320 }], { grime: 0.2 });
  const xbM = mat({ map: xbTex, transparent: true, alphaTest: 0.1, side: THREE.DoubleSide });
  for (const c of S.railX || []) { const a = at(c.s), z = a.z; K.box(c.x, c.y, z + 0.1, c.foot ? 3 : c.w + 2, 3.2, 0.24, wood, { a: a.a + Math.PI / 2, top: true });
    if (c.foot) continue; for (const sd of [-1, 1]) { const nx = -Math.sin(a.a), ny = Math.cos(a.a), ux = Math.cos(a.a), uy = Math.sin(a.a), px = c.x + nx * sd * 4.2 + ux * sd * (c.w / 2 + 1.2), py = c.y + ny * sd * 4.2 + uy * sd * (c.w / 2 + 1.2), pz = gz(px, py);
      K.cyl(px, py, pz, 0.07, 3.6, white, { c: true }); for (const r of [Math.PI / 4, -Math.PI / 4]) { const g = new THREE.BoxGeometry(2.0, 0.26, 0.03); g.rotateZ(r); g.rotateY(a.a); g.translate(px, pz + 3.1, -py); K.geo(g, white); const g2 = new THREE.BoxGeometry(2.04, 0.3, 0.02); g2.rotateZ(r); g2.rotateY(a.a); g2.translate(px, pz + 3.1, -py); g2.translate(0, 0, 0); K.geo(g2, redM); }
      K.box(px, py, pz + 2.1, 0.5, 0.25, 0.5, black, { a: a.a }); } }
  // ---- South Yard: platform, canopy, sidings, water tower, crew boxcars, yard office ----
  const sP = nearestS(PLAT_X, -1982).s, pa = at(sP), yz = pa.z, nX = -Math.sin(pa.a), nY = Math.cos(pa.a);
  const side = nY > 0 ? 1 : -1;   // north side of the south leg
  const off = (d) => [pa.x + nX * side * d, pa.y + nY * side * d];
  { const [cx, cy] = off(4.4); K.box(cx, cy, yz - 0.4, 90, 3.4, 1.3, conc, { a: pa.a, c: true, top: true });
    K.box(cx, cy + 1.4 * side, yz + 0.9, 90, 0.4, 0.05, yellow, { a: pa.a });
    for (let u = -40; u <= 40; u += 10) { const px = cx + Math.cos(pa.a) * u, py = cy + Math.sin(pa.a) * u; K.cyl(px, py, yz + 0.9, 0.12, 3.6, steel, { c: true }); }
    K.box(cx, cy, yz + 4.5, 92, 4.4, 0.2, rust, { a: pa.a });
    const sg = signTex(1024, 256, '#1a1a1a', [{ t: 'SOUTH YARD', size: 110, color: '#ff8a2a', y: 120 }, { t: 'PRAIRIE NATIONAL RAILWAY · RAIL CREW', size: 40, color: '#e8e4d8', y: 205 }], { border: '#ff8a2a', bw: 8, grime: 0.3 });
    for (const s2 of [1, -1]) { const fx = nX * side * s2, fy = nY * side * s2; K.plane(cx + fx * 2.25, cy + fy * 2.25, yz + 3.6, 9, 2.25, mat({ map: sg }), Math.atan2(fx, -fy)); }
  }
  // sidings (stub tracks, buffer stops)
  const sidings = [10.5, 15.5]; for (const d of sidings) { const [cx, cy] = off(d), ux = Math.cos(pa.a), uy = Math.sin(pa.a);
    const n = 180, pts = []; for (const o of [-GAUGE / 2, GAUGE / 2]) { const ox = nX * o, oy = nY * o; K.beam([cx - ux * n / 2 + ox, cy - uy * n / 2 + oy, yz + 0.24], [cx + ux * n / 2 + ox, cy + uy * n / 2 + oy, yz + 0.24], 0.1, railM); pts.push([[cx - ux * n / 2 + ox, cy - uy * n / 2 + oy, yz + 0.3], [cx + ux * n / 2 + ox, cy + uy * n / 2 + oy, yz + 0.3]]); }
    for (const p of pts) K.grind('rail_abs', p);
    K.box(cx, cy, yz - 0.3, n, 4.2, 0.32, ballastM, { a: pa.a });
    for (let u = -n / 2; u < n / 2; u += 0.7) K.box(cx + ux * u, cy + uy * u, yz, 0.24, 2.6, 0.16, tieM, { a: pa.a });
    for (const e2 of [-1, 1]) { const bx = cx + ux * e2 * (n / 2 + 0.6), by = cy + uy * e2 * (n / 2 + 0.6); K.box(bx, by, yz, 0.8, 2.8, 1.2, redM, { a: pa.a, c: true }); } }
  // crew bunk boxcars on siding 2 (stovepipes, doors open), a hand-car on siding 1
  const ux = Math.cos(pa.a), uy = Math.sin(pa.a);
  const boxcar = (x, y, a, col, label, open) => { const z = yz + 0.3; K.box(x, y, z + 0.6, 14.5, 3.0, 3.4, mat({ map: T.steel, tint: col }), { a, c: true });
    K.box(x, y, z + 4.0, 14.8, 3.1, 0.15, rust, { a }); for (const u of [-5, 5]) for (const s2 of [-0.8, 0.8]) K.cyl(x + Math.cos(a) * u - Math.sin(a) * s2, y + Math.sin(a) * u + Math.cos(a) * s2, z, 0.42, 0.25, black, { rx: Math.PI / 2, a });
    const t = signTex(512, 128, null, [{ t: label, size: 60, color: '#e8e4d8', y: 80 }], { grime: 0.5 }); for (const s2 of [1, -1]) { const fx = -Math.sin(a) * s2, fy = Math.cos(a) * s2; K.plane(x + fx * 1.52, y + fy * 1.52, z + 3.0, 6, 1.5, mat({ map: t, transparent: true, alphaTest: 0.1 }), Math.atan2(fx, -fy)); }
    if (open) K.cyl(x + Math.cos(a) * 4, y + Math.sin(a) * 4, z + 4.1, 0.1, 1.4, black); };
  { const [cx, cy] = off(15.5); boxcar(cx - ux * 40, cy - uy * 40, pa.a, 0x6a3a28, 'PRAIRIE NATIONAL', true); boxcar(cx - ux * 24, cy - uy * 24, pa.a, 0x5a4a3a, 'BUNK CAR 2', true); boxcar(cx + ux * 30, cy + uy * 30, pa.a, 0x3a3a3a, 'TOOLS', false); }
  { const [cx, cy] = off(10.5); K.box(cx + ux * 50, cy + uy * 50, yz + 0.55, 3.2, 2.0, 0.25, wood, { a: pa.a, top: true }); K.box(cx + ux * 50, cy + uy * 50, yz + 0.8, 0.12, 1.2, 0.9, steel, { a: pa.a }); }
  // water tower + yard office + sandbags + signal masts
  { const [cx, cy] = off(26); const wx = cx + ux * 70, wy = cy + uy * 70, wzb = gz(wx, wy); for (const [a2, b2] of [[-2, -2], [2, -2], [2, 2], [-2, 2]]) K.box(wx + a2, wy + b2, wzb, 0.35, 0.35, 9, wood, { c: true }); K.cyl(wx, wy, wzb + 9, 3.4, 4.6, wood, { seg: 14, c: false }); K.cyl(wx, wy, wzb + 13.6, 3.6, 1.2, rust, { r2: 0.5, seg: 14 });
    const ox = cx - ux * 6, oy = cy - uy * 6, oz = gz(ox, oy); K.box(ox, oy, oz, 12, 7, 3.4, mat({ map: T.board, tint: 0x8a6a40 }), { a: pa.a, c: true }); K.box(ox, oy, oz + 3.4, 12.8, 7.8, 0.3, rust, { a: pa.a });
    const og = signTex(512, 128, '#2a2a2a', [{ t: 'YARD OFFICE', size: 62, color: '#ffd080', y: 82 }], { border: '#ff8a2a', bw: 5 }); { const fx = -nX * side, fy = -nY * side; K.plane(ox + fx * 3.52, oy + fy * 3.52, oz + 2.6, 4, 1, mat({ map: og }), Math.atan2(fx, -fy)); }
    for (let u = -14; u <= 14; u += 1.6) { const sx = cx + ux * u + nX * side * 5, sy = cy + uy * u + nY * side * 5; K.box(sx, sy, gz(sx, sy), 1.5, 0.7, 0.45, mat({ map: T.fabric, tint: 0x9a8a60 }), { a: pa.a, c: true }); K.box(sx + ux * 0.8, sy + uy * 0.8, gz(sx, sy) + 0.45, 1.5, 0.7, 0.45, mat({ map: T.fabric, tint: 0x8a7a50 }), { a: pa.a, c: true }); }
    for (const u of [-120, 120]) { const sx = pa.x + ux * u + nX * side * -3.2, sy = pa.y + uy * u + nY * side * -3.2, sz = gz(sx, sy); K.cyl(sx, sy, sz, 0.12, 6.5, steel, { c: true }); K.box(sx, sy, sz + 5.2, 0.5, 0.5, 1.5, black, { a: pa.a }); } }
  K.build(scene);
  // signal lamps (lit at night) on the masts, yard flood
  DAY?.addLight({ pos: V(pa.x + nX * side * 6, pa.y + nY * side * 6, yz + 6), col: new THREE.Color(2.4, 1.6, 0.8), r: 22, pri: 0.3, k: () => (DAY?.n || 0) > 0.25 ? 1 : 0 });

  // ---- the train ----
  const cars = [], TR = new THREE.Group(); TR.name = 'train'; scene.add(TR);
  const M = (c, map) => map ? mat({ map, tint: c }) : mat(c);
  const BX = (g, lx, h, ly, x, y, z, m) => { const b = new THREE.Mesh(new THREE.BoxGeometry(lx, h, ly), m); b.position.set(x, z + h / 2, y); g.add(b); return b; };
  const liv = M(0xc8401e, T.steel), livD = M(0x1c1c1e, T.steel), plate = M(0x6a5040, T.steel), plateG = M(0x5a5e60, T.steel), cage = M(0x2a2a2a), wheel = M(0x161616), glass = new THREE.MeshBasicMaterial({ color: 0x1a2228 });
  const bogies = (g, L) => { for (const u of [-L / 2 + 2.4, L / 2 - 2.4]) { BX(g, 3.2, 0.7, 2.4, u, 0, 0.15, wheel); for (const du of [-0.9, 0.9]) for (const s2 of [-0.75, 0.75]) { const w = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.46, 0.14, 12).rotateX(Math.PI / 2), wheel); w.position.set(u + du, 0.46, s2); g.add(w); } } BX(g, L, 0.35, 2.8, 0, 0, 0.95, livD); };
  const textPlane = (g, txt, w, h, x, y, z, ry, col = '#f0ece0', bg = null, size = 64) => { const t = signTex(512, 128, bg, [{ t: txt, size, color: col, y: 82 }], { grime: 0.35 }); const p = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat({ map: t, transparent: true, alphaTest: 0.08 })); p.position.set(x, z, y); p.rotation.y = ry; g.add(p); };
  const car = (L, build) => { const g = new THREE.Group(); bogies(g, L); build(g, L); g.traverse(o => { o.frustumCulled = false; }); TR.add(g); cars.push({ g, L }); return g; };
  // loco: hood unit, cab forward, plow wedge, caged windows, scrap plates
  car(20, (g, L) => { BX(g, 13, 3.0, 2.6, -2.5, 0, 1.3, liv); BX(g, 13.1, 0.5, 2.62, -2.5, 0, 1.3, livD); BX(g, 4.2, 3.4, 3.0, 6.0, 0, 1.3, liv); BX(g, 4.4, 0.25, 3.2, 6.0, 0, 4.7, livD);
    for (const s2 of [-1, 1]) { BX(g, 1.6, 0.9, 0.04, 6.4, s2 * 1.52, 3.3, glass); for (let k = 0; k < 6; k++) BX(g, 0.05, 0.95, 0.06, 5.7 + k * 0.28, s2 * 1.55, 3.28, cage); }
    BX(g, 0.04, 0.9, 2.2, 8.12, 0, 3.4, glass); for (let k = 0; k < 7; k++) BX(g, 0.06, 1.0, 0.05, 8.16, -0.9 + k * 0.3, 3.35, cage);
    for (const s2 of [-1, 1]) { const plow = new THREE.Mesh(new THREE.BoxGeometry(1.75, 1.0, 0.1), plateG); plow.position.set(L / 2 + 0.62, 0.95, s2 * 0.68); plow.rotation.y = s2 * 0.9; g.add(plow); }
    for (let k = 0; k < 7; k++) { const p2 = BX(g, 1.8 + (k % 3) * 0.4, 1.1, 0.06, -8 + k * 1.9, (k % 2 ? 1 : -1) * 1.33, 1.6 + (k % 2) * 0.4, k % 3 ? plate : plateG); p2.rotation.x = (k % 2 ? -1 : 1) * 0.05; }
    textPlane(g, 'PRAIRIE NATIONAL', 7, 1.6, -2.5, 1.33, 2.6, 0); textPlane(g, 'PRAIRIE NATIONAL', 7, 1.6, -2.5, -1.33, 2.6, Math.PI); textPlane(g, 'PN 4207', 3, 0.7, 6.0, 1.52, 2.0, 0, '#ffffff', null, 80); textPlane(g, 'PN 4207', 3, 0.7, 6.0, -1.52, 2.0, Math.PI, '#ffffff', null, 80);
    const hl = new THREE.Mesh(new THREE.CircleGeometry(0.22, 10), new THREE.MeshBasicMaterial({ color: 0xfff2c8 })); hl.position.set(8.2, 4.2, 0); hl.rotation.y = Math.PI / 2; g.add(hl);
    BX(g, 1.0, 0.7, 0.6, -6, 0, 4.3, livD); BX(g, 0.6, 0.6, 0.6, 2.5, 0, 4.3, cage);
    const eng = makeRigged('civ', { coat: 0x2a3a5a, hatc: 0xf0f0f0, plain: true }); eng.scale.setScalar(0.95); eng.position.set(6.3, 1.3, 0.6); eng.rotation.y = Math.PI / 2; g.add(eng); });
  // armoured gondola (scrap)
  car(16, (g, L) => { for (const s2 of [-1, 1]) BX(g, L - 0.4, 2.2, 0.15, 0, s2 * 1.4, 1.3, plate); for (const e2 of [-1, 1]) BX(g, 0.15, 2.2, 2.8, e2 * (L / 2 - 0.3), 0, 1.3, plate);
    for (let k = 0; k < 9; k++) { const b = BX(g, 1.2 + (k % 3) * 0.5, 0.6 + (k % 2) * 0.4, 1.0, -6 + k * 1.5, (k % 2 ? 0.4 : -0.4), 2.6, k % 2 ? rust : plateG); b.rotation.set(k * 0.3, k * 0.7, k * 0.2); }
    textPlane(g, 'SCRAP — PORT TO EXPO', 7, 1.4, 0, 1.49, 2.4, 0, '#e8e4d8'); textPlane(g, 'SCRAP — PORT TO EXPO', 7, 1.4, 0, -1.49, 2.4, Math.PI, '#e8e4d8'); });
  // flatcar gun nest (rideable): sandbag ring, MG on a post, the gunner
  const nest = car(16, (g, L) => { BX(g, L, 0.25, 2.9, 0, 0, 1.3, M(0x4a3a2c, T.board));
    const sb = M(0x9a8a60, T.fabric); for (let k = 0; k < 10; k++) { const a = k / 10 * Math.PI * 2; BX(g, 1.0, 0.45, 0.55, 3.2 + Math.cos(a) * 1.9, Math.sin(a) * 1.1, 1.55, sb).rotation.y = -a; BX(g, 0.9, 0.4, 0.5, 3.2 + Math.cos(a + 0.3) * 1.9, Math.sin(a + 0.3) * 1.1, 2.0, sb).rotation.y = -a; }
    BX(g, 0.12, 1.1, 0.12, 3.2, 0, 1.55, cage); BX(g, 1.3, 0.14, 0.12, 3.6, 0, 2.7, wheel); BX(g, 0.7, 0.05, 0.05, 4.5, 0, 2.72, wheel);
    for (let k = 0; k < 4; k++) BX(g, 1.0, 0.8, 1.0, -5.5 + k * 1.2, (k % 2 ? 0.7 : -0.7), 1.55, M(0x3a4a2a, T.board));
    for (const s2 of [-1, 1]) for (let u = -7; u <= 7; u += 2) BX(g, 0.08, 1.0, 0.08, u, s2 * 1.4, 1.55, cage); for (const s2 of [-1, 1]) BX(g, L - 1, 0.08, 0.08, 0, s2 * 1.4, 2.5, cage);
    const gun = makeRigged('civ', { coat: 0xff7a1a, hatc: 0xf0d020, plain: true, gun: true }); gun.position.set(2.2, 1.55, -0.3); gun.rotation.y = Math.PI / 2; g.add(gun); });
  // bunk boxcar
  car(15, (g, L) => { BX(g, L - 0.3, 3.2, 2.9, 0, 0, 1.3, M(0x6a3a28, T.steel)); BX(g, L, 0.15, 3.0, 0, 0, 4.5, plate); BX(g, 3, 2.4, 0.05, 0, 1.47, 1.5, M(0x1a1410)); textPlane(g, 'BUNK CAR 1', 5, 1.1, -4, 1.48, 3.6, 0); textPlane(g, 'BUNK CAR 1', 5, 1.1, -4, -1.48, 3.6, Math.PI); BX(g, 0.2, 1.2, 0.2, 4, 0.5, 4.6, wheel); });
  // caboose
  car(11, (g, L) => { BX(g, L - 0.6, 2.8, 2.7, 0, 0, 1.3, M(0xb03020, T.board)); BX(g, 3.2, 1.2, 2.2, 0, 0, 4.1, M(0xb03020, T.board)); BX(g, L, 0.12, 2.9, 0, 0, 4.1, livD); for (const e2 of [-1, 1]) BX(g, 0.8, 0.12, 2.9, e2 * (L / 2 - 0.2), 0, 1.4, livD);
    const tl = new THREE.Mesh(new THREE.SphereGeometry(0.16, 8, 6), new THREE.MeshBasicMaterial({ color: 0xff2010 })); tl.position.set(-L / 2 - 0.05, 3.4, 0.9); g.add(tl); textPlane(g, 'PN 79007', 3.6, 0.8, 0, 1.36, 2.6, 0); textPlane(g, 'PN 79007', 3.6, 0.8, 0, -1.36, 2.6, Math.PI); });
  const GAP = 1.3; const offs = []; { let o = 0; for (let i = 0; i < cars.length; i++) { if (i) o += cars[i - 1].L / 2 + GAP + cars[i].L / 2; offs.push(o); } }
  const NEST = 2, sStop = sP + offs[NEST];   // the flatcar stops square on the platform
  const TRAIN = { s: sStop - 600, v: 12, vmax: 19, dwell: 0, state: 'run', hornT: 0, t: 0, riding: false, lastX: null };
  const headPos = new THREE.Vector3();
  DAY?.addLight({ pos: () => headPos, col: new THREE.Color(2.4, 2.2, 1.7), r: 26, pri: 0.12, k: () => (DAY?.n || 0) > 0.2 ? 1 : 0.25 });
  const pose = (i) => { const c = cars[i], sc = TRAIN.s - offs[i], A = at(sc - c.L / 2 + 2.4), B = at(sc + c.L / 2 - 2.4), C = at(sc);
    const yaw = Math.atan2(B.y - A.y, B.x - A.x), pitch = Math.atan2(B.z - A.z, Math.hypot(B.x - A.x, B.y - A.y)); return { x: C.x, y: C.y, z: (A.z + B.z) / 2 + 0.16, yaw, pitch }; };
  // horn: two detuned saws through a lowpass, gain by distance
  let AC = null; const horn = (dur = 1.6) => { try { const d = Math.hypot(player.p.x - headPos.x, player.p.y + headPos.z); if (d > 420) return; AC ||= new (window.AudioContext || window.webkitAudioContext)(); const g = AC.createGain(), lp = AC.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 1100; g.gain.value = 0;
      const t0 = AC.currentTime, vol = 0.22 * Math.max(0.05, 1 - d / 420); g.gain.linearRampToValueAtTime(vol, t0 + 0.08); g.gain.setValueAtTime(vol, t0 + dur - 0.2); g.gain.linearRampToValueAtTime(0, t0 + dur);
      for (const f of [277, 349, 415]) { const o = AC.createOscillator(); o.type = 'sawtooth'; o.frequency.value = f; o.connect(lp); o.start(t0); o.stop(t0 + dur + 0.05); } lp.connect(g); g.connect(AC.destination); } catch (e) {} };
  // ride prompt
  const prompt = document.createElement('div'); prompt.style.cssText = 'position:fixed;left:50%;bottom:26%;transform:translateX(-50%);font:600 17px Questrial,sans-serif;color:#fff;background:rgba(0,0,0,0.55);padding:6px 14px;border-radius:5px;display:none;z-index:30;pointer-events:none'; document.body.appendChild(prompt);
  let canBoard = false;
  const seat = () => { const p = pose(NEST), c = Math.cos(p.yaw), s = Math.sin(p.yaw); return { x: p.x + c * 1.4, y: p.y + s * 1.4, z: p.z + 1.4, yaw: p.yaw }; };
  const mount = () => { TRAIN.riding = true; window.__RIDING = 'train'; const q = seat(); player.mode = 'walk'; player.p.x = q.x; player.p.y = q.y; player.z = q.z; MS?.pop?.('ON THE FLATCAR — T to hop off', '#ff8a2a'); };
  const dismount = () => { TRAIN.riding = false; window.__RIDING = null; const p = pose(NEST), nx = -Math.sin(p.yaw), ny = Math.cos(p.yaw); let x = p.x + nx * 3.4, y = p.y + ny * 3.4; if (TRAIN.v > 6) life?.hurt?.(Math.round(TRAIN.v * 1.5), 'JUMPED OFF THE TRAIN', 'leg'); player.spawn(x, y, p.yaw); };
  addEventListener('keydown', (e) => { if (e.code !== 'KeyT' || e.repeat || MS?.dlg?.active || player.driving) return; if (TRAIN.riding) { e.stopImmediatePropagation(); dismount(); } else if (canBoard && !MS?.talkable) { e.stopImmediatePropagation(); mount(); } }, true);

  const hitCD = { p: 0 };
  const api = {
    TRAIN, cars, PATH: P, at, sStop, crossings: S.railX, mount, dismount,
    update(dt) { if (!dt) return; TRAIN.t += dt;
      // speed profile: run → brake into the platform → dwell → depart
      const L = P.L, dStop = ((sStop - TRAIN.s) % L + L) % L;
      if (TRAIN.state === 'run') { const vt = Math.min(TRAIN.vmax, Math.sqrt(2 * 0.55 * Math.max(0, dStop - 0.2)) + 0.4); TRAIN.v += Math.max(-1.6 * dt, Math.min(0.6 * dt, vt - TRAIN.v)); if (dStop < 0.5) { TRAIN.v = 0; TRAIN.state = 'dwell'; TRAIN.dwell = 25; } }
      else if (TRAIN.state === 'dwell') { TRAIN.v = 0; if ((TRAIN.dwell -= dt) <= 0) { TRAIN.state = 'depart'; horn(2.2); } }
      else { TRAIN.v = Math.min(TRAIN.vmax, TRAIN.v + 0.6 * dt); if (dStop > 30 && dStop < L - 30) TRAIN.state = 'run'; }
      TRAIN.s = (TRAIN.s + TRAIN.v * dt) % L;
      // crossings: horn ahead of each one
      if (TRAIN.v > 3) for (const c of S.railX || []) { const d = ((c.s - TRAIN.s) % L + L) % L; if (d > 60 && d < 60 + TRAIN.v * dt + 0.01 && !c.foot) horn(1.3); }
      // pose the cars
      for (let i = 0; i < cars.length; i++) { const p = pose(i), g = cars[i].g; g.position.copy(V(p.x, p.y, p.z)); g.rotation.order = 'YZX'; g.rotation.set(0, p.yaw, p.pitch); cars[i].p = p; }
      { const p = cars[0].p, c = Math.cos(p.yaw), s = Math.sin(p.yaw); headPos.copy(V(p.x + c * 14, p.y + s * 14, p.z + 3)); }
      // riding: carry the player on the flatcar
      if (TRAIN.riding) { const q = seat(); player.p.x = q.x; player.p.y = q.y; player.z = q.z; player.vz = 0; player.v = 0; player.hv = { x: 0, y: 0 }; player.sub = 'ground'; if (LIFEdead()) { TRAIN.riding = false; window.__RIDING = null; } }
      // boarding prompt
      const ns = cars[NEST].p; canBoard = !TRAIN.riding && TRAIN.v < 1.2 && !player.driving && Math.hypot(player.p.x - ns.x, player.p.y - ns.y) < 7;
      const show = (canBoard || TRAIN.riding) && !MS?.dlg?.active && !MS?.talkable; prompt.style.display = show ? 'block' : 'none'; if (show) prompt.textContent = TRAIN.riding ? 'T — hop off the train' : 'T — ride the flatcar (Prairie National loop)';
      // the plow: anything on the rails gets hit
      hitCD.p -= dt; const moving = TRAIN.v > 1.5; const c0 = cars[0].p, cxm = (c0.x + cars[cars.length - 1].p.x) / 2, cym = (c0.y + cars[cars.length - 1].p.y) / 2;
      const inCar = (x, y, z, pad = 0) => { for (let i = 0; i < cars.length; i++) { const p = cars[i].p, c = Math.cos(p.yaw), s = Math.sin(p.yaw), dx = x - p.x, dy = y - p.y, u = dx * c + dy * s, v = -dx * s + dy * c; if (Math.abs(u) < cars[i].L / 2 + 0.6 + pad && Math.abs(v) < 1.75 + pad && (z == null || z < p.z + 4.6)) return { i, u, v, p }; } return null; };
      if (!TRAIN.riding && !player.driving) { const h = inCar(player.p.x, player.p.y, player.z); if (h) { const sgn = h.v >= 0 ? 1 : -1, nx = -Math.sin(h.p.yaw), ny = Math.cos(h.p.yaw), push = 1.75 + 0.7 - Math.abs(h.v); player.p.x += nx * sgn * push; player.p.y += ny * sgn * push;
          if (moving && hitCD.p <= 0) { hitCD.p = 1.2; life?.hurt?.(Math.min(80, Math.round(TRAIN.v * (h.i === 0 && h.u > 0 ? 5 : 2.5))), 'HIT BY THE TRAIN', Math.random() < 0.5 ? 'leg' : 'arm'); player.hv = { x: nx * sgn * TRAIN.v * 0.5, y: ny * sgn * TRAIN.v * 0.5 }; } } }
      const VEH = window.__VEH, va = VEH?.active; if (va && va.driving) { const h = inCar(va.x, va.y, null, 1.0); if (h) { const sgn = h.v >= 0 ? 1 : -1, nx = -Math.sin(h.p.yaw), ny = Math.cos(h.p.yaw), push = 2.75 + 1.0 - Math.abs(h.v); va.x += nx * sgn * push; va.y += ny * sgn * push; if (va.vel) { va.vel.x = nx * sgn * (moving ? TRAIN.v * 0.8 : 1); va.vel.y = ny * sgn * (moving ? TRAIN.v * 0.8 : 1); } if (moving && hitCD.p <= 0) { hitCD.p = 1.5; va.hp != null && (va.hp -= TRAIN.v * 3); MS?.pop?.('T-BONED BY THE TRAIN', '#ff5040'); } } }
      // traffic cars fouling the track: the train never stops for them, it shoves them clear (and wrecks them at speed)
      { const TR = window.__TRAF; for (const k of TR?.list || []) { if (Math.abs(k.x - cxm) > 70 || Math.abs(k.y - cym) > 70) continue; const h = inCar(k.x, k.y, null, 0.9); if (!h) continue;
        const sgn = h.v >= 0 ? 1 : -1, nx = -Math.sin(h.p.yaw), ny = Math.cos(h.p.yaw), push = 2.75 + 0.9 - Math.abs(h.v); k.x += nx * sgn * push; k.y += ny * sgn * push; k.v = 0; k.shoveT = 3;
        if (moving) { k.yaw += sgn * (0.3 + TRAIN.v * 0.04); k.hp = (k.hp ?? 100) - TRAIN.v * 6; TRAIN.shoved = (TRAIN.shoved || 0) + 1; } TR.seat?.(k); } }
      if (moving && life) { for (const z of life.zombies) { const u = z.userData; if (u.dead) continue; const zx = u.x ?? z.position.x, zy = u.y ?? -z.position.z; if (Math.abs(zx - cxm) > 60 || Math.abs(zy - cym) > 60) continue; if (inCar(zx, zy, null, 0.3)) life.killZombie(z, 'train', { x: c0.x, y: c0.y }, 2.4); }
        for (const n of life.npcs) { const u = n.userData; if (u.dead || u.faction === 'railcrew') continue; const zx = u.x, zy = u.y; if (zx == null || Math.abs(zx - cxm) > 60 || Math.abs(zy - cym) > 60) continue; if (inCar(zx, zy, null, 0.3)) { u.dead = true; u.hp = 0; ragdollStart(n, c0.x, c0.y, 2); MS?.pop?.(u.boss ? 'THE TRAIN GOT THE CLOWN KING' : 'PLOWED', '#ff8a2a'); } } }
    },
  };
  const LIFEdead = () => !!life?.dead;
  // ---- the rail crew at South Yard ----
  if (life) { const add = (g, x, y, o = {}) => { const n = life.addNpc(g, x, y, { role: o.role || 'civ', idle: true, yaw: o.yaw }); if (n) Object.assign(n.userData, { faction: 'railcrew' }, o.ud || {}); return n; };
    const [fx, fy] = off(6.5); const ida = add(makeRigged('civ', { coat: 0xff7a1a, hatc: 0xf0f0f0, plain: true }), fx - ux * 4, fy - uy * 4, { yaw: pa.a + Math.PI / 2 * side, ud: { essential: true, name: 'Foreman Ida Bilokury' } });
    for (const [u, d, gun] of [[-22, 7, true], [18, 7, false], [36, 12.8, false], [-48, 19, true], [8, 19, false]]) { const [x, y] = off(d); add(makeRigged('civ', { coat: 0xff7a1a, hatc: 0xf0d020, plain: true, gun }), x + ux * u, y + uy * u, { role: gun ? 'guard' : 'civ', yaw: pa.a + (u > 0 ? Math.PI : 0) }); }
    const T2 = window.__EXPO?.talkers; if (T2 && ida) T2.push({ g: ida, name: 'Foreman Ida Bilokury', lines: () => [
      ['ida', "Prairie National, South Yard. Rail crew. What's left of the Chappell Yard night shift, anyway."],
      ['ida', "We hauled one locomotive and a string of cars out here the week the bridges closed. Now she runs the island loop: port, Exhibition, round again. Since the crew pushed the line out east it's the long way round: Exhibition, the south bluff, the East Harbour, back along 8th. Twenty minutes a lap, give or take a dead guy on the rails."],
      ['player', "Can I ride?"],
      ['ida', "Wait on the platform. When she stops, climb on the flatcar behind Kenny's sandbags — T — and T again to hop off. Not at full speed, eh. The ballast doesn't forgive."],
      ['ida', `Stay off the tracks when she's moving. The plow doesn't check IDs. And keep your guns off my crew${(life.SV?.rep?.railcrew ?? 0) < 0 ? " — we haven't forgotten the last time" : ''}.`]] }); }
  api.path = PATH; return api;
}
