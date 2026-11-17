// BUENA VISTA (OSM neighbourhood polygon S.hoods['Buena Vista']: south of 8th St E, west of Broadway, to Taylor St, river to the west)
// 2007 detail pass, slice priority 1 alongside Broadway. Adds, per house (seeded by OSM id so no two read alike): brick chimneys, satellite
// dishes (Shaw/ExpressVu era), porch pumpkins left over from Halloween, lawn signs, kids' bikes, hockey nets and basketball hoops on the
// garages, BBQs and clotheslines out back. In the lanes: wooden power poles with crossarms + sagging lines, big green communal dumpsters.
// Lane Watch clean turf (x < -160 west of Victoria, south of 8th): checkpoints at the entries (jersey-barrier chicanes that cars can still
// thread, sandbag posts, burn barrels, floodlight, yellow LW flag, guards), "SOUTH OF 8TH STAYS CLEAN" signs, swept streets (fewer dead).
// Nothing blocks a street outright: every barricade leaves a lane, so no invisible walls.
import * as THREE from 'three';
import { V, Geo, obb } from './world.js';
import { psxMaterial } from './psx.js';

const pip = (x, y, f) => { let c = false; for (let i = 0, j = f.length - 1; i < f.length; j = i++) if ((f[i][1] > y) !== (f[j][1] > y) && x < (f[j][0] - f[i][0]) * (y - f[i][1]) / (f[j][1] - f[i][1]) + f[i][0]) c = !c; return c; };
const hs = (n) => { let x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
const C = (h) => new THREE.Color(h);

export const BV_CHECKPOINTS = [   // [x, y, road heading (rad), label]
  [-160, -148, 0, '7th St E @ Victoria'], [-160, -345, 0, '5th St E @ Victoria'], [-160, -540, 0, '3rd St E @ Victoria'], [-160, -745, 0, '1st St E @ Victoria'],
  [-717, -46, Math.PI / 2, 'Lorne Ave @ 8th'], [-534, -46, Math.PI / 2, 'McPherson Ave @ 8th'], [-345, -46, Math.PI / 2, 'Melrose Ave @ 8th'],
];

export function buildBuenaVista({ scene, S, ground, col, life, makePerson }) {
  const grp = new THREE.Group(); grp.name = 'buenavista'; scene.add(grp);
  const BVr = S.hoods?.['Buena Vista']; const BV = BVr ? (typeof BVr[0][0] === 'number' ? BVr : BVr[0]) : null; if (!BV) return { grp };
  const inBV = (x, y) => pip(x, y, BV) || (x > -620 && x < -100 && y > 250 && y < 440) /* + 10th St / mission-alley blocks (tenth.js) */, gz = (x, y) => ground.at(x, y);
  const G = new Geo(false, true);   // vertex-coloured merged props
  const box = (x, y, z, sx, sy, sz, a, c) => G.box(x, z + sz / 2, -y, sx, sz, sy, a, c);   // world x/y, z = bottom; sx along heading a
  // ---- road index for "which side is the street" ----
  const streetPts = []; for (const r of S.roads) { if (!['residential', 'tertiary', 'secondary', 'unclassified'].includes(r.k)) continue; for (let i = 0; i < r.pts.length - 1; i++) { const a = r.pts[i], b = r.pts[i + 1], L = Math.hypot(b[0] - a[0], b[1] - a[1]); for (let s = 0; s < L; s += 6) streetPts.push([a[0] + (b[0] - a[0]) * s / L, a[1] + (b[1] - a[1]) * s / L]); } }
  const grid = new Map(), key = (x, y) => Math.floor(x / 30) + ',' + Math.floor(y / 30); for (const p of streetPts) { const k = key(p[0], p[1]); (grid.get(k) || grid.set(k, []).get(k)).push(p); }
  const nearestStreet = (x, y) => { let best = null, bd = 1e9; for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (const p of grid.get((Math.floor(x / 30) + i) + ',' + (Math.floor(y / 30) + j)) || []) { const d = (p[0] - x) ** 2 + (p[1] - y) ** 2; if (d < bd) { bd = d; best = p; } } return best; };
  const brick = C(0x8a4a36), dish = C(0xd8d8d4), dark = C(0x2a2a2c), orange = C(0xe07018), wood = C(0x7a5a3a), steelC = C(0x6a6e72), green = C(0x2e5a34), white = C(0xf0f0ec), red = C(0xc02a22), yellow = C(0xe8c020);
  let nh = 0;
  for (const b of S.buildings) {
    if (b.k !== 'house' && b.k !== 'garage') continue; const f = b.f; if (f.length < 3) continue;
    const cx = f.reduce((s, p) => s + p[0], 0) / f.length, cy = f.reduce((s, p) => s + p[1], 0) / f.length; if (!inBV(cx, cy)) continue;
    const o = obb(f); if (!o) continue; let gmin = 1e9; for (const p of f) gmin = Math.min(gmin, gz(p[0], p[1])); const top = gmin + (b.e || 6) + (b.k === 'house' ? 0.5 : 0), r = (k) => hs(b.id * 0.001 + k * 7.13);
    const ang = Math.atan2(o.uy, o.ux), P = (u, v) => [o.cx + o.ux * u - o.uy * v, o.cy + o.uy * u + o.ux * v];
    const rise = b.r && b.r !== 'flat' ? Math.tan((b.p || 30) * Math.PI / 180) * o.hv : 0;
    if (b.k === 'garage') { if (r(1) < 0.18) { const [x, y] = P(o.hu * 0.98, 0); box(x, y, top - 1.0, 0.05, 1.1, 0.75, ang, white); box(x, y, top - 1.6, 0.05, 0.05, 1.6, ang, steelC); const rim = P(o.hu + 0.35, 0); box(rim[0], rim[1], top - 1.1, 0.4, 0.4, 0.03, ang, orange); } continue; }   // hoop
    nh++;
    // chimney (brick, on the ridge line toward one end)
    if (r(2) < 0.62) { const [x, y] = P((r(3) - 0.5) * o.hu * 1.2, (r(4) - 0.5) * o.hv * 0.4); box(x, y, top + rise * 0.5, 0.55, 0.7, rise * 0.6 + 1.0, ang, brick); box(x, y, top + rise * 1.1 + 1.0, 0.65, 0.8, 0.1, ang, dark); }
    // satellite dish on the roof edge
    if (r(5) < 0.22) { const [x, y] = P(o.hu * 0.6, o.hv * 0.8 * (r(6) < 0.5 ? 1 : -1)); box(x, y, top + rise * 0.2, 0.05, 0.05, 0.5, ang, steelC); box(x, y, top + rise * 0.2 + 0.45, 0.08, 0.55, 0.55, ang + 0.6, dish); }
    // which long side faces the street?
    const st = nearestStreet(cx, cy); let fu = 0, fv = 1; if (st) { const dx = st[0] - cx, dy = st[1] - cy, du = dx * o.ux + dy * o.uy, dv = -dx * o.uy + dy * o.ux; if (Math.abs(du) / o.hu > Math.abs(dv) / o.hv) { fu = Math.sign(du); fv = 0; } else { fu = 0; fv = Math.sign(dv); } }
    const front = (d) => P(fu * (o.hu + d), fv * (o.hv + d)), side = (d, s) => P(fu * (o.hu + d) + (fv ? s : 0), fv * (o.hv + d) + (fu ? s : 0)), back = (d) => P(-fu * (o.hu + d), -fv * (o.hv + d));
    const fang = fu ? ang : ang + Math.PI / 2;
    if (r(7) < 0.22) { const [x, y] = side(1.6, (fu ? o.hv : o.hu) * 0.5); box(x, y, gz(x, y) + 0.15, 0.32, 0.32, 0.3, 0, orange); box(x, y, gz(x, y) + 0.45, 0.04, 0.04, 0.06, 0, green); }   // pumpkin (going soft)
    if (r(8) < 0.16) { const [x, y] = front(4.2 + r(9) * 2); const z = gz(x, y); box(x, y, z, 0.04, 0.04, 0.7, fang, wood); const t = x < -160 && r(10) < 0.7; box(x, y, z + 0.6, 0.6, 0.03, 0.42, fang, t ? yellow : (r(11) < 0.5 ? white : red)); }   // lawn sign (LW block sign in the turf)
    if (r(12) < 0.12) { const [x, y] = side(2.4, -(fu ? o.hv : o.hu) * 0.7); const z = gz(x, y); box(x, y, z + 0.35, 1.5, 0.08, 0.06, fang + 0.3, [red, C(0x2a5aa8), yellow][Math.floor(r(13) * 3)]); for (const s of [-0.6, 0.6]) box(x + Math.cos(fang + 0.3) * s, y + Math.sin(fang + 0.3) * s, z, 0.05, 0.6, 0.6, fang + 0.3, dark); }   // kid's bike on the lawn
    if (r(14) < 0.1) { const [x, y] = front(6.5); const z = gz(x, y); box(x, y, z, 1.8, 0.05, 1.2, fang, red); box(x, y, z + 1.15, 1.8, 1.0, 0.05, fang, white); }   // street-hockey net
    if (r(15) < 0.3) { const [x, y] = back(3 + r(16) * 3); const z = gz(x, y); box(x, y, z, 0.6, 0.45, 0.9, ang, dark); box(x, y, z + 0.9, 0.65, 0.5, 0.18, ang, C(0x3a3a3a)); }   // BBQ under its cover
    if (r(17) < 0.25) { const [x0, y0] = back(2.5), [x1, y1] = back(9); for (const [x, y] of [[x0, y0], [x1, y1]]) { box(x, y, gz(x, y), 0.07, 0.07, 2.0, ang, steelC); box(x, y, gz(x, y) + 1.9, 0.8, 0.05, 0.05, fang, steelC); } G.beam(V(x0, y0, gz(x0, y0) + 1.92), V(x1, y1, gz(x1, y1) + 1.92), 0.015, white); }   // clothesline
  }
  // ---- lanes: power poles + lines, dumpsters ----
  const wires = [];
  for (const r of S.roads) { if (r.k !== 'alley' && r.k !== 'service') continue; const P0 = r.pts; if (!P0.length || !inBV(P0[0][0], P0[0][1])) continue; let acc = 0, prev = null;
    for (let i = 0; i < P0.length - 1; i++) { const a = P0[i], b = P0[i + 1], L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (L < 1) continue; const ux = (b[0] - a[0]) / L, uy = (b[1] - a[1]) / L, an = Math.atan2(uy, ux);
      for (let s = (35 - acc % 35) % 35; s < L; s += 35) { const x = a[0] + ux * s - uy * 3.3, y = a[1] + uy * s + ux * 3.3, z = gz(x, y);
        box(x, y, z, 0.26, 0.26, 10, an, wood); box(x, y, z + 9.2, 0.12, 2.2, 0.12, an, wood); box(x, y, z + 8.2, 0.5, 0.5, 0.7, an, C(0x8a8e90));   // pole, crossarm, transformer can
        col.addCircle(x, y, 0.16, { zTop: z + 10, kind: 'pole' }); const top = [V(x - uy * 0.95, y + ux * 0.95, z + 9.3), V(x + uy * 0.95, y - ux * 0.95, z + 9.3), V(x, y, z + 9.9)];
        if (prev) for (let k = 0; k < 3; k++) wires.push(prev[k], top[k]); prev = top; }
      acc += L;
      if (hs(r.id ?? i * 3.1 + a[0]) < 0.16 && L > 20) { const x = a[0] + ux * L * 0.5 + uy * 3.6, y = a[1] + uy * L * 0.5 - ux * 3.6, z = gz(x, y); (window.__LOOTQ ||= []).push({ kind: 'dumpster', x, y, z, fac: 'lanewatch' }); box(x, y, z, 1.9, 1.3, 1.25, an, green); box(x, y, z + 1.25, 1.95, 1.35, 0.08, an, C(0x24482a)); col.addBox(x, y, 1.9, 1.3, an, { zTop: z + 1.33, kind: 'box' }); } } }
  if (wires.length) { const pos = []; for (let i = 0; i < wires.length; i += 2) { const a = wires[i], b = wires[i + 1]; for (let k = 0; k < 6; k++) { const t0 = k / 6, t1 = (k + 1) / 6, sag = (t) => Math.sin(t * Math.PI) * 0.45; pos.push(a.x + (b.x - a.x) * t0, a.y + (b.y - a.y) * t0 - sag(t0), a.z + (b.z - a.z) * t0, a.x + (b.x - a.x) * t1, a.y + (b.y - a.y) * t1 - sag(t1), a.z + (b.z - a.z) * t1); } }
    const lg = new THREE.BufferGeometry(); lg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); const ls = new THREE.LineSegments(lg, new THREE.LineBasicMaterial({ color: 0x1a1a1a })); ls.frustumCulled = false; grp.add(ls); }
  // ---- Lane Watch checkpoints at the turf entries ----
  const jersey = C(0xc8c4b8), sand = C(0xa08c66), lwY = C(0xe8c040);
  const flagT = (() => { const c = document.createElement('canvas'); c.width = 128; c.height = 64; const g = c.getContext('2d'); g.fillStyle = '#e8c040'; g.fillRect(0, 0, 128, 64); g.fillStyle = '#1a1a1a'; g.font = 'bold 30px Questrial'; g.textAlign = 'center'; g.fillText('LANE WATCH', 64, 42); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; })();
  const signT = (() => { const c = document.createElement('canvas'); c.width = 256; c.height = 128; const g = c.getContext('2d'); g.fillStyle = '#f4f0e4'; g.fillRect(0, 0, 256, 128); g.fillStyle = '#e8c040'; g.fillRect(0, 0, 256, 26); g.fillStyle = '#1a1a1a'; g.font = 'bold 18px Questrial'; g.textAlign = 'center'; g.fillText('LANE WATCH CHECKPOINT', 128, 19);
    g.font = 'bold 26px Questrial'; g.fillText('SOUTH OF 8TH', 128, 62); g.fillText('STAYS CLEAN', 128, 92); g.font = '13px Questrial'; g.fillText('No masks · no greasepaint · no pinstripes', 128, 116); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; })();
  const fires = [];
  for (const [x, y, a, label] of BV_CHECKPOINTS) { const z = gz(x, y), ux = Math.cos(a), uy = Math.sin(a), nx = -uy, ny = ux;   // u: along the road, n: across
    // chicane: two staggered jersey runs, each closing ~60% of the carriageway from opposite sides (cars weave, pedestrians walk round)
    for (const [du, side] of [[-5, 1], [5, -1]]) for (let k = 0; k < 3; k++) { const off = side * (2.2 + k * 1.95), bx = x + ux * du + nx * off, by = y + uy * du + ny * off, bz = gz(bx, by);
      box(bx, by, bz, 0.6, 1.9, 0.82, a, jersey); box(bx, by, bz + 0.82, 0.32, 1.9, 0.1, a, jersey); col.addBox(bx, by, 0.6, 1.9, a, { zTop: bz + 0.9, kind: 'jersey' }); }
    // sandbag post on the corner + burn barrel + floodlight + flag + sign
    const sx = x + nx * 9.5, sy = y + ny * 9.5, sz = gz(sx, sy); for (let k = 0; k < 6; k++) for (let h = 0; h < 3; h++) { const ang2 = k * 0.5 - 1.2, bx = sx + Math.cos(a + ang2) * 1.6, by = sy + Math.sin(a + ang2) * 1.6; box(bx, by, sz + h * 0.28, 0.9, 0.45, 0.28, a + ang2 + Math.PI / 2, sand); }
    col.addCircle(sx, sy, 1.9, { zTop: sz + 0.84, kind: 'wall' });
    const bx = x - nx * 9, by = y - ny * 9, bz = gz(bx, by); box(bx, by, bz, 0.6, 0.6, 0.9, 0, C(0x5a3a2a)); fires.push([bx, by, bz + 1.2]); col.addCircle(bx, by, 0.35, { zTop: bz + 0.9, kind: 'barrel' });
    box(sx - ux * 2.4, sy - uy * 2.4, sz, 0.12, 0.12, 5.5, 0, steelC); box(sx - ux * 2.4, sy - uy * 2.4, sz + 5.3, 0.5, 0.9, 0.35, a, dark);
    const fp = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 0.7), new THREE.MeshBasicMaterial({ map: flagT, side: THREE.DoubleSide })); fp.position.copy(V(sx + ux * 2, sy + uy * 2, sz + 4.3)); fp.rotation.y = a; grp.add(fp); box(sx + ux * 2 - ux * 0.7, sy + uy * 2 - uy * 0.7, sz, 0.06, 0.06, 4.7, 0, white);
    const sg = new THREE.Mesh(new THREE.PlaneGeometry(1.8, 0.9), new THREE.MeshBasicMaterial({ map: signT, side: THREE.DoubleSide })); sg.position.copy(V(x + nx * 7 - ux * 8, y + ny * 7 - uy * 8, gz(x + nx * 7, y + ny * 7) + 1.3)); sg.rotation.y = a + Math.PI / 2; grp.add(sg);
    box(x + nx * 7 - ux * 8, y + ny * 7 - uy * 8, gz(x + nx * 7, y + ny * 7), 0.08, 0.08, 0.9, 0, wood);
    window.__DAY?.addLight({ pos: V(sx - ux * 2.4, sy - uy * 2.4, sz + 5), col: new THREE.Color(1, 0.95, 0.8), r: 16, k: () => (window.__DAY?.n || 0) });
    // two guards per checkpoint (Lane Watch, armed; ignore neutrals, fight the dead / Omerta / clowns)
    if (life?.addNpc && makePerson) for (let k = 0; k < 2; k++) { const gx = sx + ux * (k ? 1.6 : -1.6) - nx * 1.2, gy = sy + uy * (k ? 1.6 : -1.6) - ny * 1.2; const n = life.addNpc(makePerson({ vest: true, gun: true, hatc: 0x2a3a2a }), gx, gy, { role: 'guard', yaw: a + Math.PI });
      Object.assign(n.userData, { faction: 'lanewatch', name: `Lane Watch — ${label}`, line: ["South of 8th stays clean. Keep walking.", "Checkpoint. No greasepaint, no pinstripes. You're fine.", "Kestrel drops supplies Thursdays. We don't ask what's in the crates.", "Conspiracy theatre types talk a lot about the army. The army feeds this street."] }); } }
  // extra Lane Watch foot patrols walking the turf's streets (paths sampled from the real OSM street centrelines, kept to the sidewalk side)
  if (life?.addNpc && makePerson) { let made = 0; const want = ['Lorne Avenue', 'Eastlake Avenue', 'Victoria Avenue', '5th Street East', '3rd Street East', 'Saskatchewan Crescent West', 'Albert Avenue'];
    for (const nm of want) { const segs = S.roads.filter(r => r.n === nm && r.pts.some(p => inBV(p[0], p[1]) && p[0] < -150)); if (!segs.length) continue; const pts = []; for (const r of segs) for (const p of r.pts) if (inBV(p[0], p[1]) && p[0] < -150 && p[1] < -40) pts.push([p[0] + 6, p[1] + 6]);
      if (pts.length < 2) continue; const ax = Math.abs(pts[0][0] - pts[pts.length - 1][0]) > Math.abs(pts[0][1] - pts[pts.length - 1][1]) ? 0 : 1; pts.sort((a, b) => a[ax] - b[ax]); const path = pts.filter((p, i) => i === 0 || Math.hypot(p[0] - pts[i - 1][0], p[1] - pts[i - 1][1]) > 12).slice(0, 14); if (path.length < 2) continue;
      for (let k = 0; k < 2; k++) { const n = life.addNpc(makePerson({ vest: true, gun: true, hatc: 0x2a3a2a }), path[0][0] + k * 1.4, path[0][1] + k, { role: 'patrol', path }); Object.assign(n.userData, { faction: 'lanewatch', name: `Lane Watch patrol — ${nm}`, line: ["Evening. Stay off the lanes after dark, the dead come up from the river.", "We sweep Buena Vista block by block. You see a clown, you holler.", "Omerta's people wear pinstripes. Theatre folk. Don't take their pizza."] }); made++; } }
    window.__BVPATROLS = made; }
  const gm = G.build(); if (gm) { const m = new THREE.Mesh(gm, psxMaterial({ vertexColors: true })); m.frustumCulled = false; grp.add(m); }
  // burn-barrel flames
  const ft = (() => { const c = document.createElement('canvas'); c.width = 32; c.height = 64; const g = c.getContext('2d'), gr = g.createRadialGradient(16, 44, 2, 16, 40, 22); gr.addColorStop(0, 'rgba(255,240,180,1)'); gr.addColorStop(0.5, 'rgba(255,130,30,0.8)'); gr.addColorStop(1, 'rgba(255,60,0,0)'); g.fillStyle = gr; g.fillRect(0, 0, 32, 64); return new THREE.CanvasTexture(c); })();
  const fl = fires.map(([x, y, z]) => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: ft, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true })); s.position.copy(V(x, y, z)); s.scale.set(0.8, 1.3, 1); grp.add(s); window.__DAY?.addLight({ pos: V(x, y, z), col: new THREE.Color(1, 0.6, 0.25), r: 7 }); return s; });
  let t = 0;
  return { grp, houses: nh, boundary: BV, update(dt) { t += dt; fl.forEach((s, i) => { s.scale.y = 1.1 + Math.sin(t * 11 + i) * 0.25; }); } };
}
