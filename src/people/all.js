// 屋裏住了誰。加一位角色：做一個資料夾，裏面放 person.js，再在這裏加一行。
// Who lives here. Everything that has to know them reads this list, in this order. A new one: a folder with a person.js, and a line here.
// It holds only facts: figures, clothes and pictures are fetched when they are asked for, so tests and pages without a house can use it too.
//
//   id, zh        their name in the code and in the saves, and the one people see
//   make          (ground, calm, { shape, outfit, world }) => a promise of their figure (src/people/body.js), without a house. ground: (x, z, y) => how high the floor is.
//   home          env => a promise of them at home in the house (src/people/home.js)
//   place         the seat downstairs that is theirs, or room: the room upstairs whose look says where they are
import wander from '../wander/person.js';
import lotus from '../lotus/person.js';
import daisy from '../daisy-home/person.js';
import metachan from '../metachan/person.js';

export const PEOPLE = [wander, lotus, daisy, metachan];
export const person = id => PEOPLE.find(p => p.id === id);
