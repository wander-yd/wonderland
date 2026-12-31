// 一隻會算的耳朵：聲音有多大聲、多尖，不用人聽就知道會不會刺耳。
// An ear that reckons: how loud and how sharp a sound is, so that a harsh one is found before anybody has to hear it. It runs in node and in the browser.
//   listen(samples, rate) = { loud, sharp }     samples as they leave the house, -1 to 1. loud: times a step on the wooden floor. sharp: in acum, as in DIN 45692: a dull thud 0.5, a voice about 1, hissing over 2
//   soften(samples, rate, top)                   the browser's lowpass, as src/hearing/air.js uses it
// Nine bands of an octave each, fitted to 131 sounds measured with the full method (ISO 532-1 and DIN 45692, by MoSQITo): off by about 30 % in loudness and 0.3 acum. Good enough to find what is five times too loud, not to compare two that are close.
const BANDS = [63, 125, 250, 500, 1000, 2000, 4000, 8000, 14000], HEARD = [15.7, 10.3, 15.1, 23.4, 24.5, 55.8, 19.8, 26.7, 20.4], SHARP = [0.22, 0.27, 0.28, 0.32, 0.5, 0.57, 1.55, 12.09, 3.69], POWER = 0.317, STEP = 6.5, FRAME = 0.01, GO = 0.72;
function pass(a, [b0, b1, b2, a1, a2]) { const o = new Float32Array(a.length); let x1 = 0, x2 = 0, y1 = 0, y2 = 0; for (let i = 0; i < a.length; i++) { const x = a[i], y = b0 * x + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2; x2 = x1; x1 = x; y2 = y1; y1 = y; o[i] = y; } return o; }
const turn = (hz, rate, q) => { const w = 2 * Math.PI * hz / rate, c = Math.cos(w), al = Math.sin(w) / 2 / q; return { c, al, n: 1 + al }; };
export function soften(a, rate, top) { if (top >= rate / 2.1) return a; const { c, al, n } = turn(top, rate, 10 ** (0.3 / 20)); return pass(a, [(1 - c) / 2 / n, (1 - c) / n, (1 - c) / 2 / n, -2 * c / n, (1 - al) / n]); }

export function listen(a, rate) {
  const long = Math.round(FRAME * rate), frames = Math.ceil(a.length / long) + 1, all = new Float64Array(frames), each = BANDS.map((hz, k) => {
    const { c, al, n } = turn(Math.min(hz, rate / 2.2), rate, 1.41), f = pass(a, [al / n, 0, -al / n, -2 * c / n, (1 - al) / n]), out = new Float64Array(frames); let was = 0;
    for (let i = 0; i < frames; i++) { let t = 0; for (let j = i * long; j < Math.min(f.length, (i + 1) * long); j++) t += f[j] * f[j]; was = Math.max(t / long, was * GO); out[i] = HEARD[k] * was ** POWER; all[i] += out[i]; } return out; });
  const most = all.reduce((m, v) => Math.max(m, v), 0); let sum = 0, high = 0; if (!most) return { loud: 0, sharp: 0 };
  for (let i = 0; i < frames; i++) if (all[i] > most * 0.3) { sum += all[i]; each.forEach((o, k) => { high += o[i] * SHARP[k]; }); }
  return { loud: most / STEP, sharp: high / sum };
}
// What may leave the house at the volume of the first visit, right beside it. The sounds of v1.6.0 that the owner called harsh were 3.4 to 9.3 times a step and 2.0 to 2.3 acum.
export const MOST = { loud: 3.3, sharp: 1.8 };
// How much louder or softer level has to be to become so many times a step.
export const fit = (loud, want) => (want / loud) ** (1 / (2 * POWER));
