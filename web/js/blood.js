// Blood FX (own code): hit sprays (pooled Points) + ground splats/pools (pooled decals).
// Palettes: humans dark red, zombies dark brown-red, KILLER CLOWNS pink + green (user 10:53), alternating per particle / per decal.
import * as THREE from 'three';
import { V } from './world.js';
const PAL = { human: [0x7a0808, 0x5a0505], zombie: [0x3a160a, 0x4a220e], clown: [0xff3fae, 0x2cff5e], purple: [0x6a1aa8, 0x3e0c6a] };   // purple: the swordsman's severed clown head only (user t364u)
const MAXP = 1100, MAXD = 150;   // M12b: more blood (user t388u)
let S = null;
const gz = (x, y) => { const g = S.ground.at(x, y), W = window.__player?.W || S.player?.W; const s = W?.surface ? W.surface(x, y, g + 2) : g; return Math.max(g, Number.isFinite(s) ? s : g); };   /* top of road/kerb meshes */
function dot() { const c = document.createElement('canvas'); c.width = c.height = 32; const g = c.getContext('2d'); g.fillStyle = '#fff';
  g.beginPath(); g.arc(16, 16, 9, 0, 6.283); g.fill(); for (let i = 0; i < 9; i++) { const a = Math.random() * 6.283, r = 9 + Math.random() * 5; g.beginPath(); g.arc(16 + Math.cos(a) * r, 16 + Math.sin(a) * r, 1 + Math.random() * 2.2, 0, 6.283); g.fill(); }
  const t = new THREE.CanvasTexture(c); t.magFilter = THREE.NearestFilter; return t; }
export function initBlood(scene, ground) {
  if (S) return S; const pos = new Float32Array(MAXP * 3).fill(-9999), col = new Float32Array(MAXP * 3), vel = new Float32Array(MAXP * 3), life = new Float32Array(MAXP);
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  const pts = new THREE.Points(geo, new THREE.PointsMaterial({ size: 0.09, vertexColors: true, sizeAttenuation: true })); pts.frustumCulled = false; pts.name = 'blood'; scene.add(pts);
  const T = dot(), dec = []; for (let i = 0; i < MAXD; i++) { const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: T, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 })); m.visible = false; m.renderOrder = 1; scene.add(m); dec.push({ m, grow: 0, size: 1, age: 0 }); }
  S = { scene, ground, pts, pos, col, vel, life, pi: 0, dec, di: 0, tmp: new THREE.Color() };
  (window.__TICKS ||= []).push(update); window.__BLOOD = S; window.__BLOODFX = { spray, splat, pool }; return S;
}
const kindOf = (u) => (u?.faction === 'clowns' || u?.clown) ? 'clown' : (u?.zombie || u?.isZombie) ? 'zombie' : 'human';
export function bloodKind(u, fallback = 'human') { const k = kindOf(u); return k === 'human' ? fallback : k; }
export function spray(x, y, z, kind = 'human', dx = 0, dy = 0, n = 44) {
  if (!S) return; const P = PAL[kind] || PAL.human;
  for (let k = 0; k < n; k++) { const i = S.pi = (S.pi + 1) % MAXP; S.tmp.setHex(P[k % P.length]);
    S.pos[i * 3] = x; S.pos[i * 3 + 1] = z; S.pos[i * 3 + 2] = -y; S.col[i * 3] = S.tmp.r; S.col[i * 3 + 1] = S.tmp.g; S.col[i * 3 + 2] = S.tmp.b;
    const sp = 1.5 + Math.random() * 3, a = Math.random() * 6.283; S.vel[i * 3] = dx * sp + Math.cos(a) * 1.2; S.vel[i * 3 + 1] = 1 + Math.random() * 2.5; S.vel[i * 3 + 2] = -(dy * sp + Math.sin(a) * 1.2); S.life[i] = 0.6 + Math.random() * 0.5; }
  S.pts.geometry.attributes.position.needsUpdate = S.pts.geometry.attributes.color.needsUpdate = true;
  for (let k = 0; k < 4; k++) splat(x + dx * (0.5 + k * 0.65) + (Math.random() - 0.5) * 0.7, y + dy * (0.5 + k * 0.65) + (Math.random() - 0.5) * 0.7, kind, 0.4 + Math.random() * 0.5, k);
}
export function splat(x, y, kind = 'human', size = 0.5, alt = 0, grow = 0) {
  if (!S) return; const d = S.dec[S.di = (S.di + 1) % MAXD], P = PAL[kind] || PAL.human; const z = gz(x, y);
  d.m.material.color.setHex(P[alt % P.length]); d.m.material.opacity = kind === 'clown' ? 0.9 : 0.85; d.m.position.copy(V(x, y, z + 0.03)); d.m.rotation.y = Math.random() * 6.283;
  d.size = size; d.grow = grow; d.age = 0; d.m.scale.setScalar(grow ? size * 0.2 : size); d.m.visible = true;
}
// a death pool that spreads over ~2 s; clowns get a pink pool with a green pool bleeding into it
export function pool(x, y, kind = 'human') { splat(x, y, kind, 1.6, 0, 1); if (kind === 'clown') splat(x + 0.35, y - 0.25, kind, 1.1, 1, 1); }
function update(dt) {
  if (!S) return; let any = false;
  for (let i = 0; i < MAXP; i++) { if (S.life[i] <= 0) continue; any = true; S.life[i] -= dt; S.vel[i * 3 + 1] -= 9.8 * dt; S.pos[i * 3] += S.vel[i * 3] * dt; S.pos[i * 3 + 1] += S.vel[i * 3 + 1] * dt; S.pos[i * 3 + 2] += S.vel[i * 3 + 2] * dt;
    const gzz = S.ground.at(S.pos[i * 3], -S.pos[i * 3 + 2]); if (S.pos[i * 3 + 1] < gzz || S.life[i] <= 0) { S.life[i] = 0; S.pos[i * 3 + 1] = -9999; } }
  if (any) S.pts.geometry.attributes.position.needsUpdate = true;
  for (const d of S.dec) { if (!d.m.visible) continue; d.age += dt; if (d.grow && d.age < 2.2) d.m.scale.setScalar(d.size * (0.2 + 0.8 * Math.min(1, d.age / 2.2) ** 0.5)); if (d.age > 90) d.m.visible = false; }
}
