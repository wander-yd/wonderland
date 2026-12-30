// 畫衣服的花紋、摺痕、縫線和鈕扣。
// Paints cloth on a canvas: the flat colour, the pattern, the folds as tapering darker strokes, seams and buttons. Positions are u (round) and v (along), 0 to 1.
import * as THREE from 'three';
import { mix } from '../maths.js';
const hex = c => new THREE.Color(c), css = c => '#' + c.getHexString();
export const shade = (c, k, to = '#1a1420') => css(hex(c).lerp(hex(to), k)), light = (c, k) => css(hex(c).lerp(hex('#ffffff'), k));
const dice = seed => () => { seed = seed * 16807 % 2147483647; return (seed - 1) / 2147483646; };

export function cloth({ color, w = 512, h = 512, round = 1, long = 1, fold = 0.16, seed = 7, draw = () => {}, plain = false }) {
  if (typeof document === 'undefined') return null;                  // tests without a browser
  const cv = document.createElement('canvas'); cv.width = w; cv.height = h; const g = cv.getContext('2d'), rnd = dice(seed * 7919 + 13), dark = shade(color, fold), sx = w / round, sy = h / long;      // pixels in a metre
  g.fillStyle = color; g.fillRect(0, 0, w, h); g.lineCap = 'round'; g.lineJoin = 'round';
  const wrap = f => { for (const o of [-w, 0, w]) { g.save(); g.translate(o, 0); f(); g.restore(); } };
  // A fold darkens whatever is painted there, pattern and all.
  const part = [0, 2, 4].map(i => Math.round(255 * Math.min(1, (parseInt(dark.slice(1 + i, 3 + i), 16) + 1) / (parseInt(shade(color, 0).slice(1 + i, 3 + i), 16) + 1)))), dim = `rgb(${part})`;
  let figured = false; const P = {
    // The cloth's own pattern goes in here, so that it can be left out (plain) when somebody chooses another one.
    figure(f) { figured = true; if (!plain) f(); },
    g, w, h, sx, sy, color, dark, rnd,
    // One fold: a leaf from u, v, l metres long towards angle a (0 down, positive to higher u), t metres at its widest, bent by c.
    fold(u, v, l, a = 0, t = 0.012, c = 0.2, tone = dark) { wrap(() => { if (tone === dark) { g.globalCompositeOperation = 'multiply'; g.fillStyle = dim; } else g.fillStyle = tone; const x = u * w, y = v * h, dx = Math.sin(a), dy = Math.cos(a), at = (s, o) => [x + (dx * s + dy * o) * sx, y + (dy * s - dx * o) * sy]; g.beginPath(); g.moveTo(...at(0, 0)); g.quadraticCurveTo(...at(l * 0.45, c * l + t), ...at(l, 0)); g.quadraticCurveTo(...at(l * 0.4, c * l - t), ...at(0, 0)); g.fill(); }); },
    line(pts, t = 0.0022, tone = shade(color, 0.55), dash) { wrap(() => { g.strokeStyle = tone; g.lineWidth = Math.max(1, t * (sx + sy) / 2); g.setLineDash(dash ?? []); g.beginPath(); pts.forEach(([u, v], i) => i ? g.lineTo(u * w, v * h) : g.moveTo(u * w, v * h)); g.stroke(); g.setLineDash([]); }); },
    strip(v0, v1, tone) { g.fillStyle = tone; g.fillRect(0, v0 * h, w, (v1 - v0) * h); },
    post(u0, u1, tone, v0 = 0, v1 = 1) { wrap(() => { g.fillStyle = tone; g.fillRect(u0 * w, v0 * h, (u1 - u0) * w, (v1 - v0) * h); }); },
    dot(u, v, r, tone, edge) { wrap(() => { g.fillStyle = tone; g.beginPath(); g.ellipse(u * w, v * h, r * sx, r * sy, 0, 0, 7); g.fill(); if (edge) { g.strokeStyle = edge; g.lineWidth = Math.max(1, r * 0.22 * sx); g.stroke(); } }); },
    // Ribbing: thin upright lines between two heights.
    rib(v0, v1, step = 0.008, tone = shade(color, 0.3)) { const n = Math.round(round / step); for (let i = 0; i < n; i++) P.post(i / n, (i + 0.4) / n, tone, v0, v1); },
    // Stripes one way or both, in metres.
    check(list) { for (const { step, wide, tone, way = 'both', off = 0 } of list) { g.fillStyle = tone; if (way !== 'down') for (let y = off * sy; y < h; y += step * sy) g.fillRect(0, y, w, wide * sy); if (way !== 'round') { const n = Math.round(round / step); for (let i = 0; i < n; i++) g.fillRect((i / n) * w + off * sx, 0, wide * sx, h); } } },
    // Any small drawing, in metres round its middle.
    stamp(u, v, f, turn = 0, size = 1) { wrap(() => { g.save(); g.translate(u * w, v * h); g.scale(sx * size, sy * size); g.rotate(turn); f(g); g.restore(); }); },
    // Spreads a drawing evenly over a stretch of the cloth.
    scatter(n, v0, v1, f) { for (let i = 0; i < n; i++) { const u = (i * 0.61803 + 0.13) % 1, v = mix(v0, v1, (i + 0.5) / n); f(u, v, rnd, i); } },
    // Bunched cloth, as at an elbow, a knee or above a cuff.
    bunch(v, k = 5, l = 0.09, t = 0.012, u0 = 0, u1 = 1) { for (let i = 0; i < k; i++) { const u = mix(u0, u1, (i + rnd() * 0.6) / k); P.fold(u, v + (rnd() - 0.5) * 0.05, l * (0.7 + rnd() * 0.6), (rnd() > 0.5 ? 1 : -1) * (1.05 + rnd() * 0.45), t * (0.7 + rnd() * 0.6), 0.16); } },
    hang(v, k = 8, l = 0.2, t = 0.01, tone = dark) { for (let i = 0; i < k; i++) P.fold((i + 0.2 + rnd() * 0.6) / k, v + rnd() * 0.05, l * (0.6 + rnd() * 0.7), (rnd() - 0.5) * 0.25, t * (0.7 + rnd() * 0.6), 0.03, tone); },
  };
  draw(P); const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.flipY = false; t.wrapS = THREE.RepeatWrapping; t.anisotropy = 4; t.userData.figured = figured; return t;
}
