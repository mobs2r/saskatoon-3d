// Fence clean-up before meshing (parkour.json lot-line fences are inferred per lot, so neighbours double up):
//  • pieces inside a building footprint are dropped (no fence through garages/houses)
//  • overlapping fences on the same lot line keep ONE: wall > OSM > wood back-lane > wood side-yard > chain-link back-lane > chain-link side-yard
//  • a lower-priority fence that crosses a kept one is cut there (no panels/posts poking through the privacy fence)
// Result is re-assembled into polylines so posts aren't doubled up at shared vertices.
export function cleanFences(barriers, inBuilding = () => false) {
  const prio = (f) => f.k !== 'fence' ? 0 : /^osm/.test(f.src || '') ? 1 : f.style === 'wood' ? (/back lane/.test(f.src || '') ? 2 : 3) : (/back lane/.test(f.src || '') ? 4 : 5);
  const pieces = [];
  barriers.forEach((f, fi) => { const p = f.pts; for (let i = 0; i < p.length - 1; i++) { const a = p[i], b = p[i + 1], L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (L < 0.05) continue; const n = Math.max(1, Math.ceil(L / 1.2));
    for (let k = 0; k < n; k++) { const t0 = k / n, t1 = (k + 1) / n; pieces.push({ fi, si: i, k, n, pr: prio(f), a: [a[0] + (b[0] - a[0]) * t0, a[1] + (b[1] - a[1]) * t0], b: [a[0] + (b[0] - a[0]) * t1, a[1] + (b[1] - a[1]) * t1] }); } } });
  const cell = 4, grid = new Map(), keyOf = (x, y) => Math.floor(x / cell) + ',' + Math.floor(y / cell);
  const near = (p) => { const out = [], xs = [Math.min(p.a[0], p.b[0]) - 1, Math.max(p.a[0], p.b[0]) + 1], ys = [Math.min(p.a[1], p.b[1]) - 1, Math.max(p.a[1], p.b[1]) + 1];
    for (let i = Math.floor(xs[0] / cell); i <= Math.floor(xs[1] / cell); i++) for (let j = Math.floor(ys[0] / cell); j <= Math.floor(ys[1] / cell); j++) for (const q of grid.get(i + ',' + j) || []) out.push(q); return out; };
  const add = (p) => { const xs = [Math.min(p.a[0], p.b[0]), Math.max(p.a[0], p.b[0])], ys = [Math.min(p.a[1], p.b[1]), Math.max(p.a[1], p.b[1])]; for (let i = Math.floor(xs[0] / cell); i <= Math.floor(xs[1] / cell); i++) for (let j = Math.floor(ys[0] / cell); j <= Math.floor(ys[1] / cell); j++) { const k = i + ',' + j; (grid.get(k) || grid.set(k, []).get(k)).push(p); } };
  const conflict = (p, q) => {
    const dx = q.b[0] - q.a[0], dy = q.b[1] - q.a[1], L = Math.hypot(dx, dy) || 1, ux = dx / L, uy = dy / L, px = p.b[0] - p.a[0], py = p.b[1] - p.a[1], Lp = Math.hypot(px, py) || 1;
    const cross = Math.abs(ux * py / Lp - uy * px / Lp), mx = (p.a[0] + p.b[0]) / 2, my = (p.a[1] + p.b[1]) / 2, t = ((mx - q.a[0]) * ux + (my - q.a[1]) * uy) / L, lat = Math.abs(-(mx - q.a[0]) * uy + (my - q.a[1]) * ux);
    if (cross < 0.34 && lat < 0.6 && t > -0.15 && t < 1.15) return true;                                  // same lot line, overlapping
    // proper crossing (not a T-junction at an end): cut the lower-priority piece
    const d = px * dy - py * dx; if (Math.abs(d) < 1e-6) return false; const s = ((q.a[0] - p.a[0]) * dy - (q.a[1] - p.a[1]) * dx) / d, u = ((q.a[0] - p.a[0]) * py - (q.a[1] - p.a[1]) * px) / d;
    return s > 0.04 && s < 0.96 && u > -0.02 && u < 1.02;
  };
  const order = pieces.map((p, i) => i).sort((i, j) => pieces[i].pr - pieces[j].pr || i - j); let dropped = 0;
  for (const i of order) { const p = pieces[i]; const mx = (p.a[0] + p.b[0]) / 2, my = (p.a[1] + p.b[1]) / 2;
    if (p.pr > 0 && (inBuilding(mx, my) || inBuilding(p.a[0], p.a[1]) && inBuilding(p.b[0], p.b[1]))) { p.drop = true; dropped++; continue; }
    if (near(p).some(q => q.fi !== p.fi && conflict(p, q))) { p.drop = true; dropped++; continue; } add(p); }
  // re-assemble runs of kept, contiguous pieces per fence; vertices only at original corners and at cuts
  const out = []; let run = [];
  const flush = () => { if (run.length) { const pts = [run[0].a.slice()]; run.forEach((p, k) => { if (k === run.length - 1 || run[k + 1].si !== p.si) pts.push(p.b.slice()); }); out.push({ ...barriers[run[0].fi], pts }); } run = []; };
  for (const p of pieces) { if (p.drop) { flush(); continue; } const last = run[run.length - 1]; if (last && (last.fi !== p.fi || Math.hypot(last.b[0] - p.a[0], last.b[1] - p.a[1]) > 1e-6)) flush(); run.push(p); }
  flush();
  return { barriers: out, dropped, pieces: pieces.length };
}
