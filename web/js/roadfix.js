// M11 Chunk 2 (user t380u: "proper road connections"): East-side road connection fixes, data/east/roadfix.json from tools/make_roadfix.py.
//  1. joins   — dangling road ends extended onto the road they meet (Victoria Ave -> Sask Cres E, Hospital Drive loop).
//  2. ramps   — University Bridge east approach: College Drive dipped 4.4 m below the deck end (terrain-draped road vs deck), so the
//               car hit the abutment wall. The 2 m grade under the last ~62 m of College Drive (and the Clarence link off it) is raised
//               into an embankment (1:1.8 grass side slopes) that meets the deck flush. Pure ground.H edit before any draping, so the
//               rendered road, the terrain mesh, feet, board and cars all follow it.
//  3. aprons  — junction fills: the strips end in flat caps, so wherever two+ separate ways meet at an angle a wedge of grass showed
//               through (the sc_0 blob). Each junction gets a draped asphalt apron just under the strips (+0.03, pushed back with a
//               polygon offset so the strips always win) and the terrain is pressed under it.
export async function loadRoadFix(vurl) { try { return await fetch(vurl('data/east/roadfix.json')).then(r => r.json()); } catch (e) { console.warn('roadfix', e); return null; } }
export function applyRoadJoins(S, F) {
  if (!F) return; const R = new Map(S.roads.map(r => [r.id, r]));
  const hAt = (r, j, t) => r.h ? r.h[j] + ((r.h[j + 1] ?? r.h[j]) - r.h[j]) * t : null;
  for (const ins of F.inserts || []) { const r = R.get(ins.id); if (!r) continue; const a = r.pts[ins.after], b = r.pts[ins.after + 1]; if (!a || !b) continue;
    const L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, t = Math.hypot(ins.pt[0] - a[0], ins.pt[1] - a[1]) / L;
    if (r.h) r.h.splice(ins.after + 1, 0, +hAt(r, ins.after, t).toFixed(2)); r.pts.splice(ins.after + 1, 0, ins.pt.slice()); }
  for (const jn of F.joins || []) { const r = R.get(jn.id); if (!r) continue;
    if (jn.at === 'start') { r.pts.unshift(jn.pt.slice()); if (r.h) r.h.unshift(r.h[0]); } else { r.pts.push(jn.pt.slice()); if (r.h) r.h.push(r.h[r.h.length - 1]); } }
  S.__rfx = F;
}
const SS = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
// raise ground.H along a centreline: target(s) blends z0 (s=0) -> natural grade (s=len); side slopes 1:1.8 beyond hw+1
// G = height grid { x0, y0, step, w, h, H, sc } — the old 2 m LiDAR (inside FINE) or the 8 m east grid (Int16 x sc) outside it.
// On the 8 m grid the flat top is widened by one cell so the road edges never interpolate onto the side slope.
function rampH(G, line, z0, len, hw, log, gat) {
  const H = G.H, st = G.step, gw = G.w, gh = G.h, sc = G.sc || 1, flat = hw + 1 + (st > 2 ? st : 0); const cum = [0]; for (let i = 1; i < line.length; i++) cum.push(cum[i - 1] + Math.hypot(line[i][0] - line[i - 1][0], line[i][1] - line[i - 1][1]));
  const at = s => { let i = 1; while (i < line.length - 1 && cum[i] < s) i++; const t = Math.max(0, Math.min(1, (s - cum[i - 1]) / ((cum[i] - cum[i - 1]) || 1))); return [line[i - 1][0] + (line[i][0] - line[i - 1][0]) * t, line[i - 1][1] + (line[i][1] - line[i - 1][1]) * t]; };
  const far = at(len), zf = gat(far[0], far[1]); const tgt = s => zf + (z0 - zf) * (1 - SS(0, len, s));
  const reach = flat + Math.max(0, z0 - zf + 5) * 1.8, xs = line.map(p => p[0]), ys = line.map(p => p[1]);
  const i0 = Math.max(0, Math.floor((Math.min(...xs) - reach - G.x0) / st)), i1 = Math.min(gw - 1, Math.ceil((Math.max(...xs) + reach - G.x0) / st));
  const j0 = Math.max(0, Math.floor((Math.min(...ys) - reach - G.y0) / st)), j1 = Math.min(gh - 1, Math.ceil((Math.max(...ys) + reach - G.y0) / st));
  const H0 = H.slice(0); let n = 0, mx = 0;
  for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const x = G.x0 + i * st, y = G.y0 + j * st; let best = null;
    for (let m = 0; m < line.length - 1; m++) { const a = line[m], b = line[m + 1], dx = b[0] - a[0], dy = b[1] - a[1], l2 = dx * dx + dy * dy || 1, tr = ((x - a[0]) * dx + (y - a[1]) * dy) / l2, t = Math.max(0, Math.min(1, tr));
      const d = Math.hypot(x - a[0] - dx * t, y - a[1] - dy * t); if (!best || d < best.d) best = { d, s: cum[m] + Math.sqrt(l2) * t, pre: m === 0 && tr < -0.01 ? -tr * Math.sqrt(l2) : 0 }; }
    // past the deck end only by one grid cell and only under the carriageway (so the coarse grid can't sag at the joint; stays inside the slab)
    if (!best || best.s > len || (best.pre && (best.pre > st + 0.5 || best.d > flat))) continue;
    const z = tgt(best.s) - Math.max(0, best.d - flat) * (1 / 1.8), k = j * gw + i;
    if (z > H0[k] * sc + 0.01 && z > H[k] * sc) { mx = Math.max(mx, z - H0[k] * sc); H[k] = sc === 1 ? z : Math.round(z / sc); n++; } }
  log.push({ grid: st, cells: n, maxRaise: +mx.toFixed(2), z0: +z0.toFixed(2), zf: +zf.toFixed(2) });
}
const ROFF = { primary: 0.13, primary_link: 0.12, secondary: 0.12, tertiary: 0.11 };
export function applyRamps(S, ground, F, E, FINE) {
  const out = []; if (!F?.ramps || !ground.H) return out;
  const GO = { x0: ground.x0, y0: ground.y0, step: ground.step, w: ground.w, h: ground.h, H: ground.H, sc: 1 }, GE = E?.grid ? { ...(E.hgrid || E.grid), H: E.H, sc: E.grid.scale } : null;
  const gridFor = (x, y) => (!GE || !FINE || (x >= FINE[0] && x <= FINE[2] && y >= FINE[1] && y <= FINE[3])) ? GO : GE, gat = (x, y) => ground.at(x, y); const R = new Map(S.roads.map(r => [r.id, r]));
  const key = p => Math.round(p[0] * 10) + ',' + Math.round(p[1] * 10);
  for (const rp of F.ramps) { const decks = S.bridges.filter(b => b.n === rp.bridge); const ends = decks.flatMap(b => [b.pts[0], b.pts[b.pts.length - 1]]);
    for (const id of rp.roads) { const r = R.get(id); if (!r) continue;
      // which end of the road touches a deck end
      let best = null; for (const e of ends) for (const [ri, p] of [[0, r.pts[0]], [r.pts.length - 1, r.pts[r.pts.length - 1]]]) { const d = Math.hypot(e[0] - p[0], e[1] - p[1]); if (!best || d < best.d) best = { d, e, ri }; }
      if (!best || best.d > 2) continue;
      // centreline from the deck end back along this road, chained through same-named ways until len is covered
      let line = best.ri === 0 ? r.pts.slice() : r.pts.slice().reverse(), cur = r, L = 0; for (let i = 1; i < line.length; i++) L += Math.hypot(line[i][0] - line[i - 1][0], line[i][1] - line[i - 1][1]);
      for (let g = 0; g < 4 && L < rp.len; g++) { const tail = key(line[line.length - 1]); const nx = S.roads.find(q => q !== cur && q.n === r.n && !q.br && (key(q.pts[0]) === tail || key(q.pts[q.pts.length - 1]) === tail)); if (!nx) break;
        const add = key(nx.pts[0]) === tail ? nx.pts.slice(1) : nx.pts.slice(0, -1).reverse(); for (const p of add) { L += Math.hypot(p[0] - line[line.length - 1][0], p[1] - line[line.length - 1][1]); line.push(p); } cur = nx; }
      rampH(gridFor(line[0][0], line[0][1]), line, best.e[2] - (ROFF[r.k] ?? 0.12), Math.min(rp.len, L), r.w / 2, out, gat); out[out.length - 1].road = id; }
    // the slip link that leaves the ramp: start where the ramp put it, ease back to grade over 40 m
    const lk = R.get(rp.link); if (lk) { const p0 = lk.pts[0]; rampH(gridFor(p0[0], p0[1]), lk.pts, ground.at(p0[0], p0[1]), 40, lk.w / 2, out, gat); out[out.length - 1].road = rp.link; } }
  window.__RAMPS = out; return out;
}
// ---------- junction aprons ----------
function apronIndex(F) { if (F.__ai) return F.__ai; const C = 24, G = new Map();
  for (const poly of (F.aprons || []).concat(...Object.values(F.taprons || {}))) { const xs = poly.map(p => p[0]), ys = poly.map(p => p[1]);
    for (let i = Math.floor(Math.min(...xs) / C); i <= Math.floor(Math.max(...xs) / C); i++) for (let j = Math.floor(Math.min(...ys) / C); j <= Math.floor(Math.max(...ys) / C); j++) { const k = i * 100003 + j; if (!G.has(k)) G.set(k, []); G.get(k).push(poly); } }
  return (F.__ai = { C, G }); }
