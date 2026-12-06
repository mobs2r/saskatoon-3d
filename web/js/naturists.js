// m68 (user t473u): the BARE BUM BEACH naturists — a friendly independent camp on the West beach (nod to Saskatoon's real, unofficial
// "Bare Ass Beach" on the river). Nine leaf-clad sun worshippers (skin-tone rigged bodies, maple-leaf geometry over the groin on everyone and
// over the chest on half of them; the player mesh has no nipples or genitals at all), a driftwood fire, towels, beach umbrellas, a volleyball
// net with a real rally, a lean-to, a hand-painted sign, and Birch (the elder, "!" marker, "Driftwood Run" placeholder job).
// Faction 'naturists' (missions.js FACTIONS, own rep meter). Everything static is batched per material by Kit (one mesh per material);
// leaf geometry and materials are shared by all nine people. Placed from the m59 SW beach coast: window.__EAST.CO at s0, d0.
import * as THREE from 'three';
import { Kit, mat, basic, signTex, ctex, rng } from './kit3.js';
import { makePerson } from './life.js';
import { boneProp } from './npc.js';
import { VOICES } from './dialogue.js';
import { FACTIONS } from './missions.js';

export const NAT = { s0: 36500, d0: 16 };   // d0 16: the sand dress covers d 0..28, the grass dress starts at 26

// ---- maple-ish leaf outline (flat, double-sided, shared) ----
function leafGeo(w, h) {   // rounded three-lobed leaf (fig/maple-ish) with a small stem notch; shared geometry
  const sh = new THREE.Shape(), N = 18;
  for (let i = 0; i < N; i++) { const a = i / N * Math.PI * 2, r = 0.5 * (1 + 0.16 * Math.cos(3 * a + 0.0) - 0.06 * Math.cos(6 * a)), x = Math.sin(a) * r * w, y = -Math.cos(a) * r * h * 1.0; i ? sh.lineTo(x, y) : sh.moveTo(x, y); }
  sh.closePath(); return new THREE.ShapeGeometry(sh);
}
const LEAF_COLS = [0xc8841c, 0xb23a1c, 0x9a8a22, 0xd8a028];
const leafMats = LEAF_COLS.map(c => new THREE.MeshBasicMaterial({ color: c, side: THREE.DoubleSide }));
const vineMat = new THREE.MeshBasicMaterial({ color: 0x4a5a2a });
const BELT = new THREE.TorusGeometry(0.19, 0.014, 4, 12).rotateX(Math.PI / 2).scale(1, 1, 0.82);

