// True North anomalies + the True North storm (EXHiBiT). Behaviour/damage follow True North's sim rules (tn-mirror web/sim/world.mjs:
// triggerAnomaly): lodewell pull / slam, rose swirl + compass scramble, Aurora Burn (on fire 3.5 s, 6 hp/s), bramble (guns jam 2.5 s),
// frost (0.45x speed 3 s), drift (short random blink), Rot Bloom (rads -> sickness + queasy 4 s). True North ships NO visuals or audio
// for them, so the look + sound here are our own, built from the TN palette (#5a0610 / #8b0d1a / #c21a2b, storm wall #e02330 @0.78).
// Placed around the ruin / the riverbank / Rotary Park. Every field has a readable ground ring + shimmer so a skater sees it coming.
import * as THREE from 'three';
import { V } from './world.js';
import { bus } from './mix.js';

export const ANOMALY_KINDS = ['lodewell', 'rose', 'burn', 'bramble', 'frost', 'drift', 'bloom'];
const LOOK = {
  lodewell: { name: 'Lodewell', c: 0xc21a2b, c2: 0x2a0306, hz: 38, r: 2.6 },
  rose: { name: 'Rose', c: 0xc21a2b, c2: 0xff6a7a, hz: 220, r: 2.4 },
  burn: { name: 'Aurora Burn', c: 0x39ff9a, c2: 0xe02330, hz: 90, r: 2.2 },
  bramble: { name: 'Bramble', c: 0xbfd8ff, c2: 0x5a0610, hz: 0, r: 2.3 },
  frost: { name: 'Frost', c: 0xcfeaff, c2: 0x7ab8e8, hz: 520, r: 2.8 },
  drift: { name: 'Drift', c: 0xe8d040, c2: 0x8b6a10, hz: 300, r: 2.0 },
  bloom: { name: 'Rot Bloom', c: 0x9ab02a, c2: 0x5a0610, hz: 64, r: 2.6 },
};
// spots: ruin yard (10th St / Sask Cres), riverbank path, Rotary Park lawns. [x, y, kind]
export const ANOMALY_SPOTS = [
  [-296, 484, 'lodewell'], [-324, 487, 'bloom'], [-281, 447, 'bramble'],
  [-205, 590, 'rose'], [-128, 612, 'frost'], [-40, 628, 'burn'], [-360, 572, 'drift'],
  [-470, 600, 'lodewell'], [-560, 618, 'frost'], [40, 650, 'bloom'], [-250, 610, 'burn'],
];

