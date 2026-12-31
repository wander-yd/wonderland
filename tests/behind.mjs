// node tests/behind.mjs : what stands before the character in AR hides them (src/ar/behind.js): the app and the page mean the same by a byte, a table nearer than the character counts and the floor and what is behind doesn't,
// and small doubts of the phone move the picture less than a real change.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { THREE } from './setup/plain.mjs';
const { createBehind } = await import('../src/ar/behind.js'), java = readFileSync(new URL('../apps/ar/java/app/wonderland/ar/Eyes.java', import.meta.url), 'utf8'), page = readFileSync(new URL('../src/ar/behind.js', import.meta.url), 'utf8');
const [, nigh, reach] = java.match(/NIGH = ([\d.]+)f, REACH = ([\d.]+);/), [, n2, r2] = page.match(/NIGH = ([\d.]+), REACH = ([\d.]+);/); assert.deepEqual([+nigh, +reach], [+n2, +r2], 'the app and the page measure differently');
const byte = m => m === null ? 255 : Math.round(254 * Math.log(m / nigh) / Math.log(reach / nigh)), W = 16, H = 9, sheet = f => Buffer.from(Array.from({ length: W * H }, (_, i) => byte(f((i % W + 0.5) / W, (Math.floor(i / W) + 0.5) / H)))).toString('base64');
// The camera stands 2.4 m before them, level. The sensor lies on its side: its x goes down the screen.
const camera = new THREE.PerspectiveCamera(60, 0.5, 0.05, 40); camera.position.set(0, 1, 2.4); camera.updateMatrixWorld(); const cut = [1, 1, 1, 0, 0, 1, 0, 0], at = (x, y, z = 0) => new THREE.Vector3(x, y, z);
const behind = createBehind(); behind.update(camera); assert(!behind.mesh.visible && !behind.hides(at(0, 1), camera), 'hides before anything is measured');
behind.learn({ cut, wide: W, far: sheet(u => u > 0.6 ? 1.2 : 4) }); behind.update(camera); assert(behind.mesh.visible); assert(behind.hides(at(0, 0.3), camera), 'the table'); assert(!behind.hides(at(0, 1.4), camera), 'over the table'); assert.equal(behind.known, 1);
const side = createBehind(); side.learn({ cut, wide: W, far: sheet((u, v) => v > 0.5 ? 1.2 : 4) }); side.update(camera); assert(side.hides(at(-0.2, 1), camera) && !side.hides(at(0.2, 1), camera), 'left and right change places');
for (const [m, hides] of [[2.3, false], [2.4, false], [3, false], [null, false], [1.9, true]]) { const b = createBehind(); b.learn({ cut, wide: W, far: sheet(() => m) }); b.update(camera); assert.equal(b.hides(at(0, 1), camera), hides, `${m} m`); assert.equal(b.known, m === null ? 0 : 1); }
const b = createBehind(), first = () => b.mesh.material.uniforms.map.value.image.data[0], give = m => b.learn({ cut, wide: W, far: sheet(() => m) }); give(2); const was = first(); give(2.1); assert(first() > was && first() < byte(2.1), 'trembles'); for (let i = 0; i < 6; i++) give(2.1); assert.equal(first(), byte(2.1)); give(1); assert.equal(first(), byte(1), 'too slow'); give(null); assert.equal(first(), 255);
b.on = false; b.update(camera); assert(!b.mesh.visible); b.on = true; b.forget(); b.update(camera); assert(!b.mesh.visible); console.log('behind: the app and the page agree, near things hide, floor and wall do not');
