// m73i turf SET PIECES: every faction zone gets a landmark you can read from the street, built from a handful of PS1-style boxes/cones.
//  Task Force Kestrel (military): the Idylwyld checkpoint (turf.js) + a Downtown command post (jersey chevron, humvee, radio mast, floodlight)
//  and a Varsity View supply depot (tents, drums, generator, pallets). The Killer Clowns: a striped Big Top on the Exhibition midway, a
//  clown-car pile-up with a bunting stage in Buena Vista and a freak-show wagon yard in Pleasant Hill. No colliders (like the checkpoint's
//  sandbags): they sit on a clear off-road lot found at run time, 9+ m from any road/building, and face the nearest street.
import * as THREE from 'three';
import { psxMaterial } from './psx.js';

const MM = new Map(); const pm = (c) => { let m = MM.get(c); if (!m) MM.set(c, m = psxMaterial({ tint: c })); return m; };
const box = (g, w, h, d, x, y, z, c, ry = 0) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), pm(c)); o.position.set(x, y + h / 2, z); o.rotation.y = ry; g.add(o); return o; };
const cyl = (g, r0, r1, h, x, y, z, c, seg = 8) => { const o = new THREE.Mesh(new THREE.CylinderGeometry(r0, r1, h, seg), pm(c)); o.position.set(x, y + h / 2, z); g.add(o); return o; };
const tex = (w, h, draw) => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const T = new THREE.CanvasTexture(c); T.colorSpace = THREE.SRGBColorSpace; T.magFilter = THREE.NearestFilter; T.wrapS = T.wrapT = THREE.RepeatWrapping; return T; };
const stripeTex = (a, b, n = 8) => tex(128, 16, (g, w, h) => { for (let i = 0; i < n; i++) { g.fillStyle = i % 2 ? b : a; g.fillRect(i * w / n, 0, w / n + 1, h); } });
const signMesh = (lines, w, h, bg, fg, band, face = false) => {
  const T = tex(256, 128, (g) => { g.fillStyle = bg; g.fillRect(0, 0, 256, 128); g.fillStyle = band; g.fillRect(0, 0, 256, 34); g.fillStyle = '#fff'; g.font = 'bold 24px Questrial, sans-serif'; g.textAlign = 'center'; g.fillText(lines[0], 128, 26);
    g.fillStyle = fg; g.font = 'bold 19px Questrial, sans-serif'; lines.slice(1, 4).forEach((l, i) => g.fillText(l, face ? 150 : 128, 62 + i * 24));
    if (face) { g.fillStyle = '#f4ecd4'; g.beginPath(); g.arc(40, 80, 26, 0, 7); g.fill(); g.fillStyle = '#e83e92'; g.beginPath(); g.arc(40, 80, 7, 0, 7); g.fill(); g.fillStyle = '#58c850'; g.fillRect(16, 56, 14, 10); g.fillRect(50, 56, 14, 10); g.fillStyle = '#111'; g.fillRect(28, 76, 5, 5); g.fillRect(48, 76, 5, 5); g.fillStyle = '#c01818'; g.beginPath(); g.arc(40, 92, 10, 0, Math.PI); g.fill(); } });
  const o = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: T })); const b = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: T })); b.rotation.y = Math.PI; b.position.z = -0.02; const g = new THREE.Group(); g.add(o, b); return g; };

