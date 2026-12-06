// m72 / m72b / t483u COLLATERALS: hitscan penetration. missions.js fire() hands the camera ray's creature hits to shot(); we walk the
// 2D collider grid (world.js Colliders: wall / building / fence / car ... segments with zTop) along the same ray, spend a per-gun
// "penetration power" on every surface and every body, and return only the creatures the bullet still reaches. Damage falls with the
// power left (f = left / start): f >= FMIN hurts / kills, below that is a stagger. Extras (2nd, 3rd... creature) are resolved here:
// zombies through the usual kill path, NPCs through life.attackNpc (rep + blood colours + faction anger unchanged, so friendlies
// can be hit). FX: entry + exit hole decals (pale splintered rim) + dust and debris chips on both sides of a wall, a short tracer,
// and one Questrial popup cleared on every shot. Shotguns fire 7 pellets (centre on the aim ray, tight cone; one batched collider query).
// Cheap: one shared ray (the missions Raycaster), grid cells sampled every 4 m, <= MAXEV events per pellet, pooled decals / puffs / chips.
import * as THREE from 'three';
import { initBlood, spray } from './blood.js';
import { reactHit } from './npc.js';
import { condDmg } from './weapons.js';

// penetration power per gun (drywall-equivalent units; a bullet needs power >= a surface's cost to get through it)
export const PEN = {
  '9mm Pistol': 1.4, 'Glock 17': 1.4, 'Beretta 92FS': 1.5, '.357 Revolver': 2.6, 'Desert Eagle .50': 3.6, 'Ruger 10/22': 1.2,
  'Hunting Rifle': 5.2, 'Remington 700': 6.0, 'Lee-Enfield No.4': 5.4, "Frost's Rifle": 8.0,
  'Pump Shotgun': 0.8, 'Mossberg 500': 0.8, 'Remington 870': 0.85, 'Coach Gun': 0.85, 'Sawn-Off': 0.7,   // m72b: each of 7 pellets carries this (very low)
  'MP5': 1.5, 'Uzi': 1.35, 'C7 Carbine': 4.6, 'Mini-14': 4.0, 'AK-47': 5.0, 'SKS': 4.8, 'C9 LMG': 4.8, 'Compound Bow': 1.8,
};
const PEN_CAL = { pistol: 1.4, revolver: 2.6, '50ae': 3.6, 22: 1.2, rifle: 5.2, 303: 5.4, frost: 8, shotgun: 0.8, smg: 1.4, ar: 4.6, 762: 5, arrow: 1.8 };
// surface cost + dust colour + hole colour. cost >= 50 = stops everything (thick concrete / brick / terrain)
export const MAT = {
  drywall: { c: 0.8, dust: 0xe0dccf, ring: 0xe6dfd2 }, wood: { c: 0.7, dust: 0xb08a58, ring: 0xddd0bc }, fence: { c: 0.55, dust: 0xb8a078, ring: 0xd8ccb4 },
  house: { c: 2.0, dust: 0xd6c9a8, ring: 0xe4d8c4 }, car: { c: 1.7, dust: 0xaab0b8, ring: 0xd8d4cc }, metal: { c: 2.0, dust: 0xa8aeb4, ring: 0xd4d0c8 },
  hedge: { c: 0.25, dust: 0x6a8a48, ring: 0xc8d4b0 }, tree: { c: 0.9, dust: 0x9a7a52, ring: 0xd4c4a8 },
  brick: { c: 99, dust: 0xb87258, ring: 0xd8c4b0 }, concrete: { c: 99, dust: 0xb4aca0, ring: 0xd4cec4 }, dirt: { c: 99, dust: 0x7a6a50, ring: 0xc8bca8 },
};
const BODY = 0.65, BOSS_BODY = 1.6, FMIN = 0.25, MAXEV = 10, STEP = 4, PELLETS = 7;
const HOSTILE_FAC = new Set(['clowns', 'marquee']);   // evil factions (masks / Omerta, clowns); everyone else is a survivor

