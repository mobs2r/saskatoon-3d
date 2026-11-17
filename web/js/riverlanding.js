// M4 — River Landing as it was in 2007/09 (north bank, between the Buckwold and the broken Traffic Bridge). No Remai Modern:
// its site still holds the 1931 Gathercole Building (the old Technical Collegiate, taken down in 2009). Phase 1 riverfront:
// the Meewasin promenade with railings + heritage lamps, the grass amphitheatre steps, the spray pad, the River Landing pylon,
// Persephone Theatre's new Remai Arts Centre (opened Nov 2007; parody "Persephany"), the Farmers' Market in the old SL&P
// building (moved 2007; parody "Markit"), Parcel Y hoarding with a tower crane. Reached over the Buckwold through Kestrel's
// north gate: civilians get waved through the wicket in daylight (T at the gate) unless Kestrel is hostile.
import * as THREE from 'three';
import { V } from './world.js';
import { Kit, mat, basic, signTex, drapeSlab, rng } from './kit3.js';
import { bridgeFns, KESTREL_NORTH } from './military.js';

export const RL_ZONE = [-700, 806, -150, 1010];
export function prepRiverLanding(S) { (S.play.extra ||= []).push(RL_ZONE); }

export function buildRiverLanding({ scene, S, ground, T, col, DAY, player, MS }) {
  const K = new Kit({ col, ground, name: 'riverlanding' }); const gz = (x, y) => ground.at(x, y), rnd = rng(1931);
  const conc = mat({ map: T.concrete, tint: 0xd0ccc2 }), pav = mat({ map: T.concrete, tint: 0xb8a890 }), steel = mat({ map: T.steel, tint: 0x3a3e44 }), black = mat(0x1c1c1e), brick = mat({ map: T.facades, tint: 0xa0583e }), stone = mat({ map: T.concrete, tint: 0xd8cfb8 });
  const W = S.water?.[0], pipF = (x, y, f) => { let c = false; for (let i = 0, j = f.length - 1; i < f.length; j = i++) if ((f[i][1] > y) !== (f[j][1] > y) && x < (f[j][0] - f[i][0]) * (y - f[i][1]) / (f[j][1] - f[i][1]) + f[i][0]) c = !c; return c; };
  const wet = (x, y) => W && pipF(x, y, W.o);
  // riverbank edge (first dry point north of the water) per x
  const bank = (x) => { for (let y = 790; y < 900; y += 1) if (!wet(x, y) && gz(x, y) > 1) return y; return 850; };
  // ---------- Meewasin promenade: paved walk, rail on the river side (grindable), heritage lamps, benches ----------
  const rail = []; const PX0 = -560, PX1 = -230;
  for (let x = PX0; x <= PX1; x += 4) { const y = bank(x) + 5; rail.push([x, y]); }
  { const poly = [...rail.map(([x, y]) => [x, y - 0.5]), ...rail.slice().reverse().map(([x, y]) => [x, y + 7])]; scene.add(drapeSlab(ground, poly, 2, pav, 0.05, 3)); }
  const rpts = []; for (let i = 0; i < rail.length - 1; i++) { const a = rail[i], b = rail[i + 1], za = gz(...a), zb = gz(...b);
    K.beam([a[0], a[1], za + 1.05], [b[0], b[1], zb + 1.05], 0.06, steel); K.beam([a[0], a[1], za + 0.55], [b[0], b[1], zb + 0.55], 0.04, steel); K.cyl(a[0], a[1], za, 0.04, 1.08, steel);
    col.addSeg(a, b, { zTop: Math.max(za, zb) + 1.1, kind: 'rail' }); rpts.push([a[0], a[1], za + 1.08]); }
  K.grind('rail_abs', rpts);
  const lampM = mat(0x1e2a22), globe = basic(0xfff0c8);
  for (let i = 2; i < rail.length; i += 6) { const [x, y0] = rail[i], y = y0 + 6.2, z = gz(x, y); K.cyl(x, y, z, 0.09, 4.2, lampM, { c: true }); K.cyl(x, y, z, 0.18, 0.5, lampM); K.geo(new THREE.SphereGeometry(0.28, 8, 6).translate(x, z + 4.45, -y), globe);
    DAY?.addLight({ pos: V(x, y, z + 4.4), col: new THREE.Color(2.0, 1.6, 1.0), r: 12, pri: 1.3, k: () => (DAY.n || 0) > 0.3 ? 0.9 : 0 });
    if (i % 12 === 2) K.box(x + 2, y + 0.4, z, 1.8, 0.5, 0.45, mat({ map: T.board, tint: 0x5a4030 }), { c: true, top: true, kind: 'bench' }); }
  // ---------- amphitheatre: grass terraces stepping down toward the river, concrete edges (ledges) ----------
  { const cx = -405, cy = bank(-405) + 22; for (let k = 0; k < 6; k++) { const r = 10 + k * 3, z = gz(cx, cy) + k * 0.45, pts = [];
      for (let a = 0.25; a <= Math.PI - 0.25; a += 0.12) pts.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r * 0.6]);
      for (let i = 0; i < pts.length - 1; i++) { const p = pts[i], q = pts[i + 1]; K.box((p[0] + q[0]) / 2, (p[1] + q[1]) / 2, z - 0.4, Math.hypot(q[0] - p[0], q[1] - p[1]) + 0.05, 3, 0.85, i % 2 ? mat({ map: T.grass_dormant, tint: 0x9a9070 }) : mat({ map: T.grass_dormant, tint: 0x8a8264 }), { a: Math.atan2(q[1] - p[1], q[0] - p[0]), top: true });
        K.box((p[0] + q[0]) / 2, (p[1] + q[1]) / 2 - 1.5, z - 0.4, Math.hypot(q[0] - p[0], q[1] - p[1]) + 0.05, 0.4, 0.86, conc, { a: Math.atan2(q[1] - p[1], q[0] - p[0]), top: true }); } }
    K.box(cx, cy - 6, gz(cx, cy - 6), 14, 7, 0.45, conc, { top: true, c: false }); }
  // ---------- spray pad (dry for the season) + River Landing pylon ----------
  { const cx = -500, cy = bank(-500) + 26, z = gz(cx, cy); K.cyl(cx, cy, z, 9, 0.12, mat({ map: T.concrete, tint: 0x8aa0b0 }), { seg: 20, top: true });
    for (let k = 0; k < 9; k++) { const a = k / 9 * 6.28; K.cyl(cx + Math.cos(a) * 5, cy + Math.sin(a) * 5, z + 0.12, 0.12, 0.6 + (k % 3) * 0.5, mat(0x3a7ac0)); }
    const px = -560, py = bank(-560) + 30, pz = gz(px, py); K.box(px, py, pz, 1.4, 1.4, 6.5, stone, { c: true });
    const s = signTex(256, 1024, '#2a3a4a', [{ t: 'RIVER', size: 70, y: 380 }, { t: 'LANDING', size: 56, y: 470 }, { t: 'MEEWASIN', size: 30, y: 600, color: '#c8d8e0' }], { border: '#c8d8e0' });
    K.plane(px, py - 0.72, pz + 3.6, 1.2, 4.8, mat({ map: s }), 0); K.plane(px, py + 0.72, pz + 3.6, 1.2, 4.8, mat({ map: s }), Math.PI); }
  // ---------- the Gathercole Building (1931, three storeys of brick, central stone entrance tower) ----------
  { const cx = -330, cy = 915, w = 56, d = 20, z = Math.min(gz(cx - w / 2, cy - d / 2), gz(cx + w / 2, cy + d / 2)) - 0.3;
    K.box(cx, cy, z, w, d, 12.5, brick, { c: true, rep: 3.2 }); K.box(cx, cy, z + 12.5, w + 0.6, d + 0.6, 0.5, stone, { top: true });
    K.box(cx, cy - d / 2 - 1.2, z, 10, 2.6, 17, stone, { c: true }); K.box(cx, cy - d / 2 - 1.2, z + 17, 10.4, 3, 0.6, stone, { top: true });
    for (let k = -2; k <= 2; k++) K.box(cx + k * 2, cy - d / 2 - 2.55, z + 3, 0.6, 0.1, 13, mat(0x2a2a30));
    const win = mat(0x22262c); for (let fl = 0; fl < 3; fl++) for (let k = -12; k <= 12; k++) { if (Math.abs(k) < 3) continue; K.box(cx + k * 2.1, cy - d / 2 - 0.04, z + 1.5 + fl * 3.8, 1.2, 0.08, 2.2, win); }
    K.box(cx, cy - d / 2 - 2.6, z, 3.4, 0.2, 3.4, mat(0x3a2a1e));
    const s = signTex(1024, 128, '#d8cfb8', [{ t: 'SASKATOON TECHNICAL COLLEGIATE · 1931', size: 54, color: '#4a3a2a' }], { grime: 200 }); K.plane(cx, cy - d / 2 - 2.62, z + 6.8, 9.6, 1.2, mat({ map: s }), 0);
    const h = signTex(1024, 256, '#f2f0e8', [{ t: 'GATHERCOLE BUILDING', size: 64, color: '#1a1a1a', y: 80 }, { t: 'CITY OF SASKATOON — PARCEL Y', size: 40, color: '#1a1a1a', y: 160 }, { t: 'FUTURE SITE: ART GALLERY (PROPOSED)', size: 34, color: '#c81e14', y: 214 }], { border: '#1a1a1a' });
    const hx = cx + 34, hy = cy - 14, hz = gz(hx, hy); K.box(hx - 2, hy, hz, 0.2, 0.2, 3.4, steel); K.box(hx + 2, hy, hz, 0.2, 0.2, 3.4, steel); K.plane(hx, hy - 0.12, hz + 2.6, 4.4, 1.1, mat({ map: h }), 0); }
  // ---------- Parcel Y hoarding + tower crane (phase-2 works, 2007–09) ----------
  { const x0 = -268, x1 = -200, y0 = 905, y1 = 955, ply = mat({ map: T.board, tint: 0xa88a5c });
    for (const [p, q] of [[[x0, y0], [x1, y0]], [[x1, y0], [x1, y1]], [[x1, y1], [x0, y1]], [[x0, y1], [x0, y0 + 12]]]) K.wall(p, q, Math.min(gz(...p), gz(...q)), 2.4, 0.08, ply, { rep: 2.4 });
    scene.add(drapeSlab(ground, [[x0, y0], [x1, y0], [x1, y1], [x0, y1]], 4, mat({ map: T.dirt, tint: 0x8a7a64 }), 0.04, 5));
    const cx = -232, cy = 932, z = gz(cx, cy), cm = mat({ map: T.steel, tint: 0xd8b020 }); K.box(cx, cy, z, 6, 6, 1, conc, { c: true, top: true });
    for (let k = 0; k < 14; k++) { const zz = z + 1 + k * 3; for (const [dx, dy] of [[-0.9, -0.9], [0.9, -0.9], [0.9, 0.9], [-0.9, 0.9]]) K.box(cx + dx, cy + dy, zz, 0.16, 0.16, 3, cm); K.beam([cx - 0.9, cy - 0.9, zz], [cx + 0.9, cy - 0.9, zz + 3], 0.08, cm); K.beam([cx - 0.9, cy + 0.9, zz], [cx - 0.9, cy - 0.9, zz + 3], 0.08, cm); }
    K.box(cx - 12, cy, z + 43, 52, 1.4, 1.6, cm); K.box(cx + 10, cy, z + 41, 6, 3, 2.4, conc); K.box(cx - 2, cy + 1, z + 41, 3, 2.4, 2.6, mat(0x3a4a5a)); K.beam([cx, cy, z + 49], [cx - 36, cy, z + 44.6], 0.06, steel); K.beam([cx, cy, z + 49], [cx + 12, cy, z + 44.6], 0.06, steel); K.box(cx, cy, z + 44.6, 1.2, 1.2, 4.4, cm);
    K.beam([cx - 30, cy, z + 43], [cx - 30, cy, z + 20], 0.03, black); K.box(cx - 30, cy, z + 18.6, 1.2, 0.6, 1.4, mat(0xd8b020)); }
  // ---------- signs on existing OSM footprints ----------
  { const s = signTex(1024, 192, '#1a1a1e', [{ t: 'PERSEPHANY THEATRE', size: 90, color: '#f0e0b0' }], { border: '#f0e0b0' });   // Remai Arts Centre (OSM), opened Nov 2007
    K.plane(-461, 914.4, gz(-461, 914) + 6.2, 16, 3, mat({ map: s }), 0);
    const f = signTex(1024, 256, '#2a5a2a', [{ t: "SASKATOON FARMERS' MARKIT", size: 70, y: 100 }, { t: 'SAT · SUN · WED — LOCAL SINCE 1975', size: 36, y: 186, color: '#e8f0d0' }], { border: '#e8f0d0' });
    K.plane(-648, 1010.6, gz(-648, 1010) + 4.2, 14, 3.5, mat({ map: f }), 0); }
  // trees along the promenade (young 2007 plantings)
  for (let i = 1; i < rail.length; i += 3) { const [x, y0] = rail[i], y = y0 + 11 + rnd() * 4; S.trees && 0; K.cyl(x, y, gz(x, y), 0.08, 2.4, mat({ map: T.bark, tint: 0x6a5a4a })); for (let k = 0; k < 4; k++) K.beam([x, y, gz(x, y) + 2.2], [x + (rnd() - 0.5) * 2.4, y + (rnd() - 0.5) * 2.4, gz(x, y) + 3.6 + rnd()], 0.04, mat({ map: T.bark, tint: 0x5a4a3a })); }
  K.build(scene);

  // ---------- Kestrel's north gate wicket ----------
  const BF = bridgeFns(S); let near = null; window.__KPASS = false;
  const prompt = document.createElement('div'); prompt.style.cssText = 'position:fixed;left:50%;bottom:26%;transform:translateX(-50%);font:600 17px Questrial,sans-serif;color:#d8e070;background:rgba(0,0,0,0.55);padding:6px 14px;border-radius:5px;display:none;z-index:30;pointer-events:none'; document.body.appendChild(prompt);
  const side = (y) => { const a = BF.E && BF.at(BF.E, y); return a ? { x: a.x, y, z: BF.deck(a.x, y) } : null; };
  const pass = (north) => { const LIFE = window.__G?.LIFE, rep = LIFE?.SV?.rep?.kestrel ?? MS?.S?.rep?.kestrel ?? 0, h = window.__DAY?.h ?? 12;
    if (north) { if (rep <= -25) { MS?.pop('KESTREL SENTRY: You? Not a chance. Back off the wire.', '#d8e070'); return; } if (h < 6 || h >= 20) { MS?.pop('KESTREL SENTRY: Curfew. Wicket opens at 0600. Come back in daylight.', '#d8e070'); return; } }
    const t = side(north ? KESTREL_NORTH + 8 : KESTREL_NORTH - 4); if (!t) return; window.__KPASS = north;
    player.spawn(t.x, t.y, north ? Math.PI / 2 : -Math.PI / 2); player.z = t.z + 0.05; player.mode = 'walk'; player.sub = 'ground'; window.__cam && (window.__cam.cur = null);
    MS?.pop(north ? 'KESTREL SENTRY: Papers... fine. River Landing. Be back before curfew.' : 'KESTREL SENTRY: Welcome back. Keep your head down.', '#d8e070'); };
  addEventListener('keydown', (e) => { if (e.code !== 'KeyT' || e.repeat || !near || MS?.dlg?.active || MS?.talkable || player.driving) return; e.stopImmediatePropagation(); pass(near === 'south'); }, true);
  return {
    K, pass,
    update() { near = null; if (!BF.E || player.driving || window.__INT?.inside) { prompt.style.display = 'none'; return; }
      const P = player.p; if (window.__KPASS && P.y < KESTREL_NORTH - 6) window.__KPASS = false;
      for (const [nm, y] of [['south', KESTREL_NORTH - 4], ['north', KESTREL_NORTH + 8]]) { const s = side(y); if (s && Math.hypot(P.x - s.x, P.y - s.y) < 5 && Math.abs(player.z - s.z) < 2.5) near = nm; }
      prompt.style.display = near ? 'block' : 'none'; if (near) prompt.textContent = near === 'south' ? 'T — ask the Kestrel sentry to pass the north gate (River Landing)' : 'T — back through the wicket to the south side'; },
  };
}
