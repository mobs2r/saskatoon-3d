// Single-player campaign framework: local reputation, mission markers, briefing (babble dialogue), objectives, fail/complete screens,
// per-mission local leaderboards (shape matches a future online board: {missionId, score, time, date, name}).
import { SFX } from './sfx.js';
import * as THREE from 'three';
import { npcReady, makeRigged, reactHit } from './npc.js';
import { useRound, heldCond, wearHeld } from './gtahud.js';
import { condSpread, condDmg } from './weapons.js';
import { ITEMS } from './items.js';
import { V } from './world.js';
import { sever, limbOfHit, initGore } from './gore.js';
import { Dialogue } from './dialogue.js';
import { meleeOf } from './items.js';
import { collateralShot } from './collateral.js';   // m72 collaterals (wallbangs + pass-through shots)
const KEY = 'saskatoon07.campaign.v1';
export const FACTIONS = {
  lanewatch: { name: 'Lane Watch', turf: 'Kestrel base · the Penthouse · Buena Vista south of 8th, west of Victoria', color: '#e8c040', blurb: 'Neighbourhood militia. Works with Task Force Kestrel, takes the army\'s rifles and rations, and doesn\'t ask questions. Kills the dead and the clowns, keeps its streets clean.' },
  marquee: { name: 'The Omerta', turf: 'Broadway Theatre & the Broadway rooftops', color: '#7aa0d8', blurb: 'Anarchists in pinstripes and greasepaint. They bombed the Traffic Bridge, they prey on civilians, and they swear the army is hiding the truth about the plague. Evil, not insane.' },
  midway: { name: 'Midway Furs', turf: "Stan's & Sports on Tap, by the Exhibition (friendly fursuit clan)", color: '#e88ad0', blurb: 'Fursuiters who refused to leave. Friendly, loyal, and surprisingly good with a crossbow against clowns and the dead.' },
  clowns: { name: 'Killer Clowns', turf: 'the Exhibition midway (half-infected, hostile)', color: '#d83a3a', hostile: true, blurb: 'Half-infected, fighting the virus and losing. Armed, laughing, and they eat the dead. No sympathy, no deals.' },
  wheatbelt: { name: 'Wheatbelt Co-op', turf: 'the grain farlands', color: '#8ab070' },
  saltline: { name: 'Saltline', turf: 'the coast', color: '#a0a0b0' },
  // vendor factions: every store chain keeps its own trust meter (vendors.js)
  v_guns: { name: 'Bridge City Arms', turf: 'gun stores', color: '#9aa0a8', vendor: true },
  v_skate: { name: 'Veen Skate Supply', turf: 'skate shops (a Klaus Veen joint)', color: '#b070ff', vendor: true },
  v_golf: { name: 'Golf USA', turf: 'golf & sports (a Klaus Veen joint)', color: '#4ab06a', vendor: true },
  v_tom: { name: "Vlad Norton's", turf: 'coffee & donuts', color: '#c8302a', vendor: true },
  v_063: { name: '0.63', turf: 'convenience stores', color: '#f08020', vendor: true },
  naturists: { name: 'Bare Bum Beach Naturists', turf: 'the West beach (a small camp of leaf-clad sun worshippers)', color: '#e8a838', blurb: 'Friendly, tanned and unbothered. They kept the beach, the fire and the volleyball net going after the fall, and they will trade you a driftwood favour. Maple leaves are mandatory.' },
  kestrel: { name: 'Task Force Kestrel', turf: 'Buckwold Bridge deck (military base of operations)', color: '#7a8a4a' },   // fictional military unit; hostile once provoked
};
export const Save = {
  load() { try { return Object.assign({ rep: Object.fromEntries(Object.keys(FACTIONS).map(k => [k, 0])), done: {}, boards: {}, flags: {} }, JSON.parse(localStorage.getItem(KEY) || '{}')); } catch { return { rep: {}, done: {}, boards: {}, flags: {} }; } },
  save(s) { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch {} },
};
// reputation: -100..100 per faction. >=25 Friendly (shops/safehouses), >=60 Trusted (story missions), <=-25 Hostile (shot on sight in their turf)
export const repTier = (r) => r >= 60 ? 'Trusted' : r >= 25 ? 'Friendly' : r <= -60 ? 'Enemy' : r <= -25 ? 'Hostile' : 'Neutral';

// ---- low-poly shambler (procedural, no external asset) ----
// cheap procedural ragdoll for kills: knock-back impulse away from the shooter, hop + gravity, falls backward with a damped bounce,
// limbs flail and settle. (u.x/u.y ground position; u.rh height above ground.)
export function ragdollStart(z, fx, fy, power = 1) {
  const u = z.userData, dx = u.x - fx, dy = u.y - fy, d = Math.hypot(dx, dy) || 1;
  u.rv = { x: dx / d * (2.2 + 2.2 * power), y: dy / d * (2.2 + 2.2 * power), z: 1.6 + 1.6 * power }; u.rh = 0; u.face = Math.atan2(fy - u.y, fx - u.x); u.deadT = 0;
  u.flail = (Math.random() * 0.6 + 0.7) * (Math.random() < 0.5 ? -1 : 1);
}
export function ragdollStep(z, dt, ground, col) {
  const u = z.userData; if (!u.rv) ragdollStart(z, u.x + Math.cos(z.rotation.y), u.y + Math.sin(z.rotation.y), 0.3);
  u.deadT += dt; u.x += u.rv.x * dt; u.y += u.rv.y * dt; u.rh += u.rv.z * dt; u.rv.z -= 19 * dt;
  if (col) { const n = col.resolve(u, 0.3, ground.at(u.x, u.y) + u.rh + 0.3, 0.2); if (n) { const d = u.rv.x * n.x + u.rv.y * n.y; if (d < 0) { u.rv.x -= 1.4 * d * n.x; u.rv.y -= 1.4 * d * n.y; } } }   // bodies thud off walls and fences
  if (u.rh <= 0) { u.rh = 0; u.rv.z = Math.abs(u.rv.z) > 1.2 ? -u.rv.z * 0.28 : 0; const f = Math.max(0, 1 - dt * 7); u.rv.x *= f; u.rv.y *= f; }
  const k = Math.min(1, u.deadT * 2.8), e = k * k * (3 - 2 * k), bounce = u.deadT > 0.36 ? Math.sin((u.deadT - 0.36) * 16) * Math.exp(-(u.deadT - 0.36) * 5) * 0.12 : 0;
  if (u.rig) z.rotation.set(0, u.face, 0);   // rigged: the Death01 clip does the fall on the same rig as the player bail
  else z.rotation.set(0, u.face, Math.PI / 2 * e - bounce);
  const w = Math.exp(-u.deadT * 2.5);
  if (u.armL) { u.armL.rotation.set(Math.sin(u.deadT * 13) * w * 0.9 * u.flail, 0, -1.1 * e); u.armR.rotation.set(-Math.sin(u.deadT * 11 + 1) * w * 0.9 * u.flail, 0, -0.8 * e); }
  if (u.legL) { u.legL.rotation.z = Math.sin(u.deadT * 9) * w * 0.7 + 0.25 * e; u.legR.rotation.z = -Math.sin(u.deadT * 10) * w * 0.6 + 0.1 * e; }
  if (u.head) u.head.rotation.z = 0.5 * e * u.flail;
  z.position.copy(V(u.x, u.y, ground.at(u.x, u.y) + u.rh + 0.05 * e));
}
export function makeZombie() {
  if (npcReady()) return makeRigged('zombie');
  const g = new THREE.Group(), M = (c) => new THREE.MeshBasicMaterial({ color: c });
  const skin = M(0x7d8a72), shirt = M([0x5a4a3a, 0x3a4a5a, 0x6a2a2a, 0x4a4a42][Math.floor(Math.random() * 4)]), pants = M(0x2a2c34), dark = M(0x1a1612);
  const box = (w, h, d, m, x, y, z) => { const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); b.position.set(x, y, z); g.add(b); return b; };
  const legL = box(0.17, 0.85, 0.2, pants, 0, 0.43, 0.11), legR = box(0.17, 0.85, 0.2, pants, 0, 0.43, -0.11);
  const torso = box(0.28, 0.62, 0.46, shirt, 0.04, 1.15, 0); const head = box(0.24, 0.27, 0.22, skin, 0.1, 1.6, 0); box(0.05, 0.05, 0.16, dark, 0.23, 1.62, 0);
  const armL = box(0.62, 0.12, 0.12, skin, 0.38, 1.36, 0.28), armR = box(0.62, 0.12, 0.12, skin, 0.36, 1.32, -0.28);
  g.userData = { legL, legR, armL, armR, head, torso, ph: Math.random() * 6 };
  g.traverse(o => { if (o.isMesh) o.userData.zombie = g; });
  return g;
}