// ---------- shared pieces ----------
function sandbags(g, r, from, to, n) { for (let i = 0; i < n; i++) { const a = from + (to - from) * i / n; for (let k = 0; k < 2; k++) box(g, 0.7, 0.28, 0.4, Math.cos(a) * r, k * 0.28, Math.sin(a) * r, 0x8a7a58, -a); } }
function tent(g, x, z, r, h, c, ry = 0) { const t = new THREE.Mesh(new THREE.CylinderGeometry(0.01, r, h, 4, 1), pm(c)); t.position.set(x, h / 2, z); t.rotation.y = Math.PI / 4 + ry; g.add(t); box(g, r * 1.4, 0.9, r * 1.4, x, 0, z, c, ry); return t; }
function jersey(g, x, z, ry) { box(g, 3.0, 0.8, 0.5, x, 0, z, 0x9a9a92, ry); box(g, 3.0, 0.3, 0.8, x, 0, z, 0x8e8e86, ry); }
function crates(g, x, z) { for (const [a, b, k] of [[0, 0, 0], [0.8, 0.2, 0], [0.35, 0.05, 1]]) box(g, 0.7, 0.5, 0.6, x + a, k * 0.5, z + b, k ? 0x4a5a34 : 0x3a4a2a); }
function mast(g, x, z, h) { cyl(g, 0.05, 0.08, h, x, 0, z, 0x3a3a3a, 6); box(g, 0.9, 0.06, 0.06, x, h - 1.0, z, 0x3a3a3a); box(g, 0.9, 0.06, 0.06, x, h - 2.0, z, 0x3a3a3a); const d = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.05, 0.25, 8), pm(0xb8b8b0)); d.position.set(x + 0.3, h - 0.3, z); d.rotation.z = 1.2; g.add(d); }
function flood(g, x, z) { cyl(g, 0.07, 0.1, 5.0, x, 0, z, 0x34382a, 6); const l = box(g, 0.9, 0.35, 0.35, x, 5.0, z, 0x34382a); const m = new THREE.Mesh(new THREE.PlaneGeometry(0.8, 0.28), new THREE.MeshBasicMaterial({ color: 0xfff0c0 })); m.position.set(x, 5.18, z + 0.19); g.add(m); void l; }
function humvee(g, x, z, ry) { const h = new THREE.Group(); h.position.set(x, 0, z); h.rotation.y = ry; g.add(h);
  box(h, 4.4, 0.75, 2.0, 0, 0.45, 0, 0x4e5434); box(h, 2.4, 0.7, 1.8, -0.2, 1.2, 0, 0x4a5030); const w = new THREE.Mesh(new THREE.PlaneGeometry(0.01, 0.01)); void w;
  box(h, 0.06, 0.45, 1.5, 0.95, 1.3, 0, 0x2a3a44);   // windscreen
  for (const [a, b] of [[-1.4, 1.0], [1.4, 1.0], [-1.4, -1.0], [1.4, -1.0]]) { const t = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.46, 0.36, 10), pm(0x1c1c1c)); t.rotation.x = Math.PI / 2; t.position.set(a, 0.46, b * 1.0); h.add(t); }
  box(h, 0.12, 0.12, 1.4, -2.1, 0.85, 0, 0x2e3022); box(h, 0.5, 0.5, 0.5, -0.6, 1.9, 0, 0x34382a); cyl(h, 0.05, 0.05, 0.9, -0.2, 1.9, 0, 0x222222, 6).rotation.z = Math.PI / 2;   // roof MG
  return h; }
function drums(g, x, z) { for (const [a, b, c] of [[0, 0, 0x7a2a1e], [0.7, 0.1, 0x3a5a2a], [0.3, 0.7, 0x7a2a1e], [-0.5, 0.6, 0x3a5a2a]]) cyl(g, 0.3, 0.3, 0.9, x + a, 0, z + b, c, 8); }
function wire(g, x, z, n) { for (let i = 0; i < n; i++) { const t = new THREE.Mesh(new THREE.TorusGeometry(0.4, 0.02, 4, 8), pm(0x6a6a66)); t.position.set(x + i * 0.7, 0.4, z); t.rotation.y = Math.PI / 2; g.add(t); } }
function generator(g, x, z) { box(g, 1.2, 0.8, 0.7, x, 0, z, 0x6a7a3a); box(g, 0.3, 0.3, 0.3, x + 0.3, 0.8, z, 0x2a2a2a); cyl(g, 0.04, 0.04, 0.6, x - 0.4, 0.8, z, 0x2a2a2a, 5); }
function pallets(g, x, z) { for (const [a, b, h] of [[0, 0, 1], [0.1, 0.1, 2]]) box(g, 1.2, 0.14, 1.0, x + a, 0, z + b, 0x8a6a3a); box(g, 1.0, 0.7, 0.8, x, 0.14, z, 0x5a6a3a); box(g, 0.9, 0.6, 0.7, x + 0.1, 0.84, z + 0.05, 0x6a7a44); }

