// 布怎樣落在床和身體上：先鋪平，再慢慢垂下、起皺，不穿過身體。
// How a cloth falls over a bed and whoever lies in it. Only sums, no three.js; src/covers.js draws it.
// Places are [w, v, h] in metres: w from the foot of the bed towards the head, v across, h over the floor.
//
//   const cloth = createCloth({ rows, cols, step, wide: [v0, v1], low })     row 0 hangs over the foot, the last row is the edge at the neck. low: how far down it may hang
//   cloth.lay(rim, high, to, foot)      flat over everything. to: its edges end at this height, else they hang as long as they are. foot(v): where it bends down at the foot, less than 0 where feet reach over the end. rim: where its edge at the neck lies (w). high(w, v): how high mattress or body is there
//   cloth.fall(high)          one round of falling: about 60 of them and it has folds
//   cloth.feet(foot)          the feet lie somewhere else now: where it bends down at the foot, as for lay()
//   cloth.at                  the places, three numbers for each point, row by row

// 可以改：THICK 是被子離身體多遠（公尺）；SLACK 是布比需要的長多少，越大皺紋越多；FALL 是每一輪往下掉多少；GRIP 是布貼着身體時有多不容易滑動，0 到 1。
export const THICK = 0.024, SLACK = 1.03, FALL = 0.0035, GRIP = 0.6;
const none = () => 0;
const FAST = 0.02, SAG = 0.03;      // metres: at most in one round; how much lower than laid a point may come to hang, or its own weight would pull it as long as rubber

export function createCloth({ rows, cols, step, wide: [v0, v1], low }) {
  const n = rows * cols, at = new Float32Array(n * 3), was = new Float32Array(n * 3), least = new Float32Array(n), hung = new Float32Array(cols), start = (v0 + v1) / 2 - (cols - 1) * step / 2, rest = step * SLACK, cross = rest * Math.SQRT2;
  const inside = v => Math.min(v1, Math.max(v0, v)); let edge = 0, end = none; const hem = Math.min(0.03, low);
  // Two points that belong `long` apart. Pulled apart they come back by `far`, pushed together by `near`.
  function hold(i, j, long, far, near) {
    i *= 3; j *= 3; const x = at[j] - at[i], y = at[j + 1] - at[i + 1], z = at[j + 2] - at[i + 2], d = Math.sqrt(x * x + y * y + z * z) || 1e-6, k = (d - long) / d * 0.5 * (d > long ? far : near); if (!k) return;
    at[i] += x * k; at[i + 1] += y * k; at[i + 2] += z * k; at[j] -= x * k; at[j + 1] -= y * k; at[j + 2] -= z * k;
  }
  return {
    at, rows, cols, start,
    lay(rim, high, to = null, foot = none) {
      edge = rim; end = foot;
      for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
        const k = (r * cols + c) * 3, w = rim - (rows - 1 - r) * step, v = start + c * step, side = inside(v), stop = end(side), across = Math.abs(v - side), over = Math.max(across, stop - w, 0);      // what is beyond the edge hangs down
        at[k] = Math.max(stop, w); at[k + 1] = side; at[k + 2] = high(at[k], side) + THICK; if (over) at[k + 2] = to === null ? Math.max(hem, at[k + 2] - over) : at[k + 2] - (at[k + 2] - to) * Math.min(1, across >= stop - w ? across / (v0 - start) : (stop - w) / (stop - rim + (rows - 1) * step));
      }
      for (let c = 0; c < cols; c++) hung[c] = at[c * 3]; was.set(at); for (let i = 0; i < n; i++) least[i] = Math.max(hem, at[i * 3 + 2] - SAG);
    },
    feet(foot) { end = foot; },
    fall(high, keep = 0.9) {
      for (let k = 0; k < n * 3; k++) { const d = Math.max(-FAST, Math.min(FAST, (at[k] - was[k]) * keep)); was[k] = at[k]; at[k] += d - (k % 3 === 2 ? FALL : 0); }
      for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
        const i = r * cols + c, right = c < cols - 1, up = r < rows - 1; if (right) hold(i, i + 1, rest, 1, 0.5); if (up) hold(i, i + cols, rest, 1, 0.5); if (right && up) { hold(i, i + cols + 1, cross, 0.5, 0.15); hold(i + 1, i + cols, cross, 0.5, 0.15); }
        if (c < cols - 3) hold(i, i + 3, rest * 3, 0, 0.2); if (r < rows - 3) hold(i, i + 3 * cols, rest * 3, 0, 0.2);      // it doesn't like sharp bends
      }
      for (let c = 0; c < cols; c++) { const k = ((rows - 1) * cols + c) * 3; at[k] = was[k] = edge; }      // the edge at the neck stays where it was pulled to
      for (let c = 0; c < cols; c++) { const most = Math.max(hung[c], end(inside(at[c * 3 + 1]))); if (at[c * 3] > most) at[c * 3] = was[c * 3] = most; }      // nobody pulls it up from the foot, it is tucked in there
      for (let k = 0; k < n * 3; k += 3) {
        const w = at[k], v = at[k + 1], stop = end(inside(v)), out = Math.max(v0 - v, v - v1, stop - w); if (at[k + 2] < least[k / 3]) at[k + 2] = least[k / 3]; if (out >= 0) continue;
        const h = high(w, v) + THICK, deep = h - at[k + 2]; if (deep <= 0) continue; const side = Math.min(v - v0, v1 - v);
        if (deep > 0.03 && Math.min(side, w - stop) < 0.05) { if (w - stop < side) at[k] = stop; else at[k + 1] = v - v0 < v1 - v ? v0 : v1; continue; }      // beside the bed it slides off instead of up
        at[k + 2] = was[k + 2] = h; was[k] += (at[k] - was[k]) * GRIP; was[k + 1] += (at[k + 1] - was[k + 1]) * GRIP;
      }
    },
  };
}

