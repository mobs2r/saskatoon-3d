// THE SWORDSMAN (user t364u): on the waterline pad of the Traffic Bridge's sheared centre pier (world.js __pad), reached by walking or
// skating down the ramped east-middle span from Victoria Ave. A man sits cross-legged, meditating, a sword driven upright into the
// concrete beside him and a severed killer-clown head in a PURPLE pool (the one exception to pink/green clown blood — user's call).
// No "!" marker. T: three click-through lines ("Leave me or end my suffering." / "...neither are those clowns..." / maniacal laughing).
// After that: T takes the sword (most powerful sharp melee in the game, items.js MELEE), or strike him down (any hit kills him; he
// does not fight back). Once the talk has happened and you're > 140 m away he is gone for good — taking the sword with him if you
// left it. State persists in the save (SV.sword = { talked, taken, killed, gone }).
import * as THREE from 'three';
import { V } from './world.js';
import { makeRigged, npcReady } from './npc.js';
import { Save } from './missions.js';
import { swordMesh } from './swordmesh.js';
export const SWORD_NAME = "Swordsman's Sword";
const GONE_R = 140;
const disc = (() => { let t = null; return () => t || (t = (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'); g.fillStyle = '#fff';
  g.beginPath(); g.arc(32, 32, 20, 0, 6.283); g.fill(); for (let i = 0; i < 14; i++) { const a = i / 14 * 6.283 + Math.random() * 0.3, r = 20 + Math.random() * 10; g.beginPath(); g.arc(32 + Math.cos(a) * r, 32 + Math.sin(a) * r, 2 + Math.random() * 4, 0, 6.283); g.fill(); }
  const tx = new THREE.CanvasTexture(c); tx.magFilter = THREE.NearestFilter; return tx; })()); })();
const MB = (c, o = {}) => new THREE.MeshBasicMaterial({ color: c, ...o });
function decal(grp, x, y, z, s, col, rot = 0) { const m = new THREE.Mesh(new THREE.PlaneGeometry(s, s).rotateX(-Math.PI / 2), MB(col, { map: disc(), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3 }));
  m.position.copy(V(x, y, z + 0.012)); m.rotation.y = rot; m.renderOrder = 3; grp.add(m); return m; }
