import { GUNS, PROPS } from './weapons.js';
import { DRINKS } from './drinks_data.js';
// Item database (2007-appropriate): grid size (w x h cells), weight (kg), value ($), category, effects. Shared by the backpack
// inventory, the ammo belt, stores and enemy loot. Clothing carries a wardrobe slot + look; faction gear is DROP-ONLY.
export const ITEMS = {
  // --- long guns / guns (carried on the pack's side mounts when equipped, otherwise they eat grid space) ---
  'Hunting Rifle': { w: 1, h: 4, kg: 3.6, $: 650, cat: 'weapon', cal: 'rifle', rifle: true, desc: 'Bolt-action .30-06. Slow, honest, loud.' },
  'C7 Carbine': { w: 1, h: 4, kg: 3.3, $: 2400, cat: 'weapon', cal: 'ar', rifle: true, desc: 'Lane Watch issue. 5.56, semi/auto. Kestrel stamps on the receiver.' },
  'Pump Shotgun': { w: 1, h: 4, kg: 3.4, $: 520, cat: 'weapon', cal: 'shotgun', rifle: true, desc: '12-gauge pump. Opens doors and arguments.' },
  "Frost's Rifle": { w: 1, h: 4, kg: 4.1, $: 0, cat: 'weapon', cal: 'frost', rifle: true, unique: true, desc: "Peter Frost's scoped bolt-action. Walnut stock worn pale where his cheek rested. The best rifle in the city." },
  '9mm Pistol': { w: 2, h: 1, kg: 0.9, $: 380, cat: 'weapon', cal: 'pistol', desc: 'Compact 9 mm. 12-round mag.' },
  '.357 Revolver': { w: 2, h: 1, kg: 1.1, $: 560, cat: 'weapon', cal: 'revolver', desc: 'Six shots. Make them count.' },
  'Golf Club': { w: 1, h: 3, kg: 0.4, $: 140, cat: 'weapon', cal: 'golf', desc: 'Driver. Tees off golf balls as projectiles (needs balls on the belt); a sad little melee when you run out.' },
  'Baseball Bat': { w: 1, h: 3, kg: 0.9, $: 60, cat: 'weapon', melee: true, desc: 'Louisville-style ash bat.' },
  'Hockey Stick': { w: 1, h: 4, kg: 0.6, $: 45, cat: 'weapon', melee: true, desc: 'Taped blade. Canadian standard issue. The hardest-hitting blunt weapon there is: a full swing can pop a head clean off.' },
  "Swordsman's Sword": { w: 1, h: 4, kg: 1.3, $: 0, cat: 'weapon', melee: true, unique: true, desc: 'Taken from the madman on the Traffic Bridge pier. The sharpest blade in Saskatoon: takes limbs and heads.' },
  'Machete': { w: 1, h: 3, kg: 0.7, $: 35, cat: 'weapon', melee: true, desc: '18-inch Tramontina machete from the hardware aisle. Takes the odd arm.' },
  'Crowbar': { w: 1, h: 3, kg: 1.6, $: 25, cat: 'weapon', melee: true, desc: 'Steel wrecking bar. Opens crates, cars and skulls. Nearly indestructible.' },
  'Skateboard': { w: 1, h: 3, kg: 1.9, $: 120, cat: 'board', desc: 'Popsicle deck, 8.0". Rides on your back when you walk.' },
  'BMX Bike': { w: 3, h: 3, kg: 11, $: 280, cat: 'ride', ride: 'bike', desc: '20" freestyle BMX. Rideable.' },
  'Kick Scooter': { w: 1, h: 3, kg: 3.2, $: 110, cat: 'ride', ride: 'scooter', desc: 'Aluminium kick scooter. Rideable, folds onto the pack.' },
  // --- consumables ---
  'Pizza Slice (0.63)': { w: 1, h: 1, kg: 0.2, $: 4, cat: 'food', heal: 20, desc: "0.63's pepperoni from the warmer. The Omerta would kill for it. Literally. +20 HP." },
  'Canned Beans': { w: 1, h: 1, kg: 0.45, $: 3, cat: 'food', heal: 15, desc: 'Brown beans in tomato sauce. +15 HP.' },
  "Coffee (Vlad Norton's)": { w: 1, h: 1, kg: 0.4, $: 2, cat: 'food', heal: 10, buff: { push: 1, t: 45 }, desc: 'Double-double. +10 HP and a 45 s skate push boost.' },
  "Donut (Vlad Norton's)": { w: 1, h: 1, kg: 0.1, $: 1, cat: 'food', heal: 10, desc: 'Honey dip. +10 HP.' },
  'Big Slurpee-ish (0.63)': { w: 1, h: 1, kg: 0.6, $: 2, cat: 'food', heal: 12, buff: { dmgRes: 0.15, t: 20 }, desc: 'The "Big Slush". Brain freeze: +12 HP and you feel 15% less pain for 20 s.' },
  'First Aid Kit': { w: 2, h: 1, kg: 0.6, $: 45, cat: 'med', heal: 60, desc: '+60 HP.' },
  'Bandages': { w: 1, h: 1, kg: 0.1, $: 8, cat: 'med', heal: 25, desc: '+25 HP.' },
  'Painkillers': { w: 1, h: 1, kg: 0.05, $: 15, cat: 'drug', buff: { dmgRes: 0.35, t: 45 }, desc: 'Take 35% less damage for 45 s.' },
  'Stim Shot': { w: 1, h: 1, kg: 0.05, $: 30, cat: 'drug', buff: { speed: 1.2, dmgRes: 0.2, t: 30 }, desc: '+20% speed and 20% less damage for 30 s. Heart racing.' },
  'Jerry Can': { w: 2, h: 2, kg: 2.4, $: 6, cat: 'tool', desc: 'Red 10 L jerry can of gas. G next to (or in) a car you drive pours it in: +45% tank. Siphon parked cars or buy one at the pumps.' },
  // --- packs (inventory upgrades) ---
  'Fanny Pack': { w: 2, h: 1, kg: 0.3, $: 25, cat: 'pack', grid: [0, 1], desc: 'Adds a row of waist pouches (+1 row).' },
  'Hiking Pack': { w: 2, h: 2, kg: 1.4, $: 90, cat: 'pack', grid: [8, 5], desc: '40 L hiking pack: 8 x 5 grid, carries more before you feel it (+6 kg).', cap: 6 },
  'Army Ruck': { w: 2, h: 2, kg: 2.1, $: 160, cat: 'pack', grid: [9, 6], desc: 'Kestrel-surplus ruck: 9 x 6 grid (+10 kg).', cap: 10 },
  // --- armour / clothing (wardrobe slots: head, torso, legs, shoes, acc) ---
  'Kevlar Vest': { w: 2, h: 2, kg: 3.5, $: 600, cat: 'armour', armor: 50, slot: 'torso', look: { coat: 0x2a3a2a }, desc: 'Level II soft armour. +50 armour.' },
  'Toque': { w: 1, h: 1, kg: 0.1, $: 12, cat: 'clothing', slot: 'head', look: { hat: 'toque' }, desc: 'Knit toque.' },
  'Ball Cap': { w: 1, h: 1, kg: 0.1, $: 15, cat: 'clothing', slot: 'head', look: { hat: 'cap' }, desc: 'Plain ball cap.' },
  'Hoodie': { w: 2, h: 2, kg: 0.7, $: 35, cat: 'clothing', slot: 'torso', look: { coat: 0x3a3a44 }, desc: 'Grey pullover hoodie.' },
  'Parka': { w: 2, h: 2, kg: 1.6, $: 120, cat: 'clothing', slot: 'torso', look: { coat: 0x8a2a22 }, desc: 'Red winter parka.' },
  'Jeans': { w: 2, h: 2, kg: 0.8, $: 40, cat: 'clothing', slot: 'legs', look: { pants: 0x2a3a5a }, desc: 'Bootcut jeans.' },
  'Skate Shoes': { w: 2, h: 1, kg: 0.9, $: 70, cat: 'clothing', slot: 'shoes', look: { shoes: 0x1a1a1a }, desc: 'Puffy 2007 skate shoes.' },
  'Shades': { w: 1, h: 1, kg: 0.05, $: 20, cat: 'clothing', slot: 'acc', look: { acc: 'shades' }, desc: 'Wraparound shades.' },
  // faction drops (never sold)
  'Omerta Fedora': { w: 1, h: 1, kg: 0.2, $: 0, cat: 'clothing', slot: 'head', look: { hat: 'fedora' }, drop: 'marquee', desc: 'Black fedora with a blood-red band. The Omerta. People on Broadway will notice.' },
  'Omerta Half-Mask': { w: 1, h: 1, kg: 0.1, $: 0, cat: 'clothing', slot: 'acc', look: { acc: 'mask' }, drop: 'marquee', desc: 'Masquerade half-mask. Smells of greasepaint.' },
  'Lane Watch Helmet': { w: 2, h: 1, kg: 1.4, $: 0, cat: 'clothing', slot: 'head', look: { hat: 'helmet' }, armor: 10, drop: 'lanewatch', desc: 'CG634-style helmet, Kestrel surplus. +10 armour.' },
  'CADPAT Plate Carrier': { w: 2, h: 2, kg: 4.2, $: 0, cat: 'armour', slot: 'torso', look: { coat: 0x4a5a3a }, armor: 60, drop: 'lanewatch', desc: 'Lane Watch plate carrier, CADPAT cover. +60 armour.' },
  'Raider Spiked Jacket': { w: 2, h: 2, kg: 2.2, $: 0, cat: 'clothing', slot: 'torso', look: { coat: 0x2a2620 }, armor: 15, drop: 'raider', desc: 'Leather jacket studded with screws. +15 armour.' },
  'Clown Wig': { w: 1, h: 1, kg: 0.2, $: 0, cat: 'clothing', slot: 'head', look: { hat: 'wig' }, drop: 'clowns', desc: 'Rainbow wig, matted with something. Half-infected sweat. Wear it if you dare.' },
  'Mafia Fedora (red band)': { w: 1, h: 1, kg: 0.2, $: 0, cat: 'clothing', slot: 'head', look: { hat: 'fedora_red' }, unique: true, desc: 'The hidden fedora. Somebody important wore this once.' },
  // misc
  'Radio Case': { w: 2, h: 2, kg: 5, $: 0, cat: 'quest', desc: "Ron Kowalchuk's Lane Watch radio." },
  'Scrap': { w: 1, h: 1, kg: 0.5, $: 6, cat: 'misc', desc: 'Copper, wire, bits. Vendors pay a little.' },
};
// ammo belt: pouches per calibre (not in the grid). key = weaponOf().key
export const CALIBRES = { pistol: { name: '9 mm', kg: 0.012, $: 0.5 }, revolver: { name: '.357', kg: 0.016, $: 1 }, smg: { name: '9 mm SMG', kg: 0.012, $: 0.5 }, ar: { name: '5.56', kg: 0.012, $: 1 }, rifle: { name: '.30-06', kg: 0.025, $: 1.5 },
  shotgun: { name: '12 ga', kg: 0.04, $: 1 }, lmg: { name: '.50 BMG', kg: 0.11, $: 3 }, frost: { name: ".30-06 match (Frost's)", kg: 0.025, $: 0 }, golf: { name: 'Golf balls', kg: 0.046, $: 0.75 }, '22': { name: '.22 LR', kg: 0.003, $: 0.1 } };
