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
import { V, Geo, obb, ringPlatform } from './world.js';
import { psxMaterial } from './psx.js';

const C = (h) => new THREE.Color(h);
const rng = (s) => () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; };
function ctex(w, h, draw) { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.magFilter = THREE.NearestFilter; return t; }
const cen = (f) => [f.reduce((s, p) => s + p[0], 0) / f.length, f.reduce((s, p) => s + p[1], 0) / f.length];
const frame = (o) => ({ cx: o.cu * o.ux - o.cv * o.uy, cy: o.cu * o.uy + o.cv * o.ux, ux: o.ux, uy: o.uy, hu: o.hu, hv: o.hv });

export const WEBSTER_ID = 1452773101;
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
  1452773096: ['#7a4632', '#4a4038'],   // brown-brick walk-up (bw52)
};
// called BEFORE buildBuildings: tints + heights + which footprints the construction sites replace
export function preTenth(S) {
  S.tint ||= {}; Object.assign(S.tint, TINT);
  for (const r of S.roads) if ([256402689, 256402645, 256402904, 256402152, 256403027].includes(r.id)) r.s = 'gravel';   // + the Penthouse back lane (refs/penthouse_south: gravel/dirt alley)   // the mission alley is gravel (bw67–70)
  const B = (id) => S.buildings.find(b => b.id === id);
  // penthouse_fix: 1452773101 = 804 McPherson Ave = the 1908 Webster Block (mock-Tudor, 3 storeys + attic; Apr 2009 Street View bw62 + 2010 photo), NOT a 6-storey beige block. Built by hand in buildTenth.
  const skip = [1449278436, 1449278429, WEBSTER_ID]; S.__sites = [MAIN_SITE];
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
  balconies(1452773096, 3, 2.8, 0.6, 4, false);
  try { counts.webster = websterBlock({ S, grp, col, gz }); } catch (e) { console.warn('webster', e); }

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


// ===================== THE WEBSTER BLOCK (804 McPherson Ave; later Dunrobin Apartments, now McPherson Court) =====================
// Built 1908 (David Webster). Mock-Tudor walk-up across McPherson from the Penthouse: cream stucco, dark-brown half-timbering and window
// trim, three storeys over a half-sunk ground floor, steep grey-shingle roof with front gables (stepped at the south end) and east dormers,
// brick chimney, wooden rear balconies + stairs. Refs: Apr 2009 Street View bw62 (741 McPherson Ave), June 2010 photo of the block
// (Wikimedia Commons 'Saskatoon Webster Block McPherson Court 2010', CC BY-SA 3.0, Canadian2006), r4notes/penthouse_fix/.
function wtex(w, h, draw) { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.magFilter = THREE.NearestFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.wrapS = t.wrapT = THREE.RepeatWrapping; return t; }
export function websterBlock({ S, grp, col, gz }) {
  const bd = S.buildings.find(b => b.id === WEBSTER_ID); if (!bd) return 0;
  let ring = bd.f.map(p => [p[0], p[1]]); { let A = 0; for (let i = 0; i < ring.length; i++) { const p = ring[i], q = ring[(i + 1) % ring.length]; A += p[0] * q[1] - q[0] * p[1]; } if (A < 0) ring.reverse(); }
  let gsum = 0; for (const p of ring) gsum += gz(p[0], p[1]); const gA = gsum / ring.length;
  const STO = 2.9, Z0 = gA - 0.6, ZE = Z0 + 3 * STO, TAN = 1.19, RUN = 3.7, DECK = ZE + RUN * TAN, TE = (DECK - (ZE - 0.3)) / RUN;   // 50-degree slopes; flat deck behind them
  const STUC = '#d9d0ae', TIMB = '#47302a', SASH = '#e9e6da', GLASS = '#56707e';
  const noise = (g, w, h, n) => { for (let i = 0; i < n; i++) { g.fillStyle = Math.random() < 0.5 ? 'rgba(90,70,30,0.10)' : 'rgba(255,245,200,0.10)'; g.fillRect(Math.random() * w, Math.random() * h, 2, 1); } };
  const win = (g, x, y, w, h) => { g.fillStyle = TIMB; g.fillRect(x - 4, y - 4, w + 8, h + 8); g.fillStyle = SASH; g.fillRect(x, y, w, h); g.fillStyle = GLASS; g.fillRect(x + 3, y + 3, w - 6, h - 6); g.fillStyle = SASH; g.fillRect(x + w / 2 - 1.5, y, 3, h); g.fillRect(x, y + h * 0.4, w, 3); };
  const T = {
    up: wtex(128, 128, (g, w, h) => { g.fillStyle = STUC; g.fillRect(0, 0, w, h); noise(g, w, h, 500); g.fillStyle = TIMB; g.fillRect(0, h - 9, w, 9); g.fillRect(0, 0, w, 3); g.fillRect(0, 0, 4, h); g.fillRect(w - 4, 0, 4, h); win(g, 36, 28, 56, 64); g.fillRect(w / 2 - 2, 0, 4, 22); }),
    low: wtex(128, 128, (g, w, h) => { g.fillStyle = STUC; g.fillRect(0, 0, w, h); noise(g, w, h, 500); g.fillStyle = TIMB; g.fillRect(0, h - 9, w, 9); g.fillRect(0, 0, w, 3); g.fillRect(0, 0, 4, h); g.fillRect(w - 4, 0, 4, h); win(g, 34, 56, 60, 36); }),
    base: wtex(32, 32, (g, w, h) => { g.fillStyle = '#8c8a82'; g.fillRect(0, 0, w, h); noise(g, w, h, 80); }),
    gable: wtex(128, 128, (g, w, h) => { g.fillStyle = STUC; g.fillRect(0, 0, w, h); noise(g, w, h, 400); g.strokeStyle = TIMB; g.lineWidth = 7; g.beginPath(); g.moveTo(1, h); g.lineTo(w / 2, 2); g.lineTo(w - 1, h); g.stroke(); g.lineWidth = 5; g.beginPath(); g.moveTo(w / 2, 0); g.lineTo(w / 2, h); g.moveTo(w * 0.28, h); g.lineTo(w / 2, h * 0.52); g.moveTo(w * 0.72, h); g.lineTo(w / 2, h * 0.52); g.stroke(); g.fillStyle = TIMB; g.fillRect(0, h - 8, w, 8); win(g, w / 2 - 14, h * 0.58, 28, 30); }),
    roof: wtex(64, 64, (g, w, h) => { g.fillStyle = '#4d4e53'; g.fillRect(0, 0, w, h); for (let y = 0; y < h; y += 8) { g.fillStyle = 'rgba(0,0,0,0.28)'; g.fillRect(0, y, w, 2); for (let x = (y / 8 % 2) * 8; x < w; x += 16) g.fillRect(x, y, 1, 8); } noise(g, w, h, 160); }),
    brick: wtex(32, 32, (g, w, h) => { g.fillStyle = '#7e4a38'; g.fillRect(0, 0, w, h); g.fillStyle = 'rgba(0,0,0,0.3)'; for (let y = 0; y < h; y += 4) g.fillRect(0, y, w, 1); }),
    door: wtex(64, 96, (g, w, h) => { g.fillStyle = TIMB; g.fillRect(0, 0, w, h); g.fillStyle = '#6a4636'; g.fillRect(6, 6, w - 12, h - 6); g.fillStyle = GLASS; g.fillRect(14, 14, w - 28, 40); g.fillStyle = TIMB; g.fillRect(w / 2 - 1.5, 14, 3, 40); g.fillRect(14, 32, w - 28, 3); }),
    wood: wtex(32, 32, (g, w, h) => { g.fillStyle = '#d6c47e'; g.fillRect(0, 0, w, h); g.fillStyle = 'rgba(70,50,20,0.25)'; for (let x = 0; x < w; x += 4) g.fillRect(x, 0, 1, h); }),
  };
  const G = {}; for (const k of Object.keys(T)) G[k] = new Geo(false, false);
  const sh = new THREE.Vector3(), nv = new THREE.Vector3(), tv = new THREE.Vector3();
  // quad / triangle that always face the hint direction (hint in three space)
  const Q = (g, pts, uv, hint) => { nv.subVectors(pts[1], pts[0]).cross(tv.subVectors(pts[3], pts[0])); if (nv.dot(hint) < 0) { g.quad(pts[3], pts[2], pts[1], pts[0], [uv[6], uv[7], uv[4], uv[5], uv[2], uv[3], uv[0], uv[1]]); } else g.quad(pts[0], pts[1], pts[2], pts[3], uv); };
  const TR = (g, pts, uv, hint) => { nv.subVectors(pts[1], pts[0]).cross(tv.subVectors(pts[2], pts[0])); if (nv.dot(hint) < 0) g.triangle(pts[0], pts[2], pts[1], [uv[0], uv[1], uv[4], uv[5], uv[2], uv[3]]); else g.triangle(pts[0], pts[1], pts[2], uv); };
  const UP = new THREE.Vector3(0, 1, 0), out3 = (nx, ny) => new THREE.Vector3(nx, 0, -ny);
  // ---- walls: concrete foundation, then 3 stucco storeys (low half-sunk ground floor), per footprint edge
  for (let i = 0; i < ring.length; i++) {
    const p = ring[i], q = ring[(i + 1) % ring.length], L = Math.hypot(q[0] - p[0], q[1] - p[1]); if (L < 0.15) continue;
    const nx = (q[1] - p[1]) / L, ny = -(q[0] - p[0]) / L, hint = out3(nx, ny), gp = gz(p[0], p[1]), gq = gz(q[0], q[1]);
    const u1 = L > 1.8 ? Math.max(1, Math.round(L / 3.4)) : 0.5;
    if (Math.min(gp, gq) - 0.5 < Z0) Q(G.base, [V(p[0], p[1], gp - 0.5), V(q[0], q[1], gq - 0.5), V(q[0], q[1], Math.max(Z0, gq - 0.4)), V(p[0], p[1], Math.max(Z0, gp - 0.4))], [0, 0, L / 3, 0, L / 3, 1, 0, 1], hint);
    for (let k = 0; k < 3; k++) { const za = Z0 + k * STO, zb = za + STO; if (gp > zb && gq > zb) continue;
      Q(k === 0 ? G.low : G.up, [V(p[0], p[1], za), V(q[0], q[1], za), V(q[0], q[1], zb), V(p[0], p[1], zb)], [0, 0, u1, 0, u1, 1, 0, 1], hint); }
  }
  // ---- roofs
  const rq = (a, b, c, d, uvs) => Q(G.roof, [a, b, c, d], uvs, UP);
  const slopeUV = (len, run) => [0, 0, len / 4, 0, len / 4, run / 4, 0, run / 4];
  // main block: hip with a flat deck (outer rect = wall rect + 0.5 m eave)
  { const X0 = -563.0, X1 = -543.3, Y0 = 293.5, Y1 = 308.5, ez = ZE - 0.3, dz = DECK, d = RUN;
    const c = (x, y, z) => V(x, y, z);
    rq(c(X0, Y0, ez), c(X1, Y0, ez), c(X1 - d, Y0 + d, dz), c(X0 + d, Y0 + d, dz), slopeUV(X1 - X0, d));
    rq(c(X1, Y1, ez), c(X0, Y1, ez), c(X0 + d, Y1 - d, dz), c(X1 - d, Y1 - d, dz), slopeUV(X1 - X0, d));
    rq(c(X0, Y1, ez), c(X0, Y0, ez), c(X0 + d, Y0 + d, dz), c(X0 + d, Y1 - d, dz), slopeUV(Y1 - Y0, d));
    rq(c(X1, Y0, ez), c(X1, Y1, ez), c(X1 - d, Y1 - d, dz), c(X1 - d, Y0 + d, dz), slopeUV(Y1 - Y0, d));
    rq(c(X0 + d, Y0 + d, dz), c(X1 - d, Y0 + d, dz), c(X1 - d, Y1 - d, dz), c(X0 + d, Y1 - d, dz), [0, 0, 3, 0, 3, 2, 0, 2]);
    // brick chimney through the deck + the east dormers
    const cx = -552.2, cy = 300.2; for (const [dx, dy, ox, oy] of [[0.55, 0, 0, 1], [-0.55, 0, 0, -1], [0, 0.55, -1, 0], [0, -0.55, 1, 0]]) { const a = dy === 0 ? [cx + dx, cy - 0.55, cx + dx, cy + 0.55] : [cx - 0.55, cy + dy, cx + 0.55, cy + dy]; Q(G.brick, [V(a[0], a[1], DECK - 0.2), V(a[2], a[3], DECK - 0.2), V(a[2], a[3], DECK + 2.6), V(a[0], a[1], DECK + 2.6)], [0, 0, 1, 0, 1, 2, 0, 2], out3(ox, oy)); }
    Q(G.brick, [V(cx - 0.6, cy - 0.6, DECK + 2.6), V(cx + 0.6, cy - 0.6, DECK + 2.6), V(cx + 0.6, cy + 0.6, DECK + 2.6), V(cx - 0.6, cy + 0.6, DECK + 2.6)], [0, 0, 1, 0, 1, 1, 0, 1], UP);
    const slopeZ = (x) => ZE - 0.3 + (X1 - x) * TE;   // east slope height at x
    for (const yc of [297.4, 301.4, 305.4]) { const xf = -543.85, hw = 1.25, zb = ZE + 0.15, zr = zb + 2.2, zA = zr + 1.0;
      Q(G.up, [V(xf, yc - hw, zb), V(xf, yc + hw, zb), V(xf, yc + hw, zr), V(xf, yc - hw, zr)], [0, 0, 0.75, 0, 0.75, 0.8, 0, 0.8], out3(1, 0));   // dormer face: walls with a window
      TR(G.gable, [V(xf, yc - hw, zr), V(xf, yc + hw, zr), V(xf, yc, zA)], [0, 0, 1, 0, 0.5, 0.7], out3(1, 0));
      const xb = X1 - (zA + 0.2 - (ZE - 0.3)) / TE - 0.1;
      for (const sg of [-1, 1]) { rq(c(xf + 0.25, yc + sg * (hw + 0.2), zr - 0.15), c(xf + 0.25, yc, zA + 0.1), c(xb, yc, zA + 0.1), c(xb, yc + sg * (hw + 0.2), zr - 0.15), [0, 0, 1, 0, 1, 2, 0, 2]);
        const xc = X1 - (zr + 0.1 - (ZE - 0.3)) / TE; Q(G.up, [V(xf, yc + sg * hw, Math.max(zb, slopeZ(xf))), V(xf, yc + sg * hw, zr), V(xc, yc + sg * hw, zr), V(xc, yc + sg * hw, slopeZ(xc))], [0, 0, 0.5, 0, 0.5, 0.5, 0, 0.5], out3(0, sg)); } }
  }
  // gabled wings: ridge axis 'y' (N-S, gable ends face N/S) or 'x'
  const gable = (x0, x1, y0, y1, axis, rise, gzTop, endA, endB) => {
    const ov = 0.45, z = ZE - 0.3, c = (x, y, zz) => V(x, y, zz);
    if (axis === 'y') { const xm = (x0 + x1) / 2, r = ZE + rise;
      rq(c(x0 - ov, y0 - ov, z), c(x0 - ov, y1 + ov, z), c(xm, y1 + ov, r), c(xm, y0 - ov, r), [0, 0, (y1 - y0) / 4, 0, (y1 - y0) / 4, 2, 0, 2]);
      rq(c(x1 + ov, y1 + ov, z), c(x1 + ov, y0 - ov, z), c(xm, y0 - ov, r), c(xm, y1 + ov, r), [0, 0, (y1 - y0) / 4, 0, (y1 - y0) / 4, 2, 0, 2]);
      if (endB) TR(G.gable, [V(x1, y1, ZE), V(x0, y1, ZE), V(xm, y1, r)], [0, 0, 1, 0, 0.5, 1], out3(0, 1));
      if (endA) TR(G.gable, [V(x0, y0, ZE), V(x1, y0, ZE), V(xm, y0, r)], [0, 0, 1, 0, 0.5, 1], out3(0, -1));
    } else { const ym = (y0 + y1) / 2, r = ZE + rise;
      rq(c(x0 - ov, y0 - ov, z), c(x1 + ov, y0 - ov, z), c(x1 + ov, ym, r), c(x0 - ov, ym, r), [0, 0, (x1 - x0) / 4, 0, (x1 - x0) / 4, 2, 0, 2]);
      rq(c(x1 + ov, y1 + ov, z), c(x0 - ov, y1 + ov, z), c(x0 - ov, ym, r), c(x1 + ov, ym, r), [0, 0, (x1 - x0) / 4, 0, (x1 - x0) / 4, 2, 0, 2]);
      if (endB) TR(G.gable, [V(x1, y0, ZE), V(x1, y1, ZE), V(x1, ym, r)], [0, 0, 1, 0, 0.5, 1], out3(1, 0));
      if (endA) TR(G.gable, [V(x0, y1, ZE), V(x0, y0, ZE), V(x0, ym, r)], [0, 0, 1, 0, 0.5, 1], out3(-1, 0));
    } };
  gable(-552.6, -543.75, 306.0, 312.15, 'y', 4.425 * TAN + 0.2, 0, false, true);        // north front gable (faces 10th St E)
  gable(-565.8, -549.65, 286.4, 293.6, 'x', 3.6, 0, true, true);                           // south block, ridge E-W, gable ends W + E
  gable(-562.7, -556.45, 280.05, 286.5, 'y', 3.1 * TAN, 0, true, false);                  // stepped south gable (W1)
  // small lean-over for the notch between the south block and W1 (flat tar roof)
  Q(G.roof, [V(-556.4, 284.5, ZE + 0.05), V(-549.65, 284.5, ZE + 0.05), V(-549.65, 286.5, ZE + 0.05), V(-556.4, 286.5, ZE + 0.05)], [0, 0, 2, 0, 2, 1, 0, 1], UP);
  // ---- wooden rear balconies + stair on the south face of W1 (y = 280.05): two levels over the half-sunk ground floor
  { const y0 = 280.05, xa = -562.7, xb = -556.5, yc = (a, b) => (a + b) / 2;
    const slab = (x0, x1, ya, yb, zz, t = 0.18) => { for (const f of [[x0, ya, x1, ya, 0, -1], [x1, yb, x0, yb, 0, 1], [x0, yb, x0, ya, -1, 0], [x1, ya, x1, yb, 1, 0]]) Q(G.wood, [V(f[0], f[1], zz - t), V(f[2], f[3], zz - t), V(f[2], f[3], zz), V(f[0], f[1], zz)], [0, 0, 2, 0, 2, 0.2, 0, 0.2], out3(f[4], f[5])); Q(G.wood, [V(x0, ya, zz), V(x1, ya, zz), V(x1, yb, zz), V(x0, yb, zz)], [0, 0, 3, 0, 3, 1, 0, 1], UP); };
    for (const k of [1, 2]) { const zz = Z0 + k * STO - 0.1; slab(xa, xb, y0 - 1.5, y0, zz);
      const rz = zz + 1.0; for (const [ax, ay, bx, by, ox, oy] of [[xa, y0 - 1.5, xb, y0 - 1.5, 0, -1], [xa, y0 - 1.5, xa, y0, -1, 0], [xb, y0 - 1.5, xb, y0, 1, 0]]) { Q(G.wood, [V(ax, ay, zz), V(bx, by, zz), V(bx, by, rz), V(ax, ay, rz)], [0, 0, 6, 0, 6, 0.9, 0, 0.9], out3(ox, oy)); Q(G.wood, [V(bx, by, zz), V(ax, ay, zz), V(ax, ay, rz), V(bx, by, rz)], [0, 0, 6, 0, 6, 0.9, 0, 0.9], out3(-ox, -oy)); } }
    for (const [px, py] of [[xa + 0.1, y0 - 1.45], [xb - 0.1, y0 - 1.45], [xa + 0.1, y0 - 0.1], [xb - 0.1, y0 - 0.1]]) { const bz = gz(px, py) - 0.3, tz = Z0 + 2 * STO + 1.1; G.wood.box(px, (bz + tz) / 2, -py, 0.16, tz - bz, 0.16, 0); }
    // dark steel stair zig-zag down the east side
    const gs = gz(xb + 0.5, y0 - 3.0); for (let s = 0; s < 8; s++) { const t0 = s / 8, t1 = (s + 1) / 8; G.base.box(xb + 0.5 + t0 * 0.0, Z0 + 2 * STO - 0.1 - (t0 + t1) / 2 * (Z0 + 2 * STO - 0.1 - gs), -(y0 - 0.2 - (t0 + t1) / 2 * 3.0), 0.9, 0.12, 0.45, 0); }
  }
  // ---- north door: raised concrete stoop + steps (ground falls away to 10th St E), dark-timber porch roof
  { const px = -557.6, py = 307.85, gS = gz(px, py + 4.2), zs = Z0 - 0.2;
    G.base.box(px, (gS - 0.4 + zs) / 2, -(py + 0.9), 2.6, zs - gS + 0.4, 1.8, 0); col.addBox(px, py + 0.9, 2.6, 1.8, 0, { zTop: zs, kind: 'ledge' });
    const NS = 5; for (let s2 = 1; s2 <= NS; s2++) { const zt = zs - s2 * (zs - gS) / (NS + 0.5), yy = py + 1.8 + (s2 - 0.5) * 0.45; G.base.box(px, (gS - 0.4 + zt) / 2, -yy, 2.0, zt - gS + 0.4, 0.45, 0); col.addBox(px, yy, 2.0, 0.45, 0, { zTop: zt, kind: 'ledge' }); }
    Q(G.door, [V(px - 0.9, py + 0.03, zs), V(px + 0.9, py + 0.03, zs), V(px + 0.9, py + 0.03, zs + 2.4), V(px - 0.9, py + 0.03, zs + 2.4)], [0, 0, 1, 0, 1, 1, 0, 1], out3(0, 1));
    for (const dx of [-1.15, 1.15]) G.wood.box(px + dx, zs + 1.45, -(py + 1.6), 0.18, 2.9, 0.18, 0);
    const pr = (a, b, c, d) => Q(G.roof, [a, b, c, d], [0, 0, 1, 0, 1, 1, 0, 1], UP);
    pr(V(px - 1.5, py + 1.9, zs + 2.85), V(px + 1.5, py + 1.9, zs + 2.85), V(px + 1.5, py, zs + 3.6), V(px - 1.5, py, zs + 3.6)); }
  const mk = (g, map, side = THREE.FrontSide) => { const geo = g.build(); if (!geo) return; const m = new THREE.Mesh(geo, psxMaterial({ map, side })); m.frustumCulled = false; m.name = 'webster_' + map.uuid.slice(0, 4); grp.add(m); };
  mk(G.up, T.up); mk(G.low, T.low); mk(G.base, T.base, THREE.DoubleSide); mk(G.gable, T.gable); mk(G.roof, T.roof, THREE.DoubleSide); mk(G.brick, T.brick); mk(G.wood, T.wood, THREE.DoubleSide); mk(G.door, T.door);
  // solid: footprint wall ring + a walkable deck
  col.addRing(ring, true, { zTop: DECK, kind: 'building' });
  col.addPlatform(ringPlatform(ring, DECK, null, 'flat', 0));
  return 1;
}
