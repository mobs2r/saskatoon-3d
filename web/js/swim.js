// m60 (t450u): swimming, diving, drifting ice floes and a shaped riverbed — Rust-style ice biome in late-November water.
// Generic against the water plane (WL) and the bank-distance field (meta.leadMask), so it follows any coastline / river reshape:
//  - SWIM: walk, roll or fall into open water deeper than ~1.2 m and you swim (Swim_Idle / Swim_Fwd). No stamina, no breath bar.
//    SPACE swims up, C dives (or pitch the camera down while swimming forward). Swim into a bank, a shore-ice shelf, a floe or a
//    low quay / pier pad and you pull yourself out. Only the OPEN SEA (> ~125 m off any shore) is lethal: the cold builds (frost)
//    and takes you, as before — that is the visible edge of the island, not an invisible wall.
//  - ICE: what the river shader draws as shore-fast ice is solid (walkable + skateable); open leads are water. The ice/open split is
//    read back from the river shader itself (small ortho render around the player), so what you see is what you stand on.
//    Drifting floes (instanced, 3 shapes) ride the open channel + sea; stand on them and they carry you.
//  - DIVE: under the surface: murky fog + tint, PSX wobble, caustics on a sculpted bed (scour channel, silt ridges, sandbars),
//    Rust-style ice blocks resting on the bed, rocks, and a few era wrecks (drums, tires, Midtown carts, a sunk sedan). The bed and
//    its props are built in 64 m chunks around the player only and are drawn only while the camera is under water.
import * as THREE from 'three';
import { V } from './world.js';
import { PSX, psxMaterial } from './psx.js';
import { sfx } from './dialogue.js';

export const WL = 0.02;            // water plane height (world.js buildRiver)
const SURF = WL - 0.08;            // model origin while at the surface (the UAL swim clips put the waterline at the root)
const ENTER_D = -1.2, WADE_D = -1.0;   // bed depth to start swimming / to stand up again (hysteresis)
const ICE_T = 0.06;                // shore-ice top above the water plane
const CH = 64, CELL = 2;           // bed chunks (m) and cell size
const FLOE_CELL = 36, FLOE_R = 300;

// deterministic hash + value noise (JS side only; never compared against GPU noise)
const h2 = (i, j, s = 0) => { let n = (Math.imul(i | 0, 374761393) + Math.imul(j | 0, 668265263) + Math.imul(s | 0, 2147483647)) | 0; n = Math.imul(n ^ (n >>> 13), 1274126177); n ^= n >>> 16; return (n >>> 0) / 4294967296; };
const vn = (x, y, s = 0) => { const i = Math.floor(x), j = Math.floor(y); let fx = x - i, fy = y - j; fx = fx * fx * (3 - 2 * fx); fy = fy * fy * (3 - 2 * fy); const a = h2(i, j, s), b = h2(i + 1, j, s), c = h2(i, j + 1, s), d = h2(i + 1, j + 1, s); return a + (b - a) * fx + (c - a) * fy + (a - b - c + d) * fx * fy; };
const ss = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const segD = (x, y, a, b) => { const dx = b[0] - a[0], dy = b[1] - a[1], L2 = dx * dx + dy * dy || 1, t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (y - a[1]) * dy) / L2)); return Math.hypot(x - a[0] - dx * t, y - a[1] - dy * t); };

