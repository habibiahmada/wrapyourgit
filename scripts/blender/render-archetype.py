# Renders an archetype's city block (a Sculta GLB under art-src/archetypes) in Blender Cycles with
# the soft look the maintainer approved on 2026-12-11: bevelled corners, soft light, a green rim,
# glowing emissives and bloom, on a transparent background so the pages can lay it on any ground.
# The ground only catches shadows. Run by scripts/render-archetypes.ts:
#   blender -b -P render-archetype.py -- in.glb out.png [width] [height] [samples]
import math
import sys

import bpy
import numpy as np
from mathutils import Vector

argv = sys.argv[sys.argv.index("--") + 1:]
src, dst = argv[0], argv[1]
width = int(argv[2]) if len(argv) > 2 else 1200
height = int(argv[3]) if len(argv) > 3 else 900
samples = int(argv[4]) if len(argv) > 4 else 96

bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
bpy.ops.import_scene.gltf(filepath=src)
meshes = [o for o in scene.objects if o.type == "MESH"]

import bmesh


def mat_name(o):
    return o.active_material.name if o.active_material else ""


def kind(o):
    n = mat_name(o)
    if n.startswith(("leaf", "leaves")):
        return "leaf"
    for k in ("cloud", "moon"):
        if n.startswith(k):
            return k
    return ""


def puff(o, levels):
    # glTF arrives as split triangles; weld and re-quad it so the subdivision rounds each box
    # into a smooth pillow instead of a lumpy one.
    bm = bmesh.new()
    bm.from_mesh(o.data)
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-4)
    bm.verts.index_update()
    bmesh.ops.join_triangles(bm, faces=bm.faces, angle_face_threshold=0.1, angle_shape_threshold=3.2)
    # Subdivision shrinks a box by about a quarter; grow each box back about its own centre
    # (one object may hold several trees, so never scale about the object's centre).
    seen = set()
    for start in bm.verts:
        if start.index in seen:
            continue
        piece, stack = [], [start]
        seen.add(start.index)
        while stack:
            v = stack.pop()
            piece.append(v)
            for e in v.link_edges:
                w = e.other_vert(v)
                if w.index not in seen:
                    seen.add(w.index)
                    stack.append(w)
        c = sum((v.co for v in piece), Vector()) / len(piece)
        for v in piece:
            v.co = c + (v.co - c) * 1.3
    bm.to_mesh(o.data)
    bm.free()
    s = o.modifiers.new("puff", "SUBSURF")
    s.levels = s.render_levels = levels
    for p in o.data.polygons:
        p.use_smooth = True


# Leaves and clouds: the same blocks, rounded into soft puffs.
for o in meshes:
    if kind(o) in ("leaf", "cloud"):
        puff(o, 3)
        if kind(o) == "cloud":
            for n in o.active_material.node_tree.nodes:
                if n.type == "BSDF_PRINCIPLED":
                    n.inputs["Base Color"].default_value = (0.32, 0.38, 0.55, 1)

# The moon: the pixel crescent is replaced by a real one, a sphere with a bite taken out.
moon_parts = [o for o in meshes if kind(o) == "moon"]
if moon_parts:
    mpts = [o.matrix_world @ Vector(c) for o in moon_parts for c in o.bound_box]
    mc = sum(mpts, Vector()) / len(mpts)
    mz = max(p.z for p in mpts) - min(p.z for p in mpts)
    mmat = moon_parts[0].active_material
    for o in moon_parts:
        bpy.data.objects.remove(o)
    R = mz / 2
    bpy.ops.mesh.primitive_uv_sphere_add(radius=R, segments=48, ring_count=24, location=mc)
    moon = bpy.context.active_object
    bpy.ops.object.shade_smooth()
    moon.data.materials.append(mmat)
    # The bite is a long cylinder along the line of sight, so the outline reads as a crescent.
    look = Vector((-1, 1, -1)).normalized()
    side = Vector((1, 1, 0)).normalized()
    upv = side.cross(look).normalized() * -1
    bpy.ops.mesh.primitive_cylinder_add(radius=R * 0.82, depth=R * 6, vertices=64,
                                        location=mc + side * R * 0.55 + upv * R * 0.2)
    bite = bpy.context.active_object
    bite.rotation_euler = look.to_track_quat("Z", "Y").to_euler()
    bite.hide_render = True
    bite.display_type = "WIRE"
    b = moon.modifiers.new("bite", "BOOLEAN")
    b.operation = "DIFFERENCE"
    b.object = bite
    meshes = [o for o in scene.objects if o.type == "MESH" and o is not bite]

