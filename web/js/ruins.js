// Months-into-it decay, street level (user 09:40: Canada meets Russia, NOT a war zone). Facade weathering is painted in decay.js;
// here: abandoned cars along Broadway / the river edge (a few burnt-out shells, not drivable), a handful of fire barrels where people
// still gather, and ONE partly collapsed house on Sask Cres E above the river (walls standing to jagged heights, roof gone, rubble
// you can skate up). Everything has a collider; nothing blocks a street.
import * as THREE from 'three';
import { V, Geo, obb } from './world.js';
import { psxMaterial } from './psx.js';

const hs = (n) => { let x = Math.sin(n * 71.9 + 5.3) * 43758.5453; return x - Math.floor(x); };
const C = (h) => new THREE.Color(h);
const cen = (f) => [f.reduce((s, p) => s + p[0], 0) / f.length, f.reduce((s, p) => s + p[1], 0) / f.length];
export const RUIN = { collapsed: null, barrels: [], burnt: [] };

// mutate the Broadway parked-car list: ~1 in 5 abandoned (dusty, not drivable), ~1 in 14 burnt out
export function ruinCars(cars, S) {
  const out = [];
  for (const c of cars || []) { const k = hs(c.x * 3.1 + c.y * 0.7); if (k < 0.075) { c.wreck = true; c.burnt = true; c.c = 'burnt'; RUIN.burnt.push([+c.x.toFixed(1), +c.y.toFixed(1)]); } else if (k < 0.22) { c.wreck = true; if (hs(c.y) < 0.4) c.c = 'rust'; } }
  // the river edge: abandoned + one burnt shell on Sask Cres E by Rotary Park / the Traffic Bridge
  const road = S.roads.filter(r => r.n === 'Saskatchewan Crescent East');
  const spots = [[-150, 585, 0], [-212, 566, 1], [-300, 545, 0], [-30, 606, 0], [80, 629, 0]];
  for (const [x, y, burnt] of spots) { let best = null, bd = 1e9; for (const r of road) for (let i = 0; i < r.pts.length - 1; i++) { const a = r.pts[i], b = r.pts[i + 1], dx = b[0] - a[0], dy = b[1] - a[1], L2 = dx * dx + dy * dy || 1, t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (y - a[1]) * dy) / L2)), px = a[0] + dx * t, py = a[1] + dy * t, d = Math.hypot(px - x, py - y); if (d < bd) { bd = d; best = { px, py, ang: Math.atan2(dy, dx) }; } }
    if (!best || bd > 25) continue; const nx = -Math.sin(best.ang), ny = Math.cos(best.ang), side = hs(x) < 0.5 ? 1 : -1, cx = best.px + nx * side * 3.4, cy = best.py + ny * side * 3.4;
    out.push({ m: ['civic', 'caravan', 'sunfire', 'crownvic', 'silverado'][Math.floor(hs(y) * 5)], x: cx, y: cy, a: best.ang * 180 / Math.PI + (side > 0 ? 0 : 180) + (hs(x + y) - 0.5) * 14, c: burnt ? 'burnt' : (hs(x * 2) < 0.5 ? 'rust' : 'champagne'), wreck: true, burnt: !!burnt });
    if (burnt) RUIN.burnt.push([+cx.toFixed(1), +cy.toFixed(1)]); }
  return out;
}
// choose the collapsed house before buildBuildings so its OSM box is skipped
export function preRuins(S) {
  let best = null, bd = 1e9; for (const b of S.buildings) { if (b.k !== 'house') continue; const [x, y] = cen(b.f); const d = Math.hypot(x + 302, y - 455); if (d < bd) { bd = d; best = b; } }
  if (!best) return []; RUIN.collapsedId = best.id; return [best.id];
}

