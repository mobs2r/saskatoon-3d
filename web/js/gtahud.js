// GTA-inspired HUD (early-2000s vibe, original layout/art): top-right clock, weapon icon (both slots, active highlighted) with
// clip-reserve ammo, health + armor bars and a bottle-cap counter (m24: caps are the currency) in a clean display font (Questrial, SIL OFL).
// Bottom-left radar (rotating minimap with waypoint blip), area-name pop-ups on entering a neighbourhood, and the M pause map.
// Weapon icons: game-icons.net (CC BY 3.0: Lorc, Delapouite, John Colburn, Skoll, Sbed), recoloured white with an outline + drop shadow.
import { zoneAt, CAMP } from './life.js';
import { TOM_SITES, tomAt } from './tomhortons.js';
import { GUNS, wearOf, condJam, isUnique, PROPS } from './weapons.js';

// ---------- weapons + ammo ----------
const WT = [
  [/frost/i, 'frost', 'rifle', 5, 15],   // Frost's Rifle: Peter Frost's scoped bolt-action (unique reward) — 5-round internal mag, scarce reserve
  [/skate/i, 'board', 'skateboard'], [/sword/i, 'melee', 'sword'], [/hockey/i, 'melee', 'hockey'], [/bat\b/i, 'melee', 'baseball-bat'], [/crowbar/i, 'melee', 'crowbar'], [/machete/i, 'melee', 'machete'],
  [/revolver|magnum/i, 'revolver', 'revolver', 6, 36], [/uzi|smg|mac-?10/i, 'smg', 'uzi', 32, 128], [/lmg|machine/i, 'lmg', 'machine-gun', 100, 200],
  [/\bAR\b|ak|assault|carbine/i, 'ar', 'ak47', 30, 120], [/rifle|\.30|hunting/i, 'rifle', 'rifle', 5, 30], [/shotgun|sawed/i, 'shotgun', 'sawed-off-shotgun', 2, 24],
  [/pistol|9mm|glock|\.22/i, 'pistol', 'pistol-gun', 12, 96],
];
// melee held models (playerfx makeGun) by name
const MELEE_MODEL = [[/sword/i, 'sword'], [/hockey/i, 'hockey'], [/bat\b/i, 'bat'], [/crowbar/i, 'crowbar'], [/machete/i, 'machete'], [/golf/i, 'golf']];
export function weaponOf(name) { if (!name) return null;
  const pr = PROPS[name]; if (pr) return { name, key: 'melee', icon: pr.icon, model: pr.key, prop: true, heavy: !!pr.heavy };
  const g = GUNS[name]; if (g) return { name, key: g.cal, icon: g.icon, clip: g.clip, res: g.cal === 'frost' ? 15 : g.clip * 3, model: g.model, big: !!g.big, auto: !!g.auto, dmg: g.dmg, spr: g.spr, long: !!g.long, silent: !!g.silent };
  for (const [re, key, icon, clip, res] of WT) if (re.test(name)) { const m = key === 'melee' ? (MELEE_MODEL.find(([r]) => r.test(name)) || [0, 'hockey'])[1] : key; return { name, key, icon, clip, res, model: m, big: /shotgun|rifle|frost|lmg|ar/.test(key) }; } return { name, key: 'misc', icon: 'pistol-gun', clip: 12, res: 60 }; }
// the gun you shoot with; with no gun in either slot you fall back on Walt's .22 (bottomless reserve so missions never soft-lock)
export function weaponInfo(P) {
  const W = weaponOf(P.weapon()) || { name: "Walt's .22", key: '22', icon: 'pistol-gun', clip: 10, res: Infinity };
  P.ammo ??= {}; const a = P.ammo[W.key] ??= { clip: W.clip || 0, res: W.res ?? 0 }; if (W.clip && a.clip > W.clip) { if (a.res !== Infinity) a.res += a.clip - W.clip; a.clip = W.clip; } return { ...W, ammo: a };
}
// t367u CONDITION (Fallout): every weapon instance has 0-100 %. The two loadout slots keep theirs in P.cond (saved as SV.lc);
// bag copies live in SV.wpn [{n, c}] (inventory.js). Uniques wear slowly and are repaired for cash at a vendor.
export function heldSlot(P) { const a = P.loadout[P.activeSlot]; return a && !/skateboard/i.test(a) ? P.activeSlot : (P.activeSlot === 'primary' ? 'secondary' : 'primary'); }
export function heldCond(P) { const n = P.weapon(); if (!n) return 100; P.cond ??= {}; const s = heldSlot(P); return P.cond[s] ??= 100; }
export function wearHeld(P, k = 1, pop) { const n = P.weapon(); if (!n) return; P.cond ??= {}; const s = heldSlot(P), c0 = P.cond[s] ?? 100, c = Math.max(0, c0 - wearOf(n) * k);
  P.cond[s] = c; const SV = window.__MS?.S; if (SV) SV.lc = { ...P.cond };
  if (c <= 0 && c0 > 0 && PROPS[n]) { window.__PROPS?.broke(P, s, n); return; }   // m27: junk doesn't get repaired, it breaks apart
  if (c <= 0 && c0 > 0) { (pop || ((t, cl) => window.__MS?.pop(t, cl)))(`${n} BROKE — repair it with a duplicate (Tab)${isUnique(n) ? ' or pay a vendor' : ''}`, '#ff5040'); window.__sfxBreak?.(); }
  else if (c < 25 && c0 >= 25) (pop || ((t, cl) => window.__MS?.pop(t, cl)))(`${n} is falling apart (${Math.round(c)}%)`, '#ff9040'); }
