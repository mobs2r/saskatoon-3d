// Third-person player: low-poly skater. On foot (walk/run/jump + Skate-style off-board parkour: vault, mantle, fence-hop,
// wall-climb to ledge hang + shimmy + pull-up, board carried on the back) and on the board (push/carve/ollie/flips/grinds/manuals).
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { psxMaterial } from './psx.js';
import { V } from './world.js';

// Trick set (cheapskate-style controller, our own implementation). Button + most recent direction within 150 ms picks the trick;
// no direction repeats the last one. L/R are mirrored when riding switch. Flip/grab windows 300 ms: landing before 2/3 of it = bail.
const FLIPS = { L: 'Kickflip', R: 'Heelflip', U: 'Tre Flip', D: 'Pop Shove-it', UL: 'Hardflip', UR: 'Inward Heelflip', DL: 'Varial Kickflip', DR: 'Varial Heelflip' };
const FLIPV = { Kickflip: [1, 0, 100], Heelflip: [-1, 0, 100], 'Tre Flip': [1, 1, 250], 'Pop Shove-it': [0, 0.5, 80], Hardflip: [1, -0.5, 180], 'Inward Heelflip': [-1, 0.5, 180], 'Varial Kickflip': [1, 0.5, 150], 'Varial Heelflip': [-1, -0.5, 150], '360 Flip': [1, 1, 250] };
const GRABS = { L: 'Melon', R: 'Indy', U: 'Nosegrab', D: 'Tailgrab', UL: 'Japan', UR: 'Madonna', DL: 'Stalefish', DR: 'Benihana' };
const GRABP = { Melon: 80, Indy: 80, Nosegrab: 80, Tailgrab: 80, Japan: 120, Madonna: 150, Stalefish: 120, Benihana: 150 };
const GRINDS = { N: '50-50', U: 'Nosegrind', D: '5-0', L: 'Noseslide', R: 'Tailslide', DL: 'Feeble', UL: 'Crooked', DR: 'Smith', UR: 'Overcrook' };
const MIRROR = { L: 'R', R: 'L', UL: 'UR', UR: 'UL', DL: 'DR', DR: 'DL', U: 'U', D: 'D' };
// controller values (see r4notes/cheapskate.md)
export const SK = { PUSH: 2.5, PUSH_MS: 425, PUSH_CAP: 7.0, CRUISE: 6.0, DOWNHILL_MAX: 7.5, FRICTION: 0.75, BOOST_FRIC: 0.1, MANUAL_FRIC: 0.25, BRAKE: 5,
  TURN_MAX: 4, TURN_K: 9.25, TURN_V: 0.7, AIR_STRAFE: 3, AIR_TURN: 0.3, IN_RAMP: 2, POP: 12, G: 9.81 * 5.3, SPIN: 500 * Math.PI / 180, REVERT: 700 * Math.PI / 180,
  WIN: 150, TRICK_MS: 300, LAND_OK: 0.666, LATE_JUMP: 200, SNAP: 0.9, BAL_V: 20, BAL_A: 7, BAL_K: 2.0 };
// parkour height bands (metres above the feet)
export const PK = { STEP: 0.35, VAULT: 1.25, MANTLE: 2.2, CLIMB: 3.3, HANG: 1.85 };

