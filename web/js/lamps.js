// M12d night lamp pools (RE/SH harsh sodium light). data/east/lamps.json (tools/m12_lamps.py): a third of the East-bank street lamps,
// old box + streamed east tiles, still burn on scavenged generators; a few flicker. Two parts:
//  1) ground pools: per-pixel radial falloff on terrain-conforming 7x7 patches (one merged additive mesh, rebuilt for the ~260 lamps
//     within 280 m whenever the player moves 25 m), so the light reads on roads/curbs regardless of mesh vertex density;
//  2) the same lamps feed daynight's 8 nearest point lights, so cars/people/walls under them get lit too.
import * as THREE from 'three';
import { V } from './world.js';
export async function buildLamps({ scene, ground, player, DAY, col }) {
  // polish: cobra-head street lamps on side streets that had none (tools/m12_lamps2.py -> lamp_posts.json [x, y, armDeg])
  fetch('data/east/lamp_posts.json?v=' + (window.__BUILD || '')).then(r => r.json()).then(PP => { if (!PP?.length) return;
    const mat = new THREE.MeshLambertMaterial({ color: 0xffffff }), GRN = new THREE.Color(0x4a6650), GRY = new THREE.Color(0x6a6c6e), head = new THREE.MeshBasicMaterial({ color: 0xd8c8a0 });   // m20: per-instance colour, green steel where flagged
    const pole = new THREE.CylinderGeometry(0.08, 0.12, 8.2, 6).translate(0, 4.1, 0), arm = new THREE.BoxGeometry(2.3, 0.08, 0.1).translate(1.15, 8.0, 0), hd = new THREE.BoxGeometry(0.62, 0.16, 0.3).translate(2.35, 7.92, 0);
    const ims = [new THREE.InstancedMesh(pole, mat, PP.length), new THREE.InstancedMesh(arm, mat, PP.length), new THREE.InstancedMesh(hd, head, PP.length)], m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), one = new THREE.Vector3(1, 1, 1);
    PP.forEach(([x, y, a, gr], i) => { if (gr) for (const im of ims.slice(0, 2)) im.setColorAt(i, GRN); e.set(0, a * Math.PI / 180, 0); q.setFromEuler(e); m4.compose(V(x, y, ground.at(x, y)), q, one); for (const im of ims) im.setMatrixAt(i, m4); col?.addCircle?.(x, y, 0.16, { kind: 'pole' }); });
    for (const im of ims.slice(0, 2)) { for (let i = 0; i < PP.length; i++) if (!PP[i][3]) im.setColorAt(i, GRY); if (im.instanceColor) im.instanceColor.needsUpdate = true; }
    for (const im of ims) { im.frustumCulled = false; im.name = 'lamp_posts'; scene.add(im); } console.log('lamp posts:', PP.length); }).catch(() => {});
  const L = await fetch('data/east/lamps.json?v=' + (window.__BUILD || '')).then(r => r.json()).catch(() => []);
  if (!L.length) return null;
  const W = () => player?.W || window.__player?.W, zAt = (x, y) => { const g = ground.at(x, y), w = W(), s = w?.surface ? w.surface(x, y, g + 1.2) : g; return Math.max(g, Number.isFinite(s) ? s : g); };
  const N = 7, R = 12, MAXL = 520, vpl = N * N, ipl = (N - 1) * (N - 1) * 6;
  const pos = new Float32Array(MAXL * vpl * 3), uv = new Float32Array(MAXL * vpl * 2), fl = new Float32Array(MAXL * vpl), idx = new Uint32Array(MAXL * ipl);
  for (let l = 0; l < MAXL; l++) for (let j = 0; j < N - 1; j++) for (let i = 0; i < N - 1; i++) { const b = l * vpl + j * N + i, o = l * ipl + (j * (N - 1) + i) * 6; idx.set([b, b + 1, b + N + 1, b, b + N + 1, b + N], o); }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); geo.setAttribute('fl', new THREE.BufferAttribute(fl, 1)); geo.setIndex(new THREE.BufferAttribute(idx, 1)); geo.setDrawRange(0, 0);
  const U = { uK: { value: 0 }, uT: { value: 0 } };
  const mat = new THREE.ShaderMaterial({ uniforms: U, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4,
    vertexShader: 'attribute float fl; varying vec2 vUv; varying float vF; void main(){ vUv = uv; vF = fl; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `uniform float uK; uniform float uT; varying vec2 vUv; varying float vF;
      float bayer(vec2 p){ vec2 q = mod(floor(p), 4.0); float b = mod(q.x * 2.0 + q.y * 3.0, 4.0); return (b + mod(q.x + q.y * 2.0, 2.0) * 4.0) / 8.0 - 0.5; }
      void main(){ float d = length(vUv - 0.5) * 2.0; if (d > 1.0) discard; float a = pow(1.0 - d, 1.5) * 0.7 + smoothstep(0.55, 0.0, d) * 0.3;
        float on = vF > 0.5 ? step(-0.6, sin(uT * 13.0 + vF * 7.0) + sin(uT * 3.1 + vF * 3.0)) * 0.95 + 0.05 : 1.0;
        a = floor(a * 10.0 + 0.5 + bayer(gl_FragCoord.xy)) / 10.0;   // PS1-style banded falloff
        gl_FragColor = vec4(vec3(1.25, 0.78, 0.33) * a * uK * on, 1.0); }` });
  const mesh = new THREE.Mesh(geo, mat); mesh.frustumCulled = false; mesh.renderOrder = 3; mesh.name = 'lamp_pools'; scene.add(mesh);
  let lx = 1e9, ly = 1e9, retry = 0;
  const rebuild = (px, py) => { const near = []; for (let k = 0; k < L.length; k++) { const [x, y] = L[k], dx = x - px, dy = y - py; if (dx * dx + dy * dy < 280 * 280) near.push(k); }
    near.sort((a, b) => ((L[a][0] - px) ** 2 + (L[a][1] - py) ** 2) - ((L[b][0] - px) ** 2 + (L[b][1] - py) ** 2)); const n = Math.min(MAXL, near.length);
    for (let l = 0; l < n; l++) { const [x, y, f] = L[near[l]]; for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const u = i / (N - 1), v = j / (N - 1), wx = x + (u - 0.5) * 2 * R, wy = y + (v - 0.5) * 2 * R, k = l * vpl + j * N + i;
        const p = V(wx, wy, zAt(wx, wy) + 0.06); pos[k * 3] = p.x; pos[k * 3 + 1] = p.y; pos[k * 3 + 2] = p.z; uv[k * 2] = u; uv[k * 2 + 1] = v; fl[k] = f ? 1 + (near[l] % 7) : 0; } }
    geo.attributes.position.needsUpdate = geo.attributes.uv.needsUpdate = geo.attributes.fl.needsUpdate = true; geo.setDrawRange(0, n * ipl); };
  // point lights (objects under the lamps)
  for (const [x, y, f] of L) { let z = null; const P = new THREE.Vector3(); DAY?.addLight?.({ pos: () => { if (z == null) z = ground.at(x, y) + 5.0; return P.set(x, z, -y); }, col: new THREE.Color(2.3, 1.45, 0.62), r: 13, pri: 1.1, k: () => { const n = DAY.n || 0; if (n < 0.35) return 0; if (!f) return 1; const t = performance.now() / 1000 + x; return (Math.sin(t * 13) + Math.sin(t * 3.1)) > -0.6 ? 1 : 0.05; } }); }
  (window.__TICKS ||= []).push((dt) => { const n = DAY?.n || 0; const Q = window.__LAMPQ; if (Q?.length) { for (const q of Q.splice(0)) L.push(q); lx = 1e9; }   // Broadway heritage/globe lamps (own point lights) get ground pools too
    U.uK.value = Math.max(0, Math.min(1, (n - 0.3) / 0.3)); U.uT.value = performance.now() / 1000; mesh.visible = U.uK.value > 0.01 && !window.__INT?.inside;
    const P = player?.p || window.__player?.p; if (!P || !mesh.visible) return; if (Math.hypot(P.x - lx, P.y - ly) > 25 || (retry -= dt) < 0 && retry > -0.5) { lx = P.x; ly = P.y; retry = 3; rebuild(P.x, P.y); } });
  console.log('lamps:', L.length, 'lit'); return { mesh, L };
}
