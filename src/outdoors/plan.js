// 小地圖在屋外的樣子：小路、小溪、水潭、池塘和高地。
// The small plan in the corner while you are outside, drawn once from the same lines as the ground. src/map.js puts you and the others on it.
//   outsidePlan(land, canvas, pad, k) = { picture, at(x, z), holds(x, z) }    picture: a canvas as large as the plan of the house. at: a place in the units of that plan. holds: whether it is outside the house
import { BOUNDS, POOL, POND, WIDE, CROSSINGS, PLACES } from './map.js';
import { near } from './land.js';
import { SIZE } from '../layout.js';

// 可以改：每樣東西在小地圖上的顏色。
const SNOW = { wood: '#dfe7ee', high: '#c3cfdb', path: '#a9937c' }, INK = { wood: '#c9d5c6', high: '#b3c1b3', path: '#fbf6ea', water: '#6fa3bf', house: '#7a5540', bridge: '#6b4a35' };
export function outsidePlan(land, canvas, pad, k, snowy = false) {
  const ink = snowy ? { ...INK, ...SNOW } : INK;
  const picture = document.createElement('canvas'), g = picture.getContext('2d'); picture.width = canvas.width; picture.height = canvas.height; const w = canvas.width / k - pad * 2, h = canvas.height / k - pad * 2;
  const [x0, z0, x1, z1] = BOUNDS, s = 0.9 * h / (z1 - z0), ox = w / 2 - s * (x0 + x1) / 2, oz = h / 2 - s * (z0 + z1) / 2, at = (x, z) => [ox + x * s, oz + z * s];
  g.scale(k, k); g.translate(pad, pad); g.beginPath(); g.rect(0, 0, w, h); g.clip(); g.fillStyle = ink.wood; g.fillRect(0, 0, w, h);
  g.fillStyle = ink.high; for (let x = 0; x < w; x += 0.5) for (let z = 0; z < h; z += 0.5) if (land.raw((x + 0.25 - ox) / s, (z + 0.25 - oz) / s) > 1.6) g.fillRect(x, z, 0.52, 0.52);
  const line = (list, wide, ink) => { g.lineWidth = wide; g.strokeStyle = ink; g.lineCap = g.lineJoin = 'round'; g.beginPath(); list.forEach((p, i) => g[i ? 'lineTo' : 'moveTo'](...at(p[0], p[1]))); g.stroke(); };
  for (const p of Object.values(land.ways)) line(p, 2.6, ink.path); for (const p of [land.brook, land.top, land.out]) line(p, WIDE * 2 * s * 0.8, ink.water);
  g.fillStyle = ink.water; for (const [x, z, a, b] of [POOL, POND]) { g.beginPath(); g.ellipse(...at(x, z), a * s, b * s, 0, 0, 7); g.fill(); }
  g.fillStyle = ink.bridge; for (const c of CROSSINGS) if (!c.jump) { const n = near(land.ways[c.path], ...c.at), l = 1.7 * s; const [x, z] = at(...c.at); g.lineWidth = 2.8; g.strokeStyle = ink.bridge; g.lineCap = 'butt'; g.beginPath(); g.moveTo(x - n.dx * l, z - n.dz * l); g.lineTo(x + n.dx * l, z + n.dz * l); g.stroke(); }
  g.fillStyle = ink.bridge; for (const [x, z] of PLACES.seats) { const [a, b] = at(x, z); g.fillRect(a - 2.4, b - 1, 4.8, 2); }      // the benches
  g.fillStyle = ink.house; g.fillRect(...at(0, 0), SIZE.w * s, SIZE.d * s);
  return { picture, at, holds: (x, z) => !(x > 0 && x < SIZE.w && z > 0 && z < SIZE.d) };
}
