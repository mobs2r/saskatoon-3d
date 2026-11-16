"""Build the 2007 Buena Vista scene data from merged OSM + Terrarium DEM.
Output: web/data/scene.json, web/data/height.bin (Float32 grid), web/data/landcover.png
Coordinates: local metres, x = east, y = north, origin = ORIGIN (see README)."""
import json, math, glob, hashlib, random
import numpy as np
from PIL import Image, ImageDraw, ImageFilter
from pyproj import Transformer
from shapely.geometry import Polygon, LineString, Point, MultiPolygon, box, mapping
from shapely.ops import linemerge, polygonize, unary_union
from shapely.strtree import STRtree
from shapely import prepared

ORIGIN = (52.1150, -106.6600)          # lat, lon of local (0,0); UTM 13N (EPSG:32613)
BBOX = (52.100, -106.685, 52.130, -106.640)
TO_UTM = Transformer.from_crs(4326, 32613, always_xy=True)
E0, N0 = TO_UTM.transform(ORIGIN[1], ORIGIN[0])
FROM_UTM = Transformer.from_crs(32613, 4326, always_xy=True)
def ll2xy(lat, lon):
    e, n = TO_UTM.transform(lon, lat); return (round(e - E0, 2), round(n - N0, 2))

d = json.load(open('data/raw/osm_merged.json'))
N, W, R = d['nodes'], d['ways'], d['rels']
def way_xy(w):
    return [ll2xy(*N[n]) for n in w['nodes'] if n in N]

# region in local coords
corners = [ll2xy(BBOX[0], BBOX[1]), ll2xy(BBOX[0], BBOX[3]), ll2xy(BBOX[2], BBOX[1]), ll2xy(BBOX[2], BBOX[3])]
XMIN = math.ceil(max(corners[0][0], corners[2][0])); XMAX = math.floor(min(corners[1][0], corners[3][0]))
YMIN = math.ceil(max(corners[0][1], corners[1][1])); YMAX = math.floor(min(corners[2][1], corners[3][1]))
REGION = box(XMIN, YMIN, XMAX, YMAX)
print('region', XMIN, XMAX, YMIN, YMAX)

# ---------------- 2007 time-warp edits ----------------
REMOVE_2007 = {  # name: (reason, source)
 'Remai Modern': 'opened Oct 2017 (remaimodern.org)',
 'Nutrien Tower': 'completed 2021 (Wikipedia: River Landing Towers)',
 'Alt Hotel Saskatoon': 'completed 2019 (Wikipedia: River Landing Towers)',
 'No. 1 River Landing': 'completed 2019 (Wikipedia: River Landing Towers)',
 'River Landing East Tower': 'completed 2019 (Wikipedia: River Landing Towers)',
 'Holiday Inn Saskatoon Downtown': 'built 2012 (SkyscraperPage)',
 'Misiwe-kisik | One Sky School': 'under construction 2020s (OSM building=construction)',
}
removed = []

# ---------------- DEM ----------------
Z = 15
def ll2px(lat, lon):
    n = 2 ** Z
    return ((lon + 180) / 360 * n * 256, (1 - math.asinh(math.tan(math.radians(lat))) / math.pi) / 2 * n * 256)
tiles = {}
for f in glob.glob('data/raw/dem/15_*.png'):
    _, x, y = f.split('/')[-1][:-4].split('_'); tiles[(int(x), int(y))] = np.asarray(Image.open(f).convert('RGB')).astype(np.float64)
xs = sorted({k[0] for k in tiles}); ys = sorted({k[1] for k in tiles})
mos = np.zeros((len(ys) * 256, len(xs) * 256))
for (x, y), a in tiles.items():
    mos[(y - ys[0]) * 256:(y - ys[0] + 1) * 256, (x - xs[0]) * 256:(x - xs[0] + 1) * 256] = a[..., 0] * 256 + a[..., 1] + a[..., 2] / 256 - 32768
