// 坐下以後手臂和手放在哪裏：每張椅子、每套衣服都自己算一次，算好就停在那裏。
// The arms of somebody who sits. As they sit down they have the arms of the recorded person (posture.js). Meanwhile it is worked out, a few milliseconds a picture, where these come to rest on this lap, in these clothes, on this very seat:
// a copy of them that nobody sees sits there already, so nothing has to wait until the legs stand still. A short skirt falls first, then both arms are laid down (hands.js), and what comes out is judged (judge.js);
// if a hand would hover or slide, the arms of the next recording are tried on the same body; when the first two don't do, the better one is shown until one is found. Sleeves and palms are pressed flat for that place (pressed.js). Then the arms go there gently and stay, while the body breathes and looks about.
//
//   motion.palms = createSeated(fig, motion, { moment, meshes, names })      moment(seat, place, pose): the whole figure as it would sit there, clothes and all, as a still (body.js). meshes(): what is worn. names(mesh): the joint each of its bones is
//   palms.update(seat, dt)              every picture, before the arms
//   palms.on(s)                         1 while somebody sits: then the arm is as told here, from spot, pole, shoulder and turned: where the wrist is, which way the elbow points from the line shoulder to wrist, the collar bone, how the hand is turned. All seen from the figure
//   palms.far(s, coming)                once a hand lies: (x, y, z) => how far a point is from what is under it, for the fingers (src/live/grip.js), otherwise null. coming: on its way down
//   palms.rests(s)                      how far it has come to rest, 0 to 1: guard.js leaves it alone then
//   palms.lap()                         puts a skirt that has fallen where it lies, after it was moved as usual
//   palms.shade(k)                      last of all: the soft shade under arms and hands (shade.js). k: 0 for a cheap picture
//   palms.known()                       the same for the figure nobody sees that tells sitting.js where somebody will end up;  palms.forget(): other clothes
//   palms.open                          whether somebody sits whose hands don't lie still yet: until then whoever is out of sight goes on being moved (home.js)
//   palms.settled                       whether nothing moves any more;  palms.flat: how much sleeves and palms are pressed at this moment, 0 to 1
import * as THREE from 'three';
import { clamp, glide, smooth } from '../../maths.js';
import { piece, entering } from '../../turns.js';
import { fingersOf } from '../../live/fingers.js';
import { createGrip } from '../../live/grip.js';
import { createMotion } from '../motion.js';
import { bonesOf, OF } from '../sitting.js';
import { drape } from '../lying/drape.js';
import { createArms } from './arms.js';
import { createGrid, plain } from './heights.js';
import { createHands } from './hands.js';
import { createJudge } from './judge.js';
import { createPressed } from './pressed.js';
import { createShade } from './shade.js';
import { resting } from '../../around.js';

// 可以改：LAND 是手臂用幾秒放下來，LIFT 是起身時布料用幾秒回來，FALL 是短裙用幾秒落下來。EARLY 是手快放下時提早幾公尺張開手指。SHARE 是每個畫面最多用幾毫秒去算。TRIES 是試了幾個姿勢都不合格時，先放下目前最好的，再繼續找。
const LAND = 0.9, LIFT = 0.35, FALL = 0.5, EARLY = 0.04, SHARE = 4, TRIES = 2;
const MANY = 24, PATIENCE = 6, AWAY = 0.3;      // how many seats are remembered; seconds to wait for the file with the fingers; how long a hand is busy elsewhere before the other one that lay on it comes down
// What a hand may lie on. Said by what counts, not by what doesn't: a strand of hair on the head was once taken for a lap.
const LAP = /^(hips|spine|chest|upperLeg|lowerLeg|knee|skirt|hem\d)/, ARM = /^(hand|finger|thumb|cuff|lowerArm)/, TRUNK = /^(hips|spine|chest)$/, SIDES = ['L', 'R'], OTHER = { L: 'R', R: 'L' }, last = n => n.replace(/\d+$/, '').at(-1);
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), Q = () => new THREE.Quaternion(), ONE = V(1, 1, 1);
let whose = null, since = 0;      // one person at a time, so that several who sit down together don't add up

