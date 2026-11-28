// DR: dirt bikes + the 10 Dead Rising 2 combo bikes. A "Kawasucky KX250" dirt bike waits outside every mall. Stand by one holding the
// right item and press B to build the combo bike (DR2 recipe: Dirt Bike + item). Bikes ride on the shared Vehicle physics (E on/off) with
// a short wheelbase, a visible rider and their own weapon: Slicecycle (chainsaws on the forks), Bazooka Bike (LMB rockets), Machine Gun
// Bike (LMB, auto), Rabbit + Wheelchair bikes (front plow), and five paint jobs with their DR2 perks.
import * as THREE from 'three';
import { V } from './world.js';
import { Vehicle } from './vehicle.js';
import { makePerson } from './life.js';
import { sfx } from './dialogue.js';
import { psxMaterial } from './psx.js';

const PAINT = { great_american: [0xf4f4f4, 0xc01818, 0x1a3a8a], green_machine: [0x2aa83a, 0x111111, 0x2aa83a], red_rocket: [0xc81818, 0x111111, 0xffd040], blue_thunder: [0x1a4ac8, 0xf4f4f4, 0x1a4ac8], purple_punisher: [0x6a2aa8, 0x111111, 0xd8d8d8] };
const PERK = { great_american: { top: 1.12, acc: 1.12, txt: 'all-round +12%' }, green_machine: { grip: 1.3, txt: 'handling +30%' }, red_rocket: { top: 1.3, txt: 'top speed +30%' }, blue_thunder: { acc: 1.35, txt: 'acceleration +35%' }, purple_punisher: { hp: 2, txt: 'double durability' } };
const RECIPE = [['Chainsaw', 'slicecycle'], ['Rocket Launcher', 'bazooka_bike'], ['C9 LMG', 'machine_gun_bike'], ['Robot Bear', 'rabbit_bike'], ['Wheelchair', 'wheelchair_bike'], ['Spray Paint', 'paint']];
const PAINT_ORDER = ['great_american', 'green_machine', 'red_rocket', 'blue_thunder', 'purple_punisher'];

function bikeModel(kind) { const g = new THREE.Group(), M = (c) => psxMaterial({ tint: c }); const P = PAINT[kind] || [0xe86a10, 0x111111, 0xd8d8d8];
  const box = (sx, sy, sz, c, x, y, z, rz = 0) => { const b = new THREE.Mesh(new THREE.BoxGeometry(sx, sy, sz), M(c)); b.position.set(x, y, z); b.rotation.z = rz; g.add(b); return b; };
  const wheel = (x) => { const w = new THREE.Mesh(new THREE.TorusGeometry(0.3, 0.09, 5, 10), M(0x141414)); w.position.set(x, 0.36, 0); g.add(w); const h = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.1, 6), M(0x8a8a8a)); h.rotation.x = Math.PI / 2; h.position.set(x, 0.36, 0); g.add(h); };
  wheel(0.72); wheel(-0.68); box(1.0, 0.1, 0.12, P[1], 0.02, 0.62, 0, 0.12); box(0.46, 0.24, 0.3, P[0], 0.2, 0.86, 0); box(0.6, 0.08, 0.26, 0x1a1a1a, -0.22, 0.9, 0);   // frame, tank, seat
  box(0.06, 0.62, 0.06, P[2], 0.66, 0.66, 0.1, -0.4); box(0.06, 0.62, 0.06, P[2], 0.66, 0.66, -0.1, -0.4); box(0.05, 0.05, 0.7, 0x111111, 0.56, 1.08, 0);   // forks, bars
  box(0.3, 0.06, 0.16, P[0], 0.86, 0.72, 0, -0.3); box(0.36, 0.06, 0.16, P[0], -0.6, 0.78, 0, 0.35); box(0.3, 0.12, 0.12, 0x6a6a6a, -0.25, 0.42, 0.14, 0.2);   // fenders, exhaust
  if (kind === 'great_american') { box(0.47, 0.06, 0.31, P[2], 0.2, 0.99, 0); }
  if (kind === 'slicecycle') for (const s of [-1, 1]) { box(0.7, 0.12, 0.04, 0xd8d8d8, 1.0, 0.5, s * 0.26); box(0.24, 0.18, 0.12, 0xe8a020, 0.62, 0.5, s * 0.26); }
  if (kind === 'bazooka_bike') for (const s of [-1, 1]) { const t = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 1.0, 7), M(0x3a4a2a)); t.rotation.z = Math.PI / 2; t.position.set(0.25, 0.92, s * 0.26); g.add(t); }
  if (kind === 'machine_gun_bike') { box(0.7, 0.07, 0.07, 0x1a1a1a, 0.95, 1.06, 0); box(0.22, 0.16, 0.12, 0x2a2a2a, 0.6, 1.02, 0); box(0.12, 0.2, 0.1, 0x3a3a2a, 0.62, 0.86, 0.12); }
  if (kind === 'rabbit_bike') { const h = new THREE.Mesh(new THREE.SphereGeometry(0.32, 7, 5), M(0xf0c8d8)); h.position.set(1.02, 0.78, 0); g.add(h); for (const s of [-1, 1]) box(0.08, 0.42, 0.1, 0xf0c8d8, 1.0, 1.22, s * 0.12); box(0.04, 0.06, 0.06, 0x111111, 1.32, 0.84, 0.1); box(0.04, 0.06, 0.06, 0x111111, 1.32, 0.84, -0.1); }
  if (kind === 'wheelchair_bike') { box(0.5, 0.06, 0.5, 0x1a1a1a, 0.1, 0.62, 0.62); box(0.06, 0.5, 0.5, 0x1a1a1a, -0.16, 0.86, 0.62); const w = new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.03, 4, 12), M(0x9a9a9a)); w.position.set(0.1, 0.3, 0.9); g.add(w); }
  return g; }

