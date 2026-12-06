// PSX-style materials: vertex snapping, affine texture mapping, per-vertex (Gouraud) lighting, vertex fog.
import * as THREE from 'three';
import { envCube, ENV_GLSL } from './envprobe.js';   // m62 static PS2-era env map
THREE.ColorManagement.enabled = false;   // PSX pipeline works in display space: hex colours are used as-is

export const PSX = {
  uniforms: {
    uSnap: { value: new THREE.Vector2(213, 120) },        // half internal resolution (snap grid)
    uSunDirV: { value: new THREE.Vector3(0, 1, 0) },       // view-space
    uUpV: { value: new THREE.Vector3(0, 1, 0) },           // view-space up
    uSunCol: { value: new THREE.Color(0.55, 0.53, 0.50) },
    uSky: { value: new THREE.Color(0.62, 0.65, 0.70) },
    uGround: { value: new THREE.Color(0.30, 0.28, 0.25) },
    uFogCol: { value: new THREE.Color(0.70, 0.72, 0.74) },
    uFog: { value: new THREE.Vector2(10, 125) },   // Silent-Hill-dense: ~60–150 m readable, distance dissolves
    uTime: { value: 0 },
    // up to 8 nearest point lights (fire barrels, lanterns, flashlight pools), world space: xyz + radius / rgb (daynight.js)
    uPL: { value: Array.from({ length: 8 }, () => new THREE.Vector4(0, -1e5, 0, 0.001)) },
    uPLc: { value: Array.from({ length: 8 }, () => new THREE.Vector3(0, 0, 0)) },
    // m24 sun pass (sun.js): shadow cascade + broken-overcast cloud mask on the sun term
    uShadowMap: { value: null }, uShadowM: { value: new THREE.Matrix4() }, uShadowOn: { value: 0 }, uShadowTexel: { value: new THREE.Vector2(1 / 2048, 1 / 2048) },
    uShadowTint: { value: new THREE.Color(0.86, 0.93, 1.12) }, uDepthPass: { value: 0 }, uCloud: { value: 0.45 },
    // m62 look (look.js drives these each frame): static env cube + tint, night window glow, aurora tint, master switch
    uEnv: { value: null }, uEnvTint: { value: new THREE.Color(0.86, 0.91, 0.99) }, uEnvGlow: { value: new THREE.Color(0, 0, 0) }, uEnvAur: { value: new THREE.Color(0, 0, 0) }, uEnvK: { value: 1 },
    uOpenA: { value: new THREE.Vector4(0, 0, 0, 0) }, uOpenB: { value: new THREE.Vector4(0, 0, 0, 0) },   // m62b: optional open-water capsules (xy, radius, on)
  },
};

