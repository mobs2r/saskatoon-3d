// Sparse apocalyptic traffic: a handful of cars on the main streets (8th St, Broadway, Victoria Ave, Main St, Taylor St),
// each following its lane (2 m right of the OSM centreline), slowing / stopping for anything in front (player, zombies,
// other cars), swerving round zombies and U-turning at the end of the drivable stretch. Two kinds of driver:
//   survivors  - neutral; they honk and stop for you, flee if shot at
//   raiders    - hostile; when you're within ~30 m they leave the lane, chase, shoot from the window, ram, and bail out
//                as armed raiders when the car stops near you
// Cap: 4 active cars, spawned out of sight in the fog band (60-110 m), despawned past 140 m.
import * as THREE from 'three';
import { V } from './world.js';
import { psxMaterial } from './psx.js';
import { sfx } from './dialogue.js';
import { makePerson } from './life.js';
import { ragdollStart } from './missions.js';

const STREETS = /^(8th Street (East|West)|Broadway Avenue|Victoria Avenue|Main Street|Taylor Street( West| East)?|Preston Avenue( South| North)?|Clarence Avenue( South)?|College Drive|Circle Drive( East)?|Boychuk Drive|14th Street East|Attridge Drive|108th Street|Central Avenue|McKercher Drive|Arlington Avenue|Acadia Drive|Ruth Street East|Main Street East|Wiggins Avenue( South)?|Cumberland Avenue( South)?|Lorne Avenue)$/;   // M5b: east-side arterials
const MODELS = ['sunfire', 'civic', 'caravan', 'crownvic', 'silverado', 'f150'], COLS = ['silver', 'white', 'maroon', 'darkgreen', 'navy', 'black', 'champagne', 'red'];
const CAP = 4;

