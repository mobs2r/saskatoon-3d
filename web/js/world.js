// Builds the 2007 Buena Vista scene from data/scene.json. 1 unit = 1 m. Local x=east, y=north -> three (x, h, -y).
import * as THREE from 'three';
import { drawAprons } from './roadfix.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { psxMaterial, terrainMaterial, riverMaterial, tex, PSX } from './psx.js';

export const V = (x, y, h) => new THREE.Vector3(x, h, -y);
function hash(n) { n = (n ^ 61) ^ (n >>> 16); n = n + (n << 3); n = n ^ (n >>> 4); n = Math.imul(n, 0x27d4eb2d); n = n ^ (n >>> 15); return (n >>> 0) / 4294967296; }

// ---------- simple geometry accumulator ----------
export class Geo {
  constructor(cell = false, color = false) { this.p = []; this.n = []; this.uv = []; this.c = cell ? [] : null; this.col = color ? [] : null; this.idx = []; }
  vert(v, n, u, w, cell = 0, col) { this.p.push(v.x, v.y, v.z); this.n.push(n.x, n.y, n.z); this.uv.push(u, w); if (this.c) this.c.push(cell); if (this.col) this.col.push(col.r, col.g, col.b); return this.p.length / 3 - 1; }
  tri(a, b, c) { this.idx.push(a, b, c); }
  quad(a, b, c, d, uvs, cell = 0, col) { // a,b,c,d CCW (front)
    const n = new THREE.Vector3().subVectors(b, a).cross(new THREE.Vector3().subVectors(d, a)).normalize();
    const i = this.vert(a, n, uvs[0], uvs[1], cell, col), j = this.vert(b, n, uvs[2], uvs[3], cell, col), k = this.vert(c, n, uvs[4], uvs[5], cell, col), l = this.vert(d, n, uvs[6], uvs[7], cell, col);
    this.tri(i, j, k); this.tri(i, k, l);
  }
  triangle(a, b, c, uvs, cell = 0, col) {
    const n = new THREE.Vector3().subVectors(b, a).cross(new THREE.Vector3().subVectors(c, a)).normalize();
    this.tri(this.vert(a, n, uvs[0], uvs[1], cell, col), this.vert(b, n, uvs[2], uvs[3], cell, col), this.vert(c, n, uvs[4], uvs[5], cell, col));
  }
  box(cx, cy, cz, sx, sy, sz, rotY = 0, col, uvScale = 1) { // centre (three coords), sizes, rotation about Y
    const h = [sx / 2, sy / 2, sz / 2], cs = Math.cos(rotY), sn = Math.sin(rotY);
    const P = (x, y, z) => new THREE.Vector3(cx + x * cs + z * sn, cy + y, cz - x * sn + z * cs);
    const c = [P(-h[0], -h[1], -h[2]), P(h[0], -h[1], -h[2]), P(h[0], h[1], -h[2]), P(-h[0], h[1], -h[2]), P(-h[0], -h[1], h[2]), P(h[0], -h[1], h[2]), P(h[0], h[1], h[2]), P(-h[0], h[1], h[2])];
    const fx = sx * uvScale, fy = sy * uvScale, fz = sz * uvScale;
    this.quad(c[4], c[5], c[6], c[7], [0, 0, fx, 0, fx, fy, 0, fy], 0, col); // +z
    this.quad(c[1], c[0], c[3], c[2], [0, 0, fx, 0, fx, fy, 0, fy], 0, col); // -z
    this.quad(c[5], c[1], c[2], c[6], [0, 0, fz, 0, fz, fy, 0, fy], 0, col); // +x
    this.quad(c[0], c[4], c[7], c[3], [0, 0, fz, 0, fz, fy, 0, fy], 0, col); // -x
    this.quad(c[7], c[6], c[2], c[3], [0, 0, fx, 0, fx, fz, 0, fz], 0, col); // top
    this.quad(c[0], c[1], c[5], c[4], [0, 0, fx, 0, fx, fz, 0, fz], 0, col); // bottom
  }
  beam(a, b, t, col) { // box between two three-space points, square section t
    const d = new THREE.Vector3().subVectors(b, a); const L = d.length(); if (L < 1e-3) return;
    const m = new THREE.Matrix4().lookAt(a, b, new THREE.Vector3(0, 1, 0).cross(d).lengthSq() < 1e-6 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 1, 0));
    const ax = new THREE.Vector3().setFromMatrixColumn(m, 0).multiplyScalar(t / 2), ay = new THREE.Vector3().setFromMatrixColumn(m, 1).multiplyScalar(t / 2);
    const P = (p, sx, sy) => p.clone().addScaledVector(ax, sx).addScaledVector(ay, sy);
    const q = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
    for (let i = 0; i < 4; i++) { const [x0, y0] = q[i], [x1, y1] = q[(i + 1) % 4]; this.quad(P(b, x0, y0), P(b, x1, y1), P(a, x1, y1), P(a, x0, y0), [0, 0, 1, 0, 1, L, 0, L], 0, col); }
  }
  build() {
    if (!this.idx.length) return null;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2));
    if (this.c) g.setAttribute('cell', new THREE.Float32BufferAttribute(this.c, 1));
    if (this.col) g.setAttribute('color', new THREE.Float32BufferAttribute(this.col, 3));
    g.setIndex(this.idx); g.computeBoundingSphere(); return g;
  }
}

// ---------- terrain sampler (exactly matches rendered 8 m mesh) ----------
export class Ground {
  constructor(meta, H) {
    const hm = meta.height; this.k = 1; this.step = hm.step; this.x0 = hm.x0; this.y0 = hm.y0; this.w = hm.w; this.h = hm.h; this.H = H;
  }
  at(x, y) {
    let fx = (x - this.x0) / this.step, fy = (y - this.y0) / this.step;
    fx = Math.min(Math.max(fx, 0), this.w - 1.001); fy = Math.min(Math.max(fy, 0), this.h - 1.001);
    const i = Math.floor(fx), j = Math.floor(fy), a = fx - i, b = fy - j, W = this.w, H = this.H;
    const h00 = H[j * W + i], h10 = H[j * W + i + 1], h01 = H[(j + 1) * W + i], h11 = H[(j + 1) * W + i + 1];
    return a >= b ? h00 + (h10 - h00) * a + (h11 - h10) * b : h00 + (h11 - h01) * a + (h01 - h00) * b;
  }
  // 2 m LiDAR mesh inside the fine box (play area), 8 m outside; the coarse ring sits 0.4 m lower so seams never show sky
  mesh(mat, fine, fineOnly = false) {
    const grp = new THREE.Group();
    const build = (i0, j0, i1, j1, s, drop, hole) => {
      const W = Math.floor((i1 - i0) / s) + 1, Hh = Math.floor((j1 - j0) / s) + 1, pos = new Float32Array(W * Hh * 3), nor = new Float32Array(W * Hh * 3);
      for (let j = 0; j < Hh; j++) for (let i = 0; i < W; i++) {
        const gi = i0 + i * s, gj = j0 + j * s, k = j * W + i, x = this.x0 + gi * this.step, y = this.y0 + gj * this.step, hh = this.H[gj * this.w + gi];
        pos[k * 3] = x; pos[k * 3 + 1] = hh - drop - (this.press ? this.press(x, y) : 0); pos[k * 3 + 2] = -y;
        const hl = this.H[gj * this.w + Math.max(gi - s, 0)], hr = this.H[gj * this.w + Math.min(gi + s, this.w - 1)], hd = this.H[Math.max(gj - s, 0) * this.w + gi], hu = this.H[Math.min(gj + s, this.h - 1) * this.w + gi];
        const n = new THREE.Vector3(hl - hr, 2 * this.step * s, -(hd - hu)).normalize(); nor[k * 3] = n.x; nor[k * 3 + 1] = n.y; nor[k * 3 + 2] = n.z;
      }
      const idx = [];
      for (let j = 0; j < Hh - 1; j++) for (let i = 0; i < W - 1; i++) {
        if (hole) { const gi = i0 + i * s, gj = j0 + j * s; if (gi >= hole[0] && gi + s <= hole[2] && gj >= hole[1] && gj + s <= hole[3]) continue; }
        const a = j * W + i, b = a + 1, c = a + W, d = c + 1; idx.push(a, b, d, a, d, c);
      }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
      g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(W * Hh * 2), 2)); g.setIndex(idx); g.computeBoundingSphere();
      const m = new THREE.Mesh(g, mat); m.frustumCulled = false; grp.add(m);
    };
    const C = 4;
    if (fine) {
      const fi0 = Math.max(0, Math.floor((fine[0] - this.x0) / this.step / C) * C), fj0 = Math.max(0, Math.floor((fine[1] - this.y0) / this.step / C) * C);
      const fi1 = Math.min(Math.floor((this.w - 1) / C) * C, Math.ceil((fine[2] - this.x0) / this.step / C) * C), fj1 = Math.min(Math.floor((this.h - 1) / C) * C, Math.ceil((fine[3] - this.y0) / this.step / C) * C);
      build(fi0, fj0, fi1, fj1, 1, 0, null);
      if (!fineOnly) build(0, 0, Math.floor((this.w - 1) / C) * C, Math.floor((this.h - 1) / C) * C, C, 0.4, [fi0, fj0, fi1, fj1]);
    } else build(0, 0, Math.floor((this.w - 1) / C) * C, Math.floor((this.h - 1) / C) * C, C, 0, null);
    return grp;
  }
}

// ---------- min-area rectangle ----------
function hull(pts) {
  const p = pts.slice().sort((a, b) => a[0] - b[0] || a[1] - b[1]); const cr = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const lo = [], up = [];
  for (const q of p) { while (lo.length >= 2 && cr(lo[lo.length - 2], lo[lo.length - 1], q) <= 0) lo.pop(); lo.push(q); }
  for (const q of p.slice().reverse()) { while (up.length >= 2 && cr(up[up.length - 2], up[up.length - 1], q) <= 0) up.pop(); up.push(q); }
  return lo.slice(0, -1).concat(up.slice(0, -1));
}
export function obb(ring) {
  const h = hull(ring); let best = null;
  for (let i = 0; i < h.length; i++) {
    const a = h[i], b = h[(i + 1) % h.length]; let ux = b[0] - a[0], uy = b[1] - a[1]; const L = Math.hypot(ux, uy); if (L < 1e-6) continue; ux /= L; uy /= L;
    let mnu = 1e9, mxu = -1e9, mnv = 1e9, mxv = -1e9;
    for (const q of h) { const u = q[0] * ux + q[1] * uy, v = -q[0] * uy + q[1] * ux; mnu = Math.min(mnu, u); mxu = Math.max(mxu, u); mnv = Math.min(mnv, v); mxv = Math.max(mxv, v); }
    const area = (mxu - mnu) * (mxv - mnv);
    if (!best || area < best.area) best = { area, ux, uy, cu: (mnu + mxu) / 2, cv: (mnv + mxv) / 2, hu: (mxu - mnu) / 2, hv: (mxv - mnv) / 2 };
  }
  if (!best) return null;
  if (best.hv > best.hu) { const { ux, uy } = best; best = { ...best, ux: -uy, uy: ux, cu: best.cv, cv: -best.cu, hu: best.hv, hv: best.hu }; }
  best.cx = best.cu * best.ux - best.cv * best.uy; best.cy = best.cu * best.uy + best.cv * best.ux; return best;
}

// ---------- buildings ----------
const HOUSE_CELLS = [0, 0, 1, 1, 2, 3, 4, 5, 6, 6, 7, 7, 8, 10, 11, 9];
export function buildBuildings(S, ground, T, colliders, playBox, skip = new Set()) {
  const walls = new Geo(true, true), roofs = new Geo(true, true), footprints = [];
  // 2007 Buena Vista / Nutana house stock: every house gets its own siding/stucco tint and shingle colour (no two neighbours alike),
  // multiplied over the facade atlas cell, so the same cell reads as a different house.
  const HPAL = [[1, 1, 1], [1, 0.96, 0.84], [0.93, 0.97, 0.88], [0.86, 0.92, 1], [1, 0.9, 0.82], [0.95, 0.9, 0.86], [0.84, 0.86, 0.8], [1, 0.94, 0.94], [0.9, 0.84, 0.76], [0.96, 0.98, 0.92], [0.8, 0.84, 0.9], [1, 0.98, 0.9], [0.88, 0.78, 0.7], [0.92, 0.92, 0.96]];
  const RPAL = [[1, 1, 1], [0.7, 0.66, 0.62], [0.55, 0.55, 0.58], [0.85, 0.7, 0.6], [0.62, 0.7, 0.62], [0.75, 0.55, 0.5], [0.9, 0.88, 0.84], [0.5, 0.5, 0.52]];
  const WHITE = new THREE.Color(1, 1, 1);
  for (const b of S.buildings) {
    let ring = b.f; if (ring.length < 3 || skip.has(b.id)) continue;
    let A = 0; for (let i = 0; i < ring.length; i++) { const p = ring[i], q = ring[(i + 1) % ring.length]; A += p[0] * q[1] - q[0] * p[1]; }
    if (A < 0) ring = ring.slice().reverse();
    let gmin = 1e9, gmax = -1e9; for (const p of ring) { const g = ground.at(p[0], p[1]); gmin = Math.min(gmin, g); gmax = Math.max(gmax, g); }
    const r = hash(b.id); const base = gmin - 0.5; let top = gmin + b.e + (b.k === 'house' ? 0.5 : 0);
    let cell, vs = 3.0; const hz = hash(b.id * 13 + 5), jt = 0.94 + hash(b.id * 31 + 1) * 0.08;
    const TO = S.tint?.[b.id] || (b.c != null ? [b.c, b.rc] : null);   // M10e: data-side colour (b.c wall, b.rc roof) for hand-checked buildings; per-building colour override (alley2013.js: the '715' beige garage, the green garage, the old grey house)
    const WC = TO ? new THREE.Color(TO[0]) : b.k === 'house' || b.k === 'garage' ? new THREE.Color(...HPAL[Math.floor(hz * HPAL.length)].map(v => Math.min(1, v * jt))) : WHITE;
    const RC = TO?.[1] != null ? new THREE.Color(TO[1]) : b.k === 'house' || b.k === 'garage' ? new THREE.Color(...RPAL[Math.floor(hash(b.id * 17 + 9) * RPAL.length)]) : WHITE;
    switch (b.k) {
      case 'house': cell = HOUSE_CELLS[Math.floor(r * HOUSE_CELLS.length)]; break;
      case 'garage': case 'shed': cell = [0, 1, 2, 3, 4, 5, 11][Math.floor(r * 7)]; vs = 14; break;
      case 'commercial': cell = b.e <= 5 ? 12 : [8, 9][Math.floor(r * 2)]; vs = b.e <= 5 ? 4.5 : 3.6; break;
      case 'office': cell = [13, 14, 13][Math.floor(r * 3)]; vs = 3.6; break;
      case 'apartments': cell = [8, 9, 6, 7, 13][Math.floor(r * 5)]; break;
      case 'school': case 'church': case 'landmark': cell = 8 + Math.floor(r * 2); vs = 4; break;
      default: cell = 7;
    }
    if (b.cl != null) { cell = b.cl; if (b.vs) vs = b.vs; }   // M10e: data-side facade cell (towers/parts/school that read as blank boxes)
    const bay = b.k === 'office' ? 3.2 : 3.4;
    // pitched roofs: if the footprint is (nearly) a rectangle, square the walls to its min-area rectangle so the roof caps them exactly;
    // irregular footprints keep their walls and get a flat roof with a parapet instead of a floating gable.
    let pitched = !(b.r === 'flat' || b.r === undefined), ob = null;
    if (pitched) { ob = obb(ring); const ra = ob ? Math.abs(A) / 2 / (4 * ob.hu * ob.hv) : 0; if (ob && ra > 0.72) { const P2 = (u, v) => [ob.cx + ob.ux * u - ob.uy * v, ob.cy + ob.uy * u + ob.ux * v]; ring = [P2(-ob.hu, -ob.hv), P2(ob.hu, -ob.hv), P2(ob.hu, ob.hv), P2(-ob.hu, ob.hv)]; } else pitched = false; }
    for (let i = 0; i < ring.length; i++) {
      const p = ring[i], q = ring[(i + 1) % ring.length], L = Math.hypot(q[0] - p[0], q[1] - p[1]); if (L < 0.2) continue;
      const u1 = Math.max(1, Math.round(L / bay)) * (L / bay > 0.6 ? 1 : 0.5);
      walls.quad(V(p[0], p[1], base), V(q[0], q[1], base), V(q[0], q[1], top), V(p[0], p[1], top), [0, (base - gmin) / vs, u1, (base - gmin) / vs, u1, (top - gmin) / vs, 0, (top - gmin) / vs], cell, WC);
    }
    const rc = b.k === 'landmark' ? 2 : (!pitched ? 3 : Math.floor(hash(b.id * 7 + 3) * 3));
    if (!pitched) {
      const contour = ring.map(p => new THREE.Vector2(p[0], p[1]));
      let tris; try { tris = THREE.ShapeUtils.triangulateShape(contour, []); } catch (e) { tris = []; }
      for (const t of tris) { const [a, c, d] = t.map(k => ring[k]); roofs.triangle(V(a[0], a[1], top), V(c[0], c[1], top), V(d[0], d[1], top), [a[0] / 6, a[1] / 6, c[0] / 6, c[1] / 6, d[0] / 6, d[1] / 6], rc, RC); }
      // M10e: b.dome = [radius, rise, copper tint] — a drum-topping dome (Holy Trinity's single copper dome); 8-sided like the real one
      if (b.dome) { const cx = ring.reduce((a, p) => a + p[0], 0) / ring.length, cy = ring.reduce((a, p) => a + p[1], 0) / ring.length, [dr, dh, dc] = b.dome, DC = new THREE.Color(dc ?? 0x5f8f7a), NS = 8, NR = 4;
        const DP = (i, j) => { const ph = (j / NR) * Math.PI / 2, th = (i / NS) * Math.PI * 2, rr = dr * Math.cos(ph) * (j === NR ? 0 : 1); return V(cx + Math.cos(th) * rr, cy + Math.sin(th) * rr, top + dh * Math.sin(ph)); };
        for (let j = 0; j < NR; j++) for (let i = 0; i < NS; i++) roofs.quad(DP(i, j), DP(i + 1, j), DP(i + 1, j + 1), DP(i, j + 1), [i / 2, j / 2, (i + 1) / 2, j / 2, (i + 1) / 2, (j + 1) / 2, i / 2, (j + 1) / 2], 3, DC);
        const cz = top + dh, q = (u, z) => V(cx + u, cy, cz + z), GC = new THREE.Color(0xc8a040);   // gilt cross on a stem (roof material is double-sided)
        roofs.quad(q(-0.12, 0), q(0.12, 0), q(0.12, 3.2), q(-0.12, 3.2), [0, 0, 1, 0, 1, 1, 0, 1], 3, GC); roofs.quad(q(-0.8, 2.1), q(0.8, 2.1), q(0.8, 2.35), q(-0.8, 2.35), [0, 0, 1, 0, 1, 1, 0, 1], 3, GC); }
    } else {
      const o = ob; if (o) {
        const ov = 0.4, L = o.hu + ov, Wd = o.hv + ov, rise = Math.tan(b.p * Math.PI / 180) * o.hv, R = top + rise;
        const P = (u, v, h) => V(o.cx + o.ux * u - o.uy * v, o.cy + o.uy * u + o.ux * v, h);
        const sl = Math.hypot(Wd, rise) / 4;
        if (b.r === 'hip' && L > Wd) {
          const rl = L - Wd;
          roofs.quad(P(-L, -Wd, top - 0.15), P(L, -Wd, top - 0.15), P(rl, 0, R), P(-rl, 0, R), [0, 0, 2 * L / 4, 0, (L + rl) / 4, sl, (L - rl) / 4, sl], r, RC);
          roofs.quad(P(L, Wd, top - 0.15), P(-L, Wd, top - 0.15), P(-rl, 0, R), P(rl, 0, R), [0, 0, 2 * L / 4, 0, (L + rl) / 4, sl, (L - rl) / 4, sl], r, RC);
          roofs.triangle(P(L, -Wd, top - 0.15), P(L, Wd, top - 0.15), P(rl, 0, R), [0, 0, 2 * Wd / 4, 0, Wd / 4, sl], r, RC);
          roofs.triangle(P(-L, Wd, top - 0.15), P(-L, -Wd, top - 0.15), P(-rl, 0, R), [0, 0, 2 * Wd / 4, 0, Wd / 4, sl], r, RC);
        } else {
          roofs.quad(P(-L, -Wd, top - 0.15), P(L, -Wd, top - 0.15), P(L, 0, R), P(-L, 0, R), [0, 0, 2 * L / 4, 0, 2 * L / 4, sl, 0, sl], r, RC);
          roofs.quad(P(L, Wd, top - 0.15), P(-L, Wd, top - 0.15), P(-L, 0, R), P(L, 0, R), [0, 0, 2 * L / 4, 0, 2 * L / 4, sl, 0, sl], r, RC);
          const gv = (top - gmin) / vs, rv = (R - gmin) / vs;
          walls.triangle(P(o.hu, -o.hv, top), P(o.hu, o.hv, top), P(o.hu, 0, R), [0, gv, 2 * o.hv / bay, gv, o.hv / bay, rv], cell, WC);
          walls.triangle(P(-o.hu, o.hv, top), P(-o.hu, -o.hv, top), P(-o.hu, 0, R), [0, gv, 2 * o.hv / bay, gv, o.hv / bay, rv], cell, WC);
        }
      }
    }
    if (!b.w && playBox(ring[0][0], ring[0][1])) {
      colliders.addRing(ring, true, { zTop: top, kind: 'building' }); footprints.push({ ring, top: top + 2 });
      const o2 = pitched ? ob : null;
      colliders.addPlatform(ringPlatform(ring, top, o2, b.r, b.p || 0));
    }
  }
  const out = new THREE.Group();
  const wm = psxMaterial({ map: T.facades, cell: true, atlas: [4, 4], frost: true, vertexColors: true, env: 0.8, grime: true });   // m62: glass reflections + base grime
  const rm = psxMaterial({ map: T.roofs, cell: true, atlas: [2, 2], snow: 0.45, side: THREE.DoubleSide, vertexColors: true });
  const wg = walls.build(), rg = roofs.build();
  out.add(new THREE.Mesh(wg, wm), new THREE.Mesh(rg, rm));
  out.children.forEach(m => m.frustumCulled = false);
  return { group: out, footprints };
}