STEP = 4.0
gx = np.arange(XMIN, XMAX + 0.01, STEP); gy = np.arange(YMIN, YMAX + 0.01, STEP)
GX, GY = np.meshgrid(gx, gy)
lon, lat = FROM_UTM.transform(GX.ravel() + E0, GY.ravel() + N0)
px = np.array([ll2px(a, b) for a, b in zip(lat, lon)])
u = px[:, 0] - xs[0] * 256 - 0.5; v = px[:, 1] - ys[0] * 256 - 0.5
i0 = np.floor(u).astype(int); j0 = np.floor(v).astype(int); fu = u - i0; fv = v - j0
H = (mos[j0, i0] * (1 - fu) * (1 - fv) + mos[j0, i0 + 1] * fu * (1 - fv) + mos[j0 + 1, i0] * (1 - fu) * fv + mos[j0 + 1, i0 + 1] * fu * fv).reshape(GX.shape)
from scipy.ndimage import gaussian_filter, distance_transform_edt
H = gaussian_filter(H, 1.2)
print('DEM range', H.min(), H.max())

# ---------------- water ----------------
river_rel = [r for r in R.values() if r['tags'].get('name') == 'South Saskatchewan River' and r['tags'].get('natural') == 'water']
bank_lines = []
for r in river_rel:
    for t, ref, role in r['members']:
        if t == 'way' and ref in W:
            xy = way_xy(W[ref])
            if len(xy) > 1: bank_lines.append(LineString(xy))
for w in W.values():
    if w['tags'].get('natural') == 'water' and w['nodes'][0] == w['nodes'][-1]:
        bank_lines.append(LineString(way_xy(w)))
center = [LineString(way_xy(w)) for w in W.values() if w['tags'].get('waterway') == 'river']
center = unary_union(center)
noded = unary_union(bank_lines + [REGION.exterior])
water_faces = []
for f in polygonize(noded):
    f = f.intersection(REGION)
    if f.is_empty: continue
    if f.intersection(center).length > 40: water_faces.append(f)
WATER = unary_union(water_faces).buffer(0)
print('water area km2', WATER.area / 1e6)
# rasterise water mask onto DEM grid
def raster(geoms, scale_step, w, h, x0, y0, flip=True, fill=255, base=None, mode='L'):
    img = base or Image.new(mode, (w, h), 0); dr = ImageDraw.Draw(img)
    def tp(c): return ((c[0] - x0) / scale_step, (h - 1) - (c[1] - y0) / scale_step if flip else (c[1] - y0) / scale_step)
    for g in geoms:
        polys = [g] if g.geom_type == 'Polygon' else list(getattr(g, 'geoms', []))
        for p in polys:
            if p.geom_type != 'Polygon' or p.is_empty: continue
            dr.polygon([tp(c) for c in p.exterior.coords], fill=fill)
            for hole in p.interiors: dr.polygon([tp(c) for c in hole.coords], fill=0)
    return img
gh, gw = H.shape
wm = np.asarray(raster([WATER], STEP, gw, gh, XMIN, YMIN)).astype(bool)[::-1]  # row 0 = YMIN
WATER_LEVEL = float(np.percentile(H[wm], 15)) if wm.any() else float(H.min())
# carve: inside water -> riverbed sloping down; near banks ensure terrain >= water level + small
dist_in = distance_transform_edt(wm) * STEP
H2 = H.copy()
H2[wm] = WATER_LEVEL - 0.6 - np.minimum(dist_in[wm] * 0.08, 3.0)
dist_out = distance_transform_edt(~wm) * STEP
near = (~wm) & (dist_out < 12)
H2[near] = np.maximum(H2[near], WATER_LEVEL + 0.25 + dist_out[near] * 0.05)
H = H2
BASE = float(np.floor(WATER_LEVEL))
print('water level', WATER_LEVEL)

def hat(x, y):
    fx = (x - XMIN) / STEP; fy = (y - YMIN) / STEP
    i = min(max(int(fx), 0), gw - 2); j = min(max(int(fy), 0), gh - 2); a = fx - i; b = fy - j
    return float(H[j, i] * (1 - a) * (1 - b) + H[j, i + 1] * a * (1 - b) + H[j + 1, i] * (1 - a) * b + H[j + 1, i + 1] * a * b)

