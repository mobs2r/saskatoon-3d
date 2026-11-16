// Penthouse (212 10th St E) south side, from the 2019 lane Street View (refs/sv_targets/ph_*) + refs/penthouse_south/DESCRIPTION.md:
//  WEST garage: a ramp drops from the south lot into a dark mouth under the west block, a white painted retaining wall angling out into
//    the lot on its east side; beside it a short concrete stair with a black pipe handrail up to a dark steel door (pedestrian entrance)
//    in the west wing, which opens onto a stair passage down into the same garage.
//  EAST garage: at grade, entered from the drive-through notch where the wings meet (blue signs), plus a steel door at the back of one
//    of the east-wing carport bays on the lane side.
// Both garages are real, drivable volumes (heightfield carved for the car physics, colliders cut at the mouths). Any car left inside
// either garage threshold is saved to localStorage and comes back where you left it on the next load (never despawns).
import * as THREE from 'three';
import { V, Geo } from './world.js';
import { psxMaterial } from './psx.js';

export const GZ = {
  W: { x0: -503.8, x1: -470.6, y0: 283.3, y1: 300.8, floor: 26.3, ramp: { x0: -494.2, x1: -488.4, y0: 270.4, y1: 283.3 }, door: { x0: -497.7, x1: -496.3, y: 274.85 }, pass: { x0: -497.9, x1: -495.7, y0: 275.0, y1: 283.3 } },
  E: { x0: -455.6, x1: -433.2, y0: 280.5, y1: 294.6, floor: null, mouth: { x: -457.9, y0: 280.7, y1: 284.1 }, doorX: -445.5 },
};
export const inGarage = (x, y) => (x > GZ.W.x0 && x < GZ.W.x1 && y > GZ.W.y0 - 0.5 && y < GZ.W.y1) || (x > GZ.E.mouth.x && x < GZ.E.x1 && y > GZ.E.y0 && y < GZ.E.y1) ? (x < -465 ? 'W' : 'E') : null;

// heightfield: garage floors + the west ramp + the pedestrian passage (call from penthousePad, before the terrain is meshed)
export function carveGarages(ground, fl) {
  const G = ground, st = G.step, H = G.H, idx = (x, y) => Math.round((y - G.y0) / st) * G.w + Math.round((x - G.x0) / st);
  const W = GZ.W, E = GZ.E; E.floor = G.at(-459.0, 282.4); W.ceil = fl - 0.25; E.ceil = fl + 2.6; GZ.fl = fl;
  for (let x = -506; x <= -468; x += 2) for (let y = 284; y <= 302; y += 2) H[idx(x, y)] = W.floor;
  for (const x of [-494, -492, -490]) { const g0 = H[idx(x, 270)]; for (let y = 272; y <= 282; y += 2) H[idx(x, y)] = g0 + (W.floor - g0) * (y - 270) / 14; }
  for (const x of [-498, -496]) for (let y = 276; y <= 282; y += 2) H[idx(x, y)] = W.floor - 0.4;   // under the stair passage (platform carries the walk)
  for (let x = -458; x <= -432; x += 2) for (let y = 282; y <= 294; y += 2) H[idx(x, y)] = E.floor;
}

