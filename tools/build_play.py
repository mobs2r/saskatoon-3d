"""Second pass: gameplay + 2007 + autumn data on top of web/data/scene.json.
Adds: east/west flags, playable polygon + collision walls, blocked freeway corridor with barrier props,
caution tape on the Buckwold walkway, bridge chains with deck profiles + piers, 1907 Traffic Bridge truss,
shore-ice band, river flow line for ice pans, ground map (class / leaf litter / snow)."""
import json, math, random
import numpy as np
from PIL import Image, ImageFilter
from shapely.geometry import Polygon, LineString, Point, box, MultiPolygon
from shapely.ops import unary_union, polygonize, linemerge
from scipy.ndimage import gaussian_filter, zoom

S = json.load(open('web/data/scene.json')); M = S['meta']
XMIN, YMIN, XMAX, YMAX = M['region']; hm = M['height']
H = np.fromfile('web/data/height.bin', np.float32).reshape(hm['h'], hm['w'])
def hat(x, y):
    fx = (x - hm['x0']) / hm['step']; fy = (y - hm['y0']) / hm['step']
    i = min(max(int(fx), 0), hm['w'] - 2); j = min(max(int(fy), 0), hm['h'] - 2); a = fx - i; b = fy - j
    return float(H[j, i] * (1 - a) * (1 - b) + H[j, i + 1] * a * (1 - b) + H[j + 1, i] * (1 - a) * b + H[j + 1, i + 1] * a * b)
rng = random.Random(1107)
def polys(rings): return unary_union([Polygon(r['o'], r['i']) for r in rings])
WATER = polys(S['water']).buffer(0)
REGION = box(XMIN, YMIN, XMAX, YMAX)
land = REGION.difference(WATER)
faces = list(land.geoms) if land.geom_type == 'MultiPolygon' else [land]
EAST = [f for f in faces if f.contains(Point(-500, -400))][0]
print('east land km2', EAST.area / 1e6)

# ---------- playable area (first pass): Buena Vista + east bank north to Traffic Bridge foot ----------
PLAY_BOX = Polygon([(-1560, -880), (260, -880), (260, 300), (60, 612), (-150, 620), (-200, 630), (-300, 720), (-1560, 720)])
PLAY = EAST.intersection(PLAY_BOX).buffer(-1.0)
if PLAY.geom_type == 'MultiPolygon': PLAY = max(PLAY.geoms, key=lambda g: g.area)
print('playable km2', PLAY.area / 1e6)

roads = S['roads']
# drop 2018-era elements on the Traffic Bridge alignment (Chief Mistawasis multi-use paths, Sask Cres overpass)
drop = []
for r in roads:
    if r['bn'] == 'Chief Mistawasis Bridge': drop.append(r['id'])
    if r['n'] == 'Traffic Bridge' and r['pts'][0][1] < 600:   # 2018 Saskatchewan Cres overpass -> at-grade in 2007
        r['br'] = 0; r['ly'] = 0; r['n'] = 'Victoria Avenue'
roads = [r for r in roads if r['id'] not in drop]
for r in roads:
    if r['n'] == 'Traffic Bridge': r['n'] = 'Traffic Bridge (1907)'; r['bn'] = 'Traffic Bridge (1907)'

# ---------- bridge chains ----------
def key(p): return (round(p[0], 1), round(p[1], 1))
br = [r for r in roads if r['br']]
adj = {}
for r in br:
    for e in (key(r['pts'][0]), key(r['pts'][-1])): adj.setdefault(e, []).append(r['id'])
