"""
Demos the elephant (#527): every file the app draws him from, cut from
one set of renders.

The renders are assets/elephant/<pose>.webp, made on Higgsfield (Nano
Banana 2, 1024 square, plain white ground) from one master, master.webp,
with each pose prompted as "the same elephant mascot as in the reference
image ... <the pose> ... full body, feet near the bottom of the frame, on
a plain flat pure white background, no ground shadow". Timothy's brief:
soft tiger orange, no outline, no clothes, big ears, big dark eyes.

What this writes (the paths the app already loads, so no screen changes):

  public/demos-onboard-<pose>.webp   1024, the introduction's set and
  public/demos-768/, demos-512/      DemosArt's, on one baseline
  public/demos-<pose>.webp           512, the in-app stills
  public/demos-bust/<pose>.webp      256, the picture coins
  public/splash-demos.webp           384, the splash's head
  public/unit/<unit>.webp            256, the road's unit marks
  app/icon.png, app/favicon.ico,     the icon set, his head on sky
  public/icon-*.png, apple-touch-icon.png

The cut: the ground is flooded from the border (white pockets an arm
encloses go too; an eye's glint is far smaller), the anti-aliased edge
takes its alpha from how far it is from white against the art beside it,
and its colour is un-mixed from the white. Every pose is drawn at the
master's one scale, so a pose change between screens is never a jump in
size: the master's feet-to-ear height is 923 of 1024, feet at 993.

    pip install pillow numpy scipy
    python3 scripts/place-elephant.py

A changed file keeps its path, so CACHE in public/sw.js moves with it.
"""

import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage as nd

SRC = "assets/elephant/"
ONBOARD = ["hello", "wave", "speaking", "celebrate", "listening", "clock", "clipboard",
           "fingers", "telescope", "mic", "headphones"]
UNITS = {"filler": "scissors", "pace": "practice", "pause": "shush", "boss": "scroll",
         "structure": "blocks", "compression": "sack", "fire": "master"}
BUSTS = ["hello", "speaking", "clock", "celebrate"]
SKY = (168, 218, 245, 255)  # --pop-sky, light: the icon's tile
TALL, FEET = 923, 993


def cut(name):
    rgb = np.asarray(Image.open(f"{SRC}{name}.webp").convert("RGB")).astype(np.float32)
    d = 255 - rgb.min(axis=2)
    white = d <= 10
    lab, n = nd.label(white)
    border = set(np.unique(np.r_[lab[0], lab[-1], lab[:, 0], lab[:, -1]])) - {0}
    bg = np.isin(lab, list(border))
    sizes = nd.sum(white, lab, range(1, n + 1))
    for i, s in enumerate(sizes, start=1):
        if i not in border and s > 1500 and (d[lab == i] <= 4).mean() > 0.9:
            bg |= lab == i
    band = (nd.distance_transform_edt(~bg) <= 3) & ~bg
    near = nd.maximum_filter(np.where(bg, 0, d), size=9)
    a = np.ones_like(d)
    a[band] = np.clip(d[band] / np.maximum(near[band], 1), 0, 1)
    a[bg] = 0
    m = band & (a > 0.02)
    rgb[m] = np.clip((rgb[m] - (1 - a[m])[:, None] * 255) / a[m][:, None], 0, 255)
    im = Image.fromarray(np.dstack([rgb, a * 255]).astype(np.uint8), "RGBA")
    return im.crop(im.getchannel("A").point(lambda v: 255 if v > 8 else 0).getbbox())


MASTER_H = cut("master").height


