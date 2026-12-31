// 屋外：山坡、小溪、瀑布、池塘、小路和樹林，把各個部分接起來。
// The outdoors: it joins the parts; each part is a file of its own and can be used without this one. Winter is what everybody sees. Early autumn is not finished: ?outdoors=autumn shows it. ?outdoors=off is the flat ground of before, to compare with.
import * as THREE from 'three';
import { GROUND_Y, shape, wades } from '../land.js';
import { createLand, near, along } from './land.js';
import { createGround } from './ground.js';
import { createWater, FOOT } from './brook.js';
import { createSplash } from './splash.js';
import { createRocks } from './rocks.js';
import { outsidePlan } from './plan.js';
import { createCrossings } from './crossings.js';
import { createFall } from './fall.js';
import { createPlants, createTouch, landPicture } from './plants.js';
import { createWood } from './trees.js';
import { createLeaves } from './leaves.js';
import { createHear } from './hear.js';
import { stepOutside, outside, gust, WIND } from './outside.js';
import { SHADE, SHADE_AT, shadeParts, createShade } from './shade.js';
import { createGlints } from './glints.js';
import { lanterns as lamplight } from './choice.js';
import { createLanterns, lanternParts, LAMPLIT } from './lanterns.js';
import { more } from '../around.js';
import { daylight } from '../materials.js';
import { contact } from '../grounded.js';
import { outdoors, seats, FLOOR_Y } from '../layout.js';
import { BOUNDS, LEVELS, PLACES, POND, SKYBED } from './map.js';

let laid = null, season = 'winter'; const FAR = 34;                                          // metres of forest beyond the last path

export const land = () => laid, yard = (canvas, pad, k) => outsidePlan(laid, canvas, pad, k, season === 'winter');
// Before the forest is drawn: trees keep away from water, paths and cliff, and stand as high as the ground.
export function prepare(world, year = 'winter') {
  season = year;   const land = laid = createLand(); shape.up = land.y; shape.shaded = true; const old = new Set(world.trees.map(t => `${t.x - t.h * 0.13},${t.z - t.h * 0.13}`)), stays = b => !(b.kind === 'hidden' && old.has(`${b.x0},${b.z0}`)); for (const k of ['blocks', 'solids', 'camBlocks']) world[k] = world[k].filter(stays);
  let s = 20261230; const rnd = () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296), [x0, z0, x1, z1] = BOUNDS, trees = [], far = [], cells = new Map(), key = (x, z) => Math.floor(x / 3) + ',' + Math.floor(z / 3);
  const close = (x, z, r) => { for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (const t of cells.get(key(x + i * 3, z + j * 3)) ?? []) if (Math.hypot(t.x - x, t.z - z) < r) return true; return false; };
  for (let i = 0; i < 12000; i++) {
    const x = x0 - FAR + rnd() * (x1 - x0 + 2 * FAR), z = z0 - FAR + rnd() * (z1 - z0 + 2 * FAR), h = 4.5 + rnd() * 5, turn = rnd() * 6.28, out = Math.max(x0 - x, x - x1, z0 - z, z - z1); if (close(x, z, out > 0 ? 2.8 : 2.4)) continue;
    if (out < 14) { if (x > -8.5 && x < 23 && z > -5 && z < 29.5 || Math.hypot(x - 9.6, z - 16.2) < 5) continue; if (PLACES.free.some(([a, b, r]) => Math.hypot(a - x, b - z) < r + h * 0.16)) continue; if (land.trail(x, z, 9).d < 1.5 + h * 0.2 || land.shore(x, z, 9).d < 1.2 + h * 0.18) continue; const e = land.raw(x, z); if (Math.abs(land.raw(x + 1, z) - e) > 0.5 || Math.abs(land.raw(x, z + 1) - e) > 0.5 || Math.abs(land.raw(x, z - 1) - e) > 0.5) continue; }
    const t = { x, z, h, turn, y: land.raw(x, z) }; (cells.get(key(x, z)) ?? cells.set(key(x, z), []).get(key(x, z))).push(t); (out > 13 ? far : trees).push(t);
  }
  for (const t of trees) t.y = land.y(t.x, t.z); const [bx, bz, br] = PLACES.birch; trees.forEach((t, i) => { const n = Math.hypot(t.x - bx, (t.z - bz) * 0.7) / br; t.birch = n < 1 && i % 6 > 0; t.leafy = t.birch || i % 5 < 2; }); world.leafy = trees.filter(t => t.leafy); world.trees = trees.filter(t => !t.leafy); world.farTrees = far;
  // Half a trunk to sit on. A seat belongs to a floor, so each of these is a floor of its own, as high as the ground there.
  for (const [x, z, facing] of PLACES.seats) { FLOOR_Y.push(GROUND_Y + land.y(x, z)); seats.push({ f: FLOOR_Y.length - 1, at: [x, z], h: 0.46, facing, look: [x + Math.sin(facing) * 6, GROUND_Y + land.y(x, z) + 0.9, z + Math.cos(facing) * 6], pose: 'sit', zh: '木頭' }); }
  // The bed of planks under the stars. sky: you look up from it through your own eyes, and stay awake.
  { const [x, z, facing] = PLACES.sky, y = GROUND_Y + land.y(x, z), at = [x - Math.sin(facing) * 0.78, z - Math.cos(facing) * 0.78]; FLOOR_Y.push(y); seats.push({ f: FLOOR_Y.length - 1, at, h: SKYBED, facing, look: [x + Math.sin(facing) * 6, y + 9, z + Math.cos(facing) * 6], above: () => [x + Math.sin(facing) * 4, y + 9, z + Math.cos(facing) * 4], pose: 'lie', reach: 2.6, sky: true, zh: '看星星的木台' }); }
  for (const t of trees) { const r = t.h * (world.leafy.includes(t) ? 0.05 : 0.13), b = { kind: 'hidden', x0: t.x - r, z0: t.z - r, x1: t.x + r, z1: t.z + r, y0: GROUND_Y + t.y, y1: 4 + t.y, yA: 4 + t.y, yB: 4 + t.y, solid: true, cam: false, alongX: true, tree: !world.leafy.includes(t) }; world.blocks.push(b); world.solids.push(b); }
}

