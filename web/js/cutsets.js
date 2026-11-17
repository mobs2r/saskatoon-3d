// Cutscene-only interior sets for the Penthouse (not walkable; shown only while __CINE drives the camera):
//  - 'hall': 5th-floor corridor from the elevator to the NW corner unit door (drop ceiling, patterned carpet, unit doors, exit sign)
//  - 'rec' : rec room, from the user's photos: blue-felt pool table, black gloss feature wall with a TV over a purple-flame linear
//            fireplace, beige tub chairs, leather sofa, bronze coffee table, round white table with black quilted bar chairs,
//            kitchenette with sink, abstract canvases, drop-tile ceiling with pot lights, two-tone grey walls, wood-look vinyl,
//            big window with balcony railing, exit door.
// Sets live off-map (absolute coords) and are hidden until show(). keys.* are ready-made __CINE paths ('abs' heights).
import * as THREE from 'three';
import { V } from './world.js';

const canvasTex = (w, h, draw) => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.NearestFilter; return t; };
const TX = {
  ceil: () => canvasTex(64, 64, (g) => { g.fillStyle = '#e4e2dc'; g.fillRect(0, 0, 64, 64); g.fillStyle = '#c8c6c0'; g.fillRect(0, 0, 64, 2); g.fillRect(0, 0, 2, 64); for (let i = 0; i < 120; i++) { g.fillStyle = 'rgba(150,148,140,0.5)'; g.fillRect(Math.random() * 64, Math.random() * 64, 1, 1); } }),
  carpet: () => canvasTex(64, 64, (g) => { g.fillStyle = '#5a2a2e'; g.fillRect(0, 0, 64, 64); g.strokeStyle = '#b8986a'; g.lineWidth = 2; for (let k = 0; k < 2; k++) { g.beginPath(); g.moveTo(32, k * 32 + 4); g.lineTo(60, k * 32 + 16); g.lineTo(32, k * 32 + 28); g.lineTo(4, k * 32 + 16); g.closePath(); g.stroke(); } }),
  vinyl: () => canvasTex(128, 64, (g) => { for (let r = 0; r < 4; r++) for (let c = 0; c < 2; c++) { const l = 120 + Math.random() * 40; g.fillStyle = `rgb(${l},${l * 0.78},${l * 0.55})`; g.fillRect(c * 64 + (r % 2) * 32, r * 16, 64, 16); g.fillStyle = 'rgba(60,40,20,0.35)'; g.fillRect(c * 64 + (r % 2) * 32, r * 16, 64, 1); for (let i = 0; i < 6; i++) g.fillRect(c * 64 + (r % 2) * 32 + Math.random() * 64, r * 16 + 2 + Math.random() * 12, 14, 1); } }),
  felt: () => canvasTex(32, 32, (g) => { g.fillStyle = '#1e4a8a'; g.fillRect(0, 0, 32, 32); for (let i = 0; i < 60; i++) { g.fillStyle = 'rgba(255,255,255,0.05)'; g.fillRect(Math.random() * 32, Math.random() * 32, 1, 1); } }),
  flame: () => canvasTex(128, 16, (g) => { g.fillStyle = '#120818'; g.fillRect(0, 0, 128, 16); for (let i = 0; i < 40; i++) { const x = Math.random() * 128, h = 6 + Math.random() * 9; const gr = g.createLinearGradient(0, 16, 0, 16 - h); gr.addColorStop(0, '#d8a0ff'); gr.addColorStop(1, 'rgba(120,40,200,0)'); g.fillStyle = gr; g.fillRect(x, 16 - h, 3, h); } }),
  art: (a, b) => canvasTex(64, 64, (g) => { g.fillStyle = a; g.fillRect(0, 0, 64, 64); for (let i = 0; i < 7; i++) { g.fillStyle = [b, '#e8e4dc', '#2a2a2a', '#c89a4a'][i % 4]; g.globalAlpha = 0.7; g.beginPath(); g.arc(Math.random() * 64, Math.random() * 64, 6 + Math.random() * 16, 0, 7); g.fill(); } }),
  exit: () => canvasTex(64, 24, (g) => { g.fillStyle = '#1a6a2a'; g.fillRect(0, 0, 64, 24); g.fillStyle = '#e8ffe8'; g.font = 'bold 15px Questrial'; g.fillText('EXIT', 14, 18); }),
  door: (n) => canvasTex(32, 64, (g) => { g.fillStyle = '#5a3a24'; g.fillRect(0, 0, 32, 64); g.fillStyle = '#4a2e1c'; g.fillRect(4, 6, 24, 24); g.fillRect(4, 34, 24, 24); g.fillStyle = '#c8b070'; g.fillRect(25, 32, 3, 3); g.font = '7px Questrial'; g.fillText(n, 11, 4 + 0); }),
};
const B = (c, map) => new THREE.MeshBasicMaterial({ color: c, map: map || null });

