// M4c — the Bus Crew: one armoured transit bus (TranZit-inspired: welded plow, caged windows, roof turret, scrap plates, worn
// 2007 parody livery "Bridge City Tranzit") driven by M.E.R.V. — an original robot driver built out of a fare box, a destination
// sign and a lot of duct tape — round a fixed loop on real streets: 8th St E → Victoria Ave → Ruth St E → Lorne Ave.
// RULE: the bus NEVER drives Broadway (Omerta turf) and none of its stops are on Broadway; the 2007 Broadway stop props stay as
// abandoned set dressing. Rideable at its stops (T): you ride the roof turret ring; T again to hop off. Anything in front of the
// plow gets plowed. The Bus Crew (faction 'buscrew') keeps a sandbagged hub at the 8th & Lorne stop.
import * as THREE from 'three';
import { V } from './world.js';
import { Kit, mat, signTex } from './kit3.js';
import { makeRigged } from './npc.js';
import { VOICES } from './dialogue.js';
import { ragdollStart } from './missions.js';

VOICES.merv ||= { name: 'M.E.R.V.', pitch: 96, speed: 18, wave: 'square', vary: 0.02, formant: 900, gain: 0.08 };
VOICES.bus ||= { name: 'Bus Crew', pitch: 140, speed: 24, wave: 'sawtooth', vary: 0.12, formant: 700, gain: 0.1 };

// legs: [street name, axis to sort on, from, to, band on the other axis]
const LEGS = [['8th Street East', 'x', -700, -180, [-90, 10]], ['Victoria Avenue', 'y', -55, -1615, [-205, -125]], ['Ruth Street East', 'x', -200, -728, [-1700, -1600]], ['Lorne Avenue', 'y', -1605, -55, [-765, -700]]];
const STOPS = [['8th St & Lorne — BUS CREW', -690, -35, true], ['8th St & McPherson', -548, -40], ['Victoria & 8th', -168, -110], ['Victoria & Taylor', -165, -900], ['Victoria & Hilliard', -162, -1300], ['Ruth & Victoria', -230, -1635], ['Exhibition — Ruth & Lorne', -690, -1626], ['Lorne & Taylor', -728, -880], ['Lorne & 3rd', -735, -545]];
const BROADWAY = (x, y, S) => (S._bw ||= S.roads.filter(r => r.n === 'Broadway Avenue')).some(r => r.pts.some(p => Math.hypot(p[0] - x, p[1] - y) < 18));

