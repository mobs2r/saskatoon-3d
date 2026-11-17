// t359u — faction jobs, wave 1: six once-only missions tied to factions and places that already exist in the world.
//   Rail Crew   · Foreman Ida Bilokury (South Yard)        — "Clear the Line"
//   Bus Crew    · Dispatcher Rosie Lafond (8th & Lorne)     — "Stop Check" (Route 07 never touches Broadway: t355u)
//   Saltline    · Harbourmaster Agnes Thiessen (East Harbour) — "Cold Storage"
//   KV / Exhibition · Nadia Okafor, Klaus Veen's stage manager — "Lights Up" (Klaus: flattering, offstage, no likeness)
//   The Omerta  · Usher Fenwick, Broadway Theatre stage door — "Matinée" (on their own turf; nothing of theirs drives through)
//   Medic Ruth  · the medic tent                            — "House Calls"
// Each: '!' marker (talk with T), checkpoints + essential targets via the shared Missions helpers, any clean shot counts (anyShot),
// rep changes on completion. QA: window.__QA.jobs() lists them, __QA.job(id) starts one at its giver (stripped with __QA later).
import { VOICES } from './dialogue.js';
import { FACTIONS } from './missions.js';
const ALIVE = (M) => M.zombies.filter(z => !z.userData.dead);
const near = (M, x, y, r) => Math.hypot(M.player.p.x - x, M.player.p.y - y) < r;
// objective builders
const cpRun = (title, pts, hudT) => ({ title, setup(M) { for (const [x, y, r] of pts) M.checkpoint(x, y, r || 4); },
  hud(M) { return `${hudT || title} — ${pts.length - M.cps.filter(c => c.visible).length}/${pts.length}`; },
  update(M) { const c = M.cps.find(c => c.visible); if (!c) return true; if (near(M, c.userData.x, c.userData.y, c.userData.r)) { c.visible = false; M.active.score += 150; M.pop('CHECKPOINT +150'); } return !M.cps.some(c => c.visible); } });
const clear = (title, spots, opt = {}, lines) => ({ title, lines, setup(M, A) { A.armed = true; for (const [x, y] of spots) M.spawnZombie(x, y, { aggro: opt.aggro ?? 18, speed: opt.speed ?? 1.0 }); },
  hud(M) { return `${title} (${spots.length - ALIVE(M).length}/${spots.length})`; }, update(M) { return ALIVE(M).length === 0; } });
const reach = (title, x, y, r = 3.5, lines, pts = 0, extra) => ({ title, lines, setup(M) { M.checkpoint(x, y, r); extra?.setup?.(M); },
  update(M) { if (near(M, x, y, r)) { if (pts) { M.active.score += pts; M.pop(`${title.replace(/^(Grab|Get|Pick up) /, '').toUpperCase()} +${pts}`); } return true; } } });
const ring = (x, y, n, r) => Array.from({ length: n }, (_, i) => [x + Math.cos(i / n * 6.283 + 0.4) * r, y + Math.sin(i / n * 6.283 + 0.4) * r]);

