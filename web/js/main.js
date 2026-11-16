import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { PSX, psxMaterial, terrainMaterial, tex } from './psx.js';
import { V, Ground, Colliders, buildBuildings, buildRoads, buildBridges, buildTrees, buildProps, buildRiver, buildSky } from './world.js';
import { loadPlayer, makeBoard, Player } from './player.js';

const Q = new URLSearchParams(location.search);
const SHOT = Q.get('shot');
const $ = id => document.getElementById(id);

async function imageData(url) {
  const img = new Image(); img.src = url; await img.decode();
  const c = document.createElement('canvas'); c.width = img.width; c.height = img.height; const x = c.getContext('2d'); x.drawImage(img, 0, 0);
  return { w: img.width, h: img.height, d: x.getImageData(0, 0, img.width, img.height).data };
}
function dataTex(url, nearest) {
  const t = new THREE.TextureLoader().load(url); t.colorSpace = THREE.NoColorSpace; t.generateMipmaps = false;
  t.magFilter = t.minFilter = nearest ? THREE.NearestFilter : THREE.LinearFilter; t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping; return t;
}

async function main() {
  const [S, Hbuf] = await Promise.all([fetch('data/scene.json').then(r => r.json()), fetch('data/height.bin').then(r => r.arrayBuffer())]);
  const meta = S.meta; const ground = new Ground(meta, new Float32Array(Hbuf));
  const T = {};
  for (const n of ['asphalt', 'asphalt_old', 'concrete', 'grass_dormant', 'dirt', 'snow', 'rock', 'leaves', 'water', 'ice', 'facades', 'roofs', 'copper', 'steel', 'bridge_concrete',
    'tree_elm', 'tree_ash', 'tree_poplar', 'tree_shrub', 'tree_spruce', 'bark', 'sawhorse', 'sign_closed', 'caution', 'jersey', 'fabric', 'board', 'planks']) T[n] = tex('tex/' + n + '.png');
  T.grass = T.grass_dormant; T.sky = tex('tex/sky.png'); T.sky.wrapT = THREE.ClampToEdgeWrapping;
  ['tree_elm', 'tree_ash', 'tree_poplar', 'tree_shrub', 'tree_spruce'].forEach(n => { T[n].wrapS = T[n].wrapT = THREE.ClampToEdgeWrapping; T[n].minFilter = THREE.NearestFilter; T[n].generateMipmaps = false; });
  T.groundmap = dataTex('data/groundmap.png', false); T.rivermask = dataTex('data/rivermask.png', false);
  const [pavedImg, gmImg] = await Promise.all([imageData('data/paved.png'), imageData('data/groundmap.png')]);

  // ---------- renderer at PSX internal resolution ----------
  const renderer = new THREE.WebGLRenderer({ antialias: false, preserveDrawingBuffer: true });
  renderer.outputColorSpace = THREE.LinearSRGBColorSpace; document.body.appendChild(renderer.domElement);
  const res = (Q.get('res') || '').split('x').map(Number);
  let IW, IH;
  function resize() { IW = res[0] || Math.round(innerWidth / 3); IH = res[1] || Math.round(innerHeight / 3); renderer.setPixelRatio(1); renderer.setSize(IW, IH, false); camera.aspect = IW / IH; camera.updateProjectionMatrix(); rt.setSize(IW, IH); PSX.uniforms.uSnap.value.set(IW / 2, IH / 2); }
  const camera = new THREE.PerspectiveCamera(62, 4 / 3, 0.25, 6000);
  const rt = new THREE.WebGLRenderTarget(16, 16, { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, depthBuffer: true });
  const post = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
    uniforms: { t: { value: rt.texture } }, depthTest: false, depthWrite: false,
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
    fragmentShader: `uniform sampler2D t; varying vec2 vUv;
      float bayer(vec2 p){ int x = int(mod(p.x,4.0)), y = int(mod(p.y,4.0)); int i = x + y*4;
        int m[16] = int[16](0,8,2,10,12,4,14,6,3,11,1,9,15,7,13,5); return float(m[i]) / 16.0 - 0.5; }
      void main(){ vec3 c = texture2D(t, vUv).rgb; c += bayer(gl_FragCoord.xy) / 32.0; c = floor(c * 31.0 + 0.5) / 31.0; gl_FragColor = vec4(c, 1.0); }` }));
  const postScene = new THREE.Scene(); postScene.add(post); const postCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  resize(); addEventListener('resize', resize);

  const scene = new THREE.Scene();
  scene.add(buildSky(T));
  const terrain = ground.mesh(terrainMaterial(T, meta)); scene.add(terrain);
  // far prairie skirt beyond the data region (fogged)
  const skirt = new THREE.Mesh(new THREE.RingGeometry(2600, 9000, 32, 1).rotateX(-Math.PI / 2).translate(-170, 26, 0), psxMaterial({ map: T.grass_dormant, tint: 0xb0a890 }));
  skirt.material.uniforms.uUvScale.value.set(400, 400); scene.add(skirt);

  const [xb0, yb0, xb1, yb1] = S.play.bounds;
  const playBox = (x, y) => x > xb0 - 30 && x < xb1 + 30 && y > yb0 - 30 && y < yb1 + 30;
  const col = new Colliders(8);
  for (const r of S.play.walls) col.addRing(r, r.length > 2);
  const B = buildBuildings(S, ground, T, col, playBox); scene.add(B.group);
  scene.add(buildRoads(S, ground, T));
  scene.add(buildBridges(S, ground, T, col));
  scene.add(buildTrees(S, T, col, playBox));
  scene.add(buildRiver(S, T));
  // pier plinths under the Buckwold (skateable ledges)
  { const g = []; for (const [x, y, a, sx, sy] of S.plinths) { const z = ground.at(x, y); g.push(new THREE.BoxGeometry(sx, 0.55, sy).rotateY(a * Math.PI / 180).translate(x, z + 0.22, -y)); }
    if (g.length) { const m = new THREE.Mesh(mergeGeometries(g), psxMaterial({ map: T.bridge_concrete })); m.frustumCulled = false; scene.add(m); } }
  // car prototype (poly.pizza CC0)
  let carProto = null;
  try {
    const gl = await new GLTFLoader().loadAsync('models/car.glb'); const gs = []; let map = null;
    gl.scene.updateMatrixWorld(true);
    gl.scene.traverse(o => { if (o.isMesh && !/BlueLights|WhiteLights/.test(o.material.name)) { const g = o.geometry.clone().applyMatrix4(o.matrixWorld); for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(k)) g.deleteAttribute(k); const isBody = /Black|White/.test(o.material.name) && !/Wheel/.test((o.parent?.name || '') + o.name); const mc = isBody ? new THREE.Color(0.8, 0.8, 0.8) : (o.material.name === 'Black' ? new THREE.Color(0.012, 0.012, 0.012) : o.material.color), cc = new Float32Array(g.attributes.position.count * 3); for (let i = 0; i < cc.length; i += 3) { cc[i] = Math.pow(mc.r, 0.4545); cc[i + 1] = Math.pow(mc.g, 0.4545); cc[i + 2] = Math.pow(mc.b, 0.4545); } g.setAttribute('color', new THREE.BufferAttribute(cc, 3)); if (!g.attributes.uv) g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2)); gs.push(g.index ? g.toNonIndexed() : g); map ||= o.material.map; } });
    const geo = mergeGeometries(gs); geo.computeBoundingBox(); const bb = geo.boundingBox, sz = bb.getSize(new THREE.Vector3());
    geo.translate(-(bb.min.x + bb.max.x) / 2, -bb.min.y, -(bb.min.z + bb.max.z) / 2);
    if (map) { map.magFilter = THREE.NearestFilter; map.colorSpace = THREE.NoColorSpace; }
    carProto = { geometry: geo, map, scale: 4.5 / Math.max(sz.x, sz.z), yaw: sz.x >= sz.z ? 0 : Math.PI / 2 };
  } catch (e) { console.warn('car', e); }
  scene.add(buildProps(S, ground, T, col, carProto));

  // light flurries (sparse)
  const NF = 160, fp = new Float32Array(NF * 3); for (let i = 0; i < NF * 3; i++) fp[i] = (Math.random() - 0.5) * 40;
  const flur = new THREE.Points(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(fp, 3)), new THREE.PointsMaterial({ color: 0xeef2f6, size: 1.5, sizeAttenuation: false }));
  flur.frustumCulled = false; scene.add(flur);

  // ---------- grind lines (real curbs, OSM stairs handrails, OSM benches, jersey barriers, pier plinths) ----------
  const glines = [], gcell = 6, ggrid = new Map(), gk = (i, j) => i * 73856093 ^ j * 19349663;
  for (const [kind, pts] of S.grind) {
    const P = pts.map(p => ({ x: p[0], y: p[1], z: ground.at(p[0], p[1]) + (kind === 'curb' ? 0.25 : p[2] + (kind === 'bench' ? 0.04 : 0)) }));
    const cum = [0]; for (let i = 1; i < P.length; i++) cum.push(cum[i - 1] + Math.hypot(P[i].x - P[i - 1].x, P[i].y - P[i - 1].y));
    const li = glines.push({ kind, P, cum, L: cum[cum.length - 1] }) - 1;
    for (let i = 0; i < P.length - 1; i++) {
      const a = P[i], b = P[i + 1];
      for (let x = Math.floor(Math.min(a.x, b.x) / gcell); x <= Math.floor(Math.max(a.x, b.x) / gcell); x++) for (let y = Math.floor(Math.min(a.y, b.y) / gcell); y <= Math.floor(Math.max(a.y, b.y) / gcell); y++) {
        const k = gk(x, y); let arr = ggrid.get(k); if (!arr) ggrid.set(k, arr = []); arr.push([li, i]);
      }
    }
  }
  const world = {
    ground, col,
    paved(x, y) {
      const [bx0, by0, pw, ph] = S.play.paved; const i = Math.floor(x - bx0), j = ph - 1 - Math.floor(y - by0);
      if (i >= 0 && j >= 0 && i < pw && j < ph && pavedImg.d[(j * pw + i) * 4] > 127) return true;
      const r = meta.region, gi = Math.floor((x - r[0]) / 2), gj = gmImg.h - 1 - Math.floor((y - r[1]) / 2);
      if (gi < 0 || gj < 0 || gi >= gmImg.w || gj >= gmImg.h) return false; const c = gmImg.d[(gj * gmImg.w + gi) * 4]; return c === 6 || c === 7;
    },
    findGrind(x, y, z, yaw) {
      const arr = ggrid.get(gk(Math.floor(x / gcell), Math.floor(y / gcell))); if (!arr) return null;
      const hx = Math.cos(yaw), hy = Math.sin(yaw); let best = null;
      for (const [li, i] of arr) {
        const L = glines[li], a = L.P[i], b = L.P[i + 1], dx = b.x - a.x, dy = b.y - a.y, l2 = dx * dx + dy * dy || 1;
        let t = ((x - a.x) * dx + (y - a.y) * dy) / l2; t = Math.max(0, Math.min(1, t));
        const cx = a.x + dx * t, cy = a.y + dy * t, d = Math.hypot(x - cx, y - cy); if (d > 0.6) continue;
        const lz = a.z + (b.z - a.z) * t; if (z < lz - 0.45 || z > lz + 0.4) continue;
        const ln = Math.sqrt(l2), dot = (hx * dx + hy * dy) / ln; if (Math.abs(dot) < 0.45) continue;
        if (!best || d < best.d) best = { d, line: li, kind: L.kind, s: L.cum[i] + ln * t, dir: dot > 0 ? 1 : -1 };
      }
      return best;
    },
    grindPos(G) {
      const L = glines[G.line]; if (G.s < 0 || G.s > L.L) return null;
      let i = 1; while (i < L.cum.length - 1 && L.cum[i] < G.s) i++;
      const a = L.P[i - 1], b = L.P[i], t = (G.s - L.cum[i - 1]) / ((L.cum[i] - L.cum[i - 1]) || 1);
      return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t, z: a.z + (b.z - a.z) * t, yaw: Math.atan2(b.y - a.y, b.x - a.x) };
    },
  };

  // ---------- player ----------
  const model = await loadPlayer(T);
  const player = new Player(scene, model, makeBoard(T), world);
  const sp = S.play.spawn; player.spawn(sp[0], sp[1], 0);

  // ---------- camera rig ----------
  const cam = { yaw: 0, pitch: 0.28, dist: 5.5, drag: false, lastDrag: -10 };
  renderer.domElement.addEventListener('pointerdown', e => { cam.drag = true; cam.px = e.clientX; cam.py = e.clientY; });
  addEventListener('pointerup', () => cam.drag = false);
  addEventListener('pointermove', e => { if (!cam.drag) return; cam.yaw -= (e.clientX - cam.px) * 0.005; cam.pitch = Math.max(-0.2, Math.min(1.3, cam.pitch + (e.clientY - cam.py) * 0.004)); cam.px = e.clientX; cam.py = e.clientY; cam.lastDrag = clock.elapsedTime; });
  addEventListener('wheel', e => { cam.dist = Math.max(2.2, Math.min(14, cam.dist * (e.deltaY > 0 ? 1.1 : 0.9))); });

  const sunDir = new THREE.Vector3(-0.55, 0.32, 0.45).normalize();   // low November sun from the south-west, behind cloud
  const clock = new THREE.Clock(); let frames = 0;
  const fixedCam = setupShot(SHOT, player, cam, S, ground);
  function frame() {
    const dt = Math.min(clock.getDelta(), 0.05); frames++;
    if (!fixedCam || fixedCam.animate !== false) player.update(SHOT ? 1 / 30 : dt, cam.yaw);
    // follow camera
    if (!fixedCam || fixedCam.follow) {
      if (!SHOT && player.mode === 'skate' && clock.elapsedTime - cam.lastDrag > 1.5 && player.v > 1) { let d = player.yaw - cam.yaw; d = Math.atan2(Math.sin(d), Math.cos(d)); cam.yaw += d * Math.min(1, dt * 2.5); }
      const t = V(player.p.x, player.p.y, player.z + 1.5);
      const off = new THREE.Vector3(-Math.cos(cam.yaw) * Math.cos(cam.pitch), Math.sin(cam.pitch), Math.sin(cam.yaw) * Math.cos(cam.pitch)).multiplyScalar(cam.dist);
      const p = t.clone().add(off); const gz = ground.at(p.x, -p.z) + 0.6; if (p.y < gz) p.y = gz;
      if (SHOT) camera.position.copy(p); else camera.position.lerp(p, Math.min(1, dt * 10)); camera.lookAt(t);
    } else { camera.position.copy(fixedCam.pos); camera.lookAt(fixedCam.look); }
    // flurries around camera
    const fpos = flur.geometry.attributes.position;
    for (let i = 0; i < NF; i++) { let y = fpos.getY(i) - dt * 1.2; if (y < -20) y = 20; fpos.setY(i, y); fpos.setX(i, fpos.getX(i) + Math.sin(clock.elapsedTime + i) * dt * 0.3); }
    fpos.needsUpdate = true; flur.position.copy(camera.position);
    // PSX uniforms (view-space lights)
    PSX.uniforms.uSunDirV.value.copy(sunDir).transformDirection(camera.matrixWorldInverse);
    PSX.uniforms.uUpV.value.set(0, 1, 0).transformDirection(camera.matrixWorldInverse);
    PSX.uniforms.uTime.value = clock.elapsedTime;
    renderer.setRenderTarget(rt); renderer.render(scene, camera); renderer.setRenderTarget(null); renderer.render(postScene, postCam);
    hud(player);
    if (SHOT && frames === (fixedCam?.frames || 40)) window.__shotReady = true;
    requestAnimationFrame(frame);
  }
  window.__sim = (sec) => { for (let i = 0; i < sec * 60; i++) player.update(1 / 60, cam.yaw); return player; };
  $('load').remove(); window.__player = player; window.__S = S;
  frame();
}

