// 看影片時旁邊的小窗：從前面看沙發上的大家。影片放哪裏、小窗放哪裏、鏡頭站哪裏。
// Company while you watch: a live view of whoever sits with you, beside the player or below it, never on it. Only sums; tube.js uses them and src/main.js draws.
//   layout([W, H], { row, edges, ended })   where the player and the view of the sofa stand, [x, y, w, h] in points
//   small([W, H], edges)                    where the player floats while you walk about
//   points(body, seat, tall)                what of somebody has to be in the picture: all of you, at least the head and shoulders of the others
//   stand(people, aspect, free)             where the lens stands so that they all are: { from, to, fov }, or null. With no place for all of them, those who sit furthest away are left out
import { clamp, D } from '../maths.js';

// 可以改：SIDE 是小窗佔畫面多寬（手機橫放或電腦），SLIM 和 BROAD 是它最窄、最寬幾點；TALL 是畫面寬是高的幾倍以下，小窗就放到影片下面；DEEP 是小窗在下面時，高最多是寬的幾倍（再高只會多畫沙發，手機比較累）；GAP 是兩個畫面中間留幾點。
const SIDE = 0.215, SLIM = 168, BROAD = 460, TALL = 1.15, DEEP = 1.3, GAP = 4, SHAPE = 16 / 9, HAIR = 2, LEAST = 200;
// 可以改：FOV 是小窗的鏡頭看多寬（角度）；NEAR、FAR 是離大家最近、最遠幾公尺；HIGH 是比坐墊高多少公尺；TURNS 是可以從正面往旁邊轉幾度。
const FOV = 44, NEAR = 1.5, FAR = 3.9, HIGH = 1.15, TURNS = [0, 12, -12, 24, -24, 36, -36, 48, -48, 58, -58];

// row: how many points the row with the link needs at the bottom. edges: [left, top, right, bottom], what the device keeps for itself (camera hole, round corners).
export function layout([W, H], { row = 0, edges: [l, t, r, b] = [0, 0, 0, 0], ended = false } = {}) {
  // Upright, the player keeps a hair's breadth from both sides: where it hides the whole width of the picture, Chrome cuts as much off the picture's other end.
  const w = W - l - r - (W / H < TALL ? 2 * HAIR : 0), h = H - t - (row ? Math.max(row, b) : 0); if (ended) return { tube: null, sofa: [0, 0, W, H] };
  if (W / H < TALL) { const high = w / SHAPE, y = t + high + GAP; return high < LEAST || h - high - GAP < 120 ? null : { tube: [l + HAIR, t, w, high], sofa: [0, y, W, Math.min(W * DEEP, H - y - (row ? Math.max(row, b) : 0))] }; }
  const side = clamp(W * SIDE, SLIM, BROAD), high = Math.min(h, (w - side - GAP) / SHAPE), wide = high * SHAPE; if (high < LEAST) return null;
  const y = t + (h - high) / 2; return { tube: [l, y, wide, high], sofa: [l + wide + GAP, y, W - l - wide - GAP, high] };
}

// While you walk about, the player floats small where nothing else of ours stands: under the buttons on an upright phone, between the name of the room and the buttons on one lying on its side, at the left on a large page. [x, y, w, h], or null where the page is too small.
// 可以改：FLOAT 是小浮窗最窄、最寬幾點（YouTube 規定高最少 200 點，所以最窄是 356）；BUTTONS 是右上角那一排按鈕佔幾點。
const FLOAT = [356, 480], BUTTONS = 270, ROW = 56;
export function small([W, H], [l, t, r, b] = [0, 0, 0, 0]) {
  const w = Math.min(W - l - r - 2 * HAIR, clamp(W * 0.3, ...FLOAT)), h = w / SHAPE, up = W / H < TALL, x = up ? l + (W - l - r - w) / 2 : H < 560 ? Math.min(l + (W - l - r - w) / 2, W - r - BUTTONS - w) : l + 16, y = t + (up ? 112 : H < 560 ? 8 : 84);
  return h < LEAST || x < l || y + h + ROW > H - b ? null : [x, y, w, h];
}

