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

const T = { yc: 446.8, w: 3.4, x0: -621.5, x1: -590.5, F: 11.0, clear: 2.6 };
const Y0 = T.yc - T.w / 2, Y1 = T.yc + T.w / 2;            // tunnel / lower-lane edges
const UY0 = 442.4, UY1 = Y0 - 0.35;                          // upper lane (switchback) edges
const PIT = { E: [T.x1, -576.5], W: [-635.5, T.x0] };         // pit x-ranges (east, west)
const LAND = 3.0;                                            // mid-landing length

// ramp geometry per side (dir = +1 east, −1 west)
function sideDef(dir, G) {
  const px = dir > 0 ? T.x1 : T.x0, far = dir > 0 ? PIT.E[1] : PIT.W[0], run = Math.abs(far - px) - LAND, mid = T.F + (G - T.F) / 2;
  const lx = px + dir * run;                                 // landing start
  const upEnd = px + dir * 1.6;                              // upper lane reaches grade just past the portal head wall
  return { dir, px, far, run, mid, G, lx, upEnd };
}
export function tunnelRails(gAt) {
  const out = [];
  for (const dir of [1, -1]) { const G = gAt(dir > 0 ? -578 : -638, 440), d = sideDef(dir, G);
    // lower lane: outer (north) rail and the retaining-wall top rail on the upper lane edge
    out.push(['rail_abs', [[d.px + dir * 0.4, Y1 - 0.15, T.F + (d.mid - T.F) * 0.4 / d.run + 0.95], [d.lx, Y1 - 0.15, d.mid + 0.95]]]);
    out.push(['rail_abs', [[d.lx, UY0 + 0.15, d.mid + 0.95], [d.upEnd, UY0 + 0.15, d.G + 0.95]]]);
    out.push(['rail_abs', [[d.lx, UY1 - 0.05, d.mid + 0.95], [d.upEnd, UY1 - 0.05, d.G + 0.95]]]);
  }
  return out;
}
export function carveTunnel(ground) {
  const H = ground.H, saved = new Map(), st = ground.step;
  const cells = (x0, x1, y0, y1, f) => { for (let i = Math.floor((x0 - ground.x0) / st); i <= Math.ceil((x1 - ground.x0) / st); i++) for (let j = Math.floor((y0 - ground.y0) / st); j <= Math.ceil((y1 - ground.y0) / st); j++) f(j * ground.w + i); };
  const apply = () => { cells(PIT.W[0] - 0.5, PIT.E[1] + 0.5, UY0 - 0.5, Y1 + 0.6, (k) => { if (!saved.has(k)) saved.set(k, H[k]); H[k] = T.F - 0.08; }); };
  apply();
  return { restore() { for (const [k, v] of saved) H[k] = v; }, recarve: apply, saved };
}
const rampPl = (xa, xb, y0, y1, za, zb) => { const lo = Math.min(xa, xb), hi = Math.max(xa, xb); return { minx: lo, maxx: hi, miny: y0, maxy: y1, h(x, y) { if (x < lo || x > hi || y < y0 || y > y1) return null; return za + (zb - za) * (x - xa) / (xb - xa); } }; };
const flatPl = (x0, x1, y0, y1, z) => ({ minx: Math.min(x0, x1), maxx: Math.max(x0, x1), miny: y0, maxy: y1, h(x, y) { return x >= this.minx && x <= this.maxx && y >= y0 && y <= y1 ? z : null; } });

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
export function buildTunnel({ scene, ground, col, saved, T: TX, DAY }) {
  const grp = new THREE.Group(); grp.name = 'tunnel';
  const gOrig = (x, y) => { const st = ground.step, i = Math.round((x - ground.x0) / st), j = Math.round((y - ground.y0) / st), k = j * ground.w + i; return saved.has(k) ? saved.get(k) : ground.at(x, y); };
  const M = (c, map) => psxMaterial(map ? { map, tint: c } : { tint: c });
  const conc = M(0xa8a49c, TX?.concrete), concD = M(0x77736c, TX?.concrete), floorM = M(0x8e8a82, TX?.concrete), rail = M(0x8a9096, TX?.steel), block = M(0xffffff, blockTex()), pil = M(0xa09e98, TX?.concrete), inner = M(0x5a5752, TX?.concrete), innerF = M(0x56534e, TX?.concrete), cap = M(0xc4c0b8, TX?.concrete);
  const panelM = [0, 1, 2].map(k => psxMaterial({ map: panelTex(k), frost: true })); let pk = 0;
  const panel = (sx, sy, sz, x, y, z, ry = 0) => { const b = new THREE.Mesh(new THREE.BoxGeometry(sx, sz, sy), panelM[(pk++ * 7 + 3) % 3]); b.position.copy(V(x, y, z)); b.rotation.y = ry; grp.add(b); return b; };
  const box = (sx, sy, sz, m, x, y, z, ry = 0) => { const b = new THREE.Mesh(uvBox(sx, sy, sz, 2), m); b.position.copy(V(x, y, z)); b.rotation.y = ry; grp.add(b); return b; };
  const slope = (xa, xb, y0, y1, za, zb, th, m) => { const L = Math.abs(xb - xa), ang = Math.atan2(zb - za, xb - xa), b = new THREE.Mesh(uvBox(Math.hypot(L, zb - za), y1 - y0, th, 2), m); b.position.copy(V((xa + xb) / 2, (y0 + y1) / 2, (za + zb) / 2 - th / 2)); b.rotation.z = ang; grp.add(b); return b; };
  const pipe = (a, b, r = 0.03) => { const A = V(a[0], a[1], a[2]), B = V(b[0], b[1], b[2]), L = A.distanceTo(B), m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, L, 6), rail); m.position.copy(A).lerp(B, 0.5); m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), B.clone().sub(A).normalize()); grp.add(m); };
  const railRun = (xa, xb, y, za, zb) => { pipe([xa, y, za + 0.95], [xb, y, zb + 0.95]); pipe([xa, y, za + 0.5], [xb, y, zb + 0.5], 0.02); const n = Math.max(2, Math.round(Math.abs(xb - xa) / 1.5)); for (let k = 0; k <= n; k++) { const u = k / n, x = xa + (xb - xa) * u, z = za + (zb - za) * u; pipe([x, y, z], [x, y, z + 0.95], 0.025); } };
  const roofTop = gOrig((T.x0 + T.x1) / 2, T.yc);

  // ---- tunnel box: floor, walls, ceiling, roof slab carrying the freeway grade, lights ----
  const L = T.x1 - T.x0, xc = (T.x0 + T.x1) / 2;
  box(L, T.w, 0.2, innerF, xc, T.yc, T.F - 0.1);
  box(L, 0.3, T.clear, inner, xc, Y0 - 0.15, T.F + T.clear / 2); box(L, 0.3, T.clear, inner, xc, Y1 + 0.15, T.F + T.clear / 2);
  box(L, T.w, 0.05, M(0x3e3c39), xc, T.yc, T.F + T.clear + 0.02);   // soffit (dark underside)
  box(L, T.w + 0.6, roofTop - T.F - T.clear, concD, xc, T.yc, (roofTop + T.F + T.clear) / 2);
  col.addSeg([T.x0, Y0], [T.x1, Y0], { zTop: T.F + T.clear, kind: 'wall' }); col.addSeg([T.x0, Y1], [T.x1, Y1], { zTop: T.F + T.clear, kind: 'wall' });
  col.addPlatform(flatPl(T.x0, T.x1, Y0 - 0.3, Y1 + 0.3, roofTop));            // freeway deck over the tunnel
  for (let x = T.x0 + 3; x < T.x1 - 1; x += 5) { const l = box(0.9, 0.25, 0.06, new THREE.MeshBasicMaterial({ color: 0xfff2d0 }), x, T.yc, T.F + T.clear - 0.03);
    DAY?.addLight({ pos: V(x, T.yc, T.F + 2.2), col: new THREE.Color(0.55, 0.52, 0.45), r: 6, k: () => 1 }); box(0.06, 0.06, 0.1, rail, x - 0.4, T.yc, T.F + T.clear - 0.1); box(0.06, 0.06, 0.1, rail, x + 0.4, T.yc, T.F + T.clear - 0.1); }
  // portal head walls (with the sound wall riding on top) + wing walls
  for (const [px, o] of [[T.x0, -1], [T.x1, 1]]) {
    const hh = roofTop + 0.6 - T.F - T.clear;
    box(0.5, T.w + 1.4, hh, conc, px + o * 0.05, T.yc, (roofTop + 0.6 + T.F + T.clear) / 2);                                   // head wall over the mouth
    box(0.7, T.w + 1.6, 0.18, cap, px + o * 0.1, T.yc, roofTop + 0.69);                                                            // coping cap
    box(0.25, T.w + 0.4, 0.35, cap, px + o * 0.38, T.yc, T.F + T.clear + 0.18);                                                   // lintel lip
    for (const yy of [Y0 - 0.35, Y1 + 0.35]) box(0.25, 0.4, T.clear + 0.35, cap, px + o * 0.38, yy, T.F + (T.clear + 0.35) / 2); // jambs
    box(0.05, 0.6, 0.25, new THREE.MeshBasicMaterial({ color: 0xfff0c8 }), px - o * 0.6, T.yc, T.F + T.clear - 0.15);           // entry light
    DAY?.addLight({ pos: V(px + o * 1.5, T.yc, T.F + 2.2), col: new THREE.Color(0.7, 0.66, 0.55), r: 7, k: () => 0.35 + 0.65 * (DAY.n || 0) });
  }

  // ---- both ramp pits ----
  for (const dir of [1, -1]) {
    const G = gOrig(dir > 0 ? -578 : -638, 440), d = sideDef(dir, G), far = d.far, lx = d.lx;
    // lower lane (tunnel width) portal → landing, landing, upper lane back toward the portal up to grade
    slope(d.px, lx, Y0, Y1, T.F, d.mid, 0.25, floorM); col.addPlatform(rampPl(d.px, lx, Y0, Y1, T.F, d.mid));
    box(LAND, Y1 - UY0, 0.25, floorM, (lx + far) / 2, (UY0 + Y1) / 2, d.mid - 0.125); col.addPlatform(flatPl(lx, far, UY0, Y1, d.mid));
    slope(lx, d.upEnd, UY0, UY1, d.mid, d.G, 0.25, floorM); col.addPlatform(rampPl(lx, d.upEnd, UY0, UY1, d.mid, d.G));
    // fill under the upper lane, retaining walls (outer N, outer far end, between lanes), concrete curb lines
    slope(lx, d.upEnd, UY0, UY1, d.mid - 0.25, d.G - 0.25, d.G - T.F, concD);
    box(Math.abs(far - d.px), 0.3, G + 0.4 - T.F, conc, (d.px + far) / 2, Y1 + 0.15, (G + 0.4 + T.F) / 2);
    box(Math.abs(far - d.px) + 0.1, 0.42, 0.08, cap, (d.px + far) / 2, Y1 + 0.15, G + 0.44);
    box(0.42, Y1 - UY0 + 0.7, 0.08, cap, far + dir * 0.15, (UY0 + Y1) / 2, G + 0.44);
    box(0.3, Y1 - UY0 + 0.6, G + 0.4 - T.F, conc, far + dir * 0.15, (UY0 + Y1) / 2, (G + 0.4 + T.F) / 2);
    box(0.3, UY0 - 0.2 > 0 ? 0.3 : 0.3, 0.1, conc, far, UY0, G);   // corner cap
    box(Math.abs(lx - d.px), 0.3, 0.1, conc, (d.px + lx) / 2, UY0 - 0.15, G + 0.35);
    col.addSeg([d.px, Y1], [far, Y1], { zTop: G + 1.4, kind: 'wall' }); col.addSeg([far, UY0], [far, Y1], { zTop: G + 1.4, kind: 'wall' });
    // between-lane wall: stepped colliders so the lower lane can't climb onto the upper lane mid-ramp
    for (let k = 0; k < 6; k++) { const xa = lx + (d.upEnd - lx) * k / 6, xb = lx + (d.upEnd - lx) * (k + 1) / 6, z = d.mid + (d.G - d.mid) * (k + 1) / 6; col.addSeg([xa, UY1 + 0.15], [xb, UY1 + 0.15], { zTop: z + 0.9, kind: 'rail', thin: true }); }
    // pipe railings (grindable lines are added in main via tunnelRails)
    railRun(d.px + dir * 0.4, lx, Y1 - 0.15, T.F + (d.mid - T.F) * 0.4 / d.run, d.mid);
    railRun(lx, d.upEnd, UY0 + 0.15, d.mid, d.G); railRun(lx, d.upEnd, UY1 - 0.05, d.mid, d.G);
    railRun(far - dir * 0.15, far - dir * 0.15, Y1 - 0.1, d.mid, d.mid);
    pipe([d.upEnd, UY0 + 0.15, d.G + 0.95], [d.upEnd + dir * 0.0, UY1 - 0.05, d.G + 0.95]);
    // top landing at grade beside the portal head wall
    box(2.2, UY1 - UY0 + 0.6, 0.15, floorM, d.upEnd - dir * 0.2, (UY0 + UY1) / 2 - 0.3, d.G - 0.05);
  }

  // ---- sound walls: tall tan split-face block with grey square pilasters on a concrete base (both sides of the freeway) ----
  const wallRun = (x, ya, yb, h = 4.0) => { for (let y = ya; y < yb; y += 3.2) { const y2 = Math.min(yb, y + 3.2), z = gOrig(x, (y + y2) / 2); box(0.3, y2 - y, 0.5, concD, x, (y + y2) / 2, z + 0.25); panel(0.25, y2 - y, h - 0.5, x, (y + y2) / 2, z + 0.5 + (h - 0.5) / 2); box(0.45, 0.45, h + 0.15, pil, x, y, z + (h + 0.15) / 2); box(0.58, 0.58, 0.1, cap, x, y, z + h + 0.2); box(0.32, y2 - y, 0.08, cap, x, (y + y2) / 2, z + h + 0.04); col.addSeg([x, y], [x, y2], { zTop: z + h, kind: 'wall' }); } };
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
    for (let k = 0; k < 6; k++) { const a = k / 5, x = -623.5 - a * 6.5, y = 441.6 - Math.sin(a * Math.PI / 2) * 4.2; box(1.6, 1.8, 0.08, floorM, x, y, gOrig(x, y) + 0.04, -a * 0.8); }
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
