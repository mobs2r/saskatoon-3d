// Drivable car (GTA-style): E to get in/out at the driver's door, W/S throttle/brake/reverse, A/D steer, Space handbrake,
// V toggles chase cam <-> first-person from the driver's seat (modelled cab interior: dash with live gauges, wheel, seats, pillars).
// Police cruisers are never drivable (they are taped off at the Buckwold).
import { seedFuel } from './fuel.js';
import * as THREE from 'three';
import { V } from './world.js';
import { psxMaterial } from './psx.js';
import { sfx } from './dialogue.js';
import { ragdollStart } from './missions.js';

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
const SMOKE = []; let smokeMat = null;
function smokePuff(scene, p, black) {
  if (!smokeMat) { const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'), gr = g.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, 'rgba(255,255,255,0.9)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, 64, 64); smokeMat = new THREE.CanvasTexture(c); }
  const m = new THREE.Sprite(new THREE.SpriteMaterial({ map: smokeMat, color: black ? 0x222222 : 0x8a8a88, transparent: true, depthWrite: false, opacity: 0.7 })); m.position.copy(p); m.scale.setScalar(0.6); scene.add(m); SMOKE.push({ m, t: 0 });
  if (SMOKE.length > 80) { const o = SMOKE.shift(); scene.remove(o.m); o.m.material.dispose(); }
}
export function tickSmoke(dt, scene) { for (let i = SMOKE.length - 1; i >= 0; i--) { const o = SMOKE[i]; o.t += dt; o.m.position.y += dt * 1.6; o.m.scale.setScalar(0.6 + o.t * 2.2); o.m.material.opacity = Math.max(0, 0.7 - o.t * 0.45); if (o.t > 1.6) { scene.remove(o.m); o.m.material.dispose(); SMOKE.splice(i, 1); } } }

// solid body: dark lower-body + cabin volumes inside the shell so cars never read hollow / see-through (glass shows a cab, not sky)
export function solidCore(dim) { const [L, W, H] = dim || [4.5, 1.8, 1.45], g = new THREE.Group(), body = psxMaterial({ tint: 0x1c1c1e }), cab = psxMaterial({ tint: 0x0e0e10 });
  const a = new THREE.Mesh(new THREE.BoxGeometry(L * 0.9, H * 0.36, W * 0.86), body); a.position.y = H * 0.33; g.add(a);
  const b = new THREE.Mesh(new THREE.BoxGeometry(L * 0.42, H * 0.3, W * 0.78), cab); b.position.set(-L * 0.04, H * 0.66, 0); g.add(b);
  for (const s of [-1, 1]) { const seat = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.55, 0.5), psxMaterial({ tint: 0x2a2620 })); seat.position.set(-L * 0.06, H * 0.62, s * W * 0.22); g.add(seat); }
  g.userData.core = true; return g; }
