// M9e: expansive, lootable interiors built from real listing data (no Street View). Each cell is multi-room and explorable, entered
// through a Fallout-style door (doortrans.js). Sources (logged in r4notes/m9e/SOURCES.md):
//  • 1202 Victoria Ave (Buena Vista) — 2.5-storey character home across from Buena Vista Park; MLS listing text (resaskatoon.ca):
//    open formal dining + living (maple hardwood), 2-pc bath, oak kitchen with eating bar, dining with garden doors to the deck;
//    2nd level 3 bedrooms + laundry + 4-pc bath; basement family/rumpus room, utility room, storage room. Footprint 12.3 × 8 m (OSM).
//  • The Clothes Cafe, 644 Broadway Ave — closed after ~35 years; ICR Commercial lease listing (Spacelist): ±2,325 sf open retail,
//    washroom, office, basement storage. Footprint 33 × 7.7 m (OSM way 552425972), storefront on Broadway (east end).
//  • The Penthouse, 212 10th St E (Boardwalk) — listing amenities: elevator, social room, fitness room, shared card-operated laundry,
//    kids club, 1-bed 668 sf and 2-bed 850 sf suites with balconies. Lobby/commons + 5th-floor corridor + open 2-bed unit 503;
//    unit 504 (the player's) stays the existing penthouse.js unit and is reached from the corridor.
import * as THREE from 'three';
import { canvasTex, noise, label } from './interiors.js';