function buildRoute(S, ground) {
  let pts = [];
  for (const [n, ax, a, b, band] of LEGS) { const o = ax === 'x' ? 1 : 0; const P = [];
    // densify every OSM way of the street (2 m) so every bin sees every carriageway
    for (const r of S.roads) if (r.n === n) for (let i = 0; i < r.pts.length - 1; i++) { const p0 = r.pts[i], p1 = r.pts[i + 1], L = Math.hypot(p1[0] - p0[0], p1[1] - p0[1]), m = Math.max(1, Math.ceil(L / 2));
      for (let k = 0; k <= m; k++) { const p = [p0[0] + (p1[0] - p0[0]) * k / m, p0[1] + (p1[1] - p0[1]) * k / m], v = ax === 'x' ? p[0] : p[1], w = p[o]; if (w >= band[0] && w <= band[1] && v >= Math.min(a, b) && v <= Math.max(a, b)) P.push(p); } }
    // bin along the street every 10 m; on a divided street (8th St, north Victoria) keep only the carriageway on the bus's right
    // (M4d: averaging both carriageways put the bus on the median), on a single street that's just the centreline
    const fwd = b > a ? 1 : -1, rightSign = ax === 'x' ? -fwd : fwd;   // eastbound: right = smaller y; southbound: right = smaller x
    const bins = new Map(); for (const p of P) { const v = ax === 'x' ? p[0] : p[1], k = Math.round(v / 10); (bins.get(k) || bins.set(k, []).get(k)).push(p[o]); }
    for (const [k, ws] of bins) { const ext = rightSign > 0 ? Math.max(...ws) : Math.min(...ws), near = ws.filter(w => Math.abs(w - ext) < 4); bins.set(k, [near.reduce((s2, w) => s2 + w, 0), near.length]); }
    let Q = [...bins.entries()].sort((p, q) => (b > a ? 1 : -1) * (p[0] - q[0])).map(([k, e]) => [k * 10, e[0] / e[1]]);
    Q = Q.map((q, i) => { let sm = 0, n = 0; for (let j = Math.max(0, i - 3); j <= Math.min(Q.length - 1, i + 3); j++) { sm += Q[j][1]; n++; } return [q[0], sm / n]; });
    for (const [v, w] of Q) { const p = ax === 'x' ? [v, w] : [w, v]; if (!pts.length || Math.hypot(p[0] - pts[pts.length - 1][0], p[1] - pts[pts.length - 1][1]) > 3) pts.push(p); } }
  // Chaikin rounding at the corners, then right-hand lane offset, resample at 2 m
  for (let it = 0; it < 3; it++) { const q = []; for (let i = 0; i < pts.length; i++) { const A = pts[i], B = pts[(i + 1) % pts.length]; q.push([A[0] * 0.75 + B[0] * 0.25, A[1] * 0.75 + B[1] * 0.25], [A[0] * 0.25 + B[0] * 0.75, A[1] * 0.25 + B[1] * 0.75]); } pts = q; }
  const off = pts.map((p, i) => { const A = pts[(i + pts.length - 1) % pts.length], B = pts[(i + 1) % pts.length], a = Math.atan2(B[1] - A[1], B[0] - A[0]); return [p[0] + Math.sin(a) * 2.3, p[1] - Math.cos(a) * 2.3]; });
  off.push(off[0]); const X = [], Y = []; let carry = 0;
  for (let i = 0; i < off.length - 1; i++) { const a = off[i], b = off[i + 1], L = Math.hypot(b[0] - a[0], b[1] - a[1]); let s = carry; while (s < L) { X.push(a[0] + (b[0] - a[0]) * s / L); Y.push(a[1] + (b[1] - a[1]) * s / L); s += 2; } carry = s - L; }
  const N = X.length, H = (k) => Math.atan2(Y[(k + 1) % N] - Y[k % N], X[(k + 1) % N] - X[k % N]);
  // corner speed cap: heading change across the next 12 m
  const CAP = new Float32Array(N); for (let i = 0; i < N; i++) { let d = Math.abs(H(i + 6) - H(i)); if (d > Math.PI) d = 2 * Math.PI - d; CAP[i] = Math.max(3.5, 10 * (1 - d / 1.7)); }
  return { X, Y, N, L: N * 2, CAP, Z: X.map((x, i) => ground.at(x, Y[i])) };
}

