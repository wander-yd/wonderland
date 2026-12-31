// 會動的零件：馬桶蓋、水龍頭把手、塞子。它們的光和屋子一起算好，轉動時不用重算。
// Pieces of the house that move: lids, handles, plugs. Their corners are part of the house's own lists, with its baked light, so they follow every lamp, the
// daylight and the everyday colours for nothing; only their triangles are drawn apart, turned round a hinge.
// A piece in the place it was built in is drawn with the house again, so that a house full of cupboard doors costs no more than one without.
//
//   const moving = createMoving([{ moves, group }, ...])    moves: from Shapes.moving(). group: the drawn shapes they belong to (drawShapes)
//   moving.get(id)                { turn(x, y, z), shift(x, y, z), size(x, y, z), show(on) }
//   moving.go(id, { turn, shift, size }, seconds)      moves there softly. size: [1, 1, 1], stretched from the hinge
//   moving.add(sets), moving.drop(id)     more of them, later; and away with one whose shapes are gone
//   moving.step(dt, p)            p: where you are. What is far away or on another floor is not drawn.
import * as THREE from 'three';
import { smooth } from './maths.js';

const FAR = 7, WIDE = 40;                                           // metres: a brass handle is a dot from there, a cupboard door is not

export function createMoving(sets) {
  const all = new Map(), going = new Map(), hosts = new Map();      // hosts: the meshes of the house that have pieces, with those pieces
  // home: whether the house draws it. The triangles of all pieces stand behind the house's own; those of a piece that is drawn apart shrink to a point there.
  // The decorations give a mesh another list of triangles (src/festive/hang.js), so each list gets its own copy with the pieces behind it.
  const put = (o, { geometry: { index: mine }, userData: { from } }, a, at) => { if (o.home) a.set(mine.array, at + from); else a.fill(mine.array[0], at + from, at + from + mine.count); };
  function host(house, { list, grown }) {
    const g = house.geometry, was = g.index; let now = grown.get(was);
    if (!now) { let n = 0; for (const m of list) { m.userData.from = n; n += m.geometry.index.count; } const a = new (g.attributes.position.count > 65535 ? Uint32Array : Uint16Array)(was.count + n); a.set(was.array); now = new THREE.BufferAttribute(a, 1); now.setUsage(THREE.DynamicDrawUsage); now.at = was.count; grown.set(was, now).set(now, now); }
    for (const m of list) put(m.userData.piece, m, now.array, now.at); g.userData.whole = now.array.slice(); for (const m of list) g.userData.whole.set(m.geometry.index.array, now.at + m.userData.from);
    now.clearUpdateRanges(); now.needsUpdate = true; if (now !== was) g.setIndex(now); hosts.get(house).now = now;
  }
  // More pieces, for shapes that are drawn later than the house.
  function add(sets) {
    for (const { moves, group } of sets) for (const { id, hinge, parts } of moves) {
      const pivot = new THREE.Group(), inner = new THREE.Group(), mine = []; pivot.position.set(...hinge); inner.position.set(...hinge).negate(); pivot.add(inner);
      for (const { mat, idx } of parts) {
        const house = group.children.find(m => m.name === mat), g = new THREE.BufferGeometry(), box = new THREE.Box3(), v = new THREE.Vector3(), { position } = house.geometry.attributes;
        for (const [k, a] of Object.entries(house.geometry.attributes)) g.setAttribute(k, a); g.setIndex(idx); for (const i of idx) box.expandByPoint(v.fromBufferAttribute(position, i)); g.boundingBox = box; g.boundingSphere = box.getBoundingSphere(new THREE.Sphere());
        const m = new THREE.Mesh(g, house.material); m.name = mat; m.renderOrder = house.renderOrder; m.userData.of = house; if (!hosts.has(house)) hosts.set(house, { list: [], grown: new Map() }); hosts.get(house).list.push(m); inner.add(m); mine.push(m);
      }
      for (const q of [pivot, inner, ...mine]) { q.matrixAutoUpdate = false; q.updateMatrix(); }      // nothing to work out while it lies still
      group.parent.add(pivot); pivot.name = id; all.set(id, { pivot, hinge, parts: mine, far: mine.some(m => m.geometry.boundingBox.getSize(new THREE.Vector3()).length() > 0.3) ? WIDE : FAR, on: true, home: true, at: { turn: [0, 0, 0], shift: [0, 0, 0], size: [1, 1, 1] } });
    }
    for (const o of all.values()) for (const m of o.parts) m.userData.piece = o; for (const [house, h] of hosts) host(house, h);
  }
  // A piece of shapes that are gone.
  function drop(id) {
    const o = all.get(id); if (!o) return; all.delete(id); going.delete(id); o.pivot.removeFromParent();
    for (const m of o.parts) { const h = hosts.get(m.userData.of); if (!h) continue; h.list.splice(h.list.indexOf(m), 1); if (!h.list.length) hosts.delete(m.userData.of); }
  }
  add(sets);
  const settle = (id, o) => {
    const { turn, shift, size } = o.at, home = o.on && !going.has(id) && ![...turn, ...shift, ...size.map(v => v - 1)].some(v => Math.abs(v) > 1e-5); if (home === o.home) return; o.home = home;
    for (const m of o.parts) { const { index } = m.userData.of.geometry; put(o, m, index.array, index.at); index.addUpdateRange(index.at + m.userData.from, m.geometry.index.count); index.needsUpdate = true; }
  };
  const lay = o => { const { turn: [x, y, z], shift: [a, b, c], size } = o.at; o.pivot.rotation.set(x, y, z); o.pivot.scale.set(...size); o.pivot.position.set(o.hinge[0] + a, o.hinge[1] + b, o.hinge[2] + c); o.pivot.updateMatrix(); o.pivot.matrixWorldNeedsUpdate = true; };
  const api = {
    add, drop, has: id => all.has(id), home: id => all.get(id).home, ids: () => [...all.keys()],
    get(id) { const o = all.get(id); return { turn(...v) { o.at.turn = v; lay(o); }, shift(...v) { o.at.shift = v; lay(o); }, size(...v) { o.at.size = v; lay(o); }, show(on) { o.on = on; } }; },
    // Resolves nothing and holds up nothing: what is asked next goes on from where it is.
    go(id, to, seconds = 0.35, done) { const o = all.get(id); if (!o) return done?.(); going.set(id, { from: structuredClone(o.at), to: { ...o.at, ...to }, t: 0, seconds, done }); },
    step(dt, p) {
      for (const [id, g] of going) { const o = all.get(id), k = smooth(g.t = Math.min(1, g.t + dt / g.seconds)); for (const w of ['turn', 'shift', 'size']) o.at[w] = g.from[w].map((v, i) => v + (g.to[w][i] - v) * k); lay(o); if (g.t === 1) { if (going.get(id) === g) going.delete(id); g.done?.(); } }
      for (const [house, h] of hosts) if (house.geometry.index !== h.now) host(house, h);
      for (const [id, o] of all) {
        settle(id, o); if (!(o.pivot.visible = o.on && !o.home && Math.abs(o.hinge[1] - p.y) < 3.2 && Math.hypot(o.hinge[0] - p.x, o.hinge[2] - p.z) < o.far)) continue;
        for (const m of o.parts) { const now = m.userData.of.geometry.attributes; if (m.geometry.attributes.day !== now.day) m.geometry.setAttribute('day', now.day); }      // the daylight comes as a new list each time
      }
    },
  };
  return api;
}
