// 切菜的規則：手動多少，刀走多少；碰到皮、切進去、碰到砧板、切片倒下。這裏沒有畫面也沒有聲音，所以可以用程式檢查。
// How cutting works: how far the knife goes for how far the hand goes, where it meets the skin, goes through, reaches the board, and how the slices come to lean on each other.
// No picture and no sound in here, so that a program can go through it. Metres and seconds.
//
//   const cut = createCutting({ vegs, on }); cut.hold(true); cut.pull(0.2); cut.step(dt); cut.hold(false); cut.tap();
//   pull(d): the hand went d strokes down, or up when negative. One stroke is the way from the very top to the board while nothing is in the way.
//   on(what, { ... }): 'touch' the knife meets the vegetable, 'skin' the skin gives way, 'through' every bit of the way inside, 'give' the last part splits (board: in how many seconds), 'board', 'slice', 'lands'.
import { clamp, smooth } from '../maths.js';

// 可以改：thick 平常一片多厚，least 和 most 是最薄和最厚；ratio 手走一段時刀在菜裏走多少（1 是完全沒有阻力，越小越硬）；skin 是剛碰到皮的時候，skinDeep 是皮有多深；
// give 切到多深時剩下的會自己裂開；spread 刀把切好的推開多少（一片厚度的幾成）；dent 皮破之前會被壓下去多少；bounce 倒下時輕輕彈一下。
export const FEEL = {
  carrot: { thick: 0.010, least: 0.004, most: 0.018, ratio: 0.55, skin: 0.30, skinDeep: 0.07, give: 0.84, spread: 0.30, dent: 0, bounce: 0.05 },
  mushroom: { thick: 0.0064, least: 0.0035, most: 0.012, ratio: 0.88, skin: 0.55, skinDeep: 0.10, give: 0.95, spread: 0.75, dent: 0.0022, bounce: 0.015 },
};
// 可以改：HOVER 刀停在菜上面多高（1 是舉到最高）；RISE 放手後幾秒回到上面；TAP 點一下時刀一秒走幾刀；QUICK 手太快時刀一秒最多補幾刀；STEEP 刀舉到最高時有多斜（弧度）；AWAY 刀往前伸多少（公尺），菜就會靠近刀柄；SLIDE 切下去時刀往前滑多少；MOVE 刀移到下一個位置有多快（越大越快，70 大約是十四分之一秒；沒有人在等的時候慢一點，走得遠的時候也慢一點）。
export const HOVER = 0.13, RISE = 0.22, TAP = 5.2, QUICK = 9, STEEP = 0.54, AWAY = 0.026, SLIDE = 0.018, MOVE = 70;
// The knife waits this high over the vegetable, in strokes, until it is less than NEAR metres beside its next place.
const LOW = 0.012, NEAR = 0.0008;

// The knife's edge as points from the heel to the tip, [height, z], when it lies flat: straight, then rising towards the tip. It turns on that curve like a rocking chair, so the lowest point is always on the board.
const EDGE = Array.from({ length: 41 }, (_, i) => { const z = 0.098 - 0.202 * i / 40, k = clamp((-0.02 - z) / 0.084); return [0.0135 * k ** 2.2, z]; });
// q: 0 on the board, 1 all the way up. How steep it stands, how high it has to be lifted for that, how far it is from its place along the edge.
export function pose(q) { const a = q * STEEP, c = Math.cos(a), s = Math.sin(a); let low = 1; for (const [y, z] of EDGE) low = Math.min(low, y * c + z * s); return { steep: a, up: -low, slide: SLIDE * (q - 0.5) - AWAY }; }
// The height of the edge above any z, for one q.
export function edgeAt(q) { const { steep, up, slide } = pose(q), c = Math.cos(steep), s = Math.sin(steep), pts = EDGE.map(([y, z]) => [y * c + z * s + up, z * c - y * s + slide]); return z => { if (z >= pts[0][1]) return pts[0][0] + (z - pts[0][1]) * Math.tan(steep); for (let i = 1; i < pts.length; i++) if (z >= pts[i][1]) { const a = pts[i], b = pts[i - 1], k = clamp((z - a[1]) / (b[1] - a[1])); return a[0] + (b[0] - a[0]) * k; } return pts.at(-1)[0]; }; }
// How high the knife is when its edge just touches an outline.
export function meets(outline) { let lo = 0, hi = 1; for (let k = 0; k < 16; k++) { const q = (lo + hi) / 2, h = edgeAt(q); let touches = false; for (let i = 0; i < outline.length && !touches; i += 2) touches = outline[i] > h(outline[i + 1]); if (touches) lo = q; else hi = q; } return hi; }

