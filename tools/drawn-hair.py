#!/usr/bin/env python3
"""Models the hairstyles made after the designs in nonemo's Modular Characters Asset Pack (CC0, src/maker/CREDITS.md), and packs them for the character creator.

  python3 tools/drawn-hair.py            all of them
  python3 tools/drawn-hair.py quiff      one

Writes src/maker/hair/<id>.json, and <id>.webp for what is made of locks. They sit on SKULL, which is their line in HEADS in src/maker/heads.js.
A lock is a path of points with a width and a thickness. A point is (round, up, lift): degrees round the head from the face, degrees up from the middle of the skull, metres off it; or a plain place (x, y, z).
Needs numpy, scikit-image and pillow.
"""
import base64, json, os, sys
import numpy as np
from PIL import Image, ImageFilter
OUT = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), 'src/maker/hair'); SKULL = {'chin': 1.3887, 'crown': 1.6293, 'half': .0927, 'back': -.1164, 'front': .1067}
MID = np.array([0, 1.522, -.005]); R = np.array([.0935, .108, .112]); b64 = lambda a: base64.b64encode(a.tobytes()).decode(); rnd = np.random.default_rng(7); smooth = lambda a, b, v: (lambda t: t * t * (3 - 2 * t))(np.clip((v - a) / (b - a), 0, 1))
def on(az, el, lift=0): a, e = np.radians(az), np.radians(el); d = np.array([np.sin(a) * np.cos(e), np.sin(e), np.cos(a) * np.cos(e)]); return MID + d * (R + lift)
# How far down the hair begins, round the head: forehead, temple, over the ear, nape.
def line(az): return np.interp(abs((az + 180) % 360 - 180), [0, 35, 55, 72, 100, 125, 150, 180], [35, 33, 26, 4, 4, -20, -38, -42])

lin = lambda h: np.array([int(h[q:q + 2], 16) / 255 for q in (0, 2, 4)]) ** 2.2

