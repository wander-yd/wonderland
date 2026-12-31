#!/usr/bin/env python3
"""Takes the painted faces apart, so that the character creator can put anyone's eyes and mouth on anyone's face.

  python3 tools/face-layers.py            all faces
  python3 tools/face-layers.py lotus      one

For each face: src/maker/faces/<id>/{blank,eyes,shut,mouth}.webp, on the canvas of its face.webp. blank has no eyes, brows and mouth; the others are transparent around them.
src/maker/faces.js gets where they are. Whoever draws a face can also bring the four pictures themselves: put them in faces/<id>/ as PNG and list the id in READY. bare, if there is one, is blank without the shadow of their own hair, for when it is worn with other hair. brow, if there is one, are brows that lie on their own hair (Coco): painted only where that hair isn't worn.
A face that is white, to be coloured by the skin, comes as its drawing (SVG) in SOURCES. Needs numpy and pillow; the drawings need node with playwright.
"""
import base64, json, os, re, subprocess, sys
import numpy as np
from PIL import Image, ImageDraw, ImageFilter
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); OUT = f'{ROOT}/src/maker/faces'
# model, folder of the pictures, closed eyes; boxes as shares of the width: left eye with its brow, right eye, mouth.
FACES = {
  'wander': ('wander/wander', 'wander/face.webp', 'wander/shut.webp', [(.05, .315, .435, .615), (.55, .315, .945, .615), (.40, .89, .59, 1.0)]),
  'lotus': ('lotus/six/her', 'lotus/face.webp', 'lotus/shut.webp', [(.09, .34, .40, .70), (.60, .34, .91, .70), (.42, .83, .58, .94)]),
  'daisy': ('daisy-home/base', None, None, None),
  'daisy-new': ('daisy-new/head', None, None, None),
  'metachan': ('metachan/base', 'metachan/face.webp', 'metachan/shut.webp', [(.10, .40, .43, .73), (.56, .40, .90, .73), (.41, .87, .59, .96)]),
  'coco': ('coco/base', None, None, None),
}
SOURCES = {k: f'/mnt/project-files/humanoid-base/faces/{k}' for k in 'abc'}; READY = {'daisy': '/mnt/project-files/daisy-model/face-layers', 'daisy-new': '/mnt/project-files/daisy-model/face-layers-new', 'coco': '/mnt/project-files/coco/face-layers'}

# How far each eye is from the middle.
def beside(a, mid): d = np.abs(np.arange(a.shape[1]) - mid); return round(float((a.sum(0) * d).sum() / a.sum()), 1)
def grown(m, n): return np.asarray(Image.fromarray((m * 255).astype('u1')).filter(ImageFilter.MaxFilter(2 * n + 1))) > 127
def shrunk(m, n): return ~grown(~m, n)
def filled(m):                                       # holes closed: what cannot be reached from the edge is inside
  p = Image.new('L', (m.shape[1] + 2, m.shape[0] + 2)); p.paste(Image.fromarray((m * 255).astype('u1')), (1, 1)); ImageDraw.floodfill(p, (0, 0), 128); return np.asarray(p)[1:-1, 1:-1] != 128
def biggest(m):
  p = Image.fromarray((m * 255).astype('u1')); best, out = 0, m & False; q = np.asarray(p)
  while (q == 255).any():
    y, x = np.argwhere(q == 255)[0]; ImageDraw.floodfill(p, (int(x), int(y)), 90); q = np.asarray(p); part = q == 90
    if part.sum() > best: best, out = part.sum(), part.copy()
    p.paste(0, mask=Image.fromarray((part * 255).astype('u1'))); q = np.asarray(p)
  return out
def smoothed(img, hole):                             # what the skin would be under the hole: from coarse to fine
  c, w = img * ~hole[..., None], (~hole).astype(float); levels = [(c, w)]
  while min(w.shape) > 2:
    pad = [(0, w.shape[0] % 2), (0, w.shape[1] % 2)]; w2, c2 = np.pad(w, pad), np.pad(c, pad + [(0, 0)]); f = lambda a: a[::2, ::2] + a[1::2, ::2] + a[::2, 1::2] + a[1::2, 1::2]; c, w = f(c2), f(w2); k = np.maximum(w, 1); c, w = c / k[..., None], w / k; levels.append((c, w))
  c, w = levels[-1]; full = c / np.maximum(w, 1e-6)[..., None]
  for c, w in levels[-2::-1]:
    big = np.stack([np.asarray(Image.fromarray(full[..., a].astype('f4')).resize((full.shape[1] * 2, full.shape[0] * 2), Image.BILINEAR)) for a in range(3)], -1)[:w.shape[0], :w.shape[1]]; full = c + big * (1 - np.minimum(w, 1))[..., None]
  return full
