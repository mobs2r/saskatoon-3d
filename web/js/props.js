// m27 (user t424u: "Make everything a weapon" — Dead Rising): street junk on the East side you can pick up (X), swing (click, the
// normal melee), throw (Z) and break. Stats, wear and inventory size live in weapons.js PROPS; this module owns the world pieces,
// the held models (playerfx makeGun), throws (arc + impact), comedic hit effects (a cone can end up on a zombie's head), breakage
// debris, and the GRABBED! shake-off bar (life.js). Junk spawns deterministically per 32 m cell along the sidewalk/boulevard side of
// car roads (never in the lanes), streamed within ~70 m; what you pick up stays gone for the session; what you throw or drop lands.
import * as THREE from 'three';
import { V } from './world.js';
import { psxMaterial } from './psx.js';
import { PROPS } from './weapons.js';
import { reactHit } from './npc.js';
import { sfx } from './dialogue.js';
import { registerModels, SWAP, STREET, BYID } from './registry.js';   // DR: data-driven junk + combo weapons (data/dr/registry.json)
import { installDR } from './dr.js';

const MC = new Map(); const M = (c) => { let m = MC.get(c); if (!m) MC.set(c, m = psxMaterial({ tint: c })); return m; };
const bx = (g, w, h, d, c, x, y, z, rx = 0, ry = 0, rz = 0) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), M(c)); m.position.set(x, y, z); m.rotation.set(rx, ry, rz); g.add(m); return m; };
const cy = (g, r0, r1, h, c, x, y, z, n = 10, rx = 0, rz = 0) => { const m = new THREE.Mesh(new THREE.CylinderGeometry(r0, r1, h, n), M(c)); m.position.set(x, y, z); m.rotation.set(rx, 0, rz); g.add(m); return m; };
let _tx = {}; function labelTex(key, draw) { if (_tx[key]) return _tx[key]; const c = document.createElement('canvas'); c.width = 128; c.height = 128; draw(c.getContext('2d')); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return _tx[key] = t; }
const plane = (g, w, h, tex, x, y, z, ry = 0) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), psxMaterial({ map: tex })); m.position.set(x, y, z); m.rotation.y = ry; g.add(m); return m; };

