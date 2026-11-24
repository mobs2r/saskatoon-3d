// M4 — the Exhibition (Prairieland Park by the WDM, parody-named "Prairielore Park"): fenced grounds with the exhibition halls,
// Klaus Veen's club (interior: DJ booth, lasers, fog, strobes, KV music, a non-hostile dancing crowd of clowns, furries and
// purple-eyed dead — no-gun zone), the midway (the Crazy Clown's fenced fairground arena: Ferris wheel, carousel, swing ride,
// Zipper, big top, booths, wreckage), Marquis Downs racetrack (closed 2020: real name), the WDM (parody) with its fence lettering,
// Earle's Farm & Garden / Masterfeedz, Stan's (Midway Furs hub), Vito Lyle at the harbour and Saltline dockhands.
import * as THREE from 'three';
import { V } from './world.js';
import { Kit, mat, basic, signTex, ctex, drapeSlab, rng } from './kit3.js';
import { EXPO, WDM, STANS, EARLS } from './south.js';
import { makeRigged, boneProp } from './npc.js';
import { makeClown } from './clowns.js';
import { VOICES } from './dialogue.js';
import { bus } from './mix.js';

VOICES.klaus ||= { name: 'Klaus Veen', pitch: 138, speed: 25, wave: 'triangle', vary: 0.1, formant: 820, gain: 0.12 };
VOICES.stan ||= { name: 'Stan', pitch: 112, speed: 22, wave: 'sawtooth', vary: 0.1, formant: 620, gain: 0.1 };
VOICES.fur ||= { name: 'Midway Furs', pitch: 300, speed: 32, wave: 'square', vary: 0.3, formant: 1600, gain: 0.07 };
VOICES.salt ||= { name: 'Saltline', pitch: 120, speed: 22, wave: 'sawtooth', vary: 0.12, formant: 600, gain: 0.1 };

export const CLUB_DOOR = { x: -853.2, y: -1690 };
export const MIDWAY = { x0: -910, x1: -778, y0: -1872, y1: -1735 };
export const BOSS_AT = [-840, -1858];
export const TRAILER_AT = [-812, -1858];
const FUR_COLS = [0xd87a2a, 0x3a8ad8, 0xe8e0d0, 0x8a5aa8, 0x6ab04a, 0xd8d040, 0x3a3a3a, 0xe88ab0];

export function makeFurry(i = Math.floor(Math.random() * 8)) {
  const c = FUR_COLS[i % FUR_COLS.length], c2 = FUR_COLS[(i + 3) % FUR_COLS.length];
  const g = makeRigged('civ', { coat: c, pants: c, skin: c, hairc: c, hat: false, backpack: false, plain: true });
  const M = (col) => new THREE.MeshLambertMaterial({ color: col });
  boneProp(g, 'Head', new THREE.SphereGeometry(0.17, 10, 8), M(c), [0, 1.69, 0.02]);
  boneProp(g, 'Head', new THREE.BoxGeometry(0.15, 0.1, 0.13), M(0xf0ece0), [0, 1.63, 0.15]);
  boneProp(g, 'Head', new THREE.SphereGeometry(0.03, 6, 5), M(0x141414), [0, 1.665, 0.22]);
  for (const s of [-1, 1]) { boneProp(g, 'Head', new THREE.ConeGeometry(0.055, 0.15, 5), M(c2), [s * 0.1, 1.85, 0], [0, 0, -s * 0.3]);
    boneProp(g, 'Head', new THREE.SphereGeometry(0.035, 6, 5), M(0xffffff), [s * 0.06, 1.72, 0.15]); boneProp(g, 'Head', new THREE.SphereGeometry(0.018, 5, 4), M(0x101010), [s * 0.06, 1.72, 0.18]); }
  boneProp(g, 'pelvis', new THREE.CylinderGeometry(0.03, 0.08, 0.6, 6), M(c2), [0, 0.95, -0.32], [-1.0, 0, 0]);
  for (const h of ['hand_l', 'hand_r']) boneProp(g, h, new THREE.SphereGeometry(0.065, 6, 5), M(c2), h === 'hand_l' ? [0.72, 1.42, 0] : [-0.72, 1.42, 0]);
  g.userData.furry = true; return g;
}
function purpleZombie() {
  const g = makeRigged('zombie'), m = new THREE.MeshBasicMaterial({ color: 0xc050ff });
  for (const s of [-1, 1]) boneProp(g, 'Head', new THREE.SphereGeometry(0.02, 5, 4), m, [s * 0.034, 1.675, 0.115]);
  return g;
}