class Bike extends Vehicle {
  buildInterior() { this.interior = new THREE.Group(); this.g.add(this.interior); this.wheel = new THREE.Group(); this.interior.add(this.wheel); this.eye = new THREE.Vector3(0, 1.6, 0); }
  enter() { super.enter(); this.wb = 1.45; if (this.rider) this.rider.visible = true; }
  exit() { super.exit(); if (!this.driving && this.rider) this.rider.visible = false; }
  setFp(on) { this.fp = false; this.interior.visible = false; for (const m of this.g.children) m.visible = true; if (this.rider) this.rider.visible = this.driving; }
}

export function installBikes({ scene, ground, col, P, L, MS, dr }) {
  const VM = () => window.__VEH; const bikes = []; let built = false, near = null;
  const prompt = document.createElement('div'); prompt.style.cssText = 'position:fixed;left:50%;bottom:35%;transform:translateX(-50%);font:600 15px Questrial,sans-serif;color:#ffd040;text-shadow:0 2px 3px #000;pointer-events:none;display:none;z-index:30'; document.body.appendChild(prompt);
  function make(kind, x, y, a) { const vm = VM(); if (!vm) return null; const g = bikeModel(kind), q = { x, y }; col?.resolve?.(q, 1.0, ground.at(x, y), 0.4);
    const rider = makePerson({ coat: 0x3a2a20 }); rider.position.set(-0.15, 0.25, 0); rider.scale.setScalar(0.95); rider.visible = false; g.add(rider);
    const v = new Bike({ scene, ground, col, player: P, input: vm.input, car: { c: { m: 'dirtbike', x: q.x, y: q.y, a: a * 180 / Math.PI, c: 'orange' }, g, dim: [2.1, 0.8, 1.2], fuel: 1 } });
    v.wb = 1.45; v.rider = rider; v.kind = kind; v.dr = true; (vm.cars || scene).add(g); vm.list.push(v); bikes.push(v); return v; }
  function build() { const A = window.__MALLS; if (!A?.malls?.length || !VM()) return false;
    for (const m of A.malls) { const sp = m.spec, d = sp.door || sp.alsoIn?.[0]; if (!d) continue; make('dirt', d.x + 5.5, d.y + 3.0, 0); if (sp.alsoIn?.[0]) { const e = sp.alsoIn[0]; make('dirt', e.x + 4.5, e.y - 3.5, Math.PI / 2); } }
    api.bikes = bikes; return true; }
  function upgrade(v, kind) { const vm = VM(); const x = v.x, y = v.y, a = v.yaw; vm.remove(v); bikes.splice(bikes.indexOf(v), 1); const nb = make(kind, x, y, a); nb.perk = PERK[kind]; if (nb.perk?.hp) nb.hp = 200; return nb; }
  function recipe(v) { const n = P.weapon(); if (!n) return null; for (const [ing, out] of RECIPE) if (n === ing) { if (out === 'paint') { const i = PAINT_ORDER.indexOf(v.kind); return PAINT_ORDER[(i + 1) % PAINT_ORDER.length]; } return v.kind === out ? null : out; } return null; }
  const NAME = (k) => window.__REG?.bikes?.find(b => b.id === k)?.name || 'Dirt Bike';
  addEventListener('keydown', (e) => { if (e.code !== 'KeyB' || e.repeat || !near || MS.blocking || window.__INV?.open || P.driving) return; const out = recipe(near); if (!out) return; e.preventDefault(); e.stopImmediatePropagation();
    const n = P.weapon(), slot = P.loadout[P.activeSlot] === n ? P.activeSlot : (P.activeSlot === 'primary' ? 'secondary' : 'primary'); P.loadout[slot] = null; const nb = upgrade(near, out); dr.banner?.(NAME(out).toUpperCase(), 'COMBO BIKE' + (nb.perk ? ' · ' + nb.perk.txt : '')); dr.addPP?.(1000, 'COMBO BIKE'); sfx?.('thud', 0.8); MS.save?.(); }, true);
  // weapons
  const shots = []; let fireT = 0, lmb = false; addEventListener('mousedown', (e) => { if (e.button === 0) lmb = true; }); addEventListener('mouseup', (e) => { if (e.button === 0) lmb = false; });
  const alive = () => [...(L?.zombies || []), ...(MS.zombies || [])].filter(z => !z.userData.dead && z.parent && !z.userData.boss);
  const zp = (z) => ({ x: z.userData.x ?? z.position.x, y: z.userData.y ?? -z.position.z });
  function tick(dt) { if (!built) { built = build(); if (!built) return; } near = null;
    if (!P.driving) { for (const v of bikes) if (Math.hypot(P.p.x - v.x, P.p.y - v.y) < 2.4) near = v; const out = near && recipe(near); const show = !!out && !MS.blocking && !window.__INV?.open; prompt.style.display = show ? 'block' : 'none'; if (show) prompt.textContent = `B — BUILD ${NAME(out).toUpperCase()} (${NAME(near.kind)} + ${P.weapon()})`; }
    else prompt.style.display = 'none';
    const v = VM()?.active; if (v?.dr && v.driving) { const fx = Math.cos(v.yaw), fy = Math.sin(v.yaw), sp = Math.abs(v.v);
      if (v.perk?.grip && v.vel) { const lat = v.vel.x * fy - v.vel.y * fx, k = 1 - Math.exp(-(v.perk.grip - 1) * 7 * dt); v.vel.x -= fy * lat * k; v.vel.y += fx * lat * k; }   // Green Machine: bleeds sideways slip faster
      if (v.perk && v.v > 0) { const k = (v.perk.acc || 1) * (v.perk.top || 1); if (k > 1) v.v += (k - 1) * Math.min(v.v, 14) * dt * 0.6; }
      if ((v.kind === 'slicecycle' || v.kind === 'rabbit_bike' || v.kind === 'wheelchair_bike') && sp > 2) for (const z of alive()) { const p = zp(z), dx = p.x - v.x, dy = p.y - v.y, ahead = dx * fx + dy * fy, side = Math.abs(-dx * fy + dy * fx); if (ahead > -0.4 && ahead < 1.8 && side < (v.kind === 'wheelchair_bike' ? 1.4 : 1.0)) L.killZombie(z, 'player', { x: v.x, y: v.y }, v.kind === 'slicecycle' ? 1.2 : 2.6); }
      fireT -= dt; if (lmb && fireT <= 0 && (v.kind === 'bazooka_bike' || v.kind === 'machine_gun_bike')) { const rk = v.kind === 'bazooka_bike'; fireT = rk ? 0.9 : 0.09;
        const m = new THREE.Mesh(new THREE.BoxGeometry(rk ? 0.4 : 0.25, 0.08, 0.08), new THREE.MeshBasicMaterial({ color: rk ? 0x8a9a6a : 0xffe080 })); const z0 = ground.at(v.x, v.y) + 0.95; m.position.copy(V(v.x + fx, v.y + fy, z0)); m.rotation.y = v.yaw; scene.add(m); shots.push({ m, x: v.x + fx, y: v.y + fy, z: z0, vx: fx * (rk ? 32 : 70) + (v.vel?.x || 0), vy: fy * (rk ? 32 : 70) + (v.vel?.y || 0), t: 0, rk }); sfx?.('thud', rk ? 0.7 : 0.15); } }
    for (let i = shots.length - 1; i >= 0; i--) { const s = shots[i]; s.t += dt; let hit = null; const Z = alive(), n = Math.max(1, Math.ceil(Math.hypot(s.vx, s.vy) * dt / 0.35));   // substeps: a 70 m/s round would skip a 0.6 m body
      for (let k = 0; k < n && !hit; k++) { s.x += s.vx * dt / n; s.y += s.vy * dt / n; for (const z of Z) { const p = zp(z); if (Math.hypot(p.x - s.x, p.y - s.y) < (s.rk ? 1.0 : 0.6)) { hit = z; break; } } } s.m.position.copy(V(s.x, s.y, s.z));
      const g = ground.at(s.x, s.y); if (hit || s.t > (s.rk ? 1.6 : 0.6) || g > s.z) { if (s.rk) dr.explode?.(s.x, s.y, Math.max(g, s.z - 0.5), 5, { x: s.x - s.vx * 0.05, y: s.y - s.vy * 0.05 }); else if (hit) L.killZombie(hit, 'player', { x: s.x - s.vx * 0.02, y: s.y - s.vy * 0.02 }, 1.4); scene.remove(s.m); s.m.geometry.dispose(); shots.splice(i, 1); } } }
  (window.__TICKS ||= []).push(tick);
  const api = { bikes, make, upgrade, PAINT_ORDER }; return api;
}
