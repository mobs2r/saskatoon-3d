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
const T = { yc: 445, w: 6, x0: -622, x1: -590, xW: -634, xE: -576, F: 10.4, clear: 3.2, GE: 14.3, GW: 12.8, roof: 14.0 };
const Y0 = T.yc - T.w / 2, Y1 = T.yc + T.w / 2;              // 442 / 448: inner wall faces (grid rows)
const CAPW = 2;                                               // retaining-wall thickness = one heightfield cell
// is (x,y) inside the corridor footprint (pits + tunnel), optionally including the wall caps (m = margin)
export function inTunnelZone(x, y, m = 0, caps = true) { const e = caps ? CAPW : 0; return x > T.xW - m && x < T.xE + m && y > Y0 - e - m && y < Y1 + e + m; }
export function inTunnelBox(x, y, h) { return x > T.x0 - 0.6 && x < T.x1 + 0.6 && y > Y0 - 0.2 && y < Y1 + 0.2 && h < T.F + T.clear + 0.2; }
// Entrances (user ref t324u, 115 11th St E): compact SWITCHBACK wheelchair ramp + STAIRCASE in each pit, pedestrian/board only.
// Lanes across the pit (south→north): B = upper ramp leg (grade at the portal end, exits south onto the curved sidewalk),
// A = lower leg (tunnel floor at the portal → turn landing at the far end), S = stairs (floor → grade at the far end, exits there).
const LB = [Y0, Y0 + 1.9], D1 = [Y0 + 1.9, Y0 + 2.2], LA = [Y0 + 2.2, Y0 + 4.1], D2 = [Y0 + 4.1, Y0 + 4.4], LS = [Y0 + 4.4, Y1];
export function tunnelProfile() { return T.F; }               // pit floor (heightfield carve level)
export function sideGeo(dir) {
  const px = dir > 0 ? T.x1 : T.x0, L = dir > 0 ? T.xE - T.x1 : T.x0 - T.xW, G = dir > 0 ? T.GE : T.GW, F = T.F, mid = (F + G) / 2;
  const tA = L - 2.4, tE = L - 0.4, nS = Math.ceil((G - F) / 0.17), uS1 = L - 4, uS0 = uS1 - nS * 0.3;
  const hA = (u) => u <= 4 ? F : u >= tA ? mid : F + (mid - F) * (u - 4) / (tA - 4);
  const GB = (dir > 0 ? T.GBE : T.GBW) ?? G;
  const hB = (u) => u <= 4 ? GB : u >= tA ? mid : GB + (mid - GB) * (u - 4) / (tA - 4);
  const hS = (u) => u <= uS0 ? F : u >= uS1 ? G : F + (G - F) * (u - uS0) / (uS1 - uS0);
  const X = (u) => px + dir * u, U = (x) => (x - px) * dir;
  const d1 = (u) => hB(u) + 0.1, d2 = (u) => Math.max(hS(u), hA(u)) + 0.1;
  const brk = (a, b) => { const s = new Set([a, b]); for (let u = Math.ceil(a / 2) * 2; u < b; u += 2) s.add(u); for (const k of [0.5, 4, tA, tE, uS0, uS1, L - 4]) if (k > a && k < b) s.add(k); return [...s].sort((p, q) => p - q); };
  return { dir, px, L, G, F, mid, tA, tE, nS, uS0, uS1, hA, hB, hS, X, U, d1, d2, brk };
}
const sideOf = (x) => x > T.x1 - 0.01 ? sideGeo(1) : x < T.x0 + 0.01 ? sideGeo(-1) : null;
// wall-cap top (absolute) at x on side s (-1 south, +1 north): never below grade, ≥ 35 cm over the lane beside it (flush at the south exit)
function capZ(gAt, x, s) { const ya = s < 0 ? Y0 - CAPW : Y1 + CAPW, yb = s < 0 ? Y0 - CAPW - 2 : Y1 + CAPW + 2, g = Math.max(gAt(x, ya), gAt(x, yb) - 0.25), d = sideOf(x); if (!d) return g + 0.1;
  const u = d.U(x); if (s < 0 && u > 0.45 && u < 3.85) return Math.max(g, d.hB(u)) + 0.02;   // flush walk-out at the south opening
  return Math.max(g, s < 0 ? d.hB(u) + (u < 4 ? 0 : 0.35) : d.hS(u) + 0.35) + 0.1; }
