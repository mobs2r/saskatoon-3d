# Skate spots: real vs fictional

Rule: nothing is presented as a real spot unless a source exists. Anything placed for gameplay is labelled **FICTIONAL**.
Every curb, rail, ledge and bench in the play area is tagged grindable (`scene.json → grind`, 812 lines: 771 curbs, 27 benches, 8 rails, 6 ledges).

## In the playable area (east side, circa 2007)

| Spot | Location (local m / real) | Grind type | Status | Source |
|---|---|---|---|---|
| Buena Vista street curbs | every OSM road edge in the play area; clipped at intersections and driveways are not modelled | curb (0.25 m) | **Real geometry** (curb existence is inferred from OSM road edges; real curb heights vary) | OpenStreetMap highways |
| Park and trail benches (27) | at each OSM `amenity=bench` node, e.g. along the Meewasin trail and Rotary/Buena Vista parks; each is tagged `osm:node/<id>` | bench (0.45 m) | **Real locations** (from OSM; their 2007 presence is not verified per bench, and the model is generic) | OpenStreetMap `amenity=bench` |
| Stair handrails | every OSM `highway=steps` in the area, e.g. the riverbank stairs | rail | **Real locations** (rails assumed on both sides; real stairs may have no rail or a single rail) | OpenStreetMap `highway=steps` |
| Saskatchewan Cres / riverbank hills | Sask Cres East down to the trail | — (hill bombs) | **Real** (local skater lore) | r/saskatoon threads on skating hills (Sask Crescent, Meewasin trails, Rotary Park path, Eastlake Ave hill between 12th St and Sask Cres) |
| Eastlake Ave hill (12th St → Sask Cres) | Nutana edge, just south of the play area | — | **Real**, partly outside the area | r/saskatoon |
| Jersey barriers at the 8th St / Buckwold on-ramp | ramp mouth north of 8th St E | ledge (0.81 m) | **FICTIONAL** (gameplay closure, not a real 2007 closure) | — |
| Buckwold pier plinth ledges (3) | concrete bases of the land piers under the bridge | ledge (0.5 m) | **FICTIONAL embellishment** (the piers are real, the skateable plinths are invented) | — |

## Researched but NOT in this pass

| Spot | Why not | Source |
|---|---|---|
| **Lions SkatePark**, Victoria Park, 622 Spadina Cres W | Real and 2007-correct (opened 27 Sep 2003), but on the **west bank**, so it waits for the River Landing pass | City of Saskatoon municipal manual; New Line Skateparks project page |
| W.W. Ashley Park skate site, 815 Taylor St E | Opened 7 Sep 2012, so **not 2007**, and outside the area | City of Saskatoon |
| "Traffic Bridge Ledges" (Meewasin Trail) | Belongs to the post-2018 bridge landscaping, so **not 2007** | findskatespots listing (~2020) |
| Broadway Bridge and University Bridge hills | Real, but outside the area (Nutana/University) | r/saskatoon |

## Next area (River Landing)
Lions SkatePark; the River Landing plaza ledges and rails, once their 2007 state is sourced (in 2007 the site was mid-construction); the Mendel Gallery forecourt (unverified).