export class Vehicle {
  constructor({ scene, ground, col, player, car, input }) {
    Object.assign(this, { scene, ground, col, player, input }); const { c, g, dim } = car; this.c = c; this.g = g; this.dim = dim; this.hp = 100; this.smokeT = 0;
    this.fuel = car.inst ? (car.inst.fuel ?? seedFuel(c.x, c.y)) : (car.fuel ?? 0.85);   // m24 fuel (fuel.js)
    if (car.inst) this.parked = car.inst.items;   // swapped in from a parked instance: its static colliders get disabled by parkCollider()
    this.x = c.x; this.y = c.y; this.yaw = c.a * Math.PI / 180; this.v = 0; this.steer = 0; this.driving = false; this.fp = false; this.lookOff = 0; this.lookP = 0;
    this.wb = 3.4; this.L = dim[0]; this.W = dim[1];
    for (const m of g.children) if (m.isMesh) m.material.side = THREE.FrontSide;   // see out through the body from the cab
    this.buildInterior(); this.seat(); this.parkCollider();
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
  seat() {   // M12b: stunt ramps (window.__RAMPAT) lift the wheels; leave a ramp lip fast and the car flies (ballistic, lands on terrain/ramps)
    const ca = Math.cos(this.yaw), sa = Math.sin(this.yaw), wb = this.L * 0.3, tw = this.W * 0.4, RA = window.__RAMPAT, G = (x, y) => { const g = this.ground.at(x, y), r = RA ? RA(x, y) : null; return r != null && r > g ? r : g; };
    const zf = (G(this.x + ca * wb - sa * tw, this.y + sa * wb + ca * tw) + G(this.x + ca * wb + sa * tw, this.y + sa * wb - ca * tw)) / 2;
    const zr = (G(this.x - ca * wb - sa * tw, this.y - sa * wb + ca * tw) + G(this.x - ca * wb + sa * tw, this.y - sa * wb - ca * tw)) / 2;
    const zl = G(this.x - sa * tw, this.y + ca * tw), zrt = G(this.x + sa * tw, this.y - ca * tw);
    let z = (zf + zr) / 2 - 0.02, pitch = Math.atan2(zf - zr, 2 * wb), roll = Math.atan2(zl - zrt, 2 * tw); const dt = this._dt || 0; this._dt = 0;
    if (dt > 0 && (RA || this.air)) {
      if (this.air) {
        this.vz -= 9.8 * dt; this.z += this.vz * dt; this.airT += dt;
        if (this.z <= z) { const hard = this.vz < -9; this.air = false; try { dispatchEvent(new CustomEvent('exhibit-carland', { detail: { airT: this.airT, x: this.x, y: this.y, hard } })); } catch (e) {}   /* M13 stunt side quest */ if (this.airT > 0.7) this.player.pop?.(hard ? 'HARD LANDING' : 'AIR ' + this.airT.toFixed(1) + 's', 1); if (hard) this.damage(Math.min(30, (-this.vz - 9) * 4)); this.vz = 0; this._zg = null; }
        else { z = this.z; this.airP = Math.max(-0.5, this.airP - 0.22 * dt); pitch = this.airP; roll *= 0.2; }
      } else {
        const rc = RA ? RA(this.x, this.y) : null, onR = rc != null && rc > this.ground.at(this.x, this.y) + 0.15;
        if (this._zg != null) { const vzg = (z - this._zg) / dt;
          if (this._onR && z < this._zg - 0.1 && Math.abs(this.v) > 5 && this._vzg > 0.4) { this.air = true; this.airT = 0; this.vz = Math.min(this._vzg, 11); this.airP = this._pitch || 0; this.z = this._zg + this.vz * dt; z = this.z; pitch = this.airP; }
          this._vzg = vzg; }
        if (!this.air) { this._zg = z; this._onR = onR; this._pitch = pitch; }
      }
    }
    this.z = z; this.g.position.copy(V(this.x, this.y, this.z)); this.g.rotation.set(0, 0, 0);
    this.g.quaternion.setFromEuler(new THREE.Euler(roll, this.yaw, pitch, 'YXZ'));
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
    P.pop?.('E — get out · V — first-person · Space — handbrake · N / D-pad → — radio', 3); this.vel = null; window.__RADIO?.carOn(true);
  }
  exit() {
    if (Math.abs(this.v) > 3) { this.player.pop?.('Slow down to get out', 1.5); return; }
    const P = this.player, lx = -Math.sin(this.yaw), ly = Math.cos(this.yaw); this.driving = false; P.driving = false; this.v = 0; this.vel = null; this.setFp(this.fp); window.__RADIO?.carOn(false);
    P.obj.visible = true; P.board.visible = true; P.spawn(this.x + lx * (this.W / 2 + 0.7), this.y + ly * (this.W / 2 + 0.7), this.yaw); P.mode = 'walk'; this.parkCollider();
  }
  update(dt) {
    if (!this.driving) return;
    const k = this.input.keys, ax = this.input.move(), thr = ax.y, hand = k.has('Space');
    // icy November roads: keep a world velocity; the tyres only bleed off sideways slip at a rate set by grip (slush/ice), so the
    // back steps out under power and the handbrake, and the car carries momentum through corners.
    const fx0 = Math.cos(this.yaw), fy0 = Math.sin(this.yaw);
    if (!this.vel || this._lastV !== this.v) this.vel = { x: fx0 * this.v, y: fy0 * this.v };
    this.v = this.vel.x * fx0 + this.vel.y * fy0; let lat = this.vel.x * fy0 - this.vel.y * fx0;
    const sgn = Math.sign(this.v);
    const pw = this.dead || this.fuel <= 0 ? 0 : (this.hp < 30 ? 0.6 : 1);
    if (thr > 0 && !this.dead && this.fuel > 0) { this.fuel = Math.max(0, this.fuel - thr * dt / 600); if (this.fuel === 0) this.player.pop?.('Out of gas! G: jerry can, or siphon a parked car', 3); }   // ~10 min flat out per tank
    const ICE = 1;   // 0 = dry, 1 = packed snow/ice (Saskatoon, late November)
    const TU = this.tune || {}, eng = 1 + (TU.eng || 0) * 0.22, tg = 1 + (TU.tire || 0) * 0.25;
    if (thr > 0) this.v += (this.v < -0.3 ? 14 - ICE * 6 : 6.5 * pw * eng - ICE * 1.2 / tg) * thr * dt;
    else if (thr < 0) this.v += (this.v > 0.3 ? -14 + ICE * 6 : -4) * -thr * dt;
    else this.v -= sgn * Math.min(Math.abs(this.v), (1.2 + Math.abs(this.v) * 0.05) * dt);
    if (hand) this.v -= sgn * Math.min(Math.abs(this.v), 9 * dt);
    this.v = Math.max(-7, Math.min(26 * Math.sqrt(eng), this.v));
    const maxSteer = 0.6 / (1 + Math.abs(this.v) / 14), want = -ax.x * maxSteer; this.steer += (want - this.steer) * Math.min(1, dt * 6);
    const grip = hand ? 0.55 : (7 - ICE * 4.6) * tg * (thr > 0.5 && Math.abs(this.v) < 9 ? 0.8 : 1);
    lat *= Math.exp(-grip * dt);
    const yrT = this.v * Math.tan(this.steer) / this.wb * (hand && Math.abs(this.v) > 6 ? 1.7 : 1); this.yr = (this.yr || 0) + (yrT - (this.yr || 0)) * Math.min(1, dt * (10 - ICE * 6));
    this.vel.x = fx0 * this.v + fy0 * lat; this.vel.y = fy0 * this.v - fx0 * lat;   // world velocity before the body turns: it slides
    this.yaw += this.yr * dt; this.slip = Math.abs(lat);
    let nx = this.x + this.vel.x * dt, ny = this.y + this.vel.y * dt;
    // collision: centre + nose/tail circles against walls, fences, buildings, parked cars (curbs are stepped over)
    const zf = Math.max(this.ground.at(nx, ny), window.__RAMPAT?.(nx, ny) ?? -1e9, this.air ? this.z : -1e9); let hit = false;   // M12b: on a ramp / airborne the feet are up there
    for (const off of [this.L * 0.3, 0, -this.L * 0.3]) {
      const p = { x: nx + Math.cos(this.yaw) * off, y: ny + Math.sin(this.yaw) * off }, ox = p.x, oy = p.y;
      if (this.col.resolve(p, this.W / 2, zf + 0.25, 0.4)) { nx += p.x - ox; ny += p.y - oy; hit = true; }
    }
    if (hit) { const sp = Math.hypot(this.vel.x, this.vel.y); if (sp > 8) { this.player.pop?.('CRUNCH', 1); this.damage(sp * 1.6); } this.v *= -0.25; this.vel.x *= -0.25; this.vel.y *= -0.25; }
    this.runOver(nx, ny);
    if (this.hp < 45 && (this.smokeT -= dt) < 0) { this.smokeT = this.hp < 20 ? 0.05 : 0.12; smokePuff(this.scene, V(nx + Math.cos(this.yaw) * this.L * 0.38, ny + Math.sin(this.yaw) * this.L * 0.38, this.z + this.dim[2] * 0.75), this.hp < 20); }
    this.x = nx; this.y = ny; this._dt = dt; this.seat(); if (this.trailer) this.tickTrailer(dt);
    { const nf = Math.cos(this.yaw), nfy = Math.sin(this.yaw); this.v = this.vel.x * nf + this.vel.y * nfy; this._lastV = this.v; }
    if (this.slip > 2.5 && Math.abs(this.v) > 4 && (this.slT = (this.slT || 0) - dt) < 0) { this.slT = 0.08; smokePuff(this.scene, V(this.x - Math.cos(this.yaw) * this.L * 0.35, this.y - Math.sin(this.yaw) * this.L * 0.35, this.z + 0.2), false); }   // snow spray when sliding
    const R = window.__RADIO; if (R) { const b = R.bounce(); if (b) { this.g.position.y += b * 0.16; this.g.rotateX(Math.sin(performance.now() / 90) * b * 0.02); } }
    this.wheel.rotation.x = -this.steer * 4;
    const P = this.player; P.p.x = this.x; P.p.y = this.y; P.z = this.z; P.yaw = this.yaw; P.carV = this.v;
    if (this.fp && (this.gtT = (this.gtT || 0) + dt) > 0.1) { this.gtT = 0; drawGauges(this.gc, Math.abs(this.v) * 39.37, 0.8 + Math.abs(this.v) / 26 * 4.5); this.gt.needsUpdate = true; }
  }
  // TRAILER (Peter Frost's MG run): a single-axle utility trailer on the rear hitch. Kinematic tractor-trailer model: the
  // trailer's yaw relaxes toward the line from its axle to the hitch at a rate set by speed / drawbar length, so it swings
  // wide in corners, jack-knifes if you reverse hard, and bumps (and is pushed back) by walls. Heavier load = slower car.
  attachTrailer(g, len = 3.6) { this.trailer = { g, len, yaw: this.yaw, hp: 100 }; this.scene.add(g); this.tickTrailer(0); }
  detachTrailer() { const t = this.trailer; this.trailer = null; return t; }
  tickTrailer(dt) {
    const t = this.trailer, hx = this.x - Math.cos(this.yaw) * (this.L / 2 + 0.25), hy = this.y - Math.sin(this.yaw) * (this.L / 2 + 0.25);
    const ax = hx - Math.cos(t.yaw) * t.len, ay = hy - Math.sin(t.yaw) * t.len; let want = Math.atan2(hy - ay, hx - ax);
    t.yaw += Math.atan2(Math.sin(want - t.yaw), Math.cos(want - t.yaw)) * Math.min(1, dt * Math.abs(this.v) / t.len * 1.1 + (dt ? 0 : 1));
    const da = Math.atan2(Math.sin(this.yaw - t.yaw), Math.cos(this.yaw - t.yaw)); if (Math.abs(da) > 1.25) { t.yaw = this.yaw - Math.sign(da) * 1.25; if (Math.abs(this.v) > 2) this.v *= 0.9; }   // jack-knife stop
    let cx = hx - Math.cos(t.yaw) * t.len * 0.55, cy = hy - Math.sin(t.yaw) * t.len * 0.55; const p = { x: cx, y: cy };
    if (dt && this.col.resolve(p, 0.9, this.ground.at(cx, cy) + 0.25, 0.4)) { t.yaw += (Math.random() - 0.5) * 0.05; this.v *= 0.96; if (Math.abs(this.v) > 9) { t.hp -= Math.abs(this.v) * 0.6; this.player.pop?.('TRAILER SCRAPE', 0.8); } }
    t.x = cx; t.y = cy; const zf = this.ground.at(hx, hy), zr = this.ground.at(ax, ay);
    t.g.position.copy(V(cx, cy, (zf + zr) / 2)); t.g.rotation.set(0, 0, 0); t.g.quaternion.setFromEuler(new THREE.Euler(0, t.yaw, Math.atan2(zf - zr, t.len), 'YXZ'));
    if (this.v > 19) this.v = 19;   // loaded: tops out lower
    for (const w of t.g.userData.wheels || []) w.rotation.z -= this.v * dt / 0.33;
  }
  damage(n) { n *= 1 / (1 + (this.tune?.arm || 0) * 0.45); this.hp = Math.max(0, this.hp - n); if (this.hp <= 0 && !this.dead) { this.dead = true; this.player.pop?.('ENGINE DEAD', 2); } }
  // zombies (and hostile NPCs) in the bumper's path get knocked flying (ragdoll); a little speed and paint lost each time
  runOver(x, y) {
    const L = window.__LIFE, sp = Math.abs(this.v); if (!L || sp < 3.5) return; const c = Math.cos(this.yaw), s = Math.sin(this.yaw), hl = this.L / 2 + 0.4, hw = this.W / 2 + 0.45;
    const test = (u) => { const dx = u.x - x, dy = u.y - y, a = dx * c + dy * s, b = -dx * s + dy * c; return Math.abs(a) < hl && Math.abs(b) < hw && a * Math.sign(this.v) > -0.2; };
    for (const z of L.zombies) { const u = z.userData; if (u.dead || !test(u)) continue; L.killZombie(z, 'player', { x: x - c * 3 * Math.sign(this.v), y: y - s * 3 * Math.sign(this.v) }, 1.2 + sp * 0.12); this.v *= 0.9; this.damage(1.5); sfx('thud'); }
    for (const n of L.npcs) { const u = n.userData; if (u.dead || !u.raider || !test(u)) continue; u.dead = true; ragdollStart(n, x - c * 3, y - s * 3, 1.4); sfx('thud'); this.v *= 0.85; }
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

// Every intact parked car is drivable: E / F (or gamepad B) beside one swaps its instance for a free Vehicle. Cars you leave stay
// where you parked them (still drivable). Police cruisers and wrecks are never drivable.
export class VehicleManager {
  constructor({ scene, ground, col, player, input, cars }) {
    Object.assign(this, { scene, ground, col, player, input, cars }); this.list = []; this.active = null; this.m4 = new THREE.Matrix4().makeScale(0, 0, 0);
    for (const d of cars?.userData.drivable || []) this.list.push(new Vehicle({ scene, ground, col, player, car: d, input }));
    addEventListener('keydown', (e) => { if (e.repeat) return; if (e.code === 'KeyE' || e.code === 'KeyF') { if (this.toggle()) e.stopImmediatePropagation(); } else if (e.code === 'KeyV' && this.active?.driving) { e.stopImmediatePropagation(); this.active.setFp(!this.active.fp); } }, true);
  }
  get driving() { return !!this.active?.driving; }
  get fp() { return this.active?.fp; }
  nearest(r = 3.6) {
    const P = this.player.p; let best = null, bd = r;
    for (const v of this.list) { const d = Math.hypot(P.x - v.x, P.y - v.y) - v.L * 0.25; if (d < bd) { bd = d; best = { v }; } }
    for (const k of this.cars?.userData.parked || []) { if (k.taken) continue; const d = Math.hypot(P.x - k.c.x, P.y - k.c.y) - k.dim[0] * 0.25; if (d < bd) { bd = d; best = { k }; } }
    return best;
  }
  adopt(k) {   // parked instance -> free Vehicle
    const P = k.proto, g = new THREE.Group(), PAINT = this.cars.userData.PAINT; k.taken = true;
    if (P.paint) g.add(new THREE.Mesh(P.paint, psxMaterial({ vertexColors: true, side: THREE.DoubleSide, tint: PAINT[k.c.c] ?? 0xcccccc, env: 0.5 }))); g.add(solidCore(k.dim));
    if (P.detail) g.add(new THREE.Mesh(P.detail, Object.assign(psxMaterial({ vertexColors: true, side: THREE.DoubleSide }), { polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2 })));
    g.traverse(o => o.frustumCulled = false); this.cars.add(g);
    for (const im of [k.ip, k.id, k.ic]) if (im) { im.setMatrixAt(k.i, this.m4); im.instanceMatrix.needsUpdate = true; }
    k.plat.off = true; const v = new Vehicle({ scene: this.scene, ground: this.ground, col: this.col, player: this.player, car: { c: k.c, g, dim: k.dim, inst: k }, input: this.input });
    this.list.push(v); return v;
  }
  // a free drivable vehicle placed by a setpiece (e.g. the Exhibition pickup with the MG trailer)
  spawn({ m, x, y, a = 0, c = 'white' }) {
    const P = this.cars.userData.protos[m], g = new THREE.Group(), PAINT = this.cars.userData.PAINT;
    if (P.paint) g.add(new THREE.Mesh(P.paint, psxMaterial({ vertexColors: true, side: THREE.DoubleSide, tint: PAINT[c] ?? 0xcccccc, env: 0.5 }))); g.add(solidCore(this.cars.userData.DIM[m]));
    if (P.detail) g.add(new THREE.Mesh(P.detail, Object.assign(psxMaterial({ vertexColors: true, side: THREE.DoubleSide }), { polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2 })));
    g.traverse(o => o.frustumCulled = false); this.cars.add(g);
    const v = new Vehicle({ scene: this.scene, ground: this.ground, col: this.col, player: this.player, car: { c: { m, x, y, a, c }, g, dim: this.cars.userData.DIM[m] }, input: this.input });
    this.list.push(v); return v;
  }
  remove(v) { if (this.active === v) { if (v.driving) { v.v = 0; v.exit(); } this.active = null; } for (const it of v.parked || []) it.zTop = -Infinity; v.g.removeFromParent(); if (v.trailer) v.trailer.g.removeFromParent(); this.list = this.list.filter(q => q !== v); }
  toggle() {
    if (this.active?.driving) { this.active.exit(); if (!this.active.driving) this.active = null; return true; }
    if (window.__MS?.blocking || this.player.paused || this.player.driving) return false;
    const n = this.nearest(); if (!n) return false; const v = n.v || this.adopt(n.k);
    if (v.dead) { this.player.pop?.("It won't start", 1.5); return true; }
    this.active = v; v.enter(); return true;
  }
  enter() { const n = this.nearest(1e9); if (!n) return; this.active = n.v || this.adopt(n.k); this.active.enter(); }
  exit() { this.active?.exit(); if (!this.active?.driving) this.active = null; }
  setFp(on) { this.active?.setFp(on); }
  update(dt) { this.active?.update(dt); }
  updateCamera(camera, dt, L) { this.active?.updateCamera(camera, dt, L); }
  get x() { return this.active?.x; } get y() { return this.active?.y; } get v() { return this.active?.v || 0; } get yaw() { return this.active?.yaw; } set yaw(a) { if (this.active) this.active.yaw = a; }
}
