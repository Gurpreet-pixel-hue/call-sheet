"""Original hero props for Call Sheet: a record, a film reel and a cassette.

Built in Blender one step at a time. Each prop gets its own CS_ scene;
existing scenes are never touched.
"""
import math
import os
import random

import bmesh
import bpy
from mathutils import Vector

random.seed(7)
PREFIX = "CS_"
DIDOT = "/System/Library/Fonts/Supplemental/Didot.ttc"
FUTURA = "/System/Library/Fonts/Supplemental/Futura.ttc"


# ---------------------------------------------------------------- helpers
def lin(hexcode):
    """sRGB hex to linear RGBA."""
    h = hexcode.lstrip("#")
    out = []
    for i in (0, 2, 4):
        c = int(h[i:i + 2], 16) / 255
        out.append(c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4)
    return (*out, 1.0)


def bsdf_of(mat):
    return next(n for n in mat.node_tree.nodes if n.type == "BSDF_PRINCIPLED")


def material(name, color, rough=0.4, metal=0.0, **inputs):
    mat = bpy.data.materials.get(PREFIX + name)
    if mat:
        return mat
    mat = bpy.data.materials.new(PREFIX + name)
    mat.use_nodes = True
    b = bsdf_of(mat)
    b.inputs["Base Color"].default_value = lin(color)
    b.inputs["Roughness"].default_value = rough
    b.inputs["Metallic"].default_value = metal
    for key, val in inputs.items():
        sock = b.inputs.get(key.replace("_", " "))
        if sock is not None:
            sock.default_value = val
    return mat


def wear(mat, lo, hi, scale=3.0, grain=0.0, grain_scale=60.0):
    """Uneven roughness (handling marks) plus an optional fine surface grain."""
    nt = mat.node_tree
    b = bsdf_of(mat)
    if b.inputs["Roughness"].is_linked:
        return mat
    coord = nt.nodes.new("ShaderNodeTexCoord")
    noise = nt.nodes.new("ShaderNodeTexNoise")
    noise.inputs["Scale"].default_value = scale
    noise.inputs["Detail"].default_value = 9.0
    noise.inputs["Roughness"].default_value = 0.68
    nt.links.new(coord.outputs["Object"], noise.inputs["Vector"])
    rng = nt.nodes.new("ShaderNodeMapRange")
    rng.inputs["From Min"].default_value = 0.35
    rng.inputs["From Max"].default_value = 0.7
    rng.inputs["To Min"].default_value = lo
    rng.inputs["To Max"].default_value = hi
    nt.links.new(noise.outputs["Fac"], rng.inputs["Value"])
    nt.links.new(rng.outputs["Result"], b.inputs["Roughness"])
    if grain and not b.inputs["Normal"].is_linked:
        fine = nt.nodes.new("ShaderNodeTexNoise")
        fine.inputs["Scale"].default_value = grain_scale
        fine.inputs["Detail"].default_value = 4.0
        nt.links.new(coord.outputs["Object"], fine.inputs["Vector"])
        bump = nt.nodes.new("ShaderNodeBump")
        bump.inputs["Strength"].default_value = grain
        bump.inputs["Distance"].default_value = 0.012
        nt.links.new(fine.outputs["Fac"], bump.inputs["Height"])
        nt.links.new(bump.outputs["Normal"], b.inputs["Normal"])
    return mat


def show(sc):
    for wm in bpy.data.window_managers:
        for win in wm.windows:
            win.scene = sc


def new_scene(name):
    old = bpy.data.scenes.get(PREFIX + name)
    if old:
        for ob in list(old.collection.all_objects):
            bpy.data.objects.remove(ob, do_unlink=True)
        bpy.data.scenes.remove(old)
    for coll in (bpy.data.meshes, bpy.data.curves, bpy.data.materials):
        for block in list(coll):
            if block.name.startswith(PREFIX) and not block.users:
                coll.remove(block)
    sc = bpy.data.scenes.new(PREFIX + name)
    show(sc)
    return sc


def scene(name):
    sc = bpy.data.scenes[PREFIX + name]
    show(sc)
    return sc