window.__heldCond = heldCond; window.__wearHeld = wearHeld;
// called by missions.fire for ranged shots: returns false when it can't fire (reloading / empty)
export function useRound(P, pop) {
  const W = weaponInfo(P); if (!W.clip) return true; const a = W.ammo, t = performance.now();
  if (P.reloadUntil > t) return false;
  if (a.clip <= 0) { if (a.res > 0) { const n = Math.min(W.clip, a.res); a.res -= n; a.clip = n; P.reloadUntil = t + 1100 * (window.__CRIP?.reloadK() || 1); pop('Reloading…', '#ffd040'); } else pop('Out of ammo — loot zombies for rounds', '#ff9040'); return false; }
  const c = heldCond(P); if (P.weapon() && c <= 0) { pop(`${P.weapon()} is broken`, '#ff5040'); window.__sfxClick?.(); return false; }
  if (P.weapon() && Math.random() < condJam(c)) { P.reloadUntil = t + 900; pop('JAMMED — clearing…', '#ff9040'); window.__sfxClick?.(); window.__JAMS = (window.__JAMS || 0) + 1; return false; }
  if (P.weapon()) wearHeld(P, 1, pop);
  if (W.key === 'frost') { if (P.boltUntil > t) return false; P.boltUntil = t + 1350 * (window.__CRIP?.reloadK() || 1); setTimeout(() => window.__sfxBolt?.(), 420); }   // slow bolt cycling
  a.clip--; return true;
}
window.__weaponInfo = weaponInfo; window.__weaponOf = weaponOf;

const AREAS = (S) => {
  // named segments for nearest-street lookup (bridges first so the deck wins over streets below)
  const segs = [], add = (n, pts, pri) => { for (let i = 0; i < pts.length - 1; i++) segs.push([n, pts[i][0], pts[i][1], pts[i + 1][0], pts[i + 1][1], pri]); };
  for (const b of S.bridges || []) if (b.n && !/Freeway|Trail|Landing/.test(b.n)) add(b.n.replace(' (1907)', ''), b.pts, 1);
  for (const r of S.roads || []) if (r.n && r.k !== 'footway' && r.k !== 'path') add(r.n, r.pts, 0);
  const near = (x, y) => { let best = null, bd = 1e9; for (const [n, ax, ay, bx, by, pri] of segs) { if (Math.abs(ax - x) > 80 && Math.abs(bx - x) > 80) continue; const dx = bx - ax, dy = by - ay, L = dx * dx + dy * dy || 1; let t = ((x - ax) * dx + (y - ay) * dy) / L; t = Math.max(0, Math.min(1, t)); const d = Math.hypot(x - ax - dx * t, y - ay - dy * t) - (pri ? 8 : 0); if (d < bd) { bd = d; best = n; } } return bd < 45 ? best : null; };
  const hood = (x, y) => { for (const [n, polys] of Object.entries(S.hoods || {})) for (const poly of polys) if (inPoly(x, y, poly)) return n; return null; };
  return (x, y, z = 0) => {
    if (tomAt(x, y, 25)) return "Vlad Norton's";
    if (Math.hypot(x + 458, y - 300) < 28) return 'The Penthouse';
    if (Math.hypot(x + 712, y + 862) < 22) return 'Pelican Market';
    if (x > -615 && x < -570 && y > 595 && y < 820 && z > 15.2) return 'Kestrel Base — Buckwold Bridge';
    if (x > -660 && x < -556 && y > 425 && y < 470) return '11th St E Tunnel';
    if (zoneAt(x, y) === 'camp' && Math.hypot(x + 452, y - 300) > 70) return 'Lane Watch Camp';
    if (S._bwcx && y > -36 && y < 540 && Math.abs(x - S._bwcx(y)) < 15.5) return 'Broadway';   // on Broadway (not the cross street it happens to be nearest)
    const n = near(x, y); if (n) return n;
    return hood(x, y);
  };
};
function inPoly(x, y, P) { let c = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) { const [xi, yi] = P[i], [xj, yj] = P[j]; if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) c = !c; } return c; }

