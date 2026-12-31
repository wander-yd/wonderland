// 姿勢卡片上的小火柴人。
// A small drawing of a pose, for the cards in the menu. Made from the pose itself, so nothing has to be stored for it.
import * as THREE from 'three';
const SVG = 'http://www.w3.org/2000/svg', LINES = { person: [['hips', 'chest', 'neck'], ...['R', 'L'].flatMap(s => [['upperLeg' + s, 'lowerLeg' + s, 'foot' + s, 'toe' + s], ['upperArm' + s, 'lowerArm' + s, 'hand' + s]])], lumo: [['tail5', 'tail4', 'tail3', 'tail2', 'tail1', 'hips', 'chest', 'neck', 'head']] };

// The lines have the colour of the text around them.
// body: person.js or lumo.js in the pose. from: which way it is seen, in radians. holds: 'book' or 'cup'.
export function drawPose(body, from = 0.45, holds = '') {
  const lumo = !body.P.upperArmL, c = Math.cos(from), s = Math.sin(from), flat = p => [p.x * c - p.z * s, -p.y, p.x * s + p.z * c], at = n => flat(body.P[n]), size = lumo ? 0.35 : body.at.head.y * 1.13, lines = LINES[lumo ? 'lumo' : 'person'].map(l => l.map(at));
  if (lumo) for (const n of ['foreR', 'hindR', 'foreL', 'hindL']) lines.push([at(n), flat(body.point(n))]);
  const top = lumo ? flat(body.point('head')) : flat(new THREE.Vector3(0, 0.09 * size, 0.01).applyQuaternion(body.W.head).add(body.P.head)), all = [...lines.flat(), top], x = all.map(p => p[0]), y = all.map(p => p[1]), X = [Math.min(...x), Math.max(...x)], Y = [Math.min(...y), Math.max(...y)], w = Math.max(X[1] - X[0] + size * 0.24, (Y[1] - Y[0] + size * 0.24) * 0.8, size * 0.7), h = w / 0.8;
  const make = (tag, set) => { const e = document.createElementNS(SVG, tag); for (const k in set) e.setAttribute(k, set[k]); return e; }, n = v => v.toFixed(4);
  const svg = make('svg', { viewBox: `${n((X[0] + X[1] - w) / 2)} ${n((Y[0] + Y[1] - h) / 2)} ${n(w)} ${n(h)}`, 'aria-hidden': 'true' }), middle = lines.flat().reduce((a, p) => a + p[2], 0) / lines.flat().length;
  // The far side is paler, and drawn first.
  for (const l of lines.map(l => [l, l.reduce((a, p) => a + p[2], 0) / l.length]).sort((a, b) => a[1] - b[1])) svg.append(make('path', { d: 'M' + l[0].map(p => n(p[0]) + ' ' + n(p[1])).join('L'), fill: 'none', stroke: 'currentColor', opacity: l[1] < middle - 0.02 * size ? 0.55 : 1, 'stroke-width': n(size * 0.06), 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }));
  // A book or a cup in the hands.
  if (holds) { const [r, l] = [at('handR'), at('handL')], x = (r[0] + l[0]) / 2, y = (r[1] + l[1]) / 2, w = size * 0.1; svg.append(make('path', { d: holds === 'cup' ? `M${n(x - w / 2)} ${n(y - w * 0.7)}h${n(w)}v${n(w)}h${n(-w)}z` : `M${n(x)} ${n(y)}l${n(-w)} ${n(-w * 0.35)}v${n(-w)}l${n(w)} ${n(w * 0.35)}l${n(w)} ${n(-w * 0.35)}v${n(w)}z`, fill: 'var(--tint)', stroke: 'none' })); }
  svg.append(make('circle', { cx: n(top[0]), cy: n(top[1]), r: n(size * (lumo ? 0.13 : 0.078)), fill: 'currentColor' })); return svg;
}

// The arms alone, larger, with the rest of the figure pale. sides: 'L', 'R' or 'LR', the arms that are drawn strongly.
export function drawArms(body, sides, from = 0.35) {
  const c = Math.cos(from), s = Math.sin(from), H = body.at.head.y, at = n => [body.P[n].x * c - body.P[n].z * s, -body.P[n].y], f = v => v.toFixed(3);
  const make = (tag, set) => { const e = document.createElementNS('http://www.w3.org/2000/svg', tag); for (const k in set) e.setAttribute(k, set[k]); return e; };
  const line = (names, opacity = 1) => make('path', { d: 'M' + names.map(n => at(n).map(f).join(' ')).join('L'), fill: 'none', stroke: 'currentColor', opacity, 'stroke-width': f(H * 0.062), 'stroke-linecap': 'round', 'stroke-linejoin': 'round' });
  const svg = make('svg', { viewBox: [-H * 0.42, -H * 1.38, H * 0.84, H * 0.86].map(f).join(' '), 'aria-hidden': 'true' }), top = at('head');
  svg.append(line(['hips', 'chest', 'neck'], 0.35), line(['upperLegR', 'lowerLegR'], 0.35), line(['upperLegL', 'lowerLegL'], 0.35), make('circle', { cx: f(top[0]), cy: f(top[1] - H * 0.07), r: f(H * 0.088), fill: 'currentColor', opacity: 0.35 }));
  for (const j of 'RL') svg.append(line(['upperArm' + j, 'lowerArm' + j, 'hand' + j], sides.includes(j) ? 1 : 0.35));
  return svg;
}

// The head alone, seen from the front, with eyes and nose so that which way it turns and tips can be told. The shoulders are pale.
export function drawHead(body) {
  const H = body.at.head.y, f = v => v.toFixed(3), flat = p => [p.x, -p.y];
  const make = (tag, set) => { const e = document.createElementNS(SVG, tag); for (const k in set) e.setAttribute(k, set[k]); return e; };
  const on = (x, y, z) => flat(new THREE.Vector3(x, y, z).multiplyScalar(H).applyQuaternion(body.W.head).add(body.P.head));
  const line = (points, width, opacity = 1) => make('path', { d: 'M' + points.map(p => p.map(f).join(' ')).join('L'), fill: 'none', stroke: 'currentColor', opacity, 'stroke-width': f(H * width), 'stroke-linecap': 'round', 'stroke-linejoin': 'round' });
  const middle = on(0, 0.075, 0), svg = make('svg', { viewBox: [-H * 0.17, -H * 1.21, H * 0.34, H * 0.34].map(f).join(' '), 'aria-hidden': 'true' });
  svg.append(line(['upperArmR', 'neck', 'upperArmL'].map(n => flat(body.P[n])), 0.022, 0.35), line([flat(body.P.neck), flat(body.P.head)], 0.022, 0.35),
    make('circle', { cx: f(middle[0]), cy: f(middle[1]), r: f(H * 0.085), fill: 'none', stroke: 'currentColor', 'stroke-width': f(H * 0.014) }),
    line([on(-0.045, 0.085, 0.07), on(-0.018, 0.085, 0.078)], 0.018), line([on(0.018, 0.085, 0.078), on(0.045, 0.085, 0.07)], 0.018),
    line([on(0, 0.075, 0.082), on(0, 0.045, 0.105)], 0.014), line([on(-0.02, 0.02, 0.07), on(0.02, 0.02, 0.07)], 0.012));
  return svg;
}
