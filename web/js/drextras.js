// DR: photo mode (Y), shove (V on foot) and the case files (Dead Rising's main-story clock).
//  Photo mode: a viewfinder + zoom on the normal camera; LMB snaps. Every zombie / survivor / psychopath inside the frame scores PP by
//   genre (Horror for the dead, Brutality for burning / frozen / gibbed ones, Drama for survivors, Outtakes for nothing at all).
//  Shove: knocks the zombies in front of you flat (no damage, 0.9 s cooldown) to open a gap in a crowd.
//  Case files: timed main cases on the wristwatch. Miss a window and the case is lost for good (the sandbox keeps going).
import * as THREE from 'three';
import { sfx } from './dialogue.js';

const CASES = [
  { id: '1-1', name: 'Into the Mall', txt: 'Reach a mall safe room', due: 2, ok: (Q) => Q.safe },
  { id: '1-2', name: 'Trapped', txt: 'Rescue 2 survivors', due: 6, ok: (Q) => Q.saved >= 2 },
  { id: '1-3', name: 'Mall Cop', txt: 'Stop Officer Kowalski at Midtown Plaza', due: 10, ok: (Q) => Q.boss },
  { id: '2-1', name: 'Workbench', txt: 'Know 20 combo cards', due: 16, ok: (Q) => Q.cards >= 20 },
  { id: '2-2', name: 'Head Count', txt: 'Rescue 6 survivors', due: 24, ok: (Q) => Q.saved >= 6 },
  { id: '3-1', name: 'Overtime', txt: 'Reach level 10', due: 36, ok: (Q) => Q.lvl >= 10 },
];

