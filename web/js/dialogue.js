// Babble dialogue: real readable English typed out, each letter/syllable voiced by a procedural WebAudio "blerb" (no voice acting).
// Voice profile: { pitch Hz, speed chars/s, wave, vary (0..1 random pitch spread), formant Hz (band-pass colour), gain }.
// Punctuation: pauses on , ; : . ! ?  —  '!' sentences are louder/higher, '?' rises in pitch toward the end of the sentence.
import { bus } from './mix.js';
export const VOICES = {
  vlad: { name: 'Vlad Norton', pitch: 118, speed: 19, wave: 'triangle', vary: 0.05, formant: 600, gain: 0.12 },   // flat, tired, proud
  darlene: { name: 'Darlene Kowalchuk', pitch: 330, speed: 34, wave: 'triangle', vary: 0.18, formant: 1400, gain: 0.16 },
  walt: { name: 'Walt Bzdel', pitch: 150, speed: 24, wave: 'sawtooth', vary: 0.1, formant: 700, gain: 0.11 },
  peter: { name: 'Peter Frost', pitch: 96, speed: 20, wave: 'triangle', vary: 0.08, formant: 520, gain: 0.12 },
  zara: { name: 'Zara Asiimov', pitch: 255, speed: 21, wave: 'triangle', vary: 0.22, formant: 1350, gain: 0.1 },
  lyle: { name: 'Vito Lyle',   /* DEFERRED: Vito 'Mister' Lyle, Italian-American outlier, Omerta smuggling boss at the Exhibition (later update) */ pitch: 150, speed: 22, wave: 'sawtooth', vary: 0.3, formant: 900, gain: 0.1 },
  guild: { name: 'The Omerta', pitch: 210, speed: 30, wave: 'square', vary: 0.25, formant: 1100, gain: 0.08 },
  ron: { name: 'Ron Kowalchuk', pitch: 128, speed: 26, wave: 'sawtooth', vary: 0.12, formant: 640, gain: 0.11 },
  kid: { name: 'Tyson', pitch: 470, speed: 42, wave: 'square', vary: 0.28, formant: 2000, gain: 0.08 },
  player: { name: 'You', pitch: 210, speed: 30, wave: 'triangle', vary: 0.12, formant: 1000, gain: 0.13 },
  hermit: { name: 'The Swordsman', pitch: 92, speed: 15, wave: 'triangle', vary: 0.04, formant: 480, gain: 0.13 },   // t364u: slow, hollow
  hermit_laugh: { name: 'The Swordsman', pitch: 150, speed: 34, wave: 'sawtooth', vary: 0.55, formant: 900, gain: 0.12 },   // cackling blerbs
  radio: { name: 'CKUK 650 (radio)', pitch: 240, speed: 38, wave: 'square', vary: 0.06, formant: 1800, gain: 0.06 },
};
let ctx = null;
const AC = () => (ctx ||= new (window.AudioContext || window.webkitAudioContext)());
export function blip(v, opts = {}) {
  const a = AC(), t = a.currentTime, o = a.createOscillator(), g = a.createGain(), f = a.createBiquadFilter();
  const p = v.pitch * (1 + (Math.random() * 2 - 1) * v.vary) * (opts.mul || 1);
  o.type = v.wave; o.frequency.setValueAtTime(p, t); o.frequency.exponentialRampToValueAtTime(p * (opts.rise ? 1.25 : 0.86), t + 0.07);
  f.type = 'bandpass'; f.frequency.value = v.formant * (0.8 + Math.random() * 0.4); f.Q.value = 1.4;
  const gn = Math.min(0.9, v.gain * 2.8 * (opts.loud ? 1.6 : 1));   // M8d: +9 dB, voices sat ~12 dB under the radio
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(gn, t + 0.008); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.075);
  o.connect(f); f.connect(g); g.connect(bus(a, 'voice')); o.start(t); o.stop(t + 0.09);
}
export class Dialogue {
  constructor() {
    const el = this.el = document.createElement('div'); el.id = 'dlg';
    el.innerHTML = '<div class="who"></div><div class="txt"></div><div class="nxt">SPACE / CLICK ▸</div>';
    document.body.appendChild(el); this.active = false; this.q = []; this.onDone = null;
    const adv = (e) => { if (!this.active) return; e.preventDefault(); e.stopImmediatePropagation(); this.advance(); };
    window.addEventListener('keydown', (e) => { if (this.active && (e.code === 'Space' || e.code === 'Enter')) adv(e); else if (this.active && !['Escape', 'KeyP'].includes(e.code)) e.stopImmediatePropagation(); }, true);
    window.addEventListener('mousedown', adv, true);
  }
  play(lines, onDone) { this.q = lines.slice(); this.onDone = onDone; this.active = true; this.el.style.display = 'block'; this.next(); }
  next() {
    const L = this.q.shift(); if (!L) { this.active = false; this.el.style.display = 'none'; const d = this.onDone; this.onDone = null; d && d(); return; }
    const v = VOICES[L[0]] || VOICES.player; this.v = v; this.text = L[1]; this.i = 0; this.wait = 0.25; this.syl = 0;
    this.el.querySelector('.who').textContent = L[2] || v.name;   // optional per-line speaker name (named NPCs sharing a voice)
    this.el.querySelector('.txt').textContent = ''; this.el.querySelector('.nxt').style.opacity = 0;
  }
  advance() { if (this.i < this.text.length) { this.i = this.text.length; this.el.querySelector('.txt').textContent = this.text; this.el.querySelector('.nxt').style.opacity = 1; } else this.next(); }
  update(dt) {
    if (!this.active || this.i >= this.text.length) return;
    this.wait -= dt;
    while (this.wait <= 0 && this.i < this.text.length) {
      const ch = this.text[this.i++]; this.el.querySelector('.txt').textContent = this.text.slice(0, this.i);
      // sentence context: find the end punctuation of the current sentence
      const rest = this.text.slice(this.i - 1), m = rest.match(/[.!?]/), end = m ? m[0] : '.', toEnd = m ? m.index : rest.length;
      if (/[a-z0-9]/i.test(ch)) {
        // one blerb per syllable-ish (vowel groups + every other consonant run), so speech has rhythm instead of machine-gun clicks
        const vowel = /[aeiouy]/i.test(ch); if (vowel || this.syl++ % 2 === 0) blip(this.v, { loud: end === '!', mul: end === '!' ? 1.15 : end === '?' ? 1 + Math.max(0, 0.35 - toEnd * 0.03) : 1, rise: end === '?' && toEnd < 6 });
        if (vowel) this.syl = 0;
      }
      this.wait += 1 / this.v.speed + (/[,;:]/.test(ch) ? 0.16 : /[.!?]/.test(ch) ? 0.38 : ch === '—' ? 0.22 : 0);
    }
    if (this.i >= this.text.length) this.el.querySelector('.nxt').style.opacity = 1;
  }
}