def placed(name):
    """The pose on a 1024 square at the master's scale, feet at FEET."""
    im = cut(name)
    s = TALL / MASTER_H
    if im.height * s > FEET - 8 or im.width * s > 1016:
        s = min((FEET - 8) / im.height, 1016 / im.width)
    im = im.resize((round(im.width * s), round(im.height * s)), Image.LANCZOS)
    out = Image.new("RGBA", (1024, 1024))
    out.alpha_composite(im, (512 - im.width // 2, FEET - im.height))
    return out


def webp(im, path, size):
    im.resize((size, size), Image.LANCZOS).save(path, "WEBP", quality=84, alpha_quality=90, method=6)


def bust(full):
    """The face, square: the ears run off its sides, so a 44pt coin is
    eyes and a trunk, never a whole small elephant."""
    a = np.asarray(full.getchannel("A")) > 128
    ys = np.nonzero(a.any(axis=1))[0]
    top = ys[0]
    head = a[top: top + int((ys[-1] - top) * 0.42)]
    xs = np.nonzero(head.any(axis=0))[0]
    side = int((xs[-1] - xs[0]) * 0.6)
    cx = (xs[0] + xs[-1]) // 2
    y0 = top + int(side * 0.04)
    return full.crop((cx - side // 2, y0, cx - side // 2 + side, y0 + side))


def faded(im, start=0.72):
    """The bottom of a bust fades out, so a head stands on any ground."""
    w, h = im.size
    ramp = np.ones((h, w), np.float32)
    y0 = int(h * start)
    ramp[y0:] = np.linspace(1, 0, h - y0)[:, None]
    out = im.copy()
    out.putalpha(Image.fromarray((np.asarray(im.getchannel("A")) * ramp).astype(np.uint8)))
    return out


def tile(head, size, span, top, radius=0.23, opaque=False):
    t = Image.new("RGBA", (size, size), SKY)
    s = size * span / head.width
    h = head.resize((round(head.width * s), round(head.height * s)), Image.LANCZOS)
    t.alpha_composite(h, ((size - h.width) // 2, round(size * top)))
    if opaque or not radius:
        return t
    mask = Image.new("L", (size * 4, size * 4))
    ImageDraw.Draw(mask).rounded_rectangle((0, 0, size * 4 - 1, size * 4 - 1), radius=size * 4 * radius, fill=255)
    t.putalpha(mask.resize((size, size), Image.LANCZOS))
    return t


def main():
    full = {}
    for p in ONBOARD:
        full[p] = placed(p)
        webp(full[p], f"public/demos-onboard-{p}.webp", 1024)
        webp(full[p], f"public/demos-768/demos-onboard-{p}.webp", 768)
        webp(full[p], f"public/demos-512/demos-onboard-{p}.webp", 512)
    for p in ["asleep", "celebrate", "practice", "master"]:
        full.setdefault(p, placed(p))
    webp(full["asleep"], "public/demos-asleep.webp", 512)
    webp(full["celebrate"], "public/demos-celebrate.webp", 512)
    webp(full["practice"], "public/demos-practice.webp", 512)
    webp(full["master"], "public/demos.webp", 512)
    # The speaking and listening stills stand cut at the knee, as they did.
    for p in ["speaking", "listening"]:
        webp(full[p].crop((102, 50, 922, 870)), f"public/demos-{p}.webp", 512)
    for p in BUSTS:
        webp(bust(full[p]), f"public/demos-bust/{p}.webp", 256)
    head = bust(full["hello"])
    webp(faded(head), "public/splash-demos.webp", 384)
    for unit, p in UNITS.items():
        webp(full.get(p) or placed(p), f"public/unit/{unit}.webp", 256)
    face = faded(head, 0.8)
    # The face runs off the tile's sides, so no crop edge shows on the sky;
    # the maskable one sits lower and smaller, inside the central circle.
    tile(face, 256, 1.0, 0.06).save("app/icon.png")
    tile(face, 192, 1.0, 0.06).save("public/icon-192.png")
    tile(face, 512, 1.0, 0.06).save("public/icon-512.png")
    tile(face, 512, 1.0, 0.12, opaque=True).save("public/icon-maskable-512.png")
    tile(face, 180, 1.0, 0.06, opaque=True).convert("RGB").save("public/apple-touch-icon.png")
    ico = tile(face, 256, 1.12, 0.02)
    ico.save("app/favicon.ico", sizes=[(16, 16), (32, 32), (48, 48)])
    print("placed", len(full), "poses, busts, splash, units and icons")


if __name__ == "__main__":
    main()