export function buildExpo({ scene, S, ground, T, col, DAY, INT, life, MS, player, VEH, CLOWNS }) {
  const K = new Kit({ col, ground, name: 'expo' });
  const steel = mat({ map: T.steel, tint: 0x8a9094 }), white = mat(0xe8e6e0), black = mat(0x18181a), red = mat(0xb02a22), yellow = mat(0xd8b020), conc = mat({ map: T.concrete, tint: 0xc0bcb4 });
  const hallM = mat({ map: T.steel, tint: 0xd8d0b8 }), hallR = mat({ map: T.steel, tint: 0x7a7a74 }), band = mat({ map: T.steel, tint: 0x2a5a3a });
  const chain = mat({ map: T.chainlink, alphaTest: 0.4, side: THREE.DoubleSide, tint: 0xc0c4c4 }), wood = mat({ map: T.board, tint: 0x7a5a3a }), fabricR = mat({ map: T.fabric, tint: 0xc02a22 });
  const asph = mat({ map: T.asphalt, tint: 0xa8a8a8 }), dirt = mat({ map: T.dirt, tint: 0xa88a64 });
  const gz = (x, y) => ground.at(x, y);
  const rnd = rng(2007);
  // ---------- fences ----------
  const fence = (pts, gaps = [], h = 2.4) => { for (let i = 0; i < pts.length - 1; i++) { const a = pts[i], b = pts[i + 1], L = Math.hypot(b[0] - a[0], b[1] - a[1]), ux = (b[0] - a[0]) / L, uy = (b[1] - a[1]) / L;
      for (let s = 0; s < L - 0.01; s += 3) { const s1 = Math.min(L, s + 3), mx = a[0] + ux * (s + s1) / 2, my = a[1] + uy * (s + s1) / 2; if (gaps.some(([gx, gy, gr]) => Math.hypot(mx - gx, my - gy) < gr)) continue;
        const p = [a[0] + ux * s, a[1] + uy * s], q = [a[0] + ux * s1, a[1] + uy * s1], z = Math.min(gz(...p), gz(...q));
        K.box(mx, my, z, s1 - s, 0.02, h, chain, { a: Math.atan2(uy, ux), rep: 2 }); K.cyl(p[0], p[1], z, 0.04, h + 0.1, steel);
        col.addSeg(p, q, { zTop: z + h, kind: 'fence', thin: true }); } } };
  const E = EXPO;
  fence([[E.x1, E.y1], [E.x0, E.y1], [E.x0, E.y0], [E.x1, E.y0], [E.x1, E.y1]], [[E.x1, -1695, 10], [-992, E.y1, 8], [-992, E.y0, 6], [-1180, E.y1, 6]]);
  // ---------- the halls (A–D) ----------
  const HALLS = [['A', -1130, 60], ['B', -1065, 60], ['C', -1000, 60], ['D', -938, 52]];
  for (const [n, cx, w] of HALLS) { const cy = -1705, z = Math.min(gz(cx - w / 2, cy - 40), gz(cx + w / 2, cy + 40)) - 0.3;
    K.box(cx, cy, z, w, 80, 9.5, hallM, { c: true, rep: 4 }); K.box(cx, cy, z + 9.5, w + 1, 81, 0.6, hallR, { top: true }); K.box(cx, cy - 40.05, z + 6.6, w, 0.1, 1.2, band); K.box(cx, cy + 40.05, z + 6.6, w, 0.1, 1.2, band);
    const t = signTex(256, 256, '#2a5a3a', [{ t: n, size: 200, color: '#f0ece0' }], { grime: 40 }); K.plane(cx, cy - 40.12, z + 3.8, 4, 4, mat({ map: t }), 0);
    for (let k = -1; k <= 1; k += 2) K.box(cx + k * w / 4, cy - 40.08, z, 6, 0.1, 5, mat(0x3a3e42)); }
  { const t = signTex(1024, 128, '#2a5a3a', [{ t: 'PRAIRIELORE PARK · EXHIBITION HALLS', size: 66, color: '#f0ece0' }], { border: '#f0ece0' }); K.plane(-1065, -1745.2, gz(-1065, -1745) + 8.2, 40, 5, mat({ map: t }), 0); }
  // ---------- Klaus Veen's club (exterior) ----------
  { const x0 = -905, x1 = -855, y0 = -1715, y1 = -1665, cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, z = Math.min(gz(x0, y0), gz(x1, y1)) - 0.3;
    K.box(cx, cy, z, 50, 50, 11, mat({ map: T.steel, tint: 0x26222c }), { c: true, rep: 3 }); K.box(cx, cy, z + 11, 51, 51, 0.6, black, { top: true });
    const neon = signTex(1024, 256, null, [{ t: 'KLAUS VEEN', size: 150, color: '#e8c8ff', glow: '#b040ff', blur: 30 }], { grime: 0 });
    K.plane(x1 + 0.12, cy, z + 8, 22, 5.5, new THREE.MeshBasicMaterial({ map: neon, transparent: true, alphaTest: 0.05 }), Math.PI / 2);
    const kv = signTex(256, 256, null, [{ t: 'KV', size: 170, color: '#ffffff', glow: '#40e0ff', blur: 26 }], { grime: 0 });
    K.plane(x1 + 0.12, cy + 15, z + 4.5, 4, 4, new THREE.MeshBasicMaterial({ map: kv, transparent: true, alphaTest: 0.05 }), Math.PI / 2);
    K.box(x1 + 2, CLUB_DOOR.y, z + 3.6, 4, 8, 0.25, black); K.cyl(x1 + 3.8, CLUB_DOOR.y - 3.8, z, 0.08, 3.6, steel); K.cyl(x1 + 3.8, CLUB_DOOR.y + 3.8, z, 0.08, 3.6, steel);
    K.box(x1 + 0.06, CLUB_DOOR.y, z, 0.1, 2.6, 3, mat(0x0a0a0a));
    const nogun = signTex(256, 256, '#f2f0e8', [{ t: 'NO GUNS', size: 52, color: '#c81e14', y: 70 }, { t: 'DANCE OR LEAVE', size: 30, color: '#1a1a1a', y: 150 }, { t: '— KV', size: 30, color: '#1a1a1a', y: 200 }], { border: '#c81e14' });
    K.plane(x1 + 0.12, CLUB_DOOR.y + 2.5, z + 1.6, 1, 1, mat({ map: nogun }), Math.PI / 2);
    // velvet rope + queue stanchions
    for (let k = 0; k < 5; k++) K.cyl(x1 + 2.2 + k * 1.2, CLUB_DOOR.y - 2.2, z, 0.05, 1, mat(0xc8a830));
    DAY?.addLight({ pos: V(x1 + 3, cy, z + 7), col: new THREE.Color(1.4, 0.5, 2.2), r: 18, pri: 0.7, k: () => (DAY.n || 0) > 0.2 ? 1 : 0.3 }); }
  // ---------- parking lot between the club and Lorne ----------
  scene.add(drapeSlab(ground, [[-850, -1722], [-772, -1722], [-772, -1652], [-850, -1652]], 4, asph, 0.05, 8));
  // ---------- main gate pylon on Lorne: the Prairielore sign + Cycle Mania '09 banner (Oscar's refs) ----------
  { const x = -762, y = -1712, z = gz(x, y); K.box(x, y - 4, z, 0.5, 0.5, 9, steel); K.box(x, y + 4, z, 0.5, 0.5, 9, steel);
    const s = signTex(1024, 512, '#2a5a3a', [{ t: 'PRAIRIELORE', size: 150, y: 170 }, { t: 'PARK', size: 130, y: 330 }, { t: 'EXHIBITION · TRADE SHOWS · RACING', size: 40, y: 450, color: '#d8e8d0' }], { border: '#f0ece0', bw: 10 });
    K.plane(x + 0.3, y, z + 6.4, 9, 4.5, mat({ map: s }), Math.PI / 2); K.plane(x - 0.3, y, z + 6.4, 9, 4.5, mat({ map: s }), -Math.PI / 2);
    const b = signTex(1024, 192, '#f0e8d0', [{ t: "CYCLE MANIA '09", size: 110, color: '#c81e14' }], { border: '#1a1a1a' });
    K.plane(x + 0.32, y, z + 2.9, 8.4, 1.6, mat({ map: b }), Math.PI / 2); K.plane(x - 0.32, y, z + 2.9, 8.4, 1.6, mat({ map: b }), -Math.PI / 2); }
  // ---------- the midway: the Crazy Clown's fenced arena ----------
  const M = MIDWAY, spin = [];
  fence([[M.x1, M.y1], [M.x0, M.y1], [M.x0, M.y0], [M.x1, M.y0], [M.x1, M.y1]], [[-842, M.y1, 7], [M.x1, -1792, 7], [M.x0, -1800, 5]], 2.2);
  scene.add(drapeSlab(ground, [[M.x0, M.y0], [M.x1, M.y0], [M.x1, M.y1], [M.x0, M.y1]], 4, dirt, 0.04, 6));
  // Ferris wheel (turns slowly, creaking)
  { const cx = -876, cy = -1832, z = gz(cx, cy), R = 13, H = R + 2.5, wg = new THREE.Group();
    for (const s of [-1.4, 1.4]) { K.beam([cx - 6, cy + s, z], [cx, cy + s, z + H], 0.35, steel); K.beam([cx + 6, cy + s, z], [cx, cy + s, z + H], 0.35, steel); }
    K.box(cx, cy, z, 14, 4, 0.5, conc, { c: true, top: true });
    const rim = new THREE.TorusGeometry(R, 0.18, 4, 36), spokeM = new THREE.MeshLambertMaterial({ color: 0xd8d8d0 });
    for (const s of [-1.2, 1.2]) { const m = new THREE.Mesh(rim, spokeM); m.position.z = s; wg.add(m); }
    for (let k = 0; k < 12; k++) { const a = k / 12 * Math.PI * 2; const sp = new THREE.Mesh(new THREE.BoxGeometry(0.12, R, 0.12), spokeM); sp.position.set(Math.cos(a) * R / 2, Math.sin(a) * R / 2, 0); sp.rotation.z = a - Math.PI / 2; wg.add(sp);
      const gd = new THREE.Group(), cab = new THREE.Mesh(new THREE.BoxGeometry(1.6, 1.3, 1.8), new THREE.MeshLambertMaterial({ color: [0xc02a22, 0x2a6ac0, 0xd8b020, 0x3a9a4a][k % 4] })); cab.position.y = -1.1; gd.add(cab); gd.position.set(Math.cos(a) * R, Math.sin(a) * R, 0); gd.userData.gond = true; wg.add(gd); }
    wg.position.copy(V(cx, cy, z + H)); wg.rotation.y = Math.PI / 2; scene.add(wg); spin.push({ o: wg, ax: 'z', w: 0.05, gond: true }); }
  // carousel (static, broken): walkable platform + horses on poles + striped canopy
  { const cx = -812, cy = -1765, z = gz(cx, cy); K.cyl(cx, cy, z, 7, 0.6, wood, { c: false, top: true, seg: 16 }); K.cyl(cx, cy, z, 0.7, 6, mat(0xd8b020), { c: true });
    const can = new THREE.ConeGeometry(7.6, 2.4, 16); can.translate(cx, z + 6.6, -cy); K.geo(can, fabricR);
    for (let k = 0; k < 12; k++) { const a = k / 12 * Math.PI * 2, x = cx + Math.cos(a) * 5.2, y = cy + Math.sin(a) * 5.2; K.cyl(x, y, z + 0.6, 0.04, 5, mat(0xd8b020)); K.box(x, y, z + 1.4 + (k % 2) * 0.4, 1.4, 0.35, 0.6, white, { a: a + Math.PI / 2 }); } }
  // swing ride: mast + top + chair chains (top turns slowly in the wind)
  { const cx = -862, cy = -1768, z = gz(cx, cy), sg = new THREE.Group(); K.cyl(cx, cy, z, 0.6, 11, steel, { c: true }); K.cyl(cx, cy, z, 3, 0.4, conc, { top: true });
    const top = new THREE.Mesh(new THREE.ConeGeometry(4.5, 1.6, 12), new THREE.MeshLambertMaterial({ color: 0x2a6ac0 })); sg.add(top);
    for (let k = 0; k < 12; k++) { const a = k / 12 * Math.PI * 2, ch = new THREE.Mesh(new THREE.BoxGeometry(0.04, 4.5, 0.04), new THREE.MeshLambertMaterial({ color: 0x777777 })); ch.position.set(Math.cos(a) * 4.2, -2.6, Math.sin(a) * 4.2); sg.add(ch);
      const seat = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.1, 0.5), new THREE.MeshLambertMaterial({ color: 0xd8b020 })); seat.position.set(Math.cos(a) * 4.2, -4.9, Math.sin(a) * 4.2); sg.add(seat); }
    sg.position.copy(V(cx, cy, z + 11.5)); scene.add(sg); spin.push({ o: sg, ax: 'y', w: 0.12 }); }
  // the Zipper: tall rotating boom with cars
  { const cx = -802, cy = -1845, z = gz(cx, cy), zg = new THREE.Group(); K.box(cx, cy, z, 3, 3, 9, mat({ map: T.steel, tint: 0x6a2a8a }), { c: true }); K.box(cx, cy, z, 8, 4, 0.5, conc, { top: true });
    const boom = new THREE.Mesh(new THREE.BoxGeometry(1.2, 18, 0.8), new THREE.MeshLambertMaterial({ color: 0xd8b020 })); zg.add(boom);
    for (const s of [-1, 1]) for (let k = 0; k < 3; k++) { const car = new THREE.Mesh(new THREE.BoxGeometry(1.6, 1.4, 1.4), new THREE.MeshLambertMaterial({ color: 0xc02a22 })); car.position.set(s * 1.1, -7.5 + k * 7.5, 0); zg.add(car); }
    zg.position.copy(V(cx, cy, z + 9.5)); scene.add(zg); spin.push({ o: zg, ax: 'z', w: 0.22, swing: true }); }
  // big top: striped tent
  { const cx = -835, cy = -1805, z = gz(cx, cy), st = ctex(256, 64, (g, w, h) => { for (let i = 0; i < 16; i++) { g.fillStyle = i % 2 ? '#e8e0d0' : '#c02a22'; g.fillRect(i * 16, 0, 16, h); } });
    const tm = mat({ map: st, side: THREE.DoubleSide }); const wall = new THREE.CylinderGeometry(10, 10, 3.5, 20, 1, true); wall.translate(cx, z + 1.75, -cy); K.geo(wall, tm);
    const roof = new THREE.ConeGeometry(10.6, 6, 20, 1, true); roof.translate(cx, z + 6.5, -cy); K.geo(roof, tm); K.cyl(cx, cy, z, 0.18, 10.5, steel);
    for (let k = 0; k < 20; k++) { const a = k / 20 * Math.PI * 2; if (Math.abs(a - Math.PI * 0.5) < 0.5) continue; col.addCircle(cx + Math.cos(a) * 10, cy + Math.sin(a) * 10, 0.9, { zTop: z + 3.5, kind: 'wall' }); } }
  // booths (striped awnings), food trucks, wreckage
  { for (let i = 0; i < 9; i++) { const x = (i < 4 ? -902 : -828) + (i % 5) * 9.5, y = -1742, z = gz(x, y); if (x > -858 && x < -826) continue;
      K.box(x, y, z, 7, 3, 2.4, wood, { c: true, top: true }); const aw = ctex(128, 32, (g, w, h) => { for (let k = 0; k < 8; k++) { g.fillStyle = k % 2 ? '#f0e8d0' : ['#c02a22', '#2a6ac0', '#3a9a4a'][i % 3]; g.fillRect(k * 16, 0, 16, h); } });
      K.box(x, y - 1.8, z + 2.4, 7.4, 1.6, 0.08, mat({ map: aw }), { rx: 0.3 }); }
    const wr = [[-890, -1790, 0.7], [-820, -1820, 2.1], [-895, -1860, 1.2], [-860, -1798, 2.8]];
    for (const [x, y, a] of wr) { const z = gz(x, y); K.box(x, y, z, 4, 2.4, 1.2, wood, { a, c: true, top: true, rz: 0.2 }); K.box(x + 2, y + 1, z, 2.4, 0.2, 1.4, mat({ map: T.board, tint: 0x3a2a1a }), { a: a + 1 }); }
    for (let i = 0; i < 40; i++) { const x = M.x0 + 4 + rnd() * (M.x1 - M.x0 - 8), y = M.y0 + 4 + rnd() * (M.y1 - M.y0 - 8), z = gz(x, y); K.box(x, y, z, 0.6 + rnd() * 1.6, 0.15 + rnd() * 0.3, 0.05, mat({ map: T.board, tint: 0x8a6a4a }), { a: rnd() * 6 }); }
    // ticket booth + the Clown's throne stage
    K.box(-845, -1738, gz(-845, -1738), 2.4, 2.4, 2.6, red, { c: true, top: true });
    const [bx, by] = BOSS_AT, bz = gz(bx, by); K.box(bx, by - 2, bz, 14, 7, 1.2, wood, { c: true, top: true }); for (let k = 0; k < 4; k++) K.box(bx - 4 + k * 2.6, by + 2.1 + 0.4 * 0, bz, 2.4, 1.2, 0.4 + k * 0.0, wood, { top: true });
    const th = signTex(1024, 256, '#1a1a1a', [{ t: 'KING OF THE MIDWAY', size: 90, color: '#ffd21a', glow: '#ff3a3a' }], { grime: 200 }); K.plane(bx, by - 5.62, bz + 4.2, 12, 3, mat({ map: th }), 0); K.plane(bx, by - 5.58, bz + 4.2, 12, 3, mat({ map: th }), Math.PI);
    K.box(bx - 6.5, by - 5.4, bz, 0.3, 0.3, 5.5, steel); K.box(bx + 6.5, by - 5.4, bz, 0.3, 0.3, 5.5, steel); }
  // string lights over the midway (bulbs glow at night)
  const bulbs = [];
  { const bm = new THREE.MeshBasicMaterial({ color: 0xffd890 }); const runs = [[[-905, -1745], [-780, -1745]], [[-842, -1740], [-842, -1868]], [[-905, -1790], [-780, -1790]]];
    for (const [a, b] of runs) { const L = Math.hypot(b[0] - a[0], b[1] - a[1]); for (let s = 0; s < L; s += 2.2) { const t = s / L, x = a[0] + (b[0] - a[0]) * t, y = a[1] + (b[1] - a[1]) * t, z = gz(x, y) + 5.2 - Math.sin(t * Math.PI * 6) ** 2 * 0.6; const m = new THREE.Mesh(new THREE.SphereGeometry(0.08, 4, 3), bm); m.position.copy(V(x, y, z)); bulbs.push(m); } }
    const bg = new THREE.Group(); bulbs.forEach(b => bg.add(b)); bg.visible = false; scene.add(bg); bulbs.grp = bg;
    for (const [x, y] of [[-860, -1760], [-830, -1830], [-800, -1770]]) DAY?.addLight({ pos: V(x, y, gz(x, y) + 5), col: new THREE.Color(1.8, 1.3, 0.6), r: 16, pri: 1, k: () => (DAY.n || 0) > 0.3 ? 0.8 : 0 }); }
  // ---------- Marquis Downs (racetrack, closed 2020 — real name) ----------
  { const cx = -1110, cy = -1868, hs = 85, Ri = 40, Ro = 56, pos = [], uv = [];
    const ptAt = (t, r) => { const L = 2 * hs * 2 + 2 * Math.PI * Ri; let s = t * L; if (s < 2 * hs) return [cx - hs + s, cy - r, s]; s -= 2 * hs; if (s < Math.PI * Ri) { const a = -Math.PI / 2 + s / Ri; return [cx + hs + Math.cos(a) * r, cy + Math.sin(a) * r, s]; } s -= Math.PI * Ri; if (s < 2 * hs) return [cx + hs - s, cy + r, s]; s -= 2 * hs; const a = Math.PI / 2 + s / Ri; return [cx - hs + Math.cos(a) * r, cy + Math.sin(a) * r, s]; };
    const N = 240; for (let i = 0; i < N; i++) { const t0 = i / N, t1 = (i + 1) / N, a0 = ptAt(t0, Ri), b0 = ptAt(t0, Ro), a1 = ptAt(t1, Ri), b1 = ptAt(t1, Ro);
      for (const [p, u, v] of [[a0, t0, 0], [b0, t0, 1], [b1, t1, 1], [a0, t0, 0], [b1, t1, 1], [a1, t1, 0]]) { const w = V(p[0], p[1], gz(p[0], p[1]) + 0.05); pos.push(w.x, w.y, w.z); uv.push(u * 60, v * 4); } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.computeVertexNormals();
    const tm = new THREE.Mesh(g, mat({ map: T.dirt, tint: 0x9a7a58 })); tm.frustumCulled = false; scene.add(tm);
    // white rails (grindable), inner + outer
    for (const r of [Ri - 0.6, Ro + 0.6]) { const pts = []; for (let i = 0; i <= 120; i++) { const p = ptAt(i / 120, r); pts.push([p[0], p[1], gz(p[0], p[1]) + 1.05]); }
      for (let i = 0; i < pts.length - 1; i++) { K.beam(pts[i], pts[i + 1], 0.09, white); if (i % 2 === 0) K.cyl(pts[i][0], pts[i][1], pts[i][2] - 1.05, 0.05, 1.05, white); col.addSeg([pts[i][0], pts[i][1]], [pts[i + 1][0], pts[i + 1][1]], { zTop: pts[i][2] + 0.05, kind: 'rail' }); }
      K.grind('rail_abs', pts); }
    // grandstand (tiered, walkable) + roof, on the north side facing the track
    { const x = -1105, z0 = gz(x, -1800); for (let k = 0; k < 9; k++) K.box(x, -1806 + k * 1.6, z0, 90, 1.6, 0.6 + k * 0.55, conc, { c: k === 8, top: true });
      for (let k = -3; k <= 3; k++) K.box(x + k * 15, -1793, z0, 0.4, 0.4, 9.5, steel); K.box(x, -1797, z0 + 9.5, 92, 14, 0.4, mat({ map: T.steel, tint: 0x3a5a7a }), { rx: -0.1 });
      const s = signTex(1024, 160, '#1c2a44', [{ t: 'MARQUIS DOWNS', size: 100, color: '#f0d890' }], { border: '#f0d890' }); K.plane(x, -1790.7, z0 + 10.5, 26, 4, mat({ map: s }), 0); K.plane(x, -1790.5, z0 + 10.5, 26, 4, mat({ map: s }), Math.PI); }
    // tote board in the infield + starting gate on the backstretch
    { const x = cx, y = cy, z = gz(x, y); K.box(x, y, z, 18, 2, 7, black, { c: true }); const tb = signTex(512, 192, '#0a0a0a', [{ t: 'WIN 7   PLACE 3   SHOW 1', size: 40, color: '#ffb030', y: 70 }, { t: 'NO RACING TODAY', size: 46, color: '#ff4030', y: 140 }], { grime: 0 }); K.plane(x, y + 1.05, z + 4.5, 16, 5, basic({ map: tb }), Math.PI);
      const sx = cx - 20, sy = cy + 48; for (let k = 0; k <= 8; k++) K.box(sx + k * 1.8, sy, gz(sx, sy), 0.15, 4, 2.6, mat(0x2a6a3a)); K.box(sx + 7.2, sy, gz(sx, sy) + 2.6, 16, 4.2, 0.3, mat(0x2a6a3a)); }
    // barns
    for (const x of [-1235, -1195, -1155]) { const y = -1944, z = gz(x, y) - 0.2; K.box(x, y, z, 32, 14, 4.2, mat({ map: T.board, tint: 0x8a2a22 }), { c: true }); const r = new THREE.CylinderGeometry(7.4, 7.4, 32.4, 4, 1, false, 0, Math.PI); r.rotateZ(Math.PI / 2); r.scale(1, 0.45, 1); r.translate(x, z + 4.2, -y); K.geo(r, mat({ map: T.steel, tint: 0x5a5a56 })); } }
  // ---------- the WDM (parody) with its fence lettering ----------
  { const W = WDM, cx = (W.x0 + W.x1) / 2, cy = (W.y0 + W.y1) / 2, z = Math.min(gz(W.x0, W.y0), gz(W.x1, W.y1), gz(W.x0, W.y1), gz(W.x1, W.y0)) - 0.3;
    K.box(cx, cy, z, W.x1 - W.x0, W.y1 - W.y0, 8.5, mat({ map: T.steel, tint: 0x8a8a86 }), { c: true, rep: 4 }); K.box(cx, cy, z + 8.5, W.x1 - W.x0 + 1, W.y1 - W.y0 + 1, 0.5, hallR, { top: true });
    K.box(W.x0 - 0.06, cy + 20, z, 0.1, 8, 4, mat(0x3a3e42));
    // fence along the road, letters mounted one per panel
    const fx = W.x0 - 8; fence([[fx, W.y0 + 4], [fx, W.y1 + 6]], [[fx, cy + 20, 5]], 2.2);
    const txt = 'WESTERN DEVELOPING MUSEUM'; let y = W.y1 + 2; for (const ch of txt) { if (ch === ' ') { y -= 1.3; continue; } const t = signTex(128, 128, '#f2f0e4', [{ t: ch, size: 104, color: '#1c3a6a' }], { grime: 20 }); K.plane(fx - 0.06, y, gz(fx, y) + 1.4, 1.1, 1.1, mat({ map: t }), -Math.PI / 2); y -= 1.9; if (Math.abs(y - (cy + 20)) < 5) y -= 10; }
    // steam traction engine on display
    { const x = -640, y = -1716, tz = gz(x, y); K.cyl(x, y, tz + 1.6, 0.8, 4, black, { rz: Math.PI / 2 }); K.cyl(x - 2.2, y - 1.3, tz, 1.4, 0.4, mat(0x8a2a22), { rx: Math.PI / 2 }); K.cyl(x - 2.2, y + 1.3, tz, 1.4, 0.4, mat(0x8a2a22), { rx: Math.PI / 2 }); K.cyl(x + 1.7, y, tz + 1.6, 0.18, 2.4, black); K.box(x, y, tz, 5, 2.4, 0.5, conc, { c: true, top: true }); } }
  // ---------- Earle's Farm & Garden / Masterfeedz (Oscar's refs, parody) ----------
  { const R = EARLS, cx = (R.x0 + R.x1) / 2, cy = (R.y0 + R.y1) / 2, z = Math.min(gz(R.x0, R.y0), gz(R.x1, R.y1)) - 0.3;
    K.box(cx, cy, z, R.x1 - R.x0, R.y1 - R.y0, 6, mat({ map: T.steel, tint: 0xd8d0b0 }), { c: true, rep: 3 }); K.box(cx, cy, z + 6, R.x1 - R.x0 + 1, R.y1 - R.y0 + 1, 0.4, mat({ map: T.steel, tint: 0x2a6a3a }), { top: true });
    const s = signTex(1024, 192, '#2a6a3a', [{ t: "EARLE'S FARM & GARDEN", size: 84, color: '#f8f0d0' }], { border: '#f8f0d0' }); K.plane(R.x0 - 0.08, cy, z + 4.6, 30, 3.2, mat({ map: s }), -Math.PI / 2);
    const m2 = signTex(512, 192, '#f8f0d0', [{ t: 'MASTERFEEDZ', size: 76, color: '#2a4a8a', y: 80 }, { t: 'DEALER', size: 44, color: '#c81e14', y: 150 }], { border: '#2a4a8a' }); K.plane(R.x0 - 0.1, cy + 7, z + 2.2, 4, 1.6, mat({ map: m2 }), -Math.PI / 2); }
  // ---------- Stan's (Midway Furs hub) ----------
  { const R = STANS, cx = (R.x0 + R.x1) / 2, cy = (R.y0 + R.y1) / 2, z = Math.min(gz(R.x0, R.y0), gz(R.x1, R.y1)) - 0.3;
    K.box(cx, cy, z, R.x1 - R.x0, R.y1 - R.y0, 5.2, mat({ map: T.facades, tint: 0x8a4a3a }), { c: true, rep: 4 }); K.box(cx, cy, z + 5.2, R.x1 - R.x0 + 1, R.y1 - R.y0 + 1, 0.4, black, { top: true });
    const n = signTex(512, 160, null, [{ t: "STAN'S", size: 120, color: '#ffe0a0', glow: '#ff7a20', blur: 24 }], { grime: 0 }); K.plane(cx, R.y1 + 0.1, z + 4.2, 10, 3, new THREE.MeshBasicMaterial({ map: n, transparent: true, alphaTest: 0.05 }), Math.PI);
    const t2 = signTex(512, 128, '#1a1a1a', [{ t: 'SPORTS ON TAP', size: 60, color: '#40d0ff' }], { border: '#40d0ff', grime: 30 }); K.plane(cx + 9, R.y1 + 0.1, z + 2.6, 6, 1.5, mat({ map: t2 }), Math.PI);
    const pr = signTex(512, 128, '#f0e8d0', [{ t: 'MIDWAY FURS WELCOME ♥', size: 48, color: '#e05aa8' }], { border: '#e05aa8' }); K.plane(cx - 8, R.y1 + 0.1, z + 2.4, 5, 1.25, mat({ map: pr }), Math.PI);
    K.box(cx, R.y1 + 6, z, 30, 10, 0.25, mat({ map: T.planks, tint: 0x8a6a4a }), { top: true });   // patio deck
    for (let k = 0; k < 4; k++) { K.cyl(cx - 10 + k * 7, R.y1 + 6, z + 0.25, 0.6, 0.8, wood, { c: true, top: true }); }
    DAY?.addLight({ pos: V(cx, R.y1 + 3, z + 4), col: new THREE.Color(2.0, 1.1, 0.5), r: 14, pri: 0.9, k: () => (DAY.n || 0) > 0.25 ? 1 : 0 }); }
  K.build(scene);

  // ---------- people ----------
  const talkers = [], furs = [];
  const add = (g, x, y, o = {}) => { const n = life?.addNpc(g, x, y, { role: o.role || 'civ', idle: true, yaw: o.yaw }); if (n) Object.assign(n.userData, o.ud || {}); return n; };
  if (life) {
    for (let i = 0; i < 7; i++) { const a = i / 7 * 6.28, x = (STANS.x0 + STANS.x1) / 2 + Math.cos(a) * 7, y = STANS.y1 + 6 + Math.sin(a) * 3; const f = add(makeFurry(i), x, y, { yaw: a + Math.PI, ud: { faction: 'midway', essential: false } }); if (f) furs.push(f); }
    const stan = add(makeRigged('civ', { coat: 0x2a2a2a, hatc: 0x8a2a22, plain: true }), (STANS.x0 + STANS.x1) / 2 - 3, STANS.y1 + 2, { yaw: Math.PI / 2, ud: { faction: 'midway', essential: true } });
    if (stan) talkers.push({ g: stan, name: 'Stan', lines: [['stan', "Welcome to Stan's. Sports on tap, and the TV's still got one channel: static."], ['stan', "The Furs keep the clowns off my patio. Don't let the paws fool you — they hit like a Rider lineman."], ['fur', 'Hiii! Want a hug? Everybody gets a hug. Even you. Especially you.'], ['stan', "Klaus Veen's got his club going in the old hall across Lorne. Best sound on the island. Leave the hardware at the door."]] });
    // Vito 'Mister' Lyle, the Omerta's smuggling boss, out front of Lyle Import-Export
    const lyle = add(makeRigged('civ', { coat: 0x1e2230, pants: 0x1e2230, hatc: 0x141414, plain: true }), -330, -2974, { yaw: Math.PI / 2, ud: { faction: 'marquee', essential: true } });
    if (lyle) { boneProp(lyle, 'Head', new THREE.CylinderGeometry(0.15, 0.17, 0.08, 10), new THREE.MeshLambertMaterial({ color: 0x141414 }), [0, 1.78, 0]); boneProp(lyle, 'Head', new THREE.CylinderGeometry(0.11, 0.12, 0.12, 10), new THREE.MeshLambertMaterial({ color: 0x141414 }), [0, 1.85, 0]);
      talkers.push({ g: lyle, name: "Vito 'Mister' Lyle", lines: [['lyle', "Mister Lyle. Not Vito. Vito was my father, God rest him, and he paid his debts."], ['lyle', "Everything that comes onto this island by water comes past this door. Medicine. Bullets. Espresso. Especially espresso."], ['lyle', "The Omerta handles the theatre. I handle the harbour. Different departments, same family."], ['lyle', "You want work, come back when the boats are running again. I'll have something heavy that needs moving quiet."]] }); }
    for (const [x, y] of [[-336, -2973], [-324, -2973]]) add(makeRigged('civ', { coat: 0x1e2230, pants: 0x1e2230, plain: true, gun: true }), x, y, { role: 'guard', yaw: Math.PI / 2, ud: { faction: 'marquee' } });
    // Saltline dockhands at the marina + port
    for (const [x, y, gun] of [[-985, -2970, false], [-1040, -2970, true], [-900, -2956, false], [-20, -2970, true], [-180, -2998, false]]) { const d = add(makeRigged('civ', { coat: 0xc8a020, hatc: 0x2a3a5a, plain: true, gun }), x, y, { role: gun ? 'guard' : 'civ', ud: { faction: 'saltline' } });
      if (d && !talkers.some(t => t.name === 'Saltline dockhand')) talkers.push({ g: d, name: 'Saltline dockhand', lines: [['salt', "Saltline. We keep the boats, the boats keep us. Nobody sails without saying hi to us first."], ['salt', "Ferry's been tied up since October. Freighter's full of containers nobody's got keys for."], ['salt', "Watch the quay edge. Water's two degrees. You go in, you don't come out."]] }); }
  }
  // ---------- talk prompt (T) for the non-mission characters ----------
  const prompt = document.createElement('div'); prompt.style.cssText = 'position:fixed;left:50%;bottom:22%;transform:translateX(-50%);font:600 17px Questrial;color:#fff;background:rgba(0,0,0,0.55);padding:6px 14px;border-radius:5px;display:none;z-index:30;pointer-events:none'; document.body.appendChild(prompt);
  let near = null;
  addEventListener('keydown', (e) => { if (e.code !== 'KeyT' || e.repeat || !near || MS?.dlg?.active || MS?.talkable || player.driving) return; e.stopImmediatePropagation(); const t = near; prompt.style.display = 'none'; MS?.dlg?.play(typeof t.lines === 'function' ? t.lines() : t.lines); }, true);

  // ---------- Klaus Veen's club (interior pocket) ----------
  let CLUB = null; try { CLUB = buildClubInterior({ INT, DAY, MS, player, T, talkers }); } catch (e) { console.warn('club', e); }

  // ---------- MG job hooks (mgjob.js) ----------
  let boss = null, trailerG = null, truck = null;
  const api = {
    talkers, CLUB, furs,
    spawnBoss() { if (!life) return null; const g = makeClown(0); boss = life.addNpc(g, BOSS_AT[0], BOSS_AT[1] + 1, { role: 'guard', yaw: -Math.PI / 2 });
      Object.assign(boss.userData, { faction: 'clowns', hp: 34, clown: true, boss: true, twitch: 1, barkT: 1, lungeT: 0, feedT: 0, essential: false, name: 'THE CRAZY CLOWN', mg: true });
      // the Crazy Clown: bigger, a crown, and a belt-fed machine gun
      g.scale.setScalar(1.18); boneProp(g, 'Head', new THREE.CylinderGeometry(0.13, 0.11, 0.12, 6, 1, true), new THREE.MeshBasicMaterial({ color: 0xffd21a, side: THREE.DoubleSide }), [0, 1.86, 0]);
      boneProp(g, 'hand_r', new THREE.BoxGeometry(1.1, 0.12, 0.09), new THREE.MeshLambertMaterial({ color: 0x1a1a1a }), [-1.1, 1.43, 0]);
      if (CLOWNS?.spawnAt) { CLOWNS.spawnAt(-870, -1790, 3); CLOWNS.spawnAt(-805, -1800, 3); }
      return boss; },
    get boss() { return boss; },
    showTrailer() { if (trailerG) return; trailerG = makeTrailer(T); const [x, y] = TRAILER_AT; trailerG.position.copy(V(x, y, gz(x, y))); scene.add(trailerG);
      if (window.__VEH && !truck) { try { truck = window.__VEH.spawn({ m: 'silverado', x: x + 7.5, y, a: 180, c: 'maroon' }); } catch (e) { console.warn('truck', e); } } },
    hitched() { return !!(window.__VEH?.active?.trailer?.g === trailerG && trailerG); },
    tryHitch() { const v = window.__VEH?.active; if (!v?.driving || !trailerG || v.trailer) return false; if (Math.hypot(v.x - trailerG.position.x, v.y + trailerG.position.z) < 9) { v.attachTrailer(trailerG, 3.6); MS?.pop('TRAILER HITCHED — tow it to Peter at Victoria School', '#ffd21a'); return true; } return false; },
    trailerPos() { return trailerG ? [trailerG.position.x, -trailerG.position.z] : null; },
    clear() { const v = window.__VEH?.active; if (v?.trailer?.g === trailerG) v.detachTrailer(); trailerG?.removeFromParent(); trailerG = null; },
    update(dt) {
      for (const s of spin) { if (s.swing) s.o.rotation.z = Math.sin(performance.now() / 1000 * s.w) * 1.2; else s.o.rotation[s.ax] += s.w * dt; if (s.gond) for (const c of s.o.children) if (c.userData.gond) c.rotation.z = -s.o.rotation.z; }
      if (bulbs.grp) bulbs.grp.visible = (DAY?.n || 0) > 0.3;
      // talk prompt
      near = null; if (!INT?.inside || INT.inside.id === 'klaus') { let bd = 3.2; for (const t of talkers) { const u = t.g.userData; if (u.dead) continue; const x = t.wx ?? u.x, y = t.wy ?? u.y; if (t.inClub ? INT?.inside?.id !== 'klaus' : !!INT?.inside) continue; const d = Math.hypot(player.p.x - x, player.p.y - y); if (d < bd) { bd = d; near = t; } } }
      const show = near && !MS?.dlg?.active && !MS?.talkable && !player.driving; prompt.style.display = show ? 'block' : 'none'; if (show) prompt.textContent = `T — talk to ${near.name}`;
      CLUB?.update(dt);
    },
  };
  window.__EXPO = api; return api;
}

