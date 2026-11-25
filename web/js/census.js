// m24 item 7: the whole 2009 city, dead. data/census.json (tools/m24_census.py) spreads 219,900 agents (City of Saskatoon
// Dec 31 2009 estimate 218,900 + 1,000) over 64 m cells by housing density; every agent stands at a road sample point.
// Characters (living survivors + bridge hordes) are taken out of the cell budget so zombies + characters = 219,900 exactly.
// Streaming LOD: only cells within R are ever touched.
//   < PROMO m : agents become real zombies (Life), up to LIVE at once; a kill removes that agent for good, walking away hands it back
//   PROMO-NEAR_R m : instanced baked rigged zombie (shamble sway in the vertex shader), cap CAP_A
//   NEAR_R-R m : instanced 12-box low-poly zombie, cap CAP_B (fog hides the rest)
import * as THREE from 'three';
import { zoneAt } from './life.js';
import { tomAt } from './tomhortons.js';
export const PROMO = 26, NEAR_R = 95, R = 240, LIVE = 36, CAP_A = 420, CAP_B = 2600;
const hash = (a, b, c) => { const s = Math.sin(a * 127.1 + b * 311.7 + c * 74.7) * 43758.5453; return s - Math.floor(s); };
function boxZombie() {
  const parts = [[0.42, 0.62, 0.24, 0, 1.12, 0, 0x4a4a42], [0.24, 0.26, 0.24, 0, 1.58, 0.03, 0x7d8a72], [0.16, 0.78, 0.18, -0.11, 0.42, 0, 0x2e3240], [0.16, 0.78, 0.18, 0.11, 0.42, 0.05, 0x2e3240],
    [0.12, 0.12, 0.6, -0.27, 1.32, 0.26, 0x4a4a42], [0.12, 0.12, 0.6, 0.27, 1.3, 0.28, 0x4a4a42]];
  const geos = parts.map(([w, h, d, x, y, z, c]) => { const g = new THREE.BoxGeometry(w, h, d).toNonIndexed(); g.translate(x, y, z); const n = g.attributes.position.count, cc = new Float32Array(n * 3), col = new THREE.Color(c);
    for (let i = 0; i < n; i++) cc.set([col.r, col.g, col.b], i * 3); g.setAttribute('color', new THREE.BufferAttribute(cc, 3)); g.deleteAttribute('uv'); return g; });
  const tot = geos.reduce((s, g) => s + g.attributes.position.count, 0), pos = new Float32Array(tot * 3), nor = new Float32Array(tot * 3), col = new Float32Array(tot * 3); let o = 0;
  for (const g of geos) { pos.set(g.attributes.position.array, o * 3); nor.set(g.attributes.normal.array, o * 3); col.set(g.attributes.color.array, o * 3); o += g.attributes.position.count; }
  const G = new THREE.BufferGeometry(); G.setAttribute('position', new THREE.BufferAttribute(pos, 3)); G.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); G.setAttribute('color', new THREE.BufferAttribute(col, 3)); return G;
}
function shambleMat() {
  const m = new THREE.MeshBasicMaterial({ vertexColors: true }), U = { uT: { value: 0 } }; m.userData.U = U;
  m.onBeforeCompile = (s) => { s.uniforms.uT = U.uT; s.vertexShader = 'uniform float uT;\n' + s.vertexShader.replace('#include <begin_vertex>',
    '#include <begin_vertex>\n float ph = float(gl_InstanceID) * 1.37; float k = clamp(position.y / 1.7, 0.0, 1.0); transformed.x += sin(uT * 1.6 + ph) * 0.07 * k; transformed.z += cos(uT * 0.9 + ph) * 0.04 * k; transformed.y += abs(sin(uT * 1.6 + ph)) * 0.03;'); };
  return m;
}
export async function installCensus({ scene, life, ground, renderer, camera }) {
  const D = await (await fetch('data/census.json')).json(), C = D.cell, cells = new Map();
  for (const [ix, iy, n, sp] of D.cells) cells.set(ix + ',' + iy, { ix, iy, n0: n, n, sp, taken: new Set(), dead: 0 });
  // characters come out of the zombie budget (largest cells first, never below 0)
  const chars = () => (life?.npcs?.filter(g => !g.userData.dead).length || 0) + (life?.hordes || []).reduce((s, h) => s + h.ag.length, 0);
  { let cut = chars(); const big = [...cells.values()].sort((a, b) => b.n - a.n); for (let i = 0; cut > 0; i = (i + 1) % big.length) { if (big[i].n > 1) { big[i].n--; big[i].n0--; cut--; } } }
  const grp = new THREE.Group(); grp.name = 'census'; grp.userData.noCast = true; scene.add(grp);   // m24 sun: crowd receives sun shadows, never casts (perf)
  const geoA = life?.hordeGeo || boxZombie(), mA = shambleMat(), mB = shambleMat();
  const A = new THREE.InstancedMesh(geoA, mA, CAP_A), B = new THREE.InstancedMesh(boxZombie(), mB, CAP_B);
  for (const im of [A, B]) { im.frustumCulled = false; im.count = 0; im.instanceMatrix.setUsage(THREE.DynamicDrawUsage); grp.add(im); }
  const col = new THREE.Color(); for (let i = 0; i < CAP_A; i++) A.setColorAt(i, col.setHSL(0.15 + hash(i, 1, 2) * 0.1, 0.15, 0.35 + hash(i, 3, 4) * 0.4));
  for (let i = 0; i < CAP_B; i++) B.setColorAt(i, col.setHSL(0.1 + hash(i, 5, 6) * 0.2, 0.12, 0.55 + hash(i, 7, 8) * 0.45));
  if (renderer?.compileAsync && camera) renderer.compileAsync(grp, camera, scene).catch(() => {});   // prewarm both crowd shaders (no first-sight stall)
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), pv = new THREE.Vector3(), sv = new THREE.Vector3();
  let last = null, acc = 0, T = 0; const ST = { shownA: 0, shownB: 0, inR: 0, promoted: 0, kills: 0 };
  // agent i of cell c: a road spot + a jitter that grows with how packed the cell is, drifting slowly
  function agent(c, i, t) { const k = (i % (c.sp.length / 2)) * 2, j = Math.min(16, 3 + Math.sqrt(c.n0 / Math.max(1, c.sp.length / 2)) * 1.1), a = hash(c.ix, c.iy, i) * 6.283, r = Math.sqrt(hash(c.iy, i, c.ix)) * j, w = hash(i, c.ix, c.iy) * 6.283;
    return { x: c.sp[k] + Math.cos(a) * r + Math.cos(t * 0.05 + w) * 1.4, y: c.sp[k + 1] + Math.sin(a) * r + Math.sin(t * 0.04 + w) * 1.4, yaw: w + t * 0.05 + Math.PI / 2 }; }
  const live = () => life.zombies.filter(z => z.userData.census && !z.userData.dead).length;
  function rebuild(P, t) {
    const out = window.__INT?.inside || window.__CLUB; let nA = 0, nB = 0, nIn = 0; const near = [];
    if (!out) { const cx = Math.floor(P.x / C), cy = Math.floor(P.y / C), rc = Math.ceil(R / C), list = [];
      for (let ix = cx - rc; ix <= cx + rc; ix++) for (let iy = cy - rc; iy <= cy + rc; iy++) { const c = cells.get(ix + ',' + iy); if (!c || !c.n) continue; const d = Math.hypot((ix + 0.5) * C - P.x, (iy + 0.5) * C - P.y); if (d < R + C) list.push([d, c]); }
      list.sort((a, b) => a[0] - b[0]);
      for (const [, c] of list) for (let i = 0; i < c.n; i++) { if (c.taken.has(i)) continue; const g = agent(c, i, t), d = Math.hypot(g.x - P.x, g.y - P.y); if (d > R) continue; nIn++;
        if (zoneAt(g.x, g.y) === 'camp' || tomAt(g.x, g.y)) continue;
        if (d < PROMO) { near.push([d, c, i, g]); continue; }
        const z = ground.at(g.x, g.y); q.setFromAxisAngle(up, g.yaw); m4.compose(pv.set(g.x, z, -g.y), q, sv.setScalar(0.92 + hash(i, c.ix, 9) * 0.16));
        if (d < NEAR_R) { if (nA < CAP_A) A.setMatrixAt(nA++, m4); else if (nB < CAP_B) B.setMatrixAt(nB++, m4); } else if (nB < CAP_B) B.setMatrixAt(nB++, m4); } }
    if (out && api.inner) { const r = api.inner(P, t, A, B, m4, q, up, pv, sv) || [0, 0]; nA = r[0]; nB = r[1]; }   // m29: an interior (mall) can stream its own crowd through the same two instanced tiers
    // promote the nearest into real zombies while there is room; the rest stay instanced
    near.sort((a, b) => a[0] - b[0]); let room = LIVE - live();
    for (const [, c, i, g] of near) { if (room > 0) { const zb = life.spawnAt(g.x, g.y), u = zb.userData; const heavy = u.zone === 'heavy'; Object.assign(u, { census: { c, i }, speed: heavy ? 1.0 + hash(i, 2, 3) * 0.5 : 0.8, aggro: heavy ? 18 : 13 }); c.taken.add(i); room--; ST.promoted++; }
      else { const z = ground.at(g.x, g.y); q.setFromAxisAngle(up, g.yaw); m4.compose(pv.set(g.x, z, -g.y), q, sv.setScalar(1)); if (nA < CAP_A) A.setMatrixAt(nA++, m4); } }
    A.count = nA; B.count = nB; A.instanceMatrix.needsUpdate = true; B.instanceMatrix.needsUpdate = true; ST.shownA = nA; ST.shownB = nB; ST.inR = nIn;
  }
  const api = window.__CENSUS = { on: true, D, cells, ST, A, B,
    // Life calls these when a census zombie leaves the world: dead -> gone for good, walked away -> back to its cell
    gone(z) { const k = z.userData.census; if (!k) return; z.userData.census = null; if (z.userData.dead) { k.c.n--; k.c.dead++; ST.kills++; const last = k.c.n; if (k.c.taken.has(last)) { k.c.taken.delete(last); k.c.taken.add(k.i); } else k.c.taken.delete(k.i); } else k.c.taken.delete(k.i); },
    zombies() { let s = 0; for (const c of cells.values()) s += c.n; return s; },
    characters: chars,
    total() { return api.zombies() + chars(); },
    force() { last = null; acc = 1; } };
  (window.__TICKS ||= []).push((dt) => { const P = life.player.p; T += dt; mA.userData.U.uT.value = T; mB.userData.U.uT.value = T; acc += dt;
    if (!last || acc > 0.5 || Math.hypot(P.x - last.x, P.y - last.y) > 10) { acc = 0; last = { x: P.x, y: P.y }; const t0 = performance.now(); rebuild(P, T); ST.rebuildMs = +(performance.now() - t0).toFixed(1); } });
  return api;
}
