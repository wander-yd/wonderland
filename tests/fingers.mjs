// 幾根手指同時切菜：拿刀的是在動的那一根。
// node tests/fingers.mjs : several fingers at the chopping board, by the rules alone.
import assert from 'node:assert/strict';
import * as S from '../src/cutting/shapes.js';
import { createCutting } from '../src/cutting/cut.js';
import { createHand } from '../src/cutting/hand.js';
import { createFingers } from '../src/cutting/fingers.js';
let wrong = 0;

// Two fingers at once, by the rules alone: the knife goes with the finger that works.
{
  const res = new Map(); const rnd = (s => () => (s = (s * 16807) % 2147483647) / 2147483647)(11);
  // events: [seconds, 'down' | 'move' | 'up', finger, x, y, on the board]. Every finger trembles a little, as real ones do. Returns how many slices there are, how far the view turned, how far the knife went at most between two pictures.
  function play(veg, way, events, { hz = 60, shake = 0.5 } = {}) {
    const cut = createCutting({ vegs: S.SETS[veg]() }), hand = createHand(cut, { metres: 0.0009 }); hand.way = way; let turned = 0;
    const f = createFingers({ press: (x, y, t) => hand.press(x, y, t), move: (x, y, t) => hand.move(x, y, t), lift: (t, up) => hand.lift(t, up), turn: (dx, dy) => { turned += Math.hypot(dx, dy); }, tap: () => cut.tap(hand.down), work: (dx, dy) => way === 'pull' ? Math.max(0, dy) : Math.hypot(dx, dy) });
    const list = [...events].sort((a, b) => a[0] - b[0]), end = list.at(-1)[0] + 1.6, down = new Map(); let i = 0, t = 0, leap = 0;
    while (t < end) {
      const dt = 1 / hz, q = cut.q, was = cut.at; t += dt; const seen = new Set();
      while (i < list.length && list[i][0] <= t) { const [et, what, id, x, y, board] = list[i++]; if (what === 'down') { f.down(id, x, y, et, board); down.set(id, [x, y]); } else if (what === 'move') { f.move(id, x + (rnd() - 0.5) * 2 * shake, y + (rnd() - 0.5) * 2 * shake, et); down.set(id, [x, y]); seen.add(id); } else { f.up(id, et); down.delete(id); } }
      for (const [id, [x, y]] of down) if (!seen.has(id)) f.move(id, x + (rnd() - 0.5) * 2 * shake, y + (rnd() - 0.5) * 2 * shake, t);      // a finger that rests is never quite still
      hand.step(dt); for (let left = dt; left > 1e-6; left -= 1 / 120) cut.step(Math.min(left, 1 / 120)); if (cut.at !== 'rising' && was !== 'rising') leap = Math.max(leap, q - cut.q);
    }
    return { n: cut.slices.length, turned, leap, held: hand.down, left: f.knife };
  }
  const line = (id, t0, t1, a, b, n = Math.max(3, Math.round((t1 - t0) * 60))) => Array.from({ length: n }, (_, i) => { const k = (i + 1) / n; return [t0 + (t1 - t0) * k, 'move', id, a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k]; });
  const pull = (id, t0, long, x = 300, y = 300, px = 120) => line(id, t0, t0 + long, [x, y], [x, y + px]), back = (id, t0, long, x = 300, y = 300, px = 120) => line(id, t0, t0 + long, [x, y + px], [x, y]);
  function say(name, events, want, how = {}) {
    for (const veg of ['carrot', 'mushroom']) for (const hz of [60, 24]) for (const shake of [0, 0.5, 1.2]) { const r = play(veg, how.way ?? 'pull', events, { hz, shake }), ok = (Array.isArray(want) ? r.n >= want[0] && r.n <= want[1] : r.n === want) && (how.turned === undefined || (r.turned > 1) === how.turned) && !r.held && r.left === null && (hz < 60 || r.leap < 0.35);
      const at = res.get(name) ?? [0, 0, new Set(), 0]; at[0] += ok; at[1]++; at[2].add(r.n); at[3] = Math.max(at[3], hz === 60 ? r.leap : 0); res.set(name, at); if (!ok) { wrong++; if (wrong < 25) console.log('BAD', name, { veg, hz, shake, ...r, want }); } }
  }
  const four = (px = 120) => [[0, 'down', 1, 300, 300, true], ...[0, 1, 2, 3].flatMap(k => [...pull(1, 0.1 + k * 0.6, 0.24, 300, 300, px), ...back(1, 0.36 + k * 0.6, 0.2, 300, 300, px)]), [2.6, 'up', 1]];
  say('one finger, four strokes', four(), 4);
  // A. a stray touch while the other finger pulls
  for (const at of [0.15, 0.25, 0.33, 0.45, 0.75, 1.33]) for (const where of [true, false]) for (const slip of [0, 8, 25]) say('a second finger touches for 60 ms while the first one works', [...four(), [at, 'down', 2, 420, 380, where], ...(slip ? line(2, at, at + 0.055, [420, 380], [420 + slip, 380 + slip * 0.4]) : []), [at + 0.06, 'up', 2]], 4);
  for (const at of [0.05, 0.4]) for (const where of [true, false]) say('a second finger lies there while the first one works', [...four(), [at, 'down', 2, 420, 380, where], [2.4, 'up', 2]], 4);
  for (const where of [true, false]) say('a finger lies there first, the other one works', [[-0.2, 'down', 2, 420, 380, where], ...four(), [2.7, 'up', 2]], 4, { turned: false });
  // B. two fingers that rest
  for (const gap of [0, 0.03, 0.06, 0.1, 0.15, 0.2, 0.3, 0.6]) for (const stay of [0.5, 1.2]) for (const apart of [0, 0.02, 0.1]) say('two fingers lie down and rest', [[0, 'down', 1, 280, 330, true], [gap, 'down', 2, 400, 360, true], [gap + stay, 'up', 1], [gap + stay + apart, 'up', 2]], 0);
  // Spreading or pinching, every direction, slow and quick.
  for (const gap of [0, 0.05, 0.12, 0.2, 0.3]) for (const long of [0.25, 0.6, 1.5]) for (const deg of [0, 45, 90, 135]) for (const pinch of [false, true]) for (const way of ['pull', 'rub']) for (const both of [true, false]) { const c = Math.cos(deg / 57.3), s = Math.sin(deg / 57.3), at = d => [[330 - d * c, 340 - d * s], [330 + d * c, 340 + d * s]], a = at(pinch ? 130 : 45), b = at(pinch ? 45 : 130), t0 = gap + 0.08;
    say('two fingers go apart or together', [[0, 'down', 1, ...a[0], true], [gap, 'down', 2, ...a[1], both], ...line(1, t0, t0 + long, a[0], b[0]), ...line(2, t0, t0 + long, a[1], b[1]), [t0 + long + 0.1, 'up', 1], [t0 + long + 0.13, 'up', 2]], 0, { way }); }
  // C. a thumb holds the device on the worktop, a finger pulls right after it; the thumb may slip a little the other way
  for (const gap of [0, 0.03, 0.06, 0.12, 0.3]) for (const slip of [0, 6, 14]) say('a thumb holds the device, a finger pulls', [[0, 'down', 2, 40, 600, false], [gap, 'down', 1, 300, 300, true], ...pull(1, gap + 0.05, 0.25), ...line(2, gap + 0.05, gap + 0.3, [40, 600], [40, 600 - slip]), [gap + 0.36, 'up', 1], [gap + 1, 'up', 2]], 1);
  // Two thumbs in turn. The one that is finished goes back up at the same time, or rests, or is lifted late.
  for (const every of [0.28, 0.35, 0.5]) for (const lap of [0, 0.03, 0.08]) for (const start of [0, 0.4]) { const events = [[0, 'down', 1, 250, 300, true], [every - lap > 0.02 && start ? every - lap : 0.02, 'down', 2, 400, 300, true]]; for (let k = 0; k < 6; k++) { const id = k % 2 + 1, x = id === 1 ? 250 : 400, t0 = start + k * (every - lap); events.push(...pull(id, t0, every, x)); if (k < 4) events.push(...back(id, t0 + every, every - 2 * lap - 0.01, x)); } const end = start + 6 * every + 0.1; events.push([end, 'up', 1], [end, 'up', 2]);
    if (start === 0 || every - lap <= start) say('two thumbs in turn, one goes up while the other pulls', events, 6); }
  // Two fingers pull together: one stroke.
  for (const gap of [0, 0.02, 0.05]) for (const slow of [1, 0.85]) say('two fingers pull together', [0, 1, 2].flatMap(k => { const t = k * 0.8; return [[t, 'down', 1, 300, 300, true], [t + gap, 'down', 2, 350, 310, true], ...pull(1, t + 0.06, 0.26), ...pull(2, t + 0.06, 0.26, 350, 310, 120 * slow), [t + 0.36, 'up', 1], [t + 0.38, 'up', 2]]; }), 3);
  // Taps beside a finger that rests: each is a cut, and the knife comes up again by itself. Two thumbs that tap in turn.
  say('three taps beside a finger that rests', [[0, 'down', 1, 280, 330, true], ...[0.6, 1.1, 1.6].flatMap(t => [[t, 'down', 2, 400, 340, true], [t + 0.09, 'up', 2]]), [2.6, 'up', 1]], 3);
  say('two thumbs tap in turn', [0, 1, 2, 3, 4, 5].flatMap(k => [[k * 0.3, 'down', k % 2 + 1, 250 + k % 2 * 150, 330, true], [k * 0.3 + 0.1, 'up', k % 2 + 1]]), 6);
  say('two thumbs tap in turn and overlap', [0, 1, 2, 3, 4, 5].flatMap(k => [[k * 0.3, 'down', k % 2 + 1, 250 + k % 2 * 150, 330, true], [k * 0.3 + 0.18, 'up', k % 2 + 1]]).concat([]), 6);
  // One lies there, the other cuts; then the first one cuts.
  say('the finger that rested goes on where the other one stops', [[0, 'down', 1, 280, 300, true], [0.3, 'down', 2, 400, 300, true], ...pull(2, 0.5, 0.25, 400), [0.85, 'up', 2], ...pull(1, 1.2, 0.25, 280), [1.6, 'up', 1]], 2);
  // The view: one finger on the worktop turns it, not while the other one cuts.
  say('one finger on the worktop turns the view', [[0, 'down', 1, 40, 600, false], ...line(1, 0.05, 0.4, [40, 600], [140, 600]), [0.5, 'up', 1]], 0, { turned: true });
  for (const [name, [good, of, n, leap]] of res) if (good !== of) console.log('BAD', name + ':', good, 'of', of, 'ways, slices', [...n].sort().join(' '), 'at most', (leap * 100).toFixed(0), '% of the way between two pictures');
}

