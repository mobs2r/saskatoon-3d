// t367u/t368u INVENTORY — Fallout Pip-Boy x Tarkov. Tab toggles it (the world pauses, like the Pip-Boy).
//  · Tarkov grid: every item has a w x h footprint; drag-drop to move, R while dragging rotates, drop onto a loadout slot to equip,
//    drop a duplicate weapon onto its twin to REPAIR it (Fallout 3: the donor is consumed, the keeper gains a share of its condition).
//  · Rarity-coloured tile backgrounds, a condition bar on every weapon tile, an inspect panel (weight, value, condition, calibre,
//    damage, magazine, description). Unknown loot needs a short EXAMINE before its stats show (then it's known for good).
//  · Weight / encumbrance readout: over capacity you slow down (player.loadMul). Pip-Boy-style category tabs + STATS + TRADE.
// Data: weapons are instances in SV.wpn [{id, n, c}] (condition 0-100); everything else stacks in SV.inv {name: count}; tile
// positions live in SV.gpos {id: [x, y, rot]}; loadout slot conditions in SV.lc; known items in SV.known.
import { ITEMS, CALIBRES, item } from './items.js';
import { GUNS, RARITY, isUnique, condValue, repairGain, condDmg } from './weapons.js';
import { weaponOf } from './gtahud.js';
import { ensureSkin, slotSkin, setSlotSkin, skinInfo, rollSkin } from './skins.js';

