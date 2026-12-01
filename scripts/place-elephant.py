"""
Demos the elephant (#527, flat since #530): every file the app draws him
from, cut from one set of renders.

The renders are assets/elephant/<pose>.webp, made on Higgsfield (GPT
Image 2.6, high, 1024 square, plain white ground) from one master,
master.webp, with each pose prompted as "the same elephant mascot as in
the reference image: identical character, proportions, face, colours and
flat 2D vector style ... <the pose> ... full body, feet near the bottom of
the frame, plain pure white background, no ground shadow". Timothy's
brief, 1 Dec: "flat vector. 2d image. No gloss. No outlines. 3 colours
max. Duolingo style." No Duolingo art went into any of it.

The snap makes the brief true rather than hoped for: each render is
doubled, every pixel set to the nearest of five colours (in Lab), specks
cleaned, the white ground cut, then halved, so the only colours are
PALETTE's, mixed nowhere but on the 1px edge between two of them:

  base    the elephant's orange
  shade   the flat shadow on the side away from the light, the inner ear
  light   the belly, the face round the eyes, a tusk, a toenail
  white   the eyes (the reference's "three colours plus black and white")
  black   the pupils, the mouth

A white the border can reach is ground; a white closed inside him is an
eye if it touches a pupil, the cream if it is small (a tusk, a toenail),
and ground if it is large (the gap an arm makes against the body).

What this writes (the paths the app already loads, so no screen changes):

  public/demos-onboard-<pose>.webp   1024, the introduction's set and
  public/demos-768/, demos-512/      DemosArt's, on one baseline
  public/demos-<pose>.webp           512, the in-app stills
  public/demos-bust/<pose>.webp      256, the picture coins
  public/splash-demos.webp           384, the splash's head
  public/unit/<unit>.webp            256, the road's unit marks
  app/icon.png, app/favicon.ico,     the icon set, his head on sky
  public/icon-*.png, apple-touch-icon.png

Every pose is drawn at the master's one scale, so a pose change between
screens is never a jump in size: the master's feet-to-ear height is 923
of 1024, feet at 993.

    pip install pillow numpy scipy
    python3 scripts/place-elephant.py

A changed file keeps its path, so CACHE in public/sw.js moves with it.
"""

import numpy as np
from PIL import Image, ImageDraw, ImageFilter
from scipy import ndimage as nd

SRC = "assets/elephant/"
ONBOARD = ["hello", "wave", "speaking", "celebrate", "listening", "clock", "clipboard",
           "fingers", "telescope", "mic", "headphones"]
UNITS = {"filler": "scissors", "pace": "practice", "pause": "shush", "boss": "scroll",
         "structure": "blocks", "compression": "sack", "fire": "master"}
BUSTS = ["hello", "speaking", "clock", "celebrate"]
SKY = (168, 218, 245, 255)  # --pop-sky, light: the icon's tile
TALL, FEET = 923, 993


PALETTE = np.array([(255, 155, 66), (226, 116, 42), (255, 221, 176), (255, 255, 255), (30, 26, 23)], np.float32)
BASE, SHADE, LIGHT, WHITE, BLACK = range(5)


def lab(rgb):
    c = rgb / 255.0
    c = np.where(c > 0.04045, ((c + 0.055) / 1.055) ** 2.4, c / 12.92)
    xyz = c @ np.array([[0.4124, 0.2126, 0.0193], [0.3576, 0.7152, 0.1192], [0.1805, 0.0722, 0.9505]], np.float32)
    xyz /= np.array([0.9505, 1.0, 1.089], np.float32)
    f = np.where(xyz > 0.008856, np.cbrt(xyz), 7.787 * xyz + 16 / 116)
    return np.stack([116 * f[..., 1] - 16, 500 * (f[..., 0] - f[..., 1]), 200 * (f[..., 1] - f[..., 2])], -1)


def clean(idx, min_px):
    """Patches under min_px take the colour round them: grain, not shape.
    A white touching a pupil is a glint, and stays."""
    out = idx.astype(np.int16)
    for k in range(len(PALETTE)):
        comp, n = nd.label(idx == k)
        if n == 0:
            continue
        sizes = nd.sum(np.ones_like(comp), comp, range(1, n + 1))
        small = np.isin(comp, np.nonzero(sizes < min_px)[0] + 1)
        if k == WHITE:
            small &= ~nd.binary_dilation(idx == BLACK, iterations=3)
        out[small] = -1
    holes = out < 0
    if holes.any():
        _, (iy, ix) = nd.distance_transform_edt(holes, return_indices=True)
        out = out[iy, ix]
    return out.astype(np.uint8)


def smooth(idx, sigma):
    """Each colour's shape blurred and the strongest kept: ragged edges go
    straight, curves stay curves, a glint keeps its round."""
    w = np.stack([nd.gaussian_filter((idx == k).astype(np.float32), sigma) for k in range(len(PALETTE))])
    return np.argmax(w, axis=0).astype(np.uint8)


def cut(name, size=1024):
    """The render snapped to PALETTE, its ground cut, trimmed to him."""
    # A render that came back with a transparent ground goes onto white first.
    rgba = Image.open(f"{SRC}{name}.webp").convert("RGBA")
    ground = Image.new("RGBA", rgba.size, (255, 255, 255, 255))
    ground.alpha_composite(rgba)
    big = ground.convert("RGB").resize((size * 2, size * 2), Image.LANCZOS)
    L = lab(np.asarray(big, np.float32))
    idx = np.argmin(((L[..., None, :] - lab(PALETTE)[None, None]) ** 2).sum(-1), axis=-1).astype(np.uint8)
    idx = np.array(Image.fromarray(idx).filter(ImageFilter.ModeFilter(7)))
    idx = smooth(clean(idx, (size * 2) ** 2 * 0.00015), 3)
    white = idx == WHITE
    regions, n = nd.label(white)
    border = set(np.unique(np.r_[regions[0], regions[-1], regions[:, 0], regions[:, -1]])) - {0}
    bg = np.isin(regions, list(border))
    pupils = nd.binary_dilation(idx == BLACK, iterations=6)
    for i in range(1, n + 1):
        if i in border:
            continue
        region = regions == i
        if (region & pupils).any():
            continue
        if region.sum() < (size * 2) ** 2 * 0.004:
            idx[region] = LIGHT
        else:
            bg |= region
    rgb = PALETTE[idx]
    rgb[bg] = PALETTE[BASE]  # the edge's colour, so a downscale pulls no white fringe
    a = np.where(bg, 0, 255).astype(np.float32)
    im = Image.fromarray(np.dstack([rgb, a]).astype(np.uint8), "RGBA").resize((size, size), Image.LANCZOS)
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