export function tunnelRails(gAt) {
  const out = [];
  for (const dir of [1, -1]) { const d = sideGeo(dir), P = (u0, u1, y, f) => d.brk(u0, u1).map(u => [d.X(u), y, f(u)]);
    out.push(['rail_abs', P(3.8, d.L, Y0 - 0.15, u => capZ(gAt, d.X(u), -1) + 1.0)]);
    out.push(['rail_abs', P(0, d.L, Y1 + 0.15, u => capZ(gAt, d.X(u), 1) + 1.0)]);
    out.push(['rail_abs', P(0.6, d.tA - 0.2, (D1[0] + D1[1]) / 2, u => d.d1(u) + 0.95)]);
    out.push(['rail_abs', P(0.6, d.L - 0.2, (D2[0] + D2[1]) / 2, u => d.d2(u) + 0.95)]);
    const ze = Math.max(gAt(d.X(d.L), Y0), d.mid + 0.35) + 0.1 + 1.0; out.push(['rail_abs', [[d.X(d.L - 0.2), Y0, ze], [d.X(d.L - 0.2), D2[1], ze]]]);
  }
  for (const y of [Y0 + 0.12, Y1 - 0.12]) out.push(['rail_abs', [[T.x0 + 0.8, y, T.F + 0.85], [T.x1 - 0.8, y, T.F + 0.85]]]);   // wall handrails inside
  return out;
}
export function carveTunnel(ground) {
  const H = ground.H, saved = new Map(), st = ground.step, gw = ground.w;
  const idx = (x, y) => Math.round((y - ground.y0) / st) * gw + Math.round((x - ground.x0) / st);
  const cols = []; for (let x = T.xW + st; x <= T.xE - st + 1e-6; x += st) cols.push(x);   // far columns stay at grade (end walls sit on them)
  const rows = []; for (let y = Y0; y <= Y1 + 1e-6; y += st) rows.push(y);
  // permanent fill: the LiDAR still has the old switchback pit just outside the new walls — bring it back to grade
  for (const x of cols) { const s = H[idx(x, Y0 - 6)], n = H[idx(x, Y1 + 6)];
    for (const y of [Y0 - 4, Y0 - 2]) { const k = idx(x, y); H[k] = Math.max(H[k], s); }
    for (const y of [Y1 + 2, Y1 + 4]) { const k = idx(x, y); H[k] = Math.max(H[k], n); } }
  let roof = Infinity; for (let x = T.x0; x <= T.x1 + 1e-6; x += st) roof = Math.min(roof, H[idx(x, Y0 - 2)], H[idx(x, Y1 + 2)]);
  T.roof = roof; T.F = Math.min(11.0, roof - T.clear - 0.5);
  const avg = (x) => { let s = 0; for (const y of rows) s += H[idx(x, y)]; return s / rows.length; };
  T.GE = avg(T.xE); T.GW = avg(T.xW);
  // lane B tops out at the portal end and walks out south onto the sidewalk: match that grade (board test found a 1.2 m step on the W side)
  T.GBE = Math.max(H[idx(T.x1 + 2, Y0 - 4)], H[idx(T.x1 + 4, Y0 - 4)]); T.GBW = Math.max(H[idx(T.x0 - 2, Y0 - 4)], H[idx(T.x0 - 4, Y0 - 4)]);
  const apply = () => { for (const x of cols) for (const y of rows) { const k = idx(x, y); if (!saved.has(k)) saved.set(k, H[k]); H[k] = T.F - 0.06; } };
  apply();
  // restore only under the freeway (the motorway ribbons drape at grade); the pits stay carved so footways sink under the ramp slab
  return { restore() { for (const [k, v] of saved) { const x = ground.x0 + (k % gw) * st; if (x >= T.x0 && x <= T.x1) H[k] = v; } }, recarve: apply, saved, T };
}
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
    const y = H - (r + 1) * bh, v = 0.84 + rnd() * 0.2 + (rnd() < 0.04 ? 0.12 : 0); g.fillStyle = `rgb(${158 * v | 0},${128 * v | 0},${98 * v | 0})`; g.fillRect(x + 1.5, y + 1.5, bw - 3, bh - 3);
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
  // M10 visual pass: real weathered cast-in-place concrete (form-panel joints, tie holes, drip streaks; 1 tile = 2 m) everywhere in the corridor
  const TC = new THREE.TextureLoader().load('tex/tunnel_concrete.png'); TC.wrapS = TC.wrapT = THREE.RepeatWrapping; TC.colorSpace = THREE.SRGBColorSpace; TC.anisotropy = 4; TX = Object.assign({}, TX, { concrete: TC });
  const conc = M(0xccd4ea, TX?.concrete),   /* M10d: cool-shifted so it reads grey under the warm pit light (was 0xd8d4cc) */ concD = M(0x9a968e, TX?.concrete), floorM = M(0xa8a49a, TX?.concrete), rail = M(0x8a9096, TX?.steel), pil = M(0x4e4036, TX?.concrete), inner = M(0xbcc4da, TX?.concrete), innerF = M(0x9a958a, TX?.concrete), cap = M(0xe0dcd2, TX?.concrete), block = M(0xffffff, blockTex());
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
    box(L - 0.2, 0.08, 0.35, M(0x6a665e, TX?.concrete), xc, s < 0 ? Y0 + 0.03 : Y1 - 0.03, T.F + 0.17);      // grimy splash/kick band at the wall foot (was a painted orange strip)
    col.addSeg([T.x0 - 0.3, s < 0 ? Y0 : Y1], [T.x1 + 0.3, s < 0 ? Y0 : Y1], { zTop: topC, zBot: T.F - 1, kind: 'wall' }); }
  box(L, T.w, T.roof - 0.05 - topC, new THREE.MeshBasicMaterial({ map: TX.concrete, color: 0xe0dcd2 }), xc, T.yc, (T.roof - 0.05 + topC) / 2);   // ceiling slab: unlit-bright soffit (reads as lit by the fixtures)
  own(flatPl(T.x0 - 0.01, T.x1 + 0.01, Y0, Y1, T.F));
  // roof patch: same 2 m triangulation + heights as the terrain around it, drawn with the terrain material, so the freeway reads untouched
  if (terrainMat) { const st = ground.step, i0 = Math.round((T.x0 - ground.x0) / st), i1 = Math.round((T.x1 - ground.x0) / st), j0 = Math.round((Y0 - CAPW - ground.y0) / st), j1 = Math.round((Y1 + CAPW - ground.y0) / st);
    const Wn = i1 - i0 + 1, Hn = j1 - j0 + 1, pos = new Float32Array(Wn * Hn * 3), nor = new Float32Array(Wn * Hn * 3), hO = (i, j) => { const k = j * ground.w + i; return saved.has(k) ? saved.get(k) : ground.H[k]; };
    for (let j = 0; j < Hn; j++) for (let i = 0; i < Wn; i++) { const gi = i0 + i, gj = j0 + j, k = j * Wn + i; pos[k * 3] = ground.x0 + gi * st; pos[k * 3 + 1] = hO(gi, gj) - 0.06;   // under the restored terrain + road ribbons (it was drawing grass over the freeway lanes: the 'lighter patch') pos[k * 3 + 2] = -(ground.y0 + gj * st);
      const n = new THREE.Vector3(hO(gi - 1, gj) - hO(gi + 1, gj), 2 * st, -(hO(gi, gj - 1) - hO(gi, gj + 1))).normalize(); nor[k * 3] = n.x; nor[k * 3 + 1] = n.y; nor[k * 3 + 2] = n.z; }
    const id = []; for (let j = 0; j < Hn - 1; j++) for (let i = 0; i < Wn - 1; i++) { const a = j * Wn + i, b = a + 1, c = a + Wn, d = c + 1; id.push(a, b, d, a, d, c); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(Wn * Hn * 2), 2)); g.setIndex(id);
    const pm = new THREE.Mesh(g, terrainMat); pm.name = 'tunnelRoof'; grp.add(pm);
    own(fnPl(T.x0, T.x1, Y0 - CAPW, Y1 + CAPW, (x, y) => { const fx = (x - ground.x0) / st, fy = (y - ground.y0) / st, i = Math.floor(fx), j = Math.floor(fy), a = fx - i, b = fy - j, h00 = hO(i, j), h10 = hO(i + 1, j), h01 = hO(i, j + 1), h11 = hO(i + 1, j + 1); return a >= b ? h00 + (h10 - h00) * a + (h11 - h10) * b : h00 + (h11 - h01) * a + (h01 - h00) * b; }));
  }
  // ceiling lights (lit day and night) + cable tray
  for (let x = T.x0 + 2.5; x < T.x1 - 1; x += 4.5) { box(1.2, 0.3, 0.06, new THREE.MeshBasicMaterial({ color: 0xfff2d0 }), x, T.yc, topC - 0.04); box(1.3, 0.4, 0.04, M(0x7a7a78, TX?.steel), x, T.yc, topC - 0.01);
    DAY?.addLight({ pos: V(x, T.yc, T.F + 2.6), col: new THREE.Color(0.95, 0.9, 0.78), r: 8, k: () => 1 }); }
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

  // ---- 3. entrances: switchback ramp (2 legs + landings) + staircase per pit, retaining walls with caps, pipe railings ----
  // M10b materials from the City 2020 audit photos (Figs 7-163/7-167): smooth light-grey poured-concrete U-channel walls, galvanised
  // two-rail pipe handrails on posts with bolted base plates, a small dark fixture box on the end wall, drifted leaf litter at the wall feet
  const wallC = M(0xc2cbe0, TX?.concrete),   // M10d: cooler grey so the poured concrete still reads grey (not khaki) under the warm sodium/sun light
   plateM = M(0x9aa0a4, TX?.steel), leafM = M(0x6a5844, TX?.leaves || TX?.concrete);
  const chainTex = (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'); g.strokeStyle = 'rgba(150,152,150,1)'; g.lineWidth = 3; g.beginPath(); g.moveTo(0, 32); g.lineTo(32, 0); g.lineTo(64, 32); g.lineTo(32, 64); g.closePath(); g.stroke(); const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; return t; })();
  const chainM = new THREE.MeshBasicMaterial({ map: chainTex, transparent: true, alphaTest: 0.4, side: THREE.DoubleSide, color: 0xb0b2ae });
  const quad = (a, b, c, e, m, us = 1, vs = 1) => { const P = [a, b, c, e].map(p => V(...p)); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([...P[0].toArray(), ...P[1].toArray(), ...P[2].toArray(), ...P[0].toArray(), ...P[2].toArray(), ...P[3].toArray()], 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, us, 0, us, vs, 0, 0, us, vs, 0, vs], 2)); grp.add(new THREE.Mesh(g, m)); };
  const hazTex = (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'); for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { g.fillStyle = (i + j) % 2 ? '#111' : '#f0c418'; g.fillRect(i * 16, j * 16, 16, 16); } return new THREE.CanvasTexture(c); })();
  for (const dir of [1, -1]) {
    const d = sideGeo(dir), { X, L, F, G } = d;
    // u-range piece → wedge in world x (handles west mirroring)
    const piece = (u0, u1, y0, y1, h0, h1, zb, m) => { const xa = X(u0), xb = X(u1); if (xa < xb) wedge(xa, xb, y0, y1, h0, h1, zb, m); else wedge(xb, xa, y0, y1, h1, h0, zb, m); };
    const run = (u0, u1, y0, y1, h, m, base = F - 0.35) => { const b = d.brk(u0, u1); for (let i = 0; i < b.length - 1; i++) piece(b[i], b[i + 1], y0, y1, h(b[i]), h(b[i + 1]), Math.min(base, h(b[i]) - 0.35, h(b[i + 1]) - 0.35), m); };
    const pl = (u0, u1, y0, y1, h) => { const xa = Math.min(X(u0), X(u1)), xb = Math.max(X(u0), X(u1)); own(fnPl(xa, xb, y0, y1, (x) => h(d.U(x)))); };
    const segs = (u0, u1, y, top, kind = 'rail') => { const b = d.brk(u0, u1); for (let i = 0; i < b.length - 1; i++) col.addSeg([X(b[i]), y], [X(b[i + 1]), y], { zTop: Math.max(top(b[i]), top(b[i + 1])), kind, thin: true }); };
    const rails = (u0, u1, y, top, posts = true) => { const b = d.brk(u0, u1); for (let i = 0; i < b.length - 1; i++) { const a = [X(b[i]), y, top(b[i])], c = [X(b[i + 1]), y, top(b[i + 1])]; pipe(a, c); pipe([a[0], y, a[2] - 0.45], [c[0], y, c[2] - 0.45], 0.02); }
      if (posts) for (let u = u0; u <= u1 + 1e-6; u += 1.5) { pipe([X(u), y, top(u) - 0.95], [X(u), y, top(u)], 0.025); box(0.16, 0.16, 0.02, plateM, X(u), y, top(u) - 0.94); } };
    // lane B (upper leg + top landing at the portal, exits south) — starts at the head-wall face
    run(0.5, d.tA, LB[0], LB[1], d.hB, floorM); pl(0.5, d.tA, LB[0], LB[1], d.hB);
    box(0.5, D1[1] - Y0, T.clear + 0.35, conc, X(0.25), (Y0 + D1[1]) / 2, (F - 0.35 + F + T.clear) / 2);   // pier under the head wall beside the landing (no void in the mouth corner)
    for (const u of [0, 0.5]) col.addSeg([X(u), Y0], [X(u), D1[1]], { zTop: T.roof + 0.6, zBot: F - 1, kind: 'wall' });
    // turn landing (A + B + divider strip) and lane A (lower leg from the tunnel floor)
    run(d.tA, d.tE, LB[0], LA[1], () => d.mid, floorM); pl(d.tA, d.tE, LB[0], LA[1], () => d.mid);
    run(0, d.tA, LA[0], LA[1], d.hA, floorM); pl(0, d.tA, LA[0], LA[1], d.hA);
    // lane S: floor, stairs (individual treads, physics = smooth slope), top landing open at the far end
    run(0, d.uS0, LS[0], LS[1], () => F, floorM); run(d.uS1, L, LS[0], LS[1], () => G, floorM); pl(0, L, LS[0], LS[1], d.hS);
    for (let k = 0; k < d.nS; k++) { const u0 = d.uS0 + k * 0.3, z = F + (G - F) * (k + 1) / d.nS; piece(u0, u0 + 0.3, LS[0], LS[1], z, z, F - 0.35, k % 2 ? floorM : cap); }
    // dividers (solid, capped) + pipe rails; chain-link on the stair side
    run(0.5, d.tA, D1[0], D1[1], d.d1, conc); segs(0.5, d.tA, (D1[0] + D1[1]) / 2, u => d.d1(u) + 0.95); rails(0.6, d.tA - 0.2, (D1[0] + D1[1]) / 2, u => d.d1(u) + 0.95);
    run(0, L, D2[0], D2[1], d.d2, conc); segs(0, L, (D2[0] + D2[1]) / 2, u => d.d2(u) + 0.95); rails(0.6, L - 0.2, (D2[0] + D2[1]) / 2, u => d.d2(u) + 0.95);
    { const b = d.brk(Math.max(0.6, d.uS0 - 0.6), Math.min(L - 0.2, d.uS1 + 0.6)), y = (D2[0] + D2[1]) / 2 + 0.06; for (let i = 0; i < b.length - 1; i++) { const u0 = b[i], u1 = b[i + 1], z0 = d.d2(u0), z1 = d.d2(u1), w = Math.abs(u1 - u0); quad([X(u0), y, z0], [X(u1), y, z1], [X(u1), y, z1 + 0.93], [X(u0), y, z0 + 0.93], chainM, w / 0.12, 0.93 / 0.12); } }
    // far-end retaining wall across the turn landing (lanes B + A); the stairs lane stays open to grade
    { const ze = Math.max(gAt(X(L), Y0), d.mid + 0.35) + 0.1; piece(d.tE, L, Y0, D2[1], ze, ze, d.mid - 0.4, wallC); piece(d.tE - 0.02, L + 0.02, Y0 - 0.02, D2[1] + 0.02, ze + 0.08, ze + 0.08, ze - 0.02, cap);
      col.addSeg([X(L - 0.2), Y0], [X(L - 0.2), D2[1]], { zTop: ze + 1.0, kind: 'rail', thin: true }); pipe([X(L - 0.2), Y0, ze + 1.0], [X(L - 0.2), D2[1], ze + 1.0]); pipe([X(L - 0.2), Y0, ze + 0.55], [X(L - 0.2), D2[1], ze + 0.55], 0.02); for (let y = Y0; y <= D2[1] + 1e-6; y += 1.5) pipe([X(L - 0.2), y, ze], [X(L - 0.2), y, ze + 1.0], 0.025); }
    // end-wall fixture box (audit Fig 7-167) facing down the lower leg, and leaf litter drifted along the wall feet
    { const ze = d.mid; box(0.06, 0.24, 0.3, M(0x2a2a2c), X(d.tE) - dir * 0.03, (LA[0] + LA[1]) / 2, ze + 1.55); }
    { const lf = (ua, ub, y0, y1, h) => { const b = d.brk(ua, ub); for (let i = 0; i < b.length - 1; i++) piece(b[i], b[i + 1], y0, y1, h(b[i]) + 0.018, h(b[i + 1]) + 0.018, Math.min(h(b[i]), h(b[i + 1])) - 0.02, leafM); };
      lf(0.6, d.tA, LB[0], LB[0] + 0.3, d.hB); lf(0, d.tA, LA[1] - 0.28, LA[1], d.hA); lf(d.tA, d.tE - 0.05, LA[1] - 0.6, LA[1], () => d.mid); lf(0, d.uS0, LS[1] - 0.3, LS[1], () => F); lf(d.uS1, L, LS[1] - 0.35, LS[1], () => G); }
    // side retaining walls (2 m caps hide the heightfield seam); south rail opens at the ramp top (u 0.5–3.8) onto the sidewalk
    for (const s of [-1, 1]) { const y0 = s < 0 ? Y0 - CAPW : Y1, y1 = s < 0 ? Y0 : Y1 + CAPW, yr = s < 0 ? Y0 - 0.15 : Y1 + 0.15, cz = (u) => capZ(gAt, X(u), s);
      const b = d.brk(0, L); for (let i = 0; i < b.length - 1; i++) { const u0 = b[i], u1 = b[i + 1], za = cz(u0), zb = cz(u1);
        piece(u0, u1, y0, y1, za - 0.1, zb - 0.1, Math.min(za, zb) - 0.1 - (s < 0 ? Math.max(G - F, 2) + 1 : Math.max(G - F, 2) + 1), wallC);
        piece(u0 - (i === 0 ? 0 : 0), u1 + (i === b.length - 2 ? 0.04 : 0), y0 - (s < 0 ? 0.05 : 0.04), y1 + (s > 0 ? 0.05 : 0.04), za, zb, Math.min(za, zb) - 0.1, cap); }
      pl(0, L, y0, y1, cz);
      { const yo = s < 0 ? Y0 - CAPW : Y1 + CAPW; for (let i = 0; i < b.length - 1; i++) { if (s < 0 && b[i] >= 0.45 && b[i] < 3.85) continue; col.addSeg([X(b[i]), yo], [X(b[i + 1]), yo], { zTop: Math.max(cz(b[i]), cz(b[i + 1])), kind: 'wall' }); } }   // no lip at the south walk-out   // outer face (where the yard sits below the cap)
      const open = (u) => s < 0 && u > 0.45 && u < 3.85;
      for (let i = 0; i < b.length - 1; i++) { const u0 = b[i], u1 = b[i + 1]; if (open(u0) || open(u1) || (s < 0 && u0 < 3.8 && u1 > 0.5)) continue; col.addSeg([X(u0), yr], [X(u1), yr], { zTop: Math.max(cz(u0), cz(u1)) + 1.0, kind: 'rail', thin: true }); }
      rails(s < 0 ? 3.8 : 0, L, yr, u => cz(u) + 1.0); }
    for (const s of [-1, 1]) { const y0 = s < 0 ? Y0 - CAPW : Y1, y1 = s < 0 ? Y0 : Y1 + CAPW; col.addSeg([X(L), y0], [X(L), y1], { zTop: capZ(gAt, X(L), s), kind: 'wall' }); }
    // bollard in the south opening (keeps cars off the landing), hazard checker on the wall at the stair foot, grey utility box
    { const u = 2.15, x = X(u); box(0.2, 0.2, 0.9, M(0xe8c020), x, Y0 - 0.8, capZ(gAt, x, -1) + 0.45); col.addCircle(x, Y0 - 0.8, 0.14, { zTop: capZ(gAt, x, -1) + 0.9, kind: 'pole' }); }
    { const hm = new THREE.MeshBasicMaterial({ map: hazTex }); box(0.6, 0.03, 0.6, hm, X(Math.max(1.5, d.uS0 - 1.2)), Y1 - 0.02, F + 1.5); }
    if (dir < 0) { box(0.6, 0.45, 1.2, M(0x8a8e8c, TX?.steel), -627.6, 438.9, gOrig(-627.6, 438.9) + 0.6); col.addBox(-627.6, 438.9, 0.6, 0.45, 0, { zTop: gOrig(-627.6, 438.9) + 1.2, kind: 'box' }); }
  }
  // ---- sound walls: tall tan split-face block with grey square pilasters on a concrete base (both sides of the freeway) ----
  const wallRun = (x, ya, yb, H0 = 4.0, stepEnd = false) => { for (let y = ya; y < yb; y += 3.2) { const y2 = Math.min(yb, y + 3.2), z = gOrig(x, (y + y2) / 2), h = !stepEnd ? H0 : y2 >= yb - 0.01 ? H0 * 0.45 : y2 >= yb - 3.21 ? H0 * 0.72 : H0; /* M10b: steps down at its open end (read as a tall dark box end-on) */ box(0.3, y2 - y, 0.5, concD, x, (y + y2) / 2, z + 0.25); panel(0.25, y2 - y, h - 0.5, x, (y + y2) / 2, z + 0.5 + (h - 0.5) / 2); box(0.45, 0.45, h + 0.15, pil, x, y, z + (h + 0.15) / 2); box(0.58, 0.58, 0.1, cap, x, y, z + h + 0.2); box(0.32, y2 - y, 0.08, cap, x, (y + y2) / 2, z + h + 0.04); col.addSeg([x, y], [x, y2], { zTop: z + h, zBot: z - 0.6, kind: 'wall' }); } };
  wallRun(-593.6, 400, 520); wallRun(-619.8, 392, 432);
  // M10b: freeway deck detail above the tunnel (refs sv_targets/tun_*: green sign gantries on galvanised posts over the lanes)
  { const gy = 455, xa = -618.6, xb = -594.8, za = gOrig(xa, gy), zb = gOrig(xb, gy), zt = Math.max(za, zb) + 6.4, galv = M(0xa8acae, TX?.steel);
    for (const [x, z] of [[xa, za], [xb, zb]]) { box(0.35, 0.35, zt - z + 0.4, galv, x, gy, z + (zt - z + 0.4) / 2); box(0.9, 0.9, 0.4, conc, x, gy, z + 0.2); col.addCircle(x, gy, 0.3, { zTop: zt, kind: 'pole' }); }
    box(xb - xa, 0.25, 0.25, galv, (xa + xb) / 2, gy, zt); box(xb - xa, 0.25, 0.25, galv, (xa + xb) / 2, gy, zt - 1.0); for (let x = xa + 1; x < xb; x += 1.5) box(0.08, 0.08, 1.0, galv, x, gy, zt - 0.5);
    const sign = (txt, sub, x, wd) => { const c = document.createElement('canvas'); c.width = 512; c.height = 256; const g = c.getContext('2d'); g.fillStyle = '#1c6a3a'; g.fillRect(0, 0, 512, 256); g.strokeStyle = '#f0f0f0'; g.lineWidth = 8; g.strokeRect(10, 10, 492, 236); g.fillStyle = '#f4f4f4'; g.textAlign = 'center'; g.font = 'bold 64px Questrial'; g.fillText(txt, 256, 112); g.font = 'bold 46px Questrial'; g.fillText(sub, 256, 190);
      const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; for (const fy of [gy - 0.16, gy + 0.16]) { const m = new THREE.Mesh(new THREE.PlaneGeometry(wd, wd / 2), new THREE.MeshBasicMaterial({ map: t })); m.position.copy(V(x, fy, zt - 0.5)); m.rotation.y = fy < gy ? 0 : Math.PI; grp.add(m); } box(wd, 0.12, wd / 2, M(0x6a6e70, TX?.steel), x, gy, zt - 0.5); };
    sign('IDYLWYLD DR', 'DOWNTOWN', -611, 5.2); sign('HWY 11 SOUTH', 'REGINA', -601.5, 4.6); }
  // Street View (sv_targets/tun_*): black-and-yellow checkered hazard diamond on the sound wall facing the cul-de-sac approach
  { const hm = new THREE.MeshBasicMaterial({ map: hazTex, side: THREE.DoubleSide }), d = new THREE.Mesh(new THREE.PlaneGeometry(0.62, 0.62), hm), z = gOrig(-620.2, 428.5);
    d.position.copy(V(-619.98, 428.5, z + 2.3)); d.rotation.set(0, -Math.PI / 2, Math.PI / 4, 'YXZ'); grp.add(d); }
  // west: the wall curves around the end of the cul-de-sac, then a weathered grey privacy fence with a lattice top along the back yard
  { const cx = -628.5, cy = 434, r = 8.8; let prev = null; for (let a = 0; a <= Math.PI * 0.95; a += Math.PI / 10) { const x = cx + Math.cos(a) * r, y = cy - Math.sin(a) * r * 0 + Math.sin(-a) * 0 + (a < Math.PI / 2 ? -Math.sin(a) * r : -Math.sin(a) * r); if (prev) { const z = gOrig(x, y), mxp = (x + prev[0]) / 2, myp = (y + prev[1]) / 2, len = Math.hypot(x - prev[0], y - prev[1]), ang = Math.atan2(y - prev[1], x - prev[0]); const seg = panel(len, 0.25, 3.5, mxp, myp, z + 2.0, ang); col.addSeg(prev, [x, y], { zTop: z + 4, kind: 'wall' }); box(0.45, 0.45, 3.9, pil, x, y, z + 1.95); box(0.58, 0.58, 0.1, cap, x, y, z + 3.95); box(len, 0.32, 0.08, cap, mxp, myp, z + 3.79, ang); box(len, 0.34, 0.5, concD, mxp, myp, z + 0.25, ang); } prev = [x, y]; } }
  // QA vs Street View: the curve ended in a lone pilaster with a 7 m gap to the yard fence; close it with the same grey privacy fence
  { const wood = M(0x8a8478), lat = M(0x9a948a), a = [-637.2, 432.6], b = [-637.5, 425.5], n = 3; for (let i = 0; i < n; i++) { const t0 = i / n, t1 = (i + 1) / n, x0 = a[0] + (b[0] - a[0]) * t0, y0 = a[1] + (b[1] - a[1]) * t0, x1 = a[0] + (b[0] - a[0]) * t1, y1 = a[1] + (b[1] - a[1]) * t1, mx = (x0 + x1) / 2, my = (y0 + y1) / 2, z = gOrig(mx, my), L = Math.hypot(x1 - x0, y1 - y0), ang = Math.atan2(y1 - y0, x1 - x0);
      box(L, 0.06, 1.55, wood, mx, my, z + 0.78, ang); box(L, 0.04, 0.35, lat, mx, my, z + 1.75, ang); box(0.1, 0.1, 2.0, wood, x1, y1, gOrig(x1, y1) + 1.0); col.addSeg([x0, y0], [x1, y1], { zTop: z + 1.9, kind: 'fence' }); } }
  { const wood = M(0x8a8478), lat = M(0x9a948a); for (let x = -637.5; x > -660; x -= 2.4) { const z = gOrig(x, 425.5); box(2.4, 0.06, 1.55, wood, x - 1.2, 425.5, z + 0.78); box(2.4, 0.04, 0.35, lat, x - 1.2, 425.5, z + 1.75); box(0.1, 0.1, 2.0, wood, x, 425.5, z + 1.0); col.addSeg([x, 425.5], [x - 2.4, 425.5], { zTop: z + 1.9, kind: 'fence' }); } }
  // ---- east end dressing (Apr 2009): wooden power pole + lines, utility box, street lamp, rusty dumpster, blue bin ----
  { const z = gOrig(-576, 440), wood = M(0x5a4632);
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.17, 11, 7), wood); pole.position.copy(V(-575.2, 441.0, z + 5.5)); grp.add(pole); box(2.4, 0.12, 0.12, wood, -575.2, 441.0, z + 10.2, Math.PI / 2); col.addCircle(-575.2, 441, 0.2, { kind: 'pole' });
    box(0.6, 0.45, 1.2, M(0x6e7a6a), -577.2, 440.0, z + 0.6); col.addBox(-577.2, 440, 0.6, 0.45, 0, { zTop: z + 1.2, kind: 'box' });
    { const dz = gOrig(-580.5, 451.5); (window.__LOOTQ ||= []).push({ kind: 'dumpster', x: -580.5, y: 451.5, z: dz, fac: 'raider' }); }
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
