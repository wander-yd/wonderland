// 摸 Lumo 的前後：他過來，或你蹲到他旁邊，鏡頭轉到看得見手的地方；走開就結束。
// Everything round stroking Lumo, and patting somebody's head (pat.js), that is not the hand itself (stroke.js): who comes to whom, the key that starts it, the press on him, the view, and the end.
// In the air he comes in front of you. On the floor he stays where he lies, also asleep, and you go down beside him.
// Started by a key or a button, your hand strokes him by itself a few times, until you take over with the pointer.
//
//   const petting = createPetting({ world, player, rest, camera, lens, mine, pet, may })
//   petting.begin(), petting.end(), petting.on
//   petting.stays         no finger beside him walks you off now (src/input.js); the button and the keys do
//   petting.down(x, y, finger) -> whether that press is for him, petting.move(x, y), petting.up()      from src/input.js
//   petting.step(dt)      once a picture, after Lumo has moved and before you do
//   petting.close         the picture has arrived there
//   petting.focus         what the camera looks at meanwhile, or null
import { createStroke } from './stroke.js';
import { clearShare } from '../camera.js';
import { clamp, mix, turn, glide } from '../maths.js';

// 可以改：NEAR 是離他幾公尺內按住他就能摸，WAIT 是最多等他過來幾秒，HOLD 是按住不動幾秒算是要摸，MOVED 是拖動幾個像素算是要摸。
const NEAR = 2.8, WAIT = 8, HOLD = 0.25, MOVED = 7;
// 可以改：ZOOM 是摸他時鏡頭多遠（公尺），SIDE 是從你面對的方向往摸他那隻手轉過去多少（弧度），DOWN 是從多高往下看；前一個是他浮着，後一個是他趴着。從這裏看，手最不會被鰓擋住，STROKES 是按 3 之後手自己摸幾下。
const ZOOM = 1.55, SIDE = [1.8, 2.25], DOWN = [0.85, 0.5], STROKES = 3;
// 可以改：BESIDE 是蹲在他旁邊時離他多遠，PAST 是身體轉開多少（弧度），讓膝蓋在他旁邊，不壓到他；差不多並排時手臂最夠長。
const BESIDE = 0.28, PAST = 1.6, CLOSER = 1.1, CLOSE = 0.06;                 // BESIDE: on Wander's size. CLOSER: metres a second on the way there. CLOSE: how much nearer you shuffle while you stroke, metres
// 可以改：AFTER 是停太久、自己結束之後，還有幾秒碰畫面不會走開，免得你正要再摸一下。
const AFTER = 1.5;
// One stroke by itself, on him as he was modelled: from the top of his head to the root of his tail, then off him.
const OWN = [[0.9, [0, 0.315, 0.15]], [2.6, [0.02, 0.15, -0.15]], [0.7, null]], PACE = 0.24;

