// 擺姿勢的滑桿背後的角度計算。
// The angles behind the sliders. One turn can be written as different angles: bent 100°, or turned and tilted 180° and bent 80°. So angles read back
// from a turn may be others than the ones that were set, and a slider that went on from those would throw the figure about.
// Therefore the angles that were set are kept, for as long as the joints still are as the sliders left them.
const D = 180 / Math.PI, near = a => a > 180 ? a - 360 : a <= -180 ? a + 360 : a;

// Of the ways to write a turn, the one with the smallest angles, in degrees. e: with the order of its axes.
export function anglesOf(e) { const x = e.x * D, y = e.y * D, z = e.z * D, o = { x: near(180 - x), y: near(y + 180), z: near(z + 180) }, sum = a => Math.abs(a.x) + Math.abs(a.y) + Math.abs(a.z); return sum(o) < sum({ x, y, z }) - 1e-6 ? o : { x, y, z }; }

// q: the turns of all joints. What was kept for a part counts only while the joints it is about have not been moved by anything else.
export function createKept(q) {
  const kept = {}, same = (a, b) => Math.abs(a.dot(b)) > 1 - 1e-10;
  return { get(id) { const k = kept[id]; return k && k.at.every(([n, was]) => same(q[n], was)) ? k.value : null; }, set(id, joints, value) { kept[id] = { value, at: joints.map(n => [n, q[n].clone()]) }; } };
}
