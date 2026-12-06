// Rigged survivors + zombies restyled from OUR player model (same mesh, same skeleton, same UAL clips).
// - Vertex colours on the player mesh fall into a few material clusters (jacket, jeans, boots, skin, hair, collar, face
//   details). Each variant clones the geometry once and repaints those clusters, so it costs one colour buffer per variant,
//   not per NPC. NPCs are SkeletonUtils clones that share the variant geometry and material.
// - Survivors wear winter outfits (parkas, toques, jeans, boots) with varied skin and hair, plus some hats and backpacks,
//   and play idle and walk clips.
// - Zombies get grey-green desaturated skin, torn and blood-spattered clothes, a hunched spine, arms forward, and a slow
//   shamble. Per-zombie variation covers hunch, arm angle, gait speed and scale.
// - Deaths play the player's own Death01 clip on the same rig (the player bail) while ragdollStep() supplies the knock-back
//   impulse, hop, wall bounces and slide.
// - LOD: mixers tick every frame within 35 m, every 3rd frame out to 80 m, and freeze beyond that. Bridge hordes use one
//   baked, posed zombie mesh in an InstancedMesh.
// The returned Group faces +x, the same as the old box people, so all the movement and ragdoll code is unchanged.
import * as THREE from 'three';
import * as SkeletonUtils from 'three/addons/utils/SkeletonUtils.js';
import { applyLost } from './gore.js';

let BASE = null, SKM = null, CLUSTER = null, PRISTINE = null;
const CL = { jacket: [0.42, 0.36, 0.24], skin: [0.86, 0.66, 0.54], boots: [0.24, 0.16, 0.10], jeans: [0.15, 0.19, 0.29], collar: [0.47, 0.47, 0.49], hair: [0.66, 0.53, 0.32], detail: [0.26, 0.18, 0.12], white: [0.88, 0.85, 0.78] };
const KEYS = Object.keys(CL);
const rigs = new Set();
const hex = (h) => { const c = new THREE.Color(h); return [c.r, c.g, c.b]; };
const R = (a) => a[Math.floor(Math.random() * a.length)];

export const PALETTE = {
  skin: [0xe0b8a0, 0xd8a888, 0xc08a68, 0x9a6a4a, 0x6a4430, 0xf0ccb4],
  hair: [0x2a1a10, 0x4a3020, 0x8a6a40, 0xc8a870, 0x1a1a1a, 0x9a9a98, 0x6a2a18],
  parka: [0x8a2a22, 0x2a3a5a, 0x3a4a2a, 0x1e1e22, 0x6a5a3a, 0x2a5a6a, 0xa86a20, 0x5a2a4a, 0x7a7a72, 0x3a2a1e],
  jeans: [0x2a3450, 0x1e2232, 0x3a4060, 0x2a2a2a, 0x4a4030, 0x3a3a44],
  boots: [0x2a1c12, 0x1a1612, 0x4a3420, 0x3a3a3a],
  collar: [0xb8b0a0, 0x7a6a50, 0x3a3a3a, 0xc8c0b0, 0x8a2a22],
  toque: [0xb02020, 0x202020, 0xd0c040, 0x2a4a8a, 0xe0e0e0, 0x2a6a3a, 0x8a4aa0],
};

// --- one-time setup with the loaded player model ---
export function initNpc(model) {
  BASE = model; PRISTINE = SkeletonUtils.clone(model.root); PRISTINE.updateMatrixWorld(true);   // bind pose, before the player animates
  PRISTINE.traverse(o => { if (o.isSkinnedMesh && !SKM) SKM = o; });
  const col = SKM.geometry.attributes.color, n = col.count; CLUSTER = new Uint8Array(n);
  for (let i = 0; i < n; i++) { let best = 0, bd = 9; const r = col.getX(i), g = col.getY(i), b = col.getZ(i);
    KEYS.forEach((k, j) => { const c = CL[k], d = (r - c[0]) ** 2 + (g - c[1]) ** 2 + (b - c[2]) ** 2; if (d < bd) { bd = d; best = j; } }); CLUSTER[i] = best; }
}
export const npcReady = () => !!BASE;

