// 屋裏住了誰。加一位角色：做一個資料夾，裏面放 person.js，再在這裏加一行。
// Who lives here. Everything that has to know them reads this list, in this order. A new one: a folder with a person.js, and a line here.
// It holds only facts: figures, clothes and pictures are fetched when they are asked for, so tests and pages without a house can use it too.
//
//   id, zh        their name in the code and in the saves, and the one people see
//   make          (ground, calm, { shape, outfit, world }) => a promise of their figure (src/people/body.js), without a house. ground: (x, z, y) => how high the floor is.
//   home          env => a promise of them at home in the house (src/people/home.js)
//   outfit, face  their own clothes, and where the face is in the picture of them
//   habits, den   what they feel like doing on their own, and the room they go to
//   says          the tags that make a line theirs in the conversation, until the player chooses others (src/talk)
//   speaks        the voice that reads their lines aloud, until the player chooses another; without it they are silent (src/voice)
//   measures      what their model measures and is made of (measures.js, explained in usual.js)
//   visits        true: only in the house while somebody plays them (src/maker/newcomers.js), so without home, place and room
//   place         the seat downstairs that is theirs, or room: the room upstairs whose look says where they are
import wander from '../wander/person.js';
import lotus from '../lotus/person.js';
import daisy from '../daisy-home/person.js';
import metachan from '../metachan/person.js';
import coco from '../coco/person.js';
import lumo from '../lumo/person.js';

export const PEOPLE = [wander, lotus, daisy, metachan, coco];
// With Lumo, who is built another way: he has no body, clothes or looks like theirs, but a home, habits, an outfit and a face on the map.
export const EVERYBODY = [...PEOPLE, lumo];
// Those who live in the house, whoever is played.
export const RESIDENTS = PEOPLE.filter(p => !p.visits);
export const person = id => PEOPLE.find(p => p.id === id);
// The picture of them in an outfit; without one in their own.
export const pictureOf = (id, outfit = EVERYBODY.find(p => p.id === id)?.outfit) => new URL(`../wardrobe/pictures/${id}-${outfit}.webp`, import.meta.url).href;
// That picture cut round their face, as [background-size, background-position]; the pictures are 180 by 300.
export const cutOf = f => f ? [100 * 180 / (2 * f.r) + '%', `${100 * (f.x - f.r) / (180 - 2 * f.r)}% ${100 * (f.y - f.r) / (300 - 2 * f.r)}%`] : ['cover', '50% 20%'];
