// 可以換佈置的房間：清單、載入、換佈置，還有把你帶到房間門口。
// The rooms that can change their look. Only the looks in use are loaded.
//
//   const rooms = createRooms({ scene, world, house, drawn, tracer, sharp, wish });
//   await rooms.open(lamps)         builds them the way they were left
//   rooms.wire({ player, camera, rest, veil, quick, dim, dressed, moved })     from here on they can change
//   rooms.list                      { id, at, short, zh, set, sign, room }
//   rooms.change(r, id), rooms.goTo(r), rooms.here, rooms.inside(id), rooms.turning
import { createRoom, hangPicture } from './room/room.js';
import * as lotus from './room/styles.js';
import * as daisy from './daisy/styles.js';
import { hangRibbons } from './daisy/ribbons.js';
import * as metachan from './meta/styles.js';
import { hangRings } from './meta/rings.js';
import * as game from './game/styles.js';
import { hangPlaque } from './game/plaque.js';
import * as bedroom from './bedroom/styles.js';
import { hangCompass } from './bedroom/compass.js';
import { roomAt } from './world.js';

// short is its name in the menu. id is the room in layout.js, set its styles.js, and sign the thing inside the door that changes it. at: its folder.
const ROOMS = [
  { id: 'lotus', at: 'room', short: 'Lotus', zh: 'Lotus 的臥室', set: lotus, sign: hangPicture },
  { id: 'daisy', at: 'daisy', short: 'Daisy', zh: 'Daisy 的臥室', set: daisy, sign: hangRibbons },
  { id: 'reserved', at: 'meta', short: 'Metachan', zh: 'Metachan 的臥室', set: metachan, sign: hangRings },
  { id: 'game', at: 'game', zh: '遊戲室', set: game, sign: hangPlaque },
  { id: 'bedroom', at: 'bedroom', short: 'Wander', zh: 'Wander 的臥室', set: bedroom, sign: hangCompass },
];

// wish: the address of the page, which can ask for a look: ?game=arcade.
export function createRooms({ wish, ...parts }) {
  const list = ROOMS.map(r => ({ ...r })); let lamps = null, w = null, turning = false;
  const load = async (r, id) => { const look = await r.set.load(id); if (!lamps.on('look:' + r.id)) look.unlit = await look.dim().catch(() => null); return look; };
  const by = id => list.find(r => r.id === id), stands = r => roomAt(w.player.x, w.player.y + 0.5, w.player.z).id === r.id;
  function goTo(r) { const { at: [x, y, z], facing } = r.set.DOORWAY, { player, camera, rest } = w; rest.leave(); player.moves.reset(); Object.assign(player, { x, y, z, facing, vx: 0, vz: 0, vy: 0 }); camera.yaw = facing + Math.PI; camera.pitch = 0.12; }
  return {
    list, by, goTo,
    async open(its) {
      lamps = its;
      await Promise.all(list.map(async r => {
        const look = await load(r, wish.get(r.id) ?? r.set.chosen()).catch(() => load(r, r.set.styles[0].id));
        r.room = createRoom({ id: r.id, at: r.at, sign: r.sign, ...parts, dark: !lamps.on('look:' + r.id) }); r.room.wear(look);
      }));
    },
    // veil: the dark that hides the change when you are inside. dim(): how dark it is outside. dressed(r): the new look is up. moved(r, look): whoever lives there has to know. done(): it is over, also when it went wrong.
    wire(its) { w = its; },
    get turning() { return turning; }, get here() { return list.find(stands); }, inside: id => stands(by(id)),
    async change(r, id) {
      if (turning || id === r.room.look.id) return; turning = true; const { player, rest, veil, quick } = w;
      try {
        if (stands(r)) veil.classList.add('on');
        const [look] = await Promise.all([load(r, id), new Promise(k => setTimeout(k, quick ? 60 : veil.classList.contains('on') ? 380 : 0))]);
        if (stands(r)) rest.leave();                                     // the seat may be gone in the next look
        r.room.wear(look); r.room.daylight(w.dim()); w.dressed(r); w.moved(r, look); r.set.choose(id); if (stands(r) && player.blocked(player.x, player.z, player.y)) goTo(r);
      } finally { veil.classList.remove('on'); turning = false; w.done(); }
    },
  };
}
