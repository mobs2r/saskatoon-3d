// Unit 504 (5th floor, NW corner of the Penthouse west wing): a cozy, lived-in late-2007 one-bedroom.
// PS2-style baked vertex lighting: every vertex gets a warm lamp term (lamps never move, so it's baked once at build time) plus a
// cool window/daylight term that the shader fades by time of day. Rooms (bedroom vs the open living/kitchen) don't share lamp light.
// Layout (game coords, +x east, +y north): bedroom SW behind a partition with a doorway, living room NW (couch under the west
// window facing a CRT on a stand by the kitchen rail), entry hall SE off the corridor door, raised kitchen + dinette on the east third.
import * as THREE from 'three';
import { V, Geo } from './world.js';
import { PSX } from './psx.js';

// ---------- low-res canvas textures (nearest-filtered, PS2 look) ----------
function tex(w, h, draw, rep = true) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'); draw(g, w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.NoColorSpace; t.magFilter = THREE.NearestFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true;
  if (rep) t.wrapS = t.wrapT = THREE.RepeatWrapping; t.userData.canvas = c; return t;
}
let R = 1; const rnd = () => { R = (R * 16807) % 2147483647; return (R - 1) / 2147483646; };
const speck = (g, w, h, n, cols, s = 1) => { for (let i = 0; i < n; i++) { g.fillStyle = cols[(rnd() * cols.length) | 0]; g.fillRect((rnd() * w) | 0, (rnd() * h) | 0, s, s); } };
function makeTex() {
  R = 7; const X = {};
  X.carpet = tex(64, 64, (g, w, h) => { g.fillStyle = '#8c7a62'; g.fillRect(0, 0, w, h); speck(g, w, h, 1800, ['#7d6c55', '#9a876d', '#85735c', '#a08e74', '#6f604c']); });
  X.bedcarpet = tex(64, 64, (g, w, h) => { g.fillStyle = '#6f6a72'; g.fillRect(0, 0, w, h); speck(g, w, h, 1800, ['#625d66', '#7c7780', '#6a6570', '#58535c']); });
  X.oakfloor = tex(128, 128, (g, w, h) => { for (let r = 0; r < 8; r++) { let x = -((r * 37) % 64); while (x < w) { const L = 48 + ((rnd() * 60) | 0), v = (rnd() * 26) | 0; g.fillStyle = `rgb(${150 + v},${104 + v},${62 + v * 0.6})`; g.fillRect(x, r * 16, L, 16);
    g.fillStyle = 'rgba(70,40,15,0.35)'; for (let k = 0; k < 4; k++) g.fillRect(x, r * 16 + 2 + ((rnd() * 12) | 0), L, 1); g.fillStyle = 'rgba(40,22,8,0.8)'; g.fillRect(x, r * 16, 1, 16); x += L; } g.fillStyle = 'rgba(40,22,8,0.8)'; g.fillRect(0, r * 16, w, 1); } });
  X.lino = tex(64, 64, (g, w, h) => { for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { g.fillStyle = (i + j) % 2 ? '#d9cfb4' : '#8a6a4a'; g.fillRect(i * 16, j * 16, 16, 16); } speck(g, w, h, 500, ['rgba(0,0,0,0.08)', 'rgba(255,255,255,0.08)']); });
  X.paint = tex(64, 64, (g, w, h) => { g.fillStyle = '#e4d6b8'; g.fillRect(0, 0, w, h); speck(g, w, h, 900, ['#dccdae', '#e9dcc0', '#ddd0b3'], 2); });
  X.sage = tex(64, 64, (g, w, h) => { g.fillStyle = '#a7ae8e'; g.fillRect(0, 0, w, h); speck(g, w, h, 900, ['#9fa686', '#aeb596', '#a2a989'], 2); });
  X.popcorn = tex(64, 64, (g, w, h) => { g.fillStyle = '#ece6da'; g.fillRect(0, 0, w, h); speck(g, w, h, 1500, ['#dcd5c8', '#f6f1e6', '#d4cdbf'], 2); });
  X.oakcab = tex(64, 64, (g, w, h) => { g.fillStyle = '#a5753f'; g.fillRect(0, 0, w, h); for (let y = 0; y < h; y += 2) { g.fillStyle = `rgba(90,50,18,${0.1 + rnd() * 0.2})`; g.fillRect(0, y, w, 1); }
    g.strokeStyle = '#6e4720'; g.lineWidth = 2; g.strokeRect(5, 5, w - 10, h - 10); g.strokeStyle = 'rgba(255,220,170,0.35)'; g.lineWidth = 1; g.strokeRect(8, 8, w - 16, h - 16); g.fillStyle = '#c9b48a'; g.fillRect(w - 14, h / 2 - 5, 3, 10); }, true);
  X.counter = tex(32, 32, (g, w, h) => { g.fillStyle = '#c8bb9c'; g.fillRect(0, 0, w, h); speck(g, w, h, 300, ['#b5a789', '#d6caad', '#a99c80']); });
  X.splash = tex(32, 32, (g, w, h) => { g.fillStyle = '#9a9488'; g.fillRect(0, 0, w, h); for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { g.fillStyle = '#efece2'; g.fillRect(i * 8 + 1, j * 8 + 1, 7, 7); } });
  X.fabric = tex(32, 32, (g, w, h) => { g.fillStyle = '#6b5236'; g.fillRect(0, 0, w, h); for (let x = 0; x < w; x += 2) { g.fillStyle = 'rgba(40,28,15,0.35)'; g.fillRect(x, 0, 1, h); } speck(g, w, h, 120, ['#7c6142', '#5c462e']); });
  X.plaid = tex(32, 32, (g, w, h) => { g.fillStyle = '#25385a'; g.fillRect(0, 0, w, h); g.fillStyle = 'rgba(160,40,40,0.7)'; g.fillRect(0, 10, w, 4); g.fillRect(10, 0, 4, h); g.fillStyle = 'rgba(220,210,170,0.6)'; g.fillRect(0, 24, w, 1); g.fillRect(24, 0, 1, h); });
  X.sheet = tex(16, 16, (g, w, h) => { g.fillStyle = '#e8e4da'; g.fillRect(0, 0, w, h); speck(g, w, h, 40, ['#dad5ca']); });
  X.rug = tex(64, 64, (g, w, h) => { g.fillStyle = '#7a2a22'; g.fillRect(0, 0, w, h); g.fillStyle = '#2e2a44'; g.fillRect(4, 4, w - 8, h - 8); g.fillStyle = '#7a2a22'; g.fillRect(8, 8, w - 16, h - 16);
    g.fillStyle = '#c9a25a'; for (let i = 0; i < 5; i++) { g.save(); g.translate(w / 2, h / 2); g.rotate(Math.PI / 4); g.fillRect(-14 + i * 2, -14 + i * 2, 28 - i * 4, 1); g.restore(); } g.fillStyle = '#d8b872'; g.fillRect(w / 2 - 4, h / 2 - 4, 8, 8); speck(g, w, h, 300, ['rgba(0,0,0,0.12)']); }, false);
  X.wood = tex(32, 32, (g, w, h) => { g.fillStyle = '#5b3a20'; g.fillRect(0, 0, w, h); for (let y = 0; y < h; y += 2) { g.fillStyle = `rgba(30,15,5,${0.15 + rnd() * 0.25})`; g.fillRect(0, y, w, 1); } });
  X.books = tex(64, 32, (g, w, h) => { g.fillStyle = '#2a1c10'; g.fillRect(0, 0, w, h); let x = 1; const C = ['#7a1e1e', '#1f3d6b', '#d8c9a0', '#2f5a2a', '#b88a2a', '#111', '#6a3d7a', '#c44']; while (x < w - 2) { const bw = 2 + ((rnd() * 3) | 0), bh = 22 + ((rnd() * 8) | 0); g.fillStyle = C[(rnd() * C.length) | 0]; g.fillRect(x, h - bh, bw, bh); g.fillStyle = 'rgba(255,255,255,0.3)'; g.fillRect(x, h - bh + 4, bw, 1); x += bw + 1; } }, false);
  X.dvds = tex(32, 32, (g, w, h) => { g.fillStyle = '#111'; g.fillRect(0, 0, w, h); for (let y = 0; y < h; y += 3) { g.fillStyle = ['#1a3a8a', '#222', '#8a1a1a', '#ddd', '#1a1a1a'][(rnd() * 5) | 0]; g.fillRect(1, y, w - 2, 2); } }, false);
  X.plastic = tex(8, 8, (g) => { g.fillStyle = '#3a3a3c'; g.fillRect(0, 0, 8, 8); });
  X.almond = tex(16, 16, (g, w, h) => { g.fillStyle = '#e6dfcc'; g.fillRect(0, 0, w, h); speck(g, w, h, 30, ['#dcd4bf']); });
  X.steel = tex(16, 16, (g, w, h) => { g.fillStyle = '#9aa0a4'; g.fillRect(0, 0, w, h); for (let x = 0; x < w; x++) { g.fillStyle = `rgba(255,255,255,${rnd() * 0.15})`; g.fillRect(x, 0, 1, h); } });
  X.door = tex(32, 64, (g, w, h) => { g.fillStyle = '#7a5530'; g.fillRect(0, 0, w, h); g.strokeStyle = '#5a3a1c'; g.lineWidth = 2; g.strokeRect(4, 4, w - 8, 26); g.strokeRect(4, 34, w - 8, 26); g.fillStyle = '#d8c070'; g.fillRect(w - 7, 32, 3, 3); }, false);
  X.poster1 = tex(32, 48, (g, w, h) => { g.fillStyle = '#101418'; g.fillRect(0, 0, w, h); g.fillStyle = '#e8b030'; g.beginPath(); g.arc(16, 18, 10, 0, 7); g.fill(); g.fillStyle = '#101418'; g.fillRect(6, 17, 20, 2);
    g.fillStyle = '#e8e8e0'; g.fillRect(4, 34, 24, 3); g.fillRect(8, 39, 16, 2); g.fillStyle = '#c33'; g.fillRect(4, 43, 24, 1); }, false);   // gig poster (no graffiti)
  X.poster2 = tex(48, 32, (g, w, h) => { const sky = g.createLinearGradient(0, 0, 0, h); sky.addColorStop(0, '#6d8fb8'); sky.addColorStop(0.6, '#e8c890'); g.fillStyle = sky; g.fillRect(0, 0, w, h); g.fillStyle = '#c9a443'; g.fillRect(0, 20, w, 12);
    g.fillStyle = '#7a3a1a'; g.fillRect(30, 10, 6, 10); g.fillRect(29, 9, 8, 2); g.fillStyle = '#3a2a1a'; g.fillRect(0, 31, w, 1); g.strokeStyle = '#3b2412'; g.lineWidth = 3; g.strokeRect(0, 0, w, h); }, false);   // framed prairie elevator print
  X.calendar = tex(16, 24, (g) => { g.fillStyle = '#f2efe6'; g.fillRect(0, 0, 16, 24); g.fillStyle = '#2a5a9a'; g.fillRect(1, 1, 14, 9); g.fillStyle = '#aaa'; for (let i = 0; i < 5; i++) for (let j = 0; j < 4; j++) g.fillRect(2 + i * 3, 12 + j * 3, 2, 2); g.fillStyle = '#c22'; g.fillRect(8, 18, 2, 2); }, false);
  X.pizza = tex(16, 16, (g) => { g.fillStyle = '#c9a26a'; g.fillRect(0, 0, 16, 16); g.fillStyle = '#b02020'; g.fillRect(3, 5, 10, 6); g.fillStyle = '#fff'; g.fillRect(4, 6, 8, 1); }, false);
  X.tvscreen = tex(64, 48, (g, w, h) => { g.fillStyle = '#123'; g.fillRect(0, 0, w, h); }, false);
  X.beer = tex(8, 16, (g) => { g.fillStyle = '#1d3f8a'; g.fillRect(0, 0, 8, 16); g.fillStyle = '#ddd'; g.fillRect(0, 6, 8, 3); g.fillStyle = '#c22'; g.fillRect(2, 7, 4, 1); }, false);
  X.white = tex(4, 4, (g) => { g.fillStyle = '#fff'; g.fillRect(0, 0, 4, 4); }, false);
  return X;
}