// the small '!' over a mission character's head (canvas sprite, Questrial, faint)
const _bang = {}; function bangMat(stranger) { const k = stranger ? 's' : 'm'; if (_bang[k]) return _bang[k];
  const c = document.createElement('canvas'); c.width = 32; c.height = 64; const g = c.getContext('2d'); g.font = 'bold 56px Questrial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.lineWidth = 9; g.strokeStyle = 'rgba(14,10,6,0.9)';   // polish: thicker dark rim so it reads against fog/sky
  g.strokeText('!', 16, 34); g.fillStyle = stranger ? '#e8e8e8' : '#f0c020'; g.fillText('!', 16, 34);
  const t = new THREE.CanvasTexture(c); return _bang[k] = new THREE.SpriteMaterial({ map: t, transparent: true, opacity: 0.92, depthWrite: false, fog: false }); }
const _bb = new THREE.Box3(), _wp = new THREE.Vector3();
function placeBang(m, npc, t) { if (!npc) return; const ud = m.userData; npc.getWorldPosition(_wp); ud.wp = { x: _wp.x, y: -_wp.z };
  if (ud.fixed ??= (() => { let sk = false; npc.traverse(o => { if (o.isSkinnedMesh) sk = true; }); return sk; })()) { ud.ox = 0; ud.oz = 0; ud.oy = 1.72; } else if ((ud.bbT = (ud.bbT || 0) - 1) <= 0) { _bb.setFromObject(npc); const ok = isFinite(_bb.max.y); ud.oy = ok ? _bb.max.y - _wp.y : 1.8; ud.ox = ok ? (_bb.min.x + _bb.max.x) / 2 - _wp.x : 0; ud.oz = ok ? (_bb.min.z + _bb.max.z) / 2 - _wp.z : 0; ud.bbT = 30; }
  m.position.set(_wp.x + ud.ox, _wp.y + ud.oy + 0.32 + Math.sin(t * 2.2) * 0.05, _wp.z + ud.oz); }