function hash(x, y, z) { const s = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453; return s - Math.floor(s); }
function paint(pal, zombie, naked) {
  const g = SKM.geometry.clone(), col = g.attributes.color, pos = g.attributes.position, itemSize = col.itemSize, arr = new Float32Array(col.count * itemSize);
  for (let i = 0; i < col.count; i++) {
    const k = KEYS[CLUSTER[i]]; let c = pal[k] || [col.getX(i), col.getY(i), col.getZ(i)];
    if (naked && (k === 'detail' || k === 'white') && pos.getY(i) < 1.46) c = pal.skin;   // m68: no stray dark/white clothing bits on the body (face details above the chin stay)
    if (zombie && (k === 'jacket' || k === 'jeans' || k === 'collar')) {
      const h = hash(pos.getX(i) * 9, pos.getY(i) * 9, pos.getZ(i) * 9);
      if (h < 0.07) c = pal.skin;                                                    // tears showing grey skin
      else if (h < 0.2) c = [0.32 + h * 0.3, 0.05, 0.04];                            // dried blood
    }
    if (zombie && k === 'skin') { const h = hash(pos.getX(i) * 13, pos.getY(i) * 13, pos.getZ(i) * 13); if (h < 0.12) c = [0.3, 0.08, 0.06]; else if (h < 0.3) c = c.map(v => v * 0.82); }
    if (zombie && k === 'white') c = [0.85, 0.75, 0.55];
    arr[i * itemSize] = c[0]; arr[i * itemSize + 1] = c[1]; arr[i * itemSize + 2] = c[2]; if (itemSize === 4) arr[i * 4 + 3] = 1;
  }
  g.setAttribute('color', new THREE.BufferAttribute(arr, itemSize));
  return g;
}
const desat = (c, s, m = 1) => { const l = (c[0] + c[1] + c[2]) / 3; return c.map(v => (l + (v - l) * s) * m); };
const variants = { civ: [], zombie: [] };
function variant(kind, o = {}) {
  if (kind === 'zombie') {
    if (variants.zombie.length < 6) {
      const pal = { skin: desat(hex(R([0x8a9a7a, 0x7a8a72, 0x96a088, 0x6e7e66])), 0.6), hair: desat(hex(R(PALETTE.hair)), 0.4, 0.7), jacket: desat(hex(R(PALETTE.parka)), 0.35, 0.7),
        jeans: desat(hex(R(PALETTE.jeans)), 0.4, 0.75), boots: hex(R(PALETTE.boots)), collar: desat(hex(R(PALETTE.collar)), 0.3, 0.6), detail: [0.15, 0.08, 0.06] };
      variants.zombie.push(paint(pal, true));
    }
    return R(variants.zombie);
  }
  if (o.naked) {   // m68: naturists — every clothing cluster painted skin; the model has no nipples/genitals, leaf geometry covers the rest (naturists.js). Cached per skin+hair.
    const key = (o.skin ?? 0) + '|' + (o.hairc ?? 0), sk = hex(o.skin ?? 0xe0b8a0); variants.naked ||= {};
    return variants.naked[key] ||= paint({ skin: sk, hair: hex(o.hairc ?? 0x4a3020), jacket: sk, jeans: sk, boots: sk, collar: sk }, false, true); }
  const custom = o.coat != null || o.skin != null || o.pants != null || o.hairc != null;
  if (custom || variants.civ.length < 10) {
    const pal = { skin: hex(o.skin ?? R(PALETTE.skin)), hair: hex(o.hairc ?? R(PALETTE.hair)), jacket: hex(o.coat ?? R(PALETTE.parka)), jeans: hex(o.pants ?? R(PALETTE.jeans)), boots: hex(R(PALETTE.boots)), collar: hex(R(PALETTE.collar)) };
    const g = paint(pal, false); if (!custom) variants.civ.push(g); return g;
  }
  return R(variants.civ);
}

// model-space point -> bone-local (rest pose) so props/eyes ride the bone
function boneLocal(bone, root, p) { root.updateMatrixWorld(true); const inv = new THREE.Matrix4().copy(root.matrixWorld).invert(); const m = new THREE.Matrix4().multiplyMatrices(inv, bone.matrixWorld).invert(); return new THREE.Vector3(...p).applyMatrix4(m); }

