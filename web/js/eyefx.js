// Zombie eye glow + light-trail tracers.
// Ported from our own True North (engine/zombie-eye-tracers.mjs, engine/eye-glow.mjs), cod.city (web/game/eye-glow.mjs)
// and Milo's milo_eye_fx.lua. Same recipe:
//  - two additive glow billboards per eye (soft halo + hot core),
//  - one ribbon per eye from a fixed ring of world points: quadratic fade with age, width grows toward the tail,
//    older points rise a little and sway (Milo NS_Eyes_Glow), and the trail stretches with real head motion
//    (fast movement, ragdoll flights),
//  - distance fade, quick fade on death (about 1.5 s here, so ragdoll flights leave a streak).
// Everything comes from one preallocated pool (MAX_EYES), with no per-frame allocation and 2 draw calls total.
// It renders AFTER the yellow digicam post pass, in an overlay with a manual depth test against the scene depth texture,
// so the eyes stay bright through fog and the grade never darkens them. True North feral palette: core #b0101c, trail #e0283a.
import * as THREE from 'three';

const MAX_EYES = 96, RING = 12, SEG = RING - 1;
const CORE = new THREE.Color('#ff3a44'), HALO = new THREE.Color('#b0101c'), TRAIL = new THREE.Color('#e0283a');
const FADE_NEAR = 70, FADE_FAR = 120, DEATH_FADE = 1.5;
const V3 = (x, y, h, o) => o.set(x, h, -y);