def get(name):
    return bpy.data.objects[PREFIX + name]


def link(sc, ob, parent=None):
    sc.collection.objects.link(ob)
    if parent:
        ob.parent = parent
    return ob


def empty(sc, name, parent=None, loc=(0, 0, 0), rot=(0, 0, 0)):
    ob = bpy.data.objects.new(PREFIX + name, None)
    ob.location = loc
    ob.rotation_euler = [math.radians(a) for a in rot]
    ob.empty_display_size = 0.2
    return link(sc, ob, parent)


def mesh_obj(sc, name, bm, mat=None, parent=None, loc=(0, 0, 0), smooth=True):
    me = bpy.data.meshes.new(PREFIX + name)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(me)
    bm.free()
    if smooth:
        for p in me.polygons:
            p.use_smooth = True
        me.set_sharp_from_angle(angle=math.radians(35))
    ob = bpy.data.objects.new(PREFIX + name, me)
    ob.location = loc
    if mat:
        me.materials.append(mat)
    return link(sc, ob, parent)


def add_bevel(ob, width, segments=3):
    mod = ob.modifiers.new("bevel", "BEVEL")
    mod.width = width
    mod.segments = segments
    mod.limit_method = "ANGLE"
    return mod


def cylinder(sc, name, r, depth, mat, parent=None, loc=(0, 0, 0), seg=160, bevel=0.0):
    bm = bmesh.new()
    bmesh.ops.create_cone(bm, cap_ends=True, segments=seg, radius1=r,
                          radius2=r, depth=depth)
    ob = mesh_obj(sc, name, bm, mat, parent, loc)
    if bevel:
        add_bevel(ob, bevel)
    return ob


def box(sc, name, sx, sy, sz, mat, parent=None, loc=(0, 0, 0), bevel=0.0, rot=0.0):
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1)
    bmesh.ops.scale(bm, vec=(sx, sy, sz), verts=bm.verts)
    ob = mesh_obj(sc, name, bm, mat, parent, loc, smooth=False)
    ob.rotation_euler.z = rot
    if bevel:
        add_bevel(ob, bevel, 4)
        for p in ob.data.polygons:
            p.use_smooth = True
    return ob


def annulus(sc, name, r_out, r_in, depth, mat, parent=None, loc=(0, 0, 0),
            teeth=0, seg=180, bevel=0.0):
    bm = bmesh.new()
    rings = []
    for z in (-depth / 2, depth / 2):
        outer, inner = [], []
        for i in range(seg):
            a = 2 * math.pi * i / seg
            ri = r_in
            if teeth and (i / seg * teeth) % 1 < 0.3:
                ri = r_in * 0.68
            outer.append(bm.verts.new((r_out * math.cos(a), r_out * math.sin(a), z)))
            inner.append(bm.verts.new((ri * math.cos(a), ri * math.sin(a), z)))
        rings.append((outer, inner))
    (o0, i0), (o1, i1) = rings
    for i in range(seg):
        j = (i + 1) % seg
        bm.faces.new((o1[i], o1[j], i1[j], i1[i]))
        bm.faces.new((o0[j], o0[i], i0[i], i0[j]))
        bm.faces.new((o0[i], o0[j], o1[j], o1[i]))
        bm.faces.new((i0[j], i0[i], i1[i], i1[j]))
    ob = mesh_obj(sc, name, bm, mat, parent, loc)
    if bevel:
        add_bevel(ob, bevel)
    return ob


def text(sc, name, body, size, mat, parent=None, loc=(0, 0, 0), align="CENTER",
         font=None):
    cu = bpy.data.curves.new(PREFIX + name, "FONT")
    cu.body = body
    cu.size = size
    cu.align_x = align
    cu.align_y = "CENTER"
    if font and os.path.exists(font):
        cu.font = bpy.data.fonts.load(font, check_existing=True)
    cu.materials.append(mat)
    ob = bpy.data.objects.new(PREFIX + name, cu)
    ob.location = loc
    return link(sc, ob, parent)


def look_at(ob, target=(0, 0, 0)):
    d = Vector(target) - ob.location
    ob.rotation_euler = d.to_track_quat("-Z", "Y").to_euler()


