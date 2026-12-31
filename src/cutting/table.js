// 砧板上看得到的一切：剩下的菜、正在切的那一片、倒下的切片、刀。動作都由 cut.js 決定，這裏只負責畫。
// Everything one sees on the board. What happens is decided in cut.js; this only shows it.
//   const t = createTable({ laid, fresh }); t.lay(cutting); t.touched(); t.fell(b); t.show(dt); t.clear()
//   t.held: somebody wants the knife in hand; without that, and once all is cut, it lies down. t.down: how far it lies, 0 to 1. t.come(at): where a fresh vegetable is on its way to the board, metres from its place, and how big; null once it lies there
//   laid: called when the knife has been put down. fresh(mesh): called for every new piece, to get its light. clear: nothing but the knife lies there
import * as THREE from 'three';
import { clamp, mix, smooth } from '../maths.js';
import { piece } from './shapes.js';
import { pose } from './cut.js';
import { vegetable, mesh, greens, board, knife } from './look.js';

// 可以改：LYING 刀放下來時躺在哪裏（從砧板中間量，公尺；turn 是斜幾度；over 是移過去時舉多高）；PICK 拿起或放下要幾秒；FADE 換一份菜時，舊的幾秒淡掉；QUICK 走開時放下刀要幾秒；LEFT 切到一半離開時，刀口還留著多開（1 是刀在裏面時那麼開）。
export const LYING = { x: -0.040, z: -0.105, turn: 4, over: 0.095 }; const PICK = 0.55, FADE = 0.35, LEFT = 0.38, QUICK = 0.2;