const VERT = `attribute vec4 aTint; varying vec4 vTint; varying vec2 vUv;
void main(){ vTint = aTint; vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;
const DEPTH = `uniform sampler2D uDepth; uniform vec2 uRes; uniform float uNear, uFar;
float lin(float d){ return uNear * uFar / (uFar - d * (uFar - uNear)); }
bool hidden(){ float sd = texture2D(uDepth, gl_FragCoord.xy / uRes).r; return lin(gl_FragCoord.z) > lin(sd) + 0.12; }`;
const FRAG_RIBBON = DEPTH + `varying vec4 vTint; varying vec2 vUv;
void main(){ if (hidden()) discard;
  float edge = smoothstep(0.0, 0.2, vUv.x) * smoothstep(1.0, 0.8, vUv.x), hot = smoothstep(0.5, 0.0, abs(vUv.x - 0.5));
  float a = vTint.a * edge * (0.4 + 0.6 * hot); if (a < 0.004) discard;
  gl_FragColor = vec4(vTint.rgb * a * 2.2, 1.0); }`;
const FRAG_GLOW = DEPTH + `varying vec4 vTint; varying vec2 vUv;
void main(){ if (hidden()) discard;
  vec2 d = vUv * 2.0 - 1.0; float r2 = dot(d, d); float a = vTint.a * max(0.0, exp(-r2 * 5.0) - exp(-5.0)); if (a < 0.004) discard;
  gl_FragColor = vec4(vTint.rgb * a * 1.8 + vec3(a * a * a * 0.25), 1.0); }`;

export class EyeFX {
  constructor({ camera, rt }) {
    this.camera = camera; this.scene = new THREE.Scene(); this.on = !new URLSearchParams(location.search).has('noeyes');
    rt.dispose(); rt.depthTexture = new THREE.DepthTexture(rt.width, rt.height); rt.depthTexture.type = THREE.UnsignedIntType; this.rt = rt;
    const uni = () => ({ uDepth: { value: rt.depthTexture }, uRes: { value: new THREE.Vector2(rt.width, rt.height) }, uNear: { value: camera.near }, uFar: { value: camera.far } });
    const mk = (verts, frag) => {
      const g = new THREE.BufferGeometry(), pos = new Float32Array(verts * 3), tint = new Float32Array(verts * 4), uv = new Float32Array(verts * 2);
      g.setAttribute('position', new THREE.BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage));
      g.setAttribute('aTint', new THREE.BufferAttribute(tint, 4).setUsage(THREE.DynamicDrawUsage));
      g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
      for (let q = 0; q < verts / 6; q++) { const i = q * 12; uv.set([0, 0, 1, 0, 1, 1, 0, 0, 1, 1, 0, 1], i); }
      const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: frag, uniforms: uni(), transparent: true, depthTest: false, depthWrite: false, blending: THREE.AdditiveBlending, fog: false, fog: false, toneMapped: false }));
      m.frustumCulled = false; this.scene.add(m); return m;
    };
    this.rib = mk(MAX_EYES * SEG * 6, FRAG_RIBBON); this.glow = mk(MAX_EYES * 2 * 6, FRAG_GLOW);
    // per-eye ring of world points [x,y,z,t] (three coords), newest at the head index
    this.ring = new Float32Array(MAX_EYES * RING * 4); this.head = new Int16Array(MAX_EYES); this.cnt = new Int16Array(MAX_EYES);
    this.owner = new Array(MAX_EYES).fill(null); this.side = new Int8Array(MAX_EYES); this.life = new Float32Array(MAX_EYES); this.last = new Float32Array(MAX_EYES);
    this.slotOf = new Map(); this.t = 0; this.sources = [];
    this._a = new THREE.Vector3(); this._b = new THREE.Vector3(); this._c = new THREE.Vector3(); this._d = new THREE.Vector3(); this._e = new THREE.Vector3(); this._m = new THREE.Matrix4();
    this.stats = { eyes: 0 };
  }
  resize(w, h) { this.rib.material.uniforms.uRes.value.set(w, h); this.glow.material.uniforms.uRes.value.set(w, h); }
  // where an eye is right now: zombie Groups use the head mesh (follows ragdolls); horde instances use the agent pose
  eyePos(o, s, out) {
    if (o.isObject3D) { const h = o.userData.head; if (!h) return null; h.updateWorldMatrix(true, false); const el = o.userData.eyeLocal; return (el ? out.copy(el[s < 0 ? 0 : 1]) : out.set(0.125, 0.035, s * 0.055)).applyMatrix4(h.matrixWorld); }
    const a = o.a, sc = a.s || 1, yaw = o.yaw, c = Math.cos(yaw), sn = Math.sin(yaw), E = this.hordeEye || [0.13, 1.665, 0.05], fx = E[0] * sc, sz = s * E[2] * sc;
    return V3(a.x + c * fx - sn * sz, a.y + sn * fx + c * sz, a.z + E[1] * sc, out);
  }
  // candidates: {key, obj, dead, deadT}
  gather(cam) {
    const out = this.sources; out.length = 0; const cx = cam.position.x, cy = -cam.position.z;
    const push = (key, d, dead, deadT) => { if (d < FADE_FAR) out.push({ key, d, dead, deadT }); };
    for (const list of this.lists) for (const z of list()) { const u = z.userData; if (u.deadT > DEATH_FADE + 0.5 || !z.parent) continue; push(z, Math.hypot(z.position.x - cx, -z.position.z - cy), !!u.dead, u.deadT || 0); }
    for (const h of this.hordes()) { if (!h.ag.length || Math.hypot(h.ag[0].x - cx, h.ag[0].y - cy) > 700) continue;
      h._keys ??= h.ag.map(a => ({ a, yaw: a.yaw }));
      for (const k of h._keys) { const d = Math.hypot(k.a.x - cx, k.a.y - cy); if (d < 60) push(k, d, false, 0); } }
    out.sort((p, q) => p.d - q.d); if (out.length > MAX_EYES / 2) out.length = MAX_EYES / 2;
    return out;
  }
  update(dt, P) {
    this.t += dt; const t = this.t, cam = this.camera; if (!this.on) { this.rib.visible = this.glow.visible = false; return; }
    // horde agents turn to face the player within 40 m (matches Life.setHorde)
    for (const h of this.hordes()) if (h._keys) for (const k of h._keys) k.yaw = Math.hypot(P.p.x - k.a.x, P.p.y - k.a.y) < 40 ? Math.atan2(P.p.y - k.a.y, P.p.x - k.a.x) : k.a.yaw;
    const want = this.gather(cam), keep = new Set();
    for (const c of want) {
      keep.add(c.key); let sl = this.slotOf.get(c.key);
      if (!sl) { const free = []; for (let i = 0; i < MAX_EYES && free.length < 2; i++) if (!this.owner[i]) free.push(i); if (free.length < 2) continue;
        sl = free; this.slotOf.set(c.key, sl); for (let k = 0; k < 2; k++) { const i = sl[k]; this.owner[i] = c.key; this.side[i] = k ? 1 : -1; this.cnt[i] = 0; this.head[i] = 0; this.last[i] = -9; } }
      const life = c.dead ? Math.max(0, 1 - c.deadT / DEATH_FADE) : 1; for (const i of sl) this.life[i] = life * Math.max(0, Math.min(1, (FADE_FAR - c.d) / (FADE_FAR - FADE_NEAR)));
    }
    for (const [key, sl] of this.slotOf) if (!keep.has(key)) { for (const i of sl) { this.owner[i] = null; this.cnt[i] = 0; } this.slotOf.delete(key); }
    // build geometry
    const rp = this.rib.geometry.attributes.position.array, rt = this.rib.geometry.attributes.aTint.array, gp = this.glow.geometry.attributes.position.array, gt = this.glow.geometry.attributes.aTint.array;
    rt.fill(0); gt.fill(0);
    const camPos = cam.position, R = this._d.setFromMatrixColumn(cam.matrixWorld, 0), U = this._e.setFromMatrixColumn(cam.matrixWorld, 1);
    let eyes = 0;
    for (let i = 0; i < MAX_EYES; i++) {
      const o = this.owner[i]; if (!o) continue; const e = this.eyePos(o, this.side[i], this._a); if (!e) continue; const L = this.life[i]; if (L <= 0.003) continue; eyes++;
      // trail length stretches with speed; samples are spaced in time
      const base = i * RING * 4; let hi = this.head[i];
      const prev = this.cnt[i] && t > this.ring[base + hi * 4 + 3] ? base + hi * 4 : -1, sp = prev >= 0 ? Math.hypot(e.x - this.ring[prev], e.y - this.ring[prev + 1], e.z - this.ring[prev + 2]) / Math.max(1e-3, t - this.ring[prev + 3]) : 0;
      if (sp > 25) { this.cnt[i] = 0; }   // teleport / respawn: restart the ribbon instead of streaking across the map
      const trail = 0.18 + Math.min(0.07, sp * 0.012), interval = trail / SEG;   // ~0.2–0.25 s of head history: short comet tails
      if (!this.cnt[i] || t - this.last[i] >= interval) { hi = this.head[i] = (hi + 1) % RING; this.cnt[i] = Math.min(RING, this.cnt[i] + 1); this.last[i] = t; }
      const w = base + hi * 4; this.ring[w] = e.x; this.ring[w + 1] = e.y; this.ring[w + 2] = e.z; this.ring[w + 3] = t;
      // glow billboards: halo + core, a touch bigger with distance so they read through the fog
      const dist = camPos.distanceTo(e), grow = 1 + dist / 35, gb = i * 2 * 6;
      for (let k = 0; k < 2; k++) { const sz = (k ? 0.05 : 0.17) * Math.sqrt(grow) * (k ? 1 : 1.2), col = k ? CORE : HALO, al = (k ? 1.0 : 0.75) * L, off = (gb + k * 6);
        const cs = [[-1, -1], [1, -1], [1, 1], [-1, -1], [1, 1], [-1, 1]];
        for (let v = 0; v < 6; v++) { const p = (off + v) * 3, q = (off + v) * 4; gp[p] = e.x + (R.x * cs[v][0] + U.x * cs[v][1]) * sz; gp[p + 1] = e.y + (R.y * cs[v][0] + U.y * cs[v][1]) * sz; gp[p + 2] = e.z + (R.z * cs[v][0] + U.z * cs[v][1]) * sz; gt[q] = col.r; gt[q + 1] = col.g; gt[q + 2] = col.b; gt[q + 3] = al; } }
      // ribbon: newest → oldest; older points rise and sway (Milo), alpha (1-age)^2, width grows toward the tail
      const n = this.cnt[i]; if (n < 2) continue; const pts = [];
      for (let k = 0; k < n; k++) { const j = base + ((hi - k + RING) % RING) * 4, age = Math.min(1, (t - this.ring[j + 3]) / trail);
        const sway = Math.sin(t * 2.1 + i * 1.7 + k * 0.6) * 0.04 * age; pts.push([this.ring[j] + R.x * sway, this.ring[j + 1] + age * 0.22, this.ring[j + 2] + R.z * sway, age]); }
      let run = 0; for (let k = 0; k < n - 1; k++) { const a = pts[k], b = pts[k + 1]; if (b[3] >= 1) break;
        if ((b[0] - a[0]) ** 2 + (b[1] - a[1] - (b[3] - a[3]) * 0.22) ** 2 + (b[2] - a[2]) ** 2 > 0.36) break;   // >0.6 m jump between samples = spawn/teleport/low-fps gap: cut
        const segL = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]), cap = (o.userData?.dead ? 0.28 : 0.42) - run;
        if (cap <= 0.01) break; if (segL > cap) { const f = cap / segL; b[0] = a[0] + (b[0] - a[0]) * f; b[1] = a[1] + (b[1] - a[1]) * f; b[2] = a[2] + (b[2] - a[2]) * f; b[3] = Math.max(b[3], 0.97); }
        run += Math.min(segL, cap);   // hard length clamp: the streak can never exceed ~0.4 m
        const dir = this._b.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]), toC = this._c.set(camPos.x - a[0], camPos.y - a[1], camPos.z - a[2]);
        const sideV = dir.cross(toC); const ln = sideV.length(); if (ln < 1e-6) continue; sideV.multiplyScalar(1 / ln);
        const wa = (0.012 + a[3] * 0.03) * Math.sqrt(grow), wb = (0.012 + b[3] * 0.03) * Math.sqrt(grow), aa = (1 - a[3]) ** 2 * L * 0.8, ab = (1 - b[3]) ** 2 * L * 0.8;
        const quad = [[a, -wa, aa], [a, wa, aa], [b, wb, ab], [a, -wa, aa], [b, wb, ab], [b, -wb, ab]], off = ((i * SEG) + k) * 6;
        for (let v = 0; v < 6; v++) { const [P0, ww, al] = quad[v], p = (off + v) * 3, q = (off + v) * 4; rp[p] = P0[0] + sideV.x * ww; rp[p + 1] = P0[1] + sideV.y * ww; rp[p + 2] = P0[2] + sideV.z * ww; rt[q] = TRAIL.r; rt[q + 1] = TRAIL.g; rt[q + 2] = TRAIL.b; rt[q + 3] = al; }
      }
    }
    this.stats.eyes = eyes; this.rib.visible = this.glow.visible = eyes > 0;
    for (const m of [this.rib, this.glow]) { m.geometry.attributes.position.needsUpdate = true; m.geometry.attributes.aTint.needsUpdate = true; }
  }
  render(renderer) { if (!this.on || !this.rib.visible) return; const ac = renderer.autoClear; renderer.autoClear = false; renderer.render(this.scene, this.camera); renderer.autoClear = ac; }
}
