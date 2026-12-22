"""
Builds public/assets/models/objects.glb: one sculpture per course.

Run headless:  blender -b -P tools/build_objects.py

  network   generative AI       a ball of joined nodes
  bubble    vibe coding         a chat bubble that says </>
  gamepad   game development    a controller
  robot     robotics and IoT    a robot's head and shoulders
  pencil    graphic design      a fat pencil
  clapper   video editing       a clapperboard with a play mark
  stack     product design      three slabs, offset
  lock      cybersecurity       a padlock

Each one is a single mesh, centred on the origin, fitted to a 2-unit sphere.
Parts carry a tone, 0 (main colour) or 1 (accent), in the U of their UV map.
Blender is Z-up here, with -Y facing the viewer; the exporter turns that into
three.js's Y-up.
"""
import bpy
import bmesh
import math
import os
from mathutils import Vector

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
OUT = os.path.join(ROOT, "public", "assets", "models", "objects.glb")

bpy.ops.wm.read_factory_settings(use_empty=True)


def active():
    return bpy.context.view_layer.objects.active


def apply_modifiers(ob):
    bpy.ops.object.select_all(action="DESELECT")
    ob.select_set(True)
    bpy.context.view_layer.objects.active = ob
    for m in list(ob.modifiers):
        bpy.ops.object.modifier_apply(modifier=m.name)


def apply_transform(ob):
    bpy.ops.object.select_all(action="DESELECT")
    ob.select_set(True)
    bpy.context.view_layer.objects.active = ob
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)


def rounded_box(size, loc, radius, segments=5):
    bpy.ops.mesh.primitive_cube_add(size=1, location=loc)
    ob = active()
    ob.scale = size
    apply_transform(ob)
    m = ob.modifiers.new("bevel", "BEVEL")
    m.width = radius
    m.segments = segments
    m.limit_method = "ANGLE"
    apply_modifiers(ob)
    return ob


def cylinder(radius, depth, loc, verts=48, bevel=0.0, rot=(0, 0, 0)):
    bpy.ops.mesh.primitive_cylinder_add(vertices=verts, radius=radius, depth=depth, location=loc, rotation=rot)
    ob = active()
    apply_transform(ob)
    if bevel:
        m = ob.modifiers.new("bevel", "BEVEL")
        m.width = bevel
        m.segments = 4
        m.limit_method = "ANGLE"
        m.angle_limit = math.radians(50)
        apply_modifiers(ob)
    return ob


def sphere(radius, loc, seg=28, rings=18):
    bpy.ops.mesh.primitive_uv_sphere_add(radius=radius, location=loc, segments=seg, ring_count=rings)
    ob = active()
    apply_transform(ob)
    return ob


def rod(a, b, radius):
    a, b = Vector(a), Vector(b)
    d = b - a
    bpy.ops.mesh.primitive_cylinder_add(vertices=14, radius=radius, depth=d.length, location=(a + b) / 2)
    ob = active()
    ob.rotation_euler = d.to_track_quat("Z", "Y").to_euler()
    apply_transform(ob)
    return ob


def tone(ob, value):
    """Mark a part as main colour (0) or accent (1)."""
    uv = ob.data.uv_layers
    while uv:
        uv.remove(uv[0])
    for loop in uv.new(name="tone").data:
        loop.uv = (value, 0.5)
    return ob


def stroke(points, radius):
    """Round-ended line through points."""
    return [sphere(radius, p, 20, 14) for p in points] + [rod(a, b, radius) for a, b in zip(points, points[1:])]


def outline(corners, steps=10):
    """(x, z, radius) corners -> the same polygon with its corners rounded."""
    out = []
    n = len(corners)
    for i, (x, z, r) in enumerate(corners):
        p = Vector((x, z))
        a = (Vector(corners[i - 1][:2]) - p).normalized()
        b = (Vector(corners[(i + 1) % n][:2]) - p).normalized()
        half = a.angle(b) / 2
        centre = p + (a + b).normalized() * (r / math.sin(half))
        start = p + a * (r / math.tan(half)) - centre
        end = p + b * (r / math.tan(half)) - centre
        sweep = start.angle_signed(end)
        for k in range(steps + 1):
            t = -sweep * k / steps
            c, s_ = math.cos(t), math.sin(t)
            out.append(centre + Vector((start.x * c - start.y * s_, start.x * s_ + start.y * c)))
    return out