// ---------- roads (draped strips) ----------
const ROAD_OFF = { motorway: .14, motorway_link: .14, trunk: .13, primary: .13, primary_link: .12, secondary: .12, secondary_link: .12, tertiary: .11, tertiary_link: .11, unclassified: .1, residential: .1, living_street: .1, service: .08, alley: .07, pedestrian: .09, footway: .06, path: .06, cycleway: .06, steps: .06, track: .05, rail: .05 };
export function roadOffset(k) { return ROAD_OFF[k] ?? 0.08; }
function strip(geo, pts, w, ground, off, uScale = 3, close = false, cell = 0) {
  const P = [];
  for (let i = 0; i < pts.length - 1; i++) {
    const [x0, y0] = pts[i], [x1, y1] = pts[i + 1]; const L = Math.hypot(x1 - x0, y1 - y0); const n = Math.max(1, Math.ceil(L / 5));
    for (let k = 0; k < n; k++) P.push([x0 + (x1 - x0) * k / n, y0 + (y1 - y0) * k / n]);
  }
  P.push(pts[pts.length - 1]);
  if (P.length < 2) return;
  let s = 0; let prevL = null, prevR = null, prevS = 0;
  for (let i = 0; i < P.length; i++) {
    const a = P[Math.max(0, i - 1)], b = P[Math.min(P.length - 1, i + 1)]; let dx = b[0] - a[0], dy = b[1] - a[1]; const L = Math.hypot(dx, dy) || 1; dx /= L; dy /= L;
    if (i > 0) s += Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]);
    const nx = -dy * w / 2, ny = dx * w / 2;
    const l = [P[i][0] + nx, P[i][1] + ny], r = [P[i][0] - nx, P[i][1] - ny];
    const hl = ground.at(l[0], l[1]) + off, hr = ground.at(r[0], r[1]) + off;
    const Lp = V(l[0], l[1], hl), Rp = V(r[0], r[1], hr);
    if (prevL) geo.quad(prevR, Rp, Lp, prevL, [w / uScale, prevS / uScale, w / uScale, s / uScale, 0, s / uScale, 0, prevS / uScale], cell);
    prevL = Lp; prevR = Rp; prevS = s;
  }
}
// rendered road-surface height: the draped strips sit ROAD_OFF above the terrain (plus 5 m chord error on slopes), so feet and the
// board must stand on the strip, not the terrain under it. Quads are recorded as they're built and binned in an 8 m grid.
const RQ = [], RG = new Map(), RCELL = 8;
const rcell = (i, j) => i * 100003 + j;
export function roadAt(x, y) {
  const L = RG.get(rcell(Math.floor(x / RCELL), Math.floor(y / RCELL))); if (!L) return null; let best = null;
  for (const qi of L) { const q = RQ[qi];
    for (const [a, b, c] of [[q[0], q[1], q[2]], [q[0], q[2], q[3]]]) {
      const d = (b[1] - c[1]) * (a[0] - c[0]) + (c[0] - b[0]) * (a[1] - c[1]); if (Math.abs(d) < 1e-9) continue;
      const u = ((b[1] - c[1]) * (x - c[0]) + (c[0] - b[0]) * (y - c[1])) / d, v = ((c[1] - a[1]) * (x - c[0]) + (a[0] - c[0]) * (y - c[1])) / d, w = 1 - u - v;
      if (u >= -1e-4 && v >= -1e-4 && w >= -1e-4) { const h = u * a[2] + v * b[2] + w * c[2]; if (best === null || h > best) best = h; }
    } }
  return best;
}
// M10b: footways/paths mapped straight across a car road (crossings) were laid as a raised concrete strip on the asphalt
// (the 'grey slab' on Clarence Ave). Split non-car ways into runs that stay outside every car road's corridor.
const CAR_K = (k) => !['footway', 'steps', 'pedestrian', 'path', 'cycleway', 'track', 'rail', 'bridleway', 'foot'].includes(k);
function carCorridors(roads) { const G = new Map(), C = 24, key = (i, j) => i * 100003 + j;
  for (const r of roads) { if (!CAR_K(r.k) || r.tu || r.br || !r.pts) continue; for (let i = 0; i < r.pts.length - 1; i++) { const a = r.pts[i], b = r.pts[i + 1], hw = r.w / 2;
    for (let gi = Math.floor((Math.min(a[0], b[0]) - hw) / C); gi <= Math.floor((Math.max(a[0], b[0]) + hw) / C); gi++) for (let gj = Math.floor((Math.min(a[1], b[1]) - hw) / C); gj <= Math.floor((Math.max(a[1], b[1]) + hw) / C); gj++) { const k = key(gi, gj); if (!G.has(k)) G.set(k, []); G.get(k).push([a, b, hw]); } } }
  return (x, y) => { const L = G.get(key(Math.floor(x / C), Math.floor(y / C))); if (!L) return false; for (const [a, b, hw] of L) { const dx = b[0] - a[0], dy = b[1] - a[1], l2 = dx * dx + dy * dy || 1, t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (y - a[1]) * dy) / l2)); if (Math.hypot(x - a[0] - dx * t, y - a[1] - dy * t) < hw - 0.2) return true; } return false; }; }
export function roadPress(roads, depth = 0.15, taper = 2.0, DEEP = 0.3) {   // M10b: render-only terrain press under car roads (stops lawn z-fighting through asphalt)
  const G = new Map(), C = 24, key = (i, j) => i * 100003 + j;
  for (const r of roads) { if (!CAR_K(r.k) || r.tu || r.br || !r.pts) continue; const hw = (r.w || 8) / 2, m = hw + taper;
    for (let i = 0; i < r.pts.length - 1; i++) { const a = r.pts[i], b = r.pts[i + 1];
      for (let gi = Math.floor((Math.min(a[0], b[0]) - m) / C); gi <= Math.floor((Math.max(a[0], b[0]) + m) / C); gi++) for (let gj = Math.floor((Math.min(a[1], b[1]) - m) / C); gj <= Math.floor((Math.max(a[1], b[1]) + m) / C); gj++) { const k = key(gi, gj); if (!G.has(k)) G.set(k, []); G.get(k).push([a, b, hw]); } } }
  return (x, y) => { const L = G.get(key(Math.floor(x / C), Math.floor(y / C))); if (!L) return 0; let e = 1e9;
    for (const [a, b, hw] of L) { const dx = b[0] - a[0], dy = b[1] - a[1], l2 = dx * dx + dy * dy || 1, t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (y - a[1]) * dy) / l2)); e = Math.min(e, Math.hypot(x - a[0] - dx * t, y - a[1] - dy * t) - hw); }
    // M10d: deeper inside the carriageway (the 2 m terrain crowned up through the 2-vertex-wide strips at junctions: the sc_0 'yellow blobs'); edges unchanged
    return e <= -1 ? depth + DEEP : e <= 0 ? depth + DEEP * (-e) : e < taper ? depth * (1 - e / taper) : 0; }; }
function splitOutside(pts, inCar) { const runs = []; let cur = [];
  for (let i = 0; i < pts.length - 1; i++) { const a = pts[i], b = pts[i + 1], L = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.ceil(L / 1.0));
    for (let k = 0; k <= n; k++) { if (k === 0 && i > 0) continue; const t = k / n, q = a.map((v, j) => j < 2 ? v + (b[j] - v) * t : (b[j] !== undefined ? v + (b[j] - v) * t : v)); const out = !inCar(q[0], q[1]);
      if (out) cur.push(q); else { if (cur.length > 1) runs.push(cur); cur = []; } } }
  if (cur.length > 1) runs.push(cur);
  // thin the dense 1 m resample back down (keep ends + every 4th) so strips stay cheap
  return runs.map(r => r.filter((q, i) => i === 0 || i === r.length - 1 || i % 4 === 0)); }
const recQuads = (g) => ({ quad(a, b, c, d, uv, cell) { const q = [a, b, c, d].map(p => [p.x, -p.z, p.y]); const qi = RQ.push(q) - 1;
  const xs = q.map(p => p[0]), ys = q.map(p => p[1]);
  for (let i = Math.floor(Math.min(...xs) / RCELL); i <= Math.floor(Math.max(...xs) / RCELL); i++) for (let j = Math.floor(Math.min(...ys) / RCELL); j <= Math.floor(Math.max(...ys) / RCELL); j++) { const k = rcell(i, j); if (!RG.has(k)) RG.set(k, []); RG.get(k).push(qi); }
  return g.quad(a, b, c, d, uv, cell); } });
