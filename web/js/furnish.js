// m73i 2009 HOUSE FURNISHINGS for the break-in interiors (breakins.js layouts). Decoration only — no colliders, no walkable tops — so the
// layouts' floors, stairs and loot stay exactly as tested. PS1 style: boxes, a few cylinders, 64–128 px canvas textures (nearest-filtered).
// Pocket coordinates (u east, v north of the house door side, z up); `dir` is the way the object FACES: '+u' '-u' '+v' '-v'.
import * as THREE from 'three';

const RY = { '-v': 0, '+v': Math.PI, '+u': Math.PI / 2, '-u': -Math.PI / 2 };
const tex = (w, h, draw) => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const T = new THREE.CanvasTexture(c); T.colorSpace = THREE.SRGBColorSpace; T.magFilter = THREE.NearestFilter; T.minFilter = THREE.NearestFilter; return T; };
let TX = null;
function textures() { if (TX) return TX; TX = {};
  TX.land = tex(96, 64, (g, w, h) => { g.fillStyle = '#9ac4e0'; g.fillRect(0, 0, w, h); g.fillStyle = '#e8d890'; g.fillRect(0, 40, w, 24); g.fillStyle = '#c8b060'; g.fillRect(0, 50, w, 14); g.fillStyle = '#f4e8a8'; g.beginPath(); g.arc(70, 18, 8, 0, 7); g.fill(); g.fillStyle = '#e8e4d8'; g.fillRect(18, 22, 10, 20); g.fillRect(14, 20, 18, 4); g.fillStyle = '#8a8478'; g.fillRect(20, 26, 3, 3); });   // prairie + a grain elevator
  TX.fam = tex(64, 80, (g, w, h) => { g.fillStyle = '#d8c8a8'; g.fillRect(0, 0, w, h); for (const [x, y, r, c] of [[20, 30, 9, '#e8c8a0'], [44, 30, 9, '#e0b890'], [32, 50, 6, '#f0d0b0']]) { g.fillStyle = c; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); g.fillStyle = '#3a2a1e'; g.fillRect(x - r, y - r, r * 2, 4); } g.fillStyle = '#4a5a7a'; g.fillRect(10, 42, 20, 38); g.fillStyle = '#8a3a3a'; g.fillRect(34, 42, 22, 38); });
  TX.abs = tex(64, 64, (g, w, h) => { g.fillStyle = '#f0e8d8'; g.fillRect(0, 0, w, h); g.fillStyle = '#c8402a'; g.fillRect(8, 10, 26, 26); g.fillStyle = '#2a5a8a'; g.beginPath(); g.arc(40, 38, 16, 0, 7); g.fill(); g.fillStyle = '#e8b830'; g.fillRect(6, 44, 40, 8); });
  TX.pen = tex(64, 48, (g, w, h) => { g.fillStyle = '#1a6a3a'; g.beginPath(); g.moveTo(0, 4); g.lineTo(w, 24); g.lineTo(0, 44); g.closePath(); g.fill(); g.fillStyle = '#f4f0e0'; g.font = 'bold 12px Questrial, sans-serif'; g.fillText('GO', 6, 20); g.fillText('GREEN', 6, 34); });   // a generic green-and-white pennant
  TX.cal = tex(48, 64, (g, w, h) => { g.fillStyle = '#f4f0e0'; g.fillRect(0, 0, w, h); g.fillStyle = '#b02020'; g.fillRect(0, 0, w, 14); g.fillStyle = '#fff'; g.font = 'bold 10px Questrial, sans-serif'; g.fillText('DEC 2009', 4, 11); g.fillStyle = '#222'; for (let r = 0; r < 5; r++) for (let c = 0; c < 7; c++) g.fillRect(4 + c * 6, 20 + r * 8, 3, 3); });
  TX.rug1 = tex(64, 48, (g, w, h) => { g.fillStyle = '#6a2a22'; g.fillRect(0, 0, w, h); g.fillStyle = '#d8b878'; g.fillRect(3, 3, w - 6, h - 6); g.fillStyle = '#7a3a2a'; g.fillRect(6, 6, w - 12, h - 12); for (let i = 0; i < 4; i++) { g.fillStyle = i % 2 ? '#d8b878' : '#2a4a5a'; g.beginPath(); g.moveTo(w / 2 + (i - 1.5) * 12, h / 2 - 9); g.lineTo(w / 2 + (i - 1.5) * 12 + 7, h / 2); g.lineTo(w / 2 + (i - 1.5) * 12, h / 2 + 9); g.lineTo(w / 2 + (i - 1.5) * 12 - 7, h / 2); g.fill(); } });
  TX.rug2 = tex(64, 48, (g, w, h) => { g.fillStyle = '#3a5a6a'; g.fillRect(0, 0, w, h); g.fillStyle = '#e8e0cc'; g.fillRect(4, 4, w - 8, h - 8); g.fillStyle = '#5a7a8a'; for (let i = 0; i < 6; i++) g.fillRect(8 + i * 9, 8, 4, h - 16); });
  TX.card = tex(64, 48, (g, w, h) => { const c = ['#e8e8e8', '#e8e830', '#30e8e8', '#30e830', '#e830e8', '#e83030', '#3030e8']; c.forEach((k, i) => { g.fillStyle = k; g.fillRect(i * w / 7, 0, w / 7 + 1, h * 0.7); }); g.fillStyle = '#101010'; g.fillRect(0, h * 0.7, w, h * 0.3); g.fillStyle = '#d0d0d0'; g.fillRect(4, h * 0.78, 18, 4); });   // CRT test card
  TX.books = tex(64, 48, (g, w, h) => { g.fillStyle = '#3a2a1e'; g.fillRect(0, 0, w, h); for (let r = 0; r < 3; r++) { let x = 2; while (x < w - 4) { const bw = 3 + ((x * 7 + r * 5) % 4), c = ['#8a2a22', '#2a4a6a', '#6a6a2a', '#4a2a5a', '#d0c8a0', '#2a5a3a'][(x + r * 3) % 6]; g.fillStyle = c; g.fillRect(x, 3 + r * 15, bw, 12 - ((x + r) % 3)); x += bw + 1; } g.fillStyle = '#5a4a32'; g.fillRect(0, 15 + r * 15, w, 2); } });
  TX.clock = tex(32, 32, (g) => { g.fillStyle = '#f4f0e0'; g.beginPath(); g.arc(16, 16, 14, 0, 7); g.fill(); g.strokeStyle = '#222'; g.lineWidth = 2; g.stroke(); g.beginPath(); g.moveTo(16, 16); g.lineTo(16, 7); g.moveTo(16, 16); g.lineTo(23, 18); g.stroke(); });
  return TX; }