def plate(corners, depth, bevel=0.0, y=0.0, segments=5):
    """A rounded polygon, standing up and facing the viewer, given thickness."""
    bm = bmesh.new()
    face = bm.faces.new([bm.verts.new((p.x, y - depth / 2, p.y)) for p in outline(corners)])
    side = bmesh.ops.extrude_face_region(bm, geom=[face])["geom"]
    bmesh.ops.translate(bm, verts=[v for v in side if isinstance(v, bmesh.types.BMVert)], vec=(0, depth, 0))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    me = bpy.data.meshes.new("plate")
    bm.to_mesh(me)
    bm.free()
    ob = bpy.data.objects.new("plate", me)
    bpy.context.collection.objects.link(ob)
    if bevel:
        m = ob.modifiers.new("bevel", "BEVEL")
        m.width = bevel
        m.segments = segments
        m.limit_method = "ANGLE"
        m.angle_limit = math.radians(50)
        apply_modifiers(ob)
    return ob


def rect(x0, z0, x1, z1, r):
    return [(x0, z0, r), (x1, z0, r), (x1, z1, r), (x0, z1, r)]


def finish(parts, name, angle=0.6):
    bpy.ops.object.select_all(action="DESELECT")
    for p in parts:
        p.select_set(True)
    bpy.context.view_layer.objects.active = parts[0]
    if len(parts) > 1:
        bpy.ops.object.join()
    ob = active()
    vs = [v.co.copy() for v in ob.data.vertices]
    lo = Vector([min(v[i] for v in vs) for i in range(3)])
    hi = Vector([max(v[i] for v in vs) for i in range(3)])
    mid = (lo + hi) / 2
    r = max((v - mid).length for v in vs)
    for v in ob.data.vertices:
        v.co = (v.co - mid) / r
    ob.data.materials.clear()
    bpy.ops.object.shade_smooth_by_angle(angle=angle)
    ob.name = name
    ob.data.name = name
    return ob


objects = []

# --- network: icosahedron nodes, their edges, and a core ---------------------
bm = bmesh.new()
bmesh.ops.create_icosphere(bm, subdivisions=1, radius=1.0)
nodes = [v.co.copy() for v in bm.verts]
edges = [(e.verts[0].co.copy(), e.verts[1].co.copy()) for e in bm.edges]
bm.free()
parts = [tone(sphere(0.42, (0, 0, 0), 40, 26), 1)]
for i, n in enumerate(nodes):
    big = i % 3 == 0
    parts.append(tone(sphere(0.27 if big else 0.19, n), 1 if big else 0))
    if i % 2 == 0:
        parts.append(tone(rod((0, 0, 0), n, 0.035), 0))
for a, b in edges:
    parts.append(tone(rod(a, b, 0.045), 0))
objects.append(finish(parts, "network"))

# --- bubble: say what you want, get code ----------------------------------------
bubble = plate([
    (-1.35, -0.7, 0.42), (-0.85, -0.7, 0.06), (-0.98, -1.28, 0.09), (-0.12, -0.7, 0.12),
    (1.35, -0.7, 0.42), (1.35, 0.95, 0.42), (-1.35, 0.95, 0.42),
], 0.62, 0.17, segments=6)
parts = [tone(bubble, 0)]
F = -0.33
for line in (
    [(-0.5, F, 0.5), (-0.88, F, 0.125), (-0.5, F, -0.25)],
    [(0.17, F, 0.56), (-0.17, F, -0.31)],
    [(0.5, F, 0.5), (0.88, F, 0.125), (0.5, F, -0.25)],
):
    parts += [tone(o, 1) for o in stroke(line, 0.115)]
objects.append(finish(parts, "bubble"))

# --- gamepad ---------------------------------------------------------------------
half = [(0.62, -0.34, 0.3), (1.12, -1.12, 0.26), (1.78, -0.92, 0.36), (1.3, 0.74, 0.5)]
shell = plate(half + [(-x, z, r) for x, z, r in reversed(half)], 0.72, 0.26, segments=7)
parts = [tone(shell, 0)]
F = -0.36
face = (math.pi / 2, 0, 0)
parts += [tone(rounded_box((0.56, 0.2, 0.19), (-0.86, F, 0.27), 0.05), 1), tone(rounded_box((0.19, 0.2, 0.56), (-0.86, F, 0.27), 0.05), 1)]
for dx, dz in ((0.2, 0), (-0.2, 0), (0, 0.2), (0, -0.2)):
    parts.append(tone(cylinder(0.105, 0.22, (0.86 + dx, F, 0.27 + dz), 32, 0.035, face), 1))
