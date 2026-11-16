// Extras for the 2009 hero facades (bw2009.js): blade / hanging oval / fire escape / ATM / gooseneck lamps / plaque / rooftop
// billboard / vertical banners / rooftop name sign / arched pediment. Geometry in facade space: u along the face, out along its normal.
import * as THREE from 'three';
import { V, obb } from './world.js';
import { psxMaterial } from './psx.js';

export function buildBwExtras({ grp, HS, E, base, top, Hh, WALK, ctex, textTex, lights, nightOn }) {
  const { a, L, ux, uy, nx, ny } = E, ang = Math.atan2(ny, nx), sfz = 0.3 + WALK;
  const P = (u, out, z) => V(a[0] + ux * u + nx * out, a[1] + uy * u + ny * out, base + z);
  const steel = psxMaterial({ tint: 0x1e2022 }), add = (geo, mat, u, out, z, rot = ang) => { const m = new THREE.Mesh(geo, mat); m.position.copy(P(u, out, z)); m.rotation.y = rot; grp.add(m); return m; };
  const signTex = (text, bg, fg, font = 'bold 54px Questrial', w = 256, h = 128, oval = false) => ctex(w, h, (g) => { if (oval) { g.clearRect(0, 0, w, h); g.fillStyle = fg; g.beginPath(); g.ellipse(w / 2, h / 2, w / 2 - 2, h / 2 - 2, 0, 0, 7); g.fill(); g.fillStyle = bg; g.beginPath(); g.ellipse(w / 2, h / 2, w / 2 - 8, h / 2 - 8, 0, 0, 7); g.fill(); }
    else { g.fillStyle = bg; g.fillRect(0, 0, w, h); g.strokeStyle = fg; g.lineWidth = 5; g.strokeRect(6, 6, w - 12, h - 12); }
    g.fillStyle = fg; g.font = font; g.textAlign = 'center'; g.textBaseline = 'middle'; let f = font; while (g.measureText(text).width > w * 0.8) { f = f.replace(/(\d+)px/, (m, n) => (n - 2) + 'px'); g.font = f; } g.fillText(text, w / 2, h / 2 + 2); });
  // arched pediment over the centre of the parapet ("FARNAM BLOCK 1912")
  if (HS.pediment) { const pw = Math.min(L * 0.5, 7), trim = psxMaterial({ tint: new THREE.Color(HS.cornice || HS.trim).getHex() }), wall = psxMaterial({ tint: new THREE.Color(HS.wall).getHex() });
    add(new THREE.BoxGeometry(0.4, 0.9, pw), wall, L / 2, 0.15, Hh + 0.45);
    const arch = add(new THREE.CylinderGeometry(pw / 2, pw / 2, 0.4, 20, 1, false, 0, Math.PI), wall, L / 2, 0.15, Hh + 0.9); arch.rotation.set(0, ang, Math.PI / 2); arch.scale.set(0.55, 1, 1);
    const capM = add(new THREE.TorusGeometry(pw / 2, 0.08, 4, 20, Math.PI), trim, L / 2, 0.37, Hh + 0.9, ang + Math.PI / 2); capM.scale.set(1, 0.55, 1);
    const tx = new THREE.Mesh(new THREE.PlaneGeometry(pw * 0.8, 0.5), new THREE.MeshBasicMaterial({ map: signTex(HS.pediment, '#e8e0cc', '#2a2a2a', 'bold 44px Questrial', 512, 64), transparent: false }));
    tx.position.copy(P(L / 2, 0.37, Hh + 0.7)); tx.rotation.y = ang + Math.PI / 2; grp.add(tx); }
  if (HS.roofSign) { const R = HS.roofSign, sw = Math.min(L * 0.7, 9); add(new THREE.BoxGeometry(0.16, 0.9, sw), [new THREE.MeshBasicMaterial({ map: textTex(R.text, R.bg, R.fg, 'bold 70px Questrial', 1024, 112) }), ...Array(5).fill(new THREE.MeshBasicMaterial({ color: 0x14403e }))], L / 2, 0.3, Hh + 0.55);
    for (const s of [-1, 1]) add(new THREE.BoxGeometry(0.08, 0.6, 0.08), steel, L / 2 + s * sw * 0.4, 0.3, Hh + 0.0); }
  for (const x of HS.extras || []) {
    const u = (x.u ?? 0.5) * L;
    if (x.t === 'bucket' || x.t === 'pole') { const gz0 = base + 0.3, W0 = (h) => V(x.wx, x.wy, gz0 + h), pm = psxMaterial({ tint: 0xc8ccd0 });
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.16, 7.5, 10), pm); pole.position.copy(W0(3.75)); grp.add(pole);
      if (x.t === 'bucket') {   // the 0.63 spinning "big gulp" bucket on its pole (bw01)
        const bk = new THREE.Group(); bk.position.copy(W0(8.6)); grp.add(bk);
        const cup = new THREE.Mesh(new THREE.CylinderGeometry(1.15, 0.85, 2.0, 16, 1, true), new THREE.MeshBasicMaterial({ side: THREE.DoubleSide, map: ctex(256, 96, (g, w, h) => { g.fillStyle = '#ffffff'; g.fillRect(0, 0, w, h); for (let k = 0; k < 4; k++) { g.fillStyle = k % 2 ? '#e8321e' : '#f08020'; g.fillRect(0, 8 + k * 6, w, 6); } g.fillStyle = '#1a6a2a'; g.font = 'bold 40px Questrial'; g.textAlign = 'center'; g.fillText('0.63 · BIG GULCH', w / 2, 76); }) }));
        bk.add(cup); const lid = new THREE.Mesh(new THREE.CylinderGeometry(1.2, 1.2, 0.18, 16), new THREE.MeshBasicMaterial({ color: 0xe8321e })); lid.position.y = 1.05; bk.add(lid);
        const straw = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 1.6, 6), new THREE.MeshBasicMaterial({ color: 0xe8321e })); straw.position.set(0.3, 1.8, 0); straw.rotation.z = -0.25; bk.add(straw);
        (window.__TICKS ||= []).push(dt => { bk.rotation.y += dt * 0.9; }); lights.push({ pos: W0(8.6), col: new THREE.Color(1, 0.8, 0.5), r: 7 }); }
      else { const sg = new THREE.Mesh(new THREE.BoxGeometry(3.4, 1.8, 0.4), new THREE.MeshBasicMaterial({ map: ctex(256, 136, (g, w, h) => { g.fillStyle = x.bg; g.fillRect(0, 0, w, h); g.strokeStyle = x.fg; g.lineWidth = 6; g.strokeRect(6, 6, w - 12, h - 12); g.fillStyle = x.fg; g.textAlign = 'center'; g.font = 'italic bold 56px Questrial'; g.fillText(x.text, w / 2, 70); g.font = '18px Questrial'; g.fillText(x.sub || '', w / 2, 110); }) }));
        sg.position.copy(W0(7.6)); sg.rotation.y = Math.PI / 2; grp.add(sg); }
      continue; }
    if (x.t === 'blade') { const m = new THREE.MeshBasicMaterial({ map: signTex(x.text, x.bg, x.fg, 'bold 80px Questrial', 128, 128) }); add(new THREE.BoxGeometry(0.9, x.short ? 0.9 : 2.2, 0.12), [steel, steel, steel, steel, m, m], u, 0.6, sfz + 4.0); add(new THREE.BoxGeometry(1.0, 0.05, 0.05), steel, u, 0.5, sfz + 4.0 + (x.short ? 0.5 : 1.15)); }
    else if (x.t === 'oval') { const m = new THREE.MeshBasicMaterial({ map: signTex(x.text, x.bg, x.fg, 'italic bold 60px Questrial', 256, 160, true), transparent: true, alphaTest: 0.5, side: THREE.DoubleSide });
      const o = new THREE.Mesh(new THREE.PlaneGeometry(1.3, 0.82), m); o.position.copy(P(u, 0.95, sfz + 3.7)); o.rotation.y = ang; grp.add(o);
      add(new THREE.BoxGeometry(1.6, 0.05, 0.05), steel, u, 0.8, sfz + 4.2); for (const s of [-0.45, 0.45]) add(new THREE.BoxGeometry(0.02, 0.12, 0.02), steel, u, 0.95 + s, sfz + 4.13); }
    else if (x.t === 'fire') { for (let z = 4.4; z < Hh - 1.5; z += 3.2) { add(new THREE.BoxGeometry(1.1, 0.06, 2.6), steel, u, 0.6, z);
        for (const s of [-1.28, 1.28]) add(new THREE.BoxGeometry(1.1, 0.9, 0.03), steel, u, 0.6, z + 0.45).position.add(new THREE.Vector3(ux * s, 0, -uy * s));
        add(new THREE.BoxGeometry(0.03, 0.9, 2.6), steel, u, 1.14, z + 0.45);
        const st = add(new THREE.BoxGeometry(0.8, 0.05, 3.6), steel, u, 0.55, z - 1.55); st.rotateX(0.8); }
      add(new THREE.BoxGeometry(0.06, 2.8, 0.4), steel, u + 1.0, 0.95, sfz + 3.4); }   // drop ladder
    else if (x.t === 'atm') { add(new THREE.BoxGeometry(0.12, 1.3, 0.8), psxMaterial({ tint: 0x3a3e44 }), u, 0.06, sfz + 1.35); add(new THREE.BoxGeometry(0.02, 0.32, 0.4), new THREE.MeshBasicMaterial({ color: 0x4aa0e0 }), u, 0.13, sfz + 1.6);
      add(new THREE.BoxGeometry(0.02, 0.2, 0.7), new THREE.MeshBasicMaterial({ map: signTex('ATM', '#1f4a9a', '#ffffff', 'bold 80px Questrial', 128, 48) }), u, 0.13, sfz + 2.1); }
    else if (x.t === 'goose') { for (let k = 0; k < x.n; k++) { const uu = L * (k + 0.5) / x.n; add(new THREE.BoxGeometry(0.6, 0.04, 0.04), steel, uu, 0.3, sfz + 4.0); add(new THREE.ConeGeometry(0.12, 0.14, 8), steel, uu, 0.6, sfz + 3.94);
        lights.push({ pos: P(uu, 0.6, sfz + 3.8), col: new THREE.Color(1, 0.85, 0.6), r: 4 }); } }
    else if (x.t === 'plaque') add(new THREE.BoxGeometry(0.06, 0.45, 1.6), [new THREE.MeshBasicMaterial({ map: signTex(x.text, x.bg, x.fg, 'bold 50px Questrial', 256, 72) }), ...Array(5).fill(steel)], u, 0.2, sfz + 4.0);
    else if (x.t === 'billboard') { const bw = Math.min(L * 0.8, 7.5); for (const s of [-0.35, 0.35]) add(new THREE.BoxGeometry(0.15, 3.2, 0.15), steel, L / 2 + s * bw, -2.0, Hh + 1.6);
      add(new THREE.BoxGeometry(0.2, 2.6, bw), [new THREE.MeshBasicMaterial({ map: signTex(x.text, x.bg, x.fg, 'bold 60px Questrial', 512, 180) }), ...Array(5).fill(steel)], L / 2, -1.8, Hh + 3.6);
      add(new THREE.BoxGeometry(0.6, 0.05, bw), steel, L / 2, -1.5, Hh + 2.2); }
    else if (x.t === 'banner') { const m = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide, map: ctex(64, 256, (g, w, h) => { g.fillStyle = x.bg; g.fillRect(0, 0, w, h); g.fillStyle = x.fg; g.font = 'bold 40px Questrial'; g.textAlign = 'center'; [...'MINT'].forEach((c, i) => g.fillText(c, w / 2, 56 + i * 52)); }) });
      const b = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 2.0), m); b.position.copy(P(u, 0.55, sfz + 4.4)); b.rotation.y = ang; grp.add(b); add(new THREE.BoxGeometry(0.7, 0.04, 0.04), steel, u, 0.4, sfz + 5.42); }
  }
}