const VERT_HEAD = /* glsl */`
#include <common>
#include <skinning_pars_vertex>
#include <color_pars_vertex>
uniform vec2 uSnap; uniform vec3 uSunDirV; uniform vec3 uUpV; uniform vec3 uSunCol; uniform vec3 uSky; uniform vec3 uGround; uniform vec2 uFog; uniform float uTime;
uniform vec2 uUvScale; uniform float uWave; uniform vec4 uPL[8]; uniform vec3 uPLc[8];
varying vec3 vUvw; varying vec3 vLight; varying float vFog; varying vec3 vWorld; varying float vUpN; varying float vCamD;
uniform mat4 uShadowM; varying vec3 vSunL; varying vec4 vShadowC;
#ifdef ENVMAP
varying vec3 vEnvR; varying float vFres;   // m62: per-vertex reflection (PS2 car-paint style)
#endif
#ifdef USE_CELL
attribute float cell; varying float vCell;
#endif
#ifdef FOGK
uniform float uFogK;
#endif
`;
const VERT_MAIN = /* glsl */`
void main(){
  #include <color_vertex>
  #include <beginnormal_vertex>
  #include <skinbase_vertex>
  #include <skinnormal_vertex>
  #include <defaultnormal_vertex>
  #include <begin_vertex>
  #include <skinning_vertex>
  #ifdef WAVE
    transformed.y += sin(uTime*3.0 + transformed.x*2.0) * 0.04 * uWave;
  #endif
  #include <project_vertex>
  vec4 wp = vec4(transformed, 1.0);
  #ifdef USE_INSTANCING
    wp = instanceMatrix * wp;
  #endif
  wp = modelMatrix * wp; vWorld = wp.xyz;
  vec3 n = normalize(transformedNormal);
#ifdef UPFLAT
  n = normalize(uUpV);   // m51: ignore faceted / derivative-like mesh normals on shore dresses
#endif
  float hemi = dot(n, uUpV) * 0.5 + 0.5;
  vUpN = dot(n, uUpV);
  float sun = max(dot(n, uSunDirV), 0.0);
  #ifdef FOLIAGE
    sun = 0.6; hemi = 0.8;
  #endif
  vLight = mix(uGround, uSky, hemi) + uSunCol * sun; vSunL = uSunCol * sun;
  { vec3 wn = normalize((vec4(n, 0.0) * viewMatrix).xyz); vShadowC = uShadowM * vec4(vWorld + wn * 0.22, 1.0);
  #ifdef ENVMAP
    { vec3 I = normalize(vWorld - cameraPosition); vEnvR = reflect(I, wn); vFres = pow(1.0 - clamp(dot(-I, wn), 0.0, 1.0), 3.0); }   // m62
  #endif
  }   // normal-offset (no acne at the low Nov sun)
  for (int i = 0; i < 8; i++) { float dd = distance(vWorld, uPL[i].xyz) / uPL[i].w; float a = clamp(1.0 - dd, 0.0, 1.0); vLight += uPLc[i] * a * a * (0.55 + 0.45 * hemi); }
  // vertex snapping to a low-res grid
  vec4 p = gl_Position;
  #ifdef SNAP
  if (p.w > 0.0) { p.xy = floor(p.xy / p.w * uSnap + 0.5) / uSnap * p.w; }   // classic PSX wobble (off: user wants clean, stable textures)
  #endif
  gl_Position = p;
  // affine texture mapping: interpolate uv*w and w, divide per fragment
  vec2 tuv = uv * uUvScale;
  #ifndef AFFINE
    vUvw = vec3(tuv, 1.0);            // ground/roads: perspective-correct (no affine smear on big near triangles)
  #else
    vUvw = vec3(tuv * p.w, p.w);
  #endif
  vCamD = length(mvPosition.xyz);
  float d = length(mvPosition.xyz);
  { float fx = max(d - uFog.x, 0.0) / max(uFog.y - uFog.x, 1.0) * 1.6;
  #ifdef FOGK
    fx *= uFogK;   // M10d: per-material fog reach (landmark structures only; opts.fogK)
  #endif
    vFog = min(0.9, 1.0 - exp(-pow(fx, 1.35))); }   // M10b: exponential falloff, capped so far blocks keep a faint silhouette (was a hard smoothstep wall at uFog.y)
  #ifdef USE_CELL
    vCell = cell;
  #endif
}`;
const FRAG = /* glsl */`   // m62: ENV_GLSL interpolated below (envprobe.js)
uniform sampler2D map; uniform vec3 tint; uniform float uAlphaTest; uniform vec3 uFogCol; uniform float uSnow; uniform float uTime;
uniform vec2 uAtlas; // cells per row/col
varying vec3 vUvw; varying vec3 vLight; varying float vFog; varying vec3 vWorld; varying float vUpN; varying float vCamD;
#include <color_pars_fragment>
uniform sampler2D uShadowMap; uniform float uShadowOn; uniform vec2 uShadowTexel; uniform vec3 uShadowTint; uniform float uDepthPass; uniform float uCloud;
varying vec3 vSunL; varying vec4 vShadowC;
#if defined(ENVMAP) || defined(WET)
${ENV_GLSL}
#endif
#ifdef ENVMAP
uniform float uEnvAmt; varying vec3 vEnvR; varying float vFres;
#endif
#ifdef WET
uniform vec4 uPL[8]; uniform vec3 uPLc[8];
#endif
#if defined(GRIME) && !defined(ENVMAP) && !defined(WET)
uniform float uEnvK;
#endif
float psxHash2(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float psxNoise2(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.0-2.0*f); return mix(mix(psxHash2(i),psxHash2(i+vec2(1,0)),f.x), mix(psxHash2(i+vec2(0,1)),psxHash2(i+vec2(1,1)),f.x), f.y); }
vec3 sunLight(vec3 L){
  if (uShadowOn < 0.5) return L;
#ifdef UPFLAT
  // m52: the cascade self-shadows a 3 m shore grid into plow-line ridges at the low Nov sun.
  // Keep the soft overcast dimming, drop the shadow map (UPFLAT is shore dresses only).
  {
    vec2 cw = vWorld.xz * 0.0045 + vec2(uTime * 0.006, uTime * 0.0025);
    float cl = smoothstep(0.16, 0.46, psxNoise2(cw) * 0.7 + psxNoise2(cw * 2.7 + 3.1) * 0.3); float sunK = mix(1.0 - uCloud, 1.0, cl);
    vec3 amb = L - vSunL; vec3 lit = amb * mix(uShadowTint * 0.70, vec3(1.05, 1.0, 0.93), sunK) + vSunL * sunK; return lit / (1.0 + max(lit - 1.15, 0.0) * 0.9);
  }
#endif
  float sh = 1.0; vec3 s = vShadowC.xyz / vShadowC.w;
  if (s.x > 0.0 && s.x < 1.0 && s.y > 0.0 && s.y < 1.0 && s.z < 1.0) { float acc = 0.0;
    for (int i = -1; i <= 1; i++) for (int j = -1; j <= 1; j++) acc += step(s.z - 0.0009, texture2D(uShadowMap, s.xy + vec2(float(i), float(j)) * uShadowTexel * 1.25).r);
    vec2 e = abs(s.xy - 0.5) * 2.0; sh = mix(acc / 9.0, 1.0, smoothstep(0.82, 1.0, max(e.x, e.y))); }
  vec2 cw = vWorld.xz * 0.0045 + vec2(uTime * 0.006, uTime * 0.0025);   // broken overcast: slow cloud patches dim the sun (never a clear blue day)
  float cl = smoothstep(0.16, 0.46, psxNoise2(cw) * 0.7 + psxNoise2(cw * 2.7 + 3.1) * 0.3); float sunK = mix(1.0 - uCloud, 1.0, cl) * sh;   // m24 sun v2: sun breaks through most of the time; drifting cloud shadows
  vec3 amb = L - vSunL; vec3 lit = amb * mix(uShadowTint * 0.70, vec3(1.05, 1.0, 0.93), sunK) + vSunL * sunK; return lit / (1.0 + max(lit - 1.15, 0.0) * 0.9);   // soft knee: sun-facing brick no longer blows out   // shade = cooler + darker ambient even on flat ground (low sun barely lights it)
}

#ifdef USE_CELL
varying float vCell;
#endif
float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float vnoise(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.0-2.0*f);
  return mix(mix(hash(i),hash(i+vec2(1,0)),f.x), mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x), f.y); }
void main(){
  vec2 uv = vUvw.xy / vUvw.z;
  #ifdef USE_CELL
    float c = floor(vCell + 0.5); vec2 cc = vec2(mod(c, uAtlas.x), floor(c / uAtlas.x));
    vec2 f = clamp(fract(uv), 0.02, 0.98);
    uv = vec2((cc.x + f.x) / uAtlas.x, 1.0 - (cc.y + 1.0 - f.y) / uAtlas.y);
  #endif
  #ifdef USE_CELL
    vec2 ruv = vUvw.xy / vUvw.z;
    vec4 t = textureGrad(map, uv, dFdx(ruv) / uAtlas, dFdy(ruv) / uAtlas);   // no mip seams at atlas cell edges
  #else
    vec4 t = texture2D(map, uv);
  #endif
  if (t.a < uAlphaTest) discard;
  if (uDepthPass > 0.5) { gl_FragColor = vec4(1.0); return; }
  #ifdef FOLIAGE
    if (vCamD < 3.2) discard;        // don't let branch cards fill the screen when the camera is in a tree
  #endif
  vec3 col = t.rgb * tint; float glassM = 0.0;
  #ifdef FROST
    // window glass in the facade atlas (dark, bluish pixels): frosted white haze, heavier toward the pane corners
    float gl = step(t.r + 0.03, t.b) * step(max(t.r, max(t.g, t.b)), 0.55);
    vec2 fq = abs(fract(uv * 16.0) - 0.5) * 2.0; float edgeF = smoothstep(0.35, 1.0, max(fq.x, fq.y));
    col = mix(col, vec3(0.80, 0.84, 0.88), gl * (0.38 + 0.3 * edgeF)); glassM = gl;
  #endif
  #if defined(USE_COLOR) || defined(USE_INSTANCING_COLOR)
    #ifdef SKINSAFE
      // character: the cloth texture must not mottle skin. Skin-tone vertex colours (r > g > b, warm) get a flat, softly shaded tone.
      vec3 vc = vColor.rgb; float warm = step(vc.b + 0.04, vc.g) * step(vc.g + 0.02, vc.r) * smoothstep(0.25, 0.45, vc.r) * (1.0 - smoothstep(0.35, 0.6, vc.r - vc.b));
      col = mix(col, vec3(0.86) * tint, warm);
    #endif
    col *= vColor.rgb;
  #endif
  #ifdef GRIME
  if (uEnvK > 0.001) {   // m62 grime: height above the footprint's lowest ground = v * metres-per-v (v is linear in height on these walls)
    vec2 r0 = vUvw.xy / vUvw.z; float gy = length(vec2(dFdx(vWorld.y), dFdy(vWorld.y))), gv = length(vec2(dFdx(r0.y), dFdy(r0.y)));
    float hgt = r0.y * clamp(gy / max(gv, 1e-5), 2.0, 16.0); float sx = vWorld.x + vWorld.z;
    float gr = smoothstep(1.2 + 0.8 * psxNoise2(vec2(sx * 1.3, 0.5)), 0.0, hgt) * uEnvK;
    float rs = smoothstep(0.62, 0.9, psxNoise2(vec2(sx * 2.7, hgt * 0.12))) * smoothstep(0.0, 2.0, hgt) * uEnvK;   // faint rain streaks
    col *= (1.0 - 0.38 * gr - 0.08 * rs) * mix(vec3(1.0), vec3(0.94, 0.95, 0.90), gr); }
  #endif
  vec3 Ls = sunLight(vLight); col *= Ls;
  #ifdef ENVMAP
  if (uEnvK > 0.001) {
  #ifdef FROST
    if (glassM > 0.0) { vec3 Nf = normalize(cross(dFdx(vWorld), dFdy(vWorld))); vec3 I = normalize(vWorld - cameraPosition); if (dot(Nf, I) > 0.0) Nf = -Nf;   // m62 storefront glass
      float fr = pow(1.0 - clamp(dot(-I, Nf), 0.0, 1.0), 2.0); col = mix(col, psxEnv(reflect(I, Nf)) * 0.92, glassM * uEnvK * uEnvAmt * (0.22 + 0.6 * fr)); }
  #else
    col = mix(col, psxEnv(normalize(vEnvR)), clamp(uEnvK * uEnvAmt * (0.10 + 0.75 * vFres), 0.0, 0.8));   // m62 car paint
  #endif
  }
  #endif
  #ifdef WET
  if (uEnvK > 0.001) {   // m62 wet asphalt: damp everywhere, noise puddles mirror the env map; night lamp glints from the 8 nearest point lights
    vec2 wq = vWorld.xz; float pn = psxNoise2(wq * 0.26) * 0.6 + psxNoise2(wq * 0.9 + 7.3) * 0.4;
    float pud = smoothstep(0.64, 0.70, pn) * smoothstep(70.0, 25.0, vCamD);
    vec3 I = normalize(vWorld - cameraPosition);
    vec2 rip = (vec2(psxNoise2(wq * 2.1 + uTime * 0.6), psxNoise2(wq * 2.1 - uTime * 0.5 + 3.7)) - 0.5) * 0.08 * pud;
    vec3 R = reflect(I, normalize(vec3(rip.x, 1.0, rip.y))); float fr = 0.05 + 0.95 * pow(1.0 - clamp(-I.y, 0.0, 1.0), 5.0);
    vec3 refl = psxEnv(R) * 0.72;
    vec3 gl3 = vec3(0.0); float nt = clamp(uEnvGlow.r / 0.9, 0.0, 1.0);
    if (uEnvGlow.r > 0.01) for (int i = 0; i < 8; i++) { vec3 Ld = uPL[i].xyz - vWorld; float dl = length(Ld) + 1e-3; gl3 += uPLc[i] * pow(max(dot(R, Ld / dl), 0.0), 14.0) * clamp(1.0 - dl / (uPL[i].w * 4.0), 0.0, 1.0) * 3.0; }
    float halo = smoothstep(0.55, 0.64, pn) * smoothstep(70.0, 25.0, vCamD);   // damp ring round each puddle
    col *= 1.0 - (0.05 + 0.30 * pud + 0.10 * halo) * uEnvK * (1.0 - 0.75 * clamp(uEnvGlow.r / 0.9, 0.0, 1.0));   // night: no black holes
    col = mix(col, refl, clamp(uEnvK * (0.08 + 0.6 * pud) * fr * (1.0 - 0.6 * nt), 0.0, 0.5)) + gl3 * uEnvK * (0.15 + 0.85 * pud) * (0.3 + 0.7 * fr); }
  #endif
  #ifdef SNOW
    // very light dusting only on up-facing surfaces (roofs), patchy
    float sn = smoothstep(0.75, 0.95, vUpN) * smoothstep(0.62, 0.8, vnoise(vWorld.xz * 0.35) * 0.7 + vnoise(vWorld.xz * 1.7) * 0.3) * uSnow;
    col = mix(col, vec3(0.86, 0.88, 0.92) * Ls * 1.1, sn);
  #endif
  col = mix(col, uFogCol, vFog);
  #ifdef BLEND
    gl_FragColor = vec4(col, t.a);   // see-through mesh (chain-link): wires up close, a faint veil at distance
  #else
  gl_FragColor = vec4(col, 1.0);
  #endif
}`;

