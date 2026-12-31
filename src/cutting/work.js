// 你在砧板前：走過去、看着砧板、手指或滑鼠怎麼動刀、再拿一份菜、放下刀走開。
// You at the board: the way there, the view, the pointers and keys that move the knife, a fresh vegetable, and the end.
//   const work = createWork({ cutting, player, rest, camera, lens, tip, may })
//   work.begin(), work.end(), work.on      work.way: 'pull' or 'rub', work.choose(way), work.next()
//   work.down(x, y, e), work.move(x, y, e), work.up(e)      from src/input.js: whatever the pointers do meanwhile is for the knife or the view
//   work.tap()      one stroke by itself: the space bar
//   work.go(go)     the walking that is asked for: it ends the work. step(dt): before cutting.step
import * as THREE from 'three';
import { clamp, turn, smooth } from '../maths.js';
import { choice } from '../kept.js';
import { createHand, WAYS } from './hand.js';
import { createFingers } from './fingers.js';
import { BOARD } from './look.js';
import { PLACE, STAND, BASKET } from './cutting.js';

// 可以改：DOWN 是切菜時往下看多少（弧度），OVER 是鏡頭移過去要幾秒；WIDE 是橫的畫面有多轉向砧板，NARROW 是直的手機拿菜時有多轉向籃子（0 是正前方，1 是正對着）；FAR 是走到離砧板多近（公尺）就可以開始。
const DOWN = 0.93, OVER = 0.55, WIDE = 0.72, NARROW = 0.55; export const FAR = 1.15;
const ROUND = 32, EDGE = 0.03, TAP = 400;                                            // ROUND: pixels round the handle that still take the knife. EDGE: metres round the board. TAP: milliseconds; a thumb that rests on the basket asks for nothing
// 可以改：第一次用時的說明，鍵盤和手指各一句。
const HOW = { pull: ['按住滑鼠往下拉，一下一片；空白鍵也可以', '手指按住砧板往下拉，一下一片'], rub: ['按住滑鼠左右推', '手指按住砧板左右推'] }, MORE = '點籃子裏的菜，再拿一份';