function ringTex() {
  const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d');
  const gr = g.createRadialGradient(64, 64, 20, 64, 64, 64); gr.addColorStop(0, 'rgba(255,255,255,0)'); gr.addColorStop(0.62, 'rgba(255,255,255,0.08)'); gr.addColorStop(0.86, 'rgba(255,255,255,0.75)'); gr.addColorStop(0.93, 'rgba(255,255,255,0.35)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 128, 128); for (let i = 0; i < 40; i++) { const a = Math.random() * 6.283, r = 40 + Math.random() * 22; g.fillStyle = 'rgba(255,255,255,0.5)'; g.fillRect(64 + Math.cos(a) * r, 64 + Math.sin(a) * r, 2, 2); }
  return new THREE.CanvasTexture(c);
}
function dotTex() { const c = document.createElement('canvas'); c.width = c.height = 32; const g = c.getContext('2d'), gr = g.createRadialGradient(16, 16, 0, 16, 16, 16); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.4, 'rgba(255,255,255,0.5)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, 32, 32); return new THREE.CanvasTexture(c); }

// ---------- audio: one synth voice per field, gain by distance (own sounds) ----------
let AC = null; const ac = () => { try { return AC ||= new (window.AudioContext || window.webkitAudioContext)(); } catch { return null; } };
function voice(kind) {
  const a = ac(); if (!a) return null; const out = a.createGain(); out.gain.value = 0; out.connect(bus(a, 'amb')); const L = LOOK[kind];
  const mk = (type, f, g) => { const o = a.createOscillator(); o.type = type; o.frequency.value = f; const gg = a.createGain(); gg.gain.value = g; o.connect(gg); gg.connect(out); o.start(); return o; };
  const noise = (g, fq, q) => { const b = a.createBuffer(1, a.sampleRate * 2, a.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; const s = a.createBufferSource(); s.buffer = b; s.loop = true; const f = a.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = fq; f.Q.value = q; const gg = a.createGain(); gg.gain.value = g; s.connect(f); f.connect(gg); gg.connect(out); s.start(); return f; };
  const v = { out, kind };
  if (kind === 'lodewell') { v.o = mk('sine', 38, 0.5); mk('sine', 76.5, 0.18); }                       // sub thrum with a slow beat
  else if (kind === 'rose') { v.o = mk('triangle', 220, 0.12); mk('triangle', 223, 0.12); noise(0.2, 1800, 4); }   // whirling chorus + wind
  else if (kind === 'burn') { noise(0.5, 700, 0.8); v.o = mk('sawtooth', 90, 0.05); }                    // roar + buzz
  else if (kind === 'bramble') { v.crackle = true; noise(0.25, 4200, 2); }                             // electric crackle (gated below)
  else if (kind === 'frost') { v.o = mk('sine', 1046, 0.05); mk('sine', 1568, 0.035); noise(0.15, 6000, 6); }   // glassy ring + hiss
  else if (kind === 'drift') { v.o = mk('sine', 300, 0.1); mk('square', 301.5, 0.02); }                  // warble
  else if (kind === 'bloom') { v.o = mk('sawtooth', 64, 0.08); noise(0.3, 300, 1.5); }                   // wet drone
  return v;
}
function blip(freq, dur = 0.25, type = 'sine', vol = 0.3, slide = 0) { const a = ac(); if (!a) return; const o = a.createOscillator(), g = a.createGain(); o.type = type; o.frequency.setValueAtTime(freq, a.currentTime); if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(20, freq * slide), a.currentTime + dur); g.gain.setValueAtTime(vol, a.currentTime); g.gain.exponentialRampToValueAtTime(0.001, a.currentTime + dur); o.connect(g); g.connect(bus(a, 'amb')); o.start(); o.stop(a.currentTime + dur + 0.05); }
function boom(vol = 0.5, dur = 2.5, f = 140) { const a = ac(); if (!a) return; const b = a.createBuffer(1, a.sampleRate * dur, a.sampleRate), d = b.getChannelData(0); let l = 0; for (let i = 0; i < d.length; i++) { l = l * 0.985 + (Math.random() * 2 - 1) * 0.15; d[i] = l * Math.pow(1 - i / d.length, 2); } const s = a.createBufferSource(); s.buffer = b; const fl = a.createBiquadFilter(); fl.type = 'lowpass'; fl.frequency.value = f; const g = a.createGain(); g.gain.value = vol; s.connect(fl); fl.connect(g); g.connect(bus(a, 'amb')); s.start(); }

export function buildAnomalies({ scene, ground, player, life, missions }) {
  const grp = new THREE.Group(); grp.name = 'anomalies'; scene.add(grp);
  const RT = ringTex(), DT = dotTex(); const list = [];
  for (const [x, y, kind] of ANOMALY_SPOTS) {
    const L = LOOK[kind], g0 = ground.at(x, y), z = Math.max(g0, player?.W?.surface ? (player.W.surface(x, y, g0 + 3) || g0) : g0), r = L.r;   /* on top of road/kerb meshes, not under them */
    const ring = new THREE.Mesh(new THREE.PlaneGeometry(r * 2.4, r * 2.4).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: RT, color: L.c, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }));
    ring.position.copy(V(x, y, z + 0.09)); grp.add(ring);
    // a normal-blended copy of the ring + a stained ground disc, so the edge reads on bright grass and asphalt alike
    const ring2 = new THREE.Mesh(ring.geometry, new THREE.MeshBasicMaterial({ map: RT, color: L.c, transparent: true, opacity: 0.55, depthWrite: false, fog: false })); ring2.position.copy(V(x, y, z + 0.08)); grp.add(ring2);
    const stain = new THREE.Mesh(new THREE.CircleGeometry(r * 1.05, 32).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: DT, color: kind === 'lodewell' ? 0x140204 : L.c, transparent: true, opacity: kind === 'lodewell' ? 0.75 : 0.35, depthWrite: false })); stain.position.copy(V(x, y, z + 0.07)); grp.add(stain);
    // lens: a wobbling bubble with a bright fresnel rim; lodewell gets a black, light-eating core (reads as a gravity well)
    const lensU = { uT: { value: 0 }, uC: { value: new THREE.Color(L.c) }, uDark: { value: kind === 'lodewell' ? 1 : 0 } };
    const lens = new THREE.Mesh(new THREE.IcosahedronGeometry(r * 0.62, 3), new THREE.ShaderMaterial({ uniforms: lensU, transparent: true, depthWrite: false, fog: false,
      vertexShader: 'uniform float uT; varying vec3 vN, vV; void main(){ vec3 p = position; float w = sin(p.x * 3.1 + uT * 3.0) * sin(p.y * 2.7 - uT * 2.3) * sin(p.z * 3.3 + uT * 1.7); p += normal * w * 0.12; vec4 mv = modelViewMatrix * vec4(p, 1.0); vN = normalize(normalMatrix * normal); vV = normalize(-mv.xyz); gl_Position = projectionMatrix * mv; }',
      fragmentShader: 'uniform float uT, uDark; uniform vec3 uC; varying vec3 vN, vV; void main(){ float f = 1.0 - abs(dot(vN, vV)); float rim = pow(f, 2.2); float band = 0.5 + 0.5 * sin(f * 18.0 - uT * 6.0); vec3 c = mix(uC * (0.6 + 0.8 * band), vec3(0.0), uDark * (1.0 - rim)); float a = clamp(rim * (0.7 + 0.3 * band) + uDark * (1.0 - f) * 0.85, 0.0, 0.95); gl_FragColor = vec4(c + uC * rim * 0.6, a); }' }));
    lens.position.copy(V(x, y, z + r * 0.62 + 0.1)); lens.renderOrder = 4; grp.add(lens);
    // shimmer column: additive points that move per kind
    const N = kind === 'burn' ? 120 : 90, pos = new Float32Array(N * 3), seed = new Float32Array(N); for (let i = 0; i < N; i++) seed[i] = Math.random();
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const pts = new THREE.Points(geo, new THREE.PointsMaterial({ map: DT, color: L.c2 === 0x2a0306 ? L.c : L.c2, size: kind === 'frost' ? 0.22 : 0.4, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, sizeAttenuation: true, fog: false }));
    pts.position.copy(V(x, y, z)); pts.frustumCulled = false; grp.add(pts);
    // a soft core glow sprite (lodewell: dark core with a red halo)
    const core = new THREE.Sprite(new THREE.SpriteMaterial({ map: DT, color: L.c, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0.35, fog: false })); core.scale.set(r * 1.3, r * 1.6, 1); core.position.copy(V(x, y, z + r * 0.55)); grp.add(core);
    // heat-haze column: normal-blended (reads in daylight, additive alone washed out), streaked + rising
    const colU = { uT: { value: 0 }, uC: { value: new THREE.Color(L.c) } };
    const column = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.95, r * 0.7, kind === 'burn' ? 4.5 : 3.2, 28, 1, true), new THREE.ShaderMaterial({ uniforms: colU, transparent: true, depthWrite: false, side: THREE.DoubleSide, fog: false,
      vertexShader: 'varying vec2 vU; void main(){ vU = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: 'uniform float uT; uniform vec3 uC; varying vec2 vU; float h(float x){ return fract(sin(x * 91.7) * 43758.5); } void main(){ float u = vU.x * 28.0, st = mix(h(floor(u)), h(floor(u) + 1.0), fract(u)); float rise = fract(vU.y * 2.0 - uT * 0.35 + st); float a = pow(1.0 - vU.y, 1.6) * (0.12 + 0.22 * st) * (0.6 + 0.4 * smoothstep(0.0, 0.5, rise) * (1.0 - smoothstep(0.5, 1.0, rise))); gl_FragColor = vec4(uC * 1.15, a); }' }));
    column.position.copy(V(x, y, z + (kind === 'burn' ? 2.25 : 1.6))); column.renderOrder = 3; grp.add(column);
    let bolts = null; if (kind === 'bramble') { bolts = new THREE.LineSegments(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(new Float32Array(24 * 6), 3)), new THREE.LineBasicMaterial({ color: L.c, transparent: true, opacity: 0.9, fog: false })); bolts.position.copy(V(x, y, z)); bolts.frustumCulled = false; grp.add(bolts); }
    const light = { pos: V(x, y, z + 1.0), col: new THREE.Color(L.c), r: 11, k: () => 0.7 + 0.4 * Math.sin(performance.now() * 0.004 + x) };
    list.push({ x, y, z, kind, r, ring, ring2, stain, lens, lensU, pts, seed, core, bolts, light, column, colU, cd: 0, v: null, name: L.name });
  }
  (window.__TICKS ||= []).push(function addL() { if (!window.__DAY) return; for (const a of list) window.__DAY.addLight(a.light); const j = window.__TICKS.indexOf(addL); if (j >= 0) window.__TICKS.splice(j, 1); });
  const pop = (t, c = '#e02330') => missions?.pop ? missions.pop(t, c) : player.pop?.(t);
  const S = { frostT: 0, burnT: 0, queasyT: 0, roseT: 0, last: null };
  let t = 0, audioOn = false; const startAudio = () => { if (audioOn) return; audioOn = true; for (const a of list) a.v = voice(a.kind); };
  window.addEventListener('pointerdown', startAudio, { once: true }); window.addEventListener('keydown', startAudio, { once: true });
  function trigger(a, P, d) {
    a.cd = 3.0; const now = performance.now();
    if (a.kind === 'lodewell') { // pull in from the rim, slam out if you reach the core (TN: 260 u impulse, slam inside 30 u)
      const dx = a.x - P.p.x, dy = a.y - P.p.y, l = Math.hypot(dx, dy) || 1, slam = d < 0.8;
      if (slam) { P.p.x -= dx / l * 3.2; P.p.y -= dy / l * 3.2; if (P.mode === 'skate' && P.sub !== 'bail') P.bail('Lodewell slam!'); life?.hurt?.(15, 'Lodewell'); boom(0.6, 1.2, 90); pop('LODEWELL — slammed', '#c21a2b'); }
      else { a.cd = 0.0; }
    } else if (a.kind === 'rose') { S.roseT = 4; window.__COMPASS_SCRAMBLE = now + 4000; blip(880, 0.6, 'triangle', 0.2, 0.4); pop('ROSE — compass scrambled', '#ff6a7a'); }
    else if (a.kind === 'burn') { S.burnT = 3.5; blip(160, 0.9, 'sawtooth', 0.25, 0.5); pop('AURORA BURN — you\u2019re on fire', '#39ff9a'); }
    else if (a.kind === 'bramble') { window.__JAM = now + 2500; blip(3000, 0.18, 'square', 0.15, 0.3); pop('BRAMBLE — guns jammed', '#bfd8ff'); }
    else if (a.kind === 'frost') { S.frostT = 3; blip(1568, 0.8, 'sine', 0.2, 0.7); pop('FROST — legs like ice', '#cfeaff'); }
    else if (a.kind === 'drift') { // short blink to a random nearby spot on solid ground (TN: ±250 u)
      for (let k = 0; k < 8; k++) { const nx = P.p.x + (Math.random() * 12 - 6), ny = P.p.y + (Math.random() * 12 - 6); if (Math.hypot(nx - a.x, ny - a.y) < a.r + 1) continue; const w = P.W; if (w.col.resolve && w.col.probe && w.col.probe(nx, ny, 1, 0, 0.01, P.z, 0.2)) continue; P.p.x = nx; P.p.y = ny; P.z = w.surface(nx, ny, P.z + 3); break; }
      blip(300, 0.5, 'sine', 0.25, 3); pop('DRIFT — where am I?', '#e8d040'); }
    else if (a.kind === 'bloom') { S.queasyT = 4; life?.hurt?.(8, 'Rot Bloom'); blip(64, 1.0, 'sawtooth', 0.2, 0.6); pop('ROT BLOOM — rads, queasy', '#9ab02a'); }
  }
  function update(dt) {
    t += dt; const P = player; if (!P?.p) return;
    // frost: everything you do moves at 0.45x (scales this frame's motion)
    if (S.last && S.frostT > 0) { const dx = P.p.x - S.last.x, dy = P.p.y - S.last.y; if (Math.hypot(dx, dy) < 5) { P.p.x = S.last.x + dx * 0.45; P.p.y = S.last.y + dy * 0.45; } if (P.mode === 'skate') P.v = Math.min(P.v, 3.0); }
    if (S.frostT > 0) S.frostT -= dt; if (S.roseT > 0) S.roseT -= dt; if (S.queasyT > 0) S.queasyT -= dt;
    if (S.burnT > 0) { S.burnT -= dt; life?.hurt?.(6 * dt, ''); }
    window.__QUEASY = S.queasyT > 0 ? S.queasyT : 0;
    for (const a of list) {
      const dx = P.p.x - a.x, dy = P.p.y - a.y, d = Math.hypot(dx, dy); const cam = window.__camera, dc = cam ? Math.hypot(cam.position.x - a.x, -cam.position.z - a.y) : d, near = dc < 45;
      if (a.cd > 0) a.cd -= dt;
      if (near) animate(a, d);
      a.ring.visible = a.ring2.visible = a.stain.visible = a.lens.visible = a.pts.visible = a.core.visible = a.column.visible = dc < 140; a.colU.uT.value = t; a.lensU.uT.value = t; if (a.bolts) a.bolts.visible = dc < 60;
      if (a.v) { const g = Math.max(0, 1 - d / 40) ** 2 * 0.5; a.v.out.gain.value += (g - a.v.out.gain.value) * Math.min(1, dt * 4); if (a.v.crackle) a.v.out.gain.value *= Math.random() < 0.3 ? 1.6 : 0.4; if (a.v.o && a.kind === 'lodewell') a.v.o.frequency.value = 38 + Math.sin(t * 1.3) * 4; }
      if (P.sub === 'bail' || window.__INT?.inside) continue;
      // fields act inside their radius; lodewell also tugs from 1.5x radius (readable: the ring is the edge)
      if (a.kind === 'lodewell' && d < a.r * 1.5 && d > 0.01) { const pull = (1 - d / (a.r * 1.5)) * 4.5 * dt; P.p.x -= dx / d * pull; P.p.y -= dy / d * pull; if (d < 0.8 && a.cd <= 0) trigger(a, P, d); continue; }
      if (a.kind === 'rose' && d < a.r * 1.3 && d > 0.01) { const s = 3.2 * dt * (1 - d / (a.r * 1.3)); P.p.x += -dy / d * s; P.p.y += dx / d * s; }
      if (d < a.r && a.cd <= 0) trigger(a, P, d);
    }
    S.last = { x: P.p.x, y: P.p.y };
  }
  function animate(a, d) {
    const p = a.pts.geometry.attributes.position, N = a.seed.length, k = a.kind;
    for (let i = 0; i < N; i++) { const s = a.seed[i], ph = (t * (0.3 + s * 0.5) + s * 10) % 1; let x = 0, y = 0, z = 0;
      if (k === 'lodewell') { const r = a.r * (1 - ph) * 1.1, an = s * 40 + t * (2 + 3 * (1 - ph)); x = Math.cos(an) * r; y = Math.sin(an) * r; z = 0.2 + ph * 0.8 + Math.sin(an * 2) * 0.1; }
      else if (k === 'rose') { const an = s * 6.283 + t * 3.2 + ph * 4, r = a.r * (0.3 + 0.7 * ph); x = Math.cos(an) * r; y = Math.sin(an) * r; z = 0.3 + ph * 2.2; }
      else if (k === 'burn') { const an = s * 6.283, r = a.r * 0.8 * Math.sqrt(s); x = Math.cos(an) * r + Math.sin(t * 3 + s * 9) * 0.15; y = Math.sin(an) * r; z = ph * 3.2; }
      else if (k === 'bramble') { const an = s * 6.283, r = a.r * (0.4 + 0.6 * ((s * 7) % 1)); x = Math.cos(an) * r; y = Math.sin(an) * r; z = 0.2 + ((s * 13) % 1) * 1.6 + (Math.random() < 0.05 ? 0.3 : 0); }
      else if (k === 'frost') { const an = s * 6.283 + t * 0.2, r = a.r * Math.sqrt((s * 3) % 1); x = Math.cos(an) * r; y = Math.sin(an) * r; z = 0.05 + ph * 0.6 * ((s * 5) % 1); }
      else if (k === 'drift') { const an = s * 6.283 + t * 0.7, r = a.r * (0.5 + 0.5 * Math.sin(t * 1.7 + s * 20)); x = Math.cos(an) * r; y = Math.sin(an) * r; z = 0.5 + Math.sin(t * 2 + s * 30) * 0.8 + 0.8; if (Math.random() < 0.02) { x += (Math.random() - 0.5); y += (Math.random() - 0.5); } }
      else if (k === 'bloom') { const an = s * 6.283, r = a.r * 0.9 * ((s * 11) % 1); x = Math.cos(an) * r; y = Math.sin(an) * r; z = 0.1 + Math.pow(ph, 0.6) * 1.8; }
      p.setXYZ(i, x, z, -y); }
    p.needsUpdate = true;
    a.ring.rotation.y = t * (k === 'rose' ? 1.2 : k === 'lodewell' ? -0.6 : 0.15); a.ring.material.opacity = 0.55 + 0.3 * Math.sin(t * (k === 'lodewell' ? 2.2 : 3.5));
    a.core.material.opacity = k === 'lodewell' ? 0.25 + 0.15 * Math.sin(t * 2.2) : 0.18 + 0.1 * Math.sin(t * 5);
    if (a.bolts) { const bp = a.bolts.geometry.attributes.position; for (let i = 0; i < 24; i++) { const an = Math.random() * 6.283, r0 = Math.random() * a.r, z0 = Math.random() * 1.6, an2 = an + (Math.random() - 0.5) * 0.8, r1 = Math.min(a.r, r0 + (Math.random() - 0.3) * 0.9);
      bp.setXYZ(i * 2, Math.cos(an) * r0, z0, -Math.sin(an) * r0); bp.setXYZ(i * 2 + 1, Math.cos(an2) * r1, z0 + (Math.random() - 0.5) * 0.6, -Math.sin(an2) * r1); } bp.needsUpdate = true; a.bolts.material.opacity = Math.random() < 0.5 ? 0.9 : 0.2; }
  }
  return { grp, list, update, state: S };
}

