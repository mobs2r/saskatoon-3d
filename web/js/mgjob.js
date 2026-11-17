// M4 — Peter Frost's machine-gun job (was COMING SOON): drive to the Exhibition midway, kill the Crazy Clown (King of the
// Midway), hitch his MG trailer to a vehicle (a maroon pickup is parked by the stage) and tow it back to Victoria School.
// victoria.js reads window.__CLOWN_OBJECTIVES at build time; the set pieces live on window.__EXPO (expo.js).
const PETER = [253, 450], MID = [-842, -1800];
const pos = (M) => { const V = window.__VEH; return M.player.driving && V?.active ? [V.active.x, V.active.y] : [M.player.p.x, M.player.p.y]; };
window.__CLOWN_OBJECTIVES = () => [
  { title: 'Get out to the Exhibition midway (south on Lorne Ave, past Ruth St)',
    hud(M) { const [x, y] = pos(M); return `Get to the Exhibition midway — ${Math.round(Math.hypot(x - MID[0], y - MID[1]))} m south-west`; },
    update(M) { const [x, y] = pos(M); return Math.hypot(x - MID[0], y - MID[1]) < 48; } },
  { title: 'Kill the Crazy Clown, King of the Midway',
    lines: [['player', "Crown, paint, belt-fed machine gun. Yep. That's the guy."]],
    setup(M, A) { A.armed = true; window.__EXPO?.spawnBoss(); },
    hud() { const b = window.__EXPO?.boss; return `Kill the Crazy Clown — ${b ? Math.max(0, Math.ceil(b.userData.hp)) : '?'} HP left`; },
    update() { const b = window.__EXPO?.boss; return !b || b.userData.dead; } },
  { title: 'Hitch the machine-gun trailer to a vehicle',
    lines: [['player', "There's the gun, on a little trailer. And somebody left a pickup with the keys in it. Thanks, clown."]],
    setup(M) { window.__EXPO?.showTrailer(); M.pop('Drive the maroon pickup (or any car) up to the MG trailer by the stage to hitch it', '#ffd21a'); },
    hud() { return 'Hitch the MG trailer — drive a vehicle right up to it'; },
    update() { const E = window.__EXPO; E?.tryHitch(); return !!E?.hitched(); } },
  { title: 'Tow the gun back to Peter Frost at Victoria School',
    hud() { const E = window.__EXPO, p = E?.trailerPos(); const d = p ? Math.round(Math.hypot(p[0] - PETER[0], p[1] - PETER[1])) : 0; return `Tow the MG to Peter — ${d} m${E?.hitched() ? '' : '  (re-hitch the trailer!)'}`; },
    update() { const E = window.__EXPO; E?.tryHitch(); const p = E?.trailerPos(); return !!p && Math.hypot(p[0] - PETER[0], p[1] - PETER[1]) < 18; } },
];