// M5b: streamed east-side road tiles (no RQ reset; recorded for roadAt so feet/board stand on them)
const _RTM = new Map();
const WALK_TINT = new THREE.Color(1.36, 1.34, 1.3);   // m21: concrete.png averages ~110 vs the paler m21 asphalt; 2009 refs show walks lighter than the road
export function buildRoadTile(roads, ground, T, aprons) {
  const asph = new Geo(), old = new Geo(), conc = new Geo(), grav = new Geo(), apr = new Geo();
  const inCar = carCorridors(roads);
  for (const r of roads) {
    if (r.k === 'rail' || r.tu || r.br) continue;
    const g = r.s === 'gravel' ? grav : ['footway', 'steps', 'pedestrian'].includes(r.k) ? conc : (['service', 'alley', 'path', 'cycleway', 'track'].includes(r.k) ? old : asph);
    for (const pts of CAR_K(r.k) ? [r.pts] : splitOutside(r.pts, inCar)) strip(recQuads(g), pts, r.w, ground, roadOffset(r.k), g === asph ? 4 : 3);
  }
  const grp = new THREE.Group();
  const M = (k, map, tint) => { if (!_RTM.has(k)) _RTM.set(k, psxMaterial({ map, tint, persp: true, wet: k === 'a' || k === 'o' })); return _RTM.get(k); };   // m62 wet asphalt
  const add = (geo, k, map, tint) => { const g = geo.build(); if (!g) return; const m = new THREE.Mesh(g, M(k, map, tint)); m.frustumCulled = false; grp.add(m); };
  add(asph, 'a', T.asphalt); add(old, 'o', T.asphalt_old); add(grav, 'g', T.dirt, 0xb8ab96); add(conc, 'c', T.concrete, WALK_TINT);   // m21: walks paler than the (paler) asphalt, as in the 2009 refs
  if (aprons?.length) { try { drawAprons({ aprons }, ground, V, recQuads(apr)); } catch (e) { console.warn('tile aprons', e); }   // M11 C2: junction aprons, pushed back under the strips
    const g = apr.build(); if (g) { if (!_RTM.has('ap')) { const m = psxMaterial({ map: T.asphalt, persp: true, wet: true }); m.polygonOffset = true; m.polygonOffsetFactor = 1; m.polygonOffsetUnits = 2; _RTM.set('ap', m); } const m = new THREE.Mesh(g, _RTM.get('ap')); m.frustumCulled = false; grp.add(m); } }
  return grp;
}
export function buildRoads(S, ground, T) {
  const asph = new Geo(), old = new Geo(), conc = new Geo(), curbs = new Geo(), grav = new Geo();
  RQ.length = 0; RG.clear();
  const inCar = carCorridors(S.roads);
  for (const r of S.roads) {
    if (r.k === 'rail' || r.tu) continue;
    const off = roadOffset(r.k);
    const g = r.s === 'gravel' ? grav : ['footway', 'steps', 'pedestrian'].includes(r.k) ? conc : (['service', 'alley', 'path', 'cycleway', 'track'].includes(r.k) ? old : asph);
    for (const pts of (CAR_K(r.k) || r.br) ? [r.pts] : splitOutside(r.pts, inCar)) strip(recQuads(g), pts, r.w, ground, off, g === asph ? 4 : 3);
  }
  // M10e: junction fills — concave corner gaps where three strips meet without sharing an edge (terrain showed through: the sc_0 blob at
  // Broadway / Sask Cres E). CCW polygons, draped fan, laid 0.03 above terrain (the press sinks the terrain ~0.13 here) so the neighbouring strips (0.10-0.12) always stay on top.
  const JFILL = [[[169.4, 631.6], [172.3, 627.6], [174.6, 631.6]]];
  for (const poly of JFILL) { const cx = poly.reduce((a, p) => a + p[0], 0) / poly.length, cy = poly.reduce((a, p) => a + p[1], 0) / poly.length;
    const P = ([x, y]) => V(x, y, ground.at(x, y) + 0.03), C = P([cx, cy]);
    for (let i = 0; i < poly.length; i++) { const a = poly[i], b = poly[(i + 1) % poly.length];
      recQuads(asph).quad(C, P(a), P(b), P(b), [cx / 4, cy / 4, a[0] / 4, a[1] / 4, b[0] / 4, b[1] / 4, b[0] / 4, b[1] / 4], 0); } }
  // M11 C2: junction aprons (roadfix.js) — own mesh pushed back with a polygon offset so the strips always win where they overlap
  const apr = new Geo(); try { S.__aprTris = drawAprons(S.__rfx, ground, V, recQuads(apr)); } catch (e) { console.warn('aprons', e); }
  // lane markings (painted, worn): yellow centre lines on two-way roads, white lane dashes, edge lines on freeways
  const mk = new Geo(false, true), YEL = new THREE.Color(1.0, 0.8, 0.22), WHT = new THREE.Color(1.3, 1.3, 1.24);   // M12d: brighter paint so dashes read on the lighter M12 asphalt
  const line = (pts, o, wd, col, dash, off) => {
    let s0 = 0;
    for (let i = 0; i < pts.length - 1; i++) {
      const a = pts[i], b = pts[i + 1], L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (L < 0.5) continue;
      const ux = (b[0] - a[0]) / L, uy = (b[1] - a[1]) / L, nx = -uy, ny = ux, n = Math.ceil(L / 1.5);
      for (let k = 0; k < n; k++) {
        const t0 = k / n * L, t1 = (k + 1) / n * L, sm = s0 + (t0 + t1) / 2;
        if (dash && (sm % dash[1]) > dash[0]) continue;
        if (S._bwskip) { const tm = (t0 + t1) / 2; if (S._bwskip(a[0] + ux * tm + nx * o, a[1] + uy * tm + ny * o)) continue; }   // Broadway paints its own markings
        const P = (t, side) => { const x = a[0] + ux * t + nx * (o + side * wd / 2), y = a[1] + uy * t + ny * (o + side * wd / 2); return V(x, y, ground.at(x, y) + off + 0.025); };
        mk.quad(P(t0, -1), P(t1, -1), P(t1, 1), P(t0, 1), [0, 0, 1, 0, 1, 1, 0, 1], 0, col);
      }
      s0 += L;
    }
  };
  for (const r of S.roads) {
    if (!r.lanes || r.tu || r.br || r.pts.length < 2) continue;
    const off = roadOffset(r.k), pts = r.pts, n = r.lanes, hw = r.w / 2, oneway = r.k === 'motorway' && !r.div;
    if (r.ow) { const m = r.ol || (/residential|unclassified/.test(r.k) ? 1 : Math.min(n, 2)), lw = r.w / Math.max(1, m); for (let i = 1; i < m; i++) line(pts, hw - i * lw, 0.15, WHT, [3, 12], off); continue; }
    // m17: OSM one-way divided-pair halves (tools/m17_oneway.py) get white lane dashes only, no double-yellow centre line
    if (oneway) { const lw = r.w / n; for (let i = 1; i < n; i++) line(pts, hw - i * lw, 0.12, WHT, [3, 12], off); line(pts, hw - 0.4, 0.12, YEL, null, off); line(pts, -hw + 0.4, 0.15, WHT, null, off); }
    else {
      line(pts, 0.12, 0.1, YEL, null, off); line(pts, -0.12, 0.1, YEL, null, off);
      const per = Math.floor(n / 2), lw = (hw - (r.div ? 0.6 : 0)) / Math.max(1, per);
      for (let i = 1; i < per; i++) for (const sg of [-1, 1]) line(pts, sg * i * lw, 0.15, WHT, [3, 12], off);
      if (r.k === 'motorway' || r.div) for (const sg of [-1, 1]) line(pts, sg * (hw - 0.4), 0.15, WHT, null, off);
    }
  }
  let mkMesh = null; { const g = mk.build(); if (g) { mkMesh = new THREE.Mesh(g, psxMaterial({ vertexColors: true })); mkMesh.material.polygonOffset = true; mkMesh.material.polygonOffsetFactor = -3; mkMesh.material.polygonOffsetUnits = -3; mkMesh.frustumCulled = false; } }
  // curbs (grindable, real road edges) + stair handrails rendered as geometry
  const rails = new Geo();
  for (const [kind, pts] of S.grind) {
    if (kind === 'curb') {
      for (let i = 0; i < pts.length - 1; i++) {
        const a = pts[i], b = pts[i + 1]; const ha = ground.at(a[0], a[1]) + 0.25, hb = ground.at(b[0], b[1]) + 0.25;
        const dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy) || 1, nx = -dy / L * 0.12, ny = dx / L * 0.12;
        curbs.quad(V(a[0] - nx, a[1] - ny, ha), V(b[0] - nx, b[1] - ny, hb), V(b[0] + nx, b[1] + ny, hb), V(a[0] + nx, a[1] + ny, ha), [0, 0, L / 2, 0, L / 2, .1, 0, .1]);
        curbs.quad(V(a[0] + nx, a[1] + ny, ha - 0.2), V(a[0] + nx, a[1] + ny, ha), V(b[0] + nx, b[1] + ny, hb), V(b[0] + nx, b[1] + ny, hb - 0.2), [0, 0, 0, .1, L / 2, .1, L / 2, 0]);
        curbs.quad(V(a[0] - nx, a[1] - ny, ha), V(a[0] - nx, a[1] - ny, ha - 0.2), V(b[0] - nx, b[1] - ny, hb - 0.2), V(b[0] - nx, b[1] - ny, hb), [0, .1, 0, 0, L / 2, 0, L / 2, .1]);
      }
    } else if (kind === 'rail') {
      for (let i = 0; i < pts.length - 1; i++) {
        const a = pts[i], b = pts[i + 1];
        rails.beam(V(a[0], a[1], ground.at(a[0], a[1]) + a[2]), V(b[0], b[1], ground.at(b[0], b[1]) + b[2]), 0.06);
      }
      for (const a of pts) { const g0 = ground.at(a[0], a[1]); rails.beam(V(a[0], a[1], g0), V(a[0], a[1], g0 + a[2]), 0.05); }
    }
  }
  const grp = new THREE.Group();
  const add = (geo, map, tint) => { const g = geo.build(); if (!g) return; const m = new THREE.Mesh(g, psxMaterial({ map, tint, persp: true, wet: map === T.asphalt || map === T.asphalt_old })); m.frustumCulled = false; grp.add(m); };   // m62 wet asphalt
  add(asph, T.asphalt); add(old, T.asphalt_old); add(grav, T.dirt, 0xb8ab96); add(conc, T.concrete, WALK_TINT); add(curbs, T.concrete, 0xdedad2); add(rails, T.steel, 0x9aa0a4);
  { const ag = apr.build(); if (ag) { const am = new THREE.Mesh(ag, psxMaterial({ map: T.asphalt, persp: true, wet: true })); am.material.polygonOffset = true; am.material.polygonOffsetFactor = 1; am.material.polygonOffsetUnits = 2; am.frustumCulled = false; grp.add(am); } }
  if (mkMesh) grp.add(mkMesh);
  return grp;
}

// roads that pass UNDER decks (pier placement): carriageway half-width + 0.5 m clearance
export const PIERMOVED = [];
let _ru = null; const RW_ = { motorway: 11, motorway_link: 7, trunk: 11, primary: 13, secondary: 12, tertiary: 11, residential: 9, unclassified: 8, service: 6, footway: 2.5, path: 2.5, cycleway: 3, steps: 2, pedestrian: 4 };
function onRoadUnder(x, y, r) { if (!_ru) return false; const k = Math.floor(x / 16) * 100003 + Math.floor(y / 16); for (const [a, b, hw] of _ru.get(k) || []) { const ex = b[0] - a[0], ey = b[1] - a[1], L2 = ex * ex + ey * ey || 1, t = Math.max(0, Math.min(1, ((x - a[0]) * ex + (y - a[1]) * ey) / L2)); if (Math.hypot(x - a[0] - ex * t, y - a[1] - ey * t) < hw + r + 0.5) return true; } return false; }
function indexRoadsUnder(S) { _ru = new Map(); for (const r of S.roads) { if (r.br || r.tu || r.k === 'rail' || !r.pts) continue; const hw = (r.w || RW_[r.k] || 8) / 2;
  for (let i = 0; i < r.pts.length - 1; i++) { const a = r.pts[i], b = r.pts[i + 1], m = hw + 3; for (let gx = Math.floor((Math.min(a[0], b[0]) - m) / 16); gx <= Math.floor((Math.max(a[0], b[0]) + m) / 16); gx++) for (let gy = Math.floor((Math.min(a[1], b[1]) - m) / 16); gy <= Math.floor((Math.max(a[1], b[1]) + m) / 16); gy++) { const k = gx * 100003 + gy; if (!_ru.has(k)) _ru.set(k, []); _ru.get(k).push([a, b, hw]); } } } }
