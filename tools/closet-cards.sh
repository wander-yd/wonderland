#!/bin/sh
# The small pictures on the closet page: src/wardrobe/pictures/<who>-<outfit>.webp. Run it again after changing a character or an outfit.
cd "$(dirname "$0")/.." && out=$(mktemp -d) && jobs=""
for o in jacket hoodie uniform gown dress knit coat yukata pyjamas reading apron; do for w in wander lotus daisy metachan; do jobs="$jobs $w:$o:card"; done; jobs="$jobs lumo:$o:small"; done
node tools/closet.cjs "$out" $jobs lumo:own:small > /dev/null && python3 - "$out" <<'P'
import sys, glob, os
from PIL import Image
os.makedirs('src/wardrobe/pictures', exist_ok=True)
for f in glob.glob(sys.argv[1] + '/*.jpg'):
    who, outfit, _ = os.path.basename(f).split('-'); Image.open(f).resize((180, 300), Image.LANCZOS).save(f'src/wardrobe/pictures/{who}-{outfit}.webp', quality=78, method=6)
P
