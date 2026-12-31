// 把衣服穿上去，並藏起原本的。
// The closet: puts clothes made by tailor.js on a figure that is already built, and takes off what was modelled with it.
// The figure's files stay as they are. fig: what a figure.js returns. keep: which modelled parts stay on under new clothes.
import * as THREE from 'three';
import { bathe, ink as inked, REACH } from '../around.js';
import { finely } from '../slim.js';
import { bodyOf } from './tailor.js';
import { cloth } from './paint.js';
import { under, covered, shown } from './under.js';
import { tidy } from './pieces.js';
import { resize, bared } from './resize.js';
import { dyeable, coloursOf, layOut } from './dye.js';
import { createSway, looseness, stillness } from './sway.js';
import { raised } from '../people/raised.js';

const VARY = '#include <project_vertex>\nvN = inverseTransformDirection(transformedNormal, viewMatrix);';
const loader = new THREE.TextureLoader(), maps = new Map(), picture = u => { if (!maps.has(u)) maps.set(u, loader.loadAsync(u).then(t => { t.colorSpace = THREE.SRGBColorSpace; t.flipY = false; t.anisotropy = 4; return t; })); return maps.get(u); };
// A modelled piece keeps the look it has on its own figure (see look in the figure.js files).
function drawn(o, map, sun, skin, deep) {
  const k = o.look, edge = k.edge ?? 0, m = new THREE.MeshBasicMaterial({ vertexColors: !o.skin, color: o.skin ? skin : 0xffffff, map, side: k.double ? THREE.DoubleSide : THREE.FrontSide, transparent: !!k.alpha, depthWrite: !k.alpha, alphaTest: k.cut ? 0.4 : k.alpha ? 0.02 : 0, toneMapped: false }), far = k.push ?? k.sink ?? 0;
  if (k.lift) { m.polygonOffset = true; m.polygonOffsetUnits = -k.lift; }
  m.onBeforeCompile = s => {
    s.uniforms.sun = sun; s.uniforms.deep = deep; s.uniforms.tint = { value: new THREE.Vector3(...(k.shade ?? [1, 1, 1])) };
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vN, vE; uniform float deep;').replace('#include <project_vertex>', VARY + ' vE = normalize(cameraPosition - (modelMatrix * vec4(transformed, 1.0)).xyz);' + push(far));
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vN, vE; uniform vec3 sun, tint;')
      .replace('#include <color_fragment>', `#include <color_fragment>\nvec3 N = normalize(vN); if (!gl_FrontFacing) N = -N; diffuseColor.rgb *= mix(tint, vec3(1.0), smoothstep(${edge.toFixed(3)}, ${(edge + (k.soft ?? 0.06)).toFixed(3)}, dot(N, sun)));` + (k.shine ? `\ndiffuseColor.rgb += (diffuseColor.rgb + 0.03) * smoothstep(0.35, 0.55, pow(max(dot(N, normalize(sun + vE)), 0.0), ${k.shine.toFixed(1)})) * ${(k.gloss ?? 0.8).toFixed(2)};` : ''));
    bathe(s, sun, { rests: true });
  };
  m.customProgramCacheKey = () => 'drawn' + JSON.stringify(k); return m;
}
// Drawn a little further off than it is, so it never comes through what is worn over it. deep: how much more when pieces of different outfits meet.
const push = d => `\nvec4 far = projectionMatrix * vec4(mvPosition.xyz * (1.0 + (${d.toFixed(4)} + deep) / length(mvPosition.xyz)), 1.0); gl_Position.z = far.z / far.w * gl_Position.w;`;
function stuff(o, map, sun, deep) {                                       // flat tones and one shade, like the figures
  const m = new THREE.MeshBasicMaterial({ map, color: map ? 0xffffff : o.color, side: THREE.DoubleSide, alphaTest: o.sheer && map ? 0.4 : 0, toneMapped: false }), tint = new THREE.Vector3(...(o.shade ?? [0.76, 0.72, 0.78])), inner = new THREE.Color(o.inner ?? o.color).multiplyScalar(o.inner ? 1 : 0.42), edge = o.edge ?? -0.12;
  if (!map) { const c = new THREE.Color(o.color); inner.setRGB(inner.r / Math.max(c.r, 0.002), inner.g / Math.max(c.g, 0.002), inner.b / Math.max(c.b, 0.002)); }      // the light arrives multiplied with the cloth's own colour
  m.onBeforeCompile = s => {
    s.uniforms.sun = sun; s.uniforms.deep = deep; s.uniforms.tint = { value: tint }; s.uniforms.inner = { value: inner };
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vN, vE; uniform float deep;').replace('#include <project_vertex>', VARY + ' vE = cameraPosition - (modelMatrix * vec4(transformed, 1.0)).xyz;' + push(o.under ?? 0)); if (o.puff) s.vertexShader = s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>\ntransformed += normal * ${o.puff.toFixed(5)};`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vN, vE; uniform vec3 sun, tint, inner;')
      .replace('#include <color_fragment>', `#include <color_fragment>\nvec3 N = normalize(vN); if (gl_FrontFacing) diffuseColor.rgb *= mix(tint, vec3(1.0), smoothstep(${edge.toFixed(3)}, ${(edge + (o.soft ?? 0.06)).toFixed(3)}, dot(N, sun))); else diffuseColor.rgb = diffuse * inner;`);
    bathe(s, sun, { rests: true });
  };
  m.customProgramCacheKey = () => `cloth${edge}${o.soft ?? 0.06}${o.under ?? 0}/${o.puff ?? 0}`; return m;
}
const KEEPS = new Set(['toy', 'metal']);      // parts that are not cloth keep their colours
const SMALL = { fur: 0.2 };                     // loose tufts have far more surface than one sees
const INK = new Set(['ink']), UNDER = 'under';