export function psxMaterial(opts = {}) {
  const defines = {};
  if (opts.cell) defines.USE_CELL = '';
  if (opts.snow) defines.SNOW = '';
  if (opts.foliage) defines.FOLIAGE = '';
  if (opts.wave) defines.WAVE = '';
  if (opts.skinSafe) defines.SKINSAFE = '';
  if (opts.persp) defines.PERSP = '';
  if (opts.frost) defines.FROST = '';
  if (opts.blend) defines.BLEND = '';
  if (opts.fogK != null) defines.FOGK = '';
  if (opts.upFlat) defines.UPFLAT = '';
  if (opts.env) defines.ENVMAP = '';   // m62: env reflection (car paint; with frost: storefront glass)
  if (opts.wet) defines.WET = '';      // m62: wet asphalt + puddles
  if (opts.grime) defines.GRIME = '';  // m62: grime band at wall bases   // m51: shore patches only — light as if the normal is up
  const m = new THREE.ShaderMaterial({
    defines,
    uniforms: {
      ...PSX.uniforms,
      map: { value: opts.map || whiteTex() },
      tint: { value: new THREE.Color(opts.tint ?? 0xffffff) },
      uAlphaTest: { value: opts.alphaTest ?? 0.0 },
      uSnow: { value: (opts.snow ?? 0) * 0.45 },   // autumn: snow only clings in scraps
      uUvScale: { value: new THREE.Vector2(1, 1) },
      uAtlas: { value: new THREE.Vector2(opts.atlas?.[0] ?? 4, opts.atlas?.[1] ?? 4) },
      uWave: { value: opts.wave ? 1 : 0 },
      ...(opts.fogK != null ? { uFogK: { value: opts.fogK } } : {}),
      ...(opts.env ? { uEnvAmt: { value: +opts.env } } : {}),
    },
    vertexShader: VERT_HEAD + VERT_MAIN,
    fragmentShader: FRAG,
    vertexColors: !!opts.vertexColors,
    side: opts.side ?? THREE.FrontSide,
    transparent: !!opts.blend,
    depthWrite: !opts.blend,
  });
  return m;
}
let _white;
export function whiteTex() {
  if (!_white) { _white = new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1); _white.needsUpdate = true; }
  return _white;
}
const loader = new THREE.TextureLoader();
export function tex(url, repeat = true) {
  const t = loader.load(url);
  t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = PSX.anisotropy || 8;
  t.wrapS = t.wrapT = repeat ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping;
  t.colorSpace = THREE.NoColorSpace;
  return t;
}

