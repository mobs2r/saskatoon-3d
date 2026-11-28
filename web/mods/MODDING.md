# EXHiBiT modding guide

EXHiBiT mods are **data first**. A mod is a folder (or a `.zip` of that folder, or a single `.json`) with a `mod.json`
manifest. A mod can:

- add **junk items** (pick-ups) and **combo weapons** (stats, a low-poly model recipe, an icon and a workbench recipe)
- **patch** the stats of existing weapons
- add **survivors** (quest givers with the yellow "!" marker who need escorting to a safe room)
- add timed **case files** on the wristwatch
- add **Lloyd** radio-call lines and tips, and **mall PA** announcements
- add **car-radio stations**
- **override textures** and images by path

Scripts are possible but **off by default**. See "Script hooks" below.

Mod changes apply on the next page load, because the weapon registry is built once at boot.

## Installing

- **In game:** press **F10**, or pick **Mods** on the title screen, to open the mod manager. Drop a mod `.zip` or `.json`
  anywhere on the window, or use "Import a file…". Imported mods are kept in your browser (IndexedDB) and are switched on.
- **On the server:** put the folder in `mods/` and add its folder name to `mods/index.json`:
  `{"mods": ["example_pack", "my_mod"]}`. Server mods are **off** until you tick them in the manager, unless the manifest
  says `"defaultEnabled": true`.
- The on/off state (and any script permission) is remembered in `localStorage` under `exhibit.mods`.
- Legacy: `data/dr/mods.json` can still list raw registry files (`{"files": ["x.json"]}`). Those have no validation and no
  manager entry, so prefer `mod.json`.

## mod.json

```json
{
  "exhibit": 1,
  "id": "my_mod",
  "name": "My Mod",
  "version": "1.0",
  "author": "you",
  "description": "One line about it.",
  "defaultEnabled": false,
  "items": [], "combos": [], "patch": {},
  "survivors": [], "cases": [],
  "lloyd": { "hello": [], "idle": [], "tips": [] },
  "pa": [], "radio": [], "textures": {},
  "scripts": []
}
```

- `id`: lowercase letters, digits, `_` or `-`, 2–40 characters. It must be unique.
- `exhibit`: the mod API version this mod was written for. This build is **1**.
- All paths (icons, textures, audio, scripts) are relative to the mod folder. `..` and absolute URLs are rejected.
- Text is cleaned: markup characters (`<` `>`) are stripped and long strings are cut.
- Numbers are clamped to sane ranges. Unknown keys are ignored. Problems show as ⚠ warnings in the manager instead of
  breaking the game.

### Items (junk pick-ups)

```json
{ "id": "curling_rock", "name": "Curling Rock", "desc": "…", "quips": ["ROCK!"], "icon": "icons/curling_rock.svg",
  "mel": { "cls": "blunt", "dmg": 3, "boss": 2, "ko": 0.6, "kd": 0.9 },
  "thr": { "ko": 0.5, "kd": 1 },
  "size": 0.32, "hold": "top", "heavy": true, "kg": 19, "w": 2, "h": 2, "$": 60, "wear": 40,
  "swap": ["Trash Can"], "street": true,
  "model": [ … parts … ] }
```

- `mel` sets melee stats:
  - `cls` is `blunt` or `sharp`.
  - `dmg` is the hits of damage (0–50), and `boss` is the damage against psychopaths.
  - `ko` is the knockout chance (0–1), and `kd` is the knockdown chance (0–1).
  - `cut` is the sever chance, for sharp weapons.
- `thr` sets the same chances when the item is thrown.
- `wear` is the durability lost per hit, in %.
- `w` and `h` are the item's size in the inventory grid. `kg` is its weight, and `$` its value in bottle caps.
- `size` is the model length in metres, and `hold` is `top` or `bottom` (where the hand grips it).
- `swap` lists shop stock items this item can replace in mall stock. `street: true` means it also spawns on the street.

### Combo weapons

```json
{ "id": "takeout_shot", "name": "Takeout Shot", "ing": [["Curling Rock"], ["Hockey Stick"]],
  "pp": 300, "dr": 120, "icon": "icons/takeout_shot.svg", "startCard": true,
  "atk": { "t": "melee", "reach": 2.6, "arc": 160, "cleave": 5, "rate": 0.55, "fx": [{ "t": "kb", "v": 7 }, { "t": "gore" }] },
  "mel": { … as above … }, "model": [ … ] }
```

- `ing` takes two ingredient slots. Each slot lists one or more item names, and any one of them works. Names can be any
  item or weapon in the game (registry items, mod items, street weapons like "Hockey Stick", guns).
- `pp` is the PP per kill. `dr` is a rough price/rarity number.
- `startCard` (default `true`) puts the combo card in the player's known cards. Unknown combos can still be built; they
  just aren't listed.
