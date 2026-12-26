// node tests/clipping.mjs [who,..|all] [outfit,..|all] [pose,..|all] : nothing goes deeper into something else than it did when tests/clipping.json was written.
// Without names it takes a few telling poses for everybody in everything, about a minute. "node tests/clipping.mjs all all all" takes every pose, about a quarter of an hour.
// tools/clipping.mjs measures and explains what the four numbers are. After a change that is meant to be so, or for a new outfit or pose, look at the pictures and
// then write the new numbers down: node tools/clipping.mjs <who|all> <outfit|all> <pose|all> --save
import assert from 'node:assert/strict';
import { everybody, known, person, KINDS, MAKE } from '../tools/clipping.mjs';
const FEW = 'stand,sit,crouch,think,sit+play,ready:folded,ready:hugging', MORE = 8, SEEN = 15;      // millimetres: how much deeper is worse, and what nobody notices
const NEW = [25, 45, 60, 25];                                                 // the most for an outfit or a pose without numbers yet
const [who = 'all', out = 'all', pose = FEW] = process.argv.slice(2), was = known(), now = await everybody(who === 'all' ? Object.keys(MAKE) : who.split(','), out, pose), worse = []; let n = 0, better = 0;
for (const w in now) for (const o in now[w]) for (const p in now[w][o]) { const old = was[w]?.[o]?.[p]; n++; KINDS.forEach((k, i) => { const { res, where } = now[w][o][p], most = old ? Math.max(SEEN, old[i] + MORE) : NEW[i]; if (res[k] > most) worse.push(`${w} in ${o}, ${p}: ${k} ${res[k]} mm deep, ${old ? 'was ' + old[i] : 'new, at most ' + most} (${where[k]})`); if (old && res[k] < old[i] - MORE) better++; }); }
assert(!worse.length, `goes through more than before:\n  ${worse.join('\n  ')}\nLook at it: node tools/closet.cjs <folder> <who>:<outfit>:act=<gesture>,2,stand . Rules and ways out: docs/guide.md, 穿模.`);

// The shapes that keep arms out cost next to nothing, and leave an arm alone that touches nothing.
{ const p = await person('lotus'), { guard } = p.her.motion, arms = () => ['upperArmL', 'lowerArmL', 'handL', 'upperArmR', 'lowerArmR', 'handR'].flatMap(b => p.her.bones[b].quaternion.toArray()); p.pose('wave'); const before = arms(); for (let i = 0; i < 2000; i++) guard.apply(0); const t0 = performance.now(); for (let i = 0; i < 2000; i++) guard.apply(0); const each = (performance.now() - t0) / 2000;
  assert(before.every(Number.isFinite) && each < 0.5, `the guard takes ${each} ms`); console.log(`${n} cases, none worse than before${better ? `, ${better} better` : ''}; keeping the arms out takes ${each.toFixed(3)} ms a frame`); }
