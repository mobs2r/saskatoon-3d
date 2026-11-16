// Builds the 2007 Buena Vista scene from data/scene.json. 1 unit = 1 m. Local x=east, y=north -> three (x, h, -y).
import * as THREE from 'three';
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
  mesh(mat, fine) {
    const grp = new THREE.Group();
    const build = (i0, j0, i1, j1, s, drop, hole) => {
      const W = Math.floor((i1 - i0) / s) + 1, Hh = Math.floor((j1 - j0) / s) + 1, pos = new Float32Array(W * Hh * 3), nor = new Float32Array(W * Hh * 3);
      for (let j = 0; j < Hh; j++) for (let i = 0; i < W; i++) {
        const gi = i0 + i * s, gj = j0 + j * s, k = j * W + i, x = this.x0 + gi * this.step, y = this.y0 + gj * this.step, hh = this.H[gj * this.w + gi];
        pos[k * 3] = x; pos[k * 3 + 1] = hh - drop; pos[k * 3 + 2] = -y;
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
      build(0, 0, Math.floor((this.w - 1) / C) * C, Math.floor((this.h - 1) / C) * C, C, 0.4, [fi0, fj0, fi1, fj1]);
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
function obb(ring) {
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
  const walls = new Geo(true), roofs = new Geo(true), footprints = [];
  for (const b of S.buildings) {
    let ring = b.f; if (ring.length < 3 || skip.has(b.id)) continue;
    let A = 0; for (let i = 0; i < ring.length; i++) { const p = ring[i], q = ring[(i + 1) % ring.length]; A += p[0] * q[1] - q[0] * p[1]; }
    if (A < 0) ring = ring.slice().reverse();
    let gmin = 1e9, gmax = -1e9; for (const p of ring) { const g = ground.at(p[0], p[1]); gmin = Math.min(gmin, g); gmax = Math.max(gmax, g); }
    const r = hash(b.id); const base = gmin - 0.5; let top = gmin + b.e + (b.k === 'house' ? 0.5 : 0);
    let cell, vs = 3.0;
    switch (b.k) {
      case 'house': cell = HOUSE_CELLS[Math.floor(r * HOUSE_CELLS.length)]; break;
      case 'garage': case 'shed': cell = [0, 1, 2, 3, 4, 5, 11][Math.floor(r * 7)]; vs = 14; break;
      case 'commercial': cell = b.e <= 5 ? 12 : [8, 9][Math.floor(r * 2)]; vs = b.e <= 5 ? 4.5 : 3.6; break;
      case 'office': cell = [13, 14, 13][Math.floor(r * 3)]; vs = 3.6; break;
      case 'apartments': cell = [8, 9, 6, 7, 13][Math.floor(r * 5)]; break;
      case 'school': case 'church': case 'landmark': cell = 8 + Math.floor(r * 2); vs = 4; break;
      default: cell = 7;
    }
    const bay = b.k === 'office' ? 3.2 : 3.4;
    // pitched roofs: if the footprint is (nearly) a rectangle, square the walls to its min-area rectangle so the roof caps them exactly;
    // irregular footprints keep their walls and get a flat roof with a parapet instead of a floating gable.
    let pitched = !(b.r === 'flat' || b.r === undefined), ob = null;
    if (pitched) { ob = obb(ring); const ra = ob ? Math.abs(A) / 2 / (4 * ob.hu * ob.hv) : 0; if (ob && ra > 0.72) { const P2 = (u, v) => [ob.cx + ob.ux * u - ob.uy * v, ob.cy + ob.uy * u + ob.ux * v]; ring = [P2(-ob.hu, -ob.hv), P2(ob.hu, -ob.hv), P2(ob.hu, ob.hv), P2(-ob.hu, ob.hv)]; } else pitched = false; }
    for (let i = 0; i < ring.length; i++) {
      const p = ring[i], q = ring[(i + 1) % ring.length], L = Math.hypot(q[0] - p[0], q[1] - p[1]); if (L < 0.2) continue;
      const u1 = Math.max(1, Math.round(L / bay)) * (L / bay > 0.6 ? 1 : 0.5);
      walls.quad(V(p[0], p[1], base), V(q[0], q[1], base), V(q[0], q[1], top), V(p[0], p[1], top), [0, (base - gmin) / vs, u1, (base - gmin) / vs, u1, (top - gmin) / vs, 0, (top - gmin) / vs], cell);
    }
    const rc = b.k === 'landmark' ? 2 : (!pitched ? 3 : Math.floor(hash(b.id * 7 + 3) * 3));
    if (!pitched) {
      const contour = ring.map(p => new THREE.Vector2(p[0], p[1]));
      let tris; try { tris = THREE.ShapeUtils.triangulateShape(contour, []); } catch (e) { tris = []; }
      for (const t of tris) { const [a, c, d] = t.map(k => ring[k]); roofs.triangle(V(a[0], a[1], top), V(c[0], c[1], top), V(d[0], d[1], top), [a[0] / 6, a[1] / 6, c[0] / 6, c[1] / 6, d[0] / 6, d[1] / 6], rc); }
    } else {
      const o = ob; if (o) {
        const ov = 0.4, L = o.hu + ov, Wd = o.hv + ov, rise = Math.tan(b.p * Math.PI / 180) * o.hv, R = top + rise;
        const P = (u, v, h) => V(o.cx + o.ux * u - o.uy * v, o.cy + o.uy * u + o.ux * v, h);
        const sl = Math.hypot(Wd, rise) / 4;
        if (b.r === 'hip' && L > Wd) {
          const rl = L - Wd;
          roofs.quad(P(-L, -Wd, top - 0.15), P(L, -Wd, top - 0.15), P(rl, 0, R), P(-rl, 0, R), [0, 0, 2 * L / 4, 0, (L + rl) / 4, sl, (L - rl) / 4, sl], rc);
          roofs.quad(P(L, Wd, top - 0.15), P(-L, Wd, top - 0.15), P(-rl, 0, R), P(rl, 0, R), [0, 0, 2 * L / 4, 0, (L + rl) / 4, sl, (L - rl) / 4, sl], rc);
          roofs.triangle(P(L, -Wd, top - 0.15), P(L, Wd, top - 0.15), P(rl, 0, R), [0, 0, 2 * Wd / 4, 0, Wd / 4, sl], rc);
          roofs.triangle(P(-L, Wd, top - 0.15), P(-L, -Wd, top - 0.15), P(-rl, 0, R), [0, 0, 2 * Wd / 4, 0, Wd / 4, sl], rc);
        } else {
          roofs.quad(P(-L, -Wd, top - 0.15), P(L, -Wd, top - 0.15), P(L, 0, R), P(-L, 0, R), [0, 0, 2 * L / 4, 0, 2 * L / 4, sl, 0, sl], rc);
          roofs.quad(P(L, Wd, top - 0.15), P(-L, Wd, top - 0.15), P(-L, 0, R), P(L, 0, R), [0, 0, 2 * L / 4, 0, 2 * L / 4, sl, 0, sl], rc);
          const gv = (top - gmin) / vs, rv = (R - gmin) / vs;
          walls.triangle(P(o.hu, -o.hv, top), P(o.hu, o.hv, top), P(o.hu, 0, R), [0, gv, 2 * o.hv / bay, gv, o.hv / bay, rv], cell);
          walls.triangle(P(-o.hu, o.hv, top), P(-o.hu, -o.hv, top), P(-o.hu, 0, R), [0, gv, 2 * o.hv / bay, gv, o.hv / bay, rv], cell);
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
  const wm = psxMaterial({ map: T.facades, cell: true, atlas: [4, 4], frost: true });
  const rm = psxMaterial({ map: T.roofs, cell: true, atlas: [2, 2], snow: 0.45, side: THREE.DoubleSide });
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
export function buildRoads(S, ground, T) {
  const asph = new Geo(), old = new Geo(), conc = new Geo(), curbs = new Geo();
  for (const r of S.roads) {
    if (r.k === 'rail' || r.tu) continue;
    const off = roadOffset(r.k);
    const g = ['footway', 'steps', 'pedestrian'].includes(r.k) ? conc : (['service', 'alley', 'path', 'cycleway', 'track'].includes(r.k) ? old : asph);
    strip(g, r.pts, r.w, ground, off, g === asph ? 4 : 3);
  }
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
  const add = (geo, map, tint) => { const g = geo.build(); if (!g) return; const m = new THREE.Mesh(g, psxMaterial({ map, tint, persp: true })); m.frustumCulled = false; grp.add(m); };
  add(asph, T.asphalt); add(old, T.asphalt_old); add(conc, T.concrete); add(curbs, T.concrete, 0xdedad2); add(rails, T.steel, 0x9aa0a4);
  return grp;
}

// ---------- bridges ----------
export function buildBridges(S, ground, T, colliders, walkable) {
  const conc = new Geo(), steel = new Geo(), asph = new Geo(), ASPH = T.asphalt, led = new Geo(false, true), lampHeads = new Geo(false, true);
  const Pts = b => b.pts.map(p => ({ x: p[0], y: p[1], z: p[2] }));
  for (const b of S.bridges) {
    const pts = Pts(b); if (pts.length < 2) continue;
    const truss = b.k === 'truss1907'; const w = truss ? 8.0 : (b.w + (b.k === 'foot' ? 0.6 : 1.4));
    const thick = truss ? 0.7 : (b.k === 'foot' ? 0.6 : 1.5);
    // deck slab + parapets
    for (let i = 0; i < pts.length - 1; i++) {
      const a = pts[i], c = pts[i + 1]; const dx = c.x - a.x, dy = c.y - a.y, L = Math.hypot(dx, dy) || 1, nx = -dy / L * w / 2, ny = dx / L * w / 2;
      const al = V(a.x + nx, a.y + ny, a.z), ar = V(a.x - nx, a.y - ny, a.z), cl = V(c.x + nx, c.y + ny, c.z), cr = V(c.x - nx, c.y - ny, c.z);
      asph.quad(ar, cr, cl, al, [w / 4, 0, w / 4, L / 4, 0, L / 4, 0, 0]);
      const dn = v => v.clone().add(new THREE.Vector3(0, -thick, 0));
      conc.quad(dn(al), dn(cl), dn(cr), dn(ar), [0, 0, 1, 0, 1, 1, 0, 1]);
      conc.quad(dn(ar), dn(cr), cr, ar, [0, 0, L / 3, 0, L / 3, thick / 3, 0, thick / 3]);
      conc.quad(dn(cl), dn(al), al, cl, [0, 0, L / 3, 0, L / 3, thick / 3, 0, thick / 3]);
      if (!truss) { // parapet walls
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
    for (const [px, py, gz, dz, ang] of b.piers) {
      const a = ang * Math.PI / 180, bot = gz - 1, topz = dz - thick; const hgt = topz - bot; if (hgt < 0.5) continue;
      if (truss) {
        conc.box(px, bot + hgt / 2, -py, 3.2, hgt, w + 4, a, undefined, 1 / 3);
        colliders?.addBox(px, py, 3.2, w + 4, a);
      } else if (w > 9) {
        for (const s of [-1, 1]) {
          const ox = -Math.sin(a) * s * w * 0.28, oy = Math.cos(a) * s * w * 0.28;
          conc.box(px + ox, bot + hgt / 2, -(py + oy), 1.4, hgt, 1.8, a, undefined, 1 / 3);
          colliders?.addBox(px + ox, py + oy, 1.4, 1.8, a);
        }
        conc.box(px, topz - 0.6, -py, 1.8, 1.2, w * 0.95, a, undefined, 1 / 3);
      } else { conc.box(px, bot + hgt / 2, -py, 1.2, hgt, w * 0.7, a, undefined, 1 / 3); colliders?.addBox(px, py, 1.2, w * 0.7, a); }
    }
    // abutments at chain ends (fill down to ground)
    for (const e of [0, pts.length - 1]) {
      const p = pts[e], g0 = ground.at(p.x, p.y); if (p.z - g0 < 0.6) continue; const a = ang0(e);
      conc.box(p.x, (g0 - 1 + p.z - thick) / 2, -p.y, 5, p.z - thick - g0 + 1, w + 0.6, a, undefined, 1 / 3);
    }
    // 1907 Traffic Bridge: 4 camelback through-truss spans (Parker-style), steel
    if (truss) {
      const tot = []; let s = 0; tot.push(0);
      for (let i = 1; i < pts.length; i++) { s += Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y); tot.push(s); }
      const L = s, at = d => { let i = 1; while (i < tot.length - 1 && tot[i] < d) i++; const t = (d - tot[i - 1]) / ((tot[i] - tot[i - 1]) || 1), a = pts[i - 1], c = pts[i]; return { x: a.x + (c.x - a.x) * t, y: a.y + (c.y - a.y) * t, z: a.z + (c.z - a.z) * t, dx: c.x - a.x, dy: c.y - a.y }; };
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
          for (let k = 1; k < panels - 1; k++) { const c = new THREE.Color(k / panels, sp / spans, side > 0 ? 1 : 0); led.beam(node(k, true).add(new THREE.Vector3(0, 0.28, 0)), node(k + 1, true).add(new THREE.Vector3(0, 0.28, 0)), 0.12, c); }
        }
        // deck lamp posts lining both sides (period lamp standards)
        for (let k = 0; k <= 3; k++) for (const side of [-1, 1]) {
          const d = s0 + (s1 - s0) * (k + 0.5) / 4, p = at(d), l = Math.hypot(p.dx, p.dy) || 1, ox = -p.dy / l * side * (w / 2 - 0.4), oy = p.dx / l * side * (w / 2 - 0.4);
          steel.beam(V(p.x + ox, p.y + oy, p.z), V(p.x + ox, p.y + oy, p.z + 4.2), 0.14);
          lampHeads.box(p.x + ox, p.z + 4.35, -(p.y + oy), 0.42, 0.5, 0.42, 0, new THREE.Color(1, 0.85, 0.55));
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
  const grp = new THREE.Group();
  const add = (geo, map, tint, snow) => { const g = geo.build(); if (!g) return; const m = new THREE.Mesh(g, psxMaterial({ map, tint, snow })); m.frustumCulled = false; grp.add(m); };
  add(conc, T.bridge_concrete); add(steel, T.steel, 0x8e9a94, 0.3); add(asph, T.asphalt);
  const lg = led.build(); if (lg) { const m = new THREE.Mesh(lg, ledMaterial()); m.frustumCulled = false; m.renderOrder = 2; grp.add(m); }
  const hg = lampHeads.build(); if (hg) { const m = new THREE.Mesh(hg, glowMaterial()); m.frustumCulled = false; grp.add(m); }
  return grp;
}

// ---------- trees: bare autumn cards + trunks (instanced) ----------
const SPECIES = { elm: { w: 15, h: 17, tr: 0.32 }, ash: { w: 11, h: 13, tr: 0.25 }, poplar: { w: 9, h: 19, tr: 0.3 }, shrub: { w: 3.5, h: 3.2, tr: 0.06 }, spruce: { w: 6.5, h: 14, tr: 0.2 } };
export function buildTrees(S, T, colliders, playBox) {
  const grp = new THREE.Group(); const byS = {};
  for (const t of S.trees) (byS[t[3]] ||= []).push(t);
  const trunkGeo = new THREE.CylinderGeometry(0.6, 1, 1, 5, 1, true).translate(0, 0.5, 0);
  const trunkMat = psxMaterial({ map: T.bark });
  for (const [sp, list] of Object.entries(byS)) {
    const D = SPECIES[sp] || SPECIES.ash;
    const planes = [];
    for (let k = 0; k < 3; k++) { const p = new THREE.PlaneGeometry(D.w, D.h).translate(0, D.h / 2, 0).rotateY(k * Math.PI / 3); planes.push(p); }
    const card = mergeGeometries(planes);
    const mat = psxMaterial({ map: T['tree_' + sp], alphaTest: 0.5, side: THREE.DoubleSide, foliage: true });
    const im = new THREE.InstancedMesh(card, mat, list.length), tm = new THREE.InstancedMesh(trunkGeo, trunkMat, list.length);
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler();
    list.forEach((t, i) => {
      const s = t[4]; q.setFromEuler(e.set(0, t[5] * Math.PI / 180, 0));
      m4.compose(V(t[0], t[1], t[2] - 0.1), q, new THREE.Vector3(s, s, s)); im.setMatrixAt(i, m4);
      m4.compose(V(t[0], t[1], t[2] - 0.2), q, new THREE.Vector3(D.tr * s, D.h * 0.32 * s, D.tr * s)); tm.setMatrixAt(i, m4);
      if (D.tr > 0.1 && playBox(t[0], t[1])) colliders.addCircle(t[0], t[1], D.tr * s + 0.1);
    });
    im.frustumCulled = tm.frustumCulled = false; grp.add(im); if (sp !== 'shrub' && sp !== 'spruce') grp.add(tm);
  }
  return grp;
}

// ---------- props: street lights, benches, barriers, caution tape, parked cars ----------
export function buildProps(S, ground, T, colliders, carProto) {
  const grp = new THREE.Group();
  const wood = new Geo(false, true), metal = new Geo(false, true), conc = new Geo(), saw = new Geo(), sign = new Geo(), tape = new Geo(), benchG = new Geo();
  const pole = new THREE.Color(0.42, 0.34, 0.26), grey = new THREE.Color(0.55, 0.57, 0.58), orange = new THREE.Color(0.95, 0.45, 0.1);
  for (const p of S.props) {
    if (p[0] !== 'light') continue;
    const [, x, y, z, ang] = p; const a = ang * Math.PI / 180;
    wood.box(x, z + 4.5, -y, 0.28, 9, 0.28, 0, pole);
    const hx = x - Math.sin(a) * 1.6, hy = y + Math.cos(a) * 1.6;   // arm reaches over the street
    metal.beam(V(x, y, z + 8.2), V(hx, hy, z + 8.6), 0.1, grey); metal.box(hx, z + 8.5, -hy, 0.5, 0.18, 0.3, -a, grey);
    colliders.addCircle(x, y, 0.25);
  }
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
    const im = new THREE.InstancedMesh(carProto.geometry, psxMaterial({ map: carProto.map, vertexColors: true }), cars.length);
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
  const g = new THREE.PlaneGeometry(r[2] - r[0] + 2000, r[3] - r[1] + 2000, 120, 120).rotateX(-Math.PI / 2).translate((r[0] + r[2]) / 2, 0.02, -(r[1] + r[3]) / 2);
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
  const g = new THREE.SphereGeometry(4500, 24, 12);
  const m = new THREE.ShaderMaterial({
    uniforms: { map: { value: T.sky } }, side: THREE.BackSide, depthWrite: false,
    vertexShader: 'varying vec3 vD; void main(){ vD = position; vec4 p = projectionMatrix * modelViewMatrix * vec4(position,1.0); gl_Position = p.xyww; }',
    fragmentShader: 'uniform sampler2D map; varying vec3 vD; void main(){ vec3 d = normalize(vD); float u = atan(d.z, d.x) / 6.2831853 + 0.5; float v = asin(clamp(d.y,-1.0,1.0)) / 3.14159265 + 0.5; vec3 c = texture2D(map, vec2(u, max(v, 0.5))).rgb; c = mix(vec3(0.66,0.69,0.72), c, smoothstep(0.5, 0.62, v)); gl_FragColor = vec4(c, 1.0); }',
  });
  const s = new THREE.Mesh(g, m); s.frustumCulled = false; s.renderOrder = -1; return s;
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
  addSeg(a, b, opt = {}) { this._add({ t: 0, ax: a[0], ay: a[1], bx: b[0], by: b[1], zTop: opt.zTop ?? Infinity, kind: opt.kind || 'wall', thin: !!opt.thin }, Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.max(a[0], b[0]), Math.max(a[1], b[1])); }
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
    for (const pl of a) { if (x < pl.minx || x > pl.maxx || y < pl.miny || y > pl.maxy) continue; const z = pl.h(x, y); if (z != null && z <= zMax && z > h) h = z; }
    return h;
  }
  _skip(o, feetZ, step) { return o.zTop <= feetZ + step; }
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
      posts.beam(V(b[0], b[1], zb - 0.1), V(b[0], b[1], zb + f.h + 0.06), 0.08);
      if (f.style === 'chainlink') posts.beam(V(a[0], a[1], za + f.h), V(b[0], b[1], zb + f.h), 0.05);
    }
  }
  const grp = new THREE.Group();
  const add = (geo, opts) => { const g = geo.build(); if (!g) return; const m = new THREE.Mesh(g, psxMaterial(opts)); m.frustumCulled = false; grp.add(m); };
  add(wood, { map: T.fence_wood, side: THREE.DoubleSide }); add(chain, { map: T.chainlink, alphaTest: 0.5, side: THREE.DoubleSide });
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
  const conc = new Geo(), steps = new Geo();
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
    if (b.k === 'garage') strip(mx + sd[2] * 0.05, my + sd[3] * 0.05, mx + sd[2] * run, my + sd[3] * run, Math.min(sd[4] * 2 - 0.4, 6.5), 0.06);
    else {
      const sw = Math.max(0, run - 2.2); // stop at the sidewalk (~2 m back from the curb)
      strip(mx + sd[2] * 0.6, my + sd[3] * 0.6, mx + sd[2] * sw, my + sd[3] * sw, 1.2, 0.05);
      const z = ground.at(mx, my), a = Math.atan2(sd[3], sd[2]);
      steps.box(mx + sd[2] * 0.45, z + 0.12, -(my + sd[3] * 0.45), 0.9, 0.24, 1.6, a, undefined, 1); steps.box(mx + sd[2] * 0.2, z + 0.32, -(my + sd[3] * 0.2), 0.5, 0.24, 1.6, a, undefined, 1);
      colliders.addBox(mx + sd[2] * 0.4, my + sd[3] * 0.4, 1.0, 1.6, a, { zTop: z + 0.44, kind: 'steps' }); colliders.addPlatform(boxPlatform(mx + sd[2] * 0.4, my + sd[3] * 0.4, 1.0, 1.6, a, z + 0.44));
    }
  }
  const g = new THREE.Group();
  const cg = conc.build(); if (cg) { const m = new THREE.Mesh(cg, psxMaterial({ map: T.concrete, tint: 0xd8d4cc })); m.frustumCulled = false; m.material.polygonOffset = true; m.material.polygonOffsetFactor = -2; m.material.polygonOffsetUnits = -2; g.add(m); }
  const sg = steps.build(); if (sg) { const m = new THREE.Mesh(sg, psxMaterial({ map: T.concrete, tint: 0xc4c0b8 })); m.frustumCulled = false; g.add(m); }
  return g;
}
