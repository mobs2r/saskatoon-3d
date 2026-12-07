// m73d FACTION TURF TAKEOVERS (HOOD's heists for rival turf, our canon: the evil factions hold ground, you take it).
//  · Broadway Theatre block — The Omerta (the masks). Taking it: Omerta -30, Lane Watch +15, civilians +5.
//  · Idylwyld Checkpoint (Idylwyld Dr & 22nd St) — Task Force Kestrel (the military). Kestrel -40, Lane Watch -15 (they work with
//    Kestrel), civilians +10, and +3 heat.
//  · Exhibition midway — the Killer Clowns (pink-and-green blood, as always). Midway Furs +15, civilians +10.
// Walk in (within ~110 m) and the defenders + a lieutenant muster. Kill them all, then HOLD the centre for 45 s through a
// counter-attack. Then your banner goes up: that faction stops holding the spot, it pays tribute (caps, E at the banner) and it
// gets retake attempts every 40–60 min (defend it if you're near; far away there's a 30 % chance you lose it).
import * as THREE from 'three';
import { V, roadAt } from './world.js';
import { psxMaterial } from './psx.js';
import { makePerson } from './life.js';
import { makeClown } from './clowns.js';
import { guildPerson } from './marquee.js';
import { SETS } from './setpieces.js';