// remove the parts of collider segments of the given kind that lie inside rect R (Liang–Barsky), keeping the outside pieces
function cutRect(col, R, kind = 'building') {
  const c = col.cell, items = new Set();
  for (let i = Math.floor((R.x0 - 1) / c); i <= Math.floor((R.x1 + 1) / c); i++) for (let j = Math.floor((R.y0 - 1) / c); j <= Math.floor((R.y1 + 1) / c); j++) for (const o of col.grid.get(col._key(i, j)) || []) if (o.t === 0 && o.kind === kind) items.add(o);
  const remove = (o) => { for (let i = Math.floor(Math.min(o.ax, o.bx) / c); i <= Math.floor(Math.max(o.ax, o.bx) / c); i++) for (let j = Math.floor(Math.min(o.ay, o.by) / c); j <= Math.floor(Math.max(o.ay, o.by) / c); j++) { const a = col.grid.get(col._key(i, j)); if (a) { const k = a.indexOf(o); if (k >= 0) a.splice(k, 1); } } };
  let n = 0;
  for (const o of items) { const dx = o.bx - o.ax, dy = o.by - o.ay; let t0 = 0, t1 = 1, ok = true;
    for (const [p, q] of [[-dx, o.ax - R.x0], [dx, R.x1 - o.ax], [-dy, o.ay - R.y0], [dy, R.y1 - o.ay]]) { if (Math.abs(p) < 1e-9) { if (q < 0) { ok = false; break; } continue; } const r = q / p; if (p < 0) { if (r > t1) { ok = false; break; } t0 = Math.max(t0, r); } else { if (r < t0) { ok = false; break; } t1 = Math.min(t1, r); } }
    if (!ok || t1 - t0 < 1e-4) continue; remove(o); n++;
    const P = (t) => [o.ax + dx * t, o.ay + dy * t], opt = { zTop: o.zTop, zBot: o.zBot, kind: o.kind, thin: o.thin };
    if (t0 > 1e-4) col.addSeg(P(0), P(t0), opt); if (t1 < 1 - 1e-4) col.addSeg(P(t1), P(1), opt); }
  return n;
}
// wall-face holes for penthouse.js (outer facade quads): [ax, ay, bx, by, z0, z1] along a ring edge
export function facadeHoles(fl) {
  const W = GZ.W, E = GZ.E, out = [];
  out.push([W.ramp.x0, 282.5, W.ramp.x1, 282.5, -100, W.floor + 2.5]);                     // west garage mouth
  out.push([W.door.x0, W.door.y, W.door.x1, W.door.y, -100, 27.35 + 2.15]);                // steel door (wing south face)
  out.push([E.mouth.x, E.mouth.y0, E.mouth.x, E.mouth.y1, -100, E.floor + 2.55]);         // east garage mouth (notch, east face)
  for (let i = 0; i < 8; i++) { const xa = -487.6 + i * 2.7; out.push([xa, 282.4, xa + 2.2, 282.4, 28.25, 29.15]); }   // half-sunk parkade openings
  return out;
}

