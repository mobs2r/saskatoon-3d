// DR: hordes. Dead Rising's signature: the dead pile up against the mall's glass doors. When you come within 90 m of a mall's main door
// (outdoors), a pile-up of 16 shamblers forms on the outside of the doors, all pressing toward the glass; the street around the mall gets
// denser too. Hard cap on live zombies (perf), piles despawn with the rest of the ambient dead when you leave.
const CAP = 150, PILE = 16;
export function installHordes({ L, P, col, ground }) {
  const piles = new Map(); let t = 0;
  const live = () => L.zombies.reduce((n, z) => n + (z.userData.dead ? 0 : 1), 0);
  function form(m, d) { const ids = []; for (let i = 0; i < PILE && live() < CAP; i++) { const a = Math.random() * 6.283, r = 1.5 + Math.random() * 6, q = { x: d.x + Math.cos(a) * r, y: d.y + Math.sin(a) * r };
      col?.resolve?.(q, 0.3, ground.at(q.x, q.y), 0.4); const z = L.spawnAt(q.x, q.y), u = z.userData; u.pile = m.spec.id; u.door = d; u.speed = 0.7 + Math.random() * 0.3; ids.push(z); }
    piles.set(m.spec.id, { ids, d, t: 0 }); }
  function tick(dt) { t += dt; if (t < 0.5) return; const step = t; t = 0; const A = window.__MALLS; if (!A?.malls || P.p.y < -20000 && (P.z ?? 0) < -1000) return;
    for (const m of A.malls) { const d = m.spec.door; if (!d) continue; const dd = Math.hypot(P.p.x - d.x, P.p.y - d.y), pl = piles.get(m.spec.id);
      if (!pl && dd < 90 && dd > 25 && P.p.y > -20000) form(m, d);
      if (pl) { pl.ids = pl.ids.filter(z => z.parent && !z.userData.dead); if (!pl.ids.length && dd > 120) piles.delete(m.spec.id);
        for (const z of pl.ids) { const u = z.userData, ex = d.x - u.x, ey = d.y - u.y, e = Math.hypot(ex, ey) || 1; if (e > 0.8) { u.wx = ex / e; u.wy = ey / e; u.wt = 3; } else { u.wx = (Math.random() - 0.5) * 0.4; u.wy = (Math.random() - 0.5) * 0.4; u.wt = 0.6; } } } } }
  (window.__TICKS ||= []).push(tick); return { piles, CAP };
}
