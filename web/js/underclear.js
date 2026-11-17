// Under-bridge clearance (bridge sweep, user t362u): the LiDAR DTM re-fill + deck re-seating left some streets/paths passing under
// overpasses with 2-3 m of headroom (Ruth St W, Lorne, Taylor St W, 8th St W, 19th St E, the 8th St freeway footways, a ramp under
// the freeway at 25th) and a few spots where terrain pokes through a deck (River Landing, the University Bridge walkway, the
// Idylwyld deck north of 8th). Before any road is draped or the terrain mesh is built:
//  1. every road/path crossing under a deck (away from the deck ends) gets its real-world headroom back: the grade under it is
//     lowered (up to 3 m, smooth 30 m approach ramps, corridor = carriageway + sidewalks) and any shortfall left is taken out of
//     the deck with a gentle hump between its ends. Target: 4.8 m for roads, 3.0 m for footways/paths.
//  2. terrain under any deck (≥ 6 m from its ends) is held 0.4 m below the deck soffit, so nothing pokes through.
// Pure data pass on ground.H (2 m grid) and S.bridges z; tools/bridgeprobe.mjs re-checks it.
const SS = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const segX = (a, b, c, d) => { const r0 = b[0] - a[0], r1 = b[1] - a[1], s0 = d[0] - c[0], s1 = d[1] - c[1], den = r0 * s1 - r1 * s0; if (Math.abs(den) < 1e-9) return null;
  const t = ((c[0] - a[0]) * s1 - (c[1] - a[1]) * s0) / den, u = ((c[0] - a[0]) * r1 - (c[1] - a[1]) * r0) / den; return t >= 0 && t <= 1 && u >= 0 && u <= 1 ? [t, u] : null; };
