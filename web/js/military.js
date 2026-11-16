// Task Force Kestrel (fictional unit): base of operations on the Senator Sid Buckwold Bridge deck (east carriageway).
// PS2-grade kit, all original low-poly geometry with procedural canvas textures, merged per material:
//  · checkpoints at both ends: HESCO bastion lines with dirt fill + razor wire, F-shape jersey chicane (grindable),
//    guard booth on a sandbag skirt, raised boom gate, cones, signage
//  · 3 detailed Humvees (one with a gunner ring), ridge-pole canvas tents with sagging walls, guy ropes, stakes, door flaps
//  · helicopter (generic utility, no insignia) on a concrete skid pad with tie-down rings + straps, rotor tied fore/aft
//  · generator carts with cables run across the deck, fuel bladder in a berm, pallets of crates, tarp stacks, ammo cans
//  · comms mast (lattice) with dishes + guy wires and a radio shelter
//  · C.D.R.O. ("Centre for Disease Response & Overreach", parody agency) decon line: white tent, shower arch, hazmat bins,
//    folding tables, suits on a rack, cots + body bags, caution-taped lane
//  · mobile floodlight towers that light the deck at night, puddles, snow dust along the parapets, debris, civilian cars
//    pushed aside (militaryCars -> cars.js), steel railings + davit lamp posts on both carriageways, idling + patrolling soldiers
// The west part of the east carriageway stays a clear skate lane; colliders all get a zBot so Sask Cres underneath is untouched.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { V } from './world.js';
import { psxMaterial } from './psx.js';

const BW = 12.4;   // deck width (world.js: b.w + 1.4)
export function bridgeFns(S) {
  const br = (S.bridges || []).filter(b => /Buckwold/.test(b.n || ''));
  // east (northbound) carriageway = the one whose first point is further south
  br.sort((a, b) => a.pts[0][1] - b.pts[0][1]);
  const at = (b, y) => { const P = b.pts; for (let i = 0; i < P.length - 1; i++) if ((P[i][1] - y) * (P[i + 1][1] - y) <= 0) { const t = (y - P[i][1]) / (P[i + 1][1] - P[i][1] || 1); return { x: P[i][0] + (P[i + 1][0] - P[i][0]) * t, z: P[i][2] + (P[i + 1][2] - P[i][2]) * t, yaw: Math.atan2(P[i + 1][1] - P[i][1], P[i + 1][0] - P[i][0]) }; } return { x: P[0][0], z: P[0][2], yaw: Math.PI / 2 }; };
  const deck = (x, y) => { let best = null, bd = 1e9; for (const b of br) { const P = b.pts; for (let i = 0; i < P.length - 1; i++) { const a = P[i], c = P[i + 1], dx = c[0] - a[0], dy = c[1] - a[1], L2 = dx * dx + dy * dy || 1; let t = ((x - a[0]) * dx + (y - a[1]) * dy) / L2; t = Math.max(0, Math.min(1, t)); const px = a[0] + dx * t, py = a[1] + dy * t, d = Math.hypot(x - px, y - py); if (d < bd) { bd = d; best = a[2] + (c[2] - a[2]) * t; } } } return best; };
  return { br, at, deck, E: br[0], W: br[1] };
}

// civilian cars shoved against the parapets (fed to buildCars so they share the 2007 car models)
export function militaryCars(S) {
  const F = bridgeFns(S); if (!F.E) return [];
  const out = [], put = (b, y, u, rel, m, c) => { const a = F.at(b, y), sgn = Math.sign(Math.cos(a.yaw)) || 1; const deg = (a.yaw + rel) * 180 / Math.PI; out.push({ m, x: a.x + u, y, z: F.deck(a.x + u, y) + 0.02, a: deg, c, k: 'bridge' }); };
  if (F.W) { put(F.W, 615, -4.6, Math.PI + 0.18, 'sunfire', 'maroon'); put(F.W, 652, 4.7, Math.PI - 0.12, 'caravan', 'champagne'); put(F.W, 700, -4.5, Math.PI + 0.35, 'civic', 'navy'); put(F.W, 738, 4.6, 0.2, 'silverado', 'white'); put(F.W, 784, -4.6, Math.PI - 0.25, 'crownvic', 'black'); }
  put(F.E, 822, -4.4, 0.4, 'f150', 'darkgreen'); put(F.E, 594, -4.6, -0.3, 'civic', 'silver');
  return out;
}