// ---- models: natural orientation, base on y = 0, metres ----
const BUILD = {
  cone(g) { cy(g, 0.03, 0.15, 0.68, 0xf06a14, 0, 0.36, 0, 12); cy(g, 0.085, 0.112, 0.12, 0xf2f2ee, 0, 0.36, 0, 12); bx(g, 0.36, 0.03, 0.36, 0x1a1a1a, 0, 0.015, 0); },
  trashcan(g) { cy(g, 0.25, 0.22, 0.72, 0x8a9096, 0, 0.36, 0, 12); for (const y of [0.18, 0.5]) cy(g, 0.255, 0.255, 0.03, 0x6a7076, 0, y, 0, 12); cy(g, 0.28, 0.28, 0.05, 0x7a8086, 0, 0.75, 0, 12); bx(g, 0.14, 0.04, 0.03, 0x5a6066, 0, 0.8, 0); },
  bench(g) { for (const y of [0.45, 0.62, 0.78]) bx(g, 1.8, 0.07, 0.11, 0x6a4a2a, 0, y, y > 0.5 ? -0.24 : 0, y > 0.5 ? -0.15 : 0); bx(g, 1.8, 0.04, 0.2, 0x6a4a2a, 0, 0.45, 0.13);
    for (const x of [-0.8, 0.8]) { bx(g, 0.06, 0.45, 0.44, 0x2a2c2e, x, 0.22, 0); bx(g, 0.06, 0.4, 0.06, 0x2a2c2e, x, 0.65, -0.22); } bx(g, 0.2, 0.06, 0.005, 0xb89a4a, 0, 0.62, -0.18); },
  stopsign(g) { bx(g, 0.05, 1.5, 0.05, 0x9a9ea2, 0, 0.75, 0); const s = new THREE.Mesh(new THREE.CylinderGeometry(0.33, 0.33, 0.02, 8).rotateX(Math.PI / 2).rotateZ(Math.PI / 8), psxMaterial({ map: labelTex('stop', (x) => { x.fillStyle = '#c81818'; x.fillRect(0, 0, 128, 128); x.fillStyle = '#fff'; x.font = 'bold 36px Questrial, sans-serif'; x.textAlign = 'center'; x.fillText('STOP', 64, 54); x.font = 'bold 24px Questrial, sans-serif'; x.fillText('ARRÊT', 64, 86); }) })); s.position.set(0, 1.55, 0.03); g.add(s); },
  chair(g) { const c = 0x5a5e62; bx(g, 0.44, 0.03, 0.42, 0x3a4048, 0, 0.45, 0); bx(g, 0.44, 0.3, 0.03, 0x3a4048, 0, 0.75, -0.2); for (const sx of [-0.2, 0.2]) { bx(g, 0.025, 0.92, 0.025, c, sx, 0.46, -0.21, 0.1); bx(g, 0.025, 0.5, 0.025, c, sx, 0.25, 0.18, -0.25); } },
  bottle(g) { const t = labelTex('jones', (x) => { x.fillStyle = '#e8e2d0'; x.fillRect(0, 0, 128, 128); x.fillStyle = '#2a7a3a'; x.fillRect(14, 20, 100, 70); x.fillStyle = '#111'; x.font = 'bold 22px Questrial, sans-serif'; x.textAlign = 'center'; x.fillText('JONES', 64, 112); });
    const b = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.036, 0.17, 10), psxMaterial({ map: t, tint: 0xd8e8d8 })); b.position.y = 0.085; g.add(b); cy(g, 0.012, 0.034, 0.08, 0x8ab89a, 0, 0.21, 0, 8); cy(g, 0.014, 0.014, 0.02, 0xc8c8c0, 0, 0.255, 0, 8); },
  board2x4(g) { bx(g, 0.089, 1.6, 0.038, 0xc8a878, 0, 0.8, 0); cy(g, 0.004, 0.004, 0.08, 0x8a8a8a, 0.0, 1.5, 0.03, 4, Math.PI / 2); },
  mailbox(g) { bx(g, 0.5, 0.9, 0.45, 0xc81e1e, 0, 0.65, 0); const top = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.25, 0.45, 12, 1, false, 0, Math.PI).rotateZ(Math.PI / 2).rotateY(Math.PI / 2), M(0xc81e1e)); top.position.y = 1.1; top.rotation.y = Math.PI / 2; g.add(top);
    bx(g, 0.3, 0.04, 0.02, 0x1a1a1a, 0, 0.95, 0.23); bx(g, 0.24, 0.2, 0.36, 0x2a2a2a, 0, 0.1, 0); plane(g, 0.36, 0.14, labelTex('post', (x) => { x.fillStyle = '#c81e1e'; x.fillRect(0, 0, 128, 128); x.fillStyle = '#fff'; x.font = 'bold 30px Questrial, sans-serif'; x.textAlign = 'center'; x.fillText('CANUCK', 64, 56); x.fillText('POST', 64, 92); }), 0, 0.75, 0.227); },
  newsbox(g) { bx(g, 0.5, 0.65, 0.42, 0x1e4a8a, 0, 0.62, 0); bx(g, 0.42, 0.3, 0.02, 0xd8dce0, 0, 0.7, 0.215); for (const sx of [-0.2, 0.2]) bx(g, 0.04, 0.3, 0.04, 0x2a2a2a, sx, 0.15, 0);
    plane(g, 0.38, 0.27, labelTex('news', (x) => { x.fillStyle = '#efe9da'; x.fillRect(0, 0, 128, 128); x.fillStyle = '#111'; x.font = 'bold 15px Questrial, sans-serif'; x.textAlign = 'center'; x.fillText('THE STARFEENIX', 64, 20); x.font = 'bold 19px Questrial, sans-serif'; x.fillText('OUTBREAK', 64, 52); x.fillText('SPREADS EAST', 64, 76); x.fillStyle = '#555'; for (let i = 0; i < 4; i++) x.fillRect(12, 88 + i * 9, 104, 4); }), 0, 0.7, 0.227); },
  cart(g) { const c = 0xb8bcc0; bx(g, 0.55, 0.03, 0.85, c, 0, 0.5, 0); for (const sx of [-0.28, 0.28]) bx(g, 0.02, 0.4, 0.9, c, sx, 0.72, 0); bx(g, 0.55, 0.4, 0.02, c, 0, 0.72, 0.43); bx(g, 0.55, 0.4, 0.02, c, 0, 0.72, -0.43);
    bx(g, 0.6, 0.04, 0.04, 0xc81818, 0, 1.0, -0.52); for (const sx of [-0.22, 0.22]) for (const sz of [-0.36, 0.36]) { bx(g, 0.02, 0.42, 0.02, c, sx, 0.27, sz); cy(g, 0.05, 0.05, 0.03, 0x1a1a1a, sx, 0.05, sz, 8, 0, Math.PI / 2); } },
  guitar(g) { const b = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.1, 14).rotateX(Math.PI / 2), M(0xb07a3a)); b.scale.set(1, 1.25, 1); b.position.y = 0.24; g.add(b); const u = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.1, 14).rotateX(Math.PI / 2), M(0xb07a3a)); u.position.y = 0.56; g.add(u);
    cy(g, 0.045, 0.045, 0.011, 0x1a1208, 0, 0.5, 0.051, 10, Math.PI / 2); bx(g, 0.05, 0.62, 0.03, 0x4a2a14, 0, 1.0, 0.03); bx(g, 0.08, 0.16, 0.03, 0x2a1a0e, 0, 1.38, 0.03); },
  globe(g) { const s = new THREE.Mesh(new THREE.SphereGeometry(0.17, 10, 8), M(0xf0ece0)); s.scale.y = 1.35; s.position.y = 0.26; g.add(s); cy(g, 0.09, 0.11, 0.05, 0x1a1a1a, 0, 0.025, 0, 10); },
  shovel(g) { cy(g, 0.016, 0.016, 1.15, 0x8a6a3a, 0, 0.75, 0, 6); bx(g, 0.14, 0.03, 0.03, 0x1a1a1a, 0, 1.35, 0); const b = bx(g, 0.5, 0.36, 0.02, 0x2a5a9a, 0, 0.17, 0.02); b.rotation.x = 0.15; },
  broom(g) { cy(g, 0.016, 0.016, 1.25, 0xd8d0c0, 0, 0.75, 0, 6); bx(g, 0.24, 0.07, 0.07, 0x1a1a1a, 0, 0.12, 0); bx(g, 0.22, 0.06, 0.06, 0xc81818, 0, 0.04, 0); },
  // m29 mall junk
  pan(g) { cy(g, 0.15, 0.13, 0.05, 0x1e1e20, 0, 0.025, 0, 14); bx(g, 0.04, 0.03, 0.34, 0x2a2a2c, 0, 0.04, 0.3); },
  wrench(g) { bx(g, 0.04, 0.42, 0.03, 0xb02020, 0, 0.21, 0); bx(g, 0.05, 0.08, 0.03, 0x8a8e92, 0, 0.46, 0); bx(g, 0.1, 0.03, 0.035, 0x8a8e92, 0.02, 0.52, 0); bx(g, 0.09, 0.025, 0.035, 0x8a8e92, 0.025, 0.475, 0); },
  mannequin(g) { const c = 0xe8e2d6; cy(g, 0.15, 0.16, 0.03, 0x2a2a2a, 0, 0.015, 0, 12); cy(g, 0.012, 0.012, 0.8, 0x8a8a8a, 0, 0.42, 0, 6); bx(g, 0.34, 0.22, 0.2, 0x3a5a8a, 0, 0.92, 0); bx(g, 0.4, 0.42, 0.22, 0x8a2a3a, 0, 1.22, 0); cy(g, 0.05, 0.05, 0.1, c, 0, 1.47, 0, 8); const h = new THREE.Mesh(new THREE.SphereGeometry(0.11, 10, 8), M(c)); h.scale.y = 1.25; h.position.y = 1.62; g.add(h);
    for (const s of [-1, 1]) { bx(g, 0.08, 0.5, 0.08, 0x8a2a3a, s * 0.25, 1.2, 0, 0, 0, s * 0.12); bx(g, 0.06, 0.12, 0.06, c, s * 0.29, 0.9, 0); } },
  plant(g) { cy(g, 0.22, 0.17, 0.4, 0x2a5a6a, 0, 0.2, 0, 10); cy(g, 0.2, 0.2, 0.02, 0x3a2a1a, 0, 0.39, 0, 10); cy(g, 0.025, 0.03, 0.7, 0x5a3a1a, 0, 0.72, 0, 6); for (let i = 0; i < 6; i++) { const a = i * 1.05, l = new THREE.Mesh(new THREE.SphereGeometry(0.2, 7, 5), M(i % 2 ? 0x2a6a2a : 0x3a7a32)); l.scale.set(1, 0.7, 1); l.position.set(Math.cos(a) * 0.18, 1.05 + (i % 3) * 0.12, Math.sin(a) * 0.18); g.add(l); } },
  robot(g) { bx(g, 0.2, 0.24, 0.14, 0xb8bcc8, 0, 0.3, 0); bx(g, 0.16, 0.13, 0.13, 0x9aa0b0, 0, 0.5, 0); for (const s of [-1, 1]) { bx(g, 0.06, 0.18, 0.06, 0xc82020, s * 0.05, 0.09, 0); bx(g, 0.05, 0.18, 0.05, 0xc82020, s * 0.13, 0.3, 0); bx(g, 0.03, 0.03, 0.01, 0xffe040, s * 0.035, 0.52, 0.066); } cy(g, 0.008, 0.008, 0.08, 0x1a1a1a, 0, 0.6, 0, 4); },
};
const SIZE = { cone: 0.68, trashcan: 0.8, bench: 0.8, stopsign: 1.9, chair: 0.92, bottle: 0.26, board2x4: 1.6, mailbox: 1.35, newsbox: 0.95, cart: 1.0, guitar: 1.46, globe: 0.5, shovel: 1.35, broom: 1.38, pan: 0.6, wrench: 0.55, mannequin: 1.75, plant: 1.3, robot: 0.65 };
// held: grip end at local z = 0.45 (playerfx shifts melee back 0.45 along the swing direction). top = grip at the top (cone by its tip, globe, bottle neck)
const HOLD = { cone: 'top', bottle: 'top', globe: 'top', trashcan: 'top', stopsign: 'bottom', board2x4: 'bottom', shovel: 'top', broom: 'top', guitar: 'top', chair: 'top', mailbox: 'top', newsbox: 'top', bench: 'side', cart: 'side', pan: 'bottom', wrench: 'bottom', mannequin: 'top', plant: 'top', robot: 'top' };
registerModels(BUILD, SIZE, HOLD);   // DR: registry part-list models (base junk + every combo)
export const PROP_KEYS = new Set(Object.keys(BUILD));
export function propModel(key) { const g = new THREE.Group(); BUILD[key]?.(g); g.traverse(o => { o.frustumCulled = false; }); return g; }
export function propHeld(key) {
  const g = new THREE.Group(), m = propModel(key), h = SIZE[key] || 1, hold = HOLD[key] || 'top';
  if (hold === 'top') { m.rotation.x = -Math.PI / 2; m.position.z = 0.45 + h; }        // grip at the top, the heavy end swings out ahead
  else if (hold === 'bottom') { m.rotation.x = Math.PI / 2; m.position.z = 0.45; }     // grip low on the post / board
  else { m.rotation.set(-Math.PI / 2, 0, Math.PI / 2); m.position.z = 0.45 + 0.4; }    // bench / cart: crosswise, carried out in front
  g.add(m); return g;
}