def studio(sc, cam_loc=(0, -1.1, 8.0), lens=85, res=(1800, 1800), rim="#ffb98a",
           aim=(0, 0, 0)):
    cam_data = bpy.data.cameras.new(PREFIX + "cam")
    cam_data.lens = lens
    cam = bpy.data.objects.new(PREFIX + "cam", cam_data)
    cam.location = cam_loc
    look_at(cam, aim)
    link(sc, cam)
    sc.camera = cam

    lights = [
        ("key", (-3.2, 2.0, 4.2), 170, 3.0, "#fff1e2"),
        ("rim", (3.6, 2.0, 1.0), 170, 1.2, rim),
        ("fill", (2.4, -3.0, 3.2), 30, 4.0, "#dfe8ff"),
        ("strip", (-0.6, 3.6, 2.2), 70, 0.6, "#ffffff"),
    ]
    for name, loc, power, size, color in lights:
        ld = bpy.data.lights.new(PREFIX + name, "AREA")
        ld.energy = power
        ld.size = size
        ld.color = lin(color)[:3]
        lo = bpy.data.objects.new(PREFIX + name, ld)
        lo.location = loc
        look_at(lo)
        link(sc, lo)

    # Blender's own bundled studio HDRI, for believable reflections
    world = bpy.data.worlds.new(PREFIX + "world")
    world.use_nodes = True
    nt = world.node_tree
    bg = next(n for n in nt.nodes if n.type == "BACKGROUND")
    hdri = os.path.join(bpy.utils.resource_path("LOCAL"),
                        "datafiles", "studiolights", "world", "studio.exr")
    if os.path.exists(hdri):
        env = nt.nodes.new("ShaderNodeTexEnvironment")
        env.image = bpy.data.images.load(hdri, check_existing=True)
        nt.links.new(env.outputs["Color"], bg.inputs["Color"])
        bg.inputs["Strength"].default_value = 0.55
    else:
        bg.inputs["Color"].default_value = (0.3, 0.29, 0.28, 1)
    sc.world = world

    try:
        sc.render.engine = "CYCLES"
    except TypeError:
        pass
    sc.cycles.samples = 160
    sc.cycles.use_denoising = True
    sc.render.film_transparent = True
    sc.render.resolution_x, sc.render.resolution_y = res
    sc.render.image_settings.file_format = "PNG"
    sc.render.image_settings.color_mode = "RGBA"
    print("lit", sc.name, "hdri" if os.path.exists(hdri) else "no hdri")


# ================================================================ RECORD
# Real 12" proportions, radius 1.0 = 150.8 mm: label 0.33, spindle hole 0.024.
def vinyl_1_disc():
    sc = new_scene("Vinyl")
    root = empty(sc, "vinyl_root", rot=(-7, 10, -6))
    disc = empty(sc, "disc", root, (0.56, 0.0, 0.035))
    black = material("vinyl_black", "#0a090b", rough=0.26)
    wear(black, 0.2, 0.34, scale=2.4)
    annulus(sc, "disc_body", 0.99, 0.024, 0.014, black, disc, seg=300)
    annulus(sc, "edge_bead", 1.0, 0.972, 0.022, black, disc, seg=300, bevel=0.008)
    print("disc and edge bead")


