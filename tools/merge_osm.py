# Merge OSM API tiles into one JSON {nodes:{id:[lat,lon]}, ways:{id:{nodes,tags}}, rels:{id:{members,tags}}}
import glob, json, xml.etree.ElementTree as ET
nodes, ways, rels, ntags = {}, {}, {}, {}
for f in sorted(glob.glob('data/raw/tiles/*.osm')):
    for el in ET.parse(f).getroot():
        t = {c.get('k'): c.get('v') for c in el if c.tag == 'tag'}
        i = el.get('id')
        if el.tag == 'node':
            nodes[i] = [float(el.get('lat')), float(el.get('lon'))]
            if t: ntags[i] = t
        elif el.tag == 'way':
            ways[i] = {'nodes': [c.get('ref') for c in el if c.tag == 'nd'], 'tags': t}
        elif el.tag == 'relation':
            rels[i] = {'members': [[c.get('type'), c.get('ref'), c.get('role')] for c in el if c.tag == 'member'], 'tags': t}
json.dump({'nodes': nodes, 'ntags': ntags, 'ways': ways, 'rels': rels}, open('data/raw/osm_merged.json', 'w'))
print(len(nodes), len(ntags), len(ways), len(rels))
