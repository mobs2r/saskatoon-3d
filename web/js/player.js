// Third-person player: low-poly skater. On foot (walk/run/jump + Skate-style off-board parkour: vault, mantle, fence-hop,
// wall-climb to ledge hang + shimmy + pull-up, board carried on the back) and on the board (push/carve/ollie/flips/grinds/manuals).
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { psxMaterial } from './psx.js';
import { V } from './world.js';

const TRICKS = { KeyJ: { name: 'Kickflip', pts: 100, dur: 0.42, roll: 1, yaw: 0 }, KeyK: { name: 'Heelflip', pts: 100, dur: 0.42, roll: -1, yaw: 0 },
  KeyL: { name: 'Pop Shove-it', pts: 80, dur: 0.38, roll: 0, yaw: 0.5 }, KeyU: { name: '360 Flip', pts: 250, dur: 0.6, roll: 1, yaw: 1 }, KeyI: { name: 'Hardflip', pts: 180, dur: 0.55, roll: 1, yaw: -0.5 } };
// parkour height bands (metres above the feet)
export const PK = { STEP: 0.35, VAULT: 1.25, MANTLE: 2.2, CLIMB: 3.3, HANG: 1.85 };

export async function loadPlayer(T) {
  const gl = new GLTFLoader();
  const [ch, ual, ual2] = await Promise.all([gl.loadAsync('models/player.glb'), gl.loadAsync('models/ual1.glb'), gl.loadAsync('models/ual2.glb')]);
  const root = ch.scene; const mat = psxMaterial({ map: T.fabric, vertexColors: true, skinSafe: true });
  root.traverse(o => { if (o.isSkinnedMesh || o.isMesh) { o.material = mat; o.frustumCulled = false; } });
  const keep = ['Idle_Loop', 'Walk_Loop', 'Jog_Fwd_Loop', 'Sprint_Loop', 'Crouch_Idle_Loop', 'Jump_Loop', 'Jump_Start', 'Jump_Land', 'Death01', 'Roll',
    'ClimbUp_1m', 'NinjaJump_Start', 'NinjaJump_Idle_Loop', 'NinjaJump_Land', 'Idle_Rail_Loop'];
  const clips = {};
  for (const c of [...ual.animations, ...ual2.animations]) {
    if (!keep.includes(c.name) || clips[c.name]) continue;
    c.tracks = c.tracks.filter(t => t.name.endsWith('.quaternion') || t.name === 'pelvis.position');
    clips[c.name] = c;
  }
  return { root, clips };
}

export function makeBoard(T) {
  const g = new THREE.Group();
  const deckMat = psxMaterial({ map: T.board, tint: 0xffffff }), dark = psxMaterial({ tint: 0x777a7e }), wheel = psxMaterial({ tint: 0xe8e2d0 });
  const deck = new THREE.Mesh(new THREE.BoxGeometry(0.21, 0.025, 0.8), deckMat); deck.position.y = 0.09; g.add(deck); g.userData.deckMat = deckMat;
  for (const z of [-0.27, 0.27]) {
    const tr = new THREE.Mesh(new THREE.BoxGeometry(0.17, 0.03, 0.05), dark); tr.position.set(0, 0.06, z); g.add(tr);
    for (const x of [-0.09, 0.09]) { const w = new THREE.Mesh(new THREE.CylinderGeometry(0.027, 0.027, 0.03, 6).rotateZ(Math.PI / 2), wheel); w.position.set(x, 0.03, z); g.add(w); }
  }
  g.children.forEach(m => m.frustumCulled = false);
  return g;
}

