// THE OMERTA (formerly 'Marquee Guild', renamed by the user 08:05) — Broadway's theatre faction, led by ZARA ASIIMOV (femme fatale).
// Members carry russiacore stage names (OMERTA_NAMES). Vito 'Mister' Lyle is DEFERRED (Exhibition smuggling boss, later update).
// Decadent, unsettling theatre freaks: black leather, corsets, harness straps,
// half-masks and greasepaint, fedoras (their signature drop). Suggestive, never explicit (PS2 'Mature').
// Voice: real anarchists in mobster clothes (fedoras, pinstripes, suspenders) with theatre-kid lingo — metaphors, grandstanding about a
// 'new order', certain the military caused the clown virus (a super-soldier serum gone wrong) and the dead, and is covering it up.
// Early on that's only ambiguous talk; hints pile up later (documents, radio, Kestrel crates). Evil-but-sane: terror, civilian killings.
// Lore: the Omerta rigged and bombed the Traffic Bridge to cut Nutana off from downtown ("closing the second act").
//  - BROADWAY THEATRE INTERIOR (yellow marker under the marquee; NO-GUN ZONE): lobby with box office + concession, the
//    auditorium (rows of red seats, proscenium, velvet curtains, Zara Asiimov's throne on stage), the projection booth where
//    they jury-rig lasers from projector lamps and car batteries, backstage dressing room, and a stairwell up to a ROOF EXIT.
//  - ROOFTOPS: the Omerta lives on the Broadway roofs — tarp camps, barrel fires, lanterns, sniper perches, plank bridges.
//  - CONTRACT 'Final Curtain' (Zara Asiimov): kill Peter Frost. Permanent; mutually exclusive with Peter's MG mission.
//    Outcome B: the Omerta's church sniper (St. Joseph's belfry, Broadway & 8th) gets Frost's Rifle and keeps that corner clear.
import * as THREE from 'three';
import { V, boxPlatform } from './world.js';
import { psxMaterial } from './psx.js';
import { sfx } from './dialogue.js';
import { makePerson } from './life.js';
import { boneProp } from './npc.js';
import { canvasTex, noise, label } from './interiors.js';

// ---------- costume ----------
const LEATHER = 0x141012, BURG = 0x5a1020, mm = {}; const mat = (c) => mm[c] ??= new THREE.MeshBasicMaterial({ color: c });
export function guildPerson(kind = 'member', o = {}) {
  const pale = kind === 'lyle' || Math.random() < 0.5;
  const g = makePerson(Object.assign({ coat: kind === 'lyle' ? 0x2a0a14 : LEATHER, pants: LEATHER, skin: pale ? 0xe8e0dc : undefined, hairc: [0x0a0a0a, 0x8a1020, 0xd8d0c8][Math.floor(Math.random() * 3)], hat: false, backpack: false }, o));
  dressGuild(g, kind, o); g.userData.guild = true; return g;
}
export function dressGuild(g, kind = 'member', o = {}) {
  if (!g.userData.rig) return g; const B = (bone, geo, c, p, r) => boneProp(g, bone, geo, mat(c), p, r);
  // corset / harness over the chest
  if (kind === 'lyle' || Math.random() < 0.6) { B('spine_02', new THREE.CylinderGeometry(0.17, 0.15, 0.26, 10), BURG, [0, 1.12, 0.0]); for (let k = 0; k < 4; k++) B('spine_02', new THREE.BoxGeometry(0.08, 0.008, 0.01), 0xd8c8a0, [0, 1.03 + k * 0.055, 0.165]); }
  else { for (const s of [-1, 1]) B('spine_03', new THREE.BoxGeometry(0.03, 0.5, 0.01), 0x0a0808, [s * 0.07, 1.3, 0.13], [0, 0, s * 0.45]); B('spine_03', new THREE.TorusGeometry(0.04, 0.008, 4, 10), 0xb8b8c0, [0, 1.3, 0.14]); }
  B('neck_01', new THREE.TorusGeometry(0.07, 0.014, 4, 12), 0x0a0a0a, [0, 1.5, 0.0], [Math.PI / 2, 0, 0]);   // collar
  for (let k = 0; k < 5; k++) B('neck_01', new THREE.ConeGeometry(0.008, 0.025, 4), 0xc8c8d0, [Math.cos(k * 0.6 - 1.2) * 0.075, 1.5, 0.03 + Math.sin(k * 0.6 + 0.3) * 0.05], [Math.PI / 2, 0, 0]);
  // half-mask (masquerade) or greasepaint eye bars
  if (kind === 'lyle' || Math.random() < 0.65) { const mc = [0x0a0a0a, 0x8a1020, 0xd8c070][Math.floor(Math.random() * 3)]; B('Head', new THREE.BoxGeometry(0.16, 0.045, 0.03), mc, [0, 1.675, 0.11]); for (const s of [-1, 1]) B('Head', new THREE.ConeGeometry(0.02, 0.05, 3), mc, [s * 0.085, 1.7, 0.1], [0, 0, -s * 0.9]); }
  else for (const s of [-1, 1]) B('Head', new THREE.BoxGeometry(0.035, 0.07, 0.01), 0x0a0a0a, [s * 0.034, 1.66, 0.118]);
  // the fedora (Omerta signature) or Vito Lyle's top hat (deferred)
  if (kind === 'lyle') { B('Head', new THREE.CylinderGeometry(0.1, 0.1, 0.2, 14), 0x0a0a0a, [0, 1.86, -0.01]); B('Head', new THREE.CylinderGeometry(0.17, 0.17, 0.012, 16), 0x0a0a0a, [0, 1.76, -0.01]); B('Head', new THREE.CylinderGeometry(0.102, 0.102, 0.03, 14), 0x8a1020, [0, 1.78, -0.01]); }
  else if (o.fedora !== false && Math.random() < 0.7) { B('Head', new THREE.CylinderGeometry(0.085, 0.105, 0.11, 12), 0x1a1a1e, [0, 1.8, -0.01]); B('Head', new THREE.CylinderGeometry(0.16, 0.16, 0.012, 14), 0x1a1a1e, [0, 1.75, -0.01]); B('Head', new THREE.CylinderGeometry(0.106, 0.106, 0.022, 12), 0x8a1020, [0, 1.765, -0.01]); g.userData.drops = ['Omerta Fedora']; }
  // mobster layer: pinstripe waistcoat + suspenders over the theatre kit, tie for some
  if (kind !== 'lyle') { const pin = canvasTex(32, 32, (q, w) => { q.fillStyle = '#1c1c22'; q.fillRect(0, 0, w, w); q.fillStyle = '#6a6a74'; for (let x = 2; x < w; x += 6) q.fillRect(x, 0, 1, w); });
    if (Math.random() < 0.55) boneProp(g, 'spine_02', new THREE.CylinderGeometry(0.165, 0.155, 0.24, 10, 1, true), pinM(pin), [0, 1.2, 0]);
    for (const s of [-1, 1]) B('spine_03', new THREE.BoxGeometry(0.025, 0.42, 0.012), 0x8a1020, [s * 0.085, 1.27, 0.135], [0, 0, s * 0.08]);
    if (Math.random() < 0.5) B('spine_03', new THREE.BoxGeometry(0.035, 0.22, 0.01), 0x0a0a0a, [0, 1.36, 0.145]); }
  // gloves + (members) a jury-rigged laser on the hand
  for (const s of ['hand_l', 'hand_r']) B(s, new THREE.SphereGeometry(0.045, 6, 4), 0x0a0808, [s === 'hand_l' ? 0.75 : -0.75, 1.42, 0.0]);
  if (o.laser) { const lz = B('hand_r', new THREE.BoxGeometry(0.06, 0.07, 0.55), 0x2a2a30, [-0.75, 1.42, 0.25]); B('hand_r', new THREE.CylinderGeometry(0.02, 0.02, 0.06, 6), 0xff2030, [-0.75, 1.45, 0.52], [Math.PI / 2, 0, 0]); g.userData.gun = lz; g.userData.laserGun = true; }
  return g;
}