# ---------------- buildings ----------------
def hsh(s): return int(hashlib.md5(str(s).encode()).hexdigest()[:8], 16)
buildings = []; bpolys = []
for wid, w in W.items():
    t = w['tags']; b = t.get('building')
    if not b or w['nodes'][0] != w['nodes'][-1]: continue
    name = t.get('name', '')
    if name in REMOVE_2007 or b == 'construction':
        removed.append({'osm': 'way/' + wid, 'name': name or b, 'reason': REMOVE_2007.get(name, 'building=construction (post-2007)')}); continue
    sd = t.get('start_date', '')[:4]
    if sd.isdigit() and int(sd) > 2007:
        removed.append({'osm': 'way/' + wid, 'name': name, 'reason': 'start_date ' + sd}); continue
    xy = way_xy(w)
    if len(xy) < 4: continue
    p = Polygon(xy).buffer(0)
    if p.is_empty or not REGION.contains(p.centroid) or p.area < 6: continue
    if p.geom_type != 'Polygon': p = max(p.geoms, key=lambda g: g.area)
    p = p.simplify(0.3)
    h = hsh(wid)
    lv = t.get('building:levels'); ht = t.get('height')
    try: lv = float(lv) if lv else None
    except: lv = None
    try: ht = float(ht.split()[0]) if ht else None
    except: ht = None
    kind = {'house': 'house', 'detached': 'house', 'semidetached_house': 'house', 'residential': 'house', 'garage': 'garage', 'garages': 'garage', 'shed': 'shed',
            'apartments': 'apartments', 'commercial': 'commercial', 'retail': 'commercial', 'office': 'office', 'school': 'school', 'church': 'church',
            'cathedral': 'church', 'hotel': 'office', 'civic': 'commercial', 'government': 'office', 'university': 'school', 'roof': 'roof', 'industrial': 'commercial'}.get(b, 'yes')
    if t.get('amenity') == 'place_of_worship': kind = 'church'
    if kind == 'yes':
        a = p.area
        kind = 'garage' if a < 45 else ('house' if a < 220 else 'commercial')
        if lv and lv >= 4: kind = 'office'
    roof = 'flat'; pitch = 0
    if kind == 'house':
        st = lv or [1, 1, 1.5, 1.5, 2][h % 5]
        eave = {1: 3.2, 1.5: 3.6, 2: 6.0}.get(st, 3.0 * st)
        roof = 'gable'; pitch = {1: 26, 1.5: 42, 2: 32}.get(st, 30)
        if p.area > 260 and not lv: roof = 'hip'
    elif kind == 'garage': eave = 2.6; roof = 'gable'; pitch = 18
    elif kind == 'shed': eave = 2.2; roof = 'gable'; pitch = 20
    elif kind == 'church': eave = (lv or 2) * 4.0; roof = 'gable'; pitch = 45
    elif kind == 'roof': eave = 3.0
    elif kind == 'school': eave = (lv or 2.5) * 4.2
    elif kind == 'apartments': eave = (lv or 3) * 3.0
    elif kind == 'office': eave = (lv or 4) * 3.6
    else: eave = (lv or 1) * 4.2
    if ht: eave = ht if roof == 'flat' else max(2.4, ht * 0.7)
    if name == 'Delta Hotels by Marriott Bessborough': eave, roof, pitch, kind = 40.0, 'hip', 55, 'landmark'
    if p.area > 1600 and roof == 'gable' and kind != 'church': roof = 'flat'
    ring = [list(c) for c in list(p.exterior.coords)[:-1]]
    base = min(hat(*c) for c in ring)
    buildings.append({'id': int(wid), 'k': kind, 'r': roof, 'p': pitch, 'e': round(eave, 2), 'b': round(base - BASE, 2), 'f': ring, 'n': name})
    bpolys.append(p)
print('buildings', len(buildings), 'removed', len(removed))

# ---------------- roads & paths ----------------
RW = {'motorway': 11, 'motorway_link': 6.5, 'trunk': 12, 'primary': 13, 'primary_link': 6, 'secondary': 12, 'secondary_link': 6, 'tertiary': 10.5,
      'tertiary_link': 6, 'unclassified': 8, 'residential': 9.0, 'living_street': 7, 'service': 4.5, 'footway': 1.6, 'path': 2.2, 'cycleway': 2.6,
      'pedestrian': 5, 'steps': 2, 'track': 3}
