// Victoria School (Broadway & 11th St E, 2009 refs bw36-bw38): the lawn west of the 1910s tan-brick school with its brick-post
// marquee sign, flagpole (Canada), mural on the low annex wall, the bronze GIRL WITH HER DOG statue, and the round fieldstone
// stage on its brick-paver circle.
// SETPIECE: PETER FROST — an elderly Black man (grey short hair + beard, wool coat, flat cap, scarf) in a rocking chair on the
// stage, which he has ringed with sandbags and barbed wire (the stairs left open). Beside him: a huge ammo crate and stacks of
// canned beans. The statue is his decoy: the dead drift toward it and he drops anything that gets close to it or to him, with the
// odd dry one-liner. He never shoots the player and can't be hurt (he isn't in the NPC lists) — except on the Omerta's contract.
// Story / missions (Strangers & Freaks, no faction):
//   'peter_mg'  "A Real Gun" — his story, then: fetch the mounted MG from the Crazy Clown at the Exhibition (clown.js).
//               On delivery the MG is mounted (saved); he hands you FROST'S RIFLE; from then on he holds the Broadway block in
//               his field of view with the MG and fewer dead spawn around the school.
//   Omerta contract (marquee.js) — kill Peter instead: permanent. Chair + body stay; the rifle goes to the Omerta's church sniper.
import * as THREE from 'three';
import { V } from './world.js';
import { psxMaterial } from './psx.js';
import { sfx } from './dialogue.js';
import { buildFlagpoles } from './flags.js';
import { strangerMission } from './missions.js';