# Soft corners: a small bevel on every box edge, so each corner catches a highlight.
for o in meshes:
    if kind(o) in ("leaf", "cloud") or o.name.startswith("Sphere"):
        continue
    m = o.modifiers.new("bevel", "BEVEL")
    m.width = 0.018
    m.segments = 3
    m.limit_method = "ANGLE"
    m.angle_limit = math.radians(40)
    m.use_clamp_overlap = True
    m.harden_normals = True

# Materials: a little less shiny, and emissives strong enough to light what is near them.
for mat in bpy.data.materials:
    if not mat.use_nodes:
        continue
    for n in mat.node_tree.nodes:
        if n.type != "BSDF_PRINCIPLED":
            continue
        n.inputs["Roughness"].default_value = max(n.inputs["Roughness"].default_value, 0.85)
        n.inputs["Specular IOR Level"].default_value = 0.25
        n.inputs["Metallic"].default_value = min(n.inputs["Metallic"].default_value, 0.2)
        # The glTF importer leaves Emission Color white on every material; only the ones that
        # really glow get a strength above zero.
        strength = n.inputs["Emission Strength"]
        if strength.default_value > 0:
            strength.default_value = 1.2

# Scene bounds, for the camera and the lights.
pts = [o.matrix_world @ Vector(c) for o in meshes for c in o.bound_box]
lo = Vector((min(p.x for p in pts), min(p.y for p in pts), min(p.z for p in pts)))
hi = Vector((max(p.x for p in pts), max(p.y for p in pts), max(p.z for p in pts)))
mid = (lo + hi) / 2

# The isometric camera Sculta uses: from +x, -y, +z, orthographic.
cam_data = bpy.data.cameras.new("cam")
cam_data.type = "ORTHO"
cam = bpy.data.objects.new("cam", cam_data)
scene.collection.objects.link(cam)
cam.rotation_euler = (math.radians(54.736), 0, math.radians(45))
view = Vector((-1, 1, -1)).normalized()
cam.location = mid - view * 60
right = Vector((1, 1, 0)).normalized()
up = right.cross(view).normalized() * -1
xs = [(p - mid).dot(right) for p in pts]
ys = [(p - mid).dot(up) for p in pts]
# Framed on the island, not on what stands on it: every archetype's island is the same square, so
# each sheet puts the island, and the plaza with Cell in its middle, at the same place. The ride
# places all six with one set of numbers (stations/archetype.ts FIGURE). The island spans
# 1 / ISLAND_FILL of the width (an orthographic camera's scale spans the wider side), and its
# near corner stands BOTTOM_PX over the frame's foot; towers and cranes rise into the room above.
ISLAND_FILL = 1.3
BOTTOM_PX = 40
aspect = height / width
base = [p for p in pts if p.z < lo.z + 0.05]
bx = [(p - mid).dot(right) for p in base]
cam_data.ortho_scale = (max(bx) - min(bx)) * ISLAND_FILL
half = cam_data.ortho_scale * aspect / 2
margin = BOTTOM_PX / height * 2 * half
# `up` above points down the frame (right x view, negated): the island's near corner, the lowest
# point on screen, has the largest coordinate along it.
cam.location += right * (max(bx) + min(bx)) / 2 + up * (max(ys) - half + margin)
cam_data.clip_end = 200
scene.camera = cam

# A ground under the island that only catches its shadow: the rest of it is transparent.
bpy.ops.mesh.primitive_plane_add(size=80, location=(mid.x, mid.y, lo.z - 0.02))
ground = bpy.context.active_object
gmat = bpy.data.materials.new("ground")
gmat.use_nodes = True
gb = gmat.node_tree.nodes["Principled BSDF"]
gb.inputs["Base Color"].default_value = (0.012, 0.018, 0.016, 1)
gb.inputs["Roughness"].default_value = 0.9
ground.data.materials.append(gmat)
ground.is_shadow_catcher = True