// Stones: a low one is a step, a high one stops you until you jump on it.
export function stones(world, list, ground) {
  for (const r of list) { const half = r.size * 0.62, top = r.y + 0.56 * r.size * r.flat, over = top - ground.firm(r.x, r.z), box = { x0: r.x - half, x1: r.x + half, z0: r.z - half, z1: r.z + half }; if (over > 0.04 && over < 0.33) world.surfaces.push({ ...box, y: top }); else if (over >= 0.33) world.solids.push({ kind: 'hidden', ...box, y0: top - 2, y1: top, yA: top, yB: top, solid: true, cam: false, alongX: true }); }
}

// 可以改：畫質調低時，草和落葉還剩多少（1 是全部）。
const INDOORS = 0.35, STROLL = 1.4, SHARE = { low: 0.4, medium: 0.7, high: 1 };
// What a tree keeps from the ground it keeps from people too, corner by corner, so that it slides over whoever walks. In the shade their light is weaker and bluer. Not inside the house.
more.add = s => { Object.assign(s.uniforms, shadeParts, lanternParts, { time: outside.time, wind: outside.wind, sunny: outside.sunny });
  s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\nvarying vec3 vSun${lamplight ? ', vLamp' : ''}; uniform float sunny; ${WIND} ${SHADE} ${SHADE_AT}`).replace('#include <project_vertex>', '#include <project_vertex>\n{ vec3 p = (modelMatrix * vec4(transformed, 1.0)).xyz;' + (lamplight ? ' vLamp = p;' : '') + ' float inside = step(0.0, p.x) * step(p.x, 18.0) * step(0.0, p.z) * step(p.z, 12.0); vSun = mix(vec3(1.0), mix(vec3(1.06, 1.03, 0.98), vec3(0.60, 0.66, 0.82), keptTrees(inTrees(p, 1.2))), sunny * (1.0 - inside)); }');
  s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vSun${lamplight ? `, vLamp; ${LAMPLIT}` : ';'}`).replace('#include <opaque_fragment>', `outgoingLight *= vSun${lamplight ? ' * (1.0 + lamplit(vLamp, normalize(N), plainly))' : ''};\n#include <opaque_fragment>`); };