def vinyl_2_grooves():
    sc = scene("Vinyl")
    disc = get("disc")
    mat = material("groove", "#0b0a0c", rough=0.3, Anisotropic=0.88)
    nt = mat.node_tree
    b = bsdf_of(mat)
    wear(mat, 0.24, 0.36, scale=2.2)
    tan = nt.nodes.new("ShaderNodeTangent")
    tan.direction_type = "RADIAL"
    tan.axis = "Z"
    nt.links.new(tan.outputs["Tangent"], b.inputs["Tangent"])
    coord = nt.nodes.new("ShaderNodeTexCoord")
    length = nt.nodes.new("ShaderNodeVectorMath")
    length.operation = "LENGTH"
    nt.links.new(coord.outputs["Object"], length.inputs[0])
    mul = nt.nodes.new("ShaderNodeMath")
    mul.operation = "MULTIPLY"
    mul.inputs[1].default_value = 520.0
    nt.links.new(length.outputs["Value"], mul.inputs[0])
    sine = nt.nodes.new("ShaderNodeMath")
    sine.operation = "SINE"
    nt.links.new(mul.outputs[0], sine.inputs[0])
    bump = nt.nodes.new("ShaderNodeBump")
    bump.inputs["Strength"].default_value = 0.2
    bump.inputs["Distance"].default_value = 0.01
    nt.links.new(sine.outputs[0], bump.inputs["Height"])
    nt.links.new(bump.outputs["Normal"], b.inputs["Normal"])
    # five tracks of different lengths, separated by smooth glossy gaps
    bands = [(0.955, 0.838), (0.828, 0.712), (0.702, 0.63), (0.62, 0.516),
             (0.506, 0.428)]
    for i, (outer, inner) in enumerate(bands):
        annulus(sc, f"track{i}", outer, inner, 0.002, mat, disc, (0, 0, 0.0078),
                seg=300)
    print("five grooved tracks")


def vinyl_3_label():
    sc = scene("Vinyl")
    disc = get("disc")
    gloss = material("dead_wax", "#0d0b0e", rough=0.13)
    annulus(sc, "dead_wax", 0.424, 0.335, 0.002, gloss, disc, (0, 0, 0.0079))
    label = material("label", "#ff5a36", rough=0.58)
    wear(label, 0.5, 0.68, scale=5, grain=0.25, grain_scale=90)
    ink = material("sleeve_ink", "#140f1a", rough=0.55)
    annulus(sc, "label", 0.33, 0.024, 0.005, label, disc, (0, 0, 0.0098), bevel=0.001)
    annulus(sc, "press_ring", 0.262, 0.254, 0.001, ink, disc, (0, 0, 0.0124))
    text(sc, "label_a", "Slow Static", 0.078, ink, disc, (0, 0.128, 0.0128), font=DIDOT)
    text(sc, "label_b", "sample single", 0.038, ink, disc, (0, -0.11, 0.0128),
         font=FUTURA)
    text(sc, "label_c", "33 rpm    side A", 0.032, ink, disc, (0, -0.17, 0.0128),
         font=FUTURA)
    print("dead wax and printed label")


def vinyl_4_sleeve():
    sc = scene("Vinyl")
    root = get("vinyl_root")
    board = material("sleeve", "#1f3fbf", rough=0.55)
    wear(board, 0.45, 0.72, scale=2.6, grain=0.35, grain_scale=75)
    sun = material("sleeve_sun", "#ff5a36", rough=0.5)
    wear(sun, 0.42, 0.66, scale=2.6, grain=0.3, grain_scale=75)
    cream = material("sleeve_cream", "#f4e7d3", rough=0.62)
    wear(cream, 0.5, 0.75, scale=3, grain=0.3, grain_scale=75)
    inner = material("inner_sleeve", "#e9e3d6", rough=0.8)
    wear(inner, 0.7, 0.9, grain=0.25, grain_scale=80)

    sx = -0.44
    # two boards with a slot between them, joined by a spine on the left
    box(sc, "sleeve_back", 2.07, 2.07, 0.012, board, root, (sx, 0, -0.052), bevel=0.004)
    box(sc, "sleeve_front", 2.07, 2.07, 0.012, board, root, (sx, 0, -0.008), bevel=0.004)
    box(sc, "sleeve_spine", 0.016, 2.07, 0.056, board, root,
        (sx - 1.027, 0, -0.03), bevel=0.006)
    box(sc, "inner", 2.0, 2.0, 0.004, inner, root, (sx + 0.1, 0, -0.03))

    front = -0.008 + 0.006
    cylinder(sc, "sun", 0.62, 0.0016, sun, root, (sx - 0.12, -0.1, front + 0.0008))
    for i in range(5):
        box(sc, f"stripe{i}", 2.05, 0.018 + i * 0.01, 0.0016, cream, root,
            (sx, -0.33 - i * 0.125, front + 0.0022))
    text(sc, "sleeve_title", "Slow Static", 0.25, cream, root,
         (sx - 0.9, 0.77, front + 0.001), "LEFT", DIDOT)
    print("card sleeve with inner sleeve and artwork")


