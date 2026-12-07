// m73c BREAK-INS + FENCING (HOOD's apartment break-ins, our canon). 24 real OSM houses (data/m73/breakins.json, tools/m73c_pick.py:
// Nutana, Buena Vista and across the core), each with its street door. Locked: E — pick the lock (a Bobby Pin, Fallout-style
// sweet spot; A/D move the pin, hold Space to turn, Esc out; a strained pin snaps) or C — force it with a Crowbar (instant, LOUD:
// +heat). Inside: one bungalow interior (pocket, interiors.js kit) re-dressed per house — wall paint, a resident sometimes home
// (they yell and run; the street remembers: -civ rep, +heat), and its own loot (containers.js, seeded per house: fridge,
// cabinets, desk, dresser, the entertainment unit and the jewellery box). Every door always plays doortrans in full.
// Valuables (2009: Wii, Xbox 360, iPod Classic, DVD player, digital camera, gold chain, rings, watches) are HOT: only West Side
// Pawn on 20th St W fences them — 45 % of value, 60 % once you own the pawn shop (m73b). No stamina anywhere.
import * as THREE from 'three';
import { V } from './world.js';
import { ITEMS } from './items.js';
import { KINDS } from './containers.js';
import { makePerson } from './life.js';
import { dressHouse } from './furnish.js';

const HOT = {
  'Wii Console': { w: 2, h: 1, kg: 1.2, $: 180, desc: 'Nintendo Wii, still in its stand. Somebody\'s Christmas, 2008.' },
  'Xbox 360': { w: 2, h: 2, kg: 3.5, $: 200, desc: 'Xbox 360 Elite. Red-ring roulette.' },
  'iPod Classic': { w: 1, h: 1, kg: 0.15, $: 110, desc: '80 GB, engraved on the back. Not your name.' },
  'DVD Player': { w: 2, h: 1, kg: 2.2, $: 60, desc: 'Region-free, remote taped to the top.' },
  'Digital Camera': { w: 1, h: 1, kg: 0.3, $: 90, desc: '8-megapixel point-and-shoot. Last photo: a birthday cake.' },
  'Gold Chain': { w: 1, h: 1, kg: 0.05, $: 120, desc: '14k rope chain.' },
  'Wedding Ring': { w: 1, h: 1, kg: 0.01, $: 140, desc: 'Inscribed "S & D, 1994".' },
  'Wristwatch': { w: 1, h: 1, kg: 0.1, $: 95, desc: 'Steel diver\'s watch, still ticking.' },
  'Laptop': { w: 2, h: 2, kg: 2.6, $: 220, desc: 'A 2008 laptop with a sticker-covered lid.' },
};
const PAINT = [0xc8b89a, 0x9aa88a, 0xb8a0a0, 0xa0a8b8, 0xd0c8b0, 0x8a9aa0, 0xc0a880];

