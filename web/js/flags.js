// Flagpoles with cloth flags animated in the wind (vertex-shader wave, pinned at the hoist). Flags in this game: CANADA, the red MÉTIS
// flag (white infinity on red) and the US stars-and-stripes (lore: the US military is aiding Canada on this island / joint territory) for
// Lane Watch / military three-pole spots, and the Russian tricolour as the third pole on Broadway (Omerta turf: Russia-aligned, never said aloud).
// The Saskatchewan flag never appears (user).
import * as THREE from 'three';
import { V } from './world.js';
import { PSX, psxMaterial } from './psx.js';

let TEX = null;
function flagTex() {
  if (TEX) return TEX; const mk = (draw) => { const c = document.createElement('canvas'); c.width = 256; c.height = 128; draw(c.getContext('2d'), 256, 128); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; };
  const canada = mk((g, w, h) => { g.fillStyle = '#fff'; g.fillRect(0, 0, w, h); g.fillStyle = '#d52b1e'; g.fillRect(0, 0, w / 4, h); g.fillRect(w * 3 / 4, 0, w / 4, h);
    // 11-point maple leaf (stylised polygon) centred in the white square
    const L = [[0, -46], [6, -34], [14, -38], [11, -14], [24, -26], [27, -19], [40, -22], [35, -8], [42, -4], [20, 12], [23, 22], [3, 18], [3, 40], [-3, 40], [-3, 18], [-23, 22], [-20, 12], [-42, -4], [-35, -8], [-40, -22], [-27, -19], [-24, -26], [-11, -14], [-14, -38], [-6, -34]];
    g.beginPath(); L.forEach(([x, y], i) => { const X = w / 2 + x * 0.95, Y = h / 2 + 4 + y * 0.95; i ? g.lineTo(X, Y) : g.moveTo(X, Y); }); g.closePath(); g.fill(); });
  const metis = mk((g, w, h) => { g.fillStyle = '#c8102e'; g.fillRect(0, 0, w, h); g.strokeStyle = '#fff'; g.lineWidth = 15; g.beginPath();
    for (let i = 0; i <= 96; i++) { const t = i / 96 * Math.PI * 2, d = 1 + Math.sin(t) ** 2, x = w / 2 + 62 * Math.cos(t) / d, y = h / 2 + 62 * Math.sin(t) * Math.cos(t) / d; i ? g.lineTo(x, y) : g.moveTo(x, y); } g.stroke(); });
  const usa = mk((g, w, h) => { for (let i = 0; i < 13; i++) { g.fillStyle = i % 2 ? '#fff' : '#b22234'; g.fillRect(0, Math.floor(i * h / 13), w, Math.ceil(h / 13) + 1); }   // 13 stripes
    const cw = w * 0.4, ch = h * 7 / 13; g.fillStyle = '#3c3b6e'; g.fillRect(0, 0, cw, ch); g.fillStyle = '#fff';
    for (let r = 0; r < 9; r++) for (let c = 0; c < (r % 2 ? 5 : 6); c++) { const x = (r % 2 ? 2 : 1) * cw / 12 + c * cw / 6, y = (r + 1) * ch / 10; g.beginPath(); for (let k = 0; k < 10; k++) { const a = -Math.PI / 2 + k * Math.PI / 5, rr = k % 2 ? 1.5 : 3.6; k ? g.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr) : g.moveTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); } g.fill(); } });   // 50 stars, 6/5 rows
  const russia = mk((g, w, h) => { g.fillStyle = '#fff'; g.fillRect(0, 0, w, h / 3 + 1); g.fillStyle = '#0039a6'; g.fillRect(0, h / 3, w, h / 3 + 1); g.fillStyle = '#d52b1e'; g.fillRect(0, h * 2 / 3, w, h / 3 + 1); });   // white/blue/red
  return TEX = { canada, metis, usa, russia };
}
function flagMat(map, seed) {
  return new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: { map: { value: map }, uTime: PSX.uniforms.uTime, uSeed: { value: seed }, uFogCol: PSX.uniforms.uFogCol, uFog: PSX.uniforms.uFog },
    vertexShader: `uniform float uTime; uniform float uSeed; varying vec2 vUv; varying float vD; varying float vSh;
      void main(){ vUv = uv; vec3 p = position; float u = uv.x; float t = uTime * 3.1 + uSeed;
        float w = sin(u * 7.0 - t) * 0.09 + sin(u * 13.0 - t * 1.7 + uv.y * 2.0) * 0.035; p.z += w * u * 1.4; p.y -= u * u * 0.06 * (1.0 + 0.5 * sin(t * 0.5));
        vSh = 0.82 + 0.18 * cos(u * 7.0 - t); vec4 mv = modelViewMatrix * vec4(p, 1.0); vD = -mv.z; gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `uniform sampler2D map; uniform vec3 uFogCol; uniform vec2 uFog; varying vec2 vUv; varying float vD; varying float vSh;
      void main(){ vec3 c = texture2D(map, vUv).rgb * vSh; float f = smoothstep(uFog.x, uFog.y, vD); gl_FragColor = vec4(mix(c, uFogCol, f), 1.0); }` });
}
// poles: [{x, y, h, flag: 'canada'|'metis'|'usa'|'russia', yaw (wind direction, radians)}]
export function buildFlagpoles(ground, poles, col) {
  const g = new THREE.Group(), T = flagTex(), pm = psxMaterial({ tint: 0xd8dcde }), dark = psxMaterial({ tint: 0x2a2c2e });
  poles.forEach((p, i) => { const z = ground.at(p.x, p.y), h = p.h || 9;
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.075, h, 10), pm); pole.position.copy(V(p.x, p.y, z + h / 2)); g.add(pole);
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.2, 0.25, 10), dark); base.position.copy(V(p.x, p.y, z + 0.12)); g.add(base);
    const ball = new THREE.Mesh(new THREE.SphereGeometry(0.08, 8, 6), psxMaterial({ tint: 0xd8b040 })); ball.position.copy(V(p.x, p.y, z + h + 0.06)); g.add(ball);
    const fw = p.w || 1.8, fh = fw / 2, geo = new THREE.PlaneGeometry(fw, fh, 16, 4).translate(fw / 2, 0, 0);
    const fl = new THREE.Mesh(geo, flagMat(T[p.flag] || T.canada, i * 1.7)); fl.position.copy(V(p.x, p.y, z + h - fh / 2 - 0.15)); fl.rotation.y = p.yaw ?? 0.6; fl.frustumCulled = false; g.add(fl);
    // halyard
    const hl = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, h - 0.4, 3), dark); hl.position.copy(V(p.x + 0.06, p.y, z + h / 2)); g.add(hl);
    col?.addCircle(p.x, p.y, 0.09, { kind: 'pole' }); });
  return g;
}
