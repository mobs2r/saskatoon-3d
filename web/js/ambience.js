// m27 (user t424u: Rockstar / Dead Rising ambience): a procedural city soundscape on the 'amb' mix bus (no audio assets).
// Layers, all distance/pan-aware against the camera:
//  - wind bed with gusts (+ a thin whistle in the strong ones); a distant city rumble; the odd far car pass
//  - crowd groans layered by how many of the dead are near (life.js -> window.__ZDENS) + the bridge hordes
//  - distant sirens, dogs (more at night), late-autumn birds by day (crows, chickadees), a far-off emergency PA
//  - music bleeding out of shop doorways (muffled, gone a few metres from the door), river lapping near the water,
//    wind chimes on residential porches, a fluorescent buzz on the 8th St commercial strip
// Everything ducks inside interiors / door transitions. Starts on the first key or click (browser autoplay rule).
import { bus } from './mix.js';

export function buildAmbience({ S, player: P, camera, life }) {
  let A = null, out = null, noiseBuf = null; const L = {};
  const east = (x, y) => x > -165;
  // music sources: commercial buildings (scene.json) — a hash picks which still have a generator and a radio on
  const hs = (n) => { const s = Math.sin(n * 91.7 + 13.1) * 43758.5453; return s - Math.floor(s); };
  const SHOPS = []; for (const b of S.buildings || []) { if (b.k !== 'commercial' || !b.f?.length) continue; let cx = 0, cy = 0; for (const [x, y] of b.f) { cx += x; cy += y; } cx /= b.f.length; cy /= b.f.length; if (hs(b.id || cx) < 0.45) { let r = 0; for (const [x, y] of b.f) r = Math.max(r, Math.hypot(x - cx, y - cy)); SHOPS.push({ x: cx, y: cy, r, style: Math.floor(hs((b.id || cx) + 7) * 3) }); } }
  const WATER = (S.water || []).flatMap(w => w.o || []);
  const nearWater = (x, y) => { let d = 1e9; for (let i = 0; i < WATER.length; i += 2) { const p = WATER[i]; const e = Math.hypot(p[0] - x, p[1] - y); if (e < d) d = e; } return d; };
  function init() {
    if (A) return; try { A = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { return; }
    out = A.createGain(); out.gain.value = 0.9; out.connect(bus(A, 'amb'));
    noiseBuf = A.createBuffer(1, A.sampleRate * 3, A.sampleRate); const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    const noise = () => { const n = A.createBufferSource(); n.buffer = noiseBuf; n.loop = true; n.loopStart = Math.random(); n.start(); return n; };
    const chain = (src, ...nodes) => { let c = src; for (const n of nodes) { c.connect(n); c = n; } return c; };
    const bp = (f, q) => { const b = A.createBiquadFilter(); b.type = 'bandpass'; b.frequency.value = f; b.Q.value = q; return b; }, lp = (f) => { const b = A.createBiquadFilter(); b.type = 'lowpass'; b.frequency.value = f; return b; };
    const gain = (v) => { const g = A.createGain(); g.gain.value = v; return g; };
    // beds
    L.wind = gain(0); chain(noise(), bp(420, 0.5), L.wind, out); L.whistle = gain(0); L.whF = bp(1500, 9); chain(noise(), L.whF, L.whistle, out);
    L.rumble = gain(0); chain(noise(), lp(140), L.rumble, out);
    L.water = gain(0); L.waterF = lp(600); chain(noise(), L.waterF, L.water, out);
    L.buzz = gain(0); { const o = A.createOscillator(); o.type = 'sawtooth'; o.frequency.value = 120; o.start(); chain(o, bp(240, 3), L.buzz, out); }
    // groan bed: 4 detuned throat voices through a vowel formant
    L.groan = gain(0); const gf = bp(520, 2.5), gf2 = bp(950, 4); gf.connect(L.groan); gf2.connect(L.groan); L.groan.connect(out); L.gv = [];
    for (let i = 0; i < 4; i++) { const o = A.createOscillator(); o.type = 'sawtooth'; o.frequency.value = 68 + i * 13; const g = gain(0.25); o.connect(g); g.connect(gf); g.connect(gf2); o.start(); L.gv.push({ o, g, ph: Math.random() * 6 }); }
    // music bleed: a muffled little loop (bass + chord stabs + hat) scheduled bar by bar
    L.music = gain(0); L.musicF = lp(700); L.musicF.connect(L.music); L.music.connect(out); L.nextBar = A.currentTime + 0.1; L.bar = 0;
  }
  ['keydown', 'pointerdown', 'mousedown'].forEach(ev => addEventListener(ev, () => { init(); if (A?.state === 'suspended') A.resume?.(); }, { passive: true }));
  // ---- one-shots ----
  const panner = (x, y) => { const p = A.createStereoPanner(); const dx = x - P.p.x, dy = y - P.p.y; const cy = camYaw(); const a = Math.atan2(dy, dx) - cy; p.pan.value = Math.max(-1, Math.min(1, -Math.sin(a))); return p; };
  const camYaw = () => { const v = camera.getWorldDirection(new camera.position.constructor()); return Math.atan2(-v.z, v.x); };
  function env(g, t, a, peak, hold, rel) { g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(peak, t + a); g.gain.setValueAtTime(peak, t + a + hold); g.gain.exponentialRampToValueAtTime(0.0001, t + a + hold + rel); }
  function osc(type, f, t, dur, dest) { const o = A.createOscillator(); o.type = type; o.frequency.setValueAtTime(f, t); o.connect(dest); o.start(t); o.stop(t + dur + 0.05); return o; }
  function nburst(t, dur, f, q, dest) { const n = A.createBufferSource(); n.buffer = noiseBuf; const b = A.createBiquadFilter(); b.type = 'bandpass'; b.frequency.value = f; b.Q.value = q; n.connect(b); b.connect(dest); n.start(t, Math.random() * 2); n.stop(t + dur + 0.05); return b; }
  function at(x, y, vol) { const g = A.createGain(); const p = panner(x, y); g.connect(p); p.connect(out); g.gain.value = vol; return g; }
  const rnd = (a, b) => a + Math.random() * (b - a), far = (r0, r1) => { const a = Math.random() * 6.28, r = rnd(r0, r1); return [P.p.x + Math.cos(a) * r, P.p.y + Math.sin(a) * r]; };
  const SFX = {
    siren() { const t = A.currentTime + 0.05, [x, y] = far(300, 700), dst = at(x, y, 1), g = A.createGain(), f = lp(1400), dur = rnd(5, 9); g.connect(f); f.connect(dst); env(g, t, 1.5, 0.05, dur - 3, 1.5);
      const o = osc('sawtooth', 700, t, dur, g); for (let k = 0; k < dur; k += 1.6) { o.frequency.linearRampToValueAtTime(1250, t + k + 0.8); o.frequency.linearRampToValueAtTime(700, t + k + 1.6); } },
    dog() { const [x, y] = far(40, 160), dst = at(x, y, 1), n = 2 + Math.floor(Math.random() * 3), base = rnd(240, 420); for (let i = 0; i < n; i++) { const t = A.currentTime + 0.05 + i * rnd(0.28, 0.45), g = A.createGain(); g.connect(dst); env(g, t, 0.01, 0.07, 0.05, 0.08);
      const o = osc('square', base, t, 0.15, bp(base * 2.2, 3)); o.frequency.exponentialRampToValueAtTime(base * 0.6, t + 0.14); o.disconnect(); const f = bp(base * 2.4, 2.5); o.connect(f); f.connect(g); nburst(t, 0.1, 900, 2, g); } },
    crow() { const [x, y] = far(20, 90), dst = at(x, y, 1), n = 2 + Math.floor(Math.random() * 2); for (let i = 0; i < n; i++) { const t = A.currentTime + 0.05 + i * 0.42, g = A.createGain(); const f = bp(1300, 3); f.connect(g); g.connect(dst); env(g, t, 0.02, 0.05, 0.12, 0.12);
      const o = osc('sawtooth', 620, t, 0.3, f); o.frequency.exponentialRampToValueAtTime(430, t + 0.28); } },
    chickadee() { const [x, y] = far(10, 50), dst = at(x, y, 1), t = A.currentTime + 0.05; for (const [f0, dt, d] of [[3950, 0, 0.32], [3300, 0.42, 0.28]]) { const g = A.createGain(); g.connect(dst); env(g, t + dt, 0.03, 0.018, d - 0.1, 0.07); osc('sine', f0, t + dt, d, g); } },
    carPass() { const [x, y] = far(80, 250), dst = at(x, y, 1), t = A.currentTime + 0.05, g = A.createGain(), f = bp(300, 1.2); g.connect(dst); f.connect(g); env(g, t, 1.6, 0.06, 0.3, 1.8); f.frequency.setValueAtTime(260, t); f.frequency.linearRampToValueAtTime(820, t + 1.7); f.frequency.linearRampToValueAtTime(240, t + 3.6); nburst(t, 3.8, 300, 0.7, g).disconnect(); const n = A.createBufferSource(); n.buffer = noiseBuf; n.connect(f); n.start(t); n.stop(t + 3.9); },
    pa() { const [x, y] = far(250, 600), dst = at(x, y, 1), t = A.currentTime + 0.05, lpf = lp(1800), dly = A.createDelay(1), fb = A.createGain(); fb.gain.value = 0.35; dly.delayTime.value = 0.32; lpf.connect(dst); lpf.connect(dly); dly.connect(fb); fb.connect(dly); dly.connect(dst);
      const g = A.createGain(); g.connect(lpf); env(g, t, 0.05, 0.035, 1.4, 0.2); osc('sine', 853, t, 1.7, g); osc('sine', 960, t, 1.7, g);   // attention tone, then a muffled voice
      for (let i = 0; i < 14; i++) { const ts = t + 2.0 + i * rnd(0.16, 0.3), gv = A.createGain(); gv.connect(lpf); env(gv, ts, 0.02, 0.03, 0.08, 0.06); const o = osc('sawtooth', rnd(150, 190), ts, 0.2, bp(rnd(500, 1100), 4)); o.disconnect(); const f = bp(rnd(500, 1100), 4); o.connect(f); f.connect(gv); } },
    chime() { const [x, y] = far(8, 30), dst = at(x, y, 1), t = A.currentTime + 0.05, notes = [1046, 1318, 1568, 1760, 2093]; for (let i = 0; i < 3 + Math.floor(Math.random() * 3); i++) { const ts = t + i * rnd(0.15, 0.5), g = A.createGain(); g.connect(dst); env(g, ts, 0.005, 0.012, 0.02, 1.6); osc('sine', notes[Math.floor(Math.random() * notes.length)], ts, 1.8, g); } },
  };
  const next = { siren: 30, dog: 12, crow: 6, chickadee: 9, carPass: 18, pa: 70, chime: 14 };
  const MUS = [[[110, 165, 220], [98, 147, 196], [131, 196, 262], [123, 185, 247]], [[82, 123, 165], [110, 165, 220], [73, 110, 147], [98, 147, 196]], [[147, 220, 294], [131, 196, 262], [110, 165, 220], [123, 185, 247]]];
  function musicBar(style) { const t = L.nextBar, beat = 0.48, ch = MUS[style][L.bar % 4]; L.bar++; L.nextBar = t + beat * 4;
    for (let b = 0; b < 4; b++) { const tb = t + b * beat; const g = A.createGain(); g.connect(L.musicF); env(g, tb, 0.01, 0.16, 0.12, 0.25); osc('triangle', ch[0] / 2, tb, 0.4, g);
      if (b % 2) { const g2 = A.createGain(); g2.connect(L.musicF); env(g2, tb, 0.01, 0.05, 0.1, 0.2); for (const f of ch) osc('square', f, tb, 0.32, g2); }
      const gh = A.createGain(); gh.connect(L.musicF); env(gh, tb + beat / 2, 0.003, 0.03, 0.01, 0.05); nburst(tb + beat / 2, 0.06, 7000, 1, gh); } }
  const api = {
    get ctx() { return A; }, shops: SHOPS.length, stats: {},
    update(dt) {
      if (!A || A.state !== 'running') return; const t = A.currentTime, n = window.__DAY?.n ?? 0, inside = !!(window.__INT?.inside || window.__PH?.state?.inside || document.body.classList.contains('dtrans') || window.__RIDING === 'subway');
      const k = (v, g, tc = 0.4) => g.gain.setTargetAtTime(v, t, tc); const duck = inside ? 0.15 : 1;
      // wind gusts
      this.g1 = (this.g1 || 0) + dt; const gust = Math.max(0, Math.sin(this.g1 * 0.21) * 0.6 + Math.sin(this.g1 * 0.53 + 1) * 0.4); window.__WIND = 0.35 + gust * 0.9;
      k((0.035 + gust * 0.07) * duck, L.wind, 0.8); k(gust > 0.7 ? (gust - 0.7) * 0.05 * duck : 0, L.whistle, 0.6); L.whF.frequency.setTargetAtTime(1300 + gust * 900, t, 0.5);
      k(0.03 * duck, L.rumble, 1);
      // groans by density
      const Z = window.__ZDENS || { n: 0, near: 0 }, gz = Math.min(1, Z.n / 12) * 0.05 + Math.min(1, Z.near / 4) * 0.035 + (Z.hordes ? 0.06 : 0); k(gz * (inside ? 0.3 : 1), L.groan, 0.7);
      for (const v of L.gv) { v.ph += dt * (0.3 + Math.random() * 0.2); v.o.frequency.setTargetAtTime(62 + Math.sin(v.ph) * 10 + Math.random() * 6, t, 0.3); v.g.gain.setTargetAtTime(0.15 + 0.2 * Math.max(0, Math.sin(v.ph * 1.7)), t, 0.2); }
      // shop music bleed (nearest live shop door)
      let md = 1e9, ms = null; for (const s of SHOPS) { const d = Math.hypot(s.x - P.p.x, s.y - P.p.y) - s.r; if (d < md) { md = d; ms = s; } }
      const mv = ms && md < 14 ? (1 - Math.max(0, md) / 14) * 0.5 : 0; k(mv * duck, L.music, 0.5); L.musicF.frequency.setTargetAtTime(md < 1 ? 1400 : 650, t, 0.4); if (mv > 0.01 && L.nextBar < t + 0.3) musicBar(ms.style); else if (L.nextBar < t) L.nextBar = t + 0.1;
      // water + strip buzz
      this.wt = (this.wt || 0) - dt; if (this.wt <= 0) { this.wt = 1; this.wd = nearWater(P.p.x, P.p.y); this.strip = east(P.p.x, P.p.y) && Math.abs(P.p.y + 70) < 25 && P.p.x > 250 && P.p.x < 2300; }
      const wv = this.wd < 60 ? (1 - this.wd / 60) * 0.06 : 0; k(wv * (0.6 + 0.4 * Math.sin(t * 0.7)) * duck, L.water, 0.3); k(this.strip && n > 0.4 ? 0.006 * duck : 0, L.buzz, 1);
      // one-shots on timers (scaled by time of day / area)
      if (inside) return;
      for (const key of Object.keys(next)) { next[key] -= dt; if (next[key] > 0) continue;
        const day = n < 0.35, gap = { siren: [45, 120], dog: n > 0.5 ? [8, 25] : [18, 50], crow: [7, 22], chickadee: [10, 28], carPass: [15, 40], pa: [90, 200], chime: [12, 30] }[key]; next[key] = rnd(gap[0], gap[1]);
        if ((key === 'crow' || key === 'chickadee') && !day) continue; if (key === 'chime' && (this.strip || Z.n > 6)) continue;
        try { SFX[key](); this.stats[key] = (this.stats[key] || 0) + 1; } catch (e) {} }
    },
  };
  window.__AMB = api; return api;
}
