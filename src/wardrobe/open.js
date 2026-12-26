// 打開衣服檔案：.fbx、.glb、.vrm、.zip、.unitypackage。
// Opens clothes that somebody made for another figure: .glb, .vrm, .fbx, a .zip or a .unitypackage. Everything is read here in the browser and goes nowhere.
// What comes out (source) stands upright in metres, faces +z, and hangs on bones under our names; brought.js fits it to whoever wears it.
import * as THREE from 'three';
import { openModel, Refused, LARGEST, WIDEST } from '../guest/load.js';
import { readName, PARTS } from '../guest/bones.js';
import { PLAIN } from './bodies.js';
import { bodyOf } from './tailor.js';
import { clamp } from '../maths.js';

const libs = '../../vendor/three/addons/', zips = () => import(libs + 'libs/fflate.module.js'), MOST = 300000, UNPACKED = 600e6;
const PICTURE = /\.(png|jpe?g|webp|bmp)$/i, MODEL = /\.(glb|vrm|fbx)$/i, leaf = p => p.split(/[\\/]/).pop(), stem = p => leaf(p).replace(/\.[^.]*$/, '').toLowerCase();
const starts = (b, ...v) => v.every((x, i) => b[i] === x), text = b => new TextDecoder().decode(b);

// Several files chosen together, such as an FBX and its pictures, are kept as one.
export async function bundle(files) {
  if (files.length === 1) return files[0]; if (files.reduce((s, f) => s + f.size, 0) > LARGEST) throw new Refused('檔案太大，最多 {mb} MB', { mb: LARGEST / 1e6 });
  const { zipSync } = await zips(), all = {}; for (const f of files) all[f.name] = [new Uint8Array(await f.arrayBuffer()), { level: 0 }];
  return new File([zipSync(all)], (files.find(f => MODEL.test(f.name)) ?? files[0]).name.replace(/\.[^.]*$/, '') + '.zip');
}

// Every file inside: Map of path to bytes. In a Unity package each lies in a folder of its own, next to its path.
export async function unpack(name, bytes, deep = 0) {
  if (starts(bytes, 0x50, 0x4b)) {
    const { unzipSync } = await zips(); let sum = 0; const all = unzipSync(bytes, { filter: f => { const want = PICTURE.test(f.name) || MODEL.test(f.name) || /\.unitypackage$/i.test(f.name) && !deep; if (want && (sum += f.originalSize) > UNPACKED) throw new Refused('檔案太大，最多 {mb} MB', { mb: UNPACKED / 1e6 }); return want; } });
    const out = { files: new Map(), looks: new Map() }; for (const [path, b] of Object.entries(all)) if (/\.unitypackage$/i.test(path)) { const more = await unpack(path, b, 1); for (const k of ['files', 'looks']) for (const [p, v] of more[k]) out[k].set(p, v); } else out.files.set(path, b); return out;
  }
  if (starts(bytes, 0x1f, 0x8b)) {
    // The size after unpacking stands in the last four bytes.
    if (new DataView(bytes.buffer, bytes.byteOffset).getUint32(bytes.length - 4, true) > UNPACKED) throw new Refused('檔案太大，最多 {mb} MB', { mb: UNPACKED / 1e6 });
    const { gunzipSync } = await zips(), tar = gunzipSync(bytes), folders = new Map(), word = (at, n) => text(tar.subarray(at, at + n)).replace(/\0.*$/s, '');
    for (let at = 0; at + 512 <= tar.length && tar[at];) { const size = parseInt(word(at + 124, 12).trim(), 8) || 0, m = /([0-9a-f]{32})\/(asset|pathname)$/.exec(word(at, 100)); if (m) { if (!folders.has(m[1])) folders.set(m[1], {}); folders.get(m[1])[m[2]] = tar.subarray(at + 512, at + 512 + size); } at += 512 + Math.ceil(size / 512) * 512; }
    const files = new Map(), looks = new Map(), paths = new Map(); for (const [id, f] of folders) if (f.pathname && f.asset) paths.set(id, text(f.pathname).split('\n')[0].trim());
    // A material names its picture by folder.
    for (const [id, path] of paths) { const { asset } = folders.get(id); if (PICTURE.test(path) || MODEL.test(path)) files.set(path, asset); if (/\.mat$/i.test(path)) { const m = /_(?:MainTex|BaseMap):\s*m_Texture:\s*\{[^}]*guid:\s*([0-9a-f]{32})/.exec(text(asset)); if (m && paths.has(m[1])) looks.set(stem(path), paths.get(m[1])); } }
    return { files, looks };
  }
  return { files: new Map([[name, bytes]]), looks: new Map() };
}

