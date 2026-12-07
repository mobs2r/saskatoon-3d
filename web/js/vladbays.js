// VLAD'S AUTO: two drive-in side service bays flanking Vlad's Gas Bar (a white block-wall add-on like the 2018 ref's car-wash box),
// Pay 'n' Spray style: pull in, stop, T opens the bay menu. Respray, engine tune, armour plating, winter tires, body repair.
// Upgrades live on the vehicle (v.tune / paint) and ride along with the Penthouse garage save (phgarage.js).
import * as THREE from 'three';
import { V, Geo } from './world.js';
import { psxMaterial } from './psx.js';
import { Save } from './missions.js';

const COLS = { 'Cherry red': 0xa01818, 'Gunmetal': 0x3c4046, 'Prairie gold': 0xb8902a, 'Midnight blue': 0x16224a, 'Forest green': 0x1e4a2a, 'Bone white': 0xe6e2d6, 'Matte black': 0x141416, 'Burnt orange': 0xb0501a };
function signTex(lines) { const c = document.createElement('canvas'); c.width = 256; c.height = 48; const g = c.getContext('2d'); g.fillStyle = '#7a1420'; g.fillRect(0, 0, 256, 48); g.fillStyle = '#f2e6c8'; g.fillRect(3, 3, 250, 42); g.fillStyle = '#7a1420';
  g.font = 'bold 22px Questrial, sans-serif'; g.textAlign = 'center'; g.fillText(lines[0], 128, 25); g.font = '12px Questrial, sans-serif'; g.fillText(lines[1], 128, 41); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.NoColorSpace; return t; }

