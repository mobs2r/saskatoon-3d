// M4 — the south of the island: the land between Ruth Street and the sea (synthetic terrain beyond the LiDAR region), the
// Exhibition grounds (expo.js) and a realistic, varied coast: cliffs, a beach, the marina (docks, finger piers, boathouses,
// moored boats, boat launch, breakwaters + lighthouse), the seawall promenade, the ferry / cargo landing and the working
// waterfront (quays, gantry cranes, container stacks, warehouses, a moored freighter, an offshore breakwater).
// The island: late-autumn 2007 Saskatoon cut loose — the river splits it, the sea is all round. Post-2009 neighbourhoods are cut.
import * as THREE from 'three';
import { V } from './world.js';
import { Kit, mat, basic, signTex, ctex, drapeSlab, sstep, rng, pip } from './kit3.js';

export const YR = -1628;                     // south edge of the LiDAR heightfield
export const SOUTH_Y = -3135;                // play bounds south (out over the water: the sea is the edge)
// m28 (user yes on item 3): the whole south coast moved ~900 m south so Avalon, Adelaide/Churchill, Nutana Park, Eastview, Lakeview and
// Lakeridge fit (2009 buildings, tools/m28_south.py); the shift tapers to 0 past Lakeridge (x 5900-6700) so post-2009 Rosewood stays sea.
export const SDY = -900;
export const sdy = (x) => SDY * (1 - sstep(5900, 6700, x));
// ---------- coastline ----------
const SEG = [
  [-1e9, -1350, 'cliff'], [-1350, -1100, 'beach'], [-1100, -868, 'marina'], [-868, -560, 'seawall'], [-560, -380, 'ferry'], [-380, 130, 'port'], [130, 1e9, 'cliff'],
];
const QUAY = { marina: 1, seawall: 1, ferry: 1, port: 1 };
function cyOf(type, x) {
  switch (type) {
    case 'cliff': return -2082 + sdy(x) + 14 * Math.sin(x / 37) + 8 * Math.sin(x / 13.3 + 2) + 5 * Math.sin(x / 5.1);
    case 'beach': return -2138 + sdy(x) + 10 * Math.sin(x / 70);
    case 'marina': return -2078 + sdy(x);
    case 'seawall': return -2108 + sdy(x);
    case 'ferry': return -2108 + sdy(x);
    case 'port': return -2118 + sdy(x);
  }
  return -2100 + sdy(x);
}
const BL = 14;   // blend half-width at segment joins (m)
// → { cy, w: {type: weight} }
export function coastAt(x) {
  let i = SEG.findIndex(s => x >= s[0] && x < s[1]); if (i < 0) i = 0;
  const s = SEG[i], w = {}; let cy;
  if (i > 0 && x < s[0] + BL) { const p = SEG[i - 1], t = sstep(s[0] - BL, s[0] + BL, x); cy = cyOf(p[2], x) * (1 - t) + cyOf(s[2], x) * t; w[p[2]] = (w[p[2]] || 0) + 1 - t; w[s[2]] = (w[s[2]] || 0) + t; }
  else if (i < SEG.length - 1 && x > s[1] - BL) { const n = SEG[i + 1], t = sstep(s[1] - BL, s[1] + BL, x); cy = cyOf(s[2], x) * (1 - t) + cyOf(n[2], x) * t; w[s[2]] = (w[s[2]] || 0) + 1 - t; w[n[2]] = (w[n[2]] || 0) + t; }
  else { cy = cyOf(s[2], x); w[s[2]] = 1; }
  return { cy, w };
}
export const coastY = (x) => coastAt(x).cy;
export const typeAt = (x) => { const { w } = coastAt(x); let b = null, bw = -1; for (const k in w) if (w[k] > bw) { bw = w[k]; b = k; } return b; };
// breakwaters (rubble mounds; crest walkable at +2.6)
export const BREAKWATERS = [
  { n: 'marina west', pts: [[-1104, -3030], [-1100, -3096], [-1004, -3110]], w: 5 },
  { n: 'marina east', pts: [[-866, -3012], [-872, -3094], [-946, -3110]], w: 5 },
  { n: 'harbour mole', pts: [[-372, -3068], [-120, -3076], [122, -3070]], w: 6 },
];
export const LIGHTHOUSE = [-950, -3110];
// the Exhibition grounds (expo.js builds inside): gentle 2% grade, a grassy embankment down to the marina
export const EXPO = { x0: -1262, x1: -766, y0: -1958, y1: -1648 };
export const WDM = { x0: -672, x1: -590, y0: -1810, y1: -1725 };
export const EARLS = { x0: -672, x1: -632, y0: -1868, y1: -1842 };
export const STANS = { x0: -704, x1: -672, y0: -1690, y1: -1658 };
const segD = (x, y, a, b) => { const dx = b[0] - a[0], dy = b[1] - a[1], L = dx * dx + dy * dy || 1; let t = ((x - a[0]) * dx + (y - a[1]) * dy) / L; t = Math.max(0, Math.min(1, t)); return Math.hypot(x - a[0] - dx * t, y - a[1] - dy * t); };
const polyD = (x, y, pts) => { let d = 1e9; for (let i = 0; i < pts.length - 1; i++) d = Math.min(d, segD(x, y, pts[i], pts[i + 1])); return d; };