const ROADW = { motorway: 11, motorway_link: 7, trunk: 11, primary: 13, secondary: 12, tertiary: 11, residential: 9, unclassified: 8, service: 6, footway: 2.5, path: 2.5, cycleway: 3, steps: 2, pedestrian: 4 };
export const UNDERCLEAR = { fixes: [], pokes: 0 };
export function underClear(S, ground) {
  const G = ground, H = G.H, st = G.step, gw = G.w, gh = G.h; if (!H || !S.bridges) return UNDERCLEAR;
  const thick = b => b.k === 'truss1907' ? 0.7 : b.k === 'foot' ? 0.6 : 1.5;
  const decks = S.bridges.filter(b => b.pts?.length > 1 && b.pts.every(p => p[2] != null)).map(b => { const L = [0]; for (let i = 1; i < b.pts.length; i++) L.push(L[i - 1] + Math.hypot(b.pts[i][0] - b.pts[i - 1][0], b.pts[i][1] - b.pts[i - 1][1])); return { b, L, acc: L[L.length - 1], th: thick(b) }; });
  const cuts = [], bumps = [];
  for (const D of decks) { const P = D.b.pts;
    for (const r of S.roads) { if (r.br || r.tu || !r.pts || r.k === 'rail') continue; const Q = r.pts, foot = /footway|path|cycleway|steps|pedestrian/.test(r.k), need0 = foot ? 3.0 : 4.8;
      for (let j = 0; j < Q.length - 1; j++) for (let i = 0; i < P.length - 1; i++) { const q = segX(P[i], P[i + 1], Q[j], Q[j + 1]); if (!q) continue;
        const sd = D.L[i] + (D.L[i + 1] - D.L[i]) * q[0]; if (sd < 5 || sd > D.acc - 5) continue;
        const x = P[i][0] + (P[i + 1][0] - P[i][0]) * q[0], y = P[i][1] + (P[i + 1][1] - P[i][1]) * q[0], z = P[i][2] + (P[i + 1][2] - P[i][2]) * q[0], clr = z - D.th - G.at(x, y);
        if (clr >= need0 || clr < -3) continue;   // < -3: a deck-end tie-in, not an underpass
        const need = need0 - clr, dg = Math.min(3.0, need), dd = Math.min(2.5, need - dg), a = Math.atan2(Q[j + 1][1] - Q[j][1], Q[j + 1][0] - Q[j][0]);
        cuts.push({ x, y, a, hw: (r.w || ROADW[r.k] || 8) / 2 + (foot ? 1 : 3.5), dg, along: (D.b.w || 10) / 2 + 3 });
        if (dd > 0.05) bumps.push({ D, sd, dd });
        UNDERCLEAR.fixes.push({ deck: D.b.n || D.b.k, road: r.n || r.k, x: +x.toFixed(1), y: +y.toFixed(1), clr: +clr.toFixed(2), lower: +dg.toFixed(2), raise: +dd.toFixed(2) }); } } }
  // 1a. lower the grade along each under-road corridor (take the deepest cut where corridors overlap)
  const H0 = H.slice();
  for (const c of cuts) { const R = c.along + 30, ca = Math.cos(c.a), sa = Math.sin(c.a), ext = R + c.hw + 6;
    const i0 = Math.max(0, Math.floor((c.x - ext - G.x0) / st)), i1 = Math.min(gw - 1, Math.ceil((c.x + ext - G.x0) / st)), j0 = Math.max(0, Math.floor((c.y - ext - G.y0) / st)), j1 = Math.min(gh - 1, Math.ceil((c.y + ext - G.y0) / st));
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const x = G.x0 + i * st - c.x, y = G.y0 + j * st - c.y, s = Math.abs(x * ca + y * sa), t = Math.abs(-x * sa + y * ca);
      const w = (1 - SS(c.hw, c.hw + 5, t)) * (s < c.along ? 1 : 0.5 + 0.5 * Math.cos(Math.PI * Math.min(1, (s - c.along) / 30))); if (w <= 0.001) continue;
      const k = j * gw + i, v = Math.max(1.0, H0[k] - c.dg * w); if (v < H[k]) H[k] = v; } }
  // 1b. any headroom still missing comes out of the deck: a smooth hump peaking over the crossing, zero at both deck ends
  for (const { D, sd, dd } of bumps) D.b.pts.forEach((p, i) => { const s = D.L[i]; if (s <= 0 || s >= D.acc) return; const u = s < sd ? s / sd : (D.acc - s) / (D.acc - sd); p[2] = +(p[2] + dd * Math.sin(Math.PI / 2 * Math.min(1, u)) ** 2).toFixed(2); });
  // 2. nothing pokes through a deck: hold the terrain under each deck (≥ 6 m from its ends) inside the slab
  for (const D of decks) { const P = D.b.pts, hw = (D.b.w || 8) / 2 - 0.5;
    for (let i = 0; i < P.length - 1; i++) { const a = P[i], b = P[i + 1], L = D.L[i + 1] - D.L[i]; if (L < 1e-3) continue; const ux = (b[0] - a[0]) / L, uy = (b[1] - a[1]) / L;
      for (let s = 0; s <= L; s += 1) { const sd = D.L[i] + s; if (sd < 6 || sd > D.acc - 6) continue; const cx = a[0] + ux * s, cy = a[1] + uy * s, z = a[2] + (b[2] - a[2]) * s / L - Math.min(0.45, D.th * 0.5);   // tucked inside the slab
        for (let o = -hw; o <= hw; o += 1) { const x = cx - uy * o, y = cy + ux * o, ii = Math.round((x - G.x0) / st), jj = Math.round((y - G.y0) / st); if (ii < 0 || jj < 0 || ii >= gw || jj >= gh) continue; const k = jj * gw + ii; if (H[k] > z) { H[k] = z; UNDERCLEAR.pokes++; } } } } }
  window.__UNDERCLEAR = UNDERCLEAR; return UNDERCLEAR;
}
// M10 visual pass (user t372-375u): single/double-cell LiDAR spikes read as grass/rock PYRAMIDS at eye level (River Landing, under
// several decks). Any 2 m cell standing > 1.6 m above every one of its 8 neighbours (or a 2-cell ridge > 2.2 m over its ring) drops to
// the neighbours' mean. Real slopes/bluffs never trigger it (they always have a neighbour within 1.6 m).
export function despike(ground) {
  const H = ground.H, W = ground.w, Hn = H.length / W | 0; let n = 0;
  for (let pass = 0; pass < 2; pass++) for (let j = 2; j < Hn - 2; j++) for (let i = 2; i < W - 2; i++) { const k = j * W + i, h = H[k]; let mx = -1e9, s = 0;
    for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) { if (!di && !dj) continue; const v = H[k + dj * W + di]; if (v > mx) mx = v; s += v; }
    if (h > mx + 1.6) { H[k] = s / 8; n++; continue; }
    // 2-cell ridge: compare with the 5×5 ring
    if (pass === 1) { let rm = -1e9, rs = 0, c = 0; for (let dj = -2; dj <= 2; dj++) for (let di = -2; di <= 2; di++) { if (Math.abs(di) < 2 && Math.abs(dj) < 2) continue; const v = H[k + dj * W + di]; if (v > rm) rm = v; rs += v; c++; }
      if (h > rm + 2.2) { H[k] = rs / c; n++; } } }
  console.log('despike: cells', n); return n;
}
// M10: River Landing riverside walk deck stands on the bank edge; the 2 m DTM made the bank a stair-stepped rock cliff ('pyramids').
// Real promenade: a vertical concrete river wall straight down from the walk into the water. Cut the bank on the river side of the
// deck to below water (≤ 14 m out) — world.js draws the wall (S.__rlWall: per-segment river side).
export function riverWall(S, ground) {
  const b = S.bridges.find(q => q.n === 'River Landing'); if (!b) return; const H = ground.H, st = ground.step, W = ground.w, pts = b.pts, sides = [];
  const at = (x, y) => ground.at(x, y);
  for (let i = 0; i < pts.length - 1; i++) { const a = pts[i], c = pts[i + 1], dx = c[0] - a[0], dy = c[1] - a[1], L = Math.hypot(dx, dy) || 1, nx = -dy / L, ny = dx / L, mx = (a[0] + c[0]) / 2, my = (a[1] + c[1]) / 2;
    const s = at(mx + nx * 12, my + ny * 12) < at(mx - nx * 12, my - ny * 12) ? 1 : -1; sides.push(s);
    for (let t = -1; t <= L + 1; t += st / 2) for (let o = b.w / 2 + 0.9; o <= b.w / 2 + 14; o += st / 2) { const x = a[0] + dx / L * t + nx * s * o, y = a[1] + dy / L * t + ny * s * o, i2 = Math.round((x - ground.x0) / st), j2 = Math.round((y - ground.y0) / st), k = j2 * W + i2; if (k >= 0 && k < H.length) H[k] = Math.min(H[k], -1.2); } }
  S.__rlWall = sides;
}
