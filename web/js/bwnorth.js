// BROADWAY NORTH END, 2009 (refs bw39–bw50, Street View Apr 2009): Broadway & 11th/12th St at Victoria School up to the
// Broadway Bridge's south end. Every building here is unique (built from its own OSM footprint or measured lot), no copy-paste:
//  • Victoria School (623 Broadway): 3-storey tan/red brick, limestone base + cornice, hip roof (bw39/40/43)
//  • The Broadway (624 Broadway, OSM 1375952164): cream/tan tower, stacked rounded balconies, brick podium with mural panels (bw44/47)
//  • the beige/brown 2-storey office on the SW corner of 12th (OSM 1375911378) with dark ribbon windows (bw45/46)
//  • 614 Broadway: green stucco 1-storey, red trim, stepped parapet, oval "614 BROADWAY" sign, The Broadway Roastery (bw46)
//  • 610 Broadway in 2007/09: the ODD FELLOWS HALL (demolished 2012; the gravel lot in bw48 is 2013) + the gravel strip left
//    when the apartment block next to it came down in 2003 (City of Saskatoon 604–610 Broadway rezoning file / CBC 2019)
//  • 606 Broadway: beige 3-storey seniors' condo, green hip roofs, glass balconies, fieldstone landscaped lawn (bw49/50)
// Street furniture: glass bus shelter, red benches, red-ringed tree guards, red bins, bollards, double/single-globe black lamps
// with Broadway banners, brick planter wall + painted (mural) utility boxes, orange newspaper box, signal arrow sign, kiosk
// pillar, a parked Saskatoon Transit bus. Broadway Bridge: the 1932 open concrete balustrade (posts + balusters + rail) on the
// OUTER edges only (the old per-carriageway parapets stood in the middle of the road), ornamental bridge lamps, bollards.
// Everything solid has a matching collider; nothing invisible blocks a street, sidewalk or the deck.
import * as THREE from 'three';
import { V, Geo, obb } from './world.js';
import { psxMaterial } from './psx.js';

export const NORTH_SKIP = [23342269, 1375952164, 1375911378, 1456294511, 1456294528, 1456294530];
const C = (h) => new THREE.Color(h);
const rng = (s) => () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; };
function ctex(w, h, draw, rep = true) { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; if (rep) t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.NearestFilter; t.anisotropy = 4; return t; }
const ccw = (r) => { let A = 0; for (let i = 0; i < r.length; i++) { const p = r[i], q = r[(i + 1) % r.length]; A += p[0] * q[1] - q[0] * p[1]; } return A < 0 ? r.slice().reverse() : r; };
function bricks(g, w, h, base, mortar, rnd, bh = 4, bw = 12) { g.fillStyle = base; g.fillRect(0, 0, w, h); for (let y = 0, k = 0; y < h; y += bh, k++) { g.fillStyle = mortar; g.fillRect(0, y, w, 1); for (let x = (k % 2) * bw / 2; x < w; x += bw) { g.fillRect(x, y, 1, bh); const v = (rnd() - 0.5) * 30; g.fillStyle = `rgba(${v > 0 ? 255 : 0},${v > 0 ? 220 : 0},${v > 0 ? 200 : 0},${Math.abs(v) / 255})`; g.fillRect(x + 1, y + 1, bw - 1, bh - 1); g.fillStyle = mortar; } } }
// wall strip along a ring edge: u in metres, z from z0..z1, texture tile = tw metres wide x th metres tall
function wallRing(G, ring, z0, z1, tw, th, vOff = 0) { for (let i = 0; i < ring.length; i++) { const p = ring[i], q = ring[(i + 1) % ring.length], L = Math.hypot(q[0] - p[0], q[1] - p[1]); if (L < 0.1) continue; const u = Math.max(1, Math.round(L / tw)); G.quad(V(p[0], p[1], z0), V(q[0], q[1], z0), V(q[0], q[1], z1), V(p[0], p[1], z1), [0, vOff, u, vOff, u, vOff + (z1 - z0) / th, 0, vOff + (z1 - z0) / th]); } }
function capRing(G, ring, z, s = 6) { let tris = []; try { tris = THREE.ShapeUtils.triangulateShape(ring.map(p => new THREE.Vector2(p[0], p[1])), []); } catch (e) { } for (const t of tris) { const [a, b, c] = t.map(k => ring[k]); G.triangle(V(a[0], a[1], z), V(b[0], b[1], z), V(c[0], c[1], z), [a[0] / s, a[1] / s, b[0] / s, b[1] / s, c[0] / s, c[1] / s]); } }
function inset(ring, d) { const n = ring.length, out = []; for (let i = 0; i < n; i++) { const a = ring[(i + n - 1) % n], p = ring[i], b = ring[(i + 1) % n]; let ux = p[0] - a[0], uy = p[1] - a[1], L1 = Math.hypot(ux, uy) || 1; ux /= L1; uy /= L1; let vx = b[0] - p[0], vy = b[1] - p[1], L2 = Math.hypot(vx, vy) || 1; vx /= L2; vy /= L2;
  const n1 = [-uy, ux], n2 = [-vy, vx], bx = n1[0] + n2[0], by = n1[1] + n2[1], bl = Math.hypot(bx, by) || 1, cs = (bx / bl) * n1[0] + (by / bl) * n1[1]; const k = d / Math.max(0.35, cs); out.push([p[0] + bx / bl * k, p[1] + by / bl * k]); } return out; }

