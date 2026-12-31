// 手臂和頭的小圖：新的擺法裏，手臂姿勢和頭姿勢的卡片。
// Drawings for the cards of one part, in the new way of posing (src/pose/page.js): the arms alone, or the head alone.
import * as THREE from 'three';
const SVG = 'http://www.w3.org/2000/svg';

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
