// 算出來的小聲音：玩雪時的悶響。其他小聲音都是真的錄音，見 src/hearing/recorded.js。
// The few small sounds that are worked out instead of recorded: each gives its samples, -1 to 1. Everything else is a recording, because nobody could tell what the worked-out ones were meant to be.
//   SMALL[name] = { long, level, top, of, make(t, noise) }     long: seconds. level: how loud. top: the highest pitch let through, in Hz. of: whose slider it follows, 'water', 'flame' or 'ball'; none: the small sounds.  make: one sample, t seconds after it began; noise() is a new random number each time
// Noise worked out like this hisses, and nobody hears it before a player does. So node tools/ear.mjs tells how loud and how sharp each one is and which level fits, and tests/harsh.mjs lets no harsh one pass.
const TAU = Math.PI * 2, ring = (t, hz, fall) => Math.sin(TAU * hz * t) * Math.exp(-t * fall), between = (t, a, b) => t < a ? 0 : t > b ? 0 : 1, rise = (t, a, b) => Math.min(1, Math.max(0, (t - a) / (b - a)));
// Noise without its high part; each one keeps its own state.
const soft = k => { let v = 0; return n => (v += (n - v) * k); };

// 可以改：level 是每種小聲音有多大聲。top 是最高的音（Hz），越小越悶、越柔和。改完跑 node tools/ear.mjs，太大聲或太尖它會說。
export const SMALL = {
  // Snow under a rolling ball, in a hand and against a wall. They stand in until the pieces of real snow are loaded (HANDS in src/hearing/steps.js), and splat goes under them.
  crunch: { long: 0.34, level: 0.043, top: 1300, of: 'ball', make: () => { const s = soft(0.35), b = soft(0.1); let k = 0; return (t, n) => { const v = n(); if (Math.abs(v) > 0.985) k = 1; k *= 0.96; return (s(v) * 1.1 * (0.25 + k) + b(v) * 0.8) * Math.sin(Math.min(1, t / 0.34) * Math.PI); }; } },
  pat: { long: 0.2, level: 0.114, top: 900, of: 'ball', make: () => { const s = soft(0.14), b = soft(0.4); return (t, n) => { const v = n(); return s(v) * 2.2 * Math.exp(-t * 34) + b(v) * 0.25 * Math.exp(-t * 60) + 0.3 * ring(t, 120, 45); }; } },
  splat: { long: 0.5, level: 0.157, top: 900, of: 'ball', make: () => { const s = soft(0.18), b = soft(0.5); return (t, n) => { const v = n(); return s(v) * 2.4 * Math.exp(-t * 26) + b(v) * 0.35 * Math.exp(-t * 11) * (0.5 + 0.5 * Math.sin(t * 380)) + 0.35 * ring(t, 95, 30); }; } },
};
export function render(name, rate, random = Math.random, made = SMALL[name]) { const { long, make } = made, a = new Float32Array(Math.ceil(long * rate)), f = make(), noise = () => random() * 2 - 1; for (let i = 0; i < a.length; i++) { const t = i / rate; a[i] = Math.max(-1, Math.min(1, f(t, noise))) * Math.min(1, t / 0.001, (long - t) / 0.01); } return a; }