const MM = new Map(); const pm = (c) => { let m = MM.get(c); if (!m) MM.set(c, m = psxMaterial({ tint: c })); return m; };
const ZONES = [
  { id: 't_omerta', fac: 'marquee', name: 'Broadway Theatre block', who: 'THE OMERTA', c: [236, 371], r: 30, n: 6, rep: { marquee: -30, lanewatch: 15, civ: 5 }, heat: 1 },
  { id: 't_kestrel', fac: 'kestrel', name: 'Idylwyld Checkpoint', who: 'TASK FORCE KESTREL', c: [-648, 1584], r: 30, n: 6, rep: { kestrel: -40, lanewatch: -15, civ: 10 }, heat: 3, post: [-644, 1577] },
  { id: 't_clowns', fac: 'clowns', name: 'Exhibition midway', who: 'THE KILLER CLOWNS', c: [-844, -1803], r: 42, n: 7, rep: { midway: 15, civ: 10 }, heat: 0 },
  // m73h: six more (real intersections from the OSM road names in scene.json, snapped to the nearest clear off-road spot) → 9 zones, three per faction
  { id: 't_riversdale', fac: 'marquee', name: 'Riversdale 20th St strip', who: 'THE OMERTA', c: [-783.4, 1257.2], r: 28, n: 6, rep: { marquee: -30, lanewatch: 15, civ: 5 }, heat: 1, note: 'They have set up behind the Rocksy Theatre.' },
  { id: 't_caswell', fac: 'marquee', name: 'Caswell Hill, Avenue C', who: 'THE OMERTA', c: [-882.8, 1615.6], r: 28, n: 6, rep: { marquee: -30, lanewatch: 15, civ: 5 }, heat: 1 },
  { id: 't_downtown', fac: 'kestrel', name: 'Downtown, 2nd Avenue', who: 'TASK FORCE KESTREL', c: [-336, 1190.4], r: 30, n: 7, rep: { kestrel: -40, lanewatch: -15, civ: 10 }, heat: 3 },
  { id: 't_varsity', fac: 'kestrel', name: 'Varsity View, Clarence & Taylor', who: 'TASK FORCE KESTREL', c: [904.8, -874.3], r: 28, n: 6, rep: { kestrel: -40, lanewatch: -15, civ: 10 }, heat: 3 },
  { id: 't_buenavista', fac: 'clowns', name: 'Buena Vista, Eastlake & Taylor', who: 'THE KILLER CLOWNS', c: [14.7, -853.8], r: 36, n: 7, rep: { midway: 15, civ: 10 }, heat: 0 },
  { id: 't_pleasant', fac: 'clowns', name: 'Pleasant Hill, Avenue F', who: 'THE KILLER CLOWNS', c: [-1222, 1271.3], r: 36, n: 7, rep: { midway: 15, civ: 10 }, heat: 0 },
];
function bannerMesh(name = '', who = '') {   // m73g/h: a big cream banner on a 9 m pole (clears the roofs), a ground ring and a floating name label so the taken zone reads from the street
  const c = document.createElement('canvas'); c.width = 256; c.height = 384; const g = c.getContext('2d');
  g.fillStyle = '#efe6cc'; g.fillRect(0, 0, 256, 384); for (let i = 0; i < 1400; i++) { g.fillStyle = `rgba(90,70,40,${Math.random() * 0.1})`; g.fillRect(Math.random() * 256, Math.random() * 384, 3, 3); }
  g.fillStyle = '#26221c'; g.fillRect(0, 0, 256, 26); g.fillRect(0, 358, 256, 26);
  g.fillStyle = '#c8a040'; g.beginPath(); for (let i = 0; i < 25; i++) { const a = i / 25 * Math.PI * 2, r = i % 2 ? 66 : 78; g.lineTo(128 + Math.cos(a) * r, 128 + Math.sin(a) * r); } g.fill();   // stitched bottle cap
  g.fillStyle = '#8a1e1a'; g.beginPath(); g.arc(128, 128, 54, 0, 7); g.fill(); g.fillStyle = '#f4ecd4'; g.font = 'bold 40px Questrial, sans-serif'; g.textAlign = 'center'; g.fillText('FREE', 128, 142);
  g.fillStyle = '#26221c'; g.font = 'bold 26px Questrial, sans-serif'; g.fillText('TAKEN BACK', 128, 252);
  const words = name.toUpperCase().split(' '), lines = []; let cur = ''; for (const w of words) { if ((cur + ' ' + w).trim().length > 14) { lines.push(cur); cur = w; } else cur = (cur + ' ' + w).trim(); } lines.push(cur);
  g.font = 'bold 22px Questrial, sans-serif'; lines.slice(0, 3).forEach((l, k) => g.fillText(l, 128, 292 + k * 24));
  const T = new THREE.CanvasTexture(c); T.colorSpace = THREE.SRGBColorSpace; T.magFilter = THREE.NearestFilter;
  const grp = new THREE.Group(); const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 9.0, 6), pm(0x2e2e2e)); pole.position.y = 4.5; grp.add(pole);
  // m73i: two front-facing planes back to back (one rotated 180°) so the text reads the right way round from BOTH sides (a DoubleSide plane shows the back mirrored)
  const cloth = new THREE.Group(); const cm = new THREE.MeshBasicMaterial({ map: T }); const fr = new THREE.Mesh(new THREE.PlaneGeometry(2.0, 3.0, 6, 1), cm); fr.position.z = 0.012; const bk = new THREE.Mesh(new THREE.PlaneGeometry(2.0, 3.0, 6, 1), cm); bk.rotation.y = Math.PI; bk.position.z = -0.012; cloth.add(fr, bk); cloth.position.set(1.1, 7.0, 0); grp.add(cloth); grp.userData.cloth = cloth;
  const ring = new THREE.Mesh(new THREE.RingGeometry(1.0, 1.55, 28).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xe8b848, transparent: true, opacity: 0.55, depthWrite: false })); ring.position.y = 0.06; grp.add(ring);
  const lc = document.createElement('canvas'); lc.width = 512; lc.height = 96; const l = lc.getContext('2d'); l.font = 'bold 44px Questrial, sans-serif'; l.textAlign = 'center'; l.lineWidth = 8; l.strokeStyle = '#000'; l.strokeText(`TAKEN · ${name.toUpperCase()}`, 256, 62, 500); l.fillStyle = '#ffe2a0'; l.fillText(`TAKEN · ${name.toUpperCase()}`, 256, 62, 500);
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(lc), transparent: true })); sp.scale.set(7.2, 1.35, 1); sp.position.y = 9.9; grp.add(sp);
  return grp;
}
function checkpointPost(scene, ground, x, y) {   // sandbag ring, tent, boom gate beside the road (never in the lanes), sign
  const g = new THREE.Group(), z = ground.at(x, y); g.position.copy(V(x, y, z)); scene.add(g);
  const bag = pm(0x8a7a58); for (let i = 0; i < 18; i++) { const a = i / 18 * Math.PI * 1.5 - 0.4, r = 3.2; for (let k = 0; k < 2; k++) { const b = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.28, 0.4), bag); b.position.set(Math.cos(a) * r, 0.14 + k * 0.28, Math.sin(a) * r); b.rotation.y = -a; g.add(b); } }
  const tent = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 2.2, 2.2, 4, 1), pm(0x4e5434)); tent.position.set(-6, 1.1, 2); tent.rotation.y = Math.PI / 4; g.add(tent);
  for (const [a, b] of [[0, 0], [0.9, 0.3]]) { const c = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.45, 0.35), pm(0x3a4a2a)); c.position.set(1.0 + a, 0.23, -1.6 + b); g.add(c); }
  const sg = document.createElement('canvas'); sg.width = 256; sg.height = 96; const s = sg.getContext('2d'); s.fillStyle = '#e8e4d8'; s.fillRect(0, 0, 256, 96); s.fillStyle = '#b02018'; s.fillRect(0, 0, 256, 30);
  s.fillStyle = '#fff'; s.font = 'bold 20px Questrial, sans-serif'; s.textAlign = 'center'; s.fillText('CHECKPOINT', 128, 22); s.fillStyle = '#1a1a1a'; s.font = '16px Questrial, sans-serif'; s.fillText('TF KESTREL · STOP', 128, 56); s.fillText('show hands · no weapons', 128, 80);
  const T = new THREE.CanvasTexture(sg); T.colorSpace = THREE.SRGBColorSpace; const sign = new THREE.Mesh(new THREE.PlaneGeometry(1.8, 0.68), new THREE.MeshBasicMaterial({ map: T, side: THREE.DoubleSide })); sign.position.set(3.4, 1.7, 0); g.add(sign);
  const post = new THREE.Mesh(new THREE.BoxGeometry(0.07, 1.4, 0.07), pm(0x3a3a3a)); post.position.set(3.4, 0.7, 0); g.add(post);
  return g;
}