// baked-lighting material: texture * tint * (lamp + uDay * day) with fog
const UDAY = { value: 1 };
function bakedMat(map, tint = 0xffffff, side = THREE.FrontSide) {
  return new THREE.ShaderMaterial({ side, uniforms: { map: { value: map }, tint: { value: new THREE.Color(tint) }, uDay: UDAY, uFogCol: PSX.uniforms.uFogCol, uFog: PSX.uniforms.uFog },
    vertexShader: 'attribute vec3 lamp; attribute vec3 day; varying vec3 vL; varying vec3 vDy; varying vec2 vUv; varying float vD; void main(){ vUv = uv; vL = lamp; vDy = day; vec4 mv = modelViewMatrix * vec4(position,1.0); vD = length(mv.xyz); gl_Position = projectionMatrix * mv; }',
    fragmentShader: 'uniform sampler2D map; uniform vec3 tint; uniform float uDay; uniform vec3 uFogCol; uniform vec2 uFog; varying vec3 vL; varying vec3 vDy; varying vec2 vUv; varying float vD; void main(){ vec3 c = texture2D(map, vUv).rgb * tint * min(vec3(1.35), vL + vDy * uDay); gl_FragColor = vec4(mix(c, uFogCol, smoothstep(uFog.x, uFog.y, vD) * 0.0), 1.0); }' });
}