// A slice seen from the front, as a shape with corners: its lower right corner is 0, x to the right, y up.
export function side(veg, x0, x1) { const low = [], high = []; for (const k of [0, 0.03, 0.15, 0.5, 0.85, 0.97, 1]) { const x = x0 + (x1 - x0) * k, o = veg.outline(x, 32); let a = 1, b = 0; for (let i = 0; i < o.length; i += 2) { a = Math.min(a, o[i]); b = Math.max(b, o[i]); } low.push([x - x1, a]); high.push([x - x1, b]); } const least = Math.min(...low.map(p => p[1])); return { low: least, shape: [...low, ...high.reverse()].map(([x, y]) => [x, y - least]) }; }
// The same shape fallen to the right by an angle, and lowered or lifted until it lies on the board. down: by how much.
function fallen(shape, turn) { const c = Math.cos(turn), s = Math.sin(turn), out = shape.map(([x, y]) => [x * c + y * s, y * c - x * s]), down = Math.min(...out.map(p => p[1])); return { down, out: out.map(([x, y]) => [x, y - down]) }; }
const cross = (p, q, r) => (q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]), meet = (A, B) => A.some((p, i) => { const q = A[(i + 1) % A.length]; return B.some((r, j) => { const s = B[(j + 1) % B.length]; return cross(p, q, r) * cross(p, q, s) < 0 && cross(r, s, p) * cross(r, s, q) < 0; }); });
// How far a slice falls over before it leans on the one before it, whose shape lies there already, gap further right. The angles are a hair less than that, so that they never go into each other.
export function leans(shape, before, gap) { const flat = Math.PI / 2, B = before?.map(([x, y]) => [x + gap, y]); let t = 0; if (B) while (t < flat && !meet(fallen(shape, t + 0.01).out, B)) t += 0.01; else t = flat; if (t < flat) t = Math.max(0, t - 0.02); else t = flat; return { turn: t, ...fallen(shape, t) }; }

// A number between -1 and 1 that belongs to one slice and stays the same.
export const own = (i, k = 0) => { const s = Math.sin(i * 127.1 + k * 311.7 + 9.3) * 43758.5453; return (s - Math.floor(s)) * 2 - 1; };