export function installExtras({ P, L, MS, dr, camera: cam0 }) {
  for (const c of window.__MODS?.cases || []) if (!CASES.some(q => q.id === c.id)) CASES.push(c);   // DR T-6: mod case files
  CASES.sort((a, b) => a.due - b.due);
  const CAM = () => cam0 || window.__camera;
  const SV = MS.S; SV.dr ??= {}; const C = SV.dr.cases ??= { t0: null, done: [], lost: [] }; const H = () => window.__DAY?.h ?? 13;
  const st = document.createElement('style'); st.textContent = `#drphoto{position:fixed;inset:6% 9%;border:2px solid rgba(255,255,255,.85);pointer-events:none;display:none;z-index:31}
#drphoto i{position:absolute;width:26px;height:26px;border:3px solid #fff}#drphoto .c{left:50%;top:50%;width:18px;height:18px;margin:-9px;border:2px solid #fff;border-radius:50%}
#drphoto .t{position:absolute;left:10px;top:8px;font:700 13px Questrial,sans-serif;color:#fff;text-shadow:0 1px 2px #000;letter-spacing:1px}#drflash{position:fixed;inset:0;background:#fff;opacity:0;pointer-events:none;z-index:32;transition:opacity .35s}
#drcase{margin-top:3px;color:#f4ecd8}#drcase b{color:#ffd040}#drcase .late{color:#ff7a5a}`; document.head.appendChild(st);
  const vf = document.createElement('div'); vf.id = 'drphoto'; vf.innerHTML = '<i style="left:-3px;top:-3px;border-right:0;border-bottom:0"></i><i style="right:-3px;top:-3px;border-left:0;border-bottom:0"></i><i style="left:-3px;bottom:-3px;border-right:0;border-top:0"></i><i style="right:-3px;bottom:-3px;border-left:0;border-top:0"></i><div class="c"></div><div class="t">PHOTO · LMB snap · Y exit</div>'; document.body.appendChild(vf);
  const fl = document.createElement('div'); fl.id = 'drflash'; document.body.appendChild(fl);
  let photo = false, fov0 = null, snapT = 0; const api = { CASES, C, get photo() { return photo; } };
  function setPhoto(on) { const camera = CAM(); if (!camera) return; photo = on; vf.style.display = on ? 'block' : 'none'; if (on) { fov0 = camera.fov; camera.fov = Math.max(28, fov0 * 0.62); } else if (fov0) camera.fov = fov0; camera.updateProjectionMatrix(); }
  const fr = new THREE.Frustum(), pm = new THREE.Matrix4(), v3 = new THREE.Vector3();
  function snap() { const camera = CAM(); if (snapT > 0 || !camera) return null; snapT = 1.0; fl.style.transition = 'none'; fl.style.opacity = 0.85; requestAnimationFrame(() => { fl.style.transition = 'opacity .35s'; fl.style.opacity = 0; }); sfx?.('thud', 0.3);
    camera.updateMatrixWorld(); pm.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse); fr.setFromProjectionMatrix(pm); const g = { Horror: 0, Brutality: 0, Drama: 0, Psycho: 0 }; let n = 0;
    const seen = (o) => { o.getWorldPosition(v3); v3.y += 1.0; const d = v3.distanceTo(camera.position); return d < 28 && fr.containsPoint(v3) ? d : null; };
    for (const z of L.zombies) { if (!z.parent || !z.visible) continue; const u = z.userData, d = seen(z); if (d == null) continue; const close = d < 7 ? 2 : 1;
      if (u.boss) { if (!u.dead) g.Psycho += 600; continue; } n++; if (u.burnT > 0 || u.frozenT > 0 || u.ice || (u.dead && u.lost)) g.Brutality += 90 * close; else g.Horror += (u.dead ? 70 : 45) * close; }
    for (const s of dr.esc?.list || []) { if (s.state === 'saved' || s.state === 'dead' || !s.g.parent) continue; const d = seen(s.g); if (d != null) g.Drama += s.state === 'grabbed' ? 400 : 160; }
    const tot = Math.round(Object.values(g).reduce((a, b) => a + b, 0) * (n >= 10 ? 1.5 : 1)); const top = Object.entries(g).sort((a, b) => b[1] - a[1])[0];
    if (tot > 0) { dr.addPP?.(tot, 'PHOTO · ' + (top[0] === 'Psycho' ? 'PSYCHO' : top[0].toUpperCase()) + (n >= 10 ? ' · CROWD x1.5' : '')); } else MS.pop?.('Outtake', '#c8b890');
    api.last = { tot, g, n }; return api.last; }
  api.snap = snap; api.setPhoto = setPhoto;
  // shove
  let shoveT = 0;
  function shove() { if (shoveT > 0 || P.mode !== 'walk' || P.driving || P.grabbed || P.downed) return 0; shoveT = 0.9; const fx = Math.cos(P.yaw), fy = Math.sin(P.yaw); let k = 0;
    for (const z of L.zombies) { const u = z.userData; if (u.dead || u.boss || !z.parent) continue; const dx = u.x - P.p.x, dy = u.y - P.p.y, d = Math.hypot(dx, dy) || 1; if (d > 2.3 || Math.abs((u.zFn ? u.zFn(u.x, u.y) : z.position.y) - P.z) > 1.6) continue; if ((dx * fx + dy * fy) / d < 0.35) continue;
      u.kb = { x: dx / d * 6.5, y: dy / d * 6.5 }; u.kdT = 1.3; u.biteT = Math.max(u.biteT || 0, 1.2); k++; }
    P.oneShot?.('Hit_Knockback', 0.25, 0.05); sfx?.('thud', k ? 0.7 : 0.25); if (k) MS.pop?.(k > 1 ? `SHOVE x${k}` : 'SHOVE', '#f4ecd8'); return k; }
  api.shove = shove;
  addEventListener('keydown', (e) => { if (e.repeat || MS.blocking || window.__INV?.open) return;
    if (e.code === 'KeyY') { if (P.driving) return; setPhoto(!photo); e.preventDefault(); }
    else if (e.code === 'KeyV' && !P.driving) { if (photo) setPhoto(false); shove(); } });
  addEventListener('mousedown', (e) => { if (!photo || e.button !== 0) return; e.stopImmediatePropagation(); e.preventDefault(); snap(); }, true);
  // case files on the wristwatch
  const watch = document.getElementById('drwatch'); const cl = document.createElement('div'); cl.id = 'drcase'; watch?.appendChild(cl);
  function q() { const D = dr.D || {}; return { safe: !!window.__MALLS?.safe?.some?.((s) => s.has?.(P.p.x, P.p.y)) || !!C.safe, saved: (SV.dr.esc?.saved || []).length, boss: SV.dr.boss?.kowalski === 'dead', cards: (D.cards || []).filter(id => !window.__REG?.combos?.find(c => c.id === id)?.mod).length, lvl: D.lvl || 1, kills: dr.feel?.K?.kills || 0, pp: D.pp || 0 }; }
  let ct = 0;
  function tickCases(dt) { if (snapT > 0) snapT -= dt; if (shoveT > 0) shoveT -= dt; if (photo && (P.driving || MS.blocking)) setPhoto(false);
    if ((ct += dt) < 0.5) return; ct = 0; if (C.t0 == null) C.t0 = H(); if (!C.safe && window.__G?.LIFE && (P.p.y < -20000) && window.__DR?.benches?.some?.(b => Math.hypot(b.x - P.p.x, b.y - P.p.y) < 30)) C.safe = true;
    const h = H() - C.t0, Q = q(); let cur = null;
    for (const c of CASES) { if (C.done.includes(c.id) || C.lost.includes(c.id)) continue; if (c.ok(Q)) { C.done.push(c.id); dr.banner?.(`CASE ${c.id} COMPLETE`, c.name); dr.addPP?.(2000, 'CASE ' + c.id); MS.save?.(); continue; }
      if (h > c.due) { C.lost.push(c.id); dr.banner?.(`CASE ${c.id} LOST`, 'The truth slipped away into the dark…'); MS.save?.(); continue; } cur ??= c; }
    if (cl) { if (cur) { const left = cur.due - h, hh = Math.floor(left), mm = Math.floor((left - hh) * 60); cl.innerHTML = `<b>CASE ${cur.id}</b> ${cur.txt} <span class="${left < 1 ? 'late' : ''}">${hh}:${String(mm).padStart(2, '0')}</span>`; } else cl.innerHTML = `<b>CASES</b> ${C.done.length}/${CASES.length} solved`; }
    api.cur = cur; }
  (window.__TICKS ||= []).push(tickCases); return api;
}