export async function loadPlayer(T) {
  const gl = new GLTFLoader();
  const [ch, ual, ual2] = await Promise.all([gl.loadAsync('models/player.glb'), gl.loadAsync('models/ual1.glb'), gl.loadAsync('models/ual2.glb')]);
  const root = ch.scene; const mat = psxMaterial({ map: T.fabric, vertexColors: true, skinSafe: true });
  root.traverse(o => { if (o.isSkinnedMesh || o.isMesh) { o.material = mat; o.frustumCulled = false; } });
  const keep = ['Idle_Loop', 'Walk_Loop', 'Jog_Fwd_Loop', 'Sprint_Loop', 'Crouch_Idle_Loop', 'Jump_Loop', 'Jump_Start', 'Jump_Land', 'Death01', 'Roll',
    'ClimbUp_1m', 'NinjaJump_Start', 'NinjaJump_Idle_Loop', 'NinjaJump_Land', 'Idle_Rail_Loop',
    // m27 (t424u Rockstar / Dead Rising pass): reactions, contextual one-shots, idle variety, the dead's own shamble, ambient activities
    'Hit_Chest', 'Hit_Head', 'Hit_Knockback', 'LayToIdle', 'PickUp_Table', 'OverhandThrow', 'Walk_Carry_Loop', 'Interact', 'Consume', 'Idle_TalkingPhone_Loop', 'Idle_FoldArms_Loop',
    'Idle_Torch_Loop', 'Idle_Talking_Loop', 'Idle_No_Loop', 'Sitting_Idle_Loop', 'Zombie_Idle_Loop', 'Zombie_Walk_Fwd_Loop', 'Zombie_Scratch', 'Push_Loop', 'Yes', 'Swim_Fwd_Loop', 'Swim_Idle_Loop'];   // m60: swimming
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
    for (const n of ['Jump_Start', 'Jump_Land', 'Death01', 'ClimbUp_1m', 'NinjaJump_Start', 'NinjaJump_Land', 'Roll', 'Hit_Chest', 'Hit_Head', 'Hit_Knockback', 'LayToIdle', 'PickUp_Table', 'OverhandThrow', 'Interact', 'Consume', 'Zombie_Scratch', 'Yes']) if (this.actions[n]) { this.actions[n].setLoop(THREE.LoopOnce); this.actions[n].clampWhenFinished = true; }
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
    this.tms = 0; this.dirT = {}; this.pressT = { flip: -1e9, grab: -1e9, grind: -1e9, up: -1e9, down: -1e9 }; this.lastFlip = 'Kickflip'; this.lastGrab = 'Melon'; this.switch = false; this.inL = 0; this.inR = 0; this.pushEnd = 0; this.revT = 0;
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
  pop(t, d = 1.6) { const q = this.pops.find(q => q.t === t); if (q) { q.life = q.max = Math.max(q.life, d); return; } this.pops.push({ t, life: d, max: d }); if (this.pops.length > 4) this.pops.shift(); }   // DR: same text refreshes instead of stacking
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
    if (this.grabbed) { this.mash = (this.mash || 0) + 1; return; }   // m27 grab: every press is a shake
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
      // M9d CoD movement (first person): C = crouch toggle, C while sprinting = slide; jumping out of a slide carries the speed
      if (c === 'KeyC' && this.fpMode && this.sub === 'ground') { const sp = Math.hypot(this.hv.x, this.hv.y); if (this.sprint && sp > 4.5 && !(this.fpSlideCD > 0)) { const k = 8.2 / sp; this.fpSlideV = { x: this.hv.x * k, y: this.hv.y * k }; this.fpSlide = 0.75; this.fpCrouch = false; window.__sfxSlide?.(); } else this.fpCrouch = !this.fpCrouch; }
      if (c === 'Space' && this.fpSlide > 0) { this.fpSlide = 0; this.fpSlideCD = 0.4; }
      return;
    }
    if (c === 'Space' && (this.sub === 'ground' || this.sub === 'manual')) { this.charging = true; this.charge = 0; }
    if (c === 'Space' && this.sub === 'air' && this.tms - (this.offEdgeT ?? -1e9) < SK.LATE_JUMP && this.vz <= 0) { this.vz = SK.POP * (0.75 + 0.25 * (this.loadMul ?? 1)); this.addTrick('Ollie', 30); this.offEdgeT = -1e9; }   // late ollie off an edge
    if (c === 'Space' && this.sub === 'grind') { this.leaveGrind(SK.POP * 0.8); this.addTrick('Ollie out', 0); }
    if (c === 'KeyJ') this.pressT.flip = this.tms;
    if (c === 'KeyK' || c === 'KeyQg') this.pressT.grab = this.tms;
    if (c === 'KeyL') this.pressT.grind = this.tms;
    if ((c === 'KeyQ' || c === 'Revert') && (this.sub === 'ground' || this.sub === 'manual') && this.v > 0.8 && !this.revT) { this.revT = 1e-4; this.revDir = c === 'KeyQ' ? 1 : -1; }
    if (c === 'KeyC' && this.sub === 'ground' && this.v > 1) this.startManual('Manual');
    else if (c === 'KeyC' && this.sub === 'manual') { this.sub = 'ground'; this.landT = 0.4; }
  }
  startManual(name) { this.sub = 'manual'; this.manualName = name; this.balance = 0; this.balV = SK.BAL_V; this.balA = SK.BAL_A; this.balDir = Math.random() < 0.5 ? 1 : -1; this.addTrick(name, 0); }
  // direction bookkeeping (8-way, ms timestamps while held), board-relative; mirrored when switch
  trackDirs(fwd, back, left, right) {
    const u = fwd > 0.5, d = back > 0.5, l = left > 0.5, r = right > 0.5, T = this.dirT, t = this.tms;
    if (u && !l && !r) T.U = t; if (d && !l && !r) T.D = t; if (l && !u && !d) T.L = t; if (r && !u && !d) T.R = t;
    if (l && u) T.UL = t; if (l && d) T.DL = t; if (r && u) T.UR = t; if (r && d) T.DR = t;
    if (u && !this._u) this.pressT.up = t; if (d && !this._d) this.pressT.down = t; this._u = u; this._d = d;
  }
  pickDir() { let best = null, bt = SK.WIN; for (const k of ['L', 'R', 'U', 'D', 'UL', 'UR', 'DL', 'DR']) { const dt = this.tms - (this.dirT[k] ?? -1e9); if (dt < bt) { bt = dt; best = k; } } return best && this.switch ? MIRROR[best] : best; }
  startFlip(name) { const v = FLIPV[name] || FLIPV.Kickflip; this.trick = { name, roll: v[0], yaw: v[1], pts: v[2], dur: SK.TRICK_MS / 1000, t: 0 }; this.addTrick((this.switch ? 'Switch ' : '') + name, v[2]); }
  startGrab(name) { this.grabbing = name; this.grabT = 0; this.trick = null; }
  keyDown(c) { if (this.paused) return; this.keys.add(c); this.onKey(c); }
  keyUp(c) { this.keys.delete(c); if (c === 'Space') this.release(); if (c === 'KeyK') this.grabHeld = false; }
  // Skate-style flick-it events: crouch / ollie / kickflip / heelflip / shoveit / 360flip
  flickEvent(ev) {
    if (this.mode !== 'skate' || this.paused) return;
    const ground = this.sub === 'ground' || this.sub === 'manual';
    if (ev === 'crouch') { if (ground) { this.charging = true; this.charge = 0; } return; }
    if (ev === 'uncrouch') { this.charging = false; return; }
    const map = { kickflip: 'Kickflip', heelflip: 'Heelflip', shoveit: 'Pop Shove-it', '360flip': 'Tre Flip' };
    if (ground) { this.charging = true; this.release(); if (map[ev]) this.startFlip(map[ev]); }
    else if (this.sub === 'grind' && ev === 'ollie') { this.leaveGrind(SK.POP * 0.8); this.addTrick('Ollie out', 0); }
    else if (this.sub === 'air' && map[ev] && !this.trick && !this.grabbing) this.startFlip(map[ev]);
  }
  // grabs (gamepad triggers / Q): held in the air, scored on release by hang time
  grab(on, side) {
    if (on) { this.pressT.grab = this.tms; this.grabHeld = true; this.padGrab = side || null; } else this.grabHeld = false;
  }
  release() {
    if (this.mode === 'walk') { if (this.sub === 'air' && this.jumpHeld && this.vz > 1.5) this.vz *= 0.55; this.jumpHeld = false; return; }  // short hop on tap
    if (!this.charging) return; this.charging = false;
    if (this.sub === 'ground' || this.sub === 'manual') { const up = this.slopeUp || 0; this.vz = (SK.POP + 6 * up) * (0.75 + 0.25 * (this.loadMul ?? 1)); /* fixed pop on release (+ launch off an uphill/ramp lip) */ this.sub = 'air'; this.charge = 0; this.addTrick('Ollie', 30); this.play('Jump_Loop', 0.08); }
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
    const W = this.W, ax = this.axis; this.camYaw = camYaw;
    const fwd = Math.max(0, ax.y), back = Math.max(0, -ax.y), left = Math.max(0, -ax.x), right = Math.max(0, ax.x);
    if (this.msgT > 0) this.msgT -= dt; if (this.lastLineT > 0) this.lastLineT -= dt; if (this.landLock > 0) this.landLock -= dt;
    for (const p of this.pops) p.life -= dt; this.pops = this.pops.filter(p => p.life > 0);
    const x0 = this.p.x, y0 = this.p.y;
    if (this.downed) { this.hv.x = this.hv.y = 0; this.v = 0; if (this.mode !== 'walk') { this.mode = 'walk'; } this.sub = 'ground'; this.play('Idle_Loop', 0.2); this.speed = 0;
      { let d = camYaw - this.yaw; d = Math.atan2(Math.sin(d), Math.cos(d)); this.yaw += d * Math.min(1, dt * 3); } return this.sync(dt); }   // final stand: sat down, swivel to aim
    if (this.grabbed) {   // m27 Dead Rising grab: rooted, shoving the zombie off (life.js counts the mashes)
      this.hv.x = this.hv.y = 0; let d = (this.grabYaw ?? this.yaw) - this.yaw; d = Math.atan2(Math.sin(d), Math.cos(d)); this.yaw += d * Math.min(1, dt * 12);
      if (this.mode !== 'walk') { this.mode = 'walk'; this.sub = 'ground'; this.v = 0; } const a = this.play('Push_Loop', 0.1); if (this.cur) this.cur.timeScale = 1.9; this.speed = 0; this.idleT = 0; return this.sync(dt); }
    if (window.__SWIM?.step(this, dt, camYaw, fwd, back, left, right)) { this.speed = Math.hypot(this.p.x - x0, this.p.y - y0) / Math.max(dt, 1e-4); return this.sync(dt); }   // m60: swimming / diving (swim.js)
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
    // t369u: NO STAMINA — sprint is unlimited (weight still slows you via loadMul)
    const lm = this.loadMul ?? 1; this.stam = 1; this.winded = false;
    const CR = window.__CRIP, lk = CR ? CR.legK() : 1, lame = lk < 1;   // crippled legs: no sprint, slower walk
    const AIM = !!window.__SHOOT?.aiming;   // t359u: aiming = strafe at a careful walk, body faces the crosshair, no auto-vault (stay in cover)
    const FP = !!this.fpMode; if (!FP) { this.fpCrouch = false; this.fpSlide = 0; } if (this.fpSlideCD > 0) this.fpSlideCD -= dt;
    if (FP && run && (ix || iy)) this.fpCrouch = false;   // sprinting stands you up
    if (ix || iy) { const a = camYaw + Math.atan2(-ix, iy); const ADS = FP && window.__G?.input?.rmb; const sp = FP ? (ADS ? 2.1 : this.fpCrouch ? 1.7 : run && !lame && iy > 0 ? 6.4 : 3.3) * lk * lm : AIM ? 1.45 * lk * lm : (run && !this.winded && !lame ? 5.4 : 1.8 * lk) * lm; tx = Math.cos(a) * sp; ty = Math.sin(a) * sp; }
    const air = this.sub === 'air';
    if (FP && this.fpSlide > 0 && !air) { this.fpSlide -= dt; const f = Math.max(0, this.fpSlide / 0.75); tx = this.fpSlideV.x * (0.35 + 0.65 * f); ty = this.fpSlideV.y * (0.35 + 0.65 * f); if (this.fpSlide <= 0) { this.fpCrouch = true; this.fpSlideCD = 0.35; } }
    const acc = air ? (FP ? 9 : 6) : (this.landLock > 0 ? 4 : FP ? 34 : 18);                       // air control: steer, but less; FP = snappy CoD accel
    this.hv.x += (tx - this.hv.x) * Math.min(1, acc * dt); this.hv.y += (ty - this.hv.y) * Math.min(1, acc * dt);
    const sp = Math.hypot(this.hv.x, this.hv.y);
    if (FP) this.yaw = camYaw;   // FP: the body always faces the view (strafe)
    else if (AIM && !air) { let d = camYaw - this.yaw; d = Math.atan2(Math.sin(d), Math.cos(d)); this.yaw += d * Math.min(1, dt * 16); }
    else if (sp > 0.2) { const target = Math.atan2(this.hv.y, this.hv.x); let d = target - this.yaw; d = Math.atan2(Math.sin(d), Math.cos(d)); this.yaw += d * Math.min(1, dt * (air ? 4 : 10)); }
    this.p.x += this.hv.x * dt; this.p.y += this.hv.y * dt;
    const hit = W.col.resolve(this.p, 0.35, this.z, PK.STEP);
    if (!air) {
      // auto vault/mantle when pushing into an obstacle for a moment
      if (hit && (ix || iy) && !AIM && isFinite(hit.item?.zTop)) { this.pushT += dt; if (this.pushT > (run ? 0.08 : 0.25) && this.tryParkour(false)) { this.pushT = 0; return; } } else this.pushT = 0;
      const s = W.surface(this.p.x, this.p.y, this.z + 0.45);
      if (s < this.z - 0.45) { this.sub = 'air'; this.vz = 0; this.fallFrom = this.z; this.play('Jump_Loop', 0.15); }
      else { this.z += (s - this.z) * Math.min(1, dt * 20); if (Math.abs(s - this.z) < 0.02) this.z = s; this.fallFrom = this.z;
        if (sp > 0.3 || AIM || FP) this.idleT = 0; else this.idleT = (this.idleT || 0) + dt;
        if (this.landLock > 0) {} else if (sp > 0.3) { const a = this.play(this.heldProp?.heavy ? 'Walk_Carry_Loop' : run && sp > 3 ? 'Jog_Fwd_Loop' : 'Walk_Loop'); if (this.cur) this.cur.timeScale = run && sp > 3 ? Math.min(1.15, 0.7 + sp / 14) : Math.min(1.2, 0.55 + sp / 3.6); }   // m27: cadence follows the accel ramp
        else if (Math.abs(this.yawRate || 0) > 2.4 && !AIM && !FP) { this.play('Walk_Loop', 0.12); if (this.cur) this.cur.timeScale = 0.75; }   // m27 turn-in-place: feet shuffle round
        else if (this.idleT > 9 && !this.weapon() && !this.heldProp) this.play('Idle_FoldArms_Loop', 0.6);   // m27 bored idle
        else this.play('Idle_Loop', 0.3); }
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
        const drop = (this.fallFrom ?? s) - s; this.z = s; this.vz = 0; this.sub = 'ground'; window.__CRIP?.fall(drop);
        if (drop > 6.5) { this.bail('Ouch! Too high'); return; }
        if (drop > 2.6) { this.play('Roll', 0.05); this.landLock = 0.55; this.pop('Roll', 0.8); } else { this.play('Jump_Land', 0.05); this.landLock = 0.18; }
      }
    }
  }
  updateSkate(dt, fwd, back, left, right) {
    const W = this.W, k = this.keys; this.tms += dt * 1000;
    const paved = W.paved(this.p.x, this.p.y) || this.onPlatform();
    this.trackDirs(fwd, back, left, right);
    // steering input ramps in (2/s) like a thumbstick being leaned, resets on release
    this.inL = left > 0.1 ? Math.min(1, this.inL + SK.IN_RAMP * dt) : 0; this.inR = right > 0.1 ? Math.min(1, this.inR + SK.IN_RAMP * dt) : 0;
    const steer = (left > 0.1 ? Math.max(0.35, this.inL) * left : 0) - (right > 0.1 ? Math.max(0.35, this.inR) * right : 0);
    const spinIn = (k.has('KeyQ') || k.has('SpinL') ? 1 : 0) - (k.has('KeyE') || k.has('SpinR') ? 1 : 0);
    if (this.sub === 'ground' || this.sub === 'manual') {
      if (this.charging) this.charge += dt;
      this.wasAir = false;
      const vv = Math.max(0, this.v);
      // slope along the heading on the real surface (roads, decks, ramps, terrain)
      let gr = 0; { const fx = Math.cos(this.yaw) * 0.7, fy = Math.sin(this.yaw) * 0.7, zq = this.z + 0.5; const za = W.surface(this.p.x + fx, this.p.y + fy, zq), zb = W.surface(this.p.x - fx, this.p.y - fy, zq); gr = (za - zb) / 1.4; if (Math.abs(gr) > 0.3) gr = 0; }
      this.slopeUp = Math.max(0, gr);
      // turning: rate shrinks with speed (min(4, 9.25 - 0.7 v) rad/s), board yaw follows instantly; manuals/powerslides steer less
      const rate = Math.min(SK.TURN_MAX, SK.TURN_K - SK.TURN_V * vv) * (this.sub === 'manual' ? 0.6 : 1) * (this.slide ? 0.3 : 1);
      this.yawRate = steer * rate; this.yaw += this.yawRate * dt;
      const lat = Math.max(-0.38, Math.min(0.38, -vv * this.yawRate / 9.8 * 0.6)); this.lean = (this.lean || 0) + (lat - (this.lean || 0)) * Math.min(1, dt * 13);
      // revert (Q / pad LT-RT): 180 pivot at 700°/s, keeps the combo alive, rides away switch
      if (this.revT) { const st = Math.min(Math.PI - (this.revAcc || 0), SK.REVERT * dt); this.yaw += st * this.revDir; this.revAcc = (this.revAcc || 0) + st; this.v -= 1.0 * dt;
        if (this.revAcc >= Math.PI - 1e-3) { this.revT = 0; this.revAcc = 0; this.switch = !this.switch; if (this.sub === 'manual') { this.manualName = this.manualName === 'Manual' ? 'Nose Manual' : 'Manual'; this.addTrick('Pivot', 40); } else this.addTrick('Revert', 50); this.landT = 0; } }
      // push: discrete kicks, +2.5 m/s each the moment the foot goes down (full kick from a standstill), one per 425 ms, none above 7 m/s
      const cof = this.coffeeT > 0 ? 1.15 : 1;
      if (fwd > 0.5 && this.sub === 'ground' && !this.slide && !this.revT && this.tms >= this.pushEnd) {
        if (vv < SK.PUSH_CAP * cof - 0.5) { this.v = Math.min(SK.PUSH_CAP * cof, this.v + SK.PUSH * (this.loadMul ?? 1) * cof * (window.__CRIP?.legK() ?? 1)); this.pushEnd = this.tms + SK.PUSH_MS; this.pushAnim = SK.PUSH_MS / 1000; }
      }
      if (this.pushAnim > 0) this.pushAnim -= dt;
      // brake: foot-drag (5 m/s²) below ~3.2 m/s, POWERSLIDE above (board kicks sideways, scores)
      if (back > 0.5 && this.sub === 'ground' && !fwd) { if (vv > 3.2 || this.slide) { if (!this.slide) { this.slide = true; this.addTrick('Powerslide', 40); } this.v -= 8.5 * dt; } else this.v -= SK.BRAKE * dt; }
      if (this.slide && (back < 0.5 || this.v < 1.0)) this.slide = false;
      // rolling friction: 0.75 m/s² standing, 0.1 crouched above cruise, 0.25 in a manual; grass/dirt bogs down; none going downhill
      if (gr >= -0.03) { const f = !paved ? 3.6 : this.sub === 'manual' ? SK.MANUAL_FRIC : (this.charging && vv > SK.CRUISE) ? SK.BOOST_FRIC : SK.FRICTION; this.v -= f * dt; }
      // slopes: downhill adds speed (20 x grade, capped 7.5 m/s), uphill bleeds it (10 x grade)
      if (gr < -0.03) { if (this.v < SK.DOWNHILL_MAX) this.v = Math.min(SK.DOWNHILL_MAX, this.v + (-gr) * 20 * dt); }
      else if (gr > 0.03) this.v -= gr * 10 * (this.charging ? 0.8 : 1) * dt;
      this.v = Math.max(this.v, 0);
      if (this.sub === 'manual') {
        // balance meter: drifts faster and faster, randomly swaps direction; W/S counter it at 2x. ±60 = out (nose/tail wrong way = bail)
        const ud = (fwd > 0.2 ? 1 : 0) - (back > 0.2 ? 1 : 0); let inp = ud; if (this.balDir > 0 && inp > 0) inp = 0; if (this.balDir < 0 && inp < 0) inp = 0;
        const prev = this.balance; this.balV += this.balA * (Math.random() * 0.8 + 0.2) * dt;
        this.balance += this.balV * SK.BAL_K * inp * dt + this.balV * this.balDir * dt;
        if ((this.balDir > 0 && this.balance < prev) || (this.balDir < 0 && this.balance > prev)) { this.balDir *= -1; this.balA += Math.random() * 2; this.balV -= this.balA * 2 * Math.random() * dt; }
        this.comboPts += 40 * dt; const nose = this.manualName === 'Nose Manual', b = nose ? -this.balance : this.balance;
        if (b < -60) return this.bail('Manual bail');
        if (b > 60 || this.v < 0.8) { this.sub = 'ground'; this.landT = 0.3; }
      } else if (this.sub === 'ground' && !this.charging) {
        // manual input: quick up-then-down = manual, down-then-up = nose manual (150 ms)
        const pu = this.tms - this.pressT.up, pd = this.tms - this.pressT.down;
        if (pu < SK.WIN && pd < SK.WIN && this.v > 1 && this._mt !== this.pressT.up + this.pressT.down) { this._mt = this.pressT.up + this.pressT.down; this.startManual(this.pressT.down < this.pressT.up ? 'Nose Manual' : 'Manual'); }
      }
      this.p.x += Math.cos(this.yaw) * this.v * dt; this.p.y += Math.sin(this.yaw) * this.v * dt;
      const n = W.col.resolve(this.p, 0.35, this.z, 0.2);
      if (n) { const dot = Math.cos(this.yaw) * n.x + Math.sin(this.yaw) * n.y; if (dot < -0.65 && this.v > 4.5) return this.bail('Slammed!'); this.v *= 1 + Math.min(0, dot) * 0.8;
        if (dot > -0.65) { const tx = -n.y, ty = n.x, along = Math.cos(this.yaw) * tx + Math.sin(this.yaw) * ty, ta = Math.atan2(ty * Math.sign(along || 1), tx * Math.sign(along || 1)); let d = ta - this.yaw; d = Math.atan2(Math.sin(d), Math.cos(d)); this.yaw += d * Math.min(1, dt * 6); } }   // glance off walls instead of sticking
      // surface follow: ease up kerbs/road edges, small drops eased, real drops go airborne (200 ms late-ollie window)
      const s = W.surface(this.p.x, this.p.y, this.z + 0.25);
      if (s < this.z - 0.35) { this.sub = 'air'; this.vz = 0; this.fallFrom = this.z; this.offEdgeT = this.tms; if (this.charging) { this.charging = false; this.vz = SK.POP * (0.75 + 0.25 * (this.loadMul ?? 1)); this.addTrick('Ollie', 30); } else this.addTrick('Drop', 20); }
      else { const d = s - this.z; if (Math.abs(d) < 0.015) this.z = s; else this.z += d * Math.min(1, dt * (d > 0 ? 30 : 22)); }
      if (this.sub === 'ground' && this.combo.length && !this.revT) { this.landT += dt; if (this.landT > 0.5) this.endCombo(true); }
      this.play(this.charging || this.sub === 'manual' || this.slide ? 'Crouch_Idle_Loop' : 'Idle_Loop');
    } else if (this.sub === 'air') {
      // travel line (vh) strafes at 3 rad/s with A/D, the body follows at 0.3x; Q/E (pad LB/RB) spin 500°/s
      if (!this.wasAir) { this.wasAir = true; this.vh = this.yaw; this.spin = 0; this.slide = false; this.revT = 0; this.revAcc = 0; }
      this.vh += steer * SK.AIR_STRAFE * dt; this.yaw += steer * SK.AIR_STRAFE * SK.AIR_TURN * dt + spinIn * SK.SPIN * dt; this.spin += spinIn * SK.SPIN * dt; this.yawRate = 0;
      this.p.x += Math.cos(this.vh) * this.v * dt; this.p.y += Math.sin(this.vh) * this.v * dt;
      const n = W.col.resolve(this.p, 0.35, this.z, 0.1); if (n) this.v *= 0.6;
      this.vz -= SK.G * dt; this.z += this.vz * dt; this.fallFrom = Math.max(this.fallFrom ?? this.z, this.z);
      // flips / grabs: one at a time; button + latest direction (150 ms), else repeat the last one
      if (!this.trick && !this.grabbing) {
        if (this.tms - this.pressT.flip < SK.WIN && !k.has('KeyL')) { const d = this.pickDir(); const nm = d ? FLIPS[d] : this.lastFlip; this.lastFlip = nm; this.pressT.flip = -1e9; this.startFlip(nm); }
        else if ((this.tms - this.pressT.grab < SK.WIN || this.grabHeld || k.has('KeyK')) && !k.has('KeyL')) { const d = this.pickDir(); const nm = this.padGrab && !d ? this.padGrab : d ? GRABS[d] : this.lastGrab; this.lastGrab = nm; this.pressT.grab = -1e9; this.startGrab(nm); }
      }
      if (this.trick) { this.trick.t += dt; if (this.trick.t >= this.trick.dur) this.trick = null; }
      if (this.grabbing) { this.grabT += dt; if (this.grabT >= SK.TRICK_MS / 1000) { this.addTrick(this.grabbing, GRABP[this.grabbing] || 80); this.grabbing = null; } }
      // manual queued in the air -> lands into it
      { const pu = this.tms - this.pressT.up, pd = this.tms - this.pressT.down; if (pu < SK.WIN && pd < SK.WIN) this.queuedManual = this.pressT.down < this.pressT.up ? 'Nose Manual' : 'Manual'; }
      // grinds: hold / tap the grind button (L, pad Y) near a line; snaps within ~0.9 m
      const wantGrind = k.has('KeyL') || this.tms - this.pressT.grind < SK.WIN;
      if (wantGrind && this.vz < 1.5) { const gr = W.findGrind(this.p.x, this.p.y, this.z, this.yaw); if (gr && !(gr.line === this.lastLine && this.lastLineT > 0)) { this.wasAir = false; return this.startGrind(gr); } }
      const s = W.surface(this.p.x, this.p.y, this.z + 0.05);
      if (this.z <= s) {
        const drop = (this.fallFrom ?? s) - s; this.z = s; this.wasAir = false;
        if (this.trick) { if (this.trick.t / this.trick.dur < SK.LAND_OK) return this.bail('Didn\u2019t catch it! BAIL'); this.trick = null; }
        if (this.grabbing) { if (this.grabT / (SK.TRICK_MS / 1000) < SK.LAND_OK) return this.bail('Still grabbing! BAIL'); this.addTrick(this.grabbing, GRABP[this.grabbing] || 80); this.grabbing = null; }
        if (drop > 5.0) return this.bail('Too big! BAIL');
        // spins snap to the nearest half turn: 90–270° = 180, 270–450° = 360 ...; an odd half turn rides away switch
        const halves = Math.round(Math.abs(this.spin) / Math.PI); if (halves >= 1) this.addTrick(`${halves * 180}`, halves * 90);
        if (halves % 2 === 1) this.switch = !this.switch;
        const wrap = a => Math.atan2(Math.sin(a), Math.cos(a)), off = Math.abs(wrap(this.spin - halves * Math.PI * Math.sign(this.spin || 1)));
        this.yaw = this.vh; if (off > 1.0) { this.v *= 0.7; this.pop('Sketchy', 0.9); }
        this.vz = 0; this.sub = 'ground'; this.landT = 0; this.v *= drop > 1.5 ? 0.9 : 0.97; this.landSquash = Math.min(1, 0.4 + drop * 0.25); this.play('Idle_Loop', 0.12);
        if (this.keys.has('KeyC') || this.queuedManual) { this.startManual(this.queuedManual || 'Manual'); }
        this.queuedManual = null;
      }
      if (this.grabbing) this.play('Crouch_Idle_Loop', 0.08);
    } else if (this.sub === 'grind') {
      const G = this.grind; this.balance += (this.balance * 1.6 + (Math.random() - 0.5) * 1.4) * dt + (right - left) * 2.4 * dt;
      if (Math.abs(this.balance) > 1) return this.bail('Grind bail');
      this.v = Math.max(2.5, this.v - SK.MANUAL_FRIC * dt); this.comboPts += 60 * dt;
      G.s += G.dir * this.v * dt;
      const pos = W.grindPos(G); if (!pos) return this.leaveGrind(1.0);
      this.p.x = pos.x; this.p.y = pos.y; this.z = pos.z; this.yaw = pos.yaw + (G.dir < 0 ? Math.PI : 0); this.fallFrom = this.z;
      if (this.snapFrom && this.snapT < 0.1) { this.snapT += dt; const e = Math.min(1, this.snapT / 0.1), kk = e * e * (3 - 2 * e), F = this.snapFrom; this.p.x = F.x + (this.p.x - F.x) * kk; this.p.y = F.y + (this.p.y - F.y) * kk; this.z = F.z + (this.z - F.z) * kk; }
      this.play('Crouch_Idle_Loop');
    }
  }
  onPlatform() { return this.z > this.W.ground.at(this.p.x, this.p.y) + 0.3; }
  startGrind(gr) {
    this.snapFrom = { x: this.p.x, y: this.p.y, z: this.z, yaw: this.yaw }; this.snapT = 0;   // ease onto the line instead of popping
    this.grind = gr; this.sub = 'grind'; this.vz = 0; this.balance = 0; this.trick = null; this.grabbing = null; this.v = Math.max(this.v, 3);
    const d = this.pickDir(), spinA = Math.abs(Math.atan2(Math.sin(this.spin || 0), Math.cos(this.spin || 0))); const nm = spinA > Math.PI / 4 && spinA < Math.PI * 3 / 4 ? (gr.kind === 'rail' ? 'Boardslide' : 'Lipslide') : GRINDS[d || 'N'];
    const spot = gr.kind === 'curb' ? 'curb' : gr.kind === 'rail' ? 'rail' : gr.kind === 'bench' ? 'bench' : 'ledge';
    this.addTrick(`${nm} (${spot})`, 120);
  }
  // m27 contextual one-shots (pickup / throw / flinch): play once and hold the state machine off for its length
  oneShot(name, lock, fade = 0.08) { const a = this.play(name, fade); if (a) { a.timeScale = 1; this.landLock = Math.max(this.landLock || 0, lock); } return a; }
  flinch(heavy) { if (this.mode !== 'walk' || this.sub !== 'ground' || this.grabbed || this.downed || this.driving) return; this.oneShot(heavy ? 'Hit_Knockback' : Math.random() < 0.5 ? 'Hit_Chest' : 'Hit_Head', heavy ? 0.7 : 0.3, 0.05); }
  sync(dt) {
    this.mixer.update(dt);
    { // m27 Rockstar weight: on foot the body leans into turns and pitches with acceleration; idle look-arounds + weight shift
      const yr = this._py == null ? 0 : Math.atan2(Math.sin(this.yaw - this._py), Math.cos(this.yaw - this._py)) / Math.max(dt, 1e-3); this._py = this.yaw; this.yawRate = (this.yawRate || 0) * 0.8 + yr * 0.2;
      const sp = Math.hypot(this.hv.x, this.hv.y), acc = this._psp == null ? 0 : (sp - this._psp) / Math.max(dt, 1e-3); this._psp = sp;
      const foot = this.mode === 'walk' && this.sub === 'ground' && !this.fpMode && !window.__SHOOT?.aiming && !this.grabbed && !this.downed && !this.driving;
      const tr = foot ? Math.max(-0.2, Math.min(0.2, -this.yawRate * sp * 0.03)) : 0, tp = foot ? Math.max(-0.1, Math.min(0.12, acc * 0.018 + sp * 0.012)) : 0;
      this.footRoll = (this.footRoll || 0) + (tr - (this.footRoll || 0)) * Math.min(1, dt * 6); this.footPitch = (this.footPitch || 0) + (tp - (this.footPitch || 0)) * Math.min(1, dt * 5);
      if (!this._bn) { this._bn = {}; this.model.traverse(o => { if (o.isBone && /^(neck_01|pelvis|spine_02)$/.test(o.name)) this._bn[o.name] = o; }); }
      if (foot && (this.idleT || 0) > 2.5 && this._bn.neck_01) { const t = performance.now() / 1000, k = Math.min(1, ((this.idleT || 0) - 2.5) / 1.5); this._bn.neck_01.rotateY(Math.sin(t * 0.41) * Math.sin(t * 0.17 + 1) * 0.6 * k); this._bn.neck_01.rotateX(Math.sin(t * 0.29) * 0.08 * k); if (this._bn.pelvis) this._bn.pelvis.rotateZ(Math.sin(t * 0.23) * 0.04 * k); }
    }
    const skate = this.mode === 'skate' && this.sub !== 'bail' && !this.downed;
    this.obj.position.copy(V(this.p.x, this.p.y, this.z + (skate ? 0.11 : 0)));
    const face = this.yaw + Math.PI / 2 + (skate ? -Math.PI / 2 + (this.slideVis || 0) : 0);   // sideways stance on the board
    this.obj.rotation.order = 'YXZ'; this.obj.rotation.set((this.footPitch || 0) + (this.sub === 'swim' ? this.swimPitch || 0 : 0), face, this.footRoll || 0); if (skate) { this.obj.rotation.x = (this.lean || 0); this.landSquash = Math.max(0, (this.landSquash || 0) - dt * 4); this.obj.position.y -= (this.landSquash || 0) * 0.08; }
    this.board.visible = this.mode === 'skate';
    this.backBoard.visible = this.mode === 'walk' && this.hasBoard();
    if (this.board.visible) {
      let roll = 0, yawx = 0;
      if (this.trick) { const t = this.trick.t / this.trick.dur; roll = this.trick.roll * t * Math.PI * 2; yawx = this.trick.yaw * t * Math.PI * 2; }
      if (this.sub === 'bail') { this.board.position.add(new THREE.Vector3(this.bv.x * dt * 1.5, 0, -this.bv.y * dt * 1.5)); this.board.position.y = this.W.ground.at(this.board.position.x, -this.board.position.z) + 0.1; }
      else {
        const lift = this.sub === 'air' ? Math.min(0.25, Math.max(0, this.vz * 0.05)) + 0.05 : 0;
        this.board.position.copy(V(this.p.x, this.p.y, this.z + lift));
        const manualTilt = this.sub === 'manual' ? (this.manualName === 'Nose Manual' ? -1 : 1) * (0.26 + Math.max(-0.13, Math.min(0.13, (this.balance || 0) / 60 * 0.13))) : 0;
        this.slideVis = (this.slideVis || 0) + ((this.slide ? 1.3 : 0) - (this.slideVis || 0)) * Math.min(1, dt * 10); this.board.rotation.set(0, 0, 0); this.board.rotateY(this.yaw + Math.PI / 2 + yawx + this.slideVis); this.board.rotateX(-manualTilt); this.board.rotateZ(roll);
      }
    }
    this.poseFx?.(dt);   // procedural layer on top of the clips: skate stance/push/air tuck, gun hold + aim + recoil, final stand (playerfx.js)
  }
}