const LOOT = (K, kind, u, v, z, name, fac) => { const [x, y] = K.world(u, v); (window.__LOOTQ ||= []).push({ kind, x, y, z: K.z(z), name, fac }); };
function texes(K) {
  const planks = (base, dark) => canvasTex(128, 128, (g, w, h) => { g.fillStyle = base; g.fillRect(0, 0, w, h); for (let j = 0; j < 8; j++) { g.fillStyle = dark; g.fillRect(0, j * 16, w, 1); const o = (j * 37) % 128; g.fillRect(o, j * 16, 1, 16); g.fillRect((o + 64) % 128, j * 16, 1, 16); } noise(g, w, h, 600, 0.07); });
  const paper = (base, stripe) => canvasTex(128, 128, (g, w, h) => { g.fillStyle = base; g.fillRect(0, 0, w, h); if (stripe) { g.fillStyle = stripe; for (let i = 0; i < 8; i++) g.fillRect(i * 16, 0, 5, 96); } g.fillStyle = '#e8e0cc'; g.fillRect(0, 96, w, 4); g.fillStyle = '#d8ccb0'; g.fillRect(0, 100, w, 28); noise(g, w, h, 400, 0.06); });
  const carpet = (c) => canvasTex(64, 64, (g, w, h) => { g.fillStyle = c; g.fillRect(0, 0, w, h); noise(g, w, h, 900, 0.12); });
  const tile = (a, b, n = 4) => canvasTex(64, 64, (g, w, h) => { for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { g.fillStyle = (i + j) % 2 ? a : b; g.fillRect(i * w / n, j * h / n, w / n, h / n); } noise(g, w, h, 300, 0.1); });
  const M = {
    maple: K.mat({ map: planks('#c89a5c', '#8a6236') }), oak: K.mat({ map: planks('#a8743c', '#6a4422') }), pine: K.mat({ map: planks('#b88a50', '#7a5a30') }),
    paperG: K.mat({ map: paper('#a8b49a', '#9aa68c') }), paperR: K.mat({ map: paper('#c8a898', null) }), paperB: K.mat({ map: paper('#9aaabc', '#8e9eb0') }), cream: K.mat({ map: paper('#e6dcc4', null) }),
    carpetB: K.mat({ map: carpet('#6a5a4a') }), carpetR: K.mat({ map: carpet('#7a3a34') }), carpetG: K.mat({ map: carpet('#4a5a4c') }), carpetC: K.mat({ map: carpet('#8a7a62') }),
    lino: K.mat({ map: tile('#d8d0bc', '#b8ae98') }), bathT: K.mat({ map: tile('#e8eef0', '#b8c8d0', 8) }), conc: K.mat({ map: carpet('#8a8680') }), panel: K.mat({ map: planks('#6a4a2a', '#3a2412') }),
    ceil: K.mat(0xe8e4d8), white: K.mat(0xf0eee6), oakC: K.mat(0x9a6a36), counter: K.mat(0xd8ccb0), steel: K.mat(0xb8bcc0), dark: K.mat(0x22201e), almond: K.mat(0xe0d4b4), fabric: K.mat(0x6a6a7a), fabricR: K.mat(0x8a3a2a),
    blanket: K.mat(0x3a5a8a), blanket2: K.mat(0x8a6a9a), pillow: K.mat(0xf4f0e6), crt: K.mat(0x2a2a2c), screen: new THREE.MeshBasicMaterial({ color: 0x5a7a8a }), lamp: new THREE.MeshBasicMaterial({ color: 0xfff2d8 }),
    win: new THREE.MeshBasicMaterial({ color: 0xb8c8d4 }), winN: new THREE.MeshBasicMaterial({ color: 0x1a2230 }), glass: new THREE.MeshBasicMaterial({ color: 0xa8c4d0, transparent: true, opacity: 0.35, depthWrite: false }),
    rail: K.mat(0x3a3a3a), box: K.mat(0xb08a58), red: K.mat(0xa82a22), green: K.mat(0x3a6a3a), blue: K.mat(0x2a4a8a), yellow: K.mat(0xd8b830), mirror: new THREE.MeshBasicMaterial({ color: 0xc8d4dc }),
  };
  return M;
}
// axis-aligned wall with door gaps: gaps [[centre (along the wall), width, height?]]
function wallG(K, u0, v0, u1, v1, H, m, gaps = [], z0 = 0) {
  const hor = Math.abs(v1 - v0) < 1e-3, a0 = hor ? Math.min(u0, u1) : Math.min(v0, v1), a1 = hor ? Math.max(u0, u1) : Math.max(v0, v1);
  let a = a0; const seg = (s, e) => { if (e - s < 0.02) return; if (hor) K.wall(s, v0, e, v0, H, m, { z0 }); else K.wall(u0, s, u0, e, H, m, { z0 }); };
  for (const [c, w, gh = 2.1] of [...gaps].sort((p, q) => p[0] - q[0])) { seg(a, c - w / 2); if (H > gh) { if (hor) K.box(c, v0, z0 + gh, w, 0.2, H - gh, m, { c: 'wall' }); else K.box(u0, c, z0 + gh, 0.2, w, H - gh, m, { c: 'wall' }); } a = c + w / 2; }
  seg(a, a1);
}
// floor slab with an optional rectangular hole (stairwell)
function floorH(K, u0, v0, u1, v1, z, m, hole, rep = 2, ceilM = null, ceilZ = null) {
  const R = hole ? [[u0, v0, hole[0], v1], [hole[2], v0, u1, v1], [hole[0], v0, hole[2], hole[1]], [hole[0], hole[3], hole[2], v1]] : [[u0, v0, u1, v1]];
  for (const [a, b, c, d] of R) if (c - a > 0.02 && d - b > 0.02) { if (m) K.floor(a, b, c, d, z, m, rep); if (ceilM) K.ceil(a, b, c, d, ceilZ ?? z - 0.02, ceilM, 2); }
}
// furniture
function F(K, M) {
  return {
    bed(u, v, alongU, m = M.blanket, dbl = true) { const L = 2.0, W = dbl ? 1.45 : 1.0, su = alongU ? L : W, sv = alongU ? W : L; K.box(u, v, 0, su, sv, 0.3, M.oakC, { c: 'solid', top: true }); K.box(u, v, 0.3, su - 0.04, sv - 0.04, 0.22, M.white, { top: true }); K.box(u, v, 0.52, su - 0.02, sv - 0.02, 0.05, m);
      const hu = alongU ? u - L / 2 + 0.25 : u, hv = alongU ? v : v + L / 2 - 0.25; K.box(hu, hv, 0.52, alongU ? 0.35 : W * 0.8, alongU ? W * 0.8 : 0.35, 0.12, M.pillow); K.box(alongU ? u - L / 2 - 0.04 : u, alongU ? v : v + L / 2 + 0.04, 0, alongU ? 0.08 : W, alongU ? W : 0.08, 1.0, M.oakC, { c: 'solid' }); },
    couch(u, v, alongU, m = M.fabric, n = 3) { const L = 0.75 * n + 0.3, su = alongU ? L : 0.9, sv = alongU ? 0.9 : L; K.box(u, v, 0, su, sv, 0.42, m, { c: 'seat', top: true }); K.box(alongU ? u : u - 0.32 * Math.sign(1), alongU ? v + 0.32 : v, 0.42, alongU ? L : 0.26, alongU ? 0.26 : L, 0.45, m, { c: 'solid' }); },
    table(u, v, su, sv, h = 0.74, m = M.oakC) { K.box(u, v, h - 0.04, su, sv, 0.04, m, { top: true }); for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) K.box(u + a * (su / 2 - 0.06), v + b * (sv / 2 - 0.06), 0, 0.06, 0.06, h - 0.04, m); K.box(u, v, 0, su * 0.6, sv * 0.6, 0.1, m, { c: 'solid' }); },
    chair(u, v, m = M.oakC) { K.box(u, v, 0, 0.42, 0.42, 0.45, m, { c: 'prop', top: true }); K.box(u, v + 0.19, 0.45, 0.42, 0.04, 0.45, m); },
    crt(u, v, ry = 0, z = 0) { K.box(u, v, z, 0.7, 0.5, 0.55, M.crt, { c: 'solid', ry }); K.plane(u - Math.sin(ry) * 0.26, v - Math.cos(ry) * 0.26, z + 0.3, 0.5, 0.38, M.screen, ry + Math.PI); },
    counter(u, v, su, sv, m = M.oakC) { K.box(u, v, 0, su, sv, 0.88, m, { c: 'solid' }); K.box(u, v, 0.88, su + 0.04, sv + 0.04, 0.04, M.counter, { top: true }); },
    fridge(u, v, m = M.almond) { K.box(u, v, 0, 0.75, 0.72, 1.75, m, { c: 'solid' }); K.box(u, v, 1.2, 0.77, 0.74, 0.02, M.dark); },
    stove(u, v) { K.box(u, v, 0, 0.76, 0.66, 0.9, M.almond, { c: 'solid' }); for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) K.cyl(u + a * 0.17, v + b * 0.15, 0.9, 0.09, 0.02, M.dark); },
    dresser(u, v, su, sv, m = M.oakC) { K.box(u, v, 0, su, sv, 0.95, m, { c: 'solid' }); for (let k = 0; k < 3; k++) K.box(u, v, 0.15 + k * 0.28, su * 1.01, sv * 1.01, 0.02, M.dark); },
    toilet(u, v) { K.box(u, v, 0, 0.4, 0.55, 0.4, M.white, { c: 'prop' }); K.box(u, v + 0.25, 0.4, 0.45, 0.2, 0.4, M.white); },
    tub(u, v, su, sv) { K.box(u, v, 0, su, sv, 0.55, M.white, { c: 'solid' }); K.box(u, v, 0.5, su - 0.15, sv - 0.15, 0.06, M.win); },
    sink(u, v, su = 0.6, sv = 0.5) { K.box(u, v, 0, su, sv, 0.82, M.white, { c: 'solid' }); },
    rug(u, v, su, sv, m = M.carpetR) { K.box(u, v, 0.005, su, sv, 0.012, m); },
    shelf(u, v, su, sv, h = 1.9, m = M.pine, items = true) { K.box(u, v, 0, su, sv, h, m, { c: 'solid' }); if (items) for (let k = 0; k < 4; k++) for (let i = 0; i < 5; i++) if ((k * 5 + i) % 3) K.box(u + (su > sv ? (i - 2) * su / 5.5 : 0), v + (su > sv ? 0 : (i - 2) * sv / 5.5), 0.3 + k * 0.42, su > sv ? su / 7 : sv * 0.9 > 0.4 ? 0.3 : sv * 0.9, su > sv ? sv * 0.9 : sv / 7, 0.25, [M.red, M.blue, M.box, M.green, M.yellow][(k + i) % 5]); },
    lamp(u, v, z, s = 0.5) { K.box(u, v, z - 0.03, s, s, 0.03, M.lamp); },
  };
}