// ---------- bridges ----------
export const TRAFFIC_PADZ = 0.38;   // Traffic Bridge sheared centre pier pad top (river surface 0.02)
export function buildBridges(S, ground, T, colliders, walkable) {
  const conc = new Geo(), steel = new Geo(), asph = new Geo(), ASPH = T.asphalt, led = new Geo(false, true), lampHeads = new Geo(false, true);
  // M10 overpass kit (user t375u): deck slab on precast girders (dark soffit), concrete barrier parapets with a coping, hammerhead
  // piers on footings, abutment walls + slope paving. soff = shadowed underside concrete, kit = lit barrier/abutment concrete.
  const soff = new Geo(), kit = new Geo(), pave = new Geo();
  const archSpring = (gz) => Math.max(gz, 0.4) + 1.6;   // arch springing: just above the winter ice / bank grade
  // prism along a deck segment a→c between lateral offsets o0..o1 and heights dz0 (top) .. dz1 (bottom) relative to the deck line
  const prism = (geo, a, c, o0, o1, dz0, dz1, ends = true) => { const dx = c.x - a.x, dy = c.y - a.y, L = Math.hypot(dx, dy) || 1, nx = -dy / L, ny = dx / L;
    const P = (e, o, dz) => V(e.x + nx * o, e.y + ny * o, e.z + dz), u = L / 2, hh = Math.abs(dz0 - dz1) / 2, ww = Math.abs(o1 - o0) / 2;
    geo.quad(P(a, o0, dz0), P(c, o0, dz0), P(c, o1, dz0), P(a, o1, dz0), [0, 0, u, 0, u, ww, 0, ww]);
    geo.quad(P(a, o1, dz1), P(c, o1, dz1), P(c, o0, dz1), P(a, o0, dz1), [0, 0, u, 0, u, ww, 0, ww]);
    geo.quad(P(a, o0, dz1), P(c, o0, dz1), P(c, o0, dz0), P(a, o0, dz0), [0, 0, u, 0, u, hh, 0, hh]);
    geo.quad(P(c, o1, dz1), P(a, o1, dz1), P(a, o1, dz0), P(c, o1, dz0), [0, 0, u, 0, u, hh, 0, hh]);
    if (ends) { geo.quad(P(a, o1, dz1), P(a, o0, dz1), P(a, o0, dz0), P(a, o1, dz0), [0, 0, ww, 0, ww, hh, 0, hh]); geo.quad(P(c, o0, dz1), P(c, o1, dz1), P(c, o1, dz0), P(c, o0, dz0), [0, 0, ww, 0, ww, hh, 0, hh]); } };
  // round column (n-gon) from (x,y,z0) to z1
  const column = (geo, x, y, z0, z1, r, n = 10) => { for (let k = 0; k < n; k++) { const a0 = k / n * Math.PI * 2, a1 = (k + 1) / n * Math.PI * 2, u0 = k / n * 2 * Math.PI * r / 2, u1 = (k + 1) / n * 2 * Math.PI * r / 2, h = (z1 - z0) / 2;
    geo.quad(V(x + Math.cos(a0) * r, y + Math.sin(a0) * r, z0), V(x + Math.cos(a1) * r, y + Math.sin(a1) * r, z0), V(x + Math.cos(a1) * r, y + Math.sin(a1) * r, z1), V(x + Math.cos(a0) * r, y + Math.sin(a0) * r, z1), [u0, 0, u1, 0, u1, h, u0, h]); } };
  const Pts = b => b.pts.map(p => ({ x: p[0], y: p[1], z: p[2] }));
  indexRoadsUnder(S); window.__PIERMOVED = PIERMOVED;
  // M10b: Broadway / University are each ONE arch structure, but OSM gives two overlapping one-way decks ~6.5 m apart. The first way
  // carries the full-width wall piers + 4 ribs across the combined deck; its twin gets neither (no doubled forest of piers/ribs).
  const ARCHN = new Set(['Broadway Bridge', 'University Bridge']), archTwin = new Map();
  const nearOn = (q, x, y) => { let best = 1e9, bx = x, by = y; for (let i = 0; i < q.pts.length - 1; i++) { const A = q.pts[i], C = q.pts[i + 1], ex = C[0] - A[0], ey = C[1] - A[1], L2 = ex * ex + ey * ey || 1, t = Math.max(0, Math.min(1, ((x - A[0]) * ex + (y - A[1]) * ey) / L2)), X = A[0] + ex * t, Y = A[1] + ey * t, d = Math.hypot(x - X, y - Y); if (d < best) { best = d; bx = X; by = Y; } } return [bx, by]; };
  for (const b of S.bridges) if (ARCHN.has(b.n) && !archTwin.has(b)) { const o = S.bridges.find(q => q !== b && q.n === b.n && !archTwin.has(q)); archTwin.set(b, { p: true, o }); if (o) archTwin.set(o, { p: false }); }
  // rib segment: rectangular section (half-width hw across, depth hd below the top line), from A to C, lateral unit n
  const ribSeg = (geo, A, C, nx, ny, hw, hdA, hdC) => { const P = (E, s, dz) => V(E.x + nx * hw * s, E.y + ny * hw * s, E.z + dz), L = Math.hypot(C.x - A.x, C.y - A.y, C.z - A.z) / 2;
    geo.quad(P(A, -1, 0), P(C, -1, 0), P(C, 1, 0), P(A, 1, 0), [0, 0, L, 0, L, hw, 0, hw]); geo.quad(P(A, 1, -hdA), P(C, 1, -hdC), P(C, -1, -hdC), P(A, -1, -hdA), [0, 0, L, 0, L, hw, 0, hw]);
    geo.quad(P(A, -1, -hdA), P(C, -1, -hdC), P(C, -1, 0), P(A, -1, 0), [0, 0, L, 0, L, hdA / 2, 0, hdA / 2]); geo.quad(P(C, 1, -hdC), P(A, 1, -hdA), P(A, 1, 0), P(C, 1, 0), [0, 0, L, 0, L, hdA / 2, 0, hdA / 2]); };
  for (const b of S.bridges) {
    const pts = Pts(b); if (pts.length < 2) continue;
    const truss = b.k === 'truss1907';
    // Outbreak state (user t364u): the 1907 Traffic Bridge's west-side (downtown) middle span is gone — fully submerged under the
    // ice. The centre pier has sheared off at the waterline into a flat concrete pad; the east middle span still hangs from its
    // south pier and ramps straight down onto that pad (walkable / skateable from Victoria Ave). End spans stand, lights still on.
    // A torn girder of the sunken span leans half out of the water beside the pad. (Not crossable; swordsman.js lives on the pad.)
    let cum = [0]; for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y));
    const BL = cum[cum.length - 1], c0 = BL / 4, c1 = BL * 3 / 4, cm = BL / 2;
    const fallen = d => truss && d > c0 && d < c1, torn = d => truss && ((d > cm - 0.6 && d < cm + 3.0) || (d > c1 - 3.5 && d < c1 + 0.5));
    let zc = 0; if (truss) { let i = 1; while (i < cum.length - 1 && cum[i] < cm) i++; zc = pts[i].z; }
    const PADZ = TRAFFIC_PADZ;   // pad top: just proud of the river surface (0.02)
    const dropAt = d => !fallen(d) ? 0 : d <= cm ? -(zc - PADZ - 0.05) * (d - c0) / (cm - c0) : -(zc + 9);   // east middle span: hinge→pad ramp; west middle span: sunk
    if (truss) {   // densify so the V shape bends at the centre, then apply the drop
      const dense = []; for (let i = 0; i < pts.length - 1; i++) { const a = pts[i], c = pts[i + 1], n = Math.max(1, Math.ceil((cum[i + 1] - cum[i]) / 4)); for (let k = 0; k < n; k++) { const t = k / n; dense.push({ x: a.x + (c.x - a.x) * t, y: a.y + (c.y - a.y) * t, z: a.z + (c.z - a.z) * t }); } }
      dense.push(pts[pts.length - 1]); pts.length = 0; pts.push(...dense);
      cum = [0]; for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y));
      for (let i = 0; i < pts.length; i++) pts[i].z += dropAt(cum[i]);
      // barricade + BRIDGE OUT at the south (Victoria Ave) end
      const a0 = pts[0], a1 = pts[3], ang = Math.atan2(a1.y - a0.y, a1.x - a0.x), bx = a0.x + Math.cos(ang) * 6, by = a0.y + Math.sin(ang) * 6;
      // Victoria stays walkable (user): the barricade leaves a 1.4 m pedestrian gap on the upstream side
      const gx = Math.cos(ang + Math.PI / 2) * 1.1, gy = Math.sin(ang + Math.PI / 2) * 1.1;
      conc.box(bx + gx, a0.z + 0.45, -(by + gy), 0.6, 0.9, 5.4, ang, undefined, 0.5); colliders?.addBox(bx + gx, by + gy, 0.6, 5.6, ang, { zTop: a0.z + 1.0, kind: 'jersey' });
      b.__collapsed = { bx, by, z: a0.z, ang };
    } const w = truss ? 8.0 : (b.w + (b.k === 'foot' ? 0.6 : 1.4));
    const thick = truss ? 0.7 : (b.k === 'foot' ? 0.6 : 1.5);
    // abutments: where a deck end meets the bank above lower ground (e.g. Buckwold over Sask Cres E), a concrete abutment wall
    // + wing walls drop from the deck to the grade below, so the deck never floats.
    for (const [e, n] of [[0, 1], [pts.length - 1, pts.length - 2]]) {
      const A = pts[e], B = pts[n], L = Math.hypot(B.x - A.x, B.y - A.y) || 1, dx = (B.x - A.x) / L, dy = (B.y - A.y) / L;
      const gEnd = ground.at(A.x, A.y); if (gEnd < 1) continue;
      let gLow = 1e9; for (const d of [3, 5, 7, 9]) gLow = Math.min(gLow, ground.at(A.x + dx * d, A.y + dy * d));
      if (A.z - gLow < 1.5) continue;
      const ax = A.x + dx * 1.2, ay = A.y + dy * 1.2, top = A.z - 0.2, bot = gLow - 0.6, ang = Math.atan2(dy, dx);
      conc.box(ax, (top + bot) / 2, -ay, 1.4, top - bot, w + 1.2, ang, undefined, 0.25);
      for (const sg of [-1, 1]) { const wx = ax - dy * sg * (w / 2 + 0.6) - dx * 2.5, wy = ay + dx * sg * (w / 2 + 0.6) - dy * 2.5; conc.box(wx, (top + bot) / 2 - 0.5, -wy, 5, top - bot - 1, 0.6, ang, undefined, 0.25); }
      colliders.addBox(ax, ay, 1.4, w + 1.2, ang, { zTop: top, kind: 'wall' });
    }
    // deck slab + parapets
    for (let i = 0; i < pts.length - 1; i++) {
      if (torn((cum[i] + cum[i + 1]) / 2)) continue;
      const a = pts[i], c = pts[i + 1]; const dx = c.x - a.x, dy = c.y - a.y, L = Math.hypot(dx, dy) || 1, nx = -dy / L * w / 2, ny = dx / L * w / 2;
      if (truss && colliders) { const hw = w / 2 - 0.3, ux = dx / L, uy = dy / L, az = a.z, cz = c.z;   // walkable deck: standing spans + the ramp down to the pad
        colliders.addPlatform({ minx: Math.min(a.x, c.x) - hw, maxx: Math.max(a.x, c.x) + hw, miny: Math.min(a.y, c.y) - hw, maxy: Math.max(a.y, c.y) + hw,
          h: (x, y) => { const t = ((x - a.x) * ux + (y - a.y) * uy) / L, o = Math.abs(-(x - a.x) * uy + (y - a.y) * ux); return t >= -0.02 && t <= 1.02 && o <= hw ? az + (cz - az) * Math.max(0, Math.min(1, t)) : null; } });
        for (const sg of [-1, 1]) colliders.addSeg([a.x - uy * sg * (w / 2), a.y + ux * sg * (w / 2)], [c.x - uy * sg * (w / 2), c.y + ux * sg * (w / 2)], { zTop: Math.max(az, cz) + 5, zBot: Math.min(az, cz) - 0.6, kind: 'wall' }); }   // the truss sides are solid steel
      const al = V(a.x + nx, a.y + ny, a.z), ar = V(a.x - nx, a.y - ny, a.z), cl = V(c.x + nx, c.y + ny, c.z), cr = V(c.x - nx, c.y - ny, c.z);
      asph.quad(ar, cr, cl, al, [w / 4, 0, w / 4, L / 4, 0, L / 4, 0, 0]);
      const dn = v => v.clone().add(new THREE.Vector3(0, -thick, 0));
      if (truss) { conc.quad(dn(al), dn(cl), dn(cr), dn(ar), [0, 0, 1, 0, 1, 1, 0, 1]);
        conc.quad(dn(ar), dn(cr), cr, ar, [0, 0, L / 3, 0, L / 3, thick / 3, 0, thick / 3]);
        conc.quad(dn(cl), dn(al), al, cl, [0, 0, L / 3, 0, L / 3, thick / 3, 0, thick / 3]); }
      else {   // M10 kit: slab (0.3) + overhang lip, girders below it, barrier parapets with coping
        const foot = b.k === 'foot', ts = foot ? 0.25 : 0.32, gd = Math.max(0.3, thick - ts), ng = foot ? 2 : Math.max(3, Math.round(w / 2.4)), hw = w / 2;
        prism(kit, a, c, -hw - 0.15, hw + 0.15, -0.02, -ts, false);                                   // slab with a small overhang lip
        const arch = b.n === 'Broadway Bridge' || b.n === 'University Bridge'; if (!arch) for (let k = 0; k < ng; k++) { const o = -hw + 0.9 + (w - 1.8) * (ng === 1 ? 0.5 : k / (ng - 1));
          prism(soff, a, c, o - 0.14, o + 0.14, -ts, -ts - gd, false);                                // girder web
          prism(soff, a, c, o - 0.38, o + 0.38, -ts - gd + 0.2, -ts - gd, false);                     // bottom flange
          prism(soff, a, c, o - 0.3, o + 0.3, -ts, -ts - 0.12, false); }                              // top flange
        if (arch) prism(soff, a, c, -hw - 0.1, hw + 0.1, -ts, -ts - 0.55, false);                       // arch bridges: deeper slab + spandrel beams
        if (b.n === 'River Landing' && S.__rlWall) { const sg = S.__rlWall[i] ?? 1, o0 = sg > 0 ? hw + 0.15 : -hw - 0.75, o1 = sg > 0 ? hw + 0.75 : -hw - 0.15;
          prism(kit, a, c, o0, o1, 0.0, -(Math.max(a.z, c.z) + 1.6), true); }   // river wall: walk edge straight down into the water
        if (b.n !== 'Broadway Bridge') for (const sg of [-1, 1]) { const o0 = sg < 0 ? -hw - 0.15 : hw - 0.2, o1 = sg < 0 ? -hw + 0.2 : hw + 0.15;
          prism(kit, a, c, o0, o1, 0.86, -0.02, false); prism(kit, a, c, o0 - 0.04, o1 + 0.04, 0.94, 0.86, false); }   // barrier + coping
      }
      if (truss && b.n !== 'Broadway Bridge') { // parapet walls (Broadway Bridge: open balustrade on the outer edges only, bwnorth.js)
        const up = v => v.clone().add(new THREE.Vector3(0, 0.85, 0));
        conc.quad(ar, cr, up(cr), up(ar), [0, 0, L / 3, 0, L / 3, .3, 0, .3]); conc.quad(cl, al, up(al), up(cl), [0, 0, L / 3, 0, L / 3, .3, 0, .3]);
        conc.quad(up(cr), cr, ar, up(ar), [0, 0, 0, 0, 0, 0, 0, 0]); conc.quad(up(al), al, cl, up(cl), [0, 0, 0, 0, 0, 0, 0, 0]);
        conc.quad(up(ar), up(cr), up(cr).add(new THREE.Vector3(0, 0, 0)), up(ar), [0, 0, 0, 0, 0, 0, 0, 0]);
      } else { // narrow plank walkway rails
        steel.beam(V(a.x + nx, a.y + ny, a.z + 1.0), V(c.x + nx, c.y + ny, c.z + 1.0), 0.08);
        steel.beam(V(a.x - nx, a.y - ny, a.z + 1.0), V(c.x - nx, c.y - ny, c.z + 1.0), 0.08);
      }
    }
    // piers
    const ang0 = i => Math.atan2(pts[Math.min(i + 1, pts.length - 1)].y - pts[Math.max(i - 1, 0)].y, pts[Math.min(i + 1, pts.length - 1)].x - pts[Math.max(i - 1, 0)].x);
    const roadPiers = (S.__roadPiers ||= S.bridges.filter(q => q.k !== 'foot').flatMap(q => q.piers || []));
    for (let [px, py, gz, dz, ang] of b.piers) {
      // M10: a sidewalk/footway deck hung beside a road bridge shares that bridge's piers (no forest of extra columns)
      if (b.k === 'foot' && roadPiers.some(q => Math.hypot(q[0] - px, q[1] - py) < 16)) continue;
      // bridge sweep: a pier column standing in a carriageway / footway under the deck slides along the deck to the nearest clear
      // spot (≤ 12 m; the deck spans the gap). Deck height + grade are re-read at the new spot.
      if (!truss && dz - gz > 2) { const a = ang * Math.PI / 180, ca = Math.cos(a), sa = Math.sin(a), cols = w > 9 ? [-1, 1].map(sg => [-sa * sg * w * 0.28, ca * sg * w * 0.28, 1.0]) : [[0, 0, 0.9]];
        const ok = (x, y) => cols.every(([ox, oy, r]) => !onRoadUnder(x + ox, y + oy, r));
        if (!ok(px, py)) { let got = null; for (const o of [2, -2, 4, -4, 6, -6, 8, -8, 10, -10, 12, -12]) if (ok(px + ca * o, py + sa * o)) { got = o; break; }
          if (got == null) continue; px += ca * got; py += sa * got; let best = 1e9, bz = dz; for (let i = 0; i < pts.length - 1; i++) { const A = pts[i], C = pts[i + 1], ex = C.x - A.x, ey = C.y - A.y, L2 = ex * ex + ey * ey || 1, t = Math.max(0, Math.min(1, ((px - A.x) * ex + (py - A.y) * ey) / L2)), d = Math.hypot(px - A.x - ex * t, py - A.y - ey * t); if (d < best) { best = d; bz = A.z + (C.z - A.z) * t; } }
          dz = bz; gz = ground.at(px, py); PIERMOVED.push([b.n || b.k, got]); } }
      if (truss) { let bi = 0; for (let i = 1; i < pts.length; i++) if (Math.hypot(pts[i].x - px, pts[i].y - py) < Math.hypot(pts[bi].x - px, pts[bi].y - py)) bi = i;
        if (Math.abs(cum[bi] - cm) < 8) {   // failed centre pier: sheared at the waterline into a flat pad (swordsman.js) + broken edge blocks
          const pa = ang0(bi), PADZ = TRAFFIC_PADZ, bot = Math.min(gz, -1) - 1; conc.box(px, (PADZ + bot) / 2, -py, 5.2, PADZ - bot, w + 5, pa, undefined, 1 / 3);
          for (const [u, v, s0, h0, r0] of [[1.4, 5.6, 1.2, 0.5, 0.4], [-1.6, -5.9, 1.0, 0.35, -0.6], [1.9, -4.8, 0.8, 0.3, 1.1]]) { const ca = Math.cos(pa), sa = Math.sin(pa); conc.box(px + ca * u - sa * v, PADZ + h0 / 2 - 0.05, -(py + sa * u + ca * v), s0, h0, s0 * 0.8, pa + r0, undefined, 1 / 3); }
          colliders?.addPlatform(boxPlatform(px, py, 5.2, w + 5, pa, PADZ)); (window.__PADS ||= []).push({ x: px, y: py, r: 7.5, z: PADZ, a: pa });
          b.__pad = { x: px, y: py, z: PADZ, a: pa }; continue; } }
      const a = ang * Math.PI / 180, bot = gz - 1, topz = dz - thick; const hgt = topz - bot; if (hgt < 0.5) continue;
      if (truss) {
        { const ca = Math.cos(a), sa = Math.sin(a), Lp = w + 2.4, sh = Math.min(hgt, hgt);   // M10b: masonry/concrete river pier with pointed cutwaters + a coping cap under the truss bearings
          // battered (tapered) shaft, hexagonal plan with pointed ice-breaker noses both ends; dark water-stain band at the ice line; string course
          const hexP = (geo, z0, z1, W0, W1, L0, L1) => { const plan = (W, Lh) => [[-W / 2, -Lh], [W / 2, -Lh], [W / 2, Lh], [0, Lh + W * 0.62], [-W / 2, Lh], [-W / 2, -Lh], [0, -Lh - W * 0.62]].filter((_, i) => i !== 5);
            const toW = ([u, v], z) => V(px + ca * u - sa * v, py + sa * u + ca * v, z), A = plan(W0, L0), B = plan(W1, L1);
            const RA = [A[0], A[5], A[4], A[3], A[2], A[1]], RB = [B[0], B[5], B[4], B[3], B[2], B[1]];
            for (let i = 0; i < 6; i++) { const j = (i + 1) % 6, h = (z1 - z0) / 2, l = Math.hypot(RA[j][0] - RA[i][0], RA[j][1] - RA[i][1]) / 2; geo.quad(toW(RA[i], z0), toW(RA[j], z0), toW(RB[j], z1), toW(RB[i], z1), [0, 0, l, 0, l, h, 0, h]); }
            geo.quad(toW(RB[0], z1), toW(RB[1], z1), toW(RB[2], z1), toW(RB[3], z1), [0, 0, 1, 0, 1, 1, 0, 1]); geo.quad(toW(RB[3], z1), toW(RB[4], z1), toW(RB[5], z1), toW(RB[0], z1), [0, 0, 1, 0, 1, 1, 0, 1]); };
          const zt = bot + hgt - 0.6, f = (z) => (z - bot) / (zt - bot), Wb = 2.9, Wt = 2.2, Lb = Lp / 2 + 0.3, Lt = Lp / 2 - 0.1, Wz = (z) => Wb + (Wt - Wb) * f(z), Lz = (z) => Lb + (Lt - Lb) * f(z), zi = Math.min(zt - 1, 0.9);
          hexP(soff, bot, zi, Wb + 0.04, Wz(zi) + 0.04, Lb + 0.02, Lz(zi) + 0.02);   // water/ice stain band
          hexP(kit, zi, zt - 1.1, Wz(zi), Wz(zt - 1.1), Lz(zi), Lz(zt - 1.1));
          hexP(kit, zt - 1.1, zt - 0.85, Wz(zt - 1.1) + 0.24, Wz(zt - 1.1) + 0.24, Lz(zt - 1.1) + 0.12, Lz(zt - 1.1) + 0.12);   // string course
          hexP(kit, zt - 0.85, zt, Wz(zt - 0.85), Wt, Lz(zt - 0.85), Lt);
          kit.box(px, bot + hgt - 0.3, -py, 3.0, 0.6, Lp + 1.6, a, undefined, 0.5);
          for (const sg of [-1, 1]) kit.box(px - sa * sg * (w / 2 + 0.2), bot + hgt + 0.1, -(py + ca * sg * (w / 2 + 0.2)), 1.0, 0.25, 1.0, a, undefined, 0.5); }   // bearings
        colliders?.addBox(px, py, 3.2, w + 4, a);
      } else if (b.n === 'Broadway Bridge' || b.n === 'University Bridge') {   // M10b: open-spandrel concrete arch bridges (1932 / 1916) — massive wall piers; ribs below
        const tw = archTwin.get(b); if (!tw?.p) continue;   // twin deck: the primary way's full-width pier carries it
        const ca = Math.cos(a), sa = Math.sin(a); let cx = px, cy = py, Lp = w + 1.6;
        if (tw.o) { const [qx, qy] = nearOn(tw.o, px, py), d = (qx - px) * -sa + (qy - py) * ca; cx = px - sa * d / 2; cy = py + ca * d / 2; Lp = Math.abs(d) + w + 1.6; }
        const sp = archSpring(gz), top = sp + 0.6, bot0 = gz - 1.5, river = gz < 1.5;
        kit.box(cx, (bot0 + top) / 2, -cy, 3.6, top - bot0, Lp, a, undefined, 0.5);
        if (river) for (const sg of [-1, 1]) { const ex = cx - sa * sg * Lp / 2, ey = cy + ca * sg * Lp / 2; kit.box(ex, (bot0 + top) / 2, -ey, 2.55, top - bot0, 2.55, a + Math.PI / 4, undefined, 0.5); }   // pointed cutwaters (ice)
        kit.box(cx, top + 0.15, -cy, 4.0, 0.3, Lp + 0.4, a, undefined, 0.5);   // coping / skewback seat
        colliders?.addBox(cx, cy, 3.6, Lp + (river ? 2.6 : 0), a, { zTop: top + 0.3, kind: 'wall' }); (b.__archP ||= []).push([px, py]);
      } else {   // M10: bent/hammerhead pier — round columns on footings at grade, a cap beam under the girders
        const foot = b.k === 'foot', capH = foot ? 0.6 : 1.1, capT = topz - (foot ? 0 : 0) , ncol = w > 13 ? 3 : w > 7 ? 2 : 1, r = foot ? 0.38 : Math.min(1.0, Math.max(0.75, 0.45 + thick * 0.22));
        kit.box(px, capT - capH / 2, -py, foot ? 0.9 : 1.5, capH, w * (ncol === 1 ? 0.75 : 0.92), a, undefined, 0.5);
        for (let k = 0; k < ncol; k++) { const o = ncol === 1 ? 0 : (-0.5 + k / (ncol - 1)) * w * 0.62, ox = -Math.sin(a) * o, oy = Math.cos(a) * o, g = ground.at(px + ox, py + oy);
          column(kit, px + ox, py + oy, g - 0.3, capT - capH + 0.05, r); kit.box(px + ox, g + 0.06, -(py + oy), r * 3.2, 0.5, r * 3.2, a, undefined, 0.5);   // column + footing (12 cm proud)
          colliders?.addCircle(px + ox, py + oy, r + 0.05, { zTop: capT, kind: 'pole' }); }
      }
    }
    // M10b: open-spandrel arch ribs between the wall piers (Broadway 1932 / University 1916): 2 ribs per carriageway deck + spandrel columns
    if (b.__archP && b.__archP.length > 1) {
      const sOf = (x, y) => { let best = 1e9, bs = 0; for (let i = 0; i < pts.length - 1; i++) { const A = pts[i], C = pts[i + 1], ex = C.x - A.x, ey = C.y - A.y, L2 = ex * ex + ey * ey || 1, t = Math.max(0, Math.min(1, ((x - A.x) * ex + (y - A.y) * ey) / L2)), d = Math.hypot(x - A.x - ex * t, y - A.y - ey * t); if (d < best) { best = d; bs = cum[i] + Math.sqrt(L2) * t; } } return bs; };
      const at = (sv) => { let i = 1; while (i < cum.length - 1 && cum[i] < sv) i++; const A = pts[i - 1], C = pts[i], t = (sv - cum[i - 1]) / ((cum[i] - cum[i - 1]) || 1), L = Math.hypot(C.x - A.x, C.y - A.y) || 1; return { x: A.x + (C.x - A.x) * t, y: A.y + (C.y - A.y) * t, z: A.z + (C.z - A.z) * t, nx: -(C.y - A.y) / L, ny: (C.x - A.x) / L }; };
      const S2 = b.__archP.map(([x, y]) => sOf(x, y)).sort((p, q) => p - q);
      for (let k = 0; k < S2.length - 1; k++) { const sa = S2[k] + 1.6, sb = S2[k + 1] - 1.6; if (sb - sa < 6) continue; const mid = at((sa + sb) / 2), zc = mid.z - thick - 0.55;
        const pa = at(sa), pb = at(sb), za = archSpring(ground.at(pa.x, pa.y)), zb = archSpring(ground.at(pb.x, pb.y)); if (zc - Math.max(za, zb) < 2) continue;
        const N = 14, rz = (t) => { const zs = za + (zb - za) * t; return zs + (zc - zs) * (1 - (2 * t - 1) ** 2); };
        const tw = archTwin.get(b); let dm = 0; if (tw?.o) { const [qx, qy] = nearOn(tw.o, mid.x, mid.y); dm = (qx - mid.x) * mid.nx + (qy - mid.y) * mid.ny; }
        const WW = Math.abs(dm) + w, offs = [0, 1, 2, 3].map(k => dm / 2 + (-0.5 + k / 3) * (WW - 3.4));   // 4 ribs across the full structure
        const hd = (t) => 1.0 + 1.1 * Math.abs(2 * t - 1) ** 1.5;   // rib deepens toward the springing
        for (const o of offs) { for (let n = 0; n < N; n++) { const t0 = n / N, t1 = (n + 1) / N, P0 = at(sa + (sb - sa) * t0), P1 = at(sa + (sb - sa) * t1);
            ribSeg(kit, { x: P0.x + P0.nx * o, y: P0.y + P0.ny * o, z: rz(t0) }, { x: P1.x + P1.nx * o, y: P1.y + P1.ny * o, z: rz(t1) }, P0.nx, P0.ny, 1.0, hd(t0), hd(t1)); }
          for (let sv = sa + 3.2; sv < sb - 2.5; sv += 4.0) { const t = (sv - sa) / (sb - sa), P = at(sv), z0 = rz(t) - 0.1, z1 = P.z - thick - 0.5; if (z1 - z0 > 0.8) column(kit, P.x + P.nx * o, P.y + P.ny * o, z0, z1, 0.52, 8); } }
        for (let sv = sa + 3.2; sv < sb - 2.5; sv += 4.0) { const t = (sv - sa) / (sb - sa), P = at(sv); if (P.z - thick - 0.5 - rz(t) > 0.8) { const c0 = { x: P.x + P.nx * offs[0], y: P.y + P.ny * offs[0], z: P.z - thick - 0.5 }, c1 = { x: P.x + P.nx * offs[3], y: P.y + P.ny * offs[3], z: P.z - thick - 0.5 };
          const dx = P.nx, dy = P.ny, tx = dy, ty = -dx; ribSeg(soff, c0, c1, tx, ty, 0.35, 0.6, 0.6); } } } }   // spandrel cap beams across under the deck
    // abutments at chain ends (fill down to ground)
    for (const e of [0, pts.length - 1]) {
      const p = pts[e], g0 = ground.at(p.x, p.y); if (p.z - g0 < 0.6) continue; const a = ang0(e);
      if (truss) { conc.box(p.x, (g0 - 1 + p.z - thick) / 2, -p.y, 5, p.z - thick - g0 + 1, w + 0.6, a, undefined, 1 / 3); continue; }
      // M10: vertical abutment wall (seat under the girders) + 2:1 concrete slope paving falling away from the deck end
      const ca = Math.cos(a), sa = Math.sin(a), out = e === 0 ? 1 : -1;   // +1: toward the span
      kit.box(p.x, (g0 - 1 + p.z - thick) / 2, -p.y, 1.2, p.z - thick - g0 + 1, w + 1.0, a, undefined, 0.5);
      const H = p.z - thick - g0, run = Math.min(10, Math.max(1.5, H * 2)), wx = -sa * (w / 2 + 0.5), wy = ca * (w / 2 + 0.5);
      if (H > 0.8) { const A0 = { x: p.x + ca * out * 0.6, y: p.y + sa * out * 0.6 }, A1 = { x: p.x + ca * out * (0.6 + run), y: p.y + sa * out * (0.6 + run) };
        const q = (P, s, z) => V(P.x + wx * s, P.y + wy * s, z), gA1 = ground.at(A1.x, A1.y);
        // M10b: paving drapes on the actual ground (8 strips), rising only where the ground does — never floats
        const NS = 8, Pt = (t) => ({ x: A0.x + (A1.x - A0.x) * t, y: A0.y + (A1.y - A0.y) * t }), zz = (t, s) => { const P = Pt(t); return Math.min(p.z - thick - 0.05, ground.at(P.x + wx * s, P.y + wy * s) + 0.06); };
        for (let k = 0; k < NS; k++) { const t0 = k / NS, t1 = (k + 1) / NS, P0 = Pt(t0), P1 = Pt(t1);
          pave.quad(q(P0, -1, zz(t0, -1)), q(P0, 1, zz(t0, 1)), q(P1, 1, zz(t1, 1)), q(P1, -1, zz(t1, -1)), [0, t0 * run / 2, w / 2, t0 * run / 2, w / 2, t1 * run / 2, 0, t1 * run / 2]); }
        for (const s of [-1, 1]) kit.box(p.x + wx * s * 1.02 + ca * out * (run / 2), (p.z - thick + g0) / 2 - 0.3, -(p.y + wy * s * 1.02 + sa * out * (run / 2)), run + 1.2, H + 0.6, 0.4, a, undefined, 0.5); }   // wing walls
    }
    // 1907 Traffic Bridge: 4 camelback through-truss spans (Parker-style), steel
    if (truss) {
      const tot = []; let s = 0; tot.push(0);
      for (let i = 1; i < pts.length; i++) { s += Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y); tot.push(s); }
      const L = s, at = d => { let i = 1; while (i < tot.length - 1 && tot[i] < d) i++; const t = (d - tot[i - 1]) / ((tot[i] - tot[i - 1]) || 1), a = pts[i - 1], c = pts[i]; const zz0 = a.z - dropAt(tot[i - 1]), zz1 = c.z - dropAt(tot[i]); return { x: a.x + (c.x - a.x) * t, y: a.y + (c.y - a.y) * t, z: zz0 + (zz1 - zz0) * t + dropAt(d), dx: c.x - a.x, dy: c.y - a.y }; };
      const spans = 4, panels = 8;
      for (let sp = 0; sp < spans; sp++) {
        const s0 = L * sp / spans + 1.5, s1 = L * (sp + 1) / spans - 1.5;
        for (const side of [-1, 1]) {
          const node = (k, top) => { const d = s0 + (s1 - s0) * k / panels; const p = at(d); const l = Math.hypot(p.dx, p.dy) || 1; const ox = -p.dy / l * side * (w / 2 + 0.2), oy = p.dx / l * side * (w / 2 + 0.2); const t = k / panels; const hh = top ? (k === 0 || k === panels ? 0.2 : 5.0 + 2.8 * Math.sin(Math.PI * t)) : -0.2; return V(p.x + ox, p.y + oy, p.z + hh); };
          for (let k = 0; k < panels; k++) {
            steel.beam(node(k, false), node(k + 1, false), 0.35);
            if (k > 0) steel.beam(node(k, true), node(k + 1 < panels ? k + 1 : k, true), 0.4);
            steel.beam(node(k === 0 ? 0 : k, k === 0 ? false : false), node(k, true), 0.25);
            const mid = panels / 2;
            if (k < mid) steel.beam(node(k + 1, false), node(k === 0 ? 0 : k, k === 0 ? false : true), 0.2); else steel.beam(node(k, false), node(k + 1 === panels ? panels : k + 1, k + 1 === panels ? false : true), 0.2);
          }
          steel.beam(node(0, false), node(1, true), 0.45); steel.beam(node(panels, false), node(panels - 1, true), 0.45);
          steel.beam(node(panels, false), node(panels, true), 0.25);
          // summer-2007 decorative programmable LED strands along each arch (top chord); colour stored = (position along span, span, side)
          if (sp === 0 || sp === spans - 1) for (let k = 1; k < panels - 1; k++) { const c = new THREE.Color(k / panels, sp / spans, side > 0 ? 1 : 0); led.beam(node(k, true).add(new THREE.Vector3(0, 0.28, 0)), node(k + 1, true).add(new THREE.Vector3(0, 0.28, 0)), 0.12, c); }
        }
        // deck lamp posts lining both sides (period lamp standards)
        for (let k = 0; k <= 3; k++) for (const side of [-1, 1]) {
          const d = s0 + (s1 - s0) * (k + 0.5) / 4, p = at(d), l = Math.hypot(p.dx, p.dy) || 1, ox = -p.dy / l * side * (w / 2 - 0.4), oy = p.dx / l * side * (w / 2 - 0.4);
          steel.beam(V(p.x + ox, p.y + oy, p.z), V(p.x + ox, p.y + oy, p.z + 4.2), 0.14);
          if (sp === 0 || sp === spans - 1) lampHeads.box(p.x + ox, p.z + 4.35, -(p.y + oy), 0.42, 0.5, 0.42, 0, new THREE.Color(1, 0.85, 0.55)); else steel.box(p.x + ox, p.z + 4.35, -(p.y + oy), 0.42, 0.5, 0.42, 0);
        }
        // top lateral struts between the two trusses
        for (let k = 1; k < panels; k++) {
          const d = s0 + (s1 - s0) * k / panels, p = at(d), l = Math.hypot(p.dx, p.dy) || 1, t = k / panels, hh = 5.0 + 2.8 * Math.sin(Math.PI * t);
          const ox = -p.dy / l * (w / 2 + 0.2), oy = p.dx / l * (w / 2 + 0.2);
          steel.beam(V(p.x + ox, p.y + oy, p.z + hh), V(p.x - ox, p.y - oy, p.z + hh), 0.2);
          if (k % 2) steel.beam(V(p.x + ox, p.y + oy, p.z + hh), V(p.x - ox, p.y - oy, p.z + hh - 1.2), 0.12);
        }
      }
    }
  }
  // the sunken west-middle span: one torn truss panel leans half out of the water off the pad's downtown edge (user t364u: the beam
  // that hasn't fully sunk), a stub of its deck still resting on the pad edge
  { const tb = S.bridges.find(b => b.k === 'truss1907'), P = tb?.__pad; if (P) { const ca = Math.cos(P.a), sa = Math.sin(P.a), at = (u, v, z) => V(P.x + ca * u - sa * v, P.y + sa * u + ca * v, z);
    for (const v of [-4.2, 4.2]) { steel.beam(at(3.0, v, P.z + 0.15), at(15, v * 1.15, -2.6), 0.42); steel.beam(at(4.5, v, P.z + 0.15), at(7.5, v * 1.05, 3.6), 0.3); steel.beam(at(7.5, v * 1.05, 3.6), at(13, v * 1.12, 1.2), 0.38); steel.beam(at(9.5, v * 1.08, P.z - 0.4), at(10, v * 1.08, 2.8), 0.22); }
    steel.beam(at(7.5, -4.4, 3.6), at(7.5, 4.4, 3.6), 0.2); conc.box(P.x + ca * 3.6, P.z + 0.02, -(P.y + sa * 3.6), 3.0, 0.3, 7.6, P.a - 0.08, undefined, 1 / 3); } }
  const grp = new THREE.Group();
  const add = (geo, map, tint, snow) => { const g = geo.build(); if (!g) return; const m = new THREE.Mesh(g, psxMaterial({ map, tint, snow })); m.frustumCulled = false; grp.add(m); };
  add(conc, T.bridge_concrete); add(steel, T.steel, 0x8e9a94, 0.3); add(asph, T.asphalt);
  for (const [geo, tint] of [[kit, 0xd0ccc4], [soff, 0x7a7670], [pave, 0xb0aca2]]) { const g = geo.build(); if (!g) continue; const m = new THREE.Mesh(g, psxMaterial({ map: T.bridge_concrete, tint, side: THREE.DoubleSide })); m.frustumCulled = false; grp.add(m); }
  const lg = led.build(); if (lg) { const m = new THREE.Mesh(lg, ledMaterial()); m.frustumCulled = false; m.renderOrder = 2; grp.add(m); }
  const hg = lampHeads.build(); if (hg) { const m = new THREE.Mesh(hg, glowMaterial()); m.frustumCulled = false; grp.add(m); }
  return grp;
}

