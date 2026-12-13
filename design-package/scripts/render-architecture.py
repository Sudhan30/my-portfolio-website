"""Build the portfolio model with Blender 4.0.2 in an empty output directory.

Run blender -b -t 12 -noaudio -P /path/to/render-architecture.py
Set SHOTS=hero,records,detail,gimbal to choose stills, SIZE=1440 and SAMPLES=128.
For the site convert each PNG to a 1100px WebP at quality 91.
"""

import bpy as b
import os
from mathutils import Euler, Vector
from math import pi, cos, sin

b.ops.wm.read_factory_settings(use_empty=True)
scene = b.context.scene
scene.render.engine = "CYCLES"
scene.cycles.samples = int(os.getenv("SAMPLES", "128"))
scene.cycles.max_bounces = 5
scene.cycles.use_denoising = False
scene.render.resolution_x = scene.render.resolution_y = int(os.getenv("SIZE", "1440"))
scene.render.resolution_percentage = 100
scene.render.film_transparent = True
scene.render.image_settings.file_format = "PNG"
scene.render.image_settings.color_mode = "RGBA"
scene.view_settings.view_transform = "AgX"
scene.view_settings.look = "AgX - Medium High Contrast"
world = scene.world = b.data.worlds.new("Skylight")
world.use_nodes = True
bg = world.node_tree.nodes["Background"]
bg.inputs[0].default_value = (0.78, 0.84, 1, 1)
bg.inputs[1].default_value = 0.68


def mat(name, c, metal=0, rough=0.3):
    a = b.data.materials.new(name)
    a.use_nodes = True
    p = a.node_tree.nodes["Principled BSDF"]
    p.inputs["Base Color"].default_value = (*c, 1)
    p.inputs["Metallic"].default_value = metal
    p.inputs["Roughness"].default_value = rough
    a.diffuse_color = (*c, 1)
    return a


white = mat("Porcelain", (0.83, 0.87, 0.94), 0.12, 0.27)
paper = mat("Cotton stock", (0.97, 0.96, 0.89), 0, 0.54)
silver = mat("Machined aluminium", (0.62, 0.69, 0.8), 0.84, 0.23)
blue = mat("Ultramarine enamel", (0.008, 0.042, 0.52), 0.29, 0.22)
ink = mat("Midnight", (0.008, 0.019, 0.051), 0.36, 0.32)
ice = mat("Powder blue", (0.24, 0.47, 0.95), 0.28, 0.26)
gold = mat("Signal orange", (1, 0.23, 0.012), 0.25, 0.22)
brass = mat("Champagne brass", (0.97, 0.49, 0.084), 0.75, 0.2)
teal = mat("Sea green", (0.018, 0.5, 0.47), 0.23, 0.26)


def finish(o, ma, name):
    o["stage"] = stage
    o.name = name
    o.data.materials.append(ma)
    return o


def bevel(o, r):
    if r:
        if hasattr(o.data, "use_auto_smooth"):
            o.data.use_auto_smooth = True
        mod = o.modifiers.new("Rounded edges", "BEVEL")
        mod.width = r
        mod.segments = 5
        mod.harden_normals = True
        o.modifiers.new("Face normals", "WEIGHTED_NORMAL")
    return o


def box(pos, d, ma, r=0, name="Plate"):
    b.ops.mesh.primitive_cube_add(size=1, location=pos)
    o = b.context.object
    for v in o.data.vertices:
        for i in range(3):
            v.co[i] *= d[i]
    return bevel(finish(o, ma, name), r)


def disc(pos, r, h, ma, be=0.016):
    b.ops.mesh.primitive_cylinder_add(vertices=64, radius=r, depth=h, location=pos)
    return bevel(finish(b.context.object, ma, "Bearing"), min(be, h * 0.42))


def ball(pos, r, ma):
    b.ops.mesh.primitive_uv_sphere_add(
        segments=56, ring_count=32, radius=r, location=pos
    )
    o = b.context.object
    b.ops.object.shade_smooth()
    return finish(o, ma, "Signal")


def tube(coords, ma, r=0.025, closed=False):
    d = b.data.curves.new("Route", "CURVE")
    d.dimensions = "3D"
    d.bevel_depth = r
    d.bevel_resolution = 4
    d.use_fill_caps = True
    s = d.splines.new("POLY")
    s.points.add(len(coords) - 1)
    for p, co in zip(s.points, coords):
        p.co = (*co, 1)
    s.use_cyclic_u = closed
    o = b.data.objects.new("Route", d)
    scene.collection.objects.link(o)
    return finish(o, ma, "Route")


