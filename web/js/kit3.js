// Small outdoor build kit for the M4 set pieces (south.js, expo.js, riverlanding.js, rail.js, bus.js): batched boxes / cylinders /
// planes per material (one merged mesh per material), with colliders and walkable tops in map metres (x east, y north, z up).
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { V, boxPlatform } from './world.js';
import { psxMaterial } from './psx.js';

export function ctex(w, h, draw, rep = true) { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; if (rep) t.wrapS = t.wrapT = THREE.RepeatWrapping; return t; }
// sign texture: lines [{t, size, color, font, y}] on a background
export function signTex(w, h, bg, lines, opt = {}) {
  return ctex(w, h, (g) => {
    if (bg) { g.fillStyle = bg; g.fillRect(0, 0, w, h); } else g.clearRect(0, 0, w, h);
    if (opt.border) { g.strokeStyle = opt.border; g.lineWidth = opt.bw || 6; g.strokeRect(3, 3, w - 6, h - 6); }
    opt.draw?.(g, w, h);
    for (const L of lines) { g.fillStyle = L.color || '#fff'; g.font = `${L.bold === false ? '' : 'bold '}${L.size || 40}px Questrial, sans-serif`; g.textAlign = L.align || 'center'; g.textBaseline = 'middle';
      if (L.glow) { g.shadowColor = L.glow; g.shadowBlur = L.blur || 18; } else g.shadowBlur = 0;
      g.fillText(L.t, L.x ?? w / 2, L.y ?? h / 2); }
    g.shadowBlur = 0;
    if (opt.grime !== false) for (let i = 0; i < (opt.grime || 120); i++) { g.fillStyle = `rgba(40,30,20,${Math.random() * 0.12})`; g.fillRect(Math.random() * w, Math.random() * h, 2 + Math.random() * 14, 1 + Math.random() * 5); }
  }, false);
}
export const mat = (o) => psxMaterial(typeof o === 'number' ? { tint: o } : o);
export const basic = (o) => new THREE.MeshBasicMaterial(typeof o === 'number' ? { color: o } : o);

// per-face world-scale uvs on a BoxGeometry (lx along x, h along y, ly along z)
function boxUV(geo, lx, h, ly, rep) {
  const uv = geo.attributes.uv, dims = [[ly, h], [ly, h], [lx, ly], [lx, ly], [lx, h], [lx, h]];
  for (let f = 0; f < 6; f++) for (let k = 0; k < 4; k++) { const i = f * 4 + k; uv.setXY(i, uv.getX(i) * dims[f][0] / rep, uv.getY(i) * dims[f][1] / rep); }
}
const clean = (g) => { const n = g.index ? g.toNonIndexed() : g; for (const k of Object.keys(n.attributes)) if (!['position', 'normal', 'uv'].includes(k)) n.deleteAttribute(k); if (!n.attributes.uv) n.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(n.attributes.position.count * 2), 2)); return n; };