// ---------- trees: bare autumn cards + trunks (instanced) ----------
const SPECIES = { elm: { w: 15, h: 17, tr: 0.34 }, ash: { w: 11, h: 13, tr: 0.26 }, poplar: { w: 9, h: 19, tr: 0.3 }, shrub: { w: 3.5, h: 3.2, tr: 0.06 }, spruce: { w: 6.5, h: 14, tr: 0.2 } };
// Late-November trees: bare procedural elm/ash/poplar/shrub (tools/make_bare_trees.py) as real 3D branches near the camera,
// crossed billboards of the same trees (rendered with full twigs + a few lingering leaves) further out. Spruce: billboards.
export function buildTrees(S, T, colliders, playBox, protos = null, cards = {}) {
  const grp = new THREE.Group(); const byS = {};
  for (const t of S.trees) (byS[t[3]] ||= []).push(t);
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), ZERO = new THREE.Matrix4().makeScale(0, 0, 0);
  const lod = { cell: 40, grid: new Map(), near: [], bb: {} };
  const barkMat = psxMaterial({ map: T.bark_dead || T.bark, tint: 0x8a8278, side: THREE.DoubleSide });
  for (const [sp, list] of Object.entries(byS)) {
    const D = SPECIES[sp] || SPECIES.ash, C = cards[sp];
    const cw = C || D.w, ch = C || D.h;
    const planes = [];
    for (let k = 0; k < 2; k++) planes.push(new THREE.PlaneGeometry(cw, ch).translate(0, ch / 2 - (C ? 0.05 : 0), 0).rotateY(k * Math.PI / 2 + 0.3));
    const card = mergeGeometries(planes);
    const mat = psxMaterial({ map: T['tree_' + sp], alphaTest: 0.35, side: THREE.DoubleSide, foliage: true });
    const im = new THREE.InstancedMesh(card, mat, list.length);
    const mats = [];
    list.forEach((t, i) => {
      const s = t[4]; q.setFromEuler(e.set(0, t[5] * Math.PI / 180, 0));
      m4.compose(V(t[0], t[1], t[2] - 0.1), q, new THREE.Vector3(s, s, s)); im.setMatrixAt(i, m4); mats.push(m4.clone());
      if (D.tr > 0.1 && playBox(t[0], t[1])) colliders.addCircle(t[0], t[1], D.tr * s + 0.1);
      if (protos && protos[sp]) { const k = lod.grid, key = Math.floor(t[0] / lod.cell) * 100003 + Math.floor(t[1] / lod.cell); (k.get(key) || k.set(key, []).get(key)).push({ sp, i, t, v: t[5] % protos[sp].length }); }
    });
    im.frustumCulled = false; grp.add(im); lod.bb[sp] = { im, mats };
    if (sp !== 'spruce' && !(protos && protos[sp])) { // fallback trunk
      const tm = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.6, 1, 1, 5, 1, true).translate(0, 0.5, 0), barkMat, list.length);
      list.forEach((t, i) => { const s = t[4]; m4.compose(V(t[0], t[1], t[2] - 0.2), q.identity(), new THREE.Vector3(D.tr * s, D.h * 0.32 * s, D.tr * s)); tm.setMatrixAt(i, m4); }); tm.frustumCulled = false; grp.add(tm);
    }
  }
  // near pools
  const CAP = 160; lod.pool = {};
  if (protos) for (const sp in protos) protos[sp].forEach((geo, v) => { const m = new THREE.InstancedMesh(geo, barkMat, CAP); m.count = 0; m.frustumCulled = false; grp.add(m); lod.pool[sp + v] = m; });
  lod.R = 62; lod.last = null;
  grp.userData.update = (cx, cy) => {
    if (!protos) return;
    if (lod.last && Math.hypot(cx - lod.last[0], cy - lod.last[1]) < 4) return; lod.last = [cx, cy];
    for (const n of lod.near) { const B = lod.bb[n.sp]; B.im.setMatrixAt(n.i, B.mats[n.i]); B.im.instanceMatrix.needsUpdate = true; }
    lod.near = []; const cnt = {};
    for (const k in lod.pool) lod.pool[k].count = 0;
    const r = Math.ceil(lod.R / lod.cell), ci = Math.floor(cx / lod.cell), cj = Math.floor(cy / lod.cell);
    for (let i = ci - r; i <= ci + r; i++) for (let j = cj - r; j <= cj + r; j++) for (const n of lod.grid.get(i * 100003 + j) || []) {
      const d = Math.hypot(n.t[0] - cx, n.t[1] - cy); if (d > lod.R) continue;
      const pk = n.sp + n.v, pm = lod.pool[pk]; if (!pm || pm.count >= CAP) continue;
      const s = n.t[4]; q.setFromEuler(e.set(0, n.t[5] * Math.PI / 180, 0)); m4.compose(V(n.t[0], n.t[1], n.t[2] - 0.15), q, new THREE.Vector3(s, s, s));
      pm.setMatrixAt(pm.count++, m4); pm.instanceMatrix.needsUpdate = true;
      const B = lod.bb[n.sp]; B.im.setMatrixAt(n.i, ZERO); B.im.instanceMatrix.needsUpdate = true; lod.near.push(n);
    }
  };
  return grp;
}