for x in (-0.36, 0.36):
    parts.append(tone(cylinder(0.13, 0.3, (x, F - 0.02, -0.1), 32, 0, face), 0))
    parts.append(tone(cylinder(0.2, 0.11, (x, F - 0.2, -0.1), 40, 0.04, face), 1))
    parts.append(tone(rounded_box((0.62, 0.34, 0.2), (x * 2.35, 0.02, 0.72), 0.08), 1))
objects.append(finish(parts, "gamepad"))

# --- robot: head with a visor, ears, aerial, shoulders ----------------------------
side = (0, math.pi / 2, 0)
parts = [
    tone(plate(rect(-0.95, -0.55, 0.95, 0.75, 0.34), 1.15, 0.2, segments=6), 0),
    tone(plate(rect(-0.7, -0.27, 0.7, 0.47, 0.26), 0.2, 0.05, y=-0.6), 1),
    tone(rod((0, 0, 0.7), (0, 0, 1.12), 0.06), 0),
    tone(sphere(0.17, (0, 0, 1.22)), 1),
    tone(cylinder(0.3, 0.3, (0, 0, -0.66)), 1),
    tone(plate([(-1.12, -1.42, 0.12), (1.12, -1.42, 0.12), (0.86, -0.76, 0.3), (-0.86, -0.76, 0.3)], 0.95, 0.14), 0),
    tone(cylinder(0.13, 0.12, (0.42, -0.5, -1.1), 32, 0.035, (math.pi / 2, 0, 0)), 1),
]
for x in (-1, 1):
    parts.append(tone(cylinder(0.27, 0.22, (x * 1.03, 0, 0.1), 40, 0.05, side), 1))
    parts += [tone(o, 0) for o in stroke([(x * 0.3, -0.7, 0.02), (x * 0.3, -0.7, 0.18)], 0.105)]
objects.append(finish(parts, "robot"))

# --- pencil: hex body, ferrule, eraser, sharpened tip ------------------------------
R = 0.42
body = cylinder(R, 2.3, (0, 0, 0), verts=6, bevel=0.05)
bpy.ops.mesh.primitive_cone_add(vertices=48, radius1=R * 0.92, radius2=0.13, depth=0.72, location=(0, 0, -1.5), rotation=(math.pi, 0, 0))
wood = active()
apply_transform(wood)
lead = sphere(0.135, (0, 0, -1.87))
lead.scale = (1, 1, 1.6)
lead.location = (0, 0, 1.12)
apply_transform(lead)
ferrule = cylinder(R * 0.98, 0.36, (0, 0, 1.32), bevel=0.04)
ring_a = cylinder(R * 1.05, 0.07, (0, 0, 1.24), bevel=0.03)
ring_b = cylinder(R * 1.05, 0.07, (0, 0, 1.40), bevel=0.03)
eraser = cylinder(R * 0.92, 0.5, (0, 0, 1.7), bevel=0.16)
for part in (body, lead, eraser):
    tone(part, 0)
for part in (wood, ferrule, ring_a, ring_b):
    tone(part, 1)
pencil = finish([body, wood, lead, ferrule, ring_a, ring_b, eraser], "pencil", 0.5)
pencil.rotation_euler = (0, math.radians(32), 0)
apply_transform(pencil)
objects.append(pencil)

# --- clapper: board, fixed bar, raised bar, stripes, play mark -----------------------
def striped_bar(tilt):
    bar = [tone(plate(rect(-1.25, 0.0, 1.25, 0.36, 0.07), 0.4, 0.05), 0)]
    for k in range(4):
        x = -1.07 + k * 0.6
        bar.append(tone(plate([(x, 0.0, 0.015), (x + 0.28, 0.0, 0.015), (x + 0.46, 0.36, 0.015), (x + 0.18, 0.36, 0.015)], 0.46, 0.02), 1))
    for o in bar:
        o.rotation_euler = (0, -math.radians(tilt), 0)
        o.location = (-1.25, 0, 0.42) if tilt else (0, 0, 0.0)
        if tilt:  # swing about the left end
            c, s_ = math.cos(math.radians(tilt)), math.sin(math.radians(tilt))
            o.location = (-1.25 + 1.25 * c, 0, 0.42 + 1.25 * s_)
        apply_transform(o)
    return bar


