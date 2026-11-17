// ROTARY PARK (OSM way 23342500, leisure=park, verified 2026-11-16 via the OSM API) — the long riverside strip on the Nutana/south bank
// of the South Saskatchewan, under Saskatchewan Crescent, from west of the Traffic Bridge's south foot to near the Broadway Bridge.
// Late autumn 2007 dressing: the paved Meewasin Trail (asphalt ribbon along the bank), black acorn trail lamps, wood-slat benches facing
// the river, green Meewasin bins, picnic tables, bare elms/ash + a few spruce, riprap and dead reeds along the bank, leaf litter, the
// brown Meewasin "ROTARY PARK" sign and a "TRAFFIC BRIDGE 1907" interpretive plaque. Outbreak layer: the Lane Watch Sask Crescent camp
// (life.js CAMP) gets string lights, floodlight masts and sandbags (the warm lights you see from across the river / on the title screen),
// and the collapsed Traffic Bridge spans get ruins: torn girders and deck slabs jutting from the ice, pier rubble, a sunk truck cab.
import * as THREE from 'three';
import { V } from './world.js';
import { psxMaterial } from './psx.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export const ROTARY = [[-690.3, 584.3], [-681.1, 601.7], [-669.9, 602.6], [-649.6, 618.6], [-642.4, 621.9], [-625.5, 643.8], [-605.9, 651.6], [-513.6, 649.5], [-485.0, 641.2], [-457.4, 641.1], [-432.2, 637.0], [-400.5, 633.4], [-363.7, 626.7], [-340.0, 632.0], [-315.3, 634.3], [-293.6, 631.5], [-263.6, 629.6], [-244.8, 632.1], [-223.6, 630.5], [-204.7, 637.1], [-184.0, 643.7], [-163.1, 656.1], [-134.8, 657.8], [-111.2, 661.9], [-86.4, 668.4], [-63.5, 667.9], [-34.7, 666.6], [-20.5, 672.2], [-6.3, 673.6], [8.5, 679.7], [24.6, 689.3], [34.8, 696.7], [44.4, 708.2], [55.2, 716.8], [67.1, 722.3], [78.9, 722.1], [134.1, 641.4], [124.8, 635.1], [67.4, 638.0], [44.5, 629.9], [12.1, 619.1], [-58.6, 598.6], [-91.0, 604.8], [-153.2, 593.1], [-319.8, 550.1], [-335.0, 549.1], [-430.9, 568.8], [-454.7, 573.6], [-478.1, 578.5], [-511.2, 583.7], [-554.3, 583.2], [-661.8, 582.8], [-673.1, 582.4], [-683.1, 582.2]];
const NORTH = ROTARY.slice(0, 36);   // river-side edge, west → east
const inPoly = (x, y, P) => { let c = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) { const [xi, yi] = P[i], [xj, yj] = P[j]; if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) c = !c; } return c; };
const edgeY = (x, E) => { for (let i = 0; i < E.length - 1; i++) { const a = E[i], b = E[i + 1]; if ((x - a[0]) * (x - b[0]) <= 0 && a[0] !== b[0]) return a[1] + (b[1] - a[1]) * (x - a[0]) / (b[0] - a[0]); } return null; };
const SOUTH = ROTARY.slice(36).reverse();
const ctex = (w, h, draw) => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; };
let _glow; const glowTex = () => _glow ||= ctex(64, 64, (g) => { const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.2, 'rgba(255,215,150,0.7)'); gr.addColorStop(1, 'rgba(255,150,60,0)'); g.fillStyle = gr; g.fillRect(0, 0, 64, 64); });

