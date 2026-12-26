// node tests/names.mjs : the names over the heads. When each step shows them, that no wall lets one through, that they fade, and that two never lie on each other.
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
registerHooks({ resolve: (s, c, next) => s === 'three' ? { url: new URL('../vendor/three/three.module.js', import.meta.url).href, shortCircuit: true } : next(s, c) });
const kept = new Map(), listen = {}, tags = []; globalThis.localStorage = { getItem: k => kept.get(k) ?? null, setItem: (k, v) => kept.set(k, v) };
globalThis.document = { createElement: () => ({ style: {}, textContent: '' }), documentElement: {}, querySelectorAll: () => [] };
const THREE = await import('three'), { buildWorld } = await import('../src/world.js'), { createNames, NAMES } = await import('../src/names.js');
const world = buildWorld(), lens = new THREE.PerspectiveCamera(62, 1100 / 640, 0.06, 150), player = { x: 13.2, y: 0, z: 9.9 }; let people = [], off = false;
const names = createNames({ box: { clientWidth: 1100, clientHeight: 640, append: e => tags.push(e) }, view: { addEventListener: (n, f) => { listen[n] = f; } }, lens, world, player, people: () => people, head: (id, v) => { const p = people.find(p => p.id === id); return v.set(p.x, p.y + 1.45, p.z); }, off: () => off });
const from = (x, y, z, to) => { lens.position.set(x, y, z); lens.lookAt(...to); lens.updateMatrixWorld(); }, run = () => { for (let i = 0; i < 12; i++) names.step(1 / 30); return Object.fromEntries(tags.map(e => [e.textContent, +e.style.opacity])); }, one = (id, x, z, y = 0) => ({ id, zh: id, x, y, z });

from(15.5, 1.9, 9.9, [9, 1.4, 9.9]); people = [one('close', 11.8, 9.6), one('across', 9.8, 10.8)];
assert.equal(names.mode, 'icons'); let o = run(); assert(o.close > 0.9 && !o.across, 'icons: only who is close has a name');
{ const v = new THREE.Vector3(9.8, 1.2, 10.8).project(lens); listen.pointermove({ pointerType: 'mouse', buttons: 0, clientX: (v.x + 1) / 2 * 1100, clientY: (1 - v.y) / 2 * 640 }); assert(run().across > 0.5, 'pointing at somebody says who it is'); listen.pointerleave(); assert(!run().across); }
names.choose('names'); o = run(); assert(o.close > 0.9 && o.across > 0.3, 'names: everybody in sight'); off = true; o = run(); assert(!o.close && !o.across, 'nothing in photo mode'); off = false;
names.choose('hidden'); o = run(); assert(!o.close && !o.across); names.choose('names'); run();
from(15.5, 1.9, 9.9, [9, 1.4, 9.9]); people = [one('close', 7, 9.6)]; const faint = run().close; assert(faint > 0 && faint < 0.7, `a name far away is fainter, not ${faint}`);
people = [one('close', 11.8, 9.9), one('across', 10.8, 9.9)]; run(); { const y = tags.map(e => +e.style.transform.match(/,(-?[\d.]+)px/)[1]); assert(Math.abs(y[0] - y[1]) >= 18.9, 'two names lie on each other'); }
// Through a wall: from the toilet to the game room, and to the small hall next door.
player.x = 5.9; player.z = 1.5; from(6, 1.6, 2, [3, 1.4, 2]); people = [one('close', 4.2, 2)]; assert.equal(run().close, 0, 'a name shows through a wall');
assert.deepEqual(NAMES.map(() => { names.next(); return names.mode; }), ['icons', 'hidden', 'names']); assert.equal(kept.get('wonderland:names'), 'names');
console.log('names: close, pointed at, everybody, hidden; fainter far away, never through a wall');