def lift(img, box, solid):
  """The drawing in a box: its colours and how much it covers, and the skin without it."""
  W = img.shape[1]; x0, y0, x1, y1 = (round(v * W) for v in box); y1 = min(y1, img.shape[0]); a = img[y0:y1, x0:x1]; near = np.zeros(a.shape[:2], bool)
  for d in (2, 4):
    for ax in (0, 1): s = np.abs(np.roll(a, d, ax) - a).max(-1); near |= (s > .035) & (np.arange(a.shape[ax]) >= d).reshape((-1, 1) if ax == 0 else (1, -1))
  hole = filled(grown(near, 4)); hole[[0, -1]] = hole[:, [0, -1]] = False; skin = smoothed(a, hole); d = a - skin; cover = np.where(d < 0, -d / np.maximum(skin, .02), d / np.maximum(1 - skin, .02)).max(-1); cover = np.where(hole, np.clip((cover - .02) / .98, 0, 1), 0); eye = None
  if solid:
    eye = biggest(shrunk(filled(grown((np.abs(d).max(-1) > .045) & hole, 3)), 3)); soft = np.asarray(Image.fromarray((shrunk(eye, 1) * 255).astype('u1')).filter(ImageFilter.GaussianBlur(.8))) / 255; cover = np.maximum(cover, soft)
  rgb = np.clip(skin + d / np.maximum(cover, 1e-3)[..., None], 0, 1); out = np.zeros(img.shape[:2] + (4,)); out[y0:y1, x0:x1] = np.dstack([rgb, cover]); blank = img.copy(); blank[y0:y1, x0:x1] = np.where(hole[..., None], skin, a)
  where = np.argwhere((eye if solid else cover > .3)); return out, blank, (where.min(0) + where.max(0)) / 2 + [y0, x0]
def save(a, path): os.makedirs(os.path.dirname(path), exist_ok=True); Image.fromarray(np.round(np.clip(a, 0, 1) * 255).astype('u1')).save(path, quality=92, method=6, exact=False)
def drawing(folder, name, keep):
  s = re.sub(r'<metadata>.*?</metadata>', '', open(f'{folder}/{name}.svg').read(), flags=re.S); part = {'eyes': 'eye|crease|brow|lash|lid', 'mouth': 'mouth|lip', 'blank': 'nose|skin'}; drop = '|'.join(v for k, v in part.items() if k != keep)
  s = re.sub(r'<(clipPath|g) id="(?:c|eye|iris)\w*-?\w*".*?</g>(?=\s*\n)', '', s) if keep != 'eyes' else s; s = re.sub(rf'<(?:path|rect|ellipse) id="(?:{drop})[^"]*"[^>]*/>', '', s)
  if keep == 'eyes': s = s.replace('fill="#fff"/><g clip', 'fill="#f3efee"/><g clip')
  svg = f'/tmp/face-layer.svg'; open(svg, 'w').write(s); js = "const{chromium}=require('playwright');(async()=>{const b=await chromium.launch(),p=await b.newPage({viewport:{width:1024,height:1024}});await p.setContent('<style>body{margin:0}</style>'+require('fs').readFileSync('/tmp/face-layer.svg','utf8'));await p.screenshot({path:'/tmp/face-layer.png',omitBackground:true});await b.close()})()"; subprocess.run(['node', '-e', js], check=True)
  return np.asarray(Image.open('/tmp/face-layer.png').convert('RGBA')) / 255
def scale(model, size, eyes, mouth):                 # how many points of the picture a metre of the face takes, around eyes and mouth
  d = json.load(open(f'{ROOT}/src/{model}.json')); p = next(p for p in d['parts'] if p['name'] == 'face'); r = lambda s, t: np.frombuffer(base64.b64decode(s), t); lo, hi = np.array(p['lo']), np.array(p['hi'])
  P = lo + r(p['pos'], '<u2').reshape(-1, 3) / 65535 * (hi - lo); U = r(p['uv'], '<u2').reshape(-1, 2) / 65535 * size; m = (P[:, 2] > .03) & (U[:, 1] > eyes[0] - size[0] * .1) & (U[:, 1] < mouth[0] + size[0] * .03) & (np.abs(U[:, 0] / size[0] - .5) < .36)
  fit = np.linalg.lstsq(np.c_[P[m][:, :2], np.ones(m.sum())], U[m], rcond=None)[0]; return fit[0, 0], -fit[1, 1], fit[2, 0]
