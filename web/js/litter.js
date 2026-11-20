// M11: nothing lies on the carriageway any more (all on the sidewalk side of the curb line H).
// Broadway strip litter + leaf drifts (r7 review: strip decay barely read). Months of outbreak, nobody sweeping — not a war zone.
// Instanced, own canvas textures: wind-blown paper, flattened Vlad Norton's cups, cans, plastic bags, leaf drifts piled against the curb.
import * as THREE from 'three';
import { BW } from './broadway.js';
const hs = (n) => { const x = Math.sin(n * 57.3 + 91.1) * 43758.5453; return x - Math.floor(x); };
function sheetTex() { const c = document.createElement('canvas'); c.width = 64; c.height = 64; const g = c.getContext('2d');
  // 4 tiles: paper, newspaper, cup (red/white), plastic bag
  g.fillStyle = '#d8d2c0'; g.fillRect(2, 2, 26, 30); g.fillStyle = 'rgba(80,70,60,0.35)'; for (let i = 0; i < 6; i++) g.fillRect(5, 6 + i * 4, 20, 1);
  g.fillStyle = '#bdb6a6'; g.fillRect(34, 2, 28, 28); g.fillStyle = '#3a3a3a'; g.fillRect(36, 4, 24, 4); g.fillStyle = 'rgba(40,40,40,0.5)'; for (let i = 0; i < 7; i++) g.fillRect(36 + (i % 2) * 12, 10 + (i >> 1) * 5, 10, 2);
  g.fillStyle = '#c4121e'; g.fillRect(4, 36, 22, 24); g.fillStyle = '#f2ece0'; g.fillRect(4, 44, 22, 8); g.fillStyle = '#c4121e'; g.fillRect(9, 46, 12, 3);
  g.fillStyle = 'rgba(230,232,236,0.85)'; g.beginPath(); g.ellipse(48, 48, 12, 9, 0.4, 0, 6.283); g.fill(); g.fillStyle = 'rgba(160,165,175,0.6)'; g.fillRect(40, 46, 16, 2);
  const t = new THREE.CanvasTexture(c); t.magFilter = THREE.NearestFilter; return t; }
function leafTex() { const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d');
  for (let i = 0; i < 260; i++) { const a = Math.random() * 6.283, r = Math.pow(Math.random(), 0.6) * 30; g.fillStyle = ['#7a3e14', '#a8541c', '#5a3a1c', '#c07424', '#6a4a24'][i % 5]; g.save(); g.translate(32 + Math.cos(a) * r, 32 + Math.sin(a) * r * 0.6); g.rotate(Math.random() * 6.283); g.fillRect(-2, -1, 4, 2.5); g.restore(); }
  const t = new THREE.CanvasTexture(c); t.magFilter = THREE.NearestFilter; return t; }
export function buildLitter({ scene, S, ground, player }) {
  const cx = S._bwcx; if (!cx) return null; const grp = new THREE.Group(); grp.name = 'bw_litter';
  const W = player?.W || window.__player?.W, zAt = (x, y) => { const g = ground.at(x, y), s = W?.surface ? W.surface(x, y, g + 2) : g; return Math.max(g, Number.isFinite(s) ? s : g); };
  const H = BW.half, SW = BW.sw, m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), sc = new THREE.Vector3(), p = new THREE.Vector3();
  // paper/cups/bags: a 4-tile atlas, each instance picks a tile via its own geometry copy (4 meshes)
  const T = sheetTex(), tiles = [[0, 0.5, 0.5, 1], [0.5, 0.5, 1, 1], [0, 0, 0.5, 0.5], [0.5, 0, 1, 0.5]];
  const N = 70; const meshes = tiles.map(([u0, v0, u1, v1]) => { const geo = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2); const uv = geo.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) ? u1 : u0, uv.getY(i) ? v1 : v0);
    const m = new THREE.InstancedMesh(geo, new THREE.MeshBasicMaterial({ map: T, transparent: true, alphaTest: 0.3, polygonOffset: true, polygonOffsetFactor: -2 }), N); m.count = 0; m.frustumCulled = false; grp.add(m); return m; });
  const leafM = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: leafTex(), transparent: true, alphaTest: 0.2, polygonOffset: true, polygonOffsetFactor: -2 }), 260); leafM.count = 0; leafM.frustumCulled = false; grp.add(leafM);
  const canM = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.033, 0.033, 0.12, 6).rotateZ(Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x8a8e94 }), 60); canM.count = 0; canM.frustumCulled = false; grp.add(canM);
  const put = (mesh, x, y, dz, s, yaw, sx = s, sz = s) => { if (mesh.count >= mesh.instanceMatrix.count) return; e.set(0, yaw, 0); q.setFromEuler(e); p.set(x, zAt(x, y) + dz, -y); sc.set(sx, 1, sz); m4.compose(p, q, sc); mesh.setMatrixAt(mesh.count++, m4); };
  for (let y = BW.y0 + 4, k = 0; y < BW.y1 - 4; y += 2.2, k++) for (const s of [-1, 1]) {
    const c = cx(y), r1 = hs(y * 1.3 + s * 7), r2 = hs(y * 2.9 - s * 3), r3 = hs(y * 0.71 + s * 11);
    // leaf drift banked against the curb in the gutter (most of the strip) + scattered on the sidewalk
    if (r1 < 0.72) put(leafM, c + s * (H + 0.65 + r2 * 0.3), y + r3, 0.02, 0.9 + r2 * 1.1, r1 * 6.28, 0.6 + r2 * 0.4, 1.4 + r3 * 1.4);   /* M11: banked on the sidewalk edge, not in the gutter (user: no debris on roads) */
    if (r2 < 0.35) put(leafM, c + s * (H + 0.6 + r3 * (SW - 1.2)), y + r1 * 2, 0.02, 0.6 + r1 * 0.6, r2 * 6.28);
    if (r2 > 0.86) put(leafM, c + s * (H + SW - 0.5), y + r3 * 2, 0.02, 0.8, r3 * 6.28, 0.8, 1.8);   // drifted against the shopfront
    // trash: paper, newspaper, Vlad's cups, bags — on sidewalks and in the gutter
    if (r3 < 0.42) { const t = Math.floor(hs(y * 5.1 + s) * 4), off = r1 < 0.5 ? H + 0.45 : H + 0.5 + r2 * (SW - 1); /* M11: was H - 0.5 (in the gutter) */ put(meshes[t], c + s * off, y + r2 * 2, 0.025 + t * 0.002, t === 3 ? 0.42 : 0.3, r3 * 40); }
    if (r1 > 0.8) put(canM, c + s * (H + 0.35 + r3 * 0.8), y + r2, 0.06, 1, r2 * 6.28, 1, 1);   /* M11: off the asphalt */
  }
  for (const m of [...meshes, leafM, canM]) m.instanceMatrix.needsUpdate = true;
  scene.add(grp); return grp;
}
