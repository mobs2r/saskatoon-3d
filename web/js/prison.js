// m61 — THE PRISONER (user t450u / t451u / t452u). The protagonist is inmate 2207-14 of the Saskatoon Correctional Centre (provincial
// remand + sentenced adult men, 910 60th St E; open since 1980, so era-right for Nov 2007 — the federal Regional Psychiatric Centre is a
// CSC forensic hospital, not a jail that runs bus transfers through downtown). He is on a Corrections transfer bus crossing the 1907
// Traffic Bridge (officially the Victoria Bridge) the night the Omerta blow its centre pier. The span folds, the bus slides down it,
// goes off the sheared pier pad and ends up on its side in the river among the rubble. Next morning (11:00, the usual day start) he
// washes up on the Rotary Park bank just east of the bridge: the neutral middle between Lane Watch (west) and the Omerta (Broadway).
//  - jumpsuit: worn dark grey-green coverall, grey tee, brown belt, orange stencil number across the shoulders + a chest tag
//  - other inmates: shared rig clones, each with its own stencil number; the guard: an original PS2 riot-cop look (gas mask with amber
//    lenses, combat helmet, long dark duster, shoulder plates, CORRECTIONS armband) with a stunstick
//  - the bus: one object. The intro animates it; afterwards it stays as a persistent, walkable wreck (side-top + rubble step from the pad)
//  - ?prisoner=0 restores the old protagonist look + the Penthouse spawn and skips the intro. ?intro=1 forces the intro (QA).
//  - hooks for the swim pass: window.__PRISON.wreck {x,y,a,len,wid,top,interior} and .onSwim (unused here)
//  - m70b: inmate geo is sealed (boot-cuff overlap, stitched panel cracks, capped soles) so swim close-ups don't show pale gaps
//  - m70b2: sole caps are boot-shaped (convex hull at scale 1.00), not 12-gon discs, so they don't read as flippers or a walking pancake
//  - m70b3: complete cuff collar (no isolated flaps/ankle spikes); close leftover boot holes that showed white ice through FrontSide faces
import * as THREE from 'three';
import * as SkeletonUtils from 'three/addons/utils/SkeletonUtils.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { V, boxPlatform } from './world.js';
import { psxMaterial } from './psx.js';
import { bus as mixBus } from './mix.js';

const QS = typeof location !== 'undefined' ? location.search : '';
export const PRISON = {
  on: !/[?&]prisoner=0/.test(QS),
  number: '2207-14', facility: 'SASKATOON CORRECTIONAL CENTRE',
  // wash-up spot: Rotary Park bank, ~90 m east of the Traffic Bridge's south foot (m61 probe: waterline, neutral zone)
  spawn: [-99.0, 673.0, 2.55],   // m61: probed bank: ground ~0.6 m, dry (river edge ~y 676 here)
};
const INMATES = ['3112-07', '0619-22', '4470-09', '2851-11', '1136-05', '5023-18'];

// ---------- small utils ----------
const ctex = (w, h, draw, rep = false) => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; if (rep) t.wrapS = t.wrapT = THREE.RepeatWrapping; return t; };
let _seed = 2207; const rnd = () => (_seed = (_seed * 16807) % 2147483647) / 2147483647;
const hash3 = (x, y, z) => { const s = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453; return s - Math.floor(s); };
const basic = (c, o = {}) => new THREE.MeshBasicMaterial({ color: c, ...o });