export function openCloset(fig, { size, head, skin, keep, outfits, own, sun = fig.sun }) {
  const { group, bones, at } = fig, meshes = []; group.traverse(o => { if (o.isSkinnedMesh) meshes.push(o); });
  const { skeleton } = meshes[0], number = new Map(skeleton.bones.map((b, i) => [b.name, i])), k = head ? at.head.y / head : 1, plain = Object.fromEntries(Object.entries(at).map(([n, p]) => [n, p.clone().divideScalar(k)])), B = size && bodyOf({ at: plain, ...size });
  // as: the clothes as they were modelled. While they are worn on joined shoulders (src/people/shoulder.js) a mesh shows finer ones.
  const first = meshes.filter(m => !INK.has(m.name)), ink = meshes.find(m => INK.has(m.name)), modelled = new Map(meshes.map(m => [m, m.geometry])), as = m => modelled.get(m), full = ink?.geometry.index, light = new THREE.Color(1, 1, 1), sets = new Map(); let now = own, worn = null, asked = null, level = 'high';

  // The modelled outline is one mesh for all parts, in their order. For new clothes it is put together again from the parts that stay.
  let from = 0; const lined = first.filter(m => m.userData.look?.line).map(m => { const o = { m, from }; from += m.geometry.attributes.position.count; return o; });
  const stays = new Map(), whole = new Map(first.map(m => [m, m.geometry.index])); let bare = null;
  // Which corners a part draws is only touched where a part is cut: 'low' gives whole parts lighter shapes of its own.
  // keep(name, map): false, true, or a test (bone, x, y, z) that a corner must pass.
  function strip() {
    const list = []; for (const m of first) { const t = keep(m); if (!t) { stays.set(m, null); continue; } if (t === true) { stays.set(m, true); continue; }
      const { position: p, skinIndex: j, skinWeight: w } = as(m).attributes, ok = i => { let b = 0; for (let c = 1; c < 4; c++) if (w.getComponent(i, c) > w.getComponent(i, b)) b = c; return t(skeleton.bones[j.getComponent(i, b)].name, p.getX(i) / k, p.getY(i) / k, p.getZ(i) / k); }, a = as(m).index.array, out = []; for (let i = 0; i < a.length; i += 3) if (ok(a[i]) && ok(a[i + 1]) && ok(a[i + 2])) out.push(a[i], a[i + 1], a[i + 2]);
      stays.set(m, new THREE.BufferAttribute(new Uint32Array(out), 1)); }
    for (const { m, from } of lined) { const i = stays.get(m); if (i) for (const v of (i === true ? whole.get(m) : i).array) list.push(v + from); } bare = new THREE.BufferAttribute(new Uint32Array(list), 1);
    grips = new Map(stays); if (!size?.repaint) return;
    hands.push(...glove(skin, 0)); for (const { s, from } of hands) { fig.finish?.add(s, { skin: true, edge: -0.15 }); const gone = new Set(), i = stays.get(from), a = (i === true ? whole.get(from) : i).array, h = s.geometry.index.array, out = []; for (let t = 0; t < h.length; t += 3) gone.add(h[t] + '/' + h[t + 1] + '/' + h[t + 2]); for (let t = 0; t < a.length; t += 3) if (!gone.has(a[t] + '/' + a[t + 1] + '/' + a[t + 2])) out.push(a[t], a[t + 1], a[t + 2]); stays.set(from, new THREE.BufferAttribute(new Uint32Array(out), 1)); }
  }
  const before = new Map(), hands = []; let grips;      // hands: drawn again in plain skin, for a figure whose own have a glove or a shadow painted on (repaint)
  function dress(g, all) {
    const from = [...new Set(all.idx)], to = new Map(from.map((v, i) => [v, i])), take = l => from.map(i => l[i]), c = { pos: take(all.pos), nor: take(all.nor), uv: take(all.uv), bone: take(all.bone), idx: Array.from(all.idx, i => to.get(i)), col: all.col && Float32Array.from({ length: from.length * 3 }, (_, i) => all.col[from[Math.floor(i / 3)] * 3 + i % 3]) };      // only the corners that are used
    const n = c.pos.length, P = new Float32Array(n * 3), N = new Float32Array(n * 3), U = new Float32Array(n * 2), J = new Uint8Array(n * 4), W = new Float32Array(n * 4);
    for (let i = 0; i < n; i++) { P.set(c.pos[i].map(v => v * k), i * 3); N.set(c.nor[i], i * 3); U.set(c.uv[i], i * 2); const sum = new Map(); for (const [b, v] of c.bone[i]) if (v > 0) sum.set(b, (sum.get(b) ?? 0) + v); const most = [...sum].sort((a, b) => b[1] - a[1]).slice(0, 4), all = most.reduce((s, q) => s + q[1], 0); most.forEach(([b, v], q) => { J[i * 4 + q] = number.get(b); W[i * 4 + q] = v / all; }); }
    g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.BufferAttribute(U, 2)); g.setAttribute('skinIndex', new THREE.BufferAttribute(J, 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(W, 4)); if (c.col) g.setAttribute('color', new THREE.BufferAttribute(c.col, 3)); g.setIndex(new THREE.BufferAttribute(new Uint32Array(c.idx), 1)); return g;
  }
  // Hems and wide sleeves lag behind (sway.js).
  const sway = createSway(fig), SWINGS = new Set(['outer', 'top', 'bottom']);
  function loosen(g, slot, shape) {
    if (!SWINGS.has(slot)) return false; const { position: p, skinIndex: j, skinWeight: w } = g.attributes, names = Array.from({ length: p.count }, (_, i) => { let b = 0; for (let c = 1; c < 4; c++) if (w.getComponent(i, c) > w.getComponent(i, b)) b = c; return skeleton.bones[j.getComponent(i, b)].name; });
    const loose = looseness(p.array, names, at, { legs: !!shape?.legs }); if (loose) g.setAttribute('loose', new THREE.BufferAttribute(loose, 3)); return !!loose;
  }
  const hang = (g, m, name) => { const s = new THREE.SkinnedMesh(g, m); s.name = name; s.frustumCulled = false; s.bind(skeleton, new THREE.Matrix4()); s.visible = false; group.add(s); fig.fitKnees?.(s); return s; };
  // Bones that come with an outfit, such as wings.
  const extra = {};
  function grow(list) {
    for (const { name, parent, at: p } of list) { if (extra[name]) continue; const b = extra[name] = new THREE.Bone(), [x, y, z] = p.map(v => v * k); b.name = name; b.position.set(x, y, z).sub(at[parent]); bones[parent].add(b); number.set(name, skeleton.bones.length); skeleton.bones.push(b); skeleton.boneInverses.push(new THREE.Matrix4().makeTranslation(-x, -y, -z)); }
    skeleton.dispose(); skeleton.init(); group.updateMatrixWorld(true);
  }
  // An outfit is made the first time it is worn. Its pieces: [{ cut: a cloth from tailor.js, color, draw: painter, inner, shade, line, under }]
  // slot, zone: what each piece is worn as, for wearing them apart.
  const drawings = new WeakMap(), drawing = (o, make) => { const k = o.first ?? o; if (!drawings.has(k)) drawings.set(k, make()); return drawings.get(k); };
  const deeps = new Map(), deepOf = (id, slot) => { const k = id + '/' + slot; if (!deeps.has(k)) deeps.set(k, { value: 0 }); return deeps.get(k); };
  // A piece at another size is a set of its own, named id@slot@sizes.
  const cuts = new Map(), cutOf = id => { if (!cuts.has(id)) cuts.set(id, Promise.resolve(id === UNDER ? under(B) : outfits[id].make(B, plain)).catch(e => { cuts.delete(id); throw e; })); return cuts.get(id); };
  async function make(key) {
    const [id, only, size] = key.split('@'), list = [], whole = await cutOf(id), cut = only ? resize(B, whole.filter(o => o.slot === only), only, JSON.parse(size), outfits[id]) : whole; if (whole.bones && (!only || only === 'back')) grow(whole.bones); list.moves = outfits[id]?.moves?.({ bones: extra, at: extra }); list.covers = {};
    for (const slot of new Set(cut.map(o => o.slot))) if (slot && !/[LR]$/.test(slot)) list.covers[slot] = covered(B, cut.filter(o => o.slot === slot && !o.sheer).map(o => o.cut));
    for (const s in list.covers) if (only || outfits[id]?.brought) for (const z of bared(B, cut.filter(o => o.slot === s), s, only ? JSON.parse(size) : {})) list.covers[s].delete(z);
    for (const o of cut) {
      if (o.skin && !o.look) Object.assign(o, { color: skin, shade: [0.90, 0.76, 0.72], edge: -0.15 });
      const slot = o.slot, zone = o.zone, paper = plain => cloth({ color: o.color, round: o.cut.round, long: o.cut.long, ...o.paper, seed: o.seed ?? list.length + 1, draw: o.draw, plain }), deep = deepOf(key, o.skin && slot === 'shoes' ? 'bare' : slot ?? zone), map = o.texture ? o.texture : o.look ? o.map ? await picture(o.map) : null : o.draw ? drawing(o, () => paper(false)) : null;
      const m = o.look ? drawn(o, map, sun, skin, deep) : stuff(o, map, sun, deep), s = hang(dress(new THREE.BufferGeometry(), o.cut), m, zone ? 'under' : 'cloth'), swings = !zone && !o.skin && loosen(s.geometry, slot, outfits[id]?.shape?.[slot]), line = o.look ? o.look.line ?? 0 : o.line ?? 0.0017, far = o.look ? o.look.push ?? o.look.sink ?? 0 : o.under ?? 0;
      Object.assign(s.userData, { slot, zone, far, deep, skin: !!o.skin }); if (o.look?.alpha) s.renderOrder = 1; const own = m.color.clone(); if (swings) sway.add(m, far * 1.5); fig.finish?.add(s, o, id); list.push({ s, own, m, slot, zone, ...(slot && !o.skin && !KEEPS.has(o.name) && { dye: dyeable(m, own), share: SMALL[o.name], figured: map?.userData.figured && { map, plain: () => { const k = map.userData; return k.plain ??= paper(true); } } }) });      // after the finish, which reads the material's key once
      if (line) { const e = new THREE.MeshBasicMaterial({ color: o.look?.ink ?? o.ink ?? 0x1c1620, side: THREE.BackSide, toneMapped: false }), w = line * k, key = 'hem' + w + '/' + far; e.onBeforeCompile = q => { q.uniforms.deep = deep; q.vertexShader = q.vertexShader.replace('#include <common>', '#include <common>\nuniform float deep;').replace('#include <project_vertex>', '#include <project_vertex>' + push(far)); inked(q, sun, { rests: true }); }; e.customProgramCacheKey = () => key; finely(e, `${w.toFixed(5)} * ${REACH}`); if (swings) sway.add(e, far * 1.5); list.push({ s: hang(s.geometry, e, zone ? 'underhem' : 'hem'), own: e.color.clone(), m: e, ink: true, slot, zone }); }
    }
    if (outfits[id]?.gloves) list.push(...glove(outfits[id].gloves).filter(o => !only || o.slot === only)); return list;
  }
  // Gloves: the hands that stay on, once more and a little larger.
  function glove(color, puff = 0.0022) {
    if (!bare) strip(); const list = [];
    for (const side of 'LR') for (const m of first) { const i = grips.get(m); if (!i) continue; const g = as(m), j = g.attributes.skinIndex, w = g.attributes.skinWeight, ok = v => { for (let c = 0, most = 0, at = 0; c < 4; c++) { if (w.getComponent(v, c) > most) { most = w.getComponent(v, c); at = c; } if (c === 3) { const n = skeleton.bones[j.getComponent(v, at)].name; return /^(hand|finger|thumb|lowerArm)/.test(n) && (g.attributes.position.getX(v) > 0) === (side === 'L'); } } }, a = (i === true ? whole.get(m) : i).array, idx = []; for (let t = 0; t < a.length; t += 3) if (ok(a[t]) && ok(a[t + 1]) && ok(a[t + 2])) idx.push(a[t], a[t + 1], a[t + 2]); if (!idx.length) continue;
      const h = new THREE.BufferGeometry(); for (const n of ['position', 'normal', 'skinIndex', 'skinWeight']) h.setAttribute(n, g.attributes[n]); h.setIndex(new THREE.BufferAttribute(new Uint32Array(idx), 1));
      const cloth = stuff({ color, puff: puff * k, ...(!puff && { shade: [0.90, 0.76, 0.72], edge: -0.15 }) }, null, sun, { value: 0 }); if (puff) { cloth.polygonOffset = true; cloth.polygonOffsetFactor = -1; cloth.polygonOffsetUnits = -40; } list.push({ s: hang(h, cloth, puff ? 'cloth' : 'hand'), own: cloth.color.clone(), m: cloth, slot: 'hand' + side, from: m, ...(puff && { dye: dyeable(cloth, cloth.color.clone(), true) }) }); }
    return list;
  }
  // worn: null for a whole outfit, or which outfit each slot comes from.
  // What is worn over a piece of another outfit lies in front of it, however thick either is.
  const ABOVE = { top: ['outer'], bottom: ['top', 'outer', 'shoes'], legs: ['legL', 'legR', 'bottom', 'top', 'outer', 'shoes'] }, DEEP = { top: 0.024, bottom: 0.018, legs: 0.024, skin: 0.005, arm: 0.03, leg: 0.044, cloth: 0.060, coat: 0.022 };
  function show() {
    const over = new Set(); if (worn) for (const s in worn) for (const z of sets.get(worn[s]).covers[s] ?? []) over.add(z); const zones = worn && shown(over, !worn.bottom?.includes('@') && !outfits[worn.bottom]?.brought);
    for (const { s } of hands) s.visible = now !== own;
    for (const [id, l] of sets) for (const { s, ink, slot, zone } of l) s.visible = (!ink || level !== 'low') && (worn ? zone ? zones.has(zone) : worn[slot] === id : id === now && now !== own);
    const coat = worn?.outer && sets.get(worn.outer).covers.outer?.has('hips') ? DEEP.coat : 0;      // a wide skirt under a coat
    for (const [key, d] of deeps) { const [id, slot] = key.split('/'); d.value = worn && slot === 'bare' ? (DEEP.leg + coat) * k : !worn || !ABOVE[slot] ? 0 : ABOVE[slot].some(s => worn[s] && worn[s] !== id && (slot !== 'top' || sets.get(worn[s]).covers[s]?.has('upperArm'))) ? (DEEP[slot] + (slot === 'top' ? 0 : coat)) * k : 0; }
    if (worn) for (const { m, zone } of sets.get(UNDER)) if (zone) deepOf(UNDER, zone).value = (/^(chest|hips)$/.test(zone) || (zone === 'thigh' && !worn.bottom) ? DEEP.cloth : /^(lap|thigh|knee|calf|ankle|foot)$/.test(zone) && (worn.bottom || worn.legs || worn.legL || worn.legR || worn.shoes) ? DEEP.leg + coat + (worn.legs?.includes('@') ? 0.03 : 0) : /Arm$/.test(zone) && (worn.handL || worn.handR) ? DEEP.arm : DEEP.skin) * k;
  }
  // Colours and patterns (dye.js). The colours a piece is made of are read once, and how a pattern lies on it when it first gets one.
  const seen = new Map(), names = () => skeleton.bones.map(b => b.name);
  function coloursIn(slot, id) { const key = worn?.[slot] ?? id; if (!sets.has(key)) return []; const k = key.split('@')[0] + '/' + slot; if (!seen.has(k)) seen.set(k, coloursOf(sets.get(key).filter(o => o.dye && o.slot === slot))); return seen.get(k); }
  // The same before anything is worn piece by piece: makes the piece ready, so that its colours can be shown. Resolves to true if there is something new.
  async function look(id) { if (sets.has(id) || !outfits[id]) return false; await get(id); show(); paint(); return true; }
  function paint() {
    for (const [key, l] of sets) for (const o of l) if (o.dye) {
      const p = worn && worn[o.slot] === key ? asked?.paint : null, c = p && { main: p[o.slot], second: p[o.slot + '.second'], print: p[o.slot + '.print'], ink: p[o.slot + '.ink'], big: p[o.slot + '.big'], turn: p[o.slot + '.turn'] };
      if (c?.print && !o.s.geometry.attributes.wrap) { const { shape: all, brought } = outfits[key.split('@')[0]] ?? {}, shape = all?.[o.slot]; layOut(l.filter(q => q.dye && q.slot === o.slot).map(q => q.s.geometry), B, k, names(), { legs: !!shape?.legs || o.slot === 'legs', arms: !!brought || !shape || !!shape.arm }); }
      o.dye.set(c ? coloursIn(o.slot) : [], c); if (o.figured) { const map = c?.print ? o.figured.plain() : o.figured.map; if (map !== o.m.map) o.m.map = map; }
    }
  }
  const lists = () => now === own ? [] : [hands, ...worn ? [sets.get(UNDER), ...[...new Set(Object.values(worn))].map(id => sets.get(id))] : sets.has(now) ? [sets.get(now)] : []];
  // Puts an outfit on, or a choice of pieces { slot: outfit }. own is what was modelled with the figure.
  // The last wish counts when several are made quickly. Resolves to true once it is on.
  let wish = own; const making = new Map(), get = id => { if (sets.has(id)) return null; if (!making.has(id)) making.set(id, make(id).then(l => { sets.set(id, l); }).finally(() => making.delete(id))); return making.get(id); };
  async function wear(what) {
    const mixed = typeof what === 'object' && what !== null, id = mixed ? JSON.stringify(tidy(what)) : what, choice = mixed ? JSON.parse(id) : null, on = choice && {};
    if (mixed) for (const s in choice) if (s !== 'size' && s !== 'paint') { const mine = Object.entries(choice.size ?? {}).filter(([n]) => n.split('.')[0] === s); on[s] = mine.length ? `${choice[s]}@${s}@${JSON.stringify(Object.fromEntries(mine))}` : choice[s]; }
    if (!mixed && id !== own && !outfits[id]) return false; wish = id;
    if (mixed) await Promise.all([UNDER, ...new Set(Object.values(on))].map(get)); else if (id !== own) await get(id);
    if (wish !== id) return false; if (now === id) return true; if (!bare) strip();
    if (now === own) for (const m of first) before.set(m, m.visible);
    now = id; worn = on; asked = choice; for (const m of first) { const i = stays.get(m); if (i?.isBufferAttribute) as(m).setIndex(id === own ? whole.get(m) : i); m.visible = id === own ? before.get(m) : !!i && before.get(m); } if (ink) as(ink).setIndex(id === own ? full : bare);
    show(); paint(); fig.setLight(light); for (const key of [...sets.keys()]) if (key.includes('@') && !(worn && Object.values(worn).includes(key))) forget(key); return true;
  }
  // Forgets an outfit, for clothes that are taken out of the closet. Nobody may be wearing it.
  const forget = key => { for (const { s, m } of sets.get(key) ?? []) { fig.finish?.drop(s); s.removeFromParent(); s.geometry.dispose(); m.dispose(); } sets.delete(key); for (const k of [...deeps.keys()]) if (k.startsWith(key + '/')) deeps.delete(k); };
  function drop(id) { for (const k of [...seen.keys()]) if (k.startsWith(id + '/')) seen.delete(k); for (const key of [...sets.keys()]) if (key.split('@')[0] === id) forget(key); cuts.delete(id); }
  // The meshes of the piece worn in a slot, to draw something round it.
  const meshesOf = slot => worn?.[slot] ? sets.get(worn[slot]).filter(o => o.slot === slot && !o.ink).map(o => o.s) : [];
  const lit = fig.setLight; fig.setLight = c => { light.copy(c); lit(c); for (const l of lists()) for (const { own, m } of l) m.color.copy(own).multiply(c); };
  // folded: 0 standing, 1 sitting. calm: 0 keeps still.
  const update = (dt, folded = 0, calm = 1, small = 0) => { const id = worn ? worn.back : now; if (id && id !== own) sets.get(id)?.moves?.update(dt, 0.18 + 0.82 * folded, level === 'high' ? calm : 0, small); if (now !== own && level !== 'low') sway.update(dt, stillness(folded, Math.min(raised(bones, 'L'), raised(bones, 'R')))); };
  const thick = id => outfits[id?.split('@')[0]]?.room ?? 0;
  return { wear, drop, update, sway, meshesOf, coloursIn, look, detail(l) { level = l; if (l === 'low') sway.still(); show(); fig.finish?.detail(l); }, get wears() { return worn ? structuredClone(asked) : now; }, get room() { return now === own ? 0 : (worn ? Math.max(0, ...['outer', 'top', 'neck'].map(s => thick(worn[s]))) : thick(now)) * k; }, get own() { return now === own; }, body: B, scale: k };
}
