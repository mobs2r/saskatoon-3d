// M6c perf: the static city was ~9 M triangles / ~5.7 k draws EVERY frame (merged city-sized meshes with frustumCulled=false,
// so nothing was ever culled). chunkStatic() splits each big static fogged mesh into CELL-m grid chunks (children of the original
// mesh, so visibility toggles / transforms / shared materials keep working); chunks get real bounding spheres + frustum culling,
// and update() hides chunks wholly beyond the fog far distance (fully fog-coloured there anyway, psx.js mixes to uFogCol at uFog.y).
import * as THREE from 'three';
const CELL = 220, MIN_TRIS = 30000;
const fogged = (m) => m && !Array.isArray(m) && (m.uniforms ? !!m.uniforms.uFog : m.fog !== false);
export function chunkStatic(scene, { cell = CELL, minTris = MIN_TRIS, skip = [] } = {}) {
  const list = [], out = [], stats = { meshes: 0, chunks: 0, tris: 0 };
  scene.traverse(o => { if (!o.isMesh || o.isInstancedMesh || o.isSkinnedMesh || o.userData.noChunk || skip.some(s => s(o))) return; const g = o.geometry; if (!g || !g.index && !g.attributes.position) return;
    if (g.morphAttributes && Object.keys(g.morphAttributes).length) return; if (g.groups && g.groups.length > 1) return; if (!fogged(o.material)) return;
    const n = (g.index ? g.index.count : g.attributes.position.count) / 3; if (n < minTris) return; g.computeBoundingBox(); const b = g.boundingBox; if (Math.max(b.max.x - b.min.x, b.max.z - b.min.z) < cell * 1.5) return; list.push(o); });
  for (const o of list) {
    const g = o.geometry, pos = g.attributes.position, idx = g.index ? g.index.array : null, nt = (idx ? idx.length : pos.count) / 3, vi = (t, k) => idx ? idx[t * 3 + k] : t * 3 + k;
    const cells = new Map();
    for (let t = 0; t < nt; t++) { const a = vi(t, 0), b = vi(t, 1), c = vi(t, 2); const cx = (pos.getX(a) + pos.getX(b) + pos.getX(c)) / 3, cz = (pos.getZ(a) + pos.getZ(b) + pos.getZ(c)) / 3;
      const key = Math.floor(cx / cell) + ',' + Math.floor(cz / cell); let L = cells.get(key); if (!L) cells.set(key, L = []); L.push(t); }
    if (cells.size < 2) continue;
    const names = Object.keys(g.attributes);
    for (const tris of cells.values()) { const remap = new Map(), ni = new Uint32Array(tris.length * 3); let nv = 0;
      for (let i = 0; i < tris.length; i++) for (let k = 0; k < 3; k++) { const v = vi(tris[i], k); let r = remap.get(v); if (r === undefined) { r = nv++; remap.set(v, r); } ni[i * 3 + k] = r; }
      const ng = new THREE.BufferGeometry(); const src = [...remap.keys()];
      for (const nm of names) { const A = g.attributes[nm], s = A.itemSize, arr = new A.array.constructor(nv * s); const sa = A.isInterleavedBufferAttribute ? null : A.array;
        for (let j = 0; j < nv; j++) { const v = src[j]; if (sa) for (let q = 0; q < s; q++) arr[j * s + q] = sa[v * s + q]; else { arr[j * s] = A.getX(v); if (s > 1) arr[j * s + 1] = A.getY(v); if (s > 2) arr[j * s + 2] = A.getZ(v); if (s > 3) arr[j * s + 3] = A.getW(v); } }
        ng.setAttribute(nm, new THREE.BufferAttribute(arr, s, A.normalized)); }
      ng.setIndex(new THREE.BufferAttribute(nv < 65535 ? new Uint16Array(ni) : ni, 1)); ng.computeBoundingSphere(); ng.boundingSphere.radius += 3;   // pad for vertex wobble / displacement
      const m = new THREE.Mesh(ng, o.material); m.name = (o.name || 'static') + ':chunk'; m.frustumCulled = true; m.renderOrder = o.renderOrder; m.matrixAutoUpdate = false; m.userData.chunkOf = o;
      o.add(m); out.push(m); stats.chunks++; }
    o.userData.chunked = true; o.geometry = new THREE.BufferGeometry(); o.userData.chunkSrcTris = nt; g.dispose(); stats.meshes++; stats.tris += nt;
  }
  // every other existing fogged, non-skinned leaf mesh: fog-distance cull through layers (never touches .visible, which other code
  // toggles, e.g. night lights). M10b: dynamic InstancedMeshes (frustumCulled=false, count changes at runtime, e.g. the near-tree
  // pool) are skipped: their boundingSphere was computed at count 0, so they were parked on layer 30 forever (near trees invisible in game). Bounding spheres re-applied from matrixWorld each frame so moving things stay correct.
  const FAR = []; scene.traverse(o => { if (!(o.isMesh) || o.isSkinnedMesh || o.userData.chunkOf || o.userData.chunked || o.children.length || !o.geometry || o.userData.noChunk || (o.isInstancedMesh && !o.frustumCulled) || skip.some(s => s(o))) return; if (!fogged(o.material)) return;
    const g = o.geometry; if (!g.boundingSphere) g.computeBoundingSphere(); if (!g.boundingSphere || !isFinite(g.boundingSphere.radius)) return;
    if (o.isInstancedMesh) { if (!o.boundingSphere) o.computeBoundingSphere?.(); if (!o.boundingSphere) return; } FAR.push(o); });
  stats.farCull = FAR.length;
  const S = new THREE.Sphere(), cp = new THREE.Vector3();
  const api = { chunks: out, stats, culled: 0, n: 0, last: new THREE.Vector3(1e9, 0, 0), lastF: 0, update(camera, far) { camera.getWorldPosition(cp); if (++api.n % 20 && cp.distanceToSquared(api.last) < 36 && Math.abs(far - api.lastF) < 5) return; api.last.copy(cp); api.lastF = far; let c = 0; const lim = far * 1.08 + 12;
      for (const m of out) { S.copy(m.geometry.boundingSphere).applyMatrix4(m.matrixWorld); const v = S.center.distanceTo(cp) - S.radius < lim; m.visible = v; if (!v) c++; } api.culled = c; let f = 0;
      for (const o of FAR) { S.copy(o.isInstancedMesh ? o.boundingSphere : o.geometry.boundingSphere).applyMatrix4(o.matrixWorld); const v = S.center.distanceTo(cp) - S.radius - 4 < lim; if (v) o.layers.set(0); else { o.layers.set(30); f++; } } api.farCulled = f; } };
  console.log('chunker:', stats.meshes, 'meshes →', stats.chunks, 'chunks,', stats.tris, 'tris'); return api;
}