function hud(p) {
  $('score').textContent = String(p.score).padStart(6, '0');
  $('combo').textContent = p.combo.length ? `${p.combo.slice(-5).join(' + ')}   ${Math.round(p.comboPts)} x ${p.comboMult}` : '';
  $('msg').textContent = p.msgT > 0 ? p.msg : '';
  const bal = $('bal'); const show = p.sub === 'grind' || p.sub === 'manual'; bal.style.display = show ? 'block' : 'none';
  if (show) bal.firstChild.style.left = (97 + p.balance * 97) + 'px';
}

// scripted camera positions for screenshots (?shot=...)
function setupShot(name, player, cam, S, ground) {
  if (!name) return null;
  const at = (x, y, dz = 0) => V(x, y, Math.max(0.05, ground.at(x, y)) + dz);
  const shots = {
    aerial: () => { PSX.uniforms.uFog.value.set(500, 2600); return { pos: at(-1250, -1100, 230), look: at(-450, -150, 0) }; },
    street: () => ({ pos: at(-700, -334, 1.7), look: at(-560, -337, 3) }),
    river: () => { PSX.uniforms.uFog.value.set(200, 1700); return { pos: at(-335, 662, 3.2), look: at(60, 1180, 30) }; },
    buckwold: () => ({ pos: at(-540, 680, 1.8), look: at(-600, 745, 9) }),
    underbridge: () => { player.spawn(-575, 600, Math.PI); return { pos: at(-562, 596, 2.2), look: at(-600, 610, 3.5), frames: 50 }; },
    traffic: () => ({ pos: at(-262, 688, 2.4), look: at(-200, 750, 9) }),
    char: () => { player.spawn(-480, -470, 0); return { pos: at(-480 + 2.3, -470 - 0.8, 1.4), look: at(-480, -470, 1.0), frames: 60, animate: true }; },
    third: () => { player.spawn(-600, -335.5, 0); player.mode = 'skate'; player.v = 0; Object.assign(cam, { yaw: 0.35, pitch: 0.22, dist: 4.6 }); return { follow: true, frames: 40 }; },
    walk3: () => { player.spawn(-560, -335.5, 0.4); Object.assign(cam, { yaw: 0.4, pitch: 0.3, dist: 5 }); return { follow: true, frames: 40 }; },
    grind: () => { const S2 = S; let best; for (const [k, pts] of S2.grind) { if (k !== 'curb' || pts.length < 5) continue; const d = Math.hypot(pts[0][0] + 545, pts[0][1] + 346); if (!best || d < best.d) best = { d, pts }; }
      const [a, b] = best.pts; player.mode = 'skate'; player.p.x = a[0] + (b[0] - a[0]) * 0.1; player.p.y = a[1] + (b[1] - a[1]) * 0.1; player.yaw = Math.atan2(b[1] - a[1], b[0] - a[0]);
      player.z = ground.at(player.p.x, player.p.y) + 0.8; player.vz = 0; player.v = 3; player.sub = 'air'; player.balance = 0;
      Object.assign(cam, { yaw: player.yaw - 1.0, pitch: 0.2, dist: 3.4 }); player.update = (dt) => { Player.prototype.update.call(player, dt, cam.yaw); player.balance = 0; cam.yaw = player.yaw - 1.0; }; return { follow: true, frames: 24 }; },
    skate: () => { player.spawn(-600, -335.5, 0); player.mode = 'skate'; player.sub = 'air'; player.z += 0.75; player.vz = 0.5; player.trick = { name: 'Kickflip', dur: 10, t: 1.3, roll: 1, yaw: 0 }; player.v = 0; player.play('Jump_Loop', 0); player.mixer.update(0.4); return { pos: at(-597.2, -338.6, 1.5), look: at(-600, -335.5, 1.4), frames: 30, animate: false }; },
    tape: () => { const t = S.tapes[0]; return { pos: at(t.x + 4, t.y - 9, 2.0), look: at(t.x, t.y, 1.0) }; },
    barrier: () => { const b = S.barriers[0]; return { pos: at(b.x - 9, b.y - 12, 3), look: at(b.x, b.y, 0.8) }; },
  };
  const r = (shots[name] || shots.aerial)(); player.sync(0); return r;
}

main().catch(e => { document.getElementById('load').textContent = 'ERROR: ' + e.message; console.error(e); });
