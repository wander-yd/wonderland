// node tests/lotus.mjs [outfit] : Lotus's place in each look of her room, in each outfit, without drawing.
// Checks that she and her knees keep clear of the furniture and of your seats, that her skirt covers her thighs
// all the way down and up, at every detail level, and that nothing jumps.
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import { readFileSync } from 'node:fs';
registerHooks({ resolve: (s, c, next) => s === 'three' ? { url: new URL('../vendor/three/three.module.js', import.meta.url).href, shortCircuit: true } : next(s, c) });
const THREE = await import('three');
globalThis.fetch = async u => ({ ok: true, json: async () => { const d = JSON.parse(readFileSync(new URL(u))); for (const p of d.parts) p.map = null; return d; } });      // no pictures without a browser
 THREE.TextureLoader.prototype.loadAsync = async () => new THREE.Texture();
let floor = 0, her;
const { createLotus, OUTFITS } = await import('../src/lotus/lotus.js'), { styles } = await import('../src/room/styles.js'), v = n => her.bones[n].getWorldPosition(new THREE.Vector3());

for (const { id: outfit } of OUTFITS.filter(o => !process.argv[2] || o.id === process.argv[2])) for (const { id } of styles) {
  her = await createLotus(() => floor, 1, { outfit });
  const look = await import(`../src/room/${id}.js`), P = look.lotus, d = P.pose === 'kneel' ? -0.17 : P.step, dir = [Math.sin(P.facing), Math.cos(P.facing)], [x, z] = P.at, s = { x, y: P.y, z, facing: P.facing, h: P.h, pose: P.pose, back: P.back, step: d };
  floor = P.y;
  const own = look.blocks.find(b => b.k === 'lotus'), items = look.blocks.filter(b => b !== own && b.h > 0.21 && !(P.pose === 'sit' && x > b.r[0] && x < b.r[0] + b.r[2] && z > b.r[1] && z < b.r[1] + b.r[3])); assert(own, id);
  for (const q of look.seats) assert(Math.hypot(q.at[0] - x, q.at[1] - z) > 0.7, `${id}: she sits on your seat`);
  for (const level of ['high', 'medium', 'low']) {
    her.detail(level); her.place(x + dir[0] * d, P.y, z + dir[1] * d, P.facing); let before = null, jump = 0, least = 9;
    const run = (t, who) => { for (let i = 0; i < t * 60; i++) {
      her.update(1 / 60, who); const now = Object.fromEntries(['head', 'hips', 'handL', 'handR', 'footL', 'footR', 'lowerLegL', 'lowerLegR'].map(n => [n, v(n)]));
      for (const n in now) { assert(Number.isFinite(now[n].x + now[n].y + now[n].z)); if (before) jump = Math.max(jump, now[n].distanceTo(before[n]) * 60); for (const b of items) { const y0 = b.y ?? 0; if (n !== 'head') assert(!(now[n].x > b.r[0] - 0.02 && now[n].x < b.r[0] + b.r[2] + 0.02 && now[n].z > b.r[1] - 0.02 && now[n].z < b.r[1] + b.r[3] + 0.02 && now[n].y > y0 + (id === 'snow' ? 0.3 : 0) && now[n].y < y0 + b.h), `${id}: ${n} is inside something`); } } before = now;
      // the front hem, against the top of each thigh where the hem lies
      for (const [L, c] of [['L', 1], ['R', 11]]) { const hip = v('upperLeg' + L), thigh = v('lowerLeg' + L).sub(hip), long = thigh.length(); least = Math.min(least, v(`skirt${c}_3`).sub(hip).dot(thigh) / long / long); }
    } };
    run(2, null); const eye = new THREE.Vector3(x + dir[0] * 1.2 + dir[1], 1.5, z + dir[1] * 1.2 - dir[0]); run(1, eye); her.sit(s); run(3, eye); her.stand(); run(0.5, eye); her.again(); run(2); her.stand(); run(2); assert(!her.seated);
    assert(jump < 4 && least > 0.36, `${outfit} ${id} ${level}: ${jump.toFixed(1)} m/s, hem ${least}`); if (level === 'high') console.log(`${outfit}, ${id}: stands, sits and gets up, fastest ${jump.toFixed(1)} m/s, the hem never less than ${(least * 100).toFixed(0)} % down the thigh`);
  }
}