// ---------- the True North storm: a towering red supercell far in the WEST (beyond the river), always on the horizon ----------
// Layers (back→front): tower (cumulonimbus mass + anvil, internal flicker, bolts), rain curtains under the base, a low dark shelf in front.
// TN palette (deep #5a0610 / mid #8b0d1a / hot #c21a2b / wall #e02330). Drawn before other transparents so near trees/foliage cover it.
const STORM_FS = `uniform float uT, uFlash, uLayer; uniform vec2 uBolt; uniform vec3 uFlick, uFogC; varying vec2 vU;
  float h(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f); return mix(mix(h(i), h(i+vec2(1,0)), f.x), mix(h(i+vec2(0,1)), h(i+vec2(1,1)), f.x), f.y); }
  float fbm(vec2 p){ float s = 0.0, a = 0.5; for (int i = 0; i < 6; i++){ s += a * n(p); p = p * 2.03 + vec2(1.7, 9.2); a *= 0.5; } return s; }
  void main(){
    float x = vU.x, y = vU.y, L = uLayer;
    vec2 p = vec2(x * 12.0, y * 2.2) + vec2(L * 13.7, 0.0);
    float b = fbm(p * 1.3 + vec2(uT * 0.012, -uT * 0.02)), c = fbm(p * 3.1 - vec2(uT * 0.02, uT * 0.008));
    // silhouette: tower (centre-weighted) + anvil spreading near the top; front shelf is low and long
    // broad multi-cell mass (several towers merging, the tallest left of centre) — no detached anvil disc (read as a mushroom cloud)
    float tower = L < 0.5 ? 0.5 + 0.22 * fbm(vec2(x * 6.0, 2.0)) + 0.2 * exp(-pow((x - 0.44) / 0.1, 2.0)) + 0.1 * exp(-pow((x - 0.66) / 0.06, 2.0)) : 0.5 + 0.22 * fbm(vec2(x * 7.0, 7.0));
    float top = tower + (b - 0.5) * 0.22 + (c - 0.5) * 0.08;   // cauliflower edge
    float cbase = (L < 0.5 ? 0.12 : 0.085) + (fbm(vec2(x * 13.0, uT * 0.02)) - 0.5) * 0.05 + (c - 0.5) * 0.03;   // ragged scud base, low on the horizon (M4d: a high base read as a floating smear)
    float body = smoothstep(top, top - 0.05, y) * smoothstep(cbase - 0.07, cbase + 0.08, y);
    // shading: dark base, billow relief (fake light from above-right), lit crown
    float relief = clamp((b - fbm(p * 1.3 + vec2(0.04, 0.06) + vec2(uT * 0.012, -uT * 0.02))) * 6.0 + 0.5, 0.0, 1.0);
    vec3 deep = vec3(0.10, 0.012, 0.025), dk = vec3(0.353, 0.024, 0.063), mid = vec3(0.545, 0.051, 0.102), hot = vec3(0.761, 0.102, 0.169);
    float hgt = clamp((y - cbase) / max(top - cbase, 0.05), 0.0, 1.0);
    vec3 col = mix(deep, dk, smoothstep(0.0, 0.6, hgt)); col = mix(col, mid, smoothstep(0.5, 1.0, hgt) * (0.3 + 0.7 * relief)); col *= 0.5 + 0.55 * relief; col *= mix(0.55, 1.0, smoothstep(0.15, 0.85, hgt));
    col = mix(col, hot, smoothstep(0.82, 1.0, hgt) * relief * 0.7);
    if (L > 0.5) col *= 0.55;                                   // shelf cloud: nearer, darker
    col *= clamp(dot(uFogC, vec3(0.333)) * 2.2, 0.28, 1.0);          // night: the cloud is only lit by its own lightning (fog colour tracks daylight)
    // internal flicker: lightning lighting the cloud from inside in soft blobs
    float fd = length((vec2(x, y) - uFlick.xy) * vec2(3.2, 2.0)); float fl = uFlick.z * exp(-fd * fd * 6.0) * (0.5 + c);
    col += vec3(1.0, 0.45, 0.55) * fl * 0.9 + hot * uFlash * 0.5 * b;
    // rain curtains under the base: streaky, slanted, hanging in sheets
    float sheets = 0.35 + 0.65 * smoothstep(0.25, 0.6, fbm(vec2(x * 9.0 + L * 3.0, 1.0 + uT * 0.01)));
    float streak = n(vec2((x + y * 0.04) * 420.0, y * 6.0 - uT * 3.5));
    float rain = (1.0 - smoothstep(cbase - 0.02, cbase + 0.12, y)) * sheets * (0.84 + 0.16 * streak);
    vec3 rainC = mix(mix(deep * 1.8, uFogC, 0.42), uFogC, (1.0 - smoothstep(0.0, cbase, y)) * 0.45);   // shaft greys into the horizon haze
    // flanks fade with a torn edge
    float ex = x + (fbm(vec2(x * 6.0 + L * 5.0, y * 5.0 + uT * 0.02)) - 0.5) * 0.14;   // 2-D tear (a y-only tear smeared the flanks into horizontal streaks)
    float edge = smoothstep(0.0, 0.2, ex) * (1.0 - smoothstep(0.8, 1.0, ex));
    float a = max(body * (0.92 + 0.08 * b), min(0.96, rain)) * edge;
    col = mix(col, uFogC, 0.2 * (1.0 - 0.6 * hgt));             // aerial perspective: 2.7 km away, it sits in the haze
    col = mix(col, rainC, (1.0 - smoothstep(cbase, cbase + 0.22, y)) * 0.75);   // the base dissolves into its own rain shaft instead of ending in a hard dark edge
    col = mix(rainC, col, body);
    // ground haze: the foot dissolves into world fog like the sky does
    col = mix(col, uFogC, (1.0 - smoothstep(0.0, 0.12, y)) * 0.5);
    // bolt: jagged, branches, cloud base → ground
    float bx = uBolt.x + (n(vec2(y * 22.0, uBolt.x * 50.0)) - 0.5) * 0.018 + (n(vec2(y * 70.0, 3.0)) - 0.5) * 0.005;
    float bolt = (1.0 - smoothstep(0.0, 0.0022, abs(x - bx))) * step(y, uBolt.y + cbase + 0.25) * step(0.0, uBolt.y + 1.0);
    bolt *= step(L, 0.5);
    col += vec3(1.0, 0.8, 0.85) * bolt * uFlash * 2.5;
    gl_FragColor = vec4(col, clamp(a + bolt * uFlash, 0.0, 1.0));
  }`;
