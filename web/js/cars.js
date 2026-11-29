// 2007-era parked cars (original low-poly models, tools/make_cars.py) seated on the LiDAR ground; SPS cruisers with flashing lightbars.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { psxMaterial, PSX } from './psx.js';
import { V, boxPlatform } from './world.js';
const PAINT = { silver: 0xa4a8ac, white: 0xe8e8e2, maroon: 0x6a1418, darkgreen: 0x1e3c2a, navy: 0x1a2440, black: 0x1a1a1c, champagne: 0xb8a888, red: 0x9a1c18, yellow: 0xd8b418, burnt: 0x2e2724, rust: 0x5a3a26 };
// merged solid core (lower body + cab) so parked cars aren't hollow
function coreGeo([L, W, H]) { return mergeGeometries([new THREE.BoxGeometry(L * 0.9, H * 0.36, W * 0.86).translate(0, H * 0.33, 0), new THREE.BoxGeometry(L * 0.42, H * 0.3, W * 0.78).translate(-L * 0.04, H * 0.66, 0)]); }
function coreMesh(d) { return new THREE.Mesh(coreGeo(d), psxMaterial({ tint: 0x161618 })); }
const DIM = { bus: [12.2, 2.59, 3.2], silverado: [5.62, 2.0, 1.88], f150: [5.54, 2.0, 1.92], sunfire: [4.62, 1.73, 1.33], civic: [4.45, 1.7, 1.44], caravan: [5.1, 1.95, 1.75], crownvic: [5.38, 1.98, 1.46], sps_cvpi: [5.38, 1.98, 1.65] };
function flashMat(red) {
  return new THREE.ShaderMaterial({ uniforms: { uTime: PSX.uniforms.uTime }, vertexShader: 'void main(){ gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
    fragmentShader: `uniform float uTime; void main(){ float t = fract(uTime * 1.6 + ${red ? '0.0' : '0.5'}); float on = (t < 0.1 || (t > 0.2 && t < 0.3)) ? 1.0 : 0.06;
      gl_FragColor = vec4(${red ? 'vec3(1.0,0.08,0.05)' : 'vec3(0.15,0.3,1.0)'} * (0.4 + 1.8 * on), 1.0); }` });
}
function glowSprite(col) {
  const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'), gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  gr.addColorStop(0, col); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
  return new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), blending: THREE.AdditiveBlending, fog: false, depthWrite: false, transparent: true, fog: false });
}
export async function buildCars(ground, colliders, extra = []) {
  const grp = new THREE.Group(), data = await fetch('data/cars.json').then(r => r.json()); data.cars.push(...extra);
  if (/shot=lineup/.test(location.search)) data.cars = ['silverado', 'f150', 'sunfire', 'civic', 'caravan', 'crownvic', 'sps_cvpi'].map((m, i) => ({ m, x: -470 + i * 3.2, y: 200, a: 75, c: ['silver', 'maroon', 'red', 'navy', 'darkgreen', 'champagne', 'white'][i], lights: m === 'sps_cvpi' }));
  const loader = new GLTFLoader(), protos = {};
  for (const m of [...new Set(data.cars.map(c => c.m))]) {
    const gl = await loader.loadAsync(`models/${new URLSearchParams(location.search).get('carsdir') || 'cars'}/${m}.glb`); gl.scene.updateMatrixWorld(true); const parts = {};
    gl.scene.traverse(o => { if (!o.isMesh) return; const k = /^paint/.test(o.name) ? 'paint' : /^lb_red/.test(o.name) ? 'red' : /^lb_blue/.test(o.name) ? 'blue' : 'detail';
      const g = o.geometry.clone().applyMatrix4(o.matrixWorld); for (const a of Object.keys(g.attributes)) if (!['position', 'normal', 'color'].includes(a)) g.deleteAttribute(a);
      if (g.attributes.color && g.attributes.color.itemSize === 4) { const s = g.attributes.color, c3 = new Float32Array(s.count * 3); for (let i = 0; i < s.count; i++) { c3[i * 3] = s.getX(i); c3[i * 3 + 1] = s.getY(i); c3[i * 3 + 2] = s.getZ(i); } g.setAttribute('color', new THREE.BufferAttribute(c3, 3)); }
      g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2));
      (parts[k] ||= []).push(g.index ? g.toNonIndexed() : g); });
    protos[m] = Object.fromEntries(Object.entries(parts).map(([k, v]) => [k, mergeGeometries(v)]));
  }
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(0, 0, 0, 'YXZ'), sprites = [];
  const parked = []; grp.userData.parked = parked; grp.userData.PAINT = PAINT; grp.userData.protos = protos; grp.userData.DIM = DIM;
  const byModel = {}; for (const c of data.cars) if (!c.drive) (byModel[c.m] ||= []).push(c);
  // drivable cars: own (non-instanced) meshes so vehicle.js can move them; colliders are managed there too
  grp.userData.drivable = data.cars.filter(c => c.drive && c.m !== 'sps_cvpi').map(c => {
    const P = protos[c.m], g = new THREE.Group(), pm = psxMaterial({ vertexColors: true });
    if (P.paint) { const m = new THREE.Mesh(P.paint, pm); m.material = psxMaterial({ vertexColors: true, side: THREE.DoubleSide, tint: PAINT[c.c] ?? 0xcccccc, env: 0.5 }); g.add(m); }
    if (P.detail) g.add(new THREE.Mesh(P.detail, Object.assign(psxMaterial({ vertexColors: true, side: THREE.DoubleSide }), { polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2 })));   // QA M2: GLB detail parts sit coplanar on the paint shell
    g.add(coreMesh(DIM[c.m]));
    g.traverse(o => o.frustumCulled = false); grp.add(g); return { c, g, dim: DIM[c.m] };
  });
  // m22 perf: 10.7k parked cars were 3 instanced meshes per model drawn whole every frame (frustumCulled off). Now bucketed into 300 m
  // cells per model, each with a real bounding sphere (frustum culled) and hidden past the fog distance by cull() (main loop).
  const CELL = 300, cells = []; grp.userData.cells = cells;
  const byCell = []; for (const [m, all] of Object.entries(byModel)) { const B = new Map(); for (const c of all) { const k = c.lights ? 'L' : Math.floor(c.x / CELL) + ',' + Math.floor(c.y / CELL); if (!B.has(k)) B.set(k, []); B.get(k).push(c); } for (const list of B.values()) byCell.push([m, list]); }
  const MATS = {}; const mats = (m) => MATS[m] ||= [psxMaterial({ tint: 0x161618 }), psxMaterial({ vertexColors: true, side: THREE.DoubleSide, env: 0.5 }), Object.assign(psxMaterial({ side: THREE.DoubleSide, vertexColors: true }), { polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2 })];
  const CORE = {};
  for (const [m, list] of byCell) {
    const P = protos[m], [L, W] = DIM[m], cellMs = [];
    const mk = (geo, mat, n) => { const im = new THREE.InstancedMesh(geo, mat, n); im.frustumCulled = !list.some(c => c.lights); grp.add(im); cellMs.push(im); return im; };
    const [mc, mp, md] = mats(m);
    const ic = mk(CORE[m] ||= coreGeo(DIM[m]), mc, list.length), ip = P.paint && mk(P.paint, mp, list.length), id = P.detail && mk(P.detail, md, list.length);
    const lit = list.filter(c => c.lights);
    const ir = P.red && lit.length && mk(P.red, flashMat(true), lit.length), ib = P.blue && lit.length && mk(P.blue, flashMat(false), lit.length);
    let li = 0;
    list.forEach((c, i) => {
      const a = c.a * Math.PI / 180, ca = Math.cos(a), sa = Math.sin(a), wb = L * 0.3, tw = W * 0.4;
      // seat on 4 contact points: height = mean, pitch/roll from the terrain slope
      const zf = (ground.at(c.x + ca * wb - sa * tw, c.y + sa * wb + ca * tw) + ground.at(c.x + ca * wb + sa * tw, c.y + sa * wb - ca * tw)) / 2;
      const zr = (ground.at(c.x - ca * wb - sa * tw, c.y - sa * wb + ca * tw) + ground.at(c.x - ca * wb + sa * tw, c.y - sa * wb - ca * tw)) / 2;
      const zl = (ground.at(c.x - sa * tw, c.y + ca * tw)), zrt = ground.at(c.x + sa * tw, c.y - ca * tw), z = (zf + zr) / 2 - 0.02;
      if (c.z != null) e.set(0, a, 0); else e.set(Math.atan2(zl - zrt, 2 * tw), a, Math.atan2(zf - zr, 2 * wb)); q.setFromEuler(e);   // c.z: seat flat on a paved slab (carports)
      m4.compose(V(c.x, c.y, c.z ?? z), q, new THREE.Vector3(1, 1, 1));
      ip && (ip.setMatrixAt(i, m4), ip.setColorAt(i, new THREE.Color(PAINT[c.c] ?? 0xcccccc))); id && id.setMatrixAt(i, m4); if (id && list.some(q => q.burnt)) id.setColorAt(i, new THREE.Color(c.burnt ? 0x3a302c : 0xffffff)); ic.setMatrixAt(i, m4);   // ruins.js: burnt-out shells (glass gone, trim charred). m20 lint: ic.setMatrixAt had been swallowed by this comment (dark core never placed)
      if (c.lights) { ir && ir.setMatrixAt(li, m4); ib && ib.setMatrixAt(li, m4); li++;
        for (const [side, col] of [[0.42, 'rgba(255,30,20,1)'], [-0.42, 'rgba(40,90,255,1)']]) { const s = new THREE.Sprite(glowSprite(col)); s.position.copy(V(c.x - sa * side - ca * 0.1, c.y + ca * side - sa * 0.1, z + 1.62)); s.scale.set(1.8, 1.8, 1); s.userData.red = side > 0; grp.add(s); sprites.push(s);
          // coloured wash on the road around the car (additive disc draped flat), alternating with the bar
          const d = new THREE.Mesh(new THREE.CircleGeometry(5.5, 24).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: glowSprite(col).map, color: 0xffffff, blending: THREE.AdditiveBlending, fog: false, transparent: true, depthWrite: false, opacity: 0.0, fog: false }));
          d.position.copy(V(c.x - sa * side * 2.5, c.y + ca * side * 2.5, ground.at(c.x, c.y) + 0.2)); d.userData.red = side > 0; d.userData.disc = true; grp.add(d); sprites.push(d); } }
      const items = [], oadd = colliders._add; colliders._add = function (it, ...r) { if (!r[4]) items.push(it); return oadd.call(this, it, ...r); };
      colliders.addBox(c.x, c.y, L - 0.2, W - 0.1, a, { zTop: (c.z ?? z) + DIM[m][2] - 0.05, kind: 'car', zBot: c.z != null ? c.z - 1.5 : undefined });
      const plat = boxPlatform(c.x, c.y, L - 0.6, W - 0.3, a, (c.z ?? z) + DIM[m][2] - 0.05); colliders._add = oadd; colliders.addPlatform(plat);
      // every intact car is drivable (user): vehicle.js swaps this instance for a free mesh when the player gets in
      if (!c.lights && m !== 'sps_cvpi' && !c.wreck) parked.push({ c, i, ip, id, ic, items, plat, dim: DIM[m], proto: P });
    });
    for (const im of cellMs) { im.computeBoundingSphere(); im.boundingSphere.radius += 4; }
    if (cellMs[0].frustumCulled) cells.push({ ms: cellMs, s: cellMs[0].boundingSphere });
  }
  grp.userData.cull = (cam, far) => { const p = cam.position; for (const C of cells) { const v = p.distanceTo(C.s.center) - C.s.radius < far + 30; if (v !== C.ms[0].visible) for (const im of C.ms) im.visible = v; } };
  // Whelen-style double-flash: red half fires twice, then blue half twice (never both at once)
  grp.userData.update = (t) => { for (const s of sprites) { const f = (t * 1.6 + (s.userData.red ? 0 : 0.5)) % 1, on = (f < 0.1 || (f > 0.2 && f < 0.3)); s.material.opacity = s.userData.disc ? (on ? 0.35 : 0.0) : (on ? 1.0 : 0.0); } };
  return grp;
}