export class Traffic {
  constructor({ scene, S, ground, col, player, cars, life, veh }) {
    Object.assign(this, { scene, ground, col, player, cars, life, veh }); this.list = []; this.t = 0; this.spawnT = 2;
    if (/[?&]shot=/.test(location.search) && !/[?&](shot=traffic|traffic=1)/.test(location.search)) this.off = true;
    const B = S.play?.bounds || [-1e9, -1e9, 1e9, 1e9], inside = (p) => (p[0] > B[0] + 20 && p[0] < B[2] - 20 && p[1] > B[1] + 20 && p[1] < B[3] - 20) || (S.play?.extra || []).some(e => p[0] > e[0] && p[0] < e[2] && p[1] > e[1] && p[1] < e[3]);
    this.lanes = [];
    for (const r of S.roads) {
      if (!STREETS.test(r.n || '') || r.br || r.tu) continue;
      let cur = []; const flush = () => { if (cur.length > 1) { let L = 0; for (let i = 1; i < cur.length; i++) L += Math.hypot(cur[i][0] - cur[i - 1][0], cur[i][1] - cur[i - 1][1]); if (L > 120) this.lanes.push({ pts: r.ow === -1 ? cur.slice().reverse() : cur, L, n: r.n, w: r.w || 10, oneway: !!r.ow }); } cur = []; };
      for (const p of r.pts) { if (inside(p)) cur.push(p); else flush(); } flush();
    }
    // M6b: divided streets (OSM oneway=yes carriageways, data/oneway.json → r.ow) run one way, in the right lane; at a lane's end a
    // car continues onto a lane that starts (or, two-way, ends) there instead of U-turning — one-way cars never reverse
    const ends = (l) => [l.pts[0], l.pts[l.pts.length - 1]], H = new Map(), key = (p) => `${Math.round(p[0] / 8)},${Math.round(p[1] / 8)}`;
    for (const m of this.lanes) ends(m).forEach((p, k) => { const kk = key(p); if (!H.has(kk)) H.set(kk, []); H.get(kk).push([m, k]); });
    const near = (p) => { const out = [], cx = Math.round(p[0] / 8), cy = Math.round(p[1] / 8); for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (const [m, k] of H.get(`${cx + i},${cy + j}`) || []) { const q = ends(m)[k]; if (Math.hypot(q[0] - p[0], q[1] - p[1]) < 8) out.push([m, k]); } return out; };
    for (const l of this.lanes) { const [s0, e] = ends(l); l.next = []; l.prev = [];
      for (const [m, k] of near(e)) { if (m === l) continue; if (k === 0) l.next.push([m, 1]); else if (!m.oneway) l.next.push([m, -1]); }
      if (!l.oneway) for (const [m, k] of near(s0)) { if (m === l) continue; if (k === 0) l.prev.push([m, 1]); else if (!m.oneway) l.prev.push([m, -1]); } }
    for (const l of this.lanes) { let a = 1e9, b = 1e9, c = -1e9, d = -1e9; for (const p of l.pts) { a = Math.min(a, p[0]); b = Math.min(b, p[1]); c = Math.max(c, p[0]); d = Math.max(d, p[1]); } l.bb = [a, b, c, d]; }
    this.raidN = 0;
  }
  // position / heading at distance s along lane polyline, offset sideways by off (right of travel when dir=+1)
  at(l, s, dir, off) {
    const P = l.pts; s = Math.max(0, Math.min(l.L, s)); let acc = 0;
    for (let i = 1; i < P.length; i++) { const a = P[i - 1], b = P[i], d = Math.hypot(b[0] - a[0], b[1] - a[1]); if (acc + d >= s || i === P.length - 1) { const f = d ? Math.min(1, (s - acc) / d) : 0, tx = (b[0] - a[0]) / (d || 1), ty = (b[1] - a[1]) / (d || 1);
      const sx = tx * dir, sy = ty * dir; return { x: a[0] + (b[0] - a[0]) * f + sy * off, y: a[1] + (b[1] - a[1]) * f - sx * off, yaw: Math.atan2(sy, sx) }; } acc += d; }
  }
  spawn() {
    const P = this.player.p; if (!this.lanes.length) return;
    const NL = this.lanes.filter(l => P.x > l.bb[0] - 115 && P.x < l.bb[2] + 115 && P.y > l.bb[1] - 115 && P.y < l.bb[3] + 115); if (!NL.length) return;
    for (let tries = 0; tries < 20; tries++) {
      const l = NL[Math.floor(Math.random() * NL.length)], s = Math.random() * l.L, dir = l.oneway ? 1 : (Math.random() < 0.5 ? 1 : -1), q = this.at(l, s, dir, this.offOf(l)), d = Math.hypot(q.x - P.x, q.y - P.y);
      if (d < 60 || d > 110 || this.list.some(c => Math.hypot(c.x - q.x, c.y - q.y) < 25)) continue;
      const raider = this.raidN < 2 && Math.random() < 0.45, m = raider ? (Math.random() < 0.6 ? 'silverado' : 'f150') : MODELS[Math.floor(Math.random() * MODELS.length)];
      const pr = this.cars?.userData.protos?.[m], dim = this.cars?.userData.DIM?.[m]; if (!pr) continue;
      const g = new THREE.Group(), PAINT = this.cars.userData.PAINT, c = raider ? (Math.random() < 0.5 ? 'black' : 'darkgreen') : COLS[Math.floor(Math.random() * COLS.length)];
      if (pr.paint) g.add(new THREE.Mesh(pr.paint, psxMaterial({ vertexColors: true, tint: PAINT[c] ?? 0xcccccc, env: 0.5 }))); if (pr.detail) g.add(new THREE.Mesh(pr.detail, Object.assign(psxMaterial({ vertexColors: true }), { polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2 })));
      if (raider) {   // welded plate on the grille + roof-rack spotlights: reads as a raider rig from distance
        const plate = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.7, dim[1] * 0.9), psxMaterial({ tint: 0x4a4038 })); plate.position.set(dim[0] / 2 + 0.05, 0.75, 0); g.add(plate);
        for (const z of [-0.5, 0.5]) { const l2 = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.14, 8).rotateZ(Math.PI / 2), psxMaterial({ tint: 0xfff2c0 })); l2.position.set(0.6, dim[2] + 0.12, z); g.add(l2); }
        this.raidN++;
      }
      // headlights (cone glow sprites) so moving cars read through the fog
      for (const z of [-dim[1] * 0.33, dim[1] * 0.33]) { const sp = new THREE.Sprite(this.glow()); sp.position.set(dim[0] / 2 + 0.05, 0.75, z); sp.scale.set(1.4, 1.4, 1); g.add(sp); }
      g.traverse(o => o.frustumCulled = false); this.scene.add(g);
      const car = { g, l, s, dir, off: this.offOf(l), x: q.x, y: q.y, yaw: q.yaw, v: 0, vMax: raider ? 13 : 8.5 + Math.random() * 2.5, dim, raider, hp: 100, shotT: 1.5, chase: false, swerve: 0, honkT: 0, bailed: false };
      this.list.push(car); this.seat(car); return car;
    }
  }
  offOf(l) { return l.oneway ? (l.w >= 9 ? 1.7 : 0) : 2.0; }
  glow() { if (this._gm) return this._gm; const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'), gr = g.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, 'rgba(255,248,220,1)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
    return this._gm = new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, fog: false }); }
  seat(c) { const z = this.ground.at(c.x, c.y); c.z = z; c.g.position.copy(V(c.x, c.y, z - 0.02)); c.g.rotation.set(0, c.yaw, 0); }
  remove(c) { this.scene.remove(c.g); if (c.raider) this.raidN--; this.list.splice(this.list.indexOf(c), 1); }
  // anything in the cone ahead (distance, or Infinity)
  ahead(c, range) {
    const cs = Math.cos(c.yaw), sn = Math.sin(c.yaw), hw = c.dim[1] / 2 + 0.8; let best = Infinity;
    const chk = (x, y) => { const dx = x - c.x, dy = y - c.y, a = dx * cs + dy * sn, b = -dx * sn + dy * cs; if (a > 0 && a < range && Math.abs(b) < hw) best = Math.min(best, a - c.dim[0] / 2); };
    const P = this.player.p; if (!this.player.driving) chk(P.x, P.y); else if (this.veh?.active) chk(this.veh.active.x, this.veh.active.y);
    for (const o of this.list) if (o !== c) chk(o.x, o.y);
    for (const z of this.life?.zombies || []) if (!z.userData.dead) chk(z.userData.x, z.userData.y);
    // the armoured bus and the freight train: give way (sample points along their bodies so a crossing train blocks the lane)
    const B = window.__BUS?.pose; if (B && Math.abs(B.x - c.x) < range + 10 && Math.abs(B.y - c.y) < range + 10) { const bc = Math.cos(B.yaw), bs = Math.sin(B.yaw); for (let u = -6; u <= 7; u += 2.6) chk(B.x + bc * u, B.y + bs * u); }
    for (const k of window.__RAIL?.cars || []) { const p = k.p; if (!p || Math.abs(p.x - c.x) > range + 12 || Math.abs(p.y - c.y) > range + 12) continue; const kc = Math.cos(p.yaw), ks = Math.sin(p.yaw); for (let u = -k.L / 2; u <= k.L / 2; u += 2.5) chk(p.x + kc * u, p.y + ks * u); }
    return best;
  }
  update(dt) {
    if (this.off) return; this.t += dt; const P = this.player.p, L = this.life;
    if ((this.spawnT -= dt) < 0) { this.spawnT = 4 + Math.random() * 5; if (this.list.length < CAP) this.spawn(); }
    for (const c of [...this.list]) {
      const dP = Math.hypot(c.x - P.x, c.y - P.y);
      if (dP > 140 || c.hp <= 0 && dP > 60) { this.remove(c); continue; }
      if (c.raider && !c.bailed && dP < 32 && !L?.dead) c.chase = true;
      let want;
      if (c.chase && !c.bailed) {   // raider: leave the lane and run the player down / pull alongside and shoot
        const tx = (this.player.driving && this.veh?.active) ? this.veh.active.x : P.x, ty = (this.player.driving && this.veh?.active) ? this.veh.active.y : P.y;
        const ang = Math.atan2(ty - c.y, tx - c.x); let da = ((ang - c.yaw + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
        c.yaw += Math.max(-1, Math.min(1, da)) * dt * 1.6; want = dP > 9 ? c.vMax : 3;
        if ((c.shotT -= dt) <= 0 && dP < 26) { c.shotT = 0.9 + Math.random() * 0.7; sfx('shot', Math.max(0.3, 1 - dP / 40)); this.flash(c); if (Math.random() < (this.player.driving ? 0.25 : 0.35)) L?.hurt(this.player.driving ? 8 : 12, 'Raider fire'); }
        if (dP < 8 && Math.abs(c.v) < 4 && (c.stopT = (c.stopT || 0) + dt) > 1.2) this.bail(c);
      } else if (c.hp <= 0 || (c.shoveT > 0 && (c.shoveT -= dt) > 0)) { want = 0;   // shoved aside by the train / bus, or wrecked: sit there
      } else if (!c.bailed) {
        c.s += c.v * dt;
        if (c.s > c.l.L - 4 || c.s < 4) { const fwd = c.s > c.l.L - 4, opts = fwd ? c.l.next : c.l.prev, pick = opts?.length ? opts[Math.floor(Math.random() * opts.length)] : null;
          if (pick) { const [m, d2] = pick; c.l = m; c.dir = d2; c.off = this.offOf(m); c.s = d2 > 0 ? 4.5 : m.L - 4.5; }
          else if (c.l.oneway) { c.s = Math.min(c.s, c.l.L - 4); c.v = 0; if (dP > 45) { this.remove(c); continue; } }   // dead end of a one-way: wait, then vanish out of sight
          else { c.dir *= -1; c.s = Math.max(5, Math.min(c.l.L - 5, c.s)); c.v *= 0.2; } }
        const q = this.at(c.l, c.s + c.dir * 0, c.dir, c.off), q2 = this.at(c.l, c.s + c.dir * 6, c.dir, c.off);
        const ang = Math.atan2(q2.y - c.y, q2.x - c.x); let da = ((ang - c.yaw + Math.PI * 3) % (Math.PI * 2)) - Math.PI; c.yaw += Math.max(-1.5, Math.min(1.5, da)) * dt * 2.5;
        const block = this.ahead(c, 14); want = block < 3 ? 0 : block < 10 ? c.vMax * (block - 3) / 7 : c.vMax;
        if (block < 6 && dP < 12 && (c.honkT -= dt) < 0) { c.honkT = 3; sfx('honk', 0.6); }
        c.x += (q.x - c.x) * Math.min(1, dt * 1.5); c.y += (q.y - c.y) * Math.min(1, dt * 1.5);   // stay glued to the lane
      } else want = 0;
      c.v += Math.max(-9 * dt, Math.min(4 * dt, (want ?? 0) - c.v));
      let nx = c.x + Math.cos(c.yaw) * c.v * dt, ny = c.y + Math.sin(c.yaw) * c.v * dt;
      for (const off of [c.dim[0] * 0.3, -c.dim[0] * 0.3]) { const p = { x: nx + Math.cos(c.yaw) * off, y: ny + Math.sin(c.yaw) * off }, ox = p.x, oy = p.y; if (this.col.resolve(p, c.dim[1] / 2, c.z + 0.25, 0.4)) { nx += p.x - ox; ny += p.y - oy; c.v *= 0.6; } }
      c.x = nx; c.y = ny; this.seat(c);
      // run-over: zombies in front go flying; the player on foot gets clipped and knocked down
      const sp = Math.abs(c.v), cs = Math.cos(c.yaw), sn = Math.sin(c.yaw), hit = (x, y) => { const dx = x - c.x, dy = y - c.y, a = dx * cs + dy * sn, b = -dx * sn + dy * cs; return Math.abs(a) < c.dim[0] / 2 + 0.3 && Math.abs(b) < c.dim[1] / 2 + 0.35; };
      if (sp > 3) for (const z of L?.zombies || []) { const u = z.userData; if (!u.dead && hit(u.x, u.y)) L.killZombie(z, 'car', { x: c.x, y: c.y }, 1 + sp * 0.12); }
      if (!this.player.driving && hit(P.x, P.y)) { if (sp > 4 && !(c.hitT > this.t)) { c.hitT = this.t + 1.5; L?.hurt(Math.round(sp * 2.5), 'Hit by a car'); this.player.bail?.(); } const dx = P.x - c.x, dy = P.y - c.y, d = Math.hypot(dx, dy) || 1; P.x += dx / d * 0.15; P.y += dy / d * 0.15; }
      // car vs the player's car: shove + damage both
      const A = this.player.driving && this.veh?.active; if (A && Math.hypot(A.x - c.x, A.y - c.y) < (A.L + c.dim[0]) / 2 - 0.6) { const rel = Math.abs(A.v - c.v * Math.cos(c.yaw - A.yaw)); if (rel > 5) { A.damage?.(rel); c.hp -= rel * 2; sfx('thud'); this.player.pop?.('CRUNCH', 1); } const dx = A.x - c.x, dy = A.y - c.y, d = Math.hypot(dx, dy) || 1; A.x += dx / d * 0.3; A.y += dy / d * 0.3; A.v *= 0.6; c.v *= 0.5; if (c.raider) c.chase = true; }
    }
  }
  flash(c) { const s = new THREE.Sprite(this.glow()); s.position.copy(V(c.x - Math.sin(c.yaw) * 1.0, c.y + Math.cos(c.yaw) * 1.0, c.z + 1.35)); s.scale.set(0.9, 0.9, 1); this.scene.add(s); setTimeout(() => this.scene.remove(s), 70); }
  bail(c) {   // raiders pile out armed and hostile; the truck stays as a drivable-looking prop
    c.bailed = true; c.v = 0; const cs = Math.cos(c.yaw), sn = Math.sin(c.yaw), n = 2;
    for (let i = 0; i < n; i++) { const s = i ? -1 : 1, x = c.x - sn * s * (c.dim[1] / 2 + 0.8), y = c.y + cs * s * (c.dim[1] / 2 + 0.8);
      const g = makePerson({ coat: 0x2a2620 }); const r = this.life?.addNpc(g, x, y, { role: 'patrol', range: 30 }); if (r) Object.assign(r.userData, { hostile: true, raider: true, faction: 'raider', hp: 3 }); }
    this.player.pop?.('RAIDERS!', 1.5);
  }
}