let CELL = 46;
const CATS = { ALL: () => true, WEAPONS: (it) => it.cat === 'weapon', APPAREL: (it) => /clothing|armour|pack/.test(it.cat), AID: (it) => /food|med|drug/.test(it.cat), MISC: (it) => !/weapon|clothing|armour|pack|food|med|drug/.test(it.cat), AMMO: () => false };
const ICON = (n) => { const it = ITEMS[n]; if (!it) return null; if (it.drink) return 'drink_' + n.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, ''); if (it.cat === 'board') return 'skateboard'; if (/Kevlar|Plate Carrier/.test(n)) return 'kevlar-vest'; if (it.cat !== 'weapon') return null; return GUNS[n]?.icon || weaponOf(n)?.icon || null; };
const SHORT = (n) => n.replace(/^Jones Soda: /, 'Jones ').replace(/^Vitaminwater: /, 'VW ').replace(/\s*\((?:Vlad Norton's|0\.63)\)/, '').replace("Swordsman's Sword", 'Sword').replace("Frost's Rifle", "Frost's").replace('Desert Eagle .50', 'Deagle').replace('Lee-Enfield No.4', 'Enfield').replace('Remington', 'Rem.');
// vendor stock (TRADE tab). Lane Watch QM gates military kit behind reputation.
export const SHOPS = {
  civ: { name: 'BRIDGE CITY ARMS', items: ['Ruger 10/22', 'Lee-Enfield No.4', 'Hunting Rifle', 'Remington 700', 'Mossberg 500', 'Pump Shotgun', 'Coach Gun', 'Mini-14', 'SKS', 'Compound Bow', '9mm Pistol', '.357 Revolver', 'Machete', 'Crowbar', 'Baseball Bat'],
    ammo: ['22', '303', 'rifle', 'shotgun', 'ar', '762', 'pistol', 'revolver', 'arrow'] },
  lanewatch: { name: 'LANE WATCH QUARTERMASTER', items: [['Glock 17', 0], ['Remington 870', 0], ['C7 Carbine', 25], ['MP5', 25], ['C9 LMG', 50], ['Kevlar Vest', 0]], ammo: ['ar', 'pistol', 'smg', 'shotgun'] },
};
const AMMO_BOX = { '22': 50, '303': 20, rifle: 20, shotgun: 25, ar: 30, '762': 30, pistol: 50, revolver: 24, smg: 50, arrow: 6, '50ae': 14, frost: 10 };
const REPAIR_RATE = { "Frost's Rifle": 9, "Swordsman's Sword": 6 };   // $ per % at a vendor (uniques)

export function buildInventory({ player: P, MS, life, setPaused }) {
  const SV = MS.S; SV.wpn ??= []; SV.gpos ??= {}; SV.known ??= {}; SV.lc ??= {};
  for (const w of SV.wpn) w.id ??= 'w' + Math.random().toString(36).slice(2, 9);
  P.skin = { ...(SV.lsk || {}), ...(P.skin || {}) };   // M14: slot finishes {slot: {n, s}}
  window.__SAVESKIN = () => { SV.lsk = { ...(P.skin || {}) }; };
  const st = { cont: null, open: false, tab: 'INV', cat: 'ALL', sel: null, drag: null, examining: null, trade: null, msg: '' };
  const save = () => { SV.loadout = { ...P.loadout }; SV.lc = { ...(P.cond || {}) }; SV.lsk = { ...(P.skin || {}) }; window.__SAVE?.(SV) ?? MS.save(); };
  // ---------- model ----------
  const packGrid = () => { let g = [6, 5]; for (const n of ['Army Ruck', 'Hiking Pack']) if ((SV.inv[n] || 0) > 0) { g = [...ITEMS[n].grid]; break; } if ((SV.inv['Fanny Pack'] || 0) > 0) g[1] += 1; g[0] += Math.min(4, SV.dr?.slots || 0); return g; };   // DR level-ups: +1 column each
  const capKg = () => 20 + Math.max(0, ...['Army Ruck', 'Hiking Pack'].map(n => (SV.inv[n] || 0) > 0 ? ITEMS[n].cap : 0));
  const entries = () => { const E = []; for (const w of SV.wpn) ensureSkin(w), E.push({ id: w.id, n: w.n, w, k: 1 }); for (const [n, k] of Object.entries(SV.inv)) if (k > 0) E.push({ id: 's:' + n, n, k }); return E; };
  const dims = (e, r) => { const it = item(e.n); return r ? [it.h, it.w] : [it.w, it.h]; };
  const totalKg = () => { let kg = 0; for (const e of entries()) kg += item(e.n).kg * e.k; for (const s of ['primary', 'secondary']) if (P.loadout[s]) kg += item(P.loadout[s]).kg; for (const [cal, a] of Object.entries(P.ammo || {})) if (a.res !== Infinity) kg += (CALIBRES[cal]?.kg || 0) * ((a.res || 0) + (a.clip || 0)); return kg; };
  // place every entry: keep saved spots that still fit, auto-pack the rest; anything without room is OVERFLOW (still owned)
  function layout() {
    const [GW, GH] = packGrid(), occ = Array.from({ length: GH }, () => Array(GW).fill(null)), out = [], over = [];
    const fits = (x, y, w, h) => { if (x < 0 || y < 0 || x + w > GW || y + h > GH) return false; for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) if (occ[j][i]) return false; return true; };
    const put = (e, x, y, r) => { const [w, h] = dims(e, r); for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) occ[j][i] = e.id; out.push({ ...e, x, y, r, gw: w, gh: h }); SV.gpos[e.id] = [x, y, r]; };
    const E = entries(), later = [];
    for (const e of E) { const p = SV.gpos[e.id]; if (p && fits(p[0], p[1], ...dims(e, p[2]))) put(e, p[0], p[1], p[2]); else later.push(e); }
    later.sort((a, b) => item(b.n).w * item(b.n).h - item(a.n).w * item(a.n).h);
    for (const e of later) { let done = false; for (const r of [0, 1]) { const [w, h] = dims(e, r); for (let y = 0; y <= GH - h && !done; y++) for (let x = 0; x <= GW - w && !done; x++) if (fits(x, y, w, h)) { put(e, x, y, r); done = true; } if (done) break; } if (!done) over.push(e); }
    return { GW, GH, out, over, fits, occ };
  }
  // ---------- actions ----------
  const pop = (t, c) => { st.msg = t; MS.pop(t, c); };
  function equip(e, slot) {
    const cur = P.loadout[slot]; P.cond ??= {};
    if (cur) stash(cur, P.cond[slot] ?? 100, ITEMS[cur]?.cat === 'weapon' ? slotSkin(P, slot) : null);
    if (e.w) { SV.wpn.splice(SV.wpn.indexOf(e.w), 1); delete SV.gpos[e.id]; P.cond[slot] = e.w.c; setSlotSkin(P, slot, e.n, ensureSkin(e.w)); } else { SV.inv[e.n]--; P.cond[slot] = 100; if (P.skin) delete P.skin[slot]; }
    P.loadout[slot] = e.n; P.activeSlot = slot; save(); pop(`${e.n} → ${slot.toUpperCase()}`);
  }
  function stash(n, c, s) { if (ITEMS[n]?.cat === 'weapon') SV.wpn.push({ id: 'w' + Math.random().toString(36).slice(2, 9), n, c, ...(s ? { s } : {}) }); else SV.inv[n] = (SV.inv[n] || 0) + 1; }
  function unequip(slot) { const cur = P.loadout[slot]; if (!cur) return; stash(cur, P.cond?.[slot] ?? 100, ITEMS[cur]?.cat === 'weapon' ? slotSkin(P, slot) : null); P.loadout[slot] = null; if (P.cond) delete P.cond[slot]; if (P.skin) delete P.skin[slot]; save(); pop(`${cur} → bag`); }
  // Fallout repair: the donor (same weapon type) is consumed
  function repair(keep, donor) {
    if (!keep || !donor || keep === donor || keep.n !== donor.n) return false;
    const before = keepC(keep); if (before >= 100) { pop('Already in perfect condition', '#ffd040'); return false; }
    const after = repairGain(before, donor.w ? donor.w.c : (P.cond?.[donor.slot] ?? 100)); setC(keep, after);
    if (donor.w) { SV.wpn.splice(SV.wpn.indexOf(donor.w), 1); delete SV.gpos[donor.id]; } else { P.loadout[donor.slot] = null; delete P.cond[donor.slot]; }
    window.__REPAIRS = (window.__REPAIRS || 0) + 1; save(); pop(`Repaired ${keep.n}: ${Math.round(before)}% → ${Math.round(after)}% (duplicate used up)`, '#80e080'); window.__sfxRepair?.(); return true;
  }
  const keepC = (e) => e.w ? e.w.c : (P.cond?.[e.slot] ?? 100), setC = (e, c) => { if (e.w) e.w.c = c; else { P.cond ??= {}; P.cond[e.slot] = c; } };
  const nearVendor = () => (life?.npcs || []).some(n => { const u = n.userData; return !u.dead && (u.role === 'vendor' || u.medic || u.vendor) && Math.hypot(u.x - P.p.x, u.y - P.p.y) < 5; });
  function vendorRepair(e) { const c = keepC(e), cost = Math.ceil((100 - c) * (REPAIR_RATE[e.n] || 3)); if (c >= 100) return; if (!nearVendor()) { pop('Uniques are repaired by a vendor — Medic Ruth, Vlad Norton\'s or a gun counter', '#ffd040'); return; }
    if ((SV.cash || 0) < cost) { pop(`Need ${cost} caps`, '#ff9040'); return; } SV.cash -= cost; setC(e, 100); save(); pop(`${e.n} restored to 100% (−${cost} caps)`, '#80e080'); }
  function use(e) { const it = item(e.n); if (!it.heal && !it.buff) return; SV.inv[e.n]--; if (it.heal && life) life.hp = Math.min(100, life.hp + it.heal); if (it.buff) { window.__BUFF?.(it.buff); if (it.buff.push) P.coffeeT = it.buff.t; } if (it.caps) SV.cash = (SV.cash || 0) + it.caps; save(); pop(`${e.n}${it.heal ? ` +${it.heal} HP` : ''}${it.caps ? ` · +${it.caps} cap` : ''}`, '#80e080'); }   // m24: the bottle cap goes in your pocket
  const price = (n) => item(n).$, sellPrice = (e) => Math.max(1, Math.floor((e.w ? condValue(price(e.n), e.w.c) : price(e.n)) * 0.45));
  function buy(n) { const shop = SHOPS[st.trade]; if (!shop) return; const p = price(n); if ((SV.cash || 0) < p) { pop(`Need ${p} caps (have ${Math.floor(SV.cash || 0)} caps)`, '#ff9040'); return; } SV.cash -= p;
    if (ITEMS[n]?.cat === 'weapon') SV.wpn.push({ id: 'w' + Math.random().toString(36).slice(2, 9), n, c: 100 }); else SV.inv[n] = (SV.inv[n] || 0) + 1; SV.known[n] = 1; save(); pop(`Bought ${n} (−${p} caps)`); window.__sfxBuy?.(); }
  function buyAmmo(cal) { const n = AMMO_BOX[cal] || 20, p = Math.ceil(n * (CALIBRES[cal]?.$ || 1)); if ((SV.cash || 0) < p) { pop(`Need ${p} caps`, '#ff9040'); return; } SV.cash -= p; P.ammo ??= {}; const a = P.ammo[cal] ??= { clip: 0, res: 0 }; if (a.res !== Infinity) a.res += n; save(); pop(`+${n} ${CALIBRES[cal]?.name || cal} (−${p} caps)`); }
  function sell(e) { const p = sellPrice(e); if (e.w) { SV.wpn.splice(SV.wpn.indexOf(e.w), 1); delete SV.gpos[e.id]; } else SV.inv[e.n]--; SV.cash = (SV.cash || 0) + p; save(); pop(`Sold ${e.n} (+${p} caps)`, '#7dff7a'); }
  // ---------- view ----------
  const el = document.createElement('div'); el.id = 'pipinv'; document.body.appendChild(el);
  const css = document.createElement('style'); css.textContent = `
#pipinv{position:fixed;inset:0;z-index:60;display:none;background:radial-gradient(ellipse at 50% 40%,rgba(14,26,16,.93),rgba(3,7,4,.97));font-family:Questrial,sans-serif;color:#b8f0a8;letter-spacing:1px;user-select:none}
#pipinv .scan{position:absolute;inset:0;pointer-events:none;background:repeating-linear-gradient(0deg,rgba(0,0,0,.18) 0 1px,transparent 1px 3px)}
#pipinv .top{display:flex;gap:4px;padding:16px 28px 0;border-bottom:2px solid #5a9a4a;align-items:flex-end}
#pipinv .top b{padding:6px 18px;border:2px solid transparent;border-bottom:none;cursor:pointer;font-size:18px;color:#6aa85a}
#pipinv .top b.on{color:#d8ffc8;border-color:#5a9a4a;background:rgba(90,154,74,.12)}
#pipinv .top .cash{margin-left:auto;font-size:18px;color:#7dff7a;padding:6px}
#pipinv .cats{display:flex;gap:14px;padding:10px 28px;font-size:13px}#pipinv .cats i{font-style:normal;cursor:pointer;color:#5f9a52}#pipinv .cats i.on{color:#e8ffd8;text-decoration:underline}
#pipinv .body{display:flex;gap:18px;padding:6px 22px;max-height:calc(100vh - 130px);overflow:auto}
#pipinv .col{display:flex;flex-direction:column;gap:10px}
#pipinv .slot{flex-shrink:0;width:230px;height:84px;min-height:84px;border:1px solid #4a7a3e;background:rgba(0,0,0,.35);position:relative;padding:6px;box-sizing:border-box}
#pipinv .slot.act{border-color:#d8ffc8;box-shadow:0 0 8px rgba(160,255,140,.4)}
#pipinv .slot small{color:#6aa85a;font-size:11px}#pipinv .slot .nm{font-size:14px;margin-top:2px}
#pipinv .slot img{position:absolute;right:8px;top:16px;height:56px;filter:drop-shadow(0 0 2px #000);opacity:.9}
#pipinv .grid{position:relative;background-color:rgba(0,0,0,.45);background-image:linear-gradient(rgba(120,200,100,.14) 1px,transparent 1px),linear-gradient(90deg,rgba(120,200,100,.14) 1px,transparent 1px);border:1px solid #4a7a3e}
#pipinv .tile{position:absolute;box-sizing:border-box;border:1px solid rgba(220,255,200,.35);overflow:hidden;cursor:grab;font-size:10px;color:#eef;padding:2px 3px;text-shadow:0 0 2px #000}
#pipinv .tile.dim{opacity:.22}#pipinv .tile.sel{outline:2px solid #e8ffd8}
#pipinv .tile img{position:absolute;left:50%;top:50%;max-width:86%;max-height:70%;transform:translate(-50%,-50%);opacity:.9;filter:drop-shadow(0 0 1px #000)}#pipinv .tile img.dr{left:auto;top:auto;right:1px;bottom:1px;max-width:34%;max-height:62%;transform:none;opacity:1}
#pipinv .tile.rot img{transform:translate(-50%,-50%) rotate(90deg)}
#pipinv .tile .k{position:absolute;right:3px;bottom:2px;font-size:11px}
#pipinv .cb{position:absolute;left:2px;right:2px;bottom:2px;height:4px;background:#200}#pipinv .cb i{display:block;height:100%}
#pipinv .unk{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;font-size:18px;color:#9ab}
#pipinv .ghost{position:fixed;pointer-events:none;opacity:.75;z-index:61}
#pipinv .insp{flex-shrink:0;width:300px;min-height:340px;border:1px solid #4a7a3e;background:rgba(0,0,0,.4);padding:12px;box-sizing:border-box}
#pipinv .insp h3{margin:0 0 4px;font-size:18px;color:#e8ffd8}#pipinv .insp .rar{font-size:11px;padding:1px 6px;display:inline-block;margin-bottom:8px}
#pipinv .insp table{width:100%;font-size:13px;border-collapse:collapse}#pipinv .insp td{padding:3px 0;border-bottom:1px solid rgba(90,154,74,.25)}#pipinv .insp td+td{text-align:right;color:#e8ffd8}
#pipinv .insp p{font-size:12px;color:#9ad88a;line-height:1.4}
#pipinv .btn{display:inline-block;border:1px solid #5a9a4a;padding:4px 10px;margin:4px 4px 0 0;cursor:pointer;font-size:12px}#pipinv .btn:hover{background:rgba(90,154,74,.25)}#pipinv .btn.off{opacity:.35;pointer-events:none}
#pipinv .wt{font-size:14px;margin-top:6px}#pipinv .wt.over{color:#ff7050}
#pipinv .bar{height:8px;background:#122;border:1px solid #4a7a3e;margin-top:4px}#pipinv .bar i{display:block;height:100%;background:#7ad86a}
#pipinv .over{font-size:12px;color:#ff9a70;max-width:400px}
#pipinv .foot{position:absolute;left:28px;bottom:14px;font-size:12px;color:#5f9a52}
#pipinv .stats table{font-size:14px;border-collapse:collapse;min-width:640px}#pipinv .stats th{text-align:left;color:#e8ffd8;border-bottom:1px solid #5a9a4a;padding:4px}#pipinv .stats td{padding:4px}
#pipinv .shop{width:290px;max-height:62vh;overflow:auto;border:1px solid #4a7a3e;background:rgba(0,0,0,.4)}#pipinv .shop div{display:flex;justify-content:space-between;padding:4px 8px;font-size:13px;cursor:pointer;border-bottom:1px solid rgba(90,154,74,.2)}#pipinv .shop div:hover{background:rgba(90,154,74,.2)}#pipinv .shop div.lock{opacity:.35}
`; document.head.appendChild(css);
  const condCol = (c) => c > 60 ? '#7ad86a' : c > 30 ? '#e8c040' : c > 0 ? '#e86030' : '#5a1a1a';
  const rarOf = (n) => GUNS[n]?.rar || item(n).rar || 'common';
  function examine(n) { if (SV.known[n] || st.examining) return; st.examining = { n, t: performance.now() }; setTimeout(() => { SV.known[n] = 1; st.examining = null; save(); render(); }, window.__QA_FASTEXAM ? 50 : 1400); render(); }
  function inspHTML(e) {
    if (!e) return `<h3>—</h3><p>Hover or click an item to inspect it. Drag to move · <b>R</b> while dragging rotates · drop on a slot to equip · drop a duplicate weapon on its twin to repair.</p>`;
    const n = e.n, it = item(n), g = GUNS[n], known = SV.known[n] || e.slot || !(e.w || it.cat === 'weapon');
    if (!known) { const ex = st.examining?.n === n; return `<h3>???</h3><p>${ex ? 'EXAMINING…' : 'Unknown item.'}</p>${ex ? '<div class="bar"><i style="width:100%;transition:width 1.4s linear"></i></div>' : `<span class="btn" data-a="exam">EXAMINE</span>`}`; }
    const c = e.w ? e.w.c : e.slot ? (P.cond?.[e.slot] ?? 100) : null, rar = rarOf(n), W = it.cat === 'weapon' ? weaponOf(n) : null;
    const rows = [['Weight', `${it.kg.toFixed(2)} kg${e.k > 1 ? ` (×${e.k})` : ''}`], ['Value', `${c != null ? condValue(it.$, c) : it.$} caps`]];
    if (it.cat === 'weapon' && (e.w || e.slot)) { const F = skinInfo(e.w ? ensureSkin(e.w) : slotSkin(P, e.slot)); rows.push(['Finish', `<span style="color:${F.tc}">${F.name}</span> <small style="color:${F.tc}">${F.tier.toUpperCase()}</small>`]); }
    if (c != null) rows.push(['Condition', `<span style="color:${condCol(c)}">${Math.round(c)}%${c <= 0 ? ' BROKEN' : ''}</span>`]);
    if (W && W.clip) { rows.push(['Calibre', CALIBRES[W.key]?.name || W.key], ['Magazine', W.clip], ['Damage', `${Math.round((g?.dmg || 2) * condDmg(c ?? 100) * 10) / 10}${g?.big ? ' · dismembers' : ''}`]); if (g?.auto) rows.push(['Fire', 'semi / full auto']); }
    else if (it.melee) rows.push(['Class', /Sword|Machete/.test(n) ? 'sharp melee' : 'blunt melee']);
    if (it.heal) rows.push(['Heals', `+${it.heal} HP`]); if (it.armor) rows.push(['Armour', `+${it.armor}`]);
    const twin = it.cat === 'weapon' ? allWeapons().filter(o => o.n === n && o.id !== e.id) : [];
    const btns = []; if (c != null && !isUnique(n)) btns.push(`<span class="btn${twin.length && c < 100 ? '' : ' off'}" data-a="rep">REPAIR WITH DUPLICATE${twin.length ? ` (+${Math.round(repairGain(c, twin[0].c) - c)}%)` : ' (none)'}</span>`);
    if (c != null && isUnique(n)) btns.push(`<span class="btn${c < 100 ? '' : ' off'}" data-a="vrep">VENDOR REPAIR ${Math.ceil((100 - c) * (REPAIR_RATE[n] || 3))} caps</span>`);
    if (e.w || (!e.slot && /weapon|board|ride/.test(it.cat))) btns.push(`<span class="btn" data-a="eqp">EQUIP PRIMARY</span><span class="btn" data-a="eqs">EQUIP SECONDARY</span>`);
    if (e.slot) btns.push(`<span class="btn" data-a="uneq">UNEQUIP</span>`);
    if (!e.slot && (it.heal || it.buff)) btns.push(`<span class="btn" data-a="use">USE</span>`);
    if (st.cont && !e.slot) btns.push(`<span class="btn" data-a="store">PUT IN ${st.cont.c.name.toUpperCase()}</span>`);
    if (st.trade && !e.slot && !it.unique && it.cat !== 'quest') btns.push(`<span class="btn" data-a="sell">SELL ${sellPrice(e)} caps</span>`);
    return `<h3>${n}</h3><span class="rar" style="background:${RARITY[rar]}">${rar.toUpperCase()}</span><table>${rows.map(r => `<tr><td>${r[0]}</td><td>${r[1]}</td></tr>`).join('')}</table><p>${it.desc || ''}</p>${btns.join('')}`;
  }
  const allWeapons = () => [...SV.wpn.map(w => ({ id: w.id, n: w.n, c: w.c, w })), ...['primary', 'secondary'].filter(s => P.loadout[s] && ITEMS[P.loadout[s]]?.cat === 'weapon').map(s => ({ id: 'slot:' + s, n: P.loadout[s], c: P.cond?.[s] ?? 100, slot: s }))];
  const findE = (id) => { if (!id) return null; if (id.startsWith('slot:')) { const s = id.slice(5); return P.loadout[s] ? { id, n: P.loadout[s], slot: s, k: 1 } : null; } return entries().find(e => e.id === id) || null; };
  let L = null;
  function render() {
    if (!st.open) return; CELL = innerWidth < 1250 ? 38 : 46; L = layout();
    const tabs = ['STATS', 'INV', ...(st.trade ? ['TRADE'] : [])].map(t => `<b data-tab="${t}" class="${st.tab === t ? 'on' : ''}">${t}</b>`).join('');
    let body = '';
    if (st.tab === 'STATS') body = `<div class="body stats">${window.__statsHTML?.() || ''}</div>`;
    else {
      const filt = CATS[st.cat] || CATS.ALL, kg = totalKg(), cap = capKg();
      const slots = ['primary', 'secondary'].map(s => { const n = P.loadout[s], c = P.cond?.[s] ?? 100, isW = n && ITEMS[n]?.cat === 'weapon', ic = n ? ICON(n) : null, W = isW ? weaponOf(n) : null, a = W?.clip ? P.ammo?.[W.key] : null;
        return `<div class="slot${P.activeSlot === s ? ' act' : ''}" data-slot="${s}" data-id="${n ? 'slot:' + s : ''}"><small>${s.toUpperCase()}${P.activeSlot === s ? ' ◂ ACTIVE' : ''}</small><div class="nm">${n || '— empty —'}</div>${isW ? (() => { const F = skinInfo(slotSkin(P, s)); return `<small style="color:${F.tc};display:block">${F.name} finish</small>`; })() : ''}${isW ? `<small>${Math.round(c)}%${a ? ` · ${a.clip}/${a.res === Infinity ? '∞' : a.res}` : ''}</small><div class="cb" style="left:6px;right:6px;bottom:6px"><i style="width:${c}%;background:${condCol(c)}"></i></div>` : ''}${ic ? `<img src="icons/${ic}.svg">` : ''}</div>`; }).join('');
      const tiles = L.out.map(t => { const it = item(t.n), known = SV.known[t.n] || it.cat !== 'weapon', c = t.w?.c, ic = ICON(t.n), dim = st.cat !== 'ALL' && !filt(it), F = t.w ? skinInfo(t.w.s) : null, fx = known && F && !/Common/.test(F.tier) ? `;box-shadow:inset 0 0 0 2px ${F.tc}` : '';
        return `<div class="tile${t.r ? ' rot' : ''}${dim ? ' dim' : ''}${st.sel === t.id ? ' sel' : ''}" data-id="${t.id}" style="left:${t.x * CELL}px;top:${t.y * CELL}px;width:${t.gw * CELL}px;height:${t.gh * CELL}px;background:${known ? RARITY[rarOf(t.n)] : '#2a2a2e'}${fx}" title="${known && F ? F.name : ''}">${known ? `${SHORT(t.n)}${ic ? `<img${/^drink_/.test(ic) ? ' class="dr"' : ''} src="icons/${ic}.svg">` : ''}${t.k > 1 ? `<span class="k">×${t.k}</span>` : ''}${c != null ? `<div class="cb"><i style="width:${c}%;background:${condCol(c)}"></i></div>` : ''}` : '<div class="unk">?</div>'}</div>`; }).join('');
      const ammo = Object.entries(P.ammo || {}).filter(([k, a]) => CALIBRES[k] && ((a.res || 0) + (a.clip || 0)) > 0).map(([k, a]) => `<tr><td>${CALIBRES[k].name}</td><td>${a.res === Infinity ? '∞' : (a.res || 0) + (a.clip || 0)}</td></tr>`).join('');
      const C = st.cont, cpane = C ? `<div class="col"><b>${C.c.name.toUpperCase()}</b><div class="shop cont">${C.items.length ? C.items.map((o, i) => { const hid = i >= C.revealed; if (!hid && o.n && ITEMS[o.n]?.cat === 'weapon') o.s ||= rollSkin(); const lab = o.ammo ? `${CALIBRES[o.ammo]?.name || o.ammo} ×${o.k}` : o.cash ? `${o.cash} caps` : `${o.n}${o.k > 1 ? ' ×' + o.k : ''}${o.c != null ? ` (${Math.round(o.c)}%)` : ''}${o.s && o.s !== 'factory' && o.s !== 'worn' ? ` · ${skinInfo(o.s).name}` : ''}`;
        return `<div data-take="${hid ? '' : i}" style="${hid ? 'opacity:.5' : `background:${o.n ? RARITY[rarOf(o.n)] : '#2a3a2a'}`}"><span>${hid ? (i === C.revealed ? 'searching…' : '???') : lab}</span><span>${hid ? '' : o.n ? item(o.n).kg.toFixed(1) + ' kg' : ''}</span></div>`; }).join('') : '<div><span>— empty —</span></div>'}</div><span class="btn${C.items.length && C.revealed >= C.items.length ? '' : ' off'}" data-a="takeall">TAKE ALL</span><span class="btn" data-a="closecont">DONE (E)</span></div>` : '';
      const right = cpane || (st.tab === 'TRADE' ? `<div class="col"><b>${SHOPS[st.trade].name}</b><div class="shop">${SHOPS[st.trade].items.map(x => { const [n, rq] = Array.isArray(x) ? x : [x, 0], lock = (SV.rep?.lanewatch || 0) < rq && st.trade === 'lanewatch'; return `<div class="${lock ? 'lock' : ''}" data-buy="${lock ? '' : n}"><span>${n}${lock ? ` (rep ${rq})` : ''}</span><span>${price(n)} caps</span></div>`; }).join('')}${SHOPS[st.trade].ammo.map(k => `<div data-ammo="${k}"><span>${CALIBRES[k]?.name} ×${AMMO_BOX[k]}</span><span>${Math.ceil(AMMO_BOX[k] * (CALIBRES[k]?.$ || 1))} caps</span></div>`).join('')}</div></div>` : '');
      body = `<div class="cats">${Object.keys(CATS).map(c => `<i data-cat="${c}" class="${st.cat === c ? 'on' : ''}">${c}</i>`).join('')}</div>
<div class="body"><div class="col">${slots}<div class="wt${kg > cap ? ' over' : ''}">WEIGHT ${kg.toFixed(1)} / ${cap} kg${kg > cap ? ' — OVERENCUMBERED' : ''}</div><div class="bar"><i style="width:${Math.min(100, kg / cap * 100)}%;background:${kg > cap ? '#e86030' : '#7ad86a'}"></i></div>
${right ? `<div class="insp" style="width:100%;min-height:0">${inspHTML(findE(st.sel))}</div>` : ''}${!right && (st.cat === 'AMMO' || st.cat === 'ALL') ? `<table style="font-size:12px;margin-top:8px">${ammo || '<tr><td>No rounds on the belt</td></tr>'}</table>` : ''}</div>
<div class="col"><small>BACKPACK ${L.GW}×${L.GH}</small><div class="grid" style="width:${L.GW * CELL}px;height:${L.GH * CELL}px;background-size:${CELL}px ${CELL}px">${tiles}</div>${L.over.length ? `<div class="over">NO ROOM (carried loose, slows you): ${L.over.map(e => e.n + (e.k > 1 ? ' ×' + e.k : '')).join(', ')}</div>` : ''}</div>
${right ? '' : `<div class="col"><div class="insp">${inspHTML(findE(st.sel))}</div></div>`}${right}</div>`;
    }
    el.innerHTML = `<div class="scan"></div><div class="top">${tabs}<span class="cash">${Math.floor(SV.cash || 0)} caps</span></div>${body}<div class="foot">TAB close · drag to move · R rotate while dragging · drop on a slot to equip · duplicate onto twin = repair</div>`;
    const kg = totalKg(), cap = capKg(); P.loadMul = kg > cap ? Math.max(0.55, 1 - (kg - cap) / 25) : 1;
  }
  // ---------- input ----------
  el.addEventListener('mousedown', (ev) => {
    const tab = ev.target.closest('[data-tab]'); if (tab) { st.tab = tab.dataset.tab; render(); return; }
    const cat = ev.target.closest('[data-cat]'); if (cat) { st.cat = cat.dataset.cat; render(); return; }
    const b = ev.target.closest('[data-buy]'); if (b && b.dataset.buy) { buy(b.dataset.buy); render(); return; }
    const am = ev.target.closest('[data-ammo]'); if (am) { buyAmmo(am.dataset.ammo); render(); return; }
    const tk = ev.target.closest('[data-take]'); if (tk && tk.dataset.take !== '') { take(+tk.dataset.take); render(); return; }
    const btn = ev.target.closest('[data-a]'); if (btn) { act(btn.dataset.a); return; }
    const t = ev.target.closest('.tile, .slot[data-id]'); if (!t || !t.dataset.id) return;
    st.sel = t.dataset.id; const e = findE(st.sel); if (e && !SV.known[e.n] && e.w) examine(e.n);
    const r = t.getBoundingClientRect(); st.drag = { id: t.dataset.id, ox: ev.clientX - r.left, oy: ev.clientY - r.top, r: SV.gpos[t.dataset.id]?.[2] || 0, sx: ev.clientX, sy: ev.clientY, moved: false }; render();
  });
  let ghost = null;
  addEventListener('mousemove', (ev) => { const d = st.drag; if (!d || !st.open) return; if (!d.moved && Math.hypot(ev.clientX - d.sx, ev.clientY - d.sy) < 5) return; d.moved = true;
    const e = findE(d.id); if (!e) return; if (!ghost) { ghost = document.createElement('div'); ghost.className = 'ghost'; el.appendChild(ghost); }
    const [w, h] = dims(e, d.r); ghost.style.cssText = `left:${ev.clientX - Math.min(d.ox, w * CELL - 8)}px;top:${ev.clientY - Math.min(d.oy, h * CELL - 8)}px;width:${w * CELL}px;height:${h * CELL}px;background:${RARITY[rarOf(e.n)]};border:1px solid #e8ffd8`; d.cx = ev.clientX; d.cy = ev.clientY; });
  addEventListener('mouseup', (ev) => { const d = st.drag; st.drag = null; if (ghost) { ghost.remove(); ghost = null; } if (!d || !d.moved || !st.open) return; drop(d, ev.clientX, ev.clientY); });
  function drop(d, cx, cy) {
    const e = findE(d.id); if (!e) return;
    const slotEl = document.elementsFromPoint(cx, cy).find(x => x.dataset?.slot), tileEl = document.elementsFromPoint(cx, cy).find(x => x.classList?.contains('tile') && x.dataset.id !== d.id);
    if (slotEl) { const s = slotEl.dataset.slot; const tgt = findE('slot:' + s); if (tgt && tgt.n === e.n && ITEMS[e.n]?.cat === 'weapon' && !isUnique(e.n) && e.id !== tgt.id) repair(tgt, e); else if (!e.slot) equip(e, s); else if (e.slot !== s) { const L2 = P.loadout, c2 = P.cond || {}; [L2[s], L2[e.slot]] = [L2[e.slot], L2[s]]; [c2[s], c2[e.slot]] = [c2[e.slot], c2[s]]; P.cond = c2; save(); } render(); return; }
    if (tileEl) { const tgt = findE(tileEl.dataset.id); if (tgt && tgt.n === e.n && ITEMS[e.n]?.cat === 'weapon' && !isUnique(e.n)) { repair(tgt, e); render(); return; } }
    const g = el.querySelector('.grid'); if (!g) return; const gr = g.getBoundingClientRect(), [w, h] = dims(e, d.r);
    const x = Math.round((cx - Math.min(d.ox, w * CELL - 8) - gr.left) / CELL), y = Math.round((cy - Math.min(d.oy, h * CELL - 8) - gr.top) / CELL);
    if (e.slot) { if (x >= 0 && y >= 0 && x < L.GW && y < L.GH) { const n = e.n; unequip(e.slot); const ne = entries().filter(q => q.n === n).pop(); if (ne && tryPlace(ne, x, y, d.r)) save(); } render(); return; }
    if (tryPlace(e, x, y, d.r)) save(); render();
  }
  function tryPlace(e, x, y, r) { const prev = SV.gpos[e.id]; delete SV.gpos[e.id]; const L2 = layout(); if (L2.out.find(q => q.id === e.id)) { const q = L2.out.find(q => q.id === e.id); for (let j = q.y; j < q.y + q.gh; j++) for (let i = q.x; i < q.x + q.gw; i++) L2.occ[j][i] = null; }
    const [w, h] = dims(e, r); if (L2.fits(x, y, w, h)) { SV.gpos[e.id] = [x, y, r]; return true; } if (prev) SV.gpos[e.id] = prev; pop('No room there', '#ff9040'); return false; }
  // ---------- container transfer (M9c) ----------
  function take(i) { const C = st.cont; if (!C) return; const o = C.items[i]; if (!o || i >= C.revealed) return; C.items.splice(i, 1); C.revealed--;
    if (o.ammo) { P.ammo ??= {}; const a = P.ammo[o.ammo] ??= { clip: 0, res: 0 }; if (a.res !== Infinity) a.res += o.k; }
    else if (o.cash) SV.cash = (SV.cash || 0) + o.cash;
    else if (ITEMS[o.n]?.cat === 'weapon') SV.wpn.push({ id: 'w' + Math.random().toString(36).slice(2, 9), n: o.n, c: o.c ?? 100, ...(o.s ? { s: o.s } : {}) });
    else SV.inv[o.n] = (SV.inv[o.n] || 0) + o.k;
    C.onChange?.(); save(); window.__sfxBuy?.(); }
  function store(e) { const C = st.cont; if (!C || e.slot) return; if (e.w) { SV.wpn.splice(SV.wpn.indexOf(e.w), 1); delete SV.gpos[e.id]; C.items.push({ n: e.n, k: 1, c: e.w.c, s: ensureSkin(e.w) }); } else { SV.inv[e.n]--; const ex = C.items.find(o => o.n === e.n && o.c == null); if (ex) ex.k++; else C.items.push({ n: e.n, k: 1 }); } C.revealed++; C.onChange?.(); save(); }
  function revealStep() { const C = st.cont; if (!C || !st.open) return; if (C.revealed < C.items.length) { C.revealed++; C.c.seen = C.revealed; render(); C.tm = setTimeout(revealStep, window.__QA_FASTEXAM ? 30 : 450); } }
  function act(a) { if (a === 'takeall') { const C = st.cont; while (C && C.items.length && C.revealed > 0) take(0); render(); return; } if (a === 'closecont') { api.toggle(false); return; } if (a === 'store') { const e2 = findE(st.sel); if (e2) store(e2); st.sel = null; render(); return; }
    const e = findE(st.sel); if (!e && a !== 'exam') return;
    if (a === 'exam') { const e2 = findE(st.sel); if (e2) examine(e2.n); return; }
    if (a === 'rep') { const twin = allWeapons().filter(o => o.n === e.n && o.id !== e.id).sort((p, q) => (q.c ?? 0) - (p.c ?? 0))[0]; if (twin) repair(e.slot ? { ...e } : { ...e, w: e.w }, twin.slot ? { id: twin.id, n: twin.n, slot: twin.slot } : { id: twin.id, n: twin.n, w: twin.w }); }
    if (a === 'vrep') vendorRepair(e); if (a === 'eqp') equip(e, 'primary'); if (a === 'eqs') equip(e, 'secondary'); if (a === 'uneq') unequip(e.slot); if (a === 'use') use(e); if (a === 'sell') { sell(e); st.sel = null; }
    if (!findE(st.sel)) st.sel = null; render(); }
  addEventListener('keydown', (ev) => { if (!st.open) return;
    if (ev.code === 'KeyR' && st.drag) { st.drag.r = st.drag.r ? 0 : 1; const e = findE(st.drag.id); if (ghost && e) { const [w, h] = dims(e, st.drag.r); ghost.style.width = w * CELL + 'px'; ghost.style.height = h * CELL + 'px'; } ev.stopImmediatePropagation(); ev.preventDefault(); return; }
    if (ev.code === 'KeyE' && st.cont) { ev.stopImmediatePropagation(); ev.preventDefault(); api.toggle(false); return; }
    if (ev.code === 'Escape') { ev.stopImmediatePropagation(); ev.preventDefault(); api.toggle(false); return; }
    if (ev.code !== 'Tab') { ev.stopImmediatePropagation(); } }, true);
  // ---------- api ----------
  const api = {
    get open() { return st.open || !!window.__DR?.wbOpen; },   /* DR: the workbench panel blocks like the bag */ st, layout, entries, equip, unequip, repair, totalKg, capKg, render, sell, buy, buyAmmo, findE, allWeapons, vendorRepair,
    toggle(on = !st.open, trade = null) { st.open = on; st.trade = on ? trade : null; if (!on && st.cont) { clearTimeout(st.cont.tm); st.cont = null; } if (on) { st.tab = trade ? 'TRADE' : 'INV'; for (const k of [...P.keys]) P.keyUp?.(k); if (document.pointerLockElement) document.exitPointerLock(); el.style.display = 'block'; render(); }
      else { el.style.display = 'none'; st.drag = null; setPaused?.(false); if (!window.__SHOT) document.querySelector('canvas')?.requestPointerLock?.(); } window.__sfxPip?.(on); },
    trade(shop) { api.toggle(true, shop); },
    // open a container: items already searched stay revealed; the rest reveal one by one (Tarkov search / examine delay)
    loot(c, items, onChange) { api.toggle(false); c.seen ??= 0; st.cont = { c, items, onChange, revealed: Math.min(c.seen, items.length) }; st.open = true; st.trade = null; st.tab = 'INV';
      for (const k of [...P.keys]) P.keyUp?.(k); if (document.pointerLockElement) document.exitPointerLock(); el.style.display = 'block'; render(); const C = st.cont; const orig = C.onChange; C.onChange = () => { c.seen = C.revealed; orig?.(); };
      C.tm = setTimeout(revealStep, window.__QA_FASTEXAM ? 30 : 450); window.__sfxPip?.(true); },
    take, store,
  };
  setInterval(() => { if (st.open && st.tab === 'STATS') render(); }, 1000);
  // passive: keep encumbrance applied with the UI closed too
  setInterval(() => { const kg = totalKg(), cap = capKg(); P.loadMul = kg > cap ? Math.max(0.55, 1 - (kg - cap) / 25) : 1; }, 2000);
  return api;
}
