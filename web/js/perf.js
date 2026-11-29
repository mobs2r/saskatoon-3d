// perf1 (user t444u 'lock in a good performance, with good style still'): renderer-side culling + quality presets.
// Profile (r4notes/perf1): Broadway drew ~3.1k calls / 5.4 M tris in the main pass and ~1.7k / 2.0 M in the sun shadow pass, because
// ~10k meshes opt out of frustum culling (PSX snapping / world-space geometry) and city-wide InstancedMeshes (trees, clutter, edges, census,
// farms) submitted every instance on the island each pass. This module never touches game state:
//  1. chunkInstances(): splits big static city-wide InstancedMeshes into ~CELL m grid chunks (children of the original, same geometry/material,
//     real bounding spheres) so the camera and the shadow camera only draw nearby cells. The original keeps its instance data (game code may
//     still call setMatrixAt / change count); a version check copies changes into the chunks. Pools that change all the time are left alone.
//  2. installCull(): wraps renderer.render for the world scene. For that one render, meshes that opted out of culling and whose padded bounding
//     sphere is outside the camera frustum (or the shadow camera box) are hidden, then restored. Skinned characters use their hips bone.
//     In the shadow pass, characters further than SKIN_SHADOW_R from the player camera do not cast (shadows that far are a few texels).
//  3. Quality presets (?q=low|med|high, F6 cycles, localStorage 'exQuality'): internal resolution cap and sun shadow map size / update rate.
import * as THREE from 'three';

export const PRESETS = {
  low: { name: 'low', resH: 360, shadow: 512, every: 2, rays: 0, look: 0 },   // m62 look: env reflections, wet roads, grime, ground mist (look.js)
  med: { name: 'med', resH: 540, shadow: 1024, every: 2, rays: 1, look: 1 },    // default: 540-line PS2-style buffer, shadows refresh at half rate (texel-snapped, static world)
  high: { name: 'high', resH: 0, shadow: 1024, every: 1, rays: 1, look: 1 },    // pre-perf1 behaviour (half window res, shadows every frame)
};
export function pickQuality(Q) {
  let n = Q.get('q') || Q.get('quality'); if (!PRESETS[n]) { try { n = localStorage.getItem('exQuality'); } catch (e) { n = null; } } if (!PRESETS[n]) n = 'med';
  return { ...PRESETS[n] };
}
export function saveQuality(n) { try { localStorage.setItem('exQuality', n); } catch (e) {} }

const fogged = (m) => m && !Array.isArray(m) && (m.uniforms ? !!m.uniforms.uFog : m.fog !== false);
const CELL = 400;

