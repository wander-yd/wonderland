// 按身體哪裏就拿到哪裏；畫在人身上的記號。
// Which part of the body is under the pointer, and the marks over the figure. The body itself is the handle: small dots only hint at it.
import * as THREE from 'three';
import { clamp } from '../maths.js';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
export const NAMES = { all: '全身', head: '頭', chest: '上身', hips: '全身', handR: '右手', handL: '左手', elbowR: '右手肘', elbowL: '左手肘', footR: '右腳', footL: '左腳', kneeR: '右膝', kneeL: '左膝' };
// What is taken, which piece of the body it is, from where to where, how thick in metres (for somebody 1.7 m tall), and how easily it wins from its neighbours (small numbers win).
const TUBES = [['head', 'head', 'head', 'top', 0.115, 0.9], ['chest', 'chest', 'chest', 'neck', 0.15, 1.3], ['hips', 'hips', 'hips', 'spine', 0.15, 1.3]];
for (const s of 'LR') TUBES.push(['hand' + s, 'hand' + s, 'hand' + s, 'tip' + s, 0.05, 0.55], ['hand' + s, 'lowerArm' + s, 'lowerArm' + s, 'hand' + s, 0.055, 0.8], ['elbow' + s, 'upperArm' + s, 'upperArm' + s, 'lowerArm' + s, 0.065, 0.95], ['elbow' + s, 'upperArm' + s, 'lowerArm' + s, 'lowerArm' + s, 0.055, 0.62], ['foot' + s, 'foot' + s, 'foot' + s, 'toes' + s, 0.06, 0.65], ['foot' + s, 'lowerLeg' + s, 'lowerLeg' + s, 'foot' + s, 0.065, 0.9], ['knee' + s, 'upperLeg' + s, 'upperLeg' + s, 'lowerLeg' + s, 0.09, 1], ['knee' + s, 'upperLeg' + s, 'lowerLeg' + s, 'lowerLeg' + s, 0.07, 0.7]);
export const HINTS = ['head', 'handR', 'handL', 'hips', 'footR', 'footL'];
// 可以改：按在身體旁邊多近還算按到，畫面上的點。
const NEAR = { mouse: 7, touch: 20 };

