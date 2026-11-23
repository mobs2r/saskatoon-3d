// t369u M9c LOOTING (Fallout): fridges, cabinets, desks, lockers, dumpsters, car trunks and bodies. Look at one within reach →
// it highlights and the prompt reads "E — search <name>"; E opens the two-pane transfer UI (container | your grid, inventory.js).
// Contents are rolled once per container (seeded by its id; tables by container kind x faction zone) and saved: what you leave
// stays, what you take is gone for good (SV.looted[id]).  Sources register themselves through window.__LOOTQ (queue, any order).
import * as THREE from 'three';
import { V } from './world.js';
import { pickLoot, lootCond } from './weapons.js';
import { DRINKS } from './drinks_data.js';

export const KINDS = {
  dumpster: { name: 'Dumpster', r: 1.5, h: 1.2, items: [['Jerry Can', 0.4], ['Scrap', 6], ['Canned Beans', 2], ['Bandages', 1], ['Crowbar', 0.5], ['Baseball Bat', 0.4], ['Machete', 0.3], ['Hoodie', 0.6], ['Toque', 0.6]], ammo: [['22', 1], ['shotgun', 0.6]], n: [1, 4] },
  fridge: { name: 'Fridge', r: 0.9, h: 1.4, items: [['Canned Beans', 3], ['Pizza Slice (0.63)', 2], ['Big Slurpee-ish (0.63)', 1.5], ["Coffee (Vlad Norton's)", 1]], ammo: [], n: [0, 3] },
  cabinet: { name: 'Cabinet', r: 0.9, h: 1.0, items: [['Painkillers', 2], ['Bandages', 3], ['First Aid Kit', 0.8], ['Scrap', 2], ['Stim Shot', 0.3]], ammo: [['pistol', 0.5]], n: [0, 3] },
  desk: { name: 'Desk', r: 0.9, h: 0.8, items: [['Scrap', 3], ['Painkillers', 1], ['Shades', 0.6], ['Ball Cap', 0.4]], ammo: [['pistol', 1], ['revolver', 0.5]], gun: ['civ', 0.08], n: [0, 3] },
  locker: { name: 'Locker', r: 0.8, h: 1.8, items: [['Bandages', 1], ['Kevlar Vest', 0.3], ['Hoodie', 1], ['Scrap', 1], ['Lane Watch Helmet', 0.15]], ammo: [['ar', 1], ['pistol', 1], ['shotgun', 0.7]], gun: ['lanewatch', 0.3], n: [1, 3] },
  trunk: { name: 'Trunk', r: 1.1, h: 0.9, items: [['Jerry Can', 0.9], ['Scrap', 3], ['Crowbar', 0.6], ['Canned Beans', 1], ['First Aid Kit', 0.4], ['Parka', 0.4]], ammo: [['shotgun', 1], ['rifle', 0.6], ['22', 1]], gun: ['farm', 0.12], n: [0, 3] },
  rack: { name: 'Clothing rack', r: 1.0, h: 1.5, items: [['Hoodie', 2], ['Toque', 2], ['Parka', 1], ['Jeans', 2], ['Ball Cap', 1.5], ['Shades', 1], ['Skate Shoes', 1]], ammo: [], n: [1, 3] },
  dresser: { name: 'Dresser', r: 0.8, h: 1.0, items: [['Hoodie', 1], ['Jeans', 1], ['Toque', 1], ['Painkillers', 1], ['Scrap', 1], ['Shades', 0.5]], ammo: [['revolver', 0.3], ['22', 0.4]], gun: ['civ', 0.06], n: [0, 3] },
  washer: { name: 'Washer', r: 0.6, h: 0.9, items: [['Hoodie', 1], ['Jeans', 1], ['Toque', 0.6], ['Scrap', 1]], ammo: [], n: [0, 2] },
  till: { name: 'Till', r: 0.6, h: 1.0, items: [['Scrap', 1]], ammo: [], n: [0, 1], cash: 80 },
  crate: { name: 'Supply crate', r: 0.9, h: 0.85, items: [['Jerry Can', 0.4], ['Scrap', 3], ['Canned Beans', 2], ['Bandages', 1.5], ['First Aid Kit', 0.5], ['Crowbar', 0.3], ['Painkillers', 1]], ammo: [['22', 1], ['shotgun', 0.8], ['pistol', 0.6], ['rifle', 0.3]], gun: ['civ', 0.05], n: [1, 3] },   // M12b
  bin: { name: 'Trash bin', r: 0.6, h: 0.95, items: [['Scrap', 4], ['Canned Beans', 0.8], ['Pizza Slice (0.63)', 0.6], ['Toque', 0.3], ['Painkillers', 0.3]], ammo: [['22', 0.4]], n: [0, 2] },   // M12b
  body: { name: 'Body', r: 1.2, h: 0.6, items: [['Bandages', 1], ['Scrap', 1], ['Canned Beans', 0.5]], ammo: [['pistol', 1]], n: [0, 2] },
};
// m24: Jones Soda (main) / Vitaminwater bottles (data/drinks.json weights: Formula 50 the commonest VW), scaled per container kind
const DR = (k) => DRINKS.map(d => [d.n, d.w * k]);
for (const [kind, k] of [['fridge', 0.3], ['bin', 0.05], ['body', 0.06], ['dumpster', 0.06], ['crate', 0.06], ['desk', 0.04], ['trunk', 0.05]]) KINDS[kind].items.push(...DR(k));
const BR = (b) => DRINKS.filter(d => d.brand === b).map(d => [d.n, d.w]);   // a branded machine / cooler only stocks its own brand
KINDS.cooler = { name: 'Drink cooler', r: 0.8, h: 0.6, items: BR('Jones Soda'), ammo: [], n: [2, 6] };
KINDS.vending = { name: 'Vending machine', r: 0.9, h: 1.9, items: BR('Jones Soda'), ammo: [], n: [2, 8], cash: 30 };
KINDS.vending_vw = { ...KINDS.vending, items: BR('Vitaminwater') };
const AMMO_N = { '22': [8, 30], shotgun: [3, 10], pistol: [6, 20], revolver: [3, 10], ar: [8, 30], rifle: [3, 10], '762': [8, 30], smg: [10, 30], '303': [5, 10] };
const FAC_AMMO = { marquee: 'pistol', lanewatch: 'ar', raider: '762', civ: '22', farm: '22' };
// tiny seeded RNG (container contents are stable for a given id)
function rng(seed) { let h = 2166136261; for (const ch of String(seed)) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619); } return () => { h += 0x6D2B79F5; let t = h; t = Math.imul(t ^ t >>> 15, t | 1); t ^= t + Math.imul(t ^ t >>> 7, t | 61); return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
const wpick = (T, r) => { const tot = T.reduce((a, [, w]) => a + w, 0); let x = r() * tot; for (const [n, w] of T) if ((x -= w) <= 0) return n; return T[0][0]; };
export function rollLoot(c) {
  const K = KINDS[c.kind] || KINDS.dumpster, r = rng(c.id), out = [], n = K.n[0] + Math.floor(r() * (K.n[1] - K.n[0] + 1));
  for (let i = 0; i < n; i++) { const it = wpick(K.items, r); const ex = out.find(o => o.n === it && !o.c); if (ex) ex.k++; else out.push({ n: it, k: 1 }); }
  const fac = c.fac || 'civ'; const gunT = c.kind === 'body' ? [fac, fac === 'civ' ? 0.15 : 0.45] : K.gun;
  if (gunT && r() < gunT[1]) { const g = pickLoot(gunT[0], r); out.push({ n: g, k: 1, c: lootCond(g, r) }); }
  const ammoT = c.kind === 'body' ? [[FAC_AMMO[fac] || 'pistol', 1]] : K.ammo; if (ammoT.length && r() < 0.6) { const cal = wpick(ammoT, r), [a, b] = AMMO_N[cal] || [5, 15]; out.push({ ammo: cal, k: a + Math.floor(r() * (b - a)) }); }
  if (c.kind === 'body' || c.kind === 'desk' || K.cash) { const cash = Math.floor(r() * (K.cash || (c.kind === 'body' ? 60 : 25))); if (cash > 3) out.push({ cash, k: cash }); }
  return out;
}
export function buildContainers({ scene, player: P, MS, camera, life }) {
  const SV = MS.S; SV.looted ??= {}; const list = [];
  const add = (c) => { if (!c || c.x == null) return; c.id ??= `${c.kind}:${Math.round(c.x * 2)}:${Math.round(c.y * 2)}:${Math.round((c.z || 0) * 2)}`; c.name ??= KINDS[c.kind]?.name || 'Container'; list.push(c); return c; };
  const Q = (window.__LOOTQ ||= []); for (const c of Q) add(c); Q.push = (...a) => { for (const c of a) add(c); return list.length; };
  // parked cars: the trunk behind each one
  for (const k of window.__G?.CARS?.userData?.parked || window.__CARS?.userData?.parked || []) { const c = k.c, a = (c.a || 0) * Math.PI / 180, L = k.dim?.[0] || 4.6; add({ kind: 'trunk', x: c.x - Math.cos(a) * (L / 2 + 0.3), y: c.y - Math.sin(a) * (L / 2 + 0.3), z: (c.z ?? null), car: k }); }
  // highlight: a pulsing wire box over the targeted container
  const hl = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(1, 1, 1)), new THREE.LineBasicMaterial({ color: 0xa8ff90, transparent: true, opacity: 0.9, depthTest: false, fog: false }));
  hl.visible = false; hl.renderOrder = 999; scene.add(hl);
  const prompt = document.createElement('div'); prompt.style.cssText = 'position:fixed;left:50%;top:58%;transform:translateX(-50%);z-index:22;font-family:Questrial,sans-serif;font-size:16px;color:#d8ffc8;background:rgba(6,14,8,.72);border:1px solid #5a9a4a;padding:5px 12px;letter-spacing:1px;display:none;pointer-events:none'; document.body.appendChild(prompt);
  let target = null; const fwd = new THREE.Vector3();
  const zOf = (c) => c.z ?? (window.__G?.ground?.at(c.x, c.y) ?? 0);
  const contents = (c) => SV.looted[c.id] ?? (SV.looted[c.id] = rollLoot(c));
  function update() {
    target = null; if (P.driving || window.__INV?.open || MS.blocking || P.mode !== 'walk') { hl.visible = false; prompt.style.display = 'none'; return; }
    camera.getWorldDirection(fwd); const fx = fwd.x, fy = -fwd.z, fl = Math.hypot(fx, fy) || 1; let best = null, bs = 0;
    for (const c of list) { if (c.gone) continue; const dx = c.x - P.p.x, dy = c.y - P.p.y; if (Math.abs(dx) > 3.2 || Math.abs(dy) > 3.2) continue; const d = Math.hypot(dx, dy), R = (KINDS[c.kind]?.r || 1) + 1.1; if (d > R) continue;
      if (Math.abs(zOf(c) - P.z) > 2.2) continue; const dot = d < 0.6 ? 1 : (dx * fx + dy * fy) / (d * fl); if (dot < 0.55) continue; const s = dot - d * 0.12; if (s > bs) { bs = s; best = c; } }
    target = best; if (!best) { hl.visible = false; prompt.style.display = 'none'; return; }
    const K = KINDS[best.kind] || {}, z = zOf(best), s = (K.r || 1) * 1.2, empty = !contents(best).length; hl.visible = true; hl.position.copy(V(best.x, best.y, z + (K.h || 1) / 2)); hl.scale.set(s, K.h || 1, s); hl.material.opacity = 0.5 + 0.4 * Math.sin(performance.now() / 160); hl.material.color.set(empty ? 0x6a7a66 : 0xa8ff90);
    prompt.style.display = 'block'; prompt.textContent = `E — search ${best.name}${empty ? ' (empty)' : ''}`;
  }
  addEventListener('keydown', (e) => { if (e.code !== 'KeyE' || e.repeat || !target || window.__INV?.open || MS.blocking) return; e.stopImmediatePropagation(); e.preventDefault(); open(target); }, true);
  function open(c) { window.__INV?.loot(c, contents(c), () => { SV.looted[c.id] = contents(c); MS.save(); }); window.__LOOTOPENS = (window.__LOOTOPENS || 0) + 1; }
  // bodies: any NPC killed becomes a searchable body (faction loot); old walk-over drops still happen in life.js
  const api = { list, add, update, open, contents, get target() { return target; }, addBody(n) { const u = n.userData; const fac = u.raider ? 'raider' : u.faction === 'marquee' ? 'marquee' : u.faction === 'kestrel' || u.role === 'guard' || u.role === 'patrol' ? 'lanewatch' : 'civ';
    return add({ kind: 'body', x: u.x, y: u.y, z: null, fac, id: `body:${u.name || u.role}:${Math.round(u.x)}:${Math.round(u.y)}:${Math.floor(performance.now())}`, name: u.name ? `${u.name} (body)` : 'Body', npc: n }); } };
  return api;
}