// ---------- props: street lights, benches, barriers, caution tape, parked cars ----------
export function buildProps(S, ground, T, colliders, carProto) {
  const grp = new THREE.Group();
  const wood = new Geo(false, true), metal = new Geo(false, true), conc = new Geo(), saw = new Geo(), sign = new Geo(), tape = new Geo(), benchG = new Geo();
  const pole = new THREE.Color(0.42, 0.34, 0.26), green = new THREE.Color(0.24, 0.36, 0.27), grey = new THREE.Color(0.55, 0.57, 0.58), orange = new THREE.Color(0.95, 0.45, 0.1);
  const lens = new Geo(false, true), sodium = new THREE.Color(1.0, 0.62, 0.22), lamps = [];
  for (const p of S.props) {
    if (p[0] !== 'light') continue;
    const [, x, y, z, ang, gf] = p; const a = ang * Math.PI / 180, gs = gf === 'g';   // m20: 'g' = green steel pole + arm (Nutana/Broadway 2009 refs; tools/m20_green_poles.py)
    if (gs) metal.box(x, z + 4.5, -y, 0.24, 9, 0.24, 0, green); else wood.box(x, z + 4.5, -y, 0.28, 9, 0.28, 0, pole);
    const hx = x - Math.sin(a) * 1.6, hy = y + Math.cos(a) * 1.6;   // arm reaches over the street
    metal.beam(V(x, y, z + 8.2), V(hx, hy, z + 8.6), 0.1, gs ? green : grey); metal.box(hx, z + 8.5, -hy, 0.5, 0.18, 0.3, -a, grey);
    lens.box(hx, z + 8.39, -hy, 0.42, 0.05, 0.22, -a, sodium); lamps.push({ x: hx, y: hy, z: z + 8.3 });   // high-pressure sodium cobra head
    colliders.addCircle(x, y, 0.25);
  }
  { const lg = lens.build(); if (lg) { const m = new THREE.Mesh(lg, glowMaterial()); m.frustumCulled = false; m.visible = false; m.name = 'sodium'; grp.add(m); grp.userData.lens = m; } }
  grp.userData.lamps = lamps;
  for (const [x, y, ang] of S.benches) {
    const a = ang * Math.PI / 180, z = ground.at(x, y);
    benchG.box(x, z + 0.45, -y, 1.8, 0.08, 0.45, a, undefined, 1); benchG.box(x - Math.sin(a) * 0.22, z + 0.75, -(y + Math.cos(a) * 0.22), 1.8, 0.35, 0.06, a, undefined, 1);
    for (const s of [-0.75, 0.75]) benchG.box(x + Math.cos(a) * s, z + 0.22, -(y + Math.sin(a) * s), 0.08, 0.44, 0.45, a, undefined, 1);
    colliders.addBox(x, y, 1.8, 0.5, a, { zTop: z + 0.5, kind: 'bench' }); colliders.addPlatform(boxPlatform(x, y, 1.8, 0.45, a, z + 0.49));
  }
  for (const b of S.barriers) {
    const a = b.a * Math.PI / 180, cx = Math.cos(a + Math.PI / 2), cy = Math.sin(a + Math.PI / 2);
    if (b.t === 'jersey') {
      const n = Math.max(1, Math.round(b.w / 3));
      for (let i = 0; i < n; i++) {
        const s = -b.w / 2 + (i + 0.5) * b.w / n, x = b.x + cx * s, y = b.y + cy * s, z = ground.at(x, y);
        conc.box(x, z + 0.2, -y, 0.6, 0.4, b.w / n - 0.1, a, undefined, 0.5); conc.box(x, z + 0.6, -y, 0.25, 0.42, b.w / n - 0.1, a, undefined, 0.5);
      }
    } else {
      const z = ground.at(b.x, b.y);
      saw.box(b.x, z + 0.95, -b.y, 0.1, 0.3, b.w * 0.7, a, undefined, 0.33);
      for (const s of [-1, 1]) { const x = b.x + cx * s * b.w * 0.32, y = b.y + cy * s * b.w * 0.32; metal.beam(V(x, y, z), V(x, y, z + 1.1), 0.08, orange); }
      sign.box(b.x, z + 1.55, -b.y, 0.05, 0.6, 1.2, a, undefined, 1);
    }
  }
  for (const t of S.tapes) {   // caution tape across the Buckwold walkway entrance
    const a = t.a * Math.PI / 180, cx = Math.cos(a + Math.PI / 2), cy = Math.sin(a + Math.PI / 2), hw = t.w / 2;
    const p0 = [t.x - cx * hw, t.y - cy * hw], p1 = [t.x + cx * hw, t.y + cy * hw];
    colliders?.addSeg(p0, p1, { zTop: ground.at(t.x, t.y) + 1.15, kind: 'fence', thin: true });
    for (const p of [p0, p1, [t.x, t.y]]) { const z = ground.at(p[0], p[1]); metal.beam(V(p[0], p[1], z), V(p[0], p[1], z + 1.1), 0.07, orange); metal.box(p[0], z + 0.15, -p[1], 0.35, 0.3, 0.35, 0, orange); }
    for (const hgt of [0.55, 1.0]) {
      const z0 = ground.at(...p0) + hgt, z1 = ground.at(...p1) + hgt, zm = (z0 + z1) / 2 - 0.08, m = [t.x, t.y];
      for (const [A, B, za, zb] of [[p0, m, z0, zm], [m, p1, zm, z1]]) {
        const L = Math.hypot(B[0] - A[0], B[1] - A[1]);
        tape.quad(V(A[0], A[1], za - 0.05), V(B[0], B[1], zb - 0.05), V(B[0], B[1], zb + 0.05), V(A[0], A[1], za + 0.05), [0, 0, L / 1.6, 0, L / 1.6, 1, 0, 1]);
      }
    }
  }
  const add = (geo, opts) => { const g = geo.build(); if (!g) return null; const m = new THREE.Mesh(g, psxMaterial(opts)); m.frustumCulled = false; grp.add(m); return m; };
  add(wood, { map: T.bark, vertexColors: true }); add(metal, { vertexColors: true }); add(conc, { map: T.jersey }); add(saw, { map: T.sawhorse }); add(sign, { map: T.sign_closed });
  add(tape, { map: T.caution, side: THREE.DoubleSide, wave: true }); add(benchG, { map: T.planks || T.bark, tint: 0x9a7a58 });
  // parked 2000s cars (polypizza CC0 car, instanced, tinted)
  if (carProto) {
    const cars = S.props.filter(p => p[0] === 'car');
    const palette = [0xb02828, 0x4060a0, 0xf0f0e8, 0x55575c, 0xa0a6aa, 0x5a7a5a, 0xb09a70, 0xd8dce0].map(c => new THREE.Color(c));
    const im = new THREE.InstancedMesh(carProto.geometry, psxMaterial({ map: carProto.map, vertexColors: true, env: 0.4 }), cars.length);   // m62 paint env
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion();
    cars.forEach((c, i) => {
      const [, x, y, z, ang, col] = c; q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), ang * Math.PI / 180 + carProto.yaw);
      m4.compose(V(x, y, ground.at(x, y) + 0.1), q, new THREE.Vector3(1, 1, 1).multiplyScalar(carProto.scale)); im.setMatrixAt(i, m4); im.setColorAt(i, palette[col % palette.length]);
      const gz = ground.at(x, y); colliders.addBox(x, y, 4.6, 1.9, ang * Math.PI / 180, { zTop: gz + 1.5, kind: 'car' }); colliders.addPlatform(boxPlatform(x, y, 4.2, 1.7, ang * Math.PI / 180, gz + 1.45));
    });
    im.frustumCulled = false; grp.add(im);
  }
  return grp;
}

// ---------- river ice sheet + floating pans in the leads ----------
export function buildRiver(S, T) {
  const r = S.meta.region, grp = new THREE.Group();
  const X = S.meta.waterExt || [r[0] - 1000, r[1] - 1000, r[2] + 1000, r[3] + 1000];
  const g = new THREE.PlaneGeometry(X[2] - X[0], X[3] - X[1], 160, 160).rotateX(-Math.PI / 2).translate((X[0] + X[2]) / 2, 0.02, -(X[1] + X[3]) / 2);
  const m = new THREE.Mesh(g, riverMaterial(T, S.meta)); m.frustumCulled = false; grp.add(m);
  const pans = new Geo();
  for (const [x, y, s, a] of S.pans) {
    const n = 7, pts = []; for (let k = 0; k < n; k++) { const t = k / n * Math.PI * 2 + a; const rr = s * (0.7 + hash(Math.floor(x * 13 + k)) * 0.5); pts.push(V(x + Math.cos(t) * rr, y + Math.sin(t) * rr, 0.12)); }
    const c = V(x, y, 0.14);
    for (let k = 0; k < n; k++) pans.triangle(c, pts[k], pts[(k + 1) % n], [0.5, 0.5, Math.random(), Math.random(), Math.random(), Math.random()]);
  }
  const pg = pans.build(); if (pg) { const pm = new THREE.Mesh(pg, psxMaterial({ map: T.ice, tint: 0xf2f4f6 })); pm.frustumCulled = false; grp.add(pm); }
  return grp;
}

// ---------- sky dome (overcast November, from Poly Haven kloppenheim_02 CC0) ----------
export function buildSky(T) {
  // Overcast autumn day (texture) cross-fading into a clear, dark night: no city light pollution after the outbreak, so a dense
  // starfield, a faint Milky Way and the aurora borealis (layered noise ribbons, additive, low in the north, sometimes overhead).
  const g = new THREE.SphereGeometry(4500, 32, 16);
  const m = new THREE.ShaderMaterial({
    uniforms: { map: { value: T.sky }, uFogC: { value: new THREE.Color(0.7, 0.72, 0.74) }, uNight: { value: 0 }, uTime: { value: 0 }, uAur: { value: 1 }, uDusk: { value: 0 }, uSunD: { value: new THREE.Vector3(0, 1, 0) }, uMoonD: { value: new THREE.Vector3(0, -1, 0) }, uPhase: { value: 0.6 } }, side: THREE.BackSide, depthWrite: false,
    vertexShader: 'varying vec3 vD; void main(){ vD = position; vec4 p = projectionMatrix * modelViewMatrix * vec4(position,1.0); gl_Position = p.xyww; }',
    fragmentShader: /* glsl */`uniform sampler2D map; uniform vec3 uFogC; uniform float uNight, uTime, uAur, uDusk, uPhase; uniform vec3 uSunD, uMoonD; varying vec3 vD;
      float h31(vec3 p){ p = fract(p * 0.1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }
      float h21(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float n2(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h21(i), h21(i + vec2(1,0)), f.x), mix(h21(i + vec2(0,1)), h21(i + vec2(1,1)), f.x), f.y); }
      float fbm(vec2 p){ float a = 0.5, s = 0.0; for (int i = 0; i < 4; i++) { s += a * n2(p); p = p * 2.03 + 7.1; a *= 0.5; } return s; }
      float stars(vec3 d, float k, float thr, float sz){ vec3 p = d * k, c = floor(p); float h = h31(c); if (h < thr) return 0.0;
        vec3 o = vec3(h31(c + 3.1), h31(c + 7.7), h31(c + 1.3)) * 0.6 + 0.2; float r = length(fract(p) - o);
        float tw = 0.75 + 0.25 * sin(uTime * (1.5 + h * 4.0) + h * 40.0); return smoothstep(sz, 0.0, r) * (h - thr) / (1.0 - thr) * tw; }
      void main(){ vec3 d = normalize(vD); float u = atan(d.z, d.x) / 6.2831853 + 0.5; float v = asin(clamp(d.y,-1.0,1.0)) / 3.14159265 + 0.5;
        /* M12 (user t386/t387u: brighter overcast November day, Silent Hill haze): procedural cloud deck instead of the dark sky.png dome.
           Layered fbm on a flat cloud plane: pale grey-white base, darker rolling underbellies, a brighter sun patch; melts into the fog
           colour at the horizon so the fog wall and the sky are one haze. */
        /* m25 sky (user t421u 'next step & beyond'): late-November graded sky + stratocumulus deck with gaps and sunlit edges, so the
           low sun disc, halo and post rays read against it. Warm pale gold near the sun, steel blue-grey aloft, cooler opposite. */
        vec2 cp = d.xz / (max(d.y, 0.0) + 0.10); float sdu = max(dot(d, uSunD), 0.0); float up = smoothstep(0.0, 0.40, max(d.y, 0.0));
        vec2 hz0 = normalize(d.xz + 1e-4), sz0 = normalize(uSunD.xz + 1e-4); float toS = dot(hz0, sz0) * 0.5 + 0.5;
        vec3 sky = mix(vec3(0.74, 0.77, 0.80), vec3(0.42, 0.52, 0.66), up);                          // pale horizon -> steel blue aloft
        sky = mix(sky * vec3(0.93, 0.97, 1.04), sky, toS);                                           // cooler opposite the sun
        sky = mix(sky, vec3(0.96, 0.86, 0.66), pow(sdu, 10.0) * 0.6);               // warm pale gold around the low sun
        vec2 dr = vec2(uTime * 0.0035, uTime * 0.0012), so = normalize(uSunD.xz + 1e-4) * 0.22;
        float f1 = fbm(cp * 1.6 + dr), f2 = fbm(cp * 4.2 - dr * 1.7 + 4.2), fs = fbm((cp + so) * 1.6 + dr);
        float cov = smoothstep(0.36, 0.56, f1 * 0.7 + f2 * 0.3) * (1.0 - smoothstep(0.0, 0.55, uNight));   // user t422u: the deck clears as night falls, so stars + aurora are never covered                                    // stratocumulus cells with gaps
        float thick = smoothstep(0.46, 0.72, f1 * 0.8 + f2 * 0.2);                                                     // darker, denser cores
        vec3 cloud = mix(vec3(0.72, 0.73, 0.76), vec3(0.42, 0.44, 0.50), thick) * (0.90 + 0.16 * f2);
        float edge = clamp((f1 - fs) * 4.0, 0.0, 1.0) * (1.0 - thick);                                // side facing the sun = silver lining
        cloud += vec3(1.0, 0.90, 0.70) * edge * (0.18 + 0.75 * pow(sdu, 4.0));
        cloud += vec3(0.95, 0.85, 0.66) * pow(sdu, 8.0) * 0.22 * (1.0 - thick);                      // backlit thin cloud glows warm near the sun
        vec3 c = mix(sky, cloud, cov * (0.70 + 0.30 * up));                                          // deck thins toward the horizon haze
        c = mix(uFogC, c, smoothstep(0.0, 0.07, max(d.y, 0.0)));
        float sd = sdu, vis = smoothstep(-0.05, 0.03, uSunD.y), thru = 1.0 - cov * mix(0.35, 0.85, thick);
        c += vec3(1.0, 0.96, 0.86) * smoothstep(0.99989, 0.99994, sd) * 1.2 * thru * vis;            // sun disc (crisp in gaps, softened behind cloud)
        c += vec3(1.0, 0.86, 0.62) * (pow(sd, 900.0) * 0.40 + pow(sd, 60.0) * 0.12) * mix(1.0, thru, 0.5) * vis;   // halo
        c = min(c, vec3(1.0));
        vec2 hz = normalize(d.xz + 1e-4), sz = normalize(uSunD.xz + 1e-4);
        c = mix(c, vec3(0.92, 0.55, 0.38), uDusk * exp(-max(d.y, 0.0) * 7.0) * (0.25 + 0.75 * max(dot(hz, sz), 0.0)) * 0.7);   // dusk/dawn glow toward the sun
        if (uNight > 0.001) {
          float e = max(d.y, 0.0);
          vec3 n = mix(vec3(0.035, 0.045, 0.07), vec3(0.008, 0.012, 0.03), smoothstep(0.0, 0.5, e));          // dark blue, faint horizon glow
          vec3 mwN = normalize(vec3(0.45, 0.35, 0.82)); float mw = exp(-pow(dot(d, mwN) / 0.16, 2.0));         // Milky Way band
          float mwn = fbm(vec2(atan(d.z, d.x) * 6.0, d.y * 8.0));
          n += vec3(0.05, 0.05, 0.065) * mw * smoothstep(0.35, 0.8, mwn);
          float st = stars(d, 260.0, 0.93 - mw * 0.05, 0.42) * 0.55 + stars(d, 90.0, 0.985, 0.32) * 1.3;   // dense dim layer + a few bright ones
          n += vec3(0.85, 0.88, 1.0) * st * smoothstep(0.0, 0.08, e);
          // aurora: stacked noise ribbons projected on rising planes; north = -z
          vec3 aur = vec3(0.0); vec2 q = d.xz / (d.y + 0.07);
          for (int i = 0; i < 12; i++) { float fi = float(i), hh = 1.0 + fi * 0.11; vec2 p = q * hh;
            float w = fbm(vec2(p.x * 0.28 + uTime * 0.012, fi * 0.05 + uTime * 0.004));
            float band = exp(-pow((p.y + 2.3 + (w - 0.5) * 3.0) * 1.15, 2.0));                                 // low northern curtain
            float over = exp(-pow((p.y + 0.35 + (w - 0.5) * 2.2) * 1.6, 2.0)) * (0.35 + 0.35 * sin(uTime * 0.017));   // sometimes overhead
            float streak = 0.45 + 0.55 * n2(vec2(p.x * 7.0 + uTime * 0.25 + w * 4.0, fi * 0.3));
            vec3 col = mix(vec3(0.12, 1.0, 0.42), vec3(0.85, 0.3, 0.95), smoothstep(5.0, 11.0, fi));
            aur += col * (band + over * smoothstep(0.25, 0.6, e)) * streak * (1.0 - fi / 13.0) * 0.085; }
          n += aur * uAur * smoothstep(0.0, 0.1, d.y);
          n = mix(n, vec3(0.32, 0.2, 0.25), uDusk * exp(-e * 6.0) * 0.5 * max(dot(normalize(d.xz + 1e-4), normalize(uSunD.xz + 1e-4)), 0.0));
          c = mix(c, n, uNight);
        }
        // moon: its own arc + phase (lit hemisphere toward the sun's side), visible day and night
        float md = dot(d, uMoonD), mr = 0.022;
        if (md > cos(mr) && uMoonD.y > -0.03) { vec3 ax = normalize(cross(uMoonD, vec3(0.0, 1.0, 0.0))), ay = cross(ax, uMoonD); vec2 q2 = vec2(dot(d, ax), dot(d, ay)) / sin(mr);
          float rr = dot(q2, q2); if (rr < 1.0) { vec3 nm = vec3(q2, sqrt(1.0 - rr)); float ph = uPhase * 6.2831853; vec3 L = vec3(sin(ph), 0.0, -cos(ph));
            float lit = smoothstep(-0.04, 0.08, dot(nm, L)); float mare = 0.82 + 0.18 * n2(q2 * 3.0 + 4.0);
            c = mix(c, vec3(0.92, 0.93, 0.88) * mare, lit * mix(0.35, 1.0, uNight)); } }
        c += vec3(0.6, 0.65, 0.7) * pow(max(md, 0.0), 300.0) * 0.25 * uNight * sin(uPhase * 3.14159);
        // Silent-Hill haze: the horizon dissolves into the world fog; overhead stays clear (stars/aurora read at night)
        float hz2 = 1.0 - smoothstep(-0.02, mix(0.15, 0.22, uNight), d.y);   // m25: thinner day haze so the low sun + graded sky read
        c = mix(c, uFogC, hz2);
        gl_FragColor = vec4(c, 1.0); }`,
  });
  const s = new THREE.Mesh(g, m); s.frustumCulled = false; s.renderOrder = -1; s.userData.u = m.uniforms; return s;
}

