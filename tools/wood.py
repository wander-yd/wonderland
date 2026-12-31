#!/usr/bin/env python3
# 把一張實拍的木紋變成屋子用的貼圖：只留下紋路和凹凸，顏色由屋子決定。
# python3 tools/wood.py <photo.jpg> <its normal map.jpg> <out.webp> <mean> [--turn] [--hue=0.5] [--contrast=1.25] [--relief=0.6] [--even]
# The photo is divided by its own average, light from the upper left is painted in from its normal map, and the whole is brought to `mean`, how bright the painter of the same name in src/paint.js is on average.
# --turn: a quarter turn, when the boards of the photo go up. --hue: how much of the photo's own differences in colour stays, 0 to 1. --even: wide light and dark patches go, so that one does not see it repeat. Needs numpy and Pillow.
#   src/wood/floor.webp   wood_floor of Poly Haven, 0.880 --turn --hue=0.5 --contrast=1.25
#   src/wood/oak.webp     black_walnut_veneer_02 of Poly Haven, 0.886 --hue=0.4 --contrast=1.1
#   src/outdoors/pictures/stone.webp   rock_face_03 of Poly Haven, 0.735 --hue=0 --contrast=1.35 --relief=0.9 --even
#   src/outdoors/pictures/bark.webp    pine_bark of Poly Haven, 0.735 --hue=0 --contrast=1.0 --relief=0.9 --even        0.735 is half as bright as white, so that the shader can go both ways
import sys
import numpy as np
from PIL import Image

N = 512
args = [a for a in sys.argv[1:] if not a.startswith('--')]
opt = dict(a[2:].split('=') if '=' in a else (a[2:], '1') for a in sys.argv[1:] if a.startswith('--'))
if len(args) != 4: sys.exit('python3 tools/wood.py <photo.jpg> <its normal map.jpg> <out.webp> <mean> [--turn] [--hue=0.5] [--contrast=1.25] [--relief=0.6]')
read = lambda f: np.asarray(Image.open(f).convert('RGB').resize((N, N), Image.LANCZOS), dtype=np.float32) / 255
linear = lambda a: np.where(a <= .04045, a / 12.92, ((a + .055) / 1.055) ** 2.4)
screen = lambda a: np.where(a <= .0031308, a * 12.92, 1.055 * np.clip(a, 1e-9, None) ** (1 / 2.4) - .055)
photo, bumps, hue = linear(read(args[0])), read(args[1]) * 2 - 1, float(opt.get('hue', .5))
grey = photo.mean(2, keepdims=True)
if 'even' in opt:
    wave = np.fft.fftfreq(N)[:, None] ** 2 + np.fft.fftfreq(N)[None] ** 2; soft = np.fft.ifft2(np.fft.fft2(grey[..., 0]) * np.exp(-2 * np.pi ** 2 * (N / 12) ** 2 * wave)).real[..., None]; photo, grey = photo / soft, grey / soft
x = np.clip(grey / grey.mean() * (1 - hue) + photo / photo.mean((0, 1)) * hue, .02, None) ** float(opt.get('contrast', 1.25))
x = x * np.clip(1 + float(opt.get('relief', .6)) * (bumps[..., 0:1] * -.4 + bumps[..., 1:2] * .7), .3, 1.8)
x = x / x.mean() * linear(np.array(float(args[3])))
if 'turn' in opt: x = np.rot90(x)
Image.fromarray((np.clip(screen(np.clip(x, 0, 1)), 0, 1) * 255).astype('uint8')).save(args[2], quality=82)