roads = []; road_polys = []; bridges_out = []
for wid, w in W.items():
    t = w['tags']; hw = t.get('highway'); rw = t.get('railway')
    if not hw and rw not in ('rail', 'abandoned', 'disused'): continue
    if hw in ('construction', 'proposed', 'platform', None) and not rw: continue
    xy = way_xy(w)
    if len(xy) < 2: continue
    ls = LineString(xy)
    if not ls.intersects(REGION.buffer(50)): continue
    kind = hw or 'rail'
    width = RW.get(kind, 6)
    if t.get('service') in ('driveway', 'parking_aisle'): width = 3.2 if t.get('service') == 'driveway' else 6
    if t.get('service') == 'alley': kind = 'alley'; width = 5.0
    try:
        if 'width' in t: width = float(t['width'].split()[0])
        elif 'lanes' in t and hw not in ('service', 'footway', 'path'): width = max(width, float(t['lanes']) * 3.6 + (1.5 if hw in ('residential', 'tertiary', 'secondary') else 0))
    except: pass
    if rw: width = 4.0
    surf = t.get('surface', '')
    name = t.get('name', '')
    br = t.get('bridge') in ('yes', 'viaduct')
    if br and name == 'Victoria Bridge':
        name = 'Traffic Bridge (1907)'
    roads.append({'id': int(wid), 'k': kind, 'w': round(width, 1), 'pts': xy, 'br': 1 if br else 0, 'ly': int(t.get('layer', '1' if br else '0') or 0),
                  'tu': 1 if t.get('tunnel') else 0, 's': surf, 'bn': t.get('bridge:name', ''), 'n': name, 'h': [round(hat(*c) - BASE, 2) for c in xy]})
    if kind not in ('footway', 'path', 'steps', 'cycleway', 'rail', 'track') and not br:
        road_polys.append(ls.buffer(width / 2 + 0.5, cap_style=2))
    if br: bridges_out.append({'name': name, 'kind': kind})
print('roads', len(roads))

# ---------------- areas / landcover ----------------
AREA = {('leisure', 'park'): 'park', ('landuse', 'grass'): 'grass', ('leisure', 'pitch'): 'pitch', ('leisure', 'playground'): 'play',
        ('amenity', 'parking'): 'parking', ('landuse', 'forest'): 'wood', ('natural', 'wood'): 'wood', ('natural', 'scrub'): 'scrub',
        ('natural', 'shrubbery'): 'scrub', ('landuse', 'recreation_ground'): 'grass', ('leisure', 'garden'): 'garden', ('landuse', 'flowerbed'): 'garden',
        ('natural', 'sand'): 'sand', ('natural', 'beach'): 'sand', ('landuse', 'commercial'): 'urban', ('landuse', 'retail'): 'urban',
        ('amenity', 'school'): 'grass', ('leisure', 'swimming_pool'): 'pool', ('landuse', 'construction'): 'dirt', ('landuse', 'railway'): 'gravel'}
areas = {k: [] for k in set(AREA.values())}
for wid, w in W.items():
    if w['nodes'][0] != w['nodes'][-1]: continue
    for (k, v), cls in AREA.items():
        if w['tags'].get(k) == v:
            try:
                p = Polygon(way_xy(w)).buffer(0)
                if not p.is_empty: areas[cls].append(p)
            except Exception: pass
            break
# landcover raster 2 m/px. Channel R: class id
LC_STEP = 2.0
lw, lh = int((XMAX - XMIN) / LC_STEP), int((YMAX - YMIN) / LC_STEP)
CLS = {'lawn': 1, 'park': 2, 'grass': 2, 'garden': 3, 'pitch': 4, 'play': 5, 'parking': 6, 'urban': 7, 'wood': 8, 'scrub': 9, 'sand': 10, 'pool': 11, 'dirt': 12, 'gravel': 13, 'water': 14}
lc = Image.new('L', (lw, lh), CLS['lawn'])
for cls in ['urban', 'park', 'grass', 'garden', 'scrub', 'wood', 'pitch', 'play', 'parking', 'dirt', 'gravel', 'sand', 'pool']:
    raster(areas.get(cls, []), LC_STEP, lw, lh, XMIN, YMIN, fill=CLS[cls], base=lc)
