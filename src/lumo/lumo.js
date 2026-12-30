// 把 Lumo 畫出來，和每種姿勢的角度。
// Draws Lumo with his own light: soft two-tone shade, pale velvet edge, thin plum outline. Loads lumo.json and its pictures.
import { raw } from '../bytes.js';
import * as THREE from 'three';
import { comb } from './hairs.js';
import { growTufts, grow } from './tufts.js';
import { bathe } from '../around.js';
import { loadPicture } from '../picture.js';
import { turn } from '../turns.js';
import { createGills } from './gills.js';
import { D } from '../maths.js';

// Turns are in degrees [x, y, z]: x tips the nose down, y turns to his left, z rolls. `up` lifts the hips, in metres.
export const POSES = {
  stand: { foreR: [-10], hindR: [-16] },
  walk: { up: 0.002, chest: [2], neck: [-2], head: [2], tail1: [6], tail2: [3], tail3: [-3], tail4: [-5], tail5: [-6] },
  stretch: { tail1: [-4], tail2: [-6], tail3: [-6], tail4: [-6], tail5: [4], foreL: [50], foreR: [50], hindL: [60], hindR: [60] },
  fly: { slim: true, up: 0.02, hips: [-14, 6], chest: [-6, -4], neck: [2, -10], head: [0, -14], tail1: [8, -4], tail2: [6], tail3: [-6], tail4: [-14], tail5: [12], foreL: [2, 0, 8], foreR: [-12, 0, -6], hindL: [34, 0, 8], hindR: [20, 0, -6] },
  glide: { slim: true, up: 0.02, hips: [-4], chest: [-4], neck: [8], head: [6], tail1: [2], tail2: [6], tail3: [-12], tail4: [-22], tail5: [-12], foreL: [46, 0, 7], foreR: [32, 0, -7], hindL: [60, 0, 6], hindR: [48, 0, -6] },
  hover: { slim: true, up: 0.05, hips: [-42], chest: [-10], neck: [24], head: [27], tail1: [-10, 10], tail2: [-8, 18], tail3: [-4, 16], tail4: [6, 2], tail5: [8, -12], foreL: [38, 0, 5], foreR: [38, 0, -5], hindL: [40, 0, 6], hindR: [40, 0, -6] },
  sit: { up: -0.034, hips: [-18], chest: [-10], neck: [10], head: [18], tail1: [30, 58], tail2: [6, 28], tail3: [10, 2], tail4: [-10, -8], tail5: [-22, -10], foreL: [28], foreR: [28], hindL: [12, 0, 16], hindR: [12, 0, -16], squash: 0.66 },
  lie: { up: -0.052, hips: [2], chest: [2], neck: [10], head: [-4], tail1: [4, 14], tail2: [2, 20], tail3: [-4, 18], tail4: [-8, 12], tail5: [-6, 8], foreL: [-66, 0, 14], foreR: [-66, 0, -14], hindL: [-10, 0, 20], hindR: [-10, 0, -20], squash: 0.45 },
  curl: { up: -0.056, slim: true, hips: [2, 0, 0], chest: [7, -34], neck: [20, -30], head: [6, -24, -8], tail1: [3, 62], tail2: [0, 52], tail3: [0, 36], tail4: [0, 24], tail5: [0, 14], foreL: [-60, 0, 8], foreR: [-60, 0, -8], hindL: [-10, 0, 14], hindR: [-10, 0, -14], squash: 0.45 },
  stroked: { slim: true, up: 0.03, hips: [-8], chest: [-5], neck: [8], head: [7], tail1: [4], tail2: [4], tail3: [-2], tail4: [-8], tail5: [-8], foreL: [24, 0, 6], foreR: [18, 0, -6], hindL: [38, 0, 6], hindR: [30, 0, -6] },
  held: { slim: true, up: 0.02, hips: [-10, 0], chest: [-8, -6], neck: [10, -18], head: [12, -26, 4], tail1: [-10, -12], tail2: [-14, -12], tail3: [-10, -8], tail4: [4, 2], tail5: [14, 6], foreL: [-34, 0, 4], foreR: [-20, 0, -4], hindL: [6, 0, 4], hindR: [16, 0, -4] },
  sitTailBehind: { up: -0.034, hips: [-18], chest: [-10], neck: [10], head: [18], tail1: [40], foreL: [28], foreR: [28], hindL: [12, 0, 16], hindR: [12, 0, -16], squash: 0.66 },
};

