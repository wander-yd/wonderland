// 一位角色的新舊模型：先看舊的，喜歡新的再換過去。
// Which model of somebody stands in the house, for as long as there are two. The first of `versions` in their person.js is the one everybody gets; another one is only shown to who chose it in the menu (外形 > 我的造型).
//   versionOf('wander')      its id, or null for somebody with only one model
import { read, write } from '../kept.js';

export const versionOf = (person, store) => { const all = person?.versions; if (!all) return null; const v = read('version:' + person.id, store); return all.some(([id]) => id === v) ? v : all[0][0]; };
export const chooseVersion = (person, id, store) => write('version:' + person.id, id === person.versions[0][0] ? null : id, store);
