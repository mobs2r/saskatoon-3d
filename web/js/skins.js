// M14 weapon finishes (t393u "weapon skins", t394u "generated on stuff randomly, not a selection"). Every weapon instance rolls one
// finish the first time it exists (loot, reward, shop, starting kit) and keeps it for life: it rides with the item through the bag,
// slots and containers, shows in the inventory and recolours the held model (third person + first person). No picker, no UI to
// change it. No graffiti-style finishes. Mostly worn/plain; the flashy ones are genuinely rare.
import * as THREE from 'three';
export const SKINS = {
  worn:    { name: 'Worn',            tier: 'Common',    w: 44,  tc: '#8a8a86', fn: 'wear', col: 0x6a6a66, k: 0.22 },
  factory: { name: 'Factory',         tier: 'Common',    w: 26,  tc: '#8a8a86', fn: 'none' },
  blued:   { name: 'Blued Steel',     tier: 'Uncommon',  w: 8,   tc: '#4a8ad8', fn: 'metal', col: 0x23304c, k: 0.75 },
  walnut:  { name: 'Walnut',          tier: 'Uncommon',  w: 5,   tc: '#4a8ad8', fn: 'wood', col: 0x5a341a, alt: 0x7a4a24 },
  rust:    { name: 'Rust Belt',       tier: 'Uncommon',  w: 5,   tc: '#4a8ad8', fn: 'all', col: 0x7a3a1c, k: 0.55, alt: 0x4a2a1a },
  camo:    { name: 'Prairie Camo',    tier: 'Rare',      w: 4,   tc: '#a050e0', fn: 'alt', col: 0x4a5632, alt: 0x8a7a52, k: 0.85 },
  bone:    { name: 'Bone',            tier: 'Rare',      w: 2.5, tc: '#a050e0', fn: 'all', col: 0xd8d0b4, k: 0.8 },
  chrome:  { name: 'Chrome',          tier: 'Epic',      w: 1.6, tc: '#e0559a', fn: 'all', col: 0xdfe4ea, k: 0.88, glint: 1 },
  clown:   { name: 'Big Top',         tier: 'Epic',      w: 1.0, tc: '#e0559a', fn: 'alt', col: 0xe85aa8, alt: 0x48c060, k: 0.9 },
  emerald: { name: 'Emerald',         tier: 'Legendary', w: 0.6, tc: '#ffb020', fn: 'alt', col: 0x14804a, alt: 0xd4a838, k: 0.92, glint: 1 },
  gold:    { name: 'Gold',            tier: 'Legendary', w: 0.3, tc: '#ffb020', fn: 'all', col: 0xd8a830, k: 0.92, glint: 1 },
};
const TOT = Object.values(SKINS).reduce((a, s) => a + s.w, 0);
export function rollSkin(rnd = Math.random) { let r = rnd() * TOT; for (const [id, s] of Object.entries(SKINS)) { if ((r -= s.w) <= 0) return id; } return 'worn'; }
export const skinInfo = (id) => SKINS[id] || SKINS.factory;
// an instance ({n, c, s}) gets its finish the first time anything looks at it; never re-rolled
export function ensureSkin(w) { if (w && !w.s) w.s = rollSkin(); return w?.s; }
// slots hold names, so the slot finish is tracked alongside: P.skin[slot] = {n, s}; a new name in the slot (pickup, reward) = a new roll
export function slotSkin(P, slot) { const n = P.loadout?.[slot]; if (!n) return null; P.skin ??= {}; const k = P.skin[slot]; if (!k || k.n !== n) { P.skin[slot] = { n, s: rollSkin() }; window.__SAVESKIN?.(); } return P.skin[slot].s; }
export function setSlotSkin(P, slot, n, s) { P.skin ??= {}; P.skin[slot] = { n, s: s || rollSkin() }; }
// recolour a held model (playerfx makeGun) in place; cached per model and finish
const _c = new THREE.Color(), _a = new THREE.Color();
export function applySkin(g, id) {
  if (!g || g.userData.skin === id) return; g.userData.skin = id; const S = skinInfo(id); let i = 0;
  g.traverse(m => { if (!m.isMesh || !m.material || m.material.map || m.material.transparent || m === g.userData.fl) return; let p = m.parent; while (p && p !== g) { if (p === g.userData.fl) return; p = p.parent; }
    if (!m.material.color) return;   // DR: registry combo parts use psx shader materials (no .color) - leave them unskinned
    if (!m.userData.base) { m.userData.base = m.material.color.getHex(); m.material = m.material.clone(); }
    _c.setHex(m.userData.base); const L = _c.r * 0.3 + _c.g * 0.59 + _c.b * 0.11, warm = _c.r > _c.b * 1.5 && _c.r > 0.2;   // warm = wood furniture
    const k = S.k ?? 1, alt = (i++ % 2) === 1;
    switch (S.fn) {
      case 'none': break;
      case 'wear': _c.lerp(_a.setHex(S.col), k); break;
      case 'metal': if (!warm) _c.lerp(_a.setHex(S.col), k); break;
      case 'wood': if (warm) _c.setHex(alt ? S.alt : S.col); break;
      case 'all': _c.lerp(_a.setHex(alt && S.alt ? S.alt : S.col), k); if (S.glint) _c.offsetHSL(0, 0, (L - 0.15) * 0.25); break;
      case 'alt': _c.lerp(_a.setHex(alt ? S.alt : S.col), k); break;
    }
    m.material.color.copy(_c); });
}
// finish of whatever P.weapon() is holding (the active slot, or the other slot when the active one is a board)
export function heldSkin(P) { const n = P.weapon?.(); if (!n) return 'factory'; const s = P.loadout?.[P.activeSlot] === n ? P.activeSlot : (P.activeSlot === 'primary' ? 'secondary' : 'primary'); return slotSkin(P, s) || 'factory'; }
