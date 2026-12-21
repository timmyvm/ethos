"""Tile still frames side by side into one contact sheet, 560 px tall.

    python3 scripts/sheet.py sheet.jpg out/stills/Ep1-00300.png out/stills/Ep1-00630.png ...

Needs Pillow. Use it to look at a batch of stills from scripts/stills.mjs at once.
"""
import sys
from PIL import Image
out=sys.argv[1]; files=sys.argv[2:]
ims=[Image.open(f).convert('RGB') for f in files]
h=560; ims=[i.resize((int(i.size[0]*h/i.size[1]),h)) for i in ims]
c=Image.new('RGB',(sum(i.size[0] for i in ims)+6*(len(ims)-1),h),'white'); x=0
for i in ims: c.paste(i,(x,0)); x+=i.size[0]+6
c.save(out,quality=82)
