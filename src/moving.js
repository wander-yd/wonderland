// 會動的零件：馬桶蓋、水龍頭把手、塞子。它們的光和屋子一起算好，轉動時不用重算。
// Pieces of the house that move: lids, handles, plugs. Their corners are part of the house's own lists, with its baked light, so they follow every lamp, the
// daylight and the everyday colours for nothing; only their triangles are drawn apart, turned round a hinge.
//
//   const moving = createMoving([{ moves, group }, ...])    moves: from Shapes.moving(). group: the drawn shapes they belong to (drawShapes)
//   moving.get(id)                { turn(x, y, z), shift(x, y, z), show(on) }
//   moving.go(id, { turn, shift }, seconds)      moves there softly
//   moving.step(dt, p)            p: where you are. What is far away or on another floor is not drawn.
import * as THREE from 'three';
import { smooth } from './maths.js';

const FAR = 7;                                                     // metres: a brass handle is a dot from there

export function createMoving(sets) {
  const all = new Map(), going = new Map();
  for (const { moves, group } of sets) for (const { id, hinge, parts } of moves) {
    const pivot = new THREE.Group(), inner = new THREE.Group(), mine = []; pivot.position.set(...hinge); inner.position.set(...hinge).negate(); pivot.add(inner);
    for (const { mat, idx } of parts) {
      const house = group.children.find(m => m.name === mat), g = new THREE.BufferGeometry(), box = new THREE.Box3(), v = new THREE.Vector3(), { position } = house.geometry.attributes;
      for (const [k, a] of Object.entries(house.geometry.attributes)) g.setAttribute(k, a); g.setIndex(idx); for (const i of idx) box.expandByPoint(v.fromBufferAttribute(position, i)); g.boundingBox = box; g.boundingSphere = box.getBoundingSphere(new THREE.Sphere());
      const m = new THREE.Mesh(g, house.material); m.name = mat; m.renderOrder = house.renderOrder; m.userData.of = house; inner.add(m); mine.push(m);
    }
    for (const q of [pivot, inner, ...mine]) { q.matrixAutoUpdate = false; q.updateMatrix(); }      // nothing to work out while it lies still
    group.parent.add(pivot); pivot.name = id; all.set(id, { pivot, hinge, parts: mine, on: true, at: { turn: [0, 0, 0], shift: [0, 0, 0] } });
  }
  const lay = o => { const { turn: [x, y, z], shift: [a, b, c] } = o.at; o.pivot.rotation.set(x, y, z); o.pivot.position.set(o.hinge[0] + a, o.hinge[1] + b, o.hinge[2] + c); o.pivot.updateMatrix(); o.pivot.matrixWorldNeedsUpdate = true; };
  const api = {
    has: id => all.has(id), ids: () => [...all.keys()],
    get(id) { const o = all.get(id); return { turn(...v) { o.at.turn = v; lay(o); }, shift(...v) { o.at.shift = v; lay(o); }, show(on) { o.on = on; } }; },
    // Resolves nothing and holds up nothing: what is asked next goes on from where it is.
    go(id, to, seconds = 0.35, done) { const o = all.get(id); if (!o) return done?.(); going.set(id, { from: structuredClone(o.at), to: { ...o.at, ...to }, t: 0, seconds, done }); },
    step(dt, p) {
      for (const [id, g] of going) { const o = all.get(id), k = smooth(g.t = Math.min(1, g.t + dt / g.seconds)); for (const w of ['turn', 'shift']) o.at[w] = g.from[w].map((v, i) => v + (g.to[w][i] - v) * k); lay(o); if (g.t === 1) { if (going.get(id) === g) going.delete(id); g.done?.(); } }
      for (const o of all.values()) {
        if (!(o.pivot.visible = o.on && Math.abs(o.hinge[1] - p.y) < 3.2 && Math.hypot(o.hinge[0] - p.x, o.hinge[2] - p.z) < FAR)) continue;
        for (const m of o.parts) { const now = m.userData.of.geometry.attributes; if (m.geometry.attributes.day !== now.day) m.geometry.setAttribute('day', now.day); }      // the daylight comes as a new list each time
      }
    },
  };
  return api;
}