function kestrel(variant) {
  const g = new THREE.Group();
  if (variant === 'command') {   // Downtown: a chevron of jersey barriers, the command tent, a humvee under a floodlight and a radio mast
    jersey(g, -3.2, -2.2, 0.5); jersey(g, 0.2, -3.0, 0.1); jersey(g, 3.6, -2.2, -0.5);
    tent(g, -4.2, 3.2, 2.6, 2.4, 0x4e5434, 0.2); crates(g, -1.0, 3.6); mast(g, -6.8, 0.6, 7.5); flood(g, 4.4, 1.6); humvee(g, 2.0, 4.2, 0.18); wire(g, -2.6, -4.0, 5);
    const s = signMesh(['CHECKPOINT', 'TF KESTREL · C2', 'AUTHORISED PERSONNEL', 'turn back'], 1.9, 0.95, '#e8e4d8', '#1a1a1a', '#b02018'); s.position.set(0.6, 1.9, -3.6); g.add(s); box(g, 0.07, 1.4, 0.07, 0.6, 0, -3.6, 0x3a3a3a);
  } else {   // Varsity View: the supply depot
    tent(g, -3.8, 1.0, 3.0, 2.8, 0x5a6a3e, 0.1); tent(g, 3.4, 0.4, 2.4, 2.4, 0x4e5434, -0.3); pallets(g, -0.2, 3.6); pallets(g, 1.4, 3.9); drums(g, 6.4, 3.0); generator(g, 3.6, 3.8); flood(g, -6.6, 3.4); sandbags(g, 6.0, Math.PI * 0.1, Math.PI * 0.9, 12); mast(g, 0.4, -3.4, 6.0); wire(g, -5.0, 5.4, 6);
    const s = signMesh(['SUPPLY DEPOT', 'TF KESTREL · LOGISTICS', 'authorised only', 'no weapons past here'], 1.9, 0.95, '#e8e4d8', '#1a1a1a', '#3a4a2a'); s.position.set(-1.6, 1.8, 6.4); g.add(s); box(g, 0.07, 1.3, 0.07, -1.6, 0, 6.4, 0x3a3a3a);
  }
  return g;
}

const CLOWN = [0xe83e92, 0x58c850, 0xf4d838, 0x3a9ae8, 0xe8e8e0, 0xc01818];
function bigTop(g, x, z, r, h) { const T = stripeTex('#c01818', '#f4ecd4', 12); T.repeat.set(1, 1);
  const wall = new THREE.Mesh(new THREE.CylinderGeometry(r, r, h * 0.45, 12, 1, true), new THREE.MeshBasicMaterial({ map: T, side: THREE.DoubleSide })); wall.position.set(x, h * 0.225, z); g.add(wall);
  const roof = new THREE.Mesh(new THREE.ConeGeometry(r * 1.08, h * 0.6, 12), new THREE.MeshBasicMaterial({ map: stripeTex('#c01818', '#f4ecd4', 12) })); roof.position.set(x, h * 0.45 + h * 0.3, z); g.add(roof);
  const mastTop = cyl(g, 0.06, 0.06, h * 0.45, x, h * 1.05, z, 0x3a3a3a, 5); void mastTop; const fl = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 0.5), new THREE.MeshBasicMaterial({ color: 0xe83e92, side: THREE.DoubleSide })); fl.position.set(x + 0.5, h * 1.42, z); g.add(fl);
  const dr = new THREE.Mesh(new THREE.PlaneGeometry(r * 0.55, h * 0.4), new THREE.MeshBasicMaterial({ color: 0x1a0a0a, side: THREE.DoubleSide })); dr.position.set(x, h * 0.2, z + r - 0.02); g.add(dr); }