function makeTrailer(T) {
  const g = new THREE.Group(), M = (c) => new THREE.MeshLambertMaterial({ color: c });
  const bed = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.2, 1.7), M(0x3a3a34)); bed.position.y = 0.62; g.add(bed);
  for (const s of [-1, 1]) { const side = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.35, 0.06), M(0x5a5a52)); side.position.set(0, 0.88, s * 0.82); g.add(side); }
  const tongue = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.1, 0.1), M(0x2a2a2a)); tongue.position.set(1.95, 0.55, 0); g.add(tongue);
  const wheels = []; for (const s of [-1, 1]) { const w = new THREE.Mesh(new THREE.CylinderGeometry(0.33, 0.33, 0.22, 10).rotateX(Math.PI / 2), M(0x141414)); w.position.set(0, 0.33, s * 0.95); g.add(w); wheels.push(w); }
  // the M60 on its tripod, belt hanging
  const gun = new THREE.Group(); const body = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.12, 0.1), M(0x1a1a1a)); body.position.y = 1.5; gun.add(body);
  const brl = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.7, 6).rotateZ(Math.PI / 2), M(0x101010)); brl.position.set(0.85, 1.52, 0); gun.add(brl);
  for (const a of [0, 2.1, 4.2]) { const leg = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.85, 0.04), M(0x2a2a2a)); leg.position.set(Math.cos(a) * 0.25, 1.1, Math.sin(a) * 0.25); leg.rotation.set(Math.sin(a) * 0.35, 0, -Math.cos(a) * 0.35); gun.add(leg); }
  const belt = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.3, 0.05), M(0xb08a30)); belt.position.set(0.1, 1.32, 0.07); gun.add(belt); g.add(gun);
  g.userData.wheels = wheels; g.traverse(o => o.frustumCulled = false); g.name = 'mg-trailer'; return g;
}

