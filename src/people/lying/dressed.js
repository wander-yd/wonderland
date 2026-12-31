// 躺好以後，裙子、頭髮和長帶子落下來，床和枕頭陷下去；算好一次就停住，不用每個畫面再算。
// What comes after the body lies (lying.js): the bed gives way, skirts, hems and cuffs fall, then hair and ribbons, and the bed once more under the cloth. Worked out once, a few milliseconds a
// picture, while they lie still; then everything goes there gently and stays. That is cheaper than hair and clothes that swing in every picture.
//
//   const dressed = createDressed(fig, { tape, moment, swings })
//     tape: long ribbons of their own clothes (measures.js, lying). moment(): somebody as they will lie, from still.js. swings(): the bones that springs move. hair: false for models that players bring, whose hair has bones of its own
//   dressed.update(dt, bed, key, w, up)     once a picture, after everything that swings. bed: null while nobody lies here. key: another one means begin again. w: how far they lie, up: they are getting up
//   dressed.holds                           nothing of it swings by itself now
//   dressed.k                               0 as before, 1 settled;  dressed.busy: still being worked out
//   dressed.ready                           true if nothing is still to come: the blanket waits for it
//   dressed.dent                            { bed, H, low, shade } for the bed (src/dents.js), or null
import * as THREE from 'three';
import { smooth } from '../../maths.js';
import { piece } from '../../turns.js';
import { stillOf } from './still.js';
import { maps, frameOf, bodyOn, press, floorsOf, shadeOf } from './press.js';
import { drape } from './drape.js';
import { createStrands, bodyFor, showShapes } from './hair.js';

// 可以改：FALL 是衣服和頭髮用幾秒落到床上，RISE 是起身時用幾秒回來。
const FALL = 0.9, RISE = 0.35;
const SOON = 0.5, MANY = 3, SHARE = 4;           // how far they lie when it may begin; how many beds and clothes are remembered; milliseconds a picture while it is worked out
const RIBBON = { thick: 0.006, pile: 0, rounds: 300, bend: 0.12, stiff: 0.6, wave: { high: 0.0006, long: 0.26 } }, BACK = 0.3;      // BACK: the chest looks up at least so much for somebody on their back

export function createDressed(fig, { tape = null, moment, swings, hair = true } = {}) {
  const { group } = fig, made = new WeakMap(), known = new Map(), d = { k: 0, busy: false, dent: null, holds: false, update, get ready() { return !waits || d.k === 1; } }; let job = null, now = null, on = null, waits = false;

  // Made once for the hair and once for the ribbons they have on. Other meshes (a new haircut) are new ones.
  function* strandsOf(options) { let first = null; group.traverse(m => { if (!first && m.isSkinnedMesh && m.visible && options.names.test(m.name)) first = m; }); if (!first) return null; if (!made.has(first)) made.set(first, yield* createStrands(fig, options)); return made.get(first); }
  function* work(bed) {
    const still = moment(), frame = frameOf(bed.seat), front = new THREE.Vector3(0, 0, 1).applyQuaternion(still.turn(fig.bones.chest)).y, m = maps(), shapes = [], worn = []; yield;
    yield* bodyOn(m, group, still, frame, bed.flat, false); let H = yield* press(bed, m.low, 20); const list = yield* drape(fig, still, floorsOf(frame, H, m.low, bed.edges).cloth, worn), laid = new Set(list.map(o => o.bone));
    for (const bone of swings()) if (!laid.has(bone)) list.push({ bone, position: bone.position.clone(), quaternion: new THREE.Quaternion() });      // hair lies as small bones of its own, over the older ones as they were modelled
    yield* bodyOn(m, group, still, frame, bed.flat, true); H = yield* press(bed, m.low); const floors = floorsOf(frame, H, m.low); let body = null;
    for (const [options, how] of !hair ? [] : [[{ names: HAIR }, { pinned: floors.pinned, tuck: front > BACK, thick: 0.01 }], [BRAID, { thick: 0.006, pile: 0, bend: 0.8, stiff: 0.95 }], ...tape ? [[tape, RIBBON]] : []]) { const s = yield* strandsOf(options); if (s) body ??= yield* bodyFor(group, still); if (s) shapes.push({ s, list: yield* s.settle(still, how === RIBBON ? floors.cloth : floors.hair, body, how) }); }
    if (worn.length) shapes.push({ s: { show: showShapes }, list: worn }); return { list, shapes, dent: { bed, H, low: m.low, shade: yield* shadeOf(bed, H, m.low) } };
  }
  function show(w) { now.list.forEach(({ bone, position, quaternion }, i) => { const [p, q] = now.from[i]; bone.position.lerpVectors(p, position, w); bone.quaternion.slerpQuaternions(q, quaternion, w); }); if (now.w !== w) { now.w = w; for (const { s, list } of now.shapes) s.show(list, w); } }
  function drop() { if (now) show(0); now = job = on = d.dent = null; d.k = 0; d.busy = d.holds = false; }
  function update(dt, bed, key, w, up) {
    waits = !!key;
    if (on && (up || !bed || key !== on)) { if (!d.holds) return drop(); d.k -= dt / RISE; if (d.k <= 0) return drop(); show(smooth(d.k)); return; }
    if (!bed || up) return; if (!on) { on = key; now = known.get(key) ?? null; if (!now) { job = work(bed); d.busy = true; } }
    if (job) { let out; if (!piece({ next: () => { const r = job.next(); if (r.done) out = r.value; return r; } }, SHARE)) return; job = null; d.busy = false; if (known.size >= MANY) known.delete(known.keys().next().value); known.set(key, now = out); }
    if (w < SOON) return; if (!d.holds) { d.holds = true; now.from = now.list.map(({ bone }) => [bone.position.clone(), bone.quaternion.clone()]); d.dent = now.dent; } d.k = Math.min(1, d.k + dt / FALL); show(smooth(d.k));
  }
  return d;
}
const HAIR = /^(hair|inner|sidehair|fronthair|bangs)$/, BRAID = { names: /^braid$/, gap: 0.03, join: 0.02 };      // the loops of a braid hold on to each other
