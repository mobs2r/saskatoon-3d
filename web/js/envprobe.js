// m62 (user t450u: "slightly more HD ... cubemapping & reflections, without lag"): one static PS2-era environment map.
// 6 x 64 px procedural cube (no scene renders, built once at load): overcast sky with cloud blotches, a low blocky skyline band
// (alpha = lit windows, used at night), dark wet ground below. Shaders tint it from the fog colour every frame (look.js), so it
// follows day/night without re-baking. Shared by car paint, storefront glass, wet road puddles and the open river water (psx.js).
import * as THREE from 'three';
const S = 64;
const fr = (x) => x - Math.floor(x);
const h1 = (x) => fr(Math.sin(x * 127.1 + 311.7) * 43758.5453);
function vn(x, y) { const i = Math.floor(x), j = Math.floor(y); let u = x - i, v = y - j; u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v);
  const h = (a, b) => fr(Math.sin(a * 127.1 + b * 311.7) * 43758.5453); return (h(i, j) * (1 - u) + h(i + 1, j) * u) * (1 - v) + (h(i, j + 1) * (1 - u) + h(i + 1, j + 1) * u) * v; }
// direction -> [r,g,b,a] in 0..1 (rgb relative to the fog colour; shader multiplies by ~1.3 x fog)
function envAt(x, y, z) {
  const e = Math.asin(Math.max(-1, Math.min(1, y))), az = Math.atan2(z, x), deg = e * 180 / Math.PI;
  // skyline: 72 sectors, blocky heights; a denser "downtown" arc and a low tree line elsewhere
  const sec = Math.floor((az + Math.PI) / (2 * Math.PI) * 72), hs = h1(sec * 1.7 + 3);
  const city = 0.5 + 0.5 * Math.sin(az * 2.0 + 0.7);
  const top = city > 0.45 ? 1.2 + hs * hs * 9.0 * city : 0.6 + hs * 1.6;
  if (deg > top || deg > 13) {   // sky
    const t = Math.min(1, Math.max(0, deg / 70));
    let c = [0.80 + (0.62 - 0.80) * t, 0.82 + (0.66 - 0.82) * t, 0.84 + (0.72 - 0.84) * t];
    const cl = vn(az * 4 + 11, deg * 0.12) * 0.6 + vn(az * 11, deg * 0.35) * 0.4; const k = 0.92 + 0.16 * cl;
    return [c[0] * k, c[1] * k, c[2] * k, 0];
  }
  if (deg > -0.6) {   // skyline / far buildings + trees
    const col = Math.floor((az + Math.PI) * 180 / Math.PI * 1.6), row = Math.floor(deg * 2.2);
    const lit = city > 0.45 && deg < top - 0.5 && h1(col * 7.3 + row * 13.1) > 0.86 ? 1 : 0;
    const g = 0.30 + 0.06 * hs;
    return [g, g * 0.99, g * 1.03, lit ? 0.85 : 0];
  }
  // ground: dark wet asphalt / earth, slightly lighter toward the horizon
  const t = Math.min(1, -deg / 30); const g = 0.30 - 0.12 * t + 0.04 * vn(az * 6, deg * 0.3);
  return [g, g * 0.97, g * 0.95, 0];
}
let _cube = null;
export function envCube() {
  if (_cube) return _cube;
  const faces = [];
  // three.js cube face order +x -x +y -y +z -z (direction per texel, standard cube-map convention)
  const dir = [
    (u, v) => [1, -v, -u], (u, v) => [-1, -v, u], (u, v) => [u, 1, v], (u, v) => [u, -1, -v], (u, v) => [u, -v, 1], (u, v) => [-u, -v, -1],
  ];
  for (let f = 0; f < 6; f++) {
    const c = document.createElement('canvas'); c.width = c.height = S; const g = c.getContext('2d'); const im = g.createImageData(S, S);
    for (let j = 0; j < S; j++) for (let i = 0; i < S; i++) {
      const u = (i + 0.5) / S * 2 - 1, v = (j + 0.5) / S * 2 - 1; let [x, y, z] = dir[f](u, v); const L = Math.hypot(x, y, z); x /= L; y /= L; z /= L;
      const [r, gg, b, a] = envAt(x, y, z), o = (j * S + i) * 4;
      im.data[o] = Math.min(255, r * 255); im.data[o + 1] = Math.min(255, gg * 255); im.data[o + 2] = Math.min(255, b * 255); im.data[o + 3] = Math.round(255 - a * 255);   // alpha stored inverted (canvas premultiply would zero rgb at a=0)
    }
    g.putImageData(im, 0, 0); faces.push(c);
  }
  _cube = new THREE.CubeTexture(faces); _cube.colorSpace = THREE.NoColorSpace; _cube.magFilter = THREE.LinearFilter; _cube.minFilter = THREE.LinearFilter; _cube.generateMipmaps = false; _cube.needsUpdate = true;
  return _cube;
}
// GLSL: shared sampler + helper (declared where a define needs it)
export const ENV_GLSL = /* glsl */`
uniform samplerCube uEnv; uniform vec3 uEnvTint; uniform vec3 uEnvGlow; uniform vec3 uEnvAur; uniform float uEnvK;
vec3 psxEnv(vec3 R){ vec4 e = textureCube(uEnv, R); return e.rgb * uEnvTint + (1.0 - e.a) * uEnvGlow + uEnvAur * smoothstep(0.25, 0.85, R.y); }
`;