// ---------- names (user 08:07: weird, sophisticated 'russiacore' — aristocratic/literary, patronymics, stage-name flair; all invented) ----------
export const OMERTA_NAMED = {
  zara: 'Zara Asiimov',                                   // leader, femme fatale
  vesna: 'Vesna Velvetovna',                              // concessions + fence ("Velvet's")
  arkady: 'Arkady Lampov, the Projectionist',             // builds the lasers in the booth
  ilarion: 'Count Ilarion Moroz',                         // lieutenant, rooftops
  mirra: 'Mirra Delacroix-Orlova',                        // lieutenant, stage manager
  rodion: 'Rodion Pevtsov',                               // doorman / box office
  seraphina: 'Seraphina Nikolaevna Kholodova',            // costume mistress, backstage
  platon: 'Platon "the Prompter" Svetlitsky',             // auditorium
  agafya: 'Agafya Teplova',                               // lobby
  yevgeny: 'Yevgeny Lavrentyev, called the Organist',     // church sniper (belfry branch)
};
const FIRST = ['Anatoly', 'Ilaria', 'Rodion', 'Yelizaveta', 'Ksenia', 'Lazar', 'Mirra', 'Platon', 'Seraphina', 'Taras', 'Vesna', 'Zinovy', 'Agafya', 'Feliks', 'Lidiya', 'Varvara', 'Yuliana', 'Gavriil', 'Evdokia', 'Kirill', 'Margarita', 'Savva', 'Tamara', 'Ignaty', 'Aurelia', 'Leontiy'];
const LAST = [['Moroz', 'Moroz'], ['Pevtsov', 'Pevtsova'], ['Kholodov', 'Kholodova'], ['Lampov', 'Lampova'], ['Dymov', 'Dymova'], ['Sokolov', 'Sokolova'], ['Belokurov', 'Belokurova'], ['Vetrov', 'Vetrova'], ['Zvezdin', 'Zvezdina'], ['Ognev', 'Ogneva'],
  ['Teplov', 'Teplova'], ['Chernoglazov', 'Chernoglazova'], ['Svetlitsky', 'Svetlitskaya'], ['Grozdev', 'Grozdeva'], ['Polunochny', 'Polunochnaya'], ['Snezhko', 'Snezhko'], ['Velvetov', 'Velvetova'], ['Asterov', 'Asterova']];
const FEM = new Set(['Ilaria', 'Yelizaveta', 'Ksenia', 'Mirra', 'Seraphina', 'Vesna', 'Agafya', 'Lidiya', 'Varvara', 'Yuliana', 'Evdokia', 'Margarita', 'Tamara', 'Aurelia']);
const FLAIR = ['', '', '', ' the Understudy', ' of the Upper Circle', ', called Encore', ' the Last Act', ' of the Velvet Rope', ' the Footlight'];
export function omertaName(seed = Math.random()) { const r = (k) => Math.floor(((Math.sin(seed * 9301 + k * 49297) + 1) * 0.5 * 1e6) % 1e6) / 1e6; const f = FIRST[Math.floor(r(1) * FIRST.length)], l = LAST[Math.floor(r(2) * LAST.length)];
  return f + ' ' + l[FEM.has(f) ? 1 : 0] + FLAIR[Math.floor(r(3) * FLAIR.length)]; }

