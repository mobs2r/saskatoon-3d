// Player procedural animation layer (M3), applied after the UAL clips every frame (player.sync → poseFx):
// - SKATE: knees-bent riding stance with balance arms; a real push (the back foot steps off, plants and kicks back while the
//   front knee loads); tucked knees and wide arms in the air; reaching down for grabs; wide arms on grinds; manuals lean.
// - GUNS: every gun has a model (Walt's .22, 9 mm, revolver, Uzi, pump shotgun, hunting rifle, AK, LMG and Frost's scoped
//   bolt-action with the pale walnut stock). Lowered at your side/low-ready when walking, raised on RMB or when firing: arms
//   are aimed at the crosshair (two-handed grips, long guns shouldered), upper body twists to the aim, recoil kick and
//   muzzle flash per shot, Frost's bolt is worked by the left hand, reloads dip the gun. Melee: the hockey stick swings.
// - FINAL STAND: sat on the ground leaning back on one hand, gun up.
// All the maths is in model space derived from the skeleton itself (hips give left/right), so it doesn't care how the GLB
// was authored.
import * as THREE from 'three';
import { weaponInfo, weaponOf } from './gtahud.js';
import { SK } from './player.js';
import { swordMesh } from './swordmesh.js';
import { PROP_KEYS, propHeld } from './props.js';
import { applySkin, heldSkin } from './skins.js';