export class Missions {
  constructor({ scene, camera, player, ground, col, hud }) {
    Object.assign(this, { scene, camera, player, ground, col, hud }); this.dlg = new Dialogue(); this.S = Save.load(); this.S.inv ??= {}; for (const k of Object.keys(FACTIONS)) this.S.rep[k] ??= (k === 'midway' ? 10 : 0); if (this.S.loadout) Object.assign(player.loadout, this.S.loadout); player.cond = { ...(this.S.lc || {}) }; this.S.wpn ??= []; migrateWeapons(this.S);
    this.active = null; this.markers = []; this.zombies = []; this.cps = []; this.ray = new THREE.Raycaster(); this.lastTrick = -9; this.t = 0;
    this.ui = document.createElement('div'); this.ui.id = 'mission'; document.body.appendChild(this.ui);
    this.cross = document.createElement('div'); this.cross.id = 'cross'; document.body.appendChild(this.cross);
    this.screen = document.createElement('div'); this.screen.id = 'mscreen'; document.body.appendChild(this.screen);
    this.defs = [LANE_WATCH_1, LANE_WATCH_2]; this.FACTIONS = FACTIONS; this.repTier = repTier;
    for (const d of this.defs) this.addMarker(d);
    this.gate = () => { for (const m of this.markers) { const d = m.userData.def, ok = (!d.requires || this.S.done[d.requires]) && !(d.once && this.S.done[d.id]) && !d.hidden?.(this); if (!this.active) m.visible = ok; m.userData.npc.visible = true; } };
    window.addEventListener('mousedown', (e) => { if (e.button === 0 && !this.dlg.active && !this.blocking && !this.player.driving && !this.player.paused && !window.__INV?.open && !window.__DOORT?.active && (this.active?.armed || (!this.active && this.S.done.lw1_bins_night))) { this.fire(); this._lmb = true; clearInterval(this._autoT);
      // t368u full auto (C7, C9, MP5, Uzi, AK): keep firing while the button is held
      if (window.__weaponInfo?.(this.player)?.auto) this._autoT = setInterval(() => { if (!this._lmb || this.blocking || this.player.paused || window.__INV?.open || !window.__weaponInfo?.(this.player)?.auto) { clearInterval(this._autoT); return; } this.fire(); }, /C9|LMG/.test(this.player.weapon() || '') ? 92 : /MP5|Uzi/.test(this.player.weapon() || '') ? 75 : 100); } });
    window.addEventListener('mouseup', (e) => { if (e.button === 0) { this._lmb = false; clearInterval(this._autoT); } });
    window.addEventListener('keydown', (e) => { if (this.screen.style.display === 'block' && (e.code === 'Space' || e.code === 'Enter')) { this.screen.style.display = 'none'; } });
    this.mprompt = document.createElement('div'); this.mprompt.id = 'mprompt'; document.body.appendChild(this.mprompt);
    addEventListener('keydown', (e) => { if (e.code !== 'KeyT' || e.repeat || !this.talkable || this.active || this.blocking || this.confirming || this.player.driving) return; e.stopImmediatePropagation(); const d = this.talkable, P = this.player; if (P.mode === 'skate') P.v = 0; this.talkable = null; this.mprompt.style.display = 'none'; if (d.confirm) this.askConfirm(d); else this.start(d); }, true);
  }
  // permanent-choice gate (e.g. the Omerta's contract on Peter Frost): Y accepts, N walks away
  askConfirm(d) {
    this.confirming = d; this.showScreen(`<h1 style="color:#ff5040">PERMANENT CHOICE</h1><h2>${d.title}</h2><p>${d.confirm}</p><p class="k">Y — accept the contract · N — walk away</p>`);
    const P = this.player, back = () => { const dx = P.p.x - d.start[0], dy = P.p.y - d.start[1], L = Math.hypot(dx, dy) || 1; P.p.x = d.start[0] + dx / L * 3; P.p.y = d.start[1] + dy / L * 3; };
    const k = (e) => { if (e.code === 'KeyY') { removeEventListener('keydown', k, true); this.screen.style.display = 'none'; this.confirming = null; this.start(d); }
      else if (e.code === 'KeyN' || e.code === 'Escape') { removeEventListener('keydown', k, true); this.screen.style.display = 'none'; back(); setTimeout(() => this.confirming = null, 500); } };
    addEventListener('keydown', k, true);
  }
  save() { this.S.lc = { ...(this.player.cond || {}) }; this.S.loadout = { ...this.player.loadout }; Save.save(this.S); }
  addDef(d) { this.defs.push(d); this.addMarker(d); }
  give(item, cond = 100) {
    const isW = ITEMS[item]?.cat === 'weapon' || ITEMS[item]?.cat === 'board', where = isW ? this.player.giveItem(item) : 'bag'; const P = this.player; P.cond ??= {};   // m24: non-weapon rewards go to the bag (they used to fill an empty hand slot)
    if (where === 'primary' || where === 'secondary') { P.cond[where] = cond; this.S.lc = { ...P.cond }; }
    if (where === 'bag' || (where === 'slot' && ITEMS[item]?.cat === 'weapon')) { if (ITEMS[item]?.cat === 'weapon') (this.S.wpn ??= []).push({ n: item, c: cond }); else this.S.inv[item] = (this.S.inv[item] || 0) + 1; this.pop(`${item}${ITEMS[item]?.cat === 'weapon' ? ` (${Math.round(cond)}%)` : ''} → bag (Tab)`); }
    else if (where !== 'slot') this.pop(`${item} → ${where.toUpperCase()} slot`);
    this.S.loadout = { ...this.player.loadout }; Save.save(this.S);
  }
  get blocking() { return this.dlg.active || this.screen.style.display === 'block' || !!window.__DR?.wbOpen; }   // DR: workbench panel open
  addMarker(d) {
    // user 11:06: no big glowing cylinders on mission characters. They're talked to like any NPC (walk up, T); the only tell is a
    // small, faint, bobbing '!' billboard over the head (+ the radar blip).
    const [x, y] = d.start, z = d.startZ ?? this.ground.at(x, y);
    const m = new THREE.Sprite(bangMat(d.type === 'stranger')); m.scale.set(0.27, 0.54, 1);   // polish: a bit more readable, still small
    m.renderOrder = 5;
    m.position.copy(V(x, y, z + 2.2)); m.userData.def = d; this.scene.add(m); this.markers.push(m);
    if (d.npcObj) { m.userData.npc = d.npcObj; return; }   // setpiece-owned giver (e.g. Peter Frost in his rocking chair)
    let npc;   // Darlene: retired dispatcher, red parka, grey hair, navy toque
    if (npcReady()) { npc = makeRigged('civ', Object.assign({ coat: 0x8a2a22, hairc: 0xa8a8a0, skin: 0xe8c4ac, hatc: 0x2a4a8a, backpack: false }, d.look || {})); npc.traverse(o => { if (o.isMesh) o.userData.npc = null; }); npc.userData.npc = true; }
    else { npc = makeZombie(); npc.userData.npc = true; npc.traverse(o => { if (o.isMesh && o.material.color?.getHex() === 0x7d8a72) o.material = new THREE.MeshBasicMaterial({ color: 0xd8b8a0 }); });
    const ud = npc.userData; ud.armL.rotation.z = -1.3; ud.armR.rotation.z = -1.3; ud.armL.position.set(0.04, 1.15, 0.29); ud.armR.position.set(0.04, 1.15, -0.29); }
    if (d.npcAt) { npc.position.copy(V(d.npcAt[0], d.npcAt[1], this.ground.at(d.npcAt[0], d.npcAt[1]))); npc.rotation.y = d.npcAt[2]; } else { npc.position.copy(V(x + 1.8, y + 0.6, z)); npc.rotation.y = Math.PI; } this.scene.add(npc); m.userData.npc = npc;
  }
  start(d) {
    // 'coming soon' jobs: the giver talks (story), then the job is parked until its content update ships; marker stays, nothing is started
    if (d.comingSoon) { this.markers.forEach(m => m.visible = false); const P = this.player; this.dlg.play(d.briefing, () => { this.pop(d.comingSoon, '#ffd21a'); const a = Math.atan2(P.p.y - d.start[1], P.p.x - d.start[0]) || 0; P.p.x = d.start[0] + Math.cos(a) * 2.6; P.p.y = d.start[1] + Math.sin(a) * 2.6; this.markers.forEach(m => m.visible = true); }); return; }
    if (d.time != null) window.__DAY?.set(d.time);   // missions can pin a time of day
    this._lastD = d; this.active = { d, step: -1, score: 0, t0: this.t, bites: 0, lames: 0, tshots: 0, armed: false, objT: 0, skate0: this.player.score };
    this.markers.forEach(m => m.visible = false);
    const fc = FACTIONS[d.faction]?.color || '#f0c020'; this.ui.style.setProperty('--fc', fc);
    this.dlg.play(d.briefing, () => { this.titleCard(d, fc); this.nextObjective(); });
  }
  // M7 polish: GTA-style title card when the job actually starts (after the briefing) + a sting
  titleCard(d, fc) { const c = document.createElement('div'); c.className = 'mcard'; c.innerHTML = `<div class="f" style="color:${fc}">${(FACTIONS[d.faction]?.name || (d.type === 'stranger' ? 'Strangers & Freaks' : '')).toUpperCase()}</div><div class="t">${d.title.includes(' — ') ? d.title.split(' — ').slice(1).join(' — ') : d.title}</div><div class="l" style="background:${fc}"></div>`; document.body.appendChild(c); setTimeout(() => c.remove(), 4200); try { SFX.start(); } catch (e) {} }
  nextObjective() {
    const A = this.active; A.step++; A.objT = 0; this.clearObjectiveObjects();
    if (this.mprompt) this.mprompt.style.display = 'none';
    const o = A.d.objectives[A.step]; if (!o) { A.armed = false; return this.dlg.play(A.d.debrief || [], () => this.complete()); }
    o.setup?.(this, A); this.pop(o.title); if (A.step > 0) try { SFX.obj(); } catch (e) {}
    if (o.lines) this.dlg.play(o.lines);
  }
  clearObjectiveObjects() { for (const c of this.cps || []) this.scene.remove(c); this.cps = []; }
  checkpoint(x, y, r = 4) {
    const z = this.ground.at(x, y), m = new THREE.Mesh(new THREE.TorusGeometry(r * 0.6, 0.12, 6, 24), new THREE.MeshBasicMaterial({ color: 0xffd040 }));
    m.position.copy(V(x, y, z + 1.6)); this.scene.add(m); m.userData = { x, y, r }; this.cps.push(m); return m;
  }
  spawnZombie(x, y, opts = {}) {
    const z = makeZombie(); z.position.copy(V(x, y, this.ground.at(x, y))); Object.assign(z.userData, { x, y, hp: 1, speed: opts.speed ?? 0.9, aggro: opts.aggro ?? 14, melee: !!opts.melee, biteT: 0, dead: false });
    if (opts.melee) z.traverse(o => { if (o.isMesh && o === z.userData.head) o.material = new THREE.MeshBasicMaterial({ color: 0x8a9a6a }); });
    // ESSENTIAL ENEMY (every mission target): only the player can kill it (NPCs never target it, cars/hordes/environment can't),
    // it carries a red overhead marker visible through fog + a radar blip, and a failsafe puts it back at its spawn if it gets
    // stuck, falls in the river or wanders off.
    z.userData.essential = opts.essential !== false; z.userData.spawn = [x, y];
    if (z.userData.essential) { const mk = new THREE.Sprite(essentialMat()); mk.scale.set(0.55, 0.7, 1); mk.position.set(0, 2.35, 0); mk.renderOrder = 999; z.add(mk); z.userData.marker = mk; }
    this.scene.add(z); this.zombies.push(z); return z;
  }
  // melee gore (t364u/t365u): the hockey stick POPS heads (head hit or a running swing always, otherwise MEL.pop); the Swordsman's
  // Sword beheads or takes limbs. Blood colour follows the victim (gore.js: zombies brown-red, killer clowns pink + green).
  meleeGore(z, lb, MEL = meleeOf(this.player.weapon())) {
    const P = this.player, zu = z.userData; let popped = null; if (!zu.rig || zu.lost?.head || zu.bossHp) return null; initGore(this.scene, this.ground); const strong = !!P.sprint;
    if (MEL.pop && (lb === 'head' || strong || Math.random() < MEL.pop) && sever(z, 'head', P.p, { power: 2.6 })) popped = 'HEAD POP';
    else if (MEL.cls === 'sharp') { if (Math.random() < (MEL.head || 0) && sever(z, 'head', P.p, { power: 1.6 })) popped = 'BEHEADED';
      else if (Math.random() < (MEL.cut || 0)) { const lim = lb && /arm|leg/.test(lb) && (MEL.legs || !lb.startsWith('leg')) ? lb : Math.random() < 0.5 ? 'armL' : 'armR'; if (sever(z, lim, P.p, { power: 1.6, full: true })) popped = lim.startsWith('leg') ? 'LEG OFF' : 'ARM OFF'; } }
    if (popped && window.__MELEESTAT) window.__MELEESTAT[popped] = (window.__MELEESTAT[popped] || 0) + 1; return popped;
  }
  trickActive() { return ['air', 'grind', 'manual'].includes(this.player.sub) && this.player.mode === 'skate'; }
  tagHits(hits, targets, npcs) { const T = new Set(targets), N = new Set(npcs); return hits.filter(h => { const o = h.object, u = o.userData; if (u.zombie || u.npc) return true; for (let q = o.parent; q; q = q.parent) { if (T.has(q)) { u.zombie = q; return true; } if (N.has(q)) { u.npc = q; return true; } } return false; }); }
  fire() {
    // one click = the stick up close on foot, otherwise Walt's .22 (free roam unlocks after Bins Night). Survivors can be hit too —
    // that is what provokes them (life.js).
    if (window.__NOGUN) { this.pop('No guns in here', '#ffd21a'); return; }
    if ((window.__JAM || 0) > performance.now() && this.player.weapon()) { this.pop('Jammed! (Bramble)', '#bfd8ff'); return; }
    if (window.__DR?.fire?.()) return;   // DR: combo weapons (registry) run their own attack (melee arc / projectile / beam / stream / throw / deploy)
    const A = this.active, P = this.player, L = this.life; const sw = window.__CRIP?.sway || [0, 0], SH = window.__SHOOT, sp0 = SH ? SH.spreadNdc() : [0, 0], Wi = window.__weaponInfo?.(P) || {}, cnd = heldCond(P), ks = condSpread(cnd) * (Wi.spr ?? 1), sp = [sp0[0] * ks, sp0[1] * ks];   // t367u: worn guns spray
    this.ray.setFromCamera(new THREE.Vector2(sw[0] + sp[0], sw[1] + sp[1]), this.camera);   // t359u: shot spread = crosshair bloom   // crippled arms: the aim drifts
    this.ray.far = /frost/i.test(P.weapon() || '') ? 140 : 40;
    const targets = [...this.zombies, ...(L ? L.zombies : []), ...(window.__GATORS || [])].filter(z => !z.userData.dead), npcs = L ? L.npcs.filter(n => !n.userData.dead) : [];
    let hits = this.ray.intersectObjects([...targets, ...npcs], true);
    hits = this.tagHits(hits, targets, npcs);   // DR: ice blocks / flames / outlines parented to a body carry no tag; credit the body they hang on
    // aim assist (Options, OFF by default): a miss within ~4% of screen of a dead one's chest snaps to it
    if (!hits.length && SH?.assist()) { let best = null, bd = 0.08; const v = new THREE.Vector3(); for (const z of targets) { v.copy(z.position); v.y += 1.2; if (v.distanceTo(this.camera.position) > 45) continue; v.project(this.camera); if (v.z > 1) continue; const dd = Math.hypot(v.x - sw[0], v.y - sw[1]); if (dd < bd) { bd = dd; best = [v.x, v.y]; } }
      if (best) { this.ray.setFromCamera(new THREE.Vector2(best[0], best[1]), this.camera); hits = this.tagHits(this.ray.intersectObjects([...targets, ...npcs], true), targets, npcs); } }
    const pp = V(P.p.x, P.p.y, P.z + 1);
    const melee0 = P.mode === 'walk' && hits.length && hits[0].object.userData.zombie && hits[0].object.userData.zombie.position.distanceTo(pp) < 2.6;
    if (!melee0 && !useRound(P, (t, c) => this.pop(t, c))) return;
    if (melee0 && P.weapon()) wearHeld(P, ITEMS[P.weapon()]?.melee ? 1 : 0.3, (t, c) => this.pop(t, c));   // t367u melee wear (gun-butting wears a gun a little)   // ammo: clip/reserve per gun type (gtahud.js)
    this.flash(); dispatchEvent(new CustomEvent('exhibit-shot', { detail: { melee: melee0 } }));
    if (!melee0) { const CZ = collateralShot(this, hits, Wi, cnd); if (CZ) hits = CZ.hits; }   // m72: bullets lose power per wall / body; walls now stop them, rifles go through
    if (!hits.length) return;
    const o = hits[0].object;
    { const hu = o.userData.zombie || o.userData.npc; if (hu) queueMicrotask(() => { const kill = !!hu.userData?.dead; SH?.hit(kill); dispatchEvent(new CustomEvent('exhibit-hit', { detail: { kill, melee: melee0 } })); }); }   // t359u hit marker + tick
    if (o.userData.npc && !o.userData.zombie) { const n = o.userData.npc, melee = n.position.distanceTo(pp) < 2.6 && P.mode === 'walk'; L.attackNpc(n, melee, hits[0]); return; }
    const z = o.userData.zombie, d = z.position.distanceTo(pp), amb = !!z.userData.ambient, MEL = d < 2.6 && P.mode === 'walk' ? (cnd > 0 ? meleeOf(P.weapon()) : meleeOf('')) : null;   // broken = a shove   // t364u/t365u melee balance (items.js MELEE)
    const FR = /frost/i.test(P.weapon() || '');   // Frost's Rifle: most powerful gun in the game — one-shot kills, no lameshot rule, 4 dmg on bosses
    if (z.userData.bossHp > 1) { z.userData.bossHp -= FR ? 4 : MEL ? MEL.boss : Math.max(1, Math.round((Wi.dmg || 2) / 2 * condDmg(cnd))); z.userData.stagger = 0.35; if (z.userData.rig && z.userData.bossHp > 0) reactHit(z, P.p.x, P.p.y, MEL ? 0.8 : 0.4); if (z.userData.bossHp > 0) { this.pop(`${z.userData.bossName || 'BOSS'} — ${Math.max(0, z.userData.bossHp)} HP`, '#ff8040'); return; } }
    if (z.userData.gator) { z.userData.dead = true; z.userData.onKill?.(); P.score += 200; this.pop('GATOR DOWN +200', '#9ad86a'); return; }   // m24: sewer gators are animals, not the dead: no limb/trick-shot rules
    // limb hits (M3): free-roam / ambient dead lose an arm or a leg instead of dropping (legs → crawler). A maim isn't a kill: no
    // lameshot penalty, and trick shots still pay. Big guns can take the head clean off (that one is a kill).
    { const zu = z.userData, lb = zu.rig && !zu.bossHp && !zu.onKill && (amb || !A) && !(d < 2.6 && P.mode === 'walk') ? limbOfHit(hits[0]) : null, nl = Object.keys(zu.lost || {}).length;
      const big = FR || !!Wi.big;
      if (lb && /arm|leg/.test(lb) && nl < 2 && Math.random() < (FR ? 0.3 : 0.6) && sever(z, lb, P.p, { power: big ? 2 : 1 })) {
        const tr = this.trickActive() || this.t - this.lastTrick < 0.75, pts = tr ? 100 * Math.max(1, P.comboMult) : 0; if (A) A.score += pts; else P.score += pts;
        if (!lb.startsWith('leg')) reactHit(z, P.p.x, P.p.y, big ? 0.9 : 0.6); this.pop(`${lb.startsWith('leg') ? 'LEG OFF — CRAWLER' : 'ARM OFF'}${pts ? ' +' + pts : ''}`, '#ff7050'); return; }
      if (lb === 'head' && big && Math.random() < 0.7) sever(z, 'head', P.p, { power: 2 }); }
    const award = (label, pts) => { if (z.userData.gator) { z.userData.dead = true; z.userData.onKill?.(); P.score += pts; this.pop(`GATOR DOWN +${pts}`, '#9ad86a'); return; } if (A && !amb) this.kill(z, label, pts); else { L.killZombie(z, 'player'); if (A) A.score += pts; else P.score += pts; this.pop(`${label} +${pts}`); } };
    // melee gore: the hockey stick POPS heads (head hit or a running swing always, otherwise MEL.pop); the Swordsman's Sword beheads or
    // takes limbs. Blood colour follows the victim (gore.js: zombies brown-red, killer clowns pink + green).
    const popped = MEL ? this.meleeGore(z, limbOfHit(hits[0]), MEL) : null;
    if (MEL?.cleave > 1 && d < 2.6 && P.mode === 'walk') window.__DR?.cleave?.(z, MEL);   // DR: big junk (bench, mannequin, cart...) plows the crowd beside the target
    if (d < 2.6 && P.mode === 'walk' && !popped && MEL?.ko != null && Math.random() > MEL.ko * (window.__DR?.atk || 1)) { const kd = Math.random() < (MEL.kd ?? 0.5); reactHit(z, P.p.x, P.p.y, kd ? 1.1 : 0.7, limbOfHit(hits[0]) === 'head'); window.__PROPS?.hitFx?.(z, MEL, kd); return; }   // m27: junk weapons (props.js) stagger / floor more than they kill
    if (d < 2.6 && P.mode === 'walk') { if (popped) award(popped === 'HEAD POP' ? 'HEAD POP!' : popped, popped === 'HEAD POP' || popped === 'BEHEADED' ? 400 : 300); else award('ZOMBIE CLICK', 250); return; }        // hockey-stick clear, up close on foot
    if (z.userData.melee) { this.pop('Up close, on foot — hockey stick!'); return; }
    const grace = this.t - this.lastTrick < 0.75;
    // two-handed long gun fired from the board: stance penalty (1 in 3 shots go wide unless you're airborne)
    const W = P.weapon() || '';
    if (P.mode === 'skate' && (Wi.long || /\(2H\)|AR|LMG/.test(W)) && P.sub !== 'air' && Math.random() < 0.33) { this.pop('Wobbly stance — shot went wide', '#ff9040'); return; }
    if (FR && !(this.trickActive() || grace)) { award('FROST SHOT', 300); return; }
    if (A?.d.anyShot && !(this.trickActive() || grace)) { award('HIT', 150); return; }   // missions with no trick-shot rule
    if (!(this.trickActive() || grace) && (window.__DAY?.n || 0) > 0.5 && !z.userData.hit1 && Math.random() < 0.5) { z.userData.hit1 = true; reactHit(z, P.p.x, P.p.y, 0.5, limbOfHit(hits[0]) === 'head'); this.pop('NIGHT WALKER — hit it again', '#ff9040'); return; }   // night: ~1.5x health
    if (this.trickActive() || grace) { const mult = Math.max(1, P.comboMult); award(`TRICK SHOT ×${mult}`, 400 * mult); if (A) A.tshots++; }
    else if (A) { A.score -= 500; A.lames++; if (amb) L.killZombie(z, 'player'); else this.kill(z, 'LAMESHOT −500', 0); this.pop('LAMESHOT −500', '#ff5040'); if (A.score <= A.d.failScore) this.fail('Too many lameshots. "We don\'t do that here." — Darlene'); }
    else { P.score -= 500; L.killZombie(z, 'player'); this.pop('LAMESHOT −500 (skate score)', '#ff5040'); }
  }
  kill(z, label, pts) { z.userData.dead = true; z.userData.deadT = 0; if (z.userData.onKill) { z.userData.onKill(); if (pts) { this.active.score += pts; this.pop(`${label} +${pts}`); } return; } ragdollStart(z, this.player.p.x, this.player.p.y, /TRICK/.test(label) ? 1.4 : 0.8); if (pts) { this.active.score += pts; this.pop(`${label} +${pts}`); } }
  flash() { this.cross.classList.add('fire'); setTimeout(() => this.cross.classList.remove('fire'), 80); }
  pop(t, c = '#ffd040') { const e = document.createElement('div'); e.className = 'mpop'; e.style.color = c; e.textContent = t; document.body.appendChild(e); setTimeout(() => e.remove(), 2200); }
  fail(why) {
    const A = this.active; if (!A) return; this.active = null; this.cleanup(); try { SFX.fail(); } catch (e) {} if (window.__GH?.waypoint?.auto) window.__GH.waypoint = null;
    this.showScreen(`<h1 style="color:#ff5040">MISSION FAILED</h1><h2>${A.d.title}</h2><p>${why}</p><p>Score ${A.score} · Lameshots ${A.lames}</p><p class="k">R — retry now · SPACE to close · or talk to them again (look for the !)</p>`);
    // M7: one-key retry — back to the giver and straight into the job (briefing skipped)
    const d = A.d, k = (e) => { if (this.screen.style.display !== 'block') { removeEventListener('keydown', k, true); return; } if (e.code !== 'KeyR') return; e.preventDefault(); e.stopImmediatePropagation(); removeEventListener('keydown', k, true); this.screen.style.display = 'none';
      const P = this.player; if (P.driving && P.exitVehicle) try { P.exitVehicle(); } catch (er) {} const a = Math.atan2(P.p.y - d.start[1], P.p.x - d.start[0]) || 0; P.spawn?.(d.start[0] + Math.cos(a) * 2.6, d.start[1] + Math.sin(a) * 2.6, a + Math.PI);
      this.start({ ...d, briefing: [] }); };
    addEventListener('keydown', k, true);
  }
  complete() {
    const A = this.active, d = A.d, time = this.t - A.t0; this.active = null; try { SFX.pass(); } catch (e) {}
    const timeBonus = Math.max(0, Math.round((d.par - time) * 20)); A.score += timeBonus - A.bites * 150 + (this.player.score - A.skate0);
    const S = this.S; S.done[d.id] = true; try { d.onComplete?.(this); } catch (e) { console.warn('onComplete', e); } for (const [f, v] of Object.entries(d.rep || {})) S.rep[f] = Math.max(-100, Math.min(100, (S.rep[f] || 0) + v));
    const b = (S.boards[d.id] ||= []); const entry = { missionId: d.id, score: A.score, time: Math.round(time), date: new Date().toISOString().slice(0, 10), name: 'YOU' };
    b.push(entry); b.sort((p, q) => q.score - p.score); S.boards[d.id] = b.slice(0, 10); Save.save(S); this.cleanup();
    const rank = S.boards[d.id].indexOf(entry) + 1;
    const rows = S.boards[d.id].slice(0, 5).map((e, i) => `<tr${e === entry ? ' class="me"' : ''}><td>${i + 1}</td><td>${e.score}</td><td>${Math.floor(e.time / 60)}:${String(e.time % 60).padStart(2, '0')}</td><td>${e.date}</td></tr>`).join('');
    this.showScreen(`<h1>MISSION COMPLETE</h1><h2>${d.title}</h2>
      <p>Score <b>${A.score}</b> (time bonus ${timeBonus}, trick shots ${A.tshots}, lameshots ${A.lames}, bites ${A.bites}) · rank #${rank}</p>
      <p>${d.type === 'stranger' ? `<span style="color:#e8e8e8">! Strangers &amp; Freaks — ${d.giver}</span>` : ''}${Object.entries(d.rep || {}).map(([f, v]) => `<span style="color:${FACTIONS[f]?.color}">${FACTIONS[f]?.name ?? f} ${v > 0 ? '+' : ''}${v}</span> → ${S.rep[f]} (${repTier(S.rep[f])})`).join(' · ')}</p>
      <table><tr><th>#</th><th>Score</th><th>Time</th><th>Date</th></tr>${rows}</table>${this.jobLine(d)}<p class="k">Local leaderboard · SPACE to close</p>`); if (window.__GH?.waypoint?.auto) window.__GH.waypoint = null;
  }
  objTarget() { const P = this.player, cp = (this.cps || []).find(c => c.visible !== false && c.parent); if (cp) return { x: cp.userData.x, y: cp.userData.y };
    let b = null, bd = 1e18; for (const z of this.zombies || []) { const u = z.userData; if (u.dead) continue; const x = u.x ?? z.position.x, y = u.y ?? -z.position.z, d = (x - P.p.x) ** 2 + (y - P.p.y) ** 2; if (d < bd) { bd = d; b = { x, y }; } } return b; }
  nextJobs(after) { const D = this.S.done, P = this.player; const av = this.defs.filter(d => d !== after && !(d.once && D[d.id]) && (!d.requires || D[d.requires]) && !d.hidden?.(this) && d.start);
    const unlocked = av.filter(d => d.requires === after?.id); const rest = av.filter(d => !unlocked.includes(d)).sort((a, b) => Math.hypot(a.start[0] - P.p.x, a.start[1] - P.p.y) - Math.hypot(b.start[0] - P.p.x, b.start[1] - P.p.y));
    return unlocked.concat(rest).slice(0, 2); }
  jobLine(after) { const n = this.nextJobs(after); if (!n.length) return ''; const P = this.player;
    return `<p class="nx">NEXT ${n.map(d => `<span style="color:${FACTIONS[d.faction]?.color || '#ffd23a'}">${(d.title || '').replace(/^.*? — /, '')}</span> · ${d.giver || ''} (${(Math.hypot(d.start[0] - P.p.x, d.start[1] - P.p.y) / 1000).toFixed(1)} km)${d.requires === after?.id ? ' <b>NEW</b>' : ''}`).join(' &nbsp;|&nbsp; ')}</p>`; }
  showScreen(h) { this.screen.innerHTML = h; this.screen.style.display = 'block'; }
  cleanup() { try { this._lastD?.onCleanup?.(this); } catch (e) { console.warn('onCleanup', e); } this.clearObjectiveObjects(); for (const z of this.zombies) this.scene.remove(z); this.zombies = []; this.markers.forEach(m => m.visible = true); this.cross.style.display = 'none'; }
  update(dt) {
    this.t += dt; this.dlg.update(dt); const P = this.player, A = this.active;
    if (this.trickActive()) this.lastTrick = this.t;
    for (const m of this.markers) { const npc = m.userData.npc; if (npc.userData.head) npc.userData.head.rotation.y = Math.sin(this.t * 0.7) * 0.4;
      const d = m.userData.def; if (d.roam && !this.active && !this.dlg.active) {   // roaming giver: walk the route, pause at each point, marker follows
        const R = m.userData.roam ??= { i: 0, wait: 2, x: d.start[0], y: d.start[1] }; const near = Math.hypot(P.p.x - R.x, P.p.y - R.y) < 4;
        if (!near && (R.wait -= dt) <= 0) { const [tx, ty] = d.roam[R.i], dx = tx - R.x, dy = ty - R.y, L = Math.hypot(dx, dy); if (L < 0.3) { R.i = (R.i + 1) % d.roam.length; R.wait = 2 + Math.random() * 4; } else { const st = Math.min(L, 1.15 * dt); R.x += dx / L * st; R.y += dy / L * st; npc.rotation.y = Math.atan2(dy, dx); } }
        else if (near) npc.rotation.y = Math.atan2(P.p.y - R.y, P.p.x - R.x);
        d.start = [R.x, R.y]; const gz = this.ground.at(R.x, R.y); npc.position.copy(V(R.x + 0.9, R.y + 0.3, gz)); }
      placeBang(m, npc, this.t); }
    if (!A) {
      this.gate?.();
      // walk up + T, like any NPC (no walk-into trigger any more)
      this.talkable = null;
      if (!this.blocking && !P.driving && !this.life?.dead) for (const m of this.markers) { const d = m.userData.def; if (!m.visible) continue; const w = m.userData.wp; const dn = w ? Math.hypot(P.p.x - w.x, P.p.y - w.y) : 1e9; if (dn < 2.6 || Math.hypot(P.p.x - d.start[0], P.p.y - d.start[1]) < 1.8) { this.talkable = d; break; } }
      this.mprompt.style.display = this.talkable ? 'block' : 'none'; if (this.talkable) this.mprompt.textContent = `T — talk to ${this.talkable.giver || 'them'}`;
      this.ui.innerHTML = ''; return;
    }
    const o = A.d.objectives[A.step];
    for (const c of this.cps) c.rotation.y += dt * 1.5;
    // zombies: shamble toward the player when close, bite on contact
    for (const z of this.zombies) {
      const u = z.userData;
      if (u.dead) { if (u.static) continue; ragdollStep(z, dt, this.ground, this.col); if (u.marker) u.marker.visible = false; if (u.deadT > 6) z.visible = false; continue; }
      if (u.static) continue;   // setpiece-owned target (e.g. Peter Frost in his chair): drawn and animated by its owner
      const zf = u.zFn ? u.zFn(u.x, u.y) : null, xfl = zf != null && Math.abs(zf - P.z) > 2.2;   // m33: mall quest zombies carry a per-zombie floor fn (no cross-floor aggro/bites)
      if (u.essential && u.spawn) { const gz = zf ?? this.ground.at(u.x, u.y); if (gz < 0.6 || Math.hypot(u.x - u.spawn[0], u.y - u.spawn[1]) > 90 || !isFinite(u.x)) { u.x = u.spawn[0]; u.y = u.spawn[1]; } if (u.marker) u.marker.scale.set(0.55 + Math.sin(this.t * 4) * 0.06, 0.7, 1); }
      const dx = P.p.x - u.x, dy = P.p.y - u.y, d = Math.hypot(dx, dy);
      if (d < u.aggro && !xfl && !this.dlg.active) { const s = u.speed * dt; u.x += dx / d * s; u.y += dy / d * s; z.rotation.y = Math.atan2(dy, dx); }
      u.ph += dt * (d < u.aggro ? 5 : 1.5); u.legL.rotation.z = Math.sin(u.ph) * 0.4; u.legR.rotation.z = -Math.sin(u.ph) * 0.4; u.armL.rotation.y = Math.sin(u.ph * 0.5) * 0.2;
      z.position.copy(V(u.x, u.y, u.zFn ? u.zFn(u.x, u.y) : this.ground.at(u.x, u.y))); u.head.rotation.x = Math.sin(u.ph * 0.3) * 0.3;
      u.biteT -= dt; if (d < 0.9 && !xfl && u.biteT <= 0 && P.sub !== 'air') { u.biteT = 1.6; A.bites++; this.life?.hurt(10, ''); this.pop(`BITTEN (${A.bites}/3)`, '#ff5040'); P.mode === 'skate' && P.bail && P.bail('Grabbed!'); if (A.bites >= 3) return this.fail('You were bitten three times. Darlene drags you back behind the fence.'); }
    }
    A.objT += dt;
    if (A.d.timeLimit && this.t - A.t0 > A.d.timeLimit) return this.fail('Out of time — it\'s getting dark.');
    if (o && !this.dlg.active) {
      const r = o.update(this, A, dt);
      if (r === true) this.nextObjective(); else if (typeof r === 'string') return this.fail(r);
    }
    if (!this.active) return;
    this.cross.style.display = A.armed && !this.blocking ? 'block' : 'none';
    const oo = A.d.objectives[A.step];
    // M7e job flow: the current objective drives an automatic radar/map waypoint (next checkpoint, else the nearest target) + range
    const tg = this.objTarget(), PP = this.player, GH = window.__GH; let rng = '';
    if (tg) { const dm = Math.hypot(tg.x - PP.p.x, tg.y - PP.p.y); rng = dm > 12 ? `<span class="mr">${dm >= 1000 ? (dm / 1000).toFixed(1) + ' km' : Math.round(dm / 5) * 5 + ' m'}</span>` : ''; if (GH && (!GH.waypoint || GH.waypoint.auto)) GH.waypoint = { x: tg.x, y: tg.y, auto: true }; }
    else if (GH?.waypoint?.auto) GH.waypoint = null;
    this.ui.innerHTML = `<div class="mt">${A.d.title}</div><div class="mo">▸ ${oo ? (oo.hud ? oo.hud(this, A) : oo.title) : ''}${rng}</div><div class="ms">SCORE ${A.score} · ${Math.floor((this.t - A.t0) / 60)}:${String(Math.floor((this.t - A.t0) % 60)).padStart(2, '0')}${A.armed ? ' · CLICK = shoot (trick shots only) / hockey stick up close' : ''}</div>`;
  }
}

