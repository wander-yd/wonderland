// 讓聲音變長變短，不改高低。
// Makes speech longer or shorter without changing how high it is. Playing the result faster or slower then changes the pitch: pitch and speed stay apart.
//   stretch(samples, k, rate)    k: how many times as long. Overlapping slices, each looked for where it fits the one before best.
export function stretch(a, k, rate = 48000) {
  if (Math.abs(k - 1) < 0.01) return a;
  const N = Math.round(rate * 0.04) & ~1, H = N / 2, S = Math.round(rate * 0.009), o = new Float32Array(Math.ceil(a.length * k) + N); let last = 0;
  for (let t = 0; t + N < o.length; t += H) {
    const want = Math.round(t / k); let best = want, top = -Infinity;
    if (t) for (let c = Math.max(0, want - S); c <= want + S; c += 4) { let q = 0, e = 1e-6; for (let i = 0; i < H; i += 6) { const x = a[c + i] || 0; q += x * (a[last + H + i] || 0); e += x * x; } q /= Math.sqrt(e); if (q > top) { top = q; best = c; } }
    for (let i = 0; i < N; i++) o[t + i] += (a[best + i] || 0) * (0.5 - 0.5 * Math.cos(2 * Math.PI * i / N)); last = best;
  }
  return o;
}
// Without the silence at both ends, as loud as every other voice, and with soft ends.
export function tidy(a, rate = 48000) {
  const step = Math.round(rate * 0.01), loud = []; for (let i = 0; i + step <= a.length; i += step) { let e = 0; for (let j = i; j < i + step; j++) e += a[j] * a[j]; loud.push(Math.sqrt(e / step)); }
  const most = Math.max(0, ...loud), on = loud.map(v => v > most * 0.03), first = on.indexOf(true), end = on.lastIndexOf(true); if (!(most > 1e-4) || first < 0) return new Float32Array(0);
  const b = a.slice(Math.max(0, first - 3) * step, Math.min(a.length, (end + 12) * step)), said = loud.filter((_, i) => on[i]), level = Math.sqrt(said.reduce((n, v) => n + v * v, 0) / said.length), peak = b.reduce((n, v) => Math.max(n, Math.abs(v)), 0), g = Math.min(0.1 / level, 0.95 / peak);
  for (let i = 0; i < b.length; i++) b[i] *= g * Math.min(1, i / step, (b.length - i) / (4 * step)); return b;
}