const MAT = {};
const mat = (c) => MAT[c] ??= new THREE.MeshBasicMaterial({ color: c });
export function makeRigged(kind, o = {}) {
  const g = new THREE.Group(), model = SkeletonUtils.clone(PRISTINE); model.rotation.y = Math.PI / 2; g.add(model);
  let sm = null; const bones = {}; model.traverse(b => { if (b.isSkinnedMesh) sm = b; if (b.isBone) bones[b.name] = b; });
  sm.geometry = variant(kind, o); sm.frustumCulled = false;
  const sc = kind === 'zombie' ? 0.94 + Math.random() * 0.1 : (o.child ? 0.8 : 0.93 + Math.random() * 0.12); model.scale.setScalar(sc); if (o.stocky) { model.scale.x *= 1.12; model.scale.z *= 1.12; }
  const head = bones.Head, eyeLocal = [-1, 1].map(s => boneLocal(head, model, [s * 0.034, 1.675, 0.112]));
  const add = (bone, geo, m, p) => { const mesh = new THREE.Mesh(geo, m); mesh.position.copy(boneLocal(bone, model, p)); const bm = new THREE.Matrix4().multiplyMatrices(new THREE.Matrix4().copy(model.matrixWorld).invert(), bone.matrixWorld); mesh.quaternion.setFromRotationMatrix(bm).invert(); bone.add(mesh); mesh.frustumCulled = false; return mesh; };
  if (kind !== 'zombie') {
    if (o.hat !== false && (o.hatc != null || Math.random() < 0.55)) { const t = add(head, new THREE.SphereGeometry(0.115, 8, 5, 0, Math.PI * 2, 0, Math.PI * 0.55), mat(o.hatc ?? R(PALETTE.toque)), [0, 1.735, 0.0]); if (Math.random() < 0.5) add(head, new THREE.SphereGeometry(0.035, 5, 4), mat(0xe8e4dc), [0, 1.86, 0]); }
    if (o.backpack ?? Math.random() < 0.3) add(bones.spine_03, new THREE.BoxGeometry(0.3, 0.38, 0.16), mat(R([0x3a4a2a, 0x2a2a3a, 0x6a2a1a, 0x4a3a2a])), [0, 1.33, -0.2]);
    if (o.vest) add(bones.spine_03, new THREE.BoxGeometry(0.4, 0.34, 0.3), mat(0xf07818), [0, 1.32, 0.0]);
    if (o.fitted) { add(head, new THREE.SphereGeometry(0.118, 10, 6, 0, Math.PI * 2, 0, Math.PI * 0.5), mat(o.fitted), [0, 1.73, 0.0]); add(head, new THREE.BoxGeometry(0.2, 0.014, 0.12), mat(o.fitted), [0, 1.735, 0.15]); }   // m24: fitted cap, flat brim
    if (o.tee) add(bones.spine_03, new THREE.BoxGeometry(0.15, 0.3, 0.02), mat(o.tee), [0, 1.3, 0.125]);   // m24: tee showing between open jacket fronts
    if (o.beard) add(head, new THREE.BoxGeometry(0.13, 0.11, 0.06), mat(o.beard), [0, 1.575, 0.1]);   // m68: a full beard (naturist elder)
    if (o.chain) { add(bones.neck_01, new THREE.TorusGeometry(0.095, 0.011, 4, 14).rotateX(Math.PI / 2.6), mat(0xd8b040), [0, 1.43, 0.04]); add(bones.spine_03, new THREE.BoxGeometry(0.05, 0.06, 0.015), mat(0xe8c050), [0, 1.355, 0.14]); }   // m24: gold chain + pendant
  } else if (Math.random() < 0.2) add(head, new THREE.SphereGeometry(0.115, 8, 5, 0, Math.PI * 2, 0, Math.PI * 0.55), mat(R([0x3a3a34, 0x4a2a22, 0x2a3040])), [0, 1.735, 0]);
  let gun = null; if (o.gun) { gun = add(bones.hand_r, new THREE.BoxGeometry(0.78, 0.075, 0.055), mat(0x1a1612), [-0.98, 1.43, 0.0]);
    add(bones.hand_r, new THREE.BoxGeometry(0.05, 0.12, 0.04), mat(0x241c14), [-0.76, 1.37, 0.0]); add(bones.hand_r, new THREE.BoxGeometry(0.05, 0.14, 0.035), mat(0x2a2a2a), [-0.92, 1.36, 0.0]); }
  // a bit more variety on the living: scarves, glasses, beards
  if (kind !== 'zombie' && !o.plain) {
    if (Math.random() < 0.3) add(bones.neck_01, new THREE.TorusGeometry(0.085, 0.035, 5, 10).rotateX(Math.PI / 2), mat(R([0x8a1a1a, 0x2a4a7a, 0xd8c8a0, 0x3a5a2a, 0x6a2a6a])), [0, 1.5, 0.01]);
    if (Math.random() < 0.15) for (const sx of [-1, 1]) add(head, new THREE.BoxGeometry(0.045, 0.03, 0.01), mat(0x141414), [sx * 0.035, 1.677, 0.118]);
    if (!o.child && Math.random() < 0.18) add(head, new THREE.BoxGeometry(0.11, 0.07, 0.05), mat(R([0x2a1a10, 0x4a3020, 0x6a5a4a, 0x9a9a98])), [0, 1.585, 0.1]);
  }
  const mixer = new THREE.AnimationMixer(model), actions = {};
  for (const n of ['Idle_Loop', 'Walk_Loop', 'Death01', 'Jog_Fwd_Loop', ...(kind === 'zombie' ? Z_CLIPS : C_CLIPS), ...HIT_CLIPS]) if (BASE.clips[n]) actions[n] = mixer.clipAction(BASE.clips[n]);
  for (const n of ['Death01', ...ONCE]) if (actions[n]) { actions[n].setLoop(THREE.LoopOnce); actions[n].clampWhenFinished = true; }
  const dummy = () => new THREE.Object3D();
  g.userData = { legL: dummy(), legR: dummy(), armL: dummy(), armR: dummy(), torso: dummy(), head, eyeLocal, gun, ph: Math.random() * 6, rig: { kind, model, mixer, actions, bones, cur: null, last: null, frame: Math.floor(Math.random() * 3),
    hunch: 0.3 + Math.random() * 0.25, arm: 1.05 + Math.random() * 0.35, armSkew: (Math.random() - 0.5) * 0.3, gait: 0.55 + Math.random() * 0.25, tilt: (Math.random() - 0.5) * 0.25,
    // m27 Dead Rising shamble variety: a third limp (one leg drags), a quarter carry one dead arm hanging, a few lurch fast; living idles vary
    limp: Math.random() < 0.34 ? (Math.random() < 0.5 ? -1 : 1) * (0.25 + Math.random() * 0.3) : 0, deadArm: Math.random() < 0.25 ? (Math.random() < 0.5 ? 'l' : 'r') : null,
    lurch: Math.random() < 0.12, idle: kind === 'zombie' ? 'Zombie_Idle_Loop' : o.idle || R(['Idle_Loop', 'Idle_Loop', 'Idle_Loop', 'Idle_FoldArms_Loop', 'Idle_Talking_Loop', 'Idle_TalkingPhone_Loop']) } };
  g.traverse(m => { if (m.isMesh) m.userData[kind === 'zombie' ? 'zombie' : 'npc'] = g; });
  play(g.userData.rig, 'Idle_Loop', 0); g.userData.rig.actions.Idle_Loop && (g.userData.rig.actions.Idle_Loop.time = Math.random() * 2);
  rigs.add(g); return g;
}
const Z_CLIPS = ['Zombie_Idle_Loop', 'Zombie_Walk_Fwd_Loop', 'Zombie_Scratch'], C_CLIPS = ['Idle_FoldArms_Loop', 'Idle_Talking_Loop', 'Idle_TalkingPhone_Loop', 'Idle_No_Loop', 'Sitting_Idle_Loop', 'Idle_Torch_Loop'];
const HIT_CLIPS = ['Hit_Chest', 'Hit_Head', 'Hit_Knockback', 'LayToIdle'], ONCE = ['Zombie_Scratch', ...HIT_CLIPS];
// m27 (t424u Rockstar-style reactions): a procedural hit reaction on any rigged person. power < 1: flinch (Hit_Chest / Hit_Head) with a
// short shove; power >= 1: knocked flat (Hit_Knockback, then LayToIdle gets them back up). u.kb is the shove velocity (map m/s) that
// life.js applies with collisions while the reaction plays (no movement / bites meanwhile).
export function reactHit(g, fx, fy, power = 0.5, head = false) {
  const u = g.userData; if (!u || u.dead) return; const dx = (u.x ?? g.position.x) - fx, dy = (u.y ?? -g.position.z) - fy, d = Math.hypot(dx, dy) || 1;
  const kd = power >= 1, sp = kd ? 3.2 + power * 1.6 : 1.4 + power * 2.2;
  u.kb = { x: dx / d * sp, y: dy / d * sp }; u.face = Math.atan2(-dy, -dx);
  if (kd) { u.kdT = 2.25; u.hitT = 0; } else if (!(u.kdT > 0)) { u.hitT = head ? 0.43 : 0.36; u.hitClip = head ? 'Hit_Head' : 'Hit_Chest'; if (u.rig?.actions[u.hitClip]) u.rig.actions[u.hitClip].reset(); }
  if (u.rig) { u.rig.cur = u.rig.cur === u.rig.actions.Hit_Knockback && kd ? null : u.rig.cur; }
}
export function reacting(u) { return u.kdT > 0 || u.hitT > 0 || u.frozenT > 0 || u.stopT > 0; }   // DR: frozen (Snowball Cannon...) / hit-stop hold the body too
function play(r, name, fade = 0.25) { const a = r.actions[name]; if (!a || r.cur === a) return; a.reset(); a.play(); if (r.cur && fade) { a.fadeIn(fade); r.cur.fadeOut(fade); } else if (r.cur) r.cur.stop(); r.cur = a; }

