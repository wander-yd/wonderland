// node tests/splash.mjs : stepping into water, without drawing it. In shallow water every step throws drops up; who stands deeper than KNEE has none, only rings round the body.
import assert from 'node:assert/strict';
import './setup/bare.mjs';
const THREE = await import('three');
const { createSplash, KNEE } = await import('../src/outdoors/splash.js'), { outside } = await import('../src/outdoors/outside.js');
const scene = new THREE.Scene(); scene.fog = new THREE.Fog(0, 1, 9); const TOP = 0, water = { flow: (x, z) => Math.abs(z) < 5 ? { y: TOP, fx: 0, fz: 0 } : null };

function walk(deep, z = 0) {
  const splash = createSplash({ scene }), { ev, how } = splash.group.children[0].material.uniforms, foot = x => ({ p: new THREE.Vector3(x, TOP - deep, z), at: new THREE.Vector3(x, TOP - deep, z), trod: 0 });
  const who = { motion: { feet: { L: foot(0), R: foot(0.2) } }, group: { position: new THREE.Vector3(0, TOP - deep, z) }, speed: 1.2 }, hits = [], rings = []; let last = -1;
  for (let i = 0; i < 40; i++) {
    outside.time.value += 0.1; who.group.position.x = i * 0.12; for (const [s, k] of [['L', 0], ['R', 5]]) { const F = who.motion.feet[s]; F.p.x = i * 0.12; if (i % 10 === k && i) { F.at.set(i * 0.12, TOP - deep, z); F.trod++; } }
    splash.walk([who], water); for (let n = 0; n < 12; n++) if (ev.value[n].w === outside.time.value && n !== last) { last = n; hits.push({ calm: how.value[n].w === 1, y: ev.value[n].y }); }
    rings.push(how.value.slice(12).filter(h => h.x > 0).map(h => h.w));
  }
  return { hits, rings };
}
const low = walk(0.2), high = walk(KNEE + 0.5), dry = walk(0.2, 9);
assert(low.hits.length >= 6 && low.hits.every(h => !h.calm), 'shallow water does not splash'); assert(low.rings.every(r => r.length === 2 && r.every(w => w === 1)), 'a ring round each leg');
assert(high.hits.length >= 4 && high.hits.every(h => h.calm && h.y === TOP), 'drops from feet far under water'); assert(high.rings.every(r => r.length === 1 && r[0] > 1.5), 'one wide ring round the body');
assert.equal(dry.hits.length, 0); assert(dry.rings.every(r => !r.length));
console.log(`splash: ${low.hits.length} steps in shallow water throw drops up, in deep water ${high.hits.length} calm rings and none`);
