
## Round 3 polish pass (Nov 15 2026)
- **Task Force Kestrel** (fictional military unit, faction id `kestrel`): base of operations on the Senator Sid Buckwold Bridge deck (`js/military.js`).
  Checkpoints with grindable jersey barriers + boom gates at both deck ends (y≈602 / 812, both carriageways), 3 humvees, a generic utility
  helicopter (no insignia) on a painted helipad, three olive-drab tents, the parody **C.D.R.O. — Centre for Disease Response & Overreach** decon
  tent (biohazard trefoil, hazmat suits on a rack, triage cots, body bags, medical crates), 3 floodlight towers (lit at night), generator, radio mast,
  supply-crate stack, fuel bladder. Props sit on the east carriageway's right half and shoulder; the west carriageway stays a clear lane.
  Deck colliders carry a `zBot` so nothing blocks Sask Cres / the river path underneath. Guards (hp 6) are neutral until provoked.
- **Atmosphere:** Silent-Hill fog — PSX fog 10→125 m by day (grey-white), 6→95 m at night (near-black blue); the sky dome fades into the fog colour at
  the horizon only, so stars/aurora stay visible overhead. Built-in `scene.fog` is synced every frame for the few unlit MeshBasic signs; additive
  glows/beams opt out of fog. Light PS2 flurries (520 soft flakes, camera-relative, wind drift; hidden in the Penthouse interior, the 11th St tunnel
  and the off-map cutscene sets) + a thin patchy dusting (terrain `uSnowAmt` 0.16, material snow ×0.45). Still late autumn, leaf litter shows.
- **Font:** Questrial (OFL, `fonts/Questrial-Regular.ttf`) for all UI text and generic in-world signs; canvas textures wait on `document.fonts.load`.
  Parody brand logos (Vlad Norton's wordmark etc.) keep their own lettering.
- **HUD area label:** landmark → bridge → nearest named street (45 m) → neighbourhood; free/cutscene/shot cameras name where the camera is.
- **Clutter (`js/clutter.js`):** back-lane wooden power poles with crossarms and sagging lines, black garbage + blue recycling carts in the lanes,
  green street-name blades + stop signs + hydrants at named intersections — all generated from OSM, kept out of buildings and special sites.
- **Cul-de-sac (115 11th St E):** OSM footprints 1452749599 / 1452744398 rebuilt by hand as the blue-grey siding bungalow and the green-roof garage.
- No tree may stand inside a bridge deck footprint where the deck is above its base (global filter).
- Demo mission "report back" target moved to Darlene under the canopy (−458.9, 298.6).
