# python3 tools/lids.py : for src/lids.js, where each picture with closed eyes differs from the open one. Needs Pillow and numpy.
import numpy as np
from PIL import Image, ImageFilter
for who in ['wander', 'lotus', 'daisy-home', 'daisy-new', 'metachan']:
    a, b = [Image.open(f'src/{who}/{n}.webp').convert('RGB') for n in ('face', 'shut')]
    far = lambda a, b: abs(np.asarray(a).astype(int) - np.asarray(b)).max(2)
    # Clear differences, and faint ones that cover an area, such as redder cheeks. The rest is only from saving the pictures.
    soft = ImageFilter.GaussianBlur(12); d = (far(a, b) > 24) | (far(a.filter(soft), b.filter(soft)) > 2); h, w = d.shape; ys, xs = np.where(d); m = 24
    x0, x1, y0, y1 = max(0, xs.min() - m) // 8 * 8, min(w, (xs.max() + m) // 8 * 8 + 8), max(0, ys.min() - m) // 8 * 8, min(h, (ys.max() + m) // 8 * 8 + 8)
    print(f"  '{who}/shut.webp': [{w}, {h}, {x0}, {y0}, {x1 - x0}, {y1 - y0}],")
