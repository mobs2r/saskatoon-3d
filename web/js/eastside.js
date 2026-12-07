// M5b — the whole east side of the island out to Saskatoon's 2009 eastern edge (Haultain, Grosvenor Park, Varsity View, Holliston,
// Brevoort Park, Adelaide-Churchill, Greystone Heights, College Park (+East), Wildwood, Briarwood, Lakeview, Eastview, Nutana Park,
// the U of S and its north lands, Sutherland, Forest Grove, Erindale, Arbor Creek, University Heights, Silverspring). Post-2009
// neighbourhoods (Brighton, Rosewood, Willowgrove, Evergreen, Aspen Ridge) are cut: that is where the sea now begins.
// Data: tools/build_east.py (OSM via Geofabrik, NRCan HRDEM at 8 m) → data/east/. Streaming LOD: 8 m / 32 m terrain chunks,
// 500 m content tiles (full buildings + roads + trees + colliders near, merged flat blocks far), 2 m coast skin near the player.
// The coast (cliffs, beaches, seawall, the East Harbour at the foot of 8th Street, the Lakewood fishing docks) follows a polyline
// with land on its left; the terrain cut is idempotent (h = min(h, profile)) so it sits on the LiDAR, the 8 m grid and the
// synthetic south land alike.
import * as THREE from 'three';
import { V, Geo, buildBuildings, buildRoadTile, buildTrees } from './world.js';
import { terrainMaterial, psxMaterial, PSX } from './psx.js';
import { Kit, mat, signTex, sstep, rng } from './kit3.js';
import { YR, coastY } from './south.js';
import { flattenAirfield, buildAirport, paintAirportLc } from './airport.js';   // m54 EXE International Airport


// m44: dirt.png has a dark wrap seam that tiles as beach furrows. Blend the edges into a cached seamless map.
function seamlessMap(src, pad = 32) {
  if (!src) return src;
  src.userData = src.userData || {};
  if (src.userData._seamless) return src.userData._seamless;
  const img = src.image || src.source?.data;
  if (!img || !img.width) return src;
  const w = img.width, h = img.height;
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const ctx = c.getContext('2d'); ctx.drawImage(img, 0, 0, w, h);
  const id = ctx.getImageData(0, 0, w, h), d = id.data;
  const lerp = (a, b, t) => a + (b - a) * t;
  const mix = (i0, i1, t) => { for (let k = 0; k < 3; k++) d[i1 + k] = lerp(d[i1 + k], d[i0 + k], t); };
  for (let y = 0; y < pad; y++) {
    const t = (y + 0.5) / pad, yBot = h - pad + y;
    for (let x = 0; x < w; x++) mix((y * w + x) * 4, (yBot * w + x) * 4, t);
  }
  for (let x = 0; x < pad; x++) {
    const t = (x + 0.5) / pad, xR = w - pad + x;
    for (let y = 0; y < h; y++) mix((y * w + x) * 4, (y * w + xR) * 4, t);
  }
  ctx.putImageData(id, 0, 0);
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = src.colorSpace;
  tex.minFilter = src.minFilter; tex.magFilter = src.magFilter;
  tex.needsUpdate = true;
  src.userData._seamless = tex;
  return tex;
}

// m51: smooth fine-grain silt (T.dirt reads as cobble up close — do not use it for the north-join bank)
function siltTex() {
  if (siltTex._t) return siltTex._t;
  const c = document.createElement('canvas'); c.width = 256; c.height = 256;
  const g = c.getContext('2d');
  const img = g.createImageData(256, 256), d = img.data;
  const hsh = (x, y) => { const v = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return v - Math.floor(v); };
  for (let y = 0; y < 256; y++) for (let x = 0; x < 256; x++) {
    const n = 0.55 * hsh(x * 0.35, y * 0.35) + 0.30 * hsh(x * 0.9 + 3, y * 0.9) + 0.15 * hsh(x * 2.7, y * 2.3);
    const i = (y * 256 + x) * 4;
    d[i] = 198 + n * 28; d[i + 1] = 184 + n * 24; d[i + 2] = 150 + n * 18; d[i + 3] = 255;
  }
  g.putImageData(img, 0, 0);
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.NoColorSpace;
  tex.minFilter = THREE.LinearMipmapLinearFilter; tex.magFilter = THREE.LinearFilter;
  tex.generateMipmaps = true; tex.needsUpdate = true;
  siltTex._t = tex; return tex;
}
// m70c: grainy desaturated pale-tan for Bare Bum Beach (m70 silt+hot tint read as highlighter yellow)
function campSandTex() {
  if (campSandTex._t) return campSandTex._t;
  const c = document.createElement('canvas'); c.width = 256; c.height = 256;
  const g = c.getContext('2d');
  const img = g.createImageData(256, 256), d = img.data;
  const hsh = (x, y) => { const v = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return v - Math.floor(v); };
  for (let y = 0; y < 256; y++) for (let x = 0; x < 256; x++) {
    const n = 0.42 * hsh(x * 0.28, y * 0.28) + 0.32 * hsh(x * 0.85 + 4, y * 0.9) + 0.18 * hsh(x * 2.4, y * 2.1) + 0.08 * hsh(x * 7.1 + y * 0.3, y * 6.4);
    const i = (y * 256 + x) * 4;
    // pale tan, pulled off yellow: more grey-brown grain
    // m70c2: greyer, the warm sun + tint was pushing it orange
    d[i] = 166 + n * 34; d[i + 1] = 160 + n * 30; d[i + 2] = 150 + n * 26; d[i + 3] = 255;
  }
  g.putImageData(img, 0, 0);
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.NoColorSpace;
  tex.minFilter = THREE.LinearMipmapLinearFilter; tex.magFilter = THREE.LinearFilter;
  tex.generateMipmaps = true; tex.needsUpdate = true;
  campSandTex._t = tex; return tex;
}

export const FINE = [-1672, -1628, 610, 1140];
// m52: shared so buildEastSide and buildCoastProps can both skip / cover the same Hampton + north-join boxes
const inShorePt = (x, y) => (x >= -5500 && x <= -4500 && y >= 5100 && y <= 6000) || (x >= 1150 && x <= 2000 && y >= 6350 && y <= 6900);
const inShore = (x0, y0, x1, y1) => inShorePt(x0, y0) && inShorePt(x1, y0) && inShorePt(x0, y1) && inShorePt(x1, y1);
// m53: Hampton low-frequency relief (90–200 m swells, <= ~2 m, max grade ~8%). No d-dependence, so no contour rings.
const hamRelief = (x, y) => 1.6 * (0.9 * Math.sin(0.029 * x + 0.012 * y + 1.3) + 0.7 * Math.sin(-0.016 * x + 0.034 * y + 0.4) + 0.4 * Math.sin(0.051 * x + 0.043 * y + 2.1));
const hamReliefG0 = (x, y) => [0.9 * 0.029 * Math.cos(0.029 * x + 0.012 * y + 1.3) - 0.7 * 0.016 * Math.cos(-0.016 * x + 0.034 * y + 0.4) + 0.4 * 0.051 * Math.cos(0.051 * x + 0.043 * y + 2.1),
  0.9 * 0.012 * Math.cos(0.029 * x + 0.012 * y + 1.3) + 0.7 * 0.034 * Math.cos(-0.016 * x + 0.034 * y + 0.4) + 0.4 * 0.043 * Math.cos(0.051 * x + 0.043 * y + 2.1)];
const hamReliefG = (x, y) => { const g = hamReliefG0(x, y); return [g[0] * 1.6, g[1] * 1.6]; };
const hamFade = (x, y) => Math.max(0, Math.min(1, Math.min(x + 5500, -4500 - x, y - 5100, 6000 - y) / 80));
const h53 = (x, y) => { const v = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return v - Math.floor(v); };
const vn53 = (x, y) => { const i = Math.floor(x), j = Math.floor(y), f = x - i, g = y - j, u = f * f * (3 - 2 * f), w = g * g * (3 - 2 * g); return (h53(i, j) * (1 - u) + h53(i + 1, j) * u) * (1 - w) + (h53(i, j + 1) * (1 - u) + h53(i + 1, j + 1) * u) * w; };
          // the old 2 m LiDAR mesh; everything else draws from the 8 m east grid
const SOUTHMESH = [-2480, 1336, -4300, YR];   // m28: -3400 -> -4300 with the moved south coast             // south.js draws the synthetic south land here
const OLDR = [-1672, -1628, 1331, 1637];

export async function loadEast(vurl) {
  const [meta, buf, roads] = await Promise.all([fetch(vurl('data/east/meta.json')).then(r => r.json()), fetch(vurl('data/east/height_e.bin')).then(r => r.arrayBuffer()), fetch(vurl('data/east/roads_e.json')).then(r => r.json())]);
  meta.H = new Int16Array(buf); meta.roads = roads; meta.vurl = vurl;
  // m28: the south coast moved ~900 m south; the 8 m height grid gains 125 rows below its old south edge (y -2720 -> -3720). Heights south of
  // Ruth St come from south.js's synthetic plateau anyway, so the pad just repeats the edge row. meta.grid stays as-is (tile keys use it).
  // m28: 125 rows south (y -2720 -> -3720). m43: 110 columns west (x -7480 -> -8360) so the terrain mesh
  // reaches the west_coast (min x ≈ -8126). Without this pad the far-west shore sat over a void: ground.at
  // was profile-cut, but chunks only covered the raster. New cells copy the old west/south edge (the coast
  // cut then carves the beach). meta.grid stays put so tile keys do not shift.
  { const G = meta.hgrid || meta.grid, PADY = 125, PADX = 110, W0 = G.w, H0 = G.h, W2 = W0 + PADX, H2h = H0 + PADY, src = meta.H;
    const H2 = new Int16Array(H2h * W2);
    for (let j = 0; j < H2h; j++) {
      const srow = Math.max(0, Math.min(H0 - 1, j - PADY)), base = srow * W0, edge = src[base];
      const dest = j * W2; for (let i = 0; i < PADX; i++) H2[dest + i] = edge; H2.set(src.subarray(base, base + W0), dest + PADX);
    }
    meta.H = H2; meta.hgrid = { ...G, x0: G.x0 - PADX * G.step, w: W2, y0: G.y0 - PADY * G.step, h: H2h }; }
  // m54: the NW shore now bulges north to y≈7490 around the EXE airfield, past the raster's north edge (y=6888). Pad 104 rows
  // (to y≈7720): the real edge row eases into a 320 m running mean of itself plus a faint swell, so there are no north-south streaks.
  { const G = meta.hgrid, PADN = 104, W = G.w, H0 = G.h, src = meta.H, H3 = new Int16Array((H0 + PADN) * W), R = 20;
    H3.set(src); const e0 = (H0 - 1) * W, sm = new Float32Array(W);
    for (let i = 0; i < W; i++) { let a = 0, n = 0; for (let k = -R; k <= R; k++) { const ii = i + k; if (ii < 0 || ii >= W) continue; a += src[e0 + ii]; n++; } sm[i] = a / n; }
    for (let j = 1; j <= PADN; j++) { const u = Math.min(1, j / 24), t = u * u * (3 - 2 * u), d = (H0 - 1 + j) * W, y = G.y0 + (H0 - 1 + j) * G.step;
      for (let i = 0; i < W; i++) { const x = G.x0 + i * G.step, sw = (Math.sin(x * 0.0041 + 1.3) * Math.sin(y * 0.0037 + 0.4) * 0.6 + Math.sin(x * 0.011 + y * 0.009) * 0.25) / G.scale;
        H3[d + i] = Math.round(src[e0 + i] * (1 - t) + (sm[i] + sw) * t); } }
    meta.H = H3; meta.hgrid = { ...G, h: H0 + PADN }; }
  // m54: EXE airport data (runways, taxiways, aprons, buildings, Airport Drive loop). Its roads are drivable like the farm roads.
  try { meta.airport = await fetch(vurl('data/east/airport.json')).then(r => r.json()); for (const r of meta.airport.roads) roads.push({ n: r.n, k: r.k, w: r.w, pts: r.pts, e: 1, oneway: r.oneway || 0 }); } catch (e) { console.warn('airport', e); }
  try { meta.farms = await fetch(vurl('data/east/farms.json')).then(r => r.json()); for (const r of meta.farms.roads) roads.push({ n: r.n, k: 'gravel', w: 8, pts: r.pts, e: 1, oneway: 0, gravel: 1 }); } catch (e) { console.warn('farms', e); }   // M8b
  return meta;
}

// ---------- coast: polyline (land on the left), spatial hash, signed distance ----------
const DS54 = 1562.4;   // m54: coast length added by the airfield bulge (tools/m54_coast.py → meta.m54.dL); s constants past it shift
const SEG = [[0, 880, 'cliff'], [880, 1300, 'docks'], [1300, 1650, 'cliff'], [1650, 2200, 'beach'], [2200, 2380, 'cliff'], [2380, 2770, 'seawall'], [2770, 3290, 'harbour'],
  [3290, 4150, 'cliff'], [4150, 4800, 'beach'], [4800, 8500, 'cliff'], [8500, 9300, 'beach'], [9300, 11900, 'cliff'], [11900, 12700, 'beach'], [12700, 15700, 'cliff'],
  [15700, 16680, 'bank'],   // m45: bank starts before the southward jog so the east headland is not a blocky mesa
  // m41 west / NW / SW shore: grass banks, beaches at Hampton / Parkridge / Montgomery (s after the east coast ≈ 16680 m)
  // m54: the NW shore now bulges north around the EXE airfield (meta.m54: +DS54 m of coast after s≈19090). The old
  // 21000–22400 cliff sat inside the replaced stretch; the bulge is a grass bank and the beach resumes ~350 m before the old shore.
  [16680, 24050, 'bank'], [24050, 25000 + DS54, 'beach'], [25000 + DS54, 30200 + DS54, 'bank'], [30200 + DS54, 31800 + DS54, 'beach'], [31800 + DS54, 33800 + DS54, 'bank'], [33800 + DS54, 1e9, 'beach']];
const QP = { harbour: [45, 0.14, 420], seawall: [14, 0.5, 260], docks: [30, 0.2, 360] };   // apron width, bank grade, reach
const BL = 30;
export const SH = 3020;   // East Harbour centre (where 8th Street meets the coast)
function closeAlongSouth(from, P0) {
  const pts = [];
  const x0 = from[0], x1 = P0[0], dir = x1 >= x0 ? 1 : -1;
  for (let x = x0 + dir * 80; dir * x < dir * x1; x += dir * 80) pts.push([x, coastY(x)]);
  pts.push([P0[0], coastY(P0[0])], P0);
  return pts;
}
function northCap(a, b) {
  // m45: sine bulge due north of the chord (a perpendicular bulge hooked east of the east shore and gouged the plateau)
  const dx = b[0] - a[0], dy = b[1] - a[1], R = 55, pts = [];
  for (let i = 1; i <= 10; i++) {
    const u = i / 11, bulge = Math.sin(u * Math.PI);
    pts.push([a[0] + dx * u, a[1] + dy * u + R * bulge]);
  }
  return pts;
}

