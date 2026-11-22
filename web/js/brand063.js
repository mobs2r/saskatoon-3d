// 0.63 (the 7-Eleven parody, user logo refs/logo_063.png -> tex/logo_063.png): shared logo texture, 2007 stripe fascia band, door decals and
// the spinning tapered "bucket" badge on a tall pole (old-KFC-bucket style, logo on all 4 faces). Used by Broadway (bw01 plaza) and Greystone.
import * as THREE from 'three';
import { psxMaterial } from './psx.js';
let _logo = null;
export function logo063() {
  if (_logo) return _logo; _logo = new THREE.TextureLoader().load('tex/logo_063.png'); _logo.colorSpace = THREE.SRGBColorSpace; _logo.anisotropy = 4;
  _logo.wrapS = THREE.RepeatWrapping; return _logo;
}
// white band with the 2007 orange / red / green stripes (logo badge sits on top of it as its own plane)
export function stripe063(w = 1024, h = 128, text = '') {
  const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d');
  g.fillStyle = '#f6f4ee'; g.fillRect(0, 0, w, h); const s = h / 128;
  [['#f08020', 18], ['#e8321e', 34], ['#1a9a3a', 50]].forEach(([col, y]) => { g.fillStyle = col; g.fillRect(0, y * s, w, 11 * s); });
  g.fillStyle = '#1a9a3a'; g.fillRect(0, h - 10 * s, w, 10 * s);
  if (text) { g.fillStyle = '#1a6a2a'; g.font = `bold ${Math.round(30 * s)}px Questrial, sans-serif`; g.textAlign = 'right'; g.textBaseline = 'middle'; g.fillText(text, w - 24 * s, 92 * s); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
// square logo plane (badge / door decal); faces +z before rotation
export function logoPlane(size) { return new THREE.Mesh(new THREE.PlaneGeometry(size, size), new THREE.MeshBasicMaterial({ map: logo063(), fog: true })); }
// tall pole + spinning tapered 4-sided bucket with the logo on every face. base: THREE.Vector3 (three coords, ground). Returns { grp, top }.
export function bucketPylon(base, { h = 7.5, w = 2.3, bh = 2.2, pole: withPole = true, ticks = (window.__TICKS ||= []) } = {}) {
  const grp = new THREE.Group(); grp.name = 'bucket063';
  if (withPole) { const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.16, h, 10), psxMaterial({ tint: 0xc8ccd0 })); pole.position.set(base.x, base.y + h / 2, base.z); grp.add(pole); }
  const bk = new THREE.Group(); bk.position.set(base.x, base.y + h + bh / 2 + 0.1, base.z); grp.add(bk);
  const rT = w / Math.SQRT2, rB = rT * 0.78;   // square cross-section (radius = half-diagonal), wider at the top like the logo outline
  const g = new THREE.CylinderGeometry(rT, rB, bh, 4, 1, true); g.rotateY(Math.PI / 4); const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setX(i, uv.getX(i) * 4);
  const cup = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ map: logo063(), side: THREE.DoubleSide, fog: true })); bk.add(cup);
  const green = new THREE.MeshBasicMaterial({ color: 0x1a9a3a, fog: true });
  const lid = new THREE.Mesh(new THREE.CylinderGeometry(rT * 1.04, rT * 1.04, 0.16, 4), green); lid.rotation.y = Math.PI / 4; lid.position.y = bh / 2 + 0.08; bk.add(lid);
  const bot = new THREE.Mesh(new THREE.CylinderGeometry(rB, rB, 0.1, 4), green); bot.rotation.y = Math.PI / 4; bot.position.y = -bh / 2 - 0.05; bk.add(bot);
  ticks.push(dt => { bk.rotation.y += dt * 0.9; });
  return { grp, bk, top: new THREE.Vector3(base.x, base.y + h + bh / 2, base.z) };
}
