// m72 / t483u COLLATERALS: hitscan penetration. missions.js fire() hands the camera ray's creature hits to shot(); we walk the
// 2D collider grid (world.js Colliders: wall / building / fence / car ... segments with zTop) along the same ray, spend a per-gun
// "penetration power" on every surface and every body, and return only the creatures the bullet still reaches. Damage falls with the
// power left (f = left / start): f >= FMIN hurts / kills, below that is a stagger. Extras (2nd, 3rd... creature) are resolved here:
// zombies through the usual kill path, NPCs through life.attackNpc (rep + blood colours + faction anger unchanged, so friendlies
// can be hit). FX: entry + exit hole decals and dust puffs on both sides of a wall, exit spray, a small Questrial popup.
// Cheap: one shared ray (the missions Raycaster), grid cells sampled every 4 m, <= MAXEV events per shot, pooled decals / puffs.
import * as THREE from 'three';
import { initBlood, spray } from './blood.js';
import { reactHit } from './npc.js';
import { condDmg } from './weapons.js';

// penetration power per gun (drywall-equivalent units; a bullet needs power >= a surface's cost to get through it)
export const PEN = {
  '9mm Pistol': 1.4, 'Glock 17': 1.4, 'Beretta 92FS': 1.5, '.357 Revolver': 2.6, 'Desert Eagle .50': 3.6, 'Ruger 10/22': 1.2,
  'Hunting Rifle': 5.2, 'Remington 700': 6.0, 'Lee-Enfield No.4': 5.4, "Frost's Rifle": 8.0,
  'Pump Shotgun': 0.8, 'Mossberg 500': 0.8, 'Remington 870': 0.85, 'Coach Gun': 0.85, 'Sawn-Off': 0.7,   // one ray stands in for the pellet cloud: very low
  'MP5': 1.5, 'Uzi': 1.35, 'C7 Carbine': 4.6, 'Mini-14': 4.0, 'AK-47': 5.0, 'SKS': 4.8, 'C9 LMG': 4.8, 'Compound Bow': 1.8,
};
const PEN_CAL = { pistol: 1.4, revolver: 2.6, '50ae': 3.6, 22: 1.2, rifle: 5.2, 303: 5.4, frost: 8, shotgun: 0.8, smg: 1.4, ar: 4.6, 762: 5, arrow: 1.8 };
// surface cost + dust colour + hole colour. cost >= 50 = stops everything (thick concrete / brick / terrain)
export const MAT = {
  drywall: { c: 0.8, dust: 0xe0dccf, ring: 0xe8e2d0 }, wood: { c: 0.7, dust: 0xb08a58, ring: 0xc8a070 }, fence: { c: 0.55, dust: 0xb8a078, ring: 0xc8b088 },
  house: { c: 2.0, dust: 0xd6c9a8, ring: 0xe0d4b4 }, car: { c: 1.7, dust: 0xaab0b8, ring: 0xd0d6dc }, metal: { c: 2.0, dust: 0xa8aeb4, ring: 0xc8ced4 },
  hedge: { c: 0.25, dust: 0x6a8a48, ring: 0x7a9a58 }, tree: { c: 0.9, dust: 0x9a7a52, ring: 0xb89868 },
  brick: { c: 99, dust: 0xb87258, ring: 0xc88a70 }, concrete: { c: 99, dust: 0xb4aca0, ring: 0xc8c0b4 }, dirt: { c: 99, dust: 0x7a6a50, ring: 0x8a7a5c },
};
const BODY = 0.65, BOSS_BODY = 1.6, FMIN = 0.25, MAXEV = 10, STEP = 4;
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
  css.textContent = `.cpop{position:fixed;left:50%;top:41%;transform:translateX(-50%);font:bold 16px Questrial,sans-serif;letter-spacing:.16em;text-shadow:1px 1px 0 #000,0 0 6px rgba(0,0,0,.7);z-index:24;pointer-events:none;white-space:nowrap;animation:cpop 1.35s forwards}
@keyframes cpop{0%{opacity:0;transform:translateX(-50%) scale(1.5)}12%{opacity:1;transform:translateX(-50%) scale(1)}70%{opacity:1}100%{opacity:0;top:36%}}body.clean .cpop{display:none!important}`;
  document.head.appendChild(css);
  const holeTex = (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d');
    for (let i = 0; i < 14; i++) { const a = i / 14 * 6.283 + Math.sin(i * 7.3) * 0.3, r = 17 + (i % 3) * 5 + Math.sin(i * 3.1) * 3; g.fillStyle = 'rgba(255,255,255,0.85)'; g.beginPath(); g.arc(32 + Math.cos(a) * r * 0.62, 32 + Math.sin(a) * r * 0.62, 5 + (i % 4), 0, 6.283); g.fill(); }
    const rg = g.createRadialGradient(32, 32, 2, 32, 32, 18); rg.addColorStop(0, 'rgba(255,255,255,0.9)'); rg.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = rg; g.fillRect(0, 0, 64, 64);
    g.fillStyle = '#000'; g.beginPath(); g.arc(32, 32, 7.5, 0, 6.283); g.fill();
    const t = new THREE.CanvasTexture(c); t.magFilter = THREE.NearestFilter; return t; })();
  const puffTex = (() => { const c = document.createElement('canvas'); c.width = c.height = 16; const g = c.getContext('2d'); const rg = g.createRadialGradient(8, 8, 0, 8, 8, 8); rg.addColorStop(0, 'rgba(255,255,255,.95)'); rg.addColorStop(0.55, 'rgba(255,255,255,.55)'); rg.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = rg; g.fillRect(0, 0, 16, 16);
    const t = new THREE.CanvasTexture(c); t.magFilter = THREE.NearestFilter; t.minFilter = THREE.NearestFilter; return t; })();
  const grp = new THREE.Group(); grp.name = 'collateral'; scene.add(grp);
  const NDEC = 48, NPUF = 28, decals = [], puffs = []; let di = 0, pi = 0;
  const pg = new THREE.PlaneGeometry(1, 1);
  for (let i = 0; i < NDEC; i++) { const m = new THREE.Mesh(pg, new THREE.MeshBasicMaterial({ map: holeTex, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4, side: THREE.DoubleSide })); m.visible = false; m.renderOrder = 6; m.frustumCulled = false; grp.add(m); decals.push(m); }
  for (let i = 0; i < NPUF; i++) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: puffTex, transparent: true, depthWrite: false, opacity: 0 })); s.visible = false; s.userData.age = 9; grp.add(s); puffs.push(s); }
  const _v = new THREE.Vector3(), _t = new THREE.Vector3();
  // world (x, y, z-up) -> three
  function decal(x, y, z, nx, ny, size, color, a = 0.9) {   // (nx, ny) = 2D facing of the decal
    const m = decals[di = (di + 1) % NDEC]; m.material.color.setHex(color); m.material.opacity = a; m.position.set(x + nx * 0.025, z, -(y + ny * 0.025));
    m.lookAt(m.position.x + nx, z, m.position.z - ny); m.rotateZ(Math.random() * 6.283); m.scale.setScalar(size); m.visible = true; }
  function puff(x, y, z, color, size = 0.7, n = 3, vx = 0, vy = 0) {
    for (let k = 0; k < n; k++) { const s = puffs[pi = (pi + 1) % NPUF], u = s.userData; s.material.color.setHex(color); s.position.set(x + (Math.random() - 0.5) * 0.25, z + (Math.random() - 0.5) * 0.25, -(y + (Math.random() - 0.5) * 0.25));
      u.age = 0; u.life = 0.55 + Math.random() * 0.35; u.s0 = size * (0.45 + Math.random() * 0.3); u.s1 = size * (1.1 + Math.random() * 0.5); u.v = [vx * (0.6 + Math.random() * 0.8) + (Math.random() - 0.5) * 0.5, 0.35 + Math.random() * 0.45, -(vy * (0.6 + Math.random() * 0.8)) + (Math.random() - 0.5) * 0.5]; s.scale.setScalar(u.s0); s.material.opacity = 0.75; s.visible = true; } }
  (window.__TICKS ||= []).push((dt) => { for (const s of puffs) { const u = s.userData; if (!s.visible) continue; u.age += dt; const k = u.age / u.life; if (k >= 1) { s.visible = false; s.material.opacity = 0; continue; }
    s.position.x += u.v[0] * dt; s.position.y += u.v[1] * dt; s.position.z += u.v[2] * dt; s.scale.setScalar(u.s0 + (u.s1 - u.s0) * k); s.material.opacity = 0.75 * (1 - k) * (1 - k * 0.3); } });
  function popup(text, color) { const e = document.createElement('div'); e.className = 'cpop'; e.style.color = color; e.textContent = text; document.body.appendChild(e); setTimeout(() => e.remove(), 1400); }

  // ---------- the trace ----------
  const seen = new Set(), SURF = [], EVT = [];
  const API = { PEN, MAT, last: null, stats: { shots: 0, ms: 0, maxMs: 0 }, popup, decal, puff };
  const penOf = (name, Wi) => PEN[name] ?? PEN_CAL[Wi?.cal] ?? PEN_CAL[Wi?.key] ?? (name ? 1.2 : 1.2);
  const creatureOf = (h) => { const u = h.object.userData; return u.zombie || u.npc || null; };

  API.shot = function (M2, hits, Wi, cnd) {
    try { return trace(M2, hits, Wi, cnd); } catch (e) { console.warn('collateral', e); return null; }
  };
  function trace(M2, hits, Wi, cnd) {
    const t00 = performance.now(), P = M2.player, rayo = M2.ray.ray, o = rayo.origin, d = rayo.direction, range = M2.ray.far, name = P.weapon() || '';
    const P0 = penOf(name, Wi);
    const ox = o.x, oy = -o.z, oz = o.y, dx = d.x, dy = -d.z, dz = d.y, hl = Math.hypot(dx, dy);
    const t0 = Math.max(0, Math.min(range * 0.5, (P.p.x - ox) * dx + (P.p.y - oy) * dy + (P.z + 1 - oz) * dz));
    EVT.length = 0; seen.clear();
    // creatures (first mesh hit per creature, nearest first)
    const hitOf = new Map(); for (const h of hits) { const c = creatureOf(h); if (c && !hitOf.has(c) && h.distance <= range) hitOf.set(c, h); }
    for (const [c, h] of hitOf) EVT.push({ type: 'e', t: h.distance, c, h, boss: c.userData.bossHp > 1 });
    // surfaces from the collider grid
    if (hl > 1e-3 && col) {
      const ux = dx / hl, uy = dy / hl, u0 = t0 * hl, u1 = range * hl, sl = dz / hl, gz0 = ground.at(ox + ux * u0, oy + uy * u0);
      for (let u = u0; u <= u1 + STEP; u += STEP) for (const it of col.query(ox + ux * Math.min(u, u1), oy + uy * Math.min(u, u1))) {
        if (seen.has(it)) continue; seen.add(it);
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
      // terrain: only when the shooter is above ground (interiors / underground spaces carry their own floors)
      if (P.z > gz0 - 0.4) for (let tt = t0 + 1.5; tt <= range; tt += 1.5) { const x = ox + ux * tt * hl, y = oy + uy * tt * hl, zr = oz + dz * tt, g = ground.at(x, y); if (zr < g - 0.05) { EVT.push({ type: 's', t: tt, mat: 'dirt', cost: 99, x, y, z: Math.max(zr, g), nx: -ux, ny: -uy, kind: 'terrain' }); break; } }
    }
    EVT.sort((a, b) => a.t - b.t);
    // merge duplicate surface hits (shared building corners) then spend the power
    let pw = P0, stop = null; const surfs = [], enemies = []; let n = 0;
    for (let i = 0; i < EVT.length && n < MAXEV; i++) { const ev = EVT[i];
      if (ev.type === 's') { const l = surfs[surfs.length - 1]; if (l && l.mat === ev.mat && ev.t - l.t < 0.1) continue; n++;
        if (pw < ev.cost) { stop = ev; break; } pw -= ev.cost; ev.pw = pw; surfs.push(ev); }
      else { n++; ev.f = pw / P0; ev.behind = surfs.length; enemies.push(ev); pw -= ev.boss ? BOSS_BODY : BODY; if (pw < P0 * 0.12) { stop = { end: true, t: ev.t }; break; } } }
    const struck = enemies.filter(e => e.f >= FMIN);
    const info = { weapon: name, pen: P0, left: +pw.toFixed(2), surfs: surfs.map(s => ({ mat: s.mat, kind: s.kind, t: +s.t.toFixed(1), x: +s.x.toFixed(2), y: +s.y.toFixed(2), z: +s.z.toFixed(2), nx: +s.nx.toFixed(2), ny: +s.ny.toFixed(2) })), stop: stop && !stop.end ? { mat: stop.mat, kind: stop.kind, t: +stop.t.toFixed(1) } : null, enemies: enemies.map(e => ({ f: +e.f.toFixed(2), behind: e.behind, t: +e.t.toFixed(1), z: !!e.h.object.userData.zombie })) };
    API.last = info; API.stats.shots++;
    // the creature the existing fire() code resolves: the first one the bullet reaches with real power
    const prim = struck[0] || null, out = prim ? [prim.h] : [];
    let wrapped = null;
    if (prim && prim.f < 0.98 && !prim.h.object.userData.zombie) {   // NPC primary through cover: scale its damage (restored right after fire() returns)
      const orig = window.__weaponInfo, f = prim.f; wrapped = orig; window.__weaponInfo = (p) => { const w = orig(p); return { ...w, dmg: Math.max(0.5, (w.dmg || 2) * f), big: f > 0.6 ? w.big : false }; }; }
    const Dx = ux2(dx, hl), Dy = ux2(dy, hl);
    queueMicrotask(() => { try { if (wrapped) window.__weaponInfo = wrapped; finish(M2, { enemies, struck, prim, surfs, stop, Wi, cnd, P0, dx: Dx, dy: Dy, t0 }); } catch (e) { console.warn('collateral.finish', e); } });
    const ms = performance.now() - t00; API.stats.ms += ms; API.stats.maxMs = Math.max(API.stats.maxMs, ms);
    return { hits: out, info };
  }
  const ux2 = (v, hl) => hl > 1e-3 ? v / hl : 0;

  // ---------- after the primary is resolved ----------
  function finish(M2, R) {
    const P = M2.player, L = M2.life, A = M2.active, { enemies, struck, prim, surfs, stop, Wi, cnd, dx, dy } = R;
    // 1. holes + dust, both faces of every wall the bullet crossed
    for (const s of surfs) { const m = MAT[s.mat]; const big = s.mat === 'house' || s.mat === 'car' || s.mat === 'metal' ? 0.34 : 0.28;
      decal(s.x, s.y, s.z, s.nx, s.ny, 0.2, m.ring, 0.95); decal(s.x + dx * 0.06, s.y + dy * 0.06, s.z, -s.nx, -s.ny, big, m.ring, 0.95);
      puff(s.x + s.nx * 0.12, s.y + s.ny * 0.12, s.z, m.dust, 0.55, 2, s.nx * 0.5, s.ny * 0.5); puff(s.x + dx * 0.2, s.y + dy * 0.2, s.z, m.dust, 0.85, 3, dx * 0.9, dy * 0.9); }
    if (stop && !stop.end) { const m = MAT[stop.mat]; decal(stop.x, stop.y, stop.z, stop.nx, stop.ny, stop.mat === 'dirt' ? 0.16 : 0.2, m.ring, 0.9); puff(stop.x + stop.nx * 0.1, stop.y + stop.ny * 0.1, stop.z, m.dust, 0.6, 3, stop.nx * 0.6, stop.ny * 0.6); }
    // 2. extras (everything past the first creature) + weak primary
    initBlood(M2.scene, M2.ground);
    let kills = 0, innocents = 0, struckN = 0, wall = false;
    const note = (c, e) => { const u = c.userData, z = !!e.h.object.userData.zombie; struckN++; if (!(z || u.gator || u.hostile || u.raider || u.faction === 'clowns' || HOSTILE_FAC.has(u.faction))) innocents++; if (e.behind) wall = true; };
    for (let i = 0; i < enemies.length; i++) { const e = enemies[i], c = e.c, u = c.userData, isZ = !!(e.h.object.userData.zombie); if (u.dead && e !== prim) continue;
      const cx = u.x ?? c.position.x, cy = u.y ?? -c.position.z;
      if (e.f < FMIN) { if (u.rig && !u.dead) reactHit(c, P.p.x, P.p.y, 0.35, false); continue; }
      if (e === prim) { note(c, e); if (u.dead) kills++; }
      else if (isZ) { if (extraZombie(M2, c, e, Wi, cnd, A)) kills++; note(c, e); }
      else { const orig = window.__weaponInfo; try { if (e.f < 0.98) window.__weaponInfo = (p) => { const w = orig(p); return { ...w, dmg: Math.max(0.5, (w.dmg || 2) * e.f), big: e.f > 0.6 ? w.big : false }; }; L?.attackNpc(c, false, e.h); } finally { window.__weaponInfo = orig; } note(c, e); }
      // exit spray where the bullet came out the far side (not for the creature it stopped in)
      if (i < enemies.length - 1 || !(stop && stop.end)) { const kind = isZ ? 'zombie' : (u.faction === 'clowns' || u.clown) ? 'clown' : 'human'; spray(cx + dx * 0.35, cy + dy * 0.35, M2.ground.at(cx, cy) + 1.25, kind, dx, dy, 14); }
    }
    // 3. popup + score bonus (never for hitting survivors)
    const n = struckN; if (!n) return; const bonusKills = Math.max(0, kills - (prim && prim.c.userData.dead ? 1 : 0));
    let text, color;
    if (innocents) { text = n > 1 ? 'COLLATERAL DAMAGE' : (wall ? 'WALLBANG — SURVIVOR HIT' : null); color = '#ff6a5a'; }
    else if (wall && n > 1) { text = `WALLBANG · COLLATERAL ×${n}`; color = '#ffd23a'; }
    else if (wall) { text = 'WALLBANG'; color = '#ffd23a'; }
    else if (n > 1) { text = `COLLATERAL ×${n}`; color = '#ff9a3a'; }
    if (text) popup(text, color);
    const pts = innocents ? 0 : bonusKills * 150 + (wall && kills ? 100 : 0);
    if (pts) { if (A) A.score += pts; else P.score += pts; }
    API.lastFinish = { n, kills, wall, innocents, pts, text: text || null };
    window.dispatchEvent(new CustomEvent('exhibit-collateral', { detail: API.lastFinish }));
  }
  function extraZombie(M2, z, e, Wi, cnd, A) {
    const u = z.userData, P = M2.player, L = M2.life, amb = !!u.ambient; if (u.dead || u.static) return false;
    if (u.gator) { u.dead = true; u.onKill?.(); return true; }
    if (u.bossHp > 1) { u.bossHp -= Math.max(1, Math.round((Wi.dmg || 2) / 2 * condDmg(cnd) * e.f)); u.stagger = 0.35; if (u.rig && u.bossHp > 0) reactHit(z, P.p.x, P.p.y, 0.4); if (u.bossHp > 0) { M2.pop(`${u.bossName || 'BOSS'} — ${Math.max(0, u.bossHp)} HP`, '#ff8040'); return false; } }
    if (A && !amb) M2.kill(z, '', 0); else L.killZombie(z, 'player');
    return true;
  }
  window.__COLL = API; return API;
}

export function collateralShot(M, hits, Wi, cnd) { try { return (M._cz ||= initCollateral(M)).shot(M, hits, Wi, cnd); } catch (e) { console.warn('collateral', e); return null; } }
