// Single-player campaign framework: local reputation, mission markers, briefing (babble dialogue), objectives, fail/complete screens,
// per-mission local leaderboards (shape matches a future online board: {missionId, score, time, date, name}).
import * as THREE from 'three';
import { npcReady, makeRigged } from './npc.js';
import { useRound } from './gtahud.js';
import { V } from './world.js';
import { Dialogue } from './dialogue.js';
const KEY = 'saskatoon07.campaign.v1';
export const FACTIONS = {
  lanewatch: { name: 'Lane Watch', turf: 'Buena Vista camp', color: '#e8c040' },
  marquee: { name: 'Marquee Guild', turf: 'Broadway (behind the horde)', color: '#7aa0d8' },
  midway: { name: 'Midway Kings', turf: 'the fairgrounds', color: '#c86a4a' },
  wheatbelt: { name: 'Wheatbelt Co-op', turf: 'the grain farlands', color: '#8ab070' },
  saltline: { name: 'Saltline', turf: 'the coast', color: '#a0a0b0' },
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

export class Missions {
  constructor({ scene, camera, player, ground, col, hud }) {
    Object.assign(this, { scene, camera, player, ground, col, hud }); this.dlg = new Dialogue(); this.S = Save.load(); this.S.inv ??= {}; if (this.S.loadout) Object.assign(player.loadout, this.S.loadout);
    this.active = null; this.markers = []; this.zombies = []; this.cps = []; this.ray = new THREE.Raycaster(); this.lastTrick = -9; this.t = 0;
    this.ui = document.createElement('div'); this.ui.id = 'mission'; document.body.appendChild(this.ui);
    this.cross = document.createElement('div'); this.cross.id = 'cross'; document.body.appendChild(this.cross);
    this.screen = document.createElement('div'); this.screen.id = 'mscreen'; document.body.appendChild(this.screen);
    this.defs = [LANE_WATCH_1]; this.FACTIONS = FACTIONS; this.repTier = repTier;
    for (const d of this.defs) this.addMarker(d);
    window.addEventListener('mousedown', (e) => { if (e.button === 0 && !this.dlg.active && !this.blocking && !this.player.driving && !this.player.paused && (this.active?.armed || (!this.active && this.S.done.lw1_bins_night))) this.fire(); });
    window.addEventListener('keydown', (e) => { if (this.screen.style.display === 'block' && (e.code === 'Space' || e.code === 'Enter')) { this.screen.style.display = 'none'; } });
  }
  give(item) {
    const where = this.player.giveItem(item);
    if (where === 'bag') { this.S.inv[item] = (this.S.inv[item] || 0) + 1; this.pop(`${item} → bag (both slots full — Tab)`); }
    else if (where !== 'slot') this.pop(`${item} → ${where.toUpperCase()} slot`);
    this.S.loadout = { ...this.player.loadout }; Save.save(this.S);
  }
  get blocking() { return this.dlg.active || this.screen.style.display === 'block'; }
  addMarker(d) {
    const [x, y] = d.start, z = this.ground.at(x, y);
    const m = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.1, 2.4, 20, 1, true), new THREE.MeshBasicMaterial({ color: 0xf0c020, transparent: true, opacity: 0.45, side: THREE.DoubleSide, depthWrite: false }));
    m.position.copy(V(x, y, z + 1.2)); m.userData.def = d; this.scene.add(m); this.markers.push(m);
    let npc;   // Darlene: retired dispatcher, red parka, grey hair, navy toque
    if (npcReady()) { npc = makeRigged('civ', { coat: 0x8a2a22, hairc: 0xa8a8a0, skin: 0xe8c4ac, hatc: 0x2a4a8a, backpack: false }); npc.traverse(o => { if (o.isMesh) o.userData.npc = null; }); npc.userData.npc = true; }
    else { npc = makeZombie(); npc.userData.npc = true; npc.traverse(o => { if (o.isMesh && o.material.color?.getHex() === 0x7d8a72) o.material = new THREE.MeshBasicMaterial({ color: 0xd8b8a0 }); });
    const ud = npc.userData; ud.armL.rotation.z = -1.3; ud.armR.rotation.z = -1.3; ud.armL.position.set(0.04, 1.15, 0.29); ud.armR.position.set(0.04, 1.15, -0.29); }
    npc.position.copy(V(x + 1.8, y + 0.6, z)); npc.rotation.y = Math.PI; this.scene.add(npc); m.userData.npc = npc;
  }
  start(d) {
    if (d.time != null) window.__DAY?.set(d.time);   // missions can pin a time of day
    this.active = { d, step: -1, score: 0, t0: this.t, bites: 0, lames: 0, tshots: 0, armed: false, objT: 0 };
    this.markers.forEach(m => m.visible = false);
    this.dlg.play(d.briefing, () => this.nextObjective());
  }
  nextObjective() {
    const A = this.active; A.step++; A.objT = 0; this.clearObjectiveObjects();
    const o = A.d.objectives[A.step]; if (!o) { A.armed = false; return this.dlg.play(A.d.debrief || [], () => this.complete()); }
    o.setup?.(this, A); this.pop(o.title);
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
    this.scene.add(z); this.zombies.push(z); return z;
  }
  trickActive() { return ['air', 'grind', 'manual'].includes(this.player.sub) && this.player.mode === 'skate'; }
  fire() {
    // one click = the stick up close on foot, otherwise Walt's .22 (free roam unlocks after Bins Night). Survivors can be hit too —
    // that is what provokes them (life.js).
    const A = this.active, P = this.player, L = this.life; this.ray.setFromCamera(new THREE.Vector2(0, 0), this.camera); this.ray.far = 40;
    const targets = [...this.zombies, ...(L ? L.zombies : [])].filter(z => !z.userData.dead), npcs = L ? L.npcs.filter(n => !n.userData.dead) : [];
    const hits = this.ray.intersectObjects([...targets, ...npcs], true);
    const pp = V(P.p.x, P.p.y, P.z + 1);
    const melee0 = P.mode === 'walk' && hits.length && hits[0].object.userData.zombie && hits[0].object.userData.zombie.position.distanceTo(pp) < 2.6;
    if (!melee0 && !useRound(P, (t, c) => this.pop(t, c))) return;   // ammo: clip/reserve per gun type (gtahud.js)
    this.flash();
    if (!hits.length) return;
    const o = hits[0].object;
    if (o.userData.npc && !o.userData.zombie) { const n = o.userData.npc, melee = n.position.distanceTo(pp) < 2.6 && P.mode === 'walk'; L.attackNpc(n, melee); return; }
    const z = o.userData.zombie, d = z.position.distanceTo(pp), amb = !!z.userData.ambient;
    const award = (label, pts) => { if (A && !amb) this.kill(z, label, pts); else { L.killZombie(z, 'player'); if (A) A.score += pts; else P.score += pts; this.pop(`${label} +${pts}`); } };
    if (d < 2.6 && P.mode === 'walk') { award('ZOMBIE CLICK', 250); return; }        // hockey-stick clear, up close on foot
    if (z.userData.melee) { this.pop('Up close, on foot — hockey stick!'); return; }
    const grace = this.t - this.lastTrick < 0.75;
    // two-handed long gun fired from the board: stance penalty (1 in 3 shots go wide unless you're airborne)
    const W = P.weapon() || '';
    if (P.mode === 'skate' && /\(2H\)|AR|LMG/.test(W) && P.sub !== 'air' && Math.random() < 0.33) { this.pop('Wobbly stance — shot went wide', '#ff9040'); return; }
    if (!(this.trickActive() || grace) && (window.__DAY?.n || 0) > 0.5 && !z.userData.hit1 && Math.random() < 0.5) { z.userData.hit1 = true; this.pop('NIGHT WALKER — hit it again', '#ff9040'); return; }   // night: ~1.5x health
    if (this.trickActive() || grace) { const mult = Math.max(1, P.comboMult); award(`TRICK SHOT ×${mult}`, 400 * mult); if (A) A.tshots++; }
    else if (A) { A.score -= 500; A.lames++; if (amb) L.killZombie(z, 'player'); else this.kill(z, 'LAMESHOT −500', 0); this.pop('LAMESHOT −500', '#ff5040'); if (A.score <= A.d.failScore) this.fail('Too many lameshots. "We don\'t do that here." — Darlene'); }
    else { P.score -= 500; L.killZombie(z, 'player'); this.pop('LAMESHOT −500 (skate score)', '#ff5040'); }
  }
  kill(z, label, pts) { z.userData.dead = true; z.userData.deadT = 0; ragdollStart(z, this.player.p.x, this.player.p.y, /TRICK/.test(label) ? 1.4 : 0.8); if (pts) { this.active.score += pts; this.pop(`${label} +${pts}`); } }
  flash() { this.cross.classList.add('fire'); setTimeout(() => this.cross.classList.remove('fire'), 80); }
  pop(t, c = '#ffd040') { const e = document.createElement('div'); e.className = 'mpop'; e.style.color = c; e.textContent = t; document.body.appendChild(e); setTimeout(() => e.remove(), 2200); }
  fail(why) {
    const A = this.active; if (!A) return; this.active = null; this.cleanup();
    this.showScreen(`<h1 style="color:#ff5040">MISSION FAILED</h1><h2>${A.d.title}</h2><p>${why}</p><p>Score ${A.score} · Lameshots ${A.lames}</p><p class="k">Walk back to the yellow marker to retry · SPACE to close</p>`);
  }
  complete() {
    const A = this.active, d = A.d, time = this.t - A.t0; this.active = null;
    const timeBonus = Math.max(0, Math.round((d.par - time) * 20)); A.score += timeBonus - A.bites * 150 + (this.player.score - A.skate0);
    const S = this.S; S.done[d.id] = true; for (const [f, v] of Object.entries(d.rep)) S.rep[f] = Math.max(-100, Math.min(100, (S.rep[f] || 0) + v));
    const b = (S.boards[d.id] ||= []); const entry = { missionId: d.id, score: A.score, time: Math.round(time), date: new Date().toISOString().slice(0, 10), name: 'YOU' };
    b.push(entry); b.sort((p, q) => q.score - p.score); S.boards[d.id] = b.slice(0, 10); Save.save(S); this.cleanup();
    const rank = S.boards[d.id].indexOf(entry) + 1;
    const rows = S.boards[d.id].slice(0, 5).map((e, i) => `<tr${e === entry ? ' class="me"' : ''}><td>${i + 1}</td><td>${e.score}</td><td>${Math.floor(e.time / 60)}:${String(e.time % 60).padStart(2, '0')}</td><td>${e.date}</td></tr>`).join('');
    this.showScreen(`<h1>MISSION COMPLETE</h1><h2>${d.title}</h2>
      <p>Score <b>${A.score}</b> (time bonus ${timeBonus}, trick shots ${A.tshots}, lameshots ${A.lames}, bites ${A.bites}) · rank #${rank}</p>
      <p>${Object.entries(d.rep).map(([f, v]) => `<span style="color:${FACTIONS[f]?.color}">${FACTIONS[f]?.name ?? f} ${v > 0 ? '+' : ''}${v}</span> → ${S.rep[f]} (${repTier(S.rep[f])})`).join(' · ')}</p>
      <table><tr><th>#</th><th>Score</th><th>Time</th><th>Date</th></tr>${rows}</table><p class="k">Local leaderboard · SPACE to close</p>`);
  }
  showScreen(h) { this.screen.innerHTML = h; this.screen.style.display = 'block'; }
  cleanup() { this.clearObjectiveObjects(); for (const z of this.zombies) this.scene.remove(z); this.zombies = []; this.markers.forEach(m => m.visible = true); this.cross.style.display = 'none'; }
  update(dt) {
    this.t += dt; this.dlg.update(dt); const P = this.player, A = this.active;
    if (this.trickActive()) this.lastTrick = this.t;
    for (const m of this.markers) { m.rotation.y += dt; const npc = m.userData.npc; npc.userData.head.rotation.y = Math.sin(this.t * 0.7) * 0.4; }
    if (!A) {
      if (!this.blocking && !P.driving && !this.life?.dead) for (const m of this.markers) { const d = m.userData.def; if (Math.hypot(P.p.x - d.start[0], P.p.y - d.start[1]) < 1.6) { if (P.mode === 'skate') { P.v = 0; } this.start(d); break; } }
      this.ui.innerHTML = ''; return;
    }
    const o = A.d.objectives[A.step];
    for (const c of this.cps) c.rotation.y += dt * 1.5;
    // zombies: shamble toward the player when close, bite on contact
    for (const z of this.zombies) {
      const u = z.userData;
      if (u.dead) { ragdollStep(z, dt, this.ground, this.col); if (u.deadT > 6) z.visible = false; continue; }
      const dx = P.p.x - u.x, dy = P.p.y - u.y, d = Math.hypot(dx, dy);
      if (d < u.aggro && !this.dlg.active) { const s = u.speed * dt; u.x += dx / d * s; u.y += dy / d * s; z.rotation.y = Math.atan2(dy, dx); }
      u.ph += dt * (d < u.aggro ? 5 : 1.5); u.legL.rotation.z = Math.sin(u.ph) * 0.4; u.legR.rotation.z = -Math.sin(u.ph) * 0.4; u.armL.rotation.y = Math.sin(u.ph * 0.5) * 0.2;
      z.position.copy(V(u.x, u.y, this.ground.at(u.x, u.y))); u.head.rotation.x = Math.sin(u.ph * 0.3) * 0.3;
      u.biteT -= dt; if (d < 0.9 && u.biteT <= 0 && P.sub !== 'air') { u.biteT = 1.6; A.bites++; this.life?.hurt(10, ''); this.pop(`BITTEN (${A.bites}/3)`, '#ff5040'); P.mode === 'skate' && P.bail && P.bail('Grabbed!'); if (A.bites >= 3) return this.fail('You were bitten three times. Darlene drags you back behind the fence.'); }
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
    this.ui.innerHTML = `<div class="mt">${A.d.title}</div><div class="mo">▸ ${oo ? (oo.hud ? oo.hud(this, A) : oo.title) : ''}</div><div class="ms">SCORE ${A.score} · ${Math.floor((this.t - A.t0) / 60)}:${String(Math.floor((this.t - A.t0) % 60)).padStart(2, '0')}${A.armed ? ' · CLICK = shoot (trick shots only) / hockey stick up close' : ''}</div>`;
  }
}