export async function openClothes(file, name = file.name ?? 'x') {
  if (file.size > LARGEST) throw new Refused('檔案太大，最多 {mb} MB', { mb: LARGEST / 1e6 });
  const { files, looks } = await unpack(name, new Uint8Array(await file.arrayBuffer())), fbx = b => /^Kaydara|^; FBX/i.test(String.fromCharCode(...b.subarray(0, 8))), glb = b => starts(b, 0x67, 0x6c, 0x54, 0x46);
  const models = [...files].filter(([, b]) => fbx(b) || glb(b)).sort((a, b) => /anim|motion|pose/i.test(leaf(a[0])) - /anim|motion|pose/i.test(leaf(b[0])) || b[1].length - a[1].length);
  if (!models.length) throw new Refused(files.size === 1 && MODEL.test(name) ? '這個檔案打不開，可能已損壞，請重新匯出再試' : '檔案裏沒有 .glb、.vrm 或 .fbx 模型');
  const [, bytes] = models[0], own = bytes.slice().buffer, pictures = [...files].filter(([p]) => PICTURE.test(p)); let scene, bones = null;
  if (glb(bytes)) { if (bytes[4] !== 2) throw new Refused('這個 GLB 版本太舊，請重新匯出成 glTF 2.0'); ({ scene, bones } = await openModel(own)); } else scene = await readFbx(own, pictures);
  return gather(scene, bones, { picture: pictureFor(pictures, looks, fbx(bytes)) });
}

async function readFbx(bytes, pictures) {
  const { FBXLoader } = await import(libs + 'loaders/FBXLoader.js'), links = new Map(pictures.map(([p, b]) => [leaf(p).toLowerCase(), URL.createObjectURL(new Blob([b]))])), manager = new THREE.LoadingManager();
  // Pictures are only taken from the file itself or from beside it.
  manager.setURLModifier(u => /^(blob|data):/.test(u) ? u : links.get(leaf(decodeURI(u)).toLowerCase()) ?? 'data:,'); let begun = false; manager.onStart = () => { begun = true; };
  const done = new Promise(ok => { manager.onLoad = ok; }); try { const scene = new FBXLoader(manager).parse(bytes, ''); if (begun) await done; return scene; } finally { for (const u of links.values()) URL.revokeObjectURL(u); }
}

// The picture for a material that came without one: by the Unity material, by name, or the only one there is.
function pictureFor(pictures, looks, flip) {
  const plain = pictures.filter(([p]) => !/normal|_n\.|_nml|mask|matcap|emis|metal|rough|smooth|_ao|occlusion|height|shadow|outline/i.test(leaf(p))), made = new Map();
  return (name, alone) => {
    const n = name.toLowerCase(), path = looks.get(n), hit = path && pictures.find(([p]) => p === path) || plain.find(([p]) => stem(p) === n) || plain.find(([p]) => n.length > 2 && (stem(p).includes(n) || n.includes(stem(p)))) || alone && plain.length === 1 && plain[0]; if (!hit) return null;
    if (!made.has(hit[0])) made.set(hit[0], (async () => { let b = await createImageBitmap(new Blob([hit[1]]), { imageOrientation: flip ? 'flipY' : 'none', premultiplyAlpha: 'none' }); const k = WIDEST / Math.max(b.width, b.height); if (k < 1) { const s = await createImageBitmap(b, { resizeWidth: Math.round(b.width * k), resizeHeight: Math.round(b.height * k), resizeQuality: 'high' }); b.close(); b = s; } const t = new THREE.Texture(b); t.flipY = false; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.needsUpdate = true; return t; })().catch(() => null));
    return made.get(hit[0]);
  };
}
// Its mean colour, and whether you can see through it anywhere.
function lookAt(texture) {
  try { const N = 48, c = new OffscreenCanvas(N, N), g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(texture.image, 0, 0, N, N); const d = g.getImageData(0, 0, N, N).data, s = [0, 0, 0]; let all = 0, clear = 0; for (let i = 0; i < d.length; i += 4) { const a = d[i + 3] / 255; all += a; if (a < 0.9) clear++; for (let k = 0; k < 3; k++) s[k] += d[i + k] * a; } return { color: '#' + s.map(v => Math.round(v / (all || 1)).toString(16).padStart(2, '0')).join(''), clear: clear > 0 }; } catch { return { color: '#999999', clear: true }; }
}