// ---------------- Lane Watch 1: "Bins Night" (demo mission) ----------------
const ALIVE = (M) => M.zombies.filter(z => !z.userData.dead);
let _essM = null;
function essentialMat() {   // red downward chevron, drawn on top of everything, unfogged
  if (_essM) return _essM; const c = document.createElement('canvas'); c.width = 64; c.height = 80; const g = c.getContext('2d');
  g.fillStyle = '#000'; g.beginPath(); g.moveTo(4, 6); g.lineTo(60, 6); g.lineTo(32, 76); g.closePath(); g.fill(); g.fillStyle = '#ff2a1a'; g.beginPath(); g.moveTo(12, 12); g.lineTo(52, 12); g.lineTo(32, 64); g.closePath(); g.fill();
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return _essM = new THREE.SpriteMaterial({ map: t, depthTest: false, depthWrite: false, fog: false, transparent: true });
}
export const LANE_WATCH_1 = {
  id: 'lw1_bins_night', giver: 'Darlene', title: 'Lane Watch 1 — Bins Night', faction: 'lanewatch', start: [-452.0, 316.6], npcAt: [-450.0, 316.6, -2.3],
  // Darlene roams 10th St (south sidewalk) instead of standing in the Penthouse entrance; her marker walks with her
  roam: [[-461, 316.6], [-440, 316.8], [-421, 316.4], [-406, 316.2], [-421, 316.4], [-440, 316.8]], par: 240, timeLimit: 480, failScore: -1000,
  rep: { lanewatch: 15, marquee: -2 },
  briefing: [
    ['darlene', "There you are. Thursday's bins night, and nobody's put a cart out on the lane behind 10th since Monday."],
    ['darlene', "The Riches' dog quit barking around supper. Walt says he saw people just... standing back there. Not talking."],
    ['player', "Standing? In this cold?"],
    ['darlene', "That's what I said! Take your board down the lane to 11th and have a look. Stay in the middle, away from the garages."],
    ['darlene', "And take Walt's .22. Only if you have to — and do it properly. No sitting-duck shots. We're not animals here."],
    ['darlene', "If one gets up close, use the hockey stick. Okay? Go on, before the streetlights come on."],
  ],
  debrief: [
    ['darlene', "Three of them? On our lane? ...Okay. Okay. I'm calling a meeting. Church basement, seven o'clock."],
    ['darlene', "You did good. Properly, too. The Lane Watch looks after its own — you're one of us now, if you want it."],
  ],
  objectives: [
    { title: 'Bomb the back lane down to 11th Street (3 checkpoints)',
      setup(M) { M.checkpoint(-465, 340); M.checkpoint(-464.5, 378); M.checkpoint(-463, 428); M.active.skate0 = M.player.score; },
      hud(M) { return `Bomb the back lane to 11th St — checkpoint ${4 - M.cps.filter(c => c.visible).length - (M.cps.filter(c => c.visible).length ? 0 : 0)}/3`; },
      update(M) { const P = M.player; const c = M.cps.find(c => c.visible); if (!c) return true; if (Math.hypot(P.p.x - c.userData.x, P.p.y - c.userData.y) < c.userData.r) { c.visible = false; M.active.score += 150; M.pop('CHECKPOINT +150'); } return !M.cps.some(c => c.visible); } },
    { title: 'Trick-shot the three shamblers on the cross lane',
      lines: [['walt', "Oh jeez. Those are the Penner boys. Were. Don't stand still — get some air under you and then shoot."]],
      setup(M, A) { A.armed = true; M.give('Ruger 10/22'); M.spawnZombie(-440, 378.5, { aggro: 16 }); M.spawnZombie(-420, 377.5, { aggro: 16 }); M.spawnZombie(-404, 377.2, { aggro: 16 }); },
      hud(M) { return `Trick-shot the shamblers (${3 - ALIVE(M).length}/3) — click while in the air, grinding or manualing`; },
      update(M) { return ALIVE(M).length === 0; } },
    { title: "Clear the one at the Riches' gate — on foot, hockey stick",
      lines: [['walt', "There's one more by the Riches' garage. Board off, stick up. Quiet, eh."]],
      setup(M) { M.give('Hockey Stick'); M.spawnZombie(-457.5, 404, { melee: true, speed: 0.6, aggro: 8 }); },
      hud(M) { return "Zombie click: step off (E), walk up and click the one by the Riches' garage"; },
      update(M) { return ALIVE(M).length === 0; } },
    { title: 'Report back to Darlene at the Penthouse',
      lines: [['darlene', "Kid? You okay? Come back up — I'm out front by the lamp post."]],
      setup(M) { M.checkpoint(-454.8, 305.4, 3.5); },   // Darlene waits by the lamp post on the walk, clear of the doors (the mission marker)
      update(M) { const P = M.player; return Math.hypot(P.p.x + 454.8, P.p.y - 305.4) < 3.5; } },
  ],
};