export function buildNaturists({ scene, ground, col, life, MS, E }) {
  const CO = E?.CO || window.__EAST?.CO; if (!CO || !life) return null;
  const f = CO.frame(NAT.s0), O = CO.at(NAT.s0, NAT.d0);
  const tx = f.ux, ty = f.uy, nx = f.nx, ny = f.ny, A = Math.atan2(ty, tx), R = rng(2009);
  const L = (u, v) => [O[0] + tx * u + nx * v, O[1] + ty * u + ny * v];
  const gz = (x, y) => ground.at(x, y);
  const root = new THREE.Group(); root.name = 'naturists';
  const K = new Kit({ col, ground, name: 'naturists-kit' });
  // ---- shared materials (tint cache) ----
  const tm = {}; const M = (c, o = {}) => tm[c + JSON.stringify(o)] ??= mat({ tint: c, ...o });
  const stripe = (c1, c2) => ctex(64, 16, (g, w, h) => { for (let i = 0; i < 8; i++) { g.fillStyle = i % 2 ? c2 : c1; g.fillRect(i * 8, 0, 8, h); } }, true);
  const towelTex = (c1, c2) => ctex(64, 64, (g, w, h) => { g.fillStyle = c1; g.fillRect(0, 0, w, h); g.fillStyle = c2; for (const y of [8, 14, 50, 56]) g.fillRect(0, y, w, 3); g.fillStyle = 'rgba(0,0,0,.08)'; for (let i = 0; i < 40; i++) g.fillRect(Math.random() * w, Math.random() * h, 3, 1); }, true);
  const towels = [['#d8403a', '#f2e8d0'], ['#2a6ab0', '#f2e8d0'], ['#e8b830', '#2a4a8a'], ['#3a9a5a', '#f2e8d0'], ['#c860a0', '#f2e8d0'], ['#f2f0e8', '#d84a3a']].map(([a, b]) => mat({ map: towelTex(a, b) }));
  const umbs = [['#d83a3a', '#f4f0e4'], ['#2a6ab8', '#f4f0e4'], ['#e8c030', '#f4f0e4']].map(([a, b]) => mat({ map: stripe(a, b) }));
  const wood = M(0x7a6a58), woodD = M(0x4a3a2c), bleach = M(0xb8aa94), stone = M(0x6a6862), metal = M(0x8a8e90), cooler = M(0xc83a2a), coolerW = M(0xe8e8e0), radioM = M(0x3a3a3c), canvasM = M(0xa8a070), tarpM = M(0x2a5aa0);
  const flameA = basic({ color: 0xf06a10 }), flameB = basic({ color: 0xffc830 }), coal = basic({ color: 0x701808 });

  // ---- camp layout (u along the coast, v inland from the beach centre line; origin = fire) ----
  const FIRE = L(0, 0), fz = gz(FIRE[0], FIRE[1]);
  // stone ring + driftwood logs + flames
  for (let i = 0; i < 10; i++) { const a = i / 10 * 6.283, p = L(Math.cos(a) * 0.95, Math.sin(a) * 0.95); K.box(p[0], p[1], gz(p[0], p[1]) - 0.05, 0.32, 0.26, 0.26, stone, { a: a + A }); }
  for (const [a, l] of [[0.3, 1.1], [1.9, 1.0], [-0.9, 0.9]]) K.cyl(FIRE[0], FIRE[1], fz + 0.11 - l / 2, 0.08, l, woodD, { rz: Math.PI / 2, a: A + a, seg: 6 });
  K.cyl(FIRE[0], FIRE[1], fz + 0.02, 0.5, 0.05, coal, { seg: 8 });
  const flames = [];
  for (let i = 0; i < 4; i++) { const g = new THREE.ConeGeometry(0.2 - i * 0.025, 0.7 - i * 0.08, 5); g.translate(0, (0.7 - i * 0.08) / 2, 0); const m = new THREE.Mesh(g, i % 2 ? flameB : flameA); const a = i * 1.6; m.position.set(FIRE[0] + Math.cos(a) * 0.13, fz + 0.06, -(FIRE[1] + Math.sin(a) * 0.13)); m.frustumCulled = false; m.userData.ph = i * 1.3; flames.push(m); root.add(m); }
  // log benches round the fire (walkable: no collider so skaters can ollie them; top platforms on the long ones)
  for (const [u, v, a] of [[-2.6, 0.2, Math.PI / 2 + 0.2], [2.6, -0.4, Math.PI / 2 - 0.15], [0.3, -2.6, 0.1]]) { const p = L(u, v); K.cyl(p[0], p[1], gz(p[0], p[1]) + 0.2 - 1.3, 0.2, 2.6, bleach, { rz: Math.PI / 2, a: A + a, seg: 7 }); }
  // towels
  const TW = [[-4.5, 3.0, 0.3], [-6.4, -1.8, -0.25], [4.8, 2.6, 0.55], [7.2, -2.5, 0.1], [-3.2, -5.2, 0.8], [1.6, 4.9, -0.4], [11, 1.8, 0.2], [-9.5, 3.4, 0.45]];
  TW.forEach(([u, v, a], i) => { const p = L(u, v); K.box(p[0], p[1], gz(p[0], p[1]) + 0.02, 0.95, 1.9, 0.04, towels[i % towels.length], { a: A + a + Math.PI / 2 }); });
  // umbrellas (lean a little; poles collide)
  [[-5.4, 1.2, 0], [5.9, 0.6, 1], [-2.6, -6.2, 2]].forEach(([u, v, k]) => { const p = L(u, v), z = gz(p[0], p[1]);
    K.cyl(p[0], p[1], z, 0.035, 2.3, metal, { seg: 5, c: true });
    const g = new THREE.ConeGeometry(1.35, 0.55, 8, 1, true); g.translate(0, 2.3 + 0.27, 0); g.rotateZ(0.06 * (k - 1)); g.translate(p[0], z, -p[1]); K.geo(g, umbs[k]);
    const g2 = new THREE.CircleGeometry(1.35, 8); g2.rotateX(Math.PI / 2); g2.translate(p[0], z + 2.3 + 0.01, -p[1]); K.geo(g2, umbs[k]); });
  // volleyball net (alpha net, two posts), 14 m up the beach
  const NET = L(15, -1), nz0 = gz(NET[0], NET[1]), nw = 8.0, na = A + Math.PI / 2;   // net spans across the beach (inland axis)
  const netTex = ctex(256, 64, (g, w, h) => { g.clearRect(0, 0, w, h); g.strokeStyle = '#f0ece0'; g.lineWidth = 3; for (let x = 0; x <= w; x += 16) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, h); g.stroke(); } for (let y = 0; y <= h; y += 16) { g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke(); } g.fillStyle = '#f8f4ea'; g.fillRect(0, 0, w, 7); }, false); netTex.generateMipmaps = false; netTex.minFilter = THREE.LinearFilter;
  const netM = basic({ map: netTex, transparent: true, alphaTest: 0.35, side: THREE.DoubleSide });
  for (const s of [-1, 1]) { const p = [NET[0] + nx * nw / 2 * s, NET[1] + ny * nw / 2 * s]; K.cyl(p[0], p[1], gz(p[0], p[1]) - 0.1, 0.05, 2.5, wood, { seg: 6, c: true }); }
  { const g = new THREE.PlaneGeometry(nw, 1.0); g.rotateY(A + Math.PI / 2); g.translate(NET[0], nz0 + 1.5, -NET[1]); K.geo(g, netM); }   // plane spans the inland axis (normal along the coast)
  // lean-to tarp + cooler + chairs + radio
  { const p = L(-12, -3.5), z = gz(p[0], p[1]); for (const s of [-1, 1]) for (const t of [0, 1]) { const q = [p[0] + nx * 1.4 * s + tx * (t ? 1.2 : -1.2), p[1] + ny * 1.4 * s + ty * (t ? 1.2 : -1.2)]; K.cyl(q[0], q[1], gz(q[0], q[1]) - 0.05, 0.04, t ? 1.7 : 2.2, wood, { seg: 5, c: t === 0 }); }
    K.box(p[0], p[1], z + 1.85, 2.9, 2.8, 0.05, tarpM, { a: A + Math.PI / 2, rx: 0.0 }); K.box(p[0] - tx * 1.25, p[1] - ty * 1.25, z, 0.1, 2.9, 1.6, canvasM, { a: A + Math.PI / 2 }); }
  { const p = L(-7.5, 2.4); K.box(p[0], p[1], gz(p[0], p[1]), 0.8, 0.5, 0.45, cooler, { a: A + 0.3, c: true }); K.box(p[0], p[1], gz(p[0], p[1]) + 0.45, 0.82, 0.52, 0.08, coolerW, { a: A + 0.3 });
    const q = L(3.6, 6.0); K.box(q[0], q[1], gz(q[0], q[1]), 0.34, 0.2, 0.2, radioM, { a: A }); K.box(q[0], q[1], gz(q[0], q[1]) + 0.2, 0.1, 0.1, 0.3, metal, { a: A }); }
  for (const [u, v, a] of [[-3.4, 3.1, 0.2], [3.0, 3.4, -0.3]]) { const p = L(u, v), z = gz(p[0], p[1]); K.box(p[0], p[1], z, 0.6, 0.6, 0.06 + 0.3, M(0x2a6a3a), { a: A + a }); K.box(p[0] - Math.cos(A + a) * 0.3, p[1] - Math.sin(A + a) * 0.3, z, 0.06, 0.6, 0.8, M(0x2a6a3a), { a: A + a }); }
  // hand-painted sign (two posts, two faces)
  { const p = L(-18, 2), z = gz(p[0], p[1]), a0 = A + Math.PI / 2;
    for (const s of [-1, 1]) { const q = [p[0] + nx * 1.1 * s, p[1] + ny * 1.1 * s]; K.cyl(q[0], q[1], gz(q[0], q[1]) - 0.1, 0.07, 2.4, wood, { seg: 6, c: true }); }
    const st = signTex(512, 256, '#d8c690', [{ t: 'BARE BUM BEACH', size: 52, color: '#3a2a18', y: 66 }, { t: 'CLOTHING OPTIONAL', size: 38, color: '#a83a22', y: 132 }, { t: '(maple leaves mandatory · be nice · no phones)', size: 21, color: '#3a2a18', y: 186 }, { t: '~ the naturalists ~', size: 26, color: '#2a5a2a', y: 224 }], { border: '#5a3a1c', bw: 10, grime: 60 });
    const sm = mat({ map: st });
    K.box(p[0], p[1], z + 1.2, 2.9, 0.12, 1.15, wood, { a: A + Math.PI / 2 });   // backing board (long axis across the beach, faces +/- along the coast)
    for (const side of [1, -1]) { const g = new THREE.PlaneGeometry(2.7, 1.0); g.rotateY(a0 + (side > 0 ? 0 : Math.PI)); g.translate(p[0] + tx * 0.075 * side, z + 1.775, -(p[1] + ty * 0.075 * side)); K.geo(g, sm); } }
  // driftwood piles / big logs on the sand (everything skateable-looking is skateable: logs get top platforms via Kit cyl top)
  for (const [u, v, a, l] of [[-24, -6, 0.5, 4.5], [24, -7, -0.3, 3.8], [31, 1, 0.9, 3.0]]) { const p = L(u, v); K.cyl(p[0], p[1], gz(p[0], p[1]) + 0.28 - l / 2, 0.28, l, bleach, { rz: Math.PI / 2, a: A + a, seg: 7, top: true }); }
  const kg = K.build(root); scene.add(root);

  // ---- the people ----
  if (MS) { FACTIONS.naturists ||= { name: 'Bare Bum Beach Naturists', turf: 'the West beach', color: '#e8a838' }; MS.S.rep.naturists ??= 0; }
  const SK = [0xf0ccb4, 0xe8a48c, 0xd8a888, 0xc08a68, 0x9a6a4a, 0x6a4430], HAIR = [0x2a1a10, 0x4a3020, 0x8a6a40, 0xc8a870, 0x9a9a98, 0x6a2a18, 0xe8e0d0];
  const leafG = { groin: leafGeo(0.34, 0.36), cup: leafGeo(0.2, 0.2), back: leafGeo(0.34, 0.32) };
  const cover = (g, top, k) => {   // leaf coverage in bind-pose model space (the clone is still in bind pose on the tick it is built); bone-attached so it follows every clip
    const lm = leafMats[k % leafMats.length], lm2 = leafMats[(k + 2) % leafMats.length];
    boneProp(g, 'pelvis', leafG.groin, lm, [0, NAT_B.groinY, NAT_B.groinZ], [0.12, 0, 0]);                       // front apron leaf over the groin
    boneProp(g, 'pelvis', leafG.back, lm2, [0, NAT_B.groinY + 0.04, -NAT_B.groinZb], [-0.1, 0, 0]);             // back leaf over the seat
    boneProp(g, 'pelvis', BELT, vineMat, [0, NAT_B.beltY, -0.03]);           // vine belt
    if (top) { for (const s of [-1, 1]) boneProp(g, 'spine_03', leafG.cup, leafMats[(k + (s > 0 ? 1 : 3)) % 4], [s * NAT_B.chestX, NAT_B.chestY, NAT_B.chestZ], [-0.08, 0, 0]);  }
  };
  const mk = (i, o, x, y, yaw, opt = {}) => {
    const g = makePerson({ naked: true, skin: SK[i % SK.length], hairc: HAIR[(i * 3 + 1) % HAIR.length], hat: false, plain: true, backpack: false, ...o });
    cover(g, !!o.top, i); life.addNpc(g, x, y, { role: 'civ', yaw, ...opt }); const u = g.userData; u.faction = 'naturists'; u.naturist = true; if (o.idleClip) u.idleClip = o.idleClip; return g;
  };
  const sit = 'Sitting_Idle_Loop', people = [];
  // sunbathers (sitting on towels)
  [[0, 4], [1, 5]].forEach(([ti, i]) => { const [u, v, a] = TW[ti]; const p = L(u, v); people.push(mk(i, { idle: sit, idleClip: sit, top: i % 2 === 1 }, p[0], p[1], -(A + a) + Math.PI, { idle: true })); });
  // by the fire
  [[-2.7, 0.2, 2, true], [2.5, -0.5, 6, false]].forEach(([u, v, i, top]) => { const p = L(u, v), q = FIRE; people.push(mk(i, { idle: sit, idleClip: sit, top }, p[0], p[1], Math.atan2(q[1] - p[1], q[0] - p[0]) , { idle: true })); });
  // volleyball (2 v 2 either side of the net)
  const VB = [[-2.4, -2.2, 3, false], [-3.2, 1.6, 1, true], [2.6, -1.6, 7, true], [3.4, 2.0, 8, false]];
  VB.forEach(([du, dv, i, top], k) => { const p = L(15 + du * 1.6, -1 + dv), side = du < 0 ? 1 : -1; const ang = Math.atan2(ty * side, tx * side); people.push(mk(i, { top, idle: 'Idle_Loop', idleClip: 'Idle_Loop' }, p[0], p[1], ang, { wander: true, home: [p[0], p[1]], range: 2.2 })); });
  // the rally: a ball arcs over the net between the two sides every few seconds
  const ballG = new THREE.SphereGeometry(0.11, 7, 5), ball = new THREE.Mesh(ballG, basic({ color: 0xf2f0e6 })); ball.frustumCulled = false; root.add(ball);
  const bA = L(15 - 4.0, 0.5), bB = L(15 + 4.0, -0.5); let bt = 0;
  // Birch, the elder: "!" quest giver (the mission spawns his body; look = naked + beard + straw hat)
  const BG = L(-15.5, 1.6);   // beside the sign, facing along the beach
  if (MS) {
    const J = L(-15, 1.0), K0 = J;
    VOICES.birch ||= { name: 'Birch', pitch: 128, speed: 24, wave: 'triangle', vary: 0.14, formant: 760, gain: 0.12 };
    const cps = [L(-34, 4), L(44, 3), L(8, 12)];
    const near = (M_, x, y, r) => Math.hypot(M_.player.p.x - x, M_.player.p.y - y) < r;
    MS.addDef({ faction: 'naturists', id: 'nat1_driftwood', giver: 'Birch', title: 'Bare Bum Beach — Driftwood Run', once: true, anyShot: true, par: 300, timeLimit: 900, failScore: -500,
      start: [J[0], J[1]], npcAt: [BG[0], BG[1], Math.PI * 0.75], rep: { naturists: 15 },
      look: { naked: true, skin: 0xd8a888, hairc: 0xe8e0d0, hat: true, hatc: 0xd8c070, beard: 0xe8e4dc, plain: true, backpack: false, top: false },
      briefing: [['birch', "Welcome to Bare Bum Beach, friend. Birch. Fifty-one summers on this sand, and not one sunburn in a place I'd mention."], ['birch', "Yes, the leaves are mandatory. Yes, it is November. The dead don't care what we wear, and we've stopped caring what they do."],
        ['birch', "The fire's low. Three good pieces of driftwood have washed up along the shore, one down the beach, one up it, one by the dunes. Bring them back and I'll owe you."], ['player', "That's it?"], ['birch', "It's a placeholder, kid. The real trouble comes later. Mind the cold."]],
      debrief: [['birch', "Now THAT'S a fire. Warm enough to forget the whole mess. Take these caps, and you're welcome on any towel."]],
      objectives: [{ title: 'Collect the three driftwood pieces along the beach', setup(M_) { for (const [x, y] of cps) M_.checkpoint(x, y, 4); },
        hud(M_) { return `Driftwood ${cps.length - M_.cps.filter(c => c.visible).length}/${cps.length}`; },
        update(M_) { const c = M_.cps.find(c => c.visible); if (!c) return true; if (near(M_, c.userData.x, c.userData.y, c.userData.r)) { c.visible = false; M_.active.score += 150; M_.pop('DRIFTWOOD +150'); } return !M_.cps.some(c => c.visible); } },
        { title: 'Back to Birch at the sign', setup(M_) { M_.checkpoint(J[0], J[1], 3.5); }, update(M_) { return near(M_, J[0], J[1], 3.5); } }],
      onComplete(M_) { M_.S.cash = (M_.S.cash || 0) + 120; M_.pop('120 caps — Birch', '#7ad86a'); } });
    { const gm = MS.markers[MS.markers.length - 1]?.userData?.npc; if (gm && gm.userData?.rig) { cover(gm, false, 5); gm.userData.naturist = true; gm.userData.faction = 'naturists'; people.push(gm); } }
    MS.gate?.();
  }
  window.__NAT = { people, root, O, A, FIRE, NET, BG };
  return { people, update(dt) {
    const t = performance.now() / 1000;
    for (const m of flames) { const s = 0.8 + 0.35 * Math.sin(t * 9 + m.userData.ph) + 0.15 * Math.sin(t * 17 + m.userData.ph * 2); m.scale.set(0.9 + 0.1 * Math.sin(t * 7 + m.userData.ph), s, 0.9 + 0.1 * Math.cos(t * 8 + m.userData.ph)); }
    bt = (bt + dt / 2.6) % 2; const k = bt % 1, from = bt < 1 ? bA : bB, to = bt < 1 ? bB : bA;
    const x = from[0] + (to[0] - from[0]) * k, y = from[1] + (to[1] - from[1]) * k; ball.position.set(x, gz(x, y) + 1.0 + Math.sin(k * Math.PI) * 3.0, -y);
  } };
}
// body-surface anchors in model space, measured from the player mesh (tools/m68_probe2.mjs); tuned in dev shots
const NAT_B = { groinY: 0.84, groinZ: 0.125, groinZb: 0.15, beltY: 0.99, chestX: 0.08, chestY: 1.31, chestZ: 0.15 };