// ---------------------------------------------------------------------------------------------------------------------------
// Klaus Veen's club — interior pocket (40 x 30 m). Non-hostile while the music plays (window.__CLUB), no guns (INT noGuns).
function buildClubInterior({ INT, DAY, MS, player, T, talkers }) {
  if (!INT) return null;
  const crowd = [], lasers = [], fogs = [], wash = []; let audio = null, an = null, buf = null, beat = 0, t = 0, floorM = null, floorCols = [];
  const def = INT.add({ doorType: 'club', id: 'klaus', name: "KLAUS VEEN'S", sub: 'ENTER — THE CLUB (NO GUNS)', noGuns: true, size: [40, 30], door: { x: CLUB_DOOR.x, y: CLUB_DOOR.y }, out: { x: CLUB_DOOR.x + 2.2, y: CLUB_DOOR.y, yaw: 0 },
    build(K, d) {
      const blk = K.mat(0x121216), wall = K.mat({ map: T.steel, tint: 0x24202c }), wood = K.mat({ map: T.board, tint: 0x3a2a22 }), steel = K.mat({ map: T.steel, tint: 0x6a6e72 });
      K.floor(0, 0, 40, 30, 0, blk, 3); K.ceil(0, 0, 40, 30, 9, K.mat(0x08080a), 4);
      K.wall(0, 0, 40, 0, 9, wall); K.wall(0, 30, 40, 30, 9, wall); K.wall(0, 0, 0, 30, 9, wall); K.wall(40, 0, 40, 30, 9, wall);
      // LED dance floor (instanced tiles, colours on the beat)
      const N = 14 * 10, im = new THREE.InstancedMesh(new THREE.PlaneGeometry(1.15, 1.15).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xffffff }), N), m4 = new THREE.Matrix4();
      let k = 0; for (let i = 0; i < 14; i++) for (let j = 0; j < 10; j++) { m4.makeTranslation(...K.P(10 + i * 1.2, 9 + j * 1.2, 0.02).toArray()); im.setMatrixAt(k, m4); im.setColorAt(k, new THREE.Color(0x200830)); k++; }
      im.frustumCulled = false; d.g.add(im); floorM = im;
      // stage + DJ booth at the far (east) end, KV wall behind
      K.box(35, 15, 0, 10, 22, 1.1, wood, { c: 'solid', top: true }); K.stairs(27.6, 15, 0, 3, 3, 0.8, 0.37, wood);
      K.box(34, 15, 1.1, 1.6, 5, 0.8, K.mat(0x1a1a1e), { c: 'solid', top: true }); K.box(34, 13.6, 1.9, 0.6, 0.6, 0.06, steel); K.box(34, 16.4, 1.9, 0.6, 0.6, 0.06, steel); K.box(34, 15, 1.9, 0.5, 1.0, 0.08, K.mat(0x2a2a34));
      for (const v of [5, 25]) { K.box(37, v, 1.1, 2, 2.4, 3.6, K.mat(0x0c0c0c), { c: 'solid' }); K.box(37, v, 4.7, 1.8, 2.2, 1.8, K.mat(0x0c0c0c), { c: 'solid' }); }
      const kv = signTex(512, 256, '#000', [{ t: 'KV', size: 220, color: '#ffffff', glow: '#b040ff', blur: 40 }], { grime: 0 }); K.plane(39.85, 15, 5.4, 10, 5, new THREE.MeshBasicMaterial({ map: kv }), -Math.PI / 2);
      // bar along the north wall + coat check
      K.box(16, 27.5, 0, 16, 1.2, 1.1, wood, { c: 'solid', top: true }); K.box(16, 29.6, 0, 16, 0.5, 2.6, K.mat(0x2a2a30), { c: 'solid' });
      const bar = signTex(512, 128, null, [{ t: 'BAR', size: 90, color: '#ffd0a0', glow: '#ff6020' }], { grime: 0 }); K.plane(16, 29.3, 3.6, 4, 1, new THREE.MeshBasicMaterial({ map: bar, transparent: true, alphaTest: 0.05 }), Math.PI);
      // lasers: thin additive beams from the booth, sweeping
      for (let i = 0; i < 8; i++) { const b = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.03, 34).translate(0, 0, -17), new THREE.MeshBasicMaterial({ color: i % 2 ? 0x30ff60 : 0xff3040, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false }));
        b.position.copy(K.P(36.5, 15, 7.6)); d.g.add(b); lasers.push(b); }
      // fog banks: additive soft sprites low over the floor
      const ft = ctex(64, 64, (g) => { const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, 'rgba(255,255,255,0.5)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, 64, 64); }, false);
      for (let i = 0; i < 16; i++) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: ft, color: 0x8060a0, transparent: true, opacity: 0.35, depthWrite: false, blending: THREE.AdditiveBlending })); s.scale.set(7, 3.2, 1); s.position.copy(K.P(8 + Math.random() * 26, 4 + Math.random() * 22, 0.9)); s.userData.ph = Math.random() * 6; d.g.add(s); fogs.push(s); }
      // strobes + colour wash (only lit while inside)
      const live = () => INT.inside === d;
      DAY?.addLight({ pos: K.P(20, 15, 8), col: new THREE.Color(3, 3, 3.2), r: 26, pri: 0.05, k: () => live() ? (beat > 0.55 && Math.sin(t * 60) > 0 ? 1 : 0) : 0 });
      for (const [u, v, c] of [[12, 6, [2.4, 0.3, 2.6]], [12, 24, [0.3, 1.6, 2.8]], [28, 15, [2.8, 0.6, 0.4]], [22, 15, [0.6, 0.4, 2.8]]]) { const L = { u, v, c: new THREE.Color(...c) }; wash.push(L); DAY?.addLight({ pos: K.P(u, v, 6), col: L.c, r: 16, pri: 0.08, k: () => live() ? 0.6 + beat * 0.8 : 0 }); }
      DAY?.addLight({ pos: K.P(16, 27, 3.5), col: new THREE.Color(2, 1.2, 0.6), r: 9, pri: 0.1, k: () => live() ? 0.7 : 0 });
      // key light on the booth so Klaus reads from the floor (lower booth, warm-white spot from above the crowd)
      DAY?.addLight({ pos: K.P(32.6, 15, 4.6), col: new THREE.Color(2.6, 2.3, 2.6), r: 7.5, pri: 0.03, k: () => live() ? 0.85 + beat * 0.3 : 0 });
      // the DJ: Klaus Veen (flattering, cool; no invented likeness — a silhouette in black with cans and shades)
      const kl = makeRigged('civ', { coat: 0x141418, pants: 0x18181c, hat: false, backpack: false, plain: true }); const M = (c) => new THREE.MeshLambertMaterial({ color: c });
      boneProp(kl, 'Head', new THREE.TorusGeometry(0.13, 0.018, 4, 12, Math.PI), M(0x101010), [0, 1.72, 0], [0, Math.PI / 2, 0]);
      for (const s of [-1, 1]) boneProp(kl, 'Head', new THREE.CylinderGeometry(0.05, 0.05, 0.04, 8), M(0x1a1a1a), [s * 0.12, 1.66, 0], [0, 0, Math.PI / 2]);
      boneProp(kl, 'Head', new THREE.BoxGeometry(0.13, 0.03, 0.01), M(0x050505), [0, 1.678, 0.118]);
      K.add(kl, 35.4, 15, 1.1, Math.PI); kl.userData.pocket = d.g; kl.userData.dance = true; kl.userData.dstyle = 1; kl.userData.ph = 0; kl.userData.alwaysAnim = true; kl.userData.x = d.O.x + 35.4; kl.userData.y = d.O.y + 15;
      talkers.push({ g: kl, name: 'Klaus Veen', inClub: true, wx: d.O.x + 33, wy: d.O.y + 15, lines: [
        ['klaus', "Hey — you made it. Welcome in. Guns stay holstered, shoes stay on, and the floor belongs to everybody."],
        ['klaus', "Out there it's the end of the world. In here it's Saturday night. Every night. I keep it that way."],
        ['klaus', "Funny thing about the dead: when the bass drops, they stop. They just... sway. Same with the clowns. Same with everybody."],
        ['player', "So you're DJing the apocalypse."],
        ['klaus', "Somebody has to. Go dance. And if Peter Frost sends you after that clown with the big gun — stay out of my parking lot."]] });
      // the crowd: clowns, furries and purple-eyed dead, all dancing, nobody fighting
      for (let i = 0; i < 27; i++) { const kind = i % 3, g = kind === 0 ? makeClown(i) : kind === 1 ? makeFurry(i) : purpleZombie(); const u = 10.5 + (i % 9) * 1.9 + Math.random() * 0.6, v = 9.5 + Math.floor(i / 9) * 3.6 + Math.random() * 1.2;
        K.add(g, u, v, 0, Math.random() * 6.28); Object.assign(g.userData, { dance: true, dstyle: i % 3, ph: Math.random() * 6, alwaysAnim: true, pocket: d.g }); g.userData.baseY = g.position.y; crowd.push(g); }
      return { spawn: [2.5, 15, 0], exits: [{ u: 1.2, v: 15, label: 'EXIT', sub: 'TO THE EXHIBITION' }], ceilZ: d.O.h + 9 };
    },
    onEnter() { window.__CLUB = true; try { if (!audio) { audio = new Audio('audio/klaus_audavillage.ogg'); audio.loop = true; audio.volume = 0.8; const ac = new (window.AudioContext || window.webkitAudioContext)(); const src = ac.createMediaElementSource(audio); an = ac.createAnalyser(); an.fftSize = 256; buf = new Uint8Array(an.frequencyBinCount); src.connect(an); an.connect(bus(ac, 'music')); audio._ac = ac; }
      audio._ac?.resume?.(); audio.currentTime = audio.currentTime || Math.random() * 60; audio.play().catch(() => {}); } catch (e) { console.warn('club audio', e); }
      MS?.pop?.("KLAUS VEEN'S — everyone's friendly while the music plays", '#d0a0ff'); },
    onExit() { window.__CLUB = false; try { audio?.pause(); } catch {} },
  });
  return {
    def, crowd,
    update(dt) { t += dt; if (INT.inside !== def) return;
      // beat: low-band energy from the analyser, else a steady 124 bpm
      let lvl = 0; if (an && audio && !audio.paused) { an.getByteFrequencyData(buf); lvl = (buf[1] + buf[2] + buf[3] + buf[4]) / 1020; beat = Math.max(beat * 0.86, Math.max(0, lvl - 0.45) * 2.2); } else { const ph = (t * 124 / 60) % 1; beat = ph < 0.15 ? 1 : beat * 0.85; }
      for (let i = 0; i < lasers.length; i++) { const b = lasers[i]; b.rotation.y = Math.PI / 2 + Math.sin(t * (0.6 + i * 0.13) + i) * 0.7; b.rotation.x = -0.12 - Math.abs(Math.sin(t * 0.9 + i * 1.7)) * 0.25; b.material.opacity = 0.35 + beat * 0.6; }
      for (const s of fogs) { s.userData.ph += dt * 0.2; s.position.x += Math.sin(s.userData.ph) * dt * 0.4; s.material.opacity = 0.25 + 0.15 * Math.sin(s.userData.ph * 2); }
      if (floorM) { const c = new THREE.Color(); for (let k = 0; k < 140; k++) { const i = Math.floor(k / 10), j = k % 10, w = Math.sin(i * 0.7 + t * 3) + Math.cos(j * 0.9 - t * 2.3); c.setHSL(((w * 0.15 + t * 0.05) % 1 + 1) % 1, 0.9, 0.12 + beat * 0.35 * (w > 0 ? 1 : 0.3)); floorM.setColorAt(k, c); } floorM.instanceColor.needsUpdate = true; }
      for (const g of crowd) { const u = g.userData; g.position.y = u.baseY + Math.abs(Math.sin(t * 6.5 + u.ph)) * 0.07 * (0.6 + beat); g.rotation.y += Math.sin(t * 0.7 + u.ph) * dt * 0.4; }
    },
  };
}