# riverbank woodland: land within 0-45 m of water on slopes (Meewasin valley) -> wood, unless urban/parking
lca = np.array(lc)
wm2 = np.asarray(raster([WATER], LC_STEP, lw, lh, XMIN, YMIN)).astype(bool)
dw = distance_transform_edt(~wm2) * LC_STEP
# slope from DEM resampled
from scipy.ndimage import zoom
Hs = zoom(H[::-1], (lh / gh, lw / gw), order=1)
gyy, gxx = np.gradient(Hs, LC_STEP)
slope = np.hypot(gxx, gyy)
bankwood = (~wm2) & (((dw < 25) | ((dw < 140) & (slope > 0.18)))) & np.isin(lca, [CLS['lawn'], CLS['park'], CLS['grass']])
lca[bankwood] = CLS['wood']
lca[wm2] = CLS['water']
Image.fromarray(lca).save('web/data/landcover.png')

# ---------------- trees ----------------
rng = random.Random(2007)
btree = STRtree(bpolys); rtree = STRtree(road_polys)
water_p = prepared.prep(WATER.buffer(3))
def free(x, y, rad=1.5):
    pt = Point(x, y)
    if not REGION.contains(pt) or water_p.contains(pt): return False
    for idx in btree.query(pt.buffer(rad)):
        if bpolys[idx].distance(pt) < rad: return False
    for idx in rtree.query(pt):
        if road_polys[idx].contains(pt): return False
    return True
trees = []
def add(x, y, sp, s):
    trees.append([round(x, 1), round(y, 1), round(hat(x, y) - BASE, 2), sp, round(s, 2), rng.randint(0, 359)])
for nid, tg in d['ntags'].items():
    if tg.get('natural') == 'tree' and nid in N:
        x, y = ll2xy(*N[nid])
        if REGION.contains(Point(x, y)): add(x, y, 'elm' if rng.random() < .6 else 'ash', rng.uniform(.8, 1.15))
# boulevard trees
for r in roads:
    if r['k'] not in ('residential', 'tertiary', 'secondary', 'unclassified', 'living_street') or r['br']: continue
    ls = LineString(r['pts']); L = ls.length; off = r['w'] / 2 + 2.6
    sgap = rng.uniform(9, 12); s = rng.uniform(0, sgap)
    while s < L:
        p0 = ls.interpolate(s); p1 = ls.interpolate(min(L, s + 0.5)) if s + 0.5 < L else ls.interpolate(s - 0.5)
        dx, dy = p1.x - p0.x, p1.y - p0.y; n = math.hypot(dx, dy) or 1
        if s + 0.5 >= L: dx, dy = -dx, -dy
        nx, ny = -dy / n, dx / n
        for side in (1, -1):
            if rng.random() < 0.82:
                x, y = p0.x + nx * off * side, p0.y + ny * off * side
                if free(x, y, 2.0):
                    sp = 'elm' if rng.random() < .72 else ('ash' if rng.random() < .7 else 'spruce')
                    add(x, y, sp, rng.uniform(.85, 1.2))
        s += rng.uniform(9, 13)
# area scatter
def scatter(polys, per_m2, species, smin, smax, rad=1.8):
    for p in polys:
        p = p.intersection(REGION)
        if p.is_empty: continue
        n = int(p.area * per_m2); minx, miny, maxx, maxy = p.bounds; pp = prepared.prep(p); k = 0; tries = 0
        while k < n and tries < n * 8:
            tries += 1; x, y = rng.uniform(minx, maxx), rng.uniform(miny, maxy)
            if pp.contains(Point(x, y)) and free(x, y, rad): add(x, y, rng.choice(species), rng.uniform(smin, smax)); k += 1
scatter(areas['park'] + areas['grass'], 1 / 380, ['elm', 'ash', 'elm', 'spruce'], .8, 1.2)
scatter(areas['wood'] + areas['scrub'], 1 / 70, ['poplar', 'ash', 'poplar', 'shrub'], .7, 1.2)
# bank woodland from raster
ys_, xs_ = np.nonzero(bankwood)
sel = np.random.default_rng(7).choice(len(xs_), size=min(len(xs_), int(bankwood.sum() * LC_STEP * LC_STEP / 55)), replace=False)
for i in sel:
    x = XMIN + (xs_[i] + rng.random()) * LC_STEP; y = YMIN + (ys_[i] + rng.random()) * LC_STEP
    if free(x, y, 1.2): add(x, y, rng.choice(['poplar', 'poplar', 'ash', 'shrub', 'shrub', 'elm']), rng.uniform(.6, 1.25))