export async function buildLumo(data, base = './') {
  const group = new THREE.Group(), sun = { value: new THREE.Vector3(0.35, 0.75, 0.55).normalize() }, maps = {};
  await Promise.all([...new Set(data.parts.map(p => p.look.map).filter(Boolean))].map(async n => { const t = maps[n] = await loadPicture(base + n); t.colorSpace = THREE.SRGBColorSpace; t.flipY = false; t.anisotropy = 8; }));
  const bones = {}, list = data.bones.map(b => { const o = bones[b.name] = new THREE.Bone(); o.name = b.name; return o; }), at = Object.fromEntries(data.bones.map(b => [b.name, b.at]));
  for (const b of data.bones) { const o = bones[b.name], p = b.parent ? at[b.parent] : [0, 0, 0]; o.position.set(b.at[0] - p[0], b.at[1] - p[1], b.at[2] - p[2]); (b.parent ? bones[b.parent] : group).add(o); }
  group.updateMatrixWorld(true);
  const skeleton = new THREE.Skeleton(list), meshes = {}, home = bones.hips.position.y, lines = {}; let wet = [];
  const attach = (g, m, name, order) => { const s = new THREE.SkinnedMesh(g, m); s.name = name; s.renderOrder = order; s.frustumCulled = false; s.bind(skeleton, new THREE.Matrix4()); group.add(s); return s; };
  // The material of one part. k: its `look` in lumo.json.
  function skin(k) {
    const m = new THREE.MeshBasicMaterial({ vertexColors: true, map: k.map ? maps[k.map] : null, transparent: !!k.alpha, depthWrite: !k.alpha, side: k.alpha ? THREE.DoubleSide : THREE.FrontSide, forceSinglePass: true });
    if (k.alpha) { m.polygonOffset = true; m.polygonOffsetFactor = -1; m.polygonOffsetUnits = -4; }
    else {
      m.onBeforeCompile = s => {
        s.uniforms.sun = sun; s.uniforms.tint = { value: new THREE.Vector3(...k.shade) };
        s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vN, vE;').replace('#include <project_vertex>', '#include <project_vertex>\nvN = inverseTransformDirection(transformedNormal, viewMatrix); vE = isOrthographic ? vec3(viewMatrix[0][2], viewMatrix[1][2], viewMatrix[2][2]) : cameraPosition - (modelMatrix * vec4(transformed, 1.0)).xyz;')
          .replace('#include <common>', '#include <common>\n#ifndef isOrthographic\n#define isOrthographic (projectionMatrix[2][3] == 0.0)\n#endif');
        s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vN, vE; uniform vec3 sun, tint;')
          .replace('#include <color_fragment>', `#include <color_fragment>\nvec3 N = normalize(vN); diffuseColor.rgb *= mix(tint, vec3(1.0), smoothstep(${k.edge.toFixed(3)}, ${(k.edge + k.soft).toFixed(3)}, dot(N, sun)));
float rim = pow(1.0 - max(dot(N, normalize(vE)), 0.0), 2.5) * (0.35 + 0.65 * max(N.y, 0.0)); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(1.0, 0.95, 0.94), rim * ${(k.velvet || 0).toFixed(2)});`);
        bathe(s, sun, { face: true });      // round all over: steps would run across him like contour lines
      };
      m.customProgramCacheKey = () => JSON.stringify(k);
    }
    return m;
  }
  for (const p of data.parts) {
    await turn();
    const g = new THREE.BufferGeometry(), f = (k, n) => new THREE.BufferAttribute(new Float32Array(raw(p[k])), n), k = p.look;
    g.setAttribute('position', f('pos', 3)); g.setAttribute('normal', f('nor', 3)); g.setAttribute('uv', f('uv', 2)); g.setAttribute('color', new THREE.BufferAttribute(new Uint8Array(raw(p.col)), 3, true));
    g.setAttribute('skinIndex', new THREE.BufferAttribute(new Uint8Array(raw(p.joint)), 4)); g.setAttribute('skinWeight', f('weight', 4)); g.setIndex(new THREE.BufferAttribute(new Uint32Array(raw(p.idx)), 1));
    const names = data.bones.map(b => b.name), ways = p.name === 'body' && comb(g, names, at), m = skin(k);
    meshes[p.name] = attach(g, m, p.name, k.alpha ? 2 : 0); meshes[p.name].userData.look = k;
    if (k.line) {
      const o = new THREE.MeshBasicMaterial({ color: '#7a4256', side: THREE.BackSide });
      o.onBeforeCompile = s => { s.vertexShader = s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>\ntransformed += normal * ${(k.line / 1000).toFixed(5)};`); };
      o.customProgramCacheKey = () => 'line' + k.line; lines[p.name] = attach(g, o, p.name + 'Line', 0);
    }
    if (ways) {      // the tufts of wet fur, not drawn while he is dry (tufts.js)
      const t = growTufts(g, names, ways); await turn();
      meshes.tufts = attach(t.tufts, skin(k), 'tufts', 0); meshes.tufts.userData.look = k; lines.tufts = attach(t.line, new THREE.MeshBasicMaterial({ color: '#7a4256', side: THREE.BackSide }), 'tuftsLine', 0);
      wet = [meshes.tufts, lines.tufts]; for (const o of wet) o.visible = false; wet.bare = t.bare;
    }
  }
  // Sets a pose. `t` in seconds adds the air-swimming sway; leave it out for a still.
  function pose(name, t = null, sway = 1) {
    const p = POSES[name];
    for (const n in bones) { const [x = 0, y = 0, z = 0] = p[n] || []; bones[n].rotation.set(x * D, y * D, z * D); }
    bones.hips.position.y = home + (p.up || 0);
    for (const n of ['hindL', 'hindR']) p.squash ? bones[n].scale.set(1.45, p.squash, 1.25) : bones[n].scale.set(1, 1, 1);   // folded haunches
    p.slim ? bones.tail1.scale.set(0.76, 0.74, 1.1) : bones.tail1.scale.set(1, 1, 1);   // the tail streams out in flight
    let shut = false;
    if (t !== null) {
      const w = t * 1.7, a = sway * D;
      for (let i = 1; i < 6; i++) { bones['tail' + i].rotation.y += Math.sin(w - i * 0.65) * (2 + i * 1.7) * a; bones['tail' + i].rotation.x += Math.sin(w * 0.5 - i * 0.5) * 2 * a; }
      bones.chest.rotation.y += Math.sin(w + 0.5) * 2 * a; bones.head.rotation.y -= Math.sin(w + 0.3) * 2.5 * a; bones.hips.position.y += Math.sin(w * 0.5) * 0.008 * sway;
      for (const [i, g] of [...'ABCD'].entries()) for (const [s, k] of [['L', 1], ['R', -1]]) bones['gill' + g + s].rotation.set(Math.sin(w * 0.8 - i * 0.5) * 3 * a, Math.sin(w * 0.8 - i * 0.5 - 0.6) * 4 * a * k, 0);
      for (const [n, q] of [['foreL', 0], ['foreR', 2.4], ['hindL', 1.2], ['hindR', 3.4]]) bones[n].rotation.x += Math.sin(w * 0.8 + q) * 5 * a;
      shut = t % 4.6 < 0.14;
    }
    for (const s of 'LR') { meshes['eye' + s].visible = !shut; meshes['lid' + s].visible = shut; }
  }
  const gills = createGills({ group, bones, meshes }, lines);
  // Tints everything by the light around him. White shows his own colours.
  const tints = new Map(); group.traverse(o => { if (o.material) tints.set(o.material, o.material.color.clone()); });
  const setLight = c => { for (const [m, own] of tints) m.color.copy(own).multiply(c); };
  // His wet tufts. on: whether they are drawn; dressed: only those that no garment covers.
  const tufts = { grow: soaked => { for (const o of wet) grow(o.material, soaked); }, show(on, dressed) { for (const o of wet) { o.visible = on; o.geometry.setDrawRange(0, dressed ? wet.bare : Infinity); } } };
  pose('stand');
  return { group, tufts, sun, bones, meshes, lines, gills, pose, setLight, crown: [0.318, 0.15] };      // crown: the top of his head and how far forward it is, for the snow
}
