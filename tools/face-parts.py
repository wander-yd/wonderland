#!/usr/bin/env python3
"""Takes the eyes, brows and lips of a face apart into pieces that src/face/parts.js can move: lash, shut lash, folds, lower lid, brow, iris, the lights in it, white of the eye, lips.

  python3 tools/face-parts.py                 everybody in WHO
  python3 tools/face-parts.py lotus /tmp/x    one, with pictures to look at in /tmp/x: the pieces, and the eye put together again beside the own one

Run it after painting a face again, after tools/face-layers.py, whose layers (src/maker/faces/<id>) it needs besides the face itself.
Writes src/face/cut/<id>.json (where the pieces belong, and the lines the lids and lips move along) and <id>.webp. For somebody new: a line in WHO, and one in MUCH in src/face/parts.js.
Only one eye is cut, the one at the left of the picture (their right); the other is its mirror image, except for the lights in the iris. Needs numpy, pillow and opencv.
"""
import hashlib, json, os, re, sys
from types import SimpleNamespace
import cv2
import numpy as np
from PIL import Image
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); SRC = f'{ROOT}/src'; LAYERS = ['blank', 'eyes', 'shut', 'mouth']
# Their own picture. dark: how far a colour may be from the lash and still belong to it, for lashes that are painted in more than one tone. Two more: the colours it runs from and to, for one that a fold touches.
WHO = {'lotus': ('lotus/face.webp', 11), 'metachan': ('metachan/face.webp', 11), 'daisy': ('daisy-home/face.webp', 26), 'daisy-new': ('daisy-new/face.webp', 20, '#22191c', '#5a3336'), 'coco': ('coco/face.webp', 11)}
# Whoever has the drawing itself needs no cutting: the pieces as pictures of the whole face (p-<piece>.png; lashline and shutline are the upper lash and the shut one without single hairs), nothing missing behind a lid. shape is the white as it is seen. rim: below 0, the iris has no dark edge along the lower lid.
DRAWN = {'coco': '/mnt/project-files/coco/face-layers'}
N = 32          # steps along a lid or a mouth, the same as in parts.js

# --- small helpers for shapes
u8 = lambda a: np.clip(np.round(a), 0, 255).astype(np.uint8)
disc = lambda r: cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (2 * r + 1, 2 * r + 1))
grow = lambda m, r: cv2.dilate(m.astype(np.uint8), disc(r)) > 0
shrink = lambda m, r: cv2.erode(m.astype(np.uint8), disc(r)) > 0
close = lambda m, r: shrink(grow(m, r), r)
thick = lambda m: cv2.distanceTransform(cv2.copyMakeBorder(m.astype(np.uint8), 1, 1, 1, 1, cv2.BORDER_CONSTANT), cv2.DIST_L2, 5)[1:-1, 1:-1]
step = lambda v, a, b: (lambda t: t * t * (3 - 2 * t))(np.clip((v - a) / (b - a), 0, 1))
def comps(m, least=1, c=8):
  n, l, s, _ = cv2.connectedComponentsWithStats(m.astype(np.uint8), connectivity=c); return l, [(i, *s[i]) for i in range(1, n) if s[i, 4] >= least]
def big(m, c=4):
  l, s = comps(m, 1, c); return l == max(s, key=lambda t: t[5])[0] if s else m
def fill(m):
  f = cv2.copyMakeBorder(m.astype(np.uint8), 1, 1, 1, 1, cv2.BORDER_CONSTANT); o = np.zeros((f.shape[0] + 2, f.shape[1] + 2), np.uint8); cv2.floodFill(f, o, (0, 0), 2); return f[1:-1, 1:-1] != 2

# --- small helpers for colours
def even(img, know, rounds=60):                      # what lies under a hole: the colours round it, from coarse to fine
  a = img.astype(np.float32) * know[..., None]; w = know.astype(np.float32); lv = [(a, w)]
  while min(w.shape) > 2: a = cv2.pyrDown(a); w = cv2.pyrDown(w); lv.append((a, w))
  f = lv[-1][0] / np.maximum(lv[-1][1], 1e-4)[..., None]
  for a, w in lv[-2::-1]:
    up = cv2.resize(f, (w.shape[1], w.shape[0]), interpolation=cv2.INTER_LINEAR); t = np.minimum(w, 1)[..., None]; f = a / np.maximum(w, 1e-4)[..., None] * t + up * (1 - t)
  f[know] = img[know]
  for _ in range(rounds): g = cv2.blur(f, (5, 5)); f = np.where(know[..., None], img, g).astype(np.float32)
  return f
def spread(img, m):                                  # every point gets the colour of the nearest one in m
  _, l = cv2.distanceTransformWithLabels((~m).astype(np.uint8), cv2.DIST_L2, 5, labelType=cv2.DIST_LABEL_PIXEL); at = np.zeros((l.max() + 1, 3), np.float32); at[l[m]] = img[m]; return at[l]
def soft(v, n):                                      # a smooth row of numbers, its ends kept
  n = min(n, len(v) - 1); p = np.pad(v, n, mode='reflect', reflect_type='odd'); k = np.hanning(2 * n + 3)[1:-1]; return np.convolve(p, k / k.sum(), 'valid')
