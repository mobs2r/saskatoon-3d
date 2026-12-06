// Outbreak world state for the demo slice: density zones, ambient zombies, the Lane Watch survivor camp in the riverside park by the
// Senator Sid Buckwold Bridge (stalls, tents, barrel fires, vendors, civilians with babble lines), roaming patrols that clean up the
// sparse streets, horde "soft walls" on the Broadway and University bridges, player health, and Fallout-style provocation:
// survivors are friendly until you hit them (or until your Lane Watch rep drops to Hostile), then guards shoot and civilians run.
import * as THREE from 'three';
import { npcReady, makeRigged, bakeZombie, boneProp, reactHit, reacting } from './npc.js';
import { V } from './world.js';
import { psxMaterial, tex } from './psx.js';
import { initGore, sever, limbOfHit } from './gore.js';
import { condDmg, pickLoot, lootCond } from './weapons.js';
import { ITEMS } from './items.js';
import { meleeOf } from './items.js';
import { makeZombie, Save, repTier, ragdollStart, ragdollStep, FACTIONS } from './missions.js';
import { sfx, VOICES } from './dialogue.js';
import { tomAt, TOM_MENU, TOM_VOICES, TOM_RADIUS, tomLine } from './tomhortons.js';
import { pickVladLine } from './vlad.js';
import { initBlood, spray, pool } from './blood.js';

// ---------- zones ----------
// camp:   riverside park north of Sask Cres E by the Buckwold + the Penthouse block   -> no zombies
// sparse: the rest of Buena Vista (west of Victoria Ave, north of 8th St)              -> a few stragglers, patrolled
// heavy:  east of Victoria Ave (toward the Traffic Bridge / Broadway) and south of 8th St
export const CAMP = { x0: -540, x1: -468, y0: 590, y1: 630 };
const ZONE_CAMP = { x0: -575, x1: -440, y0: 584, y1: 640 };
export function zoneAt(x, y) {
  if (x > ZONE_CAMP.x0 && x < ZONE_CAMP.x1 && y > ZONE_CAMP.y0 - 8 && y < ZONE_CAMP.y1) return 'camp';
  if (Math.hypot(x + 452, y - 300) < 70) return 'camp';
  if (x > -165 || y < -38) return 'heavy';
  return 'sparse';
}
const CAP = { camp: 0, sparse: 4, heavy: 26 };