// Whoever it was made on often comes along. Their body stays out: the wearer has one.
const words = s => s.replace(/([a-z])([A-Z])/g, '$1 $2').toLowerCase(), BODY = /(^|[^a-z])(body|skin|face|head|hair|eyes?|eyelash(es)?|eyebrows?|brow|mouth|teeth|tooth|tongue|underwear|lingerie|bra|panty|panties|nude)([^a-z]|$)|素体|肌|顔|髪|眉|舌|歯|下着|ブラジャー|ショーツ/;
const TRUNK = /^(spine|chest|upperchest|abdomen|stomach|torso|waist|ribcage|上半身)\d*$/, CHAIN = [['footL', 'footR'], ['lowerLegL', 'lowerLegR'], ['upperLegL', 'upperLegR'], ['hips'], ['spine'], ['chest'], ['neck'], ['head']];
const PARENT = { spine: 'hips', chest: 'spine', neck: 'chest', head: 'neck', ...Object.fromEntries(['L', 'R'].flatMap(s => [['shoulder', 'chest'], ['upperArm', 'shoulder'], ['lowerArm', 'upperArm'], ['hand', 'lowerArm'], ['upperLeg', 'hips'], ['lowerLeg', 'upperLeg'], ['foot', 'lowerLeg'], ['toe', 'foot']].map(([a, b]) => [a + s, /^(chest|hips)$/.test(b) ? b : b + s]))) };
// The joints of an ordinary figure, for what the file does not have.
const USUAL = { hips: [0, 0.923, -0.005], spine: [0, 1.01, -0.009], chest: [0, 1.139, -0.012], neck: [0, 1.345, -0.007], head: [0, 1.411, -0.005] };
for (const [n, p] of Object.entries({ shoulder: [0.047, 1.323, -0.014], upperArm: [0.129, 1.302, -0.019], lowerArm: [0.179, 1.086, -0.018], hand: [0.224, 0.861, -0.001], upperLeg: [0.073, 0.9, 0.009], lowerLeg: [0.069, 0.505, 0.005], foot: [0.069, 0.071, -0.014], toe: [0.07, 0.021, 0.08] })) { USUAL[n + 'L'] = p; USUAL[n + 'R'] = [-p[0], p[1], p[2]]; }

// Our name for each bone that has one. known: found by the model itself (VRM).
function nameBones(nodes, known) {
  const named = new Map(); if (known) { for (const [n, o] of Object.entries(known)) named.set(o, n); return named; }
  const all = nodes.map(o => ({ o, ...readName(o.userData.name ?? o.name) })), split = new Set(all.filter(b => PARTS.upperLeg.includes(b.word)).map(b => b.side)), trunk = [], deep = o => { let n = 0; for (let p = o; p; p = p.parent) n++; return n; };
  for (const { o, side, word } of all) {
    if (word === 'leg' && side) { named.set(o, (split.has(side) ? 'lowerLeg' : 'upperLeg') + side); continue; } if (TRUNK.test(word) && !side) { trunk.push({ o, word, d: deep(o) }); continue; }
    for (const part in PARTS) if (PARTS[part].includes(word) && /^(hips|head|neck)$/.test(part) === !side) { named.set(o, part + side); break; }
  }
  trunk.sort((a, b) => a.d - b.d); const chest = trunk.some(t => /chest|ribcage/.test(t.word)); trunk.forEach((t, i) => named.set(t.o, chest ? /chest|ribcage/.test(t.word) ? 'chest' : 'spine' : i || trunk.length === 1 ? 'chest' : 'spine')); return named;
}

