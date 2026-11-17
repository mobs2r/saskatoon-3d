// VLAD'S GAS BAR · DINER (user 09:44–09:46): the old SHALE gas bar on the Broadway/8th corner, walk in through the yellow marker at the
// north door. Inside (pocket interior): a 2007 Prairie diner, lightly decayed: red vinyl booths, a long counter with chrome stools,
// a kitchen pass with the grill behind, pie case, coffee pots on the warmers, a menu board (Vlad Norton's coffee + diner plates, one
// line in Cyrillic), and the gas-bar till with the smokes / lotto rack. VLAD NORTON runs it: plain businessman, short-sleeve dress
// shirt + tie, tired but proud, neutral (never hostile). He sells Vlad Norton's: double double, iced capp (coffee = push boost +
// skate push boost — t369u: stamina is gone), maple dip, Vladbits, breakfast sandwich (food = small instant heal). T to talk, 1–5 to buy.
import * as THREE from 'three';
import { V } from './world.js';
import { makePerson } from './life.js';
import { boneProp } from './npc.js';
import { canvasTex, noise } from './interiors.js';
import { psxMaterial } from './psx.js';

export const VLAD_MENU = [
  { key: 'Digit1', item: 'Double double', price: 2, heal: 8, coffee: true },
  { key: 'Digit2', item: 'Iced capp', price: 3, heal: 6, coffee: true },
  { key: 'Digit3', item: 'Maple dip', price: 2, heal: 15, instant: true },
  { key: 'Digit4', item: 'Vladbits (10)', price: 4, heal: 25, instant: true },
  { key: 'Digit5', item: 'Breakfast sandwich', price: 5, heal: 35, instant: true },
];
const V_ = (t) => [['vlad', t]];
export const VLAD_LINES = [
  V_("Vlad Norton. I own the place. The coffee is fresh and the pumps are honest."),
  [['vlad', 'What do you call a fish with no legs?'], ['vlad', 'A fish.']],
  V_("Gas is cash only. The bank stopped answering the phone in October."),
  V_("Open every day since it started. The lunch rush is the same three guys. I call it a rush for morale."),
  V_("The dead never order. Terrible for the average ticket."),
  V_("New sign on the door: no shirt, no shoes, no pulse, no service. Business is steady."),
  V_("The pie is from Tuesday. Which Tuesday, I don't commit to."),
  V_("My accountant moved to Regina. I do the books myself now. They balance, mostly because nothing comes in."),
  V_("I wiped the booths twice today. Slow day. Also every day."),
  V_("Supplier said the fryer oil comes Thursday. He said that in September. I respect the optimism."),
  V_("Double double is two dollars. Inflation is not my department."),
  V_("Vladbits come by the ten. Do not ask about the eleventh."),
  V_("Iced capp in November. I don't judge. I ring it in."),
];
export const pickVladLine = () => VLAD_LINES[Math.floor(Math.random() * VLAD_LINES.length)];

function vladPerson() {
  const g = makePerson({ coat: 0xe6ecf2, pants: 0x2c2e36, skin: 0xe2c4a8, hairc: 0x6a625a, hat: false, backpack: false }); if (!g.userData.rig) return g;
  const mat = (c) => psxMaterial({ tint: c }), B = (bone, geo, c, p, r) => boneProp(g, bone, geo, mat(c), p, r);
  B('spine_03', new THREE.BoxGeometry(0.07, 0.36, 0.012), 0x7a1420, [0, 1.27, 0.158]);                               // tie (burgundy)
  B('spine_03', new THREE.BoxGeometry(0.06, 0.05, 0.02), 0x5a0e18, [0, 1.47, 0.15]);                                  // knot
  B('neck_01', new THREE.TorusGeometry(0.07, 0.016, 4, 12), 0xf4f6f8, [0, 1.5, 0.0], [Math.PI / 2, 0, 0]);             // collar
  B('spine_03', new THREE.BoxGeometry(0.03, 0.06, 0.012), 0x2a4a8a, [0.1, 1.36, 0.155]);                             // pens in the pocket
  for (const [bn, sx] of [['hand_l', 0.75], ['hand_r', -0.75]]) B(bn, new THREE.CylinderGeometry(0.038, 0.032, 0.3, 8), 0xe2c4a8, [sx * 0.9, 1.42, 0], [0, 0, Math.PI / 2]);   // short sleeves: bare forearms
  B('spine_01', new THREE.CylinderGeometry(0.155, 0.15, 0.05, 12), 0x1a1410, [0, 0.98, 0]);                           // belt
  return g;
}