export function buildRuins({ scene, S, ground, col, cx }) {
  const grp = new THREE.Group(); grp.name = 'ruins'; scene.add(grp); const gz = (x, y) => ground.at(x, y);
  const G = new Geo(false, true), box = (x, y, z, sx, sy, sz, a, c) => G.box(x, z + sz / 2, -y, sx, sz, sy, a, c);
  let s = 4242; const R = () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; };
  // ---------- partly collapsed house ----------
  const b = S.buildings.find(q => q.id === RUIN.collapsedId);
  if (b) { const o = obb(b.f); const fx = o.cu * o.ux - o.cv * o.uy, fy = o.cu * o.uy + o.cv * o.ux, an = Math.atan2(o.uy, o.ux), P = (u, v) => [fx + o.ux * u - o.uy * v, fy + o.uy * u + o.ux * v];
    let gmin = 1e9; for (const p of b.f) gmin = Math.min(gmin, gz(p[0], p[1])); const wallC = C(0x9a948a), burnt = C(0x2a2622), brick = C(0x7a4434), wood = C(0x5a4632);
    box(...P(0, 0), gmin - 0.6, o.hu * 2, o.hv * 2, 0.9, an, C(0x8a8680)); col.addBox(...P(0, 0), o.hu * 2, o.hv * 2, an, { zTop: gmin + 0.3, kind: 'ledge' });
    const H = (b.e || 6);
    const walls = [[[-o.hu, -o.hv], [o.hu, -o.hv]], [[o.hu, -o.hv], [o.hu, o.hv]], [[o.hu, o.hv], [-o.hu, o.hv]], [[-o.hu, o.hv], [-o.hu, -o.hv]]];
    walls.forEach(([a0, b0], wi) => { const a = P(...a0), c = P(...b0), L = Math.hypot(c[0] - a[0], c[1] - a[1]), ux = (c[0] - a[0]) / L, uy = (c[1] - a[1]) / L, wa = Math.atan2(uy, ux); let segStart = null;
      for (let t = 0; t < L - 0.01; t += 0.5) { // jagged height profile: one corner (wall 1/2 junction) has fallen in
        const f = wi === 1 ? 1 - t / L : wi === 2 ? t / L : 0, hgt = Math.max(0, H * (1 - f * 0.95) * (0.82 + R() * 0.18) - (wi === 1 || wi === 2 ? R() * 0.8 : 0)), door = (wi === 0 && Math.abs(t - L * 0.4) < 0.6);
        const x = a[0] + ux * (t + 0.25), y = a[1] + uy * (t + 0.25); if (hgt > 0.4 && !door) { box(x, y, gmin + 0.3, 0.5, 0.22, hgt, wa, hgt > H * 0.7 && R() < 0.4 ? burnt : wallC); if (segStart === null) segStart = t; } else if (segStart !== null) { col.addSeg([a[0] + ux * segStart, a[1] + uy * segStart], [a[0] + ux * t, a[1] + uy * t], { zTop: gmin + 0.3 + H * 0.5, kind: 'wall' }); segStart = null; } }
      if (segStart !== null) col.addSeg([a[0] + ux * segStart, a[1] + uy * segStart], c, { zTop: gmin + 0.3 + H * 0.5, kind: 'wall' }); });
    // charred joists still spanning the standing half
    for (let u = -o.hu + 0.4; u < 0; u += 0.6) { const a = P(u, -o.hv), c = P(u, o.hv * (0.3 + R() * 0.6)); G.beam(V(a[0], a[1], gmin + 3.0), V(c[0], c[1], gmin + 3.0 - R() * 1.2), 0.18, burnt); }
    // rubble mound spilling out of the fallen corner: stepped so it skates like a bank
    const rc = P(o.hu * 0.7, o.hv * 0.7); for (let k = 0; k < 4; k++) { const rr = 3.6 - k * 0.8, hz = 0.35 * (k + 1); col.addCircle(rc[0], rc[1], rr, { zTop: gmin + hz, kind: 'ledge' });
      for (let i = 0; i < 26 - k * 4; i++) { const ang = R() * 6.283, d = R() * rr; box(rc[0] + Math.cos(ang) * d, rc[1] + Math.sin(ang) * d, gmin + hz - 0.35, 0.3 + R() * 0.7, 0.2 + R() * 0.5, 0.35, R() * 3, [brick, wallC, wood, burnt][Math.floor(R() * 4)]); } }
    RUIN.collapsed = { x: +fx.toFixed(1), y: +fy.toFixed(1), id: b.id }; }
  // ---------- fire barrels (a few, where people still gather) ----------
  const fires = [];
  const bspots = [[cx ? cx(120) - 13.2 : 208.5, 120], [cx ? cx(318) + 13.0 : 235, 318], [cx ? cx(470) - 13.2 : 208.5, 470], [-262, 592], [-118, 603], [-438, 552]];
  for (const [x, y] of bspots) { const z = gz(x, y); box(x, y, z, 0.58, 0.58, 0.88, R(), C(0x4a3226)); box(x, y, z + 0.3, 0.6, 0.6, 0.05, 0, C(0x2a1e18)); box(x, y, z + 0.62, 0.6, 0.6, 0.05, 0, C(0x2a1e18)); col.addCircle(x, y, 0.33, { zTop: z + 0.9, kind: 'barrel' }); fires.push([x, y, z + 1.15]); RUIN.barrels.push([+x.toFixed(1), +y.toFixed(1)]);
    for (let i = 0; i < 3; i++) box(x + (R() - 0.5) * 2.4, y + (R() - 0.5) * 2.4, z, 0.6, 0.12, 0.12, R() * 3, C(0x5a4632)); }
  // burnt car shells smoulder: a low ember glow inside
  const gm = G.build(); if (gm) { const m = new THREE.Mesh(gm, psxMaterial({ vertexColors: true })); m.frustumCulled = false; grp.add(m); }
  const ft = (() => { const c = document.createElement('canvas'); c.width = 32; c.height = 64; const g = c.getContext('2d'), gr = g.createRadialGradient(16, 44, 2, 16, 40, 22); gr.addColorStop(0, 'rgba(255,240,180,1)'); gr.addColorStop(0.5, 'rgba(255,130,30,0.8)'); gr.addColorStop(1, 'rgba(255,60,0,0)'); g.fillStyle = gr; g.fillRect(0, 0, 32, 64); return new THREE.CanvasTexture(c); })();
  const fl = fires.map(([x, y, z], i) => { const s2 = new THREE.Sprite(new THREE.SpriteMaterial({ map: ft, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true })); s2.position.copy(V(x, y, z)); s2.scale.set(0.8, 1.3, 1); grp.add(s2); return s2; });
  const lights = fires.map(([x, y, z], i) => ({ pos: V(x, y, z + 0.3), col: new THREE.Color(1, 0.55, 0.22), r: 8, k: () => 0.7 + 0.3 * Math.sin(performance.now() * 0.013 + i * 2.1) * Math.sin(performance.now() * 0.0071 + i) }));
  for (const [x, y] of RUIN.burnt) lights.push({ pos: V(x, y, gz(x, y) + 0.6), col: new THREE.Color(1, 0.35, 0.12), r: 4, k: () => (window.__DAY?.n || 0) * (0.5 + 0.3 * Math.sin(performance.now() * 0.004 + x)) });
  (window.__TICKS ||= []).push(function addL() { if (!window.__DAY) return; for (const L of lights) window.__DAY.addLight(L); const j = window.__TICKS.indexOf(addL); if (j >= 0) window.__TICKS.splice(j, 1); });
  let t = 0;
  return { grp, info: RUIN, update(dt) { t += dt; fl.forEach((s2, i) => { s2.scale.y = 1.1 + Math.sin(t * 11 + i) * 0.25 + Math.sin(t * 23 + i * 3) * 0.1; s2.scale.x = 0.8 + Math.sin(t * 7 + i) * 0.08; }); } };
}