// ---------- 1. instanced chunks ----------
export function chunkInstances(scene, { cell = CELL, minCount = 8 } = {}) {
  const recs = [], stats = { meshes: 0, chunks: 0, inst: 0, scans: 0 }; const m4 = new THREE.Matrix4(), p = new THREE.Vector3(), s = new THREE.Vector3(), q = new THREE.Quaternion();
  const skipTree = (o) => { for (let x = o; x; x = x.parent) if (x.userData.noChunk || x.userData.noPerfChunk) return true; return false; };
  function scan() {   // run at start and again later: edges, poles, carnage etc. are built after the chunker runs (some async)
  stats.scans++;
  const cand = []; scene.traverse(o => { if (!o.isInstancedMesh || o.isSkinnedMesh || o.userData.perfChunk || o.userData.perfChunked || o.userData.perfNoChunk) return; if (o.count < minCount || o.frustumCulled !== false || o.count !== o.instanceMatrix.count) return;   // partly-filled = a pool (crowds, near trees)
    if (o.morphTexture || Array.isArray(o.material) || !fogged(o.material) || skipTree(o)) return; cand.push(o); });
  for (const o of cand) {
    const g = o.geometry; if (!g.boundingSphere) g.computeBoundingSphere(); const gr = g.boundingSphere; if (!gr || !isFinite(gr.radius) || gr.radius > cell) continue;
    const instAttrs = Object.keys(g.attributes).filter(k => g.attributes[k].isInstancedBufferAttribute);
    if (instAttrs.some(k => g.attributes[k].isInterleavedBufferAttribute)) continue;
    const n = o.count, cells = new Map(); let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9;
    for (let i = 0; i < n; i++) { o.getMatrixAt(i, m4); p.setFromMatrixPosition(m4); if (!isFinite(p.x) || !isFinite(p.z)) continue; x0 = Math.min(x0, p.x); x1 = Math.max(x1, p.x); z0 = Math.min(z0, p.z); z1 = Math.max(z1, p.z);
      const key = Math.floor(p.x / cell) + ',' + Math.floor(p.z / cell); let L = cells.get(key); if (!L) cells.set(key, L = []); L.push(i); }
    if (cells.size < 2 || Math.max(x1 - x0, z1 - z0) < cell * 1.5) continue;
    const chunks = [];
    for (const idx of cells.values()) {
      let cg = g; if (instAttrs.length) { cg = new THREE.BufferGeometry(); for (const k of Object.keys(g.attributes)) if (!instAttrs.includes(k)) cg.setAttribute(k, g.attributes[k]); if (g.index) cg.setIndex(g.index);
        for (const k of instAttrs) { const A = g.attributes[k], sz = A.itemSize, arr = new A.array.constructor(idx.length * sz); idx.forEach((v, j) => { for (let c = 0; c < sz; c++) arr[j * sz + c] = A.array[v * sz + c]; }); cg.setAttribute(k, new THREE.InstancedBufferAttribute(arr, sz, A.normalized, A.meshPerAttribute)); }
        cg.groups = g.groups; cg.boundingSphere = g.boundingSphere; cg.boundingBox = g.boundingBox; }
      const c = new THREE.InstancedMesh(cg, o.material, idx.length); c.userData.perfChunk = o; c.name = (o.name || 'inst') + ':pchunk'; c.renderOrder = o.renderOrder; c.matrixAutoUpdate = false; c.castShadow = o.castShadow; c.receiveShadow = o.receiveShadow;
      c.onBeforeRender = o.onBeforeRender; c.onAfterRender = o.onAfterRender; c.instanceMatrix.setUsage(o.instanceMatrix.usage);
      if (o.instanceColor) c.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(idx.length * 3), 3);
      chunks.push({ c, idx, sphere: new THREE.Sphere() }); o.add(c); stats.chunks++; }
    const rec = { o, chunks, ver: -1, cver: -1, count: -1, changes: [], gR: gr.radius, gC: gr.center.clone(), dead: false };
    sync(rec, true); o.userData.perfChunked = rec; o.userData._perfLayers = o.layers.mask; o.layers.disableAll();   // the original no longer draws; its chunk children do
    recs.push(rec); stats.meshes++; stats.inst += n;
  }
  }
  function sync(rec, force) {
    const { o } = rec, im = o.instanceMatrix.array, cnt = o.count, ic = o.instanceColor;
    for (const ch of rec.chunks) { const a = ch.c.instanceMatrix.array; let dirty = force, live = 0, maxS = 0; ch.sphere.makeEmpty();
      for (let j = 0; j < ch.idx.length; j++) { const v = ch.idx[j], so = v * 16, sd = j * 16;
        if (v >= cnt) { if (a[sd] !== 0 || a[sd + 5] !== 0 || a[sd + 10] !== 0) { for (let k = 0; k < 16; k++) a[sd + k] = 0; dirty = true; } continue; }   // beyond the source count: zero-scale
        for (let k = 0; k < 16; k++) if (a[sd + k] !== im[so + k]) { a.set(im.subarray(so, so + 16), sd); dirty = true; break; }
        const sx = Math.hypot(im[so], im[so + 1], im[so + 2]), sy = Math.hypot(im[so + 4], im[so + 5], im[so + 6]), sz = Math.hypot(im[so + 8], im[so + 9], im[so + 10]), sc = Math.max(sx, sy, sz); if (sc === 0) continue;
        live++; maxS = Math.max(maxS, sc); p.set(im[so + 12], im[so + 13], im[so + 14]); m4.fromArray(im, so); s.copy(rec.gC).applyMatrix4(m4); ch.sphere.expandByPoint(s); }
      if (ic) { const ca = ch.c.instanceColor.array, sa = ic.array; for (let j = 0; j < ch.idx.length; j++) { const v = ch.idx[j]; for (let k = 0; k < 3; k++) if (ca[j * 3 + k] !== sa[v * 3 + k]) { ca[j * 3 + k] = sa[v * 3 + k]; dirty = true; } } if (dirty || force) ch.c.instanceColor.needsUpdate = true; }
      if (ch.sphere.isEmpty()) ch.sphere.set(new THREE.Vector3(), 0); ch.sphere.radius += rec.gR * maxS + 3; ch.c.boundingSphere = ch.sphere.clone(); ch.c.boundingBox = null; ch.live = live;
      if (dirty) ch.c.instanceMatrix.needsUpdate = true; }
    rec.ver = o.instanceMatrix.version; rec.cver = ic ? ic.version : -1; rec.count = cnt;
  }
  function unchunk(rec) { for (const ch of rec.chunks) { rec.o.remove(ch.c); ch.c.dispose?.(); } rec.chunks = []; rec.o.layers.mask = rec.o.userData._perfLayers; rec.dead = true; delete rec.o.userData.perfChunked; rec.o.userData.perfNoChunk = true; stats.chunks = recs.reduce((a, r) => a + r.chunks.length, 0); }
  const cp = new THREE.Vector3(), W = new THREE.Sphere();
  let tick = 0; scan();
  return { recs, stats, scan,
    update(camera, far) {   // every frame: mirror source edits; every few frames: distance cull chunks (fully fog-capped silhouettes past far)
      const now = performance.now();
      for (const r of recs) { if (r.dead) continue; const o = r.o; if (o.instanceMatrix.version !== r.ver || o.count !== r.count || (o.instanceColor && o.instanceColor.version !== r.cver)) {
        r.changes.push(now); while (r.changes.length && now - r.changes[0] > 10000) r.changes.shift(); if (r.changes.length > 150) { unchunk(r); continue; }   /* rewritten nearly every frame: a pool, leave it whole */ sync(r, false); } }
      if (tick === 60 || tick % 450 === 449) scan();   // late-built meshes (~2 s, then every ~15 s)
      if (++tick % 6) return; camera.getWorldPosition(cp); const lim = far;
      for (const r of recs) for (const ch of r.chunks) { W.copy(ch.sphere).applyMatrix4(r.o.matrixWorld); ch.c.visible = ch.live > 0 && W.center.distanceTo(cp) - W.radius < lim; } } };
}

