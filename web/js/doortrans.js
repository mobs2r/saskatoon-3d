// t370u/t371u M9e DOOR TRANSITION (Resident Evil style). Entering or leaving a building cell plays the building's own door model
// slowly swinging open, isolated on a black starry night with animated aurora borealis ribbons (green + purple), camera pushing
// through the doorway, with a latch click and a creak. It doubles as the load screen: the cell swap happens while the doorway
// fills the frame. t371u: NEVER skippable — it always plays in full (2.6 s), on the way in and on the way out.
import * as THREE from 'three';
import { bus } from './mix.js';

const DUR = 2.6, SWAP = 2.25;
export const DOOR_TYPES = ['glass', 'wood', 'steel', 'theatre', 'club', 'french', 'manhole', 'manhole_up'];   // m24: manhole = cover slides off, camera drops down the shaft; manhole_up = climb out
export function buildDoorTrans() {
  const scene = new THREE.Scene(); scene.background = new THREE.Color(0x000000); scene.fog = new THREE.Fog(0x000000, 4.6, 13);   // M10b: only the room glimpse uses fog (aurora/stars are ShaderMaterials, door parts set fog:false below)
  const cam = new THREE.PerspectiveCamera(52, 16 / 9, 0.05, 400);
  // ---- stars ----
  { const N = 1800, pos = new Float32Array(N * 3), sz = new Float32Array(N), ph = new Float32Array(N); for (let i = 0; i < N; i++) { const u = Math.random() * 2 - 1, a = Math.random() * 6.283, r = 150, s = Math.sqrt(1 - u * u); pos.set([Math.cos(a) * s * r, Math.abs(u) * r * 0.9 - 20, Math.sin(a) * s * r], i * 3); sz[i] = Math.random() < 0.06 ? 3.2 : 1 + Math.random() * 1.4; ph[i] = Math.random() * 6.283; }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('sz', new THREE.BufferAttribute(sz, 1)); g.setAttribute('ph', new THREE.BufferAttribute(ph, 1));
    const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { t: { value: 0 } }, vertexShader: 'attribute float sz; attribute float ph; uniform float t; varying float a; void main(){ a = 0.55 + 0.45 * sin(t * 2.3 + ph); gl_PointSize = sz * (0.8 + 0.4 * a); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: 'varying float a; void main(){ vec2 d = gl_PointCoord - 0.5; float r = length(d); if (r > 0.5) discard; gl_FragColor = vec4(vec3(0.85, 0.9, 1.0), a * (1.0 - r * 2.0)); }' });
    const pts = new THREE.Points(g, m); pts.frustumCulled = false; scene.add(pts); scene.userData.stars = m; scene.userData.pts = pts; }
  // ---- aurora: vertical-gradient ribbons, folding in time (green core, purple fringe up top) ----
  const aur = []; { const vs = 'uniform float t; uniform float sd; varying vec2 vUv; void main(){ vUv = uv; vec3 p = position; p.z += sin(p.x * 0.045 + t * 0.6 + sd) * 9.0 + sin(p.x * 0.11 - t * 0.9 + sd * 2.0) * 3.0; p.y += sin(p.x * 0.07 + t * 0.4 + sd) * 2.5; gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0); }';
    const fs = 'uniform float t; uniform float sd; varying vec2 vUv; void main(){ float v = vUv.y; float curtain = 0.55 + 0.45 * sin(vUv.x * 60.0 + t * 1.7 + sd * 3.0) * sin(vUv.x * 23.0 - t * 0.8); vec3 g = vec3(0.15, 1.0, 0.45), pu = vec3(0.65, 0.2, 0.95); vec3 c = mix(g, pu, smoothstep(0.35, 0.95, v)); float a = smoothstep(0.0, 0.12, v) * (1.0 - smoothstep(0.55, 1.0, v)) * curtain * (0.6 + 0.4 * sin(t * 0.5 + sd)); a *= smoothstep(0.0, 0.15, vUv.x) * (1.0 - smoothstep(0.85, 1.0, vUv.x)); gl_FragColor = vec4(c, a * 0.75); }';
    for (let i = 0; i < 4; i++) { const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, uniforms: { t: { value: 0 }, sd: { value: i * 1.7 } }, vertexShader: vs, fragmentShader: fs });
      const r = new THREE.Mesh(new THREE.PlaneGeometry(260, 34 + i * 6, 160, 1), m); r.position.set(-10 + i * 12, 22 + i * 7, -95 - i * 14); r.rotation.y = (i - 1.5) * 0.18; r.frustumCulled = false; scene.add(r); aur.push(m); (scene.userData.aurM ||= []).push(r); } }
  // faint snowy ground glow under the door so it doesn't float in pure void
  { const m = new THREE.Mesh(new THREE.CircleGeometry(5, 40).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x1a2a2e, transparent: true, opacity: 0.55, fog: false })); m.position.y = -0.01; scene.add(m); }
  // ---- door models ----
  const B = (w, h, d, c, o = {}) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshBasicMaterial({ color: c, transparent: !!o.op, opacity: o.op ?? 1, fog: false })); return m; };
  // m24 polish 2: daytime street backdrop for the manhole transitions (overcast sky, brick fronts, bare elms, a pole): shown instead of
  // the night sky + aurora when it's actually day outside
  const dayBack = (() => { const grp = new THREE.Group(); grp.visible = false; scene.add(grp);   // m24 r2: layered (sky, far roofline, mid fronts, near elms/pole) + real curb, sidewalk and boulevard
    let q = 77; const r = () => (q = (q * 16807) % 2147483647) / 2147483647;
    const layer = (rad, h, y0, draw, tr) => { const c = document.createElement('canvas'); c.width = 2048; c.height = 512; const g = c.getContext('2d'); draw(g, 2048, 512); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = THREE.RepeatWrapping; t.anisotropy = 4;
      const m = new THREE.Mesh(new THREE.CylinderGeometry(rad, rad, h, 64, 1, true), new THREE.MeshBasicMaterial({ map: t, side: THREE.BackSide, fog: false, transparent: tr, alphaTest: tr ? 0.4 : 0, depthWrite: !tr })); m.position.y = y0 + h / 2; grp.add(m); return m; };
    layer(30, 30, -1, (g, w, h) => { const sk = g.createLinearGradient(0, 0, 0, h); sk.addColorStop(0, '#c2c9d2'); sk.addColorStop(0.55, '#dadde1'); sk.addColorStop(1, '#e2e3e3'); g.fillStyle = sk; g.fillRect(0, 0, w, h);
      g.fillStyle = 'rgba(255,255,255,.18)'; for (let k = 0; k < 40; k++) { g.beginPath(); g.ellipse(r() * w, 40 + r() * 200, 80 + r() * 160, 14 + r() * 20, 0, 0, 7); g.fill(); }
      { let x = -20; while (x < w) { const hw = 60 + r() * 70, hh = 18 + r() * 16, pk = 10 + r() * 14, v = 132 + r() * 22 | 0, tn = r() * 10 - 5 | 0, base = 478;   // m24 sun v2: hazy far rooflines + yards fill the old flat grey band behind the tree line
          g.fillStyle = `rgb(${v + tn},${v},${v - 6 - tn})`; g.fillRect(x, base - hh, hw, 40 + hh); g.fillStyle = `rgb(${v - 26},${v - 28},${v - 30})`; g.beginPath(); g.moveTo(x - 4, base - hh); g.lineTo(x + hw / 2, base - hh - pk); g.lineTo(x + hw + 4, base - hh); g.fill();
          g.fillStyle = `rgba(${v - 40},${v - 42},${v - 44},.7)`; for (let k = 0; k < 2; k++) g.fillRect(x + hw * (0.2 + k * 0.45), base - hh * 0.7, hw * 0.16, hh * 0.32); x += hw + 6 + r() * 40; }
        const yd = g.createLinearGradient(0, 474, 0, 512); yd.addColorStop(0, '#9a9a8c'); yd.addColorStop(1, '#8a8a7c'); g.fillStyle = yd; g.fillRect(0, 476, w, 36);
        for (let k = 0; k < 60; k++) { const v = 118 + r() * 20 | 0; g.fillStyle = `rgba(${v - 6},${v},${v - 14},.75)`; g.beginPath(); g.ellipse(r() * w, 478 + r() * 6, 10 + r() * 22, 4 + r() * 5, 0, 0, 7); g.fill(); } }   // hedges / spruces at the yard line
      { const br = (x, y, a, l, wd, d) => { if (d > 5 || l < 3) return; const ex = x + Math.cos(a) * l, ey = y + Math.sin(a) * l; g.lineWidth = wd; g.beginPath(); g.moveTo(x, y); g.lineTo(ex, ey); g.stroke(); const n = d < 2 ? 3 : 2; for (let i = 0; i < n; i++) br(ex, ey, a + (r() - 0.5) * 1.3, l * (0.62 + r() * 0.18), wd * 0.62, d + 1); };   // m24 sun: far elm silhouettes (trunk + forked crowns), hazy, not hill blobs
        for (let k = 0; k < 46; k++) { const x = k * (w / 46) + r() * 30, hgt = 34 + r() * 34, v = 150 + r() * 18 | 0; g.strokeStyle = `rgba(${v - 30},${v - 32},${v - 38},.9)`; g.lineCap = 'round'; br(x, 480, -Math.PI / 2 + (r() - 0.5) * 0.2, hgt * 0.45, 3, 0); }
        g.lineCap = 'butt'; }
      }, false);
    const front = (g, w, h) => { for (let x = 0; x < w;) { const bw = 150 + r() * 200, bh = 150 + r() * 160, col = ['#a86a54', '#b47a5e', '#c8b89a', '#b0aca4', '#9c7462', '#d0c4a8'][Math.floor(r() * 6)], top = 470 - bh;
        g.fillStyle = col; g.fillRect(x, top, bw, bh + 42); g.fillStyle = 'rgba(0,0,0,.08)'; for (let by = top + 4; by < 470; by += 7) g.fillRect(x, by, bw, 1);
        g.fillStyle = 'rgba(70,60,52,.9)'; g.fillRect(x - 2, top - 8, bw + 4, 10); g.fillStyle = 'rgba(255,255,255,.18)'; g.fillRect(x, top + 2, bw, 3);
        const fl = Math.max(2, Math.floor((bh - 70) / 52)); for (let f = 0; f < fl; f++) for (let wx = x + 16; wx < x + bw - 34; wx += 40) { const wy = top + 22 + f * 52;
          g.fillStyle = '#e8e2d4'; g.fillRect(wx - 3, wy - 3, 26, 36); g.fillStyle = r() < 0.12 ? '#e8d8a0' : '#4a5462'; g.fillRect(wx, wy, 20, 30); g.fillStyle = 'rgba(200,214,226,.35)'; g.fillRect(wx, wy, 20, 8);
          g.fillStyle = '#e8e2d4'; g.fillRect(wx + 9, wy, 2, 30); g.fillRect(wx, wy + 14, 20, 2); g.fillStyle = 'rgba(40,36,32,.5)'; g.fillRect(wx - 4, wy + 33, 28, 4); if (r() < 0.3) { g.fillStyle = '#c8b8a0'; g.fillRect(wx, wy, 8, 30); } }
        g.fillStyle = '#3a4048'; g.fillRect(x + bw * 0.15, 420, bw * 0.7, 50); g.fillStyle = 'rgba(200,214,226,.3)'; g.fillRect(x + bw * 0.15, 420, bw * 0.7, 14); g.fillStyle = '#5a3a2e'; g.fillRect(x + bw * 0.45, 418, 20, 52);
        x += bw + (r() < 0.4 ? 30 + r() * 60 : 0); } };
    // m24 r4: location-accurate Nutana fronts. 'houses' (9th & Dufferin, Dufferin Ave): 1.5-2 storey wood/stucco houses, gables, porches;
    // 'shops' (9th St E by Broadway): 1-2 storey brick/stucco shops with parapets, awnings, sign bands. One building per flat panel, gaps at
    // the panel corners (so the decagon kinks fall in side yards / lane gaps, not across a facade). Panels jitter in depth for parallax.
    { const N = 10, A = 16, side = 2 * A * Math.tan(Math.PI / N) + 0.02, PH = 15, U = 512 / PH;   // U = canvas units per metre
      const SID = ['#a8aaa6', '#8e9294', '#8a9a7a', '#6e8064', '#e2d8bc', '#d8ccaa', '#9eaab4', '#dcdad2', '#c8b494', '#b8a890', '#7a8a8e', '#c4bca8'], ROOF = ['#4a4a4e', '#5c4a40', '#3e4a42', '#6a6058', '#585a5e'], BRK = ['#9a5040', '#8a4a3a', '#a86a54', '#b8a890', '#c8bca0', '#7a4a3e'];
      const win = (g, x, y, w, h, trim) => { g.fillStyle = trim; g.fillRect(x - 3, y - 3, w + 6, h + 6); g.fillStyle = r() < 0.1 ? '#e8d8a0' : '#48525e'; g.fillRect(x, y, w, h); g.fillStyle = 'rgba(210,220,230,.35)'; g.fillRect(x, y, w, h * 0.28); g.fillStyle = trim; g.fillRect(x + w / 2 - 1, y, 2, h); if (r() < 0.35) { g.fillStyle = '#d8ccb4'; g.fillRect(x, y, w * 0.3, h); } };
      const house = (g, W) => { const base = 506, hw = (6.6 + r() * 2.0) * U, x0 = (W - hw) / 2, st = r() < 0.55 ? 2 : 1.5, eave = base - (st === 2 ? 5.6 : 3.9) * U - 0.5 * U, peak = eave - (2.2 + r() * 1.2) * U;
        const sc = SID[Math.floor(r() * SID.length)], rc = ROOF[Math.floor(r() * ROOF.length)], trim = r() < 0.7 ? '#ece8de' : '#5a4a3e', stucco = r() < 0.3;
        g.fillStyle = '#6a645a'; g.fillRect(x0 + 4, base - 0.7 * U, hw - 8, 0.7 * U);   // foundation
        g.fillStyle = sc; g.fillRect(x0, eave, hw, base - 0.7 * U - eave); if (!stucco) { g.fillStyle = 'rgba(0,0,0,.10)'; for (let y = eave + 4; y < base - 0.7 * U; y += 6) g.fillRect(x0, y, hw, 1); } else { g.fillStyle = 'rgba(255,255,255,.06)'; for (let k = 0; k < 300; k++) g.fillRect(x0 + r() * hw, eave + r() * (base - eave - 0.7 * U), 2, 2); }
        g.fillStyle = sc; g.beginPath(); g.moveTo(x0 + 8, eave); g.lineTo(x0 + hw / 2, peak + 6); g.lineTo(x0 + hw - 8, eave); g.fill();   // gable end facing the street
        g.strokeStyle = rc; g.lineWidth = 9; g.beginPath(); g.moveTo(x0 - 10, eave + 6); g.lineTo(x0 + hw / 2, peak); g.lineTo(x0 + hw + 10, eave + 6); g.stroke(); g.strokeStyle = trim; g.lineWidth = 2; g.stroke();
        if (st === 2 || r() < 0.6) win(g, x0 + hw / 2 - 0.45 * U, (peak + eave) / 2 + 0.2 * U - (st === 2 ? 0 : 0.2 * U), 0.9 * U, 1.1 * U, trim);   // attic / half-storey window
        if (st === 2) for (const fx of [0.28, 0.72]) win(g, x0 + hw * fx - 0.5 * U, eave + 0.7 * U, 1.0 * U, 1.3 * U, trim);
        const pw = hw * (0.55 + r() * 0.35), px = r() < 0.5 ? x0 + 6 : x0 + hw - pw - 6, pt = base - 3.0 * U, pc = r() < 0.5 ? trim : rc;   // front porch: roof, posts, rail, steps
        for (const fx of [0.22, 0.7]) if (fx * hw < px - x0 || fx * hw > px - x0 + pw) win(g, x0 + hw * fx - 0.55 * U, base - 2.9 * U, 1.1 * U, 1.4 * U, trim);
        g.fillStyle = 'rgba(20,20,22,.35)'; g.fillRect(px, pt, pw, base - pt); win(g, px + pw * 0.62, base - 2.6 * U, 0.85 * U, 1.0 * U, trim); g.fillStyle = '#5a3a2e'; g.fillRect(px + pw * 0.2, base - 2.3 * U, 0.85 * U, 2.0 * U - 0.7 * U + 0.7 * U - 0.3 * U);
        g.fillStyle = pc; g.fillRect(px - 6, pt - 10, pw + 12, 12); g.fillStyle = rc; g.beginPath(); g.moveTo(px - 10, pt - 8); g.lineTo(px + pw / 2, pt - 34); g.lineTo(px + pw + 10, pt - 8); g.fill();
        g.fillStyle = trim; for (const fx of [0, 0.5, 1]) g.fillRect(px + fx * (pw - 6), pt, 6, base - 0.5 * U - pt); g.fillRect(px, base - 1.4 * U, pw, 3); for (let x = px; x < px + pw; x += 7) g.fillRect(x, base - 1.4 * U, 2, 0.9 * U);
        g.fillStyle = '#9a968c'; for (let k = 0; k < 3; k++) g.fillRect(px + pw * 0.15 - k * 4, base - 0.5 * U + k * 0.17 * U, 1.1 * U + k * 8, 0.17 * U);
        if (r() < 0.6) { g.fillStyle = '#6a6460'; g.fillRect(x0 + hw * (r() < 0.5 ? 0.18 : 0.78), peak + 0.4 * U, 0.5 * U, 1.6 * U); }   // brick chimney
        return { kind: 'h', x0, hw, eave, peak, px, pw, pt, base, pc, trim, rc, sc }; };
      const SIGNS = ['BAKERY', 'BARBER', 'CAFE', 'USED BOOKS', 'PIZZA', 'FLOWERS', 'VIDEO RENTAL', 'SHOE REPAIR', 'HARDWARE', 'DELI', 'TAILOR', 'PAWN', 'RECORDS', 'DRY CLEANERS', 'GIFTS', 'OPTICAL'];
      let SH = [];
      const shops = (g, W) => { const base = 506; let x = 6; SH = []; while (x < W - 60) { const sw = Math.min(W - 6 - x, (4.5 + r() * 3.5) * U), two = r() < 0.5, top = base - (two ? 7.2 : 4.4) * U - r() * 0.6 * U, bc = BRK[Math.floor(r() * BRK.length)];
          g.fillStyle = bc; g.fillRect(x, top, sw, base - top); g.fillStyle = 'rgba(0,0,0,.09)'; for (let y = top + 3; y < base; y += 5) g.fillRect(x, y, sw, 1); g.fillStyle = 'rgba(60,50,44,.9)'; g.fillRect(x - 2, top - 6, sw + 4, 8);   // parapet cap
          const sb = base - 3.4 * U, sbc = ['#2e3a46', '#5a2a26', '#2a3a2e', '#e2d8bc', '#3a3a3e'][Math.floor(r() * 5)]; g.fillStyle = sbc; g.fillRect(x + 6, sb - 0.9 * U, sw - 12, 0.8 * U);   // sign band
          { const nm = SIGNS[Math.floor(r() * SIGNS.length)]; g.fillStyle = sbc === '#e2d8bc' ? '#5a2a26' : '#ece6d4'; let fs = 0.5 * U; g.font = `bold ${fs}px Questrial, sans-serif`; while (g.measureText(nm).width > sw - 24 && fs > 8) { fs -= 1; g.font = `bold ${fs}px Questrial, sans-serif`; } g.textAlign = 'center'; g.fillText(nm, x + sw / 2, sb - 0.32 * U); g.textAlign = 'left'; }   // m24 sun: generic 2009 storefront words (no real business names)
          SH.push({ x, sw, top, sb });
          g.fillStyle = '#3a4450'; g.fillRect(x + 10, sb + 0.4 * U, sw - 20, 2.4 * U); g.fillStyle = 'rgba(200,214,226,.3)'; g.fillRect(x + 10, sb + 0.4 * U, sw - 20, 0.7 * U); g.fillStyle = '#5a3a2e'; g.fillRect(x + sw * 0.62, sb + 0.5 * U, 0.9 * U, 2.6 * U);
          if (r() < 0.6) { g.fillStyle = ['#7a2a26', '#2a4a6a', '#3e5a3a', '#a89a70'][Math.floor(r() * 4)]; g.beginPath(); g.moveTo(x + 8, sb + 0.1 * U); g.lineTo(x + sw - 8, sb + 0.1 * U); g.lineTo(x + sw - 2, sb + 1.0 * U); g.lineTo(x + 2, sb + 1.0 * U); g.fill(); }   // awning
          if (two) for (let wx = x + 0.6 * U; wx < x + sw - 1.4 * U; wx += 1.7 * U) win(g, wx, top + 0.9 * U, 1.0 * U, 1.4 * U, '#d8d0c0');
          x += sw + (r() < 0.3 ? 0.4 * U : 0); } return { kind: 's', list: SH, base }; };
      const panels = [], cache = {};
      // m24 sun pass: low south sun from behind the climb-out view (scene +z, a touch east). Facades facing it get a warm wash and
      // painted cast shadows (eaves, porch roofs, awnings, parapets) falling down-left; the ones turned away get a cool dim.
      const SUNA = 0.35, SX = Math.sin(SUNA), SZ = Math.cos(SUNA);
      const light = (g, G, k) => { const a = (k + 0.5) / N * Math.PI * 2, lit = Math.max(0, -Math.sin(a) * SX - Math.cos(a) * SZ), sh = 'rgba(30,36,58,.30)';
        g.save(); g.globalCompositeOperation = 'source-atop';
        if (lit > 0.2) { const dx = -0.9 * U * (0.4 + SX);   // shadow offset (down-left)
          g.fillStyle = sh;
          if (G.kind === 'h') { g.beginPath(); g.moveTo(G.x0 - 10, G.eave + 6); g.lineTo(G.x0 + G.hw + 10, G.eave + 6); g.lineTo(G.x0 + G.hw + 10 + dx, G.eave + 6 + 0.8 * U); g.lineTo(G.x0 - 10 + dx, G.eave + 6 + 0.8 * U); g.fill();   // eave
            g.beginPath(); g.moveTo(G.px - 6, G.pt + 2); g.lineTo(G.px + G.pw + 6, G.pt + 2); g.lineTo(G.px + G.pw + 6 + dx, G.pt + 1.3 * U); g.lineTo(G.px - 6 + dx, G.pt + 1.3 * U); g.fill();   // porch roof
            for (const fx of [0, 0.5, 1]) { const x = G.px + fx * (G.pw - 6); g.beginPath(); g.moveTo(x + 6, G.pt); g.lineTo(x + 6 + 0.25 * U, G.pt); g.lineTo(x + 6 + 0.25 * U + dx * 0.3, G.base - 0.5 * U); g.lineTo(x + 6 + dx * 0.3, G.base - 0.5 * U); g.fill(); } }   // post shadows on the porch wall
          else for (const o of G.list) { g.fillRect(o.x - 2, o.top + 2, o.sw + 4, 0.35 * U); g.beginPath(); g.moveTo(o.x + 2, o.sb + 1.0 * U); g.lineTo(o.x + o.sw - 2, o.sb + 1.0 * U); g.lineTo(o.x + o.sw - 2 + dx, o.sb + 2.0 * U); g.lineTo(o.x + 2 + dx, o.sb + 2.0 * U); g.fill(); }   // parapet + awning shadows
          const wg = g.createLinearGradient(0, 0, 356, 0); wg.addColorStop(0, `rgba(255,214,150,${0.10 + 0.16 * lit})`); wg.addColorStop(1, `rgba(255,224,170,${0.04 + 0.10 * lit})`); g.fillStyle = wg; g.globalCompositeOperation = 'source-atop'; g.fillRect(0, 0, 356, 512); }   // warm sunlit wash
        else { g.fillStyle = `rgba(48,58,84,${0.16 - 0.1 * lit})`; g.fillRect(0, 0, 356, 512); }   // turned away: cool skylight only
        g.restore(); };
      // m25 (queue item 4): shallow 3D on the house fronts - a real porch roof slab + posts + steps projecting toward the street and an eave
      // fascia proud of the wall, so the climb-out parallax shows depth (side walls would be edge-on from the manhole and never read).
      const VCM = new THREE.MeshBasicMaterial({ vertexColors: true, fog: false }), SHM = new THREE.MeshBasicMaterial({ color: 0x1e2436, transparent: true, opacity: 0.32, depthWrite: false, fog: false });
      const DM = {}, dmat = (c) => DM[c] || (DM[c] = new THREE.MeshBasicMaterial({ color: c, fog: false }));
      const depth = (m, k, G) => { const old = m.userData.dep; if (old) { m.remove(old); old.traverse(o => o.geometry?.dispose()); m.userData.dep = null; }
        if (!G || G.kind !== 'h') return; const sdw = m.geometry.parameters.width, lx = (px) => (px / 356 - 0.5) * sdw, ly = (py) => PH / 2 - py / 512 * PH, d = new THREE.Group();
        // m26: per-face sun/shade baked into vertex colours (low sun ~16 deg from SUNA): lit faces warm, turned-away faces cool, undersides dark
        const EL = 0.28, sW = new THREE.Vector3(SX * Math.cos(EL), Math.sin(EL), SZ * Math.cos(EL)), q = m.quaternion, nW = new THREE.Vector3(), sL = sW.clone().applyQuaternion(q.clone().invert()), C0 = new THREE.Color();
        const bx = (x0, x1, y0, y1, z0, z1, c) => { const g = new THREE.BoxGeometry(Math.abs(x1 - x0), Math.abs(y1 - y0), Math.abs(z1 - z0)), N = g.attributes.normal, col = new Float32Array(N.count * 3); C0.set(c);
          for (let i = 0; i < N.count; i++) { nW.set(N.getX(i), N.getY(i), N.getZ(i)).applyQuaternion(q); const dl = Math.max(0, nW.dot(sW)), ny = N.getY(i);
            let f = ny < -0.5 ? 0.42 : 0.62 + 0.62 * dl + (ny > 0.5 ? 0.16 : 0); const cool = dl < 0.05 && ny > -0.5;
            col[i * 3] = C0.r * f * (cool ? 0.90 : 1.06); col[i * 3 + 1] = C0.g * f * (cool ? 0.95 : 1.0); col[i * 3 + 2] = C0.b * f * (cool ? 1.10 : 0.90); }
          g.setAttribute('color', new THREE.BufferAttribute(col, 3)); const b = new THREE.Mesh(g, VCM); b.position.set((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2); d.add(b); };
        const P0 = lx(G.px - 6), P1 = lx(G.px + G.pw + 6), Pt = ly(G.pt), Gb = ly(G.base), D = 1.7, shade = (c, f) => '#' + new THREE.Color(c).multiplyScalar(f).getHexString();
        bx(P0, P1, Pt, Pt + 0.22, 0.02, D + 0.25, shade(G.pc, 0.8));                                   // porch roof slab
        for (const f of [0, 0.5, 1]) { const x = P0 + 0.15 + f * (P1 - P0 - 0.3); bx(x - 0.08, x + 0.08, Gb + 0.25, Pt, D - 0.1, D + 0.06, G.trim); }   // posts
        bx(P0, P1, Gb, Gb + 0.28, 0.02, D + 0.2, '#8a8478'); bx(P0 + 0.6, P1 - 0.6, Gb - 0.02, Gb + 0.14, D + 0.2, D + 0.75, '#9a9488');   // deck + step
        bx(lx(G.x0 - 10), lx(G.x0 + G.hw + 10), ly(G.eave + 6) - 0.18, ly(G.eave + 6), 0.0, 0.35, shade(G.rc, 0.9));   // eave fascia proud of the wall
        if (sL.z > 0.12) { const drop = D * Math.tan(EL) / Math.max(0.3, sL.z / Math.hypot(sL.x, sL.z)), shx = -D * sL.x / sL.z;   // porch roof shadow cast down onto the wall
          const sh = new THREE.Mesh(new THREE.PlaneGeometry(P1 - P0, drop + 0.22), SHM); sh.position.set((P0 + P1) / 2 + shx, Pt - drop / 2 + 0.11, 0.012); sh.renderOrder = m.renderOrder + 0.5; d.add(sh); }
        d.position.z = 0.01; m.add(d); m.userData.dep = d; };
      for (let k = 0; k < N; k++) { const a = (k + 0.5) / N * Math.PI * 2, A2 = A + (k % 3 - 1) * 0.9, sd = 2 * A2 * Math.tan(Math.PI / N) + 0.02;
        const m = new THREE.Mesh(new THREE.PlaneGeometry(sd, PH), new THREE.MeshBasicMaterial({ fog: false, transparent: true, alphaTest: 0.4, depthWrite: false })); m.position.set(Math.sin(a) * A2, -0.2 + PH / 2, Math.cos(a) * A2); m.rotation.y = a + Math.PI; m.renderOrder = -A2; grp.add(m); panels.push(m); }
      grp.userData.setKind = (kind, id = '') => { const key = kind + id; if (grp.userData.key === key) return; grp.userData.kind = kind; grp.userData.key = key; if (grp.userData.near) { grp.userData.near.rotation.y = 0.33 + 'abc'.indexOf(id) * 1.7; grp.userData.sunFx?.(grp.userData.near.rotation.y); }
        if (!cache[key]) { q = (kind === 'shops' ? 913 : 377) + 'abc'.indexOf(id) * 4111; cache[key] = panels.map((pm, k) => { const c = document.createElement('canvas'); c.width = 712; c.height = 1024; const g = c.getContext('2d'); g.setTransform(2, 0, 0, 2, 0, 0); const G = (kind === 'shops' ? shops : house)(g, 356); light(g, G, k);
          const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; t.userData.G = G; return t; }); }
        panels.forEach((m, k) => { m.material.map = cache[key][k]; m.material.needsUpdate = true; depth(m, k, cache[key][k].userData.G); }); };
      grp.userData.setKind('houses'); }
    const TREES = [];
    grp.userData.near = layer(9.5, 10, 0, (g, w, h) => { g.clearRect(0, 0, w, h); g.strokeStyle = '#4a4038'; for (let k = 0; k < 7; k++) { const tx = 120 + k * 290 + r() * 80; TREES.push(tx); g.lineWidth = 12; g.beginPath(); g.moveTo(tx, 512); g.lineTo(tx + (r() - 0.5) * 10, 230); g.stroke();
        for (let b = 0; b < 26; b++) { const a = -Math.PI / 2 + (r() - 0.5) * 2.0, l = 50 + r() * 110, by = 220 + r() * 90; g.lineWidth = 1 + r() * 3; g.beginPath(); g.moveTo(tx, by); const ex = tx + Math.cos(a) * l, ey = by + Math.sin(a) * l; g.quadraticCurveTo(tx + Math.cos(a) * l * 0.5 + (r() - 0.5) * 20, by + Math.sin(a) * l * 0.6, ex, ey); g.stroke(); } }
      g.fillStyle = '#5a5048'; g.fillRect(1010, 40, 10, 472); g.fillRect(960, 70, 110, 7); g.strokeStyle = '#2a2826'; g.lineWidth = 2; g.beginPath(); g.moveTo(0, 90); g.quadraticCurveTo(500, 130, 1015, 73); g.quadraticCurveTo(1500, 120, 2048, 90); g.stroke(); }, true);
    const M = (c) => new THREE.MeshBasicMaterial({ color: c, fog: false }), zz = 0.002;
    const ring = (r0, r1, y, c) => { const m = new THREE.Mesh(new THREE.RingGeometry(r0, r1, 64, 1).rotateX(-Math.PI / 2), M(c)); m.position.y = y; grp.add(m); };
    ring(3.4, 7.2, zz, 0x5c5c5e); ring(7.2, 7.45, 0.15, 0xb4b0a8);
    { const cf = new THREE.Mesh(new THREE.CylinderGeometry(7.2, 7.2, 0.15, 64, 1, true), M(0x9a968e)); cf.position.y = 0.075; grp.add(cf); }
    ring(7.45, 8.9, 0.15, 0xaaa69e); for (let k = 0; k < 48; k++) { const a = k / 48 * Math.PI * 2, j = new THREE.Mesh(new THREE.PlaneGeometry(1.45, 0.03).rotateX(-Math.PI / 2), M(0x8a867e)); j.position.set(Math.cos(a) * 8.17, 0.152, Math.sin(a) * 8.17); j.rotation.y = -a; grp.add(j); }
    ring(8.9, 9.6, 0.14, 0x6e6a4e); ring(9.6, 30, 0.13, 0x8a867c);
    // m24 sun pass: long low-sun shadows of the near elms + pole across road/sidewalk, and warm light shafts slanting through the crowns
    { const SUNA = 0.35, SX = Math.sin(SUNA), SZ = Math.cos(SUNA), EL = 18 * Math.PI / 180, T = Math.tan(EL), fx = new THREE.Group(); grp.add(fx);
      const shM = new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, fog: false, polygonOffset: true, polygonOffsetFactor: -2 });
      const dec = new THREE.Mesh(new THREE.PlaneGeometry(64, 64).rotateX(-Math.PI / 2), shM); dec.position.y = 0.156; dec.renderOrder = 2; grp.add(dec);
      const shaftT = (() => { const c = document.createElement('canvas'); c.width = 64; c.height = 256; const g = c.getContext('2d'); const lg = g.createLinearGradient(0, 0, 0, 256); lg.addColorStop(0, 'rgba(255,226,170,0)'); lg.addColorStop(0.3, 'rgba(255,226,170,.9)'); lg.addColorStop(0.8, 'rgba(255,220,160,.6)'); lg.addColorStop(1, 'rgba(255,220,160,0)'); g.fillStyle = lg; g.fillRect(0, 0, 64, 256);
        const hg = g.createLinearGradient(0, 0, 64, 0); hg.addColorStop(0, 'rgba(0,0,0,1)'); hg.addColorStop(0.5, 'rgba(0,0,0,0)'); hg.addColorStop(1, 'rgba(0,0,0,1)'); g.globalCompositeOperation = 'destination-out'; g.fillStyle = hg; g.fillRect(0, 0, 64, 256); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; })();
      const shaftM = new THREE.MeshBasicMaterial({ map: shaftT, transparent: true, opacity: 0.13, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false });
      const D = new THREE.Vector3(-SX * Math.cos(EL), -Math.sin(EL), -SZ * Math.cos(EL)).normalize(), qa = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), D.clone().negate());
      grp.userData.sunFx = (phi) => { for (const o of [...fx.children]) { fx.remove(o); o.geometry.dispose(); }
        const c = document.createElement('canvas'); c.width = c.height = 1024; const g = c.getContext('2d'), P = (x, z) => [(x + 32) / 64 * 1024, (z + 32) / 64 * 1024]; let q2 = 991 + Math.round(phi * 100); const rr = () => (q2 = (q2 * 16807) % 2147483647) / 2147483647;
        const at = (tx) => { const th = tx / 2048 * Math.PI * 2 + phi; return [Math.sin(th) * 9.5, Math.cos(th) * 9.5]; };
        g.strokeStyle = 'rgba(22,26,44,.34)'; g.lineCap = 'round';
        for (const tx of [...TREES, 1015]) { const [x, z] = at(tx), pole = tx === 1015, hT = pole ? 9.5 : 5.5, L = hT / T, [ax, ay] = P(x, z), [bx, by] = P(x - SX * L, z - SZ * L);
          g.lineWidth = (pole ? 0.2 : 0.4) * 16; g.beginPath(); g.moveTo(ax, ay); g.lineTo(bx, by); g.stroke();
          if (!pole) { g.lineWidth = 1.6; for (let k = 0; k < 40; k++) { const t0 = 0.75 + rr() * 0.7, a = Math.atan2(-SZ, -SX) + (rr() - 0.5) * 1.6, l = (1.5 + rr() * 4) * 16, [cx, cy] = P(x - SX * L * t0, z - SZ * L * t0); g.beginPath(); g.moveTo(cx, cy); g.lineTo(cx + Math.cos(a) * l, cy + Math.sin(a) * l); g.stroke(); } }
          else { g.lineWidth = 0.12 * 16; const [ex, ey] = P(x - SX * L + SZ * 1.7, z - SZ * L - SX * 1.7), [fx2, fy2] = P(x - SX * L - SZ * 1.7, z - SZ * L + SX * 1.7); g.beginPath(); g.moveTo(ex, ey); g.lineTo(fx2, fy2); g.stroke(); } }   // crossarm
        const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; if (shM.map) shM.map.dispose(); shM.map = t; shM.needsUpdate = true;
        for (const tx of TREES) { const [x, z] = at(tx); if (z > 2) continue; for (let k = 0; k < 2; k++) { const ctr = new THREE.Vector3(x + (rr() - 0.5) * 2, 6.5 + rr() * 1.5, z + (rr() - 0.5) * 2).addScaledVector(D, 6);
          for (const rot of [0, Math.PI / 2]) { const m = new THREE.Mesh(new THREE.PlaneGeometry(0.7 + rr() * 0.8, 15), shaftM); m.position.copy(ctr); m.quaternion.copy(qa); m.rotateY(rot + rr()); m.renderOrder = 3; fx.add(m); } } } }; }
    return grp; })();
  const mhKind = () => { const S = window.__SEW, P = window.__G?.player, O = S?.def?.O; if (!S?.MANHOLES || !P) return ['houses', '']; let best = null, bd = 1e9;   // which manhole: street spot (going down) or pocket ladder (coming up)
    for (const m of S.MANHOLES) for (const [x, y] of [[m.x, m.y], O ? [O.x + m.u, O.y + m.v] : [1e9, 1e9]]) { const d = Math.hypot(P.p.x - x, P.p.y - y); if (d < bd) { bd = d; best = m; } }
    return [best?.id === 'a' ? 'shops' : 'houses', best?.id || '']; };
  const doorRig = new THREE.Group(); scene.add(doorRig); let hinge = null, glow = null;
  function buildDoor(type) {
    while (doorRig.children.length) doorRig.remove(doorRig.children[0]);
    if (type === 'manhole' || type === 'manhole_up') {   // m24 item 8: a real shaft you climb (textured concrete rings, U-rungs, gloved hands), 2.6 s unskippable
      const R = 0.36, RS = 0.56, D = 5.2, bm = (o) => new THREE.MeshBasicMaterial({ fog: false, ...o });
      const cv = (w, h, draw) => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; return t; };
      const noise = (g, w, h, n, a) => { for (let i = 0; i < n; i++) { g.fillStyle = `rgba(${Math.random() < 0.5 ? '0,0,0' : '255,255,255'},${a * Math.random()})`; g.fillRect(Math.random() * w, Math.random() * h, 2 + Math.random() * 3, 2 + Math.random() * 3); } };
      const asph = cv(256, 256, (g, w, h) => { g.fillStyle = '#4a4a4c'; g.fillRect(0, 0, w, h); noise(g, w, h, 4000, 0.25); g.strokeStyle = 'rgba(20,20,20,.6)'; g.lineWidth = 2; g.beginPath(); g.moveTo(0, 180); g.bezierCurveTo(80, 160, 120, 210, 256, 190); g.stroke(); });
      const lidT = cv(256, 256, (g, w, h) => { g.fillStyle = '#4c4842'; g.fillRect(0, 0, w, h); g.strokeStyle = '#2c2a26'; g.lineWidth = 6; for (let r = 30; r < 128; r += 22) { g.beginPath(); g.arc(128, 128, r, 0, 6.283); g.stroke(); }
        for (let a = 0; a < 6.283; a += 0.5236) { g.beginPath(); g.moveTo(128 + Math.cos(a) * 30, 128 + Math.sin(a) * 30); g.lineTo(128 + Math.cos(a) * 124, 128 + Math.sin(a) * 124); g.stroke(); }
        g.fillStyle = '#5e5850'; g.fillRect(58, 108, 140, 40); g.fillStyle = '#2a2824'; g.font = 'bold 22px Questrial, sans-serif'; g.textAlign = 'center'; g.fillText('STORM', 128, 136); noise(g, w, h, 1500, 0.2); });
      const shaftT = cv(256, 512, (g, w, h) => { g.fillStyle = '#8e897c'; g.fillRect(0, 0, w, h); noise(g, w, h, 6000, 0.22);
        for (let i = 0; i < 26; i++) { const x = Math.random() * w, l = 60 + Math.random() * 300, gr = g.createLinearGradient(0, 0, 0, l); gr.addColorStop(0, 'rgba(30,40,24,.55)'); gr.addColorStop(1, 'rgba(30,40,24,0)'); g.fillStyle = gr; g.fillRect(x, Math.random() * h * 0.6, 3 + Math.random() * 7, l); }
        for (let i = 0; i < 16; i++) { g.fillStyle = 'rgba(110,60,24,.45)'; g.fillRect(w * 0.42 + Math.random() * w * 0.16, Math.random() * h, 3, 12 + Math.random() * 30); } });   // rust bleed under the rungs
      // street: asphalt disc with the hole, cast-iron frame
      const road = new THREE.Mesh(new THREE.RingGeometry(R + 0.08, 3.4, 40, 1).rotateX(-Math.PI / 2), bm({ map: asph })); road.material.map.repeat.set(3, 3); doorRig.add(road);
      const frame = new THREE.Mesh(new THREE.RingGeometry(R, R + 0.09, 40).rotateX(-Math.PI / 2), bm({ color: 0x2a2724 })); frame.position.y = 0.004; doorRig.add(frame);
      // neck (cone from the opening out to the shaft) + shaft, darkening with depth via vertex colours
      const shade = (geo, y0, y1) => { const p = geo.attributes.position, c = new Float32Array(p.count * 3); for (let i = 0; i < p.count; i++) { const k = Math.max(0.4, 1 - (y0 - p.getY(i)) / (y0 - y1) * 0.6); c.set([k, k, k * 0.95], i * 3); } geo.setAttribute('color', new THREE.BufferAttribute(c, 3)); return geo; };
      const neckG = shade(new THREE.CylinderGeometry(R, RS, 0.45, 24, 2, true).translate(0, -0.225, 0), 0, -0.45); doorRig.add(new THREE.Mesh(neckG, bm({ map: shaftT, side: THREE.BackSide, vertexColors: true })));
      const shG = new THREE.CylinderGeometry(RS, RS, D, 24, 12, true).translate(0, -0.45 - D / 2, 0); shade(shG, 0, -0.45 - D); const sm = bm({ map: shaftT, side: THREE.BackSide, vertexColors: true }); sm.map = shaftT.clone(); sm.map.repeat.set(3, 5); sm.map.needsUpdate = true; doorRig.add(new THREE.Mesh(shG, sm));
      { const jM = bm({ color: 0x15130f, side: THREE.BackSide }), lM = bm({ color: 0x6e6a60, side: THREE.BackSide }); for (let k = 1; k <= 5; k++) { const y = -0.45 - k * D / 6, sh = Math.max(0.4, 1 - k / 6 * 0.6);   // m24 polish 4: precast ring joints as real geometry bands (texture lines aliased into wavy stripes)
        const j = new THREE.Mesh(new THREE.CylinderGeometry(RS - 0.006, RS - 0.006, 0.035, 24, 1, true), jM); j.position.y = y; doorRig.add(j); const l = new THREE.Mesh(new THREE.CylinderGeometry(RS - 0.004, RS - 0.004, 0.015, 24, 1, true), lM.clone()); l.material.color.multiplyScalar(sh); l.position.y = y - 0.025; doorRig.add(l); } }
      // U-rungs on the -z wall (bar + two stand-offs), lit a little brighter than the wall
      const rungM = bm({ color: 0x8a7a62, vertexColors: false }), stM = bm({ color: 0x5a4c3a });
      for (let k = 0; k < 17; k++) { const y = -0.25 - k * 0.32, dk = Math.max(0.5, 1 - k / 17 * 0.5), bar = B(0.38, 0.035, 0.035, 0xb09a78); bar.material.color.multiplyScalar(dk); bar.position.set(0, y, -RS + 0.13); doorRig.add(bar);
        for (const sx of [-0.18, 0.18]) { const so = B(0.035, 0.035, 0.13, 0x5a4c3a); so.material.color.multiplyScalar(dk); so.position.set(sx, y, -RS + 0.065); doorRig.add(so); } }
      void rungM; void stM;
      // wet bottom: black water with a faint sky glint
      const wet = new THREE.Mesh(new THREE.CircleGeometry(RS, 24).rotateX(-Math.PI / 2), bm({ color: 0x0c120e })); wet.position.y = -0.45 - D + 0.05; doorRig.add(wet);
      const glint = new THREE.Mesh(new THREE.CircleGeometry(0.14, 16).rotateX(-Math.PI / 2), bm({ color: 0x3a4a52, transparent: true, opacity: 0.5 })); glint.position.y = wet.position.y + 0.01; doorRig.add(glint);
      // gloved hands that grab the rungs (positioned every frame in update)
      const glove = () => { const h = new THREE.Group(), m = bm({ color: 0x4a3a2a }); const palm = new THREE.Mesh(new THREE.BoxGeometry(0.085, 0.05, 0.1), m); h.add(palm); for (let f = 0; f < 4; f++) { const fi = new THREE.Mesh(new THREE.BoxGeometry(0.017, 0.022, 0.06), m); fi.position.set(-0.03 + f * 0.02, -0.02, -0.07); fi.rotation.x = 0.9; h.add(fi); }
        const cuff = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.07, 0.16), bm({ color: 0x2c2c34 })); cuff.position.set(0, 0.01, 0.12); h.add(cuff); return h; };
      const hands = [glove(), glove()]; hands.forEach(h => { h.visible = false; doorRig.add(h); }); doorRig.userData.hands = hands;
      // hinged cast-iron cover with the pattern
      hinge = new THREE.Group(); hinge.position.set(-R, 0.03, 0); doorRig.add(hinge); const leaf = new THREE.Group(); leaf.position.set(R, 0, 0); hinge.add(leaf);
      const lid = new THREE.Mesh(new THREE.CylinderGeometry(R + 0.04, R + 0.04, 0.05, 28), [bm({ color: 0x3a3632 }), bm({ map: lidT }), bm({ color: 0x2a2724 })]); leaf.add(lid);
      glow = null; return { W: R * 2, H: 0.1 }; }
    const W = type === 'glass' ? 1.0 : 0.92, H = type === 'glass' ? 2.15 : 2.05, frameC = { glass: 0x3a3226, wood: 0xe8e2d0, steel: 0x5a5e60, theatre: 0x6a1a1a, club: 0x1a1a1e, french: 0xece6d6 }[type] || 0x666666;
    // frame + wall chunk
    const wallC = { glass: 0x5a5448, wood: 0x46505a, steel: 0x50463c, theatre: 0x7a6646, club: 0x222228, french: 0x8a7e66 }[type] || 0x777777;
    for (const sx of [-1, 1]) { const w = B(0.55, H + 0.55, 0.3, wallC); w.position.set(sx * (W / 2 + 0.12 + 0.275), (H + 0.55) / 2, -0.05); doorRig.add(w); }   // a small wall chunk: the door floats in the night
    { const w = B(W + 1.34, 0.35, 0.3, wallC); w.position.set(0, H + 0.12 + 0.175 + 0.1, -0.05); doorRig.add(w); }
    for (const sx of [-1, 1]) { const f = B(0.12, H + 0.12, 0.34, frameC); f.position.set(sx * (W / 2 + 0.06), (H + 0.12) / 2, 0); doorRig.add(f); }
    { const f = B(W + 0.24, 0.12, 0.34, frameC); f.position.set(0, H + 0.06, 0); doorRig.add(f); const th = B(W + 0.3, 0.04, 0.5, 0x3a3a3a); th.position.set(0, 0.02, 0.05); doorRig.add(th); }
    // light spilling out of the doorway (revealed as it opens)
    glow = new THREE.Mesh(new THREE.PlaneGeometry(W * 1.6, H * 1.3), new THREE.MeshBasicMaterial({ map: poolTex(), color: type === 'club' ? 0xff3a6a : 0xffd8a0, transparent: true, opacity: 0.0, depthWrite: false, blending: THREE.AdditiveBlending })); glow.position.set(0, H / 2, -0.35); doorRig.add(glow);
    // the leaf, hinged on the left edge
    hinge = new THREE.Group(); hinge.position.set(-W / 2, 0, 0); doorRig.add(hinge); const leaf = new THREE.Group(); leaf.position.set(W / 2, 0, 0); hinge.add(leaf);
    const add = (m, x, y, z = 0) => { m.position.set(x, y, z); leaf.add(m); return m; };
    if (type === 'glass') { add(B(W, 0.14, 0.05, 0x3a3226), 0, 0.07); add(B(W, 0.1, 0.05, 0x3a3226), 0, H - 0.05); add(B(0.08, H, 0.05, 0x3a3226), -W / 2 + 0.04, H / 2); add(B(0.08, H, 0.05, 0x3a3226), W / 2 - 0.04, H / 2);
      add(B(W - 0.16, H - 0.24, 0.015, 0x9ac0d0, { op: 0.32 }), 0, H / 2); add(B(W - 0.24, 0.05, 0.06, 0xb8b8b0), 0, 1.0, 0.06); add(B(0.3, 0.07, 0.003, 0xe8e8e8), 0.2, 1.25, 0.03); }
    else if (type === 'french') { const c = 0xf0ebe0; add(B(W, 0.32, 0.05, c), 0, 0.16); add(B(W, 0.1, 0.05, c), 0, H - 0.05); add(B(0.1, H, 0.05, c), -W / 2 + 0.05, H / 2); add(B(0.1, H, 0.05, c), W / 2 - 0.05, H / 2);   // white wood French (garden) door: 10-lite glass, brass lever
      add(B(W - 0.2, H - 0.42, 0.012, 0xa8c4cc, { op: 0.35 }), 0, 0.32 + (H - 0.42) / 2); for (let k = 1; k < 5; k++) add(B(W - 0.2, 0.035, 0.04, c), 0, 0.32 + k * (H - 0.42) / 5); add(B(0.035, H - 0.42, 0.04, c), 0, 0.32 + (H - 0.42) / 2);
      add(B(0.14, 0.03, 0.05, 0xc8a040), W / 2 - 0.16, 1.0, 0.06); }
    else if (type === 'wood' || type === 'theatre') { const c = type === 'theatre' ? 0x7a2a1e : 0x8a5a34; add(B(W, H, 0.05, c), 0, H / 2); for (const [py, ph] of [[0.35, 0.5], [1.0, 0.6], [1.68, 0.5]]) for (const px of [-0.22, 0.22]) add(B(0.32, ph, 0.02, type === 'theatre' ? 0x6a2016 : 0x7a4e2c), px * W / 0.92, py + ph / 2 - 0.1, 0.035);
      add(new THREE.Mesh(new THREE.SphereGeometry(0.035, 10, 8), new THREE.MeshBasicMaterial({ color: 0xc8a040, fog: false })), W / 2 - 0.1, 1.0, 0.06); if (type === 'wood') add(B(W * 0.7, 0.18, 0.02, 0xd8e0c8, { op: 0.5 }), 0, H - 0.2, 0.03); }
    else if (type === 'steel' || type === 'club') { const c = type === 'club' ? 0x16161a : 0x6a6e70; add(B(W, H, 0.05, c), 0, H / 2); add(B(W - 0.1, 0.25, 0.01, 0x8a8a8a), 0, 0.15, 0.03); add(B(W - 0.2, 0.05, 0.07, 0xc8c8c0), 0, 1.0, 0.06);
      for (let k = 0; k < 3; k++) add(B(0.04, 0.3 + k * 0.1, 0.005, 0x6a3a1a, { op: 0.5 }), -0.2 + k * 0.17, 0.5, 0.028); if (type === 'club') add(B(0.5, 0.08, 0.01, 0xff3a6a), 0, 1.7, 0.03); }
    buildRoom(type, W, H);
    return { W, H };
  }
  // M10b: a dim room glimpse behind the doorway (was a flat peach glow plane that filled the frame as a beige wash at ~1.6 s).
  // Kept within the wall chunk's footprint (±1.1 m, ≤2.5 m tall) so nothing pokes out into the starry void from the front.
  const RP = { glass: [0xe8e4d8, 'check', 0xfff2d8], wood: [0xa8875a, 'plank', 0xffd8a0], theatre: [0x6a1414, 'carpet', 0xffc890], club: [0x1c1424, 'plain', 0xff3a6a], steel: [0x7a7a70, 'plain', 0xe8f0ff], french: [0xd8d0b8, 'plank', 0xffe2b0] };
  const texC = {}; const ctex = (k, f) => { if (texC[k]) return texC[k]; const c = document.createElement('canvas'); c.width = c.height = 128; f(c.getContext('2d')); const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.NearestFilter; t.colorSpace = THREE.SRGBColorSpace; return texC[k] = t; };
  const floorTex = (kind) => ctex('f' + kind, (g) => { g.fillStyle = '#fff'; g.fillRect(0, 0, 128, 128);
    if (kind === 'check') { g.fillStyle = '#2a2a2a'; for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) if ((x + y) & 1) g.fillRect(x * 32, y * 32, 32, 32); }
    else if (kind === 'plank') { for (let i = 0; i < 8; i++) { { const v = 196 + (i * 37 % 44); g.fillStyle = `rgb(${v},${Math.round(v * 0.94)},${Math.round(v * 0.88)})`; } g.fillRect(i * 16, 0, 15, 128); g.fillStyle = '#9a9086'; g.fillRect(i * 16, (i * 41) % 128, 15, 1); } }
    else if (kind === 'carpet') { g.fillStyle = '#c8b070'; for (let y = 0; y < 128; y += 16) for (let x = (y / 16 & 1) * 8; x < 128; x += 16) g.fillRect(x + 6, y + 6, 4, 4); }
    else { g.fillStyle = '#d8d8d8'; for (let i = 0; i < 400; i++) g.fillRect((i * 97) % 128, (i * 61) % 128, 2, 2); } });
  const poolTex = () => ctex('pool', (g) => { const r = g.createRadialGradient(64, 64, 2, 64, 64, 64); r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(0.45, 'rgba(255,255,255,0.35)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, 128, 128); });
  const wallTex = () => ctex('wall', (g) => { const r = g.createLinearGradient(0, 0, 0, 128); r.addColorStop(0, '#606060'); r.addColorStop(0.35, '#ffffff'); r.addColorStop(0.8, '#c8c8c8'); r.addColorStop(1, '#505050'); g.fillStyle = r; g.fillRect(0, 0, 128, 128); g.fillStyle = 'rgba(0,0,0,0.35)'; g.fillRect(0, 118, 128, 10); });
  function buildRoom(type, W, H) {
    const [wc, fk, lc] = RP[type] || RP.wood, D = 6.2, RW = 2.2, RH = 2.5, z0 = -0.2, room = new THREE.Group(); doorRig.add(room);
    const mat = (o) => new THREE.MeshBasicMaterial({ fog: true, ...o });
    const fl = new THREE.Mesh(new THREE.PlaneGeometry(RW, D).rotateX(-Math.PI / 2), mat({ map: floorTex(fk).clone(), color: wc === 0xe8e4d8 ? 0xb8b4a8 : new THREE.Color(wc).multiplyScalar(0.55) })); fl.material.map.needsUpdate = true; fl.material.map.repeat.set(RW / 0.9, D / 0.9); fl.position.set(0, 0.005, z0 - D / 2); room.add(fl);
    const ce = new THREE.Mesh(new THREE.PlaneGeometry(RW, D).rotateX(Math.PI / 2), mat({ color: new THREE.Color(wc).multiplyScalar(0.35) })); ce.position.set(0, RH, z0 - D / 2); room.add(ce);
    for (const sx of [-1, 1]) { const w = new THREE.Mesh(new THREE.PlaneGeometry(D, RH).rotateY(-sx * Math.PI / 2), mat({ map: wallTex(), color: new THREE.Color(wc).multiplyScalar(0.8) })); w.position.set(sx * RW / 2, RH / 2, z0 - D / 2); room.add(w);
      const bb = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.12, D), mat({ color: new THREE.Color(wc).multiplyScalar(0.3) })); bb.position.set(sx * (RW / 2 - 0.015), 0.06, z0 - D / 2); room.add(bb); }
    const bw = new THREE.Mesh(new THREE.PlaneGeometry(RW, RH), mat({ map: wallTex(), color: wc })); bw.position.set(0, RH / 2, z0 - D); room.add(bw);
    // a second doorway at the far end (dark), so the room reads as a hall, not a box
    const dd = new THREE.Mesh(new THREE.PlaneGeometry(0.85, 2.0), mat({ color: 0x0a0806 })); dd.position.set(0.35, 1.0, z0 - D + 0.01); room.add(dd);
    for (const zz of [z0 - 1.6, z0 - 4.4]) { const lamp = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.06, 0.34), new THREE.MeshBasicMaterial({ color: lc, fog: false })); lamp.position.set(0, RH - 0.04, zz); room.add(lamp);
      const pool = new THREE.Mesh(new THREE.PlaneGeometry(2.0, 2.0).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: poolTex(), color: lc, transparent: true, opacity: 0.32, depthWrite: false, blending: THREE.AdditiveBlending, fog: true })); pool.position.set(0, 0.012, zz); room.add(pool); }
  }
  // ---- audio ----
  let AC = null; const ac = () => { try { AC ??= new (window.AudioContext || window.webkitAudioContext)(); if (AC.state === 'suspended') AC.resume?.(); return AC; } catch (e) { return null; } };
  function latch(t0 = 0) { const a = ac(); if (!a) return; const n = a.createBufferSource(), b = a.createBuffer(1, a.sampleRate * 0.08, a.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * Math.exp(-i / (a.sampleRate * 0.008)); n.buffer = b; const f = a.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 2400; f.Q.value = 3; const g = a.createGain(); g.gain.value = 0.9; n.connect(f); f.connect(g); g.connect(bus(a, 'sfx')); n.start(a.currentTime + t0); }
  function creak(t0, dur) { const a = ac(); if (!a) return; const o = a.createOscillator(), lfo = a.createOscillator(), lg = a.createGain(), f = a.createBiquadFilter(), g = a.createGain(), t = a.currentTime + t0; o.type = 'sawtooth'; o.frequency.setValueAtTime(95, t); o.frequency.linearRampToValueAtTime(140, t + dur * 0.4); o.frequency.linearRampToValueAtTime(80, t + dur);
    lfo.frequency.value = 23; lg.gain.value = 30; lfo.connect(lg); lg.connect(o.frequency); f.type = 'bandpass'; f.frequency.value = 900; f.Q.value = 6; g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.22, t + 0.15); g.gain.setValueAtTime(0.22, t + dur - 0.3); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(f); f.connect(g); g.connect(bus(a, 'sfx')); o.start(t); lfo.start(t); o.stop(t + dur + 0.05); lfo.stop(t + dur + 0.05); }
  // ---- playback ----
  const label = document.createElement('div'); label.style.cssText = 'position:fixed;left:0;right:0;bottom:9%;text-align:center;z-index:45;font-family:Questrial,sans-serif;font-size:22px;letter-spacing:4px;color:#e8f0e8;text-shadow:0 0 8px #000;opacity:0;transition:opacity .4s;pointer-events:none'; document.body.appendChild(label);
  { const cs = document.createElement('style'); cs.textContent = 'body.dtrans #prompt,body.dtrans #fuelhint,body.dtrans .iprompt{display:none!important}'; document.head.appendChild(cs); }   // m24 r3: no interact prompts during door/manhole transitions
  const prompt = document.createElement('div'); prompt.style.cssText = 'position:fixed;left:50%;top:58%;transform:translateX(-50%);z-index:22;font-family:Questrial,sans-serif;font-size:17px;color:#fff3c8;background:rgba(10,8,4,.72);border:1px solid #c8a040;padding:5px 14px;letter-spacing:1px;display:none;pointer-events:none'; document.body.appendChild(prompt);
  addEventListener('keydown', (e) => { if (st.active) { e.stopImmediatePropagation(); e.preventDefault(); return; }   // t371u: nothing skips or interrupts it
    if (e.code !== 'KeyE' || e.repeat) return; if (!api.target || window.__INV?.open) return; e.stopImmediatePropagation(); e.preventDefault(); api.use(); }, true);
  const st = { active: false, t: 0, type: 'wood', swap: null, done: null, swapped: false, plays: 0 };
  const ease = (x) => x < 0 ? 0 : x > 1 ? 1 : x * x * (3 - 2 * x);
  const api = {
    scene, cam, st, get active() { return st.active; }, DUR,
    play(type, name, swap, done) { if (st.active) return false; Object.assign(st, { active: true, t: 0, type: DOOR_TYPES.includes(type) ? type : 'wood', swap, done, swapped: false }); st.plays++; buildDoor(st.type);
      { const day = (st.type === 'manhole' || st.type === 'manhole_up') && (window.__DAY?.n ?? 0) < 0.5; dayBack.visible = day; if (day) { const [k, id] = mhKind(); dayBack.userData.setKind(k, id); } scene.background.set(day ? 0xb4bcc6 : 0x000000); scene.fog.color.set(day ? 0x9aa0a6 : 0x000000); scene.fog.far = day ? 40 : 13; scene.userData.pts.visible = !day; for (const r of scene.userData.aurM || []) r.visible = !day; }   // m24 polish 2
      label.textContent = name || ''; label.style.opacity = name ? 1 : 0;   // m34: this was stranded inside the comment above, so no door ever showed its caption
      latch(0.35); creak(0.45, 1.6); window.__DOORPLAYS = (window.__DOORPLAYS || 0) + 1; return true; },
    // fixed step from the game loop (dt seconds); always runs to the end — there is no skip (t371u)
    update(dt, aspect) {
      if (!st.active) { document.body.classList.remove('dtrans'); return; } document.body.classList.add('dtrans'); prompt.style.display = 'none'; st.t += Math.min(dt, 0.05); const t = st.t; cam.aspect = aspect || cam.aspect; cam.updateProjectionMatrix();
      scene.userData.stars.uniforms.t.value = t; for (const m of aur) m.uniforms.t.value = t + 10;
      const MH = st.type === 'manhole' || st.type === 'manhole_up';
      const open = MH ? ease((t - 0.45) / 1.2) * 2.0 : ease((t - 0.45) / 1.55) * 1.75; if (hinge && !MH) hinge.rotation.y = -open * (t < 0.42 && t > 0.33 ? 0.02 : 1);   // latch jolt then the slow swing
      if (glow) glow.material.opacity = Math.min(0.35, open * 0.25) * (1 - ease((t - 1.3) / 0.5));   // M10b: soft spill only while the leaf swings; gone before the camera reaches the doorway
      if (MH) { const down = st.type === 'manhole', hands = doorRig.userData.hands || [], RS = 0.56;
        // down: look at the cover, it swings away, step over the hole, turn to the rungs and climb down hand over hand.
        // up: climb hand over hand toward the daylight disc, the cover swings up and you look out at the street.
        if (hinge) hinge.rotation.z = down ? -ease((t - 0.35) / 0.8) * 1.9 : -ease((t - 1.1) / 0.5) * 1.9;   // m24 r4: lid fully open before the head comes up through the rim
        let y, look; const climb = down ? ease((t - 1.15) / 1.15) : ease(t / 1.95);
        if (down) { const over = ease((t - 0.85) / 0.45); y = 1.65 - 0.95 * over - 4.6 * climb; const pitch = ease((t - 0.95) / 0.45);
          cam.position.set(0, y, 0.85 * (1 - over) + 0.16 * over); look = [0, y - 2.2 * (1 - pitch) - 0.25 * pitch, -RS * pitch - 0.3 * (1 - pitch)]; }
        else { const a = ease((t - 1.45) / 0.25), up = ease((t - 1.6) / 0.45); y = -4.9 + 4.85 * climb + 1.5 * up; cam.position.set(0, y, 0.16 + 0.6 * up); look = [0, y + 0.25 * (1 - a) + 1.1 * a * (1 - up) - 0.15 * up, -RS * (1 - a) - 0.45 * a * (1 - up) - 6 * up]; }   // m24 r4: shallower glance (less inward lean on the fronts), ends a touch below level   // m24 polish 2: glance up at the open lid, then head clears the rim and levels onto the street backdrop
        cam.lookAt(look[0], look[1], look[2]);
        const inShaft = down ? t > 1.0 : t < 1.9, ph = climb * 14;
        hands.forEach((h, k) => { h.visible = false; if (!inShaft || true) return; const f = (ph + k * 0.5) % 1, yt = y - 0.2 + (k ? 0.16 : 0), rung = -0.25 - Math.max(0, Math.round((-0.25 - yt) / 0.32)) * 0.32, lift = f < 0.35 ? Math.sin(f / 0.35 * Math.PI) * 0.06 : 0;
          h.position.set(k ? 0.12 : -0.12, rung + 0.035 + lift, -RS + 0.17 + lift * 0.5); h.rotation.set(0.25, 0, k ? -0.15 : 0.15); }); }
      else { const push = ease((t - 0.85) / 1.5); cam.position.set(Math.sin(t * 0.7) * 0.06, 1.55 + Math.sin(t * 1.3) * 0.02, 4.4 - 1.1 * ease(t / 0.8) - 4.6 * push); cam.lookAt(0, 1.25 + 0.6 * ease((t - 1.6) / 1.0), -6); }
      if (!st.swapped && t >= SWAP) { st.swapped = true; try { st.swap?.(); } catch (e) { console.warn('door swap', e); } }
      if (t >= DUR) { st.active = false; document.body.classList.remove('dtrans'); label.style.opacity = 0; try { st.done?.(); } catch (e) {} }
    },
    // ---- Fallout-style interactive doors: look at one within reach → "E — Enter <name>"; E plays the transition, then the cell swap ----
    doors: [], target: null,
    addDoor(d) { api.doors.push(d); return d; },
    updateDoors(P, camera) { api.target = null; if (st.active || P.driving || window.__INV?.open || window.__MS?.blocking) { prompt.style.display = 'none'; return; }
      const f = new THREE.Vector3(); camera.getWorldDirection(f); const fx = f.x, fy = -f.z, fl = Math.hypot(fx, fy) || 1; let best = null, bs = -1;
      for (const d of api.doors) { if (d.when && !d.when()) continue; const dx = d.x - P.p.x, dy = d.y - P.p.y; if (Math.abs(dx) > 3 || Math.abs(dy) > 3) continue; const dd = Math.hypot(dx, dy); if (dd > (d.r || 2.2) || Math.abs((d.z ?? P.z) - P.z) > 1.6) continue;
        const dot = dd < 0.7 ? 1 : (dx * fx + dy * fy) / (dd * fl); if (dot < 0.45) continue; const sc = dot - dd * 0.1; if (sc > bs) { bs = sc; best = d; } }
      api.target = best; prompt.style.display = best ? 'block' : 'none'; if (best) prompt.textContent = best.prompt || `E — Enter ${best.name}`; },
    prewarm(R) { if (!R?.compileAsync) return; buildDoor('manhole'); R.compileAsync(scene, cam).catch(() => {}); },   // m24 polish 1
    use(d = api.target) { if (!d || st.active) return false; return api.play(d.type, d.title || d.name, () => d.go(), () => d.after?.()); },
    // how much to fade the door scene to black at the end (main render overlays the post fade)
    fade() { return st.active ? Math.max(0, Math.min(1, (st.t - (DUR - 0.45)) / 0.3)) : 0; },
  };
  return api;
}
