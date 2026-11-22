// M12d storefront signs + awnings (East-bank commercial blocks off Broadway). Generic 2007 trade signs — no real business names, so
// nothing needs a parody. One 4x4 canvas atlas (PS1 dithered, grimy, a few half-dead), instanced boards (per-instance atlas cell)
// + instanced canvas awnings. data/east/signs.json from tools/m12_signs.py.
import * as THREE from 'three';
import { psxMaterial } from './psx.js';
const SIGNS = [['PIZZA', '#b81e14', '#f0e6c8'], ['LAUNDROMAT', '#1e4a8a', '#f0f0e8'], ['VIDEO RENTALS', '#1a1a1a', '#f2c81e'], ['PAWN & LOAN', '#d8b020', '#1a1a1a'], ['DRY CLEANERS', '#e8e4d8', '#1e3a7a'],
  ['CONVENIENCE', '#c8261a', '#ffffff'], ['LIQUOR', '#1e1e1e', '#e8e0c8'], ['HAIR STUDIO', '#6a1a4a', '#f0d8e8'], ['CHINESE FOOD', '#a81810', '#f2d040'], ['PHARMACY', '#e8e8e8', '#1a6a3a'],
  ['TAX SERVICE', '#1a3a6a', '#ffffff'], ['THRIFT STORE', '#3a6a2a', '#f0ead8'], ['AUTO PARTS', '#1a1a1a', '#e8301a'], ['FURNITURE', '#5a3a1e', '#f0e0c0'], ['BAKERY', '#f0e2c0', '#7a3a14'], ['CHEQUE CASHING', '#18a058', '#ffffff']];