// body: { x, y, z }, seat: { facing, h, pose, flat }, tall: metres. In front of the hips is where the knees are; the back goes over as far as the seat leans.
// 可以改：WIDE 是身體中間往左右各留幾公尺，手肘和抱着的 Lumo 才不會被切掉。
const WIDE = 0.34;
export function points({ x, y, z }, { facing, h = 0, pose, flat, lean = 0 }, tall = 1.65) {
  const s = Math.sin(facing), c = Math.cos(facing), k = tall / 1.65, at = (ahead, up, side = 0) => [x + (s * ahead + c * side) * k, y + h + up * k, z + (c * ahead - s * side) * k];
  const back = (t, side) => at(-Math.sin(lean * D) * t, 0.12 + Math.cos(lean * D) * t, side), lies = pose === 'lie' || flat, least = lies ? [at(-0.85, 0.25), at(0, 0.3)] : [back(0.8), back(0.62, 0.14), back(0.62, -0.14), back(0.4, 0.2), back(0.4, -0.2)];
  return lies ? { least, head: at(-0.75, 0.2), all: [at(-0.85, 0.25), at(0, 0.3, WIDE), at(0, 0.3, -WIDE), at(0.5, 0.1)] } : { least, head: back(0.65), all: [...least, at(0.1, 0.3, WIDE), at(0.1, 0.3, -WIDE), at(0.45, 0.45)] };
}

// people: the first is you, each as points() says, with `facing`. free(from, to): whether nothing is in between and the lens is inside the room.
// tight: in a narrow picture your elbows may be cut off too, before anybody is left out.
// Of all places round the front it takes the nearest that has everybody in the picture and nobody before somebody else's face; straight on if two are as good.
export function stand(people, aspect, free = () => true, tight = false) {
  const [you] = people, half = Math.tan(FOV * D / 2), all = people.flatMap((p, i) => i || tight ? p.least : p.all), low = Math.min(...all.map(p => p[1])), mid = [0, 1, 2].map(i => (Math.min(...all.map(p => p[i])) + Math.max(...all.map(p => p[i]))) / 2); let best = null;
  for (const turn of TURNS) for (let far = NEAR; far <= FAR; far += 0.1) {
    const a = you.facing + turn * D, from = [mid[0] + Math.sin(a) * far, low + HIGH, mid[2] + Math.cos(a) * far], v = mid.map((q, i) => q - from[i]), len = Math.hypot(...v), f = v.map(q => q / len), flat = Math.hypot(f[0], f[2]), side = [-f[2] / flat, 0, f[0] / flat], up = [side[1] * f[2] - side[2] * f[1], side[2] * f[0] - side[0] * f[2], side[0] * f[1] - side[1] * f[0]];
    const see = p => { const q = p.map((n, i) => n - from[i]), z = q[0] * f[0] + q[1] * f[1] + q[2] * f[2], on = w => (q[0] * w[0] + q[1] * w[1] + q[2] * w[2]) / z / half; return [on(side) / aspect, on(up), z]; };
    if (!all.every(p => { const [x, y, z] = see(p); return z > 0.4 && Math.abs(x) < 0.94 && Math.abs(y) < 0.86; })) continue; if (!free(from, mid)) break;
    const heads = people.map(p => see(p.head)); let hides = 0; for (let i = 0; i < heads.length; i++) for (let j = 0; j < i; j++) hides += Math.max(0, 0.26 / half / Math.min(heads[i][2], heads[j][2]) - Math.abs(heads[i][0] - heads[j][0]) * aspect);
    const cost = far + turn * turn * 6e-4 + hides * 3 + (heads.some(h => h[2] < heads[0][2] - 0.1) ? 0.4 : 0); if (!best || cost < best.cost) best = { cost, from, to: mid, fov: FOV }; break;
  }
  return best ?? (!tight ? stand(people, aspect, free, true) : people.length > 1 ? stand(people.slice(0, -1), aspect, free) : null);
}
