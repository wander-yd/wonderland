// 屋外試驗：網址加 ?outdoors=winter 或 ?outdoors=autumn 才會打開。
// A trial of the new outdoors in the real house: ?outdoors=winter or =autumn. Without it nothing here is loaded. It joins the parts; each part is a file of its own and can be used without this one.
import * as THREE from 'three';
import { GROUND_Y, shape } from '../land.js';
import { createLand } from './land.js';
import { createGround } from './ground.js';
import { createWater } from './brook.js';
import { createSplash } from './splash.js';
import { createRocks } from './rocks.js';
import { createFall } from './fall.js';
import { createPlants, createTouch, landPicture } from './plants.js';
import { createWood } from './trees.js';
import { createLeaves } from './leaves.js';
import { stepOutside, outside, gust } from './outside.js';
import { BOUNDS, SMALL } from './map.js';
import { NEW, createShade, sunlit, shadeParts } from './shade.js';
import { WIND } from './outside.js';
import { more } from '../around.js';
import { daylight } from '../materials.js';

export const wanted = new URLSearchParams(location.search).get('outdoors');
let laid = null; const FAR = 34;                                          // metres of forest beyond the last path

export const land = () => laid;
// Before the forest is drawn: trees keep away from water, paths and cliff, and stand as high as the ground.
export function prepare(world) {
  const land = laid = createLand(); shape.up = land.y; const old = new Set(world.trees.map(t => `${t.x - t.h * 0.13},${t.z - t.h * 0.13}`)), stays = b => !(b.kind === 'hidden' && old.has(`${b.x0},${b.z0}`)); for (const k of ['blocks', 'solids', 'camBlocks']) world[k] = world[k].filter(stays);
  let s = 20261230; const rnd = () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296), [x0, z0, x1, z1] = BOUNDS, trees = [], far = [], cells = new Map(), key = (x, z) => Math.floor(x / 3) + ',' + Math.floor(z / 3);
  const close = (x, z, r) => { for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (const t of cells.get(key(x + i * 3, z + j * 3)) ?? []) if (Math.hypot(t.x - x, t.z - z) < r) return true; return false; };
  for (let i = 0; i < 12000; i++) {
    const x = x0 - FAR + rnd() * (x1 - x0 + 2 * FAR), z = z0 - FAR + rnd() * (z1 - z0 + 2 * FAR), h = 4.5 + rnd() * 5, turn = rnd() * 6.28, out = Math.max(x0 - x, x - x1, z0 - z, z - z1); if (close(x, z, out > 0 ? 2.8 : 2.4)) continue;
    if (out < 14) { if (x > -8.5 && x < 23 && z > -5 && z < 29.5 || Math.hypot(x - 9.6, z - 16.2) < 5) continue; if (land.trail(x, z, 9).d < 1.5 + h * 0.2 || land.shore(x, z, 9).d < 1.2 + h * 0.18) continue; const e = land.raw(x, z); if (Math.abs(land.raw(x + 1, z) - e) > 0.5 || Math.abs(land.raw(x, z + 1) - e) > 0.5 || Math.abs(land.raw(x, z - 1) - e) > 0.5) continue; }
    const t = { x, z, h, turn, y: land.raw(x, z) }; (cells.get(key(x, z)) ?? cells.set(key(x, z), []).get(key(x, z))).push(t); (out > 13 ? far : trees).push(t);
  }
  for (const t of trees) t.y = land.y(t.x, t.z); world.leafy = trees.filter((_, i) => i % 5 < 2); world.trees = trees.filter((_, i) => i % 5 > 1); world.farTrees = far;
  for (const t of trees) { const r = t.h * (world.leafy.includes(t) ? 0.05 : 0.13), b = { kind: 'hidden', x0: t.x - r, z0: t.z - r, x1: t.x + r, z1: t.z + r, y0: GROUND_Y + t.y, y1: 4 + t.y, yA: 4 + t.y, yB: 4 + t.y, solid: true, cam: false, alongX: true }; world.blocks.push(b); world.solids.push(b); }
}

// Stones: a low one is a step, a high one stops you until you jump on it.
export function stones(world, list, ground) {
  for (const r of list) { const half = r.size * 0.62, top = r.y + 0.56 * r.size * r.flat, over = top - ground.firm(r.x, r.z), box = { x0: r.x - half, x1: r.x + half, z0: r.z - half, z1: r.z + half }; if (over > 0.04 && over < 0.33) world.surfaces.push({ ...box, y: top }); else if (over >= 0.33) world.solids.push({ kind: 'hidden', ...box, y0: top - 2, y1: top, yA: top, yB: top, solid: true, cam: false, alongX: true }); }
}