function atlas() { const c = document.createElement('canvas'); c.width = 1024; c.height = 512; const g = c.getContext('2d');
  SIGNS.forEach(([t, bg, fg], i) => { const x = (i % 4) * 256, y = Math.floor(i / 4) * 128; g.fillStyle = bg; g.fillRect(x, y, 256, 128); g.strokeStyle = 'rgba(0,0,0,0.5)'; g.lineWidth = 6; g.strokeRect(x + 3, y + 3, 250, 122);
    g.fillStyle = fg; g.font = `bold ${t.length > 11 ? 40 : t.length > 7 ? 52 : 66}px Questrial, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(t, x + 128, y + 66, 236);
    for (let k = 0; k < 260; k++) { g.fillStyle = `rgba(30,22,14,${Math.random() * 0.22})`; g.fillRect(x + Math.random() * 256, y + Math.random() * 128, 1 + Math.random() * 10, 1 + Math.random() * 3); }
    g.fillStyle = 'rgba(20,14,8,0.25)'; for (let k = 0; k < 6; k++) g.fillRect(x + Math.random() * 250, y + 100 + Math.random() * 20, 3, 28); });   // rust runs
  const id = g.getImageData(0, 0, 1024, 512), d = id.data, B = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
  for (let p = 0; p < d.length; p += 4) { const i = p / 4, b = (B[(i % 4) + ((Math.floor(i / 1024) % 4) * 4)] / 16 - 0.47) * 8; for (let k = 0; k < 3; k++) d[p + k] = Math.max(0, Math.min(255, Math.round((d[p + k] * 0.85 + 10 + b) / 8) * 8)); }
  g.putImageData(id, 0, 0); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.NoColorSpace; t.magFilter = THREE.NearestFilter; return t; }
function awnTex() { const c = document.createElement('canvas'); c.width = 64; c.height = 32; const g = c.getContext('2d'); for (let i = 0; i < 8; i++) { g.fillStyle = i % 2 ? '#ffffff' : '#bdb6a8'; g.fillRect(i * 8, 0, 8, 32); }
  for (let k = 0; k < 120; k++) { g.fillStyle = `rgba(30,24,16,${Math.random() * 0.3})`; g.fillRect(Math.random() * 64, Math.random() * 32, 1 + Math.random() * 4, 1); } const t = new THREE.CanvasTexture(c); t.magFilter = THREE.NearestFilter; t.wrapS = THREE.RepeatWrapping; return t; }
export async function buildSigns({ scene, T }) {
  const D = await fetch('data/east/signs.json?v=' + (window.__BUILD || '')).then(r => r.json()).catch(() => []); D.push(...await fetch('data/east/signs_w.json?v=' + (window.__BUILD || '')).then(r => r.json()).catch(() => []));   // WEST W1 (tools/w1_signs.py)
  if (!D.length) return null;
  const grp = new THREE.Group(); grp.name = 'signs'; scene.add(grp);
  const board = new THREE.BoxGeometry(1, 1, 0.26).translate(0, 0, 0.2);   // polish: stands 0.2 m off the wall (sign depth)
  const sm = psxMaterial({ map: atlas(), cell: true, atlas: [4, 4] });
  const im = new THREE.InstancedMesh(board, sm, D.length), cell = new Float32Array(D.length);
  const awn = new THREE.BoxGeometry(1, 0.08, 1.3).rotateX(0.32).translate(0, 0, 0.62), am = psxMaterial({ map: awnTex(), side: THREE.DoubleSide }), AC = [0x9a2a22, 0x2a4a7a, 0x2a5a3a, 0x6a5a3a, 0x3a3a3e];
  // polish: dark backer frame + a light bar on two goosenecks over each board, so signs read as objects, not decals
  const back = new THREE.BoxGeometry(1, 1, 0.1).translate(0, 0, 0.05), bar = new THREE.BoxGeometry(1, 0.1, 0.14).translate(0, 0.72, 0.58), neck = new THREE.BoxGeometry(0.05, 0.05, 0.5).translate(0, 0.66, 0.3);
  const bm = psxMaterial({ tint: 0x1c1c1e }), ib = new THREE.InstancedMesh(back, bm, D.length), il = new THREE.InstancedMesh(bar, bm, D.length), ing = new THREE.InstancedMesh(neck, bm, D.length * 2);
  const nA = D.filter(s => s[6]).length, ia = new THREE.InstancedMesh(awn, am, Math.max(1, nA)); ia.count = 0;
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), p = new THREE.Vector3(), s = new THREE.Vector3(), c3 = new THREE.Color();
  D.forEach(([x, y, z, ang, w, cl, aw, ac], i) => { e.set(0, (ang + 180) * Math.PI / 180, 0); q.setFromEuler(e);   // box +z (three) = world -north... rotation puts the face outward
    p.set(x, z + 0.55, -y); s.set(w, 1.1, 1); m4.compose(p, q, s); im.setMatrixAt(i, m4); cell[i] = cl;
    s.set(w + 0.24, 1.34, 1); m4.compose(p, q, s); ib.setMatrixAt(i, m4); s.set(w * 0.8, 1.1, 1); m4.compose(p, q, s); il.setMatrixAt(i, m4);
    for (const k of [0, 1]) { const off = (k ? 0.3 : -0.3) * w; const ox = Math.cos(ang * Math.PI / 180) * off, oy = Math.sin(ang * Math.PI / 180) * off; p.set(x + ox, z + 0.55, -(y + oy)); s.set(1, 1.1, 1); m4.compose(p, q, s); ing.setMatrixAt(i * 2 + k, m4); }
    if (aw) { p.set(x, z - 0.35, -y); s.set(w * 0.95, 1, 1); m4.compose(p, q, s); ia.setMatrixAt(ia.count, m4); ia.setColorAt(ia.count, c3.setHex(AC[ac % AC.length])); ia.count++; } });
  board.setAttribute('cell', new THREE.InstancedBufferAttribute(cell, 1)); im.frustumCulled = ia.frustumCulled = ib.frustumCulled = il.frustumCulled = ing.frustumCulled = false; grp.add(im, ia, ib, il, ing);
  console.log('signs:', D.length, 'awnings', ia.count); return { grp };
}
