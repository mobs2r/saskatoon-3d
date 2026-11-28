// DR (user t441u "make it feel even more like Dead Rising 1/2", t442u "every combo weapon from DR2 / Off the Record / Case West / Case
// Zero + more, then modding"): the Dead Rising layer on top of the existing junk-weapon system.
//  - WORKBENCHES in every mall safe room (B): combine two items into a combo weapon from the registry (data/dr/registry.json).
//    Known COMBO CARDS show the recipe; an unknown but valid pair still builds and gives a SCRATCH CARD (half PP), like DR2.
//  - COMBO ATTACKS driven by registry data: melee arcs that cleave a crowd, projectiles (pierce / bounce / boomerang), beams,
//    streams (flame / snow), sonic cones, fused throwables, deployables (turret bear, lure, shock/freeze fields, wasp swarm), use (Beer Hat).
//  - EFFECTS: fire (burn then drop), shock (twitch then drop), freeze (frozen solid, shatters on the next hit), explode, head pop, gore,
//    leg-taker, drill, bucket-on-head, chain lightning, knockback. Hit-stop: the victim's pose holds for a few frames on a hit.
//  - PP + LEVELS: every kill pays PP (combo kills pay the registry PP), pops "+PP"; level-ups rotate TOUGHNESS (less damage taken),
//    ATTACK (better knockout odds) and BAG SPACE (+1 inventory column), and every 2nd level teaches a combo card.
import * as THREE from 'three';
import { V } from './world.js';
import { PROPS, GUNS } from './weapons.js';
import { ITEMS } from './items.js';
import { REG, BYID, BYNAME, recipeFor, buildParts } from './registry.js';
import { reactHit } from './npc.js';
import { sever, initGore } from './gore.js';
import { sfx } from './dialogue.js';
import { wearHeld } from './gtahud.js';
import { installEscort } from './escort.js';
import { installBoss } from './boss.js';
import { installFood } from './foodheal.js';
import { installBikes } from './bikes.js';
import { installHordes } from './hordes.js';
import { installExtras } from './drextras.js';
import { installFeel } from './drfeel.js';

