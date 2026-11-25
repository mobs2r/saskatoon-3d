// m29+ (user t425u: "Continue revising the game to be more like Dead Rising. Make the interior of the Confed Mall, Market Mall,
// Centre Mall, & Midtown Mall playable."). Walk-in mall interiors on the shared Interiors pocket system (doors: E + the unskippable
// doortrans animation). One reusable builder: wide terrazzo concourses under skylight clerestories, storefront rows (open shop
// fronts with bulkhead signs, themed fixtures, stocked junk weapons you can pick up / swing / throw, themed loot shelves + tills),
// a food court, fountain + planters + kiosks (every rim, planter edge and railing is a grind line — skateable), a security-office
// safe room with survivors ('!' quests on the shared Missions system), procedural muzak + PA announcements on the ambience bus, and
// a mall horde streamed through the census tiers (real zombies near you, instanced rigs/boxes further out, kills stay dead).
// Everything lives in the mall's pocket group, so nothing here is drawn (or simulated) while you are outside.
// Naming (standing rule): real names for businesses that have since closed (Zellers, Rainbow Cinemas), parody names for ones still
// operating, invented names for 2009 unit fills we could not verify (noted in r4notes/m29/NOTES.md).
import * as THREE from 'three';
import { V } from './world.js';
import { makePerson } from './life.js';
import { canvasTex, noise } from './interiors.js';
import { psxMaterial } from './psx.js';
import { KINDS } from './containers.js';
import { VOICES } from './dialogue.js';
import { bus } from './mix.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

// ---------- themed loot shelves (containers.js KINDS) ----------
Object.assign(KINDS, {
  m_sport: { name: 'Sporting goods rack', r: 1.0, h: 1.6, items: [['Hockey Stick', 3], ['Baseball Bat', 3], ['Golf Club', 1.2], ['Toque', 1.5], ['Hoodie', 0.8]], ammo: [], n: [1, 2] },
  m_hard: { name: 'Hardware shelf', r: 1.0, h: 1.6, items: [['Crowbar', 2], ['Machete', 1], ['Scrap', 4], ['Jerry Can', 0.8], ['Bandages', 0.6]], ammo: [], n: [1, 3] },
  m_kitchen: { name: 'Housewares shelf', r: 1.0, h: 1.6, items: [['Canned Beans', 3], ['Scrap', 2], ["Coffee (Vlad Norton's)", 1]], ammo: [], n: [0, 2] },
  m_drug: { name: 'Pharmacy shelf', r: 1.0, h: 1.6, items: [['Painkillers', 3], ['Bandages', 3], ['First Aid Kit', 1], ['Stim Shot', 0.5]], ammo: [], n: [1, 3] },
  m_cloth: { name: 'Clothing rack', r: 1.0, h: 1.5, items: [['Hoodie', 3], ['Toque', 3]], ammo: [], n: [1, 2] },
  m_grocery: { name: 'Grocery shelf', r: 1.0, h: 1.6, items: [['Canned Beans', 4], ['Pizza Slice (0.63)', 1]], ammo: [], n: [1, 3] },
});
// junk stocked per shop theme (weapons.js PROPS names); fixed stock lives in the mall group and never gets culled
const STOCK = {
  sport: ['Curling Broom', 'Snow Shovel', 'Folding Chair', 'Curling Broom'], hardware: ['Pipe Wrench', 'Snow Shovel', '2x4 Board', 'Pipe Wrench', 'Traffic Cone', 'Curling Broom'],
  kitchen: ['Frying Pan', 'Frying Pan', 'Folding Chair', 'Jones Soda Bottle', 'Frying Pan'], toys: ['Toy Robot', 'Toy Robot', 'Lamp Globe', 'Toy Robot'], music: ['Acoustic Guitar', 'Acoustic Guitar', 'Folding Chair'],
  cloth: ['Mannequin', 'Mannequin', 'Mannequin'], drug: ['Jones Soda Bottle', 'Jones Soda Bottle', 'Trash Can'], grocery: ['Shopping Cart', 'Shopping Cart', 'Jones Soda Bottle', 'Jones Soda Bottle', 'Shopping Cart'],
  dollar: ['Toy Robot', 'Frying Pan', 'Traffic Cone', 'Jones Soda Bottle', 'Lamp Globe'], games: ['Toy Robot', 'Folding Chair'], cinema: ['Trash Can', 'Folding Chair', 'Jones Soda Bottle'], none: [],
};
const LOOT = { sport: 'm_sport', hardware: 'm_hard', kitchen: 'm_kitchen', drug: 'm_drug', cloth: 'm_cloth', grocery: 'm_grocery', dollar: 'm_kitchen', toys: 'm_kitchen', music: 'cabinet', games: 'cabinet', cinema: 'cabinet' };
const THEME_COL = { sport: 0x2a4a8a, hardware: 0xc8401a, kitchen: 0x2a7a6a, toys: 0xe8a020, music: 0x6a2a8a, cloth: 0x8a2a4a, drug: 0xc81e2a, grocery: 0x2a7a2a, dollar: 0x1a8a3a, games: 0x1a1a1a, cinema: 0x6a1a1a, none: 0x6a6a6a };

// ---------- textures / materials ----------
const MC = new Map(); const M = (k, mk) => { let m = MC.get(k); if (!m) MC.set(k, m = mk()); return m; };
const tint = (c) => M('t' + c, () => psxMaterial({ tint: c }));
const basic = (c, o = {}) => M('b' + c + JSON.stringify(o), () => new THREE.MeshBasicMaterial({ color: c, ...o }));
const terrazzo = (base) => M('tz' + base, () => psxMaterial({ map: canvasTex(256, 256, (g, w, h) => { g.fillStyle = base; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 2600; i++) { const c = ['#f4f0e6', '#8a8478', '#c8b89a', '#5a564e', '#e8dcc0'][i % 5]; g.fillStyle = c; g.globalAlpha = 0.35 + Math.random() * 0.4; const s = 1 + Math.random() * 3; g.fillRect(Math.random() * w, Math.random() * h, s, s); }
  g.globalAlpha = 0.5; g.strokeStyle = '#a8a090'; g.lineWidth = 2; g.strokeRect(0, 0, w, h); g.globalAlpha = 1; }) }));
const tiles = () => M('ceil', () => new THREE.MeshBasicMaterial({ color: 0xc4c2ba, map: canvasTex(128, 128, (g, w, h) => { g.fillStyle = '#e8e6de'; g.fillRect(0, 0, w, h); noise(g, w, h, 600, 0.12); g.strokeStyle = '#b8b4aa'; g.lineWidth = 3; g.strokeRect(0, 0, w, h); g.beginPath(); g.moveTo(w / 2, 0); g.lineTo(w / 2, h); g.moveTo(0, h / 2); g.lineTo(w, h / 2); g.stroke(); }) }));
const vinyl = (c) => M('vy' + c, () => psxMaterial({ map: canvasTex(128, 128, (g, w, h) => { g.fillStyle = c; g.fillRect(0, 0, w, h); noise(g, w, h, 900, 0.1); g.strokeStyle = 'rgba(0,0,0,0.18)'; g.strokeRect(0, 0, w / 2, h / 2); g.strokeRect(w / 2, h / 2, w / 2, h / 2); }) }));
const carpet = (c) => M('cp' + c, () => psxMaterial({ map: canvasTex(128, 128, (g, w, h) => { g.fillStyle = c; g.fillRect(0, 0, w, h); noise(g, w, h, 3000, 0.16); g.fillStyle = 'rgba(255,220,120,0.25)'; for (let i = 0; i < 18; i++) { g.beginPath(); g.arc(Math.random() * w, Math.random() * h, 3 + Math.random() * 6, 0, 6.3); g.fill(); } }) }));
const wallM = (c) => M('w' + c, () => psxMaterial({ map: canvasTex(128, 128, (g, w, h) => { g.fillStyle = c; g.fillRect(0, 0, w, h); noise(g, w, h, 500, 0.08); g.fillStyle = 'rgba(0,0,0,0.12)'; g.fillRect(0, h - 10, w, 10); }) }));
const glass = () => M('glass', () => new THREE.MeshBasicMaterial({ color: 0x9ab8c8, transparent: true, opacity: 0.22, depthWrite: false, side: THREE.DoubleSide }));
function signMat(text, sub, bg, fg = '#ffffff', key) {
  return M('sg' + (key || text + sub + bg), () => { const c = document.createElement('canvas'); c.width = 512; c.height = 96; const g = c.getContext('2d'); g.fillStyle = bg; g.fillRect(0, 0, 512, 96);
    g.fillStyle = 'rgba(255,255,255,0.08)'; g.fillRect(0, 0, 512, 8); g.fillStyle = fg; g.textAlign = 'center'; let fs = 52; g.font = `bold ${fs}px Questrial, sans-serif`; while (g.measureText(text).width > 480 && fs > 20) { fs -= 2; g.font = `bold ${fs}px Questrial, sans-serif`; }
    g.fillText(text, 256, sub ? 54 : 66); if (sub) { g.globalAlpha = 0.85; g.font = '22px Questrial, sans-serif'; g.fillText(sub, 256, 84); g.globalAlpha = 1; }
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return new THREE.MeshBasicMaterial({ map: t }); }); }
const shaftMat = () => M('shaft', () => { const t = canvasTex(16, 128, (g, w, h) => { const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, 'rgba(255,248,226,0.9)'); gr.addColorStop(0.7, 'rgba(255,244,214,0.25)'); gr.addColorStop(1, 'rgba(255,240,200,0)'); g.fillStyle = gr; g.fillRect(0, 0, w, h); }, false);
  return new THREE.MeshBasicMaterial({ map: t, transparent: true, opacity: 0.16, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false }); });
