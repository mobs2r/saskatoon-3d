// DR: grab-and-eat food in the malls (Dead Rising style): Jones Soda, 0.63 pizza, Vlad Norton's coffee + donuts, OJ, cabbage... sit on
// benches / counters along the concourses. Walk up, B to eat on the spot (heals right away, no menu). Each spot restocks after 6 game hours.
import * as THREE from 'three';
import { V } from './world.js';
import { sfx } from './dialogue.js';

const FOOD = [
  { n: 'Jones Soda', heal: 12, c: 0x3ad86a, k: 'bottle', say: 'Fufu Berry. Cane sugar. Hits different.' }, { n: 'Pizza Slice (0.63)', heal: 20, c: 0xe8b040, k: 'slice' },
  { n: "Coffee (Vlad Norton's)", heal: 10, c: 0xf4ecd8, k: 'cup' }, { n: "Donut (Vlad Norton's)", heal: 10, c: 0xc87a3a, k: 'donut' },
  { n: 'Orange Juice', heal: 15, c: 0xffa020, k: 'carton' }, { n: 'Perogies (half dozen)', heal: 25, c: 0xf0e0b0, k: 'plate' }, { n: 'Saskatoon Berry Pie', heal: 40, c: 0x5a2a6a, k: 'pie' },
];
function model(f) { const g = new THREE.Group(), M = (c) => new THREE.MeshLambertMaterial({ color: c, flatShading: true }); const add = (geo, c, y, sx = 1, sy = 1, sz = 1) => { const m = new THREE.Mesh(geo, M(c)); m.position.y = y; m.scale.set(sx, sy, sz); g.add(m); return m; };
  if (f.k === 'bottle') { add(new THREE.CylinderGeometry(0.035, 0.035, 0.16, 7), f.c, 0.08); add(new THREE.CylinderGeometry(0.012, 0.03, 0.06, 6), f.c, 0.19); add(new THREE.CylinderGeometry(0.036, 0.036, 0.05, 7), 0xf4ecd8, 0.08); }
  else if (f.k === 'slice') { const s = add(new THREE.ConeGeometry(0.12, 0.02, 3), f.c, 0.02); s.rotation.x = 0; add(new THREE.CylinderGeometry(0.03, 0.03, 0.005, 6), 0xb02010, 0.035, 1, 1, 1); }
  else if (f.k === 'cup') { add(new THREE.CylinderGeometry(0.045, 0.035, 0.13, 8), 0xa02020, 0.065); add(new THREE.CylinderGeometry(0.047, 0.047, 0.015, 8), 0xf4ecd8, 0.135); }
  else if (f.k === 'donut') { const d = add(new THREE.TorusGeometry(0.045, 0.022, 5, 9), f.c, 0.03); d.rotation.x = Math.PI / 2; }
  else if (f.k === 'carton') { add(new THREE.BoxGeometry(0.07, 0.18, 0.07), f.c, 0.09); add(new THREE.BoxGeometry(0.072, 0.03, 0.072), 0xf4ecd8, 0.19); }
  else if (f.k === 'plate') { add(new THREE.CylinderGeometry(0.11, 0.09, 0.015, 10), 0xf4f4f4, 0.008); for (let i = 0; i < 6; i++) { const p = add(new THREE.SphereGeometry(0.03, 5, 3), f.c, 0.025, 1.4, 0.5, 1); p.position.x = Math.cos(i) * 0.05; p.position.z = Math.sin(i) * 0.05; } }
  else { add(new THREE.CylinderGeometry(0.11, 0.1, 0.04, 10), 0xc89050, 0.02); add(new THREE.CylinderGeometry(0.1, 0.1, 0.01, 10), f.c, 0.045); }
  // a little glow ring so it reads at a glance (DR style item shimmer)
  const r = new THREE.Mesh(new THREE.RingGeometry(0.16, 0.2, 14), new THREE.MeshBasicMaterial({ color: 0x9aff7a, transparent: true, opacity: 0.45, depthWrite: false })); r.rotation.x = -Math.PI / 2; r.position.y = 0.01; g.add(r); g.userData.ring = r; return g; }

export function installFood({ ground, P, L, MS }) {
  const SV = MS.S; SV.dr ??= {}; const F = SV.dr.food ??= {}; const list = []; let built = false, near = null;
  const prompt = document.createElement('div'); prompt.style.cssText = 'position:fixed;left:50%;bottom:27%;transform:translateX(-50%);font:600 15px Questrial,sans-serif;color:#9aff7a;text-shadow:0 2px 3px #000;pointer-events:none;display:none;z-index:30'; document.body.appendChild(prompt);
  const H = () => window.__DAY?.h ?? 13; const rnd = (s) => () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
  function build() { const A = window.__MALLS; if (!A?.malls?.length) return false;
    for (const m of A.malls) { const sp = m.spec, O = m.def.O, r = rnd((sp.seed || 5) * 97 + 13); if (!sp.walk?.length) continue; let k = 0;
      for (let tries = 0; tries < 300 && k < 8; tries++) { const w = sp.walk[Math.floor(r() * sp.walk.length)]; if ((w[5] || 0) !== 0) continue; const u = w[0] + 1 + r() * Math.max(0.1, w[2] - w[0] - 2), v = w[1] + 1 + r() * Math.max(0.1, w[3] - w[1] - 2);
        if (list.some(o => o.m === m && Math.hypot(o.x - O.x - u, o.y - O.y - v) < 14)) continue; const f = FOOD[(k + Math.floor(r() * 3)) % FOOD.length], id = sp.id + ':f' + k; k++;
        const x = O.x + u, y = O.y + v, z = ground.at(x, y), g = model(f); g.position.copy(V(x, y, z + 0.02)); g.rotation.y = r() * 6.28; m.def.g.add(g); const o = { id, f, m, g, x, y, z }; g.visible = !(F[id] > H()); list.push(o); } }
    api.list = list; return true; }
  function eat(o) { const hp0 = L.hp; L.hp = Math.min(100, (L.hp || 0) + o.f.heal); F[o.id] = H() + 6; o.g.visible = false; MS.pop(`${o.f.n}: +${Math.round(L.hp - hp0)} HP${o.f.say ? ' — ' + o.f.say : ''}`, '#9aff7a'); sfx?.('thud', 0.3); MS.save?.(); }
  addEventListener('keydown', (e) => { if (e.code !== 'KeyB' || e.repeat || !near || MS.blocking || window.__INV?.open || P.driving) return; e.preventDefault(); e.stopImmediatePropagation(); eat(near); }, true);
  (window.__TICKS ||= []).push((dt) => { if (!built) { built = build(); if (!built) return; } near = null; const h = H();
    for (const o of list) { if (!o.g.visible) { if (!(F[o.id] > h)) o.g.visible = true; continue; } o.g.userData.ring.material.opacity = 0.3 + 0.2 * Math.sin(performance.now() / 300); if (Math.hypot(P.p.x - o.x, P.p.y - o.y) < 1.3 && Math.abs(P.z - o.z) < 1.5) near = o; }
    const show = near && !MS.blocking && !window.__INV?.open; prompt.style.display = show ? 'block' : 'none'; if (show) prompt.textContent = `B — EAT ${near.f.n} (+${near.f.heal} HP)`; });
  const api = { list, eat, FOOD }; return api;
}