def circle(pos, r, ma, w=0.035):
    return tube(
        [
            (pos[0] + r * cos(i * pi / 80), pos[1] + r * sin(i * pi / 80), pos[2])
            for i in range(160)
        ],
        ma,
        w,
        True,
    )


font = b.data.fonts.load(
    os.getenv("MODEL_FONT", "/usr/share/fonts/truetype/dejavu/DejaVuSansMono-Bold.ttf")
)


def label(txt, pos, size, ma):
    f = b.data.curves.new(txt, "FONT")
    f.body = txt
    f.font = font
    f.size = size
    f.align_x = "CENTER"
    f.align_y = "CENTER"
    f.extrude = 0.001
    f.resolution_u = 6
    o = b.data.objects.new(txt, f)
    scene.collection.objects.link(o)
    o.location = pos
    o.rotation_euler.x = pi / 2
    finish(o, ma, txt)


def layer(z, i, title):
    top = blue if i == 2 else white
    box((0, 0, z - 0.19), (3.87, 3.21, 0.18), ink, 0.085)
    box((0, 0, z - 0.115), (4.01, 3.36, 0.08), silver, 0.039)
    box((0, 0, z + 0.04), (4.06, 3.4, 0.32), top, 0.135)
    label(
        "0%d  /  %s" % (i, title),
        (-0.62, -1.704, z + 0.04),
        0.194,
        white if i == 2 else ink,
    )
    for j in range(7):
        box(
            (0.92 + j * 0.113, -1.696, z + 0.045),
            (0.055, 0.023, 0.11),
            gold if j == 0 else (ice if i == 2 else blue),
            0.01,
        )
    for j in range(13):
        box((2.025, -0.8 + j * 0.13, z + 0.04), (0.017, 0.052, 0.12), ink, 0.008)
    for x in [-1.77, 1.77]:
        for y in [-1.43, 1.43]:
            disc((x, y, z + 0.201), 0.07, 0.011, silver)
            box((x, y, z + 0.21), (0.079, 0.013, 0.006), ink).rotation_euler.z = 0.74
    for x in [-1.57, 1.57]:
        for y in [-1.17, 1.17]:
            if i < 3:
                disc((x, y, z + 0.28), 0.145, 0.16, blue if i == 1 else white)
                disc((x, y, z + 0.76), 0.064, 0.98, silver)
                disc((x, y, z + 0.39), 0.087, 0.07, brass)
                disc((x, y, z + 1.14), 0.124, 0.16, ink)
            else:
                disc((x, y, z + 0.209), 0.083, 0.018, blue)


stage = 1
layer(0, 1, "SOURCE DATA")
stage = 2
layer(1.48, 2, "IDENTITY")
stage = 3
layer(2.96, 3, "AI AGENTS")
stage = 1
# Three independent ordered input queues
for i, x in enumerate((-1, 0, 1)):
    color = [blue, teal, gold][i]
    box((x, -0.30, 0.25), (0.88, 1.94, 0.11), ink, 0.05)
    for j in range(6):
        y = -0.92 + j * 0.269
        h = 0.35 + j * 0.046
        box((x, y, h), (0.748, 0.58, 0.067), paper, 0.03, "Record")
        box((x - 0.28, y - 0.164, h + 0.036), (0.083, 0.076, 0.012), color, 0.005)
        for k in range(2):
            box(
                (x - 0.175, y - 0.195 + k * 0.064, h + 0.036),
                (0.39 if k == 0 else 0.28, 0.02, 0.009),
                ink,
                0.003,
            ).location.x += 0.19
    for a in [-1, 1]:
        box((x + a * 0.404, -0.32, 0.35), (0.045, 1.83, 0.16), silver, 0.018)
    tube([(x, 0.68, 0.23), (x, 1, 0.23), (x, 1, 1.26)], color, 0.053)
stage = 2
# A convergence manifold with individual channels
for i, x in enumerate((-1.19, 0, 1.19)):
    color = [ice, white, gold][i]
    for n in (-1, 0, 1):
        coords = []
        for k in range(41):
            t = k / 40
            u = t * t * (3 - 2 * t)
            coords.append((x * (1 - u) + n * 0.077, -1.04 + t * 1.43, 1.713))
        tube(coords, color, 0.021)
    disc((x, -1.047, 1.74), 0.20, 0.115, ink)
    disc((x, -1.047, 1.812), 0.155, 0.044, silver)
    disc((x, -1.047, 1.866), 0.109, 0.077, color)
