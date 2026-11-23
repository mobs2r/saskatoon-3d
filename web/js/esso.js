// m24 polish 6: working pumps at the 2009 Esso, 8th St E (OSM 313632521 shop, 313632520 side block; both footprints left as they are).
// Parody brand ESKO (Esso still trades). One island on the open forecourt between the shop front (y -29.5) and the boulevard elms (y -41),
// across the existing service aisle (y -35). Two 2009 dispensers, hoses + nozzles, price board; G at the pumps fills up (fuel.js PUMPS).
import * as THREE from 'three';
import { V } from './world.js';
export const ESKO = { x: 897, y: -35.2, len: 6.6 };
export function buildEsko({ scene, col, ground }) {
  const grp = new THREE.Group(); grp.name = 'esko'; scene.add(grp);
  const { x: X, y: Y } = ESKO, Z = ground.at(X, Y) + 0.02;
  const M = (c) => new THREE.MeshBasicMaterial({ color: c });
  const cvT = (w, h, draw) => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; };
  const bx = (sx, sy, sz, m, px, py, pz) => { const b = new THREE.Mesh(new THREE.BoxGeometry(sx, sz, sy), m); b.position.copy(V(px, py, pz)); grp.add(b); return b; };
  const lcdT = cvT(256, 320, (g, w, h) => { g.fillStyle = '#dcdcd8'; g.fillRect(0, 0, w, h); g.fillStyle = '#1e2024'; g.fillRect(16, 14, w - 32, 170); g.fillStyle = '#9ec88a';
    g.font = 'bold 22px Questrial, sans-serif'; g.textAlign = 'left'; g.fillText('$ SALE', 28, 44); g.fillText('LITRES', 28, 104); g.fillText('¢/L', 28, 164); g.textAlign = 'right'; g.font = 'bold 40px monospace'; g.fillText('0.00', w - 28, 50); g.fillText('0.000', w - 28, 110); g.fillText('93.4', w - 28, 170);
    for (const [i, c, n] of [[0, '#c8102e', 'REG'], [1, '#1a3a8a', 'EXT'], [2, '#202020', 'SUP']]) { g.fillStyle = c; g.fillRect(24 + i * 74, 204, 64, 44); g.fillStyle = '#fff'; g.font = 'bold 22px Questrial, sans-serif'; g.textAlign = 'center'; g.fillText(n, 56 + i * 74, 234); }
    g.fillStyle = '#1a1a1a'; g.font = 'bold 18px Questrial, sans-serif'; g.fillText('LIFT NOZZLE · SELECT GRADE', w / 2, 284); g.fillStyle = '#1a3a8a'; g.fillRect(16, 296, w - 32, 6); });
  const lcdM = new THREE.MeshBasicMaterial({ map: lcdT }), hoseM = M(0x1a1a1c), nozM = M(0x2a2a2c), holM = M(0x9a9a96), bodyM = M(0xe4e2dc), capM = M(0xc8102e), bandM = M(0x1a3a8a);
  bx(ESKO.len, 1.0, 0.2, M(0x9a968e), X, Y, Z + 0.1);   // island curb (long axis east-west)
  for (const e of [-0.45, 0.45]) window.__addGrind?.('rail_abs', [[X - ESKO.len / 2 + 0.1, Y + e, Z + 0.2], [X + ESKO.len / 2 - 0.1, Y + e, Z + 0.2]]);   // curb edges grind
  for (const s of [-1, 1]) bx(0.14, 0.14, 0.9, M(0xd8b818), X + s * (ESKO.len / 2 - 0.2), Y, Z + 0.65);   // yellow bollards at the island ends
  for (const px of [X - 1.6, X + 1.6]) {
    bx(0.9, 0.6, 1.6, bodyM, px, Y, Z + 1.0); bx(0.92, 0.62, 0.3, capM, px, Y, Z + 1.8); bx(0.92, 0.62, 0.08, bandM, px, Y, Z + 1.62);
    for (const sy of [-1, 1]) { const fp = new THREE.Mesh(new THREE.PlaneGeometry(0.82, 1.02), lcdM); fp.position.copy(V(px, Y + sy * 0.306, Z + 1.12)); fp.rotation.y = sy > 0 ? Math.PI : 0; grp.add(fp);
      for (const dx of [-0.3, 0.3]) { bx(0.12, 0.1, 0.2, holM, px + dx, Y + sy * 0.36, Z + 0.62); bx(0.05, 0.05, 0.22, nozM, px + dx, Y + sy * 0.42, Z + 0.68); bx(0.16, 0.05, 0.04, nozM, px + dx + 0.08, Y + sy * 0.42, Z + 0.8);
        const a = V(px + dx * 0.6, Y + sy * 0.3, Z + 1.75), b = V(px + dx * 1.1, Y + sy * 0.75, Z + 0.6), c = V(px + dx, Y + sy * 0.44, Z + 0.58), mid = a.clone().lerp(b, 0.5).add(new THREE.Vector3(0, -0.15, 0));
        grp.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([a, mid, b, c]), 16, 0.018, 5), hoseM)); } }
    col?.addBox(px, Y, 1.0, 0.7, 0, { zTop: Z + 1.9, kind: 'bench' });
  }
  const priceT = cvT(512, 300, (g, w, h) => { g.fillStyle = '#f4f2ec'; g.fillRect(0, 0, w, h); g.fillStyle = '#c8102e'; g.fillRect(0, 0, w, 64); g.fillStyle = '#1a3a8a'; g.fillRect(0, 64, w, 8);
    g.fillStyle = '#fff'; g.font = 'bold 46px Questrial, sans-serif'; g.textAlign = 'center'; g.fillText('ESKO', w / 2, 48);
    for (const [i, n, p] of [[0, 'REGULAR', '93.4'], [1, 'EXTRA', '97.4'], [2, 'SUPREME', '101.4']]) { const y = 124 + i * 60; g.fillStyle = '#1a1a1a'; g.textAlign = 'left'; g.font = 'bold 30px Questrial, sans-serif'; g.fillText(n, 22, y); g.fillStyle = '#202224'; g.fillRect(290, y - 36, 200, 48); g.fillStyle = '#ff6a2a'; g.textAlign = 'right'; g.font = 'bold 40px monospace'; g.fillText(p, 480, y + 4); } });
  const priceM = new THREE.MeshBasicMaterial({ map: priceT, side: THREE.DoubleSide });
  for (const s of [-1, 1]) { const px = X + s * (ESKO.len / 2 + 0.6); bx(0.08, 0.08, 1.9, M(0x6a6a66), px, Y, Z + 1.05); const ps = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 0.53), priceM); ps.position.copy(V(px, Y, Z + 2.25)); grp.add(ps); col?.addCircle?.(px, Y, 0.1, { zTop: Z + 2.5, kind: 'pole' }); }
  return grp;
}
