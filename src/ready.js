// 載入畫面留到東西準備好，免得一進去就卡頓。
// Gets everything ready before it shows, so that the house runs smoothly from the first moment you see it.
// The graphics card has to translate a small program for every kind of surface, and receive every picture and shape.
// Left to itself, that happens the first time something comes into view, and the picture stands still meanwhile.
//
// The house, you, and whoever is close by come first, behind the loading screen (getReady). The others follow
// while you already walk around, a little in every frame, and show once they are complete (bringIn).
import * as THREE from 'three';
import { paintAll } from './painting.js';
import { breathe, nextPicture, turn, soaked } from './turns.js';

// 可以改：載入畫面最多等多久，15000 是 15 秒。
const PEOPLE = 15000, PROGRAMS = 15000;              // the longest to wait, in milliseconds: better a stutter than no house
const atMost = (ms, promise) => Promise.race([promise, new Promise(k => setTimeout(k, ms))]);

export function texturesOf(scene) {
  const found = new Set(), add = v => { if (v?.isTexture && v.image) found.add(v); };
  scene.traverse(o => { for (const m of [o.material].flat()) if (m) { Object.values(m).forEach(add); for (const u of Object.values(m.uniforms ?? {})) add(u?.value); } });
  return found;
}
// Sends the pictures of all this to the card, one at a time, the closed eyes too.
async function upload(renderer, thing, faces, between) {
  const shut = on => { for (const f of faces) f?.shut?.(on); }, all = texturesOf(thing); shut(true); for (const t of texturesOf(thing)) all.add(t); shut(false);
  for (const t of all) { renderer.initTexture(t); await between(); }
}

// Asks each program once what it wants to be told. three.js does that at the first drawing, for all of them in a row.
async function meet(renderer, thing) {
  const all = new Set(); thing.traverse(o => { for (const m of [o.material].flat()) if (m) for (const p of renderer.properties.get(m).programs?.values() ?? []) all.add(p); });      // a see-through one may have two
  for (const p of all) { await turn(); p.getUniforms(); p.getAttributes(); }
}

// Draws every single thing once, also what is hidden or out of view. Only one point of the screen is filled, so it is quick.
export function drawAll(renderer, scene, lens) {
  const hidden = [], culled = [];
  scene.traverse(o => { if (!o.visible) { hidden.push(o); o.visible = true; } if (o.frustumCulled) { culled.push(o); o.frustumCulled = false; } });
  renderer.setScissor(0, 0, 1, 1); renderer.setScissorTest(true);
  try { renderer.render(scene, lens); } finally { renderer.setScissorTest(false); for (const o of hidden) o.visible = false; for (const o of culled) o.frustumCulled = true; }
}

// people: promises of those who should be there from the start. One who fails to come does not hold up the rest.
// faces: gives the figures that have a second face for blinking, once they are there. progress: hears a share from 0 to 1.
export async function getReady({ renderer, scene, lens, people = [], faces = () => [], progress = () => {} }) {
  let done = 0, steps = people.length + 3; const step = () => progress(Math.min(1, ++done / steps));
  // Asking the card for its messages about every program takes long, and there is only something to read while working on one: ?check shows them.
  renderer.debug.checkShaderErrors = location.search.includes('check');
  // The house first: its programs are translated in the background while the characters are still on their way.
  const house = renderer.compileAsync(scene, lens), arrived = Promise.allSettled(people.map(p => Promise.resolve(p).finally(step)));
  await Promise.all([paintAll(breathe).then(step), atMost(PEOPLE, arrived)]);
  await atMost(PROGRAMS, Promise.all([house, renderer.compileAsync(scene, lens)])); step();
  await upload(renderer, scene, faces(), breathe);
  drawAll(renderer, scene, lens); step();
}

// Someone who comes later. They wait out of sight until the card has everything of theirs.
// person: a promise of their home. dressed: a promise that settles once they wear their clothes. figure: gives their figure, once they are there.
export async function bringIn({ renderer, scene, lens }, person, dressed, figure) {
  try { await person; } catch (e) { await soaked(); throw e; }
  const wings = new THREE.Group(); wings.visible = false; scene.add(wings);
  const hide = () => { const g = figure().group; if (g.parent !== wings) wings.add(g); return g; }; hide();
  try {
    await dressed; await soaked(); const g = hide(); await figure().finish?.ready;
    await atMost(PROGRAMS, renderer.compileAsync(g, lens, scene)); await upload(renderer, g, [figure()], nextPicture); await meet(renderer, g);
  } finally { for (const g of [...wings.children]) scene.add(g); scene.remove(wings); }
}
