// VLAD NORTON'S (was the 'Tom Hortons' parody; renamed by the user 09:44): every location in the mapped area is still open through the apocalypse (running joke).
// The parody wordmark is our own texture (tools/make_tomhortons.py): Yellowtail script (OFL) with the 'o' in Tom drawn as a
// flat crosshair. Each store has lit windows, a staffer behind the drive-thru window who never leaves (deadpan babble),
// survivors hanging around plus a drive-thru line with a car in the lane, and a menu you can buy from with cash:
// coffee is a small heal plus a push-speed boost, donuts and Vladbits heal. Zombies won't aggro on or path into the ~15 m
// sanctuary radius.
// Real locations come from OSM (the 'Tim Hortons' polygon at 1101 Broadway Ave, inside the current slice). The rest are
// listed in DESIGN.md for later map rings.
import * as THREE from 'three';
import { V } from './world.js';
import { buildFlagpoles } from './flags.js';

export const TOM_SITES = [
  // user (07:28): no Vlad Norton's ON Broadway (the real Broadway Tim's opened ~2013). The 2007 store (then the Tom Hortons parody) sits on the 8th St E strip
  // instead, on the commercial lot south of 8th (OSM way 1458600386), drive-thru facing 8th.
  { id: 'th-8th-st', addr: '8th St E', x: 470.8, y: -84.0, w: 10.6, d: 11.6, replaces: 1458600386 },
];
// 1101 Broadway is a real OSM Tim Hortons (way 561367068) sharing a building with a gas-bar shop (way 927256328) beside the
// station canopy (way 561367066) at Broadway Ave & 11th St E. Those two footprints were being drawn as gable houses, which made
// the store look dropped on a residential lot; they are rebuilt here as the parody 'SHALE' gas bar on a paved forecourt.
// user 09:44: the SHALE parody is now VLAD'S GAS BAR, with a real diner inside (vlad.js: pocket interior, Vlad Norton at the counter).
export const GAS_SITES = [{ shop: [244.0, 262.5, -114.5, -99.6], canopy: [253.0, 265.8, -84.8, -67.6], lot: [236, 270, -116, -60] }];
export const TOM_REPLACES = new Set([...TOM_SITES.map(s => s.replaces), 561367068, 927256328, 561367066]);   // 561367068: the old Broadway Tim's footprint, now just the gas bar's shop
export const TOM_RADIUS = 15;
export function tomAt(x, y, r = TOM_RADIUS) { for (const s of TOM_SITES) { const d = Math.hypot(x - s.x, y - s.y); if (d < r) return { s, d }; } return null; }
export const TOM_MENU = [
  { key: 'Digit1', item: 'Double-double', price: 2, heal: 12, coffee: true },
  { key: 'Digit2', item: 'Donut', price: 3, heal: 25 },
  { key: 'Digit3', item: 'Vladbits (10)', price: 5, heal: 40 },
];
export const TOM_VOICES = { tom: { name: "Vlad Norton's (counter)", pitch: 230, speed: 26, wave: 'triangle', vary: 0.06, formant: 1200, gain: 0.12 } };
const LINES = ["Double-double?", "We're open.", "Welcome to Vlad Norton's. Double-double?", "Roll up the rim's still on. Please play again.",
  "The dead don't come in here. Nobody knows why. Double-double?", "Vladbits are fresh. Fresh enough.", "Sorry, out of the steeped tea. Double-double?",
  "Have a good one.", "Twenty-four hours. That's the policy, eh."];
export const tomLine = () => LINES[Math.floor(Math.random() * LINES.length)];

