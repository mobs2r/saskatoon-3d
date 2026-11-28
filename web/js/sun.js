// m24 sun pass (user t417u 'a little more sun/rays/shadows'): one camera-following orthographic shadow cascade from the DAY sun
// (low late-November sun from the south, ~14-18 deg at midday) rendered into a depth texture; psx materials sample it with a 3x3 PCF
// (psx.js sunLight()). Broken overcast = scrolling world-space cloud mask on the sun term (psx.js). Crowd/impostors and huge things
// (sky, sea, horizon wall, ground/road sheets) are hidden for the cast pass only. Quality: ?shadows=0 off, ?shadows=2 2048 map,
// default 1024 (2048 cost ~2x frame time on Broadway in the perf A/B); auto-drops to every-other-frame updates if the cast pass gets slow.
// perf1: map size + refresh rate come from the quality preset (perf.js: med = 1024 every 2nd frame, low = 512, high = every frame).
import * as THREE from 'three';
import { PSX, whiteTex } from './psx.js';
export function installSun({ renderer, scene, camera, sunDir, Q, quality }) {
  const U = PSX.uniforms, qs = Q?.get?.('shadows');
  if (qs === '0') { U.uShadowOn.value = 0; return null; }
  let S = qs === '2' ? 2048 : (quality?.shadow || 1024); const RAD = 120, DEPTH = 700;   // perf1: size from the quality preset (perf.js)
  const mkRT = (s) => { const rt = new THREE.WebGLRenderTarget(s, s, { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, depthBuffer: true, generateMipmaps: false });
    rt.depthTexture = new THREE.DepthTexture(s, s); rt.depthTexture.type = THREE.UnsignedIntType; rt.depthTexture.minFilter = rt.depthTexture.magFilter = THREE.NearestFilter; return rt; };
  let rt = mkRT(S);
  const cam = new THREE.OrthographicCamera(-RAD, RAD, RAD, -RAD, 1, DEPTH);
  U.uShadowMap.value = rt.depthTexture; U.uShadowTexel.value.set(1 / S, 1 / S); U.uShadowOn.value = 1;
  const ax = new THREE.Vector3(), ay = new THREE.Vector3(), sz = new THREE.Vector3(), cc = new THREE.Color(), ctr = new THREE.Vector3(), fwd = new THREE.Vector3(), tmpM = new THREE.Matrix4(), lp = new THREE.Vector3(), bias = new THREE.Matrix4().set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1);
  let noCast = [], scanT = 0, frame = -1, every = qs == null ? (quality?.every || 1) : 1, slow = 0, base = every;   // perf1: preset refresh rate (med = every 2nd frame)
  const stats = { size: S, castMs: 0, hidden: 0, every };
  const isNoCast = (o) => { if (o.userData.noCast) return true; if (o.isPoints || o.isSprite || o.isLine) return true;
    const m = Array.isArray(o.material) ? o.material[0] : o.material; if (!m || m.depthWrite === false || m.transparent && !m.alphaTest) return true;
    const g = o.geometry; if (g && !o.isInstancedMesh) { if (!g.boundingBox) g.computeBoundingBox(); const bb = g.boundingBox; if (bb) { bb.getSize(sz); sz.multiply(o.scale);
      if (Math.max(sz.x, sz.y, sz.z) > 1500) return true; if (sz.y < 1.6 && Math.max(sz.x, sz.z) > 24) return true; } }   // sky/sea/horizon wall; flat sheets (ground, roads, lots, water) never cast
    return false; };
  const scan = () => { noCast = []; scene.traverse(o => { if (!o.isMesh && !o.isPoints && !o.isSprite && !o.isLine) return; if (!o.visible) return; let p = o.parent, skip = false; for (; p; p = p.parent) if (p.userData.noCast) { skip = true; break; } if (skip || isNoCast(o)) noCast.push(o); }); stats.hidden = noCast.length; };
  const api = { stats, cam, get rt() { return rt; },
    setQuality(q) { if (qs != null) return; const n = q.shadow || 1024; base = every = q.every || 1; stats.every = every; slow = 0; if (n !== S) { rt.dispose(); S = n; rt = mkRT(S); U.uShadowTexel.value.set(1 / S, 1 / S); U.uShadowMap.value = rt.depthTexture; stats.size = S; frame = -1; } },
    update(dt) {
      U.uShadowOn.value = 0; if (window.__INT?.inside || camera.position.z > 20000 || (window.__DAY?.sunAlt ?? 10) < 1) return;   // pockets / night: no sun
      if ((scanT -= dt) <= 0) { scanT = 4; scan(); }
      frame++; if (frame % every === 0) {
        camera.getWorldDirection(fwd); fwd.y = 0; fwd.normalize(); ctr.copy(camera.position).addScaledVector(fwd, RAD * 0.45); ctr.y = window.__G?.ground?.at?.(ctr.x, -ctr.z) ?? 0;
        cam.position.copy(ctr).addScaledVector(sunDir, DEPTH * 0.6); cam.up.set(0, 1, 0); cam.lookAt(ctr); cam.updateMatrixWorld();
        lp.copy(ctr).applyMatrix4(cam.matrixWorldInverse); const tx = 2 * RAD / S, sx = Math.round(lp.x / tx) * tx - lp.x, sy = Math.round(lp.y / tx) * tx - lp.y;   // texel snap: no shimmer while walking
        cam.position.add(ax.set(1, 0, 0).applyQuaternion(cam.quaternion).multiplyScalar(sx)).add(ay.set(0, 1, 0).applyQuaternion(cam.quaternion).multiplyScalar(sy)); cam.updateMatrixWorld();   // perf1: no per-cast allocations
        const t0 = performance.now(); const vis = noCast.map(o => o.visible); for (const o of noCast) o.visible = false;
        const bg = scene.background, ov = scene.overrideMaterial; scene.background = null; U.uDepthPass.value = 1; U.uShadowMap.value = whiteTex();   // never sample the map we are writing (feedback loop)
        const prevRT = renderer.getRenderTarget(); renderer.setRenderTarget(rt); renderer.getClearColor(cc); const ca = renderer.getClearAlpha(); renderer.setClearColor(0xffffff, 1); renderer.clear(true, true, false); renderer.render(scene, cam); renderer.setRenderTarget(prevRT); renderer.setClearColor(cc, ca);
        U.uDepthPass.value = 0; U.uShadowMap.value = rt.depthTexture; scene.background = bg; scene.overrideMaterial = ov; noCast.forEach((o, i) => { o.visible = vis[i]; });
        U.uShadowM.value.multiplyMatrices(bias, tmpM.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse));
        const ms = performance.now() - t0; stats.castMs = Math.round(ms * 10) / 10;
        if (qs == null && ms > 8) { if (++slow > 30 && every === base && every < 3) { every++; stats.every = every; } } else slow = Math.max(0, slow - 1); }
      U.uShadowOn.value = 1; } };
  window.__SUN = api; return api;
}
