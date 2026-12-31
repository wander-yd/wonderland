// 載入畫面留到東西準備好，免得一進去就卡頓。
// Gets everything ready before it shows, so that the house runs smoothly from the first moment you see it.
// The graphics card has to translate a small program for every kind of surface, and receive every picture and shape.
// Left to itself, that happens the first time something comes into view, and the picture stands still meanwhile.
//
// The house, you, and whoever is close by come first, behind the loading screen (getReady). The others follow
// while you already walk around, a little in every frame, and show once they are complete (bringIn).
import * as THREE from 'three';
import { paintAll } from './painting.js';
import { breathe, drawn, nextPicture, turn, soaked } from './turns.js';

// 可以改：載入畫面最多等多久，15000 是 15 秒。
const PEOPLE = 15000, PROGRAMS = 15000;              // the longest to wait, in milliseconds: better a stutter than no house
const atMost = (ms, promise) => Promise.race([promise, new Promise(k => setTimeout(k, ms))]);

export function texturesOf(scene) {
  const found = new Set(), add = v => { if (v?.isTexture && v.image) found.add(v); };
  scene.traverse(o => { for (const m of [o.material].flat()) if (m) { Object.values(m).forEach(add); for (const u of Object.values(m.uniforms ?? {})) add(u?.value); } });
  return found;
}
// Sends the pictures of all this to the card, one at a time, the closed eyes too.
async function upload(renderer, thing, between) {
  for (const t of texturesOf(thing)) { renderer.initTexture(t); await between(); }
}

// Chrome and Edge keep a finished program for the next opening only if it finishes while the card's own process is at work for this page. With this extension the page merely looks in now and then, that process rests in between, and on Windows half of the programs or more were forgotten: every opening made them again.
// So there the page does without it behind the loading screen, and `meet` waits for one program after another. Afterwards it is back: while you walk about, such a wait would be a stutter.
const LOOK_IN = 'KHR_parallel_shader_compile', FINISHED = 0x91B1;
let usual = null;
function oneByOne({ extensions }) {
  if (usual || !/Windows.*Chrome/.test(globalThis.navigator?.userAgent)) return;
  const { has, get } = usual = { ...extensions }; extensions.has = n => n !== LOOK_IN && has(n); extensions.get = n => n === LOOK_IN ? null : get(n);
}
const asUsual = ({ extensions }) => { Object.assign(extensions, usual); };

// Asks each program once what it wants to be told, and for that waits until it is finished. three.js does it at the first drawing, for all of them in a row.
async function meet(renderer, thing, progress = () => {}) {
  const gl = renderer.getContext(), all = new Set(); let n = 0; thing.traverse(o => { for (const m of [o.material].flat()) if (m) for (const p of renderer.properties.get(m).programs?.values() ?? []) all.add(p); });      // a see-through one may have two
  for (const p of all) { await turn(); while (renderer.extensions.has(LOOK_IN) && !gl.getProgramParameter(p.program, FINISHED)) await drawn(); p.getUniforms(); p.getAttributes(); progress(++n / all.size); }
}

// Asks for the programs of all that is in the scene so far, while the page goes on making the rest: the card's own process translates them meanwhile, which costs the page nothing.
// Call it as soon as something is complete. What changes its material afterwards is translated twice; tools/start.cjs counts.
export function ahead(renderer, scene, lens) {
  oneByOne(renderer);
  // Asking the card for its messages about every program takes long, and there is only something to read while working on one: ?check and ?still show them.
  renderer.debug.checkShaderErrors = /check|still/.test(location.search);
  try { renderer.compile(scene, lens); } catch (e) { console.warn('Not made ready ahead:', e); }      // it is made ready when it is drawn
}

// Draws every single thing once, also what is hidden or out of view. Only one point of the screen is filled, so it is quick.
export function drawAll(renderer, scene, lens) {
  const hidden = [], culled = [];
  scene.traverse(o => { if (!o.visible) { hidden.push(o); o.visible = true; } if (o.frustumCulled) { culled.push(o); o.frustumCulled = false; } });
  renderer.setScissor(0, 0, 1, 1); renderer.setScissorTest(true);
  try { renderer.render(scene, lens); } finally { renderer.setScissorTest(false); for (const o of hidden) o.visible = false; for (const o of culled) o.frustumCulled = true; }
}

// people: promises of those who should be there from the start. One who fails to come does not hold up the rest. Whoever gives their figure (a group of three.js) is translated at once, while the others are still on their way.
// progress: hears a share from 0 to 1.
export async function getReady({ renderer, scene, lens, people = [], progress = () => {} }) {
  let done = 0, steps = people.length + 4; const step = () => progress(Math.min(1, ++done / steps));
  ahead(renderer, scene, lens);
  const come = p => Promise.resolve(p).then(who => { if (who?.isObject3D) renderer.compile(who, lens, scene); }).finally(step);
  await Promise.all([paintAll(breathe).then(step), atMost(PEOPLE, Promise.allSettled(people.map(come)))]);
  await atMost(PROGRAMS, renderer.compileAsync(scene, lens)); step();
  await atMost(PROGRAMS, meet(renderer, scene, share => progress((done + share) / steps))); step();
  await upload(renderer, scene, breathe);
  try { drawAll(renderer, scene, lens); } finally { asUsual(renderer); } step();
}

// Someone who comes later. They wait out of sight until the card has everything of theirs.
// person: a promise of their home. dressed: a promise that settles once they wear their clothes. figure: gives their figure, once they are there.
export async function bringIn({ renderer, scene, lens }, person, dressed, figure) {
  try { await person; } catch (e) { await soaked(); throw e; }
  const wings = new THREE.Group(); wings.visible = false; scene.add(wings);
  const hide = () => { const g = figure().group; if (g.parent !== wings) wings.add(g); return g; }; hide();
  try {
    await dressed; await soaked(); const g = hide(); await figure().finish?.ready;
    await atMost(PROGRAMS, renderer.compileAsync(g, lens, scene)); await upload(renderer, g, nextPicture); await meet(renderer, g);
  } finally { for (const g of [...wings.children]) scene.add(g); scene.remove(wings); }
}

// Another level of detail while you play: asks for the programs it needs while the present ones go on being drawn, one after another, and each only when the card has finished the one before. The change itself then needs none.
// Left to the change, dozens of them are asked for in one picture, and everything stands still until the card has them all.
// wanted: false once the change is off again. Whoever comes in meanwhile is taken along.
export async function prepare({ renderer, scene, lens }, level, wanted = () => true) {
  const done = new Set(), next = () => { let found = null; scene.traverse(o => { if (!found) for (const m of [o.material].flat()) if (m?.userData.early && !done.has(m)) { found = [m, o]; break; } }); return found; };
  for (let one; (one = next());) {
    const [m, o] = one, { ready, take } = m.userData.early; done.add(m); await ready(level); await drawn(); if (!wanted()) return; if (!o.parent) continue;
    take(level, () => renderer.compile(o, lens, scene));
    for (const p of renderer.properties.get(m).programs?.values() ?? []) { for (const end = performance.now() + 3000; !p.isReady() && performance.now() < end;) await drawn(); p.getUniforms(); p.getAttributes(); }
  }
}
