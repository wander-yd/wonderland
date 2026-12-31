#!/usr/bin/env python3
"""The real night sky for src/sky/stars.js: which stars are where, how bright and what colour, and the milky way as a picture.

python3 tools/stars.py bsc5-short.json mw.json

bsc5-short.json: https://github.com/brettonw/YaleBrightStarCatalog (MIT, after the Yale Bright Star Catalog, which is free)
mw.json: https://github.com/ofrohn/d3-celestial, data/ (BSD-3-Clause): the outlines of the milky way in five steps of brightness
Writes src/sky/catalogue.js and src/sky/pictures/milky.webp. Needs Pillow and numpy.
"""
import base64, json, re, struct, sys
import numpy as np
from PIL import Image, ImageDraw

FAINT = 5.9                      # the faintest that is kept; 6 is what an eye sees at best
num = lambda s: [float(v) for v in re.findall(r'[\d.]+', s)]
out = []
for s in json.load(open(sys.argv[1])):
    if 'RA' not in s or 'V' not in s or float(s['V']) > FAINT: continue
    h, m, sec = num(s['RA']); d, dm, ds = num(s['Dec']); dec = (d + dm / 60 + ds / 3600) * (-1 if s['Dec'].startswith('-') else 1)
    if dec < -46: continue        # never rises over this house
    out.append((float(s['V']), (h + m / 60 + sec / 3600) / 24, dec, min(12000, max(2800, float(s.get('K', 7000))))))
out.sort()
data = b''.join(struct.pack('<HhBB', round(ra * 65535), round(dec * 360), round((v + 1.5) * 32), round((k - 2800) / 9200 * 255)) for v, ra, dec, k in out)
open('src/sky/catalogue.js', 'w').write(
    '// 真實的星星：位置、亮度和顏色。由 tools/stars.py 產生，不要手改。\n'
    '// The stars one can see with bare eyes, brightest first. Six bytes each: right ascension, declination, how faint, how warm. Made by tools/stars.py.\n'
    f'export const COUNT = {len(out)};\nexport const STARS = \'{base64.b64encode(data).decode()}\';\n')

# The milky way, laid out along itself: left to right all the way round (it begins and ends at 270 degrees, which never rises here, so that nobody sees the ends meet), top to bottom 32 degrees to each side.
W, H, WIDE = 2048, 384, 32
W0, H0 = 4096, 2048
steps = np.zeros((H0, W0), np.float32)
for f, much in zip(json.load(open(sys.argv[2]))['features'], [0.16, 0.18, 0.2, 0.22, 0.24]):
    layer = np.zeros((H0, W0), bool)
    for poly in f['geometry']['coordinates']:
        for ring in poly:
            # over the edge at 180 degrees the line goes on, and is drawn once more on the other side
            xs = np.unwrap(np.radians([p[0] for p in ring])) * 180 / np.pi; ys = [p[1] for p in ring]
            if abs(xs[-1] - xs[0]) > 180: xs = np.append(xs, [xs[-1], xs[0]]); pole = 90 if np.mean(ys) > 0 else -90; ys = ys + [pole, pole]
            for off in (-360, 0, 360):
                im = Image.new('1', (W0, H0)); ImageDraw.Draw(im).polygon([((x + 180 + off) / 360 * W0, (90 - y) / 180 * H0) for x, y in zip(xs, ys)], fill=1); layer ^= np.array(im)
    if layer[int(62.9 / 180 * H0), int((192.9 - 180) / 360 * W0)]: layer = ~layer      # the pole of the milky way is dark, so the outline was filled inside out
    steps += layer * much
l, b = np.meshgrid((np.arange(W) + 0.5) / W * 2 * np.pi - np.pi / 2, np.radians(WIDE) * (1 - 2 * (np.arange(H) + 0.5) / H))
g = np.stack([np.cos(b) * np.cos(l), np.cos(b) * np.sin(l), np.sin(b)], -1)
TO = np.array([[-0.0548755604, -0.8734370902, -0.4838350155], [0.4941094279, -0.4448296300, 0.7469822445], [-0.8676661490, -0.1980763734, 0.4559837762]])      # J2000 to galactic
e = g @ TO; ra, dec = np.degrees(np.arctan2(e[..., 1], e[..., 0])), np.degrees(np.arcsin(e[..., 2]))
band = steps[np.clip(((90 - dec) / 180 * H0).astype(int), 0, H0 - 1), ((ra + 180) / 360 * W0).astype(int) % W0]
def soft(a, r, long=1):                 # blurred; what leaves on the right comes in on the left, as the band is closed
    up = np.concatenate([a, a[::-1]], 0); f = lambda n: np.exp(-2 * (np.pi * r * np.fft.fftfreq(n)) ** 2)
    return np.real(np.fft.ifft2(np.fft.fft2(up) * f(2 * H)[:, None] * (np.exp(-2 * (np.pi * r * long * np.fft.fftfreq(W)) ** 2))[None, :]))[:H]
rnd = np.random.default_rng(7)
def noise(r): n = soft(rnd.standard_normal((H, W)), r, 1.8); return n / n.std()
a = 0.5 * soft(band, 8) + 0.5 * soft(band, 18)
a *= np.clip(1 + 0.12 * noise(0.8) + 0.05 * noise(2) + 0.08 * noise(6) + 0.13 * noise(14) + 0.15 * noise(30), 0.3, 1.8) * (0.8 + 0.35 * np.cos(l / 2) ** 2)      # clouds of stars, and brighter towards the middle
a *= np.clip((np.radians(WIDE) - np.abs(b)) / 0.12, 0, 1); a = np.clip(a / np.percentile(a, 99.7), 0, 1)
Image.fromarray((a * 255).astype(np.uint8)).save('src/sky/pictures/milky.webp', quality=78, method=6)
print(len(out), 'stars')
