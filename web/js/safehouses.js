// m73a SAFEHOUSES (HOOD-style claimable homes, our canon): own a place → bed (sleep = save, full HP, wake at 11:00 — the day always
// starts bright — clears military heat, becomes your respawn), a footlocker STASH (persistent, the Tarkov transfer UI), decor.
//  · Unit 504, The Penthouse (212 10th St E) — yours from the start (already "home"); decor = the existing KayKit editor.
//  · 1202 Victoria Ave (Buena Vista character home, listings.js) — claim for 1,500 caps; Lane Watch turf, so Lane Watch must
//    be Friendly (rep ≥ 25). FOR SALE sign on the lawn (Bridge City Realty Ltd. is fictional).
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
      // bedroom = SW of the unit behind the partition (phunit.js BED: x < -502, y < 296)
      bed: { area: (x, y, z) => PH?.state?.inside && x > -506 && x < -502.1 && y > 292.7 && y < 295.9 },
      stash: PH ? { x: -496.0, y: 299.7, z: PH.uz, yaw: 0 } : null,
      go: () => { PH.enter(P); } },
    vic && { id: 'vic1202', name: '1202 Victoria Ave', price: 1500, gate: { lanewatch: 25 },
      inside: () => INT?.inside === vic,
      bed: { area: (x, y, z) => INT?.inside === vic && z > vic.O.h + 2.0 },   // any room on the 2nd level (3 bedrooms)
      stash: { x: vic.O.x + 12.4, y: vic.O.y + 1.0, z: vic.O.h, yaw: 0 },
      claimAt: { x: vic.door.x - 1.8, y: vic.door.y + 1.6 }, signAt: [vic.door.x - 3.4, vic.door.y + 2.6],
      go: () => INT.swapIn(vic, vic.spawn) },
  ].filter(Boolean);
  for (const h of HOUSES) if (h.start) C.safe[h.id] ??= { owned: true, t: Date.now() };
  const owned = (h) => !!C.safe[h.id]?.owned;
  const repOk = (h) => Object.entries(h.gate || {}).every(([f, v]) => (SV.rep?.[f] || 0) >= v);

  function sleep(h) {
    CL.blackout(() => {
      C.home = h.id; C.slept = Date.now(); C.heat = 0;
      if (life) life.hp = Math.max(life.hp, 100);
      DAY?.set?.(11); SV.clock = 11; CL.save();
      CL.pop(`Slept at ${h.name} — 11:00, game saved`, '#ffe2a0');
    }, 1200);
  }
  const stashC = {};
  for (const h of HOUSES) {
    CL.addAct({ label: () => `E — Sleep (save · ${h.name})`, area: h.bed.area, when: () => owned(h), do: () => sleep(h) });
    if (h.stash) {
      const id = 'stash:' + h.id; SV.looted[id] ??= [];
      const m = lockerMesh(); m.position.copy(V(h.stash.x, h.stash.y, h.stash.z + 0.23)); m.rotation.y = h.stash.yaw; m.visible = false; scene.add(m); h.mesh = m;
      stashC[h.id] = { id, kind: 'stash', name: 'Stash Footlocker', x: h.stash.x, y: h.stash.y, z: h.stash.z };
      CL.addAct({ x: h.stash.x, y: h.stash.y, z: h.stash.z, r: 1.5, label: 'E — open Stash (safe storage)', when: () => owned(h) && h.inside(),
        do: () => { const c = stashC[h.id]; c.seen = 999; window.__INV?.loot(c, SV.looted[id], () => { CL.save(); }); } });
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
  return { HOUSES, owned, sleep, stash: stashC,
    update() { for (const h of HOUSES) if (h.mesh) h.mesh.visible = owned(h) && h.inside(); } };
}