byid = {r['id']: r for r in br}
seen = set(); chains = []
for r in br:
    if r['id'] in seen: continue
    # walk to a chain end
    comp = [r['id']]; seen.add(r['id']); stack = [r['id']]
    while stack:
        c = byid[stack.pop()]
        for e in (key(c['pts'][0]), key(c['pts'][-1])):
            for o in adj[e]:
                if o not in seen and byid[o]['k'] == c['k'] and byid[o]['n'] == c['n']: seen.add(o); comp.append(o); stack.append(o)
    lines = [LineString(byid[i]['pts']) for i in comp]
    m = linemerge(lines)
    parts = [m] if m.geom_type == 'LineString' else list(m.geoms)
    for ln in parts:
        rr = byid[comp[0]]
        chains.append({'ids': comp, 'line': ln, 'k': rr['k'], 'w': rr['w'], 'n': rr['n'], 'bn': next((byid[i]['bn'] for i in comp if byid[i]['bn']), '')})
out_bridges = []
WL = 0.0  # water level relative
for c in chains:
    ln = c['line']; L = ln.length
    if L < 8: continue
    n = max(2, int(L / 6) + 1)
    ss = np.linspace(0, L, n); pts = [ln.interpolate(s) for s in ss]
    g = np.array([hat(p.x, p.y) for p in pts]); inwater = np.array([WATER.contains(p) for p in pts])
    lin = g[0] + (g[-1] - g[0]) * ss / L
    big = c['bn'] in ('Senator Sid Buckwold Bridge', 'Traffic Bridge (1907)') or (inwater.any())
    clear = 6.0 if c['k'] not in ('path', 'footway', 'cycleway') else 3.0
    need = np.maximum(g + clear, np.where(inwater, WL + (11.0 if big else 6.0), -1e9))
    need[0] = max(lin[0], g[0]); need[-1] = max(lin[-1], g[-1])
    if c['bn'] == 'Traffic Bridge (1907)': need = np.maximum(need, WL + 9.0)
    deck = np.maximum(lin, need)
    # slope-limited upper envelope (4 %)
    env = np.max(deck[None, :] - 0.04 * np.abs(ss[:, None] - ss[None, :]), axis=1)
    deck = np.maximum(deck, env)
    piers = []
    if c['bn'] == 'Traffic Bridge (1907)':
        spans = 4; pier_s = [L * i / spans for i in range(1, spans)]
    else:
        step = 52 if big else 26
        pier_s = list(np.arange(step * 0.5 + (L % step) / 2, L - 10, step))
    for s0 in pier_s:
        p = ln.interpolate(s0); d0 = float(np.interp(s0, ss, deck)); gz = hat(p.x, p.y)
        if WATER.contains(p): gz = WL - 3
        if d0 - gz > 2.5:
            p2 = ln.interpolate(min(L, s0 + 1)); p1 = ln.interpolate(max(0, s0 - 1))
            piers.append([round(p.x, 2), round(p.y, 2), round(gz, 2), round(d0, 2), round(math.degrees(math.atan2(p2.y - p1.y, p2.x - p1.x)), 1)])
    kind = 'truss1907' if c['bn'] == 'Traffic Bridge (1907)' else ('rail' if c['k'] == 'rail' else ('foot' if c['k'] in ('path', 'footway', 'cycleway') else 'concrete'))
    out_bridges.append({'n': c['bn'] or c['n'], 'k': kind, 'rk': c['k'], 'w': c['w'] + (0 if kind != 'truss1907' else -2.5),
                        'pts': [[round(p.x, 2), round(p.y, 2), round(float(d), 2)] for p, d in zip(pts, deck)], 'piers': piers})
roads = [r for r in roads if not r['br']]   # bridges are rendered from chains
print('bridge chains', len(out_bridges), [b['n'] for b in out_bridges if b['n']])

# ---------- blocked freeway corridor north of 8th St + barriers ----------
eighth = unary_union([LineString(r['pts']) for r in roads if r['n'] == '8th Street East'])
def y8(x):
    best = None
    for g in (eighth.geoms if hasattr(eighth, 'geoms') else [eighth]):
        cs = list(g.coords)
        for a, b in zip(cs, cs[1:]):
            if min(a[0], b[0]) <= x <= max(a[0], b[0]) and a[0] != b[0]:
                y = a[1] + (b[1] - a[1]) * (x - a[0]) / (b[0] - a[0]); best = y if best is None else max(best, y)
    return best if best is not None else -45.0