// Foliage cards: coverage-preserving alpha mip chain (no sparkle/speckle at distance), colour bleed into transparent texels
// (no dark/orange fringes) and muted stray leaf pixels (late November: a few dull leaves, not orange confetti).
export function foliageTex(url, thr = 0.35) {
  const t = new THREE.Texture(); t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping; t.colorSpace = THREE.NoColorSpace;
  t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = false;
  const img = new Image(); img.crossOrigin = 'anonymous';
  img.onload = () => {
    let w = img.width, h = img.height, c = document.createElement('canvas'); c.width = w; c.height = h; let g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(img, 0, 0);
    let d = g.getImageData(0, 0, w, h), a = d.data;
    for (let i = 0; i < a.length; i += 4) { const r = a[i], gg = a[i + 1], b = a[i + 2]; if (r > gg * 1.25 && r > b * 1.5) { const m = (r + gg + b) / 3; a[i] = m * 0.95 + 8; a[i + 1] = m * 0.85 + 6; a[i + 2] = m * 0.72; } }
    // bleed colour into transparent texels (3 passes)
    for (let pass = 0; pass < 3; pass++) { const src = new Uint8ClampedArray(a); for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) { const i = (y * w + x) * 4; if (src[i + 3] > 8) continue; let R = 0, G = 0, B = 0, n = 0;
      for (const o of [-4, 4, -w * 4, w * 4]) if (src[i + o + 3] > 8) { R += src[i + o]; G += src[i + o + 1]; B += src[i + o + 2]; n++; } if (n) { a[i] = R / n; a[i + 1] = G / n; a[i + 2] = B / n; a[i + 3] = 1; } } }
    const cover = (A) => { let k = 0; for (let i = 3; i < A.length; i += 4) if (A[i] >= thr * 255) k++; return k / (A.length / 4); };
    g.putImageData(d, 0, 0); const c0 = cover(a), mips = [d];
    let prev = c;
    while (w > 1 || h > 1) {
      w = Math.max(1, w >> 1); h = Math.max(1, h >> 1); const n = document.createElement('canvas'); n.width = w; n.height = h; const ng = n.getContext('2d', { willReadFrequently: true });
      ng.imageSmoothingQuality = 'high'; ng.drawImage(prev, 0, 0, w, h); const nd = ng.getImageData(0, 0, w, h), na = nd.data;
      // binary-search an alpha scale so the alpha-tested coverage matches level 0
      let lo = 0.5, hi = 8; for (let it = 0; it < 10; it++) { const s = (lo + hi) / 2; let k = 0; for (let i = 3; i < na.length; i += 4) if (Math.min(255, na[i] * s) >= thr * 255) k++; if (k / (na.length / 4) < c0) lo = s; else hi = s; }
      const sc = (lo + hi) / 2; for (let i = 3; i < na.length; i += 4) na[i] = Math.min(255, na[i] * sc);
      mips.push(nd); prev = n;
    }
    t.image = mips[0]; t.mipmaps = mips; t.needsUpdate = true;
  };
  img.src = window.__BUILD && !/^(blob:|data:)/.test(url) && !/[?&]v=/.test(url) ? url + (url.includes('?') ? '&' : '?') + 'v=' + window.__BUILD : url; return t;   // deploy build stamp: never a stale cached texture
}

