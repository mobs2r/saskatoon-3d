// Penthouse Apartments, 212 10th Street East (Boardwalk; built 1978). Custom shell + ground-floor lobby seen through frosted glass
// (doors locked), GTA-style yellow entrance marker -> blank 5th-floor NW corner unit with an in-room furniture editor and a walkable balcony.
// Lobby details from the Boardwalk listing photo + user's photo; unit shell from the 2-bedroom-premium listing photos. Positions/sizes inferred.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { V, Geo, ringPlatform, boxPlatform } from './world.js';
import { psxMaterial, PSX } from './psx.js';

export const PENTHOUSE_ID = 1452773097;
const STOREY = 2.8, FLOORS = 5;   // 5 storeys incl. ground (Boardwalk listing photos: ground + 4 balcony levels; elevator/stair core rises above)
// north-facing recessed segment between the wings (entrance inferred here), x -465.08..-456.74 @ y ~296.1
const ENT = { x0: -464.6, x1: -457.2, y: 296.1 };
const UNIT = { x0: -506.0, x1: -495.0, y0: 292.6, y1: 300.4, balY1: 300.5 };   // NW corner of the west wing, 5th floor

function canvasTex(w, h, draw, repeat = true) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'); draw(g, w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.NoColorSpace; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter;
  t.anisotropy = 8; if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping; return t;
}
const TX = {};
function makeTextures() {
  TX.tile = canvasTex(128, 128, (g, w) => { g.fillStyle = '#c9c9c7'; g.fillRect(0, 0, w, w); for (let i = 0; i < 600; i++) { g.fillStyle = `rgba(${150 + Math.random() * 60 | 0},${150 + Math.random() * 60 | 0},${150 + Math.random() * 60 | 0},0.15)`; g.fillRect(Math.random() * w, Math.random() * w, 30, 1); } g.strokeStyle = '#a9a9a6'; g.lineWidth = 1; g.strokeRect(0.5, 0.5, w - 1, w / 2 - 1); g.strokeRect(0.5, w / 2 + 0.5, w - 1, w / 2 - 1); });
  TX.ceil = canvasTex(64, 64, (g, w) => { g.fillStyle = '#f2f2ef'; g.fillRect(0, 0, w, w); for (let i = 0; i < 500; i++) { g.fillStyle = 'rgba(0,0,0,0.05)'; g.fillRect(Math.random() * w, Math.random() * w, 1, 1); } g.strokeStyle = '#d8d8d4'; g.strokeRect(0.5, 0.5, w - 1, w - 1); });
  TX.mosaic = canvasTex(64, 64, (g, w) => { for (let y = 0; y < w; y += 4) for (let x = 0; x < w; x += 4) { const v = 150 + Math.random() * 50 | 0; g.fillStyle = `rgb(${v},${v},${v + 4})`; g.fillRect(x, y, 3, 3); g.fillStyle = '#7a7a7c'; g.fillRect(x + 3, y, 1, 4); g.fillRect(x, y + 3, 4, 1); } });
  TX.mail = canvasTex(128, 128, (g, w) => { g.fillStyle = '#b8bcc0'; g.fillRect(0, 0, w, w); for (let y = 0; y < 8; y++) for (let x = 0; x < 4; x++) { const X = x * 32, Y = y * 16; g.fillStyle = '#d6d9dc'; g.fillRect(X + 1, Y + 1, 30, 14); g.fillStyle = '#5a5e62'; g.fillRect(X + 4, Y + 4, 8, 3); g.fillStyle = '#888'; g.fillRect(X + 24, Y + 6, 3, 3); } }, false);
  TX.steel = canvasTex(64, 64, (g, w) => { g.fillStyle = '#a9adb0'; g.fillRect(0, 0, w, w); for (let y = 0; y < w; y++) { g.fillStyle = `rgba(255,255,255,${Math.random() * 0.12})`; g.fillRect(0, y, w, 1); } });
  TX.elev = canvasTex(64, 128, (g, w, h) => { g.fillStyle = '#b5b9bc'; g.fillRect(0, 0, w, h); for (let y = 0; y < h; y++) { g.fillStyle = `rgba(255,255,255,${Math.random() * 0.15})`; g.fillRect(0, y, w, 1); } g.fillStyle = '#6d7174'; g.fillRect(31, 0, 2, h); g.fillStyle = '#ddd'; g.fillRect(10, 50, 12, 12); g.fillStyle = '#222'; g.font = 'bold 10px sans-serif'; g.fillText('G', 12, 60); }, false);
  TX.vinyl = canvasTex(256, 256, (g, w) => { g.fillStyle = '#8a8580'; g.fillRect(0, 0, w, w); for (let y = 0; y < 8; y++) { const off = (y * 97) % 256; for (let x = -1; x < 2; x++) { const v = 128 + Math.random() * 30 | 0; g.fillStyle = `rgb(${v},${v - 4},${v - 8})`; g.fillRect(off + x * 256 * 0.7, y * 32, 256 * 0.7 - 2, 30); } for (let i = 0; i < 40; i++) { g.fillStyle = 'rgba(90,85,80,0.12)'; g.fillRect(Math.random() * w, y * 32 + Math.random() * 30, 40 + Math.random() * 60, 1); } } });
  TX.white = canvasTex(32, 32, (g, w) => { g.fillStyle = '#ecebe7'; g.fillRect(0, 0, w, w); for (let i = 0; i < 80; i++) { g.fillStyle = 'rgba(0,0,0,0.025)'; g.fillRect(Math.random() * w, Math.random() * w, 2, 2); } });
  TX.wood = canvasTex(64, 64, (g, w) => { g.fillStyle = '#c9b48f'; g.fillRect(0, 0, w, w); for (let y = 0; y < w; y++) { g.fillStyle = `rgba(120,90,50,${Math.random() * 0.2})`; g.fillRect(0, y, w, 1); } });
  // 1978 precast look (river-side photo): beige concrete piers + slab bands, recessed dark balconies with picket railings, aluminium windows
  TX.facade = canvasTex(256, 128, (g, w, h) => {
    g.fillStyle = '#4a4744'; g.fillRect(0, 0, w, h);                                   // shadowed recess wall
    g.fillStyle = '#6d6a66'; g.fillRect(48, 10, w - 48, h - 30);
    g.fillStyle = '#8a9aa6'; g.fillRect(70, 26, 64, 58); g.fillRect(160, 22, 40, 84);    // window + patio door glass
    g.fillStyle = '#cfd6da'; g.fillRect(70, 26, 64, 3); g.fillRect(101, 26, 3, 58); g.fillRect(160, 22, 40, 3); g.fillRect(178, 22, 3, 84);
    g.strokeStyle = '#b9b4ab'; g.lineWidth = 3; g.strokeRect(70, 26, 64, 58); g.strokeRect(160, 22, 40, 84);
    g.fillStyle = '#c9c1b2'; g.fillRect(0, 0, 44, h); g.fillRect(0, h - 18, w, 18);  // pier + slab band
    for (let i = 0; i < 400; i++) { g.fillStyle = `rgba(${Math.random() < 0.5 ? '0,0,0' : '255,255,255'},0.05)`; g.fillRect(Math.random() * 44, Math.random() * h, 2, 2); g.fillRect(Math.random() * w, h - 18 + Math.random() * 18, 2, 1); }
    g.fillStyle = '#d6d6d2'; g.fillRect(44, h - 58, w - 44, 3); for (let x = 48; x < w; x += 6) g.fillRect(x, h - 56, 2, 38);   // railing
  });
  TX.conc = canvasTex(64, 64, (g, w) => { g.fillStyle = '#c4bcad'; g.fillRect(0, 0, w, w); for (let i = 0; i < 300; i++) { g.fillStyle = `rgba(0,0,0,${Math.random() * 0.06})`; g.fillRect(Math.random() * w, Math.random() * w, 2, 2); } });
  TX.sign = canvasTex(256, 48, (g, w, h) => { g.fillStyle = '#2b2d30'; g.fillRect(0, 0, w, h); g.fillStyle = '#e8e8e8'; g.font = 'italic 26px serif'; g.fillText('Penthouse', 70, 32); }, false);
  TX.buzz = canvasTex(32, 64, (g, w, h) => { g.fillStyle = '#9ea2a5'; g.fillRect(0, 0, w, h); g.fillStyle = '#1b2a1f'; g.fillRect(5, 6, 22, 10); g.fillStyle = '#5f6;'; g.fillStyle = '#6c6'; g.fillRect(7, 8, 10, 3); g.fillStyle = '#333'; for (let y = 0; y < 4; y++) for (let x = 0; x < 3; x++) g.fillRect(6 + x * 7, 22 + y * 8, 5, 5); g.fillStyle = '#222'; for (let i = 0; i < 4; i++) g.fillRect(8, 56 + (i % 2), 16, 1); }, false);
}