mw = [r for r in roads if r['k'] in ('motorway', 'motorway_link')]
blocked = []; barriers = []
for r in mw:
    ln = LineString(r['pts'])
    north = Polygon([(x, y8(x) + 14) for x in np.linspace(-1000, -600, 30)] + [(-600, 700), (-1000, 700)])
    seg = ln.intersection(north)
    if seg.is_empty: continue
    blocked.append(seg.buffer(r['w'] / 2 + 1.2, cap_style=2))
    # barrier where the road enters the closed zone
    cross = ln.intersection(north.exterior)
    for p in (list(cross.geoms) if hasattr(cross, 'geoms') else [cross]):
        if p.is_empty or p.geom_type != 'Point': continue
        s0 = ln.project(p); a = ln.interpolate(max(0, s0 - 1)); b = ln.interpolate(min(ln.length, s0 + 1))
        ang = math.degrees(math.atan2(b.y - a.y, b.x - a.x))
        barriers.append({'t': 'jersey', 'x': round(p.x, 2), 'y': round(p.y, 2), 'z': round(hat(p.x, p.y), 2), 'a': round(ang, 1), 'w': round(r['w'] + 2, 1)})
BLOCKED = unary_union(blocked).buffer(0.5) if blocked else Polygon()
# Buckwold bridge abutment / deck footprint where deck is near the ground -> blocked as well
for b in out_bridges:
    if b['n'] == 'Senator Sid Buckwold Bridge' or b['rk'] in ('motorway', 'motorway_link'):
        for p in b['pts']:
            if p[2] - hat(p[0], p[1]) < 3.2:
                BLOCKED = BLOCKED.union(Point(p[0], p[1]).buffer(b['w'] / 2 + 1.5))
# caution tape: walkway / trail entrance of the Buckwold bridge (south end on the east bank)
tapes = []
for b in out_bridges:
    if b['rk'] in ('path', 'footway', 'cycleway'):
        p0, p1 = b['pts'][0], b['pts'][-1]
        near_buck = any(LineString([q[:2] for q in bb['pts']]).distance(Point(p0[:2])) < 25 for bb in out_bridges if bb['n'] == 'Senator Sid Buckwold Bridge')
        if not near_buck: continue
        for e, o in ((p0, b['pts'][1]), (p1, b['pts'][-2])):
            if PLAY.buffer(5).contains(Point(e[:2])):
                ang = math.degrees(math.atan2(o[1] - e[1], o[0] - e[0]))
                tapes.append({'x': e[0], 'y': e[1], 'z': round(hat(e[0], e[1]), 2), 'a': round(ang, 1), 'w': round(b['w'] + 1.6, 1)})
                BLOCKED = BLOCKED.union(Point(e[0], e[1]).buffer(0.1))
print('barriers', len(barriers), 'tapes', tapes)
# a road-closed sawhorse + sign next to each jersey row
for bar in list(barriers):
    a = math.radians(bar['a']); bx = bar['x'] - math.cos(a) * 4; by = bar['y'] - math.sin(a) * 4
    barriers.append({'t': 'sawhorse', 'x': round(bx, 2), 'y': round(by, 2), 'z': round(hat(bx, by), 2), 'a': bar['a'], 'w': min(bar['w'], 6)})

# ---------- collision walls: boundary of playable area minus blocked ----------
WALK = PLAY.difference(BLOCKED)
def rings(g):
    out = []
    for p in ([g] if g.geom_type == 'Polygon' else g.geoms):
        out.append([[round(x, 2), round(y, 2)] for x, y in p.simplify(0.5).exterior.coords])
        out += [[[round(x, 2), round(y, 2)] for x, y in h.simplify(0.5).coords] for h in p.interiors]
    return out