def vinyl_5_light():
    studio(scene("Vinyl"), cam_loc=(0, -1.1, 8.2), rim="#ff9a7a")


# ================================================================ FILM REEL
# 35 mm-style reel, flange radius 1.0.
def reel_1_flanges():
    sc = new_scene("Reel")
    root = empty(sc, "reel_root", loc=(-0.14, 0.27, 0), rot=(-24, -26, 6))
    alu = material("aluminium", "#c7c2ba", rough=0.3, metal=1.0, Anisotropic=0.55)
    wear(alu, 0.285, 0.315, scale=7.0, grain=0.05, grain_scale=160)

    for side, z in (("back", -0.14), ("front", 0.14)):
        bm = bmesh.new()
        bmesh.ops.create_cone(bm, cap_ends=True, segments=200, radius1=1.0,
                              radius2=1.0, depth=0.03)
        flange = mesh_obj(sc, side, bm, alu, root, (0, 0, z))
        holes = [(0.6 * math.cos(2 * math.pi * i / 5 + 0.3),
                  0.6 * math.sin(2 * math.pi * i / 5 + 0.3), 0.262) for i in range(5)]
        holes.append((0, 0, 0.075))
        for i, (x, y, r) in enumerate(holes):
            cut = cylinder(sc, f"{side}_cut{i}", r, 0.3, None, root, (x, y, z), seg=96)
            mod = flange.modifiers.new(f"cut{i}", "BOOLEAN")
            mod.operation = "DIFFERENCE"
            mod.object = cut
            cut.hide_render = True
            cut.hide_viewport = True
        add_bevel(flange, 0.007)
        # pressed stiffening lips: outer edge and around each opening
        lip_z = z + (0.02 if side == "front" else -0.02)
        annulus(sc, f"{side}_rim", 1.0, 0.95, 0.02, alu, root, (0, 0, lip_z),
                bevel=0.008)
        for i, (x, y, r) in enumerate(holes[:5]):
            annulus(sc, f"{side}_lip{i}", r + 0.028, r, 0.014, alu, root,
                    (x, y, lip_z - (0.003 if side == "front" else -0.003)),
                    seg=96, bevel=0.005)
    print("two pressed flanges with five openings")


def reel_2_film_pack():
    sc = scene("Reel")
    root = get("reel_root")
    wound = material("wound", "#2a130b", rough=0.2)
    wear(wound, 0.14, 0.3, scale=6)
    annulus(sc, "wound", 0.655, 0.25, 0.19, wound, root, seg=200)
    r = 0.255
    i = 0
    while r < 0.655:  # individual turns of film, each slightly proud or shy
        h = 0.19 + random.uniform(0.002, 0.014)
        annulus(sc, f"turn{i}", r + 0.0075, r, h, wound, root)
        r += 0.0105
        i += 1
    print("wound film,", i, "turns")


def reel_3_hub():
    sc = scene("Reel")
    root = get("reel_root")
    alu = bpy.data.materials[PREFIX + "aluminium"]
    dark = material("hub", "#2a2627", rough=0.36, metal=0.85)
    wear(dark, 0.25, 0.5, scale=5)
    annulus(sc, "core", 0.25, 0.075, 0.25, dark, root, bevel=0.006)
    annulus(sc, "cap", 0.205, 0.078, 0.028, alu, root, (0, 0, 0.17), bevel=0.008)
    box(sc, "keyway", 0.035, 0.05, 0.03, dark, root, (0, 0.09, 0.172))
    for i in range(3):
        a = 2 * math.pi * i / 3 + 0.9
        x, y = 0.145 * math.cos(a), 0.145 * math.sin(a)
        cylinder(sc, f"reel_screw{i}", 0.027, 0.012, alu, root, (x, y, 0.188),
                 seg=32, bevel=0.004)
        box(sc, f"reel_slot{i}", 0.036, 0.007, 0.004, dark, root, (x, y, 0.1945),
            rot=a * 1.7)
    print("hub, keyway and slotted screws")