export const ART = ['land', 'fam', 'abs', 'pen'];

export function makeFurnisher(K, M) {
  const T = textures(); const g = (u, v, z, dir) => { const o = new THREE.Group(); K.add(o, u, v, z, RY[dir || '-v']); return o; };
  const bx = (p, w, h, d, x, y, z, c) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), typeof c === 'number' ? M(c) : c); o.position.set(x, y + h / 2, z); p.add(o); return o; };
  const bas = (map, c = 0xffffff, side = THREE.FrontSide) => new THREE.MeshBasicMaterial({ map, color: c, side });
  const F = {
    // framed picture on a wall: (u, v) is the wall-surface point, dir the way it faces into the room
    frame(u, v, z, w, h, dir, art) { const p = g(u, v, z, dir); bx(p, w + 0.1, h + 0.1, 0.04, 0, -(h + 0.1) / 2, 0.02, 0x4a3420); const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), bas(T[art] || T.land)); m.position.set(0, 0, 0.045); p.add(m); return p; },
    pennant(u, v, z, dir) { const p = g(u, v, z, dir); const m = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 0.55), new THREE.MeshBasicMaterial({ map: T.pen, side: THREE.DoubleSide, transparent: true })); m.position.set(0, 0, 0.02); p.add(m); },
    calendar(u, v, z, dir) { const p = g(u, v, z, dir); const m = new THREE.Mesh(new THREE.PlaneGeometry(0.34, 0.45), bas(T.cal)); m.position.set(0, 0, 0.02); p.add(m); },
    clock(u, v, z, dir) { const p = g(u, v, z, dir); const m = new THREE.Mesh(new THREE.PlaneGeometry(0.34, 0.34), bas(T.clock)); m.position.set(0, 0, 0.02); p.add(m); },
    // a window with a bright prairie-sky pane, mullions, curtains and a sill
    win(u, v, z, w, h, dir, curt = 0xa8584a) { const p = g(u, v, z, dir); const pane = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: 0xcfe2f0 })); pane.position.set(0, h / 2, 0.02); p.add(pane);
      bx(p, w + 0.12, 0.06, 0.08, 0, -0.06, 0.04, 0xe8e4dc); bx(p, w + 0.12, 0.06, 0.06, 0, h, 0.03, 0xe8e4dc); bx(p, 0.06, h, 0.06, -w / 2 - 0.03, 0, 0.03, 0xe8e4dc); bx(p, 0.06, h, 0.06, w / 2 + 0.03, 0, 0.03, 0xe8e4dc); bx(p, 0.04, h, 0.04, 0, 0, 0.05, 0xe8e4dc); bx(p, w, 0.04, 0.04, 0, h / 2, 0.05, 0xe8e4dc);
      bx(p, 0.26, h + 0.2, 0.07, -w / 2 - 0.18, -0.05, 0.08, curt); bx(p, 0.26, h + 0.2, 0.07, w / 2 + 0.18, -0.05, 0.08, curt); bx(p, w + 0.8, 0.05, 0.05, 0, h + 0.18, 0.08, 0x4a3420); return p; },
    rug(u0, v0, u1, v1, z, art) { const m = new THREE.Mesh(new THREE.PlaneGeometry(u1 - u0, v1 - v0), bas(T[art], 0xffffff)); m.rotation.x = -Math.PI / 2; K.add(m, (u0 + u1) / 2, (v0 + v1) / 2, z, 0); return m; },
    // a 2009 CRT television with rabbit ears and a VCR/DVD under it; (u, v, zTop) is the top of the stand
    crt(u, v, zTop, dir, s = 1) { const p = g(u, v, zTop, dir); p.scale.setScalar(s); const t = new THREE.Group(); t.position.y = 0.1; p.add(t);
      bx(t, 0.78, 0.6, 0.46, 0, 0, -0.02, 0x2a2a2e); bx(t, 0.5, 0.42, 0.34, 0, 0.09, -0.4, 0x24242a); bx(t, 0.82, 0.64, 0.05, 0, -0.02, 0.22, 0x3a3a3e); bx(t, 0.2, 0.05, 0.05, 0.25, 0.02, 0.26, 0x5a5a5e);
      const scr = new THREE.Mesh(new THREE.PlaneGeometry(0.58, 0.44), new THREE.MeshBasicMaterial({ map: T.card, side: THREE.DoubleSide })); scr.position.set(-0.06, 0.3, 0.255); t.add(scr);
      for (const k of [-1, 1]) { const e = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.55, 4), M(0x9a9a9a)); e.position.set(k * 0.15, 0.6 + 0.24, -0.1); e.rotation.z = -k * 0.55; t.add(e); }
      bx(t, 0.46, 0.08, 0.3, 0, 0.6, -0.1, 0x2a2a2e); bx(p, 0.5, 0.08, 0.36, 0, 0, 0.02, 0x1a1a1e); bx(p, 0.14, 0.02, 0.02, 0.12, 0.03, 0.21, 0xd04030); return p; },
    // a sofa's cushions, arms, back and a throw pillow on top of the existing seat box: {u,v} seat centre, long × deep, axis of the long side, back = side of the back (-1 lower / +1 higher coordinate)
    sofa(o) { const { u, v, long, deep, axis, back, z, sh, col = 0x6a7a56, acc = 0xb8402a, addBack } = o; const n = Math.max(2, Math.round(long / 0.8)), cl = long / n - 0.06, p = new THREE.Group(); const toUV = (a, b) => axis === 'u' ? [u + a, v + b] : [u + b, v + a];
      for (let i = 0; i < n; i++) { const a = -long / 2 + (i + 0.5) * long / n, b = back * -0.1; const [x, y] = toUV(a, b); const w = axis === 'u' ? cl : deep - 0.28, d = axis === 'u' ? deep - 0.28 : cl; const c = new THREE.Mesh(new THREE.BoxGeometry(w, 0.15, d), M(col + 0x0a0a0a)); c.position.copy(K.P(x, y, z + sh + 0.075)); K.add(c, x, y, z + sh + 0.075, 0); }
      for (const e of [-1, 1]) { const [x, y] = toUV(e * (long / 2 - 0.09), 0); const w = axis === 'u' ? 0.18 : deep, d = axis === 'u' ? deep : 0.18; const a = new THREE.Mesh(new THREE.BoxGeometry(w, 0.3, d), M(col - 0x080808)); K.add(a, x, y, z + sh + 0.15, 0); }
      if (addBack) { const [x, y] = toUV(0, back * (deep / 2 - 0.1)); const w = axis === 'u' ? long : 0.2, d = axis === 'u' ? 0.2 : long; const b = new THREE.Mesh(new THREE.BoxGeometry(w, 0.42, d), M(col - 0x101010)); K.add(b, x, y, z + sh + 0.21, 0); }
      { const [x, y] = toUV(-long / 2 + 0.38, back * -0.0); const w = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.34, 0.1), M(acc)); K.add(w, x, y, z + sh + 0.32, axis === 'u' ? 0.3 : 1.9); }
      return p; },
    plant(u, v, z, h = 1.1) { const p = g(u, v, z, '-v'); const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.15, 0.32, 8), M(0xa85a3a)); pot.position.y = 0.16; p.add(pot); const soil = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 0.03, 8), M(0x3a2a1e)); soil.position.y = 0.33; p.add(soil);
      for (let i = 0; i < 5; i++) { const a = i * 1.26, l = new THREE.Mesh(new THREE.ConeGeometry(0.16, h * 0.6, 4), M(0x3a7a3a)); l.position.set(Math.cos(a) * 0.12, 0.32 + h * 0.3, Math.sin(a) * 0.12); l.rotation.set(Math.sin(a) * 0.3, 0, -Math.cos(a) * 0.3); p.add(l); } return p; },
    books(u, v, z, w, h, dir) { const p = g(u, v, z, dir); const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), bas(T.books)); m.position.set(0, h / 2, 0.01); p.add(m); },
    ceilLamp(u, v, zCeil) { const p = g(u, v, zCeil, '-v'); const d = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.07, 10), new THREE.MeshBasicMaterial({ color: 0xfff0c8 })); d.position.y = -0.04; p.add(d); bx(p, 0.06, 0.1, 0.06, 0, -0.1, 0, 0x6a6a62); },
    chairBack(u, v, z, dir) { const p = g(u, v, z, dir); bx(p, 0.4, 0.5, 0.05, 0, 0, 0, 0x5a4028); },
    stove(u, v, z, dir) { const p = g(u, v, z, dir); bx(p, 0.6, 0.03, 0.58, 0, 0, 0, 0xe0dcd0); for (const [a, b] of [[-0.14, -0.14], [0.14, -0.14], [-0.14, 0.14], [0.14, 0.14]]) { const c = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.02, 8), M(0x1a1a1a)); c.position.set(a, 0.04, b); p.add(c); }
      bx(p, 0.58, 0.08, 0.06, 0, 0.0, -0.31, 0x1a1a1a); const dr = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.5), new THREE.MeshBasicMaterial({ color: 0x8a8a86, side: THREE.DoubleSide })); dr.position.set(0, -0.45, 0.31); dr.rotation.y = 0; p.add(dr); const win = new THREE.Mesh(new THREE.PlaneGeometry(0.3, 0.18), new THREE.MeshBasicMaterial({ color: 0x1a1a1e, side: THREE.DoubleSide })); win.position.set(0, -0.42, 0.315); p.add(win); },
    sink(u, v, z, dir) { const p = g(u, v, z, dir); bx(p, 0.55, 0.03, 0.5, 0, 0, 0, 0xb8b8b4); bx(p, 0.42, 0.02, 0.36, 0, 0.02, 0, 0x2a2a2e); const f = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.28, 5), M(0xc8c8c8)); f.position.set(0, 0.17, -0.2); p.add(f); bx(p, 0.03, 0.03, 0.18, 0, 0.3, -0.12, 0xc8c8c8); },
    microwave(u, v, z, dir) { const p = g(u, v, z, dir); bx(p, 0.5, 0.3, 0.38, 0, 0, 0, 0xd8d8d2); bx(p, 0.34, 0.2, 0.02, -0.04, 0.05, 0.2, 0x1a1a1e); bx(p, 0.1, 0.22, 0.02, 0.17, 0.04, 0.2, 0x5a5a56); },
    toaster(u, v, z, dir) { const p = g(u, v, z, dir); bx(p, 0.28, 0.17, 0.17, 0, 0, 0, 0xc0c0bc); bx(p, 0.2, 0.03, 0.06, 0, 0.17, 0, 0x2a2a2a); },
    uppers(u, v, z, w, d, dir) { const p = g(u, v, z, dir); bx(p, w, 0.7, d, 0, 0, 0, 0x8a6a48); for (let i = 1; i < Math.round(w / 0.5); i++) bx(p, 0.012, 0.66, 0.02, -w / 2 + i * w / Math.round(w / 0.5), 0.02, -d / 2 - 0.005, 0x4a3420); },
    note(u, v, z, dir, c) { const p = g(u, v, z, dir); const m = new THREE.Mesh(new THREE.PlaneGeometry(0.1, 0.12), new THREE.MeshBasicMaterial({ color: c, side: THREE.DoubleSide })); m.position.z = 0.01; p.add(m); },
    table(u, v, z, c1 = 0xe8e0c8) { const p = g(u, v, z, '-v'); bx(p, 0.7, 0.01, 0.3, 0, 0, 0, c1); const vz = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.04, 0.2, 6), M(0x4a7aa8)); vz.position.y = 0.11; p.add(vz); for (let i = 0; i < 3; i++) { const f = new THREE.Mesh(new THREE.SphereGeometry(0.05, 5, 4), new THREE.MeshBasicMaterial({ color: [0xe84a6a, 0xf4d838, 0xe8e8e8][i] })); f.position.set((i - 1) * 0.05, 0.28 + (i % 2) * 0.03, 0); p.add(f); } },
    // bed dressing: headboard, two pillows; (u, v) the head-end centre, dir the way the bed's foot points
    headboard(u, v, z, w, dir, col = 0x5a3a24) { const p = g(u, v, z, dir); bx(p, w, 0.8, 0.08, 0, 0, 0, col); },
    nightstand(u, v, z) { const p = g(u, v, z, '-v'); bx(p, 0.44, 0.5, 0.4, 0, 0, 0, 0x6a4a30); bx(p, 0.1, 0.2, 0.1, 0, 0.5, 0, 0xe8d8b0); const sh = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.2, 8, 1, true), new THREE.MeshBasicMaterial({ color: 0xf0dca0, side: THREE.DoubleSide })); sh.position.y = 0.8; p.add(sh); bx(p, 0.12, 0.05, 0.08, 0.1, 0.5, 0.1, 0x2a2a2a); },
    toilet(u, v, z, dir) { const p = g(u, v, z, dir); const b = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.15, 0.4, 8), M(0xf0f0ea)); b.position.set(0, 0.2, 0.05); p.add(b); bx(p, 0.42, 0.38, 0.16, 0, 0.35, -0.18, 0xf0f0ea); bx(p, 0.34, 0.03, 0.34, 0, 0.4, 0.06, 0xdcdcd4); },
    mirror(u, v, z, w, h, dir) { const p = g(u, v, z, dir); bx(p, w + 0.06, h + 0.06, 0.03, 0, -0.03, 0, 0xc8c8c0); const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: 0xb8d0dc })); m.position.set(0, h / 2, 0.02); p.add(m); },
    shoes(u, v, z) { const p = g(u, v, z, '-v'); for (const [a, b, c, r] of [[0, 0, 0x2a2a2a, 0.3], [0.22, 0.12, 0x6a4a2a, -0.5]]) { const s = bx(p, 0.1, 0.09, 0.26, a, 0, b, c); s.rotation.y = r; } },
    rack(u, v, z, dir) { const p = g(u, v, z, dir); bx(p, 0.7, 0.05, 0.05, 0, 0, 0, 0x4a3420); for (const k of [-0.25, 0, 0.25]) bx(p, 0.03, 0.08, 0.1, k, -0.04, 0.05, 0x8a8a86); bx(p, 0.3, 0.7, 0.07, -0.0, -0.7, 0.09, 0x4a5a3a); },
    clutter(u, v, z) { const p = g(u, v, z, '-v'); bx(p, 0.28, 0.02, 0.2, 0, 0, 0, 0xd8d0b8).rotation.y = 0.3; bx(p, 0.22, 0.02, 0.16, 0.06, 0.02, 0.03, 0xb04030).rotation.y = -0.2; bx(p, 0.12, 0.02, 0.04, -0.3, 0, 0.1, 0x1a1a1a); const m = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.035, 0.09, 6), M(0xe8e4dc)); m.position.set(0.28, 0.05, -0.05); p.add(m); },
  };
  return F;
}