export function prepSouth(S, ground) {
  const at0 = ground.at.bind(ground);
  const plateau = (x, y) => { const e = at0(x, YR), d = YR - y; return e - 0.032 * Math.min(d, 450) - 0.006 * Math.max(0, d - 450) + 1.2 * Math.sin(x / 210) * sstep(0, 200, d) + 1.6 * Math.sin(x / 330 + y / 270) * sstep(450, 700, d); };   // m28: gentler past the old coast
  function synth(x, y) {
    let h = plateau(x, y);
    // the Exhibition: graded flat
    { const fx = Math.max(EXPO.x0 - x, x - EXPO.x1, 0), fy = Math.max(EXPO.y0 - y, y - EXPO.y1, 0), f = 1 - sstep(0, 26, Math.hypot(fx, fy)); if (f > 0) { const g = 31 - 0.022 * (EXPO.y1 - Math.min(EXPO.y1, Math.max(EXPO.y0, y))); h = h * (1 - f) + g * f; } }
    const { cy, w } = coastAt(x), d = y - cy;
    let out = 0, ws = 0;
    for (const k in w) { let hk;
      if (QUAY[k]) { const ramp = k === 'marina' ? [55, 125] : [70, 300]; hk = d >= 0 ? 3.0 + (h - 3.0) * sstep(ramp[0], ramp[1], d) : -6.5; if (d < 0 && d > -1.2) hk = 3.0 - (d + 1.2) / 1.2 * 0; }
      else if (k === 'beach') { hk = d > 60 ? 3.0 + (h - 3.0) * sstep(60, 300, d) : -2.4 + 5.4 * sstep(-34, 60, d); if (d < -34) hk = Math.max(-8, -2.4 + (d + 34) * 0.12); }
      else { const top = h - 3 * sstep(60, 0, d); hk = d > 16 ? top : -4.5 + (top + 4.5) * sstep(0, 16, d) + (d > 0 && d < 16 ? Math.sin(x * 1.7) * Math.cos(y * 1.3) * 1.2 : 0); if (d < 0) hk = Math.max(-9, -4.5 + d * 0.25); }
      out += hk * w[k]; ws += w[k]; }
    h = out / ws;
    // rubble breakwaters
    for (const B of BREAKWATERS) { const dd = polyD(x, y, B.pts); if (dd < B.w + 9) { const c = dd < B.w ? 2.6 : 2.6 - (dd - B.w) * 1.0; h = Math.max(h, c); } }
    return h;
  }
  ground.at = (x, y) => y >= YR ? at0(x, y) : y > YR - 2 ? at0(x, YR) + (synth(x, YR - 2) - at0(x, YR)) * (YR - y) / 2 : synth(x, y);
  ground.synth = synth; ground.at0 = at0;
  // the sea: anything south of the LiDAR edge under water level
  S.seaAt = (x, y) => y < YR - 10 && ground.at(x, y) < 0.05;
  // play area: Ruth St down to the sea (the old CPR quarantine line is gone — the island is the quarantine now)
  S.play.bounds = [S.play.bounds[0], SOUTH_Y, S.play.bounds[2], S.play.bounds[3]];
  // roads: cut where they run into the sea or under the quays / Exhibition / WDM yards
  const inZone = (x, y) => (x > EXPO.x0 + 4 && x < EXPO.x1 - 4 && y > EXPO.y0 + 4 && y < EXPO.y1 - 4) || (x > WDM.x0 && x < WDM.x1 && y > WDM.y0 && y < WDM.y1) || (x > STANS.x0 && x < STANS.x1 && y > STANS.y0 && y < STANS.y1) || (x > EARLS.x0 - 3 && x < EARLS.x1 + 3 && y > EARLS.y0 - 3 && y < EARLS.y1 + 3) || (x > WDM.x0 - 12 && x < WDM.x1 + 3 && y > WDM.y0 - 3 && y < WDM.y1 + 14);
  const wet = (x, y) => y < coastY(x) + 22;
  { const out = []; for (const r of S.roads) { if (!r.pts.some(([x, y]) => y < YR + 40)) { out.push(r); continue; }
      let run = [], hr = []; const flush = () => { if (run.length >= 2) out.push({ ...r, pts: run, h: r.h ? hr : r.h }); run = []; hr = []; };
      r.pts.forEach((q, i) => { if (wet(q[0], q[1]) || inZone(q[0], q[1])) flush(); else { run.push(q); if (r.h) hr.push(r.h[i]); } }); flush(); }
    S.roads = out; }
  // new roads: Idylwyld continues south past the Exhibition to the ferry landing; Harbour Road runs along the waterfront
  const R = (n, k, w, pts) => S.roads.push({ n, k, w, pts });
  R('Idylwyld Drive South', 'primary', 11, [[-722, -1694], [-712, -1720], [-700, -1760], [-690, -1830], [-676, -1900], [-640, -1975], [-628, -2150], [-612, -2400], [-598, -2650], [-590, -2930], [-548, -2966], [-520, -2981]]);   // m28: runs on 900 m to the moved ferry landing
  R('Harbour Road', 'secondary', 10, [[-1090, -2945], [-1000, -2940], [-900, -2948], [-860, -2972], [-800, -2980], [-700, -2981], [-600, -2981], [-520, -2981], [-420, -2981], [-392, -2966], [-370, -2936], [-340, -2928], [-150, -2928], [0, -2928], [126, -2930]]);
  R('Marina Drive', 'tertiary', 9, [[-1090, -2945], [-1100, -2912], [-1120, -2904], [-1262, -2904], [-1330, -2915], [-1390, -2942]]);   // M4b: south of the rail line
  R('Exhibition Access', 'service', 8, [[-766, -1695], [-752, -1695]]);
  R('', 'footway', 3, [[-992, -1952], [-994, -1990], [-998, -2400], [-998, -2918], [-1004, -2940]]);   // path down the bluff to the marina (m28: 900 m longer)
  // synthetic 2007 houses along the old-city streets south of Ruth (OSM footprints stop at the LiDAR edge)
  const segs = []; for (const r of S.roads) { if (['footway', 'path', 'steps', 'cycleway'].includes(r.k)) continue; for (let i = 0; i < r.pts.length - 1; i++) segs.push([r.pts[i], r.pts[i + 1], (r.w || 8) / 2]); }
  const sgrid = new Map(), SC = 30; for (const s of segs) { const [a, b] = s; for (let i = Math.floor(Math.min(a[0], b[0]) / SC) - 1; i <= Math.floor(Math.max(a[0], b[0]) / SC) + 1; i++) for (let j = Math.floor(Math.min(a[1], b[1]) / SC) - 1; j <= Math.floor(Math.max(a[1], b[1]) / SC) + 1; j++) { const k = i + ',' + j; (sgrid.get(k) || sgrid.set(k, []).get(k)).push(s); } }
  const nearRoad = (x, y, m) => (sgrid.get(Math.floor(x / SC) + ',' + Math.floor(y / SC)) || []).some(([a, b, hw]) => segD(x, y, a, b) < hw + m);
  const placed = new Map(), PC = 12, clash = (x, y, r) => { for (let i = -2; i <= 2; i++) for (let j = -2; j <= 2; j++) for (const [px, py, pr] of placed.get((Math.floor(x / PC) + i) + ',' + (Math.floor(y / PC) + j)) || []) if (Math.hypot(px - x, py - y) < r + pr) return true; return false; };
  const put = (x, y, r) => { const k = Math.floor(x / PC) + ',' + Math.floor(y / PC); (placed.get(k) || placed.set(k, []).get(k)).push([x, y, r]); };
  const rnd = rng(4242); let id = 9.1e9; const trees = [], lamps = [];
  const blocked = (x, y) => inZone(x, y) || (x > EXPO.x0 - 20 && x < EXPO.x1 + 12 && y > EXPO.y0 - 20 && y < EXPO.y1 + 8) || y > YR - 8 || y < coastY(x) + 150 || x > 330 || x < -1540 || (x > -830 && y < -2020)
    || (x > -1110 && x < -850 && y < -2860);   // the marina bluff stays open
  let nh = 0;
  for (const r of S.roads) {
    if (!['residential', 'tertiary', 'secondary', 'unclassified'].includes(r.k) || r.br || r.tu) continue;
    for (let i = 0; i < r.pts.length - 1; i++) { const a = r.pts[i], b = r.pts[i + 1], L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (L < 8) continue; const ux = (b[0] - a[0]) / L, uy = (b[1] - a[1]) / L, hw = (r.w || 9) / 2;
      for (let s = 7; s < L - 7; s += 15.5 + rnd() * 3) for (const side of [-1, 1]) {
        const ox = -uy * side, oy = ux * side, lx = 9 + rnd() * 3, ly = 10 + rnd() * 4, off = hw + 7.5 + ly / 2;
        const cx = a[0] + ux * s + ox * off, cy = a[1] + uy * s + oy * off;
        if (blocked(cx, cy) || clash(cx, cy, 6.2) || nearRoad(cx, cy, Math.max(lx, ly) / 2 + 1.2)) continue;
        const ang = Math.atan2(uy, ux), c = Math.cos(ang), sn = Math.sin(ang), F = (u, v) => [cx + c * u - sn * v * side, cy + sn * u + c * v * side];
        const f = [F(-lx / 2, -ly / 2), F(lx / 2, -ly / 2), F(lx / 2, ly / 2), F(-lx / 2, ly / 2)]; const b0 = Math.min(...f.map(q => ground.at(q[0], q[1])));
        const two = rnd() < 0.28; S.buildings.push({ id: id++, k: 'house', r: rnd() < 0.8 ? 'gable' : 'hip', p: two ? 32 : 24 + Math.floor(rnd() * 10), e: two ? 6.0 : 3.2, b: b0, f, n: '', w: 0 }); put(cx, cy, 6.2); nh++;
        // detached garage off the back lane
        if (rnd() < 0.55) { const gx = cx + ox * (ly / 2 + 9), gy = cy + oy * (ly / 2 + 9); if (!blocked(gx, gy) && !clash(gx, gy, 3.6) && !nearRoad(gx, gy, 4.2)) { const G = (u, v) => [gx + c * u - sn * v * side, gy + sn * u + c * v * side]; const gf = [G(-3.2, -3.2), G(3.2, -3.2), G(3.2, 3.2), G(-3.2, 3.2)]; S.buildings.push({ id: id++, k: 'garage', r: 'gable', p: 20, e: 2.5, b: Math.min(...gf.map(q => ground.at(q[0], q[1]))), f: gf, n: '', w: 0 }); put(gx, gy, 3.6); } }
        // boulevard elm / spruce
        if (rnd() < 0.5) { const tx = a[0] + ux * (s + 6) + ox * (hw + 2.6), ty = a[1] + uy * (s + 6) + oy * (hw + 2.6); if (!nearRoad(tx, ty, 0.8)) trees.push([tx, ty, ground.at(tx, ty), rnd() < 0.8 ? 'elm' : 'spruce', 0.9 + rnd() * 0.6, Math.floor(rnd() * 360)]); }
      }
      // street lights every ~45 m on one side
      for (let s = 10; s < L - 5; s += 45) { const x = a[0] + ux * s - uy * (hw + 1.2), y = a[1] + uy * s + ux * (hw + 1.2); if (y < YR - 6 && !wet(x, y) && !inZone(x, y)) lamps.push(['light', x, y, ground.at(x, y), Math.atan2(uy, ux) * 180 / Math.PI + 180]); }
    }
  }
  for (let x = -838; x < -570; x += 32) lamps.push(['light', x, -3005.8, 3.0, 0]);          // seawall promenade (arms over the walk)
  for (let x = -1080; x < -880; x += 40) lamps.push(['light', x, -2950.5, ground.at(x, -2950.5), 0]);   // marina quay
  for (let x = -360; x < 120; x += 48) lamps.push(['light', x, -2934, ground.at(x, -2934), 0]);       // port road
  S.trees.push(...trees); S.props.push(...lamps);
  console.log('south: synthetic houses', nh, 'trees', trees.length, 'lamps', lamps.length);
  return { synth, at0 };
}

