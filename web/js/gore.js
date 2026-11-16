// Limb loss (M3). Arms and legs come off and the character keeps going:
// - The severed limb's bone is scaled to ~0, so the skin collapses into a stump at the joint, and any props riding that bone
//   (gloves, sleeves, guns) go with it.
// - The limb itself flies off as a real gib: the posed, skinned triangles of that bone chain are baked into a static mesh at the
//   moment of the cut, then thrown with a tumble and allowed to bounce and settle.
// - A wet stump cap sits on the parent bone, and the stump bleeds for a while (drips + splats) in the victim's own blood colour:
//   killer clowns bleed pink and green, everyone else red.
// - Zombies and killer clowns that lose a leg become CRAWLERS (u.crawl). Humans go into FINAL STAND (u.downed): sat on the
//   ground, still shooting if armed, bleeding out.
// Limb picking uses the skin weights of the triangle that was actually hit, so it works in any pose.
import * as THREE from 'three';
import { V } from './world.js';
import { initBlood, spray, splat, bloodKind } from './blood.js';

const ROOT = { armL: 'upperarm_l', armR: 'upperarm_r', legL: 'thigh_l', legR: 'thigh_r', head: 'Head' };
const LOWER = { armL: 'lowerarm_l', armR: 'lowerarm_r', legL: 'calf_l', legR: 'calf_r' };
const TINY = 1e-3;
let G = null;   // { scene, ground }
const gibs = [], bleeders = [], cache = new Map();
const capMat = { human: new THREE.MeshBasicMaterial({ color: 0x5a0606 }), zombie: new THREE.MeshBasicMaterial({ color: 0x3a1408 }), clown: new THREE.MeshBasicMaterial({ color: 0xff3fae }) };
const boneMat = new THREE.MeshBasicMaterial({ color: 0xe8e0c8 });
const capGeo = new THREE.SphereGeometry(1, 7, 5), boneGeo = new THREE.CylinderGeometry(0.22, 0.22, 1.4, 5);

export function initGore(scene, ground) { if (G) return G; G = { scene, ground }; initBlood(scene, ground); (window.__TICKS ||= []).push(update); window.__GORE = { sever, limbOfHit, gibs, bleeders }; return G; }

// which limb a ray hit landed on: 'armL' | 'armR' | 'legL' | 'legR' | 'head' | 'torso' (null when it can't tell)
export function limbOfHit(hit) {
  if (!hit) return null; let o = hit.object;
  if (o.isSkinnedMesh && hit.face) {
    const si = o.geometry.attributes.skinIndex, sw = o.geometry.attributes.skinWeight; const w = {};
    for (const v of [hit.face.a, hit.face.b, hit.face.c]) for (let k = 0; k < 4; k++) { const b = si.getComponent(v, k), x = sw.getComponent(v, k); if (x > 0) w[b] = (w[b] || 0) + x; }
    let best = -1, bw = 0; for (const b in w) if (w[b] > bw) { bw = w[b]; best = +b; }
    return best >= 0 ? limbOfBone(o.skeleton.bones[best]) : null;
  }
  while (o && !o.isBone) o = o.parent;   // a prop riding a bone (gloves, sleeves, hats)
  return o ? limbOfBone(o) : null;
}
function limbOfBone(b) {
  for (; b && b.isBone; b = b.parent) { const n = b.name, side = n.endsWith('_l') ? 'L' : n.endsWith('_r') ? 'R' : '';
    if (side && /^(upperarm|lowerarm|hand|index|middle|ring|pinky|thumb)/.test(n)) return 'arm' + side;
    if (side && /^(thigh|calf|foot|ball)/.test(n)) return 'leg' + side;
    if (n === 'Head' || n === 'neck_01') return 'head'; if (/spine|pelvis|clavicle/.test(n)) return 'torso'; }
  return null;
}
function skinned(g) { let sm = null; g.userData.rig?.model.traverse(o => { if (o.isSkinnedMesh && !sm) sm = o; }); return sm; }
// vertex/triangle subset of one bone chain (cached per geometry + bone)
function subset(sm, boneName) {
  const key = sm.geometry.uuid + boneName; if (cache.has(key)) return cache.get(key);
  const bones = sm.skeleton.bones, root = bones.find(b => b.name === boneName); const ids = new Set();
  bones.forEach((b, i) => { for (let p = b; p; p = p.parent) if (p === root) { ids.add(i); break; } });
  const si = sm.geometry.attributes.skinIndex, sw = sm.geometry.attributes.skinWeight, n = si.count, sel = new Int32Array(n).fill(-1); const verts = [];
  for (let v = 0; v < n; v++) { let w = 0; for (let k = 0; k < 4; k++) if (ids.has(si.getComponent(v, k))) w += sw.getComponent(v, k); if (w > 0.5) { sel[v] = verts.length; verts.push(v); } }
  const idx = sm.geometry.index, tris = []; for (let t = 0; t < idx.count; t += 3) { const a = sel[idx.getX(t)], b = sel[idx.getX(t + 1)], c = sel[idx.getX(t + 2)]; if (a >= 0 && b >= 0 && c >= 0) tris.push(a, b, c); }
  const r = { verts, tris }; cache.set(key, r); return r;
}