// ---------- shared low-poly people ----------
let _fab = null; const FABRIC = () => _fab || (_fab = tex('tex/fabric.png'));
const MATS = new Map(); const M = (c) => { let m = MATS.get(c); if (!m) MATS.set(c, m = psxMaterial({ tint: c })); return m; };   // lit + fogged like the world
const COATS = [0x6a2a24, 0x2a3a5a, 0x3a4a2a, 0x7a6a4a, 0x1e1e22, 0x8a5a2a, 0x4a3a5a, 0x2a5a5a, 0xa08a6a];
const SKIN = [0xe0bfa0, 0xc89a78, 0x9a6a4a, 0xf0d0b8, 0x6a4a34];
export function makePerson(o = {}) {
  if (npcReady()) return makeRigged('civ', o);
  const g = new THREE.Group(), r = (a) => a[Math.floor(Math.random() * a.length)];
  const skin = M(o.skin ?? r(SKIN)), coat = M(o.coat ?? r(COATS)), pants = M(o.pants ?? r([0x2a2c34, 0x3a3a3a, 0x4a4030, 0x2a3048])), dark = M(0x1a1612);
  const box = (w, h, d, m, x, y, z) => { const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); b.position.set(x, y, z); g.add(b); return b; };
  const legL = box(0.17, 0.85, 0.2, pants, 0, 0.43, 0.11), legR = box(0.17, 0.85, 0.2, pants, 0, 0.43, -0.11);
  box(0.26, 0.08, 0.2, dark, 0.04, 0.04, 0.11); box(0.26, 0.08, 0.2, dark, 0.04, 0.04, -0.11);
  const torso = box(0.3, 0.64, 0.48, coat, 0, 1.17, 0), head = box(0.22, 0.26, 0.21, skin, 0.01, 1.63, 0);
  if (o.hat !== false) box(0.25, 0.12, 0.24, M(o.hatc ?? r([0xb02020, 0x202020, 0xd0c040, 0x2a4a8a, 0xe0e0e0])), 0, 1.8, 0);
  if (o.vest) box(0.32, 0.4, 0.5, M(0xf07818), 0.005, 1.22, 0);
  const armL = box(0.13, 0.6, 0.13, coat, 0, 1.15, 0.31), armR = box(0.13, 0.6, 0.13, coat, 0, 1.15, -0.31);
  let gun = null; if (o.gun) { gun = box(0.9, 0.07, 0.07, dark, 0.45, 1.2, -0.2); armR.rotation.z = -1.2; armR.position.set(0.2, 1.25, -0.25); }
  g.userData = { legL, legR, armL, armR, head, torso, gun, ph: Math.random() * 6 };
  g.traverse(m => { if (m.isMesh) m.userData.npc = g; });
  return g;
}
function canvasSign(text, bg = '#d8c8a0', fg = '#2a1a10') {
  const c = document.createElement('canvas'); c.width = 256; c.height = 96; const g = c.getContext('2d');
  g.fillStyle = bg; g.fillRect(0, 0, 256, 96); g.fillStyle = 'rgba(0,0,0,.12)'; for (let i = 0; i < 9; i++) g.fillRect(0, i * 11 + 3, 256, 1);
  g.fillStyle = fg; g.font = 'bold 40px Questrial'; g.textAlign = 'center'; g.textBaseline = 'middle';
  let s = 40; while (g.measureText(text).width > 236 && s > 14) { s -= 2; g.font = `bold ${s}px Questrial`; } g.fillText(text, 128, 50);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
let _glow = null;
function glowTex() { if (_glow) return _glow; const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'), gr = g.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.25, 'rgba(255,220,160,0.6)'); gr.addColorStop(1, 'rgba(255,160,60,0)'); g.fillStyle = gr; g.fillRect(0, 0, 64, 64); return (_glow = new THREE.CanvasTexture(c)); }
// flashlight beam: open cone from the hand, pointing along the NPC's local +x (their facing), tilted down, fading toward the end
function makeBeam() {
  const L = 6.5, geo = new THREE.ConeGeometry(1.1, L, 12, 1, true).translate(0, -L / 2, 0).rotateZ(Math.PI / 2).rotateZ(-0.2);
  const pos = geo.attributes.position, colr = new Float32Array(pos.count * 3); for (let i = 0; i < pos.count; i++) { const k = Math.max(0, 1 - Math.hypot(pos.getX(i), pos.getY(i)) / L); colr.set([k, k, k * 0.85], i * 3); }
  geo.setAttribute('color', new THREE.BufferAttribute(colr, 3));
  const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.16, blending: THREE.AdditiveBlending, fog: false, depthWrite: false, side: THREE.DoubleSide }));
  m.position.set(0.25, 1.15, -0.2); m.frustumCulled = false; return m;
}
function fireTex() {
  const c = document.createElement('canvas'); c.width = 64; c.height = 128; const g = c.getContext('2d'), gr = g.createRadialGradient(32, 96, 2, 32, 80, 60);
  gr.addColorStop(0, 'rgba(255,240,180,1)'); gr.addColorStop(0.35, 'rgba(255,150,40,0.9)'); gr.addColorStop(0.7, 'rgba(200,50,10,0.4)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = gr; g.beginPath(); g.moveTo(8, 120); g.quadraticCurveTo(0, 50, 32, 4); g.quadraticCurveTo(64, 50, 56, 120); g.fill(); return new THREE.CanvasTexture(c);
}

// ---------- camp content ----------
const VENDORS = [
  { sign: 'HOT SOUP', item: 'Soup', price: 20, heal: 35, color: 0x8a2a1a, who: 'marge', lines: [["marge", "Soup's on. Barley and whatever Gord dragged in. Twenty caps a bowl — warms you right through."]] },
  { sign: 'BANDAGES', item: 'Bandage', price: 60, heal: 60, color: 0xe8e8e0, who: 'nurse', lines: [["nurse", "Clean dressings, Sixty caps. Don't ask where they came from. Let me see that arm — no? Okay, tough guy."]] },
  { sign: 'BOARD SHOP', item: 'Griptape', price: 40, heal: 0, color: 0x2a2a2a, who: 'gary', lines: [["gary", "Bearings, bushings, griptape. A board doesn't need gas, bud. Best ride in the apocalypse."]] },
  { sign: 'RADIO FIX', item: 'Batteries', price: 40, heal: 0, color: 0x2a4a6a, who: 'ike', lines: [["ike", "CKUK's been playing the same tape loop for four days. Somebody's in that station. I'd bet my last D-cell on it."]] },
  { sign: 'BEANS 15 CAPS', item: 'Beans', price: 15, heal: 20, color: 0x6a5a2a, who: 'marge', lines: [["marge", "Beans! Pork and beans, beans and pork. Prices are what they are, hon."]] },
  { sign: 'FIREWOOD', item: 'Firewood', price: 15, heal: 0, color: 0x5a3a1a, who: 'walt', lines: [["walt", "Split it myself. Fences don't need to be fences anymore, if you follow me."]] },
  { sign: 'GUNS & AMMO', item: 'Guns', price: 0, heal: 0, shop: 'civ', color: 0x3a3a3a, who: 'walt', lines: [["walt", "Bridge City Arms, what's left of it. Farm guns, deer rifles, a few things off the back of a truck. Bring me your doubles and I'll buy 'em."]] },
  { sign: 'QUARTERMASTER', item: 'Kit', price: 0, heal: 0, shop: 'lanewatch', color: 0x4a5a3a, who: 'ron', lines: [["ron", "Quartermaster. Pistols and pumps for anyone camp-friendly. The army's rifles are for people the Lane Watch trusts — earn it."]] },
  { sign: 'KEVLAR', item: 'Vest', price: 150, heal: 0, armor: 50, color: 0x2a3a2a, who: 'ike', lines: [["ike", "Police-surplus vests. Hundred fifty. Stops teeth better than it stops bullets, honestly."]] },
];
const CIV_LINES = [
  ["Heard The Omerta's got generators running on Broadway. Lucky them.", "civ"],
  ["Darlene's brother Ron went past Victoria and came back without his truck. Go see him on Victoria Ave.", "civ"],
  ["They say the Grey Flu came in on the cannery boats. Out at the coast. Long way to walk for a cold.", "civ"],
  ["Lane Watch keeps us fed. Darlene keeps the Lane Watch. Simple as that.", "civ"],
  ["You skate? Bold. Fast is good. Fast is alive.", "civ"],
  ["Cops left the cruisers on the Buckwold with the lights running. Nobody's touched 'em. It's evidence, Darlene says.", "civ"],
  ["The Broadway Bridge? Packed solid with them. Shoulder to shoulder, like a hockey crowd that won't go home.", "civ"],
  ["I traded my car stereo for a bag of oranges. Best deal I ever made.", "civ"],
  ["Night's the worst. They follow the barrel fires, I think. Or the music.", "civ"],
  ["The old truss bridge just... folded. Middle went first. Took the whole night to stop groaning.", "civ"],
];
const GUARD_LINES = ["Lane Watch. Keep your head on a swivel, eh.", "Stragglers by the lanes — we've got 'em.", "Camp's quiet. Keep it that way.", "Past Victoria's not our problem. Don't make it ours.",
  "Kestrel truck came by with rations. Diesel too. Can't complain.", "Serum? Cover-up? That's conspiracy theatre, bud. Dead walk, we shoot 'em. Simple.", "See a guy in a fedora and suspenders, you tell me first, eh.",
  "Army gave us these rifles. Don't need to know where from.", "South of 8th stays clean. That's the job.", "Freaks blew the Traffic Bridge and they want to lecture ME about the army?", "Clowns by the Ex again. Stay off the midway after dark."];
export const CAMP_VOICES = {
  marge: { name: 'Marge (soup)', pitch: 300, speed: 30, wave: 'triangle', vary: 0.16, formant: 1300, gain: 0.15 },
  nurse: { name: 'Pat (first aid)', pitch: 360, speed: 36, wave: 'sine', vary: 0.12, formant: 1600, gain: 0.18 },
  gary: { name: 'Griptape Gary', pitch: 190, speed: 38, wave: 'square', vary: 0.22, formant: 1100, gain: 0.07 },
  ike: { name: 'Ike (radio)', pitch: 170, speed: 26, wave: 'sawtooth', vary: 0.1, formant: 900, gain: 0.09 },
  civ: { name: 'Camper', pitch: 260, speed: 32, wave: 'triangle', vary: 0.2, formant: 1200, gain: 0.13 },
  guard: { name: 'Lane Watch patrol', pitch: 160, speed: 28, wave: 'sawtooth', vary: 0.1, formant: 800, gain: 0.1 },
};

// who shoots whom (hard-coded). Lane Watch is genuinely trying to clear the plague: always the dead, the The Omerta and the
// Killer Clowns — never civilians, strangers (Peter), Kestrel, the furries, vendors or other neutrals.
// The Omerta hunts Lane Watch and preys on civilians (terror first; they only shoot the dead or clowns in self-defence).
// Killer Clowns and the dead attack every human (except inside Klaus Veen's club, where everyone dances).
export const FACTION_WAR = { lanewatch: ['marquee', 'clowns'], marquee: ['civ', 'lanewatch'], clowns: ['lanewatch', 'marquee', 'midway', 'civ', 'kestrel', 'v_guns', 'v_skate', 'v_golf', 'v_tom', 'v_063'], midway: ['clowns'], kestrel: ['clowns'] };
const PREY = { marquee: { civ: 0.55, lanewatch: 0.8 } };   // distance multipliers: lower = preferred target
// Lane Watch turf, kept clean (fewer spawns, patrols). User: "the military base / penthouse / most of Buena Vista south of 8th St &
// west of Victoria". OSM 'Buena Vista' (S.hoods) really is SOUTH of 8th St (y < -38) out to the river; we use the part west of
// Victoria Ave (x < -160). Plus the Penthouse block + riverside camp ('camp' zone) and the Kestrel base at the Buckwold bridge foot.
let BV = null; const pipT = (x, y, f) => { let c = false; for (let i = 0, j = f.length - 1; i < f.length; j = i++) if ((f[i][1] > y) !== (f[j][1] > y) && x < (f[j][0] - f[i][0]) * (y - f[i][1]) / (f[j][1] - f[i][1]) + f[i][0]) c = !c; return c; };
export const setTurf = (S) => { const h = S?.hoods?.['Buena Vista']; BV = h ? (typeof h[0][0] === 'number' ? h : h[0]) : null; };
export const LW_TURF = [[-660, 560, -540, 820]];   // Kestrel base / bridge foot
export const inLWTurf = (x, y) => (BV && x < -160 && y < -38 && pipT(x, y, BV)) || zoneAt(x, y) === 'camp' || LW_TURF.some(([x0, y0, x1, y1]) => x > x0 && x < x1 && y > y0 && y < y1);
export const factionOf = (u) => (u.role === 'civ' || u.role === 'vendor') && (!u.faction || u.faction === 'lanewatch') ? 'civ' : (u.faction || 'lanewatch');
const TERROR = ['OMERTA: "Exit, pursued by a bullet."', 'OMERTA: "Let that be the review for the first act."', 'OMERTA: "Tell the army the audience is restless."', 'OMERTA: "The new order needs a dramatic opening, darling."'];
const ZOMBIE_DEFENCE_ONLY = new Set(['marquee']);
export class Life {
  constructor({ scene, S, ground, col, player, missions, camera }) {
    Object.assign(this, { scene, S, ground, col, player, MS: missions, camera });
    addEventListener('exhibit-shot', (e) => { if (e.detail?.melee) return; const W = window.__weaponInfo?.(player) || {}; this.noise(player.p.x, player.p.y, W.silent ? 10 : W.big ? 75 : 50); });   // m27: gunfire carries
    this.zombies = []; this.npcs = []; this.hordes = []; this.fires = []; this.lanterns = []; this.armor = 0; this.hp = 100; this.lastHurt = -99; this.t = 0; this.spawnT = 0; this.dead = false; this.warnT = 0;
    this.grp = new THREE.Group(); scene.add(this.grp);
    setTurf(S); this.SV = missions.S; this.SV.scrap ??= 0; this.SV.inv ??= {}; if (this.SV.cash == null) { this.SV.cash = (this.SV.scrap || 0) * 20; this.SV.scrap = 0; } this.armor = this.SV.armor || 0;   // scrap → cash ($20 per scrap, once)
    Object.assign(VOICES, CAMP_VOICES, TOM_VOICES);
    this.ui = document.createElement('div'); this.ui.id = 'life'; document.body.appendChild(this.ui);
    this.prompt = document.createElement('div'); this.prompt.id = 'prompt'; document.body.appendChild(this.prompt);
    this.wasted = document.createElement('div'); this.wasted.id = 'wasted'; document.body.appendChild(this.wasted);
    this.buildCamp(); this.buildPatrols(); this.buildHordes();
    this.roadPts = []; for (const r of S.roads) { if (r.br || r.tu || !['residential', 'tertiary', 'secondary', 'primary', 'service', 'unclassified', 'alley'].includes(r.k)) continue;
      for (let i = 0; i < r.pts.length - 1; i++) { const a = r.pts[i], b = r.pts[i + 1], L = Math.hypot(b[0] - a[0], b[1] - a[1]); for (let s = 0; s < L; s += 10) { const x = a[0] + (b[0] - a[0]) * s / L, y = a[1] + (b[1] - a[1]) * s / L; if (this.inPlay(x, y)) this.roadPts.push([x, y]); } } }
    addEventListener('keydown', (e) => this.key(e), true);
  }
  inPlay(x, y) { const B = this.S.play.bounds; return ((x > B[0] + 5 && x < B[2] - 5 && y > B[1] + 5 && y < B[3] - 5) || (this.S.play.extra || []).some(e => x > e[0] && x < e[2] && y > e[1] && y < e[3])) && !this.S.seaAt?.(x, y) && !(y < -1640 && this.ground.at(x, y) < 0.6); }
  // ---------------- camp ----------------
  buildCamp() {
    const g = this.ground, C = CAMP, trees = this.S.trees.filter(t => t[0] > C.x0 - 5 && t[0] < C.x1 + 5 && t[1] > C.y0 - 5 && t[1] < C.y1 + 5);
    const free = (x, y, r) => !trees.some(t => Math.hypot(t[0] - x, t[1] - y) < r) && !this.placed.some(p => Math.hypot(p[0] - x, p[1] - y) < p[2] + r);
    this.placed = [];
    let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    const pick = (r, tries = 60) => { for (let i = 0; i < tries; i++) { const x = C.x0 + 6 + rnd() * (C.x1 - C.x0 - 12), y = C.y0 + 4 + rnd() * (C.y1 - C.y0 - 8); if (free(x, y, r) && Math.abs(g.at(x + 2, y) - g.at(x - 2, y)) < 1.2) { this.placed.push([x, y, r]); return [x, y]; } } return null; };
    const add = (geo, mat, x, y, z, ry = 0) => { const m = new THREE.Mesh(geo, mat); m.position.copy(V(x, y, z)); m.rotation.y = ry; this.grp.add(m); return m; };
    const wood = psxMaterial({ tint: 0x7a5a3a }), doorM = psxMaterial({ tint: 0x14120e }), tarp = [0x3a5aa0, 0xc0782c, 0x4a6a4a, 0xa04a36, 0xb89a50].map(c => { const m = psxMaterial({ tint: c, map: FABRIC() }); m.side = THREE.DoubleSide; return m; });
    // stalls along a "main street" through the middle of the park, facing the trail
    const rowY = (C.y0 + C.y1) / 2;
    VENDORS.forEach((v, i) => {
      const x = C.x0 + 14 + i * ((C.x1 - C.x0 - 28) / (VENDORS.length - 1)), y = rowY + (i % 2 ? 7 : -7), face = i % 2 ? -Math.PI / 2 : Math.PI / 2;
      this.placed.push([x, y, 3.5]); const z = g.at(x, y);
      add(new THREE.BoxGeometry(2.6, 0.08, 1.0), wood, x, y, z + 0.9);                                              // table top
      for (const [dx, dy] of [[-1.2, -0.42], [1.2, -0.42], [-1.2, 0.42], [1.2, 0.42]]) add(new THREE.BoxGeometry(0.07, 0.9, 0.07), wood, x + dx, y + dy, z + 0.45);
      for (const dx of [-1.5, 1.5]) for (const dy of [-1.2, 1.2]) add(new THREE.BoxGeometry(0.06, 2.4, 0.06), wood, x + dx, y + dy * 0.9 + (i % 2 ? 0.4 : -0.4), z + 1.2);   // canopy poles
      const canopy = add(new THREE.BoxGeometry(3.2, 0.06, 2.6), tarp[i % tarp.length], x, y + (i % 2 ? 0.4 : -0.4), z + 2.35, 0); canopy.rotation.x = (i % 2 ? 1 : -1) * 0.12;
      for (let k = 0; k < 5; k++) add(new THREE.BoxGeometry(0.3, 0.25, 0.3), M([0xb8a070, 0xa04030, 0x40703a, 0xd0d0c0][k % 4]), x - 1 + k * 0.5, y, z + 1.03, k);  // goods
      const sign = add(new THREE.PlaneGeometry(1.8, 0.66), new THREE.MeshBasicMaterial({ map: canvasSign(v.sign), side: THREE.DoubleSide }), x, y + (i % 2 ? -0.55 : 0.55), z + 1.75, 0);
      this.col.addBox(x, y, 2.6, 1.0, 0, { zTop: z + 0.9, kind: 'bench' });
      this.lanterns.push(this.makeLantern(x + (i % 2 ? 1.3 : -1.3), y + (i % 2 ? 0.4 : -0.4), z + 2.15));
      if (v.shop === 'lanewatch') for (let k = 0; k < 3; k++) { const lx = x - 1.0 + k * 0.62, ly = y + (i % 2 ? -1.9 : 1.9); add(new THREE.BoxGeometry(0.58, 1.8, 0.5), M(0x4a5a3a), lx, ly, z + 0.9, 0); add(new THREE.BoxGeometry(0.02, 0.12, 0.02), M(0x9a9a9a), lx + 0.2, ly + (i % 2 ? 0.26 : -0.26), z + 1.0, 0); this.col.addBox(lx, ly, 0.58, 0.5, 0, { zTop: z + 1.8, kind: 'locker' }); (window.__LOOTQ ||= []).push({ kind: 'locker', x: lx, y: ly + (i % 2 ? 0.4 : -0.4), z, name: 'Lane Watch locker', fac: 'lanewatch' }); }
      const vend = this.addNpc(makePerson({ coat: v.color === 0xe8e8e0 ? 0xd8d8d0 : undefined }), x, y + (i % 2 ? 1.3 : -1.3), { role: 'vendor', vendor: v, yaw: i % 2 ? -Math.PI / 2 : Math.PI / 2 });
    });
    // the camp MEDIC (M3): a white first-aid tent with a red cross on the row's east end; mends crippled limbs and HP for cash
    { const x = C.x1 - 7, y = rowY, z = g.at(x, y); this.placed.push([x, y, 4]);
      const white = M(0xe8e6de), red = M(0xc81818);
      add(new THREE.CylinderGeometry(1.5, 1.5, 3.0, 3).rotateZ(Math.PI / 2).rotateX(-Math.PI / 2), white, x, y + 1.6, z + 0.74, 0);
      for (const s of [-1, 1]) { add(new THREE.BoxGeometry(0.62, 0.16, 0.02), red, x + s * 1.51, y + 1.6, z + 1.0, Math.PI / 2); add(new THREE.BoxGeometry(0.16, 0.62, 0.02), red, x + s * 1.51, y + 1.6, z + 1.0, Math.PI / 2); }
      add(new THREE.BoxGeometry(1.9, 0.12, 0.7), M(0x3a5a3a), x, y - 0.4, z + 0.45, 0); for (const dx of [-0.85, 0.85]) add(new THREE.BoxGeometry(0.06, 0.45, 0.06), M(0x8a8a8a), x + dx, y - 0.4, z + 0.22);   // stretcher cot
      add(new THREE.BoxGeometry(0.4, 0.3, 0.25), white, x + 1.4, y - 0.4, z + 0.15, 0); add(new THREE.BoxGeometry(0.2, 0.06, 0.26), red, x + 1.4, y - 0.4, z + 0.31, 0);   // first-aid box
      this.col.addCircle(x, y + 1.6, 1.4, { zTop: z + 1.6, kind: 'tent' });
      const med = this.addNpc(makePerson({ coat: 0xe8e6de, hatc: 0xe8e6de, backpack: false, plain: true }), x - 0.6, y - 1.4, { role: 'vendor', yaw: -Math.PI / 2 });
      Object.assign(med.userData, { medic: true, name: 'Medic Ruth', vendor: { medic: true, item: 'Patch-up', price: 0 } });
      boneProp(med, 'upperarm_l', new THREE.BoxGeometry(0.05, 0.1, 0.12), M(0xc81818), [0.32, 1.38, 0]); this.medic = med; }
    // tents (ridge tents in faded nylon) and tarp lean-tos
    for (let i = 0; i < 12; i++) { const p = pick(2.4); if (!p) continue; const [x, y] = p, z = g.at(x, y), ry = rnd() * 3;
      add(new THREE.CylinderGeometry(1.15, 1.15, 2.4, 3).rotateZ(Math.PI / 2).rotateX(-Math.PI / 2), tarp[i % tarp.length], x, y, z + 0.56, ry);
      add(new THREE.CylinderGeometry(0.55, 0.55, 2.44, 3).rotateZ(Math.PI / 2).rotateX(-Math.PI / 2), doorM, x, y, z + 0.27, ry);   // dark door openings at both ends
      this.col.addCircle(x, y, 1.2, { zTop: z + 1.4, kind: 'tent' }); }
    // barrel fires with people warming their hands
    const ft = fireTex(), barrelM = psxMaterial({ tint: 0x5a3a2a });
    for (let i = 0; i < 4; i++) { const p = pick(3.2); if (!p) continue; const [x, y] = p, z = g.at(x, y);
      add(new THREE.CylinderGeometry(0.3, 0.3, 0.9, 10), barrelM, x, y, z + 0.45); this.col.addCircle(x, y, 0.35, { zTop: z + 0.9, kind: 'barrel' });
      const fl = new THREE.Sprite(new THREE.SpriteMaterial({ map: ft, blending: THREE.AdditiveBlending, fog: false, depthWrite: false, transparent: true })); fl.position.copy(V(x, y, z + 1.35)); fl.scale.set(0.9, 1.3, 1); this.grp.add(fl);
      const glow = new THREE.Mesh(new THREE.CircleGeometry(3.2, 20).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xff8a30, transparent: true, opacity: 0.16, blending: THREE.AdditiveBlending, fog: false, depthWrite: false }));
      glow.position.copy(V(x, y, z + 0.06)); this.grp.add(glow); this.fires.push({ fl, glow, x, y, z, ph: rnd() * 6 });
      for (let k = 0; k < 2 + (i % 2); k++) { const a = rnd() * 6.28; this.addNpc(makePerson(), x + Math.cos(a) * 1.1, y + Math.sin(a) * 1.1, { role: 'civ', yaw: a + Math.PI, idle: true }); } }
    // crates, a shopping cart or two, a jerry-can pile
    for (let i = 0; i < 10; i++) { const p = pick(0.8); if (!p) continue; const [x, y] = p, z = g.at(x, y); add(new THREE.BoxGeometry(0.7, 0.55, 0.7), wood, x, y, z + 0.27, rnd() * 3); }
    // wandering campers
    for (let i = 0; i < 14; i++) { const p = pick(0.6); if (!p) continue; this.addNpc(makePerson(), p[0], p[1], { role: 'civ', wander: true, range: 18 }); }
    // gate guards at the Sask Cres E entrance + a few campers out front of the Penthouse
    for (const [x, y] of [[C.x0 + 4, C.y0 - 3], [C.x1 - 4, C.y0 - 3]]) this.addNpc(makePerson({ vest: true, gun: true, hatc: 0x1e1e1e }), x, y, { role: 'guard', yaw: -Math.PI / 2 });
    for (const [x, y] of [[-446, 318], [-458, 320], [-440, 296]]) this.addNpc(makePerson(), x, y, { role: 'civ', wander: true, home: [x, y], range: 9 });
  }
  addNpc(g, x, y, o = {}) {
    const z = this.ground.at(x, y); g.position.copy(V(x, y, z)); g.rotation.y = o.yaw ?? Math.random() * 6; this.scene.add(g);
    const n = Object.assign(g.userData, { x, y, home: o.home || [x, y], range: o.range || 14, role: o.role, vendor: o.vendor, wander: o.wander, idle: o.idle, hp: o.role === 'guard' || o.role === 'patrol' ? 4 : 2,
      hostile: false, fleeT: 0, tgt: null, wait: Math.random() * 4, shotT: 1, dead: false, path: o.path, pi: 0, dir: 1, line: o.line, faction: 'lanewatch' });
    this.npcs.push(g); return g;
  }
  buildPatrols() {
    const routes = [[[-334, -20], [-332, 120], [-330, 260], [-329, 425]], [[-570, 432], [-470, 431], [-360, 429], [-185, 428]], [[-560, 200], [-440, 198], [-300, 196]]];
    for (const r of routes) for (let k = 0; k < 2; k++) { const [x, y] = r[0]; this.addNpc(makePerson({ vest: true, gun: true }), x + k * 1.5, y + k, { role: 'patrol', path: r }); }
  }
  // ---------------- hordes (instanced soft walls) ----------------
  buildHordes() {
    const geos = []; const tmp = npcReady() ? null : makePerson({ hat: false }); tmp?.updateMatrixWorld(true);
    tmp?.traverse(o => { if (o.isMesh) { const gg = o.geometry.clone().applyMatrix4(o.matrixWorld); const c = new THREE.Color(o.material.color); if (o === tmp.userData.head) c.set(0x7d8a72); const n = gg.attributes.position.count, cc = new Float32Array(n * 3); for (let i = 0; i < n; i++) c.toArray(cc, i * 3); gg.setAttribute('color', new THREE.BufferAttribute(cc, 3)); geos.push(gg.toNonIndexed()); } });
    // arms forward (shamblers)
    const base = tmp ? mergeGeos(geos) : bakeZombie(); this.hordeGeo = base;   // rigged build: one posed player-model zombie, instanced
    const mk = (name, pts, w, count, spill, msg) => {
      const L = []; let tot = 0; for (let i = 0; i < pts.length - 1; i++) { const d = Math.hypot(pts[i + 1][0] - pts[i][0], pts[i + 1][1] - pts[i][1]); L.push(d); tot += d; }
      const im = new THREE.InstancedMesh(base, new THREE.MeshBasicMaterial({ vertexColors: true }), count); im.frustumCulled = false; im.userData.noCast = true; this.grp.add(im);
      const ag = []; const col = new THREE.Color();
      for (let k = 0; k < count; k++) {
        let d = Math.random() * tot, i = 0; while (i < L.length - 1 && d > L[i]) { d -= L[i]; i++; } const a = pts[i], b = pts[i + 1], t = d / L[i];
        const ux = (b[0] - a[0]) / L[i], uy = (b[1] - a[1]) / L[i], off = (Math.random() - 0.5) * w;
        const x = a[0] + (b[0] - a[0]) * t - uy * off, y = a[1] + (b[1] - a[1]) * t + ux * off, z = a[2] != null ? a[2] + (b[2] - a[2]) * t : this.ground.at(x, y);
        ag.push({ x, y, z, yaw: Math.random() * 6.28, ph: Math.random() * 6, s: 0.92 + Math.random() * 0.16 });
        im.setColorAt(k, tmp ? col.setHSL(0.15 + Math.random() * 0.1, 0.15, 0.35 + Math.random() * 0.4) : col.setHSL(Math.random(), 0.18, 0.62 + Math.random() * 0.38));
      }
      this.hordes.push({ name, pts, w, im, ag, spill, msg }); this.setHorde(this.hordes[this.hordes.length - 1], 0);
    };
    this.mkHorde = mk;
    for (const nm of ['Broadway Bridge', 'University Bridge']) {
      const decks = this.S.bridges.filter(b => b.n === nm); if (!decks.length) continue;
      let d0 = decks[0].pts.map(p => [p[0], p[1], p[2]]); if (nm === 'Broadway Bridge') d0 = d0.slice(Math.floor(d0.length * 0.3));   // south 30% of the deck kept clear: the approach and first span are playable (drive/skate), the packed horde starts mid-river mk(nm, d0, (decks[0].w || 12) + 10, nm === 'Broadway Bridge' ? 420 : 300);
    }
    // the horde spills off the Broadway Bridge onto the north end of Broadway Ave (a soft wall across the approach)
    const bw = this.S.roads.filter(r => r.n === 'Broadway Avenue' && !r.br).flatMap(r => r.pts).filter(p => p[1] > 575 && p[1] < 652).sort((a, b) => a[1] - b[1]).map(p => [p[0], p[1]]);
    // (2009 north-end rebuild) the approach spill is gone: Broadway north of 12th is a playable street now; the horde is on the deck mid-river
    void bw;
  }
  setHorde(h, t) {
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), s = new THREE.Vector3(), P = this.player;
    h.ag.forEach((a, k) => { const sway = Math.sin(t * 1.3 + a.ph) * 0.12, near = Math.hypot(P.p.x - a.x, P.p.y - a.y) < 40;
      const yaw = near ? Math.atan2(P.p.y - a.y, P.p.x - a.x) : a.yaw; e.set(sway * 0.4, yaw, sway); q.setFromEuler(e); s.set(a.s, a.s, a.s);
      m4.compose(V(a.x, a.y, a.z + Math.abs(Math.sin(t * 2 + a.ph)) * 0.04), q, s); h.im.setMatrixAt(k, m4); });
    h.im.instanceMatrix.needsUpdate = true;
  }
  hordeDist(h, x, y) { let best = 1e9, bz = 0; for (let i = 0; i < h.pts.length - 1; i++) { const a = h.pts[i], b = h.pts[i + 1], dx = b[0] - a[0], dy = b[1] - a[1], L2 = dx * dx + dy * dy || 1, t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (y - a[1]) * dy) / L2)), d = Math.hypot(x - a[0] - dx * t, y - a[1] - dy * t); if (d < best) { best = d; bz = a[2] != null ? a[2] + (b[2] - a[2]) * t : null; } } return { d: best, z: bz }; }
  // ---------------- ambient zombies ----------------
  // ---- night: lanterns, fire barrels (lit only after dark), embers, survivor flashlights ----
  night() { return window.__DAY?.n || 0; }
  makeLantern(x, y, z) {
    const g = new THREE.Group(), body = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.24, 0.16), new THREE.MeshBasicMaterial({ color: 0x3a3226 })), glass = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.15, 0.11), new THREE.MeshBasicMaterial({ color: 0xffd890 }));
    const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex(), color: 0xffb860, blending: THREE.AdditiveBlending, fog: false, depthWrite: false, transparent: true, opacity: 0 })); glow.scale.set(1.4, 1.4, 1);
    g.add(body, glass, glow); g.position.copy(V(x, y, z)); this.grp.add(g);
    const L = { g, glass, glow, pos: g.position.clone(), col: new THREE.Color(1.0, 0.68, 0.32), r: 7, k: () => this.night() * 0.9 };
    window.__DAY?.addLight(L); return L;
  }
  nightStep(t, dt) {
    const n = this.night(), lit = n > 0.15;
    for (const f of this.fires) {
      if (!f.light) { f.light = { pos: V(f.x, f.y, f.z + 1.3), col: new THREE.Color(1.0, 0.5, 0.16), r: 11, k: () => this.night() * f.k }; window.__DAY?.addLight(f.light); }
      f.k = 0.8 + Math.sin(t * 11 + f.ph) * 0.12 + Math.sin(t * 27 + f.ph * 2) * 0.08; f.fl.visible = lit; f.glow.visible = lit; f.glow.material.opacity = (0.18 + 0.08 * f.k) * Math.min(1, n * 1.5);
    }
    for (const L of this.lanterns) { L.glow.material.opacity = 0.55 * n; L.glass.material.color.setHex(n > 0.2 ? 0xffd890 : 0x8a8478); }
    // embers: one pooled Points cloud over every lit barrel
    if (!this.embers && this.fires.length) { const N = this.fires.length * 10, geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(N * 3), 3));
      this.embers = new THREE.Points(geo, new THREE.PointsMaterial({ color: 0xffa040, size: 0.07, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, fog: false, depthWrite: false })); this.embers.frustumCulled = false; this.grp.add(this.embers);
      this.emb = Array.from({ length: N }, (_, i) => ({ f: this.fires[i % this.fires.length], a: Math.random() * 6.28, life: Math.random() * 2 })); }
    if (this.embers) { this.embers.visible = lit; if (lit) { const a = this.embers.geometry.attributes.position.array;
      this.emb.forEach((e, i) => { e.life += dt; if (e.life > 2) { e.life = 0; e.a = Math.random() * 6.28; } const r = 0.15 + e.life * 0.12, p = V(e.f.x + Math.cos(e.a + e.life) * r, e.f.y + Math.sin(e.a + e.life) * r, e.f.z + 1.1 + e.life * 1.1); a[i * 3] = p.x; a[i * 3 + 1] = p.y; a[i * 3 + 2] = p.z; });
      this.embers.geometry.attributes.position.needsUpdate = true; } }
    // survivor flashlights: cone beam + a light pool on the ground ahead
    const on = n > 0.45;
    for (const g of this.npcs) { const u = g.userData; if (u.dead || u.role === 'vendor' || u.idle) continue;
      if (!u.beam && on) { u.beam = makeBeam(); g.add(u.beam); u.fl = { col: new THREE.Color(0.75, 0.75, 0.62), r: 6, k: () => (u.beam.visible && !u.dead && g.parent ? 0.8 : 0), pos: () => { const f = g.rotation.y; return V(u.x + Math.cos(f) * 3.5, u.y + Math.sin(f) * 3.5, this.ground.at(u.x, u.y) + 0.4); } }; window.__DAY?.addLight(u.fl); }
      if (u.beam) u.beam.visible = on; }
  }
  spawnAmbient() {
    if (window.__CENSUS?.on) return;   // m24: the census (census.js) streams the whole 2009 city instead
    const P = this.player, n = this.roadPts.length; if (!n) return;
    for (let tries = 0; tries < 12; tries++) {
      const [x, y] = this.roadPts[Math.floor(Math.random() * n)], d = Math.hypot(x - P.p.x, y - P.p.y); if (d < 32 || d > 75) continue;
      if (tomAt(x, y, TOM_RADIUS * 2)) continue; if (this.spawnBlock?.(x, y)) continue; if (inLWTurf(x, y) && Math.random() < 0.6) continue; const z = zoneAt(x, y), cnt = this.zombies.filter(q => !q.userData.dead && q.userData.zone === z).length; if (cnt >= CAP[z]) continue;
      const g = makeZombie(), ox = (Math.random() - 0.5) * 6, oy = (Math.random() - 0.5) * 6; g.position.copy(V(x + ox, y + oy, this.ground.at(x + ox, y + oy)));
      Object.assign(g.userData, { x: x + ox, y: y + oy, zone: z, speed: z === 'heavy' ? 1.0 + Math.random() * 0.5 : 0.8, aggro: z === 'heavy' ? 18 : 13, biteT: 0, dead: false, wx: 0, wy: 0, wt: 0, ambient: true });
      this.scene.add(g); this.zombies.push(g); return;
    }
  }
  spawnAt(x, y) { const g = makeZombie(); g.position.copy(V(x, y, this.ground.at(x, y))); Object.assign(g.userData, { x, y, zone: zoneAt(x, y), speed: 0.8, aggro: 13, biteT: 0, dead: false, wx: 0, wy: 0, wt: 0, ambient: true }); this.scene.add(g); this.zombies.push(g); return g; }   // QA / scripted spawns
  killZombie(z, by, from, power = 1.2) { const u = z.userData; if (u.dead) return; u.dead = true; const f = from || this.player.p; { const zx = u.x ?? z.position.x, zy = u.y ?? -z.position.z, l = Math.hypot(zx - f.x, zy - f.y) || 1; initBlood(this.scene, this.ground); spray(zx, zy, this.ground.at(zx, zy) + 1.3, 'zombie', (zx - f.x) / l, (zy - f.y) / l); setTimeout(() => pool(zx, zy, 'zombie'), 700); } ragdollStart(z, f.x, f.y, power); if (by === 'player') { this.loot(u); this.revive(); }
    if (power >= 1.9 && u.rig && Math.random() < 0.55) { initGore(this.scene, this.ground); const L = ['armL', 'armR', 'legL', 'legR']; sever(z, L[Math.floor(Math.random() * 4)], f, { power, full: true }); if (Math.random() < 0.3) sever(z, L[Math.floor(Math.random() * 4)], f, { power }); } }
  // t368u faction loot: a killed NPC sometimes drops a worn gun (weapons.js LOOT tables) + a few rounds. Walk over it to take it.
  dropLoot(n) { const u = n.userData; if (u.noLoot) return; const tab = u.raider ? 'raider' : u.faction === 'marquee' ? 'marquee' : u.faction === 'kestrel' || u.role === 'guard' || u.role === 'patrol' ? 'lanewatch' : u.faction === 'clowns' ? null : 'civ';
    if (!tab) return; window.__CONT?.addBody(n); }   // M9c: the body itself is searchable (faction gun / ammo / cash — containers.js)
  dropItem(name, x, y, cond = lootCond(name)) { this.drops ??= []; const g = new THREE.Group(), it = ITEMS[name] || {}, L = 0.25 + 0.22 * Math.max(it.w || 1, it.h || 1);
    const m = new THREE.Mesh(new THREE.BoxGeometry(L, 0.07, 0.12), new THREE.MeshBasicMaterial({ color: 0x1c1c1e })); g.add(m); const s = new THREE.Mesh(new THREE.BoxGeometry(L * 0.4, 0.05, 0.1), new THREE.MeshBasicMaterial({ color: 0x6a4224 })); s.position.x = -L * 0.32; s.position.y = 0.01; g.add(s);
    g.position.copy(V(x, y, this.ground.at(x, y) + 0.05)); g.rotation.y = Math.random() * 6; this.scene.add(g); const d = { x, y, n: name, c: cond, g, t: this.t }; this.drops.push(d); return d; }
  stepDrops() { if (!this.drops?.length) return; const P = this.player;
    for (const d of [...this.drops]) { if (this.t - d.t > 600) { this.scene.remove(d.g); this.drops.splice(this.drops.indexOf(d), 1); continue; } d.g.rotation.y += 0.02;
      if (Math.hypot(d.x - P.p.x, d.y - P.p.y) < 1.4 && !P.driving) { this.scene.remove(d.g); this.drops.splice(this.drops.indexOf(d), 1); this.MS.give(d.n, d.c);
        const W = window.__weaponOf?.(d.n); if (W?.clip) { P.ammo ??= {}; const a = P.ammo[W.key] ??= { clip: 0, res: 0 }; const k = 2 + Math.floor(Math.random() * W.clip); if (a.res !== Infinity) a.res += k; } sfx('buy'); } } }
  // zombie loot: cash every kill, sometimes rounds for your gun, rarely a vest
  loot(u) { const S = this.SV, c = 8 + Math.floor(Math.random() * 28); S.cash += c; let t = `+${c} caps`;
    const W = window.__weaponInfo?.(this.player); if (W?.clip && W.key !== '22' && Math.random() < 0.35) { const n = 2 + Math.floor(Math.random() * W.clip * 0.4); W.ammo.res += n; t += ` · +${n} rounds`; }
    if (Math.random() < 0.05) { this.armor = Math.min(100, this.armor + 25); S.armor = this.armor; t += ' · vest scrap +25 armor'; }
    Save.save(S); this.MS.pop(t, '#7dff7a'); }
  // ---------------- damage / death ----------------
  hurt(n, why, limb) {
    if (window.__TITLE) return;
    if (this.dead || this.godT > this.t) return; const ab = Math.min(this.armor, n); this.armor -= ab; n -= ab; this.SV.armor = this.armor; this.lastHurt = this.t;
    document.body.classList.add('hurt'); setTimeout(() => document.body.classList.remove('hurt'), 160);
    if (this.downed) { this.downed.dmg += n; if (n >= 1 && Math.random() < 0.3) this.MS.pop(`-${n} ${why || ''}`.trim(), '#ff5040'); if (this.downed.dmg > 45) this.endStand(why); return; }
    this.player.flinch?.(n >= 30); this.hp -= n; this.MS.pop(`-${n} ${why || ''}`.trim(), '#ff5040'); window.__CRIP?.hit(n, why, limb);
    if (this.hp <= 0) { if (this.canStand(why)) this.startStand(why); else this.die(why); }
  }
  // FINAL STAND (M3): at 0 HP on foot you go down instead of dying — sat on the ground, still shooting. Kill anything in the next
  // 15 s to get a second wind (30 HP); bleed out, or take 45 more damage, and it's over. One per minute.
  canStand(why) { const P = this.player; return why && !P.driving && !this.MS.blocking && !window.__TITLE && this.t > (this.standCd || 0) && !/fell|drown|horde/i.test(why); }
  startStand(why) { const P = this.player; this.hp = 1; this.downed = { t: 15, dmg: 0, why }; P.downed = true; if (P.mode === 'skate') { P.mode = 'walk'; P.sub = 'ground'; } this.MS.pop('FINAL STAND — kill something to get back up!', '#ff4030'); sfx('moan', 0.6); window.__CRIP?.standUI(15, true); }
  endStand(why) { this.player.downed = false; this.downed = null; window.__CRIP?.standUI(0, false); this.die(why || 'Bled out'); }
  revive() { if (!this.downed) return; const P = this.player; P.downed = false; this.downed = null; this.hp = 30; this.godT = this.t + 2; this.standCd = this.t + 60; window.__CRIP?.standUI(0, false); this.MS.pop('SECOND WIND', '#7dff7a'); }
  die(why, title) {
    this.dead = true; this.hp = 0; if (this.downed) { this.downed = null; this.player.downed = false; window.__CRIP?.standUI(0, false); } const lost = Math.floor(this.SV.cash * 0.25); this.SV.cash -= lost; Save.save(this.SV);
    this.wasted.innerHTML = `<h1>${title || 'OVERRUN'}</h1><p>${why || ''}</p><p class="k">You come to on Darlene's couch at the Penthouse.${lost ? ` Lost ${lost} caps.` : ''}</p>`; this.wasted.style.display = 'block';
    if (this.MS.active) this.MS.fail('You went down. ' + (why || ''));
    this.onDeath?.();
    setTimeout(() => { this.wasted.style.display = 'none'; this.dead = false; this.hp = 100; this.godT = this.t + 3; this.respawn?.();
      for (const z of this.zombies) this.scene.remove(z); this.zombies = []; for (const n of this.npcs) if (!n.userData.dead) { n.userData.hostile = false; n.userData.fleeT = 0; } }, 3500);
  }
  // ---------------- provocation ----------------
  attackNpc(n, melee, hit) {
    const u = n.userData; if (u.dead || u.essential) return;
    if (u.onHit) { u.onHit(n, melee, hit, this); return; }   // bespoke NPCs (swordsman.js)
    // limb hits (M3): ranged shots (and machete swings) can take an arm or leg off; the target stays up for this hit
    let cut = null, head = false; const W = window.__weaponInfo?.(this.player), big = W?.big ?? /frost|shotgun|lmg|rifle/.test(W?.key || ''), cnd = window.__heldCond?.(this.player) ?? 100, MEL = melee ? meleeOf(cnd > 0 ? this.player.weapon() : '') : null, blade = MEL?.cls === 'sharp';
    if ((!melee || blade) && hit && u.rig) { const lb = limbOfHit(hit); initGore(this.scene, this.ground);
      if (lb && lb !== 'torso' && lb !== 'head' && !(blade && lb.startsWith('leg') && !MEL.legs) && Math.random() < (big ? 0.8 : blade ? MEL.cut : 0.45) && sever(n, lb, this.player.p, { power: big ? 2 : 1 })) cut = lb;
      else if (((lb === 'head' && big && Math.random() < 0.6) || (blade && Math.random() < (MEL.head || 0))) && sever(n, 'head', this.player.p, { power: 2 })) head = true; }
    if (melee && MEL?.pop && hit && u.rig && !head) { initGore(this.scene, this.ground); const lb = limbOfHit(hit); if ((lb === 'head' || this.player.sprint || Math.random() < MEL.pop) && sever(n, 'head', this.player.p, { power: 2.6 })) { head = true; this.MS.pop('HEAD POP!', '#ff5050'); } }   // t365u: the hockey stick pops heads
    if (melee && this.player.weapon()) window.__wearHeld?.(this.player, MEL.cls ? 1 : 0.3);   // t367u melee wear
    u.hp -= head ? 99 : melee ? MEL.dmg : Math.max(1, Math.round((W?.dmg || 2) * condDmg(cnd))); if (cut && u.hp <= 0) u.hp = 1;
    if (cut) this.MS.pop(cut.startsWith('leg') ? (u.crawl ? 'LEG OFF — CRAWLER' : 'LEG OFF — FINAL STAND') : 'ARM OFF', '#ff7050'); sfx(melee ? 'thud' : 'shot'); const fac = u.faction || 'lanewatch'; { const bk = fac === 'clowns' ? 'clown' : 'human', pp = this.player.p, l = Math.hypot(u.x - pp.x, u.y - pp.y) || 1; initBlood(this.scene, this.ground); spray(u.x, u.y, this.ground.at(u.x, u.y) + 1.3, bk, (u.x - pp.x) / l, (u.y - pp.y) / l); if (u.hp <= 0) setTimeout(() => pool(u.x, u.y, bk), 700); }
    const killed = u.hp <= 0; this.repHit(killed ? -25 : -10, fac);
    if (killed) { this.revive(); u.dead = true; ragdollStart(n, this.player.p.x, this.player.p.y, melee ? 0.6 : 1); this.dropLoot?.(n); this.MS.pop(fac === 'clowns' ? 'KILLER CLOWN DOWN' : fac === 'marquee' ? 'YOU KILLED AN OMERTA MEMBER' : fac === 'midway' ? 'YOU KILLED A FURRY' : fac === 'naturists' ? 'YOU KILLED A NATURIST' : u.role === 'civ' || u.role === 'vendor' ? 'YOU KILLED A SURVIVOR' : 'YOU KILLED A LANE WATCH GUARD', '#ff5040'); }
    for (const m of this.npcs) { const w = m.userData; if (w.dead || (w.faction || 'lanewatch') !== fac) continue; if (Math.hypot(w.x - u.x, w.y - u.y) < 28) { if (w.role === 'guard' || w.role === 'patrol') w.hostile = true; else w.fleeT = 18; } }
    if (!killed) { if (u.role === 'guard' || u.role === 'patrol') u.hostile = true; else u.fleeT = 18; reactHit(n, this.player.p.x, this.player.p.y, melee ? 0.7 : 0.45, limbOfHit(hit) === 'head'); }
  }
  repHit(v, fac = 'lanewatch') { if (fac === 'clowns') return; const S = this.SV, F = FACTIONS[fac] || FACTIONS.lanewatch; S.rep[fac] = Math.max(-100, Math.min(100, (S.rep[fac] || 0) + v)); Save.save(S); this.MS.pop(`${F.name} ${v} → ${S.rep[fac]} (${repTier(S.rep[fac])})`, F.color); }
  // per faction: Killer Clowns always shoot on sight; everyone else once your standing with them drops to -25 (the Omerta then
  // behaves like a raider crew hunting you)
  hostileOnSight(fac = 'lanewatch') { if (fac === 'clowns') return true; return (this.SV.rep[fac] || 0) <= -25; }
  // ---------------- talk / trade ----------------
  nearestNpc(r = 2.6) { const P = this.player; let best = null, bd = r; for (const n of this.npcs) { const u = n.userData; if (u.dead || u.hostile || u.fleeT > 0) continue; const d = Math.hypot(u.x - P.p.x, u.y - P.p.y); if (d < bd) { bd = d; best = n; } } return best; }
  key(e) {
    if (this.MS.blocking || this.dead || this.player.driving) return;
    if (e.code === 'KeyT') { const n = this.nearestNpc(); if (!n) return; e.stopImmediatePropagation(); this.talk(n); }
    else if (this.offer?.menu && /^Digit[1-5]$/.test(e.code) && this.offer.menu[+e.code.slice(5) - 1]) { e.stopImmediatePropagation(); this.buyTom(this.offer.menu[+e.code.slice(5) - 1]); }
    else if (e.code === 'KeyB' && this.offer?.menu) { e.stopImmediatePropagation(); this.buyTom(this.offer.menu[0]); }
    else if (e.code === 'KeyB' && this.offer?.shop) { e.stopImmediatePropagation(); window.__INV?.trade(this.offer.shop); }   // t368u gun counters: TRADE tab
    else if (e.code === 'KeyB' && this.offer) { e.stopImmediatePropagation(); this.buy(this.offer); }
    else if (e.code === 'KeyH') { this.useHeal(); }
  }
  talk(n) {
    const u = n.userData, P = this.player; if (u.onTalk) { u.onTalk(n, this); return; } n.rotation.y = Math.atan2(P.p.y - u.y, P.p.x - u.x);
    if (this.hostileOnSight()) { this.MS.dlg.play([['guard', "We know what you did. Walk away while you still can."]]); return; }
    if (u.medic) { this.medicTalk(n); return; }
    if (u.vendor?.tom) { this.MS.dlg.play([['tom', tomLine()]], () => { this.offer = u.vendor; this.offerT = this.t; }); return; }
    if (u.vendor?.vlad) { this.MS.dlg.play(pickVladLine(), () => { this.offer = u.vendor; this.offerT = this.t; }); return; }   // vlad.js: random pool (incl. the 2-page fish joke)
    if (u.role === 'vendor') { this.MS.dlg.play(u.vendor.lines, () => { this.offer = u.vendor; this.offerT = this.t; }); return; }
    if (u.line && (u.name || u.voice)) { const L = Array.isArray(u.line) ? u.line[Math.floor(Math.random() * u.line.length)] : u.line; this.MS.dlg.play([[u.voice || 'guild', L, u.name]]); return; }   // named NPCs (e.g. The Omerta)
    if (u.role === 'guard' || u.role === 'patrol') { this.MS.dlg.play([['guard', GUARD_LINES[Math.floor(Math.random() * GUARD_LINES.length)]]]); return; }
    const L = CIV_LINES[Math.floor(Math.random() * CIV_LINES.length)]; this.MS.dlg.play([[L[1], L[0]]]);
  }
  // Medic Ruth: $45 per crippled limb, $15 per bruised one, $1 per 2 HP missing
  medicQuote() { const C = window.__CRIP, cr = C?.crippled() || [], inj = (C?.injured() || []).filter(l => !cr.includes(l)); return { cr, inj, price: cr.length * 45 + inj.length * 15 + Math.ceil((100 - this.hp) / 2) }; }
  medicTalk(n) { const q = this.medicQuote();
    if (q.price <= 0) { this.MS.dlg.play([['guild', "You're in one piece. Keep it that way — and keep your arms up when they lunge.", 'Medic Ruth']]); return; }
    const what = q.cr.length ? `${q.cr.length} crippled limb${q.cr.length > 1 ? 's' : ''}` : 'cuts and bruises';
    this.MS.dlg.play([['guild', `Sit. Let me see... ${what}. I can splint and stitch that for ${q.price} caps. Supplies don't grow on trees out here.`, 'Medic Ruth']], () => { this.offer = { medic: true, item: 'Patch-up', price: q.price }; n.userData.vendor = this.offer; this.offerT = this.t; }); }
  buy(v) {
    const S = this.SV;
    if (v.medic) { const q = this.medicQuote(); if (S.cash < q.price) { this.MS.pop(`Need ${q.price} caps (have ${S.cash} caps)`, '#ff9040'); return; } S.cash -= q.price; Save.save(S); this.hp = 100; window.__CRIP?.healAll(); sfx('buy'); this.MS.pop(`Patched up (−${q.price} caps) · limbs mended · full HP`, '#80e080'); this.offer = null; return; } if (S.cash < v.price) { this.MS.pop(`Need ${v.price} caps (have ${S.cash} caps)`, '#ff9040'); return; }
    S.cash -= v.price; sfx('buy');
    if (v.armor) { this.armor = Math.min(100, this.armor + v.armor); S.armor = this.armor; Save.save(S); this.MS.pop(`Vest on: +${v.armor} armor (−${v.price} caps)`, '#80c0ff'); return; }
    S.inv[v.item] = (S.inv[v.item] || 0) + 1; Save.save(S); this.MS.pop(`Bought ${v.item} (−${v.price} caps)`);
  }
  buyTom(m) {
    const S = this.SV; if (S.cash < m.price) { this.MS.pop(`Need ${m.price} caps (have ${S.cash} caps)`, '#ff9040'); return; }
    S.cash -= m.price; sfx('buy');
    if (m.coffee) { this.hp = Math.min(100, this.hp + m.heal); this.player.coffeeT = 45; this.MS.pop(`${m.item} +${m.heal} HP · push boost 45s`, '#ffd040'); }
    else if (m.instant) { this.hp = Math.min(100, this.hp + m.heal); this.MS.pop(`${m.item} (−${m.price} caps) +${m.heal} HP`, '#ffd040'); }
    else { S.inv[m.item] = (S.inv[m.item] || 0) + 1; this.MS.pop(`Bought ${m.item} (−${m.price} caps) · H to eat`); }
    Save.save(S);
  }
  useHeal() {
    const S = this.SV, order = [...VENDORS, ...TOM_MENU.filter(m => !m.coffee)].filter(v => v.heal > 0).sort((a, b) => b.heal - a.heal);
    const it = order.find(v => S.inv[v.item] > 0); if (!it || this.hp >= 100) return;
    S.inv[it.item]--; this.hp = Math.min(100, this.hp + it.heal); Save.save(S); this.MS.pop(`${it.item} +${it.heal} HP`, '#80e080');
  }
  // m27 (t424u Dead Rising): NOISE draws the dead. Gunshots (silenced guns barely), thrown junk smashing, a running engine, and at night
  // headlights; zombies that can't see you walk to the latest noise in earshot. this.noise(x, y, r) is also used by props.js.
  noise(x, y, r = 30) { (this.noises ||= []).push({ x, y, r, t: this.t }); if (this.noises.length > 12) this.noises.shift(); }
  hearNoise(u) { let best = null, bd = 1e9; for (const n of this.noises || []) { if (this.t - n.t > 7) continue; const d = Math.hypot(n.x - u.x, n.y - u.y); if (d < n.r && d < bd) { bd = d; best = n; } } return best; }
  // GRAB (Dead Rising): a zombie that reaches you on foot latches on; mash any key / button to shake it off before it bites
  startGrab(z) { const P = this.player, u = z.userData; this.grabbed = { z, t: 0, need: 7 + Math.round(3 * this.night()), dur: 1.7 }; P.grabbed = true; P.mash = 0; P.grabYaw = Math.atan2(u.y - P.p.y, u.x - P.p.x); u.atkT = 1.8; u.grabbing = true;
    this.MS.pop('GRABBED! — MASH ANY KEY TO SHAKE IT OFF', '#ff5040'); sfx('moan', 1); window.__GRABUI?.(true, 0); }
  stepGrab(dt) { const G = this.grabbed, P = this.player; if (!G) return; const u = G.z.userData; G.t += dt; const k = Math.min(1, (P.mash || 0) / G.need); window.__GRABUI?.(true, k, 1 - G.t / G.dur);
    const end = (won) => { P.grabbed = false; u.grabbing = false; u.atkT = 0; this.grabbed = null; window.__GRABUI?.(false); this.grabCd = this.t + 2.5;
      if (won) { reactHit(G.z, P.p.x, P.p.y, 1.1); this.MS.pop('SHOOK IT OFF!', '#ffd040'); sfx('thud'); }
      else { u.biteT = 1.6; this.hurt(Math.round(18 * (1 + 0.5 * this.night())), 'Bitten!'); reactHit(G.z, P.p.x, P.p.y, 0.6); } };
    if (u.dead || this.dead || P.driving) { P.grabbed = false; u.grabbing = false; this.grabbed = null; window.__GRABUI?.(false); return; }
    if (P.mash >= G.need) end(true); else if (G.t >= G.dur) end(false); }
  // ---------------- per frame ----------------
  update(dt) {
    this.t += dt; const P = this.player, t = this.t; if (P.coffeeT > 0) P.coffeeT -= dt; this.stepDrops();
    if (this.downed) { this.downed.t -= dt; window.__CRIP?.standUI(this.downed.t, true); if (this.downed.t <= 0) this.endStand('Bled out — ' + (this.downed.why || '')); }
    if (!this.dead && !this.downed && t - this.lastHurt > 6 && this.hp < 100) this.hp = Math.min(100, this.hp + dt * 4);
    this.nightStep(t, dt);
    for (const f of this.fires) { const k = 0.85 + Math.sin(t * 9 + f.ph) * 0.08 + Math.sin(t * 23 + f.ph) * 0.06; f.fl.scale.set(0.9 * k, 1.3 * (2 - k), 1); f.glow.material.opacity = 0.12 + 0.06 * k; }
    // ambient director
    this.spawnT -= dt; if (this.spawnT <= 0) { this.spawnT = 0.6; this.spawnAmbient(); }
    const blocking = this.MS.blocking;
    for (let i = this.zombies.length - 1; i >= 0; i--) {
      const z = this.zombies[i], u = z.userData;
      if (u.dead) { ragdollStep(z, dt, this.ground, this.col); if (u.deadT > 8) { window.__CENSUS?.gone(z); this.scene.remove(z); this.zombies.splice(i, 1); } continue; }
      const dx = P.p.x - u.x, dy = P.p.y - u.y, d = Math.hypot(dx, dy) + (u.zFn && Math.abs(u.zFn(u.x, u.y) - P.z) > 2.2 ? 30 : 0);   // m31: zFn = multi-level interiors (a mall's other floor doesn't aggro or bite)
      if (d > 110) { window.__CENSUS?.gone(z); this.scene.remove(z); this.zombies.splice(i, 1); continue; }
      if (reacting(u) || u.grabbing) {   // m27: flinch / knocked flat / latched on: the reaction owns the body (shove slides with collisions, no bites)
        if (u.kb && !u.grabbing) { const f = Math.max(0, 1 - dt * (u.kdT > 0 ? 3.2 : 7)), q = { x: u.x + u.kb.x * dt, y: u.y + u.kb.y * dt }; this.col.resolve(q, 0.3, u.zFn ? u.zFn(q.x, q.y) : this.ground.at(q.x, q.y), 0.4); u.x = q.x; u.y = q.y; u.kb.x *= f; u.kb.y *= f; }
        if (u.grabbing) { const P2 = this.player, a = Math.atan2(P2.p.y - u.y, P2.p.x - u.x); z.rotation.y = a; const dd = Math.hypot(P2.p.x - u.x, P2.p.y - u.y); if (dd > 0.75) { u.x += Math.cos(a) * (dd - 0.75); u.y += Math.sin(a) * (dd - 0.75); } }
        else if (u.face != null) z.rotation.y = u.face;
        z.position.copy(V(u.x, u.y, (u.zFn ? u.zFn(u.x, u.y) : this.ground.at(u.x, u.y)))); u.biteT = Math.max(u.biteT, 0.35); continue; }
      const nb = this.night(); let mx = 0, my = 0, sp = u.speed * (1 + 0.4 * nb) * (u.rig?.limp ? 0.8 : 1) * (u.rig?.lurch ? 1.45 : 1); const aggro = u.aggro * (1 + 0.25 * nb) * (u.alertT > 0 ? 1.5 : 1);   // night: 1.4x speed, 1.25x aggro range; m27 limpers slower, lurchers faster, alerted dead see further
      if (u.alertT > 0) u.alertT -= dt;
      const safe = tomAt(P.p.x, P.p.y);   // Vlad Norton's sanctuary: the dead don't aggro on anyone inside it
      // the dead hunt ALL humans: the player first, otherwise the nearest living NPC (any faction) — except inside Klaus Veen's club
      if (!(d < aggro && !blocking && !this.dead && !safe) && !window.__CLUB) { u.preyT = (u.preyT || 0) - dt; if (u.preyT <= 0) { u.preyT = 0.8; u.prey = null; let bd = aggro * 0.85; for (const m of this.npcs) { const w = m.userData; if (w.dead || w.static || w.zombie || factionOf(w) === 'clowns' || w.zAbs != null) continue; const e = Math.hypot(w.x - u.x, w.y - u.y); if (e < bd) { bd = e; u.prey = m; } } }
        const m = u.prey, w = m?.userData; if (w && !w.dead) { const ex = w.x - u.x, ey = w.y - u.y, e = Math.hypot(ex, ey) || 1; mx = ex / e; my = ey / e; u.biteN = (u.biteN || 0) - dt;
          if (e < 1.15 && u.biteN <= 0) { u.biteN = 1.0; w.fleeT = 6; if (w.essential) {} else if ((w.hp = (w.hp ?? 3) - 1) <= 0) { w.dead = true; ragdollStart(m, u.x, u.y, 0.8); this.dropLoot?.(m); u.prey = null; } } } }
      if (d < aggro && !blocking && !this.dead && !safe) { mx = dx / d; my = dy / d;
        // around corners: follow the nav-grid flow field (nav.js) instead of walking into the wall; line of sight re-checked 4x/s
        const NAV = window.__NAV; if (NAV && d > 1.2) { u.losT = (u.losT || 0) - dt; if (u.losT <= 0) { u.losT = 0.25 + Math.random() * 0.1; u.los = NAV.clear(u.x, u.y, P.p.x, P.p.y, this.ground.at(u.x, u.y)); } if (!u.los) { const f = NAV.dir(u.x, u.y); if (f) { mx = f.x; my = f.y; } } } if (Math.random() < dt * 0.15) sfx('moan', Math.max(0.2, 1 - d / 20)); }
      else if (!(mx || my) && (u.heard = this.hearNoise(u))) { const ex = u.heard.x - u.x, ey = u.heard.y - u.y, e = Math.hypot(ex, ey) || 1; if (e > 1.5) { mx = ex / e; my = ey / e; sp *= 0.85; } u.alertT = 4; }   // m27: walk to the noise
      else if (!(mx || my)) { u.wt -= dt; if (u.wt <= 0) { u.wt = 3 + Math.random() * 5; const a = Math.random() * 6.28; u.wx = Math.cos(a); u.wy = Math.sin(a); } mx = u.wx; my = u.wy; sp *= 0.3; }
      const p = { x: u.x + mx * sp * dt, y: u.y + my * sp * dt }; this.col.resolve(p, 0.3, u.zFn ? u.zFn(p.x, p.y) : this.ground.at(p.x, p.y), 0.4);
      const th = tomAt(u.x, u.y);
      if (th) { u.x += (u.x - th.s.x) / (th.d || 1) * u.speed * dt; u.y += (u.y - th.s.y) / (th.d || 1) * u.speed * dt; mx = (u.x - th.s.x); my = (u.y - th.s.y); }   // shuffle back out
      else if (tomAt(p.x, p.y)) { u.wt = 0; }
      else if (zoneAt(p.x, p.y) === 'camp' && zoneAt(u.x, u.y) !== 'camp') { u.wt = 0; } else { u.x = p.x; u.y = p.y; }
      if (mx || my) z.rotation.y = Math.atan2(my, mx);
      u.ph += dt * (d < u.aggro ? 5 : 1.5); u.legL.rotation.z = Math.sin(u.ph) * 0.4; u.legR.rotation.z = -Math.sin(u.ph) * 0.4;
      z.position.copy(V(u.x, u.y, (u.zFn ? u.zFn(u.x, u.y) : this.ground.at(u.x, u.y))));
      u.biteT -= dt;
      if (P.driving) { if (d < 2.2 && Math.abs(P.carV || 0) > 3) { this.killZombie(z, 'player', { x: u.x - Math.cos(P.yaw) * 2, y: u.y - Math.sin(P.yaw) * 2 }, 2.6); this.MS.pop('ROADKILL'); } }
      else if (P.mode === 'skate' && d < 1.3 && (P.v > 5.5 || (P.sub === 'air' && (P.vz || 0) < -1.5))) { this.killZombie(z, 'player', { x: P.p.x - Math.cos(P.yaw), y: P.p.y - Math.sin(P.yaw) }, 2.0); this.MS.pop(P.sub === 'air' ? 'BOARD STOMP' : 'BOARD SLAM'); }
      else if (d < 0.95 && u.biteT <= 0 && P.sub !== 'air' && !blocking && P.mode === 'walk' && !u.crawl && !this.grabbed && !(this.grabCd > this.t) && !this.downed && !P.hang) this.startGrab(z);   // m27 Dead Rising grab
      else if (d < 0.95 && u.biteT <= 0 && P.sub !== 'air' && !blocking && !this.grabbed) { u.atkT = 0.9; u.biteT = (u.lost?.armL && u.lost?.armR) ? 2.4 : 1.3; this.hurt(Math.round((u.crawl ? 12 : 20) * (1 + 0.5 * nb)), u.crawl ? 'Bitten on the ankle!' : 'Bitten!', u.crawl ? 'leg' : null); if (P.mode === 'skate' && P.bail) P.bail('Grabbed!'); }
    }
    this.stepGrab(dt);
    // m27: crowd density for the layered groan bed (ambience.js), engine noise + night headlights draw the dead
    this.densT = (this.densT || 0) - dt; if (this.densT <= 0) { this.densT = 0.5; let n = 0, nn = 0; for (const z of this.zombies) { const w = z.userData; if (w.dead) continue; const e = Math.hypot(w.x - P.p.x, w.y - P.p.y); if (e < 30) n++; if (e < 12) nn++; } window.__ZDENS = { n, near: nn, hordes: this.hordes.some(h => h.ag.length && this.hordeDist(h, P.p.x, P.p.y).d < 90) };
      const va = window.__VEH?.active; if (P.driving && va && Math.abs(P.carV || 0) > 1) { this.noise(va.x ?? P.p.x, va.y ?? P.p.y, 22); if (this.night() > 0.5) this.noise((va.x ?? P.p.x) + Math.cos(P.yaw) * 18, (va.y ?? P.p.y) + Math.sin(P.yaw) * 18, 26); } }
    // hordes
    for (const h of this.hordes) {
      const near = h.ag.length && Math.hypot(h.ag[0].x - P.p.x, h.ag[0].y - P.p.y) < 600; if (near) this.setHorde(h, t);
      const { d, z } = this.hordeDist(h, P.p.x, P.p.y), onIt = d < h.w / 2 + 0.5 && (z == null || Math.abs(P.z - z) < 4);
      if (onIt && !this.dead) { this.hurt(Math.ceil(70 * dt), ''); if (this.hp <= 0) {} if (Math.random() < dt * 3) sfx('moan', 1); }
      else if (d < h.w / 2 + 25 && t > this.warnT) { this.warnT = t + 6; this.MS.pop(h.msg || 'TURN BACK — the bridge is a wall of the dead', '#ff7040'); sfx('moan', 0.8); }
    }
    // survivors
    const hostileAll = this.hostileOnSight();
    let talkable = null;
    for (const n of this.npcs) {
      const u = n.userData; if (u.dead) { if (u.deadT < 6) ragdollStep(n, dt, this.ground, this.col); continue; }
      const dx = P.p.x - u.x, dy = P.p.y - u.y, dp = Math.hypot(dx, dy); let mx = 0, my = 0, sp = 1.3, face = null;
      const armed = u.role === 'guard' || u.role === 'patrol';
      if (armed && (u.hostile || (this.hostileOnSight(u.faction || 'lanewatch') && dp < 22)) && !this.dead && !window.__NOGUN) {
        face = Math.atan2(dy, dx); if (dp > 12) { mx = dx / dp; my = dy / dp; sp = 2.6; }
        u.shotT -= dt; if (u.shotT <= 0 && dp < 18) { u.shotT = 1.3 + Math.random() * 0.4; sfx(u.laser ? 'laser' : 'shot', 0.8); this.flash(n, P.p.x, P.p.y, P.z + 1.2); if (Math.random() < (P.driving ? 0.2 : 0.4)) this.hurt(15, u.role === 'guard' ? 'Shot by a camp guard' : 'Shot by a patrol'); }
      } else if (u.fleeT > 0) { u.fleeT -= dt; if (dp < 30) { mx = -dx / dp; my = -dy / dp; sp = 3.2; } }
      else if (armed) {
        // patrols: walk the route; stop and shoot any ambient zombie within 20 m
        // targets: the dead, plus any NPC of a faction this one is at war with (FACTION_WAR: Lane Watch vs Omerta + clowns, ...)
        const myF = factionOf(u), zr = ZOMBIE_DEFENCE_ONLY.has(myF) ? 6 : 20;   // the Omerta only shoots the dead when they get close
        let tz = null, td = zr, tn = null; for (const z of this.zombies) { const w = z.userData; if (w.dead) continue; const dz = Math.hypot(w.x - u.x, w.y - u.y); if (dz < td) { td = dz; tz = z; } }
        const war = FACTION_WAR[myF], pw = PREY[myF] || {}; if (war && !window.__NOGUN) for (const m of this.npcs) { const w = m.userData; if (m === n || w.dead || w.essential) continue; const wf = factionOf(w);
          if (!war.includes(wf) && w.hostileTo !== n && !(wf === 'clowns' && u.hostileTo === m)) continue; if (myF === 'marquee' && wf === 'clowns' && u.hostileTo !== m) continue;
          const dn = Math.hypot(w.x - u.x, w.y - u.y) * (pw[wf] ?? 1); if (dn < Math.min(td, 24)) { td = dn; tn = m; tz = null; } }
        const tgt = tz || tn;
        if (tgt) { face = Math.atan2(tgt.userData.y - u.y, tgt.userData.x - u.x); u.shotT -= dt; if (u.shotT <= 0) { u.shotT = 1.0 + Math.random() * 0.6; sfx(u.laser ? 'laser' : 'shot', Math.max(0.15, 1 - Math.hypot(u.x - P.p.x, u.y - P.p.y) / 90)); this.flash(n, tgt.userData.x, tgt.userData.y, (tgt.userData.zAbs ?? this.ground.at(tgt.userData.x, tgt.userData.y)) + 1.1);
          if (tz) { if (Math.random() < 0.7) this.killZombie(tz, 'patrol', u, 1); } else if (Math.random() < 0.45 && (tn.userData.hp = (tn.userData.hp ?? 3) - 1) <= 0) { tn.userData.dead = true; ragdollStart(tn, u.x, u.y, 1); this.dropLoot?.(tn);
            if (myF === 'marquee' && Math.hypot(u.x - P.p.x, u.y - P.p.y) < 30) this.MS.pop(TERROR[Math.floor(Math.random() * TERROR.length)], '#7aa0d8'); } else { tn.userData.hostileTo = n; if (factionOf(tn.userData) === 'civ') tn.userData.fleeT = 8; } } }
        else if (u.path) { const w = u.path[u.pi], ex = w[0] - u.x, ey = w[1] - u.y, de = Math.hypot(ex, ey); if (de < 1.5) { u.pi += u.dir; if (u.pi >= u.path.length || u.pi < 0) { u.dir *= -1; u.pi += 2 * u.dir; } } else { mx = ex / de; my = ey / de; sp = 1.25; } }
        else if (dp < 6) face = Math.atan2(dy, dx);
      } else if (u.wander) {
        u.wait -= dt; if (!u.tgt && u.wait <= 0) { const a = Math.random() * 6.28, r = Math.random() * u.range; u.tgt = [u.home[0] + Math.cos(a) * r, u.home[1] + Math.sin(a) * r]; }
        if (u.tgt) { const ex = u.tgt[0] - u.x, ey = u.tgt[1] - u.y, de = Math.hypot(ex, ey); if (de < 0.6) { u.tgt = null; u.wait = 2 + Math.random() * 6; } else { mx = ex / de; my = ey / de; sp = 1.1; } }
      }
      if (u.downed) { mx = my = 0; if ((u.downT -= dt) <= 0) { u.dead = true; u.deadT = 0; ragdollStart(n, u.x, u.y, 0.02); this.dropLoot?.(n); } }   // final stand: bleeding out
      if (u.crawl) sp *= 0.3;
      if (!mx && !my && dp < 4 && !face) face = Math.atan2(dy, dx);
      if (mx || my) { const p = { x: u.x + mx * sp * dt, y: u.y + my * sp * dt }; this.col.resolve(p, 0.3, this.ground.at(p.x, p.y), 0.4); u.x = p.x; u.y = p.y; face = Math.atan2(my, mx); u.ph += dt * sp * 4; u.legL.rotation.z = Math.sin(u.ph) * 0.5; u.legR.rotation.z = -Math.sin(u.ph) * 0.5; }
      else { u.legL.rotation.z *= 0.8; u.legR.rotation.z *= 0.8; if (u.idle) { u.armL.rotation.z = -0.9 + Math.sin(t * 2 + u.ph) * 0.1; } }
      if (face != null) { let d = face - n.rotation.y; d = Math.atan2(Math.sin(d), Math.cos(d)); n.rotation.y += d * Math.min(1, dt * 6); }
      n.position.copy(V(u.x, u.y, u.zFn ? u.zFn(u.x, u.y) : (u.zAbs ?? this.ground.at(u.x, u.y)))); u.head.rotation.y = Math.sin(t * 0.6 + u.ph) * 0.3;
      if (dp < 2.6 && !u.hostile && !u.fleeT && !hostileAll) talkable = n;
    }
    if (this.offer && (t - this.offerT > 12 || !talkable || talkable.userData.vendor !== this.offer)) this.offer = null;
    const S = this.SV;
    this.prompt.style.display = (talkable || this.offer) && !blocking && !P.driving ? 'block' : 'none';
    this.prompt.innerHTML = this.offer?.menu ? `${this.offer.menuName || "VLAD NORTON'S"} — ${this.offer.menu.map((m, i) => `${i + 1} ${m.item} (${m.price} caps)`).join(' · ')}` : this.offer?.shop ? 'B — trade (buy guns, ammo · sell your spares)' : this.offer ? `B — buy ${this.offer.item} (${this.offer.price} caps)` : talkable ? talkable.userData.prompt || `T — talk${talkable.userData.name ? ' to ' + talkable.userData.name : ''}${talkable.userData.role === 'vendor' ? ' / trade' : ''}` : '';
    const heals = VENDORS.filter(v => v.heal > 0).reduce((a, v) => a + (S.inv[v.item] || 0), 0);
    this.ui.innerHTML = heals ? `<div class="lz">H heal (${heals})</div>` : '';   // health/armor/money live in the GTA HUD (gtahud.js)
  }
  // The Omerta lasers: a hot red beam from the muzzle to the target for a few frames (the rest fire a muzzle flash)
  flash(n, tx, ty, tz) { const u = n.userData; u.aimT = 1.6;
    if (u.laser && tx != null) { const a = new THREE.Vector3(); (u.gun || n).getWorldPosition(a); if (!u.gun) a.y += 1.4; const b = V(tx, ty, tz ?? this.ground.at(tx, ty) + 1.1), d = b.clone().sub(a), L = d.length();
      const m = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, L, 4, 1, true).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xff2030, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
      m.position.copy(a).addScaledVector(d, 0.5); m.lookAt(b); this.scene.add(m); setTimeout(() => { this.scene.remove(m); m.geometry.dispose(); }, 90); }
    const g = u.gun; if (!g) return; g.material = M(0xffe080); setTimeout(() => g.material = M(0x1a1612), 70); }
}
const zoneLabel = (z) => z === 'camp' ? 'LANE WATCH CAMP' : z === 'sparse' ? 'BUENA VISTA · patrolled' : 'DEAD ZONE';
function mergeGeos(list) {
  let n = 0; for (const g of list) n += g.attributes.position.count;
  const pos = new Float32Array(n * 3), col = new Float32Array(n * 3); let o = 0;
  for (const g of list) { pos.set(g.attributes.position.array, o * 3); col.set(g.attributes.color.array, o * 3); o += g.attributes.position.count; }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.BufferAttribute(col, 3)); return g;
}