export function buildGarages({ scene, ground, col, TX, T, add }) {
  const W = GZ.W, E = GZ.E, grp = new THREE.Group(); grp.name = 'phgarage'; const lights = [];
  const concM = psxMaterial({ map: TX.conc, tint: 0x9a968e }), wallM = psxMaterial({ map: TX.conc, tint: 0xb8b4aa }), whiteM = psxMaterial({ map: TX.conc, tint: 0xf0eee6 }), darkM = psxMaterial({ tint: 0x2c2e30 });
  const yel = psxMaterial({ tint: 0xd8b830 }), stripeM = psxMaterial({ map: TX.stops }), steelM = psxMaterial({ map: TX.steel, tint: 0x3a3f44 }), railM = psxMaterial({ tint: 0x141414 });
  const tubeM = new THREE.MeshBasicMaterial({ color: 0xf2f6ee }), blue = (t) => psxMaterial({ map: signTex(t) });
  const geo = { conc: new Geo(), wall: new Geo(), white: new Geo(), dark: new Geo(), yel: new Geo(), stripe: new Geo(), steel: new Geo(), rail: new Geo(), tube: new Geo(), floor: new Geo() };
  const B = (g, x, y, z, sx, sy, sz, a = 0) => geo[g].box(x, z + sz / 2, -y, sx, sz, sy, a);   // game coords, z = bottom
  const seg = (a, b, zTop, kind = 'wall', zBot) => col.addSeg(a, b, { zTop, kind, zBot });
  // wall with door/window holes along an axis-aligned line; holes: [[t0, t1, z0, z1]] in metres from a
  const wallH = (g, a, b, th, z0, z1, holes = [], colTop = z1) => { const L = Math.hypot(b[0] - a[0], b[1] - a[1]), ux = (b[0] - a[0]) / L, uy = (b[1] - a[1]) / L, ang = Math.atan2(uy, ux);
    const piece = (s0, s1, za, zb) => { if (s1 - s0 < 0.01 || zb - za < 0.01) return; const m = (s0 + s1) / 2; B(g, a[0] + ux * m, a[1] + uy * m, za, s1 - s0, th, zb - za, ang); };
    const hs = holes.slice().sort((p, q) => p[0] - q[0]); let s = 0;
    for (const [t0, t1, hz0, hz1] of hs) { piece(s, t0, z0, z1); piece(t0, t1, z0, Math.max(z0, hz0)); piece(t0, t1, Math.min(z1, hz1), z1); if (hz0 <= z0 + 0.3) { /* passage */ } else seg([a[0] + ux * t0, a[1] + uy * t0], [a[0] + ux * t1, a[1] + uy * t1], colTop); s = t1; }
    piece(s, L, z0, z1);
    // colliders on the solid parts
    let s2 = 0; for (const [t0, t1, hz0] of hs) { if (hz0 <= z0 + 0.3) { if (t0 > s2) seg([a[0] + ux * s2, a[1] + uy * s2], [a[0] + ux * t0, a[1] + uy * t0], colTop); s2 = t1; } } if (L > s2) seg([a[0] + ux * s2, a[1] + uy * s2], [b[0], b[1]], colTop); };
  // floor drape over the carved heightfield (0.5 m), concrete with polygon offset
  const drape = (x0, x1, y0, y1, g = 'floor') => { const st = 0.5; for (let x = x0; x < x1 - 1e-6; x += st) for (let y = y0; y < y1 - 1e-6; y += st) { const xa = x, xb = Math.min(x1, x + st), ya = y, yb = Math.min(y1, y + st), z = (p, q) => ground.at(p, q) + 0.025;
    geo[g].quad(V(xa, ya, z(xa, ya)), V(xb, ya, z(xb, ya)), V(xb, yb, z(xb, yb)), V(xa, yb, z(xa, yb)), [xa / 3, ya / 3, xb / 3, ya / 3, xb / 3, yb / 3, xa / 3, yb / 3]); } };

  // ================= WEST garage =================
  { const F = W.floor, C = W.ceil, cut = (R) => cutRect(col, R);
    cut({ x0: W.ramp.x0 - 0.1, x1: W.ramp.x1 + 0.1, y0: 281.6, y1: 283.6 }); cut({ x0: W.door.x0, x1: W.door.x1, y0: 274.3, y1: 275.4 });
    drape(W.x0, W.x1, W.y0, W.y1);
    B('conc', (W.x0 + W.x1) / 2, (W.y0 + W.y1) / 2, C, W.x1 - W.x0, W.y1 - W.y0, 0.3);                                     // ceiling slab
    // perimeter (inner faces): south wall has the ramp mouth, the stair passage and the half-sunk openings
    const sHoles = [[W.pass.x0 - W.x0, W.pass.x1 - W.x0, F - 1, F + 2.3], [W.ramp.x0 - W.x0, W.ramp.x1 - W.x0, F - 1, F + 2.5]];
    for (let i = 0; i < 8; i++) { const xa = -487.6 + i * 2.7; sHoles.push([xa - W.x0, xa + 2.2 - W.x0, 28.25, 29.15]); }
    wallH('wall', [W.x0, W.y0 - 0.15], [W.x1, W.y0 - 0.15], 0.3, F - 0.5, C, sHoles, C);
    wallH('wall', [W.x0, W.y1 + 0.15], [W.x1, W.y1 + 0.15], 0.3, F - 0.5, C); wallH('wall', [W.x0 - 0.15, W.y0], [W.x0 - 0.15, W.y1], 0.3, F - 0.5, C); wallH('wall', [W.x1 + 0.15, W.y0], [W.x1 + 0.15, W.y1], 0.3, F - 0.5, C);
    B('yel', (W.x0 + W.x1) / 2, W.y1 - 0.01, F + 0.9, W.x1 - W.x0, 0.02, 0.18); B('yel', W.x0 + 0.01, (W.y0 + W.y1) / 2, F + 0.9, 0.02, W.y1 - W.y0, 0.18);   // painted wall stripe
    // columns (with colliders), stall lines, wheel stops, fluorescent tubes
    for (let x = W.x0 + 5.6; x < W.x1 - 1; x += 5.6) for (const y of [W.y0 + 6.2, W.y1 - 6.2]) { B('wall', x, y, F, 0.5, 0.5, C - F); B('stripe', x, y, F, 0.54, 0.54, 0.9); col.addBox(x, y, 0.5, 0.5, 0, { zTop: C, kind: 'wall' }); }
    for (let x = W.x0 + 1.0; x < W.x1 - 1; x += 2.8) { for (const [ya, yb] of [[W.y1 - 5.4, W.y1], [W.y0 + 0.2, W.y0 + 5.0]]) { if (yb < W.y0 + 6 && x > W.ramp.x0 - 3.2 && x < W.ramp.x1 + 0.4) continue; B('yel', x, (ya + yb) / 2, ground.at(x, (ya + yb) / 2) + 0.03, 0.1, yb - ya, 0.01); } }
    for (let x = W.x0 + 2.4; x < W.x1 - 1; x += 2.8) B('stripe', x, W.y1 - 0.9, ground.at(x, W.y1 - 0.9) + 0.02, 1.7, 0.2, 0.14);
    for (let x = W.x0 + 3; x < W.x1; x += 6) for (const y of [W.y0 + 4, (W.y0 + W.y1) / 2, W.y1 - 4]) { B('tube', x, y, C - 0.06, 1.2, 0.12, 0.05); B('steel', x, y, C - 0.02, 1.3, 0.2, 0.03); }
    for (const [x, y] of [[-490, 292], [-478, 292], [-498, 292]]) lights.push({ pos: V(x, y, C - 0.6), col: new THREE.Color(0.85, 0.9, 0.85), r: 11 });
    // ramp: white painted retaining wall angling out into the lot (east side), low wall on the west side, header beam over the mouth
    const gE = (y) => ground.at(-486.8, y);
    { const a = [-488.3, 282.4], b = [-487.4, 270.3], L = Math.hypot(b[0] - a[0], b[1] - a[1]), n = 6; for (let i = 0; i < n; i++) { const t0 = i / n, t1 = (i + 1) / n, xa = a[0] + (b[0] - a[0]) * t0, ya = a[1] + (b[1] - a[1]) * t0, xb = a[0] + (b[0] - a[0]) * t1, yb = a[1] + (b[1] - a[1]) * t1, m = [(xa + xb) / 2, (ya + yb) / 2], top = gE(m[1]) + 0.95, bot = ground.at(m[0] - 0.8, m[1]) - 0.3;
      B('white', m[0], m[1], bot, 0.25, L / n + 0.02, top - bot, Math.atan2(yb - ya, xb - xa) - Math.PI / 2); seg([xa, ya], [xb, yb], top, 'wall'); } }
    { const top = ground.at(-495.2, 271) + 0.6; for (let y = 270.4; y < 274.8; y += 1.1) { const bot = ground.at(-494.0, y + 0.55) - 0.3; B('white', -494.45, y + 0.55, bot, 0.25, 1.1, top - bot); } seg([-494.45, 270.4], [-494.45, 274.8], top, 'wall'); }
    B('white', (W.ramp.x0 + W.ramp.x1) / 2, 282.45, F + 2.5, W.ramp.x1 - W.ramp.x0 + 0.4, 0.5, 0.45);                       // white header band
    const sg = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 0.5), blue('PRIVATE PARKING')); sg.position.copy(V(-491.3, 282.18, F + 3.15)); sg.rotation.y = 0; grp.add(sg);
    const sg2 = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 0.45), blue('CLEARANCE 2.1 m')); sg2.position.copy(V(-491.3, 282.18, F + 2.72)); grp.add(sg2);
    // pedestrian: 3 steps up from the lot to the steel door (pipe handrail), then a stepped passage down to the garage floor
    { const gz = ground.at(-497, 272.6), sill = gz + 0.55; W.sill = sill;
      for (let k = 0; k < 3; k++) B('wall', -497.0, 273.5 + 0.165 + k * 0.33, gz - 0.2, 1.8, 0.33, 0.2 + (sill - gz) * (k + 1) / 4);
      B('wall', -497.0, 274.67, gz - 0.2, 1.8, 0.36, sill - gz + 0.2);
      col.addPlatform({ minx: -497.9, maxx: -496.1, miny: 273.4, maxy: 274.85, h: (x, y) => x >= -497.9 && x <= -496.1 && y >= 273.4 && y <= 274.85 ? gz + (sill - gz) * Math.min(1, Math.max(0, (y - 273.5) / 1.0)) : null });
      for (const xs of [-497.95]) { const P0 = [xs, 273.3, gz + 0.95], P1 = [xs, 274.6, sill + 0.95]; geo.rail.beam(V(...P0), V(...P1), 0.045); geo.rail.beam(V(xs, 273.3, gz), V(xs, 273.3, gz + 0.95), 0.045); geo.rail.beam(V(xs, 274.6, sill), V(xs, 274.6, sill + 0.95), 0.045); }
      B('steel', W.door.x0 + 0.05, 274.80, sill, 0.08, 0.08, 2.1); B('steel', W.door.x1 - 0.05, 274.80, sill, 0.08, 0.08, 2.1); B('steel', (W.door.x0 + W.door.x1) / 2, 274.80, sill + 2.05, W.door.x1 - W.door.x0, 0.08, 0.1);
      { const leaf = new THREE.Mesh(new THREE.BoxGeometry(1.0, 2.0, 0.05), psxMaterial({ map: TX.steel, tint: 0x2e3236 })); leaf.geometry.translate(0.5, 1.0, 0); leaf.position.copy(V(W.door.x0 + 0.12, 274.78, sill)); leaf.rotation.y = -1.25; grp.add(leaf); }   // door stands open
      const ds = new THREE.Mesh(new THREE.PlaneGeometry(0.42, 0.22), blue('PARKADE')); ds.position.copy(V(-495.8, 274.75, sill + 1.55)); ds.rotation.y = Math.PI; grp.add(ds);
      const P = W.pass, n = 8, run = P.y1 - 1.2 - (P.y0 + 0.9), zs = (y) => y < P.y0 + 0.9 ? sill : y > P.y1 - 1.2 ? F : sill + (F - sill) * Math.ceil((y - P.y0 - 0.9) / run * n) / n;
      col.addPlatform({ minx: P.x0, maxx: P.x1, miny: P.y0 - 0.2, maxy: P.y1 + 0.3, h: (x, y) => x >= P.x0 && x <= P.x1 && y >= P.y0 - 0.2 && y <= P.y1 + 0.3 ? zs(y) : null });
      B('wall', (P.x0 + P.x1) / 2, P.y0 + 0.45 - 0.2, sill - 0.3, P.x1 - P.x0, 1.1, 0.3); for (let k = 1; k <= n; k++) { const y = P.y0 + 0.9 + run * (k - 0.5) / n; B('wall', (P.x0 + P.x1) / 2, y, F - 0.4, P.x1 - P.x0, run / n + 0.01, zs(y) - F + 0.4); }
      B('wall', (P.x0 + P.x1) / 2, (P.y1 - 0.6), F - 0.4, P.x1 - P.x0, 1.2, 0.42);
      for (const x of [P.x0 - 0.12, P.x1 + 0.12]) { B('wall', x, (P.y0 + P.y1) / 2, F - 0.4, 0.24, P.y1 - P.y0, C - F + 0.4 + 0.9); seg([x, P.y0], [x, P.y1], C + 1, 'wall'); geo.rail.beam(V(x + (x < P.x0 ? 0.16 : -0.16), P.y0 + 0.9, sill + 0.9), V(x + (x < P.x0 ? 0.16 : -0.16), P.y1 - 1.2, F + 0.9), 0.04); }
      B('conc', (P.x0 + P.x1) / 2, (P.y0 + P.y1) / 2, sill + 2.3, P.x1 - P.x0 + 0.5, P.y1 - P.y0, 0.2);
      B('tube', (P.x0 + P.x1) / 2, P.y0 + 2.5, sill + 2.25, 0.12, 1.0, 0.04); lights.push({ pos: V(-496.8, 278, sill + 1.6), col: new THREE.Color(0.85, 0.9, 0.85), r: 6 }); }
  }
  // ================= EAST garage =================
  { const F = E.floor, C = E.ceil, M = E.mouth;
    cutRect(col, { x0: M.x - 0.6, x1: M.x + 0.5, y0: M.y0, y1: M.y1 });
    cutRect(col, { x0: -457.6, x1: -404.4, y0: 274.0, y1: 276.0 });                                   // carport fronts were sealed by the footprint ring
    seg([-457.6, 280.3], [E.doorX - 0.6, 280.3], C, 'wall'); seg([E.doorX + 0.6, 280.3], [-404.4, 280.3], C, 'wall');        // carport back wall (door gap)
    drape(M.x, E.x1, M.y0, E.y1); drape(E.x0, E.x1, E.y0, M.y0);
    B('conc', (M.x + E.x1) / 2, (E.y0 + E.y1) / 2, C, E.x1 - M.x, E.y1 - E.y0, 0.3);
    wallH('wall', [E.x0 - 0.15, E.y0], [E.x0 - 0.15, E.y1], 0.3, F - 0.5, C, [[M.y0 - E.y0, M.y1 - E.y0, F - 1, C + 1]]);
    wallH('wall', [M.x, M.y0 - 0.15], [E.x0, M.y0 - 0.15], 0.3, F - 0.5, C); wallH('wall', [M.x, M.y1 + 0.15], [E.x0, M.y1 + 0.15], 0.3, F - 0.5, C);
    wallH('wall', [E.x0, E.y1 + 0.15], [E.x1, E.y1 + 0.15], 0.3, F - 0.5, C); wallH('wall', [E.x1 + 0.15, E.y0], [E.x1 + 0.15, E.y1], 0.3, F - 0.5, C);
    wallH('wall', [E.x0, E.y0 - 0.1], [E.x1, E.y0 - 0.1], 0.2, F - 0.5, C, [[E.doorX - 0.5 - E.x0, E.doorX + 0.5 - E.x0, F - 1, F + 2.1]]);
    B('white', M.x - 0.05, (M.y0 + M.y1) / 2, F + 2.55, 0.4, M.y1 - M.y0 + 0.4, 0.4);
    const s1 = new THREE.Mesh(new THREE.PlaneGeometry(1.3, 0.45), blue('RESIDENT PARKING')); s1.position.copy(V(M.x - 0.27, (M.y0 + M.y1) / 2, F + 3.05)); s1.rotation.y = -Math.PI / 2; grp.add(s1);
    B('yel', (E.x0 + E.x1) / 2, E.y1 - 0.01, F + 0.9, E.x1 - E.x0, 0.02, 0.18);
    for (let x = E.x0 + 5.6; x < E.x1 - 1; x += 5.6) { const y = (E.y0 + E.y1) / 2; B('wall', x, y, F, 0.5, 0.5, C - F); B('stripe', x, y, F, 0.54, 0.54, 0.9); col.addBox(x, y, 0.5, 0.5, 0, { zTop: C, kind: 'wall' }); }
    for (let x = E.x0 + 1.0; x < E.x1; x += 2.8) B('yel', x, E.y1 - 2.7, F + 0.03, 0.1, 5.2, 0.01);
    for (let x = E.x0 + 2.4; x < E.x1; x += 2.8) B('stripe', x, E.y1 - 0.9, F + 0.02, 1.7, 0.2, 0.14);
    for (let x = E.x0 + 3; x < E.x1; x += 6) for (const y of [E.y0 + 3.5, E.y1 - 3.5]) { B('tube', x, y, C - 0.06, 1.2, 0.12, 0.05); B('steel', x, y, C - 0.02, 1.3, 0.2, 0.03); }
    for (const x of [-450, -438]) lights.push({ pos: V(x, 287.5, C - 0.6), col: new THREE.Color(0.85, 0.9, 0.85), r: 11 });
    // carport-side steel door (lane entrance), standing open
    const gz = ground.at(E.doorX, 279.5); B('steel', E.doorX - 0.52, 280.2, gz, 0.08, 0.1, 2.15); B('steel', E.doorX + 0.52, 280.2, gz, 0.08, 0.1, 2.15); B('steel', E.doorX, 280.2, gz + 2.1, 1.12, 0.1, 0.1);
    { const leaf = new THREE.Mesh(new THREE.BoxGeometry(0.96, 2.05, 0.05), psxMaterial({ map: TX.steel, tint: 0x2e3236 })); leaf.geometry.translate(0.48, 1.02, 0); leaf.position.copy(V(E.doorX - 0.5, 280.15, gz)); leaf.rotation.y = 1.2; grp.add(leaf); }
    const s2 = new THREE.Mesh(new THREE.PlaneGeometry(0.42, 0.22), blue('PARKADE')); s2.position.copy(V(E.doorX + 0.85, 280.12, gz + 1.55)); s2.rotation.y = Math.PI; grp.add(s2);
  }
  // south lot dressing: white globe lamps on black poles along the building edge
  for (const [x, y] of [[-486.5, 280.6], [-475.5, 280.6], [-468.0, 280.6], [-500.5, 272.8]]) { const z = ground.at(x, y); geo.rail.beam(V(x, y, z), V(x, y, z + 3.6), 0.07);
    const gm = new THREE.Mesh(new THREE.SphereGeometry(0.26, 10, 8), new THREE.MeshBasicMaterial({ color: 0xf4ecd8 })); gm.position.copy(V(x, y, z + 3.85)); grp.add(gm); col.addCircle(x, y, 0.1, { kind: 'pole' }); lights.push({ pos: V(x, y, z + 3.5), col: new THREE.Color(1, 0.88, 0.66), r: 9, night: true }); }
  const mats = { conc: concM, wall: wallM, white: whiteM, dark: darkM, yel, stripe: stripeM, steel: steelM, rail: railM, tube: tubeM, floor: Object.assign(psxMaterial({ map: TX.conc, tint: 0x8c8880 }), { polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }) };
  for (const [k, g] of Object.entries(geo)) { const b = g.build(); if (b) grp.add(new THREE.Mesh(b, mats[k])); }
  grp.traverse(o => { if (o.isMesh) o.frustumCulled = false; }); scene.add(grp);
  return { grp, lights };
}
function signTex(t) { const c = document.createElement('canvas'); c.width = 256; c.height = 96; const g = c.getContext('2d'); g.fillStyle = '#1f4f9a'; g.fillRect(0, 0, 256, 96); g.strokeStyle = '#fff'; g.lineWidth = 4; g.strokeRect(6, 6, 244, 84);
  g.fillStyle = '#fff'; g.font = 'bold 30px Questrial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; const w = t.split(' '); if (t.length > 12 && w.length > 1) { const h = Math.ceil(w.length / 2); g.fillText(w.slice(0, h).join(' '), 128, 34); g.fillText(w.slice(h).join(' '), 128, 64); } else g.fillText(t, 128, 49);
  const tx = new THREE.CanvasTexture(c); tx.colorSpace = THREE.SRGBColorSpace; return tx; }