def _bezier(p0, p1, p2, p3, t):
    u = 1 - t
    return p0 * u ** 3 + p1 * 3 * u * u * t + p2 * 3 * u * t * t + p3 * t ** 3


TILES = 8


def _frame_material():
    """Eight consecutive frames of an original sunset shot, painted into one image."""
    w, h = 200, 128
    img = bpy.data.images.get(PREFIX + "frames")
    if img is None:
        img = bpy.data.images.new(PREFIX + "frames", w * TILES, h)
        sky_low, sky_high = (0.93, 0.52, 0.2), (0.11, 0.24, 0.32)
        px = []
        for y in range(h):
            fy = y / h
            for x in range(w * TILES):
                tile, fx = x // w, (x % w) / w
                k = min(1.0, max(0.0, (fy - 0.28) / 0.6))
                col = [a + (b - a) * k for a, b in zip(sky_low, sky_high)]
                sun_y = 0.6 - tile * 0.028
                if math.hypot(fx - 0.62, (fy - sun_y) * h / w) < 0.085:
                    col = [1.0, 0.86, 0.55]
                far = 0.36 + 0.07 * math.sin(fx * 5.2 + 1.0) + 0.03 * math.sin(fx * 13)
                near = 0.21 + 0.09 * math.sin(fx * 3.3 + 3.6)
                if fy < far:
                    col = [0.34, 0.12, 0.16]
                if fy < near:
                    col = [0.09, 0.05, 0.07]
                px.extend((*col, 1.0))
        img.pixels.foreach_set(px)
        img.pack()
    mat = material("picture", "#000000", rough=0.14)
    nt = mat.node_tree
    b = bsdf_of(mat)
    if not b.inputs["Base Color"].is_linked:
        tex = nt.nodes.new("ShaderNodeTexImage")
        tex.image = img
        nt.links.new(tex.outputs["Color"], b.inputs["Base Color"])
        nt.links.new(tex.outputs["Color"], b.inputs["Emission Color"])
        b.inputs["Emission Strength"].default_value = 0.22
    return mat


