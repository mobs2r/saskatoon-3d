import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { PSX, psxMaterial, terrainMaterial, tex } from './psx.js';
import { V, Ground, Colliders, buildFences, buildYards, buildBuildings, buildRoads, buildBridges, buildTrees, buildProps, buildRiver, buildSky } from './world.js';
import { loadPlayer, makeBoard, Player } from './player.js';
import { Input, Flick } from './input.js';
import { buildPenthouse, penthousePad, PENTHOUSE_ID } from './penthouse.js';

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
    'tree_elm', 'tree_ash', 'tree_poplar', 'tree_shrub', 'tree_spruce', 'bark', 'sawhorse', 'sign_closed', 'caution', 'jersey', 'fabric', 'board', 'planks', 'fence_wood', 'chainlink']) T[n] = tex('tex/' + n + '.png');
  T.grass = T.grass_dormant; T.sky = tex('tex/sky.png'); T.sky.wrapT = THREE.ClampToEdgeWrapping;
  ['tree_elm', 'tree_ash', 'tree_poplar', 'tree_shrub', 'tree_spruce'].forEach(n => { T[n].wrapS = T[n].wrapT = THREE.ClampToEdgeWrapping; T[n].minFilter = THREE.NearestFilter; T[n].generateMipmaps = false; });
  T.groundmap = dataTex('data/groundmap.png', false); T.rivermask = dataTex('data/rivermask.png', false);
  const [pavedImg, gmImg] = await Promise.all([imageData('data/paved.png'), imageData('data/groundmap.png')]);

  // ---------- renderer at PSX internal resolution ----------
  const renderer = new THREE.WebGLRenderer({ antialias: false, preserveDrawingBuffer: true });
  renderer.outputColorSpace = THREE.LinearSRGBColorSpace; document.body.appendChild(renderer.domElement);
  const res = (Q.get('res') || '').split('x').map(Number);
  let IW, IH;
  function resize() { IW = res[0] || Math.round(innerWidth / 2); IH = res[1] || Math.round(innerHeight / 2); renderer.setPixelRatio(1); renderer.setSize(IW, IH, false); camera.aspect = IW / IH; camera.updateProjectionMatrix(); rt.setSize(IW, IH); post.material.uniforms.px.value.set(1 / IW, 1 / IH); PSX.uniforms.uSnap.value.set(IW / 2, IH / 2); }
  const camera = new THREE.PerspectiveCamera(62, 4 / 3, 0.25, 6000);
  const rt = new THREE.WebGLRenderTarget(16, 16, { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, depthBuffer: true });
  // post: early-2000s compact digicam look — warm/yellow cast, lifted blacks, soft bloom, mild vignette, slight chromatic softness. No dithering.
  const post = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
    uniforms: { t: { value: rt.texture }, px: { value: new THREE.Vector2(1 / 320, 1 / 240) }, uGrade: { value: Q.get('grade') === '0' ? 0 : 1 } }, depthTest: false, depthWrite: false,
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
    fragmentShader: `uniform sampler2D t; uniform vec2 px; uniform float uGrade; varying vec2 vUv;
      void main(){
        vec3 c = texture2D(t, vUv).rgb;
        if (uGrade < 0.5) { gl_FragColor = vec4(c, 1.0); return; }
        vec2 d = (vUv - 0.5); float r2 = dot(d, d);
        // chromatic softness: red/blue sampled a hair apart toward the edges (cheap lens)
        vec2 ca = d * px * 2.2 * (0.4 + r2 * 3.0) / max(px.x, 1e-6) * px.x;
        c.r = mix(c.r, texture2D(t, vUv + ca).r, 0.7); c.b = mix(c.b, texture2D(t, vUv - ca).b, 0.7);
        // soft bloom from bright areas (13-tap)
        vec3 bl = vec3(0.0); float wsum = 0.0;
        for (int i = -2; i <= 2; i++) for (int j = -2; j <= 2; j++) { if (abs(float(i)) + abs(float(j)) > 3.0) continue; vec2 o = vec2(float(i), float(j)) * px * 2.5; vec3 s = texture2D(t, vUv + o).rgb; float w = 1.0 / (1.0 + float(i*i + j*j)); bl += max(s - 0.62, 0.0) * w; wsum += w; }
        c += bl / wsum * 1.6;
        // warm digicam grade: yellow cast, lifted blacks, gentle contrast roll-off on highlights
        float l = dot(c, vec3(0.299, 0.587, 0.114));
        c = mix(vec3(l), c, 0.88);                         // slightly desaturated
        c *= vec3(1.06, 1.02, 0.86);                       // yellow/warm
        c = c * 0.9 + vec3(0.055, 0.05, 0.03);             // lifted, warm blacks
        c = c / (1.0 + max(c - 0.85, 0.0) * 1.5);          // soft highlight shoulder
        c *= 1.0 - smoothstep(0.12, 0.62, r2) * 0.32;      // vignette
        gl_FragColor = vec4(clamp(c, 0.0, 1.0), 1.0);
      }` }));
  const postScene = new THREE.Scene(); postScene.add(post); const postCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  resize(); addEventListener('resize', resize);

  const scene = new THREE.Scene();
  scene.add(buildSky(T));
  penthousePad(S, ground); const [fb0, fb1, fb2, fb3] = S.play.bounds; const terrain = ground.mesh(terrainMaterial(T, meta), [fb0 - 120, fb1 - 120, fb2 + 120, fb3 + 120]); scene.add(terrain);
  // far prairie skirt beyond the data region (fogged)
  const skirt = new THREE.Mesh(new THREE.RingGeometry(2600, 9000, 32, 1).rotateX(-Math.PI / 2).translate(-170, 26, 0), psxMaterial({ map: T.grass_dormant, tint: 0xb0a890 }));
  skirt.material.uniforms.uUvScale.value.set(400, 400); scene.add(skirt);

  const [xb0, yb0, xb1, yb1] = S.play.bounds;
  const playBox = (x, y) => x > xb0 - 30 && x < xb1 + 30 && y > yb0 - 30 && y < yb1 + 30;
  const col = new Colliders(8);
  for (const r of S.play.walls) col.addRing(r, r.length > 2);
  const B = buildBuildings(S, ground, T, col, playBox, new Set([PENTHOUSE_ID])); scene.add(B.group);
  scene.add(buildRoads(S, ground, T));
  scene.add(buildYards(S, ground, T, col, playBox));
  scene.add(buildBridges(S, ground, T, col));
  scene.add(buildTrees(S, T, col, playBox));
  scene.add(buildRiver(S, T));
  try { const P = await fetch('data/parkour.json').then(r => r.json()); scene.add(buildFences(P, ground, T, col)); } catch (e) { console.warn('fences', e); }
  const PH = await buildPenthouse(S, ground, T, col, scene);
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
    ground, col, surface: (x, y, zMax) => col.surfaceAt(x, y, zMax, ground),
    paved(x, y) {
      if (PH && PH.paved(x, y)) return true;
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

  // ---------- player (spawns ON the board, outside the Penthouse Apartments, facing the river) ----------
  const model = await loadPlayer(T);
  const player = new Player(scene, model, makeBoard(T), world);
  const spawnAt = () => { if (PH) { player.spawn(PH.entrance.x, PH.entrance.y + 4.5, Math.PI / 2); } else { const sp = S.play.spawn; player.spawn(sp[0], sp[1], 0); } player.mode = 'skate'; player.sub = 'ground'; };
  spawnAt();

  // ---------- input: GTA on foot, Skate on the board (keyboard+mouse w/ pointer lock, or gamepad) ----------
  const input = new Input(renderer.domElement); const flick = new Flick();
  const ui = { paused: false, tab: false, page: 'main' };
  const GAME_KEYS = new Set(['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space', 'KeyE', 'KeyC', 'KeyQ', 'KeyJ', 'KeyK', 'KeyL', 'KeyU', 'KeyI', 'ShiftLeft', 'ShiftRight']);
  addEventListener('keydown', e => {
    if (e.repeat) return;
    if (e.code === 'Escape' || e.code === 'KeyP') { if (e.code === 'KeyP' || !input.locked) setPause(!ui.paused); return; }
    if (e.code === 'Tab') { e.preventDefault(); ui.tab = true; return; }
    if (ui.paused) return;
    if (PH?.state.inside && editorKey(e)) return;
    if (GAME_KEYS.has(e.code)) player.keyDown(e.code);
  });
  addEventListener('keyup', e => { if (e.code === 'Tab') { ui.tab = false; return; } if (GAME_KEYS.has(e.code)) player.keyUp(e.code); });
  addEventListener('blur', () => { ui.tab = false; for (const k of [...player.keys]) player.keyUp(k); });
  input.onUnlock = () => { if (!SHOT && !ui.tab && !ed.on) setPause(true); };
  input.onPad = id => player.pop('Controller connected', 2);
  function setPause(on) {
    ui.paused = on; player.paused = on; $('pause').style.display = on ? 'flex' : 'none'; showPage('main');
    if (on) { for (const k of [...player.keys]) player.keyUp(k); if (document.pointerLockElement) document.exitPointerLock(); }
    else renderer.domElement.requestPointerLock?.();
  }
  function showPage(p) { ui.page = p; for (const el of document.querySelectorAll('#pause .page')) el.style.display = el.dataset.p === p ? 'block' : 'none'; }
  document.querySelectorAll('#pause [data-go]').forEach(b => b.addEventListener('click', () => { const g = b.dataset.go; if (g === 'resume') setPause(false); else if (g === 'respawn') { PH?.state.inside && PH.exit(player); spawnAt(); setPause(false); } else showPage(g); }));
  // gamepad buttons -> the same actions as keys
  const PADMAP = { a: 'Space', y: 'KeyE', x: 'KeyC', b: 'KeyQ' };
  function padEdges() {
    for (const ev of input.edges.splice(0)) {
      const [kind, b] = ev.a.split('_');
      if (kind === 'pad' && b === 'start') { setPause(!ui.paused); continue; }
      if (b === 'back') { ui.tab = kind === 'pad'; continue; }
      if (ui.paused) continue;
      if (PH?.state.inside && ed.on && kind === 'pad') { if (b === 'a') PH.commit(); else if (b === 'b') PH.remove(player.p.x, player.p.y); else if (b === 'lb') cycle(-1); else if (b === 'rb') cycle(1); else if (b === 'x') PH.rotate(Math.PI / 4); else if (b === 'y') toggleEd(); continue; }
      if (b === 'lb' || b === 'rb') { if (kind === 'pad') player.grab(true, b === 'lb' ? 'Melon' : 'Indy'); else player.grab(false); continue; }
      const code = PADMAP[b]; if (!code) continue;
      if (kind === 'pad') player.keyDown(code); else player.keyUp(code);
    }
  }

  // ---------- room editor (5th-floor unit only) ----------
  const ed = PH ? PH.ed : { on: false };
  const cycle = d => { ed.cat = (ed.cat + d + PH.CATALOG.length) % PH.CATALOG.length; };
  const toggleEd = () => { ed.on = !ed.on; if (!ed.on) PH.clearGhost(); };
  function editorKey(e) {
    if (e.code === 'KeyF') { toggleEd(); return true; }
    if (!ed.on) return false;
    const m = { BracketLeft: () => cycle(-1), BracketRight: () => cycle(1), KeyR: () => PH.rotate(Math.PI / 4), Enter: () => PH.commit(), KeyX: () => PH.remove(player.p.x, player.p.y), Backspace: () => PH.remove(player.p.x, player.p.y), KeyG: () => PH.pickUp(player.p.x, player.p.y) };
    if (m[e.code]) { m[e.code](); return true; } return false;
  }
  renderer.domElement.addEventListener('mousedown', e => { if (ed.on && e.button === 0 && input.locked) PH.commit(); });
  addEventListener('wheel', e => { if (ed.on) { cycle(e.deltaY > 0 ? 1 : -1); return; } cam.dist = Math.max(2.2, Math.min(9, cam.dist * (e.deltaY > 0 ? 1.1 : 0.9))); });

  // ---------- camera rig ----------
  // on foot: GTA follow cam — mouse/right stick orbit, recentres behind you once you move and stop looking.
  // on board: Skate cam — low and close behind the board, follows the board heading; mouse look is a temporary offset.
  const cam = { yaw: Math.PI / 2, pitch: 0.18, dist: 4.2, off: 0, lastLook: -10, cur: null };
  const sunDir = new THREE.Vector3(-0.55, 0.32, 0.45).normalize();   // low November sun from the south-west, behind cloud
  const clock = new THREE.Clock(); let frames = 0;
  const fixedCam = setupShot(SHOT, player, cam, S, ground, PH);
  const tmp = new THREE.Vector3();
  function updateCamera(dt) {
    const skate = player.mode === 'skate' && player.sub !== 'bail';
    const L = input.takeLook(); const looked = L.x || L.y;
    if (looked) { cam.lastLook = clock.elapsedTime; }
    if (skate) {
      cam.off -= L.x * 0.0035; cam.pitch = Math.max(-0.15, Math.min(1.0, cam.pitch + L.y * 0.0025));
      if (clock.elapsedTime - cam.lastLook > 0.8) { cam.off *= Math.max(0, 1 - dt * 3); cam.pitch += (0.12 - cam.pitch) * Math.min(1, dt * 2); }
      const target = player.yaw + cam.off; let d = target - cam.yaw; d = Math.atan2(Math.sin(d), Math.cos(d));
      cam.yaw += d * Math.min(1, dt * (player.sub === 'air' ? 3 : 7));
      cam.want = 3.1;
    } else {
      cam.yaw -= L.x * 0.0035; cam.pitch = Math.max(-0.35, Math.min(1.2, cam.pitch + L.y * 0.0025)); cam.off = 0;
      const moving = Math.hypot(player.hv.x, player.hv.y) > 0.6;
      if (moving && clock.elapsedTime - cam.lastLook > 1.6 && player.sub !== 'hang') { let d = player.yaw - cam.yaw; d = Math.atan2(Math.sin(d), Math.cos(d)); cam.yaw += d * Math.min(1, dt * 1.3); cam.pitch += (0.2 - cam.pitch) * Math.min(1, dt); }
      cam.want = PH?.state.inside ? 2.6 : 4.2;
    }
    const zoom = cam.want * cam.dist / 4.2;
    const h = skate ? 1.15 : 1.55;
    const tgt = V(player.p.x, player.p.y, player.z + h);
    const dx = -Math.cos(cam.yaw) * Math.cos(cam.pitch), dy = -Math.sin(cam.yaw) * Math.cos(cam.pitch);
    // collision: pull in against walls/buildings/trees between player and camera
    let dist = zoom;
    const hit = col.probe(player.p.x, player.p.y, dx / Math.max(Math.cos(cam.pitch), 1e-3), dy / Math.max(Math.cos(cam.pitch), 1e-3), zoom * Math.cos(cam.pitch), player.z + 0.3, 0.6);
    if (hit) dist = Math.min(dist, Math.max(0.6, hit.t / Math.max(Math.cos(cam.pitch), 1e-3) - 0.3));
    const p = tgt.clone().add(tmp.set(dx * dist, Math.sin(cam.pitch) * dist, -dy * dist));
    const gz = world.surface(p.x, -p.z, p.y + 0.5) + 0.35; if (p.y < gz) p.y = gz;
    if (PH?.state.inside) { const c = PH.uz + 2.25; if (p.y > c) p.y = c; }
    if (!cam.cur || SHOT) cam.cur = p.clone(); else cam.cur.lerp(p, Math.min(1, dt * 14));
    camera.position.copy(cam.cur); camera.lookAt(tgt);
  }

  function frame() {
    const dt = Math.min(clock.getDelta(), 0.05); frames++;
    input.flickMode = player.mode === 'skate'; input.poll(dt); padEdges();
    if (!ui.paused) {
      const mv = input.move(); player.axis.x = mv.x; player.axis.y = mv.y; player.sprint = input.sprint();
      if (player.mode === 'skate') for (const ev of flick.update(input.flick, dt)) player.flickEvent(ev);
      if (input.pad) { if (input.pad.lt > 0.5 && player.mode === 'skate') { if (!player.grabbing) player.grab(true, 'Melon'); } }
      if (!fixedCam || fixedCam.animate !== false) player.update(SHOT ? 1 / 30 : dt, cam.yaw);
      if (PH) { PH.update(player, dt, clock.elapsedTime); if (PH.state.inside && ed.on) PH.ghostAt(player.p.x, player.p.y, player.yaw); }
    }
    if (!fixedCam || fixedCam.follow) updateCamera(SHOT ? 1 / 30 : dt);
    else { camera.position.copy(fixedCam.pos); camera.lookAt(fixedCam.look); }
    // flurries around camera
    const fpos = flur.geometry.attributes.position;
    for (let i = 0; i < NF; i++) { let y = fpos.getY(i) - dt * 1.2; if (y < -20) y = 20; fpos.setY(i, y); fpos.setX(i, fpos.getX(i) + Math.sin(clock.elapsedTime + i) * dt * 0.3); }
    fpos.needsUpdate = true; flur.position.copy(camera.position); flur.visible = !PH?.state.inside;
    PSX.uniforms.uSunDirV.value.copy(sunDir).transformDirection(camera.matrixWorldInverse);
    PSX.uniforms.uUpV.value.set(0, 1, 0).transformDirection(camera.matrixWorldInverse);
    PSX.uniforms.uTime.value = clock.elapsedTime;
    renderer.setRenderTarget(rt); renderer.render(scene, camera); renderer.setRenderTarget(null); renderer.render(postScene, postCam);
    hud(player, ui, PH, input);
    if (SHOT && frames === (fixedCam?.frames || 40)) window.__shotReady = true;
    requestAnimationFrame(frame);
  }
  window.__sim = (sec) => { for (let i = 0; i < sec * 60; i++) player.update(1 / 60, cam.yaw); return player; };
  $('load').remove(); window.__player = player; window.__S = S; window.__PH = PH; window.__cam = cam;
  frame();
}