// ---------- saved cars: anything left inside either garage persists across loads ----------
const KEY = 'exhibit_garage_v1';
export function garagePersist(VEH) {
  if (!VEH) return; { const orig = VEH.adopt.bind(VEH); VEH.adopt = (k) => { const v = orig(k); v.src = [k.c.x, k.c.y]; return v; }; }
  let saved = []; try { saved = JSON.parse(localStorage.getItem(KEY) || '[]'); } catch (e) { saved = []; }
  for (const s of saved) { try {
    let v = null; if (s.src) { const k = (VEH.cars?.userData.parked || []).find(k => !k.taken && Math.abs(k.c.x - s.src[0]) < 0.05 && Math.abs(k.c.y - s.src[1]) < 0.05); if (k) v = VEH.adopt(k); }
    if (!v) v = VEH.spawn({ m: s.m, x: s.x, y: s.y, a: s.a * 180 / Math.PI, c: s.c });
    v.x = s.x; v.y = s.y; v.yaw = s.a; if (s.hp != null) v.hp = s.hp; v.src = s.src || v.src; if (s.tune) v.tune = s.tune; if (s.paint != null) { const m = v.g?.children[0]; if (m?.material?.uniforms?.tint) { m.material.uniforms.tint.value.set(s.paint); v.paintHex = s.paint; v.paintName = s.pn; } } v.seat(); v.parkCollider();
  } catch (e) { console.warn('garage restore', e); } }
  const save = () => { const out = []; for (const v of VEH.list) { if (v.dead || !inGarage(v.x, v.y)) continue; const src = v.src || null;
      out.push({ m: v.c.m, c: v.c.c, x: +v.x.toFixed(2), y: +v.y.toFixed(2), a: +v.yaw.toFixed(3), hp: v.hp, src, tune: v.tune, paint: v.paintHex, pn: v.paintName }); }
    try { localStorage.setItem(KEY, JSON.stringify(out)); } catch (e) {} return out; };
  setInterval(save, 4000); addEventListener('beforeunload', save); window.__GARAGE = { save, inGarage, GZ };
}