// ---------- collision world (2D segments + circles), spatial hash ----------
export class Colliders {
  constructor(cell = 8) { this.cell = cell; this.grid = new Map(); }
  _key(i, j) { return i * 73856093 ^ j * 19349663; }
  _add(item, minx, miny, maxx, maxy, grid = this.grid) {
    const c = this.cell;
    for (let i = Math.floor(minx / c); i <= Math.floor(maxx / c); i++) for (let j = Math.floor(miny / c); j <= Math.floor(maxy / c); j++) {
      const k = this._key(i, j); let a = grid.get(k); if (!a) grid.set(k, a = []); a.push(item);
    }
  }
  // opt.zTop: absolute top height of the obstacle (Infinity = unclimbable wall / boundary); opt.kind: building|fence|wall|bench|car|ledge|...
  addSeg(a, b, opt = {}) { this._add({ t: 0, ax: a[0], ay: a[1], bx: b[0], by: b[1], zTop: opt.zTop ?? Infinity, zBot: opt.zBot ?? -Infinity, kind: opt.kind || 'wall', thin: !!opt.thin }, Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.max(a[0], b[0]), Math.max(a[1], b[1])); }
  addRing(r, closed = true, opt = {}) { for (let i = 0; i < r.length - (closed ? 0 : 1); i++) this.addSeg(r[i], r[(i + 1) % r.length], opt); }
  addCircle(x, y, rad, opt = {}) { this._add({ t: 1, x, y, r: rad, zTop: opt.zTop ?? Infinity, kind: opt.kind || 'pole' }, x - rad, y - rad, x + rad, y + rad); }
  addBox(x, y, sx, sy, a, opt = {}) { const c = Math.cos(a), s = Math.sin(a); const P = (u, v) => [x + c * u - s * v, y + s * u + c * v]; this.addRing([P(-sx / 2, -sy / 2), P(sx / 2, -sy / 2), P(sx / 2, sy / 2), P(-sx / 2, sy / 2)], true, opt); }
  query(x, y) { return this.grid.get(this._key(Math.floor(x / this.cell), Math.floor(y / this.cell))) || []; }
  // walkable tops (roofs, car roofs, benches, plinths): {minx,miny,maxx,maxy,h(x,y)->height|null}
  addPlatform(pl) { if (!pl) return; this.pgrid ||= new Map(); this._add(pl, pl.minx, pl.miny, pl.maxx, pl.maxy, this.pgrid); }
  // highest walkable surface at (x,y) not above zMax (terrain included)
  surfaceAt(x, y, zMax, ground) {
    let h = ground.at(x, y); if (!this.pgrid) return h;
    const a = this.pgrid.get(this._key(Math.floor(x / this.cell), Math.floor(y / this.cell))); if (!a) return h;
    for (const pl of a) { if (pl.off || x < pl.minx || x > pl.maxx || y < pl.miny || y > pl.maxy) continue; const z = pl.h(x, y); if (z != null && z <= zMax && z > h) h = z; }
    return h;
  }
  _skip(o, feetZ, step) { return o.zTop <= feetZ + step || o.zBot > feetZ + 1.9; }   // zBot: obstacles up on a deck don't block the road underneath
  // push a circle out of everything taller than a step above the feet; returns {x,y,item} (null if no hit)
  resolve(p, r, feetZ = -Infinity, step = 0.35) {
    let nx = 0, ny = 0, best = null, bestPush = 0;
    for (let it = 0; it < 3; it++) {
      let hit = false;
      for (const o of this.query(p.x, p.y)) {
        if (this._skip(o, feetZ, step)) continue;
        let cx, cy;
        if (o.t === 0) { const dx = o.bx - o.ax, dy = o.by - o.ay, L2 = dx * dx + dy * dy || 1; let t = ((p.x - o.ax) * dx + (p.y - o.ay) * dy) / L2; t = Math.max(0, Math.min(1, t)); cx = o.ax + dx * t; cy = o.ay + dy * t; }
        else { cx = o.x; cy = o.y; }
        let ex = p.x - cx, ey = p.y - cy, d = Math.hypot(ex, ey), rr = r + (o.t === 1 ? o.r : 0);
        if (d < rr) { if (d < 1e-5) { ex = 1; ey = 0; d = 1; } const push = rr - d; p.x += ex / d * push; p.y += ey / d * push; nx += ex / d; ny += ey / d; hit = true; if (push > bestPush) { bestPush = push; best = o; } }
      }
      if (!hit) break;
    }
    const l = Math.hypot(nx, ny); return l ? { x: nx / l, y: ny / l, item: best } : null;
  }
  // 2D ray against obstacles taller than a step; returns nearest {t, item, x, y, nx, ny}
  probe(x, y, dx, dy, maxd, feetZ = -Infinity, step = 0.35) {
    const seen = new Set(), items = [];
    for (let s = 0; s <= maxd + 1e-6; s += Math.min(this.cell * 0.5, maxd / 2 || 1)) for (const o of this.query(x + dx * s, y + dy * s)) if (!seen.has(o)) { seen.add(o); items.push(o); }
    let best = null;
    for (const o of items) {
      if (this._skip(o, feetZ, step)) continue;
      let t = null, nx = 0, ny = 0;
      if (o.t === 0) {
        const ex = o.bx - o.ax, ey = o.by - o.ay, den = dx * ey - dy * ex; if (Math.abs(den) < 1e-9) continue;
        const tt = ((o.ax - x) * ey - (o.ay - y) * ex) / den, u = ((o.ax - x) * dy - (o.ay - y) * dx) / den;
        if (tt < 0 || tt > maxd || u < 0 || u > 1) continue; t = tt; const L = Math.hypot(ex, ey); nx = -ey / L; ny = ex / L; if (nx * dx + ny * dy > 0) { nx = -nx; ny = -ny; }
      } else {
        const fx = x - o.x, fy = y - o.y, b = fx * dx + fy * dy, c = fx * fx + fy * fy - o.r * o.r, disc = b * b - c; if (disc < 0) continue;
        const tt = -b - Math.sqrt(disc); if (tt < 0 || tt > maxd) continue; t = tt; nx = (x + dx * t - o.x) / o.r; ny = (y + dy * t - o.y) / o.r;
      }
      if (!best || t < best.t) best = { t, item: o, x: x + dx * t, y: y + dy * t, nx, ny };
    }
    return best;
  }
}
// ---------- walkable platform shapes ----------
function inRing(x, y, r) { let c = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++) { const a = r[i], b = r[j]; if ((a[1] > y) !== (b[1] > y) && x < (b[0] - a[0]) * (y - a[1]) / (b[1] - a[1]) + a[0]) c = !c; } return c; }
export function ringPlatform(ring, top, o, roof, pitch) {
  let minx = 1e9, miny = 1e9, maxx = -1e9, maxy = -1e9; for (const [x, y] of ring) { minx = Math.min(minx, x); miny = Math.min(miny, y); maxx = Math.max(maxx, x); maxy = Math.max(maxy, y); }
  const tp = Math.tan(pitch * Math.PI / 180);
  return { minx, miny, maxx, maxy, ring, top, h(x, y) {
    if (!inRing(x, y, ring)) return null; if (!o) return top;
    const dx = x - o.cx, dy = y - o.cy, u = dx * o.ux + dy * o.uy, v = -dx * o.uy + dy * o.ux;
    const g = Math.max(0, o.hv - Math.abs(v)); return top + tp * (roof === 'hip' && o.hu > o.hv ? Math.min(g, Math.max(0, o.hu - Math.abs(u))) : g);
  } };
}
export function boxPlatform(x, y, sx, sy, a, top) {
  const c = Math.cos(a), s = Math.sin(a), R = Math.hypot(sx, sy) / 2;
  return { minx: x - R, miny: y - R, maxx: x + R, maxy: y + R, top, h(px, py) { const dx = px - x, dy = py - y, u = dx * c + dy * s, v = -dx * s + dy * c; return Math.abs(u) <= sx / 2 && Math.abs(v) <= sy / 2 ? top : null; } };
}
// ---------- fences & low walls (OSM + procedural back-lane yard fences), parkour obstacles ----------
function canvasTex(w, h, draw) { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.magFilter = THREE.LinearFilter; return t; }
export function yardTextures(T) {
  T.hedge = canvasTex(128, 128, (g, w, h) => { g.fillStyle = '#9a9288'; g.fillRect(0, 0, w, h); let s = 7; const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < 900; i++) { const x = r() * w, y = r() * h, l = 3 + r() * 9, a = r() * 6.28; g.strokeStyle = `rgba(${40 + r() * 50},${35 + r() * 40},${30 + r() * 30},0.8)`; g.lineWidth = 1; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); g.stroke(); }
    for (let i = 0; i < 260; i++) { g.fillStyle = 'rgba(240,244,248,0.55)'; g.fillRect(r() * w, r() * h * 0.5, 2, 1); } });
  T.garagedoor = canvasTex(128, 64, (g, w, h) => { g.fillStyle = '#e4e1da'; g.fillRect(0, 0, w, h); g.strokeStyle = '#a8a59e'; g.lineWidth = 2;
    for (let y = 1; y < 4; y++) { g.beginPath(); g.moveTo(0, y * h / 4); g.lineTo(w, y * h / 4); g.stroke(); }
    for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) g.strokeRect(x * w / 4 + 5, y * h / 4 + 3, w / 4 - 10, h / 4 - 6);
    g.fillStyle = 'rgba(80,70,60,0.25)'; g.fillRect(0, h - 5, w, 5); g.strokeStyle = '#6a665e'; g.lineWidth = 3; g.strokeRect(1, 1, w - 2, h - 2); });
}
export function buildFences(P, ground, T, colliders) {
  const wood = new Geo(), chain = new Geo(), posts = new Geo(), wall = new Geo();
  for (const f of P.barriers) {
    for (let i = 0; i < f.pts.length - 1; i++) {
      const a = f.pts[i], b = f.pts[i + 1], L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (L < 0.3) continue;
      const za = ground.at(a[0], a[1]), zb = ground.at(b[0], b[1]);
      colliders.addSeg(a, b, { zTop: Math.max(za, zb) + f.h, kind: f.k, thin: true });
      if (f.k === 'wall' || f.k === 'retaining_wall' || f.k === 'planter') {
        const ang = Math.atan2(b[1] - a[1], b[0] - a[0]); const mz = (za + zb) / 2;
        wall.box((a[0] + b[0]) / 2, mz + f.h / 2 - 0.2, -(a[1] + b[1]) / 2, L, f.h + 0.4, 0.3, ang, undefined, 0.5);
        continue;
      }
      const g = f.style === 'chainlink' ? chain : wood;
      const n = Math.max(1, Math.round(L / 2.4));
      for (let k = 0; k < n; k++) {
        const t0 = k / n, t1 = (k + 1) / n, x0 = a[0] + (b[0] - a[0]) * t0, y0 = a[1] + (b[1] - a[1]) * t0, x1 = a[0] + (b[0] - a[0]) * t1, y1 = a[1] + (b[1] - a[1]) * t1;
        const z0 = ground.at(x0, y0), z1 = ground.at(x1, y1), sl = L / n;
        g.quad(V(x0, y0, z0 - 0.05), V(x1, y1, z1 - 0.05), V(x1, y1, z1 + f.h), V(x0, y0, z0 + f.h), [0, 0, sl / 1.2, 0, sl / 1.2, f.h / 1.2, 0, f.h / 1.2]);
        posts.beam(V(x0, y0, z0 - 0.1), V(x0, y0, z0 + f.h + 0.06), f.style === 'chainlink' ? 0.06 : 0.1);
      }
      if (i === f.pts.length - 2) posts.beam(V(b[0], b[1], zb - 0.1), V(b[0], b[1], zb + f.h + 0.06), f.style === 'chainlink' ? 0.06 : 0.1);   // end post once per run (no doubled, z-fighting posts)
      if (f.style === 'chainlink') posts.beam(V(a[0], a[1], za + f.h), V(b[0], b[1], zb + f.h), 0.05);
    }
  }
  // hedges (late Nov: dormant caragana/lilac twig mass, some juniper/cedar green) + yard clutter (inferred, tools/build_lots.py)
  const hedge = new Geo(false, true), cl = new Geo(false, true), C = (h) => new THREE.Color(h);
  for (const h of P.hedges || []) for (let i = 0; i < h.pts.length - 1; i++) {
    const a = h.pts[i], b = h.pts[i + 1], L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (L < 0.5) continue;
    const ang = Math.atan2(b[1] - a[1], b[0] - a[0]), n = Math.max(1, Math.round(L / 3)), green = (Math.abs(a[0] * 7 + a[1] * 3) % 10) < 3;
    for (let k = 0; k < n; k++) {
      const t = (k + 0.5) / n, x = a[0] + (b[0] - a[0]) * t, y = a[1] + (b[1] - a[1]) * t, z = ground.at(x, y), hh = h.h * (0.9 + 0.2 * Math.sin(x * 3.1 + y));
      hedge.box(x, z + hh / 2 - 0.05, -y, L / n + 0.15, hh, 0.85, ang, C(green ? 0x5c6a4a : 0x8a7d6c), 0.6);
    }
    colliders.addSeg(a, b, { zTop: ground.at(a[0], a[1]) + h.h, kind: 'hedge' });
  }
  const BOX = (x, y, dz, sx, sy, sz, a, col) => { const z = ground.at(x, y); cl.box(x, z + dz + sy / 2, -y, sx, sy, sz, a, C(col), 0.5); return z; };
  for (const c of P.clutter || []) {
    const a = c.a * Math.PI / 180, ca = Math.cos(a), sa = Math.sin(a), off = (u, v) => [c.x + ca * u - sa * v, c.y + sa * u + ca * v];
    if (c.t === 'bin') { const z = BOX(c.x, c.y, 0, 0.7, 1.05, 0.6, a, 0x262826); cl.box(c.x, z + 1.08, -c.y, 0.75, 0.06, 0.66, a, C(0x1c1d1c)); colliders.addCircle(c.x, c.y, 0.38, { zTop: z + 1.1, kind: 'bin' }); }
    else if (c.t === 'picnic') { const z = BOX(c.x, c.y, 0.7, 1.9, 0.06, 0.8, a, 0x7a6248); for (const v of [-0.6, 0.6]) { const [x, y] = off(0, v); BOX(x, y, 0.42, 1.9, 0.05, 0.28, a, 0x6e573f); } for (const u of [-0.75, 0.75]) { const [x, y] = off(u, 0); BOX(x, y, 0, 0.08, 0.7, 1.4, a, 0x5e4a36); } colliders.addBox(c.x, c.y, 1.9, 1.6, a, { zTop: z + 0.73, kind: 'table' }); colliders.addPlatform(boxPlatform(c.x, c.y, 1.9, 0.8, a, z + 0.73)); }
    else if (c.t === 'woodpile') { const z = BOX(c.x, c.y, 0, 2.4, 1.0, 0.6, a, 0x6b5a46); BOX(c.x, c.y, 1.0, 2.5, 0.05, 0.7, a, 0x4a5a78); colliders.addBox(c.x, c.y, 2.4, 0.6, a, { zTop: z + 1.05, kind: 'wood' }); colliders.addPlatform(boxPlatform(c.x, c.y, 2.4, 0.6, a, z + 1.05)); }
    else if (c.t === 'trampoline') { const z = BOX(c.x, c.y, 0.85, 3.6, 0.05, 3.6, a, 0x1a1a1a); for (const [u, v] of [[-1.6, -1.6], [1.6, -1.6], [1.6, 1.6], [-1.6, 1.6]]) { const [x, y] = off(u, v); BOX(x, y, 0, 0.06, 0.85, 0.06, a, 0x9aa0a4); } BOX(c.x, c.y, 0.82, 3.8, 0.04, 3.8, a, 0x2c4a8a); colliders.addPlatform(boxPlatform(c.x, c.y, 3.6, 3.6, a, z + 0.9)); }
    else if (c.t === 'bbq') { const z = BOX(c.x, c.y, 0.8, 0.9, 0.35, 0.5, a, 0x1e1e1e); BOX(c.x, c.y, 0, 0.7, 0.8, 0.45, a, 0x55585a); colliders.addBox(c.x, c.y, 0.9, 0.5, a, { zTop: z + 1.15, kind: 'bbq' }); }
    else if (c.t === 'shed') { const z = BOX(c.x, c.y, 0, 2.4, 2.1, 1.8, a, 0x8c7a5e); BOX(c.x, c.y, 2.1, 2.6, 0.12, 2.0, a, 0x4c4440); const [x, y] = off(1.21, 0); BOX(x, y, 0, 0.04, 1.8, 0.9, a + Math.PI / 2, 0xb8b0a0); colliders.addBox(c.x, c.y, 2.4, 1.8, a, { zTop: z + 2.2, kind: 'shed' }); colliders.addPlatform(boxPlatform(c.x, c.y, 2.4, 1.8, a, z + 2.22)); }
    else if (c.t === 'toys') { BOX(c.x, c.y, 0, 0.7, 0.35, 0.45, a, 0xb83a2a); const [x, y] = off(1.0, 0.6); BOX(x, y, 0, 1.2, 0.3, 0.9, a, 0x3a6ab0); }
  }
  const grp = new THREE.Group();
  const add = (geo, opts) => { const g = geo.build(); if (!g) return; const m = new THREE.Mesh(g, psxMaterial(opts)); m.frustumCulled = false; grp.add(m); };
  add(hedge, { map: T.hedge, vertexColors: true }); add(cl, { vertexColors: true });
  add(wood, { map: T.fence_wood, side: THREE.DoubleSide }); add(chain, { map: T.chainlink, alphaTest: 0.03, blend: true, side: THREE.DoubleSide });
  add(posts, { map: T.steel, tint: 0x8a8a84 }); add(wall, { map: T.concrete, tint: 0xc8c4bc });
  return grp;
}