const LV_PP = (l) => Math.round(2500 * Math.pow(Math.max(0, l - 1), 1.55));   // total PP needed to reach level l
const MAXLV = 50;
export function installDR({ scene, ground, col, player: P, life: L, MS, props }) {
  if (!MS?.S || !L) return null;
  const SV = MS.S; const D = SV.dr ??= { pp: 0, lvl: 1, cards: [...REG.startCards], scratch: [], made: {}, hp: 0, atk: 0, slots: 0 };
  for (const c of REG.startCards) if (!D.cards.includes(c)) D.cards.push(c);
  const save = () => MS.save();
  const pop = (t, c = '#ffd040') => MS.pop(t, c);
  const api = window.__DR = { D, get atk() { return 1 + 0.05 * (D.atk || 0); } };
  // ---------- small helpers ----------
  const fwd = () => { const d = new THREE.Vector3(); (window.__camera || window.__G?.camera)?.getWorldDirection(d); const l = Math.hypot(d.x, d.z) || 1; return { x: d.x / l, y: -d.z / l, up: d.y }; };
  const alive = () => [...(L.zombies || []), ...(MS.zombies || [])].filter(z => !z.userData.dead && z.parent);
  const zpos = (z) => { const u = z.userData; return { x: u.x ?? z.position.x, y: u.y ?? -z.position.z, z: z.position.y }; };
  const held = () => { const n = P.weapon(); const it = PROPS[n]?.dr; return it?.kind === 'combo' ? it : null; };
  const MB = new Map(), SHARED = new WeakSet(); const mb = (c, o = 1) => { const k = c + o; let m = MB.get(k); if (!m) { MB.set(k, m = new THREE.MeshBasicMaterial({ color: new THREE.Color(c), transparent: o < 1, opacity: o, depthWrite: o >= 1 })); SHARED.add(m); } return m; };
  const fxg = new THREE.Group(); fxg.name = 'drfx'; scene.add(fxg);
  const vfx = [];   // {m, t, dur, f(m,k)}
  const addV = (m, dur, f, parent = fxg) => { if (m.material && SHARED.has(m.material) && m.material.transparent) { m.material = m.material.clone(); m.userData.ownMat = true; } else if (m.material && !SHARED.has(m.material) && m.material !== FQ && m.material !== AQ && !m.material.map) m.userData.ownMat = true; parent.add(m); vfx.push({ m, t: 0, dur, f }); return m; };   // fading vfx get their own material copy (cached ones are shared)
  const box = new THREE.BoxGeometry(1, 1, 1), sph = new THREE.SphereGeometry(1, 8, 6), cone = new THREE.ConeGeometry(1, 1, 8, 1, true);
  // ---------- PP / levels ----------
  let ppAcc = 0, ppT = 0;
  function addPP(n, why) { if (!n) return; D.pp += Math.round(n); ppAcc += Math.round(n); ppT = 0.35; if (why) pop(why, '#ffe070');
    while (D.lvl < MAXLV && D.pp >= LV_PP(D.lvl + 1)) levelUp(); hudDraw(); }
  function levelUp() { D.lvl++; const k = D.lvl % 3; let t;
    if (k === 2) { D.hp = (D.hp || 0) + 1; t = `TOUGHNESS ${D.hp} — you take ${Math.round(100 - 10000 / (100 + 12 * D.hp))}% less damage`; }
    else if (k === 0) { D.atk = Math.min(12, (D.atk || 0) + 1); t = `ATTACK ${D.atk} — hits knock out more often`; }
    else { if ((D.slots || 0) < 4) { D.slots = (D.slots || 0) + 1; t = `BAG SPACE +1 column (${D.slots})`; } else { D.atk = Math.min(12, (D.atk || 0) + 1); t = `ATTACK ${D.atk}`; } }
    let card = ''; if (D.lvl % 2 === 0) { const c = learnRandom(); if (c) card = ` · COMBO CARD: ${c.name}`; }
    showBanner(`LEVEL UP!  ${D.lvl}`, t + card); sfx('thud', 0.5); save(); }
  function learnRandom() { const pool = REG.combos.filter(c => !D.cards.includes(c.id)); if (!pool.length) return null; const c = pool[Math.floor(Math.random() * pool.length)]; D.cards.push(c.id); D.scratch = D.scratch.filter(x => x !== c.id); return c; }
  api.learn = (id) => { if (BYID[id] && !D.cards.includes(id)) { D.cards.push(id); save(); } };
  // toughness: wrap life.hurt (damage scaled), PP: wrap life.killZombie
  { const h0 = L.hurt.bind(L); L.hurt = (n, why, limb) => h0(D.hp ? Math.max(1, Math.round(n * 100 / (100 + 12 * D.hp))) : n, why, limb); }
  { const k0 = L.killZombie.bind(L); L.killZombie = (z, by, from, power) => { const was = z.userData.dead; k0(z, by, from, power); if (!was && z.userData.dead && by === 'player') onKill(z); }; }
  function onKill(z) { const it = held(); if (it) addPP(D.scratch.includes(it.id) ? it.pp * 0.5 : it.pp); else addPP(PROPS[P.weapon()] ? 25 : 10); }
  // ---------- HUD: level + PP bar, PP pops, banner ----------
  const css = document.createElement('style'); css.textContent = `#drhud{position:fixed;left:18px;top:118px;z-index:20;font:700 13px Questrial,sans-serif;color:#f4ecd8;text-shadow:0 2px 2px #000;pointer-events:none;letter-spacing:.5px}
#drhud .lv{font-size:22px;color:#ffd040}#drhud .bar{width:150px;height:6px;background:rgba(0,0,0,.55);border:1px solid #f4ecd8;margin-top:3px}#drhud .bar i{display:block;height:100%;background:#ffd040}
#drpp{position:fixed;left:50%;top:30%;transform:translateX(-50%);z-index:25;font:900 30px Questrial,sans-serif;color:#ffe070;text-shadow:0 3px 3px #000,0 0 6px #a06000;pointer-events:none;opacity:0;transition:opacity .25s}
#drban{position:fixed;left:50%;top:20%;transform:translateX(-50%);z-index:40;text-align:center;font:900 44px Questrial,sans-serif;color:#ffd040;text-shadow:0 4px 4px #000;pointer-events:none;display:none}#drban small{display:block;font-size:17px;color:#f4ecd8;margin-top:6px}
#drwb{position:fixed;inset:6% 8%;z-index:60;background:rgba(14,12,10,.94);border:2px solid #c8a050;color:#f4ecd8;font:14px Questrial,sans-serif;display:none;padding:14px 18px;overflow:auto}
#drwb *{box-sizing:border-box}#drwb .col{overflow:hidden}#drwb .card{white-space:normal;overflow-wrap:anywhere}#drwb h2{margin:0 0 8px;color:#ffd040;letter-spacing:3px}#drwb .cols{display:flex;gap:16px}#drwb .col{flex:1;min-width:0}#drwb .it{display:flex;align-items:center;gap:8px;padding:4px 6px;margin:2px 0;background:rgba(255,255,255,.05);cursor:pointer;border:1px solid transparent}
#drwb .it.sel{border-color:#ffd040;background:rgba(255,208,64,.15)}#drwb .it img{width:34px;height:34px;background:rgba(255,255,255,.08)}#drwb .card{padding:3px 6px;margin:2px 0;background:rgba(255,255,255,.04);font-size:12px}#drwb .card b{color:#ffd040}
#drwb .go{display:inline-block;margin-top:10px;padding:8px 18px;background:#c8a050;color:#111;font-weight:900;cursor:pointer;letter-spacing:2px}#drwb .go.off{opacity:.35;pointer-events:none}#drwb .k{opacity:.6;font-size:12px}#drwb .hint{color:#9ad86a}`;
  document.head.appendChild(css);
  const hud = document.createElement('div'); hud.id = 'drhud'; document.body.appendChild(hud);
  const ppEl = document.createElement('div'); ppEl.id = 'drpp'; document.body.appendChild(ppEl);
  const ban = document.createElement('div'); ban.id = 'drban'; document.body.appendChild(ban);
  let banT = 0; function showBanner(a, b) { ban.innerHTML = `${a}<small>${b || ''}</small>`; ban.style.display = 'block'; banT = 4.5; }
  function hudDraw() { const a = LV_PP(D.lvl), b = LV_PP(D.lvl + 1), k = D.lvl >= MAXLV ? 1 : (D.pp - a) / Math.max(1, b - a);
    hud.innerHTML = `<span class="lv">LV ${D.lvl}</span> &nbsp;${D.pp.toLocaleString()} PP<div class="bar"><i style="width:${Math.round(k * 100)}%"></i></div>`; }
  hudDraw();
  // ---------- effects on a zombie ----------
  const addM = (c, o) => new THREE.MeshBasicMaterial({ color: new THREE.Color(c), transparent: true, opacity: o, blending: THREE.AdditiveBlending, depthWrite: false });
  const FO = addM('#ff5a10', 0.75), FI = addM('#ffd040', 0.9), AO = addM('#3ad83a', 0.7), AI = addM('#d8ff7a', 0.85); SHARED.add(FO);
  // additive two-layer flame (outer orange, inner yellow core) so fire reads as fire, not as a traffic cone; flick() each frame
  // flame sprite: a procedural teardrop gradient on 3 crossed additive quads (reads as fire from any angle, PS2-style)
  const flameTex = (() => { const c = document.createElement('canvas'); c.width = 64; c.height = 128; const x = c.getContext('2d'); const g = x.createRadialGradient(32, 100, 3, 32, 84, 70);
    g.addColorStop(0, 'rgba(255,250,210,1)'); g.addColorStop(0.22, 'rgba(255,214,80,1)'); g.addColorStop(0.5, 'rgba(255,110,20,.85)'); g.addColorStop(1, 'rgba(140,20,0,0)'); x.fillStyle = g;
    x.beginPath(); x.moveTo(32, 2); x.bezierCurveTo(46, 34, 62, 70, 57, 100); x.quadraticCurveTo(32, 130, 7, 100); x.bezierCurveTo(2, 70, 18, 34, 32, 2); x.fill();
    x.globalCompositeOperation = 'destination-out'; x.beginPath(); x.moveTo(20, 0); x.quadraticCurveTo(24, 40, 14, 58); x.quadraticCurveTo(10, 30, 20, 0); x.fill(); x.beginPath(); x.moveTo(46, 10); x.quadraticCurveTo(42, 44, 51, 62); x.quadraticCurveTo(56, 36, 46, 10); x.fill();
    const t = new THREE.CanvasTexture(c); t.magFilter = THREE.NearestFilter; t.minFilter = THREE.NearestFilter; return t; })();
  const quad = new THREE.PlaneGeometry(1, 1); quad.translate(0, 0.5, 0);
  const fMat = (c) => new THREE.MeshBasicMaterial({ map: flameTex, color: new THREE.Color(c), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
  const FQ = fMat('#ffffff'), AQ = fMat('#7dff5a');
  function flame(acid = false) { const g = new THREE.Group(), m = acid ? AQ : FQ; for (let i = 0; i < 3; i++) { const o = new THREE.Mesh(quad, m); o.rotation.y = i * Math.PI / 3; o.position.y = -0.5; g.add(o); }
    const ph = Math.random() * 6.28; g.userData.flick = () => { const t = performance.now() / 1000 + ph; g.children.forEach((o, i) => { o.scale.set(0.8 + 0.25 * Math.sin(t * 11 + i * 2), 0.85 + 0.3 * Math.abs(Math.sin(t * 7.3 + i)), 1); }); g.rotation.y += 0.07; }; return g; }
  const fireMat = mb('#ff8a1a', 0.85), iceMat = mb('#bfe8ff', 0.45), boltMat = new THREE.LineBasicMaterial({ color: 0x9ad8ff });
  function burn(z, dur = 1.5, acid = false) { const u = z.userData; if (u.dead) return; if (!u.burnT) { const f = flame(acid); f.scale.set(0.75, 1.35, 0.75); f.position.y = 0.95; z.add(f); u.flame = f; } u.burnT = Math.max(u.burnT || 0, dur); u.burnBy = acid ? 'acid' : 'fire'; }
  function freeze(z, dur = 8) { const u = z.userData; if (u.dead) return; u.frozenT = dur; if (!u.ice) { const m = new THREE.Mesh(box, iceMat); m.scale.set(0.8, 1.95, 0.6); m.position.y = 0.95; z.add(m); u.ice = m; } }
  function shock(z) { const u = z.userData; if (u.dead || u.shockT > 0) return; u.shockT = 0.7; u.stopT = 0.7; const pts = []; for (let i = 0; i < 8; i++) pts.push(new THREE.Vector3((Math.random() - .5) * .5, 0.2 + i * 0.24, (Math.random() - .5) * .5));
    const ln = new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), boltMat); z.add(ln); u.bolt = ln; }
  function kill(z, from, power = 1.5, label) { const u = z.userData; if (u.dead) return; if (u.ice) { z.remove(u.ice); u.ice = null; u.frozenT = 0; }
    if (MS.zombies.includes(z) && MS.active && !u.ambient) { MS.kill(z, label || 'COMBO KILL', 100); return; }
    if (u.gator) { u.dead = true; u.onKill?.(); return; } L.killZombie(z, 'player', from, power); }
  function gore(z, from, it) { if (!z.userData.rig || z.userData.lost?.head) return; initGore(scene, ground); const r = Math.random();
    if (r < 0.3) sever(z, 'head', from, { power: 2.2 }); else if (r < 0.75) sever(z, ['armL', 'armR', 'legL', 'legR'][Math.floor(Math.random() * 4)], from, { power: 1.8, full: true }); }
  // apply one hit from a combo to zombie z
  function hit(z, it, fx = [], from, power = 1) { fx ||= [];
    const u = z.userData; if (u.dead) return false; const has = (t) => fx.find(f => f.t === t);
    u.stopT = Math.max(u.stopT || 0, 0.075);   // hit-stop
    if (u.bossHp > 1) { u.bossHp -= Math.max(1, Math.round((it.mel?.boss || 2) * api.atk)); reactHit(z, from.x, from.y, 0.8); if (u.bossHp > 0) { pop(`${u.bossName || 'BOSS'} — ${u.bossHp} HP`, '#ff8040'); return true; } }
    if (u.frozenT > 0 && !has('freeze')) { initGore(scene, ground); sever(z, 'head', from, { power: 2 }); kill(z, from, 2.2, 'SHATTERED'); pop('SHATTERED!', '#bfe8ff'); return true; }
    for (const f of fx) {
      if (f.t === 'fire') burn(z, Math.min(1.8, (f.dur || 2.5) * 0.6)); else if (f.t === 'acid') burn(z, Math.min(1.8, (f.dur || 2.5) * 0.6), true); else if (f.t === 'freeze') freeze(z, f.dur || 8); else if (f.t === 'shock') shock(z);   // DR2 pace: lit zombies drop in ~1.5 s
      else if (f.t === 'chain') { let last = z; const done = new Set([z]); for (let i = 0; i < (f.n || 3); i++) { const lp = zpos(last); let best = null, bd = 6; for (const o of alive()) { if (done.has(o)) continue; const p = zpos(o), d = Math.hypot(p.x - lp.x, p.y - lp.y); if (d < bd) { bd = d; best = o; } } if (!best) break; done.add(best); shock(best); boltLine(zpos(last), zpos(best)); last = best; } }
      else if (f.t === 'bucket') { bucketHead(z); return true; }
      else if (f.t === 'legs') { initGore(scene, ground); if (z.userData.rig) sever(z, Math.random() < .5 ? 'legL' : 'legR', from, { power: 1.6, full: true }); }
    }
    if (has('fire') || has('acid') || has('shock') || (has('freeze') && !has('kill'))) { reactHit(z, from.x, from.y, 0.6); return true; }   // delayed: they drop from the burn / zap; frozen stand still
    if (has('kill')) { if (has('gore')) gore(z, from, it); kill(z, from, 2, it.name.toUpperCase()); return true; }
    if (has('pop') && z.userData.rig && !z.userData.lost?.head && Math.random() < 0.85) { initGore(scene, ground); sever(z, 'head', from, { power: 2.6 }); kill(z, from, 1.6, 'HEAD POP'); return true; }
    const ko = Math.min(0.99, (it.mel?.ko ?? 0.6) * api.atk * power);
    if (Math.random() < ko) { if (has('gore')) gore(z, from, it); kill(z, from, has('kb') ? 2.1 : 1.6, it.name.toUpperCase()); return true; }
    reactHit(z, from.x, from.y, has('kb') ? 1.2 : 0.8); const kb = has('kb'); if (kb && u.kb) { const p = zpos(z), dx = p.x - from.x, dy = p.y - from.y, l = Math.hypot(dx, dy) || 1; u.kb.x = dx / l * kb.v; u.kb.y = dy / l * kb.v; }
    return true;
  }
  const bucketM = new THREE.CylinderGeometry(0.17, 0.14, 0.32, 10);
  function bucketHead(z) { const u = z.userData, head = u.rig?.bones?.Head; u.bucketT = 2.6; u.speed = 1.6; if (head && !u.bucket) { const m = new THREE.Mesh(bucketM, mb('#8a9096')); m.rotation.x = Math.PI; const s = 1 / (head.getWorldScale(new THREE.Vector3()).x || 1); m.scale.setScalar(s); m.position.y = 0.12 * s; head.add(m); u.bucket = m; } pop('BUCKET HEAD!', '#ffd040'); }
  function boltLine(a, b) { const pts = []; for (let i = 0; i <= 6; i++) { const k = i / 6; const j = i % 6 ? 1 : 0; pts.push(V(a.x + (b.x - a.x) * k + j * (Math.random() - .5) * .5, a.y + (b.y - a.y) * k + j * (Math.random() - .5) * .5, a.z + (b.z - a.z) * k + 1.2 + j * (Math.random() - .5) * .4)); }
    addV(new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), boltMat), 0.18, null); }
  // ---------- explosions ----------
  function explode(x, y, z, r = 4.5, from) {
    const b = new THREE.Mesh(sph, mb('#ffb040', 0.85)); b.position.copy(V(x, y, z + 0.6)); addV(b, 0.45, (m, k) => { m.scale.setScalar(0.4 + r * 0.8 * k); m.material.opacity = 0.85 * (1 - k); });
    const s2 = new THREE.Mesh(sph, mb('#ff5a1a', 0.7)); s2.position.copy(V(x, y, z + 0.4)); addV(s2, 0.3, (m, k) => { m.scale.setScalar(0.3 + r * 0.5 * k); m.material.opacity = 0.7 * (1 - k); });
    for (let i = 0; i < 14; i++) { const d = new THREE.Mesh(box, mb(i % 2 ? '#3a3a3a' : '#c86a1a')); d.scale.setScalar(0.08 + Math.random() * 0.08); d.position.copy(V(x, y, z + 0.5)); const a = Math.random() * 6.28, sp = 3 + Math.random() * 6, vz = 3 + Math.random() * 5;
      addV(d, 1.1, (m, k, dt) => { m.position.x += Math.cos(a) * sp * dt; m.position.z -= Math.sin(a) * sp * dt; m.position.y += (vz - 14 * k * 1.1) * dt; m.rotation.x += dt * 9; }); }
    sfx('thud', 1); window.__sfxBreak?.(); L.noise?.(x, y, 40); initGore(scene, ground);
    for (const o of alive()) { const p = zpos(o), d = Math.hypot(p.x - x, p.y - y); if (d > r) continue; if (o.userData.bossHp > 1) { o.userData.bossHp -= 3; reactHit(o, x, y, 1.1); continue; } if (d < r * 0.6 && o.userData.rig && Math.random() < 0.5) sever(o, ['armL', 'armR', 'legL', 'legR', 'head'][Math.floor(Math.random() * 5)], { x, y }, { power: 2.5, full: true }); kill(o, { x, y }, 2.4, 'BOOM'); }
    const pd = Math.hypot(P.p.x - x, P.p.y - y); if (pd < r * 0.55 && !L.dead) L.hurt(Math.round(22 * (1 - pd / (r * 0.55)) + 6), 'Blast'); shake = 0.35;
  }
  let shake = 0;
  // ---------- melee ----------
  function swing(it, A) {
    dispatchEvent(new CustomEvent('exhibit-shot', { detail: { melee: true } })); const f = fwd(), from = { x: P.p.x, y: P.p.y }, reach = A.reach || 2.6, cosA = Math.cos((A.arc || 100) / 2 * Math.PI / 180);
    const T = []; for (const z of alive()) { const p = zpos(z), dx = p.x - from.x, dy = p.y - from.y, d = Math.hypot(dx, dy); if (d > reach || Math.abs(p.z - P.z) > 2) continue; if (A.arc < 360 && d > 0.4 && (dx * f.x + dy * f.y) / d < cosA) continue; T.push([d, z]); }
    T.sort((a, b) => a[0] - b[0]); const n = Math.max(1, A.cleave || 1); let k = 0;
    for (const [, z] of T.slice(0, n)) if (hit(z, it, A.fx, from, k++ ? 0.85 : 1)) {}
    if (A.arc >= 300) { const r = new THREE.Mesh(new THREE.RingGeometry(0.3, 0.45, 20), mb('#ffffff', 0.5)); r.rotation.x = -Math.PI / 2; r.position.copy(V(P.p.x, P.p.y, P.z + 0.9)); addV(r, 0.25, (m, kk) => { m.scale.setScalar(1 + reach * 2 * kk); m.material.opacity = 0.5 * (1 - kk); }); }
    if (k) { wearHeld(P, 1, pop); sfx('thud', 0.9); const q = it.quips; if (Math.random() < 0.35) pop(q[Math.floor(Math.random() * q.length)], '#ffd040'); shake = Math.max(shake, 0.08); }
    return k;
  }
  // cleave for big base junk (missions.js hook): the zombies beside the one you hit get floored too
  api.cleave = (z0, MEL) => { const f = fwd(), from = { x: P.p.x, y: P.p.y }; let n = (MEL.cleave || 1) - 1; for (const z of alive()) { if (z === z0 || n <= 0) continue; const p = zpos(z), dx = p.x - from.x, dy = p.y - from.y, d = Math.hypot(dx, dy); if (d > 2.7 || (d > .4 && (dx * f.x + dy * f.y) / d < 0.35)) continue; n--; z.userData.stopT = 0.07; if (Math.random() < (MEL.ko || .5) * 0.8) L.killZombie(z, 'player', from, 1.6); else reactHit(z, from.x, from.y, 1.1); } };
  // ---------- projectiles ----------
  const PROJ = []; const projMesh = (pr) => { const g = new THREE.Group(), c = pr.c, s = pr.sz || 0.1, M = (o) => new THREE.Mesh(...o);
    const sh = pr.shape;
    if (sh === 'arrow' || sh === 'spear') { const L0 = sh === 'spear' ? 1.4 : 0.7; const a = new THREE.Mesh(box, mb(sh === 'spear' ? '#c8a070' : '#8a6a3a')); a.scale.set(0.025, 0.025, L0); g.add(a); const t = new THREE.Mesh(new THREE.ConeGeometry(0.035, 0.14, 4), mb(c)); t.rotation.x = Math.PI / 2; t.position.z = L0 / 2; g.add(t); }
    else if (sh === 'blade' || sh === 'boomerang' || sh === 'saw' || sh === 'plate' || sh === 'puck') { const m = new THREE.Mesh(new THREE.CylinderGeometry(s, s, sh === 'puck' ? 0.03 : 0.012, sh === 'boomerang' ? 3 : 10), mb(c)); g.add(m); g.userData.spin = true; }
    else if (sh === 'donut') { g.add(new THREE.Mesh(new THREE.TorusGeometry(s * 0.7, s * 0.35, 5, 8), mb(c))); g.userData.spin = true; }
    else if (sh === 'rocket') { const b = new THREE.Mesh(box, mb(c)); b.scale.set(0.07, 0.07, 0.4); g.add(b); const fl = new THREE.Mesh(sph, mb('#ffd040', 0.9)); fl.scale.set(0.06, 0.06, 0.14); fl.position.z = -0.26; g.add(fl); }
    else if (sh === 'bolt' || sh === 'pellet') { const b = new THREE.Mesh(box, mb(c)); b.scale.set(s * 0.6, s * 0.6, sh === 'bolt' ? 0.6 : s * 2.5); g.add(b); }
    else { const b = new THREE.Mesh(sh === 'gem' ? new THREE.OctahedronGeometry(s) : sph, mb(c, 0.95)); if (sh !== 'gem') b.scale.setScalar(s); g.add(b); }
    return g; };
  function shoot(it, A) {
    const pr = A.proj, f = fwd(), n = pr.n || 1; dispatchEvent(new CustomEvent('exhibit-shot', { detail: { melee: false } }));
    for (let i = 0; i < n; i++) { const sp = (pr.spread || 0), a = Math.atan2(f.y, f.x) + (Math.random() - 0.5) * 2 * sp, up = f.up + (Math.random() - 0.5) * sp, v = pr.spd || 30;
      const m = projMesh(pr); fxg.add(m); PROJ.push({ it, A, pr, m, x: P.p.x + Math.cos(a) * 0.6, y: P.p.y + Math.sin(a) * 0.6, z: P.z + 1.35, vx: Math.cos(a) * v, vy: Math.sin(a) * v, vz: up * v + (pr.grav ? 1.5 : 0), t: 0, pierce: pr.pierce || 0, bounce: pr.bounce || 0, hit: new Set(), back: false }); }
    wearHeld(P, (A.wear || 4) / Math.max(0.01, it.wear), pop); sfx('thud', 0.4); L.noise?.(P.p.x, P.p.y, 18);
  }
  // swept test: a fast round moves ~1 m per frame and would skip a body between frames
  const segD = (x, y, ax, ay, bx, by) => { const dx = bx - ax, dy = by - ay, l2 = dx * dx + dy * dy, t = l2 ? Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / l2)) : 0; return Math.hypot(x - ax - dx * t, y - ay - dy * t); };
  function stepProj(dt) {
    for (let i = PROJ.length - 1; i >= 0; i--) { const s = PROJ[i], pr = s.pr; s.t += dt;
      if (pr.ret && !s.back && s.t > (pr.life || 2) * 0.45) { s.back = true; s.hit.clear(); }
      if (s.back) { const dx = P.p.x - s.x, dy = P.p.y - s.y, d = Math.hypot(dx, dy) || 1, v = pr.spd || 18; s.vx = dx / d * v; s.vy = dy / d * v; s.vz = (P.z + 1.3 - s.z) * 3; if (d < 1.0) { fxg.remove(s.m); PROJ.splice(i, 1); continue; } }
      else s.vz -= (pr.grav || 0) * dt;
      const px0 = s.x, py0 = s.y; s.x += s.vx * dt; s.y += s.vy * dt; s.z += s.vz * dt; s.m.position.copy(V(s.x, s.y, s.z)); s.m.rotation.set(0, Math.atan2(s.vx, -s.vy) + Math.PI, 0); s.m.lookAt(V(s.x + s.vx, s.y + s.vy, s.z + s.vz)); if (s.m.userData.spin) s.m.rotateX(Math.PI / 2), s.m.rotateZ(s.t * 25);
      let end = false; const boom = s.A.fx.find(f => f.t === 'explode');
      for (const z of alive()) { if (s.hit.has(z)) continue; const p = zpos(z); if (segD(p.x, p.y, px0, py0, s.x, s.y) < 0.55 + (pr.sz || 0.1) && s.z > p.z + 0.1 && s.z < p.z + 2.0) { s.hit.add(z);
          if (boom) { explode(s.x, s.y, p.z, boom.r, { x: s.x, y: s.y }); end = true; break; } hit(z, s.it, s.A.fx, { x: s.x - s.vx * 0.05, y: s.y - s.vy * 0.05 }, 1); if (s.pierce-- <= 0 && !pr.ret) { end = true; break; } } }
      const g = ground.at(s.x, s.y);
      if (!end && s.z <= g + 0.05) { if (boom) { explode(s.x, s.y, g, boom.r); end = true; } else if (s.bounce-- > 0) { s.z = g + 0.06; s.vz = Math.abs(s.vz) * 0.5; s.vx *= 0.7; s.vy *= 0.7; } else { const fire = s.A.fx.find(f => f.t === 'fire' && f.r); if (fire) area(s.x, s.y, fire.r, [fire]); end = true; } }
      if (!end && !s.back) { const q = { x: s.x, y: s.y }; if (col.resolve(q, 0.1, s.z - 0.2, 0)) { if (boom) explode(s.x, s.y, s.z - 0.5, boom.r); else if (pr.ret) s.back = true; else if (s.bounce-- > 0) { s.vx *= -0.6; s.vy *= -0.6; } else end = true; } }
      if (s.t > (pr.life || 2.5) * (pr.ret ? 2 : 1)) end = true;
      if (end) { fxg.remove(s.m); PROJ.splice(i, 1); } }
  }
  function area(x, y, r, fx, it = { name: 'FIRE', mel: { ko: 0.5 } }) { for (const z of alive()) { const p = zpos(z); if (Math.hypot(p.x - x, p.y - y) <= r) hit(z, it, fx, { x, y }); }
    if (fx.some(f => f.t === 'fire')) { const gz = ground.at(x, y) + 0.04, pool = new THREE.Mesh(new THREE.CircleGeometry(r * 0.55, 14), addM('#ff6a10', 0.4)); pool.rotation.x = -Math.PI / 2; pool.position.copy(V(x, y, gz)); addV(pool, 3, (mm, k) => { mm.material.opacity = 0.4 * (1 - k * k) * (0.85 + Math.random() * 0.15); });
      for (let i = 0; i < 11; i++) { const m = flame(), a2 = Math.random() * 6.28, rr = Math.sqrt(Math.random()) * r * 0.5, h = 0.45 + Math.random() * 0.75; m.position.copy(V(x + Math.cos(a2) * rr, y + Math.sin(a2) * rr, ground.at(x, y) + 0.5 * h)); m.userData.h = h; addV(m, 2.6 + Math.random() * 0.6, (mm, k) => { const s2 = mm.userData.h * (1 - k * 0.8); mm.scale.set(s2 * 0.7, s2, s2 * 0.7); mm.userData.flick(); }); } }
    if (fx.some(f => f.t === 'freeze')) { const m = new THREE.Mesh(sph, mb('#e8f6ff', 0.55)); m.position.copy(V(x, y, ground.at(x, y) + 0.5)); addV(m, 0.6, (mm, k) => { mm.scale.setScalar(0.5 + r * k); mm.material.opacity = 0.55 * (1 - k); }); } }
  // ---------- beam / cone / stream ----------
  function beam(it, A) { const f = fwd(), from = { x: P.p.x, y: P.p.y }, Lb = A.len || 30, w = (A.w || 0.06) + 0.45; dispatchEvent(new CustomEvent('exhibit-shot', { detail: { melee: false } }));
    const T = []; for (const z of alive()) { const p = zpos(z), dx = p.x - from.x, dy = p.y - from.y, along = dx * f.x + dy * f.y; if (along < 0 || along > Lb) continue; if (Math.abs(dx * f.y - dy * f.x) < w) T.push([along, z]); }
    T.sort((a, b) => a[0] - b[0]); for (const [, z] of T) hit(z, it, A.fx, from, 1);
    const m = new THREE.Mesh(box, mb(A.c || '#80f0ff', 0.8)); const L2 = T.length && !A.fx.some(f => f.t === 'kill' || f.t === 'pop') ? Lb : Lb; m.scale.set(Math.max(0.04, A.w || 0.06), Math.max(0.04, A.w || 0.06), L2);
    m.position.copy(V(from.x + f.x * L2 / 2, from.y + f.y * L2 / 2, P.z + 1.35 + f.up * L2 / 2)); m.lookAt(V(from.x + f.x * L2, from.y + f.y * L2, P.z + 1.35 + f.up * L2)); addV(m, 0.14, (mm, k) => { mm.material.opacity = 0.8 * (1 - k); });
    wearHeld(P, (A.wear || 4) / Math.max(0.01, it.wear), pop); sfx('thud', 0.5); L.noise?.(P.p.x, P.p.y, 20); }
  function coneAtk(it, A, isStream) { const f = fwd(), from = { x: P.p.x, y: P.p.y }, Lc = A.len || 7, cosA = Math.cos(Math.min(179, (A.arc || 70) / 2) * Math.PI / 180); if (!isStream) dispatchEvent(new CustomEvent('exhibit-shot', { detail: { melee: false } }));
    for (const z of alive()) { const p = zpos(z), dx = p.x - from.x, dy = p.y - from.y, d = Math.hypot(dx, dy); if (d > Lc || Math.abs(p.z - P.z) > 2.5) continue; if ((A.arc || 70) < 360 && d > 0.3 && (dx * f.x + dy * f.y) / d < cosA) continue; if (isStream && Math.random() < 0.3) continue; hit(z, it, A.fx, from, isStream ? 0.5 : 1); }
    if (isStream) { for (let i = 0; i < 3; i++) { const m = new THREE.Mesh(sph, (A.fx || []).some(q => q.t === 'fire') ? FO : mb(A.c || '#ff8a1a', 0.75)); const a = Math.atan2(f.y, f.x) + (Math.random() - .5) * (A.arc || 30) * Math.PI / 180, sp = 9 + Math.random() * 5; m.position.copy(V(P.p.x + Math.cos(a) * 0.7, P.p.y + Math.sin(a) * 0.7, P.z + 1.3)); m.scale.setScalar(0.1);
        addV(m, Lc / sp, (mm, k, dt) => { mm.position.x += Math.cos(a) * sp * dt; mm.position.z -= Math.sin(a) * sp * dt; mm.position.y += f.up * sp * dt; mm.scale.setScalar(0.1 + 0.5 * k); mm.material.opacity = 0.75 * (1 - k); }); } }
    else { const m = new THREE.Mesh(cone, mb(A.c || '#ffffff', 0.35)); const ang = (A.arc || 70) >= 360 ? Math.PI : Math.min(1.4, (A.arc || 70) / 2 * Math.PI / 180); m.position.copy(V(P.p.x, P.p.y, P.z + 1.2)); m.lookAt(V(P.p.x + f.x, P.p.y + f.y, P.z + 1.2)); m.rotateX(-Math.PI / 2);
      if ((A.arc || 70) >= 360) { m.geometry = new THREE.RingGeometry(0.2, 0.4, 24); m.rotation.set(-Math.PI / 2, 0, 0); m.position.y = P.z + 0.5; addV(m, 0.3, (mm, k) => { mm.scale.setScalar(1 + Lc * 2.2 * k); mm.material.opacity = 0.5 * (1 - k); }); }
      else addV(m, 0.25, (mm, k) => { const s = Lc * (0.3 + 0.7 * k); mm.scale.set(Math.tan(ang) * s, s, Math.tan(ang) * s); mm.translateY(0); mm.material.opacity = 0.35 * (1 - k); });
      shake = Math.max(shake, 0.12); sfx('thud', 0.7); L.noise?.(P.p.x, P.p.y, 30); }
    wearHeld(P, (A.wear || 1) / Math.max(0.01, it.wear), pop); }
  // ---------- deployables ----------
  const DEP = [];
  function deploy(it, A) { const f = fwd(), x = P.p.x + f.x * 1.4, y = P.p.y + f.y * 1.4, z = ground.at(x, y); const g = new THREE.Group(); buildParts(g, it.model); g.position.copy(V(x, y, z)); g.rotation.y = Math.atan2(f.x, -f.y) + Math.PI;
    (window.__MALLS?.groupAt?.(x, y) || fxg).add(g); DEP.push({ it, A, g, x, y, z, t: 0, tick: 0 }); dropHeld(); pop(`${it.name.toUpperCase()} DEPLOYED`, A.c || '#ffd040'); sfx('thud', 0.6); }
  function dropHeld() { const s = P.loadout[P.activeSlot] === P.weapon() ? P.activeSlot : (P.activeSlot === 'primary' ? 'secondary' : 'primary'); P.loadout[s] = null; if (P.cond) delete P.cond[s]; SV.loadout = { ...P.loadout }; SV.lc = { ...(P.cond || {}) }; save(); }
  function stepDep(dt) { for (let i = DEP.length - 1; i >= 0; i--) { const d = DEP[i], A = d.A; d.t += dt; d.tick -= dt;
      if (A.kind === 'lure') { if (d.tick <= 0) { d.tick = 0.5; L.noise?.(d.x, d.y, A.fx.find(f => f.t === 'lure')?.r || 16); for (const z of alive()) { const p = zpos(z); if (Math.hypot(p.x - d.x, p.y - d.y) < A.r) hit(z, d.it, A.fx.filter(f => f.t !== 'lure'), d); } const s = new THREE.Mesh(sph, mb(['#ff6ad8', '#ffd040', '#6ad8ff'][Math.floor(Math.random() * 3)], .9)); s.scale.setScalar(.06); s.position.copy(V(d.x, d.y, d.z + 0.5)); const a = Math.random() * 6.28; addV(s, 1, (m, k, dt2) => { m.position.x += Math.cos(a) * dt2; m.position.z -= Math.sin(a) * dt2; m.position.y += (4 - 8 * k) * dt2; }); } }
      else if (A.kind === 'turret') { d.g.rotation.y += dt * 0.6; if (d.tick <= 0) { d.tick = 0.22; let best = null, bd = A.r; for (const z of alive()) { const p = zpos(z), e = Math.hypot(p.x - d.x, p.y - d.y); if (e < bd) { bd = e; best = z; } }
          if (best) { const p = zpos(best); d.g.rotation.y = Math.atan2(p.x - d.x, -(p.y - d.y)) + Math.PI; boltTrace(d, p); if (Math.random() < 0.45) { if (Math.random() < .3) gore(best, d, d.it); kill(best, d, 1.4, 'FREEDOM'); } else reactHit(best, d.x, d.y, 0.5); sfx('shot', 0.25); } } }
      else if (A.kind === 'field') { if (d.tick <= 0) { d.tick = 0.45; area(d.x, d.y, A.r, A.fx, d.it); const r = new THREE.Mesh(new THREE.RingGeometry(A.r - 0.2, A.r, 24), mb(A.c, 0.5)); r.rotation.x = -Math.PI / 2; r.position.copy(V(d.x, d.y, d.z + 0.1)); addV(r, 0.4, (m, k) => { m.material.opacity = 0.5 * (1 - k); }); } }
      else if (A.kind === 'swarm') { if (d.tick <= 0) { d.tick = 0.35; const T = alive().filter(z => { const p = zpos(z); return Math.hypot(p.x - d.x, p.y - d.y) < A.r; }); const z = T[Math.floor(Math.random() * T.length)]; if (z) { const p = zpos(z); boltTrace(d, p, '#d8b01a'); kill(z, d, 1.2, 'STUNG'); } } }
      if (d.t > (A.dur || 10)) { d.g.parent?.remove(d.g); DEP.splice(i, 1); } } }
  function boltTrace(a, p, c = '#ffe080') { const m = new THREE.Mesh(box, mb(c, .9)); const dx = p.x - a.x, dy = p.y - a.y, L3 = Math.hypot(dx, dy); m.scale.set(0.03, 0.03, L3); m.position.copy(V(a.x + dx / 2, a.y + dy / 2, (a.z || p.z) + 0.6)); m.lookAt(V(p.x, p.y, p.z + 1.1)); addV(m, 0.07, null); }
  // ---------- fire(): the missions.js click hook ----------
  let nextT = 0, lmb = false;
  addEventListener('mousedown', (e) => { if (e.button === 0) lmb = true; }); addEventListener('mouseup', (e) => { if (e.button === 0) lmb = false; });
  api.fire = () => { const it = held(); if (!it || P.driving) return false; const A = it.atk || { t: 'melee' }, now = performance.now() / 1000; if (now < nextT) return true;
    // combo swings work on foot and off the board alike (the board ride keeps going)
    nextT = now + (A.rate || 0.45);
    if (A.t === 'melee') swing(it, A); else if (A.t === 'ranged') shoot(it, A); else if (A.t === 'beam') beam(it, A); else if (A.t === 'cone') coneAtk(it, A, false); else if (A.t === 'stream') coneAtk(it, A, true);
    else if (A.t === 'throw') { if (!props?.throwHeld?.()) return false; } else if (A.t === 'deploy') deploy(it, A);
    else if (A.t === 'use') { L.hp = Math.min(100, L.hp + (A.heal || 20)); pop(`${it.name}: +${A.heal || 20} HP`, '#80e080'); wearHeld(P, (A.wear || 17) / Math.max(0.01, it.wear), pop); sfx('thud', 0.3); }
    return true; };
  api.impact = (s) => { const it = s.pr.dr, A = it.atk; const g = ground.at(s.x, s.y), z0 = Math.max(g, s.z - 0.5); const boom = A.fx.find(f => f.t === 'explode'), fr = A.fx.find(f => f.t === 'fire'), fz = A.fx.find(f => f.t === 'freeze');
    if (boom) explode(s.x, s.y, z0, boom.r); if (fr) area(s.x, s.y, fr.r || 3, [fr], it); if (fz) area(s.x, s.y, fz.r || 5, [fz], it); if (A.fx.some(f => f.t === 'paint')) for (let i = 0; i < 10; i++) window.__BLOODFX?.splat?.(s.x + (Math.random() - .5) * 4, s.y + (Math.random() - .5) * 4, 'clown', 0.6);
    if (!boom && !fr && !fz) { window.__sfxBreak?.(); } };
  // ---------- tick ----------
  let stT = 0;
  (window.__TICKS ||= []).push((dt) => {
    if (ppT > 0) { ppT -= dt; ppEl.textContent = `+${ppAcc.toLocaleString()} PP`; ppEl.style.opacity = '1'; } else if (ppAcc) { ppEl.style.opacity = '0'; ppAcc = 0; }
    if (banT > 0 && (banT -= dt) <= 0) ban.style.display = 'none';
    // streams: hold the button
    const it = held(); if (it && it.atk?.t === 'stream' && lmb && !MS.blocking && !window.__INV?.open && !P.driving) { stT -= dt; if (stT <= 0) { stT = it.atk.rate || 0.1; coneAtk(it, it.atk, true); } }
    // burning / shocked / bucketed / frozen dead
    for (const z of L.zombies) { const u = z.userData;
      if (u.burnT > 0) { u.burnT -= dt; if (u.flame) u.flame.userData.flick(); if (u.dead || u.burnT <= 0) { if (u.flame) { u.flame.parent?.remove(u.flame); u.flame = null; } if (!u.dead) { u.burnT = 0; kill(z, P.p, 1.2, u.burnBy === 'acid' ? 'MELTED' : 'BURNED'); } } }
      if (u.shockT > 0) { u.shockT -= dt; if (u.bolt) { u.bolt.visible = Math.random() < 0.7; z.rotation.y += (Math.random() - .5) * 0.6; } if (u.shockT <= 0 || u.dead) { if (u.bolt) { u.bolt.parent?.remove(u.bolt); u.bolt = null; } if (!u.dead) kill(z, P.p, 1.3, 'FRIED'); } }
      if (u.bucketT > 0) { u.bucketT -= dt; if (Math.random() < dt * 6) window.__BLOODFX?.spray?.(u.x, u.y, z.position.y + 1.6, 'zombie', Math.random() - .5, Math.random() - .5, 6); if (u.bucketT <= 0 && !u.dead) kill(z, P.p, 1.2, 'DRILLED'); }
      if (u.ice && (u.dead || !(u.frozenT > 0))) { u.ice.parent?.remove(u.ice); u.ice = null; } }
    stepProj(dt); stepDep(dt);
    for (let i = vfx.length - 1; i >= 0; i--) { const v = vfx[i]; v.t += dt; const k = Math.min(1, v.t / v.dur); v.f?.(v.m, k, dt); if (v.t >= v.dur) { v.m.parent?.remove(v.m); if (v.m.userData.ownMat) v.m.material.dispose(); vfx.splice(i, 1); } }
    if (shake > 0) { shake -= dt; const c = window.__camera; if (c && !window.__POST) { c.position.x += (Math.random() - .5) * shake * 0.5; c.position.y += (Math.random() - .5) * shake * 0.5; } }
    tickBench(dt);
  });
  // ---------- workbenches ----------
  const benches = []; let benchesBuilt = false;
  function benchModel() { const g = new THREE.Group(); buildParts(g, [
      { s: 'b', d: [1.6, 0.07, 0.75], c: '#8a6a3a', p: [0, 0.9, 0] }, ...[[-0.72, -0.3], [0.72, -0.3], [-0.72, 0.3], [0.72, 0.3]].map(([x, z]) => ({ s: 'b', d: [0.07, 0.88, 0.07], c: '#3a3a3a', p: [x, 0.44, z] })),
      { s: 'b', d: [1.5, 0.04, 0.6], c: '#5a4a2a', p: [0, 0.25, 0] }, { s: 'b', d: [1.6, 0.9, 0.04], c: '#c8b088', p: [0, 1.4, -0.36] },
      { s: 'b', d: [0.18, 0.12, 0.14], c: '#2a5aa8', p: [-0.6, 1.0, 0.1] }, { s: 'b', d: [0.05, 0.05, 0.22], c: '#9aa0a6', p: [-0.6, 1.08, 0.1] },
      { s: 'b', d: [0.3, 0.03, 0.06], c: '#c81e1e', p: [0.3, 0.95, 0.15], r: [0, 0.4, 0] }, { s: 'c', d: [0.02, 0.02, 0.35, 6], c: '#7a5030', p: [-0.2, 1.35, -0.33], r: [0, 0, 1.2] },
      { s: 'b', d: [0.32, 0.04, 0.02], c: '#9aa0a6', p: [0.35, 1.55, -0.33] }, { s: 'b', d: [0.04, 0.3, 0.02], c: '#e8c81a', p: [0.0, 1.5, -0.33] }, { s: 'b', d: [0.5, 0.12, 0.002], c: '#1a1a1a', p: [0, 1.78, -0.335] }]);
    const c = document.createElement('canvas'); c.width = 256; c.height = 64; const x = c.getContext('2d'); x.fillStyle = '#1a1a1a'; x.fillRect(0, 0, 256, 64); x.fillStyle = '#ffd040'; x.font = 'bold 34px Questrial,sans-serif'; x.textAlign = 'center'; x.fillText('WORKBENCH', 128, 44);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; const s = new THREE.Mesh(new THREE.PlaneGeometry(0.62, 0.155), new THREE.MeshBasicMaterial({ map: t })); s.position.set(0, 1.86, -0.33); g.add(s); return g; }
  function buildBenches() { const A = window.__MALLS; if (!A?.malls?.length) return false;
    for (const m of A.malls) { const O = m.def.O; for (const s of m.safe || []) { const w = s[2] - s[0], h = s[3] - s[1], alongU = w >= h;
        // against the long wall, at its middle, facing into the room
        const u = alongU ? (s[0] + s[2]) / 2 : s[0] + 0.55, v = alongU ? s[1] + 0.55 : (s[1] + s[3]) / 2, x = O.x + u, y = O.y + v, z = ground.at(x, y);
        const g = benchModel(); g.position.copy(V(x, y, z)); g.rotation.y = alongU ? Math.PI : -Math.PI / 2; m.def.g.add(g); benches.push({ x: x + (alongU ? 0 : 0.6), y: y + (alongU ? 0.6 : 0), z, g, mall: m.spec.id }); } }
    return true; }
  api.benches = benches;
  const prompt = document.createElement('div'); prompt.style.cssText = 'position:fixed;left:50%;bottom:31%;transform:translateX(-50%);font:600 15px Questrial,sans-serif;color:#ffd040;text-shadow:0 2px 3px #000;pointer-events:none;display:none;z-index:30'; document.body.appendChild(prompt);
  let nearB = null;
  function tickBench() { if (!benchesBuilt) benchesBuilt = buildBenches(); tickPosters(); nearB = null; for (const b of benches) if (Math.hypot(P.p.x - b.x, P.p.y - b.y) < 2.0 && Math.abs(P.z - b.z) < 1.5) nearB = b;
    const show = nearB && !wb.open && !MS.blocking && !window.__INV?.open; const showP = !show && nearPo && !wb.open && !MS.blocking && !window.__INV?.open; prompt.style.display = show || showP ? 'block' : 'none'; if (show) prompt.textContent = 'B — WORKBENCH  (combine two items into a combo weapon)'; else if (showP) prompt.textContent = D.cards.includes(nearPo.c.id) ? `${nearPo.c.name} (known)` : `B — READ COMBO CARD: ${nearPo.c.name}`; }
  // ---------- combo-card posters ----------
  const posters = []; let postersBuilt = false; const PH = (a, b) => { const h = Math.sin(a * 12.9898 + b * 78.233) * 43758.5453; return h - Math.floor(h); };
  function posterTex(c) { const cv = document.createElement('canvas'); cv.width = 128; cv.height = 176; const x = cv.getContext('2d'); x.fillStyle = '#1a1612'; x.fillRect(0, 0, 128, 176); x.fillStyle = '#ffd040'; x.fillRect(4, 4, 120, 30);
    x.fillStyle = '#1a1612'; x.font = 'bold 17px Questrial,sans-serif'; x.textAlign = 'center'; x.fillText('COMBO CARD', 64, 25); x.fillStyle = '#f4ecd8'; x.font = 'bold 19px Questrial,sans-serif';
    const words = c.name.split(' '); let line = '', y = 64; for (const w of words) { if (x.measureText(line + w).width > 116 && line) { x.fillText(line.trim(), 64, y); y += 22; line = ''; } line += w + ' '; } x.fillText(line.trim(), 64, y);
    x.font = '12px Questrial,sans-serif'; x.fillStyle = '#c8b890'; y += 26; for (const alt of c.ing) { x.fillText(alt[0].slice(0, 20), 64, y); y += 15; if (y < 150) { x.fillText('+', 64, y); y += 14; } } x.strokeStyle = '#ffd040'; x.lineWidth = 3; x.strokeRect(2, 2, 124, 172);
    const t = new THREE.CanvasTexture(cv); t.magFilter = THREE.NearestFilter; return t; }
  function posterModel(c) { const g = new THREE.Group(); buildParts(g, [{ s: 'b', d: [0.04, 1.5, 0.04], c: '#6a4a2a', p: [-0.32, 0.72, -0.1], r: [-0.18, 0, 0] }, { s: 'b', d: [0.04, 1.5, 0.04], c: '#6a4a2a', p: [0.32, 0.72, -0.1], r: [-0.18, 0, 0] }, { s: 'b', d: [0.04, 1.4, 0.04], c: '#6a4a2a', p: [0, 0.68, -0.32], r: [0.3, 0, 0] }, { s: 'b', d: [0.74, 0.98, 0.03], c: '#2a2420', p: [0, 1.0, 0.0], r: [-0.18, 0, 0] }]);
    const pm = new THREE.Mesh(new THREE.PlaneGeometry(0.66, 0.9), new THREE.MeshBasicMaterial({ map: posterTex(c) })); pm.position.set(0, 1.0, 0.02); pm.rotation.x = -0.18; g.add(pm); const pb = pm.clone(); pb.rotation.set(0.18, Math.PI, 0); pb.position.set(0, 1.0, -0.03); g.add(pb); return g; }   // printed on both faces (A-frame)
  function buildPosters() { const S = window.__DRSPOTS, A = window.__MALLS; if (!S?.length || !A?.malls?.length) return false; const per = {}, pool = REG.combos.filter(c => !REG.startCards.includes(c.id)); let n = 0;
    for (const sp of S) { const m = A.malls.find(mm => mm.inside?.(sp.x, sp.y) || A.groupAt?.(sp.x, sp.y) === mm.def.g); if (!m) continue; const k = m.spec.id; per[k] ??= 0; if (per[k] >= 7 || PH(sp.x, sp.y) > 0.12) continue;
      if (posters.some(p => Math.hypot(p.x - sp.x, p.y - sp.y) < 25)) continue; const c = pool[(n++ * 7 + Math.floor(PH(sp.y, sp.x) * pool.length)) % pool.length]; if (posters.some(p => p.c === c)) continue;
      const g = posterModel(c), ox = Math.cos(sp.yaw || 0) * 0.9, oy = Math.sin(sp.yaw || 0) * 0.9; g.position.copy(V(sp.x + ox, sp.y + oy, sp.z ?? ground.at(sp.x, sp.y))); g.rotation.y = (sp.yaw || 0) + Math.PI / 2; m.def.g.add(g); posters.push({ x: sp.x + ox, y: sp.y + oy, z: g.position.y, g, c, mall: k }); per[k]++; }
    // malls with few placed props (Confed): top up to 5 posters on ground-floor walkways, away from the safe room
    for (const m of A.malls) { const sp = m.spec, O = m.def.O, k = sp.id, safe = m.safe || []; per[k] ??= 0; if (!sp.walk?.length) continue; let s = (sp.seed || 11) * 97 + 3; const r = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
      for (let tries = 0; tries < 300 && per[k] < 5; tries++) { const w = sp.walk[Math.floor(r() * sp.walk.length)]; if ((w[5] || 0) !== 0 || w[2] - w[0] < 4 || w[3] - w[1] < 4) continue; const u = w[0] + 1.5 + r() * (w[2] - w[0] - 3), v = w[1] + 1.5 + r() * (w[3] - w[1] - 3), x = O.x + u, y = O.y + v;
        if (safe.some(q => u > q[0] - 4 && u < q[2] + 4 && v > q[1] - 4 && v < q[3] + 4) || posters.some(p => Math.hypot(p.x - x, p.y - y) < 22)) continue; const c = pool[(n++ * 7 + Math.floor(PH(y, x) * pool.length)) % pool.length]; if (posters.some(p => p.c === c)) continue;
        const g = posterModel(c); g.position.copy(V(x, y, ground.at(x, y))); g.rotation.y = r() * 6.28; m.def.g.add(g); posters.push({ x, y, z: g.position.y, g, c, mall: k }); per[k]++; } }
    api.posters = posters; return true; }
  function tickPosters() { if (!postersBuilt && benchesBuilt) postersBuilt = buildPosters(); nearPo = null; for (const p of posters) if (Math.hypot(P.p.x - p.x, P.p.y - p.y) < 1.8 && Math.abs(P.z - p.z) < 1.6) nearPo = p; }
  let nearPo = null;
  function readPoster(p) { if (D.cards.includes(p.c.id)) { pop(`Already know ${p.c.name}`, '#c8b890'); return; } D.cards.push(p.c.id); D.scratch = D.scratch.filter(x => x !== p.c.id); save(); showBanner('COMBO CARD', `${p.c.name} = ${p.c.ing.map(a => a[0]).join(' + ')}`); addPP(250, 'COMBO CARD'); sfx('thud', 0.6); }
  api.readPoster = readPoster;
  // ---------- workbench UI ----------
  const wb = { open: false, sel: [], msg: '' }; const el = document.createElement('div'); el.id = 'drwb'; document.body.appendChild(el);
  function owned() { const out = []; for (const s of ['primary', 'secondary']) { const n = P.loadout[s]; if (n && !/skateboard/i.test(n)) out.push({ ref: 'slot:' + s, n, where: s.toUpperCase() }); }
    for (const w of SV.wpn || []) if (ITEMS[w.n]?.melee || PROPS[w.n] || GUNS[w.n]) out.push({ ref: 'wpn:' + w.id, n: w.n, where: 'BAG', c: w.c });
    for (const [n, k] of Object.entries(SV.inv || {})) if (k > 0 && REG.combos.some(c => c.ing.some(a => a.includes(n)))) out.push({ ref: 'inv:' + n, n, where: 'BAG ×' + k });
    return out; }
  const iconOf = (n) => { const p = PROPS[n]; return p?.icon ? `icons/${p.icon}.svg` : GUNS[n] ? `icons/${GUNS[n].icon}.svg` : 'icons/crowbar.svg'; };
  function render() { const O = owned(); wb.sel = wb.sel.filter(r => O.some(o => o.ref === r));
    const S = wb.sel.map(r => O.find(o => o.ref === r)), rc = S.length === 2 ? recipeFor(S[0].n, S[1].n) : null, known = rc && D.cards.includes(rc.id);
    const mine = O.map(o => { const uses = REG.combos.filter(c => D.cards.includes(c.id) && c.ing.some(a => a.includes(o.n))).length; return `<div class="it${wb.sel.includes(o.ref) ? ' sel' : ''}" data-r="${o.ref}"><img src="${iconOf(o.n)}"><div><b>${o.n}</b><br><span class="k">${o.where}${o.c != null ? ' · ' + Math.round(o.c) + '%' : ''}${uses ? ' · in ' + uses + ' known card' + (uses > 1 ? 's' : '') : ''}</span></div></div>`; }).join('') || '<div class="k">Nothing to combine. Pick up junk (X) — tools, sports gear, kitchen stuff, toys — and bring two pieces here.</div>';
    const res = S.length < 2 ? `<div class="k">Pick two items on the left.</div>` : rc ? `<img src="icons/${rc.icon}.svg" style="width:96px;height:96px;background:rgba(255,255,255,.08)"><h3 style="margin:6px 0;color:#ffd040">${rc.name}</h3><div class="k">${rc.src.replace('DR2', 'Dead Rising 2').replace('CW', 'Case West').replace('OTR', 'Off the Record').replace('CZ', 'Case Zero')} · ${rc.pp} PP per kill${known ? '' : ' (½ without the card)'}</div><p>${rc.desc}</p>${known ? '<div class="hint">You have this combo card.</div>' : '<div class="k">No card for this one — you can still try it (scratch card, half PP).</div>'}<div class="go" data-a="go">COMBINE</div>`
      : `<div class="k">These two don't go together.</div>`;
    const cards = REG.combos.filter(c => D.cards.includes(c.id)).map(c => `<div class="card"><b>${c.name}</b> = ${c.ing.map(a => a.length > 2 ? a[0] + ' (or similar)' : a.join(' / ')).join(' + ')}</div>`).join('');
    const scr = REG.combos.filter(c => D.scratch.includes(c.id)).map(c => `<div class="card">${c.name} <span class="k">(scratch)</span> = ${c.ing.map(a => a[0]).join(' + ')}</div>`).join('');
    el.innerHTML = `<h2>WORKBENCH</h2><div class="k">LV ${D.lvl} · ${D.pp.toLocaleString()} PP · ${D.cards.length}/${REG.combos.length} combo cards${REG.mods.length ? ' · mods: ' + REG.mods.join(', ') : ''} · B / Esc to close</div>${wb.msg ? `<div class="hint" style="margin:6px 0">${wb.msg}</div>` : ''}
      <div class="cols" style="margin-top:8px"><div class="col"><b>YOUR ITEMS</b>${mine}</div><div class="col" style="text-align:center"><b>RESULT</b><div style="margin-top:10px">${res}</div></div><div class="col"><b>COMBO CARDS</b>${cards}${scr}<div class="k" style="margin-top:6px">${REG.combos.length - D.cards.length - D.scratch.length} still unknown. Level up and rescue people to learn more.</div></div></div>`;
  }
  el.addEventListener('click', (e) => { const r = e.target.closest('[data-r]')?.dataset.r, a = e.target.closest('[data-a]')?.dataset.a;
    if (r) { if (wb.sel.includes(r)) wb.sel = wb.sel.filter(x => x !== r); else { wb.sel.push(r); if (wb.sel.length > 2) wb.sel.shift(); } wb.msg = ''; render(); }
    if (a === 'go') combine(); });
  function take(o) { const [k, v] = [o.ref.slice(0, o.ref.indexOf(':')), o.ref.slice(o.ref.indexOf(':') + 1)];
    if (k === 'slot') { P.loadout[v] = null; if (P.cond) delete P.cond[v]; return v; } if (k === 'wpn') { const i = SV.wpn.findIndex(w => w.id === v); if (i >= 0) SV.wpn.splice(i, 1); delete SV.gpos?.[v]; return null; } SV.inv[v]--; return null; }
  function combine() { const O = owned(), S = wb.sel.map(r => O.find(o => o.ref === r)); if (S.length !== 2 || S.some(s => !s)) return; const rc = recipeFor(S[0].n, S[1].n); if (!rc) return;
    const slots = S.map(take).filter(Boolean), slot = slots[0]; const known = D.cards.includes(rc.id);
    if (slot) { P.loadout[slot] = rc.name; P.cond ??= {}; P.cond[slot] = 100; if (P.skin) delete P.skin[slot]; P.activeSlot = slot; } else SV.wpn.push({ id: 'w' + Math.random().toString(36).slice(2, 9), n: rc.name, c: 100 });
    if (!known && !D.scratch.includes(rc.id)) D.scratch.push(rc.id);
    const first = !D.made[rc.id]; D.made[rc.id] = (D.made[rc.id] || 0) + 1; SV.loadout = { ...P.loadout }; SV.lc = { ...(P.cond || {}) }; save();
    wb.sel = []; wb.msg = `Made a ${rc.name}${slot ? ' — in your ' + slot + ' hand' : ' — in your bag'}.${known ? '' : ' SCRATCH CARD recorded.'}`; render();
    showBanner(rc.name.toUpperCase(), known ? 'COMBO WEAPON' : 'SCRATCH CARD — combo weapon'); sfx('thud', 0.8); if (first) addPP(500, `NEW COMBO: ${rc.name}`); }
  function setOpen(on) { wb.open = on; el.style.display = on ? 'block' : 'none'; api.wbOpen = on; if (on) { const I = window.__INV; if (I?.st && !I.st.open) I.st.tab = 'INV'; for (const k of [...(P.keys || [])]) P.keyUp?.(k); if (document.pointerLockElement) document.exitPointerLock(); wb.msg = ''; render(); } }
  addEventListener('keydown', (e) => { if (e.repeat) return;
    if (wb.open && (e.code === 'Escape' || e.code === 'KeyB')) { e.preventDefault(); e.stopImmediatePropagation(); setOpen(false); return; }
    if (e.code === 'KeyB' && !nearB && nearPo && !wb.open && !MS.blocking && !window.__INV?.open && !P.driving) { e.preventDefault(); e.stopImmediatePropagation(); readPoster(nearPo); return; }
    if (e.code === 'KeyB' && nearB && !wb.open && !MS.blocking && !window.__INV?.open && !P.driving) { e.preventDefault(); e.stopImmediatePropagation(); setOpen(true); } }, true);
  api.open = () => setOpen(true); api.close = () => setOpen(false); api.combine = (a, b) => { wb.sel = [a, b]; combine(); };
  // QA / modding console helpers
  api.give = (idOrName, slot = 'primary') => { const it = BYID[idOrName] || BYNAME[idOrName]; if (!it) return false; P.loadout[slot] = it.name; P.cond ??= {}; P.cond[slot] = 100; P.activeSlot = slot; return true; };
  api.addPP = addPP; api.explode = explode; api.reg = REG; api.learnRandom = () => { const c = learnRandom(); if (c) save(); return c; }; api.banner = showBanner; api.hideBanner = () => { ban.style.display = 'none'; banT = 0; };
  try { api.esc = installEscort({ scene, ground, P, L, MS, dr: api }); } catch (e) { console.warn('dr escort', e); }
  try { api.boss = installBoss({ scene, ground, P, L, MS, dr: api }); } catch (e) { console.warn('dr boss', e); }
  try { api.food = installFood({ ground, P, L, MS }); } catch (e) { console.warn('dr food', e); }
  try { api.bikesApi = installBikes({ scene, ground, col, P, L, MS, dr: api }); } catch (e) { console.warn('dr bikes', e); }
  try { api.hordes = installHordes({ L, P, col, ground }); } catch (e) { console.warn('dr hordes', e); }
  try { api.extras = installExtras({ P, L, MS, dr: api, camera: window.__camera }); } catch (e) { console.warn('dr extras', e); }
  try { api.feel = installFeel({ P, L, MS, dr: api }); } catch (e) { console.warn('dr feel', e); }
  return api;
}
