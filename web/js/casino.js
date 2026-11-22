// M12c EMERALD CASINO (user t389u "casino", t390u: it's closed now → real name). Prairieland Park's 2007 casino, on the Exhibition
// grounds west of the halls (north gate side). Exterior: low emerald-banded hall, canopy, half-dead neon sign, parking lot.
// Interior (Interiors pocket, RE/Silent-Hill mood): dark carpet, slot banks with flickering reels, blackjack + roulette tables,
// the Emerald Lounge bar, cashier cage; dead light panels, bodies slumped at the machines, blood on the carpet, chips everywhere.
// Doors: the standard RE door transition (doortrans.js) — never skippable. Lootables: till, bodies, bar fridge, cage desk.
import * as THREE from 'three';
import { Kit, mat, basic, signTex, ctex, rng } from './kit3.js';
import { corpse } from './carnage.js';
export const CASINO = { x0: -1242, x1: -1182, y0: -1734, y1: -1694, door: { x: -1212, y: -1693.3 } };
const carpetTex = () => ctex(128, 128, (g, w, h) => { g.fillStyle = '#1c4232'; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { const x = i * 32 + 16, y = j * 32 + 16; g.strokeStyle = (i + j) % 2 ? '#6a4a1a' : '#5a1218'; g.lineWidth = 3; g.beginPath(); g.moveTo(x, y - 11); g.lineTo(x + 11, y); g.lineTo(x, y + 11); g.lineTo(x - 11, y); g.closePath(); g.stroke();
    g.fillStyle = '#7a5a20'; g.fillRect(x - 2, y - 2, 4, 4); }
  for (let i = 0; i < 900; i++) { g.fillStyle = `rgba(${Math.random() < 0.5 ? '0,0,0' : '60,50,30'},${Math.random() * 0.35})`; g.fillRect(Math.random() * w, Math.random() * h, 1 + Math.random() * 2, 1 + Math.random() * 2); }
  for (let i = 0; i < 5; i++) { g.fillStyle = 'rgba(20,10,4,0.35)'; g.beginPath(); g.ellipse(Math.random() * w, Math.random() * h, 6 + Math.random() * 14, 4 + Math.random() * 8, Math.random() * 3, 0, 6.283); g.fill(); } });
const wallTex = () => ctex(128, 128, (g, w, h) => { g.fillStyle = '#245440'; g.fillRect(0, 0, w, h); g.fillStyle = '#2e624a';
  for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { g.beginPath(); g.ellipse(i * 32 + 16, j * 32 + 16, 6, 11, 0, 0, 6.283); g.fill(); }
  g.fillStyle = '#3a2a18'; g.fillRect(0, 100, w, 28); g.fillStyle = '#5a4424'; g.fillRect(0, 98, w, 3);
  for (let i = 0; i < 700; i++) { g.fillStyle = `rgba(0,0,0,${Math.random() * 0.3})`; g.fillRect(Math.random() * w, Math.random() * h, 1, 1 + Math.random() * 6); }
  for (let i = 0; i < 6; i++) { g.fillStyle = 'rgba(30,20,10,0.4)'; g.fillRect(Math.random() * w, 0, 2 + Math.random() * 3, h); } });