for z, r, h, ma in [
    (1.78, 0.62, 0.14, ink),
    (1.86, 0.54, 0.06, silver),
    (1.95, 0.47, 0.13, white),
    (2.07, 0.35, 0.13, brass),
    (2.36, 0.18, 0.55, silver),
]:
    disc((0, 0.36, z), r, h, ma)
for a in range(12):
    t = a * pi / 6
    tube(
        [
            (0.66 * cos(t), 0.36 + 0.66 * sin(t), 1.703),
            (0.78 * cos(t), 0.36 + 0.78 * sin(t), 1.703),
        ],
        ice,
        0.014,
    )
stage = 3
# Calibrated gimbal, with three independently tilted frames
for r, w, c in [
    (1.15, 0.011, silver),
    (0.91, 0.025, blue),
    (0.69, 0.024, ink),
    (0.51, 0.055, blue),
]:
    circle((0, 0, 3.18), r, c, w)
for i in range(60):
    a = i * pi / 30
    r = 1.06 if i % 5 else 0.97
    tube(
        [(r * cos(a), r * sin(a), 3.172), (1.11 * cos(a), 1.11 * sin(a), 3.172)],
        ink,
        0.009,
    )
disc((0, 0, 3.23), 0.43, 0.14, ink)
disc((0, 0, 3.34), 0.285, 0.115, brass)

center = Vector((0, 0, 4.365))
for i, (r, rotation, ma) in enumerate(
    [
        (1.05, (1.21, 0, 0.48), blue),
        (0.86, (-0.52, 0.96, 0.7), silver),
        (0.65, (0.18, 0.45, -0.6), blue),
    ]
):
    rot = Euler(rotation).to_matrix()

    def pt(a):
        return center + rot @ Vector((r * cos(a), r * sin(a), 0))

    tube([pt(t * pi / 96) for t in range(192)], ma, 0.056 if i != 1 else 0.043, True)
    for t in [i * 1.45 + 0.3, i * 1.45 + pi + 0.3]:
        ball(pt(t), 0.098, brass if i != 1 else blue)
ball(center, 0.365, gold)
for x in [-1, 1]:
    box((x * 1.37, 0, 3.2), (0.4, 0.76, 0.09), silver, 0.04)
    for j in range(4):
        box((x * 1.37, -0.22 + j * 0.143, 3.26), (0.26, 0.053, 0.053), blue, 0.02)


def aim(o, target):
    o.rotation_euler = (Vector(target) - o.location).to_track_quat("-Z", "Y").to_euler()


def light(loc, power, size, color):
    b.ops.object.light_add(type="AREA", location=loc)
    o = b.context.object
    o.data.energy = power
    o.data.shape = "DISK"
    o.data.size = size
    o.data.color = color
    aim(o, (0, 0, 2))


light((-4, -5, 8), 850, 5, (1, 0.94, 0.86))
light((3.5, 4, 8), 1100, 4, (0.81, 0.91, 1))
light((4, -3, 3), 260, 4, (0.80, 0.90, 1))
b.ops.object.camera_add()
cam = b.context.object
scene.camera = cam
cam.data.type = "ORTHO"


def view(loc, target, scale):
    cam.location = loc
    aim(cam, target)
    cam.data.ortho_scale = scale


view((7, -12, 8.6), (0, 0, 2.41), 7.42)
scene.render.filepath = "//hero.png"
b.ops.file.pack_all()
b.ops.wm.save_as_mainfile(filepath=os.path.abspath("Source-to-Agent.blend"))
for name in filter(None, os.getenv("SHOTS", "hero,records,detail,gimbal").split(",")):
    if name == "hero":
        view((7, -12, 8.6), (0, 0, 2.41), 7.42)
    part = {"records": 1, "detail": 2, "gimbal": 3}.get(name)
    for ob in scene.objects:
        if "stage" in ob:
            ob.hide_render = bool(part and ob["stage"] != part)
    if name == "records":
        view((-4, -10, 7.5), (0, 0, 0.40), 5.76)
    if name == "detail":
        view((5, -11, 10), (0, 0, 1.96), 5.84)
    if name == "gimbal":
        view((-4, -10, 9), (0, 0, 3.75), 5.70)
    scene.render.filepath = os.path.abspath(name + ".png")
    b.ops.render.render(write_still=True)