// scene: as a loader gives it. Returns { S: the body it was made on, parts: [{ name, pos, nor, uv, bone, idx, texture, color, sheer }] }.
export async function gather(scene, known = null, { picture = () => null } = {}) {
  scene.updateMatrixWorld(true); const meshes = [], nodes = []; scene.traverse(o => { if (o.isMesh) meshes.push(o); else nodes.push(o); });
  const named = nameBones(nodes, known), own = new Map(), core = o => { if (own.has(o)) return own.get(o); let p = o; while (p && !named.has(p)) p = p.parent; const c = { name: p ? named.get(p) : 'hips', own: p === o }; own.set(o, c); return c; };
  // Where the joints were when the clothes were put on them.
  const rest = new Map(), M = new THREE.Matrix4(), v = new THREE.Vector3(); for (const m of meshes) if (m.isSkinnedMesh) m.skeleton.bones.forEach((b, i) => { if (b && !rest.has(b)) rest.set(b, m.skeleton.boneInverses[i].clone().invert()); });
  if (!rest.size) throw new Refused('這個檔案沒有骨架，衣服要連着人形骨架匯出，才知道穿在哪裏');
  const raw = {}, depth = {}; for (const [b, m] of rest) { const c = core(b); if (!c.own) continue; let d = 0; for (let p = b; p; p = p.parent) d++; if (!(depth[c.name] <= d)) { depth[c.name] = d; raw[c.name] = v.setFromMatrixPosition(m).toArray(); } }
  // A bone the clothes do not hang on has no rest place of its own: it is where it stands next to one that has.
  const [first] = [...rest].find(([b]) => core(b).own) ?? []; if (!first) throw new Refused('認不出這件衣服的骨架，請用人形骨架匯出'); const back = new THREE.Matrix4().copy(first.matrixWorld).invert().premultiply(rest.get(first));
  for (const [o, n] of named) if (!raw[n]) raw[n] = v.setFromMatrixPosition(M.multiplyMatrices(back, o.matrixWorld)).toArray();

  const sub = (a, b) => a.map((x, i) => x - b[i]), dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], len = a => Math.hypot(...a), unit = a => a.map(x => x / (len(a) || 1)), add = (a, b) => a.map((x, i) => x + b[i]), middle = l => { const p = l.filter(n => raw[n]).map(n => raw[n]); return p.length === l.length ? p.reduce(add).map(x => x / p.length) : null; }, snap = a => { const i = a.findIndex(x => Math.abs(x) > 0.92); return i < 0 ? a : a.map((x, k) => k === i ? Math.sign(x) : 0); };
  let left = [0, 0, 0], up = [0, 0, 0]; for (const n in raw) if (n.endsWith('L') && raw[n.slice(0, -1) + 'R']) left = add(left, sub(raw[n], raw[n.slice(0, -1) + 'R']));
  const spine = CHAIN.map(middle).filter(Boolean); if (spine.length > 1) up = sub(spine.at(-1), spine[0]); left = len(left) > 1e-6 ? snap(unit(left)) : [1, 0, 0]; up = len(up) > 1e-6 ? up : [0, 1, 0]; up = snap(unit(sub(up, left.map(x => x * dot(up, left)))));
  const front = [left[1] * up[2] - left[2] * up[1], left[2] * up[0] - left[0] * up[2], left[0] * up[1] - left[1] * up[0]]; let mine = 0, usual = 0;
  for (const [a, b] of [['hips', 'neck'], ['hips', 'chest'], ...['L', 'R'].flatMap(s => [['upperLeg' + s, 'lowerLeg' + s], ['lowerLeg' + s, 'foot' + s], ['upperArm' + s, 'lowerArm' + s], ['lowerArm' + s, 'hand' + s]])]) if (raw[a] && raw[b]) { mine += len(sub(raw[a], raw[b])); usual += len(sub(USUAL[a], USUAL[b])); }
  if (!(mine > 0)) throw new Refused('認不出這件衣服的骨架，請用人形骨架匯出'); const size = usual / mine, turn = p => [dot(p, left) * size, dot(p, up) * size, dot(p, front) * size], joints = Object.fromEntries(Object.entries(raw).map(([n, p]) => [n, turn(p)]));

  const parts = [], alone = meshes.every(m => [m.material].flat().every(q => !q?.map)); let count = 0, bodies = 0; for (const m of meshes) {
    const g = m.geometry, { position: P, normal, uv: U, skinIndex: J, skinWeight: W } = g.attributes; if (!P) continue; const n = P.count, idx = g.index ? g.index.array : Uint32Array.from({ length: n }, (_, i) => i), all = [m.material].flat(), groups = Array.isArray(m.material) && g.groups.length ? g.groups : [{ start: 0, count: idx.length, materialIndex: 0 }], label = m.userData.name ?? m.name;
    const lists = new Map(); for (const q of groups) { const mat = all[q.materialIndex] ?? all[0]; if (BODY.test(words(label)) || BODY.test(words(mat?.name ?? ''))) { bodies++; continue; } if (!lists.has(mat)) lists.set(mat, []); const l = lists.get(mat); for (let i = q.start; i < Math.min(idx.length, q.start + q.count); i++) l.push(idx[i]); }
    if (!lists.size) continue; for (const l of lists.values()) count += l.length / 3; if (count > MOST) throw new Refused('這件衣服太細緻了，最多 {n} 萬個三角形', { n: MOST / 1e4 });
    // Something stiff goes with the bone it hangs under.
    let holder = m.parent; while (holder && !rest.has(holder) && !named.has(holder)) holder = holder.parent; if (m.isSkinnedMesh) M.copy(m.bindMatrix); else M.multiplyMatrices(back, m.matrixWorld); const pos = [], nor = [], uv = [], bone = [], NM = new THREE.Matrix3().getNormalMatrix(M); if (!normal) g.computeVertexNormals(); const N = g.attributes.normal;
    for (let i = 0; i < n; i++) {
      pos.push(turn(v.fromBufferAttribute(P, i).applyMatrix4(M).toArray())); v.fromBufferAttribute(N, i).applyMatrix3(NM).normalize(); nor.push([dot(v.toArray(), left), dot(v.toArray(), up), dot(v.toArray(), front)]); uv.push(U ? [U.getX(i), U.getY(i)] : [0, 0]);
      const sum = new Map(), put = (b, w) => { const c = b ? core(b) : { name: 'hips', own: true }, k = c.own ? c.name : c.name + '+'; sum.set(k, (sum.get(k) ?? 0) + w); }; if (m.isSkinnedMesh) { for (let c = 0; c < 4; c++) { const w = W.getComponent(i, c); if (w > 0) put(m.skeleton.bones[J.getComponent(i, c)], w); } } else put(holder, 1); if (!sum.size) sum.set('hips', 1); bone.push([...sum]);
    }
    for (const [mat, l] of lists) { const texture = mat?.map ?? await picture(mat?.name ?? '', alone), seen = texture ? lookAt(texture) : null, tint = '#' + (mat?.color?.isColor ? mat.color.getHexString() : 'cccccc'); if (texture) { texture.colorSpace = THREE.SRGBColorSpace; texture.anisotropy = 4; } parts.push({ name: words(`${label} ${mat?.name ?? ''}`), pos, nor, uv, bone, idx: l, texture, color: seen?.color ?? tint, sheer: !!seen?.clear || !!mat?.transparent && mat.opacity < 0.95 }); }
  }
  if (!parts.length) throw new Refused(bodies ? '檔案裏只找到身體，沒有衣服' : '檔案裏沒有模型');
  return stand(joints, parts);
}