export function installFactionJobs({ MS, life, ground }) {
  if (!MS) return [];
  FACTIONS.railcrew ||= { name: 'Rail Crew', turf: 'South Yard and the island loop line', color: '#ff7a1a', blurb: "What's left of the Chappell Yard night shift. They keep one locomotive running round the island." };
  FACTIONS.buscrew ||= { name: 'Bus Crew', turf: 'the 8th & Lorne hub and Route 07', color: '#3a6ad8', blurb: "Transit drivers who never parked. Route 07 runs day and night — and never down Broadway." };
  for (const f of ['railcrew', 'buscrew']) if (MS.S.rep[f] == null) MS.S.rep[f] = 0;
  Object.assign(VOICES, {
    agnes: VOICES.agnes || { name: 'Harbourmaster Agnes Thiessen', pitch: 190, speed: 24, wave: 'triangle', vary: 0.1, formant: 900, gain: 0.13 },
    nadia: VOICES.nadia || { name: 'Nadia Okafor', pitch: 240, speed: 30, wave: 'triangle', vary: 0.16, formant: 1150, gain: 0.12 },
    fenwick: VOICES.fenwick || { name: 'Usher Fenwick', pitch: 150, speed: 22, wave: 'sawtooth', vary: 0.18, formant: 760, gain: 0.1 },
    ruth: VOICES.ruth || { name: 'Medic Ruth', pitch: 215, speed: 25, wave: 'triangle', vary: 0.1, formant: 1000, gain: 0.13 },
  });
  VOICES.ida ||= { name: 'Foreman Ida Bilokury', pitch: 205, speed: 26, wave: 'triangle', vary: 0.12, formant: 980, gain: 0.13 };
  VOICES.rosie ||= { name: 'Dispatcher Rosie Lafond', pitch: 230, speed: 28, wave: 'triangle', vary: 0.14, formant: 1100, gain: 0.13 };
  const byName = (n) => life?.npcs.find(g => g.userData.name === n);
  const pos = (g) => g ? [g.userData.x ?? g.position.x, g.userData.y ?? -g.position.z] : null;
  const defs = [];
  const base = { once: true, anyShot: true, par: 420, timeLimit: 900, failScore: -1500 };
  // ---- Rail Crew: Clear the Line ----
  { const ida = byName('Foreman Ida Bilokury'), RX = window.__RAIL?.path, RP = RX?.X ? RX.X.map((x, i) => [x, RX.Y[i]]) : RX; const ip = pos(ida);
    if (ip && RP?.length > 20) { const pt = (f) => { const q = RP[Math.floor(f * (RP.length - 1))]; return Array.isArray(q) ? [q[0], q[1]] : [q.x, q.y]; };
      // nearest path index to Ida, then work along the line from there
      let i0 = 0, bd = 1e9; RP.forEach((q, i) => { const [x, y] = Array.isArray(q) ? q : [q.x, q.y]; const d = Math.hypot(x - ip[0], y - ip[1]); if (d < bd) { bd = d; i0 = i; } });
      const f0 = i0 / (RP.length - 1), at = (df) => pt(((f0 + df) % 1 + 1) % 1), LR = (RP.length - 1) * 2, m = (d) => at(d / LR);   // M7c: metres along the line (the ring is 34 km now)
      const [ax, ay] = m(450), [bx, by] = m(800), [cx, cy] = m(1150), [sx, sy] = m(1300);
      defs.push({ ...base, id: 'rc1_clear_the_line', giver: 'Foreman Ida Bilokury', title: 'Rail Crew — Clear the Line', faction: 'railcrew', start: ip, npcObj: ida,
        rep: { railcrew: 20, buscrew: 3 },
        briefing: [['ida', "You. Board kid. You're quick and you're not on my payroll, which makes you perfect."],
          ['ida', "There's dead on the line past the yard curve. Train hits one, fine. Train hits six, she derails, and then nobody on this island gets diesel or flour."],
          ['ida', "Walk the line — on the ties, not the ballast shoulder, you'll turn an ankle. Put them down, then throw the switch at the siding so she runs the outer loop."],
          ['player', "And if the train comes while I'm on the tracks?"], ['ida', "Then you'll learn to ollie very, very high."]],
        debrief: [['ida', "Line's clear, switch is thrown. Hear that? That's the ring running on time again."], ['ida', "Rail Crew owes you one. Ride free. Don't sit in the engine, the fireman bites."]],
        objectives: [cpRun('Walk the line past the yard curve', [[ax, ay], [bx, by]], 'Walk the line'),
          clear('Put down the dead on the tracks', [[cx + 3, cy], [cx - 3, cy + 2], [cx, cy - 4], [cx + 6, cy + 5], [cx - 5, cy - 3]], {}, [['ida', "(radio) That's them. She's on the Weir Bridge, so you've got a few minutes. No pressure."]]),
          reach('Throw the siding switch', sx, sy, 2.5, null, 250),
          reach('Back to Ida at South Yard', ip[0], ip[1], 4)] }); } }
  // ---- Bus Crew: Stop Check (Victoria Ave stops; Route 07 never touches Broadway) ----
  { const ro = byName('Dispatcher Rosie Lafond'), rp = pos(ro);
    if (rp) defs.push({ ...base, id: 'bc1_stop_check', giver: 'Dispatcher Rosie Lafond', title: 'Bus Crew — Stop Check', faction: 'buscrew', start: rp, npcObj: ro,
      rep: { buscrew: 20, railcrew: 3, marquee: -3 },
      briefing: [['rosie', "Route 07, this is dispatch. ...Sorry, habit. Hi. Rosie. I run the buses."],
        ['rosie', "Gord radioed in from Victoria and Taylor: dead standing in the shelter. He won't stop there with passengers, and I don't blame him."],
        ['rosie', "Check Victoria and Taylor, then Hilliard. Clear them, tap the stop pole so I know it's safe. Then come back — I'll put the kettle on."],
        ['player', "Why not just reroute down Broadway?"], ['rosie', "Because the Omerta own Broadway, and the last driver who tried it came back without his bus. Or his shoes. Route 07 stays on Victoria."]],
      debrief: [['rosie', "Gord's rolling again. Both stops green. You know you'd make a decent spare-board driver?"], ['rosie', "Bus Crew remembers. Flag one down anywhere on the route — they'll stop for you."]],
      objectives: [reach('Get to the Victoria & Taylor stop', -165, -900, 6),
        clear('Clear the shelter at Victoria & Taylor', ring(-163, -905, 3, 7)),
        reach('Tap the stop pole at Victoria & Taylor', -165, -900, 2.5, null, 150),
        clear('Clear the Victoria & Hilliard stop', ring(-160, -1300, 4, 8), {}, [['rosie', "(radio) Taylor's green. Hilliard next — Gord says there's more of them down there."]]),
        reach('Report back to Rosie at 8th & Lorne', rp[0], rp[1], 4)] }); }
  // ---- Saltline: Cold Storage (East Harbour) ----
  { const CO = window.__EAST?.CO; const SH = 3020;
    if (CO) { const [gx, gy] = CO.at(SH + 200, 32), [ix, iy] = CO.at(SH - 120, 30), [dx, dy] = CO.at(1100, 26);
      defs.push({ ...base, id: 'eh1_cold_storage', giver: 'Harbourmaster Agnes Thiessen', title: 'Saltline — Cold Storage', faction: 'saltline', start: [gx, gy], npcAt: [gx + 1.6, gy, 0],
        look: { coat: 0x1e3a5a, hairc: 0xc8c0b0, skin: 0xe6c2a6, hatc: 0xd8d4c8, backpack: false }, par: 600, timeLimit: 1200,
        rep: { saltline: 20, wheatbelt: 5 },
        briefing: [['agnes', "Agnes Thiessen. Harbourmaster, since the harbour master before me walked into the lake."],
          ['agnes', "The Fish Co-op's ice house is full of dead. Somebody left the door open and now we've got three tonnes of pickerel and nobody to get it out."],
          ['agnes', "Clear the ice house. Then ride down to the Lakewood docks and bring back the generator belt from the bait shed — the compressor's dead without it."],
          ['player', "The Lakewood docks are miles down the shore."], ['agnes', "Two kilometres. Follow the cliffs south. You've got a board, haven't you?"]],
        debrief: [['agnes', "Compressor's humming. Hear it? That's what civilisation sounds like out here."], ['agnes', "Saltline won't forget it. Neither will the Wheatbelt — half that fish goes to their kitchens."]],
        objectives: [reach('Get to the Fish Co-op ice house', ix, iy, 6),
          clear('Clear the dead out of the ice house', ring(ix, iy, 4, 6), { aggro: 14 }),
          reach('Pick up the generator belt at the Lakewood docks', dx, dy, 3, [['agnes', "(radio) Ice house is clear? Good. Now the belt — Lakewood docks, bait shed on the second pier."]], 300, { setup(M) { for (const [x, y] of ring(dx, dy, 3, 12)) M.spawnZombie(x, y, { aggro: 14, essential: false }); } }),
          reach('Bring the belt back to Agnes', gx, gy, 4)] }); } }
  // ---- Klaus Veen's club: Lights Up (Exhibition) ----
  { const dx0 = -853.2 + 5, dy0 = -1690 + 4;
    defs.push({ ...base, id: 'kv1_lights_up', giver: 'Nadia Okafor', title: 'Klaus Veen — Lights Up', faction: 'midway', start: [dx0, dy0], npcAt: [dx0 + 1.4, dy0 + 0.4, Math.PI / 2],
      look: { coat: 0x1a1a1e, hairc: 0x1a1210, skin: 0x8a5a3a, hatc: 0x6a2a9a, backpack: false },
      rep: { midway: 12, v_skate: 10 },
      briefing: [['nadia', "Nadia. I stage-manage for Klaus. Yes, that Klaus. No, you can't go backstage."],
        ['nadia', "We're on in two hours and the generator's dry. Klaus doesn't do acoustic sets — when he plays, the whole Exhibition lights up, and the dead stay out."],
        ['nadia', "There are jerry cans at the hall loading doors, A through D. Bring the fuel round to the generator behind the club. The clowns will hear it start. Be ready."],
        ['player', "Why me?"], ['nadia', "Because Klaus saw you skate the midway rail last week and said, and I quote, 'that one has taste.' He doesn't say that about people."]],
      debrief: [['nadia', "Listen to that. Lights, lasers, bass you can feel in your teeth. That's a Klaus Veen night."], ['klaus', "Nadia told me what you did. The night's on you — and the next one. Door's always open.", 'Klaus Veen'],
        ['nadia', "He means it. Veen Skate Supply will look after you too."]],
      objectives: [cpRun('Collect the jerry cans at the hall loading doors', [[-1130, -1750], [-1000, -1750], [-938, -1750]], 'Jerry cans'),
        reach('Fuel the generator behind the club', -880, -1722, 3, null, 200),
        clear('Hold off the clowns while it warms up', ring(-880, -1722, 5, 16), { aggro: 30, speed: 1.15 }, [['nadia', "(radio) It's running — and here they come. Keep them off it!"]]),
        reach('Back to Nadia at the club door', dx0, dy0, 3.5)] }); }
  // ---- The Omerta: Matinée (Broadway Theatre stage door; their own turf) ----
  { const ux = 268, uy = 366;
    defs.push({ ...base, id: 'om1_matinee', giver: 'Usher Fenwick', title: 'The Omerta — Matinée', faction: 'marquee', start: [ux, uy], npcAt: [ux + 1.2, uy + 0.6, Math.PI / 2],
      look: { coat: 0x5a1020, hairc: 0x101010, skin: 0xf0d8c8, hatc: 0x141414, backpack: false },
      rep: { marquee: 15, lanewatch: -5 },
      briefing: [['fenwick', "Ah. A walk-on. Usher Fenwick, at your service — and at Miss Asiimov's."],
        ['fenwick', "Tonight's matinée is sold out. Sold out of what, you ask? Seats. We have nothing else to sell."],
        ['fenwick', "The stage-door alley is crawling with the unrehearsed. Clear them. Then fetch the reel canister off the projection booth fire escape — the film must be shown."],
        ['player', "What's on?"], ['fenwick', "'Closing the Bridge.' A spectacular in one act. You'll recognise the ending."]],
      debrief: [['fenwick', "Bravo. The reel is threaded, the house is full, the dead are... reviewed."], ['zara', "Fenwick says you hit your marks. I notice people who hit their marks.", 'Zara Asiimov'],
        ['fenwick', "The Lane Watch won't like this. They never like anything. That's why they're not in the show."]],
      objectives: [clear('Clear the stage-door alley', [[240, 352], [242, 360], [238, 372], [241, 384]], { aggro: 16 }),
        reach('Grab the reel canister from the fire escape', 247, 378, 2.5, null, 250),
        reach('Deliver the reel to Fenwick', ux, uy, 3.5)] }); }
  // ---- Medic Ruth: House Calls ----
  { const ru = life?.medic, rp = pos(ru);
    if (rp) defs.push({ ...base, id: 'md1_house_calls', giver: 'Medic Ruth', title: 'Medic Ruth — House Calls', faction: 'lanewatch', start: rp, npcObj: ru,
      rep: { lanewatch: 10, buscrew: 5, railcrew: 5 },
      briefing: [['ruth', "You've been in here enough times that I should charge you rent. So instead, I'm going to put you to work."],
        ['ruth', "There's an ambulance stalled two streets over. The cooler in the back has the last insulin on this side of the river."],
        ['ruth', "Get the cooler, keep it upright, and get back here before the dead smell it. They always find the ambulances."],
        ['player', "What do I get?"], ['ruth', "Patched up for free. And the warm feeling of having been useful. Mostly the free part."]],
      debrief: [['ruth', "Still cold. You beautiful idiot. That's four people who see Christmas."], ['ruth', "Next time you come in bleeding, I'll be gentle. Probably."]],
      objectives: [reach('Get to the stalled ambulance', rp[0] + 60, rp[1] + 25, 5),
        clear('Clear the dead around the ambulance', ring(rp[0] + 60, rp[1] + 25, 4, 9)),
        reach('Grab the insulin cooler', rp[0] + 61.5, rp[1] + 25, 2.5, null, 250),
        reach('Bring the cooler back to Ruth', rp[0], rp[1], 3.5, [['ruth', "(radio) Got it? Walk, don't skate. Okay, skate. But carefully."]])] }); }
  for (const d of defs) MS.addDef(d);
  window.__QA && Object.assign(window.__QA, {
    jobs: () => defs.map(d => ({ id: d.id, giver: d.giver, start: d.start.map(v => +v.toFixed(1)) })),
    job: (id) => { const d = defs.find(d => d.id === id); if (!d) return 'no such job'; MS.S.done[d.id] = false; const P = MS.player; P.spawn(d.start[0] + 2, d.start[1], Math.PI); P.mode = 'walk'; P.sub = 'ground'; MS.start(d); return d.title; },
  });
  return defs;
}