export function buildListings({ INT, PH, player }) {
  if (!INT) return null; const out = {};
  // ===================== 1202 VICTORIA AVE =====================
  try {
    const H = 2.7, UZ = 2.7, BZ = -2.6, W = 12.3, D = 8.0;
    out.victoria = INT.add({ doorType: 'wood', id: 'victoria1202', name: '1202 VICTORIA AVE', sub: 'CHARACTER HOME', size: [14, 9], door: { x: -135.15, y: -164.7 }, out: { x: -136.4, y: -164.7, yaw: Math.PI },
      ceilZ: (z) => z > UZ - 0.3 ? UZ + H : z < -0.3 ? BZ + 2.4 : H,
      build(K) {
        const M = texes(K), f = F(K, M);
        // --- main floor: living (SW), formal dining (NW, open), 2-pc bath + hall/stairs (S middle), oak kitchen w/ eating bar (N middle), garden-door dining (E)
        floorH(K, 0, 0, W, D, 0, M.maple, [8.6, 1.5, 12.1, 2.6], 2.5);
        floorH(K, 0, 0, W, D, UZ, M.carpetB, [6.5, 0.3, 9.95, 1.45], 2, M.ceil, UZ - 0.02);
        floorH(K, 0, 0, W, D, BZ, M.conc, null, 3, M.ceil, -0.04);
        K.ceil(0, 0, W, D, UZ + H, M.ceil, 2);
        // shell (all three levels)
        for (const [z, h, m] of [[0, H, M.paperG], [UZ, H, M.paperB], [BZ, 2.6, M.panel]]) {
          wallG(K, 0, 0, W, 0, h, m, [], z); wallG(K, 0, D, W, D, h, m, [], z);
          wallG(K, 0, 0, 0, D, h, m, z === 0 ? [[2.0, 1.0]] : [], z); wallG(K, W, 0, W, D, h, m, z === 0 ? [[5.5, 1.6]] : [], z);
        }
        // windows (daylight): living + dining west/south, kitchen north, bedrooms
        for (const [u, v, z, ry] of [[0.12, 5.6, 1.5, -Math.PI / 2], [2.6, 0.12, 1.5, 0], [0.12, 5.6, UZ + 1.5, -Math.PI / 2], [2.0, 7.88, UZ + 1.5, Math.PI], [6.0, 7.88, UZ + 1.5, Math.PI], [10.2, 7.88, UZ + 1.5, Math.PI], [6.8, 7.88, 1.6, Math.PI], [2.0, 0.12, UZ + 1.6, 0]])
          K.plane(u, v, z, 1.1, 1.2, M.win, ry);
        K.plane(2.6, 0.13, 0.2, 1.1, 0.1, M.white, 0);
        // interior walls, main
        wallG(K, 4.5, 0, 4.5, 2.4, H, M.cream);                             // bath | living
        wallG(K, 4.5, 2.4, 6.5, 2.4, H, M.cream, [[5.5, 0.8]]); wallG(K, 6.5, 0, 6.5, 2.4, H, M.cream); // 2-pc bath box (door off the hall)
        wallG(K, 4.5, 3.6, 4.5, D, H, M.paperG, [[5.6, 1.6]]);              // living/dining | kitchen (wide opening)
        wallG(K, 9.2, 3.6, 9.2, D, H, M.paperG, [[5.8, 1.6]]);              // kitchen | garden-door dining
        // living room: couch, CRT on a stand, rug, floor lamp; open formal dining (table + 6 chairs, china cabinet)
        f.rug(2.2, 2.0, 2.6, 1.8); f.couch(2.2, 0.6, true, M.fabricR); f.crt(2.2, 3.4, Math.PI, 0.45); K.box(2.2, 3.4, 0, 1.0, 0.45, 0.45, M.oakC, { c: 'solid' }); f.table(3.9, 1.9, 0.5, 0.5, 0.5);
        f.table(2.2, 5.8, 1.8, 1.0); for (const [a, b] of [[1.6, 5.05], [2.8, 5.05], [1.6, 6.55], [2.8, 6.55]]) f.chair(a, b); K.box(0.4, 7.4, 0, 0.45, 1.2, 1.9, M.oakC, { c: 'solid' }); K.box(0.42, 7.4, 1.0, 0.4, 1.1, 0.8, M.glass);
        LOOT(K, 'cabinet', 0.6, 7.4, 0, 'China cabinet');
        f.lamp(2.2, 2.0, H); f.lamp(2.2, 5.8, H);
        // 2-pc bath
        f.toilet(5.0, 0.5); f.sink(6.0, 0.4, 0.5, 0.4); K.plane(6.0, 0.12, 1.4, 0.5, 0.6, M.mirror, 0); LOOT(K, 'cabinet', 6.0, 0.5, 0, 'Bathroom vanity');
        K.floor(4.6, 0.05, 6.45, 2.35, 0.01, M.bathT, 1);
        // oak kitchen + eating bar
        K.floor(4.6, 3.7, 9.1, 7.95, 0.01, M.lino, 1);
        f.counter(6.8, 7.6, 4.4, 0.62); f.counter(8.8, 6.0, 0.62, 2.6); f.fridge(5.0, 7.55); f.stove(7.4, 7.6); K.box(6.2, 7.6, 0.92, 0.6, 0.45, 0.12, M.steel);
        K.box(6.8, 7.82, 1.45, 4.4, 0.35, 0.7, M.oakC);   // upper cabinets
        f.counter(6.6, 4.6, 2.4, 0.6); for (let k = 0; k < 3; k++) { K.cyl(5.8 + k * 0.8, 4.05, 0, 0.18, 0.7, M.oakC, { c: true }); }   // eating bar + stools
        LOOT(K, 'fridge', 5.0, 7.55, 0, 'Fridge'); LOOT(K, 'cabinet', 7.0, 7.6, 0, 'Oak kitchen cabinets'); f.lamp(6.8, 5.8, H, 0.7);
        // garden-door dining (east), garden doors to the deck
        f.table(10.8, 5.6, 1.2, 1.2); for (const [a, b] of [[10.8, 4.8], [10.8, 6.4], [10.0, 5.6], [11.6, 5.6]]) f.chair(a, b); K.box(12.18, 5.5, 0, 0.06, 1.5, 2.1, M.glass); f.lamp(10.8, 5.6, H);
        // hall + stairs up (along +u at v 0.3..1.45) and down to the basement (along -u at v 1.5..2.6, starting at u 12.1)
        K.stairs(6.6, 0.85, 0, 1.1, 13, 0.25, UZ / 13, M.oak, 0);
        K.stairs(8.65, 2.05, 0, 1.05, 13, 0.27, 2.6 / 13, M.pine, BZ);
        K.box(9.85, 1.47, 0, 4.5, 0.06, 0.95, M.oakC, { c: 'wall' });   // banister between the flights (first steps open from the hall)
        K.box(10.05, 2.62, 0, 2.9, 0.06, 0.95, M.oakC, { c: 'wall' });  // basement-stair rail (entry at the east end)
        K.box(12.2, 2.05, -2.0, 0.2, 1.1, 2.0, M.panel, { c: 'wall' });
        // --- upper floor (UZ): hall v 2.0..3.2, bath + laundry (S), three bedrooms (N), stair landing (SE)
        wallG(K, 0, 3.2, W, 3.2, H, M.cream, [[2.0, 0.85], [6.0, 0.85], [10.4, 0.85]], UZ);
        wallG(K, 0, 2.0, 6.5, 2.0, H, M.cream, [[1.6, 0.8], [5.0, 0.8]], UZ);
        wallG(K, 3.2, 0, 3.2, 2.0, H, M.cream, [], UZ); wallG(K, 6.5, 0, 6.5, 2.0, H, M.cream, [], UZ);
        wallG(K, 4.0, 3.2, 4.0, D, H, M.paperR, [], UZ); wallG(K, 8.4, 3.2, 8.4, D, H, M.paperR, [], UZ);
        K.box(8.2, 1.47, UZ, 3.6, 0.06, 0.95, M.oakC, { c: 'wall' });   // landing rail
        K.floor(0.05, 0.05, 3.15, 1.95, UZ + 0.01, M.bathT, 1); K.floor(3.25, 0.05, 6.45, 1.95, UZ + 0.01, M.lino, 1);
        // 4-pc bath (clawfoot-style tub, toilet, vanity)
        K.box(1.0, 0.4, UZ, 1.6, 0.72, 0.55, M.white, { c: 'solid' });
        K.box(2.6, 0.35, UZ, 0.4, 0.55, 0.4, M.white, { c: 'prop' }); K.box(2.6, 1.6, UZ, 0.6, 0.5, 0.82, M.white, { c: 'solid' }); LOOT(K, 'cabinet', 2.6, 1.6, UZ, 'Medicine cabinet');
        // laundry (washer/dryer + shelf)
        K.box(4.0, 0.4, UZ, 0.68, 0.68, 0.9, M.white, { c: 'solid' }); K.box(4.8, 0.4, UZ, 0.68, 0.68, 0.9, M.white, { c: 'solid' }); K.cyl(4.0, 0.06, UZ + 0.5, 0.18, 0.02, M.dark); LOOT(K, 'washer', 4.0, 0.4, UZ, 'Washer');
        // bedrooms
        const bedroom = (u0, u1, m, kidsRoom) => { const cu = (u0 + u1) / 2; K.box(cu, 7.0, UZ, 1.45, 2.0, 0.5, M.white, { c: 'solid', top: true }); K.box(cu, 7.0, UZ + 0.5, 1.45, 2.0, 0.06, m); K.box(cu, 7.9, UZ, 1.45, 0.08, 1.0, M.oakC, { c: 'solid' }); K.box(cu, 7.6, UZ + 0.55, 1.1, 0.35, 0.12, M.pillow);
          K.box(u0 + 0.35, 4.3, UZ, 0.5, 1.0, 0.95, M.oakC, { c: 'solid' }); LOOT(K, 'dresser', u0 + 0.35, 4.3, UZ, 'Dresser'); f.lamp(cu, 5.6, UZ + H);
          if (kidsRoom) { K.box(u1 - 0.5, 4.0, UZ, 0.8, 0.5, 0.75, M.white, { c: 'solid' }); K.box(u1 - 0.5, 4.0, UZ + 0.75, 0.4, 0.35, 0.35, M.crt); } };
        bedroom(0, 4.0, M.blanket, false); bedroom(4.0, 8.4, M.blanket2, true); bedroom(8.4, W, M.green, false);
        LOOT(K, 'desk', 7.9, 4.0, UZ, 'Computer desk');
        f.lamp(5.0, 2.6, UZ + H, 0.35); f.lamp(10.0, 1.0, UZ + H, 0.35);
        // --- basement (BZ): rumpus room (W), utility (furnace + water heater), storage
        wallG(K, 0, 4.5, 8.4, 4.5, 2.6, M.panel, [[6.4, 0.9]], BZ); wallG(K, 8.4, 3.0, 8.4, D, 2.6, M.panel, [[5.5, 0.9]], BZ); wallG(K, 8.4, 3.0, W, 3.0, 2.6, M.panel, [], BZ);
        const B = (u, v, su, sv, h, m, o) => K.box(u, v, BZ, su, sv, h, m, o);
        B(2.0, 0.55, 2.4, 0.9, 0.42, M.fabric, { c: 'seat', top: true }); B(2.0, 0.22, 2.4, 0.26, 0.85, M.fabric, { c: 'solid' }); K.box(2.0, 3.6, BZ, 1.0, 0.45, 0.5, M.oakC, { c: 'solid' }); f.crt(2.0, 3.6, Math.PI, BZ + 0.5);
        B(5.6, 2.0, 2.2, 1.2, 0.8, M.green, { c: 'solid', top: true }); B(5.6, 2.0, 2.0, 1.0, 0.82, K.mat(0x2a6a3a));   // pool-table-ish rec table
        LOOT(K, 'desk', 7.6, 0.5, BZ, 'Workbench'); B(7.6, 0.4, 1.4, 0.6, 0.9, M.panel, { c: 'solid' });
        B(1.0, 6.5, 0.9, 0.9, 1.8, M.steel, { c: 'solid' }); K.cyl(3.0, 6.8, BZ, 0.3, 1.5, M.white, { c: true });   // furnace + water heater (utility)
        for (let k = 0; k < 3; k++) f.shelf(9.0 + k * 1.1, 7.6, 0.9, 0.4, 1.8);
        B(11.4, 4.0, 0.9, 0.9, 0.8, M.box, { c: 'solid', top: true }); B(10.2, 4.0, 0.7, 0.7, 0.6, M.box, { c: 'solid', top: true });
        LOOT(K, 'cabinet', 9.6, 7.5, BZ, 'Storage shelves'); LOOT(K, 'locker', 11.4, 4.0, BZ, 'Old trunk', 'lanewatch');
        for (const [u, v] of [[2, 2], [6, 2], [10, 5.5], [2, 6.2]]) f.lamp(u, v, BZ + 2.6, 0.35);
        return { spawn: [0.9, 2.0, 0], exits: [{ u: 0.5, v: 2.0, label: 'FRONT DOOR', sub: 'TO VICTORIA AVE' }, { u: 11.7, v: 5.5, label: 'GARDEN DOORS', sub: 'TO THE DECK', doorType: 'french', to: { x: -120.9, y: -165.2, yaw: 0 } }] };
      } });
  } catch (e) { console.warn('victoria1202', e); }

  // ===================== THE CLOTHES CAFE · 644 BROADWAY =====================
  try {
    const H = 3.6, L = 30, D = 7.6, BZ = -2.7;
    out.clothes = INT.add({ doorType: 'glass', id: 'clothescafe', name: 'THE CLOTHES CAFE', sub: '644 BROADWAY', size: [31, 8], door: { x: 216.75, y: 449.0 }, out: { x: 218.0, y: 449.0, yaw: 0 },
      ceilZ: (z) => z < -0.3 ? BZ + 2.4 : H,
      build(K) {
        const M = texes(K), f = F(K, M);
        floorH(K, 0, 0, L, D, 0, M.oak, [0.3, 4.3, 1.5, 7.4], 2.5); K.ceil(0, 0, L, D, H, K.mat({ map: canvasTex(64, 64, (g, w, h) => { g.fillStyle = '#c8c0b0'; g.fillRect(0, 0, w, h); g.fillStyle = '#5a564e'; g.fillRect(0, 0, w, 2); g.fillRect(0, 0, 2, h); }) }), 1.2);   // pressed-tin
        floorH(K, 0, 0, 14, D, BZ, M.conc, null, 3, M.ceil, -0.04);
        const brick = K.mat({ map: canvasTex(128, 64, (g, w, h) => { g.fillStyle = '#8a4a34'; g.fillRect(0, 0, w, h); g.fillStyle = '#b8a890'; for (let j = 0; j < 8; j++) { g.fillRect(0, j * 8, w, 1); for (let i = 0; i < 8; i++) g.fillRect(i * 16 + (j % 2) * 8, j * 8, 1, 8); } noise(g, w, h, 500, 0.1); }) });
        wallG(K, 0, 0, L, 0, H, brick); wallG(K, 0, D, L, D, H, M.cream); wallG(K, 0, 0, 0, D, H, M.cream);
        wallG(K, L, 0, L, D, H, M.cream, [[3.8, 1.8, 2.5]]); K.box(L - 0.05, 3.8, 0, 0.06, 1.7, 2.4, M.glass);
        for (const v of [1.2, 6.4]) { K.plane(L - 0.12, v, 1.6, 2.0, 2.6, M.win, -Math.PI / 2); }   // storefront glass
        // window displays: platforms + mannequins
        for (const v of [1.2, 6.4]) { K.box(L - 0.9, v, 0, 1.4, 2.0, 0.35, M.white, { c: 'solid', top: true }); K.cyl(L - 0.9, v, 0.35, 0.18, 1.5, M.almond, { r2: 0.13 }); K.box(L - 0.9, v, 1.2, 0.5, 0.3, 0.55, [M.red, M.blue][v > 3 ? 1 : 0]); }
        // racks (lootable), tables of folded tees, change rooms, checkout + till
        const rack = (u, v) => { K.box(u, v, 0, 1.6, 0.06, 1.5, M.steel, { c: 'solid' }); for (let k = 0; k < 9; k++) K.box(u - 0.72 + k * 0.18, v, 0.6, 0.06, 0.48, 0.8, [M.red, M.blue, M.dark, M.green, M.fabric, M.yellow][k % 6]); };
        let ri = 0; for (const u of [10.5, 14.5, 18.5, 22.5]) for (const v of [2.0, 5.6]) { rack(u, v); if (ri++ % 2 === 0) LOOT(K, 'rack', u, v, 0, ['Clothing rack — denim', 'Clothing rack — hoodies', 'Clothing rack — outerwear', 'Clothing rack — sale'][(ri / 2) | 0]); }
        for (const u of [12.5, 20.5]) { f.table(u, 3.8, 1.4, 0.9, 0.8, M.white); for (let k = 0; k < 6; k++) K.box(u - 0.5 + (k % 3) * 0.5, 3.6 + ((k / 3) | 0) * 0.4, 0.8, 0.4, 0.3, 0.08 + (k % 2) * 0.04, [M.blue, M.red, M.green][k % 3]); }
        for (let k = 0; k < 6; k++) f.shelf(9.0 + k * 3.2, D - 0.25, 2.4, 0.4, 2.2, M.white);
        // change rooms (curtained) near the back
        for (const v of [0.9, 2.6]) { wallG(K, 6.0, v + 0.8, 8.0, v + 0.8, 2.3, M.cream); K.box(8.0, v, 0, 0.04, 1.5, 2.0, M.fabricR); K.plane(6.06, v, 1.3, 1.0, 1.6, M.mirror, Math.PI / 2); }
        wallG(K, 6.0, 0, 6.0, 4.2, 2.3, M.cream);
        f.counter(25.0, 6.4, 3.0, 0.7, M.white); K.box(24.4, 6.4, 0.92, 0.4, 0.35, 0.2, M.dark); K.box(24.4, 6.35, 1.12, 0.3, 0.05, 0.1, K.mat(0x3a8a4a)); LOOT(K, 'till', 24.4, 6.4, 0, 'Till');
        { const sign = canvasTex(512, 96, (g, w, h) => { g.fillStyle = '#1a1a1a'; g.fillRect(0, 0, w, h); g.fillStyle = '#f0e6cc'; g.font = 'bold 44px Questrial'; g.textAlign = 'center'; g.fillText('THE CLOTHES CAFE', w / 2, 52); g.font = '20px Questrial'; g.fillStyle = '#d8b860'; g.fillText('BROADWAY · SINCE THE 80s', w / 2, 82); }, false); K.plane(25.0, D - 0.12, 2.6, 3.0, 0.56, K.mat({ map: sign }), Math.PI); }
        for (const u of [4, 9, 14, 19, 24, 28]) for (const v of [2.0, 5.6]) f.lamp(u, v, H, 0.4);
        // back: office (u 0..6, v 4.2..7.6 is stair + stock), washroom, office
        wallG(K, 2.0, 0, 2.0, 4.2, H, M.cream, [[2.6, 0.85], [1.0, 0.8]]); wallG(K, 0, 4.2, 6.0, 4.2, H, M.cream, [[4.0, 1.0]]); wallG(K, 2.0, 2.0, 0, 2.0, H, M.cream, []);   // office/back-room wall; the stair runs north of it. m20 lint: the washroom's north wall had been swallowed by this comment
        f.toilet(0.6, 0.5); f.sink(1.5, 0.4, 0.5, 0.4); K.floor(0.05, 0.05, 1.95, 1.95, 0.01, M.bathT, 1); LOOT(K, 'cabinet', 1.5, 0.5, 0, 'Washroom cabinet');
        K.box(1.0, 3.6, 0, 1.4, 0.7, 0.75, M.oakC, { c: 'solid', top: true }); f.chair(1.0, 3.0, M.dark); K.box(0.8, 3.7, 0.75, 0.4, 0.35, 0.35, M.crt); LOOT(K, 'desk', 1.0, 3.6, 0, 'Office desk');
        K.box(4.5, 0.4, 0, 2.4, 0.6, 2.0, M.box, { c: 'solid' });   // stock shelving (back)
        // basement storage (down the back stair along -v)
        K.stairs(0.9, 4.35, Math.PI / 2, 1.1, 12, 0.25, 2.7 / 12, M.pine, BZ); K.box(1.55, 5.6, 0, 0.06, 2.6, 0.95, M.steel, { c: 'wall' });
        wallG(K, 0, 0, 14, 0, 2.7, brick, [], BZ); wallG(K, 0, D, 14, D, 2.7, brick, [], BZ); wallG(K, 0, 0, 0, D, 2.7, brick, [], BZ); wallG(K, 14, 0, 14, D, 2.7, brick, [], BZ);
        for (let k = 0; k < 10; k++) { const u = 3.5 + (k % 5) * 2.0, v = k < 5 ? 1.0 : 6.4; K.box(u, v, BZ, 1.2, 0.9, 0.6 + (k % 3) * 0.3, M.box, { c: 'solid', top: true }); }
        LOOT(K, 'cabinet', 5.5, 1.0, BZ, 'Stock boxes'); LOOT(K, 'rack', 9.5, 6.4, BZ, 'Old-season stock'); LOOT(K, 'locker', 13.3, 3.8, BZ, 'Staff locker'); K.box(13.4, 3.8, BZ, 0.5, 0.6, 1.8, M.steel, { c: 'solid' });
        for (const u of [3, 7, 11]) f.lamp(u, 3.8, BZ + 2.7, 0.35);
        return { spawn: [28.6, 3.8, Math.PI], exits: [{ u: 29.3, v: 3.8, label: 'EXIT', sub: 'TO BROADWAY' }] };
      } });
  } catch (e) { console.warn('clothescafe', e); }

  // ===================== THE PENTHOUSE · lobby/commons + 5th floor =====================
  if (PH) try {
    const H = 2.7, E = PH.entrance;
    const lobby = out.phLobby = INT.add({ doorType: 'glass', id: 'penthouse', name: 'THE PENTHOUSE', sub: 'LOBBY', size: [40, 12], door: { x: E.x, y: E.y }, out: { x: E.x, y: E.y + 1.6, yaw: Math.PI / 2 }, ceilZ: H,
      build(K) {
        const M = texes(K), f = F(K, M);
        K.floor(0, 0, 40, 12, 0, M.lino, 1.2); K.ceil(0, 0, 40, 12, H, K.mat({ map: canvasTex(64, 64, (g, w, h) => { g.fillStyle = '#e6e2d6'; g.fillRect(0, 0, w, h); g.fillStyle = '#b8b2a2'; g.fillRect(0, 0, w, 1); g.fillRect(0, 0, 1, h); noise(g, w, h, 200, 0.1); }) }), 1.2);
        wallG(K, 0, 0, 40, 0, H, M.cream, [[20, 1.8, 2.3]]); K.box(20, 0.05, 0, 1.8, 0.08, 2.3, M.glass); wallG(K, 0, 12, 40, 12, H, M.cream); wallG(K, 0, 0, 0, 12, H, M.cream); wallG(K, 40, 0, 40, 12, H, M.cream);
        for (const u of [17.5, 22.5]) K.plane(u, 0.12, 1.4, 2.4, 1.8, M.win, 0);   // frosted lobby glass
        // corridor wall (v 6) with doors to the commons, north rooms (v 8)
        wallG(K, 0, 6, 16, 6, H, M.cream, [[5.0, 1.2], [13.0, 1.0]]); wallG(K, 24, 6, 40, 6, H, M.cream, [[34.0, 1.2]]);
        wallG(K, 10, 0, 10, 6, H, M.cream); wallG(K, 16, 0, 16, 6, H, M.cream); wallG(K, 24, 0, 24, 6, H, M.cream);
        wallG(K, 0, 8, 18, 8, H, M.cream, [[6.0, 1.0], [15.0, 1.0]]); wallG(K, 12, 8, 12, 12, H, M.cream); wallG(K, 18, 8, 18, 12, H, M.cream);
        wallG(K, 23, 8, 40, 8, H, M.cream, [[31.0, 1.0]]);
        // lobby: mailboxes, directory, bench, plant, carpet runner
        K.box(16.3, 3.0, 0, 0.3, 2.4, 1.6, M.steel, { c: 'solid' }); for (let k = 0; k < 24; k++) K.box(16.46, 2.0 + (k % 8) * 0.28, 0.4 + ((k / 8) | 0) * 0.35, 0.02, 0.24, 0.3, M.dark);
        { const dir = canvasTex(256, 256, (g, w, h) => { g.fillStyle = '#1a1a1a'; g.fillRect(0, 0, w, h); g.fillStyle = '#f0f0f0'; g.font = 'bold 22px Questrial'; g.fillText('PENTHOUSE APTS', 18, 34); g.font = '15px Questrial'; ['SOCIAL ROOM  · KIDS CLUB   W', 'LAUNDRY (CARD)              W', 'FITNESS ROOM                E', 'STORAGE LOCKERS          NW', 'OFFICE                        N', 'ELEVATOR · STAIRS        N', '', 'BOARDWALK — 24 HR LINE', 'NO SOLICITING'].forEach((t, i) => g.fillText(t, 18, 66 + i * 21)); }, false); K.plane(23.85, 3.0, 1.5, 1.2, 1.2, K.mat({ map: dir }), -Math.PI / 2); }
        K.box(20, 3.0, 0.005, 2.0, 5.6, 0.01, M.carpetR); K.box(22.8, 4.5, 0, 0.5, 1.6, 0.45, M.oakC, { c: 'seat', top: true }); K.cyl(17.0, 5.4, 0, 0.25, 0.5, M.box); K.cyl(17.0, 5.4, 0.5, 0.4, 0.8, M.green);
        // social room + kids club (W)
        K.floor(0.05, 0.05, 9.95, 5.95, 0.01, M.carpetG, 2); f.couch(3.0, 0.6, true, M.fabricR); f.couch(0.6, 3.0, false, M.fabric); f.crt(3.0, 3.6, Math.PI, 0.45); K.box(3.0, 3.6, 0, 1.0, 0.45, 0.45, M.oakC, { c: 'solid' });
        f.table(7.0, 2.0, 1.6, 0.9); for (const [a, b] of [[6.4, 1.35], [7.6, 1.35], [6.4, 2.65], [7.6, 2.65]]) f.chair(a, b);
        K.box(8.6, 5.0, 0, 2.2, 1.6, 0.02, K.mat({ map: canvasTex(64, 64, (g, w, h) => { for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { g.fillStyle = ['#d83a2a', '#2a6ad8', '#e8c020', '#3aa84a'][(i + j) % 4]; g.fillRect(i * 16, j * 16, 16, 16); } }) }));   // kids-club foam mats
        for (let k = 0; k < 5; k++) K.box(7.8 + (k % 3) * 0.5, 4.6 + ((k / 3) | 0) * 0.6, 0.02, 0.3, 0.3, 0.3, [M.red, M.blue, M.yellow, M.green, M.red][k]);
        LOOT(K, 'cabinet', 9.6, 0.4, 0, 'Social-room cupboard'); K.box(9.6, 0.4, 0, 0.6, 0.6, 0.9, M.oakC, { c: 'solid' });
        // laundry (card-operated)
        for (let k = 0; k < 3; k++) { K.box(11.0 + k * 0.8, 0.45, 0, 0.7, 0.7, 0.9, M.white, { c: 'solid' }); K.box(11.0 + k * 0.8, 0.45, 0.9, 0.7, 0.7, 0.9, M.white, { c: 'solid' }); K.cyl(11.0 + k * 0.8, 0.09, 0.5, 0.18, 0.02, M.dark); }
        LOOT(K, 'washer', 11.0, 0.45, 0, 'Washer (card)'); LOOT(K, 'washer', 12.6, 0.45, 0, 'Dryer (card)'); K.box(15.7, 2.5, 1.0, 0.25, 0.4, 0.6, M.blue); f.table(13.0, 4.0, 2.0, 0.8, 0.9, M.white);
        // fitness room (E)
        K.floor(24.05, 0.05, 39.95, 5.95, 0.01, M.conc, 2); for (const u of [26, 28.5]) { K.box(u, 1.2, 0, 0.8, 1.8, 0.3, M.dark, { c: 'solid', top: true }); K.box(u, 0.4, 0.3, 0.8, 0.1, 1.1, M.steel); }
        K.box(33, 2.5, 0, 0.5, 1.4, 0.45, M.dark, { c: 'seat', top: true }); K.box(33, 2.5, 1.15, 1.8, 0.04, 0.04, M.steel); for (const s of [-1, 1]) K.cyl(33 + s * 0.8, 2.5, 1.0, 0.2, 0.06, M.dark);
        K.box(38.5, 3.0, 0, 0.6, 3.0, 0.8, M.steel, { c: 'solid' }); K.plane(39.88, 3.0, 1.4, 3.0, 1.6, M.mirror, -Math.PI / 2); LOOT(K, 'locker', 37.0, 5.5, 0, 'Gym locker'); K.box(37.0, 5.6, 0, 0.6, 0.5, 1.8, M.steel, { c: 'solid' });
        // north: tenant storage lockers (wire cages), office, elevator + stair core
        for (let k = 0; k < 5; k++) { K.box(1.5 + k * 2.0, 11.2, 0, 1.8, 1.4, 2.2, M.rail, { c: 'solid' }); K.box(1.5 + k * 2.0, 11.2, 0.3, 1.2, 0.9, 0.6 + (k % 2) * 0.4, M.box); if (k % 2 === 0) LOOT(K, 'locker', 1.5 + k * 2.0, 10.4, 0, `Storage locker ${101 + k}`, 'lanewatch'); }
        K.box(15.0, 10.5, 0, 1.4, 0.7, 0.75, M.oakC, { c: 'solid', top: true }); f.chair(15.0, 9.9, M.dark); LOOT(K, 'desk', 15.0, 10.5, 0, "Manager's desk"); f.shelf(16.8, 11.6, 1.6, 0.4, 1.9);
        K.box(20.5, 11.0, 0, 2.6, 1.8, H, M.steel, { c: 'wall' }); K.box(20.5, 10.05, 0, 1.1, 0.06, 2.1, K.mat(0x8a8e92)); K.box(21.4, 10.02, 1.2, 0.12, 0.02, 0.2, M.dark);   // elevator doors
        { const ex = label('EXIT', null, '#ff3a2a'); ex.scale.set(0.6, 0.15, 1); K.add(ex, 27.0, 8.1, 2.35); }
        for (let u = 2; u < 40; u += 4) f.lamp(u, 7.0, H, 0.5); for (const [u, v] of [[5, 3], [13, 3], [20, 3], [32, 3], [5, 10], [15, 10], [30, 10]]) f.lamp(u, v, H, 0.5);
        return { spawn: [20, 1.4, Math.PI / 2], exits: [{ u: 20, v: 0.6, label: 'EXIT', sub: 'TO 10TH STREET' }] };
      } });
    // ---- 5th floor: corridor + open unit 503 (2-bed, 850 sf) + 504 door to the player's unit
    const fifth = out.phFifth = INT.add({ doorType: 'steel', id: 'penthouse5', name: 'THE PENTHOUSE — 5TH FLOOR', noStreet: true, size: [40, 16], door: { x: E.x, y: E.y }, out: { x: E.x, y: E.y + 1.6, yaw: Math.PI / 2 }, ceilZ: H,
      build(K) {
        const M = texes(K), f = F(K, M);
        K.floor(0, 0, 40, 16, 0, M.carpetC, 2); K.ceil(0, 0, 40, 16, H, M.ceil, 2);
        wallG(K, 0, 0, 40, 0, H, M.cream); wallG(K, 0, 16, 40, 16, H, M.cream); wallG(K, 0, 0, 0, 16, H, M.cream); wallG(K, 40, 0, 40, 16, H, M.cream);
        // corridor v 6.5..8.5; unit doors both sides
        const doorsS = [[4, '501'], [12, '502'], [20, '503'], [28, '504'], [36, '505']], doorsN = [[4, '510'], [12, '509'], [20, '508'], [28, '507'], [36, '506']];
        wallG(K, 0, 6.5, 40, 6.5, H, M.paperR, doorsS.map(([u]) => [u, 0.95])); wallG(K, 0, 8.5, 40, 8.5, H, M.paperR, doorsN.map(([u]) => [u, 0.95]));
        const leaf = (u, v, n, open) => { const g = K.box(u, v, 0, 0.92, 0.06, 2.05, M.oakC, open ? {} : { c: 'wall' }); if (open) { g.position.x += 0.46; g.position.z -= 0.46 * (v < 7 ? -1 : 1); g.rotation.y = Math.PI / 2; } const s = label(n, null, '#d8c890'); s.scale.set(0.4, 0.1, 1); K.add(s, u + 0.7, v + (v < 7 ? 0.12 : -0.12), 1.9); };
        for (const [u, n] of doorsS) leaf(u, 6.5, n, n === '503'); for (const [u, n] of doorsN) leaf(u, 8.5, n, false);
        for (let u = 2; u < 40; u += 4) f.lamp(u, 7.5, H, 0.4);
        K.box(39.6, 7.5, 0, 0.3, 1.8, H, M.steel, { c: 'wall' }); K.box(39.45, 7.5, 0, 0.04, 1.1, 2.1, K.mat(0x8a8e92));   // elevator (east end)
        K.box(0.4, 7.5, 0, 0.3, 1.0, 2.1, K.mat(0x6a2a1a), { c: 'wall' });   // stairwell door (west end)
        // unit 503 (open, 850 sf ≈ 8 × 6.4 m incl. balcony): living/dining, galley kitchen, 2 bedrooms, bath — the neighbours left in a hurry
        const U0 = 16, U1 = 24; wallG(K, U0, 0, U0, 6.5, H, M.cream); wallG(K, U1, 0, U1, 6.5, H, M.cream);
        wallG(K, U0, 3.4, 19.6, 3.4, H, M.cream, [[18.0, 0.85]]); wallG(K, 19.6, 0, 19.6, 3.4, H, M.cream, [[1.6, 0.8]]); wallG(K, 19.6, 3.4, 20.6, 3.4, H, M.cream);
        wallG(K, 21.6, 0, 21.6, 3.0, H, M.cream, [[2.4, 0.8]]); wallG(K, 21.6, 3.0, U1, 3.0, H, M.cream);
        K.floor(U0 + 0.05, 3.45, U1 - 0.05, 6.45, 0.01, M.carpetB, 2);
        f.bed(17.8, 1.6, true, M.blanket2); K.box(16.4, 2.9, 0, 0.5, 0.9, 0.95, M.oakC, { c: 'solid' }); LOOT(K, 'dresser', 16.4, 2.9, 0, 'Dresser (503)');
        f.bed(22.8, 1.3, false, M.blanket, false); LOOT(K, 'dresser', 23.5, 2.6, 0, 'Kid\'s dresser (503)'); K.box(23.5, 2.6, 0, 0.5, 0.5, 0.8, M.white, { c: 'solid' });
        K.floor(19.65, 0.05, 21.55, 3.35, 0.01, M.bathT, 1); f.toilet(20.0, 0.5); f.tub(20.6, 2.6, 1.6, 0.7); f.sink(21.2, 0.5, 0.5, 0.4); LOOT(K, 'cabinet', 21.2, 0.5, 0, 'Bathroom cabinet (503)');
        f.couch(17.6, 5.9, true, M.fabric); f.crt(17.6, 3.95, 0, 0.45); K.box(17.6, 3.95, 0, 1.0, 0.45, 0.45, M.oakC, { c: 'solid' }); f.table(20.4, 5.0, 1.0, 0.8); f.chair(20.4, 4.4); f.chair(20.4, 5.6);
        f.counter(23.6, 4.8, 0.62, 2.6); f.fridge(23.6, 3.5); LOOT(K, 'fridge', 23.6, 3.5, 0, 'Fridge (503)'); LOOT(K, 'cabinet', 23.6, 5.2, 0, 'Kitchen cabinets (503)');
        K.plane(16.12, 5.0, 1.5, 1.6, 1.4, M.win, Math.PI / 2); K.plane(18.0, 0.12, 1.5, 1.4, 1.3, M.win, 0); K.plane(22.8, 0.12, 1.5, 1.2, 1.3, M.win, 0);
        for (const [u, v] of [[17.8, 1.6], [22.8, 1.5], [18.5, 5.0], [22.8, 4.8]]) f.lamp(u, v, H, 0.4);
        // garbage chute room (north, opposite 503) — a dumpster's worth of tenant junk
        K.box(32.0, 15.4, 0, 1.0, 1.0, H, M.steel, { c: 'wall' }); LOOT(K, 'dumpster', 32.0, 14.6, 0, 'Garbage chute room');
        return { spawn: [38.6, 7.5, Math.PI], exits: [] };
      } });
    // custom doors: elevator/stairs between lobby and 5th; unit 504 → the existing penthouse.js unit
    const Q = (window.__DOORQ ||= []), wl = (def, u, v) => ({ x: def.O.x + u, y: def.O.y + v, z: def.O.h });
    Q.push({ ...wl(lobby, 20.5, 9.6), name: 'Elevator', prompt: 'E — Elevator · 5th floor', title: '5TH FLOOR', type: 'steel', go: () => INT.swapIn(fifth, [38.4, 7.5, Math.PI]), when: () => INT.inside === lobby },
      { ...wl(lobby, 27.0, 8.6), name: 'Stairwell', prompt: 'E — Stairwell · 5th floor', title: '5TH FLOOR', type: 'steel', go: () => INT.swapIn(fifth, [1.2, 7.5, 0]), when: () => INT.inside === lobby },
      { ...wl(fifth, 39.0, 7.5), name: 'Elevator', prompt: 'E — Elevator · lobby', title: 'LOBBY', type: 'steel', go: () => INT.swapIn(lobby, [20.5, 9.0, -Math.PI / 2]), when: () => INT.inside === fifth },
      { ...wl(fifth, 1.0, 7.5), name: 'Stairwell', prompt: 'E — Stairwell · lobby', title: 'LOBBY', type: 'steel', go: () => INT.swapIn(lobby, [27.0, 9.2, -Math.PI / 2]), when: () => INT.inside === fifth },
      { ...wl(fifth, 28, 7.1), name: 'Unit 504', prompt: 'E — Unit 504 (home)', title: 'UNIT 504', type: 'wood', go: () => { fifth.g.visible = false; INT.inside = null; PH.enter(player); }, when: () => INT.inside === fifth });
    window.__PHC = { lobby, fifth, fromUnit: () => INT.swapIn(fifth, [28, 7.4, Math.PI / 2]) };
  } catch (e) { console.warn('penthouse commons', e); }
  return out;
}
