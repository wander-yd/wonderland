// node tests/slim.mjs : every outline is drawn by src/slim.js, so that none breaks into dashes on a coarse picture.
import assert from 'node:assert/strict';
import './setup/bare.mjs';
import { readFileSync, readdirSync } from 'node:fs';
const THREE = await import('three'), { finely, LEAST, trial } = await import('../src/slim.js');

// Whoever makes an outline (back sides in one colour) has to hand it to finely(). The sky is seen from inside; the tufts of wet fur have their line in their shape.
const src = new URL('../src/', import.meta.url), files = readdirSync(src, { recursive: true }).filter(f => /\.js$/.test(f)); let found = 0;
for (const f of files) for (const [i, line] of readFileSync(new URL(f, src), 'utf8').split('\n').entries()) if (/MeshBasicMaterial\(\{[^}]*BackSide/.test(line) && !line.includes("'tuftsLine'")) {
  found++; const near = readFileSync(new URL(f, src), 'utf8').split('\n').slice(i, i + 8).join('\n'); assert(near.includes('finely('), `${f}:${i + 1} draws an outline without finely() of src/slim.js: it will flicker on a phone`);
}
assert(found >= 4, 'the outlines are not where this test looks');

// The shader has what it needs, and the size of the picture is read anew each time.
const m = finely(new THREE.MeshBasicMaterial({ side: THREE.BackSide }), '0.0010'), s = { uniforms: {}, vertexShader: THREE.ShaderLib.basic.vertexShader, fragmentShader: THREE.ShaderLib.basic.fragmentShader };
let high = 780, clear = 1, target = null, smooth = true; const r = { getRenderTarget: () => target, getClearAlpha: () => clear, getContext: () => ({ getContextAttributes: () => ({ antialias: smooth }) }), getCurrentViewport: v => v.set(0, 0, 400, high) };
m.onBeforeCompile(s, r); assert.match(s.vertexShader, /transformed \+= normal \* slim\(/); assert.match(s.fragmentShader, /diffuseColor\.a = vSlim;/); assert(m.alphaToCoverage && LEAST >= 1);
const tall = () => s.uniforms.tall.value; assert.equal(tall(), 780); high = 300; assert.equal(tall(), 300);
// Where a point can't be filled in part, lines stay as they are: a see-through canvas, no samples, a mirror without them.
clear = 0; assert(tall() > 1e5); clear = 1; smooth = false; assert(tall() > 1e5); target = { samples: 4 }; assert.equal(tall(), 300); target = { samples: 0 }; assert(tall() > 1e5); target = null; smooth = true; trial.off = true; assert(tall() > 1e5); trial.off = false;
console.log(`slim: ${found} kinds of outline are never thinner than a point of the picture`);