// ---------- outfit painting (same vertex-colour clusters as npc.js) ----------
const CL = { jacket: [0.42, 0.36, 0.24], skin: [0.86, 0.66, 0.54], boots: [0.24, 0.16, 0.10], jeans: [0.15, 0.19, 0.29], collar: [0.47, 0.47, 0.49], hair: [0.66, 0.53, 0.32], detail: [0.26, 0.18, 0.12], white: [0.88, 0.85, 0.78] };
const KEYS = Object.keys(CL);
const SUIT = [0.78, 0.34, 0.09];   // faded corrections orange coverall (q1: the grey-green read as black at night and in daylight)
export const PAL = {
  inmate: (o = {}) => ({ jacket: SUIT, jeans: SUIT, collar: [0.46, 0.46, 0.43], detail: [0.32, 0.2, 0.1], boots: [0.11, 0.09, 0.08], hair: o.hair || [0.27, 0.17, 0.1], skin: o.skin, wear: true }),
  guard: () => ({ jacket: [0.085, 0.09, 0.085], jeans: [0.11, 0.11, 0.1], collar: [0.16, 0.16, 0.15], detail: [0.05, 0.05, 0.05], boots: [0.04, 0.04, 0.04], hair: [0.1, 0.08, 0.06], skin: [0.62, 0.48, 0.4] }),
};
function clusterOf(col) { const n = col.count, C = new Uint8Array(n); for (let i = 0; i < n; i++) { let best = 0, bd = 9; const r = col.getX(i), g = col.getY(i), b = col.getZ(i); KEYS.forEach((k, j) => { const c = CL[k], d = (r - c[0]) ** 2 + (g - c[1]) ** 2 + (b - c[2]) ** 2; if (d < bd) { bd = d; best = j; } }); C[i] = best; } return C; }
let BASEGEO = null, BASECL = null, _suitM = null;
function suitMat() { return _suitM ||= psxMaterial({ vertexColors: true, skinSafe: true }); }   // m62b: flat coverall, no mottled cloth tex
export function paintGeo(pal) {
  const g = BASEGEO.clone(), col = g.attributes.color, pos = g.attributes.position, sz = col.itemSize, arr = new Float32Array(col.count * sz);
  for (let i = 0; i < col.count; i++) { const k = KEYS[BASECL[i]]; let c = pal[k] || [BASEGEO.attributes.color.getX(i), BASEGEO.attributes.color.getY(i), BASEGEO.attributes.color.getZ(i)];
    if (pal.wear && (k === 'jacket' || k === 'jeans')) { const y = pos.getY(i), h = hash3(pos.getX(i) * 1.1, y * 0.7, pos.getZ(i) * 1.1);
      const m = (0.96 + h * 0.06) * (y < 0.55 ? 0.82 + y * 0.28 : 1);   // m62b: broad dirt, no high-freq fur-like mottle
      c = [c[0] * m, c[1] * m, c[2] * m]; }
    arr[i * sz] = c[0]; arr[i * sz + 1] = c[1]; arr[i * sz + 2] = c[2]; if (sz === 4) arr[i * 4 + 3] = 1; }
  g.setAttribute('color', new THREE.BufferAttribute(arr, sz)); return g;
}
// m70b: the UAL player mesh is unstitched panels. Underwater you see pale gaps
// where the black boots meet the legs (~4–10 cm of missing cuff) and around the
// sole rims, plus thin dark/light cracks along the jumpsuit (open edges ~1–2 cm).
// Seal the bind-pose inmate geometry: grow a boot cuff up the calf so it overlaps
// the coverall, stitch close open edges, cap leftover sole loops, merge split
// normals. Only the prison geos (player + inmate clones) use this.
function sealInmateGeo(src) {
  const g = src.clone();
  const posA = g.attributes.position, norA = g.attributes.normal, colA = g.attributes.color;
  const uvA = g.attributes.uv, jA = g.attributes.skinIndex, wA = g.attributes.skinWeight;
  if (!posA || !norA || !colA || !g.index) return src;
  const csz = colA.itemSize, jsz = jA ? jA.itemSize : 0;
  let n = posA.count;
  const pos = Array.from(posA.array), nor = Array.from(norA.array);
  // colors may be normalized Uint16; always copy via getX/Y/Z so we store 0–1 floats
  const col = [];
  for (let i = 0; i < n; i++) { col.push(colA.getX(i), colA.getY(i), colA.getZ(i)); if (csz === 4) col.push(colA.getW ? colA.getW(i) : 1); }
  const uv = uvA ? Array.from(uvA.array) : null;
  const sj = jA ? Array.from(jA.array) : null, sw = wA ? Array.from(wA.array) : null;
  const iv = Array.from(g.index.array);
  const cl = Array.from(clusterOf({ count: n, getX: (i) => col[i * csz], getY: (i) => col[i * csz + 1], getZ: (i) => col[i * csz + 2] }));
  const kn = (i) => KEYS[cl[i]] || 'jacket';
  const py = (i) => pos[i * 3 + 1];
  const keyOf = (i, nd = 4) => pos[i * 3].toFixed(nd) + '|' + pos[i * 3 + 1].toFixed(nd) + '|' + pos[i * 3 + 2].toFixed(nd);
  const addVert = (i, x, y, z, nx, ny, nz) => {
    pos.push(x, y, z); nor.push(nx, ny, nz);
    for (let k = 0; k < csz; k++) col.push(col[i * csz + k]);
    if (uv) { uv.push(uv[i * 2], uv[i * 2 + 1]); }
    if (sj) for (let k = 0; k < jsz; k++) sj.push(sj[i * jsz + k]);
    if (sw) for (let k = 0; k < jsz; k++) sw.push(sw[i * jsz + k]);
    cl.push(cl[i]);
    return n++;
  };
  const midOut = (a, b, c) => {
    const ax = pos[a * 3], ay = pos[a * 3 + 1], az = pos[a * 3 + 2];
    const bx = pos[b * 3], by = pos[b * 3 + 1], bz = pos[b * 3 + 2];
    const cx = pos[c * 3], cy = pos[c * 3 + 1], cz = pos[c * 3 + 2];
    const ux = bx - ax, uy = by - ay, uz = bz - az, vx = cx - ax, vy = cy - ay, vz = cz - az;
    const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    const mx = (ax + bx + cx) / 3, my = (ay + by + cy) / 3, mz = (az + bz + cz) / 3;
    // soles: want a downward face. otherwise, outward from the spine (y-axis).
    if (my < 0.06) return ny < 0;
    return nx * mx + nz * mz >= 0;
  };
  const addTri = (a, b, c) => { if (midOut(a, b, c)) iv.push(a, b, c); else iv.push(a, c, b); };
  const addQuad = (a, b, c, d) => { addTri(a, b, c); addTri(a, c, d); };
  const weldCanon = () => {
    const map = new Map(), canon = new Int32Array(n);
    for (let i = 0; i < n; i++) { const k = keyOf(i, 4); if (!map.has(k)) map.set(k, i); canon[i] = map.get(k); }
    return canon;
  };
  const boundEdges = (canon) => {
    const cnt = new Map();
    const bump = (a, b) => {
      const A = canon[a], B = canon[b]; if (A === B) return;
      const k = A < B ? A + ',' + B : B + ',' + A;
      cnt.set(k, (cnt.get(k) || 0) + 1);
    };
    for (let t = 0; t < iv.length; t += 3) { bump(iv[t], iv[t + 1]); bump(iv[t + 1], iv[t + 2]); bump(iv[t + 2], iv[t]); }
    const edges = [];
    for (const [k, c] of cnt) if (c === 1) { const p = k.split(','); edges.push([+p[0], +p[1]]); }
    return edges;
  };
  // average normals of coincident verts so lighting doesn't draw a hard seam line
  const mergeSplitNormals = () => {
    const groups = new Map();
    for (let i = 0; i < n; i++) { const k = keyOf(i, 4); let a = groups.get(k); if (!a) groups.set(k, a = []); a.push(i); }
    for (const ids of groups.values()) {
      if (ids.length < 2) continue;
      let nx = 0, ny = 0, nz = 0;
      for (const i of ids) { nx += nor[i * 3]; ny += nor[i * 3 + 1]; nz += nor[i * 3 + 2]; }
      const L = Math.hypot(nx, ny, nz) || 1;
      nx /= L; ny /= L; nz /= L;
      for (const i of ids) { nor[i * 3] = nx; nor[i * 3 + 1] = ny; nor[i * 3 + 2] = nz; }
    }
  };
  mergeSplitNormals();

  // 2-D convex hull in XZ, used for the cuff collar and the sole caps
  const cross = (o, a, b) => (a.x - o.x) * (b.z - o.z) - (a.z - o.z) * (b.x - o.x);
  const hullXZ = (ids) => {
    const pts = ids.map((i) => ({ i, x: pos[i * 3], z: pos[i * 3 + 2] }));
    pts.sort((a, b) => a.x - b.x || a.z - b.z);
    const uniq = [];
    for (const p of pts) {
      const last = uniq[uniq.length - 1];
      if (!last || Math.hypot(p.x - last.x, p.z - last.z) > 1e-5) uniq.push(p);
    }
    if (uniq.length < 3) return uniq;
    const lower = [];
    for (const p of uniq) {
      while (lower.length >= 2 && cross(lower[lower.length - 2], lower[lower.length - 1], p) <= 0) lower.pop();
      lower.push(p);
    }
    const upper = [];
    for (let i = uniq.length - 1; i >= 0; i--) {
      const p = uniq[i];
      while (upper.length >= 2 && cross(upper[upper.length - 2], upper[upper.length - 1], p) <= 0) upper.pop();
      upper.push(p);
    }
    lower.pop(); upper.pop();
    return lower.concat(upper);
  };

  // m70b3: a complete boot collar (full ring), not isolated flaps on open edges.
  // The m70b per-edge lift left long thin quads that read as ankle spikes from below,
  // and leftover boot holes showed the white ice through FrontSide faces.
  {
    // Short cuff only: 12 cm walls read as ankle spikes from below (swim_soles) and as a tab up the calf (land_feet). Gap to the jeans hem is ~2 cm.
    const SCALE = 1.00, LIFT = 0.025;
    for (const side of [1, -1]) {
      let yMax = -1e9;
      for (let i = 0; i < n; i++) if (kn(i) === 'boots' && pos[i * 3] * side > 0 && py(i) > yMax) yMax = py(i);
      if (yMax < 0.05) continue;
      const ids = [];
      for (let i = 0; i < n; i++) if (kn(i) === 'boots' && pos[i * 3] * side > 0 && py(i) > yMax - 0.03) ids.push(i);
      if (ids.length < 6) continue;
      const hull = hullXZ(ids);
      if (hull.length < 5) continue;
      let cx = 0, cz = 0;
      for (const p of hull) { cx += p.x; cz += p.z; }
      cx /= hull.length; cz /= hull.length;
      const up = [];
      for (const p of hull) {
        const x = pos[p.i * 3], y = pos[p.i * 3 + 1], z = pos[p.i * 3 + 2];
        const px = cx + (x - cx) * SCALE, pz = cz + (z - cz) * SCALE;
        const nx = x - cx, nz = z - cz, L = Math.hypot(nx, nz) || 1;
        up.push(addVert(p.i, px, y + LIFT, pz, nx / L * 0.85, 0.15, nz / L * 0.85));
      }
      for (let k = 0; k < hull.length; k++) addQuad(hull[k].i, hull[(k + 1) % hull.length].i, up[(k + 1) % hull.length], up[k]);
    }
  }

  // stitch close open edges (sole rims, jumpsuit panel cracks). hair stays a cap.
  const PAIR_OK = new Set(['jacket,jacket', 'jeans,jeans', 'boots,boots', 'collar,collar', 'detail,detail', 'white,white',
    'jacket,jeans', 'jacket,collar', 'jacket,detail', 'collar,detail', 'detail,white']);   // m70b: do not zipper boots to jeans — the cuff overlap covers that gap; stitching it draped orange flaps over the black boots
  const okPair = (a, b, c, d) => {
    for (const i of [a, b, c, d]) if (kn(i) === 'hair') return false;
    const p = [kn(a), kn(b)].sort().join(',');
    return PAIR_OK.has(p);
  };
  const dist = (i, j) => Math.hypot(pos[i * 3] - pos[j * 3], pos[i * 3 + 1] - pos[j * 3 + 1], pos[i * 3 + 2] - pos[j * 3 + 2]);
  const emid = (e) => [(pos[e[0] * 3] + pos[e[1] * 3]) / 2, (pos[e[0] * 3 + 1] + pos[e[1] * 3 + 1]) / 2, (pos[e[0] * 3 + 2] + pos[e[1] * 3 + 2]) / 2];
  const stitchPass = (maxd) => {
    const edges = boundEdges(weldCanon());
    const used = new Uint8Array(edges.length);
    let nSt = 0;
    for (let i = 0; i < edges.length; i++) {
      if (used[i]) continue;
      const e = edges[i], me = emid(e);
      let best = -1, bd = maxd;
      for (let j = i + 1; j < edges.length; j++) {
        if (used[j]) continue;
        const f = edges[j];
        if (e[0] === f[0] || e[0] === f[1] || e[1] === f[0] || e[1] === f[1]) continue;
        if (!okPair(e[0], e[1], f[0], f[1])) continue;
        const mf = emid(f);
        const d = Math.hypot(me[0] - mf[0], me[1] - mf[1], me[2] - mf[2]);
        if (d < bd && Math.abs(me[1] - mf[1]) < 0.05) { bd = d; best = j; }
      }
      if (best < 0) continue;
      const f = edges[best];
      used[i] = used[best] = 1;
      const a = e[0], b = e[1], c = f[0], d = f[1];
      if (dist(a, d) + dist(b, c) < dist(a, c) + dist(b, d)) addQuad(a, b, c, d);
      else addQuad(a, b, d, c);
      nSt++;
    }
    return nSt;
  };
  // closer cracks first so we don't zipper the wrong partner; then a slightly wider pass for leftover sole rims
  stitchPass(0.018); stitchPass(0.026); stitchPass(0.034);
  // m70b3: one wider boots-friendly pass so leftover shaft/toe holes (which show white ice through FrontSide) close
  stitchPass(0.048);

  // leftover sole openings: fan-cap any still-open boot loop that sits on the ground
  {
    const edges = boundEdges(weldCanon());
    const adj = new Map();
    const addE = (a, b) => { if (!adj.has(a)) adj.set(a, []); adj.get(a).push(b); };
    for (const [a, b] of edges) { addE(a, b); addE(b, a); }
    const seen = new Set();
    for (const start of adj.keys()) {
      if (seen.has(start)) continue;
      const loop = [start]; seen.add(start);
      let prev = -1, cur = start;
      for (let guard = 0; guard < 80; guard++) {
        const nxts = (adj.get(cur) || []).filter((q) => q !== prev);
        const fresh = nxts.filter((q) => !seen.has(q));
        if (!fresh.length) break;
        prev = cur; cur = fresh[0]; loop.push(cur); seen.add(cur);
        if (cur === start) break;
      }
      if (loop.length < 3) continue;
      const closed = (adj.get(loop[loop.length - 1]) || []).includes(loop[0]);
      if (!closed) continue;
      let sy = 0, boots = 0;
      for (const i of loop) { sy += py(i); if (kn(i) === 'boots') boots++; }
      if (boots < loop.length * 0.8 || sy / loop.length > 0.10) continue;   // m70b3: cap mid-boot holes too, not only the sole
      // cap centre: slightly below the rim, boot-coloured, averaged weights
      const i0 = loop[0];
      let cx = 0, cy = 0, cz = 0;
      for (const i of loop) { cx += pos[i * 3]; cy += pos[i * 3 + 1]; cz += pos[i * 3 + 2]; }
      const m = loop.length;
      const mid = addVert(i0, cx / m, cy / m - 0.004, cz / m, 0, -1, 0);
      for (let k = 0; k < m; k++) addTri(mid, loop[k], loop[(k + 1) % m]);
    }
  }

  // m70b3: cap leftover open boot polylines (stitch skipped adjacent edges, so
  // 2–4 vert cracks at the toe and cuff stayed open and showed white ice).
  for (let pass = 0; pass < 2; pass++) {
    const edges = boundEdges(weldCanon()).filter(([a, b]) => kn(a) === 'boots' && kn(b) === 'boots' && (py(a) + py(b)) / 2 < 0.12);
    const adj = new Map();
    const addE = (a, b) => { if (!adj.has(a)) adj.set(a, []); adj.get(a).push(b); };
    for (const [a, b] of edges) { addE(a, b); addE(b, a); }
    const seen = new Set();
    for (const start of adj.keys()) {
      if (seen.has(start)) continue;
      const comp = [start]; seen.add(start);
      for (let i = 0; i < comp.length; i++) for (const q of (adj.get(comp[i]) || [])) if (!seen.has(q)) { seen.add(q); comp.push(q); }
      const ends = comp.filter((i) => (adj.get(i) || []).length === 1);
      if (ends.length < 1 || comp.length < 2) continue;
      const path = [ends[0]];
      let prev = -1, cur = ends[0];
      for (let g = 0; g < 40; g++) {
        const nxts = (adj.get(cur) || []).filter((q) => q !== prev);
        if (!nxts.length) break;
        prev = cur; cur = nxts[0]; path.push(cur);
      }
      if (path.length < 2) continue;
      let cx = 0, cy = 0, cz = 0;
      for (const i of path) { cx += pos[i * 3]; cy += pos[i * 3 + 1]; cz += pos[i * 3 + 2]; }
      const m = path.length; cx /= m; cy /= m; cz /= m;
      // pull the fan centre slightly inside the foot so it doesn't weld to an existing rim vert
      const side = pos[path[0] * 3] >= 0 ? 1 : -1;
      let ax = 0, az = 0, ac = 0;
      for (let i = 0; i < n; i++) if (kn(i) === 'boots' && py(i) < 0.04 && pos[i * 3] * side > 0) { ax += pos[i * 3]; az += pos[i * 3 + 2]; ac++; }
      if (ac) { ax /= ac; az /= ac; cx += (ax - cx) * 0.2; cz += (az - cz) * 0.2; }
      const mid = addVert(path[0], cx, cy - 0.001, cz, 0, 0, 0);
      for (let k = 0; k < path.length - 1; k++) addTri(mid, path[k], path[k + 1]);
      addTri(mid, path[m - 1], path[0]);
    }
  }

  // m70b4: the ankle where the jeans hem meets the boot top kept 6 original open edges (3 per ankle, y≈0.13–0.20). They are the white
  // triangle at the top of the near boot on land_walk. Cap each remaining jeans/boots polyline with a fan whose centre sits just inside the leg.
  for (let pass = 0; pass < 2; pass++) {
    const edges = boundEdges(weldCanon()).filter(([a, b]) => { const y = (py(a) + py(b)) / 2; const ka = kn(a), kb = kn(b); return y > 0.10 && y < 0.26 && (ka === 'boots' || ka === 'jeans') && (kb === 'boots' || kb === 'jeans'); });
    const adj = new Map();
    const addE = (a, b) => { if (!adj.has(a)) adj.set(a, []); adj.get(a).push(b); };
    for (const [a, b] of edges) { addE(a, b); addE(b, a); }
    const seen = new Set();
    for (const start of adj.keys()) {
      if (seen.has(start)) continue;
      const comp = [start]; seen.add(start);
      for (let i = 0; i < comp.length; i++) for (const q of (adj.get(comp[i]) || [])) if (!seen.has(q)) { seen.add(q); comp.push(q); }
      const ends = comp.filter((i) => (adj.get(i) || []).length === 1);
      if (ends.length < 1 || comp.length < 2) continue;
      const path = [ends[0]];
      let prev = -1, cur = ends[0];
      for (let g = 0; g < 40; g++) { const nxts = (adj.get(cur) || []).filter((q) => q !== prev); if (!nxts.length) break; prev = cur; cur = nxts[0]; path.push(cur); }
      if (path.length < 2) continue;
      let cx = 0, cy = 0, cz = 0;
      for (const i of path) { cx += pos[i * 3]; cy += pos[i * 3 + 1]; cz += pos[i * 3 + 2]; }
      const m = path.length; cx /= m; cy /= m; cz /= m;
      const side = pos[path[0] * 3] >= 0 ? 1 : -1;
      let ax = 0, az = 0, ac = 0;
      for (let i = 0; i < n; i++) if (kn(i) === 'boots' && py(i) > 0.08 && py(i) < 0.13 && pos[i * 3] * side > 0) { ax += pos[i * 3]; az += pos[i * 3 + 2]; ac++; }
      if (ac) { ax /= ac; az /= ac; cx += (ax - cx) * 0.35; cz += (az - cz) * 0.35; }
      const bootIdx = path.find((i) => kn(i) === 'boots') ?? path[0];
      const mid = addVert(bootIdx, cx, cy, cz, 0, 0, 0);
      for (let k = 0; k < path.length - 1; k++) addTri(mid, path[k], path[k + 1]);
      addTri(mid, path[m - 1], path[0]);
    }
  }

  // m70b3: no extra convex-hull sole disc. The m70b2 hull fan (and the m70b 12-gon)
  // added a new open rim or hull-chords; loop caps + polyline caps close real sole holes
  // without a detached plate, pancake, or flipper.

  // m70b4: boots are double-sided by duplication. Several small stitch/cap triangles on the inner foot are wound away from the camera, so FrontSide
  // culls them and the white ice shows through as the last glints/wedges. A reversed copy of every all-boot triangle (same verts, same skinning)
  // fills those without DoubleSide on the whole suit (the head interiors are pale and must stay culled).
  { const nT = iv.length; for (let q = 0; q < nT; q += 3) { const a = iv[q], b = iv[q + 1], c = iv[q + 2]; if (kn(a) === 'boots' && kn(b) === 'boots' && kn(c) === 'boots') iv.push(a, c, b); } }

  mergeSplitNormals();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, csz));
  if (uv) g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  if (sj) g.setAttribute('skinIndex', new THREE.BufferAttribute(new (jA.array.constructor)(sj), jsz));
  if (sw) g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(sw, jsz));
  g.setIndex(iv);
  return g;
}

