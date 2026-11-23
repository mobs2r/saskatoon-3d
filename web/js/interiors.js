// Walkable INTERIORS behind GTA-style yellow markers (theatre, stores). Each interior is built once in an off-map "pocket"
// (x ≥ 4200, ~300 m up, like the cutscene sets) and shown only while you are inside: walk into the street marker -> quick fade ->
// you're in the lobby; walk into a labelled exit marker -> fade -> back out on the sidewalk (or onto a roof). Interiors use real
// colliders + platforms, so the third-person camera, parkour and shooting behave exactly as outside.
import * as THREE from 'three';
import { V, boxPlatform } from './world.js';
import { PSX, psxMaterial } from './psx.js';

export function canvasTex(w, h, draw, rep = true) { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; t.generateMipmaps = true; if (rep) t.wrapS = t.wrapT = THREE.RepeatWrapping; return t; }
export function noise(g, w, h, n, a) { for (let i = 0; i < n; i++) { g.fillStyle = `rgba(${Math.random() < 0.5 ? '0,0,0' : '255,255,255'},${Math.random() * a})`; g.fillRect(Math.random() * w, Math.random() * h, 1 + Math.random() * 2, 1 + Math.random() * 2); } }
// a floating Questrial label (sprite) — used over exit markers and shop counters
export function label(text, sub, color = '#ffd21a') {
  const c = document.createElement('canvas'); c.width = 512; c.height = 128; const g = c.getContext('2d');
  g.fillStyle = 'rgba(0,0,0,0.55)'; g.beginPath(); g.roundRect ? g.roundRect(8, 8, 496, 112, 18) : g.rect(8, 8, 496, 112); g.fill();
  g.fillStyle = color; g.font = 'bold 46px Questrial'; g.textAlign = 'center'; g.fillText(text, 256, sub ? 62 : 80); if (sub) { g.fillStyle = '#e8e8e8'; g.font = '28px Questrial'; g.fillText(sub, 256, 102); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, depthTest: false, transparent: true, fog: false })); s.scale.set(1.6, 0.4, 1); s.renderOrder = 998; return s;
}
let markerMat = null;
export function yellowMarker(r = 0.6) {
  const grp = new THREE.Group();
  markerMat ??= new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { uTime: PSX.uniforms.uTime },
    vertexShader: 'varying float vY; void main(){ vY = position.y + 0.55; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
    fragmentShader: 'uniform float uTime; varying float vY; void main(){ float a = (1.0 - vY) * (0.32 + 0.1 * sin(uTime * 3.0)); gl_FragColor = vec4(1.0, 0.86, 0.1, a); }' });
  const cyl = new THREE.Mesh(new THREE.CylinderGeometry(r, r, 1.0, 20, 1, true), markerMat); cyl.position.y = 0.55; grp.add(cyl);
  const ring = new THREE.Mesh(new THREE.RingGeometry(r * 0.85, r, 24).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xffd21a, transparent: true, opacity: 0.8, depthWrite: false })); ring.position.y = 0.03; grp.add(ring);
  const arrow = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.4, 4).rotateX(Math.PI), new THREE.MeshBasicMaterial({ color: 0xffd21a })); arrow.position.y = 1.6; grp.add(arrow); grp.userData.arrow = arrow;
  grp.traverse(o => o.frustumCulled = false); return grp;
}