function makeCoast(east, west, se) {
  const P0 = east[0], Pn = east[east.length - 1];
  // m44: close the north join with a rounded cap (replaces the m43 midpoint slash)
  let P = (west && west.length) ? (() => { const a = east[east.length - 1], b = west[0], d = Math.hypot(b[0] - a[0], b[1] - a[1]); return d > 40 ? east.concat(northCap(a, b), west) : east.concat(west); })() : east;
  // m59: the SE shore (meta.se_coast, ends exactly on east[0]) is appended after the west shore. The segment between them crosses the
  // south.js Exhibition zone, whose coast stays south.js's own: it is never put in the spatial hash, so q() never returns it.
  let gapI = -1;
  if (se && se.length > 1 && west && west.length && P !== east) { gapI = P.length - 1; P.push(...se); }
  const n = P.length, S = new Float64Array(n), tx = new Float64Array(n), ty = new Float64Array(n);
  for (let i = 1; i < n; i++) S[i] = S[i - 1] + Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]);
  for (let i = 0; i < n - 1; i++) { const L = Math.hypot(P[i + 1][0] - P[i][0], P[i + 1][1] - P[i][1]) || 1; tx[i] = (P[i + 1][0] - P[i][0]) / L; ty[i] = (P[i + 1][1] - P[i][1]) / L; }
  tx[n - 1] = tx[n - 2]; ty[n - 1] = ty[n - 2];
  const C = 64, R = 440, grid = new Map(), key = (i, j) => i * 65536 + j;
  for (let i = 0; i < n - 1; i++) { if (i === gapI) continue; const a = P[i], b = P[i + 1];
    for (let gi = Math.floor((Math.min(a[0], b[0]) - R) / C); gi <= Math.floor((Math.max(a[0], b[0]) + R) / C); gi++) for (let gj = Math.floor((Math.min(a[1], b[1]) - R) / C); gj <= Math.floor((Math.max(a[1], b[1]) + R) / C); gj++) { const k = key(gi, gj); let L = grid.get(k); if (!L) grid.set(k, L = []); L.push(i); } }
  // far land/sea raster (32 m) from the closed polygon. m40: west raster starts at x=-11000 so the far west is no longer forced to land.
  const alongSouth = (a, b) => { const out = []; for (let x = a[0] + 80; x < b[0] - 40; x += 80) out.push([x, coastY(x)]); return out; };
  const poly = gapI >= 0 ? P.slice(0, gapI + 1).concat(alongSouth(P[gapI], P[gapI + 1]), P.slice(gapI + 1, n - 1))
    : (west && west.length)
    ? P.concat(closeAlongSouth(P[n - 1], P0))
    : P.concat([[Pn[0] - 9000, Pn[1]], [-12000, -9000], [P0[0], -9000]]);
  const FX = -11000, FY = -6000, FS = 32, FW = 690, FH = 510, far = new Uint8Array(FW * FH);
  for (let j = 0; j < FH; j++) { const y = FY + (j + 0.5) * FS, xs = [];
    for (let i = 0, k = poly.length - 1; i < poly.length; k = i++) { const a = poly[i], b = poly[k]; if ((a[1] > y) !== (b[1] > y)) xs.push(a[0] + (y - a[1]) / (b[1] - a[1]) * (b[0] - a[0])); }
    xs.sort((p, q) => p - q); for (let m = 0; m + 1 < xs.length; m += 2) for (let i = Math.max(0, Math.ceil((xs[m] - FX) / FS - 0.5)); i < FW && FX + (i + 0.5) * FS < xs[m + 1]; i++) far[j * FW + i] = 1; }
  const landFar = (x, y) => { const i = Math.floor((x - FX) / FS), j = Math.floor((y - FY) / FS); return i < 0 || j < 0 || i >= FW || j >= FH ? true : far[j * FW + i] === 1; };
  const out = { d: 0, s: 0, i: 0 };
  function q(x, y) {
    const L = grid.get(key(Math.floor(x / C), Math.floor(y / C))); if (!L) return null;
    let best = 1e18, bi = -1, bt = 0;
    for (const i of L) { const a = P[i], dx = P[i + 1][0] - a[0], dy = P[i + 1][1] - a[1], l2 = dx * dx + dy * dy || 1; let t = ((x - a[0]) * dx + (y - a[1]) * dy) / l2; t = t < 0 ? 0 : t > 1 ? 1 : t; const ex = x - a[0] - dx * t, ey = y - a[1] - dy * t, d2 = ex * ex + ey * ey; if (d2 < best) { best = d2; bi = i; bt = t; } }
    const a = P[bi], b = P[bi + 1], cr = (b[0] - a[0]) * (y - a[1]) - (b[1] - a[1]) * (x - a[0]);
    out.d = cr > 0 ? Math.sqrt(best) : -Math.sqrt(best); out.s = S[bi] + bt * (S[bi + 1] - S[bi]); out.i = bi; return out;
  }
  function frame(s) { let lo = 0, hi = n - 1; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (S[m] <= s) lo = m; else hi = m; } const t = Math.min(1, Math.max(0, (s - S[lo]) / ((S[lo + 1] - S[lo]) || 1)));
    const x = P[lo][0] + (P[lo + 1][0] - P[lo][0]) * t, y = P[lo][1] + (P[lo + 1][1] - P[lo][1]) * t; const ux = tx[lo], uy = ty[lo]; return { x, y, ux, uy, nx: -uy, ny: ux, a: Math.atan2(uy, ux) }; }
  const at = (s, d) => { const f = frame(s); return [f.x + f.nx * d, f.y + f.ny * d]; };
  const gap = gapI >= 0 ? [S[gapI], S[gapI + 1]] : null, inGap = (s) => !!gap && s > gap[0] - 2 && s < gap[1] + 2;
  return { P, S, len: S[n - 1], q, frame, at, landFar, landPoly: poly, gap, inGap };
}
export function typeW(s) {
  let i = SEG.findIndex(g => s >= g[0] && s < g[1]); if (i < 0) i = SEG.length - 1;
  const g = SEG[i], w = {}; const add = (k, f) => { w[k] = (w[k] || 0) + f; };
  if (i > 0 && s < g[0] + BL) { const t = sstep(g[0] - BL, g[0] + BL, s); add(SEG[i - 1][2], 1 - t); add(g[2], t); }
  else if (i < SEG.length - 1 && s > g[1] - BL) { const t = sstep(g[1] - BL, g[1] + BL, s); add(g[2], 1 - t); add(SEG[i + 1][2], t); }
  else add(g[2], 1);
  if (w.gap !== undefined && Object.keys(w).length > 1) { delete w.gap; let t = 0; for (const k in w) t += w[k]; for (const k in w) w[k] /= t; }   // m59
  return w;
}
export const typeAt = (s) => { const w = typeW(s); let b = null, bw = -1; for (const k in w) if (w[k] > bw) { bw = w[k]; b = k; } return b; };
const wig = (s) => 8 * Math.sin(s / 41) + 4 * Math.sin(s / 13.7 + 1) + 2 * Math.sin(s / 5.3 + 2);
const nz = (x, y) => Math.sin(x * 1.7) * Math.cos(y * 1.3) * 0.6 + Math.sin(x * 0.53 + y * 0.31) * 0.9;
function profile(d, s, x, y) {
  // m44: long bank at the north join so the 31 m plateau ramps down instead of knifing
  if (s >= 15700 && s < 18500) {
    // m46: longer foreshore so the waterline isn't an 8 m dark lip
    // m47: flatter last metres so the water edge isn't a sharp dark step
    return d >= 80 ? 31 + (d - 80) * 0.05 + nz(x, y) * 0.3
      : d >= 12 ? 1.55 + (d - 12) / 68 * 29.45 + nz(x, y) * 0.2
      : d >= -6 ? 0.16 + (d + 6) / 18 * 1.39 + nz(x, y) * 0.05
      : d >= -22 ? -0.18 + (d + 22) / 16 * 0.34
      : Math.max(-8, -0.18 + (d + 22) * 0.1);
  }
  const w = typeW(s); let P = 0, ws = 0, reach = 260;
  for (const k in w) if (QP[k]) reach = Math.max(reach, QP[k][2]);
  if (d > reach) return Infinity;
  for (const k in w) { let p;
    if (k === 'gap' || k === 'mouth') continue;   // m59: q() never returns gap s; the river-mouth crossing never cuts (river bed stays)
    if (k === 'cliff') { const dd = d + wig(s) * 0.7; p = dd >= 0 ? -4 + dd * 3.2 + nz(x, y) * 1.5 : Math.max(-10, -4 + dd * 0.3); }
    else if (k === 'beach') {
      if (s >= 16680) {
        // m42: a sandy shelf above the ice line (leadMask treats h < 0.8 as water, so the old 0.6 m shelf read as shore ice)
        p = d >= 28 ? 2.2 + (d - 28) * 0.22 + nz(x, y) * 0.3 : d >= 4 ? 1.15 + (d - 4) / 24 * 1.05 : d >= -6 ? -1.0 + (d + 6) / 10 * 2.15 : Math.max(-8, -1.0 + (d + 6) * 0.15);
      } else p = d >= 40 ? 3 + (d - 40) * 0.42 : d >= -30 ? -2.4 + 5.4 * sstep(-30, 40, d) : Math.max(-8, -2.4 + (d + 30) * 0.12);
    } else if (k === 'bank') {
      if (s >= 16680) p = d >= 16 ? 1.8 + (d - 16) * 0.18 + nz(x, y) * 0.4 : d >= -6 ? -0.8 + 2.6 * sstep(-6, 16, d) : Math.max(-8, -0.8 + (d + 6) * 0.15);
      else p = d >= 24 ? 2.2 + (d - 24) * 0.18 + nz(x, y) * 0.4 : d >= -12 ? -1.6 + 3.8 * sstep(-12, 24, d) : Math.max(-8, -1.6 + (d + 12) * 0.15);
    }
    else { const [Q, g] = QP[k]; p = d >= 0 ? (d < Q ? 3.0 : 3.0 + (d - Q) * g) : -6.5; }
    P += p * w[k]; ws += w[k]; }
  return ws > 0 ? P / ws : Infinity;
}

// ---------- ground: old LiDAR inside FINE, 8 m east grid elsewhere (blended 24 m) — installed BEFORE prepSouth ----------
export function installEastGround(E, ground) {
  const G = E.hgrid || E.grid, H = E.H, sc = G.scale, W = G.w, Hh = G.h;
  // m52: blur the 8 m height grid on the Hampton bluff only (no buildings/trees in this box).
  // Stronger / wider than the first pass: the visible field was the iso-d coast profile, not the
  // 8 m terraces, but once cut() stops capping to that profile the lidar has to be calm.
  // Land-only, 64 m Gaussian, 48 m fade at the box edge. Does not write height_e.bin.
  { const X0 = -5480, X1 = -4520, Y0 = 5180, Y1 = 5980, R = 8, step = G.step;
    const i0 = Math.max(R, Math.floor((X0 - G.x0) / step)), i1 = Math.min(W - 1 - R, Math.ceil((X1 - G.x0) / step));
    const j0 = Math.max(R, Math.floor((Y0 - G.y0) / step)), j1 = Math.min(Hh - 1 - R, Math.ceil((Y1 - G.y0) / step));
    const src = Int16Array.from(H), s2 = 2 * (R / 1.8) * (R / 1.8);
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
      if (src[j * W + i] * sc < 0.35) continue;
      const x = G.x0 + i * step, y = G.y0 + j * step;
      const fade = Math.max(0, Math.min(1, Math.min(x - X0, X1 - x, y - Y0, Y1 - y) / 48));
      if (fade <= 0) continue;
      let num = 0, den = 0, tot = 0;
      for (let dj = -R; dj <= R; dj++) for (let di = -R; di <= R; di++) {
        const wgt = Math.exp(-(di * di + dj * dj) / s2), h = src[(j + dj) * W + (i + di)];
        tot += wgt; if (h * sc < 0.25) continue; num += h * wgt; den += wgt;
      }
      if (den < tot * 0.4) continue;
      H[j * W + i] = (src[j * W + i] * (1 - fade) + (num / den) * fade) | 0;
    }
  }
  try { flattenAirfield(E.airport, G, H); } catch (e) { console.warn('airfield flatten', e); }   // m54: calm plateau under runways / taxiways / aprons
  const cr1 = (p0, p1, p2, p3, u) => { const u2 = u * u, u3 = u2 * u; return 0.5 * ((2 * p1) + (-p0 + p2) * u + (2 * p0 - 5 * p1 + 4 * p2 - p3) * u2 + (-p0 + 3 * p1 - 3 * p2 + p3) * u3); };
  const Hxy = (i, j) => H[Math.max(0, Math.min(Hh - 1, j)) * W + Math.max(0, Math.min(W - 1, i))] * sc;
  const eAtBilin = (x, y) => { let fx = (x - G.x0) / G.step, fy = (y - G.y0) / G.step; fx = Math.min(Math.max(fx, 0), W - 1.001); fy = Math.min(Math.max(fy, 0), Hh - 1.001);
    const i = Math.floor(fx), j = Math.floor(fy), a = fx - i, b = fy - j; const h00 = Hxy(i, j), h10 = Hxy(i + 1, j), h01 = Hxy(i, j + 1), h11 = Hxy(i + 1, j + 1);
    return a >= b ? h00 + (h10 - h00) * a + (h11 - h10) * b : h00 + (h11 - h01) * a + (h01 - h00) * b; };
  const eAtCubic = (x, y) => {
    let fx = (x - G.x0) / G.step, fy = (y - G.y0) / G.step;
    fx = Math.min(Math.max(fx, 1), W - 2.001); fy = Math.min(Math.max(fy, 1), Hh - 2.001);
    const i = Math.floor(fx), j = Math.floor(fy), a = fx - i, b = fy - j;
    const r0 = cr1(Hxy(i - 1, j - 1), Hxy(i, j - 1), Hxy(i + 1, j - 1), Hxy(i + 2, j - 1), a);
    const r1 = cr1(Hxy(i - 1, j), Hxy(i, j), Hxy(i + 1, j), Hxy(i + 2, j), a);
    const r2 = cr1(Hxy(i - 1, j + 1), Hxy(i, j + 1), Hxy(i + 1, j + 1), Hxy(i + 2, j + 1), a);
    const r3 = cr1(Hxy(i - 1, j + 2), Hxy(i, j + 2), Hxy(i + 1, j + 2), Hxy(i + 2, j + 2), a);
    return cr1(r0, r1, r2, r3, b);
  };
  // m47: bicubic on the Hampton bluff, west beaches, and north-join bank so 2 m lod isn't 8 m planar facets
  const eAt = (x, y) => ((x < -4300 && y > 4900 && y < 6400) || (x > 1100 && x < 2000 && y > 6350 && y < 6900)) ? eAtCubic(x, y) : eAtBilin(x, y);
  const old = ground.at.bind(ground); E.eAt = eAt;
  ground.at = (x, y) => {
    const dx = Math.max(FINE[0] - x, x - FINE[2], 0), dy = Math.max(FINE[1] - y, y - FINE[3], 0);
    if (dx === 0 && dy === 0) return old(x, y);
    const e = eAt(x, y), dd = Math.max(dx, dy); if (dd >= 24 || x > OLDR[2] || y > OLDR[3] || x < OLDR[0]) return e;
    const t = sstep(0, 24, dd); return old(x, y) * (1 - t) + e * t;
  };
  ground.eastAt = eAt;
}

// ---------- coast cut, sea, bounds, roads — installed after prepRail ----------
export function prepEastCoast(S, ground, E) {
  if (E.m59?.seg && !SEG.m59) { const k = SEG.findIndex(g => g[0] >= 31800 + DS54 - 1); if (k > 0) { SEG.splice(k, SEG.length - k, ...E.m59.seg); SEG.m59 = 1; } }   // m59
  const CO = makeCoast(E.coast, E.west_coast, E.se_coast); E.CO = CO;
  const preS = ground.at.bind(ground), at0 = ground.at0 || preS, GX = E.m59?.gap;
  // m59: south.js's synthetic coast (a straight east-west line) only governs the Exhibition coast now (x GX[0]..GX[1]).
  // West of it the real terrain runs on (the river leaves the island on its real SW course); east of it the coast-free
  // south.js plateau runs on; in both, makeCoast's rounded shore cuts the sea.
  const plat = (x, y) => { const e = at0(x, YR), d = YR - y; return e - 0.032 * Math.min(d, 450) - 0.006 * Math.max(0, d - 450) + 1.2 * Math.sin(x / 210) * sstep(0, 200, d) + 1.6 * Math.sin(x / 330 + y / 270) * sstep(450, 700, d); };
  const realS = (x, y) => { if (y >= -2716) return at0(x, y); const b = at0(x, -2716), k = sstep(-2716, -2900, y);   // below the DEM's south edge: gentle relief, water stays water
    return b > 2 ? b + (1.6 * Math.sin(x / 190 + y / 230) + 0.9 * Math.sin(x / 71 - y / 53) - 0.012 * (-2716 - y)) * k * sstep(2, 8, b) : b; };
  const RW = GX ? [GX[0] - 240, GX[0] + 20] : null, SE = GX ? [GX[1], GX[1] + 120] : null;
  const pre = !GX ? preS : (x, y) => { if (y >= YR) return preS(x, y);
    if (x < RW[1]) { const r = realS(x, y); if (x <= RW[0]) return r; const t = sstep(RW[0], RW[1], x); return r * (1 - t) + preS(x, y) * t; }
    if (x > SE[0] && y < coastY(x) + 60) { const p = plat(x, y); if (x >= SE[1]) return p; const t = sstep(SE[0], SE[1], x); return preS(x, y) * (1 - t) + p * t; }
    return preS(x, y); };
  E.pre = pre;
  // m52: a true plane for the Hampton bluff (fit to the local shoreline). z=f(d) on a 3 m XY
  // dress aliases as concentric ridges; a plane meshed on XY has no contour rings at all.
  let hamX = 0, hamY = 0, hamN = 0, hamPts = [];
  for (let s = 22000 + DS54; s <= 25500 + DS54 && s <= CO.len; s += 40) {
    const a = CO.at(s, 0);
    if (a[0] >= -5550 && a[0] <= -4450 && a[1] >= 5050 && a[1] <= 6050) { hamPts.push(a); hamX += a[0]; hamY += a[1]; hamN++; }
  }
  if (hamN) { hamX /= hamN; hamY /= hamN; }
  let sxx = 0, sxy = 0, syy = 0;
  for (const a of hamPts) { const dx = a[0] - hamX, dy = a[1] - hamY; sxx += dx * dx; sxy += dx * dy; syy += dy * dy; }
  const hamAng = 0.5 * Math.atan2(2 * sxy, sxx - syy || 1e-9);
  let hamNx = -Math.sin(hamAng), hamNy = Math.cos(hamAng);
  if (hamNx * (-4980 - hamX) + hamNy * (5585 - hamY) < 0) { hamNx = -hamNx; hamNy = -hamNy; }   // +d inland
  const hamD = (x, y) => (x - hamX) * hamNx + (y - hamY) * hamNy;
  const cut = (x, y, h) => { const r = CO.q(x, y); if (!r) return CO.landFar(x, y) ? h : Math.min(h, -10); const p = profile(r.d, r.s, x, y);
    // m42: the coast cut is a min, so a higher west-beach profile alone would leave the old ice-level shelf. Force the shelf.
    const ty = typeAt(r.s);
    // m52: Hampton visible surface is the fitted plane (calm slope), blended to lidar only far inland
    // and pulled to a dry shelf at the real waterline so a curved coast still meets the sea.
    if (x >= -5500 && x <= -4500 && y >= 5100 && y <= 6000) {
      const ham = Math.max(0, Math.min(1, Math.min(x + 5500, -4500 - x, y - 5100, 6000 - y) / 80));
      let hh;
      if (r.d < -2) hh = Math.min(h, Math.max(-8, -0.2 + (r.d + 2) * 0.15));
      else {
        const dP = hamD(x, y);
        const zP = 0.95 + Math.max(0, dP) * 0.14 + hamRelief(x, y) * sstep(6, 45, r.d);   // m53: gentle swells, none at the lip
        const t = sstep(140, 240, dP);
        hh = zP * (1 - t) + h * t;
        const tW = sstep(-1, 16, r.d);
        hh = hh * tW + (0.95 + Math.max(0, r.d) * 0.06) * (1 - tW);
        if (r.d >= 0) hh = Math.max(hh, 0.9);
      }
      if (ham >= 1) return hh;
      const old = (r.s >= 15700 && r.s < 18500 && r.d >= -22 && r.d < 110) ? p
        : (r.s >= 16680 && r.d >= -8 && r.d < 36 && (ty === 'beach' || ty === 'bank')) ? p
        : (p < h ? p : h);
      return hh * ham + old * (1 - ham);
    }
    if (r.s >= 15700 && r.s < 18500 && r.d >= -22 && r.d < 110) return p;   // m47: force the flatter north-join waterline
    if (r.s >= 16680 && r.d >= -8 && r.d < 36 && (ty === 'beach' || ty === 'bank') && Number.isFinite(p)) return p;
    return p < h ? p : h; };
  ground.at = GX ? (x, y) => (y < YR && x > GX[0] && x < GX[1]) ? pre(x, y) : cut(x, y, pre(x, y)) : (x, y) => cut(x, y, pre(x, y));   // m59: south.js cuts its own coast in its zone
  E.lowered = (x, y) => { const r = CO.q(x, y); if (!r) return CO.landFar(x, y) ? 0 : 99; const p = profile(r.d, r.s, x, y); return p === Infinity ? 0 : Math.max(0, pre(x, y) - p); };
  const seaPrev = S.seaAt; S.seaAt = (x, y) => (seaPrev?.(x, y)) || ((() => { const r = CO.q(x, y); return r ? r.d < 3 : !CO.landFar(x, y); })() && ground.at(x, y) < 0.05);
  (S.play.extra ||= []).push([1331, -3135, 7700, 6700], [-700, 1637, 1331, 6700], [455, -3135, 1331, 1637]);   // m28: south bound -2235 -> -3135
  if (E.west) S.play.extra.push([-1680, 1637, -700, 3300]);   // WEST W1: Caswell Hill / west Central Industrial (life + traffic spawn there too)
  // WEST W2 (m17): Mayfair west of x=-700 (life + traffic spawn there too)
  if (E.west && (E.west.chunks || []).includes('W2')) S.play.extra.push([-1460, 3200, -700, 4480]);
  if (E.west && (E.west.chunks || []).includes('W3')) S.play.extra.push([-1680, 3000, 4000, 6880], [-1680, 1637, -700, 3300]);   // W3 + m39 Lawson Heights north (height grid now to y=6880)
  if (E.west && (E.west.chunks || []).includes('W4')) S.play.extra.push([-8200, -3200, -1680, 7000]);   // m40: far west to the new shore (no invisible walls; the sea is the edge)
  if (E.airport) S.play.extra.push([-4600, 5200, -500, 7650]);   // m54: the airfield bulge north of y=7000 (no invisible walls; the sea is the edge)
  S.meta.waterExt = [-11000, -9600, 11000, 10000];   // m59: the far prairie skirt (-3 m, r 9000) showed as a far 'shore' south of y=-6000   // m40: water plane covers the west and north-west sea
  S.meta.seaMask = seaMaskCanvas(CO);
  try { S.meta.leadMask = leadMask(E, ground); } catch (e) { console.warn('leadMask', e); }   // M8a: distance-to-bank for shore ice vs open channel
  // the 8th Street approach down the cove to the East Harbour apron + Harbour Road along it
  const A = CO.at(SH, 26), e8 = E.e8th || [6874, -186];
  const mid = [(e8[0] + A[0]) / 2, (e8[1] + A[1]) / 2];
  E.extraRoads = [{ n: '8th Street East', k: 'secondary', w: 12, pts: [e8, mid, A] }, { n: 'East Harbour Road', k: 'tertiary', w: 10, pts: Array.from({ length: 13 }, (_, i) => CO.at(SH - 240 + i * 40, 26)) }];
  for (const r of E.extraRoads) E.roads.push({ ...r, e: 1 });
  console.log('east side: coast', Math.round(CO.len), 'm; drive roads', E.roads.length);
}
// M8a: per 8 m cell, distance (m) from the nearest bank, over the whole east grid → R8 texture (value = metres * 2, cap 127 m).
// The river shader keeps shore-fast ice shelves along the banks and an open dark channel down the middle (late November).
function leadMask(E, ground) {
  const G = E.hgrid || E.grid, W = G.w, Hh = G.h, sc = G.scale, H = E.H, D = new Float32Array(W * Hh), BIG = 1e6;
  for (let j = 0; j < Hh; j++) for (let i = 0; i < W; i++) { const x = G.x0 + i * G.step, y = G.y0 + j * G.step;
    const inF = x >= FINE[0] && x <= FINE[2] && y >= FINE[1] && y <= FINE[3]; const h = inF ? ground.at(x, y) : H[j * W + i] * sc; D[j * W + i] = h < 0.8 ? BIG : 0; }
  const A = 1, B = Math.SQRT2;
  for (let j = 0; j < Hh; j++) for (let i = 0; i < W; i++) { const k = j * W + i; let d = D[k]; if (!d) continue;
    if (i > 0) d = Math.min(d, D[k - 1] + A); if (j > 0) { d = Math.min(d, D[k - W] + A); if (i > 0) d = Math.min(d, D[k - W - 1] + B); if (i < W - 1) d = Math.min(d, D[k - W + 1] + B); } D[k] = d; }
  for (let j = Hh - 1; j >= 0; j--) for (let i = W - 1; i >= 0; i--) { const k = j * W + i; let d = D[k]; if (!d) continue;
    if (i < W - 1) d = Math.min(d, D[k + 1] + A); if (j < Hh - 1) { d = Math.min(d, D[k + W] + A); if (i < W - 1) d = Math.min(d, D[k + W + 1] + B); if (i > 0) d = Math.min(d, D[k + W - 1] + B); } D[k] = d; }
  const u8 = new Uint8Array(W * Hh); for (let k = 0; k < W * Hh; k++) u8[k] = Math.min(255, Math.round(D[k] * G.step * 2));
  const t = new THREE.DataTexture(u8, W, Hh, THREE.RedFormat, THREE.UnsignedByteType); t.magFilter = t.minFilter = THREE.LinearFilter; t.generateMipmaps = false; t.unpackAlignment = 1; t.needsUpdate = true;
  return { tex: t, region: [G.x0, G.y0, (W - 1) * G.step, (Hh - 1) * G.step] };
}
function seaMaskCanvas(CO) {
  const c = document.createElement('canvas'); c.width = 512; c.height = 512; const g = c.getContext('2d'); const X0 = -11000, Y0 = -6000, WX = 22000, WY = 16000;
  g.fillStyle = '#fff'; g.fillRect(0, 0, 512, 512); g.fillStyle = '#000'; g.beginPath();
  const tp = (x, y) => [(x - X0) / WX * 512, (1 - (y - Y0) / WY) * 512];
  const poly = CO.landPoly;
  poly.forEach((p, i) => { const [u, v] = tp(p[0], p[1]); i ? g.lineTo(u, v) : g.moveTo(u, v); }); g.closePath(); g.fill();
  // m28: the south sea (south of the moved south coast) is open water all the way east too, not river ice
  g.fillStyle = '#fff'; g.beginPath(); { let k = 0; for (let x = X0; x <= X0 + WX; x += 16) { const [u, v] = tp(x, coastY(x) - 40); k++ ? g.lineTo(u, v) : g.moveTo(u, v); } const [u1, v1] = tp(X0 + WX, Y0), [u0, v0] = tp(X0, Y0); g.lineTo(u1, v1); g.lineTo(u0, v0); } g.closePath(); g.fill();
  const t = new THREE.CanvasTexture(c); t.flipY = true; t.magFilter = t.minFilter = THREE.LinearFilter; t.generateMipmaps = false; t.colorSpace = THREE.NoColorSpace;
  return { tex: t, region: [X0, Y0, WX, WY] };
}