const CSS = `
@font-face{font-family:'Questrial';src:url(fonts/Questrial-Regular.ttf) format('truetype');font-display:block}
#gta{position:fixed;top:14px;right:18px;z-index:21;display:flex;gap:12px;align-items:flex-start;pointer-events:none;font-family:Questrial,sans-serif;letter-spacing:1px}
#gta .wep{width:92px;height:92px;border-radius:50%;background:radial-gradient(#3a4048,#14171b 72%);border:3px solid #0a0a0a;box-shadow:0 0 0 2px #8a929c inset;position:relative}
#gta .wep img.a{position:absolute;left:14px;top:10px;width:64px;height:64px;filter:drop-shadow(0 0 1px #000) drop-shadow(0 0 1px #000) drop-shadow(2px 2px 0 rgba(0,0,0,.7))}
#gta .wep img.b{position:absolute;right:-14px;bottom:-6px;width:34px;height:34px;opacity:.55;background:#14171b;border-radius:50%;border:2px solid #0a0a0a;padding:3px;filter:drop-shadow(0 0 1px #000)}
#gta .ammo{position:absolute;left:0;right:0;bottom:4px;text-align:center;font-size:15px;color:#fff;-webkit-text-stroke:1px #000;text-shadow:1px 1px 0 #000}
#gta .col{display:flex;flex-direction:column;align-items:flex-end;gap:4px}
#gta .clock{font-size:34px;line-height:1;color:#f2f2f2;-webkit-text-stroke:1.5px #000;text-shadow:2px 2px 0 #000}
#gta .bar{width:150px;height:13px;border:2px solid #000;background:#000;position:relative}
#gta .bar i{position:absolute;inset:0;right:auto}#gta .bar.hp{background:#4a1010}#gta .bar.hp i{background:linear-gradient(#e8383a,#a81c1e)}
#gta .bar.ar{background:#2a3036}#gta .bar.ar i{background:linear-gradient(#e8eef4,#9aa6b0)}
#gta .money{font-size:32px;line-height:1;color:#e8c858;-webkit-text-stroke:1.5px #2a1e06;text-shadow:2px 2px 0 #000;display:flex;align-items:center;justify-content:flex-end;gap:6px}#gta .money .cap{width:30px;height:30px;filter:drop-shadow(2px 2px 0 #000)}
#gta .sub{font:bold 12px Questrial,sans-serif;color:#e8e0c8;text-shadow:1px 1px 0 #000}
#garea{position:fixed;right:30px;bottom:96px;z-index:21;font:48px Questrial,sans-serif;color:#e8e6de;-webkit-text-stroke:2px #000;text-shadow:3px 3px 0 #000;letter-spacing:2px;opacity:0;transition:opacity .6s;pointer-events:none}
#speedo #spd{font-family:Questrial,sans-serif!important;letter-spacing:2px;-webkit-text-stroke:1.5px #000}#speedo small{font-family:Questrial,sans-serif;font-size:16px!important;-webkit-text-stroke:.6px #000}
#combo,#mult{font-family:Questrial,sans-serif!important;letter-spacing:2px;-webkit-text-stroke:1px #000}#combo{font-size:26px!important}
#radar{position:fixed;left:22px;bottom:22px;width:150px;height:150px;border-radius:50%;z-index:20;border:3px solid #0a0a0a;box-shadow:0 0 0 2px #8a929c;pointer-events:none;overflow:hidden}
#life{left:190px!important;bottom:26px!important}
#gmap{display:none;position:fixed;inset:0;z-index:60;background:#0b0f14;cursor:grab}#gmap canvas{position:absolute;inset:0}
#gmap .leg{position:absolute;right:20px;bottom:20px;background:rgba(10,12,14,.85);border:2px solid #000;box-shadow:0 0 0 2px #8a929c;padding:10px 14px;font:14px Questrial,sans-serif;color:#e8e0c8;line-height:1.7}
#gmap .leg b{display:inline-block;width:14px;height:14px;border:1px solid #000;vertical-align:middle;margin-right:6px}
#gmap .ttl{position:absolute;left:24px;top:16px;font:44px Questrial,sans-serif;color:#e8e6de;-webkit-text-stroke:2px #000;text-shadow:3px 3px 0 #000;letter-spacing:2px}
#gmap .hint{position:absolute;left:24px;bottom:18px;font:13px Questrial,sans-serif;color:#c8c0a8}
body.clean #gta,body.clean #garea,body.clean #radar{display:none!important}
`;

