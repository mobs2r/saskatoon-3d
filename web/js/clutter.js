// PS2-density street clutter generated from OSM: back-lane wooden power poles with crossarms + sagging lines, black/blue
// garbage carts in the lanes, fire hydrants and green street-name blades (Questrial) + stop signs at named intersections.
// Instanced / merged so it stays cheap; every piece is fog-aware psxMaterial and seated on the terrain.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { V } from './world.js';
import { psxMaterial } from './psx.js';
import { uvBox } from './uvbox.js';

export function buildClutter({ scene, S, ground, col, T = {}, skip = () => false }) {
  const grp = new THREE.Group(); grp.name = 'clutter';
  const [bx0, by0, bx1, by1] = S.play.bounds, inPlay = (x, y) => x > bx0 + 5 && x < bx1 - 5 && y > by0 + 5 && y < by1 - 5;
  const roadNear = (() => { const cell = 10, grid = new Map(); for (const r of S.roads) { if (/footway|path|steps|cycleway|rail/.test(r.k)) continue; for (let i = 0; i < r.pts.length - 1; i++) { const a = r.pts[i], b = r.pts[i + 1], n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 4); for (let k = 0; k <= n; k++) { const x = a[0] + (b[0] - a[0]) * k / n, y = a[1] + (b[1] - a[1]) * k / n, key = Math.floor(x / cell) + ',' + Math.floor(y / cell); (grid.get(key) || grid.set(key, []).get(key)).push([x, y, (r.w || 6) / 2]); } } }
    return (x, y, pad = 0.6) => { const ci = Math.floor(x / cell), cj = Math.floor(y / cell); for (let i = ci - 1; i <= ci + 1; i++) for (let j = cj - 1; j <= cj + 1; j++) for (const [px, py, hw] of grid.get(i + ',' + j) || []) if (Math.hypot(x - px, y - py) < hw + pad) return true; return false; }; })();
  const inst = (geo, mat, list) => { if (!list.length) return; const m = new THREE.InstancedMesh(geo, mat, list.length), o = new THREE.Object3D(); list.forEach((t, i) => { o.position.copy(V(t[0], t[1], t[2])); o.rotation.set(0, t[3] || 0, 0); o.scale.setScalar(t[4] || 1); o.updateMatrix(); m.setMatrixAt(i, o.matrix); }); m.frustumCulled = false; grp.add(m); return m; };
  const wood = psxMaterial({ tint: 0x6a5440, map: T.bark }), steel = psxMaterial({ tint: 0x8a8e90, map: T.steel }), dark = psxMaterial({ tint: 0x26282a });

  // ---------- back-lane power poles + lines ----------
  const poles = [], arms = [], wires = [];
  for (const r of S.roads) { if (r.k !== 'alley') continue; let acc = 16, prev = null;
    for (let i = 0; i < r.pts.length - 1; i++) { const a = r.pts[i], b = r.pts[i + 1], L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (L < 0.1) continue; const ux = (b[0] - a[0]) / L, uy = (b[1] - a[1]) / L;
      for (let s = 0; s < L; s += 1) { if ((acc += 1) < 34) continue; const x = a[0] + ux * s - uy * 2.9, y = a[1] + uy * s + ux * 2.9; if (!inPlay(x, y) || skip(x, y)) continue; acc = 0;
        const z = ground.at(x, y), ang = Math.atan2(uy, ux), top = z + 9.2; poles.push([x, y, z, 0]); arms.push([x, y, top - 0.4, ang + Math.PI / 2]); col.addCircle(x, y, 0.2, { kind: 'pole' });
        if (prev && Math.hypot(prev[0] - x, prev[1] - y) < 50) for (const o of [-0.9, 0, 0.9]) wires.push([prev[0] - Math.sin(prev[3]) * 0 + (-uy) * o, prev[1] + ux * o, prev[2], x + (-uy) * o, y + ux * o, top - 0.3]);
        prev = [x, y, top - 0.3, ang]; } } }
  inst(new THREE.CylinderGeometry(0.12, 0.16, 9.4, 7).translate(0, 4.7, 0), wood, poles);
  inst(mergeGeometries([uvBox(2.2, 0.12, 0.12, 1), ...[-0.9, 0, 0.9].map(o => new THREE.CylinderGeometry(0.04, 0.05, 0.18, 5).translate(o, 0.14, 0))]), wood, arms);
  if (wires.length) { const pos = [], idx = []; let v = 0;   // thin vertical ribbons with catenary sag (fog-aware, unlike GL lines)
    for (const [x0, y0, z0, x1, y1, z1] of wires) { const n = 6, L = Math.hypot(x1 - x0, y1 - y0), sag = L * 0.025;
      for (let k = 0; k <= n; k++) { const u = k / n, x = x0 + (x1 - x0) * u, y = y0 + (y1 - y0) * u, z = z0 + (z1 - z0) * u - sag * 4 * u * (1 - u); const P = V(x, y, z); pos.push(P.x, P.y, P.z, P.x, P.y - 0.035, P.z); if (k) idx.push(v - 2, v - 1, v, v - 1, v + 1, v); v += 2; } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
    const m = new THREE.Mesh(g, psxMaterial({ tint: 0x1c1c1c })); m.material.side = THREE.DoubleSide; m.frustumCulled = false; grp.add(m); }

  // ---------- garbage carts (black) + recycling carts (blue) in the lanes ----------
  const blk = [], blu = [];
  for (const r of S.roads) { if (r.k !== 'alley') continue; let acc = 6;
    for (let i = 0; i < r.pts.length - 1; i++) { const a = r.pts[i], b = r.pts[i + 1], L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (L < 0.1) continue; const ux = (b[0] - a[0]) / L, uy = (b[1] - a[1]) / L;
      for (let s = 0; s < L; s += 1) { if ((acc += 1) < 21) continue; acc = Math.floor(Math.random() * 6); const side = Math.random() < 0.5 ? -1 : 1, x = a[0] + ux * s - uy * 3.4 * side, y = a[1] + uy * s + ux * 3.4 * side; if (!inPlay(x, y) || skip(x, y)) continue;
        const ang = Math.atan2(uy, ux) + (Math.random() - 0.5) * 0.5; blk.push([x, y, ground.at(x, y), ang]); col.addBox(x, y, 0.65, 0.7, ang, { zTop: ground.at(x, y) + 1.05, kind: 'bin' });
        if (Math.random() < 0.6) { const x2 = x + ux * 0.8, y2 = y + uy * 0.8; blu.push([x2, y2, ground.at(x2, y2), ang + 0.2]); } } } }
  const cart = mergeGeometries([uvBox(0.6, 0.68, 0.95, 1).translate(0, 0.5, 0), uvBox(0.66, 0.74, 0.07, 1).translate(0, 1.0, 0), new THREE.CylinderGeometry(0.1, 0.1, 0.06, 8).rotateZ(Math.PI / 2).translate(0.24, 0.1, 0.36), new THREE.CylinderGeometry(0.1, 0.1, 0.06, 8).rotateZ(Math.PI / 2).translate(-0.24, 0.1, 0.36)]);
  inst(cart, psxMaterial({ tint: 0x2a2c2e, map: T.steel }), blk); inst(cart, psxMaterial({ tint: 0x2a58a8, map: T.steel }), blu);

  // ---------- intersections of named streets: street-name blades, stop signs, hydrants ----------
  const nodes = new Map(); for (const r of S.roads) { if (!r.n || !/residential|tertiary|secondary|unclassified|primary/.test(r.k)) continue; for (const p of r.pts) { const key = Math.round(p[0] * 2) + ',' + Math.round(p[1] * 2); const e = nodes.get(key) || nodes.set(key, { x: p[0], y: p[1], names: new Map() }).get(key); e.names.set(r.n, r); } }
  const bladeTex = new Map(), blade = (name) => { if (bladeTex.has(name)) return bladeTex.get(name); const c = document.createElement('canvas'); c.width = 256; c.height = 40; const g = c.getContext('2d'); g.fillStyle = '#1d6a3a'; g.fillRect(0, 0, 256, 40); g.strokeStyle = '#eef'; g.lineWidth = 2; g.strokeRect(3, 3, 250, 34);
    let t = name.replace(/ Street/, ' St').replace(/ Avenue/, ' Ave').replace(/ Crescent/, ' Cres').replace(/ Drive/, ' Dr').replace(/ East$/, ' E').replace(/ West$/, ' W').replace(/ South$/, ' S').toUpperCase(); let fs = 24; g.font = `bold ${fs}px Questrial`; while (g.measureText(t).width > 236 && fs > 12) g.font = `bold ${--fs}px Questrial`;
    g.fillStyle = '#f4f6f4'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(t, 128, 21); const tx = new THREE.CanvasTexture(c); tx.colorSpace = THREE.SRGBColorSpace; tx.anisotropy = 4; const m = new THREE.MeshBasicMaterial({ map: tx }); bladeTex.set(name, m); return m; };
  const stopM = (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'); g.fillStyle = '#fff'; g.beginPath(); for (let k = 0; k < 8; k++) { const a = Math.PI / 8 + k * Math.PI / 4; g.lineTo(32 + Math.cos(a) * 31, 32 + Math.sin(a) * 31); } g.fill(); g.fillStyle = '#c01c1c'; g.beginPath(); for (let k = 0; k < 8; k++) { const a = Math.PI / 8 + k * Math.PI / 4; g.lineTo(32 + Math.cos(a) * 28, 32 + Math.sin(a) * 28); } g.fill(); g.fillStyle = '#fff'; g.font = 'bold 19px Questrial'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('STOP', 32, 33); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return new THREE.MeshBasicMaterial({ map: t, transparent: true, alphaTest: 0.5, side: THREE.DoubleSide }); })();
  const postG = new THREE.CylinderGeometry(0.035, 0.035, 3.0, 6).translate(0, 1.5, 0), posts = [], hyd = [];
  let k = 0;
  for (const e of nodes.values()) { if (e.names.size < 2 || !inPlay(e.x, e.y) || skip(e.x, e.y)) continue; k++;
    const rs = [...e.names.values()], wmax = Math.max(...rs.map(r => r.w || 8)) / 2 + 2.2;
    // pick the free corner: try the four diagonals, keep the first that is off every carriageway
    let cx = null, cy = null; for (const [dx, dy] of [[1, 1], [-1, 1], [-1, -1], [1, -1]]) { const x = e.x + dx * wmax, y = e.y + dy * wmax; if (!roadNear(x, y, 0.8) && !skip(x, y)) { cx = x; cy = y; break; } }
    if (cx == null) continue; const z = ground.at(cx, cy); posts.push([cx, cy, z, 0]); col.addCircle(cx, cy, 0.08, { kind: 'pole' });
    rs.slice(0, 2).forEach((r, i) => { const p = r.pts, a = p[0], b = p[p.length - 1], ang = Math.atan2(b[1] - a[1], b[0] - a[0]); for (const flip of [0, Math.PI]) { const bl = new THREE.Mesh(new THREE.PlaneGeometry(1.15, 0.18), blade(r.n)); bl.position.copy(V(cx, cy, z + 2.85 + i * 0.2)); bl.rotation.y = ang + flip; bl.translateZ(0.012); grp.add(bl); } });
    if (rs.some(r => r.k === 'residential') && rs.some(r => r.k !== 'residential' || k % 3 === 0)) { const st = new THREE.Mesh(new THREE.PlaneGeometry(0.62, 0.62), stopM); const r0 = rs.find(r => r.k === 'residential'), p = r0.pts, ang = Math.atan2(p[p.length - 1][1] - p[0][1], p[p.length - 1][0] - p[0][0]); st.position.copy(V(cx, cy, z + 2.2)); st.rotation.y = ang + Math.PI / 2; grp.add(st); }
    if (k % 2 === 0) { for (const [dx, dy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { const x = e.x + dx * (wmax - 0.6), y = e.y + dy * (wmax - 0.6); if (!roadNear(x, y, 0.5) && !skip(x, y) && Math.hypot(x - cx, y - cy) > 2) { hyd.push([x, y, ground.at(x, y), Math.random() * 6]); col.addCircle(x, y, 0.2, { zTop: ground.at(x, y) + 0.8, kind: 'hydrant' }); break; } } }
  }
  inst(postG, steel, posts);
  const hydG = mergeGeometries([new THREE.CylinderGeometry(0.13, 0.15, 0.62, 8).translate(0, 0.31, 0), new THREE.SphereGeometry(0.135, 8, 4, 0, Math.PI * 2, 0, Math.PI / 2).translate(0, 0.62, 0), new THREE.CylinderGeometry(0.05, 0.05, 0.36, 6).rotateZ(Math.PI / 2).translate(0, 0.45, 0), new THREE.CylinderGeometry(0.2, 0.2, 0.06, 8).translate(0, 0.03, 0)]);
  inst(hydG, psxMaterial({ tint: 0xc02a1e }), hyd);
  scene.add(grp); return { grp, counts: { poles: poles.length, spans: wires.length / 3, carts: blk.length + blu.length, posts: posts.length, hydrants: hyd.length, names: bladeTex.size } };
}