// Terrain: landcover-driven ground (dormant grass, leaf litter, sparse snow), affine + snapped
export function terrainMaterial(T, meta) {
  const r = meta.region;
  return new THREE.ShaderMaterial({
    uniforms: {
      ...PSX.uniforms,
      gm: { value: T.groundmap }, tGrass: { value: T.grass }, tLeaves: { value: T.leaves }, tSnow: { value: T.snow },
      tDirt: { value: T.dirt }, tConc: { value: T.concrete }, tAsph: { value: T.asphalt_old }, tRock: { value: T.rock },
      uRegion: { value: new THREE.Vector4(r[0], r[1], r[2] - r[0], r[3] - r[1]) }, uSnowAmt: { value: 0.16 },
      uFarm: { value: null }, uFarmR: { value: new THREE.Vector4(0, 0, 1, 1) }, uFarmOn: { value: 0 },   // late autumn: frost + the odd snow scrap, no dusting
    },
    defines: { PERSP: '' },
    vertexShader: VERT_HEAD + VERT_MAIN.replace('vec2 tuv = uv * uUvScale;', 'vec2 tuv = vec2(position.x, -position.z) / 6.0;'),
    fragmentShader: /* glsl */`
      uniform sampler2D gm, tGrass, tLeaves, tSnow, tDirt, tConc, tAsph, tRock; uniform vec4 uRegion; uniform vec3 uFogCol; uniform float uSnowAmt; uniform sampler2D uFarm; uniform vec4 uFarmR; uniform float uFarmOn;
      varying vec3 vUvw; varying vec3 vLight; varying float vFog; varying vec3 vWorld; varying float vUpN;
      uniform float uTime;
      uniform sampler2D uShadowMap; uniform float uShadowOn; uniform vec2 uShadowTexel; uniform vec3 uShadowTint; uniform float uDepthPass; uniform float uCloud;
      varying vec3 vSunL; varying vec4 vShadowC;
      float psxHash2(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float psxNoise2(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.0-2.0*f); return mix(mix(psxHash2(i),psxHash2(i+vec2(1,0)),f.x), mix(psxHash2(i+vec2(0,1)),psxHash2(i+vec2(1,1)),f.x), f.y); }
      vec3 sunLight(vec3 L){
        if (uShadowOn < 0.5) return L;
        float sh = 1.0; vec3 s = vShadowC.xyz / vShadowC.w;
        if (s.x > 0.0 && s.x < 1.0 && s.y > 0.0 && s.y < 1.0 && s.z < 1.0) { float acc = 0.0;
          for (int i = -1; i <= 1; i++) for (int j = -1; j <= 1; j++) acc += step(s.z - 0.0009, texture2D(uShadowMap, s.xy + vec2(float(i), float(j)) * uShadowTexel * 1.25).r);
          vec2 e = abs(s.xy - 0.5) * 2.0; sh = mix(acc / 9.0, 1.0, smoothstep(0.82, 1.0, max(e.x, e.y))); }
        vec2 cw = vWorld.xz * 0.0045 + vec2(uTime * 0.006, uTime * 0.0025);   // broken overcast: slow cloud patches dim the sun (never a clear blue day)
        float cl = smoothstep(0.16, 0.46, psxNoise2(cw) * 0.7 + psxNoise2(cw * 2.7 + 3.1) * 0.3); float sunK = mix(1.0 - uCloud, 1.0, cl) * sh;   // m24 sun v2: sun breaks through most of the time; drifting cloud shadows
        vec3 amb = L - vSunL; vec3 lit = amb * mix(uShadowTint * 0.70, vec3(1.05, 1.0, 0.93), sunK) + vSunL * sunK; return lit / (1.0 + max(lit - 1.15, 0.0) * 0.9);   // soft knee: sun-facing brick no longer blows out   // shade = cooler + darker ambient even on flat ground (low sun barely lights it)
      }
      
      float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float vnoise(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.0-2.0*f);
        return mix(mix(hash(i),hash(i+vec2(1,0)),f.x), mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x), f.y); }
      // M8b farmland (farm_e.png): stubble rows, swaths, fall tillage, research plots, yards, gravel roads, hay. Rows fade out as they minify.
      vec3 farmCol(int fc, float fh, vec2 w, vec2 uv, vec3 lawn){
        bool ns = (fc == 2 || fc == 4 || fc == 6 || fc == 8 || fc == 12);
        float q = ns ? w.x : w.y, al = ns ? w.y : w.x;
        float aa = clamp(1.3 - fwidth(q) * 4.0, 0.0, 1.0) * 0.55;
        float row = mix(0.5, 0.5 + 0.5 * sin(q * 6.2832 / 0.9), aa);
        float sw = abs(fract(q / 9.1 + fh * 3.0) - 0.5);
        float n1 = vnoise(w * 0.04 + fh * 17.0), n2 = vnoise(w * 0.7), n3 = vnoise(vec2(al * 0.08, q * 1.5));
        vec3 dirt = texture2D(tDirt, uv).rgb;
        vec3 c = lawn;
        if (fc <= 2) { c = vec3(0.76, 0.66, 0.45) * (0.88 + 0.22 * n1) * (0.94 + 0.1 * row) * (0.9 + 0.14 * n2);
          c = mix(c, vec3(0.88, 0.80, 0.60), smoothstep(0.07, 0.0, sw) * 0.4 * (0.6 + 0.4 * n3));
          c = mix(c, dirt * vec3(0.62, 0.56, 0.5), 0.15 + 0.15 * (1.0 - row) * aa); }
        else if (fc <= 4) { c = vec3(0.52, 0.47, 0.38) * (0.88 + 0.22 * n1) * (0.92 + 0.14 * row) * (0.88 + 0.16 * n2);
          c = mix(c, vec3(0.66, 0.62, 0.52), smoothstep(0.1, 0.0, sw) * 0.5 * (0.5 + 0.5 * n3));
          c = mix(c, dirt * vec3(0.4, 0.36, 0.33), 0.25 * (1.0 - row) * aa); }
        else if (fc <= 6) { float fr = mix(0.5, 0.5 + 0.5 * sin(q * 6.2832 / 1.6 + n2 * 1.5), aa);
          c = dirt * vec3(0.46, 0.40, 0.36) * (0.8 + 0.3 * fr) * (0.88 + 0.2 * n1) * (0.85 + 0.25 * n2);
          c = mix(c, vec3(0.62, 0.64, 0.66), smoothstep(0.75, 1.0, fr) * smoothstep(0.5, 0.8, vnoise(w * 0.3)) * 0.35); }
        else if (fc <= 8) { vec2 pc = vec2(floor(al / 32.0), floor(q / 9.0)); float alley = max(step(fract(al / 32.0), 0.1), step(fract(q / 9.0), 0.17)); float k = hash(pc + fh * 31.0);
          vec3 p0 = vec3(0.76, 0.66, 0.45) * (0.9 + 0.16 * row), p1 = dirt * vec3(0.46, 0.40, 0.36) * (0.8 + 0.3 * row), p2 = vec3(0.42, 0.48, 0.30) * (0.85 + 0.2 * n2), p3 = vec3(0.6, 0.55, 0.42) * (0.88 + 0.2 * row);
          c = k < 0.3 ? p0 : k < 0.55 ? p1 : k < 0.75 ? p2 : p3; c *= 0.92 + 0.12 * n2; c = mix(c, lawn * 0.95, alley); }
        else if (fc == 9) { c = mix(texture2D(tConc, uv * 0.7).rgb * vec3(0.72, 0.68, 0.62), dirt * 0.8, 0.35 + 0.3 * n1) * (0.85 + 0.25 * n2); }
        else if (fc == 10) { float ga = fh > 0.5 ? w.y : w.x, gc = fh > 0.5 ? w.x : w.y; float st = vnoise(vec2(ga * 0.06, gc * 1.1));
          c = texture2D(tConc, uv * 0.6).rgb * vec3(0.80, 0.76, 0.68) * (0.82 + 0.3 * st) * (0.9 + 0.15 * n2); c = mix(c, dirt * 0.75, 0.2); }
        else if (fc <= 12) { c = lawn * vec3(1.02, 0.98, 0.84) * (0.92 + 0.12 * row); c = mix(c, vec3(0.70, 0.64, 0.44), smoothstep(0.06, 0.0, abs(fract(q / 6.5 + fh) - 0.5)) * 0.5 * aa); }
        else { c = mix(lawn * 0.75, texture2D(tLeaves, uv).rgb * 0.8, 0.5); }
        return c;
      }
      void main(){
        vec2 uv = vUvw.xy / vUvw.z;
        vec2 wxy = vec2(vWorld.x, -vWorld.z);
        vec2 g = (wxy - uRegion.xy) / uRegion.zw;
        ivec2 gs = textureSize(gm, 0);
        int cls = int(texelFetch(gm, ivec2(clamp(g, 0.0, 0.9999) * vec2(gs)), 0).r * 255.0 + 0.5);
        vec4 m = texture2D(gm, g);
        vec3 base = texture2D(tGrass, uv).rgb;
        // dormant November lawn (2007-09 Street View): two-scale texture so the 6 m repeat disappears, straw/olive mottling, worn darker
        // patches, and a light snow dusting that lies in the low spots
        if (cls <= 2 || cls == 4 || cls == 15) {
          vec3 g2 = texture2D(tGrass, uv * 0.31 + 0.17).rgb;
          float n1 = vnoise(wxy * 0.18), n2 = vnoise(wxy * 0.9), n3 = vnoise(wxy * 3.7);
          base = mix(base, g2, 0.45);
          base *= mix(vec3(1.02, 1.0, 0.9), vec3(0.8, 0.84, 0.72), n1);   // M12d: less yellow     // straw <-> olive
          base *= 0.86 + 0.22 * n2 + 0.1 * (n3 - 0.5);
          base *= vec3(1.02, 1.0, 0.9);                                          // dry tan, late-fall
          base = mix(vec3(dot(base, vec3(0.3, 0.59, 0.11))), base, 0.62) * vec3(1.15, 1.10, 1.18);   /* m24 t416u: late-autumn straw-green (2009 refs warm ground ~ rgb 136,128,106), was olive-grey */   // M12d: medians/lawns read dull olive-grey like the 2009 refs, not straw yellow
          // brown + yellow leaf litter: drifts against edges/low spots plus scattered single leaves
          float drift = smoothstep(0.66, 0.9, vnoise(wxy * 0.32 + 3.1)), scat = step(0.93, hash(floor(wxy * 5.0))) * 0.7;   // M12: much less litter on open lawns (Nov: raked/blown, brown not orange)
          vec3 lf = texture2D(tLeaves, uv * 1.7).rgb * mix(vec3(0.95, 0.80, 0.55), vec3(0.62, 0.48, 0.34), vnoise(wxy * 2.3));
          base = mix(base, lf, clamp(drift * 0.55 + scat * smoothstep(0.3, 0.7, n2), 0.0, 0.6));
          // morning frost in shaded hollows (thin, cool, not white)
          float frost = smoothstep(0.66, 0.86, vnoise(wxy * 0.45 + 7.0)) * smoothstep(0.35, 0.6, n3) * 0.28;
          base = mix(base, vec3(0.78, 0.82, 0.86), frost);
        }
        // m56: class 15 = EXE airport landside grass (painted at runtime by airport.js paintAirportLc). Blend t lives in m.b (0..0.5, below
        // the snow threshold) so it fades softly into the city lawn. Same straw/olive palette and noise scales as the airside turf mesh.
        if (cls == 15) { float tq = clamp(m.b * 2.0, 0.0, 1.0);
          float tn = vnoise(wxy / 260.0) * 0.7 + vnoise(wxy / 90.0 + vec2(5.3, 1.7)) * 0.3;
          float tsw = smoothstep(0.42, 0.66, tn), tgr = 1.0 - smoothstep(0.28, 0.46, tn);
          vec3 tc = vec3(0.41, 0.39, 0.24) * vec3(1.0 + 0.10 * tsw - 0.06 * tgr, 1.0 + 0.04 * tsw + 0.03 * tgr, 0.97 - 0.08 * tsw - 0.02 * tgr);
          vec3 gt = texture2D(tGrass, uv).rgb; tc *= mix(1.0, dot(gt, vec3(0.3, 0.59, 0.11)) * 2.1, 0.35) * (0.92 + 0.14 * vnoise(wxy * 0.9) + 0.06 * (vnoise(wxy * 3.7) - 0.5));
          base = mix(base, tc, tq); }
        if (cls == 3 || cls == 5 || cls == 12) base = texture2D(tDirt, uv).rgb;
        else if (cls == 6) base = texture2D(tAsph, uv).rgb;
        else if (cls == 7 || cls == 11) { base = texture2D(tConc, uv).rgb * (0.74 + 0.16 * vnoise(wxy * 0.07) - 0.1 * smoothstep(0.6, 0.85, vnoise(wxy * 0.5 + 2.0)));   // M6c: lots read snow-white → weathered, oil-stained
          if (cls == 11) base = mix(base, texture2D(tAsph, uv).rgb * 0.95, 0.55); }
        else if (cls == 8) base = mix(texture2D(tDirt, uv).rgb, texture2D(tLeaves, uv).rgb, 0.6);
        else if (cls == 13) base = texture2D(tDirt, uv).rgb * 0.9;
        else if (cls == 14) {   // river-bed class showing above the water/ice. M10b: riprap ONLY at the real weir (OSM way 23454688, 'The Weir' / Meewasin Riverworks Weir,
          // (1159,2899)-(1456,2823)): full rock within 18 m of the crest line, gone by 40 m; everywhere else it is a low-water mud/silt bar, not stone
          vec2 wa = vec2(1159.0, 2899.0), wb = vec2(1456.0, 2823.0), pa = wxy - wa, ba = wb - wa; float wd = length(pa - ba * clamp(dot(pa, ba) / dot(ba, ba), 0.0, 1.0));
          vec3 rr = mix(texture2D(tRock, uv * 2.7).rgb * 0.62, texture2D(tDirt, uv).rgb * 0.8, 0.35 * vnoise(wxy * 0.3));
          vec3 mud = mix(texture2D(tDirt, uv).rgb * vec3(0.66, 0.62, 0.56), texture2D(tDirt, uv * 0.37 + 0.2).rgb * vec3(0.5, 0.48, 0.44), 0.45 * vnoise(wxy * 0.21));
          base = mix(rr, mud, smoothstep(18.0, 40.0, wd)); }   // M10b: riprap at stone scale (read as flagstone paving at 1x), dirt in the gaps
        else if (cls == 10) base = texture2D(tDirt, uv).rgb * 1.3;
        if (cls == 12) base = farmCol(1, 0.37, wxy, uv, base);   // m20: class 12 (OSM farmland/construction, e.g. U of S plots off Preston) read as flat grey dirt = 'asphalt plain'; 2009 refs = tan stubble field. farm_e still overrides below where it has data
        if (uFarmOn > 0.5) { vec2 fg = (wxy - uFarmR.xy) / uFarmR.zw;
          if (fg.x > 0.0 && fg.y > 0.0 && fg.x < 1.0 && fg.y < 1.0 && cls != 3 && cls != 8 && cls != 9 && cls != 10 && cls != 11 && cls != 14) {
            ivec2 fs = textureSize(uFarm, 0); vec4 fm = texelFetch(uFarm, ivec2(fg * vec2(fs)), 0); int fc = int(fm.r * 255.0 + 0.5);
            if (fc > 0) base = farmCol(fc, fm.g, wxy, uv, base); } }
        // steep banks: exposed soil
        // steep banks / bluffs: side-projected (world x+y, height) so faces never smear into stripes; soil grading into banded rock
        if (vUpN < 0.82 && cls != 6 && cls != 7) { vec2 sp = vec2(wxy.x + wxy.y, vWorld.y); vec3 soil = texture2D(tDirt, sp / 5.0).rgb * (0.85 + 0.25 * vnoise(sp * 0.35));
          vec3 rk = texture2D(tConc, vec2(wxy.x - wxy.y, vWorld.y) / 7.0).rgb * vec3(0.62, 0.6, 0.57) * (0.8 + 0.08 * sin(vWorld.y * 1.3 + 3.0 * vnoise(sp * 0.03)) + 0.3 * vnoise(sp * 0.6));
          base = mix(base, mix(soil, rk, smoothstep(0.66, 0.42, vUpN)), smoothstep(0.82, 0.6, vUpN)); }
        float lv = m.g * (0.7 + 0.6 * vnoise(wxy * 0.6));
        base = mix(base, texture2D(tLeaves, uv).rgb * vec3(0.82, 0.70, 0.55), clamp(lv * 0.55, 0.0, 0.35));   // M12: leaf cover (under trees) browner and thinner
        // sparse dusting: only strongest patches, broken up at fine scale
        float sn = smoothstep(0.55, 0.95, m.b) * smoothstep(0.55, 0.75, vnoise(wxy * 1.3)) * uSnowAmt;
        base = mix(base, texture2D(tSnow, uv).rgb, sn);
        vec3 col = base * sunLight(vLight);
        col = mix(col, uFogCol, vFog);
        gl_FragColor = vec4(col, 1.0);
      }`,
  });
}