// In the sun people have a shade of their own, so the dark spot under their feet is weaker there; in the shade of a tree it stays as it was, or they would seem to float.
const inSun = { value: 0.55 }, INSIDE = 'step(0.0, p.x) * step(p.x, 18.0) * step(0.0, p.z) * step(p.z, 12.0)';
Object.assign(contact, { head: `uniform float inSun; ${WIND} ${SHADE} ${SHADE_AT}`, here: `mix(1.0, inSun, shadeOn * (1.0 - ${INSIDE}) * (1.0 - keptTrees(inStill(p, 1.5))))`, parts: { ...shadeParts, time: outside.time, wind: outside.wind, inSun } });
// What feet find out here: the ground, the snow on it, and the ice.
// Ice at the banks carries whoever steps on it: once feet went through what looked like snow and walked on the bed below. Asked every time, since only winter has ice.
export function treads({ ground, water, land }) {
  const onIce = (x, z) => ground.wet(x, z) < 0.6 ? water.tread(x, z) : null, firm = (x, z) => { const y = ground.firm(x, z), ice = onIce(x, z); return ice !== null && ice > y ? ice : y; };
  shape.up = (x, z) => firm(x, z) - GROUND_Y; shape.top = (x, z) => Math.max(ground.top(x, z), onIce(x, z) ?? -99); shape.soft = (x, z) => onIce(x, z) === null ? ground.soft(x, z) : 0; shape.lid = (x, z) => onIce(x, z) !== null; shape.wet = (x, z) => { const w = water.lid(x, z) ? null : land.water(x, z); return w ? GROUND_Y + w.level : null; };
}
// told(name, at): a small sound at a place. people(): the figures in the picture, as for the prints in the snow. snowy(): { balls, hills }, the groups of what is made of snow (src/snow), for their shade.
export function open({ scene, forest, drawn, world, sharp, sky, lens, people, blow, told, renderer, snowy }) {
  const land = laid, took = {}, timed = (name, f) => { const t = performance.now(), r = f(); took[name] = Math.round(performance.now() - t); return r; }, snow = drawn.group.children.find(m => m.name === 'snow'), lanterns = createLanterns({ renderer, top: (x, z) => ground.top(x, z), man: () => shape.snowy }), ground = timed('ground', () => createGround({ lanterns, land, trees: [...world.trees, ...world.leafy, { x: outdoors.snowman[0], z: outdoors.snowman[1], h: 2.4 }], leafy: world.leafy, sharp, old: snow, season }));
  // The old ground is the last part of the snow on the house: its triangles go.
  { const p = snow.geometry.attributes.position, idx = snow.geometry.index.array; let base = 0; while (!(p.getX(base) === -110 && p.getZ(base) === -110)) base++; snow.geometry.setIndex(Array.from(idx).filter((_, i) => idx[i - i % 3] < base)); }
  const water = timed('water', () => createWater({ land, scene, air: forest.air })); treads({ ground, water, land }); const splash = createSplash({ scene }), ways = timed('ways', () => createCrossings({ land, ground, scene })), rocks = timed('rocks', () => createRocks({ land, scene, clear: ways.near })), fall = createFall({ scene }), picture = landPicture(ground), plants = timed('plants', () => createPlants({ scene, land, ground, picture, clear: (x, z, by) => ways.near(x, z, by) || rocks.list.some(r => Math.hypot(r.x - x, r.z - z) < r.size * 1.05 + by * 0.5) })), touch = createTouch(), wood = timed('wood', () => createWood({ scene, leafy: world.leafy, far: world.farTrees, pines: forest.group.children.filter(o => o.isInstancedMesh), cover: rocks.cover, fog: scene.fog })), leaves = createLeaves({ scene, leafy: world.leafy, water, picture });
  stones(world, rocks.list, ground); ways.put(world); { const [x, z, a, b] = POND, y = GROUND_Y + LEVELS.at(-1)[1] + 0.01; world.surfaces.push({ x0: x - a * 1.03, x1: x + a * 1.03, z0: z - b * 1.03, z1: z + b * 1.03, y, on: water.bears }); shape.slip = (px, pz, py) => Math.abs(py - y) < 0.06 && water.bears(px, pz); }      // the frozen pond
  shape.under = (x, y, z) => shape.slip(x, z, y) ? 'stone' : ways.kind(x, y, z) ?? (wades(x, y, z) ? 'water' : shape.snowy || y > ground.firm(x, z) + 0.07 || x > 0 && x < 18 && z > 0 && z < 12 ? null : 'leaves');
  const { X0, Z0, NX, NZ, CELL } = ground.net, of = name => wood.group.children.filter(o => o.name === name && !o.userData.span?.some(v => !isFinite(v))).map(mesh => ({ mesh, loose: name === 'outdoor-leaves' })), size = new THREE.Vector2(), snowman = forest.group.children.filter(o => o.isMesh && !o.isInstancedMesh && o.material.isMeshBasicMaterial);
  const shade = createShade({ renderer, box: [X0, Z0, X0 + NX * CELL, Z0 + NZ * CELL], trees: [...of('outdoor-near-pines'), ...of('outdoor-wood'), ...of('outdoor-leaves'), ...[...rocks.group.children, ...ways.group.children].filter(o => !/cliff|icicles|heaps|caps/.test(o.name)).map(mesh => ({ mesh, low: true, high: mesh.name === 'outdoor-rails' })), ...snowman.map(mesh => ({ mesh, low: true, high: true, snowy: true }))], floor: (x, z) => Math.max(ground.top(x, z), shape.wet(x, z) ?? -99) }), glints = createGlints({ picture });
  const parts = { ground: ground.group, water: water.mesh, splash: splash.group, rocks: rocks.group, ways: ways.group, fall: fall.group, plants: plants.group, wood: wood.group, leaves: leaves.group, glints: glints.mesh }, white = [snow, ...snowman]; if (lamplight) for (const m of snowman) lanterns.thing(m.material); scene.add(...Object.values(parts));
  const hear = createHear({ line: land.brook, quick: s => land.speed(LEVELS, s), height: s => GROUND_Y + along(LEVELS, s), fall: [FOOT[0], 1.2, FOOT[1]] });
  const all = { shade, glints, lanterns,
    // The light of the lanterns in the snow: false as it was, true worked out for every point (lanterns.js).
    lamplight(on) { lanterns.set(on); ground.lanterns(on); }, land, ground, water, ways, splash, plants, wood, leaves, fall, parts, took, outside, season: null,
    dress(name) { all.season = name; shape.snowy = name === 'winter'; shade.dress(name); glints.dress(name); for (const o of forest.group.children) if (o.isPoints) o.visible = shape.snowy; ground.dress(name); if (lanterns.on) ground.lanterns(true); water.dress(name); rocks.dress(name); ways.dress(name); plants.dress(name); wood.dress(name); leaves.dress(name); for (const m of white) m.visible = name === 'winter'; },
    detail(level) { const k = SHARE[level]; shade.people(level !== 'low'); inSun.value = level === 'low' ? 1 : 0.55; glints.detail(level !== 'low'); plants.detail(k); leaves.detail(k); fall.mist.visible = level === 'high'; },
    // 可以改：STROLL 是在外面慢慢走一秒幾公尺（屋裏是 2.3），上坡和在水裏再慢一點。跑步的鍵還是一樣跑。
    pace(p, run) {
      if (p.x > -0.5 && p.x < 18.5 && p.z > -0.5 && p.z < 12.8) return undefined; const s = Math.sin(p.facing) * 0.4, c = Math.cos(p.facing) * 0.4, up = (ground.firm(p.x + s, p.z + c) - ground.firm(p.x - s, p.z - c)) / 0.8, w = shape.wet(p.x, p.z), deep = w === null ? 0 : Math.max(0, w - p.y);
      return (run ? 5 : STROLL) * (1 - Math.min(0.4, Math.max(0, up) * 0.8)) * (1 - 0.5 * Math.min(1, deep / 0.6));
    },
    // What sounds out here: the whole brook and the waterfall (hear.js, with the distance in it, so that ways.js only adds walls and doors). In the house it stays as faint as it was.
    sounds(x, z) {
      const { brook, fall } = hear(x, z), k = x > 0 && x < 18 && z > 0 && z < 12 ? INDOORS : 1;
      return [{ name: 'brook', at: brook.at, much: brook.much * k, long: 13, reach: Infinity }, { name: 'fall', at: fall.at, much: fall.much * k, long: 13, reach: Infinity }];
    },
    // glass: the mirror that is on, if any: what it shows is drawn as well.
    step(dt, glass = null) {
      stepOutside(dt, sky, sky.shown.wind ?? 1, shape.snowy); ground.lift(outside.lift); blow?.((sky.shown.wind ?? 1) * (0.55 + 0.9 * gust(lens.position.x, lens.position.z)));      // the same gust that bends the grass is heard
      const here = [...people()]; splash.walk(here, water); touch(here); shadow(here); lanterns.step(dt, here, shape.snowy ? snowy?.().balls.children ?? [] : []); plants.step(lens, (x, y, z) => told?.(shape.snowy ? 'shed' : 'rustle', [x, y, z]), glass); { const near = here.reduce((a, b) => Math.min(a, b.group.position.distanceTo(lens.position)), 9); wood.step(lens, near < 0.8 ? 0 : Math.min(2.8, near * 0.8), glass); } leaves.step(lens, here, (x, z) => land.trail(x, z, 2).d > 0.9 && !water.flow(x, z) && land.free(x, z) > 0.1);
      const y = ground.top(lens.position.x, lens.position.z) + 0.25; if (lens.position.y < y && !(lens.position.x > 0 && lens.position.x < 18 && lens.position.z > 0 && lens.position.z < 12)) { lens.position.y = y; lens.updateMatrixWorld(); }
    } };
  // The picture of the people lies round whoever is nearest to the camera. The blot under their feet is blue in the sun, as their shade is.
  function shadow(here) {
    const [near] = here.map(b => b.group.position).sort((a, b) => a.distanceToSquared(lens.position) - b.distanceToSquared(lens.position)), on = outside.sunny.value * (near && (near.x < 0 || near.x > 18 || near.z < 0 || near.z > 12) ? 1 : 0);
    renderer.getDrawingBufferSize(size); shade.step(on ? here : [], near ?? lens.position, daylight, snowy?.()); shade.look(lens, forest.air, size); glints.step(lens, size.y); contact.ink.value.set(0.012 + 0.06 * on, 0.006 + 0.09 * on, 0.004 + 0.18 * on);
  }
  all.dress(season); if (lamplight) all.lamplight(true); return all;
}