walls = rings(WALK)
# tape/jersey collision lines
for t in tapes + [b for b in barriers if b['t'] == 'jersey']:
    a = math.radians(t['a'] + 90); hw = t['w'] / 2
    walls.append([[t['x'] - math.cos(a) * hw, t['y'] - math.sin(a) * hw], [t['x'] + math.cos(a) * hw, t['y'] + math.sin(a) * hw]])
print('wall rings', len(walls))

# ---------- flags: east/west + play ----------
EASTP = EAST.buffer(5)
for b in S['buildings']:
    c = Polygon(b['f']).centroid; b['w'] = 0 if EASTP.contains(c) else 1
S['buildings'] = [b for b in S['buildings'] if not (b['w'] and b['k'] in ('garage', 'shed'))]
for r in roads: r['w2'] = 0 if EASTP.intersects(LineString(r['pts'])) else 1
roads = [r for r in roads if not (r['w2'] and r['k'] in ('footway', 'path', 'service', 'steps', 'alley', 'cycleway'))]
S['props'] = [p for p in S['props'] if EASTP.contains(Point(p[1], p[2])) and not BLOCKED.contains(Point(p[1], p[2]))]
S['trees'] = [t for t in S['trees'] if not BLOCKED.contains(Point(t[0], t[1]))]

# ---------- shore ice band + flow line ----------
inner = WATER.buffer(-7)
ice = WATER.difference(inner).intersection(REGION.buffer(-1))
# make it ragged
pieces = []
for g in (ice.geoms if hasattr(ice, 'geoms') else [ice]):
    if g.area > 30: pieces.append(g.simplify(1.5))
SHORE = unary_union(pieces)
def ringlist(g):
    out = []
    for p in ([g] if g.geom_type == 'Polygon' else g.geoms):
        if p.area < 30: continue
        out.append({'o': [[round(x, 1), round(y, 1)] for x, y in p.exterior.coords], 'i': [[[round(x, 1), round(y, 1)] for x, y in h.coords] for h in p.interiors]})
    return out
# river flow direction: South Sask flows north-east here (from SW to NE). centreline via medial approximation: sample cross-sections
flow = []
for y in np.linspace(YMIN + 5, YMAX - 5, 120):
    ln = LineString([(XMIN, y), (XMAX, y)]).intersection(WATER)
    if ln.is_empty: continue
    segs = list(ln.geoms) if hasattr(ln, 'geoms') else [ln]
    sg = max(segs, key=lambda s: s.length)
    if sg.length > 60: c = sg.interpolate(0.5, normalized=True); flow.append([round(c.x, 1), round(c.y, 1), round(sg.length, 1)])

# ---------- ground map: R class, G leaf litter, B snow ----------
lc = np.array(Image.open('web/data/landcover.png'))
lh, lw = lc.shape; st = M['landcover']['step']
leaf = np.zeros((lh, lw), np.float32)
for t in S['trees']:
    if t[3] in ('spruce',): continue
    i = int((t[0] - XMIN) / st); j = lh - 1 - int((t[1] - YMIN) / st)
    if 0 <= i < lw and 0 <= j < lh: leaf[j, i] += 1.0