def main(only):
  path = f'{ROOT}/src/maker/faces.js'; known = json.loads(re.search(r'= (\{.*\});', open(path).read(), re.S)[1]) if os.path.exists(path) else {}
  for k in only or [*FACES, *SOURCES]:
    if k in SOURCES:
      model, f = f'bases/{k}/base', SOURCES[k]; layers = {'blank': drawing(f, 'face', 'blank')[..., :3], 'eyes': drawing(f, 'face', 'eyes'), 'shut': drawing(f, 'face-shut', 'eyes'), 'mouth': drawing(f, 'face', 'mouth')}
      mid = lambda a, lo=0: (lambda w: (w.min(0) + w.max(0)) / 2)(np.argwhere(a[..., 3] > .3)); s = open(f'{f}/face.svg').read(); eyes = np.array([float(re.search(r'id="iris-right"><ellipse cx="[\d.]+" cy="([\d.]+)"', s)[1]), 512]); mouth = mid(layers['mouth'])
    elif k in READY: 
      model, f = FACES[k][0], READY[k]; layers = {n: np.asarray(Image.open(f'{f}/{n}.png').convert('RGBA')) / 255 for n in ('blank', 'eyes', 'shut', 'mouth')}; blank = layers['blank'] = layers['blank'][..., :3]; a = layers['eyes']
      iris = np.argwhere(biggest(shrunk(filled(a[..., 3] > .9), 5))); eyes = (iris.min(0) + iris.max(0)) / 2; lips = np.argwhere(layers['mouth'][..., 3] > .3); mouth = (lips.min(0) + lips.max(0)) / 2
      skin = blank[-1, 0]; dark = blank[int(blank.shape[0] * .35), int(blank.shape[1] * .3)]; shade = grown(np.abs(blank - dark).sum(-1) < np.abs(blank - skin).sum(-1) * 1.6, 5); shade[int(eyes[0]) + blank.shape[0] // 9:] = False; bare = blank.copy(); bare[shade] = skin
      if os.path.exists(f'{f}/brow.png'): layers['brow'] = np.asarray(Image.open(f'{f}/brow.png').convert('RGBA')) / 255
      else: layers['bare'] = bare        # without the shadow of her own hair, for other hair
    else:
      model, face, shut, boxes = FACES[k]; img, img2 = (np.asarray(Image.open(f'{ROOT}/src/{f}').convert('RGB')) / 255 for f in (face, shut)); blank, open_, closed = img, np.zeros(img.shape[:2] + (4,)), np.zeros(img.shape[:2] + (4,)); at = []
      for b in boxes[:2]: o, blank, c = lift(blank, b, True); open_ = np.where(o[..., 3:] > 0, o, open_); at.append(c); o, _, _ = lift(img2, b, False); closed = np.where(o[..., 3:] > 0, o, closed)
      lips, blank, mouth = lift(blank, boxes[2], False); eyes = np.mean(at, 0); layers = {'blank': blank, 'eyes': open_, 'shut': closed, 'mouth': lips}
    h, w = layers['blank'].shape[:2]; px, py, x0 = scale(model, np.array([w, h]), eyes, mouth); known[k] = {'w': w, 'h': h, 'mid': round(float(x0), 1), 'eyes': round(float(eyes[0]), 1), 'mouth': round(float(mouth[0]), 1), 'side': beside(layers['eyes'][..., 3], x0), 'across': round(float(px)), 'down': round(float(py)), **{n: True for n in ('bare', 'brow') if n in layers}}
    for n, a in layers.items(): save(a, f'{OUT}/{k}/{n}.webp')
    print(k, known[k])
  open(path, 'w').write('// Where the eyes and the mouth are in each face\'s pictures (src/maker/faces), in points, and how many points a metre of the face takes. Written by tools/face-layers.py.\nexport const PAINTED = ' + json.dumps(known, indent=2).replace('\n    ', ' ').replace('\n  }', ' }') + ';\n')
main(sys.argv[1:])