// cut a limb: g = rigged person/zombie group, limb = 'armL'|'armR'|'legL'|'legR'|'head'; from = {x,y} of the shooter (gib flies away)
export function sever(g, limb, from, o = {}) {
  const u = g.userData, r = u.rig; if (!r || !G) return false; u.lost ||= {};
  if (u.lost[limb]) return false;
  const lower = !o.full && limb !== 'head' && Math.random() < 0.35, bn = lower ? LOWER[limb] : ROOT[limb], bone = r.bones[bn]; if (!bone) return false;
  const sm = skinned(g); if (!sm) return false;
  const kind = bloodKind(u, 'human');
  r.model.updateMatrixWorld(true);
  // bake the posed limb into a gib, centred on the joint
  const j = new THREE.Vector3(); bone.getWorldPosition(j);
  const S = subset(sm, bn); if (S.verts.length > 8) {
    const pos = new Float32Array(S.verts.length * 3), col = new Float32Array(S.verts.length * 3), uv = new Float32Array(S.verts.length * 2), v = new THREE.Vector3();
    const C = sm.geometry.attributes.color, UV = sm.geometry.attributes.uv;
    S.verts.forEach((vi, i) => { sm.getVertexPosition(vi, v); v.applyMatrix4(sm.matrixWorld).sub(j); pos.set([v.x, v.y, v.z], i * 3); col.set([C.getX(vi), C.getY(vi), C.getZ(vi)], i * 3); if (UV) uv.set([UV.getX(vi), UV.getY(vi)], i * 2); });
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('color', new THREE.BufferAttribute(col, 3)); if (UV) geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    geo.setIndex(S.tris); geo.computeVertexNormals();
    const mesh = new THREE.Mesh(geo, sm.material); mesh.position.copy(j); mesh.frustumCulled = false;
    const cap = new THREE.Mesh(capGeo, capMat[kind]); cap.scale.setScalar(limb.startsWith('leg') ? 0.075 : limb === 'head' ? 0.07 : 0.055); mesh.add(cap);
    if (limb !== 'head') { const bb = new THREE.Mesh(boneGeo, boneMat); bb.scale.setScalar(cap.scale.x * 0.5); bb.position.y = 0; mesh.add(bb); }
    G.scene.add(mesh);
    const fx = from?.x ?? (u.x - 1), fy = from?.y ?? u.y, dx = (u.x - fx), dy = (u.y - fy), l = Math.hypot(dx, dy) || 1, pw = o.power ?? 1;
    gibs.push({ mesh, kind, t: 0, vx: dx / l * (2 + 2.5 * pw) + (Math.random() - 0.5) * 2, vy: dy / l * (2 + 2.5 * pw) + (Math.random() - 0.5) * 2, vz: 2.5 + Math.random() * 2 * pw,
      ax: (Math.random() - 0.5) * 14, az: (Math.random() - 0.5) * 14, rest: false, lie: Math.random() < 0.5 ? 1 : -1, r: limb.startsWith('leg') ? 0.09 : 0.06 });
    while (gibs.length > 36) { const q = gibs.shift(); G.scene.remove(q.mesh); q.mesh.geometry.dispose(); }
  }
  // collapse the limb (props on it go too) and cap the stump on the parent bone
  bone.scale.setScalar(TINY); (u.lostBones ||= []).push(bone); u.lost[limb] = lower ? 'lower' : 'full';
  const par = bone.parent; if (par) { const stump = new THREE.Mesh(capGeo, capMat[kind]); const ws = new THREE.Vector3(); par.getWorldScale(ws); stump.position.copy(bone.position); stump.scale.setScalar((limb.startsWith('leg') ? 0.085 : 0.06) / (ws.x || 1)); par.add(stump); stump.frustumCulled = false; stump.userData[r.kind === 'zombie' ? 'zombie' : 'npc'] = g; }
  // blood: burst at the joint, then a bleeding stump
  const jx = j.x, jy = -j.z; spray(jx, jy, j.y, kind, 0, 0, 30); splat(jx, jy, kind, 0.7, 0, 1);
  bleeders.push({ g, bone: par || bone, kind, t: 0, dur: limb === 'head' ? 6 : 28, next: 0, nextS: 0.6 });
  // consequences: legs → crawler (dead + clowns) or final stand (humans)
  if (limb.startsWith('leg')) { if (r.kind === 'zombie' || u.clown || u.faction === 'clowns') { u.crawl = true; u.speed = (u.speed || 1) * 0.4; } else if (!u.dead) { u.downed = true; u.downT = 25 + Math.random() * 15; } }
  return true;
}