export function createPetting({ world, player, rest, camera = null, lens, mine, pet, may = () => true, random = Math.random }) {
  let whom = null; const lumo = pet; pet = () => whom ?? lumo();
  const stroke = createStroke({ player, lens, mine, pet, random }); let wait = 0, lies = false, low = false, deep = false, stuck = 0, again = 0, face = 0, seat = null, touch = null, goes = null, auto = null, to = null, before = null, share = 0, late = 0, mid = [0, 0, 0];
  const walks = () => Math.hypot(player.wx ?? 0, player.wz ?? 0) > 0.5;      // also against a wall
  const size = () => stroke.full, eye = () => camera.eye * (1 - camera.low);

  // Where you go down beside him: the nearest free place, with a free way there, on either side of him, and the hand that is next to him then.
  function place(me) {
    const r = BESIDE * size(), from = Math.atan2(player.x - me.x, player.z - me.z), y = player.y; for (let i = 0; i < 17; i++) {
      const a = from + (i % 2 ? -1 : 1) * Math.ceil(i / 2) * Math.PI / 8, x = me.x + Math.sin(a) * r, z = me.z + Math.cos(a) * r, dx = x - player.x, dz = z - player.z, n = Math.ceil(Math.hypot(dx, dz) / 0.06); let free = true;
      for (let k = 1; free && k <= n; k++) { const q = [player.x + dx * k / n, player.z + dz * k / n]; free = !player.blocked(...q, y) && Math.abs(player.floorAt(...q, y) - y) < 0.05; }
      // Your hand comes from the side of his tail, so that the arm doesn't lie over his face.
      if (free) { const tail = turn(me.facing - (a + Math.PI)) > 0; return { x, z, hand: tail ? 'R' : 'L', facing: turn(a + Math.PI + (tail ? PAST : -PAST)) }; }
    }
    return null;
  }
  // Where to look from: from beside the hand that strokes, and from above. Measured all round him, that is where the hand shows best on his head, back and tail; elsewhere his gills or you hide it. Then where no wall is in the way.
  function view(a, p) {
    let best = null; const things = world.blocks.filter(b => b.kind === 'item'), { how } = pet(), far = how?.zoom ?? ZOOM + (lies ? 0.35 : 0), down = how?.down ?? DOWN[+lies], s = stroke.side === 'L' ? 1 : -1; for (const by of [0, 0.3, -0.3, 0.6, -0.6, -1, -1.8]) for (const pitch of [down, down + 0.25, down - 0.25]) {
      const yaw = a + s * ((how?.side ?? SIDE[+lies]) + by), c = Math.cos(pitch), eye = [p[0] + Math.sin(yaw) * c * far, p[1] + Math.sin(pitch) * far, p[2] + Math.cos(yaw) * c * far], free = clearShare(world, p, eye), good = Math.min(1, free) * 3 - (clearShare(world, p, eye, things) < 1 ? 0.7 : 0) - Math.abs(by) * 0.5 - Math.abs(pitch - down) * 0.5;
      if (!best || good > best.good) best = { yaw, pitch, good, zoom: far };
    }
    return best;
  }
  // Which way you turn: towards him, unless there is no room for him in front of you, or no place to look from.
  function side(me) {
    const at = Math.atan2(me.x - player.x, me.z - player.z); if (rest.seat) return player.facing; if (pet().how) return at; let best = at, least = Infinity;
    for (let i = 0; i < 16; i++) {
      const a = at + (i % 2 ? -1 : 1) * Math.ceil(i / 2) * Math.PI / 8, y = player.y + stroke.tall - 0.2, d = 0.46 * size(), p = [player.x + Math.sin(a) * d, y, player.z + Math.cos(a) * d];
      const cost = Math.abs(turn(a - at)) + (pet().mind.air.free(...p, 0.2) ? 0 : 4) + (3 - view(a, p).good) * 1.5; if (cost < least - 1e-6) { least = cost; best = a; }
    }
    return turn(best);
  }
  function look(me) {
    if (!camera) return; if (!before) before = { zoom: camera.zoom, pitch: camera.pitch }; camera.plain?.(); mid = middle(me); to = view(player.facing, mid); camera.least = 0.5; if (!camera.zoom) camera.zoom = 0.5;
  }
  const middle = me => { const k = lies ? 0.6 : 0.7; if (pet().how) return [mix(player.x, me.x, 0.55), me.y - 0.12, mix(player.z, me.z, 0.55)]; return [mix(player.x, me.x, k), me.y + (lies ? 0.3 : 0.1), mix(player.z, me.z, k)]; };
  // The picture goes over to the two of you, and back again. Whoever turns the view meanwhile has it.
  function watch(dt) {
    if (!camera) return; const on = !!before && api.on && stroke.on; share = clamp(share + (on ? dt : -dt) / 0.8);
    if (on) { const m = middle(pet().mind.me), e = 1 - Math.exp(-dt * 4); mid = mid.map((v, i) => v + (m[i] - v) * e); if (to) { const e = 1 - Math.exp(-dt * 5), by = turn(to.yaw - camera.yaw); camera.yaw += by * e; camera.pitch += (to.pitch - camera.pitch) * e; camera.zoom += (to.zoom - camera.zoom) * e; if (Math.abs(by) + Math.abs(to.zoom - camera.zoom) < 0.01) to = null; } }
    else if (before && !api.on) { const e = 1 - Math.exp(-dt * 6), out = before.zoom || 0.5; camera.zoom += (out - camera.zoom) * e; camera.pitch += (before.pitch - camera.pitch) * e; if (!share) { camera.least = 0; camera.zoom = before.zoom; before = null; } }
  }
  const spot = { x: 0, y: 0, z: 0, eye: 0 };

  const api = {
    stroke, get on() { return wait > 0 || stroke.on; }, get eyes() { return stroke.on && whom?.eyes || stroke.eyes; },
    get stays() { return api.on || late > 0; },
    get focus() { if (!share || !camera) return null; const k = glide(share); spot.x = mix(player.x, mid[0], k); spot.y = player.y; spot.z = mix(player.z, mid[2], k); spot.eye = mix(eye(), mid[1] - player.y, k); return spot; },
    get close() { return share === 1 && !to; },      // the picture has arrived: from here on you are seen however near a wall pushes it
    // auto: the hand begins by itself.
    // who: whose head it is, made by pat.js; left out it is Lumo.
    begin(own = true, who = null) {
      if (api.on) return true; whom = who; const l = pet(), m = mine(); if (!l || !m || m.hold || rest.seat && (rest.seat.pose === 'lie' || rest.share < 1) || player.moves.air || !may()) return false; const { me } = l.mind;
      stroke.measure(); if (me.down) l.mind.trust = true; goes = me.down > 0.5 && !rest.seat ? place(me) : null; lies = !!goes; seat = rest.seat; low = false; stuck = 0; wait = WAIT; auto = own ? { k: 0, t: 0, done: 0 } : null;
      if (player.moves.stance === 'prone' && !player.moves.take('stand')) { wait = 0; return false; } if (lies && player.moves.stance === 'stand') low = player.moves.take('crouch');
      again = 0; face = lies ? goes.facing : side(me); return true;
    },
    end() { if (!api.on && !low) return; wait = 0; stroke.end(); whom = null; auto = null; if (touch) touch.on = false; if (low && player.moves.stance === 'crouch') player.moves.take('stand'); low = false; },
    // A press on him that moves or stays is a stroke; a short tap still opens the small menu (src/point.js).
    down(x, y, finger = false) {
      to = null; if (touch) return false; if (stroke.on) { if (!stroke.press(x, y, finger)) return false; auto = null; touch = { x, y, finger, on: true }; return true; }
      const l = pet(); if (!l || !mine() || !may() || player.speed > 0.5) return false; const { me } = l.mind; if (!api.on && Math.hypot(me.x - player.x, me.y - player.y - 0.8, me.z - player.z) > NEAR || !stroke.over(x, y, finger) || clearShare(world, lens.position.toArray(), [me.x, me.y, me.z], undefined, 0) < 1) return false;
      touch = { x, y, finger, ox: x, oy: y, t: 0, on: false, new: true }; return true;
    },
    move(x, y) { if (!touch) return; touch.x = x; touch.y = y; if (touch.on) stroke.drag(x, y); else if (touch.new && Math.hypot(x - touch.ox, y - touch.oy) > MOVED) start(); },
    up() { if (touch?.on) stroke.release(); else if (wait > 0 && !auto) auto = { k: 0, t: 0, done: 0 }; touch = null; },      // let go before he was there: then the hand goes by itself
    step(dt) {
      if (!(dt > 0)) return; late = Math.max(0, late - dt); { const v = player.moves; if (lies && api.on && v.stance === 'crouch') { deep = v.narrow = true; v.low = Math.min(1, v.low + dt * 3); } else if (deep) { v.low = Math.max(0, v.low - dt * 4); deep = v.narrow = v.low > 0; } } if (touch?.new && (touch.t += dt) > HOLD) start(); const l = pet(), m = mine();
      if (wait > 0) {
        wait -= dt; if (!l || !m || m.hold || wait <= 0 || walks() && wait < WAIT - 0.4 || rest.seat !== seat) api.end();
        else {
          const { me } = l.mind; const off = rest.seat ? 0 : turn(face - player.facing); { const by = off * (1 - Math.exp(-dt * 8)); player.facing += by; if (camera && !camera.dist) camera.yaw = player.facing + Math.PI; } let there = Math.abs(off) < 0.2;
          if (lies) {
            const x = player.x, z = player.z, d = Math.hypot(goes.x - x, goes.z - z), by = d ? Math.min(d, CLOSER * dt) / d : 0; for (const [a, b] of [[(goes.x - x) * by, 0], [0, (goes.z - z) * by]]) if (!player.blocked(player.x + a, player.z + b, player.y)) { player.x += a; player.z += b; }
            stuck = Math.hypot(player.x - x, player.z - z) < d * by * 0.3 ? stuck + dt : 0; there &&= d < 0.03 && player.moves.low === 1;
            if (stuck > 0.5 || me.down < 0.5) { lies = false; if (low) player.moves.take('stand'); low = false; l.mind.start('near'); face = side(me); there = false; }      // no way to him: he comes to you
          } else if (!stroke.reaches()) { there = false; if (!['near', 'dodge'].includes(me.doing) && (again -= dt) < 0) { again = 0.5; l.mind.start('near'); } }
          if (there && stroke.begin(lies ? goes.hand : l.how?.hand ?? null)) { wait = 0; look(me); if (touch) touch.on = stroke.press(touch.x, touch.y, touch.finger); }
        }
      } else if (stroke.on && (walks() || m?.hold || rest.seat !== seat || seat && rest.up || lies && player.moves.stance !== 'crouch')) api.end();
      // What your arm doesn't reach on the floor, you shuffle a little closer to.
      if (stroke.on && lies && stroke.pressed && stroke.hand?.short > 0.004 && stroke.spot) { const { p } = stroke.spot, dx = p.x - player.x, dz = p.z - player.z, d = Math.hypot(dx, dz) || 1, by = Math.min(0.2 * dt, stroke.hand.short), x = player.x + dx / d * by, z = player.z + dz / d * by; if (Math.hypot(x - goes.x, z - goes.z) < CLOSE && !player.blocked(x, z, player.y)) { player.x = x; player.z = z; } }
      if (stroke.on && touch && !touch.on && !touch.new) touch.on = stroke.press(touch.x, touch.y, touch.finger);
      if (stroke.on && auto) own(dt); const was = stroke.on; stroke.step(dt); if (was && !stroke.on) { api.end(); if (!walks()) late = AFTER; } watch(dt);
    },
  };
  function start() { touch.new = false; if (!api.on && !api.begin(false)) return; auto = null; }
  function own(dt) { const path = pet().how?.own ?? OWN, [long, p, pace = PACE] = path[auto.k]; if (p) stroke.lead(p, pace); else stroke.release(); if ((auto.t += dt) > long) { auto.t = 0; auto.k = (auto.k + 1) % path.length; if (!auto.k && ++auto.done >= (pet().how?.times ?? STROKES)) { auto = null; stroke.rest(3); } } }
  return api;
}
