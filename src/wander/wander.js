// Wander 本人：載入模型，坐、站、走、眨眼、看人。
// Wander: stands, sits, walks, breathes, looks at whoever comes near with moving eyes, and keeps his long hair extension beside him.
import { readModel } from '../model.js';
import { resize, sized, createKnees } from '../shape.js';
import { buildFigure } from '../people/figure.js';
import { createMotion, MANNER } from '../people/motion.js';
import { createSprings } from '../people/springs.js';
import { createBody, roomIn } from '../people/body.js';
import { dressUp } from '../wardrobe/wearers.js';
import measured from './measures.js';
import recorded from './gestures.js';
import { make } from '../maker/make.js';
import { hairChains } from '../maker/heads.js';
import { createFace } from '../face/face.js';
import { versionOf } from '../maker/version.js';
import person from './person.js';

// 身高的比例，1 是模型原本的大小。
export const TALL = 1;                                         // he is modeled at his real size: 167 cm and the soles of his shoes
const hair = names => names.map(n => ({ names: [n], stiff: 10, drag: 0.16, fall: 0, sway: 0.3, limit: 0.2, hair: true, ...(/[FB]$/.test(n) && { side: 0.05 }) }));

// Clothes one can sit in anyhow, with a knee up. In anything else, like a skirt from the closet, the knees stay together.
const EASY = new Set(['jacket', 'coat', 'knit', 'pyjamas', 'apron']), easy = w => typeof w === 'string' ? EASY.has(w) : ['bottom', 'top', 'outer'].every(s => !w?.[s] || EASY.has(w[s]));