// ---------- build: terrain chunks, content tiles, coast skin + coast props ----------
export function buildEastSide({ scene, S, ground, T, col, DAY, treeCards, camera }) {
  const E = window.__EASTDATA, CO = E.CO, G = E.hgrid || E.grid, GT = E.grid;   // m28: raster grid (padded) vs tile grid
  const L = E.lc, padM = Math.max(0, L.x0 - G.x0);
  let tmat;
  const lcTex = new THREE.TextureLoader().load(E.vurl('data/east/lc_e.png'), (tex) => { expandWestLc(tex); expandNorthLc(tex); airLc(tex); paintShoreLc(tex); });
  lcTex.colorSpace = THREE.NoColorSpace; lcTex.generateMipmaps = false; lcTex.magFilter = lcTex.minFilter = THREE.NearestFilter; lcTex.wrapS = lcTex.wrapT = THREE.ClampToEdgeWrapping; lcTex.flipY = true;
  tmat = terrainMaterial({ ...T, groundmap: lcTex }, { region: [L.x0, L.y0, L.x0 + L.w * L.step, L.y0 + L.h * L.step] });
  function expandWestLc(tex) {
    // m44: lc_e.png stops at x=-7480; the height pad reaches x=-8360. Do not mirror the
    // classified landcover (that made a blocky quilt of roads and gravel). Blend the
    // west-edge colour into a smooth late-autumn prairie.
    if (!tmat || padM < 8 || !tex || !tex.image || tex.userData.westPad) return;
    const pad = Math.round(padM / L.step), img = tex.image;
    if (img.width >= L.w + pad - 1 && tex.userData.westPad === 2) { tmat.uniforms.uRegion.value.set(L.x0 - padM, L.y0, L.w * L.step + padM, L.h * L.step); return; }
    const c = document.createElement('canvas'); c.width = (img.width >= L.w + pad - 1 ? img.width : img.width + pad); c.height = img.height;
    const ctx = c.getContext('2d');
    if (img.width >= L.w + pad - 1) ctx.drawImage(img, 0, 0); else ctx.drawImage(img, pad, 0);
    const sh = img.height;
    const edge = ctx.getImageData(pad, 0, 1, sh), out = ctx.createImageData(pad, sh);
    const e = edge.data, d = out.data;
    const hash = (x, y) => { const n = Math.abs(Math.sin(x * 12.9898 + y * 78.233) * 43758.5453); return n - Math.floor(n); };
    const fade = (u) => u * u * (3 - 2 * u);
    const vnoise = (x, y) => { const i = Math.floor(x), j = Math.floor(y), fx = x - i, fy = y - j, u = fade(fx), v = fade(fy);
      return hash(i, j) * (1 - u) * (1 - v) + hash(i + 1, j) * u * (1 - v) + hash(i, j + 1) * (1 - u) * v + hash(i + 1, j + 1) * u * v; };
    for (let y = 0; y < sh; y++) {
      const sr = e[y * 4], sg = e[y * 4 + 1], sb = e[y * 4 + 2];
      for (let x = 0; x < pad; x++) {
        const n = vnoise(x * 0.03, y * 0.03) * 0.62 + vnoise(x * 0.09 + 9, y * 0.09) * 0.38;
        const pr = 150 + (n - 0.5) * 34, pg = 140 + (n - 0.5) * 26, pb = 108 + (n - 0.5) * 20;
        const t = fade(Math.min(1, Math.max(0, (pad - 1 - x) / 24)));
        const di = (y * pad + x) * 4;
        d[di] = Math.max(0, Math.min(255, sr * (1 - t) + pr * t));
        d[di + 1] = Math.max(0, Math.min(255, sg * (1 - t) + pg * t));
        d[di + 2] = Math.max(0, Math.min(255, sb * (1 - t) + pb * t));
        d[di + 3] = 255;
      }
    }
    ctx.putImageData(out, 0, 0); tex.image = c; tex.needsUpdate = true; tex.userData.westPad = 2;
    tmat.uniforms.uRegion.value.set(L.x0 - padM, L.y0, L.w * L.step + padM, L.h * L.step);
  }
  // m54: lc_e.png stops at y=6880; the airfield bulge reaches y≈7490. Add rows on top (row 0 is north) of plain
  // autumn lawn (class 1) with the same quantised leaf / frost noise the m39 strip used, so the clamp does not streak.
  function airLc(tex) { try { paintAirportLc(tex, L, padM, E.airport, E.roads); } catch (e) { console.warn('airport lc', e); } }   // m54
  function expandNorthLc(tex) {
    if (!tmat || !tex || !tex.image || tex.userData.northPad || !tex.userData.westPad) return;
    const PADN = 210, img = tex.image, c = document.createElement('canvas'); c.width = img.width; c.height = img.height + PADN;
    const ctx = c.getContext('2d'); ctx.drawImage(img, 0, PADN);
    const out = ctx.createImageData(c.width, PADN), d = out.data;
    const hash = (x, y) => { const n = Math.abs(Math.sin(x * 12.9898 + y * 78.233) * 43758.5453); return n - Math.floor(n); };
    const fade = (u) => u * u * (3 - 2 * u);
    const vnoise = (x, y) => { const i = Math.floor(x), j = Math.floor(y), fx = x - i, fy = y - j, u = fade(fx), v = fade(fy);
      return hash(i, j) * (1 - u) * (1 - v) + hash(i + 1, j) * u * (1 - v) + hash(i, j + 1) * (1 - u) * v + hash(i + 1, j + 1) * u * v; };
    for (let j = 0; j < PADN; j++) for (let i = 0; i < c.width; i++) {
      const k = (j * c.width + i) * 4, lv = Math.max(0, Math.min(1, vnoise(i / 12, j / 12) * 1.6 - 0.7)), sn = Math.max(0, Math.min(1, vnoise(i / 20 + 7, j / 20) * 1.5 - 0.6));
      d[k] = 1; d[k + 1] = Math.floor(lv * 255 / 64) * 64; d[k + 2] = Math.floor(sn * 255 / 64) * 64; d[k + 3] = 255;
    }
    ctx.putImageData(out, 0, 0); tex.image = c; tex.needsUpdate = true; tex.userData.northPad = 1;
    tmat.uniforms.uRegion.value.set(L.x0 - padM, L.y0, L.w * L.step + padM, (L.h + PADN) * L.step);
  }
  // m49: replace classified landcover on the Hampton bluff and north-join bank with a
  // procedural grass/sand blend by height and slope, plus a lighter wet-sand band. Roads stay sharp.
  function paintShoreLc(tex) {
    if (!tex || !tex.image || tex.userData.shorePaint) return;
    const img = tex.image, pad = Math.max(0, Math.round(padM / L.step));
    const c = document.createElement('canvas'); c.width = img.width; c.height = img.height;
    const ctx = c.getContext('2d'); ctx.drawImage(img, 0, 0);
    const w = c.width, h = c.height, src = ctx.getImageData(0, 0, w, h), d = src.data;
    const x0 = L.x0 - pad * L.step, y0 = L.y0, st = L.step;
    const isRoad = (k) => { const c = d[k]; return c === 6 || c === 7 || c === 11; };   // m50: lc red is a class index (6 asphalt, 7 concrete)
    const inPaint = (x, y) => (x < -4300 && y > 4900 && y < 6400) || (x > 1100 && x < 2000 && y > 6350 && y < 6900);
    const fade = (u) => u * u * (3 - 2 * u);
    const hash = (x, y) => { const n = Math.abs(Math.sin(x * 12.9898 + y * 78.233) * 43758.5453); return n - Math.floor(n); };
    const vnoise = (x, y) => { const i = Math.floor(x), j = Math.floor(y), fx = x - i, fy = y - j, u = fade(fx), v = fade(fy);
      return hash(i, j) * (1 - u) * (1 - v) + hash(i + 1, j) * u * (1 - v) + hash(i, j + 1) * (1 - u) * v + hash(i + 1, j + 1) * u * v; };
    // m50: gm.r is a class index (1=lawn, 6=asphalt, 10=pale dirt/sand), not an RGB colour. m49 painted colours, so the shader never saw a grass blend.
    const at = (ground && typeof ground.at === 'function') ? ground.at : () => 8;
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
      const x = x0 + i * st, y = y0 + (h - 1 - j) * st; // flipY: row 0 is north
      if (!inPaint(x, y)) continue;
      const k = (j * w + i) * 4; if (isRoad(k)) continue;
      const elev = at(x, y);
      const rq = CO.q ? CO.q(x, y) : null;
      const dd = rq ? rq.d : (elev < 1.2 ? elev - 2 : 40);
      const n = vnoise(x * 0.02, y * 0.02) * 0.55 + vnoise(x * 0.07 + 4, y * 0.07) * 0.45;
      const sandAmt = fade(Math.max(0, Math.min(1, (8 - dd) / 12))) * 0.8 + fade(Math.max(0, Math.min(1, (2.4 - elev) / 3.2))) * 0.5;
      const cls = sandAmt + (n - 0.5) * 0.15 > 0.45 ? 10 : 1;
      d[k] = cls; d[k + 1] = 128 + (n - 0.5) * 20; d[k + 2] = 64;
    }
    ctx.putImageData(src, 0, 0); tex.image = c; tex.needsUpdate = true; tex.userData.shorePaint = 1;
  }
  if (lcTex.image && lcTex.image.width) { expandWestLc(lcTex); expandNorthLc(lcTex); airLc(lcTex); paintShoreLc(lcTex); }
  if (E.farms) { const ft = new THREE.TextureLoader().load(E.vurl('data/east/farm_e.png')); ft.colorSpace = THREE.NoColorSpace; ft.generateMipmaps = false; ft.magFilter = ft.minFilter = THREE.NearestFilter; ft.flipY = true;
    tmat.uniforms.uFarm.value = ft; tmat.uniforms.uFarmR.value.set(...E.farms.region); tmat.uniforms.uFarmOn.value = 1; }   // M8b farmland surface classes
  const root = new THREE.Group(); root.name = 'eastside'; scene.add(root);
  const coastDrop = (x, y) => { const r = CO.q(x, y); if (!r) return 0; const a = Math.abs(r.d); return a < 160 ? 1.0 * (1 - sstep(120, 160, a)) : 0; };
  const fineDrop = (x, y) => { const dx = Math.max(FINE[0] - x, x - FINE[2], 0), dy = Math.max(FINE[1] - y, y - FINE[3], 0), dd = Math.max(dx, dy); return dd < 20 ? 0.18 : 0; };
  // --- terrain chunks (64 cells of 8 m = 512 m) ---
  const CS = 512, CX0 = G.x0, CY0 = G.y0, NCX = Math.ceil((G.w - 1) * G.step / CS), NCY = Math.ceil((G.h - 1) * G.step / CS), chunks = [];
  const inFine = (x0, y0, x1, y1) => x0 >= FINE[0] && x1 <= FINE[2] && y0 >= FINE[1] && y1 <= FINE[3];
  const inSouth = (x0, y0, x1, y1) => x0 >= SOUTHMESH[0] && x1 <= SOUTHMESH[1] && y0 >= SOUTHMESH[2] && y1 <= SOUTHMESH[3];
  // inShorePt / inShore are module-level (m52) so coast dresses can skip these boxes too
  function chunkMesh(c, s) {
    const st = G.step * s, n = Math.round(CS / st), W = n + 1, pos = new Float32Array(W * W * 3), uv = new Float32Array(W * W * 2), idx = [];
    for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) { const x = c.x0 + i * st, y = c.y0 + j * st, k = j * W + i, h = ground.at(x, y) - coastDrop(x, y) - fineDrop(x, y) - (s > 1 ? 0.25 : 0) - (ground.press ? ground.press(x, y) : 0); pos[k * 3] = x; pos[k * 3 + 1] = h; pos[k * 3 + 2] = -y; }
    const land4 = (x0, y0, x1, y1) => ground.at(x0, y0) > -1.0 && ground.at(x1, y0) > -1.0 && ground.at(x0, y1) > -1.0 && ground.at(x1, y1) > -1.0;
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const x = c.x0 + i * st, y = c.y0 + j * st; if (inFine(x, y, x + st, y + st) || inSouth(x, y, x + st, y + st) || (inShore(x, y, x + st, y + st) && land4(x, y, x + st, y + st))   /* m53: land4 threshold -1.0 so 8 m cells can't poke through the dress at the bank kink */) continue; const a = j * W + i, b = a + 1, cc = a + W, d = cc + 1; idx.push(a, b, d, a, d, cc); }
    if (!idx.length) return null;
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
    const m = new THREE.Mesh(g, tmat); m.frustumCulled = false; return m;
  }
  for (let cj = 0; cj < NCY; cj++) for (let ci = 0; ci < NCX; ci++) { const x0 = CX0 + ci * CS, y0 = CY0 + cj * CS; if (inFine(x0, y0, x0 + CS, y0 + CS) || inSouth(x0, y0, x0 + CS, y0 + CS)) continue;
    const c = { x0, y0, cx: x0 + CS / 2, cy: y0 + CS / 2, lod: 0, mesh: null }; c.mesh = chunkMesh(c, 4); if (c.mesh) { c.lod = 4; root.add(c.mesh); chunks.push(c); } }
  // --- content tiles ---
  const TL = E.tile, tiles = [];
  for (const k in E.tiles) { const [i, j] = k.replace(/^w/, '').split('_').map(Number);   // WEST W1: 'w' keys = west-bank tiles (tools/build_west.py)
    tiles.push({ k, cx: GT.x0 + (i + 0.5) * TL, cy: GT.y0 + (j + 0.5) * TL, st: 0, data: null, lod1: null, lod0: null, roads: null, col: false }); }
  const NOCOL = { addRing() {}, addPlatform() {}, addCircle() {}, addSeg() {}, addBox() {} };
  const lod1Mat = psxMaterial({ map: T.concrete, vertexColors: true });
  const HP = [[0.86, 0.82, 0.74], [0.8, 0.8, 0.78], [0.72, 0.76, 0.8], [0.84, 0.76, 0.66], [0.7, 0.72, 0.66], [0.9, 0.88, 0.82]];
  function filterTile(t) {   // what the coast cut lowered (the harbour cove, bluffs) is gone; trees/buildings sit on the ground
    t.b = t.b.filter(b => !b.f.some(([x, y]) => E.lowered(x, y) > 0.6));
    t.t = t.t.filter(([x, y]) => E.lowered(x, y) < 0.3);
    // M6c QA: buildings on the coast-cut / ravine slopes were boxes half-sunk into the hill (relief up to 20 m under one house) → drop
    // them; street lights standing in the carriageway (573 found) → moved to the kerb, arm facing the road; trees on the roadway → dropped
    t.b = t.b.filter(b => { let lo = 1e9, hi = -1e9; for (const [x, y] of b.f) { const z = ground.at(x, y); lo = Math.min(lo, z); hi = Math.max(hi, z); } const big = b.f.length > 8 || b.k === 'commercial' || b.k === 'apartments' || b.k === 'industrial'; return hi - lo < (big ? 12 : 6.5); });
    const drv = t.r.filter(r => !['footway', 'path', 'steps', 'cycleway', 'track', 'rail'].includes(r.k) && r.n !== 'rail');
    const nearR = (x, y) => { let best = 1e9, bp = null, bw = 8; for (const r of drv) { const P = r.pts; for (let i = 0; i < P.length - 1; i++) { const a = P[i], b = P[i + 1], ex = b[0] - a[0], ey = b[1] - a[1], L2 = ex * ex + ey * ey || 1, u = Math.max(0, Math.min(1, ((x - a[0]) * ex + (y - a[1]) * ey) / L2)), px = a[0] + ex * u, py = a[1] + ey * u, d = Math.hypot(px - x, py - y); if (d < best) { best = d; bp = [px, py, ex, ey]; bw = r.w || 8; } } } return { d: best, bp, w: bw }; };
    t.t = t.t.filter(([x, y]) => { const q = nearR(x, y); return !(q.bp && q.d < q.w / 2 - 0.3); });
    // M7: clear the island loop's right-of-way (buildings whose footprint comes within 7 m / centre 11 m, trees 5 m, lights 4 m)
    const RD = window.__RAILDIST; if (RD) { t.b = t.b.filter(b => { if (b.f.some(([x, y]) => RD(x, y) < 7)) return false; const cx = b.f.reduce((a, q) => a + q[0], 0) / b.f.length, cy = b.f.reduce((a, q) => a + q[1], 0) / b.f.length; return RD(cx, cy) >= 11; });
      t.t = t.t.filter(([x, y]) => RD(x, y) >= 5); if (t.p) t.p = t.p.filter(p => RD(p[1], p[2]) >= 4); }
    if (t.p) for (const pl of t.p) { const q = nearR(pl[1], pl[2]); if (!q.bp || q.d > q.w / 2 + 0.6) continue; let nx = pl[1] - q.bp[0], ny = pl[2] - q.bp[1], L = Math.hypot(nx, ny); if (L < 0.05) { L = Math.hypot(q.bp[2], q.bp[3]) || 1; nx = -q.bp[3] / L; ny = q.bp[2] / L; } else { nx /= L; ny /= L; }
      const off = q.w / 2 + 1.1; pl[1] = q.bp[0] + nx * off; pl[2] = q.bp[1] + ny * off; pl[3] = (Math.atan2(-ny, -nx) - Math.PI / 2) * 180 / Math.PI; }
    const out = []; for (const r of t.r) { let run = []; const fl = () => { if (run.length >= 2) out.push({ ...r, pts: run }); run = []; }; for (const p of r.pts) { if (E.lowered(p[0], p[1]) > 1.2) fl(); else run.push(p); } fl(); } t.r = out;
  }
  function buildLod1(t) {
    const g = new Geo(false, true), c = new THREE.Color();
    for (const b of t.data.b) { const r = b.f; let gmin = 1e9; for (const p of r) gmin = Math.min(gmin, ground.at(p[0], p[1])); const top = gmin + b.e + (b.k === 'house' ? 1.6 : b.r === 'gable' ? 1.2 : 0), base = gmin - 0.5;
      const pal = b.k === 'house' || b.k === 'garage' ? HP[b.id % HP.length] : [0.78, 0.77, 0.74]; c.setRGB(pal[0] * 0.8, pal[1] * 0.8, pal[2] * 0.8);
      let A = 0; for (let i = 0; i < r.length; i++) { const p = r[i], q = r[(i + 1) % r.length]; A += p[0] * q[1] - q[0] * p[1]; } const ring = A < 0 ? r.slice().reverse() : r;
      for (let i = 0; i < ring.length; i++) { const p = ring[i], q = ring[(i + 1) % ring.length]; g.quad(V(p[0], p[1], base), V(q[0], q[1], base), V(q[0], q[1], top), V(p[0], p[1], top), [0, 0, 1, 0, 1, 1, 0, 1], 0, c); }
      const rc = c.clone().multiplyScalar(0.7); let tris = []; try { tris = THREE.ShapeUtils.triangulateShape(ring.map(p => new THREE.Vector2(p[0], p[1])), []); } catch (e) {}
      for (const tr of tris) { const [a, b2, d] = tr.map(k => ring[k]); g.triangle(V(a[0], a[1], top), V(b2[0], b2[1], top), V(d[0], d[1], top), [0, 0, 0, 0, 0, 0], 0, rc); } }
    const geo = g.build(); if (!geo) return null; const m = new THREE.Mesh(geo, lod1Mat); m.frustumCulled = false; return m;
  }
  function buildLod0(t) {
    const grp = new THREE.Group(), D = t.data, cl = t.col ? NOCOL : col;
    if (D.b.length) try { grp.add(buildBuildings({ buildings: D.b, tint: {} }, ground, T, cl, () => true).group); } catch (e) { console.warn('east bld', t.k, e); }
    if (D.t.length) try { grp.add(buildTrees({ trees: D.t.map(([x, y, sp, s, r]) => [x, y, ground.at(x, y), sp, s, r]) }, T, cl, () => true, null, treeCards)); } catch (e) { console.warn('east trees', t.k, e); }
    if (!t.roads) { t.roads = buildRoadTile(D.r, ground, T, S.__rfx?.taprons?.[t.k]); root.add(t.roads); }   // M11 C2: + junction aprons
    // WEST W1: OSM dual-carriageway medians -> raised grass islands, 0.15 m concrete kerbs (skateable/grindable: platform top)
    if (D.md && D.md.length) { const gg = new Geo(false, false), gk = new Geo(false, false);
      for (const ring0 of D.md) { let A = 0; for (let i = 0; i < ring0.length; i++) { const p = ring0[i], q = ring0[(i + 1) % ring0.length]; A += p[0] * q[1] - q[0] * p[1]; } const ring = A < 0 ? ring0.slice().reverse() : ring0;
        const zt = (x, y) => ground.at(x, y) + 0.16; let tris = []; try { tris = THREE.ShapeUtils.triangulateShape(ring.map(p => new THREE.Vector2(p[0], p[1])), []); } catch (e) {}
        // m19: split long sliver triangles (<= 3.5 m edges) -- the PSX affine mapping smeared the grass on 100+ m triangles into a flat pale plate, and the ground can now dip/rise under the strip
        const emit = (a, b2, d, n) => { const e1 = Math.hypot(b2[0] - a[0], b2[1] - a[1]), e2 = Math.hypot(d[0] - b2[0], d[1] - b2[1]), e3 = Math.hypot(a[0] - d[0], a[1] - d[1]), m = Math.max(e1, e2, e3);
          if (m > 3.5 && n < 14) { if (m === e1) { const q = [(a[0] + b2[0]) / 2, (a[1] + b2[1]) / 2]; emit(a, q, d, n + 1); emit(q, b2, d, n + 1); } else if (m === e2) { const q = [(b2[0] + d[0]) / 2, (b2[1] + d[1]) / 2]; emit(a, b2, q, n + 1); emit(a, q, d, n + 1); } else { const q = [(d[0] + a[0]) / 2, (d[1] + a[1]) / 2]; emit(a, b2, q, n + 1); emit(q, b2, d, n + 1); } return; }
          gg.triangle(V(a[0], a[1], zt(a[0], a[1])), V(b2[0], b2[1], zt(b2[0], b2[1])), V(d[0], d[1], zt(d[0], d[1])), [a[0] / 4, a[1] / 4, b2[0] / 4, b2[1] / 4, d[0] / 4, d[1] / 4]); };
        for (const tr of tris) { const [a, b2, d] = tr.map(k => ring[k]); emit(a, b2, d, 0); }
        for (let i = 0; i < ring.length; i++) { const p = ring[i], q = ring[(i + 1) % ring.length], L = Math.hypot(q[0] - p[0], q[1] - p[1]); if (L < 0.05) continue; gk.quad(V(p[0], p[1], ground.at(p[0], p[1]) - 0.1), V(q[0], q[1], ground.at(q[0], q[1]) - 0.1), V(q[0], q[1], zt(q[0], q[1])), V(p[0], p[1], zt(p[0], p[1])), [0, 0, L / 2, 0, L / 2, 0.15, 0, 0.15]); }
        let mnx = 1e9, mny = 1e9, mxx = -1e9, mxy = -1e9; for (const [x, y] of ring) { mnx = Math.min(mnx, x); mny = Math.min(mny, y); mxx = Math.max(mxx, x); mxy = Math.max(mxy, y); }
        const inR = (x, y) => { let c = false; for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) { const [xi, yi] = ring[i], [xj, yj] = ring[j]; if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) c = !c; } return c; };
        cl.addPlatform({ minx: mnx, miny: mny, maxx: mxx, maxy: mxy, h: (x, y) => inR(x, y) ? zt(x, y) : null }); }
      const g1 = gg.build(), g2 = gk.build(); if (g1) grp.add(new THREE.Mesh(g1, medGrass)); if (g2) grp.add(new THREE.Mesh(g2, medKerb)); }
    if (D.p.length) { const K = new Kit({ col: cl, ground, name: 'el' }); for (const [, x, y, a, gr] of D.p) { const z = ground.at(x, y), ar = a * Math.PI / 180 + Math.PI / 2, pm = gr ? poleG : poleM; K.cyl(x, y, z, 0.09, 7.5, pm, { c: true }); K.box(x + Math.cos(ar) * 1.2, y + Math.sin(ar) * 1.2, z + 7.4, 2.4, 0.2, 0.15, pm, { a: ar }); K.box(x + Math.cos(ar) * 2.2, y + Math.sin(ar) * 2.2, z + 7.25, 0.6, 0.3, 0.12, lampM, { a: ar }); } K.build(grp); }
    // m39: west yard / OSM fences stored on the tile (`f`). Wood, chain-link, or low walls. No debris, no invisible walls.
    if (D.f && D.f.length) try {
      const wood = new Geo(), chain = new Geo(), posts = new Geo(), wall = new Geo();
      for (const f of D.f) {
        const pts = f.pts || [], h = f.h || 1.2;
        for (let i = 0; i < pts.length - 1; i++) {
          const a = pts[i], b = pts[i + 1], L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (L < 0.3) continue;
          const za = ground.at(a[0], a[1]), zb = ground.at(b[0], b[1]);
          cl.addSeg?.(a, b, { zTop: Math.max(za, zb) + h, kind: f.k || 'fence', thin: true });
          if (f.k === 'wall' || f.k === 'retaining_wall') {
            const ang = Math.atan2(b[1] - a[1], b[0] - a[0]);
            wall.box((a[0] + b[0]) / 2, (za + zb) / 2 + h / 2 - 0.2, -(a[1] + b[1]) / 2, L, h + 0.4, 0.3, ang, undefined, 0.5);
            continue;
          }
          const g = f.style === 'chainlink' ? chain : wood, n = Math.max(1, Math.round(L / 2.4));
          for (let k = 0; k < n; k++) {
            const t0 = k / n, t1 = (k + 1) / n, x0 = a[0] + (b[0] - a[0]) * t0, y0 = a[1] + (b[1] - a[1]) * t0, x1 = a[0] + (b[0] - a[0]) * t1, y1 = a[1] + (b[1] - a[1]) * t1;
            const z0 = ground.at(x0, y0), z1 = ground.at(x1, y1), sl = L / n;
            g.quad(V(x0, y0, z0 - 0.05), V(x1, y1, z1 - 0.05), V(x1, y1, z1 + h), V(x0, y0, z0 + h), [0, 0, sl / 1.2, 0, sl / 1.2, h / 1.2, 0, h / 1.2]);
            posts.beam(V(x0, y0, z0 - 0.1), V(x0, y0, z0 + h + 0.06), f.style === 'chainlink' ? 0.06 : 0.1);
          }
          if (i === pts.length - 2) posts.beam(V(b[0], b[1], zb - 0.1), V(b[0], b[1], zb + h + 0.06), f.style === 'chainlink' ? 0.06 : 0.1);
        }
      }
      const addF = (geo, opts) => { const g = geo.build(); if (!g) return; const m = new THREE.Mesh(g, psxMaterial(opts)); m.frustumCulled = false; grp.add(m); };
      addF(wood, { map: T.fence_wood, side: THREE.DoubleSide }); addF(chain, { map: T.chainlink, alphaTest: 0.03, blend: true, side: THREE.DoubleSide });
      addF(posts, { map: T.steel, tint: 0x8a8a84 }); addF(wall, { map: T.concrete, tint: 0xc8c4bc });
    } catch (e) { console.warn('east fence', t.k, e); }
    t.col = true; return grp;
  }
  const poleM = mat({ map: T.steel, tint: 0x8a8e90 }), poleG = mat({ map: T.steel, tint: 0x4f6a52 }) /* m20: green steel (Nutana/Broadway 2009 refs) */, lampM = mat(0xffc070);
  const medGrass = mat({ map: T.grass_dormant, tint: 0x86955f }), medKerb = mat({ map: T.concrete, tint: 0xc8c4bc }); medGrass.side = medKerb.side = THREE.DoubleSide;
  let inflight = 0;
  function fetchTile(t) { t.st = 1; inflight++; fetch(E.vurl(`data/east/tiles/t_${t.k}.json`)).then(r => r.json()).then(d => { filterTile(d); t.data = d; t.st = 2; }).catch(e => { console.warn('tile', t.k, e); t.st = -1; }).finally(() => inflight--); }
  // --- coast skin (2 m) chunks near the player ---
  const SK = 128, skins = new Map();
  for (let i = 0; i < CO.P.length; i += 4) { const [x, y] = CO.P[i]; for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) { const ki = Math.floor(x / SK) + dx, kj = Math.floor(y / SK) + dy, k = ki + ',' + kj; if (!skins.has(k)) skins.set(k, { ki, kj, cx: (ki + 0.5) * SK, cy: (kj + 0.5) * SK, mesh: null }); } }
  const sandMap = seamlessMap(T.dirt); const siltMap = siltTex();
  const skinMats = [mat({ map: T.grass_dormant, vertexColors: true }), mat({ map: T.concrete, tint: 0x8c8780, vertexColors: true }), mat({ map: sandMap, tint: 0xd8c8a0, vertexColors: true }), mat({ map: T.dirt, tint: 0x6a645c, vertexColors: true }), mat({ map: T.concrete, tint: 0xa8a49c, vertexColors: true }), mat({ map: siltMap, tint: 0xd4c4a0, vertexColors: true, upFlat: true })];   // m51: [5] smooth silt, no cobble
  for (const m of skinMats) { m.polygonOffset = true; m.polygonOffsetFactor = -2; m.polygonOffsetUnits = -6; }
  const hsh = (x, y) => { const v = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return v - Math.floor(v); };
  const vn = (x, y) => { const i = Math.floor(x), j = Math.floor(y), f = x - i, g = y - j, u = f * f * (3 - 2 * f), w = g * g * (3 - 2 * g); return (hsh(i, j) * (1 - u) + hsh(i + 1, j) * u) * (1 - w) + (hsh(i, j + 1) * (1 - u) + hsh(i + 1, j + 1) * u) * w; };
  function skinMesh(sk) {
    const s = 2, n = SK / s, W = n + 1, x0 = sk.ki * SK, y0 = sk.kj * SK, P = [], cls = new Uint8Array(W * W), D = new Float32Array(W * W), SS = new Float32Array(W * W), keep = new Uint8Array(W * W);
    for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) { const x = x0 + i * s, y = y0 + j * s, k = j * W + i, h = ground.at(x, y); P.push(x, y, h); const r = CO.q(x, y); if (!r) continue; D[k] = r.d; SS[k] = r.s;
      if (r.d < -80 || r.d > 175) continue;
      if (inShorePt(x, y)) continue;   // m52: shorePatch is the surface here (no cobble skin punch-through)
      const ty = typeAt(r.s); if (ty === 'mouth' || (r.s > 32000 && h < -0.3 && r.d > 0)) continue;   // m59
      keep[k] = 1;
      const sl = Math.abs(ground.at(x + 1.5, y) - ground.at(x - 1.5, y)) + Math.abs(ground.at(x, y + 1.5) - ground.at(x, y - 1.5));
      let c = 0;
      const westSand = r.s >= 16680 && (ty === 'beach' || ty === 'bank') && r.d > -2 && r.d < (ty === 'beach' ? 32 : 14);
      // m49: at Hampton / north-join, class by height and slope — sand near the water, grass up the bank, no dark dirt waterline
      const shoreProc = r.s >= 15700 || inShorePt(x, y);
      if (shoreProc) {
        // m51: smooth silt near the water, dry grass up the bank — never T.dirt cobble or rock
        if (r.d < 14 && h < 3.2) c = 5;
        else c = 0;
      } else if (h < 0.35 && r.d < 0) c = 3; else if (westSand) c = 2; else if (sl > 2.4) c = 1; else if (ty === 'beach' && r.d < 44 && r.d > -2) c = 2; else if (ty === 'bank' && r.d < 8 && r.d > -2) c = 2; else if (QP[ty] && r.d >= 0 && r.d < QP[ty][0] + 1) c = 4; else if (ty === 'cliff' && r.d < 30 && vn(x * 0.2, y * 0.2) > 0.62) c = 1;
      cls[k] = c; }
    const PRI = [0, 4, 2, 3, 1, 5], buf = [[], [], [], [], [], []];
    const push = (m, k) => buf[m].push(k);
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const a = j * W + i, b = a + 1, c = a + W, d = c + 1; if (!(keep[a] & keep[b] & keep[c] & keep[d])) continue;
      for (const tri of [[a, b, d], [a, d, c]]) { let best = 0; for (const q of tri) if (PRI[cls[q]] > PRI[best]) best = cls[q]; for (const q of tri) push(best, q); } }
    const pos = [], uv = [], colA = [], groups = [];
    for (let m = 0; m < 6; m++) { const st = pos.length / 3;
      for (const k of buf[m]) { const x = P[k * 3], y = P[k * 3 + 1], h = P[k * 3 + 2]; pos.push(x, h, -y);
        const n1 = vn(x * 0.09, y * 0.11), n2 = vn(x * 0.5 + 9, y * 0.5), n3 = vn(x * 1.9, y * 2.3);
        let br = 0.8 + 0.3 * n1 + 0.12 * (n2 - 0.5), cr = 1, cg = 1, cb = 1;
        if (m === 1) { if (SS[k] >= 16680) { uv.push((x * 0.737 + y * 0.676) / 13 + (n1 - 0.5) * 0.2, (-x * 0.676 + y * 0.737) / 13); } else { uv.push(SS[k] / 5, h / 5); } const strata = 0.9 + 0.08 * Math.sin(h * 1.3 + 3.0 * n1 + 2.2 * Math.sin((SS[k] >= 16680 ? x : SS[k]) * 0.045)) + 0.2 * (n3 - 0.5) + 0.15 * (vn(x * 0.3, h * 0.5) - 0.5); br *= strata; if (h > 6 && n2 > 0.66) { cr = 0.86; cg = 0.92; cb = 0.78; } if (h < 2.2) { br *= 0.7; } }   // m44: west rock uses world UVs so beaches don't inherit coast-aligned stripes
        else if (m === 2) { uv.push((x * 0.737 + y * 0.676) / 13 + (n1 - 0.5) * 0.22, (-x * 0.676 + y * 0.737) / 13 + (n2 - 0.5) * 0.12); br *= 1.02 + 0.04 * (n2 - 0.5); const wet = Math.max(0, Math.min(1, 1 - (D[k] + 1) / 5)); if (SS[k] >= 15700) { br *= 1.08 + 0.10 * wet; cr = 1.06 + 0.05 * wet; cg = 1.03 + 0.04 * wet; cb = 0.98 + 0.04 * wet; } else { br *= 1.04 - 0.10 * wet; } }   // m49: lighter wet-sand band at Hampton / north-join
        else if (m === 3) { uv.push(x / 6, y / 6); br *= 0.75 + 0.3 * n2; }
        else if (m === 5) { uv.push(x / 11, y / 11); br *= 1.06 + 0.04 * (n2 - 0.5); cr = 1.05; cg = 1.02; cb = 0.94; }   // m51: fine silt, no cobble UV
        else if (m === 0) { uv.push(x / 6, y / 6); if (n3 > 0.8) br *= 0.8; cr = 1.02; cb = 0.9; }
        else uv.push(x / 6, y / 6);
        colA.push(Math.min(1.3, br * cr), Math.min(1.3, br * cg), Math.min(1.3, br * cb)); }
      groups.push([st, pos.length / 3 - st]); }
    if (!pos.length) return null;
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(colA, 3));
    groups.forEach(([st, c], m) => c && g.addGroup(st, c, m)); g.computeVertexNormals();
    // m45: sand (and west beach rock) use up-normals so the 2 m skin doesn't Gouraud-stripe the slope
    { const nor = g.getAttribute('normal');
      for (const m of [1, 2]) { const [st, c] = groups[m]; if (!c) continue; for (let i = 0; i < c; i++) { const vi = st + i; if (m === 2 || SS[buf[m][i]] >= 16680) nor.setXYZ(vi, 0, 1, 0); } }
      nor.needsUpdate = true; }
    const me = new THREE.Mesh(g, skinMats); me.frustumCulled = false; me.name = 'east-skin'; return me;
  }
  // --- coast props (built once) ---
  const coastP = buildCoastProps({ root, S, ground, T, col, DAY, CO, E });
  // m53: sparse brush, shrubs and a few bare trees on the Hampton bank (cards + trunk, ~14 tris each)
  try {
    const r53 = rng(5353), list = [];
    for (let k = 0; k < 3000 && list.length < 460; k++) {
      const x = -5470 + r53() * 940, y = 5130 + r53() * 840, q = CO.q(x, y); if (!q || q.d < 14 || q.d > 200) continue;
      if (hamFade(x, y) < 1) continue;
      const z = ground.at(x, y); if (!(z > 1.2)) continue;
      const clump = vn53(x / 55 + 3.7, y / 55 + 1.1); if (clump < 0.38 + 0.3 * r53()) continue;
      const tree = q.d > 45 && r53() < 0.16;
      const sp = tree ? (r53() < 0.5 ? 'ash' : r53() < 0.6 ? 'poplar' : 'elm') : 'shrub';
      const sc = tree ? 0.55 + r53() * 0.35 : 0.5 + r53() * 0.6;
      list.push([x, y, z, sp, sc, Math.floor(r53() * 360)]);
    }
    if (list.length) { const tg = buildTrees({ trees: list }, T, col, () => true, null, treeCards); tg.name = 'hampton-brush'; root.add(tg); }
  } catch (e) { console.warn('hampton brush', e); }
  // --- streaming update ---
  let lastT = 0;
  // m54: EXE International Airport (own file). Built once; hidden when the camera is far away.
  let AP = null; try { AP = buildAirport({ root, S, ground, T, col, A: E.airport }); } catch (e) { console.warn('airport build', e); }
  window.__AIRPORT = AP;
  function update() {
    const cp = camera.position, cx = cp.x, cy = -cp.z;
    let budget = 4;
    if (AP) AP.grp.visible = Math.hypot(cx + 2300, cy - 6300) < 4200;
    // terrain LOD
    for (const c of chunks) { const d = Math.max(Math.abs(c.cx - cx), Math.abs(c.cy - cy)) - CS / 2;
      // m46: 2 m terrain on the north-join bank and west beach/bluff so 8 m facets don't read as steps or terrace rings
      if (c.fine == null) {
        c.fine = 0;
        for (const [x, y] of [[c.x0, c.y0], [c.x0 + CS, c.y0], [c.x0, c.y0 + CS], [c.x0 + CS, c.y0 + CS], [c.cx, c.cy]]) {
          const r = CO.q(x, y); if (!r) continue;
          if (r.s >= 15700 && r.s < 18500 && r.d > -50 && r.d < 240) { c.fine = 1; break; }
          const ty = typeAt(r.s);
          if (r.s >= 16680 && r.d > -30 && r.d < 420 && (ty === 'beach' || ty === 'bank')) { c.fine = 1; break; }
          if (inShorePt(x, y)) { c.fine = 1; break; }   // m50: Hampton lookout / north-join even when d > 420
        }
      }
      const want = (d < 560 && c.fine) ? 0.25 : d < 700 ? 1 : 4;
      if (want !== c.lod && budget > 0) { const m = chunkMesh(c, want); if (m) { root.remove(c.mesh); c.mesh.geometry.dispose(); c.mesh = m; root.add(m); } c.lod = want; budget--; } }
    // tiles
    for (const t of tiles) { const d = Math.hypot(t.cx - cx, t.cy - cy);
      if (t.st === 0 && d < 2900 && inflight < 3) fetchTile(t);
      if (t.st >= 2) {
        if (t.lod1 === null && budget > 0 && d < 2900) { t.lod1 = buildLod1(t) || 0; if (t.lod1) root.add(t.lod1); budget--; }   // W1 fix: a tile with no buildings returned null and was rebuilt every frame, eating the whole budget (tiles after it never built)
        if (d < 760 && !t.lod0 && budget > 0) { t.lod0 = buildLod0(t); root.add(t.lod0); budget -= 2; }
        if (t.lod0 && d > 1500) { root.remove(t.lod0); t.lod0.traverse(o => { if (o.geometry) o.geometry.dispose(); }); t.lod0 = null; }
        const near = !!t.lod0 && d < 1000; if (t.lod0) t.lod0.visible = near; if (t.lod1) t.lod1.visible = !near && d < 3000; if (t.roads) t.roads.visible = d < 1300;
      } }
    // coast skin (own budget — far-west tile streaming used to starve the beach dress)
    let skinBudget = 4;
    for (const sk of skins.values()) { const d = Math.hypot(sk.cx - cx, sk.cy - cy);
      if (!sk.mesh && d < 640 && skinBudget > 0) { sk.mesh = skinMesh(sk) || 0; if (sk.mesh) root.add(sk.mesh); skinBudget--; }
      else if (sk.mesh && d > 900) { root.remove(sk.mesh); sk.mesh.geometry.dispose(); sk.mesh = null; } else if (sk.mesh === 0 && d > 900) sk.mesh = null; }
  }
  const ready = () => tiles.filter(t => t.st >= 2).length;
  // pre-warm around the player's start
  return { root, update, paved: coastP.paved, CO, tiles, chunks, skins, ready, typeAt };
}

