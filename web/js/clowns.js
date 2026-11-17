// KILLER CLOWNS in the wild (slice step 2). Half-infected and still fighting the virus: twitchy, laughing and screaming, faint veins and
// tinted eyes under the greasepaint. They carry guns, feed on corpses (crouch + tear), and lunge-bite anyone who gets close. Small packs
// (2–4) roam outside Lane Watch turf (never spawn inside it, and turn back at its edge). Hostile to every human (FACTION_WAR.clowns).
// Varied costumes: classic polka-dot, hobo, harlequin, ringmaster-ish, rodeo, and a "Pagliacci" whiteface; ruffs, wigs, noses, big shoes.
import * as THREE from 'three';
import { V } from './world.js';
import { makePerson, inLWTurf } from './life.js';
import { boneProp } from './npc.js';
import { sfx } from './dialogue.js';
import { bus } from './mix.js';

const mm = {}; const mat = (c) => mm[c] ??= new THREE.MeshBasicMaterial({ color: c });
const SUITS = [
  { name: 'polka', coat: 0xd8282a, pants: 0xe8c020, wig: 0xe86a10, ruff: 0xf4f0e8, dots: 0xffffff },
  { name: 'hobo', coat: 0x5a4a3a, pants: 0x3a3a44, wig: 0x2a2a2a, ruff: 0x8a7a60, patch: 0xa04a30 },
  { name: 'harlequin', coat: 0x2a2a2a, pants: 0x2a2a2a, wig: 0xd8d8d8, ruff: 0xffffff, diamonds: [0xd8282a, 0x1a1a1a] },
  { name: 'ringmaster', coat: 0x8a1020, pants: 0xe8e4d8, wig: 0x6a1a8a, ruff: 0xe8c040, hat: 'tophat' },
  { name: 'rodeo', coat: 0x2a5aa8, pants: 0xc0302a, wig: 0x2aa84a, ruff: 0xe8e020, hat: 'cowboy' },
  { name: 'pagliacci', coat: 0xf0ece4, pants: 0xf0ece4, wig: 0x0a0a0a, ruff: 0xf0ece4, pompom: 0x0a0a0a },
];
const LAUGH = ['hee hee HEE HEE', 'HA. HA. HAAA—', 'it ITCHES it ITCHES', 'make it STOP', 'smile for me!', '...so hungry...', 'honk honk, little meat', "don't look at my EYES", 'I can still... I can still...', 'AAAAAAAH'];

