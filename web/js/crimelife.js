// m73 (owner t484u, "very similar to HOOD, but mostly ours"): the crime & life-sim layer. Core services shared by every sub-system:
//  · S.crime save slice inside the campaign save (MS.S), bottle caps through SV.cash only (Jones Soda world, Fallout money)
//  · world "E — action" prompts (point or area, when() gates); they yield to containers.js / doortrans.js targets so E never
//    double-fires, and they hide while driving, in the inventory, in dialogue or during a door transition
//  · a black fade for sleeping / scene changes (NOT used for doors: doors always play doortrans in full)
// Sub-systems: m73a safehouses.js (beds, stashes, claimable homes). m73b..f add businesses, break-ins, turf + heat, tuning, co-op.
import * as THREE from 'three';
import { V } from './world.js';
import { buildSafehouses } from './safehouses.js';
import { buildBusinesses } from './business.js';
import { buildBreakIns } from './breakins.js';
import { installCoop } from './coop.js';
import { buildTuning } from './tuning.js';
import { buildTurf } from './turf.js';
import { buildHeat } from './heat.js';

export function installCrimeLife({ scene, ground, player: P, MS, INT, PH, DAY, life }) {
  if (!MS) return null;
  const S = MS.S;
  const C = S.crime ??= { v: 1, safe: {}, home: null, slept: 0, heat: 0, biz: {}, turf: {}, fence: { sold: 0, hot: {} }, board: {} };
  C.safe ??= {}; C.biz ??= {}; C.turf ??= {}; C.fence ??= { sold: 0, hot: {} }; C.board ??= {};
  const caps = {
    get: () => Math.floor(S.cash || 0),
    can: (n) => (S.cash || 0) >= n,
    spend(n) { if ((S.cash || 0) < n) return false; S.cash = (S.cash || 0) - n; MS.save(); return true; },
    add(n) { S.cash = (S.cash || 0) + n; MS.save(); },
  };
  const fmt = (n) => Math.round(n).toLocaleString('en-CA');
  // ---- prompt UI (Questrial, amber so it reads apart from the green container prompt) ----
  const el = document.createElement('div');
  el.style.cssText = 'position:fixed;left:50%;top:62%;transform:translateX(-50%);z-index:22;font-family:Questrial,sans-serif;font-size:16px;color:#ffe2a0;background:rgba(18,12,4,.74);border:1px solid #b08a3a;padding:5px 12px;letter-spacing:1px;display:none;pointer-events:none;white-space:nowrap';
  document.body.appendChild(el);
  const fade = document.createElement('div');
  Object.assign(fade.style, { position: 'fixed', inset: '0', background: '#000', opacity: '0', pointerEvents: 'none', transition: 'opacity 0.6s', zIndex: 41 });
  document.body.appendChild(fade);
  const acts = []; let target = null; let CL = null;
  // m73h prompt-bleed fix: P.pops (the HUD pop-ups) only age inside Player.update, which is skipped while driving (and during holds / fixed cams), so a pop
  // shown in a car (the Vlad's Auto bay hint, 'E — get out') hung on screen until you stepped out. Age them here whenever Player.update did not run.
  { const u0 = P.update; if (typeof u0 === 'function' && !u0.__pops) { P.update = function (...a) { this._upd = 1; return u0.apply(this, a); }; P.update.__pops = true; } }
  const agePops = (dt) => { if (P._upd) { P._upd = 0; return; } if (P.pops?.length) { for (const q of P.pops) q.life -= dt; P.pops = P.pops.filter(q => q.life > 0); } };
  const busy = () => CL?.panelOpen || P.driving || window.__INV?.open || MS.blocking || window.__DOORT?.active || P.paused || P.mode === 'skate' && Math.abs(P.v || 0) > 2;
  function near(a) {
    if (a.when && !a.when()) return -1;
    if (a.area) return a.area(P.p.x, P.p.y, P.z) ? 0.5 : -1;
    const dx = a.x - P.p.x, dy = a.y - P.p.y; if (Math.abs(dx) > 4 || Math.abs(dy) > 4) return -1;
    const d = Math.hypot(dx, dy); if (d > (a.r || 1.6)) return -1;
    if (a.z != null && Math.abs(a.z - P.z) > 2.2) return -1; return d;
  }
  let nearList = [];
  function tick() {
    target = null; nearList = [];
    if (!busy() && !window.__CONT?.target && !window.__DOORT?.target) { for (const a of acts) { const d = near(a); if (d >= 0) nearList.push([d, a]); } nearList.sort((p, q) => p[0] - q[0]); target = nearList[0]?.[1] || null; }
    if (!target) { el.style.display = 'none'; return; }
    // up to two prompts at once when they answer different keys (e.g. "E — open Stash · T — sleep")
    const keysOf = (a) => [...(a.keys ? Object.keys(a.keys) : []), ...(a.do ? [a.key || 'KeyE'] : [])]; const shown = [target], used = new Set(keysOf(target));
    for (const [, a] of nearList) { if (shown.length >= 2) break; if (a !== target && keysOf(a).every(k => !used.has(k))) { shown.push(a); keysOf(a).forEach(k => used.add(k)); } }
    el.textContent = shown.map(a => typeof a.label === 'function' ? a.label() : a.label).join('   ·   '); el.style.display = 'block';
  }
  addEventListener('keydown', (e) => {
    if (e.repeat || !target || busy() || window.__CONT?.target || window.__DOORT?.target) return;
    let fn = null; for (const [, a] of nearList) { fn = a.keys?.[e.code] || (a.do && e.code === (a.key || 'KeyE') ? a.do : null); if (fn) break; } if (!fn) return;
    e.stopImmediatePropagation(); e.preventDefault(); target = null; el.style.display = 'none';
    try { fn(); } catch (er) { console.warn('crime act', er); }
  }, true);
  CL = {
    S: C, panelOpen: false, get col() { return window.__G?.col || INT?.col; }, MS, P, caps, fmt, acts, life, DAY, INT, PH, scene, ground,
    get target() { return target; }, get near() { return nearList.map(p => p[1]); },
    addAct(a) { acts.push(a); return a; },
    pop: (t, c) => MS.pop?.(t, c),
    save: () => MS.save(),
    blackout(fn, hold = 900) { fade.style.opacity = '1'; setTimeout(() => { try { fn(); } catch (er) { console.warn('crime fade', er); } setTimeout(() => fade.style.opacity = '0', hold); }, 650); },
    // free floor spot for a prop of size sx×sy near seed (x,y) at floor z: on the floor (not a bed / table top), clear of every
    // collider by `pad`, preferring snug against a wall and close to the seed. Returns {x, y, yaw} or null.
    findSpot({ x, y, z, rect, sx = 0.95, sy = 0.5, pad = 0.12, step = 0.15, maxR = 3 }) {
      const col = CL.col; if (!col) return { x, y, yaw: 0 };
      const R = Math.hypot(sx, sy) / 2 + pad; let best = null;
      const items = (px, py) => { const s = new Set(); for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1], [0, 0]]) for (const o of col.query(px + a * 1.5, py + b * 1.5)) s.add(o); return s; };
      for (let u = -maxR; u <= maxR + 1e-6; u += step) for (let v = -maxR; v <= maxR + 1e-6; v += step) {
        const px = x + u, py = y + v; if (rect && (px < rect[0] || px > rect[1] || py < rect[2] || py > rect[3])) continue;
        let ok = true; for (const [a, b] of [[0, 0], [-sx / 2, -sy / 2], [sx / 2, -sy / 2], [-sx / 2, sy / 2], [sx / 2, sy / 2]]) { const fz = col.surfaceAt(px + a, py + b, z + 0.4, ground); if (Math.abs(fz - z) > 0.12) { ok = false; break; } }
        if (!ok) continue; let dmin = 1e9, seg = null;
        for (const o of items(px, py)) { if (o.zTop <= z + 0.35 || o.zBot > z + 1.9) continue; let d, cx, cy;
          if (o.t === 0) { const dx = o.bx - o.ax, dy = o.by - o.ay, L2 = dx * dx + dy * dy || 1; let k = ((px - o.ax) * dx + (py - o.ay) * dy) / L2; k = Math.max(0, Math.min(1, k)); cx = o.ax + dx * k; cy = o.ay + dy * k; d = Math.hypot(px - cx, py - cy); }
          else { cx = o.x; cy = o.y; d = Math.hypot(px - o.x, py - o.y) - o.r; }
          if (d < dmin) { dmin = d; seg = o; var bcx = cx, bcy = cy; } }
        if (dmin < R) continue;
        const score = Math.hypot(u, v) * 0.6 + Math.max(0, dmin - R - 0.1) * (CL._snug ?? 1.5); if (!best || score < best.score) best = { x: px, y: py, score, seg, dmin, cx: bcx, cy: bcy };
      }
      if (!best) return null; let yaw = 0; if (best.seg?.t === 0 && best.dmin < R + 0.4) yaw = Math.atan2(best.seg.by - best.seg.ay, best.seg.bx - best.seg.ax);
      let nx = 0, ny = 1; if (best.cx != null) { const L = Math.hypot(best.x - best.cx, best.y - best.cy) || 1; nx = (best.x - best.cx) / L; ny = (best.y - best.cy) / L; }
      return { x: best.x, y: best.y, yaw, nx, ny, wallD: best.dmin, score: best.score };
    },
    sign(text, sub, x, y, yaw = 0, w = 1.4, h = 0.9) {   // painted lawn / window sign on a post (game coords)
      const c = document.createElement('canvas'); c.width = 256; c.height = 160; const g = c.getContext('2d');
      g.fillStyle = '#f2ead6'; g.fillRect(0, 0, 256, 160); g.fillStyle = '#8a1e1a'; g.fillRect(0, 0, 256, 46); g.fillStyle = '#f2ead6';
      g.font = 'bold 30px Questrial, sans-serif'; g.textAlign = 'center'; g.fillText(text, 128, 34); g.fillStyle = '#2a2622'; g.font = '19px Questrial, sans-serif';
      (Array.isArray(sub) ? sub : [sub]).forEach((s, i) => g.fillText(s, 128, 78 + i * 26));
      const T = new THREE.CanvasTexture(c); T.colorSpace = THREE.SRGBColorSpace; T.magFilter = THREE.NearestFilter;
      const grp = new THREE.Group(), z = ground.at(x, y);
      const board = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.04), [0, 0, 0, 0, 0, 0].map((_, i) => i === 4 || i === 5 ? new THREE.MeshBasicMaterial({ map: T }) : new THREE.MeshBasicMaterial({ color: 0xd8d0bc })));
      board.position.y = 0.75 + h / 2; grp.add(board);
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.75 + h, 0.07), new THREE.MeshBasicMaterial({ color: 0x4a3a2a })); post.position.set(-w / 2 + 0.06, (0.75 + h) / 2, -0.03); grp.add(post);
      const post2 = post.clone(); post2.position.x = w / 2 - 0.06; grp.add(post2);
      grp.position.copy(V(x, y, z)); grp.rotation.y = yaw; scene.add(grp); return grp;
    },
  };
  window.__CRIME = CL;
  try { CL.safe = buildSafehouses(CL); } catch (er) { console.warn('safehouses', er); }
  try { CL.biz = buildBusinesses(CL); } catch (er) { console.warn('businesses', er); }
  try { CL.heat = buildHeat(CL); } catch (er) { console.warn('heat', er); }
  try { CL.turf = buildTurf(CL); } catch (er) { console.warn('turf', er); }
  try { CL.tune = buildTuning(CL); } catch (er) { console.warn('tune', er); }
  try { CL.coop = installCoop(CL); } catch (er) { console.warn('coop', er); }
  CL.bi = null; buildBreakIns(CL).then(b => { CL.bi = b; }).catch(er => console.warn('breakins', er));
  return { CL, update(dt) { agePops(dt); tick(); CL.safe?.update?.(dt); CL.biz?.update?.(dt); CL.bi?.update?.(dt); CL.heat?.update?.(dt); CL.turf?.update?.(dt); CL.tune?.update?.(dt); CL.coop?.update?.(dt); } };
}
