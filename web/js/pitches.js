// M10e east lawns: the 2007 sports grounds OSM maps on the east bank (leisure=pitch: baseball diamonds, soccer fields, basketball
// and tennis courts; data/east/pitches.json from tools/make_pitches.py — closed ways, east bank only, no start_date > 2007, outside
// the hand-built old box). Each entry [sport, cx, cy, heading, halfLen, halfWid, osmWay]. Diamonds get a skinned infield + backstop,
// fields get goals + chalk, courts get an asphalt pad (skateable, it's the ground) + lines + hoops/net. Posts, backstops and the net collide.
import * as THREE from 'three';
import { V } from './world.js';
import { Kit, mat } from './kit3.js';
export async function buildPitches({ scene, ground, T, col }) {
  let P; try { P = await fetch(window.__EASTDATA?.vurl ? window.__EASTDATA.vurl('data/east/pitches.json') : 'data/east/pitches.json').then(r => r.json()); } catch (e) { return null; }
  const E = window.__EASTDATA, RD = window.__RAILDIST;
  const K = new Kit({ col, ground, name: 'pitches' });
  const white = mat(0xe8e6e0), post = mat({ map: T.steel, tint: 0xc8ccd0 }), board = mat(0xe8e8e4), rim = mat(0xd05a20);
  const net = mat({ map: T.chainlink || T.steel, tint: 0x9aa0a4, alphaTest: 0.3, side: THREE.DoubleSide });
  const dirt = mat({ map: T.dirt, tint: 0xb07a58 }), pad = mat({ map: T.asphalt, tint: 0x8a8a86 }), tpad = mat({ map: T.asphalt, tint: 0x6f8a6a }), chalk = mat({ tint: 0xe4e2dc });
  for (const m of [dirt, pad, tpad]) { m.polygonOffset = true; m.polygonOffsetFactor = -2; m.polygonOffsetUnits = -2; }
  chalk.polygonOffset = true; chalk.polygonOffsetFactor = -4; chalk.polygonOffsetUnits = -4;
  const grp = new THREE.Group(); grp.name = 'pitches';
  // oriented draped rectangle (own u/v grid, ~2 m cells) — drapeSlab's axis-aligned cells stair-stepped every rotated pad edge
  const oslab = (cx, cy, ang, hu, hv, m, lift) => { const ux = Math.cos(ang), uy = Math.sin(ang), nu = Math.max(1, Math.ceil(hu)), nv = Math.max(1, Math.ceil(hv)), pos = [], uv = [];
    const P = (u, v) => { const x = cx + ux * u - uy * v, y = cy + uy * u + ux * v, q = V(x, y, ground.at(x, y) + lift); pos.push(q.x, q.y, q.z); uv.push(x / 4, y / 4); };
    for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) { const u0 = -hu + 2 * hu * i / nu, u1 = -hu + 2 * hu * (i + 1) / nu, v0 = -hv + 2 * hv * j / nv, v1 = -hv + 2 * hv * (j + 1) / nv;
      P(u0, v0); P(u1, v0); P(u1, v1); P(u0, v0); P(u1, v1); P(u0, v1); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.computeVertexNormals(); K.geo(g, m); };
  let n = 0;
  for (const [sp, cx, cy, a, hu, hv] of P) {
    const ux = Math.cos(a), uy = Math.sin(a), at = (u, v) => [cx + ux * u - uy * v, cy + uy * u + ux * v];
    const corners = [at(-hu, -hv), at(hu, -hv), at(hu, hv), at(-hu, hv)];
    if (E?.lowered && corners.some(([x, y]) => E.lowered(x, y) > 0.3)) continue;
    if (RD && corners.concat([[cx, cy]]).some(([x, y]) => RD(x, y) < 9)) continue;
    let lo = 1e9, hi = -1e9; for (const [x, y] of corners) { const z = ground.at(x, y); lo = Math.min(lo, z); hi = Math.max(hi, z); } if (hi - lo > 3) continue;   // ravine/bluff slopes
    const gz = (x, y) => ground.at(x, y);
    const line = (u0, v0, u1, v1, w = 0.12) => { const [x0, y0] = at(u0, v0), [x1, y1] = at(u1, v1), L = Math.hypot(x1 - x0, y1 - y0), k = Math.max(1, Math.ceil(L / 4)), nx = -(y1 - y0) / L * w / 2, ny = (x1 - x0) / L * w / 2;
      for (let i = 0; i < k; i++) { const xa = x0 + (x1 - x0) * i / k, ya = y0 + (y1 - y0) * i / k, xb = x0 + (x1 - x0) * (i + 1) / k, yb = y0 + (y1 - y0) * (i + 1) / k;
        const g = new THREE.BufferGeometry(), q = [V(xa - nx, ya - ny, gz(xa - nx, ya - ny) + 0.06), V(xb - nx, yb - ny, gz(xb - nx, yb - ny) + 0.06), V(xb + nx, yb + ny, gz(xb + nx, yb + ny) + 0.06), V(xa + nx, ya + ny, gz(xa + nx, ya + ny) + 0.06)];
        g.setAttribute('position', new THREE.Float32BufferAttribute([q[0], q[1], q[2], q[0], q[2], q[3]].flatMap(p => [p.x, p.y, p.z]), 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Array(12).fill(0), 2)); g.computeVertexNormals(); K.geo(g, chalk); } };
    const rect = (u0, v0, u1, v1) => { line(u0, v0, u1, v0); line(u1, v0, u1, v1); line(u1, v1, u0, v1); line(u0, v1, u0, v0); };
    if (sp === 'baseball') {
      // home plate near one end of the long axis; infield skinned square (base paths 27.4 m, smaller for little-league fields) + arc
      const s = Math.min(27.4, hu * 0.55, hv * 1.1), hu0 = -hu + 4, h = s / Math.SQRT2, [hx, hy] = at(hu0, 0);
      { const [dx, dy] = at(hu0 + h + 0.5, 0); oslab(dx, dy, a + Math.PI / 4, s / 2 + 2, s / 2 + 2, dirt, 0.05); }
      { const d = Math.min(2 * hu - 6, 95) * 0.7071; line(hu0, 0, hu0 + d, -d, 0.1); line(hu0, 0, hu0 + d, d, 0.1); }
      // backstop: three chain-link panels on pipe posts behind home, 3.6 m
      const bz = gz(hx, hy); for (const [du, dv, w, ra] of [[-5, 0, 8, 0], [-3.3, -5.4, 5, -0.9], [-3.3, 5.4, 5, 0.9]]) { const [x, y] = at(hu0 + du, dv), ang = a + Math.PI / 2 + ra;
        K.plane(x, y, gz(x, y) + 1.8, w, 3.6, net, ang); col.addBox(x, y, w, 0.15, ang, { zTop: gz(x, y) + 3.6, zBot: gz(x, y) - 0.5, kind: 'fence' }); }
      for (const [du, dv] of [[-5, -4], [-5, 4], [-1.6, -7.6], [-1.6, 7.6]]) { const [x, y] = at(hu0 + du, dv); K.cyl(x, y, gz(x, y), 0.05, 3.7, post, { seg: 6, c: true }); }
      const [px, py] = at(hu0, 0); K.box(px, py, gz(px, py), 0.45, 0.45, 0.06, white, { a });
    } else if (sp === 'soccer') {
      const lu = hu - 1, lv = hv - 1; rect(-lu, -lv, lu, lv); line(0, -lv, 0, lv);
      for (let i = 0; i < 16; i++) { const t0 = i / 16 * Math.PI * 2, t1 = (i + 1) / 16 * Math.PI * 2, r = Math.min(9.15, lv * 0.4); line(Math.cos(t0) * r, Math.sin(t0) * r, Math.cos(t1) * r, Math.sin(t1) * r); }
      const gw = Math.min(7.32, lv * 0.35) / 2, gh = gw > 3 ? 2.44 : 1.8;
      for (const s of [-1, 1]) { const bu = s * lu, bv = Math.min(16.5, lu * 0.3); rect(bu - s * Math.min(16.5, lu * 0.3), -Math.min(20.15, lv * 0.6), bu, Math.min(20.15, lv * 0.6));
        const [x0, y0] = at(bu, -gw), [x1, y1] = at(bu, gw); const z0 = gz(x0, y0), z1 = gz(x1, y1);
        K.cyl(x0, y0, z0, 0.06, gh, white, { seg: 6, c: true }); K.cyl(x1, y1, z1, 0.06, gh, white, { seg: 6, c: true }); K.beam([x0, y0, z0 + gh], [x1, y1, z1 + gh], 0.12, white);
        const [bx, by] = at(bu + s * 1.6, 0); K.plane(bx, by, gz(bx, by) + gh / 2, gw * 2, gh, net, a + Math.PI / 2);
        for (const v of [-gw, gw]) { const [sx, sy] = at(bu + s * 0.8, v); K.plane(sx, sy, gz(sx, sy) + gh / 2, 1.6, gh, net, a); } }
    } else {   // basketball / tennis: asphalt pad (render only — the pad IS the ground, so it's skateable), lines, hoops or net
      oslab(cx, cy, a, hu, hv, sp === 'tennis' ? tpad : pad, 0.05); const lu = hu - 0.8, lv = hv - 0.8; rect(-lu, -lv, lu, lv); line(0, -lv, 0, lv);
      if (sp === 'basketball') for (const s of [-1, 1]) { const [x, y] = at(s * (lu - 0.3), 0), z = gz(x, y); K.cyl(x, y, z, 0.07, 3.05, post, { seg: 6, c: true });
        const [bx, by] = at(s * (lu - 1.2), 0); K.box(bx, by, z + 2.9, 0.06, 1.8, 1.05, board, { a }); const [rx, ry] = at(s * (lu - 1.6), 0); K.cyl(rx, ry, z + 3.04, 0.23, 0.03, rim, { seg: 10, open: true });
        rect(s * lu, -Math.min(2.45, lv * 0.3), s * (lu - Math.min(5.8, lu * 0.4)), Math.min(2.45, lv * 0.3)); }
      else { const [x0, y0] = at(0, -lv - 0.4), [x1, y1] = at(0, lv + 0.4), z = gz(cx, cy); K.cyl(x0, y0, gz(x0, y0), 0.05, 1.07, post, { seg: 6, c: true }); K.cyl(x1, y1, gz(x1, y1), 0.05, 1.07, post, { seg: 6, c: true });
        K.plane(cx, cy, z + 0.5, 2 * lv + 0.8, 0.95, net, a + Math.PI / 2); K.box(cx, cy, z + 0.95, 2 * lv + 0.8, 0.06, 0.07, white, { a: a + Math.PI / 2 }); col.addBox(cx, cy, 0.1, 2 * lv + 0.8, a, { zTop: z + 1.0, zBot: z - 0.5, kind: 'fence' }); }
    }
    n++;
  }
  K.build(grp); scene.add(grp); grp.traverse(o => { if (o.isMesh) o.frustumCulled = false; });
  console.log('pitches', n, 'of', P.length); return { grp, n };
}