// signed inside-depth of (x,y) in a convex CCW/CW polygon (>0 inside, metres to the nearest edge)
function inside(poly, x, y) { let mn = 1e9, sgn = 0;
  for (let i = 0; i < poly.length; i++) { const a = poly[i], b = poly[(i + 1) % poly.length], ex = b[0] - a[0], ey = b[1] - a[1], L = Math.hypot(ex, ey) || 1, c = (ex * (y - a[1]) - ey * (x - a[0])) / L;
    if (!sgn && Math.abs(c) > 1e-6) sgn = Math.sign(c); if (c * sgn < 0) return -1; mn = Math.min(mn, Math.abs(c)); }
  return mn; }
export function withApronPress(press, F) {
  if (!F?.aprons?.length) return press; const { C, G } = apronIndex(F);
  return (x, y) => { const p = press ? press(x, y) : 0, L = G.get(Math.floor(x / C) * 100003 + Math.floor(y / C)); if (!L) return p; let q = 0;
    for (const poly of L) { const d = inside(poly, x, y); if (d >= 0) q = Math.max(q, 0.06 + 0.39 * Math.min(1, d / 1.5)); } return Math.max(p, q); };
}
// draped apron fans (≤ 5 m sub-triangles), drawn into `geo` through the caller's road-quad recorder (so feet stand on them)
export function drawAprons(F, ground, V, rec) {
  if (!F?.aprons) return 0; let n = 0;
  const P = (x, y) => V(x, y, ground.at(x, y) + 0.03);
  for (const poly of F.aprons) { const cx = poly.reduce((a, p) => a + p[0], 0) / poly.length, cy = poly.reduce((a, p) => a + p[1], 0) / poly.length;
    for (let i = 0; i < poly.length; i++) { const a = poly[i], b = poly[(i + 1) % poly.length];
      const m = Math.max(1, Math.ceil(Math.max(Math.hypot(a[0] - cx, a[1] - cy), Math.hypot(b[0] - cx, b[1] - cy), Math.hypot(b[0] - a[0], b[1] - a[1])) / 5));
      const pt = (u, v) => [cx + (a[0] - cx) * u + (b[0] - cx) * v, cy + (a[1] - cy) * u + (b[1] - cy) * v];   // u,v barycentric toward a,b
      for (let r = 0; r < m; r++) for (let c = 0; c < m - r; c++) {
        const tri = (p, q, s) => { const uv = [p[0] / 4, p[1] / 4, q[0] / 4, q[1] / 4, s[0] / 4, s[1] / 4, s[0] / 4, s[1] / 4]; rec.quad(P(...p), P(...q), P(...s), P(...s), uv, 0); n++; };
        const p00 = pt(r / m, c / m), p10 = pt((r + 1) / m, c / m), p01 = pt(r / m, (c + 1) / m); tri(p00, p10, p01);
        if (c < m - r - 1) { const p11 = pt((r + 1) / m, (c + 1) / m); tri(p10, p11, p01); } } } }
  return n;
}
