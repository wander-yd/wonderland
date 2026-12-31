// node tests/stars.mjs : the stars of 滿天星 stand where they really stand, the usual sky is untouched until somebody chooses the other one, and from the bed of planks one looks up.
import assert from 'node:assert/strict';
import './setup/bare.mjs';
const THREE = await import('three');
const { overhead, unpackStars, dust, createStars } = await import('../src/sky/stars.js'), { STARS, COUNT } = await import('../src/sky/catalogue.js'), D = 180 / Math.PI;
const { at, look, n } = unpackStars(STARS); assert.equal(n, COUNT); assert(n > 3000 && n < 5000); for (let i = 0; i < n; i++) { assert(Math.abs(Math.hypot(at[i * 3], at[i * 3 + 1], at[i * 3 + 2]) - 1) < 1e-5); assert(look[i * 4 + 3] > 0 && look[i * 4 + 3] < 3); if (i) assert(look[i * 4 + 3] <= look[i * 4 - 1] + 1e-6, 'not the brightest first'); }

// Known stars, by their place in the books: right ascension in hours, declination in degrees.
const nearest = (ra, dec) => { const a = ra * 15 / D, d = dec / D, v = [Math.cos(d) * Math.cos(a), Math.cos(d) * Math.sin(a), Math.sin(d)]; let best = -1, most = -1; for (let i = 0; i < n; i++) { const c = v[0] * at[i * 3] + v[1] * at[i * 3 + 1] + v[2] * at[i * 3 + 2]; if (c > most) { most = c; best = i; } } return { i: best, off: Math.acos(Math.min(1, most)) * D }; };
const known = { Sirius: [6.752, -16.716], Polaris: [2.53, 89.264], Vega: [18.615, 38.784], Alnilam: [5.6036, -1.202], Betelgeuse: [5.919, 7.407] }; for (const [name, [ra, dec]] of Object.entries(known)) assert(nearest(ra, dec).off < 0.1, `${name} is missing`);
assert.equal(nearest(...known.Sirius).i, 0, 'Sirius is not the brightest'); { const [r, , b] = look.slice(nearest(...known.Betelgeuse).i * 4); assert(r > b + 0.1, 'Betelgeuse is not reddish'); }
const stands = (name, hour) => { const { i } = nearest(...known[name]), v = new THREE.Vector3(...at.slice(i * 3, i * 3 + 3)).applyMatrix4(overhead(hour)); return { high: Math.asin(v.y) * D, way: Math.atan2(v.x, -v.z) * D }; };      // way: 0 north, 90 east
for (const h of [0, 5, 11, 20]) { const p = stands('Polaris', h); assert(Math.abs(p.high - 46) < 1 && Math.abs(p.way) < 1.5, 'the pole star does not stand in the north'); }
{ const o = stands('Alnilam', 5.6036); assert(Math.abs(o.high - 42.8) < 0.3 && Math.abs(Math.abs(o.way) - 180) < 0.5, 'Orion does not stand in the south'); assert(stands('Alnilam', 3).way > 90 && stands('Alnilam', 3).way < 179, 'the sky turns the wrong way'); assert(stands('Vega', 20.6).high > 50 && stands('Vega', 5.2).high < 20); }
const m = overhead(5.2); assert(Math.abs(m.determinant() - 1) < 1e-9, 'the sky is mirrored'); const { at: far } = dust(300, new THREE.Matrix4()); assert(far.every(Number.isFinite));

// Nothing is loaded or changed before somebody chooses it, and back is back.
const dome = new THREE.Mesh(), air = { at: { value: new THREE.Vector3(0, 1, 0) }, stars: { value: 0.7 } }, stars = createStars({ dome, air, px: { value: 600 } }), lens = new THREE.PerspectiveCamera(), group = dome.children[0];
THREE.TextureLoader.prototype.loadAsync = async () => new THREE.Texture();      // there are no pictures here
stars.level(0.7); await stars.start(null); assert.equal(stars.now, 'usual'); assert.equal(air.stars.value, 0.7); assert(!group.visible && !group.children.length);
await stars.start('nonsense'); assert.equal(stars.now, 'usual');
await stars.choose('real'); assert(group.visible); assert.equal(air.stars.value, 0, 'both skies at once'); const trail = group.children.at(-1); let shown = 0, falls = 0, was = false;
stars.level(0); for (let i = 0; i < 9000; i++) { stars.step(1 / 30, lens); assert(!trail.visible, 'a shooting star by day'); }
stars.level(1); for (let i = 0; i < 54000; i++) { stars.step(1 / 30, lens); shown += trail.visible; falls += trail.visible && !was; was = trail.visible; } assert(falls >= 11 && falls <= 36, `${falls} shooting stars in half an hour`); assert(trail.geometry.attributes.position.array.every(Number.isFinite));
await stars.choose('usual'); assert(!group.visible); assert.equal(air.stars.value, 1);

// On the bed of planks you look up through your own eyes; standing, you have the view back that you had, unless you changed it while you lay there.
const { createRest } = await import('../src/rest.js'), { FLOOR_Y } = await import('../src/layout.js'), y = FLOOR_Y[0], bed = { f: 0, at: [30, 30], h: 0.36, facing: 0, look: [30, 9, 36], above: () => [30, 9, 34], pose: 'lie', sky: true };
const player = { x: 30, y, z: 32, facing: 3, speed: 0, floorAt: () => y, blocked: () => false }, camera = { yaw: 0, pitch: 0.18, zoom: 3.4, eye: 1.5, tall: 1.5, up: 1, aside: [0, 0], steep: 0 }, rest = createRest({ blocks: [], camBlocks: [], solids: [], trees: [] }, player, camera), run = n => { for (let i = 0; i < n; i++) rest.update(1 / 30, false); };
for (const [own, zoom, after] of [[3.4, null, 3.4], [0, null, 0], [3.4, [2, 0], 0], [3.4, [2], 2]]) {
  Object.assign(camera, { zoom: own, pitch: 0.18 }); assert(rest.sit(bed)); run(60); assert.equal(camera.zoom, 0); assert(camera.pitch < -0.8, 'you do not look up'); assert.equal(rest.spot().zoom, own);
  for (const z of zoom ?? []) { camera.zoom = z; run(60); } rest.stand(); run(60); assert(!rest.seat); assert.equal(camera.zoom, after); assert(Math.abs(camera.pitch - 0.18) < 0.02, `standing, you still look at ${camera.pitch}`);
}
console.log(`stars: ${n} real ones, the known ones in their places; the usual sky stays until the other one is chosen; ${falls} shooting stars in half an hour`);
