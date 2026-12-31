// 把模型檔變成畫面上的人：骨架、貼圖、陰影、描邊。四位人形角色共用這一份。
// Draws a figure with a skeleton from the file that rig/reduce.mjs writes: flat tones, tinted shade, one ink outline for everything.
// What a part may ask for in its look: edge, soft, shade (the shaded side), shine, gloss, rim (a thin light along the upper edges), line, ink (the outline),
// lift (lies on the cloth), double (both sides), cut and alpha (a picture with holes), push or sink (a lining, drawn a little further off), back (an outline that keeps clear of what is before it), made (what it is made of, if not what its name says in measures.js).
import { raw, floats, halves } from '../bytes.js';
import * as THREE from 'three';
import { ink as inked, REACH } from '../around.js';
import { toned } from './tone.js';
import { finely } from '../slim.js';
import { loadPicture } from '../picture.js';
import { loadLids } from '../lids.js';
import { turn } from '../turns.js';
// How far back an outline with look.back goes: 'clip' in the depth of the picture (Daisy's file), 'metres' in the world (Metachan's).
const BACK = { clip: 1, metres: 2 }, BEHIND = `if (keeps > 1.5) { vec4 at = projectionMatrix * vec4(mvPosition.xyz * (1.0 + back / length(mvPosition.xyz)), 1.0); gl_Position.z = at.z / at.w * gl_Position.w; } else if (keeps > 0.5) gl_Position.z += back * gl_Position.w;`;

