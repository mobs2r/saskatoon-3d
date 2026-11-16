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
// rear glass door: straight through the lobby from the front doors, in the rear notch of the footprint (to the back lot / alley)
const REAR = { x0: -462.6, x1: -459.2, y: 284.0 };
const UNIT = { x0: -506.0, x1: -495.0, y0: 292.6, y1: 300.4, balY1: 300.5 };   // NW corner of the west wing, 5th floor

function canvasTex(w, h, draw, repeat = true) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'); draw(g, w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.NoColorSpace; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter;
  t.anisotropy = 8; if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping; return t;
}
const TX = {};
function makeTextures() {
  const noise = (g, w, h, n, a) => { for (let i = 0; i < n; i++) { g.fillStyle = `rgba(${Math.random() < 0.5 ? '0,0,0' : '255,255,255'},${a})`; g.fillRect(Math.random() * w, Math.random() * h, 2, 1); } };
  // grey ledgestone: thin stacked slabs of mixed greys with dark mortarless gaps (1.2 m tile)
  TX.ledge = canvasTex(256, 256, (g, w) => { g.fillStyle = '#2a2a2a'; g.fillRect(0, 0, w, w); let y = 0; while (y < w) { const h = 6 + Math.random() * 14 | 0; let x = -Math.random() * 40;
      while (x < w) { const L = 24 + Math.random() * 70, v = 92 + Math.random() * 70 | 0, t = Math.random() < 0.25 ? 10 : 0; g.fillStyle = `rgb(${v + t},${v + t / 2},${v - 4})`; g.fillRect(x + 1, y + 1, L - 2, h - 2);
        g.fillStyle = 'rgba(255,255,255,0.18)'; g.fillRect(x + 1, y + 1, L - 2, 1); g.fillStyle = 'rgba(0,0,0,0.25)'; g.fillRect(x + 1, y + h - 2, L - 2, 1); x += L; } y += h; } noise(g, w, w, 2500, 0.08); });
  // grey wood-look plank tile (photo), 60x30 cm, brushed grain
  TX.tile = canvasTex(256, 256, (g, w) => { g.fillStyle = '#b9b8b3'; g.fillRect(0, 0, w, w); for (let r = 0; r < 4; r++) { const off = (r % 2) * 128; for (let c = -1; c < 2; c++) { const v = 176 + Math.random() * 14 | 0; g.fillStyle = `rgb(${v},${v - 1},${v - 5})`; g.fillRect(off + c * 256 + 1, r * 64 + 1, 254, 62); } } for (let i = 0; i < 900; i++) { g.fillStyle = `rgba(120,118,112,${Math.random() * 0.12})`; g.fillRect(Math.random() * w, Math.random() * w, 20 + Math.random() * 60, 1); } g.fillStyle = 'rgba(110,108,104,0.5)'; for (let r = 0; r <= 4; r++) g.fillRect(0, r * 64, w, 1); });
  // 2x2 ft acoustic ceiling tile with T-bar edge
  TX.ceil = canvasTex(128, 128, (g, w) => { g.fillStyle = '#f4f4f1'; g.fillRect(0, 0, w, w); noise(g, w, w, 900, 0.04); g.fillStyle = '#a9a9a5'; g.fillRect(0, 0, w, 3); g.fillRect(0, 0, 3, w); });
  // small square glass/stone mosaic, grey with lighter flecks (photo: feature wall)
  TX.mosaic = canvasTex(128, 128, (g, w) => { g.fillStyle = '#6e6e70'; g.fillRect(0, 0, w, w); for (let y = 0; y < w; y += 4) for (let x = 0; x < w; x += 4) { const v = 120 + Math.random() * 70 | 0; g.fillStyle = `rgb(${v},${v},${v + 3})`; g.fillRect(x, y, 3, 3); } });
  // bank of steel postal boxes: 4 x 8 doors with nameplate + lock (photo)
  TX.mail = canvasTex(256, 256, (g, w) => { g.fillStyle = '#8f9397'; g.fillRect(0, 0, w, w); for (let y = 0; y < 8; y++) for (let x = 0; x < 4; x++) { const X = 4 + x * 62, Y = 4 + y * 31; const v = 200 + Math.random() * 20 | 0; g.fillStyle = `rgb(${v},${v + 2},${v + 5})`; g.fillRect(X, Y, 58, 27); g.fillStyle = 'rgba(255,255,255,0.35)'; g.fillRect(X, Y, 58, 2); g.fillStyle = '#e9e9e2'; g.fillRect(X + 6, Y + 7, 22, 8); g.fillStyle = '#444'; g.beginPath(); g.arc(X + 46, Y + 13, 3, 0, 7); g.fill(); } }, false);
  TX.steel = canvasTex(128, 128, (g, w) => { g.fillStyle = '#b2b6b9'; g.fillRect(0, 0, w, w); for (let y = 0; y < w; y++) { g.fillStyle = `rgba(255,255,255,${Math.random() * 0.14})`; g.fillRect(0, y, w, 1); g.fillStyle = `rgba(0,0,0,${Math.random() * 0.06})`; g.fillRect(0, y, w, 1); } });
  // stainless elevator: frame + two leaves with 'G.' plates (photo)
  TX.elev = canvasTex(256, 384, (g, w, h) => { g.fillStyle = '#9ea2a5'; g.fillRect(0, 0, w, h); const leaf = (x0) => { for (let y = 0; y < h - 24; y++) { const v = 170 + Math.sin(y * 0.05) * 18 + Math.random() * 10 | 0; g.fillStyle = `rgb(${v},${v + 3},${v + 6})`; g.fillRect(x0, 24 + y, 108, 1); } }; leaf(18); leaf(130); g.fillStyle = '#5a5e61'; g.fillRect(126, 24, 4, h); g.fillStyle = '#ececec'; g.fillRect(84, 180, 30, 30); g.fillRect(142, 180, 30, 30); g.fillStyle = '#111'; g.font = 'bold 22px Questrial'; g.fillText('G.', 87, 203); g.fillText('G', 147, 203); }, false);

  TX.vinyl = canvasTex(256, 256, (g, w) => { g.fillStyle = '#8a8580'; g.fillRect(0, 0, w, w); for (let y = 0; y < 8; y++) { const off = (y * 97) % 256; for (let x = -1; x < 2; x++) { const v = 128 + Math.random() * 30 | 0; g.fillStyle = `rgb(${v},${v - 4},${v - 8})`; g.fillRect(off + x * 256 * 0.7, y * 32, 256 * 0.7 - 2, 30); } for (let i = 0; i < 40; i++) { g.fillStyle = 'rgba(90,85,80,0.12)'; g.fillRect(Math.random() * w, y * 32 + Math.random() * 30, 40 + Math.random() * 60, 1); } } });
  TX.white = canvasTex(32, 32, (g, w) => { g.fillStyle = '#ecebe7'; g.fillRect(0, 0, w, w); for (let i = 0; i < 80; i++) { g.fillStyle = 'rgba(0,0,0,0.025)'; g.fillRect(Math.random() * w, Math.random() * w, 2, 2); } });
  TX.wood = canvasTex(64, 64, (g, w) => { g.fillStyle = '#c9b48f'; g.fillRect(0, 0, w, w); for (let y = 0; y < w; y++) { g.fillStyle = `rgba(120,90,50,${Math.random() * 0.2})`; g.fillRect(0, y, w, 1); } });
  // 1978 precast look (river-side photo): beige concrete piers + slab bands, recessed dark balconies with picket railings, aluminium windows
  // facade sheet: 4 bay variants side by side (photos: recessed balconies with different contents/blinds; one punched-window bay with an AC sleeve)
  // Apr 2009 Street View: tan/beige brick, brown-stained wood fascia bands at each balcony slab, dark picket railings
  const brick = (g, x0, y0, w, h, rnd) => { g.fillStyle = '#b9a685'; g.fillRect(x0, y0, w, h);
    for (let y = y0; y < y0 + h; y += 4) { const off = ((y - y0) / 4) % 2 ? 4 : 0; for (let x = x0 - off; x < x0 + w; x += 9) { const v = rnd() * 22 - 11; g.fillStyle = `rgb(${206 + v | 0},${186 + v | 0},${148 + v | 0})`; g.fillRect(Math.max(x0, x), y, Math.min(8, x0 + w - x), 3); } } };
  const fascia = (g, x0, y0, w, h, rnd) => { g.fillStyle = '#5e3f26'; g.fillRect(x0, y0, w, h); for (let i = 0; i < 40; i++) { g.fillStyle = `rgba(${rnd() < 0.5 ? '30,18,8' : '140,100,60'},0.25)`; g.fillRect(x0 + rnd() * w, y0 + rnd() * h, 10 + rnd() * 40, 1); } };
  const bay = (g, X, kind, rnd) => {
    const W = 256, h = 128;
    g.fillStyle = '#4a4744'; g.fillRect(X, 0, W, h);
    if (kind === 'wall') {   // solid precast panel with punched window + through-wall AC (end walls / photo 1)
      brick(g, X, 0, W, h, rnd);
      g.fillStyle = '#7f8e99'; g.fillRect(X + 70, 22, 110, 62); g.fillStyle = '#d8dde0'; g.fillRect(X + 124, 22, 3, 62); g.strokeStyle = '#9d988e'; g.lineWidth = 3; g.strokeRect(X + 70, 22, 110, 62);
      g.fillStyle = rnd() < 0.5 ? '#e9e6dc' : '#cfc9b8'; g.fillRect(X + 72, 24, 106, 18 + rnd() * 30);   // blinds
      g.fillStyle = '#d6d4cc'; g.fillRect(X + 196, 86, 34, 20); g.fillStyle = '#888'; for (let i = 0; i < 5; i++) g.fillRect(X + 198, 88 + i * 3, 30, 1);
    } else {
      g.fillStyle = kind === 'b' ? '#5e5a55' : '#6d6a66'; g.fillRect(X + 48, 10, W - 48, h - 30);
      g.fillStyle = '#8a9aa6'; g.fillRect(X + 70, 26, 64, 58); g.fillRect(X + 160, 22, 40, 84);
      const bl = rnd(); if (bl < 0.6) { g.fillStyle = ['#ece8de', '#d9cdb5', '#b9a98a', '#f2f2f0'][rnd() * 4 | 0]; g.fillRect(X + 72, 28, 60, 10 + rnd() * 44); }
      if (rnd() < 0.5) { g.fillStyle = ['#7a2e24', '#2e4a6a', '#5b6b2e', '#c9b07a'][rnd() * 4 | 0]; g.fillRect(X + 162, 24, 36, 70 + rnd() * 10); }   // curtain
      g.fillStyle = '#cfd6da'; g.fillRect(X + 70, 26, 64, 3); g.fillRect(X + 101, 26, 3, 58); g.fillRect(X + 160, 22, 40, 3); g.fillRect(X + 178, 22, 3, 84);
      g.strokeStyle = '#b9b4ab'; g.lineWidth = 3; g.strokeRect(X + 70, 26, 64, 58); g.strokeRect(X + 160, 22, 40, 84);
      // balcony clutter: chairs, plants, bbq, bike, storage tote
      for (let k = 0; k < 3; k++) { const t = rnd(), x = X + 60 + rnd() * 170; if (t < 0.25) { g.fillStyle = ['#2b6e3a', '#3c7a2a'][rnd() * 2 | 0]; g.beginPath(); g.arc(x, h - 34, 8, 0, 7); g.fill(); g.fillStyle = '#8a4a2a'; g.fillRect(x - 5, h - 30, 10, 10); }
        else if (t < 0.5) { g.fillStyle = ['#d23a2a', '#e8e8e8', '#2a2a2a', '#3a6ad2'][rnd() * 4 | 0]; g.fillRect(x, h - 44, 12, 4); g.fillRect(x, h - 40, 3, 20); g.fillRect(x + 9, h - 40, 3, 20); g.fillRect(x, h - 56, 3, 14); }
        else if (t < 0.62) { g.fillStyle = '#333'; g.fillRect(x, h - 46, 22, 14); g.fillRect(x + 4, h - 32, 2, 12); g.fillRect(x + 16, h - 32, 2, 12); }
        else if (t < 0.72) { g.strokeStyle = '#222'; g.lineWidth = 2; g.beginPath(); g.arc(x, h - 28, 8, 0, 7); g.arc(x + 26, h - 28, 8, 0, 7); g.stroke(); } }
      brick(g, X, 0, 44, h, rnd);
      g.fillStyle = '#d6d4cc'; g.fillRect(X + 140, 86, 18, 12);   // through-wall AC beside the door
      g.fillStyle = '#2a2826'; g.fillRect(X + 44, h - 58, W - 44, 3); for (let x = X + 48; x < X + W; x += 6) g.fillRect(x, h - 56, 2, 38);
    }
    if (kind === 'wall') { g.fillStyle = 'rgba(120,100,70,0.5)'; g.fillRect(X, h - 18, W, 2); } else fascia(g, X, h - 18, W, 18, rnd);
    for (let i = 0; i < 400; i++) { g.fillStyle = `rgba(${rnd() < 0.5 ? '0,0,0' : '255,255,255'},0.05)`; g.fillRect(X + rnd() * W, rnd() * h, 2, 2); }
    g.fillStyle = 'rgba(60,50,40,0.10)'; for (let i = 0; i < 6; i++) g.fillRect(X + rnd() * W, h - 18, 2 + rnd() * 3, 18 + rnd() * 30);   // rust/drip streaks under slab edges
  };
  let seed = 7; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  TX.facade = canvasTex(1024, 128, (g) => { bay(g, 0, 'a', rnd); bay(g, 256, 'b', rnd); bay(g, 512, 'a', rnd); bay(g, 768, 'b', rnd); });
  TX.facade2 = canvasTex(1024, 128, (g) => { bay(g, 0, 'b', rnd); bay(g, 256, 'a', rnd); bay(g, 512, 'wall', rnd); bay(g, 768, 'a', rnd); });
  TX.facadeEnd = canvasTex(1024, 128, (g) => { for (let k = 0; k < 4; k++) bay(g, k * 256, 'wall', rnd); });
  TX.brick = canvasTex(128, 128, (g, w) => brick(g, 0, 0, w, w, rnd));
  TX.fascia = canvasTex(128, 32, (g, w, h) => fascia(g, 0, 0, w, h, rnd));
  TX.conc = canvasTex(64, 64, (g, w) => { g.fillStyle = '#d8d6d0'; g.fillRect(0, 0, w, w); for (let i = 0; i < 300; i++) { g.fillStyle = `rgba(0,0,0,${Math.random() * 0.06})`; g.fillRect(Math.random() * w, Math.random() * w, 2, 2); } });
  TX.sign = canvasTex(512, 32, (g, w, h) => { g.fillStyle = '#232426'; g.fillRect(0, 0, w, h); g.fillStyle = '#eef0f2'; g.font = '22px Questrial'; g.textBaseline = 'middle'; g.fillText('penthouse apartments', 150, 17);
    g.fillStyle = '#2f6fc0'; g.fillRect(14, 7, 18, 18); g.fillStyle = '#fff'; g.fillRect(18, 11, 10, 3); g.fillRect(18, 16, 10, 3); g.fillRect(18, 21, 10, 2); g.font = '13px Questrial'; g.fillStyle = '#9fb8d8'; g.fillText('BOREDWALK', 38, 17); }, false);   // parody landlord mark (plank stack) + wordmark
  TX.plate10 = canvasTex(128, 32, (g, w, h) => { g.fillStyle = '#1c1c1e'; g.fillRect(0, 0, w, h); g.fillStyle = '#d8dadc'; g.font = '18px Questrial'; g.textBaseline = 'middle'; g.fillText('10th St. E', 22, 17); }, false);
  TX.rear = canvasTex(1024, 128, (g, w, h) => { g.fillStyle = '#b8a07a'; g.fillRect(0, 0, w, h);
    for (let y = 0; y < h; y += 16) for (let x = 0; x < w; x += 16) { const v = ((x * 7 + y * 13) % 9) * 3; g.fillStyle = `rgb(${190 + v},${166 + v},${128 + v})`; g.fillRect(x + 1, y + 1, 14, 14); }
    for (let b = 0; b < 4; b++) { const x0 = b * 256 + 18, ww = 220; g.fillStyle = '#2a2c30'; g.fillRect(x0, 34, ww, 42); g.fillStyle = '#8a8e90'; g.fillRect(x0 - 2, 32, ww + 4, 3); g.fillRect(x0 - 2, 76, ww + 4, 4);
      for (let k = 0; k < 5; k++) { const px = x0 + k * 44; if ((b * 5 + k) % 4 === 1) { g.fillStyle = '#e8b868'; g.fillRect(px + 2, 36, 40, 38); } else { g.fillStyle = '#3a4048'; g.fillRect(px + 2, 36, 40, 38); g.fillStyle = 'rgba(200,210,220,0.18)'; g.fillRect(px + 4, 38, 14, 34); } g.fillStyle = '#9a9ea0'; g.fillRect(px, 34, 3, 42); } } });
  TX.stops = canvasTex(64, 16, (g, w, h) => { for (let i = 0; i < 8; i++) { g.fillStyle = i % 2 ? '#d8b020' : '#1a1a1a'; g.fillRect(i * 8, 0, 8, h); } });
  TX.block = canvasTex(128, 128, (g, w) => { g.fillStyle = '#6a6c6c'; g.fillRect(0, 0, w, w); for (let r = 0; r < 4; r++) for (let c = 0; c < 2; c++) { const v = 128 + ((r * 7 + c * 13) % 5) * 6; g.fillStyle = `rgb(${v},${v + 1},${v + 1})`; g.fillRect(c * 64 + 1, r * 32 + 1, 62, 30); for (let k = 0; k < 40; k++) { g.fillStyle = `rgba(0,0,0,${0.05 + (k % 3) * 0.03})`; g.fillRect(c * 64 + 2 + (k * 29) % 60, r * 32 + 2 + (k * 17) % 28, 2, 2); } } });   // grey stacked-bond concrete block
  TX.skirt = canvasTex(64, 64, (g, w) => { for (let i = 0; i < 8; i++) { g.fillStyle = i % 2 ? '#8e9294' : '#a8acae'; g.fillRect(i * 8, 0, 8, w); g.fillStyle = '#6e7274'; g.fillRect(i * 8, 0, 1, w); } });   // grey vertical-rib privacy skirt
  TX.bluesign = canvasTex(256, 96, (g, w, h) => { g.fillStyle = '#1f4f9a'; g.fillRect(0, 0, w, h); g.strokeStyle = '#e8eef8'; g.lineWidth = 3; g.strokeRect(5, 5, w - 10, h - 10); g.fillStyle = '#fff'; g.textAlign = 'center';
    g.font = 'bold 26px Questrial'; g.fillText('PENTHOUSE', w / 2, 40); g.font = '17px Questrial'; g.fillText('APARTMENTS · 212', w / 2, 70); }, false);
  TX.plaque = canvasTex(128, 48, (g, w, h) => { g.fillStyle = '#2a2a2a'; g.fillRect(0, 0, w, h); g.fillStyle = '#e8e2d0'; g.textAlign = 'center'; g.font = 'bold 18px Questrial'; g.fillText('212', w / 2, 20); g.font = '13px Questrial'; g.fillText('10th St E', w / 2, 38); }, false);
  TX.lot = canvasTex(64, 64, (g, w) => { g.fillStyle = '#2a5aa8'; g.fillRect(0, 0, w, w); g.fillStyle = '#fff'; g.fillRect(6, 6, w - 12, 4); g.font = 'bold 30px Questrial'; g.textAlign = 'center'; g.fillText('P', w / 2, 46); }, false);
  TX.buzz = canvasTex(32, 64, (g, w, h) => { g.fillStyle = '#9ea2a5'; g.fillRect(0, 0, w, h); g.fillStyle = '#1b2a1f'; g.fillRect(5, 6, 22, 10); g.fillStyle = '#5f6;'; g.fillStyle = '#6c6'; g.fillRect(7, 8, 10, 3); g.fillStyle = '#333'; for (let y = 0; y < 4; y++) for (let x = 0; x < 3; x++) g.fillRect(6 + x * 7, 22 + y * 8, 5, 5); g.fillStyle = '#222'; for (let i = 0; i < 4; i++) g.fillRect(8, 56 + (i % 2), 16, 1); }, false);
}