const M = {}; const mat = (c) => M[c] ??= new THREE.MeshBasicMaterial({ color: c });
function part(g, geo, c, x, y, z, rx = 0, ry = 0, rz = 0) { const m = new THREE.Mesh(geo, mat(c)); m.position.set(x, y, z); m.rotation.set(rx, ry, rz); g.add(m); return m; }
const box = (w, h, d) => new THREE.BoxGeometry(w, h, d), cyl = (r, l, n = 6) => new THREE.CylinderGeometry(r, r, l, n).rotateX(Math.PI / 2);
// gun models: origin = the firing hand's grip, barrel along +z, top = +y. muzzle z returned in userData.mz; foregrip in userData.fg
export function makeGun(key) {
  const g = new THREE.Group(), BL = 0x1a1a1c, GR = 0x2c2c2e, WD = 0x6a4224, MET = 0x50545a;
  let mz = 0.2, fg = 0.0, long = false;
  if (key === '22' || key === 'pistol') { part(g, box(0.028, 0.032, 0.19), key === '22' ? MET : BL, 0, 0.045, 0.06); part(g, box(0.026, 0.1, 0.036), key === '22' ? WD : GR, 0, -0.01, -0.012, -0.25); if (key === '22') part(g, cyl(0.007, 0.08), MET, 0, 0.05, 0.19); mz = key === '22' ? 0.23 : 0.16; }
  else if (key === 'revolver') { part(g, cyl(0.009, 0.16), MET, 0, 0.05, 0.12); part(g, cyl(0.022, 0.045, 8), MET, 0, 0.04, 0.02); part(g, box(0.026, 0.1, 0.036), WD, 0, -0.01, -0.02, -0.3); mz = 0.2; }
  else if (key === 'smg') { part(g, box(0.045, 0.06, 0.26), BL, 0, 0.04, 0.07); part(g, box(0.03, 0.17, 0.035), BL, 0, -0.05, 0.0); part(g, cyl(0.008, 0.06), BL, 0, 0.045, 0.22); mz = 0.25; fg = 0.12; }
  else if (key === 'shotgun') { long = true; part(g, cyl(0.012, 0.62), BL, 0, 0.06, 0.32); part(g, cyl(0.01, 0.46), BL, 0, 0.035, 0.26); part(g, box(0.04, 0.05, 0.14), WD, 0, 0.035, 0.3); part(g, box(0.042, 0.07, 0.18), GR, 0, 0.05, 0.02);
    part(g, box(0.035, 0.09, 0.34), WD, 0, 0.0, -0.22, 0.18); mz = 0.63; fg = 0.3; }
  else if (key === 'rifle' || key === 'frost') { long = true; const stock = key === 'frost' ? 0xb08a5a : WD;
    part(g, cyl(0.009, 0.66), key === 'frost' ? 0x22262c : BL, 0, 0.06, 0.38); part(g, box(0.038, 0.05, 0.62), stock, 0, 0.03, 0.18); part(g, box(0.034, 0.1, 0.32), stock, 0, -0.01, -0.24, 0.2);
    part(g, cyl(0.017, 0.3, 8), 0x101012, 0, 0.115, 0.1); for (const z of [-0.05, 0.25]) part(g, cyl(0.024, 0.04, 8), 0x101012, 0, 0.115, z);   // scope + bells
    part(g, box(0.012, 0.012, 0.05), MET, 0.035, 0.06, -0.03, 0, 0.5); mz = 0.71; fg = 0.3; }
  else if (key === 'ar') { long = true; part(g, box(0.045, 0.07, 0.3), BL, 0, 0.05, 0.06); part(g, cyl(0.009, 0.3), BL, 0, 0.06, 0.36); part(g, box(0.05, 0.05, 0.16), 0x8a4a22, 0, 0.045, 0.27);
    part(g, box(0.034, 0.13, 0.05), BL, 0, -0.04, 0.12, 0.35); part(g, box(0.034, 0.09, 0.3), 0x8a4a22, 0, 0.01, -0.22, 0.12); mz = 0.51; fg = 0.26; }
  else if (key === 'lmg') { long = true; part(g, box(0.07, 0.1, 0.42), GR, 0, 0.05, 0.1); part(g, cyl(0.016, 0.5), BL, 0, 0.06, 0.55); part(g, box(0.08, 0.11, 0.1), 0x3a4a2a, -0.06, -0.02, 0.06);
    part(g, box(0.04, 0.09, 0.28), BL, 0, 0.02, -0.25); for (const s of [-1, 1]) part(g, cyl(0.005, 0.24), MET, s * 0.04, -0.03, 0.62, 1.2, 0, s * 0.3); mz = 0.8; fg = 0.32; }
  // ---- t368u arsenal (all pre-2007 designs) ----
  else if (key === 'deagle') { part(g, box(0.034, 0.042, 0.25), 0x8a8e94, 0, 0.05, 0.08); part(g, box(0.03, 0.11, 0.042), BL, 0, -0.012, -0.015, -0.22); part(g, box(0.006, 0.01, 0.2), MET, 0, 0.074, 0.08); mz = 0.21; }
  else if (key === 'rifle22') { long = true; part(g, cyl(0.009, 0.42), BL, 0, 0.055, 0.3); part(g, box(0.034, 0.045, 0.5), WD, 0, 0.03, 0.14); part(g, box(0.03, 0.09, 0.28), WD, 0, -0.005, -0.22, 0.2); part(g, box(0.03, 0.04, 0.14), BL, 0, 0.06, 0.04); part(g, box(0.022, 0.03, 0.03), BL, 0, 0.0, 0.05); mz = 0.51; fg = 0.25; }
  else if (key === 'enfield') { long = true; part(g, cyl(0.009, 0.72), BL, 0, 0.065, 0.4); part(g, box(0.04, 0.05, 0.74), 0x5a3a1e, 0, 0.04, 0.2); part(g, box(0.036, 0.1, 0.32), 0x5a3a1e, 0, -0.005, -0.25, 0.2); part(g, box(0.03, 0.06, 0.07), BL, 0, -0.01, 0.06);
    part(g, cyl(0.006, 0.06), MET, 0.04, 0.07, -0.02, 0, 1.2); part(g, box(0.02, 0.02, 0.05), BL, 0, 0.09, 0.0); mz = 0.76; fg = 0.32; }
  else if (key === 'coach' || key === 'sawnoff') { long = key === 'coach'; const L = key === 'coach' ? 0.66 : 0.3, Z = L / 2 + 0.04; for (const sx of [-0.012, 0.012]) part(g, cyl(0.011, L), BL, sx, 0.06, Z); part(g, box(0.05, 0.04, L * 0.6), WD, 0, 0.035, Z * 0.7); part(g, box(0.05, 0.06, 0.1), MET, 0, 0.05, 0.0);
    if (key === 'coach') part(g, box(0.036, 0.09, 0.34), WD, 0, 0.0, -0.22, 0.18); else part(g, box(0.034, 0.1, 0.05), WD, 0, -0.03, -0.04, -0.4); for (const sx of [-0.014, 0.014]) part(g, box(0.006, 0.02, 0.02), MET, sx, 0.08, -0.03); mz = L + 0.06; fg = long ? 0.3 : 0.14; }
  else if (key === 'mp5') { part(g, box(0.042, 0.06, 0.3), BL, 0, 0.05, 0.08); part(g, cyl(0.022, 0.12, 8), BL, 0, 0.045, 0.27); part(g, cyl(0.008, 0.06), BL, 0, 0.05, 0.35); part(g, box(0.026, 0.15, 0.03), BL, 0, -0.04, 0.12, 0.35); part(g, box(0.03, 0.08, 0.035), BL, 0, -0.02, -0.01, -0.25);
    part(g, box(0.03, 0.05, 0.2), BL, 0, 0.04, -0.16); mz = 0.38; fg = 0.25; }
  else if (key === 'mini14') { long = true; part(g, cyl(0.009, 0.4), BL, 0, 0.06, 0.38); part(g, box(0.04, 0.05, 0.56), 0x7a5230, 0, 0.035, 0.12); part(g, box(0.034, 0.1, 0.3), 0x7a5230, 0, -0.005, -0.25, 0.2); part(g, box(0.026, 0.08, 0.04), BL, 0, -0.02, 0.1, 0.1); part(g, box(0.034, 0.03, 0.18), MET, 0, 0.07, 0.04); mz = 0.58; fg = 0.27; }
  else if (key === 'ak') { long = true; part(g, box(0.044, 0.065, 0.3), BL, 0, 0.05, 0.05); part(g, cyl(0.009, 0.3), BL, 0, 0.055, 0.36); part(g, cyl(0.008, 0.2), BL, 0, 0.08, 0.27); part(g, box(0.05, 0.05, 0.17), 0x8a3a18, 0, 0.04, 0.26);
    part(g, box(0.03, 0.15, 0.045), 0x30302c, 0, -0.06, 0.13, 0.5); part(g, box(0.03, 0.08, 0.035), 0x8a3a18, 0, -0.02, -0.03, -0.25); part(g, box(0.034, 0.08, 0.3), 0x8a3a18, 0, 0.01, -0.22, 0.12); mz = 0.52; fg = 0.27; }
  else if (key === 'sks') { long = true; part(g, cyl(0.009, 0.56), BL, 0, 0.062, 0.36); part(g, box(0.04, 0.05, 0.62), 0x7a4a24, 0, 0.035, 0.16); part(g, box(0.034, 0.1, 0.3), 0x7a4a24, 0, -0.005, -0.25, 0.2); part(g, box(0.03, 0.05, 0.08), BL, 0, -0.005, 0.06);
    part(g, box(0.008, 0.012, 0.3), MET, 0, 0.035, 0.5); mz = 0.65; fg = 0.3; }
  else if (key === 'bow') { long = true; const lim = (s) => part(g, box(0.03, 0.42, 0.04), 0x2a3a2a, 0, s * 0.27, 0.12, s * -0.25); lim(1); lim(-1); part(g, box(0.035, 0.18, 0.04), 0x3a3a3a, 0, 0, 0.06);
    for (const s2 of [1, -1]) part(g, cyl(0.035, 0.015, 10).rotateY(Math.PI / 2), 0x1a1a1a, 0, s2 * 0.47, 0.22); part(g, box(0.003, 0.95, 0.003), 0xd8d8c8, 0, 0, 0.27); part(g, cyl(0.004, 0.7), 0x9a5a2a, 0, 0.0, 0.2); mz = 0.5; }
  else if (key === 'hockey') { part(g, cyl(0.014, 1.35), 0xc8a26a, 0, 0, 0.55); part(g, box(0.02, 0.09, 0.3), 0x1a1a1a, 0, -0.03, 1.27, 0, 0, 0); mz = 1.3; long = true; }
  else if (key === 'bat') { part(g, new THREE.CylinderGeometry(0.035, 0.014, 0.82, 8).rotateX(Math.PI / 2), 0xc89a5a, 0, 0, 0.36); mz = 0.8; long = true; }
  else if (key === 'crowbar') { part(g, cyl(0.011, 0.72), 0x2a2a30, 0, 0, 0.3); part(g, box(0.02, 0.1, 0.03), 0x2a2a30, 0, 0.04, 0.68, 0.6); part(g, box(0.02, 0.03, 0.06), 0xa02020, 0, 0, -0.05); mz = 0.7; long = true; }
  else if (key === 'machete') { part(g, cyl(0.016, 0.13), 0x1a1a1a, 0, 0, 0.0); part(g, box(0.006, 0.055, 0.46), 0xb8bcc0, 0, 0.01, 0.3); mz = 0.55; long = true; }
  else if (key === 'golf') { part(g, cyl(0.008, 1.0), 0x9a9aa2, 0, 0, 0.45); part(g, box(0.04, 0.06, 0.1), 0x2a2a2a, 0, -0.03, 0.96); mz = 1.0; long = true; }
  else if (key === 'sword') { const sw = swordMesh(); sw.rotation.x = -Math.PI / 2; sw.position.z = 1.0; g.add(sw); mz = 1.0; long = true; }
  else if (PROP_KEYS.has(key)) { g.add(propHeld(key)); mz = 1.2; long = true; }   // m27 street junk (props.js)
  else if (key === 'melee') { part(g, cyl(0.014, 1.35), 0xc8a26a, 0, 0, 0.55); part(g, box(0.02, 0.09, 0.3), 0x1a1a1a, 0, -0.03, 1.27, 0, 0, 0); mz = 1.3; long = true; }
  else { part(g, box(0.03, 0.035, 0.18), BL, 0, 0.045, 0.06); part(g, box(0.026, 0.1, 0.036), GR, 0, -0.01, -0.012, -0.25); mz = 0.16; }
  const fs = long ? 0.34 : 0.22, fl = new THREE.Mesh(new THREE.PlaneGeometry(fs, fs), new THREE.MeshBasicMaterial({ map: flashTex(), color: 0xffe0a0, transparent: true, opacity: 1, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false }));   // M6b: star-burst texture (was a flat square)
  const fl2 = fl.clone(); fl2.rotation.y = Math.PI / 2; fl.add(fl2); fl.position.set(0, 0.06, mz + 0.08); fl.visible = false; g.add(fl);
  const MEL = /^(sword|melee|hockey|bat|crowbar|machete|golf)$/.test(key) || PROP_KEYS.has(key); g.userData = { mz, fg, long, fl, key: MEL ? 'melee' : key, v: key, silent: key === 'bow' }; g.traverse(o => { o.frustumCulled = false; }); return g;
}

