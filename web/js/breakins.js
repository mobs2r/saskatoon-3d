// m73c BREAK-INS + FENCING (HOOD's apartment break-ins, our canon). 24 real OSM houses (data/m73/breakins.json, tools/m73c_pick.py:
// Nutana, Buena Vista and across the core), each with its street door. Locked: E — pick the lock (a Bobby Pin, Fallout-style
// sweet spot; A/D move the pin, hold Space to turn, Esc out; a strained pin snaps) or C — force it with a Crowbar (instant, LOUD:
// +heat). Inside: one bungalow interior (pocket, interiors.js kit) re-dressed per house — wall paint, a resident sometimes home
// (they yell and run; the street remembers: -civ rep, +heat), and its own loot (containers.js, seeded per house: fridge,
// cabinets, desk, dresser, the entertainment unit and the jewellery box). Every door always plays doortrans in full.
// Valuables (2009: Wii, Xbox 360, iPod Classic, DVD player, digital camera, gold chain, rings, watches) are HOT: only West Side
// Pawn on 20th St W fences them — 45 % of value, 60 % once you own the pawn shop (m73b). No stamina anywhere.
import * as THREE from 'three';
import { V } from './world.js';
import { ITEMS } from './items.js';
import { KINDS } from './containers.js';
import { makePerson } from './life.js';

const HOT = {
  'Wii Console': { w: 2, h: 1, kg: 1.2, $: 180, desc: 'Nintendo Wii, still in its stand. Somebody\'s Christmas, 2008.' },
  'Xbox 360': { w: 2, h: 2, kg: 3.5, $: 200, desc: 'Xbox 360 Elite. Red-ring roulette.' },
  'iPod Classic': { w: 1, h: 1, kg: 0.15, $: 110, desc: '80 GB, engraved on the back. Not your name.' },
  'DVD Player': { w: 2, h: 1, kg: 2.2, $: 60, desc: 'Region-free, remote taped to the top.' },
  'Digital Camera': { w: 1, h: 1, kg: 0.3, $: 90, desc: '8-megapixel point-and-shoot. Last photo: a birthday cake.' },
  'Gold Chain': { w: 1, h: 1, kg: 0.05, $: 120, desc: '14k rope chain.' },
  'Wedding Ring': { w: 1, h: 1, kg: 0.01, $: 140, desc: 'Inscribed "S & D, 1994".' },
  'Wristwatch': { w: 1, h: 1, kg: 0.1, $: 95, desc: 'Steel diver\'s watch, still ticking.' },
  'Laptop': { w: 2, h: 2, kg: 2.6, $: 220, desc: 'A 2008 laptop with a sticker-covered lid.' },
};
const PAINT = [0xc8b89a, 0x9aa88a, 0xb8a0a0, 0xa0a8b8, 0xd0c8b0, 0x8a9aa0, 0xc0a880];