// ---------------- churches around Broadway (2009 refs bw08, bw11, bw15) ----------------
// St. Joseph Catholic (rose window, arched portal, cupola turret; its belfry tower is in marquee.js), the brick gable hall north of it,
// Koimisis Tis Theotokou Greek Orthodox (blue dome + gold cross), Augustana Lutheran (steep A-frame + free-standing bell tower with gold
// spire), Emmanuel Anglican (stone lancets + square tower). Stained glass glows a little at night.
// weathered precast concrete for Augustana's fins: grey-beige, vertical rain streaks, grime at the foot, a recessed reveal line
let _concT = null; function concreteTex() { if (_concT) return _concT; const c = document.createElement('canvas'); c.width = 32; c.height = 128; const g = c.getContext('2d');
  g.fillStyle = '#b4ad9f'; g.fillRect(0, 0, 32, 128); for (let i = 0; i < 260; i++) { const v = 150 + Math.random() * 40 | 0; g.fillStyle = `rgba(${v},${v - 6},${v - 16},0.35)`; g.fillRect(Math.random() * 32, Math.random() * 128, 2, 2); }
  for (let i = 0; i < 9; i++) { const x = Math.random() * 30, len = 20 + Math.random() * 70, gr = g.createLinearGradient(0, 4, 0, 4 + len); gr.addColorStop(0, 'rgba(70,64,56,0.45)'); gr.addColorStop(1, 'rgba(70,64,56,0)'); g.fillStyle = gr; g.fillRect(x, 4, 1 + Math.random() * 2, len); }
  const ft = g.createLinearGradient(0, 100, 0, 128); ft.addColorStop(0, 'rgba(60,52,40,0)'); ft.addColorStop(1, 'rgba(60,52,40,0.6)'); g.fillStyle = ft; g.fillRect(0, 100, 32, 28);
  g.fillStyle = 'rgba(40,36,30,0.55)'; g.fillRect(15, 0, 2, 128); g.fillStyle = 'rgba(70,64,56,0.8)'; g.fillRect(0, 0, 32, 3);
  _concT = new THREE.CanvasTexture(c); _concT.magFilter = THREE.NearestFilter; return _concT; }