// stencil: orange spray-stencil number with bridges + overspray, transparent background
const _stc = new Map();
function stencilTex(num, big = true) { const k = num + big; if (_stc.has(k)) return _stc.get(k);
  const t = ctex(256, 128, (g, w, h) => { g.clearRect(0, 0, w, h); g.textAlign = 'center'; g.textBaseline = 'middle';
    const draw = (txt, y, px) => { g.font = `bold ${px}px "Courier New", monospace`; g.fillStyle = 'rgba(0,0,0,0.55)'; g.fillText(txt, w / 2 + 1, y + 1); g.fillStyle = '#0a0a0a'; g.fillText(txt, w / 2, y); };
    if (big) { draw('S.C.C.', 28, 36); draw(num, 86, 70); } else { draw(num, 64, 78); }   // m62b: bigger, near-black, readable on orange
    g.globalCompositeOperation = 'destination-out'; g.fillStyle = '#000';
    for (let x = 28; x < w; x += 36) g.fillRect(x, big ? 64 : 42, 1, big ? 40 : 46);   // thin stencil bridges only
    for (let i = 0; i < 40; i++) g.fillRect(rnd() * w, rnd() * h, 1, 1); });
  _stc.set(k, t); return t; }

// ---------- bone attachments in rest pose (model space: +z front, +y up; npc.js convention) ----------
function rig(root) { let sm = null; const bones = {}; root.traverse(o => { if (o.isSkinnedMesh && !sm) sm = o; if (o.isBone) bones[o.name] = o; }); return { sm, bones }; }
function attachRest(root, bone, obj, p, rot) {
  root.updateMatrixWorld(true); const inv = new THREE.Matrix4().copy(root.matrixWorld).invert(), bm = new THREE.Matrix4().multiplyMatrices(inv, bone.matrixWorld);
  const pos = new THREE.Vector3(), q = new THREE.Quaternion(), s = new THREE.Vector3(); bm.decompose(pos, q, s);
  const local = new THREE.Vector3(...p).applyMatrix4(bm.clone().invert());
  obj.position.copy(local); obj.quaternion.copy(q).invert(); if (rot) obj.quaternion.multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(...rot)));
  obj.scale.set(1 / s.x, 1 / s.y, 1 / s.z); bone.add(obj); obj.traverse(m => { if (m.isMesh) m.frustumCulled = false; }); return obj; }
const decalM = new Map();
function decal(num, big) { const k = num + big; if (!decalM.has(k)) decalM.set(k, psxMaterial({ map: stencilTex(num, big), alphaTest: 0.35, side: THREE.DoubleSide })); return decalM.get(k); }
// number across the shoulders (back) + a small chest tag. restPose: the root must be in bind pose when this runs.
function numberInmate(root, num) { const { bones } = rig(root), sp = bones.spine_03; if (!sp) return;
  attachRest(root, sp, new THREE.Mesh(new THREE.PlaneGeometry(0.50, 0.24), decal(num, true)), [0, 1.40, -0.162], [0, Math.PI, 0]);   // m62b: bigger back stencil
  attachRest(root, sp, new THREE.Mesh(new THREE.PlaneGeometry(0.24, 0.12), decal(num, false)), [0.08, 1.36, 0.138]); }
// original riot-cop guard: helmet + gas mask with amber lenses + duster + shoulder plates + armband + stunstick
const GM = {}; const gm = () => GM.k ||= { dark: psxMaterial({ tint: 0x1c1f1c }), coat: psxMaterial({ tint: 0x26281f }), plate: psxMaterial({ tint: 0x33362f }), rubber: psxMaterial({ tint: 0x121412 }),
  lens: basic(0xffb030), tip: basic(0x9fd8ff), band: psxMaterial({ map: ctex(128, 32, (g, w, h) => { g.fillStyle = '#c8a020'; g.fillRect(0, 0, w, h); g.fillStyle = '#141414'; g.font = 'bold 20px Questrial, sans-serif'; g.textAlign = 'center'; g.fillText('CORRECTIONS', w / 2, 23); }) }) };
function outfitGuard(root) { const { bones } = rig(root), M = gm(), H = bones.Head, P = bones.pelvis, S3 = bones.spine_03;
  const helm = new THREE.Mesh(new THREE.SphereGeometry(0.135, 9, 6, 0, Math.PI * 2, 0, Math.PI * 0.55), M.dark); helm.scale.set(1, 0.95, 1.12); attachRest(root, H, helm, [0, 1.70, 0.0]);
  attachRest(root, H, new THREE.Mesh(new THREE.BoxGeometry(0.27, 0.025, 0.05), M.dark), [0, 1.735, 0.125]);   // brow ridge
  attachRest(root, H, new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.15, 0.1), M.rubber), [0, 1.62, 0.085]);   // mask
  for (const s of [-1, 1]) { attachRest(root, H, new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.02, 10).rotateX(Math.PI / 2), M.dark), [s * 0.045, 1.66, 0.14]);
    attachRest(root, H, new THREE.Mesh(new THREE.CircleGeometry(0.024, 10), M.lens), [s * 0.045, 1.66, 0.151]); }
  attachRest(root, H, new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.04, 0.07, 8).rotateX(Math.PI / 2), M.plate), [0, 1.575, 0.15]);   // filter snout
  attachRest(root, H, new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.08, 8).rotateZ(Math.PI / 2.4), M.dark), [0.085, 1.56, 0.09]);   // side canister
  // long duster: open 8-sided skirt from the hips to mid-shin + collar
  attachRest(root, P, new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.33, 0.72, 8, 1, true), M.coat), [0, 0.62, -0.01]);
  attachRest(root, S3, new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.17, 0.12, 8, 1, true), M.coat), [0, 1.47, -0.01]);
  for (const [b, x] of [[bones.upperarm_l, 0.21], [bones.upperarm_r, -0.21]]) if (b) attachRest(root, b, new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.06, 0.2), M.plate), [x, 1.47, 0]);
  if (bones.upperarm_l) attachRest(root, bones.upperarm_l, new THREE.Mesh(new THREE.CylinderGeometry(0.058, 0.058, 0.07, 8, 1, true).rotateZ(Math.PI / 2), M.band), [0.33, 1.42, 0]);
  attachRest(root, S3, new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.3, 0.27), M.plate), [0, 1.3, 0.0]);   // vest
  // stunstick in the right hand (T-pose hand at x ≈ -0.72): grip + shaft + glowing tip, pointing forward
  const st = new THREE.Group(); st.add(new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.56, 6).rotateX(Math.PI / 2).translate(0, 0, 0.22), M.rubber));
  st.add(new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, 0.06, 6).rotateX(Math.PI / 2).translate(0, 0, 0.5), M.tip));
  if (bones.hand_r) attachRest(root, bones.hand_r, st, [-0.73, 1.43, 0.02]);
  return st; }

// ---------- actors: clones of the player's own rig (shared painted geometry per palette) ----------
const _geoCache = new Map();
function actor(player, palKey, pal, opts = {}) {
  const root = SkeletonUtils.clone(BASEMODEL); const { sm } = rig(root); root.traverse(o => { if (/skateboard/i.test(o.name)) o.visible = false; });   // no carried board on inmates/guards
  let g = pal ? _geoCache.get(palKey) : BASEGEO; if (!g) { g = paintGeo(pal); _geoCache.set(palKey, g); } sm.geometry = g; sm.material = pal ? suitMat() : (player.__pmat || sm.material); sm.frustumCulled = false;   // m62b
  sm.skeleton.pose(); root.updateMatrixWorld(true);
  const grp = new THREE.Group(); root.rotation.y = Math.PI / 2; grp.add(root);
  const mixer = new THREE.AnimationMixer(root), clip = (n) => player.actions[n]?.getClip();
  const A = { grp, root, mixer, act: null, play(n, opt = {}) { const c = clip(n); if (!c) return null; const a = mixer.clipAction(c); a.reset(); if (opt.once) { a.setLoop(THREE.LoopOnce); a.clampWhenFinished = true; } a.timeScale = opt.speed ?? 1; a.play(); if (A.act && A.act !== a) A.act.stop(); A.act = a; if (opt.at != null) { a.time = opt.at; } mixer.update(0); return a; } };
  if (opts.number) numberInmate(root, opts.number); if (opts.guard) A.stick = outfitGuard(root);
  return A; }
let BASEMODEL = null;