export function makeGtaHud({ S, player, life, missions, PH, DAY, ui, camera }) {
  const st = document.createElement('style'); st.textContent = CSS; document.head.appendChild(st);
  const el = document.createElement('div'); el.id = 'gta';
  el.innerHTML = `<div class="wep"><img class="a"><img class="b"><div class="ammo"></div></div><div class="col"><div class="clock">00:00</div><div class="bar hp"><i></i></div><div class="bar ar"><i></i></div><div class="money"><svg class="cap" viewBox="0 0 40 40"><path d="M39.0,20.0 L36.3,22.5 L38.2,25.6 L34.9,27.2 L35.7,30.7 L32.1,31.2 L31.8,34.9 L28.3,34.3 L26.9,37.7 L23.7,36.1 L21.4,38.9 L18.8,36.5 L15.8,38.5 L14.0,35.4 L10.5,36.5 L9.7,32.9 L6.1,32.9 L6.4,29.3 L2.9,28.2 L4.2,24.9 L1.2,22.8 L3.5,20.0 L1.2,17.2 L4.2,15.1 L2.9,11.8 L6.4,10.7 L6.1,7.1 L9.7,7.1 L10.5,3.5 L14.0,4.6 L15.8,1.5 L18.8,3.5 L21.4,1.1 L23.7,3.9 L26.9,2.3 L28.2,5.7 L31.8,5.1 L32.1,8.8 L35.7,9.3 L34.9,12.8 L38.2,14.4 L36.3,17.5Z" fill="#c9a43a" stroke="#2a1e06" stroke-width="2"/><circle cx="20" cy="20" r="12" fill="#e8c858" stroke="#8a6a1a" stroke-width="1.5"/><circle cx="16" cy="16" r="3" fill="#fff6c8" opacity=".7"/></svg><b>000000</b></div><div class="sub"></div></div>`;
  document.body.appendChild(el);
  const area = document.createElement('div'); area.id = 'garea'; document.body.appendChild(area); { const st = document.createElement('style'); st.textContent = 'body.dtrans #garea{opacity:0!important;transition:none}'; document.head.appendChild(st); }   // m34: the street caption hides while a door plays (the door shows its own title)
  const $ = (q) => el.querySelector(q), imgA = $('.wep img.a'), imgB = $('.wep img.b');
  const areaOf = AREAS(S); let lastArea = null, areaT = 0;

  // ---------- pre-rendered map (1 px = 1.5 m) ----------
  const [rx0, ry0, rx1, ry1] = S.meta.region, MPP = 1.5, MW = Math.ceil((rx1 - rx0) / MPP), MH = Math.ceil((ry1 - ry0) / MPP);
  const map = document.createElement('canvas'); map.width = MW; map.height = MH; const g = map.getContext('2d');
  const mx = (x) => (x - rx0) / MPP, my = (y) => (ry1 - y) / MPP;
  const path = (pts, close) => { g.beginPath(); pts.forEach((p, i) => i ? g.lineTo(mx(p[0]), my(p[1])) : g.moveTo(mx(p[0]), my(p[1]))); if (close) g.closePath(); };
  g.fillStyle = '#7d8a72'; g.fillRect(0, 0, MW, MH);                                       // land (dormant grass)
  for (const w of S.water || []) { g.fillStyle = '#2c4a66'; path(w.o, true); g.fill(); for (const h of w.i || []) { g.fillStyle = '#7d8a72'; path(h, true); g.fill(); } }
  g.lineCap = g.lineJoin = 'round';
  const rc = { motorway: '#e8c860', trunk: '#e8c860', primary: '#f0e0a0', secondary: '#f0e8c0', footway: '#b8b0a0', path: '#b8b0a0', cycleway: '#b8b0a0', service: '#d8d4cc' };
  for (const r of S.roads || []) { const foot = /foot|path|cycle|steps/.test(r.k); g.strokeStyle = '#2a2a2a'; g.lineWidth = Math.max(1, (r.w || 6) / MPP + 1.5); if (!foot) { path(r.pts); g.stroke(); } g.strokeStyle = rc[r.k] || '#e8e6e0'; g.lineWidth = Math.max(foot ? 0.8 : 1, (foot ? 2 : r.w || 6) / MPP); path(r.pts); g.stroke(); }
  for (const b of S.bridges || []) { g.strokeStyle = '#1a1a1a'; g.lineWidth = (b.w || 10) / MPP + 2; path(b.pts); g.stroke(); g.strokeStyle = '#c8c4bc'; g.lineWidth = (b.w || 10) / MPP; path(b.pts); g.stroke(); }
  g.fillStyle = '#5a5650'; for (const b of S.buildings || []) { if (!b.f) continue; path(b.f, true); g.fill(); }
  // zombie-density tint inside the playable area, grey hatch outside it (un-mapped)
  const pw = S.play?.walls?.[0];
  if (pw) { g.save(); path(pw, true); g.clip(); const ZC = { camp: 'rgba(80,220,90,0.22)', sparse: 'rgba(240,200,60,0.16)', heavy: 'rgba(230,50,40,0.20)' };
    for (let x = rx0; x < rx1; x += 24) for (let y = ry0; y < ry1; y += 24) { g.fillStyle = ZC[zoneAt(x + 12, y + 12)]; g.fillRect(mx(x), my(y + 24), 24 / MPP + 0.5, 24 / MPP + 0.5); }
    g.restore(); g.save(); g.beginPath(); g.rect(0, 0, MW, MH); pw.forEach((p, i) => i ? g.lineTo(mx(p[0]), my(p[1])) : g.moveTo(mx(p[0]), my(p[1]))); g.closePath(); g.fillStyle = 'rgba(40,42,46,0.72)'; g.fill('evenodd');
    g.strokeStyle = 'rgba(255,255,255,0.05)'; g.lineWidth = 6; for (let k = -MH; k < MW; k += 26) { g.beginPath(); g.moveTo(k, 0); g.lineTo(k + MH, MH); g.stroke(); } g.restore(); }
  g.font = 'bold 22px Questrial,sans-serif'; g.textAlign = 'center'; g.fillStyle = 'rgba(255,255,255,0.75)'; g.strokeStyle = '#000'; g.lineWidth = 3;
  for (const [n, polys] of Object.entries(S.hoods || {})) { const P = polys[0]; let cx = 0, cy = 0; P.forEach(p => { cx += p[0]; cy += p[1]; }); cx /= P.length; cy /= P.length; g.strokeText(n.toUpperCase(), mx(cx), my(cy)); g.fillText(n.toUpperCase(), mx(cx), my(cy)); }

  // ---------- M7: east-side layer (the old map only covers S.meta.region, so the east was a blank grey disc) ----------
  // 4 m/px canvas over the east LiDAR grid: land, the sea beyond the coast line, drive roads, the island loop railway.
  // The old play area is punched out (destination-out) so the detailed old map shows through there.
  let EM = null, EMB = null, EMt = 0; const EMPP = 4;
  function buildEastMap() { const E = window.__EASTDATA; if (!E || !E.grid || !E.CO) return null; const G = E.hgrid || E.grid, X0 = G.x0, Y0 = G.y0, X1 = G.x0 + (G.w - 1) * G.step, Y1 = G.y0 + (G.h - 1) * G.step;
    const c = document.createElement('canvas'); c.width = Math.ceil((X1 - X0) / EMPP); c.height = Math.ceil((Y1 - Y0) / EMPP); const e = c.getContext('2d'), ex = (x) => (x - X0) / EMPP, ey = (y) => (Y1 - y) / EMPP;
    const pth = (pts, close) => { e.beginPath(); pts.forEach((p, i) => i ? e.lineTo(ex(p[0]), ey(p[1])) : e.moveTo(ex(p[0]), ey(p[1]))); if (close) e.closePath(); };
    e.fillStyle = '#7d8a72'; e.fillRect(0, 0, c.width, c.height);
    if (E.CO.landPoly && E.CO.gap) { e.fillStyle = '#2c4a66'; e.fillRect(0, 0, c.width, c.height); e.fillStyle = '#7d8a72'; pth(E.CO.landPoly, true); e.fill(); }   // m59: closed island outline (rounded SW / SE shores)
    else { const P = E.CO.P, n = P.length; e.fillStyle = '#2c4a66'; pth(P.concat([[P[n - 1][0] + 9000, P[n - 1][1]], [P[n - 1][0] + 9000, Y0 - 9000], [P[0][0], Y0 - 9000]]), true); e.fill();   // sea: right of the coast (land on the left)
    e.fillStyle = '#2c4a66'; e.fillRect(0, ey(-2975), c.width, c.height); }   // the south sea below the island
    if (E.H) { e.fillStyle = '#3a5a78'; const sc = G.scale || 0.1, px = G.step / EMPP; for (let j = 0; j < G.h; j++) for (let i = 0; i < G.w; i++) if (E.H[j * G.w + i] * sc < 0.8) e.fillRect(ex(X0 + i * G.step) - px / 2, ey(Y0 + j * G.step) - px / 2, px + 0.6, px + 0.6); }   // M7c: the river (LiDAR water cells)
    e.lineCap = e.lineJoin = 'round'; const rc = { motorway: '#e8c860', trunk: '#e8c860', primary: '#f0e0a0', secondary: '#f0e8c0', gravel: '#c4b494' };
    for (const r of E.roads || []) { if (/rail|foot|path|cycle|steps/.test(r.k || '')) continue; e.strokeStyle = '#2a2a2a'; e.lineWidth = Math.max(1.5, (r.w || 7) / EMPP + 1.2); pth(r.pts); e.stroke(); }
    for (const r of E.roads || []) { if (/rail|foot|path|cycle|steps/.test(r.k || '')) continue; e.strokeStyle = rc[r.k] || '#e8e6e0'; e.lineWidth = Math.max(1, (r.w || 7) / EMPP); pth(r.pts); e.stroke(); }
    const RP = window.__RAIL?.path; if (RP) { const pts = []; for (let i = 0; i < RP.N; i += 4) pts.push([RP.X[i], RP.Y[i]]); pts.push([RP.X[0], RP.Y[0]]); e.strokeStyle = '#3a2a1e'; e.lineWidth = 4; pth(pts); e.stroke(); e.setLineDash([3, 3]); e.strokeStyle = '#d8d0c0'; e.lineWidth = 1.6; pth(pts); e.stroke(); e.setLineDash([]); }
    const CP = window.__RAIL?.chord; if (CP) { const pts = []; for (let i = 0; i < CP.N; i += 4) pts.push([CP.X[i], CP.Y[i]]); e.strokeStyle = '#4a3a2e'; e.lineWidth = 2.5; e.setLineDash([2, 4]); pth(pts); e.stroke(); e.setLineDash([]); }   // the 8th St cut-off (closed)
    const pw = S.play?.walls?.[0]; if (pw) { e.globalCompositeOperation = 'destination-out'; pth(pw, true); e.fill(); e.globalCompositeOperation = 'source-over'; }
    EMB = { X0, Y1 }; return c; }
  const drawEast = (ctx2) => { if (!EM && performance.now() - EMt > 3000) { EMt = performance.now(); try { EM = buildEastMap(); } catch (er) { console.warn('east map', er); EM = 0; } } if (EM) ctx2.drawImage(EM, mx(EMB.X0), my(EMB.Y1), EM.width * EMPP / MPP, EM.height * EMPP / MPP); };

  // ---------- points of interest ----------
  const pois = () => {
    const L = [];
    for (const m of missions?.markers || []) { const d = m.userData.def; if (!d || m.visible === false) continue; const st = d.mapAt && !(window.__INT?.inside && d.start[1] < -20000) ? d.mapAt : d.start; { L.push(d.type === 'stranger' ? { x: st[0], y: st[1], c: '#e8e8e8', t: '!', n: `${d.giver}: ${d.title}` } : { x: st[0], y: st[1], c: '#f0c020', t: '!', n: d.title }); } }   // m29: mall quests blip at the mall door while you're outside · Strangers & Freaks: '?' blip
    for (const n of life?.npcs || []) if (n.userData.role === 'vendor') L.push({ x: n.userData.x, y: n.userData.y, c: '#4aa0ff', t: '$', n: n.userData.vendor?.sign });
    for (const z of missions?.zombies || []) { const u = z.userData; if (u.essential && !u.dead) L.push({ x: u.x, y: u.y, c: '#ff2a1a', t: 'X', n: 'Target' }); }   // essential mission targets
    { const c = (missions?.cps || []).find(c => c.visible); if (c) L.push({ x: c.userData.x, y: c.userData.y, c: '#ffd040', t: '•', n: 'Checkpoint' }); }
    for (const s of TOM_SITES) L.push({ x: s.x, y: s.y, c: '#c8102e', t: 'T', n: "Vlad Norton's" });
    L.push({ x: -713, y: -862, c: '#8cc4ec', t: 'M', n: 'Pelican Market' });
    if (PH?.entrance) L.push({ x: PH.entrance.x, y: PH.entrance.y, c: '#e8e6de', t: 'P', n: 'The Penthouse' });
    L.push({ x: (CAMP.x0 + CAMP.x1) / 2, y: (CAMP.y0 + CAMP.y1) / 2, c: '#50dc5a', t: 'C', n: 'Lane Watch Camp' });
    return L;
  };
  const api = { get area() { return lastArea; }, waypoint: null, open: false };
  const blip = (c2, x, y, col, t, r = 9) => { c2.fillStyle = '#000'; c2.beginPath(); c2.arc(x, y, r + 2, 0, 7); c2.fill(); c2.fillStyle = col; c2.beginPath(); c2.arc(x, y, r, 0, 7); c2.fill(); c2.fillStyle = '#000'; c2.font = `bold ${r * 1.4}px Questrial,sans-serif`; c2.textAlign = 'center'; c2.textBaseline = 'middle'; c2.fillText(t, x, y + 1); };
  const arrow = (c2, x, y, ang, s = 10, col = '#fff') => { c2.save(); c2.translate(x, y); c2.rotate(ang); c2.fillStyle = col; c2.strokeStyle = '#000'; c2.lineWidth = 2; c2.beginPath(); c2.moveTo(s, 0); c2.lineTo(-s * 0.7, s * 0.65); c2.lineTo(-s * 0.35, 0); c2.lineTo(-s * 0.7, -s * 0.65); c2.closePath(); c2.fill(); c2.stroke(); c2.restore(); };

  // ---------- radar (bottom-left) ----------
  const radar = document.createElement('canvas'); radar.id = 'radar'; radar.width = radar.height = 150; document.body.appendChild(radar); const rg = radar.getContext('2d');
  function drawRadar(camYaw) {
    if ((window.__COMPASS_SCRAMBLE || 0) > performance.now()) camYaw += Math.sin(performance.now() * 0.011) * 2.4 + (Math.random() - 0.5) * 0.6;   // Rose anomaly: radar spins
    const P = player.p, R = 75, sc = 1 / MPP * 0.75; rg.save(); rg.clearRect(0, 0, 150, 150); rg.beginPath(); rg.arc(R, R, R, 0, 7); rg.clip();
    rg.fillStyle = '#2a2e30'; rg.fillRect(0, 0, 150, 150);
    rg.translate(R, R); rg.rotate(camYaw - Math.PI / 2); rg.scale(sc, sc); rg.translate(-mx(P.x), -my(P.y)); rg.drawImage(map, 0, 0); drawEast(rg); rg.restore();
    const toR = (x, y) => { const dx = (x - P.x) / MPP * 0.75, dy = -(y - P.y) / MPP * 0.75, a = camYaw - Math.PI / 2, c = Math.cos(a), s = Math.sin(a); return [R + dx * c - dy * s, R + dx * s + dy * c]; };
    const edge = (q) => { const dx = q[0] - R, dy = q[1] - R, d = Math.hypot(dx, dy); return d > R - 10 ? [R + dx / d * (R - 10), R + dy / d * (R - 10)] : q; };
    for (const p of pois()) { const q = toR(p.x, p.y), dd = Math.hypot(q[0] - R, q[1] - R); if (dd < R - 6 || p.t === 'M' || p.t === '?' || p.t === 'T' || p.t === 'X' || p.t === '•') { const e = edge(q); blip(rg, e[0], e[1], p.c, p.t, 6); } }
    if (api.waypoint) { const e = edge(toR(api.waypoint.x, api.waypoint.y)); rg.fillStyle = '#ff40c0'; rg.strokeStyle = '#000'; rg.lineWidth = 2; rg.beginPath(); rg.moveTo(e[0], e[1] - 8); rg.lineTo(e[0] + 7, e[1]); rg.lineTo(e[0], e[1] + 8); rg.lineTo(e[0] - 7, e[1]); rg.closePath(); rg.fill(); rg.stroke();
      if (Math.hypot(api.waypoint.x - P.x, api.waypoint.y - P.y) < 8) { api.waypoint = null; } }
    arrow(rg, R, R, -(player.yaw - camYaw) - Math.PI / 2, 8);
    rg.fillStyle = '#fff'; rg.font = 'bold 14px Questrial,sans-serif'; rg.textAlign = 'center'; const n = toR(P.x, P.y + 1e4), ne = edge(n); rg.strokeStyle = '#000'; rg.lineWidth = 3; rg.strokeText('N', ne[0], ne[1] + 5); rg.fillText('N', ne[0], ne[1] + 5);
  }

  // ---------- full-screen map (M) ----------
  const gm = document.createElement('div'); gm.id = 'gmap'; gm.innerHTML = `<canvas></canvas><div class="ttl">EXHiBiT</div><div class="leg">
    <div><b style="background:#fff;border-radius:50%"></b>You</div><div><b style="background:#f0c020;border-radius:50%"></b>Mission</div><div><b style="background:#4aa0ff;border-radius:50%"></b>Vendor</div>
    <div><b style="background:#c8102e;border-radius:50%"></b>Vlad Norton's</div><div><b style="background:#e8e6de;border-radius:50%"></b>The Penthouse</div><div><b style="background:#50dc5a;border-radius:50%"></b>Survivor camp</div>
    <div><b style="background:#ff40c0"></b>Waypoint</div><div><b style="background:rgba(80,220,90,.5)"></b>Safe zone</div><div><b style="background:rgba(240,200,60,.5)"></b>Sparse dead</div><div><b style="background:rgba(230,50,40,.55)"></b>Heavy dead</div><div><b style="background:#3a3c40"></b>Not mapped yet</div></div>
    <div class="hint">wheel zoom · drag pan · click set/clear waypoint · M / Esc close</div>`;
  document.body.appendChild(gm); const mc = gm.querySelector('canvas'), mg = mc.getContext('2d');
  const view = { cx: 0, cy: 0, z: 1 };
  const toS = (x, y) => [mc.width / 2 + (mx(x) - view.cx) * view.z, mc.height / 2 + (my(y) - view.cy) * view.z];
  const toW = (sx, sy) => { const px = (sx - mc.width / 2) / view.z + view.cx, py = (sy - mc.height / 2) / view.z + view.cy; return [px * MPP + rx0, ry1 - py * MPP]; };
  function drawMap() {
    mc.width = innerWidth; mc.height = innerHeight; mg.imageSmoothingEnabled = view.z < 2; mg.fillStyle = '#0b0f14'; mg.fillRect(0, 0, mc.width, mc.height);
    mg.save(); mg.translate(mc.width / 2, mc.height / 2); mg.scale(view.z, view.z); mg.translate(-view.cx, -view.cy); mg.drawImage(map, 0, 0); drawEast(mg); mg.restore();
    for (const p of pois()) { const [sx, sy] = toS(p.x, p.y); blip(mg, sx, sy, p.c, p.t, 10); }
    if (api.waypoint) { const [sx, sy] = toS(api.waypoint.x, api.waypoint.y); mg.fillStyle = '#ff40c0'; mg.strokeStyle = '#000'; mg.lineWidth = 2; mg.beginPath(); mg.moveTo(sx, sy - 12); mg.lineTo(sx + 10, sy); mg.lineTo(sx, sy + 12); mg.lineTo(sx - 10, sy); mg.closePath(); mg.fill(); mg.stroke(); }
    const [px, py] = toS(player.p.x, player.p.y); arrow(mg, px, py, -player.yaw, 13);
  }
  let drag = null, moved = false;
  gm.addEventListener('wheel', (e) => { e.preventDefault(); const [wx, wy] = toW(e.clientX, e.clientY); view.z = Math.min(8, Math.max(0.35, view.z * (e.deltaY < 0 ? 1.2 : 1 / 1.2))); const [sx, sy] = toS(wx, wy); view.cx += (sx - e.clientX) / view.z; view.cy += (sy - e.clientY) / view.z; drawMap(); }, { passive: false });
  gm.addEventListener('mousedown', (e) => { drag = [e.clientX, e.clientY]; moved = false; gm.style.cursor = 'grabbing'; });
  addEventListener('mousemove', (e) => { if (!drag || !api.open) return; const dx = e.clientX - drag[0], dy = e.clientY - drag[1]; if (Math.abs(dx) + Math.abs(dy) > 3) moved = true; view.cx -= dx / view.z; view.cy -= dy / view.z; drag = [e.clientX, e.clientY]; drawMap(); });
  addEventListener('mouseup', (e) => { if (!drag) return; drag = null; gm.style.cursor = 'grab'; if (!moved && api.open) { const [wx, wy] = toW(e.clientX, e.clientY); const w = api.waypoint; api.waypoint = w && Math.hypot(w.x - wx, w.y - wy) < 12 / view.z * MPP * 1.5 ? null : { x: wx, y: wy }; drawMap(); } });
  api.toggle = (on = !api.open) => {
    api.open = on; gm.style.display = on ? 'block' : 'none'; ui.paused = on; player.paused = on;
    if (on) { for (const k of [...player.keys]) player.keyUp(k); if (document.pointerLockElement) document.exitPointerLock(); view.cx = mx(player.p.x); view.cy = my(player.p.y); view.z = 1.6; drawMap(); }
  };

  api.update = (dt, camYaw) => {
    const P = player, SV = missions?.S || {}, W = weaponInfo(P);
    $('.clock').textContent = DAY ? DAY.clock() : '';
    const act = P.loadout[P.activeSlot], oth = P.loadout[P.activeSlot === 'primary' ? 'secondary' : 'primary'];
    const ia = (weaponOf(act) || { icon: 'skateboard' }).icon, ib = oth ? weaponOf(oth).icon : null;
    if (imgA.dataset.i !== ia) { imgA.src = `icons/${ia}.svg`; imgA.dataset.i = ia; }
    if ((imgB.dataset.i || '') !== (ib || '')) { imgB.dataset.i = ib || ''; imgB.style.display = ib ? 'block' : 'none'; if (ib) imgB.src = `icons/${ib}.svg`; }
    const actW = weaponOf(act); const INF = '<span style="font-family:Questrial,Arial;font-weight:bold">∞</span>'; $('.ammo').innerHTML = actW && actW.clip ? `${W.ammo.clip}-${W.ammo.res === Infinity ? INF : W.ammo.res}` : (!act || /skate/i.test(act || '') ? (oth ? '' : `${W.ammo.clip}-${INF}`) : '') + (act && !/skate/i.test(act) ? (() => { const c = P.cond?.[P.activeSlot] ?? 100; return c < 100 ? `<div style="position:absolute;left:18px;right:18px;top:-4px;height:4px;background:#200"><i style="display:block;height:100%;width:${c}%;background:${c > 60 ? '#7ad86a' : c > 30 ? '#e8c040' : '#e86030'}"></i></div>` : ''; })() : '');
    $('.bar.hp i').style.width = Math.max(0, life ? life.hp : 100) + '%'; $('.bar.ar i').style.width = Math.max(0, life ? life.armor : 0) + '%'; $('.bar.ar').style.visibility = life && life.armor > 0 ? 'visible' : 'hidden';
    $('.money b').textContent = String(Math.max(0, Math.floor(SV.cash || 0))).padStart(6, '0');   // m24: bottle caps are the money (Fallout)
    $('.sub').textContent = DAY && DAY.n > 0.5 ? 'NIGHT — the dead are faster' : '';
    const cp = camera && camera.position, far = cp && Math.hypot(cp.x - P.p.x, -cp.z - P.p.y) > 30;   // free/cine/shot cameras name where the camera is
    const a = far ? areaOf(cp.x, -cp.z, cp.y) : areaOf(P.p.x, P.p.y, P.z); if (a && a !== lastArea) { lastArea = a; area.textContent = a; area.style.opacity = 1; areaT = 3.2; } if (areaT > 0 && (areaT -= dt) <= 0) area.style.opacity = 0;
    drawRadar(camYaw);
  };
  return api;
}
