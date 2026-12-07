// m68 (user t473u) + m70 polish: BARE BUM BEACH naturists — friendly independent camp on the West beach
// (nod to Saskatoon's real, unofficial "Bare Ass Beach"). Nine leaf-clad sun worshippers, maple-leaf geometry
// over the groin on everyone and over the chest on the women; the player mesh has no nipples or genitals.
// m70: real maple silhouettes (not brief-shaped patches), a female body variant, a visible volleyball net,
// pale sand on the camp shore, and a lying-down sunbathing pose. Modest leaves. Faction 'naturists'.
// m70c: grainy pale-tan shore (not highlighter yellow), relaxed flat-on-back sunbather, slatted chairs off the towel.
import * as THREE from 'three';
import { Kit, mat, basic, signTex, ctex, rng } from './kit3.js';
import { makePerson } from './life.js';
import { boneProp } from './npc.js';
import { VOICES } from './dialogue.js';
import { FACTIONS } from './missions.js';

export const NAT = { s0: 36500, d0: 16 };   // d0 16: the sand dress covers d 0..28, the grass dress starts at 26

// ---- pointed 5-lobe maple (m70: the m68 3-cos blob read as a Speedo) ----
function mapleLeaf(w, h) {
  const sh = new THREE.Shape();
  const half = [
    [0.00, 0.62],
    [0.05, 0.49], [0.14, 0.55], [0.11, 0.40], [0.23, 0.45], [0.17, 0.30],
    [0.38, 0.28], [0.29, 0.16], [0.44, 0.10], [0.31, 0.03], [0.40, -0.10],
    [0.23, -0.08], [0.25, -0.22], [0.11, -0.20], [0.09, -0.36],
    [0.03, -0.34], [0.025, -0.56],
  ];
  const pts = [...half, ...half.slice(0, -1).reverse().map(([x, y]) => [-x, y])];
  pts.forEach(([x, y], i) => i ? sh.lineTo(x * w, y * h) : sh.moveTo(x * w, y * h));
  sh.closePath();
  return new THREE.ShapeGeometry(sh);
}
function leafMat(col) {
  const c = document.createElement('canvas'); c.width = 64; c.height = 64;
  const g = c.getContext('2d');
  const r = (col >> 16) & 255, gv = (col >> 8) & 255, b = col & 255;
  g.fillStyle = `rgb(${r},${gv},${b})`; g.fillRect(0, 0, 64, 64);
  g.strokeStyle = 'rgba(40,22,8,0.5)'; g.lineWidth = 1.5;
  g.beginPath(); g.moveTo(32, 58); g.lineTo(32, 6); g.stroke();
  g.lineWidth = 0.9;
  for (const [y, dx] of [[16, 14], [26, 16], [36, 13], [46, 10]]) {
    g.beginPath(); g.moveTo(32, y); g.lineTo(32 + dx, y - 7); g.stroke();
    g.beginPath(); g.moveTo(32, y); g.lineTo(32 - dx, y - 7); g.stroke();
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.needsUpdate = true;
  return new THREE.MeshBasicMaterial({ map: t, side: THREE.DoubleSide });
}
const LEAF_COLS = [0xc8841c, 0xb23a1c, 0x9a8a22, 0xd8a028, 0x7a8a28];
const leafMats = LEAF_COLS.map(leafMat);
const vineMat = new THREE.MeshBasicMaterial({ color: 0x4a5a2a });
const BELT = new THREE.TorusGeometry(0.19, 0.014, 4, 12).rotateX(Math.PI / 2).scale(1, 1, 0.82);

function paleSandTex() {
  if (paleSandTex._t) return paleSandTex._t;
  const c = document.createElement('canvas'); c.width = 256; c.height = 256;
  const g = c.getContext('2d'), img = g.createImageData(256, 256), d = img.data;
  const hsh = (x, y) => { const v = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return v - Math.floor(v); };
  for (let y = 0; y < 256; y++) for (let x = 0; x < 256; x++) {
    const n = 0.55 * hsh(x * 0.35, y * 0.35) + 0.30 * hsh(x * 0.9 + 3, y * 0.9) + 0.15 * hsh(x * 2.7, y * 2.3);
    const i = (y * 256 + x) * 4;
    d[i] = 228 + n * 16; d[i + 1] = 214 + n * 14; d[i + 2] = 174 + n * 12; d[i + 3] = 255;
  }
  g.putImageData(img, 0, 0);
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping; tex.colorSpace = THREE.NoColorSpace;
  tex.minFilter = THREE.LinearMipmapLinearFilter; tex.magFilter = THREE.LinearFilter;
  tex.generateMipmaps = true; tex.needsUpdate = true;
  return (paleSandTex._t = tex);
}

export function buildNaturists({ scene, ground, col, life, MS, E }) {
  const CO = E?.CO || window.__EAST?.CO; if (!CO || !life) return null;
  const f = CO.frame(NAT.s0), O = CO.at(NAT.s0, NAT.d0);
  const tx = f.ux, ty = f.uy, nx = f.nx, ny = f.ny, A = Math.atan2(ty, tx), R = rng(2009);
  const L = (u, v) => [O[0] + tx * u + nx * v, O[1] + ty * u + ny * v];
  const gz = (x, y) => ground.at(x, y);
  const root = new THREE.Group(); root.name = 'naturists';
  const K = new Kit({ col, ground, name: 'naturists-kit' });
  const tm = {}; const M = (c, o = {}) => tm[c + JSON.stringify(o)] ??= mat({ tint: c, ...o });
  const stripe = (c1, c2) => ctex(64, 16, (g, w, h) => { for (let i = 0; i < 8; i++) { g.fillStyle = i % 2 ? c2 : c1; g.fillRect(i * 8, 0, 8, h); } }, true);
  const towelTex = (c1, c2) => ctex(64, 64, (g, w, h) => { g.fillStyle = c1; g.fillRect(0, 0, w, h); g.fillStyle = c2; for (const y of [8, 14, 50, 56]) g.fillRect(0, y, w, 3); g.fillStyle = 'rgba(0,0,0,.08)'; for (let i = 0; i < 40; i++) g.fillRect(Math.random() * w, Math.random() * h, 3, 1); }, true);
  const towels = [['#d8403a', '#f2e8d0'], ['#2a6ab0', '#f2e8d0'], ['#e8b830', '#2a4a8a'], ['#3a9a5a', '#f2e8d0'], ['#c860a0', '#f2e8d0'], ['#f2f0e8', '#d84a3a']].map(([a, b]) => mat({ map: towelTex(a, b) }));
  const umbs = [['#d83a3a', '#f4f0e4'], ['#2a6ab8', '#f4f0e4'], ['#e8c030', '#f4f0e4']].map(([a, b]) => mat({ map: stripe(a, b) }));
  const wood = M(0x7a6a58), woodD = M(0x4a3a2c), bleach = M(0xb8aa94), stone = M(0x6a6862), metal = M(0x8a8e90), cooler = M(0xc83a2a), coolerW = M(0xe8e8e0), radioM = M(0x3a3a3c), canvasM = M(0xa8a070), tarpM = M(0x2a5aa0);
  const flameA = basic({ color: 0xf06a10 }), flameB = basic({ color: 0xffc830 }), coal = basic({ color: 0x701808 });

  const FIRE = L(0, 0), fz = gz(FIRE[0], FIRE[1]);
  for (let i = 0; i < 10; i++) { const a = i / 10 * 6.283, p = L(Math.cos(a) * 0.95, Math.sin(a) * 0.95); K.box(p[0], p[1], gz(p[0], p[1]) - 0.05, 0.32, 0.26, 0.26, stone, { a: a + A }); }
  for (const [a, l] of [[0.3, 1.1], [1.9, 1.0], [-0.9, 0.9]]) K.cyl(FIRE[0], FIRE[1], fz + 0.11 - l / 2, 0.08, l, woodD, { rz: Math.PI / 2, a: A + a, seg: 6 });
  K.cyl(FIRE[0], FIRE[1], fz + 0.02, 0.5, 0.05, coal, { seg: 8 });
  const flames = [];
  for (let i = 0; i < 4; i++) { const g = new THREE.ConeGeometry(0.2 - i * 0.025, 0.7 - i * 0.08, 5); g.translate(0, (0.7 - i * 0.08) / 2, 0); const m = new THREE.Mesh(g, i % 2 ? flameB : flameA); const a = i * 1.6; m.position.set(FIRE[0] + Math.cos(a) * 0.13, fz + 0.06, -(FIRE[1] + Math.sin(a) * 0.13)); m.frustumCulled = false; m.userData.ph = i * 1.3; flames.push(m); root.add(m); }
  for (const [u, v, a] of [[-2.6, 0.2, Math.PI / 2 + 0.2], [2.6, -0.4, Math.PI / 2 - 0.15], [0.3, -2.6, 0.1]]) { const p = L(u, v); K.cyl(p[0], p[1], gz(p[0], p[1]) + 0.2 - 1.3, 0.2, 2.6, bleach, { rz: Math.PI / 2, a: A + a, seg: 7 }); }
  const TW = [[-4.5, 3.0, 0.3], [-6.4, -1.8, -0.25], [4.8, 2.6, 0.55], [7.2, -2.5, 0.1], [-3.2, -5.2, 0.8], [1.6, 4.9, -0.4], [11, 1.8, 0.2], [-9.5, 3.4, 0.45]];
  TW.forEach(([u, v, a], i) => { const p = L(u, v); K.box(p[0], p[1], gz(p[0], p[1]) + 0.02, 0.95, 1.9, 0.04, towels[i % towels.length], { a: A + a + Math.PI / 2 }); });
  [[-5.4, 1.2, 0], [5.9, 0.6, 1], [-2.6, -6.2, 2]].forEach(([u, v, k]) => { const p = L(u, v), z = gz(p[0], p[1]);
    K.cyl(p[0], p[1], z, 0.035, 2.3, metal, { seg: 5, c: true });
    const g = new THREE.ConeGeometry(1.35, 0.55, 8, 1, true); g.translate(0, 2.3 + 0.27, 0); g.rotateZ(0.06 * (k - 1)); g.translate(p[0], z, -p[1]); K.geo(g, umbs[k]);
    const g2 = new THREE.CircleGeometry(1.35, 8); g2.rotateX(Math.PI / 2); g2.translate(p[0], z + 2.3 + 0.01, -p[1]); K.geo(g2, umbs[k]); });

  // volleyball net (m70: solid top/side tapes + a thicker mesh so it doesn't vanish edge-on)
  const NET = L(15, -1), nz0 = gz(NET[0], NET[1]), nw = 8.0;
  const tape = M(0xf4f0e6);
  for (const s of [-1, 1]) { const p = [NET[0] + nx * nw / 2 * s, NET[1] + ny * nw / 2 * s]; K.cyl(p[0], p[1], gz(p[0], p[1]) - 0.1, 0.06, 2.55, wood, { seg: 6, c: true }); K.cyl(p[0], p[1], gz(p[0], p[1]) + 2.42, 0.08, 0.08, tape, { seg: 6 }); }
  K.box(NET[0], NET[1], nz0 + 2.05, 0.06, nw + 0.1, 0.07, tape, { a: A });           // top tape (long axis inland)
  K.box(NET[0], NET[1], nz0 + 1.05, 0.05, nw + 0.1, 0.05, tape, { a: A });           // bottom tape
  for (const s of [-1, 1]) { const p = [NET[0] + nx * (nw / 2 - 0.04) * s, NET[1] + ny * (nw / 2 - 0.04) * s]; K.box(p[0], p[1], nz0 + 1.05, 0.04, 0.04, 1.05, tape, { a: A }); }
  const netTex = ctex(256, 96, (g, w, h) => {
    g.clearRect(0, 0, w, h);
    g.strokeStyle = 'rgba(240,236,224,0.95)'; g.lineWidth = 4;
    for (let x = 0; x <= w; x += 14) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, h); g.stroke(); }
    for (let y = 0; y <= h; y += 14) { g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke(); }
  }, false); netTex.generateMipmaps = false; netTex.minFilter = THREE.LinearFilter;
  const netM = new THREE.MeshBasicMaterial({ map: netTex, transparent: true, alphaTest: 0.2, side: THREE.DoubleSide, depthWrite: false });
  { const g = new THREE.PlaneGeometry(nw, 1.05); g.rotateY(A + Math.PI / 2); g.translate(NET[0], nz0 + 1.55, -NET[1]);
    const mesh = new THREE.Mesh(g, netM); mesh.name = 'nat-volley-net'; mesh.frustumCulled = false; mesh.renderOrder = 2; root.add(mesh); }

  { const p = L(-12, -3.5), z = gz(p[0], p[1]); for (const s of [-1, 1]) for (const t of [0, 1]) { const q = [p[0] + nx * 1.4 * s + tx * (t ? 1.2 : -1.2), p[1] + ny * 1.4 * s + ty * (t ? 1.2 : -1.2)]; K.cyl(q[0], q[1], gz(q[0], q[1]) - 0.05, 0.04, t ? 1.7 : 2.2, wood, { seg: 5, c: t === 0 }); }
    K.box(p[0], p[1], z + 1.85, 2.9, 2.8, 0.05, tarpM, { a: A + Math.PI / 2, rx: 0.0 }); K.box(p[0] - tx * 1.25, p[1] - ty * 1.25, z, 0.1, 2.9, 1.6, canvasM, { a: A + Math.PI / 2 }); }
  { const p = L(-7.5, 2.4); K.box(p[0], p[1], gz(p[0], p[1]), 0.8, 0.5, 0.45, cooler, { a: A + 0.3, c: true }); K.box(p[0], p[1], gz(p[0], p[1]) + 0.45, 0.82, 0.52, 0.08, coolerW, { a: A + 0.3 });
    const q = L(3.6, 6.0); K.box(q[0], q[1], gz(q[0], q[1]), 0.34, 0.2, 0.2, radioM, { a: A }); K.box(q[0], q[1], gz(q[0], q[1]) + 0.2, 0.1, 0.1, 0.3, metal, { a: A }); }
  // m70c: slatted lawn chairs, moved off the lying sunbather (was a green block on TW[0])
  { const green = M(0x2a6a3a), frame = M(0x1e4a28);
    const lawnChair = (u, v, a) => {
      const p = L(u, v), z = gz(p[0], p[1]), ang = A + a;
      const fx = Math.cos(ang), fy = Math.sin(ang), sx = -Math.sin(ang), sy = Math.cos(ang);
      for (const du of [-0.22, 0.22]) for (const dv of [-0.20, 0.20]) {
        K.cyl(p[0] + fx * du + sx * dv, p[1] + fy * du + sy * dv, z, 0.025, 0.34, frame, { seg: 5 });
      }
      for (let i = 0; i < 6; i++) {
        const t = (i - 2.5) * 0.078;
        K.box(p[0] + fx * t, p[1] + fy * t, z + 0.34, 0.54, 0.055, 0.03, green, { a: ang });
      }
      for (let i = 0; i < 6; i++) {
        const t = (i - 2.5) * 0.072;
        const bx = p[0] - fx * 0.28 + sx * t, by = p[1] - fy * 0.28 + sy * t;
        K.box(bx, by, z + 0.38, 0.05, 0.04, 0.62, green, { a: ang, rx: -0.28 });
      }
    };
    lawnChair(-1.6, 5.2, 0.4); lawnChair(3.2, 5.0, -0.25);
  }
  { const p = L(-18, 2), z = gz(p[0], p[1]), a0 = A + Math.PI / 2;
    for (const s of [-1, 1]) { const q = [p[0] + nx * 1.1 * s, p[1] + ny * 1.1 * s]; K.cyl(q[0], q[1], gz(q[0], q[1]) - 0.1, 0.07, 2.4, wood, { seg: 6, c: true }); }
    const st = signTex(512, 256, '#d8c690', [{ t: 'BARE BUM BEACH', size: 52, color: '#3a2a18', y: 66 }, { t: 'CLOTHING OPTIONAL', size: 38, color: '#a83a22', y: 132 }, { t: '(maple leaves mandatory · be nice · no phones)', size: 21, color: '#3a2a18', y: 186 }, { t: '~ the naturalists ~', size: 26, color: '#2a5a2a', y: 224 }], { border: '#5a3a1c', bw: 10, grime: 60 });
    const sm = mat({ map: st });
    K.box(p[0], p[1], z + 1.2, 2.9, 0.12, 1.15, wood, { a: A + Math.PI / 2 });
    for (const side of [1, -1]) { const g = new THREE.PlaneGeometry(2.7, 1.0); g.rotateY(a0 + (side > 0 ? 0 : Math.PI)); g.translate(p[0] + tx * 0.075 * side, z + 1.775, -(p[1] + ty * 0.075 * side)); K.geo(g, sm); } }
  for (const [u, v, a, l] of [[-24, -6, 0.5, 4.5], [24, -7, -0.3, 3.8], [31, 1, 0.9, 3.0]]) { const p = L(u, v); K.cyl(p[0], p[1], gz(p[0], p[1]) + 0.28 - l / 2, 0.28, l, bleach, { rz: Math.PI / 2, a: A + a, seg: 7, top: true }); }
  const kg = K.build(root); scene.add(root);
  if (MS) { FACTIONS.naturists ||= { name: 'Bare Bum Beach Naturists', turf: 'the West beach', color: '#e8a838' }; MS.S.rep.naturists ??= 0; }
  const SK = [0xf0ccb4, 0xe8a48c, 0xd8a888, 0xc08a68, 0x9a6a4a, 0x6a4430], HAIR = [0x2a1a10, 0x4a3020, 0x8a6a40, 0xc8a870, 0x9a9a98, 0x6a2a18, 0xe8e0d0];
  const leafG = { groin: mapleLeaf(0.22, 0.26), cup: mapleLeaf(0.16, 0.18), back: mapleLeaf(0.22, 0.24), accent: mapleLeaf(0.16, 0.19) };
  const cover = (g, top, k) => {
    const lm = leafMats[k % leafMats.length], lm2 = leafMats[(k + 2) % leafMats.length], lm3 = leafMats[(k + 1) % leafMats.length];
    boneProp(g, 'pelvis', leafG.groin, lm, [0, NAT_B.groinY, NAT_B.groinZ], [0.2, 0, 0]);
    boneProp(g, 'pelvis', leafG.accent, lm3, [-0.055, NAT_B.groinY - 0.01, NAT_B.groinZ - 0.01], [0.18, 0, 0.7]);
    boneProp(g, 'pelvis', leafG.accent, lm2, [0.055, NAT_B.groinY - 0.01, NAT_B.groinZ - 0.01], [0.18, 0, -0.7]);
    boneProp(g, 'pelvis', leafG.back, lm2, [0, NAT_B.groinY + 0.04, -NAT_B.groinZb], [-0.15, 0, 0]);
    boneProp(g, 'pelvis', leafG.accent, lm, [-0.05, NAT_B.groinY + 0.02, -NAT_B.groinZb + 0.01], [-0.12, 0, 0.55]);
    boneProp(g, 'pelvis', BELT, vineMat, [0, NAT_B.beltY, -0.03]);
    if (top) {
      for (const s of [-1, 1]) {
        const cupM = leafMats[(k + (s > 0 ? 1 : 3)) % leafMats.length];
        boneProp(g, 'spine_03', leafG.cup, cupM, [s * NAT_B.chestX, NAT_B.chestY, NAT_B.chestZ], [-0.15, 0, s * 0.25]);
        boneProp(g, 'spine_03', leafG.accent, lm3, [s * (NAT_B.chestX + 0.02), NAT_B.chestY - 0.03, NAT_B.chestZ - 0.01], [-0.1, 0, -s * 0.5]);
      }
    }
  };
  const feminize = (g, skin, hairc) => {
    const B = g.userData.rig?.bones; if (!B) return;
    const sc = (n, x, y, z) => { if (B[n]) { B[n].scale.x *= x; B[n].scale.y *= y; B[n].scale.z *= z; } };
    const applyFem = () => {
      sc('pelvis', 1.14, 1.0, 1.10); sc('Hips', 1.12, 1.0, 1.08);
      sc('spine_01', 0.90, 1.0, 0.88);
      sc('clavicle_l', 0.90, 1, 0.94); sc('clavicle_r', 0.90, 1, 0.94);
      sc('upperarm_l', 0.88, 0.95, 0.88); sc('upperarm_r', 0.88, 0.95, 0.88);
    };
    applyFem(); g.userData._fem = applyFem;   // m70d: the lying pose resets the skeleton each frame (skeleton.pose() also resets bone scale), so it re-applies this
    // modest breast volume: flattened ellipsoids, no nipple tip; leaves sit on top
    const br = new THREE.SphereGeometry(0.085, 8, 6); br.scale(1.05, 0.82, 0.72);
    const skinM = new THREE.MeshBasicMaterial({ color: skin ?? 0xe8a48c });
    for (const s of [-1, 1]) boneProp(g, 'spine_03', br, skinM, [s * 0.07, 1.30, 0.10], [0.15, 0, 0]);
    // shoulder-length hair (bob). Skip near-white colours — they read as a snowball.
    let hc = hairc ?? 0x4a3020;
    if (((hc >> 16) & 255) + ((hc >> 8) & 255) + (hc & 255) > 420) hc = 0x4a3020;
    const hairM = new THREE.MeshBasicMaterial({ color: hc });
    const bob = new THREE.SphereGeometry(0.105, 8, 6); bob.scale(1.02, 1.12, 1.18);
    boneProp(g, 'Head', bob, hairM, [0, 1.70, -0.05]);
  };
  const poseLie = (g) => {
    const r = g.userData.rig; if (!r || r._lied) return;
    const hold = new THREE.Group(); hold.name = 'lie-hold';
    r.model.parent.add(hold); hold.add(r.model);
    hold.rotation.x = -Math.PI / 2;
    // m70d: the rig model is built with rotation.y = PI/2 (npc.js), so its chest faced sideways after the hold and the sunbather lay on her side
    // (twisted torso, one arm/leg up, leaves floating). Zero it so the chest faces up; feet at +z, head at -z.
    r.model.rotation.y = 0;
    hold.position.set(0, 0.2, 0.95);   // origin was at the feet; centre the 1.7 m body on the 1.9 m towel with the back just above the cloth
    r._lied = true;
    g.userData.lie = true; g.userData.idle = true; g.userData.wander = false;
    // Reset to bind pose every frame (after the idle clip), then a relaxed supine pose. Offline probe of player.glb: bone-local X swings an arm
    // in the lying plane toward the feet, Z lifts/lowers it; -1.05 rad puts the hands beside the hips (0.5 m out, 0.13 up), legs straight and slightly apart.
    g.userData.poseFn = (rig) => {
      if (!rig._sk) { rig._sk = []; rig.model.traverse(o => { if (o.isSkinnedMesh && o.skeleton && !rig._sk.includes(o.skeleton)) rig._sk.push(o.skeleton); }); }
      for (const s of rig._sk) s.pose();
      g.userData._fem?.();   // m70d: put the woman's hip/chest/arm scaling back so the leaf covers sit on the body instead of floating off a slimmer hip
      const B = rig.bones; if (!B) return;
      const rot = (n, ax, ang) => { if (B[n]) { const q = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(...ax), ang); B[n].quaternion.premultiply(q); } };
      rot('upperarm_l', [1, 0, 0], -1.4); rot('upperarm_r', [1, 0, 0], -1.4);   // m70d2: -1.05 left the hands 0.5 m out (one read as sticking out); -1.4 rests them just off the hips
      rot('upperarm_l', [0, 0, 1], 0.3); rot('upperarm_r', [0, 0, 1], -0.3);
      rot('thigh_l', [0, 0, 1], 0.06); rot('thigh_r', [0, 0, -1], 0.06);
      rot('neck_01', [0, 1, 0], 0.15);
    };
  };
  const mk = (i, o, x, y, yaw, opt = {}) => {
    const female = !!o.female, lie = !!o.lie;
    const g = makePerson({ naked: true, skin: SK[i % SK.length], hairc: HAIR[(i * 3 + 1) % HAIR.length], hat: false, plain: true, backpack: false, ...o, idle: lie ? 'Idle_Loop' : o.idle, idleClip: lie ? 'Idle_Loop' : o.idleClip });
    if (female) feminize(g, o.skin ?? SK[i % SK.length], o.hairc ?? HAIR[(i * 3 + 1) % HAIR.length]);
    cover(g, !!(o.top || female), i);
    life.addNpc(g, x, y, { role: 'civ', yaw, ...opt, idle: true, wander: lie ? false : opt.wander });
    const u = g.userData; u.faction = 'naturists'; u.naturist = true; u.female = female; u.lie = lie;
    if (o.idleClip && !lie) u.idleClip = o.idleClip;
    if (lie) poseLie(g);
    return g;
  };
  const sit = 'Sitting_Idle_Loop', people = [];
  // sunbathers: one woman lying on a towel, one man sitting
  { const [u, v, a] = TW[0]; const p = L(u, v); people.push(mk(4, { female: true, top: true, lie: true }, p[0], p[1], A + a + Math.PI / 2, { idle: true }   /* m70d: yaw = the towel box's rotateY, so the body lies along the towel */)); }
  { const [u, v, a] = TW[1]; const p = L(u, v); people.push(mk(5, { idle: sit, idleClip: sit, top: false }, p[0], p[1], A + a + Math.PI / 2, { idle: true }   /* m70d: yaw = the towel box's rotateY, so the body lies along the towel */)); }
  // by the fire (one woman, one man)
  [[-2.7, 0.2, 2, true], [2.5, -0.5, 6, false]].forEach(([u, v, i, female]) => { const p = L(u, v), q = FIRE; people.push(mk(i, { idle: sit, idleClip: sit, top: female, female }, p[0], p[1], Math.atan2(q[1] - p[1], q[0] - p[0]), { idle: true })); });
  const VB = [[-2.4, -2.2, 3, false], [-3.2, 1.6, 1, true], [2.6, -1.6, 7, true], [3.4, 2.0, 8, false]];
  VB.forEach(([du, dv, i, female]) => { const p = L(15 + du * 1.6, -1 + dv), side = du < 0 ? 1 : -1; const ang = Math.atan2(ty * side, tx * side); people.push(mk(i, { top: female, female, idle: 'Idle_Loop', idleClip: 'Idle_Loop' }, p[0], p[1], ang, { wander: true, home: [p[0], p[1]], range: 2.2 })); });
  const ballG = new THREE.SphereGeometry(0.11, 7, 5), ball = new THREE.Mesh(ballG, basic({ color: 0xf2f0e6 })); ball.frustumCulled = false; root.add(ball);
  const bA = L(15 - 4.0, 0.5), bB = L(15 + 4.0, -0.5); let bt = 0;
  const BG = L(-15.5, 1.6);
  if (MS) {
    const J = L(-15, 1.0);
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
    { const gm = MS.markers[MS.markers.length - 1]?.userData?.npc; if (gm && gm.userData?.rig) { cover(gm, false, 5); gm.userData.naturist = true; gm.userData.faction = 'naturists'; gm.userData.female = false; people.push(gm); } }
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
const NAT_B = { groinY: 0.84, groinZ: 0.125, groinZb: 0.15, beltY: 0.99, chestX: 0.08, chestY: 1.31, chestZ: 0.15 };
