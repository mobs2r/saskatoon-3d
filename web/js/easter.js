// Easter egg: the Treason Fedora (black fedora, red band), a nod to the mascot of Klaus Veen's Treason.
// Hidden under the Senator Sid Buckwold Bridge: on the top landing of the steel-railed stair up the north embankment off Sask Cres E,
// tucked against the bridge abutment. Pick it up to unlock it (saved in localStorage); press O to wear/remove it.
import * as THREE from 'three';
import { V } from './world.js';
import { Save } from './missions.js';
export const HAT_SPOT = [-566.2, 583.6];
export function makeFedora() {
  const g = new THREE.Group(), blk = new THREE.MeshBasicMaterial({ color: 0x141416 }), red = new THREE.MeshBasicMaterial({ color: 0xb01818 }), top = new THREE.MeshBasicMaterial({ color: 0x1e1e22 });
  const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.02, 12), blk); brim.scale.set(1, 1, 0.86); g.add(brim);
  const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.105, 0.125, 0.13, 10), top); crown.position.y = 0.075; crown.scale.set(1, 1, 0.85); g.add(crown);
  const pinch = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.03, 0.06), blk); pinch.position.set(0, 0.145, 0); g.add(pinch);   // crease along the crown
  const band = new THREE.Mesh(new THREE.CylinderGeometry(0.127, 0.127, 0.035, 10, 1, true), red); band.position.y = 0.03; band.scale.set(1, 1, 0.86); g.add(band);
  return g;
}
export class Easter {
  constructor({ scene, ground, player, missions }) {
    Object.assign(this, { scene, ground, player, MS: missions }); this.S = missions.S; this.S.cos ??= {}; this.t = 0;
    const [x, y] = HAT_SPOT; this.z = ground.at(x, y) + 0.35;
    if (!this.S.cos.fedora) { this.pick = makeFedora(); this.pick.scale.setScalar(2.2); this.pick.position.copy(V(x, y, this.z)); scene.add(this.pick);
      this.glint = new THREE.Mesh(new THREE.RingGeometry(0.5, 0.6, 16).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xb01818, transparent: true, opacity: 0.5, side: THREE.DoubleSide })); this.glint.position.copy(V(x, y, this.z - 0.3)); scene.add(this.glint); }
    // worn copy on the Head bone
    let head = null; player.model.traverse(o => { if (o.isBone && /^head$/i.test(o.name)) head = o; });
    this.worn = makeFedora(); this.worn.visible = false;
    if (head) { head.add(this.worn); head.updateWorldMatrix(true, false); const s = new THREE.Vector3(); head.getWorldScale(s); this.worn.scale.setScalar(1 / (s.x || 1)); this.worn.position.set(0, 0.19 / (s.x || 1), 0.01 / (s.x || 1)); }
    else { player.obj.add(this.worn); this.worn.position.set(0, 1.86, 0); }
    this.apply();
    addEventListener('keydown', (e) => { if (e.code === 'KeyO' && this.S.cos.fedora && !e.repeat) { this.S.cos.fedoraOn = !this.S.cos.fedoraOn; Save.save(this.S); this.apply(); } });
  }
  apply() { this.worn.visible = !!(this.S.cos.fedora && this.S.cos.fedoraOn); }
  unlock() {
    this.S.cos.fedora = true; this.S.cos.fedoraOn = true; Save.save(this.S); this.apply();
    this.scene.remove(this.pick); this.scene.remove(this.glint); this.pick = null;
    const t = document.createElement('div'); t.className = 'toast'; t.innerHTML = '🎩 Unlocked: <b>Treason Fedora</b> <small>(O to wear / remove)</small>'; document.body.appendChild(t); setTimeout(() => t.remove(), 4200);
  }
  update(dt) {
    this.t += dt; if (!this.pick) return;
    this.pick.rotation.y += dt * 1.4; this.pick.position.y = this.z + Math.sin(this.t * 2) * 0.06; this.glint.material.opacity = 0.3 + 0.25 * Math.sin(this.t * 3);
    const P = this.player; if (Math.hypot(P.p.x - HAT_SPOT[0], P.p.y - HAT_SPOT[1]) < 1.3 && Math.abs(P.z - (this.z - 0.35)) < 1.8) this.unlock();
  }
}
