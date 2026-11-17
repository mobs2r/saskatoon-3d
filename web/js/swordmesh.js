// the Swordsman's sword (swordsman.js stuck in the pad, playerfx.js in hand)
import * as THREE from 'three';
const MB = (c) => new THREE.MeshBasicMaterial({ color: c });
// straight arming sword, blade along +Y, tip at y = 0
export function swordMesh() {
  const g = new THREE.Group(), steel = MB(0xc4cad0), dark = MB(0x2a2a2e), grip = MB(0x3a2414), gold = MB(0x8a7440);
  const blade = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.86, 0.012).translate(0, 0.43, 0), steel); g.add(blade);
  const tip = new THREE.Mesh(new THREE.ConeGeometry(0.035, 0.08, 4).rotateX(Math.PI).rotateY(Math.PI / 4).scale(1, 1, 0.3).translate(0, -0.035, 0), steel); g.add(tip);
  const fuller = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.7, 0.014).translate(0, 0.47, 0), MB(0x8a9096)); g.add(fuller);
  g.add(new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.03, 0.04).translate(0, 0.875, 0), dark));
  g.add(new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.02, 0.2, 6).translate(0, 0.99, 0), grip));
  g.add(new THREE.Mesh(new THREE.SphereGeometry(0.03, 6, 5).translate(0, 1.105, 0), gold));
  g.traverse(o => { o.frustumCulled = false; }); return g;
}
