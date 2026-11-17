// t359u — third-person shooter feel: over-the-shoulder camera (Z swaps shoulder), RMB aim-down-sights (tighter arm, lower FOV,
// slower look), a four-tick crosshair that blooms with spread (firing, moving, airborne, crippled arm) and settles, recoil camera
// kick, hit markers + synthesized hit / kill sounds, aim assist (OFF by default, Options), aim sensitivity (Options).
// main.js reads SH.cam() inside updateCamera; missions.js reads SH.spreadNdc() / SH.assist() when it fires and calls SH.hit().
import { bus } from './mix.js';
export function initShooter({ input, player }) {
  const OP = () => { const O = (window.__OPTS ||= {}); if (O.aimSens == null) O.aimSens = 0.6; if (O.aimAssist == null) O.aimAssist = false; if (O.shoulder == null) O.shoulder = 1; return O; };
  const st = { aimK: 0, side: OP().shoulder, sideK: OP().shoulder, spread: 0.25, kickP: 0, kickY: 0, hitT: 0, killT: 0, armed: false, aiming: false };
  // crosshair: 4 ticks + centre dot; gap = spread
  const css = document.createElement('style'); css.textContent = `#cross{opacity:0!important}
#xh{position:fixed;left:50%;top:50%;width:0;height:0;z-index:21;pointer-events:none;display:none}
#xh i{position:absolute;background:rgba(255,255,255,.92);box-shadow:0 0 2px #000}
#xh .d{width:2px;height:2px;left:-1px;top:-1px}
#xh .t,#xh .b{width:2px;height:7px;left:-1px}#xh .l,#xh .r{height:2px;width:7px;top:-1px}
#hm{position:fixed;left:50%;top:50%;width:0;height:0;z-index:22;pointer-events:none;opacity:0}
#hm i{position:absolute;width:9px;height:2px;background:#fff;box-shadow:0 0 2px #000;left:-4.5px;top:-1px}
#hm.k i{background:#ff3a2a}`;
  document.head.appendChild(css);
  const xh = document.createElement('div'); xh.id = 'xh'; xh.innerHTML = '<i class="d"></i><i class="t"></i><i class="b"></i><i class="l"></i><i class="r"></i>'; document.body.appendChild(xh);
  const hm = document.createElement('div'); hm.id = 'hm'; hm.innerHTML = [45, 135, 225, 315].map(a => `<i style="transform:rotate(${a}deg) translateX(9px)"></i>`).join(''); document.body.appendChild(hm);
  const T = xh.querySelector('.t'), B = xh.querySelector('.b'), Lf = xh.querySelector('.l'), R = xh.querySelector('.r');
  // sounds (WebAudio, no assets)
  let AC = null; const ac = () => (AC ||= new (window.AudioContext || window.webkitAudioContext)());
  function blip(f0, f1, dur, vol, type = 'square') { try { const a = ac(), o = a.createOscillator(), g = a.createGain(); o.type = type; o.frequency.setValueAtTime(f0, a.currentTime); o.frequency.exponentialRampToValueAtTime(f1, a.currentTime + dur); g.gain.setValueAtTime(vol, a.currentTime); g.gain.exponentialRampToValueAtTime(0.001, a.currentTime + dur); o.connect(g).connect(bus(a, 'sfx')); o.start(); o.stop(a.currentTime + dur + 0.02); } catch (e) {} }
  addEventListener('keydown', e => { if (e.repeat) return; if (e.code === 'KeyZ' && !player.driving) { st.side = -st.side; OP().shoulder = st.side; st._z = 0; try { localStorage.setItem('exhibit.opts', JSON.stringify(OP())); } catch (er) {} } });
  addEventListener('exhibit-shot', (e) => { if (e.detail?.melee) return; const WI = window.__weaponInfo?.(player) || {}, W = WI.key || ''; const big = WI.big ?? /shotgun|rifle|frost|lmg|ar/i.test(W);
    st.spread = Math.min(1.8, st.spread + (big ? 0.7 : 0.38)); st.kickP += big ? 0.05 : 0.026; st.kickY += (Math.random() - 0.5) * (big ? 0.03 : 0.014); });
  const SH = {
    st,
    get aiming() { return st.aiming; },
    // camera parameters for on-foot; k = aim blend 0..1
    cam() { return { k: st.aimK, side: st.sideK, kickP: st.kickP, kickY: st.kickY }; },
    // shot dispersion in NDC (missions.fire adds it to the ray)
    spreadNdc() { const s = st.spread * (0.012 + 0.02 * (1 - st.aimK)); const a = Math.random() * Math.PI * 2, r = Math.sqrt(Math.random()) * s; return [Math.cos(a) * r, Math.sin(a) * r]; },
    assist() { return !!OP().aimAssist; },
    hit(kill) { st.hitT = 0.16; st.killT = kill ? 0.3 : 0; hm.classList.toggle('k', !!kill); if (kill) { blip(520, 260, 0.14, 0.12); blip(1200, 900, 0.05, 0.05, 'triangle'); } else blip(1500, 1100, 0.045, 0.08, 'triangle'); },
    lookScale() { return 1 - st.aimK * (1 - OP().aimSens); },
    update(dt, armed) {
      const onFoot = player.mode === 'walk' && !player.driving;
      st.aiming = onFoot && !!input.rmb && player.sub !== 'hang' && player.sub !== 'parkour' && !player.downed;
      if (st.side !== OP().shoulder && !st._z) st.side = OP().shoulder;
      st.aimK += ((st.aiming ? 1 : 0) - st.aimK) * Math.min(1, dt * 12);
      st.sideK += (st.side - st.sideK) * Math.min(1, dt * 8);
      const mv = Math.hypot(player.hv?.x || 0, player.hv?.y || 0), air = player.sub === 'air';
      const base = (st.aiming ? 0.15 : 0.45) + Math.min(0.6, mv * 0.09) + (air ? 0.6 : 0) + (player.mode === 'skate' ? 0.35 : 0) + (window.__CRIP?.sway ? Math.hypot(...window.__CRIP.sway) * 8 : 0);
      st.spread += (base - st.spread) * Math.min(1, dt * (st.spread > base ? 5 : 9));
      st.kickP *= Math.max(0, 1 - dt * 9); st.kickY *= Math.max(0, 1 - dt * 9);
      st.hitT = Math.max(0, st.hitT - dt); st.killT = Math.max(0, st.killT - dt);
      const show = (armed || st.aiming) && !player.driving; xh.style.display = show ? 'block' : 'none';
      if (show) { const g = 3 + st.spread * 13; T.style.top = (-g - 7) + 'px'; B.style.top = g + 'px'; Lf.style.left = (-g - 7) + 'px'; R.style.left = g + 'px'; xh.style.opacity = 0.55 + 0.45 * st.aimK; }
      hm.style.opacity = st.hitT > 0 || st.killT > 0 ? 1 : 0;
    },
  };
  window.__SHOOT = SH; return SH;
}
