// Lumo 被摸的時候怎麼反應：靠過來、瞇眼、呼嚕、想玩。
// How Lumo answers a hand (src/life/stroke.js). By movement only: he never speaks, and nothing is counted or won.
// Slow strokes settle him, quick ones wake him up to play, and when the hand goes he follows it a little. No drawing here, so the tests can use it.
//
//   const answers = createAnswers(random);
//   answers.step(dt, touch)      touch: null, or { at, n } where the palm is and the way out of him there (points of the room), spot: one of LIKES, speed: metres a second
//   answers.lean                 how far he moves towards the hand, metres        .look: null or the point he turns to        .eyes: 0 shut to 1 open
//   answers.joy, .play           0 to 1                                           .purr: how loud, 0 to 1                    .flick: true for a flick of his gills now
import { clamp, mix } from '../maths.js';

// 可以改：他喜歡被摸哪裏，1 是很喜歡，0 是沒感覺。這些是先猜的，由你決定。
export const LIKES = { top: 1, cheek: 1, chin: 1.2, back: 0.9, belly: 0.5, tail: 0.35, paws: 0.15 };
// 可以改：SLOW 以下算慢慢摸，QUICK 以上算鬧着玩，每秒公尺。CALM 是慢慢摸幾秒後他整個放鬆。
export const SLOW = 0.28, QUICK = 0.5, CALM = 4;
// 可以改：AFTER 是手碰到後幾秒他才靠過來，LEAN 靠多少，FOLLOW 手離開時跟多遠（公尺），WISH 跟多久（秒）。
const AFTER = 0.35, LEAN = 0.016, FOLLOW = 0.14, WISH = 1.5;

// Which spot this is, by the bone that carries it and where it is on him as he was modelled.
export function spotOf(bone, p, n) {
  if (bone === 'head' || bone === 'neck' && p.z > 0.12) return p.y < 0.215 && n.y < 0.1 ? 'chin' : Math.abs(p.x) > 0.045 && p.y < 0.285 ? 'cheek' : 'top';
  if (/^(fore|hind)/.test(bone)) return p.y < 0.05 ? 'paws' : 'back'; if (/^tail[345]/.test(bone)) return 'tail'; return n.y < -0.35 ? 'belly' : 'back';
}

export function createAnswers(random = Math.random) {
  const a = { lean: [0, 0, 0], look: null, eyes: 1, joy: 0, play: 0, purr: 0, flick: false, turn: 0, sink: 0 }, last = [0, 0, 0], want = [0, 0, 0], eye = [0, 0, 0]; let since = 0, gone = 9, time = 0, next = 0, wave = random() * 6, speed = 0;
  a.step = (dt, touch) => {
    time += dt; a.flick = false; const ease = r => 1 - Math.exp(-dt * r); speed += ((touch?.speed ?? 0) - speed) * ease(5); want[0] = want[1] = want[2] = 0;
    if (touch) {
      since += dt; gone = 0; const like = LIKES[touch.spot] ?? 0.5, quick = clamp((speed - SLOW) / (QUICK - SLOW)), strokes = speed > 0.02 ? 1 : 0.35; last[0] = touch.at.x; last[1] = touch.at.y; last[2] = touch.at.z;
      a.play = clamp(a.play + dt * (quick > 0.6 ? 1.5 * quick : -0.7)); a.joy = clamp(a.joy + dt / CALM * (like * strokes * (1 - quick) * 1.15 - 2.2 * quick));
      if (since > AFTER) { want[0] = touch.n.x * LEAN; want[1] = touch.n.y * LEAN; want[2] = touch.n.z * LEAN; eye[0] = touch.at.x + touch.n.x * 0.1; eye[1] = touch.at.y + touch.n.y * 0.1; eye[2] = touch.at.z + touch.n.z * 0.1; a.look = /top|cheek|chin/.test(touch.spot) || a.joy > 0.75 ? null : eye; }
    } else {
      since = 0; gone += dt; a.play = Math.max(0, a.play - dt * 0.5); a.joy = Math.max(0, a.joy - dt / 14);
      if (gone < WISH && a.joy > 0.15) { eye[0] = last[0]; eye[1] = last[1]; eye[2] = last[2]; a.look = eye; a.follow = true; } else { a.look = null; a.follow = false; }
    }
    if (touch) a.follow = false; a.last = last;
    for (let i = 0; i < 3; i++) a.lean[i] += (want[i] - a.lean[i]) * ease(touch ? 4 : 2.5);
    // Half shut comes and goes: he has only an open and a shut eye, so he shuts them for longer and longer.
    const shut = a.play > 0.35 ? 0 : a.joy > 0.5 ? 1 : a.joy > 0.14 ? +(Math.sin(time * 1.5 + wave) < (a.joy - 0.14) * 5 - 0.6) : 0; a.eyes += ((shut ? 0 : 1) - a.eyes) * ease(9);
    if (a.play > 0.45) { if ((next -= dt) < 0) { next = 0.55 + random() * 0.5; a.flick = true; } a.turn = Math.sin(time * 6.5) * 1.5 * a.play; } else { next = 0; a.turn *= Math.exp(-dt * 5); }
    a.purr = mix(a.purr, touch ? 0.45 + 0.55 * a.joy : gone < 3 ? 0.4 * a.joy : 0, ease(2)); a.sink += ((touch ? a.joy : 0) * 0.025 - a.sink) * ease(1.5); a.gone = gone;
    return a;
  };
  a.FOLLOW = FOLLOW; return a;
}
