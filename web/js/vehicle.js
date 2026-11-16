// Drivable car (GTA-style): E to get in/out at the driver's door, W/S throttle/brake/reverse, A/D steer, Space handbrake,
// V toggles chase cam <-> first-person from the driver's seat (modelled cab interior: dash with live gauges, wheel, seats, pillars).
// Police cruisers are never drivable (they are taped off at the Buckwold).
import * as THREE from 'three';
import { V } from './world.js';
import { psxMaterial } from './psx.js';

function gaugeCanvas() { const c = document.createElement('canvas'); c.width = 256; c.height = 96; return c; }
function drawGauges(c, kmh, rpm) {
  const g = c.getContext('2d'); g.fillStyle = '#0c0d10'; g.fillRect(0, 0, 256, 96);
  for (const [cx, val, max, lab] of [[72, kmh, 1400, 'u/s'], [184, rpm, 6, 'x1000']]) {
    g.strokeStyle = '#9aa'; g.lineWidth = 2; g.beginPath(); g.arc(cx, 56, 38, Math.PI * 0.8, Math.PI * 2.2); g.stroke();
    g.fillStyle = '#cfe8ff'; g.font = '10px Questrial'; g.textAlign = 'center';
    for (let i = 0; i <= 6; i++) { const a = Math.PI * (0.8 + 1.4 * i / 6); g.fillRect(cx + Math.cos(a) * 33 - 1, 56 + Math.sin(a) * 33 - 1, 2, 2); g.fillText(String(Math.round(max * i / 6)), cx + Math.cos(a) * 24, 59 + Math.sin(a) * 24); }
    const a = Math.PI * (0.8 + 1.4 * Math.min(1, val / max)); g.strokeStyle = '#ff6a20'; g.lineWidth = 3; g.beginPath(); g.moveTo(cx, 56); g.lineTo(cx + Math.cos(a) * 34, 56 + Math.sin(a) * 34); g.stroke();
    g.fillStyle = '#7ab'; g.fillText(lab, cx, 88);
  }
}
export class Vehicle {
  constructor({ scene, ground, col, player, car, input }) {
    Object.assign(this, { scene, ground, col, player, input }); const { c, g, dim } = car; this.c = c; this.g = g; this.dim = dim;
    this.x = c.x; this.y = c.y; this.yaw = c.a * Math.PI / 180; this.v = 0; this.steer = 0; this.driving = false; this.fp = false; this.lookOff = 0; this.lookP = 0;
    this.wb = 3.4; this.L = dim[0]; this.W = dim[1];
    for (const m of g.children) if (m.isMesh) m.material.side = THREE.FrontSide;   // see out through the body from the cab
    this.buildInterior(); this.seat(); this.parkCollider();
    addEventListener('keydown', (e) => this.key(e), true);
  }
  buildInterior() {
    const I = new THREE.Group(), dark = psxMaterial({ tint: 0x2a2a2e }), grey = psxMaterial({ tint: 0x6a6660 }), cloth = psxMaterial({ tint: 0x4a4a52 });
    const box = (sx, sy, sz, m, x, y, z, rz = 0, ry = 0) => { const b = new THREE.Mesh(new THREE.BoxGeometry(sx, sy, sz), m); b.position.set(x, y, z); b.rotation.set(0, ry, rz); I.add(b); return b; };
    const isTruck = /silverado|f150/.test(this.c.m), fx = isTruck ? 2.95 : this.L / 2, ws = isTruck ? 1.2 : fx - 1.9, back = isTruck ? -0.5 : ws - 2.6, belt = isTruck ? 1.25 : 0.95, roof = this.dim[2] - 0.06;
    this.eye = new THREE.Vector3(ws - 1.25, belt + 0.36, -0.42);
    box(0.5, 0.26, 1.86, dark, ws - 0.22, belt - 0.05, 0);                                   // dash
    box(0.28, 0.1, 1.86, dark, ws - 0.1, belt + 0.08, 0, -0.35);                              // dash top sloping to the glass
    for (const z of [-0.42, 0.42]) { box(0.55, 0.14, 0.52, cloth, ws - 1.25, belt - 0.32, z); box(0.14, 0.7, 0.52, cloth, ws - 1.6, belt + 0.02, z, 0.18); box(0.12, 0.2, 0.3, cloth, ws - 1.68, belt + 0.48, z, 0.18); }   // bucket seats + headrests
    box(0.9, 0.26, 0.32, grey, ws - 1.0, belt - 0.42, 0);                                     // console
    box(2.2, 0.04, 1.86, dark, ws - 1.0, belt - 0.6, 0);                                      // floor
    for (const s of [-1, 1]) box(ws - back, 0.65, 0.06, grey, (ws + back) / 2, belt - 0.32, s * 0.93);   // door cards
    box(ws - back + 0.1, 0.03, 1.86, psxMaterial({ tint: 0x8a8678 }), (ws + back) / 2 - 0.2, roof - 0.02, 0); // headliner
    for (const s of [-1, 1]) { const a = new THREE.Vector3(ws, belt + 0.06, s * 0.9), b = new THREE.Vector3(ws - 0.62, roof - 0.03, s * 0.88), m = a.clone().add(b).multiplyScalar(0.5), L = a.distanceTo(b);
      const p = new THREE.Mesh(new THREE.BoxGeometry(0.07, L, 0.09), dark); p.position.copy(m); p.lookAt(b); p.rotateX(Math.PI / 2); I.add(p);          // A-pillars
      box(0.1, roof - belt, 0.1, dark, back + 0.05, (roof + belt) / 2, s * 0.9); }            // B/C pillars
    box(0.06, roof - belt - 0.35, 1.86, grey, back, belt + 0.05, 0);                          // lower cab back wall (rear glass above)
    box(0.04, 0.07, 0.22, dark, ws - 0.55, roof - 0.12, 0.02);                                // mirror
    // wheel + column
    this.wheel = new THREE.Group(); this.wheel.position.set(ws - 0.68, belt + 0.02, -0.42); this.wheel.rotation.z = 0.45; I.add(this.wheel);
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.19, 0.022, 6, 18), dark); rim.rotation.y = Math.PI / 2; this.wheel.add(rim);
    for (const a of [0, 2.1, 4.2]) { const sp = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.17, 0.03), dark); sp.position.set(0, Math.cos(a) * 0.09, Math.sin(a) * 0.09); sp.rotation.x = -a; this.wheel.add(sp); }
    const col = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.05, 0.4, 8), dark); col.rotation.z = Math.PI / 2 + 0.45; col.position.set(ws - 0.5, belt - 0.06, -0.42); I.add(col);
    // instrument cluster (live speedo + tach)
    this.gc = gaugeCanvas(); drawGauges(this.gc, 0, 0.8); this.gt = new THREE.CanvasTexture(this.gc); this.gt.colorSpace = THREE.SRGBColorSpace;
    const cl = new THREE.Mesh(new THREE.PlaneGeometry(0.42, 0.16), new THREE.MeshBasicMaterial({ map: this.gt })); cl.position.set(ws - 0.48, belt + 0.1, -0.42); cl.rotation.y = -Math.PI / 2; cl.rotation.x = 0; I.add(cl);
    // hood + fenders seen through the windshield in first-person (the exterior shell is hidden from inside)
    const paint = this.g.children.find(m => m.isMesh)?.material; const hood = new THREE.Mesh(new THREE.BoxGeometry(fx - ws + 0.1, 0.12, this.W - 0.1), paint || dark); hood.position.set((fx + ws) / 2, belt - 0.02, 0); I.add(hood);
    for (const s2 of [-1, 1]) { const ap = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.06, 0.06), dark); ap.position.set(ws + 0.05, belt + 0.62, s2 * 0.72); I.add(ap); }
    this.interior = I; this.g.add(I); I.visible = false;
  }
  seat() {
    const ca = Math.cos(this.yaw), sa = Math.sin(this.yaw), wb = this.L * 0.3, tw = this.W * 0.4, G = (x, y) => this.ground.at(x, y);
    const zf = (G(this.x + ca * wb - sa * tw, this.y + sa * wb + ca * tw) + G(this.x + ca * wb + sa * tw, this.y + sa * wb - ca * tw)) / 2;
    const zr = (G(this.x - ca * wb - sa * tw, this.y - sa * wb + ca * tw) + G(this.x - ca * wb + sa * tw, this.y - sa * wb - ca * tw)) / 2;
    const zl = G(this.x - sa * tw, this.y + ca * tw), zrt = G(this.x + sa * tw, this.y - ca * tw);
    this.z = (zf + zr) / 2 - 0.02; this.g.position.copy(V(this.x, this.y, this.z)); this.g.rotation.set(0, 0, 0);
    this.g.quaternion.setFromEuler(new THREE.Euler(Math.atan2(zl - zrt, 2 * tw), this.yaw, Math.atan2(zf - zr, 2 * wb), 'YXZ'));
  }
  parkCollider() {
    // static colliders for the parked car; disabled (zTop -inf) while it moves, re-added where it is left
    for (const it of this.parked || []) it.zTop = -Infinity;
    const before = new Set(), col = this.col; this.parked = [];
    const c = Math.cos(this.yaw), s = Math.sin(this.yaw), P = (u, v) => [this.x + c * u - s * v, this.y + s * u + c * v], hl = this.L / 2 - 0.1, hw = this.W / 2 - 0.05;
    const ring = [P(-hl, -hw), P(hl, -hw), P(hl, hw), P(-hl, hw)];
    for (let i = 0; i < 4; i++) { const a = ring[i], b = ring[(i + 1) % 4], it = { t: 0, ax: a[0], ay: a[1], bx: b[0], by: b[1], zTop: this.z + this.dim[2] - 0.05, kind: 'car', thin: false };
      col._add(it, Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.max(a[0], b[0]), Math.max(a[1], b[1])); this.parked.push(it); }
  }
  near() { const P = this.player; return Math.hypot(P.p.x - this.x, P.p.y - this.y) < 3.4; }
  key(e) {
    if (e.repeat) return;
    if (e.code === 'KeyE' && (this.driving || (this.near() && !window.__MS?.blocking && !this.player.paused))) { e.stopImmediatePropagation(); this.driving ? this.exit() : this.enter(); }
    else if (e.code === 'KeyV' && this.driving) { e.stopImmediatePropagation(); this.setFp(!this.fp); }
  }
  setFp(on) { this.fp = on; this.interior.visible = on && this.driving; for (const m of this.g.children) if (m !== this.interior) m.visible = !(on && this.driving); }
  enter() {
    const P = this.player; this.driving = true; P.driving = true; P.mode = 'walk'; P.sub = 'ground'; P.v = 0; P.hv = { x: 0, y: 0 };
    P.obj.visible = false; P.board.visible = false; for (const it of this.parked) it.zTop = -Infinity; this.setFp(this.fp);
    P.pop?.('E — get out · V — first-person · Space — handbrake', 3);
  }
  exit() {
    if (Math.abs(this.v) > 3) { this.player.pop?.('Slow down to get out', 1.5); return; }
    const P = this.player, lx = -Math.sin(this.yaw), ly = Math.cos(this.yaw); this.driving = false; P.driving = false; this.v = 0; this.setFp(this.fp);
    P.obj.visible = true; P.board.visible = true; P.spawn(this.x + lx * (this.W / 2 + 0.7), this.y + ly * (this.W / 2 + 0.7), this.yaw); P.mode = 'walk'; this.parkCollider();
  }
  update(dt) {
    if (!this.driving) return;
    const k = this.input.keys, ax = this.input.move(), thr = ax.y, hand = k.has('Space');
    const sgn = Math.sign(this.v);
    if (thr > 0) this.v += (this.v < -0.3 ? 14 : 6.5) * thr * dt;
    else if (thr < 0) this.v += (this.v > 0.3 ? -14 : -4) * -thr * dt;
    else this.v -= sgn * Math.min(Math.abs(this.v), (1.2 + Math.abs(this.v) * 0.05) * dt);
    if (hand) this.v -= sgn * Math.min(Math.abs(this.v), 9 * dt);
    this.v = Math.max(-7, Math.min(26, this.v));
    const maxSteer = 0.6 / (1 + Math.abs(this.v) / 14), want = -ax.x * maxSteer; this.steer += (want - this.steer) * Math.min(1, dt * 6);
    this.yaw += this.v * Math.tan(this.steer) / this.wb * dt * (hand && Math.abs(this.v) > 6 ? 1.6 : 1);
    let nx = this.x + Math.cos(this.yaw) * this.v * dt, ny = this.y + Math.sin(this.yaw) * this.v * dt;
    // collision: centre + nose/tail circles against walls, fences, buildings, parked cars (curbs are stepped over)
    const zf = this.ground.at(nx, ny); let hit = false;
    for (const off of [this.L * 0.3, 0, -this.L * 0.3]) {
      const p = { x: nx + Math.cos(this.yaw) * off, y: ny + Math.sin(this.yaw) * off }, ox = p.x, oy = p.y;
      if (this.col.resolve(p, this.W / 2, zf + 0.25, 0.4)) { nx += p.x - ox; ny += p.y - oy; hit = true; }
    }
    if (hit) { if (Math.abs(this.v) > 8) this.player.pop?.('CRUNCH', 1); this.v *= -0.25; }
    this.x = nx; this.y = ny; this.seat();
    this.wheel.rotation.x = -this.steer * 4;
    const P = this.player; P.p.x = this.x; P.p.y = this.y; P.z = this.z; P.yaw = this.yaw; P.carV = this.v;
    if (this.fp && (this.gtT = (this.gtT || 0) + dt) > 0.1) { this.gtT = 0; drawGauges(this.gc, Math.abs(this.v) * 39.37, 0.8 + Math.abs(this.v) / 26 * 4.5); this.gt.needsUpdate = true; }
  }
  updateCamera(camera, dt, L) {
    if (this.fp) {
      this.lookOff = Math.max(-1.7, Math.min(1.7, this.lookOff - L.x * 0.003)); this.lookP = Math.max(-0.6, Math.min(0.5, this.lookP - L.y * 0.0025));
      if (!L.x && !L.y) { this.lookOff *= Math.max(0, 1 - dt * 1.2); this.lookP *= Math.max(0, 1 - dt * 1.2); }
      const eye = this.eye.clone(); this.g.localToWorld(eye); camera.position.copy(eye);
      const a = this.yaw + this.lookOff, look = V(this.x + Math.cos(a) * 20 + 0, this.y + Math.sin(a) * 20, this.z + 1.3 + Math.tan(this.lookP) * 20);
      camera.lookAt(look.x, look.y, look.z);
      return;
    }
    this.lookOff = Math.max(-3, Math.min(3, this.lookOff - L.x * 0.004)); if (!L.x) this.lookOff *= Math.max(0, 1 - dt * 1.5);
    const a = this.yaw + this.lookOff; let d = 7.2;
    const hit = this.col.probe(this.x, this.y, -Math.cos(a), -Math.sin(a), d, this.z + 0.6, 0.8); if (hit) d = Math.max(2.5, hit.t - 0.4);
    const want = V(this.x - Math.cos(a) * d, this.y - Math.sin(a) * d, this.z + 2.7);
    const gz = this.ground.at(this.x - Math.cos(a) * d, this.y - Math.sin(a) * d) + 0.8; if (want.y < gz) want.y = gz;
    this.cc = this.cc ? this.cc.lerp(want, Math.min(1, dt * 6)) : want.clone(); camera.position.copy(this.cc);
    const t = V(this.x + Math.cos(this.yaw) * 2, this.y + Math.sin(this.yaw) * 2, this.z + 1.3); camera.lookAt(t);
  }
}