function balloons(g, x, z, n = 7) { for (let i = 0; i < n; i++) { const c = CLOWN[i % CLOWN.length], a = i * 2.4, dx = Math.cos(a) * 0.5, dz = Math.sin(a) * 0.5, hh = 3.0 + (i % 3) * 0.5; const b = new THREE.Mesh(new THREE.SphereGeometry(0.34, 7, 5), new THREE.MeshBasicMaterial({ color: c })); b.position.set(x + dx, hh, z + dz); b.scale.y = 1.2; g.add(b); const s = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, hh - 0.2, 3), new THREE.MeshBasicMaterial({ color: 0xcccccc })); s.position.set(x + dx * 0.5, (hh - 0.2) / 2, z + dz * 0.5); g.add(s); } box(g, 0.4, 0.3, 0.4, x, 0, z, 0x6a4a30); }
function ticketBooth(g, x, z, ry) { const b = new THREE.Group(); b.position.set(x, 0, z); b.rotation.y = ry; g.add(b); box(b, 1.6, 2.0, 1.2, 0, 0, 0, 0xb02020); box(b, 1.2, 0.8, 0.05, 0, 1.0, 0.6, 0x1a1a1a);
  const aw = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.08, 1.0), new THREE.MeshBasicMaterial({ map: stripeTex('#f4d838', '#e83e92', 8) })); aw.position.set(0, 2.1, 0.7); aw.rotation.x = 0.25; b.add(aw);
  const s = signMesh(['TICKETS', 'ONE BOTTLE CAP', 'HA HA HA', ''], 1.3, 0.65, '#f4ecd4', '#c01818', '#58c850'); s.position.set(0, 2.6, 0.2); b.add(s); }
function popcorn(g, x, z, ry) { const c = new THREE.Group(); c.position.set(x, 0, z); c.rotation.y = ry; g.add(c); box(c, 1.3, 0.8, 0.8, 0, 0.35, 0, 0xc01818); box(c, 1.1, 0.7, 0.7, 0, 1.15, 0, 0xcfe8f0); box(c, 1.4, 0.08, 0.9, 0, 1.9, 0, 0xf4ecd4);
  for (const s of [-0.5, 0.5]) { const w = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.35, 0.1, 8), pm(0x222222)); w.rotation.x = Math.PI / 2; w.position.set(s, 0.35, 0.45); c.add(w); } for (let i = 0; i < 6; i++) box(c, 0.16, 0.14, 0.16, -0.3 + (i % 3) * 0.28, 1.5, -0.1 + (i >> 1) * 0.06, 0xf4ecd4); }
function clownCar(g, x, z, ry) { const c = new THREE.Group(); c.position.set(x, 0, z); c.rotation.y = ry; g.add(c); box(c, 2.6, 0.7, 1.4, 0, 0.35, 0, 0xf4d838); box(c, 1.3, 0.6, 1.3, -0.1, 1.05, 0, 0xe83e92); box(c, 0.1, 0.5, 1.1, 0.55, 1.1, 0, 0x2a3a44);
  for (const [a, b] of [[-0.9, 0.7], [0.9, 0.7], [-0.9, -0.7], [0.9, -0.7]]) { const t = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.3, 0.2, 8), pm(0x1c1c1c)); t.rotation.x = Math.PI / 2; t.position.set(a, 0.32, b); c.add(t); }
  box(c, 0.9, 0.04, 0.8, -1.5, 0.7, 0.9, 0x58c850, 0.5); box(c, 0.7, 0.08, 0.9, 1.9, 0.5, -0.4, 0x3a9ae8);   // an open door and a fallen bumper
  for (let i = 0; i < 4; i++) { const sh = box(c, 0.5, 0.16, 0.22, -2.6 - i * 0.5, 0, 0.8 - i * 0.4, CLOWN[i], 0.4 * i); void sh; } }
function bunting(g, ax, az, bx, bz, h) { cyl(g, 0.05, 0.05, h, ax, 0, az, 0x6a4a30, 5); cyl(g, 0.05, 0.05, h, bx, 0, bz, 0x6a4a30, 5); const n = 9; for (let i = 1; i < n; i++) { const t = i / n, x = ax + (bx - ax) * t, z = az + (bz - az) * t, y = h - 0.15 - Math.sin(t * Math.PI) * 0.45; const f = new THREE.Mesh(new THREE.ConeGeometry(0.2, 0.42, 3), new THREE.MeshBasicMaterial({ color: CLOWN[i % CLOWN.length], side: THREE.DoubleSide })); f.position.set(x, y - 0.2, z); f.rotation.x = Math.PI; g.add(f); } }
function wagon(g, x, z, ry) { const w = new THREE.Group(); w.position.set(x, 0, z); w.rotation.y = ry; g.add(w); box(w, 4.6, 2.2, 2.0, 0, 0.6, 0, 0xb02020); box(w, 4.7, 0.25, 2.1, 0, 2.8, 0, 0xf4d838); box(w, 4.7, 0.2, 0.2, 0, 1.6, 1.02, 0x58c850);
  for (const a of [-1.4, 1.4]) for (const b of [-1.05, 1.05]) { const t = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.55, 0.14, 10), pm(0x5a3a1a)); t.rotation.x = Math.PI / 2; t.position.set(a, 0.55, b); w.add(t); }
  const s = signMesh(['FREAK SHOW', 'SEE THE LAST LIVING SURVIVOR', 'HA HA HA', ''], 3.2, 1.0, '#2a0a2a', '#f4d838', '#e83e92'); s.position.set(0, 3.4, 1.06); w.add(s); box(w, 0.9, 1.2, 0.1, 1.2, 0.7, 1.06, 0x1a0a0a);
  for (const s2 of [-1.4, -0.4]) { box(w, 0.8, 0.8, 0.8, s2 + 0.2, 0.0, 2.6, 0x7a6a50); for (let i = 0; i < 4; i++) box(w, 0.03, 0.8, 0.03, s2 + 0.2 - 0.3 + i * 0.2, 0.0, 3.01, 0x2a2a2a); } }