// frosted glass: translucent haze, frost creeping in from edges/corners
export function frostGlass(tint = 0xdfe8ee, opacity = 0.42) {
  return new THREE.ShaderMaterial({
    uniforms: { uTint: { value: new THREE.Color(tint) }, uOp: { value: opacity }, uFogCol: PSX.uniforms.uFogCol, uFog: PSX.uniforms.uFog },
    transparent: true, depthWrite: false, side: THREE.DoubleSide,
    vertexShader: 'varying vec2 vUv; varying float vD; void main(){ vUv = uv; vec4 mv = modelViewMatrix * vec4(position,1.0); vD = length(mv.xyz); gl_Position = projectionMatrix * mv; }',
    fragmentShader: `uniform vec3 uTint; uniform float uOp; uniform vec3 uFogCol; uniform vec2 uFog; varying vec2 vUv; varying float vD;
      float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
      float n(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.0-2.0*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x), mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x), f.y); }
      void main(){ vec2 e = min(vUv, 1.0 - vUv); float edge = 1.0 - smoothstep(0.0, 0.22, min(e.x, e.y) + (n(vUv * 18.0) - 0.5) * 0.12);
        float frost = clamp(edge * 0.9 + n(vUv * 60.0) * 0.12, 0.0, 1.0);
        vec3 c = mix(uTint, vec3(0.96, 0.98, 1.0), frost); float a = uOp + frost * 0.45;
        c = mix(c, uFogCol, smoothstep(uFog.x, uFog.y, vD)); gl_FragColor = vec4(c, a); }`,
  });
}

// flatten the LiDAR terrain under the footprint to just below the lobby slab, and grade the forecourt to the entrance (call before meshing terrain)
export function penthousePad(S, ground) {
  const b = S.buildings.find(x => x.id === PENTHOUSE_ID); if (!b) return;
  const ex = (ENT.x0 + ENT.x1) / 2, fl = ground.at(ex, ENT.y + 4.0);
  const inR = (x, y, r) => { let c = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++) { const a = r[i], q = r[j]; if ((a[1] > y) !== (q[1] > y) && x < (q[0] - a[0]) * (y - a[1]) / (q[1] - a[1]) + a[0]) c = !c; } return c; };
  let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; for (const [x, y] of b.f) { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); }
  const G = ground, st = G.step;
  for (let j = Math.floor((y0 - 3 - G.y0) / st); j <= Math.ceil((y1 + 12 - G.y0) / st); j++) for (let i = Math.floor((x0 - 3 - G.x0) / st); i <= Math.ceil((x1 + 3 - G.x0) / st); i++) {
    const x = G.x0 + i * st, y = G.y0 + j * st, k = j * G.w + i;
    if (inR(x, y, b.f) || inR(x + 1, y, b.f) || inR(x - 1, y, b.f) || inR(x, y + 1, b.f) || inR(x, y - 1, b.f)) { G.H[k] = Math.min(G.H[k], fl - 0.3); continue; }
    // forecourt in front of the doors: blend to the entrance grade
    const dx = Math.max(0, Math.abs(x - ex) - 5), dy = y - ENT.y; if (dy > 0 && dy < 12 && dx < 4) { const w = (1 - dx / 4) * (1 - Math.max(0, dy - 6) / 6); G.H[k] += (fl - G.H[k]) * w; }
  }
}

