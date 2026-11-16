// Third-person player: low-poly skater (walk + skateboard), trick system, grinding, bails.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { psxMaterial, tex } from './psx.js';
import { V } from './world.js';

const TRICKS = { KeyJ: { name: 'Kickflip', pts: 100, dur: 0.42, roll: 1, yaw: 0 }, KeyK: { name: 'Heelflip', pts: 100, dur: 0.42, roll: -1, yaw: 0 },
  KeyL: { name: 'Pop Shove-it', pts: 80, dur: 0.38, roll: 0, yaw: 0.5 }, KeyU: { name: '360 Flip', pts: 250, dur: 0.6, roll: 1, yaw: 1 }, KeyI: { name: 'Hardflip', pts: 180, dur: 0.55, roll: 1, yaw: -0.5 } };

export async function loadPlayer(T) {
  const gl = new GLTFLoader();
  const [ch, ual] = await Promise.all([gl.loadAsync('models/player.glb'), gl.loadAsync('models/ual1.glb')]);
  const root = ch.scene; const mat = psxMaterial({ map: T.fabric, vertexColors: true });
  root.traverse(o => { if (o.isSkinnedMesh || o.isMesh) { o.material = mat; o.frustumCulled = false; } });
  const keep = ['Idle_Loop', 'Walk_Loop', 'Jog_Fwd_Loop', 'Sprint_Loop', 'Crouch_Idle_Loop', 'Jump_Loop', 'Jump_Start', 'Jump_Land', 'Death01', 'Push_Loop', 'Sitting_Idle_Loop'];
  const clips = {};
  for (const c of ual.animations) {
    if (!keep.includes(c.name)) continue;
    c.tracks = c.tracks.filter(t => t.name.endsWith('.quaternion') || t.name === 'pelvis.position');
    clips[c.name] = c;
  }
  return { root, clips };
}

export function makeBoard(T) {
  const g = new THREE.Group();
  const deckMat = psxMaterial({ map: T.board, tint: 0xffffff }), dark = psxMaterial({ tint: 0x777a7e }), wheel = psxMaterial({ tint: 0xe8e2d0 });
  const deck = new THREE.Mesh(new THREE.BoxGeometry(0.21, 0.025, 0.8), deckMat); deck.position.y = 0.09; g.add(deck);
  for (const z of [-0.27, 0.27]) {
    const tr = new THREE.Mesh(new THREE.BoxGeometry(0.17, 0.03, 0.05), dark); tr.position.set(0, 0.06, z); g.add(tr);
    for (const x of [-0.09, 0.09]) { const w = new THREE.Mesh(new THREE.CylinderGeometry(0.027, 0.027, 0.03, 6).rotateZ(Math.PI / 2), wheel); w.position.set(x, 0.03, z); g.add(w); }
  }
  g.children.forEach(m => m.frustumCulled = false);
  return g;
}

