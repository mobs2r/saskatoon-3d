# DESIGN: SASKATOON '07

## Pillars
1. **Skateboarding is the main game.** Everything else is a toy around it.
2. **A real place at real scale, frozen in time**: Saskatoon, November 2007, built 1:1 from OSM and DEM data.
3. **PSX "photoreal" look**: low-res photo textures, wobbling vertices, affine warp, dither, fog.
4. **No free mode and no level editor.** The sandbox feel comes from physics toys placed in the world and hauled around by golf cart.

## Implemented in pass 1 (east side)
- **Third-person** orbit/follow camera. It auto-aligns behind the board when you aren't orbiting, and is clamped to the terrain.
- **Walking**: WASD relative to the camera, Shift to run, a small jump, and collision with buildings, trees, cars, barriers, tape, piers and the play boundary.
- **Skateboard** (E to step on or off):
  - Push (W), brake (S) and carve (A/D).
  - Gravity on slopes, so riverbank hill bombs work.
  - Grass, leaves and snow-dusted ground slow the wheels hard; paved surfaces come from an OSM-derived mask.
  - Hitting a wall head-on at speed is a bail ("Slammed!").
- **Ollie**: hold and release Space; a longer hold pops higher.
- **Flip tricks in the air**: kickflip (J), heelflip (K), pop shove-it (L), 360 flip (U) and hardflip (I). If you land mid-rotation you bail.
- **Grinds**: 50-50 by default; hold J/K/L as you land for nosegrind, boardslide or crooked.
  - Grinds lock onto any curb, rail, bench or ledge within about 0.6 m, at the right height, when you're heading roughly along it.
  - A balance meter (A/D) decides whether you hold it. You can ollie out.
  - The same line can't be re-locked for 0.6 s.
- **Manual** (C) with its own balance meter (W/S).
- **Combo scoring**: points × number of tricks in the combo. The combo banks after 0.35 s of clean riding and is lost on a bail.
- **Bail** (ragdoll-lite): plays the death animation, slides on momentum, then you get up.

## Character
- A GTA San Andreas-style low-poly figure (2,599 tris) built from a CC0 Quaternius base, so it is not shipped bare.
- Dirty blonde hair.
- A worn brown/olive tweed-style jacket with elbow patches over a grey hoodie, dark jeans and boots. The outfit is *inspired by*, not copied from, Alan Wake's American Nightmare.
- The right forearm is bandaged, with the sleeve rolled up.
- The rig is unchanged, so it stays compatible with the Universal Animation Library.

## Planned (not yet built)

### Vehicles and toys
- **Bikes** (BMX first): pedal, bunny-hop and the same grind system with pegs. These are secondary to skating.
- **Kick scooters**: tailwhip and barspin in the trick table.
- **Golf cart**:
  - Drivable, with a hitch for small **trailers** carrying physics toys: kicker ramps, quarter-pipes, flat rails, a picnic table, traffic cones, shopping carts and other odd objects.
  - Toys are unhitched and dropped anywhere, and they despawn after a time limit or when a player owns too many. **No editor or placement UI**: what you tow is what you get.
  - **Can be blown up** by gunfire or explosive props. That triggers an explosion VFX, debris physics and a respawn at the nearest cart depot after N seconds. Its trailer cargo scatters.

### Guns (side mechanic: trick-shotting)
- Guns exist but are secondary. The point is **trick shots**.
- A kill **scores only during a trick or within a short grace window after it** (default 0.75 s after landing or leaving a grind). The score is `base × current combo multiplier`, with bonuses for flips, grinds and manuals active at the moment of the shot.
- A kill with no trick active is a **LAMESHOT**: zero points and a **subtraction** (default −500), so scores can go negative.
- **Too negative means an auto-kick.** If a score drops below a configurable threshold (default −2000), the server kicks that player. Repeat offenders get a temporary ban (configurable).
- Single-player pass 1 has no guns.

### Netcode (server-authoritative, designed now)
- The **server owns** positions (it validates movement speed and collision against the same scene data), trick state, combo, score and every kill.
- Clients send **inputs** (stick, buttons, camera yaw) with sequence numbers. The server simulates at a fixed 60 Hz with the same `Player.update` logic (deterministic: no `Math.random` in the authoritative path, using seeded noise for balance wobble).
- **Trick-shot validation**: a kill counts as a trick shot only if, *in the server's own simulation*, the shooter was in `air`, `grind` or `manual` (or inside the grace window) at the tick the shot was fired. Lag compensation rewinds targets, but **never** rewinds the shooter's trick state. Clients can't fake trick shots because they never report trick state.
- The LAMESHOT penalty and the kick threshold are server config. Clients only display them.
- Client-side prediction and reconciliation run for the local player; remote players are interpolated.
- Transport: WebSocket (WebTransport later). Rooms of about 16 per map chunk.

## Map expansion
1. **River Landing and downtown** (next): open the 1907 Traffic Bridge deck, Lions SkatePark, the River Landing 2007 build state, and the Mendel Gallery.
2. **Nutana**: Broadway Ave, the Broadway Bridge, University Bridge hills, the Eastlake Ave hill and Saskatchewan Cres East.
3. **Prairieland Park** and the south-east districts, out to the **outskirts**. This is where the city's edges show: Circle Dr, industrial yards, farm fields and grain elevators.
4. **Map edge: a GTA-style coastal setting.** Past the prairie fringe the land drops to a fictional coastline, a shore that does not exist in real Saskatchewan. It is marked as fictional in the docs and works as the natural world boundary.