// one-shot sound effects (procedural): 'shot' (rifle crack), 'thud' (stick hit), 'moan' (low groan), 'buy' (till ding)
// M8d level trims from tools/audiolevels.mjs (shots were 16 dB under the ice splash, moans inaudible, horns harsh)
const KTRIM = { shot: 2.0, moan: 2.0, splash: 0.45, honk: 0.5, laser: 0.8, buy: 0.7 };
export function sfx(kind, vol = 1) {
  vol *= KTRIM[kind] ?? 1;
  try {
    const a = AC(), t = a.currentTime, g = a.createGain(); g.connect(bus(a, 'sfx'));
    if (kind === 'shot' || kind === 'thud') {
      const n = a.sampleRate * (kind === 'shot' ? 0.35 : 0.12), buf = a.createBuffer(1, n, a.sampleRate), d = buf.getChannelData(0);
      for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, kind === 'shot' ? 5 : 2);
      const s = a.createBufferSource(), f = a.createBiquadFilter(); s.buffer = buf; f.type = 'lowpass'; f.frequency.value = kind === 'shot' ? 2600 : 600;
      s.connect(f); f.connect(g); g.gain.value = (kind === 'shot' ? 0.35 : 0.5) * vol; s.start(t);
    } else if (kind === 'moan') {
      const o = a.createOscillator(), f = a.createBiquadFilter(); o.type = 'sawtooth'; const p = 70 + Math.random() * 40;
      o.frequency.setValueAtTime(p, t); o.frequency.linearRampToValueAtTime(p * 0.7, t + 1.2); f.type = 'bandpass'; f.frequency.value = 400; f.Q.value = 3;
      o.connect(f); f.connect(g); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.05 * vol, t + 0.3); g.gain.exponentialRampToValueAtTime(0.0001, t + 1.3); o.start(t); o.stop(t + 1.4);
    } else if (kind === 'laser') { // Guild laser: a fast downward square chirp
      const o = a.createOscillator(); o.type = 'square'; o.frequency.setValueAtTime(2400, t); o.frequency.exponentialRampToValueAtTime(260, t + 0.16); o.connect(g); g.gain.setValueAtTime(0.09 * vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.18); o.start(t); o.stop(t + 0.2);
    } else if (kind === 'splash') {   // ice crack + plunge: noise burst through a falling band-pass
      const n = a.sampleRate * 0.9, buf = a.createBuffer(1, n, a.sampleRate), d = buf.getChannelData(0); for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, 2.5) * (i < 900 ? 2 : 1);
      const s = a.createBufferSource(), f = a.createBiquadFilter(); s.buffer = buf; f.type = 'bandpass'; f.Q.value = 0.8; f.frequency.setValueAtTime(2400, t); f.frequency.exponentialRampToValueAtTime(260, t + 0.8); s.connect(f); f.connect(g); g.gain.value = 0.5 * vol; s.start(t);
    } else if (kind === 'honk') {   // two-tone car horn
      for (const fr of [420, 520]) { const o = a.createOscillator(), f = a.createBiquadFilter(); o.type = 'square'; o.frequency.value = fr; f.type = 'lowpass'; f.frequency.value = 1400; o.connect(f); f.connect(g); o.start(t); o.stop(t + 0.45); }
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.06 * vol, t + 0.02); g.gain.setValueAtTime(0.06 * vol, t + 0.38); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.45);
    } else if (kind === 'buy') {
      for (const [k, fr] of [[0, 1320], [0.09, 1760]]) { const o = a.createOscillator(), gg = a.createGain(); o.type = 'triangle'; o.frequency.value = fr; o.connect(gg); gg.connect(bus(a, 'voice'));
        gg.gain.setValueAtTime(0.0001, t + k); gg.gain.exponentialRampToValueAtTime(0.12, t + k + 0.01); gg.gain.exponentialRampToValueAtTime(0.0001, t + k + 0.3); o.start(t + k); o.stop(t + k + 0.32); }
    }
  } catch { }
}