// Zara Asiimov: noir femme fatale × theatre anarchist — long black gown with a slit-flare skirt, corset belt, white fur stole, opera gloves,
// pearl choker, tilted wide-brim fedora with a blood-red band, long wavy black hair with an oxblood sheen, red lips, cigarette holder.
export function zaraPerson() {
  const g = makePerson({ coat: 0x0c0a0e, pants: 0x0c0a0e, skin: 0xe9ddd6, hairc: 0x0a0608, hat: false, backpack: false }); if (!g.userData.rig) return g;
  const B = (bone, geo, c, p, r) => boneProp(g, bone, geo, mat(c), p, r);
  B('spine_01', new THREE.CylinderGeometry(0.15, 0.27, 0.78, 14, 1, true), 0x120c12, [0, 0.62, 0]);                   // gown skirt, flared
  B('spine_01', new THREE.BoxGeometry(0.012, 0.5, 0.2), 0x2a0a10, [0.2, 0.5, 0.06], [0, 0, 0.32]);                     // slit lining
  B('spine_02', new THREE.CylinderGeometry(0.16, 0.15, 0.2, 12), 0x5a0c1c, [0, 1.06, 0]);                             // corset belt
  for (let k = 0; k < 3; k++) B('spine_02', new THREE.BoxGeometry(0.06, 0.006, 0.01), 0xd8c070, [0, 1.0 + k * 0.05, 0.158]);
  B('spine_03', new THREE.TorusGeometry(0.17, 0.06, 6, 14), 0xeeeae4, [0, 1.42, 0], [Math.PI / 2, 0, 0]);               // fur stole
  B('neck_01', new THREE.TorusGeometry(0.06, 0.012, 4, 14), 0xf4f0e6, [0, 1.52, 0.0], [Math.PI / 2, 0, 0]);              // pearls
  for (const [bn, sx] of [['hand_l', 0.75], ['hand_r', -0.75]]) B(bn, new THREE.CylinderGeometry(0.035, 0.03, 0.34, 8), 0x0a0808, [sx * 0.9, 1.42, 0], [0, 0, Math.PI / 2]);   // opera gloves
  // hair: long waves down the back + side volume
  B('Head', new THREE.SphereGeometry(0.125, 10, 8), 0x0a0608, [0, 1.71, -0.02]);
  B('Head', new THREE.BoxGeometry(0.22, 0.34, 0.08), 0x0a0608, [0, 1.52, -0.09]);
  for (const s of [-1, 1]) B('Head', new THREE.CylinderGeometry(0.05, 0.035, 0.3, 6), 0x1a0808, [s * 0.1, 1.56, -0.02]);
  B('Head', new THREE.BoxGeometry(0.035, 0.012, 0.01), 0xb0101c, [0, 1.618, 0.118]);                                  // red lips
  for (const s of [-1, 1]) B('Head', new THREE.BoxGeometry(0.03, 0.008, 0.01), 0x0a0a0a, [s * 0.036, 1.68, 0.118]);   // winged liner
  // tilted wide-brim fedora, red band
  B('Head', new THREE.CylinderGeometry(0.085, 0.1, 0.1, 12), 0x0c0c10, [0.01, 1.82, -0.01], [0, 0, 0.18]); B('Head', new THREE.CylinderGeometry(0.2, 0.2, 0.012, 16), 0x0c0c10, [0.0, 1.765, -0.01], [0, 0, 0.18]);
  B('Head', new THREE.CylinderGeometry(0.101, 0.101, 0.024, 12), 0x9a0c18, [0.005, 1.785, -0.01], [0, 0, 0.18]);
  B('hand_r', new THREE.CylinderGeometry(0.005, 0.005, 0.22, 5), 0x111111, [-0.86, 1.43, 0.1], [Math.PI / 2, 0, 0]);   // cigarette holder
  B('hand_r', new THREE.SphereGeometry(0.012, 5, 4), 0xff7030, [-0.86, 1.43, 0.21]);
  g.userData.guild = true; g.userData.name = OMERTA_NAMED.zara; g.userData.voice = 'zara'; return g;
}
const pinMs = new Map(); const pinM = (t) => pinMs.get(t) || (pinMs.set(t, new THREE.MeshBasicMaterial({ map: t, side: THREE.DoubleSide })), pinMs.get(t));
const GLINES = ["Shh. The second act is about to begin.", "Darling, you're dripping on the velvet.", "We closed the bridge. Curtain down. Somebody had to end the first act.", "Miss Asiimov sees everyone. Eventually.", "Leave your manners at the door. And your guns.",
  "The army's got the whole city on book, and they're feeding us the lines.", "Kestrel won't change anything. Same script, new costumes. We're rewriting the play.", "Ever wonder why the clowns came first? Right next to a base full of trucks. Just asking.",
  "The old order had its run. Terrible reviews. We're closing it.", "A new order needs an audience that's paying attention. Fear is very attention-getting.", "Lane Watch? Stagehands. They move the scenery and never read the script.",
  "Super-soldier, darling. Say it out loud and watch the uniforms flinch.", "You'd look divine in pinstripes.", "The dead are such a passive audience.", "Don't touch the lasers. Or do. Your hands.",
  "Point Six Three does the best pizza in the city. We'd burn the rest of it to keep that.", "Omertà, darling. The one rule. The play goes on, and nobody talks to the critics.",
  "Zara says the whole city is a rehearsal. I believe her. I believe everything she says.", "Silence is the loudest line in the script."];

