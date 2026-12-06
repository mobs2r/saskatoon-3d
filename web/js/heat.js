// m73d MILITARY HEAT (HOOD's cop heat, our canon: there are no police in the outbreak — Task Force Kestrel answers instead).
// 0–5 stars under the caps counter (Questrial). Rises when your Kestrel rep drops (shooting soldiers), when civilians turn on you,
// on loud break-ins / residents who saw you, and for taking turf (Kestrel turf hardest). Effects: 2★ Kestrel fire teams start
// hunting you (2 per 35 s, cap 2/4/6/8 at 2–5★), 4★ adds a helicopter with a searchlight on you. Decays when no pursuer is
// close (faster inside a safehouse); sleeping in a safehouse wipes it.
import * as THREE from 'three';
import { V } from './world.js';
import { makePerson } from './life.js';

export function buildHeat(CL) {
  const { S: C, MS, P, life, scene, ground, INT, PH } = CL; const SV = MS.S; C.heat ??= 0;
  const el = document.createElement('div'); el.style.cssText = 'position:fixed;right:28px;top:132px;z-index:21;font:26px Questrial,sans-serif;letter-spacing:3px;color:#e8c858;-webkit-text-stroke:1px #2a1e06;text-shadow:2px 2px 0 #000;pointer-events:none;display:none';
  document.body.appendChild(el);
  const lab = document.createElement('div'); lab.style.cssText = 'font-size:11px;letter-spacing:2px;text-align:right;color:#c8b080;-webkit-text-stroke:0;margin-top:-2px'; lab.textContent = 'KESTREL HEAT';
  const stars = () => Math.min(5, Math.floor(C.heat + 1e-6));
  let last = { kestrel: SV.rep.kestrel || 0, civ: SV.rep.civ || 0 }, shown = -1, flash = 0;
  const add = (n, why) => { const s0 = stars(); C.heat = Math.max(0, Math.min(5, C.heat + n)); if (stars() > s0) { flash = 2; why && CL.pop(`HEAT ${'★'.repeat(stars())} — ${why}`, '#ff8060'); } };
  const pursuers = [];
  const indoors = () => !!INT?.inside || !!PH?.state?.inside;
  const safe = () => !!PH?.state?.inside || (!!INT?.inside && INT.inside === window.__LST?.victoria);   // only a safehouse cools you down fast; a burgled house does not
  function spawnTeam() {
    for (let k = 0; k < 6; k++) { const a = Math.random() * Math.PI * 2, r = 45 + Math.random() * 15, x = P.p.x + Math.cos(a) * r, y = P.p.y + Math.sin(a) * r;
      if (CL.col && CL.col.query(x, y).some(o => o.t === 0 && o.kind === 'building' && Math.hypot((o.ax + o.bx) / 2 - x, (o.ay + o.by) / 2 - y) < 6)) continue;
      for (let i = 0; i < 2; i++) { const g = makePerson({ coat: 0x4e5434, pants: 0x4a4a34, hatc: 0x3a4228, backpack: true }); const n = life.addNpc(g, x + i * 1.4, y + i * 0.8, { role: 'guard', range: 60, yaw: a + Math.PI });
        if (!n) continue; Object.assign(n.userData, { faction: 'kestrel', hostile: true, pursuer: true, hp: 5, name: 'Kestrel fire team' }); pursuers.push(n); }
      CL.pop('Kestrel fire team inbound', '#ff8060'); return true; }
    return false;
  }
  function drop(n) { const i = life.npcs.indexOf(n); if (i >= 0) life.npcs.splice(i, 1); scene.remove(n); }
  // helicopter: dark utility silhouette, spinning rotor, a soft searchlight cone and a pool of light on the ground
  const heli = new THREE.Group(); const dm = new THREE.MeshBasicMaterial({ color: 0x1a1e1a });
  const body = new THREE.Mesh(new THREE.BoxGeometry(2.2, 1.6, 4.2), dm); heli.add(body); const tail = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.4, 4.0), dm); tail.position.set(0, 0.3, 4.0); heli.add(tail);
  const rotor = new THREE.Mesh(new THREE.BoxGeometry(11, 0.06, 0.35), dm); rotor.position.y = 1.0; heli.add(rotor); const r2 = rotor.clone(); r2.rotation.y = Math.PI / 2; rotor.add(r2);
  const cone = new THREE.Mesh(new THREE.ConeGeometry(4.5, 28, 16, 1, true), new THREE.MeshBasicMaterial({ color: 0xfff4d0, transparent: true, opacity: 0.12, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }));
  cone.position.y = -14; heli.add(cone);
  const poolM = new THREE.Mesh(new THREE.CircleGeometry(4.6, 20).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xfff0c0, transparent: true, opacity: 0.22, depthWrite: false, blending: THREE.AdditiveBlending }));
  heli.visible = false; poolM.visible = false; scene.add(heli); scene.add(poolM); const hp = { x: 0, y: 0, t: 0 };
  let acc = 0, spawnT = 20;
  return { add, get stars() { return stars(); }, pursuers, spawnTeam, heli,
    update(dt) {
      acc += dt; hp.t += dt;
      if (acc >= 0.5) { const st = acc; acc = 0;
        const dk = last.kestrel - (SV.rep.kestrel || 0), dc = last.civ - (SV.rep.civ || 0); if (dk > 0) add(dk / 4, 'you shot at Task Force Kestrel'); if (dc > 0) add(dc / 12, 'civilians are calling it in'); last = { kestrel: SV.rep.kestrel || 0, civ: SV.rep.civ || 0 };
        const near = pursuers.some(n => !n.userData.dead && Math.hypot(n.userData.x - P.p.x, n.userData.y - P.p.y) < 50);
        if (!near && !CL.turf?.fighting) C.heat = Math.max(0, C.heat - st * (safe() ? 0.25 : 0.06));
        const s = stars(), cap = [0, 0, 2, 4, 6, 8][s]; for (let i = pursuers.length - 1; i >= 0; i--) { const n = pursuers[i], u = n.userData; if (u.dead && (u.deadT || 0) > 20) { drop(n); pursuers.splice(i, 1); } else if (s === 0 && !u.dead && Math.hypot(u.x - P.p.x, u.y - P.p.y) > 35) { drop(n); pursuers.splice(i, 1); } }
        spawnT -= st; if (life && s >= 2 && !indoors() && spawnT <= 0 && pursuers.filter(n => !n.userData.dead).length < cap) { spawnTeam(); spawnT = 35; }
        if (s !== shown) { shown = s; el.innerHTML = ''; el.append(...[0, 1, 2, 3, 4].map(i => { const sp = document.createElement('span'); sp.textContent = '★'; sp.style.color = i < s ? '#e8c858' : 'rgba(80,70,50,.55)'; return sp; }), lab); el.style.display = s > 0 || C.heat > 0.05 ? 'block' : 'none'; }
      }
      if (flash > 0) { flash -= dt; el.style.opacity = String(0.55 + 0.45 * Math.abs(Math.sin(flash * 9))); } else el.style.opacity = '1';
      const on = stars() >= 4 && !indoors(); heli.visible = on; poolM.visible = on;
      if (on) { hp.x += (P.p.x + Math.sin(hp.t * 0.4) * 6 - hp.x) * Math.min(1, dt * 0.8); hp.y += (P.p.y + Math.cos(hp.t * 0.3) * 6 - hp.y) * Math.min(1, dt * 0.8); const gz = ground.at(hp.x, hp.y);
        heli.position.copy(V(hp.x, hp.y, Math.max(gz, P.z) + 30)); rotor.rotation.y += dt * 22; heli.rotation.y = Math.sin(hp.t * 0.2) * 0.6;
        poolM.position.copy(V(P.p.x + (hp.x - P.p.x) * 0.1, P.p.y + (hp.y - P.p.y) * 0.1, P.z + 0.05)); }
    } };
}