export function applyLost(u) { if (u.lostBones) for (const b of u.lostBones) b.scale.setScalar(TINY); }

const _v = new THREE.Vector3();
function update(dt) {
  if (!G) return;
  for (const q of gibs) { if (q.rest) continue; q.t += dt; const m = q.mesh;
    q.vz -= 15 * dt; m.position.x += q.vx * dt; m.position.z -= q.vy * dt; m.position.y += q.vz * dt; m.rotation.x += q.ax * dt; m.rotation.z += q.az * dt;
    const gz = G.ground.at(m.position.x, -m.position.z), W = (window.__player || window.__G?.player)?.W, s = W?.surface ? Math.max(gz, W.surface(m.position.x, -m.position.z, m.position.y + 0.3)) : gz;
    const onG = m.position.y < s + q.r + 0.05; if (onG) { const w = (a) => Math.atan2(Math.sin(a), Math.cos(a)), f = Math.min(1, dt * 9); m.rotation.x = w(m.rotation.x); m.rotation.z = w(m.rotation.z); m.rotation.x += (q.lie * Math.PI / 2 - m.rotation.x) * f; m.rotation.z += (0 - m.rotation.z) * f; }   // settle lying down
    if (m.position.y < s + q.r) { m.position.y = s + q.r; if (q.vz < -2) { splat(m.position.x, -m.position.z, q.kind, 0.3, 0, 0); } q.vz = Math.abs(q.vz) > 1.5 ? -q.vz * 0.3 : 0; q.vx *= 0.55; q.vy *= 0.55; q.ax *= 0.5; q.az *= 0.5; if (Math.abs(q.vz) < 0.01 && Math.hypot(q.vx, q.vy) < 0.15 && Math.abs(m.rotation.x - q.lie * Math.PI / 2) < 0.05) q.rest = true; }
    if (q.t > 0.05 && Math.random() < dt * 8) spray(m.position.x, -m.position.z, m.position.y, q.kind, 0, 0, 2); }
  for (let i = bleeders.length - 1; i >= 0; i--) { const b = bleeders[i]; b.t += dt; if (b.t > b.dur || !b.g.parent) { bleeders.splice(i, 1); continue; }
    if ((b.next -= dt) <= 0) { b.next = 0.18 + b.t * 0.02; b.bone.getWorldPosition(_v); spray(_v.x, -_v.z, _v.y, b.kind, 0, 0, b.t < 2 ? 5 : 2); }
    if ((b.nextS -= dt) <= 0) { b.nextS = 0.9 + b.t * 0.05; const u = b.g.userData; splat(u.x + (Math.random() - 0.5) * 0.4, u.y + (Math.random() - 0.5) * 0.4, b.kind, 0.25 + Math.random() * 0.2, 0, 0); } }
}