export function buildBwNorth({ S, ground, col, scene }) {
  const grp = new THREE.Group(); grp.name = 'bwnorth'; const gz = (x, y) => ground.at(x, y), B = (id) => S.buildings.find(b => b.id === id);
  const mesh = (G, mat) => { const g = G.build(); if (!g) return null; const m = new THREE.Mesh(g, mat); grp.add(m); return m; };
  const F = new Geo(false, true);   // vertex-colour furniture
  const box = (x, y, z, sx, sy, sz, a, c) => F.box(x, z + sz / 2, -y, sx, sz, sy, a, c);
  const cyl = (x, y, z, r, h, c, seg = 8) => { for (let k = 0; k < seg; k++) { const a0 = k / seg * 6.283, a1 = (k + 1) / seg * 6.283, P = (a, zz) => V(x + Math.cos(a) * r, y + Math.sin(a) * r, zz); F.quad(P(a0, z), P(a1, z), P(a1, z + h), P(a0, z + h), [0, 0, 1, 0, 1, 1, 0, 1], 0, c); } };
  const lights = [], basic = [];   // night glow points
  const R = rng(7331);

  // ================= VICTORIA SCHOOL =================
  { const b = B(23342269); if (b) { const ring = ccw(b.f); let g0 = 1e9; for (const p of ring) g0 = Math.min(g0, gz(p[0], p[1])); const top = g0 + 11.2;
    const wt = ctex(128, 448, (g, w, h) => { bricks(g, w, h, '#9a5a3c', '#c8b49a', rng(11)); const M = h / 11.2;   // 3.6 m bay x 11.2 m
      g.fillStyle = '#d8ccb0'; g.fillRect(0, h - 1.1 * M, w, 1.1 * M); g.fillRect(0, h - 4.1 * M, w, 0.22 * M); g.fillRect(0, h - 7.6 * M, w, 0.22 * M); g.fillRect(0, 0, w, 0.7 * M);   // limestone base, sill courses, cornice
      for (const [z, hh] of [[1.6, 2.1], [4.6, 2.3], [8.0, 2.3]]) { const x0 = 0.55 * w / 3.6, ww = 2.5 * w / 3.6; g.fillStyle = '#e8e0cc'; g.fillRect(x0 - 3, h - (z + hh) * M - 3, ww + 6, hh * M + 6); g.fillStyle = '#2c3a44'; g.fillRect(x0, h - (z + hh) * M, ww, hh * M);
        g.fillStyle = '#e8e0cc'; for (let k = 1; k < 3; k++) g.fillRect(x0 + ww * k / 3 - 1, h - (z + hh) * M, 2, hh * M); g.fillRect(x0, h - (z + hh * 0.7) * M, ww, 2); g.fillStyle = 'rgba(160,190,210,0.25)'; g.fillRect(x0 + 2, h - (z + hh) * M + 2, ww / 3 - 4, hh * M * 0.4); } });
    const G = new Geo(); wallRing(G, ring, g0 - 0.6, top, 3.6, 11.2, 0.6 / 11.2 * -1 + 0); mesh(G, psxMaterial({ map: wt }));
    // hip roof: sloped band from the eaves (0.5 m overhang) up to an inset ring, flat cap; dark asphalt shingle + copper-green ridge
    const out = inset(ring, -0.5), inn = inset(ring, 2.4), rt = ctex(64, 64, (g, w, h) => { g.fillStyle = '#4a4440'; g.fillRect(0, 0, w, h); for (let y = 0; y < h; y += 8) { g.fillStyle = 'rgba(0,0,0,0.35)'; g.fillRect(0, y, w, 1); for (let x = (y / 8 % 2) * 6; x < w; x += 12) g.fillRect(x, y, 1, 8); } });
    const RG = new Geo(); for (let i = 0; i < ring.length; i++) { const j = (i + 1) % ring.length, L = Math.hypot(out[j][0] - out[i][0], out[j][1] - out[i][1]) / 3; RG.quad(V(out[i][0], out[i][1], top), V(out[j][0], out[j][1], top), V(inn[j][0], inn[j][1], top + 2.2), V(inn[i][0], inn[i][1], top + 2.2), [0, 0, L, 0, L, 1, 0, 1]); }
    capRing(RG, inn, top + 2.2, 4); mesh(RG, psxMaterial({ map: rt })); const soff = new Geo(); for (let i = 0; i < ring.length; i++) { const j = (i + 1) % ring.length; soff.quad(V(out[j][0], out[j][1], top - 0.05), V(out[i][0], out[i][1], top - 0.05), V(ring[i][0], ring[i][1], top - 0.05), V(ring[j][0], ring[j][1], top - 0.05), [0, 0, 1, 0, 1, 1, 0, 1]); } mesh(soff, psxMaterial({ tint: 0xd8ccb0 }));
    col.addRing(ring, true, { zTop: top + 2.2, kind: 'building' });
    // main entry on the Broadway (west) face: limestone surround, "VICTORIA SCHOOL" tablet, steps, double doors
    const ex = 264.4, ey = 470.5, ez = gz(ex - 1, ey); const tab = ctex(256, 48, (g, w, h) => { g.fillStyle = '#d8ccb0'; g.fillRect(0, 0, w, h); g.fillStyle = '#5a4a3a'; g.font = 'bold 26px Questrial'; g.textAlign = 'center'; g.fillText('VICTORIA  SCHOOL', w / 2, 33); }, false);
    box(ex - 0.3, ey, ez, 0.6, 4.6, 4.4, 0, C(0xd8ccb0)); box(ex - 0.62, ey, ez, 0.05, 2.4, 2.7, 0, C(0x3a2a1e)); box(ex - 0.64, ey, ez + 2.75, 0.05, 2.4, 0.06, 0, C(0xc8b080));
    for (let k = 0; k < 3; k++) box(ex - 1.0 - k * 0.35, ey, ez + 0.0, 0.35 + 0.0, 5.2 - k * 0.2, 0.45 - k * 0.15, 0, C(0xb8b0a0));
    const tm = new THREE.Mesh(new THREE.PlaneGeometry(3.6, 0.68), new THREE.MeshBasicMaterial({ map: tab })); tm.position.copy(V(ex - 0.62, ey, ez + 3.55)); tm.rotation.y = -Math.PI / 2; grp.add(tm);
    col.addBox(ex - 0.3, ey, 0.6, 4.6, 0, { zTop: ez + 4.4, kind: 'wall' }); } }

  // ================= THE BROADWAY tower (624) =================
  { const b = B(1375952164); if (b) { const ring0 = ccw(b.f), o = obb(ring0); let g0 = 1e9; for (const p of ring0) g0 = Math.min(g0, gz(p[0], p[1])); const FL = 2.85, NF = 11, pod = 6.6, top = g0 + pod + NF * FL;
    const P = (u, v) => [o.cx + o.ux * u - o.uy * v, o.cy + o.uy * u + o.ux * v]; const ring = [P(-o.hu, -o.hv), P(o.hu, -o.hv), P(o.hu, o.hv), P(-o.hu, o.hv)];   // squared to its rectangle
    const tw = ctex(128, 96, (g, w, h) => { g.fillStyle = '#d8c8a4'; g.fillRect(0, 0, w, h); g.fillStyle = '#b8a07a'; g.fillRect(0, h - 10, w, 10); g.fillStyle = '#7a5e44'; g.fillRect(0, h - 4, w, 4);   // 4 m x 2.85 m: slab band (brown), spandrel, window
      g.fillStyle = '#e8dcc0'; g.fillRect(14, 18, 100, 54); g.fillStyle = '#3a4a56'; g.fillRect(18, 22, 44, 48); g.fillRect(66, 22, 44, 48); g.fillStyle = 'rgba(200,220,235,0.3)'; g.fillRect(20, 24, 18, 20); g.fillRect(68, 24, 18, 20); });
    const pw = ctex(128, 192, (g, w, h) => { bricks(g, w, h, '#8a4a34', '#b49a84', rng(23), 4, 12); g.fillStyle = '#c8b090'; g.fillRect(0, 0, w, 10); g.fillStyle = '#2a3440'; g.fillRect(12, 70, 104, 92); g.fillStyle = '#c8b090'; g.fillRect(62, 70, 4, 92); g.fillRect(12, 112, 104, 3); });
    const GT = new Geo(); wallRing(GT, ring, g0 + pod, top, 4, FL); mesh(GT, psxMaterial({ map: tw }));
    const GP = new Geo(); wallRing(GP, ring0.length ? inset(ring, -0.6) : ring, g0 - 0.6, g0 + pod, 4, pod + 0.6); mesh(GP, psxMaterial({ map: pw }));
    const GR = new Geo(); capRing(GR, ring, top); capRing(GR, inset(ring, -0.6), g0 + pod); const pr = inset(ring, 3.5); wallRing(GR, pr, top, top + 3.2, 4, 3.2); capRing(GR, pr, top + 3.2); mesh(GR, psxMaterial({ tint: 0x9a8c78 }));
    col.addRing(inset(ring, -0.6), true, { zTop: top, kind: 'building' });
    // mural panels on the podium (Broadway face = the long side nearest the road)
    const muralT = (seed) => ctex(128, 96, (g, w, h) => { const r = rng(seed); const pal = ['#e04a2a', '#f2b81a', '#2a7ac8', '#3aa04a', '#8a3ac0', '#f07aa0']; g.fillStyle = pal[seed % 6]; g.fillRect(0, 0, w, h); for (let k = 0; k < 14; k++) { g.fillStyle = pal[Math.floor(r() * 6)]; g.beginPath(); g.arc(r() * w, r() * h, 6 + r() * 26, 0, 6.3); g.fill(); } g.strokeStyle = '#1a1a1a'; g.lineWidth = 3; g.beginPath(); for (let k = 0; k < 5; k++) { g.moveTo(r() * w, r() * h); g.bezierCurveTo(r() * w, r() * h, r() * w, r() * h, r() * w, r() * h); } g.stroke(); g.strokeStyle = '#f0e8d8'; g.lineWidth = 6; g.strokeRect(0, 0, w, h); }, false);
    let fe = 0, fd = 1e9; for (let i = 0; i < 4; i++) { const p = ring[i], q = ring[(i + 1) % 4], mx = (p[0] + q[0]) / 2, my = (p[1] + q[1]) / 2, d = Math.hypot(mx - 200, my - 570); if (d < fd) { fd = d; fe = i; } }
    { const p = ring[fe], q = ring[(fe + 1) % 4], L = Math.hypot(q[0] - p[0], q[1] - p[1]), ux = (q[0] - p[0]) / L, uy = (q[1] - p[1]) / L, nx = uy, ny = -ux;
      for (let k = 0; k < 5; k++) { const s = L * (k + 0.75) / 5.5, x = p[0] + ux * s + nx * 0.68, y = p[1] + uy * s + ny * 0.68; const m = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 2.0), psxMaterial({ map: muralT(k * 7 + 3) })); m.position.copy(V(x, y, g0 + 1.9)); m.rotation.y = Math.atan2(ny, nx) * 0 + Math.atan2(-uy, ux) ; m.lookAt(V(x + nx, y + ny, g0 + 1.9)); grp.add(m); }
      // entry canopy + address
      const ex = p[0] + ux * L * 0.5 + nx * 1.6, ey = p[1] + uy * L * 0.5 + ny * 1.6; box(ex, ey, g0 + 3.0, 1.8, 3.6, 0.25, Math.atan2(uy, ux), C(0x5a3a2a)); }
    // stacked rounded balconies: two per face near the corners, every residential floor
    const slab = new THREE.CylinderGeometry(1.7, 1.7, 0.2, 14, 1, false, 0, Math.PI), rail = new THREE.CylinderGeometry(1.66, 1.66, 1.0, 14, 1, true, 0, Math.PI);
    const n = 4 * 2 * NF, si = new THREE.InstancedMesh(slab, psxMaterial({ tint: 0xe8dcc4 }), n), ri = new THREE.InstancedMesh(rail, new THREE.MeshBasicMaterial({ color: 0x9ab4c0, transparent: true, opacity: 0.45, side: THREE.DoubleSide, depthWrite: false }), n); let k = 0; const m4 = new THREE.Matrix4(), q4 = new THREE.Quaternion(), e = new THREE.Euler();
    for (let i = 0; i < 4; i++) { const p = ring[i], q = ring[(i + 1) % 4], L = Math.hypot(q[0] - p[0], q[1] - p[1]), ux = (q[0] - p[0]) / L, uy = (q[1] - p[1]) / L, nx = uy, ny = -ux;
      for (const s of [2.4, L - 2.4]) for (let f = 0; f < NF; f++) { const x = p[0] + ux * s, y = p[1] + uy * s, z = g0 + pod + f * FL + 0.1; e.set(0, Math.atan2(ny, nx) * 1 + Math.PI / 2 * 0 - Math.PI / 2 + Math.PI, 0); q4.setFromEuler(e);
        // CylinderGeometry half (theta 0..π) spans +x..−x through +z; orient its bulge outward along (nx, ny) → three dir (nx, 0, −ny)
        e.set(0, Math.atan2(nx, -ny) + 0, 0); q4.setFromEuler(e); m4.compose(V(x, y, z), q4, new THREE.Vector3(1, 1, 1)); si.setMatrixAt(k, m4); m4.compose(V(x, y, z + 0.6), q4, new THREE.Vector3(1, 1, 1)); ri.setMatrixAt(k, m4); k++; } }
    grp.add(si, ri); } }

  // ================= office, SW corner of 12th (1375911378) =================
  { const b = B(1375911378); if (b) { const ring = ccw(b.f); let g0 = 1e9; for (const p of ring) g0 = Math.min(g0, gz(p[0], p[1])); const top = g0 + 8.4;
    const t = ctex(128, 256, (g, w, h) => { const M = h / 8.4; g.fillStyle = '#cdbb98'; g.fillRect(0, 0, w, h); g.fillStyle = '#6a4a32'; g.fillRect(0, h - 0.7 * M, w, 0.7 * M); g.fillRect(0, 0, w, 0.5 * M);
      g.fillStyle = '#22282e'; g.fillRect(0, h - 3.3 * M, w, 2.1 * M); g.fillRect(0, h - 7.2 * M, w, 2.3 * M); g.fillStyle = '#8a7a64'; for (let x = 0; x < w; x += w / 3) { g.fillRect(x, h - 3.3 * M, 3, 2.1 * M); g.fillRect(x, h - 7.2 * M, 3, 2.3 * M); } g.fillStyle = 'rgba(170,190,205,0.2)'; g.fillRect(4, h - 7.1 * M, w / 3 - 8, 0.9 * M); });
    const G = new Geo(); wallRing(G, ring, g0 - 0.6, top, 3.6, 9.0); mesh(G, psxMaterial({ map: t })); const RG = new Geo(); capRing(RG, ring, top); mesh(RG, psxMaterial({ tint: 0x7a7066 }));
    for (let i = 0; i < ring.length; i++) { const p = ring[i], q = ring[(i + 1) % ring.length]; F.beam(V(p[0], p[1], top + 0.35), V(q[0], q[1], top + 0.35), 0.5, C(0x6a4a32)); }
    col.addRing(ring, true, { zTop: top, kind: 'building' }); } }

  // ================= NE wedge: 614 / 610 / lot / 606 (frame along the NE carriageway) =================
  const O = [205, 583], d = [-0.6656, 0.7463], nn = [0.7463, 0.6656], P = (s, t) => [O[0] + d[0] * s + nn[0] * (9.6 + t), O[1] + d[1] * s + nn[1] * (9.6 + t)];
  const fang = Math.atan2(d[1], d[0]);   // facade runs along d; faces −nn (toward Broadway)
  const rect = (s0, s1, t0, t1) => [P(s0, t0), P(s0, t1), P(s1, t1), P(s1, t0)].reverse();   // CCW
  const shell = (s0, s1, t0, t1, hgt, tex, tw, th, roofCol) => { const r = ccw(rect(s0, s1, t0, t1)); let g0 = 1e9; for (const p of r) g0 = Math.min(g0, gz(p[0], p[1])); const G = new Geo(); wallRing(G, r, g0 - 0.6, g0 + hgt, tw, th); mesh(G, psxMaterial({ map: tex })); if (roofCol != null) { const RG = new Geo(); capRing(RG, r, g0 + hgt); mesh(RG, psxMaterial({ tint: roofCol })); } col.addRing(r, true, { zTop: g0 + hgt, kind: 'building' }); return g0; };
  const front = (s, t, z, w, h, tex, basicMat = false) => { const [x, y] = P(s, t); const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), basicMat ? new THREE.MeshBasicMaterial({ map: tex, transparent: true }) : psxMaterial({ map: tex })); m.position.copy(V(x, y, z)); m.lookAt(V(x - nn[0], y - nn[1], z)); grp.add(m); return m; };
  // --- 614: green stucco, red trim, stepped parapet ---
  { const stu = ctex(64, 64, (g, w, h) => { g.fillStyle = '#7a8a5a'; g.fillRect(0, 0, w, h); const r = rng(5); for (let i = 0; i < 400; i++) { g.fillStyle = `rgba(${r() < 0.5 ? '255,255,240' : '30,40,20'},0.08)`; g.fillRect(r() * w, r() * h, 2, 2); } });
    const g0 = shell(4, 12.5, 0, 14, 4.4, stu, 4, 4, 0x6a6a60);
    const fac = ctex(256, 160, (g, w, h) => { g.fillStyle = '#7a8a5a'; g.fillRect(0, 0, w, h); const r = rng(9); for (let i = 0; i < 900; i++) { g.fillStyle = `rgba(${r() < 0.5 ? '255,255,240' : '30,40,20'},0.08)`; g.fillRect(r() * w, r() * h, 2, 2); }
      // stepped red-trim parapet line drawn as a band, red window surrounds, door, small "The Broadway Roastery" fascia
      g.fillStyle = '#9a2a22'; g.fillRect(0, 26, w, 7); g.fillStyle = '#9a2a22'; g.fillRect(14, 62, 92, 80); g.fillRect(150, 62, 92, 80); g.fillStyle = '#2a3036'; g.fillRect(19, 70, 82, 70); g.fillRect(155, 70, 82, 70); g.fillStyle = 'rgba(190,210,220,0.3)'; g.fillRect(22, 72, 30, 30); g.fillRect(158, 72, 30, 30);
      g.fillStyle = '#5a2a1a'; g.fillRect(110, 66, 34, 94); g.fillStyle = '#3a1a10'; g.fillRect(114, 72, 26, 88); g.fillStyle = '#e8dcb0'; g.fillRect(156, 44, 84, 16); g.fillStyle = '#2a4a2a'; g.font = 'italic bold 12px Questrial'; g.textAlign = 'center'; g.fillText('The Broadway Roastery', 198, 56); }, false);
    front(8.25, -0.04, g0 + 2.2, 8.5, 5.3, fac);
    // stepped parapet (3 steps up to the centre), red cap
    for (const [s0, s1, hh] of [[4, 12.5, 4.6], [5.6, 10.9, 5.1], [7.2, 9.3, 5.6]]) { const [x, y] = P((s0 + s1) / 2, 0.2); box(x, y, g0, s1 - s0, 0.4, hh, fang, C(0x7a8a5a)); box(x, y, g0 + hh, s1 - s0 + 0.1, 0.5, 0.14, fang, C(0x9a2a22)); }
    // oval "614 BROADWAY" sign on a double-globe lamp at the curb
    const [lx, ly] = P(9.5, -2.6); const lz = gz(lx, ly); box(lx, ly, lz, 0.16, 0.16, 4.4, fang, C(0x161616)); box(lx, ly, lz, 0.36, 0.36, 0.6, fang, C(0x161616)); box(lx, ly, lz + 4.0, 1.3, 0.1, 0.1, fang, C(0x161616));
    for (const s of [-0.62, 0.62]) { const gx = lx + d[0] * s, gy = ly + d[1] * s; basic.push([gx, gy, lz + 4.35, 0.28]); box(gx, gy, lz + 4.0, 0.1, 0.1, 0.12, 0, C(0x161616)); }
    const ov = ctex(256, 128, (g, w, h) => { g.clearRect(0, 0, w, h); g.fillStyle = '#1e5a8a'; g.beginPath(); g.ellipse(128, 64, 124, 60, 0, 0, 6.3); g.fill(); g.strokeStyle = '#e8e0c8'; g.lineWidth = 6; g.beginPath(); g.ellipse(128, 64, 116, 53, 0, 0, 6.3); g.stroke(); g.fillStyle = '#f0e8d0'; g.font = 'bold 40px Questrial'; g.textAlign = 'center'; g.fillText('614 BROADWAY', 128, 78); }, false);
    const om = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 0.75), new THREE.MeshBasicMaterial({ map: ov, transparent: true, side: THREE.DoubleSide })); om.position.copy(V(lx, ly, lz + 2.6)); om.rotation.y = Math.atan2(-nn[1], nn[0]) * 0 + fang + Math.PI / 2 - Math.PI / 2; om.lookAt(V(lx - nn[0], ly - nn[1], lz + 2.6)); grp.add(om);
    col.addCircle(lx, ly, 0.2, { kind: 'pole' }); }
  // --- 610: ODD FELLOWS HALL (2007/09; demolished 2012) ---
  { const br = ctex(128, 128, (g, w, h) => bricks(g, w, h, '#8a3a2a', '#c0a890', rng(31)));
    const g0 = shell(14, 27.5, 0.6, 24, 9.2, br, 3.6, 3.6, 0x5a5550);
    const fac = ctex(256, 176, (g, w, h) => { bricks(g, w, h, '#8a3a2a', '#c0a890', rng(41), 3, 9); const M = h / 9.2;
      g.fillStyle = '#d8ccb0'; g.fillRect(0, 0, w, 0.6 * M); g.fillRect(0, h - 0.6 * M, w, 0.6 * M); g.fillRect(0, h - 3.9 * M, w, 0.25 * M);
      for (let k = 0; k < 4; k++) { const x = 18 + k * 60; g.fillStyle = '#d8ccb0'; g.fillRect(x - 3, h - 8.2 * M, 40, 3.1 * M); g.fillStyle = '#26303a'; g.beginPath(); g.moveTo(x, h - 5.3 * M); g.lineTo(x, h - 7.6 * M); g.arc(x + 17, h - 7.6 * M, 17, Math.PI, 0); g.lineTo(x + 34, h - 5.3 * M); g.fill(); }
      for (const x of [12, 196]) { g.fillStyle = '#26303a'; g.fillRect(x, h - 3.4 * M, 48, 2.2 * M); } g.fillStyle = '#d8ccb0'; g.fillRect(96, h - 4.0 * M, 64, 3.5 * M); g.fillStyle = '#3a2416'; g.fillRect(104, h - 3.6 * M, 48, 3.0 * M);
      g.fillStyle = '#d8ccb0'; g.fillRect(70, 0.75 * M, 116, 0.95 * M); g.fillStyle = '#4a3a2a'; g.font = 'bold 15px Questrial'; g.textAlign = 'center'; g.fillText('I.O.O.F.  HALL', 128, 0.75 * M + 15);
      g.strokeStyle = '#4a3a2a'; g.lineWidth = 2; for (let k = 0; k < 3; k++) { g.beginPath(); g.ellipse(112 + k * 16, h - 4.35 * M, 7, 4, 0, 0, 6.3); g.stroke(); } }, false);
    front(20.75, 0.56, g0 + 4.6, 13.5, 9.2 + 0.0, fac);
    { const [x, y] = P(20.75, 0.3); box(x, y, g0 + 9.2, 13.8, 0.8, 0.5, fang, C(0xd8ccb0)); for (let k = 0; k < 3; k++) box(x - nn[0] * (0.5 + k * 0.35), y - nn[1] * (0.5 + k * 0.35), g0, 3.0, 0.35, 0.45 - k * 0.14, fang, C(0xa8a094)); } }
  // --- gravel strip (2003 demolition) with two parked cars' worth of ruts + a sign ---
  { const r = ctex(64, 64, (g, w, h) => { g.fillStyle = '#8a8274'; g.fillRect(0, 0, w, h); const q = rng(77); for (let i = 0; i < 700; i++) { const v = 90 + q() * 90 | 0; g.fillStyle = `rgb(${v},${v - 6},${v - 14})`; g.fillRect(q() * w, q() * h, 1 + q() * 2, 1 + q() * 2); } });
    const G = new Geo(); const N = 6; for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) { const s0 = 28 + 5 * i / N, s1 = 28 + 5 * (i + 1) / N, t0 = -0.2 + 26 * j / N, t1 = -0.2 + 26 * (j + 1) / N, Q = (s, t) => { const [x, y] = P(s, t); return V(x, y, gz(x, y) + 0.05); }; G.quad(Q(s0, t0), Q(s0, t1), Q(s1, t1), Q(s1, t0), [s0 / 3, t0 / 3, s0 / 3, t1 / 3, s1 / 3, t1 / 3, s1 / 3, t0 / 3]); }
    mesh(G, psxMaterial({ map: r })); const [x, y] = P(30.5, 1); box(x, y, gz(x, y), 0.08, 0.08, 1.6, fang, C(0x6a6a6a)); box(x, y, gz(x, y) + 1.5, 1.1, 0.04, 0.6, fang, C(0xf0f0e8)); }
  // --- 606 seniors' condo: beige siding, 3 storeys, green hip roofs, glass balconies, fieldstone lawn ---
  { const sid = ctex(128, 96, (g, w, h) => { g.fillStyle = '#d6c6a4'; g.fillRect(0, 0, w, h); for (let y = 0; y < h; y += 4) { g.fillStyle = 'rgba(0,0,0,0.1)'; g.fillRect(0, y, w, 1); } g.fillStyle = '#f0e8d4'; g.fillRect(20, 22, 88, 52); g.fillStyle = '#34424c'; g.fillRect(24, 26, 38, 44); g.fillRect(66, 26, 38, 44); g.fillStyle = '#b8a888'; g.fillRect(0, h - 6, w, 6); });
    const s0 = 34.5, s1 = 47, t0 = 5, t1 = 30, H3 = 9.3; const g0 = shell(s0, s1, t0, t1, H3, sid, 4, 3.1, null);
    // green hip roof
    const rr = ccw(rect(s0 - 0.5, s1 + 0.5, t0 - 0.5, t1 + 0.5)), ri = ccw(rect(s0 + 4.5, s1 - 4.5, t0 + 6, t1 - 6)), RG = new Geo(), top = g0 + H3; for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; RG.quad(V(rr[i][0], rr[i][1], top), V(rr[j][0], rr[j][1], top), V(ri[j][0], ri[j][1], top + 3.6), V(ri[i][0], ri[i][1], top + 3.6), [0, 0, 4, 0, 4, 1, 0, 1]); } capRing(RG, ri, top + 3.6);
    const gr = ctex(32, 32, (g, w, h) => { g.fillStyle = '#3e6a4a'; g.fillRect(0, 0, w, h); for (let y = 0; y < h; y += 4) { g.fillStyle = 'rgba(0,0,0,0.25)'; g.fillRect(0, y, w, 1); } }); mesh(RG, psxMaterial({ map: gr }));
    // projecting bays with their own small green hips + glass balconies stacked on the Broadway face
    for (const sb of [s0 + 2.6, s1 - 2.6]) { const [bx, by] = P(sb, t0 - 1.0); box(bx, by, g0, 3.6, 2.0, H3, fang, C(0xcebe9c)); box(bx, by, g0 + H3, 4.0, 2.4, 0.9, fang, C(0x3e6a4a)); for (let f = 1; f < 3; f++) box(bx, by, g0 + f * 3.1 + 0.9, 3.0, 0.06, 1.0, fang, C(0x24282c)); }
    for (let f = 0; f < 3; f++) { const [x, y] = P((s0 + s1) / 2, t0 - 1.1); box(x, y, g0 + f * 3.1 + 0.6, 4.6, 2.2, 0.16, fang, C(0xe0d8c8)); const gm = new THREE.Mesh(new THREE.BoxGeometry(4.6, 1.0, 0.04), new THREE.MeshBasicMaterial({ color: 0x9ab8c4, transparent: true, opacity: 0.4, depthWrite: false })); const [gx, gy] = P((s0 + s1) / 2, t0 - 2.15); gm.position.copy(V(gx, gy, g0 + f * 3.1 + 1.26)); gm.rotation.y = fang; grp.add(gm); }
    col.addBox(...P((s0 + s1) / 2, t0 - 1.0), s1 - s0, 2.2, fang, { zTop: g0 + H3, kind: 'building' });
    // fieldstone landscaped lawn between condo and sidewalk: boulders, low junipers, a cedar fence along the side, kiosk pillar at the curb
    const lawnT = ctex(64, 64, (g, w, h) => { g.fillStyle = '#7a7a52'; g.fillRect(0, 0, w, h); const q = rng(3); for (let i = 0; i < 500; i++) { g.fillStyle = q() < 0.5 ? '#8a8458' : '#5e6040'; g.fillRect(q() * w, q() * h, 1, 2); } });
    const LG = new Geo(); for (let i = 0; i < 6; i++) for (let j = 0; j < 3; j++) { const a0 = s0 - 1 + (s1 - s0 + 6) * i / 6, a1 = s0 - 1 + (s1 - s0 + 6) * (i + 1) / 6, b0 = 0 + 3.2 * j / 3, b1 = 0 + 3.2 * (j + 1) / 3, Q = (s, t) => { const [x, y] = P(s, t); return V(x, y, gz(x, y) + 0.06); }; LG.quad(Q(a0, b0), Q(a0, b1), Q(a1, b1), Q(a1, b0), [a0 / 4, b0 / 4, a0 / 4, b1 / 4, a1 / 4, b1 / 4, a1 / 4, b0 / 4]); } mesh(LG, psxMaterial({ map: lawnT }));
    for (let k = 0; k < 14; k++) { const [x, y] = P(s0 - 0.5 + R() * (s1 - s0 + 4.5), 0.3 + R() * 2.6); const sz = 0.35 + R() * 0.6; box(x, y, gz(x, y) - 0.1, sz * 1.3, sz, sz * 0.8, R() * 3, C([0x8a8478, 0x9a8a70, 0x6e6a64, 0xa89880][k % 4])); }
    for (let k = 0; k < 6; k++) { const [x, y] = P(s0 + 1 + k * 2.2, 2.6); box(x, y, gz(x, y), 0.9, 0.9, 0.5, R(), C(0x3a5a3a)); }
    for (let t = t0; t < t1; t += 2.4) { const [x, y] = P(s0 - 1.0, t); box(x, y, gz(x, y), 0.08, 2.4, 1.8, fang, C(0x8a6a4a)); }
    { const [x, y] = P(s1 + 3.5, -2.4); const z = gz(x, y); cyl(x, y, z, 0.38, 2.4, C(0x2a3a3a), 10); cyl(x, y, z + 2.4, 0.45, 0.18, C(0x1a1a1a), 10); col.addCircle(x, y, 0.4, { zTop: z + 2.6, kind: 'pole' }); } }

  // ================= street furniture =================
  const RED = C(0xb42a22), BLK = C(0x161616), STEEL = C(0x7a7e82);
  const lamp = (x, y, a, dbl, banner) => { const z = gz(x, y); box(x, y, z, 0.32, 0.32, 0.7, a, BLK); box(x, y, z, 0.14, 0.14, 4.6, a, BLK);
    if (dbl) { box(x, y, z + 4.2, 1.3, 0.09, 0.09, a, BLK); for (const s of [-0.62, 0.62]) basic.push([x + Math.cos(a) * s, y + Math.sin(a) * s, z + 4.55, 0.28]); } else basic.push([x, y, z + 4.95, 0.3]);
    lights.push(V(x, y, z + 4.5)); (window.__LAMPQ ||= []).push([x, y, 0]); col.addCircle(x, y, 0.18, { kind: 'pole' }); if (banner) banners.push([x, y, z + 3.0, a]); };
  const banners = [];
  const bench = (x, y, a) => { const z = gz(x, y); for (const s of [-0.7, 0.7]) box(x + Math.cos(a) * s, y + Math.sin(a) * s, z, 0.08, 0.5, 0.42, a, BLK); box(x, y, z + 0.42, 1.8, 0.48, 0.06, a, RED); box(x - Math.sin(a) * -0.24, y + Math.cos(a) * -0.24, z + 0.5, 1.8, 0.05, 0.4, a, RED); col.addBox(x, y, 1.8, 0.5, a, { zTop: z + 0.5, kind: 'bench' }); };
  const guard = (x, y) => { const z = gz(x, y); for (let k = 0; k < 6; k++) { const a = k / 6 * 6.283; box(x + Math.cos(a) * 0.42, y + Math.sin(a) * 0.42, z, 0.04, 0.04, 1.4, a, BLK); } cyl(x, y, z + 1.3, 0.44, 0.08, RED, 10); cyl(x, y, z + 0.5, 0.44, 0.05, RED, 10); col.addCircle(x, y, 0.45, { zTop: z + 1.4, kind: 'pole' }); };
  const bin = (x, y) => { const z = gz(x, y); cyl(x, y, z, 0.3, 0.95, RED, 10); cyl(x, y, z + 0.95, 0.33, 0.08, BLK, 10); col.addCircle(x, y, 0.32, { zTop: z + 1.0, kind: 'bin' }); };
  const bollard = (x, y) => { const z = gz(x, y); cyl(x, y, z, 0.11, 0.9, BLK, 6); cyl(x, y, z + 0.9, 0.13, 0.06, BLK, 6); col.addCircle(x, y, 0.12, { zTop: z + 0.95, kind: 'pole' }); };
  const ubox = (x, y, a, seed) => { const z = gz(x, y); box(x, y, z, 0.9, 0.6, 1.35, a, C(0x5a6a5a)); const t = ctex(64, 96, (g, w, h) => { const r = rng(seed); const pal = ['#e8401a', '#f2c21a', '#2a8ad8', '#38a85a', '#c03aa8', '#f0f0e0']; g.fillStyle = pal[seed % 6]; g.fillRect(0, 0, w, h); for (let k = 0; k < 10; k++) { g.fillStyle = pal[Math.floor(r() * 6)]; g.fillRect(r() * w, r() * h, 8 + r() * 30, 8 + r() * 30); } g.strokeStyle = '#111'; g.lineWidth = 2; for (let k = 0; k < 4; k++) { g.beginPath(); g.arc(r() * w, r() * h, 6 + r() * 14, 0, 6.3); g.stroke(); } }, false);
    for (const s of [1, -1]) { const m = new THREE.Mesh(new THREE.PlaneGeometry(0.88, 1.3), psxMaterial({ map: t })); m.position.copy(V(x - Math.sin(a) * 0.31 * s, y + Math.cos(a) * 0.31 * s, z + 0.67)); m.lookAt(V(x - Math.sin(a) * 2 * s, y + Math.cos(a) * 2 * s, z + 0.67)); grp.add(m); } col.addBox(x, y, 0.9, 0.6, a, { zTop: z + 1.35, kind: 'box' }); };
  // --- Victoria School frontage (east side, y 420–530): shelter + red benches + tree guards + bin + bollards ---
  { const x0 = 248.2, sy = 505; const z = gz(x0, sy), A = Math.PI / 2;   // shelter runs along Broadway (north–south)
    for (const [dx, dy] of [[-0.8, -1.9], [0.8, -1.9], [-0.8, 1.9], [0.8, 1.9]]) box(x0 + dx, sy + dy, z, 0.07, 0.07, 2.4, 0, STEEL);
    box(x0, sy, z + 2.4, 1.9, 4.2, 0.1, 0, C(0x3a3e42)); const gl = new THREE.MeshBasicMaterial({ color: 0xb8d0d8, transparent: true, opacity: 0.32, side: THREE.DoubleSide, depthWrite: false });
    for (const [px, py, w, ry] of [[x0 + 0.8, sy, 3.8, Math.PI / 2], [x0, sy - 1.9, 1.6, 0], [x0, sy + 1.9, 1.6, 0]]) { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, 2.1), gl); m.position.copy(V(px, py, z + 1.2)); m.rotation.y = ry; grp.add(m); }
    col.addBox(x0 + 0.8, sy, 0.1, 3.8, 0, { zTop: z + 2.4, kind: 'wall' }); col.addBox(x0, sy - 1.9, 1.6, 0.1, 0, { zTop: z + 2.4, kind: 'wall' }); col.addBox(x0, sy + 1.9, 1.6, 0.1, 0, { zTop: z + 2.4, kind: 'wall' });
    bench(x0 + 0.5, sy, A); bench(251.5, 499.5, A + 0.3); bench(251.2, 512, A - 0.2); bin(249.4, 509.2);
    const ad = ctex(64, 128, (g, w, h) => { g.fillStyle = '#1a3a6a'; g.fillRect(0, 0, w, h); g.fillStyle = '#f2c21a'; g.font = 'bold 13px Questrial'; g.textAlign = 'center'; g.fillText('SASKATOON', 32, 30); g.fillText('TRANSIT', 32, 46); g.fillStyle = '#fff'; g.font = '10px Questrial'; g.fillText('Route 8', 32, 80); g.fillText('8th St / City Ctr', 32, 94); }, false);
    const am = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 1.7), new THREE.MeshBasicMaterial({ map: ad })); am.position.copy(V(x0 - 0.0, sy + 1.86, z + 1.2)); grp.add(am);
    for (const y of [436, 462, 488, 521]) guard(246.9, y);
    for (const y of [424.5, 426.5, 528.5]) bollard(245.6, y); }
  // --- SW corner of 12th: brick planter wall with spruce + mural utility boxes + orange newspaper box + arrow sign ---
  { const br = C(0x8a4434), cap = C(0xb8a890); for (let x = 197; x < 214; x += 1.0) box(x + 0.5, 525.2, gz(x, 525.2), 1.0, 0.45, 0.75, 0, br); box(205.5, 525.2, gz(205.5, 525.2) + 0.75, 17.2, 0.55, 0.08, 0, cap); col.addBox(205.5, 525.2, 17.2, 0.5, 0, { zTop: gz(205.5, 525.2) + 0.83, kind: 'wall' });
    for (const x of [199.5, 204, 209]) { const z = gz(x, 524); box(x, 524, z, 0.2, 0.2, 1.2, 0, C(0x4a3a2a)); for (let k = 0; k < 4; k++) box(x, 524, z + 1.0 + k * 0.7, 2.2 - k * 0.5, 2.2 - k * 0.5, 0.75, k * 0.4, C(0x2e4a32)); }
    ubox(215.0, 523.4, Math.PI / 2, 4); ubox(246.4, 533.6, 0, 9);
    { const x = 215.2, y = 520.6, z = gz(x, y); box(x, y, z, 0.5, 0.45, 1.05, Math.PI / 2, C(0xe86a10)); box(x, y, z + 1.05, 0.52, 0.47, 0.12, Math.PI / 2, C(0xc85a0c)); col.addBox(x, y, 0.5, 0.45, Math.PI / 2, { zTop: z + 1.1, kind: 'box' }); }
    for (const y of [517.5, 519, 527.8]) bollard(216.0, y); bin(215.4, 517.0);
    { const x = 216.4, y = 529.4, z = gz(x, y); box(x, y, z, 0.12, 0.12, 2.8, 0, STEEL); const t = ctex(64, 64, (g, w, h) => { g.fillStyle = '#f2c21a'; g.beginPath(); g.moveTo(32, 2); g.lineTo(62, 32); g.lineTo(32, 62); g.lineTo(2, 32); g.fill(); g.strokeStyle = '#111'; g.lineWidth = 3; g.stroke(); g.fillStyle = '#111'; g.beginPath(); g.moveTo(18, 38); g.lineTo(38, 38); g.lineTo(38, 46); g.lineTo(50, 32); g.lineTo(38, 18); g.lineTo(38, 26); g.lineTo(18, 26); g.fill(); }, false);
      const m = new THREE.Mesh(new THREE.PlaneGeometry(0.7, 0.7), new THREE.MeshBasicMaterial({ map: t, transparent: true, side: THREE.DoubleSide })); m.position.copy(V(x, y, z + 2.45)); m.rotation.y = Math.PI / 2; grp.add(m); col.addCircle(x, y, 0.1, { kind: 'pole' }); } }
  // --- north stretch lamps (y 545 → bridge), both sides, double globes + Broadway banners; bollards at the bridge ---
  const side = (ids, off) => { const out = []; for (const id of ids) { const r = S.roads.find(q => q.id === id); if (!r) continue; for (let i = 0; i < r.pts.length - 1; i++) { const a = r.pts[i], b = r.pts[i + 1], L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (L < 0.5) continue; const ux = (b[0] - a[0]) / L, uy = (b[1] - a[1]) / L; for (let s = 0; s < L; s += 1) out.push([a[0] + ux * s + uy * off, a[1] + uy * s - ux * off, Math.atan2(uy, ux)]); } } return out; };
  { const NE = side([552426101, 1411680847], 8.6), SW = side([334816397], 8.6); let acc = 0; for (const p of NE) { if (acc++ % 24 === 12 && p[1] > 548) lamp(p[0], p[1], p[2], true, true); } acc = 0; for (const p of SW) { if (acc++ % 24 === 6 && p[1] < 615) lamp(p[0], p[1], p[2], acc % 48 > 24, true); }
    // the Saskatoon Transit bus waiting at the stop by The Broadway (static prop, solid)
    { const r = S.roads.find(q => q.id === 552426101), a = r.pts[2], b = r.pts[3], ux = (b[0] - a[0]) / Math.hypot(b[0] - a[0], b[1] - a[1]), uy = (b[1] - a[1]) / Math.hypot(b[0] - a[0], b[1] - a[1]); const x = a[0] + ux * 6 + uy * 3.6, y = a[1] + uy * 6 - ux * 3.6, an = Math.atan2(uy, ux), z = gz(x, y);
      const bt = ctex(256, 64, (g, w, h) => { g.fillStyle = '#f0f0ec'; g.fillRect(0, 0, w, h); g.fillStyle = '#1e3a8a'; g.fillRect(0, 38, w, 8); g.fillStyle = '#3aa0d8'; g.fillRect(0, 47, w, 4); g.fillStyle = '#20282e'; for (let k = 0; k < 7; k++) g.fillRect(30 + k * 31, 8, 26, 24); g.fillRect(4, 8, 20, 40); g.fillStyle = '#1e3a8a'; g.font = 'bold 9px Questrial'; g.fillText('SASKATOON TRANSIT', 120, 60); }, false);
      const bm = new THREE.Mesh(new THREE.BoxGeometry(12.2, 3.0, 2.55), [psxMaterial({ tint: 0xe8e8e4 }), psxMaterial({ tint: 0xe8e8e4 }), psxMaterial({ tint: 0xd8d8d4 }), psxMaterial({ tint: 0x2a2a2a }), psxMaterial({ map: bt }), psxMaterial({ map: bt })]); bm.position.copy(V(x, y, z + 1.85)); bm.rotation.y = an; grp.add(bm);
      for (const s of [-4, 3.8]) for (const t of [-1.2, 1.2]) box(x + ux * s - uy * t, y + uy * s + ux * t, z, 0.95, 0.3, 0.95, an, C(0x161616)); const sg = ctex(128, 24, (g, w, h) => { g.fillStyle = '#111'; g.fillRect(0, 0, w, h); g.fillStyle = '#f2a01a'; g.font = 'bold 16px Questrial'; g.fillText('8  CITY CENTRE', 6, 18); }, false);
      const sm = new THREE.Mesh(new THREE.PlaneGeometry(2.0, 0.36), new THREE.MeshBasicMaterial({ map: sg })); sm.position.copy(V(x + ux * 6.12, y + uy * 6.12, z + 3.0)); sm.lookAt(V(x + ux * 9, y + uy * 9, z + 3.0)); grp.add(sm); col.addBox(x, y, 12.2, 2.55, an, { zTop: z + 3.35, kind: 'car' }); } }

  // ================= BROADWAY BRIDGE: outer balustrade, bridge lamps, south-end bollards =================
  { const decks = S.bridges.filter(b => b.n === 'Broadway Bridge'); if (decks.length) { const A = decks[0].pts, Bp = decks[1]?.pts || [], w = (decks[0].w || 12) + 1.4, ed = [[], []];
    for (let i = 0; i < A.length; i++) { const a = A[Math.max(0, i - 1)], c = A[Math.min(A.length - 1, i + 1)], L = Math.hypot(c[0] - a[0], c[1] - a[1]) || 1, ux = (c[0] - a[0]) / L, uy = (c[1] - a[1]) / L, p = A[i];
      let ob = 0, bd = 1e9; for (const q of Bp) { const ex = q[0] - p[0], ey = q[1] - p[1], al = Math.abs(ex * ux + ey * uy); if (al < bd) { bd = al; ob = ex * uy - ey * ux; } }   // right-hand offset of the other carriageway
      const rgt = Math.max(w / 2, ob + w / 2) + 0.15, lft = Math.min(-w / 2, ob - w / 2) - 0.15; ed[0].push([p[0] + uy * rgt, p[1] - ux * rgt, p[2]]); ed[1].push([p[0] + uy * lft, p[1] - ux * lft, p[2]]); }
    window.__BWBRIDGE = { rightEdge: ed[0][0], leftEdge: ed[1][0] };
    const bal = new THREE.BoxGeometry(0.14, 0.62, 0.14); const pts = []; const CON = C(0xc8c2b4);
    for (const e of ed) { for (let i = 0; i < e.length - 1; i++) { const a = e[i], b = e[i + 1], L = Math.hypot(b[0] - a[0], b[1] - a[1]), an = Math.atan2(b[1] - a[1], b[0] - a[0]);
        F.beam(V(a[0], a[1], a[2] + 0.12), V(b[0], b[1], b[2] + 0.12), 0.32, CON); F.beam(V(a[0], a[1], a[2] + 0.98), V(b[0], b[1], b[2] + 0.98), 0.3, CON);   // plinth + handrail
        for (let s = 0.2; s < L; s += 0.3) { const t = s / L; pts.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t + 0.58]); }
        col.addSeg([a[0], a[1]], [b[0], b[1]], { zTop: Math.max(a[2], b[2]) + 1.1, zBot: Math.min(a[2], b[2]) - 0.6, kind: 'wall' }); }
      for (let i = 0; i < e.length; i += 2) { const p = e[i]; box(p[0], p[1], p[2], 0.5, 0.5, 1.2, 0, CON); }   // posts every ~12 m
      for (let i = 1; i < e.length; i += 5) { const p = e[i]; box(p[0], p[1], p[2] + 1.2, 0.2, 0.2, 4.8, 0, C(0x2a3a34)); basic.push([p[0], p[1], p[2] + 6.15, 0.34]); box(p[0], p[1], p[2] + 5.9, 0.3, 0.3, 0.14, 0, C(0x2a3a34)); lights.push(V(p[0], p[1], p[2] + 6)); } }
    const bi = new THREE.InstancedMesh(bal, psxMaterial({ tint: 0xc8c2b4 }), pts.length), m4 = new THREE.Matrix4(); pts.forEach((p, k) => { m4.makeTranslation(...V(p[0], p[1], p[2]).toArray()); bi.setMatrixAt(k, m4); }); bi.frustumCulled = false; grp.add(bi);
    // south abutment end posts + bollards guarding the sidewalk entries
    for (const e of ed) { const p = e[0]; box(p[0], p[1], gz(p[0], p[1]) - 0.2, 0.9, 0.9, 1.9, 0, CON); box(p[0], p[1], gz(p[0], p[1]) + 1.7, 1.05, 1.05, 0.2, 0, CON); }
    for (let k = 0; k < 3; k++) { const p = ed[0][0]; const x = p[0] + 2.2 + k * 1.3 * 0.75, y = p[1] - 3 - k * 1.3 * 0.66; bollard(x, y); } } }

  // ================= banners, globes, night glow =================
  { const bt = ctex(64, 160, (g, w, h) => { g.fillStyle = '#8a1a20'; g.fillRect(0, 0, w, h); g.fillStyle = '#f0e8d8'; g.fillRect(4, 4, w - 8, 3); g.fillRect(4, h - 7, w - 8, 3); g.save(); g.translate(w / 2 + 6, h / 2); g.rotate(-Math.PI / 2); g.font = 'bold 22px Questrial'; g.textAlign = 'center'; g.fillText('Broadway', 0, 0); g.restore(); }, false);
    const bm = new THREE.MeshBasicMaterial({ map: bt, side: THREE.DoubleSide }); for (const [x, y, z, a] of banners) { const m = new THREE.Mesh(new THREE.PlaneGeometry(0.62, 1.55), bm); const ox = -Math.sin(a) * 0.4, oy = Math.cos(a) * 0.4; m.position.copy(V(x + ox, y + oy, z)); m.rotation.y = a; grp.add(m); }
    const gG = new THREE.SphereGeometry(1, 8, 6), gM = new THREE.MeshBasicMaterial({ color: 0xf4ecd8 }), gi = new THREE.InstancedMesh(gG, gM, Math.max(1, basic.length)), m4 = new THREE.Matrix4();
    basic.forEach(([x, y, z, r], k) => { m4.compose(V(x, y, z), new THREE.Quaternion(), new THREE.Vector3(r, r * 1.15, r)); gi.setMatrixAt(k, m4); }); grp.add(gi);
    let lit = false; (window.__TICKS ||= []).push(() => { const D = window.__DAY; if (!D) return; if (!lit) { lit = true; lights.forEach((p, k) => { if (k % 2 === 0) D.addLight({ pos: p, col: new THREE.Color(1, 0.86, 0.6), r: 9, k: () => (window.__DAY?.n || 0) }); }); }
      const n = D.n || 0; gM.color.setRGB(0.8 + 0.2 * n, 0.78 + 0.18 * n, 0.72 + 0.1 * n); }); }
  const fm = F.build(); if (fm) { const m = new THREE.Mesh(fm, psxMaterial({ vertexColors: true })); grp.add(m); }
  scene?.add(grp); return { grp, counts: { lamps: lights.length, globes: basic.length, banners: banners.length } };
}
