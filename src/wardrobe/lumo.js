// Lumo 的衣服，每套配一件小的。
// Lumo's side of the closet: a small set to match each outfit, in its colours. Lumo has four legs and a tail, so nothing is altered from the others.
// The garment is the skin itself drawn once more, a little further out, with everything outside its edges left away: it bends exactly as Lumo does.
// Small things (a bow, a hood, a cap) are stiff and ride on one bone. All places are metres in the model as it stands, nose towards +z.
import * as THREE from 'three';
import { bathe } from '../around.js';
import { HEAP, SHARE, soakFlat } from '../finish/soaked.js';

const NECK = [0, 0.142, 0.128], WAY = [0, 0.80, 0.60];         // the neckline is a slanted cut between the chest and the head
// back: where the garment ends towards the tail. neck: how far the neckline moves up. legs: how far down the front legs it reaches. low: leaves the belly bare below this height.
const vest = (color, trim, o = {}) => ({ color, trim, back: 0.012, neck: 0, legs: 0.052, low: -1, edge: 0.006, ...o });
const SETS = {
  jacket: { coat: vest('#4b4340', '#2c2624'), add: K => [K.roll('#b9b0a4', 0.017), K.ball('neck', [0.030, 0.118, 0.196], 0.010, '#f0c9a0'), K.ball('neck', [0.030, 0.129, 0.198], 0.003, '#8b7462')] },
  hoodie: { coat: vest('#40303a', '#b3264c', { back: -0.012, zip: '#e2dce0' }), add: K => [K.roll('#40303a', 0.019, '#b3264c')] },
  uniform: { coat: vest('#2b3766', '#20284a'), add: K => K.bow('neck', [0, 0.128, 0.201], 0.030, '#2a5bd0') },
  gown: { coat: vest('#2b282d', '#a32c56', { back: 0.0, edge: 0.010 }), add: K => [...K.fluff('#f0f2fb'), ...K.wings()] },
  dress: { coat: vest('#f4f5fb', '#d9a92f', { back: 0.026, legs: 0.056, edge: 0.007 }), add: K => [K.collar('#f4f5fb'), K.ball('neck', [0, 0.126, 0.199], 0.007, '#d9a92f')] },
  knit: { coat: vest('#efe6d8', '#d8cbb8', { back: 0.0, rib: 0.10, edge: 0.012 }), add: K => [K.roll('#e6dac8', 0.014)] },
  coat: { coat: vest('#6f665f', '#4d4641', { back: -0.015, legs: 0.040 }), add: K => [K.roll('#8f7fa3', 0.018), ...K.tails('#8f7fa3', '#c4b7d2')] },
  yukata: { coat: vest('#2f3a63', '#dfe3f3', { back: -0.010, sash: '#c58aa8', dots: '#8d9bd0' }), add: K => K.bow('hips', [0, 0.172, 0.030], 0.046, '#c58aa8', true) },
  pyjamas: { coat: vest('#a9b5d6', '#f4efdc', { back: -0.020, legs: 0.036, dots: '#f4efdc' }), add: K => K.cap('#5a6592', '#f4efdc') },
  reading: { coat: vest('#7a4c4e', '#57343a', { back: 0.004, rib: 0.06 }), add: K => K.glasses('#cbb894') },
  apron: { coat: vest('#8f6a48', '#6b4c32', { back: 0.006, legs: 0.056, top: 0.112 }), add: K => [...K.bow('chest', [0, 0.166, 0.062], 0.028, '#8f6a48', true), ...K.strings('#8f6a48')] },
};