const CHURCH = {
  552423672: { front: [1, 0], wall: 0xb8a888, stone: 0xb3a994, rose: true, cupola: [1], portal: 3, buttress: true, apse: true, plinth: true },
  552423673: { front: [1, 0], wall: 0x8a4a32, stone: 0xd8c8a8, portal: 1, rose: false, lancetFront: 3 },
  1305491713: { front: [0, -1], wall: 0xe8e0cc, stone: 0xf4f0e4, dome: 0x2a5aa8, portal: 1, rose: true },
  429082527: { front: [-1, 0], wall: 0xd8d0c0, stone: 0xb9b2a4, aframe: true, bell: [-1, 1], portal: 1, buttress: true, plinth: true, fins: true },
  541817653: { front: [0, -1], wall: 0x9a9284, stone: 0xc8c0b0, tower: true, portal: 1, rose: true },
};
export function buildChurches({ S, ground, col }) {
  const grp = new THREE.Group(); grp.name = 'churches';
  const glass = (seed) => { const c = document.createElement('canvas'); c.width = 64; c.height = 128; const g = c.getContext('2d'); const pal = ['#c8282a', '#2a5ab8', '#e8b830', '#3a8a4a', '#8a3ab8', '#e86a20'];
    g.fillStyle = '#1a1a1e'; g.fillRect(0, 0, 64, 128); for (let y = 4; y < 124; y += 10) for (let x = 4; x < 60; x += 10) { g.fillStyle = pal[(x * 7 + y * 3 + seed) % pal.length]; g.fillRect(x, y, 8, 8); } g.strokeStyle = '#111'; g.lineWidth = 3; g.strokeRect(1, 1, 62, 126);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; };
  const roseT = (() => { const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'); g.fillStyle = '#d8ccb0'; g.beginPath(); g.arc(64, 64, 63, 0, 7); g.fill();
    const pal = ['#c8282a', '#2a5ab8', '#e8b830', '#3a8a4a', '#8a3ab8']; for (let k = 0; k < 12; k++) { g.fillStyle = pal[k % pal.length]; g.beginPath(); g.moveTo(64, 64); g.arc(64, 64, 54, k * Math.PI / 6, (k + 1) * Math.PI / 6 - 0.06); g.fill(); }
    g.fillStyle = '#d8ccb0'; g.beginPath(); g.arc(64, 64, 14, 0, 7); g.fill(); g.fillStyle = '#e8b830'; g.beginPath(); g.arc(64, 64, 9, 0, 7); g.fill(); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; })();
  const gold = psxMaterial({ tint: 0xd8b040 }), dark = psxMaterial({ tint: 0x2a1e16 });
  for (const b of S.buildings) { const C = CHURCH[b.id]; if (!C) continue; const o = obb(b.f); if (!o) continue;
    let gmin = 1e9; for (const p of b.f) gmin = Math.min(gmin, ground.at(p[0], p[1])); const top = gmin + (b.e || 8), rise = Math.tan((b.p || 35) * Math.PI / 180) * o.hv;
    const sgn = (o.ux * C.front[0] + o.uy * C.front[1]) >= 0 ? 1 : -1, ux = o.ux * sgn, uy = o.uy * sgn, tx = -uy, ty = ux, ang = Math.atan2(uy, ux);
    const P = (u, v, z) => V(o.cx + ux * u + tx * v, o.cy + uy * u + ty * v, z), wallM = psxMaterial({ tint: C.wall }), stoneM = psxMaterial({ tint: C.stone });
    const add = (geo, m, u, v, z, rot = ang) => { const me = new THREE.Mesh(geo, m); me.position.copy(P(u, v, z)); me.rotation.y = rot; grp.add(me); return me; };
    const F = o.hu + 0.06;
    // portal(s): arched dark doors in a stone surround + steps
    const np = C.portal || 1; for (let k = 0; k < np; k++) { const v = (k - (np - 1) / 2) * 3.0, big = np === 1 || k === (np - 1) / 2 ? 1 : 0.8;
      add(new THREE.BoxGeometry(0.3, 3.4 * big, 2.6 * big), stoneM, F + 0.1, v, gmin + 1.7 * big); add(new THREE.BoxGeometry(0.32, 2.8 * big, 1.9 * big), dark, F + 0.12, v, gmin + 1.4 * big);
      const ar = add(new THREE.CylinderGeometry(1.3 * big, 1.3 * big, 0.3, 14, 1, false, 0, Math.PI), stoneM, F + 0.1, v, gmin + 3.4 * big); ar.rotation.set(0, ang + Math.PI / 2, Math.PI / 2); }
    for (let s = 0; s < 3; s++) add(new THREE.BoxGeometry(0.45, 0.18, Math.min(2 * o.hv, np * 3.2)), stoneM, F + 0.5 + (2 - s) * 0.45, 0, gmin + 0.09 + s * 0.18);
    col?.addBox(P(F + 1.0, 0, 0).x, -P(F + 1.0, 0, 0).z, 1.4, Math.min(2 * o.hv, np * 3.2), ang, { zTop: gmin + 0.55, kind: 'ledge' });
    if (C.rose) { const r = Math.min(1.5, o.hv * 0.35); add(new THREE.CircleGeometry(r, 24), new THREE.MeshBasicMaterial({ map: roseT }), F + 0.08, 0, top + Math.min(rise * 0.35, 1.2) - 0.6, ang + Math.PI / 2); add(new THREE.TorusGeometry(r, 0.12, 4, 24), stoneM, F + 0.08, 0, top + Math.min(rise * 0.35, 1.2) - 0.6, ang + Math.PI / 2); }
    for (let k = 0; k < (C.lancetFront || 0); k++) { const v = (k - (C.lancetFront - 1) / 2) * 1.6; if (Math.abs(v) < 1.1) continue; add(new THREE.PlaneGeometry(0.7, 2.4), new THREE.MeshBasicMaterial({ map: glass(k) }), F + 0.07, v, gmin + 4.6, ang + Math.PI / 2); }
    // lancet windows down both long sides
    for (let u = -o.hu + 2.2; u < o.hu - 1.6; u += 3.4) for (const s of [-1, 1]) { const m = add(new THREE.PlaneGeometry(0.9, 3.0), new THREE.MeshBasicMaterial({ map: glass(Math.round(u * 3) + s) }), u, s * (o.hv + 0.06), gmin + 4.0, ang + (s > 0 ? 0 : Math.PI));
      add(new THREE.ConeGeometry(0.5, 0.6, 4), stoneM, u, s * (o.hv + 0.04), gmin + 5.75, ang + Math.PI / 4).scale.set(1, 1, 0.15); }
    // cross on the front gable apex
    add(new THREE.BoxGeometry(0.12, 1.5, 0.12), gold, F - 0.2, 0, top + rise + 0.75); add(new THREE.BoxGeometry(0.12, 0.12, 0.8), gold, F - 0.2, 0, top + rise + 1.05);
    for (const s of C.cupola || []) { const v = s * (o.hv - 0.9), h = top - gmin + rise + 2.5; add(new THREE.CylinderGeometry(1.0, 1.0, h, 8), stoneM, F - 0.9, v, gmin + h / 2); add(new THREE.CylinderGeometry(1.1, 1.1, 0.25, 8), wallM, F - 0.9, v, gmin + h);
      for (let k = 0; k < 8; k++) { const a = k * Math.PI / 4; const me = new THREE.Mesh(new THREE.BoxGeometry(0.2, 1.4, 0.2), stoneM); me.position.copy(P(F - 0.9 + Math.cos(a) * 0.85, v + Math.sin(a) * 0.85, gmin + h + 0.8)); grp.add(me); }
      add(new THREE.SphereGeometry(1.05, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2), psxMaterial({ tint: 0x5a8a7a }), F - 0.9, v, gmin + h + 1.5); add(new THREE.BoxGeometry(0.1, 1.0, 0.1), gold, F - 0.9, v, gmin + h + 3.0); add(new THREE.BoxGeometry(0.1, 0.1, 0.55), gold, F - 0.9, v, gmin + h + 3.2);
      col?.addCircle(P(F - 0.9, v, 0).x, -P(F - 0.9, v, 0).z, 1.0, { zTop: gmin + h, kind: 'wall' }); }
    if (C.dome) { const dz = top + rise * 0.6; add(new THREE.CylinderGeometry(2.0, 2.0, 2.2, 12), stoneM, 0, 0, dz + 1.1); add(new THREE.SphereGeometry(2.2, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2), psxMaterial({ tint: C.dome }), 0, 0, dz + 2.2);
      for (let k = 0; k < 12; k++) { const a = k * Math.PI / 6; const w = new THREE.Mesh(new THREE.PlaneGeometry(0.35, 0.9), new THREE.MeshBasicMaterial({ map: glass(k), side: THREE.DoubleSide })); w.position.copy(P(Math.cos(a) * 2.02, Math.sin(a) * 2.02, dz + 1.1)); w.rotation.y = ang - a + Math.PI / 2; grp.add(w); }
      add(new THREE.BoxGeometry(0.12, 1.4, 0.12), gold, 0, 0, dz + 5.0); add(new THREE.BoxGeometry(0.12, 0.12, 0.8), gold, 0, 0, dz + 5.3); add(new THREE.BoxGeometry(0.12, 0.12, 0.5), gold, 0, 0, dz + 4.75, ang + 0.4); }
    if (C.aframe) { const ah = top - gmin + rise + 5; for (const s of [-1, 1]) { const pl = add(new THREE.BoxGeometry(2 * o.hu * 0.9, 0.3, Math.hypot(o.hv + 0.6, ah - (top - gmin)) + 1), psxMaterial({ tint: 0x3a3a3e }), 0, s * (o.hv + 0.6) / 2, top + (ah - (top - gmin)) / 2); pl.rotateX(s * (Math.PI / 2 - Math.atan2(ah - (top - gmin), o.hv + 0.6))); } }
    // de-boxing (user: Augustana + St. Joseph's read as boxes): stone plinth band, stepped buttresses between the lancets, eave trim,
    // a half-round apse behind St. Joseph's altar, and Augustana's tall vertical concrete fins between its narrow side windows
    if (C.plinth) { for (const s of [-1, 1]) { add(new THREE.BoxGeometry(2 * o.hu + 0.4, 0.9, 0.22), stoneM, 0, s * (o.hv + 0.1), gmin + 0.45); add(new THREE.BoxGeometry(0.22, 0.9, 2 * o.hv + 0.4), stoneM, s * (o.hu + 0.1), 0, gmin + 0.45); }
      for (const s of [-1, 1]) add(new THREE.BoxGeometry(2 * o.hu + 0.5, 0.25, 0.4), stoneM, 0, s * (o.hv + 0.16), top - 0.1); }
    if (C.buttress) for (let u = -o.hu + 0.5; u <= o.hu - 0.4; u += 3.4) for (const s of [-1, 1]) { const H = top - gmin - 0.6;
      const bM = psxMaterial({ map: concreteTex() }), bcM = psxMaterial({ tint: 0x6e6a62 });   /* weathered concrete, dark flashing (r12 review: flat cream pilasters) */
      add(new THREE.BoxGeometry(0.7, H * 0.6, 0.75), bM, u, s * (o.hv + 0.37), gmin + H * 0.3); add(new THREE.BoxGeometry(0.6, H * 0.4, 0.5), bM, u, s * (o.hv + 0.25), gmin + H * 0.8);
      const cap = add(new THREE.BoxGeometry(0.76, 0.16, 0.95), bcM, u, s * (o.hv + 0.4), gmin + H * 0.6 + 0.12); cap.rotateX(s * 0.5);
      add(new THREE.BoxGeometry(0.66, 0.12, 0.56), bcM, u, s * (o.hv + 0.25), gmin + H + 0.02);                                   // top cap
      add(new THREE.BoxGeometry(0.82, 0.45, 0.85), bcM, u, s * (o.hv + 0.37), gmin + 0.22);                                      // grimy footing
      if (C.fins) { const finM = psxMaterial({ map: concreteTex() }), capM = psxMaterial({ tint: 0x6e6a62 });
        add(new THREE.BoxGeometry(0.3, H + 1.5, 0.9), finM, u + 1.7, s * (o.hv + 0.45), gmin + (H + 1.5) / 2);                 // fin
        add(new THREE.BoxGeometry(0.42, H + 1.2, 0.18), finM, u + 1.7, s * (o.hv + 0.95), gmin + (H + 1.2) / 2);                // thicker nosing on the fin's face
        add(new THREE.BoxGeometry(0.46, 0.14, 1.1), capM, u + 1.7, s * (o.hv + 0.5), gmin + H + 1.55);                           // dark metal flashing cap
        add(new THREE.BoxGeometry(0.5, 0.5, 1.15), capM, u + 1.7, s * (o.hv + 0.5), gmin + 0.25); } }                            // grimy footing
    if (C.apse) { const r = o.hv * 0.72, h = top - gmin - 0.8, u0 = -o.hu; const ap = add(new THREE.CylinderGeometry(r, r, h, 14, 1, false, 0, Math.PI), wallM, u0, 0, gmin + h / 2); ap.rotation.y = ang + Math.PI;
      const rf = add(new THREE.ConeGeometry(r + 0.25, rise * 0.8 + 1, 14, 1, false, 0, Math.PI), psxMaterial({ tint: 0x4a4a50 }), u0, 0, gmin + h + (rise * 0.8 + 1) / 2); rf.rotation.y = ang + Math.PI;
      for (let k = 1; k < 4; k++) { const a2 = Math.PI / 2 + k * Math.PI / 4; const w = add(new THREE.PlaneGeometry(0.7, 2.6), new THREE.MeshBasicMaterial({ map: glass(k + 9) }), u0 - Math.sin(a2 - Math.PI / 2) * (r + 0.03), Math.cos(a2 - Math.PI / 2) * (r + 0.03) * 0 + (k - 2) * r * 0.62, gmin + 3.6, ang + Math.PI - (k - 2) * 0.7); }
      col?.addCircle(P(u0 - r * 0.45, 0, 0).x, -P(u0 - r * 0.45, 0, 0).z, r * 0.62, { zTop: gmin + h, kind: 'wall' }); }
    if (C.bell) { const bu = C.bell[0] * (o.hu + 4), bv = C.bell[1] * (o.hv + 3), h = 15; add(new THREE.BoxGeometry(2.2, h, 2.2), stoneM, bu, bv, gmin + h / 2); add(new THREE.BoxGeometry(2.4, 0.3, 2.4), wallM, bu, bv, gmin + h);
      const bl = add(new THREE.CylinderGeometry(0.3, 0.55, 0.7, 10, 1, true), psxMaterial({ tint: 0x8a6a2a, side: THREE.DoubleSide }), bu, bv, gmin + h - 1.5);
      add(new THREE.ConeGeometry(1.2, 6.5, 4), gold, bu, bv, gmin + h + 3.25, ang + Math.PI / 4); add(new THREE.BoxGeometry(0.1, 1.0, 0.1), gold, bu, bv, gmin + h + 7.0);
      col?.addBox(P(bu, bv, 0).x, -P(bu, bv, 0).z, 2.2, 2.2, ang, { zTop: gmin + h, kind: 'wall' }); }
    if (C.tower) { const h = top - gmin + rise + 7, tu = F - 1.8, tv = -(o.hv - 1.8); add(new THREE.BoxGeometry(3.6, h, 3.6), stoneM, tu, tv, gmin + h / 2);
      for (let k = 0; k < 4; k++) add(new THREE.BoxGeometry(0.6, 1.2, 0.6), stoneM, tu + (k % 2 ? 1.5 : -1.5), tv + (k < 2 ? 1.5 : -1.5), gmin + h + 0.6);
      col?.addBox(P(tu, tv, 0).x, -P(tu, tv, 0).z, 3.6, 3.6, ang, { zTop: gmin + h, kind: 'wall' }); }
  }
  return grp;
}

