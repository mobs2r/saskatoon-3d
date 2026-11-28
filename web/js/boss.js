// DR: psychopath boss (Dead Rising style). Midtown Plaza, 2009: Officer Randy Kowalski, mall security, eleven years without a promotion and
// now the outbreak made him the law. Cutscene-lite intro (letterbox + name card + camera orbit), boss health bar, baton combo, taser
// (stuns), shoulder charge. He lives in life.zombies (so guns / melee / combos all reach him) with speed 0 / bites suppressed; this file
// drives him. Hits go through life.killZombie, which is wrapped here to take bossHp off instead of killing until he is empty.
import * as THREE from 'three';
import { V } from './world.js';
import { makePerson } from './life.js';
import { forgetRig, rotModel } from './npc.js';
import { reactHit } from './npc.js';
import { sfx } from './dialogue.js';

const BOSS = { id: 'kowalski', mall: 'mall_midtown', name: 'OFFICER RANDY KOWALSKI', sub: 'Midtown Plaza Security · "Eleven years. No promotion. Now I AM the law."', hp: 60,
  lines: ['Mall\'s closed, pal.', 'You\'re loitering!', 'I SAID NO SKATEBOARDS!', 'Code Red! CODE RED!', 'I passed the RCMP test. Twice!'] };

export function installBoss({ scene, ground, P, L, MS, dr }) {
  const SV = MS.S; SV.dr ??= {}; const B = SV.dr.boss ??= {}; if (B[BOSS.id] === 'dead') return { state: 'dead' };
  const st = document.createElement('style'); st.textContent = `#drboss{position:fixed;left:50%;top:64px;transform:translateX(-50%);width:440px;z-index:22;display:none;font:700 13px Questrial,sans-serif;color:#f4ecd8;text-align:center;text-shadow:0 1px 2px #000;pointer-events:none}
#drboss .bar{height:12px;border:2px solid #000;background:#2a0a08;margin-top:3px;box-shadow:0 0 0 1px #c8a050}#drboss .fill{height:100%;background:linear-gradient(#ff5a40,#b01810);width:100%}
#drcine{position:fixed;inset:0;z-index:40;pointer-events:none;display:none}#drcine .lb{position:absolute;left:0;right:0;height:13%;background:#000}#drcine .t{position:absolute;left:6%;bottom:17%;font:900 34px Questrial,sans-serif;color:#ffd040;letter-spacing:3px;text-shadow:3px 3px 0 #000}
#drcine .t small{display:block;font:600 15px Questrial,sans-serif;color:#f4ecd8;letter-spacing:1px;margin-top:6px}#drcine .t i{display:block;font:800 13px Questrial,sans-serif;color:#ff5a40;letter-spacing:6px;font-style:normal;margin-bottom:4px}`; document.head.appendChild(st);
  const hud = document.createElement('div'); hud.id = 'drboss'; hud.innerHTML = `${BOSS.name}<div class="bar"><div class="fill"></div></div>`; document.body.appendChild(hud); const fill = hud.querySelector('.fill');
  const cine = document.createElement('div'); cine.id = 'drcine'; cine.innerHTML = `<div class="lb" style="top:0"></div><div class="lb" style="bottom:0"></div><div class="t"><i>PSYCHOPATH</i>${BOSS.name}<small>${BOSS.sub}</small></div>`; document.body.appendChild(cine);
  let z = null, m = null, home = null, state = 'wait', t = 0, atkT = 2, chargeT = 0, tazT = 4, sayT = 0, cineT = 0;
  function spawn() { const A = window.__MALLS; m = A?.malls?.find(mm => mm.spec.id === BOSS.mall); if (!m) return false; const sp = m.spec, O = m.def.O, s0 = m.safe?.[0];
    // arena: the biggest ground-floor walk rect far from the safe room
    let best = null, bs = 0; for (const w of sp.walk || []) { if ((w[5] || 0) !== 0) continue; const a = (w[2] - w[0]) * (w[3] - w[1]), cu = (w[0] + w[2]) / 2, cv = (w[1] + w[3]) / 2; if (s0 && Math.hypot(cu - (s0[0] + s0[2]) / 2, cv - (s0[1] + s0[3]) / 2) < 35) continue; if (a > bs) { bs = a; best = [cu, cv]; } }
    if (!best) return false; home = { x: O.x + best[0], y: O.y + best[1] };
    z = makePerson({ coat: 0x1c2a44, pants: 0x1a1e2a, stocky: true }); z.scale.setScalar(1.12); const u = z.userData;
    // security cap + badge + baton on the rig's hand bone if present
    const cap = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.08, 0.28), new THREE.MeshLambertMaterial({ color: 0x141a2a })); cap.position.set(0, 1.78, 0); z.add(cap); const brim = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.02, 0.26), cap.material); brim.position.set(0.16, 1.74, 0); z.add(brim);
    const baton = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.62, 6), new THREE.MeshLambertMaterial({ color: 0x111111 })); baton.position.set(0.25, 1.0, -0.28); baton.rotation.z = 0.6; z.add(baton);
    Object.assign(u, { x: home.x, y: home.y, zone: 'mall', speed: 0, aggro: 0, biteT: 99, dead: false, wx: 0, wy: 0, wt: 0, ambient: false, boss: true, bossHp: BOSS.hp, bossName: 'KOWALSKI', alwaysAnim: true });
    z.position.copy(V(home.x, home.y, ground.at(home.x, home.y))); scene.add(z); L.zombies.push(z); api.z = z; return true; }
  // hits: bossHp instead of death
  { const k0 = L.killZombie; L.killZombie = (zz, by, from, power) => { const u = zz?.userData; if (u?.boss && u.bossHp > 1 && !u.dead) { u.bossHp -= Math.max(1, Math.round(3 * (dr.atk || 1) * (power || 1))); reactHit(zz, from?.x ?? P.p.x, from?.y ?? P.p.y, 0.9); if (u.bossHp > 1) return; } return k0(zz, by, from, power); }; }
  const hurt = (n, why) => L.hurt?.(n, why);
  function intro() { for (const q of L.zombies) { const u = q.userData; if (u.dead || u.boss) continue; const d = Math.hypot((u.x ?? 0) - P.p.x, (u.y ?? 0) - P.p.y); if (d < 7) { u.kdT = 3.6; u.grabbing = false; u.kb = { x: ((u.x - P.p.x) / (d || 1)) * 4, y: ((u.y - P.p.y) / (d || 1)) * 4 }; } } if (P.grabbed) { P.grabbed = null; }   // the stage clears for the entrance
    state = 'cine'; cineT = 3.2; cine.style.display = 'block'; dr.cine = true; dr.hideBanner?.(); for (const k of [...(P.keys || [])]) P.keyUp?.(k); MS.pop(`KOWALSKI: ${BOSS.lines[0]}`, '#ff7a5a'); sfx?.('thud', 0.9);
    const prev = window.__POST; api.prevPost = prev; window.__POST = (cam) => { if (!z) return; const k = 1 - cineT / 3.2, a = -0.9 + k * 1.3, u = z.userData, zz = z.position.y; cam.position.set(u.x + Math.cos(a) * 3.4, zz + 1.7 - k * 0.3, -(u.y + Math.sin(a) * 3.4)); cam.lookAt(u.x, zz + 1.45, -u.y); }; }
  function endIntro() { cine.style.display = 'none'; dr.cine = false; window.__POST = api.prevPost || null; state = 'fight'; hud.style.display = 'block'; }
  function tick(dt) { tick0(dt); if (z) anim(dt); }
  function tick0(dt) { t += dt; if (state === 'dead') return; if (!z) { if (!spawn()) return; }
    const u = z.userData; if (!L.zombies.includes(z) && !u.dead && Math.hypot(P.p.x - u.x, P.p.y - u.y) < 90) { scene.add(z); L.zombies.push(z); }   // life drops zombies > 110 m away; re-enlist when you come back
    if (u.dead) { if (state !== 'dead') { state = 'dead'; B[BOSS.id] = 'dead'; hud.style.display = 'none'; dr.addPP?.(10000, 'PSYCHOPATH DOWN'); const c = dr.learnRandom?.(); dr.banner?.('PSYCHOPATH DEFEATED', `Officer Randy Kowalski${c ? ' · COMBO CARD: ' + c.name : ''}`); SV.inv ||= {}; SV.inv['Cattle Prod'] = (SV.inv['Cattle Prod'] || 0) + 1; MS.save?.(); } return; }
    u.biteT = 99; const dx = P.p.x - u.x, dy = P.p.y - u.y, d = Math.hypot(dx, dy), same = Math.abs(P.z - z.position.y) < 2.2;
    if (state === 'wait') { if (d < 22 && same && !P.driving) intro(); return; }
    if (state === 'cine') { cineT -= dt; for (const k of [...(P.keys || [])]) P.keyUp?.(k); if (P.hv) { P.hv.x = 0; P.hv.y = 0; } P.v = 0; if (cineT <= 0) endIntro(); return; }   // the world keeps ticking (inventory-style pause would freeze this timer); input is held instead
    fill.style.width = Math.max(0, 100 * u.bossHp / BOSS.hp) + '%';
    if ((sayT -= dt) <= 0) { sayT = 6 + Math.random() * 5; if (d < 25) MS.pop(`KOWALSKI: ${BOSS.lines[Math.floor(Math.random() * BOSS.lines.length)]}`, '#ff7a5a'); }
    if (d > 60 || !same) return;   // he holds his post
    if (u.kdT > 0 || u.hitT > 0 || u.frozenT > 0 || u.stopT > 0) return;   // flinching / frozen / hit-stop
    const a = Math.atan2(dy, dx); z.rotation.y = a; let sp = d > 2 ? 3.1 : 0;
    if (chargeT > 0) { chargeT -= dt; sp = 8.5; if (d < 1.3) { chargeT = 0; hurt(22, 'Shoulder-checked!'); P.hv && (P.hv.x += Math.cos(a) * 6, P.hv.y += Math.sin(a) * 6); } }
    else if ((tazT -= dt) <= 0 && d > 3 && d < 9) { tazT = 7 + Math.random() * 3; tazeT = 0.8; hurt(10, 'TASED!'); MS.pop('KOWALSKI: Don\'t make me use this! (TASER)', '#9ad8ff'); }
    else if (d > 6 && d < 16 && Math.random() < dt * 0.25) { chargeT = 1.1; MS.pop('KOWALSKI: CODE REEEED!', '#ff7a5a'); }
    if ((atkT -= dt) <= 0 && d < 1.6) { atkT = 1.1; hurt(14, 'Baton!'); sfx?.('thud', 0.7); swingT = 0.45; }
    if (sp) { const q = { x: u.x + Math.cos(a) * sp * dt, y: u.y + Math.sin(a) * sp * dt }; window.__G?.col?.resolve?.(q, 0.35, z.position.y, 0.3); u.x = q.x; u.y = q.y; }
    z.position.copy(V(u.x, u.y, ground.at(u.x, u.y))); }

  // DR: his own animation (life drops far zombies from the scene, which also unregisters the shared rig ticker, so he'd freeze in the
  // bind T-pose): idle (arms folded on watch), walk / jog from real speed, baton swing + taser jab as bone overlays on the right arm
  let swingT = 0, tazeT = 0, lastX = null, lastY = null, spd = 0, owned = false;
  function play(r, name, fade = 0.2) { const a = r.actions[name] || r.actions.Idle_Loop; if (!a || r.cur === a) return; a.reset(); a.play(); if (r.cur && fade) { a.fadeIn(fade); r.cur.fadeOut(fade); } else if (r.cur) r.cur.stop(); r.cur = a; }
  function anim(dt) { const u = z.userData, r = u.rig; if (!r) return; if (!owned) { forgetRig(z); owned = true; } if (!z.parent) return;
    if (lastX != null) spd = spd * 0.8 + (Math.hypot(u.x - lastX, u.y - lastY) / Math.max(dt, 1e-3)) * 0.2; lastX = u.x; lastY = u.y;
    if (u.dead) { if (r.actions.Death01 && r.cur !== r.actions.Death01) { play(r, 'Death01', 0.12); r.cur.clampWhenFinished = true; r.cur.setLoop(THREE.LoopOnce, 1); } }
    else if (u.kdT > 0 && r.actions.Hit_Knockback) play(r, u.kdT > 1.45 ? 'Hit_Knockback' : 'LayToIdle', 0.08);
    else if (u.hitT > 0 && r.actions[u.hitClip]) play(r, u.hitClip, 0.05);
    else if (spd > 4) { play(r, 'Jog_Fwd_Loop'); if (r.cur) r.cur.timeScale = Math.min(1.8, 0.6 + spd * 0.12); }
    else if (spd > 0.3) { play(r, 'Walk_Loop'); if (r.cur) r.cur.timeScale = Math.min(1.5, 0.5 + spd * 0.4); }
    else play(r, state === 'wait' ? 'Idle_FoldArms_Loop' : 'Idle_Loop');
    const hold = u.frozenT > 0 || u.stopT > 0; if (u.frozenT > 0) u.frozenT -= dt; if (u.stopT > 0) u.stopT -= dt; if (u.kdT > 0) u.kdT -= dt; if (u.hitT > 0) u.hitT -= dt;
    r.mixer.update(hold ? 0 : dt); const B = r.bones;
    if (swingT > 0 && !u.dead) { swingT -= dt; const k = 1 - swingT / 0.45, w = k < 0.35 ? k / 0.35 : 1 - (k - 0.35) / 0.65;   // wind up high, chop down across
      rotModel(r, B.upperarm_r, [1, 0, 0], -2.4 * w + 0.9 * (1 - w) * (k > 0.35 ? 1 : 0)); rotModel(r, B.lowerarm_r, [1, 0, 0], -0.8 * w); rotModel(r, B.spine_02 || B.spine_03, [0, 1, 0], 0.35 * (k - 0.5)); }
    else if (tazeT > 0 && !u.dead) { tazeT -= dt; rotModel(r, B.upperarm_r, [1, 0, 0], -1.45); rotModel(r, B.lowerarm_r, [1, 0, 0], -0.15); }   // arm out, taser levelled at you
  }
  (window.__TICKS ||= []).push(tick);
  const api = { BOSS, get state() { return state; }, intro, z: null };
  return api;
}