const tex = (url) => { const t = new THREE.TextureLoader().load(url); t.colorSpace = THREE.SRGBColorSpace; t.magFilter = THREE.LinearFilter; return t; };
export function buildTomHortons({ scene, ground, col, life, makePerson }) {
  const grp = new THREE.Group(); grp.name = 'tomhortons'; const sign = tex('tex/tomhortons_sign.png'), cup = tex('tex/tomhortons_cup.png');
  const M = (c) => new THREE.MeshBasicMaterial({ color: c });
  for (const s of TOM_SITES) {
    const { x, y, w, d } = s, z = Math.max(...[[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => ground.at(x + a * w / 2, y + b * d / 2))) + 0.12;
    const box = (sx, sy, sz, m, px, py, pz) => { const b = new THREE.Mesh(new THREE.BoxGeometry(sx, sz, sy), m); b.position.copy(V(px, py, pz)); grp.add(b); return b; };
    const brick = M(0x7a4a32), tan = M(0xc8b08a), dark = M(0x2a1e18), red = M(0xb8102c), warm = M(0xffe2a0);
    // slab + walls: brown brick base, tan EIFS above, deep red fascia band carrying the wordmark (2000s prototype)
    box(w + 1.2, d + 1.2, 0.2, M(0x9a9690), x, y, z - 0.08);
    const H = 4.4, wx0 = x - w / 2, wx1 = x + w / 2, wy0 = y - d / 2, wy1 = y + d / 2;
    box(0.3, d, 0.9, brick, wx0, y, z + 0.45); box(0.3, d, 0.9, brick, wx1, y, z + 0.45); box(w, 0.3, 0.9, brick, x, wy0, z + 0.45); box(w, 0.3, 0.9, brick, x, wy1, z + 0.45);
    box(0.3, d, H - 2.7, tan, wx1, y, z + 2.7 + (H - 2.7) / 2); box(w, 0.3, H - 0.9, tan, x, wy0, z + 0.9 + (H - 0.9) / 2);   // east + south solid
    box(0.3, d, H - 2.7, tan, wx0, y, z + 2.7 + (H - 2.7) / 2); box(w, 0.3, H - 2.7, tan, x, wy1, z + 2.7 + (H - 2.7) / 2);
    box(0.3, d, 1.8, brick, wx1, y, z + 1.8);
    box(w + 0.6, d + 0.6, 0.25, dark, x, y, z + H + 0.1);                                                                  // roof slab
    box(w + 0.7, 0.12, 0.9, red, x, wy1 + 0.36, z + H - 0.4); box(0.12, d + 0.7, 0.9, red, wx0 - 0.36, y, z + H - 0.4);   // fascia (N, W)
    // wordmark on the fascia: west (Broadway) + north (drive-thru), and a pylon by the street
    const sg = (px, py, pz, ry, sw) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(sw, sw / 4), new THREE.MeshBasicMaterial({ map: sign, side: THREE.DoubleSide })); m.position.copy(V(px, py, pz)); m.rotation.y = ry; grp.add(m); };
    sg(wx0 - 0.44, y, z + H - 0.4, -Math.PI / 2, 3.4); sg(x, wy1 + 0.44, z + H - 0.4, 0, 3.4);
    const px = wx0 - 9, py = wy1 + 6, pz = ground.at(px, py); box(0.3, 0.3, 6.4, M(0x4a4a4a), px, py, pz + 3.2); sg(px, py, pz + 7.0, -Math.PI / 2, 3.2); col?.addCircle(px, py, 0.25);
    // lit windows (west storefront + north drive-thru) with the warm interior behind: counter, menu board, coffee urns
    const glass = new THREE.MeshBasicMaterial({ color: 0xfff0c8, transparent: true, opacity: 0.35, depthWrite: false });
    for (const [gx, gy, ry, gw] of [[wx0 - 0.02, y + 1.2, -Math.PI / 2, d - 3.6], [x - 1.0, wy1 + 0.02, 0, w - 2.8]]) { const g = new THREE.Mesh(new THREE.PlaneGeometry(gw, 1.8), glass); g.position.copy(V(gx, gy, z + 1.8)); g.rotation.y = ry; g.renderOrder = 3; grp.add(g); }
    box(0.1, 1.0, 2.3, dark, wx0 - 0.05, y - d / 2 + 1.6, z + 1.15);                                                       // front door
    box(w - 0.6, d - 0.6, 0.02, M(0xd8ccb0), x, y, z + 0.92);                                                              // floor (tile)
    box(w - 0.6, d - 0.6, 0.05, warm, x, y, z + 2.68);                                                                     // lit ceiling
    box(w - 0.6, 0.05, 1.7, M(0xf0e4c4), x, wy0 + 0.35, z + 1.8); box(0.05, d - 0.6, 1.7, M(0xf0e4c4), wx1 - 0.35, y, z + 1.8);   // back walls
    box(1.0, d - 3.0, 1.05, M(0x5a2a1a), x + 1.6, y - 0.5, z + 1.45); box(1.1, d - 2.9, 0.06, M(0xc8b090), x + 1.6, y - 0.5, z + 1.98);   // counter
    { const mb = new THREE.Mesh(new THREE.PlaneGeometry(4.0, 1.0), new THREE.MeshBasicMaterial({ map: sign })); mb.position.copy(V(wx1 - 0.4, y - 0.5, z + 2.25)); mb.rotation.y = -Math.PI / 2; grp.add(mb); }   // menu board
    for (let k = 0; k < 3; k++) box(0.3, 0.3, 0.6, M(0x8a8a8a), wx1 - 0.6, y + 2 - k * 0.5, z + 2.3);
    for (let k = 0; k < 3; k++) for (let j = 0; j < 2; j++) box(0.7, 0.7, 0.05, M(0x6a4a30), x - 2.6 + j * 1.6, y + 2.6 - k * 2.2, z + 1.65);   // tables
    // drive-thru window (north wall, staffer right behind it) + lane with a car in it
    box(1.2, 0.1, 1.0, M(0xfff4d0), x + 2.6, wy1 + 0.05, z + 1.8);
    const car = (cx, cy, c, yaw) => { const g = new THREE.Group(); const b = new THREE.Mesh(new THREE.BoxGeometry(4.6, 0.75, 1.8), M(c)); b.position.y = 0.55; const t = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.6, 1.6), M(0x1e2228)); t.position.set(-0.2, 1.2, 0); g.add(b, t);
      for (const [a, e] of [[1.4, 0.85], [-1.4, 0.85], [1.4, -0.85], [-1.4, -0.85]]) { const wh = new THREE.Mesh(new THREE.CylinderGeometry(0.33, 0.33, 0.2, 8).rotateX(Math.PI / 2), M(0x141414)); wh.position.set(a, 0.33, e); g.add(wh); }
      g.position.copy(V(cx, cy, ground.at(cx, cy))); g.rotation.y = yaw; grp.add(g); col?.addBox(cx, cy, 4.6, 1.8, yaw, { zTop: ground.at(cx, cy) + 1.5, kind: 'car' }); };
    car(x + 2.4, wy1 + 2.6, 0x6a1e1e, Math.PI); car(x + 8.4, wy1 + 2.8, 0x2a3a5a, Math.PI);
    col?.addBox(x, y, w, d, 0, { zTop: z + H, kind: 'building' });
    // a stack of cups on the window ledge (cup texture) so the brand reads up close
    for (let k = 0; k < 3; k++) { const c = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.042, 0.16, 8, 1, true), new THREE.MeshBasicMaterial({ map: cup, side: THREE.DoubleSide })); c.position.copy(V(x + 2.3 + k * 0.18, wy1 + 0.16, z + 2.38)); grp.add(c); }
    // people: the staffer (never leaves), loiterers with coffees, a walker in the drive-thru line
    if (life && makePerson) {
      const staff = life.addNpc(makePerson({ coat: 0x5a1a14, hatc: 0x3a1a12, backpack: false }), x + 2.6, wy1 - 0.7, { role: 'vendor', vendor: { tom: true, item: 'Double-double', price: 1, heal: 12, menu: TOM_MENU, who: 'tom', lines: [] }, yaw: Math.PI / 2 });
      staff.userData.tomStaff = true;
      for (const [ox, oy] of [[-2.5, -3], [-3.4, 1.5], [-2.2, 4.2]]) life.addNpc(makePerson(), wx0 + ox, y + oy, { role: 'civ', idle: true, yaw: Math.random() * 6 });
      life.addNpc(makePerson(), x + 5.4, wy1 + 2.2, { role: 'civ', idle: true, yaw: Math.PI });
      life.addNpc(makePerson(), x - 3, wy1 + 4, { role: 'civ', wander: true, home: [x - 3, wy1 + 4], range: 6 });
    }
  }
  // SHALE gas bar (parody) next door, and the paved forecourt under both
  const signTex = (txt, bg, fg) => { const c = document.createElement('canvas'); c.width = 256; c.height = 64; const g = c.getContext('2d'); g.fillStyle = bg; g.fillRect(0, 0, 256, 64); g.fillStyle = fg; g.font = 'bold 44px Questrial'; g.textAlign = 'center'; g.fillText(txt, 128, 48); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; };
  for (const G of GAS_SITES) {
    const M2 = (c) => new THREE.MeshBasicMaterial({ color: c }), bx = (sx, sy, sz, m, px, py, pz) => { const b = new THREE.Mesh(new THREE.BoxGeometry(sx, sz, sy), m); b.position.copy(V(px, py, pz)); grp.add(b); return b; };
    const [lx0, lx1, ly0, ly1] = G.lot, asph = M2(0x3a3a3c);
    for (let px = lx0; px < lx1; px += 4) for (let py = ly0; py < ly1; py += 4) { const t = new THREE.Mesh(new THREE.PlaneGeometry(4.05, 4.05).rotateX(-Math.PI / 2), asph); t.position.copy(V(px + 2, py + 2, Math.max(ground.at(px, py), ground.at(px + 4, py), ground.at(px, py + 4), ground.at(px + 4, py + 4)) + 0.05)); grp.add(t); }
    const [sx0, sx1, sy0, sy1] = G.shop, sz = ground.at((sx0 + sx1) / 2, (sy0 + sy1) / 2) + 0.1, sw = sx1 - sx0, sd = sy1 - sy0;
    bx(sw, sd, 3.8, M2(0xb8b4ac), (sx0 + sx1) / 2, (sy0 + sy1) / 2, sz + 1.9); bx(sw + 0.3, sd + 0.3, 0.2, M2(0x5a5a5a), (sx0 + sx1) / 2, (sy0 + sy1) / 2, sz + 3.9);
    bx(sw - 1.5, 0.05, 2.0, M2(0xfff0c0), (sx0 + sx1) / 2, sy1 + 0.03, sz + 1.2);   // lit shop glass (north)
    const fas = new THREE.Mesh(new THREE.PlaneGeometry(sw, 0.7), new THREE.MeshBasicMaterial({ map: signTex("VLAD'S GAS BAR · DINER", '#f2ead8', '#b8102c') })); fas.position.copy(V((sx0 + sx1) / 2, sy1 + 0.17, sz + 3.3)); grp.add(fas);
    const [cx0, cx1, cy0, cy1] = G.canopy, cz = ground.at((cx0 + cx1) / 2, (cy0 + cy1) / 2) + 0.1;
    // m24 item 9: 2009-style dispensers (LCD price/litre windows, grade buttons, holstered nozzles on hoses) + price boards
    const cvT = (w, h, draw) => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; };
    const lcdT = cvT(256, 320, (g, w, h) => { g.fillStyle = '#d8d0c0'; g.fillRect(0, 0, w, h); g.fillStyle = '#202224'; g.fillRect(16, 14, w - 32, 170); g.fillStyle = '#9ec88a';
      g.font = 'bold 22px Questrial, sans-serif'; g.textAlign = 'left'; g.fillText('$ SALE', 28, 44); g.fillText('LITRES', 28, 104); g.fillText('¢/L', 28, 164); g.textAlign = 'right'; g.font = 'bold 40px monospace'; g.fillText('0.00', w - 28, 50); g.fillText('0.000', w - 28, 110); g.fillText('92.9', w - 28, 170);
      for (const [i, c, n] of [[0, '#2a7a3a', '87'], [1, '#c8a020', '89'], [2, '#b81818', '91']]) { g.fillStyle = c; g.fillRect(24 + i * 74, 204, 64, 44); g.fillStyle = '#fff'; g.font = 'bold 26px Questrial, sans-serif'; g.textAlign = 'center'; g.fillText(n, 56 + i * 74, 236); }
      g.fillStyle = '#1a1a1a'; g.font = 'bold 18px Questrial, sans-serif'; g.fillText('PUSH GRADE · LIFT NOZZLE', w / 2, 284); g.fillStyle = '#888'; g.fillRect(16, 296, w - 32, 4); });
    const lcdM = new THREE.MeshBasicMaterial({ map: lcdT }), hoseM = M2(0x1a1a1c), nozM = M2(0x2a2a2c), holM = M2(0x9a9a96);
    const pumpDress = (px, py, cz) => { for (const sx of [-1, 1]) { const fp = new THREE.Mesh(new THREE.PlaneGeometry(0.82, 1.02), lcdM); fp.position.copy(V(px + sx * 0.306, py, cz + 1.12)); fp.rotation.y = sx > 0 ? Math.PI / 2 : -Math.PI / 2; grp.add(fp);
        for (const dy of [-0.3, 0.3]) { bx(0.1, 0.12, 0.2, holM, px + sx * 0.36, py + dy, cz + 0.62); bx(0.05, 0.05, 0.22, nozM, px + sx * 0.42, py + dy, cz + 0.68); bx(0.05, 0.16, 0.04, nozM, px + sx * 0.42, py + dy + 0.08, cz + 0.8);
          const a = V(px + sx * 0.3, py + dy * 0.6, cz + 1.75), b = V(px + sx * 0.75, py + dy * 1.1, cz + 0.6), c = V(px + sx * 0.44, py + dy, cz + 0.58); const mid = a.clone().lerp(b, 0.5).add(new THREE.Vector3(0, -0.15, 0));
          const tube = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([a, mid, b, c]), 16, 0.018, 5), hoseM); grp.add(tube); } } };
    const priceT = cvT(512, 256, (g, w, h) => { g.fillStyle = '#f4f0e4'; g.fillRect(0, 0, w, h); g.fillStyle = '#b8102c'; g.fillRect(0, 0, w, 54); g.fillStyle = '#fff'; g.font = 'bold 36px Questrial, sans-serif'; g.textAlign = 'center'; g.fillText("VLAD'S GAS", w / 2, 40);
      for (const [i, n, p] of [[0, 'REGULAR', '92.9'], [1, 'MID-GRADE', '96.9'], [2, 'DIESEL', '99.9']]) { const y = 100 + i * 56; g.fillStyle = '#1a1a1a'; g.textAlign = 'left'; g.font = 'bold 30px Questrial, sans-serif'; g.fillText(n, 22, y); g.fillStyle = '#202224'; g.fillRect(300, y - 34, 190, 46); g.fillStyle = '#ff6a2a'; g.textAlign = 'right'; g.font = 'bold 40px monospace'; g.fillText(p, 480, y + 4); } });
    const priceM = new THREE.MeshBasicMaterial({ map: priceT, side: THREE.DoubleSide });
    for (const px of [cx0 + 4.2, cx1 - 4.2]) for (const end of [-1, 1]) { const py = (cy0 + cy1) / 2 + end * 3.05; bx(0.08, 0.08, 1.9, M2(0x6a6a66), px, py, cz + 0.95 + 0.1); const ps = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 0.45), priceM); ps.position.copy(V(px, py, cz + 2.2)); grp.add(ps); }
    bx(cx1 - cx0, cy1 - cy0, 0.6, M2(0xe8e4dc), (cx0 + cx1) / 2, (cy0 + cy1) / 2, cz + 5.0);
    { const cm = new THREE.MeshBasicMaterial({ map: signTex("VLAD'S", '#b8102c', '#f6f0e2') });   // fascia on all four sides, each facing out (no mirrored text)
      for (const [w, px, py, ry] of [[cx1 - cx0, (cx0 + cx1) / 2, cy0 - 0.02, 0], [cx1 - cx0, (cx0 + cx1) / 2, cy1 + 0.02, Math.PI], [cy1 - cy0, cx0 - 0.02, (cy0 + cy1) / 2, -Math.PI / 2], [cy1 - cy0, cx1 + 0.02, (cy0 + cy1) / 2, Math.PI / 2]]) { const f = new THREE.Mesh(new THREE.PlaneGeometry(w, 0.6), cm); f.position.copy(V(px, py, cz + 5.0)); f.rotation.y = ry; grp.add(f); } }
    for (const px of [cx0 + 2.5, cx1 - 2.5]) for (const py of [cy0 + 3, cy1 - 3]) { bx(0.35, 0.35, 4.7, M2(0xd8d4cc), px, py, cz + 2.35); col.addCircle(px, py, 0.3, { zTop: cz + 5.2, kind: 'pole' }); }
    for (const px of [cx0 + 4.2, cx1 - 4.2]) { bx(0.9, 6.5, 0.2, M2(0x9a968e), px, (cy0 + cy1) / 2, cz + 0.1); for (const e of [-0.45, 0.45]) window.__addGrind?.('rail_abs', [[px + e, (cy0 + cy1) / 2 - 3.2, cz + 0.2], [px + e, (cy0 + cy1) / 2 + 3.2, cz + 0.2]]); /* pump-island curbs grind */ for (const py of [(cy0 + cy1) / 2 - 1.6, (cy0 + cy1) / 2 + 1.6]) { bx(0.6, 0.9, 1.6, M2(0xd8d0c0), px, py, cz + 1.0); bx(0.62, 0.92, 0.35, M2(0xc81818), px, py, cz + 1.75); pumpDress(px, py, cz); col.addBox(px, py, 0.7, 1.0, 0, { zTop: cz + 1.9, kind: 'bench' }); } }
    col.addBox((sx0 + sx1) / 2, (sy0 + sy1) / 2, sw, sd, 0, { zTop: sz + 4, kind: 'building' });
    // 2009 ref bw13/14: three flagpoles on the Broadway/8th corner of the forecourt (Canada · Métis · Canada — Métis replaces the Sask flag, user rule)
    grp.add(buildFlagpoles(ground, [{ x: lx0 + 3.0, y: ly1 - 2.5, h: 10.5, flag: 'canada', yaw: 0.5 }, { x: lx0 + 5.4, y: ly1 - 2.5, h: 10.5, flag: 'metis', yaw: 0.55 }, { x: lx0 + 7.8, y: ly1 - 2.5, h: 10.5, flag: 'russia', yaw: 0.45 }], col));
    // diner frontage (north, facing the pumps): chrome band, big lit windows, glass door (the yellow marker sits here), small Cyrillic sign
    { bx(sw, 0.08, 0.18, M2(0xc8ccd0), (sx0 + sx1) / 2, sy1 + 0.06, sz + 2.75); bx(sw, 0.08, 0.4, M2(0xb8102c), (sx0 + sx1) / 2, sy1 + 0.05, sz + 0.2);
      const zak = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 0.42), new THREE.MeshBasicMaterial({ map: signTex('ЗАКУСОЧНАЯ', '#1a1a1a', '#ffd040') })); zak.position.copy(V(sx0 + 3.0, sy1 + 0.12, sz + 2.45)); grp.add(zak);
      bx(1.1, 0.06, 2.2, M2(0x2a3a40), sx0 + 5.0, sy1 + 0.04, sz + 1.1);
      // pylon sign by Broadway: VLAD'S GAS BAR + prices + DINER OPEN
      const px = lx0 + 2.5, py = ly0 + 8, pz = ground.at(px, py); bx(0.4, 0.4, 7.0, M2(0x5a5a5a), px, py, pz + 3.5); col.addCircle(px, py, 0.3, { zTop: pz + 9, kind: 'pole' });
      const pyl = new THREE.Mesh(new THREE.BoxGeometry(0.3, 1.2, 2.6), [new THREE.MeshBasicMaterial({ map: signTex("VLAD'S", '#b8102c', '#f6f0e2') }), new THREE.MeshBasicMaterial({ map: signTex("VLAD'S", '#b8102c', '#f6f0e2') }), ...Array(4).fill(M2(0x8a0c20))]); pyl.position.copy(V(px, py, pz + 7.6)); grp.add(pyl);
      const pr = new THREE.Mesh(new THREE.BoxGeometry(0.25, 1.0, 2.4), [new THREE.MeshBasicMaterial({ map: signTex('REG 104.9  DSL 99.9', '#141414', '#ffd040') }), new THREE.MeshBasicMaterial({ map: signTex('REG 104.9  DSL 99.9', '#141414', '#ffd040') }), ...Array(4).fill(M2(0x2a2a2a))]); pr.position.copy(V(px, py, pz + 6.4)); grp.add(pr);
      const dn = new THREE.Mesh(new THREE.BoxGeometry(0.25, 0.6, 2.4), [new THREE.MeshBasicMaterial({ map: signTex('DINER · OPEN', '#f2ead8', '#b8102c') }), new THREE.MeshBasicMaterial({ map: signTex('DINER · OPEN', '#f2ead8', '#b8102c') }), ...Array(4).fill(M2(0xd8d0c0))]); dn.position.copy(V(px, py, pz + 5.5)); grp.add(dn); }
  }
  grp.traverse(o => { o.frustumCulled = false; }); scene.add(grp); return grp;
}
