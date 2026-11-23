// m21 GREYSTONE 8th St E strip (ref 8th-street-east_52.11470_-106.62684_180_200904): the lot south of 8th between Sommerfeld and
// Grosvenor. Ref shows: asphalt lot with nose-in stalls in front of a convenience store, a tire & auto shop on the right with a tall
// red/white pylon + yellow service van, a lot lamp, and a plaza pylon by Grosvenor. Both businesses still operate -> parody names
// (0.63 - the user's 7-Eleven parody brand - and A-OK TIRE). Additive only: dresses the existing OSM footprints 552416221 (north face y -117.7) and 552416220 (east face x 2234.5).
import * as THREE from 'three';
import { Kit, mat, basic, signTex, ctex } from './kit3.js';
import { logo063, stripe063, bucketPylon } from './brand063.js';
export const GREY_CARS = [   // nose-in at the store front (a = -90 faces south) + the shop's service van
  ...[[2268.5, 'silver', 'civic'], [2271.4, 'black', 'sunfire'], [2277.2, 'navy', 'caravan'], [2280.1, 'white', 'civic'], [2286.0, 'champagne', 'sunfire'], [2291.8, 'maroon', 'f150']]
    .map(([x, c, m]) => ({ m, x, y: -114.6, a: -90, c })),
];   // m25: the shop's yellow van is now a modelled step van (buildGreystone below), not a parked caravan
export function buildGreystone({ scene, ground, col, T }) {
  const K = new Kit({ col, ground, name: 'greystone' }), gz = (x, y) => ground.at(x, y), grp = new THREE.Group(); grp.name = 'greystone';
  // lot: terrain-following asphalt (3 rects so it never runs under the mall's north arm), 0.1 m over the ground
  const lm = mat({ map: T.asphalt, tint: 0x9a9a98 }); lm.polygonOffset = true; lm.polygonOffsetFactor = -2; lm.polygonOffsetUnits = -2;
  for (const [x0, x1, y0, y1] of [[2235.0, 2248.6, -111.8, -91.0], [2248.6, 2263.0, -111.0, -91.0], [2263.0, 2318.0, -117.4, -91.0]]) {
    const nx = Math.max(1, Math.round((x1 - x0) / 2)), ny = Math.max(1, Math.round((y1 - y0) / 2)), g = new THREE.PlaneGeometry(x1 - x0, y1 - y0, nx, ny), P = g.attributes.position, U = g.attributes.uv;
    for (let i = 0; i < P.count; i++) { const wx = (x0 + x1) / 2 + P.getX(i), wy = (y0 + y1) / 2 + P.getY(i); P.setXYZ(i, wx, gz(wx, wy) + 0.1, -wy); U.setXY(i, wx / 4, wy / 4); }
    g.computeVertexNormals(); const m = new THREE.Mesh(g, lm); m.name = 'greyLot'; grp.add(m); }
  // stall paint: white lines 5.2 m long, 2.9 m apart, in front of the store
  const paint = basic(0xd8d8d0);
  for (let x = 2267.0; x <= 2296.1; x += 2.9) K.box(x, -114.6, gz(x, -114.6) + 0.12, 0.12, 5.2, 0.01, paint);
  K.box(2281.5, -112.0, gz(2281.5, -112.0) + 0.12, 29.2, 0.12, 0.01, paint);
  // concrete wheel stops
  const conc = mat({ map: T.concrete, tint: 0xb8b4ac });
  for (let x = 2268.45; x < 2296; x += 2.9) K.box(x, -116.7, gz(x, -116.7) + 0.1, 1.8, 0.25, 0.14, conc);
  // 0.63: storefront glass, brick pilasters, striped fascia sign (north face y -117.7, x 2266..2296)
  const fy = -117.75, fz = gz(2281, fy - 0.5);
  const brick = mat({ map: T.brick || T.concrete, tint: 0x9a5a44 });
  K.box(2281, fy + 0.2, fz, 30, 0.4, 0.7, brick);                          // knee wall
  for (const x of [2266.3, 2281, 2295.7]) K.box(x, fy + 0.25, fz, 0.9, 0.5, 4.7, brick);   // m25: strip back down to 4.8 m (ref: low store)
  K.plane(2273.6, fy + 0.46, fz + 2.0, 13.8, 2.6, basic(0x23292c), Math.PI); K.plane(2288.4, fy + 0.46, fz + 2.0, 13.8, 2.6, basic(0x23292c), Math.PI);   // glass (m22: 2.6 m tall)
  const s063 = stripe063(2048, 128, 'COFFEE · PIZZA · BIG GULCH · ATM');   // m23: 0.63 (user's 7-Eleven parody brand) stripe band (replaced the old placeholder text sign)
  K.box(2281, fy + 0.45, fz + 2.9, 30.6, 0.9, 1.95, mat(0x5a4636));   // dark-brown fascia band (ref), m25: 2.9..4.85 m
  K.box(2281, fy + 0.95, fz + 2.8, 30.6, 0.12, 0.12, mat(0x2a2420));   // drip edge
  K.plane(2281, fy + 0.92, fz + 3.9, 28, 1.45, new THREE.MeshBasicMaterial({ map: s063, fog: true }), Math.PI);
  const lgM = new THREE.MeshBasicMaterial({ map: logo063(), fog: true });
  K.plane(2290.5, fy + 0.98, fz + 3.9, 1.9, 1.9, lgM, Math.PI);   // logo badge proud of the band (viewer's left end, as on the Broadway 0.63)
  { const dm = basic(0x141618); K.plane(2276.5, fy + 0.5, fz + 1.75, 2.0, 2.3, dm, Math.PI);   // double glass door with the 0.63 decals
    for (const x of [2276.0, 2277.0]) K.plane(x, fy + 0.53, fz + 1.75, 0.5, 0.5, lgM, Math.PI); }
  { const bx = 2277.5, by = -96.5; grp.add(bucketPylon(new THREE.Vector3(bx, gz(bx, by), -by), { h: 7.5 }).grp); }   // spinning 0.63 bucket pylon at the lot front (ref: pylon ~35 deg left of the 180 view)
  // A-OK TIRE & AUTO SERVICE: fascia on the east face (x 2234.5, y -154..-113) + 3 service bay doors
  const ex = 2234.55, ez = gz(ex + 0.5, -133);
  const sOk = signTex(1024, 64, '#f2f2f0', [{ t: 'A-OK  TIRE & AUTO SERVICE', size: 44, color: '#1c3a8a' }], { border: '#c82020', bw: 5, grime: 50 });
  K.box(ex + 0.3, -126, ez + 3.0, 0.6, 26, 1.0, mat(0x8a8e92));
  K.plane(ex + 0.62, -126, ez + 3.5, 24, 0.9, new THREE.MeshBasicMaterial({ map: sOk, fog: true }), Math.PI / 2);
  const door = mat({ map: T.steel || T.concrete, tint: 0xc8ccd0 }), red = mat(0xb81c1c);
  { const ny = -111.45, nz = gz(2256, ny + 0.6);   // m22: the shop FRONT (ref): tall white fascia with the red/blue sign, 2 bay doors + office glass
    K.box(2255.85, ny + 0.45, nz + 3.5, 14.4, 0.9, 2.4, mat(0xe4e2dc));
    const sF = signTex(1024, 128, '#f4f4f0', [{ t: 'A-OK', size: 70, color: '#c82020', x: 150 }, { t: 'TIRE & AUTO SERVICE', size: 56, color: '#1c3a8a', x: 620 }], { border: '#c82020', bw: 6, grime: 60 });
    K.plane(2255.85, ny + 0.92, nz + 4.7, 13.6, 1.7, new THREE.MeshBasicMaterial({ map: sF, fog: true }), Math.PI);
    K.box(2255.85, ny + 0.95, nz + 3.4, 14.4, 0.12, 0.12, red);
    for (const x of [2252.0, 2257.2]) K.plane(x, ny + 0.06, nz + 1.9, 4.0, 3.8, door, Math.PI);
    K.plane(2261.2, ny + 0.06, nz + 1.5, 2.4, 2.2, basic(0x23292c), Math.PI); }
  // m25 A-OK front polish (2009 ref): arched barrel-roof gable standing above the strip, ribbed, red base stripe, tire display + picnic table
  { const ny = -111.45, nz = gz(2256, ny + 0.6), cx = 2255.85, W = 14.4, z0 = nz + 4.85, rise = 2.3;
    const sh = new THREE.Shape(); sh.moveTo(-W / 2, 0); for (let i = 0; i <= 20; i++) { const t = i / 20, x = -W / 2 + W * t; sh.lineTo(x, rise * Math.sin(Math.PI * t)); } sh.lineTo(-W / 2, 0);
    const ag = new THREE.ShapeGeometry(sh); ag.rotateY(Math.PI); ag.translate(cx, z0, -(ny + 0.88)); K.geo(ag, mat(0xd8d6d0));
    const bg = new THREE.ShapeGeometry(sh); bg.translate(cx, z0, -(ny + 0.80)); K.geo(bg, mat(0xb8b6b0));   // back face
    for (let i = 1; i < 8; i++) { const t = i / 8, x = cx - W / 2 + W * t, hh = rise * Math.sin(Math.PI * t); K.box(x, ny + 0.92, z0, 0.14, 0.08, hh, mat(0xa8a8a4)); }   // ribs
    for (let i = 0; i < 20; i++) { const t0 = i / 20, t1 = (i + 1) / 20, x0 = cx - W / 2 + W * t0, x1 = cx - W / 2 + W * t1, h0 = rise * Math.sin(Math.PI * t0), h1 = rise * Math.sin(Math.PI * t1);   // red trim along the arch
      K.beam([x0, ny + 0.95, z0 + h0], [x1, ny + 0.95, z0 + h1], 0.16, red); }
    K.box(cx, ny + 0.5, z0 - 0.05, W + 0.2, 0.5, 0.12, red);   // eave line under the arch
    K.box(cx, ny + 0.55, nz, W, 0.2, 0.5, red);   // red base stripe
    const tire = mat(0x1a1a1c), rim = mat(0x9a9ea2);   // tire display rack by the office door + stacked tires
    for (let k = 0; k < 4; k++) for (let j = 0; j < 3; j++) { K.cyl(2259.2 + k * 0.7, ny + 1.0, nz + 0.12 + j * 0.25, 0.34, 0.22, tire, { seg: 12 }); }
    K.box(2260.2, ny + 1.0, nz, 3.0, 0.6, 0.1, mat(0x5a5a5c));
    for (let k = 0; k < 3; k++) K.cyl(2263.6, ny + 1.6, nz + k * 0.24, 0.36, 0.23, tire, { seg: 12 });
    const wood = mat(0x8a6a48);   // picnic table on the grass strip (ref: beside the van)
    { const tx = 2266.8, ty = -100.6, tz = gz(tx, ty); K.box(tx, ty, tz + 0.72, 1.8, 0.8, 0.06, wood); for (const dy of [-0.65, 0.65]) K.box(tx, ty + dy, tz + 0.42, 1.8, 0.28, 0.05, wood);
      for (const dx of [-0.7, 0.7]) K.box(tx + dx, ty, tz, 0.08, 1.5, 0.42, wood); for (const dx of [-0.7, 0.7]) K.box(tx + dx, ty, tz, 0.08, 0.1, 0.72, wood); } }
  // m25: the shop's yellow step van (ref: boxy Grumman-style walk-in van with the A-OK logo), replaces the caravan stand-in
  { const vx = 2262.8, vy = -97.0, vz = gz(vx, vy), yel = mat(0xe8c41a), blk = mat(0x161618), gl = basic(0x2a3238), L = 6.2, Wv = 2.3;
    K.box(vx - 0.6, vy, vz + 0.55, 4.9, Wv, 2.45, yel, { c: true });          // walk-in box body
    K.box(vx + 2.35, vy, vz + 0.55, 1.4, Wv - 0.04, 1.75, yel);                // cab
    K.box(vx + 3.2, vy, vz + 0.55, 0.45, Wv - 0.3, 0.75, yel);                 // short nose
    K.plane(vx + 3.06, vy, vz + 1.85, 0.02 + Wv - 0.3, 0.75, gl, Math.PI / 2); // windshield
    for (const sd of [-1, 1]) K.plane(vx + 2.4, vy + sd * (Wv / 2 + 0.01), vz + 1.75, 0.9, 0.6, gl, sd > 0 ? 0 : Math.PI);   // cab side windows
    K.box(vx + 3.45, vy, vz + 0.45, 0.12, Wv - 0.1, 0.28, mat(0xb8bcc0));      // bumper
    for (const [dx, sd] of [[-2.0, -1], [-2.0, 1], [2.3, -1], [2.3, 1]]) K.cyl(vx + dx, vy + sd * (Wv / 2 - 0.12), vz + 0.27, 0.42, 0.3, blk, { rx: Math.PI / 2, seg: 12 });
    const vs = signTex(512, 160, '#e8c41a', [{ t: 'A-OK', size: 66, color: '#c82020', y: 62 }, { t: 'TIRE & AUTO SERVICE', size: 34, color: '#1c3a8a', y: 122 }], { grime: 40 });
    const vm = new THREE.MeshBasicMaterial({ map: vs, fog: true });
    K.plane(vx - 0.6, vy - Wv / 2 - 0.02, vz + 2.0, 3.6, 1.1, vm, 0); K.plane(vx - 0.6, vy + Wv / 2 + 0.02, vz + 2.0, 3.6, 1.1, vm, Math.PI); }
  for (const y of [-120.5, -131.0, -141.5]) K.plane(ex + 0.05, y, ez + 1.8, 4.2, 3.6, door, Math.PI / 2);
  // pylons: A-OK (red/white, BATTERIES strip) by the lot entrance; plaza pylon by Grosvenor
  const dark = mat(0x2a2a2c), steel = mat(0x8a8e90);
  { const x = 2257.0, y = -106.5, z = gz(x, y);   // ref: ~20 deg right of the 180 heading, ~25 m out, beside the lot lamp
    K.box(x, y, z, 0.5, 0.5, 9.0, steel, { c: true });
    K.box(x, y - 0.1, z + 1.0, 0.7, 0.36, 3.6, red);
    const sb = signTex(64, 256, '#b81c1c', [{ t: 'B', y: 26, size: 32 }, { t: 'A', y: 62, size: 32 }, { t: 'T', y: 98, size: 32 }, { t: 'T', y: 134, size: 32 }, { t: 'E', y: 170, size: 32 }, { t: 'R', y: 206, size: 32 }, { t: 'Y', y: 242, size: 32 }], { grime: 20 });
    K.plane(x, y + 0.09, z + 2.8, 0.6, 3.4, new THREE.MeshBasicMaterial({ map: sb, fog: true }), Math.PI);
    K.box(x, y, z + 5.2, 2.2, 0.4, 3.6, mat(0xe8e6e0));
    const sp = signTex(128, 256, '#f2f0ea', [{ t: 'A-OK', y: 46, size: 40, color: '#1c3a8a' }, { t: 'TIRE', y: 100, size: 30, color: '#1c3a8a' }, { t: '& AUTO', y: 140, size: 24, color: '#1c3a8a' }, { t: 'SERVICE', y: 180, size: 22, color: '#c82020' }, { t: 'OPEN 8-6', y: 226, size: 18, color: '#2a2a2a' }], { border: '#c82020', bw: 5, grime: 30 });
    for (const a of [0, Math.PI]) K.plane(x, y + (a ? 0.21 : -0.21), z + 7.0, 2.1, 3.4, new THREE.MeshBasicMaterial({ map: sp, fog: true }), a); }
  { const x = 2312.0, y = -97.0, z = gz(x, y);
    for (const dx of [-1.3, 1.3]) K.box(x + dx, y, z, 0.3, 0.3, 6.4, dark, { c: true });
    K.box(x, y, z + 6.0, 3.4, 0.4, 1.4, mat(0x4a3424));
    const sq = signTex(256, 96, '#4a3424', [{ t: '8th ST PLAZA', y: 32, size: 30, color: '#e8d8b0' }, { t: 'SHOPS · SERVICES', y: 70, size: 22, color: '#e8d8b0' }], { grime: 30 });
    for (const a of [0, Math.PI]) K.plane(x, y + (a ? 0.21 : -0.21), z + 6.7, 3.2, 1.2, new THREE.MeshBasicMaterial({ map: sq, fog: true }), a); }
  // lot lamp (ref: tall dark pole right of the A-OK pylon)
  { const x = 2263.5, y = -104.0, z = gz(x, y); K.cyl(x, y, z, 0.11, 8.6, dark, { c: true, r2: 0.08, seg: 8 }); K.box(x + 0.9, y, z + 8.5, 1.8, 0.14, 0.12, dark); K.box(x + 1.7, y, z + 8.35, 0.6, 0.32, 0.18, mat(0x3a3a3a)); }
  K.build(grp); scene.add(grp);
  return grp;
}
