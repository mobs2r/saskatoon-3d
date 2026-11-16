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

// Popsicle deck (8.0" x 31.5"): rounded nose/tail, upturned kicktails, slight concave, 12 mm 7-ply edge, grip on top, graphic
// underneath; trucks (baseplate, kingpin + bushings, hanger, axle) and four cylindrical urethane wheels. Long axis = local z
// (+z = nose), top = +y, ground contact at y = 0. The same model is ridden and carried on the back.
export function makeBoard(T) {
  const g = new THREE.Group(); g.name = 'skateboard';
  const tex = (w, h, draw) => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; };
  const grip = tex(64, 256, (x, w, h) => { x.fillStyle = '#1c1c1e'; x.fillRect(0, 0, w, h); for (let i = 0; i < 2600; i++) { const v = Math.random(); x.fillStyle = v < 0.5 ? 'rgba(255,255,255,0.10)' : 'rgba(0,0,0,0.35)'; x.fillRect(Math.random() * w, Math.random() * h, 1, 1); }
    x.fillStyle = 'rgba(160,140,110,0.18)'; for (let i = 0; i < 9; i++) x.fillRect(Math.random() * w, h * 0.3 + Math.random() * h * 0.4, 6 + Math.random() * 10, 3); });
  const graphic = tex(64, 256, (x, w, h) => { const gr = x.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#c8301e'); gr.addColorStop(0.5, '#e8d8b0'); gr.addColorStop(1, '#1e2a48'); x.fillStyle = gr; x.fillRect(0, 0, w, h);
    x.fillStyle = '#141414'; for (let i = 0; i < 7; i++) x.fillRect(0, 60 + i * 20, w, 6); x.save(); x.translate(w / 2, h / 2); x.rotate(-Math.PI / 2); x.fillStyle = '#f4eee0'; x.font = 'bold 26px sans-serif'; x.textAlign = 'center'; x.fillText('FOGLINE', 0, 9); x.restore();
    x.fillStyle = 'rgba(0,0,0,0.25)'; for (let i = 0; i < 30; i++) x.fillRect(Math.random() * w, Math.random() < 0.5 ? Math.random() * 30 : h - Math.random() * 30, 2 + Math.random() * 8, 1); });
  const ply = tex(8, 16, (x, w, h) => { for (let i = 0; i < 7; i++) { x.fillStyle = i % 2 ? '#d8c09a' : (i === 3 ? '#2a5a9a' : '#c6aa80'); x.fillRect(0, i * h / 7, w, h / 7 + 1); } });
  const gripM = psxMaterial({ map: grip }), deckMat = psxMaterial({ map: graphic, tint: 0xffffff }), plyM = psxMaterial({ map: ply }), metal = psxMaterial({ tint: 0xb8bcc0 }), dark = psxMaterial({ tint: 0x3a3c40 }), wheelM = psxMaterial({ tint: 0xf0ead8 }), bush = psxMaterial({ tint: 0xd8a020 });
  const L = 0.80, HW = 0.1016, NOSE = 0.105, KICK = 0.27, T0 = 0.012, Y0 = 0.084;   // half-length 0.40, half-width 4", deck bottom at 8.4 cm
  const half = (z) => { const a = Math.abs(z), f = a - (L / 2 - NOSE); return f <= 0 ? HW : HW * Math.sqrt(Math.max(0, 1 - Math.pow(f / NOSE, 2))); };
  const lift = (z) => { const a = Math.abs(z); return a <= KICK ? 0 : Math.pow(a - KICK, 1.15) * Math.tan(0.36) * 1.25; };   // kicktails ~20°
  const NZ = 40, NX = 8, top = [], bot = [], edge = [], tu = [], bu = [], eu = [];
  const P = (i, j, up) => { const z = -L / 2 + L * i / NZ, w = half(z), x = -w + 2 * w * j / NX, conc = 0.005 * Math.pow(x / HW, 2) * (Math.abs(z) < KICK ? 1 : 0.4); return [x, Y0 + lift(z) + conc + (up ? T0 : 0), z]; };
  for (let i = 0; i < NZ; i++) for (let j = 0; j < NX; j++) {
    const a = P(i, j, 1), b = P(i + 1, j, 1), c = P(i + 1, j + 1, 1), d = P(i, j + 1, 1), uv = (ii, jj) => [jj / NX, ii / NZ];
    top.push(...a, ...c, ...b, ...a, ...d, ...c); tu.push(...uv(i, j), ...uv(i + 1, j + 1), ...uv(i + 1, j), ...uv(i, j), ...uv(i, j + 1), ...uv(i + 1, j + 1));
    const A = P(i, j, 0), B = P(i + 1, j, 0), C = P(i + 1, j + 1, 0), D = P(i, j + 1, 0);
    bot.push(...A, ...B, ...C, ...A, ...C, ...D); bu.push(...uv(i, j), ...uv(i + 1, j), ...uv(i + 1, j + 1), ...uv(i, j), ...uv(i + 1, j + 1), ...uv(i, j + 1));
  }
  for (let i = 0; i < NZ; i++) for (const j of [0, NX]) { const a = P(i, j, 0), b = P(i + 1, j, 0), c = P(i + 1, j, 1), d = P(i, j, 1); if (j === 0) edge.push(...a, ...b, ...c, ...a, ...c, ...d); else edge.push(...a, ...c, ...b, ...a, ...d, ...c); for (let k = 0; k < 6; k++) eu.push(i / 4, [0, 0, 1, 0, 1, 1][k]); }
  for (const i of [0, NZ]) for (let j = 0; j < NX; j++) { const a = P(i, j, 0), b = P(i, j + 1, 0), c = P(i, j + 1, 1), d = P(i, j, 1); if (i === 0) edge.push(...a, ...c, ...b, ...a, ...d, ...c); else edge.push(...a, ...b, ...c, ...a, ...c, ...d); for (let k = 0; k < 6; k++) eu.push(j / 4, [0, 0, 1, 0, 1, 1][k]); }
  const mk = (pos, uv, m) => { const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); geo.computeVertexNormals(); const me = new THREE.Mesh(geo, m); g.add(me); return me; };
  mk(top, tu, gripM); mk(bot, bu, deckMat); mk(edge, eu, plyM); g.userData.deckMat = deckMat;
  // trucks: wheelbase 14" (bolt centres ±0.18), hanger 7.6", axle 8"
  const box = (w, h, d, m, x, y, z, rx = 0) => { const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); b.position.set(x, y, z); b.rotation.x = rx; g.add(b); return b; };
  const cyl = (r, h, m, x, y, z, seg = 10) => { const c = new THREE.Mesh(new THREE.CylinderGeometry(r, r, h, seg).rotateZ(Math.PI / 2), m); c.position.set(x, y, z); g.add(c); return c; };
  for (const s of [-1, 1]) { const z = s * 0.18;
    box(0.056, 0.008, 0.075, metal, 0, Y0 - 0.004, z); for (const bx of [-0.02, 0.02]) for (const bz of [-0.026, 0.026]) { const n = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.004, 0.006, 6), dark); n.position.set(bx, Y0 + T0 + 0.002, z + bz); g.add(n); }   // baseplate + bolt heads in the grip
    box(0.03, 0.03, 0.022, metal, 0, Y0 - 0.02, z - s * 0.018, s * 0.5);                        // pivot cup / kingpin block (angled)
    const b1 = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.011, 0.018, 8), bush); b1.position.set(0, Y0 - 0.022, z + s * 0.008); g.add(b1);   // bushing
    const hg = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.022, 0.15, 8).rotateZ(Math.PI / 2), metal); hg.position.set(0, 0.034, z); g.add(hg);          // hanger
    box(0.03, 0.022, 0.026, metal, 0, 0.046, z);                                                                                 // hanger yoke
    cyl(0.0042, 0.205, metal, 0, 0.027, z, 6);                                                                                   // axle
    for (const x of [-0.088, 0.088]) { cyl(0.027, 0.032, wheelM, x, 0.027, z, 14); cyl(0.012, 0.034, dark, x, 0.027, z, 8); cyl(0.005, 0.036, metal, x + Math.sign(x) * 0.0, 0.027, z, 6); }   // wheel + bearing + nut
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
  // carried on the BACK: spine_03 local +Z is the chest side, so the board sits at -Z with its grip facing out (board +y -> -Z),
  // nose up (board +z -> spine +Y), trucks against the backpack area, tilted ~20° diagonal across the back (roll about the spine Z axis).
  placeBackBoard(o = this.backOff || [0.02, -0.12, -0.15, -Math.PI / 2, 0, 0.36]) { // offset in metres, in spine_03 local axes
    const b = this.backBoard, k = b.userData.k || 1; b.position.set(o[0] * k, o[1] * k, o[2] * k); b.rotation.order = 'ZXY'; b.rotation.set(o[3], o[4], o[5]);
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
    window.__slotFlash?.(this);
  }
  // explicit slot select (1/2 keys, D-pad): no-op if already active
  selectSlot(slot) { if (this.activeSlot === slot) { window.__slotFlash?.(this); return; } this.swapSlots(); }
  onKey(c) {
    if (c === 'KeyE' && ['ground', 'manual'].includes(this.sub)) {
      if (this.mode === 'walk') { if (!this.hasBoard()) { this.pop('No board in either slot (Tab)'); return; } this.mode = 'skate'; this.sub = 'ground'; this.v = Math.hypot(this.hv.x, this.hv.y); }
      else { this.mode = 'walk'; this.sub = 'ground'; this.hv = { x: Math.cos(this.yaw) * Math.min(this.v, 2), y: Math.sin(this.yaw) * Math.min(this.v, 2) }; this.v = 0; this.endCombo(true); }
      return;
    }
    if (c === 'KeyR' && !this.driving) { this.swapSlots(); return; }
    if ((c === 'Digit1' || c === 'Digit2') && !this.driving) { this.selectSlot(c === 'Digit1' ? 'primary' : 'secondary'); return; }
    if (this.mode === 'walk') {
      if (c === 'Space') {
        if (this.sub === 'hang') { this.pullUp(); return; }
        if (this.sub === 'ground') { if (!this.tryParkour(true)) { this.vz = 4.9 * (0.8 + 0.2 * (this.loadMul ?? 1)); this.sub = 'air'; this.jumpHeld = true; this.play('Jump_Start', 0.08); } }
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
    if (this.sub === 'ground' || this.sub === 'manual') { this.vz = (4.0 + Math.pow(Math.min(1, this.charge / 0.3), 0.7) * 2.6) * (0.75 + 0.25 * (this.loadMul ?? 1)); /* pop scales with crouch time, full at ~0.38 s */ this.sub = 'air'; this.charge = 0; this.addTrick('Ollie', 30); this.play('Jump_Loop', 0.08); }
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
    this.sub = 'bail'; this.wasAir = false; this.slide = false; this.bailT = 1.7; this.trick = null; this.grind = null; this.pk = null; this.hang = null; this.combo = []; this.comboPts = 0; this.comboMult = 0; this.say(why, 1.5);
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
    // stamina: sprinting drains it (faster when heavy), walking/standing refills; empty = no sprint until it recovers to 25%
    const lm = this.loadMul ?? 1; this.stam ??= 1; if (run && (ix || iy) && !this.winded) { this.stam -= dt * (0.09 + (1 - lm) * 0.35); if (this.stam <= 0) { this.stam = 0; this.winded = true; this.pop?.('Winded — too heavy to keep sprinting', 1.2); } } else { this.stam = Math.min(1, this.stam + dt * 0.12); if (this.winded && this.stam > 0.25) this.winded = false; }
    if (ix || iy) { const a = camYaw + Math.atan2(-ix, iy); const sp = (run && !this.winded ? 5.4 : 1.8) * lm; tx = Math.cos(a) * sp; ty = Math.sin(a) * sp; }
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
      this.wasAir = false;
      const vv = Math.max(0, this.v), steer = left - right;
      // carve: turn radius grows with speed (R = 1.4 + 0.42 v), pivot-turn at a crawl; board inertia eases the yaw rate (~0.12 s)
      const want = steer * (vv < 0.6 ? 2.2 : Math.min(3.3, vv / (1.15 + 0.34 * vv)))   /* SKATE-TIGHT tune (slice step 4): tighter radius, faster pivot */ * (this.sub === 'manual' ? 0.6 : 1) * (this.slide ? 0.3 : 1);
      this.yawRate = (this.yawRate || 0) + (want - (this.yawRate || 0)) * Math.min(1, dt / 0.07); this.yaw += this.yawRate * dt;
      // lean from lateral acceleration (v * yaw rate), clamped
      const lat = Math.max(-0.38, Math.min(0.38, -vv * this.yawRate / 9.8 * 0.6)); this.lean = (this.lean || 0) + (lat - (this.lean || 0)) * Math.min(1, dt * 13);
      this.v -= Math.abs(this.yawRate) * vv * 0.03 * dt;                                     // carving scrubs a little speed
      // push: gradual kick curve (0.6 s cycle, first kick from rest is stronger), fades out toward top push speed
      const cof = this.coffeeT > 0 ? 1.15 : 1;
      if (fwd && this.sub === 'ground' && !this.slide) { this.pushC = (this.pushC || 0) + dt; const ph = (this.pushC % 0.5) / 0.5; if (ph < 0.42) this.v += (vv < 1.2 ? 11.5 : 8.2) * (this.loadMul ?? 1) * Math.sin(ph / 0.42 * Math.PI) * dt * Math.max(0, 1 - vv / (9.8 * cof)); }
      else this.pushC = 0;
      // brake: foot-drag below ~3 m/s, POWERSLIDE above (board kicks sideways, hard decel, scores)
      if (back && this.sub === 'ground') { if (vv > 3.2 || this.slide) { if (!this.slide) { this.slide = true; this.addTrick('Powerslide', 40); } this.v -= 8.5 * dt; } else this.v -= 4.5 * dt; }
      if (this.slide && (!back || this.v < 1.0)) this.slide = false;
      // rolling resistance (urethane on asphalt; grass/dirt bogs down) + air drag
      this.v -= ((paved ? 0.16 : 3.6) + 0.011 * vv * vv) * dt;
      // slope gravity along the heading, sampled on the real surface (roads, decks, ramps, terrain): downhill speeds up
      { const fx = Math.cos(this.yaw) * 0.7, fy = Math.sin(this.yaw) * 0.7, zq = this.z + 0.5; const za = W.surface(this.p.x + fx, this.p.y + fy, zq), zb = W.surface(this.p.x - fx, this.p.y - fy, zq), gr = (za - zb) / 1.4; if (Math.abs(gr) < 0.3) this.v -= 9.8 * gr * 0.92 * dt; }
      this.v = Math.max(this.v, 0);
      if (this.sub === 'manual') {
        this.balance += (this.balance * 1.8 + (Math.random() - 0.5) * 1.2) * dt + (back - fwd) * 2.2 * dt; this.comboPts += 40 * dt;
        if (Math.abs(this.balance) > 1) return this.bail('Manual bail');
        if (this.v < 0.8) { this.sub = 'ground'; this.landT = 0.3; }
      }
      this.p.x += Math.cos(this.yaw) * this.v * dt; this.p.y += Math.sin(this.yaw) * this.v * dt;
      const n = W.col.resolve(this.p, 0.35, this.z, 0.2);
      if (n) { const dot = Math.cos(this.yaw) * n.x + Math.sin(this.yaw) * n.y; if (dot < -0.65 && this.v > 4.5) return this.bail('Slammed!'); this.v *= 1 + Math.min(0, dot) * 0.8;
        if (dot > -0.65) { const tx = -n.y, ty = n.x, along = Math.cos(this.yaw) * tx + Math.sin(this.yaw) * ty, ta = Math.atan2(ty * Math.sign(along || 1), tx * Math.sign(along || 1)); let d = ta - this.yaw; d = Math.atan2(Math.sin(d), Math.cos(d)); this.yaw += d * Math.min(1, dt * 6); } }   // glance off walls instead of sticking
      // surface follow: ease up kerbs/road edges instead of snapping (no jitter), small drops eased, real drops go airborne
      const s = W.surface(this.p.x, this.p.y, this.z + 0.25);
      if (s < this.z - 0.35) { this.sub = 'air'; this.vz = 0; this.fallFrom = this.z; this.addTrick('Drop', 20); }   // rolled off a roof / ledge
      else { const d = s - this.z; if (Math.abs(d) < 0.015) this.z = s; else this.z += d * Math.min(1, dt * (d > 0 ? 30 : 22)); }
      if (this.sub === 'ground' && this.combo.length) { this.landT += dt; if (this.landT > 0.35) this.endCombo(true); }
      this.play(this.charging || this.sub === 'manual' || this.slide ? 'Crouch_Idle_Loop' : 'Idle_Loop');
    } else if (this.sub === 'air') {
      // momentum keeps its takeoff heading (vh); A/D spins the board/body (in-air rotation) with a little air control
      if (!this.wasAir) { this.wasAir = true; this.vh = this.yaw; this.spin = 0; this.slide = false; }
      const st = left - right; this.yaw += st * 7.2 * dt; this.spin += st * 7.2 * dt; this.vh += st * 0.5 * dt; this.yawRate = 0;
      this.p.x += Math.cos(this.vh) * this.v * dt; this.p.y += Math.sin(this.vh) * this.v * dt;
      const n = W.col.resolve(this.p, 0.35, this.z, 0.1); if (n) this.v *= 0.6;
      this.vz -= (this.vz > 0 ? 15 : 18) * dt; this.z += this.vz * dt; this.fallFrom = Math.max(this.fallFrom ?? this.z, this.z);   // snappier arc: quick pop, faster fall
      if (this.trick) { this.trick.t += dt; if (this.trick.t >= this.trick.dur) this.trick = null; }
      if (this.grabbing) this.grabT += dt;
      if (this.vz < 1.5) { const gr = W.findGrind(this.p.x, this.p.y, this.z, this.yaw); if (gr && !(gr.line === this.lastLine && this.lastLineT > 0)) { this.wasAir = false; return this.startGrind(gr); } }
      const s = W.surface(this.p.x, this.p.y, this.z + 0.05);
      if (this.z <= s) {
        const drop = (this.fallFrom ?? s) - s; this.z = s; this.wasAir = false;
        if (this.trick) return this.bail('Over-rotated! BAIL');
        if (this.grabbing) { if (this.grabT < 0.25) return this.bail('Still grabbing! BAIL'); this.grab(false); }
        if (drop > 4.0) return this.bail('Too big! BAIL');
        const halves = Math.round(Math.abs(this.spin) / Math.PI); if (halves >= 1) this.addTrick(`${halves * 180}`, halves * 90);
        // landing alignment: board vs travel direction (fakie counts as a revert), sketchy within ~50°, bail beyond
        const wrap = a => Math.atan2(Math.sin(a), Math.cos(a)), dA = Math.abs(wrap(this.yaw - this.vh)), dF = Math.abs(wrap(this.yaw - this.vh - Math.PI)), off = Math.min(dA, dF);
        if (off > 0.85 && this.v > 1.5) return this.bail('Landed sideways! BAIL');
        if (dF < dA && halves >= 1) this.addTrick('Revert', 50);
        this.yaw = this.vh; if (off > 0.5) { this.v *= 0.55; this.pop('Sketchy', 0.9); }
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
    const face = -this.yaw + Math.PI / 2 + (skate ? -Math.PI / 2 + (this.slideVis || 0) : 0);   // sideways stance on the board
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
        this.slideVis = (this.slideVis || 0) + ((this.slide ? 1.3 : 0) - (this.slideVis || 0)) * Math.min(1, dt * 10); this.board.rotation.set(0, 0, 0); this.board.rotateY(-this.yaw + Math.PI / 2 + yawx + this.slideVis); this.board.rotateX(-manualTilt); this.board.rotateZ(roll);
      }
    }
  }
}