const _q = new THREE.Quaternion(), _pq = new THREE.Quaternion(), _mq = new THREE.Quaternion(), _ax = new THREE.Vector3();
export function rotModel(r, bone, ax, ang) { if (!bone) return; r.model.getWorldQuaternion(_mq); _ax.set(...ax).applyQuaternion(_mq); bone.parent.getWorldQuaternion(_pq); _ax.applyQuaternion(_pq.invert()); _q.setFromAxisAngle(_ax, ang); bone.quaternion.premultiply(_q); }
function zombiePose(r, k = 1) {
  const B = r.bones, zc = r.cur && (r.cur === r.actions.Zombie_Walk_Fwd_Loop || r.cur === r.actions.Zombie_Idle_Loop), ak = zc ? 0.3 : 1;   // the UAL zombie clips already hunch + reach: only add the per-zombie variation
  rotModel(r, B.spine_01, [1, 0, 0], r.hunch * 0.6 * k * (zc ? 0.4 : 1)); rotModel(r, B.spine_03, [1, 0, 0], r.hunch * 0.5 * k * (zc ? 0.4 : 1)); rotModel(r, B.spine_01, [0, 0, 1], r.tilt * k);
  rotModel(r, B.neck_01, [1, 0, 0], -r.hunch * 0.7 * k * (zc ? 0.5 : 1));
  const al = r.deadArm === 'l' ? (zc ? 1.0 : 0) : -(zc ? r.arm - 1.0 : r.arm) * ak, ar = r.deadArm === 'r' ? (zc ? 1.0 : 0) : -(zc ? r.arm - 1.0 + r.armSkew : r.arm + r.armSkew) * ak;   // dead arm: hangs at the side
  rotModel(r, B.upperarm_l, [1, 0, 0], al * k); rotModel(r, B.upperarm_r, [1, 0, 0], ar * k);
  rotModel(r, B.lowerarm_l, [1, 0, 0], (r.deadArm === 'l' ? 0.1 : -0.25) * k); rotModel(r, B.lowerarm_r, [1, 0, 0], (r.deadArm === 'r' ? 0.1 : -0.35) * k);
  if (r.limp && r.cur === r.actions.Zombie_Walk_Fwd_Loop) {   // limp: the bad leg stays stiff and drags, the hips dip onto it every stride
    const a = r.cur, ph = (a.time / (a.getClip().duration || 1)) * Math.PI * 2, bad = r.limp > 0 ? 'l' : 'r', L = Math.abs(r.limp);
    rotModel(r, B['thigh_' + bad], [1, 0, 0], 0.25 * L * k); rotModel(r, B['calf_' + bad], [1, 0, 0], -0.5 * L * k);
    rotModel(r, B.pelvis, [0, 0, 1], Math.sign(r.limp) * (0.12 + 0.1 * Math.sin(ph)) * L * k); rotModel(r, B.spine_02 || B.spine_01, [0, 0, 1], -Math.sign(r.limp) * 0.1 * L * k);
  }
}
// m27: the living look around while idle (Rockstar idle variety): slow head yaw/pitch drift, the odd weight shift
function lookAround(r, u, t) { const B = r.bones, s = u.ph || 0; rotModel(r, B.neck_01, [0, 1, 0], Math.sin(t * 0.37 + s) * Math.sin(t * 0.13 + s * 2) * 0.55); rotModel(r, B.neck_01, [1, 0, 0], Math.sin(t * 0.23 + s) * 0.08);
  rotModel(r, B.pelvis, [0, 0, 1], Math.sin(t * 0.21 + s * 3) * 0.05); }