leaf = gaussian_filter(leaf, 3.0) * 9
nrng = np.random.default_rng(11)
def fbm(shape, scales):
    acc = np.zeros(shape, np.float32)
    for sc, amp in scales:
        n = nrng.random((shape[0] // sc + 2, shape[1] // sc + 2)).astype(np.float32)
        acc += amp * zoom(n, sc, order=3)[:shape[0], :shape[1]]
    return acc / sum(a for _, a in scales)
noise = fbm((lh, lw), [(64, 1.0), (16, .6), (4, .35)])
noise2 = fbm((lh, lw), [(32, 1.0), (8, .5)])
leaf = np.clip(leaf * (0.4 + noise2), 0, 1)
w = {1: .55, 2: .65, 3: .5, 4: .7, 5: .5, 6: .08, 7: .15, 8: .45, 9: .5, 10: .6, 11: 0, 12: .4, 13: .3, 14: 0}
wmap = np.vectorize(lambda c: w.get(int(c), .4))(lc).astype(np.float32)
snow = np.clip((noise - 0.47) * 3.2 + wmap - 0.35, 0, 1) * (wmap > 0.05)
snow *= (1 - leaf * 0.5)
gm = np.stack([lc.astype(np.uint8), (leaf * 255).astype(np.uint8), (snow * 255).astype(np.uint8), np.full_like(lc, 255, np.uint8)], -1)
Image.fromarray(gm, 'RGBA').save('web/data/groundmap.png')

# ---------- skate spots: curbs, stair handrails, benches, pier plinths; paved mask ----------
DRIVE = ('residential', 'tertiary', 'secondary', 'primary', 'unclassified', 'living_street', 'primary_link', 'secondary_link', 'tertiary_link')
PB = PLAY.buffer(30)
drv = [r for r in roads if r['k'] in DRIVE and LineString(r['pts']).intersects(PB)]
from shapely.strtree import STRtree as _T
pave_list = [LineString(r['pts']).buffer(r['w'] / 2 + 0.55, cap_style=2) for r in roads if r['k'] in DRIVE + ('service', 'alley', 'motorway', 'motorway_link') and LineString(r['pts']).intersects(PB)]
pave_tree = _T(pave_list)
grind = []   # [kind, [[x,y,hOffset],...]]  hOffset = height above local ground
for r in drv:
    ln = LineString(r['pts'])
    for side in ('left', 'right'):
        try: off = ln.parallel_offset(r['w'] / 2 + 0.12, side, join_style=2)
        except Exception: continue
        own = ln.buffer(r['w'] / 2 + 0.3, cap_style=2)
        near = [pave_list[i] for i in pave_tree.query(off) if not pave_list[i].equals(own)]
        loc = unary_union([p for p in near if not own.buffer(0.1).contains(p.centroid) or p.area < own.area * 0.5]) if near else Polygon()
        g = off.difference(loc) if not loc.is_empty else off
        g = g.intersection(PLAY)
        for part in (g.geoms if hasattr(g, 'geoms') else [g]):
            if part.geom_type != 'LineString' or part.length < 4: continue
            pts = [part.interpolate(s) for s in np.arange(0, part.length, 4.0)] + [Point(part.coords[-1])]
            grind.append(['curb', [[round(p.x, 2), round(p.y, 2), 0.15] for p in pts]])
for r in roads:
    if r['k'] == 'steps' and PLAY.intersects(LineString(r['pts'])):
        ln = LineString(r['pts'])
        for side in ('left', 'right'):
            try: off = ln.parallel_offset(r['w'] / 2 + 0.1, side, join_style=2)
            except Exception: continue
            if off.geom_type != 'LineString' or off.length < 2: continue
            pts = [off.interpolate(s) for s in np.linspace(0, off.length, max(2, int(off.length / 2) + 1))]
            grind.append(['rail', [[round(p.x, 2), round(p.y, 2), 0.9] for p in pts]])
# benches along riverside paths (Meewasin trail) every ~60 m where there is room
benches = []
for r in roads:
    if r['k'] in ('path', 'footway', 'cycleway') and PLAY.contains(Point(r['pts'][0])):
        ln = LineString(r['pts'])
        if ln.distance(WATER) > 90: continue
        for s0 in np.arange(20, ln.length - 5, 60):
            p = ln.interpolate(s0); q = ln.interpolate(s0 + 1); a = math.atan2(q.y - p.y, q.x - p.x)
            bx, by = p.x - math.sin(a) * (r['w'] / 2 + 1.0), p.y + math.cos(a) * (r['w'] / 2 + 1.0)
            if WALK.contains(Point(bx, by)):
                benches.append([round(bx, 2), round(by, 2), round(math.degrees(a), 1)])
                grind.append(['bench', [[round(bx - math.cos(a) * 0.9, 2), round(by - math.sin(a) * 0.9, 2), 0.45], [round(bx + math.cos(a) * 0.9, 2), round(by + math.sin(a) * 0.9, 2), 0.45]]])
# jersey barrier tops are grindable too
for b in barriers:
    if b['t'] == 'jersey':
        a = math.radians(b['a'] + 90); hw = b['w'] / 2
        grind.append(['ledge', [[round(b['x'] - math.cos(a) * hw, 2), round(b['y'] - math.sin(a) * hw, 2), 0.81], [round(b['x'] + math.cos(a) * hw, 2), round(b['y'] + math.sin(a) * hw, 2), 0.81]]])
# bridge-underpass pier plinths (0.5 m concrete ledges around the Buckwold piers)
plinths = []
for b in out_bridges:
    if b['n'] != 'Senator Sid Buckwold Bridge': continue
    for px_, py_, gz, dz, ang in b['piers']:
        if not WALK.contains(Point(px_, py_)): continue
        a = math.radians(ang); L2 = b['w'] / 2 + 1.0; W2 = 1.6
        cs = [(px_ + math.cos(a) * sx * W2 - math.sin(a) * sy * L2, py_ + math.sin(a) * sx * W2 + math.cos(a) * sy * L2) for sx, sy in ((-1, -1), (1, -1), (1, 1), (-1, 1), (-1, -1))]
        plinths.append([px_, py_, ang, W2 * 2, L2 * 2])
        grind.append(['ledge', [[round(x, 2), round(y, 2), 0.5] for x, y in cs]])
print('grind lines', len(grind), 'benches', len(benches), 'plinths', len(plinths))
# paved mask (1 m) over playable bounds: 255 paved, 0 not
bx0, by0, bx1, by1 = [math.floor(v) for v in PLAY.bounds]
pw, ph = int(bx1 - bx0) + 2, int(by1 - by0) + 2
from PIL import ImageDraw as _D
pm = Image.new('L', (pw, ph), 0); dr = _D.Draw(pm)
def tp(c): return (c[0] - bx0, ph - 1 - (c[1] - by0))
pav = [LineString(r['pts']).buffer(r['w'] / 2 + (0.4 if r['k'] in ('footway', 'path', 'cycleway', 'steps') else 0.2), cap_style=2) for r in roads if r['k'] not in ('track',) and LineString(r['pts']).intersects(PB)]
lcp = [Polygon(rg) for rg in []]
for g in pav:
    for p in ([g] if g.geom_type == 'Polygon' else g.geoms):
        dr.polygon([tp(c) for c in p.exterior.coords], fill=255)
pm.save('web/data/paved.png')
S['grind'] = grind; S['benches'] = benches; S['plinths'] = plinths
PAVED_META = [bx0, by0, pw, ph]

def pr(p): return [round(p[0], 2), round(p[1], 2)]
S['roads'] = roads; S['bridges'] = out_bridges; S['barriers'] = barriers; S['tapes'] = tapes
S['play'] = {'paved': PAVED_META, 'walls': walls, 'bounds': [round(v, 1) for v in PLAY.bounds], 'spawn': [-640, -335.5]}   # on a Buena Vista residential street (OSM way 1346311545)
S['shoreIce'] = ringlist(SHORE); S['flow'] = flow
S['meta']['season'] = 'early November 2007: bare trees, lingering leaves, patchy snow, ice pans'
json.dump(S, open('web/data/scene.json', 'w'), separators=(',', ':'))
print('ok', len(S['buildings']), len(roads), len(S['trees']), len(S['props']), 'flow', len(flow))
