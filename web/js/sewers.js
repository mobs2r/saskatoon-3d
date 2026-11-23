// m24 item 5 (user t410u "sewers ... with alligators"): one solid East-side storm sewer under Nutana, PS1 Resident Evil / Silent Hill
// mood (dark brick, wet concrete, caged work lights, black water). Real street manholes on 9th St E (by Broadway), 9th & Dufferin
// and Dufferin by Main; each one plays the unskippable manhole transition (doortrans.js 'manhole' / 'manhole_up').
// Layout (pocket metres; u = east along 9th St from x 262, v = north up Dufferin): main tunnel u 0..146 (7 m wide: a 2.4 m water
// channel 0.9 m down, a 2 m walkway each side), a junction chamber at u 139..146, and a branch north under Dufferin to v 93.
// Every walkway edge is a solid ledge you can grind (no invisible walls: each collider is a visible wall, slab or ladder).
// Gators: 6 animals that lurk in the channel and come out at you; shots and melee hit them (missions.js treats u.gator as an animal).
import * as THREE from 'three';
import { V } from './world.js';
import { Kit, mat, basic, ctex } from './kit3.js';
const H = 3.4, WC = 1.2, WW = 3.2, DEEP = -0.9, WATER = -0.48;   // ceiling, channel half-width, wall offset, channel floor, water line
const MANHOLES = [   // street spot (on the carriageway) + the pocket ladder it drops onto
  { id: 'a', x: 262.0, y: 72.4, name: '9TH ST E MANHOLE', u: 0.6, v: 2.3, yaw: 0 },
  { id: 'b', x: 404.4, y: 75.0, name: '9TH & DUFFERIN MANHOLE', u: 145.0, v: -2.2, yaw: Math.PI },
  { id: 'c', x: 406.3, y: 165.0, name: 'DUFFERIN AVE MANHOLE', u: 140.3, v: 92.2, yaw: -Math.PI / 2 },
];
export function buildSewers({ INT, MS, life, scene, ground, col, T }) {
  if (!INT) return null;
  // m24 item 8 visual pass: painted textures (old Victorian-style sewer brick with algae + wet streaks, stained concrete, murky water)
  const rnd = (() => { let q = 9137; return () => (q = (q * 16807) % 2147483647) / 2147483647; })();
  const speck = (g, w, h, n, a) => { for (let i = 0; i < n; i++) { g.fillStyle = `rgba(${rnd() < 0.5 ? '0,0,0' : '255,240,220'},${a * rnd()})`; g.fillRect(rnd() * w, rnd() * h, 1 + rnd() * 3, 1 + rnd() * 3); } };
  const brickT = ctex(512, 512, (g, w, h) => { g.fillStyle = '#54463a'; g.fillRect(0, 0, w, h); const bh = 32, bw = 96;
    for (let r = 0; r * bh < h; r++) for (let c = -1; c * bw < w; c++) { const x = c * bw + (r % 2) * bw / 2, k = rnd(); g.fillStyle = `rgb(${150 + k * 45 | 0},${84 + k * 26 | 0},${62 + k * 18 | 0})`; g.fillRect(x + 3, r * bh + 3, bw - 6, bh - 6); g.fillStyle = 'rgba(255,220,190,.10)'; g.fillRect(x + 3, r * bh + 3, bw - 6, 3); }
    speck(g, w, h, 5000, 0.18);
    { const gr = g.createLinearGradient(0, h * 0.45, 0, h); gr.addColorStop(0, 'rgba(30,44,22,0)'); gr.addColorStop(1, 'rgba(34,50,24,.82)'); g.fillStyle = gr; g.fillRect(0, h * 0.45, w, h * 0.55); }   // algae tide line low on the wall
    for (let i = 0; i < 40; i++) { const x = rnd() * w, l = 80 + rnd() * 300, gr = g.createLinearGradient(0, 0, 0, l); gr.addColorStop(0, 'rgba(18,16,12,.55)'); gr.addColorStop(1, 'rgba(18,16,12,0)'); g.fillStyle = gr; g.fillRect(x, rnd() * h * 0.3, 2 + rnd() * 6, l); }
    for (let i = 0; i < 30; i++) { g.fillStyle = 'rgba(220,235,240,.16)'; g.fillRect(rnd() * w, rnd() * h, 1.5, 30 + rnd() * 90); } });   // wet glints running down
  brickT.repeat.set(2.4, 2.4);
  const concT = ctex(512, 512, (g, w, h) => { g.fillStyle = '#86837a'; g.fillRect(0, 0, w, h); speck(g, w, h, 9000, 0.2);
    for (let i = 0; i < 14; i++) { const x = rnd() * w, y = rnd() * h, r = 20 + rnd() * 70, gr = g.createRadialGradient(x, y, 2, x, y, r); gr.addColorStop(0, 'rgba(26,28,22,.55)'); gr.addColorStop(1, 'rgba(26,28,22,0)'); g.fillStyle = gr; g.fillRect(x - r, y - r, r * 2, r * 2); }   // damp stains
    for (let y = 0; y < h; y += 128) { g.fillStyle = 'rgba(20,18,14,.6)'; g.fillRect(0, y, w, 3); } });
  concT.repeat.set(1.5, 1.5);
  const ceilT = ctex(512, 512, (g, w, h) => { g.fillStyle = '#625f58'; g.fillRect(0, 0, w, h); speck(g, w, h, 7000, 0.2); for (let x = 0; x < w; x += 128) { g.fillStyle = 'rgba(14,12,10,.7)'; g.fillRect(x, 0, 4, h); }
    for (let i = 0; i < 60; i++) { g.fillStyle = 'rgba(120,96,60,.35)'; g.beginPath(); g.arc(rnd() * w, rnd() * h, 2 + rnd() * 5, 0, 6.283); g.fill(); } });   // calcite drip spots
  const waterT = ctex(256, 256, (g, w, h) => { g.fillStyle = '#26301e'; g.fillRect(0, 0, w, h); for (let i = 0; i < 900; i++) { g.fillStyle = `rgba(${60 + rnd() * 50 | 0},${70 + rnd() * 40 | 0},${40 + rnd() * 20 | 0},${0.15 + rnd() * 0.25})`; g.fillRect(rnd() * w, rnd() * h, 6 + rnd() * 30, 2 + rnd() * 4); } });
  const ripT = ctex(256, 256, (g, w, h) => { g.clearRect(0, 0, w, h); g.strokeStyle = 'rgba(200,220,210,.22)'; g.lineWidth = 1.5; for (let i = 0; i < 70; i++) { const x = rnd() * w, y = rnd() * h; g.beginPath(); g.ellipse(x, y, 8 + rnd() * 26, 2 + rnd() * 4, 0, 0, 6.283); g.stroke(); } });
  const brick = mat({ map: brickT, tint: 0xe4dad0 }), conc = mat({ map: concT, tint: 0xf0ece4 }), dark = mat({ map: ceilT, tint: 0xd8d4cc }), iron = mat(0x4a4642), rust = mat(0x6a4024), pipeG = mat(0x5a5e5a);
  const lampM = basic(0xffe0a0), cageM = basic(0x1a1a18), waterM = new THREE.MeshBasicMaterial({ map: waterT, color: 0x9aa890, transparent: true, opacity: 0.9, fog: true });
  const ripM = new THREE.MeshBasicMaterial({ map: ripT, transparent: true, opacity: 0.35, depthWrite: false, blending: THREE.AdditiveBlending, fog: true });
  const add = (c, o = 0.5) => new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: o, depthWrite: false, blending: THREE.AdditiveBlending, fog: false, side: THREE.DoubleSide });
  const glowT = ctex(128, 128, (g, w, h) => { const gr = g.createRadialGradient(64, 64, 2, 64, 64, 64); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.35, 'rgba(255,255,255,.35)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, w, h); }, false);
  const shaftT = ctex(64, 256, (g, w, h) => { const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, 'rgba(255,255,255,.9)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, w, h); for (let i = 0; i < 40; i++) { g.fillStyle = 'rgba(255,255,255,.5)'; g.fillRect(rnd() * w, rnd() * h, 1, 1); } }, false);
  const shaftM = new THREE.MeshBasicMaterial({ map: shaftT, color: 0x9fb4c4, transparent: true, opacity: 0.32, depthWrite: false, blending: THREE.AdditiveBlending, fog: false, side: THREE.DoubleSide });
  const warmPool = new THREE.MeshBasicMaterial({ map: glowT, color: 0xb88a48, transparent: true, opacity: 0.55, depthWrite: false, blending: THREE.AdditiveBlending, fog: true });
  const coolPool = new THREE.MeshBasicMaterial({ map: glowT, color: 0x5a7080, transparent: true, opacity: 0.6, depthWrite: false, blending: THREE.AdditiveBlending, fog: true });
  window.__SEWFX = { waterT, ripT };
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
      { const w1 = new THREE.Mesh(new THREE.PlaneGeometry(140.1, WC * 2).rotateX(-Math.PI / 2), waterM); K.add(w1, 69.05, 0, WATER); const w2 = new THREE.Mesh(new THREE.PlaneGeometry(WC * 2, 92.2).rotateX(-Math.PI / 2), waterM); K.add(w2, 142.5, 47.3, WATER); const r1 = new THREE.Mesh(new THREE.PlaneGeometry(140.1, WC * 2).rotateX(-Math.PI / 2), ripM); K.add(r1, 69.05, 0, WATER + 0.01); const r2 = new THREE.Mesh(new THREE.PlaneGeometry(WC * 2, 92.2).rotateX(-Math.PI / 2), ripM); K.add(r2, 142.5, 47.3, WATER + 0.01); waterT.repeat.set(40, 1); ripT.repeat.set(90, 3); }
      // --- walls (brick) + ceiling --- (0.6 m thick so a pushed-back camera never sees out; a black shell wraps the whole cell anyway)
      K.wall(-1, -WW - 0.3, 146, -WW - 0.3, H - DEEP, brick, { z0: DEEP, t: 0.6 });
      K.wall(-1, WW + 0.3, 139.1, WW + 0.3, H - DEEP, brick, { z0: DEEP, t: 0.6 });
      K.wall(-1.3, -WW - 0.6, -1.3, WW + 0.6, H - DEEP, brick, { z0: DEEP, t: 0.6 }); K.wall(146.3, -WW - 0.6, 146.3, WW + 0.6, H - DEEP, brick, { z0: DEEP, t: 0.6 });
      K.wall(138.8, WW, 138.8, 93.8, H - DEEP, brick, { z0: DEEP, t: 0.6 }); K.wall(146.2, WW, 146.2, 93.8, H - DEEP, brick, { z0: DEEP, t: 0.6 });
      K.wall(138.5, 93.8, 146.5, 93.8, H - DEEP, brick, { z0: DEEP, t: 0.6 });
      K.ceil(-1, -WW, 146, WW, H, dark, 4); K.ceil(139, WW, 146, 93.5, H, dark, 4);
      // ceiling ribs every 6 m + a pipe run along the north wall (mood)
      for (let u = 2; u < 139; u += 6) box(u, 0, H - 0.25, 0.3, WW * 2, 0.25, dark);
      for (let v = 8; v < 93; v += 6) box(142.5, v, H - 0.25, 7, 0.3, 0.25, dark);
      // pipes: a big rusted main on the north wall, two thinner grey lines on the south, brackets every 3 m, valve wheels, drop pipes trickling
      const pipeRun = (u0, u1, v, z, r, m) => { const L = u1 - u0, pm = new THREE.Mesh(new THREE.CylinderGeometry(r, r, L, 10).rotateZ(Math.PI / 2), m); K.add(pm, (u0 + u1) / 2, v, z); for (let u = u0 + 1; u < u1; u += 3) box(u, v + Math.sign(v) * (r * 0.5), z - r - 0.05, 0.06, r * 2 + 0.2, 0.06, iron); };
      pipeRun(-1, 139, WW - 0.25, 2.6, 0.16, rust); pipeRun(-1, 146, -WW + 0.14, 2.85, 0.07, pipeG); pipeRun(-1, 146, -WW + 0.14, 2.6, 0.05, pipeG);
      { const vp = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 92, 10), rust); vp.rotation.x = Math.PI / 2; K.add(vp, 145.75, 47, 2.6); }
      for (const u of [16, 58, 101]) { const wh = new THREE.Mesh(new THREE.TorusGeometry(0.17, 0.025, 6, 14), mat(0x8a2a1a)); wh.rotation.y = Math.PI / 2; K.add(wh, u, WW - 0.5, 2.6); box(u, WW - 0.4, 2.55, 0.08, 0.2, 0.1, iron); }
      for (const u of [33, 84, 121]) { box(u, 0.4, 0, 0.2, 0.2, H, rust); const tr = new THREE.Mesh(new THREE.PlaneGeometry(0.08, H - WATER - 0.4), add(0x8aa0a0, 0.35)); tr.rotation.y = Math.PI / 2; K.add(tr, u + 0.13, 0.4, (H + WATER) / 2 - 0.2); }
      // caged work lights: lamp + cage + warm glow sprite + a light pool on the walkway/water below
      const lamp = (u, v, z, face) => { box(u, v, z, face ? 0.06 : 0.22, face ? 0.22 : 0.06, 0.16, lampM); box(u, v - Math.sign(v || 1) * 0.04, z - 0.06, face ? 0.06 : 0.3, face ? 0.3 : 0.06, 0.28, cageM);
        const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowT, color: 0xffb860, transparent: true, opacity: 0.85, depthWrite: false, blending: THREE.AdditiveBlending, fog: true })); sp.scale.set(1.4, 1.4, 1); K.add(sp, u, v, z + 0.1);
        { const [wx, wy] = K.world(u, v); window.__DAY?.addLight({ pos: V(wx, wy, K.z(z - 0.2)), col: new THREE.Color(1.0, 0.74, 0.42), r: 10, k: () => (def && INT.inside === def ? 1 : 0) }); }   // real vertex light so walls + gators read
        const pool = new THREE.Mesh(new THREE.PlaneGeometry(4.2, 4.2).rotateX(-Math.PI / 2), warmPool); const pv = v - Math.sign(v || 1) * 1.6; K.add(pool, u, pv, Math.abs(pv) < WC ? WATER + 0.02 : 0.02); };
      for (let u = 4; u < 140; u += 14) for (const sv of [-1, 1]) { if (sv > 0 && u > 136) continue; lamp(u + (sv > 0 ? 7 : 0), sv * (WW - 0.05), 2.4, false); }
      for (let v = 12; v < 93; v += 14) lamp(139.14, v, 2.4, true);
      // street grates in the ceiling: dark bars over a cool daylight square, a dusty light shaft down to a pool on the water
      const grate = (u, v) => { box(u, v, H - 0.02, 0.9, 0.9, 0.05, basic(0x9ab0bc)); for (let k = -3; k <= 3; k++) box(u + k * 0.12, v, H - 0.06, 0.04, 0.9, 0.06, cageM);
        for (const a of [0, Math.PI / 2]) { const sh = new THREE.Mesh(new THREE.PlaneGeometry(1.1, H - WATER).translate(0, -(H - WATER) / 2, 0), shaftM); sh.rotation.y = a; K.add(sh, u, v, H - 0.05); }
        { const [wx, wy] = K.world(u, v); window.__DAY?.addLight({ pos: V(wx, wy, K.z(1.2)), col: new THREE.Color(0.55, 0.66, 0.78), r: 7, k: () => (def && INT.inside === def ? 0.8 : 0) }); }
        const pool = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 2.4).rotateX(-Math.PI / 2), coolPool); K.add(pool, u, v, (Math.abs(v) < WC || (u > 141.3 && u < 143.7) ? WATER : 0) + 0.025); };
      for (const u of [12, 40, 68, 96, 124]) grate(u, 0); for (const v of [22, 52, 82]) grate(142.5, v);
      // black shell around the whole cell: whatever the camera does, outside reads as earth, never sky/fog
      { const shell = new THREE.Mesh(new THREE.BoxGeometry(160, 12, 110), new THREE.MeshBasicMaterial({ color: 0x000000, side: THREE.BackSide, fog: false })); K.add(shell, 72, 45, -3); }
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
  // low-poly alligator: flattened tapered body, long snout with a hinged lower jaw + teeth, raised eye bumps, four splayed two-part legs,
  // a 6-segment tail chained so it can S-curve, back scutes; scaly olive skin texture over a pale belly
  const scaleT = ctex(256, 256, (g, w, h) => { g.fillStyle = '#4a5a36'; g.fillRect(0, 0, w, h);
    for (let y = 0; y < h; y += 16) for (let x = (y / 16 % 2) * 8; x < w; x += 16) { const k = 0.7 + rnd() * 0.5; g.fillStyle = `rgb(${100 * k | 0},${118 * k | 0},${70 * k | 0})`; g.beginPath(); g.ellipse(x + 8, y + 8, 7, 6, 0, 0, 6.283); g.fill(); g.fillStyle = 'rgba(0,0,0,.35)'; g.fillRect(x + 1, y + 13, 14, 2); }
    speck(g, w, h, 1500, 0.2); });
  const bellyT = ctex(128, 128, (g, w, h) => { g.fillStyle = '#9a9468'; g.fillRect(0, 0, w, h); for (let y = 0; y < h; y += 12) { g.fillStyle = 'rgba(60,56,36,.5)'; g.fillRect(0, y, w, 2); } for (let x = 0; x < w; x += 16) { g.fillStyle = 'rgba(60,56,36,.3)'; g.fillRect(x, 0, 1, h); } });
  const gM = mat({ map: scaleT, tint: 0xffffff }), bellyM = mat({ map: bellyT, tint: 0xd0ccb0 }), eyeM = basic(0xe0c040), pupM = basic(0x101008), toothM = basic(0xe8e4d0), mouthM = mat(0x7a3a34);
  // ellipse-section segment along +z (length l, width w0->w1, height h0->h1), centred on its back end
  const seg = (l, w0, w1, h0, h1, m) => { const geo = new THREE.CylinderGeometry(1, 1, l, 10, 1).rotateX(Math.PI / 2).translate(0, 0, l / 2), p = geo.attributes.position;
    for (let i = 0; i < p.count; i++) { const t = p.getZ(i) / l, w = w0 + (w1 - w0) * t, hh = h0 + (h1 - h0) * t; p.setX(i, p.getX(i) * w / 2); p.setY(i, p.getY(i) * hh / 2); } geo.computeVertexNormals(); return new THREE.Mesh(geo, m); };
  function makeGator() {
    const g = new THREE.Group(), body = new THREE.Group(); body.position.y = 0.2; g.add(body);
    const torso = seg(1.5, 0.5, 0.66, 0.26, 0.34, gM); torso.position.z = -0.7; body.add(torso);
    const belly = seg(1.4, 0.44, 0.56, 0.06, 0.08, bellyM); belly.position.set(0, -0.13, -0.66); body.add(belly);
    const neck = seg(0.4, 0.62, 0.44, 0.32, 0.24, gM); neck.position.z = 0.8; body.add(neck);
    const head = new THREE.Group(); head.position.set(0, 0.02, 1.18); body.add(head);
    const skull = seg(0.34, 0.44, 0.36, 0.24, 0.18, gM); head.add(skull);
    const snout = seg(0.62, 0.34, 0.2, 0.14, 0.09, gM); snout.position.set(0, 0.02, 0.32); head.add(snout);
    const nose = new THREE.Mesh(new THREE.SphereGeometry(0.06, 6, 4), gM); nose.scale.set(1.4, 0.7, 1); nose.position.set(0, 0.06, 0.92); head.add(nose);
    const jaw = new THREE.Group(); jaw.position.set(0, -0.06, 0.12); head.add(jaw);
    const lj = seg(0.84, 0.36, 0.18, 0.07, 0.05, gM); jaw.add(lj); const tongue = seg(0.6, 0.26, 0.12, 0.02, 0.02, mouthM); tongue.position.set(0, 0.035, 0.1); jaw.add(tongue);
    for (let k = 0; k < 7; k++) for (const sx of [-1, 1]) { const tz = 0.22 + k * 0.09, tw = 0.17 - k * 0.012; const tu = new THREE.Mesh(new THREE.ConeGeometry(0.014, 0.05, 4), toothM); tu.position.set(sx * tw, -0.07, 0.34 + tz * 0.75); tu.rotation.x = Math.PI; head.add(tu);
      const tl = new THREE.Mesh(new THREE.ConeGeometry(0.012, 0.045, 4), toothM); tl.position.set(sx * (tw - 0.01), 0.05, tz); jaw.add(tl); }
    for (const sx of [-1, 1]) { const bump = new THREE.Mesh(new THREE.SphereGeometry(0.04, 8, 5), gM); bump.scale.set(1, 0.7, 1.2); bump.position.set(sx * 0.12, 0.13, 0.12); head.add(bump);
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.023, 8, 5), eyeM); eye.position.set(sx * 0.128, 0.152, 0.14); head.add(eye); const pu = new THREE.Mesh(new THREE.BoxGeometry(0.005, 0.026, 0.013), pupM); pu.position.set(sx * 0.146, 0.155, 0.152); head.add(pu); }
    const legs = []; for (const [sx, z] of [[-1, 0.55], [1, 0.55], [-1, -0.45], [1, -0.45]]) { const hip = new THREE.Group(); hip.position.set(sx * 0.3, -0.04, z); body.add(hip);
      const up = seg(0.3, 0.12, 0.1, 0.12, 0.1, gM); up.rotation.y = sx * Math.PI / 2; hip.add(up); const knee = new THREE.Group(); knee.position.set(sx * 0.28, 0, 0); hip.add(knee);
      const lo = seg(0.24, 0.09, 0.07, 0.09, 0.07, gM); lo.rotation.x = Math.PI / 2; knee.add(lo); const foot = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.03, 0.16), gM); foot.position.set(sx * 0.03, -0.22, 0.04); knee.add(foot);
      for (let c = -1; c <= 1; c++) { const cl = new THREE.Mesh(new THREE.ConeGeometry(0.012, 0.05, 3), toothM); cl.rotation.x = Math.PI / 2; cl.position.set(sx * 0.03 + c * 0.04, -0.22, 0.14); knee.add(cl); }
      legs.push({ hip, knee, sx, front: z > 0 }); }
    const tail = []; let parent = body, z0 = -0.7; for (let i = 0; i < 6; i++) { const L = 0.36, w0 = 0.5 - i * 0.08, w1 = Math.max(0.04, w0 - 0.08), piv = new THREE.Group(); piv.position.z = i === 0 ? z0 : -L; parent.add(piv);
      const sg = seg(L, w1, w0, Math.max(0.05, 0.24 - i * 0.035 - 0.03), 0.24 - i * 0.035, gM); sg.position.z = -L; piv.add(sg);
      const crest = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.06 + (i < 4 ? 0.03 : 0), L * 0.8), gM); crest.position.set(0, (0.24 - i * 0.035) / 2 + 0.02, -L / 2); piv.add(crest); tail.push(piv); parent = piv; }
    for (let i = 0; i < 7; i++) for (const sx of [-0.12, 0.12]) { const sc = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.05, 0.12), gM); sc.position.set(sx, 0.17, 0.65 - i * 0.22); body.add(sc); }   // back scutes
    g.userData = { jaw, head, body, tail, legs };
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
  // inside the sewer the distance fades to near-black (RE/SH) instead of the street's pale overcast haze
  window.__FOGOVR = (U) => { if (def && INT.inside === def) { U.uFogCol.value.setRGB(0.026, 0.031, 0.024); U.uFog.value.set(12, 74); U.uSky.value.setRGB(0.74, 0.73, 0.69); U.uGround.value.setRGB(0.42, 0.40, 0.36); U.uSunCol.value.setRGB(0.62, 0.60, 0.56); } };   // m24 polish 5: underground ambient pinned (same at night as by day, a touch above day hemi) + fog lifted/pushed out so far tunnel reads; still near-black haze
  (window.__TICKS ||= []).push((dt) => {
    if (!def || INT.inside !== def || !dt) return; waterT.offset.x += dt * 0.012; ripT.offset.x -= dt * 0.035; ripT.offset.y = Math.sin(performance.now() / 2400) * 0.05; dt = Math.min(dt, 0.05); const pl = P(); if (!pl) return; const t = performance.now() / 1000;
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
      const gape = aggro && d < 3 ? 0.35 + 0.2 * Math.sin(t * 9) : 0.04 + 0.03 * Math.sin(t * 0.7 + u.wander); u.jaw.rotation.x = gape; u.head.rotation.x = aggro ? -0.12 : 0;
      // swim: legs tucked, big tail S-wave + body sway; crawl: diagonal leg pairs step, smaller tail swing, belly lifted
      const fq = sp > 1 ? 7 : sp > 0.1 ? 3.2 : 1.1, amp = wet ? 0.42 : 0.22; u.body.rotation.y = Math.sin(t * fq) * (wet ? 0.08 : 0.12) * Math.min(1, sp + 0.2); u.body.position.y = wet ? 0.16 : 0.24;
      u.tail.forEach((s, i) => { s.rotation.y = Math.sin(t * fq - i * 0.75) * amp * (0.35 + i * 0.12) * (sp > 0.1 || wet ? 1 : 0.35); });
      u.legs.forEach((L) => { const ph = t * fq + (L.front === (L.sx > 0) ? 0 : Math.PI); if (wet) { L.hip.rotation.set(0, L.sx * (L.front ? -0.9 : -1.2) * (L.sx > 0 ? 1 : -1) * 0.6, L.sx * 0.5); L.knee.rotation.x = 0.9; }
        else { L.hip.rotation.set(0, Math.sin(ph) * 0.6 * Math.min(1, sp + 0.1), L.sx * -0.15); L.knee.rotation.x = Math.max(0, Math.cos(ph)) * 0.5 * Math.min(1, sp + 0.1); } });
    }
  });
  return { def, gators, MANHOLES };
}