export function makeClown(i = Math.floor(Math.random() * SUITS.length)) {
  const S = SUITS[i % SUITS.length];
  const g = makePerson({ coat: S.coat, pants: S.pants, skin: 0xf2eee8, hairc: S.wig, hat: false, backpack: false, gun: true }); if (!g.userData.rig) return g;
  const B = (bone, geo, c, p, r) => boneProp(g, bone, geo, mat(c), p, r);
  // greasepaint: red nose, wide red mouth, blue/black eye diamonds, faint veins, tinted (infected) eyes
  B('Head', new THREE.SphereGeometry(0.03, 8, 6), 0xd81818, [0, 1.65, 0.125]);
  B('Head', new THREE.BoxGeometry(0.09, 0.022, 0.01), 0xb81010, [0, 1.612, 0.118]); for (const s of [-1, 1]) B('Head', new THREE.BoxGeometry(0.025, 0.04, 0.01), 0xb81010, [s * 0.05, 1.625, 0.115], [0, 0, s * 0.6]);
  for (const s of [-1, 1]) { B('Head', new THREE.BoxGeometry(0.03, 0.06, 0.008), S.name === 'pagliacci' ? 0x0a0a0a : 0x2a4ab8, [s * 0.036, 1.678, 0.119], [0, 0, Math.PI / 4]);
    B('Head', new THREE.BoxGeometry(0.014, 0.01, 0.006), [0xe8d020, 0xd84018, 0x9ad830][i % 3], [s * 0.036, 1.678, 0.124]); }   // tinted eyes
  for (let k = 0; k < 5; k++) B('Head', new THREE.BoxGeometry(0.004, 0.05, 0.004), 0x6a2a6a, [(Math.random() - 0.5) * 0.14, 1.6 + Math.random() * 0.08, 0.1], [0, 0, (Math.random() - 0.5) * 1.2]);   // faint veins
  for (let k = 0; k < 3; k++) B('neck_01', new THREE.BoxGeometry(0.004, 0.06, 0.004), 0x5a2a5a, [(Math.random() - 0.5) * 0.08, 1.52, 0.06], [0, 0, (Math.random() - 0.5)]);
  // wig: side puffs + top tuft (bald top for hobo)
  for (const s of [-1, 1]) B('Head', new THREE.SphereGeometry(0.085, 8, 6), S.wig, [s * 0.11, 1.7, -0.02]);
  if (S.name !== 'hobo') B('Head', new THREE.SphereGeometry(0.09, 8, 6), S.wig, [0, 1.79, -0.03]);
  // ruff collar
  for (let k = 0; k < 10; k++) { const a = k / 10 * Math.PI * 2; B('neck_01', new THREE.ConeGeometry(0.05, 0.08, 4), S.ruff, [Math.cos(a) * 0.1, 1.5, Math.sin(a) * 0.1], [Math.PI / 2, 0, -a + Math.PI / 2]); }
  // suit details
  if (S.dots) for (let k = 0; k < 9; k++) B('spine_02', new THREE.CircleGeometry(0.025, 8), S.dots, [(Math.random() - 0.5) * 0.24, 1.0 + Math.random() * 0.4, 0.16]);
  if (S.diamonds) for (let k = 0; k < 6; k++) B('spine_02', new THREE.BoxGeometry(0.08, 0.08, 0.01), S.diamonds[k % 2], [(k % 3 - 1) * 0.09, 1.05 + Math.floor(k / 3) * 0.16, 0.16], [0, 0, Math.PI / 4]);
  if (S.patch) B('spine_02', new THREE.BoxGeometry(0.09, 0.09, 0.01), S.patch, [0.06, 1.1, 0.16]);
  if (S.pompom) for (let k = 0; k < 3; k++) B('spine_02', new THREE.SphereGeometry(0.03, 6, 4), S.pompom, [0, 1.0 + k * 0.15, 0.17]);
  if (S.hat === 'tophat') { B('Head', new THREE.CylinderGeometry(0.08, 0.08, 0.16, 10), 0x1a1a1a, [0.05, 1.86, 0], [0, 0, 0.3]); B('Head', new THREE.CylinderGeometry(0.13, 0.13, 0.01, 12), 0x1a1a1a, [0.03, 1.79, 0], [0, 0, 0.3]); }
  if (S.hat === 'cowboy') { B('Head', new THREE.CylinderGeometry(0.08, 0.1, 0.1, 10), 0x7a5a3a, [0, 1.84, 0]); B('Head', new THREE.CylinderGeometry(0.2, 0.2, 0.012, 14), 0x7a5a3a, [0, 1.79, 0]); }
  if (S.name === 'polka' || S.name === 'pagliacci') B('Head', new THREE.ConeGeometry(0.06, 0.18, 8), S.name === 'polka' ? 0x2a6ae8 : 0xf0ece4, [0.04, 1.88, -0.02], [0, 0, 0.2]);
  // M3 costume pass: whiteface mask + painted smile arc, bow tie, big pom buttons, puffy sleeves and pantaloons, wrist/ankle frills
  B('Head', new THREE.SphereGeometry(0.1, 10, 8).scale(0.95, 1.05, 0.5), S.name === 'hobo' ? 0xd8c8b0 : 0xf6f4f0, [0, 1.655, 0.07]);
  B('Head', new THREE.TorusGeometry(0.045, 0.009, 4, 10, Math.PI), 0xc81010, [0, 1.62, 0.118], [0, 0, Math.PI]);   // the grin
  for (const s of [-1, 1]) B('neck_01', new THREE.ConeGeometry(0.045, 0.09, 4).rotateZ(s * Math.PI / 2), S.ruff === 0xf4f0e8 ? 0x2a6ae8 : S.ruff, [s * 0.045, 1.46, 0.12]);
  B('neck_01', new THREE.SphereGeometry(0.022, 6, 4), 0x1a1a1a, [0, 1.46, 0.125]);
  for (let k = 0; k < 3; k++) B('spine_02', new THREE.SphereGeometry(0.034, 8, 6), [0xe8e020, 0x2a6ae8, 0xd81818][(k + i) % 3], [0, 1.02 + k * 0.13, 0.165]);
  for (const [bn, x] of [['upperarm_l', 0.3], ['upperarm_r', -0.3]]) B(bn, new THREE.SphereGeometry(0.1, 8, 6).scale(1.5, 0.95, 0.95), S.coat, [x, 1.4, 0]);
  for (const [bn, x] of [['thigh_l', 0.11], ['thigh_r', -0.11]]) B(bn, new THREE.SphereGeometry(0.13, 8, 6).scale(1, 1.6, 1), S.pants, [x, 0.72, 0]);
  for (const [bn, x] of [['lowerarm_l', 0.66], ['lowerarm_r', -0.66]]) for (let k = 0; k < 6; k++) { const a = k / 6 * Math.PI * 2; B(bn, new THREE.ConeGeometry(0.03, 0.06, 4), S.ruff, [x, 1.42 + Math.cos(a) * 0.05, Math.sin(a) * 0.05], [0, 0, x > 0 ? -Math.PI / 2 : Math.PI / 2]); }
  for (const [bn, x] of [['calf_l', 0.1], ['calf_r', -0.1]]) for (let k = 0; k < 6; k++) { const a = k / 6 * Math.PI * 2; B(bn, new THREE.ConeGeometry(0.03, 0.06, 4), S.ruff, [x + Math.cos(a) * 0.065, 0.16, Math.sin(a) * 0.065], [Math.PI, 0, 0]); }
  if (S.name === 'hobo') for (const s of [-1, 1]) B('spine_02', new THREE.BoxGeometry(0.03, 0.42, 0.01), 0x8a2a22, [s * 0.09, 1.15, 0.165]);   // suspenders
  // big shoes + gloves
  for (const [bn, s] of [['foot_l', 1], ['foot_r', -1]]) if (g.userData.rig.bones[bn]) { const c = [0xd81818, 0x1a1a1a, 0xe8e020][i % 3]; B(bn, new THREE.BoxGeometry(0.14, 0.09, 0.42), c, [s * 0.1, 0.05, 0.13]); B(bn, new THREE.SphereGeometry(0.08, 8, 6).scale(1, 0.7, 1), c, [s * 0.1, 0.07, 0.33]); }
  for (const s of ['hand_l', 'hand_r']) { B(s, new THREE.SphereGeometry(0.065, 8, 6), 0xf4f4f0, [s === 'hand_l' ? 0.76 : -0.76, 1.42, 0.0]); B(s, new THREE.CylinderGeometry(0.06, 0.07, 0.07, 8).rotateZ(Math.PI / 2), 0xf4f4f0, [s === 'hand_l' ? 0.69 : -0.69, 1.42, 0.0]); }
  g.userData.clown = true; g.userData.suit = S.name; return g;
}