// 可以改：畫質調低時，草和落葉還剩多少（1 是全部）。
const SHARE = { low: 0.4, medium: 0.7, high: 1 };
// people(): the figures in the picture, as for the prints in the snow.
// Trial: what a tree keeps from the ground it keeps from people too. In the shade their light is weaker and bluer.
if (NEW) more.add = s => { Object.assign(s.uniforms, shadeParts, { time: outside.time, wind: outside.wind, sunny: outside.sunny }); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vPlace;').replace('#include <project_vertex>', '#include <project_vertex>\nvPlace = (modelMatrix * vec4(transformed, 1.0)).xyz;');
  s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vPlace; uniform float sunny; ${WIND} ${sunlit(true)}`).replace('#include <opaque_fragment>', 'outgoingLight *= mix(vec3(1.0), mix(vec3(0.60, 0.66, 0.82), vec3(1.06, 1.03, 0.98), sunlit(vPlace, 0.0)), sunny);\n#include <opaque_fragment>'); };
export function open({ scene, forest, drawn, world, sharp, sky, lens, people, blow, renderer }) {
  const land = laid, took = {}, timed = (name, f) => { const t = performance.now(), r = f(); took[name] = Math.round(performance.now() - t); return r; }, snow = drawn.group.children.find(m => m.name === 'snow'), ground = timed('ground', () => createGround({ land, trees: [...world.trees, ...world.leafy], sharp, old: snow }));
  // The old ground is the last part of the snow on the house: its triangles go.
  { const p = snow.geometry.attributes.position, idx = snow.geometry.index.array; let base = 0; while (!(p.getX(base) === -110 && p.getZ(base) === -110)) base++; snow.geometry.setIndex(Array.from(idx).filter((_, i) => idx[i - i % 3] < base)); }
  shape.up = (x, z) => ground.firm(x, z) - GROUND_Y; shape.top = ground.top; shape.soft = ground.soft;
  const water = timed('water', () => createWater({ land, scene, air: forest.air })), splash = createSplash({ scene }), rocks = timed('rocks', () => createRocks({ land, scene })), fall = createFall({ scene }), picture = landPicture(ground), plants = timed('plants', () => createPlants({ scene, land, ground, picture })), touch = createTouch(), wood = timed('wood', () => createWood({ scene, leafy: world.leafy, far: world.farTrees, pines: forest.group.children.filter(o => o.isInstancedMesh), cover: rocks.cover, fog: scene.fog })), leaves = createLeaves({ scene, leafy: world.leafy, water, picture });
  stones(world, rocks.list, ground);
  const { X0, Z0, NX, NZ, CELL } = ground.net, pines = forest.group.children.filter(o => o.isInstancedMesh), shade = NEW && createShade({ renderer, box: [X0, Z0, X0 + NX * CELL, Z0 + NZ * CELL], trees: [...pines.map(mesh => ({ mesh })), ...wood.group.children.filter(o => o.isInstancedMesh && o.name !== 'outdoor-far-pines').map(mesh => ({ mesh, loose: mesh.name === 'outdoor-leaves' }))] }), size = new THREE.Vector2();
  const parts = { ground: ground.group, water: water.mesh, splash: splash.group, rocks: rocks.group, fall: fall.group, plants: plants.group, wood: wood.group, leaves: leaves.group }, white = [snow, ...forest.group.children.filter(o => o.isMesh && !o.isInstancedMesh && o.material.isMeshBasicMaterial)]; scene.add(...Object.values(parts));
  const all = { shade, land, ground, water, splash, plants, wood, leaves, fall, parts, took, outside, season: null,
    dress(name) { all.season = name; if (shade) shade.dress(name); ground.dress(name); water.dress(name); rocks.dress(name); plants.dress(name); wood.dress(name); leaves.dress(name); for (const m of white) m.visible = name === 'winter'; },
    detail(level) { const k = SHARE[level]; plants.detail(k); leaves.detail(k); fall.mist.visible = level === 'high'; },
    step(dt) {
      stepOutside(dt, sky, sky.shown.wind ?? 1); blow?.((sky.shown.wind ?? 1) * (0.55 + 0.9 * gust(lens.position.x, lens.position.z)));      // the same gust that bends the grass is heard
      const here = [...people()]; splash.walk(here, water); touch(here); if (shade) { shade.step(here, here.map(b => b.group.position).sort((a, b) => a.distanceToSquared(lens.position) - b.distanceToSquared(lens.position))[0] ?? lens.position, daylight); shade.look(lens, forest.air, daylight, renderer.getDrawingBufferSize(size)); } plants.step(lens); wood.step(lens); leaves.step(lens, here, (x, z) => land.trail(x, z, 2).d > 0.9 && !water.flow(x, z) && land.free(x, z) > 0.1);
      const y = ground.top(lens.position.x, lens.position.z) + 0.25; if (lens.position.y < y && !(lens.position.x > 0 && lens.position.x < 18 && lens.position.z > 0 && lens.position.z < 12)) { lens.position.y = y; lens.updateMatrixWorld(); }
    } };
  all.dress(wanted === 'autumn' ? 'autumn' : 'winter'); return all;
}