export const KESTREL_NORTH = 812;
export function buildMilitary({ scene, S, col: COL, life, makePerson, DAY, T = {} }) {
  const F = bridgeFns(S); if (!F.E) return null; const { deck } = F;
  const col = { addBox: (x, y, sx, sy, a, o) => COL.addBox(x, y, sx, sy, a, Object.assign({ zBot: o.zTop - 4 }, o)) };
  const g = new THREE.Group(); g.name = 'military';
  const kit = new THREE.Group();               // everything static: baked + merged per material at the end
  let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647, rr = (a, b) => a + (b - a) * rnd();

  // ---------------- procedural textures ----------------
  const canvasTex = (w, h, draw, rep = true) => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; if (rep) t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 2; return t; };
  const noise = (x, w, h, a, n = 900, s = 2) => { for (let i = 0; i < n; i++) { const v = Math.floor(rr(-1, 1) * a); x.fillStyle = v > 0 ? `rgba(255,255,255,${v / 255})` : `rgba(0,0,0,${-v / 255})`; x.fillRect(rr(0, w), rr(0, h), rr(1, s + 1), rr(1, s + 1)); } };
  const blot = (x, w, h, col, n, r0, r1) => { for (let i = 0; i < n; i++) { const X = rr(0, w), Y = rr(0, h), R = rr(r0, r1), gr = x.createRadialGradient(X, Y, 0, X, Y, R); gr.addColorStop(0, col); gr.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = gr; x.fillRect(X - R, Y - R, 2 * R, 2 * R); } };
  // tent canvas: weave, seams, grime; bottom 18% of the texture is the mud/snow-splashed skirt (walls map v 0..1 bottom..eave)
  const canvasDraw = (base) => (x, w, h) => { x.fillStyle = base; x.fillRect(0, 0, w, h); for (let y = 0; y < h; y += 2) { x.fillStyle = 'rgba(0,0,0,0.05)'; x.fillRect(0, y, w, 1); } for (let i = 0; i < w; i += 3) { x.fillStyle = 'rgba(255,255,255,0.03)'; x.fillRect(i, 0, 1, h); }
    noise(x, w, h, 26, 1600); blot(x, w, h, 'rgba(40,36,20,0.22)', 10, 10, 40); for (const sx of [0, w / 2]) { x.fillStyle = 'rgba(0,0,0,0.22)'; x.fillRect(sx, 0, 3, h); x.fillStyle = 'rgba(255,255,255,0.08)'; x.fillRect(sx + 3, 0, 1, h); }
    const gr = x.createLinearGradient(0, h, 0, h * 0.78); gr.addColorStop(0, 'rgba(48,38,24,0.75)'); gr.addColorStop(1, 'rgba(48,38,24,0)'); x.fillStyle = gr; x.fillRect(0, h * 0.78, w, h * 0.22); };
  const TX = {
    olive: canvasTex(256, 256, canvasDraw('#6c7146')), oliveD: canvasTex(256, 256, canvasDraw('#575c39')), white: canvasTex(256, 256, canvasDraw('#dedbd2')),
    burlap: canvasTex(64, 64, (x, w, h) => { x.fillStyle = '#b6a47c'; x.fillRect(0, 0, w, h); for (let i = 0; i < w; i += 2) { x.fillStyle = 'rgba(60,45,20,0.18)'; x.fillRect(i, 0, 1, h); x.fillRect(0, i, w, 1); } noise(x, w, h, 40, 400, 1); blot(x, w, h, 'rgba(70,55,30,0.35)', 4, 6, 16); }),
    hesco: canvasTex(128, 128, (x, w, h) => { x.fillStyle = '#b9ab88'; x.fillRect(0, 0, w, h); noise(x, w, h, 30, 1500); blot(x, w, h, 'rgba(90,72,45,0.35)', 8, 8, 30);
      const gr = x.createLinearGradient(0, h, 0, h * 0.6); gr.addColorStop(0, 'rgba(60,48,30,0.6)'); gr.addColorStop(1, 'rgba(60,48,30,0)'); x.fillStyle = gr; x.fillRect(0, 0, w, h);
      x.strokeStyle = 'rgba(70,72,70,0.85)'; x.lineWidth = 1; for (let i = 0; i <= w; i += 10.6) { x.beginPath(); x.moveTo(i, 0); x.lineTo(i, h); x.stroke(); x.beginPath(); x.moveTo(0, i); x.lineTo(w, i); x.stroke(); }
      x.fillStyle = 'rgba(60,60,60,0.9)'; x.fillRect(0, 0, 3, h); x.fillRect(w - 3, 0, 3, h); }),
    dirt: canvasTex(128, 128, (x, w, h) => { x.fillStyle = '#5e4c36'; x.fillRect(0, 0, w, h); noise(x, w, h, 50, 2500, 3); blot(x, w, h, 'rgba(230,234,240,0.55)', 14, 3, 12); }),
    paint: canvasTex(128, 128, (x, w, h) => { x.fillStyle = '#5d6340'; x.fillRect(0, 0, w, h); noise(x, w, h, 18, 900); blot(x, w, h, 'rgba(90,75,50,0.35)', 10, 6, 26); for (let i = 0; i < 18; i++) { x.strokeStyle = 'rgba(200,200,180,0.12)'; x.beginPath(); const X = rr(0, w), Y = rr(0, h); x.moveTo(X, Y); x.lineTo(X + rr(-14, 14), Y + rr(-4, 4)); x.stroke(); } }),
    tire: canvasTex(64, 64, (x, w, h) => { x.fillStyle = '#1e1e1c'; x.fillRect(0, 0, w, h); for (let i = 0; i < w; i += 8) { x.fillStyle = '#2c2c2a'; x.fillRect(i, 0, 4, h); } noise(x, w, h, 20, 200, 1); }),
    glass: canvasTex(64, 64, (x, w, h) => { const gr = x.createLinearGradient(0, 0, w, h); gr.addColorStop(0, '#3a4650'); gr.addColorStop(0.5, '#1a2026'); gr.addColorStop(1, '#2a343c'); x.fillStyle = gr; x.fillRect(0, 0, w, h); x.fillStyle = 'rgba(255,255,255,0.12)'; x.beginPath(); x.moveTo(10, 0); x.lineTo(24, 0); x.lineTo(4, h); x.lineTo(-10, h); x.fill(); }),
    razor: canvasTex(128, 128, (x, w, h) => { x.clearRect(0, 0, w, h); x.strokeStyle = 'rgba(200,204,206,1)'; x.lineWidth = 2;
      for (let y = 4; y < h; y += 16) { x.beginPath(); for (let i = 0; i <= w; i += 4) x.lineTo(i, y + Math.sin(i / w * Math.PI * 2) * 6); x.stroke(); for (let i = 6; i < w; i += 14) { x.beginPath(); x.moveTo(i, y + Math.sin(i / w * Math.PI * 2) * 6 - 3); x.lineTo(i + 3, y + Math.sin(i / w * Math.PI * 2) * 6 + 3); x.stroke(); } } }, true),
    stripe: canvasTex(64, 16, (x, w, h) => { for (let i = 0; i < 4; i++) { x.fillStyle = i % 2 ? '#e8e4dc' : '#c42a20'; x.fillRect(i * 16, 0, 16, h); } }),
    cone: canvasTex(32, 64, (x, w, h) => { x.fillStyle = '#e8601a'; x.fillRect(0, 0, w, h); x.fillStyle = '#eeeeea'; x.fillRect(0, 22, w, 10); x.fillRect(0, 40, w, 6); noise(x, w, h, 20, 60, 1); }),
    tarp: canvasTex(128, 128, (x, w, h) => { x.fillStyle = '#3e4a34'; x.fillRect(0, 0, w, h); noise(x, w, h, 18, 800); for (let i = 0; i < 6; i++) { x.strokeStyle = 'rgba(0,0,0,0.25)'; x.beginPath(); x.moveTo(rr(0, w), 0); x.lineTo(rr(0, w), h); x.stroke(); } }),
    crate: canvasTex(128, 128, (x, w, h) => { x.fillStyle = '#64653e'; x.fillRect(0, 0, w, h); for (let y = 0; y < h; y += 21) { x.fillStyle = 'rgba(0,0,0,0.35)'; x.fillRect(0, y, w, 2); } noise(x, w, h, 22, 900); x.strokeStyle = 'rgba(30,30,20,0.6)'; x.lineWidth = 6; x.strokeRect(3, 3, w - 6, h - 6); x.fillStyle = 'rgba(235,230,200,0.75)'; x.font = 'bold 14px monospace'; x.fillText('TFK 07-114', 22, 58); x.fillText('RATIONS', 30, 78); }),
    wood: canvasTex(64, 64, (x, w, h) => { x.fillStyle = '#9a8460'; x.fillRect(0, 0, w, h); for (let y = 0; y < h; y += 3) { x.fillStyle = `rgba(60,40,20,${rr(0.05, 0.2)})`; x.fillRect(0, y, w, 1); } noise(x, w, h, 20, 200, 1); }),
    card: canvasTex(64, 64, (x, w, h) => { x.fillStyle = '#b39468'; x.fillRect(0, 0, w, h); x.fillStyle = 'rgba(0,0,0,0.25)'; x.fillRect(0, h / 2 - 2, w, 4); noise(x, w, h, 16, 200, 1); }),
    puddle: canvasTex(128, 128, (x, w, h) => { x.clearRect(0, 0, w, h); for (let i = 0; i < 7; i++) { const X = w / 2 + rr(-30, 30), Y = h / 2 + rr(-20, 20), R = rr(14, 34), gr = x.createRadialGradient(X, Y, 0, X, Y, R); gr.addColorStop(0, 'rgba(30,34,40,0.6)'); gr.addColorStop(0.75, 'rgba(30,34,40,0.45)'); gr.addColorStop(1, 'rgba(26,30,36,0)'); x.fillStyle = gr; x.fillRect(0, 0, w, h); }
      x.fillStyle = 'rgba(170,180,195,0.18)'; x.fillRect(30, 50, 60, 3); }, false),
    snow: canvasTex(256, 64, (x, w, h) => { x.clearRect(0, 0, w, h); for (let i = 0; i < 260; i++) { const X = rr(0, w), Y = rr(h * 0.15, h), R = rr(2, 10) * (Y / h), gr = x.createRadialGradient(X, Y, 0, X, Y, R); gr.addColorStop(0, 'rgba(236,240,246,0.9)'); gr.addColorStop(1, 'rgba(236,240,246,0)'); x.fillStyle = gr; x.fillRect(X - R, Y - R, 2 * R, 2 * R); } const gr = x.createLinearGradient(0, h, 0, h * 0.7); gr.addColorStop(0, 'rgba(236,240,246,0.8)'); gr.addColorStop(1, 'rgba(236,240,246,0)'); x.fillStyle = gr; x.fillRect(0, h * 0.7, w, h * 0.3); }),
    pad: canvasTex(256, 256, (x, w, h) => { x.fillStyle = '#8c8a84'; x.fillRect(0, 0, w, h); noise(x, w, h, 26, 3000, 2); blot(x, w, h, 'rgba(40,36,30,0.25)', 12, 10, 40);
      x.strokeStyle = '#d8b830'; x.lineWidth = 8; x.strokeRect(6, 6, w - 12, h - 12); x.strokeStyle = '#e8e4d8'; x.lineWidth = 7; x.beginPath(); x.arc(w / 2, h / 2, 92, 0, 7); x.stroke();
      x.fillStyle = '#e8e4d8'; x.fillRect(w / 2 - 44, h / 2 - 54, 18, 108); x.fillRect(w / 2 + 26, h / 2 - 54, 18, 108); x.fillRect(w / 2 - 26, h / 2 - 9, 52, 18); x.fillStyle = 'rgba(0,0,0,0.18)'; for (let i = 0; i < 4; i++) x.fillRect(rr(20, 200), rr(20, 200), rr(30, 70), 2); }, false),
    louver: canvasTex(64, 64, (x, w, h) => { x.fillStyle = '#5d6340'; x.fillRect(0, 0, w, h); for (let y = 6; y < h - 6; y += 6) { x.fillStyle = '#23251a'; x.fillRect(8, y, w - 16, 3); } noise(x, w, h, 16, 120, 1); }),
    yellow: canvasTex(64, 64, (x, w, h) => { x.fillStyle = '#d8b628'; x.fillRect(0, 0, w, h); noise(x, w, h, 20, 200, 1); x.fillStyle = 'rgba(0,0,0,0.25)'; x.fillRect(0, 10, w, 3); x.fillRect(0, 50, w, 3); }),
  };
  // signs: drawn now with the fallback font, redrawn once Questrial is ready
  const sign = (w, h, draw) => { const t = canvasTex(w, h, draw, false); document.fonts?.ready.then(() => { const c = t.image, x = c.getContext('2d'); x.clearRect(0, 0, w, h); draw(x, w, h); t.needsUpdate = true; }); return t; };
  const trefoil = (x, cx, cy, s) => { x.fillStyle = '#111'; for (let k = 0; k < 3; k++) { const a = -Math.PI / 2 + k * 2 * Math.PI / 3; x.beginPath(); x.arc(cx + Math.cos(a) * s, cy + Math.sin(a) * s, s, 0, 7); x.fill(); }
    x.fillStyle = '#f0d020'; for (let k = 0; k < 3; k++) { const a = -Math.PI / 2 + k * 2 * Math.PI / 3; x.beginPath(); x.arc(cx + Math.cos(a) * s * 1.38, cy + Math.sin(a) * s * 1.38, s * 0.62, 0, 7); x.fill(); }
    x.beginPath(); x.arc(cx, cy, s * 0.42, 0, 7); x.fill(); x.fillStyle = '#111'; x.beginPath(); x.arc(cx, cy, s * 0.24, 0, 7); x.fill(); };
  const SG = {
    checkpoint: sign(360, 140, (x, w, h) => { x.fillStyle = '#e8e4d8'; x.fillRect(0, 0, w, h); x.fillStyle = '#b02018'; x.fillRect(0, 0, w, 44); x.fillStyle = '#fff'; x.font = 'bold 30px Questrial'; x.textAlign = 'center'; x.fillText('MILITARY CHECKPOINT', w / 2, 32); x.fillStyle = '#222'; x.font = '22px Questrial'; x.fillText('TASK FORCE KESTREL', w / 2, 76); x.font = 'bold 26px Questrial'; x.fillText('HALT · DEADLY FORCE AUTHORIZED', w / 2, 116); x.strokeStyle = '#222'; x.lineWidth = 4; x.strokeRect(2, 2, w - 4, h - 4); }),
    bio: sign(160, 200, (x, w, h) => { x.fillStyle = '#f0d020'; x.fillRect(0, 0, w, h); trefoil(x, w / 2, 70, 24); x.fillStyle = '#111'; x.textAlign = 'center'; x.font = 'bold 26px Questrial'; x.fillText('C.D.R.O.', w / 2, 140); x.font = '11px Questrial'; x.fillText('Centre for Disease', w / 2, 160); x.fillText('Response & Overreach', w / 2, 174); x.strokeStyle = '#111'; x.lineWidth = 6; x.strokeRect(3, 3, w - 6, h - 6); }),
    decon: sign(240, 160, (x, w, h) => { x.fillStyle = '#f2f0ea'; x.fillRect(0, 0, w, h); x.fillStyle = '#1a3a8a'; x.fillRect(0, 0, w, 50); x.fillStyle = '#fff'; x.textAlign = 'center'; x.font = 'bold 30px Questrial'; x.fillText('DECON', w / 2, 36); x.fillStyle = '#111'; x.font = 'bold 20px Questrial'; x.fillText('ENTRY →', w / 2, 82); x.font = '15px Questrial'; x.fillText('REMOVE OUTER CLOTHING', w / 2, 112); x.fillText('ALL CIVILIANS · NO EXCEPTIONS', w / 2, 136); }),
    fuel: sign(200, 90, (x, w, h) => { x.fillStyle = '#c42a20'; x.fillRect(0, 0, w, h); x.fillStyle = '#fff'; x.textAlign = 'center'; x.font = 'bold 34px Questrial'; x.fillText('JP-8 FUEL', w / 2, 42); x.font = 'bold 18px Questrial'; x.fillText('NO SMOKING · NO OPEN FLAME', w / 2, 74); }),
    slow: sign(160, 160, (x, w, h) => { x.fillStyle = '#d02a20'; x.beginPath(); for (let k = 0; k < 8; k++) { const a = Math.PI / 8 + k * Math.PI / 4; x.lineTo(w / 2 + Math.cos(a) * 78, h / 2 + Math.sin(a) * 78); } x.fill(); x.fillStyle = '#fff'; x.textAlign = 'center'; x.font = 'bold 44px Questrial'; x.fillText('STOP', w / 2, h / 2 + 16); }),
    tfk: sign(256, 128, (x, w, h) => { x.fillStyle = '#4e5434'; x.fillRect(0, 0, w, h); x.fillStyle = '#e8e2c8'; x.textAlign = 'center'; x.font = 'bold 34px Questrial'; x.fillText('KESTREL BASE', w / 2, 52); x.font = '18px Questrial'; x.fillText('TF KESTREL · 3RD COY', w / 2, 84); x.fillText('ALL VISITORS REPORT TO GATE', w / 2, 110); }),
  };

  // ---------------- materials ----------------
  const mats = new Map(); const PM = (key, o) => { if (!mats.has(key)) mats.set(key, psxMaterial(o)); return mats.get(key); };
  const M = {
    olive: PM('olive', { map: TX.olive, side: THREE.DoubleSide, snow: 1 }), oliveD: PM('oliveD', { map: TX.oliveD, side: THREE.DoubleSide, snow: 1 }), white: PM('white', { map: TX.white, side: THREE.DoubleSide, snow: 1 }),
    burlap: PM('burlap', { map: TX.burlap, snow: 1 }), burlapD: PM('burlapD', { map: TX.burlap, tint: 0xb8b0a0, snow: 1 }), hesco: PM('hesco', { map: TX.hesco }), dirt: PM('dirt', { map: TX.dirt }),
    paint: PM('paint', { map: TX.paint, snow: 1 }), tire: PM('tire', { map: TX.tire }), glass: PM('glass', { map: TX.glass }), dark: PM('dark', { map: T.steel, tint: 0x3a3c3a }), steel: PM('steel', { map: T.steel, tint: 0x9a9c9e }),
    razor: PM('razor', { map: TX.razor, alphaTest: 0.5, side: THREE.DoubleSide }), stripe: PM('stripe', { map: TX.stripe }), cone: PM('cone', { map: TX.cone }), tarp: PM('tarp', { map: TX.tarp, snow: 1, side: THREE.DoubleSide }),
    crate: PM('crate', { map: TX.crate, snow: 1 }), wood: PM('wood', { map: TX.wood }), card: PM('card', { map: TX.card }), jersey: PM('jersey', { map: T.jersey || T.concrete, tint: 0xe0dcd4 }), conc: PM('conc', { map: TX.pad }),
    rope: PM('rope', { tint: 0xb8ac88 }), cable: PM('cable', { tint: 0x1c1c1a }), red: PM('red', { tint: 0xb82a20 }), yellow: PM('yellow', { map: TX.yellow }), blue: PM('blue', { tint: 0x2a4a9a }), orange: PM('orange', { tint: 0xd86a20 }),
    plastic: PM('plastic', { tint: 0xe8e6e0 }), black: PM('black', { tint: 0x161616 }), hm: PM('hm', { map: TX.paint, tint: 0xd0d4c0, snow: 1 }), louver: PM('louver', { map: TX.louver }), cot: PM('cot', { tint: 0x5a6a48 }),
    caution: PM('caution', { map: T.caution, tint: 0xffffff, side: THREE.DoubleSide }), bag: PM('bag', { tint: 0x1c1e1c }), steelD: PM('steelD', { map: T.steel, tint: 0x6a6c6a }),
  };
  const signMat = (t) => { const m = psxMaterial({ map: t, side: THREE.DoubleSide }); m.userData.sign = true; return m; };
  for (const k of Object.keys(SG)) M['sg_' + k] = signMat(SG[k]);

  // ---------------- geometry helpers (local three coords: x fwd, y up, z right) ----------------
  const uvScale = (geo, s) => { const uv = geo.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * s[0], uv.getY(i) * s[1]); return geo; };
  const boxGeo = (w, h, d, tile = 1) => { const geo = new THREE.BoxGeometry(w, h, d), uv = geo.attributes.uv; if (!tile) return geo; const dims = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]]; for (let f = 0; f < 6; f++) for (let k = 0; k < 4; k++) { const i = f * 4 + k; uv.setXY(i, uv.getX(i) * dims[f][0] / tile, uv.getY(i) * dims[f][1] / tile); } return geo; };
  const add = (par, geo, mat, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.rotation.set(rx, ry, rz); par.add(m); return m; };
  const B = (par, mat, w, h, d, x, y, z, ry = 0, rz = 0, rx = 0, tile = 1) => add(par, boxGeo(w, h, d, mat.userData.sign ? 0 : tile), mat, x, y, z, rx, ry, rz);
  const C = (par, mat, rt, rb, h, x, y, z, seg = 10, rx = 0, ry = 0, rz = 0, open = false) => add(par, new THREE.CylinderGeometry(rt, rb, h, seg, 1, open), mat, x, y, z, rx, ry, rz);
  const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _q = new THREE.Quaternion(), UP = new THREE.Vector3(0, 1, 0);
  const beam = (par, mat, p, q, r = 0.03, seg = 4) => { _a.set(...p); _b.set(...q); const L = _a.distanceTo(_b); if (L < 1e-4) return; const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, L, seg, 1, true), mat); m.position.copy(_a).add(_b).multiplyScalar(0.5); _q.setFromUnitVectors(UP, _b.clone().sub(_a).normalize()); m.quaternion.copy(_q); par.add(m); return m; };
  const tube = (par, mat, pts, r = 0.03, seg = 4) => { const cv = new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(...p))); add(par, new THREE.TubeGeometry(cv, Math.max(4, pts.length * 6), r, seg, false), mat); };
  // deck placement: u = metres right (east) of the carriageway centreline, rel = yaw relative to the deck direction
  const place = (obj, u, y, rel = 0, dz = 0, cw = F.E) => { const a = F.at(cw, y), sx = Math.sin(a.yaw), cx = Math.cos(a.yaw); const x = a.x + u * sx, yy = y - u * cx; obj.position.copy(V(x, yy, deck(x, yy) + dz)); obj.rotation.y = a.yaw + rel; kit.add(obj); return { x, y: yy, z: deck(x, yy), yaw: a.yaw + rel }; };
  const mapXY = (u, y, cw = F.E) => { const a = F.at(cw, y); return [a.x + u * Math.sin(a.yaw), y - u * Math.cos(a.yaw)]; };
  const colBox = (u, y, sx, sy, rel, h, kind = 'box', cw = F.E) => { const a = F.at(cw, y), [x, yy] = mapXY(u, y, cw); col.addBox(x, yy, sx, sy, a.yaw + rel, { zTop: deck(x, yy) + h, kind }); };   // sx = along-deck length, sy = across

  // ---------------- kit pieces ----------------
  function sandbag(par, mat, x, y, z, ry) { const geo = new THREE.BoxGeometry(0.56, 0.15, 0.32, 3, 1, 2), p = geo.attributes.position;
    for (let i = 0; i < p.count; i++) { const fx = Math.abs(p.getX(i)) / 0.28, fz = Math.abs(p.getZ(i)) / 0.16, k = Math.pow(Math.max(fx, fz * 0.8), 3); p.setY(i, p.getY(i) * (1 - 0.55 * k)); p.setX(i, p.getX(i) * (1 - 0.06 * fz)); }
    geo.computeVertexNormals(); uvScale(geo, [1.5, 1.5]); add(par, geo, mat, x, y, z, 0, ry, rr(-0.03, 0.03)); }
  function sandbagWall(len, rows, deep = 2) { const o = new THREE.Group(); for (let r = 0; r < rows; r++) for (let d = 0; d < deep; d++) { const off = (r % 2) * 0.28; for (let s = -len / 2 + 0.28 + off; s < len / 2 - 0.2; s += 0.57) sandbag(o, rnd() < 0.5 ? M.burlap : M.burlapD, s + rr(-0.03, 0.03), 0.075 + r * 0.14, (d - (deep - 1) / 2) * 0.33 - r * 0.012, rr(-0.06, 0.06)); }
    for (let s = -len / 2 + 0.4; s < len / 2; s += 0.9) sandbag(o, M.burlap, s, 0.075 + rows * 0.14, 0, rr(-0.1, 0.1)); return o; }
  function hescoRow(n, h = 1.37, unit = 1.06, wire = true) { const o = new THREE.Group(); for (let i = 0; i < n; i++) { const x = (i - (n - 1) / 2) * unit; B(o, M.hesco, unit - 0.02, h, unit - 0.02, x, h / 2, 0, rr(-0.012, 0.012)); B(o, M.dirt, unit - 0.1, 0.06, unit - 0.1, x, h - 0.05, 0); }
    if (wire) { const L = n * unit, geo = new THREE.CylinderGeometry(0.36, 0.36, L, 10, 1, true); uvScale(geo, [2, L / 0.6]); add(o, geo, M.razor, 0, h + 0.33, 0, 0, 0, Math.PI / 2); const g2 = new THREE.CylinderGeometry(0.3, 0.3, L, 8, 1, true); uvScale(g2, [2, L / 0.45]); add(o, g2, M.razor, 0, h + 0.3, 0.02, 0.4, 0, Math.PI / 2);
      for (let i = 0; i <= n; i += 2) beam(o, M.steelD, [(i - n / 2) * unit, h - 0.1, 0], [(i - n / 2) * unit, h + 0.75, 0], 0.025); }
    return o; }
  function razorRun(L, r = 0.42) { const o = new THREE.Group(), geo = new THREE.CylinderGeometry(r, r, L, 10, 1, true); uvScale(geo, [2, L / 0.6]); add(o, geo, M.razor, 0, r, 0, 0, 0, Math.PI / 2); const g2 = new THREE.CylinderGeometry(r * 0.85, r * 0.85, L, 8, 1, true); uvScale(g2, [2, L / 0.5]); add(o, g2, M.razor, 0, r * 0.95, 0, 0.5, 0, Math.PI / 2);
    for (let s = -L / 2; s <= L / 2; s += 3) beam(o, M.steelD, [s, 0, -0.1], [s, 1.0, 0.1], 0.02); return o; }
  const jerseyGeo = (() => { const sh = new THREE.Shape([[-0.3, 0], [0.3, 0], [0.3, 0.08], [0.12, 0.33], [0.075, 0.81], [-0.075, 0.81], [-0.12, 0.33], [-0.3, 0.08]].map(p => new THREE.Vector2(...p))); const geo = new THREE.ExtrudeGeometry(sh, { depth: 3.0, bevelEnabled: false }); geo.translate(0, 0, -1.5); uvScale(geo, [0.8, 0.8]); return geo; })();
  function jersey(par, x, z, ry) { const m = add(par, jerseyGeo, M.jersey, x, 0, z, 0, ry + Math.PI / 2, 0); return m; }   // long axis along local x after the turn
  function cone(par, x, z, tip = false) { const o = new THREE.Group(); C(o, M.cone, 0.03, 0.16, 0.66, 0, 0.36, 0, 10); B(o, M.black, 0.38, 0.04, 0.38, 0, 0.02, 0); o.position.set(x, 0, z); if (tip) { o.rotation.z = Math.PI / 2 - 0.25; o.position.y = 0.16; } par.add(o); return o; }
  function crateStack(par, x, z, n = 6) { const o = new THREE.Group(); // pallet + crates + strapping
    for (const s of [-0.5, 0, 0.5]) B(o, M.wood, 1.2, 0.1, 0.1, 0, 0.05, s); for (let k = 0; k < 7; k++) B(o, M.wood, 0.1, 0.03, 1.1, -0.54 + k * 0.18, 0.115, 0);
    for (let k = 0; k < n; k++) { const ix = k % 2, iz = Math.floor(k / 2) % 2, iy = Math.floor(k / 4); B(o, M.crate, 0.56, 0.5, 0.54, -0.29 + ix * 0.58 + rr(-0.02, 0.02), 0.38 + iy * 0.51, -0.28 + iz * 0.56, rr(-0.05, 0.05), 0, 0, 0.56); }
    const h = 0.13 + Math.ceil(n / 4) * 0.51; for (const s of [-0.3, 0.3]) { B(o, M.black, 1.2, 0.015, 0.03, 0, h, s); B(o, M.black, 0.03, h - 0.12, 0.015, 0.6, 0.12 + (h - 0.12) / 2, s); B(o, M.black, 0.03, h - 0.12, 0.015, -0.6, 0.12 + (h - 0.12) / 2, s); }
    o.position.set(x, 0, z); par.add(o); return o; }
  function tarpStack(par, x, z) { const o = new THREE.Group(); B(o, M.crate, 1.8, 1.0, 1.1, 0, 0.5, 0); const geo = new THREE.BoxGeometry(1.95, 1.05, 1.25, 6, 3, 4), p = geo.attributes.position; for (let i = 0; i < p.count; i++) { if (p.getY(i) < 0.4) p.setX(i, p.getX(i) * (1 + 0.05 * Math.sin(p.getZ(i) * 9))); p.setY(i, p.getY(i) - 0.05 * Math.sin(p.getX(i) * 3) * (p.getY(i) > 0.4 ? 1 : 0)); } geo.computeVertexNormals(); uvScale(geo, [2, 2]); add(o, geo, M.tarp, 0, 0.55, 0);
    for (const s of [-0.6, 0.6]) beam(o, M.rope, [s, 1.08, -0.63], [s, 0.02, -0.9], 0.012); o.position.set(x, 0, z); par.add(o); return o; }
  function ammoCans(par, x, z) { for (let k = 0; k < 4; k++) { const o = new THREE.Group(); B(o, M.paint, 0.3, 0.19, 0.15, 0, 0.095, 0); B(o, M.dark, 0.12, 0.02, 0.03, 0, 0.2, 0); o.position.set(x + (k % 2) * 0.32, Math.floor(k / 2) * 0.2, z); o.rotation.y = rr(-0.1, 0.1); par.add(o); } }
  function mreBoxes(par, x, z, n = 5) { for (let k = 0; k < n; k++) B(par, M.card, 0.45, 0.28, 0.35, x + (k % 2) * 0.47 + rr(-0.03, 0.03), 0.14 + Math.floor(k / 2) * 0.28, z + rr(-0.03, 0.03), rr(-0.15, 0.15)); }

  // Humvee: x forward, 4.6 x 2.18 x 1.83
  function humvee(turret = false) { const o = new THREE.Group(), P = M.paint;
    B(o, P, 4.5, 0.5, 2.1, 0, 0.8, 0); B(o, M.dark, 4.0, 0.25, 1.6, 0, 0.45, 0);
    const hood = B(o, P, 1.55, 0.2, 2.06, 1.42, 1.13, 0, 0, -0.07); B(o, M.louver, 0.7, 0.03, 0.9, 1.35, 1.25, 0, 0, -0.07);
    for (const sz of [-1, 1]) for (const sx of [-1.45, 1.55]) { B(o, P, 1.05, 0.12, 0.34, sx, 1.08, sz * 0.92); B(o, P, 1.05, 0.3, 0.06, sx, 0.98, sz * 1.08); }
    B(o, M.louver, 0.08, 0.5, 1.4, 2.25, 0.86, 0); for (const sz of [-0.62, 0.62]) { const l = B(o, PM('hl', { tint: 0xfff4d0 }), 0.04, 0.14, 0.18, 2.3, 1.02, sz); }
    B(o, M.dark, 0.18, 0.18, 2.24, 2.3, 0.6, 0); for (const sz of [-0.5, 0.5]) beam(o, M.dark, [2.38, 0.6, sz], [2.4, 1.05, sz], 0.025); beam(o, M.dark, [2.4, 1.05, -0.5], [2.4, 1.05, 0.5], 0.025);
    B(o, P, 1.95, 0.72, 2.02, -0.15, 1.55, 0); B(o, P, 2.0, 0.06, 2.08, -0.15, 1.93, 0);
    for (const sz of [-0.48, 0.48]) B(o, M.glass, 0.04, 0.5, 0.86, 0.86, 1.6, sz, 0, 0.14); B(o, P, 0.06, 0.55, 0.08, 0.86, 1.6, 0, 0, 0.14);
    for (const sz of [-1, 1]) { for (const sx of [0.35, -0.6]) { B(o, M.glass, 0.7, 0.42, 0.03, sx, 1.65, sz * 1.015); B(o, M.dark, 0.02, 0.95, 0.02, sx - 0.42, 1.25, sz * 1.03); } B(o, M.dark, 0.12, 0.03, 0.03, 0.15, 1.3, sz * 1.06); B(o, M.dark, 0.06, 0.2, 0.14, 0.9, 1.75, sz * 1.15); beam(o, M.dark, [0.88, 1.7, sz * 1.0], [0.88, 1.7, sz * 1.1], 0.015); }
    B(o, P, 1.3, 0.5, 2.06, -1.65, 1.25, 0); const cov = B(o, M.olive, 1.35, 0.42, 2.0, -1.68, 1.68, 0); B(o, M.dark, 0.16, 0.16, 2.24, -2.3, 0.62, 0);
    for (const sz of [-0.75, 0.75]) B(o, PM('tail', { tint: 0x8a1a14 }), 0.03, 0.12, 0.1, -2.32, 1.0, sz);
    for (let k = 0; k < 2; k++) B(o, M.paint, 0.12, 0.42, 0.3, -2.36, 1.25, -0.6 + k * 0.34);   // jerry cans
    beam(o, M.black, [-2.0, 1.95, 0.9], [-2.1, 4.2, 0.95], 0.008);
    for (const sx of [-1.5, 1.6]) for (const sz of [-1, 1]) { C(o, M.tire, 0.46, 0.46, 0.36, sx, 0.46, sz * 0.92, 12, Math.PI / 2); C(o, M.paint, 0.24, 0.24, 0.38, sx, 0.46, sz * 0.93, 8, Math.PI / 2); C(o, M.dark, 0.06, 0.06, 0.42, sx, 0.46, sz * 0.93, 6, Math.PI / 2); }
    if (turret) { C(o, M.dark, 0.5, 0.5, 0.14, -0.2, 2.02, 0, 12); for (const a of [-0.5, 0, 0.5]) B(o, P, 0.05, 0.55, 0.5, -0.2 + Math.cos(a) * 0.5, 2.35, Math.sin(a) * 0.5, -a); C(o, M.black, 0.03, 0.03, 1.1, 0.35, 2.35, 0, 6, 0, 0, Math.PI / 2); B(o, M.black, 0.4, 0.14, 0.14, -0.05, 2.35, 0); B(o, M.paint, 0.2, 0.12, 0.14, -0.05, 2.22, 0.25); }
    o.name = 'humvee'; return o; }

  // ridge-pole wall tent: length L (x), width W (z), eave he, ridge hr; frames every ~L/2; sagging roof/walls; guy ropes + stakes; door flap on +x
  function ridgeTent(L, W, he, hr, mat, doorOpen = true, ropeOut = 0.95) { const o = new THREE.Group(), nf = Math.max(2, Math.round(L / 3)), pos = [], uvs = [];
    const frames = [...Array(nf + 1)].map((_, i) => -L / 2 + i * L / nf), sag = (x) => { let d = 1e9; for (const f of frames) d = Math.min(d, Math.abs(x - f)); return Math.sin(Math.min(1, d / (L / nf / 2)) * Math.PI / 2); };
    const quad = (a, b, c, d, ua, ub, uc, ud) => { pos.push(...a, ...b, ...c, ...a, ...c, ...d); uvs.push(...ua, ...ub, ...uc, ...ua, ...uc, ...ud); };
    const NX = nf * 4, NR = 4, NW = 3, flare = 0.18;
    for (const s of [-1, 1]) {
      const roof = (i, j) => { const x = -L / 2 + L * i / NX, t = j / NR, k = sag(x) * Math.sin(t * Math.PI) * (1 - 0.3 * t); return [x, he + (hr - he) * t - 0.13 * k, s * (W / 2) * (1 - t) - s * 0.04 * k]; };
      const wall = (i, j) => { const x = -L / 2 + L * i / NX, t = j / NW, k = sag(x) * Math.sin(t * Math.PI); return [x, he * t, s * (W / 2 + flare * (1 - t)) - s * 0.09 * k]; };
      const slope = Math.hypot(W / 2, hr - he);
      for (let i = 0; i < NX; i++) for (let j = 0; j < NR; j++) { const a = roof(i, j), b = roof(i + 1, j), c = roof(i + 1, j + 1), d = roof(i, j + 1), u0 = (-L / 2 + L * i / NX) / 1.6, u1 = (-L / 2 + L * (i + 1) / NX) / 1.6, v0 = 0.3 + slope * j / NR / 1.6, v1 = 0.3 + slope * (j + 1) / NR / 1.6; s > 0 ? quad(a, b, c, d, [u0, v0], [u1, v0], [u1, v1], [u0, v1]) : quad(a, d, c, b, [u0, v0], [u0, v1], [u1, v1], [u1, v0]); }
      for (let i = 0; i < NX; i++) for (let j = 0; j < NW; j++) { const a = wall(i, j), b = wall(i + 1, j), c = wall(i + 1, j + 1), d = wall(i, j + 1), u0 = (-L / 2 + L * i / NX) / 1.6, u1 = (-L / 2 + L * (i + 1) / NX) / 1.6, v0 = j / NW * 0.95, v1 = (j + 1) / NW * 0.95; s > 0 ? quad(a, d, c, b, [u0, v0], [u0, v1], [u1, v1], [u1, v0]) : quad(a, b, c, d, [u0, v0], [u1, v0], [u1, v1], [u0, v1]); }
    }
    for (const e of [-1, 1]) { const x = e * L / 2, A = [x, 0, -(W / 2 + flare)], Bp = [x, 0, W / 2 + flare], Cp = [x, he, W / 2], D = [x, hr, 0], E = [x, he, -W / 2]; const uv = p => [p[2] / 1.6, p[1] / he * 0.95];
      const tri = (a, b, c) => { if (e > 0) { pos.push(...a, ...b, ...c); uvs.push(...uv(a), ...uv(b), ...uv(c)); } else { pos.push(...a, ...c, ...b); uvs.push(...uv(a), ...uv(c), ...uv(b)); } };
      tri(A, Bp, Cp); tri(A, Cp, E); tri(E, Cp, D); }
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2)); geo.computeVertexNormals(); add(o, geo, mat);
    // door on +x end: dark opening, flap rolled up (open) or hanging with a centre slit (closed)
    const dw = 1.3, dh = Math.min(2.0, he + 0.45);
    if (doorOpen) { B(o, M.black, 0.02, dh, dw, L / 2 + 0.012, dh / 2, 0); C(o, mat, 0.11, 0.11, dw + 0.15, L / 2 + 0.08, dh + 0.06, 0, 8, Math.PI / 2); for (const s of [-0.5, 0.5]) beam(o, M.rope, [L / 2 + 0.05, dh + 0.18, s], [L / 2 + 0.08, dh - 0.06, s], 0.01); }
    else { B(o, mat, 0.03, dh, dw, L / 2 + 0.02, dh / 2, 0); B(o, M.black, 0.035, dh * 0.95, 0.025, L / 2 + 0.025, dh / 2, 0); for (let k = 0; k < 4; k++) B(o, M.black, 0.035, 0.03, 0.18, L / 2 + 0.025, 0.4 + k * 0.45, 0); }
    // poles: ridge + eave ends poke out; uprights visible at the door
    C(o, M.dark, 0.035, 0.035, L + 0.5, 0, hr + 0.03, 0, 6, 0, 0, Math.PI / 2); for (const s of [-1, 1]) C(o, M.dark, 0.03, 0.03, L + 0.3, 0, he + 0.02, s * W / 2, 6, 0, 0, Math.PI / 2);
    for (const e of [-1, 1]) C(o, M.dark, 0.035, 0.035, hr, e * (L / 2 + 0.2), hr / 2, 0, 6);
    // guy ropes + stakes at each frame, both sides; ridge lines at the ends
    const stake = (x, z) => { B(o, M.steelD, 0.04, 0.3, 0.04, x, 0.1, z, 0, 0, z > 0 ? -0.35 : 0.35); };
    for (const f of frames) for (const s of [-1, 1]) { const sx = f, sz = s * (W / 2 + ropeOut); beam(o, M.rope, [f, he + 0.02, s * W / 2], [sx, 0.15, sz], 0.012); stake(sx, sz); B(o, M.burlap, 0.5, 0.14, 0.3, f + 0.4 * (rnd() - 0.5), 0.07, s * (W / 2 + flare + 0.12), rr(-0.3, 0.3)); }
    for (const e of [-1, 1]) { const sx = e * (L / 2 + 1.6); beam(o, M.rope, [e * (L / 2 + 0.2), hr, 0], [sx, 0.15, 0], 0.012); stake(sx, 0.01); }
    o.name = 'tent'; return o; }

  // helicopter (generic utility, no insignia), x forward
  function helicopter() { const o = new THREE.Group(), H = M.hm;
    B(o, H, 3.4, 1.7, 2.3, 0.2, 1.45, 0); B(o, H, 2.6, 0.5, 2.0, 0.0, 0.45 + 0.1, 0);
    const nose = new THREE.Mesh(new THREE.SphereGeometry(1, 14, 10), M.glass); nose.scale.set(1.35, 0.95, 1.12); nose.position.set(1.85, 1.62, 0); o.add(nose);
    const chin = new THREE.Mesh(new THREE.SphereGeometry(1, 14, 8, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), H); chin.scale.set(1.4, 0.75, 1.15); chin.position.set(1.8, 1.25, 0); o.add(chin);
    B(o, H, 0.08, 1.0, 0.06, 2.55, 1.7, 0, 0, 0.6); for (const s of [-1, 1]) B(o, H, 1.5, 0.06, 0.06, 1.9, 2.05, s * 0.55, 0, 0.2);
    for (const s of [-1, 1]) { B(o, M.black, 1.4, 1.2, 0.03, -0.2, 1.4, s * 1.16); B(o, H, 1.45, 1.25, 0.05, -1.25, 1.42, s * 1.2); B(o, M.glass, 0.5, 0.45, 0.04, 1.0, 1.75, s * 1.16); B(o, M.dark, 0.02, 1.0, 0.04, 0.55, 1.4, s * 1.17); }
    B(o, H, 2.4, 0.6, 1.3, -0.5, 2.6, 0); B(o, M.louver, 1.0, 0.04, 1.0, -0.6, 2.92, 0); C(o, M.dark, 0.2, 0.24, 0.6, -1.9, 2.65, 0, 10, 0, 0, Math.PI / 2); C(o, M.dark, 0.13, 0.13, 0.55, 0.0, 3.1, 0, 8);
    const boom = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.48, 7.2, 10), H); boom.rotation.z = Math.PI / 2 - 0.04; boom.position.set(-4.9, 2.05, 0); o.add(boom);
    const fin = B(o, H, 1.1, 1.7, 0.1, -8.35, 2.85, 0, 0, -0.45); B(o, H, 0.6, 0.05, 2.4, -6.6, 2.1, 0);
    { const tr = new THREE.Group(); tr.name = 'heliTailRotor'; tr.position.set(-8.6, 3.0, 0.16); for (const a of [0, Math.PI / 2]) B(tr, M.dark, 0.14, 2.5, 0.03, 0, 0, 0, 0, a); C(tr, M.dark, 0.08, 0.08, 0.12, 0, 0, 0, 8, Math.PI / 2); o.userData.tail = tr; }
    for (const s of [-1, 1]) { C(o, M.dark, 0.05, 0.05, 4.2, 0.1, 0.06, s * 1.28, 8, 0, 0, Math.PI / 2); beam(o, M.dark, [2.2, 0.06, s * 1.28], [2.55, 0.32, s * 1.28], 0.05, 6); for (const x of [-0.9, 0.9]) { beam(o, M.dark, [x, 0.06, s * 1.28], [x + 0.1, 0.45, s * 0.85], 0.05, 6); B(o, M.dark, 0.12, 0.08, 0.12, x, 0.06, s * 1.28); } B(o, M.dark, 0.5, 0.04, 0.2, 0.9, 0.4, s * 1.25); }
    beam(o, M.black, [-0.8, 0.3, 0], [-0.8, -0.0, 0.4], 0.01); B(o, M.black, 0.5, 0.02, 0.1, -2.5, 2.5, 0); beam(o, M.black, [0.6, 0.35, 0], [0.4, 0.35, 0.5], 0.01);
    return o; }
  function rotor() { const r = new THREE.Group(); r.name = 'heliRotor'; for (const s of [-1, 1]) { const bl = new THREE.Mesh(boxGeo(7.3, 0.06, 0.53), M.dark); bl.position.set(s * 3.75, -s * 0.0, 0); bl.rotation.z = -s * 0.02; r.add(bl); B(r, M.yellow, 0.25, 0.065, 0.54, s * 7.25, 0, 0); } B(r, M.dark, 0.6, 0.3, 0.6, 0, 0, 0); B(r, M.dark, 0.3, 0.12, 1.4, 0, 0.12, 0, 0, 0); C(r, M.dark, 0.05, 0.05, 1.5, 0, 0.35, 0, 6, Math.PI / 2); return r; }

  function generator() { const o = new THREE.Group(); for (const s of [-0.5, 0.5]) B(o, M.dark, 2.2, 0.1, 0.08, 0, 0.45, s); B(o, M.dark, 0.1, 0.1, 1.0, -1.05, 0.45, 0); beam(o, M.dark, [1.1, 0.45, -0.5], [1.9, 0.38, 0], 0.04); beam(o, M.dark, [1.1, 0.45, 0.5], [1.9, 0.38, 0], 0.04); C(o, M.dark, 0.06, 0.06, 0.4, 1.85, 0.2, 0, 6); C(o, M.black, 0.07, 0.07, 0.04, 1.85, 0.02, 0, 8);
    B(o, M.louver, 1.7, 1.0, 0.95, -0.1, 1.0, 0, 0, 0, 0, 1.0); B(o, M.paint, 1.75, 0.06, 1.0, -0.1, 1.53, 0); B(o, M.black, 0.03, 0.4, 0.5, 0.77, 1.0, 0); B(o, PM('panel', { tint: 0xd0d0c8 }), 0.02, 0.25, 0.35, 0.79, 1.05, 0); C(o, M.dark, 0.05, 0.05, 0.5, -0.6, 1.8, 0.3, 6);
    for (const s of [-1, 1]) { C(o, M.tire, 0.3, 0.3, 0.2, -0.1, 0.3, s * 0.62, 10, Math.PI / 2); B(o, M.paint, 0.7, 0.05, 0.25, -0.1, 0.65, s * 0.62); } return o; }
  function floodTower(on) { const o = new THREE.Group(); B(o, M.yellow, 2.0, 0.8, 1.2, 0, 0.75, 0, 0, 0, 0, 1); B(o, M.dark, 2.2, 0.1, 1.3, 0, 0.32, 0); for (const sx of [-0.9, 0.9]) for (const s of [-1, 1]) { beam(o, M.dark, [sx, 0.5, s * 0.6], [sx, 0.05, s * 1.5], 0.04); B(o, M.dark, 0.25, 0.04, 0.25, sx, 0.02, s * 1.5); }
    for (const s of [-1, 1]) C(o, M.tire, 0.3, 0.3, 0.18, 0, 0.3, s * 0.68, 10, Math.PI / 2); B(o, M.black, 0.25, 0.3, 0.4, 0.95, 0.9, 0.2);
    C(o, M.steel, 0.09, 0.09, 4.0, -0.5, 3.1, 0, 8); C(o, M.steel, 0.065, 0.065, 3.8, -0.5, 6.7, 0, 8); B(o, M.dark, 0.12, 0.12, 2.1, -0.5, 8.55, 0);
    for (let k = 0; k < 4; k++) { const z = -0.78 + k * 0.52, hd = new THREE.Group(); hd.position.set(-0.4, 8.55 + (k % 2 ? 0.0 : 0.0), z); hd.rotation.z = -0.55; B(hd, M.dark, 0.14, 0.42, 0.44, 0, 0, 0); const face = B(hd, on, 0.02, 0.36, 0.38, 0.075, 0, 0); o.add(hd); }
    beam(o, M.cable, [-0.5, 1.15, 0.1], [-0.42, 8.4, 0.1], 0.015); return o; }
  function mast() { const o = new THREE.Group(), H = 12.5, R = 0.3, legs = [0, 1, 2].map(k => [Math.cos(k * 2.094) * R, Math.sin(k * 2.094) * R]);
    for (const [x, z] of legs) beam(o, M.steel, [x, 0, z], [x, H, z], 0.035); for (let y = 0; y < H; y += 0.7) for (let k = 0; k < 3; k++) { const a = legs[k], b = legs[(k + 1) % 3]; beam(o, M.steel, [a[0], y, a[1]], [b[0], y + 0.7, b[1]], 0.015, 3); }
    for (const [hh, a] of [[8.2, 0.4], [10.3, -2.2]]) { const d = new THREE.Mesh(new THREE.SphereGeometry(0.55, 12, 6, 0, Math.PI * 2, 0, 0.75), M.plastic); d.position.set(Math.cos(a) * 0.55, hh, Math.sin(a) * 0.55); d.rotation.set(0, -a, Math.PI / 2); d.rotation.order = 'YZX'; o.add(d); C(o, M.dark, 0.03, 0.03, 0.4, Math.cos(a) * 0.45, hh, Math.sin(a) * 0.45, 4, 0, -a, Math.PI / 2); }
    for (const [x, z, h] of [[0.2, 0, 2.5], [-0.15, 0.2, 1.8], [-0.1, -0.2, 3.2]]) beam(o, M.black, [x, H, z], [x, H + h, z], 0.012); B(o, M.red, 0.12, 0.12, 0.12, 0, H + 0.05, 0);
    return o; }
  function booth() { const o = new THREE.Group(); B(o, M.olive, 1.9, 2.3, 1.9, 0, 1.15, 0, 0, 0, 0, 1.6);
    for (const s of [-1, 1]) { B(o, M.glass, 0.03, 0.6, 1.4, s * 0.96, 1.6, 0); B(o, M.glass, 1.4, 0.6, 0.03, 0, 1.6, s * 0.96); } B(o, M.dark, 0.04, 2.0, 0.8, 0.97, 1.0, 0.45); B(o, M.steelD, 2.4, 0.12, 2.4, 0, 2.38, 0, 0, 0.04); B(o, M.dark, 0.3, 0.1, 0.2, 1.0, 2.15, 0); B(o, PM('bulb', { tint: 0xfff0c0 }), 0.12, 0.03, 0.12, 1.0, 2.09, 0);
    const sb = sandbagWall(2.2, 6, 1); sb.position.set(-0.05, 0, 1.15); o.add(sb); const sb2 = sandbagWall(2.2, 6, 1); sb2.position.set(-1.15, 0, 0); sb2.rotation.y = Math.PI / 2; o.add(sb2); return o; }
  function gateArm() { const o = new THREE.Group(); B(o, M.yellow, 0.4, 1.0, 0.4, 0, 0.5, 0); B(o, M.dark, 0.5, 0.3, 0.3, -0.3, 1.0, 0); const arm = new THREE.Group(); arm.position.set(0, 1.05, 0); arm.rotation.z = 1.25; B(arm, M.stripe, 4.2, 0.1, 0.1, 2.1, 0, 0, 0, 0, 0, 0.5); B(arm, M.dark, 0.7, 0.25, 0.25, -0.35, 0, 0); o.add(arm); B(o, M.yellow, 0.15, 0.9, 0.15, 4.0, 0.45, 0); return o; }
  function tableF(par, x, z, ry, stuff = 0) { const o = new THREE.Group(); B(o, M.plastic, 1.8, 0.04, 0.75, 0, 0.74, 0); for (const sx of [-0.8, 0.8]) for (const s of [-0.3, 0.3]) beam(o, M.steelD, [sx, 0.72, s], [sx * 0.95, 0, s * 1.05], 0.018);
    if (stuff === 0) { for (let k = 0; k < 3; k++) B(o, M.blue, 0.24, 0.12, 0.13, -0.5 + k * 0.28, 0.82, -0.15); for (let k = 0; k < 4; k++) C(o, M.plastic, 0.035, 0.035, 0.22, 0.3 + k * 0.1, 0.87, 0.15, 6); B(o, M.wood, 0.23, 0.01, 0.32, 0.6, 0.77, -0.1, 0.3); }
    else { B(o, M.card, 0.5, 0.3, 0.4, -0.4, 0.91, 0); B(o, M.red, 0.3, 0.25, 0.25, 0.4, 0.88, 0); C(o, M.yellow, 0.1, 0.1, 0.3, 0.1, 0.91, 0.15, 8); }
    o.position.set(x, 0, z); o.rotation.y = ry; par.add(o); }
  function drum(par, x, z, mat = M.yellow, label = true) { C(par, mat, 0.29, 0.29, 0.88, x, 0.44, z, 12); C(par, M.dark, 0.3, 0.3, 0.04, x, 0.6, z, 12); C(par, M.dark, 0.3, 0.3, 0.04, x, 0.3, z, 12); if (label) B(par, M.sg_bio, 0.01, 0.3, 0.24, x + 0.295, 0.5, z); }
  function cot(par, x, z, bag) { B(par, M.cot, 1.9, 0.04, 0.65, x, 0.45, z); for (const sx of [-0.85, 0.85]) for (const s of [-0.3, 0.3]) beam(par, M.steelD, [x + sx, 0.44, z + s], [x + sx, 0, z + s * 1.1], 0.015);
    if (bag) { const b = new THREE.Mesh(new THREE.SphereGeometry(1, 10, 6), M.bag); b.scale.set(0.9, 0.14, 0.28); b.position.set(x, 0.58, z); par.add(b); B(par, M.yellow, 0.06, 0.02, 0.1, x + 0.6, 0.71, z); } }
  function suitRack(par, x, z) { beam(par, M.steelD, [x, 0, z - 1.2], [x, 1.9, z - 1.2], 0.025); beam(par, M.steelD, [x, 0, z + 1.2], [x, 1.9, z + 1.2], 0.025); beam(par, M.steelD, [x, 1.9, z - 1.25], [x, 1.9, z + 1.25], 0.02);
    for (let k = 0; k < 4; k++) { const zz = z - 0.9 + k * 0.6; B(par, M.yellow, 0.25, 0.7, 0.45, x, 1.35, zz); for (const s of [-1, 1]) B(par, M.yellow, 0.14, 0.62, 0.12, x, 1.32, zz + s * 0.28, 0, 0, s * 0.08); B(par, M.yellow, 0.18, 0.7, 0.36, x, 0.62, zz); const h = new THREE.Mesh(new THREE.SphereGeometry(0.16, 8, 6), M.yellow); h.position.set(x, 1.78, zz); par.add(h); B(par, M.glass, 0.02, 0.12, 0.18, x + 0.15, 1.8, zz); } }
  function showerArch(par, x, z) { const o = new THREE.Group(), pvc = M.plastic; for (const s of [-1, 1]) { beam(o, pvc, [0, 0, s * 0.85], [0, 2.3, s * 0.85], 0.035, 6); beam(o, pvc, [-0.8, 0, s * 0.85], [-0.8, 2.3, s * 0.85], 0.035, 6); beam(o, pvc, [0, 2.3, s * 0.85], [-0.8, 2.3, s * 0.85], 0.03, 6); }
    for (const xx of [0, -0.4, -0.8]) { beam(o, pvc, [xx, 2.3, -0.85], [xx, 2.3, 0.85], 0.03, 6); for (let k = -2; k <= 2; k++) C(o, M.dark, 0.025, 0.035, 0.06, xx, 2.25, k * 0.3, 6); }
    B(o, M.blue, 1.4, 0.12, 1.9, -0.4, 0.06, 0); for (let k = 0; k < 6; k++) B(o, M.dark, 0.04, 0.02, 1.8, -1.0 + k * 0.24, 0.13, 0); beam(o, M.blue, [-0.8, 0.1, 0.95], [-2.5, 0.05, 1.6], 0.04, 6); B(o, M.blue, 0.6, 0.9, 0.6, -2.7, 0.45, 1.7);
    o.position.set(x, 0, z); par.add(o); }
  function aframe(par, mat, x, z, ry) { const o = new THREE.Group(); for (const s of [-1, 1]) { const p = B(o, mat, 0.02, 0.9, 0.6, s * 0.17, 0.5, 0, 0, s * 0.18); } o.position.set(x, 0, z); o.rotation.y = ry; par.add(o); }
  function lamp(par, side) { const o = new THREE.Group(); C(o, M.steel, 0.08, 0.12, 9.0, 0, 4.5, 0, 8); beam(o, M.steel, [0, 8.8, 0], [0, 9.3, -side * 1.6], 0.05, 6); beam(o, M.steel, [0, 9.3, -side * 1.6], [0, 9.25, -side * 2.4], 0.045, 6); B(o, M.steelD, 0.35, 0.18, 0.7, 0, 9.18, -side * 2.6); B(o, PM('lens', { tint: 0xe8e0c8 }), 0.28, 0.03, 0.55, 0, 9.08, -side * 2.6); C(o, M.steel, 0.2, 0.25, 0.3, 0, 0.15, 0, 8); par.add(o); return o; }

  const LAMPG = [];
  // ---------------- railings + davit lamps on both Buckwold carriageways ----------------
  for (const cw of F.br) { const P = cw.pts; let acc = 0;
    for (let i = 0; i < P.length - 1; i++) { const a = P[i], c = P[i + 1], L = Math.hypot(c[0] - a[0], c[1] - a[1]); if (L < 0.1) continue; const nx = (c[1] - a[1]) / L, ny = -(c[0] - a[0]) / L;   // right-hand normal
      for (const s of [-1, 1]) { const off = BW / 2 - 0.12, pa = V(a[0] + nx * off * s, a[1] + ny * off * s, a[2] + 0.85), pc = V(c[0] + nx * off * s, c[1] + ny * off * s, c[2] + 0.85);
        const o = new THREE.Group(); kit.add(o); for (const dh of [0.28, 0.5]) beam(o, M.steel, [pa.x, pa.y + dh, pa.z], [pc.x, pc.y + dh, pc.z], 0.03, 5);
        for (let t = 0; t < L; t += 2.0) { const f = t / L, x = pa.x + (pc.x - pa.x) * f, y = pa.y + (pc.y - pa.y) * f, z = pa.z + (pc.z - pa.z) * f; beam(o, M.steel, [x, y - 0.02, z], [x, y + 0.52, z], 0.025, 4); } }
      // lamps every 36 m, alternating sides (outer side gets them on both decks)
      for (let t = 0; t < L; t += 0.5) { acc += 0.5; if (acc < 36) continue; acc = 0; const f = t / L, x = a[0] + (c[0] - a[0]) * f, y = a[1] + (c[1] - a[1]) * f, z = a[2] + (c[2] - a[2]) * f;
        for (const s of [-1, 1]) { const off = BW / 2 + 0.15, px = x + nx * off * s, py = y + ny * off * s, o = new THREE.Group(); lamp(o, 1); o.position.copy(V(px, py, z)); o.rotation.y = Math.atan2(-ny * s, -nx * s) - Math.PI / 2; kit.add(o);   // local -z points back over the deck
          const hx = px - nx * s * 2.6, hy = py - ny * s * 2.6; DAY?.addLight({ pos: V(hx, hy, z + 2.0), col: new THREE.Color(1.0, 0.82, 0.55), r: 12, k: () => DAY.n * 0.75 }); LAMPG.push(V(hx, hy, z + 9.0)); } } } }

  // ---------------- south checkpoint (y≈600–612) ----------------
  const SOUTH = 602, NORTH = 812;
  for (const [y0, dir] of [[SOUTH, 1], [NORTH, -1]]) {
    // HESCO bastion across the east half + razor wire, gap = the skate lane
    const hr = hescoRow(5); place(hr, 3.4, y0, Math.PI / 2); colBox(3.4, y0, 1.1, 5.4, 0, 1.4, 'wall');
    const hr2 = hescoRow(3); place(hr2, 5.3, y0 + dir * 3.2, 0); colBox(5.3, y0 + dir * 3.2, 3.2, 1.1, 0, 1.4, 'wall');
    // jersey chicane in the lane (grindable)
    for (const [u, dy] of [[-4.6, 0], [-1.5, dir * 4.5]]) { const o = new THREE.Group(); jersey(o, 0, 0, 0); place(o, u, y0 + dy, Math.PI / 2); colBox(u, y0 + dy, 0.6, 3.0, 0, 0.82, 'jersey'); }
    // boom gate (raised) + guard booth on sandbags + stop sign + checkpoint sign
    const ga = gateArm(); place(ga, 0.4, y0 + dir * 1.2, dir > 0 ? Math.PI / 2 : -Math.PI / 2);
    const bo = booth(); place(bo, 1.6, y0 + dir * 2.2, dir > 0 ? Math.PI : 0); colBox(1.6, y0 + dir * 2.2, 2.3, 2.3, 0, 2.4, 'building');
    { const o = new THREE.Group(); C(o, M.steelD, 0.04, 0.04, 2.2, 0, 1.1, 0, 6); B(o, M.sg_slow, 0.02, 0.7, 0.7, 0.03, 2.0, 0); place(o, -0.6, y0 - dir * 1.5, dir > 0 ? -Math.PI / 2 : Math.PI / 2); }
    { const o = new THREE.Group(); for (const s of [-1.1, 1.1]) C(o, M.steelD, 0.05, 0.05, 2.4, 0, 1.2, s, 6); B(o, M.sg_checkpoint, 0.03, 1.0, 2.6, 0.06, 1.9, 0); place(o, 3.4, y0 - dir * 0.7, dir > 0 ? -Math.PI / 2 : Math.PI / 2); }
    // sandbag fighting position at the parapet
    { const sb = sandbagWall(3.0, 7, 2); place(sb, 5.2, y0 - dir * 1.6, 0); const sb2 = sandbagWall(2.0, 7, 2); place(sb2, 4.0, y0 - dir * 2.6, Math.PI / 2); colBox(5.2, y0 - dir * 1.6, 3.0, 0.7, 0, 1.0, 'wall'); }
    // cones along the approach
    { const o = new THREE.Group(); for (let k = 0; k < 6; k++) cone(o, -k * 2.4 * dir, (k % 2) * 0.3, k === 4); place(o, -2.6, y0 - dir * 4, Math.PI / 2); }
    // razor wire coils in front of the west carriageway checkpoint + jersey line there (closed to traffic)
    if (F.W) { for (const u of [-4.5, -1.5, 1.5, 4.5]) { const o = new THREE.Group(); jersey(o, 0, 0, 0); place(o, u, y0, Math.PI / 2, 0, F.W); colBox(u, y0, 0.6, 3.0, 0, 0.82, 'jersey', F.W); } const rw = razorRun(11); place(rw, 0, y0 - dir * 1.4, 0, 0, F.W); const hw = hescoRow(4); place(hw, 3.6, y0 + dir * 2, 0, 0, F.W); }
    // KESTREL BASE board
    if (dir > 0) { const o = new THREE.Group(); for (const s of [-0.9, 0.9]) C(o, M.wood, 0.06, 0.06, 2.6, 0, 1.3, s, 6); B(o, M.sg_tfk, 0.04, 0.9, 2.0, 0.06, 2.0, 0); place(o, 5.6, y0 + 5.5, -Math.PI / 2 + 0.3); }
  }

  // ---------------- north gate at the crest: closed wall-to-wall (no invisible wall) ----------------
  // two-high HESCO bastion across both carriageways just north of the gate, razor wire on top; sentries in edges.js warn,
  // fire warning shots and shoot anyone who climbs it.
  for (const cw of [F.E, F.W].filter(Boolean)) { const y = NORTH + 2.2;
    for (const lift of [0, 1.37]) { const hr = hescoRow(12); place(hr, 0, y, Math.PI / 2, lift, cw); }
    const rw = razorRun(12.6); place(rw, 0, y, 0, 2.74, cw); colBox(0, y, 1.2, 12.8, 0, 3.2, 'wall', cw); }
  { const o = new THREE.Group(); for (const s of [-1.1, 1.1]) C(o, M.steelD, 0.05, 0.05, 2.4, 0, 1.2, s, 6); B(o, M.sg_checkpoint, 0.03, 1.0, 2.6, 0.06, 1.9, 0); place(o, -3.5, NORTH + 0.8, Math.PI / 2); }

  // ---------------- motor pool: humvees ----------------
  const HUMV = [], TENTS = []; const hv = [[2.6, 617, 0.06, false], [3.1, 626, -0.05, true], [1.8, 792, Math.PI - 0.12, false]];
  for (const [u, y, rel, tur] of hv) { const h = humvee(tur); place(h, u, y, rel); HUMV.push(mapXY(u, y)); colBox(u, y, 4.6, 2.2, rel, 2.0, 'car'); }
  // generator cart + cables to the first tower and the tents
  const gen1 = generator(); place(gen1, 4.6, 633, Math.PI / 2 + 0.1); colBox(4.6, 633, 1.2, 2.2, 0, 1.5, 'box');
  // fuel bladder in a berm
  { const y = 646, u = 3.4, o = new THREE.Group(); const fb = new THREE.Mesh(new THREE.SphereGeometry(1, 16, 8), PM('bladder', { tint: 0x2c2e28, snow: 1 })); fb.scale.set(3.0, 0.42, 1.45); fb.position.y = 0.12; o.add(fb);
    for (const s of [-1, 1]) { B(o, M.dark, 7.0, 0.35, 0.08, 0, 0.17, s * 1.75); B(o, M.dark, 0.08, 0.35, 3.5, s * 3.5, 0.17, 0); } C(o, M.dark, 0.08, 0.08, 0.3, 2.4, 0.5, 0, 6); tube(o, M.cable, [[2.4, 0.5, 0], [3.0, 0.2, 0.3], [3.8, 0.05, 1.0], [4.4, 0.05, 1.6]], 0.04); B(o, M.red, 0.5, 0.8, 0.4, 4.6, 0.4, 1.8);
    C(o, M.red, 0.09, 0.09, 0.5, 3.8, 0.25, 2.1, 8); { for (const s of [-0.4, 0.4]) C(o, M.steelD, 0.03, 0.03, 1.4, -3.9, 0.7, s, 5); B(o, M.sg_fuel, 0.02, 0.45, 1.0, -3.85, 1.2, 0); }
    place(o, u, y, 0); colBox(u, y, 7.0, 3.5, 0, 0.6, 'box'); }

  // ---------------- tents (y 655–697): two olive ridge tents + a command tent ----------------
  const tents = [[3.0, 662, 9, 4.4, M.olive, true], [3.0, 677, 9, 4.4, M.oliveD, false], [3.0, 691, 7, 4.4, M.olive, true]];
  for (const [u, y, L, W, m, open] of tents) { const t = ridgeTent(L, W, 1.6, 3.1, m, open); place(t, u, y, open ? 0 : Math.PI); colBox(u, y, L, W + 0.3, 0, 3.0, 'tent'); TENTS.push(mapXY(u, y)); }
  { const o = new THREE.Group(); crateStack(o, 0, 0, 8); crateStack(o, 1.4, 0.2, 6); tarpStack(o, 0.6, 1.6); ammoCans(o, -1.2, 0.2); mreBoxes(o, -1.0, 1.4); place(o, 3.0, 669.5, 0.1); colBox(3.4, 669.5, 2.6, 3.0, 0, 1.2, 'box'); }
  { const o = new THREE.Group(); crateStack(o, 0, 0, 4); mreBoxes(o, 1.0, -0.3, 6); place(o, 4.2, 684.2, -0.2); colBox(4.4, 684.2, 1.6, 2.4, 0, 1.0, 'box'); }
  { const o = new THREE.Group(); tableF(o, 0, 0, 0, 0); for (let k = 0; k < 3; k++) { B(o, M.dark, 0.4, 0.04, 0.4, -0.6 + k * 0.6, 0.45, 0.7); for (const s of [-0.17, 0.17]) beam(o, M.dark, [-0.6 + k * 0.6 + s, 0.44, 0.7 + s], [-0.6 + k * 0.6 + s, 0, 0.7 + s], 0.012); } place(o, -0.4, 684, Math.PI / 2 + 0.1); }

  // ---------------- C.D.R.O. decon line (y 700–738) ----------------
  { const t = ridgeTent(7.5, 4.4, 1.8, 3.2, M.white, true); place(t, 3.1, 722, Math.PI); colBox(3.1, 722, 7.5, 4.7, 0, 3.0, 'tent');
    for (const s of [-1, 1]) { const o = new THREE.Group(); B(o, M.sg_bio, 0.02, 1.2, 1.0, 0, 0, 0); place(o, 3.1 + s * 2.4, 722, Math.PI / 2, 1.4); }
    const sh = new THREE.Group(); showerArch(sh, 0, 0); place(sh, 2.6, 712.5, -Math.PI / 2); colBox(2.6, 712.5, 1.0, 1.9, 0, 2.3, 'box');
    const tb = new THREE.Group(); tableF(tb, 0, 0, 0, 1); tableF(tb, 2.0, 0, 0, 0); place(tb, 5.3, 706, Math.PI / 2);
    const dr = new THREE.Group(); for (let k = 0; k < 5; k++) drum(dr, (k % 3) * 0.66, Math.floor(k / 3) * 0.66); for (let k = 0; k < 2; k++) { B(dr, M.red, 0.55, 0.7, 0.45, 2.1 + k * 0.6, 0.35, 0); B(dr, M.red, 0.6, 0.05, 0.5, 2.1 + k * 0.6, 0.72, 0); B(dr, M.sg_bio, 0.01, 0.3, 0.24, 2.1 + k * 0.6 + 0.28, 0.4, 0); }
    place(dr, 5.0, 728.5, Math.PI / 2); colBox(5.3, 729.6, 3.4, 1.6, 0, 0.9, 'box');
    const sr = new THREE.Group(); suitRack(sr, 0, 0); place(sr, 0.6, 727, 0);
    const ct = new THREE.Group(); for (let k = 0; k < 3; k++) cot(ct, 0, k * 0.95, k > 0); place(ct, 4.7, 733.6, 0.05); colBox(4.7, 734.6, 2.0, 3.0, 0, 0.7, 'box');
    // taped intake lane: stanchions + caution tape
    const ln = new THREE.Group(); for (let k = 0; k <= 4; k++) for (const s of [-0.8, 0.8]) { C(ln, M.orange, 0.03, 0.03, 1.0, k * 1.8, 0.5, s, 6); C(ln, M.black, 0.15, 0.15, 0.04, k * 1.8, 0.02, s, 8); if (k < 4) { const tg = new THREE.PlaneGeometry(1.8, 0.07); add(ln, tg, M.caution, k * 1.8 + 0.9, 0.95 - 0.03 * Math.sin(k), s); } }
    place(ln, 1.2, 701, Math.PI / 2); { const a = new THREE.Group(); aframe(a, M.sg_decon, 0, 0, 0); place(a, 0.0, 699.5, 0); }
  }

  // ---------------- comms: mast + radio shelter + generator (y 740–748) ----------------
  { const ms = mast(); const p = place(ms, 5.0, 743.5, 0); colBox(5.0, 743.5, 0.8, 0.8, 0, 12, 'pole');
    const sh = new THREE.Group(); B(sh, M.paint, 2.6, 2.2, 2.0, 0, 1.1, 0, 0, 0, 0, 1.3); B(sh, M.dark, 0.04, 1.9, 0.8, 1.31, 0.95, 0.4); B(sh, M.louver, 0.5, 0.5, 0.4, -0.6, 2.45, 0.3); B(sh, M.dark, 2.7, 0.08, 2.1, 0, 2.24, 0); place(sh, 2.2, 746, Math.PI / 2); colBox(2.2, 746, 2.0, 2.6, 0, 2.3, 'building');
    const gn = generator(); place(gn, 2.6, 740.6, Math.PI / 2 - 0.1); colBox(2.6, 740.6, 1.2, 2.2, 0, 1.5, 'box');
    // guy wires to the deck: three anchors
    const a = F.at(F.E, 743.5), top = deck(p.x, p.y) + 11.5; for (const [du, dy] of [[-4.5, -5], [-4.5, 5], [0.9, 0]]) { const [x, y] = mapXY(5.0 + du, 743.5 + dy), z = deck(x, y); const pa = V(p.x, p.y, top), pb = V(x, y, z + 0.05); const o = new THREE.Group(); beam(o, M.black, [pa.x, pa.y, pa.z], [pb.x, pb.y, pb.z], 0.008, 3); kit.add(o); const st = new THREE.Group(); B(st, M.dark, 0.2, 0.08, 0.2, 0, 0.04, 0); place(st, 5.0 + du, 743.5 + dy); } }

  // ---------------- helipad (y≈770) ----------------
  let rotorG = null, tailG = null; const HELI = [];
  { const y = 770, u = 0.5; const pad = new THREE.Group(); add(pad, new THREE.BoxGeometry(12.0, 0.08, 11.0), M.conc, 0, 0.04, 0);
    for (const [x, z] of [[-1.4, -1.6], [-1.4, 1.6], [1.6, -1.6], [1.6, 1.6], [-5, -4.9], [5, 4.9], [-5, 4.9], [5, -4.9]]) { const r = new THREE.Mesh(new THREE.TorusGeometry(0.08, 0.018, 4, 8), M.steelD); r.rotation.x = Math.PI / 2; r.position.set(x, 0.1, z); pad.add(r); }
    const P = place(pad, u, y, 0); const heli = helicopter(); place(heli, u, y, 0, 0.08); colBox(u, y - 3.0, 11.6, 2.6, 0, 2.6, 'car'); HELI.push(mapXY(u, y));
    // tie-down straps: skids to rings
    const hs = new THREE.Group(); for (const [x, z] of [[-1.4, -1.6], [-1.4, 1.6], [1.6, -1.6], [1.6, 1.6]]) beam(hs, M.yellow, [x, 0.12, z], [x * 0.9, 0.16, Math.sign(z) * 1.28], 0.02, 3); place(hs, u, y, 0, 0.0);
    // rotor (live: the trailer spins it) tied fore/aft, tail rotor live too
    const a = F.at(F.E, y), [hx, hy] = mapXY(u, y); rotorG = rotor(); rotorG.position.copy(V(hx, hy, deck(hx, hy) + 0.08 + 3.45)); rotorG.rotation.y = a.yaw; g.add(rotorG);
    tailG = heli.userData.tail; heli.add(tailG);
    const strap = new THREE.Group(); beam(strap, M.yellow, [-7.0, 3.4, 0], [-7.2, 2.15, 0.0], 0.015, 3); place(strap, u, y, 0, 0.08);
    // windsock
    const ws = new THREE.Group(); C(ws, M.steel, 0.04, 0.05, 4.0, 0, 2.0, 0, 6); const sock = C(ws, M.orange, 0.12, 0.25, 1.4, 0.75, 3.75, 0, 8, 0, 0, Math.PI / 2 + 0.35, true); place(ws, 5.6, y + 6.5, 0.7);
  }

  // ---------------- floodlight towers (light the deck at night) ----------------
  const lampOn = new THREE.MeshBasicMaterial({ color: 0x555550 });
  const glowTex = canvasTex(64, 64, (x, w, h) => { const gr = x.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, 'rgba(255,250,230,1)'); gr.addColorStop(0.25, 'rgba(255,240,200,0.5)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = gr; x.fillRect(0, 0, w, h); }, false);
  const coneTex = canvasTex(8, 64, (x, w, h) => { const gr = x.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, 'rgba(255,245,220,0.0)'); gr.addColorStop(0.6, 'rgba(255,245,220,0.25)'); gr.addColorStop(1, 'rgba(255,245,220,0.55)'); x.fillStyle = gr; x.fillRect(0, 0, w, h); }, false);
  const glowM = new THREE.SpriteMaterial({ map: glowTex, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, fog: false, opacity: 0 });
  const beamM = new THREE.MeshBasicMaterial({ map: coneTex, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, side: THREE.DoubleSide, opacity: 0, fog: false });
  const nightFx = []; const dayN = () => (window.__DAY?.n ?? DAY?.n ?? 0);
  for (const [u, y] of [[5.0, 640], [5.0, 704], [5.0, 758], [5.0, 806], [-5.0, 611]]) { const ft = floodTower(lampOn); const p = place(ft, u, y, u > 0 ? Math.PI / 2 : -Math.PI / 2); colBox(u, y, 1.4, 2.1, 0, 1.2, 'box');
    const s = u > 0 ? -1 : 1, [lx, ly] = mapXY(u + s * 0.45, y), lz = deck(lx, ly) + 8.55; for (let k = 0; k < 2; k++) { const sp = new THREE.Sprite(glowM); const [sx, sy] = mapXY(u + s * 0.5, y - 0.5 + k * 1.0); sp.position.copy(V(sx, sy, lz)); sp.scale.set(2.2, 2.2, 1); g.add(sp); }
    const [tx, ty] = mapXY(u + s * 6.0, y), tz = deck(tx, ty); const cn = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 2.6, 1, 16, 1, true), beamM); const A = V(lx, ly, lz), Bv = V(tx, ty, tz + 0.05); cn.position.copy(A).add(Bv).multiplyScalar(0.5); cn.scale.y = A.distanceTo(Bv); cn.quaternion.setFromUnitVectors(UP, A.clone().sub(Bv).normalize()); cn.renderOrder = 3; g.add(cn); nightFx.push(cn);
    DAY?.addLight({ pos: V(tx, ty, tz + 2.5), col: new THREE.Color(1.0, 0.97, 0.88), r: 20, k: () => DAY.n * 1.6 });
    // cable from tower back along the deck
    const pts = [[u + s * 0.2, y + 0.6], [u + s * 0.4, y + 2.5], [u + s * 0.1, y + 6], [u + s * 0.6, y + 10]].map(([uu, yy]) => { const [x, y2] = mapXY(uu, yy); const v = V(x, y2, deck(x, y2) + 0.03); return [v.x, v.y, v.z]; }); const o = new THREE.Group(); tube(o, M.cable, pts, 0.022); kit.add(o); }
  const night = new THREE.Object3D(); night.onBeforeRender = () => {}; 
  const tick = () => { const n = dayN(); glowM.opacity = n; beamM.opacity = n * 0.3; lampOn.color.setRGB(0.33 + 0.67 * n, 0.33 + 0.64 * n, 0.32 + 0.55 * n); };
  for (const cn of nightFx) cn.onBeforeRender = tick;
  const lampGlow = new THREE.SpriteMaterial({ map: glowTex, color: 0xffd8a0, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, fog: false, opacity: 0 }); const t0 = tick; 
  for (const p of LAMPG) { const sp = new THREE.Sprite(lampGlow); sp.position.copy(p); sp.scale.set(1.6, 1.6, 1); g.add(sp); }
  for (const cn of nightFx) cn.onBeforeRender = () => { t0(); lampGlow.opacity = dayN() * 0.9; };

  // ---------------- deck dressing: cables, puddles, snow dust at the parapets, debris, cones ----------------
  { const o = new THREE.Group(); const pts = [[4.6, 634], [4.2, 640], [5.0, 648], [5.4, 655], [5.1, 659]].map(([u, y]) => { const [x, y2] = mapXY(u, y); const v = V(x, y2, deck(x, y2) + 0.03); return [v.x, v.y, v.z]; }); tube(o, M.cable, pts, 0.025); kit.add(o); }
  const decal = (mat, w, h, u, y, rel, dz = 0.015, cw = F.E) => { const o = new THREE.Group(); add(o, new THREE.PlaneGeometry(w, h).rotateX(-Math.PI / 2), mat); place(o, u, y, rel, dz, cw); };
  const puddleM = psxMaterial({ map: TX.puddle, blend: true, tint: 0xffffff }), snowM = psxMaterial({ map: TX.snow, blend: true, tint: 0xffffff });
  for (const [u, y, s] of [[-3.5, 608, 2.6], [-2.2, 637, 3.4], [0.6, 655, 2.2], [-4.0, 700, 3.0], [-1.0, 715, 2.0], [-3.2, 752, 3.6], [-2.4, 786, 2.4], [0.2, 800, 2.0]]) decal(puddleM, s, s * 0.7, u, y, rr(0, 3), 0.012);
  if (F.W) for (const [u, y, s] of [[1.5, 630, 3], [-2.0, 690, 2.4], [2.6, 760, 3]]) decal(puddleM, s, s * 0.7, u, y, rr(0, 3), 0.012, F.W);
  for (const cw of F.br) for (let y = 600; y < 830; y += 7.8) for (const s of [-1, 1]) { const a = F.at(cw, y); if (a.x === cw.pts[0][0] && y > 600) continue; decal(snowM, 8.0, 0.55, s * (BW / 2 - 0.4), y, s > 0 ? Math.PI : 0, 0.02, cw); }
  { const o = new THREE.Group(); for (let k = 0; k < 40; k++) { const u = rr(-5.5, 5.5), y = rr(605, 815); const t = rnd(); const d = new THREE.Group(); if (t < 0.4) B(d, M.card, rr(0.1, 0.4), 0.01, rr(0.1, 0.3), 0, 0.006, 0, rr(0, 3)); else if (t < 0.6) B(d, M.wood, rr(0.4, 1.2), 0.04, 0.09, 0, 0.02, 0, rr(0, 3)); else if (t < 0.75) C(d, M.steelD, 0.035, 0.035, 0.12, 0, 0.035, 0, 6, Math.PI / 2, rr(0, 3)); else if (t < 0.85) B(d, M.plastic, 0.21, 0.004, 0.28, 0, 0.004, 0, rr(0, 3)); else B(d, M.black, rr(0.2, 0.5), 0.05, rr(0.2, 0.4), 0, 0.02, 0, rr(0, 3)); place(d, u, y, 0, 0); } }
  { const o = new THREE.Group(); for (const [u, y, tip] of [[-1.2, 645, 0], [-1.3, 652, 1], [-1.2, 698, 0], [-1.1, 740, 0], [-1.3, 765, 0], [-1.2, 776, 1], [-1.2, 783, 0]]) { const c = new THREE.Group(); cone(c, 0, 0, !!tip); place(c, u, y, rr(0, 3)); } }
  // sandbags around the floodlight and mast bases, crate pallets near the helipad
  { const o = new THREE.Group(); crateStack(o, 0, 0, 8); tarpStack(o, 0, 1.6); place(o, 4.6, 781, 0.2); colBox(4.6, 781.8, 2.0, 3.2, 0, 1.2, 'box'); }
  { const o = new THREE.Group(); crateStack(o, 0, 0, 6); crateStack(o, 1.3, 0, 8); ammoCans(o, 2.4, 0); place(o, 3.6, 801.5, 0); colBox(4.3, 801.5, 1.4, 3.2, 0, 1.2, 'box'); }

  // ---------------- bake: merge all static kit meshes per material ----------------
  kit.updateMatrixWorld(true); if (tailG) g.attach(tailG); const byMat = new Map();
  kit.traverse(o => { if (!o.isMesh) return; let geo = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone(); for (const k of Object.keys(geo.attributes)) if (!['position', 'normal', 'uv'].includes(k)) geo.deleteAttribute(k);
    if (!geo.attributes.normal) geo.computeVertexNormals(); if (!geo.attributes.uv) geo.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(geo.attributes.position.count * 2), 2)); geo.applyMatrix4(o.matrixWorld); (byMat.get(o.material) || byMat.set(o.material, []).get(o.material)).push(geo); });
  for (const [mat, list] of byMat) { const geo = mergeGeometries(list, false); if (!geo) continue; const m = new THREE.Mesh(geo, mat); m.frustumCulled = false; g.add(m); }
  // ---------------- soldiers: guards at the gates/pad/decon + two patrol pairs walking the lane ----------------
  if (life && makePerson) { const kit2 = { vest: true, gun: true, coat: 0x5a6038, pants: 0x4a4e30, hatc: 0x464a2c, hat: true };
    const zf = (x, y) => deck(x, y);
    for (const [u, y, rel, role] of [[-0.6, 604.5, -Math.PI / 2, 'guard'], [4.2, 600.5, Math.PI / 2 + 0.5, 'guard'], [-0.6, 809.5, Math.PI / 2, 'guard'], [4.6, 813.5, -Math.PI / 2, 'guard'], [-1.2, 770, Math.PI, 'guard'], [0.8, 703, -Math.PI / 2, 'guard'], [0.2, 666, 0.4, 'guard'], [5.6, 744.5, 2.4, 'guard'], [-0.2, 626, Math.PI, 'guard']]) {
      const [x, yy] = mapXY(u, y), a = F.at(F.E, y), n = life.addNpc(makePerson(kit2), x, yy, { role, yaw: a.yaw + rel, faction: 'kestrel', idle: true }); if (n) { Object.assign(n.userData, { zAbs: zf(x, yy), zFn: zf, faction: 'kestrel', hp: 6 }); n.position.copy(V(x, yy, zf(x, yy))); } }
    for (const [u, y0, y1] of [[-2.6, 612, 798], [-3.6, 640, 760]]) { const path = [y0, (y0 + y1) / 2, y1].map(y => mapXY(u, y)); for (let k = 0; k < 2; k++) { const [x, y] = path[0], n = life.addNpc(makePerson(kit2), x + k * 0.9, y - k * 0.6, { role: 'patrol', path, faction: 'kestrel' }); if (n) Object.assign(n.userData, { zFn: zf, faction: 'kestrel', hp: 6 }); } }
  }
  g.traverse(o => { if (o.isMesh || o.isSprite) o.frustumCulled = false; }); scene.add(g);
  window.__MILFX = { rotor: rotorG, tail: tailG, tick, humvee: HUMV, tent: TENTS, heli: HELI, deck, mapXY };
  return g;
}