// ---------- emissive materials ----------
// Traffic Bridge 2007 programmable LED strands: colour-cycling chase patterns along each arch (unlit, lightly fogged)
export function ledMaterial() {
  return new THREE.ShaderMaterial({
    uniforms: { uTime: PSX.uniforms.uTime, uFogCol: PSX.uniforms.uFogCol, uFog: PSX.uniforms.uFog },
    vertexColors: true,
    vertexShader: `varying vec3 vC; varying float vD; void main(){ vC = color; vec4 mv = modelViewMatrix * vec4(position,1.0); vD = length(mv.xyz); gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `uniform float uTime; uniform vec3 uFogCol; uniform vec2 uFog; varying vec3 vC; varying float vD;
      vec3 hsv(float h){ vec3 k = clamp(abs(mod(h*6.0+vec3(0.0,4.0,2.0),6.0)-3.0)-1.0, 0.0, 1.0); return k; }
      void main(){
        float mode = mod(floor(uTime / 12.0), 3.0);
        vec3 c;
        if (mode < 0.5) c = hsv(fract(uTime * 0.05 + vC.x * 0.6 + vC.y * 0.25));                 // slow rainbow sweep
        else if (mode < 1.5) c = mix(vec3(0.2,0.45,1.0), vec3(1.0), step(0.75, fract(vC.x * 4.0 - uTime * 0.8)));  // blue with white chase
        else c = hsv(0.08 + 0.05 * sin(uTime)) * (0.6 + 0.4 * sin(uTime * 2.0 + vC.y * 3.0));      // warm pulse
        c *= 1.6;
        gl_FragColor = vec4(mix(c, uFogCol, smoothstep(uFog.x * 3.0, uFog.y * 2.5, vD) * 0.7), 1.0);
      }`,
  });
}
export function glowMaterial() {
  return new THREE.ShaderMaterial({
    uniforms: { uFogCol: PSX.uniforms.uFogCol, uFog: PSX.uniforms.uFog }, vertexColors: true,
    vertexShader: `varying vec3 vC; varying float vD; void main(){ vC = color; vec4 mv = modelViewMatrix * vec4(position,1.0); vD = length(mv.xyz); gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `uniform vec3 uFogCol; uniform vec2 uFog; varying vec3 vC; varying float vD; void main(){ gl_FragColor = vec4(mix(vC * 1.5, uFogCol, smoothstep(uFog.x * 3.0, uFog.y * 2.5, vD) * 0.7), 1.0); }`,
  });
}

// ---------- yards: garage aprons to the back lane, front walks + steps to the street (inferred from OSM garages/houses + road graph) ----------
export function buildYards(S, ground, T, colliders, playBox) {
  const segs = [], cell = 20, grid = new Map(), key = (i, j) => i * 92821 + j;
  for (const r of S.roads) {
    if (r.br || r.tu || !['alley', 'service', 'residential', 'tertiary', 'secondary', 'unclassified', 'living_street'].includes(r.k)) continue;
    for (let i = 0; i < r.pts.length - 1; i++) {
      const a = r.pts[i], b = r.pts[i + 1], sg = { a, b, k: r.k, w: r.w || 6 };
      for (let x = Math.floor(Math.min(a[0], b[0]) / cell); x <= Math.floor(Math.max(a[0], b[0]) / cell); x++) for (let y = Math.floor(Math.min(a[1], b[1]) / cell); y <= Math.floor(Math.max(a[1], b[1]) / cell); y++) { const k = key(x, y); (grid.get(k) || grid.set(k, []).get(k)).push(sg); }
    }
  }
  const nearest = (x, y, kinds, maxd) => {
    let best = null; const ci = Math.floor(x / cell), cj = Math.floor(y / cell);
    for (let i = ci - 1; i <= ci + 1; i++) for (let j = cj - 1; j <= cj + 1; j++) for (const s of grid.get(key(i, j)) || []) {
      if (!kinds.includes(s.k)) continue; const dx = s.b[0] - s.a[0], dy = s.b[1] - s.a[1], L2 = dx * dx + dy * dy || 1; let t = ((x - s.a[0]) * dx + (y - s.a[1]) * dy) / L2; t = Math.max(0, Math.min(1, t));
      const px = s.a[0] + dx * t, py = s.a[1] + dy * t, d = Math.hypot(x - px, y - py); if (d < maxd && (!best || d < best.d)) best = { d, px, py, s };
    }
    return best;
  };
  const conc = new Geo(), steps = new Geo(), porch = new Geo(), trim = new Geo(), gdoor = new Geo();
  const strip = (x0, y0, x1, y1, w, lift = 0.05) => {   // draped strip from (x0,y0) to (x1,y1)
    const L = Math.hypot(x1 - x0, y1 - y0); if (L < 0.4) return; const n = Math.max(1, Math.ceil(L / 2)), nx = -(y1 - y0) / L * w / 2, ny = (x1 - x0) / L * w / 2;
    for (let k = 0; k < n; k++) {
      const t0 = k / n, t1 = (k + 1) / n, ax = x0 + (x1 - x0) * t0, ay = y0 + (y1 - y0) * t0, bx = x0 + (x1 - x0) * t1, by = y0 + (y1 - y0) * t1;
      const z = (x, y) => ground.at(x, y) + lift;
      conc.quad(V(ax - nx, ay - ny, z(ax - nx, ay - ny)), V(bx - nx, by - ny, z(bx - nx, by - ny)), V(bx + nx, by + ny, z(bx + nx, by + ny)), V(ax + nx, ay + ny, z(ax + nx, ay + ny)), [0, t0 * L / 2, w / 2, t0 * L / 2, w / 2, t1 * L / 2, 0, t1 * L / 2]);
    }
  };
  for (const b of S.buildings) {
    if (b.f.length < 3 || !playBox(b.f[0][0], b.f[0][1])) continue;
    if (b.k !== 'garage' && b.k !== 'house') continue;
    const o = obb(b.f); if (!o) continue;
    const sides = [[o.hu, 0, o.ux, o.uy, o.hv], [-o.hu, 0, -o.ux, -o.uy, o.hv], [0, o.hv, -o.uy, o.ux, o.hu], [0, -o.hv, o.uy, -o.ux, o.hu]];
    const kinds = b.k === 'garage' ? ['alley', 'service'] : ['residential', 'tertiary', 'secondary', 'unclassified', 'living_street'];
    const near = nearest(o.cx, o.cy, kinds, b.k === 'garage' ? 18 : 40); if (!near) continue;
    // side facing the road
    let best = null; for (const sd of sides) { const mx = o.cx + o.ux * sd[0] - o.uy * sd[1], my = o.cy + o.uy * sd[0] + o.ux * sd[1]; const dot = (near.px - mx) * sd[2] + (near.py - my) * sd[3]; if (!best || dot > best.dot) best = { dot, mx, my, sd }; }
    if (best.dot <= 0.3) continue;
    const { mx, my, sd } = best, run = Math.max(0, best.dot - near.s.w / 2 + 0.3);
    if (b.k === 'garage') {
      strip(mx + sd[2] * 0.05, my + sd[3] * 0.05, mx + sd[2] * run, my + sd[3] * run, Math.min(sd[4] * 2 - 0.4, 6.5), 0.06);
      // overhead door(s) on the lane face: one 4.9 m double or 2.6 m single per bay
      const fw = sd[4] * 2, z = ground.at(mx, my), tx = -sd[3], ty = sd[2], dbl = fw > 5.4, dw = dbl ? 4.9 : Math.min(2.6, fw - 0.5);
      if (dw > 1.5) { const ox = mx + sd[2] * 0.04, oy = my + sd[3] * 0.04, hw = dw / 2; gdoor.quad(V(ox - tx * hw, oy - ty * hw, z), V(ox + tx * hw, oy + ty * hw, z), V(ox + tx * hw, oy + ty * hw, z + 2.15), V(ox - tx * hw, oy - ty * hw, z + 2.15), dbl ? [0, 0, 2, 0, 2, 1, 0, 1] : [0, 0, 1, 0, 1, 1, 0, 1]); }
    } else {
      const sw = Math.max(0, run - 2.2); // stop at the sidewalk (~2 m back from the curb)
      strip(mx + sd[2] * 0.6, my + sd[3] * 0.6, mx + sd[2] * sw, my + sd[3] * sw, 1.2, 0.05);
      const z = ground.at(mx, my), a = Math.atan2(sd[3], sd[2]);
      // front porch on most houses (Buena Vista 1910s-50s stock): raised deck, posts, shed roof, low rail; steps down to the walk
      const hseed = Math.abs(Math.sin(o.cx * 12.9898 + o.cy * 78.233)) * 43758.5 % 1;
      if (hseed < 0.7 && sd[4] > 2.2) {
        const pd = 1.9, pw = Math.min(sd[4] * 2 - 0.6, hseed < 0.25 ? sd[4] * 2 - 0.6 : 3.2), ph = 0.7, px = mx + sd[2] * pd / 2, py = my + sd[3] * pd / 2, tx = -sd[3], ty = sd[2];
        porch.box(px, z + ph / 2, -py, pd, ph, pw, a, undefined, 1);
        porch.box(px + sd[2] * 0.1, z + 2.75, -(py + sd[3] * 0.1), pd + 0.4, 0.12, pw + 0.3, a, undefined, 1);
        for (const s2 of [-1, 1]) { const qx = mx + sd[2] * (pd - 0.12) + tx * s2 * (pw / 2 - 0.12), qy = my + sd[3] * (pd - 0.12) + ty * s2 * (pw / 2 - 0.12); trim.beam(V(qx, qy, z + ph), V(qx, qy, z + 2.7), 0.14);
          colliders.addCircle(qx, qy, 0.12, { zTop: z + 2.7, kind: 'post' }); }
        const rx = mx + sd[2] * (pd - 0.08), ry = my + sd[3] * (pd - 0.08);
        for (const s2 of [-1, 1]) trim.beam(V(rx + tx * s2 * 0.6, ry + ty * s2 * 0.6, z + ph + 0.85), V(rx + tx * s2 * (pw / 2 - 0.12), ry + ty * s2 * (pw / 2 - 0.12), z + ph + 0.85), 0.07);
        colliders.addBox(px, py, pd, pw, a, { zTop: z + ph, kind: 'porch' }); colliders.addPlatform(boxPlatform(px, py, pd, pw, a, z + ph));
        for (let k = 0; k < 3; k++) { const d = pd + 0.18 + k * 0.3; steps.box(mx + sd[2] * d, z + (ph - 0.23 * (k + 1)) / 2, -(my + sd[3] * d), 0.3, ph - 0.23 * k, 1.4, a, undefined, 1); }
        continue;
      }
      steps.box(mx + sd[2] * 0.45, z + 0.12, -(my + sd[3] * 0.45), 0.9, 0.24, 1.6, a, undefined, 1); steps.box(mx + sd[2] * 0.2, z + 0.32, -(my + sd[3] * 0.2), 0.5, 0.24, 1.6, a, undefined, 1);
      colliders.addBox(mx + sd[2] * 0.4, my + sd[3] * 0.4, 1.0, 1.6, a, { zTop: z + 0.44, kind: 'steps' }); colliders.addPlatform(boxPlatform(mx + sd[2] * 0.4, my + sd[3] * 0.4, 1.0, 1.6, a, z + 0.44));
    }
  }
  const g = new THREE.Group();
  const cg = conc.build(); if (cg) { const m = new THREE.Mesh(cg, psxMaterial({ map: T.concrete, tint: 0xd8d4cc })); m.frustumCulled = false; m.material.polygonOffset = true; m.material.polygonOffsetFactor = -2; m.material.polygonOffsetUnits = -2; g.add(m); }
  const add = (geo, opts) => { const gg = geo.build(); if (!gg) return; const m = new THREE.Mesh(gg, psxMaterial(opts)); m.frustumCulled = false; g.add(m); };
  add(porch, { map: T.planks, tint: 0xa89a88 }); add(trim, { tint: 0xe6e2da }); add(gdoor, { map: T.garagedoor, side: THREE.DoubleSide });
  const sg = steps.build(); if (sg) { const m = new THREE.Mesh(sg, psxMaterial({ map: T.concrete, tint: 0xc4c0b8 })); m.frustumCulled = false; g.add(m); }
  return g;
}