// ---------------- Lane Watch 2: "Past Victoria" (Darlene's brother Ron) ----------------
// The old "don't go past Victoria" warning, turned into a job. Ron Kowalchuk runs the Lane Watch post on Victoria Ave; his pickup
// (and the Kestrel-issue radio in it) is stranded at the break on the 1907 Traffic Bridge, where the middle spans dropped into the
// river. Ride up Victoria, get out on the standing span past the barricade, put down the three Holowaty boys (essential: Lane
// Watch can't steal the kill), grab the radio case from the cab and get it back to Ron before dark. The ice under the break is
// thin: go over the edge and you freeze.
const BR = { x: -188.6, y: 681.6 };   // stranded pickup at the edge of the standing south span (S.bridges truss1907, d ≈ BL/4 − 7 m)
export const LANE_WATCH_2 = {
  id: 'lw2_past_victoria', giver: 'Ron', title: 'Lane Watch 2 — Past Victoria', faction: 'lanewatch', anyShot: true, requires: 'lw1_bins_night', start: [-151.5, 468.0], npcAt: [-153.6, 466.6, 0.6],
  look: { coat: 0x4a5a3a, hairc: 0x8a8478, skin: 0xe2bc9e, hatc: 0x9a2a20, backpack: false }, par: 300, timeLimit: 600, failScore: -1000,
  rep: { lanewatch: 20, kestrel: 5 },
  briefing: [
    ['ron', "You're the one Darlene keeps going on about. Ron. Her brother. Older, better looking, don't tell her."],
    ['ron', "Everybody says don't go past Victoria. I went past Victoria. Got my truck as far as the Traffic Bridge before the middle fell in the river."],
    ['ron', "Didn't fall, mind you. Those theatre freaks on Broadway blew it. Heard them bragging about it on our channel. 'Closing the second act,' they called it."],
    ['player', "You left it on the bridge?"],
    ['ron', "Left it hanging off the end of the good span with the army radio still in the cab. Kestrel lent us that radio. They'll want it back."],
    ['ron', "Holowaty boys followed me up there. They're not the Holowaty boys anymore, eh. You'll have to put them down. You, not my guys — I want it done right."],
    ['ron', "Up Victoria, past the barricade, out to the truck. Don't go near the edge. That ice won't hold a cat."],
  ],
  debrief: [
    ['ron', "That's the one. Still smells like my coffee. ...Thanks, kid. Really."],
    ['ron', "Kestrel'll hear about this. Lane Watch looks after its own, and the army looks after the Lane Watch. Ask the quartermaster about a rifle."],
    ['player', "The Omerta says the army made the clowns. Some kind of serum."],
    ['ron', "The Omerta says a lot of things, usually in pinstripes. Army brings us rifles, rations and diesel. The freaks bring bombs. Not a hard choice, kid."],
  ],
  objectives: [
    { title: 'Ride up Victoria Ave to the Traffic Bridge (3 checkpoints)',
      setup(M) { M.checkpoint(-149.0, 520.0); M.checkpoint(-156.0, 572.0); M.checkpoint(-177.4, 643.5, 3.5); },
      hud(M) { return `Up Victoria to the Traffic Bridge — checkpoint ${3 - M.cps.filter(c => c.visible).length}/3`; },
      update(M) { const P = M.player; const c = M.cps.find(c => c.visible); if (!c) return true; if (Math.hypot(P.p.x - c.userData.x, P.p.y - c.userData.y) < c.userData.r) { c.visible = false; M.active.score += 150; M.pop('CHECKPOINT +150'); } return !M.cps.some(c => c.visible); } },
    { title: 'Put down the three Holowaty boys on the span',
      lines: [['ron', "(radio) That's them by the truck. Take your time. Nobody else is gonna take that shot for you."]],
      setup(M, A) { A.armed = true; for (const [x, y] of [[-183.6, 664.8], [-185.6, 671.2], [-187.0, 676.0]]) M.spawnZombie(x, y, { aggro: 18, speed: 1.0 }); },
      hud(M) { return `Holowaty boys (${3 - ALIVE(M).length}/3) — only your shots count`; },
      update(M) { return ALIVE(M).length === 0; } },
    { title: "Grab the radio case from Ron's truck",
      setup(M) { M.checkpoint(BR.x, BR.y, 2.2); },
      hud(M) { return "Get the radio case from the cab — careful at the edge"; },
      update(M) { const P = M.player; if (Math.hypot(P.p.x - BR.x, P.p.y - BR.y) < 2.2) { M.pop('RADIO CASE +300'); M.active.score += 300; return true; } } },
    { title: 'Bring the radio back to Ron on Victoria Ave',
      lines: [['ron', "(radio) Got it? Good. Now get off that bridge — I hear more of 'em coming up the bank."]],
      setup(M) { M.checkpoint(-151.5, 468.0, 3.5); for (const [x, y] of [[-170, 610], [-162, 590], [-150, 545]]) M.spawnZombie(x, y, { aggro: 14, essential: false }); },
      update(M) { const P = M.player; return Math.hypot(P.p.x + 151.5, P.p.y - 468.0) < 3.5; } },
  ],
};

// ---------------- Strangers & Freaks (no faction) ----------------
// Reusable one-off missions from oddballs met in the world (GTA V / Red Dead style): '?' marker + radar blip, no rep with any
// faction, played once, any clean shot counts. The giver is usually a setpiece-owned figure (def.npcObj) rather than a standing NPC.
export function strangerMission(def) { return Object.assign({ type: 'stranger', faction: null, rep: {}, once: true, anyShot: true }, def); }

// t367u: weapons in the old counted bag (S.inv) become condition-tracked instances (S.wpn); found/bought before condition existed = 100 %
export function migrateWeapons(S) { S.wpn ??= []; for (const k of ['primary', 'secondary']) if (S.loadout?.[k] === '.22 Rifle (2H)') S.loadout[k] = 'Ruger 10/22'; if (S.inv?.['.22 Rifle (2H)']) { S.inv['Ruger 10/22'] = S.inv['.22 Rifle (2H)']; delete S.inv['.22 Rifle (2H)']; } for (const [n, k] of Object.entries(S.inv || {})) if (ITEMS[n]?.cat === 'weapon' && k > 0) { for (let i = 0; i < k; i++) S.wpn.push({ n, c: 100 }); delete S.inv[n]; } }