let AC; function laughSfx(vol = 0.5, scream = false) { try { AC ||= new (window.AudioContext || window.webkitAudioContext)(); const t = AC.currentTime, o = AC.createOscillator(), gn = AC.createGain(), f = AC.createBiquadFilter();
  o.type = scream ? 'sawtooth' : 'square'; f.type = 'bandpass'; f.frequency.value = scream ? 1400 : 900; f.Q.value = 3; o.connect(f); f.connect(gn); gn.connect(bus(AC, 'sfx'));
  const n = scream ? 1 : 5; for (let k = 0; k < n; k++) { const tk = t + k * 0.17, base = scream ? 700 : 420 + Math.random() * 120; o.frequency.setValueAtTime(base * 1.4, tk); o.frequency.exponentialRampToValueAtTime(base * (scream ? 0.6 : 0.8), tk + (scream ? 0.9 : 0.14));
    gn.gain.setValueAtTime(0.0001, tk); gn.gain.exponentialRampToValueAtTime(0.06 * vol, tk + 0.02); gn.gain.exponentialRampToValueAtTime(0.0001, tk + (scream ? 0.95 : 0.13)); }
  o.start(t); o.stop(t + n * 0.17 + 1); } catch {} }

export function buildClowns({ life, player, ground, MS }) {
  const packs = []; let spawnT = 8, t = 0;
  const free = (x, y) => !inLWTurf(x, y) && !window.__CLUB;
  function spawnPack() {
    const P = player.p, pts = life.roadPts; if (!pts?.length) return;
    for (let tries = 0; tries < 30; tries++) { const [x, y] = pts[Math.floor(Math.random() * pts.length)], d = Math.hypot(x - P.x, y - P.y); if (d < 55 || d > 110 || !free(x, y) || !life.inPlay(x, y)) continue;
      const route = [[x, y]]; let cx = x, cy = y; for (let k = 0; k < 4; k++) { let ok = false; for (let j = 0; j < 12 && !ok; j++) { const a = Math.random() * 6.28, r = 18 + Math.random() * 25, nx = cx + Math.cos(a) * r, ny = cy + Math.sin(a) * r; if (free(nx, ny) && life.inPlay(nx, ny)) { route.push([nx, ny]); cx = nx; cy = ny; ok = true; } } }
      const n = 2 + Math.floor(Math.random() * 3), members = [];
      for (let k = 0; k < n; k++) { const g = makeClown(); const m = life.addNpc(g, x + (k % 2) * 1.4, y + Math.floor(k / 2) * 1.3, { role: 'patrol', path: route });
        Object.assign(m.userData, { faction: 'clowns', hp: 3, clown: true, twitch: Math.random() * 6, barkT: 2 + Math.random() * 6, lungeT: 0, feedT: 0 }); members.push(m); }
      packs.push({ members }); return; } }
  const api = { packs, update(dt) { t += dt; if (window.__TITLE) return; const P = player.p;
    if ((spawnT -= dt) <= 0) { spawnT = 25 + Math.random() * 20; const alive = packs.filter(p => p.members.some(m => !m.userData.dead)).length; if (alive < 2) spawnPack(); }
    for (let i = packs.length - 1; i >= 0; i--) { const pk = packs[i]; let any = false;
      for (const m of pk.members) { const u = m.userData; if (u.dead) continue; any = true; const dp = Math.hypot(P.x - u.x, P.y - u.y);
        if (dp > 220) { u.dead = true; life.scene.remove(m); continue; }   // despawn far away
        // twitch: sharp head jerks and shoulder spasms on an irregular rhythm
        u.twitch += dt * (3 + Math.random() * 6); const j = Math.sin(u.twitch * 3.7) * Math.sin(u.twitch * 1.3); m.rotation.z = j > 0.85 ? (Math.random() - 0.5) * 0.25 : m.rotation.z * 0.7; if (u.head) u.head.rotation.x = j > 0.9 ? (Math.random() - 0.5) * 0.8 : 0;
        // never into Lane Watch turf: turn the patrol around at the edge
        if (inLWTurf(u.x, u.y) && u.path) { u.dir *= -1; u.pi = Math.max(0, Math.min(u.path.length - 1, u.pi + u.dir)); }
        // barks: laughing / screaming when the player is near
        if ((u.barkT -= dt) <= 0 && dp < 30) { u.barkT = 4 + Math.random() * 7; const L = LAUGH[Math.floor(Math.random() * LAUGH.length)]; laughSfx(Math.max(0.15, 1 - dp / 30), L.startsWith('AAA') || L.includes('STOP')); if (dp < 18) MS?.pop?.(`CLOWN: "${L}"`, '#d83a3a'); }
        // lunge-bite: inside 3 m they drop the gun and leap at you
        if (dp < 3.2 && !player.driving && !window.__TITLE) { u.lungeT -= dt; if (u.lungeT <= 0) { u.lungeT = 1.6; const k = Math.min(1, 1.6 / Math.max(0.5, dp)) * (u.crawl ? 0.3 : 1); u.x += (P.x - u.x) * k * 0.7; u.y += (P.y - u.y) * k * 0.7; if (dp < 1.8) { life.hurt(12, 'Bitten by a killer clown', u.crawl ? 'leg' : null); laughSfx(0.8, true); } } }
        // feeding: no target and a fresh corpse within 14 m → go crouch on it and tear (heals them a little)
        else if (dp > 25) { const corpse = life.npcs.find(c => c !== m && c.userData.dead && !c.userData.eaten && Math.hypot(c.userData.x - u.x, c.userData.y - u.y) < 14) || life.zombies.find(z => z.userData.dead && Math.hypot(z.userData.x - u.x, z.userData.y - u.y) < 14);
          if (corpse) { const cu = corpse.userData, d = Math.hypot(cu.x - u.x, cu.y - u.y); if (d > 0.9) { u.x += (cu.x - u.x) / d * 1.5 * dt; u.y += (cu.y - u.y) / d * 1.5 * dt; m.rotation.y = Math.atan2(cu.y - u.y, cu.x - u.x); }
            else { u.feedT += dt; m.rotation.x = 0.5 + Math.sin(t * 9) * 0.08; u.hp = Math.min(4, (u.hp ?? 3) + dt * 0.05); if (u.feedT > 20) { cu.eaten = true; u.feedT = 0; m.rotation.x = 0; } } }
          else m.rotation.x *= 0.8; } else m.rotation.x *= 0.8;
      }
      if (!any) packs.splice(i, 1); } },
    spawnPack, spawnAt(x, y, n = 3) { const g0 = []; for (let k = 0; k < n; k++) { const m = life.addNpc(makeClown(k), x + k * 1.3, y, { role: 'patrol', path: [[x, y], [x + 20, y + 5], [x + 10, y + 25]] }); Object.assign(m.userData, { faction: 'clowns', hp: 3, clown: true, twitch: k, barkT: 3, lungeT: 0, feedT: 0 }); g0.push(m); } packs.push({ members: g0 }); return g0; } };
  return api;
}
