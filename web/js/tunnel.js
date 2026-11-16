// 11th St E pedestrian tunnel under the Senator Sid Buckwold (Idylwyld Fwy) approach. OSM path 1463269458 (tunnel=yes) runs
// E–W from the walk-up end of 11th St E (east, by 129 11th St E / Crestwood apartments) to the cul-de-sac end (west, by
// 115 11th St E). The LiDAR already shows both ramp pits (≈12.8 m against ≈14.0 m on the freeway).
// Refs (Street View, oldest first): east/"north" end Apr 2009 (primary) with 2021/2026 for gaps; west/"south" end May 2014
// (primary) and Jul 2013 (bigger trees), cul-de-sac reverse view May 2014. The wall was clean back then: no graffiti.
// Build: carve the heightfield (pits + tunnel) → terrain mesh → restore (so roads/props drape at grade) → re-carve for physics.
// Walkable/skateable: sloped ramp platforms, a flat concrete floor, a roof platform carrying the freeway grade above, colliders,
// and grindable pipe rails (abs-height grind lines).
import * as THREE from 'three';
import { V } from './world.js';
import { psxMaterial } from './psx.js';
import { uvBox } from './uvbox.js';

// M1 rebuild (Nov 2026): one straight, car-width ramp per side (grid-aligned so the 2 m heightfield never pokes through),
// a 6 m × 3.2 m lit box under the freeway, 2 m-thick retaining walls whose caps hide the terrain seam, a terrain-material roof
// patch that matches the surrounding heightfield exactly, pipe railings on every wall (all grindable), and a collider pass that
// clears foreign walls/poles out of the pits and lifts anything crossing the tunnel onto the deck (zBot) so nothing invisible blocks it.
const T = { yc: 445, w: 6, x0: -622, x1: -590, xW: -646, xE: -562, F: 10.4, clear: 3.2, GE: 14.3, GW: 12.8, roof: 14.0 };
const Y0 = T.yc - T.w / 2, Y1 = T.yc + T.w / 2;              // 442 / 448: inner wall faces (grid rows)
const CAPW = 2;                                               // retaining-wall thickness = one heightfield cell
export function tunnelProfile(x) {                            // walking surface along the corridor (absolute height)
  if (x >= T.x0 && x <= T.x1) return T.F;
  if (x > T.x1) return T.F + (T.GE - T.F) * Math.min(1, (x - T.x1) / (T.xE - T.x1));
  return T.F + (T.GW - T.F) * Math.min(1, (T.x0 - x) / (T.x0 - T.xW));
}
// is (x,y) inside the corridor footprint (pits + tunnel), optionally including the wall caps (m = margin)
export function inTunnelZone(x, y, m = 0, caps = true) { const e = caps ? CAPW : 0; return x > T.xW - m && x < T.xE + m && y > Y0 - e - m && y < Y1 + e + m; }
export function inTunnelBox(x, y, h) { return x > T.x0 - 0.6 && x < T.x1 + 0.6 && y > Y0 - 0.2 && y < Y1 + 0.2 && h < T.F + T.clear + 0.2; }
// wall-cap top (absolute) at x on side s (-1 south, +1 north); needs the post-carve ground (cap rows are never carved)
function capZ(gAt, x, s) { const ya = s < 0 ? Y0 - CAPW : Y1 + CAPW, yb = s < 0 ? Y0 - CAPW - 2 : Y1 + CAPW + 2; return Math.max(gAt(x, ya), gAt(x, yb) - 0.25, tunnelProfile(x) + 0.35) + 0.1; }
const railXs = (xa, xb) => { const out = []; for (let x = xa; x <= xb + 1e-6; x += 2) out.push(x); return out; };
export function tunnelRails(gAt) {
  const out = [];
  for (const [xa, xb] of [[T.xW, T.x0], [T.x1, T.xE]]) for (const s of [-1, 1]) {
    const y = s < 0 ? Y0 - 0.15 : Y1 + 0.15; out.push(['rail_abs', railXs(xa, xb).map(x => [x, y, capZ(gAt, x, s) + 1.0])]);
  }
  for (const y of [Y0 + 0.12, Y1 - 0.12]) out.push(['rail_abs', [[T.x0 + 0.8, y, T.F + 0.85], [T.x1 - 0.8, y, T.F + 0.85]]]);   // wall handrails inside
  return out;
}
export function carveTunnel(ground) {
  const H = ground.H, saved = new Map(), st = ground.step, gw = ground.w;
  const idx = (x, y) => Math.round((y - ground.y0) / st) * gw + Math.round((x - ground.x0) / st);
  const cols = []; for (let x = T.xW; x <= T.xE + 1e-6; x += st) cols.push(x);
  const rows = []; for (let y = Y0; y <= Y1 + 1e-6; y += st) rows.push(y);
  // permanent fill: the LiDAR still has the old switchback pit just outside the new walls — bring it back to grade
  for (const x of cols) { const s = H[idx(x, Y0 - 6)], n = H[idx(x, Y1 + 6)];
    for (const y of [Y0 - 4, Y0 - 2]) { const k = idx(x, y); H[k] = Math.max(H[k], s); }
    for (const y of [Y1 + 2, Y1 + 4]) { const k = idx(x, y); H[k] = Math.max(H[k], n); } }
  let roof = Infinity; for (let x = T.x0; x <= T.x1 + 1e-6; x += st) roof = Math.min(roof, H[idx(x, Y0 - 2)], H[idx(x, Y1 + 2)]);
  T.roof = roof; T.F = Math.min(11.0, roof - T.clear - 0.5);
  const avg = (x) => { let s = 0; for (const y of rows) s += H[idx(x, y)]; return s / rows.length; };
  T.GE = avg(T.xE); T.GW = avg(T.xW);
  const apply = () => { for (const x of cols) for (const y of rows) { const k = idx(x, y); if (!saved.has(k)) saved.set(k, H[k]); H[k] = tunnelProfile(x) - 0.06; } };
  apply();
  // restore only under the freeway (the motorway ribbons drape at grade); the pits stay carved so footways sink under the ramp slab
  return { restore() { for (const [k, v] of saved) { const x = ground.x0 + (k % gw) * st; if (x >= T.x0 && x <= T.x1) H[k] = v; } }, recarve: apply, saved, T };
}
const rampPl = (xa, xb, y0, y1) => ({ minx: Math.min(xa, xb), maxx: Math.max(xa, xb), miny: y0, maxy: y1, h(x, y) { return x >= this.minx && x <= this.maxx && y >= y0 && y <= y1 ? tunnelProfile(x) : null; } });
const flatPl = (x0, x1, y0, y1, z) => ({ minx: Math.min(x0, x1), maxx: Math.max(x0, x1), miny: y0, maxy: y1, h(x, y) { return x >= this.minx && x <= this.maxx && y >= y0 && y <= y1 ? z : null; } });
const fnPl = (x0, x1, y0, y1, f) => ({ minx: x0, maxx: x1, miny: y0, maxy: y1, h(x, y) { return x >= x0 && x <= x1 && y >= y0 && y <= y1 ? f(x, y) : null; } });
// clear foreign colliders out of the corridor: drop what stands in the open pits, lift what crosses the tunnel onto the deck
function clearCorridor(col, zDeck) {
  const R = { x0: T.xW, x1: T.xE, y0: Y0 - 0.05, y1: Y1 + 0.05 }, c = col.cell, items = new Set();
  for (let i = Math.floor((R.x0 - 2) / c); i <= Math.floor((R.x1 + 2) / c); i++) for (let j = Math.floor((R.y0 - 2) / c); j <= Math.floor((R.y1 + 2) / c); j++) for (const o of col.grid.get(col._key(i, j)) || []) items.add(o);
  const remove = (o, minx, miny, maxx, maxy) => { for (let i = Math.floor(minx / c); i <= Math.floor(maxx / c); i++) for (let j = Math.floor(miny / c); j <= Math.floor(maxy / c); j++) { const a = col.grid.get(col._key(i, j)); if (a) { const k = a.indexOf(o); if (k >= 0) a.splice(k, 1); } } };
  const roofX = (x) => x > T.x0 - 0.3 && x < T.x1 + 0.3; let dropped = 0, lifted = 0;
  for (const o of items) {
    if (o.t === 1) { if (o.x > R.x0 && o.x < R.x1 && o.y > R.y0 - o.r && o.y < R.y1 + o.r) { if (roofX(o.x)) { o.zBot = zDeck; lifted++; } else { remove(o, o.x - o.r, o.y - o.r, o.x + o.r, o.y + o.r); dropped++; } } continue; }
    // Liang–Barsky clip of the segment against R
    const dx = o.bx - o.ax, dy = o.by - o.ay; let t0 = 0, t1 = 1, ok = true;
    for (const [p, q] of [[-dx, o.ax - R.x0], [dx, R.x1 - o.ax], [-dy, o.ay - R.y0], [dy, R.y1 - o.ay]]) { if (Math.abs(p) < 1e-9) { if (q < 0) { ok = false; break; } continue; } const r = q / p; if (p < 0) { if (r > t1) { ok = false; break; } t0 = Math.max(t0, r); } else { if (r < t0) { ok = false; break; } t1 = Math.min(t1, r); } }
    if (!ok || t1 - t0 < 1e-4) continue;
    remove(o, Math.min(o.ax, o.bx), Math.min(o.ay, o.by), Math.max(o.ax, o.bx), Math.max(o.ay, o.by));
    const P = (t) => [o.ax + dx * t, o.ay + dy * t], opt = { zTop: o.zTop, zBot: o.zBot, kind: o.kind, thin: o.thin };
    if (t0 > 1e-4) col.addSeg(P(0), P(t0), opt); if (t1 < 1 - 1e-4) col.addSeg(P(t1), P(1), opt);
    const m = P((t0 + t1) / 2); if (roofX(m[0])) { col.addSeg(P(t0), P(t1), { ...opt, zBot: Math.max(o.zBot, zDeck) }); lifted++; } else dropped++;
  }
  if (col.pgrid) for (let i = Math.floor(R.x0 / c); i <= Math.floor(R.x1 / c); i++) for (let j = Math.floor(R.y0 / c); j <= Math.floor(R.y1 / c); j++) for (const pl of col.pgrid.get(col._key(i, j)) || []) { const cx = (pl.minx + pl.maxx) / 2, cy = (pl.miny + pl.maxy) / 2; if (cx > R.x0 && cx < R.x1 && cy > R.y0 && cy < R.y1 && !pl.tunnel) pl.off = true; }
  return { dropped, lifted };
}
// split-face concrete block (tan, running bond, 400×200 mm units, 2 m per tile = 5 blocks × 10 courses) — procedural, no external asset
let _blockTex = null;
function blockTex() { if (_blockTex) return _blockTex; const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d');
  g.fillStyle = '#6e6458'; g.fillRect(0, 0, 256, 256); let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let r = 0; r < 10; r++) for (let k = -1; k < 6; k++) { const x = k * 51.2 + (r % 2) * 25.6, y = r * 25.6, v = 0.86 + rnd() * 0.22; g.fillStyle = `rgb(${Math.round(196 * v)},${Math.round(176 * v)},${Math.round(140 * v)})`; g.fillRect(x + 1.5, y + 1.5, 48.2, 22.6);
    for (let n = 0; n < 70; n++) { const a = rnd() * 0.25; g.fillStyle = rnd() < 0.5 ? `rgba(60,48,36,${a})` : `rgba(250,240,220,${a})`; g.fillRect(x + 2 + rnd() * 46, y + 2 + rnd() * 21, 1 + rnd() * 3, 1 + rnd() * 2); }
    g.fillStyle = 'rgba(40,32,24,0.25)'; g.fillRect(x + 1.5, y + 22.6, 48.2, 1.5); }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4; return (_blockTex = t); }

