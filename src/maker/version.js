// 一位角色的新舊模型：先看舊的，喜歡新的再換過去。
// Which model of somebody stands in the house, for as long as there are two. The first of `versions` in their person.js is the one everybody gets; another one is only shown to who chose it in the menu (外形 > 我的造型).
//   versionOf(person)        its id, or null for somebody with only one model
//   tryVersion('daisy')      the new one for this visit, for ?new=daisy in the address. Nothing is kept
import { read, write } from '../kept.js';

const visit = new Set();
export const tryVersion = id => { if (id) visit.add(id); };
export const versionOf = (person, store) => { const all = person?.versions; if (!all) return null; if (visit.has(person.id)) return all.at(-1)[0]; const v = read('version:' + person.id, store); return all.some(([id]) => id === v) ? v : all[0][0]; };
export const chooseVersion = (person, id, store) => { visit.delete(person.id); return write('version:' + person.id, id === person.versions[0][0] ? null : id, store); };
