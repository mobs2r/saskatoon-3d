// m24 item 6: car fuel, kept light. Every car has a tank (parked cars start 30-90% full, seeded by spot); a full tank is
// ~10 min of flat-out driving. G is the one fuel key:
//   at a pump (Vlad's Gas Bar, Broadway & 11th): in or next to a car -> fill to full (1 cap per 10%, free if you're broke);
//     on foot with no car -> buy a Jerry Can (3 caps)
//   next to a car you've driven, or sitting in it, with a Jerry Can -> pour it in (+45%)
//   next to an untouched parked car -> siphon it (1.2 s) into a Jerry Can (takes up to 45% of what's in it)
// Running dry cuts the engine (you coast). Jerry cans also turn up in trunks, crates, dumpsters and garages.
export const PUMPS = [{ name: "VLAD'S GAS BAR", x: 259.4, y: -76.2, r: 8 }, { name: 'ESKO', x: 897, y: -35.2, r: 7 }];   // ESKO = 2009 Esso, 8th St E (esso.js)
export const CAN = 'Jerry Can', POUR = 0.45, SIPHON_T = 1.2;
export function seedFuel(x, y) { const s = Math.sin(x * 12.9898 + y * 78.233) * 43758.5453; return 0.3 + 0.6 * (s - Math.floor(s)); }

