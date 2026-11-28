// EXHiBiT TITLE SCREEN — live in-engine shot (user 08:05): the collapsed 1907 Traffic Bridge at dusk, seen from the downtown bank.
// The dead roam the standing south span and the Rotary Park bank; the Lane Watch Sask Crescent camp lights glimmer on the RIGHT.
// Half-Life 2-style menu on the darker LEFT: big EXHiBiT wordmark, plain left-aligned options, subtle hover, no boxes, Questrial.
// Keyboard (↑↓/WS + Enter, Esc back), mouse, and gamepad (d-pad/stick + A, B back). Slow camera drift.
import { SFX } from './sfx.js';
import * as THREE from 'three';
import { V } from './world.js';
import { makeZombie } from './missions.js';

const SAVE_KEY = 'saskatoon07.campaign.v1';
export const TITLE_CAM = { pos: [-150, 775, 16], look: [-262, 648, 4.5], fov: 52, time: 17.25, fog: [90, 1100] };   // 09:20 relit: dusk, collapsed truss across the frame, camp lights right

export function buildTitle({ camera, scene, ground, S, DAY, PSX, player, onStart }) {
  const Q = new URLSearchParams(location.search);
  if (Q.get('ttime')) TITLE_CAM.time = +Q.get('ttime');
  if (Q.get('tcam')) { const v = Q.get('tcam').split(',').map(Number); TITLE_CAM.pos = v.slice(0, 3); TITLE_CAM.look = v.slice(3, 6); }
  const st = { active: true, t: 0 };
  window.__TITLE = true; player.paused = true;
  const prevFov = camera.fov, prevH = DAY.h, prevRate = DAY.rate; DAY.set(TITLE_CAM.time); DAY.rate = 0; DAY.fogPinned = true; PSX.uniforms.uFog.value.set(...TITLE_CAM.fog);
  // ---------- the roaming dead ----------
  const tb = S.bridges.find(b => b.k === 'truss1907'), P = tb?.pts || [];
  const deck = (f) => { let cum = [0]; for (let i = 1; i < P.length; i++) cum.push(cum[i - 1] + Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1])); const d = cum[cum.length - 1] * f; let i = 1; while (i < P.length - 1 && cum[i] < d) i++; const t = (d - cum[i - 1]) / (cum[i] - cum[i - 1] || 1), a = P[i - 1], b = P[i]; return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t + 0.75]; };
  const routes = [];
  for (let i = 0; i < 6; i++) { const f0 = 0.03 + Math.random() * 0.1, f1 = f0 + 0.05 + Math.random() * 0.1, o = (Math.random() - 0.5) * 4.5; const a = deck(f0), b = deck(Math.min(0.235, f1)); routes.push([[a[0] + o, a[1], a[2]], [b[0] + o * 0.8, b[1], b[2]]]); }
  for (let i = 0; i < 8; i++) { const f0 = 0.56 + Math.random() * 0.1, f1 = Math.min(0.7, f0 + 0.02 + Math.random() * 0.04), o = (Math.random() - 0.5) * 4; const a = deck(f0), b = deck(f1); routes.push([[a[0] + o, a[1], a[2]], [b[0] + o * 0.7, b[1], b[2]]]); }   // the near (north) span: readable silhouettes
  for (let i = 0; i < 9; i++) { const x = -235 + Math.random() * 90, y = 624 + Math.random() * 30, x2 = x + (Math.random() - 0.5) * 24, y2 = y + (Math.random() - 0.5) * 10; routes.push([[x, y, null], [x2, y2, null]]); }
  const zs = routes.map(([a, b]) => { const g = makeZombie(); g.userData.alwaysAnim = true; scene.add(g); return { g, a, b, t: Math.random(), dir: Math.random() < 0.5 ? 1 : -1, wait: Math.random() * 3, spd: 0.35 + Math.random() * 0.35 }; });
  const zAt = (p, x, y) => p[2] != null ? p[2] : ground.at(x, y);
  // ---------- DOM menu ----------
  const old = document.getElementById('title'); old?.remove();
  const css = document.createElement('style'); css.textContent = `
#tmenu{position:fixed;inset:0;z-index:12;pointer-events:auto;font-family:Questrial,sans-serif;color:#e8e2d4;user-select:none;
  background:linear-gradient(90deg,rgba(0,0,0,.72) 0%,rgba(0,0,0,.45) 30%,rgba(0,0,0,0) 58%)}
#tmenu .wm{position:absolute;left:7.5vw;top:20vh;font:400 clamp(54px,8.4vw,128px)/1 Questrial,sans-serif;letter-spacing:.04em;color:#f2ede2;text-shadow:0 0 24px rgba(0,0,0,.6)}
#tmenu .wm i{font-style:normal;color:#e23a2e}
#tmenu .sub{position:absolute;left:7.7vw;top:calc(20vh + clamp(60px,9vw,138px));font-size:13px;letter-spacing:.42em;color:#9a958a}
#tmenu ul{position:absolute;left:7.6vw;bottom:calc(4.5vh + 30px);list-style:none;margin:0;padding:0}
#tmenu li{font-size:clamp(15px,min(1.55vw,3.2vh),24px);line-height:min(2.05em,7.4vh);letter-spacing:.06em;color:#bdb6a6;cursor:pointer;transition:color .12s,padding-left .12s,opacity .12s;opacity:.86}
#tmenu li.on{color:#fff;padding-left:6px;opacity:1}
#tmenu li.off{color:#5e5a52;cursor:default}
#tmenu .pane{position:absolute;left:7.6vw;top:calc(20vh + clamp(60px,9vw,138px) + 34px);bottom:calc(4.5vh + 30px);overflow:auto;max-width:min(560px,42vw);font-size:14px;line-height:1.6;color:#cfc8b8}
#tmenu .pane b{color:#fff;font-weight:400}
#tmenu .foot{position:absolute;left:7.6vw;bottom:4.5vh;font-size:11px;letter-spacing:.18em;color:#6e6a62}
#tmenu .q{position:absolute;inset:0;background:#000;display:flex;align-items:center;justify-content:center;font-size:20px;letter-spacing:.3em;color:#8a857a}
body.titling #hud,body.titling #gta,body.titling #garea,body.titling #radar,body.titling #gmap,body.titling #wm,body.titling #msg,body.titling #pops{display:none!important}
#tmenu.fade{transition:opacity .6s;opacity:0}`;
  document.head.appendChild(css); document.body.classList.add('titling');
  const el = document.createElement('div'); el.id = 'tmenu'; document.body.appendChild(el);
  el.innerHTML = `<div class="wm">EXH<i>i</i>B<i>i</i>T</div><div class="sub">SASKATOON · NOVEMBER 2007</div><ul></ul><div class="pane" style="display:none"></div><div class="foot">↑↓ / D-PAD · ENTER / A · ESC / B BACK</div>`;
  const ul = el.querySelector('ul'), pane = el.querySelector('.pane');
  const hasSave = (() => { try { const s = JSON.parse(localStorage.getItem(SAVE_KEY) || 'null'); return !!s && Object.keys(s).length > 0; } catch { return false; } })();
  const OPTS = window.__OPTS = Object.assign({ sens: 1, invY: false }, (() => { try { return JSON.parse(localStorage.getItem('exhibit.opts') || '{}'); } catch { return {}; } })());
  const saveOpts = () => { try { localStorage.setItem('exhibit.opts', JSON.stringify(OPTS)); } catch {} };
  let items = [], sel = 0, page = 'main';
  const pages = {
    main: () => [
      { t: 'Continue', off: !hasSave, go: () => start() },
      { t: 'New Game', go: () => hasSave ? show('confirm') : start() },
      { t: 'Options', go: () => show('options') },
      { t: 'Controls', go: () => show('controls') },
      { t: 'Mods', go: () => window.__MODMGR?.open() },   // DR T-6 mod manager (also F10 in game)
      { t: 'Quit', go: () => quit() }],
    confirm: () => [{ t: 'Start a new game? Your save will be erased.', off: true }, { t: 'Yes, start over', go: () => { for (const k of Object.keys(localStorage)) if (k.startsWith('saskatoon07.')) localStorage.removeItem(k); location.reload(); } }, { t: 'No', go: () => show('main') }],
    options: () => [
      { t: `Mouse sensitivity   ${OPTS.sens.toFixed(2)}`, go: () => { OPTS.sens = OPTS.sens >= 2 ? 0.25 : +(OPTS.sens + 0.25).toFixed(2); saveOpts(); show('options', 0); }, adj: (d) => { OPTS.sens = Math.min(2, Math.max(0.25, +(OPTS.sens + d * 0.25).toFixed(2))); saveOpts(); show('options', 0); } },
      { t: `Invert look   ${OPTS.invY ? 'On' : 'Off'}`, go: () => { OPTS.invY = !OPTS.invY; saveOpts(); show('options', 1); } },
      { t: `Aim sensitivity   ${(OPTS.aimSens ?? 0.6).toFixed(2)}`, go: () => { OPTS.aimSens = (OPTS.aimSens ?? 0.6) >= 1.5 ? 0.25 : +((OPTS.aimSens ?? 0.6) + 0.05).toFixed(2); saveOpts(); show('options', 2); }, adj: (d) => { OPTS.aimSens = Math.min(1.5, Math.max(0.2, +((OPTS.aimSens ?? 0.6) + d * 0.05).toFixed(2))); saveOpts(); show('options', 2); } },
      { t: `Aim assist   ${OPTS.aimAssist ? 'On' : 'Off'}`, go: () => { OPTS.aimAssist = !OPTS.aimAssist; saveOpts(); show('options', 3); } },
      { t: `Shoulder   ${(OPTS.shoulder ?? 1) > 0 ? 'Right' : 'Left'}  (Z swaps in game)`, go: () => { OPTS.shoulder = -(OPTS.shoulder ?? 1); saveOpts(); show('options', 4); } },
      { t: 'Back', go: () => show('main', 2) }],
    controls: () => [{ t: 'Back', go: () => show('main', 3) }],
  };
  function show(p, s = 0) { page = p; items = pages[p](); sel = s; while (items[sel]?.off) sel++;
    ul.innerHTML = items.map((it, i) => `<li data-i="${i}" class="${it.off ? 'off' : ''}">${it.t}</li>`).join('');
    ul.querySelectorAll('li').forEach(li => { const i = +li.dataset.i; li.onmouseenter = () => { if (!items[i].off) { sel = i; paint(); } }; li.onclick = () => { if (!items[i].off) { SFX.select(); items[i].go(); } }; });
    if (p === 'controls') { const src = document.querySelector('#pause [data-p="controls"]'); pane.innerHTML = src ? src.innerHTML.replace(/<h1>.*?<\/h1>/, '').replace(/<button[^>]*>.*?<\/button>/g, '') : ''; pane.style.display = 'block'; pane.style.maxHeight = '40vh'; pane.style.overflow = 'auto'; ul.style.top = '91vh'; }
    else { pane.style.display = 'none'; ul.style.top = '50vh'; }
    paint(); }
  function paint() { ul.querySelectorAll('li').forEach((li, i) => li.classList.toggle('on', i === sel)); }
  const move = (d) => { if (!items.length) return; let n = sel; for (let k = 0; k < items.length; k++) { n = (n + d + items.length) % items.length; if (!items[n].off) break; } if (n !== sel) SFX.move(); sel = n; paint(); };
  const back = () => { if (page !== 'main') { SFX.back(); show('main'); } };
  function quit() { const q = document.createElement('div'); q.className = 'q'; q.textContent = 'THANKS FOR PLAYING'; el.appendChild(q); try { window.close(); } catch {} }
  function start() { if (!st.active) return; st.active = false; window.__TITLE = false; el.classList.add('fade'); document.body.classList.remove('titling'); setTimeout(() => { el.remove(); css.remove(); }, 650);
    removeEventListener('keydown', key, true); for (const z of zs) scene.remove(z.g);
    DAY.fogPinned = false; DAY.rate = prevRate; DAY.set(prevH); player.paused = false; camera.fov = prevFov; camera.updateProjectionMatrix(); onStart?.(); }
  const SHOT = Q.get('shot') === 'title';
  function key(e) { if (!st.active) return; const c = e.code; if (c === 'ArrowUp' || c === 'KeyW') move(-1); else if (c === 'ArrowDown' || c === 'KeyS') move(1);
    else if (c === 'ArrowLeft' || c === 'KeyA') items[sel]?.adj?.(-1); else if (c === 'ArrowRight' || c === 'KeyD') items[sel]?.adj?.(1);
    else if (c === 'Enter' || c === 'Space') { if (items[sel]?.go) SFX.select(); items[sel]?.go(); } else if (c === 'Escape' || c === 'Backspace') back(); else return; e.preventDefault(); e.stopPropagation(); }
  addEventListener('keydown', key, true);
  let padPrev = {}, padRep = 0;
  show('main', hasSave ? 0 : 1);
  const lookV = new THREE.Vector3();
  st.update = (dt) => { if (!st.active) return; st.t += dt;
    for (const z of zs) { const [a, b] = z.a ? [z.a, z.b] : [0, 0]; if (z.wait > 0) { z.wait -= dt; } else { const L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; z.t += z.dir * z.spd * dt / L; if (z.t > 1 || z.t < 0) { z.t = Math.min(1, Math.max(0, z.t)); z.dir *= -1; z.wait = 1 + Math.random() * 4; } }
      const x = a[0] + (b[0] - a[0]) * z.t, y = a[1] + (b[1] - a[1]) * z.t, zz = (a[2] != null ? a[2] + (b[2] - a[2]) * z.t : ground.at(x, y)); z.g.position.copy(V(x, y, zz)); z.g.rotation.y = Math.atan2((b[1] - a[1]) * z.dir, (b[0] - a[0]) * z.dir); z.g.userData.x = x; z.g.userData.y = y; }
    // gamepad
    for (const g of navigator.getGamepads?.() || []) { if (!g) continue; const b = (i) => !!g.buttons[i]?.pressed, ax = g.axes[1] || 0, axx = g.axes[0] || 0;
      const now = { up: b(12) || ax < -0.55, dn: b(13) || ax > 0.55, lf: b(14) || axx < -0.55, rt: b(15) || axx > 0.55, a: b(0) || b(9), bk: b(1) };
      padRep -= dt; const edge = (k) => now[k] && (!padPrev[k] || padRep <= 0);
      if (edge('up')) { move(-1); padRep = 0.22; } if (edge('dn')) { move(1); padRep = 0.22; } if (edge('lf')) { items[sel]?.adj?.(-1); padRep = 0.22; } if (edge('rt')) { items[sel]?.adj?.(1); padRep = 0.22; }
      if (now.a && !padPrev.a) { SFX.select(); items[sel]?.go(); } if (now.bk && !padPrev.bk) back(); padPrev = now; break; } };
  st.camera = (cam) => { const [px, py, ph] = TITLE_CAM.pos, [lx, ly, lh] = TITLE_CAM.look, t = SHOT ? 0 : st.t;
    const dx = Math.sin(t * 0.05) * 6, dy = Math.cos(t * 0.037) * 3, dh = Math.sin(t * 0.06) * 0.8;
    cam.position.copy(V(px + dx, py + dy, ph + dh)); lookV.copy(V(lx + Math.sin(t * 0.04) * 3, ly, lh)); cam.lookAt(lookV);
    if (cam.fov !== TITLE_CAM.fov) { cam.fov = TITLE_CAM.fov; cam.updateProjectionMatrix(); } };
  return st;
}
