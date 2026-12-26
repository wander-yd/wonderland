#!/usr/bin/env python3
"""Takes the hair off a VRoid model (.vrm, version 0) and packs it for the character creator.

  python3 tools/vroid-hair.py model.vrm shino [--colour 30304a] [--skip HAIR_02] [--under 1.7] [--two]

Writes src/maker/hair/<id>.json and <id>.webp and prints the skull it sat on, for HEADS in src/maker/heads.js.
Long strands keep up to four bones each and swing: sway<where><number>_<bone>, where B is behind, S at the side. What is short stays with the head.
--skip leaves a material out, --under every strand that begins above that height, such as cat ears. --two keeps the colour of each material in the points instead of the picture, so that both can be dyed apart.
Read the licence inside the file first, and write the source down in src/maker/CREDITS.md. Needs numpy and pillow.
"""
import argparse, base64, io, json, os, struct
import numpy as np
from PIL import Image
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); KIND = {5121: 'u1', 5123: '<u2', 5125: '<u4', 5126: '<f4'}; WIDE = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4}
b64 = lambda a: base64.b64encode(a.tobytes()).decode(); lin = lambda v: np.where(v <= .04045, v / 12.92, ((v + .055) / 1.055) ** 2.4); gam = lambda v: np.where(v <= .0031308, v * 12.92, 1.055 * np.maximum(v, 1e-9) ** (1 / 2.4) - .055)

class Vrm:
  def __init__(s, path):
    d = open(path, 'rb').read(); n = struct.unpack('<I', d[12:16])[0]; s.g = json.loads(d[20:20 + n]); s.bin = d[28 + n:]; s.up = {c: i for i, x in enumerate(s.g['nodes']) for c in x.get('children', [])}
    s.colour = {m['name']: m['vectorProperties'].get('_Color', [1, 1, 1, 1])[:3] for m in s.g['extensions']['VRM']['materialProperties']}
    s.head = next(b['node'] for b in s.g['extensions']['VRM']['humanoid']['humanBones'] if b['bone'] == 'head')
  def read(s, i):
    a = s.g['accessors'][i]; v = s.g['bufferViews'][a['bufferView']]; t = np.dtype(KIND[a['componentType']]); k = WIDE[a['type']]
    return np.ndarray((a['count'], k), t, s.bin, v.get('byteOffset', 0) + a.get('byteOffset', 0), (v.get('byteStride') or t.itemsize * k, t.itemsize)).copy()
  def at(s, i): p = np.array(s.g['nodes'][i].get('translation', [0, 0, 0]), float) * [-1, 1, -1]; return p + s.at(s.up[i]) if i in s.up else p
  def parts(s):                                    # every bit of every mesh, turned to face +z: material, points, normals, uv, bones, weights, triangles
    for q, m in enumerate(s.g['meshes']):
      node = next(x for x in s.g['nodes'] if x.get('mesh') == q); joints = np.array(s.g['skins'][node['skin']]['joints'])
      for p in m['primitives']:
        a = p['attributes']; f = s.read(p['indices']).reshape(-1, 3).astype(int); use, f = np.unique(f, return_inverse=True); g = lambda n: s.read(a[n])[use]; w = g('WEIGHTS_0').astype(float)
        yield s.g['materials'][p['material']], g('POSITION') * [-1, 1, -1], g('NORMAL') * [-1, 1, -1], g('TEXCOORD_0').astype(float), joints[g('JOINTS_0')], w / np.maximum(w.sum(1, keepdims=True), 1e-9), f.reshape(-1, 3)
  def picture(s, material): i = s.g['textures'][material['pbrMetallicRoughness']['baseColorTexture']['index']]['source']; v = s.g['bufferViews'][s.g['images'][i]['bufferView']]; o = v.get('byteOffset', 0); return Image.open(io.BytesIO(s.bin[o:o + v['byteLength']])).convert('RGBA')

def skull(v):                                      # the head without its hair and ears
  P = np.concatenate([p for m, p, *_ , j, w, f in v.parts() if m['name'].endswith('SKIN') for p in [p[(w * (j == v.head)).sum(1) > .6]]]); face = np.concatenate([p for m, p, *_ in v.parts() if '_Face_' in m['name']])
  chin, crown = face[face[:, 2] > face[:, 2].max() - .05][:, 1].min(), P[:, 1].max(); tall = crown - chin; top = P[P[:, 1] > chin + tall * .62]
  return {'chin': chin, 'crown': crown, 'half': np.abs(top[:, 0]).max(), 'back': P[:, 2].min(), 'front': face[:, 2].max()}

