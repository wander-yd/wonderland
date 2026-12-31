# python3 tools/folds.py <who> <figure.json> ... : writes src/finish/<who>.json, how open to the light each point of a figure is, one byte a point.
# Looks 7 cm around every point, so it finds folds, collars and the shade under a fringe. Needs numpy, trimesh and embreex.
import base64, json, subprocess, sys, numpy as np, trimesh
from trimesh.ray.ray_pyembree import RayMeshIntersector
REACH, RAYS, SKIP = 0.07, 192, {'flat', 'stroke', 'badge', 'button', 'net', 'fold', 'glow'}
who, home = sys.argv[1], {'daisy': 'daisy-home', 'daisy-new': 'daisy-home'}
WANT = set(json.loads(subprocess.check_output(['node', '-e', f"import('./src/{home.get(who, who)}/measures.js').then(m => console.log(JSON.stringify(Object.keys(m.default.finish))))"])))      # the parts that have a finish
get = lambda p, k, t: np.frombuffer(base64.b64decode(p[k]), t)
parts = [p for f in sys.argv[2:] for p in json.load(open(f))['parts']]
# A head that is being tried (src/people/newer.js) comes first and takes the place of the old one; only its own parts are written.
head = {p['name'] for p in json.load(open(sys.argv[2]))['parts']} if sys.argv[2].endswith('head.json') else None; first = len(json.load(open(sys.argv[2]))['parts'])
if head: parts = parts[:first] + [p for p in parts[first:] if p['name'] not in head]
mesh, at = [], 0
for p in parts:
    v = np.array(p['lo']) + get(p, 'pos', np.uint16).reshape(-1, 3) / 65535 * (np.array(p['hi']) - np.array(p['lo']))
    i = get(p, 'idx', np.uint16 if len(v) < 65536 else np.uint32).reshape(-1, 3); n = get(p, 'nor', np.int8).reshape(-1, 3) / 127.0
    mesh.append((p['name'], v, i, n / np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-6)))
solid = [m for m in mesh if m[0] not in SKIP]; V, F = [], []
for _, v, i, _ in solid: F.append(i.astype(np.int64) + at); V.append(v); at += len(v)
ray = RayMeshIntersector(trimesh.Trimesh(np.vstack(V), np.vstack(F), process=False))
k = np.arange(RAYS) + 0.5; r, a = np.sqrt(k / RAYS), k * np.pi * (3 - 5 ** 0.5); ball = np.c_[r * np.cos(a), r * np.sin(a), np.sqrt(1 - k / RAYS)]
out = []
for name, v, i, n in solid:
    if name not in WANT or head and name not in head: continue
    s = np.where(n[:, 2:] >= 0, 1.0, -1.0); q = -1 / (s + n[:, 2:]); b = n[:, :1] * n[:, 1:2] * q
    t1 = np.c_[1 + s * n[:, :1] ** 2 * q, s * b, -s * n[:, :1]]; t2 = np.c_[b, s + n[:, 1:2] ** 2 * q, -n[:, 1:2]]
    dirs = (ball[None, :, :1] * t1[:, None] + ball[None, :, 1:2] * t2[:, None] + ball[None, :, 2:] * n[:, None]).reshape(-1, 3)
    start = np.repeat(v + n * 0.0015, RAYS, 0); hit, of, _ = ray.intersects_location(start, dirs, multiple_hits=False)
    far = np.linalg.norm(hit - start[of], axis=1); shut = np.zeros(len(start)); shut[of] = np.clip(1 - far / REACH, 0, 1) ** 0.5
    o = 1 - shut.reshape(-1, RAYS).mean(1)
    # Points of one place in several triangles agree, and neighbours are evened out a little.
    for _ in range(2):
        e = np.vstack([i[:, [0, 1]], i[:, [1, 2]], i[:, [2, 0]]]); w = np.ones(len(o)); u = o.copy(); np.add.at(u, e[:, 0], o[e[:, 1]]); np.add.at(u, e[:, 1], o[e[:, 0]]); np.add.at(w, e[:, 0], 1); np.add.at(w, e[:, 1], 1); o = u / w
    out.append({'name': name, 'open': base64.b64encode((np.round(o * 32) * 8).clip(0, 255).astype(np.uint8).tobytes()).decode()}); print(name, len(o), np.percentile(o, [5, 25, 50, 75, 95]).round(2))
json.dump({'parts': out}, open(f'src/finish/{who}.json', 'w'), separators=(',', ':'))