// ---------------- Lane Watch 1: "Bins Night" (demo mission) ----------------
const ALIVE = (M) => M.zombies.filter(z => !z.userData.dead);
export const LANE_WATCH_1 = {
  id: 'lw1_bins_night', title: 'Lane Watch 1 — Bins Night', faction: 'lanewatch', start: [-458.9, 297.9], par: 240, timeLimit: 480, failScore: -1000,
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
      setup(M, A) { A.armed = true; M.give(".22 Rifle (2H)"); M.spawnZombie(-440, 378.5, { aggro: 16 }); M.spawnZombie(-420, 377.5, { aggro: 16 }); M.spawnZombie(-404, 377.2, { aggro: 16 }); },
      hud(M) { return `Trick-shot the shamblers (${3 - ALIVE(M).length}/3) — click while in the air, grinding or manualing`; },
      update(M) { return ALIVE(M).length === 0; } },
    { title: "Clear the one at the Riches' gate — on foot, hockey stick",
      lines: [['walt', "There's one more by the Riches' garage. Board off, stick up. Quiet, eh."]],
      setup(M) { M.give('Hockey Stick'); M.spawnZombie(-457.5, 404, { melee: true, speed: 0.6, aggro: 8 }); },
      hud(M) { return "Zombie click: step off (E), walk up and click the one by the Riches' garage"; },
      update(M) { return ALIVE(M).length === 0; } },
    { title: 'Report back to Darlene at the Penthouse',
      lines: [['darlene', "Kid? You okay? Come back up — I'm out front under the canopy."]],
      setup(M) { M.checkpoint(-458.9, 298.6, 3.5); },   // Darlene waits under the canopy by the door (the mission marker)
      update(M) { const P = M.player; return Math.hypot(P.p.x + 458.9, P.p.y - 298.6) < 3.5; } },
  ],
};
