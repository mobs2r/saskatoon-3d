// m73a/m73b SAFEHOUSES (HOOD-style claimable homes, our canon): own a place -> bed (T — sleep: heal, mend injuries, SAVE, clears military
// heat, becomes your respawn), a footlocker STASH (persistent, the Tarkov transfer UI), decor.
//  · Unit 504, The Penthouse (212 10th St E) — yours from the start; its bed keeps the original T-sleep (main.js sleepInUnit). m73b
//    merges into that one key: the 'exhibit-sleep' event it fires now also saves + sets home here (no second E-sleep prompt).
//  · 1202 Victoria Ave (Buena Vista character home, listings.js) — claim for 1,500 caps; Lane Watch turf, so Lane Watch must be
//    Friendly (rep >= 25). FOR SALE sign on the lawn (Bridge City Realty Ltd. is fictional). T — sleep at any of the 3 upstairs beds,
//    same rules as Unit 504 (6 h, night sleeps wake 08:00), same 'exhibit-sleep' event.
// Footlockers are placed by CL.findSpot on real floor, clear of furniture colliders, snug to a wall, with their own collider.
// Stash contents live in SV.looted['stash:<id>'] (containers.js storage), pre-seeded empty so the loot roller never fills them.
import * as THREE from 'three';
import { V } from './world.js';

function lockerMesh() {
  const c = document.createElement('canvas'); c.width = 128; c.height = 64; const g = c.getContext('2d');
  g.fillStyle = '#3e4a2c'; g.fillRect(0, 0, 128, 64); for (let i = 0; i < 500; i++) { g.fillStyle = `rgba(${Math.random() < 0.5 ? '0,0,0' : '255,255,230'},${Math.random() * 0.12})`; g.fillRect(Math.random() * 128, Math.random() * 64, 2, 2); }
  g.fillStyle = '#2a321c'; g.fillRect(0, 10, 128, 4); g.fillRect(0, 50, 128, 4);
  g.fillStyle = '#c8a040'; g.fillRect(26, 16, 10, 12); g.fillRect(92, 16, 10, 12); g.fillRect(58, 18, 12, 14);
  g.fillStyle = '#e8e0c8'; g.font = 'bold 11px Questrial, sans-serif'; g.textAlign = 'center'; g.fillText('PROPERTY OF S.P.C.', 64, 45);
  const T = new THREE.CanvasTexture(c); T.colorSpace = THREE.SRGBColorSpace; T.magFilter = THREE.NearestFilter;
  const m = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.46, 0.5), new THREE.MeshBasicMaterial({ map: T }));
  m.name = 'm73_stash'; return m;
}