// world: what stands in the house, or nothing: the extension lies on furniture and hangs over the backs of chairs.
export async function createWander(ground = () => 0, calm = 1, { shape = null, world = { blocks: [] } } = {}) {
  const tried = versionOf(person) === 'new', base = new URL(tried ? '../wander-new/' : './', import.meta.url).href;
  const data = await readModel(base + 'wander.json'), made = await make('wander', [data], shape), fig = await buildFigure(resize(data, TALL * made.k), base, made.blink ?? { from: 'face.webp', to: 'shut.webp' }), { group } = fig, knees = createKnees(fig), motion = createMotion(fig, ground, sized(made.manner({ ...MANNER, hang: -2.5, seatOut: 0.165, kneeOut: 0.25, lapAlong: 0.66, lapIn: 0, lapTurn: 22 }), made.k)), closet = dressUp(fig, 'wander', 'jacket', made.fit, motion, { joins: !tried });      // joins: the shoulders in shoulder.bin fit the first model only
  // Another face, other eyes or another skin tone from the character creator is a picture of its own: that one only blinks.
  const face = made.blink ? null : await (tried ? import('../wander-new/face.js') : Promise.resolve('wander')).then(art => createFace(fig, art)).catch(e => { console.warn('no moving face:', e); return null; });
  let on = null;
  const him = createBody(fig, { hand: measured.hand, gestures: recorded, sits: measured.sits, lies: measured.lying, motion, knees, closet, calm, face, long: 1.1, step: () => 0.55, sleeps: true, gaze: { low: 52 }, blink: { first: 2.5, least: 2.2, more: 3.6 },
    takes(seat) { if (on !== (seat.at ?? seat)) { on = seat.at ?? seat; motion.manner.casual = easy(closet.wears); } seat.drape = drape(seat); } }), me = him.body;
  him.early = () => { if (!him.seat) on = null; };
  // The extension stays behind his back, off the floor, and beside him when he sits or lies.
  const keep = side => (p, i) => {
    const { seat } = him, s = Math.sin(me.facing), c = Math.cos(me.facing), dx = p.x - me.x, dz = p.z - me.z; let x = dx * c - dz * s, z = dx * s + dz * c;
    const k = seat ? motion.state.k : 0, on = seat ? seat.y + seat.h : 0;
    if (k > 0.5) {
      const d = seat.drape;
      if (seat.pose === 'lie') { p.y = Math.max(p.y, on + 0.03); x = Math.max(x, 0.16 + 0.05 * i); }
      else if (d.over) {                             // a chair: over the top of its back, then down behind it
        z = Math.max(-0.19 - 0.17 * (i + 1), -d.rear - 0.07); x = Math.min(0.14, Math.max(x, -0.02)); if (z > -d.rear - 0.03) p.y = Math.max(p.y, d.top + 0.05);
      } else { z = i ? Math.max(z, -d.front + 0.05) : Math.min(-0.15, Math.max(z, -d.front + 0.03)); x = Math.max(x, i ? 0.3 + 0.07 * i : 0.17); }
      const a = me.x + x * c + z * s, b = me.z - x * s + z * c; if (seat.pose !== 'lie') p.y = Math.max(p.y, under(a, b, on) + 0.035);
    } else { z = Math.min(z, -0.15 - 0.012 * i); p.y = Math.max(p.y, ground(p.x, p.z, me.y) + 0.04); }
    p.x = me.x + x * c + z * s; p.z = me.z - x * s + z * c;
  };
  const springs = createSprings(fig, [...(made.hair ? hairChains(made.hair, fig, { calm, room: roomIn(closet), seat: () => him.seat && { ...him.seat, share: him.share } }) : [...hair(['hairF', 'hairB', 'hairL', 'hairR']), { names: ['ahoge'], hair: true, whole: true, stiff: 14, drag: 0.12, fall: 0, sway: 1.2 * calm, limit: 0.45 }]), { names: ['charm'], stiff: 0.6, drag: 0.06, fall: 9, limit: 0.9, sway: 0 },
    { names: [0, 1, 2, 3, 4].map(i => 'extA' + i), stiff: 1.6, drag: 0.15, fall: 1.7, limit: 0.95, sway: 0.7 * calm, keep: keep(1) }, { names: [0, 1, 2, 3].map(i => 'extB' + i), stiff: 1.9, drag: 0.17, fall: 1.6, limit: 0.95, sway: 0.9 * calm, keep: keep(1) }]);
  springs.guard = motion.guard;

  him.springs = springs;

  // How the extension can lie at this seat: beside him where the seat goes on, otherwise over the chair's back.
  const items = () => world.blocks.filter(b => b.kind === 'item'), inside = (b, x, z) => x > b.x0 && x < b.x1 && z > b.z0 && z < b.z1;
  const under = (x, z, on) => items().reduce((y, b) => inside(b, x, z) && b.y1 < on + 0.2 && b.y1 > y ? b.y1 : y, ground(x, z, on - 0.3));
  const drapes = new Map(), drape = seat => {
    const key = seat.at ?? seat; if (!drapes.has(key)) {
      const sn = Math.sin(seat.facing), c = Math.cos(seat.facing), top0 = seat.y + seat.h, at = (x, z) => [seat.x + x * c + z * sn, seat.z - x * sn + z * c], back = z => items().find(b => inside(b, ...at(0, z)) && b.y1 > top0 + 0.25 && b.y0 < top0 + 0.5);
      let front = 0.6, rear = 0, top = 0; for (let z = 0.1; z < 0.8; z += 0.02) { const b = back(-z); if (b) { if (!rear) front = z; rear = z; top = Math.max(top, b.y1); } else if (rear) break; }
      const beside = items().some(b => inside(b, ...at(0.45, 0)) && Math.abs(b.y1 - top0) < 0.12), wall = rear && ground.wall?.(...at(0, -rear - 0.12), top0);
      drapes.set(key, { over: !!rear && !beside && !wall, front, rear, top });
    }
    return drapes.get(key);
  };
  // How much work he is: high moves everything, medium too, low stops the hair, the extension and the charm and drops the ink line.
  function detail(level) { him.level = level; springs.only(level === 'low' ? () => false : null); group.getObjectByName('ink').visible = level !== 'low'; closet.detail(level); face?.detail(level); }
  return Object.assign(him, fig, { face, tall: made.k, closet, wear: closet.wear, knees, detail });
}
