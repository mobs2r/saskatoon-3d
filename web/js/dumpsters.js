// m62 (user t450u: Dead Rising / GTA IV storefront clutter): green commercial dumpsters in the back lanes behind commercial blocks.
// Placed beside the lane strip (never in it), clear of buildings, walls and poles (collider grid + the clutter skip test), never near
// a street. Solid (collider + standable lid) and skateable: both long lid edges are grind lines. No text on them (no names to parody).
import * as THREE from 'three';
import { Kit, mat, rng } from './kit3.js';
export function buildDumpsters({ scene, S, ground, col, T = {}, skip = () => false }) {
  const K = new Kit({ col, ground, name: 'dumpsters' }), rnd = rng(6201);
  const [bx0, by0, bx1, by1] = S.play.bounds, inPlay = (x, y) => x > bx0 + 8 && x < bx1 - 8 && y > by0 + 8 && y < by1 - 8;
  // commercial blocks (centroid grid)
  const CC = 40, com = new Set();
  for (const b of S.buildings) { if (!/commercial|office|retail|industrial/.test(b.k || '')) continue; let x = 0, y = 0; for (const p of b.f) { x += p[0]; y += p[1]; } x /= b.f.length; y /= b.f.length; com.add(Math.floor(x / CC) + ',' + Math.floor(y / CC)); }
  const nearCom = (x, y) => { const i = Math.floor(x / CC), j = Math.floor(y / CC); for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) if (com.has((i + a) + ',' + (j + b))) return true; return false; };
  // non-lane roads (streets, walks): keep dumpsters well out of them
  const RC = 10, rg = new Map();
  for (const r of S.roads) { if (r.k === 'alley' || /rail/.test(r.k)) continue; const hw = (r.w || 6) / 2; for (let i = 0; i < r.pts.length - 1; i++) { const a = r.pts[i], b = r.pts[i + 1], n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 3);
    for (let k = 0; k <= n; k++) { const x = a[0] + (b[0] - a[0]) * k / n, y = a[1] + (b[1] - a[1]) * k / n, key = Math.floor(x / RC) + ',' + Math.floor(y / RC); (rg.get(key) || rg.set(key, []).get(key)).push([x, y, hw]); } } }
  const nearRoad = (x, y, pad) => { const i = Math.floor(x / RC), j = Math.floor(y / RC); for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) for (const [px, py, hw] of rg.get((i + a) + ',' + (j + b)) || []) if (Math.hypot(x - px, y - py) < hw + pad) return true; return false; };
  const segD = (x, y, o) => { if (o.t === 1) return Math.hypot(x - o.x, y - o.y) - o.r; const dx = o.bx - o.ax, dy = o.by - o.ay, L2 = dx * dx + dy * dy || 1; const t = Math.max(0, Math.min(1, ((x - o.ax) * dx + (y - o.ay) * dy) / L2)); return Math.hypot(x - o.ax - dx * t, y - o.ay - dy * t); };
  const clear = (x, y) => { for (const o of col.query(x, y)) if (o && (o.t === 0 || o.t === 1) && segD(x, y, o) < 0.45) return false; return true; };
  const body = mat({ map: T.steel, tint: 0x3c5a3e }), lid = mat({ tint: 0x1c241e }), rust = mat({ map: T.steel, tint: 0x5a4030 });
  const L = 1.95, D = 1.2, H = 1.18, placed = []; let n = 0;
  for (const r of S.roads) { if (r.k !== 'alley') continue; const hw = (r.w || 5) / 2; let acc = rnd() * 20;
    for (let i = 0; i < r.pts.length - 1; i++) { const a = r.pts[i], b = r.pts[i + 1], SL = Math.hypot(b[0] - a[0], b[1] - a[1]); if (SL < 4) { acc += SL; continue; } const ux = (b[0] - a[0]) / SL, uy = (b[1] - a[1]) / SL;
      for (let s = 2; s < SL - 2; s += 2) { if ((acc += 2) < 24) continue;
        const mx = a[0] + ux * s, my = a[1] + uy * s; if (!inPlay(mx, my) || !nearCom(mx, my) || rnd() > 0.34) continue;
        const side = rnd() < 0.5 ? -1 : 1, off = hw + D / 2 + 0.35, x = mx - uy * off * side, y = my + ux * off * side, ang = Math.atan2(uy, ux);
        const P = (u, v) => [x + ux * u - uy * v, y + uy * u + ux * v], pts = [[x, y], P(L / 2, D / 2), P(-L / 2, D / 2), P(L / 2, -D / 2), P(-L / 2, -D / 2)];
        if (pts.some(([px, py]) => skip(px, py) || nearRoad(px, py, 1.2) || !clear(px, py))) continue;
        if (placed.some(([px, py]) => Math.hypot(px - x, py - y) < 9)) continue;
        const zs = pts.map(([px, py]) => ground.at(px, py)); if (zs.some(z => !Number.isFinite(z)) || Math.max(...zs) - Math.min(...zs) > 0.45) continue;
        const z0 = Math.min(...zs) + 0.12;   // on casters
        K.box(x, y, z0, L, D, H, body, { a: ang, c: true, kind: 'wall', rep: 1 });
        K.box(x, y, z0 + H, L + 0.06, D + 0.08, 0.06, lid, { a: ang, top: true, rx: (rnd() - 0.5) * 0.04 });   // lid (standable)
        K.box(x, y, z0 + H - 0.08, L + 0.1, D + 0.12, 0.08, rust, { a: ang });                               // rolled rim
        for (const u of [-0.55, 0.55]) { const [px, py] = P(u, -side * (D / 2 + 0.05)); K.box(px, py, z0 + 0.35, 0.34, 0.1, 0.18, rust, { a: ang }); }   // fork pockets (lane side)
        for (const [u, v] of [[-0.8, -0.45], [0.8, -0.45], [-0.8, 0.45], [0.8, 0.45]]) { const [px, py] = P(u, v); K.cyl(px, py, z0 - 0.12, 0.06, 0.12, lid, { seg: 6 }); }
        const zt = z0 + H + 0.07; K.grind('rail_abs', [[...P(-L / 2, D / 2 + 0.04), zt], [...P(L / 2, D / 2 + 0.04), zt]]); K.grind('rail_abs', [[...P(-L / 2, -D / 2 - 0.04), zt], [...P(L / 2, -D / 2 - 0.04), zt]]);
        placed.push([x, y]); n++; acc = 0; } } }
  K.build(scene); console.log('dumpsters:', n); return { n, grp: K.grp };
}
