// Months into the outbreak (user 09:40: NOT a war zone): weathering painted straight onto the Broadway facade canvases, so it sits exactly
// on the 2007/09 buildings. Levels (seeded by OSM id): ~5% burnt-out (soot plumes over black window holes, lights dead), ~13% boarded
// (plywood over upper windows + some shop glass, spray-painted dates), ~37% weathered (grime streaks from the cornice, peeling paint,
// rust drips under the sign band). The rest are just dirty.
const hs = (n) => { let x = Math.sin(n * 57.3 + 91.1) * 43758.5453; return x - Math.floor(x); };
export function decayLevel(id) { const k = hs(id * 0.0137 + 3); return k < 0.08 ? 'burnt' : k < 0.25 ? 'boarded' : k < 0.55 ? 'weathered' : 'clean'; }
export function drawDecay(g, { X, Y, R, L, Hh, upper, glass, id, sfz = 0.3 }) {
  const lvl = decayLevel(id); let s = id % 9973; const r = () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; };
  const W = X(L), H = Y(0);
  // everyone: a little run-off grime under the parapet
  for (let i = 0; i < 6 + L; i++) { const x = r() * L, len = 0.4 + r() * (lvl === 'clean' ? 0.8 : 2.4); const gr = g.createLinearGradient(0, Y(Hh), 0, Y(Hh - len)); gr.addColorStop(0, 'rgba(30,26,22,0.35)'); gr.addColorStop(1, 'rgba(30,26,22,0)'); g.fillStyle = gr; g.fillRect(X(x), Y(Hh), X(0.12 + r() * 0.3), Y(Hh - len) - Y(Hh)); }
  if (lvl === 'clean') return lvl;
  // peeling paint: pale flakes with dark edges
  for (let i = 0; i < 10 + L * 1.5; i++) { const x = r() * L, z = 1 + r() * (Hh - 1.5), w = 0.15 + r() * 0.5, h = 0.1 + r() * 0.35; g.fillStyle = 'rgba(20,16,12,0.35)'; g.fillRect(X(x) - 1, Y(z + h) - 1, X(w) + 2, Y(z) - Y(z + h) + 2); g.fillStyle = `rgba(${200 + r() * 30},${190 + r() * 30},${170 + r() * 30},0.75)`; g.fillRect(X(x), Y(z + h), X(w), Y(z) - Y(z + h)); }
  // rust drips under the sign band / from fixings
  for (let i = 0; i < 4 + L * 0.4; i++) { const x = r() * L, z0 = Math.min(Hh - 0.3, (sfz || 0.3) + 3.0), len = 0.6 + r() * 1.6; const gr = g.createLinearGradient(0, Y(z0), 0, Y(z0 - len)); gr.addColorStop(0, 'rgba(120,58,22,0.6)'); gr.addColorStop(1, 'rgba(120,58,22,0)'); g.fillStyle = gr; g.fillRect(X(x), Y(z0), Math.max(2, X(0.06)), Y(z0 - len) - Y(z0)); }
  if (lvl === 'weathered') return lvl;
  const ply = (x0, z0, x1, z1) => { R(x0, z0, x1, z1, '#b08a58'); g.fillStyle = 'rgba(70,50,30,0.5)'; g.fillRect(X(x0), Y(z1), X(x1) - X(x0), 2); g.fillRect(X(x0), Y(z0) - 2, X(x1) - X(x0), 2); for (let k = 0; k < 3; k++) { g.fillStyle = 'rgba(60,40,20,0.25)'; g.fillRect(X(x0 + (x1 - x0) * r()), Y(z1), 1, Y(z0) - Y(z1)); } };
  if (lvl === 'boarded') {
    for (const [x0, z0, x1, z1] of upper) if (r() < 0.6) ply(x0 - 0.05, z0 - 0.05, x1 + 0.05, z1 + 0.05); else if (r() < 0.3) { R(x0, z0, x1, z1, '#0c0c0e'); }
    let k = 0; for (const [x0, z0, x1, z1] of glass) if (r() < 0.3 && (x1 - x0) > 0.5) { /* smashed pane: dark hole + jagged shards left in the frame + star cracks */ R(x0, z0, x1, z1, '#0d0d10'); g.fillStyle = 'rgba(150,170,180,0.55)'; const yb = Y(z0), yt = Y(z1), xa = X(x0), xb = X(x1); g.beginPath(); g.moveTo(xa, yb); g.lineTo(xa + (xb - xa) * 0.35, yb); g.lineTo(xa + (xb - xa) * 0.12, yb - (yb - yt) * 0.45); g.lineTo(xa, yb - (yb - yt) * 0.7); g.closePath(); g.fill(); g.beginPath(); g.moveTo(xb, yt); g.lineTo(xb - (xb - xa) * 0.4, yt); g.lineTo(xb, yt + (yb - yt) * 0.35); g.closePath(); g.fill(); g.strokeStyle = 'rgba(200,210,215,0.6)'; g.lineWidth = 1; const cx0 = (xa + xb) / 2 + (r() - 0.5) * (xb - xa) * 0.4, cy0 = (yb + yt) / 2; for (let k2 = 0; k2 < 7; k2++) { const a = r() * 6.283, l = (xb - xa) * (0.2 + r() * 0.4); g.beginPath(); g.moveTo(cx0, cy0); g.lineTo(cx0 + Math.cos(a) * l, cy0 + Math.sin(a) * l); g.stroke(); } } else if (r() < 0.5 && (x1 - x0) > 0.5 && (z1 - z0) > 1.0) { ply(x0, z0, x1, z1); if (k++ < 2) { g.fillStyle = 'rgba(200,30,20,0.85)'; g.font = `${Math.round(Y(0) - Y(0.32))}px sans-serif`; g.fillText(['OCT 07', 'NO ONE INSIDE', 'ЗАКРЫТО', '3 ALIVE →'][Math.floor(r() * 4)], X(x0 + 0.1), Y(z0 + (z1 - z0) * 0.55)); } }
    return lvl; }
  // burnt: window holes gone black, soot plumes licking up the wall above each, scorched shopfront
  const plume = (x0, x1, z) => { const cx = X((x0 + x1) / 2), w = X(x1) - X(x0); const gr = g.createRadialGradient(cx, Y(z), w * 0.2, cx, Y(z + 1.6), w * 1.4); gr.addColorStop(0, 'rgba(10,8,6,0.9)'); gr.addColorStop(0.6, 'rgba(20,16,12,0.45)'); gr.addColorStop(1, 'rgba(20,16,12,0)'); g.fillStyle = gr; g.fillRect(cx - w * 1.5, Y(z + 2.6), w * 3, Y(z) - Y(z + 2.6)); };
  for (const [x0, z0, x1, z1] of upper) { plume(x0, x1, z1 - 0.2); R(x0, z0, x1, z1, '#060606'); }
  for (const [x0, z0, x1, z1] of glass) { plume(x0, x1, z1 - 0.3); R(x0, z0, x1, z1, '#080707'); }
  g.fillStyle = 'rgba(12,10,8,0.55)'; g.fillRect(0, Y(4.2), W, Y(0) - Y(4.2)); void H;
  return lvl;
}
