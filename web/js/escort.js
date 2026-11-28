// DR: survivor escorts + case clock (Dead Rising 1/2 scoops). Each mall hides trapped survivors with a deadline on the game clock.
//   T near one: "follow me" / T again: "wait here". Followers walk the player's own breadcrumb trail (every spot on it was walkable),
//   get GRABBED by zombies that reach them (kill the zombie to free them, their HP drains meanwhile), and are RESCUED once they step
//   inside a mall safe room: PP, a combo card, sometimes a Jones Soda. Miss the deadline and the scoop is lost. Wristwatch HUD lists
//   the scoops; the tally sits under the PP bar. State saves in SV.dr.esc.
import * as THREE from 'three';
import { V } from './world.js';
import { makePerson } from './life.js';
import { sfx } from './dialogue.js';
import { ITEMS } from './items.js';

const NAMES = [
  ['Darla Kowalchuk', 'Bingo caller. Locked herself in the caller booth.'], ['Wes Pankratz', 'Stock boy from the Safeweigh.'], ['Gord Tymchuk', 'Retired grain-elevator operator.'],
  ['Priya Saskatchewan-Singh', 'U of S nursing student, sprained ankle.'], ['Kyle "Hurry Hard" Ewanchuk', 'Curling club skip. Still holding his broom.'], ['Marlene Fehr', 'Food court lunch lady.'],
  ['Tyson Badger', 'Skater kid from the Rotary Park bowl.'], ['Bev Olynyk', 'Mall walker. Laps the concourse every morning.'], ['Doug Hiebert', 'Radio Shack-ish clerk with a dead walkie.'],
  ['Shauna Lariviere', 'Zellers cashier, came back for her purse.'], ['Ron Bilodeau', 'Riders season-ticket holder, in full green.'], ['Cheryl Dyck', 'Lost her kid in the arcade. (He made it out.)'],
];
const SAY = { ask: ['Help! Are you real?', 'Please, get me out of here!', 'You look like you can handle yourself.'], go: ['Right behind you!', 'Okay, okay, let\'s go!', 'Lead the way.'], wait: ['I\'ll stay put.', 'Don\'t forget me!'],
  grab: ['GET IT OFF ME!', 'HELP!', 'IT\'S GOT ME!'], far: ['Wait up!', 'I can\'t keep up!'], safe: ['Thank you... thank you.', 'I owe you a Jones.', 'Never going to a mall again.'] };
const pick = (a) => a[Math.floor(Math.random() * a.length)];