function clownHead() {   // severed killer-clown head: white greasepaint, red nose, diamond eyes, matted rainbow wig, purple stump
  const g = new THREE.Group();
  g.add(new THREE.Mesh(new THREE.SphereGeometry(0.135, 10, 8).scale(1, 1.12, 1), MB(0xf2eee6)));
  const nose = new THREE.Mesh(new THREE.SphereGeometry(0.035, 8, 6), MB(0xd01818)); nose.position.set(0, 0.0, 0.135); g.add(nose);
  for (const s of [-1, 1]) { const e = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.04, 0.01).rotateZ(Math.PI / 4), MB(0x101018)); e.position.set(s * 0.05, 0.05, 0.128); g.add(e);
    const d = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.05, 0.01), MB(0x1a3ad0)); d.position.set(s * 0.05, 0.1, 0.122); g.add(d); }
  const mouth = new THREE.Mesh(new THREE.TorusGeometry(0.05, 0.012, 4, 10, Math.PI).rotateZ(Math.PI), MB(0xb01020)); mouth.position.set(0, -0.06, 0.122); g.add(mouth);
  const WIG = [0xff3030, 0x30b0ff, 0xffd820, 0x40e060, 0xff50c0];
  for (let i = 0; i < 16; i++) { const a = i / 16 * 6.283, t = new THREE.Mesh(new THREE.SphereGeometry(0.055 + (i % 3) * 0.01, 6, 5), MB(WIG[i % WIG.length])); t.position.set(Math.cos(a) * 0.13, 0.06 + (i % 2) * 0.05, Math.sin(a) * 0.12 - 0.02); g.add(t); }
  const stump = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.08, 0.02, 10), MB(0x5a1488)); stump.position.y = -0.15; g.add(stump);
  g.traverse(o => { o.frustumCulled = false; }); return g;
}
// cross-legged, hands on the knees, head bowed (npc.js calls u.poseFn after the idle clip each frame)
function meditate(r, u, rot) {
  const B = r.bones, m = r.model, sc = m.scale.x || 1;
  if (u.slain) { m.rotation.order = 'ZYX'; m.rotation.z = 1.3; m.position.set(0.35, -0.72 * sc, 0); rot(r, B.thigh_l, [1, 0, 0], -1.2); rot(r, B.thigh_r, [1, 0, 0], -0.9); rot(r, B.calf_l, [1, 0, 0], 1.2); rot(r, B.calf_r, [1, 0, 0], 0.8); return; }
  m.position.set(0, -0.8 * sc, 0); const br = Math.sin(performance.now() / 1000 * 0.9) * 0.02, L = u.laughT > 0 ? Math.sin(performance.now() / 1000 * 22) * 0.08 * Math.min(1, u.laughT) : 0;
  for (const [n, s] of [['thigh_l', 1], ['thigh_r', -1]]) { rot(r, B[n], [1, 0, 0], -1.5); rot(r, B[n], [0, 1, 0], s * 0.95); }
  for (const [n, s] of [['calf_l', 1], ['calf_r', -1]]) { rot(r, B[n], [1, 0, 0], 2.55); rot(r, B[n], [0, 1, 0], s * 0.35); }
  rot(r, B.spine_01, [1, 0, 0], 0.06 + br); rot(r, B.spine_03, [1, 0, 0], -0.05 + L); rot(r, B.neck_01, [1, 0, 0], (u.laughT > 0 ? -0.5 : 0.32) + L);
  for (const [a, f, s] of [['upperarm_l', 'lowerarm_l', 1], ['upperarm_r', 'lowerarm_r', -1]]) { rot(r, B[a], [1, 0, 0], -0.55); rot(r, B[a], [0, 0, 1], s * 0.25); rot(r, B[f], [1, 0, 0], -0.7); }
}
export function buildSwordsman({ scene, S, life, MS }) {
  const tb = S.bridges?.find(b => b.k === 'truss1907'), P = tb?.__pad; if (!P || !life) return null;
  const SV = life.SV, st = SV.sword ||= { talked: false, taken: false, killed: false, gone: false }, save = () => Save.save(SV);
  const grp = new THREE.Group(); grp.name = 'swordsman'; scene.add(grp);
  const ca = Math.cos(P.a), sa = Math.sin(P.a), at = (u, v) => [P.x + ca * u - sa * v, P.y + sa * u + ca * v];   // u along the bridge (+ downtown), v across
  const z = P.z;
  // the man sits on the pad's upstream half, facing downtown across the gap; the sword stands at his right, the head lies in front
  const [mx, my] = at(-0.4, -1.6), face = P.a;
  const [sx, sy] = at(-0.1, -0.55), [hx, hy] = at(1.1, -2.4);
  const head = clownHead(); head.position.copy(V(hx, hy, z + 0.13)); head.rotation.set(0.5, P.a + 2.4, 0.35); grp.add(head);
  decal(grp, hx + 0.1, hy - 0.05, z, 1.5, 0x6a1aa8, 0.3); decal(grp, hx - 0.25, hy + 0.2, z + 0.002, 0.9, 0x3e0c6a, 1.2);   // PURPLE pool (user t364u)
  for (let i = 0; i < 6; i++) { const [px, py] = at(1.1 - i * 0.35 + Math.sin(i) * 0.1, -2.4 + i * 0.32); decal(grp, px, py, z + 0.004, 0.18 + 0.05 * (i % 3), 0x5a1490, i); }   // drips toward the sword
  let sword = null; if (!st.taken && !st.gone) { sword = swordMesh(); sword.position.copy(V(sx, sy, z - 0.22)); sword.rotation.set(0.06, P.a, -0.04); grp.add(sword);
    decal(grp, sx, sy, z + 0.006, 0.45, 0x3a3a3c, 0); }   // cracked concrete round the blade
  let man = null; const Q = { P, st, get man() { return man; }, get sword() { return sword; }, at };
  const spawnMan = () => {
    if (!npcReady()) return null; const g = makeRigged('civ', { coat: 0x4a4a42, pants: 0x2a2a2c, hairc: 0x1a1612, skin: 0xc89a78, hat: false, plain: true, backpack: false });
    const n = life.addNpc(g, mx, my, { role: 'civ', idle: true, yaw: face });
    Object.assign(n.userData, { name: 'The Swordsman', voice: 'hermit', zAbs: z, static: true, faction: 'civ', alwaysAnim: true, poseFn: meditate, swordsman: true, onTalk: talk, onHit: hit, prompt: null });
    return n; };
  function talk(n) {
    const u = n.userData; if (u.slain) return;
    if (!st.talked) { MS.dlg.play([['hermit', 'Leave me or end my suffering.'], ['hermit', "This place has made me go mad. I'm not bitten, but neither are those clowns..."], ['hermit_laugh', '*Maniacal laughing...*', 'The Swordsman']],
      () => { st.talked = true; save(); u.laughT = 3.5; u.prompt = sword ? 'T — take the sword  ·  or strike him down' : null; MS.pop(sword ? 'Take his sword (T) — or end his suffering' : 'He laughs and laughs.', '#c8b8ff'); }); return; }
    if (sword) takeSword(); else { u.laughT = 2.5; MS.dlg.play([['hermit_laugh', '*Laughing...*', 'The Swordsman']]); }
  }
  function takeSword() { if (!sword) return; grp.remove(sword); sword = null; st.taken = true; save(); MS.give(SWORD_NAME); MS.pop("SWORDSMAN'S SWORD — the sharpest blade in Saskatoon", '#e0e0ff'); if (man) man.userData.prompt = null; }
  function hit(n) {   // he doesn't resist: one hit ends it
    const u = n.userData; if (u.slain) return; u.slain = true; u.prompt = null; st.killed = true; st.talked = true; save();
    const i = life.npcs.indexOf(n); if (i >= 0) life.npcs.splice(i, 1);   // out of life's loop (no riverbed ragdoll); the rig keeps the slumped pose
    window.__BLOODFX?.spray(u.x, u.y, z + 0.9, 'human', 0, 0, 30); decal(grp, u.x + 0.4, u.y, z + 0.008, 1.3, 0x5a0606, 0.7);
    MS.pop('He thanks you with his last breath.', '#c0c0c0'); if (sword) MS.pop('The sword is still in the stone — T to take it', '#e0e0ff');
  }
  if (!st.gone) man = spawnMan(); else if (!st.taken) {}   // gone: only the head and its purple pool remain
  // T near the sword after he's dead
  addEventListener('keydown', (e) => { if (e.code !== 'KeyT' || !sword || !man?.userData.slain || MS.dlg.active) return; const p = life.player.p; if (Math.hypot(p.x - sx, p.y - sy) < 2.8) { e.stopImmediatePropagation(); takeSword(); } }, true);
  let tick = 0; const prompt = document.createElement('div'); prompt.id = 'swprompt'; prompt.style.cssText = 'position:fixed;left:50%;bottom:22%;transform:translateX(-50%);font:16px Questrial,sans-serif;color:#fff;text-shadow:0 0 4px #000,1px 1px 0 #000;display:none;pointer-events:none'; document.body.appendChild(prompt);
  const update = (dt) => {
    if (man) { const u = man.userData; if (u.laughT > 0) u.laughT -= dt; const p = life.player.p, d = Math.hypot(p.x - u.x, p.y - u.y);
      prompt.style.display = sword && d < 2.8 && !MS.dlg.active && u.slain ? 'block' : 'none'; prompt.textContent = 'T — take the sword';
      if (u.slain) man.position.copy(V(u.x, u.y, z));
      if ((tick += dt) > 0.5) { tick = 0; if (st.talked && d > GONE_R) despawn(); } }
  };
  function despawn() { if (!man) return; const i = life.npcs.indexOf(man); if (i >= 0) life.npcs.splice(i, 1); scene.remove(man); man = null; if (sword) { grp.remove(sword); sword = null; } st.gone = true; save(); prompt.style.display = 'none'; }
  (window.__TICKS ||= []).push(update);
  window.__SWORDSMAN = Object.assign(Q, { talk: () => man && talk(man), take: takeSword, kill: () => man && hit(man), despawn, spot: { x: mx, y: my, z, sx, sy, hx, hy, a: P.a } });
  return Q;
}