export const VS = { C: [256.5, 451.5], R: 3.4, H: 0.55, statue: [254.4, 463.6], sign: [249.2, 477.0], flag: [250.6, 487.5] };
const GAP = [Math.PI - 0.36, Math.PI + 0.36];   // stair opening faces west (Broadway)
const inGap = (a) => { a = ((a % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2); return a > GAP[0] && a < GAP[1]; };

function ctex(w, h, draw, rep = true) { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; if (rep) t.wrapS = t.wrapT = THREE.RepeatWrapping; return t; }
const LINES = ["Not today, sweetheart.", "Back of the line.", "She's had enough visitors.", "Mind the dog.", "That one was a Bombers fan. No loss.", "Easy now. Easy.", "Keep walking, friend.", "I taught Sunday school, you know. Mercy's for the living."];

export function buildVictoria({ scene, ground, col, life, missions: MS, player }) {
  const g = new THREE.Group(); g.name = 'victoria';
  const [cx, cy] = VS.C, gz = ground.at(cx, cy), top = gz + VS.H;
  // ---------- textures ----------
  const stoneT = ctex(256, 128, (x, w, h) => { x.fillStyle = '#5a5650'; x.fillRect(0, 0, w, h); for (let i = 0; i < 70; i++) { const r = 8 + Math.random() * 14, X = Math.random() * w, Y = Math.random() * h, v = 120 + Math.random() * 70 | 0;
    x.fillStyle = `rgb(${v},${v - 6},${v - 14})`; x.beginPath(); x.ellipse(X, Y, r * 1.4, r, Math.random(), 0, 7); x.fill(); x.strokeStyle = 'rgba(40,36,30,0.6)'; x.lineWidth = 2; x.stroke(); } });
  const paverT = ctex(128, 128, (x, w, h) => { x.fillStyle = '#6a3a2a'; x.fillRect(0, 0, w, h); for (let r = 0; r < 8; r++) for (let c = 0; c < 4; c++) { const v = 110 + Math.random() * 40 | 0; x.fillStyle = `rgb(${v + 40},${v - 30},${v - 50})`; x.fillRect(c * 32 + (r % 2) * 16 + 1, r * 16 + 1, 30, 14); } });
  const bronze = psxMaterial({ tint: 0x5c4a30 }), bronzeG = psxMaterial({ tint: 0x4a5a44 }), stoneM = psxMaterial({ map: stoneT }), paverM = psxMaterial({ map: paverT }), capM = psxMaterial({ tint: 0xa8a49a });
  const brick = ctex(128, 128, (x, w, h) => { x.fillStyle = '#8a8070'; x.fillRect(0, 0, w, h); for (let r = 0; r < 16; r++) for (let c = 0; c < 4; c++) { const v = 150 + Math.random() * 40 | 0; x.fillStyle = `rgb(${v + 30},${v},${v - 50})`; x.fillRect(c * 32 + (r % 2) * 16 + 1, r * 8 + 1, 30, 6); } });
  const brickM = psxMaterial({ map: brick }), sandM = psxMaterial({ map: ctex(64, 64, (x, w, h) => { x.fillStyle = '#a89470'; x.fillRect(0, 0, w, h); for (let i = 0; i < 300; i++) { x.fillStyle = `rgba(60,45,20,${Math.random() * 0.25})`; x.fillRect(Math.random() * w, Math.random() * h, 2, 1); } x.fillStyle = 'rgba(0,0,0,0.25)'; x.fillRect(0, h - 4, w, 4); }) });
  const wireM = psxMaterial({ tint: 0x8a8c8e }), wood = psxMaterial({ tint: 0x6a4a2c }), woodD = psxMaterial({ tint: 0x4a321e });
  const M = (geo, m, x, y, z, ry = 0) => { const o = new THREE.Mesh(geo, m); o.position.copy(V(x, y, z)); o.rotation.y = ry; g.add(o); return o; };

  // ---------- brick paver circle + curving path from the Broadway sidewalk ----------
  { const d = M(new THREE.CircleGeometry(5.6, 40).rotateX(-Math.PI / 2), paverM, cx, cy, gz + 0.03); d.geometry.attributes.uv.array.forEach((v, i, a) => a[i] = v * 5); }
  { const pts = [[247.2, 456.5], [249.5, 455.2], [251.2, 453.4]]; for (let i = 0; i < pts.length - 1; i++) { const [a, b] = [pts[i], pts[i + 1]], L = Math.hypot(b[0] - a[0], b[1] - a[1]) + 0.4, ang = Math.atan2(b[1] - a[1], b[0] - a[0]);
    const p = M(new THREE.PlaneGeometry(L, 1.8).rotateX(-Math.PI / 2), paverM, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, ground.at(a[0], a[1]) + 0.035, ang); } }
  // ---------- the round fieldstone stage, low stone wall, sandbags + barbed wire (stairs open to the west) ----------
  M(new THREE.CylinderGeometry(VS.R, VS.R + 0.1, VS.H + 0.3, 36), stoneM, cx, cy, gz + (VS.H - 0.3) / 2);
  M(new THREE.CylinderGeometry(VS.R - 0.02, VS.R - 0.02, 0.06, 36), capM, cx, cy, top + 0.0);
  const wallSegs = [], N = 36;
  for (let i = 0; i < N; i++) { const a0 = i / N * Math.PI * 2, a1 = (i + 1) / N * Math.PI * 2, am = (a0 + a1) / 2; if (inGap(am)) continue;
    const r = VS.R - 0.2, x = cx + Math.cos(am) * r, y = cy + Math.sin(am) * r, len = r * (a1 - a0) + 0.04;
    M(new THREE.BoxGeometry(len, 0.75, 0.38), stoneM, x, y, top + 0.37, am + Math.PI / 2);
    for (let k = 0; k < 2; k++) { const sb = M(new THREE.BoxGeometry(len * 0.98, 0.17, 0.42), sandM, x, y, top + 0.84 + k * 0.17, am + Math.PI / 2); sb.scale.y = 1; }
    wallSegs.push([[cx + Math.cos(a0) * (VS.R - 0.05), cy + Math.sin(a0) * (VS.R - 0.05)], [cx + Math.cos(a1) * (VS.R - 0.05), cy + Math.sin(a1) * (VS.R - 0.05)]]);
    // barbed wire: two strands on short pickets + a loose coil
    if (i % 3 === 0) M(new THREE.CylinderGeometry(0.02, 0.02, 0.6, 4), wireM, cx + Math.cos(am) * (VS.R - 0.05), cy + Math.sin(am) * (VS.R - 0.05), top + 1.3);
    for (const hz of [1.28, 1.5]) { const s = M(new THREE.CylinderGeometry(0.006, 0.006, len, 3).rotateZ(Math.PI / 2), wireM, cx + Math.cos(am) * (VS.R - 0.05), cy + Math.sin(am) * (VS.R - 0.05), top + hz, am + Math.PI / 2); }
    const coil = M(new THREE.TorusGeometry(0.2, 0.008, 3, 10), wireM, cx + Math.cos(am) * (VS.R + 0.1), cy + Math.sin(am) * (VS.R + 0.1), top + 0.95, am + Math.PI / 2); coil.rotation.x = 0.3; }
  for (const [a, b] of wallSegs) col.addSeg(a, b, { zTop: top + 1.55, kind: 'wall' });
  // stage top walkable; three fieldstone steps in the west opening
  col.addPlatform({ minx: cx - VS.R, miny: cy - VS.R, maxx: cx + VS.R, maxy: cy + VS.R, h: (x, y) => Math.hypot(x - cx, y - cy) < VS.R - 0.05 ? top : null });
  for (let k = 0; k < 3; k++) { const r = VS.R + 0.25 + (2 - k) * 0.36, sx = cx - r, hz = gz + (k + 1) * VS.H / 3.2;
    M(new THREE.BoxGeometry(0.4, hz - gz, 2.0), stoneM, sx, cy, gz + (hz - gz) / 2); const x0 = sx - 0.2, x1 = sx + 0.2;
    col.addPlatform({ minx: x0, miny: cy - 1.0, maxx: x1, maxy: cy + 1.0, h: () => hz }); }
  // ---------- the bronze girl with her dog (on a low granite plinth) ----------
  { const [sx, sy] = VS.statue, sz = ground.at(sx, sy), s = new THREE.Group(); s.position.copy(V(sx, sy, sz)); s.rotation.y = -0.4; g.add(s);
    const P = (geo, m, x, y, z, rx = 0, ry = 0, rz = 0) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.rotation.set(rx, ry, rz); s.add(o); return o; };
    P(new THREE.CylinderGeometry(0.75, 0.8, 0.22, 20), capM, 0, 0.11, 0);
    // girl (~1.15 m): dress, legs, torso, head with bob + bow, one arm out holding the leash, the other on the dog's back
    P(new THREE.CylinderGeometry(0.11, 0.26, 0.5, 10), bronze, 0, 0.72, 0); for (const z of [-0.07, 0.07]) P(new THREE.CylinderGeometry(0.035, 0.035, 0.46, 6), bronze, 0, 0.45, z);
    for (const z of [-0.07, 0.07]) P(new THREE.BoxGeometry(0.12, 0.05, 0.07), bronze, 0.03, 0.245, z);
    P(new THREE.CylinderGeometry(0.1, 0.12, 0.3, 10), bronze, 0, 1.08, 0); P(new THREE.SphereGeometry(0.105, 12, 10), bronze, 0, 1.33, 0); P(new THREE.SphereGeometry(0.115, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.55), bronzeG, -0.01, 1.35, 0);
    P(new THREE.BoxGeometry(0.05, 0.05, 0.14), bronzeG, -0.06, 1.43, 0); P(new THREE.CylinderGeometry(0.028, 0.025, 0.42, 6), bronze, 0.16, 1.0, 0.13, 0, 0, -1.0); P(new THREE.CylinderGeometry(0.028, 0.025, 0.4, 6), bronze, 0.12, 0.98, -0.15, 0.3, 0, -0.5);
    // dog (sitting, looking up at her): haunches, chest, head, ears, tail
    const d = new THREE.Group(); d.position.set(0.42, 0.22, -0.18); s.add(d); const D = (geo, x, y, z, rx = 0, ry = 0, rz = 0) => { const o = new THREE.Mesh(geo, bronzeG); o.position.set(x, y, z); o.rotation.set(rx, ry, rz); d.add(o); };
    D(new THREE.SphereGeometry(0.17, 10, 8), 0, 0.16, 0); D(new THREE.CylinderGeometry(0.1, 0.13, 0.34, 8), 0.06, 0.38, 0, 0, 0, -0.35); D(new THREE.SphereGeometry(0.1, 10, 8), 0.14, 0.6, 0); D(new THREE.BoxGeometry(0.12, 0.06, 0.07), 0.24, 0.58, 0);
    for (const z of [-0.06, 0.06]) { D(new THREE.BoxGeometry(0.03, 0.09, 0.05), 0.11, 0.68, z, z * 4); D(new THREE.CylinderGeometry(0.025, 0.025, 0.26, 5), 0.13, 0.15, z * 1.4); }
    D(new THREE.CylinderGeometry(0.02, 0.012, 0.22, 5), -0.17, 0.08, 0.06, 0, 0, 1.3);
    P(new THREE.CylinderGeometry(0.006, 0.006, 0.5, 3), bronzeG, 0.33, 0.85, -0.03, 0.6, 0, 0.9);   // leash
    col.addCircle(sx, sy, 0.8, { zTop: sz + 1.5, kind: 'statue' }); }
  // ---------- marquee sign on brick posts ('Victoria School') ----------
  { const [x, y] = VS.sign, z = ground.at(x, y), signT = ctex(256, 128, (c, w, h) => { c.fillStyle = '#121212'; c.fillRect(0, 0, w, h); c.fillStyle = '#e8e2d0'; c.font = 'bold 26px Questrial'; c.textAlign = 'center'; c.fillText('VICTORIA SCHOOL', w / 2, 30);
      c.font = '15px Questrial'; c.fillText('ÉCOLE VICTORIA', w / 2, 52); c.fillStyle = '#f4f0e0'; c.font = '17px Questrial'; c.fillText('SCHOOL CLOSED', w / 2, 82); c.fillText('UNTIL FURTHER NOTICE', w / 2, 104); }, false);
    for (const s of [-1.55, 1.55]) { M(new THREE.BoxGeometry(0.55, 1.7, 0.55), brickM, x, y + s, z + 0.85); M(new THREE.BoxGeometry(0.65, 0.08, 0.65), capM, x, y + s, z + 1.74); col.addBox(x, y + s, 0.55, 0.55, 0, { zTop: z + 1.78, kind: 'post' }); }
    M(new THREE.BoxGeometry(0.18, 1.25, 2.6), psxMaterial({ tint: 0x161616 }), x, y, z + 1.0); for (const s of [-1, 1]) { const f = M(new THREE.PlaneGeometry(2.5, 1.18), psxMaterial({ map: signT }), x + s * 0.1, y, z + 1.0, s * Math.PI / 2); } }
  // ---------- flagpole (Canada) + mural on the annex wall ----------
  g.add(buildFlagpoles(ground, [{ x: VS.flag[0], y: VS.flag[1], h: 9.5, flag: 'canada', yaw: -0.4 }], col));
  { const mt = ctex(512, 160, (c, w, h) => { const gr = c.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#6ab0d8'); gr.addColorStop(1, '#b8d8a0'); c.fillStyle = gr; c.fillRect(0, 0, w, h);
      c.fillStyle = '#4a8a3a'; c.beginPath(); c.moveTo(0, h); for (let x = 0; x <= w; x += 32) c.lineTo(x, h * 0.7 - Math.sin(x * 0.02) * 14); c.lineTo(w, h); c.fill(); c.fillStyle = '#f0d040'; c.beginPath(); c.arc(w * 0.85, 34, 22, 0, 7); c.fill();
      for (let i = 0; i < 9; i++) { const x = 30 + i * 52, y = h * 0.62; c.fillStyle = ['#d83a2a', '#2a6ad8', '#e8a020', '#8a3ab8', '#2aa868'][i % 5]; c.fillRect(x - 7, y - 10, 14, 24); c.fillStyle = '#7a4a2a'; c.beginPath(); c.arc(x, y - 18, 8, 0, 7); c.fill(); c.strokeStyle = '#3a2a1a'; c.lineWidth = 3; c.beginPath(); c.moveTo(x - 7, y - 4); c.lineTo(x - 18, y - 14); c.moveTo(x + 7, y - 4); c.lineTo(x + 18, y - 14); c.stroke(); }
      c.fillStyle = '#fff'; c.font = 'bold 22px Questrial'; c.fillText('VICTORIA SCHOOL · EST. 1888', 16, 28); c.fillStyle = 'rgba(255,255,255,0.15)'; for (let i = 0; i < 400; i++) c.fillRect(Math.random() * w, Math.random() * h, 2, 2); }, false);
    const mw = M(new THREE.PlaneGeometry(9.4, 2.6), psxMaterial({ map: mt }), 263.5, 473.6, ground.at(263.5, 473.6) + 1.35, -Math.PI / 2); }

  // ---------- Peter Frost ----------
  const skin = psxMaterial({ tint: 0x4a2e20 }), coat = psxMaterial({ tint: 0x3a3428 }), coatD = psxMaterial({ tint: 0x2a261e }), scarf = psxMaterial({ tint: 0x7a2420 }), cap = psxMaterial({ tint: 0x5a5244 }),
    trou = psxMaterial({ tint: 0x2a2a2e }), boot = psxMaterial({ tint: 0x1e1a16 }), grey = psxMaterial({ tint: 0xc8c6c0 }), gunWood = psxMaterial({ tint: 0x6a3e1c }), steel = psxMaterial({ tint: 0x2a2c2e });
  const peter = new THREE.Group(); const px = cx + 0.6, py = cy + 0.2; peter.position.copy(V(px, py, top)); peter.rotation.y = Math.PI; g.add(peter);   // faces west (toward Broadway and the statue)
  const chair = new THREE.Group(); peter.add(chair);   // rocks about the runners' contact point
  const C2 = (geo, m, x, y, z, rx = 0, ry = 0, rz = 0, par = chair) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.rotation.set(rx, ry, rz); par.add(o); return o; };
  for (const z of [-0.26, 0.26]) { C2(new THREE.TorusGeometry(1.1, 0.025, 4, 16, 0.95), woodD, 0, 1.12, z, 0, 0, -Math.PI / 2 - 0.475); C2(new THREE.BoxGeometry(0.035, 0.42, 0.035), wood, 0.22, 0.24, z); C2(new THREE.BoxGeometry(0.035, 1.05, 0.035), wood, -0.22, 0.55, z, 0, 0, 0.12);
    C2(new THREE.BoxGeometry(0.5, 0.03, 0.06), wood, 0.02, 0.66, z + Math.sign(z) * 0.02); }
  C2(new THREE.BoxGeometry(0.48, 0.04, 0.52), wood, 0, 0.45, 0); for (let k = 0; k < 5; k++) C2(new THREE.BoxGeometry(0.025, 0.6, 0.06), wood, -0.26, 0.8, -0.2 + k * 0.1, 0, 0, 0.12);
  C2(new THREE.BoxGeometry(0.03, 0.06, 0.56), wood, -0.3, 1.1, 0, 0, 0, 0.12);
  const body = new THREE.Group(); chair.add(body);
  const B = (geo, m, x, y, z, rx = 0, ry = 0, rz = 0) => C2(geo, m, x, y, z, rx, ry, rz, body);
  for (const z of [-0.11, 0.11]) { B(new THREE.BoxGeometry(0.44, 0.15, 0.15), trou, 0.14, 0.53, z); B(new THREE.BoxGeometry(0.14, 0.44, 0.14), trou, 0.36, 0.3, z); B(new THREE.BoxGeometry(0.26, 0.1, 0.13), boot, 0.42, 0.06, z); }
  B(new THREE.BoxGeometry(0.3, 0.56, 0.44), coat, -0.06, 0.8, 0, 0, 0, 0.1); B(new THREE.BoxGeometry(0.32, 0.22, 0.46), coatD, 0.0, 0.58, 0);   // wool coat, skirt over the lap
  for (const z of [-0.09, 0.09]) B(new THREE.BoxGeometry(0.02, 0.4, 0.03), coatD, 0.1, 0.82, z * 0.4);   // placket
  B(new THREE.TorusGeometry(0.11, 0.045, 6, 12), scarf, -0.02, 1.08, 0, Math.PI / 2, 0, 0); B(new THREE.BoxGeometry(0.05, 0.3, 0.09), scarf, 0.1, 0.92, 0.08, 0, 0, 0.15);
  const head = new THREE.Group(); head.position.set(-0.03, 1.24, 0); body.add(head);
  const Hd = (geo, m, x, y, z, rx = 0, ry = 0, rz = 0) => C2(geo, m, x, y, z, rx, ry, rz, head);
  Hd(new THREE.SphereGeometry(0.115, 14, 12), skin, 0, 0, 0); Hd(new THREE.BoxGeometry(0.06, 0.05, 0.05), skin, 0.11, -0.01, 0);   // head + nose
  Hd(new THREE.SphereGeometry(0.118, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.5), grey, -0.012, 0.012, 0);   // short grey/white hair
  Hd(new THREE.SphereGeometry(0.1, 12, 8, 0, Math.PI * 2, Math.PI * 0.5, Math.PI * 0.42), grey, 0.025, -0.02, 0);   // close-trimmed white beard
  Hd(new THREE.BoxGeometry(0.035, 0.012, 0.09), grey, 0.112, 0.02, 0);   // moustache
  for (const z of [-0.042, 0.042]) Hd(new THREE.BoxGeometry(0.012, 0.012, 0.022), psxMaterial({ tint: 0x0e0a08 }), 0.108, 0.035, z);
  Hd(new THREE.CylinderGeometry(0.125, 0.13, 0.06, 14), cap, -0.005, 0.085, 0); Hd(new THREE.BoxGeometry(0.1, 0.02, 0.2), cap, 0.1, 0.07, 0, 0, 0, -0.18);   // tweed flat cap + brim
  // arms + rifle (rest across the lap; raise to the shoulder to fire)
  const arms = new THREE.Group(); arms.position.set(-0.02, 1.02, 0); body.add(arms);
  for (const z of [-0.2, 0.2]) { C2(new THREE.BoxGeometry(0.3, 0.11, 0.11), coat, 0.1, -0.15, z, 0, 0, -0.9, arms); C2(new THREE.SphereGeometry(0.045, 8, 6), skin, 0.26, -0.33, z * 0.7, 0, 0, 0, arms); }
  const rifle = new THREE.Group(); rifle.position.set(0.22, -0.3, 0); arms.add(rifle);
  C2(new THREE.BoxGeometry(0.42, 0.07, 0.05), gunWood, -0.08, 0, 0, 0, 0, 0, rifle); C2(new THREE.CylinderGeometry(0.013, 0.013, 0.62, 6).rotateZ(Math.PI / 2), steel, 0.42, 0.03, 0, 0, 0, 0, rifle);
  C2(new THREE.CylinderGeometry(0.022, 0.022, 0.26, 8).rotateZ(Math.PI / 2), steel, 0.12, 0.085, 0, 0, 0, 0, rifle);   // scope
  const flash = new THREE.Mesh(new THREE.SphereGeometry(0.09, 6, 4), new THREE.MeshBasicMaterial({ color: 0xffd080 })); flash.position.set(0.76, 0.03, 0); flash.visible = false; rifle.add(flash);
  peter.traverse(o => { o.frustumCulled = false; });
  // ammo crate + canned beans + lantern
  { const ax = cx - 0.6, ay = cy + 1.6; const crateT = ctex(128, 64, (c, w, h) => { c.fillStyle = '#5a6a3a'; c.fillRect(0, 0, w, h); c.fillStyle = 'rgba(0,0,0,0.25)'; for (let x = 0; x < w; x += 16) c.fillRect(x, 0, 1, h); c.fillStyle = '#e8e0b0'; c.font = 'bold 15px Questrial'; c.fillText('CTG .30-06', 8, 24); c.font = '11px Questrial'; c.fillText('1000 RDS · LOT 47-B', 8, 44); }, false);
    M(new THREE.BoxGeometry(1.3, 0.62, 0.72), psxMaterial({ map: crateT }), ax, ay, top + 0.31, 0.2); M(new THREE.BoxGeometry(1.34, 0.06, 0.76), psxMaterial({ tint: 0x4a5a2e }), ax, ay, top + 0.64, 0.2);
    const beanT = ctex(64, 32, (c, w, h) => { c.fillStyle = '#c8302a'; c.fillRect(0, 0, w, h); c.fillStyle = '#f4e8c0'; c.fillRect(0, 9, w, 14); c.fillStyle = '#3a2a1a'; c.font = 'bold 11px Questrial'; c.fillText('BEANS', 14, 20); }, false);
    const bm = psxMaterial({ map: beanT }), cg = new THREE.CylinderGeometry(0.05, 0.05, 0.11, 10);
    for (const [bx, by, n] of [[cx - 1.6, cy - 1.1, 9], [cx - 1.1, cy - 1.7, 6], [cx + 1.4, cy + 1.2, 7]]) for (let k = 0; k < n; k++) { const lvl = k < 4 ? 0 : k < 7 ? 1 : 2, i = k - [0, 4, 7][lvl]; M(cg, bm, bx + (i % 2) * 0.11 + lvl * 0.05, by + Math.floor(i / 2) * 0.11 + lvl * 0.05, top + 0.055 + lvl * 0.11, k); }
    const lan = M(new THREE.CylinderGeometry(0.07, 0.08, 0.22, 8), psxMaterial({ tint: 0xf0c060 }), cx + 1.0, cy - 0.9, top + 0.11); }
  // the mounted MG (hidden until delivered): M2-style on a tripod at the west lip of the stage, Peter seated behind it
  const mg = new THREE.Group(); mg.position.copy(V(cx - 0.9, cy + 0.2, top)); mg.visible = false; g.add(mg);
  const mgYaw = new THREE.Group(); mgYaw.position.y = 0.95; mg.add(mgYaw);
  { const Mm = (geo, m, x, y, z, rx = 0, ry = 0, rz = 0, par = mg) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.rotation.set(rx, ry, rz); par.add(o); return o; };
    for (const a of [0, 2.1, 4.2]) Mm(new THREE.CylinderGeometry(0.025, 0.025, 1.15, 5), steel, Math.cos(a) * 0.3, 0.45, Math.sin(a) * 0.3, Math.sin(a) * 0.5, 0, -Math.cos(a) * 0.5);
    Mm(new THREE.BoxGeometry(0.5, 0.18, 0.16), steel, -0.05, 0, 0, 0, 0, 0, mgYaw); Mm(new THREE.CylinderGeometry(0.03, 0.03, 1.15, 8).rotateZ(Math.PI / 2), steel, 0.75, 0.03, 0, 0, 0, 0, mgYaw);
    Mm(new THREE.CylinderGeometry(0.05, 0.05, 0.6, 8).rotateZ(Math.PI / 2), steel, 0.45, 0.03, 0, 0, 0, 0, mgYaw); Mm(new THREE.BoxGeometry(0.22, 0.16, 0.14), psxMaterial({ tint: 0x4a5a2e }), -0.05, -0.05, 0.16, 0, 0, 0, mgYaw);
    for (const z of [-0.06, 0.06]) Mm(new THREE.BoxGeometry(0.04, 0.14, 0.03), steel, -0.36, 0, z, 0, 0, 0, mgYaw); }
  const mgFlash = new THREE.Mesh(new THREE.SphereGeometry(0.14, 6, 4), new THREE.MeshBasicMaterial({ color: 0xffe0a0 })); mgFlash.position.set(1.36, 0.03, 0); mgFlash.visible = false; mgYaw.add(mgFlash);
  mg.traverse(o => o.frustumCulled = false);
  // tracers (pooled)
  const tracers = []; for (let i = 0; i < 6; i++) { const t = new THREE.Mesh(new THREE.BoxGeometry(1, 0.03, 0.03), new THREE.MeshBasicMaterial({ color: 0xffd890 })); t.visible = false; g.add(t); tracers.push({ m: t, life: 0 }); }
  const tracer = (a, b) => { const t = tracers.find(t => t.life <= 0) || tracers[0]; const d = b.clone().sub(a), L = d.length(); t.m.position.copy(a).addScaledVector(d, 0.5); t.m.scale.x = L; t.m.lookAt(b); t.m.rotateY(Math.PI / 2); t.m.visible = true; t.life = 0.06; };

  scene.add(g);
  const S = MS?.S || {}; const state = () => S.peter || (S.done?.peter_mg ? 'helped' : 'alive');
  const API = { group: g, peter, state, mgOn: () => state() === 'helped' && S.done?.peter_mg, statue: VS.statue, C: VS.C };
  if (S.peter === 'dead') killVisual();
  function killVisual() { body.rotation.set(0.15, 0, -1.25); body.position.set(0.25, -0.38, 0.12); rifle.visible = false; chair.rotation.z = 0.08; API.dead = true; }
  // Peter as a contract target (Omerta branch only): a static essential "zombie" entry the player's shots can hit
  API.makeTarget = () => { if (state() !== 'alive') return null; peter.userData = { x: px, y: py, essential: true, static: true, dead: false, bossHp: 3, bossName: 'PETER FROST', peter: true, onKill: () => { S.peter = 'dead'; MS?.save?.(); killVisual(); } }; peter.traverse(o => { if (o.isMesh) o.userData.zombie = peter; }); return peter; };
  API.dropTarget = () => { peter.traverse(o => { if (o.isMesh) delete o.userData.zombie; }); };
  // life hooks: fewer spawns in his field of fire once the MG is mounted
  if (life) { const prev = life.spawnBlock; life.spawnBlock = (x, y) => (prev?.(x, y)) || (API.mgOn() && Math.hypot(x - cx, y - cy) < 75 && Math.random() < 0.75); }
  let t = 0, cd = 1.5, aimT = 0, target = null, burst = 0, lineT = 6, rockA = 0, hostileT = 0;
  API.update = (dt) => {
    t += dt; for (const tr of tracers) if (tr.life > 0 && (tr.life -= dt) <= 0) tr.m.visible = false; flash.visible = false; mgFlash.visible = false;
    const st = state(); mg.visible = st === 'helped' && !!S.done?.peter_mg;
    if (API.dead || st === 'dead') return;
    const P = player.p, dP = Math.hypot(P.x - px, P.y - py), mgOn = mg.visible;
    // rocking (stops while aiming); seated behind the MG once it's mounted
    const aiming = target && !target.userData.dead; rockA += dt * (aiming ? 0 : 1.25); chair.rotation.z = aiming ? chair.rotation.z * 0.9 : Math.sin(rockA) * 0.11;
    head.rotation.y = aiming ? 0 : Math.sin(t * 0.4) * 0.35;
    if (!life) return;
    // the statue is his decoy: idle dead within 50 m drift toward it
    for (const z of life.zombies) { const u = z.userData; if (u.dead) continue; const dx = VS.statue[0] - u.x, dy = VS.statue[1] - u.y, d = Math.hypot(dx, dy);
      if (d < 50 && d > 2.5 && Math.hypot(P.x - u.x, P.y - u.y) > (u.aggro || 13)) { if (u.wt > 1.2 || Math.random() < dt * 0.5) { const j = (Math.random() - 0.5) * 0.9, a = Math.atan2(dy, dx) + j; u.wx = Math.cos(a); u.wy = Math.sin(a); u.wt = 1.0; } } }
    // pick a target: rifle — anything within 16 m of the statue or 14 m of him; MG — anything in his field of view (west ±75°, 55 m)
    if (!target || target.userData.dead || (cd -= dt) < -3) {
      let best = null, bd = 1e9; for (const z of life.zombies) { const u = z.userData; if (u.dead || u.essential) continue; const dS = Math.hypot(u.x - VS.statue[0], u.y - VS.statue[1]), dM = Math.hypot(u.x - px, u.y - py);
        let ok; if (mgOn) { const a = Math.atan2(u.y - py, u.x - px), da = Math.abs(Math.atan2(Math.sin(a - Math.PI), Math.cos(a - Math.PI))); ok = dM < 55 && da < 1.3; } else ok = dS < 16 || dM < 14;
        if (ok && dM < bd) { bd = dM; best = z; } }
      if (best !== target) { target = best; aimT = 0; }
    }
    cd -= dt; const src = mgOn ? mgYaw.localToWorld(new THREE.Vector3(1.36, 0.03, 0)) : rifle.localToWorld(new THREE.Vector3(0.76, 0.03, 0));
    if (target && !target.userData.dead) { const u = target.userData, ang = Math.atan2(u.y - py, u.x - px);
      if (mgOn) { mgYaw.rotation.y = -(ang - Math.PI) * 1 + 0; mgYaw.rotation.y = Math.atan2(-(u.y - (cy + 0.2)), u.x - (cx - 0.9)); }
      arms.rotation.z = mgOn ? 0.2 : Math.min(1.0, (aimT += dt) * 3) * 0.95; body.rotation.y = mgOn ? 0 : THREE.MathUtils.clamp(-(ang - Math.PI), -0.9, 0.9);
      if (cd <= 0 && (mgOn || aimT > 0.45)) {
        const hit = V(u.x, u.y, ground.at(u.x, u.y) + 1.2);
        if (mgOn) { cd = burst++ % 7 === 6 ? 0.7 : 0.1; mgFlash.visible = true; sfx('shot', 0.55); tracer(src, hit); if (Math.random() < 0.38) { life.killZombie(target, 'peter', { x: px, y: py }, 1.6); target = null; } }
        else { cd = 1.7 + Math.random() * 0.5; flash.visible = true; sfx('shot', Math.max(0.25, 1 - dP / 60)); life.killZombie(target, 'peter', { x: px, y: py }, 1.3); target = null;
          if ((lineT -= 1) <= 0 && dP < 30) { lineT = 3 + Math.random() * 4; MS?.pop(`Peter Frost: “${LINES[Math.floor(Math.random() * LINES.length)]}”`, '#e8e8e8'); } }
      }
    } else { arms.rotation.z *= 0.92; body.rotation.y *= 0.92; }
    // contract active: he defends himself (the only time he ever fires at the player)
    if (API.hostile && dP < 32) { hostileT -= dt; body.rotation.y = THREE.MathUtils.clamp(-(Math.atan2(P.y - py, P.x - px) - Math.PI), -1.2, 1.2); arms.rotation.z = 0.95; if (hostileT <= 0) { hostileT = 1.6; flash.visible = true; sfx('shot', 1); if (Math.random() < 0.45) life.hurt(16, 'Peter Frost'); } }
  };
  // ---------- mission: "A Real Gun" (Strangers & Freaks) ----------
  const def = strangerMission({
    id: 'peter_mg', giver: 'Peter Frost', title: 'Peter Frost — A Real Gun', start: [cx - 2.3, cy + 0.6], startZ: top, npcObj: peter, markerScale: 0.42, par: 900, timeLimit: 1500, failScore: -99999,
    hidden: () => state() !== 'alive',
    briefing: [
      ['peter', "Easy, champ. Stairs are open — I only keep the wire up for the ones who can't read."],
      ['peter', "Name's Peter Frost. I went to this school. Nineteen-forty-something. Grade two, Mrs. Halvorsen's room, right up there."],
      ['peter', "That girl and her dog were my favourite thing in the whole world. I'd sit on the grass at recess and draw her. Every day."],
      ['peter', "Thought I'd grow up and make statues like that. Bronze. Something that outlasts you. Something kids sit next to."],
      ['peter', "Then the dead came, and there's no foundry and no kids and no more 'someday'. So I sit here and I keep her standing. That's the job now."],
      ['peter', "...But this old rifle's slow, and they're getting bolder. There's a mounted machine gun out at the Exhibition grounds."],
      ['peter', "A clown's got it. I mean a real clown — paint, nose, the works — gone all the way round the bend. Holds the fairground like a little king."],
      ['peter', "Bring me that gun. You'll want a truck and a trailer — it's heavy, and he won't let it go quiet."],
      ['player', "A clown. With a machine gun."],
      ['peter', "World's gone funny, champ. Go on. I'll be here. I'm always here."],
    ],
    debrief: [
      ['peter', "Well, look at that. Look at that."],
      ['peter', "Thanks for the early Christmas present, champ. You've given an old man his dying wish."],
      ['peter', "Here. Take my rifle. She's been good to me — best shot in this city, if you treat her right. Work the bolt slow."],
      ['peter', "Go on now. I'll watch the street. Her and me, we'll be fine."],
    ],
    onComplete(M) { S.peter = 'helped'; M.give("Frost's Rifle"); M.pop("FROST'S RIFLE — the best rifle in the city (right-click to scope)", '#e8e8e8'); },
    objectives: (window.__CLOWN_OBJECTIVES || (() => []))(),
    // deferred to the Exhibition update (user re-scope 07:56): Peter tells his story, the MG job shows COMING SOON
    comingSoon: window.__CLOWN_OBJECTIVES ? null : "COMING SOON — Peter's machine-gun job arrives with the Exhibition update",
  });
  API.def = def;
  return API;
}
