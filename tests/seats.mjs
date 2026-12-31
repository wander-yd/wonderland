// node tests/seats.mjs : whatever looks like a chair, a stool or a bench can be sat on, in the house and in every look of every room.
// It goes by what is drawn, not by names: a level top as large and as high as a seat, with room above it for somebody.
// If it fails, either give the new thing a seat (docs/guide.md, 座位) or, if nobody would sit on it, add it to OTHER with what it is.
import assert from 'node:assert/strict';
const { places, triangles } = await import('../tools/contact.mjs'), { FLOOR_Y, furniture, seats: shared } = await import('../src/layout.js'), { buildWorld, roomAt } = await import('../src/world.js'), { seatNear } = await import('../src/rest.js'), { createPlayer } = await import('../src/player.js');

// What is as high as a seat but isn't one: where, [x, z] of its middle, what it is.
const OTHER = {
  house: [[0.4, 9.6, 'low shelf'], [3.72, 9.62, 'table with a lamp'], [5.7, 3.28, 'record player'], [14.8, 0.54, 'kitchen sink'], [6.24, 0.56, 'toilet: its seat is there once the lid is up'], [17.44, 5.92, 'toilet'], [3.44, 4.12, 'toilet'], [5.4, 2.38, 'basin']],
  'daisy/den': [[0.42, 1.44, 'chest beside the bed']], 'game/esports': [[2.5, 0.36, 'shelf']],
  'game/lounge': [[0.36, 0.8, 'back of the sofa'], [0.36, 1.76, 'back of the sofa'], [0.36, 2.74, 'back of the sofa'], [0.4, 3.62, 'table with a lamp'], [4.8, 1.5, 'television bench']],
  'game/tabletop': [[0.46, 4.76, 'table with a lamp'], [0.48, 2.4, 'chess table']], 'room/snow': [[0.56, 10.76, 'paper lamp']], 'room/water': [[0.42, 9.14, 'stand of the fish tank']],
  // Their own seats: free for anybody while they are up (createOwnSeat in src/place.js, tests/life.mjs), so not in the list of the look.
  'room/study': [[3.2, 9.12, "Lotus's armchair"]], 'meta/halo': [[0.68, 7.6, 'foot of the bed'], [1.94, 6.86, "Metachan's stool"]], 'meta/orbit': [[3.06, 6.86, "Metachan's stool"], [2.36, 7.86, 'long shelf with the globe']], 'meta/maple': [[1.78, 7.66, "Metachan's stool"]],
};
const C = 0.04, LOW = 0.4, HIGH = 0.79, LEAST = 0.3, MOST = 0.62, SPACE = 0.75;      // metres: a small square of the floor, how high a seat is, how wide its shorter side, and the room above it

// Level tops of a floor, one for each thing: { x, z, w, d, h }.
function tops(T, y0) {
  const high = new Map(), all = new Map(), out = [], S = 6;
  for (let t = 0; t < T.count; t++) {
    const p = i => [0, 1, 2].map(k => T.at[t * 9 + i * 3 + k]), a = p(0), u = p(1).map((v, k) => v - a[k]), v = p(2).map((q, k) => q - a[k]), ys = [a[1], a[1] + u[1], a[1] + v[1]].map(q => q - y0); if (Math.max(...ys) < 0.3 || Math.min(...ys) > 1.7) continue;
    const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], up = n[1] > 0.85 * Math.hypot(...n);
    for (let i = 0; i <= S; i++) for (let j = 0; j <= S - i; j++) { const [x, y, z] = [0, 1, 2].map(k => a[k] + u[k] * i / S + v[k] * j / S), k = Math.floor(x / C) * 1000 + Math.floor(z / C); if (!all.has(k)) all.set(k, []); all.get(k).push(y - y0); if (up && y - y0 < 0.9) high.set(k, Math.max(high.get(k) ?? 0, y - y0)); }
  }
  for (const [k, y] of high) if (y < 0.35 || all.get(k).some(q => q > y + 0.1 && q < y + SPACE)) high.delete(k);
  const seen = new Set(); for (const k0 of high.keys()) {
    if (seen.has(k0)) continue; const own = [k0]; seen.add(k0); for (const k of own) for (const d of [1, -1, 1000, -1000]) if (high.has(k + d) && !seen.has(k + d) && Math.abs(high.get(k + d) - high.get(k)) < 0.05) { seen.add(k + d); own.push(k + d); }
    const xs = own.map(k => Math.floor(k / 1000)), zs = own.map(k => k - Math.floor(k / 1000) * 1000), [x0, x1, z0, z1] = [Math.min(...xs), Math.max(...xs) + 1, Math.min(...zs), Math.max(...zs) + 1].map(v => v * C), w = x1 - x0, d = z1 - z0, h = own.reduce((n, k) => n + high.get(k), 0) / own.length;
    if (Math.min(w, d) > LEAST && Math.min(w, d) < MOST && own.length * C * C > 0.6 * w * d && h > LOW && h < HIGH) out.push({ x: (x0 + x1) / 2, z: (z0 + z1) / 2, w, d, h });
  }
  return out;
}
const none = [], found = new Set(); let n = 0;
for await (const { label, own, seats: its } of places()) for (const f of [0, 1]) for (const t of tops(triangles(own), FLOOR_Y[f])) {
  const on = (x, z) => Math.abs(x - t.x) < t.w / 2 + 0.12 && Math.abs(z - t.z) < t.d / 2 + 0.12; n++; if ((label === 'house' ? shared : its).some(s => s.f === f && on(...s.at))) { found.add(`${label} ${t.x.toFixed(1)} ${t.z.toFixed(1)}`); continue; }
  if (t.h > 0.73 && Math.min(t.w, t.d) > 0.43 || OTHER[label]?.some(([x, z]) => on(x, z))) continue;      // as high as a table and too wide for a tall stool
  none.push(`${label}, floor ${f}: ${t.w.toFixed(2)} x ${t.d.toFixed(2)} m, ${t.h.toFixed(2)} m high at ${t.x.toFixed(2)}, ${t.z.toFixed(2)}`);
}
assert(found.size > 25, `only ${found.size} seats are recognised, so this test sees nothing`); assert(!none.length, `looks like a seat, but nobody can sit there:\n  ${none.join('\n  ')}`);

// Every chair, stool and bench of the layout has its seat, and from the floor beside it you are offered one of them.
const world = buildWorld(), player = createPlayer(world), list = furniture.filter(q => ['chair', 'stool', 'bench'].includes(q.k)); assert.equal(list.length, 11);
for (const { k, f, r: [x, z, w, d] } of list) {
  let spots = 0; for (let i = 0; i < 24; i++) { const a = i * Math.PI / 12, p = { x: x + w / 2 + Math.sin(a) * 0.75, y: FLOOR_Y[f], z: z + d / 2 + Math.cos(a) * 0.75 }; if (player.blocked(p.x, p.z, p.y) || (roomAt(p.x, p.y + 0.5, p.z)?.id === 'entry') !== (k === 'bench')) continue; spots++; const s = seatNear(world, p); assert(s && ['餐椅', '高腳凳', '玄關長凳'].includes(s.zh), `${k} at ${x}, ${z}: no seat offered from ${p.x.toFixed(2)}, ${p.z.toFixed(2)}`); } assert(spots, `${k} at ${x}, ${z}: nowhere to stand beside it`);
}
console.log(`${n} level tops as high as a seat looked at, ${found.size} of them seats, none forgotten; all ${list.length} chairs, stools and benches offer one`);
process.exit(0);
