// 把模型檔變成畫面上的人：骨架、貼圖、陰影、描邊。
// Draws a figure with a skeleton from the file that rig/reduce.mjs writes: flat tones, tinted shade, one ink outline for everything.
// From Daisy's figure.js, plus linings (look.push) and look.back in metres; that one is Lotus's, plus cut-out pictures (look.cut, look.alpha: the front hair) and an outline that keeps clear of the face (look.back).
import { raw, floats } from '../bytes.js';
import * as THREE from 'three';
import { bathe, ink as inked, REACH } from '../around.js';
import { loadPicture } from '../picture.js';
import { loadLids } from '../lids.js';
import { turn } from '../turns.js';
const NORMALS = '#include <project_vertex>\nvN = inverseTransformDirection(transformedNormal, viewMatrix); vE = normalize(cameraPosition - (modelMatrix * vec4(transformed, 1.0)).xyz);';

// pieces: { base, hoodie, ... }: the first has the bones, each has parts. wear([...]) shows the base and the named pieces, and hides the body parts under them.
export async function buildFigure(pieces, base, blink = null) {
  const names = Object.keys(pieces), data = { bones: pieces[names[0]].bones, parts: names.flatMap(n => pieces[n].parts.map(p => ({ ...p, piece: n }))) }, shown = [];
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
    set('skinIndex', joint, 4); set('skinWeight', weight, 4, true); g.setIndex(new THREE.BufferAttribute(idx, 1));
    const m = new THREE.MeshBasicMaterial({ vertexColors: true, map: p.map ? maps[p.map] : null, side: k.double ? THREE.DoubleSide : THREE.FrontSide, transparent: !!k.alpha, depthWrite: !k.alpha, alphaTest: k.cut ? 0.08 : k.alpha ? 0.02 : 0, toneMapped: false }), edge = k.edge ?? 0;
    if (k.cut) m.alphaToCoverage = true;
    const lift = k.lift; if (lift) { m.polygonOffset = true; m.polygonOffsetUnits = -lift; }      // ink strokes lie on the cloth
    m.onBeforeCompile = s => {
      s.uniforms.sun = sun; s.uniforms.tint = { value: new THREE.Vector3(...(k.shade ?? [1, 1, 1])) };
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vN, vE;').replace('#include <project_vertex>', NORMALS);
      if (k.push) s.vertexShader = s.vertexShader.replace('vN = inverse', `vec4 far = projectionMatrix * vec4(mvPosition.xyz * (1.0 + ${k.push.toFixed(4)} / length(mvPosition.xyz)), 1.0); gl_Position.z = far.z / far.w * gl_Position.w;\nvN = inverse`);      // a lining is drawn a little further off than it is, so it never comes through its cloth
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vN, vE; uniform vec3 sun, tint;')
        .replace('#include <map_fragment>', '#include <map_fragment>' + (k.cut ? '\ndiffuseColor.a = clamp((diffuseColor.a - 0.45) / max(fwidth(diffuseColor.a), 0.0001) + 0.5, 0.0, 1.0);' : ''))
        .replace('#include <color_fragment>', `#include <color_fragment>\nvec3 N = normalize(vN); if (!gl_FrontFacing) N = -N; diffuseColor.rgb *= mix(tint, vec3(1.0), smoothstep(${edge.toFixed(3)}, ${(edge + (k.soft ?? 0.06)).toFixed(3)}, dot(N, sun)));` +
          (k.shine ? `\ndiffuseColor.rgb += (diffuseColor.rgb + 0.03) * smoothstep(0.35, 0.55, pow(max(dot(N, normalize(sun + vE)), 0.0), ${k.shine.toFixed(1)})) * ${(k.gloss ?? 0.8).toFixed(2)};` : ''));
      bathe(s, sun, { face: ['face', 'portrait', 'ear', 'flat'].includes(p.name) });
    };
    m.customProgramCacheKey = () => 'tone' + JSON.stringify(k);
    const mesh = attach(g, m, p.name), entry = { p, mesh, ink: [] }; shown.push(entry); if (lids && p.map === blink.from) { lids.put(m); skins.push(m); }
    mesh.userData.look = k; if (k.alpha) mesh.renderOrder = -1;
    if (k.line) {                                    // its share of the outline
      const o = ink.position.length / 3, c = new THREE.Color(k.ink ?? 0x150d13), push = (to, a) => { for (const v of a) to.push(v); };
      push(ink.position, pos); push(ink.normal, g.attributes.normal.array); push(ink.skinIndex, joint); push(ink.skinWeight, weight); for (let i = 0; i < n; i++) { ink.color.push(c.r, c.g, c.b); ink.width.push(k.line); ink.back.push(k.back ?? 0); } for (const i of idx) entry.ink.push(i + o);
    }
  }
  const line = new THREE.BufferGeometry(), set = (name, T, w, unit) => line.setAttribute(name, new THREE.BufferAttribute(new T(ink[name]), w, unit));
  set('position', Float32Array, 3); set('normal', Float32Array, 3); set('color', Float32Array, 3); set('width', Float32Array, 1); set('back', Float32Array, 1); set('skinIndex', Uint8Array, 4); set('skinWeight', Uint8Array, 4, true); 
  const o = new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide, toneMapped: false });
  o.onBeforeCompile = s => { s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float width, back;').replace('#include <begin_vertex>', `#include <begin_vertex>\ntransformed += normal * width * ${REACH};`).replace('#include <project_vertex>', '#include <project_vertex>\nvec4 far = projectionMatrix * vec4(mvPosition.xyz * (1.0 + back / length(mvPosition.xyz)), 1.0); gl_Position.z = far.z / far.w * gl_Position.w;'); inked(s, sun); };
  o.customProgramCacheKey = () => 'ink, Metachan'; attach(line, o, 'ink');
  const wear = on => { const all = []; for (const { p, mesh, ink } of shown) { mesh.visible = (p.piece === names[0] || on.includes(p.piece)) && !(p.under ?? []).some(n => on.includes(n)); if (mesh.visible) for (const i of ink) all.push(i); } line.setIndex(new THREE.BufferAttribute(new Uint32Array(all), 1)); };
  wear(names);

  const setLight = c => { for (const [m, own] of materials) m.color.copy(own).multiply(c); };
  const shut = on => lids?.shut(on);
  await turn();
  return { group, bones, at, tips, sun, setLight, shut, wear };
}