export function buildCutSets(scene) {
  const O = { x: 4000, y: -30000, h: 300 };   // off-map origin (M5b: moved far south — the east side now covers x 4000)
  const sets = {};
  // ---------------- 5th-floor hallway ----------------
  { const g = new THREE.Group(), L = 24, W = 2.0, Hc = 2.45; const box = (sx, sy, sz, m, x, y, z) => { const b = new THREE.Mesh(new THREE.BoxGeometry(sx, sz, sy), m); b.position.copy(V(O.x + x, O.y + y, O.h + z)); g.add(b); return b; };
    const carpet = TX.carpet(); carpet.repeat.set(2, 24); const ceil = TX.ceil(); ceil.repeat.set(3, 40);
    box(W, L, 0.05, B(0xffffff, carpet), 0, L / 2, 0); box(W, L, 0.05, B(0xffffff, ceil), 0, L / 2, Hc);
    for (const s of [-1, 1]) { box(0.1, L, Hc, B(0xd8ccb4), s * W / 2, L / 2, Hc / 2); box(0.12, L, 0.12, B(0x5a3a24), s * (W / 2 - 0.05), L / 2, 0.06); }   // walls + baseboard
    box(W, 0.1, Hc, B(0xd8ccb4), 0, 0, Hc / 2); box(W, 0.1, Hc, B(0xd8ccb4), 0, L, Hc / 2);
    box(1.1, 0.06, 2.1, B(0xa8acb0), 0, 0.08, 1.05); box(0.02, 0.07, 2.1, B(0x6a6e72), 0, 0.09, 1.05);                         // elevator doors (start)
    for (let k = 0; k < 6; k++) { const s = k % 2 ? 1 : -1, y = 3 + Math.floor(k / 2) * 6.5 + (k % 2) * 1.5; const d = box(0.06, 0.95, 2.05, B(0xffffff, TX.door(`50${k + 1}`)), s * (W / 2 - 0.05), y, 1.03); }
    box(0.06, 0.95, 2.05, B(0xffffff, TX.door('508')), 0, L - 0.06, 1.03);                                                       // corner unit door (end)
    const ex = box(0.5, 0.06, 0.2, B(0xffffff, TX.exit()), 0.6, L - 0.1, Hc - 0.2);
    for (let y = 2; y < L; y += 4) box(0.6, 0.6, 0.02, B(0xfff6dc), 0, y, Hc - 0.02);                                            // ceiling fixtures
    g.visible = false; scene.add(g); sets.hall = g; }
  // ---------------- rec room ----------------
  { const g = new THREE.Group(), X = 12, Y = 9, Hc = 2.6, R = { x: O.x + 40, y: O.y }; const box = (sx, sy, sz, m, x, y, z) => { const b = new THREE.Mesh(new THREE.BoxGeometry(sx, sz, sy), m); b.position.copy(V(R.x + x, R.y + y, O.h + z)); g.add(b); return b; };
    const vin = TX.vinyl(); vin.repeat.set(10, 14); const ceil = TX.ceil(); ceil.repeat.set(20, 15);
    box(X, Y, 0.05, B(0xffffff, vin), X / 2, Y / 2, 0); box(X, Y, 0.05, B(0xffffff, ceil), X / 2, Y / 2, Hc);
    for (const [x, y, sx, sy] of [[0, Y / 2, 0.1, Y], [X, Y / 2, 0.1, Y], [X / 2, 0, X, 0.1]]) { box(sx, sy, 1.0, B(0x6a6c70), x, y, 0.5); box(sx, sy, Hc - 1.0, B(0xa8aaae), x, y, 1.0 + (Hc - 1.0) / 2); }   // two-tone grey
    // north: big window + balcony railing, grey sky beyond
    box(X, 0.1, 0.8, B(0x6a6c70), X / 2, Y, 0.4); box(X, 0.1, 0.25, B(0xa8aaae), X / 2, Y, Hc - 0.12); box(X - 0.4, 0.02, 1.5, B(0xc8ccd0), X / 2, Y + 0.6, 1.55);
    for (let x = 0.4; x < X; x += 0.5) box(0.03, 0.03, 1.0, B(0x262422), x, Y + 0.9, 0.5 + 0.8); box(X, 0.05, 0.05, B(0x262422), X / 2, Y + 0.9, 1.8);
    for (let x = 0; x <= X; x += 3) box(0.08, 0.12, 1.6, B(0x3a3a3a), x, Y, 1.6);
    // black gloss feature wall (west) + TV + linear fireplace with purple flames
    box(0.08, 4.0, Hc, B(0x0c0c0e), 0.06, 4.5, Hc / 2); box(0.05, 1.7, 1.0, B(0x050508), 0.12, 4.5, 1.75); box(0.04, 1.6, 0.9, B(0x1a2030), 0.14, 4.5, 1.75);
    box(0.06, 2.2, 0.32, B(0xffffff, TX.flame()), 0.12, 4.5, 0.75);
    // pool table (blue felt), cues on the wall
    const px = 6.2, py = 3.0; box(2.6, 1.45, 0.12, B(0xffffff, TX.felt()), px, py, 0.8); box(2.8, 1.65, 0.14, B(0x3a2216), px, py, 0.7); for (const [dx, dy] of [[-1.2, -0.65], [1.2, -0.65], [-1.2, 0.65], [1.2, 0.65]]) box(0.16, 0.16, 0.66, B(0x2a1a10), px + dx, py + dy, 0.33);
    for (let k = 0; k < 9; k++) { const b = new THREE.Mesh(new THREE.SphereGeometry(0.03, 6, 4), B([0xf0f0f0, 0xd8c020, 0x2040b0, 0xc02020, 0x6a2a8a, 0xe07020, 0x208040, 0x8a2020, 0x101010][k])); b.position.copy(V(R.x + px - 0.3 + (k % 3) * 0.07, R.y + py + Math.floor(k / 3) * 0.07, O.h + 0.89)); g.add(b); }
    box(0.04, 0.03, 1.45, B(0xd8b080), px + 0.4, py - 0.3, 0.9);
    // lounge: leather sofa facing the fireplace, two beige tub chairs, bronze coffee table
    box(0.9, 2.2, 0.45, B(0x2a1a14), 3.6, 4.5, 0.23); box(0.25, 2.2, 0.55, B(0x2a1a14), 4.0, 4.5, 0.6); box(0.9, 0.22, 0.6, B(0x2a1a14), 3.6, 3.4, 0.45); box(0.9, 0.22, 0.6, B(0x2a1a14), 3.6, 5.6, 0.45);
    for (const y of [2.6, 6.4]) { const c = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.36, 0.75, 10), B(0xc8b89a)); c.position.copy(V(R.x + 2.2, R.y + y, O.h + 0.38)); g.add(c); }
    box(1.0, 0.6, 0.06, B(0x8a6a3a), 2.2, 4.5, 0.42); box(0.9, 0.5, 0.36, B(0x6a4a24), 2.2, 4.5, 0.2);
    // round white table + black quilted bar chairs, kitchenette with sink, abstract art
    { const t = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.55, 0.05, 14), B(0xf4f2ee)); t.position.copy(V(R.x + 9.6, R.y + 6.8, O.h + 1.0)); g.add(t); box(0.08, 0.08, 1.0, B(0xd8d8d8), 9.6, 6.8, 0.5);
      for (let k = 0; k < 4; k++) { const a = k * Math.PI / 2 + 0.4; box(0.42, 0.42, 0.1, B(0x101012), 9.6 + Math.cos(a) * 0.85, 6.8 + Math.sin(a) * 0.85, 0.72); box(0.04, 0.04, 0.7, B(0x8a8a8a), 9.6 + Math.cos(a) * 0.85, 6.8 + Math.sin(a) * 0.85, 0.35); } }
    box(3.2, 0.62, 0.9, B(0xe8e4dc), 9.8, 0.4, 0.45); box(3.2, 0.66, 0.05, B(0x2a2a2c), 9.8, 0.4, 0.92); box(0.5, 0.4, 0.04, B(0x9a9da0), 9.4, 0.4, 0.94); box(3.2, 0.35, 0.7, B(0xe8e4dc), 9.8, 0.2, 1.9);
    for (const [x, y, rot, a, b2] of [[0.07, 7.6, 1, '#d8d0c0', '#2a5a8a'], [11.93, 3.0, -1, '#e0d8c8', '#8a3a2a'], [11.93, 6.2, -1, '#c8c0b0', '#3a6a4a'], [7.5, 0.07, 0, '#e8e0d0', '#c89a4a']]) {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 0.9), B(0xffffff, TX.art(a, b2))); m.position.copy(V(R.x + x, R.y + y, O.h + 1.6)); m.rotation.y = rot === 0 ? 0 : rot * Math.PI / 2; g.add(m); }
    box(0.95, 0.08, 2.1, B(0x7a7e82), 2.0, 0.06, 1.05); box(0.5, 0.06, 0.18, B(0xffffff, TX.exit()), 2.0, 0.08, 2.35);       // exit door + sign
    for (let x = 1.5; x < X; x += 3) for (let y = 1.5; y < Y; y += 3) { const p = new THREE.Mesh(new THREE.CircleGeometry(0.09, 10).rotateX(Math.PI / 2), B(0xfffbe8)); p.position.copy(V(R.x + x, R.y + y, O.h + Hc - 0.03)); g.add(p); }
    g.visible = false; scene.add(g); sets.rec = g; sets.recOrigin = R; }
  const P = (x, y, z) => [x, y, z, 'abs'];
  const keys = {
    hallWalk: [{ t: 0, pos: P(O.x, O.y + 1.0, O.h + 1.62), look: P(O.x, O.y + 8, O.h + 1.5) }, { t: 1.6, pos: P(O.x + 0.15, O.y + 11, O.h + 1.6), look: P(O.x, O.y + 20, O.h + 1.45) },
      { t: 3.0, pos: P(O.x, O.y + 21.6, O.h + 1.58), look: P(O.x, O.y + 24, O.h + 1.2) }],
    recPan: [{ t: 0, pos: P(sets.recOrigin.x + 11, sets.recOrigin.y + 1.2, O.h + 1.7), look: P(sets.recOrigin.x + 1, sets.recOrigin.y + 4.5, O.h + 1.2) },
      { t: 6, pos: P(sets.recOrigin.x + 10.5, sets.recOrigin.y + 7.8, O.h + 1.6), look: P(sets.recOrigin.x + 3, sets.recOrigin.y + 3, O.h + 0.9) }],
  };
  let cur = null;
  const api = { sets, keys, show(n) { for (const k of ['hall', 'rec']) sets[k].visible = k === n; cur = n; }, hide() { sets.hall.visible = sets.rec.visible = false; cur = null; }, get current() { return cur; },
    play(name, CINE, onDone) { const k = name === 'rec' ? keys.recPan : keys.hallWalk; api.show(name === 'rec' ? 'rec' : 'hall'); CINE.path(k, { hold: false }); const end = k[k.length - 1].t;
      const iv = setInterval(() => { if (!CINE.active || CINE.t >= end) { clearInterval(iv); api.hide(); CINE.stop(); onDone && onDone(); } }, 50); } };
  return api;
}