export async function buildBreakIns(CL) {
  const { S: C, MS, P, INT, life, scene, ground, caps, fmt } = CL; const SV = MS.S; SV.inv ??= {};
  for (const [n, it] of Object.entries(HOT)) ITEMS[n] ??= { ...it, cat: 'misc', hot: true };
  ITEMS['Bobby Pin'] ??= { w: 1, h: 1, kg: 0.01, $: 2, cat: 'misc', desc: 'Lockpick in a pinch. Snaps if you force it.' };
  KINDS.av ??= { name: 'Entertainment unit', r: 0.9, h: 1.0, items: [['Wii Console', 1], ['DVD Player', 2], ['Xbox 360', 0.7], ['iPod Classic', 1], ['Digital Camera', 1], ['Laptop', 0.5]], ammo: [], n: [1, 2] };
  KINDS.jewels ??= { name: 'Jewellery box', r: 0.6, h: 1.0, items: [['Gold Chain', 2], ['Wedding Ring', 1], ['Wristwatch', 1.5]], ammo: [], n: [1, 2], cash: 40 };
  for (const k of ['desk', 'dresser', 'cabinet']) if (KINDS[k] && !KINDS[k].items.some(i => i[0] === 'Bobby Pin')) KINDS[k].items.push(['Bobby Pin', 1.2]);
  C.bi ??= {}; if (!C.pins0) { C.pins0 = 1; SV.inv['Bobby Pin'] = (SV.inv['Bobby Pin'] || 0) + 5; }
  const HOUSES = await fetch('data/m73/breakins.json?v=' + (window.__BUILD || '')).then(r => r.json()).catch(() => []);
  if (!INT || !HOUSES.length) return null;
  // ---------- the bungalow template (11 × 8 m, 2.6 m ceilings) ----------
  const H = 2.6, W2 = 8.6, D2 = 9.0, W3 = 10.4, D3 = 9.6; const LAYS = []; let curLay = null;
  // one INT cell per layout (each in its own pocket); the street door picks the layout from the house footprint
  function layout(id, size, ceilZ, build, cfg) { const LY = { id, LOOTS: [], wallMat: null, ...cfg }; LY.def = INT.add({ doorType: 'wood', id: 'm73_' + id, name: 'HOUSE', sub: 'BREAK-IN', noStreet: true, size, door: { x: 4300, y: -29990 }, out: { x: 0, y: 0, yaw: 0 }, ceilZ,
      build(K, d) { LY.wallMat = K.mat(PAINT[0]); const r = build(K, LY); for (const L of LY.LOOTS) { const [x, y] = K.world(L.u, L.v); L.c = { kind: L.kind, x, y, z: K.z(L.z), name: L.name, id: 'bi:none:' + L.u + ':' + L.v }; (window.__LOOTQ ||= []).push(L.c); } return r; } }); LAYS.push(LY); return LY; }
  const layoutOf = (h) => LAYS[h.area >= 160 ? 2 : h.area >= 100 ? 1 : 0];   // 83–99 m² bungalow · 100–159 two-storey · 160+ split-level
  const BUNG = layout('house', [13, 10], H, (K, LY) => {
      const W = 11, D = 8, wallMat = LY.wallMat, LOOTS = LY.LOOTS, M = (c) => K.mat(c);
      K.floor(0, 0, W, D, 0, M(0x8a6a48), 2); K.ceil(0, 0, W, D, H, M(0xe8e4dc));
      K.floor(6.2, 0.2, W - 0.2, 4.4, 0.005, M(0xc8c0a8), 1);   // kitchen lino
      K.wall(0, 0, 4.9, 0, H, wallMat); K.wall(6.1, 0, W, 0, H, wallMat); K.box(5.5, 0, 2.2, 1.2, 0.2, 0.4, wallMat, {});   // front wall with door gap at u 4.9..6.1
      K.wall(W, 0, W, D, H, wallMat); K.wall(W, D, 0, D, H, wallMat); K.wall(0, D, 0, 0, H, wallMat);
      // hall partition (v 4.6) with doorways to bedroom 1 (u 1.6..2.5), bath (u 5.4..6.1), bedroom 2 (u 8.4..9.3)
      K.wall(0, 4.6, 1.6, 4.6, H, wallMat, { t: 0.12 }); K.wall(2.5, 4.6, 5.4, 4.6, H, wallMat, { t: 0.12 }); K.wall(6.1, 4.6, 8.4, 4.6, H, wallMat, { t: 0.12 }); K.wall(9.3, 4.6, W, 4.6, H, wallMat, { t: 0.12 });
      K.wall(4.6, 4.6, 4.6, D, H, wallMat, { t: 0.12 }); K.wall(6.8, 4.6, 6.8, D, H, wallMat, { t: 0.12 });
      // living room: couch, coffee table, CRT on a stand (the entertainment unit), floor lamp, rug
      K.floor(1.0, 1.0, 4.2, 3.2, 0.01, M(0x7a3a2a), 1);
      K.box(2.6, 0.55, 0, 2.2, 0.85, 0.42, M(0x5a6a4a), { c: 'solid', top: true }); K.box(2.6, 0.2, 0.42, 2.2, 0.22, 0.45, M(0x4e5c40), { c: 'solid' });
      K.box(2.6, 1.9, 0, 1.1, 0.6, 0.4, M(0x6a4a30), { c: 'solid', top: true });
      K.box(2.6, 3.9, 0, 1.6, 0.5, 0.6, M(0x3a2a1e), { c: 'solid', top: true });   // stand (the CRT is furnish.js)
      K.box(1.95, 3.85, 0.6, 0.35, 0.25, 0.08, M(0xe8e8e8), {});   // a white Wii on the stand
      LOOTS.push({ kind: 'av', u: 2.6, v: 3.9, z: 0, name: 'Entertainment unit' });
      K.cyl(0.5, 3.9, 0, 0.12, 1.6, M(0x2a2a2a), {}); K.cyl(0.5, 3.9, 1.6, 0.25, 0.3, M(0xe8d8b0), { r2: 0.15 });
      // kitchen: counters along the east wall, fridge, table + chairs
      K.box(W - 0.35, 2.2, 0, 0.6, 3.6, 0.9, M(0xd8d0c0), { c: 'solid', top: true }); K.box(W - 0.35, 2.2, 0.9, 0.62, 3.62, 0.04, M(0x6a6a62), {});
      K.box(W - 0.4, 0.6, 0, 0.7, 0.7, 1.75, M(0xf0f0ea), { c: 'solid' }); LOOTS.push({ kind: 'fridge', u: W - 0.4, v: 0.6, z: 0, name: 'Fridge' });
      LOOTS.push({ kind: 'cabinet', u: W - 0.35, v: 3.2, z: 0, name: 'Kitchen cabinets' });
      K.box(8.0, 2.4, 0.72, 1.2, 0.8, 0.04, M(0x8a6a48), { top: true }); for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) K.box(8.0 + a * 0.55, 2.4 + b * 0.35, 0, 0.05, 0.05, 0.72, M(0x5a4a3a), {}); K.box(7.9, 2.4, 0, 1.2, 0.8, 0.72, M(0x8a6a48), { c: 'solid' }).visible = false;
      for (const [a, b] of [[7.2, 2.4], [8.8, 2.4], [8.0, 1.7], [8.0, 3.1]]) K.box(a, b, 0, 0.42, 0.42, 0.45, M(0x6a5038), {});
      // bedroom 1 (u 0..4.6): bed, dresser + jewellery box
      K.box(1.4, 6.9, 0, 1.5, 2.0, 0.5, M(0xe8e4dc), { c: 'solid', top: true }); K.box(1.4, 6.9, 0.5, 1.5, 2.0, 0.06, M(0x2a4a7a), {}); K.box(1.4, 7.8, 0.5, 1.2, 0.35, 0.14, M(0xf0f0ea), {});
      K.box(3.8, 7.6, 0, 1.1, 0.5, 0.95, M(0x6a4a30), { c: 'solid', top: true }); K.box(3.8, 7.6, 0.95, 0.3, 0.2, 0.14, M(0x8a1e2a), {});
      LOOTS.push({ kind: 'dresser', u: 3.8, v: 7.6, z: 0, name: 'Dresser' }, { kind: 'jewels', u: 3.3, v: 7.6, z: 0, name: 'Jewellery box' });
      // bath (u 4.6..6.8): tub + sink cabinet
      K.box(5.7, 7.4, 0, 2.0, 0.8, 0.55, M(0xf0f0ea), { c: 'solid' }); K.box(5.2, 5.1, 0, 0.6, 0.45, 0.85, M(0xe8e4dc), { c: 'solid' }); LOOTS.push({ kind: 'cabinet', u: 5.2, v: 5.1, z: 0, name: 'Medicine cabinet' });
      // bedroom 2 (u 6.8..11): kid's bed, desk with a CRT monitor
      K.box(9.9, 7.0, 0, 1.0, 1.9, 0.45, M(0xe8e4dc), { c: 'solid', top: true }); K.box(9.9, 7.0, 0.45, 1.0, 1.9, 0.06, M(0x3a7a3a), {});
      K.box(7.6, 7.5, 0, 1.2, 0.6, 0.74, M(0x8a7a5a), { c: 'solid', top: true }); K.box(7.6, 7.6, 0.74, 0.45, 0.4, 0.38, M(0xd8d0c0), {});
      LOOTS.push({ kind: 'desk', u: 7.6, v: 7.5, z: 0, name: 'Desk' });
      dressHouse(K, M, 'house');   // m73i furnishings
      return { spawn: [5.5, 1.0, Math.PI / 2], exits: [{ u: 5.5, v: 0.35, label: 'FRONT DOOR', sub: 'BACK OUTSIDE' }] };
    }, { lights: [[0.5, 3.9, 1.8, 0xffd49a, 5.5, 1], [8.4, 2.4, 2.45, 0xfff0d0, 6.5, 0], [5.7, 6.2, 2.45, 0xffe8c0, 4.5, 0], [2.3, 6.3, 2.45, 0xffe0b0, 5.0, 0], [9.3, 6.3, 2.45, 0xffe0b0, 5.0, 0.35]], res: [3.6, 2.2, 0], shots: { living: { p: [9.6, 0.9, 1.75], l: [2.8, 3.2, 0.9] }, tv: { p: [2.6, 1.25, 1.3], l: [2.6, 3.9, 0.85] }, kitchen: { p: [7.0, 0.75, 1.65], l: [10.3, 2.5, 1.0] }, bed: { p: [0.8, 4.0, 1.7], l: [3.8, 7.4, 0.7] } } });
  // ---------- m73h: two more 2009 Saskatoon house layouts (the bungalow above is the third) ----------
  // Two-storey (1912 Nutana/Buena Vista foursquare, 8.6 × 9 m): front door into the living room, stairs up the left side to three rooms.
  layout('two', [W2 + 2, D2 + 2], (zr) => zr > 1.5 ? 5.3 : 2.7, (K, LY) => {
    const M = (c) => K.mat(c), wm = LY.wallMat, LO = LY.LOOTS, ZU = 2.8, HU = 2.5, H1 = 2.8, W = W2, D = D2, ceilM = M(0xe8e4dc), thin = { t: 0.12 };
    K.floor(0, 0, W, D, 0, M(0x8a6a48), 2); K.floor(3.6, 4.7, W - 0.2, D - 0.2, 0.005, M(0xc8c0a8), 1);
    K.floor(1.5, 0, W, 4.5, ZU, M(0x9a7a58), 2); K.floor(0, 4.5, W, D, ZU, M(0x9a7a58), 2);   // upper floor, stairwell left open (u 0..1.5, v 0..4.5)
    K.ceil(1.5, 0, W, 4.5, 2.7, ceilM); K.ceil(0, 4.5, W, D, 2.7, ceilM); K.ceil(0, 0, W, D, ZU + HU, ceilM);
    K.wall(0, 0, 3.8, 0, H1, wm); K.wall(4.9, 0, W, 0, H1, wm); K.wall(W, 0, W, D, H1, wm); K.wall(W, D, 0, D, H1, wm); K.wall(0, D, 0, 0, H1, wm);
    for (const [a, b, c, d] of [[0, 0, W, 0], [W, 0, W, D], [W, D, 0, D], [0, D, 0, 0]]) K.wall(a, b, c, d, HU, wm, { z0: ZU });
    K.wall(1.5, 4.5, 3.4, 4.5, H1, wm, thin); K.wall(6.0, 4.5, W, 4.5, H1, wm, thin);   // living | kitchen & den (wide opening u 3.4..6.0)
    K.stairs(0.75, 0.9, Math.PI / 2, 1.0, 14, 0.26, 0.2, M(0x7a5a3a), 0); K.box(1.38, 2.7, 0.95, 0.05, 3.6, 0.05, M(0x4a3420), {});
    // living room: couch facing the entertainment unit on the east wall, rug, coffee table, floor lamp
    K.floor(3.6, 0.8, 7.6, 3.8, 0.01, M(0x7a3a2a), 1);
    K.box(5.0, 2.3, 0, 0.9, 2.2, 0.45, M(0x5a6a4a), { c: 'solid', top: true }); K.box(4.6, 2.3, 0.45, 0.2, 2.2, 0.45, M(0x4e5c40), { c: 'solid' });
    K.box(6.5, 2.3, 0, 0.6, 1.1, 0.4, M(0x6a4a30), { c: 'solid', top: true });
    K.box(W - 0.4, 2.3, 0, 0.6, 1.5, 0.5, M(0x3a2a1e), { c: 'solid', top: true }); K.box(W - 0.5, 1.6, 0.5, 0.25, 0.35, 0.08, M(0xe8e8e8), {});
    LO.push({ kind: 'av', u: W - 0.4, v: 2.3, z: 0, name: 'Entertainment unit' });
    K.cyl(2.1, 0.5, 0, 0.12, 1.6, M(0x2a2a2a), {}); K.cyl(2.1, 0.5, 1.6, 0.25, 0.3, M(0xe8d8b0), { r2: 0.15 });
    // kitchen (back right) + dining table; den (back left)
    K.box(6.4, D - 0.35, 0, 4.4, 0.6, 0.9, M(0xd8d0c0), { c: 'solid', top: true }); K.box(6.4, D - 0.35, 0.9, 4.42, 0.62, 0.04, M(0x6a6a62), {});
    K.box(W - 0.45, 5.5, 0, 0.7, 0.7, 1.75, M(0xf0f0ea), { c: 'solid' }); LO.push({ kind: 'fridge', u: W - 0.45, v: 5.5, z: 0, name: 'Fridge' }, { kind: 'cabinet', u: 4.6, v: D - 0.35, z: 0, name: 'Kitchen cabinets' });
    K.box(5.6, 6.5, 0, 1.2, 0.8, 0.75, M(0x8a6a48), { c: 'solid', top: true }); for (const [a, b] of [[4.8, 6.5], [6.4, 6.5], [5.6, 5.8], [5.6, 7.2]]) K.box(a, b, 0, 0.42, 0.42, 0.45, M(0x6a5038), {});
    K.box(1.0, 8.3, 0, 1.3, 0.6, 0.74, M(0x8a7a5a), { c: 'solid', top: true }); K.box(1.0, 8.4, 0.74, 0.45, 0.4, 0.38, M(0xd8d0c0), {}); LO.push({ kind: 'desk', u: 1.0, v: 8.3, z: 0, name: 'Desk' });
    K.box(0.3, 6.2, 0, 0.35, 1.6, 1.8, M(0x4a3420), { c: 'solid' });
    // upstairs: hall u 0..2.6; bedroom A (front), bath, bedroom B (back); door gaps in the u = 2.6 wall at v 1.2..2.1, 3.9..4.8, 6.0..6.9
    for (const [a, b] of [[0, 1.2], [2.1, 3.9], [4.8, 6.0], [6.9, D]]) K.wall(2.6, a, 2.6, b, HU, wm, { z0: ZU, ...thin });
    K.wall(2.6, 3.6, W, 3.6, HU, wm, { z0: ZU, ...thin }); K.wall(2.6, 5.4, W, 5.4, HU, wm, { z0: ZU, ...thin });
    K.box(6.4, 1.5, ZU, 1.6, 2.0, 0.5, M(0xe8e4dc), { c: 'solid', top: true }); K.box(6.4, 1.5, ZU + 0.5, 1.6, 2.0, 0.06, M(0x7a2a3a), {}); K.box(6.4, 0.6, ZU + 0.5, 1.2, 0.35, 0.14, M(0xf0f0ea), {});
    K.box(3.4, 0.6, ZU, 1.1, 0.5, 0.95, M(0x6a4a30), { c: 'solid', top: true }); K.box(3.4, 0.6, ZU + 0.95, 0.3, 0.2, 0.14, M(0x8a1e2a), {});
    LO.push({ kind: 'dresser', u: 3.4, v: 0.6, z: ZU, name: 'Dresser' }, { kind: 'jewels', u: 3.0, v: 0.6, z: ZU, name: 'Jewellery box' });
    K.box(7.3, 4.5, ZU, 2.0, 0.8, 0.55, M(0xf0f0ea), { c: 'solid' }); K.box(3.0, 4.0, ZU, 0.5, 0.6, 0.85, M(0xe8e4dc), { c: 'solid' }); LO.push({ kind: 'cabinet', u: 3.0, v: 4.0, z: ZU, name: 'Medicine cabinet' });
    K.box(7.8, 7.9, ZU, 1.0, 1.9, 0.45, M(0xe8e4dc), { c: 'solid', top: true }); K.box(7.8, 7.9, ZU + 0.45, 1.0, 1.9, 0.06, M(0x3a7a3a), {});
    K.box(3.6, 8.5, ZU, 1.2, 0.6, 0.74, M(0x8a7a5a), { c: 'solid', top: true }); K.box(3.6, 8.6, ZU + 0.74, 0.45, 0.4, 0.38, M(0xd8d0c0), {}); LO.push({ kind: 'desk', u: 3.6, v: 8.5, z: ZU, name: 'Desk' });
    K.box(0.4, 7.5, ZU, 0.35, 1.2, 1.5, M(0x4a3420), { c: 'solid' });
    dressHouse(K, M, 'two');
    return { spawn: [4.3, 1.0, Math.PI / 2], exits: [{ u: 4.3, v: 0.35, label: 'FRONT DOOR', sub: 'BACK OUTSIDE' }] };
  }, {
    lights: [[W2 - 1.0, 2.2, 2.3, 0xffd49a, 6, 1], [6.0, 7.0, 2.3, 0xfff0d0, 6.5, 0], [1.2, 7.0, 2.3, 0xffe8c0, 5, 0], [5.5, 1.8, 5.0, 0xffe0b0, 5.5, 0.35], [4.0, 7.2, 5.0, 0xffe0b0, 5, 0.35]],
    res: [3.6, 2.4, 0], shots: { living: { p: [2.2, 0.8, 1.8], l: [7.8, 2.6, 0.8] }, tv: { p: [3.3, 2.3, 1.4], l: [8.2, 2.3, 0.85] }, kitchen: { p: [3.5, 5.0, 1.75], l: [6.6, 8.2, 0.9] }, upper: { p: [3.0, 3.3, 4.5], l: [6.4, 0.9, 3.3] } } });
  // Split-level (1960s–70s, 10.4 × 9.6 m): the entry level (living + kitchen) with a half-flight up to two bedrooms and a half-flight down to a rec room + laundry.
  layout('split', [W3 + 2, D3 + 2], (zr) => zr > 0.6 ? 3.8 : zr < -0.9 ? 1.0 : 2.6, (K, LY) => {
    const M = (c) => K.mat(c), wm = LY.wallMat, LO = LY.LOOTS, W = W3, D = D3, ceilM = M(0xe8e4dc), thin = { t: 0.12 }, ZU = 1.4, ZL = -1.4;
    K.floor(0, 0, W, 4.8, 0, M(0x8a6a48), 2); K.floor(5.8, 0.2, W - 0.2, 4.6, 0.005, M(0xc8c0a8), 1);
    K.floor(0, 4.8, 5.4, D, ZU, M(0x9a8a78), 2); K.floor(5.8, 4.8, W, D, ZL, M(0x6a7a6a), 2);
    K.ceil(0, 0, W, 3.8, 2.6, ceilM); K.ceil(2.1, 3.8, W, 4.8, 2.6, ceilM); K.ceil(0, 3.8, 5.4, D, ZU + 2.4, ceilM);
    K.ceil(5.8, 4.8, W, 6.4, 2.6, ceilM); K.ceil(5.8, 6.4, W, D, ZL + 2.4, ceilM); K.wall(5.8, 6.4, W, 6.4, 1.6, wm, { z0: ZL + 2.4, c: false });
    const HT = 5.2;   // exterior walls run the full height (hidden above the ceilings)
    K.wall(0, 0, 4.2, 0, HT, wm, { z0: ZL }); K.wall(5.4, 0, W, 0, HT, wm, { z0: ZL }); K.wall(W, 0, W, D, HT, wm, { z0: ZL }); K.wall(W, D, 0, D, HT, wm, { z0: ZL }); K.wall(0, D, 0, 0, HT, wm, { z0: ZL });
    K.wall(0, 4.8, 0.4, 4.8, HT, wm, { z0: ZL, ...thin }); K.wall(1.5, 4.8, 5.6, 4.8, HT, wm, { z0: ZL, ...thin }); K.wall(5.6, 4.8, 6.9, 4.8, HT, wm, { z0: ZL, ...thin }); K.wall(8.1, 4.8, W, 4.8, HT, wm, { z0: ZL, ...thin });   // gaps: stairs up (u 0.4..1.5), stairs down (u 6.9..8.1)
    K.wall(5.6, 4.8, 5.6, D, HT, wm, { z0: ZL, ...thin });
    K.stairs(0.95, 3.8, Math.PI / 2, 1.1, 5, 0.28, 0.28, M(0x7a5a3a), 0);   // up half-flight: main (v 3.8) → upper landing (v 5.2, z 1.4)
    K.stairs(7.5, 6.2, -Math.PI / 2, 1.2, 5, 0.28, 0.28, M(0x6a5a4a), ZL);   // down half-flight: rec room (v 6.2, z -1.4) ← main (v 4.8)
    // entry level: living (u 0..5.4) with the entertainment unit on the west wall, kitchen (u 5.8..W)
    K.floor(0.8, 0.6, 4.4, 3.2, 0.01, M(0x7a3a2a), 1);
    K.box(0.35, 1.8, 0, 0.6, 1.5, 0.5, M(0x3a2a1e), { c: 'solid', top: true }); K.box(0.45, 1.2, 0.5, 0.25, 0.35, 0.08, M(0xe8e8e8), {});
    LO.push({ kind: 'av', u: 0.35, v: 1.8, z: 0, name: 'Entertainment unit' });
    K.box(3.3, 1.8, 0, 0.9, 2.2, 0.45, M(0x5a6a4a), { c: 'solid', top: true }); K.box(3.7, 1.8, 0.45, 0.2, 2.2, 0.45, M(0x4e5c40), { c: 'solid' }); K.box(1.9, 1.8, 0, 0.6, 1.1, 0.4, M(0x6a4a30), { c: 'solid', top: true });
    K.cyl(4.9, 0.6, 0, 0.12, 1.6, M(0x2a2a2a), {}); K.cyl(4.9, 0.6, 1.6, 0.25, 0.3, M(0xe8d8b0), { r2: 0.15 });
    K.box(W - 0.35, 2.6, 0, 0.6, 3.8, 0.9, M(0xd8d0c0), { c: 'solid', top: true }); K.box(W - 0.35, 2.6, 0.9, 0.62, 3.82, 0.04, M(0x6a6a62), {});
    K.box(W - 0.4, 0.6, 0, 0.7, 0.7, 1.75, M(0xf0f0ea), { c: 'solid' }); LO.push({ kind: 'fridge', u: W - 0.4, v: 0.6, z: 0, name: 'Fridge' }, { kind: 'cabinet', u: W - 0.35, v: 4.3, z: 0, name: 'Kitchen cabinets' });
    K.box(7.4, 2.0, 0, 1.2, 0.8, 0.75, M(0x8a6a48), { c: 'solid', top: true }); for (const [a, b] of [[6.6, 2.0], [8.2, 2.0], [7.4, 1.3], [7.4, 2.7]]) K.box(a, b, 0, 0.42, 0.42, 0.45, M(0x6a5038), {});
    // upper half-level: hall (u 0..1.9), bedroom A (v 4.8..7), bedroom B (v 7..D); gaps in the u = 1.9 wall at v 5.6..6.5 and 7.7..8.6
    for (const [a, b] of [[4.8, 5.6], [6.5, 7.7], [8.6, D]]) K.wall(1.9, a, 1.9, b, 2.4, wm, { z0: ZU, ...thin });
    K.wall(1.9, 7.0, 5.4, 7.0, 2.4, wm, { z0: ZU, ...thin });
    K.box(4.5, 5.9, ZU, 1.5, 2.0, 0.5, M(0xe8e4dc), { c: 'solid', top: true }); K.box(4.5, 5.9, ZU + 0.5, 1.5, 2.0, 0.06, M(0x2a4a7a), {});
    K.box(2.7, 6.65, ZU, 1.1, 0.5, 0.95, M(0x6a4a30), { c: 'solid', top: true }); K.box(2.7, 6.65, ZU + 0.95, 0.3, 0.2, 0.14, M(0x8a1e2a), {});
    LO.push({ kind: 'dresser', u: 2.7, v: 6.65, z: ZU, name: 'Dresser' }, { kind: 'jewels', u: 2.3, v: 6.65, z: ZU, name: 'Jewellery box' });
    K.box(4.7, 8.3, ZU, 1.0, 1.9, 0.45, M(0xe8e4dc), { c: 'solid', top: true }); K.box(4.7, 8.3, ZU + 0.45, 1.0, 1.9, 0.06, M(0x3a7a3a), {});
    K.box(2.8, 9.25, ZU, 1.2, 0.6, 0.74, M(0x8a7a5a), { c: 'solid', top: true }); K.box(2.8, 9.3, ZU + 0.74, 0.45, 0.4, 0.38, M(0xd8d0c0), {}); LO.push({ kind: 'desk', u: 2.8, v: 9.25, z: ZU, name: 'Desk' });
    K.box(0.4, 7.2, ZU, 0.35, 1.2, 1.5, M(0x4a3420), { c: 'solid' });
    // lower half-level: rec room sofa + TV table, washer / dryer, laundry cabinet
    K.box(8.0, 9.1, ZL, 2.2, 0.9, 0.45, M(0x6a4a5a), { c: 'solid', top: true }); K.box(W - 0.4, 7.9, ZL, 0.6, 1.2, 0.5, M(0x3a2a1e), { c: 'solid', top: true });
    K.box(6.3, 9.2, ZL, 0.7, 0.7, 0.9, M(0xf0f0ea), { c: 'solid' }); K.box(7.2, 9.25, ZL, 0.7, 0.7, 0.9, M(0xe8e4dc), { c: 'solid' });
    K.box(6.2, 7.0, ZL, 0.5, 0.9, 1.0, M(0xd8d0c0), { c: 'solid' }); LO.push({ kind: 'cabinet', u: 6.2, v: 7.0, z: ZL, name: 'Laundry cabinet' });
    dressHouse(K, M, 'split');
    return { spawn: [4.8, 1.0, Math.PI / 2], exits: [{ u: 4.8, v: 0.35, label: 'FRONT DOOR', sub: 'BACK OUTSIDE' }] };
  }, {
    lights: [[1.5, 1.8, 2.3, 0xffd49a, 6, 1], [8.4, 2.4, 2.3, 0xfff0d0, 6, 0], [3.6, 6.0, 3.4, 0xffe0b0, 5, 0.35], [7.5, 8.0, 0.7, 0xffe8c0, 5, 0.35], [3.6, 8.2, 3.4, 0xffe0b0, 5, 0.35]],
    res: [2.6, 1.8, 0], shots: { living: { p: [4.6, 0.8, 1.7], l: [0.8, 2.0, 0.8] }, kitchen: { p: [6.2, 0.7, 1.7], l: [10.0, 2.6, 1.0] }, rectv: { p: [7.2, 7.0, -0.2], l: [10.0, 7.9, -0.75] }, upper: { p: [2.2, 5.0, 3.0], l: [4.4, 6.5, 2.0] }, lower: { p: [6.1, 6.7, 0.3], l: [8.0, 9.0, -0.9] } } });
  // lights (the PSX point-light slots, only while you're inside the house): the living-room lamp is always left on; the others are on only when someone's home — an empty house at night is dim, not black
  for (const LY of LAYS) for (const [u, v, z, c, r, always] of LY.lights) CL.DAY?.addLight?.({ pos: () => LY.def.O ? V(LY.def.O.x + u, LY.def.O.y + v, LY.def.O.h + z) : null, col: new THREE.Color(c).multiplyScalar(1.1), r,
    k: () => INT.inside !== LY.def ? 0 : always === 1 ? 1 : (cur && C.bi[cur.id]?.home) ? 1 : always });
  // a resident (sometimes home): stands in the living room, yells, then bolts for the back of the house and is gone
  let resident = null;
  function dress(h) {
    const LY = layoutOf(h), def = LY.def, wallMat = LY.wallMat, LOOTS = LY.LOOTS; curLay = LY;
    const seed = h.id % 1000; wallMat.color?.setHex?.(PAINT[seed % PAINT.length]); if (wallMat.uniforms?.tint) wallMat.uniforms.tint.value.setHex(PAINT[seed % PAINT.length]);
    for (const L of LOOTS) L.c.id = `bi:${h.id}:${L.u}:${L.v}`;
    const [ox, oy] = h.n; def.out = { x: h.door[0] + ox * 0.9, y: h.door[1] + oy * 0.9, yaw: Math.atan2(oy, ox) };
    if (resident) { resident.parent?.remove(resident); resident = null; }
    const st = C.bi[h.id]; if (!st.visited && (seed * 7919) % 100 < 28) { st.home = true; resident = makePerson({ backpack: false, coat: [0x8a2a22, 0x2a4a6a, 0x5a5a3a][seed % 3] }); resident.position.copy(V(def.O.x + LY.res[0], def.O.y + LY.res[1], def.O.h + LY.res[2])); resident.rotation.y = Math.PI; def.g.add(resident); st.resT = 0; }
    st.visited = true; CL.save();
  }
  const stOf = (h) => (C.bi[h.id] ??= { open: false });
  // ---------- per-house doors (doortrans) + lock acts ----------
  for (const h of HOUSES) {
    const z = ground.at(h.door[0], h.door[1]);
    (window.__DOORQ ||= []).push({ x: h.door[0], y: h.door[1], z, name: 'House', title: 'BREAK-IN', type: 'wood', prompt: 'E — go inside', go: () => { dress(h); const LY = layoutOf(h); INT.swapIn(LY.def, LY.def.spawn); cur = h; }, when: () => stOf(h).open && !INT.inside });
    CL.addAct({ x: h.door[0], y: h.door[1], z, r: 1.7, when: () => !stOf(h).open && !INT.inside,
      label: () => { const n = SV.inv['Bobby Pin'] || 0; return `Locked house — E pick the lock (${n} Bobby Pin${n === 1 ? '' : 's'})${hasBar() ? ' · C force it with the crowbar (loud)' : ''}`; },
      keys: { KeyE: () => startPick(h), KeyC: () => { if (!hasBar()) { CL.pop('You need a Crowbar to force it', '#ff8060'); return; } force(h); } } });
  }
  let cur = null;
  const hasBar = () => Object.values(P.loadout || {}).includes('Crowbar') || (SV.wpn || []).some(w => w.n === 'Crowbar') || (SV.inv.Crowbar || 0) > 0;
  function unlock(h, loud) { const st = stOf(h); st.open = true; st.t = Date.now(); if (loud) { C.heat = Math.min(5, (C.heat || 0) + 0.7); CL.pop('CRACK — the door gives. Somebody heard that.', '#ff8060'); } else CL.pop('Click. The lock turns.', '#ffe2a0'); CL.save(); }
  function force(h) { unlock(h, true); }
  // ---------- lockpick minigame (Fallout bobby pin) ----------
  const cv = document.createElement('canvas'); cv.width = 360; cv.height = 300; cv.style.cssText = 'position:fixed;left:50%;top:48%;transform:translate(-50%,-50%);z-index:46;display:none;background:rgba(8,8,10,.86);border:1px solid #6a6a60';
  document.body.appendChild(cv); const g2 = cv.getContext('2d');
  const LP = { on: false, h: null, a: 90, sweet: 0, tol: 14, turn: 0, strain: 0, keys: new Set(), hold: null };
  function startPick(h) { if ((SV.inv['Bobby Pin'] || 0) <= 0) { CL.pop(hasBar() ? 'No Bobby Pins — C to force it with the crowbar' : 'No Bobby Pins (search desks, dressers, cabinets)', '#ff8060'); return; }
    const r = ((h.id * 2654435761) >>> 0) / 4294967296; Object.assign(LP, { on: true, h, a: 90, sweet: 15 + r * 150, tol: 9 + ((h.id >> 3) % 9), turn: 0, strain: 0, hold: [P.p.x, P.p.y] }); CL.panelOpen = true; cv.style.display = 'block'; }
  function stopPick() { LP.on = false; LP.keys.clear(); CL.panelOpen = false; cv.style.display = 'none'; }
  const LK = new Set(['KeyA', 'KeyD', 'ArrowLeft', 'ArrowRight', 'Space', 'KeyW', 'ArrowUp', 'Escape', 'KeyS', 'ArrowDown']);
  addEventListener('keydown', (e) => { if (!LP.on || !LK.has(e.code)) return; e.stopImmediatePropagation(); e.preventDefault(); if (e.code === 'Escape') { stopPick(); return; } LP.keys.add(e.code); }, true);
  addEventListener('keyup', (e) => { if (!LP.on || !LK.has(e.code)) return; e.stopImmediatePropagation(); LP.keys.delete(e.code); }, true);
  function pickTick(dt) {
    if (!LP.on) return; P.p.x = LP.hold[0]; P.p.y = LP.hold[1]; P.v = 0; const k = LP.keys;
    const turning = k.has('Space') || k.has('KeyW') || k.has('ArrowUp');
    if (!turning) { if (k.has('KeyA') || k.has('ArrowLeft')) LP.a = Math.min(180, LP.a + 70 * dt); if (k.has('KeyD') || k.has('ArrowRight')) LP.a = Math.max(0, LP.a - 70 * dt); }
    const off = Math.abs(LP.a - LP.sweet), lim = off <= LP.tol ? 90 : Math.max(0, 90 * (1 - (off - LP.tol) / 60));
    if (turning) { LP.turn = Math.min(lim, LP.turn + 120 * dt); if (LP.turn >= lim - 0.5 && lim < 90) LP.strain += dt * 1.3; } else { LP.turn = Math.max(0, LP.turn - 200 * dt); LP.strain = Math.max(0, LP.strain - dt * 0.5); }
    if (LP.turn >= 89.5) { const h = LP.h; stopPick(); unlock(h, false); return; }
    if (LP.strain >= 1) { SV.inv['Bobby Pin'] = Math.max(0, (SV.inv['Bobby Pin'] || 0) - 1); CL.pop(`*snap* — the pin broke (${SV.inv['Bobby Pin']} left)`, '#ff8060'); LP.strain = 0; LP.turn = 0; if (!SV.inv['Bobby Pin']) { stopPick(); return; } }
    // draw
    const g = g2; g.clearRect(0, 0, 360, 300); g.fillStyle = '#e8e4d8'; g.font = '16px Questrial, sans-serif'; g.textAlign = 'center'; g.fillText('PICK THE LOCK', 180, 24);
    g.font = '12px Questrial, sans-serif'; g.fillStyle = '#a8a498'; g.fillText('A / D move the pin · hold SPACE to turn · Esc', 180, 288); g.fillText(`Bobby Pins: ${SV.inv['Bobby Pin'] || 0}`, 180, 42);
    const cx = 180, cy = 165; g.save(); g.translate(cx, cy); g.fillStyle = '#7a6a3a'; g.beginPath(); g.arc(0, 0, 78, 0, 7); g.fill(); g.fillStyle = '#c8a850'; g.beginPath(); g.arc(0, 0, 64, 0, 7); g.fill();
    g.rotate(LP.turn * Math.PI / 180 + (LP.strain > 0 ? (Math.random() - 0.5) * 0.06 * LP.strain : 0)); g.fillStyle = '#3a3020'; g.fillRect(-6, -40, 12, 56); g.beginPath(); g.arc(0, -40, 12, 0, 7); g.fill(); g.restore();
    g.save(); g.translate(cx, cy); g.rotate(-(LP.a) * Math.PI / 180); g.strokeStyle = '#d8d8d0'; g.lineWidth = 3; g.beginPath(); g.moveTo(0, 0); g.lineTo(120, 0); g.lineTo(128, -6); g.stroke(); g.restore();
    g.strokeStyle = '#8a8a80'; g.lineWidth = 4; g.beginPath(); g.moveTo(cx - 10, cy + 6); g.lineTo(cx - 40, cy + 110); g.stroke();   // screwdriver
    if (LP.strain > 0.05) { g.fillStyle = `rgba(255,80,60,${Math.min(1, LP.strain)})`; g.fillRect(110, 250, 140 * LP.strain, 6); }
  }
  // ---------- resident + leaving ----------
  function insideTick(dt) {
    if (!cur || INT.inside !== curLay?.def) { cur = null; return; } const st = stOf(cur);
    if (resident && st.home) { st.resT = (st.resT || 0) + dt;
      if (st.resT > 0.8 && !st.yelled) { st.yelled = true; CL.pop('RESIDENT: "Get OUT of my house! I\'m calling the army!"', '#ff8060'); }
      if (st.resT > 2.2) { resident.position.x += dt * 3.2; resident.rotation.y = Math.PI / 2; if (st.resT > 4.2) { resident.parent?.remove(resident); resident = null; st.home = false; C.heat = Math.min(5, (C.heat || 0) + 1); SV.rep.civ = Math.max(-100, (SV.rep.civ || 0) - 2); CL.save(); } } }
  }
  // ---------- the fence (West Side Pawn) ----------
  const pawn = CL.biz?.fronts?.find(F => F.d.id === 'b_pawn');
  const hotList = () => Object.entries(SV.inv).filter(([n, k]) => k > 0 && ITEMS[n]?.hot);
  const cut = () => C.biz?.b_pawn?.owned ? 0.6 : 0.45;
  const quote = () => Math.floor(hotList().reduce((s, [n, k]) => s + ITEMS[n].$ * k, 0) * cut());
  function fence() { const L = hotList(); if (!L.length) { CL.pop('"Nothing hot on you, friend."', '#c8b080'); return 0; } const q = quote(); for (const [n] of L) delete SV.inv[n]; caps.add(q); C.fence.sold = (C.fence.sold || 0) + q; CL.save(); CL.pop(`Fenced ${L.reduce((s, [, k]) => s + k, 0)} hot items: +${fmt(q)} caps`, '#ffe2a0'); return q; }
  if (pawn) { const [fx, fy] = pawn.at(3.0, 1.4); CL.addAct({ x: fx, y: fy, z: pawn.z, r: 1.8, when: () => !INT.inside, label: () => hotList().length ? `E — fence hot goods (${hotList().reduce((s, [, k]) => s + k, 0)} items · ${fmt(quote())} caps)` : 'West Side Pawn — "Bring me something hot."', do: fence }); }
  return { HOUSES, LAYS, layoutOf, get lay() { return curLay || BUNG; }, get def() { return (curLay || BUNG).def; }, get LOOTS() { return (curLay || BUNG).LOOTS; }, LP, startPick, stopPick, unlock, fence, quote, hotList, dress, get cur() { return cur; },
    solve() { if (LP.on) { const h = LP.h; stopPick(); unlock(h, false); } },
    update(dt) { pickTick(dt); insideTick(dt); } };
}
