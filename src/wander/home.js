// Wander 在家時：坐在沙發哪裏、光照在身上多亮。
// Wander at home, while you are someone else: his place on the sofa across from Daisy, in the light of the fire. The rest is src/people/home.js.
import { createHome as homeOf } from '../people/home.js';
import person from './person.js';

const { place: P } = person;
// place: his seat of the house, held for him (createPlace in src/place.js).
export const createHome = ({ place, ...env }) => homeOf({
  ...person,
  light: { own: [1, 0.96, 0.92], keep: 0.2, low: 0.36, gain: 0.72, near: 0.35, sit: 0.85, stand: 1.2, given: true }, ball: { r: 1.1, up: 0.8, at: [P.x, P.z - P.step / 2] }, sees: (room, you) => you.y < 0.6,
  own(h) {
    const { away, drop } = h;
    return {
      sitDown: () => h.her.sit({ ...h.seating({ seat: place.seat }), x: P.x, y: P.y, z: P.z }),
      away(on) { if (!on && h.her.face) h.her.face.feel = null; away(on); },      // an expression you chose is yours, not his
      // A new figure keeps the expression.
      drop(old, next) { if (old.face) { if (next.face) next.face.feel = old.face.feel; old.face.dispose(); } drop(old); },
    };
  },
}, env);
