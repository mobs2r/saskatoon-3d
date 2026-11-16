// PSX-style materials: vertex snapping, affine texture mapping, per-vertex (Gouraud) lighting, vertex fog.
import * as THREE from 'three';
THREE.ColorManagement.enabled = false;   // PSX pipeline works in display space: hex colours are used as-is

export const PSX = {
  uniforms: {
    uSnap: { value: new THREE.Vector2(213, 120) },        // half internal resolution (snap grid)
    uSunDirV: { value: new THREE.Vector3(0, 1, 0) },       // view-space
    uUpV: { value: new THREE.Vector3(0, 1, 0) },           // view-space up
    uSunCol: { value: new THREE.Color(0.55, 0.53, 0.50) },
    uSky: { value: new THREE.Color(0.62, 0.65, 0.70) },
    uGround: { value: new THREE.Color(0.30, 0.28, 0.25) },
    uFogCol: { value: new THREE.Color(0.66, 0.69, 0.72) },
    uFog: { value: new THREE.Vector2(120, 900) },
    uTime: { value: 0 },
  },
};

const VERT_HEAD = /* glsl */`
#include <common>
#include <skinning_pars_vertex>
#include <color_pars_vertex>
uniform vec2 uSnap; uniform vec3 uSunDirV; uniform vec3 uUpV; uniform vec3 uSunCol; uniform vec3 uSky; uniform vec3 uGround; uniform vec2 uFog; uniform float uTime;
uniform vec2 uUvScale; uniform float uWave;
varying vec3 vUvw; varying vec3 vLight; varying float vFog; varying vec3 vWorld; varying float vUpN; varying float vCamD;
#ifdef USE_CELL
attribute float cell; varying float vCell;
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
  float hemi = dot(n, uUpV) * 0.5 + 0.5;
  vUpN = dot(n, uUpV);
  float sun = max(dot(n, uSunDirV), 0.0);
  #ifdef FOLIAGE
    sun = 0.6; hemi = 0.8;
  #endif
  vLight = mix(uGround, uSky, hemi) + uSunCol * sun;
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
  vFog = smoothstep(uFog.x, uFog.y, d);
  #ifdef USE_CELL
    vCell = cell;
  #endif
}`;
const FRAG = /* glsl */`
uniform sampler2D map; uniform vec3 tint; uniform float uAlphaTest; uniform vec3 uFogCol; uniform float uSnow; uniform float uTime;
uniform vec2 uAtlas; // cells per row/col
varying vec3 vUvw; varying vec3 vLight; varying float vFog; varying vec3 vWorld; varying float vUpN; varying float vCamD;
#include <color_pars_fragment>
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
  #ifdef FOLIAGE
    if (vCamD < 3.2) discard;        // don't let branch cards fill the screen when the camera is in a tree
  #endif
  vec3 col = t.rgb * tint;
  #ifdef FROST
    // window glass in the facade atlas (dark, bluish pixels): frosted white haze, heavier toward the pane corners
    float gl = step(t.r + 0.03, t.b) * step(max(t.r, max(t.g, t.b)), 0.55);
    vec2 fq = abs(fract(uv * 16.0) - 0.5) * 2.0; float edgeF = smoothstep(0.35, 1.0, max(fq.x, fq.y));
    col = mix(col, vec3(0.80, 0.84, 0.88), gl * (0.38 + 0.3 * edgeF));
  #endif
  #if defined(USE_COLOR) || defined(USE_INSTANCING_COLOR)
    col *= vColor.rgb;
  #endif
  col *= vLight;
  #ifdef SNOW
    // very light dusting only on up-facing surfaces (roofs), patchy
    float sn = smoothstep(0.75, 0.95, vUpN) * smoothstep(0.62, 0.8, vnoise(vWorld.xz * 0.35) * 0.7 + vnoise(vWorld.xz * 1.7) * 0.3) * uSnow;
    col = mix(col, vec3(0.86, 0.88, 0.92) * vLight * 1.1, sn);
  #endif
  col = mix(col, uFogCol, vFog);
  gl_FragColor = vec4(col, 1.0);
}`;