// River: mostly frozen ice sheet (snowy grey-white, pressure ridges) with open leads from rivermask
export function riverMaterial(T, meta) {
  const r = meta.region;
  return new THREE.ShaderMaterial({
    uniforms: { ...PSX.uniforms, mask: { value: T.rivermask }, tIce: { value: T.ice }, tWater: { value: T.water }, tSnow: { value: T.snow },
      uRegion: { value: new THREE.Vector4(r[0], r[1], r[2] - r[0], r[3] - r[1]) }, uSeaM: { value: meta.seaMask?.tex || null }, uSeaR: { value: new THREE.Vector4(...(meta.seaMask?.region || [0, 0, 1, 1])) }, uSeaOn: { value: meta.seaMask ? 1 : 0 },
      uLead: { value: meta.leadMask?.tex || null }, uLeadR: { value: new THREE.Vector4(...(meta.leadMask?.region || [0, 0, 1, 1])) }, uLeadOn: { value: meta.leadMask ? 1 : 0 } },
    defines: { PERSP: '' },
    vertexShader: VERT_HEAD + VERT_MAIN.replace('vec2 tuv = uv * uUvScale;', 'vec2 tuv = vec2(position.x, -position.z) / 8.0;'),
    fragmentShader: /* glsl */`
      ${ENV_GLSL}
      uniform sampler2D mask, tIce, tWater, tSnow; uniform vec4 uRegion; uniform vec3 uFogCol; uniform float uTime; uniform sampler2D uSeaM; uniform vec4 uSeaR; uniform float uSeaOn; uniform sampler2D uLead; uniform vec4 uLeadR; uniform float uLeadOn; uniform vec4 uOpenA; uniform vec4 uOpenB;
      varying vec3 vUvw; varying vec3 vLight; varying float vFog; varying vec3 vWorld; varying float vUpN;
      float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float vnoise(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.0-2.0*f);
        return mix(mix(hash(i),hash(i+vec2(1,0)),f.x), mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x), f.y); }
      void main(){
        vec2 uv = vUvw.xy / vUvw.z;
        vec2 wxy = vec2(vWorld.x, -vWorld.z);
        float open = texture2D(mask, (wxy - uRegion.xy) / uRegion.zw).r;
        open = max(open, smoothstep(-1640.0, -1700.0, wxy.y));   // M4: the sea south of the island is open water (shore ice is meshed)
        if (uSeaOn > 0.5) { vec2 rg = (wxy - uRegion.xy) / uRegion.zw; if (rg.x > 1.0 || rg.y > 1.0) open = 0.0; open = max(open, smoothstep(0.35, 0.75, texture2D(uSeaM, (wxy - uSeaR.xy) / uSeaR.zw).r)); }   // M5b: the sea round the east side (coast mask); the river beyond the old mask is ice
        // M8a late-November river: shore-fast ice shelves (ragged 12-40 m) along each bank, open dark channel mid-stream with drifting frazil pans
        float panI = 0.0;
        if (uLeadOn > 0.5) { vec2 lg = (wxy - uLeadR.xy) / uLeadR.zw;
          if (lg.x > 0.0 && lg.y > 0.0 && lg.x < 1.0 && lg.y < 1.0) { float dist = texture2D(uLead, lg).r * 127.5;
            float shelf = 15.0 + 24.0 * vnoise(wxy * 0.011) + 7.0 * vnoise(wxy * 0.07);
            float ch = smoothstep(shelf, shelf + 2.5, dist);
            vec2 dr = wxy * 0.05 + vec2(uTime * 0.010, uTime * 0.016);
            float pan = smoothstep(0.70, 0.74, vnoise(dr) * 0.75 + vnoise(dr * 4.3) * 0.25) * smoothstep(shelf + 6.0, shelf + 14.0, dist);
            panI = pan; open = max(open, ch * (1.0 - pan)); } }
        // m62b: open-water capsules (prison wreck → wash-up channel) — must agree with swim.openCap
        if (uOpenA.w > 0.5) { vec2 pa = uOpenA.xy, pb = uOpenB.xy; vec2 ba = pb - pa; float ht = clamp(dot(wxy - pa, ba) / max(dot(ba, ba), 1e-4), 0.0, 1.0);
          float dcap = length(wxy - pa - ba * ht); float rad = mix(uOpenA.z, uOpenB.z, ht); open = max(open, smoothstep(rad + 4.0, rad - 2.0, dcap)); }
        // grey river ice: texture + faint snow dusting, hairline cracks (no bright ridge bands)
        vec3 ice = mix(texture2D(tIce, uv).rgb * vec3(0.86, 0.9, 0.93), texture2D(tSnow, uv * 0.5).rgb * 0.92, 0.35 * smoothstep(0.45, 0.85, vnoise(wxy * 0.03)));
        float rr = abs(vnoise(wxy * 0.09) - 0.5);
        ice *= 1.0 - 0.10 * smoothstep(0.02, 0.0, rr);
        ice *= 0.9 + 0.1 * vnoise(wxy * 0.5);
        ice = mix(ice, ice * vec3(0.82, 0.86, 0.9), panI);
        vec3 water = mix(texture2D(tWater, uv + vec2(uTime * 0.02, uTime * 0.03)).rgb * vec3(0.55, 0.62, 0.66), vec3(0.30, 0.34, 0.37), 0.6) * (0.9 + 0.2 * vnoise(wxy * 0.3 + uTime * 0.2));
        // M6c open water: two scrolling noise swells → normal; fresnel toward the overcast sky (fog colour) at grazing angles,
        // dark troughs, sparse whitecaps on the open sea (wind from the north-west)
        { vec2 sw = vec2(vnoise(wxy * 0.045 + vec2(uTime * 0.05, uTime * 0.08)) - vnoise(wxy * 0.045 + vec2(3.1 + uTime * 0.05, 7.7 + uTime * 0.08)),
                         vnoise(wxy * 0.11 - vec2(uTime * 0.12, -uTime * 0.07)) - vnoise(wxy * 0.11 + vec2(5.3, 1.9) - vec2(uTime * 0.12, -uTime * 0.07)));
          vec3 N = normalize(vec3(sw.x * 0.55 + sw.y * 0.3, 1.0, sw.y * 0.45 - sw.x * 0.2)); vec3 Vd = normalize(cameraPosition - vWorld);
          float fres = pow(1.0 - max(dot(N, Vd), 0.0), 3.0);
          water *= 0.82 + 0.36 * (vnoise(wxy * 0.045 + vec2(uTime * 0.05, uTime * 0.08)));
          water = mix(water, mix(uFogCol * 0.95, psxEnv(reflect(-Vd, N)), uEnvK * 0.85), clamp(fres * 0.75, 0.0, 0.7));   // m62: env map instead of the flat fog colour
          float cap = smoothstep(0.86, 0.95, vnoise(wxy * 0.09 + vec2(uTime * 0.25, -uTime * 0.18))) * smoothstep(0.55, 0.8, vnoise(wxy * 0.6 + uTime * 0.9));
          water = mix(water, vec3(0.86, 0.88, 0.88), cap * 0.55 * uSeaOn); }
        float edge = smoothstep(0.35, 0.55, open);
        vec3 col = mix(ice, water, edge);
        col *= 1.0 - 0.18 * smoothstep(0.15, 0.4, open) * (1.0 - edge);   // wet, darker slush at lead edges (no bright rim)
        col *= vLight;
        col = mix(col, uFogCol, vFog);
        gl_FragColor = vec4(col, 1.0);
      }`,
  });
}
// m62: one static env cube shared by every PSX material (built once, ~25k texels of JS at load)
try { PSX.uniforms.uEnv.value = envCube(); } catch (e) { console.warn('envprobe', e); PSX.uniforms.uEnvK.value = 0; }