export async function buildPenthouse(S, ground, T, col, scene) {
  makeTextures();
  const b = S.buildings.find(x => x.id === PENTHOUSE_ID); if (!b) return null;
  let ring = b.f; let A = 0; for (let i = 0; i < ring.length; i++) { const p = ring[i], q = ring[(i + 1) % ring.length]; A += p[0] * q[1] - q[0] * p[1]; } if (A < 0) ring = ring.slice().reverse();
  let gmin = 1e9; for (const p of ring) gmin = Math.min(gmin, ground.at(p[0], p[1]));
  const gLow = gmin; gmin = ground.at((ENT.x0 + ENT.x1) / 2, ENT.y + 2.5);   // storeys measured from the entrance grade (10th St side)
  const top = gmin + FLOORS * STOREY + 0.9, base = Math.min(gLow, gmin) - 0.5;
  const fl = gmin + 0.15;            // ground-floor slab
  const shell = new THREE.Group(), walls = new Geo(), roof = new Geo(true), par = new Geo();
  // walls: facade cell 13 (concrete grid) everywhere, with the lobby opening (0..3.1 m) on the entrance segment
  for (let i = 0; i < ring.length; i++) {
    const p = ring[i], q = ring[(i + 1) % ring.length], L = Math.hypot(q[0] - p[0], q[1] - p[1]); if (L < 0.2) continue;
    const isEnt = Math.abs(p[1] - ENT.y) < 0.6 && Math.abs(q[1] - ENT.y) < 0.6 && Math.abs(p[0] - q[0]) > 6;
    const quad = (a, c, z0, z1) => { const la = Math.hypot(c[0] - a[0], c[1] - a[1]); const nb = Math.max(1, Math.round(la / 6.5)); walls.quad(V(a[0], a[1], z0), V(c[0], c[1], z0), V(c[0], c[1], z1), V(a[0], a[1], z1), [0, (z0 - gmin) / STOREY, nb, (z0 - gmin) / STOREY, nb, (z1 - gmin) / STOREY, 0, (z1 - gmin) / STOREY]); };
    if (!isEnt) { quad(p, q, base, top); continue; }
    // split: [p .. x0] full, [x0..x1] above 3.1 m only, [x1 .. q] full  (ring runs east->west or west->east)
    const dir = Math.sign(q[0] - p[0]), xa = dir > 0 ? ENT.x0 : ENT.x1, xb = dir > 0 ? ENT.x1 : ENT.x0;
    const lerpY = x => p[1] + (q[1] - p[1]) * (x - p[0]) / (q[0] - p[0]);
    const A1 = [xa, lerpY(xa)], B1 = [xb, lerpY(xb)];
    quad(p, A1, base, top); quad(A1, B1, fl + 3.1, top); quad(B1, q, base, top);
  }
  const contour = ring.map(p => new THREE.Vector2(p[0], p[1])); const tris = THREE.ShapeUtils.triangulateShape(contour, []);
  for (const t of tris) { const [a, c, d] = t.map(k => ring[k]); roof.triangle(V(a[0], a[1], top), V(c[0], c[1], top), V(d[0], d[1], top), [a[0] / 6, a[1] / 6, c[0] / 6, c[1] / 6, d[0] / 6, d[1] / 6], 3); }
  // parapet cap + elevator/stair core rising above the roof near the entrance (photo 1)
  for (let i = 0; i < ring.length; i++) { const p = ring[i], q = ring[(i + 1) % ring.length], L2 = Math.hypot(q[0] - p[0], q[1] - p[1]); if (L2 < 0.3) continue; par.box((p[0] + q[0]) / 2, top + 0.15, -(p[1] + q[1]) / 2, L2 + 0.3, 0.3, 0.35, Math.atan2(q[1] - p[1], q[0] - p[0]), undefined, 0.5); }
  par.box(-461.0, top + 1.8, -291.5, 7.4, 3.6, 8.5, 0, undefined, 0.5);
  par.box(-461.0, top + 3.65, -291.5, 7.8, 0.15, 8.9, 0, undefined, 0.5);
  shell.add(new THREE.Mesh(par.build(), psxMaterial({ map: TX.conc })));
  shell.add(new THREE.Mesh(walls.build(), psxMaterial({ map: TX.facade, frost: true })), new THREE.Mesh(roof.build(), psxMaterial({ map: T.roofs, cell: true, atlas: [2, 2], side: THREE.DoubleSide })));
  // balconies: slab + railing every floor on the long north/south walls (exterior detail, reads as the real slab block)
  const bal = new Geo(), rail = new Geo();
  for (let f = 1; f < FLOORS; f++) for (const [x0, x1, y, s] of [[-503, -467, 303.6, 1], [-454, -406, 295.9, 1], [-492, -460, 275.0, -1], [-454, -406, 274.6, -1]]) {
    for (let x = x0; x < x1; x += 6.5) { const z = gmin + f * STOREY; bal.box(x + 2.6, z - 0.08, -(y + s * 0.7), 5.2, 0.16, 1.4); rail.box(x + 2.6, z + 1.0, -(y + s * 1.38), 5.2, 0.05, 0.05); for (let k = 0; k < 6; k++) rail.box(x + 0.2 + k * 1.0, z + 0.5, -(y + s * 1.38), 0.04, 1.0, 0.04); }
  }
  shell.add(new THREE.Mesh(bal.build(), psxMaterial({ map: TX.conc })), new THREE.Mesh(rail.build(), psxMaterial({ map: TX.steel, tint: 0xd0d0cc })));
  shell.children.forEach(m => m.frustumCulled = false); scene.add(shell);
  // collision & roof platform (doors locked: the ring includes the glass line)
  col.addRing(ring, true, { zTop: top, kind: 'building' }); col.addPlatform(ringPlatform(ring, top, null, 'flat', 0));

  // ---------- entrance: canopy with 'Penthouse' sign, glass doors, intercom ----------
  const ent = new THREE.Group(); const ex = (ENT.x0 + ENT.x1) / 2;
  const canopy = new Geo(); canopy.box(ex, fl + 3.25, -(ENT.y + 1.6), 6.4, 0.35, 3.2); canopy.box(ex - 3.0, fl + 1.6, -(ENT.y + 3.0), 0.18, 3.2, 0.18); canopy.box(ex + 3.0, fl + 1.6, -(ENT.y + 3.0), 0.18, 3.2, 0.18);
  ent.add(new THREE.Mesh(canopy.build(), psxMaterial({ tint: 0x2c2e31 })));
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(4.2, 0.36), psxMaterial({ map: TX.sign })); sign.position.copy(V(ex, ENT.y + 3.21, fl + 3.25)); ent.add(sign);
  const frames = new Geo();
  for (let x = ENT.x0; x <= ENT.x1 + 0.01; x += (ENT.x1 - ENT.x0) / 4) frames.box(x, fl + 1.55, -(ENT.y + 0.02), 0.09, 3.1, 0.12);
  frames.box(ex, fl + 3.08, -(ENT.y + 0.02), ENT.x1 - ENT.x0, 0.1, 0.12); frames.box(ex, fl + 2.3, -(ENT.y + 0.02), ENT.x1 - ENT.x0, 0.07, 0.1);
  ent.add(new THREE.Mesh(frames.build(), psxMaterial({ map: TX.steel, tint: 0x8c9094 })));
  const glass = new THREE.Mesh(new THREE.PlaneGeometry(ENT.x1 - ENT.x0, 3.05), frostGlass(0xdde6ea, 0.22)); glass.position.copy(V(ex, ENT.y + 0.01, fl + 1.53)); glass.renderOrder = 3; ent.add(glass);
  const buzz = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.5, 0.06), psxMaterial({ map: TX.buzz })); buzz.position.copy(V(ENT.x1 + 0.45, ENT.y + 0.05, fl + 1.35)); ent.add(buzz);
  // front walk + forecourt slab out to the 10th Street sidewalk (photo 1/3): skateable
  const walkY1 = 318.5, wk = new Geo();
  for (let y = ENT.y + 0.05; y < walkY1; y += 1.5) { const y2 = Math.min(walkY1, y + 1.5); const z = (x, yy) => ground.at(x, yy) + 0.05; const xa = ex - (y < ENT.y + 5 ? 4.2 : 1.6), xb = ex + (y < ENT.y + 5 ? 4.2 : 1.6);
    wk.quad(V(xa, y, z(xa, y)), V(xb, y, z(xb, y)), V(xb, y2, z(xb, y2)), V(xa, y2, z(xa, y2)), [0, y / 1.5, (xb - xa) / 1.5, y / 1.5, (xb - xa) / 1.5, y2 / 1.5, 0, y2 / 1.5]); }
  const wkm = new THREE.Mesh(wk.build(), psxMaterial({ map: T.concrete, tint: 0xd8d4cc })); wkm.material.polygonOffset = true; wkm.material.polygonOffsetFactor = -2; wkm.material.polygonOffsetUnits = -2; ent.add(wkm);
  ent.children.forEach(m => m.frustumCulled = false); scene.add(ent);
  col.addCircle(ex - 3.0, ENT.y + 3.0, 0.15); col.addCircle(ex + 3.0, ENT.y + 3.0, 0.15);

  // ---------- lobby interior (visible through the glass; not enterable) ----------
  const L = new THREE.Group(); const ly0 = ENT.y - 9.5, ly1 = ENT.y - 0.05, lx0 = ENT.x0, lx1 = ENT.x1, ch = fl + 2.6;
  const g = { floor: new Geo(), ceil: new Geo(), lower: new Geo(), upper: new Geo(), mosaic: new Geo() };
  g.floor.quad(V(lx0 - 9, ly0, fl), V(lx1, ly0, fl), V(lx1, ly1, fl), V(lx0 - 9, ly1, fl), [0, 0, (lx1 - lx0 + 9) / 1.2, 0, (lx1 - lx0 + 9) / 1.2, (ly1 - ly0) / 1.2, 0, (ly1 - ly0) / 1.2]);
  g.ceil.quad(V(lx0 - 9, ly1, ch), V(lx1, ly1, ch), V(lx1, ly0, ch), V(lx0 - 9, ly0, ch), [0, 0, (lx1 - lx0 + 9) / 0.6, 0, (lx1 - lx0 + 9) / 0.6, (ly1 - ly0) / 0.6, 0, (ly1 - ly0) / 0.6]);
  const wall = (a, c, mosaic = false) => { // inward-facing; two-tone wainscot
    const la = Math.hypot(c[0] - a[0], c[1] - a[1]);
    if (mosaic) { g.mosaic.quad(V(a[0], a[1], fl), V(c[0], c[1], fl), V(c[0], c[1], ch), V(a[0], a[1], ch), [0, 0, la / 0.5, 0, la / 0.5, 2.6 / 0.5, 0, 2.6 / 0.5]); return; }
    g.lower.quad(V(a[0], a[1], fl), V(c[0], c[1], fl), V(c[0], c[1], fl + 1.0), V(a[0], a[1], fl + 1.0), [0, 0, la, 0, la, 1, 0, 1]);
    g.upper.quad(V(a[0], a[1], fl + 1.07), V(c[0], c[1], fl + 1.07), V(c[0], c[1], ch), V(a[0], a[1], ch), [0, 0, la, 0, la, 1, 0, 1]);
  };
  // left (east) wall = mosaic feature wall with mailboxes; back (south) wall with steel door; right side opens to the hallway (west) that loops to the back door
  wall([lx1, ly1], [lx1, ly0], true); wall([lx1, ly0], [lx0 - 9, ly0]); wall([lx0, ly1], [lx0, ly1 - 2.2]); wall([lx0 - 9, ly0 + 2.4], [lx0, ly0 + 2.4]);
  wall([lx0 - 9, ly1 - 4.2], [lx0, ly1 - 4.2]); wall([lx0 - 9, ly0], [lx0 - 9, ly1 - 4.2]); wall([lx0 - 9, ly1], [lx0 - 9, ly1 - 4.2]); wall([lx0, ly1 - 2.2], [lx0 - 9, ly1 - 2.2]); wall([lx0, ly1 - 4.2], [lx0, ly0 + 2.4]);
  const mats = { floor: psxMaterial({ map: TX.tile, tint: 0x7d7d7b }), ceil: psxMaterial({ map: TX.ceil, tint: 0xd0d0cc }), lower: psxMaterial({ map: TX.white, tint: 0x6f7173 }), upper: psxMaterial({ map: TX.white, tint: 0xbdbdb8 }), mosaic: psxMaterial({ map: TX.mosaic, tint: 0xa8a8a8 }) };
  for (const k in g) { const gg = g[k].build(); if (gg) { const m = new THREE.Mesh(gg, mats[k]); m.material.side = THREE.DoubleSide; L.add(m); } }
  const det = new Geo(), steelG = new Geo(), whiteG = new Geo();
  whiteG.box((lx0 + lx1) / 2, fl + 1.04, -(ly0 + 0.03), lx1 - lx0 + 9, 0.07, 0.04);          // chair rail
  for (let k = 0; k < 3; k++) { const m = new THREE.Mesh(new THREE.PlaneGeometry(1.15, 1.25), psxMaterial({ map: TX.mail })); m.position.copy(V(lx1 - 0.03, ly1 - 2.0 - k * 1.35, fl + 1.45)); m.rotation.y = -Math.PI / 2; L.add(m); }
  const can = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.2, 0.7, 10), psxMaterial({ map: TX.steel })); can.position.copy(V(lx1 - 0.4, ly1 - 1.0, fl + 0.35)); L.add(can);
  steelG.box(lx1 - 2.5, fl + 1.05, -(ly0 + 0.04), 0.95, 2.1, 0.06);                                 // grey steel door (back)
  const elev = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 2.2), psxMaterial({ map: TX.elev })); elev.position.copy(V(lx0 + 0.03, ly1 - 6.4, fl + 1.1)); elev.rotation.y = Math.PI / 2;
  steelG.box(lx0 + 0.05, fl + 2.35, -(ly1 - 6.4), 0.08, 0.18, 0.6); steelG.box(lx0 + 0.06, fl + 1.2, -(ly1 - 5.3), 0.05, 0.45, 0.16);   // floor indicator, call panel
  whiteG.box(lx0 + 0.06, fl + 1.6, -(ly1 - 7.6), 0.08, 0.4, 0.3);                                     // fire panel
  for (let i = 0; i < 3; i++) whiteG.box((lx0 + lx1) / 2 - 1.5 + i * 1.6, ch - 0.01, -(ly1 - 2.5 - i * 2), 0.18, 0.02, 0.18);  // pot lights
  L.add(elev, new THREE.Mesh(steelG.build(), psxMaterial({ map: TX.steel, tint: 0x9a9da0 })), new THREE.Mesh(whiteG.build(), psxMaterial({ map: TX.white, tint: 0xffffff })));
  L.children.forEach(m => m.frustumCulled = false); scene.add(L);
  const light = new THREE.Mesh(new THREE.BoxGeometry(0.01, 0.01, 0.01)); // (PSX shader is vertex-lit; lobby brightness comes from tint)

  // ---------- yellow markers ----------
  const marker = (x, y, z) => {
    const grp = new THREE.Group();
    const cyl = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 0.75, 1.1, 20, 1, true), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { uTime: PSX.uniforms.uTime },
      vertexShader: 'varying float vY; void main(){ vY = position.y + 0.55; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
      fragmentShader: 'uniform float uTime; varying float vY; void main(){ float a = (1.0 - vY) * (0.55 + 0.15 * sin(uTime * 3.0)); gl_FragColor = vec4(1.0, 0.86, 0.1, a); }' }));
    cyl.position.y = 0.55; grp.add(cyl);
    const arrow = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.4, 4).rotateX(Math.PI), new THREE.MeshBasicMaterial({ color: 0xffd21a })); arrow.position.y = 1.6; grp.add(arrow);
    grp.position.copy(V(x, y, z)); grp.userData.arrow = arrow; grp.traverse(o => o.frustumCulled = false); scene.add(grp); return grp;
  };
  const outside = { x: ex, y: ENT.y + 1.6 }, inUnit = { x: UNIT.x1 - 1.0, y: UNIT.y0 + 1.0 };
  const m1 = marker(outside.x, outside.y, ground.at(outside.x, outside.y) + 0.02);

  // ---------- 5th-floor NW corner unit (blank, editable) ----------
  const uz = gmin + 4 * STOREY + 0.2;   // 5th floor slab
  const U = new THREE.Group(); U.visible = false; scene.add(U);
  const ug = { floor: new Geo(), wall: new Geo(), ceil: new Geo(), cab: new Geo(), steel: new Geo(), counter: new Geo(), base: new Geo() };
  const { x0, x1, y0, y1 } = UNIT, plat = uz + 0.42;   // raised kitchen/dining platform (east third)
  const kx = x1 - 4.2;
  ug.floor.quad(V(x0, y0, uz), V(kx, y0, uz), V(kx, y1, uz), V(x0, y1, uz), [0, 0, (kx - x0) / 1.2, 0, (kx - x0) / 1.2, (y1 - y0) / 1.2, 0, (y1 - y0) / 1.2]);
  ug.floor.quad(V(kx, y0, plat), V(x1, y0, plat), V(x1, y1 - 1.6, plat), V(kx, y1 - 1.6, plat), [0, 0, 3.5, 0, 3.5, 5, 0, 5]);
  ug.base.quad(V(kx, y0, uz), V(kx, y1 - 1.6, uz), V(kx, y1 - 1.6, plat), V(kx, y0, plat), [0, 0, 1, 0, 1, 1, 0, 1]);
  const BAL = { y0: y1 - 1.6, y1: y1 };          // recessed balcony across the NE end of the unit, facing the river (north)
  ug.floor.quad(V(kx, BAL.y0, uz - 0.05), V(x1, BAL.y0, uz - 0.05), V(x1, BAL.y1, uz - 0.05), V(kx, BAL.y1, uz - 0.05), [0, 0, 3, 0, 3, 1.3, 0, 1.3]);
  const H = 2.45;
  ug.ceil.quad(V(x0, y1, uz + H), V(x1, y1, uz + H), V(x1, y0, uz + H), V(x0, y0, uz + H), [0, 0, (x1 - x0) / 0.6, 0, (x1 - x0) / 0.6, (y1 - y0) / 0.6, 0, (y1 - y0) / 0.6]);
  const uwall = (a, c, z0 = uz, z1 = uz + H) => { const la = Math.hypot(c[0] - a[0], c[1] - a[1]); ug.wall.quad(V(a[0], a[1], z0), V(c[0], c[1], z0), V(c[0], c[1], z1), V(a[0], a[1], z1), [0, 0, la, 0, la, 1, 0, 1]); ug.base.quad(V(a[0], a[1], z0), V(c[0], c[1], z0), V(c[0], c[1], z0 + 0.12), V(a[0], a[1], z0 + 0.12), [0, 0, la, 0, la, 1, 0, 1]); };
  uwall([x1, y0], [x0, y0]); uwall([x1, y1 - 1.6], [x1, y0]);           // south (entry corridor side), east party wall
  // west wall: big living-room window (river/downtown to the NW) + AC sleeve
  uwall([x0, y0], [x0, y0 + 2.0]); uwall([x0, y1 - 0.6], [x0, y1]); uwall([x0, y0 + 2.0], [x0, y1 - 0.6], uz, uz + 0.75); uwall([x0, y0 + 2.0], [x0, y1 - 0.6], uz + 2.15, uz + H);
  // north wall: window for the living room, sliding balcony door on the kitchen side
  uwall([x0, y1], [x0 + 0.6, y1]); uwall([x0 + 0.6, y1], [kx - 0.4, y1], uz, uz + 0.75); uwall([x0 + 0.6, y1], [kx - 0.4, y1], uz + 2.15, uz + H); uwall([kx - 0.4, y1], [kx, y1]);
  uwall([kx, BAL.y0], [kx + 0.3, BAL.y0]); uwall([kx + 2.2, BAL.y0], [x1, BAL.y0]); uwall([kx + 0.3, BAL.y0], [kx + 2.2, BAL.y0], plat + 2.05, uz + H);
  // L-shaped kitchen on the raised platform: light wood-grain flat cabinets, laminate counter, stainless appliances, peninsula
  ug.cab.box(x1 - 0.32, plat + 0.45, -(y0 + 2.4), 0.62, 0.9, 3.4); ug.cab.box(x1 - 1.6, plat + 0.45, -(y0 + 0.32), 2.0, 0.9, 0.62);
  ug.cab.box(x1 - 0.2, plat + 1.85, -(y0 + 2.4), 0.36, 0.75, 3.4);
  ug.counter.box(x1 - 0.32, plat + 0.92, -(y0 + 2.4), 0.66, 0.04, 3.4); ug.counter.box(x1 - 1.6, plat + 0.92, -(y0 + 0.32), 2.0, 0.04, 0.66);
  ug.cab.box(kx + 0.5, plat + 0.45, -(y0 + 2.2), 0.6, 0.9, 1.8); ug.counter.box(kx + 0.5, plat + 0.92, -(y0 + 2.2), 0.75, 0.04, 2.0);   // peninsula
  ug.steel.box(x1 - 0.38, plat + 0.9, -(y0 + 4.4), 0.75, 1.8, 0.8);    // fridge
  ug.steel.box(x1 - 0.32, plat + 0.45, -(y0 + 1.25), 0.62, 0.9, 0.76); ug.steel.box(x1 - 0.3, plat + 1.6, -(y0 + 1.25), 0.4, 0.35, 0.76);   // stove + OTR microwave
  ug.steel.box(x1 - 2.2, plat + 0.43, -(y0 + 0.31), 0.6, 0.86, 0.6);  // dishwasher
  // white metal railing along the platform edge with a step down to the living room
  for (let yy = y0 + 0.2; yy < y1 - 1.7; yy += 0.11) ug.base.box(kx + 0.03, plat + 0.45, -yy, 0.02, 0.9, 0.02);
  ug.base.box(kx + 0.03, plat + 0.92, -(y0 + (y1 - 1.6 - y0) / 2 + 0.3), 0.05, 0.05, y1 - 1.6 - y0 - 1.6);
  ug.base.box(kx - 0.2, uz + 0.21, -(y0 + 0.6), 0.4, 0.42, 0.9);   // step (gap in the railing near the entry)
  // through-wall AC + baseboard heater + drum lights + track light
  ug.base.box(x0 + 0.15, uz + 0.45, -(y0 + 1.2), 0.3, 0.45, 0.75); ug.base.box(x0 + 0.06, uz + 0.12, -(y0 + 3.5), 0.12, 0.2, 2.5);
  ug.base.box((x0 + kx) / 2, uz + H - 0.06, -((y0 + y1) / 2), 0.4, 0.1, 0.4); ug.steel.box(x1 - 1.6, uz + H - 0.05, -(y0 + 2.2), 0.06, 0.06, 2.4);
  const um = { floor: psxMaterial({ map: TX.vinyl, side: THREE.DoubleSide, tint: 0x9a9a98 }), wall: psxMaterial({ map: TX.white, side: THREE.DoubleSide }), ceil: psxMaterial({ map: TX.ceil, side: THREE.DoubleSide }),
    cab: psxMaterial({ map: TX.wood }), steel: psxMaterial({ map: TX.steel }), counter: psxMaterial({ map: TX.tile, tint: 0x9a9690 }), base: psxMaterial({ map: TX.white, tint: 0xf4f4f0 }) };
  for (const k in ug) { const gg = ug[k].build(); if (gg) U.add(new THREE.Mesh(gg, um[k])); }
  // window glass (clear-ish with frost at the corners) + balcony railing (frosted glass panels, steel cap)
  const wglass = (cx, cy, w, h, z, ry) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), frostGlass(0xe8eff2, 0.08)); m.position.copy(V(cx, cy, z)); m.rotation.y = ry; m.renderOrder = 3; U.add(m); };
  wglass(x0, (y0 + 2.0 + y1 - 0.6) / 2, (y1 - 0.6) - (y0 + 2.0), 1.4, uz + 1.45, Math.PI / 2); wglass((x0 + 0.6 + kx - 0.4) / 2, y1, kx - 0.4 - x0 - 0.6, 1.4, uz + 1.45, 0);
  wglass(kx + 1.25, BAL.y0, 1.9, 2.0, plat + 1.02, 0);
  const brail = new THREE.Mesh(new THREE.PlaneGeometry(x1 - kx, 1.0), frostGlass(0xc8d0d4, 0.3)); brail.position.copy(V((kx + x1) / 2, BAL.y1 + 0.05, uz + 0.5)); U.add(brail);
  const cap = new THREE.Mesh(new THREE.BoxGeometry(x1 - kx, 0.05, 0.06), psxMaterial({ map: TX.steel })); cap.position.copy(V((kx + x1) / 2, BAL.y1 + 0.05, uz + 1.02)); U.add(cap);
  U.traverse(o => o.frustumCulled = false);
  // unit collision (walls, railing, cabinets) + walkable floors (main, raised platform, balcony)
  const ucol = [[[x0, y0], [x1, y0]], [[x1, y0], [x1, y1]], [[x0, y0], [x0, y1]], [[x0, y1], [kx, y1]], [[kx, y1 + 0.05], [x1, y1 + 0.05]],
    [[kx, BAL.y0], [kx + 0.3, BAL.y0]], [[kx + 2.2, BAL.y0], [x1, BAL.y0]], [[kx, y0 + 1.1], [kx, BAL.y0]]];
  for (const [a, c] of ucol) col.addSeg(a, c, { zTop: Infinity, kind: 'interior' });
  col.addBox(x1 - 0.32, y0 + 2.4, 0.62, 3.4, 0, { zTop: plat + 0.95, kind: 'counter' }); col.addBox(x1 - 1.6, y0 + 0.32, 2.0, 0.62, 0, { zTop: plat + 0.95, kind: 'counter' }); col.addBox(kx + 0.5, y0 + 2.2, 0.75, 2.0, 0, { zTop: plat + 0.95, kind: 'counter' });
  col.addPlatform(boxPlatform((x0 + kx) / 2, (y0 + y1) / 2, kx - x0, y1 - y0, 0, uz));
  col.addPlatform(boxPlatform((kx + x1) / 2, (y0 + BAL.y0) / 2, x1 - kx, BAL.y0 - y0, 0, plat));
  col.addPlatform(boxPlatform((kx + x1) / 2, (BAL.y0 + BAL.y1) / 2, x1 - kx, BAL.y1 - BAL.y0, 0, uz - 0.05));
  col.addPlatform(boxPlatform(kx - 0.2, y0 + 0.6, 0.4, 0.9, 0, uz + 0.42));
  const m2 = marker(inUnit.x - 0.4, inUnit.y + 0.3, plat + 0.02);

  // ---------- furniture editor (unit only): KayKit Furniture Bits (CC0) ----------
  const CATALOG = ['couch', 'couch_pillows', 'armchair', 'armchair_pillows', 'table_low', 'table_medium', 'table_medium_long', 'chair_A', 'chair_B', 'chair_stool', 'bed_double_A', 'bed_single_A',
    'cabinet_medium', 'cabinet_small', 'shelf_A_big', 'shelf_B_large_decorated', 'lamp_standing', 'lamp_table', 'rug_rectangle_A', 'rug_oval_A', 'cactus_medium_A', 'pictureframe_large_A', 'book_set'];
  const protos = {}; const gl = new GLTFLoader(); const fmat = new Map();
  const loadProto = async n => { if (protos[n]) return protos[n]; const gg = await gl.loadAsync(`models/furn/${n}.gltf`); gg.scene.traverse(o => { if (o.isMesh) { const k = o.material.map?.uuid || 'x'; if (!fmat.has(k)) fmat.set(k, psxMaterial({ map: o.material.map || null })); o.material = fmat.get(k); o.frustumCulled = false; } }); return (protos[n] = gg.scene); };
  const KEY = 'saskatoon07.penthouse.unit504.layout';
  const items = [];   // {name, x, y, z, rot, obj}
  const ed = { on: false, cat: 0, sel: -1, ghost: null };
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(items.map(({ name, x, y, z, rot }) => ({ name, x, y, z, rot })))); } catch (e) {} };
  const floorAt = (x, y) => col.surfaceAt(x, y, uz + 1.0, ground);
  const place = async (it) => { const p = await loadProto(it.name); const o = p.clone(); o.position.copy(V(it.x, it.y, it.z)); o.rotation.y = it.rot; U.add(o); it.obj = o; items.push(it); return it; };
  const inside = (x, y) => x > x0 + 0.3 && x < x1 - 0.3 && y > y0 + 0.3 && y < y1 - 0.1;
  try { const saved = JSON.parse(localStorage.getItem(KEY) || '[]'); for (const it of saved) if (CATALOG.includes(it.name)) await place({ ...it }); } catch (e) {}

  const state = { inside: false };
  const api = {
    paved: (x, y) => y > ENT.y && y < walkY1 + 0.5 && Math.abs(x - ex) < (y < ENT.y + 5 ? 4.3 : 1.8),
    shell, unit: U, lobby: L, entrance: outside, unitSpawn: { x: inUnit.x - 2.0, y: inUnit.y + 0.6, z: plat }, uz, state, ed, CATALOG, items,
    update(player, dt, t) {
      for (const m of [m1, m2]) { m.userData.arrow.position.y = 1.6 + Math.sin(t * 3) * 0.12; m.userData.arrow.rotation.y += dt * 2; }
      if (player.mode !== 'walk' && player.mode !== 'skate') return null;
      const cd = (api._cool = Math.max(0, (api._cool || 0) - dt));
      if (cd > 0) return null;
      if (!state.inside && Math.hypot(player.p.x - outside.x, player.p.y - outside.y) < 0.8 && Math.abs(player.z - m1.position.y) < 1.2) { api.enter(player); return 'enter'; }
      if (state.inside && Math.hypot(player.p.x - m2.position.x, -player.p.y - m2.position.z) < 0.7 && player.z > uz - 1) { api.exit(player); return 'exit'; }
      return null;
    },
    enter(player) { state.inside = true; api._cool = 1.2; shell.visible = false; U.visible = true; m2.visible = true; player.mode = 'walk'; player.sub = 'ground'; player.spawn(api.unitSpawn.x, api.unitSpawn.y, Math.PI / 2 + 0.6); player.z = uz; },
    exit(player) { state.inside = false; api._cool = 1.2; ed.on = false; api.clearGhost(); shell.visible = true; U.visible = false; player.spawn(outside.x, outside.y + 1.6, Math.PI / 2); player.mode = 'skate'; },
    // editor ops (called from main with the player position/facing)
    async ghostAt(px, py, yaw) {
      const n = CATALOG[ed.cat]; const x = px + Math.cos(yaw) * 1.6, y = py + Math.sin(yaw) * 1.6;
      if (!ed.ghost || ed.ghost.userData.name !== n) { api.clearGhost(); const p = await loadProto(n); ed.ghost = p.clone(); ed.ghost.userData.name = n; ed.ghost.traverse(o => { if (o.isMesh) { o.material = o.material.clone(); o.material.transparent = true; o.material.opacity = 0.5; } }); U.add(ed.ghost); ed.ghost.rotation.y = ed.rot || 0; }
      ed.gx = Math.min(x1 - 0.4, Math.max(x0 + 0.4, x)); ed.gy = Math.min(y1 - 0.2, Math.max(y0 + 0.4, y)); ed.ghost.position.copy(V(ed.gx, ed.gy, floorAt(ed.gx, ed.gy)));
    },
    clearGhost() { if (ed.ghost) { U.remove(ed.ghost); ed.ghost = null; } },
    async commit() { if (!ed.ghost || !inside(ed.gx, ed.gy)) return; await place({ name: CATALOG[ed.cat], x: ed.gx, y: ed.gy, z: floorAt(ed.gx, ed.gy), rot: ed.rot || 0 }); save(); },
    rotate(d) { ed.rot = ((ed.rot || 0) + d) % (Math.PI * 2); if (ed.ghost) ed.ghost.rotation.y = ed.rot; },
    nearest(px, py) { let best = -1, bd = 2.0; items.forEach((it, i) => { const d = Math.hypot(it.x - px, it.y - py); if (d < bd) { bd = d; best = i; } }); return best; },
    remove(px, py) { const i = api.nearest(px, py); if (i < 0) return false; U.remove(items[i].obj); items.splice(i, 1); save(); return true; },
    pickUp(px, py) { const i = api.nearest(px, py); if (i < 0) return false; ed.cat = CATALOG.indexOf(items[i].name); ed.rot = items[i].rot; U.remove(items[i].obj); items.splice(i, 1); save(); return true; },
  };
  return api;
}
