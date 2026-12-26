// 房間的佈置怎麼選、怎麼記住、怎麼載入。每個房間的 styles.js 都用它。
// What every room with more than one look has in common. A room's styles.js says which looks there are, where its sign hangs and where you stand when you come in.
import { read, write } from './kept.js';

// name: what the choice is kept under (kept.js). styles: [{ id, zh }], the first one is what you get until you choose. at: the address of the styles.js, whose folder has pictures/<id>.webp.
export const createLooks = (name, styles, at) => ({
  chosen: store => { const v = read(name, store); return styles.some(s => s.id === v) ? v : styles[0].id; },
  choose: (id, store) => { write(name, id, store); },
  picture: id => new URL(`./pictures/${id}.webp`, at).href,
});
// A look, with its baked light. dim: the light without its lamps, fetched when they go out.
export const withLight = (room, light, dark) => id => Promise.all([room(id), light(id)]).then(([its, light]) => ({ ...its, light, dim: () => dark(id) }));