export function buildUnit({ U, UNIT, uz, plat, kx, H, BAL, col }) {
  const X = makeTex(); const { x0, x1, y0, y1 } = UNIT;
  const BED = { x0, x1: -502.0, y0, y1: 296.0, door: [-502.95, -502.1] };   // bedroom SW
  const inBed = (x, y) => x < BED.x1 && y < BED.y1;
  const G = {}; const g = (k) => (G[k] || (G[k] = new Geo()));
  const B = (k, x, y, z, sx, sy, sz, a = 0, uvs = 1) => g(k).box(x, z + sz / 2, -y, sx, sz, sy, a, undefined, uvs);   // game coords, z = bottom
  // subdivided quad for floors / walls / ceilings so the baked light has vertices to land on
  const sq = (k, a, b, c, d, su, sv, st = 0.5) => { const n = Math.max(1, Math.ceil(Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z) / st)), m = Math.max(1, Math.ceil(Math.hypot(d.x - a.x, d.y - a.y, d.z - a.z) / st));
    const P = (u, v) => new THREE.Vector3().copy(a).lerp(b, u).lerp(new THREE.Vector3().copy(d).lerp(c, u), v);
    for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) { const u0 = i / n, u1 = (i + 1) / n, v0 = j / m, v1 = (j + 1) / m; g(k).quad(P(u0, v0), P(u1, v0), P(u1, v1), P(u0, v1), [u0 * su, v0 * sv, u1 * su, v0 * sv, u1 * su, v1 * sv, u0 * su, v1 * sv]); } };
  const floor = (k, xa, xb, ya, yb, z, s = 1.0) => sq(k, V(xa, ya, z), V(xb, ya, z), V(xb, yb, z), V(xa, yb, z), (xb - xa) / s, (yb - ya) / s);
  const ceil = (k, xa, xb, ya, yb, z) => sq(k, V(xa, yb, z), V(xb, yb, z), V(xb, ya, z), V(xa, ya, z), (xb - xa) / 0.8, (yb - ya) / 0.8);
  // wall face seen from the side its normal points to (a→b with the room on the left = CCW from inside)
  const wall = (k, a, b, za, zb) => { const L = Math.hypot(b[0] - a[0], b[1] - a[1]); sq(k, V(a[0], a[1], za), V(b[0], b[1], za), V(b[0], b[1], zb), V(a[0], a[1], zb), L / 1.0, (zb - za) / 1.0); };
  const base = (a, b, z) => { const L = Math.hypot(b[0] - a[0], b[1] - a[1]), nx = (b[1] - a[1]) / L * 0.012, ny = -(b[0] - a[0]) / L * 0.012; g('trim').quad(V(a[0] + nx, a[1] + ny, z), V(b[0] + nx, b[1] + ny, z), V(b[0] + nx, b[1] + ny, z + 0.1), V(a[0] + nx, a[1] + ny, z + 0.1), [0, 0, L, 0, L, 1, 0, 1]); };
  const zc = uz + H;

  // ---------- floors ----------
  floor('bedcarpet', x0, BED.x1, y0, BED.y1, uz);
  floor('carpet', x0, kx, BED.y1, y1, uz); floor('oak', BED.x1, kx, y0, BED.y1, uz, 1.2);   // living carpet; entry hall oak laminate
  floor('lino', kx, x1, y0, BAL.y0, plat, 0.6);
  sq('trim', V(kx, BAL.y0, uz), V(kx, y0, uz), V(kx, y0, plat), V(kx, BAL.y0, plat), 6, 0.4);   // platform riser (faces west)
  floor('conc', kx, x1, BAL.y0, BAL.y1, uz - 0.05, 1.2);
  ceil('ceil', x0, x1, y0, y1, zc);
  // ---------- walls (inside faces) ----------
  const wz = (zA, zB) => [zA, zB];
  // south (corridor side) with the front door at x -500.9..-500.0
  const DX = [-500.95, -500.05];
  wall('sage', [BED.x1, y0], [x0, y0], uz, zc); wall('paint', [DX[0], y0], [BED.x1, y0], uz, zc); wall('paint', [kx, y0], [DX[1], y0], uz, zc); wall('paint', [DX[1], y0], [DX[0], y0], uz + 2.05, zc);
  wall('paint', [x1, y0], [kx, y0], plat, zc);
  // east party wall (kitchen) and balcony recess
  wall('paint', [x1, BAL.y0], [x1, y0], plat, zc);
  wall('paint', [kx, BAL.y0], [kx + 0.3, BAL.y0], plat, zc); wall('paint', [kx + 2.2, BAL.y0], [x1, BAL.y0], plat, zc); wall('paint', [kx + 0.3, BAL.y0], [kx + 2.2, BAL.y0], plat + 2.05, zc);
  // west wall: window y0+2.0 .. y1-0.6, sill 0.75, head 2.15 (bedroom part sage)
  const WY = [y0 + 2.0, y1 - 0.6];
  wall('sage', [x0, y0], [x0, WY[0]], uz, zc); wall('sage', [x0, WY[0]], [x0, BED.y1], uz, uz + 0.75); wall('sage', [x0, WY[0]], [x0, BED.y1], uz + 2.15, zc);
  wall('paint', [x0, BED.y1], [x0, WY[1]], uz, uz + 0.75); wall('paint', [x0, BED.y1], [x0, WY[1]], uz + 2.15, zc); wall('paint', [x0, WY[1]], [x0, y1], uz, zc);
  // north wall: living window x0+0.6 .. kx-0.4
  const NX = [x0 + 0.6, kx - 0.4];
  wall('paint', [x0, y1], [NX[0], y1], uz, zc); wall('paint', [NX[0], y1], [NX[1], y1], uz, uz + 0.75); wall('paint', [NX[0], y1], [NX[1], y1], uz + 2.15, zc); wall('paint', [NX[1], y1], [kx, y1], uz, zc);
  // bedroom partition (both faces) with doorway
  wall('sage', [BED.x1 - 0.05, BED.y1], [BED.x1 - 0.05, y0], uz, zc); wall('paint', [BED.x1 + 0.05, y0], [BED.x1 + 0.05, BED.y1], uz, zc);
  wall('sage', [x0, BED.y1 - 0.05], [BED.door[0], BED.y1 - 0.05], uz, zc); wall('sage', [BED.door[1], BED.y1 - 0.05], [BED.x1, BED.y1 - 0.05], uz, zc); wall('sage', [BED.door[0], BED.y1 - 0.05], [BED.door[1], BED.y1 - 0.05], uz + 2.05, zc);
  wall('paint', [BED.door[0], BED.y1 + 0.05], [x0, BED.y1 + 0.05], uz, zc); wall('paint', [BED.x1, BED.y1 + 0.05], [BED.door[1], BED.y1 + 0.05], uz, zc); wall('paint', [BED.door[1], BED.y1 + 0.05], [BED.door[0], BED.y1 + 0.05], uz + 2.05, zc);
  B('trim', (BED.door[0] + BED.door[1]) / 2, BED.y1, uz + 2.05, BED.door[1] - BED.door[0] + 0.12, 0.14, 0.06); B('trim', BED.door[0] - 0.03, BED.y1, uz, 0.06, 0.14, 2.08); B('trim', BED.door[1] + 0.03, BED.y1, uz, 0.06, 0.14, 2.08);
  B('trim', BED.x1, BED.y1, uz, 0.1, 0.1, H);   // partition corner
  // baseboards
  for (const [a, b] of [[[BED.x1, y0], [x0, y0]], [[x0, y0], [x0, BED.y1]], [[x0, BED.y1], [x0, y1]], [[x0, y1], [kx, y1]], [[DX[0], y0], [BED.x1 + 0.05, y0]], [[kx, y0], [DX[1], y0]]]) base(a, b, uz);
  // window frames + sills (white vinyl)
  B('trim', x0 + 0.06, (WY[0] + WY[1]) / 2, uz + 0.72, 0.16, WY[1] - WY[0], 0.04); B('trim', (NX[0] + NX[1]) / 2, y1 - 0.06, uz + 0.72, NX[1] - NX[0], 0.16, 0.04);
  for (const y of [WY[0], BED.y1 - 0.05, (BED.y1 + WY[1]) / 2, WY[1]]) B('trim', x0 + 0.03, y, uz + 0.75, 0.06, 0.06, 1.4);
  for (const x of [NX[0], (NX[0] + NX[1]) / 2, NX[1]]) B('trim', x, y1 - 0.03, uz + 0.75, 0.06, 0.06, 1.4);
  B('trim', x0 + 0.03, (WY[0] + WY[1]) / 2, uz + 2.12, 0.06, WY[1] - WY[0], 0.04); B('trim', (NX[0] + NX[1]) / 2, y1 - 0.03, uz + 2.12, NX[1] - NX[0], 0.06, 0.04);
  // curtains: bedroom drawn half, living tied back (cranberry)
  B('curtain', x0 + 0.12, WY[0] + 0.25, uz + 0.6, 0.05, 0.5, 1.65); B('curtain', x0 + 0.12, BED.y1 - 0.35, uz + 0.6, 0.05, 0.6, 1.65);
  B('curtain', x0 + 0.12, BED.y1 + 0.3, uz + 0.55, 0.06, 0.4, 1.7); B('curtain', x0 + 0.12, WY[1] - 0.2, uz + 0.55, 0.06, 0.4, 1.7);
  B('curtain', NX[0] + 0.2, y1 - 0.12, uz + 0.55, 0.4, 0.06, 1.7); B('curtain', NX[1] - 0.2, y1 - 0.12, uz + 0.55, 0.4, 0.06, 1.7);
  for (const [xa, xb, y] of [[NX[0], NX[1], y1 - 0.13]]) B('steel', (xa + xb) / 2, y, uz + 2.25, xb - xa + 0.4, 0.03, 0.03);
  B('steel', x0 + 0.13, (WY[0] + WY[1]) / 2, uz + 2.25, 0.03, WY[1] - WY[0] + 0.3, 0.03);
  // front door (closed, oak veneer) + frame, deadbolt chain, coat hooks, shoe mat with sneakers, skateboard against the wall
  { const m = new THREE.Mesh(new THREE.PlaneGeometry(DX[1] - DX[0], 2.05), null); m.userData.k = 'door'; m.position.copy(V((DX[0] + DX[1]) / 2, y0 + 0.02, uz + 1.025)); U.add(m); m.userData.flatMap = X.door; }
  B('trim', DX[0] - 0.03, y0 + 0.03, uz, 0.06, 0.06, 2.1); B('trim', DX[1] + 0.03, y0 + 0.03, uz, 0.06, 0.06, 2.1); B('trim', (DX[0] + DX[1]) / 2, y0 + 0.03, uz + 2.05, DX[1] - DX[0] + 0.12, 0.06, 0.06);
  B('rugdark', (DX[0] + DX[1]) / 2, y0 + 0.55, uz + 0.005, 0.9, 0.6, 0.012);
  B('red', -501.3, y0 + 0.4, uz + 0.012, 0.11, 0.28, 0.1, 0.2); B('red', -501.15, y0 + 0.45, uz + 0.012, 0.11, 0.28, 0.1, -0.1);   // sneakers
  B('trim', -501.6, y0 + 0.04, uz + 1.62, 0.6, 0.04, 0.06); for (let i = 0; i < 3; i++) B('steel', -501.8 + i * 0.2, y0 + 0.08, uz + 1.58, 0.03, 0.08, 0.06);
  B('jacket', -501.6, y0 + 0.13, uz + 0.95, 0.42, 0.14, 0.66);   // parka on the hook
  { const deck = g('deck'); deck.box(BED.x1 + 0.13, uz + 0.42, -(y0 + 1.25), 0.02, 0.8, 0.2, 0); B('steel', BED.x1 + 0.17, y0 + 1.0, uz + 0.04, 0.04, 0.16, 0.05); B('steel', BED.x1 + 0.17, y0 + 1.5, uz + 0.04, 0.04, 0.16, 0.05); }

  // ---------- bedroom ----------
  { const bx = -504.4, by0 = y0 + 0.05, L = 2.05, W2 = 1.45;
    B('wood', bx, by0 + 0.05, uz, W2 + 0.1, 0.08, 1.0);                       // headboard
    B('wood', bx, by0 + L / 2, uz, W2, L, 0.3);                               // frame
    B('sheet', bx, by0 + L / 2, uz + 0.3, W2 - 0.04, L - 0.06, 0.22);         // mattress
    B('plaid', bx, by0 + L / 2 + 0.35, uz + 0.52, W2 + 0.06, L - 0.75, 0.07, 0.03);   // rumpled duvet
    B('plaid', bx + 0.62, by0 + L / 2 + 0.3, uz + 0.25, 0.04, L - 0.85, 0.3);   // duvet overhang
    B('pillow', bx - 0.34, by0 + 0.32, uz + 0.52, 0.6, 0.38, 0.13, 0.08); B('pillow', bx + 0.34, by0 + 0.3, uz + 0.52, 0.6, 0.38, 0.12, -0.05);
    B('wood', -505.65, y0 + 0.35, uz, 0.5, 0.45, 0.55); B('trim', -505.65, y0 + 0.35, uz + 0.55, 0.52, 0.47, 0.02);   // nightstand
    B('lampshade', -505.7, y0 + 0.33, uz + 0.75, 0.28, 0.28, 0.24); B('steel', -505.7, y0 + 0.33, uz + 0.57, 0.04, 0.04, 0.18);   // lamp
    B('red', -505.5, y0 + 0.45, uz + 0.57, 0.14, 0.06, 0.05);   // alarm clock
    B('wood', BED.x1 - 0.32, y0 + 1.65, uz, 0.5, 1.2, 0.85); B('trim', BED.x1 - 0.32, y0 + 1.65, uz + 0.85, 0.52, 1.22, 0.02);   // dresser
    for (let i = 0; i < 3; i++) B('steel', BED.x1 - 0.575, y0 + 1.65, uz + 0.18 + i * 0.26, 0.02, 0.2, 0.02);
    B('jacket', BED.x1 - 0.3, y0 + 1.4, uz + 0.87, 0.36, 0.3, 0.08, 0.3);    // folded hoodie on the dresser
    B('jacket', -503.5, y0 + 2.6, uz + 0.01, 0.5, 0.35, 0.05, 0.6); B('denim', -503.0, y0 + 2.9, uz + 0.01, 0.35, 0.6, 0.04, -0.4);   // clothes on the floor
    B('red', -505.4, BED.y1 - 0.5, uz, 0.32, 0.22, 0.38);   // gym bag
    const p1 = new THREE.Mesh(new THREE.PlaneGeometry(0.6, 0.9), null); p1.userData.flatMap = X.poster1; p1.position.copy(V(BED.x1 - 0.06, y0 + 1.6, uz + 1.65)); p1.rotation.y = -Math.PI / 2; U.add(p1);
    B('carpetdark', -504.2, y0 + 2.55, uz + 0.004, 1.6, 0.9, 0.01); }

  // ---------- living room ----------
  const LV = { couchX: x0 + 0.5, cy: 297.95, tvX: kx - 0.45, ty: 297.95 };
  { // couch under the west window, facing east (brown corduroy), with a plaid throw
    const cx = LV.couchX, cy = LV.cy, L = 2.2;
    B('fabric', cx, cy, uz + 0.1, 0.9, L, 0.32); B('fabric', cx - 0.32, cy, uz + 0.42, 0.26, L, 0.48);               // seat base, back
    B('fabric', cx + 0.06, cy - L / 2 + 0.12, uz + 0.42, 0.78, 0.24, 0.26); B('fabric', cx + 0.06, cy + L / 2 - 0.12, uz + 0.42, 0.78, 0.24, 0.26);   // arms
    for (const d of [-0.52, 0, 0.52]) B('cushion', cx + 0.08, cy + d, uz + 0.42, 0.6, 0.5, 0.12);
    B('plaid', cx - 0.12, cy + 0.6, uz + 0.5, 0.5, 0.55, 0.06, 0.15); B('pillow', cx - 0.14, cy - 0.75, uz + 0.55, 0.14, 0.38, 0.34, 0.2);
    for (const [dx, dy] of [[-0.38, -1.0], [0.38, -1.0], [-0.38, 1.0], [0.38, 1.0]]) B('wood', cx + dx, cy + dy, uz, 0.06, 0.06, 0.1);
    // coffee table (pine) + clutter: pizza box, cans, controller, magazines, remote
    const tx = -503.6; B('wood', tx, cy, uz + 0.38, 0.6, 1.1, 0.05); for (const [dx, dy] of [[-0.25, -0.5], [0.25, -0.5], [-0.25, 0.5], [0.25, 0.5]]) B('wood', tx + dx, cy + dy, uz, 0.05, 0.05, 0.38);
    B('wood', tx, cy, uz + 0.1, 0.52, 1.0, 0.02);
    B('pizzabox', tx + 0.05, cy - 0.25, uz + 0.43, 0.42, 0.42, 0.05, 0.2); B('pizza', tx + 0.05, cy - 0.25, uz + 0.48, 0.38, 0.38, 0.005, 0.2);
    for (const [dx, dy] of [[0.2, 0.3], [-0.1, 0.42], [0.22, 0.12]]) { const c = new THREE.Mesh(new THREE.CylinderGeometry(0.033, 0.033, 0.12, 8), null); c.userData.flatMap = X.beer; c.position.copy(V(tx + dx, cy + dy, uz + 0.49)); U.add(c); }
    { const cn = new THREE.Mesh(new THREE.CylinderGeometry(0.033, 0.033, 0.12, 8), null); cn.userData.flatMap = X.beer; cn.rotation.z = Math.PI / 2; cn.position.copy(V(-502.9, cy - 0.9, uz + 0.035)); U.add(cn); }
    B('plastic', tx - 0.15, cy + 0.2, uz + 0.43, 0.15, 0.1, 0.03, 0.4); B('plastic', tx - 0.18, cy + 0.02, uz + 0.43, 0.05, 0.17, 0.02, -0.2);   // pad + remote
    B('magazine', tx - 0.12, cy - 0.38, uz + 0.43, 0.22, 0.29, 0.01, -0.3); B('magazine2', tx - 0.1, cy - 0.4, uz + 0.44, 0.22, 0.29, 0.01, 0.1);
    B('rug', tx + 0.2, cy, uz + 0.005, 2.6, 2.0, 0.012, 0, 1);
    // TV stand (black laminate) with a 27" CRT, PS2 + DVD player, DVD tower; facing west toward the couch
    const sx = LV.tvX; B('plastic', sx, LV.ty, uz, 0.5, 1.3, 0.5); B('plastic', sx, LV.ty, uz + 0.5, 0.52, 1.32, 0.02);
    B('tvbody', sx + 0.02, LV.ty, uz + 0.52, 0.5, 0.72, 0.56); B('tvbody', sx + 0.2, LV.ty, uz + 0.58, 0.3, 0.52, 0.42);   // CRT body + rear bulge
    B('dark', sx - 0.22, LV.ty, uz + 0.01, 0.04, 1.2, 0.48);   // open shelf back shadow
    B('ps2', sx - 0.06, LV.ty - 0.25, uz + 0.06, 0.3, 0.3, 0.08); B('tvbody', sx - 0.06, LV.ty + 0.25, uz + 0.06, 0.3, 0.42, 0.06);
    B('tvbody', sx - 0.06, LV.ty + 0.0, uz + 0.27, 0.32, 1.1, 0.02);
    const dv = new THREE.Mesh(new THREE.BoxGeometry(0.16, 1.1, 0.16), null); dv.userData.flatMap = X.dvds; dv.position.copy(V(sx - 0.02, LV.ty + 0.85, uz + 0.55)); U.add(dv);
    B('plastic', sx - 0.0, LV.ty - 0.48, uz + 0.52, 0.04, 0.04, 0.35); B('plastic', sx - 0.0, LV.ty - 0.52, uz + 0.86, 0.04, 0.2, 0.04, 0.6);   // rabbit-ear antenna
    const scr = new THREE.Mesh(new THREE.PlaneGeometry(0.58, 0.44), new THREE.MeshBasicMaterial({ map: X.tvscreen })); scr.position.copy(V(sx - 0.235, LV.ty, uz + 0.8)); scr.rotation.y = -Math.PI / 2; U.add(scr); LV.screen = scr;
    // armchair (olive) angled at the TV, floor lamp, bookshelf on the partition, plant by the window, framed print
    { const ax = -502.85, ay = 299.6; B('chair', ax, ay, uz + 0.1, 0.8, 0.8, 0.35, 0.6); B('chair', ax - 0.12, ay + 0.24, uz + 0.45, 0.62, 0.24, 0.5, 0.6);
      B('chair', ax - 0.28, ay - 0.18, uz + 0.42, 0.18, 0.62, 0.22, 0.6); B('chair', ax + 0.22, ay + 0.2, uz + 0.42, 0.18, 0.62, 0.22, 0.6); B('cushion', ax, ay - 0.04, uz + 0.45, 0.56, 0.56, 0.1, 0.6); }
    B('steel', x0 + 0.3, y1 - 0.3, uz, 0.25, 0.25, 0.03); B('steel', x0 + 0.3, y1 - 0.3, uz, 0.03, 0.03, 1.55); B('lampshade', x0 + 0.3, y1 - 0.3, uz + 1.5, 0.4, 0.4, 0.3);
    B('wood', -504.4, BED.y1 + 0.24, uz, 1.0, 0.3, 1.8); for (let i = 0; i < 4; i++) { B('dark', -504.4, BED.y1 + 0.27, uz + 0.1 + i * 0.44, 0.92, 0.26, 0.38); }
    for (let i = 0; i < 3; i++) { const bk = new THREE.Mesh(new THREE.PlaneGeometry(0.88, 0.33), null); bk.userData.flatMap = X.books; bk.position.copy(V(-504.4, BED.y1 + 0.415, uz + 0.29 + i * 0.44)); bk.rotation.y = Math.PI; U.add(bk); }
    B('plastic', -504.6, BED.y1 + 0.25, uz + 1.43, 0.2, 0.16, 0.24); B('red', -504.15, BED.y1 + 0.25, uz + 1.43, 0.1, 0.1, 0.18);   // boombox + trophy-ish
    B('pot', NX[1] - 0.25, y1 - 0.35, uz, 0.32, 0.32, 0.3); B('leaf', NX[1] - 0.25, y1 - 0.35, uz + 0.3, 0.5, 0.5, 0.55, 0.4); B('leaf', NX[1] - 0.25, y1 - 0.35, uz + 0.55, 0.36, 0.36, 0.45, 1.1);
    const pr = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 0.72), null); pr.userData.flatMap = X.poster2; pr.position.copy(V(-503.2, BED.y1 + 0.065, uz + 1.5)); U.add(pr);
    B('rad', x0 + 0.08, (BED.y1 + WY[1]) / 2, uz + 0.1, 0.1, 1.6, 0.4);   // baseboard heater under the window
  }

  // ---------- kitchen (raised platform): oak cabinets, almond appliances, white tile splash, dinette ----------
  { const P = plat;
    B('oakcab', x1 - 0.32, y0 + 2.4, P, 0.62, 3.4, 0.9, 0, 0.9); B('oakcab', x1 - 1.6, y0 + 0.32, P, 2.0, 0.62, 0.9, 0, 0.9);
    B('oakcab', x1 - 0.18, y0 + 2.4, P + 1.45, 0.34, 3.4, 0.72, 0, 0.9); B('oakcab', x1 - 1.8, y0 + 0.18, P + 1.45, 1.6, 0.34, 0.72, 0, 0.9);
    B('counter', x1 - 0.32, y0 + 2.4, P + 0.9, 0.66, 3.4, 0.04); B('counter', x1 - 1.6, y0 + 0.32, P + 0.9, 2.0, 0.66, 0.04);
    sq('splash', V(x1 - 0.005, y0 + 4.0, P + 0.94), V(x1 - 0.005, y0 + 0.65, P + 0.94), V(x1 - 0.005, y0 + 0.65, P + 1.45), V(x1 - 0.005, y0 + 4.0, P + 1.45), 14, 2);
    sq('splash', V(x1 - 0.6, y0 + 0.005, P + 0.94), V(x1 - 2.6, y0 + 0.005, P + 0.94), V(x1 - 2.6, y0 + 0.005, P + 1.45), V(x1 - 0.6, y0 + 0.005, P + 1.45), 8, 2);
    B('oakcab', kx + 0.5, y0 + 2.2, P, 0.6, 1.8, 0.9, 0, 0.9); B('counter', kx + 0.5, y0 + 2.2, P + 0.9, 0.75, 2.0, 0.04);   // peninsula
    B('almond', x1 - 0.38, y0 + 4.4, P, 0.75, 0.8, 1.75); (window.__LOOTQ ||= []).push({ kind: 'fridge', x: x1 - 0.38, y: y0 + 4.4, z: P, name: 'Fridge (almond, 1981)' }, { kind: 'cabinet', x: kx + 0.5, y: y0 + 2.2, z: P, name: 'Kitchen cabinets' }); B('steel', x1 - 0.765, y0 + 4.1, P + 0.9, 0.02, 0.03, 0.4); B('steel', x1 - 0.765, y0 + 4.1, P + 1.35, 0.02, 0.03, 0.3);   // fridge + handles
    B('dark', x1 - 0.762, y0 + 4.4, P + 1.28, 0.01, 0.76, 0.01);
    const mg = [[x1 - 0.765, y0 + 4.6, P + 1.5], [x1 - 0.765, y0 + 4.3, P + 1.42]]; for (const [mx, my, mz] of mg) B('red', mx, my, mz, 0.01, 0.07, 0.07);   // fridge magnets
    { const cal = new THREE.Mesh(new THREE.PlaneGeometry(0.25, 0.38), null); cal.userData.flatMap = X.calendar; cal.position.copy(V(x1 - 0.768, y0 + 4.55, P + 1.15)); cal.rotation.y = -Math.PI / 2; U.add(cal); }
    B('almond', x1 - 0.32, y0 + 1.25, P, 0.62, 0.76, 0.9); B('dark', x1 - 0.32, y0 + 1.25, P + 0.9, 0.6, 0.74, 0.012);   // stove + glass top
    for (const [dx, dy] of [[-0.14, -0.18], [0.14, -0.18], [-0.14, 0.18], [0.14, 0.18]]) B('steel', x1 - 0.32 + dx, y0 + 1.25 + dy, P + 0.912, 0.16, 0.16, 0.004);
    B('dark', x1 - 0.635, y0 + 1.25, P + 0.12, 0.01, 0.6, 0.4); B('almond', x1 - 0.3, y0 + 1.25, P + 1.62, 0.4, 0.76, 0.35); B('dark', x1 - 0.505, y0 + 1.2, P + 1.66, 0.01, 0.45, 0.25);   // oven door, OTR micro
    B('steel', x1 - 1.6, y0 + 0.3, P + 0.86, 0.6, 0.4, 0.05); B('dark', x1 - 1.6, y0 + 0.3, P + 0.82, 0.54, 0.34, 0.08); B('steel', x1 - 1.6, y0 + 0.08, P + 0.94, 0.03, 0.03, 0.3); B('steel', x1 - 1.6, y0 + 0.16, P + 1.22, 0.03, 0.18, 0.03);   // sink + faucet
    B('almond', x1 - 2.25, y0 + 0.31, P + 0.02, 0.6, 0.6, 0.86); B('dark', x1 - 2.25, y0 + 0.63, P + 0.8, 0.5, 0.01, 0.04);   // dishwasher
    B('steel', x1 - 0.35, y0 + 2.9, P + 0.94, 0.18, 0.28, 0.2); B('red', x1 - 0.35, y0 + 3.4, P + 0.94, 0.16, 0.16, 0.24);   // toaster, kettle
    B('steel', x1 - 2.6, y0 + 0.3, P + 0.94, 0.4, 0.3, 0.12); for (let i = 0; i < 4; i++) B('almond', x1 - 2.75 + i * 0.1, y0 + 0.3, P + 0.98, 0.01, 0.24, 0.2);   // dish rack + plates
    B('pot', kx + 0.5, y0 + 2.5, P + 0.94, 0.28, 0.28, 0.1); B('red', kx + 0.45, y0 + 2.5, P + 1.02, 0.08, 0.08, 0.08); B('leaf', kx + 0.56, y0 + 2.46, P + 1.02, 0.08, 0.08, 0.08);   // fruit bowl
    B('cereal', kx + 0.5, y0 + 1.6, P + 0.94, 0.08, 0.2, 0.3, 0.3);
    // dinette: round-ish oak table + two vinyl chairs
    const dx = x1 - 2.0, dy = BAL.y0 - 1.1; B('oakcab', dx, dy, P + 0.72, 0.85, 0.85, 0.04, 0, 0.3); B('steel', dx, dy, P, 0.08, 0.08, 0.72); B('steel', dx, dy, P, 0.5, 0.5, 0.02);
    for (const s of [-1, 1]) { const cx = dx + s * 0.62; B('chair', cx, dy, P + 0.42, 0.42, 0.42, 0.06); B('chair', cx + s * 0.2, dy, P + 0.48, 0.04, 0.4, 0.45); for (const [ox, oy] of [[-0.17, -0.17], [0.17, -0.17], [-0.17, 0.17], [0.17, 0.17]]) B('steel', cx + ox, dy + oy, P, 0.025, 0.025, 0.42); }
    B('magazine', dx + 0.1, dy - 0.1, P + 0.765, 0.22, 0.3, 0.01, 0.4); B('cereal', dx - 0.15, dy + 0.15, P + 0.76, 0.12, 0.12, 0.1);
    // railing along the platform edge (white spindles + oak cap), gap at the step near the entry
    for (let yy = y0 + 1.15; yy < BAL.y0 - 0.1; yy += 0.13) B('trim', kx + 0.03, yy, P, 0.03, 0.03, 0.9);
    B('oakcab', kx + 0.03, (y0 + 1.1 + BAL.y0) / 2, P + 0.9, 0.08, BAL.y0 - y0 - 1.1, 0.05, 0, 0.3);
    B('oak', kx - 0.2, y0 + 0.6, uz, 0.4, 0.9, 0.42, 0, 1.2);   // step
  }
  // ---------- light fixtures (geometry) ----------
  const LAMPS = [   // [x, y, z, r, g, b, radius, room]
    [(x0 + kx) / 2 + 0.5, 298.2, zc - 0.15, 1.0, 0.78, 0.52, 5.2, 'main'],      // living drum fixture
    [x0 + 0.3, y1 - 0.3, uz + 1.6, 1.0, 0.72, 0.42, 3.4, 'main'],               // floor lamp
    [-505.7, y0 + 0.33, uz + 0.9, 1.0, 0.70, 0.40, 3.2, 'bed'],                  // bedside lamp
    [-504.0, y0 + 1.8, zc - 0.12, 0.9, 0.72, 0.5, 3.6, 'bed'],                   // bedroom ceiling
    [x1 - 1.9, y0 + 2.2, zc - 0.1, 0.92, 0.92, 0.82, 4.2, 'main'],              // kitchen fluorescent box
    [-500.6, y0 + 1.2, zc - 0.1, 0.95, 0.76, 0.5, 2.6, 'main'],                  // entry ceiling
    [LV.tvX - 0.4, LV.ty, uz + 0.8, 0.25, 0.4, 0.65, 2.4, 'main'],               // CRT glow
  ];
  B('glow', (x0 + kx) / 2 + 0.5, 298.2, zc - 0.12, 0.42, 0.42, 0.1); B('glow', -504.0, y0 + 1.8, zc - 0.1, 0.34, 0.34, 0.08); B('glow', -500.6, y0 + 1.2, zc - 0.1, 0.3, 0.3, 0.08);
  B('glow', x1 - 1.9, y0 + 2.2, zc - 0.08, 0.6, 1.2, 0.07); B('trim', x1 - 1.9, y0 + 2.2, zc - 0.03, 0.66, 1.26, 0.03);
  // ---------- materials + bake ----------
  const TINT = { bedcarpet: [X.bedcarpet], carpet: [X.carpet], carpetdark: [X.carpet, 0x8a8a96], oak: [X.oakfloor], lino: [X.lino], conc: [X.counter, 0x9a968e], ceil: [X.popcorn], paint: [X.paint], sage: [X.sage], trim: [X.white, 0xf2eee4],
    curtain: [X.fabric, 0xb84a4a], steel: [X.steel], rugdark: [X.carpet, 0x4a4040], red: [X.white, 0xb02a24], jacket: [X.fabric, 0x4a5a3a], deck: [X.wood, 0x3a2a1a], wood: [X.wood], sheet: [X.sheet], plaid: [X.plaid], pillow: [X.sheet, 0xf4f0e6],
    lampshade: [X.sheet, 0xf2dcae], denim: [X.fabric, 0x4a5f88], fabric: [X.fabric], cushion: [X.fabric, 0xc0a080], pizzabox: [X.white, 0xd8c8a8], pizza: [X.pizza], plastic: [X.plastic], magazine: [X.poster1], magazine2: [X.poster2], rug: [X.rug],
    tvbody: [X.plastic, 0x9a9aa0], dark: [X.white, 0x18181a], ps2: [X.plastic, 0x404048], chair: [X.fabric, 0x7a8a4a], pot: [X.white, 0xb06a3a], leaf: [X.white, 0x3f7a35], rad: [X.white, 0xe8e4da], oakcab: [X.oakcab], counter: [X.counter], splash: [X.splash],
    almond: [X.almond], cereal: [X.white, 0xd8a028], glow: [X.white] };
  const lamps = LAMPS.map(([x, y, z, r, gg, b, rad, room]) => ({ p: V(x, y, z), c: new THREE.Color(r, gg, b), rad, room }));
  const wins = [{ p: V(x0 - 0.5, (WY[0] + WY[1]) / 2, uz + 1.45), n: new THREE.Vector3(1, 0, 0), c: new THREE.Color(0.62, 0.68, 0.78) }, { p: V((NX[0] + NX[1]) / 2, y1 + 0.5, uz + 1.45), n: new THREE.Vector3(0, 0, -1), c: new THREE.Color(0.62, 0.68, 0.78) },
    { p: V(kx + 1.25, BAL.y0 + 0.6, plat + 1.0), n: new THREE.Vector3(0, 0, -1), c: new THREE.Color(0.5, 0.55, 0.62) }];
  const roomOf = (x, y) => (inBed(x, y) ? 'bed' : 'main');
  const bake = (geo, glow) => { const P = geo.attributes.position, N = geo.attributes.normal, n = P.count, la = new Float32Array(n * 3), da = new Float32Array(n * 3), p = new THREE.Vector3(), nn = new THREE.Vector3(), d = new THREE.Vector3();
    for (let i = 0; i < n; i++) { p.fromBufferAttribute(P, i); nn.fromBufferAttribute(N, i); if (glow) { la.set([1.25, 1.15, 0.95], i * 3); continue; }
      const q = p.clone().addScaledVector(nn, 0.06), room = roomOf(q.x, -q.z); let r = 0.2, gg = 0.17, b = 0.14;   // warm ambient
      const ao = Math.min(1, 0.72 + (q.y - uz) * 0.22);   // floor-level AO-ish darkening
      for (const L of lamps) { if (L.room !== room) continue; d.subVectors(L.p, q); const dist = d.length(); if (dist > L.rad) continue; d.divideScalar(dist || 1); const f = Math.pow(1 - dist / L.rad, 1.6) * (0.35 + 0.65 * Math.max(0, nn.dot(d)));
        r += L.c.r * f * 1.25; gg += L.c.g * f * 1.25; b += L.c.b * f * 1.25; }
      la.set([r * ao, gg * ao, b * ao], i * 3);
      let dr = 0, dg = 0, db = 0; for (const W of wins) { d.subVectors(W.p, q); const dist = d.length(); if (dist > 8) continue; d.divideScalar(dist); const facing = Math.max(0, -d.dot(W.n)); if (facing <= 0) continue; if (roomOf(q.x, -q.z) === 'bed' && W !== wins[0]) continue;
        const f = Math.pow(1 - dist / 8, 1.3) * facing * (0.3 + 0.7 * Math.max(0, nn.dot(d))); dr += W.c.r * f; dg += W.c.g * f; db += W.c.b * f; }
      da.set([dr * 0.9, dg * 0.9, db * 0.9], i * 3); }
    geo.setAttribute('lamp', new THREE.BufferAttribute(la, 3)); geo.setAttribute('day', new THREE.BufferAttribute(da, 3)); return geo; };
  const DS = new Set(['ceil', 'paint', 'sage', 'curtain', 'plaid', 'leaf']);
  for (const k in G) { const geo = G[k].build(); if (!geo) continue; const [m, t] = TINT[k] || [X.white, 0xff00ff]; U.add(new THREE.Mesh(bake(geo, k === 'glow'), bakedMat(m, t ?? 0xffffff, DS.has(k) ? THREE.DoubleSide : THREE.FrontSide))); }
  U.traverse(o => { if (o.isMesh && !o.material && o.userData.flatMap) { const geo = o.geometry.clone(); geo.applyMatrix4(new THREE.Matrix4().compose(o.position, o.quaternion, o.scale)); o.position.set(0, 0, 0); o.rotation.set(0, 0, 0); o.geometry = bake(geo); o.material = bakedMat(o.userData.flatMap, 0xffffff, THREE.DoubleSide); } });
  // ---------- colliders (furniture) ----------
  const box = (x, y, sx, sy, zTop, kind = 'furniture') => col.addBox(x, y, sx, sy, 0, { zTop, kind });
  col.addSeg([BED.x1, y0], [BED.x1, BED.y1], { zTop: Infinity, kind: 'interior' }); col.addSeg([x0, BED.y1], [BED.door[0], BED.y1], { zTop: Infinity, kind: 'interior' }); col.addSeg([BED.door[1], BED.y1], [BED.x1, BED.y1], { zTop: Infinity, kind: 'interior' });
  box(-504.4, y0 + 1.07, 1.45, 2.05, uz + 0.55); box(-505.65, y0 + 0.35, 0.5, 0.45, uz + 0.6); box(BED.x1 - 0.32, y0 + 1.65, 0.5, 1.2, uz + 0.87);
  box(LV.couchX, LV.cy, 0.9, 2.2, uz + 0.5); box(-503.6, LV.cy, 0.6, 1.1, uz + 0.45); box(LV.tvX, LV.ty, 0.55, 1.35, uz + 1.1); box(-502.85, 299.6, 0.8, 0.8, uz + 0.5); box(-504.4, BED.y1 + 0.24, 1.0, 0.3, uz + 1.8);
  box(x1 - 0.38, y0 + 4.4, 0.75, 0.8, plat + 1.75); box(x1 - 2.0, BAL.y0 - 1.1, 0.85, 0.85, plat + 0.76);
  // ---------- live bits: TV picture, time-of-day window light ----------
  const scrC = X.tvscreen.userData.canvas, sg = scrC.getContext('2d'); let ft = 0, ch = 0;
  const shows = [(t) => { sg.fillStyle = '#2a6a2a'; sg.fillRect(0, 0, 64, 48); sg.fillStyle = '#ddd'; sg.fillRect(0, 30, 64, 2); sg.fillStyle = '#111'; sg.fillRect(20 + Math.sin(t) * 18, 22, 3, 6); sg.fillRect(40 + Math.cos(t * 1.3) * 14, 18, 3, 6); sg.fillStyle = '#fff'; sg.fillRect(2, 2, 22, 5); },
    (t) => { const gr = sg.createLinearGradient(0, 0, 0, 48); gr.addColorStop(0, '#203060'); gr.addColorStop(1, '#a05030'); sg.fillStyle = gr; sg.fillRect(0, 0, 64, 48); sg.fillStyle = '#e8d8b0'; sg.fillRect(24 + Math.sin(t * 2) * 3, 16, 14, 22); sg.fillStyle = '#ffd'; sg.fillRect(4, 40, 40, 4); },
    () => { for (let i = 0; i < 160; i++) { const v = (Math.random() * 255) | 0; sg.fillStyle = `rgb(${v},${v},${v})`; sg.fillRect((Math.random() * 64) | 0, (Math.random() * 48) | 0, 4, 2); } }];
  return {
    bed: { x: -504.4, y: y0 + 1.2, z: uz }, LAMPS: lamps,
    update(dt, t, dayK) { UDAY.value = dayK; ft += dt; if (ft > 0.12) { ft = 0; if (Math.random() < 0.004) ch = (ch + 1) % shows.length; shows[ch](t); sg.fillStyle = 'rgba(0,0,0,0.25)'; for (let y = 0; y < 48; y += 2) sg.fillRect(0, y, 64, 1); X.tvscreen.needsUpdate = true; } },
  };
}