export class Player {
  constructor(scene, model, board, world) {
    this.W = world; this.scene = scene;
    this.obj = new THREE.Group(); scene.add(this.obj);
    this.model = model.root; this.obj.add(this.model);
    this.board = board; scene.add(board);
    this.mixer = new THREE.AnimationMixer(this.model); this.actions = {};
    for (const [n, c] of Object.entries(model.clips)) this.actions[n] = this.mixer.clipAction(c);
    for (const n of ['Jump_Start', 'Jump_Land', 'Death01']) if (this.actions[n]) { this.actions[n].setLoop(THREE.LoopOnce); this.actions[n].clampWhenFinished = true; }
    this.cur = null; this.play('Idle_Loop');
    this.p = { x: 0, y: 0 }; this.z = 0; this.vz = 0; this.yaw = 0; this.v = 0;    // yaw: heading (radians, 0 = +x east, CCW)
    this.mode = 'walk'; this.sub = 'ground';
    this.score = 0; this.combo = []; this.comboPts = 0; this.comboMult = 0; this.msg = ''; this.msgT = 0; this.landT = 0;
    this.trick = null; this.flipT = 0; this.boardRoll = 0; this.boardYaw = 0; this.charge = 0; this.grind = null; this.balance = 0; this.manual = false; this.bailT = 0;
    this.keys = new Set();
    addEventListener('keydown', e => { if (e.repeat) return; this.keys.add(e.code); this.onKey(e.code); });
    addEventListener('keyup', e => { this.keys.delete(e.code); if (e.code === 'Space') this.release(); });
  }
  play(name, fade = 0.15) {
    const a = this.actions[name]; if (!a || this.cur === a) return;
    a.reset().fadeIn(fade).play(); if (this.cur) this.cur.fadeOut(fade); this.cur = a;
  }
  spawn(x, y, yaw = 0) { this.p.x = x; this.p.y = y; this.z = this.W.ground.at(x, y) + 0.1; this.yaw = yaw; this.v = 0; }
  say(t, d = 1.6) { this.msg = t; this.msgT = d; }
  onKey(c) {
    if (c === 'KeyE' && this.sub !== 'air' && this.sub !== 'bail') {
      if (this.mode === 'walk') { this.mode = 'skate'; this.sub = 'ground'; this.say('Board on  (E to step off)'); }
      else { this.mode = 'walk'; this.sub = 'ground'; this.v = 0; this.endCombo(true); }
    }
    if (this.mode !== 'skate') { if (c === 'Space' && this.sub === 'ground') { this.vz = 4.0; this.sub = 'air'; this.play('Jump_Loop'); } return; }
    if (c === 'Space' && (this.sub === 'ground' || this.sub === 'manual')) this.charging = true;
    if (c === 'Space' && this.sub === 'grind') { this.leaveGrind(4.2); this.addTrick('Ollie out', 0); }
    if (TRICKS[c] && this.sub === 'air' && !this.trick) { this.trick = { ...TRICKS[c], t: 0 }; this.addTrick(this.trick.name, this.trick.pts); }
    if (c === 'KeyC' && this.sub === 'ground' && this.v > 2) { this.sub = 'manual'; this.balance = 0; this.addTrick('Manual', 0); }
    else if (c === 'KeyC' && this.sub === 'manual') { this.sub = 'ground'; this.landT = 0.4; }
  }
  release() {
    if (this.mode !== 'skate' || !this.charging) return; this.charging = false;
    if (this.sub === 'ground' || this.sub === 'manual') { this.vz = 4.3 + Math.min(this.charge, 0.45) * 3.2; this.sub = 'air'; this.charge = 0; this.addTrick('Ollie', 30); this.play('Jump_Loop', 0.08); }
  }
  addTrick(name, pts) { this.combo.push(name); this.comboPts += pts; this.comboMult += 1; this.landT = 0; }
  endCombo(clean) {
    if (!this.combo.length) return;
    if (clean) { const tot = Math.round(this.comboPts * Math.max(1, this.comboMult)); this.score += tot; if (tot > 0) this.say(`${this.combo.slice(-4).join(' + ')}   ${tot} pts`, 2.2); }
    this.combo = []; this.comboPts = 0; this.comboMult = 0;
  }
  bail(why = 'BAIL!') {
    this.sub = 'bail'; this.bailT = 1.7; this.trick = null; this.grind = null; this.combo = []; this.comboPts = 0; this.comboMult = 0; this.say(why, 1.5);
    this.bv = { x: Math.cos(this.yaw) * this.v * 0.6, y: Math.sin(this.yaw) * this.v * 0.6 }; this.v = 0; this.play('Death01', 0.05);
  }
  leaveGrind(vz) { this.lastLine = this.grind?.line; this.lastLineT = 0.6; this.grind = null; this.sub = 'air'; this.vz = vz; }
  update(dt, camYaw) {
    const k = this.keys, W = this.W, g = W.ground;
    const fwd = (k.has('KeyW') || k.has('ArrowUp')) ? 1 : 0, back = (k.has('KeyS') || k.has('ArrowDown')) ? 1 : 0;
    const left = (k.has('KeyA') || k.has('ArrowLeft')) ? 1 : 0, right = (k.has('KeyD') || k.has('ArrowRight')) ? 1 : 0;
    const paved = W.paved(this.p.x, this.p.y);
    const surf = () => g.at(this.p.x, this.p.y) + (paved ? 0.1 : 0.0);
    if (this.msgT > 0) this.msgT -= dt; if (this.lastLineT > 0) this.lastLineT -= dt;
    if (this.sub === 'bail') {
      this.bailT -= dt; this.p.x += this.bv.x * dt; this.p.y += this.bv.y * dt; this.bv.x *= 0.92; this.bv.y *= 0.92; W.col.resolve(this.p, 0.35); this.z = surf();
      if (this.bailT <= 0) { this.sub = 'ground'; this.play('Idle_Loop'); }
    } else if (this.mode === 'walk') {
      let ix = right - left, iy = fwd - back; const run = k.has('ShiftLeft') || k.has('ShiftRight');
      if (ix || iy) {
        const a = camYaw + Math.atan2(-ix, iy); const target = a; let d = target - this.yaw; d = Math.atan2(Math.sin(d), Math.cos(d)); this.yaw += d * Math.min(1, dt * 10);
        const sp = run ? 5.2 : 1.7; this.p.x += Math.cos(target) * sp * dt; this.p.y += Math.sin(target) * sp * dt;
        if (this.sub === 'ground') this.play(run ? 'Jog_Fwd_Loop' : 'Walk_Loop');
      } else if (this.sub === 'ground') this.play('Idle_Loop');
      W.col.resolve(this.p, 0.35);
      if (this.sub === 'air') { this.vz -= 14 * dt; this.z += this.vz * dt; if (this.z <= surf()) { this.z = surf(); this.sub = 'ground'; } }
      else this.z = surf();
    } else {   // ---- skateboarding ----
      const ground = surf();
      if (this.sub === 'ground' || this.sub === 'manual') {
        if (this.charging) this.charge += dt;
        const turn = (left - right) * 2.4 * (0.45 + 0.55 * Math.min(1, this.v / 5)); this.yaw += turn * dt;
        if (fwd && this.v < 8.5 && this.sub === 'ground') this.v += 5.5 * dt;
        if (back && this.sub === 'ground') this.v = Math.max(0, this.v - 7 * dt);
        this.v -= (paved ? 0.22 : 4.2) * dt;                                    // grass/leaves/snow stop the wheels
        const ahead = g.at(this.p.x + Math.cos(this.yaw), this.p.y + Math.sin(this.yaw)) - g.at(this.p.x, this.p.y);
        this.v -= 9.8 * ahead * 0.8 * dt;                                         // hills: Saskatoon riverbank bombs
        this.v = Math.max(this.v, 0);
        if (this.sub === 'manual') {
          this.balance += (this.balance * 1.8 + (Math.random() - 0.5) * 1.2) * dt + (back - fwd) * 2.2 * dt; this.comboPts += 40 * dt;
          if (Math.abs(this.balance) > 1) { this.bail('Manual bail'); return this.sync(dt); }
          if (this.v < 0.8) { this.sub = 'ground'; this.landT = 0.3; }
        }
        this.p.x += Math.cos(this.yaw) * this.v * dt; this.p.y += Math.sin(this.yaw) * this.v * dt;
        const n = W.col.resolve(this.p, 0.35);
        if (n) { const dot = Math.cos(this.yaw) * n.x + Math.sin(this.yaw) * n.y; if (dot < -0.65 && this.v > 4.5) { this.bail('Slammed!'); return this.sync(dt); } this.v *= 1 + Math.min(0, dot) * 0.8; }
        this.z = ground;
        if (this.sub === 'ground' && this.combo.length) { this.landT += dt; if (this.landT > 0.35) this.endCombo(true); }
        this.play(this.charging ? 'Crouch_Idle_Loop' : (this.v > 0.3 || true ? 'Idle_Loop' : 'Idle_Loop'));
        if (this.sub === 'manual') this.play('Crouch_Idle_Loop');
      } else if (this.sub === 'air') {
        this.yaw += (left - right) * 1.6 * dt;
        this.p.x += Math.cos(this.yaw) * this.v * dt; this.p.y += Math.sin(this.yaw) * this.v * dt;
        const n = W.col.resolve(this.p, 0.35); if (n) this.v *= 0.6;
        this.vz -= 13 * dt; this.z += this.vz * dt;
        if (this.trick) { this.trick.t += dt; if (this.trick.t >= this.trick.dur) this.trick = null; }
        // grind check while descending
        if (this.vz < 1.5) { const gr = W.findGrind(this.p.x, this.p.y, this.z, this.yaw); if (gr && !(gr.line === this.lastLine && this.lastLineT > 0)) { this.startGrind(gr); return this.sync(dt); } }
        if (this.z <= ground) {
          this.z = ground;
          if (this.trick) { this.bail('Over-rotated! BAIL'); return this.sync(dt); }
          this.vz = 0; this.sub = 'ground'; this.landT = 0; this.play('Idle_Loop');
          if (k.has('KeyC')) { this.sub = 'manual'; this.balance = 0; this.addTrick('Manual', 0); }
        }
      } else if (this.sub === 'grind') {
        const G = this.grind; this.balance += (this.balance * 1.6 + (Math.random() - 0.5) * 1.4) * dt + (right - left) * 2.4 * dt;
        if (Math.abs(this.balance) > 1) { this.bail('Grind bail'); return this.sync(dt); }
        this.v = Math.max(2.5, this.v - 0.6 * dt); this.comboPts += 60 * dt;
        G.s += G.dir * this.v * dt;
        const pos = W.grindPos(G); if (!pos) { this.leaveGrind(1.0); return this.sync(dt); }
        this.p.x = pos.x; this.p.y = pos.y; this.z = pos.z; this.yaw = pos.yaw + (G.dir < 0 ? Math.PI : 0);
        this.play('Crouch_Idle_Loop');
      }
    }
    return this.sync(dt);
  }
  startGrind(gr) {
    this.grind = gr; this.sub = 'grind'; this.vz = 0; this.balance = 0; this.trick = null; this.v = Math.max(this.v, 3);
    const nm = this.keys.has('KeyK') ? 'Boardslide' : this.keys.has('KeyJ') ? 'Nosegrind' : this.keys.has('KeyL') ? 'Crooked' : '50-50';
    const spot = gr.kind === 'curb' ? 'curb' : gr.kind === 'rail' ? 'rail' : gr.kind === 'bench' ? 'bench' : 'ledge';
    this.addTrick(`${nm} (${spot})`, 120);
  }
  sync(dt) {
    this.mixer.update(dt);
    const skate = this.mode === 'skate' && this.sub !== 'bail';
    this.obj.position.copy(V(this.p.x, this.p.y, this.z + (skate ? 0.11 : 0)));
    // model faces +Z in its local space; heading yaw (east=0, CCW) -> three rotation
    const face = -this.yaw + Math.PI / 2 + (skate ? -Math.PI / 2 : 0);   // sideways stance on the board
    this.obj.rotation.set(0, face, 0);
    this.board.visible = this.mode === 'skate';
    if (this.board.visible) {
      let roll = 0, yawx = 0;
      if (this.trick) { const t = this.trick.t / this.trick.dur; roll = this.trick.roll * t * Math.PI * 2; yawx = this.trick.yaw * t * Math.PI * 2; }
      if (this.sub === 'bail') { this.board.position.add(new THREE.Vector3(this.bv.x * dt * 1.5, 0, -this.bv.y * dt * 1.5)); this.board.position.y = this.W.ground.at(this.board.position.x, -this.board.position.z) + 0.1; }
      else {
        const lift = this.sub === 'air' ? Math.min(0.25, Math.max(0, this.vz * 0.05)) + 0.05 : 0;
        this.board.position.copy(V(this.p.x, this.p.y, this.z + lift));
        const manualTilt = this.sub === 'manual' ? 0.25 : 0;
        this.board.rotation.set(0, 0, 0); this.board.rotateY(-this.yaw + Math.PI / 2 + yawx); this.board.rotateX(-manualTilt); this.board.rotateZ(roll);
      }
    }
  }
}
