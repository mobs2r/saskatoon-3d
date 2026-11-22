// M12d power poles + sagging lines (2009 refs: back-lane wooden poles, Clarence Ave / 8th St E runs). data/east/poles.json from
// tools/m12_poles.py (off car lanes, out of buildings and ramp corridors). Instanced poles + line wires grouped in 400 m cells,
// cells beyond 650 m hidden. Poles have visible round colliders only.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { psxMaterial } from './psx.js';
export async function buildPoles({ scene, ground, T, col }) {
  const D = await fetch('data/east/poles.json?v=' + (window.__BUILD || '')).then(r => r.json()).catch(() => null); if (!D?.p?.length) return null;
  const grp = new THREE.Group(); grp.name = 'poles'; scene.add(grp); const C = 400, cells = new Map(), ck = (x, y) => Math.floor(x / C) + ',' + Math.floor(y / C);
  const HP = 9.2, poleG = mergeGeometries([new THREE.CylinderGeometry(0.11, 0.15, HP, 6).translate(0, HP / 2, 0), new THREE.BoxGeometry(0.12, 0.12, 2.0).translate(0, HP - 0.7, 0),
    ...[-0.85, 0, 0.85].map(z => new THREE.CylinderGeometry(0.04, 0.05, 0.18, 5).translate(0, HP - 0.55, z)), new THREE.CylinderGeometry(0.28, 0.28, 0.8, 7).translate(0.32, HP - 1.9, 0)]);   // + a transformer can
  const pm = psxMaterial({ map: T.bark || T.board, tint: 0x6a5a48 }), wm = new THREE.LineBasicMaterial({ color: 0x141414 });
  const cell = (x, y) => { const k = ck(x, y); let c = cells.get(k); if (!c) cells.set(k, c = { x: (Math.floor(x / C) + 0.5) * C, y: (Math.floor(y / C) + 0.5) * C, poles: [], wires: [] }); return c; };
  const Z = D.p.map(([x, y]) => ground.at(x, y));
  D.p.forEach(([x, y, a], i) => { cell(x, y).poles.push(i); col.addCircle(x, y, 0.16, { zTop: Z[i] + HP, kind: 'pole' }); });
  const att = (i, s) => { const [x, y, a] = D.p[i], r = a * Math.PI / 180, nx = -Math.sin(r), ny = Math.cos(r); return [x + nx * s, y + ny * s, Z[i] + HP - 0.5]; };
  for (const [i, j] of D.s) { const [x, y] = D.p[i]; const c = cell(x, y);
    for (const s of [-0.85, 0.85]) { const A = att(i, s), B0 = att(j, s), B1 = att(j, -s), B = Math.hypot(B0[0] - A[0], B0[1] - A[1]) <= Math.hypot(B1[0] - A[0], B1[1] - A[1]) ? B0 : B1, L = Math.hypot(B[0] - A[0], B[1] - A[1]), sag = 0.012 * L + 0.2;
      let prev = null; for (let k = 0; k <= 6; k++) { const t = k / 6, p = [A[0] + (B[0] - A[0]) * t, A[2] + (B[2] - A[2]) * t - sag * 4 * t * (1 - t), -(A[1] + (B[1] - A[1]) * t)]; if (prev) c.wires.push(...prev, ...p); prev = p; } } }
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), sc = new THREE.Vector3(1, 1, 1), p = new THREE.Vector3(), list = [];
  for (const c of cells.values()) { const g = new THREE.Group(); const im = new THREE.InstancedMesh(poleG, pm, c.poles.length); c.poles.forEach((i, k) => { const [x, y, a] = D.p[i]; e.set(0, a * Math.PI / 180, 0); q.setFromEuler(e); p.set(x, Z[i], -y); m4.compose(p, q, sc); im.setMatrixAt(k, m4); }); im.frustumCulled = false; g.add(im);
    if (c.wires.length) { const lg = new THREE.BufferGeometry(); lg.setAttribute('position', new THREE.Float32BufferAttribute(c.wires, 3)); const ls = new THREE.LineSegments(lg, wm); ls.frustumCulled = false; g.add(ls); }
    grp.add(g); list.push({ g, x: c.x, y: c.y }); }
  let tt = 0; window.__TICKS?.push((dt) => { if ((tt -= dt) > 0) return; tt = 0.5; const P = window.__player?.p; if (!P) return; const inside = !!window.__INT?.inside; for (const c of list) c.g.visible = !inside && Math.hypot(c.x - P.x, c.y - P.y) < 650 + C * 0.71; });
  console.log('poles:', D.p.length, 'spans', D.s.length, 'cells', list.length); return { grp };
}
