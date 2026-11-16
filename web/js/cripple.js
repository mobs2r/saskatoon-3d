// Player injuries (M3), Fallout-style: four limbs with their own condition (0–100). Bites, gunshots and long falls wear a limb
// down; at 0 it is CRIPPLED until a Medic patches you up (Lane Watch camp) or you sleep it off in the Penthouse bed.
// - Crippled leg: no sprinting; walk and board pushes are slower (one leg ×0.65, both ×0.45); pops are lower.
// - Crippled arm: the aim drifts (crosshair sway, shots go where it drifts); reloads and the bolt take longer.
// A little Vault-Boy-free paper-doll in the HUD shows each limb (white → yellow → orange → blinking red when crippled).
import { Save } from './missions.js';
const LIMBS = ['armL', 'armR', 'legL', 'legR'], NAME = { armL: 'LEFT ARM', armR: 'RIGHT ARM', legL: 'LEFT LEG', legR: 'RIGHT LEG' };
export function buildCripple({ player, life }) {
  const S = life.SV; const P = player;
  P.limbs = Object.assign({ armL: 100, armR: 100, legL: 100, legR: 100 }, S.limbs || {}); P.cripple = {}; for (const l of LIMBS) if (P.limbs[l] <= 0) P.cripple[l] = true;
  const save = () => { S.limbs = { ...P.limbs }; Save.save(S); };
  // HUD paper doll
  const el = document.createElement('div'); el.id = 'limbs';
  el.innerHTML = `<svg viewBox="0 0 40 64" width="40" height="64"><circle cx="20" cy="8" r="6" fill="#ddd" stroke="#000" stroke-width="1.5"/><rect x="13" y="15" width="14" height="20" rx="3" fill="#ddd" stroke="#000" stroke-width="1.5"/>
    <rect data-l="armR" x="4" y="16" width="7" height="19" rx="3" stroke="#000" stroke-width="1.5"/><rect data-l="armL" x="29" y="16" width="7" height="19" rx="3" stroke="#000" stroke-width="1.5"/>
    <rect data-l="legR" x="13" y="37" width="6.5" height="24" rx="3" stroke="#000" stroke-width="1.5"/><rect data-l="legL" x="20.5" y="37" width="6.5" height="24" rx="3" stroke="#000" stroke-width="1.5"/></svg><div class="lt"></div>`;
  document.body.appendChild(el);
  const st = document.createElement('style'); st.textContent = `#limbs{position:fixed;right:22px;top:168px;z-index:21;display:none;text-align:center;font:11px Questrial,sans-serif;color:#fff;text-shadow:0 0 2px #000,1px 1px 0 #000;filter:drop-shadow(1px 2px 0 rgba(0,0,0,.6))}
  #limbs .lt{margin-top:2px;letter-spacing:.06em}#limbs rect.c{animation:limbblink .6s steps(2) infinite}@keyframes limbblink{50%{fill:#400}}
  body.downed::before{content:'';position:fixed;inset:0;background:radial-gradient(ellipse at center,rgba(0,0,0,0) 35%,rgba(120,0,0,.65) 100%);pointer-events:none;z-index:29}
  #standbar{position:fixed;left:50%;top:22%;transform:translateX(-50%);z-index:31;font:bold 28px Questrial,sans-serif;color:#ff4030;text-shadow:2px 2px 0 #000;display:none;text-align:center}#standbar small{display:block;font-size:14px;color:#fff}`;
  document.head.appendChild(st);
  const stand = document.createElement('div'); stand.id = 'standbar'; document.body.appendChild(stand);
  const col = (v) => v <= 0 ? '#d01010' : v < 35 ? '#ff7a20' : v < 70 ? '#f0d040' : '#e8e8e8';
  function draw() {
    let any = false; for (const r of el.querySelectorAll('rect[data-l]')) { const l = r.dataset.l, v = P.limbs[l]; r.setAttribute('fill', col(v)); r.classList.toggle('c', v <= 0); if (v < 100) any = true; }
    const cr = LIMBS.filter(l => P.cripple[l]); el.querySelector('.lt').textContent = cr.length ? 'CRIPPLED' : ''; el.style.display = any && !window.__TITLE ? 'block' : 'none';
  }
  function damage(l, n) { if (!l || P.limbs[l] <= 0) return; P.limbs[l] = Math.max(0, P.limbs[l] - n); if (P.limbs[l] <= 0) { P.cripple[l] = true; life.MS?.pop?.(`${NAME[l]} CRIPPLED`, '#ff3a2a'); P.pop?.(`${NAME[l]} crippled — see a Medic or sleep it off`, 2.6); } save(); draw(); }
  const pick = (w) => { let s = 0; for (const k in w) s += w[k]; let r = Math.random() * s; for (const k in w) if ((r -= w[k]) <= 0) return k; return null; };
  const api = {
    // a hit on the player: why/hint pick the limb (crawlers go for the legs, bites mostly arms — you put them up)
    hit(n, why = '', hint) {
      if (n <= 0) return; let l = null;
      if (hint === 'leg') l = Math.random() < 0.5 ? 'legL' : 'legR';
      else if (/bit|clown/i.test(why)) l = Math.random() < 0.45 ? pick({ armL: 1.1, armR: 1, legL: 0.6, legR: 0.6 }) : null;
      else if (/shot/i.test(why)) l = Math.random() < 0.4 ? pick({ armL: 1, armR: 1, legL: 1, legR: 1 }) : null;
      if (l) damage(l, Math.round(n * (1.4 + Math.random() * 0.8)));
    },
    fall(drop) { if (drop > 3.6) { const n = Math.round((drop - 3.2) * 26); damage('legL', n); damage('legR', Math.round(n * (0.6 + Math.random() * 0.6))); } },
    legs() { return (P.cripple.legL ? 1 : 0) + (P.cripple.legR ? 1 : 0); },
    legK() { const n = api.legs(); return n === 0 ? 1 : n === 1 ? 0.65 : 0.45; },
    arms() { return (P.cripple.armL ? 1 : 0) + (P.cripple.armR ? 1 : 0); },
    reloadK() { return 1 + api.arms() * 0.4; },
    sway: [0, 0],
    healAll() { for (const l of LIMBS) P.limbs[l] = 100; P.cripple = {}; save(); draw(); },
    injured() { return LIMBS.filter(l => P.limbs[l] < 100); },
    crippled() { return LIMBS.filter(l => P.cripple[l]); },
    standUI(t, show) { stand.style.display = show ? 'block' : 'none'; if (show) stand.innerHTML = `FINAL STAND ${Math.ceil(t)}<small>Kill something to get back up</small>`; document.body.classList.toggle('downed', !!show); },
    update(dt) {
      const a = api.arms(), tt = performance.now() / 1000; const amp = a === 0 ? 0 : a === 1 ? 0.022 : 0.045;
      api.sway[0] = amp * (Math.sin(tt * 1.3) * 0.7 + Math.sin(tt * 3.1) * 0.3); api.sway[1] = amp * (Math.sin(tt * 1.7 + 1) * 0.6 + Math.sin(tt * 2.3) * 0.4);
      const c = document.getElementById('cross'); if (c) c.style.transform = amp ? `translate(${api.sway[0] * innerWidth / 2}px, ${-api.sway[1] * innerHeight / 2}px)` : '';
      if ((api._dt = (api._dt || 0) + dt) > 0.5) { api._dt = 0; draw(); }
    },
  };
  // sleeping in the Penthouse bed mends everything (main.js fires this)
  addEventListener('exhibit-sleep', () => { api.healAll(); P.pop?.('Slept it off — injuries mended', 2.2); });
  window.__CRIP = api; draw(); return api;
}