// ---------- the bus (Saskatchewan Corrections transfer coach, 2000s high-floor) ----------
// local frame: +x forward (length 12 m), +y up, +z = right side. origin: centre of the footprint at road level.
export const BUS = { L: 12.0, W: 2.5, H0: 0.48, H1: 3.15 };
function busTextures(wreck, lit) {
  const side = (right) => ctex(1024, 256, (g, w, h) => { const sy = (m) => h - (m - BUS.H0) / (BUS.H1 - BUS.H0) * h;   // metres → px
    g.fillStyle = wreck ? '#c9c6bc' : '#e8e6de'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#1e4a32'; g.fillRect(0, sy(1.18), w, sy(1.0) - sy(1.18));   // green stripe
    g.fillStyle = '#2a2c2e'; g.fillRect(0, sy(0.78), w, sy(0.48) - sy(0.78));   // dark skirt
    // windows: barred, smaller than a city bus (front at the right end of the texture for the right side)
    const wy0 = sy(2.62), wy1 = sy(1.62); for (let i = 0; i < 7; i++) { let x = 120 + i * 118; if (right && i === 0) continue; if (!right) x = w - x - 96;
      g.fillStyle = lit ? '#3a3220' : '#101418'; g.fillRect(x, wy0, 96, wy1 - wy0); if (lit) { g.fillStyle = 'rgba(255,214,140,0.55)'; g.fillRect(x + 6, wy0 + 6, 84, 18); }
      g.strokeStyle = '#8a8e90'; g.lineWidth = 3; for (let k = 0; k <= 96; k += 12) { g.beginPath(); g.moveTo(x + k, wy0); g.lineTo(x + k, wy1); g.stroke(); } g.lineWidth = 2; g.beginPath(); g.moveTo(x, (wy0 + wy1) / 2); g.lineTo(x + 96, (wy0 + wy1) / 2); g.stroke();
      g.strokeStyle = '#555'; g.lineWidth = 4; g.strokeRect(x, wy0, 96, wy1 - wy0);
      if (wreck && rnd() < 0.5) { g.fillStyle = '#05070a'; g.beginPath(); g.moveTo(x + 10 + rnd() * 30, wy0 + 4); for (let k = 0; k < 6; k++) g.lineTo(x + rnd() * 96, wy0 + rnd() * (wy1 - wy0)); g.fill(); } }
    if (right) { const dx = w - 118; g.fillStyle = '#20262a'; g.fillRect(dx, sy(2.75), 70, sy(0.62) - sy(2.75)); g.strokeStyle = '#6a6e70'; g.lineWidth = 3; g.strokeRect(dx, sy(2.75), 70, sy(0.62) - sy(2.75)); g.beginPath(); g.moveTo(dx + 35, sy(2.75)); g.lineTo(dx + 35, sy(0.62)); g.stroke(); }
    const paintWord = () => { g.fillStyle = '#141414'; g.textAlign = 'center'; g.font = 'bold 50px Questrial, Arial, sans-serif'; g.fillText('CORRECTIONS', w * 0.5, sy(1.32));
      g.font = 'bold 18px Questrial, Arial, sans-serif'; g.fillText('SASKATCHEWAN CORRECTIONS & PUBLIC SAFETY', w * 0.5, sy(0.86) + 4);
      g.font = 'bold 22px Questrial, Arial, sans-serif'; g.fillText('CT-07', right ? 60 : w - 60, sy(1.32)); };
    if (!right) { g.save(); g.translate(w, 0); g.scale(-1, 1); paintWord(); g.restore(); } else paintWord();   // m62b: left face UVs are mirrored
    if (wreck) { for (let i = 0; i < 90; i++) { g.fillStyle = `rgba(${60 + rnd() * 40},${50 + rnd() * 30},${30 + rnd() * 20},${0.08 + rnd() * 0.2})`; const x = rnd() * w; g.fillRect(x, sy(1.4 + rnd() * 1.6), 2 + rnd() * 6, 20 + rnd() * 80); }   // rust/silt streaks
      g.fillStyle = 'rgba(40,46,40,0.55)'; g.fillRect(0, sy(0.9), w, sy(0.48) - sy(0.9)); for (let i = 0; i < 25; i++) { g.fillStyle = 'rgba(20,20,20,0.5)'; g.beginPath(); g.ellipse(rnd() * w, rnd() * h, 6 + rnd() * 30, 3 + rnd() * 9, rnd(), 0, 7); g.fill(); } } });
  const front = ctex(256, 256, (g, w, h) => { g.fillStyle = wreck ? '#c9c6bc' : '#e8e6de'; g.fillRect(0, 0, w, h); g.fillStyle = wreck ? '#06080a' : (lit ? '#1a2026' : '#141a20'); g.fillRect(14, 30, w - 28, 110);
    g.strokeStyle = '#2a2a2a'; g.lineWidth = 6; g.beginPath(); g.moveTo(w / 2, 30); g.lineTo(w / 2, 140); g.stroke(); g.fillStyle = '#111'; g.fillRect(30, 6, w - 60, 20); g.fillStyle = lit ? '#f0b040' : '#3a2a10'; g.font = 'bold 15px monospace'; g.textAlign = 'center'; g.fillText('NOT IN SERVICE', w / 2, 21);
    g.fillStyle = '#1e4a32'; g.fillRect(0, 150, w, 16); g.fillStyle = '#2a2c2e'; g.fillRect(0, 205, w, 51); g.fillStyle = '#3a3c3e'; for (let y = 172; y < 200; y += 6) g.fillRect(70, y, 116, 3);
    for (const x of [12, w - 52]) { g.fillStyle = lit ? '#fff6d8' : '#8a8a80'; g.fillRect(x, 174, 40, 22); }
    if (wreck) { g.fillStyle = '#c8d0d8'; for (let i = 0; i < 9; i++) { g.save(); g.translate(30 + rnd() * 190, 40 + rnd() * 90); g.rotate(rnd() * 6); g.fillRect(0, 0, 40 + rnd() * 60, 1); g.restore(); } } });
  const rear = ctex(256, 256, (g, w, h) => { g.fillStyle = wreck ? '#c9c6bc' : '#e8e6de'; g.fillRect(0, 0, w, h); g.fillStyle = '#20262a'; g.fillRect(78, 16, 100, 200); g.fillStyle = lit ? '#2a2418' : '#0c1014'; g.fillRect(92, 30, 72, 60);
    g.strokeStyle = '#8a8e90'; g.lineWidth = 3; for (let x = 92; x <= 164; x += 12) { g.beginPath(); g.moveTo(x, 30); g.lineTo(x, 90); g.stroke(); } g.fillStyle = '#e8e6de'; g.font = 'bold 13px Questrial, Arial'; g.textAlign = 'center'; g.fillText('EMERGENCY EXIT', 128, 120);
    g.fillStyle = '#1e4a32'; g.fillRect(0, 150, 78, 16); g.fillRect(178, 150, 78, 16); for (const x of [16, w - 48]) { g.fillStyle = lit ? '#e0281c' : '#5a1810'; g.fillRect(x, 176, 32, 30); }
    g.fillStyle = '#141414'; g.font = 'bold 12px Questrial, Arial'; g.fillText('CORRECTIONS VEHICLE — DO NOT FOLLOW CLOSELY', 128, 238); });
  return { L: side(false), R: side(true), F: front, B: rear };
}
export function makeBus({ wreck = false, lit = false } = {}) {
  const T = busTextures(wreck, lit), { L, W, H0, H1 } = BUS, g = new THREE.Group(); g.name = wreck ? 'prison-bus-wreck' : 'prison-bus';
  const roofM = psxMaterial({ tint: wreck ? 0x9a9890 : 0xd8d6ce }), under = psxMaterial({ tint: 0x1a1a1a });
  const mats = [psxMaterial({ map: T.F }), psxMaterial({ map: T.B }), roofM, under, psxMaterial({ map: T.R }), psxMaterial({ map: T.L })];
  const body = new THREE.Mesh(new THREE.BoxGeometry(L, H1 - H0, W), mats); body.position.y = (H0 + H1) / 2; g.add(body);
  const box = (sx, sy, sz, m, x, y, z) => { const b = new THREE.Mesh(new THREE.BoxGeometry(sx, sy, sz), m); b.position.set(x, y, z); g.add(b); return b; };
  box(L * 0.92, 0.08, W - 0.3, roofM, 0, H1 + 0.04, 0); box(0.9, 0.12, 0.9, roofM, -2.5, H1 + 0.1, 0); box(0.9, 0.12, 0.9, roofM, 2.0, H1 + 0.1, 0);   // roof cap + hatches
  box(0.2, 0.32, W + 0.06, under, L / 2 + 0.06, 0.62, 0); box(0.2, 0.32, W + 0.06, under, -L / 2 - 0.06, 0.62, 0);   // bumpers
  const tyre = psxMaterial({ tint: 0x161616 }), hub = psxMaterial({ tint: 0x8a8a84 }), wg = new THREE.CylinderGeometry(0.5, 0.5, 0.3, 10).rotateX(Math.PI / 2), hg = new THREE.CylinderGeometry(0.22, 0.22, 0.32, 8).rotateX(Math.PI / 2);
  for (const x of [L / 2 - 2.3, -L / 2 + 2.6]) for (const s of [-1, 1]) { const w1 = new THREE.Mesh(wg, tyre); w1.position.set(x, 0.5, s * (W / 2 - 0.12)); g.add(w1); const h1 = new THREE.Mesh(hg, hub); h1.position.copy(w1.position); g.add(h1); }
  box(L - 1.2, 0.3, W - 0.5, under, 0, 0.45, 0);   // chassis
  if (lit) { const hl = basic(0xfff2c8); for (const s of [-1, 1]) box(0.04, 0.18, 0.3, hl, L / 2 + 0.03, 0.85, s * 0.95); const tl = basic(0xff2a1a); for (const s of [-1, 1]) box(0.04, 0.24, 0.22, tl, -L / 2 - 0.03, 0.92, s * 1.05); }
  g.traverse(m => { if (m.isMesh) m.frustumCulled = true; }); return g;
}

// ---------- bridge sampler (raw S.bridges truss1907 points; deck top = point z, the same as world.js' walkable deck) ----------
function bridge(S) { const tb = S.bridges.find(b => b.k === 'truss1907'); if (!tb) return null; const P = tb.pts; const cum = [0]; for (let i = 1; i < P.length; i++) cum.push(cum[i - 1] + Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]));
  const BL = cum[cum.length - 1]; const at = (d) => { d = Math.max(0, Math.min(BL, d)); let i = 1; while (i < P.length - 1 && cum[i] < d) i++; const t = (d - cum[i - 1]) / (cum[i] - cum[i - 1] || 1), a = P[i - 1], b = P[i]; return { x: a[0] + (b[0] - a[0]) * t, y: a[1] + (b[1] - a[1]) * t, z: a[2] + (b[2] - a[2]) * t, a: Math.atan2(b[1] - a[1], b[0] - a[0]) }; };
  const c0 = BL / 4, cm = BL / 2, c1 = BL * 3 / 4; let i = 1; while (i < cum.length - 1 && cum[i] < cm) i++; const zc = P[i][2], PADZ = 0.38;
  const ramp = (d) => d <= c0 ? 0 : -(zc - PADZ - 0.05) * (Math.min(d, cm) - c0) / (cm - c0);
  return { tb, BL, at, c0, cm, c1, zc, PADZ, ramp, theta: Math.atan2(zc - PADZ - 0.05, cm - c0), pad: tb.__pad }; }
// the wreck: east (downstream) of the sheared pier pad, on its right side, nose a little north-east, top side ~1.4 m above the river
function wreckPose(B) { const m = B.at(B.cm), a = m.a, ca = Math.cos(a), sa = Math.sin(a), nx = -sa, ny = ca;   // n = left of the span (west)
  const u = 2.6, v = -9.4; return { x: m.x + ca * u + nx * v, y: m.y + sa * u + ny * v, z: 0.05, yaw: a - 0.32, roll: Math.PI / 2 - 0.06, pitch: 0.05, a, u, v }; }