const skyM = () => M('sky', () => new THREE.MeshBasicMaterial({ color: 0xeef4ff, fog: false }));
const lotM = () => M('lot', () => new THREE.MeshBasicMaterial({ fog: false, map: canvasTex(256, 128, (g, w, h) => { const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#c8d8ea'); gr.addColorStop(0.55, '#e4e8ec'); gr.addColorStop(0.56, '#5a5c5e'); gr.addColorStop(1, '#3a3c3e'); g.fillStyle = gr; g.fillRect(0, 0, w, h); g.fillStyle = '#e8e4c8'; for (let i = 0; i < 6; i++) g.fillRect(20 + i * 42, 100, 4, 28); }, false) }));

// ---------- builder ----------
export function buildMalls({ scene, ground, col, INT, life, MS, player: P, props, camera }) {
  if (!INT) return null;
  const malls = [];
  // zombies, blood, props and ragdolls ask ground.at: inside a mall pocket that's the mall floor (stepped pits included)
  const prevAt = ground.at.bind(ground);
  ground.at = (x, y) => { if (y < -20000) for (const m of malls) { const O = m.def.O; if (x >= O.x - 2 && x <= O.x + m.U + 2 && y >= O.y - 2 && y <= O.y + m.V + 2) return O.h + m.floorAt(x - O.x, y - O.y); } return prevAt(x, y); };
  const api = window.__MALLS = { malls, groupAt(x, y) { if (y > -20000) return null; for (const m of malls) { const O = m.def.O; if (x >= O.x - 2 && x <= O.x + m.U + 2 && y >= O.y - 2 && y <= O.y + m.V + 2) return m.def.g; } return null; }, inside: () => malls.find(m => INT.inside === m.def) || null };

  function mall(spec) {
    const m = { spec, U: spec.size[0], V: spec.size[1], pits: [], safe: spec.safe || [], ceils: [], agents: [], promoted: [], grinds: [], shafts: [], water: null, quests: [] };
    m.floorAt = (u, v) => { for (const p of m.pits) if (u > p[0] && u < p[2] && v > p[1] && v < p[3]) { let z = 0; for (const [i, dz] of p[4]) if (u > p[0] + i && u < p[2] - i && v > p[1] + i && v < p[3] - i) z = dz; return z; } return 0; };
    m.ceilAt = (u, v) => { let c = null; for (const r of m.ceils) if (u >= r[0] && u <= r[2] && v >= r[1] && v <= r[3]) c = c == null ? r[4] : Math.max(c, r[4]); return c ?? 4; };
    const def = INT.add({ doorType: 'glass', id: spec.id, name: spec.name, sub: spec.sub || 'MALL', size: spec.size, door: spec.door, out: spec.out, alsoIn: spec.alsoIn,
      build(K, d) { m.K = K; m.def = d; const r = spec.build(m, K, H(m, K)) || {}; mergeStatic(d.g); return r; },
      ceilZ: () => { const d = m.def; return m.ceilAt(P.p.x - d.O.x, P.p.y - d.O.y) - 0.2; },
      onEnter: () => enter(m), onExit: () => leave(m) });
    m.def = def; malls.push(m); spec.after?.(m, m.K, H(m, m.K)); seedAgents(m); return m;
  }
  // helper kit on top of the Interiors kit
  function H(m, K) {
    const W = (u0, v0, u1, v1, h, mat, o = {}) => K.wall(u0, v0, u1, v1, h, mat || wallM('#d8d0c0'), o);
    const h = {
      W,
      // a walkable hall: floor, ceiling (with a raised skylight clerestory strip along its long axis when sky), fluorescent rows
      hall(u0, v0, u1, v1, H0, o = {}) { const fl = o.floor || terrazzo('#cfc6b4'); if (!o.noFloor) K.floor(u0, v0, u1, v1, 0, fl, o.rep || 4); m.ceils.push([u0, v0, u1, v1, H0]);
        const along = (u1 - u0) >= (v1 - v0), sw = o.sky ? Math.min(o.skyW || 4, (along ? v1 - v0 : u1 - u0) - 2) : 0;
        if (sw > 0) { const SH = H0 + (o.skyH || 1.8);
          if (along) { const c = (v0 + v1) / 2; K.ceil(u0, v0, u1, c - sw / 2, H0, tiles(), 1.2); K.ceil(u0, c + sw / 2, u1, v1, H0, tiles(), 1.2); for (const s of [-1, 1]) W(u0, c + s * sw / 2, u1, c + s * sw / 2, SH - H0, wallM('#e8e4da'), { z0: H0, c: false, t: 0.15 });
            K.ceil(u0, c - sw / 2, u1, c + sw / 2, SH, skyM(), 4); for (let u = u0 + 3; u < u1 - 2; u += 3.2) K.box(u, c, SH - 0.12, 0.12, sw, 0.12, tint(0x5a5e62));   // mullions
            m.ceils.push([u0, c - sw / 2, u1, c + sw / 2, SH]); for (let u = u0 + 4; u < u1 - 3; u += o.shaftStep || 9) shaft(u, c, SH, sw, along); }
          else { const c = (u0 + u1) / 2; K.ceil(u0, v0, c - sw / 2, v1, H0, tiles(), 1.2); K.ceil(c + sw / 2, v0, u1, v1, H0, tiles(), 1.2); for (const s of [-1, 1]) W(c + s * sw / 2, v0, c + s * sw / 2, v1, SH - H0, wallM('#e8e4da'), { z0: H0, c: false, t: 0.15 });
            K.ceil(c - sw / 2, v0, c + sw / 2, v1, SH, skyM(), 4); for (let v = v0 + 3; v < v1 - 2; v += 3.2) K.box(c, v, SH - 0.12, sw, 0.12, 0.12, tint(0x5a5e62)); m.ceils.push([c - sw / 2, v0, c + sw / 2, v1, SH]); for (let v = v0 + 4; v < v1 - 3; v += o.shaftStep || 9) shaft(c, v, SH, sw, along); } }
        else K.ceil(u0, v0, u1, v1, H0, o.ceilM || tiles(), 1.2);
        if (!o.noLights) for (let u = u0 + 3; u < u1 - 1; u += 6) for (let v = v0 + 2.5; v < v1 - 1; v += 5) { if (sw > 0 && (along ? Math.abs(v - (v0 + v1) / 2) < sw / 2 + 0.6 : Math.abs(u - (u0 + u1) / 2) < sw / 2 + 0.6)) continue; K.box(u, v, H0 - 0.04, 1.2, 0.3, 0.03, basic(0xf4f6ee)); } },
      // a storefront row along a concourse edge (v = e), dir +1 = shops to the north, -1 = to the south; units: {u0,u1,d,kind,name,sub,theme,col}
      row(units, e, dir, Hc) { for (let i = 0; i < units.length; i++) h.unit(units[i], e, dir, Hc, i === 0, units[i + 1]); },
      unit(s, e, dir, Hc, first, next) {
        const d = s.d || 16, vb = e + dir * d, vlo = Math.min(e, vb), vhi = Math.max(e, vb), Hs = s.h || 3.6, ow = s.kind === 'vest' ? s.u1 - s.u0 : Math.min(s.open || 6.5, (s.u1 - s.u0) * 0.6), oc = (s.u0 + s.u1) / 2;
        const wm = wallM(s.wall || '#d8d0c0');
        if (first) W(s.u0, e, s.u0, vb, s.kind === 'vest' ? Hc : Hs, wm);
        W(s.u1, e, s.u1, next ? e + dir * Math.max(d, next.d || 16) : vb, s.kind === 'vest' || next?.kind === 'vest' ? Hc : Hs, wm);
        if (s.kind !== 'vest') W(s.u0, vb, s.u1, vb, Hs, wm);
        // storefront: piers + glass beside the opening, header over it, bulkhead + sign up to the concourse ceiling
        if (s.kind !== 'vest') { const a = oc - ow / 2, b = oc + ow / 2; for (const [p0, p1] of [[s.u0, a], [b, s.u1]]) if (p1 - p0 > 0.05) { K.box((p0 + p1) / 2, e, 0, p1 - p0, 0.2, 0.55, tint(0x3a3a3c), { c: 'wall' }); K.box((p0 + p1) / 2, e, 0.55, p1 - p0, 0.08, 2.35, glass(), { c: 'wall' }); K.box(p0 + 0.06, e, 0, 0.14, 0.24, 2.9, tint(0x8a8a86)); K.box(p1 - 0.06, e, 0, 0.14, 0.24, 2.9, tint(0x8a8a86)); }
          K.box(oc, e, 2.9, s.u1 - s.u0, 0.24, Hs - 2.9, wm); W(s.u0, e, s.u1, e, Hc - Hs, wallM('#bdb5a6'), { z0: Hs, c: false, t: 0.3 });
          if (s.name) { const sw = Math.min(s.u1 - s.u0 - 1.2, 9), mt = signMat(s.name, s.sub, s.bg || '#1a1a1a', s.fg || '#ffffff'); K.plane(oc, e - dir * 0.17, Math.min(Hs + 0.8, Hc - 0.7), sw, sw * 96 / 512, mt, dir > 0 ? 0 : Math.PI); }
          // the unit itself: own floor finish, low ceiling, lights
          const ff = s.theme === 'grocery' || s.theme === 'drug' || s.theme === 'dollar' || s.theme === 'hardware' ? vinyl('#d8d4c8') : s.theme === 'cinema' ? carpet('#5a1a2a') : carpet(s.carpet || '#4a4e5a');
          K.floor(s.u0 + 0.1, vlo + 0.1, s.u1 - 0.1, vhi - 0.1, 0.005, ff, 2); h.hall(s.u0, vlo, s.u1, vhi, Hs, { noFloor: true });
          h.fit(s, e, dir, d); }
        else { K.floor(s.u0, vlo, s.u1, vhi, 0, terrazzo('#c4bba8'), 4); h.hall(s.u0, vlo, s.u1, vhi, Hc - 1, { noFloor: true }); h.vestDoors(s, vb, dir, Hc - 1); W(s.u0, e, s.u1, e, 1.05, wallM('#bdb5a6'), { z0: Hc - 1.02, c: false, t: 0.3 }); K.plane(oc, e - dir * 0.17, Hc - 0.5, 3.4, 0.6, signMat('ENTRANCE · PARKING', '', '#2a2a2a', '#ffffff', 'entr'), dir > 0 ? 0 : Math.PI); }
      },
      // vestibule end: glass door pair + transom with the parking lot beyond (the real exit; the exit marker sits in front of it)
      vestDoors(s, vb, dir, Hv) { const oc = (s.u0 + s.u1) / 2, w = s.u1 - s.u0; K.wall(s.u0, vb, s.u1, vb, Hv, wallM('#bdb5a6'));
        K.plane(oc, vb - dir * 0.13, 1.6, w - 1, 3.0, lotM(), dir > 0 ? 0 : Math.PI);
        for (const x of [-1.4, -0.47, 0.47, 1.4]) K.box(oc + x, vb - dir * 0.2, 0, 0.88, 0.06, 2.3, glass());
        for (const x of [-1.9, -0.93, 0, 0.93, 1.9]) K.box(oc + x, vb - dir * 0.2, 0, 0.07, 0.1, 2.4, tint(0x4a4a4c)); K.box(oc, vb - dir * 0.2, 2.35, 3.9, 0.1, 0.1, tint(0x4a4a4c));
        for (const x of [-0.12, 0.12]) K.box(oc + x * 3, vb - dir * 0.28, 1.0, 0.03, 0.04, 0.35, tint(0xc8c8c4));
        K.plane(oc, vb - dir * 0.2, 2.8, 1.4, 0.3, signMat('EXIT', '', '#1a7a2a', '#ffffff', 'exitsign'), dir > 0 ? 0 : Math.PI);
        K.box(oc, vb - dir * 1.4, 0.005, 3.2, 1.8, 0.01, carpet('#2a2a30')); },
      // shop fittings by theme: perimeter shelving, gondolas, counter + till, themed loot, stocked junk
      fit(s, e, dir, d) {
        const t = s.theme || 'none', c = THEME_COL[t] ?? 0x6a6a6a, vb = e + dir * d, w = s.u1 - s.u0, oc = (s.u0 + s.u1) / 2, rng = rnd(s.u0 * 7 + e);
        const bk = (u, v, su, sv, sz, mc) => K.box(u, v, 0, su, sv, sz, tint(mc), { c: 'solid', top: sz < 1.3 });
        // back-wall shelving + accent band
        if (t !== 'cinema') { bk(oc, vb - dir * 0.45, w - 1.2, 0.7, 1.9, 0xd8d4cc); K.box(oc, vb - dir * 0.81, 1.95, w - 1.2, 0.02, 0.5, tint(c)); for (const z of [0.5, 1.0, 1.5]) K.box(oc, vb - dir * 0.85, z, w - 1.4, 0.05, 0.12, tint(rng() < 0.5 ? c : 0xe8e0c8)); }
        // gondolas (aisles) for big units; racks for clothing; counter near the door
        const deep = d - 4, nG = t === 'grocery' ? Math.floor((w - 4) / 3.4) : Math.max(0, Math.min(3, Math.floor((w - 4) / 4)));
        if (t === 'cloth') { for (let i = 0; i < Math.floor(w / 3.2); i++) for (let k = 0; k < 2; k++) { const u = s.u0 + 1.8 + i * 3.2, v = e + dir * (5 + k * 5); K.cyl(u, v, 0, 0.55, 0.05, tint(0x8a8a8a)); K.cyl(u, v, 0.05, 0.03, 1.3, tint(0x9a9a9a)); K.cyl(u, v, 1.3, 0.55, 0.04, tint(0x9a9a9a)); for (let j = 0; j < 8; j++) { const a = j / 8 * 6.28; K.box(u + Math.cos(a) * 0.45, v + Math.sin(a) * 0.45, 0.55, 0.06, 0.4, 0.75, tint([0x8a2a4a, 0x2a4a6a, 0xe8e0d0, 0x3a3a3a, 0x6a8a3a][j % 5]), { ry: a }); } col.addCircle(...K.world(u, v), 0.6, { zTop: K.z(1.4), kind: 'prop' }); } }
        else if (t !== 'cinema' && t !== 'none') for (let i = 0; i < nG; i++) { const u = s.u0 + 2.2 + (i + 0.5) * ((w - 4.4) / Math.max(1, nG)), v = e + dir * (2.5 + deep / 2 + 0.5), L = Math.max(2, deep - 3);
          bk(u, v, 1.0, L, 1.5, 0xd8d4cc); for (const z of [0.35, 0.8, 1.25]) for (const sd of [-1, 1]) K.box(u + sd * 0.52, v, z, 0.06, L - 0.2, 0.22, tint(rng() < 0.4 ? c : [0xe8d8a8, 0xa8c8e8, 0xe8a8a8, 0xc8e8a8][Math.floor(rng() * 4)])); K.box(u, v - dir * (L / 2 + 0.05), 1.55, 0.95, 0.04, 0.35, tint(c)); }
        if (t !== 'none') { const cu = s.u0 + 1.6, cv = e + dir * 2.2; bk(cu, cv, 1.6, 0.8, 1.0, 0x6a5a4a); K.box(cu, cv, 1.0, 0.4, 0.3, 0.25, tint(0x2a2a2a)); window.__LOOTQ?.push({ kind: 'till', x: K.world(cu, cv)[0], y: K.world(cu, cv)[1], z: K.z(0), name: (s.name || 'Shop') + ' till' }); }
        if (LOOT[t]) for (let i = 0; i < (w > 20 ? 3 : w > 12 ? 2 : 1); i++) { const u = s.u0 + 2 + (i + 0.5) * ((w - 4) / (w > 20 ? 3 : w > 12 ? 2 : 1)), v = vb - dir * 1.3, [x, y] = K.world(u, v); window.__LOOTQ?.push({ kind: LOOT[t], x, y, z: K.z(0), name: (s.name || 'Shop') + ' — ' + KINDS[LOOT[t]].name.toLowerCase() }); }
        const list = STOCK[t] || []; m.stock ??= []; for (let i = 0; i < list.length + (w > 24 ? 3 : 0); i++) { const n = list[i % list.length]; if (!n) continue; const u = s.u0 + 1.4 + rng() * (w - 2.8), v = e + dir * (1.4 + rng() * Math.max(0.6, Math.min(2.4, deep - 2))); m.stock.push([n, u, v, rng() * 6.28]); }
      },
      // a freestanding fixture you can skate onto (top platform) and grind (all four top edges)
      ledgeBox(u, v, su, sv, sz, mat, o = {}) { K.box(u, v, 0, su, sv, sz, mat, { c: 'solid', top: true }); if (o.grind !== false) { const a = su / 2 - 0.05, b = sv / 2 - 0.05, z = sz; h.grind([[u - a, v - b, z], [u + a, v - b, z]]); h.grind([[u - a, v + b, z], [u + a, v + b, z]]); if (o.ends !== false) { h.grind([[u - a, v - b, z], [u - a, v + b, z]]); h.grind([[u + a, v - b, z], [u + a, v + b, z]]); } } },
      grind(pts) { m.grinds.push(pts); },
      planter(u, v, L, Wd, along = true) { const su = along ? L : Wd, sv = along ? Wd : L; h.ledgeBox(u, v, su, sv, 0.55, tint(0x8a7a62)); K.box(u, v, 0.55, su - 0.3, sv - 0.3, 0.02, tint(0x3a2a1a));
        for (let i = 0; i < Math.max(2, Math.floor(L / 1.6)); i++) { const t = (i + 0.5) / Math.max(2, Math.floor(L / 1.6)) - 0.5, pu = u + (along ? t * (L - 0.8) : 0), pv = v + (along ? 0 : t * (L - 0.8)); K.cyl(pu, pv, 0.55, 0.03, 0.9, tint(0x5a3a1a)); for (let k = 0; k < 4; k++) { const b = new THREE.Mesh(new THREE.SphereGeometry(0.32, 7, 5), tint(k % 2 ? 0x2a5a2a : 0x3a6a2a)); b.scale.y = 0.75; K.add(b, pu + Math.cos(k * 1.6) * 0.22, pv + Math.sin(k * 1.6) * 0.22, 1.35 + (k % 2) * 0.2); } }
        // built-in bench seats along both long sides (wood slats on the ledge — grindable like any ledge)
        for (const sd of [-1, 1]) K.box(u + (along ? 0 : sd * (Wd / 2 + 0.25)), v + (along ? sd * (Wd / 2 + 0.25) : 0), 0, along ? L - 1.0 : 0.5, along ? 0.5 : L - 1.0, 0.45, tint(0x8a5a34), { c: 'solid', top: true });
        for (const sd of [-1, 1]) { const o = Wd / 2 + 0.47; h.grind(along ? [[u - L / 2 + 0.6, v + sd * o, 0.45], [u + L / 2 - 0.6, v + sd * o, 0.45]] : [[u + sd * o, v - L / 2 + 0.6, 0.45], [u + sd * o, v + L / 2 - 0.6, 0.45]]); } },
      fountain(u, v, r) { const seg = 24; K.cyl(u, v, 0, r, 0.5, tint(0xa89a82), { c: true, seg }); K.cyl(u, v, 0.5, r, 0.06, tint(0xc8bca4), { seg }); const wm = new THREE.MeshBasicMaterial({ color: 0x5a8aa8, transparent: true, opacity: 0.8 }); const w = K.cyl(u, v, 0.3, r - 0.25, 0.22, wm, { seg }); w.userData.dyn = true; m.water = w;
        const rim = []; for (let i = 0; i <= seg; i++) { const a = i / seg * Math.PI * 2; rim.push([u + Math.cos(a) * (r - 0.12), v + Math.sin(a) * (r - 0.12), 0.56]); } h.grind(rim);
        K.cyl(u, v, 0.5, 0.5, 1.2, tint(0xb8ac94)); K.cyl(u, v, 1.7, 1.1, 0.12, tint(0xc8bca4)); K.cyl(u, v, 1.82, 0.18, 0.7, tint(0xb8ac94));
        const jm = new THREE.MeshBasicMaterial({ color: 0xd8eef8, transparent: true, opacity: 0.45, depthWrite: false }); const j = K.cyl(u, v, 2.5, 0.05, 1.0, jm, { r2: 0.02 }); j.userData.dyn = true; m.jet = j;
        for (let i = 0; i < 8; i++) { const a = i / 8 * 6.28, s = K.cyl(u + Math.cos(a) * 0.8, v + Math.sin(a) * 0.8, 0.6, 0.04, 1.2, jm, { r2: 0.01 }); s.userData.dyn = true; s.rotation.z = Math.cos(a) * 0.5; s.rotation.x = -Math.sin(a) * 0.5; }
        // coins on the bottom (it's a mall fountain)
        for (let i = 0; i < 30; i++) { const a = Math.random() * 6.28, rr = Math.random() * (r - 0.6) + 0.5; K.box(u + Math.cos(a) * rr, v + Math.sin(a) * rr, 0.3, 0.05, 0.05, 0.01, basic(i % 3 ? 0xc8a040 : 0xb8b8b8)); } },
      kiosk(u, v, name, sub, c, along = true) { const su = along ? 3.2 : 1.8, sv = along ? 1.8 : 3.2; h.ledgeBox(u, v, su, sv, 1.05, tint(c), { ends: true }); K.box(u, v, 1.05, su - 0.2, sv - 0.2, 0.04, tint(0xe8e4da));
        for (const [a, b] of [[-1, -1], [1, 1]]) K.box(u + a * (su / 2 - 0.1), v + b * (sv / 2 - 0.1), 1.05, 0.08, 0.08, 1.4, tint(0x4a4a4c));
        K.box(u, v, 2.45, su + 0.2, sv + 0.2, 0.1, tint(c)); const mt = signMat(name, sub, '#' + c.toString(16).padStart(6, '0'), '#ffffff'); for (const ry of [0, Math.PI]) K.plane(u + (along ? 0 : (ry ? 1 : -1) * (su / 2 + 0.11)), v + (along ? (ry ? 1 : -1) * (sv / 2 + 0.11) : 0), 2.7, 2.6, 0.49, mt, along ? (ry ? Math.PI : 0) : (ry ? Math.PI / 2 : -Math.PI / 2));
        K.box(u, v, 2.55, su, sv, 0.3, tint(c)); },
      railing(u0, v0, u1, v1, hgt = 0.95, z0 = 0) { const L = Math.hypot(u1 - u0, v1 - v0), n = Math.max(1, Math.round(L / 1.6)); K.wall(u0, v0, u1, v1, hgt, tint(0x9a9ea2), { t: 0.06, z0, c: true }); for (let i = 0; i <= n; i++) { const t = i / n; K.box(u0 + (u1 - u0) * t, v0 + (v1 - v0) * t, z0, 0.08, 0.08, hgt + 0.02, tint(0x6a6e72)); }
        h.grind([[u0, v0, z0 + hgt + 0.02], [u1, v1, z0 + hgt + 0.02]]); },
      // sunken seating pit (stepped: each step is a ledge you can grind off), rails along two sides with walk-in gaps
      pit(u0, v0, u1, v1, steps = 3, rise = 0.2, run = 0.6) { const S = []; for (let i = 0; i < steps; i++) S.push([i * run, -(i + 1) * rise]); m.pits.push([u0, v0, u1, v1, S]);
        for (let i = 0; i < steps; i++) { const a = i * run, z = -(i + 1) * rise, fm = i === steps - 1 ? terrazzo('#b8ae9a') : terrazzo('#c8bea8');
          const [x0, y0, x1, y1] = [u0 + a, v0 + a, u1 - a, v1 - a];
          if (i === steps - 1) K.floor(x0, y0, x1, y1, z, fm, 4); else { K.floor(x0, y0, x1, y0 + run, z, fm, 4); K.floor(x0, y1 - run, x1, y1, z, fm, 4); K.floor(x0, y0 + run, x0 + run, y1 - run, z, fm, 4); K.floor(x1 - run, y0 + run, x1, y1 - run, z, fm, 4); }
          K.wall(x0, y0, x1, y0, rise, tint(0xa89a82), { z0: z, c: false, t: 0.04 }); K.wall(x0, y1, x1, y1, rise, tint(0xa89a82), { z0: z, c: false, t: 0.04 }); K.wall(x0, y0, x0, y1, rise, tint(0xa89a82), { z0: z, c: false, t: 0.04 }); K.wall(x1, y0, x1, y1, rise, tint(0xa89a82), { z0: z, c: false, t: 0.04 });
          h.grind([[x0, y0, z + rise], [x1, y0, z + rise]]); h.grind([[x0, y1, z + rise], [x1, y1, z + rise]]); } },
      shaft(u, v, SH, sw, along) { shaft(u, v, SH, sw, along); },
      npc(look, u, v, yaw, o) { const g = makePerson(look), [x, y] = K.world(u, v); const n = life ? life.addNpc(g, x, y, Object.assign({ yaw, role: 'civ', idle: true }, o)) : g; Object.assign(n.userData, { zAbs: K.z(m.floorAt(u, v)), x, y, pocket: m.def.g }); n.position.copy(V(x, y, K.z(m.floorAt(u, v)))); n.rotation.y = yaw; m.def.g.attach?.(n); return n; },
    };
    function shaft(u, v, SH, sw, along) { const g = new THREE.Group(); for (const ry of [0, Math.PI / 2]) { const p = new THREE.Mesh(new THREE.PlaneGeometry(sw * 0.9, SH), shaftMat()); p.rotation.y = ry; g.add(p); } g.rotation.z = 0.28; g.rotation.x = 0.12; g.userData.dyn = true; g.traverse(o => o.userData.dyn = true); K.add(g, u + 0.9, v, SH / 2 - 0.2); m.shafts.push(g); }
    return h;
  }
  function rnd(s) { let x = Math.abs(Math.floor(s * 9973)) % 2147483647 || 7; return () => (x = x * 16807 % 2147483647) / 2147483647; }
  // merge static meshes per material (hundreds of boxes -> a few dozen draw calls); 'dyn' meshes (water, shafts) stay separate
  function mergeStatic(g) { const by = new Map(); for (const o of [...g.children]) { if (!o.isMesh || o.userData.dyn || !o.geometry.index) continue; o.updateMatrix(); const geo = o.geometry.clone().applyMatrix4(o.matrix);
      for (const k of Object.keys(geo.attributes)) if (!['position', 'normal', 'uv'].includes(k)) geo.deleteAttribute(k); if (!geo.attributes.uv || !geo.attributes.normal) continue;
      let e = by.get(o.material); if (!e) by.set(o.material, e = []); e.push(geo); g.remove(o); }
    for (const [mat, l] of by) { let mg = null; try { mg = mergeGeometries(l, false); } catch (e) {} if (mg) g.add(new THREE.Mesh(mg, mat)); else for (const geo of l) g.add(new THREE.Mesh(geo, mat)); } }

  // ---------- horde: agents on the walkable floor, streamed through the census tiers ----------
  function seedAgents(m) { const sp = m.spec, r = rnd(sp.seed || 11), A = m.agents, O = m.def.O, safe = (u, v) => m.safe.some(s => u > s[0] - 2 && u < s[2] + 2 && v > s[1] - 2 && v < s[3] + 2);
    const tot = sp.walk.reduce((s, w) => s + (w[2] - w[0]) * (w[3] - w[1]) * (w[4] ?? 1), 0);
    for (const w of sp.walk) { const n = Math.round(sp.horde * (w[2] - w[0]) * (w[3] - w[1]) * (w[4] ?? 1) / tot); for (let i = 0, tries = 0; i < n && tries < n * 6; tries++) { const u = w[0] + 0.8 + r() * (w[2] - w[0] - 1.6), v = w[1] + 0.8 + r() * (w[3] - w[1] - 1.6);
        if (safe(u, v) || (sp.noSpawn || []).some(([a, b, rr]) => Math.hypot(u - a, v - b) < rr)) continue; const x = O.x + u, y = O.y + v, q = { x, y }; if (col.resolve(q, 0.35, O.h + m.floorAt(u, v), 0.2) || Math.hypot(q.x - x, q.y - y) > 0.05) continue;
        A.push({ x, y, yaw: r() * 6.28, ph: r() * 6.28, dead: false, z: null }); i++; } } }
  const PROMO = 24, LIVE = 26;
  function tickHorde(m, dt) {
    const L = life; if (!L) return; const px = P.p.x, py = P.p.y;
    for (let i = m.promoted.length - 1; i >= 0; i--) { const z = m.promoted[i], u = z.userData, a = u.mallAg; if (u.dead) { if (a) { a.dead = true; a.z = null; } u.mallAg = null; m.promoted.splice(i, 1); continue; } if (!L.zombies.includes(z)) { if (a) a.z = null; m.promoted.splice(i, 1); } }
    let room = LIVE - m.promoted.length; if (room <= 0) return;
    const near = []; for (const a of m.agents) { if (a.dead || a.z) continue; const d = Math.hypot(a.x - px, a.y - py); if (d < PROMO) near.push([d, a]); } near.sort((p, q) => p[0] - q[0]);
    for (const [, a] of near) { if (room-- <= 0) break; const z = L.spawnAt(a.x, a.y), u = z.userData; Object.assign(u, { mallAg: a, speed: 0.7 + Math.random() * 0.35, aggro: 9 + Math.random() * 4 }); z.rotation.y = a.yaw; a.z = z; m.promoted.push(z); }
  }
  const C = window.__CENSUS; const hookCensus = () => { const c = window.__CENSUS; if (!c || c.inner) return !!c; c.inner = (Pp, t, A, B, m4, q, up, pv, sv) => { const m = api.inside(); if (!m) return [0, 0]; let nA = 0, nB = 0;
      for (const a of m.agents) { if (a.dead || a.z) continue; const d = Math.hypot(a.x - Pp.x, a.y - Pp.y); if (d < PROMO - 1) continue; const z = ground.at(a.x, a.y); q.setFromAxisAngle(up, a.yaw + Math.sin(t * 0.1 + a.ph) * 0.3); m4.compose(pv.set(a.x, z, -a.y), q, sv.setScalar(0.94 + (a.ph % 0.12)));
        if (d < 70 && nA < A.instanceMatrix.count) A.setMatrixAt(nA++, m4); else if (nB < B.instanceMatrix.count) B.setMatrixAt(nB++, m4); } return [nA, nB]; }; return true; };
  // safe rooms: nothing dead gets in (the shutter is down for them)
  function guardSafe(m) { const O = m.def.O; for (const z of life?.zombies || []) { const u = z.userData; if (u.dead) continue; for (const s of m.safe) { const lu = u.x - O.x, lv = u.y - O.y; if (lu > s[0] - 0.4 && lu < s[2] + 0.4 && lv > s[1] - 0.4 && lv < s[3] + 0.4) {
      const dl = [lu - (s[0] - 0.4), (s[2] + 0.4) - lu, lv - (s[1] - 0.4), (s[3] + 0.4) - lv], k = dl.indexOf(Math.min(...dl)); if (k === 0) u.x = O.x + s[0] - 0.5; else if (k === 1) u.x = O.x + s[2] + 0.5; else if (k === 2) u.y = O.y + s[1] - 0.5; else u.y = O.y + s[3] + 0.5; } } } }

  // ---------- muzak + PA (procedural, ambience bus) ----------
  const AU = { ctx: null, out: null, next: 0, bar: 0, pa: 0, on: 0 };
  const cap = document.createElement('div'); cap.style.cssText = 'position:fixed;left:50%;bottom:17%;transform:translateX(-50%);max-width:70%;text-align:center;font:italic 600 16px Questrial,sans-serif;color:#d8e8ff;text-shadow:0 2px 3px #000,0 0 2px #000;pointer-events:none;opacity:0;transition:opacity .5s;z-index:29;letter-spacing:.4px'; document.body.appendChild(cap);
  function audio() { if (AU.ctx) return AU.ctx; const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return null; try { AU.ctx = new AC(); AU.out = AU.ctx.createGain(); AU.out.gain.value = 0; const lp = AU.ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 2400; const rv = AU.ctx.createDelay(1); rv.delayTime.value = 0.23; const fb = AU.ctx.createGain(); fb.gain.value = 0.32; AU.out.connect(lp); lp.connect(bus(AU.ctx, 'amb')); lp.connect(rv); rv.connect(fb); fb.connect(rv); rv.connect(bus(AU.ctx, 'amb')); } catch (e) { AU.ctx = null; } return AU.ctx; }
  const F = (n) => 440 * Math.pow(2, (n - 69) / 12);
  const PROG = [[53, 57, 60, 64], [50, 53, 57, 60], [46, 50, 53, 57], [48, 52, 55, 58]];   // Fmaj7 Dm7 Bbmaj7 C7 — elevator soft rock
  function note(f, t, dur, g, type = 'triangle', det = 0) { const c = AU.ctx, o = c.createOscillator(), e = c.createGain(); o.type = type; o.frequency.value = f; o.detune.value = det + Math.sin(t * 0.7) * 8; e.gain.setValueAtTime(0, t); e.gain.linearRampToValueAtTime(g, t + 0.06); e.gain.exponentialRampToValueAtTime(0.0008, t + dur); o.connect(e); e.connect(AU.out); o.start(t); o.stop(t + dur + 0.05); }
  function muzak() { const c = AU.ctx; if (!c || c.state !== 'running') return; const t = c.currentTime; if (AU.next < t) AU.next = t + 0.1; while (AU.next < t + 1.2) { const ch = PROG[AU.bar % 4], b = AU.next, bl = 2.6;
      for (const n of ch) note(F(n), b, bl * 0.95, 0.035, 'triangle', (Math.random() - 0.5) * 6); note(F(ch[0] - 12), b, 1.2, 0.07, 'sine'); note(F(ch[0] - 12), b + bl / 2, 1.2, 0.06, 'sine');
      const pent = [0, 2, 4, 7, 9]; for (let k = 0; k < 4; k++) if (Math.random() < 0.55) note(F(65 + pent[Math.floor(Math.random() * 5)] + (Math.random() < 0.3 ? 12 : 0)), b + k * bl / 4, 0.9, 0.03, 'sine');
      AU.next += bl; AU.bar++; } }
  function paSay(text) { const c = AU.ctx; cap.textContent = 'PA: ' + text; cap.style.opacity = '1'; clearTimeout(AU.capT); AU.capT = setTimeout(() => cap.style.opacity = '0', 6500); if (!c || c.state !== 'running') return; const t = c.currentTime;
    [[79, 0], [76, 0.42], [72, 0.84]].forEach(([n, dt]) => note(F(n), t + dt, 1.1, 0.09, 'sine'));
    // the voice: band-passed noise with a syllable envelope (distant, blown-out mall PA)
    const syl = Math.max(6, text.split(/\s+/).length * 1.4), dur = syl * 0.17, len = Math.ceil(c.sampleRate * dur), buf = c.createBuffer(1, len, c.sampleRate), d = buf.getChannelData(0); for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    const s = c.createBufferSource(); s.buffer = buf; const bp = c.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 900; bp.Q.value = 2.2; const bp2 = c.createBiquadFilter(); bp2.type = 'peaking'; bp2.frequency.value = 2200; bp2.gain.value = 8; const e = c.createGain(); e.gain.value = 0;
    const t0 = t + 1.5; for (let k = 0; k < syl; k++) { const a = t0 + k * 0.17; e.gain.setTargetAtTime(0.16 + Math.random() * 0.1, a, 0.02); e.gain.setTargetAtTime(0.02, a + 0.1, 0.03); bp.frequency.setValueAtTime(600 + Math.random() * 900, a); } e.gain.setTargetAtTime(0, t0 + dur, 0.05);
    s.connect(bp); bp.connect(bp2); bp2.connect(e); e.connect(AU.out); s.start(t0); s.stop(t0 + dur + 0.2); }

  function enter(m) { audio(); AU.ctx?.resume?.().catch(() => {}); AU.pa = 6 + Math.random() * 6; hookCensus(); window.__CENSUS?.force?.(); MS?.pop?.(`${m.spec.name.toUpperCase()} — ${m.agents.filter(a => !a.dead).length} of the dead inside`, '#ff9a70'); }
  function leave(m) { cap.style.opacity = '0'; window.__CENSUS?.force?.(); }
  let tt = 0;
  const update = (dt) => { const m = api.inside(); tt += dt;
    if (AU.ctx && AU.out) { AU.out.gain.setTargetAtTime(m ? 0.55 : 0, AU.ctx.currentTime, 0.4); if (m) muzak(); }
    if (!m) return; tickHorde(m, dt); guardSafe(m);
    if ((AU.pa -= dt) <= 0) { const L = m.spec.pa; AU.pa = 40 + Math.random() * 40; paSay(L[Math.floor(Math.random() * L.length)]); }
    const n = window.__DAY?.n ?? 0, day = 1 - Math.min(1, n * 1.4); for (const s of m.shafts) for (const p of s.children) p.material.opacity = 0.16 * day; skyM().color.setRGB(0.25 + 0.68 * day, 0.3 + 0.66 * day, 0.45 + 0.55 * day);
    if (m.water) { m.water.position.y = m.K.z(0.4) + Math.sin(tt * 2) * 0.01; m.water.material.color.setHSL(0.55, 0.35, 0.42 + Math.sin(tt * 3) * 0.03); } if (m.jet) m.jet.scale.y = 1 + Math.sin(tt * 9) * 0.06; };

  // ---------- quests (shared Missions system, '!' markers) ----------
  const ALIVE = () => (MS?.zombies || []).filter(z => !z.userData.dead);
  const near = (x, y, r) => Math.hypot(P.p.x - x, P.p.y - y) < r;
  const cash = (n, why) => { MS.S.cash = (MS.S.cash || 0) + n; MS.pop(`${n} caps — ${why}`, '#7ad86a'); };
  const reach = (title, x, y, r = 3, lines, on) => ({ title, lines, setup() { MS.checkpoint(x, y, r); }, update() { if (near(x, y, r)) { on?.(); return true; } } });
  const clear = (title, spots, lines) => ({ title, lines, setup(M, A) { A.armed = true; for (const [x, y] of spots) MS.spawnZombie(x, y, { aggro: 30, speed: 0.95 }); }, hud() { return `${title} (${spots.length - ALIVE().length}/${spots.length})`; }, update() { return ALIVE().length === 0; } });
  const quest = (m, d) => { if (!MS?.addDef) return; d.mapAt ??= m.spec.door ? [m.spec.door.x, m.spec.door.y] : null; const base = { type: 'stranger', faction: null, rep: {}, once: true, anyShot: true, par: 600, timeLimit: 1500, failScore: -99999 }; const q = { ...base, ...d }; MS.addDef(q); m.quests.push(q); };
  const voice = (k, name, pitch, wave = 'triangle', formant = 1000) => { VOICES[k] ||= { name, pitch, speed: 26, wave, vary: 0.14, formant, gain: 0.12 }; };

  // =====================================================================================================================
  // THE CENTRE (3510 8th St E) — one level, 2009: Centre West (ex-Circle Park, 1970) + Centre East (ex-Wildwood, 1977), linked
  // since 1995. Zellers (real: in the old Walmart space 2006-2012), Safeway (parody), Shoppers Drug Mart (parody), the 2007 food
  // court, Rainbow Cinemas (real, closed 2020) + Cineplex (parody) at the east end. Doors: Centre West north face (8th St lot) and
  // Centre East north face.
  // =====================================================================================================================
  const centre = mall({ id: 'mall_centre', name: 'The Centre', sub: '8TH ST E · MALL', size: [300, 92], seed: 29,
    door: { x: 4090.9, y: -213.4 }, out: { x: 4090.9, y: -210.2, yaw: Math.PI / 2 },
    alsoIn: [{ x: 4339.0, y: -280.4, label: 'The Centre — East', sub: 'MALL', spawn: [240, 84, -Math.PI / 2, 0] }],
    safe: [[150.3, 4.3, 165.7, 21.7], [5, 66, 20, 79.7]],
    horde: 300, noSpawn: [[88, 80, 16], [240, 80, 16]],
    walk: [[44, 36, 150, 52, 1.2], [150, 22, 190, 72, 1.0], [190, 39, 210, 49, 0.8], [210, 36, 270, 52, 1.2], [4, 12, 44, 66, 0.6], [270, 14, 298, 76, 0.5], [104, 54, 140, 86, 0.5]],
    pa: ["Attention Centre shoppers: the mall will be closing in fifteen minutes. Please make your final purchases.", "Would the owner of a blue Pontiac Sunfire, licence plate starting with five-two-four, please return to your vehicle. Your lights are on. ...Your doors are open.",
      "Security to the food court. ...Security to the food court, please.", "Club Z members earn double points at Zellers all weekend long!", "Rainbow Cinemas: tonight's seven-fifteen showing has been... has been cancelled.",
      "A reminder that skateboarding is not permitted in the mall. ...Ah, the hell with it.", "Please remain calm and proceed to the nearest exit. Do not approach the... do not approach anyone.", "Lost child at the customer service desk. If you are the parent of a little boy named Tyler... please hurry."],
    build(m, K, h) {
      const Hc = 6.2;
      // concourses + food court + link (skylit)
      h.hall(44, 36, 150, 52, Hc, { sky: true, skyW: 5, floor: terrazzo('#c9c5bb') }); h.hall(210, 36, 270, 52, Hc, { sky: true, skyW: 5, floor: terrazzo('#c6c2ba') });
      h.hall(190, 39, 210, 49, 4.6, { floor: terrazzo('#c4bcae') });
      // food court: floor around the pit, big skylight, pit steps
      const fm = terrazzo('#d8ccb4'); K.floor(150, 22, 190, 30, 0, fm, 4); K.floor(150, 58, 190, 72, 0, fm, 4); K.floor(150, 30, 158, 58, 0, fm, 4); K.floor(182, 30, 190, 58, 0, fm, 4); h.hall(150, 22, 190, 72, 8.4, { sky: true, skyW: 10, skyH: 2.4, noFloor: true, shaftStep: 7 }); h.pit(158, 30, 182, 58, 3);
      // walls: food court shell, link, concourse ends
      h.W(150, 52, 150, 72, 8.4); h.W(150, 36, 150, 52, 8.4 - Hc, null, { z0: Hc, c: false }); h.W(150, 72, 190, 72, 8.4); h.W(150, 22, 156, 22, 8.4); h.W(159.6, 22, 190, 22, 8.4); h.W(190, 22, 190, 39, 8.4); h.W(190, 49, 190, 72, 8.4); h.W(150, 36, 150, 22, 8.4);
      h.W(190, 39, 210, 39, 4.6); h.W(190, 49, 210, 49, 4.6); h.W(210, 36, 210, 39, Hc); h.W(210, 49, 210, 52, Hc); h.W(190, 39, 190, 49, 8.4, null, { z0: 4.6, c: false });
      // west concourse end = Zellers frontage; east end = the cinema
      // ZELLERS (real name: closed 2012) — west anchor
      h.W(4, 12, 4, 80, 6.0); h.W(4, 12, 44, 12, 6.0); h.W(4, 80, 44, 80, 6.0); h.W(44, 12, 44, 37.6, Hc); h.W(44, 50.4, 44, 80, Hc); h.W(44, 37.6, 44, 50.4, Hc - 4.4, null, { z0: 4.4, c: false });
      K.plane(44.18, 44, 5.1, 8, 1.5, signMat('Zellers', 'The lowest price is the law', '#c81e2a', '#ffffff'), Math.PI / 2);
      K.floor(4, 12, 44, 80, 0, vinyl('#dcd8cc'), 2); h.hall(4, 12, 44, 80, 4.4, { noFloor: true });
      for (let i = 0; i < 6; i++) for (let k = 0; k < 2; k++) { const u = 9 + i * 5.6, v = 20 + k * 22, L = 16; h.ledgeBox(u, v + L / 2, 1.2, L, 1.6, tint(0xd8d4cc), { ends: false }); for (const z of [0.4, 0.85, 1.3]) for (const sd of [-1, 1]) K.box(u + sd * 0.62, v + L / 2, z, 0.05, L - 0.3, 0.24, tint([0xc81e2a, 0xe8d8a8, 0x2a4a8a, 0xe8e0d0, 0x3a7a3a][(i + k + Math.round(z * 3)) % 5])); }
      for (const [u, v] of [[38, 18], [38, 30], [38, 58], [38, 70]]) { K.box(u, v, 0, 1.4, 2.6, 1.0, tint(0x6a5a4a), { c: 'solid', top: true }); window.__LOOTQ?.push({ kind: 'till', x: K.world(u, v)[0], y: K.world(u, v)[1], z: K.z(0), name: 'Zellers till' }); }
      for (const [u, v, k] of [[8, 16, 'm_sport'], [8, 30, 'm_hard'], [8, 46, 'm_kitchen'], [8, 60, 'm_cloth'], [24, 62, 'm_drug']]) window.__LOOTQ?.push({ kind: k, x: K.world(u, v)[0], y: K.world(u, v)[1], z: K.z(0), name: 'Zellers — ' + KINDS[k].name.toLowerCase() });
      // Zellers stockroom (safe pocket for Brenda): walls with a narrow door
      h.W(4, 66, 20, 66, 4.4, wallM('#b8b0a0')); h.W(20, 66, 20, 72, 4.4, wallM('#b8b0a0')); h.W(20, 74.4, 20, 80, 4.4, wallM('#b8b0a0')); K.plane(20.12, 75.6, 2.6, 1.4, 0.3, signMat('STAFF ONLY', '', '#2a2a2a', '#ffffff'), Math.PI / 2);
      for (let i = 0; i < 3; i++) K.box(7 + i * 4, 77, 0, 3, 1.2, 2.2, tint(0x8a6a3a), { c: 'solid' });
      // RAINBOW CINEMAS (real, closed 2020) + Cineplex (parody) — east anchor lobby
      h.W(298, 14, 298, 76, 7); h.W(270, 14, 298, 14, 7); h.W(270, 76, 298, 76, 7); h.W(270, 14, 270, 37.6, Hc); h.W(270, 50.4, 270, 76, Hc); h.W(270, 37.6, 270, 50.4, Hc - 4.6, null, { z0: 4.6, c: false });
      K.floor(270, 14, 298, 76, 0, carpet('#4a1a3a'), 2); h.hall(270, 14, 298, 76, 5.4, { noFloor: true, ceilM: tint(0x2a1a2a) });
      K.plane(269.82, 41, 5.2, 7, 1.3, signMat('RAINBOW CINEMAS', 'Cheap Night Tuesday', '#3a1a6a', '#ffd84a'), -Math.PI / 2); K.plane(269.82, 47.5, 5.2, 5.5, 1.0, signMat('CINEPLOX ODIUM', 'now showing', '#1a2a4a', '#e8e8e8'), -Math.PI / 2);
      h.ledgeBox(290, 44, 2.0, 14, 1.1, tint(0x8a2a2a), { ends: true }); K.box(292.5, 44, 1.6, 0.4, 12, 1.4, tint(0x3a1a1a)); for (let i = 0; i < 4; i++) K.box(291.6, 39 + i * 3.3, 1.1, 0.6, 0.6, 0.8, basic([0xf8e8a0, 0xd83a2a, 0x2a6ad8, 0xf8f8f0][i]));
      window.__LOOTQ?.push({ kind: 'cooler', x: K.world(288, 38)[0], y: K.world(288, 38)[1], z: K.z(0), name: 'Concession drink cooler' }); window.__LOOTQ?.push({ kind: 'till', x: K.world(289, 50)[0], y: K.world(289, 50)[1], z: K.z(0), name: 'Box office till' });
      for (let i = 0; i < 6; i++) { const v = 18 + i * 10; K.plane(297.85, v, 2.4, 1.4, 2.0, M('post' + i, () => new THREE.MeshBasicMaterial({ map: canvasTex(64, 96, (g, w, hh) => { g.fillStyle = ['#2a1a4a', '#4a1a1a', '#1a3a2a', '#3a3a1a', '#1a2a4a', '#4a2a1a'][i]; g.fillRect(0, 0, w, hh); g.fillStyle = '#f0e0b0'; g.font = 'bold 10px Questrial'; g.textAlign = 'center'; g.fillText(['STAR TREK', 'UP', 'DISTRICT 9', 'AVATAR', '2012', 'ZOMBIELAND'][i], w / 2, hh - 12); g.fillStyle = 'rgba(255,255,255,0.15)'; g.fillRect(8, 10, w - 16, hh - 36); }, false) })), -Math.PI / 2); }
      for (const v of [20, 68]) { K.box(282, v, 0, 6, 0.3, 3.2, tint(0x2a1a2a), { c: 'wall' }); K.plane(282, v + (v < 40 ? 0.16 : -0.16), 3.6, 3, 0.5, signMat(v < 40 ? 'THEATRES 1–4' : 'THEATRES 5–8', '', '#1a1a1a', '#ffd84a', 'th' + v), v < 40 ? 0 : Math.PI); }
      // storefront rows (2009; see NOTES.md for which names are verified)
      h.row([{ u0: 44, u1: 56, theme: 'cloth', name: 'Prairie Threads', sub: 'ladies & mens', bg: '#6a2a3a' }, { u0: 56, u1: 68, theme: 'toys', name: 'Toy Chest', sub: 'toys · games · hobby', bg: '#e09a1a' },
        { u0: 68, u1: 84, theme: 'sport', name: 'Puck Stop Sports', sub: 'hockey · skate · ball', bg: '#1a3a7a' }, { u0: 84, u1: 92, kind: 'vest', d: 38 },
        { u0: 92, u1: 104, theme: 'music', name: 'Spin Cycle Music', sub: 'CDs · DVDs · guitars', bg: '#4a1a6a' }, { u0: 104, u1: 140, d: 34, theme: 'grocery', name: 'SAFEWEIGH', sub: 'ingredients for life', bg: '#c81e1e', open: 12 },
        { u0: 140, u1: 150, theme: 'games', name: 'EB GAMEZ', sub: 'buy · sell · trade', bg: '#1a1a1a', fg: '#e8302a' }], 52, 1, Hc);
      h.row([{ u0: 44, u1: 60, theme: 'drug', name: 'SHOPPERS DRUG SMART', sub: 'pharmacy · post office', bg: '#c81e2a', open: 8 }, { u0: 60, u1: 72, theme: 'kitchen', name: 'Kitchen Korner', sub: 'cookware · gadgets', bg: '#2a6a5a' },
        { u0: 72, u1: 86, theme: 'hardware', name: '8th Street Hardware', sub: 'tools · paint · keys cut', bg: '#b8401a' }, { u0: 86, u1: 100, theme: 'dollar', name: 'Dollar Daze', sub: 'everything a dollar-ish', bg: '#1a8a3a' },
        { u0: 100, u1: 114, theme: 'cloth', name: 'Northern Denim', sub: 'jeans · jackets', bg: '#2a3a5a' }, { u0: 114, u1: 128, theme: 'toys', name: 'Cards & Party', sub: 'balloons · costumes', bg: '#c83a8a' }, { u0: 128, u1: 150, theme: 'sport', name: 'Sask Outfitters', sub: 'camping · fishing · hunting', bg: '#3a5a2a' }], 36, -1, Hc);
      h.row([{ u0: 210, u1: 224, theme: 'music', name: 'Long & McQuaid-ish', sub: 'band instruments', bg: '#1a1a3a' }, { u0: 224, u1: 236, theme: 'cloth', name: 'Suits & Ties', sub: 'formal rentals', bg: '#2a2a2a' },
        { u0: 236, u1: 244, kind: 'vest', d: 38 }, { u0: 244, u1: 258, theme: 'kitchen', name: 'The Gadget Shop', sub: 'kitchen · bath', bg: '#3a6a8a' }, { u0: 258, u1: 270, theme: 'games', name: 'Video Plus', sub: 'rentals · previously viewed', bg: '#1a3a1a', fg: '#e8d84a' }], 52, 1, Hc);
      h.row([{ u0: 210, u1: 226, theme: 'hardware', name: 'Key & Lock', sub: 'keys · shoe repair', bg: '#6a5a2a' }, { u0: 226, u1: 242, theme: 'dollar', name: 'Bargain Bin', sub: 'clearance', bg: '#c8a01a', fg: '#1a1a1a' },
        { u0: 242, u1: 256, theme: 'sport', name: 'Blades Pro Shop', sub: 'jerseys · sticks', bg: '#1a2a5a' }, { u0: 256, u1: 270, theme: 'toys', name: 'Hobby Haven', sub: 'models · RC · trains', bg: '#5a3a1a' }], 36, -1, Hc);
      // food court counters (north wall) + seating in the pit
      const FC = [['TOM HORTONS', 'always fresh', '#8a1a1a'], ['MUNCHU WOK', 'chinese food', '#c8401a'], ['TACO TIMID', 'mexi-fries', '#3a7a2a'], ['ORANGE JULIOUS', 'since 1926', '#e87a1a'], ['EDDO JAPAN', 'teriyaki', '#2a2a2a']];
      FC.forEach(([n, s, bg], i) => { const u0 = 150 + i * 8, oc = u0 + 4; h.W(u0, 72, u0, 64, 3.4); h.ledgeBox(oc, 64.6, 7.0, 1.0, 1.05, tint(0xc8c0b0), { ends: false }); K.box(oc, 64.6, 1.05, 7.0, 1.0, 0.05, tint(0xe8e4da));
        K.box(oc, 69, 0, 7.4, 1.0, 1.0, tint(0x9a9a9a), { c: 'solid' }); K.box(oc, 71.6, 1.4, 7.6, 0.2, 1.5, basic(0x2a2a2a)); K.plane(oc, 63.9, 3.9, 7.4, 1.38, signMat(n, s, bg, '#ffffff'), 0); K.box(oc, 64, 3.4, 8, 1.2, 0.14, tint(0x8a8478));
        window.__LOOTQ?.push({ kind: 'fridge', x: K.world(oc + 2.5, 69.8)[0], y: K.world(oc + 2.5, 69.8)[1], z: K.z(0), name: n + ' fridge' }); });
      h.W(190, 72, 190, 64, 3.4);
      // food court dressing: hanging FOOD COURT sign, colour bands, wall graphics, tree planters at the corners
      for (const [u, v, ry] of [[170, 30.6, Math.PI], [170, 57.4, 0]]) { K.box(u, v, 4.6, 10, 0.3, 1.6, tint(0x1a3a5a)); K.plane(u, v + (ry ? 0.16 : -0.16), 5.4, 9.6, 1.4, signMat('FOOD COURT', 'the centre · est. 2007', '#1a3a5a', '#ffd84a', 'fc'), ry); for (const du of [-4.5, 4.5]) K.box(u + du, v, 6.2, 0.04, 0.04, 2.2, tint(0x2a2a2a)); }
      for (const [u0, u1, v] of [[150, 190, 72], [159.6, 190, 22]]) { K.box((u0 + u1) / 2, v + (v > 40 ? -0.12 : 0.12), 3.6, u1 - u0, 0.04, 0.5, basic(0xe86a1a)); K.box((u0 + u1) / 2, v + (v > 40 ? -0.12 : 0.12), 4.15, u1 - u0, 0.04, 0.25, basic(0x2a8a7a)); }
      for (const v of [26, 68]) for (const su of [-1, 1]) { const u = su < 0 ? 150.15 : 189.85; K.plane(u, v, 5.6, 7, 2.2, M('fcart' + v + su, () => new THREE.MeshBasicMaterial({ map: canvasTex(256, 80, (g, w, hh) => { g.fillStyle = ['#e8a01a', '#2a8a7a', '#c83a3a', '#3a5aa8'][(v > 40 ? 2 : 0) + (su > 0 ? 1 : 0)]; g.fillRect(0, 0, w, hh); g.fillStyle = 'rgba(255,255,255,0.85)'; g.font = 'bold 30px Questrial'; g.textAlign = 'center'; g.fillText(['FRESH', 'TASTY', 'HOT', 'FAST'][(v > 40 ? 2 : 0) + (su > 0 ? 1 : 0)], w / 2, 52); }, false) })), su < 0 ? Math.PI / 2 : -Math.PI / 2); }
      for (const [u, v] of [[153, 25], [187, 25], [153, 61], [187, 61]]) { h.ledgeBox(u, v, 2.2, 2.2, 0.6, tint(0x8a7a62)); K.cyl(u, v, 0.6, 0.08, 2.6, tint(0x5a3a1a)); for (let k = 0; k < 6; k++) { const b = new THREE.Mesh(new THREE.SphereGeometry(0.7, 7, 5), tint(k % 2 ? 0x2a5a2a : 0x3a6a2a)); b.scale.y = 0.7; K.add(b, u + Math.cos(k) * 0.5, v + Math.sin(k) * 0.5, 2.9 + (k % 3) * 0.35); } }
      for (let i = 0; i < 4; i++) for (let k = 0; k < 4; k++) { const u = 162 + i * 5.3, v = 35 + k * 5.6, z = -0.6; K.cyl(u, v, z, 0.06, 0.72, tint(0x4a4a4c)); K.cyl(u, v, z + 0.72, 0.6, 0.04, tint(0xe8e2d4)); col.addCircle(...K.world(u, v), 0.6, { zTop: K.z(z + 0.76), kind: 'prop' }); m.chairs ??= []; m.chairs.push([u + 0.95, v, Math.PI], [u - 0.95, v, 0]); }
      for (const [a, b] of [[[158, 30], [166, 30]], [[174, 30], [182, 30]], [[158, 58], [166, 58]], [[174, 58], [182, 58]]]) h.railing(a[0], a[1] + (a[1] < 40 ? -0.1 : 0.1), b[0], b[1] + (b[1] < 40 ? -0.1 : 0.1));
      // SECURITY OFFICE (safe room): CCTV wall, desk, lockers, first aid, cots
      K.floor(150, 4, 166, 22, 0, vinyl('#b8bcc0'), 2); h.hall(150, 4, 166, 22, 3.0, { noFloor: true }); h.W(150, 4, 166, 4, 3.0, wallM('#a8aca8')); h.W(150, 4, 150, 22, 3.0, wallM('#a8aca8')); h.W(166, 4, 166, 22, 3.0, wallM('#a8aca8'));
      K.plane(157.8, 22.16, 2.75, 2.0, 0.38, signMat('MALL SECURITY', 'authorized personnel', '#1a2a4a', '#e8e8e8'), Math.PI);
      for (let i = 0; i < 3; i++) for (let k = 0; k < 2; k++) K.box(156 + i * 1.1, 4.25, 1.2 + k * 0.8, 1.0, 0.2, 0.72, M('cctv' + i + k, () => new THREE.MeshBasicMaterial({ map: canvasTex(64, 48, (g, w, hh) => { g.fillStyle = '#0a140a'; g.fillRect(0, 0, w, hh); noise(g, w, hh, 500, 0.25); g.fillStyle = 'rgba(160,220,160,0.5)'; g.font = '8px monospace'; g.fillText('CAM ' + (i * 2 + k + 1), 3, 9); for (let j = 0; j < 3; j++) { g.fillStyle = 'rgba(30,40,30,0.9)'; g.fillRect(10 + Math.random() * 40, 20 + Math.random() * 14, 4, 10); } }, false) })));
      K.box(157, 6.2, 0, 4.5, 1.2, 0.85, tint(0x5a5a5e), { c: 'solid', top: true }); window.__LOOTQ?.push({ kind: 'desk', x: K.world(157, 6.2)[0], y: K.world(157, 6.2)[1], z: K.z(0), name: 'Security desk' });
      for (let i = 0; i < 4; i++) K.box(150.5, 9 + i * 0.95, 0, 0.6, 0.9, 1.9, tint(0x6a7a8a), { c: 'solid' }); window.__LOOTQ?.push({ kind: 'locker', x: K.world(151, 10.4)[0], y: K.world(151, 10.4)[1], z: K.z(0), name: 'Security lockers' }); window.__LOOTQ?.push({ kind: 'cabinet', x: K.world(165.4, 8)[0], y: K.world(165.4, 8)[1], z: K.z(0), name: 'First aid cabinet' });
      K.box(165.6, 8, 1.1, 0.2, 0.7, 0.6, tint(0xe8e8e8)); K.box(165.5, 8, 1.3, 0.05, 0.2, 0.2, basic(0xc81e1e));
      for (let i = 0; i < 2; i++) { K.box(162 + i * 2.2, 16, 0, 0.9, 2.0, 0.42, tint(0x4a5a3a), { c: 'solid', top: true }); K.box(162 + i * 2.2, 16.7, 0.42, 0.7, 0.4, 0.1, tint(0xe8e4da)); }
      // concourse furniture: fountain, planters (bench seats), kiosks, liftable benches/trash cans
      h.fountain(66, 44, 3.2); h.planter(116, 44, 7, 1.6); h.planter(134, 44, 6, 1.6); h.planter(222, 44, 6, 1.6); h.planter(256, 44, 7, 1.6);
      h.kiosk(98, 44, 'SUNGLASS HUTCH', 'shades · watches', 0x1a1a1a); h.kiosk(48, 44, 'PRETZEL FAKER', 'hot · twisted', 0xc8801a, false); h.kiosk(238, 44, 'TELLUS MOBILITY', 'cell phones · pagers', 0x4a2a8a);
      m.junk = [['Trash Can', 80, 37.2], ['Trash Can', 128, 50.8], ['Trash Can', 230, 37.2], ['Park Bench', 106, 37.4, 0], ['Park Bench', 88, 50.6, Math.PI], ['Park Bench', 248, 50.6, Math.PI], ['Potted Plant', 59, 37.3], ['Potted Plant', 74, 50.7], ['Potted Plant', 146, 37.3], ['Potted Plant', 214, 50.7], ['Potted Plant', 266, 37.3],
        ['Folding Chair', 186, 26], ['Shopping Cart', 108, 50.5], ['Shopping Cart', 152, 50], ['Traffic Cone', 200, 44], ['Traffic Cone', 201.5, 45], ['Newspaper Box', 90, 74], ['Potted Plant', 186, 68], ['Potted Plant', 154, 26]];
      // exits: the two north vestibules (parking lot doors)
      return { spawn: [88, 84, -Math.PI / 2, 0], exits: [{ u: 88, v: 88.8, label: 'Parking lot', sub: 'TO 8TH ST E', noLeaf: true }, { u: 240, v: 88.8, label: 'Parking lot (east)', sub: 'TO 8TH ST E', noLeaf: true, to: { x: 4339.0, y: -277.4, yaw: Math.PI / 2 } }] };
    },
    after(m, K, h) {
      // grind lines (absolute z) + stocked junk + loose furniture (now that props can parent into the pocket)
      for (const pts of m.grinds) window.__addGrind?.('rail_abs', pts.map(([u, v, z]) => [...K.world(u, v), K.z(z)]));
      if (props?.place) { for (const [n, u, v, yaw] of m.stock || []) props.place(n, ...K.world(u, v), yaw); for (const [n, u, v, yaw] of m.junk || []) props.place(n, ...K.world(u, v), yaw ?? Math.random() * 6.28); for (const [u, v, yaw] of m.chairs || []) props.place('Folding Chair', ...K.world(u, v), yaw); }
      // survivors: Wendell (security, quest), Ray + Kendra (safe room), Brenda (Zellers stockroom, quest)
      voice('wendell', 'Wendell (mall security)', 118, 'sawtooth', 720); voice('brenda', 'Brenda (Zellers)', 220, 'triangle', 1100);
      const W0 = K.world(159, 9.5), B0 = K.world(12, 72), FCc = K.world(170, 44), SH = K.world(52, 28);
      h.npc({ coat: 0x5a6a7a, pants: 0x2a2e3a, hatc: 0x1a2a4a, hairc: 0x8a8278, backpack: false }, 162, 12, Math.PI, { line: ["Kendra was on the box office. She ran the whole way here in heels. Respect.", "Don't go out the food court side. Trust me."] });
      h.npc({ coat: 0x8a2a5a, hairc: 0x2a1a12, backpack: false }, 164.2, 14, Math.PI * 0.8, { line: ["Rainbow had a sold-out seven-fifteen. They're still in there. Theatre four.", "I tore their tickets. I keep thinking about that."] });
      quest(m, { id: 'mq_centre_sweep', giver: 'Wendell', title: 'Wendell — Food Court Sweep', start: W0, startZ: K.z(0), npcAt: [W0[0], W0[1], Math.PI / 2], look: { coat: 0x2a3a5a, pants: 0x1a1a22, hatc: 0x1a1a22, hairc: 0x6a6258 },
        briefing: [['wendell', "Easy. Easy! You're alive. Wendell Kozicki, Centre security, twenty-two years. They gave me a flashlight and a radio. Radio's dead."], ['wendell', "The food court's right outside this door. I've got people in here who need to eat, and the dead are sitting in the Munchu Wok line like it's lunch rush."],
          ['wendell', "Clear the court. Use whatever. The stores are full of it — pans, wrenches, those bloody mannequins."], ['player', "And you?"], ['wendell', "I'll watch the cameras. Cheer you on. Go."]],
        debrief: [['wendell', "Hah! On camera three you hit one with a ficus. I'm keeping that tape. Here — master keys money and my old wrench. Go see Brenda in the Zellers stockroom, she radioed before the batteries went."]],
        objectives: [clear('Clear the food court', Array.from({ length: 10 }, (_, i) => [FCc[0] + Math.cos(i * 0.63) * (6 + (i % 3) * 3), FCc[1] + Math.sin(i * 0.63) * (5 + (i % 2) * 4)]), [['wendell', "(through the window) Behind the Orange Julious! Behind it!"]]), reach('Back to Wendell in the security office', W0[0], W0[1] + 1.5, 2.5)],
        onComplete() { cash(250, "Wendell's master-key money"); MS.give('Pipe Wrench'); } });
      quest(m, { id: 'mq_centre_brenda', giver: 'Brenda', title: 'Brenda — Club Z Points', start: B0, startZ: K.z(0), npcAt: [B0[0], B0[1], 0], look: { coat: 0xc81e2a, pants: 0x2a2a2a, hairc: 0xc8a06a },
        briefing: [['brenda', "Oh thank God, a customer. Sorry. Habit. Brenda, Zellers, fourteen years, Club Z desk."], ['brenda', "My insulin's in my purse and my purse is in my car and my car is... no. But Shoppers across the hall has a pharmacy counter. Back of the store."],
          ['brenda', "Bring me whatever's behind the counter. I'll put it on my employee discount."], ['player', "It's a zombie apocalypse, Brenda."], ['brenda', "Fifteen percent is fifteen percent."]],
        debrief: [['brenda', "That's the one. You're an angel. Take this — Club Z points don't mean much now, but caps do. And the first aid kit, I have six."]],
        objectives: [reach('Get to the pharmacy counter at the back of Shoppers Drug Smart', SH[0], SH[1], 2.6, [['brenda', "(shouting) Past the cosmetics! Back wall!"]], () => MS.pop('Insulin pens — got them', '#7ad86a')), reach('Bring it back to Brenda in the Zellers stockroom', B0[0] + 1.5, B0[1], 2.5)],
        onComplete() { cash(180, "Brenda's 'employee discount'"); MS.give('First Aid Kit'); } });
    } });

  // QA hooks
  api.goto = (id, at) => { const m = malls.find(q => q.spec.id === id); if (m) INT.swapIn(m.def, at); };
  return { update, api };
}
