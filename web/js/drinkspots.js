// m24 DRINK SPOTS: Jones Soda + Vitaminwater vending machines and Jones drink coolers (queue item 3). Each one is a loot container
// (containers.js kinds 'vending' / 'cooler', drink tables from data/drinks.json); drinking a bottle leaves its cap = +1 cap.
// Solid and standable (boxes with colliders + tops), no invisible walls. Real brand names per the user's steer.
import * as THREE from 'three';
import { Kit, mat, ctex } from './kit3.js';
// liquid colours per verified 2009 flavour (display bottles only)
const JC = ['#c0287a', '#3a7ae0', '#f0a040', '#7ac83a', '#d8c070', '#5a2a14', '#e04a5a', '#d84a8a', '#4a2414', '#6a3a1a', '#e07020'];
const VC = ['#6a2a8a', '#e0306a', '#d8e040', '#f09020', '#f0c020', '#e8e050', '#d02030', '#c03060', '#7a2a6a', '#a8d070'];
const FONT = (s, b = 'bold') => `${b} ${s}px Questrial, Arial`;
function front(brand) {
  const jones = brand === 'jones';
  return ctex(256, 480, (g, w, h) => {
    g.fillStyle = jones ? '#121214' : '#f4f4f0'; g.fillRect(0, 0, w, h);
    g.fillStyle = jones ? '#f4f0e8' : '#141414'; g.textAlign = 'center'; g.textBaseline = 'middle';
    if (jones) { g.font = FONT(40); g.fillText('JONES', w / 2, 34); g.font = FONT(20); g.fillText('SODA CO.', w / 2, 66); }
    else { g.font = FONT(36, 'normal'); g.fillText('vitaminwater', w / 2, 44); }
    g.fillStyle = '#0c1418'; g.fillRect(14, 92, 176, 300);   // display glass
    const C = jones ? JC : VC;
    for (let r = 0; r < 4; r++) for (let c = 0; c < 5; c++) { const x = 24 + c * 34, y = 104 + r * 72, col = C[(r * 5 + c) % C.length];
      g.fillStyle = col; g.fillRect(x + 6, y + 18, 20, 46); g.fillRect(x + 11, y + 4, 10, 16);   // bottle body + neck
      g.fillStyle = jones ? '#f4f0e8' : '#ffffff'; g.fillRect(x + 7, y + 30, 18, 16);   // label
      g.fillStyle = '#c8a440'; g.fillRect(x + 10, y + 1, 12, 4); }   // crown cap
    g.fillStyle = 'rgba(255,255,255,0.08)'; g.fillRect(14, 92, 60, 300);
    g.fillStyle = jones ? '#2a2a2e' : '#d8d8d4'; g.fillRect(198, 92, 46, 300);   // selector column
    for (let i = 0; i < 8; i++) { g.fillStyle = jones ? '#e8e0d0' : '#2a2a2a'; g.fillRect(206, 104 + i * 26, 30, 16); }
    g.fillStyle = '#c8a440'; g.fillRect(212, 330, 18, 30);   // coin slot
    g.fillStyle = '#060606'; g.fillRect(20, 410, 216, 50);   // pickup bin
    g.fillStyle = jones ? '#f0a040' : '#f09020'; g.font = FONT(14); g.fillText(jones ? 'COLD · PURE CANE SUGAR' : 'formula 50 · mega-c · focus', w / 2, 400);
  }, false);
}
function coolerTex() {
  return ctex(256, 128, (g, w, h) => { g.fillStyle = '#e8601a'; g.fillRect(0, 0, w, h); g.fillStyle = '#121214'; g.fillRect(0, 34, w, 60);
    g.fillStyle = '#f4f0e8'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = FONT(38); g.fillText('JONES SODA', w / 2, 64); }, false);
}
// [kind, x, y, front heading (0 = faces south / -y, PI = faces north), brand, label]
export const DRINK_SPOTS = [
  ['vending', 264.5, 223.85, 0, 'jones', 'Jones Soda machine (0.63, 835 Broadway)'],
  ['cooler', 243.2, 223.8, 0, 'jones', 'Jones Soda cooler (0.63, 835 Broadway)'],
  ['vending', 2297.3, -117.2, Math.PI, 'vw', 'Vitaminwater machine (0.63 Greystone)'],
  ['cooler', 2265.0, -116.9, Math.PI, 'jones', 'Jones Soda cooler (0.63 Greystone)'],
];
// m24 item 4: Vitaminwater "formula 50" posters (the 2009 grape flavour tied to 50 Cent), drawn type + bottle only, no photo likeness
function posterTex() {
  return ctex(256, 384, (g, w, h) => { const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#5a1e78'); gr.addColorStop(1, '#2a0a3a'); g.fillStyle = gr; g.fillRect(0, 0, w, h);
    g.fillStyle = '#f4f0f8'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = FONT(30, 'normal'); g.fillText('vitaminwater', w / 2, 36);
    g.fillStyle = '#e8e0f0'; g.fillRect(98, 92, 60, 18); g.fillStyle = '#7a2aa0'; g.fillRect(90, 110, 76, 170); g.fillStyle = '#f4f4f4'; g.fillRect(94, 150, 68, 80);   // bottle: cap, grape body, label
    g.fillStyle = '#5a1e78'; g.font = FONT(16); g.fillText('formula', w / 2, 178); g.font = FONT(36); g.fillText('50', w / 2, 208);
    g.fillStyle = '#f4f0f8'; g.font = FONT(34); g.fillText('formula 50', w / 2, 316); g.font = FONT(18, 'normal'); g.fillText('grape · with 50 cent', w / 2, 350); }, false);
}
const POSTERS = [[246.0, 224.32, 0], [2266.3, -117.2, Math.PI]];   // [x, y, heading]: 835 Broadway 0.63 window; Greystone 0.63 west pilaster
export function buildDrinkSpots({ scene, ground, col }) {
  const K = new Kit({ col, ground, name: 'drinkspots' });
  const M = { jones: [mat(0x1a1a1c), new THREE.MeshBasicMaterial({ map: front('jones'), fog: true })], vw: [mat(0xe8e8e4), new THREE.MeshBasicMaterial({ map: front('vw'), fog: true })] };
  const cool = [mat(0xe0601c), new THREE.MeshBasicMaterial({ map: coolerTex(), fog: true }), mat(0xf0ece0)];
  const Q = (window.__LOOTQ ||= []);
  for (const [kind, x, y, a, brand, name] of DRINK_SPOTS) {
    const z = ground.at(x, y), fx = Math.sin(a), fy = -Math.cos(a);   // map-space front normal
    if (kind === 'vending') {
      K.box(x, y, z, 1.0, 0.8, 1.9, M[brand][0], { a, c: true, top: true });
      K.plane(x + fx * 0.41, y + fy * 0.41, z + 0.95, 0.96, 1.8, M[brand][1], a);
    } else {
      K.box(x, y, z, 0.9, 0.5, 0.5, cool[0], { a, c: true, top: true });
      K.box(x, y, z + 0.5, 0.94, 0.54, 0.08, cool[2], { a });   // white lid
      K.plane(x + fx * 0.26, y + fy * 0.26, z + 0.25, 0.86, 0.43, cool[1], a);
    }
    Q.push({ kind: kind === 'vending' && brand === 'vw' ? 'vending_vw' : kind, x: x + fx * 0.9, y: y + fy * 0.9, z, name });   // search from in front of it
  }
  { const pm = new THREE.MeshBasicMaterial({ map: posterTex(), fog: true }); for (const [x, y, a] of POSTERS) { const z = ground.at(x, y); K.plane(x, y, z + 1.75, 0.8, 1.2, pm, a); } }
  return K.build(scene);
}