export function buildVladBays({ scene, col, ground, GAS, VEH, life, player }) {
  if (!GAS) return null; const [sx0, sx1, sy0] = GAS.shop;
  const BAYS = [{ x0: GAS.lot[0] + 0.6, x1: sx0 - 0.3, y0: sy0 + 1.8, y1: sy0 + 13.4 }, { x0: sx1 + 0.3, x1: GAS.lot[1] - 0.4, y0: sy0 + 1.8, y1: sy0 + 13.4 }];
  const grp = new THREE.Group(); grp.name = 'vladbays'; scene.add(grp);
  const geo = { wall: new Geo(), floor: new Geo(), roof: new Geo(), red: new Geo(), steel: new Geo(), dark: new Geo(), door: new Geo(), tube: new Geo(), tire: new Geo(), yel: new Geo() };
  const B = (k, x, y, z, sx, sy, sz, a = 0) => geo[k].box(x, z + sz / 2, -y, sx, sz, sy, a);
  const lights = [];
  for (const b of BAYS) {
    let gz = -1e9; for (let x = b.x0; x <= b.x1; x += 1) for (let y = b.y0; y <= b.y1; y += 1) gz = Math.max(gz, ground.at(x, y)); b.gz = gz;
    const H = 4.2, t = 0.25, cx = (b.x0 + b.x1) / 2, w = b.x1 - b.x0, d = b.y1 - b.y0;
    // floor (draped onto the ground so cars sit right) + oil stains
    for (let x = b.x0; x < b.x1 - 1e-3; x += 1) for (let y = b.y0; y < b.y1 - 1e-3; y += 1) { const x2 = Math.min(b.x1, x + 1), y2 = Math.min(b.y1, y + 1), z = (X, Y) => ground.at(X, Y) + 0.03;
      geo.floor.quad(V(x, y, z(x, y)), V(x2, y, z(x2, y)), V(x2, y2, z(x2, y2)), V(x, y2, z(x, y2)), [x / 3, y / 3, x2 / 3, y / 3, x2 / 3, y2 / 3, x / 3, y2 / 3]); }
    B('dark', cx, b.y0 + d * 0.45, ground.at(cx, b.y0 + d * 0.45) + 0.035, 1.2, 1.6, 0.005, 0.3);
    const lo = Math.min(ground.at(b.x0, b.y1), ground.at(b.x1, b.y1), ground.at(b.x0, b.y0), ground.at(b.x1, b.y0)) - 0.4;
    // block walls: back (south), two sides; front (north) is the open roll-up door with jambs + header
    B('wall', cx, b.y0 + t / 2, lo, w, t, gz + H - lo); B('wall', b.x0 + t / 2, (b.y0 + b.y1) / 2, lo, t, d, gz + H - lo); B('wall', b.x1 - t / 2, (b.y0 + b.y1) / 2, lo, t, d, gz + H - lo);
    B('wall', b.x0 + 0.3, b.y1 - t / 2, lo, 0.6, t, gz + H - lo); B('wall', b.x1 - 0.3, b.y1 - t / 2, lo, 0.6, t, gz + H - lo); B('wall', cx, b.y1 - t / 2, gz + 3.4, w, t, H - 3.4);
    B('roof', cx, (b.y0 + b.y1) / 2, gz + H, w + 0.3, d + 0.3, 0.2); B('red', cx, b.y1 + 0.02, gz + H - 0.25, w + 0.3, 0.06, 0.25);   // roof + red fascia stripe
    B('door', cx, b.y1 - 0.35, gz + 3.05, w - 1.1, 0.5, 0.4);   // rolled-up door drum
    for (const s of [-1, 1]) B('yel', cx + s * (w / 2 - 0.5), b.y1 + 0.12, ground.at(cx + s * (w / 2 - 0.5), b.y1) , 0.12, 0.12, 1.0);   // bollards
    for (const s of [-1, 1]) { const x = cx + s * (w / 2 - 0.5); col.addCircle(x, b.y1 + 0.12, 0.09, { kind: 'pole', zTop: ground.at(x, b.y1) + 1.0 }); }
    // inside: two-post lift, red tool chest, tire stack, compressor, paint gun rack, shop lights
    for (const s of [-1, 1]) { B('steel', cx + s * (w / 2 - 0.9), b.y0 + d * 0.5, gz, 0.3, 0.3, 3.4); B('yel', cx + s * (w / 2 - 0.9), b.y0 + d * 0.5, gz, 0.34, 0.34, 0.12); col.addBox(cx + s * (w / 2 - 0.9), b.y0 + d * 0.5, 0.3, 0.3, 0, { zTop: gz + 3.4, kind: 'wall' }); }
    B('red', b.x0 + 0.6, b.y0 + 1.2, gz, 0.6, 1.2, 1.1); for (let k = 0; k < 5; k++) B('steel', b.x0 + 0.92, b.y0 + 1.2, gz + 0.15 + k * 0.2, 0.02, 1.0, 0.02); col.addBox(b.x0 + 0.6, b.y0 + 1.2, 0.6, 1.2, 0, { zTop: gz + 1.1, kind: 'wall' });
    for (let k = 0; k < 4; k++) { const tg = new THREE.Mesh(new THREE.TorusGeometry(0.3, 0.11, 6, 12), psxMaterial({ tint: 0x1a1a1a })); tg.rotation.x = Math.PI / 2; tg.position.copy(V(b.x1 - 0.7, b.y0 + 0.8, gz + 0.11 + k * 0.22)); grp.add(tg); }
    col.addCircle(b.x1 - 0.7, b.y0 + 0.8, 0.42, { kind: 'wall', zTop: gz + 0.9 });
    B('dark', b.x1 - 0.6, b.y0 + 2.2, gz, 0.5, 0.9, 0.8); B('red', b.x1 - 0.6, b.y0 + 2.2, gz + 0.8, 0.45, 0.85, 0.06);   // compressor
    B('steel', b.x0 + 0.15, b.y0 + d * 0.3, gz + 1.6, 0.04, 1.6, 0.06); for (let k = 0; k < 3; k++) B('dark', b.x0 + 0.2, b.y0 + d * 0.3 - 0.5 + k * 0.5, gz + 1.25, 0.1, 0.12, 0.3);   // spray guns
    for (const yy of [b.y0 + d * 0.3, b.y0 + d * 0.7]) { B('tube', cx, yy, gz + H - 0.12, 1.4, 0.15, 0.05); lights.push({ pos: V(cx, yy, gz + H - 0.6), col: new THREE.Color(0.95, 0.95, 0.88), r: 8 }); }
    // colliders: walls + door jambs (open front between the jambs)
    const seg = (a, c) => col.addSeg(a, c, { zTop: gz + H, kind: 'wall' });
    seg([b.x0, b.y0], [b.x1, b.y0]); seg([b.x0, b.y0], [b.x0, b.y1]); seg([b.x1, b.y0], [b.x1, b.y1]); seg([b.x0, b.y1], [b.x0 + 0.6, b.y1]); seg([b.x1 - 0.6, b.y1], [b.x1, b.y1]);
    col.addPlatform({ minx: b.x0, maxx: b.x1, miny: b.y0, maxy: b.y1, h: () => gz + H + 0.2 });
    // sign over the door
    const sg = new THREE.Mesh(new THREE.PlaneGeometry(Math.min(4.6, w - 1), 0.85), new THREE.MeshBasicMaterial({ map: signTex(["VLAD'S AUTO", 'PAINT · TUNE · ARMOUR · REPAIR']) })); sg.position.copy(V(cx, b.y1 + 0.16, gz + 3.85)); sg.rotation.y = Math.PI; grp.add(sg);
  }
  const mats = { wall: psxMaterial({ tint: 0xe4e0d6 }), floor: Object.assign(psxMaterial({ tint: 0x8a8884 }), { polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }), roof: psxMaterial({ tint: 0x5a5a5c }), red: psxMaterial({ tint: 0xa01c1c }), steel: psxMaterial({ tint: 0x8a9096 }),
    dark: psxMaterial({ tint: 0x202022 }), door: psxMaterial({ tint: 0xc8c8c4 }), tube: new THREE.MeshBasicMaterial({ color: 0xf4f6ee }), tire: psxMaterial({ tint: 0x1a1a1a }), yel: psxMaterial({ tint: 0xd8b020 }) };
  for (const k in geo) { const g = geo[k].build(); if (g) grp.add(new THREE.Mesh(g, mats[k])); }
  grp.traverse(o => (o.frustumCulled = false));

  // ---------- the bay menu ----------
  const inBay = (x, y) => BAYS.find(b => x > b.x0 + 0.4 && x < b.x1 - 0.4 && y > b.y0 + 0.4 && y < b.y1 + 0.3);
  let panel = null, open = false, hintT = 0;
  const S = () => life?.SV || { cash: 0 };
  const tuneOf = (v) => { const t = (v.tune ||= { eng: 0, arm: 0, tire: 0 }); t.brk ??= 0; t.sus ??= 0; return t; };   // m73e: + brakes, suspension
  const paint = (v, hex) => { const m = v.g?.children[0]; if (!m?.material?.uniforms?.tint) return; m.material.uniforms.tint.value.set(hex); v.paintHex = hex; };
  const items = (v) => { const t = tuneOf(v); return [
    { k: '1', n: 'Respray', p: 150, can: true, go: () => { const names = Object.keys(COLS); const nm = names[(names.indexOf(v.paintName) + 1) % names.length]; v.paintName = nm; paint(v, COLS[nm]); v.wanted = 0; return `Resprayed ${nm}`; } },
    { k: '2', n: `Engine tune ${'★'.repeat(t.eng)}${'☆'.repeat(3 - t.eng)}`, p: 400 * (t.eng + 1), can: t.eng < 3, go: () => { t.eng++; return `Engine stage ${t.eng}`; } },
    { k: '3', n: `Armour plating ${'★'.repeat(t.arm)}${'☆'.repeat(3 - t.arm)}`, p: 350 * (t.arm + 1), can: t.arm < 3, go: () => { t.arm++; return `Armour stage ${t.arm}: dents less, plows better`; } },
    { k: '4', n: `Winter tires ${'★'.repeat(t.tire)}${'☆'.repeat(2 - t.tire)}`, p: 250 * (t.tire + 1), can: t.tire < 2, go: () => { t.tire++; return t.tire === 1 ? 'Studded winter tires' : 'Studs + chains'; } },
    { k: '5', n: `Body + engine repair (${Math.round(v.hp)}%)`, p: Math.ceil((100 - v.hp) * 3), can: v.hp < 100, go: () => { v.hp = 100; v.dead = false; return 'Good as new'; } },
    { k: '6', n: `Brake kit ${'★'.repeat(t.brk)}${'☆'.repeat(2 - t.brk)}`, p: 300 * (t.brk + 1), can: t.brk < 2, go: () => { t.brk++; return t.brk === 1 ? 'Slotted rotors + new pads' : 'Big-brake kit'; } },
    { k: '7', n: `Lowered suspension ${'★'.repeat(t.sus)}${'☆'.repeat(2 - t.sus)}`, p: 350 * (t.sus + 1), can: t.sus < 2, go: () => { t.sus++; return t.sus === 1 ? 'Lowering springs' : 'Coilovers, slammed'; } }]
    .map(i => (window.__CRIME?.S?.biz?.b_vlad?.owned ? { ...i, p: Math.round(i.p * 0.75) } : i)); };   // m73e: owner discount (m73b)
  const render = (v, msg) => { if (!panel) { panel = document.createElement('div'); panel.style.cssText = 'position:fixed;left:50%;top:18%;transform:translateX(-50%);min-width:360px;background:rgba(18,12,10,0.92);border:2px solid #a01c1c;color:#f2e6c8;font:16px Questrial,sans-serif;padding:14px 18px;z-index:40;line-height:1.7'; document.body.appendChild(panel); }
    const list = items(v).map(it => `<div style="opacity:${it.can ? 1 : 0.4}"><b>${it.k}</b> · ${it.n} <span style="float:right">${it.can ? it.p + ' caps' : '—'}</span></div>`).join('');
    panel.innerHTML = `<div style="font-size:20px;color:#ff6a4a;letter-spacing:2px">VLAD'S AUTO</div><div style="font-size:12px;opacity:.7">"I fix, I paint, I don't ask questions." — Vlad Norton</div>${list}<div style="margin-top:6px;font-size:13px">Cash ${S().cash} caps · Esc / T to leave</div>${msg ? `<div style="color:#9f9">${msg}</div>` : ''}`; panel.style.display = 'block'; };
  const close = () => { open = false; if (panel) panel.style.display = 'none'; };
  const cur = () => (VEH?.active?.driving && inBay(VEH.active.x, VEH.active.y) && Math.abs(VEH.active.v) < 1.5 ? VEH.active : null);
  addEventListener('keydown', (e) => { if (e.repeat) return; const v = cur(); if (!v) { if (open) close(); return; }
    if (e.code === 'KeyT') { e.stopImmediatePropagation(); if (open) close(); else { open = true; render(v); } return; }
    if (!open) return; if (e.code === 'Escape') { e.stopImmediatePropagation(); close(); return; }
    const it = items(v).find(i => 'Digit' + i.k === e.code); if (!it) return; e.stopImmediatePropagation();
    if (!it.can) return render(v, 'Maxed out.'); if (S().cash < it.p) return render(v, `<span style="color:#f96">Need ${it.p} caps</span>`);
    S().cash -= it.p; const m = it.go(); try { Save.save(S()); } catch (er) {} window.__RADIO?.sfx?.('spray'); render(v, m); }, true);
  return { grp, lights, BAYS, inBay, paint, COLS,
    update(dt) { const v = cur(); if (!v) { if (open) close(); if (hintT > 0 && player?.pops) player.pops = player.pops.filter(q => !/Vlad's Auto \(paint/.test(q.t)); hintT = 0; return; } if (!open && hintT <= 0) { player?.pop?.("T — Vlad's Auto (paint · tune · armour · repair)", 2.5); hintT = 6; } hintT -= dt; } };
}
