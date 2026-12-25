"""Trim the transparent margins off the renders and save them for the web."""
from pathlib import Path

from PIL import Image

here = Path(__file__).resolve().parent
for name in ("slow-static", "vinyl", "reel", "night-bus", "cassette"):
    image = Image.open(here / "out" / f"{name}.png").convert("RGBA")
    box = image.getchannel("A").point(lambda a: 255 if a > 6 else 0).getbbox()
    target = here.parent / "public" / "art" / f"{name}.webp"
    image.crop(box).save(target, quality=90, method=6)
    print(target.name, image.crop(box).size)
