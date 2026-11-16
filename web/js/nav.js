// Zombie navigation: a local nav grid (0.5 m cells, 100 x 100 m window that follows the player) baked from the SAME colliders the
// player collides with (buildings, fences, walls, cars, props taller than a step), plus a Dijkstra flow field toward the player.
// Zombies with a clear line walk straight at you; around corners they follow the field (no more grinding into walls).
// Debug: ?navdbg (or window.__NAV.debug(true)) draws blocked cells + flow arrows around the player.
import * as THREE from 'three';
import { V } from './world.js';

export function makeNav({ col, ground, scene, player }) {
  const N = 200, C = 0.5, R = 0.36, STEP = 0.4;   // 0.5 m cells over a 100 m window; R ≥ half the cell diagonal so no thin wall can slip between two free cell centres
  const blocked = new Uint8Array(N * N), dist = new Float32Array(N * N), heap = new Int32Array(N * N * 4);
  let ox = 0, oy = 0, built = false, tgt = -1, fieldT = 0, buildMs = 0, fieldMs = 0, interiorKey = null;
  const idx = (i, j) => j * N + i, cellOf = (x, y) => { const i = Math.floor((x - ox) / C), j = Math.floor((y - oy) / C); return i < 0 || j < 0 || i >= N || j >= N ? -1 : idx(i, j); };
  function cellBlocked(x, y, feet) {
    const seen = new Set([...col.query(x - R, y - R), ...col.query(x + R, y - R), ...col.query(x - R, y + R), ...col.query(x + R, y + R)]);   // obstacles just across a hash-cell border count too
    for (const o of seen) {
      if (o.zTop <= feet + STEP || o.zBot > feet + 1.9) continue;
      if (o.t === 0) { const dx = o.bx - o.ax, dy = o.by - o.ay, L2 = dx * dx + dy * dy || 1; let t = ((x - o.ax) * dx + (y - o.ay) * dy) / L2; t = Math.max(0, Math.min(1, t)); if (Math.hypot(x - o.ax - dx * t, y - o.ay - dy * t) < R) return 1; }
      else if (Math.hypot(x - o.x, y - o.y) < o.r + R) return 1;
    }
    return 0;
  }
  function build(cx, cy) {
    const t0 = performance.now(); ox = Math.floor(cx - N * C / 2); oy = Math.floor(cy - N * C / 2);
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const x = ox + (i + 0.5) * C, y = oy + (j + 0.5) * C; blocked[idx(i, j)] = cellBlocked(x, y, ground.at(x, y)); }
    // steep terrain (riverbank cut > ~50°) is a wall for the dead too
    for (let j = 1; j < N - 1; j++) for (let i = 1; i < N - 1; i++) { const k = idx(i, j); if (blocked[k]) continue; const x = ox + (i + 0.5) * C, y = oy + (j + 0.5) * C, h = ground.at(x, y); if (Math.abs(ground.at(x + C, y) - h) > 0.6 || Math.abs(ground.at(x, y + C) - h) > 0.6) blocked[k] = 2; }
    built = true; tgt = -1; buildMs = performance.now() - t0; if (dbg) drawDbg(true);
  }
  // Dijkstra from the player's cell (8-neighbour, no corner cutting)
  function field(goal) {
    const t0 = performance.now(); dist.fill(Infinity); if (goal < 0) return; let hn = 0;
    const push = (k, d) => { let i = hn++; heap[i] = k; while (i > 0) { const p = (i - 1) >> 1; if (dist[heap[p]] <= d) break; heap[i] = heap[p]; i = p; } heap[i] = k; };
    const pop = () => { const top = heap[0], last = heap[--hn]; let i = 0; const d = dist[last]; for (;;) { let c = 2 * i + 1; if (c >= hn) break; if (c + 1 < hn && dist[heap[c + 1]] < dist[heap[c]]) c++; if (dist[heap[c]] >= d) break; heap[i] = heap[c]; i = c; } heap[i] = last; return top; };
    dist[goal] = 0; push(goal, 0); const seen = new Uint8Array(N * N);
    while (hn) { const k = pop(); if (seen[k]) continue; seen[k] = 1; const i = k % N, j = (k / N) | 0, dk = dist[k];
      for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) { if (!di && !dj) continue; const ni = i + di, nj = j + dj; if (ni < 0 || nj < 0 || ni >= N || nj >= N) continue; const nk = idx(ni, nj); if (blocked[nk] || seen[nk]) continue;
        if (di && dj && (blocked[idx(i + di, j)] || blocked[idx(i, j + dj)])) continue; const nd = dk + (di && dj ? 1.4142 : 1); if (nd < dist[nk] && hn < heap.length) { dist[nk] = nd; push(nk, nd); } } }
    fieldMs = performance.now() - t0;
  }
  function update(dt) {
    const P = player.p, ik = window.__INT?.inside?.id || null;
    if (!built || Math.abs(P.x - (ox + N * C / 2)) > 25 || Math.abs(P.y - (oy + N * C / 2)) > 25 || ik !== interiorKey) { interiorKey = ik; build(P.x, P.y); }
    fieldT -= dt; let g = cellOf(P.x, P.y); if (g >= 0 && blocked[g]) { /* standing in a blocked cell (on a car, against a wall): seed from nearest free */ let best = -1, bd = 9; const gi = g % N, gj = (g / N) | 0; for (let dj = -2; dj <= 2; dj++) for (let di = -2; di <= 2; di++) { const ni = gi + di, nj = gj + dj; if (ni < 0 || nj < 0 || ni >= N || nj >= N) continue; const k = idx(ni, nj); if (!blocked[k] && di * di + dj * dj < bd) { bd = di * di + dj * dj; best = k; } } g = best; }
    if (g !== tgt && fieldT <= 0) { tgt = g; fieldT = 0.35; field(g); if (dbg) drawDbg(false); }
  }
  // direction for an agent at (x,y): null = no info (outside the window / unreachable) -> caller walks straight
  function dir(x, y) {
    const k = cellOf(x, y); if (k < 0 || !isFinite(dist[k]) && !blocked[k]) return null;
    let i = k % N, j = (k / N) | 0, best = k, bd = blocked[k] ? Infinity : dist[k];
    if (blocked[k]) { for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) { const ni = i + di, nj = j + dj; if (ni < 0 || nj < 0 || ni >= N || nj >= N) continue; const nk = idx(ni, nj); if (!blocked[nk] && dist[nk] < bd) { bd = dist[nk]; best = nk; } } if (best === k) return null; }
    // look two steps down the field for a smoother line
    for (let s = 0; s < 4; s++) { const bi = best % N, bj = (best / N) | 0; let nb = best, nbd = dist[best];
      for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) { const ni = bi + di, nj = bj + dj; if (ni < 0 || nj < 0 || ni >= N || nj >= N) continue; const nk = idx(ni, nj); if (blocked[nk]) continue; if (di && dj && (blocked[idx(bi + di, bj)] || blocked[idx(bi, bj + dj)])) continue; if (dist[nk] < nbd) { nbd = dist[nk]; nb = nk; } }
      best = nb; }
    if (!isFinite(dist[best])) return null;
    const tx = ox + ((best % N) + 0.5) * C, ty = oy + (((best / N) | 0) + 0.5) * C, dx = tx - x, dy = ty - y, l = Math.hypot(dx, dy); if (l < 1e-3) return null; return { x: dx / l, y: dy / l, d: dist[best] };
  }
  // line of sight for a body, not a ray: centre + both shoulders (±0.38 m) must be clear, else take the field
  const clear = (x, y, tx, ty, feet) => { const dx = tx - x, dy = ty - y, l = Math.hypot(dx, dy); if (l < 0.5) return true; const ux = dx / l, uy = dy / l; for (const o of [0, 0.38, -0.38]) { if (col.probe(x - uy * o, y + ux * o, ux, uy, l, feet, STEP)) return false; } return true; };
  // ---------- debug overlay ----------
  let dbg = /[?&]navdbg/.test(location.search), blkMesh = null, arrows = null;
  const blkMat = new THREE.MeshBasicMaterial({ color: 0xe02330, transparent: true, opacity: 0.55, depthWrite: false, fog: false }), freeMat = new THREE.LineBasicMaterial({ color: 0x39ff9a, transparent: true, opacity: 0.8, fog: false });
  function drawDbg(full) {
    if (full || !blkMesh) { if (blkMesh) { scene.remove(blkMesh); blkMesh.geometry.dispose(); } let n = 0; for (let k = 0; k < N * N; k++) if (blocked[k]) n++;
      blkMesh = new THREE.InstancedMesh(new THREE.PlaneGeometry(C * 0.92, C * 0.92).rotateX(-Math.PI / 2), blkMat, Math.max(1, n)); const m4 = new THREE.Matrix4(); let c = 0;
      for (let k = 0; k < N * N; k++) if (blocked[k]) { const x = ox + ((k % N) + 0.5) * C, y = oy + (((k / N) | 0) + 0.5) * C; m4.makeTranslation(...V(x, y, ground.at(x, y) + 0.12).toArray()); blkMesh.setMatrixAt(c++, m4); }
      blkMesh.count = c; blkMesh.frustumCulled = false; blkMesh.renderOrder = 3; scene.add(blkMesh); }
    if (arrows) { scene.remove(arrows); arrows.geometry.dispose(); }
    const P = player.p, pts = []; for (let j = 0; j < N; j += 3) for (let i = 0; i < N; i += 3) { const k = idx(i, j); if (blocked[k] || !isFinite(dist[k])) continue; const x = ox + (i + 0.5) * C, y = oy + (j + 0.5) * C; if (Math.hypot(x - P.x, y - P.y) > 40) continue; const d = dir(x, y); if (!d) continue; const z = ground.at(x, y) + 0.2; pts.push(...V(x, y, z).toArray(), ...V(x + d.x * 0.8, y + d.y * 0.8, z).toArray()); }
    arrows = new THREE.LineSegments(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(pts, 3)), freeMat); arrows.frustumCulled = false; arrows.renderOrder = 3; scene.add(arrows);
  }
  function debug(on) { dbg = on; if (!on) { blkMesh && scene.remove(blkMesh); arrows && scene.remove(arrows); blkMesh = arrows = null; } else drawDbg(true); }
  const api = { update, dir, clear, debug, build, field, cellOf, get stats() { let b = 0; for (let k = 0; k < N * N; k++) if (blocked[k]) b++; return { N, C, blocked: b, buildMs: +buildMs.toFixed(1), fieldMs: +fieldMs.toFixed(1), origin: [ox, oy] }; }, _dist: dist, _blocked: blocked };
  window.__NAV = api; return api;
}