export function buildSwim({ scene, S, ground, T, player, renderer, camera, cam, sky, DAY }) {
  const meta = S.meta, P = player, W = P.W;
  // ---------- fields: bank distance (leadMask, 8 m), sea mask ----------
  const LM = meta.leadMask, LD = LM?.tex?.image?.data, LW = LM?.tex?.image?.width, LH = LM?.tex?.image?.height, LR = LM?.region;
  function leadDist(x, y) {
    if (!LD) return 127.5; const u = (x - LR[0]) / LR[2], v = (y - LR[1]) / LR[3]; if (u < 0 || v < 0 || u > 1 || v > 1) return 127.5;
    const fx = Math.min(LW - 1.001, Math.max(0, u * LW - 0.5)), fy = Math.min(LH - 1.001, Math.max(0, v * LH - 0.5)), i = fx | 0, j = fy | 0, a = fx - i, b = fy - j, k = j * LW + i;
    return ((LD[k] * (1 - a) + LD[k + 1] * a) * (1 - b) + (LD[k + LW] * (1 - a) + LD[k + LW + 1] * a) * b) / 2;
  }
  let SEA = null; try { const c = meta.seaMask?.tex?.image; if (c && c.getContext) SEA = { d: c.getContext('2d').getImageData(0, 0, c.width, c.height).data, w: c.width, h: c.height, r: meta.seaMask.region }; } catch (e) { console.warn('swim seaMask', e); }
  function seaVal(x, y) { if (!SEA) return y < -3300 ? 1 : 0; const u = (x - SEA.r[0]) / SEA.r[2], v = (y - SEA.r[1]) / SEA.r[3]; if (u < 0 || v < 0 || u > 1 || v > 1) return 1; const i = Math.min(SEA.w - 1, Math.max(0, Math.round(u * SEA.w - 0.5))), j = Math.min(SEA.h - 1, Math.max(0, Math.round((1 - v) * SEA.h - 0.5))); return SEA.d[(j * SEA.w + i) * 4] / 255; }
  const inWater = (x, y) => ground.at(x, y) < WL - 0.12;
  // shaped bed: shallow margin along the bank, a scoured channel, slow meander of the deep line, silt ridges + sandbars; the sea shelves off
  function bedZ(x, y) {
    const g = ground.at(x, y); if (!(g < WL - 0.12)) return g;
    const d = leadDist(x, y), sea = seaVal(x, y) > 0.55;
    let D = 0.62 + 4.6 * ss(0, 30, d) * (0.78 + 0.44 * vn(x * 0.011, y * 0.011, 3));
    D += (vn(x * 0.07, y * 0.07, 5) - 0.5) * 1.1 * ss(3, 14, d) + (vn(x * 0.21, y * 0.21, 9) - 0.5) * 0.35 * ss(2, 8, d);
    if (sea) D += 7.5 * ss(30, 140, d);
    return Math.min(g - 0.05, WL - D);
  }
  // ---------- ice / open split, read back from the river shader ----------
  let riverMesh = null; scene.traverse(o => { if (!riverMesh && o.isMesh && o.material?.uniforms?.uLeadOn) riverMesh = o; });
  if (riverMesh) riverMesh.material.side = THREE.DoubleSide;   // seen from below while diving (back faces are never in view from above)
  const IG = { N: 128, S: 2, cx: 1e9, cy: 1e9, d: null, ok: false, tried: false };
  let rbScene = null, rbCam = null, rbRT = null;
  try {
    const rm = riverMesh?.material; let fs = rm?.fragmentShader || '';
    const f2 = fs.replace('open = max(open, ch * (1.0 - pan));', 'open = max(open, ch);').replace(/gl_FragColor = vec4\(col, 1\.0\);\s*\}\s*$/, 'gl_FragColor = vec4(edge, edge, edge, 1.0); }');
    if (rm && renderer && f2 !== fs && /vec4\(edge, edge, edge/.test(f2)) {
      const mat = new THREE.ShaderMaterial({ uniforms: rm.uniforms, defines: { ...(rm.defines || {}) }, vertexShader: rm.vertexShader, fragmentShader: f2 });
      const half = IG.N * IG.S / 2; rbScene = new THREE.Scene(); const pm = new THREE.Mesh(new THREE.PlaneGeometry(half * 2, half * 2).rotateX(-Math.PI / 2), mat); pm.frustumCulled = false; rbScene.add(pm); rbScene.userData.pm = pm;
      rbCam = new THREE.OrthographicCamera(-half, half, half, -half, 1, 400); rbCam.up.set(0, 0, -1);
      rbRT = new THREE.WebGLRenderTarget(IG.N, IG.N, { depthBuffer: false, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter });
      IG.d = new Uint8Array(IG.N * IG.N * 4);
      try { renderer.compile(rbScene, rbCam); } catch (e) {}   // compile at load, not on the first swim
    }
  } catch (e) { console.warn('swim readback setup', e); rbScene = null; }
  function iceRefresh(cx, cy) {
    IG.tried = true; IG.cx = Math.round(cx / 16) * 16; IG.cy = Math.round(cy / 16) * 16; IG.ok = false; if (!rbScene) return;
    try {
      const half = IG.N * IG.S / 2; rbScene.userData.pm.position.set(IG.cx, WL, -IG.cy); rbCam.position.set(IG.cx, 200, -IG.cy); rbCam.lookAt(IG.cx, 0, -IG.cy); rbCam.updateMatrixWorld(true);
      const prev = renderer.getRenderTarget(), cc = renderer.getClearColor(new THREE.Color()), ca = renderer.getClearAlpha(); renderer.setRenderTarget(rbRT); renderer.setClearColor(0x000000, 1); renderer.clear(true, false, false); renderer.render(rbScene, rbCam); renderer.readRenderTargetPixels(rbRT, 0, 0, IG.N, IG.N, IG.d); renderer.setRenderTarget(prev); renderer.setClearColor(cc, ca);
      // sanity: cells far out in the channel (> 52 m from any bank: wider than any shelf) must read open, else distrust the readback
      let chk = 0, bad = 0; for (let j = 4; j < IG.N; j += 12) for (let i = 4; i < IG.N; i += 12) { const x = IG.cx - half + (i + 0.5) * IG.S, y = IG.cy - half + (j + 0.5) * IG.S; if (inWater(x, y) && leadDist(x, y) > 52) { chk++; if (IG.d[(j * IG.N + i) * 4] < 128) bad++; } }
      IG.ok = !(chk > 3 && bad > chk * 0.25); if (!IG.ok) console.warn('swim: ice readback distrusted', bad, '/', chk);
    } catch (e) { console.warn('swim readback', e); IG.ok = false; }
  }
  // shore-fast ice: true where the river shader draws ice (no floes, no frazil pans: those are slush you swim through)
  function openCap(x, y) {   // m62b: prison wreck → wash-up open-water capsule (must match the river shader)
    const A = PSX.uniforms.uOpenA?.value; if (!A || A.w < 0.5) return false;
    const B = PSX.uniforms.uOpenB.value, bax = B.x - A.x, bay = B.y - A.y, l2 = bax * bax + bay * bay || 1e-4;
    const h = Math.max(0, Math.min(1, ((x - A.x) * bax + (y - A.y) * bay) / l2));
    const rad = A.z + (B.z - A.z) * h; return Math.hypot(x - A.x - bax * h, y - A.y - bay * h) < rad;
  }
  function iceAt(x, y) {
    if (seaVal(x, y) > 0.55) return false;
    if (openCap(x, y)) return false;
    const half = IG.N * IG.S / 2, i = Math.floor((x - IG.cx + half) / IG.S), j = Math.floor((y - IG.cy + half) / IG.S);
    if (IG.ok && i >= 0 && j >= 0 && i < IG.N && j < IG.N) return IG.d[(j * IG.N + i) * 4] < 128;
    return leadDist(x, y) < 31;   // fallback: mean shelf width
  }
  // ---------- bridges to keep floes clear of; the Traffic (Victoria) Bridge rubble stays open for the prison-bus pass ----------
  const BR = (S.bridges || []).filter(b => b.pts?.length > 1).map(b => ({ pts: b.pts, r: /Traffic|Victoria/i.test(b.n || '') ? 55 : 22 + (b.w || 6) / 2, vic: /Traffic|Victoria/i.test(b.n || '') }));
  const nearBridge = (x, y, vicOnly = false) => { for (const b of BR) { if (vicOnly && !b.vic) continue; for (let i = 0; i < b.pts.length - 1; i++) if (segD(x, y, b.pts[i], b.pts[i + 1]) < b.r) return true; } return false; };

  // ---------- ice floes ----------
  const floeGeo = (seed) => { const n = 7 + (seed % 3), pts = []; for (let k = 0; k < n; k++) { const a = k / n * Math.PI * 2 + (h2(seed, k) - 0.5) * 0.5, r = 0.72 + h2(k, seed, 7) * 0.32; pts.push([Math.cos(a) * r, Math.sin(a) * r]); }
    const pos = [], col = [], uv = [], top = 0.26, bot = -0.75, tc = [0.93, 0.95, 0.97], sc = [0.62, 0.76, 0.84], bc = [0.38, 0.52, 0.6];
    const push = (p, c) => { pos.push(...p); col.push(...c); uv.push(p[0] * 0.6, p[2] * 0.6); };
    for (let k = 0; k < n; k++) { const a = pts[k], b = pts[(k + 1) % n]; const ta = top + (h2(seed, k, 3) - 0.5) * 0.08, tb = top + (h2(seed, (k + 1) % n, 3) - 0.5) * 0.08;
      push([0, top + 0.03, 0], tc); push([a[0], ta, -a[1]], tc); push([b[0], tb, -b[1]], tc);   // top (slight crown)
      push([a[0], ta, -a[1]], sc); push([a[0] * 0.86, bot, -a[1] * 0.86], bc); push([b[0] * 0.86, bot, -b[1] * 0.86], bc);   // sides taper under water
      push([a[0], ta, -a[1]], sc); push([b[0] * 0.86, bot, -b[1] * 0.86], bc); push([b[0], tb, -b[1]], sc);
      push([0, bot, 0], bc); push([b[0] * 0.86, bot, -b[1] * 0.86], bc); push([a[0] * 0.86, bot, -a[1] * 0.86], bc); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.computeVertexNormals(); return g; };
  const floeMat = psxMaterial({ map: T.ice, vertexColors: true, tint: 0xf4f8fa });
  const FMAX = 48, floeIM = [0, 1, 2].map(s => { const m = new THREE.InstancedMesh(floeGeo(11 + s * 5), floeMat, FMAX); m.count = 0; m.frustumCulled = false; m.name = 'swim-floes'; scene.add(m); return m; });
  const floeCells = new Map(); let floes = [], floeKey = '';
  function floeCell(ci, cj) {
    const key = ci + ',' + cj; if (floeCells.has(key)) return floeCells.get(key);
    let f = null; const r0 = h2(ci, cj, 21);
    if (r0 < 0.42) { const hx = (ci + 0.2 + 0.6 * h2(ci, cj, 22)) * FLOE_CELL, hy = (cj + 0.2 + 0.6 * h2(ci, cj, 23)) * FLOE_CELL, r = 1.7 + 3.0 * h2(ci, cj, 24) ** 1.6, rad = 3 + 7 * h2(ci, cj, 25);
      const d = leadDist(hx, hy), sea = seaVal(hx, hy) > 0.6;
      if (inWater(hx, hy) && ((d > 36 + r + rad * 0.5) || (sea && d > 10 + r + rad)) && !nearBridge(hx, hy)) f = { hx, hy, r, rad, w: (0.03 + 0.04 * h2(ci, cj, 26)) * (h2(ci, cj, 27) < 0.5 ? -1 : 1), ph: h2(ci, cj, 28) * 6.283, a0: h2(ci, cj, 29) * 6.283, sh: (ci * 7 + cj * 3 & 0x7fffffff) % 3, x: hx, y: hy, vx: 0, vy: 0, top: WL + 0.26, yaw: 0 }; }
    floeCells.set(key, f); return f;
  }
  function floeSet(px, py) {
    const ci0 = Math.floor(px / FLOE_CELL), cj0 = Math.floor(py / FLOE_CELL), key = ci0 + ',' + cj0; if (key === floeKey) return; floeKey = key;
    const R = Math.ceil(FLOE_R / FLOE_CELL), out = [];
    for (let j = -R; j <= R; j++) for (let i = -R; i <= R; i++) { if (i * i + j * j > R * R) continue; const f = floeCell(ci0 + i, cj0 + j); if (f) out.push(f); }
    out.sort((a, b) => Math.hypot(a.hx - px, a.hy - py) - Math.hypot(b.hx - px, b.hy - py)); floes = out.slice(0, FMAX * 3);
  }
  const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _s = new THREE.Vector3(), _e = new THREE.Euler(), _p = new THREE.Vector3();
  function floeUpdate(t, dt, px = 0, py = 0) {
    const n = [0, 0, 0];
    for (const f of floes) {
      const cx = 0.22 + Math.sin(t * 0.15 + f.ph) * 0.04, cy = 0.05 + Math.cos(t * 0.11 + f.ph) * 0.03;   // m62b: slow eastward current, not an in-place orbit
      const x = f.x + cx * dt, y = f.y + cy * dt;
      f.vx = dt > 0 ? (x - f.x) / dt : 0; f.vy = dt > 0 ? (y - f.y) / dt : 0; if (Math.abs(f.vx) > 3 || Math.abs(f.vy) > 3) f.vx = f.vy = 0; f.x = x; f.y = y; f.yaw = f.ph + t * f.w * 0.15;
      if (Math.hypot(f.x - px, f.y - py) > 48) { const wx = 36, wy = 16; if (f.x - f.hx > wx) f.x -= wx * 2; if (f.x - f.hx < -wx) f.x += wx * 2; if (f.y - f.hy > wy) f.y -= wy * 2; if (f.y - f.hy < -wy) f.y += wy * 2; }
      f.bob = Math.sin(t * 0.9 + f.ph) * 0.03; f.top = WL + 0.26 * Math.min(1.25, 0.75 + f.r * 0.12) + f.bob;
      const im = floeIM[f.sh]; if (n[f.sh] >= FMAX) continue;
      _e.set(Math.sin(t * 0.7 + f.ph) * 0.012, f.yaw, Math.cos(t * 0.6 + f.ph) * 0.012); _q.setFromEuler(_e); _s.set(f.r, Math.min(1.25, 0.75 + f.r * 0.12), f.r);
      _m.compose(_p.set(x, WL + f.bob, -y), _q, _s); im.setMatrixAt(n[f.sh]++, _m);
    }
    for (let k = 0; k < 3; k++) { floeIM[k].count = n[k]; floeIM[k].instanceMatrix.needsUpdate = true; }
  }
  function floeAt(x, y) { for (const f of floes) { const dx = x - f.x, dy = y - f.y; if (dx * dx + dy * dy < (f.r * 0.8) ** 2) return f; } return null; }

  // ---------- walkable ice + floes, skateable ----------
  const surf0 = W.surface, paved0 = W.paved?.bind(W);
  W.surface = (x, y, zMax) => {
    const s = surf0(x, y, zMax); if (s > WL - 0.08) return s;
    let best = s;
    if ((zMax === undefined || zMax >= WL + ICE_T - 0.4) && iceAt(x, y)) best = Math.max(best, WL + ICE_T);
    const f = floeAt(x, y); if (f && (zMax === undefined || zMax >= f.top - 0.45)) best = Math.max(best, f.top);
    return best;
  };
  if (paved0) W.paved = (x, y) => paved0(x, y) || (ground.at(x, y) < WL - 0.08 && (iceAt(x, y) || !!floeAt(x, y)));

  // ---------- the bed: chunks, caustics, props ----------
  const bedMat = psxMaterial({ map: T.dirt || T.rock, vertexColors: true });
  bedMat.uniforms.uCaus = { value: 0.6 };
  bedMat.fragmentShader = 'uniform float uCaus;\n' + bedMat.fragmentShader.replace('vec3 Ls = sunLight(vLight); col *= Ls;', `vec3 Ls = sunLight(vLight); col *= Ls;
    { vec2 q = vWorld.xz * 0.28; float c1 = vnoise(q + vec2(uTime * 0.21, uTime * 0.14)), c2 = vnoise(q * 0.87 - vec2(uTime * 0.13, -uTime * 0.17)), c3 = vnoise(q * 1.9 + vec2(-uTime * 0.09, uTime * 0.11));
      float cc = smoothstep(0.15, 0.85, 0.55 + 0.45 * (c1 * 0.5 + c2 * 0.3 + c3 * 0.2)); col += vec3(0.28, 0.38, 0.34) * cc * 0.45 * uCaus * clamp(1.0 + vWorld.y * 0.12, 0.25, 1.0); }   // m62b: soft caustics, not a net`);
  bedMat.vertexShader = bedMat.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n  transformed.y += sin(uTime * 1.1 + position.x * 0.35 + position.z * 0.27) * 0.06;');   // PSX underwater wobble
  const bedGrp = new THREE.Group(); bedGrp.name = 'swim-bed'; bedGrp.visible = false; scene.add(bedGrp);
  const chunks = new Map(); let chunkKey = '';
  // prop kinds (instanced): Rust-style ice blocks, rocks, rusted drums, tires, Midtown carts, a sunk sedan
  const rough = (g, seed, k) => { if (g.index) g = g.toNonIndexed(); const p = g.attributes.position, mapV = new Map(); for (let i = 0; i < p.count; i++) { const key = p.getX(i).toFixed(3) + ',' + p.getY(i).toFixed(3) + ',' + p.getZ(i).toFixed(3); let s = mapV.get(key); if (s == null) { s = 1 + (h2(mapV.size, seed) - 0.5) * k; mapV.set(key, s); } p.setXYZ(i, p.getX(i) * s, p.getY(i) * s * 0.8, p.getZ(i) * s); } g.computeVertexNormals(); return g; };
  const colorize = (g, fn) => { const p = g.attributes.position, c = []; for (let i = 0; i < p.count; i++) c.push(...fn(p.getY(i), i)); g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); return g; };
  const box = (sx, sy, sz, x, y, z) => new THREE.BoxGeometry(sx, sy, sz).translate(x, y, z);
  const merge = (gs) => { const pos = [], nor = [], uv = []; for (const g of gs) { const a = g.index ? g.toNonIndexed() : g; pos.push(...a.attributes.position.array); nor.push(...a.attributes.normal.array); uv.push(...(a.attributes.uv?.array || new Float32Array(a.attributes.position.count * 2))); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); return g; };
  const KINDS = {
    ice: { geo: colorize(rough(new THREE.IcosahedronGeometry(1, 0), 3, 0.55), (y, i) => { const k = 0.9 + 0.14 * h2(i / 3 | 0, 1); return [0.88 * k, 0.96 * k, 1.0 * k]; }), mat: psxMaterial({ map: T.ice, vertexColors: true, tint: 0xf4fcff }), cap: 260, solid: 0.8 },   // m62b: brighter bed ice
    rock: { geo: colorize(rough(new THREE.DodecahedronGeometry(1, 0), 8, 0.5), (y, i) => { const k = 0.7 + 0.3 * h2(i / 3 | 0, 2); return [0.52 * k, 0.48 * k, 0.42 * k]; }), mat: psxMaterial({ map: T.rock, vertexColors: true }), cap: 220, solid: 0.75 },
    drum: { geo: new THREE.CylinderGeometry(0.29, 0.29, 0.88, 8).translate(0, 0.44, 0), mat: psxMaterial({ map: T.steel, tint: 0x6a3a22 }), cap: 40, solid: 0 },
    tire: { geo: new THREE.TorusGeometry(0.33, 0.12, 5, 9).rotateX(Math.PI / 2).translate(0, 0.12, 0), mat: psxMaterial({ tint: 0x1c1c1c }), cap: 60, solid: 0 },
    cart: { geo: merge([box(0.9, 0.04, 0.56, 0, 0.42, 0), box(0.9, 0.5, 0.03, 0, 0.67, 0.27), box(0.9, 0.5, 0.03, 0, 0.67, -0.27), box(0.03, 0.5, 0.56, 0.45, 0.67, 0), box(0.03, 0.5, 0.56, -0.45, 0.67, 0), box(0.04, 0.42, 0.04, 0.4, 0.21, 0.24), box(0.04, 0.42, 0.04, -0.4, 0.21, 0.24), box(0.04, 0.42, 0.04, 0.4, 0.21, -0.24), box(0.04, 0.42, 0.04, -0.4, 0.21, -0.24), box(0.04, 0.04, 0.6, 0.55, 0.95, 0)]), mat: psxMaterial({ map: T.chainlink, tint: 0x9a9890, alphaTest: 0.3, side: THREE.DoubleSide }), cap: 24, solid: 0 },
    sedan: { geo: merge([box(4.5, 0.7, 1.75, 0, 0.55, 0), box(2.3, 0.55, 1.6, -0.2, 1.17, 0), ...[[1.45, 0.8], [1.45, -0.8], [-1.4, 0.8], [-1.4, -0.8]].map(([x, z]) => new THREE.CylinderGeometry(0.32, 0.32, 0.2, 7).rotateX(Math.PI / 2).translate(x, 0.3, z))]), mat: psxMaterial({ map: T.steel, tint: 0x4a3a30 }), cap: 6, solid: 2.0 },
  };
  for (const [k, K] of Object.entries(KINDS)) { K.im = new THREE.InstancedMesh(K.geo, K.mat, K.cap); K.im.count = 0; K.im.frustumCulled = false; K.im.name = 'swim-' + k; bedGrp.add(K.im); }
  function buildChunk(ci, cj) {
    const x0 = ci * CH, y0 = cj * CH, N = CH / CELL + 1, Z = new Float32Array(N * N), wet = new Uint8Array(N * N); let any = 0;
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const x = x0 + i * CELL, y = y0 + j * CELL, g = ground.at(x, y); if (g < WL - 0.12) { Z[j * N + i] = bedZ(x, y); wet[j * N + i] = 1; any++; } else Z[j * N + i] = g - 0.05; }
    const ch = { ci, cj, mesh: null, props: [], solid: [] };
    if (!any) return ch;
    const pos = [], col = [], uv = [], idx = [];
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const x = x0 + i * CELL, y = y0 + j * CELL, z = Z[j * N + i], dep = WL - z, n = vn(x * 0.3, y * 0.3, 41);
      pos.push(x, z, -y); uv.push(x / 4, y / 4); const k = (0.62 + 0.2 * n) * (1 - 0.05 * Math.min(6, dep)); col.push(0.62 * k + 0.08, 0.6 * k + 0.06, 0.5 * k + 0.02); }
    for (let j = 0; j < N - 1; j++) for (let i = 0; i < N - 1; i++) { const a = j * N + i, b = a + 1, c = a + N, d = c + 1; if (!(wet[a] | wet[b] | wet[c] | wet[d])) continue; idx.push(a, b, d, a, d, c); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals(); g.computeBoundingSphere();
    ch.mesh = new THREE.Mesh(g, bedMat); ch.mesh.frustumCulled = true; bedGrp.add(ch.mesh);
    // props on the bed (deterministic per 8 m cell)
    for (let j = 0; j < CH / 8; j++) for (let i = 0; i < CH / 8; i++) {
      const gi = ci * 8 + i, gj = cj * 8 + j, r = h2(gi, gj, 51), x = (gi + 0.15 + 0.7 * h2(gi, gj, 52)) * 8, y = (gj + 0.15 + 0.7 * h2(gi, gj, 53)) * 8; if (!inWater(x, y)) continue;
      const z = bedZ(x, y), dep = WL - z; if (dep < 1.0) continue; const vic = nearBridge(x, y, true), yaw = h2(gi, gj, 54) * 6.283;
      let kind = null, sc = 1;
      if (r < 0.32) { kind = 'ice'; sc = 0.7 + 2.0 * h2(gi, gj, 55) ** 2; }   // m62b: more, larger bed ice
      else if (r < 0.44) { kind = 'rock'; sc = 0.35 + 1.1 * h2(gi, gj, 56) ** 2; }
      else if (!vic && r < 0.355) kind = 'drum'; else if (!vic && r < 0.372) kind = 'tire'; else if (!vic && r < 0.381) kind = 'cart'; else if (!vic && r < 0.3835 && dep > 2.6) kind = 'sedan';
      if (!kind) continue;
      if (kind === 'ice' && dep < 1.2) sc = Math.min(sc, Math.max(0.55, dep * 0.7));   // m62b: less shrink in the shallows
      const tilt = kind === 'drum' && h2(gi, gj, 57) < 0.6 ? Math.PI / 2 : (h2(gi, gj, 58) - 0.5) * 0.5, sink = kind === 'ice' || kind === 'rock' ? 0.35 * sc : kind === 'sedan' ? 0.25 : 0.05;
      ch.props.push({ kind, x, y, z: z - sink, yaw, tilt, sc });
      if (KINDS[kind].solid && sc * KINDS[kind].solid > 0.7) ch.solid.push({ x, y, z0: z - sink - sc, z1: z - sink + sc * (kind === 'sedan' ? 1.4 : 0.8), r: kind === 'sedan' ? 2.0 : sc * KINDS[kind].solid });
    }
    return ch;
  }
  let active = [];
  function chunkSet(px, py, budget) {
    const ci0 = Math.floor(px / CH), cj0 = Math.floor(py / CH), want = [];
    for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) want.push([ci0 + i, cj0 + j]);
    let built = 0, changed = false;
    for (const [ci, cj] of want) { const k = ci + ',' + cj; if (!chunks.has(k)) { if (built >= budget) continue; chunks.set(k, buildChunk(ci, cj)); built++; changed = true; } }
    const key = ci0 + ',' + cj0 + ':' + chunks.size; if (key !== chunkKey || changed) { chunkKey = key; active = want.map(([ci, cj]) => chunks.get(ci + ',' + cj)).filter(Boolean);
      for (const [k, ch] of chunks) { const [ci, cj] = k.split(',').map(Number), on = Math.abs(ci - ci0) <= 1 && Math.abs(cj - cj0) <= 1; if (ch.mesh) ch.mesh.visible = on;
        if (Math.abs(ci - ci0) > 3 || Math.abs(cj - cj0) > 3) { if (ch.mesh) { bedGrp.remove(ch.mesh); ch.mesh.geometry.dispose(); } chunks.delete(k); } }
      const n = {}; for (const K of Object.values(KINDS)) K.im.count = 0;
      for (const ch of active) for (const p of ch.props) { const K = KINDS[p.kind]; if (K.im.count >= K.cap) continue; _e.set(p.kind === 'drum' ? p.tilt : p.tilt * 0.3, p.yaw, p.kind === 'drum' ? 0 : p.tilt * 0.4); _q.setFromEuler(_e); _s.setScalar(p.sc); _m.compose(_p.set(p.x, p.z, -p.y), _q, _s); K.im.setMatrixAt(K.im.count++, _m); }
      for (const K of Object.values(KINDS)) K.im.instanceMatrix.needsUpdate = true; }
    return built;
  }

  // ---------- underwater look ----------
  const murk = new THREE.Color(), murkDay = new THREE.Color(0.17, 0.235, 0.225), murkNight = new THREE.Color(0.012, 0.022, 0.028);
  const veil = document.createElement('div'); veil.id = 'swim-veil'; veil.style.cssText = 'position:fixed;inset:0;pointer-events:none;z-index:24;opacity:0;background:radial-gradient(ellipse at 50% 35%, rgba(40,70,60,0) 35%, rgba(8,22,20,0.55) 80%, rgba(2,8,8,0.9) 100%)';
  document.body.appendChild(veil);
  const UW = { under: false, saved: null, bgPrev: null, skyPrev: true };
  const prevFog = window.__FOGOVR;
  window.__FOGOVR = (U) => { try { prevFog?.(U); } catch (e) {} applyUnder(U); };
  function camInWater() { const c = camera.position; return c.y < WL - 0.03 && c.y < 20000 && ground.at(c.x, -c.z) < WL - 0.12 && !window.__INT?.inside; }
  function applyUnder(U) {
    const u = camInWater();
    if (u) {
      const n = window.__DAY?.n ?? DAY?.n ?? 0, dep = Math.max(0, WL - camera.position.y);
      murk.copy(murkDay).lerp(murkNight, Math.min(1, n * 1.1)).multiplyScalar(Math.max(0.45, 1 - dep * 0.05));
      if (!UW.under) { UW.under = true; UW.bgPrev = scene.background; UW.skyPrev = sky ? sky.visible : true; bedGrp.visible = true; veil.style.opacity = '1'; }
      U.uFogCol.value.copy(murk); U.uFog.value.set(0.5, 15 - 4 * Math.min(1, n)); scene.background = murk; if (sky) sky.visible = false;
      bedMat.uniforms.uCaus.value = 0.65 * (1 - Math.min(1, n * 1.2));
      camera.rotation.z += Math.sin(performance.now() / 900) * 0.006;   // slow sway
    } else if (UW.under) { UW.under = false; scene.background = UW.bgPrev; if (sky) sky.visible = UW.skyPrev; bedGrp.visible = false; veil.style.opacity = '0'; }
  }

  // ---------- surface fx: rings, bubbles, splash ----------
  const ringMat = new THREE.MeshBasicMaterial({ color: 0xdce8ec, transparent: true, opacity: 0, depthWrite: false, fog: true });
  const rings = Array.from({ length: 6 }, () => { const m = new THREE.Mesh(new THREE.RingGeometry(0.55, 0.72, 14).rotateX(-Math.PI / 2), ringMat.clone()); m.visible = false; m.userData.t = 9; scene.add(m); return m; });
  let ringT = 0, ringI = 0;
  const NB = 24, bpos = new Float32Array(NB * 3), bv = new Float32Array(NB); for (let i = 0; i < NB; i++) bpos[i * 3 + 1] = -1e5;
  const bg = new THREE.BufferGeometry(); bg.setAttribute('position', new THREE.BufferAttribute(bpos, 3));
  const bubbles = new THREE.Points(bg, new THREE.PointsMaterial({ color: 0xcfe6e6, size: 0.035, transparent: true, opacity: 0.6, depthWrite: false })); bubbles.frustumCulled = false; scene.add(bubbles); let bI = 0, bT = 0;
  const SPL = []; const splash = (x, y, n = 16) => { try { sfx('splash'); } catch (e) {} for (let i = 0; i < n; i++) { const s = new THREE.Mesh(new THREE.SphereGeometry(0.05 + Math.random() * 0.07, 4, 3), new THREE.MeshBasicMaterial({ color: 0xe8f2ff })); s.position.copy(V(x, y, WL + 0.1)); s.userData.v = new THREE.Vector3((Math.random() - 0.5) * 3, 2 + Math.random() * 3, (Math.random() - 0.5) * 3); scene.add(s); SPL.push(s); } };

  // ---------- the swimmer ----------
  const st = { on: false, vz: 0, t: 0, ft: 0, lift: 0, climb: null, cold: 0, hint: 0, warn: 0, under: false };
  const MS = () => window.__MS || window.__LIFE?.MS;
  function canEnter(x, y, z) { if (!inWater(x, y) || iceAt(x, y) || floeAt(x, y)) return false; if (z > WL + 0.05) return false; return bedZ(x, y) < ENTER_D; }
  function enter(vz) {
    st.on = true; st.climb = null; st.t = 0; if (P.mode === 'skate') { P.mode = 'walk'; P.v = 0; P.endCombo?.(true); }
    P.sub = 'swim'; P.trick = null; P.grind = null; P.pk = null; P.hang = null; P.charging = false; st.vz = Math.max(-6, Math.min(0, (vz || 0) * 0.45)); if (P.z > SURF) P.z = Math.max(SURF - 0.05, Math.min(P.z, WL - 0.2));
    splash(P.p.x, P.p.y, vz < -6 ? 24 : 12); P.play('Swim_Idle_Loop', 0.15);
    if (st.hint <= 0) { MS()?.pop?.('SWIMMING — SPACE up · C dive · swim into a bank, ice edge or floe to climb out', '#bfe4ff'); st.hint = 90; }
  }
  function leave(z) { st.on = false; st.climb = null; P.sub = 'ground'; P.z = z; P.vz = 0; P.swimPitch = 0; P.fallFrom = z; P.play('Idle_Loop', 0.2); }
  // called from Player.update before the normal on-foot / skate step; returns true when it handled the frame
  function step(P_, dt, camYaw, fwd, back, left, right) {
    if (P_ !== P) return false;
    st.hint -= dt; st.t += dt;
    if (st.on && P.sub !== 'swim') { st.on = false; P.swimPitch = 0; }   // spawned / teleported / died out of the water
    if (P.driving || P.grabbed || P.downed || window.__INT?.inside || P.z > 20000) return false;
    if (!st.on) {
      // ride a floe you're standing on
      if ((P.sub === 'ground' || P.sub === 'manual') && P.z > WL) { const f = floeAt(P.p.x, P.p.y); if (f && Math.abs(P.z - f.top) < 0.2) { P.p.x += f.vx * dt; P.p.y += f.vy * dt; P.z = f.top; } }
      if (!['ground', 'air', 'manual', 'bail'].includes(P.sub)) return false;
      const zNext = P.z + (P.sub === 'air' ? Math.min(0, P.vz) * dt : 0);
      if (!canEnter(P.p.x, P.p.y, zNext)) return false;
      enter(P.sub === 'air' ? P.vz : 0);
    }
    if (st.climb) { const c = st.climb; c.t += dt; const u = Math.min(1, c.t / c.dur), e = u * u * (3 - 2 * u);
      P.z = c.z0 + (c.z1 - c.z0) * Math.min(1, e * 1.6); const h = Math.max(0, (u - 0.35) / 0.65); P.p.x = c.x0 + (c.x1 - c.x0) * h; P.p.y = c.y0 + (c.y1 - c.y0) * h; P.swimPitch = 0;
      if (u >= 1) leave(c.z1); return true; }
    const k = P.keys, up = k.has('Space'), down = k.has('KeyC') || k.has('ControlLeft'), x = P.p.x, y = P.p.y;
    const bed = bedZ(x, y), lid = iceAt(x, y) || !!floeAt(x, y); st.lift += (((P.z > SURF - 0.4 && Math.hypot(P.hv.x, P.hv.y) > 0.35) ? 0.05 : 0) - st.lift) * Math.min(1, dt * 3); const top = lid ? WL - 0.7 : SURF + st.lift, atTop = P.z >= top - 0.12;
    const ix = right - left, iy = fwd - back, mv = ix || iy, under = P.z < SURF - 0.35;
    let tx = 0, ty = 0; const sp = (under ? 2.1 : 1.7) * (P.sprint ? 1.6 : 1) * (P.loadMul ?? 1);
    if (mv) { const a = camYaw + Math.atan2(-ix, iy); tx = Math.cos(a) * sp; ty = Math.sin(a) * sp; }
    P.hv.x += (tx - P.hv.x) * Math.min(1, dt * 2.6); P.hv.y += (ty - P.hv.y) * Math.min(1, dt * 2.6);
    const hsp = Math.hypot(P.hv.x, P.hv.y); if (hsp > 0.2) { let d = Math.atan2(P.hv.y, P.hv.x) - P.yaw; d = Math.atan2(Math.sin(d), Math.cos(d)); P.yaw += d * Math.min(1, dt * 5); }
    // vertical: SPACE up, C down, camera pitch steers a forward stroke, gentle buoyancy otherwise
    const pitch = cam?.pitch ?? 0.27; let vzT = down ? -2.0 : up ? 2.0 : 0.35;
    if (!up && !down && fwd > 0.3 && (under || pitch > 0.75)) vzT = Math.max(-2.2, Math.min(1.6, -(pitch - 0.3) * 3.2 * sp / 2));
    st.vz += (vzT - st.vz) * Math.min(1, dt * 2.4); P.z += st.vz * dt;
    if (P.z > top) { P.z = lid ? top : top + Math.sin(st.t * 1.8) * 0.035; st.vz = Math.min(st.vz, 0); }
    const fl = bed + (st.under ? 0.25 : 0.95); if (P.z < fl) { P.z = fl; st.vz = Math.max(0, st.vz); }
    P.p.x += P.hv.x * dt; P.p.y += P.hv.y * dt;
    try { W.col.resolve(P.p, 0.35, P.z + 0.4, 0); } catch (e) {}
    for (const ch of active) for (const s of ch.solid) { if (P.z + 1.4 < s.z0 || P.z > s.z1) continue; const dx = P.p.x - s.x, dy = P.p.y - s.y, d = Math.hypot(dx, dy), R = s.r + 0.35; if (d < R && d > 1e-4) { P.p.x = s.x + dx / d * R; P.p.y = s.y + dy / d * R; } }
    const nx = P.p.x, ny = P.p.y;
    // out of the water: wade where the bed shoals; pull out onto banks / ice / floes / low quays
    if (inWater(nx, ny)) { if (P.z >= SURF - 0.3 && bedZ(nx, ny) > WADE_D) { leave(W.surface(nx, ny, WL + 0.6)); P.play('Walk_Loop', 0.2); return true; } }
    else if (P.z >= SURF - 0.6) { const s = W.surface(nx, ny, WL + 1.0); if (s <= WL + 0.9) { leave(s); return true; } }
    if (atTop && !lid && mv && fwd + Math.abs(ix) > 0.3) {
      const hx = Math.cos(P.yaw), hy = Math.sin(P.yaw), ax = nx + hx * 0.75, ay = ny + hy * 0.75, s = W.surface(ax, ay, WL + 1.9);
      if (s > WL - 0.05 && s <= WL + 1.75 && !(inWater(ax, ay) && !iceAt(ax, ay) && !floeAt(ax, ay) && s < WL)) { st.climb = { t: 0, dur: 0.35 + 0.3 * Math.max(0, s - WL), x0: nx, y0: ny, z0: P.z, x1: ax + hx * 0.25, y1: ay + hy * 0.25, z1: s }; P.play('ClimbUp_1m', 0.08); P.hv.x = P.hv.y = 0; return true; }
    }
    if (P.z < -1e3 || !Number.isFinite(P.z)) P.z = SURF;
    // pose
    st.under = P.z < SURF - 0.35;
    if (st.under || hsp > 0.35) { const a = P.play('Swim_Fwd_Loop', 0.25); if (P.cur) P.cur.timeScale = 0.7 + hsp * 0.25; }
    else { P.play('Swim_Idle_Loop', 0.3); if (P.cur) P.cur.timeScale = 1; }
    const pT = st.under ? Math.max(-0.9, Math.min(0.9, -st.vz * 0.35)) : 0; P.swimPitch = (P.swimPitch || 0) + (pT - (P.swimPitch || 0)) * Math.min(1, dt * 4);
    P.v = 0; P.vz = 0; P.fallFrom = P.z; P.idleT = 0;
    return true;
  }

  // ---------- per-frame: fields, floes, chunks, open-sea cold, fx ----------
  let near = false, nearT = 0;
  function update(dt) {
    const t = performance.now() / 1000, px = P.driving && window.__VEH?.active ? window.__VEH.active.x : P.p.x, py = P.driving && window.__VEH?.active ? window.__VEH.active.y : P.p.y;
    if (!Number.isFinite(px) || P.z > 20000) return;
    nearT -= dt; if (nearT <= 0) { nearT = 0.5; near = st.on || ground.at(px, py) < 3 || leadDist(px, py) < 40 && ground.at(px, py) < 12; if (!near) { for (const [dx, dy] of [[30, 0], [-30, 0], [0, 30], [0, -30]]) if (ground.at(px + dx, py + dy) < WL - 0.12) { near = true; break; } } }
    st.ft += Math.min(dt, 0.1); floeSet(px, py); floeUpdate(st.ft, dt, px, py);   // m62b
    if (near && (!IG.tried || Math.hypot(px - IG.cx, py - IG.cy) > 56)) iceRefresh(px, py);
    if (st.on || UW.under) chunkSet(px, py, 2);
    // the open sea: > ~125 m off any shore the cold builds and takes you (visible edge, no wall)
    const sea = st.on && leadDist(px, py) >= 125 && seaVal(px, py) > 0.6;
    if (sea) { st.cold = Math.min(1, st.cold + dt / 8); st.warn -= dt; if (st.warn <= 0) { st.warn = 6; MS()?.pop?.('THE OPEN SEA IS FREEZING — TURN BACK TO SHORE', '#bfe4ff'); }
      if (st.cold >= 1) { const L = window.__LIFE; st.cold = 0; if (L && !L.dead) { L.hp = 0; L.die?.('The sea took you.', 'FROZE TO DEATH'); } } }
    else st.cold = Math.max(0, st.cold - dt * 0.3);
    // rings at the surface, bubbles below
    ringT -= dt; if (st.on && !st.under && !st.climb && ringT <= 0) { ringT = Math.hypot(P.hv.x, P.hv.y) > 0.4 ? 0.45 : 1.1; const r = rings[ringI++ % rings.length]; r.position.copy(V(P.p.x, P.p.y, WL + 0.03)); r.userData.t = 0; r.visible = true; }
    for (const r of rings) { if (!r.visible) continue; r.userData.t += dt; const u = r.userData.t / 1.6; if (u >= 1) { r.visible = false; continue; } r.scale.setScalar(0.6 + u * 1.8); r.material.opacity = 0.32 * (1 - u); }
    bT -= dt; if (st.on && st.under && bT <= 0) { bT = 0.12 + Math.random() * 0.25; const i = bI++ % NB; bpos[i * 3] = P.p.x + (Math.random() - 0.5) * 0.3; bpos[i * 3 + 1] = P.z + 1.55; bpos[i * 3 + 2] = -P.p.y + (Math.random() - 0.5) * 0.3; bv[i] = 0.6 + Math.random() * 0.6; }
    for (let i = 0; i < NB; i++) { if (bpos[i * 3 + 1] < -1e4) continue; bpos[i * 3 + 1] += bv[i] * dt; bpos[i * 3] += Math.sin(t * 3 + i) * 0.003; if (bpos[i * 3 + 1] > WL - 0.05) bpos[i * 3 + 1] = -1e5; } bg.attributes.position.needsUpdate = true;
    for (let i = SPL.length - 1; i >= 0; i--) { const s = SPL[i]; s.userData.v.y -= 9.8 * dt; s.position.addScaledVector(s.userData.v, dt); if (s.position.y < WL - 0.3) { scene.remove(s); s.geometry.dispose(); s.material.dispose(); SPL.splice(i, 1); } }
  }
  // camera: under with the diver, above with the surface swimmer; never below the bed
  function camClamp(p) {
    if (!st.on) return false;
    if (st.under || P.z < SURF - 0.6) { const b = bedZ(p.x, -p.z) + 0.4; if (p.y > WL - 0.22) p.y = WL - 0.22; if (p.y < b) p.y = Math.min(b, WL - 0.22); }
    else { if (p.y < WL + 0.35) p.y = WL + 0.35; }
    return true;
  }
  const SW = { active: true, step, update, camClamp, bedZ, iceAt, floeAt, leadDist, seaVal, get on() { return st.on; }, get under() { return st.under; }, get camUnder() { return UW.under; }, get cold() { return st.cold; }, get floes() { return floes; }, get ig() { return IG; }, st };
  return SW;
}
