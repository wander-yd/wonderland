// 一個鍵就坐在地上，再按一次、或走開，就起來。
// Sitting down on the floor wherever you are, with one key; the same again, a jump or a step gets you up. It is one of the poses of the page 坐和躺, the one you used last.
// Turns you a little when there is no room for the legs the way you face. No drawing here.
import { choice } from './kept.js';
import { turn } from './maths.js';

// 可以改：哪些坐法算「坐在地上」，第一個是一開始用的。TURN 是轉身的速度，每秒幾弧度。
export const SITS = ['pose:floor', 'pose:lotus', 'pose:hugging', 'pose:heels'];
const TURN = 7, WAIT = 1.2;                                             // WAIT: seconds it may take to come to a stand first

// wearer: of src/pose/page.js. poses: presets.js. free(): false while your hands or your body are busy. turns(): false while you look through your own eyes, where the view leads. full(): told when there is no room.
export function createFloor({ player, rest, wearer, poses, free = () => true, turns = () => true, full = () => {} }) {
  const last = choice('floor-sit', SITS, SITS[0]); let to = null, left = 0;
  const pose = () => poses.find(p => 'pose:' + p.id === last.now), sits = () => SITS.includes(wearer.worn), quiet = () => player.moves.stance === 'stand' && player.moves.crouch < 0.05 && !player.moves.prone && !player.moves.air && !player.moves.wind && player.speed < 0.3;
  // The way to face that is nearest to yours and has room for all of you.
  function room() { const { x, z, y, facing } = player; for (let i = 0; i < (turns() ? 24 : 1); i++) { const f = facing + (i % 2 ? -1 : 1) * Math.ceil(i / 2) * Math.PI / 12; if (player.moves.lies(x, z, y, f)) return f; } return null; }
  return {
    get on() { return sits() || to !== null; },
    press() {
      if (sits()) { wearer.drop(); return true; } if (to !== null) { to = null; return true; }
      if (rest.seat || player.flight || player.moves.air || !free() || !wearer.body() || !wearer.fits(pose())) return false;
      if (player.moves.stance !== 'stand' && !player.moves.take('stand')) return false;
      to = room(); if (to === null) { full(); return false; } left = WAIT; return true;
    },
    // walks: whether you push to walk. That calls it off, once you have let go of what brought you here.
    step(dt, walks = false) {
      if (sits() && wearer.worn !== last.now) last.choose(wearer.worn); if (to === null) return;
      if ((left -= dt) < 0 || rest.seat || !free() || walks && left < WAIT - 0.4) { to = null; return; }
      const off = turns() ? turn(to - player.facing) : 0, by = Math.max(-TURN * dt, Math.min(TURN * dt, off)); player.facing += by; if (Math.abs(off - by) > 0.01 || !quiet()) return;
      to = null; wearer.wear(last.now, pose());
    },
  };
}