// ---------- HUD: speedometer + trick HUD only. Tab = scoreboard/inventory. Credits & controls live in the pause menu ----------
function hud(p, ui, PH, input) {
  const kmh = Math.round((p.mode === 'skate' ? p.v : p.speed) * 3.6);
  $('spd').textContent = String(Math.min(kmh, 199)).padStart(2, '0');
  $('combo').textContent = p.combo.length ? `${p.combo.slice(-5).join(' + ')}` : '';
  $('mult').textContent = p.combo.length ? `${Math.round(p.comboPts)} x ${p.comboMult}` : '';
  $('msg').textContent = p.msgT > 0 ? p.msg : '';
  $('pops').innerHTML = p.pops.map(q => `<div style="opacity:${Math.min(1, q.life / q.max * 2)};transform:translateY(${(1 - q.life / q.max) * -30}px)">${q.t}</div>`).join('');
  const bal = $('bal'); const show = p.sub === 'grind' || p.sub === 'manual'; bal.style.display = show ? 'block' : 'none';
  if (show) bal.firstChild.style.left = (97 + Math.max(-1, Math.min(1, p.balance)) * 97) + 'px';
  const tab = $('tab'); tab.style.display = ui.tab && !ui.paused ? 'flex' : 'none';
  if (ui.tab) {
    $('sb').innerHTML = `<tr><th>PLAYER</th><th>SCORE</th><th>BEST COMBO</th><th>LAMESHOTS</th></tr><tr><td>${p.name}</td><td>${p.score}</td><td>${p.stats.best}${p.stats.bestName ? ' — ' + p.stats.bestName : ''}</td><td>${p.stats.lameshots}</td></tr>`;
    $('inv').innerHTML = `<div class="slot"><b>PRIMARY</b>${p.loadout.primary || '—'}</div><div class="slot"><b>SECONDARY</b>${p.loadout.secondary || 'empty'}</div><div class="slot dim"><b>BAG</b>empty</div>`;
  }
  const edp = $('ed');
  if (PH?.state.inside) { edp.style.display = 'block'; edp.innerHTML = PH.ed.on ? `EDIT ROOM · <b>${PH.CATALOG[PH.ed.cat].replace(/_/g, ' ')}</b><br>[ ] / wheel item · R rotate · click/Enter place · G pick up · X remove · F done` : 'F — edit room · walk to the yellow marker to leave'; }
  else edp.style.display = 'none';
}