# back-yard trees in residential blocks
res = [Polygon(way_xy(w)).buffer(0) for w in W.values() if w['tags'].get('landuse') == 'residential' and w['nodes'][0] == w['nodes'][-1]]
scatter(res, 1 / 420, ['elm', 'ash', 'spruce', 'shrub', 'elm'], .7, 1.15, rad=2.5)
print('trees', len(trees))

# props: street lights & parked cars on residential streets
props = []
for r in roads:
    if r['k'] not in ('residential', 'tertiary', 'secondary', 'primary') or r['br']: continue
    ls = LineString(r['pts']); L = ls.length; s = rng.uniform(5, 30)
    while s < L - 1:
        p0 = ls.interpolate(s); p1 = ls.interpolate(s + 1); dx, dy = p1.x - p0.x, p1.y - p0.y; n = math.hypot(dx, dy) or 1
        nx, ny = -dy / n, dx / n; ang = math.degrees(math.atan2(dy, dx))
        x, y = p0.x + nx * (r['w'] / 2 + 0.6), p0.y + ny * (r['w'] / 2 + 0.6)
        if free(x, y, 1.0): props.append(['light', round(x, 1), round(y, 1), round(hat(x, y) - BASE, 2), round(ang)])
        s += rng.uniform(38, 48)
    if r['k'] == 'residential':
        s = rng.uniform(3, 20)
        while s < L - 3:
            if rng.random() < 0.28:
                p0 = ls.interpolate(s); p1 = ls.interpolate(s + 1); dx, dy = p1.x - p0.x, p1.y - p0.y; n = math.hypot(dx, dy) or 1
                side = rng.choice((1, -1)); nx, ny = -dy / n * side, dx / n * side
                x, y = p0.x + nx * (r['w'] / 2 - 1.2), p0.y + ny * (r['w'] / 2 - 1.2)
                props.append(['car', round(x, 1), round(y, 1), round(hat(x, y) - BASE, 2), round(math.degrees(math.atan2(dy, dx)) + (0 if side > 0 else 180)), rng.randint(0, 7)])
            s += rng.uniform(7, 16)

# neighbourhood outlines
hoods = {}
for r in R.values():
    if r['tags'].get('admin_level') == '10' and r['tags'].get('name') in ('Buena Vista', 'Nutana', 'Central Business District'):
        ls = [LineString(way_xy(W[ref])) for t, ref, role in r['members'] if t == 'way' and ref in W and role == 'outer']
        polys = list(polygonize(linemerge(unary_union(ls)))) if ls else []
        if polys: hoods[r['tags']['name']] = [list(map(lambda c: [round(c[0], 1), round(c[1], 1)], max(polys, key=lambda g: g.area).exterior.coords))]

def ring_list(g):
    out = []
    for p in ([g] if g.geom_type == 'Polygon' else g.geoms):
        out.append({'o': [[round(x, 1), round(y, 1)] for x, y in p.exterior.coords], 'i': [[[round(x, 1), round(y, 1)] for x, y in h.coords] for h in p.interiors]})
    return out
scene = {
  'meta': {'origin_latlon': ORIGIN, 'crs': 'EPSG:32613 (UTM 13N) offset to origin; x=east, y=north, metres', 'origin_utm': [E0, N0],
           'region': [XMIN, YMIN, XMAX, YMAX], 'base_elev_m': BASE, 'water_level_m': WATER_LEVEL, 'era': 2007,
           'height': {'step': STEP, 'w': gw, 'h': gh, 'x0': XMIN, 'y0': YMIN}, 'landcover': {'step': LC_STEP, 'w': lw, 'h': lh, 'classes': CLS},
           'osm_attribution': '© OpenStreetMap contributors, ODbL 1.0', 'dem': 'Mapzen/AWS Terrain Tiles (Terrarium) - CDEM/SRTM derived'},
  'buildings': buildings, 'roads': roads, 'water': ring_list(WATER), 'trees': trees, 'props': props, 'hoods': hoods, 'removed2007': removed,
}
json.dump(scene, open('web/data/scene.json', 'w'), separators=(',', ':'))
(H - BASE).astype(np.float32).tofile('web/data/height.bin')
json.dump({'removed': removed, 'bridges': bridges_out}, open('data/time_warp_2007_log.json', 'w'), indent=1)
print('done')