// ---------- coast props: quays, East Harbour, fishing docks, seawall, beaches, cliffs + talus + sea stacks, ice ----------
function buildCoastProps({ root, S, ground, T, col, DAY, CO, E }) {
  const K = new Kit({ col, ground, name: 'eastcoast' }), r = rng(2009);
  const conc = mat({ map: T.concrete, tint: 0xc8c4bc }), conc2 = mat({ map: T.concrete, tint: 0x9a968e }), asph = mat({ map: T.asphalt, tint: 0xb0b0b0 });
  const planks = mat({ map: T.planks, tint: 0xa89070 }), plankW = mat({ map: T.planks, tint: 0x7a6a58 }), wood = mat({ map: T.board, tint: 0x6a5038 }), bark = mat({ map: T.bark, tint: 0x9a9080 });
  const steel = mat({ map: T.steel, tint: 0x8a9094 }), rust = mat({ map: T.steel, tint: 0x8a5a3a }), white = mat(0xe8e6e0), black = mat(0x1a1a1a), yellow = mat(0xd8a820), red = mat(0xb02a22), navy = mat(0x22304a), tire = mat(0x141414), green = mat(0x3a5a3a);
  const L = CO.len, at = CO.at, fr = CO.frame;
  const ok = (s, t, th = 0.98) => (typeW(s)[t] || 0) >= th;
  // quays (harbour / seawall / docks): wall face at d=0 from the seabed up to the apron, cope (grindable), bollards + tyres
  for (const t of ['harbour', 'seawall', 'docks']) {
    let run = [];
    const flush = () => { if (run.length > 1) { K.grind('rail_abs', run.map(([x, y]) => [x, y, 3.35])); } run = []; };
    for (let s = 0; s < L; s += 4) { if (!ok(s, t)) { flush(); continue; } const a = at(s, 0.6), b = at(s + 4, 0.6); K.wall(a, b, -6.5, 9.5, 1.2, conc2); const c1 = at(s, 0.2), c2 = at(s + 4, 0.2); K.wall(c1, c2, 3.0, 0.35, 0.6, conc, { top: true }); run.push(c1);
      if (Math.round(s) % 16 === 0) { const [x, y] = at(s, 1.4); K.cyl(x, y, 3.0, 0.22, 0.75, black, { c: true, top: true }); const f = fr(s); const [tx, ty] = at(s, -0.25); K.cyl(tx, ty, 1.6, 0.42, 0.35, tire, { rz: Math.PI / 2, a: f.a }); } }
    flush();
  }
  // seawall promenade: rail, benches, lamps
  for (let s = 0; s < L; s += 3) { if (!ok(s, 'seawall')) continue; const [x, y] = at(s, 0.9), [x2, y2] = at(s + 3, 0.9); K.box(x, y, 3.0, 0.08, 0.08, 1.05, steel); K.beam([x, y, 4.0], [x2, y2, 4.0], 0.07, steel);
    if (Math.round(s) % 36 === 0) { const [bx, by] = at(s, 6); K.box(bx, by, 3.0, 1.8, 0.5, 0.45, wood, { c: true, top: true, kind: 'bench', a: fr(s).a }); const [lx, ly] = at(s + 18, 3); K.cyl(lx, ly, 3, 0.08, 5.5, steel); K.box(lx, ly, 8.4, 0.5, 0.5, 0.3, mat(0xffd890)); } }
  // ---------- the East Harbour ----------
  { const f0 = fr(SH);
    // two piers out into the harbour
    for (const ds of [-130, 120]) { const s = SH + ds, f = fr(s);
      for (let d = 0; d > -72; d -= 3) { const [x, y] = at(s, d); K.box(x, y, 2.6, 6, 3.1, 0.4, planks, { a: f.a, top: true, c: false }); if (d % 9 === 0) for (const o of [-2.8, 2.8]) { const px = x + f.ux * o, py = y + f.uy * o; K.cyl(px, py, -6, 0.25, 9.4, wood); } }
      const [ex, ey] = at(s, -72); K.box(ex, ey, 2.6, 7, 1, 1.0, wood, { a: f.a, c: true });
      // boats moored along both sides
      const names = ['MISS NUTANA', 'PRAIRIE GULL', 'LADY ADELAIDE', 'ERINDALE STAR', 'BRIARWOOD', 'KESTREL II', 'NORTHERN PIKE'];
      for (let k = 0; k < 3; k++) for (const side of [-1, 1]) { if (r() < 0.25) continue; const d = -14 - k * 18, [x, y] = at(s + side * 7.8, d), Lb = 9 + r() * 5, hc = [white, navy, red, green][Math.floor(r() * 4)], a = f.a + Math.PI / 2;
        K.box(x, y, -0.4, Lb, 3.2, 1.5, hc, { a }); K.box(x, y, 1.1, Lb * 0.95, 3.0, 0.15, plankW, { a, top: true }); const cx = x - Math.cos(a) * Lb * 0.15, cy = y - Math.sin(a) * Lb * 0.15; K.box(cx, cy, 1.25, Lb * 0.35, 2.2, 1.7, white, { a }); K.box(cx, cy, 2.95, Lb * 0.38, 2.4, 0.12, black, { a });
        const nm = names[(k * 2 + (side > 0 ? 1 : 0) + (ds > 0 ? 3 : 0)) % names.length], st = signTex(256, 48, '#e8e6e0', [{ t: nm, size: 26, color: '#202020' }]); K.plane(x + Math.cos(a + Math.PI / 2) * 1.62, y + Math.sin(a + Math.PI / 2) * 1.62, 0.5, Lb * 0.5, 0.6, mat({ map: st, side: THREE.DoubleSide }), a); } }
    // buildings on the apron / cove floor
    const bld = (s, d, lx, ly, h, m, roofM) => { const [x, y] = at(s, d), a = fr(s).a; K.box(x, y, 2.9, lx, ly, h, m, { a, c: true, rep: 3 }); K.box(x, y, 2.9 + h, lx + 0.6, ly + 0.6, 0.4, roofM || conc2, { a, top: true }); return [x, y, a]; };
    const shedM = mat({ map: T.board, tint: 0xb04a32 }), coM = mat({ map: T.board, tint: 0xd8d0b8 }), hmM = mat({ map: T.board, tint: 0x4a6a8a });
    const [cx, cy, ca] = bld(SH - 190, 30, 34, 14, 7, coM, rust);
    { const st = signTex(512, 96, '#1e2a3a', [{ t: 'EAST SIDE FISH CO-OP', size: 40, color: '#f0e8d0' }]); const [sx, sy] = at(SH - 190, 22.8); K.plane(sx, sy, 7.6, 12, 2.2, mat({ map: st, side: THREE.DoubleSide }), fr(SH - 190).a); }
    bld(SH + 200, 24, 12, 9, 4.5, hmM); { const st = signTex(512, 96, '#f0eee6', [{ t: 'HARBOUR MASTER', size: 42, color: '#1a2a4a' }]); const [sx, sy] = at(SH + 200, 19.4); K.plane(sx, sy, 5.6, 7, 1.3, mat({ map: st, side: THREE.DoubleSide }), fr(SH + 200).a); }
    bld(SH + 60, 34, 16, 10, 6, shedM, steel); { const st = signTex(256, 64, '#f0eee6', [{ t: 'ICE', size: 46, color: '#1a4a8a' }]); const [sx, sy] = at(SH + 60, 28.9); K.plane(sx, sy, 6.4, 3, 1.1, mat({ map: st, side: THREE.DoubleSide }), fr(SH + 60).a); }
    // jib crane on the quay
    { const [x, y] = at(SH - 40, 4), a = fr(SH - 40).a; K.cyl(x, y, 3, 0.5, 9, yellow, { c: true }); const [x2, y2] = at(SH - 40, -9); K.beam([x, y, 11.5], [x2, y2, 10.5], 0.5, yellow); K.beam([x2, y2, 10.5], [x2, y2, 4.5], 0.05, black); K.box(x2, y2, 4.0, 1.2, 1.2, 0.5, rust, { a }); }
    // fish totes, drums, nets, pallets on the apron
    for (let i = 0; i < 40; i++) { const s = SH - 240 + r() * 480, d = 6 + r() * 34; if (Math.abs(s - SH + 130) < 6 || Math.abs(s - SH - 120) < 6 || (d > 22 && (Math.abs(s - SH + 110) < 24 || Math.abs(s - SH - 130) < 24))) continue; const [x, y] = at(s, d); const k = r();
      if (k < 0.4) K.box(x, y, 3.0, 1.2, 1.0, 0.8, [mat(0x2a5a9a), mat(0xd8a020), white][i % 3], { a: r() * 3, c: true, top: true }); else if (k < 0.7) K.cyl(x, y, 3.0, 0.3, 0.9, [rust, navy, green][i % 3], { c: true, top: true }); else K.box(x, y, 3.0, 1.2, 1.0, 0.15, wood, { a: r() * 3, top: true }); }
    // sign at the head of the cove (8th Street)
    { const st = signTex(768, 192, '#203a2a', [{ t: 'EAST HARBOUR', size: 70, color: '#f2ecd8', y: 80 }, { t: '8th St E — Fish Co-op · Ice · Fuel', size: 30, color: '#d8d0b8', y: 150 }]); const e8 = E.e8th || [6874, -186]; const z = ground.at(e8[0], e8[1] + 9); K.box(e8[0] - 4, e8[1] + 9, z, 0.3, 0.3, 4.4, wood); K.box(e8[0] + 4, e8[1] + 9, z, 0.3, 0.3, 4.4, wood); K.plane(e8[0], e8[1] + 9.2, z + 3.3, 8.5, 2.1, mat({ map: st, side: THREE.DoubleSide }), 0); }
    // harbour lamps (lit at night)
    for (let s = SH - 230; s <= SH + 230; s += 46) { const [x, y] = at(s, 9); K.cyl(x, y, 3, 0.1, 7, steel); K.box(x, y, 9.9, 0.7, 0.7, 0.3, mat(0xffd890)); }
  }
  // ---------- Lakewood fishing docks (s 880..1300) ----------
  { const sD = 1090, sheds = mat({ map: T.board, tint: 0x6a7a5a });
    for (const ds of [-140, -40, 60, 150]) { const s = sD + ds, f = fr(s);
      for (let d = 0; d > -44; d -= 2.5) { const [x, y] = at(s, d); K.box(x, y, 0.35, 2.4, 2.6, 0.3, plankW, { a: f.a, top: true }); }
      for (const d of [-12, -26, -40]) { const [x, y] = at(s, d); K.box(x, y, 0.35, 8, 1.4, 0.3, plankW, { a: f.a + Math.PI / 2, top: true }); if (r() < 0.75) { const [bx, by] = at(s + 4, d - 0.4); K.box(bx, by, -0.2, 6, 2.0, 0.9, [white, navy, green][Math.floor(r() * 3)], { a: f.a + Math.PI / 2 }); } } }
    for (const ds of [-100, 10, 110]) { const [x, y] = at(sD + ds, 16), a = fr(sD + ds).a; K.box(x, y, 2.9, 10, 7, 4, sheds, { a, c: true }); K.box(x, y, 6.9, 10.6, 7.6, 0.3, rust, { a, top: true }); }
    { const st = signTex(512, 128, '#3a2a1e', [{ t: 'LAKEWOOD FISHING DOCKS', size: 38, color: '#f0e0c0' }]); const [x, y] = at(sD, 28), a = fr(sD).a; const z = ground.at(x, y); K.box(x - 3 * Math.cos(a), y - 3 * Math.sin(a), z, 0.25, 0.25, 4, wood); K.box(x + 3 * Math.cos(a), y + 3 * Math.sin(a), z, 0.25, 0.25, 4, wood); K.plane(x, y, z + 3.1, 6.4, 1.5, mat({ map: st, side: THREE.DoubleSide }), a); }
    // boat launch ramp
    for (let d = 2; d > -20; d -= 3) { const [x, y] = at(sD - 190, d), z = Math.max(-1.5, ground.at(x, y)); K.box(x, y, z - 0.2, 3, 6, 0.3, conc2, { a: fr(sD - 190).a, top: true }); }
  }
  // ---------- beaches: driftwood, boulders, lifeguard chairs, signs, fire rings, an overturned canoe, a stair down the bluff ----------
  const beaches = []; { let st = null; for (let s = 0; s < L; s += 10) { const b = ok(s, 'beach', 0.95); if (b && st === null) st = s; if (!b && st !== null) { beaches.push([st, s]); st = null; } } }
  const boul = [];
  for (const [sa, sb] of beaches) {
    for (let i = 0; i < (sb - sa) / 16; i++) { const s = sa + r() * (sb - sa), d = 5 + r() * 28, [x, y] = at(s, d), z = ground.at(x, y); if (z < 0.7) continue;
      const len = 3 + r() * 4, rad = 0.16 + r() * 0.12; K.cyl(x, y, z - len / 2 + rad, rad, len, bark, { rz: Math.PI / 2, a: r() * 6 }); }   // m42: z0+h/2 after rz was floating the log by half its length
    for (let i = 0; i < (sb - sa) / 9; i++) { const s = sa + r() * (sb - sa), westB = sa >= 16680, d = westB ? 4 + r() * 26 : -6 + r() * 50, [x, y] = at(s, d), z = ground.at(x, y); if (z < (westB ? 0.7 : 0.15)) continue;
      if (westB) { const pd = typeAt(s) === 'beach' ? 10 : 13; if (Math.abs(d - pd) < 3.2) continue; }
      boul.push([x, y, z - 0.15, 0.4 + r() * 1.2, r() * 6]); }
    const sm = (sa + sb) / 2, [lx, ly] = at(sm, 26), lz = ground.at(lx, ly);
    for (const [dx, dy] of [[-0.7, -0.7], [0.7, -0.7], [-0.7, 0.7], [0.7, 0.7]]) K.box(lx + dx, ly + dy, lz, 0.12, 0.12, 2.6, white); K.box(lx, ly, lz + 2.6, 1.8, 1.8, 0.12, white, { top: true }); K.box(lx, ly, lz + 2.72, 1.2, 0.5, 0.6, red);
    { const stx = signTex(512, 256, '#f2f0e8', [{ t: 'NO LIFEGUARD ON DUTY', size: 40, color: '#c81e14', y: 80 }, { t: 'SWIM AT YOUR OWN RISK', size: 32, color: '#1a1a1a', y: 150 }, { t: 'WATER TEMP 2°C', size: 28, color: '#1a1a1a', y: 205 }]);
      const [sx, sy] = at(sm + 12, 46), sz = ground.at(sx, sy); K.box(sx, sy, sz, 0.12, 0.12, 2.2, steel); K.plane(sx, sy, sz + 2.1, 1.6, 0.8, mat({ map: stx, side: THREE.DoubleSide }), fr(sm).a); }
    { const [fx, fy] = at(sm - 40, 20), fz = ground.at(fx, fy); for (let k = 0; k < 9; k++) { const a = k / 9 * Math.PI * 2; boul.push([fx + Math.cos(a) * 1.1, fy + Math.sin(a) * 1.1, fz - 0.1, 0.28, k]); } K.cyl(fx, fy, fz, 0.6, 0.05, mat(0x1a1612)); }
    { const [cx, cy] = at(sm + 60, 14), cz = ground.at(cx, cy); K.box(cx, cy, cz, 5.2, 0.9, 0.45, red, { a: fr(sm).a + 0.4, c: true, top: true }); }
    // timber stair down the bluff (d 40 → 110) — skip flat west shelves (no bluff = floating stair treads)
    { const s = sa + (sb - sa) * 0.3, f = fr(s), zLo = ground.at(...at(s, 38)), zHi = ground.at(...at(s, 110)); if (zHi - zLo >= 2.5) {
      for (let d = 110; d >= 38; d -= 1.2) { const [x, y] = at(s, d), z = ground.at(x, y); K.box(x, y, z - 0.05, 2.2, 1.2, 0.22, plankW, { a: f.a, top: true }); if (Math.round(d * 10) % 6 === 0) { const [hx, hy] = at(s + 1.2, d); K.cyl(hx, hy, z, 0.05, 1.0, wood); } } } }
  }
  // ---------- cliffs: talus at the foot, outcrops on the face, sea stacks off the headlands, guard rail where streets end ----------
  const talus = [], outc = [];
  for (let s = 0; s < L; s += 3) { if (!ok(s, 'cliff', 0.95)) continue;
    // m41: on the west shore, keep talus on the land side only (seaward samples were reading as floating rocks)
    const west = s >= 16680;
    for (let k = 0; k < 2; k++) { const d = west ? 1 + r() * 8 : -3 + r() * 8, [x, y] = at(s + r() * 2, d); const z = ground.at(x, y); if (z < -1) continue; talus.push([x, y, z - 0.4, 0.9 + r() * 2.2, r() * 6]); }
    if (r() < 0.45) { const d = 2 + r() * 9, [x, y] = at(s, d); const z = ground.at(x, y); if (z < 0.5) continue; outc.push([x, y, z - 1.2, 1.8 + r() * 2.8, r() * 6]); } }
  // m40: sea stacks stay on the original east coast (s < 16680). Along the new west shore they read as rocks floating in mid-air.
  for (let s = 600; s < Math.min(L, 16680) - 1500; s += 900 + r() * 500) { if (!ok(s, 'cliff', 0.95) || s >= 16680) continue; const d0 = -26 - r() * 30, [x, y] = at(s, d0); if (x < 2000) continue; const hgt = 10 + r() * 16; for (let z = -8; z < hgt; z += 3.2) outc.push([x + (r() - 0.5) * 2, y + (r() - 0.5) * 2, z, 4.5 - z / hgt * 1.8 + r(), r() * 6]); }
  const rockMs = [mat({ map: T.concrete, tint: 0x7e7a74 }), mat({ map: T.concrete, tint: 0x5e5a55 }), mat({ map: T.concrete, tint: 0x948e84 })];
  // M6c rock: subdivided icosahedron, hashed radial jitter (same position → same offset, so no cracks), sheared flat facets,
  // flat base and a slightly flattened top so they read as fractured shale/limestone blocks, not blobs
  const rockGeo = (seed, flat) => { const g = new THREE.IcosahedronGeometry(1, 1), P = g.attributes.position, hh = (x, y, z) => { const v = Math.sin(x * 127.1 + y * 311.7 + z * 74.7 + seed * 19.3) * 43758.5453; return v - Math.floor(v); };
    for (let i = 0; i < P.count; i++) { let x = P.getX(i), y = P.getY(i), z = P.getZ(i); const k = 0.72 + 0.5 * hh(Math.round(x * 100), Math.round(y * 100), Math.round(z * 100)); x *= k; y *= k; z *= k;
      if (y < -0.35) y = -0.35 - (y + 0.35) * 0.15; if (y > 0.6) y = 0.6 + (y - 0.6) * flat; const cut = 0.55 + 0.25 * hh(seed, 1, 2); if (x > cut) x = cut + (x - cut) * 0.2; P.setXYZ(i, x, y, z); }
    g.computeVertexNormals(); return g; };
  const inst = (list, geo) => { const per = [[], [], []]; list.forEach((p, i) => per[i % 3].push(p)); per.forEach((lst, m) => { if (!lst.length) return; const im = new THREE.InstancedMesh(geo, rockMs[m], lst.length), m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler();
    lst.forEach(([x, y, z, sc, a], i) => { e.set(a, a * 1.7, a * 0.3); q.setFromEuler(e); m4.compose(V(x, y, z), q, new THREE.Vector3(sc * 1.3, sc * (0.7 + (i % 5) * 0.12), sc * 1.1)); im.setMatrixAt(i, m4); }); im.frustumCulled = false; root.add(im); }); };
  inst(talus, rockGeo(11, 0.55)); inst(outc, rockGeo(23, 0.42)); inst(boul, rockGeo(37, 0.7));   // M6c: faceted, flat-bottomed, strata-cut rocks (were plain dodecahedra)
  for (const p of outc) if (p[3] > 2.4 && p[2] > -1) col.addCircle(p[0], p[1], p[3] * 0.9, { zTop: p[2] + p[3], kind: 'rock' });
  // beach grass + shrubs on the bluff tops (cards)
  { const list = []; for (let s = 0; s < L; s += 5) { const d = 8 + r() * 40, [x, y] = at(s, d), z = ground.at(x, y); if (z < 2 || r() < 0.4 || CO.inGap?.(s)) continue; list.push([x, y, z]); }
    const g = new THREE.PlaneGeometry(1.6, 1.0).translate(0, 0.45, 0), g2 = g.clone().rotateY(Math.PI / 2), im = new THREE.InstancedMesh(mergeTwo(g, g2), mat({ map: T.tree_shrub, alphaTest: 0.35, side: THREE.DoubleSide, tint: 0xc8b890 }), list.length), m4 = new THREE.Matrix4(), q = new THREE.Quaternion();
    list.forEach(([x, y, z], i) => { m4.compose(V(x, y, z), q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), i * 2.4), new THREE.Vector3(1, 1, 1).multiplyScalar(0.7 + (i % 7) * 0.12)); im.setMatrixAt(i, m4); }); im.frustumCulled = false; root.add(im); }
  // guard rail + K-rails at cut street ends near the cliff top
  for (const rd of E.roads) { if (rd.e && E.extraRoads?.some(x => x.n === rd.n && x.pts === rd.pts)) continue; const P = rd.pts; if (P.length < 2) continue;
    for (const [a, b] of [[P[P.length - 2], P[P.length - 1]], [P[1], P[0]]]) { const q = CO.q(b[0], b[1]); if (!q || q.d > 40 || q.d < 0 || !ok(q.s, 'cliff', 0.5)) continue;
      const ang = Math.atan2(b[1] - a[1], b[0] - a[0]), nx = -Math.sin(ang), ny = Math.cos(ang), hw = (rd.w || 9) / 2 + 1; for (let v = -hw; v <= hw; v += 2.1) { const x = b[0] + nx * v, y = b[1] + ny * v, z = ground.at(x, y); K.box(x, y, z, 2.0, 0.6, 0.8, conc, { a: ang + Math.PI / 2, c: true, top: true }); } } }
  // ---------- M5b chunk 2: harbour breakwater + light, channel buoys, fuel dock, net racks / crab pots, cliff-edge signs, beach
  // rowboats / picnic tables / snow fence, mooring buoys off the Lakewood docks ----------
  { const rub = [], f0 = fr(SH);
    // rubble breakwater 110 m off the quay, open at the north end (the harbour mouth), with a concrete walk on top (skateable ledge)
    for (let s = SH - 290; s <= SH + 150; s += 2.2) { const k = (s - (SH - 290)) / 440, d = -110 - Math.sin(k * Math.PI) * 18 + (s < SH - 250 ? (SH - 250 - s) * 2.2 : 0), [x, y] = at(s, d);
      for (let j = 0; j < 3; j++) rub.push([x + (r() - 0.5) * 7, y + (r() - 0.5) * 7, -1.2 + r() * 1.2, 1.6 + r() * 1.6, r() * 6]);
      if (Math.round(s * 10) % 44 === 0) { const [x2, y2] = at(s + 4.4, d); K.wall([x, y], [x2, y2], 1.3, 0.55, 3.0, conc2, { top: true }); } }
    inst(rub, new THREE.DodecahedronGeometry(1, 0));
    { const [lx, ly] = at(SH + 150, -110); K.cyl(lx, ly, 1.8, 1.3, 6.5, white, { c: true }); K.cyl(lx, ly, 8.3, 0.9, 0.5, red); K.box(lx, ly, 8.8, 0.9, 0.9, 1.1, mat(0x9aff9a)); K.cyl(lx, ly, 9.9, 0.7, 0.3, black);
      for (let k = 0; k < 6; k++) K.box(lx + Math.cos(k) * 1.45, ly + Math.sin(k) * 1.45, 8.0, 0.08, 0.08, 1.0, steel);
      DAY?.addLight({ pos: V(lx, ly, 9.3), col: new THREE.Color(0.3, 1.6, 0.4), r: 26, pri: 0.6, k: () => (DAY.n || 0) > 0.25 ? (Math.sin(performance.now() / 600) > 0.2 ? 1 : 0.1) : 0 }); }
    // channel buoys: red to port / green to starboard coming in (red right returning)
    for (let i = 0; i < 4; i++) { const sb = SH + 180 + i * 40; for (const [d, m] of [[-60 - i * 18, red], [-128 - i * 18, green]]) { const [bx, by] = at(sb, d); K.cyl(bx, by, -0.6, 0.55, 1.6, m); K.cyl(bx, by, 1.0, 0.25, 0.9, m); K.box(bx, by, 1.9, 0.18, 0.18, 0.18, mat(0xfff0a0)); } }
    // fuel dock: float, two pumps, sign
    { const s = SH + 175, f = fr(s); for (let d = -2; d > -16; d -= 2.4) { const [x, y] = at(s, d); K.box(x, y, 0.3, 2.4, 5, 0.35, plankW, { a: f.a, top: true }); }
      for (const o of [-1.4, 1.4]) { const [x, y] = at(s + o, -8); K.box(x, y, 0.65, 0.7, 0.5, 1.5, o < 0 ? red : white, { a: f.a, c: true }); K.box(x, y, 2.15, 0.75, 0.55, 0.2, yellow, { a: f.a }); }
      const st = signTex(512, 128, '#c81e14', [{ t: 'FUEL · ICE · BAIT', size: 44, color: '#ffffff' }]); const [sx, sy] = at(s, 4); K.box(sx, sy, 2.9, 0.15, 0.15, 3.2, steel); K.plane(sx, sy, 6.0, 4, 1, mat({ map: st, side: THREE.DoubleSide }), f.a); }
    // net-drying racks + crab-pot stacks on the apron
    for (let k = 0; k < 4; k++) { const s = SH - 100 + k * 22, f = fr(s), [x1, y1] = at(s, 14), [x2, y2] = at(s + 8, 14); K.cyl(x1, y1, 3, 0.08, 2.6, wood); K.cyl(x2, y2, 3, 0.08, 2.6, wood); K.beam([x1, y1, 5.5], [x2, y2, 5.5], 0.06, wood);
      const nm = mat({ map: T.chainlink || T.fence || T.steel, tint: 0x3a5a4a, alphaTest: 0.3, side: THREE.DoubleSide }); const [nx, ny] = at(s + 4, 14); K.plane(nx, ny, 4.25, 8, 2.5, nm, f.a); }
    for (let k = 0; k < 7; k++) { const s = SH + 20 + r() * 150, d = 8 + r() * 20, [x, y] = at(s, d), a = r() * 3; for (let h = 0; h < 2 + Math.floor(r() * 3); h++) K.box(x, y, 3.0 + h * 0.62, 1.1, 0.8, 0.6, [navy, yellow, green][(k + h) % 3], { a, c: h === 0, top: true }); }
  }
  // cliff-edge warning signs on the cliff tops (every ~300 m)
  { const st = signTex(256, 192, '#f2f0e8', [{ t: 'DANGER', size: 48, color: '#c81e14', y: 55 }, { t: 'UNSTABLE CLIFF EDGE', size: 22, color: '#1a1a1a', y: 110 }, { t: 'KEEP BACK', size: 30, color: '#1a1a1a', y: 160 }], { border: '#c81e14' }), sm = mat({ map: st, side: THREE.DoubleSide });
    for (let s = 200; s < L; s += 280 + r() * 60) { if (!ok(s, 'cliff', 0.95)) continue; const [x, y] = at(s, 16), z = ground.at(x, y); if (z < 4) continue; K.box(x, y, z, 0.1, 0.1, 1.9, steel); K.plane(x, y, z + 1.7, 0.9, 0.68, sm, fr(s).a);
      for (let v = -9; v <= 9; v += 3) { const [px, py] = at(s + v, 13), pz = ground.at(px, py); K.cyl(px, py, pz, 0.06, 1.0, wood); } } }
  // beaches: pulled-up rowboats, picnic tables on the bluff top, a snow-fence line
  for (const [sa, sb] of beaches) { const sm = (sa + sb) / 2;
    for (let k = 0; k < 2 + Math.floor((sb - sa) / 300); k++) { const s = sa + 30 + r() * (sb - sa - 60), [x, y] = at(s, 8 + r() * 10), z = ground.at(x, y), a = fr(s).a + Math.PI / 2 + (r() - 0.5) * 0.6; K.box(x, y, z, 4.2, 1.4, 0.55, [white, green, navy][k % 3], { a, c: true, top: true }); K.box(x, y, z + 0.55, 4.0, 1.3, 0.06, plankW, { a }); }
    for (let k = 0; k < 2; k++) { const s = sm - 80 + k * 160, [x, y] = at(s, 58), z = ground.at(x, y); if (z < 2) continue; const a = fr(s).a; K.box(x, y, z + 0.72, 1.9, 0.8, 0.08, wood, { a, c: true, top: true }); for (const o of [-0.55, 0.55]) { const ox = x + Math.cos(a + Math.PI / 2) * o, oy = y + Math.sin(a + Math.PI / 2) * o; K.box(ox, oy, z + 0.42, 1.9, 0.28, 0.06, wood, { a, top: true }); } K.box(x, y, z, 0.1, 0.6, 0.72, wood, { a }); }
    for (let s = sa + 20; s < Math.min(sb - 20, sa + 140); s += 2.5) { const [x, y] = at(s, 44), z = ground.at(x, y); if (z < 1.5) continue; K.box(x, y, z, 0.08, 0.08, 1.2, wood); K.box(x, y, z + 0.35, 2.5, 0.03, 0.8, mat({ map: T.planks, tint: 0xb04a32 }), { a: fr(s).a }); } }
  // mooring buoys off the Lakewood docks
  for (let k = 0; k < 6; k++) { const [x, y] = at(950 + k * 60, -70 - r() * 30); K.cyl(x, y, -0.4, 0.45, 0.9, white); K.box(x, y, 0.5, 0.12, 0.12, 0.25, steel); }
  // ---------- M6c coast variety: warehouses on the harbour apron, a beach boardwalk + amusement pier with buildings ----------
  { const corr = mat({ map: T.steel, tint: 0xa8aca8 }), corr2 = mat({ map: T.steel, tint: 0x6e7f8e }), dark = mat(0x22201e), roofM = mat({ map: T.steel, tint: 0x5a5650 });
    const nearRoad = (x, y, R) => { for (const rd of E.roads) { const P = rd.pts; for (let i = 0; i < P.length - 1; i++) { const a = P[i], b = P[i + 1], dx = b[0] - a[0], dy = b[1] - a[1], L2 = dx * dx + dy * dy || 1, t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (y - a[1]) * dy) / L2)); if (Math.hypot(a[0] + dx * t - x, a[1] + dy * t - y) < R + (rd.w || 8) / 2) return true; } } return false; };
    const ware = (s00, d00, lx, ly, h, wm, sign, sc) => { let s0 = null, d0 = null; const R = Math.hypot(lx, ly) / 2;
      for (const ds of [0, -25, 25, -50, 50, -80, 80]) { for (const dd of [0, 8, -6, 16, 26]) { const [tx, ty] = at(s00 + ds, d00 + dd); if (!nearRoad(tx, ty, R) && Math.hypot(tx - 6831, ty + 53) > 30 && ground.at(tx, ty) > 1.5) { s0 = s00 + ds; d0 = d00 + dd; break; } } if (s0 !== null) break; }
      if (s0 === null) { console.log('coast: skip warehouse', sign); return; } console.log('coast: warehouse', sign, 'at s', s0, 'd', d0); const [x, y] = at(s0, d0), a = fr(s0).a;
      // M7 yard: a level paved pad (concrete plinth on the downhill side), chain-link fence with a gate, light masts, containers,
      // pallets, a trailer, and an asphalt spur from the gate to the nearest street so the shed doesn't sit alone on the grass
      const ca = Math.cos(a), sa = Math.sin(a), P2 = (u, v) => [x + ca * u - sa * v, y + sa * u + ca * v];   // u along the coast, v inland (+d)
      const YL = lx + 26, YW = ly + 30, v0 = -ly / 2 - 18, v1 = ly / 2 + 12;   // yard extents (seaward loading side deeper)
      let zmax = -1e9, zmin = 1e9; for (let u = -YL / 2; u <= YL / 2; u += YL / 6) for (let v = v0; v <= v1; v += (v1 - v0) / 6) { const g = ground.at(...P2(u, v)); zmax = Math.max(zmax, g); zmin = Math.min(zmin, g); }
      const z = (zmax * 0.6 + zmin * 0.4) + 0.12; {   // between the high and low corners: less plinth on the downhill side, a shallow cut uphill
      const [px, py] = P2(0, (v0 + v1) / 2); K.box(px, py, zmin - 1.2, YL, v1 - v0, z - zmin + 1.2 - 0.12, conc, { a, top: true }); K.box(px, py, z - 0.12, YL - 0.2, (v1 - v0) - 0.2, 0.12, asph, { a, top: true }); }   // concrete retaining plinth, asphalt yard
      // fence: posts every 3 m + chain-link panels, gate gap on the side facing the road
      let best = null; for (const rd of E.roads) for (const q of rd.pts) { const dd = Math.hypot(q[0] - x, q[1] - y); if (!best || dd < best.d) best = { d: dd, q }; }
      const gq = best ? best.q : P2(0, v1 + 40); const gu = (gq[0] - x) * ca + (gq[1] - y) * sa, gv = -(gq[0] - x) * sa + (gq[1] - y) * ca;
      const side = Math.abs(gu) / (YL / 2) > Math.abs(gv - (v0 + v1) / 2) / ((v1 - v0) / 2) ? (gu > 0 ? 'E' : 'W') : (gv > 0 ? 'N' : 'S');
      const fm = mat({ map: T.chainlink || T.fence || T.steel, tint: 0x8a9094, alphaTest: 0.3, side: THREE.DoubleSide });
      const run = (A, B, gate) => { const L2 = Math.hypot(B[0] - A[0], B[1] - A[1]), n = Math.max(1, Math.round(L2 / 3)); for (let k = 0; k < n; k++) { const t0 = k / n, t1 = (k + 1) / n, tm = (t0 + t1) / 2; if (gate && Math.abs(tm - 0.5) < 6 / L2) continue;
          const ax = A[0] + (B[0] - A[0]) * t0, ay = A[1] + (B[1] - A[1]) * t0, mx = A[0] + (B[0] - A[0]) * tm, my = A[1] + (B[1] - A[1]) * tm; K.cyl(ax, ay, z, 0.05, 2.3, steel); K.plane(mx, my, z + 1.15, L2 / n, 2.2, fm, -Math.atan2(B[1] - A[1], B[0] - A[0])); col.addBox(mx, my, L2 / n, 0.2, Math.atan2(B[1] - A[1], B[0] - A[0]), { zTop: z + 2.3, zBot: z - 0.5, kind: 'fence' }); } };
      const c00 = P2(-YL / 2, v0), c10 = P2(YL / 2, v0), c11 = P2(YL / 2, v1), c01 = P2(-YL / 2, v1);
      run(c00, c10, side === 'S'); run(c10, c11, side === 'E'); run(c11, c01, side === 'N'); run(c01, c00, side === 'W');
      // gate posts + spur road to the street
      const gm = side === 'S' ? P2(0, v0) : side === 'N' ? P2(0, v1) : side === 'E' ? P2(YL / 2, (v0 + v1) / 2) : P2(-YL / 2, (v0 + v1) / 2);
      for (const o of [-6, 6]) { const ux = side === 'E' || side === 'W' ? -sa : ca, uy = side === 'E' || side === 'W' ? ca : sa; K.box(gm[0] + ux * o, gm[1] + uy * o, z, 0.3, 0.3, 2.6, yellow); }
      if (best && best.d < 400) { const L3 = Math.hypot(gq[0] - gm[0], gq[1] - gm[1]), ang = Math.atan2(gq[1] - gm[1], gq[0] - gm[0]); for (let t = 0; t < L3; t += 3) { const px = gm[0] + Math.cos(ang) * t, py = gm[1] + Math.sin(ang) * t, gz = Math.max(ground.at(px, py), t < 4 ? z - 0.1 : -9); K.box(px, py, gz - 0.25, 3.4, 7, 0.3, asph, { a: ang + Math.PI / 2, top: true }); } }
      // light masts at the yard corners, containers + pallets + a trailer on the loading side
      for (const c of [c00, c10, c11, c01]) { const m = [(c[0] * 0.92 + x * 0.08), (c[1] * 0.92 + y * 0.08)]; K.cyl(m[0], m[1], z, 0.14, 10, steel); K.box(m[0], m[1], z + 10, 1.4, 0.5, 0.35, mat(0xffd890)); }
      const cont = [mat({ map: T.steel, tint: 0x2a5a8a }), mat({ map: T.steel, tint: 0x9a3a22 }), mat({ map: T.steel, tint: 0x3a6a3a }), mat({ map: T.steel, tint: 0xc8a020 })];
      for (let k = 0; k < 5; k++) { const [cx2, cy2] = P2(-YL / 2 + 8 + k * 3.2, v0 + 7); K.box(cx2, cy2, z, 2.6, 6.1, 2.6, cont[k % 4], { a: a + Math.PI / 2, c: true, top: true }); if (k % 2 === 0) K.box(cx2, cy2, z + 2.6, 2.6, 6.1, 2.6, cont[(k + 1) % 4], { a: a + Math.PI / 2, c: true, top: true }); }
      for (let k = 0; k < 6; k++) { const [px, py] = P2(YL / 2 - 6 - (k % 3) * 1.6, v0 + 5 + Math.floor(k / 3) * 1.4); K.box(px, py, z, 1.2, 1.0, 0.15 + (k % 2) * 0.6, wood, { a, top: true }); }
      { const [tx, ty] = P2(4, v0 + 9); K.box(tx, ty, z + 1.0, 14, 2.6, 2.9, mat(0xd8d6d0), { a, c: true, top: true }); for (const o of [-5, -3.6]) { const [wx, wy] = P2(4 + o, v0 + 9); K.cyl(wx, wy, z + 0.5, 0.5, 2.6, tire, { rz: Math.PI / 2, a: a + Math.PI / 2 }); } }
K.box(x, y, z, lx, ly, h, wm, { a, c: true, rep: 3 }); K.box(x, y, z + h, lx + 0.8, ly + 0.8, 0.5, roofM, { a, top: true });
      // low gable: two shallow ridge boxes stepping up, plus roof vents
      K.box(x, y, z + h + 0.5, lx + 0.4, ly * 0.55, 0.45, roofM, { a, top: true }); K.box(x, y, z + h + 0.95, lx, ly * 0.18, 0.3, roofM, { a, top: true });
      for (let k = -1; k <= 1; k++) { const vx = x + Math.cos(a) * k * lx * 0.3, vy = y + Math.sin(a) * k * lx * 0.3; K.cyl(vx, vy, z + h + 1.25, 0.45, 0.7, steel); }
      // seaward face: roll-up doors + loading dock + sign
      const fx = Math.sin(a), fy = -Math.cos(a);   // unit toward the sea (−d)
      const nD = Math.max(2, Math.floor(lx / 11)); for (let k = 0; k < nD; k++) { const u = (k + 0.5) / nD - 0.5, dx = x + Math.cos(a) * u * lx + fx * (ly / 2 + 0.06), dy = y + Math.sin(a) * u * lx + fy * (ly / 2 + 0.06);
        K.box(dx, dy, z + 0.2, 4.2, 0.12, 4.4, k % 3 === 1 ? corr2 : dark, { a }); K.box(dx + fx * 1.4, dy + fy * 1.4, z, 5.2, 2.6, 1.2, conc2, { a, c: true, top: true }); }
      const st = signTex(768, 128, sc[0], [{ t: sign, size: 52, color: sc[1] }]); K.plane(x + fx * (ly / 2 + 0.09), y + fy * (ly / 2 + 0.09), z + h - 1.3, Math.min(lx * 0.8, 24), 2.4, mat({ map: st, side: THREE.DoubleSide }), a); };
    ware(SH - 110, 35, 40, 18, 9, corr, 'PRAIRIE NATIONAL · PORT FREIGHT', ['#1e1e22', '#ff8a2a']);
    ware(SH + 130, 37, 38, 16, 8, corr2, 'SALTLINE COLD STORAGE', ['#e8eef2', '#16365a']);
    ware(1090 + 200, 20, 28, 14, 7, corr, 'LAKEWOOD NET & TWINE', ['#3a2a1e', '#f0e0c0']);
    // beach 3 (s 4150–4800): boardwalk at the top of the sand + an amusement pier with three shacks at the end
    const sP = 4475, fP = fr(sP); let d0 = 70; while (d0 > -10 && ground.at(...at(sP, d0)) > 2.7) d0 -= 1;
    for (let s1 = 4200; s1 < 4750; s1 += 3) { const [x, y] = at(s1, d0 + 3), z = ground.at(x, y); if (z < 0.8 || z > 6) continue; const zz = z + 0.55, a = fr(s1).a;
      K.box(x, y, zz - 0.25, 3.2, 4.2, 0.25, planks, { a, top: true }); for (const o of [-1.9, 1.9]) { const [px, py] = at(s1, d0 + 3 + o); K.cyl(px, py, ground.at(px, py) - 0.4, 0.12, zz - ground.at(px, py) + 0.4, wood); }
      if (Math.round(s1) % 6 === 0) { const [rx, ry] = at(s1, d0 + 1.1); K.box(rx, ry, zz, 0.1, 0.1, 1.0, wood); } if (Math.round(s1) % 48 === 0) { const [lx, ly] = at(s1, d0 + 5.4); K.cyl(lx, ly, zz, 0.08, 4.6, steel); K.box(lx, ly, zz + 4.6, 0.6, 0.6, 0.25, mat(0xffd890)); } }
    { const rl = []; for (let s1 = 4200; s1 < 4750; s1 += 6) { const [x, y] = at(s1, d0 + 1.1), z = ground.at(x, y); if (z < 0.8 || z > 6) { if (rl.length > 1) K.grind('rail_abs', rl.splice(0)); else rl.length = 0; continue; } rl.push([x, y, z + 1.55]); } if (rl.length > 1) K.grind('rail_abs', rl); }
    const DZ = 3.0, PW = 10;
    for (let d = d0; d > -150; d -= 3) { const [x, y] = at(sP, d); K.box(x, y, DZ - 0.3, PW, 3.1, 0.3, planks, { a: fP.a, top: true, c: false }); if (Math.round(d) % 6 === 0) for (const o of [-PW / 2 + 0.3, 0, PW / 2 - 0.3]) { const px = x + fP.ux * o, py = y + fP.uy * o; K.cyl(px, py, -7, 0.28, DZ + 6.7, wood); } }
    for (const side of [-1, 1]) { const rl = []; for (let d = d0; d > -150; d -= 3) { const [x, y] = at(sP + side * (PW / 2 - 0.2), d); K.box(x, y, DZ, 0.12, 0.12, 1.05, wood); rl.push([x, y, DZ + 1.08]); } K.grind('rail_abs', rl); }
    const shack = (ds, d, lx, ly, h, m, t, bg, fg, boarded) => { const [x, y] = at(sP + ds, d), a = fP.a; K.box(x, y, DZ, lx, ly, h, m, { a, c: true, rep: 2 }); K.box(x, y, DZ + h, lx + 1, ly + 1, 0.35, rust, { a, top: true });
      const fx = -Math.sin(a), fy = Math.cos(a), st = signTex(512, 96, bg, [{ t, size: 44, color: fg }]); K.plane(x + fx * (ly / 2 + 0.08), y + fy * (ly / 2 + 0.08), DZ + h - 0.7, lx * 0.9, 1.2, mat({ map: st, side: THREE.DoubleSide }), a + Math.PI);
      if (boarded) for (let k = 0; k < 3; k++) K.box(x + fx * (ly / 2 + 0.1), y + fy * (ly / 2 + 0.1), DZ + 0.6 + k * 0.7, lx * 0.7, 0.06, 0.3, wood, { a: a + (k - 1) * 0.08 }); };
    shack(-2.5, -118, 9, 7, 4.2, mat({ map: T.board, tint: 0xd8d0b8 }), 'FISH & CHIPS', '#f2ecd8', '#b02a22', false);
    shack(2.5, -132, 8, 6, 3.8, mat({ map: T.board, tint: 0x4a6a8a }), 'BAIT & TACKLE', '#1e2a3a', '#f0e8d0', false);
    shack(0, -146, 9.6, 6, 4.8, mat({ map: T.board, tint: 0x8a3a6a }), 'PIER ARCADE', '#201a28', '#ffd84a', true);
    { const st = signTex(768, 160, '#203a2a', [{ t: 'BRIARWOOD PIER', size: 64, color: '#f2ecd8', y: 70 }, { t: 'est. 1958 · fishing · arcade', size: 30, color: '#d8d0b8', y: 130 }]); const [x, y] = at(sP, d0 - 2); for (const o of [-4.6, 4.6]) K.box(x + fP.ux * o, y + fP.uy * o, DZ, 0.3, 0.3, 4.6, wood); K.plane(x, y, DZ + 4.0, 9.4, 1.9, mat({ map: st, side: THREE.DoubleSide }), fP.a); }
  }
  // ---------- M6c foam: a surf ribbon hugging the whole coastline (bands roll shoreward, broken by noise; quieter at quays) ----------
  { const pos = [], uvA = [], idx = []; const N = 2; let row = 0, fgap = false;
    for (let s1 = 0; s1 <= L; s1 += 4) { if (CO.inGap?.(s1) || typeAt(s1) === 'mouth') { fgap = true; continue; }   // m59: no foam strip across the south.js zone
      const t = typeAt(s1), w = t === 'beach' ? 26 : t === 'cliff' ? 12 : 6, k = t === 'beach' ? 1 : t === 'cliff' ? 0.8 : 0.35;
      for (let j = 0; j <= N; j++) { const d = 1.5 - (j / N) * w, [x, y] = at(s1, d); pos.push(x, 0.07, -y); uvA.push(s1, j / N, k); }
      if (row && !fgap) { const b = (row - 1) * (N + 1); for (let j = 0; j < N; j++) idx.push(b + j, b + j + N + 1, b + j + 1, b + j + 1, b + j + N + 1, b + j + N + 2); } row++; fgap = false; }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('aF', new THREE.Float32BufferAttribute(uvA, 3)); g.setIndex(idx);
    const fm = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { uTime: PSX.uniforms.uTime, uFog: PSX.uniforms.uFog, uFogCol: PSX.uniforms.uFogCol },
      vertexShader: 'attribute vec3 aF; varying vec3 vF; varying float vD; void main(){ vF = aF; vec4 mv = modelViewMatrix * vec4(position, 1.0); vD = length(mv.xyz); gl_Position = projectionMatrix * mv; }',
      fragmentShader: `uniform float uTime; uniform vec2 uFog; uniform vec3 uFogCol; varying vec3 vF; varying float vD;
        float h(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); } float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + vec2(1, 1)), f.x), f.y); }
        void main(){ float s = vF.x, v = vF.y; float br = n(vec2(s * 0.06, uTime * 0.15)) * 0.6 + n(vec2(s * 0.21, 3.0 + uTime * 0.3)) * 0.4;
          float band = fract(v * 3.0 + uTime * 0.11 + br * 0.5); float line = smoothstep(0.0, 0.08, band) * (1.0 - smoothstep(0.12, 0.3, band));
          float lace = smoothstep(0.45, 0.75, n(vec2(s * 0.5, v * 9.0 - uTime * 0.8)));
          float edge = (1.0 - smoothstep(0.0, 0.18, v)) * (0.55 + 0.45 * n(vec2(s * 0.35, uTime * 0.5)));
          float a = clamp(edge * 1.2 + line * lace * (1.0 - v * 0.7), 0.0, 1.0) * vF.z * smoothstep(0.25, 0.6, br + 0.35) * 0.95;
          float f = smoothstep(uFog.x, uFog.y, vD); gl_FragColor = vec4(mix(vec3(0.88, 0.9, 0.9), uFogCol, f), a * (1.0 - f)); }` });
    const fo = new THREE.Mesh(g, fm); fo.name = 'east-foam'; fo.renderOrder = 2; root.add(fo); }
  // m42: a sand dress on the west shelf. Far-west 8 m land-cover is ice-pale, and streamed coast skins often miss the first look.
  // m70: the SW beach (Bare Bum Beach, s 33300–39000) uses smooth silt, not T.dirt cobble.
  { const smap = seamlessMap(T.dirt); smap.minFilter = smap.magFilter = THREE.LinearFilter; smap.generateMipmaps = false;
    const sand = mat({ map: smap, tint: 0xd6c09a, vertexColors: true }); sand.polygonOffset = true; sand.polygonOffsetFactor = -2; sand.polygonOffsetUnits = -4;
    const swSand = mat({ map: campSandTex(), tint: 0xbdb5a4, vertexColors: true, upFlat: true }); swSand.polygonOffset = true; swSand.polygonOffsetFactor = -3; swSand.polygonOffsetUnits = -6;
    const nZ = (x, y) => Math.sin(x * 0.37 + y * 0.21) * 0.035 + Math.sin(x * 0.11 - y * 0.17) * 0.025;
    const dress = (sA, sB, material, name, boost, wetK = [0.10, 0.06, 0.02]) => {
      const pos = [], uv = [], colA = [], idx = []; let prevN = 0;
      for (let s = sA; s <= sB + 0.1; s += 2) {
        const t = typeAt(Math.min(s, L - 0.01)), dMax = t === 'beach' ? 28 : t === 'bank' ? 16 : 0;
        if (dMax <= 0) { prevN = 0; continue; }
        { const mid = at(s, dMax * 0.5); if (inShorePt(mid[0], mid[1])) { prevN = 0; continue; } }
        const nD = dMax, n = nD + 1;
        for (let j = 0; j <= nD; j++) {
          const d = j + 0.55 * Math.sin(s / 13 + j * 0.7);
          const [x, y] = at(s, d), z = Math.max(0.18, ground.at(x, y) + 0.05 + nZ(x, y));
          const wet = Math.max(0, Math.min(1, 1 - (d + 0.5) / 5));
          pos.push(x, z, -y); uv.push((x * 0.574 + y * 0.819) / 17, (-x * 0.819 + y * 0.574) / 17);
          colA.push((1.08 - wetK[0] * wet) * boost[0], (1.04 - wetK[1] * wet) * boost[1], (0.96 - wetK[2] * wet) * boost[2]);
        }
        if (prevN === n) { const b0 = pos.length / 3 - n, a0 = b0 - n; for (let j = 0; j < nD; j++) idx.push(a0 + j, b0 + j, a0 + j + 1, a0 + j + 1, b0 + j, b0 + j + 1); }
        prevN = n;
      }
      if (idx.length) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(colA, 3)); g.setIndex(idx); g.computeVertexNormals();
        const nor = g.getAttribute('normal'); for (let i = 0; i < nor.count; i++) nor.setXYZ(i, 0, 1, 0); nor.needsUpdate = true;
        const me = new THREE.Mesh(g, material); me.name = name; me.frustumCulled = false; root.add(me); }
    };
    dress(16680, 33298, sand, 'west-sand-dress', [1, 1, 1]);
    dress(33300, 39000, swSand, 'west-sand-dress-sw', [1.00, 0.98, 0.95], [0.28, 0.22, 0.14]);   // m70c: pale tan, stronger wet band
    dress(39002, L, sand, 'west-sand-dress-far', [1, 1, 1]);
  }
  // m46: grass dress on the west bluff so 4 m nearest-neighbour landcover + 8 m mesh doesn't read as a blocky quilt
  { const grass = mat({ map: T.grass_dormant, tint: 0x8a9a64, vertexColors: true }); grass.polygonOffset = true; grass.polygonOffsetFactor = -4; grass.polygonOffsetUnits = -8;
    const pos = [], uv = [], colA = [], idx = []; let prevN = 0;
    const n1 = (x, y) => { const v = Math.sin(x * 0.09 + y * 0.13) * 0.5 + 0.5, w = Math.sin(x * 0.31 - y * 0.19) * 0.5 + 0.5; return v * 0.65 + w * 0.35; };
    for (let s = 17000; s <= L + 0.1; s += 3) {   // m46: start after the north-join cap so grass doesn't paint a green wedge in the sea
      const t = typeAt(Math.min(s, L - 0.01)), d0 = t === 'beach' ? 26 : t === 'bank' ? 14 : 0;
      if (d0 <= 0) { prevN = 0; continue; }
      if (s > 38700 && s < 41000) { prevN = 0; continue; }   // m68: no grass fan across the SW river-mouth estuary (it folded into a flat green patch with a spike)
      { const mid = at(s, d0 + 80); if (inShorePt(mid[0], mid[1])) { prevN = 0; continue; } }   // m52: kill iso-d grass rings; shorePatch is the dress here
      const d1 = d0 + 200, nD = 20, n = nD + 1, step = (d1 - d0) / nD;
      for (let j = 0; j <= nD; j++) {
        const d = d0 + j * step, [x, y] = at(s, d), z0 = ground.at(x, y);
        if (z0 < 1.4) { pos.push(x, Math.max(0.2, z0), -y); uv.push(x / 7, y / 7); colA.push(1, 1, 1); continue; } // keep row length; skipped wet verts stay at grade and get a neutral tint
        const z = z0 + 0.12, k = n1(x, y);
        pos.push(x, z, -y); uv.push(x / 7, y / 7); colA.push(0.92 + 0.16 * (k - 0.5), 1.0, 0.82 + 0.1 * (k - 0.5));
      }
      if (prevN === n) { const b0 = pos.length / 3 - n, a0 = b0 - n; for (let j = 0; j < nD; j++) idx.push(a0 + j, b0 + j, a0 + j + 1, a0 + j + 1, b0 + j, b0 + j + 1); }
      prevN = n;
    }
    if (idx.length) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(colA, 3)); g.setIndex(idx); g.computeVertexNormals();
      const nor = g.getAttribute('normal'); for (let i = 0; i < nor.count; i++) nor.setXYZ(i, 0, 1, 0); nor.needsUpdate = true;
      const me = new THREE.Mesh(g, grass); me.name = 'west-grass-dress'; me.frustumCulled = false; root.add(me); }
  }
  // m50: dedicated shore patches (not tmat) so the terrain shader's vUpN soil/rock mix can't quilt the bluff.
  // Terrain cells inside these bboxes are skipped in chunkMesh. Up-normals, grass/sand by height and coast distance.
  function shorePatch(name, x0, x1, y0, y1, st, kind) {
    const grass = mat({ map: T.grass_dormant, tint: kind === 'bank' ? 0xa09c72 : 0xa29e70, vertexColors: true, upFlat: true });   // m53: straw-olive, not lawn green
    const silt = mat({ map: siltTex(), tint: 0xc6bca6, vertexColors: true, upFlat: true });
    // m53: a few bare-soil paths down the Hampton bank (s, sway) sampled once
    const paths = [];
    if (kind === 'bluff') for (const [s0, ph] of [[23690 + DS54, 0.3], [23905 + DS54, 1.9], [23420 + DS54, 3.1]]) { const pts = []; for (let d = 6; d <= 190; d += 4) { const [px, py] = CO.at(s0 + 14 * Math.sin(d / 27 + ph) + 6 * Math.sin(d / 9 + ph * 2), d); pts.push([px, py]); } paths.push(pts); }
    const pathD = (x, y) => { let best = 99; for (const pts of paths) for (const [px, py] of pts) { const dx = x - px, dy = y - py; if (dx > 8 || dx < -8 || dy > 8 || dy < -8) continue; const d = Math.hypot(dx, dy); if (d < best) best = d; } return best; };
    grass.polygonOffset = silt.polygonOffset = true; grass.polygonOffsetFactor = silt.polygonOffsetFactor = -3; grass.polygonOffsetUnits = silt.polygonOffsetUnits = -6;
    const nx = Math.round((x1 - x0) / st), ny = Math.round((y1 - y0) / st), W = nx + 1;
    // m52: very gentle colour only — the m51 sine + 8 m low-pass read as striped ridges
    const n1 = (x, y) => 0.5 + 0.06 * Math.sin(x * 0.018 + y * 0.022);
    const P = [], Gidx = [], Sidx = [], ecache = new Map();
    const lerpV = (i0, i1, t) => { const key = i0 < i1 ? i0 * 4194304 + i1 : i1 * 4194304 + i0; const hit = ecache.get(key); if (hit !== undefined) return hit;
      const A = P[i0], B = P[i1], L = (k) => A[k] + (B[k] - A[k]) * t;
      const q = { x: L('x'), y: L('y'), z: L('z'), u: L('u'), v: L('v'), cr: L('cr'), cg: L('cg'), cb: L('cb'), sand: false, keep: true, sa: 0.42 };
      const id = P.length; P.push(q); ecache.set(key, id); return id; };
    const clipTri = (i0, i1, i2, sg, out) => { const poly = [i0, i1, i2], res = [];
      for (let k = 0; k < 3; k++) { const cI = poly[k], nI = poly[(k + 1) % 3], fc = sg * (P[cI].sa - 0.42), fn = sg * (P[nI].sa - 0.42);
        if (fc >= 0) res.push(cI);
        if ((fc >= 0) !== (fn >= 0)) res.push(lerpV(cI, nI, fc / (fc - fn))); }
      for (let k = 1; k + 1 < res.length; k++) out.push(res[0], res[k], res[k + 1]); };
    for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) {
      const x = x0 + i * st, y = y0 + j * st, k = n1(x, y);
      const r = CO.q(x, y), dd = r ? r.d : 80, elev = ground.at(x, y);
      const sandAmt = kind === 'bank'
        ? Math.max(0, Math.min(1, (12 - dd) / 16 * 0.75 + (3.0 - elev) / 4 * 0.45))
        : Math.max(0, Math.min(1, (8 - dd) / 14));   // m52 bluff: one narrow sand band at the lip
      // m53: one continuous surface (no -0.10 jump offshore) so the water cuts it along a smooth curve, not 3 m steps
      const z = elev + 0.12;
      let cr, cg2, cb;
      if (sandAmt > 0.42) {
        // m53: wet dark at the water, dry pale above
        const dry = sstep(-0.1, 1.3, elev) * 0.8 + sstep(-12, 14, dd) * 0.2;
        cr = 0.70 + 0.32 * dry; cg2 = 0.68 + 0.32 * dry; cb = 0.65 + 0.31 * dry;
      } else {
        const hf = kind === 'bluff' ? hamFade(x, y) : 0.5;
        const nA = vn53(x / 42, y / 42) * 0.65 + vn53(x / 13 + 7.1, y / 13 + 3.3) * 0.35;
        const straw = sstep(0.46, 0.64, nA), green = 1 - sstep(0.30, 0.44, nA), mot = vn53(x / 5.5 + 11.3, y / 5.5 + 2.9) - 0.5;
        cr = 1.0 + 0.24 * straw - 0.12 * green + 0.08 * mot; cg2 = 1.0 + 0.08 * straw + 0.03 * green + 0.06 * mot; cb = 0.96 - 0.16 * straw - 0.06 * green + 0.03 * mot;
        // damp, darker ground in hollows and just above the beach
        const rel = kind === 'bluff' ? hamRelief(x, y) : 0;
        const damp = Math.min(0.8, (1 - sstep(8, 36, dd)) * 0.55 + Math.max(0, -rel - 0.8) * 0.20 * hf);
        cr *= 1 - 0.20 * damp; cg2 *= 1 - 0.15 * damp; cb *= 1 - 0.14 * damp;
        // soft hillshade from the relief only (UPFLAT shading is flat): south-facing brighter
        if (kind === 'bluff') { const g = hamReliefG(x, y), f = sstep(6, 45, dd) * hf, sh = Math.max(0.80, Math.min(1.18, 1 + (g[1] * 0.85 - g[0] * 0.35) * 5.0 * f)); cr *= sh; cg2 *= sh; cb *= sh; }
        // bare-soil path
        if (paths.length) { const pd = pathD(x, y), bare = 1 - sstep(1.4, 3.6, pd); if (bare > 0) { cr = cr * (1 - bare) + 1.02 * bare; cg2 = cg2 * (1 - bare) + 0.86 * bare; cb = cb * (1 - bare) + 0.66 * bare; } }
        // grass toward sand colour near the beach so the stair between meshes has low contrast
        const toS = sstep(0.12, 0.42, sandAmt) * 0.75;
        if (toS > 0) { cr = cr * (1 - toS) + 1.30 * toS; cg2 = cg2 * (1 - toS) + 1.20 * toS; cb = cb * (1 - toS) + 0.96 * toS; }
        cr += 0.03 * (k - 0.5); cb += 0.02 * (k - 0.5);
      }
      const keep = (elev > -1.2 && dd > -30);
      P.push({ x, y, z, u: (x * 0.737 + y * 0.676) / 56, v: (-x * 0.676 + y * 0.737) / 56, cr, cg: cg2, cb, sand: sandAmt > 0.42, keep, sa: sandAmt });
    }
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
      const a = j * W + i, b = a + 1, c = a + W, d = c + 1;
      // watertight: keep the quad if any corner is on the lip / land (do not punch holes at the waterline)
      if (!(P[a].keep || P[b].keep || P[c].keep || P[d].keep)) continue;
      // m53: clip each triangle along the sandAmt = 0.42 contour (shared edge verts) so grass meets sand on a smooth line, not 3 m stairs
      for (const [t0, t1, t2] of [[a, b, d], [a, d, c]]) { clipTri(t0, t1, t2, 1, Sidx); clipTri(t0, t1, t2, -1, Gidx); }
    }
    const build = (idx, matl, tag) => {
      if (!idx.length) return;
      const pos = [], uv = [], colA = [];
      const remap = new Int32Array(P.length); remap.fill(-1);
      for (const i of idx) if (remap[i] < 0) { const q = P[i]; remap[i] = pos.length / 3; pos.push(q.x, q.z, -q.y); uv.push(q.u, q.v); colA.push(q.cr, q.cg, q.cb); }
      const ii = idx.map(i => remap[i]);
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(colA, 3)); g.setIndex(new THREE.Uint32BufferAttribute(new Uint32Array(ii), 1)); g.computeVertexNormals();
      const nor = g.getAttribute('normal'); for (let i = 0; i < nor.count; i++) nor.setXYZ(i, 0, 1, 0); nor.needsUpdate = true;
      const me = new THREE.Mesh(g, matl); me.name = name + '-' + tag; me.frustumCulled = false; root.add(me);
    };
    build(Gidx, grass, 'grass'); build(Sidx, silt, 'silt');
  }
  shorePatch('hampton-bluff', -5510, -4490, 5090, 6010, 3, 'bluff');   // m50: replaces the old dress; covers the skipped terrain cells
  shorePatch('north-join-bank', 1140, 2010, 6340, 6910, 3, 'bank');
  // m46: a shallow wet-sand lip on the north join so the waterline isn't a dark vertical face
  { const wet = mat({ map: siltTex(), tint: 0xead8b4, upFlat: true }); wet.polygonOffset = true; wet.polygonOffsetFactor = -3; wet.polygonOffsetUnits = -5;
    const pos = [], uv = [], idx = []; let prevN = 0;
    const s0 = Math.max(0, 15700), s1 = Math.min(L, 18500);
    for (let s = s0; s <= s1 + 0.1; s += 1) {   // m52: skip iso-d lip in inShore (rings); shorePatch covers the lip
      { const mid = at(s, 8); if (inShorePt(mid[0], mid[1])) { prevN = 0; continue; } }
      const nD = 36, n = nD + 1;
      for (let j = 0; j <= nD; j++) {
        const d = -16 + j, [x, y] = at(s, d), el = ground.at(x, y), z = el >= 0.05 ? el + 0.08 : -0.10;   // m52: under the water, no holes
        pos.push(x, z, -y); uv.push((x * 0.574 + y * 0.819) / 14, (-x * 0.819 + y * 0.574) / 14);
      }
      if (prevN === n) { const b0 = pos.length / 3 - n, a0 = b0 - n; for (let j = 0; j < nD; j++) idx.push(a0 + j, b0 + j, a0 + j + 1, a0 + j + 1, b0 + j, b0 + j + 1); }
      prevN = n;
    }
    if (idx.length) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
      const nor = g.getAttribute('normal'); for (let i = 0; i < nor.count; i++) nor.setXYZ(i, 0, 1, 0); nor.needsUpdate = true;
      const me = new THREE.Mesh(g, wet); me.name = 'north-join-lip'; me.frustumCulled = false; root.add(me); }
    // m48: a pale wet-sand strip on Hampton / west beaches so the waterline isn't a dark band
    { const pale = mat({ map: siltTex(), tint: 0xeed8b0, vertexColors: true, upFlat: true }); pale.polygonOffset = true; pale.polygonOffsetFactor = -4; pale.polygonOffsetUnits = -6;
      const pos = [], uv = [], colA = [], idx = []; let prevN = 0;
      for (let s = 16680; s <= L + 0.1; s += 2) {
        const typ = typeAt(Math.min(s, L - 0.01)); if (typ !== 'beach' && typ !== 'bank') { prevN = 0; continue; }
        { const mid = at(s, 4); if (inShorePt(mid[0], mid[1])) { prevN = 0; continue; } }   // m52: no iso-d wet rings on the Hampton shelf
        const nD = 14, n = nD + 1;
        for (let j = 0; j <= nD; j++) {
          const d = -8 + j * 0.85, [x, y] = at(s, d), z = Math.max(0.05, ground.at(x, y) + 0.04);
          const wet = Math.max(0, Math.min(1, 1 - (d + 2) / 8));
          pos.push(x, z, -y); uv.push((x * 0.574 + y * 0.819) / 16, (-x * 0.819 + y * 0.574) / 16); colA.push(1.1 - 0.08 * wet, 1.05 - 0.04 * wet, 0.98);
        }
        if (prevN === n) { const b0 = pos.length / 3 - n, a0 = b0 - n; for (let j = 0; j < nD; j++) idx.push(a0 + j, b0 + j, a0 + j + 1, a0 + j + 1, b0 + j, b0 + j + 1); }
        prevN = n;
      }
      if (idx.length) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(colA, 3)); g.setIndex(idx); g.computeVertexNormals();
        const nor = g.getAttribute('normal'); for (let i = 0; i < nor.count; i++) nor.setXYZ(i, 0, 1, 0); nor.needsUpdate = true;
        const me = new THREE.Mesh(g, pale); me.name = 'hampton-wet-lip'; me.frustumCulled = false; root.add(me); }
    }
  }
  // m50: shallow translucent foam / wet band at the north-join water edge
  { const foam = new THREE.MeshBasicMaterial({ color: 0xe4eef2, transparent: true, opacity: 0.30, depthWrite: false, side: THREE.DoubleSide, fog: true });
    const pos = [], idx = []; let prevN = 0;
    const s0 = Math.max(0, 15700), s1 = Math.min(L, 18500);
    for (let s = s0; s <= s1 + 0.1; s += 2) {
      const nD = 8, n = nD + 1;
      const inS = (() => { const m = at(s, -10); return inShorePt(m[0], m[1]); })();   // m53: foam sits on the shorePatch waterline here
      for (let j = 0; j <= nD; j++) {
        const d = inS ? -24.5 + j * 0.65 : -4 + j * 1.1, [x, y] = at(s, d), z = inS ? 0.045 : Math.max(0.07, ground.at(x, y) + 0.05);
        pos.push(x, z, -y);
      }
      if (prevN === n) { const b0 = pos.length / 3 - n, a0 = b0 - n; for (let j = 0; j < nD; j++) idx.push(a0 + j, b0 + j, a0 + j + 1, a0 + j + 1, b0 + j, b0 + j + 1); }
      prevN = n;
    }
    if (idx.length) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
      const me = new THREE.Mesh(g, foam); me.name = 'north-join-foam'; me.frustumCulled = false; me.renderOrder = 3; root.add(me); }
    // scattered rock on the north-join bank (not in the road, not a debris field)
    const rockM = mat({ map: T.rock || T.concrete, tint: 0x8a8478 });
    const hsh = (x, y) => { const v = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return v - Math.floor(v); };
    const rpos = [], ridx = []; let rv = 0;
    for (let s = s0 + 8; s < s1; s += 14) {
      for (const d of [10, 18, 28, 38]) {
        if (hsh(s, d) < 0.38) continue;   // m51: a few more bank rocks, still sparse
        const [x, y] = at(s + (hsh(s + 3, d) - 0.5) * 6, d + (hsh(s, d + 2) - 0.5) * 4);
        const z = ground.at(x, y) + 0.02, sc = 0.25 + hsh(s * 0.3, d) * 0.45;
        const box = new THREE.BoxGeometry(sc * (0.8 + hsh(d, s) * 0.6), sc * 0.55, sc * (0.7 + hsh(s, d) * 0.5));
        box.rotateY(hsh(s, d) * 6.28); box.translate(x, z + sc * 0.22, -y);
        const posA = box.attributes.position;
        for (let i = 0; i < posA.count; i++) rpos.push(posA.getX(i), posA.getY(i), posA.getZ(i));
        const base = rv; rv += posA.count;
        const id = box.index; if (id) { for (let i = 0; i < id.count; i++) ridx.push(id.getX(i) + base); } else { for (let i = 0; i < posA.count; i += 3) ridx.push(base + i, base + i + 1, base + i + 2); }
        box.dispose();
      }
    }
    if (ridx.length) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(rpos, 3)); g.setIndex(ridx); g.computeVertexNormals();
      const me = new THREE.Mesh(g, rockM); me.name = 'north-join-rocks'; me.frustumCulled = false; root.add(me); }
  }
  // m41: packed-dirt shore path along west beaches and grass banks (land side). Not a grind rail.
  // m41b: visual path only (no platforms) — a merged K.box loop blew the play-page load budget.
  // m43: a continuous ribbon instead of instanced 3.2 m slabs, so the edges follow the coast instead of stepping.
  { const dirt = mat({ map: T.dirt, tint: 0x5a4536 });
    const pos = [], uv = [], idx = []; let run = 0;
    const flush = () => { run = 0; };
    for (let s = 16680; s < L; s += 2) {
      const t = typeAt(s); if (t !== 'beach' && t !== 'bank') { flush(); continue; }
      const d = t === 'beach' ? 10 : 13; const [x, y] = at(s, d), z = ground.at(x, y); if (z < 0.6) { flush(); continue; }
      const f = fr(s), hw = 1.05;
      for (const o of [-hw, 0, hw]) {
        const px = x + f.ux * o, py = y + f.uy * o, pz = ground.at(px, py) + 0.07;
        pos.push(px, pz, -py); uv.push(s / 9, (o + hw) / (2 * hw));
      }
      if (run) { const b = pos.length / 3 - 3, a = b - 3; idx.push(a, b, a + 1, a + 1, b, b + 1, a + 1, b + 1, a + 2, a + 2, b + 1, b + 2); }
      run++;
      if (Math.round(s) % 48 === 0) { const [bx, by] = at(s, d + 3.2), bz = ground.at(bx, by); if (bz > 0.2) K.box(bx, by, bz, 1.8, 0.5, 0.45, wood, { c: true, top: true, kind: 'bench', a: f.a }); }
      if (Math.round(s) % 96 === 0) { const [lx, ly] = at(s, d + 2.0), lz = ground.at(lx, ly); if (lz > 0.2) { K.cyl(lx, ly, lz, 0.07, 3.6, steel); K.box(lx, ly, lz + 3.6, 0.35, 0.35, 0.15, mat(0xffd890)); } }
    }
    if (idx.length) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
      const me = new THREE.Mesh(g, dirt); me.name = 'west-shore-path'; me.frustumCulled = false; root.add(me); }
  }
  // m41: a few short fishing docks on the west beaches (Hampton, Parkridge, Montgomery). Planks are skateable.
  { const spots = [23690 + DS54, 30940 + DS54, 34360 + DS54];
    for (const s0 of spots) { if (s0 >= L - 40) continue; const f = fr(s0);
      for (let d = 2; d > -30; d -= 2.4) { const [x, y] = at(s0, d), g = ground.at(x, y), zDeck = g > 0.45 ? g - 0.02 : 0.32; K.box(x, y, zDeck, 2.3, 2.5, 0.28, plankW, { a: f.a, top: true }); }
      for (const d of [-8, -18, -28]) { const [x, y] = at(s0, d); for (const o of [-1.05, 1.05]) { const px = x + f.ux * o, py = y + f.uy * o; K.cyl(px, py, -4, 0.22, 5.0, wood); } }
      const [ex, ey] = at(s0, -30); K.box(ex, ey, 0.32, 8, 2.4, 0.28, plankW, { a: f.a + Math.PI / 2, top: true });
      const [bx, by] = at(s0 + 6, 4), bz = Math.max(0.1, ground.at(bx, by)); K.box(bx, by, bz, 4.6, 1.6, 0.7, [white, navy, green][Math.floor(r() * 3)], { a: f.a + Math.PI / 2, c: true, top: true }); }
  }
  // ---------- shore ice pans ----------
  { const n = 260, pans = new THREE.InstancedMesh(new THREE.CircleGeometry(1, 7).rotateX(-Math.PI / 2), mat({ map: T.ice, tint: 0xf2f4f6 }), n), m4 = new THREE.Matrix4(), q = new THREE.Quaternion();
    for (let i = 0; i < n; i++) { const eastL = Math.min(L, 16680), s = r() * Math.max(1, eastL - 2500), t = typeAt(s), d = -(t === 'beach' ? 34 : 6) - r() * 60; if (t === 'harbour' || s >= 16680) { pans.setMatrixAt(i, m4.makeScale(0, 0, 0)); continue; } const [x, y] = at(s, d), sc = 1.5 + r() * 5; m4.compose(V(x, y, 0.1), q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), r() * 6), new THREE.Vector3(sc, 1, sc * (0.6 + r() * 0.5))); pans.setMatrixAt(i, m4); }
    pans.frustumCulled = false; root.add(pans); }
  K.build(root);
  const paved = (x, y) => { const q = CO.q(x, y); if (!q) return false; const t = typeAt(q.s); return !!(QP[t] && q.d > 0 && q.d < QP[t][0]); };
  return { paved };
}
function mergeTwo(a, b) { const g = new THREE.BufferGeometry(); const pa = a.attributes.position.array, pb = b.attributes.position.array, ua = a.attributes.uv.array, ub = b.attributes.uv.array; g.setAttribute('position', new THREE.Float32BufferAttribute([...pa, ...pb], 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute([...ua, ...ub], 2)); const ia = Array.from(a.index.array), na = pa.length / 3; g.setIndex([...ia, ...Array.from(b.index.array).map(i => i + na)]); g.computeVertexNormals(); return g; }