// scripted camera positions for screenshots (?shot=...)
function setupShot(name, player, cam, S, ground, PH) {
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
    spawn: () => { PH && player.spawn(PH.entrance.x, PH.entrance.y + 4.5, Math.PI / 2); player.mode = 'skate'; Object.assign(cam, { yaw: Math.PI / 2, pitch: 0.12 }); return { follow: true, frames: 40 }; },
    spawnback: () => { PH && player.spawn(PH.entrance.x, PH.entrance.y + 4.5, Math.PI / 2); player.mode = 'skate'; return { pos: at(PH.entrance.x + 6, PH.entrance.y + 24, 2.0), look: at(PH.entrance.x - 4, PH.entrance.y - 4, 8), frames: 40, animate: false }; },
    entrance: () => ({ pos: at(PH.entrance.x + 2.5, PH.entrance.y + 9, 1.7), look: at(PH.entrance.x - 0.5, PH.entrance.y - 2, 1.8), frames: 40 }),
    lobby: () => ({ pos: V(PH.entrance.x + 0.8, PH.entrance.y + 0.2, ground.at(PH.entrance.x, PH.entrance.y) + 1.7), look: V(PH.entrance.x - 1.5, PH.entrance.y - 9, ground.at(PH.entrance.x, PH.entrance.y) + 1.3), frames: 40 }),
    unit: () => { PH.enter(player); Object.assign(cam, { yaw: Math.PI / 2 + 0.5, pitch: 0.15 }); return { follow: true, frames: 50 }; },
    unitview: () => { PH.enter(player); return { pos: V(PH.unitSpawn.x + 1.5, PH.unitSpawn.y - 3.5, PH.uz + 1.6), look: V(PH.unitSpawn.x - 6, PH.unitSpawn.y + 3, PH.uz + 1.2), frames: 50, animate: false }; },
    slope: () => ({ pos: at(-380, 470, 2), look: at(-470, 300, 14), frames: 40 }),
    block: () => ({ pos: at(-590, -290, 30), look: at(-650, -370, 0), frames: 40 }),
    houses2: () => ({ pos: at(-700, -200, 1.7), look: at(-700, -150, 3), frames: 40 }),
    houses: () => ({ pos: at(-640, -320, 1.7), look: at(-600, -336, 3), frames: 40 }),
    tape: () => { const t = S.tapes[0]; return { pos: at(t.x + 4, t.y - 9, 2.0), look: at(t.x, t.y, 1.0) }; },
    barrier: () => { const b = S.barriers[0]; return { pos: at(b.x - 9, b.y - 12, 3), look: at(b.x, b.y, 0.8) }; },
  };
  const r = (shots[name] || shots.aerial)(); player.sync(0); return r;
}

main().catch(e => { document.getElementById('load').textContent = 'ERROR: ' + e.message; console.error(e); });