function classify(o, gz) {
  const h = o.zTop - gz; if (h < 0.5) return null;
  switch (o.kind) {
    case 'building': return h <= 7.5 ? 'house' : 'concrete';
    case 'wall': return !isFinite(h) ? 'concrete' : h <= 3.2 ? 'brick' : h <= 7.5 ? 'house' : 'concrete';
    case 'interior': return 'drywall';
    case 'fence': return o.thin ? 'fence' : 'wood';
    case 'car': return 'car';
    case 'hedge': return 'hedge';
    case 'shed': case 'wood': case 'table': case 'bench': case 'box': case 'desk': case 'cabinet': case 'counter': case 'furniture': case 'till': return 'wood';
    case 'bin': case 'dumpster': case 'barrel': case 'bbq': case 'locker': case 'fridge': return 'metal';
    case 'jersey': case 'rock': return 'concrete';
    case 'tree': case 'trunk': return 'tree';
    default: return null;   // poles, posts, porches, steps, rails, ledges, hydrants: a bullet just passes them (as before)
  }
}

export function initCollateral(M) {
  if (window.__COLL) return window.__COLL;
  const scene = M.scene, ground = M.ground, col = M.col;
  // ---------- FX pools ----------
  const css = document.createElement('style');
  css.textContent = `.cpop{position:fixed;left:50%;bottom:16%;top:auto;transform:translateX(-50%);font:bold 28px Questrial,sans-serif;letter-spacing:.14em;text-shadow:2px 2px 0 #000,0 0 8px rgba(0,0,0,.8);z-index:24;pointer-events:none;white-space:nowrap;animation:cpop 2.4s forwards}
@keyframes cpop{0%{opacity:0;transform:translateX(-50%) scale(1.12)}10%{opacity:1;transform:translateX(-50%) scale(1)}72%{opacity:1}100%{opacity:0}}body.clean .cpop{display:none!important}
.mpop{top:12%!important;z-index:23}/* LAMESHOT / mission pops stay in the upper third, off the lower-centre COLLATERAL */`;
  document.head.appendChild(css);
  // hole: dark jagged torn metal/wood, thin light edge — readable on dark car panels without a white snowflake
  const holeTex = (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d');
    const ring = (scale, fill) => { g.fillStyle = fill; g.beginPath();
      for (let i = 0; i < 16; i++) { const a = i / 16 * 6.283 + Math.sin(i * 3.7) * 0.12, r = (10 + (i % 3) * 2.2 + Math.sin(i * 2.1) * 1.4) * scale;
        const x = 32 + Math.cos(a) * r, y = 32 + Math.sin(a) * r; i ? g.lineTo(x, y) : g.moveTo(x, y); }
      g.closePath(); g.fill(); };
    ring(1.28, 'rgba(210,200,186,0.92)');   // thin light torn edge
    ring(1.12, 'rgba(52,42,34,0.96)');      // dark jagged lip
    ring(1.00, 'rgba(10,8,7,0.98)');        // hole
    const t = new THREE.CanvasTexture(c); t.magFilter = THREE.NearestFilter; return t; })();
  const puffTex = (() => { const c = document.createElement('canvas'); c.width = c.height = 16; const g = c.getContext('2d'); const rg = g.createRadialGradient(8, 8, 0, 8, 8, 8); rg.addColorStop(0, 'rgba(255,255,255,.95)'); rg.addColorStop(0.55, 'rgba(255,255,255,.55)'); rg.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = rg; g.fillRect(0, 0, 16, 16);
    const t = new THREE.CanvasTexture(c); t.magFilter = THREE.NearestFilter; t.minFilter = THREE.NearestFilter; return t; })();
  const grp = new THREE.Group(); grp.name = 'collateral'; scene.add(grp);
  const NDEC = 48, NPUF = 28, NCH = 40, decals = [], puffs = [], chips = []; let di = 0, pi = 0, ci = 0;
  const pg = new THREE.PlaneGeometry(1, 1), cg = new THREE.BoxGeometry(1, 1, 0.2);
  for (let i = 0; i < NDEC; i++) { const m = new THREE.Mesh(pg, new THREE.MeshBasicMaterial({ map: holeTex, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4, side: THREE.DoubleSide })); m.visible = false; m.renderOrder = 6; m.frustumCulled = false; grp.add(m); decals.push(m); }
  for (let i = 0; i < NPUF; i++) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: puffTex, transparent: true, depthWrite: false, opacity: 0 })); s.visible = false; s.userData.age = 9; grp.add(s); puffs.push(s); }
  for (let i = 0; i < NCH; i++) { const m = new THREE.Mesh(cg, new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false })); m.visible = false; m.userData.age = 9; m.frustumCulled = false; m.renderOrder = 7; grp.add(m); chips.push(m); }
  // tracers: a thin warm streak muzzle -> end of the bullet's path, ~0.16 s, so wallbangs / pass-throughs read on camera
  const NTR = 12, tracers = []; let ti = 0; const bg = new THREE.BoxGeometry(1, 1, 1);
  for (let i = 0; i < NTR; i++) { const m = new THREE.Mesh(bg, new THREE.MeshBasicMaterial({ color: 0xffe6a0, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, fog: false })); m.visible = false; m.frustumCulled = false; m.renderOrder = 7; m.userData.age = 9; grp.add(m); tracers.push(m); }
  function tracer(sx, sy, sz, ex, ey, ez, life = 0.16, thick = 0.028) { const m = tracers[ti = (ti + 1) % NTR], a = new THREE.Vector3(sx, sz, -sy), b = new THREE.Vector3(ex, ez, -ey), L = a.distanceTo(b); if (L < 1) return;
    m.position.copy(a).lerp(b, 0.5); m.lookAt(b); m.scale.set(thick, thick, L); m.userData.age = 0; m.userData.life = life; m.material.opacity = 0.85; m.visible = true; }
  (window.__TICKS ||= []).push((dt) => { for (const m of tracers) { if (!m.visible) continue; m.userData.age += dt; const k = m.userData.age / (m.userData.life || 0.16); if (k >= 1) { m.visible = false; continue; } m.material.opacity = 0.85 * (1 - k); } });
  function decal(x, y, z, nx, ny, size, color, a = 0.95) {   // texture is a dark torn hole with a thin light edge
    const m = decals[di = (di + 1) % NDEC]; m.material.color.setHex(color); m.material.opacity = a; m.position.set(x + nx * 0.025, z, -(y + ny * 0.025));
    m.lookAt(m.position.x + nx, z, m.position.z - ny); m.rotateZ(Math.random() * 6.283); m.scale.setScalar(size); m.visible = true; }
  function puff(x, y, z, color, size = 0.7, n = 3, vx = 0, vy = 0) {
    for (let k = 0; k < n; k++) { const s = puffs[pi = (pi + 1) % NPUF], u = s.userData; s.material.color.setHex(color); s.position.set(x + (Math.random() - 0.5) * 0.25, z + (Math.random() - 0.5) * 0.25, -(y + (Math.random() - 0.5) * 0.25));
      u.age = 0; u.life = 0.55 + Math.random() * 0.35; u.s0 = size * (0.45 + Math.random() * 0.3); u.s1 = size * (1.1 + Math.random() * 0.5); u.v = [vx * (0.6 + Math.random() * 0.8) + (Math.random() - 0.5) * 0.5, 0.35 + Math.random() * 0.45, -(vy * (0.6 + Math.random() * 0.8)) + (Math.random() - 0.5) * 0.5]; s.scale.setScalar(u.s0); s.material.opacity = 0.75; s.visible = true; } }
  function debris(x, y, z, color, nx, ny, n = 5) {
    for (let k = 0; k < n; k++) { const m = chips[ci = (ci + 1) % NCH], u = m.userData, s = 0.03 + Math.random() * 0.05;
      m.material.color.setHex(color); m.material.opacity = 1; m.position.set(x + (Math.random() - 0.5) * 0.12, z + (Math.random() - 0.5) * 0.12, -(y + (Math.random() - 0.5) * 0.12));
      m.scale.set(s, s * (0.4 + Math.random() * 0.8), s * 0.35); m.rotation.set(Math.random() * 6, Math.random() * 6, Math.random() * 6);
      u.age = 0; u.life = 0.45 + Math.random() * 0.4; u.v = [nx * (1.2 + Math.random()) + (Math.random() - 0.5) * 1.4, 1.1 + Math.random() * 1.6, -(ny * (1.2 + Math.random()) + (Math.random() - 0.5) * 1.4)]; u.spin = [(Math.random() - 0.5) * 8, (Math.random() - 0.5) * 8, (Math.random() - 0.5) * 8]; m.visible = true; } }
  (window.__TICKS ||= []).push((dt) => {
    for (const s of puffs) { const u = s.userData; if (!s.visible) continue; u.age += dt; const k = u.age / u.life; if (k >= 1) { s.visible = false; s.material.opacity = 0; continue; }
      s.position.x += u.v[0] * dt; s.position.y += u.v[1] * dt; s.position.z += u.v[2] * dt; s.scale.setScalar(u.s0 + (u.s1 - u.s0) * k); s.material.opacity = 0.75 * (1 - k) * (1 - k * 0.3); }
    for (const m of chips) { const u = m.userData; if (!m.visible) continue; u.age += dt; const k = u.age / u.life; if (k >= 1) { m.visible = false; m.material.opacity = 0; continue; }
      u.v[1] -= 9 * dt; m.position.x += u.v[0] * dt; m.position.y += u.v[1] * dt; m.position.z += u.v[2] * dt; m.rotation.x += u.spin[0] * dt; m.rotation.y += u.spin[1] * dt; m.rotation.z += u.spin[2] * dt; m.material.opacity = k > 0.6 ? 1 - (k - 0.6) / 0.4 : 1; } });
  let popEl = null, popT = 0;
  function clearPop() { if (popT) { clearTimeout(popT); popT = 0; } if (popEl) { popEl.remove(); popEl = null; } document.querySelectorAll('.cpop').forEach(e => e.remove()); }
  function popup(text, color) {   // one at a time: drop any leftover WALLBANG / COLLATERAL before showing the new one
    clearPop();
    const e = document.createElement('div'); e.className = 'cpop'; e.style.color = color; e.textContent = text; document.body.appendChild(e); popEl = e;
    popT = setTimeout(() => { if (popEl === e) { e.remove(); popEl = null; } popT = 0; }, 2500); }

  // ---------- the trace ----------
  const seen = new Set(), EVT = [];
  const API = { PEN, MAT, last: null, stats: { shots: 0, ms: 0, maxMs: 0 }, popup, decal, puff, tracer };
  const penOf = (name, Wi) => PEN[name] ?? PEN_CAL[Wi?.cal] ?? PEN_CAL[Wi?.key] ?? (name ? 1.2 : 1.2);
  const creatureOf = (h) => { const u = h.object.userData; return u.zombie || u.npc || null; };
  const isShotgun = (Wi) => (Wi?.cal === 'shotgun') || (Wi?.key === 'shotgun');

  // merge popups across the 7 shotgun pellets (and never leave a stale one up)
  let acc = null;
  function accAdd(fin) { if (!acc || !fin) return; acc.n += fin.n || 0; acc.kills += fin.kills || 0; acc.wall = acc.wall || !!fin.wall; acc.innocents += fin.innocents || 0; acc.pts += fin.pts || 0; }
  function accShow(M2, P) {
    if (!acc || !acc.n) { acc = null; return; }
    const n = acc.n, wall = acc.wall, innocents = acc.innocents, kills = acc.kills;
    let text, color;
    if (innocents) { text = n > 1 ? 'COLLATERAL DAMAGE' : (wall ? 'WALLBANG — SURVIVOR HIT' : null); color = '#ff6a5a'; }
    else if (wall && n > 1) { text = `WALLBANG · COLLATERAL ×${n}`; color = '#ffd23a'; }
    else if (wall) { text = 'WALLBANG'; color = '#ffd23a'; }
    else if (n > 1) { text = `COLLATERAL ×${n}`; color = '#ff9a3a'; }
    if (text) popup(text, color);
    if (acc.pts) { if (M2.active) M2.active.score += acc.pts; else P.score += acc.pts; }
    API.lastFinish = { n, kills, wall, innocents, pts: acc.pts, text: text || null };
    window.dispatchEvent(new CustomEvent('exhibit-collateral', { detail: API.lastFinish }));
    acc = null;
  }

  const coneOf = (name) => /sawn/i.test(name) ? 0.026 : /coach/i.test(name) ? 0.018 : 0.011;
  function gatherItems(ox, oy, ux, uy, u0, u1, pad) {
    const got = new Set(), items = [], px = -uy, py = ux;
    for (const off of [0, pad, -pad]) for (let u = u0; u <= u1 + STEP; u += STEP)
      for (const it of col.query(ox + ux * Math.min(u, u1) + px * off, oy + uy * Math.min(u, u1) + py * off))
        if (!got.has(it)) { got.add(it); items.push(it); }
    return items;
  }
  function cheapBodies(ox, oy, oz, dx, dy, dz, range, targets, npcs) {
    const hits = [], hl = Math.hypot(dx, dy, dz) || 1, ux = dx / hl, uy = dy / hl, uz = dz / hl;
    const add = (c, kind) => {
      const u = c.userData, x = u.x ?? c.position.x, y = u.y ?? -c.position.z, z = (c.position.y || 0) + 1.15;
      const t = (x - ox) * ux + (y - oy) * uy + (z - oz) * uz; if (t < 0.25 || t > range) return;
      if (Math.hypot(x - (ox + ux * t), y - (oy + uy * t), z - (oz + uz * t)) < 0.48)
        hits.push({ distance: t, object: { userData: kind === 'z' ? { zombie: c } : { npc: c } } });
    };
    for (const c of targets) add(c, 'z'); for (const c of npcs) add(c, 'n'); return hits;
  }
  API.shot = function (M2, hits, Wi, cnd) {
    try {
      clearPop();   // every shot, even a miss, drops a leftover WALLBANG
      const t00 = performance.now();
      if (!isShotgun(Wi)) { const r = trace(M2, hits, Wi, cnd, { quiet: false }); API.stats.shots++; const ms = performance.now() - t00; API.stats.ms += ms; API.stats.maxMs = Math.max(API.stats.maxMs, ms); return r; }
      acc = { n: 0, kills: 0, wall: false, innocents: 0, pts: 0 };
      const L = M2.life, P = M2.player, sw = window.__CRIP?.sway || [0, 0], name = P.weapon() || '', cone = coneOf(name);
      const targets = [...M2.zombies, ...(L ? L.zombies : []), ...(window.__GATORS || [])].filter(z => !z.userData.dead);
      const npcs = L ? L.npcs.filter(n => !n.userData.dead) : [];
      // centre pellet follows the aim ray (cripple sway only — no bloom, no extra cone)
      M2.ray.setFromCamera(new THREE.Vector2(sw[0], sw[1]), M2.camera); M2.ray.far = 40;
      const centreHits = M2.tagHits(M2.ray.intersectObjects([...targets, ...npcs], true), targets, npcs);
      const rayo = M2.ray.ray, o = rayo.origin, d = rayo.direction, hl = Math.hypot(d.x, -d.z) || 1;
      const ox = o.x, oy = -o.z, ux = d.x / hl, uy = (-d.z) / hl, range = M2.ray.far;
      const t0 = Math.max(0, (P.p.x - ox) * d.x + (P.p.y - oy) * (-d.z) + (P.z + 1 - o.y) * d.y);
      const items = col ? gatherItems(ox, oy, ux, uy, t0 * hl, range * hl, Math.max(1.6, cone * 80)) : null;
      const first = trace(M2, centreHits, Wi, cnd, { quiet: true, pellet: true, items }); API.lastPellets = PELLETS;
      for (let i = 1; i < PELLETS; i++) {
        const a = (i - 1) / (PELLETS - 1) * 6.283, r = cone * (0.55 + Math.random() * 0.45);
        M2.ray.setFromCamera(new THREE.Vector2(sw[0] + Math.cos(a) * r, sw[1] + Math.sin(a) * r), M2.camera); M2.ray.far = 40;
        const ro = M2.ray.ray, h = cheapBodies(ro.origin.x, -ro.origin.z, ro.origin.y, ro.direction.x, -ro.direction.z, ro.direction.y, 40, targets, npcs);
        trace(M2, h, Wi, cnd, { quiet: true, extrasOnly: true, pellet: true, items, dmgMul: 0.55 });
      }
      queueMicrotask(() => { try { accShow(M2, P); } catch (e) { console.warn('collateral.acc', e); } });
      const ms = performance.now() - t00; API.stats.shots++; API.stats.ms += ms; API.stats.maxMs = Math.max(API.stats.maxMs, ms); API.lastMs = +ms.toFixed(2);
      return first;
    } catch (e) { console.warn('collateral', e); acc = null; return null; }
  };
  function trace(M2, hits, Wi, cnd, opt = {}) {
    const t00 = performance.now(), P = M2.player, rayo = M2.ray.ray, o = rayo.origin, d = rayo.direction, range = M2.ray.far, name = P.weapon() || '';
    const P0 = penOf(name, Wi);
    const ox = o.x, oy = -o.z, oz = o.y, dx = d.x, dy = -d.z, dz = d.y, hl = Math.hypot(dx, dy);
    const t0 = Math.max(0, Math.min(range * 0.5, (P.p.x - ox) * dx + (P.p.y - oy) * dy + (P.z + 1 - oz) * dz));
    EVT.length = 0; seen.clear();
    const hitOf = new Map(); for (const h of hits) { const c = creatureOf(h); if (c && !hitOf.has(c) && h.distance <= range) hitOf.set(c, h); }
    for (const [c, h] of hitOf) EVT.push({ type: 'e', t: h.distance, c, h, boss: c.userData.bossHp > 1 });
    if (hl > 1e-3 && col) {
      const ux = dx / hl, uy = dy / hl, u0 = t0 * hl, u1 = range * hl;
      const gz0 = ground.at(ox + ux * u0, oy + uy * u0);
      const list = opt.items || (() => { const a = []; for (let u = u0; u <= u1 + STEP; u += STEP) for (const it of col.query(ox + ux * Math.min(u, u1), oy + uy * Math.min(u, u1))) if (!seen.has(it)) { seen.add(it); a.push(it); } return a; })();
      for (const it of list) {
        if (opt.items) { if (seen.has(it)) continue; seen.add(it); }
        let uc, nx = 0, ny = 0, thick = 0;
        if (it.t === 0) {
          const ex = it.bx - it.ax, ey = it.by - it.ay, den = ux * ey - uy * ex; if (Math.abs(den) < 1e-9) continue;
          uc = ((it.ax - ox) * ey - (it.ay - oy) * ex) / den; const s = ((it.ax - ox) * uy - (it.ay - oy) * ux) / den; if (s < 0 || s > 1) continue;
          const L = Math.hypot(ex, ey) || 1; nx = -ey / L; ny = ex / L; if (nx * ux + ny * uy > 0) { nx = -nx; ny = -ny; }
        } else { if (it.kind !== 'tree' && it.kind !== 'trunk') continue;
          const fx = ox - it.x, fy = oy - it.y, b = fx * ux + fy * uy, c = fx * fx + fy * fy - it.r * it.r, disc = b * b - c; if (disc < 0) continue;
          const sq = Math.sqrt(disc); uc = -b; thick = 2 * sq; if (-b + sq < u0) continue; nx = -ux; ny = -uy; }
        if (uc < u0 || uc > u1) continue;
        const t = uc / hl, zr = oz + dz * t, x = ox + ux * uc, y = oy + uy * uc, gz = ground.at(x, y);
        if (zr > it.zTop || zr < (it.zBot ?? -Infinity) || zr < gz - 0.3) continue;
        const mat = classify(it, gz); if (!mat) continue;
        let cost = MAT[mat].c; if (it.t === 1) cost = MAT.tree.c + Math.min(thick, 1.2) * 2.5;
        EVT.push({ type: 's', t, mat, cost, x, y, z: zr, nx, ny, kind: it.kind });
      }
      if (P.z > gz0 - 0.4) for (let tt = t0 + 1.5; tt <= range; tt += 1.5) { const x = ox + ux * tt * hl, y = oy + uy * tt * hl, zr = oz + dz * tt, g = ground.at(x, y); if (zr < g - 0.05) { EVT.push({ type: 's', t: tt, mat: 'dirt', cost: 99, x, y, z: Math.max(zr, g), nx: -ux, ny: -uy, kind: 'terrain' }); break; } }
    }
    EVT.sort((a, b) => a.t - b.t);
    let pw = P0, stop = null; const surfs = [], enemies = []; let n = 0;
    for (let i = 0; i < EVT.length && n < MAXEV; i++) { const ev = EVT[i];
      if (ev.type === 's') { const l = surfs[surfs.length - 1]; if (l && l.mat === ev.mat && ev.t - l.t < 0.1) continue; n++;
        if (pw < ev.cost) { stop = ev; break; } pw -= ev.cost; ev.pw = pw; surfs.push(ev); }
      else { n++; ev.f = pw / P0; ev.behind = surfs.length; enemies.push(ev); pw -= ev.boss ? BOSS_BODY : BODY; if (pw < P0 * 0.12) { stop = { end: true, t: ev.t }; break; } } }
    const struck = enemies.filter(e => e.f >= FMIN);
    const info = { weapon: name, pen: P0, left: +pw.toFixed(2), surfs: surfs.map(s => ({ mat: s.mat, kind: s.kind, t: +s.t.toFixed(1), x: +s.x.toFixed(2), y: +s.y.toFixed(2), z: +s.z.toFixed(2), nx: +s.nx.toFixed(2), ny: +s.ny.toFixed(2) })), stop: stop && !stop.end ? { mat: stop.mat, kind: stop.kind, t: +stop.t.toFixed(1) } : null, enemies: enemies.map(e => ({ f: +e.f.toFixed(2), behind: e.behind, t: +e.t.toFixed(1), z: !!e.h.object.userData.zombie })) };
    API.last = info;
    const prim = opt.extrasOnly ? null : (struck[0] || null), out = prim ? [prim.h] : [];
    let wrapped = null;
    if (prim && prim.f < 0.98 && !prim.h.object.userData.zombie) {
      const orig = window.__weaponInfo, f = prim.f; wrapped = orig; window.__weaponInfo = (p) => { const w = orig(p); return { ...w, dmg: Math.max(0.5, (w.dmg || 2) * f), big: f > 0.6 ? w.big : false }; }; }
    const ux = hl > 1e-3 ? dx / hl : 0, uy = hl > 1e-3 ? dy / hl : 0;
    const lastEn = enemies.length ? enemies[enemies.length - 1].t + 2 : 0, tEnd = Math.min(stop ? stop.t : Math.max(lastEn, Math.min(range, 45)), range, 60);
    const tr = (opt.pellet || (P0 >= 1.0 && !/Bow/.test(name))) ? [ox + dx * tEnd, oy + dy * tEnd, oz + dz * tEnd] : null;
    queueMicrotask(() => { try { if (wrapped) window.__weaponInfo = wrapped; finish(M2, { enemies, struck, prim, surfs, stop, Wi, cnd, P0, dx: ux, dy: uy, t0, tr, quiet: !!opt.quiet, extrasOnly: !!opt.extrasOnly, pellet: !!opt.pellet, dmgMul: opt.dmgMul ?? 1 }); } catch (e) { console.warn('collateral.finish', e); } });
    return { hits: out, info };
  }

  function finish(M2, R) {
    const P = M2.player, L = M2.life, A = M2.active, { enemies, struck, prim, surfs, stop, Wi, cnd, dx, dy } = R;
    if (R.tr) tracer(P.p.x + dx * 0.7, P.p.y + dy * 0.7, P.z + 1.3, R.tr[0], R.tr[1], R.tr[2], R.pellet ? 0.12 : 0.16, R.pellet ? 0.016 : 0.028);
    for (const s of surfs) { const m = MAT[s.mat]; const big = s.mat === 'house' || s.mat === 'car' || s.mat === 'metal' ? 0.38 : 0.3;
      decal(s.x, s.y, s.z, s.nx, s.ny, 0.22, m.ring, 0.98); decal(s.x + dx * 0.06, s.y + dy * 0.06, s.z, -s.nx, -s.ny, big, m.ring, 0.98);
      puff(s.x + s.nx * 0.12, s.y + s.ny * 0.12, s.z, m.dust, 0.55, 2, s.nx * 0.5, s.ny * 0.5); puff(s.x + dx * 0.2, s.y + dy * 0.2, s.z, m.dust, 0.85, 3, dx * 0.9, dy * 0.9);
      debris(s.x + s.nx * 0.08, s.y + s.ny * 0.08, s.z, m.dust, s.nx, s.ny, 3); debris(s.x + dx * 0.15, s.y + dy * 0.15, s.z, m.dust, dx, dy, 4); }
    if (stop && !stop.end) { const m = MAT[stop.mat]; decal(stop.x, stop.y, stop.z, stop.nx, stop.ny, stop.mat === 'dirt' ? 0.16 : 0.22, m.ring, 0.95); puff(stop.x + stop.nx * 0.1, stop.y + stop.ny * 0.1, stop.z, m.dust, 0.6, 3, stop.nx * 0.6, stop.ny * 0.6); debris(stop.x + stop.nx * 0.08, stop.y + stop.ny * 0.08, stop.z, m.dust, stop.nx, stop.ny, 5); }
    initBlood(M2.scene, M2.ground);
    let kills = 0, innocents = 0, struckN = 0, wall = false;
    const note = (c, e) => { const u = c.userData, z = !!e.h.object.userData.zombie; struckN++; if (!(z || u.gator || u.hostile || u.raider || u.faction === 'clowns' || HOSTILE_FAC.has(u.faction))) innocents++; if (e.behind) wall = true; };
    for (let i = 0; i < enemies.length; i++) { const e = enemies[i], c = e.c, u = c.userData, isZ = !!(e.h.object.userData.zombie); if (u.dead && e !== prim) continue;
      const cx = u.x ?? c.position.x, cy = u.y ?? -c.position.z;
      if (e.f < FMIN) { if (u.rig && !u.dead) reactHit(c, P.p.x, P.p.y, 0.35, false); continue; }
      if (e === prim) { note(c, e); if (u.dead) kills++; }
      else if (isZ) { e.dmgMul = R.dmgMul ?? 1; if (extraZombie(M2, c, e, Wi, cnd, A)) kills++; note(c, e); }
      else { const orig = window.__weaponInfo; try { if (e.f < 0.98) window.__weaponInfo = (p) => { const w = orig(p); return { ...w, dmg: Math.max(0.5, (w.dmg || 2) * e.f), big: e.f > 0.6 ? w.big : false }; }; L?.attackNpc(c, false, e.h); } finally { window.__weaponInfo = orig; } note(c, e); }
      if (i < enemies.length - 1 || !(stop && stop.end)) { const kind = isZ ? 'zombie' : (u.faction === 'clowns' || u.clown) ? 'clown' : 'human'; spray(cx + dx * 0.35, cy + dy * 0.35, M2.ground.at(cx, cy) + 1.25, kind, dx, dy, 14); }
    }
    const n = struckN; if (!n) { if (!R.quiet) API.lastFinish = { n: 0, kills: 0, wall: false, innocents: 0, pts: 0, text: null }; return; }
    const bonusKills = Math.max(0, kills - (prim && prim.c.userData.dead ? 1 : 0));
    const pts = innocents ? 0 : bonusKills * 150 + (wall && kills ? 100 : 0);
    const fin = { n, kills, wall, innocents, pts, text: null };
    if (R.quiet) { accAdd(fin); return; }
    let text, color;
    if (innocents) { text = n > 1 ? 'COLLATERAL DAMAGE' : (wall ? 'WALLBANG — SURVIVOR HIT' : null); color = '#ff6a5a'; }
    else if (wall && n > 1) { text = `WALLBANG · COLLATERAL ×${n}`; color = '#ffd23a'; }
    else if (wall) { text = 'WALLBANG'; color = '#ffd23a'; }
    else if (n > 1) { text = `COLLATERAL ×${n}`; color = '#ff9a3a'; }
    if (text) popup(text, color);
    if (pts) { if (A) A.score += pts; else P.score += pts; }
    fin.text = text || null; API.lastFinish = fin;
    window.dispatchEvent(new CustomEvent('exhibit-collateral', { detail: fin }));
  }
  function extraZombie(M2, z, e, Wi, cnd, A) {
    const u = z.userData, P = M2.player, L = M2.life, amb = !!u.ambient; if (u.dead || u.static) return false;
    if (u.gator) { u.dead = true; u.onKill?.(); return true; }
    if (u.bossHp > 1) { u.bossHp -= Math.max(1, Math.round((Wi.dmg || 2) / 2 * condDmg(cnd) * e.f * (e.dmgMul ?? 1))); u.stagger = 0.35; if (u.rig && u.bossHp > 0) reactHit(z, P.p.x, P.p.y, 0.4); if (u.bossHp > 0) { M2.pop(`${u.bossName || 'BOSS'} — ${Math.max(0, u.bossHp)} HP`, '#ff8040'); return false; } }
    if (A && !amb) M2.kill(z, '', 0); else L.killZombie(z, 'player');
    return true;
  }
  window.__COLL = API; return API;
}

export function collateralShot(M, hits, Wi, cnd) { try { return (M._cz ||= initCollateral(M)).shot(M, hits, Wi, cnd); } catch (e) { console.warn('collateral', e); return null; } }
