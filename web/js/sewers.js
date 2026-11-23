// m24 item 5 (user t410u "sewers ... with alligators"): one solid East-side storm sewer under Nutana, PS1 Resident Evil / Silent Hill
// mood (dark brick, wet concrete, caged work lights, black water). Real street manholes on 9th St E (by Broadway), 9th & Dufferin
// and Dufferin by Main; each one plays the unskippable manhole transition (doortrans.js 'manhole' / 'manhole_up').
// Layout (pocket metres; u = east along 9th St from x 262, v = north up Dufferin): main tunnel u 0..146 (7 m wide: a 2.4 m water
// channel 0.9 m down, a 2 m walkway each side), a junction chamber at u 139..146, and a branch north under Dufferin to v 93.
// Every walkway edge is a solid ledge you can grind (no invisible walls: each collider is a visible wall, slab or ladder).
// Gators: 6 animals that lurk in the channel and come out at you; shots and melee hit them (missions.js treats u.gator as an animal).
import * as THREE from 'three';
import { V } from './world.js';
import { Kit, mat, basic } from './kit3.js';
const H = 3.4, WC = 1.2, WW = 3.2, DEEP = -0.9, WATER = -0.48;   // ceiling, channel half-width, wall offset, channel floor, water line
const MANHOLES = [   // street spot (on the carriageway) + the pocket ladder it drops onto
  { id: 'a', x: 262.0, y: 72.4, name: '9TH ST E MANHOLE', u: 0.6, v: 2.3, yaw: 0 },
  { id: 'b', x: 404.4, y: 75.0, name: '9TH & DUFFERIN MANHOLE', u: 145.0, v: -2.2, yaw: Math.PI },
  { id: 'c', x: 406.3, y: 165.0, name: 'DUFFERIN AVE MANHOLE', u: 140.3, v: 92.2, yaw: -Math.PI / 2 },
];
export function buildSewers({ INT, MS, life, scene, ground, col, T }) {
  if (!INT) return null;
  const brick = mat({ map: T.brick || T.concrete, tint: 0x4a3a32 }), conc = mat({ map: T.concrete, tint: 0x5a5a52 }), dark = mat({ map: T.concrete, tint: 0x34342e }), iron = mat(0x3a3836), rust = mat(0x5a3a24);
  const lampM = basic(0xffd88a), cageM = basic(0x1a1a18), waterM = new THREE.MeshBasicMaterial({ color: 0x1c241a, transparent: true, opacity: 0.86, fog: true });
  const gators = (window.__GATORS = []); let def = null;
  const spot = (m) => [m.u, m.v, m.yaw, 0.0];
  def = INT.add({ doorType: 'manhole', id: 'sewer_nutana', name: MANHOLES[0].name, sub: 'STORM SEWER', size: [150, 100], door: { x: MANHOLES[0].x, y: MANHOLES[0].y }, out: { x: MANHOLES[0].x + 1.6, y: MANHOLES[0].y - 1.2, yaw: 0 },
    alsoIn: MANHOLES.slice(1).map(m => ({ x: m.x, y: m.y, label: m.name, sub: 'STORM SEWER', doorType: 'manhole', spawn: spot(m) })),
    build(K) {
      const box = (u, v, z0, su, sv, sz, m, o = {}) => K.box(u, v, z0, su, sv, sz, m, o);
      // --- floors: channel bed everywhere (DEEP), walkways as solid slabs on top (their sides are the ledges) ---
      K.floor(-1, -WW, 146, WW, DEEP, dark, 3);                          // main tunnel bed
      K.floor(139.1, WW, 145.9, 93.4, DEEP, dark, 3);                    // branch bed
      const slab = (u0, v0, u1, v1) => { box((u0 + u1) / 2, (v0 + v1) / 2, DEEP, u1 - u0, v1 - v0, -DEEP, conc, { c: 'ledge', top: true }); };
      slab(-1, WC, 139.1, WW); slab(-1, -WW, 146, -WC);                 // main walkways (north stops at the branch mouth)
      slab(139.1, -WC, 146, WC + 0.001);                                // junction deck over the channel end
      slab(139.1, WC, 142.5 - WC, 93.4); slab(142.5 + WC, WC, 145.9, 93.4);   // branch walkways
      // the main channel runs u 0..139.1 between the walkways; the branch channel u 141.3..143.7 from v 1.2 to 93.4
      // --- water ---
      { const w1 = new THREE.Mesh(new THREE.PlaneGeometry(140.1, WC * 2).rotateX(-Math.PI / 2), waterM); K.add(w1, 69.05, 0, WATER); const w2 = new THREE.Mesh(new THREE.PlaneGeometry(WC * 2, 92.2).rotateX(-Math.PI / 2), waterM); K.add(w2, 142.5, 47.3, WATER); }
      // --- walls (brick) + ceiling ---
      K.wall(-1, -WW - 0.1, 146, -WW - 0.1, H - DEEP, brick, { z0: DEEP, t: 0.2 });
      K.wall(-1, WW + 0.1, 139.1, WW + 0.1, H - DEEP, brick, { z0: DEEP, t: 0.2 });
      K.wall(-1.1, -WW, -1.1, WW, H - DEEP, brick, { z0: DEEP, t: 0.2 }); K.wall(146.1, -WW, 146.1, WW, H - DEEP, brick, { z0: DEEP, t: 0.2 });
      K.wall(139.0, WW, 139.0, 93.5, H - DEEP, brick, { z0: DEEP, t: 0.2 }); K.wall(146.0, WW, 146.0, 93.5, H - DEEP, brick, { z0: DEEP, t: 0.2 });
      K.wall(139.0, 93.6, 146.0, 93.6, H - DEEP, brick, { z0: DEEP, t: 0.2 });
      K.ceil(-1, -WW, 146, WW, H, dark, 4); K.ceil(139, WW, 146, 93.5, H, dark, 4);
      // ceiling ribs every 6 m + a pipe run along the north wall (mood)
      for (let u = 2; u < 139; u += 6) box(u, 0, H - 0.25, 0.3, WW * 2, 0.25, dark);
      for (let v = 8; v < 93; v += 6) box(142.5, v, H - 0.25, 7, 0.3, 0.25, dark);
      { const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 140, 8).rotateZ(Math.PI / 2), rust); K.add(pipe, 69, WW - 0.25, 2.6); }
      // caged work lights (the only light: small warm pools in the dark)
      for (let u = 4; u < 140; u += 14) for (const sv of [-1, 1]) { if (sv > 0 && u > 136) continue; box(u, sv * (WW - 0.04), 2.45, 0.22, 0.06, 0.16, lampM); box(u, sv * (WW - 0.1), 2.4, 0.3, 0.06, 0.26, cageM); }
      for (let v = 12; v < 93; v += 14) { box(139.14, v, 2.45, 0.06, 0.22, 0.16, lampM); box(145.86, v + 7, 2.45, 0.06, 0.22, 0.16, lampM); }
      // steps out of the channel every ~35 m (so falling in is never a trap), both sides
      for (const u of [20, 55, 90, 125]) for (const sv of [-1, 1]) K.stairs(u + (sv > 0 ? 0 : 3), sv * (WC - 1.05), sv > 0 ? Math.PI / 2 : -Math.PI / 2, 1.0, 3, 0.35, 0.3, conc, DEEP);   // 3 steps up to each walkway
      for (const v of [30, 65]) for (const su of [-1, 1]) K.stairs(142.5 + su * (WC - 1.05), v + (su > 0 ? 0 : 3), su > 0 ? 0 : Math.PI, 1.0, 3, 0.35, 0.3, conc, DEEP);
      // ladders up to each manhole (rails + rungs on the wall, a shaft ring in the ceiling)
      const ladders = [[0.6, WW - 0.05, 0], [145.0, -WW + 0.05, 0], [140.3, 93.35, 1]];
      for (const [u, v] of ladders) { for (const s of [-0.22, 0.22]) box(u + s, v, 0, 0.05, 0.05, H, iron);
        for (let z = 0.3; z < H; z += 0.32) box(u, v, z, 0.5, 0.04, 0.035, iron);
        const ring = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.12, 16, 1, true), iron); K.add(ring, u, v - Math.sign(v) * 0.4, H - 0.06); }
      // grind lines on every walkway edge (skateable ledges)
      const gl = (u0, v0, u1, v1) => { const [x0, y0] = K.world(u0, v0), [x1, y1] = K.world(u1, v1); window.__addGrind?.('rail_abs', [[x0, y0, K.z(0) + 0.02], [x1, y1, K.z(0) + 0.02]]); };
      gl(0, WC, 139, WC); gl(0, -WC, 139, -WC); gl(142.5 - WC, 3.5, 142.5 - WC, 93); gl(142.5 + WC, 3.5, 142.5 + WC, 93);
      return { spawn: spot(MANHOLES[0]), ceilZ: H - 0.1,
        exits: MANHOLES.map(m => ({ u: m.u, v: m.v, z: 0, label: 'CLIMB OUT', sub: m.name.replace(' MANHOLE', ''), doorType: 'manhole_up', noLeaf: true, to: { x: m.x + 1.4, y: m.y - 1.0, yaw: 0 } })) };
    } });
  // street manhole covers (cast-iron discs flush with the road) at the three entrances (road mesh sits ~0.12 above ground.at)
  { const K = new Kit({ col, ground, name: 'manholes' }); const lid = mat(0x55524a), rim = mat(0x34322e);
    for (const m of MANHOLES) { const z = ground.at(m.x, m.y) + 0.105; K.cyl(m.x, m.y, z, 0.42, 0.03, rim, { seg: 18 }); K.cyl(m.x, m.y, z + 0.01, 0.36, 0.03, lid, { seg: 18 }); }
    K.build(scene); }
  // ---------- gators ----------
  const gM = mat(0x3c4a2c), bellyM = mat(0x8a8a62), eyeM = basic(0xd8c040);
  function makeGator() {
    const g = new THREE.Group(), b = (w, h, l, m, x, y, z) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, l), m); o.position.set(x, y, z); g.add(o); return o; };
    b(0.62, 0.32, 1.5, gM, 0, 0.2, 0); b(0.5, 0.06, 1.3, bellyM, 0, 0.05, 0);   // body + pale belly
    b(0.42, 0.22, 0.42, gM, 0, 0.22, 0.92); const jaw = b(0.34, 0.08, 0.52, gM, 0, 0.1, 1.3), snout = b(0.32, 0.12, 0.55, gM, 0, 0.24, 1.33);
    for (const sx of [-1, 1]) { b(0.07, 0.06, 0.07, eyeM, sx * 0.13, 0.36, 1.0); for (const sz of [-0.5, 0.5]) b(0.16, 0.18, 0.2, gM, sx * 0.38, 0.09, sz); }
    const tail = []; for (let i = 0; i < 4; i++) tail.push(b(0.46 - i * 0.1, 0.24 - i * 0.04, 0.5, gM, 0, 0.17, -0.95 - i * 0.48));
    for (let i = 0; i < 6; i++) b(0.1, 0.06, 0.1, gM, 0, 0.39, 0.6 - i * 0.28);   // back scutes
    g.userData = { jaw, snout, tail };
    return g;
  }
  const SP = [[22, 0], [48, 0.3], [77, -0.2], [108, 0], [142.5, 40], [142.5, 76]];
  for (const [u, v] of SP) { const g = makeGator(), [x, y] = def ? K0(u, v) : [0, 0]; g.position.copy(V(x, y, def.O.h + WATER - 0.2)); def.g.add(g);
    Object.assign(g.userData, { gator: true, x, y, home: [x, y], hp: 1, bossHp: 5, bossName: 'GATOR', static: true, essential: false, dead: false, yaw: Math.random() * 6.28, biteT: 0, wander: Math.random() * 6, deadT: 0,
      onKill() { g.userData.dead = true; const S = MS?.S; if (S) { const c = 12 + Math.floor(Math.random() * 18); S.cash = (S.cash || 0) + c; MS.pop?.(`+${c} caps (gator)`, '#c8b050'); } } });
    g.traverse(o => { if (o.isMesh) o.userData.zombie = g; }); gators.push(g); }
  function K0(u, v) { return [def.O.x + u, def.O.y + v]; }
  // where a gator may stand: inside the tunnel footprint (main u -0.6..145.6 / |v| < 2.9, branch u 139.4..145.6 / v up to 93)
  const inside = (u, v) => (u > -0.6 && u < 145.6 && Math.abs(v) < WW - 0.35) || (u > 139.4 && u < 145.6 && v > -WW && v < 93.1);
  const inWater = (u, v) => (u < 139.1 && Math.abs(v) < WC) || (u > 141.3 && u < 143.7 && v > WC);
  const P = () => window.__G?.player;
  (window.__TICKS ||= []).push((dt) => {
    if (!def || INT.inside !== def || !dt) return; dt = Math.min(dt, 0.05); const pl = P(); if (!pl) return; const t = performance.now() / 1000;
    for (const g of gators) { const u = g.userData, lu = u.x - def.O.x, lv = u.y - def.O.y;
      if (u.dead) { u.deadT += dt; g.rotation.z = Math.min(Math.PI, g.rotation.z + dt * 4); g.position.y = def.O.h + (inWater(lu, lv) ? WATER - 0.1 : 0.35); continue; }
      const dx = pl.p.x - u.x, dy = pl.p.y - u.y, d = Math.hypot(dx, dy), aggro = d < 11 && Math.abs(pl.z - def.O.h) < 3;
      let sp = 0, want = u.yaw;
      if (aggro) { want = Math.atan2(dy, dx); sp = d > 1.3 ? 2.9 : 0; if (d < 1.5 && (u.biteT -= dt) <= 0) { u.biteT = 1.1; life?.hurt?.(14, 'a sewer gator'); MS?.pop?.('GATOR BITE −14', '#ff6040'); } }
      else { u.wander -= dt; if (u.wander <= 0) { u.wander = 2 + Math.random() * 4; u.yaw = Math.random() * 6.283; } want = u.yaw; sp = Math.hypot(u.x - u.home[0], u.y - u.home[1]) > 9 ? 0.9 : 0.35; if (Math.hypot(u.x - u.home[0], u.y - u.home[1]) > 9) want = Math.atan2(u.home[1] - u.y, u.home[0] - u.x); }
      let da = ((want - u.cur || 0) + Math.PI * 3) % (Math.PI * 2) - Math.PI; u.cur = (u.cur ?? want) + Math.max(-dt * 3, Math.min(dt * 3, isNaN(da) ? 0 : da));
      const nx = u.x + Math.cos(u.cur) * sp * dt, ny = u.y + Math.sin(u.cur) * sp * dt; if (inside(nx - def.O.x, ny - def.O.y)) { u.x = nx; u.y = ny; } else u.yaw += 1.5;
      const wet = inWater(u.x - def.O.x, u.y - def.O.y), zt = def.O.h + (wet ? WATER - 0.2 : 0);
      g.position.set(u.x, g.position.y + (zt - g.position.y) * Math.min(1, dt * 6), -u.y); g.rotation.y = u.cur + Math.PI / 2;
      const gape = aggro && d < 3 ? 0.35 + 0.2 * Math.sin(t * 9) : 0.04; u.jaw.rotation.x = gape;
      u.tail.forEach((s, i) => { s.position.x = Math.sin(t * (sp > 1 ? 7 : 2.2) - i * 0.9) * 0.08 * (i + 1); });
    }
  });
  return { def, gators, MANHOLES };
}
