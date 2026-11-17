// M7 polish: tiny synthesized UI / mission sound set (no assets): menu move / select / back, objective ding, mission start
// sting, mission passed fanfare, mission failed drop. One lazy AudioContext, resumed on the first key/click.
import { bus } from './mix.js';
let AC = null, M = null;
function ctx() { if (!AC) { try { AC = new (window.AudioContext || window.webkitAudioContext)(); M = AC.createGain(); M.gain.value = 0.14; M.connect(bus(AC, 'sfx')); } catch (e) { return null; } } if (AC.state === 'suspended') AC.resume?.(); return AC; }
function tone(f, t0, dur, { type = 'triangle', g = 1, f2 = null, att = 0.006, q = null } = {}) { const a = ctx(); if (!a) return; const t = a.currentTime + t0, o = a.createOscillator(), e = a.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + dur);
  e.gain.setValueAtTime(0.0001, t); e.gain.exponentialRampToValueAtTime(g, t + att); e.gain.exponentialRampToValueAtTime(0.0001, t + dur); let n = o; if (q) { const lp = a.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = q; o.connect(lp); n = lp; } n.connect(e); e.connect(M); o.start(t); o.stop(t + dur + 0.05); }
export const SFX = {
  move() { tone(880, 0, 0.05, { type: 'square', g: 0.25, q: 2400 }); },
  select() { tone(660, 0, 0.07, { type: 'square', g: 0.3, q: 2600 }); tone(990, 0.06, 0.12, { type: 'square', g: 0.3, q: 2600 }); },
  back() { tone(520, 0, 0.08, { type: 'square', g: 0.28, q: 2000, f2: 360 }); },
  obj() { tone(1175, 0, 0.18, { g: 0.5 }); tone(1568, 0.09, 0.3, { g: 0.45 }); },
  start() { for (const [f, d] of [[196, 0], [247, 0.0], [294, 0]]) tone(f, d, 1.4, { type: 'sawtooth', g: 0.18, q: 900, att: 0.08 }); tone(98, 0, 1.6, { type: 'sine', g: 0.5, att: 0.02 }); tone(392, 0.35, 0.9, { g: 0.3, att: 0.05 }); },
  pass() { [523, 659, 784, 1047].forEach((f, i) => tone(f, i * 0.11, 0.5 + (i === 3 ? 0.9 : 0), { type: 'square', g: 0.22, q: 3200 })); tone(131, 0, 1.6, { type: 'triangle', g: 0.4 }); tone(262, 0.44, 1.2, { type: 'triangle', g: 0.3 }); },
  fail() { tone(392, 0, 0.35, { type: 'sawtooth', g: 0.25, q: 1400 }); tone(370, 0.3, 0.35, { type: 'sawtooth', g: 0.25, q: 1300 }); tone(330, 0.6, 1.3, { type: 'sawtooth', g: 0.28, q: 1100, f2: 220 }); tone(82, 0.6, 1.4, { type: 'sine', g: 0.55 }); },
};
window.__SFX = SFX;
// t367u weapon condition / Pip-Boy sounds
window.__sfxClick = () => tone(2400, 0, 0.03, { type: 'square', g: 0.35, q: 5000 });                                   // dry fire / jam
window.__sfxBreak = () => { tone(180, 0, 0.25, { type: 'sawtooth', g: 0.4, q: 900, f2: 70 }); tone(1900, 0.02, 0.06, { type: 'square', g: 0.3 }); };
window.__sfxRepair = () => { tone(1400, 0, 0.05, { type: 'square', g: 0.3, q: 3000 }); tone(900, 0.08, 0.05, { type: 'square', g: 0.3, q: 3000 }); tone(1600, 0.18, 0.12, { type: 'triangle', g: 0.35 }); };
window.__sfxPip = (on) => { tone(on ? 1200 : 700, 0, 0.05, { type: 'square', g: 0.22, q: 2600 }); tone(on ? 1800 : 450, 0.05, 0.07, { type: 'square', g: 0.2, q: 2600 }); };
window.__sfxBuy = () => SFX.obj();
window.__sfxSlide = () => tone(240, 0, 0.45, { type: 'sawtooth', g: 0.12, q: 600, f2: 90 });