export function buildTurf(CL) {
  const { S: C, MS, P, life, scene, ground, caps, fmt } = CL; const SV = MS.S;
  const hud = document.createElement('div'); hud.style.cssText = 'position:fixed;left:50%;top:9%;transform:translateX(-50%);z-index:21;font-family:Questrial,sans-serif;color:#f0e6d0;text-align:center;letter-spacing:2px;text-shadow:2px 2px 0 #000;pointer-events:none;display:none';
  document.body.appendChild(hud);
  const now = () => Date.now();
  const Z = ZONES.map(d => ({ d, phase: 'idle', def: [], wave: [], holdT: 0 }));
  const owned = (z) => C.turf[z.d.id]?.owner === 'player';
  const freeAt = (x, y) => { for (let k = 0; k < 8; k++) { const a = Math.random() * Math.PI * 2, r = Math.random() * 3; const px = x + Math.cos(a) * r, py = y + Math.sin(a) * r; if (!CL.col?.query(px, py).some(o => o.t === 0 && o.kind === 'building' && distSeg(px, py, o) < 1.2)) return [px, py]; } return [x, y]; };
  const distSeg = (x, y, o) => { const dx = o.bx - o.ax, dy = o.by - o.ay, L2 = dx * dx + dy * dy || 1; let t = ((x - o.ax) * dx + (y - o.ay) * dy) / L2; t = Math.max(0, Math.min(1, t)); return Math.hypot(x - o.ax - dx * t, y - o.ay - dy * t); };
  function makeFoe(fac, lt) {
    if (fac === 'clowns') { const g = makeClown(); return g; }
    if (fac === 'marquee') return guildPerson('member');
    return makePerson({ coat: 0x4e5434, pants: 0x4a4a34, hatc: 0x3a4228, backpack: true });
  }
  function spawnFoe(z, x, y, lt = false) { const [px, py] = freeAt(x, y); const g = makeFoe(z.d.fac, lt); const n = life?.addNpc(g, px, py, { role: 'guard', range: z.d.r + 10, yaw: Math.random() * 6 });
    if (!n) return null; const u = n.userData; Object.assign(u, { faction: z.d.fac, hostile: true, turf: z.d.id, hp: lt ? 10 : 4, clown: z.d.fac === 'clowns' || undefined, name: lt ? `${z.d.who} lieutenant` : undefined });
    if (lt) n.scale.setScalar(1.08); return n; }
  // m73i: street trees (window.__S.trees = [x, y, z, species, scale, rot]) — the banner pole and the set pieces keep out from under their canopy
  let TG = null, TN = -1; const treeGrid = () => { const T = window.__S?.trees; if (!T?.length) return null; if (TG && TN === T.length) return TG; TG = new Map(); TN = T.length; for (const t of T) { const k = Math.floor(t[0] / 10) + ',' + Math.floor(t[1] / 10); (TG.get(k) || TG.set(k, []).get(k)).push(t); } return TG; };
  const treeD = (x, y) => { const g = treeGrid(); if (!g) return 99; let m = 99, ix = Math.floor(x / 10), iy = Math.floor(y / 10); for (let a = ix - 1; a <= ix + 1; a++) for (let b = iy - 1; b <= iy + 1; b++) for (const t of g.get(a + ',' + b) || []) { const d = Math.hypot(x - t[0], y - t[1]) - (2.4 * (t[4] || 1) + 0.8); if (d < m) m = d; } return m; };   // distance past the canopy edge (negative = under it)
  // the banner / tribute point: the nearest clear, off-road spot to the zone centre (never in a lane, never inside a collider, never under a tree)
  function bannerSpot(z, tm = 1.6) { const [cx, cy] = z.d.c, c = CL.col; const clear = (x, y) => { for (const [dx, dy] of [[0, 0], [1.6, 0], [-1.6, 0], [0, 1.6], [0, -1.6]]) if (roadAt(x + dx, y + dy) != null) return false;
      if (treeD(x, y) < tm) return false;
      if (c) for (const o of c.query(x, y)) { if (o.t === 1) { if (Math.hypot(x - o.x, y - o.y) < (o.r || 0.5) + 1.4) return false; } else if (o.t === 0 && distSeg(x, y, o) < 1.6) return false; } return true; };
    // m73h: from the spot, how many of 16 rays reach a road within 14 m without crossing a roof-height wall/prop or a tree canopy? (a banner you can see from the street)
    const tall = (px, py) => { if (treeD(px, py) < 0.2) return true; if (c) for (const o of c.query(px, py)) { if ((o.zTop ?? 99) < 2.6) continue; if (o.t === 1 ? Math.hypot(px - o.x, py - o.y) < (o.r || 0.5) + 0.2 : (o.t === 0 && distSeg(px, py, o) < 0.5)) return true; } return false; };
    const rays = (x, y) => { let n = 0, vp = null, vd = 99; for (let k = 0; k < 16; k++) { const a = k / 16 * Math.PI * 2, ca = Math.cos(a), sa = Math.sin(a); for (let s = 1.5; s <= 14; s += 1) { const px = x + ca * s, py = y + sa * s; if (tall(px, py)) break; if (roadAt(px, py) != null) { n++; if (s < vd && s >= 3) { vd = s; vp = [x + ca * (s + 1.2), y + sa * (s + 1.2)]; } break; } } } return { n, vp }; };
    let fb = null, tries = 0;
    for (let r = 0; r <= 44; r += 2) for (let k = 0; k < (r ? 16 : 1); k++) { const a = k / 16 * Math.PI * 2 + r * 0.37, x = cx + Math.cos(a) * r, y = cy + Math.sin(a) * r; if (!clear(x, y)) continue; fb ||= [x, y, null]; if (++tries > 45) break;
      const q = rays(x, y); if (q.n >= 2 && q.vp) { z.vp = q.vp; return [x, y]; } if (q.vp && !fb[2]) fb = [x, y, q.vp]; }
    if (fb) { z.vp = fb[2]; return [fb[0], fb[1]]; }
    if (tm > -9) return bannerSpot(z, tm > 1 ? 0.2 : tm > 0 ? -1.2 : -99);   // no spot clear of the canopy: relax the tree margin in steps (1.6 → 0.2 → -1.2 → anywhere)
    return [cx, cy]; }
  // m73i: set-piece lot — a clear off-road patch (no road within 6 m, no collider within 6 m, off the canopy, 9+ m from the banner), facing the nearest street
  function setSpot(z) { const [cx, cy] = z.d.c, c = CL.col; const bad = (x, y) => { let s = 0;
      for (let k = 0; k < 8; k++) for (const r of [3, 6]) { const px = x + Math.cos(k * 0.785) * r, py = y + Math.sin(k * 0.785) * r; if (roadAt(px, py) != null) s += 10; if (treeD(px, py) < -0.5) s += 0.4; if (c) for (const o of c.query(px, py)) { if (o.t === 1 ? Math.hypot(px - o.x, py - o.y) < (o.r || 0.5) + 0.6 : (o.t === 0 && distSeg(px, py, o) < 0.8)) { s += 4; break; } } }
      if (roadAt(x, y) != null) s += 30; if (treeD(x, y) < 0) s += 3; if (c) for (const o of c.query(x, y)) if (o.t === 1 ? Math.hypot(x - o.x, y - o.y) < (o.r || 0.5) + 1.2 : (o.t === 0 && distSeg(x, y, o) < 1.4)) s += 8;
      const bd = Math.hypot(x - z.bp[0], y - z.bp[1]); if (bd < 9) s += (9 - bd) * 2; return s; };
    let best = null; for (let r = 0; r <= z.d.r * 1.15; r += 4) for (let k = 0; k < (r ? Math.max(6, Math.round(r / 2.2)) : 1); k++) { const a = k / Math.max(6, Math.round(r / 2.2)) * Math.PI * 2 + r * 0.7, x = cx + Math.cos(a) * r, y = cy + Math.sin(a) * r, sc = bad(x, y) + r * 0.08; if (!best || sc < best[2]) best = [x, y, sc]; if (best[2] < 0.5) break; }
    if (!best) return null; const [x, y] = best; let yaw = 0, found = false; for (let r = 4; r <= 34 && !found; r += 2) for (let k = 0; k < 24; k++) { const a = k / 24 * Math.PI * 2; if (roadAt(x + Math.cos(a) * r, y + Math.sin(a) * r) != null) { yaw = Math.atan2(Math.cos(a), -Math.sin(a)); found = true; break; } }
    return { x, y, yaw, score: +best[2].toFixed(1) }; }
  for (const z of Z) {
    z.bp = bannerSpot(z);
    if (z.d.post) checkpointPost(scene, ground, z.d.post[0], z.d.post[1]);   // off-road corner lot, 4.6 m clear of the kerb (offline check vs OSM)
    const b = bannerMesh(z.d.name, z.d.who); b.position.copy(V(z.bp[0], z.bp[1], ground.at(z.bp[0], z.bp[1]))); b.visible = owned(z); scene.add(b); z.banner = b;
    z.act = CL.addAct({ x: z.bp[0], y: z.bp[1], r: 2.6, when: () => owned(z) && z.phase === 'idle', label: () => `E — collect tribute · ${z.d.name} (${fmt(Math.floor(C.turf[z.d.id].till || 0))} caps)`,
      do: () => { const s = C.turf[z.d.id], n = Math.floor(s.till || 0); if (n <= 0) { CL.pop('No tribute yet'); return; } s.till -= n; caps.add(n); CL.pop(`+${fmt(n)} caps tribute from ${z.d.name}`, '#ffe2a0'); } });
  }
  // m73i: once the street trees are known (window.__S is published after the world is built) re-seat each banner clear of the canopy and raise the zone's set piece
  let placed = false, waitN = 0;
  function relocate() { if (placed) return; if (!treeGrid() && ++waitN < 240) return; placed = true;
    for (const z of Z) { const old = z.bp; z.vp = null; z.bp = bannerSpot(z); z.banner.position.copy(V(z.bp[0], z.bp[1], ground.at(z.bp[0], z.bp[1]))); if (z.act) { z.act.x = z.bp[0]; z.act.y = z.bp[1]; } z.treeClear = +Math.min(99, treeD(z.bp[0], z.bp[1])).toFixed(1); void old;
      const mk = SETS[z.d.id]; if (mk && !z.d.post) { try { const sp = setSpot(z); if (sp) { const g = mk(); g.position.copy(V(sp.x, sp.y, ground.at(sp.x, sp.y))); g.rotation.y = sp.yaw; scene.add(g); z.set = { x: sp.x, y: sp.y, yaw: sp.yaw, score: sp.score, g }; } } catch (e) { console.warn('set piece', z.d.id, e); } } } }
  function muster(z) { z.phase = 'contest'; z.def = []; const [cx, cy] = z.d.c; for (let i = 0; i < z.d.n; i++) { const a = i / z.d.n * Math.PI * 2, r = z.d.r * (0.35 + Math.random() * 0.5); const n = spawnFoe(z, cx + Math.cos(a) * r, cy + Math.sin(a) * r); n && z.def.push(n); }
    const lt = spawnFoe(z, cx + 2, cy + 1, true); lt && z.def.push(lt); CL.pop(`${z.d.who} TURF — ${z.d.name}: take it${z.d.note ? ' ' + z.d.note : ''}`, '#ff8060'); }
  function wave(z, k) { const [cx, cy] = z.d.c; for (let i = 0; i < k; i++) { const a = Math.random() * Math.PI * 2; const n = spawnFoe(z, cx + Math.cos(a) * (z.d.r + 25), cy + Math.sin(a) * (z.d.r + 25)); n && z.wave.push(n); } CL.pop(`Counter-attack — hold ${z.d.name}!`, '#ff6040'); }
  function clear(list) { for (const n of list) if (!n.userData.dead) { const i = life.npcs.indexOf(n); if (i >= 0) life.npcs.splice(i, 1); scene.remove(n); } list.length = 0; }
  function capture(z) { z.phase = 'idle'; C.turf[z.d.id] = { owner: 'player', t: now(), till: 0, last: now(), retakeAt: now() + (40 + Math.random() * 20) * 60e3 };
    for (const [f, v] of Object.entries(z.d.rep)) SV.rep[f] = Math.max(-100, Math.min(100, (SV.rep[f] || 0) + v)); if (z.d.heat) CL.heat?.add(z.d.heat, `you took ${z.d.name} from ${z.d.who}`);
    z.banner.visible = true; z.wave.length = 0; CL.save(); CL.pop(`TURF TAKEN — ${z.d.name} (${Z.filter(q => owned(q)).length}/${Z.length} zones yours)`, '#ffe2a0'); }
  const API = { Z, ZONES, get count() { return Z.filter(q => owned(q)).length; }, muster, capture, wave, get fighting() { return Z.some(z => z.phase === 'contest' || z.phase === 'hold' || z.phase === 'defend'); },
    update(dt) {
      relocate();
      const t = now(), inside = !!CL.INT?.inside || !!CL.PH?.state?.inside; let show = null;
      for (const z of Z) { const [cx, cy] = z.d.c, d = Math.hypot(P.p.x - cx, P.p.y - cy);
        if (z.banner.visible) z.banner.userData.cloth.rotation.y = Math.sin(t / 700 + cx) * 0.25;
        if (owned(z)) { const s = C.turf[z.d.id]; s.till = Math.min(120, (s.till || 0) + Math.min(120, (t - (s.last || t)) / 60e3)); s.last = t;
          if (z.phase === 'idle' && t > (s.retakeAt || Infinity)) { if (d < 150 && life) { z.phase = 'defend'; z.wave = []; wave(z, 5); z.t0 = t; } else { s.retakeAt = t + (40 + Math.random() * 20) * 60e3; if (Math.random() < 0.3) { C.turf[z.d.id] = { owner: z.d.fac }; z.banner.visible = false; CL.pop(`RUMOUR: ${z.d.who} took ${z.d.name} back`, '#ff8060'); } CL.save(); } }
          if (z.phase === 'defend') { const alive = z.wave.filter(n => !n.userData.dead).length; show = `DEFEND ${z.d.name.toUpperCase()} · ${alive} left`; if (!alive) { z.phase = 'idle'; s.retakeAt = t + (40 + Math.random() * 20) * 60e3; caps.add(60); CL.pop(`${z.d.name} held — +60 caps`, '#ffe2a0'); CL.save(); } else if (t - z.t0 > 150e3) { clear(z.wave); z.phase = 'idle'; C.turf[z.d.id] = { owner: z.d.fac }; z.banner.visible = false; CL.pop(`${z.d.who} took ${z.d.name} back`, '#ff8060'); CL.save(); } }
          continue; }
        if (z.phase === 'idle' && d < z.d.r + 80 && !inside && life) muster(z);
        if (z.phase === 'contest') { const alive = z.def.filter(n => !n.userData.dead).length; if (d < z.d.r + 120) show = `${z.d.who} TURF · ${z.d.name.toUpperCase()}<br><span style="font-size:14px;color:#ffb090">defenders left: ${alive}</span>`;
          if (!alive) { z.phase = 'hold'; z.holdT = 0; z.waved = false; z.wave = []; CL.pop(`Clear! Now hold the centre of ${z.d.name}`, '#ffe2a0'); }
          else if (d > z.d.r + 220) { clear(z.def); z.phase = 'idle'; } }
        if (z.phase === 'hold') { const inR = d < z.d.r; if (inR) z.holdT += dt; if (z.holdT > 15 && !z.waved) { z.waved = true; wave(z, 4); }
          const bar = Math.min(1, z.holdT / 45); show = `HOLD ${z.d.name.toUpperCase()}${inR ? '' : ' — get back in the zone'}<div style="margin:6px auto 0;width:220px;height:8px;background:rgba(0,0,0,.5);border:1px solid #c8a040"><div style="height:100%;width:${Math.round(bar * 100)}%;background:#e8c858"></div></div>`;
          if (z.holdT >= 45 && z.wave.every(n => n.userData.dead || Math.hypot(n.userData.x - cx, n.userData.y - cy) > z.d.r)) capture(z);
          else if (d > z.d.r + 220) { clear(z.wave); z.phase = 'idle'; } }
      }
      if (show) { hud.innerHTML = show; hud.style.display = 'block'; } else hud.style.display = 'none';
    } };
  return API;
}