// ---------- the temporary intact middle spans (intro only) ----------
function intactSpans(B) { const M = psxMaterial({ tint: 0x6e7672 }), D = psxMaterial({ tint: 0x6a6862 });
  const mk = (d0, d1, pivotD) => { const grp = new THREE.Group(), piv = B.at(pivotD), geos = [], dgeos = []; const L = d1 - d0, n = Math.ceil(L / 4);
    const loc = (d, v, h) => { const p = B.at(d); const dx = p.x - piv.x, dy = p.y - piv.y, ca = Math.cos(piv.a), sa = Math.sin(piv.a); return new THREE.Vector3(dx * ca + dy * sa, p.z - piv.z + h, -(-dx * sa + dy * ca + v)); };
    const beam = (A, C, t, arr = geos) => { const len = A.distanceTo(C), gg = new THREE.BoxGeometry(t, t, len); gg.lookAt?.(new THREE.Vector3()); const m = new THREE.Matrix4().lookAt(A, C, new THREE.Vector3(0, 1, 0)); gg.applyMatrix4(m); gg.translate((A.x + C.x) / 2, (A.y + C.y) / 2, (A.z + C.z) / 2); arr.push(gg); };
    for (let k = 0; k < n; k++) { const da = d0 + L * k / n, db = d0 + L * (k + 1) / n; beam(loc(da, 0, -0.25), loc(db, 0, -0.25), 0.01, []); const A = loc(da, 0, -0.25), C = loc(db, 0, -0.25); const gg = new THREE.BoxGeometry(A.distanceTo(C) + 0.05, 0.5, 8); gg.rotateY(Math.atan2(-(C.z - A.z), C.x - A.x)); gg.rotateZ(0); gg.translate((A.x + C.x) / 2, (A.y + C.y) / 2, (A.z + C.z) / 2); dgeos.push(gg); }
    const hgt = (d) => 5.2 + 2.6 * Math.sin(Math.PI * (d - d0) / L);
    for (const s of [-4, 4]) { for (let k = 0; k < n; k++) { const da = d0 + L * k / n, db = d0 + L * (k + 1) / n; beam(loc(da, s, hgt(da)), loc(db, s, hgt(db)), 0.42); beam(loc(da, s, 0.1), loc(db, s, 0.1), 0.38); beam(loc(da, s, 0.1), loc(da, s, hgt(da)), 0.26); beam(k % 2 ? loc(da, s, 0.1) : loc(da, s, hgt(da)), k % 2 ? loc(db, s, hgt(db)) : loc(db, s, 0.1), 0.2); } }
    for (let k = 0; k <= n; k += 2) { const d = d0 + L * k / n; beam(loc(d, -4, hgt(d)), loc(d, 4, hgt(d)), 0.2); }
    grp.add(new THREE.Mesh(mergeGeometries(geos), M)); grp.add(new THREE.Mesh(mergeGeometries(dgeos), D));
    grp.position.copy(V(piv.x, piv.y, piv.z)); grp.rotation.order = 'YZX'; grp.rotation.y = piv.a; grp.traverse(m => { if (m.isMesh) m.frustumCulled = false; }); return grp; };
  return { south: mk(B.c0, B.cm, B.c0), north: mk(B.cm, B.c1, B.c1) }; }