export function createSeated(fig, motion, { moment, meshes, names }) {
  const { rig, size } = motion, { bones, at } = rig, what = { meshes, names }, arms = createArms(motion, what), grid = createGrid(motion, what), hands = createHands(motion, arms, grid), judge = createJudge(motion, what), pressed = createPressed(grid, what, arms.within), shade = createShade(fig, motion), { flat } = resting(fig.sun);
  // Only for who says so (falls in seated, measures.js), and only a skirt that has bones of its own and ends above the knee falls. Long ones hang well from the knees already, and clothes from the closet are skinned to the legs: falling only crumples them. Nor when she kneels: then the thighs slope, and a skirt that falls slides up on them.
  let rows = 0; while (bones[`skirt0_${rows + 1}`]) rows++; const short = motion.posture.falls && rows && at[`skirt0_${rows}`].y > at.lowerLegL.y, cuffs = Object.keys(bones).filter(n => n.startsWith('cuff')).map(n => bones[n]);
  const hand = () => ({ goal: null, from: null, k: 1, spot: V(), turned: Q(), pole: V(), shoulder: Q(), away: 0 }), shown = { L: hand(), R: hand() }, known = [], hipsAt = V(), hips = V(), p = V(), me = {};
  let place = null, sewn = false, first = null, soon = null, now = null, used = null, job = null, waited = 0, here = 1, rest = 0, press = 0, fallen = 0, quiet = 0, lone = null, grip = null, ghost = null;      // now: what came out for this seat, soon: the best until then. used: what is shown of that, if anything yet. rest, press: how far arms and cloth have come down

  // ---- somebody nobody sees, who sits there already
  function there(seat) {
    const g = ghost ??= createMotion(bonesOf(rig), motion.ground), spot = { x: seat.x, y: seat.y, z: seat.z, facing: seat.facing }; Object.assign(g.manner, motion.manner); g.posture = motion.posture.fixed(g); g.stand(seat.from ?? spot); const sit = arms => { g.palms = arms && told(arms); g.update(1e-4, spot, { ...seat, up: false, share: 1 }, 0); }; sit(null);
    const frames = {}; let up = null; for (const n of TRUNKS) { const b = g.rig.bones[n]; b.updateMatrix(); frames[n] = up ? up.clone().multiply(b.matrix) : b.matrix.clone(); up = frames[n]; }
    return { g, sit, chest: frames.chest, tubes: (motion.guard?.tubes ?? []).filter(t => TRUNK.test(t.name)).map(({ name, axis, long, wide, widest }) => ({ axis, long, wide, widest, m: frames[name], inv: frames[name].clone().invert() })) };
  }
  const pose = g => { for (const n in OF) if (g.rig.bones[n]) { bones[n].position.copy(g.rig.bones[n].position); bones[n].quaternion.copy(g.rig.bones[n].quaternion); } for (const c of cuffs) c.quaternion.identity(); };
  // The same arms for a figure that only asks where they are: a copy of them that nobody sees. So everything is worked out for arms as motion.js really draws them, with the turn that it gives the upper arm and the forearm.
  const told = all => ({ update() {}, on: s => +!!all[s], spot: s => all[s].wrist, turned: s => all[s].turn, pole: s => all[s].pole, shoulder: s => all[s].local.shoulder, far: () => null });
  // An arm of a posture before it has come to rest.
  const recorded = (chest, want) => Object.fromEntries(SIDES.map(s => [s, { ...arms.reach(s, chest, want[s]), local: want[s] }]));

  // ---- working it out
  function* work(seat, lap, names, early) {
    const { g, sit, chest, tubes } = there(seat), still = moment(seat, g.rig.group, () => pose(g)); yield; let skirt = null;
    if (short && seat.pose !== 'kneel' && fig.group.children.some(m => m.visible && m.name === 'skirt')) { const frame = still.at(fig.group), into = frame.clone().invert(), v = V(), y0 = p.setFromMatrixPosition(frame).y; skirt = yield* drape(fig, still, (x, z) => { v.set(x, y0, z).applyMatrix4(into); const h = lap.low(v.x, v.z); return y0 + Math.max(h, 0); }, [], { seated: true, worn: false }); }
    const map = yield* grid.read(grid.blank(lap), still, n => LAP.test(n)), fingers = rig.fingers; grip ??= fingers && createGrip(fingers, size);
    // Them with arms that lie there, as they are drawn, fingers and all. on: { L, R }, or one of them; under: the map under each
    const lying = (on, under) => {
      sit(on); const out = moment(seat, g.rig.group, () => { pose(g); if (grip) for (const s in on) { fingers.bend(s, null); grip.rest(s, 10); grip.lay(s, hands.far(under[s]), new THREE.Matrix4().compose(on[s].wrist, on[s].turn, ONE), 10); } });
      for (const { bone } of skirt ?? []) out.put(bone, still.at(bone)); return out;
    };
    const add = function* (s, arm, map) { return yield* grid.read(map.slice(), lying({ [s]: arm }, { [s]: map }), n => ARM.test(n) && last(n) === s); };      // the lower one, for the hand that lies on it
    // Everything that is needed for showing it. Where one hand lies on the other, `alone` is worked out only when the lower one is busy.
    const whole = function* (best) {
      const cloth = yield* pressed.work(lying({ L: best.L, R: best.R }, best.maps), best.maps, map, tubes), [under, over] = best.order;
      return { ...best, skirt, cloth, two: best.maps[over] !== best.maps[under], alone: null, job: null, far: Object.fromEntries(SIDES.map(s => [s, farOf(best.maps[s])])) };
    };
    let best = null, given = null; const tried = []; for (const name of names) {
      const how = { want: motion.posture.wants(name), chest, tubes, map, lap, add }, out = yield* hands.both(how), fell = yield* hands.letGo(out, how), { why, worst } = judge(out, fell); yield; tried.push([name, worst, ...why]); if (!best || worst < best.worst) best = { ...out, name, worst, why, how, tried }; if (!why.length) break;
      if (tried.length === TRIES && names.length > TRIES) early(given = yield* whole(best));
    }
    return given?.name === best.name ? given : yield* whole(best);
  }
  const farOf = map => { const near = hands.far(map); return [near, Object.assign((x, y, z) => near(x, y, z) - EARLY * size, { drape: true })]; };
  const drop = () => { if (whose === me) whose = null; job = null; };
  // A few milliseconds of it, if nobody else is at it.
  function go(seat, lap, key) {
    const t = performance.now(); if (whose && whose !== me && t - since < 300) return; whose = me; since = t; const on = lap ?? plain(seat); job ??= work(seat, on, motion.posture.arms, r => { soon = Object.assign(r, { key, lap }); }); let out = null;
    if (piece({ next: () => { const r = job.next(); if (r.done) out = r.value; return r; } }, SHARE)) { drop(); now = Object.assign(out, { key, lap }); known.push(now); if (known.length > MANY) known.shift(); }
  }

  // ---- what is shown of it
  const copy = (h, { wrist, turn, pole, local }) => { h.spot.copy(wrist); h.turned.copy(turn); h.pole.copy(pole); h.shoulder.copy(local.shoulder); };
  // Another arm for this hand. at: at once, where nobody sees it.
  function aim(s, arm, at) { const h = shown[s]; if (h.goal === arm) return; h.from = at || !h.goal ? null : { wrist: h.spot.clone(), turn: h.turned.clone(), pole: h.pole.clone(), shoulder: h.shoulder.clone() }; h.goal = arm; h.k = h.from ? 0 : 1; copy(h, arm); if (h.from) ease(h, 0); }
  function ease(h, dt) { if (!h.from) return; h.k = Math.min(1, h.k + dt / LAND); const { from } = h, e = 1 - glide(h.k); copy(h, h.goal); if (!e) { h.from = null; return; } h.spot.lerp(from.wrist, e); h.turned.slerp(from.turn, e); h.pole.lerp(from.pole, e).normalize(); h.shoulder.slerp(from.shoulder, e); }
  const keyOf = seat => [...['h', 'x', 'y', 'z', 'facing', 'lean'].map(n => (seat[n] ?? 0).toFixed(2)), seat.pose, motion.posture.key, !!rig.fingers].join();
  function leave() { if (!place) return; drop(); place = first = soon = now = used = lone = null; waited = rest = press = fallen = quiet = flat.value = 0; for (const s of SIDES) Object.assign(shown[s], { goal: null, from: null, k: 1, away: 0 }); }

  function update(seat, dt) {
    const { posture, clip, ground } = motion; if (!seat || !posture.sits && !posture.part) return leave();
    const joined = !!motion.shoulder?.on; if (joined !== sewn) { sewn = joined; forget(); }      // the same clothes in finer cloth (shoulder.js): the file came just now, or the level of the pictures changed
    const up = !!seat.up, key = keyOf(seat), going = !up && !!clip?.running; here = seat.share ?? 1;
    if (key !== place) { const { g, chest } = there(seat), at = g.rig.bones.hips.position; if (!place || at.distanceTo(hipsAt) > 0.05 || here < 1) used = null; place = key; drop(); soon = now = null; waited = 0; first = recorded(chest, posture.wants(posture.arms[0])); hipsAt.copy(at); }      // somebody who only changed clothes keeps their arms until the others are ready
    let giving = false; if (!up && !entering()) {
      const lap = ground?.lap?.(seat); if ((now ?? soon) && lap && (now ?? soon).lap !== lap) { drop(); soon = now = null; }      // null: the furniture is still being looked at. undefined: there is no house here
      if (!now && lap !== null) { now = known.find(o => o.key === key && o.lap === lap) ?? null; if (!now && (!rig.hand || fingersOf(motion) || (waited += dt) > PATIENCE)) go(seat, lap, key); }
      // The end of a recorded way down is told where the hands go as long as they are still on their way; later they go there when it is over.
      const best = now ?? soon; if (best && used !== best) { const unseen = going ? clip.renew() : here < 0.3; giving = !unseen && !!used && press > 0; if (!giving && (unseen || !going)) { if (unseen) rest = press = 1; used = best; pressed.show(used.cloth); for (const s of SIDES) aim(s, used[s], unseen); } }      // giving: from one place to another the cloth comes back first
    }
    if (!used) for (const s of SIDES) aim(s, first[s], here < 0.3); else if (used.two) apart(dt); for (const s of SIDES) ease(shown[s], dt);
    rest = clamp(rest + (used && !up ? dt / LAND : -dt / LIFT), 0, 1); press = clamp(press + (used && !up && !giving ? dt / LAND : -dt / LIFT), 0, 1); flat.value = glide(press); fallen = clamp((used?.skirt && !up ? smooth(here, 0.55, 1) : 0), fallen - dt / LIFT, fallen + dt / FALL);
    quiet = used && used === now && !going && here >= 1 && rest === 1 && press === 1 && (!used.skirt || fallen === 1) && SIDES.every(s => !shown[s].from) ? quiet + dt : 0;
  }
  // The hand below is busy elsewhere, with a cup or a wave: the one that lay on it comes down to the lap until it is back.
  function apart(dt) {
    const [under, over] = used.order, h = shown[under], o = used; h.away = motion.act?.owner?.(under) ? h.away + dt : 0; if (h.away > AWAY && !o.alone) { o.job ??= function* () { o.alone = yield* hands.alone(over, o.how); }(); piece(o.job, SHARE); }
    lone = h.away > AWAY && o.alone ? over : null; aim(over, lone ? o.alone : o[over], false);
  }

  const forget = () => { known.length = 0; arms.forget(); pressed.forget(); drop(); place = place && 'other clothes'; };

  return {
    update, on: () => +!!shown.L.goal, turned: s => shown[s].turned, pole: s => shown[s].pole, shoulder: s => shown[s].shoulder, rests: () => glide(rest),
    // pel: where the hips are now. On the way down and up the hands go with them. Later, when a soft seat gives, they go half as far down as the hips, as the middle of a thigh does.
    spot(s, pel) { p.copy(shown[s].spot); if (!pel) return p; const k = 1 - smooth(here, 0.8, 1); hips.subVectors(pel, hipsAt); p.y += hips.y * 0.5 * (1 - k); return k ? p.addScaledVector(hips, k) : p; },
    far(s, coming = false) { return used && (coming || rest > 0.5) ? used.far[lone === s ? OTHER[s] : s][+coming] : null; },
    lap() { if (fallen > 0 && used?.skirt) { const k = glide(fallen); for (const { bone, position, quaternion } of used.skirt) { bone.position.lerp(position, k); bone.quaternion.slerp(quaternion, k); } } },
    shade: k => shade(k * glide(rest)),
    known() { const all = now ?? soon ?? used ?? first; return all && told(all); },
    forget, get settled() { return quiet > 0.8; }, get open() { return !!place && quiet <= 0.8; }, get flat() { return flat.value; }, get result() { return used; },
  };
}
const TRUNKS = ['hips', 'spine', 'chest'];
