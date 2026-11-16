// 10TH STREET (E) + McPHERSON + THE MISSION ALLEY (refs bw52–bw70).
//  • 10th St: wide elm boulevards, green steel lamp standards with cobra heads (bw57/bw65), the beige 6-storey block with stacked
//    balconies (bw62/64, OSM 1452773101) and the 3-storey brown-brick walk-up with balconies (bw52, OSM 1452773096).
//  • THE MISSION ALLEY (lane behind 10th, x≈-465, y 323–432; Street View Jul 2013, built as-is): gravel, bare late-autumn branch
//    thickets where the 2013 hedges are, the '715' beige garage, the green garage with the tan roof, the white shed-garage, white
//    Sebring + white pickup, blue + black City carts, the corrugated garbage enclosure, cedar fence + lattice gate (the Riches'),
//    flower pots + a half-barrel planter. Power poles + lines come from bv.js (lane dressing extended up here).
//  • CONSTRUCTION: the house going up on the west side of the alley (replaces OSM 1449278436 + 1449278429, ~(-478, 410)) with its
//    attached garage OPEN to the alley; the boarded-up old house next door (1449278453); two more sites (10th St, Buena Vista):
//    stud frames, OSB + house wrap, trusses, temp fencing, porta-potties, lumber / drywall / roll-off bins. All solid, all collidable;
//    door openings are real gaps, the slab and lumber are ledges you can skate.
import * as THREE from 'three';
import { V, Geo, obb } from './world.js';
import { psxMaterial } from './psx.js';

const C = (h) => new THREE.Color(h);
const rng = (s) => () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; };
function ctex(w, h, draw) { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.magFilter = THREE.NearestFilter; return t; }
const cen = (f) => [f.reduce((s, p) => s + p[0], 0) / f.length, f.reduce((s, p) => s + p[1], 0) / f.length];
const frame = (o) => ({ cx: o.cu * o.ux - o.cv * o.uy, cy: o.cu * o.uy + o.cv * o.ux, ux: o.ux, uy: o.uy, hu: o.hu, hv: o.hv });

export const MAIN_SITE = { cx: -478, cy: 410, ux: 1, uy: 0, hu: 10.5, hv: 7.5, garage: true, label: 'mission alley (west side, behind 11th St)' };
export const TENTH_CARS = [
  { m: 'sunfire', x: -470.9, y: 360.2, a: 92, c: 'white' },    // the white Sebring by the white shed-garage (bw67/68)
  { m: 'f150', x: -469.6, y: 425.5, a: 268, c: 'white' },      // white pickup nosed in by the cedar fence (bw69/70)
];
const TINT = {
  1449278447: ['#cfc19c', '#6c5c4a'],   // '715' beige garage
  1449278450: ['#56704a', '#b89c6c'],   // green garage, tan roof
  1449278456: ['#eceae2', '#55534e'],   // white shed-garage
  1449278419: ['#b8b2a4', '#4a4642'], 1449278420: ['#9a8a74', '#4a3e34'],
  1449278453: ['#8c8a84', '#3a3836'],   // the old grey house (boarded)
  1452773101: ['#d8c9a6', '#8a8070'],   // beige 6-storey (bw62/64)
  1452773096: ['#7a4632', '#4a4038'],   // brown-brick walk-up (bw52)
};
// called BEFORE buildBuildings: tints + heights + which footprints the construction sites replace
export function preTenth(S) {
  S.tint ||= {}; Object.assign(S.tint, TINT);
  for (const r of S.roads) if ([256402689, 256402645, 256402904, 256402152, 256403027].includes(r.id)) r.s = 'gravel';   // + the Penthouse back lane (refs/penthouse_south: gravel/dirt alley)   // the mission alley is gravel (bw67–70)
  const B = (id) => S.buildings.find(b => b.id === id); const a6 = B(1452773101); if (a6) a6.e = 17.4;
  const skip = [1449278436, 1449278429]; S.__sites = [MAIN_SITE];
  const pick = (x, y, filt) => { let best = null, bd = 1e9; for (const b of S.buildings) { if (b.k !== 'house' || skip.includes(b.id)) continue; const [cx, cy] = cen(b.f); if (filt && !filt(cx, cy)) continue; const d = Math.hypot(cx - x, cy - y); if (d < bd) { bd = d; best = b; } } return best; };
  for (const [x, y, label, filt] of [[-300, 336, '10th St (north side)', (cx, cy) => cy > 328 && cy < 350], [-420, -250, 'Buena Vista', null]]) {
    const b = pick(x, y, filt); if (!b) continue; const o = obb(b.f); if (!o) continue; skip.push(b.id); const fr = frame(o); S.__sites.push({ ...fr, hu: Math.max(4.5, fr.hu), hv: Math.max(4, fr.hv), label, id: b.id });
  }
  return skip;
}