// killer clowns: half-infected — a lighter hunch than the dead plus sudden shoulder/arm spasms
function clownPose(r, u) {
  const B = r.bones, t = performance.now() / 1000 + (u.twitch || 0), j = Math.sin(t * 7.3) * Math.sin(t * 2.9);
  rotModel(r, B.spine_01, [1, 0, 0], r.hunch * 0.3); rotModel(r, B.neck_01, [0, 0, 1], j > 0.8 ? 0.5 : 0); rotModel(r, B.neck_01, [1, 0, 0], -0.15);
  if (j < -0.75) { rotModel(r, B.upperarm_l, [1, 0, 0], -1.1); rotModel(r, B.lowerarm_l, [1, 0, 0], -0.9); }
  rotModel(r, B.upperarm_r, [0, 0, 1], -0.25 - Math.max(0, j) * 0.4);
}
// crawler: prone, pulling itself along with the arms, head craned up (zombies and clowns that lost a leg)
function crawlPose(r, u) {
  const B = r.bones, m = r.model, ph = (u.ph || 0) * 1.4, dead = u.dead, k = dead ? 0 : 1;
  m.rotation.order = 'ZYX'; m.rotation.z = dead ? -1.55 : -1.42; m.position.set(-1.05, dead ? 0.05 : 0.1, 0);
  rotModel(r, B.neck_01, [1, 0, 0], -0.95 * k); rotModel(r, B.Head, [1, 0, 0], -0.3 * k);
  rotModel(r, B.upperarm_l, [1, 0, 0], -(2.1 + Math.sin(ph) * 0.55) * k - 0.3); rotModel(r, B.upperarm_r, [1, 0, 0], -(2.1 - Math.sin(ph) * 0.55) * k - 0.3);
  rotModel(r, B.lowerarm_l, [1, 0, 0], -0.5 * Math.max(0, Math.cos(ph)) * k); rotModel(r, B.lowerarm_r, [1, 0, 0], -0.5 * Math.max(0, -Math.cos(ph)) * k);
  rotModel(r, B.spine_01, [0, 0, 1], Math.sin(ph) * 0.12 * k); rotModel(r, B.thigh_l, [1, 0, 0], 0.15); rotModel(r, B.thigh_r, [1, 0, 0], 0.15);
}
// final stand: sat on the stump(s), leaning back on one hand; once dead they tip over backwards
function downPose(r, u) {
  const B = r.bones, m = r.model, sc = m.scale.x || 1, dead = u.dead;
  m.rotation.order = 'ZYX'; m.rotation.z = dead ? 1.35 : 0.22; m.position.set(dead ? 0.5 : 0, dead ? -0.72 * sc : -0.8 * sc, 0);
  rotModel(r, B.upperarm_l, [1, 0, 0], 0.7); rotModel(r, B.spine_01, [1, 0, 0], 0.15);
  if (!u.gun && !dead) { rotModel(r, B.upperarm_r, [1, 0, 0], -0.5); rotModel(r, B.lowerarm_r, [1, 0, 0], -1.2); }   // hand pressed to the wound
  for (const n of ['thigh_l', 'thigh_r']) rotModel(r, B[n], [1, 0, 0], -1.4);
}
// shooting: both arms up, long gun shouldered (u.aimT is set by life.flash when they fire)
function aimPose(r, u) {
  const B = r.bones, k = Math.min(1, (u.aimT || 1) * 3);
  rotModel(r, B.upperarm_r, [1, 0, 0], -1.4 * k); rotModel(r, B.upperarm_r, [0, 1, 0], -0.15 * k); rotModel(r, B.lowerarm_r, [1, 0, 0], -0.1 * k);
  rotModel(r, B.upperarm_l, [1, 0, 0], -1.25 * k); rotModel(r, B.upperarm_l, [0, 1, 0], -0.65 * k); rotModel(r, B.lowerarm_l, [1, 0, 0], -0.35 * k);
  rotModel(r, B.spine_03, [0, 1, 0], 0.25 * k); rotModel(r, B.neck_01, [0, 1, 0], -0.2 * k);
}