export function createCutting({ vegs, on = () => {} }) {
  // at: where the knife is. 'above' it may go down, 'inside', 'giving' the rest splits by itself, 'rising' it has to come out over the vegetable before the next cut, 'done' nothing left.
  // deepest: how far this place is cut already, there the knife goes freely. alone: the knife still finishes by itself what a tap or a quick stroke began, although a hand is there again. owed: what that hand wants meanwhile; the knife does it afterwards, at QUICK strokes a second, so that it never jumps.
  // clear: how high the knife has to be before it may go to the next place: over what is left standing here and over the next place. drift: how fast it goes there, far: how far that was when it set out. ticks: how many small sounds of the way through there were. shove: how far everything that is cut has been pushed so far, on its way to pushed.
  const s = { time: 0, q: 1, x: 0, to: 0, at: 'above', held: false, alone: false, owed: 0, taps: 0, aside: 0, deepest: 1, pushed: 0, shove: 0, made: 0, clear: 0, drift: 0, far: 0, ticks: 0, slices: [], open: null, veg: 0, end: vegs[0].b, meet: 0, speed: 0, rest: null };
  const veg = () => vegs[s.veg], feel = () => FEEL[veg().kind], stop = v => v.kind === 'carrot' ? v.a + 0.013 : v.a;   // the green end of a carrot stays
  // Where the next cut goes. What is left over at the end never becomes thinner than half a slice.
  function aim() {
    if (s.deepest < s.meet - 1e-6) return;                               // a cut that has begun stays where it is
    const v = veg(), f = feel(), left = s.end - stop(v), t = clamp(f.thick + s.aside, f.least, f.most), was = s.to; s.to = left < t * 1.5 ? (v.kind === 'carrot' ? stop(v) : s.end - left / 2) : s.end - t;
    s.meet = meets(v.outline(s.to, 48)); if (s.to !== was) s.deepest = s.meet; s.clear = Math.max(s.clear, s.meet);
    if (s.at === 'above') s.q = Math.max(s.q, Math.min(1, s.clear + (Math.abs(s.to - s.x) > NEAR ? LOW : 0)));   // going aside over a thicker place lifts the knife with it
  }
  const top = () => Math.min(1, Math.max(s.meet + HOVER, s.clear + 0.05));
  aim(); s.x = s.to; s.q = s.before = top();
  const BREAK = 4.2;                                                      // how fast the last part splits, in ways a second
  const enter = v => { s.x = s.to; s.drift = s.far = 0; s.at = 'inside'; s.clear = 0; s.open = { x0: s.x, x1: s.end, veg: s.veg }; if (s.deepest >= s.meet - 1e-9) { s.deepest = s.meet; s.mark = s.meet; on('touch', { kind: veg().kind, speed: v }); } };
  const out = () => { s.at = 'above'; s.open = null; };
  // The knife goes down by d. What comes back is what it could not do yet, because it is still on its way to the next place: it never jumps aside to be there in time.
  function down(d, v) {
    if (s.at === 'above') {
      const beside = Math.abs(s.to - s.x) > NEAR, floor = beside ? Math.min(1, s.clear + LOW) : s.meet, free = Math.max(0, s.q - floor); if (d <= free) { s.q -= d; return 0; }
      d -= free; s.q = Math.min(s.q, floor); if (beside) return d; enter(v);
    }
    if (s.at === 'inside') {
      const f = feel(), free = Math.min(d, s.q - s.deepest); if (free > 0) { s.q -= free; d -= free; }
      while (d > 1e-7) {
        const deep = 1 - s.q / s.meet, bit = Math.min(d, 0.01), whole = deep < f.skinDeep, k = whole ? f.skin : f.ratio; s.q -= bit * k; d -= bit; s.deepest = s.q; const now = 1 - s.q / s.meet;
        if (whole && now >= f.skinDeep) { s.mark = s.q; on('skin', { kind: veg().kind, speed: v }); }
        for (let bit; s.mark - s.q > (bit = 0.02 * (1 + 0.6 * own(s.ticks, 7)));) { s.mark -= bit; s.ticks++; if (!whole) on('through', { kind: veg().kind, speed: v * k, deep: now }); }
        if (now >= f.give) { s.at = 'giving'; if (s.taps) s.taps--; on('give', { kind: veg().kind, speed: v, board: s.q / BREAK }); return 0; }
      }
    } else if (s.at === 'rising' || s.at === 'done') s.q = Math.max(0, s.q - d);
    return 0;
  }
  function fall(x0, x1, more) {                                           // a slice comes free
    const v = veg(), n = s.slices.length, last = s.slices[n - 1], { low, shape } = side(v, x0, x1), lies = leans(shape, last?.lies, last ? last.x1 - x1 + s.pushed - last.push : 0);
    const b = { n, veg: s.veg, kind: v.kind, x0, x1, low, born: s.time, push: s.pushed, turn: lies.turn, sit: -lies.down, lies: lies.out, aside: own(n, 1) * 0.0012, twist: own(n, 2) * 0.018, down: false, ...more };
    b.falls = 0.12 + 0.06 * Math.sqrt(b.turn / 1.57); s.slices.push(b); on('slice', b); return b;
  }
  function through() {
    const v = veg(), f = feel(), x0 = s.x, x1 = s.end; on('board', { kind: v.kind, speed: s.speed }); fall(x0, x1); s.pushed += f.spread * (x1 - x0);   // the knife is a wedge: what is cut goes a little to the right
    s.end = x0; s.open = null; s.at = 'rising'; s.deepest = 1; s.clear = s.meet; s.owed = 0; s.made++;
    const over = v.kind === 'carrot' ? x0 <= stop(v) + 1e-6 : x0 - v.a < f.thick * 0.8;
    if (over) { if (v.kind !== 'carrot') s.rest = [v.a, x0, s.veg, Math.min(0.97, s.meet + 0.015)]; if (s.veg + 1 < vegs.length) { s.veg++; s.end = veg().b; } else s.last = true; }
    if (!s.last) aim();
  }
  // The last bit of a mushroom falls over once the knife is higher than it.
  function topple() { const [a, x0, i] = s.rest, now = s.veg; s.rest = null; s.veg = i; fall(a, x0, { last: true }); s.veg = now; }
  return Object.assign(s, {
    vegs, feel, top,
    hold(yes) { if (yes !== s.held) s.alone = s.at === 'rising' || yes && (s.taps > 0 || s.at === 'giving'); s.held = yes; s.owed = 0; if (!yes) { s.aside = 0; if (s.at === 'above' && !s.last) aim(); } },
    // One stroke that goes by itself, or a cut that is promised to the hand. Whoever brings the knife through, one of them is done then.
    // alone: it also comes up again by itself, although a hand rests on the knife.
    tap(alone = false) { if (s.last) return; s.taps = Math.min(3, s.taps + 1); if (alone) s.alone = true; },
    // The hand went aside while the knife is in the air: thicker or thinner.
    side(d) { const f = feel(), a = clamp(d, f.least - f.thick, f.most - f.thick); if (s.last || Math.abs(a - s.aside) < 2e-4) return; s.aside = a; if (s.at === 'above') aim(); },
    pull(d, v = Math.abs(d) * 60) {
      if (s.last && (s.at === 'rising' || s.at === 'above' || s.at === 'done')) return;                      // all is cut: the knife has left the hand
      if (d > 0) { if (s.alone || !s.taps) s.owed = Math.min(1.6, s.owed + (s.alone || s.owed > 0 ? d : down(d, v))); return; }      // a cut that is promised goes by itself: what the hand does on top of it would only make the knife jump
      if (s.at === 'giving' || s.taps) return;
      s.owed = 0; s.alone = false; s.q = Math.min(1, s.q - d); if (s.at === 'inside' && s.q > s.meet) out();
    },
    step(dt) {
      s.time += dt; const hurry = s.taps > (s.at === 'rising' ? 0 : 1) || s.held && (s.alone || s.taps > 0);   // something is waiting for the knife: a hand, or another stroke
      if (s.at === 'giving') { s.q = Math.max(0, s.q - dt * BREAK); if (!s.q) through(); }
      // a stroke that goes by itself
      else if (s.taps && (s.at === 'above' || s.at === 'inside')) { const v = hurry ? QUICK : TAP * (0.45 + 0.55 * smooth((top() - s.q) / HOVER)); down(v * dt, v); }
      else if (!s.held || s.taps || s.alone || s.last) { const up = top(); if (s.q < up) s.q = Math.min(up, s.q + dt * (0.35 + (up - s.q) * 10) * (hurry ? 0.4 : 0.2) / RISE); if (s.at === 'inside' && s.q > s.meet) out(); }
      if (s.at === 'rising') { if (s.rest && s.q > s.rest[3]) topple(); if (s.q > Math.min(0.99, s.clear + 0.03)) { s.at = s.last ? 'done' : 'above'; s.alone = s.taps > 0; } }
      if (s.owed > 0 && !s.alone && !s.taps && (s.at === 'above' || s.at === 'inside')) { const bit = Math.min(s.owed, QUICK * dt); s.owed += down(bit, QUICK * 0.6) - bit; if (s.at === 'giving') s.owed = 0; }
      // On its way to the next place, softly off and softly there. In the last bit above the vegetable it comes to exactly that place.
      if (s.at === 'above') {
        const off = s.x - s.to; s.far = Math.max(s.far, Math.abs(off)); const m = MOVE * (hurry || s.owed > 0 ? 1 : 0.7) / (1 + Math.max(0, s.far - 0.012) / 0.02), c = s.drift + m * off, k = Math.exp(-m * dt), low = Math.max(s.meet, s.clear); s.x = s.to + (off + c * dt) * k; s.drift = (s.drift - m * c * dt) * k;
        if (Math.abs(s.x - s.to) <= NEAR) { const room = NEAR * clamp((s.q - low) / LOW); s.x = clamp(s.x, s.to - room, s.to + room); if (Math.abs(s.x - s.to) < 2e-5) { s.x = s.to; s.drift = s.far = 0; s.clear = s.meet; } }
      }
      s.shove = s.pushed - s.shove < 1e-5 ? s.pushed : s.shove + (s.pushed - s.shove) * (1 - Math.exp(-dt / 0.035));
      s.speed = dt > 0 ? (s.before - s.q) / dt : 0; s.before = s.q; for (const b of s.slices) if (!b.down && s.time - b.born >= b.falls) { b.down = true; on('lands', b); }
    },
    // How many strokes of the hand are still missing until the rest splits by itself. Nothing to finish: endless.
    left() { const f = feel(); if (s.last || s.at === 'giving' || s.at === 'rising' || s.at === 'done') return Infinity; const from = s.at === 'above' ? s.deepest : Math.min(s.q, s.deepest), deep = 1 - from / s.meet; return Math.max(0, s.q - from) + s.meet * (Math.max(0, f.skinDeep - deep) / f.skin + (f.give - Math.max(deep, f.skinDeep)) / f.ratio); },
    // How many strokes of the hand it takes from the top down through the vegetable here; round: and up again. back: how much faster it goes up. due: how many cuts are certain already, made or begun by themselves.
    need() { const f = feel(); return HOVER + s.meet * (f.skinDeep / f.skin + (f.give - f.skinDeep) / f.ratio); }, round(back = 1) { return this.need() + top() / back; }, due: () => s.made + s.taps + (s.at === 'giving' ? 1 : 0),
    // How far the top is pressed in before the skin gives way, in metres.
    dent() { const f = feel(), deep = s.at === 'inside' ? 1 - s.deepest / s.meet : 0; return !f.dent || deep <= 0 ? 0 : f.dent * (deep < f.skinDeep ? deep / f.skinDeep : Math.max(0, 1 - (deep - f.skinDeep) / 0.08)); },
    // Where a slice is now: how far it has fallen, how far it was pushed, how high its lower right corner is.
    where(b) { const t = s.time - b.born, k = clamp(t / b.falls), back = k < 1 ? 0 : FEEL[b.kind].bounce * b.turn * Math.exp(-(t - b.falls) * 16) * Math.abs(Math.sin((t - b.falls) * 26)); return { turn: b.turn * k * k - back, push: s.shove - b.push, y: b.low + (b.sit - b.low) * smooth(k), k }; },
  });
}