// t368u arsenal: every gun in weapons.js GUNS is an item (grid size, weight, value, calibre, rarity)
for (const [n, g] of Object.entries(GUNS)) ITEMS[n] = { ...(ITEMS[n] || {}), w: g.w, h: g.h, kg: g.kg, $: g.$, cat: 'weapon', cal: g.cal, rifle: !!g.long, unique: !!g.unique, rar: g.rar, desc: g.desc };
Object.assign(CALIBRES, { '762': { name: '7.62x39', kg: 0.016, $: 0.8 }, '303': { name: '.303 British', kg: 0.025, $: 1.2 }, '50ae': { name: '.50 AE', kg: 0.03, $: 3 }, arrow: { name: 'Broadhead arrows', kg: 0.03, $: 4 } });
// rarity for everything else (inventory tile backgrounds)
for (const [n, it] of Object.entries(ITEMS)) it.rar ??= it.unique ? 'unique' : it.drop ? 'military' : it.$ >= 400 ? 'rare' : it.$ >= 90 ? 'uncommon' : 'common';
export const item = (id) => ITEMS[id] || { w: 1, h: 1, kg: 0.5, $: 1, cat: 'misc', desc: '' };

// MELEE BALANCE (t364u/t365u): the Swordsman's Sword is the top SHARP weapon, the hockey stick the top BLUNT weapon; nothing else
// beats either in its class. dmg = NPC hp per hit (guns do 2), boss = boss hp per hit, cut = limb-sever chance, head = beheading
// chance, pop = blunt head-pop chance on a body hit (a head hit or a running swing always pops).
export const MELEE = [
  [/sword/i, { cls: 'sharp', dmg: 4, boss: 3, cut: 0.85, head: 0.4, legs: true }],
  [/machete/i, { cls: 'sharp', dmg: 2, boss: 1, cut: 0.5, head: 0.1 }],
  [/hockey/i, { cls: 'blunt', dmg: 3, boss: 2, pop: 0.35 }],
  [/bat\b/i, { cls: 'blunt', dmg: 2, boss: 1, pop: 0.12 }],
  [/crowbar/i, { cls: 'blunt', dmg: 2, boss: 1, pop: 0.08 }],
];
export const meleeOf = (name) => { if (PROPS[name]) return PROPS[name].mel; for (const [re, m] of MELEE) if (re.test(name || '')) return m; return { cls: 'blunt', dmg: 1, boss: 1 }; };   // anything else: a shove / gun-butt
// m24: Jones Soda (main) + Vitaminwater, verified 2009 Canadian flavours (data/drinks.json). Drinking one leaves its cap: +caps (Fallout currency).
for (const d of DRINKS) ITEMS[d.n] = { w: 1, h: 1, kg: d.kg, $: d.$, cat: 'food', heal: d.heal, caps: d.caps, drink: d.brand, desc: d.desc };
// m27: street junk weapons (weapons.js PROPS) live in the same grid inventory
for (const [n, p] of Object.entries(PROPS)) ITEMS[n] = { w: p.w, h: p.h, kg: p.kg, $: p.$, cat: 'weapon', melee: true, prop: true, rar: 'common', desc: p.desc };
