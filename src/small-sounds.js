// 用東西時的小聲音：開關、拉鏈、塞子、沖水、火柴。都是用算式做的，不用下載。
// The small sounds of using things, worked out instead of recorded: each gives its samples, -1 to 1. A recording can take the place of one: src/sound.js only asks for the name.
//   SMALL[name] = { long, level, make(t, noise) }     long: seconds. level: how loud. make: one sample, t seconds after it began; noise() is a new random number each time
const TAU = Math.PI * 2, ring = (t, hz, fall) => Math.sin(TAU * hz * t) * Math.exp(-t * fall), between = (t, a, b) => t < a ? 0 : t > b ? 0 : 1, rise = (t, a, b) => Math.min(1, Math.max(0, (t - a) / (b - a)));
// Noise without its high part; each one keeps its own state.
const soft = k => { let v = 0; return n => (v += (n - v) * k); };

// 可以改：level 是每種小聲音有多大聲。
export const SMALL = {
  click: { long: 0.09, level: 0.5, make: () => { const s = soft(0.5); return (t, n) => s(n()) * (Math.exp(-t * 420) + 0.7 * Math.exp(-Math.max(0, t - 0.022) * 500) * between(t, 0.022, 1)) + 0.25 * ring(t, 1500, 160); } },
  tap: { long: 0.16, level: 0.22, make: () => { const s = soft(0.25); return (t, n) => s(n()) * 1.6 * Math.sin(Math.min(1, t / 0.16) * Math.PI) * (0.6 + 0.4 * Math.sin(t * 210)) + 0.05 * ring(t, 640, 40); } },
  plug: { long: 0.4, level: 0.6, make: () => { const s = soft(0.2); return (t, n) => 0.8 * Math.sin(TAU * (150 + 420 * t) * t) * Math.exp(-t * 26) + s(n()) * 0.9 * Math.exp(-Math.max(0, t - 0.03) * 12) * rise(t, 0.02, 0.06) + 0.1 * ring(t, 2300, 26); } },
  gurgle: { long: 2.4, level: 0.55, make: () => { const s = soft(0.12); let p = 0, hz = 200, next = 0; return (t, n) => { if (t > next) { next = t + 0.05 + 0.09 * Math.abs(n()); hz = 170 + 230 * Math.abs(n()) - 40 * t; } p += TAU * hz / 48000; const pop = Math.exp(-Math.max(0, next - t) * 6); return (0.55 * Math.sin(p) * pop + s(n()) * 1.3) * rise(t, 0, 0.15) * (1 - rise(t, 1.7, 2.4)); }; } },
  flush: { long: 6.6, level: 0.75, make: () => { const a = soft(0.3), b = soft(0.05), c = soft(0.55); return (t, n) => { const v = n(); return (a(v) * 1.1 * rise(t, 0.05, 0.4) * (1 - rise(t, 2.2, 3.5)) + b(v) * 3.2 * rise(t, 1.2, 2.2) * (1 - rise(t, 2.8, 3.6)) * (0.7 + 0.3 * Math.sin(t * 41 + 3 * Math.sin(t * 17))) + c(v) * 0.13 * rise(t, 2.6, 3.4) * (1 - rise(t, 5.6, 6.5))); }; } },
  lid: { long: 0.18, level: 0.5, make: () => { const s = soft(0.2); return (t, n) => 0.8 * ring(t, 175, 42) + 0.4 * ring(t, 410, 70) + s(n()) * Math.exp(-t * 90); } },
  strike: { long: 0.9, level: 0.4, make: () => { const s = soft(0.6), b = soft(0.12); return (t, n) => { const v = n(); return s(v) * 0.7 * rise(t, 0, 0.03) * Math.exp(-t * 9) * (0.6 + 0.4 * Math.sin(t * 900)) + b(v) * 2.2 * rise(t, 0.12, 0.22) * (1 - rise(t, 0.25, 0.9)); }; } },
  puff: { long: 0.42, level: 0.3, make: () => { const s = soft(0.16); return (t, n) => s(n()) * 2.4 * rise(t, 0, 0.06) * (1 - rise(t, 0.1, 0.42)); } },
  wood: { long: 0.2, level: 0.4, make: () => { const s = soft(0.3); return (t, n) => 0.5 * ring(t, 260, 38) + 0.3 * ring(t, 530, 60) + s(n()) * 0.6 * Math.exp(-t * 60); } },
  log: { long: 0.9, level: 0.6, make: () => { const s = soft(0.25); let k = 0; return (t, n) => { const v = n(); if (Math.abs(v) > 0.9994 - 0.0004 * rise(t, 0, 0.4)) k = 0.9; k *= 0.985; return 0.7 * ring(t, 140, 24) + 0.35 * ring(t, 330, 45) + 0.3 * ring(Math.max(0, t - 0.11), 190, 40) * between(t, 0.11, 1) + s(v) * (Math.exp(-t * 40) + k); }; } },
  hiss: { long: 1.7, level: 0.35, make: () => { const s = soft(0.75); return (t, n) => s(n()) * 0.7 * rise(t, 0, 0.05) * Math.exp(-t * 2.4) * (0.75 + 0.25 * Math.sin(t * 63 + 4 * Math.sin(t * 23))); } },
  // Snow under a rolling ball, in a hand, against a wall, and an arm that throws.
  crunch: { long: 0.34, level: 0.34, make: () => { const s = soft(0.35), b = soft(0.1); let k = 0; return (t, n) => { const v = n(); if (Math.abs(v) > 0.985) k = 1; k *= 0.96; return (s(v) * 1.1 * (0.25 + k) + b(v) * 0.8) * Math.sin(Math.min(1, t / 0.34) * Math.PI); }; } },
  pat: { long: 0.2, level: 0.4, make: () => { const s = soft(0.14), b = soft(0.4); return (t, n) => { const v = n(); return s(v) * 2.2 * Math.exp(-t * 34) + b(v) * 0.25 * Math.exp(-t * 60) + 0.3 * ring(t, 120, 45); }; } },
  splat: { long: 0.5, level: 0.55, make: () => { const s = soft(0.18), b = soft(0.5); return (t, n) => { const v = n(); return s(v) * 2.4 * Math.exp(-t * 26) + b(v) * 0.35 * Math.exp(-t * 11) * (0.5 + 0.5 * Math.sin(t * 380)) + 0.35 * ring(t, 95, 30); }; } },
  throw: { long: 0.32, level: 0.2, make: () => { const s = soft(0.22); return (t, n) => s(n()) * 1.8 * Math.sin(Math.min(1, t / 0.32) * Math.PI) ** 2; } },
  latch: { long: 0.14, level: 0.32, make: () => { const s = soft(0.35); return (t, n) => 0.3 * ring(t, 620, 70) + 0.18 * ring(t, 240, 34) + s(n()) * 0.8 * Math.exp(-t * 130); } },
  knock: { long: 0.2, level: 0.45, make: () => { const s = soft(0.25); return (t, n) => 0.6 * ring(t, 155, 34) + 0.25 * ring(t, 380, 60) + s(n()) * 0.7 * Math.exp(-t * 80); } },
  slide: { long: 0.55, level: 0.3, make: () => { const s = soft(0.14); return (t, n) => s(n()) * 2.6 * rise(t, 0, 0.08) * (1 - rise(t, 0.25, 0.55)) * (0.75 + 0.25 * Math.sin(t * 160 + 2 * Math.sin(t * 31))) + 0.12 * ring(t, 300, 40); } },
  shove: { long: 0.24, level: 0.42, make: () => { const s = soft(0.22); return (t, n) => 0.55 * ring(t, 190, 36) + 0.12 * ring(Math.max(0, t - 0.03), 1900, 45) * between(t, 0.03, 1) + s(n()) * 0.9 * Math.exp(-t * 60); } },
  seal: { long: 0.3, level: 0.4, make: () => { const s = soft(0.1); return (t, n) => s(n()) * 3 * rise(t, 0, 0.02) * Math.exp(-t * 26) + 0.4 * ring(t, 95, 26); } },
  gas: { long: 1.1, level: 0.36, make: () => { const s = soft(0.7), b = soft(0.1); return (t, n) => { const v = n(); return 0.5 * Math.exp(-t * 300) * s(v) + s(v) * 0.22 * rise(t, 0.02, 0.1) * (1 - rise(t, 0.3, 0.5)) + b(v) * 2.4 * rise(t, 0.3, 0.36) * Math.exp(-Math.max(0, t - 0.36) * 6); }; } },
  whistle: { long: 3.4, level: 0.13, make: () => { const s = soft(0.5); let p = 0; return (t, n) => { p += Math.PI * 2 * (1750 + 320 * rise(t, 0, 1.4) + 9 * Math.sin(t * 37)) / 48000; const on = rise(t, 0, 0.9) * (1 - rise(t, 2.5, 3.4)); return on * (0.6 * Math.sin(p) + 0.12 * Math.sin(2 * p) + s(n()) * 0.22); }; } },
  curtain: { long: 1.5, level: 0.3, make: () => { const s = soft(0.3), b = soft(0.07); let next = 0.05, at = -9; return (t, n) => { const v = n(), on = rise(t, 0, 0.15) * (1 - rise(t, 0.9, 1.5)); if (t > next) { at = t; next = t + 0.05 + 0.05 * Math.abs(v); } return on * (b(v) * 2.2 + s(v) * 0.22 + 0.1 * ring(t - at, 2600, 90)); }; } },
  chain: { long: 0.22, level: 0.4, make: () => { const s = soft(0.6); return (t, n) => s(n()) * 0.6 * (Math.exp(-t * 300) + Math.exp(-Math.max(0, t - 0.075) * 330) * between(t, 0.075, 1)) + 0.12 * ring(t, 2300, 30) + 0.08 * ring(t, 3150, 38); } },
};
export function render(name, rate, random = Math.random) { const { long, make } = SMALL[name], a = new Float32Array(Math.ceil(long * rate)), f = make(), noise = () => random() * 2 - 1; for (let i = 0; i < a.length; i++) { const t = i / rate; a[i] = Math.max(-1, Math.min(1, f(t, noise))) * Math.min(1, t / 0.001, (long - t) / 0.01); } return a; }