# The graphics card mixes colours as light, so how much a piece covers has to be measured as light too. Measured on the numbers of the picture, thin lines come out too pale.
lin = lambda c: np.where(np.asarray(c) <= 10.31, np.asarray(c) / 255 / 12.92, ((np.maximum(np.asarray(c), 0) / 255 + .055) / 1.055) ** 2.4).astype(np.float32)
back8 = lambda v: np.where(v <= .0031308, v * 12.92, 1.055 * np.maximum(v, 1e-9) ** (1 / 2.4) - .055) * 255
def share(own, back, tone):                          # how much of a colour lies over what is behind it
  o, b, t = lin(own), lin(back), lin(tone); d = t - b; return np.clip(((o - b) * d).sum(-1) / np.maximum((d * d).sum(-1), 1.5e-3), 0, 1)
def as_light(al, colour, back):                      # a cover of the creator's layers, for mixing as light
  b, c = lin(back), lin(colour); o = lin(back * (1 - al[..., None]) + colour * al[..., None]); d = c - b; n = (d * d).sum(-1); return np.where(n > 1e-4, np.clip(((o - b) * d).sum(-1) / np.maximum(n, 1e-4), 0, 1), al)
clean = lambda a: np.clip((a - .10) / .88, 0, 1)

def band(m, wide):                                   # top and bottom of a lash along x, without its thin hairs
  b = big(cv2.morphologyEx(m.astype(np.uint8), cv2.MORPH_OPEN, disc(wide)) > 0, 8); xs = np.flatnonzero(b.any(0)); return xs, np.array([np.flatnonzero(b[:, x])[0] for x in xs], float), np.array([np.flatnonzero(b[:, x])[-1] + 1 for x in xs], float)
def even_x(xs, *rows): x = np.linspace(xs[0], xs[-1], N + 1); return [round(float(xs[0]), 1), round(float(xs[-1]), 1)], [np.interp(x, xs, r) for r in rows]

# --- the steps. f holds everything that is known about the face so far; masks are the size of the picture

def read(who):
  own, dark, *tones = WHO[who]; at = json.loads(re.search(r'= (\{.*\});', open(f'{SRC}/maker/faces.js').read(), re.S)[1])[who]; f = SimpleNamespace(who=who, dark=dark, tones=[np.float32([int(t[i:i + 2], 16) for i in (5, 3, 1)]) for t in tones])
  load = lambda path, how=cv2.IMREAD_COLOR: cv2.imread(path, how).astype(np.float32); f.own = load(f'{SRC}/{own}'); f.blank = load(f'{SRC}/maker/faces/{who}/blank.webp'); f.eyes, f.closed, f.mouth = (load(f'{SRC}/maker/faces/{who}/{n}.webp', cv2.IMREAD_UNCHANGED) for n in LAYERS[1:])
  f.H, f.W = f.own.shape[:2]; f.yy, f.xx = np.mgrid[:f.H, :f.W].astype(np.float32); f.allx = np.arange(f.W); f.lo, f.hi = f.own.min(-1), f.own.max(-1)
  f.U, f.V = at['across'] / 6926, at['down'] / 6926                  # how many points of this picture make one of Wander's, whose numbers parts.js speaks
  f.cover = f.eyes[..., 3] / 255; turned = lambda m: np.abs(cv2.warpAffine(f.cover, np.float32([[-1, 0, 2 * m], [0, 1, 0]]), (f.W, f.H)) - f.cover).sum()
  f.mid = float(min(np.arange(f.W / 2 - 24, f.W / 2 + 24, .5), key=turned)) + .5; f.half = f.xx < f.mid                       # where the face mirrors itself best
  f.made = hashlib.sha256(b''.join(open(p, 'rb').read() for p in [f'{SRC}/{own}', *(f'{SRC}/maker/faces/{who}/{n}.webp' for n in LAYERS)])).hexdigest()[:12]
  return f

