// West Buena Vista: Sask Cres E under the Senator Sid Buckwold Bridge (matched to the user's Apr 2009 Street View, 102 Sask Cres E):
// stone retaining wall at the south embankment toe, tan-brick privacy wall with pilasters on the north crest, chain-link along the
// north sidewalk, steel-railed concrete stair up the north embankment (OSM steps way 1340893385). Placement hand-set from OSM + LiDAR.
import * as THREE from 'three';
import { psxMaterial } from './psx.js';
import { V } from './world.js';
function canvasTex(w, h, draw) { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; return t; }
export function buildUnderpass(ground, T, col, GeoC) {
  const brick = canvasTex(128, 128, (g, w, h) => { g.fillStyle = '#b8a07a'; g.fillRect(0, 0, w, h); let s = 3; const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
    for (let y = 0; y < h; y += 8) for (let x = (y / 8) % 2 ? -8 : 0; x < w; x += 16) { const k = 150 + r() * 40; g.fillStyle = `rgb(${k + 30},${k + 12},${k - 20})`; g.fillRect(x + 1, y + 1, 14, 6); } });
  const stone = canvasTex(128, 128, (g, w, h) => { g.fillStyle = '#6a6458'; g.fillRect(0, 0, w, h); let s = 11; const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < 70; i++) { const x = r() * w, y = r() * h, rr = 6 + r() * 12, k = 90 + r() * 70; g.fillStyle = `rgb(${k},${k - 6},${k - 16})`; g.beginPath(); g.ellipse(x, y, rr, rr * 0.7, r() * 3, 0, 6.3); g.fill(); g.strokeStyle = 'rgba(30,28,24,.6)'; g.stroke(); } });
  const bw = new GeoC(), st = new GeoC(), cc = new GeoC(), stl = new GeoC(), ch = new GeoC();
  const run = (geo, x0, y0, x1, y1, h, th, step, fn) => { const L = Math.hypot(x1 - x0, y1 - y0), n = Math.ceil(L / step), a = Math.atan2(y1 - y0, x1 - x0);
    for (let k = 0; k < n; k++) { const t = (k + 0.5) / n, x = x0 + (x1 - x0) * t, y = y0 + (y1 - y0) * t, z = ground.at(x, y); fn ? fn(x, y, z, a, L / n) : geo.box(x, z + h / 2 - 0.3, -y, L / n + 0.02, h + 0.3, th, a, undefined, 0.5); }
    col.addSeg([x0, y0], [x1, y1], { zTop: ground.at(x0, y0) + h, kind: 'wall' }); };
  run(st, -640, 570.5, -612, 570.5, 1.4, 0.9, 2); run(st, -586, 570.5, -556, 570.5, 1.4, 0.9, 2);
  for (const [x0, x1] of [[-648, -616], [-580, -548]]) run(bw, x0, 606, x1, 606, 1.9, 0.3, 3, (x, y, z, a, sl) => {
    bw.box(x, z + 0.8, -y, sl + 0.02, 2.2, 0.3, a, undefined, 0.6); cc.box(x - sl / 2, z + 1.0, -y, 0.5, 2.6, 0.5, a, undefined, 0.6); cc.box(x - sl / 2, z + 2.35, -y, 0.6, 0.1, 0.6, a, undefined, 0.6); });
  for (let x = -620; x < -578; x += 2.5) { const z0 = ground.at(x, 586.5), z1 = ground.at(x + 2.5, 586.5);
    ch.quad(V(x, 586.5, z0), V(x + 2.5, 586.5, z1), V(x + 2.5, 586.5, z1 + 1.5), V(x, 586.5, z0 + 1.5), [0, 0, 2.1, 0, 2.1, 1.25, 0, 1.25]); stl.beam(V(x, 586.5, z0 - 0.1), V(x, 586.5, z0 + 1.55), 0.06); }
  col.addSeg([-620, 586.5], [-578, 586.5], { zTop: ground.at(-600, 586.5) + 1.5, kind: 'fence', thin: true });
  { const a0 = [-576.5, 590.5], a1 = [-566.5, 584.0], n = 14, za = ground.at(...a0), zb = ground.at(...a1), ang = Math.atan2(a1[1] - a0[1], a1[0] - a0[0]);
    for (let k = 0; k < n; k++) { const t = (k + 0.5) / n, x = a0[0] + (a1[0] - a0[0]) * t, y = a0[1] + (a1[1] - a0[1]) * t, z = za + (zb - za) * t; cc.box(x, z - 0.3, -y, 12 / n + 0.05, 0.6, 1.6, ang, undefined, 0.5); }
    for (const s of [-0.85, 0.85]) { const ox = -Math.sin(ang) * s, oy = Math.cos(ang) * s;
      stl.beam(V(a0[0] + ox, a0[1] + oy, za + 0.95), V(a1[0] + ox, a1[1] + oy, zb + 0.95), 0.05);
      for (let k = 0; k <= 4; k++) { const t = k / 4, x = a0[0] + (a1[0] - a0[0]) * t + ox, y = a0[1] + (a1[1] - a0[1]) * t + oy, z = za + (zb - za) * t; stl.beam(V(x, y, z), V(x, y, z + 0.95), 0.045); } } }
  const g = new THREE.Group(), add = (geo, o) => { const gg = geo.build(); if (!gg) return; const m = new THREE.Mesh(gg, psxMaterial(o)); m.frustumCulled = false; g.add(m); };
  add(bw, { map: brick }); add(st, { map: stone }); add(cc, { map: T.concrete, tint: 0xd0ccc4 }); add(stl, { map: T.steel, tint: 0x8a9096 }); add(ch, { map: T.chainlink, alphaTest: 0.03, blend: true, side: THREE.DoubleSide });
  return g;
}