def reel_4_film_strip():
    sc = scene("Reel")
    root = get("reel_root")
    base = material("film", "#3b1807", rough=0.17, Transmission_Weight=0.3, IOR=1.3)
    wear(base, 0.1, 0.26, scale=7)
    picture = _frame_material()
    segs = [  # leaves the pack on a tangent, swings out, then curls back
        (Vector((0.0, -0.664, 0.0)), Vector((0.75, -0.664, 0.0)),
         Vector((1.36, -0.96, 0.15)), Vector((1.12, -1.34, 0.42))),
        (Vector((1.12, -1.34, 0.42)), Vector((0.9, -1.68, 0.68)),
         Vector((0.2, -1.52, 0.86)), Vector((-0.56, -1.38, 0.55))),
    ]
    pts = []
    for n, s in enumerate(segs):
        for i in range(0 if n == 0 else 1, 321):
            pts.append(_bezier(*s, i / 320))
    across = [-0.094, -0.082, -0.066, -0.055, 0.055, 0.066, 0.082, 0.094]
    bm = bmesh.new()
    uv = bm.loops.layers.uv.new("UVMap")
    rows, total = [], len(pts) - 1
    for i, p in enumerate(pts):
        tan = (pts[min(i + 1, total)] - pts[max(i - 1, 0)]).normalized()
        side = Vector((0, 0, 1))
        side = (side - tan * side.dot(tan)).normalized()
        nrm = tan.cross(side)
        tw = math.radians(108) * max(0, (i / total - 0.24) / 0.76) ** 1.6
        side = side * math.cos(tw) + nrm * math.sin(tw)
        rows.append([bm.verts.new(p + side * w) for w in across])
    for i in range(total):
        for j in range(len(across) - 1):
            if j in (1, 5) and i % 8 < 4:  # perforations
                continue
            f = bm.faces.new((rows[i][j], rows[i + 1][j],
                              rows[i + 1][j + 1], rows[i][j + 1]))
            if j == 3 and i % 34 < 29:
                f.material_index = 1
                tile = (i // 34) % TILES
                a, b = 1 - (i % 34) / 29, 1 - (i % 34 + 1) / 29
                corners = ((a, 0), (b, 0), (b, 1), (a, 1))
                for loop, (u, v) in zip(f.loops, corners):
                    loop[uv].uv = ((tile + 0.02 + 0.96 * u) / TILES, v)
    ob = mesh_obj(sc, "strip", bm, None, root)
    for m in (base, picture):
        ob.data.materials.append(m)
    sol = ob.modifiers.new("thick", "SOLIDIFY")
    sol.thickness = 0.004
    print("perforated film strip with picture frames")


def reel_5_light():
    studio(scene("Reel"), cam_loc=(0, -1.0, 8.4), rim="#8fd0ff")


# ================================================================ CASSETTE
# Compact cassette, 100.4 x 63.8 x 12 mm at 1 unit = 45.6 mm.
CW, CH, CD = 2.2, 1.4, 0.263


def _let_light_in(mat, tint):
    """Tinted plastic should not black out what sits inside it: pass shadow rays."""
    nt = mat.node_tree
    out = next(n for n in nt.nodes if n.type == "OUTPUT_MATERIAL")
    if out.inputs["Surface"].links[0].from_node.type == "MIX_SHADER":
        return
    path = nt.nodes.new("ShaderNodeLightPath")
    clear = nt.nodes.new("ShaderNodeBsdfTransparent")
    clear.inputs["Color"].default_value = lin(tint)
    mix = nt.nodes.new("ShaderNodeMixShader")
    nt.links.new(path.outputs["Is Shadow Ray"], mix.inputs["Fac"])
    nt.links.new(bsdf_of(mat).outputs["BSDF"], mix.inputs[1])
    nt.links.new(clear.outputs["BSDF"], mix.inputs[2])
    nt.links.new(mix.outputs["Shader"], out.inputs["Surface"])


def cass_1_shell():
    sc = new_scene("Cassette")
    root = empty(sc, "tape_root", rot=(-15, -21, -9))
    amber = material("amber", "#f8bf4a", rough=0.07, Transmission_Weight=1.0, IOR=1.46)
    wear(amber, 0.04, 0.16, scale=3.4)
    _let_light_in(amber, "#ffdc8c")
    for side, z in (("rear", -CD / 4 - 0.002), ("face", CD / 4 + 0.002)):
        half = box(sc, f"shell_{side}", CW, CH, CD / 2, amber, root, (0, 0, z),
                   bevel=0.042)
        sol = half.modifiers.new("hollow", "SOLIDIFY")
        sol.thickness = 0.018
    box(sc, "bridge", 1.38, 0.27, 0.05, amber, root, (0, -0.555, CD / 2 + 0.02),
        bevel=0.022)
    print("two-part amber shell")


def cass_2_mechanism():
    sc = scene("Cassette")
    root = get("tape_root")
    white = material("spool", "#eee7d9", rough=0.34)
    wear(white, 0.26, 0.45, scale=6)
    pack = material("pack", "#2b150d", rough=0.28)
    wear(pack, 0.18, 0.36, scale=8)
    steel = material("steel", "#b9b4ab", rough=0.32, metal=1.0)
    felt = material("felt", "#8d6a3f", rough=0.95)

    for x, r, tag in ((-0.47, 0.41, "l"), (0.47, 0.27, "r")):
        annulus(sc, f"pack_{tag}", r, 0.17, 0.12, pack, root, (x, -0.02, 0))
        rr = 0.19
        while rr < r:
            annulus(sc, f"wrap_{tag}{int(rr * 1000)}", rr + 0.006, rr, 0.126, pack,
                    root, (x, -0.02, 0), seg=96)
            rr += 0.022
        annulus(sc, f"gear_{tag}", 0.175, 0.108, 0.16, white, root, (x, -0.02, 0),
                teeth=6, seg=180, bevel=0.005)
    for x in (-0.86, 0.86):
        cylinder(sc, f"roller{x}", 0.072, 0.15, white, root, (x, -0.52, 0), seg=48,
                 bevel=0.01)
        cylinder(sc, f"pin{x}", 0.02, 0.19, steel, root, (x, -0.52, 0), seg=24)
    box(sc, "tape_low", 1.72, 0.012, 0.116, pack, root, (0, -0.592, 0))
    for side in (-1, 1):
        box(sc, f"tape_side{side}", 0.012, 0.56, 0.116, pack, root,
            (side * 0.885, -0.26, 0), rot=side * math.radians(3))
    box(sc, "pad_spring", 0.3, 0.014, 0.1, steel, root, (0, -0.53, 0))
    box(sc, "pad", 0.13, 0.038, 0.1, felt, root, (0, -0.56, 0), bevel=0.008)
    print("hubs, wound tape, rollers and pressure pad")


def cass_3_label():
    sc = scene("Cassette")
    root = get("tape_root")
    paper = material("paper", "#f3e9d6", rough=0.76)
    wear(paper, 0.66, 0.86, scale=4, grain=0.35, grain_scale=95)
    red = material("stripe_red", "#d8402a", rough=0.62)
    wear(red, 0.52, 0.74, grain=0.3, grain_scale=95)
    blue = material("sleeve", "#1f3fbf", rough=0.55)
    ink = material("tape_ink", "#17121c", rough=0.6)
    z = CD / 2 + 0.006
    box(sc, "label_top", 1.96, 0.34, 0.006, paper, root, (0, 0.45, z), bevel=0.012)
    box(sc, "label_red", 1.96, 0.072, 0.007, red, root, (0, 0.243, z))
    box(sc, "label_blue", 1.96, 0.038, 0.007, blue, root, (0, 0.175, z))
    for i in range(2):  # printed writing lines
        box(sc, f"rule{i}", 1.74, 0.004, 0.001, ink, root,
            (0, 0.515 - i * 0.14, z + 0.0035))
    text(sc, "tape_title", "Night Bus", 0.17, ink, root, (-0.86, 0.457, z + 0.0055),
         "LEFT", DIDOT)
    text(sc, "tape_side", "side A", 0.082, ink, root, (0.66, 0.457, z + 0.0055),
         font=FUTURA)
    print("paper label")


def cass_4_hardware():
    sc = scene("Cassette")
    root = get("tape_root")
    steel = material("steel", "#b9b4ab", rough=0.32, metal=1.0)
    ink = material("tape_ink", "#17121c", rough=0.6)
    z = CD / 2
    for i, (x, y) in enumerate(((-1.0, 0.61), (1.0, 0.61), (-1.0, -0.61),
                                (1.0, -0.61), (0.0, -0.375))):
        cylinder(sc, f"screw{i}", 0.043, 0.016, steel, root, (x, y, z + 0.006),
                 seg=40, bevel=0.005)
        for k in (0, 1):  # cross head
            box(sc, f"cross{i}_{k}", 0.048, 0.009, 0.004, ink, root,
                (x, y, z + 0.0152), rot=0.6 * i + k * math.pi / 2)
    for i, (x, r) in enumerate(((-0.43, 0.036), (-0.21, 0.05), (0.21, 0.05),
                                (0.43, 0.036))):
        cylinder(sc, f"port{i}", r, 0.008, ink, root, (x, -0.575, z + 0.046), seg=40)
        annulus(sc, f"port_ring{i}", r + 0.014, r, 0.012, steel, root,
                (x, -0.575, z + 0.047), seg=40, bevel=0.003)
    print("five cross-head screws and capstan openings")


def cass_5_light():
    sc = scene("Cassette")
    studio(sc, cam_loc=(0, -1.0, 7.8), rim="#ffd27a")
    for name, loc, power, size in (("back", (0.3, 0.2, -2.4), 110, 2.6),
                                   ("front", (-0.8, -0.6, 4.5), 60, 2.2)):
        ld = bpy.data.lights.new(PREFIX + name, "AREA")
        ld.energy = power
        ld.size = size
        ld.color = lin("#ffe6c4")[:3]
        lo = bpy.data.objects.new(PREFIX + name, ld)
        lo.location = loc
        look_at(lo)
        link(sc, lo)
