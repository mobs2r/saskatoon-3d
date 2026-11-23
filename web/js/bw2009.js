// BROADWAY 2007/2009 HERO FACADES — from the 38 street refs (refs/broadway2009/bw01–bw38). Keyed by OSM building id.
// Consumed by broadway.js facade(): wall material/colours, height (applied in broadwayPrep), upper-window style, per-shop signs and
// awnings, cornice, pediment, ghost sign and extras (blade / hanging oval / pole sign / fire escape / rooftop billboard).
// Naming rule: parody names for businesses still operating; real names for closed ones (Lydia's, Clothes Cafe, Bike Universe…).
// Shop widths are metres along the face (left→right as seen from the street); omitted = share the rest equally.
export const HERO = {
  // ---------------- W side, 8th → 9th ----------------
  552423674: { e: 7.4, decay: 'weathered', wall: '#b8a582', trim: '#e8dcc0', mat: 'metal', upper: 'ribbon', shops: [{ n: 'bliss', keep: true, bg: '#1e2228', fg: '#e8a0c8', font: 'italic bold 64px Questrial' }] },   // m24: bw07 shows the 'bliss' sign here in 2009 (the Roastery was at 614, bw46)               // bw07 tan metal-sided 2-storey
  552423677: { e: 6.0, wall: '#ece6d6', trim: '#ffffff', mat: 'stucco', upper: 'none', band: '#1f4a9a',
    shops: [{ n: 'INFINITY CREDIT UNION', bg: '#1f4a9a', fg: '#ffffff', font: 'bold 60px Questrial', band: true }], extras: [{ t: 'atm', u: 0.86 }, { t: 'goose', n: 4 }] },
  552423678: { e: 4.6, wall: '#8a4a32', trim: '#d8c8a8', mat: 'brick', shops: [{ n: 'Nutana Bakery', keep: true, bg: '#f4ead0', fg: '#7a2a18', font: 'italic bold 60px Questrial', aw: '#7a2a18' }] },
  552424610: { e: 4.8, wall: '#a8a49a', trim: '#e0dcd0', mat: 'stucco', shops: [{ n: 'Video Vault', bg: '#1a1a1a', fg: '#f0c040' }, { n: 'FOR LEASE', bg: '#f4f4f0', fg: '#a01818' }] },
  552423668: { e: 5.0, wall: '#c8c4bc', trim: '#f0ece4', mat: 'stucco', shops: [{ n: 'YAMAHA-HA MUSIC', bg: '#1a1a1a', fg: '#ffffff', font: 'bold 60px Questrial' }, { n: 'Salon Gooroo', bg: '#4a1a5a', fg: '#f0d8f0', font: 'italic 600 58px Questrial' }, { n: 'Purrolator', bg: '#4a2a7a', fg: '#ff8a20', font: 'bold 60px Questrial' }] },
  // ---------------- W side, Main → 10th (bw16–bw21) ----------------
  1456035364: { e: 9.6, wall: '#9a6a4a', trim: '#e0d0b8', mat: 'brick', upper: 'double',
    shops: [{ n: "Blondo's", keep: true, bg: '#1a1410', fg: '#e8b830', font: 'italic bold 64px Questrial' }, { n: 'Sunshine Variety', bg: '#f0c020', fg: '#7a1a10' }, { n: '836 BROADWAY', bg: '#2a2a2a', fg: '#e8e0d0' }] },
  552424616: { e: 4.8, wall: '#c0a47a', trim: '#e8dcc0', mat: 'brick', shops: [{ n: 'BROADWAY PHARMACY', keep: true, bg: '#1f4a9a', fg: '#ffffff', band: true }], extras: [{ t: 'plaque', text: 'PHARMA-CHOOSE', bg: '#ffffff', fg: '#c81818', u: 0.5 }] },
  552424617: { e: 4.6, wall: '#d8c8b0', trim: '#f0e8d8', mat: 'stucco', shops: [{ n: "Clark's Interiors", keep: true, bg: '#f4e0e4', fg: '#7a2a40', font: 'italic 600 58px Questrial', aw: '#d87a98' }] },
  552424618: { e: 4.6, wall: '#7a5a42', trim: '#c8b090', mat: 'brick', shops: [{ n: "Foster's Shoes", keep: true, bg: '#1e1a16', fg: '#e8d8b0', font: '600 58px Questrial' }], extras: [{ t: 'blade', text: '👢', bg: '#1e1a16', fg: '#e8d8b0', u: 0.15, short: true }] },
  552424619: { e: 4.8, wall: '#2a7a7a', trim: '#d8f0ec', mat: 'stucco', shops: [{ n: 'BROADWAY CAFE', keep: true, bg: '#1a3a3a', fg: '#ff4a4a', font: 'italic bold 62px Questrial', neon: true }] },
  552424620: { e: 7.2, wall: '#ecebe4', trim: '#ffffff', mat: 'wood', upper: 'square', shops: [{ n: 'Modern Country', bg: '#ffffff', fg: '#3a3a3a', font: 'italic 600 58px Questrial' }] },
  552424621: { e: 7.0, wall: '#6a4a32', trim: '#d8c8a0', mat: 'wood', upper: 'square', band: '#e8c020', shops: [{ n: 'Nutana Cafe', keep: true, bg: '#e8c020', fg: '#3a2010', band: true }, { n: 'Hair Studio', era: 'm24 swap: Paradox Pizzeria opened 2025; 2009 tenant unknown (filler)', bg: '#3a1a10', fg: '#f0d8a0' }] },
  552424622: { e: 5.0, wall: '#c8bca8', trim: '#ece4d4', mat: 'stucco', shops: [{ n: 'Universal Realty', keep: true, bg: '#ffffff', fg: '#1a3a7a' }] },
  // ---------------- W side, 10th → 11th (bw26–bw33) ----------------
  552425551: { wall: '#8c8a86', trim: '#c8c6c0', mat: 'stucco', upper: 'square', shops: [{ n: 'Bulk Cheez Warehouse', bg: '#f0d020', fg: '#1a1a1a' }] },
  552425552: { wall: '#3a5a8a', trim: '#e0e8f0', mat: 'stucco', shops: [{ n: 'BIKE UNIVERSE 726', keep: true, bg: '#1a2a4a', fg: '#f0f0f0', font: 'bold 60px Questrial' }] },
  552425557: { e: 4.8, wall: '#e8e0d0', trim: '#ffffff', mat: 'stucco', shops: [{ n: "Bill's House of Flowers", keep: true, bg: '#2a5a2a', fg: '#ffffff', font: 'italic 600 58px Questrial', aw: '#2a5a2a' }] },
  552425558: { e: 4.6, wall: '#8a6a4a', trim: '#e8d8b8', mat: 'wood', shops: [{ n: 'Handmade House', keep: true, bg: '#5a3a1e', fg: '#f4e2c0' }] },
  552425559: { e: 4.6, wall: '#d0c0d8', trim: '#f4ecf4', mat: 'stucco', shops: [{ n: 'Salon Gooroo', bg: '#4a1a5a', fg: '#f0d8f0', font: 'italic 600 58px Questrial' }] },
  552425560: { e: 4.8, wall: '#c8b088', trim: '#2a6a3a', mat: 'stucco', shops: [{ n: "Brian's Sports", bg: '#2a6a3a', fg: '#f4ecd0', font: 'bold 60px Questrial' }] },
  552425561: { e: 4.8, wall: '#4a4440', trim: '#f0d020', mat: 'stucco', shops: [{ n: 'Pedestrian', keep: true, bg: '#f0d020', fg: '#1a1a1a', font: 'bold 60px Questrial' }] },
  // ---------------- W side, 11th → 12th (bw31–bw35) ----------------
  1156494703: { e: 11.2, wall: '#8a3a26', trim: '#e8e0d0', mat: 'brick', upper: 'arched', cornice: '#2a5a3a', pediment: 'FARNAM BLOCK 1912', storefront: '#2a5a3a',
    shops: [{ n: "LYDIA'S", bg: '#2a5a3a', fg: '#f0e0b0', font: 'bold 60px Questrial' }, { n: 'Used Books', era: 'm24 swap: Prairie Sun Brewery opened 2019; 2009 tenant unknown (filler)', bg: '#1a1a1a', fg: '#e8c070' }], extras: [{ t: 'oval', text: "Lydia's", bg: '#2a5a3a', fg: '#f4e4b8', u: 0.2 }, { t: 'fire', u: 0.86 }] },
  552425972: { e: 4.8, wall: '#c0a47a', trim: '#e8dcc0', mat: 'brick', shops: [{ n: 'The Clothes Cafe', bg: '#3a2a4a', fg: '#f0d8f0' }] },
  552425974: { e: 5.0, wall: '#b8a07a', trim: '#e8dcc0', mat: 'brick', band: '#b01818', shops: [{ n: 'Frank + Lucy', keep: true, bg: '#1a4a8a', fg: '#ffffff', font: 'italic 600 58px Questrial' }] },
  552425976: { e: 8.4, wall: '#d4c4a0', trim: '#f0e8d4', mat: 'brick', upper: 'arched', shops: [{ n: "St. Jonn's Music", bg: '#1a1a1a', fg: '#e8c070', font: 'italic bold 60px Questrial' }] },
  552425978: { e: 4.8, wall: '#e8e2d4', trim: '#ffffff', mat: 'stucco', shops: [{ n: 'Birkenstalk', bg: '#1a2a4a', fg: '#ffffff', font: '600 58px Questrial' }] },
  552425979: { e: 5.0, wall: '#9a2a22', trim: '#e8d8c8', mat: 'stucco', shops: [{ n: 'Outer Limitz', bg: '#1a1a1a', fg: '#f0f0f0' }, { n: 'Broadway Sole Repair', bg: '#f4f0e8', fg: '#2a2a2a' }] },
  552422645: { e: 10.4, wall: '#cdbb98', trim: '#6a4a32', mat: 'stucco', upper: 'ribbon', band: '#6a4a32', shops: [{ n: 'BOOSTED JUICE', bg: '#f2c21a', fg: '#d4202a', font: 'bold 60px Questrial' }, { n: 'McDougall Gauley', keep: true, bg: '#1a2a3a', fg: '#e8e0d0', font: '600 50px Questrial' }] },   // bw41/42 beige/brown corner office, Booster Juice parody at grade
  // ---------------- E side, north of 8th (bw01–bw06) ----------------
  552423670: { force: true, e: 4.8, wall: '#d8d0c0', trim: '#f0ece4', mat: 'stucco', upper: 'none',      // bw22/23: 601 8th St E plaza behind its lot (Subway, Vangelis, Nino's; m24: the 0.63 moved to 835 Broadway)
    shops: [{ n: 'SUBWHEY', bg: '#1a6a2a', fg: '#f8d020', font: 'bold 64px Questrial' }, { n: 'Vangelis Tavern', keep: true, bg: '#1a1a3a', fg: '#e8d090', font: 'italic 600 58px Questrial' }, { n: "Nino's", bg: '#a01818', fg: '#ffffff', font: 'italic bold 64px Questrial' }],
    extras: [{ t: 'pole', wx: 243.5, wy: -15.5, pre: 'WELCOME', text: "NINO'S", sub: 'GREEK AND ITALIAN', bg: '#f4f0e8', fg: '#b01818' }] },
  // m24: the real 2009 Broadway 7-Eleven = 835 Broadway Ave (closed 2018, Nutters moved in), OSM 552424612, Broadway & Main St E (bw01: 'Main St E' street sign).
  // Its storefront faces SOUTH onto the corner lot, not Broadway (face: 's'); 0.63 bucket pylon at the lot corner by the Main St sidewalk.
  552424612: { force: true, face: 's', decay: 'weathered', e: 4.6, wall: '#9a6a4a', trim: '#e8dcc8', mat: 'brick', upper: 'none',
    shops: [{ n: '0.63', bg: '#f08020', fg: '#ffffff', font: 'bold 70px Questrial', band: true, logo: '063' }], extras: [{ t: 'bucket', wx: 247.5, wy: 207.5 }] },
  // m24: The Broadway Roastery's 2009 home = 614 Broadway (bw46: small olive single-storey, red window trim, '614 Broadway' pole sign), OSM 552422643
  // at the Five Corners bend; its front faces east onto 12 St E / Broadway (face vector).
  552422643: { force: true, allWalls: true, face: [0.86, 0.5], decay: 'weathered', e: 4.2, wall: '#8a8660', trim: '#a8281e', mat: 'stucco', upper: 'none', shops: [{ n: 'The Broadway Roastery', keep: true, bg: '#e8dcc0', fg: '#2a4a2a', font: 'italic 600 54px Questrial' }] },
  1489304132: { e: 7.6, wall: '#a87a52', trim: '#e0d0b0', mat: 'brick', upper: 'square', ghost: 'EMPYREAL HOTEL', shops: [{ n: 'Empyreal Billiards', keep: true, bg: '#1a1a1a', fg: '#e8c040' }] },
  552423669: { e: 7.8, wall: '#8a4632', trim: '#d0c0a0', mat: 'brick', upper: 'square', shops: [{ n: 'Travel', era: 'm24 swap: Sweethoney Dessert is a 2020s arrival; 2009 tenant unknown (filler)', bg: '#f4e0e4', fg: '#9a2a4a' }, { n: 'SENTINEL', bg: '#1a1a1a', fg: '#e8e0d0' }], extras: [{ t: 'billboard', text: 'CKOM 650 · NEWS TALK', bg: '#1a3a8a', fg: '#ffffff' }] },
  // ---------------- E side, 10th → 11th (bw22–bw25) ----------------
  552425970: { e: 7.8, wall: '#9a5a3a', trim: '#e8dcc8', mat: 'tile', upper: 'square', roofSign: { text: 'DAIRY BUILDING', bg: '#1a6a6a', fg: '#ffffff' },
    shops: [{ n: 'Channel', bg: '#1a1a1a', fg: '#ffffff' }, { n: 'bliss', keep: true, bg: '#ffffff', fg: '#3a3a3a', font: 'italic 600 60px Questrial' }, { n: 'DeJaVu', keep: true, bg: '#e86a10', fg: '#ffffff', font: 'italic bold 60px Questrial' }, { n: 'Silver Street Jewellers', keep: true, bg: '#1a6a6a', fg: '#f0f0e0' }] },
  551755580: { e: 5.2, wall: '#1e4a32', trim: '#a8d8b8', mat: 'stucco', shops: [{ n: 'mint', keep: true, bg: '#1e4a32', fg: '#c8f0d0', font: 'bold 64px Questrial' }], extras: [{ t: 'banner', u: 0.15, bg: '#1e4a32', fg: '#c8f0d0' }, { t: 'banner', u: 0.85, bg: '#1e4a32', fg: '#c8f0d0' }] },
  551755578: { e: 7.4, wall: '#6a4630', trim: '#d8c0a0', mat: 'brick', upper: 'square', shops: [{ n: 'Kalories', bg: '#2a1a10', fg: '#f0d8a0', font: 'italic 600 58px Questrial', aw: '#6a2a1a' }, { n: 'divine.', bg: '#f4f0ec', fg: '#2a2a2a', font: 'italic 600 60px Questrial' }] },
};

