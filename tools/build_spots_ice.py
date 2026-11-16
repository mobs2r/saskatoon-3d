"""Third pass: real OSM benches (replace generated), river ice-sheet mask with open leads, spot list."""
import json, math
import numpy as np
from PIL import Image, ImageDraw
from pyproj import Transformer
from shapely.geometry import Point, LineString, Polygon
from shapely.ops import unary_union
from scipy.ndimage import gaussian_filter, zoom
S = json.load(open('web/data/scene.json')); M = S['meta']
XMIN, YMIN, XMAX, YMAX = M['region']
d = json.load(open('data/raw/osm_merged.json'))
T = Transformer.from_crs(4326, 32613, always_xy=True); E0, N0 = M['origin_utm']
def ll2xy(lat, lon): e, n = T.transform(lon, lat); return e - E0, n - N0
walls = S['play']['walls']; PLAY = Polygon(walls[0])
paths = [LineString(r['pts']) for r in S['roads'] if r['k'] in ('path', 'footway', 'cycleway', 'pedestrian')]
from shapely.strtree import STRtree
pt_tree = STRtree(paths)
# --- real benches from OSM (amenity=bench). Positions are current OSM; many Meewasin benches predate 2007 but not verified individually.
benches = []; grind = [g for g in S['grind'] if g[0] != 'bench']
for nid, t in d['ntags'].items():
    if t.get('amenity') != 'bench' or nid not in d['nodes']: continue
    x, y = ll2xy(*d['nodes'][nid]); p = Point(x, y)
    if not PLAY.contains(p): continue
    near = pt_tree.query_nearest(p); a = 0.0
    if len(near):
        ln = paths[int(near[0])]; s = ln.project(p); q0 = ln.interpolate(max(0, s - 1)); q1 = ln.interpolate(min(ln.length, s + 1)); a = math.atan2(q1.y - q0.y, q1.x - q0.x)
    benches.append([round(x, 2), round(y, 2), round(math.degrees(a), 1), 'osm:node/' + nid])
    grind.append(['bench', [[round(x - math.cos(a) * 0.9, 2), round(y - math.sin(a) * 0.9, 2), 0.45], [round(x + math.cos(a) * 0.9, 2), round(y + math.sin(a) * 0.9, 2), 0.45]]])
S['benches'] = benches; S['grind'] = grind
print('real OSM benches in play area', len(benches))
# --- river ice: mostly frozen; open leads along the current's centre line (meandering, broken) + holes around piers in water
st = 2.0; w, h = int((XMAX - XMIN) / st), int((YMAX - YMIN) / st)
img = Image.new('L', (w, h), 0); dr = ImageDraw.Draw(img)
def tp(x, y): return ((x - XMIN) / st, h - 1 - (y - YMIN) / st)
rng = np.random.default_rng(5)
flow = S['flow']
for i in range(len(flow) - 1):
    (x0, y0, w0), (x1, y1, w1) = flow[i], flow[i + 1]
    if rng.random() < 0.55:   # broken lead
        off = (rng.random() - 0.5) * w0 * 0.25
        wd = rng.uniform(4, 14) / st
        dr.line([tp(x0 + off, y0), tp(x1 + off, y1)], fill=255, width=int(wd))
water = unary_union([Polygon(r['o'], r['i']) for r in S['water']])
for b in S['bridges']:
    for px, py, gz, dz, ang in b['piers']:
        if water.contains(Point(px, py)):
            r = rng.uniform(6, 11) / st; cx, cy = tp(px, py); dr.ellipse([cx - r, cy - r, cx + r, cy + r], fill=255)
m = np.asarray(img).astype(np.float32) / 255
n = zoom(rng.random((h // 16 + 2, w // 16 + 2)).astype(np.float32), 16, order=3)[:h, :w]
m = np.clip(gaussian_filter(m, 1.2) * 1.4 - (n - 0.5) * 0.6, 0, 1)
Image.fromarray((m * 255).astype(np.uint8)).save('web/data/rivermask.png')
S['meta']['river'] = 'mostly frozen (ice sheet), open leads along current + at piers'
# ice pans only inside leads
pans = []
ys, xs = np.nonzero(m > 0.6)
for k in rng.choice(len(xs), size=min(60, len(xs)), replace=False):
    pans.append([round(XMIN + xs[k] * st, 1), round(YMIN + (h - 1 - ys[k]) * st, 1), round(float(rng.uniform(1.5, 4)), 2), int(rng.integers(0, 360))])
S['pans'] = pans
json.dump(S, open('web/data/scene.json', 'w'), separators=(',', ':'))
print('ok pans', len(pans))
