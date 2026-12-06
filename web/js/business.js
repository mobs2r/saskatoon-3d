// m73b OWNABLE BUSINESSES (HOOD "own, defend and manage", our canon). Five fronts on real 2009 lots, bought with bottle caps:
//  · Bridge Pop Stand — a Jones Soda kiosk on the 0.63 lot, 835 Broadway (stand name fictional; Jones Soda is the drink)
//  · West Side Pawn — the 20th St W storefront (malls.js facade, fictional name); becomes the fence for stolen goods in m73c
//  · Lydia's Pub — Broadway (closed: real name); Shawna sells after "Last Call" (sq_lastcall)
//  · Blockbuster — the east-side store (closed: real name); Devin sells after "Late Fees" (sq_latefees)
//  · Vlad's Bays — Vlad Norton's gas bar service bays (Vlad Norton's must be Friendly); m73e tuning gets an owner discount
// Each front: props + a clerk + (once owned) customers milling about, all through life.addNpc so they animate / flee / can die.
// Income accrues into a till every real second you play (offline catch-up capped at 2 h); E at the counter opens the panel:
// E collect · 1 Stock (+40 % income) · 2 Guard (a Lane Watch guard who shoots raiders) · 3 Shutters (bigger till) · Esc close.
// RAIDS: every 20–35 min an owned front gets hit by the dead (a radio-style rumour first). Within 150 m you defend it (kill the
// wave in 120 s, keep the clerk alive) — fail and the till is emptied and stock drops a level. Far away, guards roll for it.
import * as THREE from 'three';
import { V } from './world.js';
import { psxMaterial } from './psx.js';
import { makePerson } from './life.js';

const MM = new Map(); const pm = (c) => { let m = MM.get(c); if (!m) MM.set(c, m = psxMaterial({ tint: c })); return m; };
function canvasMat(w, h, draw) { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const T = new THREE.CanvasTexture(c); T.colorSpace = THREE.SRGBColorSpace; T.magFilter = THREE.NearestFilter; return new THREE.MeshBasicMaterial({ map: T }); }
const grime = (g, w, h, n = 400, a = 0.1) => { for (let i = 0; i < n; i++) { g.fillStyle = `rgba(${Math.random() < 0.6 ? '0,0,0' : '255,255,240'},${Math.random() * a})`; g.fillRect(Math.random() * w, Math.random() * h, 2, 2); } };
function boardMat(title, lines, bg, fg, band) {
  return canvasMat(256, 128, (g, w, h) => { g.fillStyle = bg; g.fillRect(0, 0, w, h); if (band) { g.fillStyle = band; g.fillRect(0, 0, w, 40); }
    g.fillStyle = band ? bg : fg; g.font = 'bold 28px Questrial, sans-serif'; g.textAlign = 'center'; g.fillText(title, w / 2, 30);
    g.fillStyle = fg; g.font = '18px Questrial, sans-serif'; lines.forEach((s, i) => g.fillText(s, w / 2, 66 + i * 24)); grime(g, w, h, 500, 0.08); });
}
const box = (grp, sx, sz, sy, m, x, z, y, ry = 0) => { const b = new THREE.Mesh(new THREE.BoxGeometry(sx, sz, sy), m); b.position.set(x, z, y); b.rotation.y = ry; grp.add(b); return b; };   // local: x along, z up, y out
const cyl = (grp, r, h, m, x, z, y) => { const c = new THREE.Mesh(new THREE.CylinderGeometry(r, r, h, 6), m); c.position.set(x, z, y); grp.add(c); return c; };
const JONES = [0x6ab83a, 0x3a7ad8, 0xe8862a, 0x6a1a2a, 0xe8d8a0, 0xd83a6a, 0x9a3ad8];
function sandwichBoard(grp, title, lines, x, y, bg = '#1a1a1a', fg = '#f0ead8') { const m = boardMat(title, lines, bg, fg); const a = box(grp, 0.62, 0.9, 0.03, m, x, 0.47, y + 0.16); a.rotation.x = -0.28; const b = box(grp, 0.62, 0.9, 0.03, m, x, 0.47, y - 0.16); b.rotation.x = 0.28; b.rotation.y = Math.PI; }