// How high a body is, on a grid of CELL metres. put() one point after the other, done() closes the gaps between them and gives high(w, v) for createCloth.
const CELL = 0.02, OVER = 0.3;      // OVER: how far beyond the foot of the bed feet are looked at
export function createRelief(long, [v0, v1], bed) {
  const rows = Math.ceil((long + OVER) / CELL) + 1, first = Math.round(OVER / CELL), cols = Math.ceil((v1 - v0) / CELL) + 1, map = new Float32Array(rows * cols);
  return {
    // Where feet reach over the end of the bed: foot(v) for lay().
    foot() {
      let a = new Float32Array(cols); for (let c = 0; c < cols; c++) for (let r = 0; r < first + 2; r++) if (map[r * cols + c] > 0) { a[c] = r * CELL - OVER - 0.04; break; }
      for (let t = 0; t < 14; t++) { const b = a.slice(); for (let c = 0; c < cols; c++) { const l = b[Math.max(0, c - 1)], r = b[Math.min(cols - 1, c + 1)]; a[c] = t < 2 ? Math.min(b[c], l, r) : Math.min(b[c], (l + r) / 2); } }
      return v => a[Math.max(0, Math.min(cols - 1, Math.round((v - v0) / CELL)))];
    },
    clear() { map.fill(0); },
    put(w, v, h) { const r = Math.round((w + OVER) / CELL), c = Math.round((v - v0) / CELL); if (r < 0 || c < 0 || r >= rows || c >= cols) return; const k = r * cols + c; if (h > map[k]) map[k] = h; },
    done() {
      let a = map.map((h, k) => k >= first * cols ? Math.max(h, bed) : h), b;
      for (let t = 0; t < 2; t++) { b = a.slice(); for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) { let m = 0; for (let i = Math.max(0, r - 1); i <= Math.min(rows - 1, r + 1); i++) for (let j = Math.max(0, c - 1); j <= Math.min(cols - 1, c + 1); j++) m = Math.max(m, b[i * cols + j]); a[r * cols + c] = m; } }
      for (let t = 0; t < 3; t++) { b = a.slice(); for (let r = 1; r < rows - 1; r++) for (let c = 1; c < cols - 1; c++) { const k = r * cols + c; a[k] = Math.max(b[k], (b[k - 1] + b[k + 1] + b[k - cols] + b[k + cols] + 4 * b[k]) / 8); } }      // a soft slope for the cloth to rest on
      return (w, v) => {
        const y = Math.max(0, Math.min(rows - 1.001, (w + OVER) / CELL)), x = Math.max(0, Math.min(cols - 1.001, (v - v0) / CELL)), r = y | 0, c = x | 0, p = y - r, q = x - c, k = r * cols + c;
        return (a[k] * (1 - q) + a[k + 1] * q) * (1 - p) + (a[k + cols] * (1 - q) + a[k + cols + 1] * q) * p;
      };
    },
  };
}
