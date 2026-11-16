// Unified input: keyboard + mouse (pointer lock) + gamepad. GTA-style on foot, Skate-style "flick-it" on the board.
// Flick-it: on the board, hold RIGHT MOUSE (or use the gamepad right stick) and move the mouse/stick:
//   down -> up = Ollie · down -> up-left = Kickflip · down -> up-right = Heelflip · down -> left = Pop shove-it · down -> right = 360 flip
export class Input {
  constructor(canvas) {
    this.keys = new Set(); this.look = { x: 0, y: 0 }; this.lookT = -10; this.rmb = false; this.lmb = false;
    this.flick = { x: 0, y: 0, src: null }; this.pad = null; this.padPrev = {}; this.locked = false; this.canvas = canvas;
    this.edges = [];   // queued actions: {a:'jump'|'board'|'pause'|'tab'|...}
    addEventListener('keydown', e => {
      if (['Tab', 'Space', 'ArrowUp', 'ArrowDown'].includes(e.code)) e.preventDefault();
      if (e.repeat) return; this.keys.add(e.code);
    });
    addEventListener('keyup', e => { this.keys.delete(e.code); if (e.code === 'Tab') e.preventDefault(); });
    canvas.addEventListener('mousedown', e => {
      if (!this.locked && !this.noLock) { canvas.requestPointerLock?.(); }
      if (e.button === 2) this.rmb = true; if (e.button === 0) this.lmb = true;
    });
    addEventListener('mouseup', e => { if (e.button === 2) this.rmb = false; if (e.button === 0) this.lmb = false; });
    canvas.addEventListener('contextmenu', e => e.preventDefault());
    addEventListener('mousemove', e => {
      if (!this.locked) return;
      if (this.rmb && this.flickMode) { const c = clampLen(this.flick.x + e.movementX * 0.012, this.flick.y + e.movementY * 0.012); this.flick.x = c.x; this.flick.y = c.y; this.flick.src = 'mouse'; this.flickT = performance.now(); }
      else { const o = window.__OPTS || {}, k = o.sens || 1; this.look.x += e.movementX * k; this.look.y += e.movementY * k * (o.invY ? -1 : 1); this.lookT = performance.now(); }
    });
    document.addEventListener('pointerlockchange', () => { this.locked = document.pointerLockElement === canvas; if (!this.locked) this.onUnlock?.(); });
    addEventListener('gamepadconnected', e => { this.padIndex = e.gamepad.index; this.onPad?.(e.gamepad.id); });
  }
  poll(dt) {
    // mouse flick stick slowly recentres when the mouse stops
    if (this.flick.src === 'mouse' && performance.now() - (this.flickT || 0) > 120) { const k = Math.max(0, 1 - dt * 6); this.flick.x *= k; this.flick.y *= k; }
    if (!this.rmb && this.flick.src === 'mouse') { this.flick.x = 0; this.flick.y = 0; }
    const pads = navigator.getGamepads ? navigator.getGamepads() : []; const gp = pads && (pads[this.padIndex ?? 0] || [...pads].find(p => p));
    this.pad = null;
    if (gp) {
      const dz = v => !Number.isFinite(v) || Math.abs(v) < 0.15 ? 0 : v,   // odd HID devices report missing/NaN axes: treat as centred
        b = i => !!gp.buttons[i]?.pressed, tr = i => gp.buttons[i]?.value || 0;
      this.pad = { lx: dz(gp.axes[0]), ly: dz(gp.axes[1]), rx: dz(gp.axes[2]), ry: dz(gp.axes[3]), a: b(0), b: b(1), x: b(2), y: b(3), lt: tr(6), rt: tr(7), start: b(9), back: b(8), dl: b(14), dr: b(15), dd: b(13), du: b(12), lb: b(4), rb: b(5), l3: b(10) };
      const p = this.pad, pv = this.padPrev;
      for (const k of ['a', 'b', 'x', 'y', 'start', 'back', 'lb', 'rb', 'dl', 'dr', 'dd', 'du']) { if (p[k] && !pv[k]) this.edges.push({ a: 'pad_' + k }); if (!p[k] && pv[k]) this.edges.push({ a: 'padup_' + k }); }
      this.padPrev = { ...p };
      if (this.flickMode) { this.flick.x = p.rx; this.flick.y = p.ry; this.flick.src = 'pad'; }
      else { this.look.x += p.rx * 900 * dt; this.look.y += p.ry * 600 * dt; if (p.rx || p.ry) this.lookT = performance.now(); }
    }
  }
  // analog move (-1..1), y = forward
  move() {
    const k = this.keys; let x = (k.has('KeyD') || k.has('ArrowRight') ? 1 : 0) - (k.has('KeyA') || k.has('ArrowLeft') ? 1 : 0);
    let y = (k.has('KeyW') || k.has('ArrowUp') ? 1 : 0) - (k.has('KeyS') || k.has('ArrowDown') ? 1 : 0);
    if (this.pad && (this.pad.lx || this.pad.ly)) { x = this.pad.lx; y = -this.pad.ly; }
    return { x, y };
  }
  sprint() { return this.keys.has('ShiftLeft') || this.keys.has('ShiftRight') || !!this.pad?.l3 || (this.pad?.lt > 0.5 && this.flickMode === false); }
  takeLook() { const l = { ...this.look }; this.look.x = 0; this.look.y = 0; return l; }
}
function clampLen(x, y) { const l = Math.hypot(x, y); if (l > 1) { x /= l; y /= l; } return { x, y }; }

// Flick-it gesture recogniser (Skate-style). Feed the stick each frame; returns events.
export class Flick {
  constructor() { this.state = 'idle'; this.t = 0; }
  update(s, dt) {
    const out = [];
    this.t += dt;
    if (this.state === 'idle') { if (s.y > 0.55) { this.state = 'down'; this.t = 0; out.push('crouch'); } }
    else if (this.state === 'down') {
      if (s.y < -0.45) { out.push(s.x < -0.4 ? 'kickflip' : s.x > 0.4 ? 'heelflip' : 'ollie'); this.state = 'cool'; }
      else if (s.x < -0.7 && Math.abs(s.y) < 0.55) { out.push('shoveit'); this.state = 'cool'; }
      else if (s.x > 0.7 && Math.abs(s.y) < 0.55) { out.push('360flip'); this.state = 'cool'; }
      else if (Math.hypot(s.x, s.y) < 0.2 && this.t > 0.6) { out.push('uncrouch'); this.state = 'idle'; }
    } else if (this.state === 'cool') { if (Math.hypot(s.x, s.y) < 0.3) this.state = 'idle'; }
    return out;
  }
}
