// 唱片機：放唱片、停下來。
// The record player. Which song lies on it is chosen on the sound page of the menu; one song after the other plays until somebody stops it (src/hearing/music.js).
import { within, FAR } from '../reach.js';
import { RECORD } from '../hearing/record-player.js';

const { hand, box, floor } = RECORD, beside = ({ body, rest }) => !rest.seat && Math.abs(body.y - floor) < 0.5;
export default ({ music }) => ({
  id: 'record', icon: 'record', text: () => music.on ? '停下唱片' : '放唱片', use: () => music.toggle(), hand: () => hand, reset: () => music.stop(),
  near: who => beside(who) && Math.hypot(who.body.x - hand[0], who.body.z - hand[2]) < 1.15 ? [{ it: 'record', at: hand }] : [],
  spots: who => beside(who) && within(who.body, hand, FAR.lamp) ? [{ id: 'record', it: 'record', box }] : [],
});