const KITS = {
  jones(g) {   // kiosk: counter, posts, striped awning, cooler, bottle rows, header board
    box(g, 2.0, 1.0, 0.8, pm(0x2a4a2a), 0, 0.5, 0); box(g, 2.1, 0.06, 0.9, pm(0xd8d0b8), 0, 1.03, 0);
    for (const x of [-1.0, 1.0]) for (const y of [-0.45, 0.6]) box(g, 0.07, 2.4, 0.07, pm(0x3a3a3a), x, 1.2, y);
    const aw = canvasMat(128, 32, (c, w, h) => { for (let i = 0; i < 8; i++) { c.fillStyle = i % 2 ? '#f0ead8' : '#2e7a3a'; c.fillRect(i * 16, 0, 16, h); } grime(c, w, h, 120, 0.1); });
    const awn = box(g, 2.3, 0.05, 1.4, aw, 0, 2.42, 0.25); awn.rotation.x = 0.18;
    box(g, 2.0, 0.42, 0.04, boardMat('BRIDGE POP STAND', ['Jones Soda · 3 caps'], '#f0ead8', '#1e3a22', '#2e7a3a'), 0, 2.12, 0.62);
    box(g, 0.7, 0.55, 0.5, pm(0xe8e8e0), -1.5, 0.28, 0.1); box(g, 0.72, 0.08, 0.52, pm(0x2a5aa8), -1.5, 0.6, 0.1);
    for (let r = 0; r < 2; r++) for (let i = 0; i < 9; i++) { const b = cyl(g, 0.035, 0.24, pm(JONES[(i + r * 3) % JONES.length]), -0.85 + i * 0.21, 1.18, 0.15 - r * 0.22); b.scale.y = 1; }
    for (let i = 0; i < 4; i++) box(g, 0.4, 0.3, 0.3, pm(0x6a5030), 1.35, 0.15 + i * 0.3 * (i < 2 ? 1 : 0), -0.2 + (i % 2) * 0.32);
  },
  pawn(g) {   // street table of goods + sandwich board, in front of the 20th St W pawn
    box(g, 1.8, 0.05, 0.8, pm(0xb8a890), 0, 0.76, 0); for (const x of [-0.8, 0.8]) for (const y of [-0.32, 0.32]) box(g, 0.04, 0.74, 0.04, pm(0x5a5a5a), x, 0.37, y);
    box(g, 0.5, 0.42, 0.42, pm(0x2a2a2a), -0.5, 1.0, 0); box(g, 0.4, 0.3, 0.02, pm(0x3a5a6a), -0.5, 1.02, 0.22);   // CRT
    box(g, 0.34, 0.08, 0.24, pm(0x1a1a1a), 0.15, 0.83, 0.05); box(g, 0.3, 0.06, 0.2, pm(0xc8c8c8), 0.55, 0.82, -0.1);   // VCR, Discman-ish
    const gt = box(g, 0.3, 1.0, 0.07, pm(0x8a3a1a), 0.98, 0.55, -0.1); gt.rotation.z = 0.2;   // guitar leaning
    sandwichBoard(g, 'WEST SIDE PAWN', ['we buy · we sell', 'paid in caps'], 1.6, 0.9, '#d8b020', '#1a1a1a');
  },
  lydia(g) {   // beer-crate bar + chalkboard
    for (let i = 0; i < 3; i++) for (let k = 0; k < 2; k++) box(g, 0.5, 0.3, 0.35, pm(k ? 0x2a5a2a : 0x7a2a1a), -0.55 + i * 0.55, 0.15 + k * 0.3, 0);
    box(g, 1.8, 0.05, 0.5, pm(0x5a3a20), 0, 0.63, 0); for (let i = 0; i < 5; i++) cyl(g, 0.03, 0.22, pm(0x3a6a2a), -0.6 + i * 0.3, 0.77, 0);
    sandwichBoard(g, "LYDIA'S", ['OPEN', 'under new mgmt'], 1.35, 0.7, '#1e2420', '#e8e4d8');
  },
  bb(g) {   // returns bin + VHS rack table
    box(g, 0.8, 1.1, 0.6, pm(0x1a3a8a), -1.1, 0.55, 0); box(g, 0.6, 0.12, 0.02, boardMat('RETURNS', [], '#f0c020', '#1a3a8a'), -1.1, 0.85, 0.31);
    box(g, 1.4, 0.05, 0.6, pm(0xd8d8d0), 0.4, 0.76, 0); for (const x of [-0.25, 1.05]) box(g, 0.04, 0.74, 0.5, pm(0x5a5a5a), x, 0.37, 0);
    for (let i = 0; i < 12; i++) box(g, 0.1, 0.19, 0.13, pm([0x1a3a8a, 0xf0c020, 0x8a1a1a, 0x1a1a1a][i % 4]), -0.15 + (i % 6) * 0.2, 0.88, -0.12 + Math.floor(i / 6) * 0.25);
    sandwichBoard(g, 'BLOCKBUSTER', ['2 nights · 4 caps', 'no late fees!'], 1.6, 0.8, '#1a3a8a', '#f0c020');
  },
  vlad(g) {   // tool chest, tyre stack, sign
    box(g, 0.8, 1.0, 0.5, pm(0xb02020), 0, 0.5, 0); for (let i = 0; i < 5; i++) box(g, 0.78, 0.02, 0.01, pm(0x2a2a2a), 0, 0.2 + i * 0.17, 0.26);
    for (let i = 0; i < 4; i++) { const t = new THREE.Mesh(new THREE.TorusGeometry(0.3, 0.11, 5, 10), pm(0x1a1a1a)); t.rotation.x = Math.PI / 2; t.position.set(1.0, 0.11 + i * 0.22, 0); g.add(t); }
    sandwichBoard(g, "VLAD'S BAYS", ['tune-ups · armour', 'tyres · paint'], -1.0, 0.7, '#f0ead8', '#8a1e1a');
  },
};