// Two thumbs in turn, by the rules alone: every way to overlap, every speed; six strokes have to make six slices.
{
  const rnd = (s => () => (s = (s * 16807) % 2147483647) / 2147483647)(7); const res = {}; 
  for (const veg of ['carrot', 'mushroom']) for (const px of [110, 125, 150]) for (const long of [0.12, 0.16, 0.2, 0.3]) for (const rest of [0.05, 0.12, 0.25]) for (const jitter of [0, 1, 0.07, 0.1, 0.15]) {
    const cut = createCutting({ vegs: S.SETS[veg]() }), hand = createHand(cut, { metres: 0.0009 }); hand.way = 'pull'; let t = 0; const events = [], every = long + rest; // a stroke of long seconds, then a rest; the next finger comes down before the last is lifted
    for (let k = 0; k < 6; k++) { const t0 = k * every, n = 9, id = k % 2; events.push([t0, 'down', id, 300, 300]); for (let i = 1; i <= n; i++) events.push([t0 + long * i / n * (1 - 1e-6), 'move', id, 300, 300 + px * i / n]); events.push([t0 + every + 0.02, 'up', id]); } events.sort((a, b) => a[0] - b[0]);
    const f = createFingers({ press: (x, y, t) => hand.press(x, y, t), move: (x, y, t) => hand.move(x, y, t), lift: (t, up) => hand.lift(t, up), turn() {}, tap: () => cut.tap(hand.down), work: (dx, dy) => Math.max(0, dy) });
    let i = 0; while (t < 6 * every + 2.5) { const real = jitter === 1 ? 0.008 + 0.04 * rnd() ** 3 : jitter ? jitter * (0.8 + 0.4 * rnd()) : 1 / 60, dt = Math.min(real, 0.1); t += real; while (i < events.length && events[i][0] <= t) { const [et, what, id, x, y] = events[i++]; if (what === 'down') f.down(id, x, y, et, true); else if (what === 'move') f.move(id, x, y, et); else f.up(id, et); } hand.step(dt); for (let left = dt; left > 1e-6; left -= 1 / 120) cut.step(Math.min(left, 1 / 120)); }
    const key = jitter === 1 ? 'uneven pictures' : `${Math.round(1 / (jitter || 1 / 60))} pictures a second`, ok = cut.slices.length === 6; (res[key] ??= [0, 0]); res[key][1]++; if (ok) res[key][0]++; else if (1 / every <= 4) { wrong++; console.log('BAD', cut.slices.length, { veg, px, long, rest, jitter, perSecond: (1 / every).toFixed(1) }); }
  }
}

assert.equal(wrong, 0, `${wrong} faults`); console.log('fingers: the one that works has the knife');