export function buildBus({ scene, S, ground, T, col, DAY, player, MS, life }) {
  const R = buildRoute(S, ground); if (R.N < 50) { console.warn('bus: route too short', R.N); return null; }
  const bad = []; for (let i = 0; i < R.N; i += 5) if (BROADWAY(R.X[i], R.Y[i], S)) bad.push([Math.round(R.X[i]), Math.round(R.Y[i])]);
  if (bad.length) console.warn('bus: route touches Broadway at', bad.slice(0, 4));
  const at = (s) => { s = ((s % R.L) + R.L) % R.L; const f = s / 2, i = Math.floor(f) % R.N, j = (i + 1) % R.N, t = f - Math.floor(f); return { x: R.X[i] + (R.X[j] - R.X[i]) * t, y: R.Y[i] + (R.Y[j] - R.Y[i]) * t, z: R.Z[i] + (R.Z[j] - R.Z[i]) * t, a: Math.atan2(R.Y[j] - R.Y[i], R.X[j] - R.X[i]) }; };
  const nearestS = (x, y) => { let bi = 0, bd = 1e18; for (let i = 0; i < R.N; i++) { const d = (R.X[i] - x) ** 2 + (R.Y[i] - y) ** 2; if (d < bd) { bd = d; bi = i; } } return bi * 2; };
  // ---- stops: shelter, bench, flag sign; the hub gets sandbags + crew ----
  const K = new Kit({ col, ground, name: 'bus' }); const steel = mat({ map: T.steel, tint: 0x7a8084 }), glassM = mat({ tint: 0x9ab0b8, transparent: true, opacity: 0.35 }), wood = mat({ map: T.board, tint: 0x6a5038 });
  const signT = signTex(256, 512, '#f2f0ea', [{ t: 'BCT', size: 90, color: '#1a4a9a', y: 120 }, { t: 'BUS', size: 70, color: '#c02020', y: 230 }, { t: 'STOP', size: 70, color: '#c02020', y: 310 }, { t: 'ARMOURED', size: 32, color: '#222', y: 400 }, { t: 'SERVICE', size: 32, color: '#222', y: 440 }], { border: '#1a4a9a', bw: 8, grime: 0.4 });
  const stops = [];
  for (const [name, sx, sy, hub] of STOPS) { const s = nearestS(sx, sy), a = at(s), rx = Math.sin(a.a), ry = -Math.cos(a.a); const cx = a.x + rx * 5.2, cy = a.y + ry * 5.2, z = ground.at(cx, cy);
    if (BROADWAY(cx, cy, S)) { console.warn('bus: skipping stop on Broadway', name); continue; }
    K.box(cx, cy, z, 4.2, 1.5, 0.12, mat({ map: T.concrete, tint: 0xb8b4ac }), { a: a.a, top: true });
    const bx = cx + rx * 0.7, by = cy + ry * 0.7; K.box(bx, by, z + 2.3, 4.0, 0.06, 1.3, glassM, { a: a.a }); K.box(bx, by, z + 2.5, 4.4, 1.6, 0.1, steel, { a: a.a });
    for (const u of [-2, 2]) K.cyl(bx + Math.cos(a.a) * u, by + Math.sin(a.a) * u, z, 0.05, 2.5, steel, { c: true });
    K.box(cx + rx * 0.3, cy + ry * 0.3, z + 0.45, 2.4, 0.45, 0.08, wood, { a: a.a, top: true });
    const px = cx - Math.cos(a.a) * 3.0, py = cy - Math.sin(a.a) * 3.0; K.cyl(px, py, z, 0.05, 2.8, steel, { c: true }); K.plane(px - rx * 0.06, py - ry * 0.06, z + 2.4, 0.5, 1.0, mat({ map: signT }), Math.atan2(-rx, ry)); K.plane(px + rx * 0.06, py + ry * 0.06, z + 2.4, 0.5, 1.0, mat({ map: signT }), Math.atan2(rx, -ry));
    if (hub) for (let u = -6; u <= 6; u += 1.6) { const hx = cx + rx * 3.2 + Math.cos(a.a) * u, hy = cy + ry * 3.2 + Math.sin(a.a) * u; K.box(hx, hy, ground.at(hx, hy), 1.5, 0.7, 0.9, mat({ map: T.fabric, tint: 0x9a8a60 }), { a: a.a, c: true }); }
    stops.push({ name, s, x: cx, y: cy, hub: !!hub, a: a.a, rx, ry }); }
  window.__BUSSTOPS = stops;   // m27: ambpeds.js puts people waiting at the East-side stops
  K.build(scene);
  // ---- the bus ----
  const g = new THREE.Group(); g.name = 'tranzit'; scene.add(g);
  const M = (c, map) => map ? mat({ map, tint: c }) : mat(c); const BX = (lx, h, ly, x, y, z, m) => { const b = new THREE.Mesh(new THREE.BoxGeometry(lx, h, ly), m); b.position.set(x, z + h / 2, y); g.add(b); return b; };
  const body = M(0xe8e4d6, T.steel), blue = M(0x1a4a9a, T.steel), red = M(0xb02a22, T.steel), dark = M(0x1a1a1c), cage = M(0x2a2a2a), plate = M(0x6a5040, T.steel), plateG = M(0x5a5e60, T.steel), win = mat(0x1a2026);
  BX(12.2, 2.6, 2.55, 0, 0, 0.55, body); BX(12.25, 0.35, 2.6, 0, 0, 0.55, dark); BX(12.25, 0.22, 2.6, 0, 0, 1.25, blue); BX(12.25, 0.08, 2.6, 0, 0, 1.5, red); BX(12.0, 0.25, 2.45, 0, 0, 3.15, M(0xd0ccbe, T.steel));
  for (const s2 of [-1, 1]) { BX(9.6, 0.95, 0.04, -0.6, s2 * 1.29, 1.95, win); for (let k = 0; k < 24; k++) BX(0.05, 1.0, 0.05, -5.2 + k * 0.4, s2 * 1.33, 1.93, cage); BX(9.8, 0.05, 0.05, -0.6, s2 * 1.33, 2.45, cage); BX(9.8, 0.05, 0.05, -0.6, s2 * 1.33, 1.93, cage); }
  BX(0.04, 1.2, 2.3, 6.11, 0, 1.8, win); for (let k = 0; k < 9; k++) BX(0.06, 1.25, 0.05, 6.16, -1.0 + k * 0.25, 1.78, cage);
  const dest = signTex(512, 96, '#101010', [{ t: '07 ARMOURED · NOT IN SERVICE', size: 40, color: '#ffb020', y: 60, glow: '#ff8000', blur: 6 }], { grime: 0 }); { const p = new THREE.Mesh(new THREE.PlaneGeometry(2.0, 0.36), new THREE.MeshBasicMaterial({ map: dest })); p.position.set(6.13, 3.0, 0); p.rotation.y = Math.PI / 2; g.add(p); }
  { const t = signTex(1024, 128, null, [{ t: 'BRIDGE CITY TRANZIT', size: 84, color: '#1a4a9a', y: 88 }], { grime: 0.5 }); for (const s2 of [-1, 1]) { const p = new THREE.Mesh(new THREE.PlaneGeometry(5.2, 0.62), mat({ map: t, transparent: true, alphaTest: 0.1 })); p.position.set(-0.6, 1.13, s2 * 1.34); p.rotation.y = s2 > 0 ? 0 : Math.PI; g.add(p); } }
  // plow (wedge of plates), scrap plates, wheels, roof turret ring + MG
  { // V-wedge of two welded steel plates (boxes: proper normals, no black facets) + a bottom blade + ribs
    for (const s2 of [-1, 1]) { const pw = new THREE.Mesh(new THREE.BoxGeometry(1.62, 0.72, 0.08), plate); pw.position.set(6.66, 0.62, s2 * 0.62); pw.rotation.y = s2 * 0.86; g.add(pw); const rb = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.08, 0.1), plateG); rb.position.set(6.66, 0.92, s2 * 0.64); rb.rotation.y = s2 * 0.86; g.add(rb); }
    BX(0.12, 0.16, 2.5, 6.2, 0, 0.3, plateG);
    for (let k = -3; k <= 3; k++) { const b = BX(0.1, 0.1, 0.1, 6.5, k * 0.36, 0.3, cage); b.scale.set(1, 1, 1); } }
  for (let k = 0; k < 8; k++) { const p = BX(1.4 + (k % 3) * 0.5, 0.55 + (k % 2) * 0.12, 0.06, -5 + k * 1.4, (k % 2 ? 1 : -1) * 1.31, 0.14 + (k % 3) * 0.04, k % 3 ? plate : plateG);   /* skirt plates kept below the fleet name */ p.rotation.x = (k % 2 ? 1 : -1) * 0.06; }
  for (const u of [4.0, -3.6]) for (const s2 of [-1, 1]) { const w = new THREE.Mesh(new THREE.CylinderGeometry(0.52, 0.52, 0.34, 14).rotateX(Math.PI / 2), dark); w.position.set(u, 0.52, s2 * 1.12); g.add(w); }
  const turret = new THREE.Group(); turret.position.set(-1.5, 3.4, 0); g.add(turret);
  { const ring = new THREE.Mesh(new THREE.TorusGeometry(0.9, 0.1, 6, 16).rotateX(Math.PI / 2), cage); turret.add(ring); for (let k = 0; k < 8; k++) { const a = k / 8 * Math.PI * 2; const sp = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.6, 0.06), plateG); sp.position.set(Math.cos(a) * 0.95, 0.3, Math.sin(a) * 0.95); sp.rotation.y = -a + Math.PI / 2; turret.add(sp); }
    const mg = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.12, 0.12), dark); mg.position.set(0.7, 0.75, 0); turret.add(mg); const brl = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.8, 6).rotateZ(Math.PI / 2), dark); brl.position.set(1.6, 0.77, 0); turret.add(brl); }
  const hl = []; for (const s2 of [-0.9, 0.9]) { const h = new THREE.Mesh(new THREE.CircleGeometry(0.14, 10), new THREE.MeshBasicMaterial({ color: 0xfff0c0 })); h.position.set(6.13, 1.1, s2); h.rotation.y = Math.PI / 2; g.add(h); hl.push(h); }
  // M.E.R.V.: fare-box torso, destination-sign face, one red eye, hands on the wheel
  { const mv = new THREE.Group(); mv.position.set(5.0, 0.9, 0.7); g.add(mv);
    const torso = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.8, 0.5), M(0x8a9094, T.steel)); torso.position.y = 0.6; mv.add(torso);
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.3, 0.46), dark); head.position.y = 1.2; mv.add(head);
    const face = new THREE.Mesh(new THREE.PlaneGeometry(0.4, 0.16), new THREE.MeshBasicMaterial({ map: signTex(256, 96, '#000', [{ t: 'M.E.R.V.', size: 54, color: '#ffb020', y: 62 }], { grime: 0 }) })); face.position.set(0.19, 1.22, 0); face.rotation.y = Math.PI / 2; mv.add(face);
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.04, 8, 6), new THREE.MeshBasicMaterial({ color: 0xff2010 })); eye.position.set(0.19, 1.34, 0.12); mv.add(eye);
    for (const s2 of [-1, 1]) { const arm = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.07, 0.07), M(0x5a5e60, T.steel)); arm.position.set(0.3, 0.85, s2 * 0.2); arm.rotation.z = -0.3; mv.add(arm); }
    const slot = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.05, 0.2), M(0xd8a820)); slot.position.set(0.23, 0.75, 0); mv.add(slot); }
  // a crew gunner on the turret (steps down inside when you take it)
  const gunner = makeRigged('civ', { coat: 0x1a4a9a, hatc: 0x2a2a2a, plain: true, gun: true }); gunner.position.set(-1.5, 2.55, 0); gunner.rotation.y = Math.PI / 2; g.add(gunner);
  g.traverse(o => { o.frustumCulled = false; });
  const BUS = { s: stops.length ? ((stops[0].s - 200) % R.L + R.L) % R.L : 0, v: 0, vmax: 10, state: 'run', dwell: 0, next: 0, riding: false, t: 0, quipT: 0 };
  const headPos = new THREE.Vector3(); DAY?.addLight({ pos: () => headPos, col: new THREE.Color(2.2, 2.0, 1.6), r: 20, pri: 0.14, k: () => (DAY?.n || 0) > 0.2 ? 1 : 0.2 });
  const QUIPS = { board: ["Fare is one bullet or one can of beans. Exact change not required.", "Welcome aboard. Please keep your limbs inside the cage. You will want them later.", "Hold on. I brake for nothing."], stop: ["This stop: %s. Mind the gap. The gap may bite.", "%s. Doors open. Zombies, please wait for the next bus.", "Now arriving: %s. Schedule adherence: 100 percent. Passenger survival: improving."], plow: ["Obstruction removed.", "That was not a passenger.", "Transfer denied."], off: ["Thank you for riding Bridge City Tranzit. Your transfer is valid until you die.", "Exit at the rear. Or the roof. I am not your mother."], bw: ["Broadway is not on my route. Broadway will never be on my route."] };
  const say = (k, name) => { const L = QUIPS[k]; const t = L[Math.floor(Math.random() * L.length)].replace('%s', name || ''); MS?.pop?.('M.E.R.V.: ' + t, '#ffb020'); };
  const prompt = document.createElement('div'); prompt.style.cssText = 'position:fixed;left:50%;bottom:30%;transform:translateX(-50%);font:600 17px Questrial,sans-serif;color:#fff;background:rgba(0,0,0,0.55);padding:6px 14px;border-radius:5px;display:none;z-index:30;pointer-events:none'; document.body.appendChild(prompt);
  let canBoard = false, pose = null;
  const seat = () => { const c = Math.cos(pose.yaw), s = Math.sin(pose.yaw); return { x: pose.x - c * 1.5, y: pose.y - s * 1.5, z: pose.z + 3.45 }; };
  const mount = () => { BUS.riding = true; window.__RIDING = 'bus'; gunner.visible = false; player.mode = 'walk'; const q = seat(); player.p.x = q.x; player.p.y = q.y; player.z = q.z; say('board'); };
  const dismount = () => { BUS.riding = false; window.__RIDING = null; gunner.visible = true; const rx = Math.sin(pose.yaw), ry = -Math.cos(pose.yaw); if (BUS.v > 5) life?.hurt?.(Math.round(BUS.v * 1.5), 'JUMPED OFF THE BUS', 'leg'); player.spawn(pose.x + rx * 3.0, pose.y + ry * 3.0, pose.yaw); say('off'); };
  addEventListener('keydown', (e) => { if (e.code !== 'KeyT' || e.repeat || MS?.dlg?.active || player.driving) return; if (BUS.riding) { e.stopImmediatePropagation(); dismount(); } else if (canBoard && !MS?.talkable && window.__RIDING == null) { e.stopImmediatePropagation(); mount(); } }, true);
  const hitCD = { p: 0, q: 0 };
  const api = {
    BUS, R, stops, at, mount, dismount, get pose() { return pose; },
    update(dt) { if (!dt) return; BUS.t += dt; hitCD.p -= dt; hitCD.q -= dt;
      const st = stops[BUS.next], L = R.L; const dS = st ? ((st.s - BUS.s) % L + L) % L : 1e9;
      if (BUS.state === 'run') { let cap = BUS.vmax; for (let k = 0; k < 24; k += 2) { const i = ((Math.floor((((BUS.s + k) % L) + L) % L / 2) % R.N) + R.N) % R.N; cap = Math.min(cap, R.CAP[i]); } const vt = Math.min(cap, Math.sqrt(2 * 0.9 * Math.max(0, dS - 0.2)) + 0.3); BUS.v += Math.max(-2.2 * dt, Math.min(1.0 * dt, vt - BUS.v)); if (dS < 0.5) { BUS.v = 0; BUS.state = 'dwell'; BUS.dwell = st.hub ? 18 : 10; if (BUS.riding || Math.hypot(player.p.x - st.x, player.p.y - st.y) < 30) say('stop', st.name); } }
      else { BUS.v = 0; if ((BUS.dwell -= dt) <= 0) { BUS.state = 'run'; BUS.next = (BUS.next + 1) % stops.length; } }
      // the player's car (or a parked car) right ahead: wait for it instead of driving through
      const ahead = at(BUS.s + 9), VEH = window.__VEH, va = VEH?.active; if (va && Math.hypot(va.x - ahead.x, va.y - ahead.y) < 4.5) BUS.v = Math.min(BUS.v, 0);
      // traffic cars in the lane ahead: brake behind them, then after a few seconds creep forward and shove them out of the lane
      { const TR = window.__TRAF; if (TR?.list?.length && pose) { const c = Math.cos(pose.yaw), s = Math.sin(pose.yaw); let blk = Infinity;
        for (const k of TR.list) { const dx = k.x - pose.x, dy = k.y - pose.y; if (Math.abs(dx) > 30 || Math.abs(dy) > 30) continue; const u = dx * c + dy * s, v = -dx * s + dy * c;
          if (u > 4 && u < 22 && Math.abs(v) < 2.4) blk = Math.min(blk, u);
          if (u > -7.6 && u < 8.4 && Math.abs(v) < 2.5) { const sg = v >= 0 ? 1 : -1, push = Math.min(0.5, 2.5 - Math.abs(v)); k.x += -s * sg * push; k.y += c * sg * push; k.v *= 0.3; k.shoveT = 2.5; if (BUS.v > 4) k.hp = (k.hp ?? 100) - BUS.v; BUS.shoved = (BUS.shoved || 0) + dt; TR.seat?.(k); } }
        if (blk < Infinity) { BUS.blockT = (BUS.blockT || 0) + dt; BUS.v = Math.min(BUS.v, BUS.blockT < 3 ? Math.max(0, (blk - 8.5) * 0.5) : 2.2); } else BUS.blockT = 0; } }
      BUS.s = (((BUS.s + BUS.v * dt) % L) + L) % L;
      const A = at(BUS.s - 3.8), B = at(BUS.s + 4.0), C = at(BUS.s); pose = { x: C.x, y: C.y, z: (A.z + B.z) / 2, yaw: Math.atan2(B.y - A.y, B.x - A.x), pitch: Math.atan2(B.z - A.z, 7.8) };
      g.position.copy(V(pose.x, pose.y, pose.z)); g.rotation.order = 'YZX'; g.rotation.set(0, pose.yaw, pose.pitch); turret.rotation.y = BUS.riding ? -(player.yaw - pose.yaw) : Math.sin(BUS.t * 0.4) * 0.8;
      { const c = Math.cos(pose.yaw), s = Math.sin(pose.yaw); headPos.copy(V(pose.x + c * 12, pose.y + s * 12, pose.z + 2)); }
      if (BUS.riding) { const q = seat(); player.p.x = q.x; player.p.y = q.y; player.z = q.z; player.vz = 0; player.v = 0; player.hv = { x: 0, y: 0 }; player.sub = 'ground'; if (life?.dead) { BUS.riding = false; window.__RIDING = null; gunner.visible = true; } }
      canBoard = !BUS.riding && BUS.v < 0.8 && !player.driving && Math.hypot(player.p.x - pose.x, player.p.y - pose.y) < 8;
      const show = (canBoard || BUS.riding) && !MS?.dlg?.active && !MS?.talkable; prompt.style.display = show ? 'block' : 'none'; if (show) prompt.textContent = BUS.riding ? 'T — hop off the bus' : 'T — ride the bus turret (Bridge City Tranzit)';
      // body collision + plow
      const c = Math.cos(pose.yaw), s = Math.sin(pose.yaw); const loc = (x, y) => { const dx = x - pose.x, dy = y - pose.y; return { u: dx * c + dy * s, v: -dx * s + dy * c }; };
      if (!BUS.riding && !player.driving) { const q = loc(player.p.x, player.p.y); if (Math.abs(q.u) < 6.6 && Math.abs(q.v) < 1.6 && player.z < pose.z + 3.4) { const sg = q.v >= 0 ? 1 : -1, push = 1.6 + 0.5 - Math.abs(q.v); player.p.x += -s * sg * push; player.p.y += c * sg * push; if (BUS.v > 2 && q.u > 3 && hitCD.p <= 0) { hitCD.p = 1.2; life?.hurt?.(Math.min(60, Math.round(BUS.v * 4)), 'HIT BY THE BUS', 'leg'); } } }
      if (BUS.v > 1 && life) { for (const z of life.zombies) { const u = z.userData; if (u.dead) continue; const zx = u.x ?? z.position.x, zy = u.y ?? -z.position.z; if (Math.abs(zx - pose.x) > 12 || Math.abs(zy - pose.y) > 12) continue; const q = loc(zx, zy); if (q.u > -6.5 && q.u < 7.6 && Math.abs(q.v) < 1.9) { life.killZombie(z, 'bus', { x: pose.x, y: pose.y }, 2); if (hitCD.q <= 0 && (BUS.riding || Math.hypot(player.p.x - pose.x, player.p.y - pose.y) < 25)) { hitCD.q = 6; say('plow'); } } }
        for (const n of life.npcs) { const u = n.userData; if (u.dead || u.faction === 'buscrew' || u.faction === 'railcrew' || u.x == null) continue; if (Math.abs(u.x - pose.x) > 12 || Math.abs(u.y - pose.y) > 12) continue; const q = loc(u.x, u.y); if (q.u > -6.5 && q.u < 7.6 && Math.abs(q.v) < 1.9) { if (u.hostile || u.faction === 'clowns') { u.dead = true; u.hp = 0; ragdollStart(n, pose.x, pose.y, 1.8); } else { u.x += -s * (q.v >= 0 ? 1 : -1) * 2.5; u.y += c * (q.v >= 0 ? 1 : -1) * 2.5; } } } }
    },
  };
  // ---- the Bus Crew at the 8th & Lorne hub ----
  const hub = stops.find(s => s.hub);
  if (life && hub) { const add = (gg, x, y, o = {}) => { const n = life.addNpc(gg, x, y, { role: o.role || 'civ', idle: true, yaw: o.yaw }); if (n) Object.assign(n.userData, { faction: 'buscrew' }, o.ud || {}); return n; };
    const a = at(hub.s).a, rx = Math.sin(a), ry = -Math.cos(a);
    const chief = add(makeRigged('civ', { coat: 0x1a4a9a, hatc: 0x2a2a2a, plain: true }), hub.x + rx * 2.0 - Math.cos(a) * 4, hub.y + ry * 2.0 - Math.sin(a) * 4, { yaw: a + Math.PI / 2, ud: { essential: true, name: 'Dispatcher Rosie Lafond' } });
    for (const [u, d, gun] of [[5, 4, true], [-7, 4.5, false], [8, 2, false]]) add(makeRigged('civ', { coat: 0x1a4a9a, hatc: 0x2a2a2a, plain: true, gun }), hub.x + rx * d + Math.cos(a) * u, hub.y + ry * d + Math.sin(a) * u, { role: gun ? 'guard' : 'civ', yaw: a });
    VOICES.rosie ||= { name: 'Dispatcher Rosie Lafond', pitch: 230, speed: 28, wave: 'triangle', vary: 0.14, formant: 1100, gain: 0.13 };
    const T2 = window.__EXPO?.talkers; if (T2 && chief) T2.push({ g: chief, name: 'Dispatcher Rosie Lafond', lines: [
      ['rosie', "Bus Crew. Bridge City Tranzit, armoured division. Which is one bus. But it's a good bus."],
      ['rosie', "Route 07: 8th, down Victoria, along Ruth past the Exhibition, back up Lorne. Nine stops. She runs all day and all night."],
      ['player', "Why not Broadway? That's where everybody is."],
      ['rosie', "That's Omerta turf. We tried it once. Lost two windows and a driver. Now MERV drives, and MERV doesn't do Broadway."],
      ['rosie', "Wait at any stop. When she stops, T to climb up to the turret. T again to get off. Don't jump at speed — he won't stop for you."]] }); }
  console.log('bus: route', Math.round(R.L), 'm,', stops.length, 'stops');
  api.route = R; return api;
}
