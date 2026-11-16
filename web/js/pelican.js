// PELICAN MARKET (real name + branding kept, like Golf USA / California Fitness / East Side Mario's).
// Location: 1904 Lorne Ave (BBB/MapQuest listings); the store's own 'Exhibition' strip directory shows 'YOU ARE HERE' on the
// east side of Lorne Ave just south of Taylor St E -> OSM building way 1454288470 (untagged commercial, 20 x 18 m), shopfront
// facing Lorne Ave (west wall, x ~ -712). Facade from the only reference on hand (r/saskatoon photo, Apr 2026: stained vertical
// wood boards below, grey ribbed metal siding above, light-blue box awning 'Service · Pelican Market · Variety' with the pelican
// head, blue-framed display window, glass double door, barred side window). 2007/2009 Street View not available on the box, so
// the modern-era banner ('Fresh Bakery / Fresh Produce...') is left off.
import * as THREE from 'three';
import { V } from './world.js';
import { psxMaterial } from './psx.js';

// satellite (Esri, georeferenced): paved lot between Lorne Ave and the shop (and along the north side), cars parked in it
export const PELICAN_CARS = [{ m: 'sunfire', x: -724.1, y: -856.0, a: 90, c: 'red', k: 'lot' }, { m: 'civic', x: -719.3, y: -856.4, a: 90, c: 'white', k: 'lot' }, { m: 'caravan', x: -715.8, y: -856.6, a: 90, c: 'darkgreen', k: 'lot' }, { m: 'civic', x: -717.5, y: -871.0, a: 0, c: 'white', k: 'lot' }, { m: 'silverado', x: -717.9, y: -877.0, a: 0, c: 'silver', k: 'lot' }];
export const PELICAN_LOT = [[-729, -712, -880, -848], [-712, -690, -853, -848]];
export const PELICAN = { id: 1454288470, x: -711.98, y0: -871.18, y1: -853.17, h: 4.2, addr: '1904 Lorne Ave' };
const ctex = (w, h, draw) => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.magFilter = THREE.NearestFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.wrapS = t.wrapT = THREE.RepeatWrapping; return t; };

