// node tests/contact.mjs [0..3] : bodies fit the house no worse than when tests/contact.json was written, for everybody, everywhere. The number is a quarter of the people.
// Standing with bent knees on a stair or a level floor never comes back: that one has to be none at all.
// tools/contact.mjs measures and explains the numbers and says where each fault is: node tools/contact.mjs <who|all> <stairs|stand|seats|hold>
// When something got better, or a thing was added and the pictures look right, write the new numbers down: node tools/contact.mjs <who|all> <what|all> --save
import assert from 'node:assert/strict';
import { check, known, PEOPLE } from '../tools/contact.mjs';
const part = process.argv[2], people = PEOPLE.filter((p, i) => part === undefined || i % 4 === +part), was = known(), worse = []; let n = 0;
// How much worse is too much: spots, and centimetres. NEW is the most for a place, a seat or a person without numbers yet.
const MORE = { spots: 3, share: 0.05, cm: 1 }, NEW = { bad: 0.1, in: 6, head: 6, gap: 2, cuff: 3 };
// A head this far from what is behind it rests on nothing, such as over a bean bag that ends at the shoulders: then the number is only the distance to the next wall.
const AIR = 30;
for (const p of people) {
  const old = was[p.id] ?? {}, { numbers: legs, worst } = await check.stairs(p); n++;
  assert(legs.same > 50, `${p.id}: hardly ever both feet on one stair, so nothing was measured`);
  if (legs.bent || legs.level) worse.push(`${p.id} stands with both knees bent: ${legs.bent} times on the stairs, ${legs.level} on a level floor, such as\n    ${worst.sort((a, b) => b[0] - a[0])[0][1]}`);
  const { numbers: spots } = await check.stand(p); for (const k in spots) { const now = spots[k], o = old.stand?.[k]; n++; for (const c of ['none', 'wide', 'low']) { const most = o ? o[c] + Math.max(MORE.spots, o[c] * MORE.share) : now.spots * NEW.bad; if (now[c] > most) worse.push(`${p.id} standing in ${k}: a part of the body is in something on ${now[c]} spots (${c}), ${o ? 'was ' + o[c] : 'new, at most ' + most.toFixed(0)}`); } }
  for (const kind of ['seats', 'hold']) { const { numbers } = await check[kind](p); for (const k in numbers) for (const c in numbers[k]) { const now = numbers[k][c], o = old[kind]?.[k]?.[c]; n++; if (c === 'head' && o > AIR) continue; if (now > (o === undefined ? NEW[c] : o + MORE.cm)) worse.push(`${p.id}, ${k}: ${c} ${now} cm, ${o === undefined ? 'new, at most ' + NEW[c] : 'was ' + o}`); } }
}
assert(!worse.length, `bodies and house fit worse than before:\n  ${worse.join('\n  ')}\nWhat the words mean: tools/contact.mjs. Ways out: docs/guide.md, 身體和東西的接觸.`);
console.log(`${people.map(p => p.id).join(', ')}: ${n} cases, none worse than before, and no bent knees on level ground`);
