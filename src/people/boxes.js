// 碰撞箱：頭、身體、手、腳各一個箱子，跟着骨頭動，用來知道你點到哪裏。
// Collision boxes: one round each part of somebody, measured from what they wear now, that goes with its bone. Tells which part a ray meets first.
// No house in here and nothing about whose they are, so the house, the AR app and the desktop can all use them.
//
//   const boxes = createBoxes(her.motion.rig);
//   boxes.hit(ray)          a THREE.Ray in the room. null, or { part, side, point, front }: the first box it meets
//   boxes.shape(show)       a group to add to the scene, with the boxes as lines; boxes.show(true), boxes.light(name) lights one up
//     part    'head', 'face', 'neck', 'chest', 'belly', 'back', 'shoulder', 'arm', 'hand', 'leg' or 'foot'.  side: 'L', 'R' (their own left and right) or null
import * as THREE from 'three';

// 可以改：衣服和頭髮最外面有多少不算在箱子裏（0.02 是 2%），飄出來的一小撮才不會把箱子撐大。GROW 是箱子比身體大多少公尺，手指點得準一點。
const TRIM = 0.02, GROW = 0.012;
// Which bones have a box, and the bone it points to. Everything that hangs on one of them counts with it, except what is LOOSE.
const TO = { head: null, neck: 'head', chest: 'neck', spine: 'chest', hips: 'spine', shoulder: 'upperArm', upperArm: 'lowerArm', lowerArm: 'hand', hand: null, upperLeg: 'lowerLeg', lowerLeg: 'foot', foot: null };
const LOOSE = /^(wing|tail|ext|halo|ribbon|cuff|charm|braid|back|lock|wisp|hood)/, NAME = /^(.*?)([LR]?)$/, SKIRT = /^(skirt|hem)/, LINES = /^(ink|hem|underhem|halo|glow|wing|flow)$/;
const PART = { shoulder: 'shoulder', upperArm: 'arm', lowerArm: 'arm', hand: 'hand', upperLeg: 'leg', lowerLeg: 'leg', foot: 'foot', neck: 'neck', hips: 'belly', spine: 'belly', chest: 'chest' };
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);

