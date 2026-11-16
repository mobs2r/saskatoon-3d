# SASKATOON '07: Buena Vista (first playable pass)

This is a 1:1-scale, third-person, PSX-style skateboarding game set in Saskatoon, SK, in **early November 2007**.
This first pass covers the **east side only**: Buena Vista and the east riverbank (Meewasin trail, Saskatchewan Cres.)
from south of the Senator Sid Buckwold Bridge north to the foot of the 1907 Traffic Bridge. The west bank (River Landing,
downtown) is a fogged, low-detail backdrop behind invisible walls. River Landing is the next area (see below).

> **Do not publish this repo anywhere public.** Everything that ships here is CC0 or ODbL. The rule exists because the same
> machine holds Fab/Epic content (UE-only EULA), and that content must never end up in a public repo or a non-UE project.

## Run it

```bash
cd /workspace/saskatoon-3d
python3 -m http.server 8077 --directory web      # any static server works
# open http://localhost:8077/   (WebGL2 browser)
```

Controls: **WASD** move (relative to camera) · **Shift** run · **E** board on/off · **Space** hold/release to ollie ·
in the air **J** kickflip, **K** heelflip, **L** pop shove-it, **U** 360 flip, **I** hardflip · land on a curb, rail,
bench or ledge to grind (**A/D** balance; hold J/K/L as you land for nosegrind/boardslide/crooked) · **C** manual (**W/S** balance) ·
drag the mouse to orbit · mouse wheel to zoom.

Screenshots: `node tools/shots.mjs [aerial street walk3 third river buckwold underbridge traffic tape barrier char skate grind]`
writes to `shots/`. Each name is a `?shot=` preset in `web/js/main.js`. Rendering uses headless Chrome with SwiftShader, at about 40 s per shot.
Logic test: `node tools/simtest.mjs` drives the player at a fixed 60 Hz (walk, push, ollie+kickflip, curb grind,
real OSM bench grind, and walking into the 8th St barrier and the walkway tape).

## Structure

```
tools/merge_osm.py        merge OSM API tiles -> data/raw/osm_merged.json
tools/build_data.py       projection, DEM, river polygon, buildings/roads/landcover/trees/props, 2007 time-warp -> web/data/scene.json, height.bin
tools/build_play.py       east-side play area, bridges (decks/piers/1907 truss), Buckwold closure, collision walls, curbs->grind lines, paved/groundmap
tools/build_spots_ice.py  real OSM benches as grind spots, river ice leads mask + floating pans
                          (run order: build_data -> build_play -> build_spots_ice; build_play rewrites scene.json in place)
tools/make_textures.py    128-256 px PSX textures from CC0 photo sets -> web/tex/
tools/make_character.py   Blender 4.3 headless: low-poly player (2,599 tris) from Quaternius UBC -> web/models/player.glb
tools/shots.mjs, simtest.mjs, playtest.mjs   puppeteer screenshot and logic harnesses
web/index.html            importmap + HUD (includes the in-scene OpenStreetMap credit)
web/js/psx.js             PSX materials: vertex snap, affine UVs, Gouraud lighting, vertex fog, terrain + frozen-river shaders
web/js/world.js           scene builders (terrain, buildings, roads/curbs, bridges, trees, props, river, sky) + collision hash
web/js/player.js          third-person walk + skateboard controller, tricks, grinds, manuals, bails, combo scoring
web/js/main.js            loader, low-res render target + 4x4 Bayer dither / 5-bit quantize pass, follow/orbit camera, shot presets
web/vendor/three          three.js r180 (MIT)
assets_src/               extracted COPIES of the CC0 packs used (originals under /home/box/assets are untouched)
```

## Coordinates

- 1 unit = 1 metre. The projection is UTM 13N (EPSG:32613) with its local origin at **lat 52.1150, lon -106.6600**. Local x = east, y = north.
  three.js uses (x, height, -y).
- Height is metres above **469.0 m ASL**. That is the 2007 river ice/water level, so the river surface is at y = 0.
- The data region is x -1672…1331, y -1628…1637. The playable polygon is about 2.18 km² (`PLAY_BOX` in build_play.py).

## Data sources and licences

| What | Source | Licence |
|---|---|---|
| Streets, buildings, paths, benches, steps, trees, landuse, river | **© OpenStreetMap contributors**, downloaded via the API `/api/0.6/map` in 0.005° tiles (Nov 2026) | **ODbL 1.0**. Attribution is shown in-game (HUD credit) and here. The derived database (`web/data/*`) is also ODbL. |
| Elevation | AWS Terrain Tiles (Terrarium, z15). Sources include CDEM/SRTM | Public/open (see the AWS Open Data registry). Attribution is in the HUD. |
| Photo textures | ambientCG (Asphalt026C, Bricks059, Concrete034, Ground054, Plaster003, Rock030, Fabric026, Planks037B, Metal032, …), cgbookcase, Poly Haven (brick_wall_001, denim_fabric, HDRI kloppenheim_02 for the sky) | CC0 |
| Character | Quaternius Universal Base Characters (Superhero_Male base, Hair_SimpleParted), reworked: re-dressed via vertex paint, decimated | CC0 |
| Animation | Quaternius Universal Animation Library (UAL1_Standard: idle/walk/jog/crouch/jump/death) | CC0 |
| Car | poly.pizza "car" (a police model; the light bar is removed and the car is re-tinted as civilian) | CC0 |
| Engine | three.js r180 | MIT |