export function buildSouth({ scene, S, ground, T, col, DAY }) {
  const K = new Kit({ col, ground, name: 'south' });
  const grass = mat({ map: T.grass_dormant, vertexColors: true }), conc = mat({ map: T.concrete, tint: 0xc8c4bc }), conc2 = mat({ map: T.concrete, tint: 0x9a968e }), asph = mat({ map: T.asphalt, tint: 0xb0b0b0 });
  const rock = mat({ map: T.concrete, tint: 0x8a8781 }), rockD = mat({ map: T.concrete, tint: 0x6e6a66 }), planks = mat({ map: T.planks, tint: 0xa89070 }), plankW = mat({ map: T.planks, tint: 0x7a6a58 });
  const steel = mat({ map: T.steel, tint: 0x8a9094 }), rust = mat({ map: T.steel, tint: 0x8a5a3a }), white = mat(0xe8e6e0), black = mat(0x1a1a1a), yellow = mat(0xd8a820), red = mat(0xb02a22), navy = mat(0x22304a);
  const sand = mat({ map: T.dirt, tint: 0xd8c8a0 }), board = mat({ map: T.board, tint: 0xb0a080 }), tire = mat(0x141414), wood = mat({ map: T.board, tint: 0x6a5038 });
  // ---------- terrain beyond the LiDAR edge: 2 m inside the play strip, 8 m outside ----------
  {
    const mk = (x0, x1, y0, y1, s, hole, drop = 0) => { const W = Math.round((x1 - x0) / s) + 1, H = Math.round((y1 - y0) / s) + 1, pos = new Float32Array(W * H * 3), colA = new Float32Array(W * H * 3), uv = new Float32Array(W * H * 2);
      for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) { const x = x0 + i * s, y = y0 + j * s, h = ground.at(x, y), k = j * W + i; const v = V(x, y, h - drop); pos.set([v.x, v.y, v.z], k * 3); uv.set([x / 8, y / 8], k * 2);
        // colour: sand on the beach + shallows, rock on cliff faces, darker wet band at the waterline, dormant grass elsewhere
        const { cy } = coastAt(x), d = y - cy, ty = typeAt(x); let c = [0.6, 0.58, 0.5];
        const sl = Math.abs(ground.at(x + 1.5, y) - ground.at(x - 1.5, y)) + Math.abs(ground.at(x, y + 1.5) - ground.at(x, y - 1.5));
        if (h < 0.6) c = [0.42, 0.4, 0.36]; else if (ty === 'beach' && d < 70) c = [0.95, 0.86, 0.66]; else if (sl > 3.2) c = [0.5, 0.48, 0.45];
        colA.set(c, k * 3); }
      const idx = []; for (let j = 0; j < H - 1; j++) for (let i = 0; i < W - 1; i++) { const x = x0 + i * s, y = y0 + j * s; if (hole && x >= hole[0] && x + s <= hole[1] && y >= hole[2] && y + s <= hole[3]) continue; const a = j * W + i, b = a + 1, c = a + W, d = c + 1; idx.push(a, b, d, a, d, c); }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.BufferAttribute(colA, 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
      const m = new THREE.Mesh(g, grass); m.frustumCulled = false; m.name = 'south-terrain'; scene.add(m); return m; };
    const F = [-1680, 456, -2300, YR]; mk(F[0], F[1], F[2], F[3], 2, null);
    // m28: the moved coast — 6 m across the new inland band, 3 m along the new waterfront (overlaps hide the T-junction seams)
    mk(F[0], F[1], -2860, F[2] + 4, 6, null, 0.04); mk(F[0], F[1], -3200, -2856, 3, null, 0.02);
    mk(-2480, 1336, -4300, YR, 8, [F[0], F[1], -3200, F[3] + 8], 0.3);
  }
  // ---------- coast skins: concrete aprons on the quays, rock armour on the cliffs ----------
  const QUAYS = [];
  { let run = null; for (let x = -1100; x <= 130; x += 2) { const t = typeAt(x), q = QUAY[t] && coastAt(x).w[t] > 0.98; if (q) { if (!run) QUAYS.push(run = { t, pts: [] }); run.pts.push([x, coastY(x)]); if (run.t !== t) { run = { t, pts: [[x, coastY(x)]] }; QUAYS.push(run); } } else run = null; } }
  for (const q of QUAYS) {
    const a = q.pts[0], b = q.pts[q.pts.length - 1]; if (b[0] - a[0] < 6) continue;
    const deep = q.t === 'marina' ? 34 : q.t === 'seawall' ? 12 : 60;
    scene.add(drapeSlab(ground, [[a[0], a[1]], [b[0], b[1]], [b[0], b[1] + deep], [a[0], a[1] + deep]], 4, q.t === 'seawall' ? conc : conc2, 0.05, 6));
    // the quay wall: vertical concrete face from the seabed to the cope, and a cope ledge (grindable)
    for (let i = 0; i < q.pts.length - 1; i++) { const p = q.pts[i], r = q.pts[i + 1]; K.box((p[0] + r[0]) / 2, (p[1] + r[1]) / 2 - 0.6, -6.5, Math.hypot(r[0] - p[0], r[1] - p[1]) + 0.02, 1.2, 9.5, conc2, { a: Math.atan2(r[1] - p[1], r[0] - p[0]), rep: 3 }); }
    K.box((a[0] + b[0]) / 2, a[1] + 0.25, 3.0, b[0] - a[0], 0.5, 0.18, conc, { rep: 2 });
    K.grind('rail_abs', [[a[0], a[1] + 0.25, 3.18], [b[0], b[1] + 0.25, 3.18]]);
    // bollards + tyre fenders along working quays
    if (q.t !== 'seawall') for (let x = a[0] + 6; x < b[0] - 3; x += 14) { K.cyl(x, a[1] + 0.9, 3.0, 0.22, 0.65, black, { r2: 0.3, c: true }); K.cyl(x + 7, a[1] - 0.05, 0.9, 0.55, 0.32, tire, { rx: Math.PI / 2 }); }
  }
  // the sea: open water south of Ruth (the river shader takes this as open water)
  // ---------- seawall promenade (x -868..-560): rail along the top, lamps, benches, sea stairs ----------
  { const y = -3008; for (let x = -862; x < -566; x += 2.4) { K.box(x, y + 0.5, 3.0, 0.08, 0.08, 1.05, steel); }
    K.box(-714, y + 0.5, 4.02, 296, 0.09, 0.07, steel); K.box(-714, y + 0.5, 3.55, 296, 0.05, 0.05, steel);
    K.grind('rail_abs', [[-862, y + 0.5, 4.08], [-566, y + 0.5, 4.08]]);
    for (let x = -850; x < -570; x += 32) K.box(x, y + 4, 3.0, 1.8, 0.5, 0.45, wood, { c: true, top: true, kind: 'bench' });
    // stairs down to a landing at the waterline
    for (let k = 0; k < 8; k++) K.box(-700, y - 1.6 - k * 0.5, 3.0 - (k + 1) * 0.32, 3, 0.5, 0.32, conc2, { top: true });
    col.addSeg([-704, y], [-702, y], { zTop: 4.2 }); col.addSeg([-698, y], [-696, y], { zTop: 4.2 });
    col.addSeg([-862, y + 0.5], [-702, y + 0.5], { zTop: 4.1, kind: 'rail' }); col.addSeg([-698, y + 0.5], [-566, y + 0.5], { zTop: 4.1, kind: 'rail' });
  }
  // ---------- marina: basin, docks + finger piers, boathouses, moored boats, boat launch, breakwaters, lighthouse ----------
  const boats = [];
  {
    const y0 = -2978, deck = 1.15;
    for (const px of [-1040, -985, -925]) {
      K.box(px, y0 - 40, deck - 0.25, 2.6, 80, 0.25, planks, { a: Math.PI / 2 * 0 + 0, top: true, rep: 1.5 });
      // pilings
      for (let yy = y0 - 2; yy > y0 - 80; yy -= 6) for (const s of [-1.4, 1.4]) K.cyl(px + s, yy, -3, 0.16, deck + 3.6, wood);
      for (let yy = y0 - 8; yy > y0 - 78; yy -= 11) for (const s of [-1, 1]) {
        const fx = px + s * 6.3; K.box(fx, yy, deck - 0.25, 10, 1.4, 0.22, plankW, { top: true, rep: 1.5 }); K.cyl(fx + s * 4.8, yy, -3, 0.14, deck + 3.4, wood);
        if ((Math.abs(px * 3 + yy) | 0) % 3 !== 0) boats.push({ x: px + s * 6.9, y: yy - 5.5, a: s > 0 ? 0 : Math.PI, kind: ['fish', 'sail', 'cruiser', 'skiff'][(Math.abs(px + yy * 7) | 0) % 4] });
      }
      K.grind('rail_abs', [[px - 1.3, y0 - 1, deck], [px - 1.3, y0 - 80, deck]]);
    }
    // boathouses on the north quay
    const bh = mat({ map: T.board, tint: 0x5a6a78 }), bhR = mat({ map: T.steel, tint: 0x8a2a22 });
    for (let i = 0; i < 6; i++) { const x = -1086 + i * 36, y = -2960; K.box(x, y, 3.0, 22, 14, 6.5, bh, { c: true, rep: 3 }); K.box(x, y, 9.5, 23, 15, 0.5, bhR, { top: true }); K.box(x, y - 7.05, 3.0, 9, 0.1, 5, mat(0x2a2a2a)); }
    // boat launch on the beach end
    { const x = -1118; for (let k = 0; k < 14; k++) { const y = -3008 - k * 3, z = ground.at(x, y); K.box(x, y, z - 0.25, 6, 3.05, 0.3, conc2, { top: false }); } }
    // fuel dock + harbour office
    K.box(-890, -2964, 3.0, 12, 8, 4.2, mat({ map: T.board, tint: 0xe0dccc }), { c: true, top: true });
    const hs = signTex(512, 128, '#1c2a44', [{ t: 'HARBOUR OFFICE · MARINA', size: 44, color: '#f0ece0' }]); K.plane(-890, -2968.05, 5.6, 8, 2, mat({ map: hs }), 0);
  }
  // breakwaters: rock armour on the slopes
  { const r = rng(91), g = new THREE.DodecahedronGeometry(1, 0); const list = [];
    for (const B of BREAKWATERS) for (let i = 0; i < B.pts.length - 1; i++) { const a = B.pts[i], b = B.pts[i + 1], L = Math.hypot(b[0] - a[0], b[1] - a[1]), ux = (b[0] - a[0]) / L, uy = (b[1] - a[1]) / L;
      for (let s = 0; s < L; s += 2.2) for (const side of [-1, 1]) for (const off of [B.w + 1.2, B.w + 4]) { const x = a[0] + ux * s - uy * side * (off + r()), y = a[1] + uy * s + ux * side * (off + r()); list.push([x, y, ground.at(x, y) + 0.3, 1.1 + r() * 0.9, r() * 6]); }
      K.grind('rail_abs', [[a[0], a[1], 2.62], [b[0], b[1], 2.62]]); }
    // cliffs: talus at the foot, outcrops on the face
    for (let x = -1680; x < 456; x += 3) { const t = typeAt(x); if (t !== 'cliff') continue; const cy = coastY(x); for (let k = 0; k < 2; k++) { const y = cy + r() * 14 - 4, z = ground.at(x, y); list.push([x + r() * 2, y, z, 1.4 + r() * 2.2, r() * 6]); } }
    const im = new THREE.InstancedMesh(g, rock, list.length), m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler();
    list.forEach(([x, y, z, s, a], i) => { e.set(a, a * 1.7, a * 0.3); q.setFromEuler(e); m4.compose(V(x, y, z), q, new THREE.Vector3(s * 1.3, s, s * 1.1)); im.setMatrixAt(i, m4); });
    im.frustumCulled = false; scene.add(im); }
  // lighthouse at the end of the east arm (a light at night)
  { const [x, y] = LIGHTHOUSE; K.cyl(x, y, 2.6, 2.4, 12, white, { r2: 1.7, c: true, seg: 12 }); K.cyl(x, y, 6.5, 2.2, 1.6, red, { r2: 2.05, seg: 12 }); K.cyl(x, y, 14.6, 1.9, 0.4, black, { seg: 12 }); K.cyl(x, y, 15, 1.2, 2, mat({ tint: 0xfff2c0 }), { seg: 8 }); K.cyl(x, y, 17, 1.4, 0.9, red, { r2: 0.2, seg: 8 });
    DAY?.addLight({ pos: V(x, y, 16), col: new THREE.Color(2.2, 2.0, 1.4), r: 30, pri: 0.6, k: () => ((DAY.n || 0) > 0.3 ? (Math.sin(performance.now() / 700) > 0.6 ? 1 : 0.05) : 0) }); }
  // ---------- boats: fishing boats, sailboats, cruisers, skiffs (static hulls; decks walkable) ----------
  const hullM = [mat(0xe8e4dc), mat(0x2a4a6a), mat(0x8a2a22), mat(0x3a5a3a), mat(0xd8c8a0)], cabin = mat(0xf0eee8), glass = mat(0x22303a);
  const hullGeo = (L, W, H) => { const s = new THREE.Shape(); s.moveTo(-L / 2, -W / 2); s.lineTo(L / 2 - L * 0.22, -W / 2); s.quadraticCurveTo(L / 2, -W * 0.2, L / 2, 0); s.quadraticCurveTo(L / 2, W * 0.2, L / 2 - L * 0.22, W / 2); s.lineTo(-L / 2, W / 2); s.lineTo(-L / 2, -W / 2);
    const g = new THREE.ExtrudeGeometry(s, { depth: H, bevelEnabled: false }); g.rotateX(-Math.PI / 2); return g; };   // shape x/y → three x/-z, extruded up
  const addBoat = (b) => { const r = rng(Math.abs(b.x * 13 + b.y) | 0), hm = hullM[Math.floor(r() * hullM.length)];
    const D = { fish: [11, 3.6, 1.9], sail: [9, 3, 1.4], cruiser: [10, 3.4, 1.7], skiff: [5, 1.9, 0.8], ferry: [58, 14, 6], freighter: [118, 20, 10] }[b.kind];
    const [L, W, H] = D, z0 = b.z0 ?? -0.6, g = hullGeo(L, W, H); g.rotateY(b.a); g.translate(b.x, z0, -b.y); K.geo(g, hm);
    const c = Math.cos(b.a), s = Math.sin(b.a), P = (u, v) => [b.x + c * u - s * v, b.y + s * u + c * v];
    K.box(...P(0, 0), z0 + H - 0.02, L * 0.92, W * 0.92, 0.06, b.kind === 'freighter' || b.kind === 'ferry' ? rust : planks, { a: b.a, top: true });
    col.addBox(b.x, b.y, L * 0.98, W, b.a, { zTop: z0 + H, kind: 'boat' });
    if (b.kind === 'fish') { K.box(...P(-L * 0.18, 0), z0 + H, 3, W * 0.7, 2.2, cabin, { a: b.a, c: true, top: true }); K.box(...P(-L * 0.18 + 1.52, 0), z0 + H + 1.2, 0.05, W * 0.6, 0.7, glass, { a: b.a }); K.cyl(...P(L * 0.2, 0), z0 + H, 0.09, 5.5, steel); K.beam([...P(L * 0.2, 0), z0 + H + 5.2], [...P(-L * 0.45, 0), z0 + H + 1], 0.06, steel); }
    if (b.kind === 'sail') { K.cyl(...P(L * 0.1, 0), z0 + H, 0.08, 11, white); K.beam([...P(L * 0.1, 0), z0 + H + 1.4], [...P(-L * 0.4, 0), z0 + H + 1.4], 0.08, white); K.box(...P(-L * 0.1, 0), z0 + H + 1.3, 3, 0.35, 0.3, navy, { a: b.a }); K.box(...P(-L * 0.05, 0), z0 + H, 2.6, W * 0.6, 0.7, cabin, { a: b.a }); }
    if (b.kind === 'cruiser') { K.box(...P(-L * 0.05, 0), z0 + H, L * 0.45, W * 0.8, 1.5, cabin, { a: b.a, c: true, top: true }); K.box(...P(L * 0.17, 0), z0 + H + 0.7, 0.05, W * 0.7, 0.6, glass, { a: b.a }); }
    if (b.kind === 'ferry') { K.box(...P(-4, 0), z0 + H, L * 0.55, W * 0.86, 4, cabin, { a: b.a, c: true, top: true }); K.box(...P(-4, 0), z0 + H + 4, L * 0.35, W * 0.7, 3, cabin, { a: b.a, c: true, top: true }); K.cyl(...P(-12, 0), z0 + H + 7, 1.2, 4, red);
      for (let k = -3; k <= 3; k++) { K.box(...P(-4 + k * 3.8, W * 0.43 + 0.02), z0 + H + 1.8, 2.2, 0.05, 1.2, glass, { a: b.a }); K.box(...P(-4 + k * 3.8, -W * 0.43 - 0.02), z0 + H + 1.8, 2.2, 0.05, 1.2, glass, { a: b.a }); } }
    if (b.kind === 'freighter') { K.box(...P(-L * 0.38, 0), z0 + H, 14, W * 0.9, 12, cabin, { a: b.a, c: true, top: true }); K.box(...P(-L * 0.38 + 7.02, 0), z0 + H + 9.5, 0.05, W * 0.8, 1.5, glass, { a: b.a }); K.cyl(...P(-L * 0.44, 0), z0 + H + 12, 1.4, 5, black);
      const cc = [0x8a2a22, 0x2a4a6a, 0x3a6a3a, 0xa86a20, 0x7a7a72, 0x5a2a4a].map(c2 => mat({ map: T.steel, tint: c2 }));
      for (let u = -L * 0.3; u < L * 0.36; u += 6.3) for (let v = -1; v <= 1; v++) for (let lv = 0; lv < 1 + ((Math.abs(u * 7 + v * 3) | 0) % 3); lv++) K.box(...P(u, v * 2.5), z0 + H + lv * 2.6, 6.1, 2.44, 2.59, cc[(Math.abs(u * 3 + v * 5 + lv) | 0) % cc.length], { a: b.a, c: true, top: true }); }
    if (b.name) { const t = signTex(512, 64, null, [{ t: b.name, size: 40, color: '#f0ece0' }], { grime: 0 }); K.plane(...P(L * 0.3, -W / 2 - 0.03), z0 + H * 0.7, L * 0.3, L * 0.04, mat({ map: t, alphaTest: 0.3 }), b.a); }
  };
  for (const b of boats) addBoat(b);
  // ---------- ferry / cargo landing (x -560..-380) ----------
  { const yq = -3008;
    K.box(-505, -2958, ground.at(-505, -2958) - 0.3, 54, 20, 6.3, mat({ map: T.board, tint: 0xd8d4c4 }), { c: true, rep: 3 }); K.box(-505, -2958, ground.at(-505, -2958) + 6, 56, 22, 0.6, mat(0x3a4a5a), { top: true });
    const fs = signTex(1024, 128, '#f0ece0', [{ t: 'SASKATOON ISLAND FERRY — TERMINAL', size: 58, color: '#1c2a44' }], { border: '#1c2a44' }); K.plane(-505, -2968.05, ground.at(-505, -2968) + 4.6, 28, 3.5, mat({ map: fs }), 0);
    const cl = signTex(512, 256, '#c81e14', [{ t: 'SERVICE SUSPENDED', size: 48, y: 90 }, { t: 'BY ORDER OF C.D.C.P.', size: 30, y: 160 }]); K.plane(-470, -2968.08, ground.at(-470, -2968) + 1.6, 4, 2, mat({ map: cl }), 0);
    // linkspan ramp down to the ferry deck
    { const x = -432; for (let k = 0; k < 10; k++) { const y = yq - 1 - k * 2, z = 3.0 + k * 0.011; K.box(x, y, z - 0.3, 9, 2.05, 0.3, steel, { top: true }); } K.box(-436.6, yq - 11, 3.0, 0.15, 20, 1.1, yellow); K.box(-427.4, yq - 11, 3.0, 0.15, 20, 1.1, yellow); }
    addBoat({ x: -432, y: yq - 50, a: -Math.PI / 2, kind: 'ferry', z0: -2.9, name: 'M.V. PRAIRIE QUEEN' });
    // queueing lanes
    scene.add(drapeSlab(ground, [[-560, -3000], [-380, -3000], [-380, -2970], [-560, -2970]], 4, asph, 0.06, 8));
  }
  // ---------- working waterfront (x -380..130): gantry cranes, containers, warehouses, freighter ----------
  { const yq = -3018, cc = [0x8a2a22, 0x2a4a6a, 0x3a6a3a, 0xa86a20, 0x7a7a72, 0x5a2a4a, 0xc8b040].map(c => mat({ map: T.steel, tint: c })), r = rng(77);
    // container yard: stacks 1–4 high (walkable tops: climb with the crates as steps)
    for (let x = -340; x < 100; x += 6.6) for (let row = 0; row < 4; row++) { if (r() < 0.25 || Math.abs(x + 250) < 9 || Math.abs(x + 60) < 9) continue; const y = yq + 27 + row * 3.2, n = 1 + Math.floor(r() * (row === 3 ? 2 : 4));
      for (let k = 0; k < n; k++) K.box(x, y, 3.0 + k * 2.6, 6.06, 2.44, 2.59, cc[Math.floor(r() * cc.length)], { c: true, top: true, rep: 2 }); }
    // gantry cranes on rails at the quay edge
    for (const x of [-250, -60]) { const y0 = yq + 3, y1 = yq + 21, H = 32; for (const [px, py] of [[x - 7, y0], [x + 7, y0], [x - 7, y1], [x + 7, y1]]) { K.box(px, py, 3, 1.2, 1.2, H, rust, { c: true }); }
      K.box(x - 7, (y0 + y1) / 2, 3 + H - 2, 1.4, y1 - y0 + 2, 2, rust); K.box(x + 7, (y0 + y1) / 2, 3 + H - 2, 1.4, y1 - y0 + 2, 2, rust);
      K.box(x, yq - 14, 3 + H, 3, 72, 2.2, mat({ map: T.steel, tint: 0xc89a30 }), { a: 0 }); K.box(x, yq + 8, 3 + H + 2.2, 6, 8, 4, mat({ map: T.steel, tint: 0xc89a30 }));
      K.beam([x, yq - 48, 3 + H + 1], [x, yq + 8, 3 + H + 12], 0.25, rust); K.box(x, yq - 20, 3 + H - 6, 2, 3, 2.5, black); K.beam([x, yq - 20, 3 + H - 3.5], [x, yq - 20, 3 + H], 0.05, black); }
    K.box(-80, yq + 3, 3.02, 420, 0.3, 0.12, steel); K.box(-80, yq + 21, 3.02, 420, 0.3, 0.12, steel);
    // warehouses (Vito Lyle's front is the first one)
    const wh = mat({ map: T.steel, tint: 0x9a9a94 }), whR = mat({ map: T.steel, tint: 0x5a5e62 });
    const WH = [[-330, 'LYLE IMPORT-EXPORT LTD.'], [-180, 'PRAIRIE COAST COLD STORAGE'], [-20, 'SALTLINE FISHERIES CO-OP']];
    for (const [x, name] of WH) { const y = yq + 60; K.box(x, y, 3, 70, 26, 9, wh, { c: true, rep: 4 }); K.box(x, y, 12, 72, 28, 0.6, whR, { top: true });
      for (let k = -2; k <= 2; k++) K.box(x + k * 13, y - 13.05, 3, 5, 0.1, 5, mat(0x3a3e42));
      const st = signTex(1024, 128, '#e8e4d8', [{ t: name, size: 60, color: '#22282e' }], { border: '#22282e' }); K.plane(x, y - 13.1, 10.2, 30, 3.6, mat({ map: st }), 0); }
    addBoat({ x: -80, y: yq - 13, a: 0, kind: 'freighter', z0: -3.5, name: 'NORTHERN RESOLVE' });
    // a crane hook load, oil drums, pallets
    for (let i = 0; i < 26; i++) { const x = -360 + r() * 470, y = yq + 6 + r() * 14; K.cyl(x, y, 3, 0.3, 0.9, cc[i % cc.length], { c: true, top: true }); }
  }
  // ---------- beach (x -1350..-1100): driftwood, lifeguard chair, a burnt bonfire, shore ice ----------
  { const r = rng(5); for (let i = 0; i < 22; i++) { const x = -1340 + r() * 230, y = coastY(x) + 6 + r() * 30, z = ground.at(x, y); K.cyl(x, y, z + 0.15, 0.18 + r() * 0.12, 3 + r() * 4, mat({ map: T.bark, tint: 0x9a9080 }), { rz: Math.PI / 2, a: r() * 6 }); }
    const lx = -1230, ly = coastY(-1230) + 26, lz = ground.at(lx, ly); for (const [dx, dy] of [[-0.7, -0.7], [0.7, -0.7], [-0.7, 0.7], [0.7, 0.7]]) K.box(lx + dx, ly + dy, lz, 0.12, 0.12, 2.6, white); K.box(lx, ly, lz + 2.6, 1.8, 1.8, 0.12, white, { top: true }); K.box(lx, ly + 0.8, lz + 2.7, 1.6, 0.1, 1, red);
    const bs = signTex(512, 256, '#f2f0e8', [{ t: 'NO LIFEGUARD ON DUTY', size: 40, color: '#c81e14', y: 80 }, { t: 'SWIM AT YOUR OWN RISK', size: 32, color: '#1a1a1a', y: 150 }, { t: 'WATER TEMP 2°C', size: 28, color: '#1a1a1a', y: 205 }]); K.box(-1180, coastY(-1180) + 70, ground.at(-1180, coastY(-1180) + 70), 0.1, 0.1, 2.2, steel); K.plane(-1180, coastY(-1180) + 70.06, ground.at(-1180, coastY(-1180) + 70) + 2.4, 1.6, 0.8, mat({ map: bs, side: THREE.DoubleSide }), 0);
    // shore-fast ice pans along the beach and in the marina corners
    const pans = new THREE.InstancedMesh(new THREE.CircleGeometry(1, 7).rotateX(-Math.PI / 2), mat({ map: T.ice, tint: 0xf2f4f6 }), 90), m4 = new THREE.Matrix4(), q = new THREE.Quaternion();
    for (let i = 0; i < 90; i++) { const x = -1600 + r() * 2000, y = coastY(x) - 2 - r() * 40, s = 1.5 + r() * 5; m4.compose(V(x, y, 0.1), q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), r() * 6), new THREE.Vector3(s, 1, s * (0.6 + r() * 0.5))); pans.setMatrixAt(i, m4); }
    pans.frustumCulled = false; scene.add(pans); }
  // ---------- harbour signs ----------
  { const s = signTex(1024, 256, '#1c3a5a', [{ t: 'PORT OF SASKATOON', size: 84, y: 100 }, { t: 'MARINA · FERRY · CARGO', size: 42, y: 186, color: '#d8e0e8' }], { border: '#e8e8e8' });
    const x = -700, y = -2940, z = ground.at(x, y); K.box(x - 6, y, z, 0.4, 0.4, 6, steel); K.box(x + 6, y, z, 0.4, 0.4, 6, steel); K.plane(x, y + 0.25, z + 4.5, 12, 3, mat({ map: s, side: THREE.DoubleSide }), 0); }
  K.build(scene);
  // paved test for skating (quays, aprons, promenade, ferry lanes)
  const paved = (x, y) => { if (y > YR - 2 || y < -3140) return false; const t = typeAt(x), d = y - coastY(x); if (QUAY[t] && d > 0 && d < (t === 'marina' ? 34 : t === 'seawall' ? 12 : 60)) return true; return false; };
  return { grp: K.grp, paved, coastY, typeAt };
}