const ease = t => t * t * (3 - 2 * t);
export class Player {
  constructor(scene, model, board, world) {
    this.W = world; this.scene = scene;
    this.obj = new THREE.Group(); scene.add(this.obj);
    this.model = model.root; this.obj.add(this.model);
    this.board = board; scene.add(board);
    // carried board: a copy strapped to the back (spine_03) while on foot / climbing
    this.backBoard = board.clone();
    let spine = null; this.model.traverse(o => { if (o.isBone && o.name === 'spine_03') spine = o; });
    if (spine) {
      spine.add(this.backBoard); this.model.updateMatrixWorld(true);
      const s = new THREE.Vector3(); spine.matrixWorld.decompose(new THREE.Vector3(), new THREE.Quaternion(), s); const k = 1 / (s.x || 1);
      this.backBoard.scale.setScalar(k); this.backBoard.userData.k = k; this.placeBackBoard();
    }
    this.mixer = new THREE.AnimationMixer(this.model); this.actions = {};
    for (const [n, c] of Object.entries(model.clips)) this.actions[n] = this.mixer.clipAction(c);
    for (const n of ['Jump_Start', 'Jump_Land', 'Death01', 'ClimbUp_1m', 'NinjaJump_Start', 'NinjaJump_Land', 'Roll']) if (this.actions[n]) { this.actions[n].setLoop(THREE.LoopOnce); this.actions[n].clampWhenFinished = true; }
    this.cur = null; this.play('Idle_Loop');
    this.p = { x: 0, y: 0 }; this.z = 0; this.vz = 0; this.yaw = 0; this.v = 0;    // yaw: heading (0 = +x east, CCW)
    this.hv = { x: 0, y: 0 };                                                       // on-foot horizontal velocity
    this.mode = 'walk'; this.sub = 'ground';
    this.name = 'Player 1';
    this.stats = { score: 0, best: 0, bestName: '', lameshots: 0, tricks: 0, parkour: 0 };
    // Loadout: two fully interchangeable slots. Anything goes in either slot (boards, pistols, SMGs, ARs, LMGs, melee), two boards or two
    // long guns included. You can ride if EITHER slot holds a board; with no board you're on foot. R swaps the active slot (with two boards
    // that trades decks). Two-handed guns can be fired while riding with a stance penalty (missions.js: wider spread / miss chance).
    this.loadout = { primary: 'Skateboard', secondary: null }; this.activeSlot = 'primary';
    this.score = 0; this.combo = []; this.comboPts = 0; this.comboMult = 0; this.msg = ''; this.msgT = 0; this.landT = 0; this.pops = [];
    this.trick = null; this.charge = 0; this.grind = null; this.balance = 0; this.bailT = 0; this.pk = null; this.hang = null; this.pushT = 0;
    this.speed = 0; this._lp = null; this.paused = false;
    this.keys = new Set(); this.axis = { x: 0, y: 0 }; this.sprint = false; this.grabT = 0; this.grabbing = null;
  }
  placeBackBoard(o = this.backOff || [0, 0.0, 0.2, -Math.PI / 2, 0, 0.08]) { // offset in metres, in spine_03 local axes
    const b = this.backBoard, k = b.userData.k || 1; b.position.set(o[0] * k, o[1] * k, o[2] * k); b.rotation.set(o[3], o[4], o[5]);
  }
  play(name, fade = 0.2, from = 0) {
    const a = this.actions[name]; if (!a || this.cur === a) return a;
    a.reset(); a.time = from; a.paused = false; a.fadeIn(fade).play(); if (this.cur) this.cur.fadeOut(fade); this.cur = a; return a;
  }
  spawn(x, y, yaw = 0) { this.p.x = x; this.p.y = y; this.z = this.W.surface(x, y, 1e9); this.yaw = yaw; this.v = 0; this.vz = 0; this.hv = { x: 0, y: 0 }; this.sub = 'ground'; this.pk = null; this.hang = null; }
  say(t, d = 1.6) { this.msg = t; this.msgT = d; }
  pop(t, d = 1.6) { this.pops.push({ t, life: d, max: d }); if (this.pops.length > 4) this.pops.shift(); }
  onFoot() { return this.mode === 'walk'; }
  hasBoard() { return /skateboard/i.test(this.loadout.primary || '') || /skateboard/i.test(this.loadout.secondary || ''); }
  // the weapon you shoot with: the active slot if it's a gun/melee, otherwise the other slot
  weapon() { const a = this.loadout[this.activeSlot], o = this.loadout[this.activeSlot === 'primary' ? 'secondary' : 'primary']; return a && !/skateboard/i.test(a) ? a : (o && !/skateboard/i.test(o) ? o : null); }
  giveItem(item) { const L = this.loadout; if (L.primary === item || L.secondary === item) return 'slot'; if (!L.secondary) { L.secondary = item; return 'secondary'; } if (!L.primary) { L.primary = item; return 'primary'; } return 'bag'; }
  swapSlots() {
    const L = this.loadout; this.activeSlot = this.activeSlot === 'primary' ? 'secondary' : 'primary';
    const both = /skateboard/i.test(L.primary || '') && /skateboard/i.test(L.secondary || '');
    if (both) { this.deck = (this.deck || 0) ^ 1; const tint = this.deck ? 0x8ab4e8 : 0xffffff; this.board.userData.deckMat?.uniforms.tint.value.setHex(tint); this.pop(`Deck swap — ${this.deck ? 'blue' : 'natural'} deck`, 1.4); }
    else this.pop(`${this.activeSlot.toUpperCase()}: ${L[this.activeSlot] || 'empty'}`, 1.4);
    if (this.mode === 'skate' && !this.hasBoard()) { this.mode = 'walk'; this.sub = 'ground'; }
  }
  onKey(c) {
    if (c === 'KeyE' && ['ground', 'manual'].includes(this.sub)) {
      if (this.mode === 'walk') { if (!this.hasBoard()) { this.pop('No board in either slot (Tab)'); return; } this.mode = 'skate'; this.sub = 'ground'; this.v = Math.hypot(this.hv.x, this.hv.y); }
      else { this.mode = 'walk'; this.sub = 'ground'; this.hv = { x: Math.cos(this.yaw) * Math.min(this.v, 2), y: Math.sin(this.yaw) * Math.min(this.v, 2) }; this.v = 0; this.endCombo(true); }
      return;
    }
    if (c === 'KeyR' && !this.driving) { this.swapSlots(); return; }
    if (this.mode === 'walk') {
      if (c === 'Space') {
        if (this.sub === 'hang') { this.pullUp(); return; }
        if (this.sub === 'ground') { if (!this.tryParkour(true)) { this.vz = 4.9; this.sub = 'air'; this.jumpHeld = true; this.play('Jump_Start', 0.08); } }
      }
      if ((c === 'KeyS' || c === 'KeyC') && this.sub === 'hang') this.dropHang();
      return;
    }
    if (c === 'Space' && (this.sub === 'ground' || this.sub === 'manual')) this.charging = true;
    if (c === 'Space' && this.sub === 'grind') { this.leaveGrind(4.2); this.addTrick('Ollie out', 0); }
    if (c === 'KeyQ') { this.grab(true, 'Indy'); return; }
    if (TRICKS[c] && this.sub === 'air' && !this.trick) { this.trick = { ...TRICKS[c], t: 0 }; this.addTrick(this.trick.name, this.trick.pts); }
    if (c === 'KeyC' && this.sub === 'ground' && this.v > 2) { this.sub = 'manual'; this.balance = 0; this.addTrick('Manual', 0); }
    else if (c === 'KeyC' && this.sub === 'manual') { this.sub = 'ground'; this.landT = 0.4; }
  }
  keyDown(c) { if (this.paused) return; this.keys.add(c); this.onKey(c); }
  keyUp(c) { this.keys.delete(c); if (c === 'Space') this.release(); if (c === 'KeyQ') this.grab(false); }
  // Skate-style flick-it events: crouch / ollie / kickflip / heelflip / shoveit / 360flip
  flickEvent(ev) {
    if (this.mode !== 'skate' || this.paused) return;
    const ground = this.sub === 'ground' || this.sub === 'manual';
    if (ev === 'crouch') { if (ground) { this.charging = true; this.charge = 0; } return; }
    if (ev === 'uncrouch') { this.charging = false; return; }
    const map = { kickflip: 'KeyJ', heelflip: 'KeyK', shoveit: 'KeyL', '360flip': 'KeyU' };
    if (ground) { this.charging = true; this.charge = Math.max(this.charge, 0.25); this.release(); if (map[ev]) { this.trick = { ...TRICKS[map[ev]], t: 0 }; this.addTrick(this.trick.name, this.trick.pts); } }
    else if (this.sub === 'grind' && ev === 'ollie') { this.leaveGrind(4.2); this.addTrick('Ollie out', 0); }
    else if (this.sub === 'air' && map[ev] && !this.trick) { this.trick = { ...TRICKS[map[ev]], t: 0 }; this.addTrick(this.trick.name, this.trick.pts); }
  }
  // grabs (gamepad triggers / Q): held in the air, scored on release by hang time
  grab(on, side = 'Indy') {
    if (on && this.mode === 'skate' && this.sub === 'air' && !this.trick && !this.grabbing) { this.grabbing = side; this.grabT = 0; }
    if (!on && this.grabbing) { const pts = Math.round(60 + this.grabT * 220); this.addTrick(`${this.grabbing} grab`, pts); this.grabbing = null; }
  }
  release() {
    if (this.mode === 'walk') { if (this.sub === 'air' && this.jumpHeld && this.vz > 1.5) this.vz *= 0.55; this.jumpHeld = false; return; }  // short hop on tap
    if (!this.charging) return; this.charging = false;
    if (this.sub === 'ground' || this.sub === 'manual') { this.vz = 3.7 + Math.pow(Math.min(1, this.charge / 0.38), 0.7) * 2.5; /* pop scales with crouch time, full at ~0.38 s */ this.sub = 'air'; this.charge = 0; this.addTrick('Ollie', 30); this.play('Jump_Loop', 0.08); }
  }
  addTrick(name, pts) { this.combo.push(name); this.comboPts += pts; this.comboMult += 1; this.landT = 0; this.stats.tricks++; }
  endCombo(clean) {
    if (!this.combo.length) return;
    if (clean) {
      const tot = Math.round(this.comboPts * Math.max(1, this.comboMult)); this.score += tot; this.stats.score = this.score;
      if (tot > this.stats.best) { this.stats.best = tot; this.stats.bestName = this.combo.slice(-4).join(' + '); }
      if (tot > 0) { this.say(`${this.combo.slice(-4).join(' + ')}`, 2.2); this.pop(`+${tot}`, 2.0); }
    }
    this.combo = []; this.comboPts = 0; this.comboMult = 0;
  }
  bail(why = 'BAIL!') {
    const sp = this.mode === 'skate' ? this.v : Math.hypot(this.hv.x, this.hv.y);
    this.sub = 'bail'; this.bailT = 1.7; this.trick = null; this.grind = null; this.pk = null; this.hang = null; this.combo = []; this.comboPts = 0; this.comboMult = 0; this.say(why, 1.5);
    this.bv = { x: Math.cos(this.yaw) * sp * 0.6, y: Math.sin(this.yaw) * sp * 0.6 }; this.v = 0; this.hv = { x: 0, y: 0 }; this.play('Death01', 0.14);
  }
  leaveGrind(vz) { this.lastLine = this.grind?.line; this.lastLineT = 0.6; this.grind = null; this.sub = 'air'; this.vz = vz; }

