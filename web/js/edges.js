// Play-area edges WITHOUT invisible walls (user): the map is closed by things you can see.
//  - River (north + west): the South Saskatchewan is lethal. Step off the bank / the broken Traffic Bridge span onto the ice and
//    you go through: splash, frost creeping in from the screen edges, you're slowed to a crawl, ~2.5 s later FROZE TO DEATH and
//    you come to at the Penthouse. Climb back out in time and the frost fades.
//  - Land edges (south along the CPR line, east, the strip north of 12th St): a C.D.C.P. quarantine fence: 2.4 m chain-link on
//    steel posts with plywood/privacy-slat patches, razor-wire coil on top, warning signs, and burned-out car pileups + jersey
//    barriers where streets cross it. A shambling horde presses against the far side (instanced, out in the fog).
//  - Broadway Bridge: wreck pileup across the approach in front of the bridge horde.
//  - Senator Sid Buckwold Bridge: Kestrel's north gate at the crest is closed wall-to-wall (military.js); sentries shout, fire
//    warning shots, and shoot anyone who climbs over.
import * as THREE from 'three';
import { V } from './world.js';
import { psxMaterial } from './psx.js';
import { sfx } from './dialogue.js';
import { bridgeFns, KESTREL_NORTH } from './military.js';
import { FEATURES as FLAGS } from './features.js';

const pipF = (x, y, f) => { let c = false; for (let i = 0, j = f.length - 1; i < f.length; j = i++) if ((f[i][1] > y) !== (f[j][1] > y) && x < (f[j][0] - f[i][0]) * (y - f[i][1]) / (f[j][1] - f[i][1]) + f[i][0]) c = !c; return c; };
function ctex(w, h, draw, rep = true) { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; if (rep) t.wrapS = t.wrapT = THREE.RepeatWrapping; return t; }

// fence lines (map metres). Each ends in the river so there is no way round.
export const FENCES = [
  // M4: the old CPR-line fence came down — the island runs south to the sea. East + west lines now end in the water.
  // M5a: the east fence came down too — the island's east coast (eastcoast.js) is the edge now, and Nutana north of 12th is open to the river bank.
  ...(FLAGS.east ? [] : [{ n: 'east', pts: [[335, -2120], [335, 572]], out: [1, 0], horde: [[335, -2060], [335, 572]] }, { n: 'north', pts: [[335, 572], [200, 572]], out: [0, 1] }]),
  { n: 'west', pts: [[-1546, -870], [-1546, -3040]], out: [-1, 0], horde: [[-1546, -870], [-1546, -2950]] },   // m28: down to the moved south coast
  { n: 'north-w', pts: [[163, 572], [100, 640], [22, 712]], out: [-0.7, 0.7] },
];
const BROADWAY_GAP = [[200, 572], [163, 572]];   // Broadway Ave at 12th St: burned bus + car pileup instead of fence

