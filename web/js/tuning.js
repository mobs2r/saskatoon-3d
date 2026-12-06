// m73e CAR + BOARD TUNING (HOOD's tunable cars, our canon: Vlad's Auto + your skateboard).
//  · Cars: Vlad's Auto (vladbays.js) gains 6 Brake kit and 7 Lowered suspension (on top of paint / engine / armour / tires / repair);
//    owning Vlad's Bays (m73b) takes 25 % off every job. Brakes: harder stops. Suspension: the back steps out less on the ice.
//  · Board: B at any safehouse stash opens the board bench — Wheels (cruise + push cap), Bearings (less rolling friction), Trucks
//    (grinds snap from further, tighter carves), Griptape (wider trick window, more forgiving landings), Deck (more pop).
//    Applied by scaling player.js SK from its stock values, saved in S.crime.board. No stamina, ever.
import { Vehicle } from './vehicle.js';
import { SK } from './player.js';

const PARTS = [
  { k: 'wheels', n: 'Wheels', d: 'urethane 54 mm → 56 mm cruisers', fx: (l) => ({ CRUISE: 1 + 0.08 * l, PUSH_CAP: 1 + 0.08 * l, DOWNHILL_MAX: 1 + 0.06 * l }) },
  { k: 'bearings', n: 'Bearings', d: 'ABEC-3 → ABEC-7 → ceramics', fx: (l) => ({ FRICTION: 1 - 0.15 * l }) },
  { k: 'trucks', n: 'Trucks', d: 'stock → hollow kingpins → titanium', fx: (l) => ({ SNAP: 1 + 0.22 * l, TURN_MAX: 1 + 0.08 * l }) },
  { k: 'grip', n: 'Griptape', d: 'worn → fresh → coarse', fx: (l) => ({ WIN: 1 + 0.15 * l, LAND_OK: 1 + 0.07 * l }) },
  { k: 'deck', n: 'Deck', d: '7-ply maple → fresh pop → pro model', fx: (l) => ({ POP: 1 + 0.05 * l }) },
];
const COST = [180, 360];

export function buildTuning(CL) {
  const { S: C, MS, caps, fmt } = CL; C.board ??= {};
  const BASE = { ...SK };
  function apply() { const mul = {}; for (const p of PARTS) for (const [k, v] of Object.entries(p.fx(C.board[p.k] || 0))) mul[k] = (mul[k] || 1) * v;
    for (const k of Object.keys(mul)) if (typeof BASE[k] === 'number') SK[k] = BASE[k] * mul[k]; if (SK.LAND_OK > 0.9) SK.LAND_OK = 0.9; }
  apply();
  // ---- car: brakes + suspension on top of vehicle.js (engine / tire / armour stay in vehicle.js) ----
  if (Vehicle?.prototype?.update && !Vehicle.prototype._m73) { const up = Vehicle.prototype.update; Vehicle.prototype._m73 = true;
    Vehicle.prototype.update = function (dt) { up.call(this, dt); const TU = this.tune; if (!this.driving || !TU || !this.vel) return;
      const fx = Math.cos(this.yaw), fy = Math.sin(this.yaw), thr = this.input?.move?.().y || 0;
      if (TU.brk && thr < 0 && this.v > 0.3) { const nv = Math.max(0, this.v - TU.brk * 3.5 * -thr * dt), k = this.v > 0 ? nv / this.v : 1; this.vel.x *= k; this.vel.y *= k; this.v = nv; this._lastV = nv; }
      if (TU.sus) { const lat = this.vel.x * fy - this.vel.y * fx, cut = lat * (1 - Math.exp(-0.9 * TU.sus * dt)); this.vel.x -= fy * cut; this.vel.y += fx * cut; this._lastV = this.v;
        const b = this.g?.children?.[0]; if (b && b.userData.y0 == null) b.userData.y0 = b.position.y; if (b) b.position.y = b.userData.y0 - 0.035 * TU.sus; } }; }
  // ---- board bench panel ----
  const pan = document.createElement('div'); pan.style.cssText = 'position:fixed;left:50%;top:50%;transform:translate(-50%,-50%);z-index:45;font-family:Questrial,sans-serif;color:#e8f0ff;background:rgba(8,10,18,.92);border:1px solid #6a7ab0;padding:16px 22px;min-width:400px;display:none;letter-spacing:1px';
  document.body.appendChild(pan); let open = false;
  function draw(msg) { pan.innerHTML = `<div style="font-size:22px;color:#fff">BOARD BENCH</div><div style="font-size:12px;color:#9aa8d0;margin-bottom:10px">your deck, your setup · caps ${fmt(caps.get())}</div>`
      + PARTS.map((p, i) => { const l = C.board[p.k] || 0, max = l >= 2; return `<div style="display:flex;justify-content:space-between;gap:16px;margin:5px 0"><span><b style="color:#fff">${i + 1}</b> ${p.n} ${'●'.repeat(l)}${'○'.repeat(2 - l)} <span style="font-size:12px;color:#8a96b8">${p.d}</span></span><span style="color:${max ? '#6a7090' : '#e8f0ff'}">${max ? 'max' : fmt(COST[l]) + ' caps'}</span></div>`; }).join('')
      + `<div style="margin-top:8px;font-size:13px;color:#9aa8d0">1–5 upgrade · Esc / B close</div>${msg ? `<div style="color:#9f9;margin-top:4px">${msg}</div>` : ''}`; }
  function openBench() { open = true; CL.panelOpen = true; pan.style.display = 'block'; draw(); }
  function close() { open = false; CL.panelOpen = false; pan.style.display = 'none'; }
  function buy(i) { const p = PARTS[i]; if (!p) return false; const l = C.board[p.k] || 0; if (l >= 2) { draw('Maxed out.'); return false; } if (!caps.spend(COST[l])) { draw('<span style="color:#f96">Not enough caps</span>'); return false; }
    C.board[p.k] = l + 1; apply(); CL.save(); draw(`${p.n} → level ${l + 1}`); return true; }
  addEventListener('keydown', (e) => { if (!open) return; const m = /^Digit([1-5])$/.exec(e.code); if (!m && e.code !== 'Escape' && e.code !== 'KeyB') return; e.stopImmediatePropagation(); e.preventDefault(); if (e.repeat) return;
    if (!m) { close(); return; } buy(+m[1] - 1); }, true);
  return { PARTS, BASE, SK, apply, openBench, close, buy, get open() { return open; } };
}