export function dressLumo(lumo, own = 'own', wets = null) {      // wets: how wet and snowed on he is (src/finish/soaked.js)
  const { group, bones, sun } = lumo, body = lumo.meshes.body, at = {}, sets = new Map(), light = new THREE.Color(1, 1, 1); let now = own, level = 'high';
  body.skeleton.bones.forEach((b, i) => at[b.name] = new THREE.Vector3().setFromMatrixPosition(body.skeleton.boneInverses[i].clone().invert()));
  // One flat colour and one shade, like everything Lumo is drawn with. cut: the edges of a garment. by: where a stiff thing's bone is.
  function paint(color, cut, by = [0, 0, 0]) {
    const m = new THREE.MeshBasicMaterial({ color, side: cut ? THREE.FrontSide : THREE.DoubleSide }), c = v => ({ value: new THREE.Color(v) });
    m.onBeforeCompile = s => {
      s.uniforms.sun = sun; if (wets) Object.assign(s.uniforms, wets); if (cut) Object.assign(s.uniforms, { trim: c(cut.trim), extra: c(cut.zip ?? cut.sash ?? cut.dots ?? cut.color), spots: c(cut.dots ?? cut.color) });
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vN, vP;' + (cut && wets ? ' uniform vec4 soaked; uniform vec2 crown;' : '')).replace('#include <begin_vertex>', '#include <begin_vertex>\nvP = position + ' + vec(by) + ';' + (cut ? ' transformed += normal * 0.0042;' + (wets ? HEAP : '') : '')).replace('#include <project_vertex>', '#include <project_vertex>\nvN = ' + (cut ? 'inverseTransformDirection(transformedNormal, viewMatrix);' : 'mat3(modelMatrix) * normal;'));
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vN, vP; uniform vec3 sun, trim, extra, spots;').replace('#include <color_fragment>', '#include <color_fragment>\n' + (cut ? edges(cut) : '') + 'vec3 N = normalize(vN) * (gl_FrontFacing ? 1.0 : -1.0); diffuseColor.rgb *= mix(vec3(0.74, 0.70, 0.80), vec3(1.0), smoothstep(-0.16, -0.06, dot(N, sun)));' + (wets ? soakFlat : ''));
      if (wets) s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\n' + SHARE);
      bathe(s, sun, { rim: false });
    };
    m.customProgramCacheKey = () => 'lumo' + !!wets + JSON.stringify([cut ?? 0, by]); return m;
  }
  const f = v => v.toFixed(4), vec = v => `vec3(${v.map(f).join(', ')})`;
  const edges = c => `float e = min(vP.z - ${f(c.back)}, ${f(c.neck)} - dot(vP - ${vec(NECK)}, normalize(${vec(WAY)}))); e = min(e, vP.y - (vP.z > 0.085 ? ${f(c.legs)} : ${f(Math.max(0.050, c.low))}));${c.top ? ` e = min(e, max(${f(c.top)} - vP.y, vP.z - 0.150));` : ''}
if (e < 0.0) discard;
${c.dots ? 'vec2 g = vec2(vP.z * 46.0, (vP.y + abs(vP.x)) * 46.0); g.x += 0.5 * step(1.0, mod(g.y, 2.0)); if (length(fract(g) - 0.5) < 0.17) diffuseColor.rgb *= spots / diffuse;' : ''}
${c.rib ? `diffuseColor.rgb *= mix(1.0, 0.90, smoothstep(0.30, 0.42, abs(fract(vP.z / 0.0${Math.round(c.rib * 100).toString().padStart(2, '0')}) - 0.5)));` : ''}
${c.zip ? 'if (abs(vP.x) < 0.0022 && vP.z > 0.13) diffuseColor.rgb *= extra / diffuse;' : ''}
${c.sash ? 'if (vP.z > 0.020 && vP.z < 0.046) diffuseColor.rgb *= extra / diffuse;' : ''}
if (e < ${f(c.edge)}) diffuseColor.rgb *= trim / diffuse; if (e < 0.0012) diffuseColor.rgb *= 0.45;
`;
  const line = (g, bone) => { const m = new THREE.MeshBasicMaterial({ color: '#3a2630', side: THREE.BackSide }); m.onBeforeCompile = s => { s.vertexShader = s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\ntransformed += normal * 0.0011;'); }; m.customProgramCacheKey = () => 'lumo-hem'; const o = new THREE.Mesh(g, m); o.name = 'hemLine'; bone.add(o); return o; };
  // A stiff thing on one bone, its corners given where they are in the model.
  const stiff = (bone, g, color, inked = true) => { g.translate(-at[bone].x, -at[bone].y, -at[bone].z); if (!g.attributes.normal) g.computeVertexNormals(); const o = new THREE.Mesh(g, paint(color, null, at[bone].toArray())); bones[bone].add(o); return inked ? [o, line(g, bones[bone])] : [o]; };
  const turn = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), new THREE.Vector3(...WAY).normalize());
  const ring = (r, thick, up = 0) => { const g = new THREE.TorusGeometry(r, thick, 10, 36); g.scale(1, 1.02, 1.1); g.applyQuaternion(turn); g.translate(...NECK.map((v, i) => v + WAY[i] * up)); return g; };
  const K = {
    roll: (color, thick, inner) => [...stiff('neck', ring(0.060, thick, -0.004), color), ...(inner ? stiff('neck', ring(0.054, thick * 0.72, 0.008), inner, false) : [])],
    ball: (bone, p, r, color) => stiff(bone, new THREE.SphereGeometry(r, 14, 10).translate(...p), color),
    // Two loops, two ends and a knot. back: lying on the back instead of standing under the chin.
    bow(bone, [x, y, z], w, color, back) {
      const out = [], tip = g => { if (back) g.rotateX(-1.25); g.translate(x, y, z); return g; };
      for (const s of [1, -1]) { out.push(...stiff(bone, tip(new THREE.SphereGeometry(w * 0.52, 14, 10).scale(1.05, 0.72, 0.42).translate(s * w * 0.62, 0, 0)), color)); out.push(...stiff(bone, tip(new THREE.ConeGeometry(w * 0.26, w * 1.15, 10).scale(1, 1, 0.35).rotateZ(s * 0.42).translate(s * w * 0.40, -w * 0.62, -0.002)), color)); }
      return [...out, ...stiff(bone, tip(new THREE.SphereGeometry(w * 0.24, 12, 8).translate(0, 0, w * 0.10)), color)];
    },
    collar: color => stiff('neck', new THREE.CylinderGeometry(0.064, 0.058, 0.022, 36, 1, true).rotateX(Math.PI / 2).applyQuaternion(turn).translate(...NECK.map((v, i) => v + WAY[i] * 0.004)), color),
    fluff(color) { const out = [], o = new THREE.Vector3(); for (let i = 0; i < 18; i++) { const a = i / 18 * Math.PI * 2; o.set(Math.cos(a) * 0.060, Math.sin(a) * 0.062, 0).applyQuaternion(turn); out.push(...stiff('neck', new THREE.SphereGeometry(0.0135, 9, 7).translate(NECK[0] + o.x, NECK[1] + o.y, NECK[2] + o.z), color)); } return out; },
    // Ends of a scarf, hanging in front.
    tails: (a, b) => [[0.016, 0.055, a], [0.034, 0.042, a]].flatMap(([x, long, color]) => [...stiff('neck', new THREE.BoxGeometry(0.019, long, 0.005).rotateZ(0.10).translate(x, 0.120 - long / 2, 0.199), color), ...stiff('neck', new THREE.BoxGeometry(0.0195, 0.007, 0.0056).rotateZ(0.10).translate(x + (long - 0.012) * 0.10, 0.128 - long, 0.199), b, false)]),
    wings() {
      const wing = (k, s) => { const p = new THREE.Shape(); p.moveTo(0, 0); p.bezierCurveTo(0.02 * k, 0.07 * k, 0.07 * k, 0.12 * k, 0.115 * k, 0.105 * k); p.bezierCurveTo(0.125 * k, 0.06 * k, 0.09 * k, 0.02 * k, 0.055 * k, 0.004 * k); p.bezierCurveTo(0.085 * k, -0.02 * k, 0.07 * k, -0.055 * k, 0.055 * k, -0.065 * k); p.bezierCurveTo(0.03 * k, -0.05 * k, 0.01 * k, -0.02 * k, 0, 0); const g = new THREE.ShapeGeometry(p, 10); g.scale(s, 1, 1); return g; };
      return [1, -1].flatMap(s => [[1, 0, '#2b2230'], [0.68, 0.0012, '#ea4a80']].flatMap(([k, up, color]) => [up, -up].slice(0, up ? 2 : 1).flatMap(d => stiff('chest', wing(k, s).translate(s * 0.006 * (1 - k) * 3, 0, d).rotateX(-0.75).rotateY(s * -0.35).translate(s * 0.012, 0.158, 0.060), color, false))));
    },
    // A nightcap with its point hanging to one side.
    cap(color, end) {
      const g = new THREE.ConeGeometry(0.052, 0.110, 26, 12, true), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const t = (p.getY(i) + 0.055) / 0.110; p.setX(i, p.getX(i) + t * t * 0.062); p.setY(i, p.getY(i) - t * t * t * 0.052); } g.computeVertexNormals();
      const on = q => q.rotateX(-0.18).translate(0, 0.352, 0.142); return [...stiff('head', on(g), color), ...stiff('head', on(new THREE.TorusGeometry(0.052, 0.0095, 9, 30).rotateX(Math.PI / 2).translate(0, -0.053, 0)), end), ...stiff('head', on(new THREE.SphereGeometry(0.0125, 12, 9).translate(0.064, 0.002, 0)), end)];
    },
    glasses(color) { const eye = s => { const e = lumo.meshes['eye' + s].geometry; e.computeBoundingBox(); return e.boundingBox.getCenter(new THREE.Vector3()); }, a = eye('L'), b = eye('R'), r = 0.026, side = s => { const p = s > 0 ? a : b, out = new THREE.Vector3(p.x * 0.55, 0, 0.075).normalize(); return { p: p.clone().addScaledVector(out, 0.012), way: new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), out) }; };
      const l = side(1), q = side(-1), mid = l.p.clone().lerp(q.p, 0.5); mid.z += 0.010; const inner = o => o.p.clone().add(new THREE.Vector3(o.p.x > 0 ? -r : r, 0, 0).applyQuaternion(o.way)), bridge = new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(inner(l), mid.setY(l.p.y + 0.008), inner(q)), 10, 0.0017, 6);
      return [...[l, q].flatMap(o => stiff('head', new THREE.TorusGeometry(r, 0.0021, 8, 34).applyQuaternion(o.way).translate(...o.p), color)), ...stiff('head', bridge, color)]; },
    strings: color => stiff('neck', ring(0.0600, 0.0035, -0.002), color),
  };
  function make(id) {
    const { coat, add } = SETS[id], m = new THREE.SkinnedMesh(body.geometry, paint(coat.color, coat)); m.name = 'garment'; m.frustumCulled = false; m.bind(body.skeleton, body.bindMatrix); group.add(m);
    return [m, ...add(K).flat()].map(o => ({ o, own: o.material.color.clone() }));
  }
  const show = () => { for (const [id, l] of sets) for (const { o } of l) o.visible = id === now && (level !== 'low' || !o.name.endsWith('Line')); };
  const lit = lumo.setLight; lumo.setLight = c => { light.copy(c); lit(c); for (const { o, own } of sets.get(now) ?? []) o.material.color.copy(own).multiply(c); };
  return {
    async wear(id) { if (id !== own && !SETS[id]) return false; if (id !== own && !sets.has(id)) sets.set(id, make(id)); now = id; show(); lumo.setLight(light); return true; },
    detail(l) { level = l; show(); }, get wears() { return now; },
  };
}