// dancing (Klaus Veen's club crowd + the DJ): three styles on a ~124 bpm groove; u.ph offsets each dancer
function dancePose(r, u) {
  const B = r.bones, t = performance.now() / 1000 * 6.5 + (u.ph || 0), s = Math.sin(t), c = Math.cos(t * 0.5), st = u.dstyle || 0;
  if (st === 0) { rotModel(r, B.upperarm_l, [1, 0, 0], -2.5 - 0.35 * s); rotModel(r, B.upperarm_r, [1, 0, 0], -2.5 + 0.35 * s); rotModel(r, B.lowerarm_l, [1, 0, 0], -0.5); rotModel(r, B.lowerarm_r, [1, 0, 0], -0.5); }
  else if (st === 1) { rotModel(r, B.upperarm_r, [1, 0, 0], -1.9 - 0.7 * Math.max(0, s)); rotModel(r, B.lowerarm_r, [1, 0, 0], -0.9); rotModel(r, B.upperarm_l, [0, 0, 1], 0.45); rotModel(r, B.lowerarm_l, [1, 0, 0], -1.2); }
  else { rotModel(r, B.upperarm_l, [1, 0, 0], -1.0 - 0.6 * s); rotModel(r, B.upperarm_r, [1, 0, 0], -1.0 + 0.6 * s); rotModel(r, B.lowerarm_l, [1, 0, 0], -0.7); rotModel(r, B.lowerarm_r, [1, 0, 0], -0.7); }
  rotModel(r, B.spine_01, [0, 0, 1], 0.12 * s); rotModel(r, B.spine_03, [0, 1, 0], 0.22 * c); rotModel(r, B.neck_01, [1, 0, 0], 0.28 * Math.abs(s));
  rotModel(r, B.thigh_l, [1, 0, 0], -0.28 * Math.max(0, s)); rotModel(r, B.thigh_r, [1, 0, 0], -0.28 * Math.max(0, -s)); rotModel(r, B.calf_l, [1, 0, 0], 0.4 * Math.max(0, s)); rotModel(r, B.calf_r, [1, 0, 0], 0.4 * Math.max(0, -s));
}