class Hair:
  def __init__(s): s.P, s.N, s.U, s.C, s.J, s.W, s.F, s.n = [], [], [], [], [], [], [], 0; s.bones = [{'name': 'head', 'parent': None, 'at': [0, 1.418, 0]}]
  def add(s, P, N, U, C, F, J=None, W=None): s.P.append(P); s.N.append(N); s.U.append(U); s.C.append(C); s.F.append(F + s.n); s.J.append(np.zeros((len(P), 4), int) if J is None else J); s.W.append(np.tile([1., 0, 0, 0], (len(P), 1)) if W is None else W); s.n += len(P)
  def chain(s, where, points):                       # what swings: bones from the first point to the last
    q0 = len(s.bones); n = sum(b['name'].endswith('_0') for b in s.bones)
    for q, p in enumerate(points[:-1]): s.bones.append({'name': f'sway{where}{n}_{q}', 'parent': f'sway{where}{n}_{q - 1}' if q else 'head', 'at': np.round(p, 5).tolist(), **({'tip': np.round(points[-1], 5).tolist()} if q == len(points) - 2 else {})})
    return list(range(q0, len(s.bones)))
  def cap(s, lift=.004, shade=.55, tone=lambda az, el: (1, 1, 1)):                  # what covers the scalp between the locks
    az, t = np.meshgrid(np.linspace(0, 360, 49), np.linspace(0, 1, 13)); el = np.array([line(a) for a in az[0]])[None] * (1 - t) + 90 * t; P = np.stack([on(a, e, lift - .012 * (k < .01)) for a, e, k in zip(az.ravel(), el.ravel(), t.ravel())]); N = (P - MID) / R ** 2; w = az.shape[1]
    i = np.arange(12)[:, None] * w + np.arange(w - 1); F = np.concatenate([np.stack([i, i + 1, i + w], -1).reshape(-1, 3), np.stack([i + 1, i + w + 1, i + w], -1).reshape(-1, 3)]); s.add(P, N, np.stack([(az.ravel() / 30) % 1 * .9 + .05, .3 + t.ravel() * .4], 1), shade * np.array([tone(a, e) for a, e in zip(az.ravel(), el.ravel())]), F)
  def lock(s, path, wide, thick, bones=None, steps=14, shade=1., up=None, sharp=1.6, blunt=.35, tone=(1, 1, 1), taper=.6):
    """bones: a chain it hangs on, from where it leaves the head. up: the way its flat side looks, if not away from the head. tone: a colour of its own, for hair in two colours. taper: 1 and more ends in a point, less in a round tip."""
    K = np.array([p if len(p) == 3 and abs(p[1]) < 3 and abs(p[0]) < 3 else on(*p) for p in path], float); K = np.vstack([2 * K[0] - K[1], K, 2 * K[-1] - K[-2]]); t = 1 - (1 - np.linspace(0, 1, steps)) ** 1.35; T = t * (len(path) - 1 - 1e-6); P = []          # closer together towards the tip
    for v in T: i = int(v); f = v - i; a, b, c, d = K[i:i + 4]; P.append(.5 * (2 * b + (c - a) * f + (2 * a - 5 * b + 4 * c - d) * f * f + (3 * b - a - 3 * c + d) * f ** 3))
    P = np.array(P); along = np.gradient(P, axis=0); along /= np.linalg.norm(along, axis=1, keepdims=True); out = np.tile(np.array(up, float), (steps, 1)) if up is not None else (P - [0, 0, MID[2]] - np.stack([np.zeros(steps), np.maximum(P[:, 1], MID[1] - .02).clip(None, MID[1]), np.zeros(steps)], 1)) / R ** 2 * [1, 1, 1]
    out[:, 1] *= P[:, 1] > MID[1] - .02; out -= (out * along).sum(1, keepdims=True) * along; out /= np.linalg.norm(out, axis=1, keepdims=True); side = np.cross(along, out); size = np.minimum(1, blunt + (1 - blunt) * smooth(0, .22, t)) * (1 - t ** (sharp * 2)) ** taper + .02
    ring = np.array([[-1, -.15], [-.62, .55], [0, 1], [.62, .55], [1, -.15], [0, -.5]]); norm = np.array([[-1, .1], [-.6, .8], [0, 1], [.6, .8], [1, .1], [0, -1]]); k = len(ring); w, h = (wide * size)[:, None, None], (thick * size ** .7)[:, None, None]
    V = P[:, None] + side[:, None] * ring[None, :, :1] * w / 2 + out[:, None] * ring[None, :, 1:] * h; N = side[:, None] * norm[None, :, :1] + out[:, None] * norm[None, :, 1:]; i = np.arange(steps - 1)[:, None] * k + np.arange(k); j = np.arange(steps - 1)[:, None] * k + (np.arange(k) + 1) % k
    F = np.concatenate([np.stack([i, j, i + k], -1).reshape(-1, 3), np.stack([j, j + k, i + k], -1).reshape(-1, 3)]); edge = np.array([.8, .95, 1.06, .95, .8, .55]); C = (shade * (.62 + .38 * smooth(0, .3, t)) * (1 + .1 * t))[:, None] * edge[None]; U = np.stack([np.tile((ring[:, 0] + 1) / 2 * .5 + rnd.random() * .45, (steps, 1)), np.tile(.04 + .92 * t[:, None], (1, k))], -1)
    J = W = None
    if bones: at = np.array([s.bones[b]['at'] for b in bones]); d = np.array([np.linalg.norm(at - p, axis=1).argmin() for p in P]); y = np.clip((at[0, 1] + .012 - P[:, 1]) / .03, 0, 1); J = np.zeros((steps, 4), int); W = np.zeros((steps, 4)); J[:, 0] = [bones[q] for q in d]; W[:, 0] = y; W[:, 1] = 1 - y; J, W = np.repeat(J, k, 0), np.repeat(W, k, 0)
    s.add(V.reshape(-1, 3), N.reshape(-1, 3), U.reshape(-1, 2), C.reshape(-1, 1) * np.array(tone), F, J, W)
  def save(s, id, colour, name='hair', map=True, ink=None, shine=.28, dark=0):
    P, N, U, C, J, W, F = (np.concatenate(x) for x in (s.P, s.N, s.U, s.C, s.J, s.W, s.F)); a, b, c = P[F].transpose(1, 0, 2); turned = (np.cross(b - a, c - a) * N[F].mean(1)).sum(1) < 0; F[turned] = F[turned][:, ::-1]; c = lin(colour)
    lo, hi = P.min(0), P.max(0); wt = np.round(W * 255).astype(int); wt[np.arange(len(wt)), wt.argmax(1)] += 255 - wt.sum(1); C = np.clip(C if map else C * c, 0, 1)
    part = {'name': name, **({'map': f'{id}.webp'} if map else {}), 'look': {'shade': [.8, .8, .84], 'edge': -.42, 'soft': .1, 'line': .0011, 'ink': int('%02x%02x%02x' % tuple((((c if ink is None else lin(ink)) * .2) ** (1 / 2.2) * 255).astype(int)), 16)}, 'lo': lo.tolist(), 'hi': hi.tolist(), 'pos': b64(np.round((P - lo) / (hi - lo) * 65535).astype('<u2')), 'nor': b64(np.round(N / np.maximum(np.linalg.norm(N, axis=1, keepdims=True), 1e-9) * 127).astype('i1')),
      'uv': b64(np.round(np.clip(U, 0, 1) * 65535).astype('<u2')), 'col': b64(np.round(np.sqrt(C) * 255).astype('u1')), 'joint': b64(J.astype('u1')), 'weight': b64(wt.astype('u1')), 'idx': b64(F.astype('<u2'))}
    json.dump({'bones': s.bones, 'parts': [part]}, open(f'{OUT}/{id}.json', 'w'), separators=(',', ':')); print(id, len(P), len(F), os.path.getsize(f'{OUT}/{id}.json'), [b['name'] for b in s.bones])
    if map:                                          # fine strands along the locks, a soft light across them
      w, h = 256, 512; g = np.random.default_rng(3).random((1, w)); g = sum(np.asarray(Image.fromarray(g.astype('f4')).resize((max(4, w // d), 1), Image.BOX).resize((w, 1), Image.BICUBIC)) for d in (2, 6, 18)) / 3; g = (g - g.mean()) / g.std(); v = np.linspace(0, 1, h)[:, None]
      k = np.clip(1 + g * .1 + shine * np.exp(-((v - .34 - g * .02) / .06) ** 2) - dark * smooth(.55, 1, v), .5, 1.6 + shine); Image.fromarray((np.clip((k[..., None] * c) ** (1 / 2.2), 0, 1) * 255).round().astype('u1')).save(f'{OUT}/{id}.webp', quality=82, method=6)

def curls():
  """A round cloud of curls: a few large lobes, as in the drawing, with small curls all over them."""
  from skimage.measure import marching_cubes
  big = [((0, 80, .014), .078), ((58, 48, .024), .066), ((-58, 48, .024), .066), ((92, 12, .046), .066), ((-92, 12, .046), .066), ((108, -14, .036), .054), ((-108, -14, .036), .054), ((180, 45, .03), .075), ((138, 2, .036), .072), ((-138, 2, .036), .072), ((180, -14, .026), .068), ((160, -36, .012), .05), ((-160, -36, .012), .05), ((120, 40, .022), .07), ((-120, 40, .022), .07), ((0, 58, .012), .062), ((78, 34, .03), .062), ((-78, 34, .03), .062), ((0, 46, .012), .038), ((22, 42, .012), .036), ((-22, 42, .012), .036), ((44, 34, .014), .034), ((-44, 34, .014), .034), ((64, 20, .018), .032), ((-64, 20, .018), .032)]
  C = np.array([on(*p) for p, _ in big]); r = np.array([v for _, v in big]); balls = []
  for c, q in zip(C, r):                             # small curls on the outside of every lobe
    n = int(q ** 2 * 17000); i = np.arange(n) + .5; h = 1 - 2 * i / n; a = np.pi * (1 + 5 ** .5) * i; d = np.stack([np.sqrt(1 - h * h) * np.cos(a), h, np.sqrt(1 - h * h) * np.sin(a)], 1); p = c + d * q * .93
    keep = (np.linalg.norm(p[:, None] - C, axis=2) / r).min(1) > .9; p = p[keep]; e = (p - MID) / R; az, el = np.degrees(np.arctan2(e[:, 0], e[:, 2])), np.degrees(np.arctan2(e[:, 1], np.hypot(e[:, 0], e[:, 2]))); fine = [el_ > line(a_) - (2 if abs(a_) < 60 else 26) for a_, el_ in zip(az, el)]; balls += [(x, rnd.uniform(.0125, .0185)) for x in p[fine]]
  B = np.array([b for b, _ in balls]); br = np.array([q for _, q in balls]); step = .007; lo, hi = np.minimum(B.min(0), C.min(0)) - .05, np.maximum(B.max(0), C.max(0)) + .05; n = np.ceil((hi - lo) / step).astype(int); G = np.stack(np.meshgrid(*[lo[a] + np.arange(n[a]) * step for a in range(3)], indexing='ij'), -1); D = np.full(G.shape[:3], .1); K = .0035
  for c, q in [*zip(C, r * .93), *zip(B, br)]:       # one skin round all of them, with creases between
    i0 = np.maximum(0, ((c - q - .02 - lo) / step).astype(int)); i1 = np.ceil((c + q + .02 - lo) / step).astype(int) + 1; box = tuple(slice(a, b) for a, b in zip(i0, i1)); d = np.linalg.norm(G[box] - c, axis=-1) - q; e = D[box]; h = np.maximum(K - np.abs(e - d), 0) / K; D[box] = np.minimum(e, d) - h * h * K / 4
  az, el = np.degrees(np.arctan2((G[..., 0] - MID[0]) / R[0], (G[..., 2] - MID[2]) / R[2])), np.degrees(np.arctan2((G[..., 1] - MID[1]) / R[1], np.hypot(G[..., 0] / R[0], (G[..., 2] - MID[2]) / R[2])))
  V, F, _, _ = marching_cubes(D, 0); near = np.linalg.norm(V * step + lo - MID, axis=1); V = V * step + lo; core = np.linalg.norm((V - MID) / (R * .9), axis=1) > 1; F = F[core[F].any(1)]; use, F = np.unique(F, return_inverse=True); V = V[use]; F = F.reshape(-1, 3)
  g = np.stack(np.gradient(D), -1); i = np.clip(np.round((V - lo) / step).astype(int), 0, n - 1); N = g[tuple(i.T)]; N /= np.linalg.norm(N, axis=1, keepdims=True); d = np.linalg.norm(V[:, None] - B[None], axis=2) if len(V) * len(B) < 4e7 else np.concatenate([np.linalg.norm(v[:, None] - B[None], axis=2) for v in np.array_split(V, 8)])
  two = np.sort(d - br, axis=1)[:, :2]; crease = smooth(0, .009, two[:, 1] - two[:, 0]); s = Hair(); s.add(V, N, np.zeros((len(V), 2)), np.repeat((.5 + .55 * crease)[:, None], 3, 1), F); s.save('curls', 'b5522f', map=False)

def quiff():
  """Short at the sides, a flat top that stands up in front and leans over to one side."""
  s = Hair(); s.cap(.004, .5)
  for row, (e0, e1) in enumerate([(-4, -1), (22, .5), (46, 1)]):
    for az in np.arange(58, 303, 12.5) + row * 5: low = line(az); top = max(low + 18, e0 + 30); end = max(low - 3, e0 - 8); s.lock([(az, top, .003), (az, (top + end) / 2, .011), (az, end, .004)], .036, .008, steps=7, shade=.86 + .04 * row, sharp=1.1)
  top = MID[1] + R[1] + .016
  for j, z in enumerate(np.linspace(-.075, .075, 7)):          # the flat top, from behind to the front, combed across
    for x in np.linspace(-.078, .066, 7): lean = .02 + .016 * j / 6; y = top + .012 * j / 6 + .006 * rnd.random(); az0 = np.degrees(np.arctan2(x / R[0], z / R[2])); foot = MID + np.array([x * .92, R[1] * np.sqrt(max(.12, 1 - (x / .108) ** 2 - (z / .122) ** 2)) - .012, z + .005]); s.lock([tuple(foot), (foot[0] + .004, (foot[1] + y) / 2 + .008, foot[2] + .006), (foot[0] + lean * .8, y, foot[2] + .004), (foot[0] + lean + .03, y - .002, foot[2] - .008)], .046, .016, steps=9, up=(-.35, .75, .55 if z > 0 else -.55), shade=.95 + .08 * rnd.random(), sharp=1.3, blunt=.7)
  for i, az in enumerate(np.linspace(-50, 54, 9)): a = on(az, line(az) + 1, .0); y = top + .014 + .004 * np.sin(i * 2); s.lock([tuple(a), (a[0] * 1.02 + .002, (a[1] + y) / 2, a[2] + .017), (a[0] + .016, y, a[2] + .012), (a[0] + .046 + .006 * (i % 2), y + .002, a[2] - .012)], .05, .015, steps=10, up=(.0, .25, 1), shade=1.04, sharp=1.2, blunt=.75)
  s.save('quiff', '2b2526')

def waves():
  """Long, parted at one side, turned outwards beside the cheeks and again at the ends."""
  s = Hair(); s.cap(.004, .5); part = 20
  behind = [s.chain('B', [on(a, -28, .012), np.array([np.sin(np.radians(a)) * .104, 1.40, -.012 + np.cos(np.radians(a)) * .118]), np.array([np.sin(np.radians(a)) * .118, 1.32, -.02 + np.cos(np.radians(a)) * .12]), np.array([np.sin(np.radians(a)) * .15, 1.255, -.02 + np.cos(np.radians(a)) * .15])]) for a in (130, 160, 180, 200, 230)]
  for ring, (lift, w, sh) in enumerate([(.012, .05, .8), (.022, .056, 1)]):
    for i, a in enumerate(np.linspace(104, 256, 13) + ring * 5):
      c = behind[int(np.argmin([abs(a - q) for q in (130, 160, 180, 200, 230)]))]; r = np.radians(a); o = np.array([np.sin(r), 0, np.cos(r)]); y = 1.262 + .02 * np.sin(i * 1.7) + .016 * ring; at = lambda k, y, z=-.012: tuple(np.array([0, y, z]) + o * [k * .94, 0, k * 1.02])
      s.lock([(part + np.sign(180 - a) * 4 if ring else a, 82 if ring else 60, .006), (a, 48, lift), (a, 5, lift + .004), at(.112 + lift * .5, 1.42), at(.112 + lift * .4, 1.34), at(.135 + lift, y + .008), at(.168 + lift, y + .014)], w * (1 + .15 * (i % 2)), .013, c, steps=24, shade=sh, sharp=.8)
  for sd in (1, -1):                                 # the hair beside the face, turned out at the cheek
    c = s.chain('S', [on(sd * 78, -2, .02), np.array([sd * .118, 1.44, .02]), np.array([sd * .125, 1.36, .025]), np.array([sd * .15, 1.30, .03])])
    for i, (a, y) in enumerate([(66, 1.352), (80, 1.335), (94, 1.322)]): x = .108 + .006 * i; z = .048 - .03 * i; s.lock([(part, 84, .006), (sd * a, 50, .014), (sd * (a + 3), 8, .02), (sd * x, 1.44, z), (sd * (x + .004), y + .034, z), (sd * (x + .028), y, z + .006), (sd * (x + .056), y + .012, z + .008)], .042, .012, c, steps=24, sharp=.8)
    for i in range(6): s.lock([(part, 88 - 3 * i, .006), (part + sd * (13 - 1.2 * i), 43 + 6.5 * i, .017), (sd * (38 + 2.5 * i) + part * .35, 19 + 6.5 * i, .023), (sd * (70 + 3 * i), -1 + 4 * i, .024), (sd * (.121 + .0015 * i), 1.476 + .012 * i - .02 * (i % 2), .046 - .012 * i), (sd * (.137 + .002 * i), 1.452 + .012 * i - .02 * (i % 2), .046 - .013 * i), (sd * (.163 + .002 * i), 1.458 + .013 * i - .02 * (i % 2), .044 - .015 * i)], .05, .012, steps=24, shade=1.05, sharp=.8)
  s.save('waves', 'dcb878')

def shino():
  """Long and straight: an even fringe, a blunt lock beside each cheek, the rest down the back and wider towards the ends."""
  s = Hair(); s.cap(.004, .5); r = np.random.default_rng(5); fall = lambda a, y, r: (np.sin(np.radians(a)) * r * 1.02, y, -.012 + np.cos(np.radians(a)) * r)
  behind = [(a, s.chain('B', [on(a, -28, .012), np.array(fall(a, 1.39, .122)), np.array(fall(a, 1.30, .130)), np.array(fall(a, 1.20, .135)), np.array(fall(a, 1.10, .136))])) for a in (128, 154, 180, 206, 232)]
  for ring, (lift, w, sh) in enumerate([(.010, .048, .74), (.020, .052, 1)]):
    for i, a in enumerate(np.linspace(98, 262, 15) + ring * 5.8):
      c = min(behind, key=lambda b: abs(b[0] - a))[1]; y = 1.075 + .045 * abs(a - 180) / 80 + .012 * ring + r.uniform(-.018, .018); s.lock([(a, 86, .020), (a, 48, lift + .004), (a, 5, lift + .006), fall(a, 1.43, .121 + lift * .6), fall(a, 1.32, .130 + lift * .6), fall(a, 1.21, .136 + lift * .6), fall(a, y, .134 + lift * .4)], w, .010, c, steps=24, shade=sh * r.uniform(.84, 1.08), sharp=1.5)
  for sd in (1, -1):                                 # beside the cheek, cut straight at the jaw; behind it long locks over the shoulder
    for i, (a, y) in enumerate([(54, 1.412), (64, 1.406)]): s.lock([(sd * 20, 84, .021), (sd * a, 50, .021), (sd * (a + 3), 10, .021), (sd * (.100 + .006 * i), 1.47, .056 - .02 * i), (sd * (.096 + .008 * i), y, .053 - .02 * i)], .036, .011, steps=20, shade=1.0 + .06 * i, sharp=3)
    c = s.chain('S', [on(sd * 88, -2, .018), np.array([sd * .112, 1.42, .008]), np.array([sd * .118, 1.33, .012]), np.array([sd * .121, 1.24, .016])])
    for i, a in enumerate([74, 84, 94, 104]): z = on(a, 6, .02)[2]; s.lock([(sd * 30, 85, .020), (sd * a, 48, .021), (sd * a, 6, .024), (sd * .116, 1.43, z), (sd * .119, 1.34, z * .8 + .002), (sd * .121, 1.25 - .022 * i, z * .6 + .006)], .044, .011, c, steps=24, shade=(.92, 1.02, .9, .98)[i], sharp=1.6)
  for a in np.arange(60, 301, 20): s.lock([(a, 88, .024), (a, 70, .024), (a, 40, .021)], .054, .010, steps=10, shade=r.uniform(.92, 1.04), sharp=1.6)        # round at the crown
  for ring in (0, 1):                                # the fringe
    for i, a in enumerate(np.linspace(-48, 48, 9)[:9 - ring] + ring * 6): e = 4 + 3.5 * (i % 3 == ring) + r.uniform(-.7, .9); s.lock([(a * .35, 86, .023), (a * .8, 60, .023 + .002 * ring), (a, 26, .021 + .002 * ring), (a + r.uniform(-1.5, 1.5), e, .016 + .002 * ring)], r.uniform(.031, .041), .010, steps=14, shade=r.uniform(.9, 1.08), sharp=2.6)
  s.save('shino', '262d47', shine=.75, dark=.22)

def duo():
  """Short: a loose, light mop of pointed locks that leans to one side, and dark violet where it is cut close underneath."""
  top, low = lin('efc2a6'), lin('6d47a8'); s = Hair(); s.cap(.004, .62, lambda a, e: low if e < 14 and abs((a + 180) % 360 - 180) > 108 else top); r = np.random.default_rng(11)
  for row, (e0, e1) in enumerate([(-36, -60), (-14, -40), (6, -14)]):          # underneath, close to the head
    for i, a in enumerate(np.linspace(116, 244, 13) + (row - 1) * 3): s.lock([(a, e0 + 24, .004), (a, e0 + 8, .010 + .003 * row), (a + 3 * (-1) ** i, max(e1 - 4 * (i % 2), line(a) - 11), .003 + .003 * row)], .04, .007, steps=8, shade=.85 + .08 * row, sharp=1, tone=low, taper=1)
  for row, (start, mid, end, lift, n) in enumerate([(56, 26, -8, .020, 15), (72, 44, 10, .028, 13), (86, 62, 30, .035, 11)]):      # over it, from the crown outwards, the points standing off
    for i, a in enumerate(np.linspace(68, 292, n) + row * 7 + r.uniform(-5, 5, n)): d = r.uniform(-12, 12); s.lock([(a - 6, start, .010), (a, mid, lift), (a + d * .5, (mid + end) / 2 - 3, lift + .006), (a + d, end - 6 + r.uniform(-9, 9), lift + r.uniform(.010, .026))], .07 + r.uniform(-.008, .01), .016, steps=13, shade=.86 + .06 * row + r.uniform(-.03, .05), sharp=.85, tone=top, taper=1.15)
  for sd in (1, -1):                                 # in front of the ear
    for i, a in enumerate((60, 70, 80, 90)): s.lock([(sd * a, 50, .014), (sd * a, 20, .019), (sd * (a - 1), 0, .016), (sd * (a - 4), (-22, -24, -20, -10)[i], .008 + .003 * i)], .052, .011, steps=12, shade=.94, sharp=.85, tone=top, taper=1.15)
  # the fringe: a parting on one side, locks of different lengths between the eyes and over the temples
  for i, (a, w, end, turn) in enumerate([(-66, .054, -17, 5), (-50, .064, -6, -6), (-33, .068, -5, 6), (-17, .060, -8, 7), (-2, .066, -6, 8), (15, .058, 3, 9), (32, .064, -4, 10), (48, .064, -7, 8), (63, .054, -18, 4)]): s.lock([(26, 78, .016), (a * .62 + 12, 57, .030), (a, 30, .032), (a - turn * .4, 14, .027), (a - turn, end, .018)], w, .014, steps=15, shade=.95 + .08 * (i % 2), sharp=.85, tone=top, taper=1.15)
  for i, (a, end) in enumerate([(-42, 6), (-9, 4), (24, 8), (55, 2)]): s.lock([(26, 80, .022), (a * .6 + 12, 60, .037), (a, 34, .039), (a - 7, end, .034)], .05, .013, steps=13, shade=1.06, sharp=.85, tone=top, taper=1.15)
  for a, e, h in ((10, 52, .044), (60, 46, .043), (130, 44, .044), (200, 46, .043), (290, 48, .042)): s.lock([(26, 84, .024), (a - 14, 80, .036), (a, 68, h * .85), (a + 12, e, h * .95)], .050, .013, steps=11, shade=1.04, sharp=.85, tone=top, taper=1.15)        # loose on the crown
  s.save('duo', 'f4f4f4', ink='b98a74')

if __name__ == '__main__':
  for n in sys.argv[1:] or ['shino', 'duo', 'curls', 'quiff', 'waves']: globals()[n]()