// NO-GUN ZONES (reusable): interiors with noGuns (Klaus Veen's Club, the Broadway Theatre, Stan's back room) and any outdoor
// circle registered with NoGun.addArea(). Inside one the player's guns are holstered and firing is blocked (missions.fire checks
// NoGun.active()), with a HUD notice on entry. Melee/skate tricks still work; NPCs inside don't fight.
export const NoGun = {
  zone: null, areas: [], el: null,
  set(name) { if (name === this.zone) return; this.zone = name; window.__NOGUN = !!name; this.notice(name ? `WEAPONS HOLSTERED — ${name} is a no-gun zone` : null); },
  addArea(x, y, r, name) { this.areas.push({ x, y, r, name }); },
  active() { return !!this.zone; },
  tick(P) { if (window.__INT?.inside) return; const a = this.areas.find(a => Math.hypot(P.p.x - a.x, P.p.y - a.y) < a.r); this.set(a ? a.name : null); },
  notice(t) { if (!this.el) { this.el = document.createElement('div'); Object.assign(this.el.style, { position: 'fixed', left: '50%', top: '14%', transform: 'translateX(-50%)', font: '600 18px Questrial', color: '#ffd21a', background: 'rgba(0,0,0,0.6)', padding: '8px 16px', borderRadius: '6px', zIndex: 30, transition: 'opacity 0.4s', pointerEvents: 'none' }); document.body.appendChild(this.el); }
    if (!t) { this.el.style.opacity = '0'; return; } this.el.textContent = t; this.el.style.opacity = '1'; clearTimeout(this._t); this._t = setTimeout(() => this.el.style.opacity = '0', 3200); },
};
window.__NoGun = NoGun;
let POCKET_X = 4200;
export class Interiors {
  constructor({ scene, ground, col, player }) {
    Object.assign(this, { scene, ground, col, player }); this.list = []; this.inside = null; this.cool = 0; this.markers = [];
    this.fade = document.createElement('div'); Object.assign(this.fade.style, { position: 'fixed', inset: '0', background: '#000', opacity: '0', pointerEvents: 'none', transition: 'opacity 0.22s', zIndex: 40 }); document.body.appendChild(this.fade);
    window.__INT = this;
  }
  // def: { id, name, door:{x,y,z?}, out:{x,y,yaw}, size:[U,V], build(K, def) -> { spawn:[u,v,yaw,z?], exits:[{u,v,z?,label,sub,to?}], ceil } }
  add(def) {
    const O = { x: POCKET_X, y: -30000, h: 300 }; POCKET_X += Math.max(60, (def.size?.[0] || 40) + 20); def.O = O;
    const g = new THREE.Group(); g.visible = false; g.name = 'int_' + def.id; this.scene.add(g); def.g = g;
    const K = this.kit(def); const r = def.build(K, def) || {}; Object.assign(def, r);
    // street marker (+ label) at the door
    const dz = def.door.z ?? this.ground.at(def.door.x, def.door.y); const m = yellowMarker(); if (def.noStreet) m.visible = false; m.position.copy(V(def.door.x, def.door.y, dz + 0.02)); this.scene.add(m);
    const lb = label(def.name, def.sub || 'ENTER'); lb.position.y = 2.25; m.add(lb); def.street = { m, x: def.door.x, y: def.door.y, z: dz };
    this.markers.push(m);
    for (const e of def.exits || []) { const mk = yellowMarker(0.55), z = O.h + (e.z || 0); mk.position.copy(V(O.x + e.u, O.y + e.v, z + 0.02)); g.add(mk); const l = label(e.label || 'EXIT', e.sub || 'TO STREET'); l.position.y = 2.2; mk.add(l); e.m = mk; e.wx = O.x + e.u; e.wy = O.y + e.v; e.wz = z; this.markers.push(mk); }
    for (const a of def.alsoIn || []) { const mk = yellowMarker(), z = a.z ?? this.ground.at(a.x, a.y); mk.position.copy(V(a.x, a.y, z + 0.02)); this.scene.add(mk); const l = label(a.label || def.name, a.sub || 'ENTER'); l.position.y = 2.25; mk.add(l); a.m = mk; a.wz = z; this.markers.push(mk); }
    // M9e (t370u): Fallout-style doors replace the walk-in markers. Look at the door, E — the Resident Evil door transition plays
    // (doortrans.js, never skippable) and the cell swaps mid-way. Markers stay in the scene graph (hidden) for the old shot presets.
    const type = def.doorType || 'glass', Q = (window.__DOORQ ||= []);
    m.visible = false; if (!def.noStreet) Q.push({ x: def.door.x, y: def.door.y, z: dz, name: def.name, type, go: () => this.swapIn(def), when: () => !this.inside });
    for (const a of def.alsoIn || []) { a.m.visible = false; Q.push({ x: a.x, y: a.y, z: a.wz, name: a.label || def.name, type: a.doorType || type, go: () => this.swapIn(def, a.spawn), when: () => !this.inside }); }
    const cx = (def.size?.[0] || 20) / 2, cy = (def.size?.[1] || 20) / 2;
    for (const e of def.exits || []) { e.m.visible = false; const ang = Math.atan2(cy - e.v, cx - e.u); if (e.noLeaf) { Q.push({ x: e.wx, y: e.wy, z: e.wz, name: e.label || 'Exit', prompt: `E — ${e.label || 'Exit'}${e.sub ? ' · ' + e.sub.toLowerCase() : ''}`, title: e.label || 'OUTSIDE', type: e.doorType || type, go: () => this.swapOut(def, e.to), when: () => this.inside === def }); continue; }   // m24: ladder exits (sewers) draw their own fixture
      // a door leaf + frame standing just behind the exit spot (facing into the room)
      const dg = new THREE.Group(), dm = new THREE.MeshBasicMaterial({ color: { glass: 0x3a3226, wood: 0x8a5a34, steel: 0x6a6e70, theatre: 0x7a2a1e, club: 0x16161a, french: 0xf0ebe0 }[e.doorType || type] || 0x6a5a4a }), fr = new THREE.MeshBasicMaterial({ color: 0xd8d0b8 });
      const leaf = new THREE.Mesh(new THREE.BoxGeometry(0.06, 2.05, 0.92), dm); leaf.position.y = 1.025; dg.add(leaf); for (const sz of [-0.5, 0.5]) { const f = new THREE.Mesh(new THREE.BoxGeometry(0.12, 2.15, 0.08), fr); f.position.set(0, 1.075, sz); dg.add(f); } { const f = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.08, 1.08), fr); f.position.y = 2.13; dg.add(f); }
      const kn = new THREE.Mesh(new THREE.SphereGeometry(0.035, 8, 6), new THREE.MeshBasicMaterial({ color: 0xc8a040 })); kn.position.set(0.05, 1.0, 0.35); dg.add(kn);
      dg.position.copy(V(e.wx - Math.cos(ang) * 0.55, e.wy - Math.sin(ang) * 0.55, e.wz)); dg.rotation.y = ang; g.add(dg);
      Q.push({ x: e.wx, y: e.wy, z: e.wz, name: e.label || 'Exit', prompt: `E — ${e.label || 'Exit'}${e.sub ? ' · ' + e.sub.toLowerCase() : ''}`, title: e.to ? (e.label || 'EXIT') : 'OUTSIDE', type: e.doorType || type, go: () => this.swapOut(def, e.to), when: () => this.inside === def }); }
    this.list.push(def); return def;
  }
  // instant cell swaps (called mid door-transition)
  swapIn(def, at) { const s = at || def.spawn || [2, 2, 0, 0]; if (this.inside && this.inside !== def) this.inside.g.visible = false;
    this.inside = def; def.g.visible = true; const P = this.player, [x, y] = [def.O.x + s[0], def.O.y + s[1]]; P.spawn(x, y, s[2] || 0); P.z = P.W.surface(x, y, def.O.h + (s[3] || 0) + 0.6); P.mode = 'walk'; P.sub = 'ground';
    NoGun.set(def.noGuns ? def.name : null); def.onEnter?.(this); window.__cam && (window.__cam.cur = null); if (window.__G?.cam) window.__G.cam.yaw = s[2] || 0; }
  swapOut(def, to) { def.g.visible = false; this.inside = null; const P = this.player, o = to || def.out; P.spawn(o.x, o.y, o.yaw || 0); if (o.z != null) P.z = P.W.surface(o.x, o.y, o.z + 0.6); P.mode = 'walk'; P.sub = 'ground'; NoGun.set(null); def.onExit?.(this); window.__cam && (window.__cam.cur = null); if (window.__G?.cam) window.__G.cam.yaw = o.yaw || 0; }
  // build kit in pocket (u, v, z) metres
  kit(def) {
    const O = () => def.O, g = def.g, col = this.col, self = this;
    const K = {
      mat: (o) => psxMaterial(typeof o === 'number' ? { tint: o } : o),
      P: (u, v, z = 0) => V(O().x + u, O().y + v, O().h + z),
      // box centred at (u, v), from z0 up sz tall; c: collider ('wall' | 'solid' | false), top: walkable top
      box(u, v, z0, su, sv, sz, m, opt = {}) { const o = new THREE.Mesh(new THREE.BoxGeometry(su, sz, sv), m); o.position.copy(K.P(u, v, z0 + sz / 2)); if (opt.ry) o.rotation.y = opt.ry; g.add(o);
        if (opt.c) col.addBox(O().x + u, O().y + v, su, sv, opt.ry || 0, { zTop: O().h + z0 + sz, kind: opt.c === true ? 'wall' : opt.c, zBot: O().h + z0 - 0.5 });
        if (opt.top) col.addPlatform(boxPlatform(O().x + u, O().y + v, su, sv, opt.ry || 0, O().h + z0 + sz)); return o; },
      cyl(u, v, z0, r, h, m, opt = {}) { const o = new THREE.Mesh(new THREE.CylinderGeometry(opt.r2 ?? r, r, h, opt.seg || 12), m); o.position.copy(K.P(u, v, z0 + h / 2)); g.add(o); if (opt.c) col.addCircle(O().x + u, O().y + v, r, { zTop: O().h + z0 + h, kind: 'prop' }); return o; },
      floor(u0, v0, u1, v1, z, m, rep = 4) { const geo = new THREE.PlaneGeometry(u1 - u0, v1 - v0).rotateX(-Math.PI / 2); const uv = geo.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * (u1 - u0) / rep, uv.getY(i) * (v1 - v0) / rep);
        const o = new THREE.Mesh(geo, m); o.position.copy(K.P((u0 + u1) / 2, (v0 + v1) / 2, z)); g.add(o); col.addPlatform(boxPlatform(O().x + (u0 + u1) / 2, O().y + (v0 + v1) / 2, u1 - u0, v1 - v0, 0, O().h + z)); return o; },
      ceil(u0, v0, u1, v1, z, m, rep = 4) { const geo = new THREE.PlaneGeometry(u1 - u0, v1 - v0).rotateX(Math.PI / 2); const uv = geo.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * (u1 - u0) / rep, uv.getY(i) * (v1 - v0) / rep);
        const o = new THREE.Mesh(geo, m); o.position.copy(K.P((u0 + u1) / 2, (v0 + v1) / 2, z)); g.add(o); return o; },
      // wall from (u0,v0) to (u1,v1), thickness t, height h, inner face textured (uv in metres / rep)
      wall(u0, v0, u1, v1, h, m, opt = {}) { const L = Math.hypot(u1 - u0, v1 - v0), t = opt.t || 0.2, z0 = opt.z0 || 0, ry = Math.atan2(v1 - v0, u1 - u0);
        const geo = new THREE.BoxGeometry(L, h, t); const uv = geo.attributes.uv, rep = opt.rep || 3; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * L / rep, uv.getY(i) * h / rep);
        const o = new THREE.Mesh(geo, m); o.position.copy(K.P((u0 + u1) / 2, (v0 + v1) / 2, z0 + h / 2)); o.rotation.y = ry; g.add(o);
        if (opt.c !== false) col.addBox(O().x + (u0 + u1) / 2, O().y + (v0 + v1) / 2, L, t, ry, { zTop: O().h + z0 + h, kind: 'wall', zBot: O().h + z0 - 0.5 }); return o; },
      plane(u, v, z, w, h, m, ry = 0) { const o = new THREE.Mesh(new THREE.PlaneGeometry(w, h), m); o.position.copy(K.P(u, v, z)); o.rotation.y = ry; g.add(o); return o; },
      // stairs from (u,v) climbing along +dir (radians in u/v plane), n steps of rise each
      stairs(u, v, dir, w, n, run, rise, m, z0 = 0) { const cu = Math.cos(dir), cv = Math.sin(dir);
        for (let k = 0; k < n; k++) { const su = u + cu * (k + 0.5) * run, sv = v + cv * (k + 0.5) * run, top = z0 + (k + 1) * rise;
          const o = new THREE.Mesh(new THREE.BoxGeometry(run, top - z0, w), m); o.position.copy(K.P(su, sv, z0 + (top - z0) / 2)); o.rotation.y = dir; g.add(o);
          col.addPlatform(boxPlatform(O().x + su, O().y + sv, run + 0.02, w, dir, O().h + top)); } },
      add(o, u, v, z = 0, ry = 0) { o.position.copy(K.P(u, v, z)); o.rotation.y = ry; g.add(o); return o; },
      world: (u, v) => [O().x + u, O().y + v], z: (z = 0) => O().h + z,
    };
    return K;
  }
  goIn(def, at) {   // at: optional [u, v, yaw, z]
    const s = at || def.spawn || [2, 2, 0, 0]; this.fadeTo(() => {
      if (this.inside && this.inside !== def) this.inside.g.visible = false;
      this.inside = def; def.g.visible = true; const P = this.player, [x, y] = [def.O.x + s[0], def.O.y + s[1]]; P.spawn(x, y, s[2] || 0); P.z = P.W.surface(x, y, def.O.h + (s[3] || 0) + 0.6); P.mode = 'walk'; P.sub = 'ground';
      NoGun.set(def.noGuns ? def.name : null); def.onEnter?.(this); window.__cam && (window.__cam.cur = null);
    });
  }
  goOut(def, to) {
    this.fadeTo(() => { def.g.visible = false; this.inside = null; const P = this.player, o = to || def.out; P.spawn(o.x, o.y, o.yaw || 0); if (o.z != null) P.z = P.W.surface(o.x, o.y, o.z + 0.6); P.mode = 'walk'; P.sub = 'ground'; NoGun.set(null); def.onExit?.(this); window.__cam && (window.__cam.cur = null); });
  }
  fadeTo(fn) { this.cool = 1.4; this.fade.style.opacity = '1'; setTimeout(() => { try { fn(); } catch (e) { console.warn('interior', e); } setTimeout(() => this.fade.style.opacity = '0', 60); }, 230); }
  // ceilZ may be absolute, relative to the pocket (old defs, e.g. Vlad's `ceilZ: H`), or a function of the player (multi-storey cells)
  ceilAt() { const d = this.inside; if (!d) return null; let c = typeof d.ceilZ === 'function' ? d.ceilZ(this.player.z - d.O.h) : d.ceilZ; if (c == null) return null; if (c < d.O.h - 50) c += d.O.h; return c; }
  update(dt, t) {
    for (const m of this.markers) { m.userData.arrow.position.y = 1.6 + Math.sin(t * 3) * 0.12; m.userData.arrow.rotation.y += dt * 2; }
    const P = this.player; NoGun.tick(P); if (P.driving || P.dead || (this.cool -= dt) > 0) return null; if (P.mode !== 'walk' && P.mode !== 'skate') return null;
    return null;   // M9e: no walk-in triggers any more — doors are used with E (doortrans.js)
  }
}