// ---------- 2. per-render frustum cull for opted-out meshes ----------
export function installCull(renderer, scene, { getSunCam, mainCamera, skinShadowR = 70 } = {}) {
  const orig = renderer.render; let list = [], age = 1e9; const F = new THREE.Frustum(), PM = new THREE.Matrix4(), S = new THREE.Sphere(), hid = [], hp = new THREE.Vector3();
  const stats = { cand: 0, hiddenMain: 0, hiddenShadow: 0 }; let off = false;
  const memo = new WeakMap();   // per-object cull state survives rebuilds (bounding spheres are computed once per geometry version)
  const entry = (o, mk) => { let e = memo.get(o); if (!e) { e = mk(); memo.set(o, e); } return e; };
  const rebuild = () => { list = []; scene.traverse(o => { if (o.frustumCulled !== false || o.userData.keepNoCull) return;
      if (o.isSkinnedMesh) { const b = o.skeleton?.bones; if (b && b.length) list.push(entry(o, () => ({ o, skin: b.find(x => /hip|pelvis/i.test(x.name)) || b[0] }))); return; }
      if (!o.isMesh || !o.geometry || o.isPoints || o.isLine || o.isSprite || o.userData.perfChunked) return;
      if (!o.geometry.attributes.position) return;
      if (o.isInstancedMesh) { if (o.count === 0) return; list.push(entry(o, () => ({ o, inst: true, ver: -1, cnt: -1, sp: new THREE.Sphere(), changes: 0 }))); return; }
      list.push(entry(o, () => ({ o, ver: -1, sp: null, changes: 0 }))); }); stats.cand = list.length; age = 0; };
  const sphereOf = (e) => { const o = e.o;
    if (e.skin) { e.skin.getWorldPosition(hp); S.set(hp, 3.5); return S; }
    if (e.inst) { if (o.instanceMatrix.version !== e.ver || o.count !== e.cnt) { if (e.ver !== -1 && ++e.changes > 40) return null; o.computeBoundingSphere(); e.ver = o.instanceMatrix.version; e.cnt = o.count; if (!o.boundingSphere || !isFinite(o.boundingSphere.radius)) return null; e.sp.copy(o.boundingSphere); e.sp.radius += 8; }
      return S.copy(e.sp).applyMatrix4(o.matrixWorld); }
    const g = o.geometry, pa = g.attributes.position; if (e.big) return null; if (pa.version !== e.ver || !e.sp) { if (e.sp && ++e.changes > 40) { e.big = true; return null; } if (e.sp || !g.boundingSphere) g.computeBoundingSphere(); /* first look reuses a cached sphere (shared geometries) */ e.ver = pa.version; const b = g.boundingSphere; if (!b || !isFinite(b.radius) || b.radius > 1500) { e.sp = null; e.big = true; return null; } e.sp = b.clone(); e.sp.radius = e.sp.radius * 1.05 + 12; }   // pad: PSX snap, wobble, shader-expanded cards
    if (e.big) return null; return S.copy(e.sp).applyMatrix4(o.matrixWorld); };
  renderer.render = function (s, c) {
    if (s !== scene || !c || off || window.__NOPERFCULL) return orig.call(this, s, c);
    const sun = getSunCam?.(), shadow = sun && c === sun; if (++age > 240 || !list.length) rebuild();   // ~4-8 s: picks up streamed east tiles
    c.updateMatrixWorld(); PM.multiplyMatrices(c.projectionMatrix, c.matrixWorldInverse); F.setFromProjectionMatrix(PM);
    const mc = mainCamera.position; let n = 0;
    for (let i = 0; i < list.length; i++) { const e = list[i], o = e.o; if (!o.visible || !o.parent) continue; const sp = sphereOf(e); if (!sp) continue;
      let cull = !F.intersectsSphere(sp); if (!cull && shadow && e.skin && sp.center.distanceTo(mc) > skinShadowR) cull = true;
      if (cull) { o.visible = false; hid.push(o); n++; } }
    if (shadow) stats.hiddenShadow = n; else stats.hiddenMain = n;
    try { return orig.call(this, s, c); } finally { for (const o of hid) o.visible = true; hid.length = 0; } };
  return { stats, set enabled(v) { off = !v; }, get enabled() { return !off; }, rebuild };
}
