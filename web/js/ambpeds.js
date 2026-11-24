// m27 (user t424u: Rockstar ambience): survivors doing ordinary things where the East side is still holding on — a smoker by the
// door, someone sweeping the lot, a phone call, a pair talking, people waiting at the bus stop and looking around. They are
// 'static' (the dead walk past them, the holdout is their story), still face you when you walk up, and still react if you hit them.
import * as THREE from 'three';

const R = (a) => a[Math.floor(Math.random() * a.length)];
function handProp(g, boneName, mesh, off, rot) {   // attach in the bone's frame, metres, compensating the rig's bone scale
  const b = g.userData.rig?.bones?.[boneName]; if (!b) return null; g.updateMatrixWorld(true); const s = b.getWorldScale(new THREE.Vector3()).x || 1;
  mesh.scale.setScalar(1 / s); mesh.position.set(off[0] / s, off[1] / s, off[2] / s); if (rot) mesh.rotation.set(...rot); b.add(mesh); mesh.frustumCulled = false; return mesh;
}
const MB = (c) => new THREE.MeshBasicMaterial({ color: c });
export function buildAmbPeds({ scene, life, makePerson, col, ground }) {
  if (!life || !makePerson) return null; const out = [], puffs = [];
  const smokeTex = (() => { const c = document.createElement('canvas'); c.width = c.height = 32; const g = c.getContext('2d'), r = g.createRadialGradient(16, 16, 1, 16, 16, 15); r.addColorStop(0, 'rgba(220,220,215,0.55)'); r.addColorStop(1, 'rgba(220,220,215,0)'); g.fillStyle = r; g.fillRect(0, 0, 32, 32); return new THREE.CanvasTexture(c); })();
  const POSES = {
    // drag on the cigarette every ~8 s: right arm up to the mouth, hold, down; exhale a puff
    smoke(r, u, rot) { const t = performance.now() / 1000 + u.ph * 3, c = t % 8, k = c < 0.6 ? c / 0.6 : c < 1.8 ? 1 : c < 2.4 ? 1 - (c - 1.8) / 0.6 : 0, e = k * k * (3 - 2 * k), B = r.bones;
      rot(r, B.upperarm_r, [1, 0, 0], -0.55 * e); rot(r, B.upperarm_r, [0, 0, 1], 0.35 * e); rot(r, B.lowerarm_r, [1, 0, 0], -1.9 * e); rot(r, B.neck_01, [1, 0, 0], 0.08 * e);
      if (c > 2.6 && !u.puffed) { u.puffed = true; u.wantPuff = true; } if (c < 1) u.puffed = false; },
    // sweeping the lot: both hands low on the broom, the torso swings side to side
    sweep(r, u, rot) { const t = performance.now() / 1000 * 2.3 + u.ph, s = Math.sin(t), B = r.bones;
      rot(r, B.spine_01, [0, 1, 0], 0.35 * s); rot(r, B.spine_01, [1, 0, 0], 0.25); rot(r, B.upperarm_r, [1, 0, 0], -0.75); rot(r, B.lowerarm_r, [1, 0, 0], -0.4); rot(r, B.upperarm_l, [1, 0, 0], -0.95); rot(r, B.lowerarm_l, [1, 0, 0], -0.6); rot(r, B.neck_01, [1, 0, 0], 0.2); },
  };
  function add(x, y, yaw, kind, o = {}) {
    const q = { x, y }; col?.resolve(q, 0.35, ground.at(x, y), 0.3); const g = makePerson(o.look || {}); const n = life.addNpc(g, q.x, q.y, { role: 'civ', idle: true, yaw }); if (!n) return null;
    const u = n.userData; u.static = true; u.amb = kind;
    if (kind === 'smoke') { u.poseFn = POSES.smoke; handProp(n, 'hand_r', new THREE.Mesh(new THREE.BoxGeometry(0.008, 0.008, 0.07), MB(0xf0ece0)), [0.0, 0.04, 0.05]); u.ember = handProp(n, 'hand_r', new THREE.Mesh(new THREE.SphereGeometry(0.008, 4, 3), new THREE.MeshBasicMaterial({ color: 0xff7a20, fog: false })), [0.0, 0.04, 0.09]); }
    else if (kind === 'sweep') { u.poseFn = POSES.sweep; const br = new THREE.Group(); const h = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 1.3, 5), MB(0x8a6a3a)); h.position.y = -0.45; br.add(h); const hd = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.1, 0.07), MB(0x3a2a1a)); hd.position.y = -1.08; br.add(hd); handProp(n, 'hand_r', br, [0, 0, 0], [0.5, 0, 0.3]); }
    else if (kind === 'phone') { u.idleClip = 'Idle_TalkingPhone_Loop'; handProp(n, 'hand_r', new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.1, 0.018), MB(0x1a1a1e)), [0.0, 0.06, 0.03]); }
    else if (kind === 'talk') u.idleClip = 'Idle_Talking_Loop';
    else if (kind === 'wait') u.idleClip = R(['Idle_FoldArms_Loop', 'Idle_Loop']);
    out.push(n); return n;
  }
  // 8th St E Vlad Norton's (the only East-side sanctuary): smoker by the door, a sweeper, a phone call, two talking
  const V8 = { x: 470.8, y: -84.0 };
  add(V8.x - 6.8, V8.y + 4.6, 0, 'smoke'); add(V8.x + 9.5, V8.y - 4, Math.PI / 2, 'sweep', { look: { coat: 0x5a1a14, hatc: 0x3a1a12 } }); add(V8.x - 7.5, V8.y - 3.5, -0.6, 'phone');
  add(V8.x + 9.2, V8.y + 6.5, Math.PI, 'talk'); add(V8.x + 7.8, V8.y + 6.5, 0, 'talk');
  // Vlad's Gas Bar (Broadway & 11th): a smoke break out back of the shop, a guy waiting on the forecourt
  add(242.2, -97.0, -0.4, 'smoke'); add(240.0, -86.0, 0.3, 'wait'); add(267.5, -96, Math.PI, 'phone');
  // bus stops on the East side: one or two waiting, looking up the road
  for (const s of window.__BUSSTOPS || []) { if (s.x < -175) continue; const ax = Math.cos(s.a ?? 0), ay = Math.sin(s.a ?? 0); add(s.x + (s.rx || 0) * 0.4 + ax * 1.2, s.y + (s.ry || 0) * 0.4 + ay * 1.2, (s.a ?? 0) + Math.PI, 'wait'); if (Math.random() < 0.6) add(s.x + (s.rx || 0) * 0.4 - ax * 1.4, s.y + (s.ry || 0) * 0.4 - ay * 1.4, s.a ?? 0, R(['wait', 'phone'])); }
  const api = { list: out, update(dt) {
    for (const n of out) { const u = n.userData; if (u.dead) continue;
      if (u.ember) u.ember.material.color.setHex(Math.sin(performance.now() / 300 + u.ph) > 0.6 ? 0xffb050 : 0xff6a10);
      if (u.wantPuff) { u.wantPuff = false; const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: smokeTex, transparent: true, depthWrite: false, opacity: 0.6 })); n.updateMatrixWorld(true); const h = u.rig?.bones?.Head; const p = new THREE.Vector3(); (h || n).getWorldPosition(p); s.position.copy(p).add(new THREE.Vector3(Math.cos(n.rotation.y) * 0.15, -0.02, -Math.sin(n.rotation.y) * 0.15)); s.scale.setScalar(0.15); scene.add(s); puffs.push({ s, t: 0 }); }
      if (u.fleeT > 0 && u.poseFn) { u.poseFn = null; u.idleClip = null; }   // you hit them: drop the act
    }
    const w = window.__WIND || 0.5; for (let i = puffs.length - 1; i >= 0; i--) { const p = puffs[i]; p.t += dt; p.s.position.y += dt * 0.35; p.s.position.x += dt * 0.3 * w; p.s.scale.setScalar(0.15 + p.t * 0.35); p.s.material.opacity = Math.max(0, 0.6 * (1 - p.t / 2.5)); if (p.t > 2.5) { scene.remove(p.s); p.s.material.dispose(); puffs.splice(i, 1); } }
  } };
  window.__AMBPEDS = api; return api;
}
