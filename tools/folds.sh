#!/bin/sh
# tools/folds.sh [who] ... : works out the folds of everyone, or of those named. Run it after a figure's points have changed.
cd "$(dirname "$0")/.." || exit 1
for who in ${*:-wander lotus daisy daisy-new metachan coco}; do case $who in
  wander) set -- src/wander/wander.json;; lotus) set -- src/lotus/six/her.json src/lotus/six/uniform.json;;
  daisy) set -- src/daisy-home/base.json src/daisy-home/hoodie.json src/daisy-home/boots.json src/daisy-home/legwear.json;; metachan) set -- src/metachan/base.json src/metachan/dress.json;;
  daisy-new) set -- src/daisy-new/head.json src/daisy-home/base.json src/daisy-home/hoodie.json;;
  coco) set -- src/coco/base.json src/coco/blouse.json src/coco/skirt.json src/coco/cardigan.json src/coco/shoes.json src/coco/bag.json;;
esac; python3 tools/folds.py "$who" "$@" > /dev/null || exit 1; done
