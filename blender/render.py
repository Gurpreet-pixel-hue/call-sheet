"""Model the three props step by step and render them.

    Blender --background --python blender/render.py
    python3 blender/crop.py      # needs Pillow; writes public/art/*.webp
"""
import os

import bpy

here = os.path.dirname(os.path.abspath(__file__))
out = os.path.join(here, "out")
props = {}
exec(open(os.path.join(here, "props.py")).read(), props)

for prop, steps in (
    ("vinyl", ("1_disc", "2_grooves", "3_label", "4_sleeve", "5_light")),
    ("reel", ("1_flanges", "2_film_pack", "3_hub", "4_film_strip", "5_light")),
    ("cass", ("1_shell", "2_mechanism", "3_label", "4_hardware", "5_light")),
):
    for step in steps:
        props[f"{prop}_{step}"]()

try:
    prefs = bpy.context.preferences.addons["cycles"].preferences
    prefs.compute_device_type = "METAL"
    prefs.get_devices()
    for device in prefs.devices:
        device.use = True
    on_gpu = True
except Exception as error:  # not a Mac, or no supported GPU
    print("Rendering on the CPU:", error)
    on_gpu = False


def render(scene, name):
    sc = bpy.data.scenes["CS_" + scene]
    sc.cycles.device = "GPU" if on_gpu else "CPU"
    sc.render.filepath = os.path.join(out, name + ".png")
    bpy.ops.render.render(write_still=True, scene=sc.name)
    print("rendered", name)


render("Vinyl", "slow-static")
render("Reel", "reel")
render("Cassette", "night-bus")
# the same record and cassette with no titles, for releases added in the app
for name in ("CS_sleeve_title", "CS_label_a", "CS_label_b", "CS_tape_title"):
    bpy.data.objects[name].hide_render = True
render("Vinyl", "vinyl")
render("Cassette", "cassette")