  // ---------------- parkour ----------------
  // Look at what's in front of the feet and pick vault / mantle / fence-hop / climb. auto=true -> only vault & mantle (walking into it).
  plan(auto) {
    const W = this.W, dx = Math.cos(this.yaw), dy = Math.sin(this.yaw);
    const h = W.col.probe(this.p.x, this.p.y, dx, dy, 0.95, this.z, PK.STEP);
    if (!h || !isFinite(h.item.zTop)) return null;
    const top = h.item.zTop, H = top - this.z; if (H <= PK.STEP || H > PK.CLIMB) return null;
    // face the obstacle squarely (use its normal) for a clean move
    const fx = -h.nx, fy = -h.ny, face = { x: h.x - fx * 0.32, y: h.y - fy * 0.32 };
    // 1) a walkable top just beyond the edge? -> stand on it
    const pt = { x: h.x + fx * 0.5, y: h.y + fy * 0.5 };
    const sTop = W.col.surfaceAt(pt.x, pt.y, top + 0.9, W.ground);
    if (!h.item.thin && sTop >= top - 0.3) {
      // headroom/free spot check: nothing taller than us sticking up on the landing
      const q = { x: pt.x, y: pt.y }; const blk = W.col.resolve(q, 0.25, sTop, PK.STEP); if (blk && Math.hypot(q.x - pt.x, q.y - pt.y) > 0.2) return null;
      const type = H < PK.VAULT ? 'stepup' : H <= PK.MANTLE ? 'mantle' : 'climb';
      if (auto && type === 'climb') return null;
      return { type, H, top, face, to: { x: pt.x, y: pt.y, z: sTop }, item: h.item, n: { x: h.nx, y: h.ny } };
    }
    // 2) thin obstacle (fence, wall, rail, barrier): go over it, land beyond
    if (H > PK.MANTLE + 0.25) return null;
    for (const d of [0.75, 1.0, 1.3]) {
      const q = { x: h.x + fx * d, y: h.y + fy * d };
      const zq = W.surface(q.x, q.y, top + 0.2); const qq = { ...q };
      const blk = W.col.resolve(qq, 0.3, zq, PK.STEP); if (blk) continue;
      const type = H < PK.VAULT ? 'vault' : 'hop';
      return { type, H, top, face, over: { x: h.x, y: h.y }, to: { x: q.x, y: q.y, z: zq }, item: h.item, n: { x: h.nx, y: h.ny } };
    }
    return null;
  }
  tryParkour(manual) {
    if (this.mode !== 'walk' || this.sub !== 'ground') return false;
    const pl = this.plan(!manual); if (!pl) return false;
    const run = Math.hypot(this.hv.x, this.hv.y);
    const dur = { stepup: 0.38, vault: run > 3 ? 0.5 : 0.62, mantle: 0.85, hop: 1.15, climb: 0.55 }[pl.type];
    this.pk = { ...pl, t: 0, dur, from: { x: this.p.x, y: this.p.y, z: this.z } };
    this.yaw = Math.atan2(-pl.n.y, -pl.n.x); this.sub = 'parkour'; this.hv = { x: 0, y: 0 };
    if (pl.type === 'vault' || pl.type === 'stepup') this.play('NinjaJump_Start', 0.06, 0.15);
    else if (pl.type === 'climb') this.play('Jump_Loop', 0.08);
    else this.play('ClimbUp_1m', 0.08);
    this.lastParkour = pl.type; this.stats.parkour++;
    const label = { stepup: 'Step up', vault: 'Vault', mantle: 'Mantle', hop: 'Fence hop', climb: 'Wall climb' }[pl.type];
    this.pop(label, 1.0);
    return true;
  }
  stepParkour(dt) {
    const k = this.pk; k.t += dt; const u = Math.min(1, k.t / k.dur), f = k.from, to = k.to, fc = k.face;
    const lerp = (a, b, t) => a + (b - a) * t;
    if (k.type === 'stepup' || k.type === 'vault') {
      // arc: up and over the top (+0.25 m clearance for vaults), land beyond
      const peak = k.top + (k.type === 'vault' ? 0.25 : 0.05);
      const e = ease(u); this.p.x = lerp(f.x, to.x, e); this.p.y = lerp(f.y, to.y, e);
      const up = Math.min(1, u / 0.45), dn = Math.max(0, (u - 0.45) / 0.55);
      this.z = u < 0.45 ? lerp(f.z, peak, Math.sin(up * Math.PI / 2)) : lerp(peak, to.z, dn * dn);
    } else if (k.type === 'mantle' || k.type === 'hop') {
      const rise = k.type === 'hop' ? 0.45 : 0.6;
      if (u < 0.12) { const e = u / 0.12; this.p.x = lerp(f.x, fc.x, e); this.p.y = lerp(f.y, fc.y, e); this.z = f.z; }
      else if (u < rise) { const e = ease((u - 0.12) / (rise - 0.12)); this.p.x = fc.x; this.p.y = fc.y; this.z = lerp(f.z, k.top + 0.05, e); if (this.cur !== this.actions.ClimbUp_1m) this.play('ClimbUp_1m', 0.05); }
      else if (k.type === 'mantle') { const e = ease((u - rise) / (1 - rise)); this.p.x = lerp(fc.x, to.x, e); this.p.y = lerp(fc.y, to.y, e); this.z = lerp(k.top + 0.05, to.z, e); }
      else { // hop: swing over the top, then drop down the far side
        const e = (u - rise) / (1 - rise), ov = k.over;
        if (e < 0.35) { const s = ease(e / 0.35); this.p.x = lerp(fc.x, ov.x, s); this.p.y = lerp(fc.y, ov.y, s); this.z = k.top + 0.15; if (this.cur !== this.actions.NinjaJump_Idle_Loop) this.play('NinjaJump_Idle_Loop', 0.1); }
        else { const s = (e - 0.35) / 0.65; this.p.x = lerp(ov.x, to.x, s); this.p.y = lerp(ov.y, to.y, s); this.z = lerp(k.top + 0.15, to.z, s * s); }
      }
    } else if (k.type === 'climb') {
      // run up the wall (two kicks) and catch the ledge: hands on the top edge
      if (u < 0.15) { const e = u / 0.15; this.p.x = lerp(f.x, fc.x, e); this.p.y = lerp(f.y, fc.y, e); this.z = f.z + 0.2 * e; }
      else { const e = ease((u - 0.15) / 0.85); this.p.x = fc.x; this.p.y = fc.y; this.z = lerp(f.z + 0.2, k.top - PK.HANG, e); }
      if (u >= 1) { this.startHang(k); return; }
    }
    if (u >= 1) {
      const t = k.type; this.pk = null; this.sub = 'ground'; this.z = to.z;
      if (t === 'vault' || t === 'hop') { this.play('NinjaJump_Land', 0.08, 0.35); this.landLock = 0.25; } else this.play('Idle_Loop', 0.15);
      // momentum out of a running vault
      if (t === 'vault') { const s = 3.2; this.hv = { x: Math.cos(this.yaw) * s, y: Math.sin(this.yaw) * s }; }
    }
  }
  startHang(k) {
    this.pk = null; this.sub = 'hang';
    const it = k.item; let tx = -k.n.y, ty = k.n.x;
    if (it.t === 0) { const L = Math.hypot(it.bx - it.ax, it.by - it.ay) || 1; tx = (it.bx - it.ax) / L; ty = (it.by - it.ay) / L; }
    this.hang = { item: it, top: k.top, n: k.n, tx, ty, to: k.to, t: 0 };
    this.z = k.top - PK.HANG; const a = this.play('ClimbUp_1m', 0.1); if (a) { a.time = 0.02; a.paused = true; }
    this.pop('Ledge hang  (A/D shimmy · W/Space up · S drop)', 1.8);
  }
  pullUp() {
    const h = this.hang; if (!h) return;
    // re-plan from the current hang spot so shimmy moves the landing too
    const pt = { x: this.p.x - h.n.x * 0.82, y: this.p.y - h.n.y * 0.82 };
    const sTop = this.W.col.surfaceAt(pt.x, pt.y, h.top + 0.9, this.W.ground);
    if (sTop < h.top - 0.35) { // nothing to stand on (thin wall): flip over and drop
      const q = { x: this.p.x - h.n.x * 1.2, y: this.p.y - h.n.y * 1.2 };
      this.pk = { type: 'hop', t: 0.45 * 1.15, dur: 1.15, top: h.top, from: { x: this.p.x, y: this.p.y, z: h.top - PK.HANG }, face: { x: this.p.x, y: this.p.y }, over: { x: this.p.x - h.n.x * 0.35, y: this.p.y - h.n.y * 0.35 }, to: { x: q.x, y: q.y, z: this.W.surface(q.x, q.y, h.top) }, n: h.n };
    } else {
      this.pk = { type: 'mantle', t: 0.12 * 0.9, dur: 0.9, top: h.top, from: { x: this.p.x, y: this.p.y, z: h.top - PK.HANG }, face: { x: this.p.x, y: this.p.y }, to: { x: pt.x, y: pt.y, z: sTop }, n: h.n };
    }
    this.hang = null; this.sub = 'parkour'; this.play('ClimbUp_1m', 0.05); this.pop('Pull up', 0.9);
  }
  dropHang() { const n = this.hang.n; this.p.x += n.x * 0.3; this.p.y += n.y * 0.3; this.hang = null; this.sub = 'air'; this.vz = 0; this.fallFrom = this.z; this.play('Jump_Loop', 0.1); }
  stepHang(dt, left, right, fwd) {
    const h = this.hang; h.t += dt;
    const s = (right - left) * 1.1 * dt;      // shimmy along the edge (camera-agnostic: relative to facing)
    if (s) {
      // facing is -n; "right" relative to facing is (n.y, -n.x)... keep it simple: project tangent to the right-hand side
      const rx = -h.n.y, ry = h.n.x, sgn = (rx * h.tx + ry * h.ty) >= 0 ? -1 : 1;
      const nx = this.p.x + h.tx * s * sgn, ny = this.p.y + h.ty * s * sgn;
      // stay on the same edge: check there is still wall in front at hand height
      const pr = this.W.col.probe(nx, ny, -h.n.x, -h.n.y, 0.6, h.top - 0.6, 0.1);
      if (pr && Math.abs(pr.item.zTop - h.top) < 0.5) { this.p.x = nx; this.p.y = ny; if (pr.item !== h.item) { h.item = pr.item; } const a = this.actions.ClimbUp_1m; if (a) a.time = 0.02 + Math.abs(Math.sin(h.t * 6)) * 0.06; }
    }
    if (fwd && h.t > 0.25) this.pullUp();
  }

