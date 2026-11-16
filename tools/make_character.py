# Blender 4.3 background script: build the low-poly (~2.5k tri) player from Quaternius Universal Base Character (CC0)
# Region-painted outfit (tweed-ish jacket w/ elbow patches over grey hoodie, dark jeans, boots, bandaged right forearm),
# dirty-blonde hair, decimated, rig kept intact (UAL-compatible bone names). Output: web/models/player.glb
import bpy, bmesh, math, sys, os
from mathutils import Vector
ROOT = '/workspace/saskatoon-3d/'
SRC = ROOT + 'assets_src/ubc/Universal Base Characters[Standard]/'
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=SRC + 'Base Characters/Godot - UE/Superhero_Male_FullBody.gltf')
arm = [o for o in bpy.data.objects if o.type == 'ARMATURE'][0]
meshes = [o for o in bpy.data.objects if o.type == 'MESH']
body = max(meshes, key=lambda o: len(o.data.vertices))
for o in meshes:
    if o != body: bpy.data.objects.remove(o)
# hair
before = set(bpy.data.objects)
bpy.ops.import_scene.gltf(filepath=SRC + 'Hairstyles/Rigged to Head Bone/glTF (Godot -Unreal)/Hair_SimpleParted.gltf')
new = [o for o in bpy.data.objects if o not in before]
hair = [o for o in new if o.type == 'MESH'][0]
for o in new:
    if o.type == 'ARMATURE': bpy.data.objects.remove(o)
hair.parent = arm
for m in hair.modifiers:
    if m.type == 'ARMATURE': m.object = arm
if not any(m.type == 'ARMATURE' for m in hair.modifiers):
    md = hair.modifiers.new('Armature', 'ARMATURE'); md.object = arm

SKIN = (0.86, 0.66, 0.54); HAIR = (0.66, 0.53, 0.32); JACKET = (0.42, 0.36, 0.24); PATCH = (0.26, 0.18, 0.12)
HOOD = (0.47, 0.47, 0.49); JEANS = (0.15, 0.19, 0.29); BOOTS = (0.24, 0.16, 0.10); BAND = (0.88, 0.85, 0.78)
def region(p, n):
    x, fwd, z = p.x, -p.y, p.z; ax = abs(x)
    if z < 0.13: return BOOTS, 0.012
    if z < 0.97 and ax < 0.30: return JEANS, 0.008
    if z > 1.53 and ax < 0.16:
        if z > 1.60 and fwd < 0.02 and z < 1.66: return HOOD, 0.02   # hood bunched at back of neck
        return SKIN, 0.0
    if ax > 0.70: return SKIN, 0.0                                   # hands
    if x < -0.53 and ax > 0.53: return BAND, 0.004                   # right forearm: sleeve rolled, bandaged
    if ax > 0.17 and z > 1.25:                                       # arms (T-pose)
        if 0.42 < ax < 0.52 and p.y > 0.0: return PATCH, 0.024      # elbow patches
        return JACKET, 0.022
    if ax < 0.075 and fwd > 0.05 and 0.98 < z < 1.50: return HOOD, 0.016   # open jacket front shows hoodie
    if z > 1.48 and fwd < 0.0: return HOOD, 0.03                     # hood on the back
    return JACKET, 0.026
def paint(obj, force=None):
    me = obj.data; mw = obj.matrix_world; nm = mw.to_3x3().inverted().transposed()
    while len(me.color_attributes): me.color_attributes.remove(me.color_attributes[0])
    col = me.color_attributes.new('Col', 'BYTE_COLOR', 'POINT')
    me.color_attributes.active_color = col; me.color_attributes.render_color_index = 0
    for v in me.vertices:
        p = mw @ v.co; n = (nm @ v.normal).normalized()
        c, inf = (force, 0.0) if force else region(p, n)
        col.data[v.index].color = (c[0], c[1], c[2], 1)   # PSX shader works in display space, so store display values as-is
        if inf: v.co = mw.inverted() @ (p + n * inf)
paint(body); paint(hair, HAIR)
# join hair into body
bpy.ops.object.select_all(action='DESELECT'); body.select_set(True); hair.select_set(True); bpy.context.view_layer.objects.active = body
bpy.ops.object.join()
# merge by distance + decimate to target
bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.mesh.remove_doubles(threshold=0.002); bpy.ops.object.mode_set(mode='OBJECT')
tris = sum(len(p.vertices) - 2 for p in body.data.polygons)
target = 2600
d = body.modifiers.new('Dec', 'DECIMATE'); d.ratio = min(1.0, target / tris); d.use_collapse_triangulate = True
bpy.ops.object.modifier_apply(modifier='Dec')
tris2 = sum(len(p.vertices) - 2 for p in body.data.polygons)
# detail UV: cylindrical in bind space (for a tiled fabric-noise texture)
me = body.data
while me.uv_layers: me.uv_layers.remove(me.uv_layers[0])
uv = me.uv_layers.new(name='UVMap'); mw = body.matrix_world
for poly in me.polygons:
    for li in poly.loop_indices:
        p = mw @ me.vertices[me.loops[li].vertex_index].co
        uv.data[li].uv = (math.atan2(p.x, -p.y) / (2 * math.pi) * 6 + 0.5, p.z * 7)
# flat-ish SA look: one material, vertex colours
mat = bpy.data.materials.new('player'); mat.use_nodes = True
me.materials.clear(); me.materials.append(mat)
bpy.ops.object.shade_smooth()
for o in list(bpy.data.objects):
    if o.type == 'MESH' and o != body: bpy.data.objects.remove(o)
print('COLATTR', [a.name for a in me.color_attributes]); me.color_attributes.active_color = me.color_attributes[0]
bpy.ops.export_scene.gltf(filepath=ROOT + 'web/models/player.glb', export_format='GLB', export_animations=False, export_skins=True,
                          export_vertex_color='ACTIVE', export_all_vertex_colors=False, export_normals=True, export_texcoords=True, export_materials='EXPORT')
print('PLAYER TRIS', tris, '->', tris2)