// sound-wall panel (one texture = one bay between pilasters): tan split-face CMU with per-block relief, rain streaks from the cap,
// splash grime + lichen at the base, a few replaced lighter blocks; 3 variants so the run doesn't visibly repeat
const _panel = [];
function panelTex(k) { if (_panel[k]) return _panel[k]; const W = 320, H = 352, c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d');
  let seed = 31 + k * 977; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  g.fillStyle = '#5e564c'; g.fillRect(0, 0, W, H);
  const bh = 20, bw = 40;   // 0.2 x 0.4 m blocks at 100 px/m
  for (let r = 0; r * bh < H; r++) for (let x = -(r % 2) * bw / 2; x < W; x += bw) {
    const y = H - (r + 1) * bh, v = 0.84 + rnd() * 0.2 + (rnd() < 0.04 ? 0.12 : 0); g.fillStyle = `rgb(${196 * v | 0},${174 * v | 0},${138 * v | 0})`; g.fillRect(x + 1.5, y + 1.5, bw - 3, bh - 3);
    for (let n = 0; n < 60; n++) { const a = rnd() * 0.3; g.fillStyle = rnd() < 0.55 ? `rgba(70,56,40,${a})` : `rgba(250,238,214,${a})`; g.fillRect(x + 2 + rnd() * (bw - 5), y + 2 + rnd() * (bh - 5), 1 + rnd() * 3, 1 + rnd() * 2); }
    g.fillStyle = 'rgba(255,246,226,0.22)'; g.fillRect(x + 1.5, y + 1.5, bw - 3, 2); g.fillStyle = 'rgba(40,30,22,0.35)'; g.fillRect(x + 1.5, y + bh - 3.5, bw - 3, 2); }
  for (let i = 0; i < 9; i++) { const x = rnd() * W, w = 6 + rnd() * 18, L = 60 + rnd() * 200, gr = g.createLinearGradient(0, 0, 0, L); gr.addColorStop(0, 'rgba(50,44,36,0.45)'); gr.addColorStop(1, 'rgba(50,44,36,0)'); g.fillStyle = gr; g.fillRect(x, 0, w, L); }
  { const gr = g.createLinearGradient(0, H - 60, 0, H); gr.addColorStop(0, 'rgba(60,52,42,0)'); gr.addColorStop(1, 'rgba(60,52,42,0.6)'); g.fillStyle = gr; g.fillRect(0, H - 60, W, 60); }
  for (let i = 0; i < 40; i++) { g.fillStyle = `rgba(${80 + rnd() * 30 | 0},${100 + rnd() * 30 | 0},${60 + rnd() * 20 | 0},${0.25 + rnd() * 0.3})`; g.beginPath(); g.arc(rnd() * W, H - rnd() * 40, 2 + rnd() * 6, 0, 7); g.fill(); }
  for (let i = 0; i < 3; i++) { g.fillStyle = 'rgba(240,236,228,0.18)'; g.beginPath(); g.ellipse(rnd() * W, 40 + rnd() * 200, 20 + rnd() * 30, 10 + rnd() * 20, 0, 0, 7); g.fill(); }   // efflorescence
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return (_panel[k] = t); }
export function buildTunnel({ scene, ground, col, saved, T: TX, DAY, terrainMat }) {
  const grp = new THREE.Group(); grp.name = 'tunnel';
  const gOrig = (x, y) => { const st = ground.step, i = Math.round((x - ground.x0) / st), j = Math.round((y - ground.y0) / st), k = j * ground.w + i; return saved.has(k) ? saved.get(k) : ground.at(x, y); };
  const gAt = (x, y) => ground.at(x, y);
  const M = (c, map) => psxMaterial(map ? { map, tint: c } : { tint: c });
  const conc = M(0xa8a49c, TX?.concrete), concD = M(0x77736c, TX?.concrete), floorM = M(0x8e8a82, TX?.concrete), rail = M(0x8a9096, TX?.steel), pil = M(0xa09e98, TX?.concrete), inner = M(0x8c887f, TX?.concrete), innerF = M(0x6a665f, TX?.concrete), cap = M(0xc4c0b8, TX?.concrete), block = M(0xffffff, blockTex());
  const panelM = [0, 1, 2].map(k => psxMaterial({ map: panelTex(k), frost: true })); let pk = 0;
  const panel = (sx, sy, sz, x, y, z, ry = 0) => { const b = new THREE.Mesh(new THREE.BoxGeometry(sx, sz, sy), panelM[(pk++ * 7 + 3) % 3]); b.position.copy(V(x, y, z)); b.rotation.y = ry; grp.add(b); return b; };
  const box = (sx, sy, sz, m, x, y, z, ry = 0) => { const b = new THREE.Mesh(uvBox(sx, sy, sz, 2), m); b.position.copy(V(x, y, z)); b.rotation.y = ry; grp.add(b); return b; };
  // box between x=xa..xb (y0..y1) whose TOP runs from za to zb and whose bottom is flat at zbot (custom 8-vertex hexahedron, world UVs)
  const wedge = (xa, xb, y0, y1, za, zb, zbot, m) => {
    const P = [[xa, y0, zbot], [xb, y0, zbot], [xb, y1, zbot], [xa, y1, zbot], [xa, y0, za], [xb, y0, zb], [xb, y1, zb], [xa, y1, za]];
    const F = [[0, 1, 5, 4], [1, 2, 6, 5], [2, 3, 7, 6], [3, 0, 4, 7], [4, 5, 6, 7], [3, 2, 1, 0]], pos = [], uv = [];
    for (const f of F) { const q = f.map(i => P[i]); const n = new THREE.Vector3().crossVectors(V(...q[1]).sub(V(...q[0])), V(...q[2]).sub(V(...q[0]))); const ax = Math.abs(n.x) > Math.abs(n.z) ? 'yz' : (Math.abs(n.y) > Math.abs(n.z) ? 'xy' : 'xz');
      const U = (p) => ax === 'yz' ? [p[1] / 2, p[2] / 2] : ax === 'xy' ? [p[0] / 2, p[1] / 2] : [p[0] / 2, p[2] / 2];
      for (const t of [[0, 1, 2], [0, 2, 3]]) for (const i of t) { const v = V(...q[i]); pos.push(v.x, v.y, v.z); uv.push(...U(q[i])); } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.computeVertexNormals();
    const mesh = new THREE.Mesh(g, m); grp.add(mesh); return mesh; };
  const pipe = (a, b, r = 0.03) => { const A = V(a[0], a[1], a[2]), B = V(b[0], b[1], b[2]), L = A.distanceTo(B), m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, L, 6), rail); m.position.copy(A).lerp(B, 0.5); m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), B.clone().sub(A).normalize()); grp.add(m); };
  const own = (pl) => { pl.tunnel = true; col.addPlatform(pl); };

  // ---- 0. clear the corridor of foreign colliders (play-area wall around the freeway, sound/barrier walls, OSM fences, trees) ----
  const zDeck = T.roof - 0.6, cc = clearCorridor(col, zDeck); console.log('tunnel: corridor cleared', JSON.stringify(cc), 'F', T.F.toFixed(2), 'roof', T.roof.toFixed(2), 'GE', T.GE.toFixed(2), 'GW', T.GW.toFixed(2));

  // ---- 1. tunnel box under the freeway: floor, 2 m side walls up to the deck, ceiling slab, roof patch in the terrain material ----
  const L = T.x1 - T.x0, xc = (T.x0 + T.x1) / 2, topC = T.F + T.clear;
  box(L, T.w, 0.3, innerF, xc, T.yc, T.F - 0.15);
  for (const s of [-1, 1]) { const yw = s < 0 ? Y0 - CAPW / 2 : Y1 + CAPW / 2;
    box(L, CAPW, T.roof - 0.05 - (T.F - 0.3), inner, xc, yw, (T.roof - 0.05 + T.F - 0.3) / 2);
    box(L - 0.2, 0.06, 0.22, M(0x9a6a2a), xc, s < 0 ? Y0 + 0.02 : Y1 - 0.02, T.F + 0.11);      // painted kick strip (keeps the wall/floor seam from reading as a void)
    col.addSeg([T.x0 - 0.3, s < 0 ? Y0 : Y1], [T.x1 + 0.3, s < 0 ? Y0 : Y1], { zTop: topC, zBot: T.F - 1, kind: 'wall' }); }
  box(L, T.w, T.roof - 0.05 - topC, M(0x4a4844, TX?.concrete), xc, T.yc, (T.roof - 0.05 + topC) / 2);   // ceiling slab (dark underside)
  own(flatPl(T.x0 - 0.01, T.x1 + 0.01, Y0, Y1, T.F));
  // roof patch: same 2 m triangulation + heights as the terrain around it, drawn with the terrain material, so the freeway reads untouched
  if (terrainMat) { const st = ground.step, i0 = Math.round((T.x0 - ground.x0) / st), i1 = Math.round((T.x1 - ground.x0) / st), j0 = Math.round((Y0 - CAPW - ground.y0) / st), j1 = Math.round((Y1 + CAPW - ground.y0) / st);
    const Wn = i1 - i0 + 1, Hn = j1 - j0 + 1, pos = new Float32Array(Wn * Hn * 3), nor = new Float32Array(Wn * Hn * 3), hO = (i, j) => { const k = j * ground.w + i; return saved.has(k) ? saved.get(k) : ground.H[k]; };
    for (let j = 0; j < Hn; j++) for (let i = 0; i < Wn; i++) { const gi = i0 + i, gj = j0 + j, k = j * Wn + i; pos[k * 3] = ground.x0 + gi * st; pos[k * 3 + 1] = hO(gi, gj) + 0.005; pos[k * 3 + 2] = -(ground.y0 + gj * st);
      const n = new THREE.Vector3(hO(gi - 1, gj) - hO(gi + 1, gj), 2 * st, -(hO(gi, gj - 1) - hO(gi, gj + 1))).normalize(); nor[k * 3] = n.x; nor[k * 3 + 1] = n.y; nor[k * 3 + 2] = n.z; }
    const id = []; for (let j = 0; j < Hn - 1; j++) for (let i = 0; i < Wn - 1; i++) { const a = j * Wn + i, b = a + 1, c = a + Wn, d = c + 1; id.push(a, b, d, a, d, c); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(Wn * Hn * 2), 2)); g.setIndex(id);
    const pm = new THREE.Mesh(g, terrainMat); pm.name = 'tunnelRoof'; grp.add(pm);
    own(fnPl(T.x0, T.x1, Y0 - CAPW, Y1 + CAPW, (x, y) => { const fx = (x - ground.x0) / st, fy = (y - ground.y0) / st, i = Math.floor(fx), j = Math.floor(fy), a = fx - i, b = fy - j, h00 = hO(i, j), h10 = hO(i + 1, j), h01 = hO(i, j + 1), h11 = hO(i + 1, j + 1); return a >= b ? h00 + (h10 - h00) * a + (h11 - h10) * b : h00 + (h11 - h01) * a + (h01 - h00) * b; }));
  }
  // ceiling lights (lit day and night) + cable tray
  for (let x = T.x0 + 2.5; x < T.x1 - 1; x += 4.5) { box(1.2, 0.3, 0.06, new THREE.MeshBasicMaterial({ color: 0xfff2d0 }), x, T.yc, topC - 0.04); box(1.3, 0.4, 0.04, M(0x7a7a78, TX?.steel), x, T.yc, topC - 0.01);
    DAY?.addLight({ pos: V(x, T.yc, T.F + 2.6), col: new THREE.Color(0.62, 0.58, 0.5), r: 7, k: () => 1 }); }
  box(L, 0.18, 0.1, M(0x5e6062, TX?.steel), xc, Y1 - 0.4, topC - 0.06);
  // inside handrails (grind lines in tunnelRails)
  for (const y of [Y0 + 0.12, Y1 - 0.12]) { pipe([T.x0 + 0.8, y, T.F + 0.85], [T.x1 - 0.8, y, T.F + 0.85], 0.03); for (let x = T.x0 + 0.8; x <= T.x1 - 0.79; x += 3.0) pipe([x, y + (y < T.yc ? -0.1 : 0.1), T.F + 0.85], [x, y, T.F + 0.85], 0.02); }

  // ---- 2. portal head walls with parapet + railing on the deck ----
  for (const [px, o] of [[T.x0, -1], [T.x1, 1]]) {
    const hh = T.roof + 0.55 - topC, bx = px + o * 0.25;
    box(0.5, T.w + 2 * CAPW, hh, conc, bx, T.yc, topC + hh / 2);
    box(0.62, T.w + 2 * CAPW + 0.1, 0.12, cap, bx, T.yc, T.roof + 0.61);
    box(0.3, T.w + 0.2, 0.3, cap, px + o * 0.62, T.yc, topC + 0.15);                                                            // lintel lip
    for (const yy of [Y0 + 0.12, Y1 - 0.12]) box(0.3, 0.24, T.clear + 0.3, cap, px + o * 0.62, yy, T.F + (T.clear + 0.3) / 2);    // jambs
    pipe([bx, Y0 - CAPW, T.roof + 1.55], [bx, Y1 + CAPW, T.roof + 1.55]); for (let y = Y0 - CAPW; y <= Y1 + CAPW + 1e-6; y += 2) pipe([bx, y, T.roof + 0.67], [bx, y, T.roof + 1.55], 0.025);
    col.addSeg([bx, Y0 - CAPW], [bx, Y1 + CAPW], { zTop: T.roof + 1.55, zBot: topC + 0.4, kind: 'rail', thin: true });
    DAY?.addLight({ pos: V(px + o * 2, T.yc, T.F + 2.4), col: new THREE.Color(0.7, 0.66, 0.55), r: 8, k: () => 0.35 + 0.65 * (DAY.n || 0) });
  }

  // ---- 3. ramps: one straight slab per side, flush with grade at the mouth; retaining walls (2 m caps), railings ----
  for (const [xa, xb, dir] of [[T.x1, T.xE, 1], [T.xW, T.x0, -1]]) {
    // slab: per 2 m (grid) piece, top exactly on the profile so the heightfield underneath (profile − 6 cm) never shows
    for (let x = xa; x < xb - 1e-6; x += 2) wedge(x, x + 2, Y0, Y1, tunnelProfile(x), tunnelProfile(x + 2), Math.min(tunnelProfile(x), tunnelProfile(x + 2)) - 0.35, floorM);
    own(rampPl(xa, xb, Y0, Y1));
    // painted centre line + a few slip-strip grooves (so the slope reads)
    for (let x = xa + 1; x < xb - 1; x += 3) { const z = tunnelProfile(x + 0.75) + 0.012, ang = Math.atan2(tunnelProfile(x + 1.5) - tunnelProfile(x), 1.5); const s = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 0.12), new THREE.MeshBasicMaterial({ color: 0xc8b25a, transparent: true, opacity: 0.55, depthWrite: false })); s.position.copy(V(x + 0.75, T.yc, z)); s.rotation.set(-Math.PI / 2, 0, 0); s.rotateOnWorldAxis(new THREE.Vector3(0, 0, 1), ang); s.renderOrder = 2; grp.add(s); }
    for (const s of [-1, 1]) { const y0 = s < 0 ? Y0 - CAPW : Y1, y1 = s < 0 ? Y0 : Y1 + CAPW, yr = s < 0 ? Y0 - 0.15 : Y1 + 0.15;
      for (let x = xa; x < xb - 1e-6; x += 2) { const za = capZ(gAt, x, s), zb = capZ(gAt, x + 2, s), zbot = Math.min(tunnelProfile(x), tunnelProfile(x + 2)) - 0.4;
        wedge(x, x + 2, y0, y1, za - 0.1, zb - 0.1, zbot, block);                                        // split-face block wall
        wedge(x - (dir < 0 && x === xa ? 0.04 : 0), x + 2 + (dir > 0 && x + 2 >= xb - 1e-6 ? 0.04 : 0), y0 - (s < 0 ? 0.05 : 0.04), y1 + (s > 0 ? 0.05 : 0.04), za, zb, Math.min(za, zb) - 0.1, cap);   // concrete cap (walkable, ledge-able)
        col.addSeg([x, yr], [x + 2, yr], { zTop: Math.max(za, zb) + 1.0, kind: 'rail', thin: true });
        // pipe railing on the cap's inner edge
        pipe([x, yr, za + 1.0], [x + 2, yr, zb + 1.0]); pipe([x, yr, za + 0.5], [x + 2, yr, zb + 0.5], 0.02); pipe([x, yr, za], [x, yr, za + 1.0], 0.025);
      }
      own(fnPl(xa, xb, y0, y1, (x) => { const i = Math.floor((x - xa) / 2), x0 = xa + i * 2; const za = capZ(gAt, x0, s), zb = capZ(gAt, x0 + 2, s); return za + (zb - za) * (x - x0) / 2; }));
      pipe([xb, yr, capZ(gAt, xb, s)], [xb, yr, capZ(gAt, xb, s) + 1.0], 0.025);
    }
    // mouth: low bollards keep the line readable but leave a 4 m car gap
    const mx = dir > 0 ? xb - 0.4 : xa + 0.4; for (const yy of [Y0 + 0.5, Y1 - 0.5]) { box(0.2, 0.2, 0.9, M(0xe8c020), mx, yy, tunnelProfile(mx) + 0.45); col.addCircle(mx, yy, 0.14, { zTop: tunnelProfile(mx) + 0.9, kind: 'pole' }); }
  }
  // ---- sound walls: tall tan split-face block with grey square pilasters on a concrete base (both sides of the freeway) ----
  const wallRun = (x, ya, yb, h = 4.0) => { for (let y = ya; y < yb; y += 3.2) { const y2 = Math.min(yb, y + 3.2), z = gOrig(x, (y + y2) / 2); box(0.3, y2 - y, 0.5, concD, x, (y + y2) / 2, z + 0.25); panel(0.25, y2 - y, h - 0.5, x, (y + y2) / 2, z + 0.5 + (h - 0.5) / 2); box(0.45, 0.45, h + 0.15, pil, x, y, z + (h + 0.15) / 2); box(0.58, 0.58, 0.1, cap, x, y, z + h + 0.2); box(0.32, y2 - y, 0.08, cap, x, (y + y2) / 2, z + h + 0.04); col.addSeg([x, y], [x, y2], { zTop: z + h, zBot: z - 0.6, kind: 'wall' }); } };
  wallRun(-593.6, 400, 520); wallRun(-619.8, 392, 432);
  // west: the wall curves around the end of the cul-de-sac, then a weathered grey privacy fence with a lattice top along the back yard
  { const cx = -628.5, cy = 434, r = 8.8; let prev = null; for (let a = 0; a <= Math.PI * 0.95; a += Math.PI / 10) { const x = cx + Math.cos(a) * r, y = cy - Math.sin(a) * r * 0 + Math.sin(-a) * 0 + (a < Math.PI / 2 ? -Math.sin(a) * r : -Math.sin(a) * r); if (prev) { const z = gOrig(x, y), mxp = (x + prev[0]) / 2, myp = (y + prev[1]) / 2, len = Math.hypot(x - prev[0], y - prev[1]), ang = Math.atan2(y - prev[1], x - prev[0]); const seg = panel(len, 0.25, 3.5, mxp, myp, z + 2.0, ang); col.addSeg(prev, [x, y], { zTop: z + 4, kind: 'wall' }); box(0.45, 0.45, 3.9, pil, x, y, z + 1.95); box(0.58, 0.58, 0.1, cap, x, y, z + 3.95); box(len, 0.32, 0.08, cap, mxp, myp, z + 3.79, ang); box(len, 0.34, 0.5, concD, mxp, myp, z + 0.25, ang); } prev = [x, y]; } }
  { const wood = M(0x8a8478), lat = M(0x9a948a); for (let x = -637.5; x > -660; x -= 2.4) { const z = gOrig(x, 425.5); box(2.4, 0.06, 1.55, wood, x - 1.2, 425.5, z + 0.78); box(2.4, 0.04, 0.35, lat, x - 1.2, 425.5, z + 1.75); box(0.1, 0.1, 2.0, wood, x, 425.5, z + 1.0); col.addSeg([x, 425.5], [x - 2.4, 425.5], { zTop: z + 1.9, kind: 'fence' }); } }
  // ---- east end dressing (Apr 2009): wooden power pole + lines, utility box, street lamp, rusty dumpster, blue bin ----
  { const z = gOrig(-576, 440), wood = M(0x5a4632);
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.17, 11, 7), wood); pole.position.copy(V(-575.2, 441.0, z + 5.5)); grp.add(pole); box(2.4, 0.12, 0.12, wood, -575.2, 441.0, z + 10.2, Math.PI / 2); col.addCircle(-575.2, 441, 0.2, { kind: 'pole' });
    box(0.6, 0.45, 1.2, M(0x6e7a6a), -577.2, 440.0, z + 0.6); col.addBox(-577.2, 440, 0.6, 0.45, 0, { zTop: z + 1.2, kind: 'box' });
    { const dz = gOrig(-580.5, 451.5), rust = M(0x7a5236, TX?.steel), lid = M(0x2a3a2a, TX?.steel);   // rusty front-load dumpster: body, sloped lids, fork pockets, casters
      box(1.9, 1.15, 1.05, rust, -580.5, 451.5, dz + 0.68); box(1.95, 0.7, 0.06, lid, -580.5, 451.75, dz + 1.25); box(1.95, 0.55, 0.06, lid, -580.5, 451.15, dz + 1.18);
      for (const sx of [-0.6, 0.6]) box(0.18, 1.3, 0.14, M(0x5a3a26, TX?.steel), -580.5 + sx, 451.5, dz + 0.9); for (const sx of [-0.8, 0.8]) for (const sy of [-0.45, 0.45]) box(0.1, 0.1, 0.16, M(0x1a1a1a), -580.5 + sx, 451.5 + sy, dz + 0.08); } col.addBox(-580.5, 451.5, 1.9, 1.3, 0, { zTop: gOrig(-580.5, 451.5) + 1.3, kind: 'dumpster' });
    { const bz = gOrig(-582.6, 451.6); box(0.58, 0.68, 0.95, M(0x2a5ab0, TX?.steel), -582.6, 451.6, bz + 0.52); box(0.64, 0.74, 0.07, M(0x24509c, TX?.steel), -582.6, 451.6, bz + 1.02); }
    const lp = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.09, 7.5, 6), M(0x6a6e70)); lp.position.copy(V(-577.5, 435.5, z + 3.75)); grp.add(lp); box(1.6, 0.18, 0.12, M(0x6a6e70), -578.3, 435.5, z + 7.4); box(0.5, 0.25, 0.15, new THREE.MeshBasicMaterial({ color: 0xfff0c8 }), -579.0, 435.5, z + 7.3);
    DAY?.addLight({ pos: V(-579, 435.5, z + 6.5), col: new THREE.Color(0.0, 0.0, 0.0), r: 1, k: () => 0 });   // the grid is down: street lamps are dark
  }
  // ---- west end dressing (May 2014): curving concrete sidewalk to the cul-de-sac curb, lamp post, manhole ----
  { const z = gOrig(-630, 437);
    for (let k = 0; k < 6; k++) { const a = k / 5, x = -623.5 - a * 6.5, y = 439.2 - Math.sin(a * Math.PI / 2) * 1.8; box(1.6, 1.8, 0.08, floorM, x, y, gOrig(x, y) + 0.04, -a * 0.8); }
    const lp = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.09, 7.5, 6), M(0x6a6e70)); lp.position.copy(V(-627.0, 438.6, z + 3.75)); grp.add(lp); col.addCircle(-627, 438.6, 0.15, { kind: 'pole' });
    const mh = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.35, 0.03, 12), M(0x3a3836)); mh.position.copy(V(-632.5, 435.0, gOrig(-632.5, 435) + 0.02)); grp.add(mh);
    box(0.18, 0.18, 0.95, M(0xe8c020), -625.0, 433.2, gOrig(-625, 433.2) + 0.48);   // yellow bollard
  }
  // ---- cul-de-sac (dcf56467, May 2014): blue-grey siding bungalow behind the lattice fence, small garage with a green roof ----
  { const gable = (x, y, L, W, ang, z, rise, m) => { const sh = new THREE.Shape(); sh.moveTo(-W / 2 - 0.35, 0); sh.lineTo(W / 2 + 0.35, 0); sh.lineTo(0, rise); sh.closePath();
      const g = new THREE.ExtrudeGeometry(sh, { depth: L + 0.5, bevelEnabled: false }); g.translate(0, 0, -(L + 0.5) / 2); const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) / 2, uv.getY(i) / 2);
      const r = new THREE.Mesh(g, m); r.position.copy(V(x, y, z)); r.rotation.y = ang + Math.PI / 2; grp.add(r); return r; };
    const house = (x, y, L, W, ang, e, wallM, roofM, trimM, rise) => { const z = gOrig(x, y);
      const b = box(L, W, e + 0.6, wallM, x, y, z + (e + 0.6) / 2 - 0.3, ang); gable(x, y, L, W, ang, z + e + 0.3, rise, roofM);
      box(L + 0.1, W + 0.1, 0.25, trimM, x, y, z + e + 0.2, ang);                                               // fascia band
      box(L + 0.2, W + 0.2, 0.35, M(0x8a867e, TX?.concrete), x, y, z - 0.05, ang);                              // foundation strip
      col.addBox(x, y, L, W, ang, { zTop: z + e + rise, kind: 'building' }); return { z, b }; };
    const sid = M(0x7d8b96, TX?.planks), shing = M(0x4a4a4c, TX?.roofs), wht = M(0xe8e6e0), glass = M(0x2a3440);
    const H = house(-644.8, 415.33, 8.92, 6.78, 1.55, 3.0, sid, shing, wht, 1.9);
    // windows with white trim on the street (north) face
    const ca = Math.cos(1.55), sa = Math.sin(1.55);   // windows with white trim on the north end facing the cul-de-sac + one on the long side
    for (const v of [-1.6, 1.6]) { const px = -644.8 + ca * (8.92 / 2 + 0.04) - sa * v, py = 415.33 + sa * (8.92 / 2 + 0.04) + ca * v;
      box(1.3, 0.06, 1.25, wht, px, py, H.z + 1.6, 1.55 + Math.PI / 2); box(1.1, 0.08, 1.05, glass, px + ca * 0.02, py + sa * 0.02, H.z + 1.6, 1.55 + Math.PI / 2); }
    { const px = -644.8 - sa * (6.78 / 2 + 0.04), py = 415.33 + ca * (6.78 / 2 + 0.04); box(1.6, 0.06, 1.25, wht, px, py, H.z + 1.6, 1.55); box(1.4, 0.08, 1.05, glass, px - sa * 0.02, py + ca * 0.02, H.z + 1.6, 1.55); }
    const gar = house(-659.0, 401.26, 10.17, 7.3, 3.12, 2.4, M(0xd8d4c8, TX?.planks), M(0x3e6a3a, TX?.roofs), wht, 1.3);
    box(0.06, 2.8, 2.1, M(0xcfcac0, TX?.steel), -659.0 + 10.17 / 2 + 0.04, 401.26, gar.z + 1.05, 0);         // overhead door on the lane end
  }
  grp.traverse(o => { if (o.isMesh) { o.frustumCulled = false; } }); scene.add(grp); return grp;
}
export const TUNNEL = T;
// OSM footprints at the cul-de-sac rebuilt by hand from the May 2014 reverse view (dcf56467): blue-grey bungalow + green-roof garage
export const TUNNEL_REPLACES = new Set([1452749599, 1452744398]);