export function buildMarquee({ scene, ground, col, life, missions: MS, player, INT, VIC }) {
  const S = MS?.S || {}; const out = { x: 242.6, y: 369.8 }, theatreZ = ground.at(244.6, 369.8);
  const ROOF = Math.min(...[[244.8, 362.6], [287.8, 361.8], [287.8, 376.6], [244.8, 377.5]].map(([x, y]) => ground.at(x, y))) + 4.2 + 0.02;   // OSM shell height (broadway.js: gmin + e)
  // ---------- textures ----------
  const T = {
    carpet: canvasTex(128, 128, (g, w) => { g.fillStyle = '#4a0a14'; g.fillRect(0, 0, w, w); g.strokeStyle = '#a07a2a'; g.lineWidth = 3; for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { g.beginPath(); g.arc(16 + i * 32, 16 + j * 32, 9, 0, 7); g.stroke(); g.beginPath(); g.moveTo(16 + i * 32, 4 + j * 32); g.lineTo(16 + i * 32, 28 + j * 32); g.stroke(); } noise(g, w, w, 900, 0.12); }),
    damask: canvasTex(128, 128, (g, w) => { g.fillStyle = '#1a0a10'; g.fillRect(0, 0, w, w); g.fillStyle = '#3a1420'; for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) { const x = 32 + i * 64, y = 32 + j * 64; g.beginPath(); g.ellipse(x, y, 14, 24, 0, 0, 7); g.fill(); g.beginPath(); g.ellipse(x, y - 26, 6, 8, 0, 0, 7); g.fill(); g.beginPath(); g.ellipse(x, y + 26, 6, 8, 0, 0, 7); g.fill(); } noise(g, w, w, 500, 0.1); }),
    velvet: canvasTex(64, 128, (g, w, h) => { const gr = g.createLinearGradient(0, 0, w, 0); gr.addColorStop(0, '#3a040c'); gr.addColorStop(0.5, '#8a1020'); gr.addColorStop(1, '#3a040c'); g.fillStyle = gr; g.fillRect(0, 0, w, h); noise(g, w, h, 300, 0.08); }),
    boards: canvasTex(128, 128, (g, w) => { g.fillStyle = '#2a1a10'; g.fillRect(0, 0, w, w); for (let y = 0; y < w; y += 16) { g.fillStyle = `rgb(${50 + Math.random() * 20},${32 + Math.random() * 12},${20})`; g.fillRect(0, y + 1, w, 14); } noise(g, w, w, 800, 0.15); }),
    plaster: canvasTex(64, 64, (g, w) => { g.fillStyle = '#d8c8a8'; g.fillRect(0, 0, w, w); noise(g, w, w, 600, 0.1); }),
    concrete: canvasTex(64, 64, (g, w) => { g.fillStyle = '#5a5854'; g.fillRect(0, 0, w, w); noise(g, w, w, 900, 0.15); }),
  };
  const poster = (title, sub, c1 = '#0a0a0a', c2 = '#c81828') => canvasTex(128, 192, (g, w, h) => { g.fillStyle = c1; g.fillRect(0, 0, w, h); g.fillStyle = c2; g.fillRect(6, 6, w - 12, h - 12); g.fillStyle = c1; g.fillRect(10, 10, w - 20, h - 20);
    g.fillStyle = '#e8d8b0'; g.font = '11px Questrial'; g.textAlign = 'center'; g.fillText('THE OMERTA PRESENTS', w / 2, 30); g.fillStyle = c2; g.font = 'bold 18px Questrial'; const words = title.split(' '); words.forEach((t, i) => g.fillText(t, w / 2, 70 + i * 22));
    g.fillStyle = '#e8d8b0'; g.font = 'italic 11px Questrial'; g.fillText(sub, w / 2, h - 30); g.strokeStyle = c2; g.beginPath(); g.ellipse(w / 2, h - 60, 22, 10, 0, 0, 7); g.stroke(); g.fillStyle = c2; g.beginPath(); g.arc(w / 2, h - 60, 5, 0, 7); g.fill(); }, false);
  const POSTERS = [['FLESH & FOOTLIGHTS', 'nightly · no refunds'], ['THE BOUND & THE BEAUTIFUL', 'a cabaret in chains'], ['NO ENCORES', 'starring Zara Asiimov'], ['CLOSING THE BRIDGE', 'a spectacular in one act'], ['MIDNIGHT MATINÉE', 'the dead may not attend']];

  // ---------- the theatre interior (pocket) ----------
  const def = INT.add({ doorType: 'theatre', id: 'theatre', name: 'BROADWAY THEATRE', sub: 'ENTER — THE OMERTA', noGuns: true, size: [46, 16], door: { x: out.x, y: out.y }, out: { x: out.x - 1.8, y: out.y, yaw: Math.PI },
    build(K) {
      const M = { carpet: K.mat({ map: T.carpet }), damask: K.mat({ map: T.damask }), velvet: K.mat({ map: T.velvet }), boards: K.mat({ map: T.boards }), plaster: K.mat({ map: T.plaster }), conc: K.mat({ map: T.concrete }),
        gold: K.mat(0xa8802a), black: K.mat(0x0e0c0c), red: K.mat(0x8a1020), seat: K.mat(0x6a0e18), wood: K.mat(0x3a2414), steel: K.mat(0x4a4c50), lamp: new THREE.MeshBasicMaterial({ color: 0xfff0c0 }), neon: new THREE.MeshBasicMaterial({ color: 0xff2a60 }), glow: new THREE.MeshBasicMaterial({ color: 0xff3040 }) };
      const H = 7.0;
      // shell: floors, walls, ceiling
      K.floor(0, 0, 8.6, 16, 0, M.carpet, 2); K.floor(8.6, 0, 34, 16, 0, M.carpet, 2); K.floor(40, 0, 46, 16, 0, M.boards, 3);
      K.ceil(0, 0, 46, 16, H, M.damask, 3);
      K.wall(0, 0, 46, 0, H, M.damask); K.wall(0, 16, 46, 16, H, M.damask); K.wall(0, 0, 0, 16, H, M.damask); K.wall(46, 0, 46, 16, H, M.damask);
      for (let u = 2; u < 46; u += 4) for (const v of [0.15, 15.85]) { K.box(u, v, 0, 0.3, 0.2, H, M.gold); K.box(u, v, 2.4, 0.5, 0.25, 0.6, M.lamp); }   // gilt pilasters + sconces
      K.box(23, 0.15, 1.0, 46, 0.12, 0.08, M.gold); K.box(23, 15.85, 1.0, 46, 0.12, 0.08, M.gold);   // dado rail
      // --- LOBBY (u 0..8.6) ---
      K.wall(8.6, 0, 8.6, 2.2, H, M.damask); K.wall(8.6, 4.4, 8.6, 11.6, H, M.damask); K.wall(8.6, 13.8, 8.6, 16, H, M.damask); K.box(8.6, 8, 3.2, 0.25, 16, H - 3.2, M.damask);
      for (const v of [3.3, 12.7]) { K.plane(8.45, v, 1.6, 2.2, 3.2, M.velvet, -Math.PI / 2); }   // curtained doorways (pass-through)
      K.box(0.2, 8, 0, 0.1, 4, 2.6, K.mat(0x1a2a2a)); for (const v of [6.6, 8, 9.4]) K.box(0.25, v, 0, 0.08, 0.06, 2.6, M.gold);   // street doors (glass, brass)
      // box office (window + bars) and the concession stand
      K.box(1.2, 1.4, 0, 2.4, 2.6, 1.1, M.wood, { c: 'solid' }); K.box(1.2, 1.4, 1.1, 2.4, 2.6, 0.05, M.gold); K.box(1.2, 2.72, 1.15, 2.4, 0.04, 1.2, K.mat({ color: 0x2a3a3a, transparent: true, opacity: 0.4 }));
      for (let k = 0; k < 7; k++) K.box(0.1 + k * 0.35, 2.73, 1.15, 0.02, 0.05, 1.2, M.gold);
      K.box(5, 13.8, 0, 5.4, 1.0, 1.05, M.red, { c: 'solid' }); K.box(5, 13.8, 1.05, 5.6, 1.15, 0.06, M.gold);   // concession counter
      K.box(3.4, 14.5, 1.1, 0.8, 0.5, 0.9, K.mat({ color: 0xf0e0a0, transparent: true, opacity: 0.7 })); K.box(3.4, 14.5, 1.1, 0.82, 0.52, 0.06, M.red);   // popcorn machine
      K.box(5.6, 14.6, 1.1, 1.6, 0.5, 0.6, K.mat({ color: 0xc8d8e0, transparent: true, opacity: 0.5 }));   // candy case
      K.box(7.0, 14.5, 1.1, 0.7, 0.5, 0.5, K.mat(0xd84a20)); // 0.63 pizza box stack (the Omerta's weakness)
      { const menu = canvasTex(256, 96, (g, w, h) => { g.fillStyle = '#0a0a0a'; g.fillRect(0, 0, w, h); g.fillStyle = '#ffd040'; g.font = 'bold 20px Questrial'; g.fillText('CONCESSIONS', 10, 24); g.fillStyle = '#e8e8e8'; g.font = '14px Questrial';
        ['POPCORN ...... $4', 'LICORICE ROPE ...... $2', '0.63 PIZZA (when we have it) ...... $6', 'ABSINTHE ...... ask'].forEach((t, i) => g.fillText(t, 10, 44 + i * 15)); }, false);
        K.plane(5, 15.8, 2.6, 3.2, 1.2, K.mat({ map: menu }), Math.PI); }
      K.cyl(4.3, 8, 5.4, 0.9, 0.5, M.gold, { r2: 0.3 }); for (let k = 0; k < 8; k++) { const a = k / 8 * 6.283; K.cyl(4.3 + Math.cos(a) * 0.8, 8 + Math.sin(a) * 0.8, 5.2, 0.05, 0.2, M.lamp); }   // chandelier
      POSTERS.forEach(([t, s], i) => K.plane(1.5 + i * 1.5, 0.12, 1.7, 1.0, 1.5, K.mat({ map: poster(t, s) })));
      // stair up to the projection booth (lobby side, along the south wall)
      K.stairs(2.6, 0.9, 0, 1.4, 12, 0.42, 0.25, M.wood, 0);   // u 2.6 -> 7.6, rising to 3.0
      K.box(8.0, 2.0, 2.9, 1.6, 3.6, 0.1, M.wood, { top: true }); 
      // --- PROJECTION BOOTH / LASER WORKSHOP (above the lobby, u 8.6..12, v 0.4..5) ---
      K.box(10.4, 2.6, 2.9, 3.6, 4.4, 0.1, M.boards, { top: true }); K.wall(12.2, 0.4, 12.2, 4.8, 1.0, M.conc, { z0: 3.0 }); K.wall(8.6, 4.8, 12.2, 4.8, 3.9, M.conc, { z0: 3.0 });
      K.box(12.2, 2.6, 4.4, 0.12, 2.0, 1.6, M.conc); K.box(12.2, 2.6, 4.0, 0.14, 1.4, 0.4, K.mat({ color: 0x8ab0c0, transparent: true, opacity: 0.4 }));   // projection port
      K.box(11.2, 2.6, 3.0, 0.6, 0.5, 0.9, M.steel); K.box(11.5, 2.6, 3.9, 1.2, 0.4, 0.5, K.mat(0x1a1a1a)); K.cyl(11.0, 2.6, 4.1, 0.25, 0.08, M.steel);   // 35mm projector
      K.box(9.6, 0.9, 3.0, 1.8, 0.8, 0.85, M.wood, { c: 'solid' });   // workbench
      for (let k = 0; k < 3; k++) { K.box(9.0 + k * 0.6, 0.9, 3.85, 0.5, 0.12, 0.08, K.mat(0x2a2a30)); K.box(9.25 + k * 0.6, 0.9, 3.86, 0.05, 0.05, 0.05, M.glow); }   // laser rifles half-built
      for (let k = 0; k < 3; k++) K.box(9.2 + k * 0.45, 4.2, 3.0, 0.35, 0.18, 0.22, K.mat(0x1a1a1a));   // car batteries
      K.box(10.6, 1.2, 4.0, 1.2, 0.04, 0.8, K.mat({ map: canvasTex(128, 64, (g, w, h) => { g.fillStyle = '#e8e0c8'; g.fillRect(0, 0, w, h); g.strokeStyle = '#2a2a8a'; g.lineWidth = 1; for (let i = 0; i < 12; i++) { g.beginPath(); g.moveTo(Math.random() * w, Math.random() * h); g.lineTo(Math.random() * w, Math.random() * h); g.stroke(); } g.fillStyle = '#8a1020'; g.font = '9px Questrial'; g.fillText('LAMP → LENS → BATT', 6, 58); }, false) }));
      // --- AUDITORIUM (u 8.6..34): two seat blocks, centre + side aisles ---
      for (let r = 0; r < 12; r++) { const u = 14 + r * 1.3, zr = Math.min(0.9, (12 - r) * 0.075); if (zr > 0.02) K.box(u, 8, 0, 1.3, 16, zr, M.carpet, { top: true });
        for (const [v0, v1] of [[1.6, 6.8], [9.2, 14.4]]) { K.box(u, (v0 + v1) / 2, zr, 0.5, v1 - v0, 0.45, M.seat, { c: 'seat' }); K.box(u - 0.28, (v0 + v1) / 2, zr + 0.3, 0.08, v1 - v0, 0.6, M.seat); for (let v = v0; v <= v1 + 0.01; v += 0.55) K.box(u, v, zr + 0.45, 0.5, 0.05, 0.18, M.gold); } }
      // stage + proscenium + curtains
      K.box(37, 8, 0, 6, 16, 1.0, M.boards, { c: 'stage', top: true }); K.box(34.05, 8, 0, 0.1, 16, 1.0, M.gold);
      for (const v of [0.8, 15.2]) K.stairs(31.6, v, 0, 1.2, 4, 0.6, 0.25, M.wood, 0);
      K.box(34, 0.8, 0, 0.8, 1.6, H, M.gold); K.box(34, 15.2, 0, 0.8, 1.6, H, M.gold); K.box(34, 8, 5.6, 0.8, 16, 1.4, M.gold);
      for (let k = 0; k < 9; k++) { const v = 1.8 + k * 0.62; K.box(34.6 + Math.sin(k) * 0.05, v, 1.0, 0.18, 0.6, 4.6, M.velvet); K.box(34.6 + Math.sin(k) * 0.05, 16 - v, 1.0, 0.18, 0.6, 4.6, M.velvet); }   // drawn curtains
      K.box(34.4, 8, 5.0, 0.2, 13, 0.6, M.velvet);   // valance
      // set dressing: Zara's throne, a cage, hanging chains, candelabras, a 'restraint frame' stage prop
      K.box(38.6, 8, 1.0, 1.0, 1.2, 0.5, M.red, { c: 'solid' }); K.box(39.1, 8, 1.5, 0.15, 1.2, 1.9, M.red); K.box(39.1, 8, 3.4, 0.2, 1.4, 0.3, M.gold); for (const s of [-1, 1]) K.box(38.6, 8 + s * 0.65, 1.0, 1.0, 0.12, 0.9, M.gold);
      { const cg = new THREE.Group(); for (let k = 0; k < 12; k++) { const a = k / 12 * 6.283, b = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 2.2, 4), M.steel); b.position.set(Math.cos(a) * 0.7, 1.1, Math.sin(a) * 0.7); cg.add(b); }
        const top = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 0.75, 0.08, 14), M.steel); top.position.y = 2.2; cg.add(top); const bot = top.clone(); bot.position.y = 0.04; cg.add(bot); K.add(cg, 36.4, 12.6, 1.0); col.addCircle(...K.world(36.4, 12.6), 0.75, { zTop: K.z(3.2), kind: 'prop' }); }
      for (const v of [4, 6, 10]) for (let k = 0; k < 8; k++) K.box(37 + (v % 3) * 0.3, v, 6.8 - k * 0.22, 0.05, 0.05, 0.16, M.steel);   // hanging chains
      for (const [u, v] of [[35.2, 3.2], [35.2, 12.8]]) { K.cyl(u, v, 1.0, 0.12, 1.4, M.gold, { r2: 0.04 }); for (const d of [-0.2, 0, 0.2]) K.cyl(u, v + d, 2.4, 0.02, 0.16, K.mat(0xf0e8d0)); for (const d of [-0.2, 0, 0.2]) K.box(u, v + d, 2.58, 0.03, 0.03, 0.05, M.lamp); }
      { const xf = new THREE.Group(); for (const s of [-1, 1]) { const b = new THREE.Mesh(new THREE.BoxGeometry(0.12, 2.4, 0.12), M.wood); b.rotation.z = s * 0.45; b.position.y = 1.2; xf.add(b); } for (const [x, y] of [[-0.45, 2.1], [0.45, 2.1], [-0.4, 0.35], [0.4, 0.35]]) { const c = new THREE.Mesh(new THREE.TorusGeometry(0.06, 0.02, 4, 8), M.black); c.position.set(x, y, 0.08); xf.add(c); } K.add(xf, 40.0, 3.6, 1.0, Math.PI / 2); }
      K.box(39.8, 8, 1.0, 0.1, 16, 4.8, M.black);   // black backdrop (stage rear) with gaps at the ends
      // --- BACKSTAGE (u 40..46): dressing room + costume racks + stairwell to the roof ---
      K.wall(40, 0, 40, 1.6, H, M.damask); K.wall(40, 3.2, 40, 12.6, H, M.damask);
      K.box(43.2, 0.5, 0, 4.4, 0.6, 0.8, M.wood, { c: 'solid' }); K.plane(43.2, 0.22, 1.5, 4.0, 0.9, K.mat({ color: 0xc8d8e0 })); for (let k = 0; k < 9; k++) K.box(41.2 + k * 0.5, 0.25, 2.0, 0.08, 0.08, 0.08, M.lamp);   // vanity + bulbs
      for (const v of [4.2, 6.4]) { K.box(44.6, v, 1.6, 0.04, 1.8, 0.04, M.steel); for (let k = 0; k < 6; k++) { const cc = [BURG, LEATHER, 0x2a0a14, 0x8a1020][k % 4]; K.box(44.6, v - 0.75 + k * 0.3, 0.7, 0.35, 0.12, 0.85, K.mat(cc)); } K.box(44.6, v, 0, 0.6, 1.9, 0.05, M.steel); }   // costume racks
      for (let k = 0; k < 5; k++) { K.box(45.85, 2.5 + k * 0.5, 1.7, 0.04, 0.16, 0.06, M.black); K.box(45.82, 2.5 + k * 0.5, 1.72, 0.03, 0.2, 0.05, [0x0a0a0a, 0x8a1020, 0xd8c070][k % 3] === 0x0a0a0a ? M.black : M.red); }   // masks on hooks
      // stairwell up to the roof hatch (north-east corner)
      K.wall(40, 12.6, 43, 12.6, H, M.conc); K.stairs(43.4, 15.2, Math.PI, 1.4, 14, 0.25, 0.3, M.conc, 0);   // u 43.4 -> 39.9 rising 4.2 (west)
      K.box(41.0, 13.9, 4.2, 2.2, 3.2, 0.12, M.conc, { top: true });
      K.box(39.95, 14, 4.2, 0.1, 1.0, 2.1, K.mat(0x3a3a3e)); K.plane(40.06, 14, 6.0, 0.6, 0.25, K.mat({ map: canvasTex(64, 24, (g, w, h) => { g.fillStyle = '#0a6a2a'; g.fillRect(0, 0, w, h); g.fillStyle = '#fff'; g.font = 'bold 14px Questrial'; g.fillText('ROOF', 14, 18); }, false) }), Math.PI / 2);
      return { spawn: [1.6, 8, 0, 0], ceilZ: K.z(H), exits: [{ u: 1.2, v: 9.8, label: 'EXIT', sub: 'TO BROADWAY' }, { u: 40.8, v: 14, z: 4.3, label: 'ROOF', sub: 'TO THE OMERTA ROOFTOPS', to: { x: 276, y: 372.5, z: ROOF, yaw: 0 } }] };
    },
    alsoIn: [{ x: 278.5, y: 372.5, z: ROOF, label: 'STAIRWELL', sub: 'INTO THE THEATRE', spawn: [41.2, 13.6, Math.PI, 4.3] }],
  });
  // ---------- Omerta NPCs inside ----------
  const K = INT.kit(def), ppl = [];
  const put = (g, u, v, z, yaw, line, opt = {}) => { const [x, y] = K.world(u, v); const n = life ? life.addNpc(g, x, y, { role: 'civ', idle: true, yaw, line }) : (scene.add(g), g); Object.assign(n.userData, { zAbs: K.z(z), faction: 'marquee', guild: true, line, x, y }, opt);
    n.position.copy(V(x, y, K.z(z))); def.g.attach?.(n); ppl.push(n); return n; };
  const zara = zaraPerson(); { const [x, y] = K.world(38.6, 8); zara.position.copy(V(x, y, K.z(1.5))); zara.rotation.y = Math.PI; def.g.add(zara); }   // Mister Lyle (Vito Lyle) is deferred: not spawned
  const N = OMERTA_NAMED, nm = (name) => ({ name, voice: 'guild' });
  put(guildPerson('member'), 3.0, 11.2, 0, 0.6, [GLINES[0], GLINES[16], "Box office is closed. The show isn't."], nm(N.rodion)); put(guildPerson('member'), 6.4, 12.8, 0, -1.4, ["Pizza's from Point Six Three. Touch it and I'll make a lampshade of you.", GLINES[15]], nm(N.agafya));
  put(guildPerson('member', { laser: true }), 10.0, 1.6, 3.0, Math.PI / 2, ["Careful. That one's charged.", "Projector lamp, car battery, a lens from the Roxy. Light is the oldest weapon in theatre.", GLINES[14]], nm(N.arkady)); put(guildPerson('member'), 20.0, 4.0, 0.45, 0, [GLINES[5], GLINES[7]], nm(N.platon));
  put(guildPerson('member'), 24.0, 11.2, 0.3, 0, [GLINES[2], GLINES[8]], nm(omertaName(0.31))); put(guildPerson('member'), 42.8, 1.2, 0, Math.PI / 2, [GLINES[1], GLINES[12], "Masks are honest. Faces are the costume."], nm(N.seraphina)); put(guildPerson('member'), 42.6, 9.0, 0, 0, [GLINES[3], GLINES[17]], nm(N.mirra));
  put(guildPerson('member'), 36.8, 4.6, 1.0, Math.PI, [GLINES[6], GLINES[11], GLINES[18]], nm(omertaName(0.77)));
  // a vendor (fences laser parts + Omerta gear to members in good standing)
  const vend = put(guildPerson('member'), 5.0, 14.5, 0, -Math.PI / 2, ["Velvet's concessions. Popcorn, licorice, and things you shouldn't own.", "Vesna Velvetovna, darling. Concessions, contraband, condolences."], { vendorId: 'guild', ...nm(N.vesna) });

  // ---------- rooftops: camps, perches, planks (real roof platforms over the Broadway east-side block) ----------
  const R = new THREE.Group(); scene.add(R); const roofZ = ROOF;
  const rm = { tarp: psxMaterial({ tint: 0x5a1a24 }), tarpB: psxMaterial({ tint: 0x1a1a22 }), wood: psxMaterial({ tint: 0x6a4a2c }), barrel: psxMaterial({ tint: 0x3a3a3e }), sand: psxMaterial({ tint: 0xa89470 }), fire: new THREE.MeshBasicMaterial({ color: 0xff8a20 }), lamp: new THREE.MeshBasicMaterial({ color: 0xffd080 }) };
  const RB = (sx, sy, sz, m, x, y, z, a = 0) => { const o = new THREE.Mesh(new THREE.BoxGeometry(sx, sz, sy), m); o.position.copy(V(x, y, z + sz / 2)); o.rotation.y = a; R.add(o); return o; };
  // the theatre's raised fly roof is a walkable deck (the OSM shell is low; the Omerta built up)
  RB(43, 15, 0.04, psxMaterial({ tint: 0x4a4844 }), 266.3, 369.9, roofZ - 0.02); col.addPlatform(boxPlatform(266.3, 369.9, 43, 15, 0, roofZ));   // tar-and-gravel roof
  for (const [x0, y0, x1, y1] of [[245, 362.3, 288, 362.3], [245, 377.4, 288, 377.4], [244.8, 362.3, 244.8, 377.4], [287.8, 362.3, 287.8, 377.4]]) { const L = Math.hypot(x1 - x0, y1 - y0), a = Math.atan2(y1 - y0, x1 - x0); RB(L, 0.3, 0.9, psxMaterial({ tint: 0x6a5a4a }), (x0 + x1) / 2, (y0 + y1) / 2, roofZ, a); col.addBox((x0 + x1) / 2, (y0 + y1) / 2, L, 0.3, a, { zTop: roofZ + 0.9, kind: 'wall', zBot: roofZ - 0.4 }); }
  // tarp camp (A-frame tarps on poles), mattresses, crates, barrel fires, string lanterns
  for (const [x, y, a] of [[258, 372, 0], [266, 366, 0.2], [274, 373.5, -0.1]]) { for (const s of [-1, 1]) { const t = RB(4.2, 0.04, 2.2, rm.tarp, x - Math.sin(a) * s * 0.9, y + Math.cos(a) * s * 0.9, roofZ + 0.1, a); t.rotation.x = s * 0.6; }
    RB(4.4, 0.08, 0.08, rm.wood, x, y, roofZ + 1.9, a); RB(1.9, 0.9, 0.18, psxMaterial({ tint: 0x8a7a6a }), x + 0.6, y, roofZ, a); RB(0.6, 0.6, 0.6, rm.wood, x - 2.6, y + 0.4, roofZ, a);
    col.addBox(x, y, 4.3, 1.9, a, { zTop: roofZ + 1.95, zBot: roofZ - 0.4, kind: 'prop' }); col.addBox(x - 2.6 * Math.cos(a) - 0.4 * Math.sin(a), y - 2.6 * Math.sin(a) + 0.4 * Math.cos(a), 0.6, 0.6, a, { zTop: roofZ + 0.6, zBot: roofZ - 0.4, kind: 'prop' }); }   // QA M2: tents + crates were walk-through
  const fires = []; for (const [x, y] of [[262, 368.5], [270, 371]]) { const b = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.3, 0.85, 10), rm.barrel); b.position.copy(V(x, y, roofZ + 0.42)); R.add(b); const f = new THREE.Mesh(new THREE.ConeGeometry(0.25, 0.6, 6), rm.fire); f.position.copy(V(x, y, roofZ + 1.1)); R.add(f); fires.push(f); col.addCircle(x, y, 0.32, { zTop: roofZ + 0.85, kind: 'prop' }); }
  { const pts = []; for (let k = 0; k < 14; k++) { const l = new THREE.Mesh(new THREE.SphereGeometry(0.06, 6, 4), rm.lamp); l.position.copy(V(250 + k * 2.6, 369.9 + Math.sin(k * 0.9) * 0.4, roofZ + 2.3 - Math.abs(Math.sin(k * 0.8)) * 0.25)); R.add(l); pts.push(l.position.clone().add(new THREE.Vector3(0, 0.07, 0))); }
    pts.unshift(V(245.2, 369.9, roofZ + 2.4)); pts.push(V(287.6, 369.9, roofZ + 2.4)); R.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), new THREE.LineBasicMaterial({ color: 0x1a1a1a })));   // QA M2: lanterns hang on a cord (were floating)
    for (const xx of [245.2, 287.6]) RB(0.06, 0.06, 2.45, rm.wood, xx, 369.9, roofZ); }
  // sniper perch on the Broadway parapet (sandbags) + a plank bridge across to the Una Pizza roof and a ladder to the lane
  for (let k = 0; k < 5; k++) RB(0.9, 0.45, 0.22, rm.sand, 245.0, 366 + k * 0.92, roofZ + 0.9);   // QA M2: on the parapet (were floating 1 m inboard)
  for (let k = 0; k < 6; k++) RB(0.28, 3.4, 0.05, rm.wood, 255.2 + k * 0.3, 378.9, roofZ - 0.05);
  col.addPlatform(boxPlatform(256, 378.9, 1.8, 3.4, 0, roofZ)); col.addPlatform(boxPlatform(257.5, 394.5, 25, 28.5, 0, roofZ));
  RB(25, 28.5, 0.04, psxMaterial({ tint: 0x4a4a46 }), 257.5, 394.5, roofZ - 0.02);
  for (let k = 0; k < 10; k++) RB(0.06, 0.5, 0.05, rm.wood, 288.4, 367, theatreZ + 0.4 + k * 0.42); for (const s of [-0.25, 0.25]) RB(0.06, 0.06, roofZ - theatreZ + 1.0, rm.wood, 288.4, 367 + s, theatreZ);
  // Omerta members living up there (lasers; they snipe the street dead)
  if (life) for (const [k, [x, y, yaw]] of [[246.2, 368, Math.PI], [262, 374.5, 0.5], [276, 365.5, -1], [258, 392, 2]].entries()) { const g = guildPerson('member', { laser: true }); const n = life.addNpc(g, x, y, { role: 'guard', yaw, line: GLINES[Math.floor(Math.random() * GLINES.length)] });
    Object.assign(n.userData, { zAbs: roofZ, faction: 'marquee', laser: true, guild: true, name: k === 0 ? N.ilarion : omertaName(x * 0.013 + y * 0.007), voice: 'guild', line: [GLINES[9], GLINES[10], "Up here we see the whole stage. Down there they only see the next scene."] }); }

  // ---------- the church sniper (outcome B) ----------
  const CH = { x: 200.4, y: -23.8 }, chz = ground.at(CH.x, CH.y), tower = new THREE.Group(); scene.add(tower);
  { const brick = psxMaterial({ map: canvasTex(64, 64, (g, w) => { g.fillStyle = '#7a6a5a'; g.fillRect(0, 0, w, w); for (let r = 0; r < 8; r++) for (let c = 0; c < 4; c++) { const v = 150 + Math.random() * 30 | 0; g.fillStyle = `rgb(${v},${v - 20},${v - 40})`; g.fillRect(c * 16 + (r % 2) * 8 + 1, r * 8 + 1, 14, 6); } }) }), stone = psxMaterial({ tint: 0xb8b0a0 });
    const TB = (sx, sy, sz, m, z, x = CH.x, y = CH.y) => { const o = new THREE.Mesh(new THREE.BoxGeometry(sx, sz, sy), m); o.position.copy(V(x, y, chz + z + sz / 2)); tower.add(o); return o; };
    TB(4, 4, 13.5, brick, 0); for (const [dx, dy] of [[-1.6, -1.6], [1.6, -1.6], [-1.6, 1.6], [1.6, 1.6]]) TB(0.8, 0.8, 3.2, brick, 13.5, CH.x + dx, CH.y + dy);   // open belfry corners
    TB(4.3, 4.3, 0.3, stone, 13.4); TB(4.4, 4.4, 0.3, stone, 16.7); const sp = new THREE.Mesh(new THREE.ConeGeometry(3.0, 5.5, 4), psxMaterial({ tint: 0x3a4a44 })); sp.rotation.y = Math.PI / 4; sp.position.copy(V(CH.x, CH.y, chz + 19.75)); tower.add(sp);
    const cr = TB(0.12, 0.12, 1.4, psxMaterial({ tint: 0xd8b040 }), 22.4); TB(0.7, 0.12, 0.12, psxMaterial({ tint: 0xd8b040 }), 23.3);
    const bell = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.7, 0.9, 12, 1, true), psxMaterial({ tint: 0x8a6a2a })); bell.material.side = THREE.DoubleSide; bell.position.copy(V(CH.x, CH.y, chz + 15.6)); tower.add(bell);
    col.addBox(CH.x, CH.y, 4, 4, 0, { zTop: chz + 25, kind: 'wall' }); }
  const sniper = guildPerson('member', { fedora: true }); sniper.userData.name = OMERTA_NAMED.yevgeny; sniper.position.copy(V(CH.x + 1.2, CH.y - 1.2, chz + 13.7)); sniper.rotation.y = -0.85; sniper.visible = false; scene.add(sniper);
  const sFlash = new THREE.Mesh(new THREE.SphereGeometry(0.15, 6, 4), new THREE.MeshBasicMaterial({ color: 0xffe0a0 })); sFlash.position.copy(V(CH.x + 1.9, CH.y - 1.9, chz + 15.0)); sFlash.visible = false; scene.add(sFlash);
  const CORNER = [227.8, -53.7];
  if (life) { const prev = life.spawnBlock; life.spawnBlock = (x, y) => (prev?.(x, y)) || (S.peter === 'dead' && Math.hypot(x - CORNER[0], y - CORNER[1]) < 60 && Math.random() < 0.7); }

  // ---------- contract: Final Curtain ----------
  const CDEF = { id: 'guild_final_curtain', giver: 'Zara Asiimov', faction: 'marquee', title: 'The Omerta — Final Curtain', anyShot: true, once: true, start: K.world(33.0, 8), startZ: K.z(0), npcObj: zara, markerScale: 0.8,
    par: 300, timeLimit: 900, failScore: -99999, rep: { marquee: 25, lanewatch: -5 },
    hidden: () => !!S.peter || !!S.done?.peter_mg || MS?.active?.d?.id === 'peter_mg',
    confirm: "Zara Asiimov wants Peter Frost dead.<br><br><b>This is permanent.</b> Peter will never come back. His machine-gun job is cancelled, his rifle goes to the Omerta's church sniper, and Victoria School loses its protector.",
    briefing: [
      ['zara', "Come closer. The chains are decorative, darling. Mostly. I'm Zara. Zara Asiimov. Everyone else in this building has a stage name; mine is the real one."],
      ['zara', "You know who closed the Traffic Bridge? We did. One night, a little gelignite, and — curtain. Downtown stays on its side, we keep ours. Theatre is about boundaries."],
      ['zara', "Kestrel sits on its bridge handing out rifles, and the militia says thank you and never asks where the plague came from. We ask. Loudly. That's why they call us villains."],
      ['zara', "Now. There's an old man at Victoria School. Rocking chair, rifle, a little bronze girl he talks to. He's been stealing my audience."],
      ['zara', "Every corpse he drops on Broadway is one less extra in my production. And that rifle of his... exquisite. It belongs in a belfry, looking down on 8th Street."],
      ['player', "What does that have to do with an old man in a chair?"],
      ['zara', "Every revolution needs a first scene the audience can't forget. He's a hero. Heroes make the best tragedies."],
      ['zara', "Bring me the old man's final bow, and you'll have friends on every rooftop on this street."],
      ['player', "And if I don't?"],
      ['zara', "Then you're just another face in the crowd, darling. And crowds are... disposable."],
    ],
    debrief: [
      ['zara', "Bravo. Bravo. A one-act tragedy, no intermission."],
      ['zara', "The rifle's already climbing the bell tower at St. Joseph's. Yevgeny — we call him the Organist — will keep Broadway and 8th spotless. He won't shoot you. You're family now. Omertà, darling: stay family."],
    ],
    onComplete() { S.peter = 'dead'; },
    onCleanup(M) { if (VIC) { VIC.hostile = false; VIC.dropTarget(); M.zombies = M.zombies.filter(z => z !== VIC.peter); } },
    objectives: [
      { title: 'Go to Victoria School (Broadway & 11th)', setup(M) { M.checkpoint(247.0, 452.0, 6); }, hud() { return 'Ride to Victoria School'; }, update(M) { const P = M.player; return Math.hypot(P.p.x - 247, P.p.y - 452) < 6; } },
      { title: 'Kill Peter Frost', lines: [['peter', "...I know that look, champ. The Omerta sent you. Well. I'm too old to run."]],
        setup(M, A) { A.armed = true; const t = VIC?.makeTarget(); if (t) { M.zombies.push(t); VIC.hostile = true; } }, hud() { return 'Kill Peter Frost — he will defend himself'; }, update() { return S.peter === 'dead' || VIC?.state?.() === 'dead'; } },
      { title: 'Return to Zara Asiimov at the Broadway Theatre', setup(M) { if (VIC) { VIC.hostile = false; M.zombies = M.zombies.filter(z => z !== VIC.peter); } M.checkpoint(out.x, out.y, 3); M.pop("FROST'S RIFLE taken by the Omerta", '#ff5040'); }, update(M) { const P = M.player; return Math.hypot(P.p.x - out.x, P.p.y - out.y) < 3 || INT.inside?.id === 'theatre'; } },
    ],
  };
  MS?.addDef(CDEF);

  let t = 0, sCd = 2;
  const API = { def, zara, ppl, tower, sniper,
    update(dt) {
      t += dt; for (const f of fires) { f.scale.y = 0.8 + Math.sin(t * 13 + f.position.x) * 0.25; } sFlash.visible = false;
      // wistful Peter line after the MG is mounted (once)
      const dead = S.peter === 'dead'; sniper.visible = dead; if (!dead || !life) return;
      if ((sCd -= dt) > 0) return; sCd = 2.2;
      const P = player.p, friendly = (S.rep?.marquee ?? 0) >= 0;
      let best = null, bd = 50; for (const z of life.zombies) { const u = z.userData; if (u.dead) continue; const d = Math.hypot(u.x - CORNER[0], u.y - CORNER[1]); if (d < bd) { bd = d; best = z; } }
      if (best) { sFlash.visible = true; sfx('shot', Math.max(0.2, 1 - Math.hypot(P.x - CH.x, P.y - CH.y) / 120)); life.killZombie(best, 'sniper', CH, 1.5); }
      else if (!friendly && Math.hypot(P.x - CORNER[0], P.y - CORNER[1]) < 55) { sFlash.visible = true; sfx('shot', 1); if (Math.random() < 0.35) life.hurt(30, "The Organist (Omerta church sniper)"); }
    } };
  return API;
}