export function psxMaterial(opts = {}) {
  const defines = {};
  if (opts.cell) defines.USE_CELL = '';
  if (opts.snow) defines.SNOW = '';
  if (opts.foliage) defines.FOLIAGE = '';
  if (opts.wave) defines.WAVE = '';
  if (opts.persp) defines.PERSP = '';
  if (opts.frost) defines.FROST = '';
  const m = new THREE.ShaderMaterial({
    defines,
    uniforms: {
      ...PSX.uniforms,
      map: { value: opts.map || whiteTex() },
      tint: { value: new THREE.Color(opts.tint ?? 0xffffff) },
      uAlphaTest: { value: opts.alphaTest ?? 0.0 },
      uSnow: { value: opts.snow ?? 0 },
      uUvScale: { value: new THREE.Vector2(1, 1) },
      uAtlas: { value: new THREE.Vector2(opts.atlas?.[0] ?? 4, opts.atlas?.[1] ?? 4) },
      uWave: { value: opts.wave ? 1 : 0 },
    },
    vertexShader: VERT_HEAD + VERT_MAIN,
    fragmentShader: FRAG,
    vertexColors: !!opts.vertexColors,
    side: opts.side ?? THREE.FrontSide,
    transparent: false,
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

// Terrain: landcover-driven ground (dormant grass, leaf litter, sparse snow), affine + snapped
export function terrainMaterial(T, meta) {
  const r = meta.region;
  return new THREE.ShaderMaterial({
    uniforms: {
      ...PSX.uniforms,
      gm: { value: T.groundmap }, tGrass: { value: T.grass }, tLeaves: { value: T.leaves }, tSnow: { value: T.snow },
      tDirt: { value: T.dirt }, tConc: { value: T.concrete }, tAsph: { value: T.asphalt_old }, tRock: { value: T.rock },
      uRegion: { value: new THREE.Vector4(r[0], r[1], r[2] - r[0], r[3] - r[1]) }, uSnowAmt: { value: 0.28 },
    },
    defines: { PERSP: '' },
    vertexShader: VERT_HEAD + VERT_MAIN.replace('vec2 tuv = uv * uUvScale;', 'vec2 tuv = vec2(position.x, -position.z) / 6.0;'),
    fragmentShader: /* glsl */`
      uniform sampler2D gm, tGrass, tLeaves, tSnow, tDirt, tConc, tAsph, tRock; uniform vec4 uRegion; uniform vec3 uFogCol; uniform float uSnowAmt;
      varying vec3 vUvw; varying vec3 vLight; varying float vFog; varying vec3 vWorld; varying float vUpN;
      float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float vnoise(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.0-2.0*f);
        return mix(mix(hash(i),hash(i+vec2(1,0)),f.x), mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x), f.y); }
      void main(){
        vec2 uv = vUvw.xy / vUvw.z;
        vec2 wxy = vec2(vWorld.x, -vWorld.z);
        vec2 g = (wxy - uRegion.xy) / uRegion.zw;
        ivec2 gs = textureSize(gm, 0);
        int cls = int(texelFetch(gm, ivec2(clamp(g, 0.0, 0.9999) * vec2(gs)), 0).r * 255.0 + 0.5);
        vec4 m = texture2D(gm, g);
        vec3 base = texture2D(tGrass, uv).rgb;
        if (cls == 3 || cls == 5 || cls == 12) base = texture2D(tDirt, uv).rgb;
        else if (cls == 6) base = texture2D(tAsph, uv).rgb;
        else if (cls == 7 || cls == 11) base = texture2D(tConc, uv).rgb;
        else if (cls == 8) base = mix(texture2D(tDirt, uv).rgb, texture2D(tLeaves, uv).rgb, 0.6);
        else if (cls == 13) base = texture2D(tDirt, uv).rgb * 0.9;
        else if (cls == 14) base = texture2D(tRock, uv).rgb * 0.6;
        else if (cls == 10) base = texture2D(tDirt, uv).rgb * 1.3;
        // steep banks: exposed soil
        if (vUpN < 0.82 && cls != 6 && cls != 7) base = mix(base, texture2D(tDirt, uv).rgb, smoothstep(0.82, 0.6, vUpN));
        float lv = m.g * (0.7 + 0.6 * vnoise(wxy * 0.6));
        base = mix(base, texture2D(tLeaves, uv).rgb, clamp(lv * 1.2, 0.0, 0.85));
        // sparse dusting: only strongest patches, broken up at fine scale
        float sn = smoothstep(0.55, 0.95, m.b) * smoothstep(0.55, 0.75, vnoise(wxy * 1.3)) * uSnowAmt;
        base = mix(base, texture2D(tSnow, uv).rgb, sn);
        vec3 col = base * vLight;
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
      uRegion: { value: new THREE.Vector4(r[0], r[1], r[2] - r[0], r[3] - r[1]) } },
    defines: { PERSP: '' },
    vertexShader: VERT_HEAD + VERT_MAIN.replace('vec2 tuv = uv * uUvScale;', 'vec2 tuv = vec2(position.x, -position.z) / 8.0;'),
    fragmentShader: /* glsl */`
      uniform sampler2D mask, tIce, tWater, tSnow; uniform vec4 uRegion; uniform vec3 uFogCol; uniform float uTime;
      varying vec3 vUvw; varying vec3 vLight; varying float vFog; varying vec3 vWorld; varying float vUpN;
      float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float vnoise(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.0-2.0*f);
        return mix(mix(hash(i),hash(i+vec2(1,0)),f.x), mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x), f.y); }
      void main(){
        vec2 uv = vUvw.xy / vUvw.z;
        vec2 wxy = vec2(vWorld.x, -vWorld.z);
        float open = texture2D(mask, (wxy - uRegion.xy) / uRegion.zw).r;
        vec3 ice = mix(texture2D(tIce, uv).rgb, texture2D(tSnow, uv * 0.5).rgb, smoothstep(0.4, 0.8, vnoise(wxy * 0.05)));
        // pressure ridges: thin bright/dark bands following a warped noise field
        float rr = abs(fract(vnoise(wxy * 0.02) * 6.0 + vnoise(wxy * 0.15) * 0.4) - 0.5);
        ice *= 0.94 + 0.08 * smoothstep(0.06, 0.0, rr) - 0.12 * smoothstep(0.1, 0.04, rr) * step(0.03, rr);
        ice *= 0.85 + 0.15 * vnoise(wxy * 0.5);
        vec3 water = mix(texture2D(tWater, uv + vec2(uTime * 0.02, uTime * 0.03)).rgb * vec3(0.55, 0.62, 0.66), vec3(0.30, 0.34, 0.37), 0.6) * (0.9 + 0.2 * vnoise(wxy * 0.3 + uTime * 0.2));
        float edge = smoothstep(0.35, 0.55, open);
        vec3 col = mix(ice, water, edge);
        col *= 1.0 - 0.18 * smoothstep(0.15, 0.4, open) * (1.0 - edge);   // wet, darker slush at lead edges (no bright rim)
        col *= vLight;
        col = mix(col, uFogCol, vFog);
        gl_FragColor = vec4(col, 1.0);
      }`,
  });
}
