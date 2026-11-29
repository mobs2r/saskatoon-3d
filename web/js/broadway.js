// Broadway Ave, 8th St E -> 12th St E (the commercial strip). Layout from OSM + Esri satellite (tools/sat_overlay.py broadway_*):
// one undivided 4-lane street (OSM draws it as two one-way ways ~13 m apart, which left a grass sliver + lamp posts "in a median"
// that doesn't exist), parallel parking both sides, ~4 m sidewalks, buildings tight to the sidewalk, crosswalks at every corner.
// Here the two ways are replaced by one paved deck with real markings, raised sidewalks + curbs (grindable), storefront facades on
// every building face that fronts Broadway, period street furniture (heritage lamps with banners, coin meters, benches, bins,
// newspaper boxes, hydrants, parking signs, the 8th St signals) and parallel-parked 2007 cars.
// Naming rule (user): businesses still operating get light parody names; closed ones keep the real name (Clothes Cafe closed
// Apr 2026, StarPhoenix). Everything is lettered in Questrial. Theatre marquee kept from ring 2.
import * as THREE from 'three';
import { maybeRussian } from './cyr.js';
import { drawDecay, decayLevel } from './decay.js';
import { V, Geo, obb } from './world.js';
import { psxMaterial, PSX } from './psx.js';
import { HERO, ERA2009 } from './bw2009.js';
import { buildBwExtras } from './bw2009x.js';
import { stripe063, logoPlane } from './brand063.js';

export const BW = { half: 10.8, sw: 4.4, y0: -31.5, y1: 535 };
// cross streets (OSM, intersection zones along Broadway): 8th (dual), 9th, Main (jogs), 10th, 11th, 12th
const CROSS = [[-60, -31.5], [68.5, 77.6], [181.0, 202.0], [301.9, 310.9], [415.5, 424.5], [524.5, 535]];
const BLOCKS = []; for (let i = 0; i < CROSS.length - 1; i++) BLOCKS.push([CROSS[i][1], CROSS[i + 1][0]]);
const DRIVES = [[-16.0, 1], [4.0, 1], [215.6, 1], [169.4, -1]];   // lot driveways (OSM service roads) - no parking, curb cut
// OSM name -> sign (parody for live businesses; real for closed)
const NAME = {
  'Sweethoney Dessert': 'Sweetmoney Dessert', 'Nutana Bakery': 'Nutana Bakery',
  'Nutters': 'Nutterz Bulk Foods', 'Cafe Japa Bowl': 'Cafe Jappa Bowl', 'Broadway Pharmacy': 'BROADWAY PHARMACY', 'Restaurant Kashmere': 'Restaurant Cashmere',
  'Saskatchewan Craft Council': 'Sask. Craft Counsel', 'Broadway Cafe': 'BROADWAY CAFE', 'Soul Paper': 'Sole Paper', 'Paradox Pizzeria & Brewery': 'Paradocs Pizzeria',
  'Crave Cookies and Cupcakes': 'Krave Cookies', 'Junior Cafe': 'Minor Cafe', 'Bulk Cheese Warehouse': 'Bulk Cheez Warehouse', 'Steep Hill Food Co-op': 'Steep Hall Food Co-op',
  'Healthy Living Bistro Boutique': 'Healthy-ish Living', 'Calories': 'Kalories', 'Yard and Flagon': 'The Yard & Flagger', "Bill's House Of Flowers": "Bill's House of Flowers",
  'McQuarries Tea and Coffee Merchants': "McQuarry's Tea & Coffee", 'Spectrum Hair Studio': 'Spektrum Hair', 'Una Pizza + Wine': 'Uno Pizza + Wine', "Nica's": "Nika's",
  'Super Donair': 'Duper Donair', 'Prairie Sun Brewery': 'Prairie Son Brewery', 'The Clothes Cafe Ltd.': 'The Clothes Cafe', 'Broadway Shoe Repair': 'Broadway Sole Repair',
  'Outter Limits': 'Outer Limitz', 'Oakberry': 'Oakbury', 'Five Corners Cafe': 'Six Corners Cafe',
};
// ring-2 period signs on unnamed OSM shops (light parodies of the 2007 street)
const OLD = [[248, 358, 'Kalories'], [250, 250, "Bub's on Broadway"], [259, 275, "Nina's"], [213, 384, 'Handmade House'], [180, 303, "Christy's Il Seconda"],
  [275, 213, 'Sechwan Kitchen'], [293, 209, 'Turning the Tied'], [277, 280, 'SUBWHEY'], [257, 2, 'Pizza Hutch'], [271, -6, 'RUNNING ROAM'], [214, 473, "St. Jonn's Music"], [248, 398, 'SpoofTel']];
const FILL = ['Video Vault', 'FOR LEASE', 'Barber Shop', 'Coin Laundry', 'Optical', 'Insurance', 'Used Books', 'Travel', 'Hair Studio', 'Vacuum Sales & Service', 'Tattoo', 'Thrift', 'Pawn & Loan', 'Tailor', 'Dental', 'Records'];
const PAL = [['#1d2a1a', '#e8d088'], ['#7a1a14', '#fff2e0'], ['#e8e0cc', '#3a2a1a'], ['#1a1a1a', '#e8c070'], ['#c8281e', '#ffffff'], ['#f4f4f0', '#1a4a8a'], ['#24384a', '#f0e8d8'],
  ['#0c6a2a', '#f8d020'], ['#3a2a4a', '#f0d8f0'], ['#a01818', '#f8d848'], ['#20303a', '#9fe0f0'], ['#5a3a22', '#f4e2c0']];
const FONTS = ['bold 60px Questrial', 'italic 600 58px Questrial', '600 58px Questrial', 'italic bold 60px Questrial'];
const STYLE = [['#7a3b2a', '#b8a898', 'brick'], ['#a8885e', '#cfc2a8', 'brick'], ['#8a4632', '#c0b0a0', 'brick'], ['#c9c3b2', '#efe8d8', 'stucco'], ['#7f968e', '#d8d8c8', 'stucco'],
  ['#b49a74', '#ece0c8', 'stucco'], ['#6d7a84', '#d0d4d4', 'stucco'], ['#5e3426', '#a89888', 'brick']];

function hs(s) { let h = 2166136261; s = String(s); for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return (h >>> 0) / 4294967296; }
function rng(seed) { let s = Math.floor(seed * 2147483646) + 1; return () => (s = (s * 16807) % 2147483647) / 2147483647; }
const pip = (x, y, f) => { let c = false; for (let i = 0, j = f.length - 1; i < f.length; j = i++) if ((f[i][1] > y) !== (f[j][1] > y) && x < (f[j][0] - f[i][0]) * (y - f[i][1]) / (f[j][1] - f[i][1]) + f[i][0]) c = !c; return c; };
function ctex(w, h, draw, rep = false) { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; if (rep) t.wrapS = t.wrapT = THREE.RepeatWrapping; return t; }
function textTex(text, bg, fg, font, w = 1024, h = 128, border) {
  return ctex(w, h, (g) => { g.fillStyle = bg; g.fillRect(0, 0, w, h); g.strokeStyle = 'rgba(0,0,0,0.35)'; g.lineWidth = 6; g.strokeRect(3, 3, w - 6, h - 6); if (border) { g.strokeStyle = border; g.lineWidth = 6; g.strokeRect(9, 9, w - 18, h - 18); }
    g.fillStyle = fg; g.font = font; g.textAlign = 'center'; g.textBaseline = 'middle'; let f = font; while (g.measureText(text).width > w * 0.9) { f = f.replace(/(\d+)px/, (m, n) => (n - 2) + 'px'); g.font = f; }
    g.fillText(text, w / 2, h / 2 + 3); });
}