export function buildSafehouses(CL) {
  const { S: C, MS, P, INT, PH, DAY, life, scene, ground, caps, fmt } = CL;
  const SV = MS.S; SV.looted ??= {};
  const LST = window.__LST || {};
  const vic = LST.victoria;
  const HOUSES = [
    { id: 'ph504', name: 'Unit 504 — The Penthouse', start: true, price: 0,
      inside: () => !!PH?.state?.inside,
      bed: null,   // original T-sleep (main.js) + 'exhibit-sleep'
      // bedroom = SW of the unit behind the partition (phunit.js BED: x -506..-502, y 292.6..296; bed at -504.4, y0 + 1.2)
      stash: PH ? { x: -503.2, y: 295.3, z: PH.uz, rect: [-505.95, -502.1, 292.65, 295.95] } : null,
      go: () => { PH.enter(P); } },
    vic && { id: 'vic1202', name: '1202 Victoria Ave', price: 1500, gate: { lanewatch: 25 },
      inside: () => INT?.inside === vic,
      // listings.js: upper floor UZ = 2.7, three bedrooms with beds at u = 2.0 / 6.2 / 10.35, v = 7.0
      bed: { area: (x, y, z) => INT?.inside === vic && z > vic.O.h + 2.0 && [2.0, 6.2, 10.35].some(u => Math.hypot(x - (vic.O.x + u), y - (vic.O.y + 7.0)) < 1.9) },
      // master bedroom (u 0..4), foot of the bed, clear of the dresser at u 0.35 / v 4.3
      stash: { x: vic.O.x + 2.0, y: vic.O.y + 5.35, z: vic.O.h + 2.7, rect: [vic.O.x + 0.1, vic.O.x + 3.9, vic.O.y + 3.3, vic.O.y + 7.9] },
      claimAt: { x: vic.door.x - 1.8, y: vic.door.y + 1.6 }, signAt: [vic.door.x - 3.4, vic.door.y + 2.6],
      go: () => INT.swapIn(vic, vic.spawn) },
  ].filter(Boolean);
  for (const h of HOUSES) if (h.start) C.safe[h.id] ??= { owned: true, t: Date.now() };
  const owned = (h) => !!C.safe[h.id]?.owned;
  const repOk = (h) => Object.entries(h.gate || {}).every(([f, v]) => (SV.rep?.[f] || 0) >= v);

  function markSlept(h) { C.home = h.id; C.slept = Date.now(); C.heat = 0; CL.save(); CL.pop(`Game saved — ${h.name} is home`, '#ffe2a0'); }
  // Unit 504: the original T-sleep fires 'exhibit-sleep'; Victoria fires the same event from its own sleep below
  addEventListener('exhibit-sleep', () => { const h = HOUSES.find(h => h.inside()); if (h && owned(h)) setTimeout(() => markSlept(h), 1200); });
  function sleep(h) {   // same feel + rules as main.js sleepInUnit (fade, 'zzz', +6 h, night sleeps wake 08:00, heal + mend injuries)
    if (CL._sleeping) return; CL._sleeping = true;
    let f = document.getElementById('sleepfade'); if (!f) { f = document.createElement('div'); f.id = 'sleepfade'; f.style.cssText = 'position:fixed;inset:0;background:#000;opacity:0;transition:opacity 1.2s;pointer-events:none;z-index:50;display:flex;align-items:center;justify-content:center;color:#d8d0c0;font:600 28px Questrial,sans-serif;letter-spacing:4px'; document.body.appendChild(f); }
    f.textContent = 'zzz'; requestAnimationFrame(() => (f.style.opacity = '1'));
    setTimeout(() => { const from = DAY?.h ?? 11, to = from < 6 ? 8 : from >= 20 ? 8 + 24 : from + 6; DAY?.set?.(to % 24); if (life) { life.hp = 100; life.dead = false; } P.cripple = {}; P.winded = false;
      dispatchEvent(new CustomEvent('exhibit-sleep', { detail: { from, to: DAY?.h } }));
      f.textContent = 'Rested · ' + (DAY?.clock?.() || ''); setTimeout(() => { f.style.opacity = '0'; CL._sleeping = false; P.pop?.('Slept it off: full health, injuries mended', 3); }, 1100); }, 1300);
  }
  const stashC = {};
  for (const h of HOUSES) {
    if (h.bed) CL.addAct({ key: 'KeyT', label: 'T — sleep (heal + save)', area: h.bed.area, when: () => owned(h), do: () => sleep(h) });
    if (h.stash) {
      const id = 'stash:' + h.id; SV.looted[id] ??= [];
      const fsp = CL.findSpot({ x: h.stash.x, y: h.stash.y, z: h.stash.z, rect: h.stash.rect, maxR: 2.4 }), sp = fsp || { x: h.stash.x, y: h.stash.y, yaw: 0 };
      Object.assign(h.stash, sp); h.stashFound = !!fsp;
      const m = lockerMesh(); m.position.copy(V(sp.x, sp.y, h.stash.z + 0.23)); m.rotation.y = sp.yaw; m.visible = false; scene.add(m); h.mesh = m;
      CL.col?.addBox(sp.x, sp.y, 0.95, 0.5, sp.yaw, { zTop: h.stash.z + 0.46, zBot: h.stash.z - 0.2, kind: 'bench' });
      stashC[h.id] = { id, kind: 'stash', name: 'Stash Footlocker', x: h.stash.x, y: h.stash.y, z: h.stash.z };
      CL.addAct({ x: h.stash.x, y: h.stash.y, z: h.stash.z, r: 1.9, label: () => CL.tune ? 'E — open Stash · B — board bench' : 'E — open Stash (safe storage)', when: () => owned(h) && h.inside(),
        keys: { KeyB: () => CL.tune?.openBench() }, do: () => { const c = stashC[h.id]; c.seen = 999; window.__INV?.loot(c, SV.looted[id], () => { CL.save(); }); } });
    }
    if (h.claimAt) {
      h.sign = CL.sign('FOR SALE', ['Bridge City Realty Ltd.', `${fmt(h.price)} caps · E to claim`, 'Lane Watch members only'], h.signAt[0], h.signAt[1], 0);
      CL.addAct({ x: h.claimAt.x, y: h.claimAt.y, r: 2.4, when: () => !owned(h) && !INT?.inside,
        label: () => !repOk(h) ? `${h.name} — Lane Watch must be Friendly to sell to you` : caps.can(h.price) ? `E — Claim ${h.name} (${fmt(h.price)} caps)` : `${h.name} — ${fmt(h.price)} caps (you have ${fmt(caps.get())})`,
        do: () => { if (!repOk(h)) { CL.pop('Lane Watch won\'t sign the deed over yet', '#ff8060'); return; } if (!caps.spend(h.price)) { CL.pop('Not enough caps', '#ff8060'); return; }
          C.safe[h.id] = { owned: true, t: Date.now() }; CL.save(); if (h.sign) h.sign.visible = false; CL.pop(`SAFEHOUSE CLAIMED — ${h.name}`, '#ffe2a0'); } });
      if (owned(h)) h.sign.visible = false;
    }
  }
  // death → wake up in the last bed you slept in (only once you have slept somewhere; the prisoner intro / first spawn are untouched)
  if (life?.respawn) { const r0 = life.respawn; life.respawn = (...a) => { const out = r0(...a); const h = HOUSES.find(h => h.id === C.home); if (h && owned(h) && C.slept) { try { h.go(); CL.pop(`You came to in ${h.name}`, '#ffe2a0'); } catch (er) { console.warn('safe respawn', er); } } return out; }; }
  return { HOUSES, owned, sleep, markSlept, stash: stashC,
    update() { for (const h of HOUSES) if (h.mesh) h.mesh.visible = owned(h) && h.inside(); } };
}