export function buildVlad({ INT, life, GAS }) {
  if (!INT || !GAS) return null;
  const [sx0, sx1, sy0, sy1] = GAS.shop, door = { x: sx0 + 5.0, y: sy1 + 1.0 };
  const def = INT.add({ doorType: 'glass', id: 'vlads', name: "VLAD'S GAS BAR", sub: 'ENTER — DINER', noGuns: true, size: [18, 14], door, out: { x: door.x, y: door.y + 1.2, yaw: Math.PI / 2 },
    build(K, d0) {
      const H = 3.2;
      const tile = canvasTex(64, 64, (g, w, h) => { for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { g.fillStyle = (i + j) % 2 ? '#e8e2d4' : '#1e1c1c'; g.fillRect(i * 16, j * 16, 16, 16); } noise(g, w, h, 300, 0.12); g.fillStyle = 'rgba(80,60,30,0.18)'; g.fillRect(10, 30, 30, 12); });
      const wallT = canvasTex(128, 128, (g, w, h) => { g.fillStyle = '#efe4c8'; g.fillRect(0, 0, w, h); g.fillStyle = '#b8102c'; g.fillRect(0, 84, w, 10); g.fillStyle = '#c8ccd0'; g.fillRect(0, 94, w, 3); g.fillStyle = '#7a1a1a'; g.fillRect(0, 97, w, 31); noise(g, w, h, 500, 0.08);
        g.fillStyle = 'rgba(110,80,40,0.25)'; for (let k = 0; k < 4; k++) g.fillRect(Math.random() * w, 0, 3 + Math.random() * 6, 40 + Math.random() * 40); g.fillStyle = 'rgba(255,255,255,0.5)'; g.fillRect(70, 30, 18, 10); });   // water stains + a peel
      const ceilT = canvasTex(64, 64, (g, w, h) => { g.fillStyle = '#ddd8cc'; g.fillRect(0, 0, w, h); g.fillStyle = '#b8b2a4'; g.fillRect(0, 0, w, 1); g.fillRect(0, 0, 1, h); g.fillStyle = 'rgba(120,90,40,0.35)'; g.beginPath(); g.arc(40, 22, 9, 0, 7); g.fill(); });
      const M = { tile: K.mat({ map: tile }), wall: K.mat({ map: wallT }), ceil: K.mat({ map: ceilT }), vinyl: K.mat(0xa8141e), vinylD: K.mat(0x6a0c14), chrome: K.mat(0xc8ccd0), formica: K.mat(0xe0d6c0), wood: K.mat(0x5a3a22), steel: K.mat(0x8a8e92),
        dark: K.mat(0x1a1a1a), glass: new THREE.MeshBasicMaterial({ color: 0xa8c4d0, transparent: true, opacity: 0.35, depthWrite: false }), win: new THREE.MeshBasicMaterial({ color: 0xc8d8e0 }), lamp: new THREE.MeshBasicMaterial({ color: 0xfff6e0 }),
        coffee: K.mat({ color: 0x3a1e10, transparent: true, opacity: 0.85 }), pie: K.mat(0xc8902a), cream: K.mat(0xf4ecd8), grill: K.mat(0x2a2a2c), ply: K.mat(0xb08a58) };
      K.floor(0, 0, 18, 14, 0, M.tile, 1.0); K.ceil(0, 0, 18, 14, H, M.ceil, 1.2);
      K.wall(0, 0, 7.9, 0, H, M.wall); K.wall(10.1, 0, 18, 0, H, M.wall); K.box(9, 0, 2.3, 2.2, 0.2, H - 2.3, M.wall);   // south wall with the door
      K.wall(0, 14, 18, 14, H, M.wall); K.wall(0, 0, 0, 14, H, M.wall); K.wall(18, 0, 18, 14, H, M.wall);
      K.box(9, 0.05, 0, 2.0, 0.06, 2.3, M.glass); K.box(8.0, 0.05, 0, 0.08, 0.1, 2.3, M.chrome); K.box(10.0, 0.05, 0, 0.08, 0.1, 2.3, M.chrome);
      // windows (daylight glow) on south + east walls; one pane boarded (light decay)
      for (const u of [2.0, 4.6, 13.4, 16.0]) { const p = K.plane(u, 0.12, 1.75, 2.0, 1.3, M.win, Math.PI); p.material = M.win; }
      K.box(16.0, 0.16, 1.1, 2.0, 0.04, 1.3, M.ply);
      for (const v of [2.6, 5.4]) K.plane(17.88, v, 1.75, 2.0, 1.3, M.win, -Math.PI / 2);
      // booths: west wall x3, east wall x2 (benches, formica tables with chrome edge, napkin dispensers, ketchup)
      const booth = (u, v, along) => { const tw = 0.75, tl = 1.25;
        K.box(u, v, 0, along ? tl : tw, along ? tw : tl, 0.72, M.formica, { c: 'solid' }); K.box(u, v, 0.72, (along ? tl : tw) + 0.04, (along ? tw : tl) + 0.04, 0.03, M.chrome);
        K.box(u, v, 0, 0.12, 0.12, 0.72, M.chrome); K.box(u + 0.2, v + 0.1, 0.75, 0.1, 0.08, 0.14, M.chrome); K.cyl(u - 0.25, v - 0.15, 0.75, 0.03, 0.18, M.vinyl);
        for (const s of [-1, 1]) { const bu = along ? u : u + s * 0.85, bv = along ? v + s * 0.85 : v; K.box(bu, bv, 0, along ? tl + 0.2 : 0.55, along ? 0.55 : tl + 0.2, 0.45, M.vinyl, { c: 'seat', top: true });
          K.box(along ? bu : bu + s * 0.25, along ? bv + s * 0.25 : bv, 0.45, along ? tl + 0.2 : 0.14, along ? 0.14 : tl + 0.2, 0.75, M.vinylD, { c: 'solid' }); } };
      for (const v of [2.0, 4.8, 7.6]) booth(1.25, v, true);
      for (const v of [2.0, 4.8]) booth(16.75, v, true);
      // the counter (u 4.6..13.4 at v 7.4) + chrome stools
      K.box(9, 7.4, 0, 8.8, 0.7, 1.0, M.vinylD, { c: 'solid' }); K.box(9, 7.4, 1.0, 9.0, 0.85, 0.05, M.formica); K.box(9, 7.04, 0.1, 8.8, 0.04, 0.08, M.chrome); K.box(9, 7.04, 0.95, 8.8, 0.04, 0.05, M.chrome);
      for (let u = 5.2; u <= 12.9; u += 0.95) { K.cyl(u, 6.55, 0, 0.04, 0.72, M.chrome); K.cyl(u, 6.55, 0.72, 0.2, 0.08, M.vinyl, { c: true }); }
      // pie case + cake stand + napkins + sugar on the counter; Vlad Norton's cups stacked; the till + lotto dispenser at the east end
      K.box(5.6, 7.45, 1.05, 0.9, 0.5, 0.45, M.glass); K.box(5.6, 7.45, 1.05, 0.9, 0.5, 0.03, M.chrome); for (let k = 0; k < 3; k++) K.cyl(5.35 + k * 0.25, 7.45, 1.1, 0.1, 0.06, M.pie);
      K.cyl(7.2, 7.5, 1.05, 0.16, 0.18, M.cream, { r2: 0.05 }); K.cyl(7.2, 7.5, 1.23, 0.16, 0.02, M.chrome);
      const cupT = new THREE.TextureLoader().load('tex/tomhortons_cup.png'); cupT.colorSpace = THREE.SRGBColorSpace; const cupM = new THREE.MeshBasicMaterial({ map: cupT, side: THREE.DoubleSide });
      for (let k = 0; k < 5; k++) { const c = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.042, 0.16, 8, 1, true), cupM); K.add(c, 8.3 + (k % 3) * 0.14, 7.55, 1.13 + Math.floor(k / 3) * 0.15); }
      K.box(12.6, 7.4, 1.05, 0.45, 0.4, 0.25, M.dark); K.box(12.6, 7.3, 1.3, 0.4, 0.05, 0.12, K.mat(0x2a6a3a)); K.box(13.1, 7.5, 1.05, 0.3, 0.3, 0.35, K.mat(0x1a4a9a));   // till (green VFD) + lotto terminal
      // behind the counter: back counter with coffee warmers + pots, milkshake mixer, the smokes / lotto rack by the till
      K.box(9, 10.0, 0, 8.8, 0.6, 0.95, M.steel, { c: 'solid' });
      for (let k = 0; k < 4; k++) { K.box(7.0 + k * 0.5, 10.0, 0.95, 0.4, 0.3, 0.04, M.dark); K.cyl(7.0 + k * 0.5, 10.0, 0.99, 0.09, 0.2, M.coffee, { r2: 0.07 }); K.cyl(7.0 + k * 0.5, 10.0, 1.19, 0.07, 0.04, k % 2 ? K.mat(0xd86a1a) : M.dark); }   // regular + decaf pots
      K.box(10.4, 10.0, 0.95, 0.5, 0.35, 0.65, M.chrome); K.box(11.4, 10.05, 0.95, 0.25, 0.2, 0.5, K.mat(0x4aa0c0));
      { const smokes = canvasTex(128, 96, (g, w, h) => { g.fillStyle = '#2a2a2a'; g.fillRect(0, 0, w, h); const c = ['#c81818', '#f0f0f0', '#1a3a8a', '#e8c020', '#2a7a3a', '#d86a1a']; for (let j = 0; j < 6; j++) for (let i = 0; i < 8; i++) { g.fillStyle = c[(i + j) % 6]; g.fillRect(4 + i * 15, 4 + j * 15, 12, 12); if (Math.random() < 0.25) { g.fillStyle = '#111'; g.fillRect(4 + i * 15, 4 + j * 15, 12, 12); } } }, false);
        K.box(13.6, 10.25, 1.0, 1.8, 0.3, 1.4, M.dark); K.plane(13.6, 10.08, 1.7, 1.7, 1.25, K.mat({ map: smokes }), 0);
        const lotto = canvasTex(128, 48, (g, w, h) => { g.fillStyle = '#1a4a9a'; g.fillRect(0, 0, w, h); g.fillStyle = '#ffd040'; g.font = 'bold 18px Questrial'; g.fillText('LOTTO 6/49', 8, 22); g.fillStyle = '#fff'; g.font = '12px Questrial'; g.fillText('WESTERN 649 · SCRATCH', 8, 40); }, false);
        K.plane(13.6, 10.07, 2.6, 1.7, 0.5, K.mat({ map: lotto }), 0); }
      // kitchen pass wall (v 10.6) with the order window, menu board above, grill line behind
      K.wall(0, 10.6, 6.6, 10.6, H, M.wall); K.wall(11.4, 10.6, 18, 10.6, H, M.wall); K.box(9, 10.6, 0, 4.8, 0.2, 1.1, M.wall, { c: 'wall' }); K.box(9, 10.6, 1.9, 4.8, 0.2, H - 1.9, M.wall);
      K.box(9, 10.6, 1.1, 4.8, 0.45, 0.04, M.steel); for (let k = 0; k < 6; k++) K.box(7.1 + k * 0.7, 10.55, 1.75, 0.08, 0.01, 0.12, M.cream);   // ticket rail
      K.box(9, 10.65, 1.55, 0.4, 0.1, 0.35, K.mat(0xf0d070));   // heat-lamp glow
      { const menu = canvasTex(512, 192, (g, w, h) => { g.fillStyle = '#141414'; g.fillRect(0, 0, w, h); g.fillStyle = '#b8102c'; g.fillRect(0, 0, w, 30); g.fillStyle = '#f6f0e2'; g.font = 'bold 22px Questrial'; g.fillText("VLAD'S DINER  ·  VLAD NORTON'S COFFEE", 12, 22);
        g.font = '15px Questrial'; const L = [['DOUBLE DOUBLE', '2'], ['ICED CAPP', '3'], ['MAPLE DIP', '2'], ['VLADBITS (10)', '4'], ['BREAKFAST SANDWICH', '5']], R = [['HOT HAMBURGER PLATE', '9'], ['PEROGIES & SAUSAGE', '8'], ['CLUB HOUSE', '8'], ['PIE OF THE DAY', '4'], ['БОРЩ (ask)', '6']];
        L.forEach(([t, p], i) => { g.fillStyle = '#ffd040'; g.fillText(t, 14, 58 + i * 26); g.fillStyle = '#f6f0e2'; g.fillText('$' + p, 210, 58 + i * 26); });
        R.forEach(([t, p], i) => { g.fillStyle = i === 4 ? '#ff6a5a' : '#ffd040'; g.fillText(t, 262, 58 + i * 26); g.fillStyle = '#f6f0e2'; g.fillText('$' + p, 470, 58 + i * 26); });
        g.fillStyle = 'rgba(255,255,255,0.08)'; g.fillRect(300, 120, 120, 3); }, false);
        K.plane(9, 10.48, 2.6, 4.4, 1.1, K.mat({ map: menu }), 0); }
      // kitchen
      K.box(9, 12.6, 0, 4.4, 0.9, 0.9, M.steel, { c: 'solid' }); K.box(8.0, 12.6, 0.9, 2.0, 0.85, 0.06, M.grill); K.box(10.2, 12.6, 0.9, 1.0, 0.85, 0.3, M.dark);   // flat-top + fryer
      K.box(9, 12.9, 2.2, 4.8, 1.2, 0.6, M.steel); K.box(15.5, 13.2, 0, 1.4, 0.8, 2.0, M.steel, { c: 'solid' }); K.box(3, 13.2, 0, 2.6, 0.8, 1.0, M.steel, { c: 'solid' });   // hood, walk-in door, prep sink
      for (let k = 0; k < 3; k++) K.cyl(7.6 + k * 0.4, 12.5, 0.96, 0.1, 0.03, K.mat(0x7a4a2a));   // patties on the flat-top
      // pop fridge + chip rack (the gas-bar half) along the east wall
      K.box(17.5, 8.5, 0, 0.8, 2.2, 2.0, M.glass, { c: 'solid' }); for (let k = 0; k < 4; k++) K.box(17.5, 8.5, 0.3 + k * 0.45, 0.6, 2.0, 0.05, M.chrome); for (let k = 0; k < 12; k++) K.cyl(17.4, 7.6 + (k % 6) * 0.35, 0.36 + Math.floor(k / 6) * 0.45, 0.04, 0.12, [K.mat(0xc81818), K.mat(0x1a5a2a), K.mat(0x2a4a9a)][k % 3]);
      K.box(15.2, 8.9, 0, 0.5, 1.6, 1.4, M.chrome, { c: 'solid' }); for (let k = 0; k < 8; k++) K.box(15.2, 8.3 + (k % 4) * 0.38, 0.4 + Math.floor(k / 4) * 0.5, 0.3, 0.3, 0.38, [K.mat(0xe8c020), K.mat(0xc81818), K.mat(0x2a7a3a)][k % 3]);
      // ceiling lights: fluorescent troffers, one flickering (decay); a jukebox in the corner
      const tro = []; for (const [u, v] of [[3, 3.5], [9, 3.5], [15, 3.5], [3, 8.5], [9, 5.8], [15, 8.5]]) tro.push(K.box(u, v, H - 0.04, 1.2, 0.6, 0.03, M.lamp.clone()));
      d0.flick = tro[3];
      K.box(0.55, 12.6, 0, 0.6, 1.0, 1.6, K.mat(0x8a2a1a), { c: 'solid' }); K.box(0.6, 12.6, 1.0, 0.62, 0.8, 0.4, K.mat({ color: 0xffb040 }));
      return { spawn: [9, 2.1, Math.PI / 2], exits: [{ u: 9, v: 0.6, label: 'EXIT', sub: 'TO THE PUMPS' }], ceilZ: H };
    } });
  // ---------- people ----------
  const K = INT.kit(def), put = (g, u, v, yaw, o) => { const [x, y] = K.world(u, v); const n = life ? life.addNpc(g, x, y, Object.assign({ yaw }, o)) : g; Object.assign(n.userData, { zAbs: K.z(0), x, y }); n.position.copy(V(x, y, K.z(0))); n.rotation.y = yaw; def.g.attach?.(n); return n; };
  const vlad = put(vladPerson(), 9.4, 8.5, -Math.PI / 2, { role: 'vendor', vendor: { vlad: true, item: 'Double double', price: 2, menu: VLAD_MENU, menuName: "VLAD NORTON'S", who: 'vlad', lines: [] } });
  Object.assign(vlad.userData, { name: 'Vlad Norton', voice: 'vlad', neutral: true, noHostile: true });
  put(makePerson({ coat: 0x4a5a3a }), 1.3, 3.5, 0, { role: 'civ', idle: true, line: ["He's been here every day. Every single day.", "Coffee's good. Don't tell him."] });
  put(makePerson({ coat: 0x3a3a4a }), 16.75, 2.9, Math.PI, { role: 'civ', idle: true, line: ["Hot hamburger plate. Same as before the world ended.", "I come for the booth. The booth doesn't ask questions."] });
  put(makePerson({ coat: 0xf0f0ec, pants: 0x2a2a2a }), 9.6, 12.0, Math.PI / 2, { role: 'civ', idle: true, line: ["Order up. Nobody ordered. Still, order up.", "I'm the cook. Also the dishwasher. Also the cook."] });
  let t = 0;
  return { def, vlad, door, update(dt) { t += dt; if (def.flick && def.g.visible) def.flick.visible = !(Math.sin(t * 13) > 0.85 || (Math.sin(t * 0.7) > 0.95 && Math.sin(t * 31) > 0)); } };
}
