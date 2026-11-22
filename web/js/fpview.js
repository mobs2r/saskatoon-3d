// t369u M9d FIRST PERSON: scroll the wheel all the way in and the TPS rig glides into the eyes. CoD-style on foot: snappy accel,
// sprint, slide (C while sprinting), crouch (C), mantle (auto-vault), ADS on RMB (viewmodel centres, FOV 70 → 52), with
// viewmodel arms + the held gun on screen, walk bob and look sway, recoil kick and muzzle flash. The body is hidden in FP
// (no clipping); the viewmodel draws on top of the world. Scroll back out to return to the TPS rig.
import * as THREE from 'three';
import { makeGun } from './playerfx.js';
import { applySkin, heldSkin } from './skins.js';
import { weaponOf } from './gtahud.js';

export function buildFPView({ scene, camera, player: P, input }) {
  const vm = new THREE.Group(); vm.visible = false; vm.renderOrder = 1000; scene.add(vm);
  const top = (o) => o.traverse(m => { if (m.material) { m.material = m.material.clone(); m.material.depthTest = false; m.material.depthWrite = false; m.material.fog = false; m.material.transparent = m.material.transparent || false; } m.renderOrder = 1000; m.frustumCulled = false; });
  const SLEEVE = new THREE.MeshBasicMaterial({ color: 0x4a4a38 }), SKIN = new THREE.MeshBasicMaterial({ color: 0xc8987a });
  const arm = (side) => { const g = new THREE.Group(); const fa = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.075, 0.36), SLEEVE); fa.position.z = 0.16; g.add(fa); const cuff = new THREE.Mesh(new THREE.BoxGeometry(0.082, 0.082, 0.04), new THREE.MeshBasicMaterial({ color: 0x2a2a22 })); cuff.position.z = -0.02; g.add(cuff);
    const hand = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.085, 0.1), SKIN); hand.position.z = -0.07; g.add(hand); g.userData.side = side; return g; };
  const armR = arm(1), armL = arm(-1); vm.add(armR, armL); top(armR); top(armL);
  const guns = {}; let cur = null, curKey = null;
  const st = { k: 0, bob: 0, swayX: 0, swayY: 0, kick: 0, lastYaw: null, lastPitch: 0, flashT: 0, swing: 0, ads: 0 };
  addEventListener('exhibit-shot', (e) => { if (!vm.visible) return; st.kick = 1; st.flashT = 0.05; if (e.detail?.melee || cur?.userData.key === 'melee') st.swing = 1; });
  const q = new THREE.Quaternion(), e3 = new THREE.Euler(0, 0, 0, 'YXZ'), off = new THREE.Vector3();
  function update(dt, on, cam) {
    vm.visible = on; if (!on) { if (cur) cur.visible = false; return; }
    const name = P.weapon(), wi = name ? weaponOf(name) : null; let key = wi ? (wi.model || wi.key) : null; if (key === 'board' || key === 'melee') key = key === 'melee' ? 'hockey' : null;
    if (key !== curKey) { if (cur) cur.visible = false; cur = key ? (guns[key] ||= (() => { const g = makeGun(key); top(g); vm.add(g); return g; })()) : null; curKey = key; if (cur) cur.visible = true; } if (cur) applySkin(cur, heldSkin(P));   // M14 rolled finish
    const U = cur?.userData || {}, melee = U.key === 'melee', long = !!U.long;
    const ads = input?.rmb && !melee && !P.driving ? 1 : 0; st.ads += (ads - st.ads) * Math.min(1, dt * 14);
    const sp = Math.hypot(P.hv?.x || 0, P.hv?.y || 0), sprint = P.sprint && sp > 4 && !ads;
    st.bob += dt * sp * 1.9; const bk = Math.min(1, sp / 4) * (1 - st.ads * 0.85);
    // sway: lag behind the look
    if (st.lastYaw == null) st.lastYaw = cam.yaw; let dy = cam.yaw - st.lastYaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy)); const dp = cam.pitch - st.lastPitch; st.lastYaw = cam.yaw; st.lastPitch = cam.pitch;
    st.swayX += (Math.max(-0.05, Math.min(0.05, dy * 0.6)) - st.swayX) * Math.min(1, dt * 10); st.swayY += (Math.max(-0.04, Math.min(0.04, -dp * 0.5)) - st.swayY) * Math.min(1, dt * 10);
    st.kick = Math.max(0, st.kick - dt * 9); st.swing = Math.max(0, st.swing - dt * 3.2); st.flashT -= dt;
    // hip / ADS / sprint poses in camera space (x right, y up, -z forward)
    const hip = long ? [0.13, -0.16, -0.32] : [0.15, -0.15, -0.34], adsP = long ? [0, -0.083, -0.2] : [0, -0.068, -0.28], spr = [0.2, -0.24, -0.3];
    const k = st.ads, sk = sprint ? 1 : 0; st.spr = (st.spr || 0) + (sk - (st.spr || 0)) * Math.min(1, dt * 8);
    off.set(hip[0] + (adsP[0] - hip[0]) * k, hip[1] + (adsP[1] - hip[1]) * k, hip[2] + (adsP[2] - hip[2]) * k);
    off.x += (spr[0] - off.x) * st.spr * 0.6; off.y += (spr[1] - off.y) * st.spr * 0.6;
    off.x += Math.sin(st.bob) * 0.012 * bk + st.swayX; off.y += Math.abs(Math.cos(st.bob)) * -0.014 * bk + st.swayY - (P.fpCrouch ? 0.01 : 0); off.z += st.kick * 0.05;
    camera.updateMatrixWorld(); vm.position.copy(off).applyMatrix4(camera.matrixWorld); vm.quaternion.copy(camera.quaternion);
    e3.set(st.kick * 0.09 - st.spr * 0.25 + (melee ? -0.35 + st.swing * 1.6 : 0), st.spr * 0.7 + (melee ? 0.25 - st.swing * 0.9 : 0), (melee ? 0.4 : 0) + st.spr * 0.15); q.setFromEuler(e3); vm.quaternion.multiply(q);
    if (cur) { cur.position.set(0, 0, 0); cur.rotation.set(0, Math.PI, 0); if (melee) cur.rotation.set(-0.6, Math.PI, 0); cur.userData.fl.visible = st.flashT > 0 && !melee && !U.silent; cur.userData.fl.quaternion.identity(); }
    // grip hand at the grip (origin), support hand at the fore-grip (z = fg along the barrel = -z in camera space after the PI flip)
    armR.position.set(0.012, -0.05, 0.1); armR.rotation.set(0.25, 0.1, 0);
    if (cur && (long || ads) && !melee) { armL.visible = true; armL.position.set(-0.035, -0.035, -(U.fg || 0.12) + 0.1); armL.rotation.set(0.35, -0.55, 0.1); } else if (melee) { armL.visible = true; armL.position.set(-0.02, -0.06, -0.15); armL.rotation.set(0.2, -0.2, 0); } else { armL.visible = !cur; armL.position.set(-0.26, -0.06, 0.05); armL.rotation.set(0.3, 0, 0); }
    if (!cur) { armR.position.set(0.12, -0.06, 0.05); }
  }
  return { vm, update, st };
}