// unlit interior material (lobby is lit by its pot lights, not the sun): texture * tint, fog
const UFL = { value: new THREE.Vector2(0, 0) };
function unlit(opts = {}) {
  return new THREE.ShaderMaterial({ uniforms: { map: { value: opts.map }, tint: { value: new THREE.Color(opts.tint ?? 0xffffff) }, uFl: UFL, uFogCol: PSX.uniforms.uFogCol, uFog: PSX.uniforms.uFog },
    side: opts.side ?? THREE.DoubleSide,
    vertexShader: 'varying vec2 vUv; varying float vD; varying float vH; void main(){ vUv = uv; vec4 w = modelMatrix * vec4(position,1.0); vH = w.y; vec4 mv = viewMatrix * w; vD = length(mv.xyz); gl_Position = projectionMatrix * mv; }',
    fragmentShader: 'uniform sampler2D map; uniform vec3 tint; uniform vec2 uFl; uniform vec3 uFogCol; uniform vec2 uFog; varying vec2 vUv; varying float vD; varying float vH; void main(){ vec3 c = texture2D(map, vUv).rgb * tint; float h = clamp((vH - uFl.x) / 2.6, 0.0, 1.0); c *= 0.66 + 0.34 * smoothstep(0.0, 0.9, h); gl_FragColor = vec4(mix(c, uFogCol, smoothstep(uFog.x, uFog.y, vD)), 1.0); }' });
}
// frosted glass: translucent haze, frost creeping in from edges/corners
export function frostGlass(tint = 0xdfe8ee, opacity = 0.42, edgeAmt = 1) {
  return new THREE.ShaderMaterial({
    uniforms: { uTint: { value: new THREE.Color(tint) }, uOp: { value: opacity }, uEdge: { value: edgeAmt }, uFogCol: PSX.uniforms.uFogCol, uFog: PSX.uniforms.uFog },
    transparent: true, depthWrite: false, side: THREE.DoubleSide,
    vertexShader: 'varying vec2 vUv; varying float vD; void main(){ vUv = uv; vec4 mv = modelViewMatrix * vec4(position,1.0); vD = length(mv.xyz); gl_Position = projectionMatrix * mv; }',
    fragmentShader: `uniform vec3 uTint; uniform float uOp; uniform float uEdge; uniform vec3 uFogCol; uniform vec2 uFog; varying vec2 vUv; varying float vD;
      float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
      float n(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.0-2.0*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x), mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x), f.y); }
      void main(){ vec2 e = min(vUv, 1.0 - vUv); float edge = (1.0 - smoothstep(0.0, 0.12, min(e.x, e.y) + (n(vUv * 18.0) - 0.5) * 0.12)) * uEdge;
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
  const litL = [];
  const fl = gmin + 0.15;            // ground-floor slab
  const shell = new THREE.Group(), walls = new Geo(), walls2 = new Geo(), walls3 = new Geo(), wallsS = new Geo(), roof = new Geo(true), par = new Geo();
  let carSeg = null, api_cars = [];
  // walls: facade cell 13 (concrete grid) everywhere, with the lobby opening (0..3.1 m) on the entrance segment
  for (let i = 0; i < ring.length; i++) {
    const p = ring[i], q = ring[(i + 1) % ring.length], L = Math.hypot(q[0] - p[0], q[1] - p[1]); if (L < 0.2) continue;
    const isEnt = Math.abs(p[1] - ENT.y) < 0.6 && Math.abs(q[1] - ENT.y) < 0.6 && Math.abs(p[0] - q[0]) > 6;
    const isRear = Math.abs(p[1] - REAR.y) < 0.6 && Math.abs(q[1] - REAR.y) < 0.6 && Math.abs(p[0] - q[0]) > 5;
    const pip = (x, y) => { let c = false; for (let a2 = 0, b2 = ring.length - 1; a2 < ring.length; b2 = a2++) { const [xa, ya] = ring[a2], [xb, yb] = ring[b2]; if ((ya > y) !== (yb > y) && x < (xb - xa) * (y - ya) / (yb - ya) + xa) c = !c; } return c; };
    const mxs = (p[0] + q[0]) / 2, mys = (p[1] + q[1]) / 2, nxs = (q[1] - p[1]) / L, nys = -(q[0] - p[0]) / L, outS = pip(mxs + nxs * 0.4, mys + nys * 0.4) ? -nys : nys;
    const southAny = outS < -0.7 && L > 5, south = southAny && Math.max(p[0], q[0]) < -460;   // west block alley side: tan tile + ribbon windows; east wing keeps the balcony facade   // alley side: tan square-tile cladding with ribbon windows (rear ref)
    const quad = (a, c, z0, z1) => { const la = Math.hypot(c[0] - a[0], c[1] - a[1]); const nb = Math.max(1, Math.round(la / 6.5)), G = la < 13 ? walls3 : walls;
      for (let f = -1; f <= FLOORS; f++) {   // one band per storey so rows differ (sheet alternates, bay offset shifts)
        const za = Math.max(z0, gmin + f * STOREY), zb = Math.min(z1, gmin + (f + 1) * STOREY); if (zb <= za + 0.01) continue;
        const gg = south ? wallsS : la < 13 ? walls3 : (f + i) % 2 ? walls : walls2, off = ((f * 3 + i * 5) & 3) / 4, u1 = off + nb / 4, va = (za - gmin) / STOREY, vb = (zb - gmin) / STOREY;
        gg.quad(V(a[0], a[1], za), V(c[0], c[1], za), V(c[0], c[1], zb), V(a[0], a[1], zb), [off, va, u1, va, u1, vb, off, vb]);
      } };
    if (isRear) { const dir = Math.sign(q[0] - p[0]), A1 = [dir > 0 ? REAR.x0 : REAR.x1, p[1]], B1 = [dir > 0 ? REAR.x1 : REAR.x0, p[1]]; quad(p, A1, base, top); quad(A1, B1, fl + 2.7, top); quad(A1, B1, base, fl); quad(B1, q, base, top); continue; }
    if (southAny && Math.min(p[0], q[0]) > -458.5 && L > 20) { quad(p, q, fl + 2.75, top); carSeg = [p, q]; continue; }   // east wing alley side: open carport bays at grade (2013 rear ref + satellite)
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
  par.box(-461.0, top + 3.65, -291.5, 7.8, 0.15, 8.9, 0, undefined, 0.5);
  shell.add(new THREE.Mesh(par.build(), psxMaterial({ map: TX.conc })));
  // stair/elevator tower over the entrance in beige brick, dark glazed band near the top (2009 Street View)
  { const tw = new Geo(), gl = new Geo(); const t0 = fl + 3.45; tw.box(-461.0, (t0 + top + 3.6) / 2, -293.2, 8.2, top + 3.6 - t0, 6.6, 0, undefined, 0.35);
    gl.box(-461.0, top + 1.9, -293.2, 8.4, 1.1, 6.8, 0, undefined, 0.5);
    shell.add(new THREE.Mesh(tw.build(), psxMaterial({ map: TX.block, frost: true })), new THREE.Mesh(gl.build(), psxMaterial({ tint: 0x1c2228 }))); }
  { const ws = wallsS.build(); if (ws) shell.add(new THREE.Mesh(ws, psxMaterial({ map: TX.rear, frost: true }))); }
  shell.add(new THREE.Mesh(walls2.build(), psxMaterial({ map: TX.facade2, frost: true })), new THREE.Mesh(walls3.build(), psxMaterial({ map: TX.facadeEnd, frost: true })));
  shell.add(new THREE.Mesh(walls.build(), psxMaterial({ map: TX.facade, frost: true })), new THREE.Mesh(roof.build(), psxMaterial({ map: T.roofs, cell: true, atlas: [2, 2], side: THREE.DoubleSide })));
  // balconies: slab + railing every floor on the long north/south walls (exterior detail, reads as the real slab block)
  const bal = new Geo(), rail = new Geo(), railT = new Geo(), dk2 = new Geo();
  for (let f = 1; f < FLOORS; f++) for (const [x0, x1, y, s] of [[-503, -467, 303.6, 1], [-454, -406, 295.9, 1], [-454, -406, 274.6, -1]]) {
    for (let x = x0; x < x1; x += 6.5) { const z = gmin + f * STOREY; bal.box(x + 2.6, z - 0.08, -(y + s * 0.7), 5.2, 0.16, 1.4);
      if (s > 0) { rail.box(x + 2.6, z + 1.0, -(y + s * 1.38), 5.2, 0.05, 0.05); for (let k = 0; k < 6; k++) rail.box(x + 0.2 + k * 1.0, z + 0.5, -(y + s * 1.38), 0.04, 1.0, 0.04); }
      else { railT.box(x + 2.6, z + 1.02, -(y + s * 1.38), 5.2, 0.06, 0.07); railT.box(x + 2.6, z + 0.1, -(y + s * 1.38), 5.2, 0.05, 0.05); for (let k = 0; k <= 40; k++) railT.box(x + 0.0 + k * 0.13, z + 0.56, -(y + s * 1.38), 0.025, 0.9, 0.025);   // tan vertical-picket railing (2013 rear ref)
        for (const sx of [0, 5.2]) railT.box(x + sx, z + 0.5, -(y + s * 0.7), 0.05, 1.0, 1.4);
        dk2.box(x + 2.6, z + 1.3, -(y + s * 0.03), 4.6, 2.5, 0.06); } }   // charcoal/brown siding at the back of each rear balcony
  }
  shell.add(new THREE.Mesh(bal.build(), psxMaterial({ map: TX.fascia })), new THREE.Mesh(rail.build(), psxMaterial({ tint: 0x262422 })), new THREE.Mesh(railT.build(), psxMaterial({ map: TX.steel, tint: 0xc8b48a })), new THREE.Mesh(dk2.build(), psxMaterial({ map: TX.skirt, tint: 0x4a4038 })));
  // night: ~13% of the balcony bays have warm lit windows (seeded per bay), two balcony lanterns, a faint moon fill on the facade
  const lit = new THREE.Group(); { let sd3 = 97; const r3 = () => (sd3 = (sd3 * 16807) % 2147483647) / 2147483647;
    const wm = [0xffc070, 0xffd9a0, 0xf2b060].map(c => new THREE.MeshBasicMaterial({ color: c, fog: true }));
    for (let f = 0; f < FLOORS; f++) for (const [x0, x1, y, s] of [[-503, -467, 303.9, 1], [-454, -406, 295.5, 1], [-492, -460, 274.85, -1], [-454, -406, 274.6, -1]]) for (let x = x0; x < x1; x += 6.5) {
      if (s < 0 && f === 0) continue; if (r3() > 0.13) continue; const w = new THREE.Mesh(new THREE.PlaneGeometry(2.3, 1.45), wm[Math.floor(r3() * 3)]); w.position.copy(V(x + 2.6 + (r3() - 0.5) * 1.2, y + s * 0.03, gmin + f * STOREY + 1.35)); if (s > 0) w.rotation.y = Math.PI; lit.add(w); }
    for (const [x, y, z] of [[-484.4, 305.2, gmin + 2 * STOREY + 1.9], [-428.4, 296.8, gmin + 3 * STOREY + 1.9]]) { const ln = new THREE.Mesh(new THREE.SphereGeometry(0.16, 8, 6), new THREE.MeshBasicMaterial({ color: 0xffd08a })); ln.position.copy(V(x, y, z)); lit.add(ln);
      litL.push({ pos: V(x, y + 0.6, z - 0.2), col: new THREE.Color(1.0, 0.7, 0.38), r: 6 }); }
    litL.push({ pos: V(-458, 318, gmin + 9), col: new THREE.Color(0.32, 0.36, 0.5), r: 34 }); }
  lit.children.forEach(m => m.frustumCulled = false); lit.visible = false; scene.add(lit);
  shell.children.forEach(m => m.frustumCulled = false); scene.add(shell);
  // ---------- rear lot (satellite: open asphalt from the lane to the building; stall lines in the west notch lot) ----------
  { const ag = new Geo(), ln = new Geo(), z = (x, y) => ground.at(x, flatY ?? y) + 0.04;
    let flatY = null; const slab = (xa, xb, ya, yb) => { for (let y = ya; y < yb - 1e-3; y += 2) { const y2 = Math.min(yb, y + 2); for (let x = xa; x < xb - 1e-3; x += 2) { const x2 = Math.min(xb, x + 2);
      ag.quad(V(x, y, z(x, y)), V(x2, y, z(x2, y)), V(x2, y2, z(x2, y2)), V(x, y2, z(x, y2)), [x / 6, y / 6, x2 / 6, y / 6, x2 / 6, y2 / 6, x / 6, y2 / 6]); } } };
    slab(-522, -457.8, 269.4, 274.7); slab(-457.8, -404, 268.4, 272.4);  /* paved right down to the alley edge (satellite) */ slab(-495, -457.8, 274.7, 282.8); slab(-464.8, -457.8, 282.8, 284.3); flatY = 272.4; slab(-457.8, -404, 272.4, 281.0); flatY = null;   // carport floor: flat at the lot grade
    for (let x = -492.5; x < -466; x += 2.7) ln.box(x, z(x, 279) + 0.01, -279.2, 0.1, 0.02, 5.0);          // nose-in stalls against the west block
    const am = new THREE.Mesh(ag.build(), psxMaterial({ map: T.asphalt_old || T.asphalt })); am.material.polygonOffset = true; am.material.polygonOffsetFactor = -1; am.material.polygonOffsetUnits = -1; shell.add(am);
    shell.add(new THREE.Mesh(ln.build(), psxMaterial({ tint: 0xd8b830 }))); }
  // ---------- rear drive-through bay (8110a547 ref): upper floors span the footprint notch; flat concrete soffit beam with blue signs ----------
  { const nx0 = -464.8, nx1 = -457.9, ny0 = 275.6, ny1 = 284.3, z0 = fl + 2.75, up = new Geo(), sof = new Geo(), rf = new Geo(true);
    for (let f = 1; f <= FLOORS; f++) { const za = Math.max(z0, gmin + f * STOREY - STOREY + (f === 1 ? 2.75 + 0.15 : 0)), zb = Math.min(top, gmin + f * STOREY); if (zb <= za) continue; const va = (za - gmin) / STOREY, vb = (zb - gmin) / STOREY;
      up.quad(V(nx1, ny0, za), V(nx0, ny0, za), V(nx0, ny0, zb), V(nx1, ny0, zb), [0, va, 0.27, va, 0.27, vb, 0, vb]); }
    sof.box((nx0 + nx1) / 2, z0 - 0.02, -(ny0 + ny1) / 2, nx1 - nx0, 0.1, ny1 - ny0); sof.box((nx0 + nx1) / 2, z0 - 0.3, -(ny0 + 0.25), nx1 - nx0 + 0.3, 0.6, 0.5);
    rf.quad(V(nx0, ny0, top), V(nx1, ny0, top), V(nx1, ny1, top), V(nx0, ny1, top), [0, 0, 1, 0, 1, 1, 0, 1]);
    shell.add(new THREE.Mesh(up.build(), psxMaterial({ map: TX.rear, frost: true })), new THREE.Mesh(sof.build(), psxMaterial({ map: TX.conc, tint: 0xb0aea8 })), new THREE.Mesh(rf.build(), psxMaterial({ map: T.roofs, cell: true, atlas: [2, 2], side: THREE.DoubleSide })));
    for (const [x, t] of [[-463.2, 'PERMIT PARKING ONLY'], [-459.6, 'NO PARKING · FIRE LANE']]) { const sg = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 0.4), psxMaterial({ map: canvasTex(192, 48, (g, w, h) => { g.fillStyle = '#1f4f9a'; g.fillRect(0, 0, w, h); g.strokeStyle = '#fff'; g.lineWidth = 2; g.strokeRect(3, 3, w - 6, h - 6); g.fillStyle = '#fff'; g.font = '15px Questrial'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(t, w / 2, h / 2 + 1); }, false) })); sg.position.copy(V(x, ny0 - 0.02, z0 - 0.3)); sg.rotation.y = 0; shell.add(sg); }
    // grey painted concrete wall right (east) of the bay with a wall lamp; red dumpster on a low block pad to the left (west)
    { const wl = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.25, 0.25), new THREE.MeshBasicMaterial({ color: 0xfff0c8 })); wl.position.copy(V(nx1 + 1.2, ny0 - 0.15, fl + 2.4)); shell.add(wl); litL.push({ pos: V(nx1 + 1.2, ny0 - 1.0, fl + 2.2), col: new THREE.Color(1, 0.9, 0.7), r: 7 }); }
  }
  // ---------- alley side: open carport bays under the east wing (square concrete columns, slab edge, curb, stops, parked cars) ----------
  const INBAY = new Set();
  if (carSeg) { const [p, q] = carSeg[0][0] < carSeg[1][0] ? carSeg : [carSeg[1], carSeg[0]], cg = new Geo(), dk = new Geo(), yl = new Geo(), stp = new Geo(), D = 5.4;
    const yAt = x => p[1] + (q[1] - p[1]) * (x - p[0]) / (q[0] - p[0]), Lc = q[0] - p[0], nb = Math.round(Lc / 2.7), bw = Lc / nb, gzc = x => ground.at(x, 272.4);
    const cars = [[-456.1, 'sedan', 'red'], [-451.1, 'sedan', 'black'], [-448.9, 'sedan', 'navy'], [-446.6, 'suv', 'red'], [-443.3, 'sedan', 'black'], [-435.8, 'sedan', 'black'],
      [-428.4, 'pickup', 'silver'], [-423.9, 'sedan', 'white'], [-420.6, 'suv', 'maroon'], [-414.5, 'sedan', 'darkgreen']].map(([x, t, c]) => [Math.max(0, Math.min(nb - 1, Math.floor((x - p[0]) / bw))), t, c]);
    for (const kk of [cars[5][0], cars[9][0]]) INBAY.add(kk);   // two bays occupied (2013 ref shows a couple under the slab)
    for (let k = 0; k <= nb; k++) { const x = p[0] + k * bw, y = yAt(x), z = gzc(x); cg.box(x, (z + fl + 2.75) / 2, -(y + 0.25), 0.45, fl + 2.75 - z, 0.45); col.addBox(x, y + 0.25, 0.45, 0.45, 0, { zTop: fl + 2.75 }); }
    for (let k = 0; k < nb; k++) { const x = p[0] + (k + 0.5) * bw, y = yAt(x), z = gzc(x);
      dk.box(x, (z + fl + 2.6) / 2, -(y + D), bw, fl + 2.6 - z, 0.1);                         // dark back wall of the bay
      dk.box(x, fl + 2.62, -(y + D / 2), bw, 0.06, D);                                       // soffit
      for (const s2 of [-1, 1]) yl.box(x + s2 * bw / 2, z + 0.02, -(y + (D - 5.4) / 2), 0.1, 0.02, D + 5.4);   // yellow stall lines: open stalls south of the slab edge + the bay
      stp.box(x, z + 0.08, -(y + (INBAY.has(k) ? D - 0.5 : -0.6)), 1.8, 0.16, 0.22); }      // concrete parking stop (front of the open stall, or the back of the bay)
    cg.box((p[0] + q[0]) / 2, fl + 2.95, -((p[1] + q[1]) / 2 - 0.02), Lc + 0.4, 0.5, 0.3, Math.atan2(q[1] - p[1], Lc));   // slab edge beam
    shell.add(new THREE.Mesh(cg.build(), psxMaterial({ map: TX.conc, tint: 0xc8bea8 })), new THREE.Mesh(dk.build(), psxMaterial({ tint: 0x26282a })), new THREE.Mesh(yl.build(), psxMaterial({ tint: 0xd8b830 })));
    { const sm = new THREE.Mesh(stp.build(), psxMaterial({ map: TX.stops })); shell.add(sm); }
    // parked cars: grey pickup, green sedan, red SUV + a few more, nose-in, half under the slab
    // satellite (Esri, georeferenced): cars nose-in along the slab edge at these x positions, mostly outside the footprint
    // satellite: the cars stand in the open stalls south of the slab edge (noses at the column line); only two are tucked into bays
    api_cars = cars.map(([k, type, c], i) => { const x = p[0] + (k + 0.5) * bw, bay = INBAY.has(k); return { x, y: yAt(x) + (bay ? 2.75 : -2.55), z: ground.at(x, 272.4) + 0.04, a: 90, k: 'lot', m: type === 'pickup' ? 'silverado' : type === 'suv' ? 'caravan' : (k % 2 ? 'civic' : 'sunfire'), c }; });   // real low-poly car models via cars.js
    // low concrete curb along the bay fronts is the stops line; dark globe lamp post at the east end
    { const lx = q[0] + 3.0, ly = yAt(q[0]) - 3.5, lz = ground.at(lx, ly), lp = new Geo(); lp.beam(V(lx, ly, lz), V(lx, ly, lz + 4.2), 0.07); shell.add(new THREE.Mesh(lp.build(), psxMaterial({ tint: 0x1a1a1a })));
      const gm = new THREE.Mesh(new THREE.SphereGeometry(0.28, 10, 8), new THREE.MeshBasicMaterial({ color: 0xf4ecd8 })); gm.position.copy(V(lx, ly, lz + 4.45)); shell.add(gm); col.addCircle(lx, ly, 0.1, { kind: 'pole' }); litL.push({ pos: V(lx, ly, lz + 4.0), col: new THREE.Color(1, 0.9, 0.7), r: 10 }); }
  }
  // collision & roof platform (doors locked: the ring includes the glass line)
  col.addRing(ring, true, { zTop: top, kind: 'building' }); col.addPlatform(ringPlatform(ring, top, null, 'flat', 0));

  // ---------- entrance: canopy with 'Penthouse' sign, glass doors, intercom ----------
  const ent = new THREE.Group(); const ex = (ENT.x0 + ENT.x1) / 2;
  // projecting dark box canopy / sign band over the recessed doors, blue accent stripe, parody sign in Questrial (no posts: cantilevered)
  const canopy = new Geo(); canopy.box(ex, fl + 3.3, -(ENT.y + 1.1), ENT.x1 - ENT.x0 + 0.8, 0.7, 2.2);
  ent.add(new THREE.Mesh(canopy.build(), psxMaterial({ tint: 0x232426 })));
  const stripe = new THREE.Mesh(new THREE.BoxGeometry(ENT.x1 - ENT.x0 + 0.82, 0.09, 2.22), psxMaterial({ tint: 0x2f6fc0 })); stripe.position.copy(V(ex, ENT.y + 1.1, fl + 3.02)); ent.add(stripe);
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(ENT.x1 - ENT.x0 + 0.6, 0.5), psxMaterial({ map: TX.sign })); sign.position.copy(V(ex, ENT.y + 2.215, fl + 3.36)); sign.rotation.y = Math.PI; ent.add(sign);
  // ENTRY (user's close-up + plan sketch): black-framed glass double doors + sidelight on the east half of the recess, grey textured
  // stucco wall with a dark '10th St. E' plate on the west half, warm under-light in the canopy soffit
  const EM = (ENT.x0 + ENT.x1) / 2, frames = new Geo(), stuc = new Geo();
  for (const x of [EM, EM + 0.95, EM + 1.85, EM + 2.75, ENT.x1]) frames.box(x, fl + 1.3, -(ENT.y + 0.02), 0.09, 2.6, 0.14);
  frames.box((EM + ENT.x1) / 2, fl + 2.6, -(ENT.y + 0.02), ENT.x1 - EM, 0.12, 0.14); frames.box((EM + ENT.x1) / 2, fl + 0.04, -(ENT.y + 0.02), ENT.x1 - EM, 0.08, 0.14);
  for (const x of [EM + 1.77, EM + 1.93]) for (const f2 of [-1, 1]) frames.box(x, fl + 1.1, -(ENT.y + f2 * 0.08), 0.03, 0.9, 0.03);   // vertical pulls
  frames.box((EM + ENT.x1) / 2, fl + 2.95, -(ENT.y + 0.02), ENT.x1 - EM, 0.6, 0.1);   // transom panel up to the canopy
  ent.add(new THREE.Mesh(frames.build(), psxMaterial({ map: TX.steel, tint: 0x1a1a1c })));
  const glass = new THREE.Mesh(new THREE.PlaneGeometry(ENT.x1 - EM, 2.5), frostGlass(0x9aa8b0, 0.03)); glass.position.copy(V((EM + ENT.x1) / 2, ENT.y + 0.01, fl + 1.3)); glass.rotation.y = Math.PI; glass.renderOrder = 3; ent.add(glass);
  stuc.box((ENT.x0 + EM) / 2, fl + 1.6, -(ENT.y + 0.12), EM - ENT.x0, 3.2, 0.24);
  ent.add(new THREE.Mesh(stuc.build(), psxMaterial({ map: TX.conc, tint: 0x9c9e9e })));
  col.addSeg([ENT.x0, ENT.y + 0.12], [EM, ENT.y + 0.12], { zTop: fl + 3.2 });
  { const pl = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 0.24), psxMaterial({ map: TX.plate10 })); pl.position.copy(V(EM - 1.2, ENT.y + 0.25, fl + 2.1)); pl.rotation.y = Math.PI; ent.add(pl); }
  { const ul = new THREE.Mesh(new THREE.PlaneGeometry(ENT.x1 - ENT.x0 - 0.6, 0.12).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xffd9a0 })); ul.position.copy(V(EM, ENT.y + 1.6, fl + 2.94)); ent.add(ul);
    litL.push({ pos: V(EM + 0.9, ENT.y + 1.3, fl + 2.6), col: new THREE.Color(1.0, 0.82, 0.55), r: 6, always: true }); }
  const buzz = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.5, 0.06), psxMaterial({ map: TX.buzz })); buzz.position.copy(V(ENT.x1 + 0.45, ENT.y + 0.05, fl + 1.35)); ent.add(buzz);
  // ---------- site, per the user's layout photos (wide + walk close-up), 2009 materials ----------
  // straight concrete walk off the 10th St curb with a Y-split around the boulevard elm (dirt/grass island), crossing the city
  // sidewalk, then a straight walk parallel to the building past a LOW grey retaining wall (0.6 m, short return) to the entrance.
  // Layout checked against georeferenced Esri World Imagery (refs/sat/ph_sat.png, 0.1 m/px in scene coords): a Y of walks meets the
  // 10th St sidewalk, converges, then one straight walk runs diagonally SW to the recessed entry; a single straight walk crosses the
  // boulevard to the curb; the low wall with a short return sits in front of the west block, just west of the entry.
  const SITE = { cx: -451.3, curb: 318.3, sw0: 313.8, sw1: 315.3, apex: [-450.0, 310.2], bL: [-452.6, 314.4], bR: [-447.0, 314.4], end: [-456.0, 300.6], sx: -450.0, py0: 298.0, py1: 300.6, elm: [-446.0, 316.6], spruce: [-446.0, 304.5] };
  { const G = (x, y) => ground.at(x, y), wk = new Geo(), white = new Geo(), pipe = new Geo(), lampG = new Geo(), skirt = new Geo(), dark = new Geo();
    const zW = (x, y) => G(x, y) + 0.05;
    const slab = (xa, xb, ya, yb, st = 1.2) => { for (let y = ya; y < yb - 1e-3; y += st) { const y2 = Math.min(yb, y + st); for (let x = xa; x < xb - 1e-3; x += st) { const x2 = Math.min(xb, x + st);
      wk.quad(V(x, y, zW(x, y)), V(x2, y, zW(x2, y)), V(x2, y2, zW(x2, y2)), V(x, y2, zW(x, y2)), [x / 1.2, y / 1.2, x2 / 1.2, y / 1.2, x2 / 1.2, y2 / 1.2, x / 1.2, y2 / 1.2]); } } };
    const ribbon = (a, b, hw) => { const dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy), nx = -dy / L * hw, ny = dx / L * hw, n = Math.ceil(L / 1.2);
      for (let k = 0; k < n; k++) { const t0 = k / n, t1 = (k + 1) / n, p0 = [a[0] + dx * t0, a[1] + dy * t0], p1 = [a[0] + dx * t1, a[1] + dy * t1];
        const q = [[p0[0] - nx, p0[1] - ny], [p0[0] + nx, p0[1] + ny], [p1[0] + nx, p1[1] + ny], [p1[0] - nx, p1[1] - ny]];
        q.reverse(); wk.quad(...q.map(p => V(p[0], p[1], zW(p[0], p[1]))), q.flatMap(p => [p[0] / 1.2, p[1] / 1.2])); } };   // CCW from above (front face up)
    slab(ENT.x0 + 0.3, ENT.x1 + 0.6, ENT.y + 0.05, SITE.py1);               // landing under the canopy
    slab(ENT.x1 + 0.6, SITE.end[0] + 1.0, SITE.py0, SITE.py1 + 0.6);         // landing -> foot of the diagonal walk
    ribbon(SITE.end, SITE.apex, 1.0);                                       // straight diagonal walk
    ribbon(SITE.apex, SITE.bL, 0.75); ribbon(SITE.apex, SITE.bR, 0.75);      // Y to the city sidewalk
    slab(SITE.cx - 0.8, SITE.cx + 0.8, SITE.sw1 - 0.1, SITE.curb);           // straight walk across the boulevard to the curb
    const wkm = new THREE.Mesh(wk.build(), psxMaterial({ map: T.concrete, tint: 0xcfcbc2 })); wkm.material.polygonOffset = true; wkm.material.polygonOffsetFactor = -2; wkm.material.polygonOffsetUnits = -2; ent.add(wkm);
    // dirt + trodden-grass island inside the Y
    { const cx = (SITE.apex[0] + SITE.bL[0] + SITE.bR[0]) / 3, cy = (SITE.apex[1] + SITE.bL[1] + SITE.bR[1]) / 3, sh = ([x, y], f) => [cx + (x - cx) * f, cy + (y - cy) * f];
      const tri = [sh(SITE.apex, 0.45), sh(SITE.bR, 0.62), sh(SITE.bL, 0.62)].map(([x, y]) => V(x, y, G(x, y) + 0.06)), ig = new THREE.BufferGeometry().setFromPoints(tri); ig.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 1, 0, 0.5, 1], 2)); ig.computeVertexNormals();
      const isl = new THREE.Mesh(ig, psxMaterial({ map: T.dirt, tint: 0x6a5238, side: THREE.DoubleSide })); isl.material.polygonOffset = true; isl.material.polygonOffsetFactor = -3; ent.add(isl); }
    // LOW grey concrete retaining wall (0.6 m) in front of the west block, short angled return toward the building (satellite)
    { const pts = [[-476.2, 310.0], [-470.6, 310.0], [-468.6, 305.6]];
      for (let k = 0; k < pts.length - 1; k++) { const [a, b2] = [pts[k], pts[k + 1]], L = Math.hypot(b2[0] - a[0], b2[1] - a[1]), n = Math.ceil(L / 0.5), ang = Math.atan2(b2[1] - a[1], b2[0] - a[0]);
        for (let j = 0; j < n; j++) { const t = (j + 0.5) / n, x = a[0] + (b2[0] - a[0]) * t, y = a[1] + (b2[1] - a[1]) * t, z = G(x, y); white.box(x, z + 0.18, -y, L / n + 0.02, 0.85, 0.25, ang); white.box(x, z + 0.62, -y, L / n + 0.03, 0.05, 0.32, ang); }
        col.addSeg(a, b2, { zTop: G(...a) + 0.62, kind: 'ledge' }); } }
    // terraced retaining walls on the west lawn (satellite, refs/sat/ph_sat.png): three tiers stepping down toward the west block
    // (thin concrete outer wall, two rock-filled gabion tiers with returns)
    { const rock = new Geo(), wallT = (pts, th, h, rk) => { for (let k = 0; k < pts.length - 1; k++) { const [a2, b2] = [pts[k], pts[k + 1]], L = Math.hypot(b2[0] - a2[0], b2[1] - a2[1]), n = Math.max(1, Math.ceil(L / 0.6)), ang = Math.atan2(b2[1] - a2[1], b2[0] - a2[0]);
        for (let j = 0; j < n; j++) { const t = (j + 0.5) / n, x = a2[0] + (b2[0] - a2[0]) * t, y = a2[1] + (b2[1] - a2[1]) * t, z = G(x, y); (rk ? rock : white).box(x, z + h / 2 - 0.15, -y, L / n + 0.03, h + 0.3, th, ang); if (rk) white.box(x, z + h + 0.02, -y, L / n + 0.03, 0.06, th + 0.08, ang); }
        col.addSeg(a2, b2, { zTop: G(...a2) + h, kind: 'ledge' }); } };
      wallT([[-517.2, 299.2], [-517.0, 312.8], [-499.0, 313.6]], 0.25, 0.45, false);
      wallT([[-512.3, 301.4], [-512.3, 310.8], [-489.5, 312.0], [-489.3, 311.0]], 0.75, 0.7, true);
      wallT([[-508.3, 299.4], [-508.3, 307.8], [-495.5, 307.8], [-495.5, 305.8]], 0.7, 0.8, true);
      wallT([[-506.0, 306.8], [-496.6, 306.8]], 0.45, 0.55, true);
      const rk = rock.build(); if (rk) ent.add(new THREE.Mesh(rk, psxMaterial({ map: T.gravel || TX.conc, tint: 0x9a968c }))); }
    // grey stacked-stone (ledgestone) wing walls, one each side of the recessed entry, with a precast cap; SOLID (full box collider,
    // can't be walked or skated through, only climbed/ollied onto at 1 m)
    { const stone = new Geo(), cap = new Geo();
      for (const [wx, dir] of [[ENT.x0 + 0.25, -1], [ENT.x1 + 0.3, 1]]) { const y0 = ENT.y + 0.05, y1 = ENT.y + 3.2, cy = (y0 + y1) / 2, L = y1 - y0, H = 1.0, Tk = 0.45;
        stone.box(wx, fl + H / 2 - 0.1, -cy, Tk, H + 0.2, L); cap.box(wx, fl + H + 0.04, -cy, Tk + 0.1, 0.08, L + 0.1);
        col.addBox(wx, cy, Tk, L, 0, { zTop: fl + H + 0.08, kind: 'wall' }); col.addPlatform(boxPlatform(wx, cy, Tk, L, 0, fl + H + 0.08)); }
      const sg = stone.build(); if (sg) { const pos = sg.attributes.position, nrm = sg.attributes.normal, uv = new Float32Array(pos.count * 2);
          for (let i = 0; i < pos.count; i++) { const ax = Math.abs(nrm.getX(i)) > 0.5; uv[i * 2] = (ax ? pos.getZ(i) : pos.getX(i)) / 1.2; uv[i * 2 + 1] = pos.getY(i) / 1.2; }
          sg.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); ent.add(new THREE.Mesh(sg, psxMaterial({ map: TX.ledge }))); }
      const cg = cap.build(); if (cg) ent.add(new THREE.Mesh(cg, psxMaterial({ map: TX.conc, tint: 0xbdbcb6 }))); }
    // small galvanized handrail along the curb-end of the walk + blue 'P' parking sign post
    { const xr = SITE.cx + 0.95; pipe.beam(V(xr, SITE.sw1 + 0.2, G(xr, SITE.sw1 + 0.2) + 0.85), V(xr, SITE.curb - 0.3, G(xr, SITE.curb - 0.3) + 0.85), 0.028); for (const y of [SITE.sw1 + 0.2, SITE.curb - 0.3]) pipe.beam(V(xr, y, G(xr, y)), V(xr, y, G(xr, y) + 0.85), 0.024); }
    { const px = SITE.bR[0] + 1.6, py = 312.6, pz = G(px, py); lampG.beam(V(px, py, pz), V(px, py, pz + 2.1), 0.035); const sg = new THREE.Mesh(new THREE.PlaneGeometry(0.45, 0.6), psxMaterial({ map: TX.lot, side: THREE.DoubleSide })); sg.position.copy(V(px, py + 0.045, pz + 1.85)); ent.add(sg); col.addCircle(px, py, 0.06, { kind: 'pole' }); }
    // two black post-top lamp posts along the walk
    const heads = [];
    for (const [lx, ly] of [[-451.6, 307.6], [-454.4, 302.6]]) { const lz = G(lx, ly); lampG.beam(V(lx, ly, lz), V(lx, ly, lz + 3.0), 0.055); lampG.box(lx, lz + 0.15, -ly, 0.22, 0.3, 0.22); lampG.box(lx, lz + 3.05, -ly, 0.34, 0.06, 0.34); lampG.box(lx, lz + 3.52, -ly, 0.4, 0.08, 0.4);
      for (const [dx, dy] of [[-0.15, -0.15], [0.15, -0.15], [0.15, 0.15], [-0.15, 0.15]]) lampG.box(lx + dx, lz + 3.3, -(ly + dy), 0.03, 0.42, 0.03); heads.push([lx, ly, lz + 3.3]); col.addCircle(lx, ly, 0.08, { kind: 'pole' }); }
    for (const [x, y, z] of heads) { const gm = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.4, 0.26), new THREE.MeshBasicMaterial({ color: 0xf6ead0 })); gm.position.copy(V(x, y, z)); ent.add(gm); litL.push({ pos: V(x, y, z - 0.4), col: new THREE.Color(1.0, 0.86, 0.6), r: 8 }); }
    // grey vertical-rib privacy skirt along the ground floor, under the first balconies (both wings)
    for (const [x0, x1, y, s2] of [[-503, -467, 303.9, 1], [-454.2, -406, 295.5, 1]]) { const ys = y + s2 * 1.36;
      for (let x = x0; x < x1 - 0.01; x += 1.2) { const x2 = Math.min(x1, x + 1.2), za = Math.min(G(x, ys), G(x2, ys)) - 0.1;
        skirt.quad(V(x, ys, za), V(x2, ys, za), V(x2, ys, gmin + 1.9), V(x, ys, gmin + 1.9), [x / 0.8, 0, x2 / 0.8, 0, x2 / 0.8, 2, x / 0.8, 2]); dark.box(x, (za + gmin + 1.95) / 2, -ys, 0.07, gmin + 1.95 - za, 0.07); }
      col.addSeg([x0, ys], [x1, ys], { zTop: gmin + 1.9, kind: 'fence' }); }
    // dead-grass / bare-dirt patches where people cut the corners, plus drifted leaves (kept off the concrete)
    const segD = (x, y, a, b2) => { const dx = b2[0] - a[0], dy = b2[1] - a[1], u = Math.max(0, Math.min(1, ((x - a[0]) * dx + (y - a[1]) * dy) / (dx * dx + dy * dy))); return Math.hypot(x - a[0] - dx * u, y - a[1] - dy * u); };
    const onWalk = (x, y) => segD(x, y, SITE.end, SITE.apex) < 1.4 || segD(x, y, SITE.apex, SITE.bL) < 1.2 || segD(x, y, SITE.apex, SITE.bR) < 1.2 || (y < SITE.py1 + 0.8 && x > ENT.x0 && x < SITE.end[0] + 1.2) || (y > SITE.sw0 - 0.3 && y < SITE.sw1 + 0.3);
    const patchM = [0x6a5a3a, 0x7a6a44, 0x5a4a32, 0x8a7a52].map(c => new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: 0.7, depthWrite: false }));
    const leafMs = [0x8a5a24, 0xa8842a, 0x6a4420, 0x9a6a2a].map(c => new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: 0.85, depthWrite: false }));
    let sd = 5; const rr = () => (sd = (sd * 16807) % 2147483647) / 2147483647;
    for (let k = 0; k < 40; k++) { const x = -478 + rr() * 42, y = 300.5 + rr() * 13; if (onWalk(x, y) || (x < -465 && y < 305.5)) continue; const leaf = k % 2 === 0;
      const pm = new THREE.Mesh(new THREE.CircleGeometry(leaf ? 0.3 + rr() * 0.6 : 0.6 + rr() * 1.2, 7).rotateX(-Math.PI / 2), (leaf ? leafMs : patchM)[k % 4]); pm.position.copy(V(x, y, G(x, y) + 0.03)); pm.scale.set(1, 1, 0.5 + rr()); pm.rotation.y = rr() * 3; ent.add(pm); }
    // worn dirt shoulders where the Y-branches meet the curb
    for (const s2 of [-1, 1]) { const pm = new THREE.Mesh(new THREE.CircleGeometry(0.8, 7).rotateX(-Math.PI / 2), patchM[2]); pm.scale.set(1.3, 1, 0.6); pm.position.copy(V(SITE.cx + s2 * 1.3, SITE.curb - 0.7, G(SITE.cx + s2 * 1.3, SITE.curb - 0.7) + 0.03)); ent.add(pm); }
    const add = (geo, m) => { const gg = geo.build(); if (gg) ent.add(new THREE.Mesh(gg, m)); };
    add(white, psxMaterial({ map: TX.conc, tint: 0xa8a8a4 })); add(pipe, psxMaterial({ map: TX.steel, tint: 0xb8bcbe })); add(lampG, psxMaterial({ tint: 0x161616 }));
    const sk = skirt.build(); if (sk) { const m = new THREE.Mesh(sk, psxMaterial({ map: TX.skirt, tint: 0x80848a, side: THREE.DoubleSide })); ent.add(m); } add(dark, psxMaterial({ tint: 0x5a5e60 }));
    // address plaque on the wing wall
    const pq = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.19), psxMaterial({ map: TX.plaque })); pq.position.copy(V(ENT.x0 - 0.6, ENT.y + 0.03, fl + 1.5)); pq.rotation.y = Math.PI; ent.add(pq);
  }
  ent.children.forEach(m => m.frustumCulled = false); scene.add(ent);

  // ---------- lobby interior (visible through the glass; not enterable) ----------
  UFL.value.set(fl, 0);
  const L = new THREE.Group(); const ly0 = REAR.y + 0.05, ly1 = ENT.y - 0.05, vy = ENT.y - 2.5, lx0 = ENT.x0, lx1 = ENT.x1, ch = fl + 2.6;
  const g = { floor: new Geo(), ceil: new Geo(), lower: new Geo(), upper: new Geo(), mosaic: new Geo() };
  g.floor.quad(V(lx0, ly0, fl), V(lx1, ly0, fl), V(lx1, ly1, fl), V(lx0, ly1, fl), [0, 0, (lx1 - lx0) / 1.2, 0, (lx1 - lx0) / 1.2, (ly1 - ly0) / 1.2 * 2, 0, (ly1 - ly0) / 1.2 * 2]);
  g.ceil.quad(V(lx0, ly1, ch), V(lx1, ly1, ch), V(lx1, ly0, ch), V(lx0, ly0, ch), [0, 0, (lx1 - lx0) / 0.6, 0, (lx1 - lx0) / 0.6, (ly1 - ly0) / 0.6, 0, (ly1 - ly0) / 0.6]);
  const wall = (a, c, mosaic = false) => { // inward-facing; two-tone wainscot
    const la = Math.hypot(c[0] - a[0], c[1] - a[1]);
    if (mosaic) { g.mosaic.quad(V(a[0], a[1], fl), V(c[0], c[1], fl), V(c[0], c[1], ch), V(a[0], a[1], ch), [0, 0, la / 0.5, 0, la / 0.5, 2.6 / 0.5, 0, 2.6 / 0.5]); return; }
    g.lower.quad(V(a[0], a[1], fl), V(c[0], c[1], fl), V(c[0], c[1], fl + 1.0), V(a[0], a[1], fl + 1.0), [0, 0, la, 0, la, 1, 0, 1]);
    g.upper.quad(V(a[0], a[1], fl + 1.07), V(c[0], c[1], fl + 1.07), V(c[0], c[1], ch), V(a[0], a[1], ch), [0, 0, la, 0, la, 1, 0, 1]);
  };
  // walking in from 10th St (facing south): LEFT = east wall (mosaic; callbox in the vestibule, mailboxes past the airlock), RIGHT = west wall (elevator)
  wall([lx1, ly1], [lx1, ly0], true); wall([lx0, ly1], [lx0, ly0]);
  wall([lx1, ly0], [REAR.x1, ly0]); wall([REAR.x0, ly0], [lx0, ly0]);
  const mats = { floor: unlit({ map: TX.tile, tint: 0xd0d0cc }), ceil: unlit({ map: TX.ceil, tint: 0xb4b4b0 }), lower: unlit({ map: TX.white, tint: 0x8a8c8e }), upper: unlit({ map: TX.white, tint: 0xc8c8c2 }), mosaic: unlit({ map: TX.mosaic, tint: 0xb0b0b0 }) };
  for (const k in g) { const gg = g[k].build(); if (gg) { const m = new THREE.Mesh(gg, mats[k]); m.material.side = THREE.DoubleSide; L.add(m); } }
  const det = new Geo(), steelG = new Geo(), whiteG = new Geo();
  for (let k = 0; k < 3; k++) { const m = new THREE.Mesh(new THREE.PlaneGeometry(0.95, 1.3), unlit({ map: TX.mail })); m.position.copy(V(lx1 - 0.03, ly1 - 5.9 - k * 1.0, fl + 1.5)); m.rotation.y = -Math.PI / 2; L.add(m); }
  const can = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.2, 0.7, 10), unlit({ map: TX.steel })); can.position.copy(V(lx1 - 0.4, ly0 + 2.3, fl + 0.35)); L.add(can);
  steelG.box(lx1 - 0.04, fl + 1.05, -(ly0 + 1.4), 0.06, 2.1, 0.95);                                 // grey steel service door (east wall, by the rear exit)
  const elev = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 2.2), unlit({ map: TX.elev })); elev.position.copy(V(lx0 + 0.03, ly1 - 6.4, fl + 1.1)); elev.rotation.y = Math.PI / 2;
  steelG.box(lx0 + 0.05, fl + 2.35, -(ly1 - 6.4), 0.08, 0.18, 0.6); steelG.box(lx0 + 0.06, fl + 1.2, -(ly1 - 5.3), 0.05, 0.45, 0.16);   // floor indicator, call panel
  whiteG.box(lx0 + 0.06, fl + 1.6, -(ly1 - 7.6), 0.08, 0.4, 0.3);                                     // fire panel
  for (let i = 0; i < 3; i++) { const pl = new THREE.Mesh(new THREE.CircleGeometry(0.12, 12).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xffffff })); pl.position.copy(V((lx0 + lx1) / 2 - 1.5 + i * 1.6, ly1 - 2.5 - i * 2, ch - 0.01)); L.add(pl); }  // pot lights
  L.add(elev, new THREE.Mesh(steelG.build(), unlit({ map: TX.steel, tint: 0x9a9da0 })), new THREE.Mesh(whiteG.build(), unlit({ map: TX.white, tint: 0xffffff })));
  { const F = (sx, sy, sz, c, x, y, z) => { const m = new THREE.Mesh(new THREE.BoxGeometry(sx, sy, sz), unlit({ map: TX.white, tint: c })); m.position.copy(V(x, y, z)); L.add(m); };
    const mx = (lx0 + lx1) / 2;
    // vestibule: callbox + resident directory on the LEFT (east) wall, boot mat, then the inner glass airlock door
    F(0.06, 0.5, 0.3, 0x9a9da0, lx1 - 0.03, vy + 1.3, fl + 1.35); { const cb = new THREE.Mesh(new THREE.PlaneGeometry(0.26, 0.46), unlit({ map: TX.buzz })); cb.position.copy(V(lx1 - 0.065, vy + 1.3, fl + 1.35)); cb.rotation.y = -Math.PI / 2; L.add(cb); }
    F(0.04, 0.6, 0.45, 0x2a2a2a, lx1 - 0.03, vy + 0.55, fl + 1.5); F(0.045, 0.52, 0.38, 0xe8e2c8, lx1 - 0.04, vy + 0.55, fl + 1.5);   // resident directory
    F(3.0, 0.015, 1.4, 0x2a2a2a, (mx + lx1) / 2, ly1 - 1.0, fl + 0.008);                                                                              // boot mat
    // mailroom/elevator hall: mailboxes on the east wall, elevator on the west wall, bench + plant, runner to the rear door
    F(1.6, 0.012, ly1 - ly0 - 3.2, 0x7a3a2a, mx, (vy + ly0) / 2, fl + 0.006);
    F(0.42, 0.05, 1.6, 0x8a6a48, lx0 + 0.3, ly0 + 2.6, fl + 0.44); F(0.05, 0.4, 1.6, 0x8a6a48, lx0 + 0.08, ly0 + 2.6, fl + 0.72); for (const dy of [-0.7, 0.7]) F(0.38, 0.42, 0.05, 0x3a3a3a, lx0 + 0.3, ly0 + 2.6 + dy, fl + 0.21);                                                                        // bench (west wall, by the rear exit)
    F(0.35, 0.4, 0.35, 0x8a5a3a, lx0 + 0.4, ly1 - 0.6, fl + 0.2); { const p2 = new THREE.Mesh(new THREE.IcosahedronGeometry(0.42, 0), unlit({ map: TX.white, tint: 0x4a7a32 })); p2.position.copy(V(lx0 + 0.4, ly1 - 0.6, fl + 0.8)); L.add(p2); }
    F(0.03, 0.8, 0.6, 0xe8e2c8, lx0 + 0.04, ly0 + 4.6, fl + 1.45); F(0.035, 0.08, 0.4, 0xb01818, lx0 + 0.05, ly0 + 4.6, fl + 1.75);       // Lane Watch notice
    for (const [px, w2, c] of [[mx - 2.7, 0.7, 0x3a5a7a], [mx + 2.7, 0.7, 0x8a6a3a]]) { F(w2, 0.55, 0.03, 0x2a2a2a, px, ly0 + 0.03, fl + 1.65); F(w2 - 0.1, 0.45, 0.035, c, px, ly0 + 0.04, fl + 1.65); }
    F(0.35, 0.9, 0.5, 0x4a4a4a, lx1 - 0.25, ly0 + 3.4, fl + 0.45);                                                                        // radiator
    // baseboards (dark vinyl cove base) along both long walls and the rear wall; door/elevator surrounds; scuff marks on the tile
    for (const xw of [lx0 + 0.015, lx1 - 0.015]) F(0.02, 0.1, ly1 - ly0, 0x2e2e2c, xw, (ly0 + ly1) / 2, fl + 0.05);
    F(lx1 - lx0, 0.1, 0.02, 0x2e2e2c, mx, ly0 + 0.015, fl + 0.05);
    F(0.05, 2.35, 0.1, 0x8a8c8e, lx0 + 0.035, ly1 - 6.4 - 0.8, fl + 1.17); F(0.05, 2.35, 0.1, 0x8a8c8e, lx0 + 0.035, ly1 - 6.4 + 0.8, fl + 1.17); F(0.05, 0.1, 1.7, 0x8a8c8e, lx0 + 0.035, ly1 - 6.4, fl + 2.3);   // elevator surround
    F(0.05, 2.2, 0.08, 0x6a6c6e, lx1 - 0.035, ly0 + 0.88, fl + 1.1); F(0.05, 2.2, 0.08, 0x6a6c6e, lx1 - 0.035, ly0 + 1.92, fl + 1.1); F(0.05, 0.08, 1.12, 0x6a6c6e, lx1 - 0.035, ly0 + 1.4, fl + 2.18);   // service door frame
    { let sd2 = 11; const rr2 = () => (sd2 = (sd2 * 16807) % 2147483647) / 2147483647;
      for (let k = 0; k < 14; k++) { const sm = new THREE.Mesh(new THREE.CircleGeometry(0.25 + rr2() * 0.5, 7).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x3a3428, transparent: true, opacity: 0.12 + rr2() * 0.12, depthWrite: false })); sm.scale.set(1, 1, 0.3 + rr2() * 0.5); sm.position.copy(V(lx0 + 0.6 + rr2() * (lx1 - lx0 - 1.2), ly0 + 0.8 + rr2() * (ly1 - ly0 - 1.6), fl + 0.011)); sm.rotation.y = rr2() * 3; L.add(sm); } }
    // 2x4 fluorescent troffers in the T-bar ceiling grid (always on: the building runs on a generator)
    for (let yy = ly0 + 1.5; yy < ly1 - 0.8; yy += 2.4) for (const xx of [mx - 1.5, mx + 1.5]) { const tr = new THREE.Mesh(new THREE.PlaneGeometry(0.6, 1.2).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xf4f6f0 })); tr.position.copy(V(xx, yy, ch - 0.012)); L.add(tr); F(0.68, 0.02, 1.28, 0x9a9a96, xx, yy, ch - 0.006); }
    // inner airlock: glass partition across the vestibule with a centre door; rear exit: glass door + sidelights
    // AIRLOCK (user's plan sketch): glass wall runs south from the middle of the entry, then folds diagonally to the lower right
    // (east wall); the airlock door sits in the diagonal. Vestibule = east half (callbox on the walker's LEFT = east wall).
    const AK = { x: mx, yA: ly1, yB: ly1 - 2.6, xE: lx1, yE: ly1 - 5.2 }, fr = new Geo();
    const gseg = (a, b, z0 = fl, z1 = fl + 2.6) => { const dx = b[0] - a[0], dy = b[1] - a[1], Ls = Math.hypot(dx, dy), ang = Math.atan2(dy, dx);
      const gm = new THREE.Mesh(new THREE.PlaneGeometry(Ls, z1 - z0 - 0.1), frostGlass(0xdde6ea, 0.05, 0.25)); gm.position.copy(V((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (z0 + z1) / 2)); gm.rotation.y = ang; gm.material.side = THREE.DoubleSide; gm.renderOrder = 3; L.add(gm);
      fr.box((a[0] + b[0]) / 2, z1 - 0.04, -(a[1] + b[1]) / 2, Ls, 0.08, 0.08, ang); fr.box((a[0] + b[0]) / 2, z0 + 0.05, -(a[1] + b[1]) / 2, Ls, 0.1, 0.08, ang); };
    gseg([AK.x, AK.yA], [AK.x, AK.yB]); for (const [x, y] of [[AK.x, AK.yA], [AK.x, AK.yB], [AK.xE, AK.yE]]) fr.box(x, fl + 1.3, -y, 0.09, 2.6, 0.09);
    { const dl = Math.hypot(AK.xE - AK.x, AK.yE - AK.yB), ux = (AK.xE - AK.x) / dl, uy = (AK.yE - AK.yB) / dl, t0 = dl / 2 - 0.5, t1 = dl / 2 + 0.5, P = t => [AK.x + ux * t, AK.yB + uy * t];
      gseg([AK.x, AK.yB], P(t0)); gseg(P(t1), [AK.xE, AK.yE]); gseg(P(t0), P(t1), fl + 2.25, fl + 2.6);
      const dm = new THREE.Mesh(new THREE.PlaneGeometry(0.96, 2.15), frostGlass(0xc8d4da, 0.04, 0.25)); const c = P(dl / 2); dm.position.copy(V(c[0], c[1], fl + 1.1)); dm.rotation.y = Math.atan2(uy, ux); dm.material.side = THREE.DoubleSide; dm.renderOrder = 3; L.add(dm);   // the airlock DOOR (red in the sketch)
      for (const t of [t0, t1]) { const q = P(t); fr.box(q[0], fl + 1.3, -q[1], 0.08, 2.6, 0.08); }
      { const q = P(t1 - 0.12); for (const f2 of [-1, 1]) fr.box(q[0] - uy * 0.07 * f2, fl + 1.05, -(q[1] + ux * 0.07 * f2), 0.035, 0.4, 0.035); } }
    for (const x of [REAR.x0, (REAR.x0 + REAR.x1) / 2 - 0.5, (REAR.x0 + REAR.x1) / 2 + 0.5, REAR.x1]) fr.box(x, fl + 1.33, -(ly0 + 0.01), 0.09, 2.66, 0.12); fr.box((REAR.x0 + REAR.x1) / 2, fl + 2.66, -(ly0 + 0.01), REAR.x1 - REAR.x0, 0.1, 0.12);
    for (const [x, y] of [[(REAR.x0 + REAR.x1) / 2 - 0.12, ly0 + 0.02], [(REAR.x0 + REAR.x1) / 2 + 0.12, ly0 + 0.02]]) for (const f2 of [-1, 1]) fr.box(x, fl + 1.05, -(y + f2 * 0.07), 0.035, 0.4, 0.035);   // slim vertical pull handles on both faces of each door (not floor panels)   // push bars
    L.add(new THREE.Mesh(fr.build(), unlit({ map: TX.steel, tint: 0x6a6a68 })));
    const g2 = new THREE.Mesh(new THREE.PlaneGeometry(REAR.x1 - REAR.x0, 2.6), frostGlass(0xdde6ea, 0.08)); g2.position.copy(V((REAR.x0 + REAR.x1) / 2, ly0 - 0.02, fl + 1.33)); g2.renderOrder = 3; L.add(g2);
    // back lot outside the rear door: concrete pad (+ steps down to the lot grade), stall lines, dumpster, lot light
    { const rx = (REAR.x0 + REAR.x1) / 2, rz = ground.at(rx, REAR.y - 3.0), pad = new Geo();
      pad.box(rx, fl - 0.08, -(REAR.y - 1.0), 4.2, 0.16, 2.0);
      const drop = fl - rz; if (drop > 0.2) { const n = Math.ceil(drop / 0.17); for (let k = 0; k < n; k++) pad.box(rx, fl - 0.16 - (k + 0.5) * drop / n, -(REAR.y - 2.0 - (k + 0.5) * 0.3), 2.4, drop / n, 0.3 * (n - k) * 2 / n + 0.3); }
      const lot = new Geo();   // (stall lines now drawn with the rear lot asphalt)
      L.add(new THREE.Mesh(pad.build(), psxMaterial({ map: T.concrete, tint: 0xc4c0b8 })));   // vertex-lit so the stoop and its steps read (was a flat unlit blob)
      const DX = -467.6, DY = 279.6, dz = ground.at(DX, DY), padM = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.15, 1.9), unlit({ map: TX.white, tint: 0x9a9890 })); padM.position.copy(V(DX, DY, dz + 0.075)); L.add(padM); const dm = new THREE.Mesh(new THREE.BoxGeometry(1.9, 1.3, 1.2), unlit({ map: TX.steel, tint: 0xa82a22 })); dm.position.copy(V(DX, DY, dz + 0.8)); L.add(dm);
      const lid = new THREE.Mesh(new THREE.BoxGeometry(1.95, 0.08, 1.25), unlit({ map: TX.white, tint: 0x1a1a1a })); lid.position.copy(V(DX, DY, dz + 1.49)); L.add(lid); col.addBox(DX, DY, 2.0, 1.3, 0, { zTop: dz + 1.53, kind: 'box' });
      const pz = ground.at(rx - 13, REAR.y - 6) + 0 * 0, pole = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 6.5, 6), unlit({ map: TX.steel, tint: 0x5a5a58 })); pole.position.copy(V(rx - 13, REAR.y - 6, pz + 3.25)); L.add(pole); col.addCircle(rx - 13, REAR.y - 6, 0.12);
      const hd = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.18, 0.35), unlit({ map: TX.white, tint: 0xfff2c0 })); hd.position.copy(V(rx - 12.7, REAR.y - 6, pz + 6.5)); L.add(hd);
      const lamp = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.08, 0.3), new THREE.MeshBasicMaterial({ color: 0xfff4c8 })); lamp.position.copy(V(rx, REAR.y - 0.3, fl + 2.85)); L.add(lamp); }   // light over the rear door
  }
  L.children.forEach(m => m.frustumCulled = false); scene.add(L);
  const light = new THREE.Mesh(new THREE.BoxGeometry(0.01, 0.01, 0.01)); // (PSX shader is vertex-lit; lobby brightness comes from tint)

  // ---------- yellow markers ----------
  const marker = (x, y, z) => {
    const grp = new THREE.Group();
    const cyl = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 0.6, 1.0, 20, 1, true), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { uTime: PSX.uniforms.uTime },
      vertexShader: 'varying float vY; void main(){ vY = position.y + 0.55; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
      fragmentShader: 'uniform float uTime; varying float vY; void main(){ float a = (1.0 - vY) * (0.32 + 0.1 * sin(uTime * 3.0)); gl_FragColor = vec4(1.0, 0.86, 0.1, a); }' }));
    cyl.position.y = 0.55; grp.add(cyl);
    const arrow = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.4, 4).rotateX(Math.PI), new THREE.MeshBasicMaterial({ color: 0xffd21a })); arrow.position.y = 1.6; grp.add(arrow);
    grp.position.copy(V(x, y, z)); grp.userData.arrow = arrow; grp.traverse(o => o.frustumCulled = false); scene.add(grp); return grp;
  };
  const outside = { x: ex + 1.85, y: ENT.y + 1.5 }, inUnit = { x: UNIT.x1 - 1.0, y: UNIT.y0 + 1.0 };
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
    paved: (x, y) => { const d = (a, b2) => { const dx = b2[0] - a[0], dy = b2[1] - a[1], u = Math.max(0, Math.min(1, ((x - a[0]) * dx + (y - a[1]) * dy) / (dx * dx + dy * dy))); return Math.hypot(x - a[0] - dx * u, y - a[1] - dy * u); }; return (y > ENT.y && y < SITE.py1 + 0.6 && x > ENT.x0 && x < SITE.end[0] + 1) || d(SITE.end, SITE.apex) < 1.0 || d(SITE.apex, SITE.bL) < 0.75 || d(SITE.apex, SITE.bR) < 0.75 || (Math.abs(x - SITE.cx) < 0.8 && y > SITE.sw1 && y < SITE.curb); },
    shell, unit: U, lobby: L, entrance: outside, unitSpawn: { x: (x0 + kx) / 2 + 1.2, y: (y0 + y1) / 2 - 0.4, z: uz }, uz, state, ed, CATALOG, items,
    update(player, dt, t) {
      for (const m of [m1, m2]) { m.userData.arrow.position.y = 1.6 + Math.sin(t * 3) * 0.12; m.userData.arrow.rotation.y += dt * 2; }
      if (player.mode !== 'walk' && player.mode !== 'skate') return null;
      const cd = (api._cool = Math.max(0, (api._cool || 0) - dt));
      if (cd > 0) return null;
      if (!state.inside && Math.hypot(player.p.x - outside.x, player.p.y - outside.y) < 0.8 && Math.abs(player.z - m1.position.y) < 1.2) { api.enter(player); return 'enter'; }
      if (state.inside && Math.hypot(player.p.x - m2.position.x, -player.p.y - m2.position.z) < 0.7 && player.z > uz - 1) { api.exit(player); return 'exit'; }
      return null;
    },
    enter(player) { state.inside = true; api._cool = 1.2; shell.visible = false; U.visible = true; m2.visible = true; player.mode = 'walk'; player.sub = 'ground'; player.spawn(api.unitSpawn.x, api.unitSpawn.y, Math.PI - 0.45); player.z = uz; },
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
  api.lit = lit; api.litLights = litL; api.cars = api_cars;
  return api;
}