export function buildRotary({ scene, S, ground, col, T = {}, campRect }) {
  const grp = new THREE.Group(); grp.name = 'rotary'; scene.add(grp);
  let seed = 23342500 % 2147483647; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const gz = (x, y) => ground.at(x, y), CR = campRect || { x0: -540, x1: -468, y0: 590, y1: 630 };
  const inCamp = (x, y, m = 0) => x > CR.x0 - m && x < CR.x1 + m && y > CR.y0 - m && y < CR.y1 + m;
  const treesNear = (x, y, r) => S.trees.some(t => Math.abs(t[0] - x) < r && Math.abs(t[1] - y) < r && Math.hypot(t[0] - x, t[1] - y) < r);
  const lights = [], flick = [];
  const G = {}; const put = (key, geo, x, y, z, ry = 0, s = 1) => { const g2 = geo.clone(); if (s !== 1) g2.scale(s, s, s); g2.rotateY(ry); const p = V(x, y, z); g2.translate(p.x, p.y, p.z); (G[key] ||= []).push(g2); };
  const MATS = {
    asph: psxMaterial({ map: T.asphalt, tint: 0x5c5c5e }), wood: psxMaterial({ tint: 0x7a5a38 }), iron: psxMaterial({ tint: 0x1c1e20 }), bin: psxMaterial({ tint: 0x2e5a34 }),
    rock: psxMaterial({ map: T.concrete, tint: 0x8a8478 }), conc: psxMaterial({ map: T.concrete, tint: 0x9a968c }), bark: psxMaterial({ map: T.bark_dead || T.bark, tint: 0x6e665c }),
    spruce: psxMaterial({ tint: 0x22372a }), reed: psxMaterial({ tint: 0x9a8656, side: THREE.DoubleSide }), leaf: psxMaterial({ tint: 0x6a4a26, side: THREE.DoubleSide }),
    steel: psxMaterial({ map: T.steel, tint: 0x5a6068, side: THREE.DoubleSide }), rust: psxMaterial({ tint: 0x6a3a22 }), sand: psxMaterial({ tint: 0xa08c66 }), snow: psxMaterial({ tint: 0xe4e8ec }),
    tarp: psxMaterial({ tint: 0x3a5a7a }), truck: psxMaterial({ tint: 0x7a1e1a }),
  };

  // ---------- Meewasin Trail: sampled along the bank, 12 m in from the river edge (clamped inside the park) ----------
  const trail = [];
  for (let x = -684; x <= 120; x += 6) { const n = edgeY(x, NORTH), s = edgeY(x, SOUTH); if (n == null || s == null) continue; let y = Math.max(s + 4, Math.min(n - 11, s + (n - s) * 0.72)); if (x > 70) y = Math.min(y, n - 8); trail.push([x, y]); }
  for (let i = 1; i < trail.length - 1; i++) trail[i][1] = (trail[i - 1][1] + trail[i][1] * 2 + trail[i + 1][1]) / 4;
  { const pos = [], uv = [], idx = []; let u = 0;
    for (let i = 0; i < trail.length; i++) { const a = trail[Math.max(0, i - 1)], b = trail[Math.min(trail.length - 1, i + 1)], dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy), nx = -dy / L * 1.6, ny = dx / L * 1.6;
      if (i) u += Math.hypot(trail[i][0] - trail[i - 1][0], trail[i][1] - trail[i - 1][1]) / 4;
      for (const s of [-1, 1]) { const x = trail[i][0] + nx * s, y = trail[i][1] + ny * s, p = V(x, y, gz(x, y) + 0.06); pos.push(p.x, p.y, p.z); uv.push(s < 0 ? 0 : 0.8, u); }
      if (i) { const k = i * 2; idx.push(k - 2, k - 1, k, k - 1, k + 1, k); } }
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); geo.setIndex(idx); geo.computeVertexNormals();
    const m = new THREE.Mesh(geo, MATS.asph); m.material.polygonOffset = true; m.material.polygonOffsetFactor = -2; grp.add(m); }
  const trailAt = (d) => { let acc = 0; for (let i = 1; i < trail.length; i++) { const L = Math.hypot(trail[i][0] - trail[i - 1][0], trail[i][1] - trail[i - 1][1]); if (acc + L >= d) { const t = (d - acc) / L, a = trail[i - 1], b = trail[i]; return { x: a[0] + (b[0] - a[0]) * t, y: a[1] + (b[1] - a[1]) * t, a: Math.atan2(b[1] - a[1], b[0] - a[0]) }; } acc += L; } return null; };
  let TL = 0; for (let i = 1; i < trail.length; i++) TL += Math.hypot(trail[i][0] - trail[i - 1][0], trail[i][1] - trail[i - 1][1]);

  // ---------- prototypes ----------
  const bench = mergeGeometries([0, 1, 2].map(k => new THREE.BoxGeometry(1.8, 0.04, 0.11).translate(0, 0.45, -0.17 + k * 0.13)).concat([0, 1].map(k => new THREE.BoxGeometry(1.8, 0.1, 0.035).translate(0, 0.62 + k * 0.14, 0.2).rotateX(-0.12))));
  const benchIron = mergeGeometries([-0.75, 0.75].flatMap(x => [new THREE.BoxGeometry(0.06, 0.45, 0.5).translate(x, 0.22, 0), new THREE.BoxGeometry(0.06, 0.42, 0.05).translate(x, 0.64, 0.22), new THREE.BoxGeometry(0.06, 0.05, 0.42).translate(x, 0.66, -0.02)]));
  const lampPole = mergeGeometries([new THREE.CylinderGeometry(0.06, 0.1, 4.0, 8).translate(0, 2.0, 0), new THREE.CylinderGeometry(0.16, 0.16, 0.5, 8).translate(0, 0.25, 0), new THREE.CylinderGeometry(0.2, 0.14, 0.12, 8).translate(0, 4.05, 0), new THREE.ConeGeometry(0.24, 0.22, 8).translate(0, 4.68, 0)]);
  const binG = mergeGeometries([new THREE.CylinderGeometry(0.3, 0.27, 0.95, 10).translate(0, 0.48, 0), new THREE.CylinderGeometry(0.33, 0.33, 0.06, 10).translate(0, 0.98, 0)]);
  const picnic = mergeGeometries([new THREE.BoxGeometry(1.9, 0.05, 0.8).translate(0, 0.75, 0), new THREE.BoxGeometry(1.9, 0.045, 0.28).translate(0, 0.45, 0.62), new THREE.BoxGeometry(1.9, 0.045, 0.28).translate(0, 0.45, -0.62)]
    .concat([-0.7, 0.7].flatMap(x => [new THREE.BoxGeometry(0.06, 0.95, 0.06).translate(x, 0.4, 0.3).rotateX(-0.6), new THREE.BoxGeometry(0.06, 0.95, 0.06).translate(x, 0.4, -0.3).rotateX(0.6)])));
  const rock = new THREE.DodecahedronGeometry(0.55, 0); { const p = rock.attributes.position; for (let i = 0; i < p.count; i++) p.setY(i, p.getY(i) * 0.6); }
  const reed = mergeGeometries([0, 1, 2].map(k => new THREE.PlaneGeometry(0.7, 0.9).translate(0, 0.45, 0).rotateY(k * 1.05)));
  const leafPatch = new THREE.CircleGeometry(1, 7).rotateX(-Math.PI / 2);
  // bare deciduous tree: trunk + 2 levels of branches (late November — the elms and ash are leafless)
  const bareTree = (h) => { const parts = [new THREE.CylinderGeometry(0.13 * h / 9, 0.24 * h / 9, h * 0.55, 6).translate(0, h * 0.275, 0)];
    for (let i = 0; i < 6; i++) { const a = i * 1.05 + rnd() * 0.4, L = h * (0.35 + rnd() * 0.12), lean = 0.55 + rnd() * 0.35;
      const b = new THREE.CylinderGeometry(0.03, 0.1 * h / 9, L, 5).translate(0, L / 2, 0).rotateZ(lean).rotateY(a).translate(0, h * (0.42 + rnd() * 0.12), 0); parts.push(b);
      for (let j = 0; j < 2; j++) { const L2 = L * 0.55, tz = new THREE.CylinderGeometry(0.012, 0.04, L2, 4).translate(0, L2 / 2, 0).rotateZ(lean * 0.4 + (j ? 0.5 : -0.3)).rotateY(a + (j ? 0.6 : -0.6));
        const tip = h * 0.48 + Math.cos(lean) * L * 0.7; tz.translate(Math.sin(lean) * L * 0.7 * Math.cos(a), tip, -Math.sin(lean) * L * 0.7 * Math.sin(a)); parts.push(tz); } }
    return mergeGeometries(parts.map(p => p.toNonIndexed ? p.toNonIndexed() : p)); };
  const TREES = [bareTree(8), bareTree(10.5), bareTree(12.5)];
  const spruce = mergeGeometries([new THREE.CylinderGeometry(0.12, 0.18, 1.6, 6).translate(0, 0.8, 0).toNonIndexed(), ...[0, 1, 2, 3].map(k => new THREE.ConeGeometry(2.0 - k * 0.42, 2.6, 8).translate(0, 1.8 + k * 1.55, 0).toNonIndexed())]);

  // ---------- benches, lamps, bins along the trail ----------
  const lampPts = [];
  for (let d = 10, k = 0; d < TL - 5; d += 32, k++) { const p = trailAt(d); if (!p) break; const sd = k % 2 ? 1 : -1, nx = -Math.sin(p.a) * sd * 2.4, ny = Math.cos(p.a) * sd * 2.4, x = p.x + nx, y = p.y + ny, z = gz(x, y);
    put('lamp', lampPole, x, y, z); lampPts.push([x, y, z]); col.addCircle(x, y, 0.18, { zTop: z + 4.6, kind: 'pole' }); }
  for (let d = 26; d < TL - 5; d += 41) { const p = trailAt(d); if (!p) break; const x = p.x - Math.sin(p.a) * 2.6, y = p.y + Math.cos(p.a) * 2.6, z = gz(x, y);   // river side, facing the water
    if (inCamp(x, y, 4)) continue; const ry = p.a + Math.PI; put('bench', bench, x, y, z, ry); put('benchI', benchIron, x, y, z, ry); col.addBox(x, y, 1.8, 0.5, p.a, { zTop: z + 0.47, kind: 'bench' });
    if (rnd() < 0.55) { const bx = x + Math.cos(p.a) * 1.6, by = y + Math.sin(p.a) * 1.6; put('bin', binG, bx, by, gz(bx, by)); col.addCircle(bx, by, 0.32, { zTop: gz(bx, by) + 1, kind: 'barrel' }); } }
  // picnic clusters (west lawn, by the bridge foot, east lawn)
  for (const [cx, cy, n] of [[-640, 600, 4], [-250, 612, 3], [-120, 630, 4], [30, 650, 3]]) for (let i = 0; i < n; i++) { const x = cx + (rnd() - 0.5) * 22, y = cy + (rnd() - 0.5) * 12; if (!inPoly(x, y, ROTARY) || inCamp(x, y, 3) || treesNear(x, y, 2.5)) continue; const a = rnd() * 3, z = gz(x, y); put('picnic', picnic, x, y, z, a); col.addBox(x, y, 1.9, 1.6, a, { zTop: z + 0.78, kind: 'bench' }); }

  // ---------- trees ----------
  let nt = 0; const tInst = [[], [], []], sInst = [];
  for (let i = 0; i < 900 && nt < 170; i++) { const x = -688 + rnd() * 820, y = 545 + rnd() * 180; if (!inPoly(x, y, ROTARY)) continue; const n = edgeY(x, NORTH); if (n != null && y > n - 3) continue;
    if (trail.some(t => Math.abs(t[0] - x) < 6 && Math.hypot(t[0] - x, t[1] - y) < 4)) continue; if (inCamp(x, y, -2) || treesNear(x, y, 4.5)) continue;
    const z = gz(x, y); if (z < 0.4) continue; if ([...tInst.flat(), ...sInst].some(t => Math.abs(t[0] - x) < 5 && Math.hypot(t[0] - x, t[1] - y) < 5)) continue;
    (rnd() < 0.18 ? sInst : tInst[Math.floor(rnd() * 3)]).push([x, y, z, rnd() * 6.28, 0.85 + rnd() * 0.3]); col.addCircle(x, y, 0.3, { zTop: z + 7, kind: 'tree' }); nt++; }
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), sc = new THREE.Vector3();
  const inst = (geo, mat, L) => { if (!L.length) return; const im = new THREE.InstancedMesh(geo, mat, L.length); L.forEach(([x, y, z, a, s], i) => { m4.compose(V(x, y, z), q.setFromEuler(e.set(0, a, 0)), sc.set(s, s, s)); im.setMatrixAt(i, m4); }); grp.add(im); return im; };
  TREES.forEach((g, i) => inst(g, MATS.bark, tInst[i])); inst(spruce, MATS.spruce, sInst);
  // leaf litter under the trees + scattered on the lawns
  inst(leafPatch, MATS.leaf, [...tInst.flat().map(([x, y, z]) => [x, y, z + 0.03, rnd() * 6, 1.5 + rnd() * 1.5]), ...Array.from({ length: 50 }, () => { const x = -680 + rnd() * 800, y = 560 + rnd() * 150; return inPoly(x, y, ROTARY) ? [x, y, gz(x, y) + 0.03, rnd() * 6, 0.8 + rnd()] : null; }).filter(Boolean)]);

  // ---------- riverbank: riprap + dead reeds + early snow crust along the water's edge ----------
  const rk = [], rd = [], sn = [];
  for (let x = -680; x < 75; x += 1.6) { const n = edgeY(x, NORTH); if (n == null) continue;
    for (let b = 0; b < 3; b++) { const y = n - 1.5 + b * 1.8 + (rnd() - 0.5) * 1.2, xx = x + (rnd() - 0.5) * 1.4, z = gz(xx, y); if (z < -0.4) continue; rk.push([xx, y, Math.max(z, 0) - 0.12, rnd() * 6, 0.6 + rnd() * 0.9]); }
    if (rnd() < 0.6) { const y = n - 4 - rnd() * 3, z = gz(x, y); rd.push([x + rnd(), y, z, rnd() * 6, 0.7 + rnd() * 0.7]); }
    if (rnd() < 0.18) { const y = n + 0.5 + rnd() * 2, z = gz(x, y); sn.push([x, y, Math.max(z, 0) + 0.02, rnd() * 6, 1 + rnd() * 1.6]); } }
  inst(rock, MATS.rock, rk); inst(reed, MATS.reed, rd); inst(leafPatch, MATS.snow, sn);

  // ---------- signs: Meewasin brown park sign + Traffic Bridge plaque ----------
  const sign = (x, y, a, w, h, draw) => { const z = gz(x, y), m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: ctex(256, Math.round(256 * h / w), draw), side: THREE.DoubleSide }));
    m.position.copy(V(x, y, z + 0.6 + h / 2)); m.rotation.y = a; grp.add(m); for (const s of [-1, 1]) put('wood', new THREE.BoxGeometry(0.12, 0.6 + h, 0.12).translate(0, (0.6 + h) / 2, 0), x + Math.cos(-a) * s * w * 0.42, y + Math.sin(-a) * s * w * 0.42, z); };
  sign(-232, 618, 0.2, 2.4, 1.0, (g, w, h) => { g.fillStyle = '#5a3a1e'; g.fillRect(0, 0, w, h); g.strokeStyle = '#d8c8a0'; g.lineWidth = 4; g.strokeRect(6, 6, w - 12, h - 12); g.fillStyle = '#efe4c8'; g.textAlign = 'center';
    g.font = 'bold 34px Questrial, sans-serif'; g.fillText('ROTARY PARK', w / 2, 52); g.font = '15px Questrial, sans-serif'; g.fillText('MEEWASIN VALLEY AUTHORITY', w / 2, 82); });
  sign(-182, 626, -0.35, 1.3, 0.8, (g, w, h) => { g.fillStyle = '#2a2a26'; g.fillRect(0, 0, w, h); g.fillStyle = '#c8b070'; g.textAlign = 'center'; g.font = 'bold 22px Questrial, sans-serif'; g.fillText('TRAFFIC BRIDGE', w / 2, 40); g.font = '17px Questrial, sans-serif'; g.fillText('1907', w / 2, 66);
    g.font = '11px Questrial, sans-serif'; ['Saskatoon\u2019s first bridge across the', 'South Saskatchewan River. Steel', 'camelback through-truss, four spans.'].forEach((t, i) => g.fillText(t, w / 2, 96 + i * 16)); g.fillStyle = '#a02020'; g.font = 'bold 14px Questrial, sans-serif'; g.fillText('BRIDGE CLOSED', w / 2, 180); });

  // ---------- Lane Watch Sask Crescent camp: string lights, floodlight masts, sandbags, banner ----------
  const bulbM = new THREE.MeshBasicMaterial({ color: 0xffc070, fog: false }), bulbs = [];
  const poles = [[CR.x0 + 2, CR.y0 + 3], [CR.x0 + 2, CR.y1 - 3], [CR.x1 - 2, CR.y1 - 3], [CR.x1 - 2, CR.y0 + 3], [(CR.x0 + CR.x1) / 2, (CR.y0 + CR.y1) / 2 + 12], [(CR.x0 + CR.x1) / 2, (CR.y0 + CR.y1) / 2 - 12], [CR.x0 + 20, (CR.y0 + CR.y1) / 2], [CR.x1 - 20, (CR.y0 + CR.y1) / 2]];
  for (const [x, y] of poles) { const z = gz(x, y); put('wood', new THREE.CylinderGeometry(0.08, 0.1, 4.2, 6).translate(0, 2.1, 0), x, y, z); }
  const runs = [[0, 6], [6, 2], [2, 4], [4, 0], [1, 7], [7, 3], [3, 5], [5, 1], [6, 7], [4, 5]];
  for (const [a, b] of runs) { const [x0, y0] = poles[a], [x1, y1] = poles[b], z0 = gz(x0, y0) + 4.0, z1 = gz(x1, y1) + 4.0, L = Math.hypot(x1 - x0, y1 - y0), n = Math.max(4, Math.floor(L / 1.6));
    for (let i = 1; i < n; i++) { const t = i / n, x = x0 + (x1 - x0) * t, y = y0 + (y1 - y0) * t, z = z0 + (z1 - z0) * t - Math.sin(t * Math.PI) * Math.min(1.4, L * 0.05); bulbs.push([x, y, z]); } }
  const bulbIM = new THREE.InstancedMesh(new THREE.SphereGeometry(0.07, 5, 4), bulbM, bulbs.length); bulbs.forEach(([x, y, z], i) => { m4.makeTranslation(...V(x, y, z).toArray()); bulbIM.setMatrixAt(i, m4); }); grp.add(bulbIM);
  // additive glints (a subset — they read as the camp twinkling from across the river)
  const glintM = new THREE.SpriteMaterial({ map: glowTex(), color: 0xffb060, blending: THREE.AdditiveBlending, fog: false, depthWrite: false, transparent: true, opacity: 0 });
  bulbs.forEach(([x, y, z], i) => { if (i % 3) return; const s = new THREE.Sprite(glintM.clone()); s.position.copy(V(x, y, z)); s.scale.setScalar(0.9); grp.add(s); flick.push({ s, ph: rnd() * 6, base: 0.55 }); });
  for (const [x, y, ax] of [[CR.x0 - 3, CR.y0 - 2, 1], [CR.x1 + 3, CR.y1 + 1, -1]]) { const z = gz(x, y);   // floodlight masts
    put('iron', new THREE.CylinderGeometry(0.1, 0.16, 8, 6).translate(0, 4, 0), x, y, z); put('iron', new THREE.BoxGeometry(1.2, 0.5, 0.4).translate(0, 8.1, 0), x, y, z, ax > 0 ? -0.6 : 2.5);
    const s = new THREE.Sprite(glintM.clone()); s.position.copy(V(x, y, z + 8.1)); s.scale.setScalar(5); grp.add(s); flick.push({ s, ph: rnd() * 6, base: 0.9, steady: true });
    lights.push({ pos: V(x + ax * 3, y + 3, z + 7), col: new THREE.Color(1.0, 0.92, 0.75), r: 26, k: () => (window.__DAY?.n || 0) * 1.1 }); }
  for (let x = CR.x0; x < CR.x1; x += 1.0) { if (Math.abs(x - CR.x0 - 4) < 3 || Math.abs(x - CR.x1 + 4) < 3) continue; const y = CR.y0 - 4.5, z = gz(x, y); for (let r = 0; r < 3; r++) put('sand', new THREE.BoxGeometry(0.95, 0.28, 0.5), x + (r % 2) * 0.48, y, z + 0.14 + r * 0.28, 0); }
  col.addBox((CR.x0 + CR.x1) / 2, CR.y0 - 4.5, CR.x1 - CR.x0, 0.6, 0, { zTop: gz((CR.x0 + CR.x1) / 2, CR.y0 - 4.5) + 0.85, kind: 'wall' });
  { const x = (CR.x0 + CR.x1) / 2, y = CR.y0 - 4.9, z = gz(x, y), m = new THREE.Mesh(new THREE.PlaneGeometry(6, 1.1), new THREE.MeshBasicMaterial({ side: THREE.DoubleSide, map: ctex(512, 96, (g, w, h) => { g.fillStyle = '#e8e4d8'; g.fillRect(0, 0, w, h); g.fillStyle = '#1e2a1e'; g.font = 'bold 52px Questrial, sans-serif'; g.textAlign = 'center'; g.fillText('LANE WATCH — SASK CRES', w / 2, 66); g.fillStyle = '#a02020'; g.fillRect(0, h - 10, w, 10); }) }));
    m.position.copy(V(x, y, z + 1.55)); grp.add(m); }

  // ---------- Traffic Bridge ruins (over the sunken west-middle span) ----------
  const tb = S.bridges.find(b => b.k === 'truss1907');
  if (tb) { const P = tb.pts; let cum = [0]; for (let i = 1; i < P.length; i++) cum.push(cum[i - 1] + Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1])); const BL = cum[cum.length - 1];
    const at = (d) => { let i = 1; while (i < P.length - 1 && cum[i] < d) i++; const t = (d - cum[i - 1]) / (cum[i] - cum[i - 1] || 1), a = P[i - 1], b = P[i]; return { x: a[0] + (b[0] - a[0]) * t, y: a[1] + (b[1] - a[1]) * t, a: Math.atan2(b[1] - a[1], b[0] - a[0]) }; };
    const MD = BL / 2 + 27, mid = at(MD), nx = -Math.sin(mid.a), ny = Math.cos(mid.a);   // t364u: debris field over the sunken west-middle span (clear of the pad at BL/2 + the ramp)
    for (let i = 0; i < 5; i++) { const d = MD + (i - 2) * 7 + (rnd() - 0.5) * 4, p = at(d), off = (i % 2 ? 1 : -1) * (3.2 + rnd() * 1.5), x = p.x + nx * off, y = p.y + ny * off;   // torn stringers: long, leaning along the span, half sunk
      const L = 7 + rnd() * 5, g = new THREE.BoxGeometry(0.3, L, 0.55).translate(0, L / 2, 0).rotateZ(1.05 + rnd() * 0.25); put(i % 2 ? 'steel' : 'rust', g, x, y, -0.8, mid.a + (rnd() - 0.5) * 0.3 + (i % 2 ? Math.PI : 0)); }
    for (let i = 0; i < 5; i++) { const p = at(MD + (rnd() - 0.5) * BL * 0.15), off = (rnd() - 0.5) * 12; put('conc', new THREE.BoxGeometry(3 + rnd() * 3, 0.45, 2 + rnd() * 2).rotateX((rnd() - 0.5) * 0.7).rotateZ((rnd() - 0.5) * 0.5), p.x + nx * off, p.y + ny * off, 0.05, rnd() * 6); }   // deck slabs
    for (let i = 0; i < 14; i++) { const off = (rnd() - 0.5) * 9, alg = (rnd() - 0.5) * 8; put('conc', new THREE.DodecahedronGeometry(0.6 + rnd() * 1.1, 0), mid.x + nx * off + Math.cos(mid.a) * alg, mid.y + ny * off + Math.sin(mid.a) * alg, 0.1); }   // centre-pier rubble
    { const p = at(BL / 2 - 14); put('truck', new THREE.BoxGeometry(1.9, 1.3, 1.7).translate(0, 0.35, 0).rotateZ(0.5).rotateX(0.25), p.x + nx * 4, p.y + ny * 4, -0.4, mid.a + 0.4); } }

  for (const [k, list] of Object.entries(G)) { const m = new THREE.Mesh(mergeGeometries(list.map(g => g.index ? g.toNonIndexed() : g)), MATS[k] || MATS.iron); grp.add(m); }
  // trail lamps: acorn globes that come on at dusk
  const globeM = new THREE.MeshBasicMaterial({ color: 0x3a3a34 }), globes = new THREE.InstancedMesh(new THREE.SphereGeometry(0.26, 8, 6), globeM, lampPts.length);
  lampPts.forEach(([x, y, z], i) => { m4.makeTranslation(...V(x, y, z + 4.38).toArray()); globes.setMatrixAt(i, m4); }); grp.add(globes);
  const halos = lampPts.map(([x, y, z]) => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex(), color: 0xffd8a0, blending: THREE.AdditiveBlending, fog: false, depthWrite: false, transparent: true, opacity: 0 })); s.position.copy(V(x, y, z + 4.38)); s.scale.setScalar(2.4); grp.add(s); return s; });
  for (const [x, y, z] of lampPts) lights.push({ pos: V(x, y, z + 4.2), col: new THREE.Color(1.0, 0.82, 0.55), r: 11, k: () => (window.__DAY?.n || 0) * 0.85 });
  for (const L of lights) window.__DAY?.addLight(L);
  const cOff = new THREE.Color(0x3a3a34), cOn = new THREE.Color(0xfff0c8), cBulbOff = new THREE.Color(0x5a4a30), cBulbOn = new THREE.Color(0xffc070);
  let t = 0;
  return { grp, trail, lampPts, bulbs, update(dt) { t += dt; const n = Math.min(1, (window.__DAY?.n ?? 0) * 1.4 + (window.__DAY?.dusk ?? 0) * 0.3);
    globeM.color.copy(cOff).lerp(cOn, n); bulbM.color.copy(cBulbOff).lerp(cBulbOn, n); for (const h of halos) h.material.opacity = n * 0.8;
    for (const f of flick) f.s.material.opacity = n * (f.steady ? f.base : f.base * (0.65 + 0.35 * Math.sin(t * 2.3 + f.ph) * Math.sin(t * 5.1 + f.ph * 2))); } };
}