// ---------- FX: fire / smoke sprites, debris, splash ----------
let _fx = null; const fxTex = () => _fx ||= { fire: ctex(64, 64, (g) => { const r = g.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, 'rgba(255,250,220,1)'); r.addColorStop(0.25, 'rgba(255,190,80,0.95)'); r.addColorStop(0.6, 'rgba(230,80,20,0.5)'); r.addColorStop(1, 'rgba(120,20,0,0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64); }),
  smoke: ctex(64, 64, (g) => { const r = g.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, 'rgba(70,66,62,0.9)'); r.addColorStop(0.6, 'rgba(50,48,46,0.55)'); r.addColorStop(1, 'rgba(40,40,40,0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64); }),
  foam: ctex(64, 64, (g) => { const r = g.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, 'rgba(235,242,250,0.95)'); r.addColorStop(1, 'rgba(200,215,230,0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64); }) };

// ---------- audio (own context, only while the intro runs) ----------
function audio() { let ac = null; try { ac = new (window.AudioContext || window.webkitAudioContext)(); } catch { return { boom() {}, splash() {}, hum() {}, stop() {}, skid() {} }; }
  const out = mixBus(ac, 'sfx'); const noise = (sec, pow) => { const n = ac.sampleRate * sec, b = ac.createBuffer(1, n, ac.sampleRate), d = b.getChannelData(0); for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, pow); const s = ac.createBufferSource(); s.buffer = b; return s; };
  let humO = null; return {
    hum(on) { if (on && !humO) { const o = ac.createOscillator(), f = ac.createBiquadFilter(), g = ac.createGain(); o.type = 'sawtooth'; o.frequency.value = 46; f.type = 'lowpass'; f.frequency.value = 220; g.gain.value = 0.05; o.connect(f); f.connect(g); g.connect(out); o.start(); humO = { o, g }; } else if (!on && humO) { humO.g.gain.setTargetAtTime(0, ac.currentTime, 0.1); humO.o.stop(ac.currentTime + 0.5); humO = null; } },
    boom() { const t = ac.currentTime, s = noise(3.2, 2.2), f = ac.createBiquadFilter(), g = ac.createGain(); f.type = 'lowpass'; f.frequency.setValueAtTime(1800, t); f.frequency.exponentialRampToValueAtTime(90, t + 2.5); g.gain.value = 0.9; s.connect(f); f.connect(g); g.connect(out); s.start(t);
      const o = ac.createOscillator(), og = ac.createGain(); o.frequency.setValueAtTime(70, t); o.frequency.exponentialRampToValueAtTime(28, t + 1.6); og.gain.setValueAtTime(0.6, t); og.gain.exponentialRampToValueAtTime(0.001, t + 1.8); o.connect(og); og.connect(out); o.start(t); o.stop(t + 1.9); },
    skid() { const t = ac.currentTime, s = noise(1.6, 0.6), f = ac.createBiquadFilter(), g = ac.createGain(); f.type = 'bandpass'; f.frequency.value = 1300; f.Q.value = 4; g.gain.value = 0.12; s.connect(f); f.connect(g); g.connect(out); s.start(t); },
    splash() { const t = ac.currentTime, s = noise(1.8, 1.8), f = ac.createBiquadFilter(), g = ac.createGain(); f.type = 'bandpass'; f.Q.value = 0.7; f.frequency.setValueAtTime(2200, t); f.frequency.exponentialRampToValueAtTime(180, t + 1.6); g.gain.value = 0.7; s.connect(f); f.connect(g); g.connect(out); s.start(t); },
    stop() { this.hum(false); setTimeout(() => ac.close().catch(() => {}), 1500); } }; }

// =====================================================================================================================================
export function installPrisoner({ scene, S, ground, col, player, life, DAY, PSX, camera, cam, MS }) {
  const API = { PRISON, active: false };
  window.__PRISON = API;
  // ----- outfit the protagonist (rest pose for attachments; the mixer re-poses next frame) -----
  const { sm: psm } = rig(player.model);
  BASEMODEL = SkeletonUtils.clone(player.model); { const r = rig(BASEMODEL); r.sm.skeleton.pose(); BASEGEO = sealInmateGeo(r.sm.geometry.clone()); BASECL = clusterOf(BASEGEO.attributes.color); }   // m70b: close boot/suit seams
  player.__pmat = psm.material;
  if (PRISON.on) { psm.geometry = paintGeo(PAL.inmate()); psm.material = suitMat(); psm.skeleton.pose(); player.model.updateMatrixWorld(true); numberInmate(player.model, PRISON.number); }
  else { return API; }
  const B = bridge(S); if (!B) return API;
  // ----- persistent wreck -----
  const WP = wreckPose(B), bus = makeBus({ wreck: true }); bus.rotation.order = 'YZX';
  const placeBus = (x, y, z, yaw, pitch, roll) => { bus.position.copy(V(x, y, z)); bus.rotation.set(roll, yaw, pitch); };
  placeBus(WP.x, WP.y, WP.z, WP.yaw, WP.pitch, WP.roll); scene.add(bus);
  if (PSX.uniforms.uOpenA) { const [ox, oy] = PRISON.spawn; PSX.uniforms.uOpenA.value.set(WP.x, WP.y, 40, 1); PSX.uniforms.uOpenB.value.set(ox - 36, oy + 8, 30, 1); }   // m62b: dark open water at the wreck and toward the wash-up bank
  // walkable top side (the bus's left side, facing the sky) + its flanks as solid steel, and a slab of the fallen deck as a step from the pad
  { const top = WP.z + BUS.W / 2 + 0.02, len = BUS.L, wid = BUS.H1 - BUS.H0;   // lying on its side: footprint = length × body height
    const ca = Math.cos(WP.yaw), sa = Math.sin(WP.yaw), off = (BUS.H0 + BUS.H1) / 2 * Math.sin(WP.roll);   // q3: local +z (where the body centre swings to) is the heading's right side   // body centre shifts to the right (roof side) as it lies down
    const cx = WP.x + sa * off, cy = WP.y - ca * off;   // right of heading = (sin, -cos)
    API.wreck = { x: cx, y: cy, a: WP.yaw, len, wid, top, z: WP.z, interior: { x: cx, y: cy, a: WP.yaw, len: len - 0.6, wid: wid - 0.5, zMin: top - BUS.W + 0.2, zMax: top - 0.15 } };
    col.addBox(cx, cy, len, wid, WP.yaw, { zTop: top, kind: 'car' }); col.addPlatform(boxPlatform(cx, cy, len - 0.2, wid - 0.15, WP.yaw, top));
    // the step: a broken deck slab between the pad's east edge and the bus (pad top 0.38 → slab 0.95 → bus side ~1.3)
    const m = B.at(B.cm), na = m.a, nx = -Math.sin(na), ny = Math.cos(na), su = -1.0, sv = -11.2, sx = m.x + Math.cos(na) * su + nx * sv, sy = m.y + Math.sin(na) * su + ny * sv;   // m62b: further east, off the swordsman's purple clown-head pool on the pad
    const slab = new THREE.Mesh(new THREE.BoxGeometry(3.0, 1.6, 2.2), psxMaterial({ tint: 0x8a867c })); slab.position.copy(V(sx, sy, 0.95 - 0.8)); slab.rotation.order = 'YXZ'; slab.rotation.set(0.05, na + 0.2, 0.04); scene.add(slab);
    for (let i = 0; i < 2; i++) { const rb = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.22, 3.2 + i), psxMaterial({ tint: 0x3a3430 })); rb.position.copy(V(sx + 0.6 * i, sy + 0.4, 0.95 + 0.06 + i * 0.05)); rb.rotation.set(0.1, na + 0.9 + i * 0.4, 0.05); scene.add(rb); }   // rebar
    col.addBox(sx, sy, 2.2, 3.0, na + 0.2, { zTop: 0.95, kind: 'car' }); col.addPlatform(boxPlatform(sx, sy, 2.1, 2.9, na + 0.2, 0.95));
    API.slab = { x: sx, y: sy, z: 0.95 }; }
  // the dead from the bus, left where they ended up (cheap: static posed clones, one shared clip frame, no mixers ticking)
  const extras = [];
  try { const gd = actor(player, 'guard', PAL.guard(), { guard: true }); gd.play('LayToIdle', { at: 0.01, once: true }); gd.mixer.update(0); gd.act.paused = true;
      const p = API.slab; gd.grp.position.copy(V(p.x + 0.3, p.y - 0.2, p.z)); gd.grp.rotation.y = B.at(B.cm).a + 2.4; scene.add(gd.grp); extras.push(gd);
      // m62b: red (human) blood under the guard — do not recolor the swordsman's purple pool
      { const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'); x.fillStyle = '#fff'; x.beginPath(); x.arc(32, 32, 22, 0, 6.283); x.fill();
        for (let i = 0; i < 12; i++) { const a = i / 12 * 6.283, r = 20 + Math.random() * 10; x.beginPath(); x.arc(32 + Math.cos(a) * r, 32 + Math.sin(a) * r, 2 + Math.random() * 4, 0, 6.283); x.fill(); }
        const tx = new THREE.CanvasTexture(c); tx.magFilter = THREE.NearestFilter;
        const blot = (col, s, ox, oy, rot) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(s, s).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: col, map: tx, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3 }));
          m.position.copy(V(p.x + ox, p.y + oy, p.z + 0.02)); m.rotation.y = rot; m.renderOrder = 3; scene.add(m); };
        blot(0x7a0808, 1.55, 0.15, -0.15, 0.4); blot(0x5a0505, 0.95, 0.55, 0.2, 1.1); }
      const im = actor(player, 'inmate1', PAL.inmate({ hair: [0.12, 0.1, 0.08], skin: [0.62, 0.45, 0.33] }), { number: INMATES[0] }); im.play('LayToIdle', { at: 0.01, once: true }); im.act.paused = true;
      const w = API.wreck, ca = Math.cos(w.a), sa = Math.sin(w.a); im.grp.position.copy(V(w.x + ca * 3.2, w.y + sa * 3.2, w.top)); im.grp.rotation.y = w.a + 1.2; scene.add(im.grp); extras.push(im); } catch (e) { console.warn('prison extras', e); }

  // ----- the intro -----
  const Q = new URLSearchParams(QS);
  API.shouldPlay = () => { if (Q.get('intro') === '1') return true; if (Q.get('intro') === '0' || Q.has('step') || Q.has('shot') || Q.has('fixed')) return false; const f = MS?.S?.flags; return !(f && f.prisonIntro); };
  API.onStart = () => { if (API.shouldPlay()) try { API.play(); } catch (e) { console.warn('[m61] intro failed', String(e?.stack || e).slice(0, 600)); try { API.end?.(); } catch (_) {} } };
  API.play = () => playIntro();
  let IN = null;
  function playIntro() {
    if (IN) return; const ui = document.createElement('div'); ui.id = 'm61cine';
    const css = document.createElement('style'); css.textContent = `#m61cine{position:fixed;inset:0;z-index:11;pointer-events:none;font-family:Questrial,sans-serif;color:#ece6d6}
#m61cine .lb{position:absolute;left:0;right:0;height:11vh;background:#000}#m61cine .fl{position:absolute;inset:0;background:#fff;opacity:0}#m61cine .bk{position:absolute;inset:0;background:#000;opacity:0;transition:opacity .2s}
#m61cine .cap{position:absolute;left:6vw;bottom:13.5vh;font-size:clamp(13px,1.6vw,22px);letter-spacing:.22em;text-shadow:0 0 8px #000;opacity:0;transition:opacity .6s}#m61cine .cap small{display:block;font-size:.62em;letter-spacing:.3em;color:#a8a294;margin-top:4px}
#m61cine .mid{position:absolute;left:0;right:0;top:46vh;text-align:center;font-size:clamp(15px,2vw,28px);letter-spacing:.5em;opacity:0;transition:opacity .8s}
#m61cine .sub{position:absolute;left:0;right:0;bottom:3.5vh;text-align:center;font-size:clamp(12px,1.3vw,18px);color:#f0ead8;opacity:0;transition:opacity .25s}#m61cine .sub b{color:#ffb030;font-weight:400}
body.m61cine #hud,body.m61cine #gta,body.m61cine #garea,body.m61cine #radar,body.m61cine #gmap,body.m61cine #wm,body.m61cine #msg,body.m61cine #pops,body.m61cine #tab{display:none!important}`;
    document.head.appendChild(css); document.body.appendChild(ui); document.body.classList.add('m61cine');
    ui.innerHTML = `<div class="lb" style="top:0"></div><div class="lb" style="bottom:0"></div><div class="fl"></div><div class="bk"></div><div class="cap"></div><div class="mid"></div><div class="sub"></div>`;
    const $ = (c) => ui.querySelector(c), cap = (t, s) => { const e = $('.cap'); if (!t) { e.style.opacity = 0; return; } e.innerHTML = `${t}${s ? `<small>${s}</small>` : ''}`; e.style.opacity = 1; },
      mid = (t) => { const e = $('.mid'); e.textContent = t || ''; e.style.opacity = t ? 1 : 0; }, sub = (who, t) => { const e = $('.sub'); if (!t) { e.style.opacity = 0; return; } e.innerHTML = `<b>${who}:</b> ${t}`; e.style.opacity = 1; };
    const SND = audio();
    // world state for the night of the bombing
    const prevRate = DAY.rate; DAY.rate = 0; DAY.set(22.6); DAY.fogPinned = true;
    const prevAxis = window.__AXIS; window.__AXIS = { x: 0, y: 0 }; player.paused = true;
    const [sx, sy, syaw] = PRISON.spawn; player.spawn(sx, sy, syaw); player.mode = 'walk'; player.v = 0;
    const hurt0 = life?.hurt; if (life) life.hurt = () => {};
    // actors for the bus interior set (off-map) and the wash-up
    const SET = buildInterior(player, SND); scene.add(SET.grp);
    const wake = actor(player, 'player', null, {}); { const { sm } = rig(wake.root); sm.geometry = psm.geometry; sm.material = psm.material; numberInmate(wake.root, PRISON.number); }   // m62b: same flat suit
    wake.grp.position.copy(V(sx, sy, ground.at(sx, sy) + 0.02)); wake.grp.rotation.y = syaw; wake.grp.visible = false; scene.add(wake.grp);
    // the live bus + the intact spans
    const SP = intactSpans(B); scene.add(SP.south); scene.add(SP.north);
    const live = makeBus({ lit: true }); live.rotation.order = 'YZX'; scene.add(live); bus.visible = false;
    const busL = [{ pos: () => live.localToWorld(new THREE.Vector3(6.2, 0.9, 0)), col: new THREE.Color(1.0, 0.92, 0.75), r: 26, k: () => (live.visible ? 1.4 : 0) }, { pos: () => live.localToWorld(new THREE.Vector3(0, 2.0, 0)), col: new THREE.Color(1, 0.8, 0.5), r: 7, k: () => (live.visible && IN.t < 11.6 ? 0.8 : 0) }];
    const fireL = { pos: V(0, 0, 0), col: new THREE.Color(1.0, 0.6, 0.22), r: 80, k: () => IN.fire, pri: 0.25 }; const camL = [{ pos: () => camera.position.clone(), col: new THREE.Color(0.7, 0.72, 0.85), r: 70, pri: 0.45, k: () => (IN && IN.t < 21 && (IN.t < 6 || IN.t >= 11.6) ? (IN.t >= 16.9 ? 0.55 : 1.35) : 0) }, { pos: () => camera.position.clone().add(new THREE.Vector3(0, 0.6, 0)), col: new THREE.Color(1.0, 0.88, 0.7), r: 9, pri: 0.6, k: () => (IN && IN.t >= 6 && IN.t < 11.6 ? 1.8 : 0) }];   // m62b: brighter S3 fill
    busL.push(...camL); for (const L of [...busL, fireL]) DAY.addLight(L);
    const FX = new THREE.Group(); scene.add(FX); const sprites = [], debris = [];
    const piv = B.at(B.cm), pad = B.pad || { x: piv.x, y: piv.y, z: B.PADZ, a: piv.a };
    const busAt = (d, h = 0, lat = 0, angle = 0) => { const p = B.at(d), nx = -Math.sin(p.a), ny = Math.cos(p.a); return { x: p.x + nx * lat, y: p.y + ny * lat, z: p.z + h, a: p.a }; };
    IN = { t: 0, fire: 0, shot: '', banged: false, splashed: false };
    // the actual bus motion. bang at T=11.9 (seen from outside)
    const D_BANG = B.cm - 7, T_BANG = 11.9, T_SETTLE = 13.2, T_SLIDE1 = 16.4, T_LAND = 17.35;   // m62b: bus is at the pier when the charge goes
    const hinge = (T) => T < T_BANG + 0.25 ? 0 : Math.min(1, ((T - T_BANG - 0.25) / (T_SETTLE - T_BANG - 0.25)) ** 2) * B.theta;
    function busPose(T) {
      let d; if (T < T_BANG) d = 14 + T * 3.95; else if (T < T_SETTLE) d = D_BANG + (T - T_BANG) * 2.2 - (T - T_BANG) ** 2 * 0.3; else if (T < T_SLIDE1) { const u = T - T_SETTLE, U = T_SLIDE1 - T_SETTLE; const d0 = D_BANG + 1.3 * 2.2 - 1.69 * 0.3; d = d0 + (B.cm - 1.5 - d0) * (u / U) ** 1.6; } else d = B.cm - 1.5;
      if (T < T_SLIDE1) { const th = hinge(T), p = B.at(d); const z = d > B.c0 ? B.at(B.c0).z - Math.sin(th) * (d - B.c0) : p.z; const fish = T > T_SETTLE ? Math.sin((T - T_SETTLE) * 2.2) * 0.12 * Math.min(1, (T - T_SETTLE)) : 0;
        return { x: p.x, y: p.y, z, yaw: p.a + fish, pitch: d > B.c0 ? -th : 0, roll: fish * 0.4 }; }
      // off the pad's east side: ballistic arc, rolling onto its right side, into the river
      const u = Math.min(1, (T - T_SLIDE1) / (T_LAND - T_SLIDE1)), s = busAt(B.cm - 1.5, 0), e = WP; const k = u * u * (3 - 2 * u);
      const x = s.x + (e.x - s.x) * u, y = s.y + (e.y - s.y) * u, z = (B.PADZ + 0.05) * (1 - u) + e.z * u + Math.sin(u * Math.PI) * 1.6;
      let yaw = s.a + (e.yaw - s.a) * k, roll = e.roll * k, pitch = -B.theta * (1 - k) + e.pitch * k;
      if (T > T_LAND) { const w = T - T_LAND; const bob = Math.exp(-w * 1.6) * Math.sin(w * 5) * 0.35; return { x: e.x, y: e.y, z: e.z + bob - Math.exp(-w * 2) * 0.6, yaw: e.yaw, pitch: e.pitch + bob * 0.05, roll: e.roll }; }
      return { x, y, z, yaw, pitch, roll }; }
    function boom() { IN.banged = true; SND.boom(); $('.fl').style.opacity = 0.95; setTimeout(() => { $('.fl').style.transition = 'opacity 1.2s'; $('.fl').style.opacity = 0; }, 60);
      const bp = busPose(T_BANG), fz = Math.max(B.zc, bp.z) + 1.8; fireL.pos.copy(V(pad.x, pad.y, fz)); const T = fxTex();
      const seeds = [[pad.x, pad.y, fz], [bp.x, bp.y, bp.z + 1.6]];   // m62b: blast at the pier AND on the bus, so it reads as one event
      for (const [sx, sy, sz] of seeds) for (let i = 0; i < 16; i++) { const fire = i < 9, s = new THREE.Sprite(new THREE.SpriteMaterial({ map: fire ? T.fire : T.smoke, blending: fire ? THREE.AdditiveBlending : THREE.NormalBlending, transparent: true, depthWrite: false, fog: false, opacity: 0 }));
        const a = rnd() * 6.28, r = rnd() * 3.2; s.position.copy(V(sx + Math.cos(a) * r, sy + Math.sin(a) * r, sz + rnd() * 2.2)); s.userData = { fire, t: -rnd() * (fire ? 0.2 : 0.6), life: fire ? 1.8 + rnd() * 1.2 : 6 + rnd() * 4, s0: fire ? 3.5 + rnd() * 3.5 : 4.5 + rnd() * 4, vz: fire ? 2 + rnd() * 3 : 1.2 + rnd() * 1.2, vx: (rnd() - 0.5) * 2.4, vy: (rnd() - 0.5) * 2.4 }; FX.add(s); sprites.push(s); }
      const dm = psxMaterial({ tint: 0x3a3a36 }); for (let i = 0; i < 22; i++) { const m = new THREE.Mesh(new THREE.BoxGeometry(0.3 + rnd() * 1.2, 0.15 + rnd() * 0.3, 0.3 + rnd() * 0.8), dm); m.position.copy(V(pad.x, pad.y, fz)); m.userData = { v: new THREE.Vector3((rnd() - 0.5) * 22, 6 + rnd() * 14, (rnd() - 0.5) * 22), r: new THREE.Vector3(rnd() * 6, rnd() * 6, rnd() * 6) }; FX.add(m); debris.push(m); } }
    function splash(x, y) { SND.splash(); const T = fxTex(); for (let i = 0; i < 18; i++) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: T.foam, transparent: true, depthWrite: false, opacity: 0.9 })); s.position.copy(V(x + (rnd() - 0.5) * 8, y + (rnd() - 0.5) * 8, 0.3)); s.userData = { fire: false, foam: true, t: 0, life: 1.6 + rnd(), s0: 2 + rnd() * 3, vz: 3 + rnd() * 6, vx: (rnd() - 0.5) * 4, vy: (rnd() - 0.5) * 4 }; FX.add(s); sprites.push(s); } }
    // camera plan (map coords, absolute heights)
    const m0 = B.at(8), mB = B.at(B.c0), mM = B.at(B.cm), ca = Math.cos(mM.a), sa = Math.sin(mM.a), ex = sa, ey = -ca;   // e = east (right of the northbound span)
    const shake = (k) => k > 0 ? [(Math.random() - 0.5) * k, (Math.random() - 0.5) * k, (Math.random() - 0.5) * k] : [0, 0, 0];
    const lookV = new THREE.Vector3(); let prevPost = window.__POST;
    const CAMS = (T, c) => {
      const lp = (a, b, k) => a + (b - a) * Math.max(0, Math.min(1, k));
      if (T < 6.0) { // S1: on the intact span ahead of the bus, looking back at it coming through the trusses (headlights)
        const k = T / 6, cd = B.at(B.c0 + 22 - k * 6); c.pos = [cd.x + ex * 1.6, cd.y + ey * 1.6, cd.z + 2.6 + k * 0.6]; const bp = busPose(T); c.look = [bp.x, bp.y, bp.z + 1.6]; c.fov = 50; c.fog = [8, 260]; return 'S1'; }
      if (T < 11.6) { // S2: inside the bus (off-map set)
        return SET.cam(T - 6.0, c) || 'S2'; }
      if (T < 16.9) { // S3: 3/4 off the east side, close enough that the bus and the pier blast share the frame (m62b)
        const k = (T - 11.6) / 5.3; const bp = busPose(T); c.pos = [bp.x + ex * (26 + k * 6) + ca * 4, bp.y + ey * (26 + k * 6) + sa * 4, (bp.z || 0) + 11 - k * 2]; c.look = [lp(bp.x, mM.x, 0.45), lp(bp.y, mM.y, 0.45), lp(bp.z, mM.z + 2, 0.4)]; c.fov = 50; c.fog = [10, 240]; c.shake = IN.banged ? Math.max(0, 1.2 - (T - T_BANG) * 0.6) : 0; return 'S3'; }
      if (T < 21.5) { // S4: low over the water east of the wreck
        const k = (T - 16.9) / 4.6; c.pos = [WP.x + ex * 13 - ca * (6 - k * 3), WP.y + ey * 13 - sa * (6 - k * 3), 6.5 + k * 0.8]; c.look = [WP.x, WP.y, 0.4]; c.fov = 52; c.fog = [10, 300]; c.shake = T < T_LAND + 0.6 ? 0.5 : 0; return 'S4'; }
      if (T < 24.2) { c.pos = null; return 'BLACK'; }
      // S5: the morning after: the bank east of the bridge
      const k = Math.min(1, (T - 24.2) / 7), yaw = syaw; const fx = Math.cos(yaw), fy = Math.sin(yaw);
      c.pos = [sx - fx * (2.2 + k * 3.2) + fy * (1.6 + k * 1.5), sy - fy * (2.2 + k * 3.2) - fx * (1.6 + k * 1.5), ground.at(sx, sy) + 0.9 + k * 1.6]; c.look = [sx + fx * 0.6, sy + fy * 0.6, ground.at(sx, sy) + 0.4 + k * 0.6]; c.fov = 52; c.fog = null; return 'S5'; };
    const C = {};
    window.__POST = (camera_, dt, G) => { if (!IN) return; const s = CAMS(IN.t, C); IN.shot = s; if (!C.pos || s === 'BLACK') return;
      const sh = shake(C.shake || 0); C.shake = 0; camera.position.copy(V(C.pos[0] + sh[0], C.pos[1] + sh[1], C.pos[2] + sh[2])); lookV.copy(V(...C.look)); camera.lookAt(lookV);
      if (camera.fov !== C.fov) { camera.fov = C.fov; camera.updateProjectionMatrix(); } if (C.fog) PSX.uniforms.uFog.value.set(C.fog[0], C.fog[1]); };
    const step = (dt) => { if (!IN) return; const T0 = IN.t, T = IN.t = IN.t + dt;
      const once = (t) => T0 < t && T >= t;
      // the bus
      const bp = busPose(T); live.position.copy(V(bp.x, bp.y, bp.z)); live.rotation.set(bp.roll, bp.yaw, bp.pitch);
      if (once(0.05)) { SND.hum(true); cap('TRAFFIC BRIDGE · SASKATOON', 'NOVEMBER 2007 · 10:36 PM · CORRECTIONS TRANSFER CT-07'); }
      if (once(5.2)) cap(null);
      if (once(6.0)) { SET.show(true); }
      if (once(7.0)) sub('GUARD', 'Eyes front, Twenty-Two-Oh-Seven. Nobody gets off this bus.');
      if (once(9.6)) sub(null);
      if (once(10.4)) SET.bang();
      if (once(11.6)) { SET.show(false); }
      if (once(12.4)) SND.hum(false);
      if (once(T_BANG)) boom(); if (once(T_BANG + 0.7)) SND.skid();
      IN.fire = !IN.banged ? 0 : Math.max(0.35, 2.4 * Math.exp(-(T - T_BANG) * 0.7));
      // spans: south half hinges down at the south pier, north half breaks at the centre pier and drops into the river
      SP.south.rotation.z = -hinge(T); if (T > T_SETTLE + 0.05) SP.south.visible = false;
      if (T > T_BANG + 0.15) { const u = T - T_BANG - 0.15; SP.north.rotation.z = Math.min(0.55, u * u * 0.9); SP.north.position.y = V(0, 0, B.at(B.c1).z).y - Math.min(16, u * u * 6); if (u > 2.6) SP.north.visible = false; }
      if (once(T_LAND)) { splash(WP.x, WP.y); }
      if (T > T_LAND + 3.6 && live.visible) { live.visible = false; bus.visible = true; }
      for (let i = sprites.length - 1; i >= 0; i--) { const s = sprites[i], u = s.userData; u.t += dt; if (u.t < 0) continue; const k = u.t / u.life; if (k >= 1) { FX.remove(s); sprites.splice(i, 1); continue; }
        s.position.x += u.vx * dt; s.position.y += (u.foam ? (u.vz -= 9 * dt) : u.vz) * dt; s.position.z -= u.vy * dt; const sc = u.s0 * (u.fire ? 0.6 + k * 0.8 : 0.5 + k * 1.4); s.scale.setScalar(sc);
        s.material.opacity = u.fire ? (1 - k) * 0.95 : u.foam ? 0.9 * (1 - k) : Math.min(1, u.t * 2) * (1 - k) * 0.75; }
      for (let i = debris.length - 1; i >= 0; i--) { const m = debris[i], u = m.userData; u.v.y -= 9.8 * dt; m.position.addScaledVector(u.v, dt); m.rotation.x += u.r.x * dt; m.rotation.y += u.r.y * dt; if (m.position.y < -1) { FX.remove(m); debris.splice(i, 1); } }
      SET.update(dt, T);
      // fade to black, the next morning
      if (once(20.9)) $('.bk').style.opacity = 1;
      if (once(21.6)) { mid('THE NEXT MORNING'); for (const s of sprites) FX.remove(s); sprites.length = 0; live.visible = false; bus.visible = true; DAY.set(11.0); DAY.fogPinned = false; IN.fire = 0;
        wake.grp.visible = true; wake.play('LayToIdle', { at: 0.0, once: true }).paused = true; clearNear(sx, sy, 45); }
      if (once(23.6)) mid(null);
      if (once(24.2)) $('.bk').style.opacity = 0;
      if (once(27.2) && wake.act) { wake.act.paused = false; }
      if (T > 21.6) wake.mixer.update(dt * 0.9);
      if (once(27.6)) cap('ROTARY PARK · NUTANA', 'EAST OF THE TRAFFIC BRIDGE');
      if (T > 31.2) API.end(); };
    (window.__TICKS ||= []).push(step); IN.step = step;
    API.end = () => { if (!IN) return; const t = IN.t; IN = null; const ix = window.__TICKS.indexOf(step); if (ix >= 0) window.__TICKS.splice(ix, 1);
      window.__POST = prevPost; SND.stop(); scene.remove(SP.south); scene.remove(SP.north); scene.remove(live); scene.remove(FX); scene.remove(SET.grp); scene.remove(wake.grp); bus.visible = true;
      for (const L of [...busL, fireL]) { const k = DAY.lights.indexOf(L); if (k >= 0) DAY.lights.splice(k, 1); }
      DAY.set(Math.max(DAY.h < 11 || DAY.h > 20 ? 11.0 : DAY.h, 11.0)); DAY.fogPinned = false; DAY.rate = prevRate;
      window.__AXIS = prevAxis; player.paused = false; if (life && hurt0) life.hurt = hurt0;
      player.spawn(sx, sy, syaw); player.mode = 'walk'; player.obj.visible = true; if (cam) cam.cur = null;
      document.body.classList.remove('m61cine'); ui.style.transition = 'opacity .8s'; ui.querySelectorAll('.lb').forEach(e => { e.style.transition = 'height .8s'; e.style.height = '0'; }); setTimeout(() => { ui.remove(); css.remove(); }, 6500);
      clearNear(sx, sy, 40); graceUntil = performance.now() + 60000;
      const f = MS?.S?.flags; if (f) { f.prisonIntro = 1; MS.save?.(); }
      setTimeout(() => { MS?.pop?.("You're out. Lane Watch holds the west side, the Omerta holds Broadway — you're stuck in between.", '#e8d8b0'); }, 900);
      console.log('[m61] intro end at', t.toFixed(2)); };
    API.state = () => IN && { t: IN.t, shot: IN.shot };
    player.obj.visible = false; const hide = () => { if (IN) { player.obj.visible = false; requestAnimationFrame(hide); } }; hide();
  }
  // keep the wash-up quiet for a minute: no spawns near the bank, the nearest dead cleared
  let graceUntil = 0;
  if (life) { const prev = life.spawnBlock; life.spawnBlock = (x, y) => (prev?.(x, y)) || ((IN || performance.now() < graceUntil) && Math.hypot(x - PRISON.spawn[0], y - PRISON.spawn[1]) < 70); }
  function clearNear(x, y, r) { const L = life; if (!L?.zombies) return; for (let i = L.zombies.length - 1; i >= 0; i--) { const z = L.zombies[i], u = z.userData; if (u.boss || u.dead) continue; if (Math.hypot((u.x ?? 0) - x, (u.y ?? 0) - y) < r) { scene.remove(z); L.zombies.splice(i, 1); } } }

  // ----- the bus interior set (cutscene only; off-map like cutsets.js) -----
  function buildInterior(player, SND) {   // m61 fix: SND was out of scope here (frame error at the in-bus bang)
    const O = { x: 4300, y: -30000, h: 300 }, grp = new THREE.Group(); grp.position.copy(V(O.x, O.y, O.h)); grp.visible = false;
    const inner = new THREE.Group(); grp.add(inner);   // tilts on the bang
    const box = (sx, sy, sz, m, x, y, z, p = inner) => { const b = new THREE.Mesh(new THREE.BoxGeometry(sx, sy, sz), m); b.position.set(x, y, z); p.add(b); return b; };
    const L = 10.4, W = 2.36, Hc = 2.05;
    const floor = psxMaterial({ map: ctex(64, 64, (g) => { g.fillStyle = '#26282a'; g.fillRect(0, 0, 64, 64); g.fillStyle = '#323436'; for (let y = 0; y < 64; y += 8) g.fillRect(0, y, 64, 3); }, true) });
    const wallLo = psxMaterial({ tint: 0x4e565c }), wallHi = psxMaterial({ tint: 0x8a8e8c }), steel = psxMaterial({ tint: 0x5e6266 }), seat = psxMaterial({ tint: 0x34404c }), dark = psxMaterial({ tint: 0x16181a });
    box(L, 0.05, W, floor, 0, 0, 0); box(L, 0.05, W, wallHi, 0, Hc, 0);
    for (const s of [-1, 1]) { box(L, 0.95, 0.05, wallLo, 0, 0.47, s * W / 2); box(L, 0.32, 0.05, wallHi, 0, Hc - 0.16, s * W / 2); }
    box(0.05, Hc, W, wallLo, -L / 2, Hc / 2, 0);
    // windows: scrolling night outside (truss diagonals + LED dots) behind a fixed steel grille
    const outT = ctex(512, 128, (g, w, h) => { g.fillStyle = '#05070c'; g.fillRect(0, 0, w, h); g.strokeStyle = '#2a2e30'; g.lineWidth = 9; for (let x = -64; x < w + 64; x += 128) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x + 64, h); g.stroke(); g.beginPath(); g.moveTo(x + 128, 0); g.lineTo(x + 64, h); g.stroke(); }
      g.fillStyle = '#1c2024'; g.fillRect(0, 0, w, 10); for (let x = 0; x < w; x += 16) { g.fillStyle = ['#ff3a6a', '#3a8aff', '#40e070', '#ffd040'][(x / 16) % 4]; g.fillRect(x, 14, 3, 3); } }, true);
    const grilleT = ctex(128, 64, (g, w, h) => { g.clearRect(0, 0, w, h); g.strokeStyle = '#a4a8aa'; g.lineWidth = 2; for (let x = -64; x < w + 64; x += 10) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x + h, h); g.stroke(); g.beginPath(); g.moveTo(x + h, 0); g.lineTo(x, h); g.stroke(); } g.lineWidth = 6; g.strokeRect(0, 0, w, h); }, true);
    const outM = basic(0xffffff, { map: outT }), grM = psxMaterial({ map: grilleT, alphaTest: 0.3, side: THREE.DoubleSide });
    for (const s of [-1, 1]) { const o = new THREE.Mesh(new THREE.PlaneGeometry(L, 0.75), outM); o.position.set(0, 1.32, s * (W / 2 + 0.4)); o.rotation.y = s > 0 ? Math.PI : 0; inner.add(o);
      const gr = new THREE.Mesh(new THREE.PlaneGeometry(L, 0.75), grM); grilleT.repeat.set(L / 1.2, 1); gr.position.set(0, 1.32, s * (W / 2 - 0.02)); inner.add(gr);
      for (let x = -L / 2; x <= L / 2; x += 1.3) box(0.08, 0.75, 0.08, steel, x, 1.32, s * (W / 2 - 0.02)); }
    // ceiling light strips
    const lamp = basic(0xfff0c8), lamps = []; for (let x = -4.2; x <= 4.2; x += 2.1) lamps.push(box(1.2, 0.04, 0.16, lamp, x, Hc - 0.03, 0));
    // bench seats, forward-facing, both sides; steel frames
    const rows = [-4.1, -2.95, -1.8, -0.65, 0.5, 1.65]; for (const x of rows) for (const s of [-1, 1]) { box(0.5, 0.1, 0.92, seat, x, 0.46, s * 0.68); box(0.1, 0.62, 0.92, seat, x - 0.26, 0.8, s * 0.68); box(0.06, 0.46, 0.06, steel, x, 0.23, s * 0.3); box(0.05, 0.05, 0.92, steel, x - 0.29, 1.12, s * 0.68); }
    // the cage partition at the front with a door, and the driver beyond it
    const cageX = 2.9; { const cg = new THREE.Mesh(new THREE.PlaneGeometry(W, Hc), grM); cg.position.set(cageX, Hc / 2, 0); cg.rotation.y = Math.PI / 2; inner.add(cg);
      for (const z of [-W / 2, -0.45, 0.45, W / 2]) box(0.07, Hc, 0.07, steel, cageX, Hc / 2, z); box(0.07, 0.07, W, steel, cageX, Hc - 0.05, 0); box(0.07, 0.07, W, steel, cageX, 1.0, 0); }
    box(0.6, 0.5, 0.6, dark, 4.4, 0.6, -0.6); box(0.12, 0.7, 0.6, dark, 4.1, 1.05, -0.6);   // driver seat
    const ws = new THREE.Mesh(new THREE.PlaneGeometry(W, 1.0), basic(0xffffff, { map: outT })); ws.position.set(L / 2 + 0.01, 1.45, 0); ws.rotation.y = -Math.PI / 2; inner.add(ws); box(0.05, Hc, W, wallLo, L / 2 + 0.02, 0.45, 0).scale.y = 0.45;
    // red emergency strobe (off until the bang)
    const red = box(0.3, 0.08, 0.12, basic(0x400808), 2.5, Hc - 0.05, 0.6);
    // cast: the protagonist (aisle seat, row 4, left), five other numbered inmates, the guard at the cage door with his stunstick
    const cast = []; const seatAt = (x, s) => [x + 0.02, 0.43, s * 0.68];
    const sit = (A, x, s) => { const [px, py, pz] = seatAt(x, s); A.grp.position.set(px, py - 0.43, pz); A.grp.rotation.y = 0; A.play('Sitting_Idle_Loop', { at: rnd() * 3 }); inner.add(A.grp); cast.push(A); };
    const me = actor(player, 'player', null, {}); { const { sm } = rig(me.root); sm.geometry = psm.geometry; numberInmate(me.root, PRISON.number); } sit(me, rows[3], -1);
    const looks = [{ hair: [0.1, 0.08, 0.07], skin: [0.62, 0.45, 0.33] }, { hair: [0.55, 0.42, 0.25], skin: [0.9, 0.72, 0.6] }, { hair: [0.06, 0.05, 0.05], skin: [0.4, 0.27, 0.19] }, { hair: [0.6, 0.6, 0.58], skin: [0.82, 0.62, 0.5] }, { hair: [0.3, 0.12, 0.06], skin: [0.88, 0.68, 0.56] }];
    [[rows[0], 1], [rows[1], -1], [rows[2], 1], [rows[4], 1], [rows[5], -1]].forEach(([x, s], i) => sit(actor(player, 'inm' + i, PAL.inmate(looks[i]), { number: INMATES[i] }), x, s));
    const guard = actor(player, 'guard', PAL.guard(), { guard: true }); guard.grp.position.set(cageX - 0.45, 0.02, 0.05); guard.grp.rotation.y = Math.PI; guard.play('Idle_Loop'); inner.add(guard.grp); cast.push(guard);
    const kL = []; let bangT = -1; const I = { grp, cast, bang() { bangT = 0; SND.boom(); $flash(); }, show(on) { grp.visible = on; },
      update(dt, T) { outT.offset.x += dt * 1.15; for (const A of cast) A.mixer.update(dt);
        const flick = T > 6 && bangT < 0 ? (Math.sin(T * 37) > 0.97 ? 0.4 : 1) : bangT >= 0 ? (Math.sin(bangT * 40) > 0 ? 0.08 : 0.0) : 1; lamp.color.setRGB(flick, flick * 0.94, flick * 0.8);
        if (bangT >= 0) { bangT += dt; const k = Math.min(1, bangT / 0.9); inner.rotation.z = -0.32 * k * k; inner.rotation.x = Math.sin(bangT * 9) * 0.04 * (1 - k * 0.5); red.material.color.setRGB(Math.sin(bangT * 14) > 0 ? 1 : 0.15, 0.04, 0.03);
          if (bangT > 0.25 && guard.act?.getClip().name !== 'Hit_Knockback') guard.play('Hit_Knockback', { once: true }); } },
      cam(t, c) { const P = (x, y, z) => { const v = new THREE.Vector3(x, y, z).applyMatrix4(inner.matrixWorld); return [v.x, -v.z, v.y]; }; grp.updateMatrixWorld(true);
        const sh = bangT >= 0 ? Math.max(0, 0.06 - bangT * 0.03) : 0.004;
        if (t < 2.4) { const k = t / 2.4; c.pos = P(-4.9 + k * 0.5, 1.55, 0.05); c.look = P(2.9, 1.15, -0.05); c.fov = 58; }
        else { const k = (t - 2.4) / 3.2; c.pos = P(rows[3] + 1.25, 1.25 - k * 0.05, 0.25 - k * 0.1); c.look = P(rows[3] - 0.2, 1.05, -0.68); c.fov = 46; if (bangT >= 0) { c.look = P(cageX, 1.3, 0); } }
        c.fog = [30, 200]; c.shake = sh * 10; return 'S2'; } };
    function $flash() { const f = document.querySelector('#m61cine .fl'); if (f) { f.style.transition = 'none'; f.style.opacity = 0.85; setTimeout(() => { f.style.transition = 'opacity .7s'; f.style.opacity = 0; }, 50); } }
    return I; }
  return API;
}
