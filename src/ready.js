// Gets everything ready behind the loading screen, so that the house runs smoothly from the first moment you see it.
// The graphics card has to translate a small program for every kind of surface, and receive every picture and shape.
// Left to itself, that happens the first time something comes into view, and the picture stands still meanwhile.
//
//   await getReady({ renderer, scene, lens, paintNext, people, faces, progress })
//
// people: promises of everyone who should be there. One who fails to come does not hold up the rest.
// faces: gives the figures that have a second face for blinking, once they are there. progress: hears a share from 0 to 1.
import * as THREE from 'three';

const PEOPLE = 15000, PROGRAMS = 15000;              // the longest to wait, in milliseconds: better a stutter than no house
const pause = ms => new Promise(k => setTimeout(k, ms));
// Lets the page breathe between two pieces of work. A timer would add 4 ms each time.
const line = new MessageChannel(), next = []; line.port1.onmessage = () => next.shift()?.();
const breathe = () => new Promise(k => { next.push(k); line.port2.postMessage(0); });
const atMost = (ms, promise) => Promise.race([promise, pause(ms)]);

export function texturesOf(scene) {
  const found = new Set(), add = v => { if (v?.isTexture && v.image) found.add(v); };
  scene.traverse(o => { for (const m of [o.material].flat()) if (m) { Object.values(m).forEach(add); for (const u of Object.values(m.uniforms ?? {})) add(u?.value); } });
  return found;
}

// Draws every single thing once, also what is hidden or out of view. Only one point of the screen is filled, so it is quick.
export function drawAll(renderer, scene, lens) {
  const hidden = [], culled = [];
  scene.traverse(o => { if (!o.visible) { hidden.push(o); o.visible = true; } if (o.frustumCulled) { culled.push(o); o.frustumCulled = false; } });
  renderer.setScissor(0, 0, 1, 1); renderer.setScissorTest(true);
  try { renderer.render(scene, lens); } finally { renderer.setScissorTest(false); for (const o of hidden) o.visible = false; for (const o of culled) o.frustumCulled = true; }
}

export async function getReady({ renderer, scene, lens, paintNext, people = [], faces = () => [], progress = () => {} }) {
  let done = 0, steps = people.length + 3; const step = () => progress(Math.min(1, ++done / steps));
  // Asking the card for its messages about every program takes long, and there is only something to read while working on one: ?check shows them.
  renderer.debug.checkShaderErrors = location.search.includes('check');
  // The house first: its programs are translated in the background while the characters are still on their way.
  const house = renderer.compileAsync(scene, lens), arrived = Promise.allSettled(people.map(p => Promise.resolve(p).finally(step)));
  const painted = (async () => { while (paintNext()) await breathe(); step(); })();
  await Promise.all([painted, atMost(PEOPLE, arrived)]);

  await atMost(PROGRAMS, Promise.all([house, renderer.compileAsync(scene, lens)])); step();
  const shut = on => { for (const f of faces()) f?.shut?.(on); };
  const upload = async () => { for (const t of texturesOf(scene)) { renderer.initTexture(t); await breathe(); } };
  await upload(); shut(true); try { await upload(); } finally { shut(false); }
  drawAll(renderer, scene, lens); step();
}