// bones: the figure's. tipOf(s): where the fingers of a hand end, in the world. endOf(s): the tip of the middle finger itself. toeWay: { L, R }, the way a foot points, seen from its bones.
// group: the figure in the world, for how large it is there. A figure without toe bones or without a neck is taken all the same.
export function createTouch({ bones, group, lens, size, canvas, tipOf, endOf = tipOf, toeWay }) {
  const at = {}, ray = new THREE.Ray(), a = V(), b = V(), pen = canvas.getContext('2d'), names = [...new Set(TUBES.flatMap(t => [t[2], t[3]]))].filter(n => bones[n]); let scale = 1, wide = 1;
  const px = depth => innerHeight / 2 / Math.tan(lens.fov * Math.PI / 360) / Math.max(0.05, depth), eye = () => lens.position, flat = p => { a.copy(p).project(lens); return { x: (a.x + 1) / 2 * innerWidth, y: (1 - a.y) / 2 * innerHeight }; }, deep = p => a.copy(p).applyMatrix4(lens.matrixWorldInverse).z * -1;
  const local = (n, x, y, z) => V(x, y, z).multiplyScalar(size).applyMatrix4(bones[n].matrixWorld);
  const hintOf = id => id === 'head' ? local('head', 0, 0.255, 0) : id === 'hips' ? local('hips', 0, 0.04, 0.09) : id === 'chest' ? local('chest', 0, 0.08, 0.1) : id.startsWith('hand') ? at[id].clone().lerp(at['tip' + id.at(-1)], 0.42) : id.startsWith('foot') ? at[id].clone().lerp(at['toes' + id.at(-1)], 0.6) : at[id.replace('elbow', 'lowerArm').replace('knee', 'lowerLeg')].clone();
  // Behind some other part of the body, as seen now.
  function hidden(p, own = '') { const far = p.distanceTo(eye()); ray.origin.copy(eye()); ray.direction.subVectors(p, eye()).normalize(); return TUBES.some(([id, , from, to, r]) => { if (own && (id === own || id === own.replace('hand', 'elbow').replace('foot', 'knee'))) return false; const d = Math.sqrt(Math.max(0, ray.distanceSqToSegment(at[from], at[to], a, b))); return d < r * size * wide * 0.82 && a.distanceTo(eye()) < far - 0.07 * size * wide; }); }

  const touch = {
    at, flat, hidden, hintOf, px,
    // Where everything is now. Once a frame, after the figure has moved.
    look() { wide = group.getWorldScale(a).x; for (const n of names) (at[n] ??= V()).setFromMatrixPosition(bones[n].matrixWorld); at.top = local('head', 0, 0.2, 0.01); for (const s of 'LR') { at['tip' + s] = tipOf(s); at['end' + s] = endOf(s); const w = toeWay[s]; at['toes' + s] = bones['toe' + s] ? local('toe' + s, w.x * 0.055, -0.005, w.z * 0.055) : local('foot' + s, w.x * 0.19, -0.05, w.z * 0.19); } },
    // The part under the pointer: { id, bone }, or null. ends: fingertips and toes can be taken by themselves, when they are large enough in the picture.
    pick(x, y, kind = 'mouse', ends = null) {
      const slack = NEAR[kind], v = V(x / innerWidth * 2 - 1, 1 - y / innerHeight * 2, 0.5).unproject(lens); ray.origin.copy(eye()); ray.direction.subVectors(v, eye()).normalize();
      if (ends) { const s = ends.at(-1), hand = ends.startsWith('hand'), p = flat(at[(hand ? 'tip' : 'toes') + s]); if (Math.hypot(p.x - x, p.y - y) < (kind === 'mouse' ? 20 : 30)) return { id: ends, end: true }; }
      const found = TUBES.map(([id, bone, from, to, r, w]) => { const d = Math.sqrt(Math.max(0, ray.distanceSqToSegment(at[from], at[to], a, b))), z = a.distanceTo(eye()), k = r * size * wide; return { id, bone, w, miss: Math.max(0, d - k) * px(z) / slack, z: z - Math.sqrt(Math.max(0, k * k - d * d)) }; }).filter(t => t.miss < 1);
      const front = Math.min(...found.filter(t => !t.miss).map(t => t.z)), dot = id => { const p = HINTS.includes(id) ? flat(hintOf(id)) : null; return p && Math.hypot(p.x - x, p.y - y) < slack + 4; };
      const best = found.filter(t => t.z < front + 0.07 * size * wide || dot(t.id) && t.bone === t.id).sort((p, q) => p.w * (0.35 + p.miss) - q.w * (0.35 + q.miss))[0]; return best ? { id: best.id, bone: best.bone, miss: best.miss, z: best.z } : null;
    },
    size() { scale = Math.min(devicePixelRatio, 2); const w = Math.round(innerWidth * scale), h = Math.round(innerHeight * scale); if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; } },
    clear() { pen.setTransform(scale, 0, 0, scale, 0, 0); pen.clearRect(0, 0, innerWidth, innerHeight); },
    // Lights a part up. both: the other side too.
    glow(id, bone, strong, both) {
      for (const [t, piece, from, to, r] of TUBES) for (const other of both && /[LR]$/.test(id) ? [false, true] : [false]) { const swap = n => other && /[LR]$/.test(n) ? n.slice(0, -1) + (n.endsWith('L') ? 'R' : 'L') : n; if (swap(t) !== id) continue; const p = flat(at[from]), q = flat(at[to]), thick = r * size * wide * px(deep(at[from]));
        pen.beginPath(); pen.moveTo(p.x, p.y); pen.lineTo(q.x, q.y); pen.lineCap = 'round'; pen.lineWidth = thick * 2.1; pen.strokeStyle = `rgba(255,190,150,${strong ? 0.38 : 0.2})`; pen.stroke(); }
    },
    dot(p, { r = 6, full = true, held = false, alpha = 1, colour = '#fff' } = {}) { pen.globalAlpha = alpha; pen.beginPath(); pen.arc(p.x, p.y, r, 0, 7); pen.shadowColor = 'rgba(0,0,0,.45)'; pen.shadowBlur = 5; if (full) { pen.fillStyle = held ? '#b5532f' : colour; pen.fill(); } pen.shadowBlur = full ? 0 : 3; pen.lineWidth = 2; pen.strokeStyle = held ? '#fff' : full ? 'rgba(90,50,34,.75)' : '#fff'; pen.stroke(); pen.shadowBlur = 0; pen.globalAlpha = 1; },
    // Round what is chosen. seen: false behind something else.
    // Two linked rings: a hand that stays where it lies.
    link(p) { pen.shadowColor = 'rgba(0,0,0,.5)'; pen.shadowBlur = 4; for (const [width, colour] of [[5, '#2b2723'], [2.5, '#ffd0b0']]) { pen.lineWidth = width; pen.strokeStyle = colour; for (const dx of [-4.5, 4.5]) { pen.beginPath(); pen.arc(p.x + dx, p.y - 18, 7, 0, 7); pen.stroke(); } } pen.shadowBlur = 0; },
    ring(p, seen = true) { pen.globalAlpha = seen ? 1 : 0.75; pen.beginPath(); pen.arc(p.x, p.y, 13, 0, 7); pen.shadowColor = 'rgba(0,0,0,.4)'; pen.shadowBlur = 4; pen.lineWidth = 5; pen.strokeStyle = '#fff'; if (!seen) pen.setLineDash([5, 5]); pen.stroke(); pen.shadowBlur = 0; pen.lineWidth = 2.4; pen.strokeStyle = '#b5532f'; pen.stroke(); pen.setLineDash([]); pen.globalAlpha = 1; },
    // A name over a place. Where there is no room above it goes beside it, away from the middle, so that it never covers what it names.
    tag(p, text, colour = 'rgba(36,31,27,.86)') {
      pen.font = '700 14px system-ui, "Noto Sans TC", sans-serif'; const w = pen.measureText(text).width + 20, high = p.y > 100, way = p.x < innerWidth / 2 ? -1 : 1, room = way < 0 ? p.x > w + 52 : innerWidth - p.x > w + 52, x = clamp(high ? p.x - w / 2 : p.x + (room ? way : -way) * (44 + w / 2) - w / 2, 8, innerWidth - w - 8), y = high ? p.y - 66 : Math.max(8, p.y - 13);
      pen.beginPath(); pen.roundRect(x, y, w, 26, 13); pen.fillStyle = colour; pen.fill(); pen.fillStyle = '#fff'; pen.textBaseline = 'middle'; pen.fillText(text, x + 10, y + 14);
    },
  };
  return touch;
}