- `atk.t` is one of:
  - `melee`: `reach`, `arc`, `cleave` and `rate`.
  - `ranged`: `proj` = { `shape`, `c`, `spd`, `n`, `spread`, `grav`, `pierce`, `sz`, `ret`, `bounce`, `life` }, plus `rate`.
  - `beam`: `len`, `w`, `c` and `rate`.
  - `cone`: `len`, `arc`, `c` and `rate`.
  - `stream` (hold to fire): `len`, `arc`, `c` and `rate`.
  - `throw`: `delay`, `bounce` and `stick`.
  - `deploy`: `kind`, `r` and `dur`.
  - `use`: `heal`.
- `atk.fx` is a list of effects:
  - `fire` {dur}
  - `shock`
  - `freeze` {dur, r}
  - `kb` (knockback) {v}
  - `gore`
  - `kill`
  - `pop` (head pop)
  - `explode` {r}
  - `acid`
  - `chain`
  - `legs`
  - `lure` {r, dur}
  - `drill`
  - `bucket`
  - `paint`

The 86 built-in combos in `data/dr/registry.json` are the best reference. Copy one and change it.

### Model recipe (low-poly parts)

`model` is a list of primitive parts, built with the game's PS1-style material.

| `s` | shape | `d` |
|---|---|---|
| `b` | box | [width, height, depth] |
| `c` | cylinder | [radiusTop, radiusBottom, height, segments] |
| `s` | sphere | [radius, widthSegs, heightSegs] |
| `k` | cone | [radius, height, segments] |
| `t` | torus | [radius, tube, radialSegs, tubularSegs] |
| `g` | group | `parts`: [...], optional `sc` scale |

Every part takes:
- `p` [x,y,z], the position in metres. y is up, along the handle.
- `c`, a colour `"#rrggbb"`.
- Optional: `r` [rx,ry,rz] rotation in radians, `k` [sx,sy,sz] scale, and `e` 1 for unlit/glowing.

Limits: 300 parts, groups 4 deep, sizes up to 20 m. Keep it chunky; the game is PS1-styled.

### Icons

`"icon": "icons/my_icon.svg"`. SVG at viewBox `0 0 100 100` matches the built-in icons; PNG also works. It shows in the
workbench, the inventory and the HUD.

### Patch existing weapons

```json
"patch": { "Park Bench": { "dmg": 6, "cleave": 5 } }
```

### Survivors (quest givers)

```json
"survivors": [{ "name": "Lorne \"Skip\" Bergen", "bio": "Nutana Curling Club skip." }]
```

Mod survivors take the first survivor slots in the malls, replacing built-in ones in the rotation. Each one gets the "!"
marker, a hi-vis coat and a deadline.

### Case files

```json
"cases": [{ "id": "X-1", "name": "Clear the House", "txt": "Kill 150 zombies", "due": 8, "goal": { "type": "kills", "n": 150 } }]
```

- `due` is the number of game hours after the case clock starts.
- `goal.type` is one of `saved` (survivors rescued), `cards` (built-in combo cards known), `lvl`, `kills`, `pp`, `safe`
  (reach a safe room) and `boss` (Kowalski down). Use `n` for the target.
- Cases run in order of `due`.

### Lloyd, PA and radio

```json
"lloyd": { "hello": ["Lloyd here."], "idle": ["Quiet night."], "tips": ["Rock plus stick. Think about it."] },
"pa": ["Attention shoppers: the bonspiel is postponed."],
"radio": [{ "id": "cfmd", "name": "CFMD 99.9 · MOD FM", "sub": "tagline", "src": "audio/loop.ogg" }]
```

Radio stations show up when you press **N** in a car. Without `src`, a station plays AM static. Use `.ogg` or `.mp3`.

### Textures and images

```json
"textures": { "tex/tunnel_concrete.png": "textures/my_concrete.png" }
```

The key is a game path relative to the site root, such as `tex/…`, `icons/…` or `img/…`. Any image the game loads from
that path (three.js textures, HUD images) loads from your file instead. Keep the same pixel size and aspect ratio.

## Script hooks (opt-in)

```json
"scripts": ["hooks.js"]
```

A script is an ES module whose default export is called once, after the Dead Rising systems start:

```js
export default function init(api) {
  api.pop('Hello from my mod');                 // a HUD pop
  api.banner('BIG TEXT', 'small text');
  api.lloyd('A new Lloyd tip');  api.pa('A new PA line');
  api.onTick((dt) => { /* every frame */ });
  // api.dr, api.player, api.life, api.reg, api.THREE: the live game objects
}
```

**Scripts never run unless the player ticks "Allow scripts" for that one mod in the manager.** Once allowed, a script runs
with full access to the game page, the same as the game's own code. It isn't a security sandbox, so only allow scripts from
people you trust. Everything else in a mod is plain data and can't run code.

## The example mod

`mods/example_pack/` ("Curling Night") uses every feature:
- a Curling Rock item
- two combos: Takeout Shot (rock + hockey stick) and Stone Cold (rock + extinguisher)
- a survivor, a case file, Lloyd and PA lines
- the CFMD 99.9 station
- a blue tunnel-concrete texture
- an opt-in `hooks.js`

It's off by default. Tick it in the manager (F10) and reload.

## Making a zip

Zip the mod folder, either the folder itself or its contents. `mod.json` must be at the top level or one folder down.
Limits: 400 files and 20 MB per file. Then drop the zip on the game window.