export function createBoxes({ group, bones, at }) {
  const all = []; for (const name of Object.keys(bones)) { const [, what, side] = NAME.exec(name); if (!(what in TO)) continue; const next = TO[what] && at[TO[what] + side], turn = new THREE.Quaternion();
    if (side && next) turn.setFromUnitVectors(V(0, -1), next.clone().sub(at[name]).normalize()); else if (what === 'hand') turn.setFromUnitVectors(V(0, -1), at[name].clone().sub(at['lowerArm' + side]).normalize());      // arms are modelled at a slant
    all.push({ name, what, side: side || null, turn, back: turn.clone().invert(), box: new THREE.Box3(), world: new THREE.Matrix4(), line: null }); }
  const of = Object.fromEntries(all.map(b => [b.name, b])), local = new THREE.Matrix4(), inv = new THREE.Matrix4(), ray = new THREE.Ray(), p = V(), spot = V(), one = V(1, 1, 1); let worn = '', size = at.hips.y / 0.92, lines = null, lit = null;
  // The bone with a box that this one hangs on, or null for what flies loose.
  const owner = bone => { for (let b = bone; b?.isBone; b = b.parent) { if (SKIRT.test(b.name)) return 'skirt'; if (LOOSE.test(b.name)) return null; if (of[b.name]) return b.name; } return null; };

  // Again after every change of clothes; it looks for that itself.
  function measure() {
    const skins = []; group.traverse(o => { if (o.isSkinnedMesh && o.visible && !LINES.test(o.name) && !o.material.transparent && o.material.side !== THREE.BackSide) skins.push(o); });
    const now = skins.map(o => o.uuid).join(); if (now === worn) return; worn = now; const marks = Object.fromEntries(all.map(b => [b.name, [[], [], []]]));
    for (const mesh of skins) {
      const g = mesh.geometry, { position, skinIndex: j, skinWeight: w } = g.attributes, home = mesh.skeleton.bones.map(owner), seen = new Uint8Array(position.count);
      for (const i of g.index.array) {
        if (seen[i]) continue; seen[i] = 1; let c = 0; for (let k = 1; k < 4; k++) if (w.getComponent(i, k) > w.getComponent(i, c)) c = k; let name = home[j.getComponent(i, c)]; if (!name) continue; p.fromBufferAttribute(position, i);
        if (name === 'skirt' && p.y < at.upperLegL.y - 0.1 * size) name = 'upperLeg' + (p.x > 0 ? 'L' : 'R'); else if (name === 'skirt') name = 'hips'; if (name.startsWith('upperLeg') && p.y < at.lowerLegL.y) name = 'lowerLeg' + name.at(-1);      // a skirt goes with the legs
        if (name === 'head' && p.y < at.neck.y) continue;      // the ends of long hair
        p.sub(at[name]).applyQuaternion(of[name].back); const m = marks[name]; m[0].push(p.x); m[1].push(p.y); m[2].push(p.z);
      }
    }
    for (const b of all) { const m = marks[b.name]; b.box.makeEmpty(); if (m[0].length < 8) continue; const ends = m.map(l => { l.sort((x, y) => x - y); return [l[Math.floor(l.length * TRIM)], l[Math.ceil(l.length * (1 - TRIM)) - 1]]; }); b.box.min.set(...ends.map(e => e[0])).subScalar(GROW); b.box.max.set(...ends.map(e => e[1])).addScalar(GROW); const next = b.side && TO[b.what] && at[TO[b.what] + b.side]; if (next) b.box.expandByPoint(p.set(0, 0, 0)).expandByPoint(p.set(0, -next.distanceTo(at[b.name]), 0)); }      // no gap at a knee or an elbow
  }
  const place = b => b.world.multiplyMatrices(bones[b.name].matrixWorld, local.makeRotationFromQuaternion(b.turn));

  const boxes = {
    list: all, measure,
    hit(r) {
      measure(); let best = null, least = Infinity;
      for (const b of all) {
        if (b.box.isEmpty()) continue; ray.copy(r).applyMatrix4(inv.copy(place(b)).invert()); if (!ray.intersectBox(b.box, spot)) continue; const far = p.copy(spot).applyMatrix4(b.world).distanceTo(r.origin); if (far >= least) continue; least = far;
        // The front of the head below the brow is the face; the top of the arm and the upper corners of the chest, whose box reaches over them, are the shoulder; the hinder half of the trunk is the back.
        const { min, max } = b.box, high = (spot.y - min.y) / (max.y - min.y), behind = spot.z < (min.z + max.z) / 2, edge = b.what === 'chest' && high > 0.3 && Math.abs(spot.x) > max.x * 0.5; best = { name: b.name, side: b.side ?? (edge ? spot.x > 0 ? 'L' : 'R' : null), point: p.clone(), front: !behind, part: b.what === 'head' ? !behind && spot.z > min.z + (max.z - min.z) * 0.6 && high < 0.62 ? 'face' : 'head' : b.what === 'upperArm' && high > 0.66 || edge ? 'shoulder' : behind && /^(chest|spine|hips)$/.test(b.what) ? 'back' : PART[b.what] };
      }
      return best;
    },
    // The boxes as lines, seen through the body.
    shape() {
      if (lines) return lines; lines = new THREE.Group(); lines.visible = false; const cube = new THREE.EdgesGeometry(new THREE.BoxGeometry(1, 1, 1));
      for (const b of all) { b.line = new THREE.LineSegments(cube, new THREE.LineBasicMaterial({ color: 0x7fdcff, transparent: true, opacity: 0.8, depthTest: false, toneMapped: false })); b.line.matrixAutoUpdate = false; b.line.frustumCulled = false; b.line.renderOrder = 1001; lines.add(b.line); } return lines;
    },
    get shown() { return !!lines?.visible; },
    show(on) { boxes.shape().visible = on; },
    light(name) { lit = name; },
    // Once a picture, after the figure has moved; does nothing while the boxes are hidden.
    update() { if (!lines?.visible) return; measure(); const size = V(), mid = V(); for (const b of all) { b.line.visible = !b.box.isEmpty(); if (!b.line.visible) continue; b.box.getSize(size); b.box.getCenter(mid); b.line.matrix.copy(place(b)).multiply(local.compose(mid, b.line.quaternion.identity(), size)); b.line.material.color.set(b.name === lit ? 0xffc46b : 0x7fdcff); } lines.updateMatrixWorld(true); },
  };
  return boxes;
}