export function createWork({ cutting, player, rest, camera, lens, tip = () => {}, may = () => true, self = () => null }) {
  const kept = choice('cutting', Object.keys(WAYS), 'pull'), told = {}, ray = new THREE.Raycaster(), at = new THREE.Vector3(), a = new THREE.Vector3(), b = new THREE.Vector3(), flat = new THREE.Plane(new THREE.Vector3(0, 1, 0), -PLACE.y), boxes = [];
  let back = null, glide = null, there = false, hand = null, before = null, late = null, me = null, over = 0, from = null, pressed = null, asked = false, still = 0, made = 0;
  // The view turns towards the board: straight on, the right hand would lie under the button. A wide picture keeps the basket in it; an upright phone is too narrow for both, so it goes over to the basket while something is taken out of it, and once all is cut.
  const side = ([x, z]) => turn(Math.atan2(x - STAND.x, z - STAND.z) - STAND.facing), narrow = () => lens.aspect < 1, ahead = () => STAND.facing + Math.PI + side([PLACE.x, PLACE.z]) * (narrow() ? 1 : WIDE), aside = () => STAND.facing + Math.PI + side([BASKET.x, BASKET.z]) * NARROW;
  const free = () => cutting.over, desk = cutting.table.group;
  const handOf = () => { if (hand?.cut !== cutting.cut) { hand = createHand(cutting.cut); hand.way = kept.now; pressed = null; made = 0; } return hand; };
  const fingers = createFingers({
    press: (x, y, t) => { if (cutting.ready) handOf().press(x, y, t); }, move: (x, y, t) => { if (cutting.ready) { const h = handOf(); if (h.down) h.move(x, y, t); else h.press(x, y, t); } }, lift: (t, up) => hand?.lift(t, up), tap: () => cutting.ready && cutting.cut.tap(handOf().down),
    work: (dx, dy) => kept.now === 'pull' ? Math.max(0, dy) : Math.hypot(dx, dy), turn: (dx, dy) => { if (from) from.free = true; glide = null; camera.look(dx * 0.005, dy * 0.004); },
  });
  const aim = (x, y) => { const [u, v] = camera.place([x, y]); ray.setFromCamera(at.set(u, v, 0), lens); return ray; }, page = v => { v.project(lens); return [(v.x + 1) / 2 * innerWidth, (1 - v.y) / 2 * innerHeight]; };
  function onHandle(x, y) { const m = cutting.table.tool.matrixWorld, p = page(a.set(0, 0.029, 0.11).applyMatrix4(m)), q = page(b.set(0, 0.029, 0.23).applyMatrix4(m)), d = [q[0] - p[0], q[1] - p[1]], k = clamp(((x - p[0]) * d[0] + (y - p[1]) * d[1]) / (d[0] ** 2 + d[1] ** 2 || 1)); return Math.hypot(x - p[0] - k * d[0], y - p[1] - k * d[1]) < ROUND; }
  function onBoard(x, y) {
    if (innerHeight > innerWidth && Math.min(x, innerWidth - x) < innerWidth / 8) return false;      // on an upright phone the board fills the width, so its edges turn the view
    if (cutting.ready && onHandle(x, y)) return true; if (!aim(x, y).ray.intersectPlane(flat, at)) return false; desk.worldToLocal(at); return Math.abs(at.x) < BOARD.w / 2 + EDGE && Math.abs(at.z) < BOARD.d / 2 + EDGE;
  }
  // Which vegetable of the basket is under the pointer, or the nearest one to it when it is on the basket.
  function inBasket(x, y) {
    const willow = cutting.basket, r = aim(x, y).ray; willow.updateWorldMatrix(true, true); if (!r.intersectBox(new THREE.Box3().setFromObject(willow), at)) return null; let best = null, least = Infinity;
    for (const o of willow.children) if (o.name === 'carrot' || o.name === 'mushroom') { const d = r.distanceToPoint(o.getWorldPosition(b)); if (d < least) { least = d; best = o.name; } } return best;
  }
  const say = () => { if (!told[kept.now]) tip(...HOW[kept.now]); };
  const it = {
    get on() { return cutting.on; }, get way() { return kept.now; }, get hand() { return hand; }, fingers,
    may: () => !cutting.on && !rest.seat && !player.moves.air && !player.flight && may(), near: far => Math.hypot(player.x - STAND.x, player.z - STAND.z) < far && player.y < 0.5,
    begin(kind) { if (!it.may()) return false; if (player.moves.stance !== 'stand' && !player.moves.take('stand')) return false; if (!cutting.begin(kind)) return false; before = late ?? { zoom: camera.zoom, pitch: camera.pitch, yaw: camera.yaw }; late = back = null; me = self(); from = { yaw: camera.yaw, pitch: camera.pitch, dist: camera.dist }; over = OVER; glide = null; there = false; asked = false; still = 0; handOf(); say(); return true; },
    // walks: somebody walks off, so the view keeps its direction. gone: they are somewhere else already.
    end(walks = false, gone = false) { if (!cutting.on) return; fingers.clear(); hand?.lift(Infinity, false); hand = null; cutting.put(walks || gone, gone); camera.least = 0; if (before && (over > 0 || camera.zoom < 1)) { if (walks || gone) before.yaw = null; if (may()) home(before); else late = { ...before, left: camera.zoom }; } before = null; over = 0; },
    choose(way) { if (!WAYS[way]) return; const { down, x, y } = hand ?? {}; if (down) hand.lift(Infinity, false); kept.choose(way); if (hand) { hand.way = way; if (down) hand.press(x, y, performance.now() / 1000); } if (cutting.on) say(); },
    next() { const all = Object.keys(WAYS); it.choose(all[(all.indexOf(kept.now) + 1) % all.length]); },
    // What lies there already stays until it is all cut, but for another kind.
    fetch(kind) { if (!cutting.on || cutting.fetching || kind === cutting.kind && !free()) return; fingers.rest(); hand?.lift(Infinity, false); cutting.take(kind); asked = false; still = 0; handOf(); },
    down(x, y, e) {
      if (!cutting.on || e.button > 0) return false; const kind = onBoard(x, y) ? null : inBasket(x, y); pressed = kind && !fingers.any ? { id: e.pointerId, kind, x, y, t: e.timeStamp } : null;
      const board = !kind && onBoard(x, y); if (board && cutting.idle) { more(); fingers.down(e.pointerId, x, y, e.timeStamp / 1000, false); return true; } fingers.down(e.pointerId, x, y, e.timeStamp / 1000, board); return true;
    },
    move(x, y, e) { if (e.pointerType === 'mouse' && !e.buttons) return fingers.cancel(e.pointerId); if (pressed?.id === e.pointerId && Math.hypot(x - pressed.x, y - pressed.y) > 10) pressed = null; fingers.move(e.pointerId, x, y, e.timeStamp / 1000); },
    up(e) { if (e.type === 'pointerup') { fingers.up(e.pointerId, e.timeStamp / 1000); if (pressed?.id === e.pointerId && e.timeStamp - pressed.t < TAP) it.fetch(pressed.kind); } else fingers.cancel(e.pointerId); if (pressed?.id === e.pointerId) pressed = null; },
    // With the keys alone one gets a fresh one too, but not by going on tapping without looking.
    tap() { if (cutting.ready && !free()) cutting.cut.tap(handOf().down); else if (cutting.idle && still > 1) it.fetch(cutting.kind); },
    go(go) { if (!cutting.on) { if (back && Math.hypot(go.x, go.z) > 0.2) back.yaw = null; return; } if (Math.hypot(go.x, go.z) > 0.2) it.end(true); else go.x = go.z = 0; },
    step(dt) {
      // Another page has the view (clothes, posing): it gives back what it found, and then the view from before the work comes back.
      if (late && may()) { if (camera.zoom < 1 || camera.zoom === late.left) home(late); late = null; }
      if (back) { back.t -= dt; const k = 1 - Math.exp(-dt * 7); camera.pitch += (back.pitch - camera.pitch) * k; if (back.yaw !== null) camera.yaw += turn(back.yaw - camera.yaw) * k; if (back.t <= 0 || cutting.on) back = null; }
      if (!cutting.on) return; if (rest.seat || player.moves.air || player.moves.stance !== 'stand' || player.flight || !may() || self() !== me) return it.end(false, true);
      // The picture goes over to your own eyes, looking down on the board. Whoever turns the view meanwhile has its direction; it still goes all the way to the eyes.
      if (over > 0) {
        over = Math.max(0, over - dt); const k = smooth(1 - over / OVER); if (!from.free) { camera.yaw = from.yaw + turn(ahead() - from.yaw) * k; camera.pitch = from.pitch + (DOWN - from.pitch) * k; } if (from.dist > 0) { camera.least = 0.05; camera.zoom = k < 0.8 ? Math.max(0.1, from.dist * (1 - k / 0.8)) : 0; } if (!over) { camera.zoom = 0; camera.least = 0; }
      }
      const to = narrow() && !over && (cutting.fetching || cutting.idle && still > 0.5); if (to !== there && !over) { there = to; glide = { yaw: to ? aside() : ahead(), t: 1.2 }; }
      if (glide) { camera.yaw += turn(glide.yaw - camera.yaw) * (1 - Math.exp(-dt * 6)); if ((glide.t -= dt) <= 0) glide = null; }
      still = cutting.idle ? still + dt : 0; if (cutting.idle && still > 1.2 && !asked && !told.more) more(true); if (free()) fingers.rest();
      const h = handOf(); lens.getWorldPosition(at); h.metres = at.distanceTo(desk.getWorldPosition(b)) * 2 * Math.tan(lens.fov * Math.PI / 360) / innerHeight; if (cutting.ready) h.step(dt); if (cutting.cut.made > made) { made = cutting.cut.made; told[kept.now] = true; }
    },
  };
  function home(b) { camera.zoom = b.zoom; back = { pitch: b.pitch, yaw: b.yaw, t: OVER }; }
  function more() { asked = told.more = true; tip(MORE, MORE); }
  return it;
}
