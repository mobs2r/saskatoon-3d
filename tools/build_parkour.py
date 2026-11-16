"""Parkour data: OSM fences / walls / guard rails / planters inside the playable area -> web/data/parkour.json.
Heights from OSM `height` tag when present, else defaults (fence 1.2 m, wall 1.0 m, guard rail 0.8 m, planter 0.5 m).
Usage: .venv/bin/python tools/build_parkour.py [web_dir]   (run after build_play.py)"""
import json, sys, re
from shapely.geometry import LineString, Polygon
sys.argv += [] ; WEB = sys.argv[1] if len(sys.argv) > 1 else 'web'
exec(open('tools/build_data.py').read().split("d = json.load(")[0])          # imports + ll2xy projection only
d = json.load(open('data/raw/osm_merged.json')); N, W = d['nodes'], d['ways']
S = json.load(open(f'{WEB}/data/scene.json'))
walls = S['play']['walls']; outer = Polygon(walls[0])
DEF = {'fence': 1.2, 'wall': 1.0, 'guard_rail': 0.8, 'planter': 0.5, 'retaining_wall': 1.0, 'handrail': 1.0}
out = []
for wid, w in W.items():
    t = w.get('tags', {}); k = t.get('barrier') or (t.get('man_made') if t.get('man_made') == 'planter' else None)
    if k not in DEF: continue
    pts = [ll2xy(*N[n]) for n in w['nodes'] if n in N]
    if len(pts) < 2: continue
    ls = LineString(pts)
    if not ls.intersects(outer): continue
    h = DEF[k]
    m = re.match(r'([\d.]+)', t.get('height', ''))
    if m: h = min(3.0, float(m.group(1)))
    out.append({'k': k, 'h': round(h, 2), 'pts': [list(p) for p in pts], 'src': f'osm:way/{wid}'})
# ---- procedural (FICTIONAL placement) back-lane yard fences: Buena Vista lots back onto lanes; OSM maps almost none ----
from shapely.ops import unary_union
from shapely.strtree import STRtree
import zlib
bl = [Polygon(b['f']).buffer(0.8) for b in S['buildings'] if not b.get('w') and len(b['f']) >= 3]
btree = STRtree(bl)
roads_other = [LineString([p[:2] for p in r['pts']]).buffer(r['w'] / 2 + 0.6) for r in S['roads'] if r['k'] not in ('alley', 'service', 'path', 'footway', 'cycleway') and len(r['pts']) >= 2]
rtree = STRtree(roads_other)
nproc = 0
for r in S['roads']:
    if r['k'] not in ('alley', 'service') or r.get('w2') or len(r['pts']) < 2: continue
    c = LineString([p[:2] for p in r['pts']])
    if not c.within(outer.buffer(-5)) or c.length < 15: continue
    for side in (1, -1):
        try: off = c.parallel_offset(r['w'] / 2 + 1.0, 'left' if side > 0 else 'right')
        except Exception: continue
        geoms = [off] if off.geom_type == 'LineString' else list(getattr(off, 'geoms', []))
        for g in geoms:
            cut = [btree.geometries[i] for i in btree.query(g)] + [rtree.geometries[i] for i in rtree.query(g)]
            if cut: g = g.difference(unary_union(cut))
            parts = [g] if g.geom_type == 'LineString' else list(getattr(g, 'geoms', []))
            for q in parts:
                if q.geom_type != 'LineString' or q.length < 4: continue
                hv = zlib.crc32(f"{r['id']}{side}{round(q.coords[0][0])}".encode()) % 3
                h = (1.2, 1.8, 1.2)[hv]
                out.append({'k': 'fence', 'h': h, 'style': 'chainlink' if h < 1.5 else 'wood', 'pts': [[round(x, 2), round(y, 2)] for x, y in q.coords], 'src': 'procedural (fictional placement): back-lane yard fence'})
                nproc += 1
print('procedural fences', nproc)
json.dump({'barriers': out, 'note': 'OpenStreetMap contributors, ODbL'}, open(f'{WEB}/data/parkour.json', 'w'), separators=(',', ':'))
import collections; print(len(out), collections.Counter(o['k'] for o in out))