**Google Maps, Street View history, Google Earth history and the Wayback Machine were used as reference only.**
No Google imagery is shipped or used as a texture. Every texture comes from the CC0 sets above or is procedural.
Unity Asset Store and Fab packs were not used: they are account-library-only, and Fab content is UE-only.

## The 2007 time warp

Present-day OSM is the base. Features that post-date November 2007 are removed or altered (see `data/time_warp_2007_log.json` and `scene.json.removed2007`):

| Change | Date | Source |
|---|---|---|
| **Traffic Bridge** modelled as the **1907 steel camelback through-truss** (4 spans), with the modern bridge's 2018 alignment and name replaced | opened 1907, closed 24 Aug 2010, demolished 2012–2016, new bridge opened Oct 2018 | City of Saskatoon (Traffic Bridge project), Wikipedia "Traffic Bridge (Saskatoon)", CBC News |
| 2018 **Saskatchewan Cres overpass** at the bridge's south end flattened to an at-grade Victoria Ave connection; 2018 Chief Mistawasis Bridge-era paths dropped | 2018 | CBC (Traffic Bridge opening coverage mentions the Sask Cres overpass and Rotary Park retaining walls) |
| Remai Modern removed (the Mendel Art Gallery was still open in 2007 and is on the west side) | opened 21 Oct 2017 | remaimodern.org |
| River Landing towers removed: No. 1 River Landing, Alt Hotel, River Landing East Tower (2019), Nutrien Tower (2021) | 2019–2021 | Wikipedia "River Landing Towers", SkyscraperPage |
| Holiday Inn Saskatoon Downtown removed | 2012 | SkyscraperPage |
| Misiwe-kisik / One Sky School removed | 2020s (under construction in OSM) | OSM `building=construction` |
| Any OSM building with `start_date` > 2007 removed | — | OSM tags |
| Kept (pre-2007): Hilton Garden Inn (2005), The Pinnacle (1979), Victoria Place (1968), The Broadway (1993), Bessborough (1935), Senator Sid Buckwold Bridge (1966) | | SkyscraperPage, Wikipedia |
| Persephone Theatre (Remai Arts Centre, River Landing) is kept as present | opened Dec 2007 | StarPhoenix |
| Farmers' Market building (River Landing) is kept | renovated 2006, market 2007 | City of Saskatoon eScribe report |

**Known time-warp gaps.** Post-2007 infill houses in Buena Vista were not verified one by one. The neighbourhood saw steady
infill after 1996 (Wikipedia, Buena Vista Community Association), so some present-day houses here may be newer than 2007. The
following west-side condos have unverified build dates: Le Met, Verti, The Current, Edgewater, Bridge. 880 Broadway (2021) is
still present because it is unnamed in OSM. The next pass should check these against Google Earth's historical imagery, using it as reference only.

## Season: early November 2007

- Mostly bare elm, ash and poplar, with a few lingering gold leaves. Spruce stays green. Leaf litter lies in patches.
- **Very light, sparse snow** only in shaded spots and at grass edges, plus a faint dusting on some roofs. Most ground is bare dormant grass.
- **The river is mostly frozen**: a snowy ice sheet with pressure ridges. A few open leads follow the current's centre line and ring the bridge piers, showing dark water and floating ice pans.
- The sky is low overcast (desaturated CC0 HDRI), with a low cold sun from the SW, distance fog and sparse flurries.

## The Buckwold closure (gameplay)

You can walk and skate **under** the Senator Sid Buckwold Bridge. Its deck height, piers and deck come from the OSM bridge
ways, with slope-limited profiles and about 11 m over the water. You **cannot get onto it**:
- **8th St East / Idylwyld Fwy on-ramp:** jersey barriers and orange-and-white "ROAD CLOSED" sawhorses with signs, plus a collision wall across the ramp corridor.
- **The walkway's south ends:** yellow CAUTION tape strung between posts, plus collision.

## Adding River Landing (next area)

1. In `tools/build_play.py`, extend `PLAY_BOX` and the east/west face test. Then clear the `w`/`w2` "west" flags for River Landing
   blocks (Spadina Cres to 19th St / 2nd Ave), so that buildings there get colliders and roads get curbs and grind lines.
2. Add River Landing's 2007 state to `REMOVE_2007` / the time-warp table. It was mid-redevelopment in 2007: Persephone was under construction and
   opened Dec 2007, the Farmers' Market opened in 2007, and the Mendel Art Gallery was still open on the river.
   Check this against 2005–2009 StarPhoenix coverage and city archives.
3. Open the Traffic Bridge deck to the player, since in 2007 it was still open to traffic, and move the invisible wall to the new boundary.
4. Add the spots from `SPOTS.md` → *Next area*: Lions SkatePark (Victoria Park, opened 2003) and the River Landing ledges and rails, once their 2007 state is sourced.
5. Re-run `build_data → build_play → build_spots_ice`, then `node tools/shots.mjs`.

See `DESIGN.md` for gameplay and expansion plans (Nutana, Prairieland Park, the outskirts and the coastal map edge), and `SPOTS.md` for skate spots.
