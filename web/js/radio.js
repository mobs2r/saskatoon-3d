// CAR RADIO — N (or gamepad D-pad →) cycles stations while driving; the station name pops on the HUD (GTA-style, Questrial).
// Music is mostly Klaus Veen. Only one Klaus track exists on the box (trailer/audavillage.wav → audio/klaus_audavillage.ogg), so
// "CKLV 107.7 Klaus FM" plays it (random start, looped); the talk station is synthesized prairie AM static. Bass drives the
// meme "bass-bounce" hop of the car body (vehicle.js reads RADIO.bounce()).
import { bus } from './mix.js';
const STATIONS = [
  { id: 'off', name: 'RADIO OFF' },
  { id: 'klaus', name: 'CKLV 107.7 · KLAUS FM', sub: 'Klaus Veen — "audavillage"', src: 'audio/klaus_audavillage.ogg' },
  { id: 'am', name: 'CJAM 650 · PRAIRIE TALK', sub: '"...stay indoors... Kestrel advises..."', synth: 'static' },
];
export function buildRadio({ input }) {   // DR T-6: els = one audio element per station, so mod stations with their own src work
  const els = {}; let AC = null, gain = null, an = null, buf = new Uint8Array(64), el = null, src = null, st = 1, on = false, noise = null, pop = null, popT = 0, padPrev = false;
  const ensure = () => { if (AC) return; AC = new (window.AudioContext || window.webkitAudioContext)(); gain = AC.createGain(); gain.gain.value = 0.55; an = AC.createAnalyser(); an.fftSize = 128; gain.connect(an); an.connect(bus(AC, 'music')); };
  const hud = (t, sub) => { if (!pop) { pop = document.createElement('div'); pop.style.cssText = 'position:fixed;top:9vh;left:50%;transform:translateX(-50%);z-index:9;font:400 26px Questrial,sans-serif;letter-spacing:.12em;color:#f0e8d0;text-shadow:2px 2px 0 #000,0 0 12px rgba(0,0,0,.6);text-align:center;pointer-events:none'; document.body.appendChild(pop); }
    pop.innerHTML = `${t}${sub ? `<div style="font-size:14px;letter-spacing:.2em;color:#bfb6a0;margin-top:4px">${sub}</div>` : ''}`; pop.style.display = 'block'; popT = 2.6; };
  function stop() { if (el) { el.pause(); } if (noise) { try { noise.stop(); } catch {} noise = null; } }
  function play() { stop(); const S = STATIONS[st]; if (!on || S.id === 'off') return; ensure(); AC.resume?.();
    if (S.src) { el = els[S.id]; if (!el) { el = els[S.id] = new Audio(S.src); el.loop = true; el.crossOrigin = 'anonymous'; src = AC.createMediaElementSource(el); src.connect(gain); } if (!el._started) { el.addEventListener('loadedmetadata', () => { el.currentTime = Math.random() * Math.max(0, el.duration - 30); }, { once: true }); el._started = true; } el.play().catch(() => {}); }
    else { const n = AC.createBuffer(1, AC.sampleRate * 2, AC.sampleRate), d = n.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * 0.12 * (0.6 + 0.4 * Math.sin(i / 900)); noise = AC.createBufferSource(); noise.buffer = n; noise.loop = true; const f = AC.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 1200; noise.connect(f); f.connect(gain); noise.start(); } }
  const next = () => { st = (st + 1) % STATIONS.length; hud(STATIONS[st].name, STATIONS[st].sub); play(); };
  addEventListener('keydown', (e) => { if (e.code === 'KeyN' && on && !e.repeat) { next(); e.preventDefault(); } });
  const api = { STATIONS, get station() { return STATIONS[st]; },
    carOn(v) { on = v; if (v) { hud(STATIONS[st].name, STATIONS[st].sub); play(); } else { stop(); popT = 0; if (pop) pop.style.display = 'none'; } },   // m24 r3: station title goes with you out of the car
    bounce() { if (!on || !an || STATIONS[st].id !== 'klaus' || !el || el.paused) return 0; an.getByteFrequencyData(buf); const lo = (buf[1] + buf[2] + buf[3]) / 765; return Math.max(0, lo - 0.55) * 2.2; },
    update(dt) { if (popT > 0 && (popT -= dt) <= 0 && pop) pop.style.display = 'none';
      for (const g of navigator.getGamepads?.() || []) { if (!g) continue; const p = !!g.buttons[15]?.pressed; if (p && !padPrev && on) next(); padPrev = p; break; } } };
  return api;
}
