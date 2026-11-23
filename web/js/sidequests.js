// M13 side quests (t392u "side quests"): eight short East-side Strangers & Freaks jobs on the shared Missions system ('!' marker, walk
// up + T, objectives, leaderboard). Givers stand on real sidewalks (tools/m13_givers.py -> data/east/sidequests.json). Places: real
// names only where the business is closed (Emerald Casino, Lydia's Pub, Blockbuster); everything else is a person, not a brand.
// Ties to the new content: the M12b stunt ramps, the M12c casino cage, M12b bodies, M12d crates/pharmacy signs, the killer clowns.
// Rewards drop into the existing inventory via MS.give (weapons roll a random M14 finish when they first appear).
import { VOICES } from './dialogue.js';
import { ITEMS } from './items.js';
const ALIVE = (M) => M.zombies.filter(z => !z.userData.dead);
const near = (M, x, y, r) => Math.hypot(M.player.p.x - x, M.player.p.y - y) < r;
const cash = (M, n, why) => { M.S.cash = (M.S.cash || 0) + n; M.pop(`${n} caps — ${why}`, '#7ad86a'); };
const cpRun = (title, pts, hudT, cond, condMsg) => ({ title, setup(M) { for (const [x, y, r] of pts) M.checkpoint(x, y, r || 4); },
  hud(M) { return `${hudT || title} — ${pts.length - M.cps.filter(c => c.visible).length}/${pts.length}${cond && !cond(M) ? ` · ${condMsg}` : ''}`; },
  update(M) { const c = M.cps.find(c => c.visible); if (!c) return true; if (near(M, c.userData.x, c.userData.y, c.userData.r) && (!cond || cond(M))) { c.visible = false; M.active.score += 150; M.pop('CHECKPOINT +150'); } return !M.cps.some(c => c.visible); } });
const reach = (title, x, y, r = 3.5, lines, onReach) => ({ title, lines, setup(M) { M.checkpoint(x, y, r); }, update(M) { if (near(M, x, y, r)) { onReach?.(M); return true; } } });
const clear = (title, spots, opt = {}, lines) => ({ title, lines, setup(M, A) { A.armed = true; for (const [x, y] of spots) M.spawnZombie(x, y, { aggro: opt.aggro ?? 20, speed: opt.speed ?? 1.0 }); },
  hud(M) { return `${title} (${spots.length - ALIVE(M).length}/${spots.length})`; }, update(M) { return ALIVE(M).length === 0; } });