function stormLayer(R, H, A, layer, uni) {
  const A0 = Math.PI - A, A1 = Math.PI + A, seg = 64, geo = new THREE.BufferGeometry(), P = [], U = [], I = [];
  for (let i = 0; i <= seg; i++) { const a = A0 + (A1 - A0) * i / seg; for (const [j, hh] of [[0, -40], [1, H]]) { P.push(Math.cos(a) * R, hh, -Math.sin(a) * R); U.push(i / seg, j); } }
  for (let i = 0; i < seg; i++) { const a = i * 2; I.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
  geo.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); geo.setIndex(I);
  const mat = new THREE.ShaderMaterial({ uniforms: { ...uni, uLayer: { value: layer } }, transparent: true, depthWrite: false, side: THREE.DoubleSide, fog: false,
    vertexShader: `varying vec2 vU; void main(){ vU = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`, fragmentShader: STORM_FS });
  const m = new THREE.Mesh(geo, mat); m.frustumCulled = false; m.renderOrder = -0.9 + layer * 0.1; return m;
}
export function buildStorm({ scene, camera }) {
  const uni = { uT: { value: 0 }, uFlash: { value: 0 }, uBolt: { value: new THREE.Vector2(0.5, -1) }, uFlick: { value: new THREE.Vector3(0.5, 0.5, 0) }, uFogC: { value: new THREE.Color(0.75, 0.74, 0.7) } };
  const g = new THREE.Group(); g.name = 'tn_storm';
  g.add(stormLayer(2700, 820, 1.05, 0, uni));   // M4d: a long low wall across the western horizon (a tall narrow tower read as a floating blob)   // the tower + anvil
  g.add(stormLayer(2350, 300, 1.15, 1, uni));    // low shelf cloud + nearer rain in front (parallax)
  scene.add(g);
  let t = 0, next = 3, flash = 0, flick = 0, nextFlick = 0.5;
  return { mesh: g, update(dt) {
    t += dt; uni.uT.value = t; g.position.set(camera.position.x, 0, camera.position.z);   // rides with the camera: always on the western horizon
    if (scene.fog?.color) uni.uFogC.value.copy(scene.fog.color);
    next -= dt; if (next <= 0) { next = 3 + Math.random() * 7; flash = 1; uni.uBolt.value.set(0.25 + Math.random() * 0.5, 0.0); uni.uFlick.value.set(uni.uBolt.value.x, 0.45, 1.2); const vol = 0.18 + Math.random() * 0.15; setTimeout(() => boom(vol, 3.5, 110), 1500 + Math.random() * 2500); }
    // intra-cloud flicker between strikes
    nextFlick -= dt; if (nextFlick <= 0) { nextFlick = 0.15 + Math.random() * (Math.random() < 0.3 ? 0.3 : 2.2); flick = 0.6 + Math.random() * 0.6; uni.uFlick.value.x = 0.3 + Math.random() * 0.4; uni.uFlick.value.y = 0.35 + Math.random() * 0.45; if (Math.random() < 0.25) setTimeout(() => boom(0.06, 2.5, 80), 2000 + Math.random() * 2000); }
    flick = Math.max(0, flick - dt * 7); uni.uFlick.value.z = Math.max(flick * (0.5 + 0.5 * Math.random()), uni.uFlick.value.z * 0.8);
    flash = Math.max(0, flash - dt * (flash > 0.5 ? 6 : 2.2)); uni.uFlash.value = flash > 0 ? flash * (0.6 + 0.4 * Math.random()) : 0;
    g.visible = camera.position.z < 20000;   // not inside the off-map pockets (y -30000)
  } };
}
