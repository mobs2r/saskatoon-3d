// Task Force Kestrel (fictional military unit) — base of operations on the Senator Sid Buckwold Bridge deck.
// Checkpoints (sandbags + grindable jersey barriers + boom gates) at both ends of the deck, 3 humvees, a generic utility
// helicopter (no insignia) on a painted helipad, olive-drab tents, the parody "C.D.R.O. — Centre for Disease Response &
// Overreach" decon area (white tent with biohazard trefoil, hazmat suits on racks, triage cots, body bags, medical crates),
// floodlight towers, generator, radio mast, supply crates and a fuel bladder. The west carriageway stays a clear lane; the
// underpass below is untouched (everything sits on the deck).
import * as THREE from 'three';
import { V } from './world.js';
import { psxMaterial } from './psx.js';
import { uvBox } from './uvbox.js';

export function buildMilitary({ scene, S, col: COL, life, makePerson, DAY, T = {} }) {
  const br = (S.bridges || []).filter(b => /Buckwold/.test(b.n || ''));
  if (!br.length) return null;
  // deck height: nearest Buckwold carriageway, interpolated along its polyline
  const deck = (x, y) => { let best = null, bd = 1e9; for (const b of br) { const P = b.pts; for (let i = 0; i < P.length - 1; i++) { const a = P[i], c = P[i + 1], dx = c[0] - a[0], dy = c[1] - a[1], L2 = dx * dx + dy * dy || 1; let t = ((x - a[0]) * dx + (y - a[1]) * dy) / L2; t = Math.max(0, Math.min(1, t)); const px = a[0] + dx * t, py = a[1] + dy * t, d = Math.hypot(x - px, y - py); if (d < bd) { bd = d; best = a[2] + (c[2] - a[2]) * t; } } } return best; };
  // every collider sits on the deck: give it a zBot so nothing blocks Sask Cres / the river path underneath
  const col = { addBox: (x, y, sx, sy, a, o) => COL.addBox(x, y, sx, sy, a, Object.assign({ zBot: o.zTop - 4 }, o)) };
  const g = new THREE.Group(); g.name = 'military';
  const M = (c, map) => psxMaterial(map ? { tint: c, map } : { tint: c }), olive = M(0x7a8050, T.fabric), oliveD = M(0x60663e, T.fabric), tan = M(0xc8b890, T.fabric), white = M(0xf0eee8, T.fabric), grey = M(0x9a9c9e, T.steel), dark = M(0x3a3c3a, T.steel), red = M(0xc02a20), conc = M(0xd0ccc4, T.jersey || T.concrete), paint = M(0x6e7448, T.steel);
  const box = (sx, sy, sz, m, x, y, z, ry = 0) => { const b = new THREE.Mesh(uvBox(sx, sy, sz, 1.5), m); b.position.copy(V(x, y, z)); b.rotation.y = ry; g.add(b); return b; };
  const cyl = (r, h, m, x, y, z, seg = 10) => { const c = new THREE.Mesh(new THREE.CylinderGeometry(r, r, h, seg), m); c.position.copy(V(x, y, z)); g.add(c); return c; };
  // carriageway centrelines: east (northbound, x≈-590) and west (x≈-603) — props go on the east one, west stays clear
  const ex = (y, b = br[0]) => { const P = b.pts; for (let i = 0; i < P.length - 1; i++) if ((P[i][1] - y) * (P[i + 1][1] - y) <= 0) { const t = (y - P[i][1]) / (P[i + 1][1] - P[i][1] || 1); return P[i][0] + (P[i + 1][0] - P[i][0]) * t; } return P[0][0]; };
  const tex = (draw, w = 128, h = 128) => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; };
  const signM = (draw, w, h) => new THREE.MeshBasicMaterial({ map: tex(draw, w, h), side: THREE.DoubleSide });

  // ---- checkpoints at both ends: sandbag walls, jersey barriers (grindable), boom gate, guard booth ----
  for (const [y0, dir] of [[602, 1], [812, -1]]) for (const bb of br) {
    const cx = ex(y0, bb), z = deck(cx, y0), east = bb === br[0];
    for (const off of [-4.5, -2.5, 2.5, 4.5]) { const x = cx + off; box(2.0, 0.6, 0.3, conc, x, y0, z + 0.15); box(2.0, 0.36, 0.3, conc, x, y0, z + 0.45); box(2.0, 0.22, 0.22, conc, x, y0, z + 0.71); col.addBox(x, y0, 2.0, 0.6, 0, { zTop: z + 0.8, kind: 'jersey' }); }
    for (let k = 0; k < 6; k++) box(0.9, 0.5, 0.32, tan, cx - 5.0 + (k % 2) * 0.1, y0 + dir * (1.2 + k * 0.0), z + 0.16 + Math.floor(k / 2) * 0.3);
    if (!east) { for (const off of [-1, 1]) box(0.3, 0.3, 1.1, red, cx + off * 1.6, y0, z + 0.55); continue; }
    box(1.6, 1.6, 2.4, olive, cx + 4.6, y0 + dir * 1.5, z + 1.2); col.addBox(cx + 4.6, y0 + dir * 1.5, 1.6, 1.6, 0, { zTop: z + 2.4, kind: 'building' });
    box(0.3, 0.3, 1.1, red, cx - 1.6, y0, z + 0.55); const arm = box(3.6, 0.1, 0.1, white, cx + 0.2, y0, z + 1.05); arm.rotation.z = 0.0;
    for (let k = 0; k < 4; k++) box(0.4, 0.11, 0.11, red, cx - 1.0 + k * 0.9, y0, z + 1.05);
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 0.9), signM((c, w, h) => { c.fillStyle = '#e8e4d8'; c.fillRect(0, 0, w, h); c.fillStyle = '#b02018'; c.font = 'bold 30px Questrial'; c.textAlign = 'center'; c.fillText('MILITARY CHECKPOINT', w / 2, 40); c.fillStyle = '#222'; c.font = '22px Questrial'; c.fillText('TASK FORCE KESTREL · HALT', w / 2, 80); }, 360, 110));
    sign.position.copy(V(cx + 4.6, y0 + dir * 0.68, z + 1.7)); g.add(sign);
  }
  // ---- helipad + generic utility helicopter (no insignia) ----
  { const y = 770, x = ex(y) + 0.5, z = deck(x, y);
    const pad = new THREE.Mesh(new THREE.CircleGeometry(5.2, 28).rotateX(-Math.PI / 2), signM((c, w, h) => { c.fillStyle = '#3a3c3a'; c.fillRect(0, 0, w, h); c.strokeStyle = '#e8e4d8'; c.lineWidth = 10; c.beginPath(); c.arc(w / 2, h / 2, w / 2 - 12, 0, 7); c.stroke(); c.fillStyle = '#e8e4d8'; c.font = 'bold 150px Questrial'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('H', w / 2, h / 2 + 8); }, 256, 256));
    pad.position.copy(V(x, y, z + 0.03)); g.add(pad);
    const hz = z + 0.35, hm = M(0x5a6040, T.steel);
    box(2.2, 7.5, 2.0, hm, x, y + 0.5, hz + 1.2); box(1.9, 2.0, 1.4, M(0x2a3038), x, y + 4.4, hz + 1.3);                        // body + cockpit glass
    box(0.6, 6.5, 0.7, hm, x, y - 6.0, hz + 1.7); box(0.15, 1.6, 2.0, hm, x, y - 9.0, hz + 2.4);                              // tail boom + fin
    box(16, 0.4, 0.06, dark, x, y + 0.5, hz + 2.55); box(0.4, 16, 0.06, dark, x, y + 0.5, hz + 2.55);                          // main rotor (parked)
    for (const s of [-1, 1]) box(0.12, 4.5, 0.12, dark, x + s * 1.1, y + 0.6, hz - 0.2);                                       // skids
    col.addBox(x, y - 2, 2.4, 13, 0, { zTop: hz + 2.3, kind: 'car' });
  }
  // ---- humvees ----
  const humvee = (x, y, ry) => { const z = deck(x, y); const h = new THREE.Group(); const b = (sx, sy, sz, m, px, py, pz) => { const q = new THREE.Mesh(new THREE.BoxGeometry(sx, sz, sy), m); q.position.set(px, pz, -py); h.add(q); };
    b(2.2, 4.6, 0.9, paint, 0, 0, 0.95); b(2.0, 2.4, 0.75, paint, 0, -0.4, 1.75); b(2.24, 0.3, 0.25, dark, 0, 2.2, 0.65); b(2.24, 0.3, 0.25, dark, 0, -2.2, 0.65); b(1.9, 0.05, 0.5, M(0x2a3038), 0, 0.82, 1.8); for (const sx of [-1, 1]) for (const sy of [-1.5, 1.5]) { const w = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.45, 0.35, 10).rotateZ(Math.PI / 2), dark); w.position.set(sx * 1.0, 0.45, -sy); h.add(w); }
    h.position.copy(V(x, y, z)); h.rotation.y = ry; g.add(h); col.addBox(x, y, 2.2, 4.6, ry, { zTop: z + 2.1, kind: 'car' }); };
  humvee(ex(625) + 3.2, 625, 0.05); humvee(ex(632) + 3.2, 632, 0.05); humvee(ex(790) - 3.0, 790, Math.PI / 2 + 0.1);
  // ---- olive-drab tents (big), command tent ----
  const tent = (x, y, L, W, m) => { const z = deck(x, y), H = 3.0; const geo = new THREE.CylinderGeometry(W / 2, W / 2, L, 3, 1).rotateZ(Math.PI / 2).rotateY(Math.PI / 2); const t = new THREE.Mesh(geo, m); t.position.copy(V(x, y, z + W / 4 + 0.4)); t.scale.set(1, H / (W * 0.75), 1); g.add(t); box(W * 0.86, L, 0.9, m, x, y, z + 0.45); col.addBox(x, y, W * 0.9, L, 0, { zTop: z + H, kind: 'tent' }); };
  tent(ex(660) + 2.5, 660, 9, 5, olive); tent(ex(675) + 2.5, 675, 9, 5, oliveD); tent(ex(690) + 2.5, 690, 7, 5, olive);
  // ---- C.D.R.O. decon area (parody agency), biohazard trefoil, hazmat racks, triage cots, body bags, medical crates ----
  { const y = 720, x = ex(y) + 1.5, z = deck(x, y);
    const wt = M(0xe8e6e0); box(4.6, 8.0, 2.6, wt, x, y, z + 1.3); col.addBox(x, y, 4.6, 8, 0, { zTop: z + 2.6, kind: 'tent' });
    const bio = signM((c, w, h) => { c.fillStyle = '#f0d020'; c.fillRect(0, 0, w, h); c.fillStyle = '#111'; const cx = w / 2, cy = h / 2 - 10;
      for (let k = 0; k < 3; k++) { const a = -Math.PI / 2 + k * 2 * Math.PI / 3; c.beginPath(); c.arc(cx + Math.cos(a) * 22, cy + Math.sin(a) * 22, 22, 0, 7); c.fill(); }
      c.fillStyle = '#f0d020'; for (let k = 0; k < 3; k++) { const a = -Math.PI / 2 + k * 2 * Math.PI / 3; c.beginPath(); c.arc(cx + Math.cos(a) * 30, cy + Math.sin(a) * 30, 14, 0, 7); c.fill(); }
      c.beginPath(); c.arc(cx, cy, 9, 0, 7); c.fill(); c.fillStyle = '#111'; c.beginPath(); c.arc(cx, cy, 5, 0, 7); c.fill();
      c.font = 'bold 15px Questrial'; c.textAlign = 'center'; c.fillText('C.D.R.O.', cx, h - 26); c.font = '9px Questrial'; c.fillText('Centre for Disease Response & Overreach', cx, h - 10); }, 160, 160);
    for (const s of [-1, 1]) { const p = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 1.5), bio); p.position.copy(V(x + s * 2.31, y, z + 1.6)); p.rotation.y = s * Math.PI / 2; g.add(p); }
    const yel = M(0xd8c030); for (let k = 0; k < 5; k++) { box(0.5, 0.25, 1.5, yel, x - 4.0, y - 2.6 + k * 0.55, z + 1.0); } box(0.08, 3.2, 0.08, grey, x - 4.0, y - 1.5, z + 1.85); for (const yy of [y - 3.0, y + 0.1]) box(0.06, 0.06, 1.9, grey, x - 4.0, yy, z + 0.95);
    for (let k = 0; k < 3; k++) { box(0.8, 2.0, 0.1, M(0x6a7a5a), x + 3.4, y - 3 + k * 1.3, z + 0.55); for (const sx of [-0.35, 0.35]) box(0.05, 0.05, 0.5, grey, x + 3.4 + sx, y - 3 + k * 1.3, z + 0.25); }
    for (let k = 0; k < 4; k++) box(0.6, 1.9, 0.25, M(0x1a1c1a), x + 3.3 - (k % 2) * 0.9, y + 3.0 + Math.floor(k / 2) * 2.1, z + 0.13);
    for (let k = 0; k < 5; k++) { box(0.8, 0.6, 0.5, white, x - 3.2 + (k % 3) * 0.85, y + 4.6, z + 0.25 + Math.floor(k / 3) * 0.5); }
    for (let k = 0; k < 2; k++) box(0.1, 0.4, 0.4, red, x - 3.2 + k * 0.85, y + 4.29, z + 0.3);
  }
  // ---- floodlight towers, generator, radio mast, supply crates, fuel bladder ----
  for (const y of [640, 705, 760]) { const x = ex(y) + 4.9, z = deck(x, y); box(0.2, 0.2, 7, grey, x, y, z + 3.5); box(1.4, 0.3, 0.6, dark, x, y, z + 7.1); const lamp = box(1.2, 0.05, 0.4, new THREE.MeshBasicMaterial({ color: 0xfff8e0 }), x, y - 0.18, z + 7.05);
    box(1.8, 1.2, 1.0, olive, x - 0.6, y + 1.2, z + 0.5); DAY?.addLight({ pos: V(x - 4, y, z + 3), col: new THREE.Color(0.9, 0.92, 0.85), r: 16, k: () => DAY.n }); }
  { const y = 742, x = ex(y) + 4.3, z = deck(x, y); box(1.6, 2.6, 1.4, olive, x, y, z + 0.7); col.addBox(x, y, 1.6, 2.6, 0, { zTop: z + 1.4, kind: 'box' }); cyl(0.1, 1.2, dark, x + 0.4, y + 0.8, z + 2.0, 6);
    cyl(0.08, 14, grey, x + 1.2, y - 3, z + 7, 6); box(1.4, 0.06, 0.06, grey, x + 1.2, y - 3, z + 12.5); box(1.0, 0.06, 0.06, grey, x + 1.2, y - 3, z + 13.5); }
  { const y = 805, x = ex(y) + 3.6, z = deck(x, y); for (let k = 0; k < 9; k++) box(1.1, 1.1, 1.0, k % 3 ? M(0x6a5a3a) : olive, x + (k % 3) * 1.15 - 1.1, y + Math.floor(k / 3) % 2 * 1.15, z + 0.5 + (k > 5 ? 1.0 : 0)); col.addBox(x, y + 0.5, 3.5, 2.4, 0, { zTop: z + 2, kind: 'box' }); }
  { const y = 646, x = ex(y) + 3.0, z = deck(x, y); const fb = new THREE.Mesh(new THREE.SphereGeometry(1, 12, 8), M(0x2a2c26)); fb.scale.set(1.6, 0.45, 3.2); fb.position.copy(V(x, y, z + 0.4)); g.add(fb); col.addBox(x, y, 3, 6, 0, { zTop: z + 0.85, kind: 'box' }); }
  // ---- soldiers: Task Force Kestrel (fictional), guards at the checkpoints and pad; hostile only once provoked ----
  if (life && makePerson) for (const [y, dx, yaw] of [[603.5, 3.0, Math.PI / 2], [603.5, -3.6, Math.PI / 2], [810.5, 3.6, -Math.PI / 2], [770, 4.6, Math.PI], [720, -1.5, 0]]) {
    const x = ex(y) + dx, n = life.addNpc(makePerson({ vest: true, gun: true, coat: 0x5a6038, pants: 0x4a4e30, hatc: 0x464a2c, hat: true }), x, y, { role: 'guard', yaw, faction: 'kestrel' }); if (n) Object.assign(n.userData, { zAbs: deck(x, y), faction: 'kestrel', hp: 6 }), n.position.copy(V(x, y, deck(x, y)));
  }
  g.traverse(o => { if (o.isMesh) o.frustumCulled = false; }); scene.add(g); return g;
}

// grindable jersey-barrier tops (pushed into S.grind before grind lines are built)
export function militaryRails(S) {
  const br = (S.bridges || []).filter(b => /Buckwold/.test(b.n || '')), out = [];
  for (const b of br) { const P = b.pts; for (const y0 of [602, 812]) for (let i = 0; i < P.length - 1; i++) if ((P[i][1] - y0) * (P[i + 1][1] - y0) <= 0) {
    const t = (y0 - P[i][1]) / (P[i + 1][1] - P[i][1] || 1), cx = P[i][0] + (P[i + 1][0] - P[i][0]) * t, z = P[i][2] + (P[i + 1][2] - P[i][2]) * t;
    for (const off of [-4.5, -2.5, 2.5, 4.5]) out.push(['rail_abs', [[cx + off - 1, y0, z + 0.82], [cx + off + 1, y0, z + 0.82]]]); break; } }
  return out;
}