def find_lash(f):                                    # eye, brow and folds as islands of the layer; the lash is one dark colour, joined
  f.islands, s = comps((f.cover > .3) & f.half, 60); eye = max(s, key=lambda t: t[5]); f.eye = f.islands == eye[0]; ex, ey, f.wide, eh = eye[1:5]
  f.above = [t for t in s if t[0] != eye[0] and t[2] + t[4] / 2 < ey + eh * .25]; f.brow_at = min([t for t in f.above if t[3] > f.wide * .4], key=lambda t: t[2]); f.folds_at = [t for t in f.above if t[0] != f.brow_at[0] and t[3] > 2 * t[4]]
  col = f.own[ey:ey + eh // 4, ex + int(f.wide * .35):ex + int(f.wide * .7)].reshape(-1, 3); lum = col.sum(1); f.lash_colour = np.median(col[lum < np.quantile(lum, .3)], 0)
  near = f.lash_colour
  if f.tones: a, b = f.tones; t = np.clip(((f.own - a) * (b - a)).sum(-1) / ((b - a) ** 2).sum(), 0, 1)[..., None]; near = a + (b - a) * t; f.lash_colour = (a + b) / 2
  f.lash = big((np.abs(f.own - near).max(-1) < f.dark) & f.eye); f.lash_x, f.lash_top, f.lash_low = band(f.lash, int(round(5 * f.V))); f.middle = np.interp(f.allx, f.lash_x, (f.lash_top + f.lash_low) / 2)[None, :]
  if f.tones: f.dusk = f.lash.copy(); f.lash &= f.yy < np.interp(f.allx, f.lash_x, f.lash_low)[None, :] + 1          # as dark as the lash, but not of it: the rim of the iris, the pupil, the lower lid

def find_iris(f):                                    # the thickest piece that is neither lash nor white, its lights, and its outline: inside is how far a point is inside it
  own, xx, yy = f.own, f.xx, f.yy; rest = f.eye & ~grow(f.lash, 2) & ~(f.dusk if f.tones else False); pale = rest & (f.lo > 150) & (f.hi - f.lo < 48); l, s = comps(rest & ~pale, 200, 4); k = max(s, key=lambda t: thick(fill(l == t[0])).max())[0]
  one = l == k
  if f.tones: one |= grow(one, 7) & f.dusk & ~f.lash & (yy <= np.flatnonzero(one.any(1))[-1])          # with its rim
  hull = np.zeros((f.H, f.W), np.uint8); cv2.fillConvexPoly(hull, cv2.convexHull(np.argwhere(one)[:, ::-1].astype(np.int32)), 1); f.iris = iris = (hull > 0) & f.eye & ~grow(f.lash, 1)
  f.spot, s = comps(iris & (f.lo > 165) & (thick(hull > 0) > 2), 10); f.lights = [t for t in s if thick(f.spot == t[0]).max() > 1.6]; f.white = pale & ~grow(iris, 3) & (yy > f.middle)
  beside = grow(f.lash, 7); ys = np.flatnonzero(iris.any(1)); left, right = (np.array([np.flatnonzero(iris[y])[i] + i * -1 for y in ys], float) for i in (0, -1)); freeL, freeR = (np.array([not beside[y, int(x) - d] for y, x in zip(ys, side)]) for side, d in ((left, 0), (right, 1)))
  # An ellipse, if one fits what can be seen.
  ex, ey = np.r_[left[freeL], right[freeR]], np.r_[ys[freeL], ys[freeR]] + .5; p = np.linalg.lstsq(np.c_[ey ** 2, ex, ey, np.ones(len(ex))], -ex ** 2, rcond=None)[0]; f.ellipse = False; f.off = 99.
  if p[0] > 0:
    ox, oy = -p[1] / 2, -p[2] / 2 / p[0]; rr = ox ** 2 + p[0] * oy ** 2 - p[3]; f.ra, f.rb = np.sqrt(rr), np.sqrt(rr / p[0]); f.off = float(np.quantile(np.abs(np.hypot((ex - ox) / f.ra, (ey - oy) / f.rb) - 1) * min(f.ra, f.rb), .9)); f.ellipse = f.off < 1.6
  if f.ellipse: f.cx, f.cy = ox, oy; f.inside = (1 - np.hypot((xx + .5 - ox) / f.ra, (yy + .5 - oy) / f.rb)) * min(f.ra, f.rb) - .4
  else:                                              # else the drawn sides, carried on under the lid and closed with a cap
    both = freeL & freeR; yb = ys[both]; y1 = int(yb[0]); row = np.arange(y1, ys[-1] + 1); f.L, f.R = np.zeros(f.H), np.zeros(f.H); f.L[row] = soft(np.interp(row, yb, left[both] + .5), 4); f.R[row] = soft(np.interp(row, yb, right[both] - .5), 4)
    top = int(ys[0] - 75 * f.V); up = np.arange(top, y1); t = (y1 - up) / (y1 - top + 1); cap = np.sqrt(np.maximum(1 - t ** 2.6, 0)); fit = np.arange(y1 + 6, y1 + 56); c = (f.L[y1] + f.R[y1]) / 2
    for v in (f.L, f.R): v[up] = c + (v[y1] + np.polyfit(fit, v[fit], 1)[0] * (up - y1) * (1 - t) - c) * cap
    f.cx = float(np.median(((left + right) / 2)[both][:int(both.sum() * .8)])); f.cy = (ys[0] + ys[-1] + 1) / 2; rows = (yy >= top) & (yy <= ys[-1]); side = np.minimum(xx + .5 - f.L[:, None], f.R[:, None] - xx - .5); m = (side > 0) & rows
    F = np.where(m, np.minimum(thick(m) - .5, side), -thick(~m) + .5); F = np.where(m & (np.abs(side) < 2), side, F); f.inside = np.where(~m & (np.abs(side) < 1) & rows, side, F)
  f.shape = np.clip(f.inside + .5, 0, 1); f.iris_top = ys[0]

def paint_iris(f):                                   # the whole iris without its lights: what the lid hides is carried on
  own, xx, yy, F, cx = f.own, f.xx, f.yy, f.inside, f.cx; seen = shrink(f.iris, 3) & (yy > f.iris_top + 4); f.spots = spots = np.zeros((f.H, f.W), bool)
  if f.tones: spots |= grow(f.spot > 0, 2)          # small ones too, or they would be seen a second time in the half that is hidden
  for t in f.lights: spots |= grow(f.spot == t[0], int(np.clip(2 + thick(f.spot == t[0]).max() * .35, 3, 9)))
  know = seen & ~spots; ring = lambda d: know & (np.abs(F - d) < .6); tone = np.array([np.median(own[ring(d)].reshape(-1, 3).sum(1)) if ring(d).sum() > 20 else np.nan for d in range(1, 60)])
  core, dark, sharp = np.nanmedian(tone[24:44]), np.nanmin(tone[2:12]), np.nanmax(np.diff(tone[2:34])); rim = int(next((d for d in range(3, 40) if tone[d - 1] > (core + dark) / 2), 0)) if dark < core * .8 and sharp > core * .05 else 0; deep = F > rim + 2
  ic = even(own, know & deep, 60); first = np.where((seen & deep).any(0), (seen & deep).argmax(0), f.H); cols = np.flatnonzero(first < f.H); f.first = np.interp(f.allx, cols, first[cols])[None, :]; other = lambda x: 2 * cx - x - 1          # first: the highest row that can be seen
  free = [x for x in cols if not spots[first[x]:first[x] + 8, x].any()]; under = {x: ic[first[x] + 2:first[x] + 6, x].mean(0) for x in free}
  for x in cols:
    if x not in under and int(round(other(x))) in free: under[x] = under[int(round(other(x)))]
  has = np.array(sorted(under)); each = np.stack([np.interp(f.allx, has, soft(np.array([under[x][i] for x in has]), 9)) for i in range(3)], -1); half_hidden = f.ellipse and np.median(f.first[0, int(cx - f.ra / 3):int(cx + f.ra / 3)]) > f.cy - .35 * f.rb
  if half_hidden:                                    # the lower half once more, upside down, darker towards the top
    ic = np.where((spots & deep)[..., None], cv2.GaussianBlur(spread(ic, ~grow(spots, 1) & deep & know), (0, 0), 2.5), ic); axis = float(np.median(f.first[0, int(cx - f.ra / 3):int(cx + f.ra / 3)])) + 9 * f.V
    flip = cv2.remap(ic.astype(np.float32), xx, (axis + (axis - yy) * (f.cy + f.rb - axis) / (axis - f.cy + f.rb)).astype(np.float32), cv2.INTER_LINEAR); k = np.clip((axis - yy) / 4 + .5, 0, 1)[..., None]; ic = ic * (1 - k) + flip * (1 - .38 * step(axis - yy, 0, f.rb * .8))[..., None] * k
  else:                                              # each column goes on, and soon takes the darkest tone of the upper part: a lighter one would leave a dark band in a wide open eye
    beside = lambda s: np.median([under[x] for x in has if (abs(x - cx) > (cols[-1] - cols[0]) * .27) == s], 0); top = min(beside(True), beside(False), key=lambda v: v.sum()); k = np.clip((f.first + 4 - yy) / 6, 0, 1)[..., None]; fade = step(f.first - yy, 0, 26 * f.V)[..., None]; ic = ic * (1 - k) + (each[None] * (1 - fade) + top * fade) * k
  # Under a light: the same place on the other side of the iris; where that has a light too, the colours round it.
  turned = (other(xx) if f.ellipse else (f.L + f.R)[:, None] - xx - 1).astype(np.float32); twin = cv2.remap(ic.astype(np.float32), turned, yy, cv2.INTER_LINEAR); sure = (cv2.remap(spots.astype(np.float32), turned, yy, cv2.INTER_LINEAR) < .01) & deep
  k = cv2.GaussianBlur((grow(spots, 2) & sure).astype(np.float32), (0, 0), 2)[..., None]; k = np.where((spots & sure)[..., None], 1, k * sure[..., None]); ic = ic * (1 - k) + twin * k; ic = np.where((spots & ~sure & deep)[..., None], cv2.GaussianBlur(spread(ic, ~grow(spots, 1) & deep), (0, 0), 3), ic)
  if rim: m = know & (F > 1.5) & (F < rim - 1.5); y = yy[m]; f.rim = np.median(own[m][y < np.quantile(y, .35)], 0); k = np.clip(F - rim + .5, 0, 1)[..., None]; ic = ic * k + f.rim * (1 - k)
  else:
    f.rim = np.median(own[know & (F > 1) & (F < 4)].reshape(-1, 3), 0)
    if not half_hidden: base = np.nanmedian(tone[18:30]); ratio = np.minimum(np.where(np.isnan(tone), 1, tone / base), 1); ic = np.where(yy[..., None] < f.first[..., None], ic * np.interp(F, np.arange(1, 60), ratio)[..., None], ic)
  f.rim_wide = int(rim or round(6 * f.V)); k = cv2.GaussianBlur((know & (yy > f.first + 3)).astype(np.float32), (0, 0), 1.2)[..., None]; k = np.where((shrink(know, 3) & (yy > f.first + 6))[..., None], 1, k); f.iris_colour = spread(own * k + ic * (1 - k), F > .8)
  # The shade the lash throws on the iris, where it isn't part of the iris itself: how strong, how far down.
  f.thrown = [0, 1]
  if half_hidden:
    down = yy - f.first; m = deep & (F > rim + 3) & ~grow(spots, 2) & (np.abs(xx - cx) < f.ra * .6); ratio = lin(own).sum(-1) / np.maximum(lin(ic).sum(-1), 1e-3); at = lambda k: m & (down >= k) & (down < k + 1)
    line = [float(np.median(ratio[at(k)])) if at(k).sum() > 8 else np.nan for k in range(30)]; f.thrown = [round(1 - float(np.nanmin(line[:6])), 3), next((k for k in range(2, 30) if line[k] > .96), 12)]

def paint_lights(f):                                 # one that is cut by the lash is made whole
  mb = f.iris_colour.min(-1); a = np.clip((lin(f.lo) - lin(mb)) / np.maximum(1 - lin(mb), .1), 0, 1) * grow(np.isin(f.spot, [t[0] for t in f.lights]), 3)
  for t in f.lights:
    o = f.spot == t[0]; pts = np.argwhere(o & ~shrink(o, 1) & ~grow(f.lash, 4))[:, ::-1].astype(np.float32)
    if t[5] < 150 or len(pts) < 12: continue
    (px, py), (w, h), angle = cv2.fitEllipse(pts + .5); th = np.deg2rad(angle); u = (f.xx + .5 - px) * np.cos(th) + (f.yy + .5 - py) * np.sin(th); v = -(f.xx + .5 - px) * np.sin(th) + (f.yy + .5 - py) * np.cos(th)
    e = np.clip((1 - np.hypot(u / (w / 2 + .8), v / (h / 2 + .8))) * min(w, h) / 2 + .5, 0, 1); on = e > .5; free = ~grow(f.lash, 2)
    if (o & on & free).sum() / max((o | on & free)[free].sum(), 1) > .9: a = np.where(grow(o, 3) | on, np.maximum(e * float(np.quantile(a[o], .6)), np.where(shrink(on, 1) & free, a, 0)), a)
  f.light = a

def find_lid(f):                                     # the white, and the line where it ends at the lower lid: where, and how softly
  own, yy = f.own, f.yy; f.white_colour = even(own, shrink(f.white, 3) & (yy > f.middle + 6), 200); f.plain = np.median(own[f.white & (f.lo > np.quantile(f.lo[f.white], .5))], 0)
  much = share(own, f.blank, np.broadcast_to(f.plain, own.shape).astype(np.float32)); much = np.where((own.sum(-1) < f.blank.sum(-1) - 6) | grow(f.iris, 3) | grow(f.lash, 3), np.nan, much)
  f.bottom = big(fill(f.white | grow(f.iris, 3) & f.eye | f.lash) & ~f.lash & (yy > f.middle), 8); xs = np.flatnonzero(f.bottom.any(0)); rough = np.array([np.flatnonzero(f.bottom[:, x])[-1] + 1 for x in xs], float); at, width = [], []
  for x, r in zip(xs, rough.astype(int)):
    v = much[r - 40:r + 26, x]; ok = ~np.isnan(v); high = [i for i in range(len(v)) if ok[i] and v[i] > .85]; low = [i for i in range(len(v)) if ok[i] and v[i] < .15 and high and i > high[-1]]; good = high and low and low[0] - high[-1] < 34 and ok[high[-1]:low[0]].all()
    at.append(r - 40 + next(i for i in range(high[-1], low[0] + 1) if v[i] < .5) if good else np.nan); width.append((low[0] - high[-1]) / .7 if good else np.nan)
  at = np.array(at, float); g = ~np.isnan(at); many = g.sum() > 30; line = np.interp(xs, xs[g], at[g]) if many else rough; line = np.where(g | (not many), line, np.minimum(np.maximum(line, rough - 2), rough + 6)); line = soft(line, int(14 * f.U)); lash = np.interp(xs, f.lash_x, f.lash_low)
  for d in (xs - xs[0], xs[-1] - xs): t = np.clip(d / (13 * f.U), 0, 1); q = np.sqrt(1 - (1 - t) ** 2); line = np.where(t < 1, np.minimum(line, lash) * (1 - q) + line * q, line)
  f.edge = float(np.clip(np.nanmedian(width), 1.5, 24)) if many else 2.; e = int(np.ceil(f.edge / 2)); f.lid_x = np.arange(xs[0] - e, xs[-1] + 1 + e); f.lid = np.r_[np.full(e, line[0]), line, np.full(e, line[-1])]; f.lid_all = np.interp(f.allx, f.lid_x, f.lid)[None, :]

def find_lower_lash(f):                              # what goes with the lower lid: a line or lashes below it
  own, yy, ln = f.own, f.yy, f.lid_all; free = ~close(f.white | f.iris, 4) & ~grow(f.iris, 3)
  if f.tones: free |= f.dusk & (yy > ln - 5 * f.V)          # the line goes on under the iris
  l, s = comps(f.eye & free & ~f.lash & (yy > f.middle + 3) & ~grow(f.lash, 1) & (f.cover > .12) & (f.lo < 125), 40); f.lower = np.isin(l, [t[0] for t in s if t[3] > f.wide * .12])
  if f.lower.any(): f.low = as_light(np.where(grow(f.lower, 2) & (f.lo < 150), clean(f.cover), 0), f.eyes[..., :3], f.blank); f.low_colour = f.eyes[..., :3]; return
  zone = (yy > ln + 2) & (yy < ln + 46 * f.V) & (f.xx > f.lid_x[0]) & (f.xx < f.lid_x[-1]); sm = cv2.GaussianBlur(own, (0, 0), 1.5).sum(-1); r = int(round(8 * f.V)); seed = zone & (sm < np.minimum(np.roll(sm, r, 0), np.roll(sm, -r, 0)) - 9); l, s = comps(grow(seed, 2), 60)
  f.lower = seed & np.isin(l, [t[0] for t in s if t[3] > 3 * t[4] and t[3] > f.wide * .2]); f.low = np.zeros((f.H, f.W), np.float32); f.low_colour = own
  if f.lower.any():
    near = grow(f.lower, int(16 * f.V)); behind = even(own, ~near & ~grow(f.iris | f.lash | f.white, 6), 80); dark = own[f.lower]; tone = np.median(dark[dark.sum(1) <= np.quantile(dark.sum(1), .25)], 0); f.low_colour = np.broadcast_to(tone, own.shape).astype(np.float32)
    f.low = share(own, behind, f.low_colour) * step(thick(near), 0, 5) * (yy > ln + 1); f.low = np.where(f.low > .06, f.low, 0)

def paint_lash(f):                                   # how much of it covers what is behind, its hairs, and the soft shade round it
  own, xx, yy, e = f.own, f.xx, f.yy, max(f.edge, 1.); k = step((f.lid_all - yy) / e + .5, 0, 1) * (yy > f.middle); k = k * step(xx, f.lid_x[0], f.lid_x[0] + e) * (1 - step(xx, f.lid_x[-1] - e, f.lid_x[-1])); f.behind = lin(f.blank) + (lin(f.white_colour) - lin(f.blank)) * k[..., None]
  q = (f.shape * (k > 0) * np.where(yy > f.lid_all, k, 1))[..., None]; f.behind = f.behind * (1 - q) + lin(f.iris_colour) * q; q = (f.light * (yy > f.middle))[..., None]; f.behind = back8(f.behind * (1 - q) + q)
  hair = ~close(f.white | f.iris | f.lash, 4) & ~grow(f.lower, 3) & ~(f.bottom & (yy > f.middle)) & f.eye & (f.cover > .12) & (np.abs(own - f.blank).max(-1) > 14); f.lash_paint = spread(own, shrink(f.lash, 2)); near = grow(f.lash, 2) & ~shrink(f.lash, 1)
  a = np.where(shrink(f.lash, 1), 1, np.where(near, share(own, f.behind, f.lash_paint), 0)); a = np.where(a < .04, 0, a); hairs = hair & ~grow(f.lash, 2); a = np.where(hairs, clean(f.cover), a); f.lash_paint = np.where(hairs[..., None], f.eyes[..., :3], f.lash_paint)
  ring = grow(f.lash, int(16 * f.V)) & ~grow(f.lash, 2) & ~hair & ~grow(f.white | f.iris, 3) & (yy < np.interp(f.allx, f.lash_x, f.lash_low)[None, :] + 2) & ~grow(np.isin(f.islands, [t[0] for t in f.above]), 5)
  halo = share(own, f.blank, np.broadcast_to(f.lash_colour, own.shape).astype(np.float32)) * ring; halo = np.where(halo > .02, halo, 0); a = np.where(ring, np.maximum(a, halo), a); f.lash_cover = np.where(hairs, as_light(a, f.lash_paint, f.blank), a)

def paint_brow(f):                                   # folds as they are; the brow in one clean colour, or the skin in its soft edge shows as a pale line on dark hair. slope: how far it goes down towards the nose
  pick = lambda t: np.where(grow(np.isin(f.islands, [i[0] for i in t]), 3) & ~grow(f.eye, 1) & (f.cover > .05), f.cover, 0); f.fold = as_light(pick(f.folds_at), f.eyes[..., :3], f.blank); a = pick([f.brow_at])
  deep = a >= np.quantile(a[a > .3], .6); deep &= f.own.sum(-1) <= np.quantile(f.own.sum(-1)[deep], .7); f.brow_colour = cv2.GaussianBlur(spread(f.own, deep), (0, 0), 2); a = np.where(grow(a > .3, 2), share(f.own, f.blank, f.brow_colour), 0); f.brow = np.where(a < .04, 0, a)
  p = np.argwhere(f.brow > .5)[:, ::-1] / np.array([f.U, f.V]); v = np.linalg.svd(p - p.mean(0), full_matrices=False)[2][0]; f.slope = float(np.arctan2(v[1], v[0])); f.slope -= np.pi * round(f.slope / np.pi)

def find_shut(f):                                    # the shut eye: its lash and its fold
  a = f.closed[..., 3] / 255; c = f.closed[..., :3]; l, s = comps((a > .3) & f.half, 40); b = f.brow_at; s = [t for t in s if t[2] > b[2] + b[4] + 4 * f.V]; k = max(s, key=lambda t: t[5]); S = l == k[0]; folds = [t[0] for t in s if t[0] != k[0] and t[2] + t[4] / 2 < k[2] + k[4] and t[3] > 2 * t[4]]
  f.shut_x, f.shut_top, f.shut_low = band(S & (np.abs(c - np.median(c[S & (a > .9)], 0)).max(-1) < 60), max(2, int(round(3 * f.V)))); f.shut = np.where(grow(S, 3), clean(a), 0); f.shut_fold = as_light(np.where(grow(np.isin(l, folds), 3) & (a > .05), a, 0) * (f.shut == 0), c, f.blank); f.shut = as_light(f.shut, c, f.blank); f.moves = bool(f.folds_at and folds)

def find_lips(f):                                    # the line between the lips: its middle, how thick it is, its darkest colour; and the colour of the lip as a piece of its own
  a = f.mouth[..., 3] / 255; line = lambda t: big(cv2.dilate((a > t).astype(np.uint8), np.ones((1, 121))) > 0, 8) & (a > t); wide = lambda m: np.ptp(np.flatnonzero(m.any(0))) if m.any() else 0; soft_, hard = line(.3), line(.7); m = line(.1) if f.who in DRAWN else hard if wide(hard) > .8 * wide(soft_) else soft_
  colour = spread(f.mouth[..., :3], a > .2); lip = np.where(grow(m, 2) | (a < .04), 0, a) if thick((a > .15) & ~grow(m, 2)).max() > 5 * f.V else np.zeros((f.H, f.W), np.float32); xs = np.flatnonzero(m.any(0)); rows = [np.flatnonzero(m[:, x]) for x in xs]
  lip = np.where(grow(m, 2) & (f.yy > np.interp(f.allx, xs, [r[-1] for r in rows])[None, :]) & (lip.max() > 0), cv2.dilate(lip.astype(np.float32), np.ones((7, 1))), lip); f.lip = as_light(lip, colour, f.blank); f.lip_colour = colour
  n = xs[-1] - xs[0] + 1; gx = np.arange(n); at = xs - xs[0]; middle = np.array([(r[0] + r[-1] + 1) / 2 for r in rows]); deep = (f.blank - f.own).sum(-1) * m; ink = np.median(f.own[deep >= np.quantile(deep[m], .97)], 0); mid = np.polyval(np.polyfit(at / n, middle, 6 if len(xs) / n > .95 else 4), gx / n)
  k = f.lip[..., None]; behind = back8(lin(f.blank) * (1 - k) + lin(colour) * k); half = (share(f.own, behind, np.broadcast_to(ink, f.own.shape).astype(np.float32)) * grow(m, 3)).sum(0)[xs[0]:xs[-1] + 1] / 2; half = soft(half, max(3, n // 24)); at = np.linspace(0, n - 1, N + 1)
  f.lips = dict(x=[int(xs[0]), int(xs[-1]) + 1], y=round(float(np.mean(mid)), 2), mid=np.interp(at, gx, mid).round(2).tolist(), half=np.interp(at, gx, half).round(2).tolist(), line=ink[::-1].round().astype(int).tolist())

def drawn(f, folder):                                # the same things as the steps above, from pictures of each piece
  P = {}
  for n in ('fold', 'shape', 'white', 'iris', 'light', 'lash', 'low', 'shut', 'shutfold', 'lashline', 'shutline'): p = cv2.imread(f'{folder}/p-{n}.png', cv2.IMREAD_UNCHANGED).astype(np.float32); a = p[..., 3] / 255; P[n] = (spread(p[..., :3], a > .5), np.where(a < .04, 0, a))
  skin = lambda n: as_light(P[n][1], P[n][0], f.blank); body = lambda n: P[n][1] > .5; stroke = lambda n: band(body(n), 1); f.lash_paint, f.lash_cover = P['lash'][0], skin('lash'); f.lash_colour = np.median(f.lash_paint[body('lash')], 0); f.lash_x, f.lash_top, f.lash_low = stroke('lashline')
  m = body('shape'); xs = np.flatnonzero(m.any(0)); line = np.array([np.flatnonzero(m[:, x])[-1] + 1 for x in xs], float); f.edge = 1.5; f.lid_x, f.lid = np.r_[xs[0] - 1, xs, xs[-1] + 1], np.r_[line[0], soft(line, 4), line[-1]]; f.lid_all = np.interp(f.allx, f.lid_x, f.lid)[None, :]
  f.white_colour = P['white'][0]; f.plain = P['white'][0][body('white')].reshape(-1, 3).max(0); f.iris_colour = P['iris'][0]; f.shape = as_light(P['iris'][1], P['iris'][0], f.white_colour); f.cx, f.cy = ((v[0] + v[-1] + 1) / 2 for v in (np.flatnonzero(body('iris').any(0)), np.flatnonzero(body('iris').any(1)))); f.ellipse = True
  f.rim, f.rim_wide, f.thrown = np.median(f.own[body('iris') & ~shrink(body('iris'), 3) & m & ~grow(body('lash'), 3)], 0), -4, [0, 1]; f.light = P['light'][1]; f.spot, f.lights = comps(f.light > .3, 10); f.low_colour, f.low = P['low'][0], skin('low'); f.moves = False
  f.eyes, f.fold = np.dstack([P['fold'][0], P['fold'][1] * 255]), skin('fold'); f.closed = np.dstack([np.where(P['shutfold'][1][..., None] > 0, P['shutfold'][0], P['shut'][0]), P['shut'][1] * 255]); f.shut, f.shut_fold = skin('shut'), skin('shutfold'); f.shut_x, f.shut_top, f.shut_low = stroke('shutline'); f.brow, f.brow_colour, f.slope, f.brow_at = np.zeros((f.H, f.W), np.float32), f.own, 0., None
  k = (P['shape'][1] * (f.shape > 0) * f.shape)[..., None]; b = lin(f.blank); w = P['shape'][1][..., None]; b = b * (1 - w) + lin(f.white_colour) * w; b = b * (1 - k) + lin(f.iris_colour) * k; k = f.light[..., None]; f.behind = back8(b * (1 - k) + k)

def pieces(f):                                       # each piece as a small picture with its place
  out = {}
  def piece(name, rgb, a, pad=3, scale=1., bleed=True):
    m = a > .02
    if not m.any(): return
    ys, xs = np.flatnonzero(m.any(1)), np.flatnonzero(m.any(0)); x0, x1, y0, y1 = max(xs[0] - pad, 0), min(xs[-1] + 1 + pad, f.W), max(ys[0] - pad, 0), min(ys[-1] + 1 + pad, f.H); im = np.dstack([(spread(rgb, m) if bleed else rgb)[y0:y1, x0:x1], a[y0:y1, x0:x1] * 255])
    if scale != 1: im = cv2.resize(im, None, fx=scale, fy=scale, interpolation=cv2.INTER_AREA)
    out[name] = (im.astype(np.float32), [int(x0), int(y0), int(x1 - x0), int(y1 - y0)])
  room = np.zeros((f.H, f.W), np.float32); room[max(int(f.lash_top.min()) - int(10 * f.V), 0):int(f.lid_max) + 8, int(f.lid_x[0]) - 6:int(f.lid_x[-1]) + 7] = 1
  piece('lash', f.lash_paint, f.lash_cover); piece('fold', f.eyes[..., :3], f.fold); piece('low', f.low_colour, f.low); piece('brow', f.brow_colour, f.brow); piece('iris', f.iris_colour, f.shape, bleed=False); piece('light', np.full_like(f.own, 255), f.light)
  piece('shut', f.closed[..., :3], f.shut); piece('shutfold', f.closed[..., :3], f.shut_fold); piece('lip', f.lip_colour, f.lip); piece('white', f.white_colour, room, 0, .25, False); return out

def pack(parts, W=1024, gap=12):                     # all pieces on one picture
  order = sorted(parts, key=lambda k: -parts[k][0].shape[0]); x = y = gap; row = 0; at = {}
  for k in order:
    h, w = parts[k][0].shape[:2]
    if x + w + gap > W: x = gap; y += row + gap; row = 0
    at[k] = [x, y]; x += w + gap; row = max(row, h)
  im = np.zeros((int(np.ceil((y + row + gap) / 64) * 64), W, 4), np.float32)
  for k in order: h, w = parts[k][0].shape[:2]; x, y = at[k]; im[y:y + h, x:x + w] = parts[k][0]
  return im, at

def cut(who):
  f = read(who)
  for do in (find_lash, find_iris, paint_iris, paint_lights, find_lid, find_lower_lash, paint_lash, paint_brow, find_shut) if who not in DRAWN else (lambda f: drawn(f, DRAWN[who]),): do(f)
  find_lips(f)
  # Along the lid the places lie closer together at both corners, where it bends most.
  lid_x = [round(float(f.lid_x[0]), 1), round(float(f.lid_x[-1]), 1)]; lid_y = np.interp(f.lid_x[0] + (f.lid_x[-1] - f.lid_x[0]) * (1 - np.cos(np.pi * np.arange(N + 1) / N)) / 2, f.lid_x, f.lid); f.lid_max = lid_y.max(); parts = pieces(f); im, at = pack(parts)
  even_ = lambda v, n: soft(v, max(4, int(n * f.U))); open_x, (open_top, open_low) = even_x(f.lash_x, even_(f.lash_top, 16), even_(f.lash_low, 8)); shut_x, (shut_top, shut_low) = even_x(f.shut_x, even_(f.shut_top, 16), even_(f.shut_low, 8))
  centre = lambda a: np.array([(a * f.xx).sum(), (a * f.yy).sum()]) / max(a.sum(), 1e-6); tidy = lambda v: v.round(1).tolist(); rgb = lambda c: np.clip(c[::-1], 0, 255).round().astype(int).tolist()
  data = dict(made=f.made, size=[f.W, f.H], mid=f.mid, unit=[round(f.U, 4), round(f.V, 4)], lash=dict(open=dict(x=open_x, top=tidy(open_top), low=tidy(open_low)), shut=dict(x=shut_x, top=tidy(shut_top), low=tidy(shut_low))), lid=dict(x=lid_x, y=tidy(lid_y), soft=round(f.edge, 1)),
    iris=[round(float(f.cx), 1), round(float(f.cy), 1)], under=f.thrown, white=rgb(f.plain), rim=[*rgb(f.rim), f.rim_wide], slope=round(f.slope, 3), mouth=f.lips, fold=[round(float(v), 1) for v in centre(f.shut_fold) - centre(f.fold)] if f.moves else [0, round(float(np.mean(shut_top) - np.mean(open_top)) * .5, 1)])
  if f.lights:                                       # the largest light; other: how much nearer to the nose it is in the other eye, where it isn't the mirror image
    m = f.spot == max(f.lights, key=lambda t: t[5])[0]; r = float(thick(m).max()); gx, gy = centre(m.astype(np.float32)); data['light'] = [round(float(gx), 1), round(float(gy), 1), round(r, 1)]; k = int(r) + 4; X, Y = int(gx), int(gy); one = f.lo[Y - k:Y + k + 1, X - k:X + k + 1]; at0 = 2 * f.mid - 1 - f.cx - (f.cx - gx)
    off = {d: float(np.abs(f.lo[Y - k:Y + k + 1, int(round(at0 + d)) - k:int(round(at0 + d)) + k + 1] - one).mean()) for d in range(-60, 61)}; d = min(off, key=off.get); data['other'] = d if abs(d) > 2 and off[d] < .7 * off[0] else 0
  data['atlas'] = [im.shape[1], im.shape[0]]; data['pieces'] = {k: dict(at=[*at[k], parts[k][0].shape[1], parts[k][0].shape[0]], box=parts[k][1]) for k in parts}; return f, im, data

def look(f, im, folder):                             # the pieces, and the eye put together again: above the own one, in the middle this one, below what differs, three times as strong
  again = lin(f.behind)
  for a, c in ((f.low, f.low_colour), (f.lash_cover, f.lash_paint), (f.fold, f.eyes[..., :3]), (f.brow, f.brow_colour)): again = again * (1 - a[..., None]) + lin(c) * a[..., None]
  again = back8(again); s = np.s_[max((f.brow_at[2] if f.brow_at else int(f.lash_top.min() - 60 * f.V)) - 20, 0):int(f.lid_max + 80 * f.V), max(int(f.shut_x[0]) - 40, 0):int(f.mid)]; os.makedirs(folder, exist_ok=True); cv2.imwrite(f'{folder}/{f.who}-again.png', u8(np.vstack([f.own[s], again[s], np.repeat(np.abs(f.own - again).max(-1)[s][..., None] * 3, 3, 2)])))
  a = im[..., 3:] / 255; cv2.imwrite(f'{folder}/{f.who}-pieces.png', u8(im[..., :3] * a + np.array([200, 120, 200]) * (1 - a)))

if __name__ == '__main__':
  names = [a for a in sys.argv[1:] if a in WHO] or [*WHO]; folder = next((a for a in sys.argv[1:] if a not in WHO), None)
  for who in names:
    f, im, data = cut(who); os.makedirs(f'{SRC}/face/cut', exist_ok=True); json.dump(data, open(f'{SRC}/face/cut/{who}.json', 'w'), separators=(',', ':')); Image.fromarray(cv2.cvtColor(u8(im), cv2.COLOR_BGRA2RGBA)).save(f'{SRC}/face/cut/{who}.webp', quality=90, alpha_quality=100, exact=True, method=6)
    print(who, 'pieces', im.shape[1::-1], 'iris', 'an ellipse' if f.ellipse else 'its own shape', 'lights', len(f.lights), 'rim', f.rim_wide, 'shade of the lash', f.thrown)
    if folder: look(f, im, folder)
