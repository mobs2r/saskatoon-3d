// m62 look layer (user t450u: Dead Rising / GTA IV / Silent Hill: Downpour; "slightly more creepy, slightly more HD", no lag).
// Drives the cheap pieces added to psx.js + the post pass in main.js:
//   - env map tint (envprobe.js) from the fog colour each frame: day = overcast sky, night = black + lit windows + faint aurora green
//   - post ground mist: depth-reconstructed, densest in the first few metres above the ground under the camera, drifting
//   - post cool split-tone in the shadows
// Toggle: quality preset (low = off), ?look=0/1, F10 (persisted, localStorage 'exLook'). window.__LOOK = { on, set(v) }.
import * as THREE from 'three';
export function installLook({ PSX, post, camera, ground, QUALITY, Q, player }) {
  const U = PSX.uniforms, pu = post.material.uniforms;
  let ovr = null; if (Q.get('look') != null) ovr = Q.get('look') === '0' ? 0 : 1; else { try { const s = localStorage.getItem('exLook'); if (s === '0' || s === '1') ovr = +s; } catch (e) {} }
  const L = { get on() { return ovr != null ? !!ovr : (QUALITY.look ?? 1) > 0; }, set(v) { ovr = v ? 1 : 0; try { localStorage.setItem('exLook', String(ovr)); } catch (e) {} } };
  addEventListener('keydown', e => { if (e.code !== 'F10') return; e.preventDefault(); L.set(!L.on); try { player?.pop?.(`Atmosphere: ${L.on ? 'ON' : 'OFF'}`, 1.8); } catch (er) {} });
  const glowDay = new THREE.Color(0, 0, 0), _m = new THREE.Matrix3(), mistDay = new THREE.Color(), mistNight = new THREE.Color(0.075, 0.09, 0.12);
  let gT = 0, gY = 0;
  post.onBeforeRender = () => {
    const on = L.on, D = window.__DAY, n = D?.n || 0, fc = U.uFogCol.value;
    U.uEnvK.value = on ? 1 : 0;
    U.uEnvTint.value.setRGB(Math.min(1.25, fc.r * 1.3), Math.min(1.25, fc.g * 1.3), Math.min(1.3, fc.b * 1.3));
    U.uEnvGlow.value.setRGB(1.0, 0.62, 0.30).multiplyScalar(0.9 * n);
    U.uEnvAur.value.setRGB(0.03, 0.17, 0.10).multiplyScalar(n);
    const c = camera.position, inside = c.z > 20000 || c.y < -1000 || window.__INT?.inside || window.__PH?.state?.inside || window.__DT?.active;
    pu.uCreep.value = on ? 1 : 0;
    pu.uMist.value = on && !inside && pu.uDepth.value ? 1 : 0;
    if (pu.uMist.value) {
      if (performance.now() - gT > 250) { gT = performance.now(); const g = ground?.at?.(c.x, -c.z); if (Number.isFinite(g)) gY = g; }
      camera.updateMatrixWorld(); _m.setFromMatrix4(camera.matrixWorld); pu.uCamRot.value.copy(_m); pu.uCamPos.value.copy(c); pu.uGndY.value = gY;
      const ty = Math.tan(camera.fov * Math.PI / 360); pu.uProj.value.set(ty * camera.aspect, ty, camera.near, camera.far);
      mistDay.copy(fc).multiplyScalar(1.04); pu.uMistCol.value.copy(mistDay).lerp(mistNight, n); pu.uMistAmt.value = 0.30 + 0.06 * n;
    }
  };
  window.__LOOK = L; return L;
}
