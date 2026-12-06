// m73 (owner t484u, "very similar to HOOD, but mostly ours"): the crime & life-sim layer. Core services shared by every sub-system:
//  · S.crime save slice inside the campaign save (MS.S), bottle caps through SV.cash only (Jones Soda world, Fallout money)
//  · world "E — action" prompts (point or area, when() gates); they yield to containers.js / doortrans.js targets so E never
//    double-fires, and they hide while driving, in the inventory, in dialogue or during a door transition
//  · a black fade for sleeping / scene changes (NOT used for doors: doors always play doortrans in full)
// Sub-systems: m73a safehouses.js (beds, stashes, claimable homes). m73b..f add businesses, break-ins, turf + heat, tuning, co-op.
import * as THREE from 'three';
import { V } from './world.js';
import { buildSafehouses } from './safehouses.js';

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
  const acts = []; let target = null;
  const busy = () => P.driving || window.__INV?.open || MS.blocking || window.__DOORT?.active || P.paused || P.mode === 'skate' && Math.abs(P.v || 0) > 2;
  function near(a) {
    if (a.when && !a.when()) return -1;
    if (a.area) return a.area(P.p.x, P.p.y, P.z) ? 0.5 : -1;
    const dx = a.x - P.p.x, dy = a.y - P.p.y; if (Math.abs(dx) > 4 || Math.abs(dy) > 4) return -1;
    const d = Math.hypot(dx, dy); if (d > (a.r || 1.6)) return -1;
    if (a.z != null && Math.abs(a.z - P.z) > 2.2) return -1; return d;
  }
  function tick() {
    target = null;
    if (!busy() && !window.__CONT?.target && !window.__DOORT?.target) { let bd = 1e9; for (const a of acts) { const d = near(a); if (d >= 0 && d < bd) { bd = d; target = a; } } }
    if (!target) { el.style.display = 'none'; return; }
    const t = typeof target.label === 'function' ? target.label() : target.label; el.textContent = t; el.style.display = 'block';
  }
  addEventListener('keydown', (e) => {
    if (e.code !== 'KeyE' || e.repeat || !target || busy() || window.__CONT?.target || window.__DOORT?.target) return;
    e.stopImmediatePropagation(); e.preventDefault(); const a = target; target = null; el.style.display = 'none';
    try { a.do(); } catch (er) { console.warn('crime act', er); }
  }, true);
  const CL = {
    S: C, MS, P, caps, fmt, acts, life, DAY, INT, PH, scene, ground,
    get target() { return target; },
    addAct(a) { acts.push(a); return a; },
    pop: (t, c) => MS.pop?.(t, c),
    save: () => MS.save(),
    blackout(fn, hold = 900) { fade.style.opacity = '1'; setTimeout(() => { try { fn(); } catch (er) { console.warn('crime fade', er); } setTimeout(() => fade.style.opacity = '0', hold); }, 650); },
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
  return { CL, update(dt) { tick(); CL.safe?.update?.(dt); } };
}