const ring = (x, y, n, r) => Array.from({ length: n }, (_, i) => [x + Math.cos(i / n * 6.283 + 0.7) * r, y + Math.sin(i / n * 6.283 + 0.7) * r]);
const fetchRun = (title, pts, what) => cpRun(title, pts, title, null, null);
export async function installSideQuests({ MS, life }) {
  if (!MS) return [];
  const Q = await fetch('data/east/sidequests.json?v=' + (window.__BUILD || '')).then(r => r.json()).catch(() => null); if (!Q) return [];
  Object.assign(ITEMS, {
    'Emerald High-Roller Chip': ITEMS['Emerald High-Roller Chip'] || { w: 1, h: 1, kg: 0.01, $: 500, cat: 'misc', desc: 'A green $5,000 plaque from the Emerald Casino cage. Nobody is cashing it now. Pawns well.' },
    "Kyle's Toque": ITEMS["Kyle's Toque"] || { w: 1, h: 1, kg: 0.1, $: 5, cat: 'misc', unique: true, desc: "A hand-knit Blades-blue toque with KYLE sewn inside. His mom wants you to keep it." },
  });
  const V = (k, name, pitch, wave = 'triangle', formant = 1000) => { VOICES[k] ||= { name, pitch, speed: 26, wave, vary: 0.14, formant, gain: 0.12 }; };
  V('lyle', 'Lyle Dufresne', 120, 'sawtooth', 700); V('marg', 'Marguerite (pit boss)', 210, 'triangle', 1050); V('kozak', 'Mrs. Kozak', 235, 'triangle', 1150); V('shawna', "Shawna (Lydia's)", 225);
  V('devin', 'Devin (Blockbuster)', 165, 'square', 900); V('gord', 'Ringmaster Gord', 110, 'sawtooth', 650); V('tyler', 'Tyler', 175, 'square', 950); V('doug', 'Pharmacist Doug', 140, 'triangle', 820);
  const base = { type: 'stranger', faction: null, rep: {}, once: true, anyShot: true, par: 480, timeLimit: 1200, failScore: -99999 };
  const at = (g) => ({ start: [g[1], g[2]], npcAt: [g[1], g[2], g[3] || 0] });
  const P = MS.player, defs = [];
  // 1) Lyle — Stunt Show (the 77 car ramps): three clean landings of 1 s+ air, at three different ramps
  { let n = 0, spots = []; const onLand = (e) => { const d = e.detail; if (!MS.active || MS.active.d.id !== 'sq_stunt' || d.airT < 1.0 || d.hard) return; if (spots.some(([x, y]) => Math.hypot(x - d.x, y - d.y) < 40)) { MS.pop('Same ramp — Lyle wants three different ones', '#ffb040'); return; } spots.push([d.x, d.y]); n++; MS.active.score += Math.round(d.airT * 300); MS.pop(`STUNT ${n}/3 — ${d.airT.toFixed(1)} s air`); };
    addEventListener('exhibit-carland', onLand);
    defs.push({ ...base, id: 'sq_stunt', giver: 'Lyle Dufresne', title: 'Lyle Dufresne — Stunt Show', ...at(Q.lyle), look: { coat: 0x2a2a6a, hatc: 0xd8d0c0 },
      briefing: [['lyle', "Kid. You ever see the demolition derby at the Ex? '89 to '04. Lyle Dufresne, car forty-one. That was me."], ['lyle', "Somebody's been building ramps all over town. Plywood, dirt, a tipped trailer on Taylor. Beautiful."],
        ['lyle', "One last show. Get a car, hit three different ramps and fly. One full second of air each, and land it clean — no pancakes."], ['player', "And the dead?"], ['lyle', "They're the crowd. Crowds scream. Go."]],
      debrief: [['lyle', "THAT is a show. Forty-one would've been proud. Here — my helmet money. And take the vest, I don't fit it no more."]],
      objectives: [{ title: 'Get behind the wheel of any car', hud: () => 'Get a car (walk up to one, F)', setup() { n = 0; spots = []; }, update: () => !!P.driving },
        { title: 'Land three jumps off three different ramps (1 s+ air, clean)', lines: [['lyle', "(yelling) The ramps are marked on nothing! Look for plywood!"]], hud: () => `Ramp jumps ${n}/3 — 1 s+ air, no hard landings`, update: () => n >= 3 },
        reach('Back to Lyle on Saskatchewan Crescent', Q.lyle[1], Q.lyle[2], 4)],
      onComplete(M) { cash(M, 400, "Lyle's helmet money"); M.give('Kevlar Vest'); } }); }
  // 2) Marguerite — The Cage (Emerald Casino, closed: real name): in through the RE door, crack the cashier cage, out, the pit bosses
  { const C = { x: -1212, y: -1693.3 }, emer = () => window.__INT?.list?.find(d => d.id === 'emerald'), inside = () => window.__INT?.inside && window.__INT.inside === emer(); let got = false;
    defs.push({ ...base, id: 'sq_cage', giver: 'Marguerite', title: 'Marguerite — The Cage', start: [C.x + 6, C.y + 5], npcAt: [C.x + 6, C.y + 5, 3.1], look: { coat: 0x1a1a1a, hairc: 0x8a2a1a },
      briefing: [['marg', "Twenty-two years on the floor at the Emerald. I know where the cage keys are, honey. Third drawer, under the float."], ['marg', "Night it happened, the count was in. Nobody ever came back for it."],
        ['marg', "You go in, you open the cage, you bring it out. We split it. And the pit bosses? They're still in their vests. Still on shift."], ['player', "Still on shift."], ['marg', "Forever, honey. Go on."]],
      debrief: [['marg', "Oh, look at that. Still banded. ...Keep the chip. Call it a tip. You were a lovely customer."]],
      objectives: [{ title: 'Get inside the Emerald Casino', hud: () => 'Go in through the front doors (E at the door)', setup() { got = false; }, update: () => inside() },
        { title: 'Crack the cashier cage (back left, behind the bars)', lines: [['marg', "(radio) Cage is past the slots, by the CASHIER sign. Third drawer."]], hud: () => 'Find the cashier cage — CASHIER sign, back of the floor',
          update(M) { const d = emer(); if (!inside() || !d?.O) return false; if (Math.hypot(P.p.x - (d.O.x + 4), P.p.y - (d.O.y + 29)) < 3.2) { got = true; M.active.score += 500; M.pop('THE COUNT — $1,200 in bands', '#7ad86a'); return true; } } },
        { title: 'Get back out to the parking lot', hud: () => 'Out the front doors', update: () => !window.__INT?.inside },
        clear('The pit bosses are on shift — put them down', ring(C.x, C.y + 14, 4, 9), { aggro: 30 }, [['marg', "Behind you! That's Mr. Pelletier — he never did like early checkouts."]]),
        reach('Bring the count to Marguerite', C.x + 6, C.y + 5, 3.5)],
      onComplete(M) { if (got) cash(M, 600, 'your half of the count'); M.give('Emerald High-Roller Chip'); M.give('.357 Revolver', 70 + Math.random() * 25); } }); }
  // 3) Mrs. Kozak — Kyle's Not Home (Lorne Ave): three places he'd go; the last is where he is
  { const s = Q.search; defs.push({ ...base, id: 'sq_kyle', giver: 'Mrs. Kozak', title: "Mrs. Kozak — Kyle's Not Home", ...at(Q.kozak), look: { coat: 0x6a4a6a, hairc: 0xb0aaa0, hatc: 0x6a2a2a },
      briefing: [['kozak', "You're the skateboard one. Kyle talks about you. He's fourteen. He went out Tuesday to see his friends and he isn't home."], ['kozak', "He goes three places. I wrote them down. Please. I can't go past the corner — my hip."],
        ['player', "I'll find him, Mrs. Kozak."]],
      debrief: [['kozak', "...Oh. Oh, his toque. I made that."], ['kozak', "Thank you for not lying to me. Take his bike. He'd want somebody to ride it. Keep the toque warm for him."]],
      objectives: [reach("First place: his friend's house", s[0][0] + 3, s[0][1], 4, [['kozak', "(phone) The first one is his friend Brandon's. If he's there tell him he's grounded."]]),
        reach('Second place: the shortcut', s[1][0] + 3, s[1][1], 4, [['player', "(nobody here — just his skateboard wheel in the grass)"]]),
        reach('Third place', s[2][0] + 3, s[2][1], 3, [['player', "(that's his toque. That's... him.)"]], (M) => M.pop("KYLE'S TOQUE", '#e8e8e8')),
        reach('Tell Mrs. Kozak', Q.kozak[1], Q.kozak[2], 3.5)],
      onComplete(M) { M.give('BMX Bike'); M.give("Kyle's Toque"); } }); }
  // 4) Shawna — Last Call (Lydia's Pub on Broadway, closed: real name): three crates of stock, then hold the door
  { const g = Q.lydia, c = Q.lydia_c; defs.push({ ...base, id: 'sq_lastcall', giver: "Shawna (Lydia's Pub)", title: "Shawna — Last Call at Lydia's", ...at(g), look: { coat: 0x1a1a1a, hairc: 0x3a2214 },
      briefing: [['shawna', "Lydia's is open. Don't laugh. Somebody has to keep a light on on Broadway."], ['shawna', "I'm out of everything. The liquor board truck tipped three cases all over Nutana. Crates, by the looks of them."],
        ['shawna', "Bring me three. And then stand at my door for a minute — they follow the noise of bottles."]],
      debrief: [['shawna', "Last call's back on. Here — the shotgun from under the bar. It's not loaded with rock salt any more."]],
      objectives: [cpRun('Haul three crates of stock (search the crates)', c, 'Crates of stock'), clear("Hold the door at Lydia's", ring(g[1], g[2], 4, 12), { aggro: 30 }), reach('Back to Shawna', g[1], g[2], 3.5)],
      onComplete(M) { M.give('Pump Shotgun', 60 + Math.random() * 35); M.give('Canned Beans'); cash(M, 120, 'tips jar'); } }); }
  // 5) Devin — Late Fees (Blockbuster, 8th St East, closed: real name): the overdue tapes are on the dead who rented them
  { const g = Q.bb, c = Q.bb_c; defs.push({ ...base, id: 'sq_latefees', giver: 'Devin (Blockbuster)', title: 'Devin — Late Fees', ...at(g), look: { coat: 0x1e3a8a, hatc: 0xf2c81e },
      briefing: [['devin', "Welcome to Blockbuster. We're... still open? Corporate never called. So I still do returns."], ['devin', "I've got overdue accounts. The system says they're on 8th, kind of... lying down. The tapes are on them."],
        ['devin', "Bring them back. Be kind, rewind. That's not a joke, I will check."]],
      debrief: [['devin', "Pirates of the Caribbean: At World's End. Pristine. Late fees waived. Here, staff pick — and this, from the lost-and-found."]],
      objectives: [cpRun(`Recover the overdue tapes from the renters (${c.length})`, c, 'Overdue tapes'), reach('Drop them in the return slot', g[1], g[2], 3.5)],
      onComplete(M) { cash(M, 150, 'store credit, cashed'); M.give('9mm Pistol', 55 + Math.random() * 40); M.give('Ball Cap'); } }); }
  // 6) Ringmaster Gord — Send in the Clowns (Exhibition midway): six Killer Clowns, anywhere
  { const g = Q.gord; let n = 0, seen = new Set(); defs.push({ ...base, id: 'sq_clowns', giver: 'Ringmaster Gord', title: 'Ringmaster Gord — Send in the Clowns', ...at(g), timeLimit: 1800, look: { coat: 0x8a1a1a, hatc: 0x1a1a1a },
      briefing: [['gord', "Forty years I booked the midway. Forty years of clowns. I hired every one of 'em."], ['gord', "Now look. Half-dead, laughing, and armed. They were my people. Put them down for me. Six of them. Make it quick."],
        ['player', "Pink and green blood, right?"], ['gord', "Greasepaint gets into everything, son."]],
      debrief: [['gord', "Six. Thank you. Here — the machete off my lion tamer. And the wig. Wear it to remember them, not to be one."]],
      objectives: [{ title: 'Put down six Killer Clowns (they patrol the streets in packs)', setup(M, A) { A.armed = true; n = 0; seen = new Set(); }, hud: () => `Killer Clowns put down ${n}/6`,
        update(M) { for (const c of life?.npcs || []) { const u = c.userData; if (!u.clown || !u.dead || seen.has(c)) continue; seen.add(c); if (Math.hypot(u.x - P.p.x, u.y - P.p.y) < 120) { n++; M.active.score += 200; M.pop(`CLOWN ${n}/6`, '#e85aa8'); } } return n >= 6; } },
        reach('Back to Gord at the midway gate', g[1], g[2], 4)],
      onComplete(M) { M.give('Machete', 75 + Math.random() * 25); M.give('Clown Wig'); } }); }
  // 7) Tyler — Crescent Line: a skate line down Saskatchewan Crescent East, on the board the whole way, 2,500 trick points
  { const g = Q.tyler, c = Q.tyler_c; let s0 = 0; const onBoard = () => P.mode === 'skate'; defs.push({ ...base, id: 'sq_skate', giver: 'Tyler', title: 'Tyler — Crescent Line', ...at(g), par: 150, timeLimit: 240, look: { coat: 0x3a6a3a, hatc: 0x1a1a1a },
      briefing: [['tyler', "Dude. Crescent's the best line in the city. River on one side, mansions on the other, nobody's out walking their dog any more."], ['tyler', "Board the whole way down to the third bench, and land 2,500 in tricks before the end. Do that and you're on the tape."]],
      debrief: [['tyler', "SICK. That's going on the tape. Here, my old shoes, they're broken in. And my lunch money, I guess, money's weird now."]],
      objectives: [{ ...cpRun('Skate the Crescent line (board only)', c, 'Crescent line', onBoard, 'GET ON THE BOARD'), setup(M) { for (const [x, y] of c) M.checkpoint(x, y, 5); s0 = P.score || 0; } },
        { title: 'Land 2,500 trick points on the line', hud: () => `Tricks ${Math.max(0, (P.score || 0) - s0)}/2500`, update: () => (P.score || 0) - s0 >= 2500 },
        reach('Back to Tyler', g[1], g[2], 4)],
      onComplete(M) { M.give('Skate Shoes'); cash(M, 60, "Tyler's lunch money"); } }); }
  // 8) Pharmacist Doug — Cold Chain (the M12d PHARMACY storefront): three coolers of insulin out of the crates around Nutana
  { const g = Q.doug, c = Q.doug_c; defs.push({ ...base, id: 'sq_meds', giver: 'Pharmacist Doug', title: 'Pharmacist Doug — Cold Chain', ...at(g), timeLimit: 900, look: { coat: 0xe8e8e8, hairc: 0x5a5a5a },
      briefing: [['doug', "I've got diabetics on three streets who'll be in trouble by Friday. The insulin coolers were on a delivery van that never made it to my door."], ['doug', "The driver stashed them in crates when he ran. Three of them. Cold's on our side, November's a fridge."], ['doug', "Fifteen minutes. Please."]],
      debrief: [['doug', "Still cold. You just saved — I don't know. A lot of people. Take what you need off the shelf. No prescription."]],
      objectives: [cpRun('Recover the three insulin coolers', c, 'Insulin coolers'), reach('Back to the pharmacy', g[1], g[2], 3.5)],
      onComplete(M) { M.give('First Aid Kit'); M.give('First Aid Kit'); M.give('Painkillers'); M.give('Stim Shot'); } }); }
  // 9) m24 item 4 (user t410u): 50 Cent cameo. Stranded in the 0.63 lot at 835 Broadway (Main St corner); wants five bottles of
  //    Vitaminwater Formula 50 (the grape flavour named for him, 2009). Non-explicit, no lyrics, no voice clips (the game's synth babble only).
  { const g = ['fifty', 243.6, 211.2, 0], F = 'Vitaminwater: Formula 50', need = 5, have = () => M0.S.inv?.[F] || 0; let M0 = MS;
    V('fifty', '50 Cent', 105, 'sawtooth', 620);
    ITEMS["Fifty's Chain"] ||= { w: 1, h: 1, kg: 0.3, $: 150, cat: 'misc', unique: true, desc: "A heavy gold chain. 'Consider it a thank-you. Stay hydrated.' — 50" };
    defs.push({ ...base, id: 'sq_fifty', giver: '50 Cent', title: '50 Cent — Formula 50', ...at(g), timeLimit: 1500, look: { coat: 0x16181c, pants: 0x2a3446, hat: false, hairc: 0x141414, skin: 0x6a4630, fitted: 0x101012, tee: 0xf2f2ee, chain: true, stocky: true, plain: true, backpack: false },
      briefing: [['fifty', "Hey. Yeah, it's me. Tour wrapped in Saskatoon the week everything went sideways, and my driver took the truck keys and the cooler and ran."],
        ['fifty', "Here's the thing. I don't drink anything but Formula 50. Grape. My flavour. I'm down to zero."],
        ['fifty', "Those things keep circling the lot. Clear them off, then bring me five bottles. The 0.63 on 8th has a Vitaminwater machine, and fridges still have some."]],
      debrief: [['fifty', "That's what I'm talking about. Cold, too. Here, caps for your trouble, and something for the neck."], ['fifty', "Stay hydrated, stay alive. I'll be right here."]],
      objectives: [clear('Clear the 0.63 lot', ring(252, 203, 5, 7), { aggro: 18, speed: 0.9 }),
        { title: `Bring 50 Cent ${need} Formula 50`, setup(M) { M0 = M; M.checkpoint(g[1], g[2], 3.5); }, hud: () => `Formula 50 ${Math.min(have(), need)}/${need}${have() >= need ? ' · back to 50' : ''}`,
          update(M) { if (have() >= need && near(M, g[1], g[2], 3.5)) { M.S.inv[F] -= need; return true; } } }],
      onComplete(M) { M.S.inv["Fifty's Chain"] = (M.S.inv["Fifty's Chain"] || 0) + 1; M.pop("Fifty's Chain → bag (Tab)"); cash(M, 250, '50 Cent'); } }); }   // chain goes straight to the bag (M.give would put a non-weapon in an empty hand slot)
  for (const d of defs) MS.addDef(d);
  console.log('sidequests:', defs.length); return defs;
}