// muzzle flash: hot core + 5 ragged spikes, soft falloff (one shared canvas texture)
let _flT = null; function flashTex() { if (_flT) return _flT; const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d');
  const rg = g.createRadialGradient(64, 64, 0, 64, 64, 60); rg.addColorStop(0, 'rgba(255,255,240,1)'); rg.addColorStop(0.18, 'rgba(255,220,120,0.95)'); rg.addColorStop(0.45, 'rgba(255,140,40,0.45)'); rg.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = rg; g.beginPath(); for (let i = 0; i < 10; i++) { const a = i / 10 * Math.PI * 2 - Math.PI / 2, R = i % 2 ? 16 : 52 + (i * 37 % 11); g.lineTo(64 + Math.cos(a) * R, 64 + Math.sin(a) * R); } g.closePath(); g.fill();
  const rc = g.createRadialGradient(64, 64, 0, 64, 64, 18); rc.addColorStop(0, 'rgba(255,255,255,1)'); rc.addColorStop(1, 'rgba(255,230,160,0)'); g.fillStyle = rc; g.fillRect(40, 40, 48, 48);
  _flT = new THREE.CanvasTexture(c); _flT.colorSpace = THREE.SRGBColorSpace; return _flT; }
const U0long = (k) => /shotgun|rifle|frost|^ar$|lmg|enfield|coach|mini14|^ak$|sks|bow|rifle22/.test(k);   // long guns stay visible (slung low) on the board
export function buildPlayerFx({ player: P, input, scene, cam, camState }) {
  const B = {}; P.model.traverse(o => { if (o.isBone) B[o.name] = o; });
  if (!B.upperarm_r || !B.thigh_l) return null;
  const guns = {}; let cur = null;
  const mq = new THREE.Quaternion(), mqi = new THREE.Quaternion(), _ax = new THREE.Vector3(), _pq = new THREE.Quaternion(), _q = new THREE.Quaternion(), _qi = new THREE.Quaternion();
  const up = new THREE.Vector3(), down = new THREE.Vector3(), left = new THREE.Vector3(), right = new THREE.Vector3(), fwd = new THREE.Vector3(), trav = new THREE.Vector3(), tmp = new THREE.Vector3(), tmp2 = new THREE.Vector3();
  const wp = (b, v = new THREE.Vector3()) => b.getWorldPosition(v);
  // rotate a bone about a MODEL-space axis
  function rot(bone, axM, ang) { if (!bone || !ang) return; _ax.copy(axM).applyQuaternion(mq); bone.parent.getWorldQuaternion(_pq); _ax.applyQuaternion(_pq.invert()).normalize(); _q.setFromAxisAngle(_ax, ang); bone.quaternion.premultiply(_q); }
  // swing a bone so that direction a moves toward b (model space)
  const swing = (bone, a, b, ang) => { if (!ang) return; tmp.crossVectors(a, b); if (tmp.lengthSq() < 1e-6) return; rot(bone, tmp.normalize(), ang); };
  // point bone→child along a WORLD direction (weight w)
  const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _bw = new THREE.Quaternion();
  function aim(bone, child, dir, w = 1) { if (!bone || !child || w <= 0) return; bone.updateMatrixWorld(true); wp(bone, _a); wp(child, _b); _b.sub(_a).normalize(); _q.setFromUnitVectors(_b, tmp2.copy(dir).normalize()); if (w < 1) _q.copy(_qi.identity().slerp(_q, w));
    bone.getWorldQuaternion(_bw); _bw.premultiply(_q); bone.parent.getWorldQuaternion(_pq); bone.quaternion.copy(_pq.invert().multiply(_bw)); bone.updateMatrixWorld(true); }
  const K = { sk: 0, air: 0, grind: 0, man: 0, aim: 0, down: 0, push: 0 }, ease = (k, v, r, dt) => { K[k] += (v - K[k]) * Math.min(1, dt * r); return K[k]; };
  let shotT = -9, recoil = 0, swingT = -9;
  addEventListener('exhibit-shot', (e) => { shotT = performance.now() / 1000; recoil = 1; if (e.detail?.melee || cur?.userData.key === 'melee') swingT = shotT; if (cur) { cur.userData.fl.visible = cur.userData.key !== 'melee' && !cur.userData.silent; cur.userData.fl.rotation.z = Math.random() * 3; setTimeout(() => { if (cur) cur.userData.fl.visible = false; }, 55); } });
  const camDir = new THREE.Vector3(), aimDir = new THREE.Vector3(), grip = new THREE.Vector3();

  P.poseFx = function (dt) {
    const now = performance.now() / 1000, driving = !!P.driving;
    P.obj.updateMatrixWorld(true); P.model.getWorldQuaternion(mq); mqi.copy(mq).invert();
    // model-space frame from the skeleton: hips give left/right
    up.set(0, 1, 0).applyQuaternion(mqi); down.copy(up).negate();
    wp(B.thigh_l, tmp); wp(B.thigh_r, tmp2); left.copy(tmp).sub(tmp2).applyQuaternion(mqi); left.addScaledVector(up, -left.dot(up)).normalize(); right.copy(left).negate();
    fwd.crossVectors(left, up).normalize();
    trav.set(Math.cos(P.yaw), 0, -Math.sin(P.yaw)).applyQuaternion(mqi); trav.addScaledVector(up, -trav.dot(up)).normalize();
    const skate = P.mode === 'skate' && P.sub !== 'bail' && !P.downed;
    const kSk = ease('sk', skate && (P.sub === 'ground') ? 1 : 0, 10, dt), kAir = ease('air', skate && P.sub === 'air' ? 1 : 0, 12, dt), kGr = ease('grind', skate && P.sub === 'grind' ? 1 : 0, 12, dt), kMan = ease('man', skate && P.sub === 'manual' ? 1 : 0, 10, dt);
    const kDown = ease('down', P.downed ? 1 : 0, 5, dt);
    // ---------------- skating ----------------
    if (kSk + kAir + kGr + kMan > 0.01) {
      const frontL = left.dot(trav) > 0, fT = frontL ? B.thigh_l : B.thigh_r, bT = frontL ? B.thigh_r : B.thigh_l, fC = frontL ? B.calf_l : B.calf_r, bC = frontL ? B.calf_r : B.calf_l;
      const sq = (P.landSquash || 0), bend = (0.32 + sq * 0.5) * kSk + 0.45 * kGr + 0.25 * kMan;
      for (const [t, c] of [[fT, fC], [bT, bC]]) { swing(t, down, fwd, bend); swing(c, down, fwd, -bend * 1.7); }
      P.obj.position.y -= bend * 0.12;
      // push: the back foot steps off toward the toes side, plants ahead, kicks back past the tail, comes back up
      const pu = P.pushAnim > 0 ? 1 - P.pushAnim / (SK.PUSH_MS / 1000) : 0, kp = ease('push', P.pushAnim > 0 ? 1 : 0, 14, dt) * kSk;
      if (kp > 0.01) { const sw = pu < 0.3 ? pu / 0.3 * 0.4 : 0.4 - Math.min(1, (pu - 0.3) / 0.45) * 1.15, off = Math.sin(Math.min(1, pu * 1.3) * Math.PI);
        swing(bT, down, trav, sw * kp); swing(bT, down, fwd, 0.22 * off * kp); swing(bC, down, fwd, -0.5 * off * kp); swing(fT, down, fwd, 0.25 * kp); swing(fC, down, fwd, -0.45 * kp);
        swing(B.spine_01, fwd, trav, 0.35 * off * kp); P.obj.position.y -= 0.05 * kp; }
      // balance arms: relaxed out riding, wide on grinds/manuals, up and out in the air
      const arms = 0.32 * kSk + 1.15 * kGr + 0.95 * kMan + 0.9 * kAir;
      swing(B.upperarm_l, down, left, arms); swing(B.upperarm_r, down, right, arms); swing(B.lowerarm_l, down, fwd, 0.35 * arms); swing(B.lowerarm_r, down, fwd, 0.35 * arms);
      if (kMan > 0.01) { const nose = P.manualName === 'Nose Manual' ? 1 : -1, bal = Math.max(-1, Math.min(1, (P.balance || 0) / 60)); swing(B.spine_01, up, trav, (0.22 * nose + bal * 0.25) * kMan); }
      if (kGr > 0.01) swing(B.spine_01, up, fwd, 0.25 * kGr);
      // air: tuck the knees; grabs reach down to the deck
      if (kAir > 0.01) { const gk = P.grabbing ? 1 : 0; for (const [t, c] of [[fT, fC], [bT, bC]]) { swing(t, down, fwd, (0.85 + 0.45 * gk) * kAir); swing(c, down, fwd, -(1.35 + 0.6 * gk) * kAir); }
        if (gk) { swing(B.spine_01, up, fwd, 0.5 * kAir); swing(B.spine_03, up, fwd, 0.35 * kAir); }
        // the deck comes up with the feet (it's what you're standing on)
        P.obj.updateMatrixWorld(true); const fy = Math.min(wp(B.foot_l, tmp).y, wp(B.foot_r, tmp2).y) - 0.1; if (P.board.visible && fy > P.board.position.y) P.board.position.y += (fy - P.board.position.y) * kAir;
        if (P.grabbing) { P.obj.updateMatrixWorld(true); const hand = /Indy|Mute|Melon|Stalefish/.test(P.grabbing) ? 'r' : 'l', bp = P.board.position; aim(B['upperarm_' + hand], B['lowerarm_' + hand], tmp.copy(bp).sub(wp(B['upperarm_' + hand], tmp2)), 0.9); aim(B['lowerarm_' + hand], B['hand_' + hand], tmp.copy(bp).sub(wp(B['lowerarm_' + hand], tmp2)), 0.9); } }
    }
    // ---------------- final stand: sat down ----------------
    if (kDown > 0.01) { P.obj.position.y -= 0.74 * kDown; swing(B.spine_01, up, fwd.clone().negate(), 0.28 * kDown); swing(B.thigh_l, down, fwd, 1.45 * kDown); swing(B.thigh_r, down, fwd, 1.35 * kDown); swing(B.calf_l, down, fwd, -0.15 * kDown); swing(B.calf_r, down, fwd, -0.35 * kDown); swing(B.upperarm_l, down, fwd.clone().negate(), 0.6 * kDown); }
    // ---------------- guns ----------------
    const name = P.weapon(), wi = name ? weaponOf(name) : null; let key = wi ? (wi.model || wi.key) : null; if (key === 'board') key = null;
    const aiming = !driving && (input?.rmb || now - shotT < 0.9 || P.downed) && P.sub !== 'parkour' && P.sub !== 'hang' && P.sub !== 'bail';
    if (!key && aiming && now - shotT < 0.9) key = '22';   // the bottomless fallback .22
    const want0 = key && !driving && P.obj.visible !== false && (!skate || aiming || U0long(key)) ? key : null, want = want0 === 'melee' ? 'hockey' : want0;
    if ((cur?.userData.v || null) !== want) { if (cur) cur.visible = false; cur = want ? (guns[want] ||= (() => { const g = makeGun(want); scene.add(g); return g; })()) : null; if (cur) cur.visible = true; }
    if (!cur) return; applySkin(cur, heldSkin(P));   // M14 rolled finish
    let gripOn = false; const U = cur.userData, melee = U.key === 'melee', ka = ease('aim', aiming && !melee ? 1 : 0, 14, dt); recoil = Math.max(0, recoil - dt * 7);
    const reloading = (P.reloadUntil || 0) > performance.now(), bolting = U.key === 'frost' && (P.boltUntil || 0) > performance.now() && now - shotT > 0.35;
    if (camState && (!window.__POST || window.__AIMCAM)) { const cp = (camState.pitch || 0) * 0.6; camDir.set(Math.cos(camState.yaw) * Math.cos(cp), -Math.sin(cp), -Math.sin(camState.yaw) * Math.cos(cp)); } else cam.getWorldDirection(camDir); const sw = window.__CRIP?.sway || [0, 0]; aimDir.copy(camDir); aimDir.y += sw[1] * 0.8 + recoil * (U.long ? 0.18 : 0.3) - (reloading ? 0.6 : 0); { const yaw = Math.atan2(aimDir.x, aimDir.z) + sw[0] * 0.8; const h = Math.hypot(aimDir.x, aimDir.z); aimDir.x = Math.sin(yaw) * h; aimDir.z = Math.cos(yaw) * h; } aimDir.normalize();
    // world-space frame
    const L = left.clone().applyQuaternion(mq), R = L.clone().negate(), D = new THREE.Vector3(0, -1, 0), F = fwd.clone().applyQuaternion(mq);
    if (ka > 0.01) {
      // twist the upper body toward the aim (half each on spine_01 / spine_03), then aim the arms
      const am = aimDir.clone().applyQuaternion(mqi); am.addScaledVector(up, -am.dot(up)).normalize(); const tw = Math.max(-1.1, Math.min(1.1, Math.atan2(tmp.crossVectors(fwd, am).dot(up), fwd.dot(am))));
      rot(B.spine_01, up, tw * 0.45 * ka); rot(B.spine_03, up, tw * 0.45 * ka); P.obj.updateMatrixWorld(true);
      if (U.long) {   // shouldered: the butt sits in the right shoulder pocket, the grip hand reaches it with the elbow dropped
        const sh = wp(B.upperarm_r, new THREE.Vector3()); grip.copy(sh).addScaledVector(L, 0.11).addScaledVector(D, 0.04).addScaledVector(aimDir, 0.33); gripOn = true;
        aim(B.upperarm_r, B.lowerarm_r, tmp.copy(grip).sub(sh).addScaledVector(D, 0.3).addScaledVector(R, 0.12), ka); const el = wp(B.lowerarm_r, new THREE.Vector3()); aim(B.lowerarm_r, B.hand_r, tmp.copy(grip).sub(el), ka); }
      else { aim(B.upperarm_r, B.lowerarm_r, aimDir, ka); aim(B.lowerarm_r, B.hand_r, aimDir, ka); }
    } else if (!melee && U.long) {   // low ready
      aim(B.upperarm_r, B.lowerarm_r, tmp.copy(D).multiplyScalar(0.75).addScaledVector(F, 0.3).addScaledVector(R, 0.12), 0.85); aim(B.lowerarm_r, B.hand_r, tmp.copy(F).multiplyScalar(0.65).addScaledVector(L, 0.6).addScaledVector(D, -0.15), 0.85);   // M10b: two-hand high/port ready across the chest (was hanging muzzle-down)
    } else if (melee) {   // stick: carried low; a click swings it through
      const st = now - swingT, s = st < 0.32 ? Math.sin(st / 0.32 * Math.PI) : 0, ph = st < 0.32 ? st / 0.32 : 1;
      if (s > 0) { aim(B.upperarm_r, B.lowerarm_r, tmp.copy(F).multiplyScalar(0.6 + ph * 0.4).addScaledVector(R, 0.6 - ph).addScaledVector(D, -0.4 + ph * 0.9), s); aim(B.lowerarm_r, B.hand_r, tmp.copy(F).addScaledVector(L, ph * 0.8 - 0.2), s); }
    }
    // place the gun in the right hand
    P.obj.updateMatrixWorld(true); const hp = wp(B.hand_r, new THREE.Vector3()), lp = wp(B.lowerarm_r, new THREE.Vector3()); let gd;
    if (melee) { const st = now - swingT, ph = st < 0.32 ? st / 0.32 : 1; gd = st < 0.32 ? tmp.copy(F).multiplyScalar(0.3 + ph).addScaledVector(L, ph * 1.4 - 0.6).addScaledVector(D, 0.2 + ph * 0.5) : tmp.copy(F).multiplyScalar(0.45).addScaledVector(D, 0.9); }
    else if (ka > 0.01) gd = tmp.copy(hp).sub(lp).normalize().lerp(aimDir, ka);
    else if (U.long) gd = tmp.copy(F).multiplyScalar(0.6).addScaledVector(L, 0.55).addScaledVector(D, -0.42);
    else gd = tmp.copy(hp).sub(lp).normalize().multiplyScalar(0.7).addScaledVector(F, 0.5);
    if (reloading) gd.addScaledVector(L, 0.3).addScaledVector(D, -0.12);   // M10b: tilt in to load (was a muzzle-down hang)
    gd.normalize(); cur.scale.setScalar(U.key === 'melee' ? 1.0 : 1.22); cur.position.copy(hp); /* M10b: guns read bigger at PS2 distance */ if (gripOn) cur.position.lerp(grip, ka); cur.position.addScaledVector(gd, -recoil * 0.05); cur.up.set(0, 1, 0); cur.lookAt(tmp2.copy(cur.position).add(gd));
    if (melee) cur.position.addScaledVector(gd, -0.45);
    if (melee && wi?.heavy && now - swingT >= 0.32) { gd = tmp.copy(F).multiplyScalar(0.25).addScaledVector(D, -0.05).normalize(); cur.position.copy(wp(B.spine_03, new THREE.Vector3())).addScaledVector(F, 0.1).addScaledVector(D, 0.15); cur.lookAt(tmp2.copy(cur.position).add(gd)); cur.position.addScaledVector(gd, -0.45);   // m27: two-handed carry
      cur.updateMatrixWorld(true); const T = new THREE.Vector3(0, 0, 0.75).applyMatrix4(cur.matrixWorld); for (const [ua, la, ha] of [[B.upperarm_l, B.lowerarm_l, B.hand_l], [B.upperarm_r, B.lowerarm_r, B.hand_r]]) { const sh = wp(ua, new THREE.Vector3()); aim(ua, la, tmp.copy(T).sub(sh), 0.9); const el = wp(la, new THREE.Vector3()); aim(la, ha, tmp.copy(T).sub(el), 0.9); } }
    // support hand: foregrip on long guns, cupping the pistol, working Frost's bolt, or at the mag while reloading
    if (!melee && (ka > 0.01 || U.long)) { cur.updateMatrixWorld(true); const T = new THREE.Vector3(0, 0.0, bolting ? -0.02 : reloading ? 0.05 : (U.long ? U.fg : -0.01)).applyMatrix4(cur.matrixWorld); if (bolting) T.addScaledVector(R, 0.06).y += 0.04;
      const kL = Math.max(ka, U.long ? 0.8 : 0), sh = wp(B.upperarm_l, new THREE.Vector3()); aim(B.upperarm_l, B.lowerarm_l, tmp.copy(T).sub(sh).addScaledVector(D, 0.12), kL); const el = wp(B.lowerarm_l, new THREE.Vector3()); aim(B.lowerarm_l, B.hand_l, tmp.copy(T).sub(el), kL); }
  };
  window.__PFX = { guns, B, K }; return P.poseFx;
}
