#!/bin/sh
# The small pictures on the closet page: src/wardrobe/pictures/<who>-<outfit>.webp. Run it again after changing a character or an outfit.
cd "$(dirname "$0")/.." && out=$(mktemp -d) && jobs=""
for o in jacket hoodie uniform gown dress knit coat yukata pyjamas reading apron; do for w in wander lotus daisy metachan coco; do jobs="$jobs $w:$o:card"; done; jobs="$jobs lumo:$o:small"; done
node tools/closet.cjs "$out" $jobs lumo:own:small > /dev/null && python3 - "$out" <<'P'
import sys, glob, os
from PIL import Image
os.makedirs('src/wardrobe/pictures', exist_ok=True)
for f in glob.glob(sys.argv[1] + '/*.jpg'):
    who, outfit, _ = os.path.basename(f).split('-'); Image.open(f).resize((180, 300), Image.LANCZOS).save(f'src/wardrobe/pictures/{who}-{outfit}.webp', quality=78, method=6)
P
# One picture of each piece on its own: src/wardrobe/pictures/pieces/<slot>-<outfit>.webp.
rm -f "$out"/*
node tools/closet.cjs "$out" lotus:pieces > /dev/null && python3 - "$out" <<'P'
import sys, glob, os, re
import numpy as np
from PIL import Image
os.makedirs('src/wardrobe/pictures/pieces', exist_ok=True)
for f in glob.glob(sys.argv[1] + '/*.jpg'):
    slot, outfit = re.match(r'lotus-(\w+)=(.+)-\w+\.jpg', os.path.basename(f)).groups(); im = Image.open(f).convert('RGB'); a = np.asarray(im).astype(int); on = np.abs(a - a[2, 2]).max(2) > 14; ys, xs = np.where(on.any(1))[0], np.where(on.any(0))[0]
    # The piece fills its picture, whatever its size.
    half = max(xs[-1] - xs[0], ys[-1] - ys[0], 24) * 0.58; x, y = (xs[0] + xs[-1]) / 2, (ys[0] + ys[-1]) / 2; big = Image.new('RGB', (im.width * 3, im.height * 3), tuple(int(v) for v in a[2, 2])); big.paste(im, (im.width, im.height)); x += im.width; y += im.height
    big.crop((int(x - half), int(y - half), int(x + half), int(y + half))).resize((180, 180), Image.LANCZOS).save(f'src/wardrobe/pictures/pieces/{slot}-{outfit}.webp', quality=78, method=6)
P
