// Capture hooks for trailers / footage:
//  ?record          -> records keyboard + mouse-look + clicks against game time; window.__REC.dump() returns the timeline JSON
//  __REPLAY.play(tl) -> drives the player from a timeline [{t, k:'down'|'up', code} | {t, k:'look', dx, dy} | {t, k:'click'} | {t, k:'call', fn}]
//  __CINE.path(keys, {ease, loop}) -> free cinematic camera along keys [{t, pos:[x,y,h], look:[x,y,h]}] (h = metres above ground)
//  ?fixed           -> fixed 1/30 s timestep (deterministic, frame-perfect capture); combine with ?seed=N and ?clean (no HUD)
import * as THREE from 'three';
import { V } from './world.js';
export function makeCapture({ input, ground }) {
  const q = new URLSearchParams(location.search);
  const REC = { on: q.has('record'), t: 0, tl: [] };
  if (REC.on) {
    addEventListener('keydown', e => { if (!e.repeat && !e.synthetic) REC.tl.push({ t: +REC.t.toFixed(3), k: 'down', code: e.code }); }, true);
    addEventListener('keyup', e => { if (!e.synthetic) REC.tl.push({ t: +REC.t.toFixed(3), k: 'up', code: e.code }); }, true);
    addEventListener('mousedown', e => { if (e.button === 0 && !e.synthetic) REC.tl.push({ t: +REC.t.toFixed(3), k: 'click' }); }, true);
    addEventListener('mousemove', e => { if (document.pointerLockElement && (e.movementX || e.movementY)) REC.tl.push({ t: +REC.t.toFixed(3), k: 'look', dx: e.movementX, dy: e.movementY }); }, true);
  }
  REC.dump = () => JSON.stringify(REC.tl);
  const RP = { tl: null, i: 0, t: 0 };
  const fire = (ev) => {
    if (ev.k === 'down' || ev.k === 'up') { const e = new KeyboardEvent(ev.k === 'down' ? 'keydown' : 'keyup', { code: ev.code, key: ev.code, bubbles: true }); e.synthetic = true; document.body.dispatchEvent(e); }
    else if (ev.k === 'look') { input.look.x += ev.dx; input.look.y += ev.dy; input.lookT = performance.now(); }
    else if (ev.k === 'click') { const e = new MouseEvent('mousedown', { button: 0, bubbles: true }); e.synthetic = true; window.dispatchEvent(e); setTimeout(() => window.dispatchEvent(new MouseEvent('mouseup', { button: 0 })), 60); }
    else if (ev.k === 'call') ev.fn?.();
  };
  const REPLAY = { play(tl, onDone) { RP.tl = tl.slice().sort((a, b) => a.t - b.t); RP.i = 0; RP.t = 0; RP.done = onDone; }, stop() { RP.tl = null; }, get playing() { return !!RP.tl; } };
  const CINE = { active: false, keys: null, t: 0, opts: {},
    path(keys, opts = {}) { this.keys = keys; this.t = 0; this.opts = opts; this.active = true; }, stop() { this.active = false; },
    apply(camera, dt) {
      const K = this.keys; this.t += dt; let T = this.t; const end = K[K.length - 1].t; if (T > end) { if (this.opts.loop) T = this.t = T % end; else { T = end; if (this.opts.hold === false) this.active = false; } }
      let i = 0; while (i < K.length - 2 && K[i + 1].t < T) i++;
      const a = K[i], b = K[Math.min(i + 1, K.length - 1)], u = b.t > a.t ? (T - a.t) / (b.t - a.t) : 0, s = this.opts.ease === false ? u : u * u * (3 - 2 * u);
      const P = (k, w) => { const p = k[w]; return V(p[0], p[1], ground.at(p[0], p[1]) * (p[3] === 'abs' ? 0 : 1) + p[2]); };
      const pa = P(a, 'pos'), pb = P(b, 'pos'), la = P(a, 'look'), lb = P(b, 'look');
      camera.position.copy(pa.lerp(pb, s)); camera.lookAt(la.lerp(lb, s));
    } };
  return { REC, REPLAY, CINE, tick(dt) { REC.t += dt; if (RP.tl) { RP.t += dt; while (RP.i < RP.tl.length && RP.tl[RP.i].t <= RP.t) fire(RP.tl[RP.i++]); if (RP.i >= RP.tl.length) { const d = RP.done; RP.tl = null; d && d(); } } } };
}
