// DR (user t441u/t442u): data-driven weapon registry. data/dr/registry.json (built by tools/dr/gen_registry.py) holds every base junk item
// and every combo weapon (all of Dead Rising 2 / Case Zero / Case West / Off the Record + EXHiBiT originals): id, name, ingredients,
// damage, durability (wear % per hit), attack (melee/ranged/beam/stream/cone/throw/deploy/use), effects, PP and a low-poly part list.
// Mods: data/dr/mods.json lists extra files of the same shape ({items:[], combos:[], patch:{}}), merged in order (later wins by id).
// This module registers everything into weapons.js PROPS / MELEE_WEAR and items.js ITEMS at load, so the rest of the game (pickup,
// swing, throw, wear, inventory, HUD icons) treats registry weapons like the original street junk. props.js asks for the models.
import * as THREE from 'three';
import { PROPS, MELEE_WEAR } from './weapons.js';
import { ITEMS } from './items.js';
import { psxMaterial } from './psx.js';
import { MODS } from './modloader.js';   // DR T-6: mods/ folder + dropped mods (validated data), see mods/MODDING.md
const get = (u) => fetch(u, { cache: 'no-cache' }).then(r => r.ok ? r.json() : null).catch(() => null);
const base = (await get('data/dr/registry.json')) || { items: [], combos: [], patch: {}, startCards: [] };
const mods = (await get('data/dr/mods.json'))?.files || [];
export const REG = { items: [...base.items], combos: [...base.combos], bikes: base.bikes || [], patch: { ...(base.patch || {}) }, startCards: base.startCards || [], mods: [] };
for (const f of mods) { const m = await get('data/dr/' + f); if (!m) continue; REG.mods.push(f);
  for (const k of ['items', 'combos']) for (const it of m[k] || []) { const i = REG[k].findIndex(q => q.id === it.id); if (i >= 0) REG[k][i] = it; else REG[k].push(it); }
  Object.assign(REG.patch, m.patch || {}); }
// DR T-6: mod-loader content (already validated + clamped in modloader.js); later mods win by id, like the legacy list above
for (const k of ['items', 'combos']) for (const it of MODS[k]) { const i = REG[k].findIndex(q => q.id === it.id); if (i >= 0) REG[k][i] = it; else REG[k].push(it); }
for (const [n, p] of Object.entries(MODS.patch)) REG.patch[n] = { ...(REG.patch[n] || {}), ...p };
for (const c of MODS.combos) if (c.startCard && !REG.startCards.includes(c.id)) REG.startCards.push(c.id);
REG.mods.push(...MODS.list.filter(m => m.enabled && !m.error).map(m => m.id));
export const BYID = {}, BYNAME = {};
for (const it of [...REG.items, ...REG.combos]) { BYID[it.id] = it; BYNAME[it.name] = it; }
// recipes: unordered ingredient pair -> combo (each ingredient slot may list alternatives, e.g. any shotgun)
const RECIPE = new Map(); const pk = (a, b) => a < b ? a + '|' + b : b + '|' + a;
for (const c of REG.combos) for (const a of c.ing[0]) for (const b of c.ing[1]) RECIPE.set(pk(a, b), c);
export const recipeFor = (a, b) => RECIPE.get(pk(a, b)) || null;
export const usedIn = (name) => REG.combos.filter(c => c.ing.some(alt => alt.includes(name)));
// ---- register into the game tables ----
for (const it of [...REG.items, ...REG.combos]) {
  const combo = it.kind === 'combo', atk = it.atk || { t: 'melee' };
  const thr = combo ? (atk.t === 'throw' ? { ko: 0, kd: 1, fragile: true } : { ko: Math.min(0.9, it.mel.ko * 0.7), kd: 1 }) : it.thr;
  PROPS[it.name] = { key: it.id, icon: it.icon, w: it.w, h: it.h, kg: it.kg, $: it.$, wear: it.wear, heavy: !!it.heavy, mel: { ...it.mel, cleave: atk.cleave }, thr, desc: it.desc, quips: it.quips, dr: it };
  MELEE_WEAR[it.name] = it.wear;
  ITEMS[it.name] = { w: it.w, h: it.h, kg: it.kg, $: it.$, cat: 'weapon', melee: true, prop: true, rar: combo ? (/DR2|CW|OTR/.test(it.src) ? 'rare' : 'uncommon') : 'common', combo, desc: it.desc };
}
for (const [n, p] of Object.entries(REG.patch)) if (PROPS[n]) { PROPS[n].mel = { ...PROPS[n].mel, ...p }; }
// ---- spawn tables: mall stock swaps (an ingredient replaces some of the stock of a related shop item) + street pool ----
export const SWAP = {}; export const STREET = [];
for (const it of REG.items) { for (const s of it.swap || []) (SWAP[s] ||= []).push(it.name); if (it.street) STREET.push(it.id); }
// ---- models: part lists -> PSX meshes (shared geometry + material caches) ----
const GC = new Map(), MC = new Map();
const geo = (p) => { const k = p.s + p.d.join(','); let g = GC.get(k); if (g) return g; const d = p.d;
  g = p.s === 'b' ? new THREE.BoxGeometry(d[0], d[1], d[2]) : p.s === 'c' ? new THREE.CylinderGeometry(d[0], d[1], d[2], d[3] || 8) : p.s === 's' ? new THREE.SphereGeometry(d[0], d[1] || 7, d[2] || 5)
    : p.s === 'k' ? new THREE.ConeGeometry(d[0], d[1], d[2] || 8) : new THREE.TorusGeometry(d[0], d[1], d[2] || 5, d[3] || 10); GC.set(k, g); return g; };
const mat = (c, e) => { const k = c + (e > 0.5 ? 'e' : ''); let m = MC.get(k); if (!m) MC.set(k, m = e > 0.5 ? new THREE.MeshBasicMaterial({ color: new THREE.Color(c) }) : psxMaterial({ tint: new THREE.Color(c).getHex() })); return m; };
export function buildParts(g, parts) {
  for (const p of parts || []) { let o;
    if (p.s === 'g') { o = new THREE.Group(); buildParts(o, p.parts); if (p.sc) o.scale.setScalar(p.sc); }
    else { o = new THREE.Mesh(geo(p), mat(p.c, p.e || 0)); if (p.k) o.scale.set(...p.k); }
    o.position.set(...p.p); if (p.r) o.rotation.set(...p.r); g.add(o); }
  return g;
}
export function registerModels(BUILD, SIZE, HOLD) { for (const it of [...REG.items, ...REG.combos]) { BUILD[it.id] = (g) => buildParts(g, it.model); SIZE[it.id] = it.size || 1; HOLD[it.id] = it.hold || 'bottom'; } }
window.__REG = REG;
