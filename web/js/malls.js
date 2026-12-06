// m29+ (user t425u: "Continue revising the game to be more like Dead Rising. Make the interior of the Confed Mall, Market Mall,
// Centre Mall, & Midtown Mall playable."). Walk-in mall interiors on the shared Interiors pocket system (doors: E + the unskippable
// doortrans animation). One reusable builder: wide terrazzo concourses under skylight clerestories, storefront rows (open shop
// fronts with bulkhead signs, themed fixtures, stocked junk weapons you can pick up / swing / throw, themed loot shelves + tills),
// a food court, fountain + planters + kiosks (every rim, planter edge and railing is a grind line — skateable), a security-office
// safe room with survivors ('!' quests on the shared Missions system), procedural muzak + PA announcements on the ambience bus, and
// a mall horde streamed through the census tiers (real zombies near you, instanced rigs/boxes further out, kills stay dead).
// Everything lives in the mall's pocket group, so nothing here is drawn (or simulated) while you are outside.
// Naming (standing rule): real names for businesses that have since closed (Zellers, Rainbow Cinemas), parody names for ones still
// operating, invented names for 2009 unit fills we could not verify (noted in r4notes/m29/NOTES.md).
import * as THREE from 'three';
import { V, boxPlatform } from './world.js';
import { makePerson } from './life.js';
import { canvasTex, noise } from './interiors.js';
import { psxMaterial } from './psx.js';
import { KINDS } from './containers.js';
import { VOICES } from './dialogue.js';
import { bus } from './mix.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { Kit, signTex } from './kit3.js';

// ---------- themed loot shelves (containers.js KINDS) ----------
Object.assign(KINDS, {
  m_sport: { name: 'Sporting goods rack', r: 1.0, h: 1.6, items: [['Hockey Stick', 3], ['Baseball Bat', 3], ['Golf Club', 1.2], ['Toque', 1.5], ['Hoodie', 0.8]], ammo: [], n: [1, 2] },
  m_hard: { name: 'Hardware shelf', r: 1.0, h: 1.6, items: [['Crowbar', 2], ['Machete', 1], ['Scrap', 4], ['Jerry Can', 0.8], ['Bandages', 0.6]], ammo: [], n: [1, 3] },
  m_kitchen: { name: 'Housewares shelf', r: 1.0, h: 1.6, items: [['Canned Beans', 3], ['Scrap', 2], ["Coffee (Vlad Norton's)", 1]], ammo: [], n: [0, 2] },
  m_drug: { name: 'Pharmacy shelf', r: 1.0, h: 1.6, items: [['Painkillers', 3], ['Bandages', 3], ['First Aid Kit', 1], ['Stim Shot', 0.5]], ammo: [], n: [1, 3] },
  m_cloth: { name: 'Clothing rack', r: 1.0, h: 1.5, items: [['Hoodie', 3], ['Toque', 3]], ammo: [], n: [1, 2] },
  m_grocery: { name: 'Grocery shelf', r: 1.0, h: 1.6, items: [['Canned Beans', 4], ['Pizza Slice (0.63)', 1]], ammo: [], n: [1, 3] },
});
// junk stocked per shop theme (weapons.js PROPS names); fixed stock lives in the mall group and never gets culled
const STOCK = {
  sport: ['Curling Broom', 'Snow Shovel', 'Folding Chair', 'Curling Broom'], hardware: ['Pipe Wrench', 'Snow Shovel', '2x4 Board', 'Pipe Wrench', 'Traffic Cone', 'Curling Broom'],
  kitchen: ['Frying Pan', 'Frying Pan', 'Folding Chair', 'Jones Soda Bottle', 'Frying Pan'], toys: ['Toy Robot', 'Toy Robot', 'Lamp Globe', 'Toy Robot'], music: ['Acoustic Guitar', 'Acoustic Guitar', 'Folding Chair'],
  cloth: ['Mannequin', 'Mannequin', 'Mannequin'], drug: ['Jones Soda Bottle', 'Jones Soda Bottle', 'Trash Can'], grocery: ['Shopping Cart', 'Shopping Cart', 'Jones Soda Bottle', 'Jones Soda Bottle', 'Shopping Cart'],
  dollar: ['Toy Robot', 'Frying Pan', 'Traffic Cone', 'Jones Soda Bottle', 'Lamp Globe'], games: ['Toy Robot', 'Folding Chair'], cinema: ['Trash Can', 'Folding Chair', 'Jones Soda Bottle'], none: [],
};
const LOOT = { sport: 'm_sport', hardware: 'm_hard', kitchen: 'm_kitchen', drug: 'm_drug', cloth: 'm_cloth', grocery: 'm_grocery', dollar: 'm_kitchen', toys: 'm_kitchen', music: 'cabinet', games: 'cabinet', cinema: 'cabinet' };
const THEME_COL = { sport: 0x2a4a8a, hardware: 0xc8401a, kitchen: 0x2a7a6a, toys: 0xe8a020, music: 0x6a2a8a, cloth: 0x8a2a4a, drug: 0xc81e2a, grocery: 0x2a7a2a, dollar: 0x1a8a3a, games: 0x1a1a1a, cinema: 0x6a1a1a, none: 0x6a6a6a };

// ---------- textures / materials ----------
const MC = new Map(); const M = (k, mk) => { let m = MC.get(k); if (!m) MC.set(k, m = mk()); return m; };
const tint = (c) => M('t' + c, () => psxMaterial({ tint: c }));
const basic = (c, o = {}) => M('b' + c + JSON.stringify(o), () => new THREE.MeshBasicMaterial({ color: c, ...o }));
const terrazzo = (base) => M('tz' + base, () => psxMaterial({ map: canvasTex(256, 256, (g, w, h) => { g.fillStyle = base; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 2600; i++) { const c = ['#f4f0e6', '#8a8478', '#c8b89a', '#5a564e', '#e8dcc0'][i % 5]; g.fillStyle = c; g.globalAlpha = 0.35 + Math.random() * 0.4; const s = 1 + Math.random() * 3; g.fillRect(Math.random() * w, Math.random() * h, s, s); }
  g.globalAlpha = 0.5; g.strokeStyle = '#a8a090'; g.lineWidth = 2; g.strokeRect(0, 0, w, h); g.globalAlpha = 1; }) }));
const tiles = () => M('ceil', () => new THREE.MeshBasicMaterial({ color: 0xc4c2ba, map: canvasTex(128, 128, (g, w, h) => { g.fillStyle = '#e8e6de'; g.fillRect(0, 0, w, h); noise(g, w, h, 600, 0.12); g.strokeStyle = '#b8b4aa'; g.lineWidth = 3; g.strokeRect(0, 0, w, h); g.beginPath(); g.moveTo(w / 2, 0); g.lineTo(w / 2, h); g.moveTo(0, h / 2); g.lineTo(w, h / 2); g.stroke(); }) }));
const vinyl = (c) => M('vy' + c, () => psxMaterial({ map: canvasTex(128, 128, (g, w, h) => { g.fillStyle = c; g.fillRect(0, 0, w, h); noise(g, w, h, 900, 0.1); g.strokeStyle = 'rgba(0,0,0,0.18)'; g.strokeRect(0, 0, w / 2, h / 2); g.strokeRect(w / 2, h / 2, w / 2, h / 2); }) }));
const carpet = (c) => M('cp' + c, () => psxMaterial({ map: canvasTex(128, 128, (g, w, h) => { g.fillStyle = c; g.fillRect(0, 0, w, h); noise(g, w, h, 3000, 0.16); g.fillStyle = 'rgba(255,220,120,0.25)'; for (let i = 0; i < 18; i++) { g.beginPath(); g.arc(Math.random() * w, Math.random() * h, 3 + Math.random() * 6, 0, 6.3); g.fill(); } }) }));
const wallM = (c) => M('w' + c, () => psxMaterial({ map: canvasTex(128, 128, (g, w, h) => { g.fillStyle = c; g.fillRect(0, 0, w, h); noise(g, w, h, 500, 0.08); g.fillStyle = 'rgba(0,0,0,0.12)'; g.fillRect(0, h - 10, w, 10); }) }));
const glass = () => M('glass', () => new THREE.MeshBasicMaterial({ color: 0x9ab8c8, transparent: true, opacity: 0.22, depthWrite: false, side: THREE.DoubleSide }));
function signMat(text, sub, bg, fg = '#ffffff', key) {
  return M('sg' + (key || text + sub + bg), () => { const c = document.createElement('canvas'); c.width = 768; c.height = 128; const g = c.getContext('2d'); g.fillStyle = bg; g.fillRect(0, 0, 768, 128);
    g.fillStyle = 'rgba(255,255,255,0.08)'; g.fillRect(0, 0, 768, 10); g.fillStyle = fg; g.textAlign = 'center'; g.textBaseline = 'middle';
    let fs = 44; g.font = `bold ${fs}px Questrial, sans-serif`; while (g.measureText(text).width > 700 && fs > 22) { fs -= 2; g.font = `bold ${fs}px Questrial, sans-serif`; }
    g.fillText(text, 384, sub ? 50 : 68); if (sub) { g.globalAlpha = 0.9; let sfs = 22; g.font = `${sfs}px Questrial, sans-serif`;
      while (g.measureText(sub).width > 680 && sfs > 13) { sfs -= 1; g.font = `${sfs}px Questrial, sans-serif`; }
      g.fillText(sub, 384, 102); g.globalAlpha = 1; }   // m51: sub-lines must fit the canvas (no "breakfast · lu")
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return new THREE.MeshBasicMaterial({ map: t, side: THREE.DoubleSide }); }); }
const shaftMat = () => M('shaft', () => { const t = canvasTex(16, 128, (g, w, h) => { const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, 'rgba(255,248,226,0.9)'); gr.addColorStop(0.7, 'rgba(255,244,214,0.25)'); gr.addColorStop(1, 'rgba(255,240,200,0)'); g.fillStyle = gr; g.fillRect(0, 0, w, h); }, false);
  return new THREE.MeshBasicMaterial({ map: t, transparent: true, opacity: 0.09, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false }); });
const fcCeil = () => M('fcceil2', () => new THREE.MeshBasicMaterial({ map: canvasTex(128, 128, (g, w, h) => { g.fillStyle = '#4a4640'; g.fillRect(0, 0, w, h); noise(g, w, h, 500, 0.08); g.strokeStyle = '#3a3834'; g.lineWidth = 3; g.strokeRect(0, 0, w, h); g.beginPath(); g.moveTo(w / 2, 0); g.lineTo(w / 2, h); g.moveTo(0, h / 2); g.lineTo(w, h / 2); g.stroke(); }) }));   // m36: baked-dark tiles so the well lip doesn't read as a lit band
const skyM = () => M('sky', () => new THREE.MeshBasicMaterial({ color: 0xeef4ff, fog: false }));
// ---------- m33: product-faced shelving (packaged goods drawn per department, not flat colour strips) ----------
// a 2 m x 1.4 m shelf face: back panel, three shelves with price-tag lips, rows of packaged goods (seeded per variant)
const PAL = { grocery: ['#c81e1e', '#e8c81a', '#2a6ac8', '#3a8a3a', '#e8701a', '#f0ece0', '#8a2a6a', '#1a1a1a'], drug: ['#f0f0f0', '#a8d0f0', '#f0b8d0', '#c8e8c8', '#2a6ac8', '#c81e2a', '#e8e0a8'],
  hard: ['#c8401a', '#1a1a1a', '#e8c81a', '#2a4a8a', '#8a8a8a', '#3a7a3a'], home: ['#f0ece0', '#2a4a8a', '#c8a06a', '#8a2a3a', '#4a8a8a', '#e8e0d0'], toys: ['#e8201a', '#1a6ae8', '#f0d01a', '#2ab84a', '#e86ac8', '#ff8a1a'],
  cloth: ['#2a3a5a', '#8a2a4a', '#e8e0d0', '#3a3a3a', '#6a8a3a', '#c8a07a', '#5a6a8a'], sport: ['#1a3a8a', '#e8e8e8', '#c81e1e', '#1a1a1a', '#e8701a', '#3a8a3a'], media: ['#1a1a1a', '#c81e1e', '#2a4a8a', '#e8c81a', '#6a2a8a', '#f0f0f0'],
  pet: ['#c8401a', '#2a6a3a', '#e8c81a', '#2a4a8a', '#8a5a2a', '#f0ece0'] };
function drawShelf(g, w, h, kind, vi, R = 3) { const r = (() => { let x = (kind.length * 131 + vi * 977 + 7) % 2147483647; return () => (x = x * 16807 % 2147483647) / 2147483647; })(), P = PAL[kind] || PAL.home, pick = () => P[Math.floor(r() * P.length)];
  g.fillStyle = kind === 'hard' ? '#8a7a5a' : '#3a3a3e'; g.fillRect(0, 0, w, h); if (kind === 'hard') { g.fillStyle = 'rgba(0,0,0,0.35)'; for (let y = 4; y < h; y += 8) for (let x = 4; x < w; x += 8) g.fillRect(x, y, 2, 2); }
  const rows = R, rh = h / rows;
  for (let k = 0; k < rows; k++) { const y1 = (k + 1) * rh - (rows === 1 ? 1 : 6); let x = 2 + r() * 4;
    while (x < w - 6) { const c = pick(); let iw, ih;
      if (kind === 'grocery') { const t = r(); if (t < 0.4) { iw = 13; ih = rh * 0.5; g.fillStyle = '#b8b8b8'; g.fillRect(x, y1 - ih, iw, ih); g.fillStyle = c; g.fillRect(x, y1 - ih * 0.8, iw, ih * 0.6); g.fillStyle = 'rgba(255,255,255,0.6)'; g.fillRect(x + 3, y1 - ih * 0.6, iw - 6, 3); }
        else if (t < 0.75) { iw = 20 + r() * 8; ih = rh * (0.72 + r() * 0.16); g.fillStyle = c; g.fillRect(x, y1 - ih, iw, ih); g.fillStyle = '#f8f4e8'; g.fillRect(x + 3, y1 - ih + 5, iw - 6, ih * 0.25); g.fillStyle = pick(); g.fillRect(x, y1 - ih * 0.35, iw, 4); }
        else { iw = 9; ih = rh * 0.7; g.fillStyle = c; g.fillRect(x, y1 - ih * 0.75, iw, ih * 0.75); g.fillRect(x + 2.5, y1 - ih, iw - 5, ih * 0.3); g.fillStyle = '#f0f0f0'; g.fillRect(x, y1 - ih * 0.5, iw, 5); } }
      else if (kind === 'drug') { if (r() < 0.5) { iw = 11 + r() * 5; ih = rh * (0.35 + r() * 0.2); g.fillStyle = c; g.fillRect(x, y1 - ih, iw, ih); g.fillStyle = pick(); g.fillRect(x, y1 - ih, iw, 4); } else { iw = 8; ih = rh * (0.45 + r() * 0.2); g.fillStyle = c; g.fillRect(x, y1 - ih * 0.8, iw, ih * 0.8); g.fillStyle = pick(); g.fillRect(x + 1, y1 - ih, iw - 2, ih * 0.22); } }
      else if (kind === 'hard') { if (r() < 0.5) { iw = 22; ih = rh * 0.55; g.fillStyle = '#a8a8a8'; g.fillRect(x, y1 - ih, iw, ih); g.fillStyle = c; g.fillRect(x, y1 - ih * 0.7, iw, ih * 0.45); g.fillStyle = '#5a5a5a'; g.fillRect(x, y1 - ih, iw, 2); } else { iw = 14; ih = rh * 0.6; g.fillStyle = '#f0f0f0'; g.fillRect(x, y1 - ih - 4, iw, ih); g.fillStyle = c; g.fillRect(x + 3, y1 - ih + 2, iw - 6, ih * 0.6); g.fillStyle = '#2a2a2a'; g.fillRect(x + iw / 2 - 1, y1 - ih - 8, 2, 5); } }
      else if (kind === 'home') { const t = r(); if (t < 0.28) { iw = 20; let yy = y1; for (let q = 0; q < 7; q++) { g.fillStyle = q % 2 ? '#cfcac0' : (r() < 0.3 ? c : '#f4f2ec'); g.fillRect(x, yy - 3, iw, 2.6); yy -= 3.1; } } else if (t < 0.5) { iw = 13; ih = rh * 0.32; for (let q = 0; q < 2; q++) { g.fillStyle = c; g.fillRect(x, y1 - ih * (q + 1) - q, iw - 4, ih); g.fillRect(x + iw - 5, y1 - ih * (q + 1) - q + ih * 0.25, 3, ih * 0.4); } } else if (t < 0.78) { iw = 22; let yy = y1; while (yy > y1 - rh * 0.6) { g.fillStyle = r() < 0.65 ? c : pick(); g.fillRect(x, yy - 6, iw, 5.6); g.fillStyle = 'rgba(0,0,0,0.2)'; g.fillRect(x, yy - 0.8, iw, 0.8); yy -= 6.3; } } else { iw = 18 + r() * 12; ih = rh * (0.45 + r() * 0.3); g.fillStyle = r() < 0.5 ? '#e8e0cc' : '#c8b088'; g.fillRect(x, y1 - ih, iw, ih); g.fillStyle = c; g.fillRect(x + 3, y1 - ih + 3, iw * 0.5, ih * 0.5); } }
      else if (kind === 'toys') { iw = 18 + r() * 14; ih = rh * (0.55 + r() * 0.35); g.fillStyle = c; g.fillRect(x, y1 - ih, iw, ih); g.fillStyle = 'rgba(200,230,255,0.7)'; g.fillRect(x + 3, y1 - ih + 5, iw - 6, ih * 0.45); g.fillStyle = pick(); g.fillRect(x + 4, y1 - ih * 0.35, iw - 8, 4); }
      else if (kind === 'cloth') { iw = 26; ih = 0; let yy = y1; while (yy > y1 - rh * 0.7) { g.fillStyle = r() < 0.7 ? c : pick(); g.fillRect(x, yy - 7, iw, 6); g.fillStyle = 'rgba(0,0,0,0.25)'; g.fillRect(x, yy - 1.5, iw, 1.5); yy -= 7.5; } }
      else if (kind === 'sport') { if (r() < 0.4) { iw = 15; g.fillStyle = c; g.beginPath(); g.arc(x + 7.5, y1 - 8, 7.5, 0, 6.28); g.fill(); g.strokeStyle = 'rgba(0,0,0,0.4)'; g.stroke(); } else { iw = 24; ih = rh * 0.35; g.fillStyle = r() < 0.5 ? '#e8701a' : c; g.fillRect(x, y1 - ih, iw, ih); g.fillStyle = '#f0f0f0'; g.fillRect(x + 4, y1 - ih + 3, 10, 4); } }
      else if (kind === 'media') { iw = 4 + r() * 3; ih = rh * 0.62; g.fillStyle = c; g.fillRect(x, y1 - ih, iw - 1, ih); g.fillStyle = 'rgba(255,255,255,0.5)'; g.fillRect(x + 1, y1 - ih + 6, iw - 3, 3); }
      else { iw = 24 + r() * 6; ih = rh * (0.6 + r() * 0.25); g.fillStyle = c; g.beginPath(); g.moveTo(x, y1); g.lineTo(x, y1 - ih + 6); g.quadraticCurveTo(x + iw / 2, y1 - ih - 4, x + iw, y1 - ih + 6); g.lineTo(x + iw, y1); g.fill(); g.fillStyle = '#f8f0d8'; g.fillRect(x + 4, y1 - ih * 0.6, iw - 8, ih * 0.25); }
      x += iw + 1 + r() * 2; }
    if (rows === 1) continue; g.fillStyle = '#d8d8d4'; g.fillRect(0, y1, w, 6); for (let x = 6; x < w; x += 22 + r() * 18) { g.fillStyle = r() < 0.2 ? '#f0d01a' : '#f8f8f4'; g.fillRect(x, y1 + 1, 9, 4); } }
  noise(g, w, h, 400, 0.08); }
const rowMat = (kind, vi = 0) => M('row' + kind + vi, () => psxMaterial({ map: canvasTex(128, 48, (g, w, h) => drawShelf(g, w, h, kind, vi + 11, 1), false) }));
const hideM = () => M('hide', () => new THREE.MeshBasicMaterial({ visible: false }));
const prodMat = (kind, vi = 0) => M('prod' + kind + vi, () => psxMaterial({ map: canvasTex(256, 180, (g, w, h) => drawShelf(g, w, h, kind, vi), false) }));
// glass-door freezer / cooler bank (lit interior, product silhouettes, door frames)
const coolerMat = (vi = 0) => M('cooler' + vi, () => new THREE.MeshBasicMaterial({ map: canvasTex(256, 256, (g, w, h) => { const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#dff0ff'); gr.addColorStop(1, '#9ab8d0'); g.fillStyle = gr; g.fillRect(0, 0, w, h);
  let s = vi * 31 + 3; const r = () => (s = s * 16807 % 2147483647) / 2147483647; for (let k = 0; k < 5; k++) { const y = 30 + k * 44; g.fillStyle = '#b8c8d4'; g.fillRect(0, y + 30, w, 4); for (let x = 4; x < w - 10; x += 14 + r() * 6) { g.fillStyle = ['#c81e1e', '#2a6ac8', '#e8c81a', '#f0f0f0', '#3a8a3a', '#e86a1a'][Math.floor(r() * 6)]; g.fillRect(x, y + 30 - (14 + r() * 12), 11, 14 + r() * 12); } }
  g.fillStyle = '#4a4e52'; for (const x of [0, 85, 170, 252]) g.fillRect(x, 0, 6, h); g.fillRect(0, 0, w, 10); g.fillRect(0, h - 14, w, 14); g.fillStyle = '#c8ccd0'; for (const x of [76, 161, 244]) g.fillRect(x, 90, 3, 70); g.fillStyle = 'rgba(255,255,255,0.22)'; for (const x of [20, 105, 190]) { g.beginPath(); g.moveTo(x, 10); g.lineTo(x + 18, 10); g.lineTo(x - 10, h - 14); g.lineTo(x - 28, h - 14); g.fill(); } }, false) }));
const wireMat = () => M('wire', () => new THREE.MeshBasicMaterial({ map: canvasTex(64, 64, (g, w, h) => { g.clearRect(0, 0, w, h); g.fillStyle = '#c8c8c0'; for (let x = 0; x < w; x += 8) g.fillRect(x, 0, 1.5, h); g.fillRect(0, 0, w, 2); g.fillRect(0, h - 2, w, 2); }), transparent: true, alphaTest: 0.3, side: THREE.DoubleSide }));
const crateMat = (vi = 0) => M('crate' + vi, () => psxMaterial({ map: canvasTex(128, 128, (g, w, h) => { g.fillStyle = '#b8925a'; g.fillRect(0, 0, w, h); noise(g, w, h, 600, 0.12); g.strokeStyle = 'rgba(80,50,20,0.5)'; g.lineWidth = 2; for (let y = 0; y < h; y += 32) { g.strokeRect(1, y + 1, w / 2 - 2, 30); g.strokeRect(w / 2 + 1, y + 1, w / 2 - 2, 30); }
  const c = ['#c81e1e', '#1a5aa8', '#2a7a3a', '#e8701a'][vi % 4]; g.fillStyle = c; for (let y = 6; y < h; y += 32) { g.fillRect(8, y + 6, 40, 10); g.fillRect(w / 2 + 8, y + 6, 40, 10); } }, false) }));
const bingoCard = () => M('bcard', () => new THREE.MeshBasicMaterial({ map: canvasTex(64, 80, (g, w, h) => { g.fillStyle = '#f4f0e0'; g.fillRect(0, 0, w, h); g.fillStyle = '#c81e2a'; g.fillRect(0, 0, w, 14); g.fillStyle = '#fff'; g.font = 'bold 11px Questrial'; g.fillText('B I N G O', 6, 11);
  g.strokeStyle = '#8a8478'; for (let i = 0; i <= 5; i++) { g.beginPath(); g.moveTo(2 + i * 12, 16); g.lineTo(2 + i * 12, 76); g.stroke(); g.beginPath(); g.moveTo(2, 16 + i * 12); g.lineTo(62, 16 + i * 12); g.stroke(); } g.fillStyle = 'rgba(220,40,160,0.7)'; for (let i = 0; i < 9; i++) { g.beginPath(); g.arc(8 + Math.floor(Math.random() * 5) * 12, 22 + Math.floor(Math.random() * 5) * 12, 4.5, 0, 6.28); g.fill(); } }, false) }));
// shelf kinds for small-shop themes
const PK = { grocery: 'grocery', drug: 'drug', hardware: 'hard', kitchen: 'home', toys: 'toys', sport: 'sport', music: 'media', games: 'media', dollar: 'toys' };
const lotM = () => M('lot', () => new THREE.MeshBasicMaterial({ fog: false, map: canvasTex(256, 128, (g, w, h) => { const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#c8d8ea'); gr.addColorStop(0.55, '#e4e8ec'); gr.addColorStop(0.56, '#5a5c5e'); gr.addColorStop(1, '#3a3c3e'); g.fillStyle = gr; g.fillRect(0, 0, w, h); g.fillStyle = '#e8e4c8'; for (let i = 0; i < 6; i++) g.fillRect(20 + i * 42, 100, 4, 28); }, false) }));

// ---------- builder ----------

// m39: street-side massing for Confederation Mall — vestibules at the three street doors, fascia + pylon signage
// ("Confederation Mall", still operating — see comment above), lot lamps in the parking fields (not in carriageways). Route 22 stays.

// m48: 20th Street West, Riversdale (Ave A–H). Plate-glass shopfronts (display windows,
// recessed doors, kickplate, sign band) on the ground floor; upper floors stay brick.
// Varied cornice/parapet heights and brick tones. The Roxy gets a theatre front with a
// vertical blade and a thick marquee. Thick box awnings. m49: real plate glass, Roxy end-wall
// detail, hanging blades for cropped signs and Park Kafe. No graffiti.
function dressRiversdale20th(scene, ground, col) {
  const K = new Kit({ col, ground, name: 'riversdale-20th' });
  const SHOPS = [[-1394.58, 1260.76, 8.12, 1.5223, -0.0485, "WEST SIDE PAWN", "buy · sell · loan", "#d8b020", "#1a1a1a", "#5a3a10", 7.8, ""], [-1370.32, 1264.19, 8.49, 1.5267, -0.0441, "ARMY SURPLUS", "workwear · gear", "#3a4a2a", "#f0ead8", "#4a1a2a", 9.1, ""], [-1349.91, 1262.36, 24.95, 1.5373, -0.0335, "20TH ST TAVERN", "cold beer", "#1e1e1e", "#e8e0c8", "#2a2a2a", 7.0, ""], [-1285.99, 1260.2, 29.29, 1.5324, -0.0384, "FRIENDSHIP INN", "community meals", "#2a4a3a", "#f0ead8", "#4a1a2a", 7.2, ""], [-1271.81, 1291.69, 18.63, -1.6017, 3.1107, "VIDEO SPOT", "rentals · late fees", "#1a1a1a", "#f2c81e", "#5a3a10", 6.5, ""], [-1267.04, 1259.46, 7.13, 1.5277, -0.0431, "RIVERSDALE BARBER", "cuts · shaves", "#5a1a2a", "#f0d8e8", "#2a2a2a", 8.0, ""], [-1242.73, 1284.98, 21.72, -1.6075, 3.1049, "WHITE BUFFALO LODGE", "youth · community", "#3a2a18", "#f2e6c8", "#4a1a2a", 7.4, ""], [-1209.38, 1257.6, 7.18, 1.5401, -0.0307, "CASH EXPRESS", "payday · wires", "#18a058", "#ffffff", "#1e3a28", 8.5, ""], [-1201.73, 1257.4, 7.5, 1.5478, -0.023, "FAMILY BAKERY", "bread · buns", "#f0e2c0", "#7a3a14", "#2a2a2a", 8.2, ""], [-1190.49, 1257.04, 14.09, 1.534, -0.0368, "USED FURNITURE", "sofas · tables", "#5a3a1e", "#f0e0c0", "#3a2a18", 6.9, ""], [-1175.31, 1256.48, 15.08, 1.5339, -0.0369, "STARTER & ALT", "auto electric", "#1a1a1a", "#e8301a", "#1a2a4a", 9.3, ""], [-1163.6, 1256.14, 7.4, 1.5578, -0.013, "SAME DAY CLEANING", "shirts · coats", "#e8e4d8", "#1e3a7a", "#1e3a28", 9.2, ""], [-1155.87, 1255.9, 7.45, 1.5218, -0.049, "PARK KAFE", "breakfast · lunch", "#6a2a22", "#f2e2c8", "#1a2a4a", 6.8, ""], [-1148.04, 1255.56, 7.61, 1.5329, -0.0379, "CORNER GROCERY", "milk · smokes", "#c8261a", "#ffffff", "#5a3a10", 9.2, ""], [-1139.09, 1280.34, 5.16, -1.6043, 3.1081, "GOLDEN DRAGON", "chinese food", "#a81810", "#f2d040", "#4a1a2a", 8.9, ""], [-1136.65, 1255.09, 14.27, 1.5284, -0.0424, "TAX PREP", "returns · t4s", "#1a3a6a", "#ffffff", "#1e3a28", 7.1, ""], [-1131.29, 1279.77, 7.11, -1.5992, 3.1132, "SHOE REPAIR", "heels · soles", "#4a3a28", "#f0e6d0", "#2a2a2a", 7.9, ""], [-1131.21, 1293.5, 6.83, -1.6059, 3.1064, "WEST END SPIRITS", "cold · coldest", "#1e1e1e", "#e8e0c8", "#7a4a14", 8.8, ""], [-1101.29, 1253.82, 14.08, 1.5428, -0.028, "PRAIRIE HARDWARE", "keys · paint", "#3a4a6a", "#f0ead8", "#2a2a2a", 9.2, ""], [-1100.69, 1278.94, 14.07, -1.6179, 3.0945, "LUCKY DOLLAR", "variety", "#c81e1e", "#f8f0e0", "#2a2a2a", 8.8, ""], [-1089.4, 1278.44, 7.63, -1.6086, 3.1038, "STREET SIDE EATS", "soup · pie", "#6a3a1a", "#f2e2c8", "#4a1a2a", 8.4, ""], [-1080.97, 1278.01, 8.59, -1.6334, 3.079, "RIVERDALE BOOKS", "used · trade", "#2a3a4a", "#e8e0d0", "#1e3a28", 9.2, ""], [-1062.5, 1278.21, 13.7, -1.5897, 3.1227, "VALLEY TV", "sales · repair", "#1a3a5a", "#f0c81a", "#5a3a10", 8.5, ""], [-1059.91, 1253.1, 6.77, 1.5325, -0.0383, "AVENUE LAUNDROMAT", "wash · dry", "#1e4a8a", "#f0f0e8", "#1a2a4a", 7.2, ""], [-1052.45, 1252.81, 7.56, 1.5314, -0.0394, "PRAIRIE DENTAL", "open evenings", "#e8e8e8", "#1a6a3a", "#4a1a2a", 6.6, ""], [-1051.06, 1276.34, 8.51, -1.6013, 3.1111, "BLOCK PRINTING", "signs · shirts", "#3a1a4a", "#f0d8e8", "#3a2a18", 8.0, ""], [-1040.06, 1251.51, 14.58, 1.5438, -0.027, "WESTGATE SEWING", "machines · repair", "#5a3a1e", "#f0e0c0", "#1e3a28", 7.9, ""], [-1039.36, 1276.0, 13.97, -1.599, 3.1134, "RED RAVEN GALLERY", "prints · frames", "#4a1a1a", "#f0d0a0", "#5a3a10", 8.5, ""], [-1026.3, 1251.12, 11.84, 1.54, -0.0308, "SASKATOON BINGO", "open nightly", "#c81e1e", "#f8f0e0", "#3a2a18", 6.9, ""], [-993.45, 1250.22, 6.74, 1.5124, -0.0584, "MEADOWLARK MUSIC", "cds · guitars", "#3a1a5a", "#f0e0c8", "#1e3a28", 8.6, ""], [-986.09, 1249.83, 7.41, 1.5228, -0.048, "NORTHERN OUTFITTERS", "work boots", "#2a3a28", "#e8e0c8", "#7a4a14", 7.9, ""], [-978.39, 1275.04, 7.38, -1.6007, 3.1117, "THE ROUNDHOUSE", "pool · darts", "#1a1a18", "#e8c81a", "#1a2a4a", 8.6, ""], [-970.65, 1249.27, 22.26, 1.5385, -0.0323, "PINE NEEDLE CRAFTS", "beads · hides", "#3a4a2a", "#f0ead8", "#4a1a2a", 7.0, ""], [-970.75, 1274.86, 7.31, -1.5866, 3.1258, "20TH STREET FLORIST", "fresh cuts", "#4a6a3a", "#f2f0e0", "#6a1a1a", 9.3, ""], [-963.11, 1274.57, 7.38, -1.632, 3.0804, "ACME LOCKSMITH", "keys cut", "#4a4a4a", "#f0e8c8", "#1e3a28", 9.0, ""], [-954.59, 1248.75, 8.59, 1.5373, -0.0335, "SUNNY VARIETY", "smokes · mags", "#c8401a", "#fff8e8", "#3a2a18", 9.4, ""], [-947.6, 1273.86, 22.42, -1.6115, 3.1009, "HALL’S APPLIANCE", "washers · stoves", "#2a3a5a", "#f0e0c0", "#7a4a14", 6.4, ""], [-940.25, 1248.19, 5.76, 1.5408, -0.03, "RIVER CITY TAILOR", "hems · suits", "#5a2a3a", "#f0e0d0", "#1a2a4a", 6.7, ""], [-932.51, 1248.14, 7.59, 1.5417, -0.0291, "QUICK LUBE BAY", "oil · filters", "#1a1a1a", "#e8701a", "#4a1a2a", 9.2, ""], [-928.02, 1273.18, 15.2, -1.5967, 3.1157, "PRAIRIE PETS", "feed · tanks", "#2a5a3a", "#f0ead8", "#4a1a2a", 8.7, ""], [-915.22, 1247.98, 17.63, 1.5234, -0.0474, "THE AVALON", "rooms by the week", "#3a2a1a", "#e8d8b0", "#3a2a18", 8.5, ""], [-912.94, 1272.77, 13.76, -1.5994, 3.113, "THE ROXY", "theatre · est. 1930", "#1a1a18", "#f0d878", "#4a1a2a", 13.2, "roxy"], [-876.82, 1270.95, 14.27, -1.6172, 3.0952, "WEST SIDE DENTURE", "repairs", "#e8e8e0", "#1a3a5a", "#3a2a18", 6.5, ""], [-871.34, 1246.86, 28.49, 1.5411, -0.0297, "BISON BILLIARDS", "tables · league", "#1a2a1a", "#d8c878", "#6a1a1a", 8.6, ""], [-861.98, 1270.29, 14.25, -1.6133, 3.0991, "TWIN CINEMA VIDEO", "vhs · dvd", "#1a1a1a", "#e8c81a", "#2a2a2a", 8.7, ""], [-852.66, 1246.18, 7.39, 1.5097, -0.0611, "MAPLE LEAF BAKERY", "donuts · rye", "#f0e2c0", "#7a2a14", "#1e3a28", 8.5, ""], [-847.15, 1269.54, 14.26, -1.6287, 3.0837, "GATEWAY SPORT", "used skates", "#1a3a6a", "#f0e8d0", "#1a2a4a", 8.2, ""], [-845.02, 1245.74, 7.31, 1.5169, -0.0539, "THE CORNER LOT", "odds · ends", "#5a4a2a", "#f0e8d0", "#5a3a10", 8.3, ""], [-837.19, 1245.4, 7.75, 1.5374, -0.0334, "IDA’S DINER", "all day breakfast", "#7a2a22", "#f2e2c8", "#3a2a18", 8.5, ""], [-831.77, 1268.79, 15.3, -1.611, 3.1014, "NORTH STAR RADIO", "cb · stereo", "#1a2a4a", "#f0c81a", "#3a2a18", 8.7, ""], [-829.35, 1244.69, 7.36, 1.5512, -0.0196, "SASK-WEST TRAVEL", "bus · tickets", "#1a4a6a", "#f0ead8", "#1a2a4a", 8.2, ""], [-814.88, 1268.28, 17.15, -1.5926, 3.1198, "IRONHORSE TATTOO", "by appointment", "#1a1a1a", "#e8e0c8", "#5a3a10", 6.9, ""], [-799.79, 1267.95, 11.84, -1.5927, 3.1197, "FARMERS’ CREDIT", "loans · liens", "#1a4a2a", "#f0ead8", "#4a1a2a", 9.4, ""], [-770.18, 1242.36, 5.85, 1.5347, -0.0361, "BLUEBIRD CAFE", "coffee · pie", "#2a4a6a", "#f0e0c8", "#6a1a1a", 9.0, ""], [-763.08, 1242.09, 7.79, 1.5314, -0.0394, "ROYAL BARBER", "union shop", "#3a1a2a", "#f0d8e8", "#3a2a18", 7.0, ""], [-755.43, 1241.44, 6.94, 1.5376, -0.0332, "CITY USED GOODS", "tools · bikes", "#5a3a1e", "#f0e0c0", "#1e3a28", 7.9, ""], [-748.0, 1241.18, 7.34, 1.5342, -0.0366, "A & L WELDING", "repairs", "#4a4a4a", "#f0d01a", "#7a4a14", 8.8, ""], [-750.27, 1266.25, 43.18, -1.6035, 3.1089, "SPRUCE PHOTO", "film · prints", "#2a2a28", "#f0e8d0", "#1a2a4a", 7.9, ""], [-736.52, 1240.76, 14.71, 1.5349, -0.0359, "THE EMPTY BOTTLE", "return depot", "#2a4a3a", "#f0ead8", "#3a2a18", 9.1, ""], [-721.38, 1240.28, 14.38, 1.5427, -0.028, "NIGHT OWL CONFECTIONERY", "open late", "#6a1a1a", "#f0e8d0", "#7a4a14", 8.6, ""], [-703.06, 1265.07, 16.21, -1.6022, 3.1102, "WESTWIND INSURANCE", "auto · home", "#1a3a5a", "#ffffff", "#1e3a28", 6.7, ""], [-695.3, 1235.91, 5.97, 1.0985, -0.4723, "GARDEN VARIETY", "seed · pots", "#3a5a2a", "#f0ead8", "#1a2a4a", 8.6, ""]];
  const EXTRA = [['UNION HALL', 'upstairs', '#3a2a1a', '#f0e0c8'], ['PRAIRIE OPTICAL', 'lenses · frames', '#1a3a5a', '#f0ead8'], ['THE SMOKE SHOP', 'pipes · papers', '#2a2a28', '#e8d8b0'], ['GRAIN BELT FEED', 'seed · tack', '#4a3a1a', '#f0e0c0'], ['WEST SIDE BOOKS', 'used paperbacks', '#2a3a4a', '#e8e0d0'], ['MAPLE ROOM', 'rooms', '#4a2a2a', '#f0d8c0']];
  let ex = 0;
  const hv = (s) => { let h = 2166136261; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); return (h >>> 0) / 4294967296; };
  const awnM = (c) => M('awn' + c, () => psxMaterial({ tint: parseInt(c.slice(1), 16) }));
  const kickM = [tint(0x2a2420), tint(0x3a322c), tint(0x1a1a18), tint(0x4a3a2a), tint(0x2a2a28)];
  const frameM = tint(0x1c1a18), panelM = tint(0x2c2824), creamM = tint(0xd8c8b0), gold = tint(0xc8a048), dark = tint(0x1a1a16);
  const corniceA = [tint(0x3a342c), tint(0x4a4038), tint(0x2a2622), tint(0xd0c4b0), tint(0x5a4030)];
  // m49: large plate glass — dark reflective pane, sky tint, a hint of interior goods. Not a grid of lit squares, no daytime glow.
  const shopWin = (vi) => M('swin51' + vi, () => new THREE.MeshBasicMaterial({ map: canvasTex(256, 192, (g, w, h) => {
    const rnd = (() => { let s = (vi + 3) * 977 + 13; return () => (s = s * 16807 % 2147483647) / 2147483647; })();
    // m51: dim warm interior (daytime, not a glow), then a lighter sky-tinted glass
    g.fillStyle = ['#3a322c', '#34343c', '#3c322c', '#32342e'][vi % 4]; g.fillRect(0, 0, w, h);
    g.fillStyle = '#4a4238'; g.fillRect(0, h * 0.72, w, h * 0.28);
    g.fillStyle = 'rgba(0,0,0,0.18)'; g.fillRect(0, h * 0.72, w, 3);
    const k = vi % 4;
    if (k === 0) {
      g.fillStyle = '#3a342c'; g.fillRect(16, 28, w - 32, 4);
      for (const x of [36, 78, 122, 168, 210]) { g.fillStyle = ['#3a2a28', '#2a3a2a', '#2a2a38', '#4a3a28'][Math.floor(rnd() * 4)]; g.fillRect(x, 32, 14 + rnd() * 8, 48 + rnd() * 18); }
      const man = (x, sc) => { g.fillStyle = '#2c2824'; g.beginPath(); g.arc(x, 70, 7 * sc, 0, 6.28); g.fill(); g.fillRect(x - 8 * sc, 78, 16 * sc, 36 * sc); g.fillRect(x - 14 * sc, 82, 8 * sc, 26 * sc); g.fillRect(x + 6 * sc, 82, 8 * sc, 26 * sc); g.fillRect(x - 7 * sc, 112, 6 * sc, 22 * sc); g.fillRect(x + 1 * sc, 112, 6 * sc, 22 * sc); };
      man(68, 1); man(188, 0.92);
    } else if (k === 1) {
      for (let row = 0; row < 3; row++) {
        const y = 34 + row * 36; g.fillStyle = '#2e2a24'; g.fillRect(18, y + 24, w - 36, 5);
        for (let x = 24; x < w - 28; x += 22 + rnd() * 10) { g.fillStyle = ['#4a3a2a', '#3a2a1a', '#3a3a2a', '#4a3020', '#2a3a3a'][Math.floor(rnd() * 5)]; const bh = 12 + rnd() * 10; g.fillRect(x, y + 24 - bh, 14 + rnd() * 8, bh); }
      }
    } else if (k === 2) {
      g.fillStyle = '#3a3028'; g.fillRect(10, h * 0.58, w - 20, 18); g.fillStyle = '#2a221c'; g.fillRect(10, h * 0.58 - 6, w - 20, 6);
      g.fillStyle = '#5a3a28'; g.fillRect(w * 0.62, 22, 54, 70); g.fillStyle = '#3a2018'; g.fillRect(w * 0.62 + 4, 26, 46, 18); g.fillStyle = '#6a5040'; g.fillRect(w * 0.62 + 4, 48, 46, 38);
      for (let i = 0; i < 6; i++) { g.fillStyle = ['#2a3a28', '#3a2a1a', '#2a2a2a'][i % 3]; g.fillRect(24 + i * 16, h * 0.58 - 22, 8, 22); }
    } else {
      for (let i = 0; i < 5; i++) { g.fillStyle = ['#4a3a28', '#3a3228', '#5a4a38'][i % 3]; const x = 20 + i * 40, bh = 28 + (i % 2) * 12; g.fillRect(x, h * 0.72 - bh, 32, bh); g.strokeStyle = 'rgba(0,0,0,0.3)'; g.strokeRect(x, h * 0.72 - bh, 32, bh); }
      g.fillStyle = '#2a241c'; g.fillRect(170, 90, 36, 6); g.fillRect(174, 96, 6, 28); g.fillRect(196, 96, 6, 28); g.fillRect(172, 70, 32, 22);
    }
    // warm interior lamps, very dim — daytime shops shouldn't glow
    for (const lx of [48, 128, 208]) { const lg = g.createRadialGradient(lx, 22, 2, lx, 22, 28);
      lg.addColorStop(0, 'rgba(232, 196, 120, 0.35)'); lg.addColorStop(1, 'rgba(232, 196, 120, 0)');
      g.fillStyle = lg; g.fillRect(lx - 28, 0, 56, 50); }
    const gr = g.createLinearGradient(0, 0, w, h);
    gr.addColorStop(0, 'rgba(96, 124, 148, 0.28)'); gr.addColorStop(0.35, 'rgba(48, 62, 74, 0.22)'); gr.addColorStop(1, 'rgba(22, 24, 26, 0.32)');
    g.fillStyle = gr; g.fillRect(0, 0, w, h);
    g.fillStyle = 'rgba(170, 196, 220, 0.22)'; g.beginPath(); g.moveTo(0, 0); g.lineTo(w * 0.42, 0); g.lineTo(0, h * 0.62); g.fill();
    g.fillStyle = 'rgba(200, 216, 230, 0.10)'; g.fillRect(0, 0, w, h * 0.22);
  }, false) }));
  const doorMat = () => M('sdoor', () => new THREE.MeshBasicMaterial({ map: canvasTex(64, 128, (g, w, h) => {
    g.fillStyle = '#3a2a1c'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#2a1e14'; g.fillRect(6, 8, w - 12, h * 0.42); g.fillRect(6, h * 0.52, w - 12, h * 0.4);
    g.fillStyle = '#c8a050'; g.fillRect(w - 16, h * 0.55, 6, 6);
    g.fillStyle = 'rgba(255,255,255,0.08)'; g.fillRect(8, 12, 10, h * 0.3);
  }, false) }));
  const bulbMat = () => M('rbulb', () => new THREE.MeshBasicMaterial({ map: canvasTex(256, 32, (g, w, h) => {
    g.fillStyle = '#1a1a16'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 16; i++) { const x = 8 + i * 16; g.fillStyle = '#f0d878'; g.beginPath(); g.arc(x, h / 2, 5, 0, 6.28); g.fill(); g.fillStyle = 'rgba(255,248,200,0.7)'; g.beginPath(); g.arc(x - 1, h / 2 - 1, 2, 0, 6.28); g.fill(); }
  }, false) }));
  const bladeMat = () => M('rblade', () => new THREE.MeshBasicMaterial({ map: canvasTex(96, 512, (g, w, h) => {
    g.fillStyle = '#1a1a16'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#c81e1e'; g.fillRect(6, 6, w - 12, h - 12);
    g.strokeStyle = '#f0d878'; g.lineWidth = 6; g.strokeRect(10, 10, w - 20, h - 20);
    g.fillStyle = '#f0d878'; g.textAlign = 'center'; g.textBaseline = 'middle';
    ['R', 'O', 'X', 'Y'].forEach((ch, i) => { g.font = 'bold 88px Questrial, sans-serif'; g.fillText(ch, w / 2, 70 + i * 110); });
  }, false), side: THREE.DoubleSide }));
  const bay = (x, y, w, oyaw, tyaw, name, sub, bg, fg, awn, e, special) => {
    const z = ground.at(x, y);
    const ox = Math.cos(oyaw), oy = Math.sin(oyaw), tx = Math.cos(tyaw), ty = Math.sin(tyaw);
    const r = hv(name + sub), roxy = special === 'roxy';
    if (roxy) {
      // m48: proper theatre front — recessed doors, poster cases, thick marquee, vertical blade
      const pil = creamM, brick = tint(0x8a4a38);
      K.box(x + ox * 0.10, y + oy * 0.10, z, w - 0.7, 0.22, 4.2, brick, { a: tyaw });   // m50: stop short of the corners, only below the plaster
      for (const s of [-w / 2 + 0.85, w / 2 - 0.85]) K.box(x + tx * s + ox * 0.18, y + ty * s + oy * 0.18, z, 0.5, 0.28, 3.9, pil, { a: tyaw });   // m50: inset, stop under the plaster
      K.box(x + ox * 0.14, y + oy * 0.14, z + e, w * 0.92, 0.28, 1.15, pil, { a: tyaw });
      K.box(x + ox * 0.16, y + oy * 0.16, z + e + 1.15, w * 0.55, 0.30, 0.85, pil, { a: tyaw });
      K.box(x + ox * 0.16, y + oy * 0.16, z + e + 2.0, w * 0.28, 0.32, 0.55, gold, { a: tyaw });
      K.plane(x + ox * 0.34, y + oy * 0.34, z + e + 0.55, 6.2, 0.7, signMat('ROXY', 'est. 1930', '#8a1a1a', '#f0d878', 'r20-attic'), oyaw + Math.PI / 2);
      K.box(x - ox * 0.15, y - oy * 0.15, z, 4.2, 0.7, 3.15, dark, { a: tyaw });
      for (const s of [-0.85, 0.85]) K.plane(x + tx * s - ox * 0.45, y + ty * s - oy * 0.45, z + 1.5, 1.5, 2.7, doorMat(), oyaw + Math.PI / 2);
      for (const s of [-4.5, 4.5]) {
        K.box(x + tx * s + ox * 0.16, y + ty * s + oy * 0.16, z + 0.7, 1.5, 0.12, 2.2, dark, { a: tyaw });
        K.plane(x + tx * s + ox * 0.24, y + ty * s + oy * 0.24, z + 1.75, 1.25, 1.9, shopWin(2), oyaw + Math.PI / 2);
      }
      K.box(x + ox * 0.16, y + oy * 0.16, z, w * 0.98, 0.14, 0.45, kickM[0], { a: tyaw });
      const md = 2.55, mh = 1.15, mw = Math.min(w + 1.2, 12.4), mz = z + 3.05;
      K.box(x + ox * (md / 2 + 0.05), y + oy * (md / 2 + 0.05), mz, mw, md, mh, dark, { a: tyaw, top: true });
      K.plane(x + ox * (md + 0.04), y + oy * (md + 0.04), mz + mh * 0.52, mw * 0.92, 0.85, signMat('THE ROXY', 'now showing · two features', '#1a1a16', '#f0d878', 'r20-marq'), oyaw + Math.PI / 2);
      for (const s of [-1, 1]) K.plane(x + tx * (mw / 2 + 0.02) * s + ox * (md * 0.5), y + ty * (mw / 2 + 0.02) * s + oy * (md * 0.5), mz + mh * 0.52, md * 0.85, 0.7, signMat('ROXY', '1930', '#1a1a16', '#f0d878', 'r20-mside'), tyaw + (s > 0 ? 0 : Math.PI));
      K.plane(x + ox * (md + 0.05), y + oy * (md + 0.05), mz + 0.10, mw * 0.96, 0.16, bulbMat(), oyaw + Math.PI / 2);
      K.plane(x + ox * (md + 0.05), y + oy * (md + 0.05), mz + mh - 0.10, mw * 0.96, 0.16, bulbMat(), oyaw + Math.PI / 2);
      const bx = x + tx * (w * 0.42) + ox * 0.85, by = y + ty * (w * 0.42) + oy * 0.85;
      K.box(bx, by, z + 4.2, 0.22, 0.85, 8.4, dark, { a: tyaw });
      K.plane(bx + ox * 0.48, by + oy * 0.48, z + 8.4, 1.15, 7.6, bladeMat(), oyaw + Math.PI / 2);
      K.plane(bx + tx * 0.18, by + ty * 0.18, z + 8.4, 0.7, 7.6, bladeMat(), tyaw);
      K.box(bx, by, z + 12.6, 0.4, 1.05, 0.22, gold, { a: tyaw });
      // m49: upper street wall — pilasters, cornice, windows, painted ghost sign (not graffiti)
      const plaster = tint(0xb8a890), winDark = M('rwin', () => new THREE.MeshBasicMaterial({ color: 0x1a1e22 }));
      const ghostFace = () => M('rghostF', () => new THREE.MeshBasicMaterial({ map: canvasTex(256, 160, (g, w, h) => {
        g.fillStyle = '#b8a890'; g.fillRect(0, 0, w, h);
        g.fillStyle = 'rgba(96, 42, 34, 0.55)'; g.textAlign = 'center'; g.textBaseline = 'middle';
        g.font = 'bold 72px Questrial, sans-serif'; g.fillText('ROXY', w / 2, 58);
        g.font = 'bold 28px Questrial, sans-serif'; g.fillStyle = 'rgba(96, 42, 34, 0.4)'; g.fillText('THEATRE  ·  1930', w / 2, 118);
        for (let i = 0; i < 50; i++) { g.fillStyle = `rgba(40,30,20,${Math.random() * 0.12})`; g.fillRect(Math.random() * w, Math.random() * h, 2 + Math.random() * 14, 1 + Math.random() * 5); }
      }, false) }));
      const ghostSide = () => M('rghostS', () => new THREE.MeshBasicMaterial({ map: canvasTex(320, 512, (g, w, h) => {
        g.fillStyle = '#9a806c'; g.fillRect(0, 0, w, h);
        g.strokeStyle = 'rgba(70,50,40,0.16)'; g.lineWidth = 1; for (let yy = 0; yy < h; yy += 14) { g.beginPath(); g.moveTo(0, yy); g.lineTo(w, yy); g.stroke(); }
        g.fillStyle = 'rgba(110, 48, 36, 0.62)'; g.textAlign = 'center'; g.textBaseline = 'middle';
        g.font = 'bold 110px Questrial, sans-serif'; ['R', 'O', 'X', 'Y'].forEach((ch, i) => g.fillText(ch, w / 2, 80 + i * 96));
        g.font = 'bold 26px Questrial, sans-serif'; g.fillStyle = 'rgba(110, 48, 36, 0.45)'; g.fillText('THEATRE  ·  1930', w / 2, 478);
        for (let i = 0; i < 110; i++) { g.fillStyle = `rgba(40,30,20,${Math.random() * 0.14})`; g.fillRect(Math.random() * w, Math.random() * h, 2 + Math.random() * 16, 1 + Math.random() * 6); }
      }, false) }));
      // m50: non-overlapping skins + a single corner post so the street/end plaster doesn't z-fight
      const uz = z + 4.15, uh = Math.max(2.6, e - 4.15);
      K.box(x + ox * 0.22, y + oy * 0.22, uz, w - 0.7, 0.30, uh, plaster, { a: tyaw });
      for (const s of [-w * 0.22, w * 0.22]) K.box(x + tx * s + ox * 0.32, y + ty * s + oy * 0.32, z + 3.95, 0.42, 0.34, e - 3.5, creamM, { a: tyaw });
      for (const s of [-w * 0.28, w * 0.28]) {
        K.box(x + tx * s + ox * 0.34, y + ty * s + oy * 0.34, z + 6.35, 1.35, 0.10, 2.2, frameM, { a: tyaw });
        K.plane(x + tx * s + ox * 0.42, y + ty * s + oy * 0.42, z + 7.45, 1.15, 1.9, winDark, oyaw + Math.PI / 2);
      }
      K.box(x + ox * 0.28, y + oy * 0.28, z + e - 0.12, w - 0.55, 0.50, 0.40, creamM, { a: tyaw });
      K.plane(x + ox * 0.46, y + oy * 0.46, z + 10.55, 5.2, 2.15, ghostFace(), oyaw + Math.PI / 2);
      const ends = [
        { mid: [-905.225, 1291.73], a: 1.5423, out: -0.0286, len: 38.16, corner: [-905.77, 1272.66] },
        { mid: [-919.555, 1292.14], a: 1.5423, out: 3.1130, len: 38.16, corner: [-920.10, 1273.07] }
      ];
      for (const end of ends) {
        // inset the end skin at the street so it meets a single corner post, not the street plaster
        const inset = 0.55, len2 = end.len - inset, midOff = inset / 2;
        const mx = end.mid[0] + Math.cos(end.a) * midOff, my = end.mid[1] + Math.sin(end.a) * midOff;
        const ex = mx + Math.cos(end.out) * 0.20, ey = my + Math.sin(end.out) * 0.20;
        K.box(ex, ey, z, len2, 0.32, e + 0.18, plaster, { a: end.a });
        K.box(ex + Math.cos(end.out) * 0.06, ey + Math.sin(end.out) * 0.06, z, len2 - 0.1, 0.36, 1.2, tint(0x6a5a48), { a: end.a });
        const nPil = 5;
        for (let i = 0; i < nPil; i++) {
          const tt = -len2 / 2 + 2.0 + i * ((len2 - 3.2) / (nPil - 1));
          K.box(ex + Math.cos(end.a) * tt + Math.cos(end.out) * 0.16, ey + Math.sin(end.a) * tt + Math.sin(end.out) * 0.16, z, 0.48, 0.36, e + 0.15, creamM, { a: end.a });
        }
        K.box(ex + Math.cos(end.out) * 0.16, ey + Math.sin(end.out) * 0.16, z + e - 0.08, len2 - 0.15, 0.48, 0.40, creamM, { a: end.a });
        for (const tt of [-len2 / 2 + 7, -len2 / 2 + 12, -len2 / 2 + 17]) {
          const px = ex + Math.cos(end.a) * tt + Math.cos(end.out) * 0.24, py = ey + Math.sin(end.a) * tt + Math.sin(end.out) * 0.24;
          K.box(px, py, z + 6.2, 1.5, 0.12, 2.4, frameM, { a: end.a });
          K.plane(px + Math.cos(end.out) * 0.12, py + Math.sin(end.out) * 0.12, z + 7.4, 1.28, 2.1, winDark, end.out + Math.PI / 2);
        }
        if (end.out < 1) {
          const tt = -len2 / 2 + 12;
          const gx = ex + Math.cos(end.out) * 0.30 + Math.cos(end.a) * tt, gy = ey + Math.sin(end.out) * 0.30 + Math.sin(end.a) * tt;
          K.plane(gx, gy, z + 7.5, 6.4, 9.6, ghostSide(), end.out + Math.PI / 2);
        }
        // m50: one clean corner post, proud of both skins
        const cxp = end.corner[0] + Math.cos(end.out) * 0.22 + ox * 0.22;
        const cyp = end.corner[1] + Math.sin(end.out) * 0.22 + oy * 0.22;
        K.box(cxp, cyp, z, 0.58, 0.58, e + 0.28, creamM, { a: tyaw });
        K.box(cxp, cyp, z + e + 0.18, 0.72, 0.72, 0.28, creamM, { a: tyaw });
      }
      return;
    }
    // m48: plate-glass shopfront — kickplate, display windows, recessed door, sign band, thick awning, varied parapet
    const kickH = 0.40 + Math.floor(r * 3) * 0.07;
    let signH = 0.82 + Math.floor(r * 4) * 0.08;
    if (name === 'PARK KAFE') signH = 1.36;
    const awnD = 1.62 + Math.floor(r * 3) * 0.18;
    const awnT = 0.42 + Math.floor(r * 3) * 0.08;
    const parapet = 0.18 + Math.floor(hv(name + 'p') * 6) * 0.22;
    const doorW = Math.min(1.2, Math.max(0.9, w * 0.26));
    const doorOff = (r > 0.5 ? 1 : -1) * Math.min(w * 0.22, Math.max(0.2, w / 2 - doorW / 2 - 0.4));
    const vi = Math.floor(r * 4);
    const baseH = 2.82;
    const corn = corniceA[Math.floor(hv(name + 'c') * corniceA.length)];
    K.box(x + ox * 0.06, y + oy * 0.06, z, w, 0.12, baseH, panelM, { a: tyaw });
    K.box(x + ox * 0.16, y + oy * 0.16, z, w * 0.98, 0.12, kickH, kickM[Math.floor(r * kickM.length)], { a: tyaw });
    const dx = x + tx * doorOff, dy = y + ty * doorOff;
    K.box(dx + ox * 0.02, dy + oy * 0.02, z, doorW + 0.16, 0.28, 2.55, dark, { a: tyaw });
    K.plane(dx - ox * 0.08, dy - oy * 0.08, z + 1.28, doorW * 0.88, 2.4, doorMat(), oyaw + Math.PI / 2);
    K.box(dx + ox * 0.14, dy + oy * 0.14, z + 2.5, doorW + 0.2, 0.14, 0.12, frameM, { a: tyaw });
    const win = (along, ww) => {
      if (ww < 0.7) return;
      const cx = x + tx * along, cy = y + ty * along;
      const wh = 2.55 - kickH;
      K.box(cx + ox * 0.15, cy + oy * 0.15, z + kickH, ww, 0.10, wh, frameM, { a: tyaw });
      K.plane(cx + ox * 0.22, cy + oy * 0.22, z + kickH + wh / 2, Math.max(0.5, ww - 0.16), Math.max(0.5, wh - 0.16), shopWin(vi), oyaw + Math.PI / 2);
      if (ww > 2.4) K.box(cx + ox * 0.22, cy + oy * 0.22, z + kickH + 0.08, 0.07, 0.07, wh - 0.16, frameM, { a: tyaw });
    };
    const leftLo = -w / 2 + 0.12, leftHi = doorOff - doorW / 2 - 0.12;
    const rightLo = doorOff + doorW / 2 + 0.12, rightHi = w / 2 - 0.12;
    win((leftLo + leftHi) / 2, leftHi - leftLo);
    win((rightLo + rightHi) / 2, rightHi - rightLo);
    // end pilasters
    for (const s of [-w / 2 + 0.08, w / 2 - 0.08]) K.box(x + tx * s + ox * 0.14, y + ty * s + oy * 0.14, z, 0.16, 0.16, baseH, frameM, { a: tyaw });
    // sign band
    const bandZ = 2.72;
    K.box(x + ox * 0.14, y + oy * 0.14, z + bandZ, w, 0.16, signH, tint(parseInt(bg.slice(1), 16) || 0x2a2a28), { a: tyaw });
    K.plane(x + ox * 0.24, y + oy * 0.24, z + bandZ + signH * 0.52, Math.min(Math.max(w * 0.96, 2.6), w - 0.06), Math.max(0.78, signH * 0.90), signMat(name, sub, bg, fg, 'r20-' + name + sub), oyaw + Math.PI / 2);
    // m49: perpendicular hanging blades so long names and Park Kafe read down the street
    if (name === 'PARK KAFE' || name === 'GOLDEN DRAGON' || name === 'TAX PREP' || /FARMERS/.test(name)) {
      const bladeH = name === 'PARK KAFE' ? 1.5 : 1.12, bladeW = name === 'PARK KAFE' ? 1.15 : 0.98;
      const tx = Math.cos(tyaw), ty = Math.sin(tyaw);
      // m51: Park Kafe blade sits on the east (Corner Grocery) side so it doesn't cover "breakfast · lunch"
      const along = name === 'PARK KAFE' ? -w * 0.28 : 0;
      const hx = x + tx * along + ox * 1.38, hy = y + ty * along + oy * 1.38, hz = z + (name === 'PARK KAFE' ? 2.45 : 2.2);
      const btitle = /FARMERS/.test(name) ? 'FARMERS' : name, bsub = name === 'PARK KAFE' ? '' : (/FARMERS/.test(name) ? 'CREDIT' : sub);
      K.plane(hx, hy, hz, bladeW, bladeH, signMat(btitle, bsub, bg, fg, 'r20b-' + name), tyaw);
      K.plane(hx, hy, hz, bladeW, bladeH, signMat(btitle, bsub, bg, fg, 'r20b-' + name), tyaw + Math.PI);
    }
    // thick box awning
    const awnZ = z + bandZ + signH - 0.04;
    K.box(x + ox * (awnD / 2 + 0.10), y + oy * (awnD / 2 + 0.10), awnZ, Math.max(2.2, w * 0.94), awnD, awnT, awnM(awn), { a: tyaw, top: true });
    K.box(x + ox * (awnD + 0.10), y + oy * (awnD + 0.10), awnZ - 0.08, Math.max(2.2, w * 0.94), 0.08, awnT + 0.10, frameM, { a: tyaw });
    for (const s of [-1, 1]) K.box(x + tx * (w * 0.47) * s + ox * (awnD / 2 + 0.10), y + ty * (w * 0.47) * s + oy * (awnD / 2 + 0.10), awnZ, 0.08, awnD, awnT, awnM(awn), { a: tyaw });
    // cornice + varied parapet / false front (upper floors stay brick)
    K.box(x + ox * 0.10, y + oy * 0.10, z + e - 0.08, w + 0.28, 0.48, 0.30, corn, { a: tyaw });
    if (parapet > 0.25) {
      K.box(x + ox * 0.08, y + oy * 0.08, z + e + 0.18, w * (0.7 + (r * 0.25)), 0.20, parapet, corn, { a: tyaw });
      K.box(x + ox * 0.12, y + oy * 0.12, z + e + 0.18 + parapet, w * (0.7 + (r * 0.25)) + 0.16, 0.32, 0.14, corn, { a: tyaw });
    }
  };
  for (const [x, y, w, oyaw, tyaw, name, sub, bg, fg, awn, e, special] of SHOPS) {
    const keepWide = special === 'roxy' || /FRIENDSHIP|WHITE BUFFALO|PARK KAFE/.test(name);
    if (w > 16.5 && !keepWide) {
      const n = w > 28 ? 3 : 2, bw = w / n, tx = Math.cos(tyaw), ty = Math.sin(tyaw), start = -w / 2 + bw / 2;
      for (let i = 0; i < n; i++) {
        const extra = i === 0 ? [name, sub, bg, fg] : (EXTRA[ex++] || [name, sub, bg, fg]);
        bay(x + tx * (start + i * bw), y + ty * (start + i * bw), bw - 0.45, oyaw, tyaw, extra[0], extra[1], extra[2], extra[3], awn, e, '');
      }
    } else bay(x, y, w, oyaw, tyaw, name, sub, bg, fg, awn, e, special);
  }
  // m69: 2000s cobra lamps on both kerbs of 20th St W (Ave A–H). Arms point at the street; never in the carriageway (y 1264.5–1275).
  { const gz = (x, y) => { const z = ground.at(x, y); return Number.isFinite(z) ? z : 0; };
    const pole = tint(0x2a2e32), head = tint(0x3a3e44);
    for (let x = -1390; x <= -920; x += 28) {
      for (const [y, dir] of [[1261.2, 1], [1276.8, -1]]) {
        const z = gz(x, y);
        K.cyl(x, y, z, 0.08, 6.4, pole, { c: true });
        K.box(x, y + dir * 0.75, z + 6.25, 0.12, 1.6, 0.1, pole, {});
        K.box(x, y + dir * 1.3, z + 6.1, 0.36, 0.5, 0.12, head, {});
      }
    }
  }
  K.build(scene);
}

function dressConfedStreet(scene, ground, col, doors) {
  const K = new Kit({ col, ground, name: 'confed-ext' });
  const brick = tint(0xb8a090), steel = tint(0x3a3a3e), glass = tint(0x6a8aaa), cream = tint(0xd8d0c4), lamp = tint(0xffd890);
  const asphalt = tint(0x35363a), lineW = tint(0xfff6dc), concrete = tint(0xc4c0b4), hedge = tint(0x4e5e3c);
  const dockC = tint(0xb8b4aa), rustS = tint(0x5a3a2a), dark = tint(0x2a2a2e);
  const gz = (x, y) => ground.at(x, y);
  // OSM way/261298860 facades (door midpoints). `a` is along-facade, outward points away from the mall centre.
  const MC = [-4182.0, 2094.4];
  const outV = (a, ox, oy) => {
    const r1 = [Math.sin(a), -Math.cos(a)], r2 = [-Math.sin(a), Math.cos(a)];
    return (ox - MC[0]) * r1[0] + (oy - MC[1]) * r1[1] > 0 ? r1 : r2;
  };
  const FAC = {
    south: { o: [-4211.0, 2026.2], a: Math.atan2(-28.8, 95.2), L: 99.5, yaw: -Math.PI / 2, label: 'PARKING' },
    west: { o: [-4254.65, 2068.5], a: Math.atan2(65.4, 19.7), L: 68.3, yaw: Math.PI, label: 'CONFEDERATION DR' },
    north: { o: [-4162.6, 2145.9], a: Math.atan2(62.4, 118.4), L: 133.8, yaw: Math.PI / 2, label: 'LAURIER DR' },
    east: { o: [-4104.0, 2145.5], a: Math.atan2(-57.2, -17.4), L: 59.8, yaw: 0, label: 'CIRCLE DR' }
  };
  for (const f of Object.values(FAC)) { f.ux = Math.cos(f.a); f.uy = Math.sin(f.a); const v = outV(f.a, f.o[0], f.o[1]); f.vx = v[0]; f.vy = v[1]; f.yaw = Math.atan2(f.vy, f.vx); }
  const P = (f, along, out) => [f.o[0] + f.ux * along + f.vx * out, f.o[1] + f.uy * along + f.vy * out];
  // keep cars/paint out of the mall, the west PetLand pad, arterials, and door aprons
  const MALLP = [[-4095.30, 2174.10], [-4112.70, 2116.90], [-4122.20, 2111.70], [-4123.40, 2108.40], [-4131.50, 2110.80], [-4133.10, 2105.30], [-4135.00, 2104.10], [-4163.40, 2011.80], [-4258.60, 2040.60], [-4264.50, 2035.80], [-4244.80, 2101.20], [-4268.60, 2108.80], [-4265.50, 2119.10], [-4223.50, 2107.60], [-4221.80, 2114.70], [-4103.40, 2177.10]];
  const PETP = [[-4290.60, 2115.60], [-4244.80, 2101.20], [-4264.50, 2035.80], [-4305.40, 2048.30], [-4292.70, 2090.60], [-4297.70, 2093.00]];
  const pip = (poly, x, y) => { let c = false; for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) { const [xi, yi] = poly[i], [xj, yj] = poly[j]; if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / ((yj - yi) || 1e-9) + xi) c = !c; } return c; };
  const dseg = (x, y, a, b) => { const dx = b[0] - a[0], dy = b[1] - a[1], L2 = dx * dx + dy * dy || 1, t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (y - a[1]) * dy) / L2)); return Math.hypot(x - (a[0] + dx * t), y - (a[1] + dy * t)); };
  const ROADS = [
    [[-4156, 1757], [-4300, 1991], [-4346, 2090], [-4365, 2138], [-4381, 2184]],
    [[-4315, 2150], [-4223, 2174], [-4146, 2241]],
    [[-4055, 1757], [-4049, 1724], [-3957, 2039], [-3929, 2172]]
  ];
  const nearRoad = (x, y, rad = 9) => { for (const pl of ROADS) for (let i = 0; i < pl.length - 1; i++) if (dseg(x, y, pl[i], pl[i + 1]) < rad) return true; return false; };
  const inApron = (x, y) => ['south', 'west', 'north'].some(k => { const f = FAC[k], dx = x - f.o[0], dy = y - f.o[1], al = dx * f.ux + dy * f.uy, ou = dx * f.vx + dy * f.vy; return Math.abs(al) < 10 && ou > -1 && ou < 8; });
  const blocked = (x, y) => pip(MALLP, x, y) || pip(PETP, x, y) || nearRoad(x, y, 9) || inApron(x, y);

  const entries = [
    { k: 'north', x: FAC.north.o[0], y: FAC.north.o[1], nx: FAC.north.vx, ny: FAC.north.vy, label: 'LAURIER DR', yaw: FAC.north.yaw },
    { k: 'west', x: FAC.west.o[0], y: FAC.west.o[1], nx: FAC.west.vx, ny: FAC.west.vy, label: 'CONFEDERATION DR', yaw: FAC.west.yaw },
    { k: 'south', x: FAC.south.o[0], y: FAC.south.o[1], nx: FAC.south.vx, ny: FAC.south.vy, label: 'PARKING', yaw: FAC.south.yaw }
  ];
  for (const e of entries) {
    const z = gz(e.x, e.y), px = -e.ny, py = e.nx;
    // steel-framed glass vestibule, 7 m wide × 3.4 m out × 3.4 m tall, open on the lot side (door anim plays at alsoIn, 5 m out)
    for (const s of [-1, 1]) {
      const sx = e.x + px * s * 3.3 + e.nx * 1.7, sy = e.y + py * s * 3.3 + e.ny * 1.7;
      K.box(sx, sy, z, 3.2, 0.12, 3.2, glass, { c: true, a: e.yaw });
      K.box(sx, sy, z + 3.2, 3.3, 0.2, 0.2, steel, { a: e.yaw });
    }
    const rx = e.x + e.nx * 1.7, ry = e.y + e.ny * 1.7;
    K.box(rx, ry, z + 3.35, 3.4, 6.8, 0.18, steel, { a: e.yaw });
    // m67: lit interior glass at the wall so the vestibules don't read as empty dark bays
    const litG = M('cf-litglass', () => new THREE.MeshBasicMaterial({
      map: canvasTex(128, 192, (g, w, h) => {
        const grd = g.createLinearGradient(0, 0, 0, h);
        grd.addColorStop(0, '#fff6d8'); grd.addColorStop(0.4, '#e8c888'); grd.addColorStop(1, '#c9a060');
        g.fillStyle = grd; g.fillRect(0, 0, w, h);
        g.strokeStyle = '#2a2e34'; g.lineWidth = 5; g.strokeRect(2, 2, w - 4, h - 8);
        g.beginPath(); g.moveTo(w / 2, 2); g.lineTo(w / 2, h - 6); g.moveTo(2, h * 0.52); g.lineTo(w - 2, h * 0.52); g.stroke();
        g.fillStyle = '#1a1612'; g.fillRect(0, h - 8, w, 8);
      })
    }));
    K.box(e.x + e.nx * 0.25, e.y + e.ny * 0.25, z, 0.1, 6.4, 2.85, litG, { a: e.yaw });
    // m43: a wider steel entrance canopy over the vestibule (does not skip the door)
    const cw = e.label === 'PARKING' ? 14.0 : 11.0;
    K.box(e.x + e.nx * 5.2, e.y + e.ny * 5.2, z + 3.85, 6.4, cw, 0.22, steel, { a: e.yaw });
    K.box(e.x + e.nx * 5.2, e.y + e.ny * 5.2, z + 4.07, 6.6, cw + 0.4, 0.28, cream, { a: e.yaw });
    for (const s of [-1, 1]) {
      const sx = e.x + px * s * (cw * 0.42) + e.nx * 7.8, sy = e.y + py * s * (cw * 0.42) + e.ny * 7.8;
      K.cyl(sx, sy, z, 0.12, 3.9, steel, { c: true });
    }
    const th = e.label === 'PARKING' ? 7.8 : 5.4;
    const tw = e.label === 'PARKING' ? 16.0 : 11.0;
    K.box(e.x + e.nx * 0.6, e.y + e.ny * 0.6, z + 4.6, 4.0, tw, th, cream, { c: true, a: e.yaw });
    K.box(e.x + e.nx * 0.6, e.y + e.ny * 0.6, z + 4.6 + th, 4.4, tw + 0.8, 0.45, brick, { a: e.yaw });
    const sm = signMat('CONFEDERATION MALL', e.label, '#1a3a6a', '#ffffff', 'confed-' + e.label);
    K.plane(e.x + e.nx * 2.7, e.y + e.ny * 2.7, z + 4.6 + th - 1.4, e.label === 'PARKING' ? 12.0 : 8.4, 1.5, sm, e.yaw + Math.PI / 2);
  }

  // ---------- m43 massing: anchor boxes (parody if still open, real if closed), stepped roof, loading docks ----------
  const anchorBox = (fac, along, out, lx, ly, h, wall, fascia, name, sub, bg, fg, sides) => {
    const [x, y] = P(fac, along, out), z = gz(x, y), a = fac.a + Math.PI / 2;
    // Kit.box lx is along yaw; yaw = facade tangent, so lx = along-facade, ly = depth (outward)
    K.box(x, y, z, lx, ly, h, wall, { c: true, a: fac.a });
    K.box(x, y, z + h, lx + 0.8, ly + 0.8, 0.45, fascia, { a: fac.a });
    const sm = signMat(name, sub, bg, fg, 'anc-' + name);
    for (const [al, ou, yaw] of sides) {
      const [sx, sy] = P(fac, along + al, out + ou);
      K.plane(sx, sy, z + h - 1.55, Math.min(lx * 0.5, 11.2), 2.9, sm, yaw + Math.PI / 2);   // m45: compact + kit heading (yaw+90) so the whole name faces the lot
    }
    return [x, y, z, h];
  };
  // SAFEWEIGH — on the existing west pad (OSM PetLand bump; 2009 grocery bay), split around the west door so the vestibule stays open.
  const swWall = tint(0xc8b8b0), swFas = tint(0xc81e1e);
  // out=18, ly=18: front at out=9 (past the 8 m door canopy), 18 m gap at the west door (along ±9)
  anchorBox(FAC.west, -22, 18, 22, 18, 7.4, swWall, swFas, 'SAFEWEIGH', 'ingredients for life', '#c81e1e', '#ffffff', [
    [0, 9.1, FAC.west.yaw], [-11.2, 0, FAC.south.yaw]   // m46: south face, above the 4.6 m PetLand brick
  ]);
  anchorBox(FAC.west, 22, 18, 22, 18, 7.4, swWall, swFas, 'SAFEWEIGH', 'ingredients for life', '#c81e1e', '#ffffff', [
    [0, 9.1, FAC.west.yaw], [0, 0, FAC.south.yaw]
  ]);
  // WALLYMART — east end (interior u=150–178). Biggest box, blue + gold. Back face sits ~18 m out; docks go just beyond it.
  const wmWall = tint(0xc8c4bc), wmFas = tint(0x1a5aa8);
  anchorBox(FAC.east, 0, 8, 44, 20, 8.8, wmWall, wmFas, 'WALLYMART', 'always low prices-ish', '#1a5aa8', '#f0c81a', [
    [16, 10.1, FAC.east.yaw], [-18, 4, FAC.north.yaw], [18, 4, FAC.south.yaw]
  ]);
  // SPORT MART (real, closed 2011) — west half of the south facade.
  const smWall = tint(0xb8c0c8), smFas = tint(0x1a3a8a);
  anchorBox(FAC.south, -28, 4, 22, 10, 6.4, smWall, smFas, 'SPORT MART', 'hockey · skate · ball', '#1a3a8a', '#ffffff', [
    [4, 5.1, FAC.south.yaw]
  ]);
  // PETLANDIA (parody) — east half of the south facade, third anchor bay.
  const plWall = tint(0xd0c4b0), plFas = tint(0xe8701a);
  anchorBox(FAC.south, 28, 4, 24, 10, 6.6, plWall, plFas, 'PETLANDIA', 'pets · aquariums · supplies', '#e8701a', '#1a1a1a', [
    [6, 5.1, FAC.south.yaw]
  ]);
  // stepped roofline along the mall spine (above the 4.6 m OSM lid), plus mechanical penthouses
  const roofA = FAC.south.a, roofM = tint(0x9a948c), roofD = tint(0x7a746c);
  for (const [x, y, sx, sy, h] of [[-4198, 2088, 48, 22, 2.4], [-4164, 2118, 36, 18, 1.6], [-4224, 2064, 28, 16, 1.8], [-4136, 2096, 22, 14, 3.2]]) {
    const z = gz(x, y);
    K.box(x, y, z + 4.6, sx, sy, h, h > 2.5 ? roofD : roofM, { c: true, a: roofA });
  }
  for (const [x, y, sx, sy] of [[-4188, 2100, 14, 9], [-4220, 2088, 11, 7], [-4150, 2070, 10, 8], [-4228, 2042, 16, 10], [-4180, 2046, 12, 8]]) {
    const z = gz(x, y);
    K.box(x, y, z + 6.8, sx, sy, 2.8, tint(0x8a8680), { c: true, a: roofA });
    K.cyl(x + sx * 0.25, y, z + 9.6, 0.4, 2.4, steel, { c: true });
  }
  // long south fascia between the two junior anchors (clear of the door apron)
  {
    const [x, y] = P(FAC.south, 0, 0.4), z = gz(x, y);
    K.box(x, y, z + 4.6, 0.5, 18, 1.5, cream, { a: FAC.south.a });
    const fascia = M('confed-south-fascia-m67', () => new THREE.MeshBasicMaterial({ map: signTex(1024, 192, '#1a3a6a', [{ t: 'CONFEDERATION MALL', size: 110, color: '#ffffff', glow: '#0a2040', blur: 2 }], { grime: false }), side: THREE.DoubleSide }));
    K.plane(...P(FAC.south, 0, 0.7), z + 5.55, 22, 1.55, fascia, FAC.south.yaw + Math.PI / 2);
  }
  // loading docks on the east / Wallymart back (~22–28 m out), still well west of Circle Drive (~40 m)
  for (let i = 0; i < 4; i++) {
    const along = -16 + i * 9, [x, y] = P(FAC.east, along, 24), z = gz(x, y);
    if (nearRoad(x, y, 10)) continue;
    K.box(x, y, z, 8.5, 7.2, 1.25, dockC, { c: true, a: FAC.east.a, top: true });
    K.box(...P(FAC.east, along, 20.2), z + 1.25, 0.25, 5.2, 0.22, rustS, { a: FAC.east.a });
    K.box(...P(FAC.east, along, 18.4), z + 1.25, 0.16, 4.4, 3.6, dark, { a: FAC.east.a });
    K.box(...P(FAC.east, along, 22.5), z + 4.6, 5.5, 6.0, 0.18, steel, { a: FAC.east.a });
    for (const s of [-2.6, 2.6]) { const [px, py] = P(FAC.east, along + s, 26.5); K.cyl(px, py, z + 1.25, 0.1, 3.4, steel, { c: true }); }
  }
  // m44: wrecked box trucks / trailers backed into the east dock bays (kept west of Circle Drive)
  {
    const cabM = tint(0x2a2a30), tire = tint(0x1a1a1c);
    const bodies = [tint(0xe8e4d8), tint(0x2a4a7a), tint(0xa83a32), tint(0xc8a048)];
    const dockTruck = (fac, along, out, kind, colr) => {
      const [x, y] = P(fac, along, out); if (nearRoad(x, y, 10)) return;
      const z = gz(x, y), yaw = Math.atan2(fac.vy, fac.vx);
      const ux = Math.cos(yaw), uy = Math.sin(yaw);
      const boxOut = kind === 'trailer' ? 0 : 1.2;
      K.box(x + fac.vx * boxOut, y + fac.vy * boxOut, z + 0.45, 6.4, 2.55, 2.9, colr, { c: true, a: yaw });
      K.box(x + fac.vx * boxOut, y + fac.vy * boxOut, z + 3.35, 6.6, 2.7, 0.12, tint(0x4a4a4e), { a: yaw });
      if (kind !== 'trailer') {
        const cx = x + fac.vx * 4.6, cy = y + fac.vy * 4.6;
        K.box(cx, cy, z + 0.45, 2.3, 2.35, 2.15, cabM, { c: true, a: yaw });
        K.box(cx + fac.vx * 0.7, cy + fac.vy * 0.7, z + 1.55, 0.08, 2.0, 0.85, glass, { a: yaw });
      }
      for (const [al, ou] of [[-1.8, 2.4], [1.8, 2.4], [-1.8, 5.6], [1.8, 5.6]]) {
        if (kind === 'trailer' && ou > 4) continue;
        const [wx, wy] = P(fac, along + al, out + ou);
        K.cyl(wx, wy, z, 0.42, 0.85, tire, { c: true });
      }
    };
    const kinds = ['truck', 'trailer', 'truck', 'truck'];
    for (let i = 0; i < 4; i++) {
      const along = -16 + i * 9;
      dockTruck(FAC.east, along, 31.5, kinds[i], bodies[i]);
    }
  }
  // m45: packed concrete dock yard so the east apron isn't a terrain/landcover seam (kept west of Circle Drive)
  {
    const yard = tint(0x9a9690);
    const along0 = -20, along1 = 16, out0 = 18, out1 = 42;
    const midA = (along0 + along1) / 2, midO = (out0 + out1) / 2;
    const [x, y] = P(FAC.east, midA, midO);
    if (!nearRoad(x, y, 12)) {
      const lx = (along1 - along0), ly = (out1 - out0);   // lx along facade, ly outward
      const z = gz(x, y);
      K.box(x, y, z - 0.02, lx, ly, 0.1, yard, { c: true, a: FAC.east.a, top: true });
    }
  }
  // grocery receiving on the north end of the Safeweigh pad, still south of Laurier
  for (let i = 0; i < 2; i++) {
    const along = 28 + i * 8, [x, y] = P(FAC.west, along, 16), z = gz(x, y);
    if (nearRoad(x, y, 10) || pip(MALLP, x, y)) continue;
    K.box(x, y, z, 8.0, 6.5, 1.2, dockC, { c: true, a: FAC.west.a, top: true });
    K.box(...P(FAC.west, along, 12.8), z + 1.2, 0.16, 4.2, 3.4, dark, { a: FAC.west.a });
    if (i === 0) {
      const [tx, ty] = P(FAC.west, along, 19); if (!nearRoad(tx, ty, 10)) {
        const z2 = gz(tx, ty), yaw = Math.atan2(FAC.west.vy, FAC.west.vx);
        K.box(tx, ty, z2 + 0.45, 6.2, 2.5, 2.8, tint(0xc8b8a0), { c: true, a: yaw });
        K.box(tx + FAC.west.vx * 4.4, ty + FAC.west.vy * 4.4, z2 + 0.45, 2.2, 2.3, 2.1, tint(0x2e2e32), { c: true, a: yaw });
      }
    }
  }

  // pylons in the lot, not in Confederation Dr — m69: taller lot pylon + a second approach pylon readable from the drive
  const pylonM = M('confed-pylon-m69', () => new THREE.MeshBasicMaterial({ map: signTex(1280, 400, '#1a3a6a', [{ t: 'CONFEDERATION', size: 92, color: '#ffffff', glow: '#0a2040', blur: 2, y: 140 }, { t: 'MALL', size: 78, color: '#ffffff', glow: '#0a2040', blur: 2, y: 290 }], { grime: false }), side: THREE.DoubleSide }));
  const raisePylon = (px, py, postH, boardW, boardH, yaw = 0) => {
    const pz = gz(px, py), nx = Math.sin(yaw), ny = -Math.cos(yaw);
    K.box(px, py, pz, 0.9, 0.9, postH, steel, { c: true });
    K.box(px, py, pz + postH, 1.0, boardW + 0.4, boardH + 0.5, tint(0x1a3a6a), { c: true, a: yaw });
    K.plane(px + 0.55 * nx, py + 0.55 * ny, pz + postH + boardH * 0.5, boardW, boardH, pylonM, yaw);
    K.plane(px - 0.55 * nx, py - 0.55 * ny, pz + postH + boardH * 0.5, boardW, boardH, pylonM, yaw + Math.PI);
  };
  raisePylon(-4316, 1988, 16.4, 9.6, 4.4, 0);   // SW lot
  raisePylon(-4330, 2105, 18.5, 10.4, 4.8, Math.atan2(-4388 - (-4330), -(2188 - 2105)));  // faces the Confederation Dr approach cam

  // ---------- m43 lot: facade-aligned stalls, paint, islands, cart corrals, banners, crosswalks ----------
  const pave = (x, y, lx, ly, a = 0) => { const z = gz(x, y); K.box(x, y, z - 0.04, lx, ly, 0.08, asphalt, { a }); };
  const stallRow = (fac, along0, out0, n, face) => {
    const stop = tint(0xe0b83a), a = fac.a, yawStall = a + Math.PI / 2;
    const midA = along0 + n * 2.7 * 0.5;
    const [cx, cy] = P(fac, midA, out0), z = gz(cx, cy);
    for (let i = 0; i <= n; i++) {
      const [x, y] = P(fac, along0 + i * 2.7, out0);
      K.box(x, y, z + 0.06, 5.0, 0.50, 0.24, lineW, { a: yawStall });
    }
    K.box(...P(fac, midA, out0 + 2.5), z + 0.06, 0.50, n * 2.7, 0.24, lineW, { a: yawStall });
    K.box(...P(fac, midA, out0 - 2.5), z + 0.06, 0.50, n * 2.7, 0.24, lineW, { a: yawStall });
    for (let i = 0; i < n; i++) {
      const [x1, y1] = P(fac, along0 + (i + 0.5) * 2.7, out0 + 2.15);
      const [x2, y2] = P(fac, along0 + (i + 0.5) * 2.7, out0 - 2.15);
      K.box(x1, y1, z + 0.03, 0.22, 1.8, 0.22, stop, { c: true, a: yawStall });
      K.box(x2, y2, z + 0.03, 0.22, 1.8, 0.22, stop, { c: true, a: yawStall });
    }
    // stall centres for cars (one per stall, heading along ±out)
    const spots = [];
    for (let i = 0; i < n; i++) {
      const al = along0 + (i + 0.5) * 2.7, [x, y] = P(fac, al, out0);
      if (blocked(x, y)) continue;
      const head = Math.atan2(fac.vy, fac.vx) + (face < 0 ? Math.PI : 0);
      spots.push({ x, y, a: head, al, out: out0 });
    }
    return spots;
  };
  const island = (x, y, lx, ly, a = 0) => {
    if (blocked(x, y) && !inApron(x, y)) return;
    if (nearRoad(x, y, 8) || pip(MALLP, x, y) || pip(PETP, x, y)) return;
    const z = gz(x, y);
    K.box(x, y, z, lx, ly, 0.18, concrete, { c: true, a });
    K.box(x, y, z + 0.18, Math.max(0.6, lx - 0.5), Math.max(0.6, ly - 0.5), 0.55, hedge, { a });
  };
  const corral = (x, y, a) => {
    if (blocked(x, y)) return;
    const z = gz(x, y), rail = tint(0x8a9094), cart = tint(0x6a6e72);
    // two steel rails, 1.05 m high, 2.4 × 1.7 m bay
    for (const s of [-0.85, 0.85]) {
      const rx = x + Math.cos(a + Math.PI / 2) * s, ry = y + Math.sin(a + Math.PI / 2) * s;
      K.box(rx, ry, z, 2.4, 0.07, 1.05, rail, { c: true, a });
      for (const t of [-1.1, 1.1]) K.cyl(rx + Math.cos(a) * t, ry + Math.sin(a) * t, z, 0.06, 1.05, rail, { c: true });
    }
    for (let i = 0; i < 4; i++) {
      const cx = x + Math.cos(a) * (i * 0.42 - 0.6), cy = y + Math.sin(a) * (i * 0.42 - 0.6);
      K.box(cx, cy, z, 0.85, 0.52, 1.0, cart, { c: true, a: a + 0.04 * (i - 1) });
      K.box(cx, cy, z + 0.55, 0.7, 0.48, 0.08, tint(0x3a3a3e), { a });
    }
  };
  const xwalk = (fac, along, out0, out1) => {
    const n = 8, span = out1 - out0, step = span / n;
    for (let i = 0; i < n; i++) {
      const [x, y] = P(fac, along, out0 + (i + 0.5) * step), z = gz(x, y);
      K.box(x, y, z + 0.06, Math.abs(step) * 0.6, 3.6, 0.16, lineW, { a: fac.a + Math.PI / 2 });
    }
  };

  // south lot — facade-aligned, from the 8 m door apron out to ~96 m (stops north of the commercial pad at y≈1904)
  {
    const [cx, cy] = P(FAC.south, 0, 52);
    pave(cx, cy, 108, 96, FAC.south.a);
    const rows = [10.5, 22.5, 34.5, 46.5, 58.5, 70.5, 82.5, 94.5];
    const carSpots = [];
    rows.forEach((out, ri) => { carSpots.push(...stallRow(FAC.south, -54, out, 40, ri % 2 ? 1 : -1)); });
    for (const al of [-40, -16, 16, 40]) for (const out of [16.5, 40.5, 64.5, 88.5]) island(...P(FAC.south, al, out), 8, 1.6, FAC.south.a);
    for (const [al, out] of [[-40, 16.5], [16, 16.5], [-16, 40.5], [40, 64.5], [-40, 88.5]]) corral(...P(FAC.south, al, out), FAC.south.a);
    xwalk(FAC.south, 0, 8, 22);   // from the south doors across the first aisle
    FAC.south._cars = carSpots;
  }
  // west lot — only south of the PetLand pad and a thin strip west of it, never in Confederation Dr
  {
    const carSpots = [];
    // south of PetLand (y ≲ 2036): two rows off the SW corner
    carSpots.push(...stallRow(FAC.south, -70, 22.5, 12, 1));
    carSpots.push(...stallRow(FAC.south, -70, 34.5, 12, -1));
    pave(...P(FAC.south, -70, 28), 36, 28, FAC.south.a);
    FAC.west._cars = carSpots.filter(s => !blocked(s.x, s.y));
  }
  // north lot — two rows, clipped so Laurier (west end ~y 2168) stays clear
  {
    const carSpots = [];
    pave(...P(FAC.north, 20, 22), 80, 28, FAC.north.a);
    carSpots.push(...stallRow(FAC.north, -20, 14, 28, 1));
    carSpots.push(...stallRow(FAC.north, -20, 28, 28, -1));
    for (const al of [-8, 16, 40]) island(...P(FAC.north, al, 21), 8, 1.6, FAC.north.a);
    xwalk(FAC.north, 0, 6, 14);
    FAC.north._cars = carSpots;
  }

  // lot lamps + vertical banners (parking fields only)
  const bannerMat = (text, sub, bg, fg, key) => M('bn' + key, () => {
    const c = document.createElement('canvas'); c.width = 128; c.height = 256; const g = c.getContext('2d');
    g.fillStyle = bg; g.fillRect(0, 0, 128, 256);
    g.fillStyle = 'rgba(255,255,255,0.1)'; g.fillRect(0, 0, 128, 10); g.fillRect(0, 246, 128, 10);
    g.save(); g.translate(64, 128); g.rotate(-Math.PI / 2); g.fillStyle = fg; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.font = 'bold 28px Questrial, sans-serif'; g.fillText(text, 0, -8);
    if (sub) { g.font = '16px Questrial, sans-serif'; g.globalAlpha = 0.85; g.fillText(sub, 0, 16); }
    g.restore();
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
    return new THREE.MeshBasicMaterial({ map: t, side: THREE.DoubleSide });
  });
  const BANNERS = [
    ['CONFEDERATION', 'MALL', '#1a3a6a', '#ffffff'],
    ['WALLYMART', 'always low prices-ish', '#1a5aa8', '#f0c81a'],
    ['SAFEWEIGH', 'ingredients for life', '#c81e1e', '#ffffff'],
    ['SPORT MART', 'hockey · skate · ball', '#1a3a8a', '#ffffff'],
    ['PETLANDIA', 'pets · supplies', '#e8701a', '#1a1a1a']
  ];
  const lampPts = [];
  for (const al of [-40, -16, 8, 32, 48]) for (const out of [16.5, 40.5, 64.5, 88.5]) lampPts.push([...P(FAC.south, al, out), FAC.south.a]);
  for (const al of [-8, 16, 40]) lampPts.push([...P(FAC.north, al, 21), FAC.north.a]);
  lampPts.forEach(([x, y, a], i) => {
    if (nearRoad(x, y, 8) || pip(MALLP, x, y) || pip(PETP, x, y)) return;
    const z = gz(x, y);
    K.cyl(x, y, z, 0.12, 8, steel, { c: true });
    K.box(x, y, z + 8, 1.4, 0.4, 0.2, steel, { a });
    K.box(x, y, z + 7.85, 0.7, 0.35, 0.12, lamp, { a });
    const [bt, bs, bg, fg] = BANNERS[i % BANNERS.length];
    const bx = x + Math.cos(a) * 0.22, by = y + Math.sin(a) * 0.22;
    K.plane(bx, by, z + 5.4, 0.9, 2.4, bannerMat(bt, bs, bg, fg, bt + i), a + Math.PI / 2);
    (window.__LAMPQ ||= []).push([x, y, 0]);
  });

  K.build(scene);
  const allCars = [...(FAC.south._cars || []), ...(FAC.west._cars || []), ...(FAC.north._cars || [])];
  parkConfedCars(scene, ground, col, allCars);
}

// m43: early-2000s parked cars in Confed stalls (abandoned feel). Uses the shared cars.js prototypes when they are ready.
// Stall centres only — never in Confederation Dr / Laurier / Circle / 22nd, never on the mall or PetLand pad.
// m66: shared suburban-mall lot life + facade depth. Instanced cars, shared M() mats. Used by Market, Lawson, Centre.
function parkMallCars(scene, ground, col, spots, name, skipFn) {
  const C = window.__CARS, protos = C?.userData?.protos, PAINT = C?.userData?.PAINT, DIM = C?.userData?.DIM;
  if (!protos || !spots.length) return;
  const MODELS = ['civic', 'sunfire', 'caravan', 'crownvic', 'f150', 'silverado'];
  const COLS = ['silver', 'white', 'maroon', 'darkgreen', 'navy', 'black', 'champagne', 'red', 'rust'];
  const hs = (n) => { let x = Math.sin(n * 71.9 + 5.3) * 43758.5453; return x - Math.floor(x); };
  const list = [];
  for (const s of spots) {
    const k = hs(s.x * 3.1 + s.y * 0.7);
    if (skipFn ? skipFn(s, k) : k < (s.skip ?? 0.32)) continue;
    const m = MODELS[Math.floor(hs(s.y * 2.2) * MODELS.length) % MODELS.length];
    if (!protos[m] || !DIM[m]) continue;
    const burnt = k > 0.955, rust = !burnt && k > 0.88;
    const jitter = (hs(s.x + s.y) - 0.5) * 0.22, jy = (hs(s.x * 1.7) - 0.5) * 0.18;
    const yaw = s.a + (hs(s.x * 0.5 + s.y) - 0.5) * 0.22;
    list.push({ m, x: s.x + Math.cos(s.a + Math.PI / 2) * jitter, y: s.y + Math.sin(s.a + Math.PI / 2) * jy, a: yaw, c: burnt ? 'burnt' : rust ? 'rust' : COLS[Math.floor(hs(s.y) * COLS.length) % COLS.length], wreck: true, burnt });
  }
  const grp = new THREE.Group(); grp.name = name || 'mall-cars';
  const by = {}; for (const c of list) (by[c.m] ||= []).push(c);
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), eul = new THREE.Euler(0, 0, 0, 'YXZ');
  for (const [m, arr] of Object.entries(by)) {
    const P = protos[m], [L, W, H] = DIM[m];
    const core = new THREE.BoxGeometry(L * 0.88, H * 0.42, W * 0.82).translate(0, H * 0.36, 0);
    const mc = psxMaterial({ tint: 0x161618 }), mp = psxMaterial({ vertexColors: true, side: THREE.DoubleSide });
    const md = Object.assign(psxMaterial({ side: THREE.DoubleSide, vertexColors: true }), { polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2 });
    const ic = new THREE.InstancedMesh(core, mc, arr.length);
    const ip = P.paint && new THREE.InstancedMesh(P.paint, mp, arr.length);
    const id = P.detail && new THREE.InstancedMesh(P.detail, md, arr.length);
    arr.forEach((c, i) => {
      const a = c.a, ca = Math.cos(a), sa = Math.sin(a), wb = L * 0.3, tw = W * 0.4;
      const zf = (ground.at(c.x + ca * wb - sa * tw, c.y + sa * wb + ca * tw) + ground.at(c.x + ca * wb + sa * tw, c.y + sa * wb - ca * tw)) / 2;
      const zr = (ground.at(c.x - ca * wb - sa * tw, c.y - sa * wb + ca * tw) + ground.at(c.x - ca * wb + sa * tw, c.y - sa * wb - ca * tw)) / 2;
      const zl = ground.at(c.x - sa * tw, c.y + ca * tw), zrt = ground.at(c.x + sa * tw, c.y - ca * tw), z = (zf + zr) / 2 - 0.02;
      eul.set(Math.atan2(zl - zrt, 2 * tw), a, Math.atan2(zf - zr, 2 * wb)); q.setFromEuler(eul);
      m4.compose(V(c.x, c.y, z), q, new THREE.Vector3(1, 1, 1));
      ic.setMatrixAt(i, m4);
      if (ip) { ip.setMatrixAt(i, m4); ip.setColorAt(i, new THREE.Color(PAINT[c.c] ?? 0xcccccc)); }
      if (id) { id.setMatrixAt(i, m4); if (arr.some(q => q.burnt)) id.setColorAt(i, new THREE.Color(c.burnt ? 0x3a302c : 0xffffff)); }
      col.addBox(c.x, c.y, L - 0.2, W - 0.1, a, { zTop: z + H - 0.05, kind: 'car' });
      col.addPlatform(boxPlatform(c.x, c.y, L - 0.6, W - 0.3, a, z + H - 0.05));
    });
    for (const im of [ic, ip, id]) { if (!im) continue; im.frustumCulled = true; im.computeBoundingSphere(); if (im.boundingSphere) im.boundingSphere.radius += 4; im.name = (name || 'mall') + '-car-' + m; grp.add(im); }
  }
  scene.add(grp);
  grp.userData.n = list.length;
}

function mallLotAPI(K, ground, col) {
  const gz = (x, y) => { const z = ground.at(x, y); return Number.isFinite(z) ? z : 0; };
  const dseg = (x, y, a, b) => { const dx = b[0] - a[0], dy = b[1] - a[1], L2 = dx * dx + dy * dy || 1, t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (y - a[1]) * dy) / L2)); return Math.hypot(x - (a[0] + dx * t), y - (a[1] + dy * t)); };
  let extraBlock = () => false, roadRad = 11;
  const setBlock = (fn) => { extraBlock = fn || (() => false); };
  const setRoadRad = (r) => { roadRad = r; };
  const nearRoad = (x, y, roads, rad) => { const R = rad ?? roadRad; if (extraBlock(x, y)) return true; if (!roads) return false; for (const pl of roads) for (let i = 0; i < pl.length - 1; i++) if (dseg(x, y, pl[i], pl[i + 1]) < R) return true; return false; };
  const lineW = M('ml-lineW', () => basic(0xe8e4d8));
  const lineY = M('ml-lineY', () => basic(0xc9a227));
  const conc = M('ml-conc', () => tint(0x9a9588));
  const curbM = M('ml-curb', () => tint(0x8a867c));
  const steel = M('ml-steel', () => tint(0x4a4e54));
  const pole = M('ml-pole', () => tint(0x3a3e44));
  const lamp = M('ml-lamp', () => basic(0xffe2a0));
  const rust = M('ml-hvac', () => tint(0x6a6258));
  const dockM = M('ml-dock', () => tint(0x5a5248));
  const bumper = M('ml-bump', () => tint(0x2a2a28));
  const bark = M('ml-bark', () => tint(0x3a2e24));
  const limb = M('ml-limb', () => tint(0x4a3a2c));
  const steelF = M('ml-frame', () => tint(0x2c3036));
  const transom = M('ml-transom', () => basic(0xd8cfb4));
  const dockDoor = M('ml-dockdoor', () => tint(0x3a4048));
  const glass = M('ml-litglass2', () => new THREE.MeshBasicMaterial({
    map: canvasTex(128, 192, (g, w, h) => {
      g.fillStyle = '#f0ddb0'; g.fillRect(0, 0, w, h);
      const grd = g.createLinearGradient(0, 0, 0, h);
      grd.addColorStop(0, '#fff6d8'); grd.addColorStop(0.4, '#e8c888'); grd.addColorStop(1, '#c9a060');
      g.fillStyle = grd; g.fillRect(4, 4, w - 8, h - 12);
      g.fillStyle = 'rgba(255,255,240,0.35)'; g.fillRect(8, 8, w * 0.32, 36);
      g.strokeStyle = '#2a2e34'; g.lineWidth = 5;
      g.strokeRect(2, 2, w - 4, h - 8);
      g.beginPath(); g.moveTo(w / 2, 2); g.lineTo(w / 2, h - 6); g.moveTo(2, h * 0.52); g.lineTo(w - 2, h * 0.52); g.stroke();
      g.fillStyle = '#1a1612'; g.fillRect(0, h - 8, w, 8);
    }), transparent: false
  }));
  const glassBright = M('ml-litglass-hi', () => new THREE.MeshBasicMaterial({
    map: canvasTex(128, 192, (g, w, h) => {
      g.fillStyle = '#ffe9b0'; g.fillRect(0, 0, w, h);
      const grd = g.createLinearGradient(0, 0, 0, h);
      grd.addColorStop(0, '#fffceb'); grd.addColorStop(0.35, '#ffd27a'); grd.addColorStop(1, '#e8a84a');
      g.fillStyle = grd; g.fillRect(4, 4, w - 8, h - 12);
      g.fillStyle = 'rgba(255,255,240,0.5)'; g.fillRect(8, 8, w * 0.4, 44);
      g.strokeStyle = '#2a2e34'; g.lineWidth = 5;
      g.strokeRect(2, 2, w - 4, h - 8);
      g.beginPath(); g.moveTo(w / 2, 2); g.lineTo(w / 2, h - 6); g.moveTo(2, h * 0.52); g.lineTo(w - 2, h * 0.52); g.stroke();
      g.fillStyle = '#1a1612'; g.fillRect(0, h - 8, w, 8);
    }), transparent: false
  }));
  const canopyDef = M('ml-canopy', () => tint(0x4a3e34));

  function vest(e, f, w, opt = {}) {
    const deep = opt.deep ?? 3.4, h = opt.h ?? 3.3, canopyM = opt.canopy || canopyDef;
    const base = gz(...e.at(f, 3));
    for (const s of [-1, 1]) {
      const [sx, sy] = e.at(f + s * (w * 0.48) / e.L, deep * 0.5);
      K.box(sx, sy, base, deep, 0.14, h, steelF, { c: true, a: e.ang });
    }
    const [rx, ry] = e.at(f, deep * 0.5);
    K.box(rx, ry, base + h, deep + 0.2, w + 0.3, 0.16, steelF, { a: e.ang });
    // glass sits clear of the facade skin (o≈0.22, 0.44 deep); Lawson tower needs ~1.8 so it isn't buried in the mass
    const [gx, gy] = e.at(f, opt.glassOut ?? 0.7);
    K.box(gx, gy, base, w * 0.78, 0.1, 2.75, opt.bright ? glassBright : glass, { a: e.ang });
    K.box(gx, gy, base + 2.75, w * 0.82, 0.1, h - 2.75, transom, { a: e.ang });
    const [cx, cy] = e.at(f, deep + 1.4);
    K.box(cx, cy, base + h + 0.15, 3.2, w + 1.6, 0.22, canopyM, { a: e.ang });
    for (const k of [-w * 0.32, w * 0.32]) {
      const [lx, ly] = e.at(f + k / e.L, deep + 1.2);
      K.box(lx, ly, base + h + 0.05, 0.5, 0.5, 0.08, lamp, { a: e.ang });
    }
    return base;
  }

  function cobra(x, y, a, roads) {
    if (nearRoad(x, y, roads)) return;
    const z = gz(x, y), nx = Math.cos(a), ny = Math.sin(a);
    K.cyl(x, y, z, 0.11, 8.3, pole, { c: true });
    K.box(x + nx * 0.85, y + ny * 0.85, z + 8.25, 1.7, 0.12, 0.12, pole, { a });
    K.box(x + nx * 1.55, y + ny * 1.55, z + 7.85, 0.7, 0.28, 0.18, pole, { a });
    K.box(x + nx * 1.7, y + ny * 1.7, z + 7.65, 0.4, 0.32, 0.16, lamp, { a });
  }

  function stallRow(e, out, n, spots, opt = {}) {
    const stall = 2.7, depth = 5.2, faceMall = Math.atan2(-e.ny, -e.nx);
    const face = opt.faceAway ? faceMall + Math.PI : faceMall;
    const span = (n * stall) / e.L, f0 = opt.f0 ?? (0.5 - span / 2);
    const roads = opt.roads, aprons = opt.aprons || [];
    for (let i = 0; i < n; i++) {
      const f = f0 + (i + 0.5) * stall / e.L;
      if (f < 0.04 || f > 0.96) continue;
      if (aprons.some(ap => Math.abs(f - ap) * e.L < (opt.apronW || 10))) continue;
      const [x, y] = e.at(f, out + depth * 0.5);
      if (nearRoad(x, y, roads)) continue;
      const z = gz(x, y);
      K.box(x, y, z + 0.04, 5.0, 0.10, 0.05, lineW, { a: face });
      K.box(...e.at(f - (stall * 0.5 - 0.04) / e.L, out + depth * 0.5), z + 0.04, 5.0, 0.10, 0.05, lineW, { a: face });
      K.box(...e.at(f, out + 0.18), z + 0.05, 0.16, 1.55, 0.07, lineY, { a: face });
      spots.push({ x, y, a: face, out, skip: opt.skip });
    }
  }

  function island(e, f, out, len, roads) {
    const [x, y] = e.at(f, out);
    if (nearRoad(x, y, roads)) return;
    const z = gz(x, y);
    K.box(x, y, z, 1.6, len, 0.18, curbM, { a: e.ang, c: true });
    K.box(x, y, z + 0.18, 1.2, len - 0.3, 0.08, conc, { a: e.ang });
    tree(x, y, roads);
  }

  function corral(e, f, out, roads) {
    const [x, y] = e.at(f, out);
    if (nearRoad(x, y, roads)) return;
    const z = gz(x, y), a = e.ang;
    K.box(x, y, z, 2.2, 3.6, 0.08, conc, { a, c: true });
    for (const s of [-1.0, 1.0]) {
      K.box(...e.at(f + s * 1.1 / e.L, out), z, 2.2, 0.08, 1.05, steel, { a, c: true });
    }
    K.box(...e.at(f, out - 1.05), z, 0.08, 3.6, 1.05, steel, { a, c: true });
  }

  function xwalk(e, f, out0, out1) {
    const steps = 6, span = out1 - out0;
    for (let i = 0; i < steps; i++) {
      const o = out0 + (i + 0.5) * span / steps;
      const [x, y] = e.at(f, o);
      K.box(x, y, gz(x, y) + 0.03, span / steps * 0.55, 2.4, 0.02, lineW, { a: e.ang });
    }
  }

  function tree(x, y, roads) {
    if (nearRoad(x, y, roads)) return;
    const z = gz(x, y);
    K.cyl(x, y, z, 0.18, 3.5, bark, { c: true });
    K.box(x + 0.45, y + 0.05, z + 2.85, 1.7, 0.08, 0.08, limb, { a: 0.35 });
    K.box(x - 0.25, y + 0.35, z + 3.15, 1.3, 0.07, 0.07, limb, { a: -0.8 });
    K.box(x + 0.05, y - 0.2, z + 3.55, 1.0, 0.06, 0.06, limb, { a: 1.15 });
    K.box(x - 0.15, y - 0.3, z + 2.5, 0.9, 0.06, 0.06, limb, { a: -1.4 });
  }

  function hvac(e, f, o, h0) {
    const [x, y] = e.at(f, o), z = gz(...e.at(f, 3)) + h0 + 0.2;
    K.box(x, y, z, 2.6, 1.9, 1.15, rust, { a: e.ang });
    K.box(x, y, z + 1.15, 1.5, 1.1, 0.32, rust, { a: e.ang });
  }

  function plant(e, f, o, h0, lx, ly, h) {
    const [x, y] = e.at(f, o), z = gz(...e.at(f, 3)) + h0;
    K.box(x, y, z, lx, ly, h, rust, { a: e.ang, c: true });
    K.box(x, y, z + h, lx + 0.4, ly + 0.4, 0.2, steel, { a: e.ang });
  }

  function dockBay(e, f, w) {
    const base = gz(...e.at(f, 3));
    K.box(...e.at(f, 2.1), base, w, 3.4, 1.15, dockM, { a: e.ang, c: true });
    K.box(...e.at(f, 3.85), base + 0.98, w, 0.22, 0.32, bumper, { a: e.ang });
    K.box(...e.at(f, 2.5), base + 4.15, 4.0, w + 0.5, 0.2, rust, { a: e.ang });
    K.box(...e.at(f, 0.22), base + 1.15, w * 0.72, 0.1, 3.0, dockDoor, { a: e.ang });
  }

  function shelter(x, y, a, roads) {
    if (nearRoad(x, y, roads)) return;
    const z = gz(x, y);
    K.box(x, y, z, 2.2, 3.8, 0.08, conc, { a, c: true });
    for (const s of [-1.6, 1.6]) {
      const px = x + Math.cos(a) * s, py = y + Math.sin(a) * s;
      K.cyl(px, py, z, 0.07, 2.4, steel, { c: true });
    }
    K.box(x, y, z + 2.45, 2.6, 4.2, 0.1, steel, { a });
    K.box(x - Math.sin(a) * 0.9, y + Math.cos(a) * 0.9, z + 0.9, 0.06, 3.6, 1.6, M('ml-shelglass', () => new THREE.MeshBasicMaterial({ color: 0x6a7a88, transparent: true, opacity: 0.35 })), { a });
  }

  return { vest, cobra, stallRow, island, corral, xwalk, tree, hvac, plant, dockBay, shelter, nearRoad, setBlock, setRoadRad, gz, glass, lamp, steel, canopyDef };
}


function parkConfedCars(scene, ground, col, spots) {
  parkMallCars(scene, ground, col, spots, 'confed-cars', (s, k) => {
    const out = s.out ?? 40;
    return k < (out >= 82 ? 0.72 : out >= 70 ? 0.58 : 0.38);
  });
}


// =====================================================================================================================
// m63 (user t448u: airport + malls + Riversdale/Midtown/downtown "fully recognizable" for the trailer): Midtown Plaza street side.
// Ref: Wikimedia Commons "MidtownPlaza.jpg" (Feb 2007, 1st Ave front) + "The Bay, Saskatoon Sask.jpg" (2011). The 1990 front mimics
// the old CNR station: red brick, a tall hipped central pavilion with a gabled dormer over three arched windows, low wings under a
// blue-grey mansard with eyebrow dormers, gabled end pavilions, a long canopy fringed with bulbs, red MIDTOWN PLAZA letters; the white
// ribbed Midtown Tower (57 m) behind. The Bay (real name: closed 2025) holds the north end in a beige panel box; Sears (real: closed
// 2018) the south end on 20th St. Footprint: OSM way/23452586 (data/scene.json). Visuals + colliders only; the door triggers (m38) stay.
// =====================================================================================================================
function dressMidtownStreet(scene, ground, col) {
  const K = new Kit({ col, ground, name: 'midtown-ext' });
  const gz = (x, y) => ground.at(x, y);
  const brickTex = (g, w, h, ox = 0, oy = 0) => { g.fillStyle = '#7a3a2a'; g.fillRect(ox, oy, w, h); const rows = 12, bh = h / rows, bw = w / 4;
    for (let r = 0; r < rows; r++) for (let c = -1; c < 5; c++) { const x = ox + c * bw + (r % 2 ? bw / 2 : 0), y = oy + r * bh; const k = ((r * 7 + c * 13) % 5);
      g.fillStyle = ['#84402e', '#7a3828', '#8e4a34', '#723424', '#864432'][k]; g.fillRect(x + 1, y + 1, bw - 2, bh - 2); }
    g.fillStyle = 'rgba(0,0,0,0.05)'; for (let i = 0; i < 60; i++) g.fillRect(ox + Math.random() * w, oy + Math.random() * h, 3, 2); };
  const brick = M('mt-brick', () => psxMaterial({ map: canvasTex(128, 128, (g, w, h) => brickTex(g, w, h)) }));
  const roofM = M('mt-roof', () => psxMaterial({ map: canvasTex(64, 64, (g, w, h) => { g.fillStyle = '#5c6874'; g.fillRect(0, 0, w, h); g.fillStyle = '#6e7a86'; for (let x = 0; x < w; x += 8) g.fillRect(x, 0, 2, h); g.fillStyle = 'rgba(255,255,255,0.05)'; g.fillRect(0, 0, w, 6); }) }));
  const trim = tint(0xd6c8a8), darkW = tint(0x1c2026), canopyTop = tint(0x8e969c), fascia = tint(0xe6e2d8), post = tint(0x1c1c1e), bulb = basic(0xffe2a0);
  const shopGlass = M('mt-glass', () => new THREE.MeshBasicMaterial({ map: canvasTex(128, 96, (g, w, h) => { // m63: lit shop interior behind the glass (was flat black from the street)
    const bg = g.createLinearGradient(0, 0, 0, h); bg.addColorStop(0, '#d8cfb4'); bg.addColorStop(0.55, '#a89c84'); bg.addColorStop(1, '#5a5248'); g.fillStyle = bg; g.fillRect(0, 0, w, h);
    g.fillStyle = 'rgba(255,248,220,0.9)'; for (let x = 10; x < w; x += 28) g.fillRect(x, 6, 16, 3);
    for (let i = 0; i < 7; i++) { const x = 6 + i * 18, hh = 22 + ((i * 37) % 19); g.fillStyle = ['#7a4a3a', '#3a4a6a', '#5a6a4a', '#6a5a7a'][i % 4]; g.fillRect(x, h * 0.74 - hh, 12, hh); }
    const gr = g.createLinearGradient(0, 0, w, h); gr.addColorStop(0, 'rgba(170,190,205,0.35)'); gr.addColorStop(0.5, 'rgba(120,130,140,0.08)'); gr.addColorStop(1, 'rgba(170,190,205,0.25)'); g.fillStyle = gr; g.fillRect(0, 0, w, h);
    g.fillStyle = '#3e362e'; g.fillRect(0, h * 0.74, w, h * 0.26); g.fillStyle = '#16161a'; g.fillRect(0, 0, w, 3); g.fillRect(0, 0, 3, h); g.fillRect(w - 3, 0, 3, h); }) }));
  // generic quad / tri with world-scale uvs, wound toward `out`
  const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _n = new THREE.Vector3();
  const poly = (m, P, out, uw = 2, uh = 2) => { const Vs = P.map(p => V(p[0], p[1], p[2])), o = V(out[0], out[1], out[2]).sub(V(0, 0, 0)); const pos = [], uv = [];
    const ex = Vs[1].clone().sub(Vs[0]).normalize(), ey = new THREE.Vector3().crossVectors(_n.crossVectors(ex, Vs[2].clone().sub(Vs[0])), ex).normalize();
    for (let k = 1; k < Vs.length - 1; k++) { let a = Vs[0], b = Vs[k], c = Vs[k + 1]; _a.subVectors(b, a); _b.subVectors(c, a); _n.crossVectors(_a, _b); if (_n.lengthSq() < 1e-10) continue; if (_n.dot(o) < 0) [b, c] = [c, b];
      for (const p of [a, b, c]) { pos.push(p.x, p.y, p.z); const d = p.clone().sub(Vs[0]); uv.push(d.dot(ex) / uw, d.dot(ey) / uh); } }
    if (!pos.length) return; const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.computeVertexNormals(); K.geo(g, m); };
  // ---------- 1st Ave front: facade frame. C = north end of the projecting south block (OSM node, by the 1st Ave door); t = north along 1st Ave, n = out (east)
  const C = [-402.6, 1430.5], T = [0.298, 0.955], N = [0.955, -0.298], A = Math.atan2(T[1], T[0]);
  const P = (s, o) => [C[0] + T[0] * s + N[0] * o, C[1] + T[1] * s + N[1] * o];
  const g0 = gz(...P(0, 3)), Z = (s, o) => { const z = gz(...P(s, o)); return Number.isFinite(z) ? z : g0; };
  const OUT = [N[0], N[1], 0];
  // wing: brick skin from s0..s1 on the plane o0, mansard behind, canopy + shopfront glass + eyebrow dormers
  const wing = (s0, s1, o0, wallH, glassSkip) => { const L = s1 - s0, sm = (s0 + s1) / 2, base = Z(sm, o0 + 2);
    K.box(...P(sm, o0 + 0.25), base - 0.3, L, 0.5, wallH + 0.3, brick, { a: A, c: true });
    K.box(...P(sm, o0 + 0.55), base + wallH - 0.5, L, 0.3, 0.45, trim, { a: A });                     // cornice band
    K.box(...P(sm, o0 + 0.55), base + 4.55, L, 0.12, 0.3, trim, { a: A });                             // string course above the canopy
    const zT = base + wallH, zR = zT + 2.8; const q = [[...P(s0, o0 + 0.5), zT], [...P(s1, o0 + 0.5), zT], [...P(s1, o0 - 3.2), zR], [...P(s0, o0 - 3.2), zR]];
    poly(roofM, q, [N[0], N[1], 0.8], 2, 2);
    for (let s = s0 + 3; s < s1 - 2; s += 5.5) { const p = P(s, o0 - 1.1), zb = zT + 1.0; K.box(...p, zb, 1.3, 1.2, 0.75, roofM, { a: A }); K.box(...P(s, o0 - 0.48), zb + 0.12, 0.9, 0.06, 0.5, darkW, { a: A }); }
    // shopfront glass bays + brick piers under the canopy
    for (let s = s0 + 0.6; s < s1 - 0.6; s += 6) { const e = Math.min(s + 5.0, s1 - 0.6); if (glassSkip && glassSkip(s, e)) continue; const mid = (s + e) / 2;
      K.box(...P(mid, o0 + 0.53), base + 0.35, e - s, 0.06, 3.2, shopGlass, { a: A, rep: 3.4 }); K.box(...P(mid, o0 + 0.56), base + 0.3, e - s, 0.1, 0.1, post, { a: A }); }
    // upper-wall windows (small, dark, cream sills) between canopy and cornice
    for (let s = s0 + 2.5; s < s1 - 2; s += 3.7) { K.box(...P(s, o0 + 0.52), base + 5.4, 1.1, 0.05, 1.6, darkW, { a: A }); K.box(...P(s, o0 + 0.6), base + 5.3, 1.4, 0.18, 0.12, trim, { a: A }); } };
  // canopy with a bulb fringe (s0..s1 at plane o0)
  const canopy = (s0, s1, o0, skipPost) => { const L = s1 - s0, sm = (s0 + s1) / 2, base = Z(sm, o0 + 2), zc = base + 3.9;
    K.box(...P(sm, o0 + 1.9), zc, L, 2.9, 0.32, canopyTop, { a: A, top: true }); K.box(...P(sm, o0 + 3.33), zc - 0.28, L, 0.08, 0.6, fascia, { a: A });
    for (let s = s0 + 0.5; s < s1; s += 0.9) K.box(...P(s, o0 + 3.38), zc - 0.36, 0.1, 0.1, 0.1, bulb, { a: A });
    for (let s = s0 + 1.5; s < s1 - 1; s += 6) { if (skipPost && skipPost(s)) continue; K.cyl(...P(s, o0 + 3.1), base, 0.07, 3.9, post, { seg: 6, c: true }); } };
  // south wing (projecting block) and north wing (recessed 9.2 m)
  wing(-46, -10, 0, 8.2); canopy(-58, -10, 0);
  wing(10, 52, -9.2, 8.2); canopy(10, 63.5, -9.2);
  // ---------- central pavilion over the 1st Ave doors (front just behind the door trigger at o≈1.7)
  { const pf = 0.55, s0 = -10, s1 = 10, base = Z(0, 3), wallH = 11.0, D = 10.4, cx = 0, co = pf - D / 2;
    K.box(...P(cx, co), base - 0.3, s1 - s0, D, wallH + 0.3, brick, { a: A, c: true });
    K.box(...P(cx, pf + 0.12), base + wallH - 0.55, s1 - s0 + 0.4, 0.3, 0.55, trim, { a: A });
    // tall hip roof (steep, station-style) with a short ridge
    const zE = base + wallH, zR = base + 21.5, e = 0.5, F0 = [...P(s0 - e, pf + e), zE], F1 = [...P(s1 + e, pf + e), zE], B1 = [...P(s1 + e, pf - D - e), zE], B0 = [...P(s0 - e, pf - D - e), zE];
    const R0 = [...P(-1.8, co), zR], R1 = [...P(1.8, co), zR];
    poly(roofM, [F0, F1, R1, R0], [N[0], N[1], 0.7], 2, 2); poly(roofM, [B1, B0, R0, R1], [-N[0], -N[1], 0.7], 2, 2);
    poly(roofM, [F1, B1, R1], [T[0], T[1], 0.7], 2, 2); poly(roofM, [B0, F0, R0], [-T[0], -T[1], 0.7], 2, 2);
    K.box(...P(0, co), zR, 3.8, 0.35, 0.35, trim, { a: A });   // ridge cap
    // front dormer gable with three small windows and a roundel
    { const dz = zE + 2.2, dw = 4.6, dd = 3.0, dh = 3.0; K.box(...P(0, pf - 0.4), dz, dw, dd, dh, brick, { a: A });
      for (const ds of [-1.25, 0, 1.25]) K.box(...P(ds, pf + 1.12), dz + 0.6, 0.8, 0.05, 1.6, darkW, { a: A });
      const gL = [...P(-dw / 2 - 0.2, pf + 1.15), dz + dh], gR = [...P(dw / 2 + 0.2, pf + 1.15), dz + dh], gT = [...P(0, pf + 1.15), dz + dh + 2.0];
      poly(brick, [gL, gR, gT], OUT, 2, 2); poly(trim, [[...P(-dw / 2 - 0.35, pf + 1.2), dz + dh - 0.05], [...P(dw / 2 + 0.35, pf + 1.2), dz + dh - 0.05], [...P(dw / 2 + 0.35, pf + 1.2), dz + dh + 0.2], [...P(-dw / 2 - 0.35, pf + 1.2), dz + dh + 0.2]], OUT);
      K.cyl(...P(0, pf + 1.2), dz + dh + 0.55, 0.32, 0.06, trim, { rx: Math.PI / 2, a: A + Math.PI / 2, seg: 8 });
      // dormer side roofs
      const rL = [...P(-dw / 2 - 0.3, pf + 1.15), dz + dh], rT = [...P(0, pf + 1.15), dz + dh + 2.0], rTb = [...P(0, pf - 1.9), dz + dh + 2.0], rLb = [...P(-dw / 2 - 0.3, pf - 1.9), dz + dh];
      poly(roofM, [rL, rT, rTb, rLb], [-T[0], -T[1], 1], 2, 2); const rR = [...P(dw / 2 + 0.3, pf + 1.15), dz + dh], rRb = [...P(dw / 2 + 0.3, pf - 1.9), dz + dh]; poly(roofM, [rT, rR, rRb, rTb], [T[0], T[1], 1], 2, 2); }
    // three tall arched windows (cream surrounds) above the sign band
    for (const ws of [-3.1, 0, 3.1]) { const p = P(ws, pf + 0.05), zb = base + 6.2; K.box(...p, zb, 2.2, 0.1, 3.2, trim, { a: A }); K.box(...P(ws, pf + 0.09), zb + 0.15, 1.8, 0.06, 2.95, darkW, { a: A });
      K.cyl(...P(ws, pf + 0.05), zb + 3.2 - 0.0, 1.1, 0.1, trim, { rx: Math.PI / 2, a: A + Math.PI / 2, seg: 10 }); K.cyl(...P(ws, pf + 0.1), zb + 3.15, 0.9, 0.06, darkW, { rx: Math.PI / 2, a: A + Math.PI / 2, seg: 10 }); }
    // red MIDTOWN PLAZA letters on the brick (cut-out sign, no board)
    const sm = M('mt-sign', () => new THREE.MeshBasicMaterial({ map: signTex(1024, 128, null, [{ t: 'MIDTOWN PLAZA', size: 96, color: '#ff4a56', glow: '#c81e2a', blur: 10 }], { grime: false }), transparent: true, alphaTest: 0.35, side: THREE.DoubleSide }));
    K.plane(...P(0, pf + 0.14), base + 5.35, 11.5, 1.45, sm, A);   // plane normal (sin a, -cos a) = N
    // brick piers with lamp caps flanking the pavilion
    for (const ps of [s0 - 0.7, s1 + 0.7]) { K.box(...P(ps, pf - 0.2), base - 0.3, 1.4, 1.5, wallH + 2.6, brick, { a: A, c: true }); K.box(...P(ps, pf - 0.2), base + wallH + 2.3, 1.7, 1.8, 0.35, trim, { a: A }); K.box(...P(ps, pf + 0.6), base + 9.2, 0.5, 0.35, 0.7, basic(0xffe8b0), { a: A }); }
    // entrance: glass doors + a deeper canopy over the doors
    K.box(...P(0, pf + 0.06), base + 0.1, 8.0, 0.08, 3.4, shopGlass, { a: A, rep: 3.5 }); for (const ds of [-4, -2, 0, 2, 4]) K.box(...P(ds, pf + 0.12), base + 0.1, 0.12, 0.12, 3.4, post, { a: A });
    canopy(-10, 10, pf - 0.55, (s) => Math.abs(s) < 4.5); }
  // ---------- gabled end pavilions
  const endPav = (s0, s1, o0) => { const L = s1 - s0, sm = (s0 + s1) / 2, base = Z(sm, o0 + 2), wallH = 9.6, pf = o0 + 0.9;
    K.box(...P(sm, pf - 5), base - 0.3, L, 10, wallH + 0.3, brick, { a: A, c: true });
    const gL = [...P(s0 - 0.3, pf + 0.02), base + wallH], gR = [...P(s1 + 0.3, pf + 0.02), base + wallH], gT = [...P(sm, pf + 0.02), base + wallH + 4.4];
    poly(brick, [gL, gR, gT], OUT, 2, 2);
    for (const sg of [-1, 1]) { const e0 = [...P(sm + sg * (L / 2 + 0.6), pf + 0.6), base + wallH - 0.3], top0 = [...P(sm, pf + 0.6), base + wallH + 4.7], top1 = [...P(sm, pf - 10.2), base + wallH + 4.7], e1 = [...P(sm + sg * (L / 2 + 0.6), pf - 10.2), base + wallH - 0.3];
      poly(roofM, [e0, top0, top1, e1], [T[0] * sg, T[1] * sg, 1], 2, 2); }
    K.box(...P(sm, pf + 0.1), base + wallH + 1.4, 1.3, 0.1, 1.3, trim, { a: A + Math.PI / 4 });   // diamond in the gable
    for (const ws of [-2.4, 0, 2.4]) K.box(...P(sm + ws, pf + 0.05), base + 5.2, 1.3, 0.06, 2.3, darkW, { a: A });
    K.box(...P(sm, pf + 0.1), base + 4.6, L + 0.3, 0.16, 0.3, trim, { a: A }); };
  endPav(-58, -46, 0); endPav(52, 63.5, -9.2);
  // SPORT CHEX (parody; Sport Chek still operating) band on the south wing, as in 2007
  K.plane(...P(-22, 0.58), Z(-22, 2) + 5.0, 6.0, 1.0, signMat('SPORT CHEX', '', '#1a1a1a', '#e8e8e8', 'mt-sportchex'), A);
  // ---------- Midtown Tower (57 m, white precast ribs, dark crown slots)
  { const TW = [[-480.5, 1406.3], [-471.9, 1434.7], [-443.7, 1426.1], [-452.4, 1397.8]], cx = TW.reduce((a, p) => a + p[0], 0) / 4, cy = TW.reduce((a, p) => a + p[1], 0) / 4, tb = gz(cx, cy), H = 57;
    const ribs = M('mt-tower', () => psxMaterial({ map: canvasTex(64, 128, (g, w, h) => { g.fillStyle = '#e8e6e0'; g.fillRect(0, 0, w, h); g.fillStyle = '#3a3e44'; g.fillRect(w * 0.18, h * 0.12, w * 0.64, h * 0.5);
      g.fillStyle = '#56606a'; g.fillRect(w * 0.18, h * 0.12, w * 0.64, h * 0.08); g.fillStyle = '#d4d2cc'; g.fillRect(0, 0, w * 0.1, h); g.fillRect(w * 0.9, 0, w * 0.1, h); }) }));
    const crown = M('mt-crown', () => psxMaterial({ map: canvasTex(64, 64, (g, w, h) => { g.fillStyle = '#ecebe6'; g.fillRect(0, 0, w, h); g.fillStyle = '#16181c'; g.fillRect(w * 0.3, 0, w * 0.4, h * 0.82); }) }));
    for (let i = 0; i < 4; i++) { const a = TW[i], b = TW[(i + 1) % 4], ox = (a[0] + b[0]) / 2 - cx, oy = (a[1] + b[1]) / 2 - cy, l = Math.hypot(ox, oy), nx = ox / l * 0.12, ny = oy / l * 0.12;
      poly(ribs, [[a[0] + nx, a[1] + ny, tb + 2], [b[0] + nx, b[1] + ny, tb + 2], [b[0] + nx, b[1] + ny, tb + H - 3.2], [a[0] + nx, a[1] + ny, tb + H - 3.2]], [ox, oy, 0], 1.55, 3.3);
      poly(crown, [[a[0] + nx * 1.5, a[1] + ny * 1.5, tb + H - 3.2], [b[0] + nx * 1.5, b[1] + ny * 1.5, tb + H - 3.2], [b[0] + nx * 1.5, b[1] + ny * 1.5, tb + H + 0.2], [a[0] + nx * 1.5, a[1] + ny * 1.5, tb + H + 0.2]], [ox, oy, 0], 1.0, 3.6); }
    // rooftop mechanical penthouse + flag mast (Canadian flag lives in flags.js elsewhere; just the mast here)
    K.box(cx, cy, tb + H, 9, 7, 3.2, tint(0xe0ded8), { a: Math.atan2(TW[1][1] - TW[0][1], TW[1][0] - TW[0][0]) }); K.cyl(cx, cy, tb + H + 3.2, 0.06, 7, post, { seg: 5 }); }
  // ---------- The Bay (north end, beige panel box with a vertical-fin bay and gold lowercase "the Bay")
  { const beige = M('mt-beige', () => psxMaterial({ map: canvasTex(64, 64, (g, w, h) => { g.fillStyle = '#d6cfbd'; g.fillRect(0, 0, w, h); g.strokeStyle = 'rgba(90,80,60,0.25)'; g.lineWidth = 2; g.strokeRect(1, 1, w - 2, h - 2); }) }));
    const fin = tint(0xcdc6b4), faces = [[[-364.8, 1549.5], [-383.6, 1491.2]], [[-428.6, 1579.3], [-370.4, 1560.5]]];
    for (const [a, b] of faces) { const L = Math.hypot(b[0] - a[0], b[1] - a[1]), ang = Math.atan2(b[1] - a[1], b[0] - a[0]), nx = -Math.sin(ang), ny = Math.cos(ang);   // outward = left of a->b (the OSM ring runs CW in map coords)
      const mx = (a[0] + b[0]) / 2 + nx * 0.25, my = (a[1] + b[1]) / 2 + ny * 0.25, base = gz(mx + nx * 2, my + ny * 2);
      K.box(mx, my, base - 0.3, L, 0.5, 12.6, beige, { a: ang, c: true, rep: 3.2 }); K.box(mx + nx * 0.3, my + ny * 0.3, base + 10.6, L + 0.4, 0.3, 1.4, beige, { a: ang, rep: 3.2 });
      for (let k = 0; k < 18; k++) { const f = 0.52 + k * 0.025, fx = a[0] + (b[0] - a[0]) * f + nx * 0.55, fy = a[1] + (b[1] - a[1]) * f + ny * 0.55; K.box(fx, fy, base + 4.4, 0.3, 0.6, 6.0, fin, { a: ang }); }
      K.box(mx + nx * 0.35, my + ny * 0.35, base + 3.4, L * 0.9, 1.2, 0.5, beige, { a: ang });
      const bay = M('mt-bay', () => new THREE.MeshBasicMaterial({ map: signTex(640, 160, null, [{ t: 'the Bay', size: 112, color: '#2a2018', glow: '#f0e8d0', blur: 3 }], { grime: false })   /* m64: dark on beige (gold read as nothing) */, transparent: true, alphaTest: 0.35, side: THREE.DoubleSide }));
      const sx = a[0] + (b[0] - a[0]) * 0.3 + nx * 0.6, sy = a[1] + (b[1] - a[1]) * 0.3 + ny * 0.6; K.plane(sx, sy, base + 7.6, 11.5, 3.5, bay, ang + Math.PI); } }
  // ---------- Sears (south end, 20th St E): blue wordmark on the long south wall
  { const a = [-462.3, 1244.5], b = [-507.9, 1258.6], ang = Math.atan2(b[1] - a[1], b[0] - a[0]), nx = -Math.sin(ang), ny = Math.cos(ang), mx = (a[0] + b[0]) / 2 + nx * 0.7, my = (a[1] + b[1]) / 2 + ny * 0.7;
    const sears = M('mt-sears', () => new THREE.MeshBasicMaterial({ map: signTex(512, 160, null, [{ t: 'Sears', size: 120, color: '#1f3f9a', glow: '#0a1a4a', blur: 3 }], { grime: false }), transparent: true, alphaTest: 0.35, side: THREE.DoubleSide }));
    // m63: the 2009 Sears was a windowless box: tan precast skin over the generic windowed wall, entrance canopy, bigger wordmark
    const L = Math.hypot(b[0] - a[0], b[1] - a[1]), base = gz(mx + nx * 3, my + ny * 3), cx = mx - nx * 0.45, cy = my - ny * 0.45;
    const tan = M('mt-searsskin', () => psxMaterial({ map: canvasTex(64, 64, (g, w, h) => { g.fillStyle = '#b9a58a'; g.fillRect(0, 0, w, h); g.fillStyle = 'rgba(70,55,40,0.22)'; g.fillRect(0, 0, w, 2); g.fillRect(0, 0, 2, h); g.fillStyle = 'rgba(255,255,255,0.05)'; g.fillRect(0, h / 2, w, 3); }) }));
    K.box(cx, cy, base - 0.3, L + 0.6, 0.5, 12.8, tan, { a: ang, c: true, rep: 3.0 }); K.box(cx + nx * 0.3, cy + ny * 0.3, base + 11.6, L + 1.0, 0.4, 1.0, tint(0x8a7a66), { a: ang, rep: 3.0 });
    K.box(cx + nx * 0.3, cy + ny * 0.3, base, 9, 0.12, 2.6, tint(0x2a3038), { a: ang });   // dark glass doors
    K.box(cx + nx * 1.9, cy + ny * 1.9, base + 3.0, 11, 3.2, 0.4, tint(0x1f3f9a), { a: ang });   // blue entrance canopy (posts-free cantilever, walk-through)
    K.plane(mx + nx * 0.2, my + ny * 0.2, base + 8.4, 14, 4.2, sears, ang + Math.PI); }
  K.build(scene);
}

// m64: Market Mall street side (2325 Preston Ave S, opened 1966; 2009 state). Real name (the brand is still open but the
// game already uses it for the interior, same as Midtown Plaza). Anchors 2009: Safeway (operating -> "SAFEWEIGH" parody,
// matches the interior door label), Zellers (closed 2013 -> real name) on the McEown (east) side, transit terminal (2006)
// on Louise St (south). Low 1960s/1992 brown brick box with a tan fascia band. OSM ring 56008434 is CW in map coords
// -> outward = left of a->b. Doors: W trigger (2595.5,-1579.6), S trigger (2763.6,-1679.1) — canopies only, no colliders there.
function dressMarketStreet(scene, ground, col) {
  const K = new Kit({ col, ground, name: 'market-ext' });
  const Lot = mallLotAPI(K, ground, col);
  const gz = (x, y) => { const z = ground.at(x, y); return Number.isFinite(z) ? z : 0; };
  const E = (a, b) => { const L = Math.hypot(b[0] - a[0], b[1] - a[1]), ang = Math.atan2(b[1] - a[1], b[0] - a[0]), tx = (b[0] - a[0]) / L, ty = (b[1] - a[1]) / L, nx = -ty, ny = tx;
    return { a, b, L, ang, nx, ny, at: (f, o = 0) => [a[0] + (b[0] - a[0]) * f + nx * o, a[1] + (b[1] - a[1]) * f + ny * o] }; };
  const brownBrick = M('mm-brick', () => psxMaterial({ map: canvasTex(128, 128, (g, w, h) => { g.fillStyle = '#8a6a52'; g.fillRect(0, 0, w, h); const rows = 16, bh = h / rows, bw = w / 4;   // m64: lighter — the darker brick read black in-game
    for (let r = 0; r < rows; r++) for (let c = -1; c < 5; c++) { g.fillStyle = ['#a07a5c', '#966e52', '#aa8464', '#8e684c'][(r * 5 + c * 3) & 3]; g.fillRect(c * bw + (r % 2 ? bw / 2 : 0) + 1, r * bh + 1, bw - 2, bh - 2); } }) }));
  const fasciaM = M('mm-fascia', () => psxMaterial({ map: canvasTex(64, 32, (g, w, h) => { g.fillStyle = '#cbbd9c'; g.fillRect(0, 0, w, h); g.fillStyle = 'rgba(80,60,40,0.25)'; g.fillRect(0, 0, 1, h); g.fillRect(0, h - 2, w, 2); }) }));
  const cap = tint(0x6e5a44), dark = tint(0x22262c), post = tint(0x2a2a2c), lampM = basic(0xffe2a0);
  const sign = (t, size, color, glow, key, w = 512, h = 128, bg = null) => M(key, () => new THREE.MeshBasicMaterial({ map: signTex(w, h, bg, [{ t, size, color, glow, blur: 3 }], { grime: false }), transparent: !bg, alphaTest: bg ? 0 : 0.35, side: THREE.DoubleSide }));
  // skin: brick wainscot to 4.6 (matches the OSM block) + tan fascia band 4.6..6.4 on every long street face
  const skin = (e, h0 = 6.4, f0 = 0, f1 = 1) => { const L = e.L * (f1 - f0), [mx, my] = e.at((f0 + f1) / 2, 0.22), base = gz(...e.at((f0 + f1) / 2, 3));
    K.box(mx, my, base - 0.3, L + 0.4, 0.44, 4.9, brownBrick, { a: e.ang, c: true, rep: 3 });
    const [fx, fy] = e.at((f0 + f1) / 2, 0.5); K.box(fx, fy, base + 4.4, L + 0.9, 0.9, h0 - 4.4, fasciaM, { a: e.ang, rep: 4 });
    const [cx, cy] = e.at((f0 + f1) / 2, 0.55); K.box(cx, cy, base + h0, L + 1.0, 1.0, 0.25, cap, { a: e.ang });
    const nP = Math.max(1, Math.round(L / 8)); for (let i = 0; i <= nP; i++) { const [px, py] = e.at(f0 + (f1 - f0) * i / nP, 0.5); K.box(px, py, base - 0.2, 0.7, 0.35, 4.6, cap, { a: e.ang }); }   // pilaster rhythm
    return base; };
  const R = [[2599.9, -1477.3], [2628.7, -1478.2], [2628.9, -1471.1], [2738.5, -1473.6], [2737.9, -1493.6], [2737.6, -1508.8], [2736.2, -1575.7], [2752.6, -1576.1], [2752.8, -1562.8],
    [2769.2, -1563.5], [2823.3, -1564.4], [2837.5, -1558.4], [2834.7, -1690.9], [2818.4, -1690.3], [2809.8, -1678.5], [2763.6, -1677.3], [2763.9, -1656.9], [2737.3, -1656.5],
    [2719.1, -1650.1], [2670.6, -1648.8], [2624.7, -1647.9], [2625.0, -1626.3], [2596.3, -1618.4], [2598.6, -1533.1], [2596.7, -1533.0], [2597.6, -1509.0], [2599.3, -1509.0]];
  // west / Preston side (edges 47, 49, 51 in OSM order)
  const W1 = E([2596.3, -1618.4], [2598.6, -1533.1]), W2 = E([2596.7, -1533.0], [2597.6, -1509.0]), W3 = E([2599.3, -1509.0], [2599.9, -1477.3]);
  const bw = skin(W1); skin(W2); skin(W3);
  // Safeweigh (Safeway parody) anchor block on the south half of the Preston face: taller red-brown parapet + sign
  { const [x, y] = W1.at(0.2, 0.8); K.box(x, y, bw + 4.4, W1.L * 0.34, 1.0, 3.4, tint(0x9a3a2e), { a: W1.ang });   // f 0.03..0.37, clear of the door bay (f 0.455)
    const [sx, sy] = W1.at(0.2, 1.4); K.plane(sx, sy, bw + 6.1, 15, 2.9, sign('SAFEWEIGH', 92, '#f2efe6', '#4a0a08', 'mm-safe', 672, 128), W1.ang + Math.PI); }
  // main Preston doors (trigger f≈0.455 on W1): recessed lit vestibule + canopy, MARKET MALL on a dark board
  { const fD = 0.455; Lot.vest(W1, fD, 10, { canopy: tint(0x3a3a40), bright: true, glassOut: 0.9 });
    const [bx, by] = W1.at(fD, 1.1); K.box(bx, by, bw + 5.6, 18, 0.28, 3.2, tint(0x3a2c20), { a: W1.ang });
    const [sx, sy] = W1.at(fD, 1.55); K.plane(sx, sy, bw + 7.2, 17, 2.7, sign('MARKET MALL', 100, '#f4ecd0', '#1a1008', 'mm-name-m66', 1024, 160), W1.ang + Math.PI); }
  // south / Louise St (edge 26) + south door canopy (trigger at f≈1 of the edge, the 2763.6 end) and the 2006 transit terminal shelters
  const S1 = E([2809.8, -1678.5], [2763.6, -1677.3]); const bs = skin(S1);
  { Lot.vest(S1, 0.95, 8, { canopy: tint(0x3a3a40) });
    const [sx, sy] = S1.at(0.36, 1.15); K.plane(sx, sy, bs + 5.5, 16, 2.3, sign('MARKET MALL TERMINAL', 72, '#f4ecd0', '#1a1008', 'mm-term-m66d', 1408, 160), S1.ang + Math.PI);
    for (const f of [0.2, 0.45, 0.7]) { const [hx, hy] = S1.at(f, 7.0), b = gz(hx, hy);   // bus shelters on the mall apron (well clear of Louise St carriageway, ~16 m out)
      K.box(hx, hy, b + 2.5, 5.6, 2.0, 0.15, tint(0x3c4a5a), { a: S1.ang }); const [kx, ky] = S1.at(f, 6.1); K.box(kx, ky, b, 5.4, 0.08, 2.4, M('mm-shglass', () => new THREE.MeshBasicMaterial({ color: 0x9ab8c8, transparent: true, opacity: 0.3, depthWrite: false, side: THREE.DoubleSide })), { a: S1.ang });
      for (const s of [-2.6, 2.6]) { const [px, py] = S1.at(f + s / S1.L, 7.9); K.box(px, py, b, 0.12, 0.12, 2.5, post, { c: true }); } } }
  // east / McEown (edge 19): Zellers (closed 2013, real name) red band + wordmark, and its own entrance canopy
  const E1 = E([2837.5, -1558.4], [2834.7, -1690.9]); const be = skin(E1, 7.0);
  { const [x, y] = E1.at(0.5, 0.95); K.box(x, y, be + 4.6, E1.L * 0.55, 0.3, 1.1, tint(0xc8202a), { a: E1.ang });
    const [wx, wy] = E1.at(0.62, 1.05); K.box(wx, wy, be + 4.5, 16, 0.2, 3.1, tint(0xf2f0ea), { a: E1.ang });   // white panel + wordmark south of the world tree
    const [sx, sy] = E1.at(0.62, 1.3); K.plane(sx, sy, be + 6.1, 15, 2.7, sign('Zellers', 112, '#d8202c', '#3a0006', 'mm-zellers-m66c', 896, 160), E1.ang + Math.PI);
    Lot.vest(E1, 0.5, 9, { canopy: tint(0x3a3a40) }); }
  // north / Adelaide (edge 2): plain brick + fascia (food court side, 1987)
  const N1 = E([2628.9, -1471.1], [2738.5, -1473.6]); skin(N1);
  // Preston Ave pylon in the west lot (≈13 m east of the Preston curb, no parked cars there): twin posts, Zellers cap panel, MARKET MALL board
  { const px = 2545, py = -1556, b = gz(px, py), ang = W1.ang;
    for (const s of [-2.15, 2.15]) K.box(px, py + s, b, 0.6, 0.6, 12.2, tint(0x5a3e30), { c: true });
    K.box(px, py, b + 5.4, 7.2, 0.8, 3.4, tint(0xe8e2d2), { a: ang, c: true }); K.box(px, py, b + 9.0, 7.2, 0.8, 2.5, tint(0xc8202a), { a: ang });   // lx runs along a (north)
    for (const fl of [0, Math.PI]) { K.plane(px - 0.46 * Math.cos(fl), py, b + 7.05, 7.4, 2.5, sign('MARKET MALL', 140, '#3a2418', '#ffffff', 'mm-py1-m69', 1280, 280), ang + Math.PI + fl);
      K.plane(px - 0.46 * Math.cos(fl), py, b + 10.2, 7.4, 2.15, sign('Zellers', 156, '#ffffff', '#5a0008', 'mm-py2-m69', 1024, 240), ang + Math.PI + fl); } }
  // m66: west + north lots, cobra lamps, HVAC, rear docks
  { const ROADS = [
      [[2524.0, -1697.9], [2529.7, -1422.8]],
      [[2516.1, -1422.5], [2508.8, -1697.6]],
      [[2524.0, -1697.9], [2621.5, -1699.7], [2703.8, -1701.1], [2851.8, -1703.8]],
      [[2851.8, -1703.8], [2856.6, -1478.6], [2860.4, -1456.2]],
      [[2529.7, -1422.8], [2637.3, -1424.9], [2846.1, -1477.0]]
    ];
    const spots = [], apronsW = [0.455];
    Lot.stallRow(W1, 12, 22, spots, { roads: ROADS, aprons: apronsW, faceAway: true, skip: 0.30 });
    Lot.stallRow(W1, 24, 22, spots, { roads: ROADS, aprons: apronsW, skip: 0.30 });
    Lot.island(W1, 0.18, 32, 10, ROADS);
    Lot.island(W1, 0.82, 32, 10, ROADS);
    Lot.stallRow(W1, 36, 20, spots, { roads: ROADS, aprons: apronsW, faceAway: true, skip: 0.34 });
    Lot.corral(W1, 0.28, 19, ROADS);
    Lot.corral(W1, 0.72, 19, ROADS);
    Lot.xwalk(W1, 0.455, 3.5, 12);
    Lot.stallRow(W2, 12, 7, spots, { roads: ROADS, faceAway: true, skip: 0.30 });
    Lot.stallRow(W2, 24, 7, spots, { roads: ROADS, skip: 0.30 });
    Lot.stallRow(W3, 12, 8, spots, { roads: ROADS, faceAway: true, skip: 0.30 });
    Lot.stallRow(N1, 12, 28, spots, { roads: ROADS, faceAway: true, skip: 0.35 });
    Lot.stallRow(N1, 24, 24, spots, { roads: ROADS, skip: 0.35 });
    Lot.island(N1, 0.30, 18, 8, ROADS);
    Lot.island(N1, 0.70, 18, 8, ROADS);
    Lot.dockBay(N1, 0.22, 8);
    Lot.dockBay(N1, 0.48, 8);
    const armW = Math.atan2(W1.ny, W1.nx);
    for (const f of [0.08, 0.22, 0.35, 0.62, 0.75, 0.88]) { if (Math.abs(f - 0.455) * W1.L < 10) continue; const [lx, ly] = W1.at(f, 18); Lot.cobra(lx, ly, armW + Math.PI, ROADS); }
    const armN = Math.atan2(N1.ny, N1.nx);
    for (const f of [0.15, 0.50, 0.85]) { const [lx, ly] = N1.at(f, 18); Lot.cobra(lx, ly, armN + Math.PI, ROADS); }
    for (const f of [0.12, 0.30, 0.70, 0.88]) Lot.hvac(W1, f, -7, 6.4);
    for (const f of [0.20, 0.40, 0.70]) Lot.hvac(E1, f, -7, 7.0);
    for (const f of [0.35, 0.65]) Lot.hvac(N1, f, -7, 6.4);
    Lot.plant(W1, 0.55, -14, 6.4, 8, 6, 3.2);
    parkMallCars(scene, ground, col, spots.filter(s => Math.hypot(s.x - 2545, s.y + 1556) > 10), 'market-cars');
  }
  K.build(scene);
}

// m65: The Mall at Lawson Heights street side (134 Primrose Dr, opened 1980, 2009 state). Real mall name (same rule as the
// other malls). 2009 anchors (Primaris 2009 AIF + StarPhoenix via Wikipedia): Zellers at the west end (closed 2012 -> real name),
// Safeway at the north end since 1980 (-> SAFEWEIGH, as at Market Mall), London Drugs in the 2002 east wing (operating -> LONDON DRUGZ).
// OSM ring 286188228 is CW in map coords -> outward = left of a->b. North face (265 m) backs onto a service lane: left plain.
// No interior yet -> no door triggers here; doors are dressing on the wall plane only.
function dressLawsonStreet(scene, ground, col) {
  const K = new Kit({ col, ground, name: 'lawson-ext' });
  const Lot = mallLotAPI(K, ground, col);
  const gz = (x, y) => { const z = ground.at(x, y); return Number.isFinite(z) ? z : 0; };
  const E = (a, b) => { const L = Math.hypot(b[0] - a[0], b[1] - a[1]), ang = Math.atan2(b[1] - a[1], b[0] - a[0]), tx = (b[0] - a[0]) / L, ty = (b[1] - a[1]) / L, nx = -ty, ny = tx;
    return { a, b, L, ang, nx, ny, at: (f, o = 0) => [a[0] + (b[0] - a[0]) * f + nx * o, a[1] + (b[1] - a[1]) * f + ny * o] }; };
  // 1980 suburban: buff split-face block + dark bronze fascia band
  const block = M('lh-block', () => psxMaterial({ map: canvasTex(128, 128, (g, w, h) => { g.fillStyle = '#c2b296'; g.fillRect(0, 0, w, h); const rows = 8, bh = h / rows, bw = w / 2;
    for (let r = 0; r < rows; r++) for (let c = -1; c < 3; c++) { g.fillStyle = ['#cbbb9e', '#bcac90', '#c6b69a', '#b8a88c'][(r * 3 + c) & 3]; g.fillRect(c * bw + (r % 2 ? bw / 2 : 0) + 1, r * bh + 1, bw - 2, bh - 2); } }) }));
  const bronze = M('lh-fascia', () => psxMaterial({ map: canvasTex(64, 32, (g, w, h) => { g.fillStyle = '#6e5844'; g.fillRect(0, 0, w, h); g.fillStyle = 'rgba(255,230,190,0.14)'; g.fillRect(0, 2, w, 2); g.fillStyle = 'rgba(0,0,0,0.25)'; g.fillRect(0, 0, 1, h); }) }));
  const cap = tint(0x3a2e24), dark = tint(0x22262c), canopyM = tint(0x4a3a2c), lampM = basic(0xffe2a0);
  const sign = (t, size, color, glow, key, w = 640, h = 128) => M(key, () => new THREE.MeshBasicMaterial({ map: signTex(w, h, null, [{ t, size, color, glow, blur: 3 }], { grime: false }), transparent: true, alphaTest: 0.35, side: THREE.DoubleSide }));
  const skin = (e, h0 = 6.6) => { const [mx, my] = e.at(0.5, 0.22), base = gz(...e.at(0.5, 3));
    K.box(mx, my, base - 0.3, e.L + 0.4, 0.44, 4.9, block, { a: e.ang, c: true, rep: 3 });
    const [fx, fy] = e.at(0.5, 0.55); K.box(fx, fy, base + 4.4, e.L + 1.0, 1.0, h0 - 4.4, bronze, { a: e.ang, rep: 4 });
    const [cx, cy] = e.at(0.5, 0.6); K.box(cx, cy, base + h0, e.L + 1.1, 1.1, 0.2, cap, { a: e.ang });
    const nP = Math.max(1, Math.round(e.L / 9)); for (let i = 0; i <= nP; i++) { const [px, py] = e.at(i / nP, 0.5); K.box(px, py, base - 0.2, 0.8, 0.35, 4.6, tint(0xb0a084), { a: e.ang }); }
    return base; };
  const entrance = (e, f, w = 8) => Lot.vest(e, f, w, { canopy: canopyM });
  // south front to the Primrose Dr lots
  const S = [[[1752.9, 5863.4], [1709.5, 5875.1]], [[1703.0, 5911.2], [1640.5, 5927.9]], [[1557.3, 5884.8], [1515.6, 5896.0]], [[1497.2, 5947.5], [1460.8, 5957.4]], [[1414.9, 5976.0], [1386.1, 5983.9]], [[1368.0, 5989.2], [1339.5, 5996.8]]].map(([a, b]) => E(a, b));
  S.forEach(e => skin(e));
  { const e = S[1], base = Lot.vest(e, 0.5, 11, { canopy: canopyM, deep: 3.8, glassOut: 1.85 });   // glass in front of the tower mass
    const [tx, ty] = e.at(0.5, 0.9); K.box(tx, ty, base - 0.2, 18, 1.4, 9.8, block, { a: e.ang, rep: 3 }); const [kx, ky] = e.at(0.5, 1.0); K.box(kx, ky, base + 9.6, 18.8, 1.8, 0.35, cap, { a: e.ang });
    const [ux, uy] = e.at(0.5, 1.8); K.plane(ux, uy, base + 8.7, 10, 1.0, sign('THE MALL AT', 76, '#f4e8c8', '#2a1a0a', 'lh-name1-m66', 768, 96), e.ang + Math.PI);
    const [sx, sy] = e.at(0.5, 1.8); K.plane(sx, sy, base + 7.0, 17.5, 2.5, sign('LAWSON HEIGHTS', 108, '#f4e8c8', '#2a1a0a', 'lh-name2-m66', 1280, 160), e.ang + Math.PI); }
  entrance(S[2], 0.5, 8); entrance(S[4], 0.5, 7);
  // west end / Warman Rd: Zellers (real name, closed 2012) — white panel + red wordmark, own entrance
  const WZ = E([1311.2, 6010.7], [1325.0, 6060.3]);
  { const e = WZ, base = skin(e, 7.2); entrance(e, 0.5, 9);
    const [wx, wy] = e.at(0.5, 1.05); K.box(wx, wy, base + 4.5, 15, 0.2, 3.1, tint(0xf2f0ea), { a: e.ang });
    const [sx, sy] = e.at(0.5, 1.25); K.plane(sx, sy, base + 6.0, 14, 2.6, sign('Zellers', 108, '#d8202c', '#3a0006', 'lh-zellers-m66', 768, 160), e.ang + Math.PI); }
  // north-east: SAFEWEIGH (Safeway's 1980 north-end store) on the east return, LONDON DRUGZ on the 2002 east wing
  const ES = E([1773.5, 5933.6], [1766.4, 5906.4]), EL = E([1764.2, 5907.0], [1752.9, 5863.4]);
  { const e = ES, base = skin(e, 7.0); entrance(e, 0.5, 7);
    const [sx, sy] = e.at(0.5, 1.3); K.plane(sx, sy, base + 6.1, 15, 2.6, sign('SAFEWEIGH', 96, '#f2efe6', '#4a0a08', 'lh-safe-m66', 768, 160), e.ang + Math.PI);
    const [px, py] = e.at(0.5, 0.95); K.box(px, py, base + 4.6, e.L * 0.9, 0.3, 2.6, tint(0x9a3a2e), { a: e.ang }); }
  { const e = EL, base = skin(e, 7.0); entrance(e, 0.4, 8);
    const [px, py] = e.at(0.5, 0.95); K.box(px, py, base + 4.6, e.L * 0.85, 0.3, 2.6, tint(0x1f3f8a), { a: e.ang });
    const [sx, sy] = e.at(0.5, 1.3); K.plane(sx, sy, base + 6.0, 16.5, 2.5, sign('LONDON DRUGZ', 88, '#ffffff', '#0a1a4a', 'lh-ldz-m66', 1024, 160), e.ang + Math.PI); }
  // m66: Primrose / Warman lots, cobra lamps, HVAC, north docks
  { const ROADS = [
      [[1284.5, 5803.4], [1343.4, 5796.5], [1371.5, 5792.9], [1533.3, 5771.4], [1574.4, 5767.2], [1669.8, 5777.5], [1723.0, 5799.7], [1746.6, 5813.7], [1782.6, 5841.4], [1808.8, 5871.7], [1827.3, 5899.8], [1841.5, 5924.1]],
      [[1238.2, 5882.3], [1280.6, 6104.9], [1293.8, 6143.6]],
      [[1208.6, 5812.1], [1264.7, 6106.7], [1277.0, 6145.1]]
    ];
    Lot.setRoadRad(17);
    const spots = [];
    const fronts = [[S[0], 0.5, 14], [S[1], 0.5, 18], [S[2], 0.5, 14], [S[4], 0.5, 12], [S[5], 0.5, 10]];
    const skipOf = (e) => e === S[1] ? 0.20 : 0.30;
    for (const [e, apron, n] of fronts) {
      Lot.stallRow(e, 12, n, spots, { roads: ROADS, aprons: [apron], faceAway: true, skip: skipOf(e) });
      Lot.stallRow(e, 24, n, spots, { roads: ROADS, aprons: [apron], skip: skipOf(e) + 0.02 });
      Lot.stallRow(e, 36, Math.max(6, n - 4), spots, { roads: ROADS, aprons: [apron], faceAway: true, skip: skipOf(e) + 0.06 });
      Lot.island(e, 0.2, 18, 8, ROADS);
      Lot.island(e, 0.8, 18, 8, ROADS);
      Lot.corral(e, 0.3, 19, ROADS);
      Lot.xwalk(e, apron, 3.5, 12);
      const arm = Math.atan2(e.ny, e.nx);
      for (const f of [0.12, 0.5, 0.88]) { if (Math.abs(f - apron) * e.L < 10) continue; const [lx, ly] = e.at(f, 18); Lot.cobra(lx, ly, arm + Math.PI, ROADS); }
    }
    Lot.stallRow(WZ, 12, 14, spots, { roads: ROADS, aprons: [0.5], faceAway: true, skip: 0.30 });
    Lot.stallRow(WZ, 24, 14, spots, { roads: ROADS, aprons: [0.5], skip: 0.32 });
    Lot.xwalk(WZ, 0.5, 3.5, 12);
    Lot.corral(WZ, 0.25, 19, ROADS);
    Lot.stallRow(EL, 12, 12, spots, { roads: ROADS, aprons: [0.4], faceAway: true, skip: 0.30 });
    Lot.stallRow(EL, 24, 12, spots, { roads: ROADS, aprons: [0.4], skip: 0.32 });
    Lot.xwalk(EL, 0.4, 3.5, 12);
    const NR = E([1433.9, 6044.3], [1689.8, 5975.8]);
    Lot.dockBay(NR, 0.20, 9);
    Lot.dockBay(NR, 0.45, 9);
    Lot.dockBay(NR, 0.70, 9);
    for (const f of [0.15, 0.35, 0.6, 0.85]) Lot.hvac(S[1], f, -8, 6.6);
    for (const f of [0.25, 0.6]) Lot.hvac(WZ, f, -7, 7.2);
    for (const f of [0.3, 0.7]) Lot.hvac(EL, f, -7, 7.0);
    Lot.plant(S[1], 0.5, -16, 6.6, 10, 7, 3.4);
    const [sx, sy] = S[1].at(0.15, 42);
    Lot.shelter(sx, sy, S[1].ang, ROADS);
    parkMallCars(scene, ground, col, spots, 'lawson-cars');
  }
  K.build(scene);
}

// m65: The Centre at Circle and Eighth (3510 8th St E; 1978/83; 2009 state). Real name (mall rule). Two OSM blocks either side of
// Acadia Dr. 2009 anchors per Primaris 2009 AIF: Safeway (-> SAFEWEIGH), Zellers (closed 2013 -> real), Shoppers, Sport Chek (-> SPORT CHEX),
// Cineplex in its own building (not touched). Rings CW -> outward = left of a->b. Door triggers: W (4090.9,-213.4), E (4339.0,-280.4):
// canopies only near them, never colliders. Centre West's east face is 2-11 m from the Acadia Dr carriageway -> skin only there.
function dressCentreStreet(scene, ground, col) {
  const K = new Kit({ col, ground, name: 'centre-ext' });
  const Lot = mallLotAPI(K, ground, col);
  const gz = (x, y) => { const z = ground.at(x, y); return Number.isFinite(z) ? z : 0; };
  const E = (a, b) => { const L = Math.hypot(b[0] - a[0], b[1] - a[1]), ang = Math.atan2(b[1] - a[1], b[0] - a[0]), tx = (b[0] - a[0]) / L, ty = (b[1] - a[1]) / L, nx = -ty, ny = tx;
    return { a, b, L, ang, nx, ny, at: (f, o = 0) => [a[0] + (b[0] - a[0]) * f + nx * o, a[1] + (b[1] - a[1]) * f + ny * o] }; };
  // late-70s precast: pale grey-beige panels with reveals + a deep chocolate fascia
  const panel = M('ce-panel', () => psxMaterial({ map: canvasTex(64, 64, (g, w, h) => { g.fillStyle = '#c9c2b4'; g.fillRect(0, 0, w, h); g.fillStyle = 'rgba(60,50,40,0.28)'; g.fillRect(0, 0, 2, h); g.fillRect(0, h * 0.5, w, 1);
    g.fillStyle = 'rgba(0,0,0,0.05)'; for (let i = 0; i < 40; i++) g.fillRect(Math.random() * w, Math.random() * h, 2, 2); }) }));
  const choc = M('ce-fascia', () => psxMaterial({ map: canvasTex(64, 32, (g, w, h) => { g.fillStyle = '#4e3426'; g.fillRect(0, 0, w, h); g.fillStyle = 'rgba(255,220,180,0.10)'; g.fillRect(0, h - 4, w, 2); }) }));
  const cap = tint(0x3a281e), dark = tint(0x22262c), canopyM = tint(0x5a3e2c), lampM = basic(0xffe2a0);
  const sign = (t, size, color, glow, key, w = 640, h = 128) => M(key, () => new THREE.MeshBasicMaterial({ map: signTex(w, h, null, [{ t, size, color, glow, blur: 3 }], { grime: false }), transparent: true, alphaTest: 0.35, side: THREE.DoubleSide }));
  const skin = (e, h0 = 6.4, fascia = true) => { const [mx, my] = e.at(0.5, 0.22), base = gz(...e.at(0.5, 3));
    K.box(mx, my, base - 0.3, e.L + 0.4, 0.44, 4.9, panel, { a: e.ang, c: true, rep: 3.2 });
    if (fascia) { const [fx, fy] = e.at(0.5, 0.55); K.box(fx, fy, base + 4.4, e.L + 1.0, 1.0, h0 - 4.4, choc, { a: e.ang, rep: 4 }); const [cx, cy] = e.at(0.5, 0.6); K.box(cx, cy, base + h0, e.L + 1.1, 1.1, 0.2, cap, { a: e.ang }); }
    return base; };
  // canopy-only (no vestibule colliders) — used at the two live door triggers
  const canopyOnly = (e, f, w = 8) => { const base = gz(...e.at(f, 3)); const [dx, dy] = e.at(f, 0.48); K.box(dx, dy, base, w * 0.7, 0.1, 2.7, dark, { a: e.ang });
    const [cx, cy] = e.at(f, 2.2); K.box(cx, cy, base + 3.1, w, 3.8, 0.35, canopyM, { a: e.ang });
    for (const k of [-w * 0.35, w * 0.35]) { const [lx, ly] = e.at(f + k / e.L, 2.1); K.box(lx, ly, base + 3.0, 0.5, 0.5, 0.08, lampM, { a: e.ang }); } return base; };
  const entrance = (e, f, w = 8) => Lot.vest(e, f, w, { canopy: canopyM });
  // ---- Centre West
  const W43 = E([4090.9, -215.6], [4129.4, -216.4]), W10 = E([3968.9, -310.6], [4007.0, -311.6]), W42 = E([4090.2, -255.3], [4090.9, -215.6]);
  { const base = skin(W43, 7.0);
    canopyOnly(W43, 0.08, 6);   // door trigger 4090.9,-213.4 — canopy only, no vestibule colliders
    Lot.vest(W43, 0.52, 11, { deep: 4.0, h: 3.6, canopy: canopyM });   // readable north entrance under the letters
    const [bx, by] = W43.at(0.52, 1.15); K.box(bx, by, base + 5.7, 18, 0.3, 3.4, tint(0xe8dcc0), { a: W43.ang });
    const [sx, sy] = W43.at(0.52, 1.5); K.plane(sx, sy, base + 7.3, 16.5, 2.8, sign('THE CENTRE', 110, '#1a1208', '#f4ecd8', 'ce-name-m66', 1024, 160), W43.ang + Math.PI);
    Lot.xwalk(W43, 0.52, 4, 14); Lot.xwalk(W43, 0.08, 4, 12); }
  skin(W42);
  { const base = skin(W10, 7.0); const [px, py] = W10.at(0.5, 0.95); K.box(px, py, base + 4.6, W10.L * 0.9, 0.3, 2.6, tint(0x9a3a2e), { a: W10.ang });
    const [sx, sy] = W10.at(0.5, 1.3); K.plane(sx, sy, base + 6.1, 15, 2.6, sign('SAFEWEIGH', 96, '#f2efe6', '#4a0a08', 'ce-safe-m66', 768, 160), W10.ang + Math.PI); entrance(W10, 0.5, 7); }
  for (const [a, b] of [[[4155.7, -261.1], [4155.2, -290.2]], [[4159.2, -290.2], [4158.5, -316.9]], [[4164.0, -317.0], [4163.4, -339.8]], [[4163.2, -345.1], [4162.9, -366.4]], [[4158.0, -366.2], [4157.5, -387.6]]]) skin(E(a, b), 6.4, false);   // Acadia side: flat skin only
  // ---- Centre East
  const E4 = E([4283.6, -281.1], [4339.0, -282.2]), E8 = E([4343.0, -285.3], [4489.4, -288.1]), E9 = E([4489.4, -288.1], [4487.6, -369.3]), E0 = E([4193.0, -272.2], [4266.4, -272.9]);
  { const base = skin(E4, 7.0); canopyOnly(E4, 0.93, 6);   // east door trigger 4339,-280.4
    const [bx, by] = E4.at(0.45, 1.1); K.box(bx, by, base + 5.7, 16, 0.28, 3.2, tint(0xe8dcc0), { a: E4.ang });
    const [sx, sy] = E4.at(0.45, 1.45); K.plane(sx, sy, base + 7.3, 15, 2.6, sign('THE CENTRE', 110, '#1a1208', '#f4ecd8', 'ce-name-m66', 1024, 160), E4.ang + Math.PI); }
  { const base = skin(E8); const [sx, sy] = E8.at(0.3, 1.2); K.box(...E8.at(0.3, 1.0), base + 4.5, 16, 0.22, 2.9, tint(0x1a1a1a), { a: E8.ang });
    K.plane(sx, sy, base + 5.9, 14, 2.3, sign('SPORT CHEX', 90, '#f0f0f0', '#000000', 'ce-sport-m66', 768, 160), E8.ang + Math.PI); }
  { const base = skin(E9, 7.2); entrance(E9, 0.5, 9); const [wx, wy] = E9.at(0.5, 1.05); K.box(wx, wy, base + 4.5, 15, 0.2, 3.1, tint(0xf2f0ea), { a: E9.ang });
    const [sx, sy] = E9.at(0.5, 1.25); K.plane(sx, sy, base + 6.0, 14, 2.6, sign('Zellers', 108, '#d8202c', '#3a0006', 'ce-zellers-m66', 768, 160), E9.ang + Math.PI); }
  skin(E0);
  // m66: 8th St / Moss lots (skip pads and carriageways), cobra lamps, HVAC, south docks
  { const ROADS = [
      [[3906.3, -135.2], [3974.3, -136.3], [4006.5, -136.3], [4103.4, -134.5], [4182.2, -134.9], [4493.4, -141.1], [4526.7, -141.7], [4563.1, -142.4]],
      [[4526.7, -141.7], [4525.0, -185.9], [4517.9, -510.8]],
      [[4182.2, -134.9], [4180.7, -206.1], [4175.5, -395.4]]
    ];
    const PADS = [[4215, 4226, -172, -156], [4380, 4396, -192, -165], [4140, 4162, -187, -156], [4216, 4226, -177, -172], [4111, 4129, -186, -168], [4244, 4279, -192, -164], [4471, 4487, -192, -173], [4205, 4221, -188, -180], [4039, 4106, -198, -169], [3956, 3987, -201, -169], [4294, 4323, -201, -184], [4193, 4264, -273, -222]];
    const inPad = (x, y, p = 5) => PADS.some(([a, b, c, d]) => x >= a - p && x <= b + p && y >= c - p && y <= d + p);
    Lot.setRoadRad(16);
    Lot.setBlock(inPad);
    const spots = [];
    // W43 lot is shallow (pads ~18-30 m out) — one or two short rows on the east half
    Lot.stallRow(W43, 10, 8, spots, { roads: ROADS, aprons: [0.08, 0.52], apronW: 14, f0: 0.28, faceAway: true, skip: 0.28 });
    Lot.island(W43, 0.7, 16, 6, ROADS);
    // mid / east north lots
    for (const [e, n, apron, rows] of [[E0, 16, 0.5, [12, 24]], [E4, 14, 0.93, [12, 24]], [E8, 36, 0.15, [12, 24, 38, 52]]]) {
      rows.forEach((out, i) => Lot.stallRow(e, out, n, spots, { roads: ROADS, aprons: [apron], faceAway: i % 2 === 0, skip: 0.28 + i * 0.04 }));
      Lot.island(e, 0.2, 18, 8, ROADS);
      Lot.island(e, 0.8, 18, 8, ROADS);
      Lot.corral(e, 0.35, 19, ROADS);
      Lot.xwalk(e, apron, 3.5, 12);
      const arm = Math.atan2(e.ny, e.nx);
      for (const f of [0.12, 0.38, 0.62, 0.88]) { if (Math.abs(f - apron) * e.L < 10) continue; const [lx, ly] = e.at(f, 18); Lot.cobra(lx, ly, arm + Math.PI, ROADS); }
    }
    Lot.stallRow(E9, 12, 20, spots, { roads: ROADS, aprons: [0.5], faceAway: true, skip: 0.30 });
    Lot.stallRow(E9, 24, 18, spots, { roads: ROADS, aprons: [0.5], skip: 0.32 });
    Lot.island(E9, 0.25, 18, 8, ROADS);
    Lot.island(E9, 0.75, 18, 8, ROADS);
    Lot.corral(E9, 0.3, 19, ROADS);
    Lot.xwalk(E9, 0.5, 3.5, 12);
    { const arm = Math.atan2(E9.ny, E9.nx); for (const f of [0.15, 0.5, 0.85]) { const [lx, ly] = E9.at(f, 18); Lot.cobra(lx, ly, arm + Math.PI, ROADS); } }
    const SW = E([4151.8, -393.2], [4003.2, -389.5]), SE = E([4426.4, -367.8], [4352.4, -366.2]);
    Lot.dockBay(SW, 0.30, 9); Lot.dockBay(SW, 0.60, 9);
    Lot.dockBay(SE, 0.35, 9); Lot.dockBay(SE, 0.70, 9);
    for (const f of [0.2, 0.5, 0.8]) Lot.hvac(W43, f, -7, 7.0);
    for (const f of [0.15, 0.4, 0.7]) Lot.hvac(E8, f, -8, 6.4);
    for (const f of [0.3, 0.7]) Lot.hvac(E9, f, -7, 7.2);
    Lot.plant(E8, 0.5, -16, 6.4, 10, 7, 3.2);
    const [hx, hy] = E8.at(0.55, 118); Lot.shelter(hx, hy, E8.ang, ROADS);
    parkMallCars(scene, ground, col, spots, 'centre-cars');
  }
  K.build(scene);
}

// m67: downtown landmarks so Midtown's neighbours read as TCU Place, Scotia Centre and the Bessborough.
function dressDowntownLandmarks(scene, ground, col) {
  const K = new Kit({ col, ground, name: 'dt-landmarks' });
  const gz = (x, y) => { const z = ground.at(x, y); return Number.isFinite(z) ? z : 0; };
  const E = (a, b) => { const L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, ang = Math.atan2(b[1] - a[1], b[0] - a[0]), nx = -(b[1] - a[1]) / L, ny = (b[0] - a[0]) / L;
    return { a, b, L, ang, nx, ny, at: (f, o = 0) => [a[0] + (b[0] - a[0]) * f + nx * o, a[1] + (b[1] - a[1]) * f + ny * o] }; };
  const brick = M('dt-tcu-brick', () => psxMaterial({ map: canvasTex(64, 64, (g, w, h) => { g.fillStyle = '#c4b09a'; g.fillRect(0, 0, w, h); g.fillStyle = 'rgba(70,50,40,0.28)'; g.fillRect(0, 0, 2, h); g.fillRect(0, h * 0.5, w, 1); }) }));
  const stone = M('dt-bess-stone-m69', () => psxMaterial({ map: canvasTex(64, 64, (g, w, h) => { g.fillStyle = '#c8c2b0'; g.fillRect(0, 0, w, h); g.fillStyle = 'rgba(70,65,55,0.22)'; for (let r = 0; r < 8; r++) g.fillRect(0, r * 8, w, 1); }) }));
  const glass = M('dt-glass', () => new THREE.MeshBasicMaterial({ color: 0x8aa0b4, transparent: true, opacity: 0.55, depthWrite: false }));
  const darkG = M('dt-dkglass', () => tint(0x2a3a4a));
  const copper = tint(0x3d5a48), cream = tint(0xe8dcc0), cap = tint(0x3a2e24), steel = tint(0x3a3e44);
  const sign = (t, size, color, glow, key, w = 768, h = 160) => M(key, () => new THREE.MeshBasicMaterial({ map: signTex(w, h, null, [{ t, size, color, glow, blur: 3 }], { grime: false }), transparent: true, alphaTest: 0.35, side: THREE.DoubleSide }));
  const skin = (e, h0, mat, winH, winZ) => {
    const base = gz(...e.at(0.5, 3));
    const [mx, my] = e.at(0.5, 0.35);
    K.box(mx, my, base - 0.2, e.L + 0.3, 0.5, h0, mat, { a: e.ang, c: true, rep: 3.2 });
    if (winH) { const [wx, wy] = e.at(0.5, 0.55); K.box(wx, wy, base + winZ, e.L * 0.92, 0.12, winH, darkG, { a: e.ang }); }
    return base;
  };

  // ---- TCU Place (35 22nd St E; renamed from the Centennial Auditorium in 2006 — 2007 state). Civic hall.
  { const ring = [[-553.9, 1477.77], [-544.03, 1507.93], [-538.99, 1506.26], [-517.19, 1572.42], [-486.18, 1562.37], [-483.23, 1568.27], [-480.09, 1571.69], [-475.27, 1575.5], [-474.17, 1573.61], [-468.52, 1576.72], [-467.74, 1575.0], [-461.87, 1577.79], [-460.24, 1574.57], [-455.24, 1576.21], [-450.66, 1576.34], [-439.88, 1573.49], [-463.58, 1498.89], [-475.13, 1502.55], [-490.37, 1456.7], [-553.9, 1477.77]];
    const edges = [];
    for (let i = 0; i < ring.length - 1; i++) { const e = E(ring[i], ring[i + 1]); if (e.L > 8) edges.push(e); }
    let nBase = 12;
    edges.forEach(e => { nBase = gz(...e.at(0.5, 3)); skin(e, 16.2, brick, 3.2, 5.6); });
    // fly / stage tower on the NE wing
    K.box(-455, 1568, nBase - 0.2, 18, 16, 22.5, brick, { c: true, rep: 3 });
    K.box(-455, 1568, nBase + 22.3, 19, 17, 0.4, cap, {});
    // 22nd St glass lobby (north face, mid-run)
    const N = E([-517.19, 1572.42], [-486.18, 1562.37]);
    const bN = gz(...N.at(0.5, 3));
    const lit = M('dt-tcu-lit', () => new THREE.MeshBasicMaterial({
      map: canvasTex(128, 192, (g, w, h) => {
        const grd = g.createLinearGradient(0, 0, 0, h);
        grd.addColorStop(0, '#fffceb'); grd.addColorStop(0.35, '#ffd27a'); grd.addColorStop(1, '#e8a84a');
        g.fillStyle = grd; g.fillRect(0, 0, w, h);
        g.fillStyle = 'rgba(255,255,240,0.45)'; g.fillRect(8, 8, w * 0.4, 44);
        g.strokeStyle = '#2a2e34'; g.lineWidth = 5; g.strokeRect(2, 2, w - 4, h - 8);
        g.beginPath(); g.moveTo(w / 2, 2); g.lineTo(w / 2, h - 6); g.moveTo(2, h * 0.52); g.lineTo(w - 2, h * 0.52); g.stroke();
        g.fillStyle = '#1a1612'; g.fillRect(0, h - 8, w, 8);
      })
    }));
    for (const s of [-1, 1]) K.box(...N.at(0.5 + s * 7.2 / N.L, 2.0), bN, 0.35, 3.8, 8.2, cream, { a: N.ang });
    K.box(...N.at(0.5, 0.9), bN, 14, 0.12, 6.8, lit, { a: N.ang });   // in front of the 16 m skin (o≈0.35, ly=0.5)
    K.box(...N.at(0.5, 2.2), bN + 8.3, 16, 4.2, 0.3, cap, { a: N.ang });
    K.box(...N.at(0.5, 0.55), bN + 9.2, 16, 0.4, 3.2, cream, { a: N.ang });
    K.plane(...N.at(0.5, 0.8), bN + 10.7, 14.5, 2.6, sign('TCU PLACE', 110, '#1a1208', '#f4ecd8', 'dt-tcu', 1024, 160), N.ang + Math.PI);
  }

  // ---- Scotia Centre (2nd Ave / 22nd St; 1979 office). Still operating; dressed as a curtain-wall office, 2007 state.
  { const W = E([-362.18, 1460.15], [-346.39, 1510.53]);
    const base = gz(...W.at(0.5, 3));
    const H = 33.5;
    const cw = M('dt-scotia-cw', () => psxMaterial({ map: canvasTex(128, 256, (g, w, h) => {
      g.fillStyle = '#2a3a48'; g.fillRect(0, 0, w, h);
      g.fillStyle = '#8aa0b0';
      for (let r = 0; r < 8; r++) for (let c = 0; c < 4; c++) g.fillRect(6 + c * 30, 8 + r * 30, 22, 16);
      g.fillStyle = '#1a242c';
      for (let x = 0; x < w; x += 30) g.fillRect(x, 0, 4, h);
      for (let y = 0; y < h; y += 30) g.fillRect(0, y, w, 5);
    }) }));
    // mass inset from the west (street) face so 2nd Ave stays clear
    const [mx, my] = W.at(0.48, -18);
    K.box(mx, my, base - 0.2, 54, 34, H, cw, { c: true, a: W.ang, rep: 5 });
    K.box(mx, my, base + H, 56, 36, 0.45, cap, { a: W.ang });
    // flush west curtain + name board
    K.box(...W.at(0.48, 0.45), base, W.L * 0.96, 0.4, H, cw, { a: W.ang, rep: 4 });
    K.box(...W.at(0.42, 0.7), base + 24.2, 24, 0.3, 3.6, cream, { a: W.ang });
    K.plane(...W.at(0.42, 0.92), base + 25.9, 22, 2.8, sign('SCOTIA CENTRE', 112, '#1a1208', '#f4ecd8', 'dt-scotia-m69', 1024, 160), W.ang + Math.PI);
  }

  // ---- The Bessborough (1935 CN hotel; 2007: Delta Bessborough). Landmark lettering uses the historic name.
  { const cx = 100.5, cy = 1235.0, base = gz(cx, cy);
    const ring = [[90.55, 1186.52], [78.87, 1212.75], [77.11, 1212.52], [75.78, 1213.24], [74.69, 1216.34], [75.45, 1217.51], [72.05, 1218.87], [78.9, 1235.51], [72.57, 1238.02], [80.55, 1258.18], [86.44, 1255.95], [92.53, 1270.88], [97.11, 1269.16], [98.54, 1272.79], [103.16, 1270.97], [128.49, 1281.68], [135.53, 1265.3], [128.81, 1262.57], [126.99, 1259.8], [130.72, 1258.32], [119.26, 1228.37], [124.31, 1226.53], [121.86, 1220.59], [117.19, 1222.26], [110.86, 1203.69], [105.4, 1205.66], [103.68, 1201.95], [106.84, 1193.6], [90.55, 1186.52]];
    const winDark = M('dt-bess-win3', () => psxMaterial({ color: 0x1a2832, flatShading: true }));
    const belt = M('dt-bess-belt', () => psxMaterial({ color: 0xb8b09a, flatShading: true }));
    // Tyndall-stone skins; punched window boxes (q2 texture strip washed out to a blank slab)
    const EN0 = E([106.84, 1193.6], [90.55, 1186.52]);
    for (let i = 0; i < ring.length - 1; i++) {
      const e = E(ring[i], ring[i + 1]); if (e.L < 5) continue;
      const z = gz(...e.at(0.5, 3));
      K.box(...e.at(0.5, 0.4), z - 0.2, e.L + 0.3, 0.55, 39.2, stone, { a: e.ang, c: true, rep: 3.4 });
      K.box(...e.at(0.5, 0.62), z + 17.6, e.L + 0.2, 0.7, 0.55, belt, { a: e.ang });
      K.box(...e.at(0.5, 0.62), z + 37.8, e.L + 0.25, 0.8, 0.7, copper, { a: e.ang });
      const pitch = 3.5, nWin = Math.max(1, Math.floor((e.L - 2.2) / pitch));
      const t0 = 0.5 - ((nWin - 1) * pitch) / (2 * e.L);
      const isEntrance = Math.abs(e.ang - EN0.ang) < 0.05 && Math.abs(e.L - EN0.L) < 0.5;
      for (let k = 0; k < nWin; k++) {
        const t = t0 + k * (pitch / e.L);
        for (let fl = 0; fl < 8; fl++) {
          const zh = z + 6.0 + fl * 3.55;
          if (isEntrance && zh > z + 16.5 && zh < z + 23.5 && t > 0.22 && t < 0.78) continue;
          K.box(...e.at(t, 0.72), zh, 1.55, 0.2, 2.05, winDark, { a: e.ang });
        }
      }
    }
    // turrets pulled inward onto the roof so they don't hover off a hip corner
    const inward = (tx, ty, d = 7.5) => { const vx = cx - tx, vy = cy - ty, L = Math.hypot(vx, vy) || 1; return [tx + vx / L * d, ty + vy / L * d]; };
    const turrets = [[78.9, 1235.51], [86.44, 1255.95], [128.49, 1281.68], [90.55, 1186.52], [135.53, 1265.3]].map(([x, y]) => inward(x, y, 7.5));
    for (const [tx, ty] of turrets) {
      const z = gz(tx, ty);
      K.cyl(tx, ty, z + 36.2, 3.6, 5.4, stone, { c: true, seg: 8 });
      K.cyl(tx, ty, z + 41.5, 4.1, 0.4, copper, { seg: 8 });
      K.cyl(tx, ty, z + 41.9, 3.9, 7.6, copper, { r2: 0.12, seg: 8 });
    }
    // south-west entrance toward downtown
    const EN = E([106.84, 1193.6], [90.55, 1186.52]);   // WSW along the south face so left/outward is south toward downtown
    const zb = gz(...EN.at(0.5, 3));
    K.box(...EN.at(0.5, 1.6), zb, 8, 3.0, 0.3, stone, { a: EN.ang });
    K.box(...EN.at(0.5, 2.0), zb + 5.4, 10, 4.2, 0.28, copper, { a: EN.ang });
    K.box(...EN.at(0.5, 0.4), zb, 8, 0.12, 4.6, glass, { a: EN.ang });
    K.box(...EN.at(0.5, 1.2), zb + 18.5, 14, 0.3, 3.4, cream, { a: EN.ang });
    K.plane(...EN.at(0.5, 1.45), zb + 20.1, 13, 2.6, sign('THE BESSBOROUGH', 96, '#1a1208', '#f4ecd8', 'dt-bess', 1024, 160), EN.ang + Math.PI);
  }
  K.build(scene);
}

export function buildMalls({ scene, ground, col, INT, life, MS, player: P, props, camera }) {
  if (!INT) return null;
  const malls = [];
  // zombies, blood, props and ragdolls ask ground.at: inside a mall pocket that's the mall floor (stepped pits included)
  const prevAt = ground.at.bind(ground);
  ground.at = (x, y) => { if (y < -20000) for (const m of malls) { const O = m.def.O; if (x >= O.x - 2 && x <= O.x + m.U + 2 && y >= O.y - 2 && y <= O.y + m.V + 2) return O.h + m.floorAt(x - O.x, y - O.y); } return prevAt(x, y); };
  const api = window.__MALLS = { malls, groupAt(x, y) { if (y > -20000) return null; for (const m of malls) { const O = m.def.O; if (x >= O.x - 2 && x <= O.x + m.U + 2 && y >= O.y - 2 && y <= O.y + m.V + 2) return m.def.g; } return null; }, inside: () => malls.find(m => INT.inside === m.def) || null };

  function mall(spec) {
    const m = { spec, U: spec.size[0], V: spec.size[1], anim: [], pits: [], safe: spec.safe || [], ceils: [], agents: [], promoted: [], grinds: [], shafts: [], water: null, quests: [] };
    m.pitZ = (u, v) => { for (const p of m.pits) if (u > p[0] && u < p[2] && v > p[1] && v < p[3]) { let z = 0; for (const [i, dz] of p[4]) if (u > p[0] + i && u < p[2] - i && v > p[1] + i && v < p[3] - i) z = dz; return z; } return 0; };
    const inR = (r, u, v) => u >= r[0] && u <= r[2] && v >= r[1] && v <= r[3];
    // multi-level malls (spec.levels: [{z, rects}]): a point under a gallery resolves to the highest floor at/below the player
    m.levels = spec.levels || null;
    m.levelZ = (u, v, lz) => { if (lz && m.levels) { const L = m.levels.find(q => q.z === lz); if (L && L.rects.some(r => inR(r, u, v))) return lz; } return m.pitZ(u, v); };
    m.floorAt = (u, v) => { if (m.levels && m.def) { const pz = P.z - m.def.O.h; let best = 0; for (const L of m.levels) if (L.z && L.z <= pz + 1.5 && L.z > best && L.rects.some(r => inR(r, u, v))) best = L.z; if (best) return best; } return m.pitZ(u, v); };
    m.ceilAt = (u, v, zr = 0) => { let c = null, cb = -1; for (const r of m.ceils) if (inR(r, u, v)) { const b = r[5] || 0; if (b > zr + 0.8) continue; if (b > cb || (b === cb && r[4] > c)) { cb = b; c = r[4]; } } return c ?? 4; };
    const def = INT.add({ doorType: 'glass', id: spec.id, name: spec.name, sub: spec.sub || 'MALL', size: spec.size, door: spec.door, out: spec.out, alsoIn: spec.alsoIn,
      build(K, d) { m.K = K; m.def = d; const r = spec.build(m, K, H(m, K)) || {}; mergeStatic(d.g); return r; },
      ceilZ: (zr) => { const d = m.def; return m.ceilAt(P.p.x - d.O.x, P.p.y - d.O.y, zr ?? (P.z - d.O.h)) - 0.2; },
      onEnter: () => enter(m), onExit: () => leave(m) });
    m.def = def; malls.push(m); spec.after?.(m, m.K, H(m, m.K)); seedAgents(m); return m;
  }
  // helper kit on top of the Interiors kit
  function H(m, K) {
    const W = (u0, v0, u1, v1, h, mat, o = {}) => K.wall(u0, v0, u1, v1, h, mat || wallM('#d8d0c0'), o);
    const h = {
      W,
      // a walkable hall: floor, ceiling (with a raised skylight clerestory strip along its long axis when sky), fluorescent rows
      hall(u0, v0, u1, v1, H0, o = {}) { const fl = o.floor || terrazzo('#cfc6b4'); if (!o.noFloor) K.floor(u0, v0, u1, v1, 0, fl, o.rep || 4); m.ceils.push([u0, v0, u1, v1, H0 + (K.dz || 0), K.dz || 0]);
        const along = (u1 - u0) >= (v1 - v0), sw = o.sky ? Math.min(o.skyW || 4, (along ? v1 - v0 : u1 - u0) - 2) : 0;
        if (sw > 0) { const SH = H0 + (o.skyH || 1.8);
          if (along) { const c = (v0 + v1) / 2; K.ceil(u0, v0, u1, c - sw / 2, H0, (o.ceilM || tiles()), 1.2); K.ceil(u0, c + sw / 2, u1, v1, H0, (o.ceilM || tiles()), 1.2); for (const s of [-1, 1]) W(u0, c + s * sw / 2, u1, c + s * sw / 2, SH - H0, wallM(o.clr || '#e8e4da'), { z0: H0, c: false, t: 0.15 }); if (o.capEnds) for (const uu of [u0, u1]) W(uu, c - sw / 2, uu, c + sw / 2, SH - H0, wallM(o.clr || '#e8e4da'), { z0: H0, c: false, t: 0.15 });
            K.ceil(u0, c - sw / 2, u1, c + sw / 2, SH, skyM(), 4); for (let u = u0 + 3; u < u1 - 2; u += 3.2) K.box(u, c, SH - 0.12, 0.12, sw, 0.12, tint(0x5a5e62));   // mullions
            m.ceils.push([u0, c - sw / 2, u1, c + sw / 2, SH + (K.dz || 0), K.dz || 0]); for (let u = u0 + (o.shaftM || 4); u < u1 - (o.shaftM || 3); u += o.shaftStep || 9) shaft(u, c, SH, sw * (o.shaftW || 1), along, o.shaftTilt); }
          else { const c = (u0 + u1) / 2; K.ceil(u0, v0, c - sw / 2, v1, H0, (o.ceilM || tiles()), 1.2); K.ceil(c + sw / 2, v0, u1, v1, H0, (o.ceilM || tiles()), 1.2); for (const s of [-1, 1]) W(c + s * sw / 2, v0, c + s * sw / 2, v1, SH - H0, wallM(o.clr || '#e8e4da'), { z0: H0, c: false, t: 0.15 }); if (o.capEnds) for (const vv of [v0, v1]) W(c - sw / 2, vv, c + sw / 2, vv, SH - H0, wallM(o.clr || '#e8e4da'), { z0: H0, c: false, t: 0.15 });
            K.ceil(c - sw / 2, v0, c + sw / 2, v1, SH, skyM(), 4); for (let v = v0 + 3; v < v1 - 2; v += 3.2) K.box(c, v, SH - 0.12, sw, 0.12, 0.12, tint(0x5a5e62)); m.ceils.push([c - sw / 2, v0, c + sw / 2, v1, SH + (K.dz || 0), K.dz || 0]); for (let v = v0 + (o.shaftM || 4); v < v1 - (o.shaftM || 3); v += o.shaftStep || 9) shaft(c, v, SH, sw * (o.shaftW || 1), along, o.shaftTilt); } }
        else K.ceil(u0, v0, u1, v1, H0, o.ceilM || tiles(), 1.2);
        if (!o.noLights) for (let u = u0 + 3; u < u1 - 1; u += 6) for (let v = v0 + 2.5; v < v1 - 1; v += 5) { if (sw > 0 && (along ? Math.abs(v - (v0 + v1) / 2) < sw / 2 + 0.6 : Math.abs(u - (u0 + u1) / 2) < sw / 2 + 0.6)) continue; K.box(u, v, H0 - 0.04, 1.2, 0.3, 0.03, basic(0xf4f6ee)); } },
      // a storefront row along a concourse edge (v = e), dir +1 = shops to the north, -1 = to the south; units: {u0,u1,d,kind,name,sub,theme,col}
      row(units, e, dir, Hc) { for (let i = 0; i < units.length; i++) h.unit(units[i], e, dir, Hc, i === 0, units[i + 1]); },
      unit(s, e, dir, Hc, first, next) {
        const d = s.d || 16, vb = e + dir * d, vlo = Math.min(e, vb), vhi = Math.max(e, vb), Hs = s.h || 3.6, ow = s.kind === 'vest' ? s.u1 - s.u0 : Math.min(s.open || 6.5, (s.u1 - s.u0) * 0.6), oc = (s.u0 + s.u1) / 2;
        const wm = wallM(s.wall || '#d8d0c0');
        if (first) W(s.u0, e, s.u0, vb, s.kind === 'vest' ? Hc : Hs, wm);
        W(s.u1, e, s.u1, next ? e + dir * Math.max(d, next.d || 16) : vb, s.kind === 'vest' || next?.kind === 'vest' ? Hc : Hs, wm);
        if (s.kind !== 'vest') W(s.u0, vb, s.u1, vb, Hs, wm);
        // storefront: piers + glass beside the opening, header over it, bulkhead + sign up to the concourse ceiling
        if (s.kind !== 'vest') { const a = oc - ow / 2, b = oc + ow / 2; for (const [p0, p1] of [[s.u0, a], [b, s.u1]]) if (p1 - p0 > 0.05) { K.box((p0 + p1) / 2, e, 0, p1 - p0, 0.2, 0.55, tint(0x3a3a3c), { c: 'wall' }); K.box((p0 + p1) / 2, e, 0.55, p1 - p0, 0.08, 2.35, glass(), { c: 'wall' }); K.box(p0 + 0.06, e, 0, 0.14, 0.24, 2.9, tint(0x8a8a86)); K.box(p1 - 0.06, e, 0, 0.14, 0.24, 2.9, tint(0x8a8a86)); }
          K.box(oc, e, 2.9, s.u1 - s.u0, 0.24, Hs - 2.9, wm); W(s.u0, e, s.u1, e, Hc - Hs, wallM('#bdb5a6'), { z0: Hs, c: false, t: 0.3 });
          if (s.name) { const sw = Math.min(s.u1 - s.u0 - 1.2, 9), mt = signMat(s.name, s.sub, s.bg || '#1a1a1a', s.fg || '#ffffff'); K.plane(oc, e - dir * 0.17, Math.min(Hs + 0.8, Hc - 0.7), sw, sw * 96 / 512, mt, dir > 0 ? 0 : Math.PI); }
          // the unit itself: own floor finish, low ceiling, lights
          const ff = s.theme === 'grocery' || s.theme === 'drug' || s.theme === 'dollar' || s.theme === 'hardware' ? vinyl('#d8d4c8') : s.theme === 'cinema' ? carpet('#5a1a2a') : carpet(s.carpet || '#4a4e5a');
          K.floor(s.u0 + 0.1, vlo + 0.1, s.u1 - 0.1, vhi - 0.1, 0.005, ff, 2); h.hall(s.u0, vlo, s.u1, vhi, Hs, { noFloor: true });
          h.fit(s, e, dir, d); }
        else { K.floor(s.u0, vlo, s.u1, vhi, 0, terrazzo('#c4bba8'), 4); h.hall(s.u0, vlo, s.u1, vhi, Hc - 1, { noFloor: true }); h.vestDoors(s, vb, dir, Hc - 1); W(s.u0, e, s.u1, e, 1.05, wallM('#bdb5a6'), { z0: Hc - 1.02, c: false, t: 0.3 }); K.plane(oc, e - dir * 0.17, Hc - 0.5, 3.4, 0.6, signMat('ENTRANCE · PARKING', '', '#2a2a2a', '#ffffff', 'entr'), dir > 0 ? 0 : Math.PI); }
      },
      // vestibule end: glass door pair + transom with the parking lot beyond (the real exit; the exit marker sits in front of it)
      vestDoors(s, vb, dir, Hv) { const oc = (s.u0 + s.u1) / 2, w = s.u1 - s.u0; K.wall(s.u0, vb, s.u1, vb, Hv, wallM('#bdb5a6'));
        K.plane(oc, vb - dir * 0.13, 1.6, w - 1, 3.0, lotM(), dir > 0 ? 0 : Math.PI);
        for (const x of [-1.4, -0.47, 0.47, 1.4]) K.box(oc + x, vb - dir * 0.2, 0, 0.88, 0.06, 2.3, glass());
        for (const x of [-1.9, -0.93, 0, 0.93, 1.9]) K.box(oc + x, vb - dir * 0.2, 0, 0.07, 0.1, 2.4, tint(0x4a4a4c)); K.box(oc, vb - dir * 0.2, 2.35, 3.9, 0.1, 0.1, tint(0x4a4a4c));
        for (const x of [-0.12, 0.12]) K.box(oc + x * 3, vb - dir * 0.28, 1.0, 0.03, 0.04, 0.35, tint(0xc8c8c4));
        K.plane(oc, vb - dir * 0.2, 2.8, 1.4, 0.3, signMat('EXIT', '', '#1a7a2a', '#ffffff', 'exitsign'), dir > 0 ? 0 : Math.PI);
        K.box(oc, vb - dir * 1.4, 0.005, 3.2, 1.8, 0.01, carpet('#2a2a30')); },
      // shop fittings by theme: perimeter shelving, gondolas, counter + till, themed loot, stocked junk
      // an anchor store (department / grocery) on a concourse end: walls with an opening, sign, gondola grid, tills, themed loot
      anchor(a) { const { u0, v0, u1, v1, Hc } = a, Ha = a.h || 4.6, wm = wallM(a.wall || '#d8d0c0'), [g0, g1] = a.gap, side = a.side;
        for (const [p, q] of side === 'e' || side === 'w' ? [[v0, g0], [g1, v1]] : [[u0, g0], [g1, u1]]) { const x = side === 'e' ? u1 : side === 'w' ? u0 : null, y = side === 'n' ? v1 : side === 's' ? v0 : null; if (x != null) W(x, p, x, q, Hc, wm); else W(p, y, q, y, Hc, wm); }
        { const x = side === 'e' ? u1 : u0; if (side === 'e' || side === 'w') W(x, g0, x, g1, Hc - Ha, wm, { z0: Ha, c: false }); }
        if (side !== 'w') W(u0, v0, u0, v1, Ha + 1, wm); if (side !== 'e') W(u1, v0, u1, v1, Ha + 1, wm); W(u0, v0, u1, v0, Ha + 1, wm); W(u0, v1, u1, v1, Ha + 1, wm);
        const gc = (g0 + g1) / 2, sx = side === 'e' ? u1 + 0.18 : u0 - 0.18; K.plane(sx, gc, a.signZ ?? Ha + 0.7, Math.min(9, g1 - g0 + 1), 1.6, signMat(a.name, a.sub, a.bg, a.fg || '#ffffff'), side === 'e' ? Math.PI / 2 : -Math.PI / 2);
        K.floor(u0, v0, u1, v1, 0, vinyl(a.floor || '#dcd8cc'), 2); h.hall(u0, v0, u1, v1, Ha, { noFloor: true });
        const rng = rnd(u0 * 3 + v0), cols = a.cols || [0xc81e2a, 0xe8d8a8, 0x2a4a8a, 0xe8e0d0, 0x3a7a3a], inner = side === 'e' ? -1 : 1, x0 = side === 'e' ? u1 - 9 : u0 + 9, x1 = side === 'e' ? u0 + 4 : u1 - 4;
        const kinds = a.kinds || ['home', 'toys', 'drug', 'sport', 'hard']; let ci = 0;   // m33: departments per column (packaged-goods faces), clothing-rack floors, coolers, pallets, the Jones endcap
        for (let u = Math.min(x0, x1); u <= Math.max(x0, x1); u += 5.4, ci++) for (let k = 0; k < 2; k++) { const L = (v1 - v0 - 16) / 2, v = v0 + 5 + k * (L + 6) + L / 2; if (a.skip?.(u, v)) continue; if (a.racks?.(ci, k)) { for (let j = 0; j < Math.floor(L / 3.2); j++) h.rack(u + (j % 2 ? 1.1 : -1.1), v - L / 2 + 1.6 + j * 3.2, ci + j); continue; } h.gondola(u, v, L, kinds[(ci * 2 + k) % kinds.length], ci + k); }
        if (a.coolers) h.coolers(side === 'e' ? u0 + 0.6 : u1 - 0.6, v0 + 3, v1 - 3, side === 'e' ? 1 : -1, a.skip);
        if (a.pallets) for (let v = v0 + 6; v < v1 - 5; v += 7) if (Math.abs(v - (g0 + g1) / 2) > 7) h.pallet(side === 'e' ? u1 - 6.5 : u0 + 6.5, v, Math.floor(v));
        if (a.jones) h.jones(side === 'e' ? u1 - 6.5 : u0 + 6.5, (g0 + g1) / 2 + 9);
        const tu = side === 'e' ? u1 - 4 : u0 + 4; for (const dv of [-12, -6, 6, 12]) { const v = gc + dv; if (v < v0 + 2 || v > v1 - 2) continue; K.box(tu, v, 0, 1.4, 2.4, 1.0, tint(0x6a5a4a), { c: 'solid', top: true }); K.box(tu, v + 0.6, 1.0, 0.4, 0.3, 0.3, tint(0x2a2a2a)); window.__LOOTQ?.push({ kind: 'till', x: K.world(tu, v)[0], y: K.world(tu, v)[1], z: K.z(0), name: a.name + ' till' }); }
        for (const [k, u, v] of a.loot || []) window.__LOOTQ?.push({ kind: k, x: K.world(u, v)[0], y: K.world(u, v)[1], z: K.z(0), name: a.name + ' — ' + KINDS[k].name.toLowerCase() });
        m.stock ??= []; for (const [n, cnt] of a.stock || []) for (let i = 0; i < cnt; i++) m.stock.push([n, (tu + (side === 'e' ? -3 : 3)) + (rng() - 0.5) * 3, v0 + 4 + rng() * (v1 - v0 - 8), rng() * 6.28, K.dz || 0]);
        for (let i = 0; i < 3; i++) { const v = v0 + (i + 1) * (v1 - v0) / 4; K.box(u0 + (u1 - u0) / 2, v, Ha - 1.0, 6, 0.06, 0.9, signMat(a.name, ['great prices', 'everyday low', 'check it out'][i], a.bg, '#ffffff', a.name + i)); } },
      // a glass door pair + lot view set into a wall at (u, v), facing ry (0 = faces -v / south, PI/2 = faces +u / east ...)
      doorPair(u, v, ry, Hd = 3.0) { const g = new THREE.Group(), add = (geo, mat, x, y, z) => { const o = new THREE.Mesh(geo, mat); o.position.set(x, y, z); g.add(o); };
        add(new THREE.PlaneGeometry(4.6, 3.0), lotM(), 0, 1.6, -0.02); for (const x of [-1.4, -0.47, 0.47, 1.4]) add(new THREE.BoxGeometry(0.88, 2.3, 0.06), glass(), x, 1.15, 0.05); for (const x of [-1.9, -0.93, 0, 0.93, 1.9]) add(new THREE.BoxGeometry(0.07, 2.4, 0.1), tint(0x4a4a4c), x, 1.2, 0.05);
        add(new THREE.BoxGeometry(3.9, 0.1, 0.1), tint(0x4a4a4c), 0, 2.4, 0.05); add(new THREE.PlaneGeometry(1.4, 0.3), signMat('EXIT', '', '#1a7a2a', '#ffffff', 'exitsign'), 0, 2.8, 0.06); add(new THREE.BoxGeometry(3.2, 0.01, 1.8), carpet('#2a2a30'), 0, 0.005, 1.0); K.add(g, u, v, 0, ry); },
      fit(s, e, dir, d) {
        const t = s.theme || 'none', c = THEME_COL[t] ?? 0x6a6a6a, vb = e + dir * d, w = s.u1 - s.u0, oc = (s.u0 + s.u1) / 2, rng = rnd(s.u0 * 7 + e);
        const bk = (u, v, su, sv, sz, mc) => K.box(u, v, 0, su, sv, sz, tint(mc), { c: 'solid', top: sz < 1.3 });
        // back-wall shelving + accent band
        if (t !== 'cinema' && !s.noBack) { bk(oc, vb - dir * 0.45, w - 1.2, 0.7, 1.9, 0xd8d4cc); K.box(oc, vb - dir * 0.81, 1.95, w - 1.2, 0.02, 0.5, tint(c)); if (PK[t]) { const n = Math.max(1, Math.round((w - 1.2) / 2)), sl = (w - 1.2) / n; for (let j = 0; j < n; j++) K.plane(s.u0 + 0.6 + (j + 0.5) * sl, vb - dir * 0.812, 0.95, sl, 1.6, prodMat(PK[t], j % 3), dir > 0 ? 0 : Math.PI); } else for (const z of [0.5, 1.0, 1.5]) K.box(oc, vb - dir * 0.85, z, w - 1.4, 0.05, 0.12, tint(rng() < 0.5 ? c : 0xe8e0c8)); }
        // gondolas (aisles) for big units; racks for clothing; counter near the door
        const deep = d - 4, nG = t === 'grocery' ? Math.floor((w - 4) / 3.4) : Math.max(0, Math.min(3, Math.floor((w - 4) / 4)));
        if (t === 'cloth') { for (let i = 0; i < Math.floor(w / 3.2); i++) for (let k = 0; k < 2; k++) { const u = s.u0 + 1.8 + i * 3.2, v = e + dir * (5 + k * 5); K.cyl(u, v, 0, 0.55, 0.05, tint(0x8a8a8a)); K.cyl(u, v, 0.05, 0.03, 1.3, tint(0x9a9a9a)); K.cyl(u, v, 1.3, 0.55, 0.04, tint(0x9a9a9a)); for (let j = 0; j < 8; j++) { const a = j / 8 * 6.28; K.box(u + Math.cos(a) * 0.45, v + Math.sin(a) * 0.45, 0.55, 0.06, 0.4, 0.75, tint([0x8a2a4a, 0x2a4a6a, 0xe8e0d0, 0x3a3a3a, 0x6a8a3a][j % 5]), { ry: a }); } col.addCircle(...K.world(u, v), 0.6, { zTop: K.z(1.4), kind: 'prop' }); } }
        else if (t !== 'cinema' && t !== 'none') for (let i = 0; i < nG; i++) { const u = s.u0 + 2.2 + (i + 0.5) * ((w - 4.4) / Math.max(1, nG)), v = e + dir * (2.5 + deep / 2 + 0.5), L = Math.max(2, deep - 3);
          bk(u, v, 1.0, L, 1.5, 0xd8d4cc); if (PK[t]) { const n = Math.max(1, Math.round(L / 2)), sl = L / n; for (let j = 0; j < n; j++) { const vv = v - L / 2 + (j + 0.5) * sl; K.plane(u + 0.512, vv, 0.78, sl, 1.3, prodMat(PK[t], (i + j) % 3), Math.PI / 2); K.plane(u - 0.512, vv, 0.78, sl, 1.3, prodMat(PK[t], (i + j + 1) % 3), -Math.PI / 2); } } else for (const z of [0.35, 0.8, 1.25]) for (const sd of [-1, 1]) K.box(u + sd * 0.52, v, z, 0.06, L - 0.2, 0.22, tint(rng() < 0.4 ? c : [0xe8d8a8, 0xa8c8e8, 0xe8a8a8, 0xc8e8a8][Math.floor(rng() * 4)])); K.box(u, v - dir * (L / 2 + 0.05), 1.55, 0.95, 0.04, 0.35, tint(c)); }
        if (t !== 'none') { const cu = s.u0 + 1.6, cv = e + dir * 2.2; bk(cu, cv, 1.6, 0.8, 1.0, 0x6a5a4a); K.box(cu, cv, 1.0, 0.4, 0.3, 0.25, tint(0x2a2a2a)); window.__LOOTQ?.push({ kind: 'till', x: K.world(cu, cv)[0], y: K.world(cu, cv)[1], z: K.z(0), name: (s.name || 'Shop') + ' till' }); }
        if (LOOT[t]) for (let i = 0; i < (w > 20 ? 3 : w > 12 ? 2 : 1); i++) { const u = s.u0 + 2 + (i + 0.5) * ((w - 4) / (w > 20 ? 3 : w > 12 ? 2 : 1)), v = vb - dir * 1.3, [x, y] = K.world(u, v); window.__LOOTQ?.push({ kind: LOOT[t], x, y, z: K.z(0), name: (s.name || 'Shop') + ' — ' + KINDS[LOOT[t]].name.toLowerCase() }); }
        const list = STOCK[t] || []; m.stock ??= []; for (let i = 0; i < list.length + (w > 24 ? 3 : 0); i++) { const n = list[i % list.length]; if (!n) continue; const u = s.u0 + 1.4 + rng() * (w - 2.8), v = e + dir * (1.4 + rng() * Math.max(0.6, Math.min(2.4, deep - 2))); m.stock.push([n, u, v, rng() * 6.28, K.dz || 0]); }
      },
      // a freestanding fixture you can skate onto (top platform) and grind (all four top edges)
      ledgeBox(u, v, su, sv, sz, mat, o = {}) { K.box(u, v, 0, su, sv, sz, mat, { c: 'solid', top: true }); if (o.grind !== false) { const a = su / 2 - 0.05, b = sv / 2 - 0.05, z = sz; h.grind([[u - a, v - b, z], [u + a, v - b, z]]); h.grind([[u - a, v + b, z], [u + a, v + b, z]]); if (o.ends !== false) { h.grind([[u - a, v - b, z], [u - a, v + b, z]]); h.grind([[u + a, v - b, z], [u + a, v + b, z]]); } } },
      grind(pts) { m.grinds.push(K.dz ? pts.map(([u, v, z]) => [u, v, z + K.dz]) : pts); },
      planter(u, v, L, Wd, along = true) { const su = along ? L : Wd, sv = along ? Wd : L; h.ledgeBox(u, v, su, sv, 0.55, tint(0x8a7a62)); K.box(u, v, 0.55, su - 0.3, sv - 0.3, 0.02, tint(0x3a2a1a));
        for (let i = 0; i < Math.max(2, Math.floor(L / 1.6)); i++) { const t = (i + 0.5) / Math.max(2, Math.floor(L / 1.6)) - 0.5, pu = u + (along ? t * (L - 0.8) : 0), pv = v + (along ? 0 : t * (L - 0.8)); K.cyl(pu, pv, 0.55, 0.03, 0.9, tint(0x5a3a1a)); for (let k = 0; k < 4; k++) { const b = new THREE.Mesh(new THREE.SphereGeometry(0.32, 7, 5), tint(k % 2 ? 0x2a5a2a : 0x3a6a2a)); b.scale.y = 0.75; K.add(b, pu + Math.cos(k * 1.6) * 0.22, pv + Math.sin(k * 1.6) * 0.22, 1.35 + (k % 2) * 0.2); } }
        // built-in bench seats along both long sides (wood slats on the ledge — grindable like any ledge)
        for (const sd of [-1, 1]) K.box(u + (along ? 0 : sd * (Wd / 2 + 0.25)), v + (along ? sd * (Wd / 2 + 0.25) : 0), 0, along ? L - 1.0 : 0.5, along ? 0.5 : L - 1.0, 0.45, tint(0x8a5a34), { c: 'solid', top: true });
        for (const sd of [-1, 1]) { const o = Wd / 2 + 0.47; h.grind(along ? [[u - L / 2 + 0.6, v + sd * o, 0.45], [u + L / 2 - 0.6, v + sd * o, 0.45]] : [[u + sd * o, v - L / 2 + 0.6, 0.45], [u + sd * o, v + L / 2 - 0.6, 0.45]]); } },
      fountain(u, v, r) { const seg = 24; K.cyl(u, v, 0, r, 0.5, tint(0xa89a82), { c: true, seg }); K.cyl(u, v, 0.5, r, 0.06, tint(0xc8bca4), { seg }); const wm = new THREE.MeshBasicMaterial({ color: 0x5a8aa8, transparent: true, opacity: 0.8 }); const w = K.cyl(u, v, 0.3, r - 0.25, 0.22, wm, { seg }); w.userData.dyn = true; m.water = w;
        const rim = []; for (let i = 0; i <= seg; i++) { const a = i / seg * Math.PI * 2; rim.push([u + Math.cos(a) * (r - 0.12), v + Math.sin(a) * (r - 0.12), 0.56]); } h.grind(rim);
        K.cyl(u, v, 0.5, 0.5, 1.2, tint(0xb8ac94)); K.cyl(u, v, 1.7, 1.1, 0.12, tint(0xc8bca4)); K.cyl(u, v, 1.82, 0.18, 0.7, tint(0xb8ac94));
        const jm = new THREE.MeshBasicMaterial({ color: 0xd8eef8, transparent: true, opacity: 0.45, depthWrite: false }); const j = K.cyl(u, v, 2.5, 0.05, 1.0, jm, { r2: 0.02 }); j.userData.dyn = true; m.jet = j;
        for (let i = 0; i < 8; i++) { const a = i / 8 * 6.28, s = K.cyl(u + Math.cos(a) * 0.8, v + Math.sin(a) * 0.8, 0.6, 0.04, 1.2, jm, { r2: 0.01 }); s.userData.dyn = true; s.rotation.z = Math.cos(a) * 0.5; s.rotation.x = -Math.sin(a) * 0.5; }
        // coins on the bottom (it's a mall fountain)
        for (let i = 0; i < 30; i++) { const a = Math.random() * 6.28, rr = Math.random() * (r - 0.6) + 0.5; K.box(u + Math.cos(a) * rr, v + Math.sin(a) * rr, 0.3, 0.05, 0.05, 0.01, basic(i % 3 ? 0xc8a040 : 0xb8b8b8)); } },
      // m33: a gondola run along v with packaged-goods faces on both long sides and both endcaps
      gondola(u, v, L, kind, vi = 0, Hg = 1.6, wd = 1.2) {   // m34: shelf boards + price lips + 3D product blocks (varied depth/height), not a flat picture
        K.box(u, v, 0, wd, L, Hg, hideM(), { c: 'solid', top: true }); { const a = wd / 2 - 0.05, b = L / 2 - 0.05; h.grind([[u - a, v - b, Hg], [u - a, v + b, Hg]]); h.grind([[u + a, v - b, Hg], [u + a, v + b, Hg]]); }
        K.box(u, v, 0, 0.34, L, Hg, tint(0x8a8a86)); K.box(u, v, Hg - 0.04, wd, L, 0.04, tint(0xd8d4cc)); K.box(u, v, 0, wd, L, 0.12, tint(0x4a4a4c)); const rr = rnd(u * 13 + v * 7 + vi * 3 + 1);
        for (const z of [0.12, 0.6, 1.08]) { K.box(u, v, z, wd, L, 0.025, tint(0xc8c4bc)); for (const s of [-1, 1]) { K.box(u + s * (wd / 2 - 0.01), v, z - 0.035, 0.02, L, 0.06, tint(0xeceae4)); let vv = v - L / 2 + 0.06;
          while (vv < v + L / 2 - 0.35) { const bw = Math.min(0.75 + rr() * 0.5, v + L / 2 - 0.06 - vv), dd = 0.24 + rr() * 0.17, hb = 0.42 * (0.62 + rr() * 0.38); K.box(u + s * (0.17 + dd / 2), vv + bw / 2, z + 0.025, dd, bw - 0.04, hb, rowMat(kind, Math.floor(rr() * 4))); vv += bw; } } }
        for (const s of [-1, 1]) K.plane(u, v + s * (L / 2 + 0.012), 0.82, wd - 0.1, 1.42, prodMat(kind, (vi + 2) % 3), s > 0 ? Math.PI : 0); },
      // a round clothing rack (hangers all round), solid
      rack(u, v, seed = 0) { K.cyl(u, v, 0, 0.55, 0.05, tint(0x8a8a8a)); K.cyl(u, v, 0.05, 0.03, 1.3, tint(0x9a9a9a)); K.cyl(u, v, 1.3, 0.55, 0.04, tint(0x9a9a9a)); for (let j = 0; j < 8; j++) { const a = j / 8 * 6.28; K.box(u + Math.cos(a) * 0.45, v + Math.sin(a) * 0.45, 0.55, 0.06, 0.4, 0.75, tint([0x8a2a4a, 0x2a4a6a, 0xe8e0d0, 0x3a3a3a, 0x6a8a3a, 0xc8a07a][(j + seed) % 6]), { ry: a }); } col.addCircle(...K.world(u, v), 0.6, { zTop: K.z(1.4), kind: 'prop' }); },
      // a shipping pallet of cased stock in the action alley (skateable top) with a ROLLBACK flag
      pallet(u, v, vi = 0) { K.box(u, v, 0, 1.2, 1.0, 0.14, tint(0x8a6a3a), { c: 'solid', top: true }); h.ledgeBox(u, v, 1.1, 0.9, 1.24, crateMat(vi)); K.cyl(u + 0.45, v + 0.35, 1.24, 0.015, 0.55, tint(0x4a4a4a)); for (const ry of [0, Math.PI]) K.plane(u + 0.45, v + 0.35 + (ry ? 0.01 : -0.01), 1.9, 0.6, 0.3, signMat('ROLLBACK', 'was 4.97', '#f0c81a', '#1a3a8a', 'rollback'), ry); },
      // a bank of glass-door coolers along v at u, facing +u (dir 1) or -u (dir -1)
      coolers(u, v0, v1, dir, skip) { for (let v = v0; v + 2.2 <= v1; v += 2.2) { const vc = v + 1.1; if (skip?.(u, vc)) continue; K.box(u, vc, 0, 1.0, 2.2, 2.2, tint(0xe8e8e4), { c: 'solid' }); K.plane(u + dir * 0.512, vc, 1.08, 2.16, 2.0, coolerMat(Math.floor(vc) % 3), dir > 0 ? Math.PI / 2 : -Math.PI / 2); K.box(u, vc, 2.2, 1.0, 2.2, 0.3, tint(0x2a6ac8)); } },
      // the Jones Soda endcap pyramid (the city's drink): stacked 12-pack cases with labels
      jones(u, v) { for (let t = 0; t < 3; t++) { const s = 1.6 - t * 0.45; K.box(u, v, t * 0.36, s, s, 0.36, tint(0x1a1a1a), { c: 'solid', top: true }); for (const ry of [0, Math.PI / 2, Math.PI, -Math.PI / 2]) K.plane(u + Math.sin(ry) * (s / 2 + 0.01), v - Math.cos(ry) * (s / 2 + 0.01), t * 0.36 + 0.18, s - 0.05, 0.3, signMat('JONES SODA CO.', '12 pack', '#1a1a1a', '#e8c81a', 'jones'), ry); }
        K.cyl(u, v, 1.08, 0.02, 0.4, tint(0x4a4a4a));
        K.plane(u, v, 1.6, 1.4, 0.35, signMat('JONES SODA', '2 for 5 caps', '#c81e1e', '#ffffff', 'jones2'), Math.PI); K.plane(u, v, 1.6, 1.4, 0.35, signMat('JONES SODA', '2 for 5 caps', '#c81e1e', '#ffffff', 'jones2'), 0); },
      kiosk(u, v, name, sub, c, along = true) { const su = along ? 3.2 : 1.8, sv = along ? 1.8 : 3.2; h.ledgeBox(u, v, su, sv, 1.05, tint(c), { ends: true }); K.box(u, v, 1.05, su - 0.2, sv - 0.2, 0.04, tint(0xe8e4da));
        for (const [a, b] of [[-1, -1], [1, 1]]) K.box(u + a * (su / 2 - 0.1), v + b * (sv / 2 - 0.1), 1.05, 0.08, 0.08, 1.4, tint(0x4a4a4c));
        K.box(u, v, 2.45, su + 0.2, sv + 0.2, 0.1, tint(c)); const mt = signMat(name, sub, '#' + c.toString(16).padStart(6, '0'), '#ffffff'); for (const ry of [0, Math.PI]) K.plane(u + (along ? 0 : (ry ? 1 : -1) * (su / 2 + 0.11)), v + (along ? (ry ? 1 : -1) * (sv / 2 + 0.11) : 0), 2.7, 2.6, 0.49, mt, along ? (ry ? Math.PI : 0) : (ry ? Math.PI / 2 : -Math.PI / 2));
        K.box(u, v, 2.55, su, sv, 0.3, tint(c)); },
      railing(u0, v0, u1, v1, hgt = 0.95, z0 = 0) { const L = Math.hypot(u1 - u0, v1 - v0), n = Math.max(1, Math.round(L / 1.6)); K.wall(u0, v0, u1, v1, hgt, tint(0x9a9ea2), { t: 0.06, z0, c: true }); for (let i = 0; i <= n; i++) { const t = i / n; K.box(u0 + (u1 - u0) * t, v0 + (v1 - v0) * t, z0, 0.08, 0.08, hgt + 0.02, tint(0x6a6e72)); }
        h.grind([[u0, v0, z0 + hgt + 0.02], [u1, v1, z0 + hgt + 0.02]]); },
      // sunken seating pit (stepped: each step is a ledge you can grind off), rails along two sides with walk-in gaps
      pit(u0, v0, u1, v1, steps = 3, rise = 0.2, run = 0.6) { const S = []; for (let i = 0; i < steps; i++) S.push([i * run, -(i + 1) * rise]); m.pits.push([u0, v0, u1, v1, S]);
        for (let i = 0; i < steps; i++) { const a = i * run, z = -(i + 1) * rise, fm = i === steps - 1 ? terrazzo('#b8ae9a') : terrazzo('#c8bea8');
          const [x0, y0, x1, y1] = [u0 + a, v0 + a, u1 - a, v1 - a];
          if (i === steps - 1) K.floor(x0, y0, x1, y1, z, fm, 4); else { K.floor(x0, y0, x1, y0 + run, z, fm, 4); K.floor(x0, y1 - run, x1, y1, z, fm, 4); K.floor(x0, y0 + run, x0 + run, y1 - run, z, fm, 4); K.floor(x1 - run, y0 + run, x1, y1 - run, z, fm, 4); }
          K.wall(x0, y0, x1, y0, rise, tint(0xa89a82), { z0: z, c: false, t: 0.04 }); K.wall(x0, y1, x1, y1, rise, tint(0xa89a82), { z0: z, c: false, t: 0.04 }); K.wall(x0, y0, x0, y1, rise, tint(0xa89a82), { z0: z, c: false, t: 0.04 }); K.wall(x1, y0, x1, y1, rise, tint(0xa89a82), { z0: z, c: false, t: 0.04 });
          h.grind([[x0, y0, z + rise], [x1, y0, z + rise]]); h.grind([[x0, y1, z + rise], [x1, y1, z + rise]]); } },
      shaft(u, v, SH, sw, along, tilt) { shaft(u, v, SH, sw, along, tilt); },
      npc(look, u, v, yaw, o) { const g = makePerson(look), [x, y] = K.world(u, v); const n = life ? life.addNpc(g, x, y, Object.assign({ yaw, role: 'civ', idle: true }, o)) : g; Object.assign(n.userData, { zAbs: K.z(K.dz ? 0 : m.pitZ(u, v)), x, y, pocket: m.def.g }); n.position.copy(V(x, y, K.z(K.dz ? 0 : m.pitZ(u, v)))); n.rotation.y = yaw; m.def.g.attach?.(n); return n; },
    };
    function shaft(u, v, SH, sw, along, tilt) { const g = new THREE.Group(); for (const ry of [0, Math.PI / 2]) { const p = new THREE.Mesh(new THREE.PlaneGeometry(sw * 0.9, SH), shaftMat()); p.rotation.y = ry; g.add(p); } g.rotation.z = tilt ?? 0.28; g.rotation.x = (tilt ?? 0.28) * 0.43; g.userData.dyn = true; g.traverse(o => o.userData.dyn = true); K.add(g, u + 0.9, v, SH / 2 - 0.2); m.shafts.push(g); }
    return h;
  }
  function rnd(s) { let x = Math.abs(Math.floor(s * 9973)) % 2147483647 || 7; return () => (x = x * 16807 % 2147483647) / 2147483647; }
  // merge static meshes per material (hundreds of boxes -> a few dozen draw calls); 'dyn' meshes (water, shafts) stay separate
  function mergeStatic(g) {   // m36: flatten every static mesh under g (not just direct children) so gondolas/units/racks become a handful of draws
    g.updateMatrixWorld(true); const inv = new THREE.Matrix4().copy(g.matrixWorld).invert(), rel = new THREE.Matrix4(), by = new Map(), doomed = [];
    const skip = (o) => { if (o.isInstancedMesh || !o.geometry || o.material?.visible === false) return true; for (let p = o; p && p !== g.parent; p = p.parent) if (p.userData?.dyn || p.userData?.m34a) return true; return false; };
    g.traverse(o => { if (!o.isMesh || skip(o)) return; o.updateWorldMatrix(true, false); const geo = o.geometry.clone(); rel.multiplyMatrices(inv, o.matrixWorld); geo.applyMatrix4(rel);
      for (const k of Object.keys(geo.attributes)) if (!['position', 'normal', 'uv'].includes(k)) geo.deleteAttribute(k);
      if (!geo.attributes.position) return; if (!geo.attributes.normal) geo.computeVertexNormals();
      if (!geo.attributes.uv) geo.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(geo.attributes.position.count * 2), 2));
      let e = by.get(o.material); if (!e) by.set(o.material, e = []); e.push(geo); doomed.push(o); });
    for (const o of doomed) o.parent?.remove(o);
    const st = { in: doomed.length, out: 0, mats: by.size, fail: 0, err: [] };
    for (const [mat, l] of by) { const pack = (xs) => { try { return mergeGeometries(xs, false); } catch (e) { st.err.push(e.message.slice(0, 80)); return null; } };
      let mg = pack(l); if (!mg) mg = pack(l.map(x => { try { return x.index ? x.toNonIndexed() : x; } catch (e) { return x; } }));
      if (mg) { g.add(new THREE.Mesh(mg, mat)); st.out++; } else { st.fail += l.length; for (const geo of l) { g.add(new THREE.Mesh(geo, mat)); st.out++; } } }
    g.userData.merge = st; }

  function placeAll(m, K) { if (!props?.place) return; const Z = (dz) => dz ? K.z(dz) : undefined;
    for (const [n, u, v, yaw, dz] of m.stock || []) props.place(n, ...K.world(u, v), yaw, true, Z(dz)); for (const [n, u, v, yaw, dz] of m.junk || []) props.place(n, ...K.world(u, v), yaw ?? Math.random() * 6.28, true, Z(dz)); for (const [u, v, yaw, dz] of m.chairs || []) props.place('Folding Chair', ...K.world(u, v), yaw, true, Z(dz)); }
  // the same kit, one floor up (dz metres): every z argument shifted
  function lift(K, dz) { return { ...K, dz, box: (u, v, z0, ...r) => K.box(u, v, z0 + dz, ...r), cyl: (u, v, z0, ...r) => K.cyl(u, v, z0 + dz, ...r), floor: (u0, v0, u1, v1, z, ...r) => K.floor(u0, v0, u1, v1, z + dz, ...r), ceil: (u0, v0, u1, v1, z, ...r) => K.ceil(u0, v0, u1, v1, z + dz, ...r),
    wall: (u0, v0, u1, v1, h, mt, o = {}) => K.wall(u0, v0, u1, v1, h, mt, { ...o, z0: (o.z0 || 0) + dz }), plane: (u, v, z, ...r) => K.plane(u, v, z + dz, ...r), stairs: (u, v, dir, w, n, run, rise, mt, z0 = 0) => K.stairs(u, v, dir, w, n, run, rise, mt, z0 + dz),
    add: (o, u, v, z = 0, ry = 0) => K.add(o, u, v, z + dz, ry), z: (z = 0) => K.z(z + dz), P: (u, v, z = 0) => K.P(u, v, z + dz) }; }
  // ---------- horde: agents on the walkable floor, streamed through the census tiers ----------
  function seedAgents(m) { const sp = m.spec, r = rnd(sp.seed || 11), A = m.agents, O = m.def.O, safe = (u, v) => m.safe.some(s => u > s[0] - 2 && u < s[2] + 2 && v > s[1] - 2 && v < s[3] + 2);
    const tot = sp.walk.reduce((s, w) => s + (w[2] - w[0]) * (w[3] - w[1]) * (w[4] ?? 1), 0);
    for (const w of sp.walk) { const n = Math.round(sp.horde * (w[2] - w[0]) * (w[3] - w[1]) * (w[4] ?? 1) / tot); for (let i = 0, tries = 0; i < n && tries < n * 6; tries++) { const u = w[0] + 0.8 + r() * (w[2] - w[0] - 1.6), v = w[1] + 0.8 + r() * (w[3] - w[1] - 1.6);
        if (safe(u, v) || (sp.noSpawn || []).some(([a, b, rr]) => Math.hypot(u - a, v - b) < rr)) continue; const lv = w[5] || 0, x = O.x + u, y = O.y + v, q = { x, y }; if (col.resolve(q, 0.35, O.h + (lv || m.pitZ(u, v)), 0.2) || Math.hypot(q.x - x, q.y - y) > 0.05) continue;
        A.push({ x, y, lv, yaw: r() * 6.28, ph: r() * 6.28, dead: false, z: null }); i++; } } }
  const PROMO = 24, LIVE = 26;
  function tickHorde(m, dt) {
    const L = life; if (!L) return; const px = P.p.x, py = P.p.y;
    for (let i = m.promoted.length - 1; i >= 0; i--) { const z = m.promoted[i], u = z.userData, a = u.mallAg; if (u.dead) { if (a) { a.dead = true; a.z = null; } u.mallAg = null; m.promoted.splice(i, 1); continue; } if (!L.zombies.includes(z)) { if (a) a.z = null; m.promoted.splice(i, 1); } }
    let room = LIVE - m.promoted.length; if (room <= 0) return;
    const O = m.def.O, pz = P.z - O.h, near = []; for (const a of m.agents) { if (a.dead || a.z) continue; const d = Math.hypot(a.x - px, a.y - py) + (Math.abs((a.lv || 0) - pz) > 2.2 ? 30 : 0); if (d < PROMO) near.push([d, a]); } near.sort((p, q) => p[0] - q[0]);
    for (const [, a] of near) { if (room-- <= 0) break; const z = L.spawnAt(a.x, a.y), u = z.userData; Object.assign(u, { mallAg: a, speed: 0.7 + Math.random() * 0.35, aggro: 9 + Math.random() * 4 }); z.rotation.y = a.yaw; if (m.levels) { const lv = a.lv || 0; u.zFn = (x, y) => O.h + m.levelZ(x - O.x, y - O.y, lv); z.position.y = u.zFn(a.x, a.y); } a.z = z; m.promoted.push(z); }
  }
  const C = window.__CENSUS; const hookCensus = () => { const c = window.__CENSUS; if (!c || c.inner) return !!c; c.inner = (Pp, t, A, B, m4, q, up, pv, sv) => { const m = api.inside(); if (!m) return [0, 0]; let nA = 0, nB = 0;
      for (const a of m.agents) { if (a.dead || a.z) continue; const d = Math.hypot(a.x - Pp.x, a.y - Pp.y); if (d < PROMO - 1 && !(m.levels && Math.abs((a.lv || 0) - (P.z - m.def.O.h)) > 2.2)) continue; const z = m.levels ? m.def.O.h + m.levelZ(a.x - m.def.O.x, a.y - m.def.O.y, a.lv || 0) : ground.at(a.x, a.y); q.setFromAxisAngle(up, a.yaw + Math.sin(t * 0.1 + a.ph) * 0.3); m4.compose(pv.set(a.x, z, -a.y), q, sv.setScalar(0.94 + (a.ph % 0.12)));
        if (d < 70 && nA < A.instanceMatrix.count) A.setMatrixAt(nA++, m4); else if (nB < B.instanceMatrix.count) B.setMatrixAt(nB++, m4); } return [nA, nB]; }; return true; };
  // safe rooms: nothing dead gets in (the shutter is down for them)
  function guardSafe(m) { const O = m.def.O; for (const z of life?.zombies || []) { const u = z.userData; if (u.dead) continue; for (const s of m.safe) { const lu = u.x - O.x, lv = u.y - O.y; if (lu > s[0] - 0.4 && lu < s[2] + 0.4 && lv > s[1] - 0.4 && lv < s[3] + 0.4) {
      const dl = [lu - (s[0] - 0.4), (s[2] + 0.4) - lu, lv - (s[1] - 0.4), (s[3] + 0.4) - lv], k = dl.indexOf(Math.min(...dl)); if (k === 0) u.x = O.x + s[0] - 0.5; else if (k === 1) u.x = O.x + s[2] + 0.5; else if (k === 2) u.y = O.y + s[1] - 0.5; else u.y = O.y + s[3] + 0.5; } } } }

  // ---------- muzak + PA (procedural, ambience bus) ----------
  const AU = { ctx: null, out: null, next: 0, bar: 0, pa: 0, on: 0 };
  const cap = document.createElement('div'); cap.style.cssText = 'position:fixed;left:50%;bottom:17%;transform:translateX(-50%);max-width:70%;text-align:center;font:italic 600 16px Questrial,sans-serif;color:#d8e8ff;text-shadow:0 2px 3px #000,0 0 2px #000;pointer-events:none;opacity:0;transition:opacity .5s;z-index:29;letter-spacing:.4px'; document.body.appendChild(cap);
  function audio() { if (AU.ctx) return AU.ctx; const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return null; try { AU.ctx = new AC(); AU.out = AU.ctx.createGain(); AU.out.gain.value = 0; const lp = AU.ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 2400; const rv = AU.ctx.createDelay(1); rv.delayTime.value = 0.23; const fb = AU.ctx.createGain(); fb.gain.value = 0.32; AU.out.connect(lp); lp.connect(bus(AU.ctx, 'amb')); lp.connect(rv); rv.connect(fb); fb.connect(rv); rv.connect(bus(AU.ctx, 'amb')); } catch (e) { AU.ctx = null; } return AU.ctx; }
  const F = (n) => 440 * Math.pow(2, (n - 69) / 12);
  const PROG = [[53, 57, 60, 64], [50, 53, 57, 60], [46, 50, 53, 57], [48, 52, 55, 58]];   // Fmaj7 Dm7 Bbmaj7 C7 — elevator soft rock
  function note(f, t, dur, g, type = 'triangle', det = 0) { const c = AU.ctx, o = c.createOscillator(), e = c.createGain(); o.type = type; o.frequency.value = f; o.detune.value = det + Math.sin(t * 0.7) * 8; e.gain.setValueAtTime(0, t); e.gain.linearRampToValueAtTime(g, t + 0.06); e.gain.exponentialRampToValueAtTime(0.0008, t + dur); o.connect(e); e.connect(AU.out); o.start(t); o.stop(t + dur + 0.05); }
  function muzak() { const c = AU.ctx; if (!c || c.state !== 'running') return; const t = c.currentTime; if (AU.next < t) AU.next = t + 0.1; while (AU.next < t + 1.2) { const ch = PROG[AU.bar % 4], b = AU.next, bl = 2.6;
      for (const n of ch) note(F(n), b, bl * 0.95, 0.035, 'triangle', (Math.random() - 0.5) * 6); note(F(ch[0] - 12), b, 1.2, 0.07, 'sine'); note(F(ch[0] - 12), b + bl / 2, 1.2, 0.06, 'sine');
      const pent = [0, 2, 4, 7, 9]; for (let k = 0; k < 4; k++) if (Math.random() < 0.55) note(F(65 + pent[Math.floor(Math.random() * 5)] + (Math.random() < 0.3 ? 12 : 0)), b + k * bl / 4, 0.9, 0.03, 'sine');
      AU.next += bl; AU.bar++; } }
  function paSay(text) { const c = AU.ctx; cap.textContent = 'PA: ' + text; cap.style.opacity = '1'; clearTimeout(AU.capT); AU.capT = setTimeout(() => cap.style.opacity = '0', 6500); if (!c || c.state !== 'running') return; const t = c.currentTime;
    [[79, 0], [76, 0.42], [72, 0.84]].forEach(([n, dt]) => note(F(n), t + dt, 1.1, 0.09, 'sine'));
    // the voice: band-passed noise with a syllable envelope (distant, blown-out mall PA)
    const syl = Math.max(6, text.split(/\s+/).length * 1.4), dur = syl * 0.17, len = Math.ceil(c.sampleRate * dur), buf = c.createBuffer(1, len, c.sampleRate), d = buf.getChannelData(0); for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    const s = c.createBufferSource(); s.buffer = buf; const bp = c.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 900; bp.Q.value = 2.2; const bp2 = c.createBiquadFilter(); bp2.type = 'peaking'; bp2.frequency.value = 2200; bp2.gain.value = 8; const e = c.createGain(); e.gain.value = 0;
    const t0 = t + 1.5; for (let k = 0; k < syl; k++) { const a = t0 + k * 0.17; e.gain.setTargetAtTime(0.16 + Math.random() * 0.1, a, 0.02); e.gain.setTargetAtTime(0.02, a + 0.1, 0.03); bp.frequency.setValueAtTime(600 + Math.random() * 900, a); } e.gain.setTargetAtTime(0, t0 + dur, 0.05);
    s.connect(bp); bp.connect(bp2); bp2.connect(e); e.connect(AU.out); s.start(t0); s.stop(t0 + dur + 0.2); }

  function enter(m) { audio(); AU.ctx?.resume?.().catch(() => {}); AU.pa = 6 + Math.random() * 6; hookCensus(); window.__CENSUS?.force?.(); MS?.pop?.(`${m.spec.name.toUpperCase()} — ${m.agents.filter(a => !a.dead).length} of the dead inside`, '#ff9a70'); }
  function leave(m) { cap.style.opacity = '0'; window.__CENSUS?.force?.(); }
  let tt = 0;
  const update = (dt) => { const m = api.inside(); tt += dt;
    if (AU.ctx && AU.out) { AU.out.gain.setTargetAtTime(m ? 0.55 : 0, AU.ctx.currentTime, 0.4); if (m) muzak(); }
    if (!m) return; tickHorde(m, dt); guardSafe(m);
    if ((AU.pa -= dt) <= 0) { const L = m.spec.pa; AU.pa = 40 + Math.random() * 40; paSay(L[Math.floor(Math.random() * L.length)]); }
    const n = window.__DAY?.n ?? 0, day = 1 - Math.min(1, n * 1.4); for (const s of m.shafts) for (const p of s.children) p.material.opacity = 0.16 * day; skyM().color.setRGB(0.25 + 0.68 * day, 0.3 + 0.66 * day, 0.45 + 0.55 * day);
    if (m.water) { m.water.position.y = m.K.z(0.4) + Math.sin(tt * 2) * 0.01; m.water.material.color.setHSL(0.55, 0.35, 0.42 + Math.sin(tt * 3) * 0.03); } if (m.jet) m.jet.scale.y = 1 + Math.sin(tt * 9) * 0.06; if (m.windmill) m.windmill.rotation.z += dt * 0.9; for (const f of m.anim) f(tt, dt); for (const f of m.fish || []) { const u = 84 + ((f.u - 84 + tt * f.s) % 30), [x, y] = m.K.world(u, 88 + Math.sin(tt * 0.8 + f.ph) * 0.5); f.f.position.x = x; f.f.position.z = -y; f.f.rotation.y = Math.cos(tt * 0.8 + f.ph) * 0.4; } };

  // ---------- quests (shared Missions system, '!' markers) ----------
  const ALIVE = () => (MS?.zombies || []).filter(z => !z.userData.dead);
  const near = (x, y, r) => Math.hypot(P.p.x - x, P.p.y - y) < r;
  const cash = (n, why) => { MS.S.cash = (MS.S.cash || 0) + n; MS.pop(`${n} caps — ${why}`, '#7ad86a'); };
  const reach = (title, x, y, r = 3, lines, on) => ({ title, lines, setup() { MS.checkpoint(x, y, r); }, update() { if (near(x, y, r)) { on?.(); return true; } } });
  const zfAt = (x, y, lv) => { const m = malls.find(q => { const O = q.def.O; return x >= O.x - 2 && x <= O.x + q.U + 2 && y >= O.y - 2 && y <= O.y + q.V + 2; }); if (!m) return null; const O = m.def.O; return (xx, yy) => O.h + (m.levels ? m.levelZ(xx - O.x, yy - O.y, lv || 0) : m.pitZ(xx - O.x, yy - O.y)); };
  // m33: quest zombies get the per-zombie floor function too (spots may carry a level z: [x, y, lv]) - no cross-floor aggro/bites
  const clear = (title, spots, lines) => ({ title, lines, setup(M, A) { A.armed = true; for (const [x, y, lv] of spots) { const z = MS.spawnZombie(x, y, { aggro: 30, speed: 0.95 }), f = zfAt(x, y, lv); if (z && f) { z.userData.zFn = f; z.position.y = f(x, y); } } }, hud() { return `${title} (${spots.length - ALIVE().length}/${spots.length})`; }, update() { return ALIVE().length === 0; } });
  const withGive = (item, o) => { const s0 = o.setup; o.setup = (M, A) => { MS.give(item); s0?.(M, A); }; return o; };
  const quest = (m, d) => { if (!MS?.addDef) return; d.mapAt ??= m.spec.door ? [m.spec.door.x, m.spec.door.y] : null; const base = { type: 'stranger', faction: null, rep: {}, once: true, anyShot: true, par: 600, timeLimit: 1500, failScore: -99999 }; const q = { ...base, ...d }; MS.addDef(q); m.quests.push(q); };
  const voice = (k, name, pitch, wave = 'triangle', formant = 1000) => { VOICES[k] ||= { name, pitch, speed: 26, wave, vary: 0.14, formant, gain: 0.12 }; };

  // =====================================================================================================================
  // THE CENTRE (3510 8th St E) — one level, 2009: Centre West (ex-Circle Park, 1970) + Centre East (ex-Wildwood, 1977), linked
  // since 1995. Zellers (real: in the old Walmart space 2006-2012), Safeway (parody), Shoppers Drug Mart (parody), the 2007 food
  // court, Rainbow Cinemas (real, closed 2020) + Cineplex (parody) at the east end. Doors: Centre West north face (8th St lot) and
  // Centre East north face.
  // =====================================================================================================================
  const centre = mall({ id: 'mall_centre', name: 'The Centre', sub: '8TH ST E · MALL', size: [300, 92], seed: 29,
    door: { x: 4090.9, y: -213.4 }, out: { x: 4090.9, y: -210.2, yaw: Math.PI / 2 },
    alsoIn: [{ x: 4339.0, y: -280.4, label: 'The Centre — East', sub: 'MALL', spawn: [240, 84, -Math.PI / 2, 0] }],
    safe: [[150.3, 4.3, 165.7, 21.7], [5, 66, 20, 79.7]],
    horde: 300, noSpawn: [[88, 80, 16], [240, 80, 16]],
    walk: [[44, 36, 150, 52, 1.2], [150, 22, 190, 72, 1.0], [190, 39, 210, 49, 0.8], [210, 36, 270, 52, 1.2], [4, 12, 44, 66, 0.6], [270, 14, 298, 76, 0.5], [104, 54, 140, 86, 0.5]],
    pa: ["Attention Centre shoppers: the mall will be closing in fifteen minutes. Please make your final purchases.", "Would the owner of a blue Pontiac Sunfire, licence plate starting with five-two-four, please return to your vehicle. Your lights are on. ...Your doors are open.",
      "Security to the food court. ...Security to the food court, please.", "Club Z members earn double points at Zellers all weekend long!", "Rainbow Cinemas: tonight's seven-fifteen showing has been... has been cancelled.",
      "A reminder that skateboarding is not permitted in the mall. ...Ah, the hell with it.", "Please remain calm and proceed to the nearest exit. Do not approach the... do not approach anyone.", "Lost child at the customer service desk. If you are the parent of a little boy named Tyler... please hurry."],
    build(m, K, h) {
      const Hc = 6.2;
      // concourses + food court + link (skylit)
      h.hall(44, 36, 150, 52, Hc, { sky: true, skyW: 5, floor: terrazzo('#c9c5bb') }); h.hall(210, 36, 270, 52, Hc, { sky: true, skyW: 5, floor: terrazzo('#c6c2ba') });
      h.hall(190, 39, 210, 49, 4.6, { floor: terrazzo('#c4bcae') });
      // food court: floor around the pit, big skylight, pit steps
      const fm = terrazzo('#d8ccb4'); K.floor(150, 22, 190, 30, 0, fm, 4); K.floor(150, 58, 190, 72, 0, fm, 4); K.floor(150, 30, 158, 58, 0, fm, 4); K.floor(182, 30, 190, 58, 0, fm, 4); h.hall(150, 22, 190, 72, 8.4, { sky: true, skyW: 10, skyH: 2.4, noFloor: true, shaftStep: 7 }); h.pit(158, 30, 182, 58, 3);
      // walls: food court shell, link, concourse ends
      h.W(150, 52, 150, 72, 8.4); h.W(150, 36, 150, 52, 8.4 - Hc, null, { z0: Hc, c: false }); h.W(150, 72, 190, 72, 8.4); h.W(150, 22, 156, 22, 8.4); h.W(159.6, 22, 190, 22, 8.4); h.W(190, 22, 190, 39, 8.4); h.W(190, 49, 190, 72, 8.4); h.W(150, 36, 150, 22, 8.4);
      h.W(190, 39, 210, 39, 4.6); h.W(190, 49, 210, 49, 4.6); h.W(210, 36, 210, 39, Hc); h.W(210, 49, 210, 52, Hc); h.W(190, 39, 190, 49, 8.4, null, { z0: 4.6, c: false });
      // west concourse end = Zellers frontage; east end = the cinema
      // ZELLERS (real name: closed 2012) — west anchor
      h.W(4, 12, 4, 80, 6.0); h.W(4, 12, 44, 12, 6.0); h.W(4, 80, 44, 80, 6.0); h.W(44, 12, 44, 37.6, Hc); h.W(44, 50.4, 44, 80, Hc); h.W(44, 37.6, 44, 50.4, Hc - 4.4, null, { z0: 4.4, c: false });
      K.plane(44.18, 44, 5.1, 8, 1.5, signMat('Zellers', 'The lowest price is the law', '#c81e2a', '#ffffff'), Math.PI / 2);
      K.floor(4, 12, 44, 80, 0, vinyl('#dcd8cc'), 2); h.hall(4, 12, 44, 80, 4.4, { noFloor: true });
      for (let i = 0; i < 6; i++) for (let k = 0; k < 2; k++) { const u = 9 + i * 5.6, v = 20 + k * 22, L = 16; if (i === 5 && k === 0) { for (let j = 0; j < 5; j++) h.rack(u + (j % 2 ? 1.1 : -1.1), v + 1.6 + j * 3.2, j); continue; } h.gondola(u, v + L / 2, L, ['home', 'toys', 'drug', 'hard', 'sport', 'home'][i], i + k); }
      for (const [u, v] of [[38, 18], [38, 30], [38, 58], [38, 70]]) { K.box(u, v, 0, 1.4, 2.6, 1.0, tint(0x6a5a4a), { c: 'solid', top: true }); window.__LOOTQ?.push({ kind: 'till', x: K.world(u, v)[0], y: K.world(u, v)[1], z: K.z(0), name: 'Zellers till' }); }
      for (const [u, v, k] of [[8, 16, 'm_sport'], [8, 30, 'm_hard'], [8, 46, 'm_kitchen'], [8, 60, 'm_cloth'], [24, 62, 'm_drug']]) window.__LOOTQ?.push({ kind: k, x: K.world(u, v)[0], y: K.world(u, v)[1], z: K.z(0), name: 'Zellers — ' + KINDS[k].name.toLowerCase() });
      // Zellers stockroom (safe pocket for Brenda): walls with a narrow door
      h.W(4, 66, 20, 66, 4.4, wallM('#b8b0a0')); h.W(20, 66, 20, 72, 4.4, wallM('#b8b0a0')); h.W(20, 74.4, 20, 80, 4.4, wallM('#b8b0a0')); K.plane(20.12, 75.6, 2.6, 1.4, 0.3, signMat('STAFF ONLY', '', '#2a2a2a', '#ffffff'), Math.PI / 2);
      for (let i = 0; i < 3; i++) K.box(7 + i * 4, 77, 0, 3, 1.2, 2.2, tint(0x8a6a3a), { c: 'solid' });
      // RAINBOW CINEMAS (real, closed 2020) + Cineplex (parody) — east anchor lobby
      h.W(298, 14, 298, 76, 7); h.W(270, 14, 298, 14, 7); h.W(270, 76, 298, 76, 7); h.W(270, 14, 270, 37.6, Hc); h.W(270, 50.4, 270, 76, Hc); h.W(270, 37.6, 270, 50.4, Hc - 4.6, null, { z0: 4.6, c: false });
      K.floor(270, 14, 298, 76, 0, carpet('#4a1a3a'), 2); h.hall(270, 14, 298, 76, 5.4, { noFloor: true, ceilM: tint(0x2a1a2a) });
      K.plane(269.82, 41, 5.2, 7, 1.3, signMat('RAINBOW CINEMAS', 'Cheap Night Tuesday', '#3a1a6a', '#ffd84a'), -Math.PI / 2); K.plane(269.82, 47.5, 5.2, 5.5, 1.0, signMat('CINEPLOX ODIUM', 'now showing', '#1a2a4a', '#e8e8e8'), -Math.PI / 2);
      h.ledgeBox(290, 44, 2.0, 14, 1.1, tint(0x8a2a2a), { ends: true }); K.box(292.5, 44, 1.6, 0.4, 12, 1.4, tint(0x3a1a1a)); for (let i = 0; i < 4; i++) K.box(291.6, 39 + i * 3.3, 1.1, 0.6, 0.6, 0.8, basic([0xf8e8a0, 0xd83a2a, 0x2a6ad8, 0xf8f8f0][i]));
      window.__LOOTQ?.push({ kind: 'cooler', x: K.world(288, 38)[0], y: K.world(288, 38)[1], z: K.z(0), name: 'Concession drink cooler' }); window.__LOOTQ?.push({ kind: 'till', x: K.world(289, 50)[0], y: K.world(289, 50)[1], z: K.z(0), name: 'Box office till' });
      for (let i = 0; i < 6; i++) { const v = 18 + i * 10; K.plane(297.85, v, 2.4, 1.4, 2.0, M('post' + i, () => new THREE.MeshBasicMaterial({ map: canvasTex(64, 96, (g, w, hh) => { g.fillStyle = ['#2a1a4a', '#4a1a1a', '#1a3a2a', '#3a3a1a', '#1a2a4a', '#4a2a1a'][i]; g.fillRect(0, 0, w, hh); g.fillStyle = '#f0e0b0'; g.font = 'bold 10px Questrial'; g.textAlign = 'center'; g.fillText(['STAR TREK', 'UP', 'DISTRICT 9', 'AVATAR', '2012', 'ZOMBIELAND'][i], w / 2, hh - 12); g.fillStyle = 'rgba(255,255,255,0.15)'; g.fillRect(8, 10, w - 16, hh - 36); }, false) })), -Math.PI / 2); }
      for (const v of [20, 68]) { K.box(282, v, 0, 6, 0.3, 3.2, tint(0x2a1a2a), { c: 'wall' }); K.plane(282, v + (v < 40 ? 0.16 : -0.16), 3.6, 3, 0.5, signMat(v < 40 ? 'THEATRES 1–4' : 'THEATRES 5–8', '', '#1a1a1a', '#ffd84a', 'th' + v), v < 40 ? 0 : Math.PI); }
      // storefront rows (2009; see NOTES.md for which names are verified)
      h.row([{ u0: 44, u1: 56, theme: 'cloth', name: 'Prairie Threads', sub: 'ladies & mens', bg: '#6a2a3a' }, { u0: 56, u1: 68, theme: 'toys', name: 'Toy Chest', sub: 'toys · games · hobby', bg: '#e09a1a' },
        { u0: 68, u1: 84, theme: 'sport', name: 'Puck Stop Sports', sub: 'hockey · skate · ball', bg: '#1a3a7a' }, { u0: 84, u1: 92, kind: 'vest', d: 38 },
        { u0: 92, u1: 104, theme: 'music', name: 'Spin Cycle Music', sub: 'CDs · DVDs · guitars', bg: '#4a1a6a' }, { u0: 104, u1: 140, d: 34, theme: 'grocery', name: 'SAFEWEIGH', sub: 'ingredients for life', bg: '#c81e1e', open: 12 },
        { u0: 140, u1: 150, theme: 'games', name: 'EB GAMEZ', sub: 'buy · sell · trade', bg: '#1a1a1a', fg: '#e8302a' }], 52, 1, Hc);
      h.row([{ u0: 44, u1: 60, theme: 'drug', name: 'SHOPPERS DRUG SMART', sub: 'pharmacy · post office', bg: '#c81e2a', open: 8 }, { u0: 60, u1: 72, theme: 'kitchen', name: 'Kitchen Korner', sub: 'cookware · gadgets', bg: '#2a6a5a' },
        { u0: 72, u1: 86, theme: 'hardware', name: '8th Street Hardware', sub: 'tools · paint · keys cut', bg: '#b8401a' }, { u0: 86, u1: 100, theme: 'dollar', name: 'Dollar Daze', sub: 'everything a dollar-ish', bg: '#1a8a3a' },
        { u0: 100, u1: 114, theme: 'cloth', name: 'Northern Denim', sub: 'jeans · jackets', bg: '#2a3a5a' }, { u0: 114, u1: 128, theme: 'toys', name: 'Cards & Party', sub: 'balloons · costumes', bg: '#c83a8a' }, { u0: 128, u1: 150, theme: 'sport', name: 'Sask Outfitters', sub: 'camping · fishing · hunting', bg: '#3a5a2a' }], 36, -1, Hc);
      h.row([{ u0: 210, u1: 224, theme: 'music', name: 'Long & McQuaid-ish', sub: 'band instruments', bg: '#1a1a3a' }, { u0: 224, u1: 236, theme: 'cloth', name: 'Suits & Ties', sub: 'formal rentals', bg: '#2a2a2a' },
        { u0: 236, u1: 244, kind: 'vest', d: 38 }, { u0: 244, u1: 258, theme: 'kitchen', name: 'The Gadget Shop', sub: 'kitchen · bath', bg: '#3a6a8a' }, { u0: 258, u1: 270, theme: 'games', name: 'Video Plus', sub: 'rentals · previously viewed', bg: '#1a3a1a', fg: '#e8d84a' }], 52, 1, Hc);
      h.row([{ u0: 210, u1: 226, theme: 'hardware', name: 'Key & Lock', sub: 'keys · shoe repair', bg: '#6a5a2a' }, { u0: 226, u1: 242, theme: 'dollar', name: 'Bargain Bin', sub: 'clearance', bg: '#c8a01a', fg: '#1a1a1a' },
        { u0: 242, u1: 256, theme: 'sport', name: 'Blades Pro Shop', sub: 'jerseys · sticks', bg: '#1a2a5a' }, { u0: 256, u1: 270, theme: 'toys', name: 'Hobby Haven', sub: 'models · RC · trains', bg: '#5a3a1a' }], 36, -1, Hc);
      // food court counters (north wall) + seating in the pit
      const FC = [['TOM HORTONS', 'always fresh', '#8a1a1a'], ['MUNCHU WOK', 'chinese food', '#c8401a'], ['TACO TIMID', 'mexi-fries', '#3a7a2a'], ['ORANGE JULIOUS', 'since 1926', '#e87a1a'], ['EDDO JAPAN', 'teriyaki', '#2a2a2a']];
      FC.forEach(([n, s, bg], i) => { const u0 = 150 + i * 8, oc = u0 + 4; h.W(u0, 72, u0, 64, 3.4); h.ledgeBox(oc, 64.6, 7.0, 1.0, 1.05, tint(0xc8c0b0), { ends: false }); K.box(oc, 64.6, 1.05, 7.0, 1.0, 0.05, tint(0xe8e4da));
        K.box(oc, 69, 0, 7.4, 1.0, 1.0, tint(0x9a9a9a), { c: 'solid' }); K.box(oc, 71.6, 1.4, 7.6, 0.2, 1.5, basic(0x2a2a2a)); K.plane(oc, 63.9, 3.9, 7.4, 1.38, signMat(n, s, bg, '#ffffff'), 0); K.box(oc, 64, 3.4, 8, 1.2, 0.14, tint(0x8a8478));
        window.__LOOTQ?.push({ kind: 'fridge', x: K.world(oc + 2.5, 69.8)[0], y: K.world(oc + 2.5, 69.8)[1], z: K.z(0), name: n + ' fridge' }); });
      h.W(190, 72, 190, 64, 3.4);
      // food court dressing: hanging FOOD COURT sign, colour bands, wall graphics, tree planters at the corners
      for (const [u, v, ry] of [[170, 30.6, Math.PI], [170, 57.4, 0]]) { K.box(u, v, 4.6, 10, 0.3, 1.6, tint(0x1a3a5a)); K.plane(u, v + (ry ? 0.16 : -0.16), 5.4, 9.6, 1.4, signMat('FOOD COURT', 'the centre · est. 2007', '#1a3a5a', '#ffd84a', 'fc'), ry); for (const du of [-4.5, 4.5]) K.box(u + du, v, 6.2, 0.04, 0.04, 2.2, tint(0x2a2a2a)); }
      for (const [u0, u1, v] of [[150, 190, 72], [159.6, 190, 22]]) { K.box((u0 + u1) / 2, v + (v > 40 ? -0.12 : 0.12), 3.6, u1 - u0, 0.04, 0.5, basic(0xe86a1a)); K.box((u0 + u1) / 2, v + (v > 40 ? -0.12 : 0.12), 4.15, u1 - u0, 0.04, 0.25, basic(0x2a8a7a)); }
      for (const v of [26, 68]) for (const su of [-1, 1]) { const u = su < 0 ? 150.15 : 189.85; K.plane(u, v, 5.6, 7, 2.2, M('fcart' + v + su, () => new THREE.MeshBasicMaterial({ map: canvasTex(256, 80, (g, w, hh) => { g.fillStyle = ['#e8a01a', '#2a8a7a', '#c83a3a', '#3a5aa8'][(v > 40 ? 2 : 0) + (su > 0 ? 1 : 0)]; g.fillRect(0, 0, w, hh); g.fillStyle = 'rgba(255,255,255,0.85)'; g.font = 'bold 30px Questrial'; g.textAlign = 'center'; g.fillText(['FRESH', 'TASTY', 'HOT', 'FAST'][(v > 40 ? 2 : 0) + (su > 0 ? 1 : 0)], w / 2, 52); }, false) })), su < 0 ? Math.PI / 2 : -Math.PI / 2); }
      for (const [u, v] of [[153, 25], [187, 25], [153, 61], [187, 61]]) { h.ledgeBox(u, v, 2.2, 2.2, 0.6, tint(0x8a7a62)); K.cyl(u, v, 0.6, 0.08, 2.6, tint(0x5a3a1a)); for (let k = 0; k < 6; k++) { const b = new THREE.Mesh(new THREE.SphereGeometry(0.7, 7, 5), tint(k % 2 ? 0x2a5a2a : 0x3a6a2a)); b.scale.y = 0.7; K.add(b, u + Math.cos(k) * 0.5, v + Math.sin(k) * 0.5, 2.9 + (k % 3) * 0.35); } }
      for (let i = 0; i < 4; i++) for (let k = 0; k < 4; k++) { const u = 162 + i * 5.3, v = 35 + k * 5.6, z = -0.6; K.cyl(u, v, z, 0.06, 0.72, tint(0x4a4a4c)); K.cyl(u, v, z + 0.72, 0.6, 0.04, tint(0xe8e2d4)); col.addCircle(...K.world(u, v), 0.6, { zTop: K.z(z + 0.76), kind: 'prop' }); m.chairs ??= []; m.chairs.push([u + 0.95, v, Math.PI], [u - 0.95, v, 0]); }
      for (const [a, b] of [[[158, 30], [166, 30]], [[174, 30], [182, 30]], [[158, 58], [166, 58]], [[174, 58], [182, 58]]]) h.railing(a[0], a[1] + (a[1] < 40 ? -0.1 : 0.1), b[0], b[1] + (b[1] < 40 ? -0.1 : 0.1));
      // SECURITY OFFICE (safe room): CCTV wall, desk, lockers, first aid, cots
      K.floor(150, 4, 166, 22, 0, vinyl('#b8bcc0'), 2); h.hall(150, 4, 166, 22, 3.0, { noFloor: true }); h.W(150, 4, 166, 4, 3.0, wallM('#a8aca8')); h.W(150, 4, 150, 22, 3.0, wallM('#a8aca8')); h.W(166, 4, 166, 22, 3.0, wallM('#a8aca8'));
      K.plane(157.8, 22.16, 2.75, 2.0, 0.38, signMat('MALL SECURITY', 'authorized personnel', '#1a2a4a', '#e8e8e8'), Math.PI);
      for (let i = 0; i < 3; i++) for (let k = 0; k < 2; k++) K.box(156 + i * 1.1, 4.25, 1.2 + k * 0.8, 1.0, 0.2, 0.72, M('cctv' + i + k, () => new THREE.MeshBasicMaterial({ map: canvasTex(64, 48, (g, w, hh) => { g.fillStyle = '#0a140a'; g.fillRect(0, 0, w, hh); noise(g, w, hh, 500, 0.25); g.fillStyle = 'rgba(160,220,160,0.5)'; g.font = '8px monospace'; g.fillText('CAM ' + (i * 2 + k + 1), 3, 9); for (let j = 0; j < 3; j++) { g.fillStyle = 'rgba(30,40,30,0.9)'; g.fillRect(10 + Math.random() * 40, 20 + Math.random() * 14, 4, 10); } }, false) })));
      K.box(157, 6.2, 0, 4.5, 1.2, 0.85, tint(0x5a5a5e), { c: 'solid', top: true }); window.__LOOTQ?.push({ kind: 'desk', x: K.world(157, 6.2)[0], y: K.world(157, 6.2)[1], z: K.z(0), name: 'Security desk' });
      for (let i = 0; i < 4; i++) K.box(150.5, 9 + i * 0.95, 0, 0.6, 0.9, 1.9, tint(0x6a7a8a), { c: 'solid' }); window.__LOOTQ?.push({ kind: 'locker', x: K.world(151, 10.4)[0], y: K.world(151, 10.4)[1], z: K.z(0), name: 'Security lockers' }); window.__LOOTQ?.push({ kind: 'cabinet', x: K.world(165.4, 8)[0], y: K.world(165.4, 8)[1], z: K.z(0), name: 'First aid cabinet' });
      K.box(165.6, 8, 1.1, 0.2, 0.7, 0.6, tint(0xe8e8e8)); K.box(165.5, 8, 1.3, 0.05, 0.2, 0.2, basic(0xc81e1e));
      for (let i = 0; i < 2; i++) { K.box(162 + i * 2.2, 16, 0, 0.9, 2.0, 0.42, tint(0x4a5a3a), { c: 'solid', top: true }); K.box(162 + i * 2.2, 16.7, 0.42, 0.7, 0.4, 0.1, tint(0xe8e4da)); }
      // concourse furniture: fountain, planters (bench seats), kiosks, liftable benches/trash cans
      h.fountain(66, 44, 3.2); h.planter(116, 44, 7, 1.6); h.planter(134, 44, 6, 1.6); h.planter(222, 44, 6, 1.6); h.planter(256, 44, 7, 1.6);
      h.kiosk(98, 44, 'SUNGLASS HUTCH', 'shades · watches', 0x1a1a1a); h.kiosk(48, 44, 'PRETZEL FAKER', 'hot · twisted', 0xc8801a, false); h.kiosk(238, 44, 'TELLUS MOBILITY', 'cell phones · pagers', 0x4a2a8a);
      m.junk = [['Trash Can', 80, 37.2], ['Trash Can', 128, 50.8], ['Trash Can', 230, 37.2], ['Park Bench', 106, 37.4, 0], ['Park Bench', 88, 50.6, Math.PI], ['Park Bench', 248, 50.6, Math.PI], ['Potted Plant', 59, 37.3], ['Potted Plant', 74, 50.7], ['Potted Plant', 146, 37.3], ['Potted Plant', 214, 50.7], ['Potted Plant', 266, 37.3],
        ['Folding Chair', 186, 26], ['Shopping Cart', 108, 50.5], ['Shopping Cart', 152, 50], ['Traffic Cone', 200, 44], ['Traffic Cone', 201.5, 45], ['Newspaper Box', 90, 74], ['Potted Plant', 186, 68], ['Potted Plant', 154, 26]];
      // exits: the two north vestibules (parking lot doors)
      return { spawn: [88, 84, -Math.PI / 2, 0], exits: [{ u: 88, v: 88.8, label: 'Parking lot', sub: 'TO 8TH ST E', noLeaf: true }, { u: 240, v: 88.8, label: 'Parking lot (east)', sub: 'TO 8TH ST E', noLeaf: true, to: { x: 4339.0, y: -277.4, yaw: Math.PI / 2 } }] };
    },
    after(m, K, h) {
      // grind lines (absolute z) + stocked junk + loose furniture (now that props can parent into the pocket)
      for (const pts of m.grinds) window.__addGrind?.('rail_abs', pts.map(([u, v, z]) => [...K.world(u, v), K.z(z)]));
      placeAll(m, K);
      // survivors: Wendell (security, quest), Ray + Kendra (safe room), Brenda (Zellers stockroom, quest)
      voice('wendell', 'Wendell (mall security)', 118, 'sawtooth', 720); voice('brenda', 'Brenda (Zellers)', 220, 'triangle', 1100);
      const W0 = K.world(159, 9.5), B0 = K.world(12, 72), FCc = K.world(170, 44), SH = K.world(52, 28);
      h.npc({ coat: 0x5a6a7a, pants: 0x2a2e3a, hatc: 0x1a2a4a, hairc: 0x8a8278, backpack: false }, 162, 12, Math.PI, { line: ["Kendra was on the box office. She ran the whole way here in heels. Respect.", "Don't go out the food court side. Trust me."] });
      h.npc({ coat: 0x8a2a5a, hairc: 0x2a1a12, backpack: false }, 164.2, 14, Math.PI * 0.8, { line: ["Rainbow had a sold-out seven-fifteen. They're still in there. Theatre four.", "I tore their tickets. I keep thinking about that."] });
      quest(m, { id: 'mq_centre_sweep', giver: 'Wendell', title: 'Wendell — Food Court Sweep', start: W0, startZ: K.z(0), npcAt: [W0[0], W0[1], Math.PI / 2], look: { coat: 0x2a3a5a, pants: 0x1a1a22, hatc: 0x1a1a22, hairc: 0x6a6258 },
        briefing: [['wendell', "Easy. Easy! You're alive. Wendell Kozicki, Centre security, twenty-two years. They gave me a flashlight and a radio. Radio's dead."], ['wendell', "The food court's right outside this door. I've got people in here who need to eat, and the dead are sitting in the Munchu Wok line like it's lunch rush."],
          ['wendell', "Clear the court. Use whatever. The stores are full of it — pans, wrenches, those bloody mannequins."], ['player', "And you?"], ['wendell', "I'll watch the cameras. Cheer you on. Go."]],
        debrief: [['wendell', "Hah! On camera three you hit one with a ficus. I'm keeping that tape. Here — master keys money and my old wrench. Go see Brenda in the Zellers stockroom, she radioed before the batteries went."]],
        objectives: [clear('Clear the food court', Array.from({ length: 10 }, (_, i) => [FCc[0] + Math.cos(i * 0.63) * (6 + (i % 3) * 3), FCc[1] + Math.sin(i * 0.63) * (5 + (i % 2) * 4)]), [['wendell', "(through the window) Behind the Orange Julious! Behind it!"]]), reach('Back to Wendell in the security office', W0[0], W0[1] + 1.5, 2.5)],
        onComplete() { cash(250, "Wendell's master-key money"); MS.give('Pipe Wrench'); } });
      quest(m, { id: 'mq_centre_brenda', giver: 'Brenda', title: 'Brenda — Club Z Points', start: B0, startZ: K.z(0), npcAt: [B0[0], B0[1], 0], look: { coat: 0xc81e2a, pants: 0x2a2a2a, hairc: 0xc8a06a },
        briefing: [['brenda', "Oh thank God, a customer. Sorry. Habit. Brenda, Zellers, fourteen years, Club Z desk."], ['brenda', "My insulin's in my purse and my purse is in my car and my car is... no. But Shoppers across the hall has a pharmacy counter. Back of the store."],
          ['brenda', "Bring me whatever's behind the counter. I'll put it on my employee discount."], ['player', "It's a zombie apocalypse, Brenda."], ['brenda', "Fifteen percent is fifteen percent."]],
        debrief: [['brenda', "That's the one. You're an angel. Take this — Club Z points don't mean much now, but caps do. And the first aid kit, I have six."]],
        objectives: [reach('Get to the pharmacy counter at the back of Shoppers Drug Smart', SH[0], SH[1], 2.6, [['brenda', "(shouting) Past the cosmetics! Back wall!"]], () => MS.pop('Insulin pens — got them', '#7ad86a')), reach('Bring it back to Brenda in the Zellers stockroom', B0[0] + 1.5, B0[1], 2.5)],
        onComplete() { cash(180, "Brenda's 'employee discount'"); MS.give('First Aid Kit'); } });
    } });

  // =====================================================================================================================
  // MARKET MALL (2325 Preston Ave S) — Saskatoon's first enclosed mall (Nov 1966), one level. 2009: Safeway (parody) at the west end
  // (doubled 1982), Zellers (real: ex-Kmart bay 1998, closed spring 2012) at the east end, Shoppers Drug Mart (parody), Fabricland
  // (parody), the liquor store, Service Canada, Hanger's (real, closed 2011), the bingo hall (Dollarama only arrived 2014), the food
  // court in the old Canadian Tire end, and the 1992 18-hole INDOOR MINI-GOLF course with lush plants and a stream with live fish.
  // Doors: north (Adelaide side lot), Safeway's Preston Ave doors (west), south (Louise side lot).
  // =====================================================================================================================
  const market = mall({ id: 'mall_market', name: 'Market Mall', sub: 'PRESTON AVE · MALL', size: [200, 112], seed: 30,
    door: { x: 2706.7, y: -1471.1 }, out: { x: 2706.7, y: -1468.0, yaw: Math.PI / 2 },
    alsoIn: [{ x: 2595.5, y: -1579.6, label: 'Market Mall — Safeweigh doors', sub: 'MALL', spawn: [5, 60, 0, 0] }, { x: 2763.6, y: -1679.1, label: 'Market Mall — South', sub: 'MALL', spawn: [138, 18, Math.PI / 2, 0] }],
    safe: [[126.3, 34.3, 133.7, 51.7]],
    horde: 250, noSpawn: [[122, 100, 14], [6, 60, 12], [138, 20, 14]],
    walk: [[30, 52, 170, 68, 1.3], [80, 68, 118, 104, 0.7], [126, 68, 170, 100, 1.0], [2, 20, 30, 100, 0.6], [170, 16, 198, 104, 0.6], [100, 34, 114, 52, 1.4]],
    pa: ["Good afternoon Market Mall shoppers. The mini-golf course is open until nine. ...The mini-golf course is open.", "Bingo players: tonight's early bird has been postponed. Please do not... please do not let them in.",
      "Would the parent of a red-haired boy, about six, please come to the Zellers service desk. He's... he's fine. He's just very quiet.", "Transit riders: route 8 to the University is not running. No routes are running.",
      "Reminder: the fish in the mini-golf stream are not food. Please do not eat the fish.", "Safeweigh: club card savings on Pepsi... on all twelve-packs this week only.", "Security to the south entrance. ...Anybody?"],
    build(m, K, h) {
      const Hc = 5.6;
      h.hall(30, 52, 170, 68, Hc, { sky: true, skyW: 4, floor: terrazzo('#c8c0b0') });
      // west: SAFEWEIGH (parody, the 1982 doubled store) — Preston Ave doors in its west wall
      h.anchor({ u0: 2, v0: 20, u1: 30, v1: 100, Hc, side: 'e', gap: [53.6, 66.4], name: 'SAFEWEIGH', sub: 'ingredients for life', bg: '#c81e1e', floor: '#e0dcd0', kinds: ['grocery', 'grocery', 'grocery', 'drug'], coolers: true, jones: true, cols: [0xc81e1e, 0xe8d8a8, 0x3a8a3a, 0xe8a83a, 0xf0f0e8],
        loot: [['m_grocery', 6, 30], ['m_grocery', 6, 46], ['m_grocery', 6, 76], ['m_grocery', 6, 90], ['fridge', 16, 97], ['cooler', 22, 97]], stock: [['Shopping Cart', 6], ['Jones Soda Bottle', 4]], skip: (u, v) => u < 9 && Math.abs(v - 60) < 7 });
      h.doorPair(2.12, 60, Math.PI / 2);
      // east: ZELLERS (real, closed 2012)
      h.anchor({ u0: 170, v0: 16, u1: 198, v1: 104, Hc, side: 'w', gap: [53.6, 66.4], name: 'Zellers', sub: 'The lowest price is the law', bg: '#c81e2a', kinds: ['home', 'toys', 'drug', 'hard', 'sport'], racks: (ci) => ci % 3 === 2,
        loot: [['m_sport', 194, 24], ['m_hard', 194, 40], ['m_kitchen', 194, 78], ['m_cloth', 194, 92], ['m_drug', 186, 101]], stock: [['Mannequin', 3], ['Frying Pan', 3], ['Toy Robot', 3], ['Snow Shovel', 2], ['Pipe Wrench', 2]] });
      // north row (west part) + the north entrance vestibule + food court
      h.row([{ u0: 30, u1: 44, theme: 'cloth', name: "Hanger's", sub: 'ladies fashion · closing out', bg: '#5a2a5a' }, { u0: 44, u1: 56, theme: 'toys', name: 'Toy Box', sub: 'toys · crafts', bg: '#e09a1a' },
        { u0: 56, u1: 68, theme: 'sport', name: 'Prairie Sports Exchange', sub: 'used skates · sticks', bg: '#1a3a7a' }, { u0: 68, u1: 80, theme: 'music', name: 'Record Rack', sub: 'CDs · vinyl · tapes', bg: '#3a1a5a' }], 68, 1, Hc);
      h.row([{ u0: 118, u1: 126, kind: 'vest', d: 40 }], 68, 1, Hc);
      // MINI-GOLF court (1992): 18 holes, lush planting, a stream with live fish, a windmill — every bumper is grindable
      K.floor(80, 68, 118, 104, 0, carpet('#2a6a3a'), 2); h.hall(80, 68, 118, 104, 8.0, { sky: true, skyW: 12, skyH: 2.2, noFloor: true, shaftStep: 6 });
      h.W(80, 68, 80, 104, 8.0); h.W(80, 104, 118, 104, 8.0); h.W(118, 68, 118, 104, 8.0); h.W(80, 68, 118, 68, 8.0 - Hc, null, { z0: Hc, c: false });
      K.plane(99, 67.84, 6.6, 9, 1.3, signMat('MARKET MALL MINI GOLF', '18 holes · indoor · since 1992', '#1a5a2a', '#ffe84a'), 0);
      const holes = [[86, 74, 7, 3], [95, 73, 6, 2.6], [106, 74, 8, 3], [114, 78, 2.6, 7], [85, 96, 6, 3], [96, 99, 8, 2.6], [108, 97, 6, 3], [86, 84, 2.6, 6], [113, 92, 2.6, 6]];
      holes.forEach(([u, v, su, sv], i) => { K.box(u, v, 0, su, sv, 0.08, tint(0x3aa04a), { c: false, top: true }); for (const [a, b, c, d] of [[-1, -1, 1, -1], [-1, 1, 1, 1], [-1, -1, -1, 1], [1, -1, 1, 1]]) { const p = [u + a * su / 2, v + b * sv / 2], q = [u + c * su / 2, v + d * sv / 2]; K.box((p[0] + q[0]) / 2, (p[1] + q[1]) / 2, 0, Math.abs(q[0] - p[0]) + 0.16, Math.abs(q[1] - p[1]) + 0.16, 0.22, tint(0xe8e0c8), { c: 'solid', top: true }); h.grind([[p[0], p[1], 0.22], [q[0], q[1], 0.22]]); }
        const cu = u + (su > sv ? su / 2 - 0.8 : 0), cv = v + (su > sv ? 0 : sv / 2 - 0.8); K.cyl(cu, cv, 0.08, 0.06, 0.01, basic(0x111111)); K.cyl(cu, cv, 0.08, 0.012, 0.9, tint(0xe8e8e8)); K.box(cu + 0.15, cv, 0.75, 0.3, 0.02, 0.18, basic([0xd83a2a, 0xe8d83a, 0x2a6ad8][i % 3])); });
      // the stream (live fish) with stone banks + two little humped bridges (ramps)
      const SW = 1.8; K.box(99, 88, 0.01, 34, SW, 0.02, M('stream', () => new THREE.MeshBasicMaterial({ color: 0x3a7a9a })), {}).userData.dyn = true;
      for (const s of [-1, 1]) { K.box(99, 88 + s * (SW / 2 + 0.25), 0, 34, 0.5, 0.32, tint(0x7a7268), { c: 'solid', top: true }); h.grind([[82, 88 + s * (SW / 2 + 0.25), 0.32], [116, 88 + s * (SW / 2 + 0.25), 0.32]]); }
      for (const u of [90, 108]) { for (let i = 0; i < 6; i++) { const t = (i + 0.5) / 6, z = Math.sin(t * Math.PI) * 0.55 + 0.32; K.box(u, 88 - 1.5 + t * 3, 0, 1.6, 0.52, z, tint(0x8a5a34), { c: false, top: true }); } K.box(u - 0.85, 88, 0.6, 0.06, 3, 0.5, tint(0x6a4a2a)); K.box(u + 0.85, 88, 0.6, 0.06, 3, 0.5, tint(0x6a4a2a)); }
      m.fish = []; for (let i = 0; i < 9; i++) { const f = K.box(84 + i * 3.6, 88 + (i % 3 - 1) * 0.4, 0.03, 0.22, 0.08, 0.05, basic(i % 3 ? 0xe86a1a : 0xf0e0c0)); f.userData.dyn = true; m.fish.push({ f, u: 84 + i * 3.6, s: 0.4 + (i % 4) * 0.15, ph: i }); }
      // the windmill (hole 6): blades turn
      K.box(102, 96, 0, 1.6, 1.6, 2.6, tint(0xc8402a), { c: 'solid' }); K.cyl(102, 96, 2.6, 1.1, 1.0, tint(0x4a3a2a), { r2: 0.05, seg: 4 }); { const bl = new THREE.Group(); for (let k = 0; k < 4; k++) { const b = new THREE.Mesh(new THREE.BoxGeometry(0.3, 2.2, 0.05), tint(0xe8e0c8)); b.position.y = 1.1; const a = new THREE.Group(); a.rotation.z = k * Math.PI / 2; a.add(b); bl.add(a); } bl.userData.dyn = true; K.add(bl, 102, 95.15, 2.4); m.windmill = bl; }
      for (const [u, v] of [[83, 70.5], [116, 70.5], [83, 102], [116, 102], [99, 80], [99, 95.5]]) h.planter(u, v, 3.2, 1.6);
      h.kiosk(92, 81, 'MINI GOLF', 'putters · balls · 18 holes', 0x1a5a2a); window.__LOOTQ?.push({ kind: 'm_golf', x: K.world(92, 81)[0], y: K.world(92, 81)[1], z: K.z(0), name: 'Mini-golf counter' });
      // FOOD COURT (old Canadian Tire end)
      K.floor(126, 68, 170, 100, 0, terrazzo('#d4c8b0'), 4); h.hall(126, 68, 170, 100, 7.0, { sky: true, skyW: 8, skyH: 2.0, noFloor: true, shaftStep: 7, clr: '#5e574c', capEnds: true, shaftW: 0.4, shaftM: 9, shaftTilt: 0.1, ceilM: fcCeil() }); const fcw = wallM('#8a7c68'); h.W(126, 68, 126, 100, 7.0, fcw); h.W(126, 100, 170, 100, 7.0, fcw); h.W(126, 68, 170, 68, 7.0 - Hc, fcw, { z0: Hc, c: false }); h.W(170, 68, 170, 100, 7.0 - Hc, fcw, { z0: Hc, c: false });   // m33: the Zellers wall stopped at Hc (sky showed above it)
      [['TOM HORTONS', 'always fresh', '#8a1a1a'], ['B&W', 'root beer · burgers', '#e8701a'], ['MUNCHU WOK', 'chinese food', '#c8401a'], ['SUBWHEY', 'eat fresh-ish', '#1a6a2a'], ['MR. SUBMARINE-ISH', 'subs', '#2a4a8a']].forEach(([n, s, bg], i) => { const u0 = 126 + i * 8.8, oc = u0 + 4.4; h.W(u0, 100, u0, 92, 3.4); h.ledgeBox(oc, 92.6, 7.6, 1.0, 1.05, tint(0xc8c0b0), { ends: false }); K.box(oc, 97, 0, 8, 1.0, 1.0, tint(0x9a9a9a), { c: 'solid' }); K.plane(oc, 91.9, 3.9, 8, 1.5, signMat(n, s, bg), 0); K.box(oc, 92, 3.4, 8.8, 1.2, 0.14, tint(0x8a8478)); window.__LOOTQ?.push({ kind: 'fridge', x: K.world(oc + 2.5, 97.8)[0], y: K.world(oc + 2.5, 97.8)[1], z: K.z(0), name: n + ' fridge' }); });
      for (let i = 0; i < 5; i++) for (let k = 0; k < 3; k++) { const u = 132 + i * 7.5, v = 74 + k * 5.5; K.cyl(u, v, 0, 0.06, 0.72, tint(0x4a4a4c)); K.cyl(u, v, 0.72, 0.6, 0.04, tint(0xe8e2d4)); col.addCircle(...K.world(u, v), 0.6, { zTop: K.z(0.76), kind: 'prop' }); m.chairs ??= []; m.chairs.push([u + 0.95, v, Math.PI], [u - 0.95, v, 0]); }
      for (const [u0, u1] of [[128, 146], [150, 168]]) h.railing(u0, 70.2, u1, 70.2);
      // south row + the mall office (safe room) + south vestibule
      h.row([{ u0: 30, u1: 48, theme: 'drug', name: 'SHOPPERS DRUG SMART', sub: 'pharmacy · post office', bg: '#c81e2a', open: 8 }, { u0: 48, u1: 62, theme: 'cloth', name: 'FABRICBLAND', sub: 'fabric · notions · patterns', bg: '#2a5a8a' },
        { u0: 62, u1: 74, theme: 'grocery', name: 'LIQUOR STORE', sub: 'beer · wine · spirits', bg: '#3a2a1a' }, { u0: 74, u1: 88, theme: 'none', name: 'SERVICE CANADA', sub: 'passports · EI · SIN', bg: '#c81e1e' },
        { u0: 88, u1: 100, theme: 'hardware', name: 'Market Hardware', sub: 'keys · tools · paint', bg: '#b8401a' }, { u0: 100, u1: 114, theme: 'none', noBack: true, name: 'MARKET MALL BINGO', sub: 'early bird 6 PM', bg: '#e8c81a', fg: '#1a1a1a' },
        { u0: 114, u1: 126, theme: 'kitchen', name: 'Cook & Carry', sub: 'kitchenware', bg: '#2a6a5a' }], 52, -1, Hc);
      // mall office / security (safe room)
      K.floor(126, 34, 134, 52, 0.005, vinyl('#b8bcc0'), 2); h.hall(126, 34, 134, 52, 3.2, { noFloor: true }); h.W(126, 34, 134, 34, 3.2, wallM('#a8aca8')); h.W(134, 34, 134, 52, Hc, wallM('#a8aca8')); h.W(126, 52, 128.4, 52, 3.2); h.W(131.6, 52, 134, 52, 3.2); h.W(126, 52, 134, 52, Hc - 3.2, null, { z0: 3.2, c: false });
      K.plane(130, 52.16, 2.8, 2.6, 0.4, signMat('MALL OFFICE', 'security · lost & found', '#1a2a4a'), Math.PI);
      K.box(130, 36, 0, 3.6, 1.1, 0.85, tint(0x5a5a5e), { c: 'solid', top: true }); for (let i = 0; i < 3; i++) K.box(128.6 + i * 1.4, 34.25, 1.3, 1.2, 0.2, 0.8, M('cctvm' + i, () => new THREE.MeshBasicMaterial({ map: canvasTex(64, 48, (g, w, hh) => { g.fillStyle = '#0a140a'; g.fillRect(0, 0, w, hh); noise(g, w, hh, 500, 0.25); g.fillStyle = 'rgba(160,220,160,0.5)'; g.font = '8px monospace'; g.fillText('CAM ' + (i + 1), 3, 9); }, false) })));
      window.__LOOTQ?.push({ kind: 'desk', x: K.world(130, 36)[0], y: K.world(130, 36)[1], z: K.z(0), name: 'Mall office desk' }); window.__LOOTQ?.push({ kind: 'locker', x: K.world(126.6, 42)[0], y: K.world(126.6, 42)[1], z: K.z(0), name: 'Lost & found lockers' }); window.__LOOTQ?.push({ kind: 'cabinet', x: K.world(133.4, 40)[0], y: K.world(133.4, 40)[1], z: K.z(0), name: 'First aid cabinet' });
      for (let i = 0; i < 3; i++) K.box(126.5, 40.5 + i * 0.95, 0, 0.6, 0.9, 1.9, tint(0x6a7a8a), { c: 'solid' }); K.box(132.5, 46, 0, 0.9, 2.0, 0.42, tint(0x4a5a3a), { c: 'solid', top: true });
      h.row([{ u0: 134, u1: 142, kind: 'vest', d: 40 }, { u0: 142, u1: 156, theme: 'music', name: 'Sask Music & Video', sub: 'DVDs · games · guitars', bg: '#1a1a3a' }, { u0: 156, u1: 170, theme: 'toys', name: 'Party Time', sub: 'costumes · balloons · toys', bg: '#c83a8a' }], 52, -1, Hc);
      // bingo hall dressing (m33): caller's stage + podium + mic + a ball blower whose balls tumble, the lit number board on the back
      // wall, three rows of long tables with cards + daubers at every seat, folding chairs both sides, a BINGO banner
      K.box(107, 38.0, 0, 6, 2, 0.45, tint(0x6a2a2a), { c: 'solid', top: true }); K.box(108.2, 38.0, 0.45, 0.9, 0.6, 1.1, tint(0x4a2a1a), { c: 'solid' }); K.cyl(108.2, 38.3, 1.55, 0.012, 0.32, tint(0x2a2a2a)); K.box(108.2, 38.4, 1.86, 0.05, 0.08, 0.09, tint(0x1a1a1a));
      K.plane(108.2, 38.31, 1.0, 0.8, 0.5, signMat('B-I-N-G-O', 'caller', '#1a1a1a', '#e8c81a', 'caller'), Math.PI);
      K.cyl(105.4, 38.1, 0.45, 0.3, 0.5, tint(0x8a8a8a)); { const bl = K.cyl(105.4, 38.1, 0.95, 0.42, 0.65, M('blower', () => new THREE.MeshBasicMaterial({ color: 0xd8e8f0, transparent: true, opacity: 0.35, depthWrite: false }))); bl.userData.dyn = true;
        const balls = []; for (let i = 0; i < 12; i++) { const b = new THREE.Mesh(new THREE.SphereGeometry(0.055, 6, 4), basic([0xffffff, 0xe8c81a, 0xc81e1e, 0x2a6ac8, 0x3a8a3a][i % 5])); b.userData.dyn = true; K.add(b, 105.4, 38.1, 1.1); balls.push(b); }
        m.anim.push((t) => { if (Math.hypot(P.p.x - K.world(105, 37)[0], P.p.y - K.world(105, 37)[1]) > 30) return; balls.forEach((b, i) => { const a = t * (2.6 + i * 0.45) + i * 1.7, [x, y] = K.world(105.4 + Math.cos(a) * 0.26, 38.1 + Math.sin(a * 1.31) * 0.26); b.position.x = x; b.position.z = -y; b.position.y = K.z(1.0 + Math.abs(Math.sin(a * 2.3)) * 0.5); }); }); }
      K.plane(107, 36.14, 1.0, 13.6, 2.0, M('curtain', () => psxMaterial({ map: canvasTex(128, 64, (g, w, hh) => { for (let x = 0; x < w; x++) { const k = 0.55 + 0.45 * Math.sin(x * 0.55); g.fillStyle = `rgb(${Math.round(150 * k)},${Math.round(22 * k)},${Math.round(30 * k)})`; g.fillRect(x, 0, 1, hh); } g.fillStyle = '#d8b04a'; g.fillRect(0, 0, w, 4); }) })), Math.PI);
      { // m35: the board reads from the doorway — a big NOW CALLING letter+number on the left (1.1 m digits), the 75-grid on the right; the caller works through a draw every 5 s
        const cv = document.createElement('canvas'); cv.width = 1024; cv.height = 176; const g = cv.getContext('2d'), tx = new THREE.CanvasTexture(cv); tx.colorSpace = THREE.SRGBColorSpace; tx.minFilter = THREE.LinearFilter; tx.generateMipmaps = false;
        const lit = new Set(), L = 'BINGO'; let s2 = 9; const r = () => (s2 = s2 * 16807 % 2147483647) / 2147483647; while (lit.size < 22) lit.add(1 + Math.floor(r() * 75)); let cur = [...lit].pop();
        const draw = () => { g.fillStyle = '#0e0e0e'; g.fillRect(0, 0, 1024, 176); g.fillStyle = '#1e1a10'; g.fillRect(6, 6, 330, 164); g.fillStyle = '#e8c81a'; g.font = 'bold 26px Questrial, sans-serif'; g.textAlign = 'center'; g.fillText('NOW CALLING', 171, 34);
          g.fillStyle = '#ff7a1a'; g.font = 'bold 128px Questrial, sans-serif'; g.fillText(L[Math.floor((cur - 1) / 15)] + ' ' + cur, 171, 158);
          const x0 = 382, cw = (1024 - x0 - 8) / 15, ch = 164 / 5; for (let q = 0; q < 5; q++) { g.fillStyle = '#e8c81a'; g.font = 'bold 26px Questrial, sans-serif'; g.fillText(L[q], 360, 8 + ch * q + ch * 0.78);
            for (let c = 0; c < 15; c++) { const n = q * 15 + c + 1, on = lit.has(n), x = x0 + c * cw, y = 6 + q * ch; g.fillStyle = n === cur ? '#fff0b0' : on ? '#ff6a1a' : '#222'; g.fillRect(x, y, cw - 3, ch - 3); g.fillStyle = on ? '#1a1206' : '#555'; g.font = 'bold 22px Questrial, sans-serif'; g.fillText(String(n), x + cw / 2 - 1, y + ch * 0.74); } } g.textAlign = 'left'; tx.needsUpdate = true; };
        draw(); K.box(107, 36.22, 1.75, 9.8, 0.1, 1.7, new THREE.MeshBasicMaterial({ map: tx })); let next = 5;
        m.anim.push((t) => { if (t < next) return; next = t + 5; if (Math.hypot(P.p.x - K.world(107, 44)[0], P.p.y - K.world(107, 44)[1]) > 40) return; if (lit.size >= 60) { lit.clear(); } let n; do n = 1 + Math.floor(Math.random() * 75); while (lit.has(n)); lit.add(n); cur = n; draw(); }); }
      K.plane(107, 51.7, 3.0, 5.0, 0.6, signMat('EARLY BIRD · 6 PM', 'cards 3 for 5 caps · dabbers at the desk', '#e8c81a', '#1a1a1a', 'bingoban'), 0);
      for (const v of [41.0, 45.2, 49.4]) for (const u of [102.9, 111.1]) { h.ledgeBox(u, v, 4.6, 0.9, 0.74, tint(0xe8e0c8), { ends: false });
        for (const s of [-1, 1]) for (let j = 0; j < 4; j++) { const cu = u - 1.65 + j * 1.1, cv = v + s * 0.85; K.box(cu, v + s * 0.22, 0.741, 0.22, 0.28, 0.006, bingoCard()); K.cyl(cu + 0.2, v + s * 0.2, 0.74, 0.028, 0.12, tint([0xe82a9a, 0x2a9ae8, 0x9ae82a, 0xe8a82a][(j + (s > 0 ? 1 : 0)) % 4]));
          K.box(cu, cv, 0.42, 0.42, 0.42, 0.04, tint(0x5a5e62)); K.box(cu, cv + s * 0.2, 0.44, 0.42, 0.04, 0.42, tint(0x5a5e62)); for (const [a, b] of [[-0.18, -0.18], [0.18, -0.18], [-0.18, 0.18], [0.18, 0.18]]) K.box(cu + a, cv + b, 0, 0.025, 0.025, 0.42, tint(0x3a3a3c)); col.addCircle(...K.world(cu, cv), 0.24, { zTop: K.z(0.46), kind: 'prop' }); } }
      m.junk = [['Trash Can', 50, 53.2], ['Trash Can', 140, 66.8], ['Park Bench', 64, 66.6, Math.PI], ['Park Bench', 150, 53.4, 0], ['Potted Plant', 36, 53.3], ['Potted Plant', 76, 66.7], ['Potted Plant', 160, 53.3], ['Shopping Cart', 34, 64], ['Shopping Cart', 38, 56], ['Folding Chair', 107, 51], ['Folding Chair', 107, 43.1], ['Folding Chair', 107, 47.3]];
      h.planter(56, 60, 7, 1.6); h.planter(156, 60, 6, 1.6); h.kiosk(122, 60, 'CELL CITY', 'phones · cases', 0x2a4a8a); h.kiosk(42, 60, 'MALL SECURITY', 'info', 0x1a2a4a, false);
      return { spawn: [122, 102, -Math.PI / 2, 0], exits: [{ u: 122, v: 106.8, label: 'Parking lot (north)', sub: 'TO ADELAIDE ST', noLeaf: true }, { u: 138, v: 13.2, label: 'Parking lot (south)', sub: 'TO LOUISE ST', noLeaf: true, to: { x: 2763.6, y: -1682.0, yaw: -Math.PI / 2 } },
        { u: 3.4, v: 60, label: 'Preston Ave doors', sub: 'TO PRESTON AVE', noLeaf: true, to: { x: 2592.4, y: -1579.6, yaw: Math.PI } }] };
    },
    after(m, K, h) {
      for (const pts of m.grinds) window.__addGrind?.('rail_abs', pts.map(([u, v, z]) => [...K.world(u, v), K.z(z)]));
      placeAll(m, K);
      voice('doris', 'Doris (mini golf)', 230, 'triangle', 1150); voice('marlene', 'Marlene (bingo caller)', 205, 'square', 980);
      const D0 = K.world(129, 44), M0 = K.world(131.5, 39), course = K.world(99, 86), bingo = K.world(107, 44);
      h.npc({ coat: 0x3a5a3a, hairc: 0x5a4a3a, backpack: false }, 131.8, 48, Math.PI, { line: ["I came for my passport photo. Service Canada had a number system. I was B-forty-seven.", "Doris says the fish are fine. The fish are always fine."] });
      quest(m, { id: 'mq_market_golf', giver: 'Doris', title: 'Doris — Back Nine', start: D0, startZ: K.z(0), npcAt: [D0[0], D0[1], 0], look: { coat: 0x2a6a3a, pants: 0x2a2a2a, hairc: 0xb8a890, hatc: 0x2a6a3a },
        briefing: [['doris', "Seventeen years I've run that course. Seventeen years of kids putting balls in the stream. And now those things are standing on my greens."], ['doris', "The fish need feeding. Clear my course and I'll feed my fish. Here — take a putter. Proper club, not the rubber ones."],
          ['player', "A putter?"], ['doris', "You'd be surprised, dear. Mind the windmill."]],
        debrief: [['doris', "Look at them swim. ...Keep the club. And there's caps in the float, I won't be needing them."]],
        objectives: [withGive('Golf Club', clear('Clear the mini-golf course', Array.from({ length: 9 }, (_, i) => [course[0] - 14 + (i % 5) * 7, course[1] - 10 + Math.floor(i / 5) * 18]), [['doris', "(shouting) Off the green! OFF THE GREEN!"]])), reach('Back to Doris in the mall office', D0[0], D0[1] - 1.5, 2.5)],
        onComplete() { cash(220, "the mini-golf float"); MS.give('Golf Club'); } });
      quest(m, { id: 'mq_market_bingo', giver: 'Marlene', title: 'Marlene — Early Bird', start: M0, startZ: K.z(0), npcAt: [M0[0], M0[1], Math.PI / 2], look: { coat: 0x8a5a8a, pants: 0x3a3a4a, hairc: 0xd8d0c8 },
        briefing: [['marlene', "B-four. ...Sorry, love. Forty-one years calling numbers, it comes out on its own."], ['marlene', "My regulars are still in the hall. Sitting at their cards. Still dabbing. I can't bear it."],
          ['marlene', "Put them to rest for me. Gently. Well. As gently as you can."], ['player', "I'll call it, Marlene."], ['marlene', "BINGO, then."]],
        debrief: [['marlene', "...That's a full card. Thank you, love. Here — the jackpot. Nobody won it Tuesday."]],
        objectives: [clear('Put the bingo regulars to rest (Market Mall Bingo)', Array.from({ length: 8 }, (_, i) => [bingo[0] - 5 + (i % 4) * 3.4, bingo[1] - 6 + Math.floor(i / 4) * 5])), reach('Back to Marlene in the mall office', M0[0] - 1.5, M0[1], 2.5)],
        onComplete() { cash(300, 'the Tuesday jackpot'); MS.give('Stim Shot'); } });
    } });
  KINDS.m_golf = { name: 'Mini-golf counter', r: 1.0, h: 1.2, items: [['Golf Club', 4], ["Coffee (Vlad Norton's)", 1], ['Scrap', 1]], ammo: [], n: [1, 2] };

  // =====================================================================================================================
  // MIDTOWN PLAZA (201 1st Ave S) — downtown, TWO LEVELS (second level added c.1990, facade mimics the old CN station). 2009 (Primaris
  // REIT AIF 2008/2009, Labelscar visit July 2009): anchors Sears (real: closed 2018) and The Bay (real: ex-Eaton's bay, closed 2025),
  // Sport Chek (parody, upper level here), food court in the old Dominion/cinema space (expanded 2007), the Tower rising from the
  // middle. Stylised plan: one long two-storey atrium with two bridges and two escalator pairs (stopped — the power's out).
  // =====================================================================================================================
  const GZ = 5, midLv = { z: GZ, rects: [[24, 46, 216, 53], [24, 63, 216, 70], [24, 53, 30, 63], [210, 53, 216, 63], [104, 53, 110, 63], [158, 53, 164, 63], [24, 30, 216, 46], [24, 70, 100, 86], [150, 70, 216, 86], [2, 10, 24, 106], [216, 10, 238, 106]] };
  const midtown = mall({ id: 'mall_midtown', name: 'Midtown Plaza', sub: '1ST AVE S · MALL', size: [240, 108], seed: 31, levels: [midLv],
    door: { x: -439.9, y: 1575.3 }, out: { x: -439.9, y: 1578.4, yaw: Math.PI / 2 },
    alsoIn: [{ x: -400.8, y: 1430.5, label: 'Midtown Plaza — 1st Ave', sub: 'MALL', spawn: [118, 20, Math.PI / 2, 0] }, { x: -575.8, y: 1383.7, label: 'Midtown Plaza — Idylwyld', sub: 'MALL', spawn: [64, 96, -Math.PI / 2, 0] }, { x: -462.3, y: 1242.7, label: 'Midtown Plaza — South', sub: 'MALL', spawn: [68, 20, Math.PI / 2, 0] }],
    safe: [[130.3, 30.3, 141.7, 45.7]],
    horde: 380, noSpawn: [[196, 92, 14], [118, 24, 14], [64, 92, 14], [68, 24, 14]],
    walk: [[24, 46, 216, 70, 1.4], [100, 70, 150, 104, 1.0], [2, 10, 24, 106, 0.5], [216, 10, 238, 106, 0.5], [24, 46, 216, 53, 0.8, GZ], [24, 63, 216, 70, 0.8, GZ], [2, 10, 24, 106, 0.4, GZ], [216, 10, 238, 106, 0.4, GZ], [136, 32, 156, 44, 0.6, GZ]],
    pa: ["Attention Midtown Plaza shoppers: the escalators are temporarily out of service. Please use the... please use the stairs.", "Sears Wishbook pickup is at the catalogue desk, lower level. ...There is no one at the catalogue desk.",
      "Bay Days continue this weekend on all three floors of The Bay. All three floors. Every floor.", "Would the driver of a white Chev Cavalier parked in the heated underground, row C... it's not your car anymore.",
      "Midtown Plaza will be closing early today due to... due to the situation downtown.", "Security to the food court, upper overlook. Security to... does anyone have a radio?", "The Tower at Midtown: the elevators are not running. Do not wait for the elevators."],
    build(m, K, h) {
      const K2 = lift(K, GZ), h2 = H(m, K2), Hg = 4.6;
      // ---- ground level: concourse floor, gallery slab undersides + fascia, lights under the slabs
      K.floor(24, 46, 216, 70, 0, terrazzo('#cac4b6'), 4);
      const slabs = [[24, 46, 216, 53], [24, 63, 216, 70], [24, 53, 30, 63], [210, 53, 216, 63], [104, 53, 110, 63], [158, 53, 164, 63]];
      for (const [a, b, c, d] of slabs) { K.ceil(a, b, c, d, Hg, tiles(), 1.2); m.ceils.push([a, b, c, d, Hg, 0]); for (let u = a + 3; u < c - 1; u += 6) for (let v = b + 2; v < d - 1; v += 4.5) K.box(u, v, Hg - 0.04, 1.2, 0.3, 0.03, basic(0xf4f6ee)); }
      m.ceils.push([30, 53, 210, 63, 12.4, 0]);
      for (const [a, b, c, d] of [[30, 53, 210, 53], [30, 63, 210, 63], [30, 53, 30, 63], [210, 53, 210, 63], [104, 53, 104, 63], [110, 53, 110, 63], [158, 53, 158, 63], [164, 53, 164, 63]]) { h.W(a, b, c, d, GZ - Hg, tint(0xe8e2d4), { z0: Hg, c: false, t: 0.12 }); h.W(a, b, c, d, 0.12, basic(0x2a6a8a), { z0: Hg + 0.12, c: false, t: 0.14 }); }
      // atrium ends above the anchors' upper bulkheads
      for (const u of [24, 216]) h.W(u, 46, u, 70, 2.4, wallM('#d8d0c0'), { z0: 10, c: false });
      // ---- anchors, both floors: SEARS (real, closed 2018) west, THE BAY (real, closed 2025) east
      const sears = { u0: 2, v0: 10, u1: 24, v1: 106, Hc: GZ, h: 4.4, side: 'e', gap: [46.4, 69.6], name: 'Sears', sub: 'where else?', bg: '#1a3a8a', signZ: 3.7, kinds: ['hard', 'home', 'sport', 'home'], loot: [['m_hard', 4, 20], ['m_sport', 4, 90], ['m_kitchen', 12, 100]], stock: [['Snow Shovel', 3], ['Pipe Wrench', 3], ['Frying Pan', 2]] };
      const bay = { u0: 216, v0: 10, u1: 238, v1: 106, Hc: GZ, h: 4.4, side: 'w', gap: [46.4, 69.6], name: 'the Bay', sub: 'Bay Days · all three floors', bg: '#1a1a1a', signZ: 3.7, kinds: ['home', 'drug', 'toys'], racks: (ci) => ci % 2 === 0, cols: [0x1a5a3a, 0xc8a02a, 0xc81e2a, 0x1a3a8a, 0xf0ece0], loot: [['m_cloth', 236, 20], ['m_cloth', 236, 90], ['m_drug', 228, 100]], stock: [['Mannequin', 4], ['Lamp Globe', 2]] };
      h.anchor(sears); h.anchor(bay); h2.anchor({ ...sears, name: 'Sears', sub: 'upper level · home & tools', loot: [['m_hard', 4, 30], ['m_kitchen', 4, 80]], stock: [['Pipe Wrench', 2], ['Folding Chair', 3], ['Snow Shovel', 2]] });
      h2.anchor({ ...bay, name: 'the Bay', sub: 'upper level · home · menswear', loot: [['m_cloth', 236, 30], ['m_kitchen', 236, 80]], stock: [['Mannequin', 4], ['Frying Pan', 2]] });
      // ---- ground storefront rows (Hc = slab underside) — vestibules = the four street doors
      h.row([{ u0: 24, u1: 38, theme: 'kitchen', name: 'Bridge City Kitchen', sub: 'cookware', bg: '#2a6a5a' }, { u0: 38, u1: 52, theme: 'cloth', name: 'Twentieth St Togs', sub: 'ladies · mens', bg: '#6a2a3a' }, { u0: 52, u1: 64, theme: 'music', name: 'Disc Go Round', sub: 'CDs · DVDs', bg: '#3a1a5a' },
        { u0: 64, u1: 72, kind: 'vest', d: 30 }, { u0: 72, u1: 86, theme: 'toys', name: 'Toy Junction', sub: 'toys · games', bg: '#e09a1a' }, { u0: 86, u1: 100, theme: 'drug', name: 'Midtown Pharmacy', sub: 'prescriptions', bg: '#c81e2a' },
        { u0: 100, u1: 114, theme: 'games', name: 'Game Den', sub: 'buy · sell · trade', bg: '#1a1a1a', fg: '#4ae84a' }, { u0: 114, u1: 122, kind: 'vest', d: 30 }, { u0: 122, u1: 130, theme: 'dollar', name: 'Lotto & Smokes', sub: '6/49 · news', bg: '#1a6a2a' }], 46, -1, Hg);
      h.row([{ u0: 142, u1: 156, theme: 'cloth', name: 'Midtown Denim', sub: 'jeans', bg: '#2a3a5a' }, { u0: 156, u1: 170, theme: 'hardware', name: 'Keys & Hardware', sub: 'keys cut · tools', bg: '#b8401a' }, { u0: 170, u1: 184, theme: 'kitchen', name: 'Cutlery Corner', sub: 'knives · pans', bg: '#4a4a4a' },
        { u0: 184, u1: 200, theme: 'sport', name: 'Snowboard Shack', sub: 'boards · toques', bg: '#1a5a8a' }, { u0: 200, u1: 216, theme: 'cloth', name: 'Formal Affair', sub: 'grad · bridal · tux', bg: '#5a2a5a' }], 46, -1, Hg);
      h.row([{ u0: 24, u1: 36, theme: 'drug', name: 'Health Hut', sub: 'vitamins', bg: '#3a8a3a' }, { u0: 36, u1: 48, theme: 'toys', name: 'Kite & Puzzle', sub: 'puzzles · kites', bg: '#e8701a' }, { u0: 48, u1: 60, theme: 'cloth', name: 'Station Shoes', sub: 'boots · runners', bg: '#5a3a1a' },
        { u0: 60, u1: 68, kind: 'vest', d: 30 }, { u0: 68, u1: 84, theme: 'music', name: 'CN Station Records', sub: 'vinyl · CDs · tapes', bg: '#1a1a3a' }, { u0: 84, u1: 100, theme: 'dollar', name: 'Dollar Depot', sub: 'a buck-ish', bg: '#1a8a3a' }], 70, 1, Hg);
      h.row([{ u0: 150, u1: 164, theme: 'games', name: 'Video Vault', sub: 'rentals', bg: '#1a3a1a', fg: '#e8d84a' }, { u0: 164, u1: 178, theme: 'cloth', name: 'Northern Knits', sub: 'sweaters · toques', bg: '#2a4a3a' }, { u0: 178, u1: 192, theme: 'kitchen', name: 'Tea & Treasures', sub: 'gifts · china', bg: '#8a5a7a' },
        { u0: 192, u1: 200, kind: 'vest', d: 30 }, { u0: 200, u1: 216, theme: 'toys', name: 'Hobby Hangar', sub: 'models · RC', bg: '#5a3a1a' }], 70, 1, Hg);
      // security office (ground, safe room) between the two south runs
      K.floor(130, 30, 142, 46, 0.005, vinyl('#b8bcc0'), 2); h.hall(130, 30, 142, 46, 3.2, { noFloor: true }); h.W(130, 30, 142, 30, 3.2, wallM('#a8aca8')); h.W(142, 30, 142, 46, Hg, wallM('#a8aca8')); h.W(130, 46, 134.4, 46, 3.2); h.W(137.6, 46, 142, 46, 3.2); h.W(130, 46, 142, 46, Hg - 3.2, null, { z0: 3.2, c: false });
      K.plane(136, 46.16, 2.8, 2.6, 0.4, signMat('MIDTOWN SECURITY', 'lost & found', '#1a2a4a'), Math.PI);
      K.box(136, 32, 0, 4, 1.1, 0.85, tint(0x5a5a5e), { c: 'solid', top: true }); for (let i = 0; i < 4; i++) K.box(134 + i * 1.3, 30.25, 1.3, 1.2, 0.2, 0.8, M('cctvd' + i, () => new THREE.MeshBasicMaterial({ map: canvasTex(64, 48, (g, w, hh) => { g.fillStyle = '#0a140a'; g.fillRect(0, 0, w, hh); noise(g, w, hh, 500, 0.25); g.fillStyle = 'rgba(160,220,160,0.5)'; g.font = '8px monospace'; g.fillText('CAM ' + (i + 1), 3, 9); }, false) })));
      window.__LOOTQ?.push({ kind: 'desk', x: K.world(136, 32)[0], y: K.world(136, 32)[1], z: K.z(0), name: 'Security desk' }); window.__LOOTQ?.push({ kind: 'locker', x: K.world(130.6, 38)[0], y: K.world(130.6, 38)[1], z: K.z(0), name: 'Security lockers' }); window.__LOOTQ?.push({ kind: 'cabinet', x: K.world(141.4, 36)[0], y: K.world(141.4, 36)[1], z: K.z(0), name: 'First aid cabinet' });
      for (let i = 0; i < 3; i++) K.box(130.5, 36 + i * 0.95, 0, 0.6, 0.9, 1.9, tint(0x6a7a8a), { c: 'solid' }); K.box(140.5, 42, 0, 0.9, 2.0, 0.42, tint(0x4a5a3a), { c: 'solid', top: true });
      // FOOD COURT (two storeys, overlooked from the upper north gallery)
      K.floor(100, 70, 150, 104, 0, terrazzo('#d4c8b0'), 4); h.hall(100, 70, 150, 104, 10, { sky: true, skyW: 12, skyH: 2.2, noFloor: true, shaftStep: 7, clr: '#5e574c', capEnds: true, shaftW: 0.4, shaftM: 9, shaftTilt: 0.1, ceilM: fcCeil() }); const fcw = wallM('#8a7c68'); h.W(100, 70, 100, 104, 10, fcw); h.W(150, 70, 150, 104, 10, fcw); h.W(100, 104, 150, 104, 10, fcw);
      [['TOM HORTONS', 'always fresh', '#8a1a1a'], ['MUNCHU WOK', 'chinese food', '#c8401a'], ['B&W', 'burger family', '#e8701a'], ['EDDO JAPAN', 'teriyaki', '#2a2a2a'], ['PIZZA PIZZAZZ', 'by the slice', '#c81e1e'], ['ORANGE JULIOUS', 'since 1926', '#e87a1a']].forEach(([n, s, bg], i) => { const u0 = 100 + i * 8.33, oc = u0 + 4.17; h.W(u0, 104, u0, 96, 3.4); h.ledgeBox(oc, 96.6, 7.2, 1.0, 1.05, tint(0xc8c0b0), { ends: false }); K.box(oc, 101, 0, 7.6, 1.0, 1.0, tint(0x9a9a9a), { c: 'solid' }); K.plane(oc, 95.9, 3.9, 7.6, 1.4, signMat(n, s, bg), 0); K.box(oc, 96, 3.4, 8.3, 1.2, 0.14, tint(0x8a8478)); window.__LOOTQ?.push({ kind: 'fridge', x: K.world(oc + 2.5, 101.8)[0], y: K.world(oc + 2.5, 101.8)[1], z: K.z(0), name: n + ' fridge' }); });
      for (let i = 0; i < 6; i++) for (let k = 0; k < 3; k++) { const u = 105 + i * 8, v = 76 + k * 6; K.cyl(u, v, 0, 0.06, 0.72, tint(0x4a4a4c)); K.cyl(u, v, 0.72, 0.6, 0.04, tint(0xe8e2d4)); col.addCircle(...K.world(u, v), 0.6, { zTop: K.z(0.76), kind: 'prop' }); m.chairs ??= []; m.chairs.push([u + 0.95, v, Math.PI], [u - 0.95, v, 0]); }
      for (const [u, v] of [[103, 73], [147, 73]]) { h.ledgeBox(u, v, 2.2, 2.2, 0.6, tint(0x8a7a62)); K.cyl(u, v, 0.6, 0.08, 3.4, tint(0x5a3a1a)); for (let k = 0; k < 6; k++) { const b = new THREE.Mesh(new THREE.SphereGeometry(0.8, 7, 5), tint(k % 2 ? 0x2a5a2a : 0x3a6a2a)); b.scale.y = 0.7; K.add(b, u + Math.cos(k) * 0.6, v + Math.sin(k) * 0.6, 3.6 + (k % 3) * 0.4); } }
      // ground concourse furniture: fountain under the atrium, planters, kiosks
      h.fountain(134, 58, 3.4); h.planter(60, 58, 8, 1.8); h.planter(184, 58, 8, 1.8); h.kiosk(44, 58, 'SUNGLASS HUTCH', 'shades', 0x1a1a1a); h.kiosk(196, 58, 'TELLUS MOBILITY', 'phones · pagers', 0x4a2a8a); h.kiosk(80, 58, 'PRETZEL FAKER', 'hot · twisted', 0xc8801a);
      // ---- escalator pairs (stopped) into the two bridges: stepped steel sides are solid, the handrails are grind lines
      const esc = (u0, v, w = 2.2, n = 20, run = 0.6, rise = GZ / 20) => { K.stairs(u0, v, 0, w, n, run, rise, tint(0x8a8e92)); for (let k = 0; k < n; k++) K.box(u0 + (k + 0.5) * run, v, (k + 1) * rise - 0.02, run * 0.92, w - 0.1, 0.02, basic(k % 2 ? 0xc8a020 : 0x3a3a3c));
        const L = n * run, ang = Math.atan2(GZ, L), len = Math.hypot(L, GZ);
        for (const s of [-1, 1]) { const vs = v + s * (w / 2 + 0.08); for (let k = 0; k < n; k++) K.box(u0 + (k + 0.5) * run, vs, 0, run, 0.12, (k + 1) * rise + 0.9, tint(0xb8bcc0), { c: 'wall' });
          const hr = new THREE.Mesh(new THREE.BoxGeometry(len, 0.08, 0.14), tint(0x1a1a1a)); hr.userData.dyn = true; K.add(hr, u0 + L / 2, vs, GZ / 2 + 0.95); hr.rotation.z = ang;
          h.grind([[u0 - 0.6, vs, 0.95], [u0, vs, 0.95], [u0 + L, vs, GZ + 0.95], [u0 + L + 0.6, vs, GZ + 0.95]]); }
        K.box(u0 - 0.9, v, 0, 0.05, 0.05, 1.1, tint(0x3a3a3c)); K.plane(u0 - 0.93, v, 1.3, 1.6, 0.4, signMat('OUT OF SERVICE', 'sorry for the inconvenience', '#c8a020', '#1a1a1a', 'oos'), -Math.PI / 2); };
      esc(92, 55.25); esc(92, 60.75); esc(146, 55.25); esc(146, 60.75);
      // ---- upper level: gallery floors + bridges, ceiling with the long skylight, railings round the void (glass + grindable top rail)
      for (const [a, b, c, d] of slabs) K2.floor(a, b, c, d, 0, terrazzo('#ccc6b8'), 4);
      h2.hall(24, 46, 216, 70, GZ, { sky: true, skyW: 10, skyH: 2.4, noFloor: true, shaftStep: 10 });
      const rail = (a, b, c, d) => { h2.railing(a, b, c, d, 1.0); };
      for (const v of [53, 63]) for (const [a, b] of [[30, 104], [110, 158], [164, 210]]) rail(a, v, b, v);
      rail(30, 53, 30, 63); rail(210, 53, 210, 63); rail(110, 53, 110, 63); rail(164, 53, 164, 63);
      for (const u of [104, 158]) for (const [a, b] of [[53, 54.1], [56.4, 59.6], [61.9, 63]]) rail(u, a, u, b);
      rail(100, 70, 150, 70);   // food court overlook
      // ---- upper storefront rows
      h2.row([{ u0: 24, u1: 40, theme: 'cloth', name: 'Upstairs Outlet', sub: 'clearance', bg: '#6a3a2a' }, { u0: 40, u1: 56, theme: 'music', name: 'Guitar Gallery', sub: 'guitars · amps', bg: '#3a1a1a' }, { u0: 56, u1: 72, theme: 'toys', name: 'Comic Cave', sub: 'comics · cards', bg: '#c8401a' },
        { u0: 72, u1: 88, theme: 'kitchen', name: 'Nest Home Store', sub: 'home · bath', bg: '#3a6a8a' }, { u0: 88, u1: 104, theme: 'drug', name: 'Optical & Pharmacy', sub: 'eyes · Rx', bg: '#c81e2a' }, { u0: 104, u1: 120, theme: 'cloth', name: 'Bridal Boutique', sub: 'gowns · veils', bg: '#e8c8d8', fg: '#5a2a4a' },
        { u0: 120, u1: 136, theme: 'games', name: 'Arcade Alley', sub: 'tokens · prizes', bg: '#1a1a3a', fg: '#e84ae8' }, { u0: 136, u1: 156, theme: 'sport', name: 'SPORT CHEX', sub: 'sport · hockey · skate', bg: '#c81e1e', open: 8 }, { u0: 156, u1: 172, theme: 'hardware', name: 'Tool Time', sub: 'power tools', bg: '#c8801a' },
        { u0: 172, u1: 188, theme: 'dollar', name: 'Party Planet', sub: 'balloons · costumes', bg: '#8a2a8a' }, { u0: 188, u1: 202, theme: 'cloth', name: 'Boys & Girls', sub: 'kids wear', bg: '#2a8a8a' }, { u0: 202, u1: 216, theme: 'music', name: 'Piano Studio', sub: 'pianos · lessons', bg: '#1a1a1a' }], 46, -1, GZ);
      h2.row([{ u0: 24, u1: 40, theme: 'sport', name: 'Fairway Golf', sub: 'clubs · balls', bg: '#1a5a2a' }, { u0: 40, u1: 56, theme: 'cloth', name: 'Winter Wear', sub: 'parkas · mitts', bg: '#2a3a6a' }, { u0: 56, u1: 72, theme: 'kitchen', name: 'Kitchen Cupboard', sub: 'cookware', bg: '#2a6a5a' },
        { u0: 72, u1: 86, theme: 'toys', name: 'Model Trains', sub: 'HO · N · O scale', bg: '#5a1a1a' }, { u0: 86, u1: 100, theme: 'games', name: 'Computer Corner', sub: 'PCs · repairs', bg: '#1a2a3a' }], 70, 1, GZ);
      h2.row([{ u0: 150, u1: 166, theme: 'music', name: 'Drum Shop', sub: 'kits · sticks', bg: '#3a1a3a' }, { u0: 166, u1: 182, theme: 'cloth', name: "Gentlemen's Corner", sub: 'suits · ties', bg: '#2a2a2a' }, { u0: 182, u1: 198, theme: 'hardware', name: 'Paint Pot', sub: 'paint · brushes', bg: '#3a7aa8' },
        { u0: 198, u1: 216, theme: 'dollar', name: 'Discount Den', sub: 'everything cheap', bg: '#c8a01a', fg: '#1a1a1a' }], 70, 1, GZ);
      h2.planter(70, 49.6, 6, 1.4); h2.planter(180, 66.4, 6, 1.4); h2.kiosk(130, 49.8, 'MALL INFO', 'directory', 0x1a2a4a);
      m.junk = [['Trash Can', 40, 47.2], ['Trash Can', 170, 68.8], ['Park Bench', 116, 47.4, 0], ['Park Bench', 150, 68.6, Math.PI], ['Potted Plant', 28, 47.3], ['Potted Plant', 212, 68.7], ['Potted Plant', 96, 47.3],
        ['Trash Can', 60, 52.2, 0, GZ], ['Trash Can', 190, 63.8, 0, GZ], ['Park Bench', 120, 51.6, Math.PI, GZ], ['Park Bench', 76, 64.4, 0, GZ], ['Potted Plant', 34, 51.8, 0, GZ], ['Potted Plant', 206, 64.2, 0, GZ], ['Shopping Cart', 140, 51, 0, GZ], ['Traffic Cone', 107, 58, 0, GZ], ['Traffic Cone', 161, 58, 0, GZ]];
      return { spawn: [196, 96, -Math.PI / 2, 0], exits: [{ u: 196, v: 98.8, label: 'North doors', sub: 'TO 22ND ST', noLeaf: true }, { u: 118, v: 17.2, label: '1st Ave doors', sub: 'TO 1ST AVE', noLeaf: true, to: { x: -397.7, y: 1430.5, yaw: 0 } },
        { u: 64, v: 98.8, label: 'Idylwyld doors', sub: 'TO IDYLWYLD', noLeaf: true, to: { x: -578.9, y: 1383.7, yaw: Math.PI } }, { u: 68, v: 17.2, label: 'South doors', sub: 'TO 20TH ST', noLeaf: true, to: { x: -462.3, y: 1239.6, yaw: -Math.PI / 2 } }] };
    },
    after(m, K, h) {
      for (const pts of m.grinds) window.__addGrind?.('rail_abs', pts.map(([u, v, z]) => [...K.world(u, v), K.z(z)]));
      placeAll(m, K);
      voice('petrie', 'Lorne Petrie (security)', 112, 'sawtooth', 700); voice('aileen', 'Aileen (the Bay)', 225, 'triangle', 1120);
      const L0 = K.world(133, 38), A0 = K.world(139.5, 41.5), sc = K.world(146, 40), br = K.world(107, 58), bay2 = K.world(227, 58);
      h.npc({ coat: 0x4a3a2a, hairc: 0x2a2a2a, backpack: true }, 139.8, 34, Math.PI * 0.9, { line: ["I was buying a Wishbook gift card. A gift card. In this economy.", "Upstairs is worse. Everybody went up. Nobody came down."] });
      quest(m, { id: 'mq_midtown_bridge', giver: 'Lorne Petrie', title: 'Lorne Petrie — Up the Down Escalator', start: L0, startZ: K.z(0), npcAt: [L0[0], L0[1], Math.PI / 2], look: { coat: 0x2a3a5a, pants: 0x1a1a22, hatc: 0x1a1a22, hairc: 0x8a8278 },
        briefing: [['petrie', "Petrie. Midtown security. Ex-RCMP, if anybody's asking, which they're not."], ['petrie', "The escalators are dead. Everybody who ran upstairs is on that bridge by Sport Chex, and they're not everybody any more."],
          ['petrie', "Go up, grab what you can from Sport Chex, and clear the bridge so the folks upstairs can come down. Walk up the escalator. It's just stairs now."], ['player', "Just stairs."], ['petrie', "Mind the handrail. Or ride it, I hear you kids do that."]],
        debrief: [['petrie', "Good work. That's a lot of people who get to come downstairs. Take my overtime. I'm not getting paid for it."]],
        objectives: [reach('Up the escalator — get into SPORT CHEX (upper level)', sc[0], sc[1], 3.0, [['petrie', "(radio) Second floor, south side, big red sign."]]),
          clear('Clear the bridge by the escalators', Array.from({ length: 8 }, (_, i) => [br[0] - 2 + (i % 2) * 4, br[1] - 4 + Math.floor(i / 2) * 2.6]).map(p => [p[0], p[1], GZ])), reach('Back down to Petrie in Midtown Security', L0[0], L0[1] + 1.5, 2.5)],
        onComplete() { cash(320, "Petrie's overtime"); MS.give('Hockey Stick'); } });
      quest(m, { id: 'mq_midtown_bay', giver: 'Aileen', title: 'Aileen — Bay Days', start: A0, startZ: K.z(0), npcAt: [A0[0], A0[1], Math.PI], look: { coat: 0x1a1a1a, pants: 0x1a1a1a, hairc: 0x1a1a1a },
        briefing: [['aileen', "Aileen. Cosmetics, the Bay, main floor. Nineteen years. Eaton's before that."], ['aileen', "My girls went up to housewares to hide. Upper level, east end. I can hear them sometimes. I can't tell if it's them."],
          ['aileen', "Please. Go and see."], ['player', "I'll go and see."]],
        debrief: [['aileen', "...No. I knew. I knew, really. Thank you for not making me go up there. Take the till money, it's not mine anyway."]],
        objectives: [reach('Up to the Bay — upper level, east end', bay2[0], bay2[1], 4.0), clear('Put them to rest (the Bay, upper level)', Array.from({ length: 6 }, (_, i) => [bay2[0] + 2 + (i % 3) * 3, bay2[1] - 6 + Math.floor(i / 3) * 12]).map(p => [p[0], p[1], GZ])), reach('Back to Aileen in Midtown Security', A0[0], A0[1] - 1.5, 2.5)],
        onComplete() { cash(280, 'the Bay till'); MS.give('First Aid Kit'); } });
    } });

  // =====================================================================================================================
  // CONFEDERATION MALL (300 Confederation Dr, 22nd St W & Circle Dr) — one level, opened 1973 as Confederation Park Plaza, still
  // operating in 2009 and today. Exterior keeps the real name, same as Midtown Plaza / Market Mall / The Centre (also still open).
  // Interior stores follow parody-if-open / real-if-closed (Wallymart, Safeweigh, Petlandia; Sport Mart closed 2011). 2009:
  // Safeway (parody) and Walmart (parody; it left after the 2009 holidays), Petland (parody) in the third anchor bay, Sport Mart (real:
  // closed 2011), the 1994 food court in the old Safeway space. Never had Zellers/Sears/Eaton's. The building sits ~2.6 km west of the
  // built map now includes the real Confederation Mall footprint at ≈(-4183, 2089). Street doors sit on that building
  // (Laurier Dr, Confederation Dr, south parking toward 22nd St W). The Route 22 bus-sign entrance at the 8th St & Lorne
  // hub stays as a second way in; that exit still returns you to the hub.
  // =====================================================================================================================
  const hub = (window.__BUSSTOPS || []).find(s => s.hub);
  // m38: street doors on the real mall footprint (OSM way/261298860). 5 m outside the facade; exit `to` is 8 m out.
  const confedStreet = [
    { x: -4164.95, y: 2150.3, to: { x: -4166.36, y: 2152.94, yaw: Math.PI / 2 }, label: 'Confederation Mall — Laurier Dr', sub: 'MALL', spawn: [118, 64, -Math.PI / 2, 0] },
    { x: -4259.5, y: 2069.95, to: { x: -4262.38, y: 2070.82, yaw: Math.PI }, label: 'Confederation Mall — Confederation Dr', sub: 'MALL', spawn: [18, 50, 0, 0] },
    { x: -4212.45, y: 2021.4, to: { x: -4213.32, y: 2018.52, yaw: -Math.PI / 2 }, label: 'Confederation Mall — South lot', sub: 'MALL', spawn: [90, 18, Math.PI / 2, 0] }
  ];
  let cdx, cdy, back, a;
  if (hub) {
    a = hub.a; cdx = hub.x + Math.cos(a) * 4.2; cdy = hub.y + Math.sin(a) * 4.2; back = { x: hub.x + Math.cos(a) * 4.2 + (hub.rx || 0) * 1.0, y: hub.y + Math.sin(a) * 4.2 + (hub.ry || 0) * 1.0, yaw: a };
    { // a real, visible Route 22 sign on the hub curb (the door is the bus)
      const g = new THREE.Group(), z0 = ground.at(cdx, cdy); const p = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 4.6, 8), tint(0x8a8e92)); p.position.y = 2.3; g.add(p);   // m34: 4.6 m pole so it reads over the sandbags and the shelter roof
      const s = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 1.3), signMat('ROUTE 22', 'to Confederation Mall', '#1a4a9a', '#ffffff', 'r22')); s.position.set(0, 3.9, 0.075); g.add(s); { const sb = s.clone(); sb.rotation.y = Math.PI; sb.position.z = -0.075; g.add(sb); }   /* m35: faces sit clear of the 0.06 m pole so it no longer cuts the T */ const s2 = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 0.5), signMat('BUS CREW', 'E to board', '#f0c81a', '#1a1a1a', 'r22b')); s2.position.set(0, 2.95, 0.075); g.add(s2); { const sb = s2.clone(); sb.rotation.y = Math.PI; sb.position.z = -0.075; g.add(sb); }
      g.position.copy(V(cdx, cdy, z0)); g.rotation.y = a; scene.add(g); }
  }
  const confedDoor = hub ? { x: cdx, y: cdy } : { x: confedStreet[0].x, y: confedStreet[0].y };
  const confedOut = hub ? back : confedStreet[0].to;
  const confed = mall({ id: 'mall_confed', name: 'Confederation Mall', sub: hub ? 'ROUTE 22 · BUS CREW' : 'LAURIER DR · MALL', size: [180, 100], seed: 32,
      door: confedDoor, out: confedOut, alsoIn: confedStreet,
      safe: [[96.3, 26.3, 105.7, 41.7]], horde: 220, noSpawn: [[64, 66, 12]],
      walk: [[30, 42, 150, 58, 1.3], [76, 58, 110, 86, 1.0], [2, 10, 30, 90, 0.6], [150, 8, 178, 92, 0.6], [112, 18, 140, 42, 0.8]],
      pa: ["Welcome to Confederation Mall. Walmart's holiday clearance continues... continues until we're gone.", "Petland reminds you: please don't let the puppies out. ...Please let the puppies out.",
        "Route 22 to downtown is the only bus still running. Ask for the Bus Crew.", "Sport Mart: all hockey sticks thirty percent off. Take them. Take all of them.", "Would the owner of a green Dodge Caravan in the Circle Drive lot... never mind."],
      build(m, K, h) {
        const Hc = 5.4;
        h.hall(30, 42, 150, 58, Hc, { sky: true, skyW: 4, floor: terrazzo('#c4c0b4') });
        h.anchor({ u0: 2, v0: 10, u1: 30, v1: 90, Hc, side: 'e', gap: [43.6, 56.4], name: 'SAFEWEIGH', sub: 'ingredients for life', bg: '#c81e1e', kinds: ['grocery', 'grocery', 'drug', 'grocery'], coolers: true, jones: true, cols: [0xc81e1e, 0xe8d8a8, 0x3a8a3a, 0xe8a83a, 0xf0f0e8], loot: [['m_grocery', 6, 20], ['m_grocery', 6, 70], ['fridge', 16, 87], ['cooler', 22, 87]], stock: [['Shopping Cart', 5], ['Jones Soda Bottle', 3]] });
        h.anchor({ u0: 150, v0: 8, u1: 178, v1: 92, Hc, side: 'w', gap: [43.6, 56.4], name: 'WALLYMART', sub: 'always low prices-ish', bg: '#1a5aa8', kinds: ['toys', 'home', 'hard', 'sport', 'drug', 'grocery'], pallets: true, racks: (ci, k) => ci % 4 === 3 && k === 1, cols: [0x1a5aa8, 0xf0c81a, 0xe8e0d0, 0xc81e1e, 0x3a7a3a], loot: [['m_sport', 174, 18], ['m_hard', 174, 34], ['m_kitchen', 174, 66], ['m_cloth', 174, 82], ['m_drug', 166, 89]], stock: [['Toy Robot', 3], ['Frying Pan', 3], ['Snow Shovel', 3], ['Mannequin', 2], ['Pipe Wrench', 2]] });
        h.row([{ u0: 30, u1: 44, theme: 'cloth', name: 'Westside Fashions', sub: 'ladies · mens', bg: '#6a2a3a' }, { u0: 44, u1: 60, theme: 'sport', name: 'Sport Mart', sub: 'hockey · skate · ball', bg: '#1a3a8a', open: 8 },
          { u0: 60, u1: 68, kind: 'vest', d: 14 }, { u0: 68, u1: 76, theme: 'games', name: 'Movie Gallery-ish', sub: 'rentals', bg: '#1a1a3a', fg: '#e8d84a' }], 58, 1, Hc);
        h.row([{ u0: 110, u1: 124, theme: 'music', name: 'West Side Music', sub: 'CDs · guitars', bg: '#3a1a5a' }, { u0: 124, u1: 138, theme: 'kitchen', name: 'Kitchen Basics', sub: 'pots · pans', bg: '#2a6a5a' }, { u0: 138, u1: 150, theme: 'toys', name: 'Toy Shack', sub: 'toys', bg: '#e09a1a' }], 58, 1, Hc);
        h.row([{ u0: 30, u1: 44, theme: 'drug', name: 'Confed Drugs', sub: 'pharmacy', bg: '#c81e2a' }, { u0: 44, u1: 58, theme: 'hardware', name: 'Fix-It Hardware', sub: 'keys · tools', bg: '#b8401a' }, { u0: 58, u1: 72, theme: 'dollar', name: 'Dollar Bin', sub: 'cheap stuff', bg: '#1a8a3a' },
          { u0: 72, u1: 86, theme: 'cloth', name: 'Jean Junction', sub: 'denim', bg: '#2a3a5a' }, { u0: 86, u1: 96, theme: 'none', name: 'Bank & ATM', sub: 'closed', bg: '#2a2a2a' }], 42, -1, Hc);
        // PETLANDIA (parody) — the third anchor bay: tanks, cages, kibble pallets
        h.row([{ u0: 106, u1: 112, theme: 'none', name: 'Florist', sub: 'flowers', bg: '#3a7a3a' }, { u0: 112, u1: 140, d: 24, theme: 'none', name: 'PETLANDIA', sub: 'pets · aquariums · supplies', bg: '#e8701a', open: 10 }, { u0: 140, u1: 150, theme: 'games', name: 'Cell Spot', sub: 'phones', bg: '#4a2a8a' }], 42, -1, Hc);
        // PETLANDIA dressing (m33): an aquarium wall with schooling fish, bird cages with hopping budgies, hamster tanks with a spinning
        // wheel, puppy pens in both shop windows, a kibble wall, hanging aisle signs. Animals only animate while you're close.
        const near = (u, v, r = 26) => { const [x, y] = K.world(u, v); return Math.hypot(P.p.x - x, P.p.y - y) < r; };
        const tankM = M('tank2', () => new THREE.MeshBasicMaterial({ color: 0x6ab0d0, transparent: true, opacity: 0.32, depthWrite: false }));
        for (let i = 0; i < 6; i++) { const tu = 116 + i * 4; K.box(tu, 22, 0, 3.4, 1.0, 0.8, tint(0x2a2a2a), { c: 'solid', top: true }); K.box(tu, 22, 0.8, 3.1, 0.86, 0.12, tint([0xc8b48a, 0x8a8a7a, 0x5a4a3a][i % 3])); K.box(tu, 22, 1.8, 3.3, 0.95, 0.08, tint(0x1a1a1a));
          for (const pu of [-1.1, 0.4]) { const pl = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.45, 5), tint(0x2a8a3a)); K.add(pl, tu + pu, 22.2, 1.14); }
          const tk = K.box(tu, 22, 0.8, 3.2, 0.9, 1.0, tankM); tk.userData.dyn = true; K.plane(tu, 21.6, 1.3, 3.1, 0.96, M('tankback', () => new THREE.MeshBasicMaterial({ map: canvasTex(64, 32, (g, w, hh) => { const gr = g.createLinearGradient(0, 0, 0, hh); gr.addColorStop(0, '#6ad0f0'); gr.addColorStop(1, '#1a5a8a'); g.fillStyle = gr; g.fillRect(0, 0, w, hh); }, false) })), Math.PI);
          for (let f = 0; f < 4; f++) { const fc = basic([0xff8a1a, 0xffe81a, 0xff3a8a, 0xffffff, 0xff5a1a, 0x5af0ff][(i * 2 + f) % 6]), fish = new THREE.Mesh(new THREE.SphereGeometry(0.1, 6, 4), fc); fish.scale.set(1.25, 0.6, 0.3); const ft = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.1, 4), fc); ft.rotation.z = Math.PI / 2; ft.position.x = -0.15; ft.scale.set(1, 1, 0.4); fish.add(ft); fish.userData.dyn = true; fish.userData.m34a = true; K.add(fish, tu, 22, 1.2); const ph = i * 1.9 + f * 2.3, sp = 0.45 + ((i + f) % 4) * 0.15, hz = 1.02 + f * 0.17;
            m.anim.push((t) => { if (!near(126, 26)) return; const s = Math.sin(t * sp + ph), [x, y] = K.world(tu + s * 1.35, 22 + Math.sin(t * sp * 1.7 + ph) * 0.25); fish.position.set(x, K.z(hz + Math.sin(t * 1.3 + ph) * 0.06), -y); fish.rotation.y = Math.cos(t * sp + ph) > 0 ? 0 : Math.PI; }); } }
        for (let i = 0; i < 4; i++) { const cu = 118 + i * 5; K.box(cu, 33.5, 0, 0.9, 0.9, 1.0, tint(0x6a6e72), { c: 'solid', top: true }); K.box(cu, 33.5, 1.0, 0.86, 0.86, 0.03, tint(0xd8c890)); K.cyl(cu, 33.5, 1.0, 0.42, 0.85, wireMat(), { seg: 10 }); K.cyl(cu, 33.5, 1.85, 0.42, 0.04, tint(0xc8c8c0), { r2: 0.05 }); K.box(cu, 33.5, 1.35, 0.7, 0.025, 0.025, tint(0x8a5a2a));
          for (let b = 0; b < 2; b++) { const bird = new THREE.Group(), col2 = [0x5ac83a, 0x3a8ae8, 0xe8d81a, 0x8ae8c8][(i + b) % 4]; bird.userData.dyn = true; bird.userData.m34a = true;   // m36: ~1.8× body, MeshBasic so they read at mid range
            const bd = new THREE.Mesh(new THREE.SphereGeometry(0.13, 7, 5), basic(col2)); bd.scale.set(1.5, 1, 1); bird.add(bd); const bk = new THREE.Mesh(new THREE.ConeGeometry(0.03, 0.09, 4), basic(0xe8a01a)); bk.rotation.z = -Math.PI / 2; bk.position.set(0.22, 0.07, 0); bird.add(bk);
            for (const z of [-0.1, 0.1]) { const wg = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.08, 0.02), basic(col2 === 0xe8d81a ? 0x8ac83a : 0x1a3a6a)); wg.position.set(-0.03, 0.02, z); bird.add(wg); }
            const hd = new THREE.Mesh(new THREE.SphereGeometry(0.07, 6, 4), basic(0xf0f0e0)); hd.position.set(0.12, 0.08, 0); bird.add(hd); const tl = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.025, 0.05), basic(col2)); tl.position.set(-0.18, -0.02, 0); bird.add(tl);
            K.add(bird, cu - 0.22 + b * 0.44, 33.5, 1.48); const ph = i * 2.1 + b * 3.3;
            m.anim.push((t) => { if (!near(126, 30)) return; const hop = Math.max(0, Math.sin(t * 2.2 + ph)), off = Math.sin(t * 0.7 + ph) * 0.12, [x, y] = K.world(cu - 0.22 + b * 0.44 + off, 33.5); bird.position.set(x, K.z(1.48 + (hop > 0.85 ? (hop - 0.85) * 1.4 : 0)), -y); bird.rotation.y = Math.cos(t * 0.7 + ph) > 0 ? 0 : Math.PI; hd.rotation.z = Math.sin(t * 9 + ph) * 0.3; }); } }
        K.box(138.7, 30, 0, 1.0, 11, 0.9, tint(0x6a5a4a), { c: 'solid', top: true });
        for (const tv of [26, 30, 34]) { K.box(138.7, tv, 0.9, 0.76, 2.56, 0.05, tint(0xd8c890)); const gt = K.box(138.7, tv, 0.9, 0.8, 2.6, 0.5, tankM); gt.userData.dyn = true; K.box(138.7, tv + 0.9, 0.95, 0.3, 0.3, 0.16, tint(0xc84a8a));
          const wh = new THREE.Mesh(new THREE.TorusGeometry(0.14, 0.014, 4, 12), tint(0xd8d8d0)); wh.userData.dyn = true; wh.add(new THREE.Mesh(new THREE.BoxGeometry(0.27, 0.012, 0.012), tint(0xa8a8a0))); K.add(wh, 138.7, tv - 0.8, 1.1, Math.PI / 2);
          const hs = []; for (let k = 0; k < 2; k++) { const hm = new THREE.Mesh(new THREE.SphereGeometry(0.05, 6, 4), tint([0xc89a5a, 0xf0ece0, 0x8a6a4a][(tv + k) % 3])); hm.scale.set(1, 0.7, 1.4); hm.userData.dyn = true; hm.userData.m34a = true; for (const z of [-0.025, 0.025]) { const er = new THREE.Mesh(new THREE.SphereGeometry(0.018, 5, 3), tint(0xe8a8a8)); er.position.set(z, 0.04, 0.035); hm.add(er); } K.add(hm, 138.7, tv, 0.98); hs.push(hm); }
          m.anim.push((t, dt) => { if (!near(138, 30)) return; wh.rotation.x += dt * 5; hs.forEach((hm, k) => { const ph = tv + k * 2.7, [x, y] = K.world(138.7 + Math.sin(t * 0.9 + ph) * 0.22, tv + Math.sin(t * 0.6 + ph) * 0.9); hm.position.set(x, K.z(0.98), -y); hm.rotation.y = Math.cos(t * 0.6 + ph) > 0 ? 0 : Math.PI; }); }); }
        const pup = (u, v, c, sp) => { const g2 = new THREE.Group(), M1 = tint(c), M2 = tint(0x2a1a12); const sp2 = (r, sx, sy, sz, x, y, z, mt, par = g2) => { const o = new THREE.Mesh(new THREE.SphereGeometry(r, 8, 6), mt); o.scale.set(sx, sy, sz); o.position.set(x, y, z); par.add(o); return o; }; g2.userData.m34a = true;   // m34: rounded low-poly pup (body, head, snout, nose, floppy ears, legs, tail)
          sp2(0.12, 1.5, 0.85, 0.85, 0, 0.21, 0, M1); const hd = new THREE.Group(); hd.position.set(0.19, 0.3, 0); g2.add(hd); sp2(0.085, 1, 1, 1, 0, 0, 0, M1, hd); sp2(0.045, 1.3, 0.8, 0.9, 0.08, -0.02, 0, M1, hd); sp2(0.016, 1, 1, 1, 0.13, -0.01, 0, M2, hd); for (const z of [-0.06, 0.06]) { const er = sp2(0.04, 0.5, 1.2, 0.35, -0.01, 0.0, z, M2, hd); er.rotation.x = z > 0 ? 0.4 : -0.4; } for (const z of [-0.035, 0.035]) sp2(0.012, 1, 1, 1, 0.07, 0.03, z, M2, hd);
          for (const [x, z] of [[0.11, 0.055], [0.11, -0.055], [-0.11, 0.055], [-0.11, -0.055]]) { const lg = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.022, 0.15, 5), M1); lg.position.set(x, 0.075, z); g2.add(lg); }
          const tl = new THREE.Group(); tl.position.set(-0.17, 0.26, 0); g2.add(tl); { const tc = new THREE.Mesh(new THREE.ConeGeometry(0.02, 0.13, 5), M1); tc.rotation.z = Math.PI / 2 + 0.6; tc.position.x = -0.05; tl.add(tc); } K.add(g2, u, v, 0.06); const ph = u * 1.3 + v;
          m.anim.push((t) => { if (!near(126, 40, 30)) return; tl.rotation.y = Math.sin(t * 14 + ph) * 0.7; const wan = Math.sin(t * sp + ph), [x, y] = K.world(u + wan * 1.4, v + Math.sin(t * sp * 0.7 + ph) * 0.5); g2.position.set(x, K.z(0.06 + Math.abs(Math.sin(t * 7 + ph)) * 0.04), -y); g2.rotation.y = Math.cos(t * sp + ph) > 0 ? 0 : Math.PI; hd.rotation.z = Math.sin(t * 2 + ph) * 0.2; }); };
        for (const [a, b] of [[113.2, 120.4], [131.6, 138.8]]) { K.box((a + b) / 2, 40, 0, b - a, 2.4, 0.04, tint(0xd8c890)); h.W(a, 38.8, b, 38.8, 0.6, tint(0xf0ece0), { t: 0.08 }); h.W(a, 38.8, a, 41.4, 0.6, tint(0xf0ece0), { t: 0.08 }); h.W(b, 38.8, b, 41.4, 0.6, tint(0xf0ece0), { t: 0.08 });
          K.plane((a + b) / 2, 38.76, 0.85, 3.0, 0.36, signMat('PUPPIES', 'ask about adopting', '#e8701a', '#ffffff', 'pups'), Math.PI); }
        [[115, 40, 0xc8a05a, 0.5], [118.5, 40.3, 0x2a2a2a, 0.65], [116.5, 39.6, 0xf0ece0, 0.4], [134, 40, 0x8a5a3a, 0.55], [137, 40.2, 0xe8d8b0, 0.45], [135.5, 39.7, 0x4a3a2a, 0.6]].forEach(([u, v, c, s]) => pup(u, v, c, s));
        K.box(113.0, 29, 0, 0.8, 14, 1.8, tint(0xd8d4cc), { c: 'solid' }); for (let i = 0; i < 7; i++) K.plane(113.412, 23 + i * 2, 0.92, 2, 1.5, prodMat('pet', i % 3), Math.PI / 2);
        for (const [u, v, t1, t2, k] of [[126, 26.5, 'AQUARIUM', 'fresh & salt water', 'aq'], [126, 32.5, 'BIRDS · SMALL ANIMALS', 'budgies · hamsters', 'bd'], [126, 37.5, 'PUPPIES', 'in the windows', 'pp']]) { K.box(u, v, 3.0, 2.6, 0.06, 0.56, tint(0x2a2a2a)); K.plane(u, v + 0.035, 3.28, 2.5, 0.5, signMat(t1, t2, '#e8701a', '#ffffff', 'pet' + k), Math.PI); }
        // security / mall office (safe room)
        K.floor(96, 26, 106, 42, 0.005, vinyl('#b8bcc0'), 2); h.hall(96, 26, 106, 42, 3.2, { noFloor: true }); h.W(96, 26, 106, 26, 3.2, wallM('#a8aca8')); h.W(96, 42, 99.4, 42, 3.2); h.W(102.6, 42, 106, 42, 3.2); h.W(96, 42, 106, 42, Hc - 3.2, null, { z0: 3.2, c: false });
        K.plane(101, 42.16, 2.8, 2.6, 0.4, signMat('MALL OFFICE', 'security', '#1a2a4a'), Math.PI); K.box(101, 28, 0, 4, 1.1, 0.85, tint(0x5a5a5e), { c: 'solid', top: true });
        window.__LOOTQ?.push({ kind: 'desk', x: K.world(101, 28)[0], y: K.world(101, 28)[1], z: K.z(0), name: 'Mall office desk' }); window.__LOOTQ?.push({ kind: 'cabinet', x: K.world(105.4, 34)[0], y: K.world(105.4, 34)[1], z: K.z(0), name: 'First aid cabinet' }); window.__LOOTQ?.push({ kind: 'locker', x: K.world(96.6, 34)[0], y: K.world(96.6, 34)[1], z: K.z(0), name: 'Security lockers' });
        // FOOD COURT (1994, old Safeway space)
        K.floor(76, 58, 110, 86, 0, terrazzo('#d4c8b0'), 4); h.hall(76, 58, 110, 86, 7.0, { sky: true, skyW: 8, skyH: 2.0, noFloor: true, shaftStep: 7, clr: '#5e574c', capEnds: true, shaftW: 0.4, shaftM: 9, shaftTilt: 0.1, ceilM: fcCeil() }); const fcw = wallM('#8a7c68'); h.W(76, 74, 76, 86, 7.0, fcw); h.W(110, 74, 110, 86, 7.0, fcw); h.W(76, 58, 76, 74, 3.4, fcw, { z0: 3.6, c: false }); h.W(110, 58, 110, 74, 3.4, fcw, { z0: 3.6, c: false }); h.W(76, 86, 110, 86, 7.0, fcw); h.W(76, 58, 110, 58, 7.0 - Hc, null, { z0: Hc, c: false });
        [['TOM HORTONS', 'always fresh', '#8a1a1a'], ['TACO TIMID', 'mexi-fries', '#3a7a2a'], ['MUNCHU WOK', 'chinese food', '#c8401a'], ['B&W', 'burger family', '#e8701a']].forEach(([n, s, bg], i) => { const u0 = 76 + i * 8.5, oc = u0 + 4.25; h.W(u0, 86, u0, 78, 3.4); h.ledgeBox(oc, 78.6, 7.4, 1.0, 1.05, tint(0xc8c0b0), { ends: false }); K.box(oc, 83, 0, 7.8, 1.0, 1.0, tint(0x9a9a9a), { c: 'solid' }); K.plane(oc, 77.9, 3.9, 7.8, 1.45, signMat(n, s, bg), 0); window.__LOOTQ?.push({ kind: 'fridge', x: K.world(oc + 2.5, 83.8)[0], y: K.world(oc + 2.5, 83.8)[1], z: K.z(0), name: n + ' fridge' }); });
        for (let i = 0; i < 4; i++) for (let k = 0; k < 2; k++) { const u = 81 + i * 8, v = 64 + k * 6; K.cyl(u, v, 0, 0.06, 0.72, tint(0x4a4a4c)); K.cyl(u, v, 0.72, 0.6, 0.04, tint(0xe8e2d4)); col.addCircle(...K.world(u, v), 0.6, { zTop: K.z(0.76), kind: 'prop' }); m.chairs ??= []; m.chairs.push([u + 0.95, v, Math.PI], [u - 0.95, v, 0]); }
        h.fountain(118, 50, 2.8); h.planter(46, 50, 7, 1.6); h.planter(140, 50, 5, 1.6); h.kiosk(70, 50, 'SUNGLASS HUTCH', 'shades', 0x1a1a1a); h.kiosk(95, 50, 'PRETZEL FAKER', 'hot · twisted', 0xc8801a);
        m.junk = [['Trash Can', 36, 43.2], ['Trash Can', 132, 56.8], ['Park Bench', 58, 56.6, Math.PI], ['Park Bench', 104, 43.4, 0], ['Potted Plant', 88, 56.7], ['Potted Plant', 144, 43.3], ['Shopping Cart', 34, 54], ['Shopping Cart', 146, 46]];
        return { spawn: [64, 68, -Math.PI / 2, 0], exits: [
          ...(hub ? [{ u: 64, v: 70.8, label: 'Route 22 bus', sub: 'BACK TO THE BUS CREW HUB', noLeaf: true }] : []),
          { u: 118, v: 70.8, label: 'Laurier Drive', sub: 'TO LAURIER DR', noLeaf: true, to: confedStreet[0].to },
          { u: 13.2, v: 50, label: 'Confederation Drive', sub: 'TO CONFEDERATION DR', noLeaf: true, to: confedStreet[1].to },
          { u: 90, v: 13.2, label: 'Parking lot (south)', sub: 'TOWARD 22ND ST W', noLeaf: true, to: confedStreet[2].to }
        ] };
      },
      after(m, K, h) {
        for (const pts of m.grinds) window.__addGrind?.('rail_abs', pts.map(([u, v, z]) => [...K.world(u, v), K.z(z)]));
        placeAll(m, K);
        voice('dale', 'Dale (Sport Mart)', 150, 'square', 880);
        const D0 = K.world(100, 34), sm = K.world(52, 64), pl = K.world(126, 30);
        h.npc({ coat: 0x6a4a2a, hairc: 0x3a2a1a, backpack: false }, 103.5, 38, Math.PI, { line: ["Rode Route 22 out here to return a toaster. A toaster.", "The Bus Crew'll come back. They always come back. ...They do, right?"] });
        quest(m, { id: 'mq_confed_petland', giver: 'Dale', title: 'Dale — Closing-Out Sale', start: D0, startZ: K.z(0), npcAt: [D0[0], D0[1], Math.PI / 2], look: { coat: 0x1a3a8a, pants: 0x2a2a2a, hairc: 0x8a6a3a, hatc: 0xc81e1e },
          briefing: [['dale', "Dale. Sport Mart, assistant manager. We're closing in two years anyway — corporate. Didn't figure it'd go like this."], ['dale', "Grab a stick off my wall. Then Petlandia. The puppies are still in there and so are the... staff."], ['player', "Puppies."], ['dale', "PUPPIES."]],
          debrief: [['dale', "You let them out? Good. Good. They'll do better out there than us. Keep the stick, and the float."]],
          objectives: [reach('Grab a stick at Sport Mart', sm[0], sm[1], 3.0, null, () => MS.give('Hockey Stick')), clear('Clear Petlandia', Array.from({ length: 7 }, (_, i) => [pl[0] - 9 + (i % 4) * 6, pl[1] - 4 + Math.floor(i / 4) * 7])), reach('Back to Dale in the mall office', D0[0], D0[1] + 1.5, 2.5)],
          onComplete() { cash(260, 'the Sport Mart float'); MS.give('Baseball Bat'); } });
      } });

  dressConfedStreet(scene, ground, col, confedStreet);
  dressRiversdale20th(scene, ground, col);   // m47: Riversdale 20th St W storefronts, awnings, signs
  try { dressMidtownStreet(scene, ground, col); } catch (e) { console.warn('m63 midtown exterior', e); }   // m63: Midtown Plaza 1st Ave station front, Tower, the Bay, Sears
  try { dressMarketStreet(scene, ground, col); } catch (e) { console.warn('m64 market exterior', e); }
  try { dressLawsonStreet(scene, ground, col); } catch (e) { console.warn('m65 lawson exterior', e); }
  try { dressCentreStreet(scene, ground, col); } catch (e) { console.warn('m65 centre exterior', e); }   // m64: Market Mall Preston front, Safeweigh, Zellers, terminal, pylon
  try { dressDowntownLandmarks(scene, ground, col); } catch (e) { console.warn('m67 downtown landmarks', e); }

  // QA hooks
  api.goto = (id, at) => { const m = malls.find(q => q.spec.id === id); if (m) INT.swapIn(m.def, at); };
  return { update, api };
}