export function installFuel() {
  const G = () => window.__G, VEH = () => window.__VEH, MS = () => window.__MS;
  const css = document.createElement('style');
  css.textContent = `#fuelg{position:absolute;right:26px;bottom:92px;font-family:Questrial,sans-serif;color:#fff;text-align:right;display:none;pointer-events:none;text-shadow:0 0 3px #000,1px 1px 0 #000}
#fuelg .bar{display:inline-block;width:120px;height:9px;border:2px solid #000;background:#2a2a2a;vertical-align:middle;margin-left:6px}#fuelg .bar i{display:block;height:100%;background:#e8b42a}
#fuelg.low .bar i{background:#d8402a}#fuelhint{position:absolute;left:50%;bottom:150px;transform:translateX(-50%);font-family:Questrial,sans-serif;font-size:16px;color:#fff;background:rgba(0,0,0,.55);padding:4px 10px;border:1px solid #e8b42a;display:none;pointer-events:none}
#fuelhint i{display:block;height:3px;background:#e8b42a;margin-top:3px}body.clean #fuelg,body.clean #fuelhint{display:none!important}`;
  document.head.appendChild(css);
  const gauge = document.createElement('div'); gauge.id = 'fuelg'; gauge.innerHTML = 'FUEL<span class="bar"><i></i></span>'; document.body.appendChild(gauge);
  const hint = document.createElement('div'); hint.id = 'fuelhint'; document.body.appendChild(hint);
  const S = () => MS()?.S, cans = () => S()?.inv?.[CAN] || 0, pop = (t) => (MS()?.pop ? MS().pop(t, '#e8b42a') : G()?.player?.pop?.(t, 2));
  const addCan = (n) => { const s = S(); if (!s) return; s.inv ??= {}; s.inv[CAN] = Math.max(0, (s.inv[CAN] || 0) + n); if (!s.inv[CAN]) delete s.inv[CAN]; MS()?.save?.(); };
  const pumpNear = (x, y) => PUMPS.find(p => Math.hypot(x - p.x, y - p.y) < p.r);
  const fuelOf = (o) => { if (o.v) return o.v.fuel ?? 1; const k = o.k; if (k.fuel == null) k.fuel = seedFuel(k.c.x, k.c.y); return k.fuel; };
  let siph = null;
  // what G would do right now (also drives the on-screen hint)
  function action() {
    const V = VEH(), P = G()?.player; if (!V || !P || P.paused || window.__INT?.inside) return null;
    if (V.driving) { const v = V.active, f = v.fuel ?? 1, pmp = pumpNear(v.x, v.y);
      if (pmp && f < 0.99 && Math.abs(v.v) < 1) return { t: 'fill', v, label: `G — FILL UP (${Math.ceil((1 - f) * 10)} caps)` };
      if (cans() && f < 0.98) return { t: 'pour', v, label: `G — POUR JERRY CAN (${cans()})` }; return null; }
    if (P.mode !== 'walk' && P.mode !== 'skate') return null;
    const n = V.nearest(3.6), pmp = pumpNear(P.p.x, P.p.y);
    if (n && n.v && !n.v.dead) { const f = n.v.fuel ?? 1;
      if (pmp && f < 0.99) return { t: 'fill', v: n.v, label: `G — FILL UP (${Math.ceil((1 - f) * 10)} caps)` };
      if (cans() && f < 0.98) return { t: 'pour', v: n.v, label: `G — POUR JERRY CAN (${cans()})` }; }
    if (n && n.k && !n.k.siphoned && fuelOf(n) > 0.08) return { t: 'siphon', k: n.k, label: 'G — SIPHON GAS' };
    if (pmp && !n) return { t: 'buy', label: 'G — BUY JERRY CAN (3 caps)' };
    return null;
  }
  function doIt(a) {
    const s = S(); if (!s) return;
    if (a.t === 'fill') { const need = Math.ceil((1 - (a.v.fuel ?? 1)) * 10), have = s.cash || 0, pay = Math.min(need, have);
      a.v.fuel = 1; s.cash = have - pay; MS()?.save?.(); pop(pay ? `Tank full  −${pay} caps` : 'Tank full  (Vlad says pay him later)'); window.__SFX?.play?.('pickup'); }
    else if (a.t === 'pour') { a.v.fuel = Math.min(1, (a.v.fuel ?? 1) + POUR); addCan(-1); pop(`Glug glug  fuel ${Math.round(a.v.fuel * 100)}%`); }
    else if (a.t === 'buy') { if ((s.cash || 0) < 3) { pop('Need 3 caps'); return; } s.cash -= 3; addCan(1); pop('Jerry Can +1'); }
    else if (a.t === 'siphon') siph = { k: a.k, t: 0 };
  }
  addEventListener('keydown', (e) => { if (e.code !== 'KeyG' || e.repeat || window.__INV?.open || MS()?.blocking) return; const a = action(); if (!a) return; e.preventDefault(); doIt(a); });
  window.__FUEL = { action, doIt, PUMPS, seedFuel, get siph() { return siph; } };
  (window.__TICKS ||= []).push((dt) => {
    const V = VEH(), P = G()?.player; if (!V || !P) return;
    if (siph) { const k = siph.k, d = Math.hypot(P.p.x - k.c.x, P.p.y - k.c.y);
      if (d > 4.5 || V.driving || k.taken) { siph = null; pop('Siphon stopped'); }
      else { siph.t += dt; if (siph.t >= SIPHON_T) { const f = k.fuel ?? seedFuel(k.c.x, k.c.y), take = Math.min(POUR, f); k.fuel = f - take; k.siphoned = true; addCan(1); siph = null; pop(`Siphoned  Jerry Can +1 (${cans()})`); } } }
    if (V.driving && (V.active.fuel ?? 1) > 0 && P.pops?.length) P.pops = P.pops.filter(q => !/Out of gas/.test(q.t));
    if (!V.driving && P.pops?.length) P.pops = P.pops.filter(q => !/get out · V — first-person|Out of gas/.test(q.t));   // m24 r2: car-controls hint + fuel warning only while in a vehicle   // m24 item 9: the warning goes the moment there is fuel again
    if (V.driving) { const f = V.active.fuel ?? 1; gauge.style.display = 'block'; gauge.querySelector('i').style.width = `${Math.round(f * 100)}%`; gauge.classList.toggle('low', f < 0.15); } else gauge.style.display = 'none';
    const a = siph ? { label: 'SIPHONING…' } : action();
    if (a) { hint.style.display = 'block'; hint.innerHTML = a.label + (siph ? `<i style="width:${Math.round(siph.t / SIPHON_T * 100)}%"></i>` : ''); } else hint.style.display = 'none';
  });
}