// ---------------- runtime ----------------
const hs = (a, b, c = 0) => { const s = Math.sin(a * 127.1 + b * 311.7 + c * 74.7) * 43758.5453; return s - Math.floor(s); };
const NAME_OF = Object.fromEntries(Object.entries(PROPS).map(([n, p]) => [p.key, n]));
const CELL = 32, RAD = 72;
export function buildProps({ scene, S, ground, col, player: P, life: L, MS }) {
  const grp = new THREE.Group(); grp.name = 'props'; scene.add(grp);
  // car-road sample grid (carriageway half-widths) so junk sits on the sidewalk/boulevard side, never in the lanes
  const rcell = 16, RG = new Map(); for (const r of S.roads || []) { if (/footway|path|steps|cycleway|rail|track|alley|service/.test(r.k) || r.br || r.tu) continue;
    for (let i = 0; i < r.pts.length - 1; i++) { const a = r.pts[i], b = r.pts[i + 1], len = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.ceil(len / 6);
      for (let k = 0; k <= n; k++) { const x = a[0] + (b[0] - a[0]) * k / n, y = a[1] + (b[1] - a[1]) * k / n, key = Math.floor(x / rcell) * 100003 + Math.floor(y / rcell); let l = RG.get(key); if (!l) RG.set(key, l = []); l.push([x, y, (r.w || 6) / 2, (b[0] - a[0]) / len, (b[1] - a[1]) / len, r.n || '', r.k]); } } }
  const inLane = (x, y, pad = 0.5) => { const ci = Math.floor(x / rcell), cj = Math.floor(y / rcell); for (let i = ci - 1; i <= ci + 1; i++) for (let j = cj - 1; j <= cj + 1; j++) for (const s of RG.get(i * 100003 + j) || []) if (Math.hypot(x - s[0], y - s[1]) < s[2] + pad) return true; return false; };
  const east = (x, y) => x > -165 && y > -2940;   // m28: the moved south coast
  const broadway = (x, y) => x > 200 && x < 245 && y > -260 && y < 200;
  const POOL_BW = ['bench', 'newsbox', 'trashcan', 'chair', 'bottle', 'globe', 'stopsign', 'guitar', 'trashcan', 'bottle'];
  const POOL_RES = ['cone', 'board2x4', 'shovel', 'trashcan', 'mailbox', 'broom', 'bottle', 'cone', 'chair', 'stopsign', 'cart', 'shovel'];
  const taken = new Set(), cells = new Map(), loose = [];   // loose: thrown / dropped pieces [{key, mesh, x, y}]
  function genCell(i, j) {
    const out = []; const cands = []; for (const s of RG.get(Math.floor((i * CELL + CELL / 2) / rcell) * 100003 + Math.floor((j * CELL + CELL / 2) / rcell)) || []) cands.push(s);
    for (const s of RG.get(Math.floor((i * CELL + 4) / rcell) * 100003 + Math.floor((j * CELL + 4) / rcell)) || []) cands.push(s);
    if (!cands.length) return out; const n = hs(i, j, 1) < 0.55 ? 1 : hs(i, j, 2) < 0.35 ? 2 : 0;
    for (let k = 0; k < n; k++) { const s = cands[Math.floor(hs(i, j, 3 + k) * cands.length)], side = hs(i, j, 9 + k) < 0.5 ? -1 : 1, off = s[2] + 2.0 + hs(i, j, 5 + k) * 1.6;
      const x = s[0] - s[4] * off * side, y = s[1] + s[3] * off * side; if (!east(x, y) || inLane(x, y, 0.7) || window.__TOMAT?.(x, y)) continue;
      const pool = broadway(x, y) ? POOL_BW : POOL_RES, key = STREET.length && hs(i, j, 13 + k) < 0.38 ? STREET[Math.floor(hs(i, j, 17 + k) * STREET.length)] : pool[Math.floor(hs(i, j, 7 + k) * pool.length)], q = { x, y }; const z = ground.at(x, y);
      if (col.resolve(q, 0.45, z, 0.2) || Math.hypot(q.x - x, q.y - y) > 0.05) continue;   // inside a building / fence / car: skip
      out.push({ id: `${i},${j},${k}`, key, x, y, yaw: Math.atan2(s[4], s[3]) + (hs(i, j, 11 + k) - 0.5) * 0.8 + (key === 'bench' ? (side > 0 ? 0 : Math.PI) : 0) }); }
    return out;
  }
  const place = (mesh, x, y, yaw, tip = 0, z) => { mesh.position.copy(V(x, y, z ?? ground.at(x, y))); mesh.rotation.set(0, yaw, 0); if (tip) mesh.rotateZ(tip); };
  function stream() { const ci = Math.floor(P.p.x / CELL), cj = Math.floor(P.p.y / CELL), R = Math.ceil(RAD / CELL), seen = new Set();
    for (let i = ci - R; i <= ci + R; i++) for (let j = cj - R; j <= cj + R; j++) { const k = i + ',' + j; seen.add(k); if (cells.has(k)) continue; const list = genCell(i, j).filter(o => !taken.has(o.id));
      for (const o of list) { o.mesh = propModel(o.key); place(o.mesh, o.x, o.y, o.yaw); grp.add(o.mesh); } cells.set(k, list); }
    for (const [k, list] of cells) if (!seen.has(k)) { for (const o of list) if (o.mesh) { grp.remove(o.mesh); o.mesh = null; } cells.delete(k); } }
  const all = function* () { for (const l of cells.values()) for (const o of l) if (o.mesh) yield o; for (const o of loose) yield o; };
  // ---- UI: pickup prompt + grab bar ----
  const ui = document.createElement('div'); ui.style.cssText = 'position:fixed;left:50%;bottom:36%;transform:translateX(-50%);font:600 15px Questrial,sans-serif;color:#f4ecd8;text-shadow:0 2px 3px #000,0 0 2px #000;pointer-events:none;display:none;z-index:30;letter-spacing:0.5px'; document.body.appendChild(ui);
  const gb = document.createElement('div'); gb.style.cssText = 'position:fixed;left:50%;top:58%;transform:translateX(-50%);width:260px;pointer-events:none;display:none;z-index:31;text-align:center;font:700 18px Questrial,sans-serif;color:#fff;text-shadow:0 2px 3px #000';
  gb.innerHTML = '<div>GRABBED! — MASH ANY KEY</div><div style="height:12px;margin-top:6px;background:rgba(0,0,0,.6);border:2px solid #f4ecd8"><div class="f" style="height:100%;width:0;background:#ffd040"></div></div><div style="height:4px;margin-top:3px;background:rgba(0,0,0,.5)"><div class="t" style="height:100%;width:100%;background:#ff5040"></div></div>'; document.body.appendChild(gb);
  window.__GRABUI = (on, k = 0, tl = 1) => { gb.style.display = on ? 'block' : 'none'; if (on) { gb.querySelector('.f').style.width = Math.round(k * 100) + '%'; gb.querySelector('.t').style.width = Math.max(0, Math.round(tl * 100)) + '%'; } };
  let near = null;
  // ---- pick up / drop / throw ----
  function freeSlot() { const Lo = P.loadout; if (!Lo.secondary) return 'secondary'; if (!Lo.primary) return 'primary'; for (const s of [P.activeSlot, P.activeSlot === 'primary' ? 'secondary' : 'primary']) if (PROPS[Lo[s]]) return s; return null; }
  function dropToWorld(name, x, y, yaw, tip = 0, fixed = false, z) { const key = PROPS[name]?.key; if (!key) return; const mesh = propModel(key); place(mesh, x, y, yaw, tip, z); (window.__MALLS?.groupAt?.(x, y) || grp).add(mesh); const o = { key, mesh, x, y, z: z ?? ground.at(x, y), yaw, loose: true, fixed }; loose.push(o);
    if (!fixed && loose.length > 40) { const i = loose.findIndex(q => !q.fixed); if (i >= 0 && loose.filter(q => !q.fixed).length > 40) { const q = loose.splice(i, 1)[0]; q.mesh.parent?.remove(q.mesh); } } return o; }   // m29: mall stock is 'fixed' (never culled by the 40 cap) and lives in the mall's pocket group (drawn only inside)
  function pick(o) {
    let slot = freeSlot(); const Lo = P.loadout, name = NAME_OF[o.key];
    if (!slot) { const s = Lo[P.activeSlot] && !/skateboard/i.test(Lo[P.activeSlot]) ? P.activeSlot : (P.activeSlot === 'primary' ? 'secondary' : 'primary'); if (window.__INV?.unequip) { window.__INV.unequip(s); slot = s; } else { MS.pop('Hands full — free a slot (Tab)', '#ff9040'); return; } }
    else if (PROPS[Lo[slot]]) { const a = P.yaw + Math.PI / 2; dropToWorld(Lo[slot], P.p.x + Math.cos(a) * 0.8, P.p.y + Math.sin(a) * 0.8, P.yaw); }
    if (o.loose) { loose.splice(loose.indexOf(o), 1); } else taken.add(o.id); o.mesh.parent?.remove(o.mesh); o.mesh = null;
    Lo[slot] = name; P.cond ??= {}; P.cond[slot] = 100; if (P.skin) delete P.skin[slot]; P.activeSlot = slot; const SV = MS.S; if (SV) { SV.loadout = { ...Lo }; SV.lc = { ...P.cond }; }
    if (P.mode === 'skate') { P.mode = 'walk'; P.sub = 'ground'; P.v = 0; }
    P.oneShot?.('PickUp_Table', 0.45); MS.pop(`${name} — swing it (click), throw it (Z)`, '#f4ecd8'); sfx('thud', 0.4);
  }
  const shots = [];
  function throwHeld() {
    const name = P.weapon(); const pr = PROPS[name]; if (!pr || P.mode !== 'walk' || P.driving || P.grabbed) return false;
    const slot = P.loadout[P.activeSlot] === name ? P.activeSlot : (P.activeSlot === 'primary' ? 'secondary' : 'primary');
    const cy0 = window.__G?.cam; if (cy0 && !window.__POST) { /* face where the camera looks (third person) */ const yaw = P.camYaw; if (yaw != null) P.yaw = yaw; }
    P.oneShot?.('OverhandThrow', 0.55); P.loadout[slot] = null; if (P.cond) delete P.cond[slot]; const SV = MS.S; if (SV) { SV.loadout = { ...P.loadout }; SV.lc = { ...(P.cond || {}) }; }
    setTimeout(() => { const heavy = !!pr.heavy, sp = heavy ? 7.5 : 14, pitch = -(window.__G?.cam?.pitch ?? -0.15), mesh = propModel(pr.key); grp.add(mesh);
      const z0 = P.z + 1.6, x0 = P.p.x + Math.cos(P.yaw) * 0.5, y0 = P.p.y + Math.sin(P.yaw) * 0.5;
      const S0 = { name, pr, mesh, x: x0, y: y0, z: z0, vx: Math.cos(P.yaw) * sp, vy: Math.sin(P.yaw) * sp, vz: (heavy ? 3.2 : 4.2) + Math.max(-0.3, Math.min(0.6, pitch)) * 6, spin: 0, t: 0, hit: new Set() };
      if (pr.dr?.atk?.t === 'throw') {   // DR: combo throwables lob onto the nearest zombie in front (within 16 m / 30 deg) so a molotov lands ON the crowd, not short
        let best = null, bd = 1e9; for (const z of [...(L?.zombies || []), ...(MS.zombies || [])]) { const u = z.userData; if (u.dead || !z.parent) continue; const zx = u.x ?? z.position.x, zy = u.y ?? -z.position.z, dx = zx - x0, dy = zy - y0, d = Math.hypot(dx, dy); if (d < 1.5 || d > 16 || (dx * Math.cos(P.yaw) + dy * Math.sin(P.yaw)) / d < 0.86) continue; if (d < bd) { bd = d; best = { x: zx, y: zy, z: z.position.y }; } }
        if (best) { const T = Math.max(0.35, bd / 13), dx = best.x - x0, dy = best.y - y0; S0.vx = dx / T; S0.vy = dy / T; S0.vz = (best.z + 0.3 - z0) / T + 0.5 * 15 * T; } }
      shots.push(S0); sfx('thud', 0.25); }, 330);
    return true;
  }
  addEventListener('keydown', (e) => { if (e.repeat || MS.blocking || P.paused || window.__INV?.open || P.driving || L?.dead) return;
    if (e.code === 'KeyX' && near && P.mode === 'walk' || e.code === 'KeyX' && near && P.mode === 'skate') { e.preventDefault(); pick(near); }
    else if (e.code === 'KeyZ') { if (throwHeld()) e.preventDefault(); } });
  // ---- effects ----
  function debris(x, y, z, key, n = 10, glass = false) { for (let i = 0; i < n; i++) { const c = glass ? (i % 2 ? 0xd8f0e0 : 0x8ab89a) : [0xf06a14, 0x8a9096, 0x6a4a2a, 0xc81e1e, 0x1e4a8a, 0xb8bcc0, 0xb07a3a, 0xf0ece0, 0x2a5a9a, 0xd8d0c0, 0xc8a878, 0x3a4048, 0xc81818][Object.keys(BUILD).indexOf(key)] ?? 0x8a8a8a;
      const m = new THREE.Mesh(new THREE.BoxGeometry(glass ? 0.04 : 0.09, glass ? 0.01 : 0.03, glass ? 0.03 : 0.06), M(c)); m.position.copy(V(x, y, z)); grp.add(m); const a = Math.random() * 6.28, s = 1 + Math.random() * 2.5;
      bits.push({ m, vx: Math.cos(a) * s, vy: Math.sin(a) * s, vz: 2 + Math.random() * 3, t: 0 }); } }
  const bits = [];
  function quip(name) { const q = PROPS[name]?.quips || ['WHACK!']; MS.pop(q[Math.floor(Math.random() * q.length)], '#ffd040'); }
  function coneHead(z) { const u = z.userData, head = u.rig?.bones?.Head; if (!head || u.coned) return false; u.coned = true; z.updateMatrixWorld(true); const hp = new THREE.Vector3(); head.getWorldPosition(hp); hp.y += 0.13;
    const m = new THREE.Mesh(new THREE.ConeGeometry(0.15, 0.5, 10).translate(0, 0.25, 0), M(0xf06a14)); head.add(m); m.position.copy(head.worldToLocal(hp)); const q = new THREE.Quaternion(); head.getWorldQuaternion(q); m.quaternion.copy(q.invert()); m.scale.setScalar(1 / (head.getWorldScale(new THREE.Vector3()).x || 1)); return true; }
  const swapN = {};
  const api = {
    throwHeld: () => throwHeld(), drop: (n, x, y, yaw = 0) => dropToWorld(n, x, y, yaw),
    hitFx(z, MEL, kd) { const name = P.weapon(); quip(name); sfx('thud', 0.8); if (PROPS[name]?.key === 'cone' && Math.random() < 0.35 && coneHead(z)) { MS.pop('CONE HEAD!', '#ff9a30'); const s = P.loadout[P.activeSlot] === name ? P.activeSlot : (P.activeSlot === 'primary' ? 'secondary' : 'primary'); P.loadout[s] = null; if (P.cond) delete P.cond[s]; } },
    broke(Pl, slot, name) { const key = PROPS[name]?.key; Pl.loadout[slot] = null; if (Pl.cond) delete Pl.cond[slot]; const SV = MS.S; if (SV) { SV.loadout = { ...Pl.loadout }; SV.lc = { ...(Pl.cond || {}) }; }
      const fr = PROPS[name]?.thr?.fragile; debris(Pl.p.x + Math.cos(Pl.yaw) * 0.8, Pl.p.y + Math.sin(Pl.yaw) * 0.8, Pl.z + 1.1, key, fr ? 16 : 12, fr); MS.pop(`${name.toUpperCase()} BROKE!`, '#ff9040'); window.__sfxBreak?.(); L?.noise?.(Pl.p.x, Pl.p.y, 14); },
    inLane, near: () => near, count: () => [...all()].length, taken, loose, shots, stream,
    place(nameOrKey, x, y, yaw = 0, fixed = true, z) { (window.__DRSPOTS ||= []).push({ x, y, yaw, z }); let n = PROPS[nameOrKey] ? nameOrKey : NAME_OF[nameOrKey]; const sw = SWAP[n];   // DR: ~55% of a shop's stock becomes related combo ingredients (deterministic per spot, cycles so every ingredient shows up)
      if (sw?.length && fixed && hs(x, y, 3) < 0.55) { swapN[n] = (swapN[n] || 0) + 1; n = sw[(swapN[n] + Math.floor(hs(y, x, 5) * 3)) % sw.length]; }
      return dropToWorld(n, x, y, yaw, 0, fixed, z); },   // m29 malls: stocked shop junk   // m29 malls: stocked shop junk
    spawnNear(key, dx = 2, dy = 0) { dropToWorld(NAME_OF[key], P.p.x + dx, P.p.y + dy, 0); },   // QA
    update(dt) {
      this._st = (this._st || 0) - dt; if (this._st <= 0) { this._st = 0.5; stream(); }
      // nearest reachable piece -> prompt
      near = null; let bd = 1.7; if (P.mode !== 'driving' && !P.driving) for (const o of all()) { const d = Math.hypot(o.x - P.p.x, o.y - P.p.y); if (d < bd && (o.z == null || Math.abs(o.z - P.z) < 1.6)) { bd = d; near = o; } }
      const show = near && !MS.blocking && !window.__INV?.open; ui.style.display = show ? 'block' : 'none'; if (show) { const n = NAME_OF[near.key], ko = PROPS[n].mel.ko; ui.textContent = `X — pick up ${n}${PROPS[n].heavy ? ' (two hands)' : ''}  ·  ${ko >= 0.6 ? 'hits hard' : ko >= 0.3 ? 'decent' : 'mostly comedy'}`; }
      P.heldProp = PROPS[P.weapon()] || null;
      // throws in flight
      for (let i = shots.length - 1; i >= 0; i--) { const s = shots[i]; s.t += dt; s.vz -= 15 * dt; s.x += s.vx * dt; s.y += s.vy * dt; s.z += s.vz * dt; s.spin += dt * (s.pr.heavy ? 6 : 12);
        s.mesh.position.copy(V(s.x, s.y, s.z - (SIZE[s.pr.key] || 1) / 2)); s.mesh.rotation.set(s.spin, Math.atan2(s.vy, s.vx), 0);
        let done = false;
        const DT = s.pr.dr?.atk?.t === 'throw' ? s.pr.dr.atk : null;   // DR thrown combos (Molotov, I.E.D., Hail Mary, Sticky Bomb...): fuse / bounce / stick, then dr.js impact()
        if (DT) { const g0 = ground.at(s.x, s.y);
          if (s.stuck) { const u = s.stuck.userData; s.x = u.x; s.y = u.y; s.z = g0 + 1.3; s.vx = s.vy = s.vz = 0; }
          else { for (const z of L?.zombies || []) { const u = z.userData; if (u.dead) continue; const gz = ground.at(u.x, u.y); if (Math.hypot(u.x - s.x, u.y - s.y) < 0.75 && s.z > gz + 0.2 && s.z < gz + 2.0) { if (DT.stick) { s.stuck = z; MS.pop('STUCK!', '#ffd040'); } else if (!DT.delay) done = 'dr'; else { s.vx *= -0.2; s.vy *= -0.2; } break; } }
            const q = { x: s.x, y: s.y }; if (!done && col.resolve(q, 0.25, s.z - 0.3, 0)) { s.x = q.x; s.y = q.y; s.vx *= -0.4; s.vy *= -0.4; if (!DT.delay && !DT.bounce) done = 'dr'; }
            if (!done && s.z <= g0 + 0.12) { s.z = g0 + 0.12; if (!DT.delay && (s.bn || 0) >= (DT.bounce || 0)) done = 'dr'; else if (Math.abs(s.vz) > 2 && (s.bn || 0) < (DT.bounce || 0) + 2) { s.vz = -s.vz * 0.55; s.bn = (s.bn || 0) + 1; sfx('thud', 0.3); } else { s.vz = 0; s.vx *= 0.85; s.vy *= 0.85; } } }
          if ((DT.delay && s.t >= DT.delay) || s.t > 8) done = 'dr';
          if (done) { grp.remove(s.mesh); shots.splice(i, 1); window.__DR?.impact?.(s); }
          continue; }
        for (const z of L?.zombies || []) { const u = z.userData; if (u.dead || s.hit.has(z)) continue; const gz = ground.at(u.x, u.y); if (Math.hypot(u.x - s.x, u.y - s.y) < 0.75 && s.z > gz + 0.2 && s.z < gz + 2.0) { s.hit.add(z);
          const T = s.pr.thr; if (Math.random() < T.ko) { L.killZombie(z, 'player', { x: s.x - s.vx * 0.1, y: s.y - s.vy * 0.1 }, s.pr.heavy ? 1.8 : 1.2); P.score = (P.score || 0) + 150; MS.pop(`${quipOf(s.name)} +150`, '#ffd040'); }
          else { reactHit(z, s.x - s.vx, s.y - s.vy, Math.random() < T.kd ? 1.1 : 0.7, s.z > gz + 1.45); quip(s.name); if (s.pr.key === 'cone' && Math.random() < 0.5 && coneHead(z)) { MS.pop('CONE HEAD!', '#ff9a30'); done = 'gone'; } }
          sfx('thud', 0.9); if (T.fragile) done = 'smash'; else { s.vx *= -0.25; s.vy *= -0.25; } break; } }
        const g = ground.at(s.x, s.y), q = { x: s.x, y: s.y }; if (!done && col.resolve(q, 0.25, s.z - 0.3, 0)) { s.x = q.x; s.y = q.y; s.vx *= -0.3; s.vy *= -0.3; if (s.pr.thr.fragile) done = 'smash'; }
        if (!done && s.z <= g + 0.15) { if (s.pr.thr.fragile) done = 'smash'; else if (Math.abs(s.vz) > 3 && s.t < 3) { s.vz = -s.vz * 0.3; s.vx *= 0.5; s.vy *= 0.5; s.z = g + 0.16; sfx('thud', 0.35); } else done = 'land'; }
        if (s.t > 6) done = 'land';
        if (done) { grp.remove(s.mesh); shots.splice(i, 1); L?.noise?.(s.x, s.y, s.pr.heavy ? 22 : 15);
          if (done === 'smash') { debris(s.x, s.y, Math.max(s.z, g + 0.1), s.pr.key, 16, true); window.__sfxBreak?.(); MS.pop('SMASH!', '#ffd040'); }
          else if (done === 'land' && !inLane(s.x, s.y, 0.2)) dropToWorld(s.name, s.x, s.y, Math.atan2(s.vy, s.vx), s.pr.key === 'cone' || s.pr.key === 'trashcan' ? Math.PI / 2 : 0); } }
      for (let i = bits.length - 1; i >= 0; i--) { const b = bits[i]; b.t += dt; b.vz -= 14 * dt; const p = b.m.position; p.x += b.vx * dt; p.z -= b.vy * dt; p.y += b.vz * dt; const g = ground.at(p.x, -p.z); if (p.y < g + 0.02) { p.y = g + 0.02; b.vz = 0; b.vx *= 0.6; b.vy *= 0.6; } b.m.rotation.x += dt * 8;
        if (b.t > 5) { grp.remove(b.m); bits.splice(i, 1); } }
    },
  };
  const quipOf = (n) => { const q = PROPS[n]?.quips || ['WHACK!']; return q[Math.floor(Math.random() * q.length)]; };
  window.__PROPS = api; stream(); try { installDR({ scene, ground, col, player: P, life: L, MS, props: api }); } catch (e) { console.warn('dr', e); } return api;
}