# Light: a soft key from the front left, a cool fill, a green rim from behind, a dim world.
def area(name, loc, energy, color, size_):
    d = bpy.data.lights.new(name, "AREA")
    d.energy = energy
    d.color = color
    d.size = size_
    o = bpy.data.objects.new(name, d)
    o.location = loc
    scene.collection.objects.link(o)
    o.rotation_euler = (mid - Vector(loc)).to_track_quat("-Z", "Y").to_euler()

r = (hi - lo).length
area("key", mid + Vector((-0.4, -1.0, 1.2)) * r, 7000, (1.0, 0.93, 0.84), r * 0.6)
area("fill", mid + Vector((1.2, -0.3, 0.6)) * r, 2500, (0.75, 0.85, 1.0), r * 0.6)
area("rim", mid + Vector((-0.2, 1.2, 0.5)) * r, 3500, (0.25, 1.0, 0.45), r * 0.4)
world = bpy.data.worlds.new("world")
world.use_nodes = True
world.node_tree.nodes["Background"].inputs["Color"].default_value = (0.01, 0.016, 0.014, 1)
world.node_tree.nodes["Background"].inputs["Strength"].default_value = 1.0
scene.world = world

# Cycles, denoised.
scene.render.engine = "CYCLES"
scene.cycles.device = "CPU"
scene.cycles.samples = samples
scene.cycles.use_denoising = True
scene.render.resolution_x = width
scene.render.resolution_y = height
scene.render.film_transparent = True
scene.render.resolution_percentage = 100
scene.view_settings.view_transform = "AgX"
scene.view_settings.look = "AgX - Base Contrast"
scene.render.image_settings.file_format = "PNG"
scene.render.image_settings.color_mode = "RGBA"
scene.render.filepath = dst
bpy.ops.render.render(write_still=True)

# Bloom: the bright parts, blurred wide, added back. It works on premultiplied colour, and the
# glow raises alpha where it spills past the block, or it would vanish on a transparent ground.
img = bpy.data.images.load(dst)
img.colorspace_settings.name = "Non-Color"
img.alpha_mode = "STRAIGHT"
px = np.array(img.pixels[:], dtype=np.float32).reshape(height, width, 4)
alpha = px[..., 3:4]
LUMA = np.array([0.2126, 0.7152, 0.0722], dtype=np.float32)


def box(a, k, axis):
    c = np.cumsum(np.pad(a, [(k + 1, k) if i == axis else (0, 0) for i in range(3)], mode="edge"), axis=axis)
    hi_ = np.take(c, range(2 * k + 1, c.shape[axis]), axis=axis)
    lo_ = np.take(c, range(0, c.shape[axis] - 2 * k - 1), axis=axis)
    return (hi_ - lo_) / (2 * k + 1)

# The shadow catcher takes every shadow the lights throw, some of them long and reaching for the
# frame's edge. On the approved dark ground they disappeared; on a transparent one they would
# smudge the page and stop a trim from finding the block. Keep the shadow close round the block
# and fade it out over about SHADOW_PX.
SHADOW_PX = 40
solid = (alpha >= 0.98).astype(np.float32)
near = solid
for _ in range(3):
    near = box(box(near, SHADOW_PX // 3, 0), SHADOW_PX // 3, 1)
keep = np.clip(near * 2.5, 0, 1)
alpha = np.where(solid > 0, alpha, alpha * keep)
rgb = px[..., :3] * alpha
lum = rgb @ LUMA
bright = rgb * np.clip((lum - 0.85) / 0.15, 0, 1)[..., None]

glow = np.zeros_like(bright)
size = max(width, height)
for k, w in ((size // 160, 0.18), (size // 60, 0.1)):
    b = bright
    for _ in range(3):
        b = box(box(b, k, 0), k, 1)
    glow += b * w
lit = np.clip(rgb + glow, 0, 1)
a = np.clip(alpha + (glow @ LUMA)[..., None] * (1 - alpha), 0, 1)
px[..., :3] = np.where(a > 0, lit / np.maximum(a, 1e-6), 0).clip(0, 1)
px[..., 3:4] = a
img.pixels[:] = px.ravel()
img.filepath_raw = dst
img.file_format = "PNG"
img.save()
print("rendered", dst)
