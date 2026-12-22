"""
Builds public/assets/models/letters.glb — the eight intro letters E Z I L L I O N.

Run headless:  blender -b -P tools/build_letters.py

Each letter is its own mesh (named L0_E, L1_Z ...), origin at its bounds centre,
placed at its final resting spot in the word. The site drops them from above and
settles them on these positions, so the layout (kerning, tracking) lives here.
"""
import bpy
import os
from mathutils import Vector

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
FONT = os.path.join(ROOT, "tools", "fonts", "ArchivoBlack-Regular.ttf")
OUT = os.path.join(ROOT, "public", "assets", "models", "letters.glb")

WORD = "EZILLION"
TRACKING = 0.06      # extra space between glyphs, in font units (size = 1)
EXTRUDE = 0.16       # half-depth of the slab
BEVEL = 0.022

bpy.ops.wm.read_factory_settings(use_empty=True)
font = bpy.data.fonts.load(FONT)

letters = []
cursor_x = 0.0
for i, ch in enumerate(WORD):
    bpy.ops.object.text_add(location=(0, 0, 0))
    ob = bpy.context.active_object
    ob.data.body = ch
    ob.data.font = font
    ob.data.size = 1.0
    ob.data.extrude = EXTRUDE
    ob.data.bevel_depth = BEVEL
    ob.data.bevel_resolution = 3
    ob.data.resolution_u = 10
    ob.data.align_x = "LEFT"
    # stand the glyph up so it faces Blender -Y (glTF +Z, toward the camera)
    ob.rotation_euler = (1.5707963, 0, 0)
    bpy.context.view_layer.update()

    bpy.ops.object.convert(target="MESH")
    bpy.ops.object.transform_apply(location=False, rotation=True, scale=False)

    # glyph bounds in object space (x = advance axis, z = up after the rotation)
    xs = [v.co.x for v in ob.data.vertices]
    width = max(xs) - min(xs)
    ob.location.x = cursor_x - min(xs)
    cursor_x += width + TRACKING

    bpy.context.view_layer.objects.active = ob
    ob.select_set(True)
    bpy.ops.object.origin_set(type="ORIGIN_GEOMETRY", center="BOUNDS")
    bpy.ops.object.shade_smooth_by_angle(angle=0.6)
    ob.select_set(False)
    ob.name = f"L{i}_{ch}"
    ob.data.name = ob.name
    letters.append(ob)

# centre the whole word on x = 0 and sit the baseline on z = 0
total = cursor_x - TRACKING
min_z = min((ob.matrix_world @ Vector(v.co)).z for ob in letters for v in ob.data.vertices)
for ob in letters:
    ob.location.x -= total / 2
    ob.location.z -= min_z

mat = bpy.data.materials.new("Letter")
mat.diffuse_color = (0.92, 0.9, 0.86, 1)
for ob in letters:
    ob.data.materials.append(mat)

for ob in letters:
    ob.select_set(True)
bpy.ops.export_scene.gltf(
    filepath=OUT,
    export_format="GLB",
    use_selection=True,
    export_apply=True,
    export_yup=True,
    export_normals=True,
    export_texcoords=False,
    export_materials="PLACEHOLDER",
)

tris = sum(len(ob.data.polygons) for ob in letters)
print(f"[letters] wrote {OUT}  width={total:.3f}  polys={tris}")