export class Kit {
  constructor({ col, ground, name = 'kit' }) { this.col = col; this.ground = ground; this.lists = new Map(); this.grp = new THREE.Group(); this.grp.name = name; this.grinds = []; }
  push(m, g) { let a = this.lists.get(m); if (!a) this.lists.set(m, a = []); a.push(clean(g)); return g; }
  // box centred at map (x,y), bottom z0, lx along heading a (radians CCW from east), ly across, h tall
  box(x, y, z0, lx, ly, h, m, o = {}) {
    const g = new THREE.BoxGeometry(lx, h, ly); boxUV(g, lx, h, ly, o.rep || 2);
    if (o.rx) g.rotateX(o.rx); if (o.rz) g.rotateZ(o.rz);
    g.rotateY(o.a || 0); g.translate(x, z0 + h / 2, -y); this.push(m, g);
    if (o.c) this.col.addBox(x, y, lx, ly, o.a || 0, { zTop: z0 + h, zBot: o.zBot ?? z0 - 0.5, kind: o.kind || 'wall' });
    if (o.top) this.col.addPlatform(boxPlatform(x, y, lx, ly, o.a || 0, z0 + h));
    return g;
  }
  // a beam between two 3D map points (x,y,z), square section s
  beam(a, b, s, m) {
    const A = V(...a), B = V(...b), L = A.distanceTo(B); if (L < 1e-4) return;
    const g = new THREE.BoxGeometry(s, L, s); g.translate(0, L / 2, 0);
    const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), B.clone().sub(A).normalize());
    g.applyQuaternion(q); g.translate(A.x, A.y, A.z); this.push(m, g);
  }
  cyl(x, y, z0, r, h, m, o = {}) {
    const g = new THREE.CylinderGeometry(o.r2 ?? r, r, h, o.seg || 10, 1, !!o.open); if (o.rx) g.rotateX(o.rx); if (o.rz) g.rotateZ(o.rz); if (o.a) g.rotateY(o.a);
    g.translate(x, z0 + h / 2, -y); this.push(m, g);
    if (o.c) this.col.addCircle(x, y, Math.max(r, o.r2 ?? 0), { zTop: z0 + h, kind: o.kind || 'pole' });
    if (o.top) { const R = Math.max(r, o.r2 ?? r), top = z0 + h; this.col.addPlatform({ minx: x - R, maxx: x + R, miny: y - R, maxy: y + R, h: (px, py) => Math.hypot(px - x, py - y) < R ? top : null }); }
    return g;
  }
  // vertical sign/plane facing heading a (normal = a + 90°... i.e. readable from the side the normal points to)
  plane(x, y, z, w, h, m, a = 0) { const g = new THREE.PlaneGeometry(w, h); g.rotateY(a); g.translate(x, z, -y); this.push(m, g); return g; }
  geo(g, m) { this.push(m, g); return g; }
  // a wall run (thin box) from p to q with collider
  wall(p, q, z0, h, t, m, o = {}) { const L = Math.hypot(q[0] - p[0], q[1] - p[1]); if (L < 0.05) return; const a = Math.atan2(q[1] - p[1], q[0] - p[0]); this.box((p[0] + q[0]) / 2, (p[1] + q[1]) / 2, z0, L, t, h, m, { a, c: o.c !== false, rep: o.rep, top: o.top, kind: o.kind }); }
  build(scene) {
    for (const [m, gs] of this.lists) { if (!gs.length) continue; const g = mergeGeometries(gs, false); if (!g) continue; g.computeBoundingSphere(); const me = new THREE.Mesh(g, m); me.frustumCulled = false; this.grp.add(me); }
    this.lists.clear(); if (scene) scene.add(this.grp); for (const [k, p] of this.grinds) window.__addGrind?.(k, p); return this.grp;
  }
  grind(kind, pts) { this.grinds.push([kind, pts]); }   // pts [x,y,zAbs] → 'rail_abs' style
}
// flat-ish slab draped on terrain (grid, step s) — lots, aprons, promenades
export function drapeSlab(ground, poly, s, m, lift = 0.04, rep = 4) {
  let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; for (const [x, y] of poly) { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); }
  const inP = (x, y) => { let c = false; for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) { const [xi, yi] = poly[i], [xj, yj] = poly[j]; if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) c = !c; } return c; };
  const pos = [], uv = [];
  for (let x = x0; x < x1; x += s) for (let y = y0; y < y1; y += s) {
    const xa = x, xb = Math.min(x + s, x1), ya = y, yb = Math.min(y + s, y1); if (!inP((xa + xb) / 2, (ya + yb) / 2)) continue;
    const P = (px, py) => { const v = V(px, py, ground.at(px, py) + lift); pos.push(v.x, v.y, v.z); uv.push(px / rep, py / rep); };
    P(xa, ya); P(xb, ya); P(xb, yb); P(xa, ya); P(xb, yb); P(xa, yb);
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.computeVertexNormals();
  const me = new THREE.Mesh(g, m); me.frustumCulled = false; return me;
}
export const pip = (x, y, poly) => { let c = false; for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) { const [xi, yi] = poly[i], [xj, yj] = poly[j]; if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) c = !c; } return c; };
export const sstep = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
export function rng(seed = 7) { let s = seed; return () => (s = (s * 16807) % 2147483647) / 2147483647; }
