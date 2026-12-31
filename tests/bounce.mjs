// node tests/bounce.mjs : soft seats give and come back under whoever sits down (src/people/bounce.js). Everybody sinks a few centimetres, comes up again and is still soon after, in the very pose they
// sit in otherwise; the feet stay where they are; on a hard seat, and for somebody who sits there already, nothing moves. A slow picture bounces like a quick one. Every sofa of the house is soft and no hard seat is.
import assert from 'node:assert/strict';
import { THREE } from './setup/plain.mjs';
const { PEOPLE } = await import('../src/people/all.js'), V = () => new THREE.Vector3(), cm = m => (m * 100).toFixed(1) + ' cm', deep = [], said = [];
for (const who of PEOPLE) {
  const ways = [{ h: 0.47, pose: 'sit' }, { h: 0.4, pose: 'sit' }, { h: 0.3, pose: 'lounge', lean: 36, floor: true }];
  for (const way of ways) {
    const down = async (soft, dt) => {
      const her = await who.make(() => 0, 0), { bones } = her.motion.rig, seat = { x: 0, y: 0, z: 0, facing: 0, back: 0.4, wide: 0.55, deep: 0.5, front: 0.22, step: 0.5, soft, ...way }, at = n => V().setFromMatrixPosition(bones[n].matrixWorld), out = [];
      const step = () => { her.update(dt); her.group.updateMatrixWorld(true); out.push({ hips: at('hips').y, head: at('head').y, toeL: at('toeL'), toeR: at('toeR'), y: her.motion.bounce.y, share: her.share }); };
      her.place(0, 0, 0.5, 0); for (let t = 0; t < 0.5; t += dt) her.update(dt); her.sit(seat); let t = 0; while (her.share < 1) { step(); assert((t += dt) < 6, `${who.id}: never sits`); } const sat = out.length; for (t = 0; t < 3; t += dt) step(); const still = out.length - 1;
      her.stand(); for (t = 0; her.seated; t += dt) { step(); assert(t < 6, `${who.id}: never gets up`); } return { out, sat, still };
    };
    const [hard, soft, slow] = [await down(0, 1 / 60), await down(1, 1 / 60), await down(1, 1 / 20)], title = `${who.id}, ${way.pose} ${way.h}`, off = soft.out.map((o, i) => o.hips - hard.out[i].hips), sits = off.slice(0, soft.still + 1), low = Math.min(...sits), at = sits.indexOf(low), high = Math.max(...sits.slice(at));
    assert(hard.out.every(o => o.y === 0), `${title}: a hard seat gives way`);
    assert(low < -0.02 && low > -0.07, `${title}: sinks ${cm(-low)}`); assert(high > 0.003 && high < 0.03, `${title}: comes up ${cm(high)}`); assert(Math.abs(off[at] - soft.out[at].y) < 0.012, `${title}: the hips don't follow, ${cm(off[at])} and not ${cm(soft.out[at].y)}`);
    { const early = hard.out[at].hips - hard.out[hard.still].hips; assert(early > -0.03 && early < 0.07, `${title}: deepest while the hips are ${cm(early)} above where they end`); const first = soft.out.findIndex(o => o.y < -0.002); assert(way.pose !== 'sit' || Math.abs(hard.out[first].hips - hard.out[hard.still].hips - 0.05) < 0.035, `${title}: begins to sink with the hips ${cm(hard.out[first].hips - hard.out[hard.still].hips)} above where they end`); }
    assert.equal(soft.out[soft.still].y, 0, `${title}: never still`); assert(Math.abs(sits.at(-1)) < 1e-3, `${title}: sits ${cm(sits.at(-1))} off in the end`);
    if (way.pose === 'sit') for (const s of ['toeL', 'toeR']) { const far = Math.max(...soft.out.slice(0, soft.still + 1).map((o, i) => o[s].distanceTo(hard.out[i][s]))); assert(far < 0.02, `${title}: ${s} is moved ${cm(far)}`); }
    const press = Math.min(...off.slice(soft.still)); assert(press < -0.004 && press > -0.03, `${title}: presses ${cm(-press)} before getting up`); assert(Math.abs(off.at(-1)) < 0.005, `${title}: not back up`);
    const quick = Math.min(...soft.out.map(o => o.y)), late = Math.min(...slow.out.map(o => o.y)); assert(Math.abs(quick - late) < 0.012, `${title}: ${cm(-quick)} deep in quick pictures, ${cm(-late)} in slow ones`);
    for (let i = 2; i < soft.out.length; i++) for (const n of ['hips', 'head']) { const j = o => Math.abs(o[i][n] - 2 * o[i - 1][n] + o[i - 2][n]) * 3600; assert(j(soft.out) - j(hard.out) < 40, `${title}: ${n} jolts at ${soft.out[i].share.toFixed(2)}`); }
    deep.push(-low); said.push(`${title}: ${cm(-low)} down, ${cm(high)} up, ${cm(-press)} before getting up`);
  }
  // Somebody who sits there already.
  const her = await who.make(() => 0, 0), y = []; her.place(0, 0, 0, 0); her.motion.update(1 / 60, { x: 0, y: 0, z: 0, facing: 0, vx: 0, vz: 0, wx: 0, wz: 0 }, { x: 0, y: 0, z: 0, facing: 0, h: 0.47, pose: 'sit', soft: 1, share: 1, from: { x: 0, y: 0, z: 0.5, facing: 0 } }); assert.equal(her.motion.bounce.y, 0, `${who.id}: bounces without having sat down`);
}
const { seats } = await import('../src/layout.js'), { readFileSync, readdirSync } = await import('node:fs'), looks = [];
for (const at of ['room', 'daisy', 'meta', 'game', 'bedroom']) for (const f of readdirSync(new URL(`../src/${at}/`, import.meta.url))) if (f.endsWith('.js') && /^export const seats/m.test(readFileSync(new URL(`../src/${at}/${f}`, import.meta.url), 'utf8'))) looks.push(await import(`../src/${at}/${f}`));
assert(looks.length > 10, 'hardly a look was found'); let n = 0;
for (const s of [...seats, ...looks.flatMap(l => l.seats)]) { const plush = /沙發|扶手椅|懶骨頭/.test(s.zh) && s.zh !== '地板沙發'; assert.equal(!!s.soft, plush, `${s.zh}: ${plush ? 'has no' : 'has a'} \`soft\``); n += !!s.soft; }
console.log(said.join('\n')); console.log(`bounce: ${n} soft seats, ${cm(Math.min(...deep))} to ${cm(Math.max(...deep))} deep`);