// ---------------- construction site, W side between Ace Burger's block and Infinity CU (bw04): plywood hoarding with posters,
// blue tarp on the fence, excavation, formwork, a rebar cage, site trailer, and a tower crane over it all (work stopped by the outbreak).
export function buildBwSite({ S, ground, col }) {
  const grp = new THREE.Group(); grp.name = 'bwsite'; const cx = S._bwcx; if (!cx) return grp;
  const y0 = 53.4, y1 = 88.4, off = 15.25, xF = (y) => cx(y) - off, gz = (x, y) => ground.at(x, y);
  const ply = psxMaterial({ tint: 0xc8a878 }), blue = psxMaterial({ tint: 0x2a5aa0, side: THREE.DoubleSide }), dirt = psxMaterial({ tint: 0x5a4a38 }), conc = psxMaterial({ tint: 0xa8a49c }), yel = psxMaterial({ tint: 0xe8b020 }), steel = psxMaterial({ tint: 0x3a3a3a });
  const box = (sx, sy, sz, m, x, y, z, ry = 0) => { const o = new THREE.Mesh(new THREE.BoxGeometry(sx, sz, sy), m); o.position.copy(V(x, y, z + sz / 2)); o.rotation.y = ry; grp.add(o); return o; };
  const poster = (txt, bg, fg) => { const c = document.createElement('canvas'); c.width = 128; c.height = 180; const g = c.getContext('2d'); g.fillStyle = bg; g.fillRect(0, 0, 128, 180); g.fillStyle = fg; g.font = 'bold 20px Questrial'; g.textAlign = 'center'; txt.split('|').forEach((t, i) => g.fillText(t, 64, 40 + i * 26)); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return new THREE.MeshBasicMaterial({ map: t }); };
  // hoarding along the sidewalk with gaps for a gate
  for (let y = y0; y < y1; y += 2.44) { const yy = Math.min(y + 2.44, y1), ym = (y + yy) / 2, x = xF(ym); if (ym > 68 && ym < 74) continue; box(0.06, yy - y - 0.02, 2.44, ply, x, ym, gz(x, ym));
    if (Math.floor(y / 2.44) % 3 === 0) { const p = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 1.25), poster(['NO|COUNTY|FOR OLD|MEN', 'KLAUS|VEEN|LIVE|AT LUDA', 'LOST|CAT|"MISO"', 'BROADWAY|LOFTS|2009|NOW SELLING'][Math.floor(y) % 4], ['#1a1a1a', '#5a1a7a', '#f4f0e0', '#1a3a6a'][Math.floor(y) % 4], ['#e8c070', '#f0d8f0', '#2a2a2a', '#ffffff'][Math.floor(y) % 4])); p.position.copy(V(x + 0.05, ym, gz(x, ym) + 1.35)); p.rotation.y = Math.PI / 2; grp.add(p); } }
  col?.addBox(xF(62), 61, 0.3, 15.5, Math.PI / 2 - Math.atan2(1, 0), { zTop: gz(xF(62), 61) + 2.44, kind: 'wall' }); col?.addBox(xF(81), 81, 0.3, 14, 0, { zTop: gz(xF(81), 81) + 2.44, kind: 'wall' });
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(4.6, 1.6), poster('BROADWAY LOFTS|FUTURE HOME|— 2009 —', '#1a3a6a', '#ffffff')); sign.position.copy(V(xF(78) + 0.06, 78, gz(xF(78), 78) + 3.4)); sign.rotation.y = Math.PI / 2; grp.add(sign);
  for (const yy of [76.5, 79.5]) box(0.1, 0.1, 2.6, steel, xF(yy) - 0.1, yy, gz(xF(yy), yy) + 2.4);
  { const t = new THREE.Mesh(new THREE.PlaneGeometry(12, 2.2, 6, 2), blue); const p = t.geometry.attributes.position; for (let i = 0; i < p.count; i++) p.setZ(i, Math.sin(p.getX(i) * 1.7) * 0.08); t.position.copy(V(xF(60) + 0.08, 60, gz(xF(60), 60) + 1.2)); t.rotation.y = Math.PI / 2; grp.add(t); }
  // excavation floor + formwork + rebar cage + trailer
  const xb = cx(70) - 46, xf = xF(70) - 1.5; { const pl = new THREE.Mesh(new THREE.PlaneGeometry(xf - xb, y1 - y0 - 2).rotateX(-Math.PI / 2), dirt); pl.position.copy(V((xb + xf) / 2, 70.9, gz((xb + xf) / 2, 70.9) + 0.04)); grp.add(pl); }
  for (let k = 0; k < 4; k++) box(0.25, 8, 1.2, conc, xb + 6 + k * 5, 64 + (k % 2) * 6, gz(xb + 6 + k * 5, 64) );
  for (let i = 0; i < 9; i++) for (let j = 0; j < 4; j++) box(0.03, 0.03, 3.2, psxMaterial({ tint: 0x6a3a22 }), xb + 10 + i * 0.5, 80 + j * 0.5, gz(xb + 10, 80));
  box(2.6, 8.5, 2.7, psxMaterial({ tint: 0xe8e4d8 }), xb + 4, 83, gz(xb + 4, 83) + 0.3); col?.addBox(xb + 4, 83, 2.6, 8.5, 0, { zTop: gz(xb + 4, 83) + 3, kind: 'building' });
  box(1.8, 1.0, 1.0, yel, xb + 16, 60, gz(xb + 16, 60)); box(0.2, 0.2, 2.2, yel, xb + 16.5, 60, gz(xb + 16, 60) + 1.0, 0.3);
  // tower crane: lattice mast, cab, jib out over Broadway, counter-jib with weights, hook
  const mx = cx(72) - 32, my = 72, mz = gz(mx, my), H = 34, lat = psxMaterial({ tint: 0xe8c020 }), M = 1.6;
  for (const [dx, dy] of [[-M / 2, -M / 2], [M / 2, -M / 2], [-M / 2, M / 2], [M / 2, M / 2]]) box(0.14, 0.14, H, lat, mx + dx, my + dy, mz);
  for (let z = 0; z < H; z += 1.6) for (let s = 0; s < 4; s++) { const b = box(0.06, 2.2, 0.06, lat, mx + (s === 0 ? -M / 2 : s === 1 ? M / 2 : 0), my + (s === 2 ? -M / 2 : s === 3 ? M / 2 : 0), mz + z + 0.8, s < 2 ? 0 : Math.PI / 2); b.rotation.z = 0; b.rotateX(0.75); }
  col?.addBox(mx, my, M + 0.4, M + 0.4, 0, { zTop: mz + H, kind: 'wall' });
  box(2.2, 2.0, 2.2, psxMaterial({ tint: 0xd8d4c8 }), mx + 1.2, my, mz + H);
  const jg = new THREE.Group(); jg.position.copy(V(mx, my, mz + H + 2.2)); jg.rotation.y = -0.35; grp.add(jg);
  const jb = (sx, sy, sz, m, x, z) => { const o = new THREE.Mesh(new THREE.BoxGeometry(sx, sy, sz), m); o.position.set(x, z, 0); jg.add(o); return o; };
  jb(38, 0.12, 0.12, lat, 19 - 2, 0); jb(38, 0.12, 0.12, lat, 19 - 2, 1.4).position.z = 0; for (const z of [-0.6, 0.6]) { const r = jb(38, 0.1, 0.1, lat, 17, 0); r.position.z = z; }
  for (let x = -2; x < 36; x += 1.4) { const d = jb(0.06, 1.7, 0.06, lat, x, 0.7); d.rotation.z = 0.7; }
  jb(12, 0.6, 1.2, lat, -6, 0.2); jb(2.2, 2.2, 1.6, conc, -10.5, -1.0); jb(0.4, 4.5, 0.4, lat, 0, 2.6);
  const cable = jb(0.03, 14, 0.03, steel, 24, -7); const hook = jb(0.4, 0.5, 0.4, yel, 24, -14.2);
  return grp;
}
