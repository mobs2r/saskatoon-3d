// t367u/t368u ARSENAL + CONDITION. Every gun is an early-2000s (pre-2007) design a Saskatoon survivor could plausibly find in
// Nov 2007: farm guns, hunting rifles, police/CF issue, gang pieces. Fields:
//   cal   ammo pool key (CALIBRES in items.js; shared per calibre)   model  held model (playerfx.js)   icon  HUD icon (icons/*.svg)
//   clip  magazine/tube   dmg  NPC/boss damage per hit (guns: 2 = old baseline)   spr  base spread mult   wear  condition % lost per shot
//   big   can take heads/limbs at range   rar  rarity (common/uncommon/rare/military/unique)   w,h,kg,$  grid size, weight, base value
// Melee: wear per hit; the Swordsman's Sword (sharp) and the Hockey Stick (blunt) stay the class tops (items.js MELEE).
export const RARITY = { common: '#4a4a44', uncommon: '#2f5a32', rare: '#2c4a78', military: '#6a5a24', unique: '#6a2a6a' };
export const GUNS = {
  // --- handguns ---
  '9mm Pistol': { cal: 'pistol', model: 'pistol', icon: 'pistol-gun', clip: 13, dmg: 2, spr: 1, wear: 0.35, w: 2, h: 1, kg: 0.9, $: 380, rar: 'common', desc: 'Browning Hi-Power pattern, 9 mm. The CF sidearm since forever; plenty walked off bases.' },
  'Glock 17': { cal: 'pistol', model: 'pistol', icon: 'pistol-gun', clip: 17, dmg: 2, spr: 0.95, wear: 0.25, w: 2, h: 1, kg: 0.7, $: 450, rar: 'uncommon', desc: 'Polymer 9 mm, 17 rounds. Police-style. Shrugs off neglect.' },
  'Beretta 92FS': { cal: 'pistol', model: 'pistol', icon: 'pistol-gun', clip: 15, dmg: 2, spr: 0.9, wear: 0.3, w: 2, h: 1, kg: 0.95, $: 480, rar: 'uncommon', desc: '9 mm, 15 rounds, open-top slide. Every action movie of the 90s.' },
  '.357 Revolver': { cal: 'revolver', model: 'revolver', icon: 'revolver', clip: 6, dmg: 3, spr: 0.9, wear: 0.3, w: 2, h: 1, kg: 1.1, $: 560, rar: 'uncommon', desc: 'Six shots of .357 Magnum. Make them count.' },
  'Desert Eagle .50': { cal: '50ae', model: 'deagle', icon: 'pistol-gun', clip: 7, dmg: 4, spr: 1.3, wear: 0.6, big: true, w: 2, h: 1, kg: 2.0, $: 1400, rar: 'rare', desc: '.50 Action Express. Absurd, heavy, loud. An Omerta status symbol.' },
  // --- rimfire / bolt / lever ---
  'Ruger 10/22': { cal: '22', model: 'rifle22', icon: 'rifle', clip: 10, dmg: 1, spr: 0.7, wear: 0.15, long: true, w: 1, h: 4, kg: 2.3, $: 240, rar: 'common', desc: '.22 LR rotary-mag carbine. Gophers, crows, and now this.' },
  'Hunting Rifle': { cal: 'rifle', model: 'rifle', icon: 'rifle', clip: 5, dmg: 4, spr: 0.4, wear: 0.4, big: true, long: true, w: 1, h: 4, kg: 3.6, $: 650, rar: 'common', desc: 'Bolt-action .30-06. Slow, honest, loud.' },
  'Remington 700': { cal: 'rifle', model: 'rifle', icon: 'rifle', clip: 4, dmg: 5, spr: 0.3, wear: 0.35, big: true, long: true, w: 1, h: 4, kg: 3.9, $: 950, rar: 'rare', desc: 'Scoped .30-06 bolt gun. Deer-camp accurate.' },
  'Lee-Enfield No.4': { cal: '303', model: 'enfield', icon: 'rifle', clip: 10, dmg: 4, spr: 0.45, wear: 0.3, big: true, long: true, w: 1, h: 4, kg: 4.1, $: 520, rar: 'uncommon', desc: '.303 British, ten rounds, grandpa\'s from the Legion. Every Sask farmhouse has one behind the door.' },
  "Frost's Rifle": { cal: 'frost', model: 'frost', icon: 'rifle', clip: 5, dmg: 6, spr: 0.2, wear: 0.06, big: true, long: true, w: 1, h: 4, kg: 3.8, $: 0, rar: 'unique', unique: true, desc: "Peter Frost's scoped bolt-action, .30-06 match. The best rifle in the city." },
  // --- shotguns ---
  'Pump Shotgun': { cal: 'shotgun', model: 'shotgun', icon: 'sawed-off-shotgun', clip: 5, dmg: 4, spr: 1.6, wear: 0.4, big: true, long: true, w: 1, h: 4, kg: 3.4, $: 520, rar: 'common', desc: '12-gauge pump. Opens doors and arguments.' },
  'Mossberg 500': { cal: 'shotgun', model: 'shotgun', icon: 'sawed-off-shotgun', clip: 6, dmg: 4, spr: 1.5, wear: 0.35, big: true, long: true, w: 1, h: 4, kg: 3.2, $: 560, rar: 'common', desc: '12-gauge pump, tang safety. Canadian Tire had a rack of them.' },
  'Remington 870': { cal: 'shotgun', model: 'shotgun', icon: 'sawed-off-shotgun', clip: 6, dmg: 4, spr: 1.4, wear: 0.3, big: true, long: true, w: 1, h: 4, kg: 3.6, $: 620, rar: 'uncommon', desc: '12-gauge pump, police "Express" finish. Built like a tractor.' },
  'Coach Gun': { cal: 'shotgun', model: 'coach', icon: 'sawed-off-shotgun', clip: 2, dmg: 5, spr: 1.7, wear: 0.45, big: true, long: true, w: 1, h: 4, kg: 3.0, $: 380, rar: 'common', desc: 'Side-by-side 12-gauge, exposed hammers. Two barrels, no excuses.' },
  'Sawn-Off': { cal: 'shotgun', model: 'sawnoff', icon: 'sawed-off-shotgun', clip: 2, dmg: 5, spr: 2.3, wear: 0.6, big: true, w: 2, h: 2, kg: 2.2, $: 260, rar: 'common', desc: 'Somebody took a hacksaw to a coach gun. Raider favourite. Brutal up close.' },
  // --- SMGs ---
  'MP5': { cal: 'smg', model: 'mp5', icon: 'uzi', clip: 30, dmg: 2, spr: 0.9, wear: 0.12, auto: true, w: 2, h: 2, kg: 2.5, $: 1800, rar: 'military', desc: 'H&K 9 mm SMG. Lane Watch tactical issue, roller-delayed, sweet-shooting.' },
  'Uzi': { cal: 'smg', model: 'smg', icon: 'uzi', clip: 32, dmg: 2, spr: 1.3, wear: 0.15, auto: true, w: 2, h: 1, kg: 3.5, $: 1100, rar: 'uncommon', desc: '9 mm open-bolt SMG. Sprays. The Omerta love the look.' },
  // --- rifles ---
  'C7 Carbine': { cal: 'ar', model: 'ar', icon: 'ak47', clip: 30, dmg: 3, spr: 0.7, wear: 0.12, auto: true, big: true, long: true, w: 1, h: 4, kg: 3.3, $: 2400, rar: 'military', desc: 'Lane Watch issue. 5.56, semi/auto. Kestrel stamps on the receiver.' },
  'Mini-14': { cal: 'ar', model: 'mini14', icon: 'rifle', clip: 20, dmg: 3, spr: 0.65, wear: 0.15, big: true, long: true, w: 1, h: 4, kg: 2.9, $: 900, rar: 'uncommon', desc: 'Ruger ranch rifle, 5.56, wood stock. Coyote control.' },
  'AK-47': { cal: '762', model: 'ak', icon: 'ak47', clip: 30, dmg: 3, spr: 1.0, wear: 0.1, auto: true, big: true, long: true, w: 1, h: 4, kg: 4.3, $: 1600, rar: 'rare', desc: '7.62x39, stamped receiver, Bulgarian import. It will never stop working.' },
  'SKS': { cal: '762', model: 'sks', icon: 'rifle', clip: 10, dmg: 3, spr: 0.75, wear: 0.15, big: true, long: true, w: 1, h: 4, kg: 3.9, $: 420, rar: 'common', desc: 'Surplus 7.62x39 carbine, folding bayonet. $199 at the gun show in \'05.' },
  'C9 LMG': { cal: 'ar', model: 'lmg', icon: 'machine-gun', clip: 100, dmg: 3, spr: 1.2, wear: 0.08, auto: true, big: true, long: true, w: 2, h: 4, kg: 7.5, $: 4200, rar: 'military', desc: 'Lane Watch squad automatic, 5.56 belt-fed. Heavy. Very persuasive.' },
  // --- quiet ---
  'Compound Bow': { cal: 'arrow', model: 'bow', icon: 'rifle', clip: 1, dmg: 4, spr: 0.5, wear: 0.2, silent: true, long: true, w: 1, h: 4, kg: 1.9, $: 450, rar: 'uncommon', desc: 'Hunting compound bow, 60 lb draw. Silent. Arrows can be pulled back out of the dead.' },
};
// melee items carry wear too (per hit)
export const MELEE_WEAR = { "Swordsman's Sword": 0.08, 'Hockey Stick': 0.6, 'Baseball Bat': 0.7, 'Machete': 0.5, 'Crowbar': 0.25, 'Golf Club': 1.2 };
// m27 (t424u "make everything a weapon", Dead Rising): street junk you can pick up (X), swing, and throw (Z). Each has its own stats and
// breaks for good when its condition runs out (wear = condition lost per hit; 100 = smashes on the first hit). mel.ko = chance a swing
// kills outright (otherwise it staggers; kd = chance that stagger floors them); thr = thrown: ko / kd / fragile (shatters on impact).
// heavy junk is carried two-handed (slower walk via its weight). Names: parody for businesses still operating (StarPhoenix, Canada Post).
export const PROPS = {
  'Traffic Cone': { key: 'cone', icon: 'p_cone', w: 1, h: 2, kg: 2.2, $: 2, wear: 13, mel: { cls: 'blunt', dmg: 1, boss: 1, ko: 0.12, kd: 0.25 }, thr: { ko: 0.05, kd: 0.5 }, desc: 'City of Saskatoon road cone. Hits like a pillow, but sometimes it ends up on their head.', quips: ['CONE ZONE!', 'BONK.', 'PYLON!'] },
  'Trash Can': { key: 'trashcan', icon: 'p_trashcan', w: 2, h: 2, kg: 7, $: 4, wear: 10, heavy: true, mel: { cls: 'blunt', dmg: 2, boss: 1, ko: 0.45, kd: 0.85 }, thr: { ko: 0.3, kd: 1 }, desc: 'Galvanised steel bin, lid rattling. Loud, heavy, honest.', quips: ['CLANG!', 'TAKE OUT THE TRASH', 'GARBAGE DAY'] },
  'Park Bench': { key: 'bench', icon: 'p_bench', w: 3, h: 2, kg: 34, $: 10, wear: 25, heavy: true, mel: { cls: 'blunt', dmg: 3, boss: 2, ko: 0.8, kd: 1 }, thr: { ko: 0.7, kd: 1 }, desc: 'A whole Broadway bench, memorial plaque and all. Two hands. Clears a sidewalk.', quips: ['HAVE A SEAT!', 'BENCHED!', 'IN LOVING MEMORY'] },
  'Stop Sign': { key: 'stopsign', icon: 'p_sign', w: 1, h: 4, kg: 4.5, $: 6, wear: 9, mel: { cls: 'blunt', dmg: 2, boss: 1, ko: 0.6, kd: 0.6 }, thr: { ko: 0.4, kd: 0.8 }, desc: 'Octagon on a snapped post. Long reach. Full stop.', quips: ['STOP!', 'FULL STOP', 'YIELD? NO.'] },
  'Folding Chair': { key: 'chair', icon: 'p_chair', w: 2, h: 2, kg: 3.5, $: 5, wear: 20, mel: { cls: 'blunt', dmg: 1, boss: 1, ko: 0.3, kd: 0.75 }, thr: { ko: 0.15, kd: 0.8 }, desc: 'Steel church-hall folding chair. A wrestling classic.', quips: ['CHAIR SHOT!', 'FROM THE TOP ROPE', 'SIT DOWN'] },
  'Jones Soda Bottle': { key: 'bottle', icon: 'p_bottle', w: 1, h: 1, kg: 0.5, $: 1, wear: 100, mel: { cls: 'blunt', dmg: 1, boss: 1, ko: 0.2, kd: 0.2 }, thr: { ko: 0.1, kd: 0.3, fragile: true }, desc: 'Empty Jones Soda glass bottle, photo label still on. One good smash.', quips: ['SMASH!', 'CHEERS!', 'LAST CALL'] },
  '2x4 Board': { key: 'board2x4', icon: 'p_board', w: 1, h: 4, kg: 2.4, $: 2, wear: 11, mel: { cls: 'blunt', dmg: 2, boss: 1, ko: 0.5, kd: 0.5 }, thr: { ko: 0.2, kd: 0.6 }, desc: 'Construction-grade SPF 2x4, nail still in one end.', quips: ['THWACK!', 'BOARD MEETING', 'TIMBER!'] },
  'Community Mailbox': { key: 'mailbox', icon: 'p_mailbox', w: 2, h: 3, kg: 28, $: 8, wear: 25, heavy: true, mel: { cls: 'blunt', dmg: 3, boss: 2, ko: 0.75, kd: 1 }, thr: { ko: 0.6, kd: 1 }, desc: 'Canuck Post red street letterbox, ripped off its bolts. Return to sender.', quips: ['RETURN TO SENDER!', 'SPECIAL DELIVERY', 'POSTAGE DUE'] },
  'Newspaper Box': { key: 'newsbox', icon: 'p_newsbox', w: 2, h: 2, kg: 16, $: 6, wear: 17, heavy: true, mel: { cls: 'blunt', dmg: 2, boss: 2, ko: 0.6, kd: 1 }, thr: { ko: 0.5, kd: 1 }, desc: 'StarFeenix coin box. Front page: OUTBREAK SPREADS EAST OF THE RIVER.', quips: ['EXTRA! EXTRA!', 'HEADLINE!', 'READ ALL ABOUT IT'] },
  'Shopping Cart': { key: 'cart', icon: 'p_cart', w: 3, h: 3, kg: 15, $: 5, wear: 12, heavy: true, mel: { cls: 'blunt', dmg: 2, boss: 1, ko: 0.4, kd: 1 }, thr: { ko: 0.35, kd: 1 }, desc: 'A wobbly-wheeled cart from the 8th St grocery. Ram them.', quips: ['CLEAN UP, AISLE 8!', 'PRICE CHECK', 'RAMMED!'] },
  'Acoustic Guitar': { key: 'guitar', icon: 'p_guitar', w: 1, h: 4, kg: 2.1, $: 30, wear: 34, mel: { cls: 'blunt', dmg: 2, boss: 1, ko: 0.35, kd: 0.6 }, thr: { ko: 0.2, kd: 0.6 }, desc: 'Cheap dreadnought from a Broadway busker. Plays one last chord on every head.', quips: ['TWANNG!', 'ENCORE!', 'ROCK OUT'] },
  'Lamp Globe': { key: 'globe', icon: 'p_globe', w: 1, h: 1, kg: 1.4, $: 2, wear: 100, mel: { cls: 'blunt', dmg: 1, boss: 1, ko: 0.25, kd: 0.4 }, thr: { ko: 0.15, kd: 0.5, fragile: true }, desc: 'Frosted acorn globe off a Broadway lamp standard. Fragile. Satisfying.', quips: ['LIGHTS OUT!', 'POP!', 'SHATTER'] },
  'Snow Shovel': { key: 'shovel', icon: 'p_shovel', w: 1, h: 4, kg: 1.8, $: 12, wear: 7, mel: { cls: 'blunt', dmg: 2, boss: 1, ko: 0.6, kd: 0.6, pop: 0.05 }, thr: { ko: 0.25, kd: 0.6 }, desc: 'Late November in Saskatoon: there is one on every porch. Flat-bladed. Ringing.', quips: ['SHOVELLED!', 'CLONNG!', 'WINTER IS COMING'] },
  'Curling Broom': { key: 'broom', icon: 'p_broom', w: 1, h: 4, kg: 0.7, $: 15, wear: 20, mel: { cls: 'blunt', dmg: 1, boss: 1, ko: 0.08, kd: 0.2 }, thr: { ko: 0.05, kd: 0.3 }, desc: 'Brier-weekend synthetic broom. Useless. Glorious. HURRY HARD!', quips: ['HURRY HARD!', 'SWEEP! SWEEP!', 'HARD! HARD!'] },
  // m29 mall junk (Dead Rising: the stores are the armoury)
  'Frying Pan': { key: 'pan', icon: 'p_pan', w: 1, h: 2, kg: 1.6, $: 18, wear: 30, mel: { cls: 'blunt', dmg: 2, boss: 1, ko: 0.45, kd: 0.6 }, thr: { ko: 0.3, kd: 0.7 }, desc: 'Cast-iron skillet off a mall kitchen-store endcap. The sound alone is worth it.', quips: ['PANNNG!', 'SIZZLE!', "WHAT'S COOKING"] },
  'Pipe Wrench': { key: 'wrench', icon: 'p_wrench', w: 1, h: 3, kg: 2.3, $: 22, wear: 45, mel: { cls: 'blunt', dmg: 2, boss: 2, ko: 0.6, kd: 0.5 }, thr: { ko: 0.35, kd: 0.6 }, desc: '18-inch steel pipe wrench from the hardware aisle. Plumbing, but for skulls.', quips: ['TIGHTENED!', 'RIGHTY-TIGHTY', 'CLUNK!'] },
  'Mannequin': { key: 'mannequin', icon: 'p_mannequin', w: 2, h: 4, kg: 9, $: 3, wear: 16, heavy: true, mel: { cls: 'blunt', dmg: 2, boss: 1, ko: 0.45, kd: 1 }, thr: { ko: 0.35, kd: 1 }, desc: 'Fibreglass display dummy, still wearing a clearance-rack sweater. Two hands. They hate it.', quips: ['DUMMY!', 'FASHION VICTIM', 'MARKDOWN!'] },
  'Potted Plant': { key: 'plant', icon: 'p_plant', w: 2, h: 2, kg: 6, $: 4, wear: 100, heavy: true, mel: { cls: 'blunt', dmg: 2, boss: 1, ko: 0.5, kd: 0.9 }, thr: { ko: 0.4, kd: 1, fragile: true }, desc: 'Concourse ficus in a glazed pot. Breaks into dirt and shards on the first good hit.', quips: ['POTTED!', 'PLANTED!', 'THAT\'S A FICUS'] },
  'Toy Robot': { key: 'robot', icon: 'p_robot', w: 1, h: 2, kg: 0.8, $: 12, wear: 26, mel: { cls: 'blunt', dmg: 1, boss: 1, ko: 0.1, kd: 0.25 }, thr: { ko: 0.06, kd: 0.4 }, desc: 'Battery walking robot from the toy store, eyes still blinking. Pure comedy.', quips: ['BEEP BOOP!', 'DESTROY!', 'BATTERIES NOT INCLUDED'] },
};
for (const [n, p] of Object.entries(PROPS)) MELEE_WEAR[n] = p.wear;
export const isUnique = (n) => !!(GUNS[n]?.unique || /Swordsman's Sword|Frost's Rifle/.test(n || ''));
export const wearOf = (n) => GUNS[n]?.wear ?? MELEE_WEAR[n] ?? 0.5;
// condition effects: below 60 % spread opens up (to 2.2x at 0), damage falls off (to 50 % at 0), and below 50 % guns jam (to 25 %/shot)
export const condSpread = (c) => c >= 60 ? 1 : 1 + (60 - c) / 60 * 1.2;
export const condDmg = (c) => c >= 60 ? 1 : 0.5 + 0.5 * c / 60;
export const condJam = (c) => c >= 50 ? 0 : (50 - c) / 50 * 0.25;
// value scales with condition (Fallout: worthless when broken, full price at 100)
export const condValue = (base, c) => Math.round(base * (0.15 + 0.85 * Math.max(0, c) / 100) * (c <= 0 ? 0.3 : 1));
// Fallout 3 repair: duplicate of the same item is consumed; the kept one gains a share of the donor's condition (with loss), cap 100
export const repairGain = (keep, donor, skill = 0.6) => Math.min(100, keep + Math.max(5, donor * skill));
// loot wear: found weapons are worn (most 25-75 %), uniques arrive near mint
export const lootCond = (n, r = Math.random) => isUnique(n) ? 100 : Math.round(15 + 70 * (r() + r()) / 2);
// faction loot tables (weighted)
export const LOOT = {
  lanewatch: [['C7 Carbine', 3], ['MP5', 3], ['C9 LMG', 1], ['9mm Pistol', 3], ['Remington 870', 2]],
  marquee: [['Glock 17', 3], ['Beretta 92FS', 3], ['Desert Eagle .50', 1], ['Uzi', 3], ['Mossberg 500', 2], ['Remington 870', 1], ['Coach Gun', 1]],
  raider: [['Sawn-Off', 4], ['SKS', 3], ['AK-47', 2], ['Coach Gun', 2], ['Machete', 2], ['Crowbar', 2]],
  civ: [['Ruger 10/22', 3], ['Lee-Enfield No.4', 2], ['Hunting Rifle', 2], ['Mini-14', 1], ['Pump Shotgun', 2], ['Compound Bow', 1], ['Baseball Bat', 2], ['Crowbar', 1]],
  farm: [['Lee-Enfield No.4', 3], ['Ruger 10/22', 3], ['Coach Gun', 2], ['Mini-14', 1], ['Hunting Rifle', 2], ['Remington 700', 1]],
};
export const pickLoot = (table, r = Math.random) => { const T = LOOT[table] || LOOT.civ, tot = T.reduce((a, [, w]) => a + w, 0); let x = r() * tot; for (const [n, w] of T) { if ((x -= w) <= 0) return n; } return T[0][0]; };