// ---------- per-layout dressing (all coordinates verified against the layout code in breakins.js) ----------
export function dressHouse(K, M, id) {
  const F = makeFurnisher(K, M);
  const chairs = (cx, cy, dx, dy, z = 0.45) => { F.chairBack(cx - dx, cy, z, '+u'); F.chairBack(cx + dx, cy, z, '-u'); F.chairBack(cx, cy - dy, z, '+v'); F.chairBack(cx, cy + dy, z, '-v'); };
  if (id === 'house') {   // bungalow: 11 × 8 m, ceiling 2.6
    F.sofa({ u: 2.6, v: 0.55, long: 2.2, deep: 0.85, axis: 'u', back: -1, z: 0, sh: 0.42, col: 0x5a6a4a }); F.rug(1.0, 1.0, 4.2, 3.2, 0.014, 'rug1'); F.crt(2.6, 3.9, 0.6, '-v'); F.clutter(2.6, 1.9, 0.4);
    F.frame(2.1, 0.115, 1.45, 0.8, 0.55, '+v', 'land'); F.frame(3.1, 0.115, 1.5, 0.45, 0.6, '+v', 'fam'); F.win(8.4, 0.11, 1.0, 1.4, 1.1, '+v'); F.win(0.11, 1.6, 1.0, 1.2, 1.1, '+u'); F.pennant(0.115, 3.3, 1.7, '+u');
    F.frame(4.3, 4.54, 1.5, 0.7, 0.5, '-v', 'abs'); F.frame(0.8, 4.54, 1.5, 0.5, 0.6, '-v', 'fam'); F.calendar(7.2, 4.54, 1.5, '-v'); F.clock(8.0, 4.54, 2.0, '-v'); F.ceilLamp(2.6, 2.2, 2.6); F.ceilLamp(8.4, 2.4, 2.6); F.plant(0.45, 4.1, 0);
    F.win(10.89, 2.0, 1.15, 1.0, 0.9, '-u'); F.uppers(10.72, 3.4, 1.55, 1.2, 0.34, '-u'); F.stove(10.35, 3.1, 0.9, '-u'); F.sink(10.35, 2.0, 0.9, '-u'); F.microwave(10.35, 1.35, 0.9, '-u'); F.toaster(10.35, 3.75, 0.9, '-u');
    F.note(10.24, 0.5, 1.3, '-u', 0xf0d040); F.note(10.24, 0.75, 1.45, '-u', 0xe04050); F.table(8.0, 2.4, 0.76); chairs(8.0, 2.4, 0.81, 0.71); F.shoes(4.3, 0.5, 0); F.rack(4.2, 0.12, 1.7, '+v');
    F.headboard(1.4, 7.86, 0.5, 1.6, '-v'); F.frame(1.4, 7.885, 1.7, 0.8, 0.55, '-v', 'land'); F.nightstand(2.55, 7.55, 0); F.win(0.11, 6.3, 1.0, 1.2, 1.1, '+u'); F.ceilLamp(2.3, 6.3, 2.6);
    F.toilet(6.5, 5.6, 0, '-u'); F.mirror(5.2, 4.66, 1.25, 0.5, 0.6, '+v'); F.frame(9.9, 7.885, 1.6, 0.6, 0.45, '-v', 'abs'); F.win(10.89, 6.3, 1.0, 1.1, 1.0, '-u'); F.pennant(8.4, 7.885, 1.7, '-v'); F.ceilLamp(9.3, 6.3, 2.6);
  } else if (id === 'two') {   // two-storey: 8.6 × 9 m, upper floor at 2.8
    const ZU = 2.8, W = 8.6, D = 9.0;
    F.sofa({ u: 5.0, v: 2.3, long: 2.2, deep: 0.9, axis: 'v', back: -1, z: 0, sh: 0.45, col: 0x5a6a4a }); F.rug(3.6, 0.8, 7.6, 3.8, 0.014, 'rug1'); F.crt(W - 0.4, 2.3, 0.5, '-u'); F.clutter(6.5, 2.3, 0.4);
    F.frame(W - 0.115, 3.4, 1.5, 0.7, 0.5, '-u', 'land'); F.pennant(W - 0.115, 1.0, 1.7, '-u'); F.win(6.6, 0.11, 1.0, 1.3, 1.1, '+v'); F.frame(2.5, 4.44, 1.5, 0.7, 0.5, '-v', 'abs'); F.calendar(7.2, 4.56, 1.5, '+v'); F.clock(W - 0.115, 6.9, 1.9, '-u');
    F.ceilLamp(5.5, 2.2, 2.7); F.ceilLamp(5.6, 7.0, 2.7); F.plant(8.1, 0.45, 0);
    F.sink(5.4, D - 0.35, 0.9, '-v'); F.stove(7.0, D - 0.35, 0.9, '-v'); F.microwave(8.0, D - 0.35, 0.9, '-v'); F.toaster(6.2, D - 0.35, 0.9, '-v'); F.uppers(7.2, D - 0.22, 1.55, 2.4, 0.34, '-v'); F.uppers(4.55, D - 0.22, 1.55, 0.8, 0.34, '-v'); F.win(5.45, D - 0.11, 1.1, 0.9, 0.9, '-v');
    F.note(W - 0.81, 5.5, 1.3, '-u', 0xf0d040); F.table(5.6, 6.5, 0.76); chairs(5.6, 6.5, 0.81, 0.71);
    F.books(0.48, 6.2, 0.1, 1.4, 1.6, '+u'); F.frame(1.0, D - 0.115, 1.5, 0.7, 0.5, '-v', 'land'); F.win(3.0, D - 0.11, 1.1, 1.0, 0.9, '-v');
    F.headboard(6.4, 0.14, ZU + 0.5, 1.7, '+v'); F.frame(6.4, 0.115, ZU + 1.7, 0.8, 0.55, '+v', 'land'); F.win(W - 0.11, 1.8, ZU + 1.0, 1.1, 1.0, '-u'); F.nightstand(5.3, 0.35, ZU); F.frame(3.4, 0.115, ZU + 1.6, 0.6, 0.45, '+v', 'fam'); F.ceilLamp(5.5, 1.8, ZU + 2.5);
    F.toilet(4.4, 4.9, ZU, '-v'); F.mirror(2.66, 4.0, ZU + 1.25, 0.5, 0.6, '+u'); F.frame(7.8, D - 0.115, ZU + 1.6, 0.6, 0.45, '-v', 'abs'); F.win(5.5, D - 0.11, ZU + 1.0, 1.2, 1.0, '-v'); F.pennant(3.6, D - 0.115, ZU + 1.6, '-v'); F.ceilLamp(4.0, 7.2, ZU + 2.5); F.clock(0.115, 7.0, ZU + 1.7, '+u');
  } else if (id === 'split') {   // split-level: 10.4 × 9.6 m, entry 0, upper 1.4, rec room -1.4
    const ZU = 1.4, ZL = -1.4, W = 10.4, D = 9.6;
    F.crt(0.35, 1.8, 0.5, '+u'); F.sofa({ u: 3.3, v: 1.8, long: 2.2, deep: 0.9, axis: 'v', back: 1, z: 0, sh: 0.45, col: 0x5a6a4a }); F.rug(0.8, 0.6, 4.4, 3.2, 0.014, 'rug1'); F.clutter(1.9, 1.8, 0.4);
    F.frame(0.115, 1.8, 1.7, 0.8, 0.55, '+u', 'land'); F.win(2.0, 0.11, 1.0, 1.4, 1.1, '+v'); F.win(8.0, 0.11, 1.0, 1.4, 1.1, '+v'); F.frame(3.4, 4.74, 1.6, 0.8, 0.55, '-v', 'abs'); F.ceilLamp(2.5, 2.0, 2.6); F.ceilLamp(8.0, 2.0, 2.6); F.plant(5.0, 4.4, 0);
    F.win(W - 0.11, 2.2, 1.15, 1.0, 0.9, '-u'); F.uppers(W - 0.28, 3.5, 1.55, 1.6, 0.34, '-u'); F.sink(W - 0.35, 2.2, 0.9, '-u'); F.stove(W - 0.35, 3.4, 0.9, '-u'); F.microwave(W - 0.35, 1.5, 0.9, '-u'); F.toaster(W - 0.35, 4.1, 0.9, '-u'); F.note(W - 0.76, 0.5, 1.3, '-u', 0xf0d040);
    F.table(7.4, 2.0, 0.76); chairs(7.4, 2.0, 0.81, 0.71); F.calendar(5.7, 4.74, 1.6, '-v');
    F.nightstand(3.4, 5.1, ZU); F.frame(5.535, 5.9, ZU + 1.6, 0.8, 0.55, '-u', 'land'); F.win(0.11, 6.1, ZU + 1.0, 1.0, 1.0, '+u'); F.win(3.8, D - 0.11, ZU + 1.0, 0.8, 1.0, '-v'); F.frame(4.9, D - 0.115, ZU + 1.6, 0.6, 0.45, '-v', 'abs'); F.pennant(2.8, D - 0.115, ZU + 1.5, '-v'); F.ceilLamp(3.6, 6.0, ZU + 2.4); F.ceilLamp(3.6, 8.2, ZU + 2.4);
    F.sofa({ u: 8.0, v: 9.1, long: 2.2, deep: 0.9, axis: 'u', back: 1, z: ZL, sh: 0.45, col: 0x6a4a5a, addBack: true }); F.crt(W - 0.4, 7.9, ZL + 0.5, '-u'); F.rug(7.0, 7.2, 9.4, 8.6, ZL + 0.014, 'rug2'); F.frame(8.0, D - 0.115, ZL + 1.55, 1.0, 0.55, '-v', 'land'); F.pennant(W - 0.115, 9.0, ZL + 1.5, '-u'); F.ceilLamp(8.0, 8.0, ZL + 2.4);
  }
  return F;
}
