// node tests/seated.mjs [who,..] : nobody's shins go through the front of a seat on the way down or up, and shoes on a window seat lie on it.
import assert from 'node:assert/strict';
import './setup/bare.mjs';
const { gather, placed, grid } = await import('../tools/clipping.mjs');
const { triangles, places, PEOPLE } = await import('../tools/contact.mjs');
const { groundOf } = await import('../src/people/ground.js');
const { createSeating } = await import('../src/place.js');
const { FLOOR_Y } = await import('../src/layout.js');
const DEEP = 0.065, LIES = [-0.02, 0.02], WANT = { 沙發: [1, 3], 窗邊: [0] }, bad = [], only = process.argv[2]?.split(','); let n = 0;      // metres. DEEP: before the calves were given room it was 0.085 to 0.09
const { value: place } = await places(true).next(), T = triangles(place.sets), seating = createSeating(place.world);
for (const P of PEOPLE) {
  if (only && !only.includes(P.id)) continue; const her = await P.make(groundOf(place.world), 1, { outfit: P.outfit, world: place.world });
  for (const [zh, which] of Object.entries(WANT)) for (const k of which) {
    const s = place.seats.filter(o => o.zh === zh)[k]; assert(s, `no seat ${zh} ${k}`);
    const y = FLOOR_Y[s.f], from = { x: s.at[0] + Math.sin(s.facing) * 0.62, y, z: s.at[1] + Math.cos(s.facing) * 0.62, facing: s.facing }, player = { ...from, vx: 0, vz: 0, speed: 0 }, rest = { seat: s, share: 0, up: false, from }, c = [s.at[0], y + s.h, s.at[1]], at = []; n++;
    for (let t = 0; t < T.count; t++) { const o = t * 9; if (Math.abs(T.at[o] - c[0]) < 1.4 && Math.abs(T.at[o + 1] - c[1]) < 1 && Math.abs(T.at[o + 2] - c[2]) < 1.4) for (let e = 0; e < 9; e++) at.push(T.at[o + e] - c[e % 3]); }
    const N = grid({ count: at.length / 9, at: Float32Array.from(at) }), body = gather(her), window = zh === '窗邊'; let worst = 0;
    const look = test => { const all = placed(body); body.parts.forEach((q, i) => { for (let v = 0, step = Math.max(1, Math.floor(q.n / 250)); v < q.n; v += step) test(body.bones[q.main[v]].name, all[i][v * 3] - c[0], all[i][v * 3 + 1] - c[1], all[i][v * 3 + 2] - c[2]); }); };
    const move = share => { rest.share = share; player.x = from.x + (s.at[0] - from.x) * share; player.z = from.z + (s.at[1] - from.z) * share; her.update(1 / 60, null, { player, seating: seating(rest) }); };
    const shins = () => look((bone, x, h, z) => { if (/^(lowerLeg|foot|toe)/.test(bone)) worst = Math.max(worst, -(N.near(x, h, z, 0.12, () => true)?.d ?? 0)); });
    her.place(from.x, y, from.z, s.facing); for (let i = 0; i <= 84; i++) { move(i / 84); if (!window && i % 12 === 0) shins(); } for (let i = 0; i < 60; i++) move(1);
    if (window) { const low = { L: 9, R: 9 }; look((bone, x, h) => { const m = /^(?:foot|toe)([LR])/.exec(bone); if (m) low[m[1]] = Math.min(low[m[1]], h); }); for (const f in low) if (low[f] < LIES[0] || low[f] > LIES[1]) bad.push(`${P.id}: shoe ${f} is ${(low[f] * 100).toFixed(1)} cm over the window seat`); }
    rest.up = true; for (let i = 84; i > 0; i--) { move(i / 84); if (!window && i % 12 === 0) shins(); } if (worst > DEEP) bad.push(`${P.id}: a shin goes ${(worst * 100).toFixed(1)} cm into ${zh} ${k}`);
  }
}
assert(!bad.length, bad.join('\n')); console.log(`${n} times down and up: no shin in the front of a seat, and shoes lie on the window seat`); process.exit(0);