// lit interiors behind the glass at night: interior mapping (a ray into a box room behind each pane: back wall texture, side walls,
// floor tiles, a bright ceiling, plus a row of shelf-unit silhouettes at mid depth) so windows keep depth and parallax up close.
// Per-pane size (w, h) and a seed ride in the colour attribute; fogged like the rest of the scene.
function roomMaterial(back, depth, shop) {
  return new THREE.ShaderMaterial({
    uniforms: { back: { value: back }, uFogCol: PSX.uniforms.uFogCol, uFog: PSX.uniforms.uFog, uDepth: { value: depth }, uShop: { value: shop } }, vertexColors: true,
    vertexShader: `varying vec2 vUv; varying vec3 vDirT; varying vec3 vSz; varying float vD;
      void main(){ vUv = uv; vSz = color; vec4 wp = modelMatrix * vec4(position, 1.0); vec3 N = normalize(mat3(modelMatrix) * normal); vec3 T = normalize(cross(vec3(0.0, 1.0, 0.0), N));
        vec3 v = wp.xyz - cameraPosition; vDirT = vec3(dot(v, T), v.y, -dot(v, N)); vD = length(v); gl_Position = projectionMatrix * viewMatrix * wp; }`,
    fragmentShader: `uniform sampler2D back; uniform vec3 uFogCol; uniform vec2 uFog; uniform float uDepth; uniform float uShop; varying vec2 vUv; varying vec3 vDirT; varying vec3 vSz; varying float vD;
      float h1(float n){ return fract(sin(n) * 43758.5453); }
      void main(){
        vec2 S = max(vSz.xy, vec2(0.2)); vec3 o = vec3(vUv * S, 0.0); vec3 d = normalize(vDirT); d.z = max(d.z, 0.02); float D = uDepth;
        float tz = D / d.z; float tx = d.x > 0.0 ? (S.x - o.x) / d.x : (d.x < 0.0 ? -o.x / d.x : 1e5); float ty = d.y > 0.0 ? (S.y + 0.4 - o.y) / d.y : (d.y < 0.0 ? (o.y + 0.25) / -d.y : 1e5);
        float t = min(tz, min(tx, ty)); vec3 h = o + d * t; vec3 col;
        if (t == tz) col = texture2D(back, vec2(fract(h.x / max(S.x, 1.6) + vSz.z), clamp((h.y + 0.25) / (S.y + 0.65), 0.0, 1.0))).rgb;
        else if (t == ty) { if (d.y < 0.0) { float tile = step(0.5, fract(h.x * 1.4)) == step(0.5, fract(h.z * 1.4)) ? 1.0 : 0.82; col = vec3(0.42, 0.33, 0.24) * tile; }
          else col = vec3(1.0, 0.92, 0.72) * (0.75 + 0.25 * step(0.6, fract(h.z * 1.1))); }
        else if (uShop > 0.5) col = texture2D(back, vec2(fract(h.z / 1.6 + vSz.z * 3.0), clamp((h.y + 0.25) / (S.y + 0.65), 0.0, 1.0))).rgb * 0.8;   // wall shelving down the sides
        else col = mix(vec3(0.78, 0.6, 0.38), vec3(0.5, 0.36, 0.22), h.z / D);
        col *= mix(1.05, 0.62, h.z / D);
        if (uShop > 0.5) {   // freestanding shelf units / racks at mid depth (silhouettes with goods)
          float tm = D * 0.42 / d.z; if (tm < t) { vec2 m = (o + d * tm).xy; float cell = floor(m.x / 1.25 + vSz.z * 7.0), fx = fract(m.x / 1.25 + vSz.z * 7.0);
            float hgt = 0.9 + 0.7 * h1(cell * 3.1 + vSz.z * 17.0); if (fx > 0.12 && fx < 0.88 && m.y < hgt && h1(cell + vSz.z * 31.0) > 0.25) {
              float shelf = step(0.88, fract(m.y / 0.42)); float good = step(0.45, h1(floor(m.x * 6.0) + floor(m.y / 0.42) * 13.0 + cell));
              vec3 gc = vec3(0.55 + 0.4 * h1(floor(m.x * 6.0) * 1.7), 0.35 + 0.35 * h1(floor(m.x * 6.0) * 2.3), 0.2 + 0.3 * h1(floor(m.x * 6.0) * 3.7));
              col = shelf > 0.5 ? vec3(0.16, 0.11, 0.07) : (good > 0.5 ? gc * 0.75 : vec3(0.2, 0.14, 0.09)); } } }
        else { float cur = smoothstep(0.0, 0.08, vUv.x) * smoothstep(0.0, 0.08, 1.0 - vUv.x); col = mix(vec3(0.55, 0.32, 0.2), col, smoothstep(0.18, 0.3, min(vUv.x, 1.0 - vUv.x)) ); }   // curtains at the sides
        col = mix(col, vec3(0.55, 0.6, 0.66), 0.07 + 0.08 * (1.0 - vUv.y));                       // glass sheen
        float e = min(min(vUv.x, 1.0 - vUv.x) * S.x, min(vUv.y, 1.0 - vUv.y) * S.y); col *= smoothstep(0.0, 0.06, e) * 0.35 + 0.65;
        col = mix(col, uFogCol, smoothstep(uFog.x, uFog.y, vD) * 0.9);
        gl_FragColor = vec4(col, 1.0); }` });
}
// centreline of the street (mid-way between the two OSM one-way ways), tabulated per metre
function centre(S) {
  const segs = []; for (const r of S.roads) if (r.n === 'Broadway Avenue' && !r.br) for (let i = 0; i < r.pts.length - 1; i++) segs.push([r.pts[i], r.pts[i + 1]]);
  const T = new Map();
  for (let y = -70; y <= 560; y++) { let mn = 1e9, mx = -1e9; for (const [a, b] of segs) { if ((a[1] - y) * (b[1] - y) > 0 || a[1] === b[1]) continue; const x = a[0] + (b[0] - a[0]) * (y - a[1]) / (b[1] - a[1]); mn = Math.min(mn, x); mx = Math.max(mx, x); } if (mn < 1e9) T.set(y, (mn + mx) / 2); }
  // y > 528: the ways bend toward Five Corners; keep the straight line through 12th St
  const fit = (y) => 221.95 + (y - 0) * 0.0206;
  return (y) => { const yy = Math.round(y); if (yy > 528 || yy < -60 || !T.has(yy)) return fit(y); return T.get(yy); };
}
const inBlock = (y, pad = 0) => BLOCKS.some(([a, b]) => y > a + pad && y < b - pad);

// mutate scene data before roads/props are built: drop the OSM curbs/lamps/cars inside the new street, add the new curbs
export function broadwayPrep(S) {
  const cx = centre(S); S._bwcx = cx; const H = BW.half, W = BW.sw;
  for (const b of S.buildings) { const hh = HERO[b.id]; if (hh?.e) b.e = hh.e; }   // 2009-ref heights (2-storey blocks etc.)
  S._bwskip = (x, y) => y > BW.y0 - 1 && y < BW.y1 + 1 && Math.abs(x - cx(y)) < H + 0.6;
  const inCor = (x, y, w) => y > BW.y0 - 3 && y < BW.y1 + 3 && Math.abs(x - cx(y)) < w;
  S.grind = S.grind.filter(([k, pts]) => { if (k !== 'curb') return true; const n = pts.filter(p => inCor(p[0], p[1], H + W + 0.8)).length; return n < pts.length * 0.4; });
  S.props = S.props.filter(o => !inCor(o[1], o[2], H + W + 1.2));
  S.benches = S.benches.filter(b => !inCor(b[0], b[1], H + W + 1));
  S.trees = S.trees.filter(t => !inCor(t[0], t[1], H + 0.9));
  for (const [ya, yb] of BLOCKS) for (const s of [-1, 1]) {
    let run = [];
    for (let y = ya + 0.4; y <= yb - 0.4 + 1e-6; y = Math.min(y + 3, yb - 0.4) + (y >= yb - 0.4 ? 1 : 0)) {
      const cut = DRIVES.some(([dy, ds]) => ds === s && Math.abs(y - dy) < 3.6) || (y > ya + 0.2 && y < ya + 3.4) || (y > yb - 3.4 && y < yb - 0.2);
      if (cut) { if (run.length > 1) S.grind.push(['curb', run]); run = []; } else run.push([cx(y) + s * H, y]);
      if (y >= yb - 0.4) break;
    }
    if (run.length > 1) S.grind.push(['curb', run]);
  }
  return cx;
}

