"""Ethos Digits: Lexend's own figures, each set on one advance so numbers
hold still as they change. Lexend ships no tnum; this is the OFL-allowed
modified subset, renamed (the reserved name is "RevReading Lexend")."""
import sys
from fontTools.ttLib import TTFont
from fontTools.varLib import instancer
from fontTools import subset

SRC, OUT = sys.argv[1], sys.argv[2]
DIGITS = [ord(c) for c in "0123456789"]
for w in range(300, 1000, 100):
    f = instancer.instantiateVariableFont(TTFont(SRC), {"wght": w})
    opts = subset.Options()
    opts.layout_features = []
    opts.name_IDs = ["*"]
    opts.notdef_outline = True
    opts.hinting = False
    s = subset.Subsetter(opts)
    s.populate(unicodes=DIGITS)
    s.subset(f)
    cmap = f.getBestCmap()
    glyf, hmtx = f["glyf"], f["hmtx"]
    names = [cmap[u] for u in DIGITS]
    target = max(hmtx[n][0] for n in names)
    for n in names:
        adv, lsb = hmtx[n]
        dx = round((target - adv) / 2)
        g = glyf[n]
        if g.isComposite():
            for c in g.components:
                c.x += dx
        elif g.numberOfContours > 0:
            g.coordinates.translate((dx, 0))
        g.recalcBounds(glyf)
        hmtx[n] = (target, g.xMin if hasattr(g, "xMin") else lsb + dx)
    nm = f["name"]
    style = {300: "Light", 400: "Regular", 500: "Medium", 600: "SemiBold", 700: "Bold", 800: "ExtraBold", 900: "Black"}[w]
    for rec in list(nm.names):
        if rec.nameID in (1, 3, 4, 6, 16, 17, 25):
            nm.removeNames(nameID=rec.nameID)
    nm.setName("Ethos Digits", 1, 3, 1, 0x409)
    nm.setName(style, 2, 3, 1, 0x409)
    nm.setName(f"Ethos Digits {style}", 4, 3, 1, 0x409)
    nm.setName(f"EthosDigits-{style}", 6, 3, 1, 0x409)
    nm.setName("Ethos Digits", 16, 3, 1, 0x409)
    nm.setName(style, 17, 3, 1, 0x409)
    nm.setName(f"Ethos Digits {style}; modified from Lexend (OFL 1.1): figures on one advance", 3, 3, 1, 0x409)
    f["OS/2"].usWeightClass = w
    f.flavor = "woff2"
    f.save(f"{OUT}/ethos-digits-{w}.woff2")
    print(w, "advance", target, "from", sorted({TTFont(SRC)["hmtx"][n][0] for n in names}) if w == 400 else "")