export function installEscort({ scene, ground, P, L, MS, dr }) {
  const SV = MS.S; SV.dr ??= {}; const E = SV.dr.esc ??= { saved: [], lost: [], t0: null };
  const DAY = () => window.__DAY; const H = () => DAY()?.h ?? 13;
  const list = []; let built = false;
  const st = document.createElement('style'); st.textContent = `#drwatch{position:fixed;left:18px;top:166px;z-index:21;display:flex;gap:10px;align-items:flex-start;font:600 12px Questrial,sans-serif;color:#f4ecd8;text-shadow:0 1px 2px #000;pointer-events:none}
#drwatch .face{width:54px;height:54px;border-radius:50%;background:radial-gradient(#2a2620,#14110e);border:4px solid #b8a070;box-shadow:0 0 0 2px #000,inset 0 0 6px #000;display:flex;align-items:center;justify-content:center;font:700 13px Questrial,monospace;color:#9aff7a;letter-spacing:1px}
#drwatch .sc div{margin:1px 0;white-space:nowrap}#drwatch .sc b{color:#ffd040}#drwatch .sc .late{color:#ff7a5a}#drwatch .tally{color:#9ad86a;margin-bottom:2px}`; document.head.appendChild(st);
  const W = document.createElement('div'); W.id = 'drwatch'; W.innerHTML = '<div class="face">--:--</div><div class="sc"></div>'; document.body.appendChild(W);
  const face = W.querySelector('.face'), sc = W.querySelector('.sc');
  // marker + health bar (billboards)
  const exMat = new THREE.MeshBasicMaterial({ color: 0xffd040 }), exRed = new THREE.MeshBasicMaterial({ color: 0xff4030 }), exGrn = new THREE.MeshBasicMaterial({ color: 0x7aff5a });
  const bx = new THREE.BoxGeometry(1, 1, 1);
  function marker() { const g = new THREE.Group(); const a = new THREE.Mesh(bx, exTop); a.scale.set(0.13, 0.38, 0.13); a.position.y = 0.24; const b = new THREE.Mesh(bx, exTop); b.scale.set(0.13, 0.13, 0.13); a.renderOrder = b.renderOrder = 20; g.add(a, b); return g; }
  // DR survivors read through a crowd: hi-vis coat, a yellow inverted-hull outline and a glowing ground ring
  const exTop = new THREE.MeshBasicMaterial({ color: 0xffd040, depthTest: false, transparent: true }), olMat = new THREE.MeshBasicMaterial({ color: 0xffd040, side: THREE.BackSide });
  const ringMat = new THREE.MeshBasicMaterial({ color: 0xffd040, transparent: true, opacity: 0.55, depthWrite: false }), ringGeo = new THREE.RingGeometry(0.42, 0.56, 20);
  function highlight(g) { const ms = []; g.traverse(o => { if (o.isMesh && !o.userData.ol) ms.push(o); }); for (const o of ms) { const h = new THREE.Mesh(o.geometry, olMat); h.userData.ol = true; h.scale.setScalar(1.12); o.add(h); }
    const ring = new THREE.Mesh(ringGeo, ringMat); ring.rotation.x = -Math.PI / 2; ring.position.y = 0.04; ring.userData.ol = true; g.add(ring); }
  function hpBar() { const g = new THREE.Group(); const bg = new THREE.Mesh(bx, new THREE.MeshBasicMaterial({ color: 0x000000 })); bg.scale.set(0.62, 0.08, 0.02); const fg = new THREE.Mesh(bx, new THREE.MeshBasicMaterial({ color: 0x7aff5a })); fg.scale.set(0.58, 0.05, 0.03); fg.position.z = 0.01; g.add(bg, fg); g.userData.fg = fg; return g; }
  const rnd = (s) => () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
  function build() { const A = window.__MALLS; if (!A?.malls?.length) return false; if (window.__MODS?.survivors?.length && !NAMES._mod) { NAMES.unshift(...window.__MODS.survivors); NAMES._mod = true; }   /* DR T-6: mod survivors take the first slots */ if (E.t0 == null) E.t0 = H(); let n = 0;
    for (const m of A.malls) { const sp = m.spec, O = m.def.O, r = rnd((sp.seed || 7) * 31 + 5), safe = m.safe || []; if (!sp.walk?.length || !safe.length) continue;
      const sc0 = safe[0], su = (sc0[0] + sc0[2]) / 2, sv = (sc0[1] + sc0[3]) / 2; let k = 0;
      for (let tries = 0; tries < 400 && k < 3; tries++) { const w = sp.walk[Math.floor(r() * sp.walk.length)]; if ((w[5] || 0) !== 0) continue; const u = w[0] + 1 + r() * Math.max(0.1, w[2] - w[0] - 2), v = w[1] + 1 + r() * Math.max(0.1, w[3] - w[1] - 2);
        if (Math.hypot(u - su, v - sv) < 30 || safe.some(s => u > s[0] - 3 && u < s[2] + 3 && v > s[1] - 3 && v < s[3] + 3) || list.some(o => o.m === m && Math.hypot(o.x - O.x - u, o.y - O.y - v) < 25)) continue;
        const idx = n++, id = sp.id + ':' + k, [name, bio] = NAMES[idx % NAMES.length]; k++; if (E.saved.includes(id) || E.lost.includes(id)) continue;
        const x = O.x + u, y = O.y + v, z = ground.at(x, y), g = makePerson({ coat: [0xe8c020, 0x3aa8e8, 0xe86a20][k % 3] }); highlight(g); g.position.copy(V(x, y, z)); g.rotation.y = r() * 6.28; m.def.g.add(g);
        const mk = marker(); mk.position.y = 2.15; g.add(mk); const hb = hpBar(); hb.position.y = 2.0; hb.visible = false; g.add(hb);
        Object.assign(g.userData, { survivor: true, npc: true, x, y });
        list.push({ id, name, bio, m, g, mk, hb, x, y, z, hp: 100, state: 'idle', due: E.t0 + 3 + idx * 1.25, idx: 0, slot: 0, sayT: 0, grab: null, spd: 0 }); } }
    api.list = list; return true; }
  // breadcrumb trail of where the player actually walked
  const trail = []; let lastT = null;
  function crumb() { if (P.driving) return; const q = { x: P.p.x, y: P.p.y, z: P.z }; if (!lastT || Math.hypot(q.x - lastT.x, q.y - lastT.y) > 0.5) { trail.push(q); lastT = q; if (trail.length > 400) { trail.shift(); for (const s of list) s.idx = Math.max(0, s.idx - 1); } } }
  const say = (s, k) => { if (s.sayT > 0) return; s.sayT = 2.5; MS.pop(`${s.name.split(' ')[0]}: ${pick(SAY[k])}`, k === 'grab' ? '#ff7a5a' : '#bfe8ff'); };
  const alive = () => [...(L?.zombies || []), ...(MS.zombies || [])].filter(z => !z.userData.dead && z.parent);
  const followers = () => list.filter(s => s.state === 'follow' || s.state === 'grabbed');
  function nearest() { let b = null, bd = 2.6; for (const s of list) { if (s.state === 'safe' || s.state === 'dead' || s.state === 'lost') continue; const d = Math.hypot(P.p.x - s.x, P.p.y - s.y); if (d < bd && Math.abs(P.z - s.z) < 1.8) { bd = d; b = s; } } return b; }
  function talk(s) { if (s.state === 'idle' || s.state === 'wait') { if (s.state === 'idle') { MS.pop(`${s.name} — ${s.bio}`, '#ffd040'); } s.state = 'follow'; s.slot = followers().length - 1; trail.push({ x: s.x, y: s.y, z: s.z }, { x: P.p.x, y: P.p.y, z: P.z }); s.idx = trail.length - 1; say(s, 'go'); s.mk.visible = false; }
    else if (s.state === 'follow') { s.state = 'wait'; say(s, 'wait'); } }
  addEventListener('keydown', (e) => { if (e.code !== 'KeyT' || e.repeat || MS.blocking || P.driving || window.__INV?.open) return; const s = nearest(); if (!s) return; e.preventDefault(); e.stopImmediatePropagation(); talk(s); }, true);
  function inSafe(s) { const O = s.m.def.O, u = s.x - O.x, v = s.y - O.y; return (s.m.safe || []).some(r => u > r[0] && u < r[2] && v > r[1] && v < r[3]); }
  function rescue(s) { s.state = 'safe'; E.saved.push(s.id); s.hb.visible = false; say(s, 'safe'); const pp = 1000 + Math.round(s.hp * 10) + (H() < s.due ? 500 : 0); dr.addPP?.(pp, `RESCUED ${s.name.split(' ')[0].toUpperCase()}`);
    const c = dr.learnRandom?.(); dr.banner?.('SURVIVOR RESCUED', `${s.name}${c ? ' · COMBO CARD: ' + c.name : ''}`); if (Math.random() < 0.5) { const J = Object.keys(ITEMS).filter(n => /^Jones/i.test(n)); if (J.length) { const n = pick(J); SV.inv ||= {}; SV.inv[n] = (SV.inv[n] || 0) + 1; MS.pop(`${s.name.split(' ')[0]} gave you a ${n}`, '#9ad86a'); } } MS.save?.(); sfx?.('thud', 0.6);
    setTimeout(() => { s.g.parent?.remove(s.g); }, 4000); }
  function lose(s, why) { s.state = why; E.lost.push(s.id); s.mk.visible = false; s.hb.visible = false; MS.pop(why === 'dead' ? `${s.name} didn't make it.` : `SCOOP LOST: ${s.name} (out of time)`, '#ff7a5a'); if (why === 'lost') s.g.parent?.remove(s.g); MS.save?.(); }
  const fmt = (h) => { const m = Math.max(0, Math.round(h * 60)); return `${Math.floor(m / 60)}:${String(m % 60).padStart(2, '0')}`; };
  let hudT = 0;
  function tick(dt) { if (!built) { built = build(); if (!built) return; } crumb(); const h = H(), cam = window.__camera;
    for (const s of list) { if (s.state === 'safe' || s.state === 'dead' || s.state === 'lost') continue; s.sayT -= dt;
      if (s.state !== 'follow' && s.state !== 'grabbed' && h > s.due) { lose(s, 'lost'); continue; }
      // grabbed: any live zombie within reach holds them; their HP drains until that zombie drops
      if (s.grab && (s.grab.userData.dead || !s.grab.parent)) { s.grab = null; s.state = 'follow'; }
      if (!s.grab && (s.state === 'follow' || s.state === 'wait')) for (const z of alive()) { const u = z.userData, zx = u.x ?? z.position.x, zy = u.y ?? -z.position.z; if (Math.hypot(zx - s.x, zy - s.y) < 0.85 && Math.abs(z.position.y - s.z) < 1.2 && !(u.kdT > 0) && !(u.frozenT > 0) && !(s.freeT > 0) && Math.random() < dt * 1.2) { s.grab = z; s.state = 'grabbed'; s.grabT = 2.5 + Math.random() * 2; say(s, 'grab'); break; } }
      if (s.freeT > 0) s.freeT -= dt;
      if (s.state === 'grabbed' && (s.grabT -= dt) <= 0 && s.hp > 25) { const u = s.grab?.userData; if (u) { u.kdT = 1.6; u.kb = { x: (u.x - s.x) * 3, y: (u.y - s.y) * 3 }; } s.grab = null; s.state = 'follow'; s.freeT = 2.5; MS.pop(`${s.name.split(' ')[0]} shoved it off!`, '#bfe8ff'); }   // DR survivors fight back if you leave them a moment
      if (s.state === 'grabbed') { s.hp -= 9 * dt; s.g.position.x += (Math.random() - 0.5) * 0.04; if (s.hp <= 0) { s.hp = 0; lose(s, 'dead'); s.g.rotation.z = Math.PI / 2; continue; } }
      if (s.state === 'follow') { const dP = Math.hypot(P.p.x - s.x, P.p.y - s.y), keep = 1.6 + s.slot * 0.9;
        if (dP > 45) { say(s, 'far'); }
        else if (dP > keep) { let t = trail[s.idx]; while (t && Math.hypot(t.x - s.x, t.y - s.y) < 0.35 && s.idx < trail.length - 1) t = trail[++s.idx];
          if (t) { const dx = t.x - s.x, dy = t.y - s.y, d = Math.hypot(dx, dy) || 1, sp = dP > 8 ? 4.6 : dP > 4 ? 3.2 : 1.7, k = Math.min(d, sp * dt); s.x += dx / d * k; s.y += dy / d * k; s.z += ((t.z ?? s.z) - s.z) * Math.min(1, dt * 8); s.g.rotation.y = Math.atan2(dy, dx); } } }
      s.g.position.set(s.x, s.z, -s.y); s.g.userData.x = s.x; s.g.userData.y = s.y;
      if (s.state === 'follow' && inSafe(s)) { rescue(s); continue; }
      // billboards
      if (cam) { s.mk.rotation.y += dt * 2.5; s.hb.visible = s.state !== 'idle'; if (s.hb.visible) { s.hb.quaternion.copy(cam.quaternion); s.hb.quaternion.premultiply(s.g.getWorldQuaternion(new THREE.Quaternion()).invert()); const fg = s.hb.userData.fg; fg.scale.x = 0.58 * s.hp / 100; fg.position.x = -0.29 * (1 - s.hp / 100); fg.material.color.setHex(s.state === 'grabbed' ? 0xff4030 : 0x7aff5a); } } }
    if ((hudT -= dt) > 0) return; hudT = 0.25; face.textContent = DAY()?.clock?.() || '--:--';
    const act = list.filter(s => ['idle', 'wait', 'follow', 'grabbed'].includes(s.state)).sort((a, b) => a.due - b.due), here = window.__MALLS?.groupAt?.(P.p.x, P.p.y);
    const rows = act.filter(s => s.state !== 'idle' || s.m.def.g === here).slice(0, 4).concat(act.filter(s => s.state === 'idle' && s.m.def.g !== here).slice(0, 1));
    sc.innerHTML = `<div class="tally">SURVIVORS RESCUED ${E.saved.length} · LOST ${E.lost.length}</div>` + rows.map(s => { const left = s.due - h; const st2 = s.state === 'grabbed' ? '<span class="late">GRABBED</span>' : s.state === 'follow' ? 'FOLLOWING' : s.state === 'wait' ? 'WAITING' : `${fmt(left)} left`; return `<div><b>${s.name.split(' ')[0]}</b> · ${s.m.spec.name || s.m.spec.id} · ${st2}</div>`; }).join(''); }
  (window.__TICKS ||= []).push(tick);
  const api = { list, trail, talk, rescue, E, tick };
  return api;
}