// model: one file, { bones, parts }, or several on the same skeleton, { base, hoodie, ... }: the first has the bones. wear([...]) shows the first and the named ones, and hides the body parts under them.
export async function buildFigure(model, base, blink = null, { back = null } = {}) {
  const pieces = model.parts ? { all: model } : model, names = Object.keys(pieces), data = { bones: pieces[names[0]].bones, parts: names.flatMap(n => pieces[n].parts.map(p => ({ ...p, piece: n }))) }, shown = [];
  const group = new THREE.Group(), sun = { value: new THREE.Vector3(0.35, 0.55, 0.76).normalize() }, maps = {};
  await Promise.all([...new Set(data.parts.map(p => p.map).filter(Boolean))].map(async n => { const t = maps[n] = await loadPicture(new URL(n, base).href); t.colorSpace = THREE.SRGBColorSpace; t.flipY = false; t.anisotropy = 4; }));
  const lids = blink && data.parts.some(p => p.map === blink.from) ? await loadLids(new URL(blink.to, base).href) : null;
  const bones = {}, at = {}, tips = {};
  for (const b of data.bones) {
    const o = bones[b.name] = new THREE.Bone(), p = at[b.parent] ?? new THREE.Vector3(); at[b.name] = new THREE.Vector3(...b.at); if (b.tip) tips[b.name] = new THREE.Vector3(...b.tip);
    o.name = b.name; o.position.copy(at[b.name]).sub(p); (bones[b.parent] ?? group).add(o);
  }
  group.updateMatrixWorld(true);
  const skeleton = new THREE.Skeleton(data.bones.map(b => bones[b.name])), materials = [], skins = [];
  const attach = (g, m, name) => { const s = new THREE.SkinnedMesh(g, m); s.name = name; s.frustumCulled = false; s.bind(skeleton, new THREE.Matrix4()); group.add(s); materials.push([m, m.color.clone()]); return s; };
  const ink = { position: [], normal: [], skinIndex: [], skinWeight: [], color: [], width: [], back: [], index: [] };

  for (const p of data.parts) {
    await turn();
    const g = new THREE.BufferGeometry(), k = p.look, packed = new Uint16Array(raw(p.pos)), pos = new Float32Array(packed.length), n = pos.length / 3;
    for (let i = 0; i < pos.length; i++) pos[i] = p.lo[i % 3] + packed[i] / 65535 * (p.hi[i % 3] - p.lo[i % 3]);
    const nor = new Int8Array(raw(p.nor)), joint = new Uint8Array(raw(p.joint)), weight = new Uint8Array(raw(p.weight)), idx = n < 65536 ? new Uint16Array(raw(p.idx)) : new Uint32Array(raw(p.idx));
    const set = (name, a, w, unit) => g.setAttribute(name, new THREE.BufferAttribute(a, w, unit));
    set('position', pos, 3); set('normal', floats(nor, v => v / 127), 3); set('uv', new Uint16Array(raw(p.uv)), 2, true); set('color', floats(new Uint8Array(raw(p.col)), v => (v / 255) ** 2), 3);
    set('skinIndex', halves(joint), 4); set('skinWeight', weight, 4, true); g.setIndex(new THREE.BufferAttribute(idx, 1));
    const m = toned(new THREE.MeshBasicMaterial({ vertexColors: true, map: p.map ? maps[p.map] : null, side: k.double ? THREE.DoubleSide : THREE.FrontSide, transparent: !!k.alpha, depthWrite: !k.alpha, alphaTest: k.cut ? 0.08 : k.alpha ? 0.02 : 0, toneMapped: false }),
      { sun, face: k.made === 'face' || ['face', 'portrait', 'ear', 'flat'].includes(p.name) }, { ...k, push: k.push ?? k.sink });
    if (k.cut) m.alphaToCoverage = true;
    const lift = k.lift; if (lift) { m.polygonOffset = true; m.polygonOffsetUnits = -lift; }      // ink strokes lie on the cloth
    const mesh = attach(g, m, p.name), entry = { p, mesh, ink: [] }; shown.push(entry); if (lids && p.map === blink.from) { lids.put(m); skins.push(m); }
    mesh.userData.look = k; if (k.alpha) mesh.renderOrder = -1;
    if (k.line) {                                    // its share of the outline
      const o = ink.position.length / 3, c = new THREE.Color(k.ink ?? 0x150d13), push = (to, a) => { for (const v of a) to.push(v); };
      push(ink.position, pos); push(ink.normal, g.attributes.normal.array); push(ink.skinIndex, joint); push(ink.skinWeight, weight); for (let i = 0; i < n; i++) { ink.color.push(c.r, c.g, c.b); ink.width.push(k.line); ink.back.push(k.back ?? 0); } for (const i of idx) entry.ink.push(i + o);
    }
  }
  const line = new THREE.BufferGeometry(), set = (name, T, w, unit) => line.setAttribute(name, new THREE.BufferAttribute(new T(ink[name]), w, unit));
  set('position', Float32Array, 3); set('normal', Float32Array, 3); set('color', Float32Array, 3); set('width', Float32Array, 1); if (back) set('back', Float32Array, 1); line.setAttribute('skinIndex', new THREE.BufferAttribute(halves(ink.skinIndex), 4)); set('skinWeight', Uint8Array, 4, true);
  const o = new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide, toneMapped: false });
  const keeps = { value: BACK[back] ?? 0 }; o.onBeforeCompile = s => {
    s.uniforms.keeps = keeps; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float width, back; uniform float keeps;').replace('#include <project_vertex>', '#include <project_vertex>\n' + BEHIND); inked(s, sun);
  };
  o.customProgramCacheKey = () => 'ink'; line.userData.back = back; attach(line, finely(o, `width * ${REACH}`), 'ink');
  const wear = on => { const all = []; for (const { p, mesh, ink } of shown) { mesh.visible = (p.piece === names[0] || on.includes(p.piece)) && !(p.under ?? []).some(n => on.includes(n)); if (mesh.visible) for (const i of ink) all.push(i); } line.setIndex(new THREE.BufferAttribute(new Uint32Array(all), 1)); };
  wear(names);

  const setLight = c => { for (const [m, own] of materials) m.color.copy(own).multiply(c); };
  const shut = on => lids?.shut(on);
  await turn();
  return { group, bones, at, tips, sun, setLight, shut, skins, wear };
}
