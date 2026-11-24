// m27 (user t424u ambience): wind-blown autumn leaves skittering around the player — drift with the wind gusts (ambience.js
// window.__WIND), tumble, settle and lift again. Rule: no debris in road lanes — a leaf that would enter a carriageway is
// re-seeded on a boulevard/yard instead. One InstancedMesh, 70 leaves, ~20 m around the player.
import * as THREE from 'three';
import { V } from './world.js';
export function buildLeaves({ scene, ground, player: P, inLane }) {
  const N = 70, R = 20; const c = document.createElement('canvas'); c.width = c.height = 32; const g = c.getContext('2d');
  g.fillStyle = '#fff'; g.beginPath(); g.moveTo(16, 1); g.quadraticCurveTo(31, 12, 16, 31); g.quadraticCurveTo(1, 12, 16, 1); g.fill(); g.fillStyle = 'rgba(0,0,0,0.35)'; g.fillRect(15, 4, 2, 26);
  const tex = new THREE.CanvasTexture(c); const mat = new THREE.MeshBasicMaterial({ map: tex, alphaTest: 0.5, side: THREE.DoubleSide, vertexColors: false });
  const im = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.09, 0.11), mat, N); im.frustumCulled = false; im.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(N * 3), 3); scene.add(im);
  const COLS = [0x8a4a18, 0xb0661e, 0x6a4420, 0xc8862a, 0x9a5a1a, 0x7a3a14, 0xa89040]; const col = new THREE.Color(), o = new THREE.Object3D();
  const L = []; const seed = (l, far) => { for (let k = 0; k < 8; k++) { const a = Math.random() * 6.28, r = far ? R * (0.7 + Math.random() * 0.3) : Math.random() * R; l.x = P.p.x + Math.cos(a) * r; l.y = P.p.y + Math.sin(a) * r; if (!inLane?.(l.x, l.y, 0.3)) break; } l.h = 0; l.vh = 0; l.rx = Math.random() * 6; l.ry = Math.random() * 6; l.rest = Math.random() * 3; };
  for (let i = 0; i < N; i++) { const l = {}; seed(l, false); L.push(l); col.setHex(COLS[i % COLS.length]); im.setColorAt(i, col); }
  const api = { im, update(dt) {
    if (P.driving) { im.visible = false; return; } im.visible = !window.__INT?.inside;
    mat.color.setScalar(1 - 0.78 * (window.__DAY?.n ?? 0));
    const w = window.__WIND ?? 0.5, t = performance.now() / 1000, wx = Math.cos(t * 0.05) * w, wy = Math.sin(t * 0.05 + 1) * w;
    for (let i = 0; i < N; i++) { const l = L[i];
      if (l.rest > 0) { l.rest -= dt * (0.5 + w); if (l.rest <= 0 && Math.random() < w * 0.7) l.vh = 0.6 + Math.random() * 1.6 * w; }
      else { l.vh -= 2.2 * dt; l.h = Math.max(0, l.h + l.vh * dt); const sp = l.h > 0.02 ? 1.0 : 0.35; const nx = l.x + wx * 2.2 * sp * dt + Math.sin(t * 3 + i) * 0.2 * dt, ny = l.y + wy * 2.2 * sp * dt + Math.cos(t * 2.7 + i) * 0.2 * dt;
        if (inLane?.(nx, ny, 0.25)) { l.rest = 1 + Math.random() * 2; l.vh = 0; } else { l.x = nx; l.y = ny; } l.rx += dt * (l.h > 0.02 ? 6 : 1.2); l.ry += dt * 2; if (l.h <= 0 && l.vh <= 0) { l.vh = 0; l.rest = 0.5 + Math.random() * 3; } }
      if (Math.hypot(l.x - P.p.x, l.y - P.p.y) > R * 1.1) seed(l, true);
      o.position.copy(V(l.x, l.y, ground.at(l.x, l.y) + 0.03 + l.h)); if (l.h < 0.02 && l.rest > 0) o.rotation.set(-Math.PI / 2, 0, l.ry); else o.rotation.set(l.rx, l.ry, l.rx * 0.5); o.updateMatrix(); im.setMatrixAt(i, o.matrix); }
    im.instanceMatrix.needsUpdate = true; } };
  window.__LEAVES = api; return api;
}