export function createTable({ laid = () => {}, fresh = m => m } = {}) {
  const group = new THREE.Group(), work = new THREE.Group(), tool = knife(), lying = new THREE.Quaternion(), place = new THREE.Vector3(), up = new THREE.Quaternion(), X = new THREE.Vector3(1, 0, 0), Y = new THREE.Vector3(0, 1, 0);
  const wood = board(); group.add(wood, work); work.add(tool); let cut = null, all = null, mats = [], going = [], rests = [], open = null, ready = null, pieces = [], down = 1, x = NaN, q = -1, wide = 0;
  const drop = m => { m.parent?.remove(m); m.geometry.dispose(); }, count = v => v.points ?? 48;
  const rest = (i, to, open) => { const v = cut.vegs[i]; return fresh(mesh(piece(v, v.a, to, { rings: v.points ? 32 : 52, n: count(v), endA: 0, endB: open ? 1 : 0 }), mats[i])); };
  // A slice; at the round ends of a vegetable it needs more points.
  const part = (i, x0, x1, low = 0) => { const v = cut.vegs[i], endA = x0 > v.a + 1e-6 ? 1 : 0, endB = x1 < v.b - 1e-6 ? 1 : 0; return fresh(mesh(piece(v, x0, x1, { rings: endA && endB ? 3 : 10, n: count(v), endA, endB, from: [x1, low, 0] }), mats[i])); };
  const build = (i, x0, x1) => ({ i, x0, x1, left: rest(i, x0, true), right: part(i, x0, x1) }), forget = r => { if (r) { drop(r.left); drop(r.right); } };
  // The place on the board where the knife will lie, seen from the work, which is turned on the board: behind everything, the edge away from you, resting on the blade and the handle.
  function spot() { const { tip, lift } = tool.userData; lying.setFromEuler(new THREE.Euler(0, Math.PI / 2 + LYING.turn * Math.PI / 180 - work.rotation.y, Math.PI / 2, 'YXZ')).multiply(up.setFromAxisAngle(Y, tip)); place.set(LYING.x, lift + 0.0002, LYING.z).sub(work.position).applyAxisAngle(Y, -work.rotation.y); }
  // The next cut is built while the knife goes up, so that nothing has to be built at the moment it goes in.
  function prepare() { if (cut.last || cut.at === 'inside' || cut.at === 'giving' || cut.deepest < cut.meet || ready && ready.x0 === cut.to && ready.x1 === cut.end) return; forget(ready); ready = build(cut.veg, cut.to, cut.end); }
  // What lay here before a fresh vegetable came fades away.
  function fade(dt) { for (const g of [...going]) { g.left -= dt; for (const m of g.mats) { m.transparent = true; m.opacity = clamp(g.left / FADE); m.depthWrite = g.left > FADE / 2; } if (g.left <= 0) { away(g.all, g.mats); going.splice(going.indexOf(g), 1); } } return going.length > 0; }
  function away(all, mats) { all.traverse(o => o.isMesh && o.geometry.dispose()); all.removeFromParent(); for (const m of mats) { m.userData.off?.(); m.dispose(); } }
  return {
    group, work, tool, held: false, quick: false, get all() { return all; }, get down() { return down; }, upright: up,
    pieces: () => pieces, wood,
    // Somebody takes the slices away, for the pot, so many of them, or lets go of them again. The green end of a carrot stays.
    give(n = Infinity) { const out = pieces.filter(({ b }) => !(b.last && cut.vegs[b.veg].kind === 'carrot')); pieces = pieces.filter(p => !out.includes(p)); if (n < out.length) pieces.push(...out.splice(n)); return out.map(({ b, m }) => ({ b, mesh: m, veg: cut.vegs[b.veg] })); },
    back(list) { pieces.push(...list.map(({ b, mesh: m }) => ({ b, m, home: 0, was: m.position.clone() }))); },
    // Nothing but the knife, lying behind on the board.
    clear() { spot(); if (all) { forget(ready); away(all, mats); } cut = all = open = ready = null; mats = []; pieces = []; down = 1; tool.quaternion.copy(lying); tool.position.copy(place); },
    come(at) { if (!all) return; all.visible = !!at?.seen || !at; all.position.set(...at?.by ?? [0, 0, 0]); all.scale.setScalar(at?.size ?? 1); },
    // A fresh vegetable, instead of everything that lay here.
    lay(cutting) {
      spot(); if (all) { forget(ready); going.push({ all, mats, left: FADE }); }
      cut = cutting; all = new THREE.Group(); work.add(all); mats = cut.vegs.map(vegetable); rests = cut.vegs.map((v, i) => { const m = rest(i, v.b, false); all.add(m); if (v.kind === 'carrot') { const top = greens(v); top.children.forEach(fresh); all.add(top); } return m; }); open = ready = null; pieces = []; x = NaN;
    },
    // The knife goes in: the vegetable becomes two, still side by side.
    touched() { const { veg, x0, x1 } = cut.open; if (!ready || ready.x0 !== x0 || ready.x1 !== x1) { forget(ready); ready = build(veg, x0, x1); } if (open) drop(open.right); drop(rests[veg]); open = ready; ready = null; rests[veg] = open.left; all.add(open.left, open.right); },
    fell(b) {
      let m; if (open && !b.last) { m = open.right; open = null; } else { drop(rests[b.veg]); rests[b.veg] = null; m = part(b.veg, b.x0, b.x1); }
      m.geometry.translate(0, -b.low, 0); all.add(m); pieces.push({ b, m });
    },
    show(dt) {
      let moves = fade(dt); if (!cut) return moves; prepare();
      // the blade opens the cut a little; when the knife is taken out half way, some of it stays open
      const inside = cut.at === 'inside' || cut.at === 'giving', gap = !open ? 0 : inside ? Math.max(LEFT * smooth(1 - cut.deepest / cut.meet), smooth(1 - cut.q / cut.meet)) : LEFT * smooth(1 - cut.deepest / cut.meet);
      wide = open ? wide + (gap - wide) * (1 - Math.exp(-dt / 0.03)) : 0; if (Math.abs(gap - wide) < 1e-3) wide = gap; else moves = true;
      if (open) { open.right.position.set(open.x1 + 0.0011 * wide, 0, 0); open.right.rotation.z = -0.045 * wide; mats[open.i].userData.soft.value.set(open.x0, cut.dent(), 0.012); }
      for (const p of pieces) { const { b, m } = p, w = cut.where(b); m.position.set(b.x1 + 0.0011 + w.push, w.y + 0.0003, b.aside * w.k); m.rotation.set(0, b.twist * w.k, -Math.max(0.045 * (1 - w.k), w.turn), 'YXZ'); if (p.home < 1) { p.home = Math.min(1, p.home + dt / 0.25); m.position.lerp(p.was, 1 - smooth(p.home)); moves = true; } if (cut.time - b.born < b.falls + 0.5) moves = true; }
      if (cut.shove !== cut.pushed) moves = true;
      // the knife: in use, or lying behind once everything is cut
      const lies = !this.held || cut.at === 'done' && cut.time - (cut.slices.at(-1)?.born ?? 0) > 0.6; if (lies ? down < 1 : down > 0) { down = clamp(down + (lies ? dt : -dt) / (lies && this.quick ? QUICK : PICK)); moves = true; if (down === 1) laid(); }
      const p = pose(cut.q), k = smooth(down); up.setFromAxisAngle(X, -p.steep); tool.quaternion.copy(up).slerp(lying, k); tool.position.set(mix(cut.x + 0.0012, place.x, k), mix(p.up, place.y, k) + LYING.over * Math.sin(Math.PI * k), mix(p.slide, place.z, k)); if (cut.x !== x || cut.q !== q) moves = true; x = cut.x; q = cut.q;
      return moves;
    },
  };
}