export function buildBusinesses(CL) {
  const { S: C, MS, P, life, scene, ground, caps, fmt } = CL; const SV = MS.S;
  const shop0 = { x: -1394.58, y: 1260.76 };   // malls.js SHOPS[0] "WEST SIDE PAWN" (20th St W)
  const DEFS = [
    { id: 'b_jones', name: 'Bridge Pop Stand', kit: 'jones', seed: [242.0, 211.0], price: 600, rate: 3, look: { coat: 0x2e7a3a, hatc: 0xf0ead8 } },
    { id: 'b_pawn', name: 'West Side Pawn', kit: 'pawn', seed: [shop0.x, shop0.y], price: 1500, rate: 5, look: { coat: 0x5a4a2a, hairc: 0x2a2a2a } },
    { id: 'b_lydia', name: "Lydia's Pub", kit: 'lydia', seed: [246.7, 462.6], price: 2400, rate: 6, needDone: 'sq_lastcall', needTxt: "Shawna sells after \"Last Call\"", look: { coat: 0x1a1a1a, hairc: 0x3a2214 } },
    { id: 'b_bb', name: 'Blockbuster', kit: 'bb', seed: [916.4, -24.6], price: 1200, rate: 4, needDone: 'sq_latefees', needTxt: 'Devin sells after "Late Fees"', look: { coat: 0x1a3a8a, hatc: 0xf0c020 } },
    { id: 'b_vlad', name: "Vlad's Bays", kit: 'vlad', seed: [253.0, -97.6], price: 4000, rate: 8, gate: { v_tom: 25 }, needTxt: "Vlad Norton's must be Friendly", look: { coat: 0x3a4a6a } },
  ];
  const now = () => Date.now();
  const st = (d) => C.biz[d.id];
  const gateOk = (d) => (!d.needDone || SV.done?.[d.needDone]) && Object.entries(d.gate || {}).every(([f, v]) => (SV.rep?.[f] || 0) >= v);
  const rateOf = (d) => d.rate * (1 + 0.4 * (st(d)?.stock || 0));
  const capOf = (d) => Math.round(d.rate * 60 * (1 + (st(d)?.shut || 0)));
  const COST = { stock: (d, l) => Math.round(d.price * 0.3 * (l + 1)), guard: (d, l) => 400 * (l + 1), shut: (d, l) => Math.round(d.price * 0.2 * (l + 1)) };
  const MAXL = { stock: 3, guard: 2, shut: 2 };
  const fronts = [];
  for (const d of DEFS) {
    try {
      const z0 = ground.at(d.seed[0], d.seed[1]);
      CL._snug = 3; const sp = CL.findSpot({ x: d.seed[0], y: d.seed[1], z: z0, sx: 2.4, sy: 1.0, pad: 0.25, step: 0.3, maxR: 6 }) || { x: d.seed[0], y: d.seed[1], yaw: 0, nx: 0, ny: 1 }; CL._snug = null;
      // local frame: along = wall direction, out = away from the wall
      const ox = sp.nx ?? 0, oy = sp.ny ?? 1, ax = -oy, ay = ox, z = ground.at(sp.x, sp.y);
      const g = new THREE.Group(); KITS[d.kit](g); g.position.copy(V(sp.x, sp.y, z)); g.rotation.y = Math.atan2(ox, -oy); scene.add(g); g.name = 'm73_' + d.id;   // local +z (out) -> game (ox, oy) (three z = -y); local +x -> game (ax, ay)
      CL.col?.addBox(sp.x, sp.y, 2.2, 0.9, Math.atan2(ay, ax), { zTop: z + 1.05, zBot: z - 0.3, kind: 'bench' });
      const at = (al, out) => [sp.x + ax * al + ox * out, sp.y + ay * al + oy * out];
      const F = { d, sp, z, ax, ay, ox, oy, at, g, npcs: [] };
      const face = Math.atan2(oy, ox);
      F.hireClerk = () => { const [kx, ky] = at(0, -0.95); F.clerk = life?.addNpc(makePerson({ backpack: false, ...d.look }), kx, ky, { role: 'civ', yaw: face, idle: true, wander: false, range: 1.5 });
        if (F.clerk) { F.clerk.userData.name = d.name + ' clerk'; F.clerk.userData.biz = d.id; } F.clerkDeadT = 0; };
      F.hireClerk();
      F.spawnLife = () => { if (F.lifeOn || !life) return; F.lifeOn = true; for (const [al, out, yaw] of [[0.4, 2.2, face + Math.PI + 0.3], [-0.6, 2.6, face + Math.PI - 0.4], [1.8, 3.4, face + Math.PI]]) { const [cx, cy] = at(al, out); const n = life.addNpc(makePerson({}), cx, cy, { role: 'civ', yaw, idle: true, wander: true, range: 3.5 }); n && F.npcs.push(n); } };
      F.spawnGuards = () => { const want = st(d)?.guard || 0; F.guards ??= []; while (life && F.guards.length < want) { const [gx, gy] = at(F.guards.length ? 2.8 : -3.0, 1.6); const n = life.addNpc(makePerson({ coat: 0x4e5434, hatc: 0x2a2a1a }), gx, gy, { role: 'guard', yaw: face, range: 10 }); n && F.guards.push(n); } };
      const [px, py] = at(0, 1.3); F.prompt = [px, py];
      CL.addAct({ x: px, y: py, z, r: 2.2, label: () => st(d)?.owned ? `E — manage ${d.name} (till ${fmt(st(d).till || 0)} caps)` : !gateOk(d) ? `${d.name} — ${d.needTxt}` : caps.can(d.price) ? `E — buy ${d.name} (${fmt(d.price)} caps)` : `${d.name} — ${fmt(d.price)} caps (you have ${fmt(caps.get())})`,
        do: () => st(d)?.owned ? openPanel(F) : buy(F) });
      fronts.push(F);
      if (st(d)?.owned) { F.spawnLife(); F.spawnGuards(); }
    } catch (er) { console.warn('business', d.id, er); }
  }
  function buy(F, force = false) { const d = F.d; if (!force) { if (!gateOk(d)) { CL.pop(d.needTxt, '#ff8060'); return false; } if (!caps.spend(d.price)) { CL.pop('Not enough caps', '#ff8060'); return false; } }
    C.biz[d.id] = { owned: true, stock: 0, guard: 0, shut: 0, till: 0, last: now(), nextRaid: now() + (20 + Math.random() * 15) * 60e3 }; CL.save(); F.spawnLife(); CL.pop(`BUSINESS BOUGHT — ${d.name}`, '#ffe2a0'); return true; }
  // ---- management panel ----
  const pan = document.createElement('div'); pan.style.cssText = 'position:fixed;left:50%;top:50%;transform:translate(-50%,-50%);z-index:45;font-family:Questrial,sans-serif;color:#ffe2a0;background:rgba(14,10,4,.9);border:1px solid #b08a3a;padding:16px 22px;min-width:360px;display:none;letter-spacing:1px';
  document.body.appendChild(pan); let cur = null;
  const row = (k, t, c) => `<div style="display:flex;justify-content:space-between;gap:18px;margin:4px 0"><span><b style="color:#fff">${k}</b> ${t}</span><span style="color:${c ? '#ffe2a0' : '#8a7a5a'}">${c}</span></div>`;
  function draw() { if (!cur) return; const d = cur.d, s = st(d); const up = (k, name) => s[k] >= MAXL[k] ? row(name.k, `${name.t} (max)`, '') : row(name.k, `${name.t} ${s[k]} → ${s[k] + 1}`, `${fmt(COST[k](d, s[k]))} caps`);
    pan.innerHTML = `<div style="font-size:22px;color:#fff;margin-bottom:2px">${d.name}</div><div style="font-size:13px;color:#b8a070;margin-bottom:10px">${fmt(rateOf(d) * 60)} caps / hour · till holds ${fmt(capOf(d))} · ${s.raid ? '<span style="color:#ff6040">UNDER ATTACK</span>' : 'quiet'}</div>`
      + row('E', `collect till`, `${fmt(s.till || 0)} caps`) + up('stock', { k: '1', t: 'Stock' }) + up('guard', { k: '2', t: 'Guards' }) + up('shut', { k: '3', t: 'Shutters' }) + row('Esc', 'close', ''); }
  function openPanel(F) { cur = F; CL.panelOpen = true; pan.style.display = 'block'; draw(); }
  function closePanel() { cur = null; CL.panelOpen = false; pan.style.display = 'none'; }
  function collect(F) { const s = st(F.d); const n = Math.floor(s.till || 0); if (n <= 0) { CL.pop('Till is empty'); return 0; } s.till -= n; caps.add(n); CL.pop(`+${fmt(n)} caps from ${F.d.name}`, '#ffe2a0'); return n; }
  function upgrade(F, k) { const d = F.d, s = st(d); if (s[k] >= MAXL[k]) return false; const c = COST[k](d, s[k]); if (!caps.spend(c)) { CL.pop('Not enough caps', '#ff8060'); return false; } s[k]++; CL.save(); if (k === 'guard') F.spawnGuards(); CL.pop(`${d.name}: ${k === 'shut' ? 'shutters' : k} level ${s[k]}`, '#ffe2a0'); return true; }
  addEventListener('keydown', (e) => { if (!cur) return; const k = e.code; if (!['KeyE', 'Digit1', 'Digit2', 'Digit3', 'Escape'].includes(k)) return; e.stopImmediatePropagation(); e.preventDefault(); if (e.repeat) return;
    if (k === 'Escape') { closePanel(); return; } if (k === 'KeyE') { collect(cur); closePanel(); return; } upgrade(cur, { Digit1: 'stock', Digit2: 'guard', Digit3: 'shut' }[k]); draw(); }, true);
  // ---- raids ----
  function startRaid(F) { const s = st(F.d); if (s.raid) return; const near = Math.hypot(P.p.x - F.sp.x, P.p.y - F.sp.y) < 150;
    if (!near || !life) { const ok = Math.random() < 0.35 + 0.3 * (s.guard || 0); if (ok) CL.pop(`RUMOUR: the dead hit ${F.d.name} — the guards held`, '#c8b080'); else { s.till = 0; s.stock = Math.max(0, (s.stock || 0) - 1); CL.pop(`RUMOUR: ${F.d.name} got overrun — till lost`, '#ff8060'); } s.nextRaid = now() + (20 + Math.random() * 15) * 60e3; CL.save(); return; }
    const n = 4 + Math.floor(Math.random() * 3) + (s.stock || 0); F.raiders = [];
    for (let i = 0; i < n; i++) { const a = Math.random() * Math.PI * 2, r = 22 + Math.random() * 8; const g = life.spawnAt(F.sp.x + Math.cos(a) * r, F.sp.y + Math.sin(a) * r); if (g) { Object.assign(g.userData, { aggro: 60, speed: 1.2 }); F.raiders.push(g); } }
    s.raid = { t0: now(), n }; CL.pop(`RAID! The dead are coming for ${F.d.name} — defend it`, '#ff6040'); }
  function endRaid(F, won) { const s = st(F.d); s.raid = null; s.nextRaid = now() + (20 + Math.random() * 15) * 60e3; F.raiders = null;
    if (won) { caps.add(40); SV.rep.civ = Math.min(100, (SV.rep.civ || 0) + 3); CL.pop(`${F.d.name} held — +40 caps, the street noticed`, '#ffe2a0'); }
    else { s.till = 0; s.stock = Math.max(0, (s.stock || 0) - 1); CL.pop(`${F.d.name} was overrun — till lost, stock down`, '#ff8060'); } CL.save(); }
  let acc = 0;
  function tick1() { const t = now();
    for (const F of fronts) { const s = st(F.d); if (!s?.owned) continue;
      const dtm = Math.min(120, Math.max(0, (t - (s.last || t)) / 60e3)); s.till = Math.min(capOf(F.d), (s.till || 0) + rateOf(F.d) * dtm); s.last = t;
      if (s.raid) { const alive = (F.raiders || []).filter(g => !g.userData.dead).length; if (!F.raiders) endRaid(F, true); else if (alive === 0) endRaid(F, true); else if (F.clerk?.userData?.dead || t - s.raid.t0 > 120e3) endRaid(F, false); }
      else if (t > (s.nextRaid || Infinity) && !MS.active) startRaid(F);
      if (!s.raid && F.clerk?.userData?.dead && (F.clerkDeadT = (F.clerkDeadT || 0) + 1) > 90) { F.hireClerk(); CL.pop(`${F.d.name} hired a new clerk`, '#c8b080'); } }
    if (cur) draw(); }
  // a save every ~30 s keeps tills honest across reloads
  let saveT = 0;
  return { fronts, DEFS, buy, collect, upgrade, startRaid, openPanel, closePanel, rateOf, capOf,
    update(dt) { acc += dt; saveT += dt; if (acc >= 1) { acc = 0; tick1(); } if (saveT > 30) { saveT = 0; CL.save(); } } };
}