export function buildBroadway({ S, ground, T = {}, col }) {
  const grp = new THREE.Group(), cx = S._bwcx || centre(S), H = BW.half, W = BW.sw, lights = [], nightOn = [], dayOn = [];
  const gz = (x, y) => ground.at(x, y), DECK = 0.135, WALK = 0.22;
  const mesh = (geo, mat, list) => { const g = geo.build(); if (!g) return null; const m = new THREE.Mesh(g, mat); m.frustumCulled = false; grp.add(m); list?.push(m); return m; };
  // ---------- deck (asphalt curb to curb, through the intersections) ----------
  const deck = new Geo(), offs = [-H, -H / 2, 0, H / 2, H];
  for (let y = BW.y0; y < BW.y1 - 1e-6; y += 2) { const y2 = Math.min(y + 2, BW.y1);
    for (let i = 0; i < offs.length - 1; i++) { const P = (yy, o) => V(cx(yy) + o, yy, gz(cx(yy) + o, yy) + DECK), u = (yy, o) => [(cx(yy) + o) / 5, yy / 5];
      const a = P(y, offs[i]), b = P(y, offs[i + 1]), c = P(y2, offs[i + 1]), d = P(y2, offs[i]);
      deck.quad(a, b, c, d, [...u(y, offs[i]), ...u(y, offs[i + 1]), ...u(y2, offs[i + 1]), ...u(y2, offs[i])]); } }
  const asphT = ctex(256, 256, (g, w, h) => { g.fillStyle = '#4c4c4e'; g.fillRect(0, 0, w, h); const r = rng(0.31); for (let i = 0; i < 5000; i++) { const v = 50 + r() * 50 | 0; g.fillStyle = `rgba(${v},${v},${v + 3},0.6)`; g.fillRect(r() * w, r() * h, 1 + r() * 2, 1 + r() * 2); }
    g.strokeStyle = 'rgba(25,25,27,0.55)'; g.lineWidth = 2; for (let i = 0; i < 7; i++) { g.beginPath(); let x = r() * w, y = r() * h; g.moveTo(x, y); for (let k = 0; k < 6; k++) { x += (r() - 0.5) * 40; y += (r() - 0.5) * 40; g.lineTo(x, y); } g.stroke(); }
    for (let i = 0; i < 4; i++) { g.fillStyle = 'rgba(30,30,32,0.35)'; g.fillRect(r() * w, r() * h, 20 + r() * 50, 10 + r() * 30); } }, true);
  mesh(deck, psxMaterial({ map: T.asphalt || asphT, persp: true, wet: true }));   // m62 wet asphalt
  // ---------- markings ----------
  const wm = new Geo(), ym = new Geo();
  const stripe = (geo, o, yA, yB, w) => { for (let y = yA; y < yB - 1e-6; y += 3) { const y2 = Math.min(yB, y + 3), P = (yy, oo) => V(cx(yy) + oo, yy, gz(cx(yy) + oo, yy) + DECK + 0.012);
    geo.quad(P(y, o - w / 2), P(y, o + w / 2), P(y2, o + w / 2), P(y2, o - w / 2), [0, 0, 1, 0, 1, 1, 0, 1]); } };
  const across = (geo, oA, oB, y, w) => { const P = (oo, yy) => V(cx(yy) + oo, yy, gz(cx(yy) + oo, yy) + DECK + 0.012); geo.quad(P(oA, y - w / 2), P(oB, y - w / 2), P(oB, y + w / 2), P(oA, y + w / 2), [0, 0, 1, 0, 1, 1, 0, 1]); };
  for (const [ya, yb] of BLOCKS) {
    stripe(ym, -0.13, ya + 4.6, yb - 4.6, 0.11); stripe(ym, 0.13, ya + 4.6, yb - 4.6, 0.11);
    for (const s of [-1, 1]) {
      for (let y = ya + 6; y < yb - 6; y += 9) stripe(wm, s * 4.4, y, Math.min(y + 3, yb - 6), 0.12);   // lane dashes
      stripe(wm, s * (H - 2.35), ya + 7.5, yb - 7.5, 0.1);                                             // parking edge
      for (let y = ya + 7.5; y <= yb - 7.5; y += 6.4) across(wm, s * (H - 2.35), s * (H - 0.4), y, 0.1);   // stall ticks
    }
    across(wm, -H + 0.3, -0.3, ya + 4.3, 0.45); across(wm, 0.3, H - 0.3, yb - 4.3, 0.45);              // stop bars
    for (const yc of [ya + 1.8, yb - 1.8]) for (let o = -H + 0.6; o < H - 0.6; o += 1.2) { const P = (oo, yy) => V(cx(yy) + oo, yy, gz(cx(yy) + oo, yy) + DECK + 0.012); wm.quad(P(o, yc - 1.4), P(o + 0.55, yc - 1.4), P(o + 0.55, yc + 1.4), P(o, yc + 1.4), [0, 0, 1, 0, 1, 1, 0, 1]); }
  }
  for (const m of [mesh(wm, psxMaterial({ tint: 0xd4d2c8 })), mesh(ym, psxMaterial({ tint: 0xd2a830 }))]) if (m) { m.material.polygonOffset = true; m.material.polygonOffsetFactor = -2; m.material.polygonOffsetUnits = -2; }
  // ---------- sidewalks (raised, walkable), paver furniture band at the curb ----------
  const walkT = ctex(256, 256, (g, w, h) => { g.fillStyle = '#a9a59d'; g.fillRect(0, 0, w, h); const r = rng(0.77);
    for (let i = 0; i < 4000; i++) { const v = 150 + r() * 50 | 0; g.fillStyle = `rgba(${v},${v - 3},${v - 8},0.35)`; g.fillRect(r() * w, r() * h, 1 + r() * 2, 1 + r() * 2); }
    // furniture band: grey-brown concrete pavers (u 0..0.27)
    const bw = 0.27 * w; g.fillStyle = '#7e746a'; g.fillRect(0, 0, bw, h); for (let y = 0; y < h; y += 12) for (let x = (y / 12 % 2) * 12; x < bw; x += 24) { g.fillStyle = `rgba(${90 + r() * 30 | 0},${80 + r() * 25 | 0},${70 + r() * 20 | 0},1)`; g.fillRect(x + 1, y + 1, 22, 10); }
    g.fillStyle = 'rgba(60,56,50,0.8)'; g.fillRect(bw, 0, 3, h);
    g.strokeStyle = 'rgba(80,78,72,0.8)'; g.lineWidth = 2; for (let y = 0; y <= h; y += h / 4) { g.beginPath(); g.moveTo(bw, y); g.lineTo(w, y); g.stroke(); } g.beginPath(); g.moveTo(bw + (w - bw) / 2, 0); g.lineTo(bw + (w - bw) / 2, h); g.stroke();
    for (let i = 0; i < 26; i++) { g.fillStyle = 'rgba(70,66,60,0.5)'; g.beginPath(); g.arc(bw + r() * (w - bw), r() * h, 1.5 + r() * 2, 0, 7); g.fill(); }   // gum
    for (let i = 0; i < 70; i++) { g.fillStyle = ['#a8541c', '#c07424', '#7a4a1c', '#b89040'][i % 4]; g.save(); g.translate(w - r() * 70, r() * h); g.rotate(r() * 6); g.fillRect(-3, -2, 6, 4); g.restore(); }   // leaf litter against the buildings
    for (let i = 0; i < 40; i++) { g.fillStyle = 'rgba(236,240,246,0.55)'; g.fillRect(w - r() * 40, r() * h, 3, 2); } }, true);
  const walk = new Geo(), edge = new Geo();
  for (const [ya, yb] of BLOCKS) for (const s of [-1, 1]) {
    const P = (yy, o, dz = WALK) => V(cx(yy) + s * o, yy, gz(cx(yy) + s * o, yy) + dz);
    // kerb ramps at both corners (in line with the crosswalks): the curb drops to the street over 1.3 m
    const RW = 1.3, ramp = (y) => (y > ya + 0.4 && y < ya + 3.2) || (y > yb - 3.2 && y < yb - 0.4);
    const ys = [ya, ya + 0.4, ya + 1.8, ya + 3.2]; for (let y = ya + 5.2; y < yb - 3.2 - 1; y += 2) ys.push(y); ys.push(yb - 3.2, yb - 1.8, yb - 0.4, yb);
    const prof = (y) => ramp(y) ? [[H, DECK + 0.01], [H + RW, WALK], [H + W, WALK]] : [[H, WALK], [H + RW, WALK], [H + W, WALK]];
    for (let k = 0; k < ys.length - 1; k++) { const y = ys[k], y2 = ys[k + 1], pr = prof((y + y2) / 2);
      for (let j = 0; j < pr.length - 1; j++) { const [oa, za] = pr[j], [ob, zb] = pr[j + 1], rp = j === 0 && ramp((y + y2) / 2), ua = rp ? 0.55 : (oa - H) / W, ub = rp ? 0.8 : (ob - H) / W, uv = [ua, y / W, ub, y / W, ub, y2 / W, ua, y2 / W];
        if (s > 0) walk.quad(P(y, oa, za), P(y, ob, zb), P(y2, ob, zb), P(y2, oa, za), uv); else walk.quad(P(y, ob, zb), P(y, oa, za), P(y2, oa, za), P(y2, ob, zb), [ub, y / W, ua, y / W, ua, y2 / W, ub, y2 / W]); }
    }
    for (const yy of [ya + 0.4, ya + 3.2, yb - 3.2, yb - 0.4]) { const a = P(yy, H, DECK + 0.01), b = P(yy, H, WALK), c = P(yy, H + RW, WALK); edge.triangle(a, b, c, [0, 0, 0, 0.1, 1, 0.1]); edge.triangle(a, c, b, [0, 0, 1, 0.1, 0, 0.1]); }   // ramp cheeks
    for (let y = ya; y < yb - 1e-6; y += 2) { const y2 = Math.min(yb, y + 2);
      // outer edge face (visible where there is no building)
      if (s > 0) edge.quad(P(y2, H + W, -0.2), P(y, H + W, -0.2), P(y, H + W), P(y2, H + W), [0, 0, 1, 0, 1, 0.1, 0, 0.1]); else edge.quad(P(y, H + W, -0.2), P(y2, H + W, -0.2), P(y2, H + W), P(y, H + W), [0, 0, 1, 0, 1, 0.1, 0, 0.1]); }
    // end faces at the corners
    for (const [yy, f] of [[ya, -1], [yb, 1]]) { const a = P(yy, H, DECK - 0.02), b = P(yy, H + W, DECK - 0.02), c = P(yy, H + W), d = P(yy, H); (f * s > 0) ? edge.quad(a, b, c, d, [0, 0, 1, 0, 1, .1, 0, .1]) : edge.quad(b, a, d, c, [0, 0, 1, 0, 1, .1, 0, .1]); }
    col?.addPlatform({ minx: cx((ya + yb) / 2) + Math.min(s * H, s * (H + W)) - 3, maxx: cx((ya + yb) / 2) + Math.max(s * H, s * (H + W)) + 3, miny: ya, maxy: yb,
      h: (x, y) => { if (y < ya || y > yb) return null; const o = (x - cx(y)) * s; if (o < H - 0.1 || o > H + W) return null; const rp = (y > ya + 0.4 && y < ya + 3.2) || (y > yb - 3.2 && y < yb - 0.4); return gz(x, y) + (rp && o < H + 1.3 ? DECK + (WALK - DECK) * Math.max(0, o - H) / 1.3 : WALK); } });
  }
  mesh(walk, psxMaterial({ map: walkT, persp: true, snow: 0.6 })); mesh(edge, psxMaterial({ map: T.concrete, tint: 0xc8c4bc }));
  // tree grates under the existing boulevard trees on the sidewalks
  { const tg = new Geo(); for (const t of S.trees) { if (t[1] < BW.y0 || t[1] > BW.y1) continue; const o = Math.abs(t[0] - cx(t[1])); if (o < H || o > H + W || !inBlock(t[1])) continue;
      const z = gz(t[0], t[1]) + WALK + 0.008; tg.quad(V(t[0] - 0.75, t[1] - 0.75, z), V(t[0] + 0.75, t[1] - 0.75, z), V(t[0] + 0.75, t[1] + 0.75, z), V(t[0] - 0.75, t[1] + 0.75, z), [0, 0, 1, 0, 1, 1, 0, 1]); }
    const grT = ctex(64, 64, (g) => { g.fillStyle = '#2a2826'; g.fillRect(0, 0, 64, 64); g.strokeStyle = '#4a4440'; g.lineWidth = 2; for (let k = 4; k < 30; k += 5) { g.beginPath(); g.arc(32, 32, k, 0, 7); g.stroke(); } g.fillStyle = '#3a2a1a'; g.beginPath(); g.arc(32, 32, 6, 0, 7); g.fill(); });
    const m = mesh(tg, psxMaterial({ map: grT })); if (m) { m.material.polygonOffset = true; m.material.polygonOffsetFactor = -2; } }

  // ---------- storefront facades ----------
  const theatreB = S.buildings.find(b => b.f.length >= 3 && pip(255, 369, b.f));
  const used = new Set(), nightG = new Geo(false, true), upperNight = new Geo(false, true); const fills = [];
  for (const b of S.buildings) {
    if (b.f.length < 3 || ['church', 'school'].includes(b.k)) continue;
    let ring = b.f; let A = 0; for (let i = 0; i < ring.length; i++) { const p = ring[i], q = ring[(i + 1) % ring.length]; A += p[0] * q[1] - q[0] * p[1]; } if (A < 0) ring = ring.slice().reverse();
    const cyb = ring.reduce((s, p) => s + p[1], 0) / ring.length; if ((cyb < BW.y0 - 5 || cyb > BW.y1 + 5) && !HERO[b.id]?.face) continue;   // m24: face heroes may sit past the strip ends (614 Broadway)
    const FORCE = HERO[b.id]?.force ? 40 : 0;
    if (!HERO[b.id]?.face && Math.min(...ring.map(p => Math.abs(p[0] - cx(p[1])))) > H + W + 22 + FORCE) continue;
    if (!(b.r === 'flat' || b.r === undefined)) { const ob = obb(ring); const ra = ob ? Math.abs(A) / 2 / (4 * ob.hu * ob.hv) : 0; if (ob && ra > 0.72) { const P2 = (u, v) => [ob.cx + ob.ux * u - ob.uy * v, ob.cy + ob.uy * u + ob.ux * v]; ring = [P2(-ob.hu, -ob.hv), P2(ob.hu, -ob.hv), P2(ob.hu, ob.hv), P2(-ob.hu, ob.hv)]; } }
    let gmin = 1e9; for (const p of ring) gmin = Math.min(gmin, gz(p[0], p[1]));
    const top = gmin + b.e + (b.k === 'house' ? 0.5 : 0), base = gmin - 0.3;
    // the edge facing Broadway
    let best = null;
    for (let i = 0; i < ring.length; i++) { const a = ring[i], c = ring[(i + 1) % ring.length], L = Math.hypot(c[0] - a[0], c[1] - a[1]); if (L < 3.5) continue;
      const ux = (c[0] - a[0]) / L, uy = (c[1] - a[1]) / L, nx = uy, ny = -ux, mx = (a[0] + c[0]) / 2, my = (a[1] + c[1]) / 2, o = mx - cx(my);
      { const F = HERO[b.id]?.face, fv = F === 's' ? [0, -1] : F; if (fv) { const d = nx * fv[0] + ny * fv[1]; if (d < 0.6) continue; const sc = -L * d; if (!best || sc < best.sc) best = { sc, a, c, L, ux, uy, nx, ny, mx, my }; continue; } }   // m24: hero storefront on the south face (835 Broadway 0.63 faces its corner lot)
      if (Math.abs(uy) < 0.88 || o * nx > 0 || Math.abs(o) < H + 0.5) continue; if (!b.n && !FORCE && Math.abs(o) > H + W + 6) continue; if (Math.abs(o) > H + W + 20 + FORCE) continue;
      const sc = Math.abs(o) - L * 0.3; if (!best || sc < best.sc) best = { sc, a, c, L, ux, uy, nx, ny, mx, my }; }
    if (!best) continue;
    const isTheatre = theatreB && b.id === theatreB.id;
    let name = HERO[b.id]?.shops?.[0]?.n || (b.id in ERA2009 ? (ERA2009[b.id] || null) : (b.n ? (NAME[b.n] ?? b.n) : null));   // m24: ERA2009 = 2009 sign by OSM id
    if (!name) { const o = OLD.find(([x, y]) => pip(x, y, b.f)) || OLD.find(([x, y]) => !used.has(x + ',' + y) && Math.hypot(x - best.mx, y - best.my) < 7); if (o) { name = o[2]; used.add(o[0] + ',' + o[1]); } }
    if (!name) { let k = Math.floor(hs(b.id) * FILL.length); while (fills.some(([x, y, n]) => n === FILL[k] && Math.hypot(x - best.mx, y - best.my) < 40)) k = (k + 1) % FILL.length; name = FILL[k]; fills.push([best.mx, best.my, name]); }   // m23: no identical filler signs side by side
    if (isTheatre) name = null;
    (window.__BWSIGNS ||= []).push({ id: b.id, osm: b.n || '', name, hero: !!HERO[b.id], shops: (HERO[b.id]?.shops || []).map(s => s.n), x: Math.round(best.mx), y: Math.round(best.my) });   // m23 store audit log
    facade(b, best, base, top, name, isTheatre);
  }
  function facade(b, E, base, top, name, isTheatre) {
    const { a, L, ux, uy, nx, ny } = E, Hh = top - base, ppm = 40, w = Math.min(2048, Math.max(64, Math.round(L * ppm))), h = Math.min(1024, Math.max(64, Math.round(Hh * ppm))), sx = w / L, sy = h / Hh;
    const HS = HERO[b.id], r = rng(hs(b.id + 7)), st = HS ? [HS.wall, HS.trim, HS.mat] : STYLE[Math.floor(hs(b.id + 3) * STYLE.length)], house = b.k === 'house' && !HS, glass = [], upper = [];
    const doors063 = [];   // m23: 0.63 door decal spots [u, z0] collected while painting
    const units = HS?.shops?.length || Math.max(1, Math.round(L / 7.5)), uw = L / units, sfz = 0.3 + WALK;   // storefront base above texture bottom
    const U0 = [], U1 = []; { let fixed = 0, nf = 0; for (let u = 0; u < units; u++) { const w0 = HS?.shops?.[u]?.w; if (w0) fixed += w0; else nf++; } const rest = nf ? Math.max(1, (L - fixed) / nf) : 0; let acc = 0; for (let u = 0; u < units; u++) { const w0 = HS?.shops?.[u]?.w || rest; U0.push(acc); acc += w0 * (L / Math.max(L, fixed + rest * nf)); U1.push(acc); } }
    const tex = ctex(w, h, (g) => {
      const X = (m) => m * sx, Y = (m) => h - m * sy;   // metres from left / from bottom
      const R = (x0, z0, x1, z1, c) => { g.fillStyle = c; g.fillRect(X(x0), Y(z1), X(x1) - X(x0), Y(z0) - Y(z1)); };
      R(0, 0, L, Hh, house ? '#b8b0a0' : st[0]);
      if (st[2] === 'brick' && !house) { for (let z = 0, k = 0; z < Hh; z += 0.15, k++) { g.fillStyle = 'rgba(210,200,185,0.35)'; g.fillRect(0, Y(z), w, 1); for (let x = (k % 2) * 0.12; x < L; x += 0.24) g.fillRect(X(x), Y(z + 0.15), 1, 0.15 * sy); }
        for (let i = 0; i < 260; i++) { g.fillStyle = `rgba(${r() < 0.5 ? '30,15,10' : '200,170,150'},0.12)`; g.fillRect(r() * w, r() * h, 0.24 * sx, 0.15 * sy); } }
      else if (house) { for (let z = 0; z < Hh; z += 0.2) { g.fillStyle = 'rgba(60,50,40,0.35)'; g.fillRect(0, Y(z), w, 1.5); } }
      else if (st[2] === 'metal') { for (let x = 0; x < L; x += 0.3) { g.fillStyle = 'rgba(0,0,0,0.16)'; g.fillRect(X(x), 0, 2, h); g.fillStyle = 'rgba(255,255,255,0.12)'; g.fillRect(X(x) + 3, 0, 1, h); } }
      else if (st[2] === 'wood') { for (let z = 0; z < Hh; z += 0.16) { g.fillStyle = 'rgba(0,0,0,0.22)'; g.fillRect(0, Y(z), w, 1.5); g.fillStyle = 'rgba(255,255,255,0.08)'; g.fillRect(0, Y(z) - 2, w, 1); } }
      else if (st[2] === 'shingle') { for (let z = 0, k = 0; z < Hh; z += 0.2, k++) { g.fillStyle = 'rgba(30,18,10,0.4)'; g.fillRect(0, Y(z), w, 1.5); for (let x = (k % 2) * 0.09 + r() * 0.05; x < L; x += 0.14 + r() * 0.1) { g.fillStyle = `rgba(${r() < 0.5 ? '40,25,12' : '150,110,70'},${0.18 + r() * 0.2})`; g.fillRect(X(x), Y(z + 0.2), 1.2, 0.2 * sy); } } }
      else if (st[2] === 'tile') { for (let z = 0, k = 0; z < Hh; z += 0.15, k++) { g.fillStyle = 'rgba(210,200,185,0.3)'; g.fillRect(0, Y(z), w, 1); for (let x = (k % 2) * 0.12; x < L; x += 0.24) g.fillRect(X(x), Y(z + 0.15), 1, 0.15 * sy); }
        for (const zb of [3.9, Hh - 1.2]) for (let x = 0.3; x < L - 0.3; x += 0.6) { g.fillStyle = '#e8dcc0'; g.beginPath(); g.moveTo(X(x), Y(zb)); g.lineTo(X(x + 0.3), Y(zb + 0.3)); g.lineTo(X(x + 0.6), Y(zb)); g.lineTo(X(x + 0.3), Y(zb - 0.3)); g.fill(); g.fillStyle = '#1a6a6a'; g.fillRect(X(x + 0.25), Y(zb + 0.05), 0.1 * sx, 0.1 * sy); } }
      else for (let i = 0; i < 1500; i++) { g.fillStyle = `rgba(${r() < 0.5 ? '0,0,0' : '255,255,255'},0.06)`; g.fillRect(r() * w, r() * h, 2, 2); }
      // grime streaks + parapet coping / cornice
      for (let i = 0; i < 12; i++) { const x = r() * L; const gr = g.createLinearGradient(0, Y(Hh), 0, Y(Hh - 1.5)); gr.addColorStop(0, 'rgba(30,25,20,0.35)'); gr.addColorStop(1, 'rgba(30,25,20,0)'); g.fillStyle = gr; g.fillRect(X(x), Y(Hh), 0.3 * sx, 1.5 * sy); }
      R(0, Hh - 0.18, L, Hh, st[1]); R(0, Hh - 0.42, L, Hh - 0.3, st[1]); g.fillStyle = 'rgba(0,0,0,0.3)'; g.fillRect(0, Y(Hh - 0.42), w, 2);
      // upper floors
      if (HS?.ghost) { g.save(); g.globalAlpha = 0.22; g.fillStyle = '#f0e8d0'; g.font = `bold ${Math.round(1.1 * sy)}px Questrial`; g.textAlign = 'center'; g.fillText(HS.ghost, X(L / 2), Y(Hh - 1.6)); g.restore(); }
      if (HS?.band) R(0, sfz + 3.0, L, sfz + 3.75, HS.band);
      if (HS?.cornice) { R(0, Hh - 0.7, L, Hh, HS.cornice); for (let x = 0.2; x < L; x += 0.5) R(x, Hh - 0.86, x + 0.2, Hh - 0.7, HS.cornice); }
      if (HS?.upper === 'arched' && Hh > 6.2) for (let z = 4.6; z + 1.8 < Hh - 0.6; z += 3.2) for (let x = 1.0; x + 1.1 < L - 0.5; x += 2.2) {
        g.fillStyle = st[1]; g.beginPath(); g.arc(X(x + 0.55), Y(z + 1.5), 0.68 * sx, Math.PI, 0); g.fill(); R(x - 0.13, z - 0.15, x + 1.23, z + 1.5, st[1]);
        g.fillStyle = '#2e3a44'; g.beginPath(); g.arc(X(x + 0.55), Y(z + 1.5), 0.55 * sx, Math.PI, 0); g.fill(); R(x, z, x + 1.1, z + 1.5, '#2e3a44');
        R(x + 0.48, z + 1.9, x + 0.62, z + 2.15, '#f4f0e8'); R(x, z + 0.72, x + 1.1, z + 0.78, st[1]); if (r() < 0.3) R(x + 0.05, z + 0.8, x + 1.05, z + 1.45, '#d8c8a0'); upper.push([x, z, x + 1.1, z + 1.5]); }
      else if (HS?.upper === 'ribbon' && Hh > 6.0) { const z = 4.7; R(0.6, z - 0.1, L - 0.6, z + 1.3, st[1]); R(0.7, z, L - 0.7, z + 1.2, '#38444e'); for (let x = 0.7; x < L - 0.7; x += 1.5) R(x, z, x + 0.06, z + 1.2, st[1]); upper.push([0.7, z, L - 0.7, z + 1.2]); }
      else if (HS?.upper === 'none') {}
      else if (Hh > 6.2) for (let z = 4.6; z + 1.5 < Hh - 0.5; z += 3.1) for (let x = 1.2; x + 1 < L - 0.6; x += (HS?.upper === 'double' ? 3.2 : 2.4)) { R(x - 0.08, z - 0.12, x + 1.08, z + 1.55, st[1]); R(x, z, x + 1, z + 1.45, '#34404a');
        const gr = g.createLinearGradient(0, Y(z + 1.45), 0, Y(z)); gr.addColorStop(0, 'rgba(170,185,195,0.55)'); gr.addColorStop(1, 'rgba(40,50,60,0)'); g.fillStyle = gr; g.fillRect(X(x), Y(z + 1.45), sx, 1.45 * sy);
        R(x, z + 0.7, x + 1, z + 0.76, st[1]); if (r() < 0.35) R(x + 0.05, z + 0.8, x + 0.95, z + 1.4, '#d8c8a0'); upper.push([x, z, x + 1, z + 1.45]); }
      if (isTheatre) {   // cream stucco frontage, poster cases and glass doors under the marquee
        R(0, 0, L, Math.min(Hh, 6), '#d8ccb0'); for (let x = 1; x < L - 1; x += 2.6) { R(x, sfz + 0.6, x + 1.0, sfz + 2.2, '#3a1010'); R(x + 0.08, sfz + 0.68, x + 0.92, sfz + 2.12, ['#c83a2a', '#2a4a8a', '#d8a830', '#1a1a1a'][Math.floor(r() * 4)]); }
        const dx = L / 2 - 2; R(dx, sfz, dx + 4, sfz + 2.4, '#1a1c1e'); for (let k = 0; k < 4; k++) R(dx + 0.1 + k, sfz + 0.1, dx + 0.9 + k, sfz + 2.3, '#3a4650'); glass.push([dx, sfz, dx + 4, sfz + 2.4]); return; }
      for (let u = 0; u < units; u++) {
        const x0 = U0[u] + 0.35, x1 = U1[u] - 0.35, z0 = sfz;
        const kick = ['#2a2a2c', '#4a3020', '#5a5a5c', '#1e2a24'][Math.floor(r() * 4)], frame = HS?.storefront || ['#2c2c2c', '#9a9c9e', '#6a4a30', '#3a5040'][Math.floor(r() * 4)];
        const doorL = r() < 0.5, dw = 1.05, dX = doorL ? x0 + 0.25 : x1 - 0.25 - dw;
        R(x0, z0, x1, z0 + 3.0, frame);
        R(x0, z0, x1, z0 + 0.55, kick);
        // display windows
        const gx0 = doorL ? dX + dw + 0.12 : x0 + 0.1, gx1 = doorL ? x1 - 0.1 : dX - 0.12;
        const pane = (p0, p1, q0, q1) => { R(p0, q0, p1, q1, '#3e4c56'); const gr = g.createLinearGradient(X(p0), Y(q1), X(p1), Y(q0)); gr.addColorStop(0, 'rgba(205,214,220,0.6)'); gr.addColorStop(0.45, 'rgba(110,125,135,0.25)'); gr.addColorStop(0.55, 'rgba(175,188,198,0.42)'); gr.addColorStop(1, 'rgba(20,25,30,0)'); g.fillStyle = gr; g.fillRect(X(p0), Y(q1), X(p1) - X(p0), Y(q0) - Y(q1)); };
        pane(gx0, gx1, z0 + 0.6, z0 + 2.45); glass.push([gx0, z0 + 0.6, gx1, z0 + 2.45]);
        // interior hints: shelves/racks, a poster, an OPEN sign
        for (let k = 0; k < 3; k++) { const yk = z0 + 0.8 + k * 0.45; g.fillStyle = 'rgba(70,60,50,0.35)'; g.fillRect(X(gx0 + 0.2), Y(yk + 0.05), X(gx1 - 0.2) - X(gx0 + 0.2), 0.05 * sy); for (let q = gx0 + 0.3; q < gx1 - 0.3; q += 0.25) if (r() < 0.6) { g.fillStyle = `rgba(${150 + r() * 100 | 0},${100 + r() * 100 | 0},${60 + r() * 80 | 0},0.3)`; g.fillRect(X(q), Y(yk + 0.3), 0.15 * sx, 0.25 * sy); } }
        if (r() < 0.6) { const px = gx0 + 0.25 + r() * Math.max(0.1, gx1 - gx0 - 1.0); R(px, z0 + 1.2, px + 0.45, z0 + 1.85, ['#e8d8a0', '#c83a2a', '#f4f0e8', '#3a6aa8'][Math.floor(r() * 4)]); }
        if (r() < 0.45) { g.fillStyle = '#ff3a3a'; g.font = `bold ${Math.round(0.22 * sy)}px Questrial`; g.textAlign = 'center'; g.fillText('OPEN', X(gx1 - 0.55), Y(z0 + 1.95)); }
        const mull = Math.max(1, Math.round((gx1 - gx0) / 1.6)); for (let k = 1; k < mull; k++) { const mxx = gx0 + (gx1 - gx0) * k / mull; R(mxx - 0.04, z0 + 0.6, mxx + 0.04, z0 + 2.45, frame); }
        // recessed door + transom
        if (HS?.shops?.[u]?.logo === '063') doors063.push([dX + dw / 2, z0]);   // m23: 0.63 door decal (placed as a logo plane after the facade)
        R(dX - 0.06, z0, dX + dw + 0.06, z0 + 2.3, '#141618'); pane(dX + 0.1, dX + dw - 0.1, z0 + 0.25, z0 + 2.15); glass.push([dX + 0.1, z0 + 0.25, dX + dw - 0.1, z0 + 2.15]);
        R(dX + (doorL ? dw - 0.2 : 0.12), z0 + 1.0, dX + (doorL ? dw - 0.14 : 0.18), z0 + 1.3, '#b8b8b0');
        for (let k = 0; k < Math.max(2, Math.round((x1 - x0) / 0.9)); k++) { const t0 = x0 + 0.1 + k * 0.9, t1 = Math.min(x1 - 0.1, t0 + 0.8); if (t1 > t0 + 0.2) { pane(t0, t1, z0 + 2.55, z0 + 2.92); glass.push([t0, z0 + 2.55, t1, z0 + 2.92]); } }
        // piers between units / at the ends
        const pier = HS ? st[0] : (st[2] === 'brick' ? '#6a3424' : st[0]); R(U0[u], 0, U0[u] + 0.35, Math.min(Hh - 0.42, z0 + 3.0), pier); R(U1[u] - 0.35, 0, U1[u], Math.min(Hh - 0.42, z0 + 3.0), pier);
        R(x0, z0 + 3.0, x1, z0 + 3.1, '#1a1a1a');   // sign-band shadow line
      }
      g.fillStyle = 'rgba(20,18,16,0.35)'; g.fillRect(0, Y(sfz + 0.25), w, 0.25 * sy);   // splash grime
      if (!isTheatre && !window.__NO_DECAY) drawDecay(g, { X, Y, R, L, Hh, upper, glass, id: b.id, sfz, lvl: HERO[b.id]?.decay });
    });
    tex.minFilter = THREE.LinearMipmapLinearFilter;
    const o = 0.07, Pq = (u, z) => V(a[0] + ux * u + nx * o, a[1] + uy * u + ny * o, base + z);
    const fg = new Geo(), nc = Math.max(1, Math.ceil(L / 1.5)), nr = Math.max(1, Math.ceil(Hh / 1.2));   // subdivided so vertex-lit lamps fall off across the face
    for (let i = 0; i < nc; i++) for (let j = 0; j < nr; j++) { const u0 = L * i / nc, u1 = L * (i + 1) / nc, z0 = Hh * j / nr, z1 = Hh * (j + 1) / nr; fg.quad(Pq(u0, z0), Pq(u1, z0), Pq(u1, z1), Pq(u0, z1), [u0 / L, z0 / Hh, u1 / L, z0 / Hh, u1 / L, z1 / Hh, u0 / L, z1 / Hh]); }
    mesh(fg, psxMaterial({ map: tex }));
    for (const [du, dz] of doors063) { const d = logoPlane(0.78); d.position.copy(V(a[0] + ux * du + nx * (o + 0.05), a[1] + uy * du + ny * (o + 0.05), base + dz + 1.35)); d.rotation.y = Math.atan2(nx, -ny); grp.add(d); }   // m24: bigger, readable door decal
    const lit = hs(b.id + 11) < 0.78 && decayLevel(b.id) !== 'burnt';
    for (const [x0, z0, x1, z1] of glass) if (lit) { const P = (u, z) => V(a[0] + ux * u + nx * (o + 0.02), a[1] + uy * u + ny * (o + 0.02), base + z); nightG.quad(P(x0, z0), P(x1, z0), P(x1, z1), P(x0, z1), [0, 0, 1, 0, 1, 1, 0, 1], 0, new THREE.Color(x1 - x0, z1 - z0, hs(b.id + x0))); }
    for (const [x0, z0, x1, z1] of upper) if (decayLevel(b.id) !== 'burnt' && hs(b.id + x0 * 13 + z0) < 0.3) { const P = (u, z) => V(a[0] + ux * u + nx * (o + 0.02), a[1] + uy * u + ny * (o + 0.02), base + z); upperNight.quad(P(x0, z0), P(x1, z0), P(x1, z1), P(x0, z1), [0, 0, 1, 0, 1, 1, 0, 1], 0, new THREE.Color(x1 - x0, z1 - z0, hs(b.id + x0 * 3))); }
    if (HS && !isTheatre) {   // wrap the exposed side walls in the same material (corner blocks read as one building, not a cream box)
      let ring = b.f; let A2 = 0; for (let i = 0; i < ring.length; i++) { const p = ring[i], q = ring[(i + 1) % ring.length]; A2 += p[0] * q[1] - q[0] * p[1]; } if (A2 < 0) ring = ring.slice().reverse();
      for (let i = 0; i < ring.length; i++) { const p = ring[i], q = ring[(i + 1) % ring.length], Ls = Math.hypot(q[0] - p[0], q[1] - p[1]); if (Ls < 3) continue; const sux = (q[0] - p[0]) / Ls, suy = (q[1] - p[1]) / Ls; if (Math.abs(suy) > 0.5 && !HS.allWalls) continue; if (HS.allWalls && Math.hypot((p[0] + q[0]) / 2 - E.mx, (p[1] + q[1]) / 2 - E.my) < 2 && Math.abs(sux * E.ux + suy * E.uy) > 0.9) continue;
        const snx = suy, sny = -sux, sw = Math.min(1024, Math.round(Ls * 24)), sh = Math.min(512, Math.round(Hh * 24)), r2 = rng(hs(b.id + i));
        const st2 = ctex(sw, sh, (g) => { const X = (m) => m * sw / Ls, Y = (m) => sh - m * sh / Hh; g.fillStyle = st[0]; g.fillRect(0, 0, sw, sh);
          if (st[2] === 'brick' || st[2] === 'tile') for (let z = 0, k = 0; z < Hh; z += 0.15, k++) { g.fillStyle = 'rgba(210,200,185,0.3)'; g.fillRect(0, Y(z), sw, 1); for (let x = (k % 2) * 0.12; x < Ls; x += 0.24) g.fillRect(X(x), Y(z + 0.15), 1, 0.15 * sh / Hh); }
          else if (st[2] === 'wood' || st[2] === 'shingle' || st[2] === 'metal') for (let z = 0; z < Hh; z += 0.18) { g.fillStyle = 'rgba(0,0,0,0.2)'; g.fillRect(0, Y(z), sw, 1); }
          g.fillStyle = st[1]; g.fillRect(0, 0, sw, Y(Hh - 0.3)); if (HS.cornice) { g.fillStyle = HS.cornice; g.fillRect(0, 0, sw, Y(Hh - 0.6)); }
          if (Hh > 6) for (let z = 4.6; z + 1.4 < Hh - 0.5; z += 3.1) for (let x = 1.5; x + 1 < Ls - 1; x += 3.4 + r2() * 2) { g.fillStyle = st[1]; g.fillRect(X(x - 0.1), Y(z + 1.5), X(1.2), Y(0) - Y(1.7)); g.fillStyle = '#34404a'; g.fillRect(X(x), Y(z + 1.4), X(1), Y(0) - Y(1.4)); }
          if (HS.ghost && i % 2) { g.save(); g.globalAlpha = 0.2; g.fillStyle = '#f0e8d0'; g.font = `bold ${Math.round(sh * 0.12)}px Questrial`; g.textAlign = 'center'; g.fillText(HS.ghost, sw / 2, sh * 0.35); g.restore(); }
          for (let k = 0; k < 8; k++) { const gr = g.createLinearGradient(0, 0, 0, sh * 0.3); gr.addColorStop(0, 'rgba(30,25,20,0.3)'); gr.addColorStop(1, 'rgba(30,25,20,0)'); g.fillStyle = gr; g.fillRect(r2() * sw, 0, 6, sh * 0.3); } });
        const sg = new Geo(), Pq = (u, z) => V(p[0] + sux * u + snx * 0.06, p[1] + suy * u + sny * 0.06, base + z); const nc = Math.max(1, Math.ceil(Ls / 2)), nr = Math.max(1, Math.ceil(Hh / 1.5));
        for (let ii = 0; ii < nc; ii++) for (let jj = 0; jj < nr; jj++) { const u0 = Ls * ii / nc, u1 = Ls * (ii + 1) / nc, z0 = Hh * jj / nr, z1 = Hh * (jj + 1) / nr; sg.quad(Pq(u0, z0), Pq(u1, z0), Pq(u1, z1), Pq(u0, z1), [u0 / Ls, z0 / Hh, u1 / Ls, z0 / Hh, u1 / Ls, z1 / Hh, u0 / Ls, z1 / Hh]); }
        mesh(sg, psxMaterial({ map: st2 })); }
      buildBwExtras({ grp, HS, E, base, top, Hh, WALK, ctex, textTex, lights, nightOn, col }); }
    if (isTheatre || !name) return;
    // sign boards per unit (first unit = the business name), awnings on some
    const ang = Math.atan2(ny, nx);
    for (let u = 0; u < units; u++) {
      const SH = HS?.shops?.[u], nm = maybeRussian(SH?.n || (u === 0 ? name : FILL[Math.floor(hs(b.id * 3 + u) * FILL.length)]), b.id * 0.37 + u * 5.1, SH?.keep || window.__NO_CYR), [bg, fgc] = SH ? [SH.bg, SH.fg] : PAL[Math.floor(hs(nm) * PAL.length)], font = SH?.font || FONTS[Math.floor(hs(nm + 'f') * FONTS.length)];
      const lum = (c) => { const k = new THREE.Color(c); return 0.2126 * k.r + 0.7152 * k.g + 0.0722 * k.b; }, dl = decayLevel(b.id), darkCtx = dl === 'boarded' || dl === 'burnt' || lum(HS ? st[0] : '#808080') < 0.12 || lum(bg) < 0.06;
      let fgS = fgc; if (darkCtx && !SH?.logo) { const cr = (Math.max(lum(bg), lum(fgc)) + 0.05) / (Math.min(lum(bg), lum(fgc)) + 0.05); if (cr < 4.5) fgS = lum(bg) > 0.4 ? '#141414' : '#f6f2e6'; }   // m24 side fix: names on dark / boarded / burnt fronts must read
      const uwu = U1[u] - U0[u], sw = SH?.band ? uwu - 0.1 : uwu - 0.9, um = (U0[u] + U1[u]) / 2, cxm = a[0] + ux * um, cym = a[1] + uy * um, zs = base + 0.3 + WALK + 3.42;
      const sm = new THREE.Mesh(new THREE.BoxGeometry(0.14, SH?.band ? 0.72 : 0.62, sw), [new THREE.MeshBasicMaterial({ map: textTex(nm, bg, fgS, font, 1024, 112) }), ...Array(5).fill(new THREE.MeshBasicMaterial({ color: new THREE.Color(bg).multiplyScalar(0.6) }))]);
      sm.position.copy(V(cxm + nx * 0.14, cym + ny * 0.14, zs)); sm.rotation.y = ang; grp.add(sm);
      if (darkCtx && !SH?.logo) { const fr = new THREE.Mesh(new THREE.BoxGeometry(0.1, (SH?.band ? 0.72 : 0.62) + 0.14, sw + 0.14), new THREE.MeshBasicMaterial({ color: 0xd6d0c2 })); fr.position.copy(V(cxm + nx * 0.1, cym + ny * 0.1, zs)); fr.rotation.y = ang; grp.add(fr); }   // pale frame so the board pops off a dark wall
      if (SH?.logo === '063') {   // m23: 0.63 fascia = 2007 stripe band + the logo badge standing proud of it (user logo tex/logo_063.png)
        sm.material[0] = new THREE.MeshBasicMaterial({ map: stripe063(1024, 128, 'PIZZA · COFFEE · BIG GULCH') });
        const lg = logoPlane(1.3), lu = um - sw * 0.32; lg.position.copy(V(a[0] + ux * lu + nx * 0.23, a[1] + uy * lu + ny * 0.23, zs + 0.12)); lg.rotation.y = ang + Math.PI / 2; grp.add(lg); }
      if (SH?.neon) { const ne = new THREE.Mesh(new THREE.PlaneGeometry(sw * 0.8, 0.5), new THREE.MeshBasicMaterial({ map: textTex(nm, '#000000', fgc, font, 1024, 112), blending: THREE.AdditiveBlending, transparent: true, depthWrite: false })); ne.position.copy(V(cxm + nx * 0.22, cym + ny * 0.22, zs)); ne.rotation.y = ang + Math.PI / 2; grp.add(ne); nightOn.push(ne); }
      if (SH ? !!SH.aw : hs(nm + 'aw') < 0.42) {
        const c1 = SH?.aw || bg, c2 = '#e8e2d2', at = ctex(64, 64, (g) => { for (let k = 0; k < 8; k++) { g.fillStyle = k % 2 ? c1 : c2; g.fillRect(k * 8, 0, 8, 64); } g.fillStyle = 'rgba(0,0,0,0.25)'; g.fillRect(0, 56, 64, 8); });
        const am = psxMaterial({ map: at, side: THREE.DoubleSide }); const aw = new THREE.Mesh(new THREE.BoxGeometry(1.25, 0.05, sw - 0.2), am);
        aw.position.copy(V(cxm + nx * 0.68, cym + ny * 0.68, base + 0.3 + WALK + 2.86)); aw.rotation.set(0, ang, 0); aw.rotateZ(-0.38); grp.add(aw);
        const val = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.22, sw - 0.2), am); val.position.copy(V(cxm + nx * 1.27, cym + ny * 1.27, base + 0.3 + WALK + 2.52)); val.rotation.y = ang; grp.add(val);
      }
    }
  }
  { // lit interiors at night: warm falloff, shelf/rack silhouettes, frame edge (not a flat colour card)
    const shopN = ctex(64, 64, (g) => { const gr = g.createLinearGradient(0, 0, 0, 64); gr.addColorStop(0, '#f0c27a'); gr.addColorStop(0.6, '#b07a40'); gr.addColorStop(1, '#5a3a1e'); g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
      const r = rng(0.4); for (let k = 0; k < 3; k++) { g.fillStyle = 'rgba(40,24,12,0.7)'; g.fillRect(0, 22 + k * 14, 64, 2); for (let i = 0; i < 9; i++) { g.fillStyle = `rgba(${60 + r() * 60 | 0},${30 + r() * 40 | 0},${20 + r() * 20 | 0},0.6)`; g.fillRect(r() * 60, 12 + k * 14, 4, 9); } }
      g.fillStyle = 'rgba(30,20,12,0.55)'; g.fillRect(18 + r() * 20, 30, 7, 34); g.strokeStyle = '#1a1410'; g.lineWidth = 3; g.strokeRect(1, 1, 62, 62); });
    const upN = ctex(32, 32, (g) => { const gr = g.createLinearGradient(0, 0, 0, 32); gr.addColorStop(0, '#d8a868'); gr.addColorStop(1, '#6a4424'); g.fillStyle = gr; g.fillRect(0, 0, 32, 32); g.fillStyle = 'rgba(40,26,14,0.8)'; g.fillRect(0, 15, 32, 2); g.fillRect(0, 0, 5, 32); g.fillRect(27, 0, 5, 32); });
    mesh(nightG, roomMaterial(shopN, 1.7, 1), nightOn); mesh(upperNight, roomMaterial(upN, 2.6, 0), nightOn); }

  // ---------- street furniture ----------
  const npQ = [];
  const iron = new Geo(), steel = new Geo(), headD = new Geo(), headN = new Geo(true ? false : false, true), wood = new Geo(), red = new Geo(), green = new Geo(), boxes = new Geo(true ? false : false, true), yellow = new Geo();
  const C = (x, y, z, sx, sz, sy, rot = 0) => [x, z, -y, sx, sz, sy, rot];
  const put = (geo, x, y, z, sx, sy, sz, rot = 0, colr) => geo.box(x, z, -y, sx, sz, sy, rot, colr);
  const isDrive = (y, s) => DRIVES.some(([dy, ds]) => ds === s && Math.abs(y - dy) < 4.2);
  const banners = [];
  for (const [ya, yb] of BLOCKS) for (const s of [-1, 1]) {
    const rot = 0, X = (y, o) => cx(y) + s * o, Z = (x, y) => gz(x, y) + WALK;
    // heritage lamp standards
    for (let y = ya + 6.5; y < yb - 3; y += 17) { if (isDrive(y, s)) continue; const x = X(y, H + 0.6), z = Z(x, y);
      put(iron, x, y, z + 0.45, 0.36, 0.36, 0.9); put(iron, x, y, z + 2.6, 0.13, 0.13, 3.6); put(iron, x, y, z + 1.0, 0.24, 0.24, 0.12); put(iron, x, y, z + 4.35, 0.22, 0.22, 0.1);
      put(iron, x, y, z + 4.95, 0.34, 0.34, 0.08); put(iron, x, y, z + 5.06, 0.16, 0.16, 0.18); put(headD, x, y, z + 4.65, 0.36, 0.36, 0.52); put(headN, x, y, z + 4.65, 0.36, 0.36, 0.52, 0, new THREE.Color(1, 0.86, 0.58));
      put(iron, x - s * 0.3, y, z + 3.9, 0.6, 0.04, 0.04); banners.push([x - s * 0.62, y, z + 3.25, s]);
      col?.addCircle(x, y, 0.2, { kind: 'pole' }); lights.push({ pos: V(x, y, z + 4.4), col: new THREE.Color(0.75, 0.6, 0.4), r: 7.5 }); (window.__LAMPQ ||= []).push([x, y, 0]); }
    // coin parking meters at the stall ticks
    for (let y = ya + 7.5; y <= yb - 7.5; y += 6.4) { if (isDrive(y, s)) continue; const x = X(y, H + 0.42), z = Z(x, y);
      put(steel, x, y, z + 0.55, 0.07, 0.07, 1.1); put(steel, x, y, z + 1.22, 0.2, 0.15, 0.3); put(boxes, x, y, z + 1.3, 0.16, 0.16, 0.1, 0, new THREE.Color(0.55, 0.6, 0.62)); col?.addCircle(x, y, 0.1, { kind: 'pole', zTop: z + 1.4 }); }
    // benches facing the shops, bins, newspaper boxes, hydrant, mailbox, parking sign
    const bl = yb - ya, rs = rng(hs(ya * 7 + s));
    for (const f of [0.3, 0.68]) { const y = ya + bl * f, x = X(y, H + 1.25), z = Z(x, y); if (isDrive(y, s)) continue;
      const a = s > 0 ? -Math.PI / 2 : Math.PI / 2;   // long axis along the street
      put(wood, x, y, z + 0.45, 0.46, 1.8, 0.06); put(wood, x - s * 0.24, y, z + 0.75, 0.06, 1.8, 0.36); for (const e of [-0.78, 0.78]) put(iron, x - s * 0.05, y + e, z + 0.3, 0.5, 0.06, 0.6);
      col?.addBox(x, y, 0.5, 1.8, 0, { zTop: z + 0.5, kind: 'bench' }); col?.addPlatform({ minx: x - 0.25, maxx: x + 0.25, miny: y - 0.9, maxy: y + 0.9, h: () => z + 0.48 });
      S.grind.push(['rail_abs', [[x + s * 0.18, y - 0.88, z + 0.49], [x + s * 0.18, y + 0.88, z + 0.49]]]); }
    for (const y of [ya + 4.1, yb - 4.1]) { const x = X(y, H + 0.75), z = Z(x, y); put(green, x, y, z + 0.5, 0.56, 0.56, 1.0); put(iron, x, y, z + 1.04, 0.62, 0.62, 0.08); col?.addCircle(x, y, 0.32, { kind: 'bin', zTop: z + 1.05 }); }
    if (rs() < 0.8) { const y0 = ya + (s > 0 ? 4.4 : bl - 6.2); for (let k = 0; k < 3; k++) { const y = y0 + k * 0.55, x = X(y, H + 0.65), z = Z(x, y), vi = Math.floor(rs() * 4), cc = [[0.15, 0.3, 0.65], [0.75, 0.12, 0.1], [0.9, 0.78, 0.2], [0.9, 0.9, 0.88]][vi]; npQ.push([x, y, z, s, vi]);
      put(boxes, x, y, z + 0.5, 0.48, 0.45, 1.0, 0, new THREE.Color(...cc)); put(boxes, x + s * 0.0, y, z + 0.82, 0.3, 0.3, 0.28, 0, new THREE.Color(0.75, 0.8, 0.82)); } col?.addBox(X(y0 + 0.55, H + 0.65), y0 + 0.55, 0.5, 1.7, 0, { kind: 'box', zTop: Z(X(y0, H), y0) + 1.0 }); }
    { const y = ya + bl * 0.52, x = X(y, H + 0.45), z = Z(x, y); put(red, x, y, z + 0.38, 0.26, 0.26, 0.7); put(red, x, y, z + 0.5, 0.42, 0.12, 0.12); put(yellow, x, y, z + 0.8, 0.22, 0.22, 0.12); col?.addCircle(x, y, 0.18, { kind: 'pole', zTop: z + 0.85 }); }
    if (rs() < 0.5) { const y = ya + bl * 0.15, x = X(y, H + 0.8), z = Z(x, y); put(red, x, y, z + 0.6, 0.55, 0.55, 1.2); put(red, x, y, z + 1.25, 0.5, 0.5, 0.14); col?.addBox(x, y, 0.55, 0.55, 0, { kind: 'box', zTop: z + 1.3 }); }
    for (const f of [0.1, 0.9]) { const y = ya + bl * f, x = X(y, H + 0.35), z = Z(x, y); put(steel, x, y, z + 1.25, 0.06, 0.06, 2.5); banners.push([x, y, z + 2.15, s, 'P']); col?.addCircle(x, y, 0.06, { kind: 'pole' }); }
  }
  // 8th St signals (north corners) with mast arms over Broadway
  for (const s of [-1, 1]) { const y = BW.y0 + 0.8, x = cx(y) + s * (H + 0.7), z = gz(x, y) + WALK; put(iron, x, y, z + 3.2, 0.24, 0.24, 6.4);
    const xa = cx(y) + s * 1.2; iron.beam(V(x, y, z + 6.0), V(xa, y, z + 6.0), 0.14); for (const xx of [cx(y) + s * 3.5, cx(y) + s * 7.5]) { put(iron, xx, y, z + 5.45, 0.36, 0.3, 1.05); for (let k = 0; k < 3; k++) put(boxes, xx, y + 0.16, z + 5.8 - k * 0.33, 0.22, 0.04, 0.22, 0, k === 2 ? new THREE.Color(0.25, 1.0, 0.45) : new THREE.Color(0.12, 0.12, 0.1)); }
    col?.addCircle(x, y, 0.2, { kind: 'pole' }); }
  mesh(iron, psxMaterial({ tint: 0x26282a })); mesh(steel, psxMaterial({ tint: 0x8a9094 })); mesh(wood, psxMaterial({ map: T.planks || T.bark, tint: 0x8a6a48 }));
  mesh(red, psxMaterial({ tint: 0xb02018 })); mesh(green, psxMaterial({ tint: 0x26402e })); mesh(yellow, psxMaterial({ tint: 0xd8b030 })); mesh(boxes, psxMaterial({ vertexColors: true }));
  mesh(headD, psxMaterial({ tint: 0xd8d2c0 }), dayOn);
  { const g = headN.build(); if (g) { const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: 0xffe0a8 })); m.frustumCulled = false; m.visible = false; grp.add(m); nightOn.push(m); } }
  // lamp banners (Broadway district) and parking signs
  { const banT = ctex(128, 320, (g, w, h) => { g.fillStyle = '#7a1418'; g.fillRect(0, 0, w, h); g.fillStyle = '#e8c070'; g.fillRect(0, 0, w, 10); g.fillRect(0, h - 10, w, 10); g.fillRect(6, 16, w - 12, 2); g.fillRect(6, h - 18, w - 12, 2);
      g.save(); g.translate(w / 2, h / 2); g.rotate(-Math.PI / 2); g.font = '600 64px Questrial'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#f4ead0'; let f = 64; while (g.measureText('Broadway').width > h - 50) { f -= 2; g.font = `600 ${f}px Questrial`; } g.fillText('Broadway', 0, 2); g.restore(); });   // reads ONLY 'Broadway' (user)
    const pT = ctex(96, 128, (g, w, h) => { g.fillStyle = '#f4f4ee'; g.fillRect(0, 0, w, h); g.strokeStyle = '#1a6a3a'; g.lineWidth = 5; g.strokeRect(3, 3, w - 6, h - 6); g.fillStyle = '#1a6a3a'; g.font = 'bold 54px Questrial'; g.textAlign = 'center'; g.fillText('P', w / 2, 52); g.font = 'bold 18px Questrial'; g.fillText('2 HR', w / 2, 76); g.font = '13px Questrial'; g.fillText('9AM - 6PM', w / 2, 96); g.fillText('MON - SAT', w / 2, 114); });
    const bm = psxMaterial({ map: banT, side: THREE.DoubleSide }), pm = psxMaterial({ map: pT, side: THREE.DoubleSide });
    for (const [x, y, z, s, k] of banners) { const m = new THREE.Mesh(new THREE.PlaneGeometry(k ? 0.45 : 0.55, k ? 0.6 : 1.35), k ? pm : bm); m.position.copy(V(x, y, z)); m.frustumCulled = false; grp.add(m); } }

  // newspaper box fronts: masthead, paper behind the window, coin slot (one atlas, four papers)
  { const npT = ctex(256, 128, (g, w, h) => { const P = [['StarPhoenyx', '#1a3a8a', '#fff'], ['The Sun', '#b01810', '#fff'], ['Planet Z', '#e0b020', '#1a1a1a'], ['VERB', '#e8e8e2', '#b01810']];
      P.forEach(([n, bg, fg], i) => { const x0 = i * 64; g.fillStyle = bg; g.fillRect(x0, 0, 64, h); g.fillStyle = '#1c1c1c'; g.fillRect(x0 + 3, 4, 58, 20); g.fillStyle = fg === '#1a1a1a' ? '#e0b020' : bg; g.fillRect(x0 + 4, 5, 56, 18);
        g.fillStyle = fg; g.font = 'bold 12px Questrial'; g.textAlign = 'center'; g.fillText(n, x0 + 32, 18); g.fillStyle = '#20262a'; g.fillRect(x0 + 6, 28, 52, 52); g.fillStyle = '#d8d6cc'; g.fillRect(x0 + 10, 32, 44, 46);
        g.fillStyle = '#2a2a2a'; g.font = 'bold 8px Questrial'; g.fillText(['ZOMBIES?', 'CITY HALL', 'GIGS', 'FALL ARTS'][i], x0 + 32, 42); for (let k = 0; k < 7; k++) g.fillRect(x0 + 13, 47 + k * 4, k % 3 === 2 ? 20 : 38, 1.5);
        g.fillStyle = '#9aa0a2'; g.fillRect(x0 + 6, 84, 52, 10); g.fillStyle = '#1a1a1a'; g.fillRect(x0 + 40, 87, 12, 3); g.fillStyle = fg; g.font = '8px Questrial'; g.fillText(['75¢', '50¢', 'FREE', 'FREE'][i], x0 + 20, 92); g.fillStyle = 'rgba(0,0,0,0.25)'; g.fillRect(x0, 100, 64, 28); });
      g.fillStyle = 'rgba(0,0,0,0.5)'; for (let i = 1; i < 4; i++) g.fillRect(i * 64 - 1, 0, 2, h); });
    const np = new Geo(); for (const [x, y, z, s, vi] of npQ) { const fx = x + s * 0.242, u0 = vi / 4 + 0.004, u1 = (vi + 1) / 4 - 0.004;
      np.quad(V(fx, y - 0.22 * s, z + 0.02), V(fx, y + 0.22 * s, z + 0.02), V(fx, y + 0.22 * s, z + 1.0), V(fx, y - 0.22 * s, z + 1.0), [u0, 0, u1, 0, u1, 1, u0, 1]); }
    mesh(np, psxMaterial({ map: npT, side: THREE.DoubleSide })); }

  // ---------- parallel-parked 2007 cars ----------
  const cars = [], models = ['civic', 'sunfire', 'caravan', 'crownvic', 'f150', 'silverado', 'civic', 'sunfire'], paints = ['silver', 'white', 'maroon', 'darkgreen', 'navy', 'black', 'champagne', 'red', 'silver', 'white'];
  for (const [ya, yb] of BLOCKS) for (const s of [-1, 1]) for (let y = ya + 7.5; y + 6.4 <= yb - 7.5 + 1e-6; y += 6.4) {
    const yc = y + 3.2, k = hs(yc * 31 + s * 7); if (k > 0.58 || isDrive(yc, s)) continue; const x = cx(yc) + s * (H - 1.2), m = models[Math.floor(hs(yc + s) * models.length)];
    cars.push({ m, x: x + (hs(yc * 3) - 0.5) * 0.2, y: yc + (hs(yc * 5) - 0.5) * 0.8, a: s > 0 ? 90 : 270, c: paints[Math.floor(hs(yc * 11 + s) * paints.length)], k: 'street', z: gz(x, yc) + DECK });
  }

  // ---------- Broadway Theatre marquee + blade sign (ring 2) ----------
  if (theatreB) {
    const b = theatreB; let best = null; for (let i = 0; i < b.f.length; i++) { const a = b.f[i], c = b.f[(i + 1) % b.f.length], mx = (a[0] + c[0]) / 2, my = (a[1] + c[1]) / 2, L = Math.hypot(c[0] - a[0], c[1] - a[1]); if (L < 4) continue; const d = Math.abs(mx - cx(my)) + (Math.abs(c[0] - a[0]) > Math.abs(c[1] - a[1]) ? 8 : 0); if (!best || d < best.d) best = { d, a, c, mx, my, L }; }
    if (best) { const { a, c, mx, my, L } = best, ux = (c[0] - a[0]) / L, uy = (c[1] - a[1]) / L; let nx = uy, ny = -ux; if ((cx(my) - mx) * nx < 0) { nx = -nx; ny = -ny; }
      const z = gz(mx + nx * 2, my + ny * 2) + WALK, ang = Math.atan2(ny, nx), mw = Math.min(L * 0.7, 11), face = textTex('NOW PLAYING · NO COUNTY FOR OLD MEN · TWICE', '#f6f2e6', '#141414', 'bold 64px Questrial', 1024, 160, '#163a8a');
      const mq = new THREE.Mesh(new THREE.BoxGeometry(2.6, 1.3, mw), [new THREE.MeshBasicMaterial({ map: face }), new THREE.MeshBasicMaterial({ color: 0x2a2a2a }), new THREE.MeshBasicMaterial({ color: 0x3a3a3a }), new THREE.MeshBasicMaterial({ color: 0xfff0c0 }), new THREE.MeshBasicMaterial({ color: 0x2a2a2a }), new THREE.MeshBasicMaterial({ color: 0x2a2a2a })]);
      mq.position.copy(V(mx + nx * 1.3, my + ny * 1.3, z + 4.0)); mq.rotation.y = ang; grp.add(mq);
      const top = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.5, mw * 0.98), new THREE.MeshBasicMaterial({ map: textTex('BROADWAY', '#163a8a', '#ffffff', 'bold 90px Questrial', 1024, 128, '#ffffff') })); top.position.copy(V(mx + nx * 1.3, my + ny * 1.3, z + 4.9)); top.rotation.y = ang; grp.add(top);
      const c2 = document.createElement('canvas'); c2.width = 128; c2.height = 1024; const g = c2.getContext('2d'); g.fillStyle = '#163a8a'; g.fillRect(0, 0, 128, 1024); g.strokeStyle = '#ffffff'; g.lineWidth = 8; g.strokeRect(8, 8, 112, 1008); g.fillStyle = '#ffffff'; g.font = 'bold 104px Questrial'; g.textAlign = 'center'; g.textBaseline = 'middle'; [...'BROADWAY'].forEach((ch, i) => g.fillText(ch, 64, 72 + i * 122));
      const bt = new THREE.CanvasTexture(c2); bt.colorSpace = THREE.SRGBColorSpace; const blade = new THREE.Mesh(new THREE.BoxGeometry(1.6, 8, 0.35), new THREE.MeshBasicMaterial({ map: bt })); blade.position.copy(V(mx + nx * 1.0 + ux * (mw / 2 - 0.8), my + ny * 1.0 + uy * (mw / 2 - 0.8), z + 9.2)); blade.rotation.y = ang; grp.add(blade);
      { const sw = new THREE.Mesh(new THREE.CylinderGeometry(1.25, 1.25, 0.3, 20, 1, false, 0, Math.PI), [new THREE.MeshBasicMaterial({ color: 0x163a8a }), new THREE.MeshBasicMaterial({ color: 0xffffff }), new THREE.MeshBasicMaterial({ color: 0xffffff })]);
        sw.position.copy(V(mx + nx * 1.0 + ux * (mw / 2 - 0.8), my + ny * 1.0 + uy * (mw / 2 - 0.8), z + 13.2)); sw.rotation.set(0, ang + Math.PI / 2, Math.PI / 2); sw.rotateX(-0.5); grp.add(sw);
        const ring = new THREE.Mesh(new THREE.TorusGeometry(1.25, 0.07, 4, 20, Math.PI), new THREE.MeshBasicMaterial({ color: 0xffffff })); ring.position.copy(sw.position); ring.rotation.set(0, ang + Math.PI / 2, -0.5); grp.add(ring); }
      lights.push({ pos: V(mx + nx * 2.5, my + ny * 2.5, z + 3.2), col: new THREE.Color(1, 0.9, 0.7), r: 12 }); }
  }
  for (const m of nightOn) m.visible = false;
  return { group: grp, cars, lights, update(n) { const on = n > 0.35; for (const m of nightOn) m.visible = on; for (const m of dayOn) m.visible = !on; } };
}
