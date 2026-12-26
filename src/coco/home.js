// Coco 在家時：坐在哪裏、光照在身上多亮。
// Coco at home: the seat, and how much of the room's light falls on it. The rest is src/people/home.js.
import { createHome as homeOf } from '../people/home.js';
import person from './person.js';

const { place } = person;
export const createHome = env => homeOf({
  ...person,
  light: { own: [1, 0.97, 0.95], sit: 0.85, stand: 1.2, ahead: 0.1 }, ball: { r: 1.05, up: 0.78, at: [place.x, place.z + 0.2] }, lighter: ['hair', 'shoe'], sees: (room, you) => you.y < 0.6,
}, env);