// Puts it on the floor and in the middle, fills in the joints that are missing, and works out how wide the body in it was.
function stand(joints, parts) {
  const used = new Set(parts.flatMap(p => [p.pos])), anchor = CHAIN.flat().find(n => joints[n]) ?? Object.keys(joints)[0]; let low = 9; for (const { pos, bone, idx } of parts) for (const i of idx) if (/^(foot|toe)/.test(bone[i][0][0])) low = Math.min(low, pos[i][1]);
  const foot = joints.footL ?? joints.footR, center = Object.keys(joints).filter(n => n.endsWith('L') && joints[n.slice(0, -1) + 'R']).map(n => (joints[n][0] + joints[n.slice(0, -1) + 'R'][0]) / 2), trunk = ['hips', 'spine', 'chest', 'neck'].find(n => joints[n]) ?? anchor;
  const off = [-(center.length ? center.reduce((a, b) => a + b) / center.length : joints[trunk][0] - USUAL[trunk][0]), foot ? -Math.min(foot[1] - 0.05, Math.max(low, foot[1] - 0.25)) : USUAL[anchor][1] - joints[anchor][1], USUAL[trunk][2] - joints[trunk][2]], shift = p => { p[0] += off[0]; p[1] += off[1]; p[2] += off[2]; };
  Object.values(joints).forEach(shift); for (const l of used) l.forEach(shift);
  const near = n => { const seen = new Set([n]), line = [n]; for (const a of line) { if (joints[a] && a !== n) return a; for (const b of [PARENT[a], ...Object.keys(PARENT).filter(k => PARENT[k] === a)]) if (b && !seen.has(b)) { seen.add(b); line.push(b); } } }, full = {};
  for (const n in USUAL) if (joints[n]) full[n] = joints[n]; else { const a = near(n); full[n] = joints[a].map((v, i) => v + USUAL[n][i] - USUAL[a][i]); }
  // The left side stands for both.
  const at = Object.fromEntries(Object.entries(full).map(([n, [x, y, z]]) => [n, { x, y, z }])), like = { ...PLAIN }, D = bodyOf({ at: Object.fromEntries(Object.entries(USUAL).map(([n, [x, y, z]]) => [n, { x, y, z }])), ...like }), first = bodyOf({ at, ...like }), body = (t, a, l) => bodyOf({ at, ...like, skull: [like.skull[0], like.skull[1] * t, like.skull[2]], torso: like.torso.map(([y, w, f, b]) => [y > D.neck ? first.neck + y - D.neck : first.h(D.un(y)), w * t, f * t, b * t]), arm: like.arm.map(([s, ...r]) => [s, ...r.map(v => v * a)]), leg: like.leg.map(([s, ...r]) => [s, ...r.map(v => v * l)]) });
  // The cloth nearest to the body tells how wide it was, wherever it is tight.
  const S = body(1, 1, 1), bins = { trunk: [], arm: [], leg: [] }, put = (k, i, r) => { (bins[k][i] ??= []).push(r); }, sub = (a, b) => a.map((v, i) => v - b[i]), dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], limb = (p, names, k, sizes) => { const pts = names.map(S.J); for (const i of [0, 1]) { const d = sub(pts[i + 1], pts[i]), q = sub(p, pts[i]), t = dot(q, d) / dot(d, d); if (t < 0.15 || t > 0.9) continue; const r = Math.hypot(...q.map((v, n) => v - d[n] * t)), s = sizes(i + t); put(k, Math.floor((i + t) * 5), r / (s.reduce((a, b) => a + b) / s.length)); return; } };
  for (const { pos, bone, idx } of parts) for (const i of new Set(idx)) { const [x, y, z] = pos[i], main = bone[i].reduce((a, b) => b[1] > a[1] ? b : a)[0], q = [Math.abs(x), y, z]; if (/^(hips|spine|chest)$/.test(main)) { const u = S.un(y); if (u > 2.1 && u < 5) { const [w, f, b] = S.wide(y); put('trunk', Math.floor(u * 4), Math.hypot(x / w, z / (z > 0 ? f : -b))); } } else if (/^(upper|lower)Arm[LR]$/.test(main)) limb(q, ['upperArmL', 'lowerArmL', 'handL'], 'arm', S.armSize); else if (/^(upper|lower)Leg[LR]$/.test(main)) limb(q, ['upperLegL', 'lowerLegL', 'footL'], 'leg', t => S.legSize(2 - t)); }
  const part = (l, k) => l.sort((a, b) => a - b)[Math.floor((l.length - 1) * k)], fit = k => { const l = bins[k].filter(b => b?.length > 5).map(b => part(b, 0.1)); return l.length ? clamp(part(l, 0.25) / 1.05, 0.7, 1.1) : 1; };
  // Shoes tell how long the foot in them was.
  const a = S.J('footL'), step = [0, 0, 0]; for (const { pos, bone, idx } of parts) for (const i of idx) if (/^(foot|toe)/.test(bone[i][0][0]) && pos[i][1] < a[1]) { const [x, , z] = pos[i]; step[0] = Math.max(step[0], Math.abs(Math.abs(x) - a[0])); step[1] = Math.max(step[1], z - a[2]); step[2] = Math.max(step[2], a[2] - z); }
  if (step[1] > 0.05) like.foot = { w: clamp(step[0] - 0.008, 0.025, 0.06), f: clamp(step[1] - 0.010, 0.09, 0.2), b: clamp(step[2] - 0.010, 0.03, 0.09) };
  return { S: body(fit('trunk'), fit('arm'), fit('leg')), parts };
}