export function buildPelican({ scene, ground, DAY }) {
  const P = PELICAN, g = new THREE.Group(), x = P.x - 0.06, L = P.y1 - P.y0, ym = (P.y0 + P.y1) / 2;
  const gz = Math.min(ground.at(x - 1, P.y0), ground.at(x - 1, P.y1), ground.at(x - 1, ym));
  const plane = (w, h, mat, yc, zc, dx = 0) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat); m.position.copy(V(x - dx, yc, zc)); m.rotation.y = -Math.PI / 2; g.add(m); return m; };
  const box = (sx, sz, sy, mat, cx, cy, cz) => { const m = new THREE.Mesh(new THREE.BoxGeometry(sx, sz, sy), mat); m.position.copy(V(cx, cy, cz)); g.add(m); return m; };
  // stained vertical wood boards (lower band)
  const wood = ctex(128, 128, (c, w, h) => { for (let i = 0; i < 8; i++) { const v = 120 + ((i * 37) % 30); c.fillStyle = `rgb(${v},${v * 0.55 | 0},${v * 0.25 | 0})`; c.fillRect(i * 16, 0, 16, h); c.fillStyle = 'rgba(40,20,8,0.7)'; c.fillRect(i * 16, 0, 1, h);
    for (let k = 0; k < 6; k++) { c.fillStyle = 'rgba(60,30,10,0.25)'; c.fillRect(i * 16 + 2 + (k * 5) % 12, 0, 1, h); } } });
  wood.repeat.set(L / 1.6, 1);
  const metal = ctex(64, 64, (c, w, h) => { c.fillStyle = '#b8bcbe'; c.fillRect(0, 0, w, h); for (let i = 0; i < 8; i++) { c.fillStyle = '#9ea2a4'; c.fillRect(i * 8, 0, 2, h); c.fillStyle = '#d0d4d6'; c.fillRect(i * 8 + 2, 0, 1, h); } });
  metal.repeat.set(L / 0.8, 1);
  plane(L, 2.5, psxMaterial({ map: wood }), ym, gz + 1.25);
  plane(L, P.h - 2.5 + 0.3, psxMaterial({ map: metal }), ym, gz + 2.5 + (P.h - 2.2) / 2 - 0.15);
  box(0.08, 0.08, L, psxMaterial({ tint: 0x9a9ea0 }), x - 0.04, ym, gz + 2.5);   // flashing between wood and siding
  // shopfront on the south half (right as you face it): display window, double door, barred side window
  const sy = P.y0 + 6.5, blue = psxMaterial({ tint: 0x4a8ad0 }), glassM = new THREE.MeshBasicMaterial({ color: 0x2a3a44 }), litM = new THREE.MeshBasicMaterial({ color: 0xffe6b0 });
  const win = (yc, w, h, zc, barred) => { box(0.12, h + 0.16, w + 0.16, blue, x - 0.05, yc, zc); const gl = plane(w, h, glassM, yc, zc, 0.12); const lt = plane(w * 0.96, h * 0.96, litM, yc, zc, 0.115); lt.visible = false; lits.push(lt);
    if (barred) { const bm = psxMaterial({ tint: 0x1a1a1a }); for (let k = 0; k <= 5; k++) box(0.03, h, 0.03, bm, x - 0.16, yc - w / 2 + k * w / 5, zc); } };
  const lits = [];
  win(sy + 3.4, 2.9, 1.9, gz + 1.45);                   // display window
  box(0.1, 2.3, 1.75, psxMaterial({ tint: 0xd8dadc }), x - 0.05, sy + 1.3, gz + 1.15);   // aluminium door frame
  plane(0.75, 2.1, glassM, sy + 0.9, gz + 1.08, 0.11); plane(0.75, 2.1, glassM, sy + 1.7, gz + 1.08, 0.11);
  for (const yy of [sy + 1.22, sy + 1.38]) box(0.04, 0.5, 0.03, psxMaterial({ tint: 0x8a8c8e }), x - 0.14, yy, gz + 1.05);
  win(sy - 1.2, 1.6, 1.9, gz + 1.45, true);              // barred side window
  // light-blue box awning: sloped face + soffit, sign panel 'Service / Pelican Market / Variety' with the pelican head
  const sign = ctex(1024, 192, (c, w, h) => { c.fillStyle = '#8cc4ec'; c.fillRect(0, 0, w, h); c.fillStyle = '#6aa8d8'; c.fillRect(0, h - 10, w, 10);
    c.font = 'italic bold 112px Georgia, "Times New Roman", serif'; c.textBaseline = 'middle'; c.lineWidth = 8; c.strokeStyle = '#5a4210'; c.fillStyle = '#e4b84a';
    c.strokeText('Pelican', 150, 112); c.fillText('Pelican', 150, 112); c.strokeText('Market', 610, 112); c.fillText('Market', 610, 112);
    c.font = 'italic 40px Georgia, serif'; c.fillStyle = '#f4f8ff'; c.fillText('Service', 260, 34); c.fillText('Variety', 800, 34);
    // pelican head + long beak (white head, black eye, golden-orange bill pouch), between the words
    c.fillStyle = '#ffffff'; c.strokeStyle = '#4a5a6a'; c.lineWidth = 4; c.beginPath(); c.ellipse(560, 60, 30, 26, 0, 0, Math.PI * 2); c.fill(); c.stroke();
    c.fillStyle = '#e8a640'; c.beginPath(); c.moveTo(545, 70); c.lineTo(588, 72); c.lineTo(520, 178); c.lineTo(505, 170); c.closePath(); c.fill(); c.stroke();
    c.fillStyle = '#111'; c.beginPath(); c.arc(570, 52, 5, 0, Math.PI * 2); c.fill(); });
  const aw = 7.2, ay = sy + 1.6, az = gz + 2.95, awM = psxMaterial({ tint: 0x8cc4ec });
  const face = new THREE.Mesh(new THREE.PlaneGeometry(aw, 1.15), psxMaterial({ map: sign })); face.position.copy(V(x - 0.55, ay, az)); face.rotation.set(0, -Math.PI / 2, 0); face.rotateX(-0.32); g.add(face);
  box(1.0, 0.06, aw, awM, x - 0.5, ay, az - 0.56);                                // soffit
  for (const s of [-1, 1]) box(1.0, 1.15, 0.06, awM, x - 0.5, ay + s * aw / 2, az);   // end caps
  // asphalt lot (satellite) with faded stall lines
  { const ag = [], Lm = psxMaterial({ map: ctex(64, 64, (c) => { c.fillStyle = '#4a4a4c'; c.fillRect(0, 0, 64, 64); for (let i = 0; i < 300; i++) { const v = 60 + (i * 37) % 40; c.fillStyle = `rgb(${v},${v},${v + 2})`; c.fillRect((i * 29) % 64, (i * 53) % 64, 2, 2); } }) });
    const geo = new THREE.BufferGeometry(), pos = [], uv = [];
    for (const [xa, xb, ya, yb] of PELICAN_LOT) for (let x = xa; x < xb; x += 2) for (let y = ya; y < yb; y += 2) { const x2 = Math.min(xb, x + 2), y2 = Math.min(yb, y + 2), q = [[x, y], [x2, y], [x2, y2], [x, y2]].map(([u, v]) => V(u, v, ground.at(u, v) + 0.035));
      for (const k of [0, 1, 2, 0, 2, 3]) { pos.push(q[k].x, q[k].y, q[k].z); const pp = [[x, y], [x2, y], [x2, y2], [x, y2]][k]; uv.push(pp[0] / 4, pp[1] / 4); } }
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); geo.computeVertexNormals();
    const lm = new THREE.Mesh(geo, Lm); lm.material.polygonOffset = true; lm.material.polygonOffsetFactor = -1; lm.material.side = THREE.DoubleSide; g.add(lm);
    const lineM = psxMaterial({ tint: 0xd8d4c4 }); for (let x = -726; x <= -714; x += 2.9) box(0.1, 0.02, 5.0, lineM, x, -856.2, ground.at(x, -856) + 0.05); }
  // concrete apron in front + a newspaper box and ice freezer (corner-store clutter)
  const ap = new THREE.Mesh(new THREE.PlaneGeometry(3.0, L).rotateX(-Math.PI / 2), psxMaterial({ tint: 0x9a9890 })); ap.position.copy(V(x - 1.5, ym, gz + 0.04)); ap.material.polygonOffset = true; ap.material.polygonOffsetFactor = -2; g.add(ap);
  box(0.9, 1.4, 1.6, psxMaterial({ tint: 0xe8eef2 }), x - 0.6, sy + 6.0, gz + 0.7);   // ICE freezer
  const ice = ctex(128, 48, (c) => { c.fillStyle = '#e8eef2'; c.fillRect(0, 0, 128, 48); c.fillStyle = '#1e5aa8'; c.font = 'bold 36px Questrial, sans-serif'; c.fillText('ICE', 34, 38); });
  plane(1.4, 0.5, psxMaterial({ map: ice }), sy + 6.0, gz + 1.05, 1.06);
  g.children.forEach(m => m.frustumCulled = false); scene.add(g);
  DAY?.addLight({ pos: V(x - 2.2, ay, az - 0.6), col: new THREE.Color(0.95, 0.9, 0.75), r: 9, k: () => DAY.n || 0 });
  return { group: g, update(n) { for (const l of lits) l.visible = n > 0.35; } };
}
