// 在別人做的模型裏，靠名字找出頭、手、腳的骨頭。
// Finds a person's bones in a model that somebody else made. The names on the right are the ones Wander's skeleton uses.
// Knows the names from VRM files, Mixamo, Ready Player Me, Unity, Unreal, Blender and MikuMikuDance.
export const PARTS = {
  hips: ['hips', 'hip', 'pelvis', '下半身', '腰'], head: ['head', '頭'], neck: ['neck', 'neck1', '首'],
  shoulder: ['shoulder', 'clavicle', 'collar', 'collarbone', '肩'], upperArm: ['upperarm', 'uparm', 'arm', 'armupper', '腕'], lowerArm: ['lowerarm', 'forearm', 'armlower', 'elbow', 'ひじ', '肘'], hand: ['hand', 'wrist', '手首'],
  upperLeg: ['upperleg', 'upleg', 'thigh', 'legupper', '足'], lowerLeg: ['lowerleg', 'lowleg', 'calf', 'shin', 'knee', 'leglower', 'ひざ', '膝'], foot: ['foot', 'ankle', '足首'], toe: ['toe', 'toes', 'toebase', 'ball', 'つま先'],
};
const LIMBS = ['shoulder', 'upperArm', 'lowerArm', 'hand', 'upperLeg', 'lowerLeg', 'foot', 'toe'];
export const NEEDED = ['hips', 'head', ...['upperArm', 'lowerArm', 'upperLeg', 'lowerLeg', 'foot'].flatMap(n => [n + 'L', n + 'R'])];

// "mixamorig:LeftForeArm" -> { side: 'L', word: 'forearm' }
export function readName(name) {
  let s = name.replace(/^.*[:|]/, '').replace(/^mixamorig\d*_?/, '').replace(/^(bip0*1|biped|cc_base|def|org|j_bip|j|b|bone|armature)[_\-. ]+/i, '').replace(/([a-z])([A-Z])/g, '$1 $2').replace(/([A-Z])([A-Z][a-z])/g, '$1 $2'), side = '';
  s = s.replace(/[左右]/, c => { side = c === '左' ? 'L' : 'R'; return ''; });
  const words = s.toLowerCase().split(/[^\p{L}\p{N}]+/u).filter(Boolean), rest = [];
  for (const w of words) {
    if (!side && /^(l|left)$/.test(w)) side = 'L'; else if (!side && /^(r|right)$/.test(w)) side = 'R';
    else if (!side && /^left./.test(w)) { side = 'L'; rest.push(w.slice(4)); } else if (!side && /^right./.test(w)) { side = 'R'; rest.push(w.slice(5)); }
    else if (!/^(c|0*\d+)$/.test(w)) rest.push(w);
  }
  return { side, word: rest.join('') };
}

const above = (o, top) => { const out = []; for (let p = o.parent; p && p !== top; p = p.parent) out.push(p); return out; };
const isUnder = (o, top) => { for (let p = o?.parent; p; p = p.parent) if (p === top) return true; return false; };

// Returns { hips, spine, chest, ... } or null when this is not a person: an animal, an object, or a skeleton that works in another way.
export function findBones(scene) {
  const all = []; scene.traverse(o => { if (!o.isMesh) all.push({ o, ...readName(o.userData.name ?? o.name) }); });
  const pick = (part, side) => { for (const w of PARTS[part]) { const hit = all.find(b => b.side === side && b.word === w); if (hit) return hit.o; } }, found = { hips: pick('hips', ''), head: pick('head', ''), neck: pick('neck', '') };
  for (const [s] of ['L', 'R']) {
    for (const part of LIMBS) found[part + s] = pick(part, s);
    // "Leg" on its own is the shin next to an "UpLeg" (Mixamo), and the thigh next to a "Knee" (Unity).
    const leg = all.find(b => b.side === s && b.word === 'leg')?.o; if (leg) { if (!found['upperLeg' + s]) found['upperLeg' + s] = leg; else found['lowerLeg' + s] ??= leg; }
  }
  if (!found.hips || !found.head) return null;
  // Some rigs have "Pelvis" beside the spine and a "Hip" above both: take the one that carries head and legs.
  while (found.hips && !(isUnder(found.head, found.hips) && isUnder(found.upperLegL, found.hips))) found.hips = found.hips.parent;
  return found.hips && settle(found);
}

// Works out the spine from what lies between the hips and the head, so its names do not matter, and checks that every limb hangs together.
export function settle(found) {
  for (const n of NEEDED) if (!found[n]) return null;
  for (const s of ['L', 'R']) for (const [a, b] of [['upperArm', 'lowerArm'], ['upperLeg', 'lowerLeg'], ['lowerLeg', 'foot']]) if (!isUnder(found[b + s], found[a + s])) return null;
  const between = above(found.head, found.hips).reverse(), arms = o => isUnder(found.upperArmL, o), trunk = between.filter(arms), out = { ...found };
  if (!trunk.length) return null;
  delete out.spine; delete out.chest; out.neck = found.neck && between.includes(found.neck) ? found.neck : between.find(o => !arms(o));
  if (trunk.length > 1) [out.spine, out.chest] = trunk; else out.chest = trunk[0];
  for (const k in out) if (!out[k]) delete out[k];
  for (const s of ['L', 'R']) { if (out['shoulder' + s] && !isUnder(out['upperArm' + s], out['shoulder' + s])) delete out['shoulder' + s]; if (out['hand' + s] && !isUnder(out['hand' + s], out['lowerArm' + s])) delete out['hand' + s]; if (out['toe' + s] && !isUnder(out['toe' + s], out['foot' + s])) delete out['toe' + s]; }
  return out;
}