function dice(g, x, z) { box(g, 1.1, 1.1, 1.1, x, 0, z, 0xf4ecd4, 0.5); for (const [a, b] of [[0, 0.56], [0.3, 0.56], [-0.3, 0.56]]) { const d = new THREE.Mesh(new THREE.CircleGeometry(0.09, 6), new THREE.MeshBasicMaterial({ color: 0xc01818 })); d.position.set(x + a * Math.cos(0.5) + 0.56 * Math.sin(0.5), 0.6 + b - 0.56, z - a * Math.sin(0.5) + 0.56 * Math.cos(0.5)); d.rotation.y = 0.5; g.add(d); } }

function circus(variant) {
  const g = new THREE.Group();
  if (variant === 'bigtop') { bigTop(g, -1, 0, 4.0, 5.6); balloons(g, 5.2, 3.0); popcorn(g, 4.8, -2.8, -0.6); ticketBooth(g, -5.8, 4.4, 0.4); bunting(g, -6.5, -3.0, 5.5, -4.6, 3.8);
    const s = signMesh(['KILLER CLOWNS', 'THE BIG TOP', 'ONE NIGHT ONLY', 'HA HA HA'], 2.4, 1.2, '#2a0a2a', '#f4d838', '#c01818', true); s.position.set(1.4, 2.2, 5.6); g.add(s); box(g, 0.08, 1.7, 0.08, 1.4, 0, 5.6, 0x3a3a3a); }
  else if (variant === 'carpile') { clownCar(g, -1.0, 0.5, 0.35); bunting(g, -5.5, 3.0, 5.5, 3.6, 4.0); balloons(g, 4.8, -2.0, 6); popcorn(g, -4.4, -2.4, 0.6); box(g, 4.8, 0.5, 3.2, 3.0, 0, 3.4, 0x7a4a2a);   // low stage
    const s = signMesh(['KILLER CLOWNS', 'BUENA VISTA', 'FREE BALLOONS', 'HA HA HA'], 2.4, 1.2, '#2a0a2a', '#58c850', '#e83e92', true); s.position.set(0.6, 2.2, -4.6); g.add(s); box(g, 0.08, 1.7, 0.08, 0.6, 0, -4.6, 0x3a3a3a); dice(g, 5.6, 0.6); }
  else { wagon(g, 0, 0, 0.1); bunting(g, -5.6, 3.4, 5.4, 3.0, 4.2); balloons(g, 5.8, 3.4, 5); dice(g, -5.0, -1.4); dice(g, -4.0, -2.4); popcorn(g, 4.6, -2.8, -0.4);
    const s = signMesh(['KILLER CLOWNS', 'PLEASANT HILL', 'KEEP OUT', 'HA HA HA'], 2.4, 1.2, '#2a0a2a', '#e83e92', '#3a9ae8', true); s.position.set(-0.8, 2.2, 6.0); g.add(s); box(g, 0.08, 1.7, 0.08, -0.8, 0, 6.0, 0x3a3a3a); }
  return g;
}

// the set each zone gets (Idylwyld keeps its own checkpoint in turf.js)
export const SETS = { t_downtown: () => kestrel('command'), t_varsity: () => kestrel('depot'), t_clowns: () => circus('bigtop'), t_buenavista: () => circus('carpile'), t_pleasant: () => circus('wagon') };