def main():
  a = argparse.ArgumentParser(); a.add_argument('model'); a.add_argument('id'); a.add_argument('--colour'); a.add_argument('--skip', default='-'); a.add_argument('--under', type=float, default=9); a.add_argument('--two', action='store_true'); a.add_argument('--nape', type=float, default=.014); a.add_argument('--short', type=float, default=.09); o = a.parse_args(); v = Vrm(o.model)
  bits = [b for b in v.parts() if 'HAIR' in b[0]['name'].upper() and o.skip not in b[0]['name'] and b[1][:, 1].max() < o.under]; kids = {}
  for c, p in v.up.items(): kids.setdefault(p, []).append(c)
  bones = [{'name': 'head', 'parent': None, 'at': v.at(v.head).round(5).tolist()}]; to = {}; carries = set(np.concatenate([np.unique(j[w > .02]) for *_, j, w, f in bits]).tolist()); n = 0
  for root in kids.get(v.head, []):
    if root not in carries: continue
    chain = [root]
    while kids.get(chain[-1]): chain.append(kids[chain[-1]][0])
    P = np.array([v.at(i) for i in chain]); long = np.linalg.norm(np.diff(P, axis=0), axis=1).sum()
    if long < o.short: continue
    links = len(chain) - 1; k = min(4, max(2, round(links * .67))); start = [round(links * q / k) for q in range(k)]; where = 'B' if P[0, 2] < v.at(v.head)[2] - .03 and abs(P[:, 0]).min() < .09 else 'S'
    for q, s in enumerate(start):
      bones.append({'name': f'sway{where}{n}_{q}', 'parent': f'sway{where}{n}_{q - 1}' if q else 'head', 'at': P[s].round(5).tolist(), **({'tip': P[-1].round(5).tolist()} if q == k - 1 else {})})
      for c in chain[s:]: to[c] = len(bones) - 1
    n += 1
  sheets, parts, H = {}, {}, skull(v); print({k: round(float(x), 4) for k, x in H.items()})
  for m, *_ in bits: sheets.setdefault(m['name'], m)
  wide = 512 if len(sheets) < 3 else 256; sheet = Image.new('RGB', (wide * len(sheets), 1024)); means = []; tone = {}
  for i, (name, m) in enumerate(sheets.items()):   # one picture for all, a column for each material
    pic = np.asarray(v.picture(m).resize((wide, 1024), Image.LANCZOS)) / 255; c = lin(np.array([int(o.colour[q:q + 2], 16) / 255 for q in (0, 2, 4)]) if o.colour else np.array(v.colour[name])); l = lin(pic[..., :3]); on = pic[..., 3] > .5
    if min(c) > .9: c = np.median(l[on], 0)        # the colour is in the picture
    l = l.mean(-1); mean = l[on].mean(); k = np.clip(np.where(on, l, mean) / mean, .3, 2.2) ** .75; at = np.ones(3) if o.two else c; rgb = (k[..., None] * at + np.maximum(0, k - 1)[..., None] * .16 * (.25 + at)) / (1.35 if o.two else 1)
    tone[name] = np.clip(c * 1.35, 0, 1) if o.two else np.ones(3); means.append(np.clip(rgb[on].mean(0) * tone[name], 0, 1)); sheet.paste(Image.fromarray((np.clip(gam(rgb), 0, 1) * 255).round().astype('u1')), (i * wide, 0))
  tall, mid = H['crown'] - H['chin'], (H['front'] + H['back']) / 2
  for m, P, N, U, J, W, F in bits:                 # our necks begin further back than VRoid's, so the hair at the nape gives way
    r = P[:, [0, 2]] - [0, mid]; far = np.linalg.norm(r, axis=1); up = (P[:, 1] - H['chin']) / tall; w = np.clip((.5 - up) / .3, 0, 1) * np.clip((up + .7) / .3, 0, 1) * np.clip(-r[:, 1] / far * 1.6, 0, 1); P[:, [0, 2]] += r / far[:, None] * (o.nape * w)[:, None]
    d = parts.setdefault('hairback' if 'HAIRBACK' in m['name'].upper() else 'hair', [[], [], [], [], [], [], [], 0]); i = list(sheets).index(m['name'])
    d[0].append(P); d[1].append(N); d[2].append((np.clip(U, .004, .996) + [i, 0]) / [len(sheets), 1]); d[3].append(np.vectorize(lambda i: to.get(i, 0))(J)); d[4].append(W); d[5].append(F + d[7]); d[6].append(np.tile(np.sqrt(tone[m['name']]), (len(P), 1))); d[7] += len(P)
  out = []
  for name, d in parts.items():
    P, N, U, J, W, F, C = (np.concatenate(x) for x in d[:7]); lo, hi = P.min(0), P.max(0); wt = np.round(W * 255).astype(int); wt[np.arange(len(wt)), wt.argmax(1)] += 255 - wt.sum(1)
    out.append({'name': name, 'map': f'{o.id}.webp', 'look': {'shade': [.8, .8, .84], 'edge': -.42, 'soft': .1, 'line': .0011, 'ink': int('%02x%02x%02x' % tuple((gam(means[0] * .3) * 255).astype(int)), 16), **({'double': 1} if name == 'hairback' else {})}, 'lo': lo.tolist(), 'hi': hi.tolist(),
      'pos': b64(np.round((P - lo) / (hi - lo) * 65535).astype('<u2')), 'nor': b64(np.round(N / np.maximum(np.linalg.norm(N, axis=1, keepdims=True), 1e-9) * 127).astype('i1')), 'uv': b64(np.round(U * 65535).astype('<u2')), 'col': b64(np.round(C * 255).astype('u1')), 'joint': b64(J.astype('u1')), 'weight': b64(wt.astype('u1')), 'idx': b64(F.astype('<u2' if len(P) < 65536 else '<u4'))})
  sheet.save(f'{ROOT}/src/maker/hair/{o.id}.webp', quality=82, method=6); json.dump({'bones': bones, 'parts': out}, open(f'{ROOT}/src/maker/hair/{o.id}.json', 'w'), separators=(',', ':'))
  print(*('#%02x%02x%02x' % tuple((np.clip(gam(c), 0, 1) * 255).round().astype(int)) for c in means), [b['name'] for b in bones], [(p['name'], len(p['idx']) // 8) for p in out], os.path.getsize(f'{ROOT}/src/maker/hair/{o.id}.json'), os.path.getsize(f'{ROOT}/src/maker/hair/{o.id}.webp'))
if __name__ == '__main__': main()