export function buildTenth({ scene, S, ground, col }) {
  const grp = new THREE.Group(); grp.name = 'tenth'; scene.add(grp);
  const gz = (x, y) => ground.at(x, y), R = rng(1007);
  const G = new Geo(false, true);
  const box = (x, y, z, sx, sy, sz, a, c) => G.box(x, z + sz / 2, -y, sx, sz, sy, a, c);
  const beam = (x0, y0, z0, x1, y1, z1, t, c) => G.beam(V(x0, y0, z0), V(x1, y1, z1), t, c);
  const cyl = (x, y, z, r, h, c, seg = 8) => { for (let k = 0; k < seg; k++) { const a0 = k / seg * 6.283, a1 = (k + 1) / seg * 6.283, P = (a, zz) => V(x + Math.cos(a) * r, y + Math.sin(a) * r, zz); G.quad(P(a0, z), P(a1, z), P(a1, z + h), P(a0, z + h), [0, 0, 1, 0, 1, 1, 0, 1], 0, c); G.triangle(V(x, y, z + h), P(a0, z + h), P(a1, z + h), [0, 0, 1, 0, 1, 1], 0, c); } };
  const B = (id) => S.buildings.find(b => b.id === id), counts = { lamps: 0, thicket: 0, sites: 0, carts: 0, balconies: 0 }, lights = [];
  const wood = C(0xc8a46a), stud = C(0xd6b47c), osb = C(0xb88c52), wrap = C(0xeeeeea), conc = C(0x9c9a94), dark = C(0x1c1c1e), steel = C(0x8a8e92), green = C(0x2f5a3a), orange = C(0xd8661a), blueC = C(0x1f4fa8), blk = C(0x1a1a1a), terra = C(0xa8522e), barrel = C(0x6a4a2e), branch = C(0x3e3630), branch2 = C(0x5a2a22), fenceC = C(0x8a5a3a);
  const texMeshes = [];
  const plate = (x, y, z, w, h, a, tex, side = THREE.FrontSide) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), psxMaterial({ map: tex })); m.material.side = side; m.position.copy(V(x, y, z)); m.rotation.y = a; grp.add(m); texMeshes.push(m); return m; };
  // ===================== 10TH ST: green lamp standards =====================
  const tenth = S.roads.find(r => r.n === '10th Street'); const lampAt = [];
  if (tenth) { const P = tenth.pts; let acc = 0;
    for (let i = 0; i < P.length - 1; i++) { const a = P[i], b = P[i + 1], L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (L < 0.5) { acc += L; continue; } const ux = (b[0] - a[0]) / L, uy = (b[1] - a[1]) / L;
      for (let s = (42 - acc % 42) % 42; s < L; s += 42) { const x0 = a[0] + ux * s, y0 = a[1] + uy * s; if (x0 < -605 || x0 > 160 || Math.abs(x0 - 222) < 30) continue;
        for (const sg of [-1, 1]) { if ((Math.round((acc + s) / 42) + (sg > 0 ? 1 : 0)) % 2) continue; const x = x0 - uy * sg * 6.4, y = y0 + ux * sg * 6.4, z = gz(x, y); lampAt.push([x, y, z, -sg]);
          cyl(x, y, z, 0.11, 7.6, green, 6); cyl(x, y, z, 0.2, 0.5, green, 6); const hx = x + uy * sg * 1.9, hy = y - ux * sg * 1.9; beam(x, y, z + 7.4, hx, hy, z + 7.7, 0.07, green); box(hx, hy, z + 7.55, 0.7, 0.28, 0.2, Math.atan2(uy, ux) + Math.PI / 2, C(0x3a4a3e)); box(hx, hy, z + 7.5, 0.5, 0.2, 0.06, Math.atan2(uy, ux) + Math.PI / 2, C(0xffd9a0));
          col.addCircle(x, y, 0.16, { zTop: z + 7.6, kind: 'pole' }); lights.push({ pos: V(hx, hy, z + 7.2), col: new THREE.Color(1.0, 0.72, 0.38), r: 15, k: () => (window.__DAY?.n || 0) * 0.9 }); counts.lamps++; } }
      acc += L; } }
  // ===================== apartments: balconies =====================
  const balconies = (id, floors, fh, z0, per, glass) => { const b = B(id); if (!b) return; const o = obb(b.f); if (!o) return; const fr = frame(o); let gmin = 1e9; for (const p of b.f) gmin = Math.min(gmin, gz(p[0], p[1]));
    const long = o.hu >= o.hv, ax = long ? [fr.ux, fr.uy] : [-fr.uy, fr.ux], hl = long ? o.hu : o.hv, hs = long ? o.hv : o.hu, an = Math.atan2(ax[1], ax[0]);
    for (const sd of [-1, 1]) for (let f = 1; f < floors; f++) for (let k = 0; k < per; k++) { const u = -hl + (k + 0.5) * (2 * hl / per), x = fr.cx + ax[0] * u - ax[1] * sd * (hs + 0.75), y = fr.cy + ax[1] * u + ax[0] * sd * (hs + 0.75), z = gmin + z0 + f * fh;
      box(x, y, z, 3.0, 1.5, 0.16, an, conc); if (glass) box(x - ax[1] * sd * 0.72, y + ax[0] * sd * 0.72, z + 0.16, 3.0, 0.04, 0.95, an, C(0x7a9aa4)); else { box(x - ax[1] * sd * 0.72, y + ax[0] * sd * 0.72, z + 1.0, 3.0, 0.05, 0.05, an, dark); for (let q = -6; q <= 6; q++) box(x - ax[1] * sd * 0.72 + ax[0] * q * 0.24, y + ax[0] * sd * 0.72 + ax[1] * q * 0.24, z + 0.16, 0.03, 0.03, 0.84, an, dark); }
      for (const e of [-1.5, 1.5]) box(x + ax[0] * e, y + ax[1] * e, z + 0.16, 0.05, 1.5, 0.9, an, dark); counts.balconies++; } };
  balconies(1452773101, 6, 2.8, 0.6, 5, true); balconies(1452773096, 3, 2.8, 0.6, 4, false);

  // ===================== THE MISSION ALLEY =====================
  const AX = -465;
  // garage doors facing the alley (panel grooves; the '715' numbers on the beige one)
  const doorTex = (base, groove, num) => ctex(128, 96, (g, w, h) => { g.fillStyle = base; g.fillRect(0, 0, w, h); g.fillStyle = groove; for (let y = 22; y < h; y += 24) g.fillRect(0, y, w, 2); g.fillStyle = 'rgba(0,0,0,0.18)'; g.fillRect(0, h - 4, w, 4); if (num) { g.fillStyle = '#4a4438'; g.font = '22px Questrial, sans-serif'; g.textAlign = 'center'; g.fillText(num, w * 0.45, 40); } });
  for (const [id, base, groove, num] of [[1449278447, '#cfc19c', '#9a8c6c', '715'], [1449278419, '#c8c2b4', '#8a8478'], [1449278456, '#efeee8', '#b4b2aa'], [1449278450, '#5a744e', '#3a4e32'], [1449278420, '#a89880', '#6a5c4a']]) {
    const b = B(id); if (!b) continue; const [cx, cy] = cen(b.f); let gmin = 1e9; for (const p of b.f) gmin = Math.min(gmin, gz(p[0], p[1]));
    const xs = b.f.map(p => p[0]), ys = b.f.map(p => p[1]), east = cx < AX, fx = east ? Math.max(...xs) + 0.03 : Math.min(...xs) - 0.03, yc = (Math.min(...ys) + Math.max(...ys)) / 2, wd = Math.min(Math.max(...ys) - Math.min(...ys) - 0.8, 2.9);
    plate(fx, yc, gmin + 1.08, wd, 2.1, east ? Math.PI / 2 : -Math.PI / 2, doorTex(base, groove, num));
    box(fx + (east ? 0.04 : -0.04), yc, gmin + 2.13, 0.06, wd + 0.2, 0.12, 0, C(0xe8e4d8));   // header trim
  }
  // City carts (blue recycling, black garbage)
  const cart = (x, y, a, c) => { const z = gz(x, y); box(x, y, z, 0.62, 0.72, 0.98, a, c); box(x, y, z + 0.98, 0.66, 0.78, 0.06, a, c); box(x - Math.cos(a) * 0.4, y - Math.sin(a) * 0.4, z + 0.05, 0.1, 0.62, 0.22, a, blk); col.addCircle(x, y, 0.38, { zTop: z + 1.04, kind: 'bin' }); counts.carts++; };
  for (const [x, y, c] of [[-468.4, 331.2, blk], [-468.4, 332.0, blueC], [-468.3, 357.6, blueC], [-468.3, 358.4, blk], [-461.9, 362.1, blueC], [-461.9, 362.9, blk], [-461.6, 393.0, blueC], [-461.5, 380.5, blk], [-461.4, 381.3, blueC], [-468.6, 399.6, blk]]) cart(x, y, x < AX ? 0 : Math.PI, c);
  // corrugated galvanised garbage enclosure across from 715 (bw67)
  { const x0 = -461.6, y0 = 333.4, z = gz(x0, y0), w = 2.6, d = 1.6, h = 1.9; const ribA = C(0xa8acae), ribB = C(0x7e8284);
    for (let i = 0; i < 26; i++) { const t = -w / 2 + (i + 0.5) * w / 26; box(x0 + 0.0, y0 + t, z, d, w / 26, h, 0, i % 2 ? ribA : ribB); }
    box(x0, y0, z + h, d + 0.1, w + 0.1, 0.05, 0, C(0x8e9294)); for (const s of [-1, 1]) box(x0 + s * d / 2, y0 + s * w / 2, z, 0.08, 0.08, h + 0.05, 0, steel);
    col.addBox(x0, y0, d, w, 0, { zTop: z + h + 0.05, kind: 'box' }); }
  // flower pots + half-barrel planter by the 715 garage
  for (const [x, y, r] of [[-469.4, 330.4, 0.22], [-469.9, 330.1, 0.17], [-469.2, 329.7, 0.19]]) { const z = gz(x, y); cyl(x, y, z, r, r * 1.5, terra, 7); cyl(x, y, z + r * 1.5, r * 0.9, 0.02, C(0x3a2a1e), 7); for (let k = 0; k < 4; k++) beam(x, y, z + r * 1.5, x + (R() - 0.5) * 0.5, y + (R() - 0.5) * 0.5, z + r * 1.5 + 0.3 + R() * 0.2, 0.012, branch); }
  { const x = -470.7, y = 329.3, z = gz(x, y); cyl(x, y, z, 0.42, 0.5, barrel, 9); for (const hz of [0.1, 0.4]) cyl(x, y, z + hz, 0.435, 0.04, dark, 9); cyl(x, y, z + 0.5, 0.39, 0.02, C(0x3a2a1e), 9); for (let k = 0; k < 7; k++) beam(x, y, z + 0.5, x + (R() - 0.5) * 0.8, y + (R() - 0.5) * 0.8, z + 0.9 + R() * 0.4, 0.015, branch2); col.addCircle(x, y, 0.42, { zTop: z + 0.5, kind: 'barrel' }); }
  // cedar fence + lattice gate (the Riches', bw69/70)
  { const x = -461.3, ya = 394.5, yb = 427, gate = 404.2, z0 = gz(x, ya);
    for (let y = ya; y < yb; y += 0.14) { if (Math.abs(y - gate) < 0.6) continue; const z = gz(x, y); box(x, y, z, 0.03, 0.13, 1.8, 0, R() < 0.5 ? fenceC : C(0x7a4e32)); }
    for (let y = ya; y < yb; y += 2.4) { const z = gz(x, y); box(x + 0.06, y, z, 0.1, 0.1, 1.95, 0, C(0x6a4430)); }
    for (const s of [-1, 1]) { const y = gate + s * 0.65, z = gz(x, y); box(x - 0.02, y, z, 0.13, 0.13, 2.4, 0, C(0x6a4430)); }
    // lattice gate standing open into the yard + lattice header
    { const hx = x + 0.55, hy = gate + 0.6, z = gz(hx, hy); for (let k = -5; k <= 5; k++) { beam(hx - 0.55 + k * 0.1, hy, z + 0.2, hx - 0.55 + k * 0.1 + 0.9, hy, z + 1.7, 0.02, C(0x9a7a58)); beam(hx - 0.55 + k * 0.1 + 0.9, hy, z + 0.2, hx - 0.55 + k * 0.1, hy, z + 1.7, 0.02, C(0x9a7a58)); } }
    for (let k = 0; k < 8; k++) beam(x, gate - 0.65 + k * 0.18, gz(x, gate) + 2.1, x, gate - 0.65 + k * 0.18 + 0.18, gz(x, gate) + 2.4, 0.02, C(0x9a7a58));
    col.addSeg([x, ya], [x, gate - 0.6], { zTop: z0 + 1.8, kind: 'fence' }); col.addSeg([x, gate + 0.6], [x, yb], { zTop: z0 + 1.8, kind: 'fence' }); }
  // bare late-autumn branch thickets where the 2013 hedges are (dense, overhanging; you can't walk through them)
  const thicket = (xa, ya, xb, yb, h) => { const L = Math.hypot(xb - xa, yb - ya), ux = (xb - xa) / L, uy = (yb - ya) / L;
    for (let s = 0; s < L; s += 0.7) { const x = xa + ux * s + (R() - 0.5) * 0.4, y = ya + uy * s + (R() - 0.5) * 0.4, z = gz(x, y), n = 5 + Math.floor(R() * 4);
      for (let k = 0; k < n; k++) { const ang = R() * 6.283, lean = 0.25 + R() * 0.55, hh = h * (0.6 + R() * 0.5), tx = x + Math.cos(ang) * lean * hh * 0.5, ty = y + Math.sin(ang) * lean * hh * 0.5, c = R() < 0.18 ? branch2 : branch;
        beam(x, y, z, tx, ty, z + hh, 0.028, c); for (let j = 0; j < 5; j++) { const f = 0.45 + R() * 0.45, bx = x + (tx - x) * f, by = y + (ty - y) * f, bz = z + hh * f; beam(bx, by, bz, bx + (R() - 0.5) * 0.9, by + (R() - 0.5) * 0.9, bz + 0.2 + R() * 0.6, 0.011, c); } }
      counts.thicket++; }
    col.addSeg([xa, ya], [xb, yb], { zTop: gz(xa, ya) + h, kind: 'hedge' }); };
  thicket(-469.3, 361.5, -469.3, 398.5, 2.6); thicket(-469.0, 421.0, -469.0, 431.0, 2.8); thicket(-460.6, 366, -460.6, 377, 2.4); thicket(-460.4, 384, -460.4, 392.5, 2.5); thicket(-460.2, 427.5, -460.2, 432, 2.6);
  // the old house: plywood over the windows
  { const b = B(1449278453); if (b) { const xs = b.f.map(p => p[0]), ys = b.f.map(p => p[1]), x0 = Math.min(...xs), x1 = Math.max(...xs), y1 = Math.max(...ys), y0 = Math.min(...ys), z = gz((x0 + x1) / 2, y1);
    for (const fx of [0.25, 0.7]) box(x0 + (x1 - x0) * fx, y1 + 0.05, z + 1.1, 1.1, 0.04, 1.3, 0, osb); box(x1 + 0.05, (y0 + y1) / 2, z + 1.2, 0.04, 1.0, 1.2, 0, osb); box(x0 + (x1 - x0) * 0.5, y0 - 0.05, z + 1.0, 0.9, 0.04, 1.2, 0, osb);
    const t = ctex(128, 40, (g, w, h) => { g.fillStyle = '#f2f0ea'; g.fillRect(0, 0, w, h); g.fillStyle = '#b01a1a'; g.font = 'bold 15px Questrial, sans-serif'; g.textAlign = 'center'; g.fillText('NO TRESPASSING', w / 2, 25); });
    plate(x0 + (x1 - x0) * 0.25, y1 + 0.08, z + 1.1, 0.8, 0.25, 0, t); } }

  // ===================== CONSTRUCTION SITES =====================
  const sites = [];
  const tyvek = ctex(128, 64, (g, w, h) => { g.fillStyle = '#eeeeea'; g.fillRect(0, 0, w, h); g.fillStyle = '#2a4aa0'; g.font = 'bold 13px sans-serif'; g.fillText('HOUSEWRAP', 8, 22); g.fillText('HOUSEWRAP', 58, 52); });
  function site(o, opts = {}) {
    const P = (u, v) => [o.cx + o.ux * u - o.uy * v, o.cy + o.uy * u + o.ux * v], an = Math.atan2(o.uy, o.ux); let gmin = 1e9;
    for (const [u, v] of [[-1, -1], [1, -1], [1, 1], [-1, 1], [0, 0]]) { const [x, y] = P(u * o.hu, v * o.hv); gmin = Math.min(gmin, gz(x, y)); }
    const span = (u0, u1, v0, v1) => { let mn = 1e9, mx = -1e9; for (let i = 0; i <= 6; i++) for (let j = 0; j <= 6; j++) { const [x, y] = P(u0 + (u1 - u0) * i / 6, v0 + (v1 - v0) * j / 6), z = gz(x, y); mn = Math.min(mn, z); mx = Math.max(mx, z); } return [mn, mx]; };
    const hu = o.garage ? o.hu - 3.4 : o.hu - 0.6, hv = o.hv - 0.6, cu = o.garage ? -3.1 : 0;   // the house box (garage takes the alley end)
    const [hmn, hmx] = span(cu - hu - 0.3, cu + hu + 0.3, -hv - 0.3, hv + 0.3), z0 = hmx + 0.3;   // on a slope: level slab at the high side, foundation wall shows downhill
    const [sx, sy] = P(cu, 0); box(sx, sy, hmn - 0.4, hu * 2 + 0.6, hv * 2 + 0.6, z0 - hmn + 0.4, an, conc); col.addBox(sx, sy, hu * 2 + 0.6, hv * 2 + 0.6, an, { zTop: z0, kind: 'ledge' });
    // stud walls with openings [u-centre, width, sill, head] per side; colliders skip the door gaps
    const wallH = 2.45, walls = [
      { a: [-hu, -hv], b: [hu, -hv], open: [[-hu * 0.3, 1.0, 0, 2.05], [hu * 0.4, 1.4, 0.9, 2.0]] },
      { a: [hu, -hv], b: [hu, hv], open: [[0, 1.6, 0.9, 2.0]], wrap: true },
      { a: [hu, hv], b: [-hu, hv], open: [[0, 1.0, 0, 2.05], [-hu * 0.55, 1.2, 0.9, 2.0], [hu * 0.55, 1.2, 0.9, 2.0]], osb: 0.6 },
      { a: [-hu, hv], b: [-hu, -hv], open: [[0, 1.2, 0.9, 2.0]], osb: 1 },
    ];
    for (const w of walls) { const a = P(cu + w.a[0], w.a[1]), b = P(cu + w.b[0], w.b[1]), L = Math.hypot(b[0] - a[0], b[1] - a[1]), ux = (b[0] - a[0]) / L, uy = (b[1] - a[1]) / L, wa = Math.atan2(uy, ux);
      const inOpen = (s) => w.open.find(([c, wd]) => Math.abs(s - (L / 2 + c)) < wd / 2);
      for (let s = 0; s <= L + 0.01; s += 0.6) { const x = a[0] + ux * s, y = a[1] + uy * s, op = inOpen(s); if (op && op[2] === 0) { box(x, y, z0 + op[3], 0.09, 0.04, wallH - op[3], wa, stud); continue; } if (op) { box(x, y, z0, 0.09, 0.04, op[2], wa, stud); box(x, y, z0 + op[3], 0.09, 0.04, wallH - op[3], wa, stud); continue; } box(x, y, z0, 0.09, 0.04, wallH, wa, stud); }
      const [mx, my] = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]; box(mx, my, z0, L, 0.09, 0.04, wa, stud); box(mx, my, z0 + wallH - 0.08, L, 0.09, 0.08, wa, stud);
      for (const [c, wd, sill, head] of w.open) { const x = mx + ux * c, y = my + uy * c; box(x, y, z0 + head, wd + 0.1, 0.1, 0.18, wa, stud); if (sill) box(x, y, z0 + sill, wd, 0.09, 0.05, wa, stud); }
      if (w.osb) { const n = Math.floor(L * w.osb / 1.22); for (let k = 0; k < n; k++) { const s = 0.61 + k * 1.22, op = inOpen(s); if (op) continue; const nx = -uy * 0.06, ny = ux * 0.06; box(a[0] + ux * s - nx, a[1] + uy * s - ny, z0, 1.2, 0.012, 2.44, wa, osb); } }
      if (w.wrap) { const nx = -uy * 0.08, ny = ux * 0.08; plate(mx - nx, my - ny, z0 + 1.22, L, 2.44, -wa + Math.PI, tyvek, THREE.DoubleSide); }
      // collider runs between the openings that reach the floor (doors), so you can walk / skate into the frame
      let s0 = 0; const doors = w.open.filter(o2 => o2[2] === 0).map(([c, wd]) => [L / 2 + c - wd / 2, L / 2 + c + wd / 2]).sort((p, q) => p[0] - q[0]);
      for (const [d0, d1] of [...doors, [L, L]]) { if (d0 - s0 > 0.05) col.addSeg([a[0] + ux * s0, a[1] + uy * s0], [a[0] + ux * d0, a[1] + uy * d0], { zTop: z0 + wallH, zBot: z0 - 0.4, kind: 'wall' }); s0 = d1; } }
    // floor joists over half + roof trusses marching along (half sheathed)
    for (let u = -hu; u <= hu * 0.1; u += 0.4) { const a = P(cu + u, -hv), b = P(cu + u, hv); beam(a[0], a[1], z0 + wallH + 0.1, b[0], b[1], z0 + wallH + 0.1, 0.08, stud); }
    const rise = hv * 0.6;
    for (let u = -hu; u <= hu + 0.01; u += 1.2) { const a = P(cu + u, -hv - 0.3), b = P(cu + u, hv + 0.3), r = P(cu + u, 0); if (u > hu * 0.45) break; const zt = z0 + wallH + 0.2; beam(a[0], a[1], zt, r[0], r[1], zt + rise, 0.08, wood); beam(r[0], r[1], zt + rise, b[0], b[1], zt, 0.08, wood); beam(a[0], a[1], zt, b[0], b[1], zt, 0.07, wood); beam(r[0], r[1], zt, r[0], r[1], zt + rise, 0.05, wood); }
    // site dressing: temp fence, porta-potty, lumber, drywall, roll-off, sawhorses, a sign
    const front = opts.front ?? -1;   // which v side faces the street
    const fv = front * (o.hv + 1.6), fenceZ = gz(...P(0, fv));
    for (let u = -o.hu; u < o.hu - 0.1; u += 3.0) { if (Math.abs(u + 1.5) < 1.6) continue; const a = P(u, fv), b = P(u + 3, fv), z = gz(a[0], a[1]); for (const p of [a, b]) { box(p[0], p[1], z, 0.6, 0.25, 0.12, an, conc); box(p[0], p[1], z, 0.04, 0.04, 1.85, an, steel); }
      const m = (a[0] + b[0]) / 2, n = (a[1] + b[1]) / 2; box(m, n, z + 0.05, 3.0, 0.02, 1.75, an, C(0x8a9094)); box(m, n, z + 1.8, 3.0, 0.04, 0.04, an, steel); col.addSeg(a, b, { zTop: z + 1.85, kind: 'fence' }); }
    { const ptex = ctex(32, 64, (g, w, h) => { g.fillStyle = opts.potty || '#2a5aa8'; g.fillRect(0, 0, w, h); g.fillStyle = '#f2f2ee'; g.fillRect(4, 8, 24, 6); g.fillStyle = '#1a1a1a'; g.font = '6px sans-serif'; g.fillText('JOHNNY', 5, 13); g.fillStyle = 'rgba(0,0,0,0.3)'; g.fillRect(14, 30, 4, 8); });
      const [x, y] = P(o.hu - 1.0, front * (o.hv + 0.4)), z = gz(x, y); const m = new THREE.Mesh(new THREE.BoxGeometry(1.15, 2.3, 1.15), psxMaterial({ map: ptex })); m.position.copy(V(x, y, z + 1.15)); m.rotation.y = an; grp.add(m); box(x, y, z + 2.3, 1.2, 1.2, 0.12, an, C(0xe8e8e2)); col.addBox(x, y, 1.15, 1.15, an, { zTop: z + 2.4, kind: 'box' }); }
    { const [x, y] = P(-o.hu + 1.6, front * (o.hv + 0.2)), z = gz(x, y); for (let k = 0; k < 6; k++) box(x, y, z + 0.1 + k * 0.1, 4.9, 0.9, 0.09, an, k % 2 ? wood : stud); box(x - 1.8, y, z, 0.2, 1.0, 0.1, an, wood); box(x + 1.8, y, z, 0.2, 1.0, 0.1, an, wood); col.addBox(x, y, 4.9, 0.9, an, { zTop: z + 0.7, kind: 'ledge' });
      window.__addGrind?.('rail_abs', [[...P(-o.hu + 1.6 - 2.4, front * (o.hv + 0.2) + 0.45), z + 0.7], [...P(-o.hu + 1.6 + 2.4, front * (o.hv + 0.2) + 0.45), z + 0.7]]); }
    { const [x, y] = P(-o.hu * 0.2, front * (o.hv + 0.3)), z = gz(x, y); for (let k = 0; k < 5; k++) box(x, y, z + 0.1 + k * 0.016, 2.44, 1.22, 0.016, an, C(0xdedcd4)); box(x, y, z, 2.3, 1.1, 0.1, an, wood); col.addBox(x, y, 2.44, 1.22, an, { zTop: z + 0.2, kind: 'ledge' }); }
    { const [x, y] = P(-o.hu * 0.25, front * (o.hv + 3.6)), z = gz(x, y); if (!opts.noBin) { box(x, y, z, 5.5, 2.3, 1.4, an, orange); box(x, y, z + 1.4, 5.6, 2.4, 0.08, an, C(0xb04e12)); col.addBox(x, y, 5.5, 2.3, an, { zTop: z + 1.48, kind: 'box' }); for (let k = 0; k < 9; k++) box(x + (R() - 0.5) * 4, y + (R() - 0.5) * 1.6, z + 1.3 + R() * 0.3, 0.8 + R(), 0.1, 0.12, an + R() * 3, k % 3 ? wood : C(0xdedcd4)); } }
    { const t = ctex(128, 80, (g, w, h) => { g.fillStyle = '#f4f2ea'; g.fillRect(0, 0, w, h); g.fillStyle = '#c22a1e'; g.fillRect(0, 0, w, 18); g.fillStyle = '#fff'; g.font = 'bold 12px sans-serif'; g.fillText('BUILDING PERMIT', 10, 13); g.fillStyle = '#222'; g.font = '10px sans-serif'; g.fillText('CITY OF SASKATOON', 12, 36); g.fillText('No. 2007-0' + Math.floor(1000 + R() * 8999), 12, 52); g.fillText('HARD HATS REQUIRED', 12, 70); });
      const [x, y] = P(-1.5, front * (o.hv + 1.65)); plate(x, y, gz(x, y) + 1.2, 0.8, 0.5, front > 0 ? -an : Math.PI - an, t, THREE.DoubleSide); }
    if (o.garage) {   // attached garage at the alley end, door OPEN (rolled up into the ceiling track)
      const gu = o.hu - 3.3, gw = 3.2, gh = 2.7, [gx, gy] = P(gu, 0), [gmn] = span(gu - 3.2, gu + 3.2, -gw, gw), [dz] = span(gu + 3.2, gu + 3.6, -gw, gw);
      const zg = dz + 0.08;   // floor flush with the alley at the door (skate straight in)
      box(gx, gy, gmn - 0.4, 6.4, gw * 2 + 0.4, zg - gmn + 0.4, an, conc); col.addBox(gx, gy, 6.4, gw * 2 + 0.4, an, { zTop: zg, kind: 'ledge' }); const corner = (u, v) => P(gu + u, v);
      for (const v of [-gw, gw]) { const a = corner(-3.2, v), b = corner(3.2, v); for (let s = 0; s <= 6.4; s += 0.6) { const p = corner(-3.2 + s, v); box(p[0], p[1], zg, 0.04, 0.09, gh, an, stud); } box((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, zg, 6.4, 0.012, gh, an, osb); col.addSeg(a, b, { zTop: zg + gh, zBot: zg - 0.4, kind: 'wall' }); }
      { const a = corner(-3.2, -gw), b = corner(-3.2, gw); box((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, zg, 0.09, gw * 2, gh, an, osb); }   // shared wall with the house (back)
      // the open door: header beam, jambs, the door panels rolled up under the roof on their tracks
      { const a = corner(3.2, -gw + 0.4), b = corner(3.2, gw - 0.4), m = corner(3.2, 0); box(m[0], m[1], zg + 2.25, 0.18, gw * 2, 0.45, an, wood); for (const p of [corner(3.2, -gw + 0.2), corner(3.2, gw - 0.2)]) box(p[0], p[1], zg, 0.18, 0.4, 2.25, an, wood);
        for (let k = 0; k < 4; k++) { const p = corner(2.6 - k * 0.55, 0); box(p[0], p[1], zg + 2.25 - k * 0.015, 0.53, gw * 2 - 1.0, 0.04, an, C(0xf0eee6)); } for (const sv of [-1, 1]) { const t0 = corner(3.1, sv * (gw - 0.45)), t1 = corner(0.5, sv * (gw - 0.45)); beam(t0[0], t0[1], zg + 2.2, t1[0], t1[1], zg + 2.25, 0.05, steel); } void a; void b; }
      // roof (sheathed), workbench, sawhorses + a plank, generator, ladder
      for (let u = -3.2; u <= 3.2; u += 0.8) { const a = corner(u, -gw - 0.2), b = corner(u, gw + 0.2); beam(a[0], a[1], zg + gh, b[0], b[1], zg + gh, 0.07, wood); }
      { const m = corner(0, 0); box(m[0], m[1], zg + gh + 0.04, 6.6, gw * 2 + 0.4, 0.02, an, osb); }
      { const p = corner(-2.6, gw - 0.5); box(p[0], p[1], zg, 2.2, 0.6, 0.9, an, wood); col.addBox(p[0], p[1], 2.2, 0.6, an, { zTop: zg + 0.9, kind: 'ledge' }); }
      for (const sv of [-1.2, 1.2]) { const p = corner(0.5, sv); box(p[0], p[1], zg, 0.08, 0.9, 0.75, an, wood); }
      { const a = corner(0.5, -1.6), b = corner(0.5, 1.6); box((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, zg + 0.75, 0.25, 3.4, 0.05, an, stud); col.addBox((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, 0.3, 3.4, an, { zTop: zg + 0.8, kind: 'ledge' }); window.__addGrind?.('rail_abs', [[a[0], a[1], zg + 0.8], [b[0], b[1], zg + 0.8]]); }
      { const p = corner(-1.8, -gw + 0.6); box(p[0], p[1], zg, 0.7, 0.5, 0.55, an, C(0xc82a1e)); col.addBox(p[0], p[1], 0.7, 0.5, an, { zTop: zg + 0.55, kind: 'box' }); }
      { const p = corner(2.9, gw + 0.2); beam(p[0], p[1], zg, p[0], p[1] + 0.2, zg + 3.2, 0.06, steel); }
      MAIN_SITE.garageDoor = corner(3.4, 0).map(v => +v.toFixed(1));
    }
    sites.push({ label: opts.label || o.label, x: +o.cx.toFixed(1), y: +o.cy.toFixed(1) }); counts.sites++;
  }
  for (const s of S.__sites || []) { try { site(s, { label: s.label, front: s.garage ? 1 : (() => { const fy = s.cy + s.ux * (s.hv + 3), by = s.cy - s.ux * (s.hv + 3), fx = s.cx - s.uy * (s.hv + 3), bx = s.cx + s.uy * (s.hv + 3); const d = (x, y) => { let m = 1e9; for (const r of S.roads) { if (r.k === 'alley' || r.k === 'service' || r.k === 'footway') continue; for (const p of r.pts) m = Math.min(m, Math.hypot(p[0] - x, p[1] - y)); } return m; }; return d(fx, fy) < d(bx, by) ? 1 : -1; })(), potty: s.garage ? '#2a5aa8' : s.label === 'Buena Vista' ? '#2a7a3a' : '#d8661a', noBin: false }); } catch (e) { console.warn('site', s.label, e); } }
  const gm = G.build(); if (gm) { const m = new THREE.Mesh(gm, psxMaterial({ vertexColors: true })); m.frustumCulled = false; grp.add(m); }
  // lights go in once the day/night system exists
  (window.__TICKS ||= []).push(function addL() { if (!window.__DAY) return; for (const L of lights) window.__DAY.addLight(L); const i = window.__TICKS.indexOf(addL); if (i >= 0) window.__TICKS.splice(i, 1); });
  return { grp, counts, sites, mainSite: MAIN_SITE };
}
