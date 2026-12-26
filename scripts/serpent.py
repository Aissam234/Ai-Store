"""Blender 4.5: blender -b -t 2 -P scripts/serpent.py [-- path/to/editable.blend].
One articulated link from X=-1 to X=0. The web rig joins copies along the moving spine.
"""
import sys
from pathlib import Path

import bpy
import bmesh

bpy.ops.wm.read_factory_settings(use_empty=True)


def finish(name, color, metal, roughness):
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    bsdf = mat.node_tree.nodes.get("Principled BSDF")
    bsdf.inputs["Base Color"].default_value = (*color, 1)
    bsdf.inputs["Metallic"].default_value = metal
    bsdf.inputs["Roughness"].default_value = roughness
    return mat


graphite = finish("Graphite", (.028, .024, .032), .88, .24)
silver = finish("Titanium", (.64, .61, .64), .97, .22)
ruby = finish("Ruby", (.72, .008, .035), .74, .25)
line = finish("Filament", (.98, .012, .035), .15, .26)


def mesh(name, vertices, faces, material, smooth=True):
    data = bpy.data.meshes.new(name)
    data.from_pydata(vertices, [], faces)
    bm = bmesh.new()
    bm.from_mesh(data)
    bmesh.ops.recalc_face_normals(bm, faces=list(bm.faces))
    bm.to_mesh(data)
    bm.free()
    for face in data.polygons:
        face.use_smooth = smooth
    obj = bpy.data.objects.new(name, data)
    bpy.context.collection.objects.link(obj)
    data.materials.append(material)
    return obj


def rail(name, y, z, width, height, material, bevel, gap=0):
    # Octagonal cross sections. The narrow edge loops retain the polished chamfers.
    w, h, b = width/2, height/2, bevel
    section = [(-w+b, -h), (w-b,-h), (w,-h+b), (w,h-b), (w-b,h),
               (-w+b,h), (-w,h-b), (-w,-h+b)]
    vertices, faces = [], []
    rings = [(0,1), (1,1)] if not gap else [(gap,.89),(gap+.043,1),(1-gap-.043,1),(1-gap,.89)]
    for x, scale in rings:
        vertices.extend([(-x, y+dy*scale, z+dz*scale) for dy,dz in section])
    for j in range(len(rings)-1):
        for k in range(8):
            a, b = j*8+k, j*8+(k+1)%8
            faces.append((a, b, b+8, a+8))
    if gap:
        faces.extend([list(range(8)), list(range(len(vertices)-8,len(vertices)))])
    mesh(name, vertices, faces, material, smooth=False)


rail("Spine", 0, 0, 1.88, .68, graphite, .16)
rail("Inlay", 0, 0, .92, .85, ruby, .11, .022)
for d in [-1,1]:
    rail("Chamfer", d*.76, 0, .42, .78, silver, .09)
    rail("Edge", d*.975, 0, .075, .38, ruby, .024)
    rail("Trace", d*.513, 0, .046, .81, line, .018)
    rail("Rail", d*.775, 0, .14, .8, graphite, .025, .04)

bpy.ops.export_scene.gltf(filepath=str(Path(__file__).resolve().parents[1]/"public/serpent.glb"),
                          export_format='GLB', export_yup=False, export_animations=False)
if "--" in sys.argv:
    for obj in bpy.context.scene.objects:
        modifier = obj.modifiers.new("Adjustable chain", 'ARRAY')
        modifier.use_relative_offset = False
        modifier.use_constant_offset = True
        modifier.constant_offset_displace = (-1, 0, 0)
        modifier.count = 12
    bpy.context.preferences.filepaths.save_version = 0
    bpy.ops.wm.save_as_mainfile(filepath=str(Path(sys.argv[-1]).resolve()), compress=True)