  // ---------------- main update ----------------
  update(dt, camYaw) {
    const W = this.W, ax = this.axis;
    const fwd = Math.max(0, ax.y), back = Math.max(0, -ax.y), left = Math.max(0, -ax.x), right = Math.max(0, ax.x);
    if (this.msgT > 0) this.msgT -= dt; if (this.lastLineT > 0) this.lastLineT -= dt; if (this.landLock > 0) this.landLock -= dt;
    for (const p of this.pops) p.life -= dt; this.pops = this.pops.filter(p => p.life > 0);
    const x0 = this.p.x, y0 = this.p.y;
    if (this.sub === 'bail') {
      this.bailT -= dt; this.p.x += this.bv.x * dt; this.p.y += this.bv.y * dt; this.bv.x *= 0.92; this.bv.y *= 0.92; W.col.resolve(this.p, 0.35, this.z); this.z = W.surface(this.p.x, this.p.y, this.z + 0.4);
      if (this.bailT <= 0) { this.sub = 'ground'; this.play('Idle_Loop'); }
    } else if (this.mode === 'walk') this.updateFoot(dt, camYaw, fwd, back, left, right);
    else this.updateSkate(dt, fwd, back, left, right);
    this.speed = Math.hypot(this.p.x - x0, this.p.y - y0) / Math.max(dt, 1e-4);
    return this.sync(dt);
  }
  updateFoot(dt, camYaw, fwd, back, left, right) {
    const k = this.keys, W = this.W;
    if (this.sub === 'parkour') return this.stepParkour(dt);
    if (this.sub === 'hang') return this.stepHang(dt, left, right, fwd);
    const ix = right - left, iy = fwd - back, run = this.sprint;
    let tx = 0, ty = 0;
    if (ix || iy) { const a = camYaw + Math.atan2(-ix, iy); const sp = run ? 5.4 : 1.8; tx = Math.cos(a) * sp; ty = Math.sin(a) * sp; }
    const air = this.sub === 'air';
    const acc = air ? 6 : (this.landLock > 0 ? 4 : 18);                       // air control: steer, but less
    this.hv.x += (tx - this.hv.x) * Math.min(1, acc * dt); this.hv.y += (ty - this.hv.y) * Math.min(1, acc * dt);
    const sp = Math.hypot(this.hv.x, this.hv.y);
    if (sp > 0.2) { const target = Math.atan2(this.hv.y, this.hv.x); let d = target - this.yaw; d = Math.atan2(Math.sin(d), Math.cos(d)); this.yaw += d * Math.min(1, dt * (air ? 4 : 10)); }
    this.p.x += this.hv.x * dt; this.p.y += this.hv.y * dt;
    const hit = W.col.resolve(this.p, 0.35, this.z, PK.STEP);
    if (!air) {
      // auto vault/mantle when pushing into an obstacle for a moment
      if (hit && (ix || iy) && isFinite(hit.item?.zTop)) { this.pushT += dt; if (this.pushT > (run ? 0.08 : 0.25) && this.tryParkour(false)) { this.pushT = 0; return; } } else this.pushT = 0;
      const s = W.surface(this.p.x, this.p.y, this.z + 0.45);
      if (s < this.z - 0.45) { this.sub = 'air'; this.vz = 0; this.fallFrom = this.z; this.play('Jump_Loop', 0.15); }
      else { this.z += (s - this.z) * Math.min(1, dt * 20); if (Math.abs(s - this.z) < 0.02) this.z = s; this.fallFrom = this.z;
        if (this.landLock > 0) {} else if (sp > 0.3) this.play(run && sp > 3 ? 'Jog_Fwd_Loop' : 'Walk_Loop'); else this.play('Idle_Loop'); }
    } else {
      this.vz -= 14 * dt; this.z += this.vz * dt; this.fallFrom = Math.max(this.fallFrom ?? this.z, this.z);
      // catch a ledge while jumping/falling past it (Space held or moving into it)
      if (this.vz < 2 && (k.has('Space') || this.jumpHeld || fwd)) {
        const pl = this.plan(false);
        if (pl && (pl.type === 'mantle' || pl.type === 'stepup') && this.z > pl.top - PK.HANG - 0.3) { this.sub = 'ground'; this.tryParkour(true); return; }
        if (pl && pl.type === 'climb' && this.z > pl.top - PK.HANG - 0.4) { this.startHang({ ...pl, item: pl.item }); this.p.x = pl.face.x; this.p.y = pl.face.y; return; }
      }
      const s = W.surface(this.p.x, this.p.y, this.z + 0.05);
      if (this.z <= s) {
        const drop = (this.fallFrom ?? s) - s; this.z = s; this.vz = 0; this.sub = 'ground';
        if (drop > 6.5) { this.bail('Ouch! Too high'); return; }
        if (drop > 2.6) { this.play('Roll', 0.05); this.landLock = 0.55; this.pop('Roll', 0.8); } else { this.play('Jump_Land', 0.05); this.landLock = 0.18; }
      }
    }
  }
  updateSkate(dt, fwd, back, left, right) {
    const W = this.W, g = W.ground;
    const paved = W.paved(this.p.x, this.p.y) || this.onPlatform();
    if (this.sub === 'ground' || this.sub === 'manual') {
      if (this.charging) this.charge += dt;
      // carve with board inertia: yaw rate eases toward the input (~0.14 s), tighter at low speed, wider at speed; lean follows
      const want = (left - right) * 2.4 * (0.45 + 0.55 * Math.min(1, this.v / 5)) / (1 + Math.max(0, this.v - 6) * 0.06); this.yawRate = (this.yawRate || 0) + (want - (this.yawRate || 0)) * Math.min(1, dt / 0.14); this.yaw += this.yawRate * dt;
      this.lean = (this.lean || 0) + (-this.yawRate * Math.min(1, this.v / 6) * 0.1 - (this.lean || 0)) * Math.min(1, dt * 8);
      // push cycle: discrete kicks (~0.55 s) with an eased impulse instead of constant thrust; mass keeps the speed afterwards
      this.pushC = fwd && this.sub === 'ground' ? (this.pushC || 0) + dt : 0; const cof = this.coffeeT > 0 ? 1.15 : 1; if (fwd && this.sub === 'ground' && this.v < 8.8 * cof) { const ph = (this.pushC % 0.55) / 0.55; if (ph < 0.35) this.v += 7.2 * Math.sin(ph / 0.35 * Math.PI) * dt * (1 - this.v / 10); }
      if (back && this.sub === 'ground') this.v = Math.max(0, this.v - 7 * dt);
      this.v -= (paved ? 0.22 : 4.2) * dt;
      if (!this.onPlatform()) { const ahead = g.at(this.p.x + Math.cos(this.yaw), this.p.y + Math.sin(this.yaw)) - g.at(this.p.x, this.p.y); this.v -= 9.8 * ahead * 0.8 * dt; }
      this.v = Math.max(this.v, 0);
      if (this.sub === 'manual') {
        this.balance += (this.balance * 1.8 + (Math.random() - 0.5) * 1.2) * dt + (back - fwd) * 2.2 * dt; this.comboPts += 40 * dt;
        if (Math.abs(this.balance) > 1) return this.bail('Manual bail');
        if (this.v < 0.8) { this.sub = 'ground'; this.landT = 0.3; }
      }
      this.p.x += Math.cos(this.yaw) * this.v * dt; this.p.y += Math.sin(this.yaw) * this.v * dt;
      const n = W.col.resolve(this.p, 0.35, this.z, 0.2);
      if (n) { const dot = Math.cos(this.yaw) * n.x + Math.sin(this.yaw) * n.y; if (dot < -0.65 && this.v > 4.5) return this.bail('Slammed!'); this.v *= 1 + Math.min(0, dot) * 0.8; }
      const s = W.surface(this.p.x, this.p.y, this.z + 0.2);
      if (s < this.z - 0.35) { this.sub = 'air'; this.vz = 0; this.fallFrom = this.z; this.addTrick('Drop', 20); }   // rolled off a roof / ledge
      else this.z = s;
      if (this.sub === 'ground' && this.combo.length) { this.landT += dt; if (this.landT > 0.35) this.endCombo(true); }
      this.play(this.charging || this.sub === 'manual' ? 'Crouch_Idle_Loop' : 'Idle_Loop');
    } else if (this.sub === 'air') {
      this.yaw += (left - right) * 1.6 * dt;
      this.p.x += Math.cos(this.yaw) * this.v * dt; this.p.y += Math.sin(this.yaw) * this.v * dt;
      const n = W.col.resolve(this.p, 0.35, this.z, 0.1); if (n) this.v *= 0.6;
      this.vz -= 13 * dt; this.z += this.vz * dt; this.fallFrom = Math.max(this.fallFrom ?? this.z, this.z);
      if (this.trick) { this.trick.t += dt; if (this.trick.t >= this.trick.dur) this.trick = null; }
      if (this.grabbing) this.grabT += dt;
      if (this.vz < 1.5) { const gr = W.findGrind(this.p.x, this.p.y, this.z, this.yaw); if (gr && !(gr.line === this.lastLine && this.lastLineT > 0)) return this.startGrind(gr); }
      const s = W.surface(this.p.x, this.p.y, this.z + 0.05);
      if (this.z <= s) {
        const drop = (this.fallFrom ?? s) - s; this.z = s;
        if (this.trick) return this.bail('Over-rotated! BAIL');
        if (this.grabbing) { if (this.grabT < 0.25) return this.bail('Still grabbing! BAIL'); this.grab(false); }
        if (drop > 4.0) return this.bail('Too big! BAIL');
        this.vz = 0; this.sub = 'ground'; this.landT = 0; this.v *= drop > 1.5 ? 0.9 : 0.97; this.landSquash = Math.min(1, 0.4 + drop * 0.25); this.play('Idle_Loop', 0.12);
        if (this.keys.has('KeyC')) { this.sub = 'manual'; this.balance = 0; this.addTrick('Manual', 0); }
      }
    } else if (this.sub === 'grind') {
      const G = this.grind; this.balance += (this.balance * 1.6 + (Math.random() - 0.5) * 1.4) * dt + (right - left) * 2.4 * dt;
      if (Math.abs(this.balance) > 1) return this.bail('Grind bail');
      this.v = Math.max(2.5, this.v - 0.6 * dt); this.comboPts += 60 * dt;
      G.s += G.dir * this.v * dt;
      const pos = W.grindPos(G); if (!pos) return this.leaveGrind(1.0);
      this.p.x = pos.x; this.p.y = pos.y; this.z = pos.z; this.yaw = pos.yaw + (G.dir < 0 ? Math.PI : 0); this.fallFrom = this.z;
      if (this.snapFrom && this.snapT < 0.1) { this.snapT += dt; const e = Math.min(1, this.snapT / 0.1), k = e * e * (3 - 2 * e), F = this.snapFrom; this.p.x = F.x + (this.p.x - F.x) * k; this.p.y = F.y + (this.p.y - F.y) * k; this.z = F.z + (this.z - F.z) * k; }
      this.play('Crouch_Idle_Loop');
    }
  }
  onPlatform() { return this.z > this.W.ground.at(this.p.x, this.p.y) + 0.3; }
  startGrind(gr) {
    this.snapFrom = { x: this.p.x, y: this.p.y, z: this.z, yaw: this.yaw }; this.snapT = 0;   // ease onto the line instead of popping
    this.grind = gr; this.sub = 'grind'; this.vz = 0; this.balance = 0; this.trick = null; this.v = Math.max(this.v, 3);
    const nm = this.keys.has('KeyK') ? 'Boardslide' : this.keys.has('KeyJ') ? 'Nosegrind' : this.keys.has('KeyL') ? 'Crooked' : '50-50';
    const spot = gr.kind === 'curb' ? 'curb' : gr.kind === 'rail' ? 'rail' : gr.kind === 'bench' ? 'bench' : 'ledge';
    this.addTrick(`${nm} (${spot})`, 120);
  }
  sync(dt) {
    this.mixer.update(dt);
    const skate = this.mode === 'skate' && this.sub !== 'bail';
    this.obj.position.copy(V(this.p.x, this.p.y, this.z + (skate ? 0.11 : 0)));
    const face = -this.yaw + Math.PI / 2 + (skate ? -Math.PI / 2 : 0);   // sideways stance on the board
    this.obj.rotation.order = 'YXZ'; this.obj.rotation.set(0, face, 0); if (skate) { this.obj.rotation.x = (this.lean || 0); this.landSquash = Math.max(0, (this.landSquash || 0) - dt * 4); this.obj.position.y -= (this.landSquash || 0) * 0.08; }
    this.board.visible = this.mode === 'skate';
    this.backBoard.visible = this.mode === 'walk' && this.hasBoard();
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