// grindable jersey-barrier tops (pushed into S.grind before grind lines are built): the lane chicanes at both checkpoints
export function militaryRails(S) {
  const F = bridgeFns(S), out = []; if (!F.E) return out;
  for (const [y0, dir] of [[602, 1], [812, -1]]) for (const [u, dy] of [[-4.6, 0], [-1.5, dir * 4.5]]) { const a = F.at(F.E, y0 + dy), sx = Math.sin(a.yaw), cx = Math.cos(a.yaw); const x = a.x + u * sx, y = y0 + dy - u * cx, z = F.deck(x, y);
    out.push(['rail_abs', [[x + 1.5 * sx, y - 1.5 * cx, z + 0.82], [x - 1.5 * sx, y + 1.5 * cx, z + 0.82]]]); }
  if (F.W) for (const [y0] of [[602], [812]]) for (const u of [-4.5, -1.5, 1.5, 4.5]) { const a = F.at(F.W, y0), sx = Math.sin(a.yaw), cx = Math.cos(a.yaw), x = a.x + u * sx, y = y0 - u * cx, z = F.deck(x, y); out.push(['rail_abs', [[x + 1.45 * sx, y - 1.45 * cx, z + 0.82], [x - 1.45 * sx, y + 1.45 * cx, z + 0.82]]]); }
  return out;
}