const reelTex = () => ctex(128, 64, (g, w, h) => { g.fillStyle = '#0a0a0a'; g.fillRect(0, 0, w, h); const S = ['7', 'BAR', '🍒', '7', '$'];
  for (let k = 0; k < 3; k++) { g.fillStyle = '#e8e4d8'; g.fillRect(8 + k * 40, 10, 32, 44); g.fillStyle = k === 1 ? '#c81e14' : '#1a1a1a'; g.font = 'bold 22px Questrial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(S[(k * 2 + 1) % S.length].replace('🍒', '◆'), 24 + k * 40, 32); }
  g.fillStyle = '#d8b020'; g.fillRect(0, 0, w, 4); g.fillRect(0, h - 4, w, 4); }, false);
export function buildCasino({ scene, ground, T, col, INT, MS }) {
  const K = new Kit({ col, ground, name: 'casino' }), C = CASINO, gz = (x, y) => ground.at(x, y), rnd = rng(1985);
  const cx = (C.x0 + C.x1) / 2, cy = (C.y0 + C.y1) / 2, zMin = Math.min(gz(C.x0, C.y0), gz(C.x1, C.y1), gz(C.x0, C.y1), gz(C.x1, C.y0)) - 0.3, z = Math.max(zMin, Math.min(gz(C.x0, C.y1), gz(C.x1, C.y1)) - 0.08), Wd = C.x1 - C.x0, Dp = C.y1 - C.y0;
  const body = mat({ map: T.concrete, tint: 0xb8b4a8 }), em = mat({ map: T.steel, tint: 0x1e6a46 }), roof = mat({ map: T.steel, tint: 0x6a6a66 }), dark = mat(0x161616), gold = mat(0xb08a30), glass = mat({ tint: 0x1a2a2a });
  // ---------- exterior ----------
  // m18: the hall now sits at front grade -> a dark stone foundation skirt down to the low (south) corners so the back never floats
  if (z - zMin > 0.05) K.box(cx, cy, zMin, Wd + 0.36, Dp + 0.36, z - zMin + 0.06, mat({ map: T.concrete, tint: 0x5e5a54 }), { c: true });
  K.box(cx, cy, z, Wd, Dp, 8, body, { c: true, rep: 4 }); K.box(cx, cy, z + 8, Wd + 0.8, Dp + 0.8, 0.5, roof, { top: true });
  K.box(cx, C.y1 + 0.06, z + 5.2, Wd, 0.12, 2.6, em); K.box(cx, C.y0 - 0.06, z + 5.2, Wd, 0.12, 2.6, em); K.box(C.x0 - 0.06, cy, z + 5.2, 0.12, Dp, 2.6, em); K.box(C.x1 + 0.06, cy, z + 5.2, 0.12, Dp, 2.6, em);
  for (let x = C.x0 + 4; x < C.x1 - 2; x += 8) K.box(x, C.y1 + 0.2, z, 0.6, 0.4, 5.2, em);   // emerald pilasters
  const dx = C.door.x, dy = C.y1; K.box(dx, dy + 0.05, z, 6, 0.1, 3.2, glass); K.box(dx, dy + 0.12, z + 3.2, 6.4, 0.2, 0.3, gold);
  K.box(dx, dy + 3.2, z + 4.3, 14, 6.4, 0.45, em, { top: true }); for (const s of [-1, 1]) K.cyl(dx + s * 6.4, dy + 6, z, 0.22, 4.3, gold, { c: true });   // canopy
    // parking lot (asphalt slab + stalls), between the casino and the north fence
  // m18: terrain-following lot mesh (2 m grid, 0.12 m over ground.at) replaces the flat slab that the rising ground buried
  { const g = new THREE.PlaneGeometry(66, 40, 33, 20), P = g.attributes.position, U = g.attributes.uv;
    for (let i = 0; i < P.count; i++) { const wx = cx + P.getX(i), wy = C.y1 + 20 + P.getY(i); P.setXYZ(i, wx, gz(wx, wy) + 0.12, -wy); U.setXY(i, wx / 4, wy / 4); }
    g.computeVertexNormals(); const lm = mat({ map: T.asphalt, tint: 0xa8a8a8 }); lm.polygonOffset = true; lm.polygonOffsetFactor = -2; lm.polygonOffsetUnits = -2; lm.side = THREE.DoubleSide;
    const lot = new THREE.Mesh(g, lm); lot.name = 'casinoLot'; scene.add(lot); }
  const paint = mat(0xd8d4c0); for (let x = C.x0 - 2; x <= C.x1 + 2; x += 3) { if (Math.abs(x - dx) < 9) continue; K.box(x, C.y1 + 14, gz(x, C.y1 + 14) + 0.14, 0.12, 5, 0.01, paint); K.box(x, C.y1 + 32, gz(x, C.y1 + 32) + 0.14, 0.12, 5, 0.01, paint); }
  // ---------- polish: exterior detail (entry tower, tinted window band, roof plant, fire exits, dock, planters, bollards, lot lights, pylon) ----------
  K.box(dx, dy - 5, z, 20, 10, 11.5, body, { c: true, rep: 3 }); K.box(dx, dy + 0.07, z + 11.05, 20, 0.14, 0.3, gold); K.box(dx, dy - 5, z + 11.5, 20.6, 10.6, 0.4, em, { top: true });   // taller entry block
  for (let x = C.x0 + 1.5; x < C.x1 - 1.5; x += 8) { if (Math.abs(x + 2.5 - dx) < 11) continue; K.box(x + 2.5, C.y1 + 0.08, z + 1.1, 6.2, 0.1, 1.5, glass); K.box(x + 2.5, C.y1 + 0.14, z + 1.0, 6.4, 0.18, 0.1, gold); }   // tinted window band between the pilasters
  for (const [x, y, w, d, h] of [[C.x0 + 8, cy - 6, 5, 3.5, 1.8], [C.x0 + 18, cy + 4, 3, 3, 1.4], [C.x1 - 10, cy - 8, 6, 4, 2.0], [C.x1 - 20, cy + 6, 3.5, 2.5, 1.2]]) { K.box(x, y, z + 8.5, w, d, h, roof, { top: true }); K.box(x, y, z + 8.5 + h, w * 0.4, d * 0.4, 0.5, dark); }   // rooftop units
  for (const x of [C.x0, C.x1]) for (const y of [cy - 8, cy + 9]) { K.box(x + (x === C.x0 ? -0.08 : 0.08), y, z, 0.12, 1.2, 2.3, dark); K.box(x + (x === C.x0 ? -0.5 : 0.5), y, z, 1.0, 1.8, 0.15, body, { top: true }); }   // steel fire exits + stoops
  K.box(cx + 12, C.y0 - 0.08, z, 4, 0.14, 3.6, mat({ map: T.steel, tint: 0x7a7a76 })); K.box(cx + 12, C.y0 - 2, z, 6, 4, 1.2, body, { c: true, top: true });   // south loading dock
  const plant = mat(0x3a4a2a), soil = mat({ map: T.concrete, tint: 0x8a8478 });
  for (const s of [-1, 1]) { K.box(dx + s * 8.6, dy + 1.4, z, 2.4, 1.4, 0.8, soil, { c: true, top: true }); for (let k = 0; k < 3; k++) K.cyl(dx + s * 8.6 + (k - 1) * 0.7, dy + 1.4, z + 0.8, 0.32, 0.5 + rnd() * 0.3, plant); }   // planters (skateable ledges)
  for (let x = dx - 13; x <= dx + 13; x += 2.2) { if (Math.abs(x - dx) < 3.5) continue; K.cyl(x, dy + 7.4, gz(x, dy + 7.4), 0.14, 0.9, gold, { c: true }); }   // bollards along the drop-off
  const pole = mat(0x3a3a3e); for (const [x, y] of [[cx - 22, C.y1 + 23], [cx - 11, C.y1 + 23], [cx + 22, C.y1 + 23]]) { const zp = gz(x, y); K.cyl(x, y, zp, 0.12, 8, pole, { c: true }); K.box(x, y, zp + 8, 1.4, 0.4, 0.2, pole); (window.__LAMPQ ||= []).push([x, y, 0]); }   // lot lights (ground pools at night)
  const zpy = gz(C.x0 - 6, C.y1 + 38); K.box(C.x0 - 6, C.y1 + 38, zpy, 0.5, 0.5, 6, pole, { c: true }); K.box(C.x0 - 6, C.y1 + 38, zpy + 6, 5.2, 0.6, 2.2, em);   // road pylon (face added below)
  // ---------- m16: it still read as a box up close -> stone base band, reveal lines, parapet coping, lit poster boxes, lot islands, door clutter ----------
  { const stone = mat({ map: T.concrete, tint: 0x5e5a54 }), cap = mat({ map: T.concrete, tint: 0xd8d4c8 });
    const band = (x, y, w, d) => K.box(x, y, z, w, d, 1.0, stone);
    { const l = (dx - 4) - (C.x0 - 0.15), r = (C.x1 + 0.15) - (dx + 4); band(C.x0 - 0.15 + l / 2, C.y1 + 0.16, l, 0.3); band(dx + 4 + r / 2, C.y1 + 0.16, r, 0.3); }   // front plinth, gap at the doors
    band(cx, C.y0 - 0.16, Wd + 0.3, 0.3); band(C.x0 - 0.16, cy, 0.3, Dp + 0.3); band(C.x1 + 0.16, cy, 0.3, Dp + 0.3);   // dark stone (m18: was swallowed by the comment above) plinth
    for (const h of [2.6, 3.9]) { K.box(cx, C.y0 - 0.09, z + h, Wd, 0.06, 0.08, stone); K.box(C.x0 - 0.09, cy, z + h, 0.06, Dp, 0.08, stone); K.box(C.x1 + 0.09, cy, z + h, 0.06, Dp, 0.08, stone); }   // panel reveals (sides/back)
    for (let x = C.x0 + 6; x < C.x1 - 3; x += 12) { K.box(x, C.y0 - 0.12, z + 1, 0.4, 0.2, 4.2, stone); K.box(C.x0 - 0.12, Math.min(C.y1 - 2, C.y0 + (x - C.x0) * Dp / Wd), z + 1, 0.2, 0.4, 4.2, stone); }   // back/side pilasters
    K.box(cx, C.y1 + 0.42, z + 8.0, Wd + 1.0, 0.25, 0.35, cap); K.box(cx, C.y0 - 0.42, z + 8.0, Wd + 1.0, 0.25, 0.35, cap); K.box(C.x0 - 0.42, cy, z + 8.0, 0.25, Dp + 1.0, 0.35, cap); K.box(C.x1 + 0.42, cy, z + 8.0, 0.25, Dp + 1.0, 0.35, cap);   // parapet coping
    for (const s of [-1, 1]) { const ix = dx + s * 22; const gi = gz(ix, C.y1 + 20); K.box(ix, C.y1 + 20, gi - 0.15, 3, 14, 0.45, cap, { c: true, top: true }); K.box(ix, C.y1 + 20, gi + 0.3, 2.4, 13.4, 0.04, mat({ map: T.grass_dormant, tint: 0x9a9a80 })); }   // lot curb islands (skateable kerbs)
    for (const s of [-1, 1]) { K.box(dx + s * 4.6, dy + 1.2, z, 0.5, 0.5, 1.0, mat({ map: T.steel, tint: 0x4a4a48 }), { c: true }); }   // ash urns
    K.box(dx + 11.5, dy + 0.4, z, 0.5, 0.45, 1.1, mat(0x2a4a8a), { c: true }); K.box(dx + 12.3, dy + 0.4, z, 0.5, 0.45, 1.1, mat(0xb0281e), { c: true });   // newspaper boxes
    K.box(dx - 11.5, dy + 0.25, z + 1.0, 0.7, 0.35, 1.1, mat({ map: T.steel, tint: 0x8a8e90 })); }   // payphone
  // ---------- m17: break up the 60 m front: corner tower bays, raised parapet segments, entry vestibule, more lot lamps ----------
  { const sand = mat({ map: T.concrete, tint: 0xc8b898 }), sandD = mat({ map: T.concrete, tint: 0x9a8c72 }), steelD = mat({ map: T.steel, tint: 0x3a3e3e });
    for (const bx of [C.x0 + 4, C.x1 - 4]) { K.box(bx, C.y1 + 0.4, z, 7, 0.8, 10.4, sand, { c: true }); K.box(bx, C.y1 + 0.45, z + 10.4, 7.6, 1.0, 0.45, em, { top: true });   // corner tower bays (taller than the parapet)
      for (const k of [-1, 1]) K.box(bx + k * 2.2, C.y1 + 0.84, z + 1.2, 0.5, 0.1, 8.4, sandD);   // vertical reveals
      K.box(bx, C.y1 + 0.84, z + 6.0, 3.2, 0.08, 2.6, glass); K.box(bx, C.y1 + 0.86, z + 5.9, 3.5, 0.1, 0.12, gold); }   // tall slot window + gold sill
    for (const px of [C.x0 + 15, C.x1 - 15]) { K.box(px, C.y1 + 0.2, z + 8.0, 9, 0.4, 1.3, sand); K.box(px, C.y1 + 0.25, z + 9.3, 9.4, 0.6, 0.2, gold); }
    // entry vestibule: steel-framed glass sides + roof under the canopy, open front (the door animation still plays at the inner doors)
    for (const s of [-1, 1]) { K.box(dx + s * 3.2, dy + 1.5, z, 0.12, 3.0, 3.1, glass, { c: true }); K.box(dx + s * 3.2, dy + 1.5, z + 3.1, 0.2, 3.1, 0.2, steelD); K.box(dx + s * 3.2, dy + 3.0, z, 0.2, 0.2, 3.3, steelD); }
    K.box(dx, dy + 1.5, z + 3.3, 6.6, 3.1, 0.18, steelD); K.box(dx, dy + 3.05, z + 3.0, 6.6, 0.15, 0.3, gold);
    const pole2 = mat(0x3a3a3e); for (const [x, y] of [[cx - 30, C.y1 + 8], [cx + 30, C.y1 + 8], [cx - 30, C.y1 + 34], [cx + 30, C.y1 + 34]]) { const zp = gz(x, y); K.cyl(x, y, zp, 0.12, 8, pole2, { c: true }); K.box(x, y, zp + 8, 1.4, 0.4, 0.2, pole2); K.box(x, y, zp + 7.85, 0.7, 0.35, 0.12, mat(0xffd890)); (window.__LAMPQ ||= []).push([x, y, 0]); } }
  // m18: facade wash at night: ground uplight cans + additive warm light cones on the front (opacity follows the night factor)
  const WASH = [[C.x0 + 4, 0.9, 0, 10], [C.x1 - 4, 0.9, 0, 10], [C.x0 + 14, 0.3, 0, 8], [C.x1 - 14, 0.3, 0, 8], [C.x0 + 24.5, 0.3, 0, 8], [C.x1 - 24.5, 0.3, 0, 8], [dx - 6.5, 0.12, 4.6, 7], [dx + 6.5, 0.12, 4.6, 7]];
  for (const [x, o, z0] of WASH) if (!z0) { K.box(x, C.y1 + o + 0.5, gz(x, C.y1 + o + 0.5), 0.5, 0.4, 0.3, dark, { c: true }); K.box(x, C.y1 + o + 0.32, gz(x, C.y1 + o + 0.5) + 0.3, 0.42, 0.04, 0.06, mat(0xfff0c0)); }
  K.build(scene);
  { // m19: WALL-WASH (not shafts): one continuous additive overlay per wall face, soft scallop over each uplight can that never drops to 0 between them, fading upward
    const wt = ctex(128, 128, (g, w, h) => { const im = g.createImageData(w, h), d = im.data;
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const u = x / (w - 1) - 0.5, v = y / (h - 1), up = Math.pow(v, 1.25), sc = 0.5 + 0.5 * Math.exp(-Math.pow(u / 0.24, 2)) * (0.6 + 0.4 * v), k = Math.min(1, up * sc * 1.15), o = (y * w + x) * 4;
        d[o] = 255; d[o + 1] = 205; d[o + 2] = 140; d[o + 3] = Math.round(255 * k); }   // v = 1 at the bottom row (canvas y grows down -> flipY puts it at the base)
      g.putImageData(im, 0, 0); }, true);
    const wm = new THREE.MeshBasicMaterial({ map: wt, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0, fog: false, side: THREE.DoubleSide });
    const face = (x0, x1, yy, zb, hh, n) => { const g = new THREE.PlaneGeometry(x1 - x0, hh), U = g.attributes.uv; for (let i = 0; i < U.count; i++) U.setX(i, U.getX(i) * n); const m = new THREE.Mesh(g, wm); m.position.set((x0 + x1) / 2, zb + hh / 2, -yy); m.rotation.y = Math.PI; m.renderOrder = 3; scene.add(m); };
    face(C.x0 + 7.5, dx - 10, C.y1 + 0.3, z, 8, 1); face(dx + 10, C.x1 - 7.5, C.y1 + 0.3, z, 8, 1);   // wings (posters / window band sit under the wash)
    face(dx - 10, dx + 10, dy + 0.14, z, 4.3, 2); face(dx - 10, dx + 10, dy + 0.14, z + 4.75, 6.75, 2);   // entry block below + above the canopy
    for (const bx of [C.x0 + 4, C.x1 - 4]) face(bx - 3.5, bx + 3.5, C.y1 + 0.9, z, 10.4, 1);   // corner tower bays
    const D = window.__DAY; const upd = () => { const n = window.__DAY ? window.__DAY.n : 0; wm.opacity = 0.5 * Math.max(0, (n - 0.25) / 0.75); }; for (const c of scene.children) if (c.material === wm) c.onBeforeRender = upd;   // per-frame (all wash cones share wm)
    if (D?.addLight) for (const [x, o] of WASH.filter(w => !w[2]).slice(0, 4)) D.addLight({ pos: new THREE.Vector3(x, gz(x, C.y1 + 3) + 2.5, -(C.y1 + 3)), col: new THREE.Color(1.6, 1.1, 0.6), r: 9, pri: 0.6, k: () => D.n }); }
  // the sign: EMERALD CASINO, green neon, a couple of letters dead and one buzzing
  const letters = 'EMERALD CASINO'.split(''), signG = new THREE.Group(), lm = []; signG.position.set(dx + 13, z + 9.6, -(C.y1 + 0.5)); signG.rotation.y = Math.PI; scene.add(signG);
  letters.forEach((ch, i) => { if (ch === ' ') return; const t = signTex(64, 96, null, [{ t: ch, size: 80, color: '#7affb0', glow: '#2aff80', blur: 14 }], { grime: 20 }); const m = new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false, fog: true, color: [3, 9].includes(i) ? 0x1a3a26 : 0xffffff });
    const p = new THREE.Mesh(new THREE.PlaneGeometry(1.7, 2.6), m); p.position.x = i * 2; signG.add(p); lm.push({ m, i, dead: [3, 9].includes(i), buzz: i === 12 }); });
  { const s = signTex(512, 96, '#0a0a0a', [{ t: 'PRAIRIELAND PARK · OPEN 24 HRS', size: 40, color: '#d8b020' }], { border: '#d8b020' }); const p = new THREE.Mesh(new THREE.PlaneGeometry(7, 1.3), new THREE.MeshBasicMaterial({ map: s, fog: true })); p.position.set(dx, z + 4.9, -(dy + 6.42)); p.rotation.y = Math.PI; scene.add(p); }
  { const s2 = signTex(512, 220, '#0c2a1c', [{ t: 'EMERALD', size: 92, color: '#7affb0', glow: '#2aff80' }, { t: 'SLOTS · TABLES · LOUNGE', size: 36, color: '#d8b020' }], { border: '#d8b020', grime: 30 }); for (const sd of [1, -1]) { const p2 = new THREE.Mesh(new THREE.PlaneGeometry(5.0, 2.1), new THREE.MeshBasicMaterial({ map: s2, fog: true })); p2.position.set(C.x0 - 6, z + 7.1, -(C.y1 + 38 + sd * 0.32)); p2.rotation.y = sd > 0 ? Math.PI : 0; scene.add(p2); } }
  { const P = [['777 SLOTS', '#7affb0', '#0c2a1c'], ["TEXAS HOLD'EM", '#f0d070', '#2a0c0c'], ['BLACKJACK', '#ffffff', '#101418'], ['EMERALD LOUNGE', '#d8b020', '#0c2a1c']];
    P.forEach(([t, fg, bg], i) => { const tx = signTex(256, 128, bg, [{ t, size: t.length > 10 ? 30 : 40, color: fg, glow: fg, blur: 6 }], { border: '#b08a30', grime: 24 });
      const x = dx + (i < 2 ? -1 : 1) * (12.5 + (i % 2) * 7.2); const p = new THREE.Mesh(new THREE.PlaneGeometry(3.0, 1.6), new THREE.MeshBasicMaterial({ map: tx, fog: true })); p.position.set(x, z + 3.5, -(C.y1 + 0.24)); p.rotation.y = Math.PI; scene.add(p);
      const fr = new THREE.Mesh(new THREE.BoxGeometry(3.3, 1.9, 0.12), new THREE.MeshLambertMaterial({ color: 0x2a2416 })); fr.position.set(x, z + 3.5, -(C.y1 + 0.17)); scene.add(fr); }); }   // m16: lit poster boxes between the pilasters
  const lampM = new THREE.MeshBasicMaterial({ color: 0xffe0a0 }); for (const s of [-4, 0, 4]) { const b = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.06, 0.6), lampM); b.position.set(dx + s, z + 4.05, -(dy + 3.2)); scene.add(b); }
  // ---------- interior ----------
  let flick = [], reels = [], wheel = null, t = 0;
  const def = INT.add({ doorType: 'glass', id: 'emerald', name: 'EMERALD CASINO', sub: 'PRAIRIELAND PARK', size: [48, 32], door: { x: C.door.x, y: C.door.y + 0.9, z: z + 0.32 }, out: { x: C.door.x, y: C.door.y + 3.2, yaw: Math.PI / 2, z: z + 0.32 },
    build(K2, d) {
      const H = 4.4, carpet = carpetTex(), wallT = wallTex(); carpet.wrapS = carpet.wrapT = wallT.wrapS = wallT.wrapT = THREE.RepeatWrapping; carpet.colorSpace = wallT.colorSpace = THREE.NoColorSpace;   // game textures are NoColorSpace (sRGB decode crushed the room to black)
      { const fl = K2.floor(0, 0, 48, 32, 0, K2.mat({ map: carpet, tint: 0xb8b0a0 }), 2.2); const g2 = new THREE.PlaneGeometry(48, 32, 48, 32).rotateX(-Math.PI / 2), uv = g2.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 48 / 2.2, uv.getY(i) * 32 / 2.2); fl.geometry.dispose(); fl.geometry = g2; }   // subdivided: the warm pools need vertices
      { const live = () => INT.inside === d, D = window.__DAY; if (D?.addLight) for (const [u, v, r, c, f] of [[9, 7.3, 9, [2.2, 1.5, 0.8], 0], [32, 7.3, 9, [2.2, 1.5, 0.8], 1], [16, 21, 10, [2.4, 1.8, 1.0], 0], [36, 21, 8, [2.0, 1.6, 0.9], 0], [38, 28, 9, [2.4, 1.3, 0.6], 0], [5, 27, 7, [1.8, 1.7, 1.3], 0], [24, 3, 9, [1.6, 1.3, 0.9], 1], [44, 14, 8, [1.2, 1.4, 1.2], 1]]) {
          const ph = u * 1.7; D.addLight({ pos: K2.P(u, v, 3.6), col: new THREE.Color(...c), r, pri: 0.04, k: () => !live() ? 0 : !f ? 1 : (Math.sin(t * 9 + ph) + Math.sin(t * 2.3 + ph) > -0.9 ? 1 : 0.15) }); } }   // RE-style warm pools over the tables, slots, bar and cage; three flicker
 K2.ceil(0, 0, 48, 32, H, K2.mat({ map: T.concrete, tint: 0x6a6458 }), 4);
      const wm = K2.mat({ map: wallT, tint: 0xb0aca0 }); K2.wall(0, 0, 48, 0, H, wm, { rep: 2.2 }); K2.wall(0, 32, 48, 32, H, wm, { rep: 2.2 }); K2.wall(0, 0, 0, 32, H, wm, { rep: 2.2 }); K2.wall(48, 0, 48, 32, H, wm, { rep: 2.2 });
      // ceiling light panels: most dead, a few flickering, one steady over the cage
      for (let i = 0; i < 6; i++) for (let j = 0; j < 4; j++) { const st = rnd(), m = new THREE.MeshBasicMaterial({ color: st < 0.55 ? 0x1a1a16 : 0xd8d0a8 }); const p = K2.box(4 + i * 8, 4 + j * 8, H - 0.06, 2.4, 1.2, 0.05, m); if (st >= 0.55 && st < 0.85) flick.push({ m, ph: rnd() * 10, sp: 3 + rnd() * 9 }); }
      for (const [u, v] of [[12, 16], [24, 16], [36, 16]]) { K2.box(u, v, 0, 0.9, 0.9, H, K2.mat({ map: wallT, tint: 0x7a7a7a }), { c: true }); K2.box(u, v + 0.46, 0.6, 0.7, 0.02, 2.2, K2.mat(0x6a7476)); }   // pillars with fogged mirrors
      // slot banks: 4 back-to-back rows of 8, reels flicker
      const cab = K2.mat({ map: T.steel, tint: 0x5a1a1e }), cab2 = K2.mat({ map: T.steel, tint: 0x2a2a3a }), stool = K2.mat(0x3a0e10), rt = reelTex();
      for (const [u0, v] of [[5, 6.5], [5, 8.1], [28, 6.5], [28, 8.1]]) { const face = v < 7.3 ? -1 : 1;
        for (let k = 0; k < 8; k++) { const u = u0 + k * 0.95; K2.box(u, v, 0, 0.8, 0.7, 1.55, (k + Math.floor(v)) % 3 ? cab : cab2, { c: 'solid' }); K2.box(u, v + face * 0.2, 1.55, 0.8, 0.3, 0.35, K2.mat(0x0a0a0a));
          const sm = new THREE.MeshBasicMaterial({ map: rt, color: rnd() < 0.3 ? 0x101010 : 0xffffff }); const sc = K2.plane(u, v + face * 0.355, 1.15, 0.6, 0.32, sm, face > 0 ? Math.PI : 0); reels.push({ m: sm, ph: rnd() * 6, dead: sm.color.r < 0.5 });
          const tp = new THREE.MeshBasicMaterial({ color: [0xff3030, 0xffc030, 0x30ff80][k % 3] }); K2.box(u, v, 1.9, 0.5, 0.5, 0.18, tp); if (rnd() < 0.5) flick.push({ m: tp, ph: rnd() * 10, sp: 1 + rnd() * 3 });
          if (rnd() < 0.7) { const tip = rnd() < 0.3; K2.cyl(u + (rnd() - 0.5) * 0.2, v + face * (tip ? 1.2 : 0.75), 0, 0.2, tip ? 0.12 : 0.62, stool); } } }
      // blackjack (half-round felt) ×3 and roulette with a slowly turning wheel
      const felt = K2.mat(0x0e4a26), rail = K2.mat(0x3a1e10), chipC = [0xd8d4c8, 0xc81e14, 0x1e3ac8, 0x1a1a1a, 0x1e8a3a];
      for (const u of [8, 16, 24]) { K2.cyl(u, 21, 0, 1.6, 0.85, rail, { c: true }); K2.cyl(u, 21, 0.85, 1.5, 0.04, felt); K2.box(u, 22.4, 0, 3.2, 0.6, 0.85, rail, { c: 'solid' });
        for (let i = 0; i < 9; i++) K2.cyl(u + (rnd() - 0.5) * 2.2, 20.6 + (rnd() - 0.5) * 1.6, 0.89 * (rnd() < 0.7 ? 1 : 0), 0.035, 0.012 + rnd() * 0.05, K2.mat(chipC[i % 5])); }
      K2.box(36, 21, 0, 5.2, 2.2, 0.85, rail, { c: 'solid', top: true }); K2.box(36, 21, 0.85, 5, 2, 0.03, felt);
      { const wg = new THREE.Group(); const w0 = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.6, 0.12, 24), new THREE.MeshBasicMaterial({ color: 0x3a2412 })); wg.add(w0);
        const ring = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.45, 0.13, 24), new THREE.MeshBasicMaterial({ map: ctex(128, 128, (g) => { for (let k = 0; k < 37; k++) { g.fillStyle = k === 0 ? '#1e8a3a' : k % 2 ? '#a81410' : '#141414'; g.beginPath(); g.moveTo(64, 64); g.arc(64, 64, 64, k / 37 * 6.283, (k + 1) / 37 * 6.283); g.fill(); } }, false) })); wg.add(ring);
        K2.add(wg, 34.2, 21, 0.94); wheel = wg; }
      // the Emerald Lounge bar along the back wall
      const barT = K2.mat({ map: T.board, tint: 0x4a2a1a }), brass = K2.mat(0xa8822a);
      K2.box(38, 28.6, 0, 16, 0.9, 1.1, barT, { c: 'solid', top: true }); K2.box(38, 28.6, 1.1, 16.2, 1.1, 0.06, K2.mat(0x1a1210)); K2.box(38, 28.05, 0.12, 16, 0.06, 0.06, brass);
      K2.box(38, 31.6, 0, 16, 0.6, 2.4, barT, { c: 'solid' }); for (const sh of [1.2, 1.7, 2.2]) K2.box(38, 31.4, sh, 15.6, 0.3, 0.04, K2.mat(0x2a1a12));
      for (let i = 0; i < 70; i++) { if (rnd() < 0.25) continue; const c = [0x2a5a2a, 0x5a3a12, 0x8a8a7a, 0x3a1a0a, 0x6a2a1a][i % 5]; K2.cyl(30.5 + (i % 35) * 0.43, 31.4, i < 35 ? 1.24 : 1.74, 0.04, 0.28, K2.mat(c)); }
      for (let i = 0; i < 9; i++) { const tip = rnd() < 0.3, u = 31 + i * 1.7; K2.cyl(u, 27.4, 0, tip ? 0.22 : 0.18, tip ? 0.1 : 0.75, stool); }
      { const s = signTex(512, 96, null, [{ t: 'EMERALD LOUNGE', size: 60, color: '#7affb0', glow: '#2aff80' }], { grime: 30 }); const m = new THREE.MeshBasicMaterial({ map: s, transparent: true, depthWrite: false }); K2.plane(38, 31.88, 3.2, 6, 1.1, m, 0); flick.push({ m, ph: 2, sp: 0.7, keep: 0.6 }); }
      // cashier cage: counter + bars, the till, a desk in the back
      K2.box(5, 26.5, 0, 8, 0.6, 1.1, barT, { c: 'solid', top: true }); for (let u = 1.2; u < 9; u += 0.3) K2.cyl(u, 26.5, 1.1, 0.015, 2.0, brass); K2.box(5, 26.5, 3.1, 8, 0.1, 0.1, brass); K2.wall(9, 26.2, 9, 32, H, K2.mat({ map: wallT, tint: 0x6a6a6a }));
      { const s = signTex(256, 64, '#0a0a0a', [{ t: 'CASHIER', size: 40, color: '#d8b020' }], { grime: 40 }); K2.plane(5, 26.18, 3.5, 2.4, 0.6, new THREE.MeshBasicMaterial({ map: s }), 0); }
      K2.box(3, 30, 0, 2.2, 1, 0.78, K2.mat({ map: T.board, tint: 0x5a4a3a }), { c: 'solid', top: true });
      // the dead: slumped at the machines and by the bar, blood on the carpet
      const [cg, kg] = corpse(1), [cg3, kg3] = corpse(3), cm = K2.mat(0x2c3238), sk = K2.mat(0x7a6a5a);
      const bodies = [[7, 5.4, 0.3, 1], [31, 9.5, 2.6, 3], [36, 26.6, 1.2, 1], [18, 20, 4.0, 1]];
      for (const [u, v, a, p] of bodies) { const g1 = new THREE.Mesh(p === 3 ? cg3 : cg, cm), g2 = new THREE.Mesh(p === 3 ? kg3 : kg, sk); const gg = new THREE.Group(); gg.add(g1, g2); K2.add(gg, u, v, 0.01, a);
        window.__LOOTQ?.push({ kind: 'body', x: d.O.x + u, y: d.O.y + v, z: d.O.h, name: 'Body' }); }
      const bt = ctex(64, 64, (g) => { g.fillStyle = '#fff'; g.beginPath(); g.ellipse(32, 32, 20, 14, 0.4, 0, 6.283); g.fill(); for (let i = 0; i < 20; i++) { const a = Math.random() * 6.283, r = 16 + Math.random() * 14; g.beginPath(); g.arc(32 + Math.cos(a) * r, 32 + Math.sin(a) * r, 1 + Math.random() * 3, 0, 6.283); g.fill(); } }, false);
      const bm = new THREE.MeshBasicMaterial({ map: bt, color: 0x4a0404, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 });
      for (const [u, v, s] of [[7, 5, 2.2], [31.4, 10, 1.8], [36, 26.2, 2.4], [18, 20.2, 1.6], [24, 12, 1.2], [44, 4, 1.4], [14, 27, 1.1], [27, 2.5, 1.5]]) { const p = new THREE.Mesh(new THREE.PlaneGeometry(s, s * 0.8).rotateX(-Math.PI / 2), bm); K2.add(p, u, v, 0.02, rnd() * 6); }
      for (let i = 0; i < 60; i++) K2.cyl(4 + rnd() * 40, 3 + rnd() * 26, 0, 0.035, 0.012, K2.mat(chipC[i % 5]));   // spilled chips
      // loot
      window.__LOOTQ?.push({ kind: 'till', x: d.O.x + 5, y: d.O.y + 27.3, z: d.O.h, name: 'Cashier till' }, { kind: 'fridge', x: d.O.x + 44, y: d.O.y + 30.8, z: d.O.h, name: 'Bar fridge' }, { kind: 'desk', x: d.O.x + 3, y: d.O.y + 30, z: d.O.h, name: 'Cage desk' });
      return { spawn: [24, 2.2, Math.PI / 2], exits: [{ u: 24, v: 0.9, label: 'EXIT', sub: 'TO PRAIRIELAND PARK' }], ceilZ: d.O.h + H };
    },
    onEnter() { MS?.pop?.('EMERALD CASINO — the house always wins', '#7affb0'); },
  });
  return { def, update(dt) { t += dt;
    for (const L of lm) { if (L.dead) continue; if (L.buzz) L.m.color.setScalar(Math.sin(t * 23) > 0.2 || Math.sin(t * 1.3) > 0.6 ? 1 : 0.15); }
    if (INT.inside !== def) return;
    for (const f of flick) { const on = Math.sin(t * f.sp + f.ph) + Math.sin(t * f.sp * 2.7 + f.ph * 3) > (f.keep ?? -0.2); f.m.color.setScalar(on ? 1 : 0.08); }
    for (const r of reels) if (!r.dead) { const v = 0.55 + 0.45 * Math.abs(Math.sin(t * 2 + r.ph)); r.m.color.setScalar(v); r.m.map.offset.y = (t * 0.6 + r.ph) % 1 * 0.0; }
    if (wheel) wheel.rotation.y += dt * 0.25; } };
}
