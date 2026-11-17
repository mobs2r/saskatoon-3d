// M7d audio mix: one set of volume buses shared by every AudioContext in the game (radio, dialogue voices, guns, UI, anomalies,
// clowns, the train horn, the club). Each module routes its output through bus(ctx, name) instead of ctx.destination.
// Levels persist in localStorage; the music bus ducks under dialogue, the mission title card and the pause menu.
const KEY = 'exhibit_mix_v1';
export const BUSES = [['master', 'Master'], ['music', 'Radio & Music'], ['sfx', 'Effects'], ['voice', 'Voices'], ['amb', 'Ambience']];
const DEF = { master: 0.9, music: 0.8, sfx: 0.9, voice: 1.0, amb: 0.8 };
let L = { ...DEF }; try { Object.assign(L, JSON.parse(localStorage.getItem(KEY) || '{}')); } catch (e) {}
const nodes = [];   // {ctx, name, g}
let duck = 1, duckT = 1;
const val = (name) => (L.master ?? 1) * (L[name] ?? 1) * (name === 'music' ? duck : 1);
function apply(n, ramp = 0.08) { try { const t = n.ctx.currentTime; n.g.gain.cancelScheduledValues(t); n.g.gain.setTargetAtTime(val(n.name), t, ramp); } catch (e) {} }
// M8d: one gentle bus compressor + brick-wall-ish limiter per context so gunfire + horn + radio never clip or pump
const masters = new Map();
function master(ctx) { let m = masters.get(ctx); if (m) return m;
  try { const c = ctx.createDynamicsCompressor(); c.threshold.value = -18; c.knee.value = 12; c.ratio.value = 3; c.attack.value = 0.006; c.release.value = 0.25;
    const l = ctx.createDynamicsCompressor(); l.threshold.value = -3; l.knee.value = 0; l.ratio.value = 20; l.attack.value = 0.001; l.release.value = 0.08;
    c.connect(l); l.connect(ctx.destination); m = c; } catch (e) { m = ctx.destination; }
  masters.set(ctx, m); return m; }
export function bus(ctx, name = 'sfx') {
  let n = nodes.find(q => q.ctx === ctx && q.name === name);
  if (!n) { const g = ctx.createGain(); g.gain.value = val(name); g.connect(master(ctx)); n = { ctx, name, g }; nodes.push(n); }
  return n.g;
}
export const MIX = {
  get: (k) => L[k] ?? DEF[k], levels: () => ({ ...L }),
  set(k, v) { L[k] = Math.max(0, Math.min(1, v)); try { localStorage.setItem(KEY, JSON.stringify(L)); } catch (e) {} for (const n of nodes) apply(n, 0.03); },
  reset() { L = { ...DEF }; try { localStorage.removeItem(KEY); } catch (e) {} for (const n of nodes) apply(n, 0.03); },
  get duck() { return duck; }, nodes,
};
// ducking: dialogue on screen / mission title card / paused → music to 35 %
setInterval(() => { const G = window.__G, talking = !!G?.MS?.dlg?.active, card = !!document.querySelector('.mcard'), paused = !!G?.player?.paused && !window.__TITLE;
  duckT = talking || card ? 0.35 : paused ? 0.55 : 1; if (Math.abs(duckT - duck) > 0.01) { duck = duckT; for (const n of nodes) if (n.name === 'music') apply(n, 0.25); } }, 120);
window.__MIX = MIX;