// m24 (user-approved, cutoff 2009): post-2009 businesses that broadway.js would otherwise name from today's OSM tags, keyed by OSM building id so a
// data refresh cannot bring them back. Value = the 2009 sign; '' = 2009 tenant unknown, use the period filler. Shops visible in a 2009 ref stay.
export const ERA2009 = {
  552422644: '',                          // Oakberry (opened Aug 2024, StarPhoenix)
  551755576: '',                          // Una Pizza + Wine (opened Jan 2016, Global News)
  552424613: '',                          // Cafe Japa Bowl (founded 2016)
  551755577: 'Starbux Coffee',            // Junior Cafe (2022) took over the Starbucks at 737 Broadway, open since Oct 2005; Starbucks still operates, so parody
  551755581: '',                          // FaiFo Concept (737B; no 2009 evidence, modern banh mi shop)
  552425553: 'Western Fitnezz Equipment', // Healthy Living Bistro (2023) is a division of Western Fitness (on Broadway since 1978; bw26 sign); still operates, so parody
};

// m24: cars nose-in on the 0.63 lot at 835 Broadway (bw01 shows it busy); same convention as greystone.js GREY_CARS (store to the north)
export const LOT063_CARS = [[245.6, 'white', 'civic'], [248.6, 'silver', 'caravan'], [253.4, 'maroon', 'sunfire'], [259.2, 'navy', 'civic']].map(([x, c, m]) => ({ m, x, y: 220.2, a: -90, c })).concat([{ m: 'silverado', x: 250.5, y: 212.0, a: 180, c: 'black' }]);   // m24 item 4: 50 Cent's black truck in the 0.63 lot