export function buildEdges({ scene, S, ground, col, life, cars, player }) {
  const grp = new THREE.Group(); grp.name = 'edges';
  const W = S.water?.[0], inWater = (x, y) => (W && pipF(x, y, W.o) && !(W.i || []).some(h => pipF(x, y, h))) || !!S.seaAt?.(x, y);
  // building footprints near the fence lines: panels inside a building are skipped (the wall is the barrier there)
  const near = (S.buildings || []).filter(b => b.f?.length > 2).map(b => { let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; for (const [x, y] of b.f) { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); } return { f: b.f, x0, y0, x1, y1 }; });
  const inBld = (x, y) => near.some(b => x > b.x0 && x < b.x1 && y > b.y0 && y < b.y1 && pipF(x, y, b.f));
  const roads = (S.roads || []).filter(r => !r.br && !r.tu && !['footway', 'path', 'steps', 'cycleway', 'pedestrian', 'track'].includes(r.k));
  const segX = (a, b, c, d) => { const r = [b[0] - a[0], b[1] - a[1]], s = [d[0] - c[0], d[1] - c[1]], den = r[0] * s[1] - r[1] * s[0]; if (Math.abs(den) < 1e-9) return null; const t = ((c[0] - a[0]) * s[1] - (c[1] - a[1]) * s[0]) / den, u = ((c[0] - a[0]) * r[1] - (c[1] - a[1]) * r[0]) / den; return t >= 0 && t <= 1 && u >= 0 && u <= 1 ? t : null; };

  // ---------- textures / materials ----------
  const chain = ctex(64, 64, (g, w, h) => { g.clearRect(0, 0, w, h); g.strokeStyle = 'rgba(150,156,158,1)'; g.lineWidth = 2.2; for (let i = -64; i < 128; i += 16) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i + 64, 64); g.stroke(); g.beginPath(); g.moveTo(i + 64, 0); g.lineTo(i, 64); g.stroke(); } });
  const chainM = new THREE.MeshBasicMaterial({ map: chain, transparent: true, alphaTest: 0.35, side: THREE.DoubleSide, color: 0xb0b4b4 });
  const slatT = ctex(64, 64, (g, w, h) => { g.fillStyle = '#2e4a34'; g.fillRect(0, 0, w, h); for (let x = 0; x < w; x += 4) { g.fillStyle = 'rgba(0,0,0,0.25)'; g.fillRect(x, 0, 1, h); } for (let i = 0; i < 300; i++) { g.fillStyle = `rgba(255,255,255,${Math.random() * 0.06})`; g.fillRect(Math.random() * w, Math.random() * h, 2, 2); } });
  const plyT = ctex(128, 64, (g, w, h) => { g.fillStyle = '#a88a5c'; g.fillRect(0, 0, w, h); for (let i = 0; i < 40; i++) { g.strokeStyle = `rgba(90,60,30,${0.1 + Math.random() * 0.15})`; g.beginPath(); const y = Math.random() * h; g.moveTo(0, y); g.bezierCurveTo(40, y + 6, 80, y - 6, w, y + 2); g.stroke(); }
    g.fillStyle = 'rgba(30,30,30,0.85)'; g.font = 'bold 20px Questrial'; g.textAlign = 'center'; const tags = ['KEEP OUT', 'NO ENTRY', 'DEAD ZONE', 'TURN BACK', '', '']; g.fillText(tags[Math.floor(Math.random() * tags.length)], w / 2, h / 2 + 7); });
  const sign = ctex(256, 160, (g, w, h) => { g.fillStyle = '#f2f0e8'; g.fillRect(0, 0, w, h); g.fillStyle = '#c81e14'; g.fillRect(0, 0, w, 44); g.fillStyle = '#fff'; g.font = 'bold 30px Questrial'; g.textAlign = 'center'; g.fillText('QUARANTINE ZONE', w / 2, 32);
    g.fillStyle = '#1a1a1a'; g.font = '19px Questrial'; g.fillText('C.D.C.P. CONTAINMENT LINE', w / 2, 74); g.fillText('NO ENTRY — NO EXIT', w / 2, 100); g.font = '14px Questrial'; g.fillText('TASK FORCE KESTREL · DEADLY FORCE AUTHORIZED', w / 2, 132);
    g.strokeStyle = '#1a1a1a'; g.lineWidth = 3; g.strokeRect(2, 2, w - 4, h - 4); }, false);
  const steel = psxMaterial({ tint: 0x8a8e90 }), plyM = psxMaterial({ map: plyT }), slatM = psxMaterial({ map: slatT, side: THREE.DoubleSide }), signM = psxMaterial({ map: sign, side: THREE.DoubleSide }), razorM = psxMaterial({ tint: 0xa8acae });
  const conc = psxMaterial({ tint: 0xb8b4aa }), stripe = psxMaterial({ tint: 0xd8a020 });

  const chainPos = [], chainUv = [], posts = [], razor = [], ply = [], slats = [], signs = [], jerseys = [], wrecks = [];
  const quad = (arr, uv, a, b, za, zb, h, u0, u1) => { const A = V(a[0], a[1], za), B = V(b[0], b[1], zb), C = V(b[0], b[1], zb + h), D = V(a[0], a[1], za + h); arr.push(A.x, A.y, A.z, B.x, B.y, B.z, C.x, C.y, C.z, A.x, A.y, A.z, C.x, C.y, C.z, D.x, D.y, D.z); uv.push(u0, 0, u1, 0, u1, h / 0.6, u0, 0, u1, h / 0.6, u0, h / 0.6); };
  let seed = 11; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const H = 2.4;
  const line = (pts, out) => {
    for (let k = 0; k < pts.length - 1; k++) {
      const a = pts[k], b = pts[k + 1], L = Math.hypot(b[0] - a[0], b[1] - a[1]), ux = (b[0] - a[0]) / L, uy = (b[1] - a[1]) / L, ang = Math.atan2(uy, ux);
      // road crossings along this segment (t in metres)
      const xs = []; for (const r of roads) for (let i = 0; i < r.pts.length - 1; i++) { const t = segX(a, b, r.pts[i], r.pts[i + 1]); if (t != null) xs.push({ d: t * L, w: (r.w || 8) / 2 + 1.5, r }); }
      const onRoad = (d) => xs.find(x => Math.abs(d - x.d) < x.w);
      let started = false, segA = null;
      const flushCol = (d) => { if (segA != null) { col.addSeg([a[0] + ux * segA, a[1] + uy * segA], [a[0] + ux * d, a[1] + uy * d], { zTop: Infinity, kind: 'fence', thin: true }); segA = null; } };
      for (let d = 0; d < L; d += 3) {
        const d1 = Math.min(L, d + 3), m = (d + d1) / 2, mx = a[0] + ux * m, my = a[1] + uy * m;
        if (inWater(mx, my) || ground.at(mx, my) < 0.4) { flushCol(d); if (started) break; else continue; }   // reached the river
        started = true;
        if (inBld(mx, my)) { flushCol(d); continue; }
        if (segA == null) segA = d;
        const p0 = [a[0] + ux * d, a[1] + uy * d], p1 = [a[0] + ux * d1, a[1] + uy * d1], z0 = ground.at(...p0), z1 = ground.at(...p1);
        const rd = onRoad(m);
        if (rd) { if (!rd.done) { rd.done = true; const c = [a[0] + ux * rd.d, a[1] + uy * rd.d]; wrecks.push({ x: c[0], y: c[1], ang, w: rd.w * 2 }); } continue; }
        quad(chainPos, chainUv, p0, p1, z0, z1, H, d / 0.6, d1 / 0.6);
        posts.push([p0[0], p0[1], z0]);
        razor.push([(p0[0] + p1[0]) / 2, (p0[1] + p1[1]) / 2, (z0 + z1) / 2 + H + 0.22, ang, d1 - d]);
        const r = rnd(); if (r < 0.14) ply.push([(p0[0] + p1[0]) / 2 + out[0] * 0.06, (p0[1] + p1[1]) / 2 + out[1] * 0.06, (z0 + z1) / 2, ang, (d1 - d) * (0.6 + rnd() * 0.4), 1.2 + rnd() * 1.0, (rnd() - 0.5) * 0.12]);
        else if (r < 0.45) slats.push([p0, p1, z0, z1]);
        if (Math.floor(d / 3) % 14 === 5) signs.push([(p0[0] + p1[0]) / 2 - out[0] * 0.05, (p0[1] + p1[1]) / 2 - out[1] * 0.05, (z0 + z1) / 2 + 1.35, ang]);
      }
      flushCol(L);
    }
  };
  for (const f of FENCES) line(f.pts, f.out);
  // Broadway Ave at 12th: wreck pileup across the full width (in front of the bridge horde)
  { const [a, b] = BROADWAY_GAP, ang = Math.atan2(b[1] - a[1], b[0] - a[0]); wrecks.push({ x: (a[0] + b[0]) / 2, y: (a[1] + b[1]) / 2, ang, w: Math.hypot(b[0] - a[0], b[1] - a[1]), bus: true }); col.addSeg(a, b, { zTop: Infinity, kind: 'wall' }); }

  // ---------- build meshes ----------
  { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(chainPos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(chainUv, 2)); const m = new THREE.Mesh(g, chainM); m.frustumCulled = false; grp.add(m); }
  { const sp = [], su = []; for (const [p0, p1, z0, z1] of slats) quad(sp, su, p0, p1, z0 + 0.05, z1 + 0.05, H - 0.1, 0, 3); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(sp, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(su.map((v, i) => i % 2 ? v / (H / 0.6) : v), 2)); g.computeVertexNormals(); const m = new THREE.Mesh(g, slatM); m.frustumCulled = false; grp.add(m); }
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(0, 0, 0, 'YXZ'), one = new THREE.Vector3(1, 1, 1);
  const inst = (geo, mat, list, fn) => { if (!list.length) return; const im = new THREE.InstancedMesh(geo, mat, list.length); list.forEach((it, i) => { fn(it, m4); im.setMatrixAt(i, m4); }); im.frustumCulled = false; grp.add(im); return im; };
  inst(new THREE.CylinderGeometry(0.045, 0.045, H + 0.5, 6).translate(0, (H + 0.5) / 2, 0), steel, posts, ([x, y, z], M) => M.compose(V(x, y, z - 0.05), q.identity(), one));
  // razor-wire coil: a helix tube 3 m long along local x
  { const pts = []; for (let i = 0; i <= 60; i++) { const t = i / 60, a = t * Math.PI * 2 * 10; pts.push(new THREE.Vector3(t * 3 - 1.5, Math.sin(a) * 0.22, Math.cos(a) * 0.22)); }
    const geo = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 120, 0.012, 3, false);
    inst(geo, razorM, razor, ([x, y, z, ang, len], M) => { e.set(0, ang, 0); q.setFromEuler(e); M.compose(V(x, y, z), q, new THREE.Vector3(len / 3, 1, 1)); }); }
  inst(new THREE.BoxGeometry(1, 1, 0.02).translate(0, 0.5, 0), plyM, ply, ([x, y, z, ang, w, h, tilt], M) => { e.set(0, ang, tilt); q.setFromEuler(e); M.compose(V(x, y, z), q, new THREE.Vector3(w, h, 1)); });
  inst(new THREE.PlaneGeometry(0.9, 0.56), signM, signs, ([x, y, z, ang], M) => { e.set(0, ang, 0); q.setFromEuler(e); M.compose(V(x, y, z), q, one); });

  // wreck pileups: burned-out 2007 shells (shared car models, scorched), jerseys in front, a tipped city bus at Broadway
  const P = cars?.userData.protos || {}, burnt = psxMaterial({ vertexColors: true, tint: 0x3a3430 }), burnt2 = Object.assign(psxMaterial({ vertexColors: true, tint: 0x2a2624 }), { polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2 }), rust = psxMaterial({ vertexColors: true, tint: 0x6a3a22 });
  const shell = (m, x, y, yaw, tilt, roll, mat) => { const pr = P[m]; if (!pr) return; const g = new THREE.Group(); if (pr.paint) g.add(new THREE.Mesh(pr.paint, mat)); if (pr.detail) g.add(new THREE.Mesh(pr.detail, burnt2)); const z = ground.at(x, y); g.position.copy(V(x, y, z - 0.12)); g.rotation.set(0, 0, 0); g.quaternion.setFromEuler(new THREE.Euler(roll, yaw, tilt, 'YXZ')); g.traverse(o => o.frustumCulled = false); grp.add(g); };
  const MODELS = ['sunfire', 'civic', 'caravan', 'crownvic', 'silverado', 'f150'];
  for (const w of wrecks) {
    const ux = Math.cos(w.ang), uy = Math.sin(w.ang), n = Math.max(2, Math.round(w.w / 4.2));
    for (let i = 0; i < n; i++) { const t = (i + 0.5) / n - 0.5, x = w.x + ux * t * w.w, y = w.y + uy * t * w.w;
      if (w.bus && i === 1 && P.bus) shell('bus', x, y, w.ang + 0.15, 0, 0.0, rust);
      else shell(MODELS[(i * 3 + Math.floor(Math.abs(w.x))) % MODELS.length], x, y, w.ang + (rnd() - 0.5) * 0.9, (rnd() - 0.5) * 0.2, i % 3 === 2 ? 1.4 : (rnd() - 0.5) * 0.15, i % 2 ? burnt : rust); }
    for (let i = 0; i < n + 1; i++) { const t = (i + 0.5) / (n + 1) - 0.5; jerseys.push([w.x + ux * t * w.w - uy * 2.2, w.y + uy * t * w.w + ux * 2.2, w.ang + (rnd() - 0.5) * 0.3]); }
  }
  { const jg = new THREE.BoxGeometry(3.0, 0.82, 0.6).translate(0, 0.41, 0); inst(jg, conc, jerseys, ([x, y, a], M) => { e.set(0, a, 0); q.setFromEuler(e); M.compose(V(x, y, ground.at(x, y)), q, one); }); }

  // the horde beyond the fence (out in the fog; never reachable)
  if (life?.mkHorde) for (const f of FENCES) { const pts = (f.horde || f.pts).map(p => [p[0] + f.out[0] * 9, p[1] + f.out[1] * 9]); let L = 0; for (let i = 0; i < pts.length - 1; i++) L += Math.hypot(pts[i + 1][0] - pts[i][0], pts[i + 1][1] - pts[i][1]);
    life.mkHorde('Quarantine ' + f.n, pts, 9, Math.round(L / 6), false, 'QUARANTINE LINE — nothing out there but the dead'); }
  scene.add(grp);

  // ---------- icy water ----------
  const frost = document.createElement('div'); frost.id = 'frost'; frost.style.cssText = 'position:fixed;inset:0;pointer-events:none;z-index:25;opacity:0;transition:opacity .15s;background:radial-gradient(ellipse at center, rgba(200,230,255,0) 30%, rgba(210,236,255,0.55) 62%, rgba(240,250,255,0.95) 100%);mix-blend-mode:screen';
  document.body.appendChild(frost);
  const st = { cold: 0, inT: 0, splashT: -9, warnT: 0, shotT: 0 }, SPL = [], BF = bridgeFns(S);
  const splash = (x, y) => { sfx('splash'); for (let i = 0; i < 18; i++) { const s = new THREE.Mesh(new THREE.SphereGeometry(0.06 + Math.random() * 0.08, 4, 3), new THREE.MeshBasicMaterial({ color: 0xe8f2ff })); s.position.copy(V(x, y, 0.2)); s.userData.v = new THREE.Vector3((Math.random() - 0.5) * 3, 2 + Math.random() * 3, (Math.random() - 0.5) * 3); scene.add(s); SPL.push(s); } };
  return {
    grp, inWater,
    update(dt) {
      for (let i = SPL.length - 1; i >= 0; i--) { const s = SPL[i]; s.userData.v.y -= 9.8 * dt; s.position.addScaledVector(s.userData.v, dt); if (s.position.y < -0.3) { scene.remove(s); SPL.splice(i, 1); } }
      const Pl = player, L = life; if (!Pl || !L || L.dead) { st.cold = Math.max(0, st.cold - dt); frost.style.opacity = st.cold; return; }
      const veh = window.__VEH?.active, x = Pl.driving && veh ? veh.x : Pl.p.x, y = Pl.driving && veh ? veh.y : Pl.p.y, z = Pl.driving && veh ? veh.z : Pl.z;
      // Kestrel sentries at the crest gate: shout, warning shots over your head, then they shoot to kill if you're over the wall
      if (BF.E && !window.__KPASS && y > KESTREL_NORTH - 30 && y < KESTREL_NORTH + 60) { const a = BF.at(BF.E, Math.min(y, BF.E.pts[BF.E.pts.length - 1][1])), onDeck = a && Math.abs(x - a.x) < 24 && z > 8;
        if (onDeck) { st.warnT -= dt; st.shotT -= dt;
          if (y > KESTREL_NORTH + 3.6) { if (st.shotT <= 0) { st.shotT = 0.35; sfx('shot', 1); L.hurt(34, 'Kestrel sentry'); if (L.hp <= 0 || L.dead) { L.dead || L.die('Shot crossing the Kestrel line.', 'SHOT BY SENTRIES'); } } }
          else if (y > KESTREL_NORTH - 8 && st.warnT <= 0) { st.warnT = 4.5; L.MS?.pop('KESTREL SENTRY: Turn around! Military checkpoint — no further!', '#d8e070'); sfx('shot', 0.7); setTimeout(() => sfx('shot', 0.6), 260); } } }
      const onPad = (window.__PADS || []).some(q => Math.hypot(x - q.x, y - q.y) < q.r && z > q.z - 0.25);   // standing on a waterline pier pad (Traffic Bridge)
      const wet = inWater(x, y) && z < 0.9 && Pl.sub !== 'air' && !onPad;
      const SWM = window.__SWIM?.active;   // m60: on foot you swim now (swim.js); vehicles still go through, and you bail out and swim
      if (wet && SWM && !Pl.driving) { st.inT = 0; st.cold = Math.max(0, st.cold - dt * 0.6); }
      else if (wet && SWM) { const sea = !!S.seaAt?.(x, y); if (st.inT === 0) { splash(x, y); L.MS?.pop(sea ? 'INTO THE SEA' : 'THROUGH THE ICE', '#bfe4ff'); if (veh) { veh.v *= 0.2; veh.dead = true; } } st.inT += dt; if (st.inT > 1.1) { st.inT = 0; window.__VEH?.exit?.(); } }
      else if (wet) {
        const sea = !!S.seaAt?.(x, y); if (st.inT === 0) { splash(x, y); L.MS?.pop(sea ? (Pl.driving ? 'INTO THE SEA' : 'INTO THE FREEZING SEA') : Pl.driving ? 'THROUGH THE ICE' : 'FELL THROUGH THE ICE', '#bfe4ff'); if (Pl.driving && veh) { veh.v *= 0.2; veh.dead = true; } }
        st.inT += dt; st.cold = Math.min(1, st.cold + dt / 2.5);
        if (!Pl.driving) { Pl.v *= Math.max(0, 1 - dt * 4); if (Pl.hv) { Pl.hv.x *= 0.85; Pl.hv.y *= 0.85; } if (Pl.mode === 'skate') Pl.bail?.('Through the ice'); Pl.obj && (Pl.obj.position.y -= Math.min(0.9, st.inT * 0.6)); }
        if (st.cold >= 1) { st.inT = 0; if (Pl.driving && veh) window.__VEH.exit?.(); L.hp = 0; L.die(sea ? 'The sea took you.' : 'The river took you.', 'FROZE TO DEATH'); }
      } else { st.inT = 0; st.cold = Math.max(0, st.cold - dt * 0.6); }
      frost.style.opacity = Math.max(st.cold, window.__SWIM?.cold || 0).toFixed(3);
    },
  };
}