parts = [tone(plate(rect(-1.25, -1.5, 1.25, -0.04, 0.16), 0.4, 0.07), 0)]
parts += striped_bar(0) + striped_bar(17)
parts.append(tone(plate([(-0.27, -1.16, 0.08), (0.4, -0.77, 0.08), (-0.27, -0.38, 0.08)], 0.56, 0.05), 1))
objects.append(finish(parts, "clapper"))

# --- stack: three slabs, each one shoved a little off the last ----------------------
slabs = []
for i, (dx, dy, turn) in enumerate([(0.0, 0.0, 0), (0.22, -0.12, 9), (-0.14, 0.1, -7)]):
    slab = rounded_box((2.3, 2.3, 0.46), (0, 0, 0), 0.17, 6)
    slab.rotation_euler = (0, 0, math.radians(turn))
    slab.location = (dx, dy, (i - 1) * 0.72)
    apply_transform(slab)
    slabs.append(tone(slab, 1 if i == 1 else 0))
objects.append(finish(slabs, "stack"))

# --- lock: body, shackle, keyhole ------------------------------------------
body = rounded_box((1.9, 0.8, 1.5), (0, 0, 0), 0.26, 7)
hole = cylinder(0.21, 0.16, (0, -0.4, 0.14), rot=(math.pi / 2, 0, 0), bevel=0.03)
slot = rounded_box((0.18, 0.16, 0.52), (0, -0.4, -0.16), 0.04, 3)

curve = bpy.data.curves.new("shackle", "CURVE")
curve.dimensions = "3D"
curve.bevel_depth = 0.17
curve.bevel_resolution = 8
pts = [(-0.58, 0, 0.6), (-0.58, 0, 1.15)]
pts += [(0.58 * math.cos(a), 0, 1.15 + 0.58 * math.sin(a)) for a in [math.pi * (1 - k / 24) for k in range(1, 24)]]
pts += [(0.58, 0, 1.15), (0.58, 0, 0.6)]
sp = curve.splines.new("POLY")
sp.points.add(len(pts) - 1)
for p, c in zip(sp.points, pts):
    p.co = (*c, 1)
sh = bpy.data.objects.new("shackle", curve)
bpy.context.collection.objects.link(sh)
bpy.ops.object.select_all(action="DESELECT")
sh.select_set(True)
bpy.context.view_layer.objects.active = sh
bpy.ops.object.convert(target="MESH")
objects.append(finish([tone(body, 0), tone(active(), 1), tone(hole, 1), tone(slot, 1)], "lock", 0.55))

# --- export --------------------------------------------------------------------
bpy.ops.object.select_all(action="DESELECT")
for ob in objects:
    ob.select_set(True)
bpy.ops.export_scene.gltf(
    filepath=OUT, export_format="GLB", use_selection=True, export_apply=True, export_yup=True,
    export_normals=True, export_texcoords=True, export_materials="NONE",
)
for ob in objects:
    print(f"[objects] {ob.name}: {len(ob.data.polygons)} polys")

# --- contact sheet, only for checking the models by eye: -- --preview out.png ---
import sys
if "--preview" in sys.argv:
    path = sys.argv[sys.argv.index("--preview") + 1]
    for i, ob in enumerate(objects):
        ob.location = ((i % 4) * 2.4, 0, -(i // 4) * 2.4)
        ob.rotation_euler = (math.radians(12), 0, math.radians(20))
    cam = bpy.data.objects.new("cam", bpy.data.cameras.new("cam"))
    cam.data.type = "ORTHO"
    cam.data.ortho_scale = 9.8
    cam.location = (3.6, -12, -1.2)
    cam.rotation_euler = (math.pi / 2, 0, 0)
    bpy.context.collection.objects.link(cam)
    sc = bpy.context.scene
    sc.camera = cam
    sc.render.engine = "BLENDER_WORKBENCH"
    sc.display.shading.show_cavity = True
    sc.display.shading.show_backface_culling = True
    sc.render.resolution_x, sc.render.resolution_y = 1400, 720
    sc.render.filepath = path
    bpy.ops.render.render(write_still=True)