// per frame: pick idle/walk from actual motion, LOD the mixer, zombie posture on top
export function updateRigs(dt, cam) {
  const cx = cam.position.x, cz = cam.position.z;
  for (const g of rigs) {
    if (!g.parent) { rigs.delete(g); continue; } if (!g.visible || (g.userData.pocket && !g.userData.pocket.visible)) continue;
    const r = g.userData.rig, u = g.userData, d = Math.hypot(g.position.x - cx, g.position.z - cz);
    const lp = r.last || g.position.clone(); const sp = Math.hypot(g.position.x - lp.x, g.position.z - lp.z) / Math.max(dt, 1e-3); r.last = (r.last || new THREE.Vector3()).copy(g.position);
    r.spd = (r.spd ?? 0) * 0.85 + sp * 0.15;
    if (u.aimT > 0) u.aimT -= dt;
    const Z = r.kind === 'zombie', A = r.actions;
    if (u.kdT > 0) u.kdT -= dt; if (u.hitT > 0) u.hitT -= dt; if (u.atkT > 0) u.atkT -= dt;
    const hold = u.frozenT > 0 || u.stopT > 0; if (u.frozenT > 0) u.frozenT -= dt; if (u.stopT > 0) u.stopT -= dt;   // DR: frozen solid / hit-stop: the pose holds
    if (u.dead && (u.crawl || u.downed)) play(r, 'Idle_Loop', 0.1);   // already on the ground: no stand-up death fall
    else if (u.dead) { if (r.cur !== A.Death01) { play(r, 'Death01', 0.12); A.Death01.timeScale = 1.15; } }
    else if (u.downed) play(r, 'Idle_Loop');
    else if (u.kdT > 0 && A.Hit_Knockback && !u.crawl) { if (u.kdT > 1.45) play(r, 'Hit_Knockback', 0.06); else { play(r, 'LayToIdle', 0.15); if (r.cur) r.cur.timeScale = 1.0; } }   // knocked flat, then back up
    else if (u.hitT > 0 && A[u.hitClip] && !u.crawl) play(r, u.hitClip, 0.05);
    else if (Z && u.atkT > 0 && A.Zombie_Scratch && !u.crawl) { play(r, 'Zombie_Scratch', 0.1); if (r.cur) r.cur.timeScale = 1.6; }   // the grab / claw
    else if (r.spd > 2.6 && !Z) play(r, 'Jog_Fwd_Loop');
    else if (r.spd > 0.25) { const zw = Z && A.Zombie_Walk_Fwd_Loop && !r.lurch; play(r, zw ? 'Zombie_Walk_Fwd_Loop' : 'Walk_Loop'); if (r.cur) r.cur.timeScale = Z ? (zw ? (0.75 + r.gait * 0.5) : r.gait) * Math.min(1.6, 0.6 + r.spd * 0.5) * (r.limp ? 0.85 : 1) : Math.min(1.4, 0.5 + r.spd * 0.45); }
    else play(r, (u.idleClip && A[u.idleClip]) ? u.idleClip : A[r.idle] ? r.idle : 'Idle_Loop');
    if (d > 80 && r.posed && !u.alwaysAnim) continue;                      // frozen far away (still holds its last pose)
    r.frame++; const every = d < 35 ? 1 : 3; if (r.frame % every) continue;
    r.mixer.update(hold ? 0 : dt * every);
    if (r.kind === 'zombie' && !u.crawl) zombiePose(r, u.dead ? Math.max(0, 1 - (u.deadT || 0) * 3) : (u.kdT > 0 ? 0 : u.hitT > 0 ? 0.5 : 1));
    else if (!u.dead && !u.crawl && !u.downed && !u.dance && !(u.aimT > 0) && !u.poseFn && r.spd < 0.25 && d < 35 && !(u.kdT > 0) && !(u.hitT > 0)) lookAround(r, u, performance.now() / 1000);
    else if (u.clown && !u.dead && !u.crawl) clownPose(r, u);
    if (u.crawl) crawlPose(r, u); else if (u.downed) downPose(r, u); else if (r.model.rotation.z) { r.model.rotation.z = 0; r.model.position.set(0, 0, 0); }
    if (u.dance && !u.dead && !u.crawl) dancePose(r, u);
    if (u.gun && !u.dead && (u.aimT > 0 || u.downed)) aimPose(r, u);
    if (u.poseFn) u.poseFn(r, u, rotModel);   // bespoke poses (swordsman.js: cross-legged meditation / slumped)
    if (u.lostBones) applyLost(u);
    r.posed = true;
  }
}
export function forgetRig(g) { rigs.delete(g); }

