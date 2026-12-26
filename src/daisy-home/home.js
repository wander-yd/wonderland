// Daisy 在家時：坐在沙發哪裏、光照在身上多亮。
// Daisy at home: her place on the sofa by the fire. The rest is src/people/home.js.
import { createHome as homeOf } from '../people/home.js';
import person from './person.js';

const { place } = person;
export const createHome = env => homeOf({
  ...person,
  light: { own: [1, 0.97, 0.95], sit: 0.85, stand: 1.2, ahead: 0.1 }, ball: { r: 1.05, up: 0.78, at: [place.x, place.z + 0.2] }, lighter: ['hair', 'boots'], sees: (room, you) => you.y < 0.6,
}, env);