export async function buildBreakIns(CL) {
  const { S: C, MS, P, INT, life, scene, ground, caps, fmt } = CL; const SV = MS.S; SV.inv ??= {};
  for (const [n, it] of Object.entries(HOT)) ITEMS[n] ??= { ...it, cat: 'misc', hot: true };
  ITEMS['Bobby Pin'] ??= { w: 1, h: 1, kg: 0.01, $: 2, cat: 'misc', desc: 'Lockpick in a pinch. Snaps if you force it.' };
  KINDS.av ??= { name: 'Entertainment unit', r: 0.9, h: 1.0, items: [['Wii Console', 1], ['DVD Player', 2], ['Xbox 360', 0.7], ['iPod Classic', 1], ['Digital Camera', 1], ['Laptop', 0.5]], ammo: [], n: [1, 2] };
  KINDS.jewels ??= { name: 'Jewellery box', r: 0.6, h: 1.0, items: [['Gold Chain', 2], ['Wedding Ring', 1], ['Wristwatch', 1.5]], ammo: [], n: [1, 2], cash: 40 };
  for (const k of ['desk', 'dresser', 'cabinet']) if (KINDS[k] && !KINDS[k].items.some(i => i[0] === 'Bobby Pin')) KINDS[k].items.push(['Bobby Pin', 1.2]);
  C.bi ??= {}; if (!C.pins0) { C.pins0 = 1; SV.inv['Bobby Pin'] = (SV.inv['Bobby Pin'] || 0) + 5; }
  const HOUSES = await fetch('data/m73/breakins.json?v=' + (window.__BUILD || '')).then(r => r.json()).catch(() => []);
  if (!INT || !HOUSES.length) return null;
  // ---------- the bungalow template (11 × 8 m, 2.6 m ceilings) ----------
  const W = 11, D = 8, H = 2.6; let wallMat = null; const LOOTS = [];
  const def = INT.add({ doorType: 'wood', id: 'm73_house', name: 'HOUSE', sub: 'BREAK-IN', noStreet: true, size: [W + 2, D + 2], door: { x: 4300, y: -29990 }, out: { x: 0, y: 0, yaw: 0 },
    ceilZ: H,
    build(K, d) {
      const M = (c) => K.mat(c); wallMat = M(PAINT[0]);
      K.floor(0, 0, W, D, 0, M(0x8a6a48), 2); K.ceil(0, 0, W, D, H, M(0xe8e4dc));
      K.floor(6.2, 0.2, W - 0.2, 4.4, 0.005, M(0xc8c0a8), 1);   // kitchen lino
      K.wall(0, 0, 4.9, 0, H, wallMat); K.wall(6.1, 0, W, 0, H, wallMat); K.box(5.5, 0, 2.2, 1.2, 0.2, 0.4, wallMat, {});   // front wall with door gap at u 4.9..6.1
      K.wall(W, 0, W, D, H, wallMat); K.wall(W, D, 0, D, H, wallMat); K.wall(0, D, 0, 0, H, wallMat);
      // hall partition (v 4.6) with doorways to bedroom 1 (u 1.6..2.5), bath (u 5.4..6.1), bedroom 2 (u 8.4..9.3)
      K.wall(0, 4.6, 1.6, 4.6, H, wallMat, { t: 0.12 }); K.wall(2.5, 4.6, 5.4, 4.6, H, wallMat, { t: 0.12 }); K.wall(6.1, 4.6, 8.4, 4.6, H, wallMat, { t: 0.12 }); K.wall(9.3, 4.6, W, 4.6, H, wallMat, { t: 0.12 });
      K.wall(4.6, 4.6, 4.6, D, H, wallMat, { t: 0.12 }); K.wall(6.8, 4.6, 6.8, D, H, wallMat, { t: 0.12 });
      // living room: couch, coffee table, CRT on a stand (the entertainment unit), floor lamp, rug
      K.floor(1.0, 1.0, 4.2, 3.2, 0.01, M(0x7a3a2a), 1);
      K.box(2.6, 0.55, 0, 2.2, 0.85, 0.42, M(0x5a6a4a), { c: 'solid', top: true }); K.box(2.6, 0.2, 0.42, 2.2, 0.22, 0.45, M(0x4e5c40), { c: 'solid' });
      K.box(2.6, 1.9, 0, 1.1, 0.6, 0.4, M(0x6a4a30), { c: 'solid', top: true });
      K.box(2.6, 3.9, 0, 1.6, 0.5, 0.6, M(0x3a2a1e), { c: 'solid', top: true }); K.box(2.6, 3.95, 0.6, 0.75, 0.55, 0.6, M(0x1e1e22), {}); K.plane(2.6, 3.66, 0.92, 0.56, 0.42, M(0x3a5a6a), Math.PI);
      K.box(1.95, 3.85, 0.6, 0.35, 0.25, 0.08, M(0xe8e8e8), {});   // a white Wii on the stand
      LOOTS.push({ kind: 'av', u: 2.6, v: 3.9, z: 0, name: 'Entertainment unit' });
      K.cyl(0.5, 3.9, 0, 0.12, 1.6, M(0x2a2a2a), {}); K.cyl(0.5, 3.9, 1.6, 0.25, 0.3, M(0xe8d8b0), { r2: 0.15 });
      // kitchen: counters along the east wall, fridge, table + chairs
      K.box(W - 0.35, 2.2, 0, 0.6, 3.6, 0.9, M(0xd8d0c0), { c: 'solid', top: true }); K.box(W - 0.35, 2.2, 0.9, 0.62, 3.62, 0.04, M(0x6a6a62), {});
      K.box(W - 0.4, 0.6, 0, 0.7, 0.7, 1.75, M(0xf0f0ea), { c: 'solid' }); LOOTS.push({ kind: 'fridge', u: W - 0.4, v: 0.6, z: 0, name: 'Fridge' });
      LOOTS.push({ kind: 'cabinet', u: W - 0.35, v: 3.2, z: 0, name: 'Kitchen cabinets' });
      K.box(8.0, 2.4, 0.72, 1.2, 0.8, 0.04, M(0x8a6a48), { top: true }); for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) K.box(8.0 + a * 0.55, 2.4 + b * 0.35, 0, 0.05, 0.05, 0.72, M(0x5a4a3a), {}); K.box(7.9, 2.4, 0, 1.2, 0.8, 0.72, M(0x8a6a48), { c: 'solid' }).visible = false;
      for (const [a, b] of [[7.2, 2.4], [8.8, 2.4], [8.0, 1.7], [8.0, 3.1]]) K.box(a, b, 0, 0.42, 0.42, 0.45, M(0x6a5038), {});
      // bedroom 1 (u 0..4.6): bed, dresser + jewellery box
      K.box(1.4, 6.9, 0, 1.5, 2.0, 0.5, M(0xe8e4dc), { c: 'solid', top: true }); K.box(1.4, 6.9, 0.5, 1.5, 2.0, 0.06, M(0x2a4a7a), {}); K.box(1.4, 7.8, 0.5, 1.2, 0.35, 0.14, M(0xf0f0ea), {});
      K.box(3.8, 7.6, 0, 1.1, 0.5, 0.95, M(0x6a4a30), { c: 'solid', top: true }); K.box(3.8, 7.6, 0.95, 0.3, 0.2, 0.14, M(0x8a1e2a), {});
      LOOTS.push({ kind: 'dresser', u: 3.8, v: 7.6, z: 0, name: 'Dresser' }, { kind: 'jewels', u: 3.3, v: 7.6, z: 0, name: 'Jewellery box' });
      // bath (u 4.6..6.8): tub + sink cabinet
      K.box(5.7, 7.4, 0, 2.0, 0.8, 0.55, M(0xf0f0ea), { c: 'solid' }); K.box(5.2, 5.1, 0, 0.6, 0.45, 0.85, M(0xe8e4dc), { c: 'solid' }); LOOTS.push({ kind: 'cabinet', u: 5.2, v: 5.1, z: 0, name: 'Medicine cabinet' });
      // bedroom 2 (u 6.8..11): kid's bed, desk with a CRT monitor
      K.box(9.9, 7.0, 0, 1.0, 1.9, 0.45, M(0xe8e4dc), { c: 'solid', top: true }); K.box(9.9, 7.0, 0.45, 1.0, 1.9, 0.06, M(0x3a7a3a), {});
      K.box(7.6, 7.5, 0, 1.2, 0.6, 0.74, M(0x8a7a5a), { c: 'solid', top: true }); K.box(7.6, 7.6, 0.74, 0.45, 0.4, 0.38, M(0xd8d0c0), {});
      LOOTS.push({ kind: 'desk', u: 7.6, v: 7.5, z: 0, name: 'Desk' });
      for (const L of LOOTS) { const [x, y] = K.world(L.u, L.v); L.c = { kind: L.kind, x, y, z: K.z(L.z), name: L.name, id: 'bi:none:' + L.u + ':' + L.v }; (window.__LOOTQ ||= []).push(L.c); }
      return { spawn: [5.5, 1.0, Math.PI / 2], exits: [{ u: 5.5, v: 0.35, label: 'FRONT DOOR', sub: 'BACK OUTSIDE' }] };
    } });
  // lights (the PSX point-light slots, only while you're inside this house): the living-room floor lamp is always left on; ceiling
  // lights in the kitchen, hall and back bedroom are on only when someone's home — an empty house at night is dim, not black
  { const LI = [[0.5, 3.9, 1.8, 0xffd49a, 5.5, 1], [8.4, 2.4, 2.45, 0xfff0d0, 6.5, 0], [5.7, 6.2, 2.45, 0xffe8c0, 4.5, 0], [2.3, 6.3, 2.45, 0xffe0b0, 5.0, 0], [9.3, 6.3, 2.45, 0xffe0b0, 5.0, 0.35]];
    for (const [u, v, z, c, r, always] of LI) CL.DAY?.addLight?.({ pos: () => def.O ? V(def.O.x + u, def.O.y + v, def.O.h + z) : null, col: new THREE.Color(c).multiplyScalar(1.1), r,
      k: () => INT.inside !== def ? 0 : always === 1 ? 1 : (cur && C.bi[cur.id]?.home) ? 1 : always }); }
  // a resident (sometimes home): stands in the living room, yells, then bolts for the back of the house and is gone
  let resident = null;
  function dress(h) {
    const seed = h.id % 1000; wallMat.color?.setHex?.(PAINT[seed % PAINT.length]); if (wallMat.uniforms?.tint) wallMat.uniforms.tint.value.setHex(PAINT[seed % PAINT.length]);
    for (const L of LOOTS) L.c.id = `bi:${h.id}:${L.u}:${L.v}`;
    const [ox, oy] = h.n; def.out = { x: h.door[0] + ox * 0.9, y: h.door[1] + oy * 0.9, yaw: Math.atan2(oy, ox) };
    if (resident) { def.g.remove(resident); resident = null; }
    const st = C.bi[h.id]; if (!st.visited && (seed * 7919) % 100 < 28) { st.home = true; resident = makePerson({ backpack: false, coat: [0x8a2a22, 0x2a4a6a, 0x5a5a3a][seed % 3] }); resident.position.copy(V(def.O.x + 3.6, def.O.y + 2.2, def.O.h)); resident.rotation.y = Math.PI; def.g.add(resident); st.resT = 0; }
    st.visited = true; CL.save();
  }
  const stOf = (h) => (C.bi[h.id] ??= { open: false });
  // ---------- per-house doors (doortrans) + lock acts ----------
  for (const h of HOUSES) {
    const z = ground.at(h.door[0], h.door[1]);
    (window.__DOORQ ||= []).push({ x: h.door[0], y: h.door[1], z, name: 'House', title: 'BREAK-IN', type: 'wood', prompt: 'E — go inside', go: () => { dress(h); INT.swapIn(def, def.spawn); cur = h; }, when: () => stOf(h).open && !INT.inside });
    CL.addAct({ x: h.door[0], y: h.door[1], z, r: 1.7, when: () => !stOf(h).open && !INT.inside,
      label: () => { const n = SV.inv['Bobby Pin'] || 0; return `Locked house — E pick the lock (${n} Bobby Pin${n === 1 ? '' : 's'})${hasBar() ? ' · C force it with the crowbar (loud)' : ''}`; },
      keys: { KeyE: () => startPick(h), KeyC: () => { if (!hasBar()) { CL.pop('You need a Crowbar to force it', '#ff8060'); return; } force(h); } } });
  }
  let cur = null;
  const hasBar = () => Object.values(P.loadout || {}).includes('Crowbar') || (SV.wpn || []).some(w => w.n === 'Crowbar') || (SV.inv.Crowbar || 0) > 0;
  function unlock(h, loud) { const st = stOf(h); st.open = true; st.t = Date.now(); if (loud) { C.heat = Math.min(5, (C.heat || 0) + 0.7); CL.pop('CRACK — the door gives. Somebody heard that.', '#ff8060'); } else CL.pop('Click. The lock turns.', '#ffe2a0'); CL.save(); }
  function force(h) { unlock(h, true); }
  // ---------- lockpick minigame (Fallout bobby pin) ----------
  const cv = document.createElement('canvas'); cv.width = 360; cv.height = 300; cv.style.cssText = 'position:fixed;left:50%;top:48%;transform:translate(-50%,-50%);z-index:46;display:none;background:rgba(8,8,10,.86);border:1px solid #6a6a60';
  document.body.appendChild(cv); const g2 = cv.getContext('2d');
  const LP = { on: false, h: null, a: 90, sweet: 0, tol: 14, turn: 0, strain: 0, keys: new Set(), hold: null };
  function startPick(h) { if ((SV.inv['Bobby Pin'] || 0) <= 0) { CL.pop(hasBar() ? 'No Bobby Pins — C to force it with the crowbar' : 'No Bobby Pins (search desks, dressers, cabinets)', '#ff8060'); return; }
    const r = ((h.id * 2654435761) >>> 0) / 4294967296; Object.assign(LP, { on: true, h, a: 90, sweet: 15 + r * 150, tol: 9 + ((h.id >> 3) % 9), turn: 0, strain: 0, hold: [P.p.x, P.p.y] }); CL.panelOpen = true; cv.style.display = 'block'; }
  function stopPick() { LP.on = false; LP.keys.clear(); CL.panelOpen = false; cv.style.display = 'none'; }
  const LK = new Set(['KeyA', 'KeyD', 'ArrowLeft', 'ArrowRight', 'Space', 'KeyW', 'ArrowUp', 'Escape', 'KeyS', 'ArrowDown']);
  addEventListener('keydown', (e) => { if (!LP.on || !LK.has(e.code)) return; e.stopImmediatePropagation(); e.preventDefault(); if (e.code === 'Escape') { stopPick(); return; } LP.keys.add(e.code); }, true);
  addEventListener('keyup', (e) => { if (!LP.on || !LK.has(e.code)) return; e.stopImmediatePropagation(); LP.keys.delete(e.code); }, true);
  function pickTick(dt) {
    if (!LP.on) return; P.p.x = LP.hold[0]; P.p.y = LP.hold[1]; P.v = 0; const k = LP.keys;
    const turning = k.has('Space') || k.has('KeyW') || k.has('ArrowUp');
    if (!turning) { if (k.has('KeyA') || k.has('ArrowLeft')) LP.a = Math.min(180, LP.a + 70 * dt); if (k.has('KeyD') || k.has('ArrowRight')) LP.a = Math.max(0, LP.a - 70 * dt); }
    const off = Math.abs(LP.a - LP.sweet), lim = off <= LP.tol ? 90 : Math.max(0, 90 * (1 - (off - LP.tol) / 60));
    if (turning) { LP.turn = Math.min(lim, LP.turn + 120 * dt); if (LP.turn >= lim - 0.5 && lim < 90) LP.strain += dt * 1.3; } else { LP.turn = Math.max(0, LP.turn - 200 * dt); LP.strain = Math.max(0, LP.strain - dt * 0.5); }
    if (LP.turn >= 89.5) { const h = LP.h; stopPick(); unlock(h, false); return; }
    if (LP.strain >= 1) { SV.inv['Bobby Pin'] = Math.max(0, (SV.inv['Bobby Pin'] || 0) - 1); CL.pop(`*snap* — the pin broke (${SV.inv['Bobby Pin']} left)`, '#ff8060'); LP.strain = 0; LP.turn = 0; if (!SV.inv['Bobby Pin']) { stopPick(); return; } }
    // draw
    const g = g2; g.clearRect(0, 0, 360, 300); g.fillStyle = '#e8e4d8'; g.font = '16px Questrial, sans-serif'; g.textAlign = 'center'; g.fillText('PICK THE LOCK', 180, 24);
    g.font = '12px Questrial, sans-serif'; g.fillStyle = '#a8a498'; g.fillText('A / D move the pin · hold SPACE to turn · Esc', 180, 288); g.fillText(`Bobby Pins: ${SV.inv['Bobby Pin'] || 0}`, 180, 42);
    const cx = 180, cy = 165; g.save(); g.translate(cx, cy); g.fillStyle = '#7a6a3a'; g.beginPath(); g.arc(0, 0, 78, 0, 7); g.fill(); g.fillStyle = '#c8a850'; g.beginPath(); g.arc(0, 0, 64, 0, 7); g.fill();
    g.rotate(LP.turn * Math.PI / 180 + (LP.strain > 0 ? (Math.random() - 0.5) * 0.06 * LP.strain : 0)); g.fillStyle = '#3a3020'; g.fillRect(-6, -40, 12, 56); g.beginPath(); g.arc(0, -40, 12, 0, 7); g.fill(); g.restore();
    g.save(); g.translate(cx, cy); g.rotate(-(LP.a) * Math.PI / 180); g.strokeStyle = '#d8d8d0'; g.lineWidth = 3; g.beginPath(); g.moveTo(0, 0); g.lineTo(120, 0); g.lineTo(128, -6); g.stroke(); g.restore();
    g.strokeStyle = '#8a8a80'; g.lineWidth = 4; g.beginPath(); g.moveTo(cx - 10, cy + 6); g.lineTo(cx - 40, cy + 110); g.stroke();   // screwdriver
    if (LP.strain > 0.05) { g.fillStyle = `rgba(255,80,60,${Math.min(1, LP.strain)})`; g.fillRect(110, 250, 140 * LP.strain, 6); }
  }
  // ---------- resident + leaving ----------
  function insideTick(dt) {
    if (!cur || INT.inside !== def) { cur = null; return; } const st = stOf(cur);
    if (resident && st.home) { st.resT = (st.resT || 0) + dt;
      if (st.resT > 0.8 && !st.yelled) { st.yelled = true; CL.pop('RESIDENT: "Get OUT of my house! I\'m calling the army!"', '#ff8060'); }
      if (st.resT > 2.2) { resident.position.x += dt * 3.2; resident.rotation.y = Math.PI / 2; if (st.resT > 4.2) { def.g.remove(resident); resident = null; st.home = false; C.heat = Math.min(5, (C.heat || 0) + 1); SV.rep.civ = Math.max(-100, (SV.rep.civ || 0) - 2); CL.save(); } } }
  }
  // ---------- the fence (West Side Pawn) ----------
  const pawn = CL.biz?.fronts?.find(F => F.d.id === 'b_pawn');
  const hotList = () => Object.entries(SV.inv).filter(([n, k]) => k > 0 && ITEMS[n]?.hot);
  const cut = () => C.biz?.b_pawn?.owned ? 0.6 : 0.45;
  const quote = () => Math.floor(hotList().reduce((s, [n, k]) => s + ITEMS[n].$ * k, 0) * cut());
  function fence() { const L = hotList(); if (!L.length) { CL.pop('"Nothing hot on you, friend."', '#c8b080'); return 0; } const q = quote(); for (const [n] of L) delete SV.inv[n]; caps.add(q); C.fence.sold = (C.fence.sold || 0) + q; CL.save(); CL.pop(`Fenced ${L.reduce((s, [, k]) => s + k, 0)} hot items: +${fmt(q)} caps`, '#ffe2a0'); return q; }
  if (pawn) { const [fx, fy] = pawn.at(3.0, 1.4); CL.addAct({ x: fx, y: fy, z: pawn.z, r: 1.8, when: () => !INT.inside, label: () => hotList().length ? `E — fence hot goods (${hotList().reduce((s, [, k]) => s + k, 0)} items · ${fmt(quote())} caps)` : 'West Side Pawn — "Bring me something hot."', do: fence }); }
  return { HOUSES, def, LOOTS, LP, startPick, stopPick, unlock, fence, quote, hotList, dress, get cur() { return cur; },
    solve() { if (LP.on) { const h = LP.h; stopPick(); unlock(h, false); } },
    update(dt) { pickTick(dt); insideTick(dt); } };
}
