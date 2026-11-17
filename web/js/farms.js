// M8b: the open prairie inside the ring, autumn 2007 — shelterbelts, two farmyards, the university research farm (beef & forage
// unit + the west-bank plot sheds from OSM footprints), gravel range/township roads with green road signs, barbed-wire fences
// along the road allowances, round bales on the hay land. Surfaces (stubble, tillage, plots, gravel) are in the terrain shader.
// Data: data/east/farms.json from tools/build_farms.py.
import * as THREE from 'three';
import { Kit, mat, signTex, ctex, rng } from './kit3.js';
import { buildTrees, boxPlatform } from './world.js';

export function buildFarms({ scene, ground, T, col, treeCards, E }) {
  const F = E?.farms; if (!F) return null;
  const gz = (x, y) => ground.at(x, y), R = rng(1907), root = new THREE.Group(); root.name = 'farms';
  const K = new Kit({ col, ground, name: 'farms' });
  // ---- materials ----
  const sidingTex = ctex(128, 128, (g, w, h) => { g.fillStyle = '#d8d0bc'; g.fillRect(0, 0, w, h); for (let y = 0; y < h; y += 8) { g.fillStyle = 'rgba(60,50,40,0.28)'; g.fillRect(0, y + 7, w, 1); g.fillStyle = 'rgba(255,255,255,0.12)'; g.fillRect(0, y, w, 1); } for (let k = 0; k < 30; k++) { g.fillStyle = `rgba(70,60,40,${Math.random() * 0.08})`; g.fillRect(Math.random() * w, Math.random() * h, 2 + Math.random() * 20, 1 + Math.random() * 6); } });
  const barnTex = ctex(128, 128, (g, w, h) => { g.fillStyle = '#8a3022'; g.fillRect(0, 0, w, h); for (let i = 0; i < 16; i++) { g.fillStyle = `rgba(${110 + Math.random() * 40 | 0},${36 + Math.random() * 16 | 0},${26 + Math.random() * 10 | 0},1)`; g.fillRect(i * 8, 0, 7, h); g.fillStyle = 'rgba(20,8,4,0.5)'; g.fillRect(i * 8 + 7, 0, 1, h); } for (let k = 0; k < 40; k++) { g.fillStyle = 'rgba(30,14,8,0.18)'; g.fillRect(Math.random() * w, Math.random() * h, 1 + Math.random() * 2, 10 + Math.random() * 50); } });
  const corrTex = ctex(128, 64, (g, w, h) => { for (let x = 0; x < w; x++) { const v = 150 + 55 * Math.sin(x / w * Math.PI * 2 * 16); g.fillStyle = `rgb(${v | 0},${v + 4 | 0},${v + 8 | 0})`; g.fillRect(x, 0, 1, h); } for (let k = 0; k < 30; k++) { g.fillStyle = `rgba(120,80,50,${Math.random() * 0.2})`; g.fillRect(Math.random() * w, Math.random() * h, 2 + Math.random() * 8, 2 + Math.random() * 16); } });
  const siding = mat({ map: sidingTex }), sidingB = mat({ map: sidingTex, tint: 0xb8c4cc }), barn = mat({ map: barnTex }), barnW = mat({ map: sidingTex, tint: 0xf0ece4 });
  const corr = mat({ map: corrTex }), corrD = mat({ map: corrTex, tint: 0x9a9890 }), roofDk = mat({ map: T.roofs || T.steel, tint: 0x4a4440 }), roofG = mat({ map: T.steel, tint: 0x6a7068 });
  const wood = mat({ map: T.board, tint: 0x6a5a48 }), post = mat({ map: T.board, tint: 0x5a4a38 }), wire = mat(0x3a3a38), white = mat(0xe8e6e0), dark = mat(0x22252a), steel = mat({ map: T.steel, tint: 0x8a8e90 });
  const glass = mat(0x2a3238), green = mat(0x1e6a3a), baleM = mat({ map: T.board, tint: 0xb8a070 }), truckM = mat(0x6a2a22), trM = mat(0x2a6a3a);
  // ---- shelterbelts (shared instanced tree cards) ----
  if (F.trees.length) try { root.add(buildTrees({ trees: F.trees.map(([x, y, sp, s, r]) => [x, y, gz(x, y), sp, s, r]) }, T, col, () => true, null, treeCards)); } catch (e) { console.warn('farm trees', e); }
  // ---- building helpers in a local frame (centre, heading a = long axis) ----
  const gable = (x, y, z, L, Wd, rise, m, a, over = 0.4, em = siding) => { for (const sd of [-1, 1]) { const sl = Math.hypot(Wd / 2 + over, rise), g = new THREE.BoxGeometry(L + over * 2, 0.18, sl); g.rotateX(sd * Math.atan2(rise, Wd / 2 + over)); g.translate(0, rise / 2, sd * (Wd / 4 + over / 2)); g.rotateY(a); g.translate(x, z, -y); K.geo(g, m); }
    for (const e of [-1, 1]) { const sh = new THREE.Shape(); sh.moveTo(-Wd / 2, 0); sh.lineTo(Wd / 2, 0); sh.lineTo(0, rise); sh.closePath(); const g = new THREE.ShapeGeometry(sh); if (e < 0) g.rotateY(Math.PI); g.rotateY(Math.PI / 2); g.translate(e * L / 2, 0, 0); g.rotateY(a); g.translate(x, z, -y); const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) / 2, uv.getY(i) / 2); K.geo(g, em); } };
  const house = (x, y, a, m) => { const z = gz(x, y) - 0.2; K.box(x, y, z, 14, 9, 3.2, m, { a, c: true }); gable(x, y, z + 3.2, 14, 9, 2.2, roofDk, a, 0.4, m);
    const ux = Math.cos(a), uy = Math.sin(a), nx = -uy, ny = ux; for (const u of [-4.5, 0.5, 4.5]) K.box(x + ux * u + nx * 4.52, y + uy * u + ny * 4.52, z + 1.2, 1.6, 0.06, 1.2, glass, { a });
    K.box(x + ux * -2 + nx * 4.52, y + uy * -2 + ny * 4.52, z + 0.2, 1.0, 0.06, 2.1, wood, { a }); K.box(x + ux * 5 - nx * 0, y + uy * 5, z + 3.2, 0.8, 0.8, 3.6, mat({ map: T.concrete, tint: 0x8a6a5a }), { a }); };
  const gambrel = (x, y, a, L, Wd, m) => { const z = gz(x, y) - 0.2, h = 4.2; K.box(x, y, z, L, Wd, h, m, { a, c: true });
    const pts = [[-Wd / 2 - 0.3, 0], [-Wd / 2 + 1.6, 3.4], [0, 5.6], [Wd / 2 - 1.6, 3.4], [Wd / 2 + 0.3, 0]];
    for (let i = 0; i < 4; i++) { const [p0, p1] = [pts[i], pts[i + 1]], len = Math.hypot(p1[0] - p0[0], p1[1] - p0[1]), g = new THREE.BoxGeometry(L + 0.6, 0.2, len); g.rotateX(-Math.atan2(p1[1] - p0[1], p1[0] - p0[0])); g.translate(0, z + h + (p0[1] + p1[1]) / 2, (p0[0] + p1[0]) / 2); g.rotateY(a); g.translate(x, 0, -y); K.geo(g, roofG); }
    for (const e of [-1, 1]) { const sh = new THREE.Shape(); sh.moveTo(pts[0][0] + 0.3, 0); for (const p of pts.slice(1, 4)) sh.lineTo(p[0], p[1]); sh.lineTo(pts[4][0] - 0.3, 0); sh.closePath(); const g = new THREE.ShapeGeometry(sh); g.rotateY(e > 0 ? Math.PI / 2 : -Math.PI / 2); g.translate(e * L / 2, z + h, 0); g.rotateY(a); g.translate(x, 0, -y); const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) / 2, uv.getY(i) / 2); K.geo(g, m); }
    const ux = Math.cos(a), uy = Math.sin(a); K.box(x + ux * (L / 2 + 0.05), y + uy * (L / 2 + 0.05), z, 0.1, 4.6, 3.8, white, { a }); K.box(x + ux * (L / 2 + 0.08), y + uy * (L / 2 + 0.08), z + 0.2, 0.1, 4.0, 3.4, m, { a }); };
  const quonset = (x, y, a, L, r, m) => { const z = gz(x, y) - 0.3, g = new THREE.CylinderGeometry(r, r, L, 18, 1, true, 0, Math.PI); g.rotateZ(Math.PI / 2); g.rotateY(a); g.translate(x, z, -y);
    const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * r * 1.5, uv.getY(i) * L / 4); K.geo(g, m);
    for (const e of [-1, 1]) { const d = new THREE.CircleGeometry(r, 18, 0, Math.PI); if (e < 0) d.rotateY(Math.PI); d.rotateY(Math.PI / 2); d.translate(e * L / 2, 0, 0); d.rotateY(a); d.translate(x, z, -y); K.geo(d, corrD); }
    const ux = Math.cos(a), uy = Math.sin(a); K.box(x + ux * (L / 2 + 0.06), y + uy * (L / 2 + 0.06), z + 0.3, 0.08, r * 0.9, r * 0.75, dark, { a });
    col.addBox(x, y, L, r * 1.7, a, { zTop: z + r, kind: 'wall' }); };
  const bin = (x, y, r, h) => { const z = gz(x, y) - 0.1; K.cyl(x, y, z, r, h, corr, { c: true, seg: 14 }); K.cyl(x, y, z + h, r + 0.15, r * 0.55, steel, { r2: 0.35, seg: 14 }); K.cyl(x, y, z - 0.1, r + 0.3, 0.35, mat({ map: T.concrete, tint: 0xa8a49c }), { seg: 14, top: true });
    for (let k = 0; k < 7; k++) K.box(x + r + 0.12, y, z + 0.4 + k * h / 7, 0.06, 0.5, 0.05, steel); };
  const shed = (x, y, a, L, Wd, m) => { const z = gz(x, y) - 0.2, h = Math.min(6, 3.5 + Wd * 0.08); K.box(x, y, z, L, Wd, h, m, { a, c: true }); gable(x, y, z + h, L, Wd, Wd * 0.12, roofG, a, 0.3, m); const ux = Math.cos(a), uy = Math.sin(a), nx = -uy, ny = ux; K.box(x + nx * (Wd / 2 + 0.05), y + ny * (Wd / 2 + 0.05), z, Math.min(L * 0.4, 6), 0.08, Math.min(h - 0.6, 4.5), dark, { a }); };
  const truck = (x, y, a) => { const z = gz(x, y); K.box(x, y, z + 0.45, 5.4, 2.0, 0.8, truckM, { a, c: true }); const ux = Math.cos(a), uy = Math.sin(a); K.box(x + ux * 0.6, y + uy * 0.6, z + 1.25, 2.1, 1.9, 0.75, truckM, { a }); K.box(x + ux * 0.6, y + uy * 0.6, z + 1.3, 2.15, 1.95, 0.5, glass, { a });
    for (const [u, v] of [[-1.7, -1], [-1.7, 1], [1.7, -1], [1.7, 1]]) K.cyl(x + ux * u - uy * v, y + uy * u + ux * v, z + 0.27, 0.4, 0.26, dark, { rx: Math.PI / 2, a: a }); };
  const fsign = (x, y, a, lines, w = 3.2, h = 1.1, bg = '#1e5a34', fg = '#f4f2ea', z0 = 1.3) => { const z = gz(x, y), t = signTex(512, Math.round(512 * h / w), bg, lines.map((t2, i) => ({ t: t2, size: i ? 44 : 64, color: fg, y: (i + 0.5) / lines.length * Math.round(512 * h / w) })), { border: fg, bw: 5, grime: 0.3 });
    for (const sd of [-0.42, 0.42]) K.cyl(x + Math.cos(a) * w * sd, y + Math.sin(a) * w * sd, z, 0.06, z0 + h, post, { seg: 5 });
    K.plane(x, y, z + z0 + h / 2, w, h, mat({ map: t }), a); K.plane(x, y, z + z0 + h / 2, w, h, mat({ map: t }), a + Math.PI); };
  // ---- farmyards ----
  for (const Y of F.yards) { const [cx, cy] = Y.c, [rx, ry] = Y.r, px = -ry, py = rx, a = Math.atan2(py, px), at = (u, v) => [cx + px * u + rx * v, cy + py * u + ry * v];
    if (Y.k === 'farm') {
      const hm = R() < 0.5 ? siding : sidingB; house(...at(-20, 14), a, hm); gambrel(...at(18, -18), a + Math.PI / 2, 22, 13, barn); quonset(...at(-22, -20), a + Math.PI / 2, 24, 7, corr);
      for (let k = 0; k < 5; k++) bin(...at(4 + k * 7.6, 18), k < 3 ? 3.0 : 3.6, k < 3 ? 5.0 : 6.4);
      shed(...at(-2, -30), a, 22, 12, corrD); truck(...at(-8, 6), a + 0.4);
      { const [lx, ly] = at(-6, 4), z = gz(lx, ly); K.cyl(lx, ly, z, 0.12, 9, post, { c: true, seg: 6 }); K.box(lx, ly, z + 8.8, 1.2, 0.3, 0.25, steel, { a }); }
      { const [tx, ty] = at(10, 4), z = gz(tx, ty); K.cyl(tx, ty, z - 0.6, 0.75, 3.2, white, { rz: Math.PI / 2, a: a, seg: 10 }); K.box(tx, ty, z, 2.4, 0.5, 0.5, mat({ map: T.concrete }), { a }); }
      const [mx, my] = at(0, 138), z = gz(mx, my); K.cyl(mx + px * 3, my + py * 3, z, 0.06, 1.1, post); K.box(mx + px * 3, my + py * 3, z + 1.1, 0.5, 0.25, 0.25, steel, { a: a + Math.PI / 2 });
      fsign(mx - px * 6 - rx * 2, my - py * 6 - ry * 2, Math.atan2(-ry, -rx) + Math.PI / 2, [Y.n + ' FARMS', 'EST. ' + (1938 + Math.floor(R() * 30))], 3.0, 1.0, '#f0ece0', '#5a2a1e');
    } else {
      gambrel(...at(-24, -10), a, 30, 14, barnW); shed(...at(20, -16), a, 34, 16, barnW); quonset(...at(-8, -32), a, 28, 8, corr); quonset(...at(26, 12), a + Math.PI / 2, 20, 6, corr);
      for (let k = 0; k < 3; k++) bin(...at(-4 + k * 8, 18), 3.2, 6.0);
      // corral: wooden panels round a 30 x 20 pen
      { const [ox, oy] = at(-26, 22); for (const [u0, v0, u1, v1] of [[-15, -10, 15, -10], [15, -10, 15, 10], [15, 10, -15, 10], [-15, 10, -15, -10]]) { const p0 = [ox + px * u0 + rx * v0, oy + py * u0 + ry * v0], p1 = [ox + px * u1 + rx * v1, oy + py * u1 + ry * v1], L = Math.hypot(p1[0] - p0[0], p1[1] - p0[1]), aa = Math.atan2(p1[1] - p0[1], p1[0] - p0[0]);
        for (let s = 0; s <= L; s += 2.5) { const x = p0[0] + (p1[0] - p0[0]) * s / L, y = p0[1] + (p1[1] - p0[1]) * s / L; K.cyl(x, y, gz(x, y) - 0.2, 0.09, 1.7, post, { seg: 5 }); }
        for (const h of [0.5, 0.95, 1.4]) { const xm = (p0[0] + p1[0]) / 2, ym = (p0[1] + p1[1]) / 2; K.box(xm, ym, gz(xm, ym) + h, L, 0.06, 0.16, wood, { a: aa, c: h === 0.95, kind: 'wall' }); } } }
      const [mx, my] = at(0, 136); fsign(mx - px * 8, my - py * 8, Math.atan2(-ry, -rx) + Math.PI / 2, ['UNIVERSITY RESEARCH FARM', Y.n, 'AUTHORIZED VEHICLES ONLY'], 4.6, 1.6, '#f4f2ea', '#1e4a2e', 0.8);
      truck(...at(4, 2), a - 0.3); }
  }
  // ---- research sheds from the OSM footprints (west bank) ----
  for (const b of F.blds) { const [x, y] = b.c, ns = b.h > b.w, L = ns ? b.h : b.w, Wd = ns ? b.w : b.h, a = ns ? Math.PI / 2 : 0;
    if (b.k === 'quonset') quonset(x, y, a, L, Math.min(Wd / 2, 8), corr); else if (b.k === 'barn') gambrel(x, y, a, L, Math.min(Wd, 14), R() < 0.5 ? barnW : barn); else shed(x, y, a, L, Wd, R() < 0.6 ? barnW : corrD); }
  // ---- gravel roads: road-name signs at both ends, barbed wire along the allowance ----
  const pts = [], wires = [];
  for (const r of F.roads) { const [p, q] = r.pts, L = Math.hypot(q[0] - p[0], q[1] - p[1]), ux = (q[0] - p[0]) / L, uy = (q[1] - p[1]) / L, nx = -uy, ny = ux;
    for (const [e, sx, sy] of [[0, p[0] + ux * 14, p[1] + uy * 14], [1, q[0] - ux * 14, q[1] - uy * 14]]) { const x = sx + nx * 7, y = sy + ny * 7, z = gz(x, y); K.cyl(x, y, z, 0.05, 2.6, steel, { seg: 5 });
      const t = signTex(512, 128, '#1e6a3a', [{ t: r.n, size: 66, color: '#f4f4ee', y: 66 }], { border: '#f4f4ee', bw: 4, grime: 0.2 }); const ang = Math.atan2(uy, ux); K.plane(x, y, z + 2.4, 1.6, 0.4, mat({ map: t }), ang + Math.PI / 2); K.plane(x, y, z + 2.4, 1.6, 0.4, mat({ map: t }), ang - Math.PI / 2); }
    for (const sd of [-1, 1]) { let run = [];
      const flush = () => { if (run.length > 1) wires.push(run); run = []; };
      for (let s = 20; s < L - 20; s += 6) { const x = p[0] + ux * s + nx * sd * 13, y = p[1] + uy * s + ny * sd * 13, rd = ground.railDist?.(x, y) ?? 1e9;
        if (rd < 16 || gz(x, y) < 1.0) { flush(); continue; } const z = gz(x, y); pts.push([x, y, z]); run.push([x, y, z]); if (run.length > 24) { const l = run[run.length - 1]; flush(); run.push(l); } } flush(); } }
  { const g = new THREE.CylinderGeometry(0.06, 0.07, 1.4, 5).translate(0, 0.6, 0), im = new THREE.InstancedMesh(g, post, pts.length), m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), one = new THREE.Vector3(1, 1, 1);
    pts.forEach(([x, y, z], i) => { m4.compose(new THREE.Vector3(x, z - 0.05, -y), q.setFromAxisAngle(new THREE.Vector3(0, 0, 1), (R() - 0.5) * 0.12), one); im.setMatrixAt(i, m4); }); im.frustumCulled = false; root.add(im); }
  for (const run of wires) for (let i = 0; i < run.length - 1; i++) for (const h of [0.55, 0.95, 1.3]) K.beam([run[i][0], run[i][1], run[i][2] + h], [run[i + 1][0], run[i + 1][1], run[i + 1][2] + h - 0.03], 0.02, wire);
  // ---- round bales (lying, walk-on tops) ----
  for (const [x, y, deg] of F.bales) { const a = deg * Math.PI / 180, z = gz(x, y) - 0.05; K.cyl(x, y, z + 0.05, 0.8, 1.5, baleM, { rz: Math.PI / 2, a: a + Math.PI / 2, seg: 10 });
    col.addBox(x, y, 1.5, 1.6, a, { zTop: z + 1.55, kind: 'wall' }); col.addPlatform(boxPlatform(x, y, 1.5, 1.4, a, z + 1.6)); }
  K.build(root); scene.add(root);
  console.log('farms: trees', F.trees.length, 'yards', F.yards.length, 'sheds', F.blds.length, 'fence posts', pts.length, 'bales', F.bales.length);
  return { root };
}