// one posed, painted, static zombie mesh (group space, faces +x) for InstancedMesh hordes
export function bakeZombie() {
  const z = makeRigged('zombie'), r = z.userData.rig; rigs.delete(z);
  play(r, 'Walk_Loop', 0); r.mixer.update(0.35); z.updateMatrixWorld(true); zombiePose(r, 1); z.updateMatrixWorld(true);
  let sm = null; r.model.traverse(o => { if (o.isSkinnedMesh) sm = o; });
  const n = sm.geometry.attributes.position.count, pos = new Float32Array(n * 3), v = new THREE.Vector3();
  for (let i = 0; i < n; i++) { sm.getVertexPosition(i, v); v.applyMatrix4(sm.matrixWorld); pos.set([v.x, v.y, v.z], i * 3); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const c = sm.geometry.attributes.color, cc = new Float32Array(n * 3); for (let i = 0; i < n; i++) cc.set([c.getX(i), c.getY(i), c.getZ(i)], i * 3); g.setAttribute('color', new THREE.BufferAttribute(cc, 3));
  g.setIndex(sm.geometry.index); g.computeVertexNormals();
  const e = z.userData.eyeLocal[1].clone().applyMatrix4(z.userData.head.matrixWorld); g.userData.eye = [e.x, e.y, Math.abs(e.z)];
  return g;
}
// attach a prop to a rigged person's bone, positioned in bind-pose model space (metres, y up, +z = facing). Used for faction
// costumes (Omerta masks/corsets/fedoras, Lane Watch helmets) and the player's wardrobe.
export function boneProp(g, boneName, geo, m, p, rot) {
  const r = g.userData.rig; if (!r) return null; const bone = r.bones[boneName] || r.bones.Head, model = r.model;
  const mesh = new THREE.Mesh(geo, m); mesh.position.copy(boneLocal(bone, model, p));
  const bm = new THREE.Matrix4().multiplyMatrices(new THREE.Matrix4().copy(model.matrixWorld).invert(), bone.matrixWorld); mesh.quaternion.setFromRotationMatrix(bm).invert();
  if (rot) mesh.quaternion.multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(...rot)));
  bone.add(mesh); mesh.frustumCulled = false; mesh.userData.npc = g; return mesh;
}
