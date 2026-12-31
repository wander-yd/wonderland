// 玩雪：捏雪球、抱起來、推着滾大、疊成雪人、裝扮、丟出去。鏟子和雪屋在 shovel.js。手放哪裏、什麼時候蹲下，都在這裏。
// Playing in the snow: what you do with the balls of src/snow/balls.js, where your hands and your knees go meanwhile, and what is drawn and heard.
// The ball leads and the hands follow it, so the same movement fits every size of ball and of person. Who has no arms (Lumo, some guests) carries it floating in front.
//
//   const snow = createSnow({ scene, house, drawn, flakes, world, player, rest, motion, heard, others, tip });
//   snow.step(dt, go)       after you have moved, before your figure does. go: { x, z } where you want to walk
//   snow.after(dt, fallen)  when the figures have moved: puts the balls into the picture
//   snow.offers()           what F can do here: [{ id, zh, icon, at, use }] (src/things/snow.js)
//   snow.tap(o, d)          a tap on the picture, from o in direction d. True when it threw something
//   snow.shovel              the shovel (src/snow/shovel.js), snow.field what is heaped
//   snow.pace(run)          how fast you may go now, or undefined
import * as THREE from 'three';
import { landY, shape } from '../land.js';
import { snowTop } from '../house.js';
import { actsOf } from '../life/acts.js';
import { SPEED } from '../moves.js';
import { hitBox } from '../point.js';
import { camp } from '../light.js';
import { clamp, D, smooth, turn } from '../maths.js';
import { createBalls, onSnow, lies, FIRM, SMALL, BIG, LIFT, TOSS, DRESS } from './balls.js';
import { createSnowLight, createSnowMaterial } from './light.js';
import { shaded } from '../outdoors/outside.js';
import { createLook } from './look.js';
import { createTrail } from './trail.js';
import { createPuff } from './puff.js';
import { createField } from './field.js';
import { createHills } from './hills.js';
import { createCampfire, sees } from './campfire.js';
import { createSite } from './site.js';
import { createShovel } from './shovel.js';

// A season without snow: nothing of snow is there and nothing can be made, and what was built in winter stays kept, untouched, until the snow is back.
const AWAY = { getItem: () => null, setItem() {}, removeItem() {} };

// 可以改：LONG 是每個動作幾秒：make 捏、lift 抱起、down 放下、stack 疊、toss 丟。
export const LONG = { make: 1.25, lift: 0.95, down: 0.75, stack: 0.8, toss: 0.62 };
// 可以改：推雪球每秒走幾公尺，小的時候和最大的時候。LOW 是雪球多小（半徑，公尺）就要蹲下來推。
const PUSH = [1.1, 0.85], LOW = 0.34;
const GRIP = 0.42, BEND = 52, FREE = 0.42, NEAR = 0.95, THROW = 14, LOOSE = 0.2;    // BEND: how far a back bends at most, in degrees. GRIP: seconds until the hands are at the ball. FREE: when it leaves the hand. NEAR: from how far a ball can be taken. THROW: how far without a target. LOOSE: seconds without walking until a rolling ball is let go
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), glide = (t, a, b) => smooth(t, a, b);

export function createSnow({ scene, house, drawn, flakes, world, player, rest, motion, self = motion, bare = () => false, heard = () => {}, others = function* () {}, tip = () => {}, free = () => true, own = () => false, pressed = () => false, store }) {
  const thawed = !shape.snowy; if (thawed) store = AWAY;
  const light = createSnowLight(drawn, house.land), stuff = shaded(createSnowMaterial(), 0.5), look = createLook({ light, material: stuff }), field = createField({ ground: snowTop }), site = createSite({ field, world, store }), trail = createTrail(), puff = createPuff(flakes); scene.add(look.group, trail.mesh, puff.mesh);
  let now = null, last = { x: player.x, z: player.z }, down = false, creak = 0, linked = null; const told = new Set(), once = (id, ...text) => { if (!told.has(id)) { told.add(id); tip(...text); } };
  const balls = createBalls({ world, store, told(what, b, at, hit) {
    if (what === 'splat') { puff.burst(at, b.r, b.v); heard('splat', at); if (hit && hit !== 'thing') for (const who of others()) if (who.id === hit) { const a = who.acts?.(); if (a && !a.busy) a.play('laugh'); } }
    if (what === 'grown') { if ((saved += tick) > 2) { saved = 0; balls.save(); } trail.go(b); if ((creak -= at) < 0) { creak = 0.32; heard('crunch', [b.x, b.y, b.z]); } }
  } });

  // ---- You: from your own directions (x to the left, z ahead, metres above your feet) to the house and back.
  const out = (x, y, z) => { const s = Math.sin(player.facing), c = Math.cos(player.facing); return [player.x + x * c + z * s, foot() + y, player.z + z * c - x * s]; };
  const into = ([x, y, z]) => { const s = Math.sin(player.facing), c = Math.cos(player.facing), dx = x - player.x, dz = z - player.z; return [dx * c - dz * s, y - foot(), dx * s + dz * c]; };
  const foot = () => player.flight ? player.flight.alt - 0.45 : player.y, me = () => { const m = motion(); return m?.solve ? m : null; };
  // How high the shoulders are and how long the arms, in metres, and how far in front of the breastbone the clothes end.
  function body() {
    const m = me(); if (!m) return { size: 0.6, high: 0.62, arm: 0.3, deep: 0.16 }; const { at } = m.rig, k = m.rig.group.scale.x;
    return { size: m.size * k, high: at.upperArmL.y * k - 0.5 * m.size * k * player.moves.crouch, arm: (m.arms.L.u.length() + m.arms.L.l.length()) * k, deep: 0.13 * m.size * k + m.manner.chestOut };
  }
  // Where a ball is while you carry it: a small one in cupped hands, a big one against the chest.
  const carried = r => { const b = body(), big = smooth(r, 0.1, 0.24); return [0, b.high - (0.30 - 0.06 * big) * b.size + r * 0.12 * big + (own() ? 0.16 * (1 - big) - 0.34 * big : 0), b.deep + r * (1.02 + 0.02 * big) + 0.14 * b.size * (1 - big)]; };
  // Where the two hands lie on a ball: directions from its middle, in your own frame, and which way the fingers point.
  const HOW = {
    small: { at: [0.62, -0.78, -0.12], along: [-0.15, 0.25, 1] }, big: { at: [0.70, -0.42, -0.58], along: [-0.55, -0.30, 0.8] }, low: { at: [0.84, 0.10, -0.54], along: [-0.2, -0.35, 0.9] },
    push: { at: [0.48, 0.70, -0.62], along: [-0.10, 0.65, 0.7] }, heavy: { at: [0.40, 0.56, -0.73], along: [-0.05, 0.8, 0.6] }, press: { at: [0.62, 0.72, -0.30], along: [-0.35, 0.1, 0.9] },
    cup: { L: { at: [0.42, -0.86, -0.20], along: [-0.55, 0.0, 0.8] }, R: { at: [0.35, 0.88, -0.25], along: [-0.55, 0.1, 0.8] } },          // one hand below, the other on top
  };
  const mix = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k), blend = (a, b, k) => a.L || b.L ? { L: blend(a.L ?? a, b.L ?? b, k), R: blend(a.R ?? a, b.R ?? b, k) } : { at: mix(a.at, b.at, k), along: mix(a.along, b.along, k) };
  const n = V(), l = V(), spin = (v, [x, y, z]) => { const s = Math.sin(player.facing), c = Math.cos(player.facing); return v.set(x * c + z * s, y, z * c - x * s); };
  function hand(b, how, side, size, off = 0) {
    how = how[side] ?? how; const j = side === 'L' ? 1 : -1; spin(n, [how.at[0] * j, how.at[1], how.at[2]]).normalize(); spin(l, [how.along[0] * j, how.along[1], how.along[2]]); l.addScaledVector(n, -l.dot(n)).normalize();
    return { on: 'world', to: V(b.x, b.y, b.z).addScaledVector(n, b.r + 0.024 * size + off).addScaledVector(l, -0.075 * size), elbow: [0.75, -0.62, -0.25], twist: 0, wrist: [0, 0, 0], face: n.clone().negate().toArray(), along: l.toArray(), grip: 0.10 + 0.25 * smooth(-b.r, -0.2, -0.08) };
  }
  // Both hands on the ball, and the back bent as far as the hands have to go down.
  // What the shoulders lack to the ball is added to the bend little by little, so that every figure gets there.
  let more = 0, tick = 0, saved = 0; const wide = V(), upper = V();
  function link(b, how, { only = null, off = 0, back = 0, most = BEND } = {}) {
    const m = me(), a = m && actsOf(m); if (!a) return; const { size, high, arm } = body(), L = hand(b, how, 'L', size, off), R = hand(b, how, 'R', size, off), low = high - ((L.to.y + R.to.y) / 2 - foot()), first = clamp((low - arm * 0.62) * 58 / m.size, 0, most);
    if (!only) { const far = ['L', 'R'].reduce((sum, s) => sum + m.rig.bones['upperArm' + s].getWorldPosition(upper).distanceTo(wide.copy((s === 'L' ? L : R).to)), 0) / 2 / arm; more = clamp(more + (far - 0.95) * 360 * tick, -first, most - first); } const bend = Math.max(first + more, 0) - back * (1 - smooth(first + more, 0, 14));
    linked = a; a.link = { ...(only !== 'R' && { L }), ...(only !== 'L' && { R }), chest: [bend, 0, 0], head: [clamp((high + 0.18 - (b.y - foot())) * 20 - bend * 0.25, -10, 26), 0, 0] };
  }
  function unlink() { more = 0; if (linked) linked.link = null; linked = null; }
  const crouch = on => { player.moves.low = on ? 1 : 0; if (player.flight) { down = false; return; } if (on && player.moves.stance === 'stand') down = player.moves.take('crouch'); else if (!on && down) { if (player.moves.stance === 'crouch') player.moves.take('stand'); down = false; } };
  const begin = (kind, o = {}) => { now = { kind, t: 0, who: self(), ...o }; }, rest0 = () => { now = null; unlink(); crouch(false); };
  const put = (b, p) => { [b.x, b.y, b.z] = p; };
  const carries = () => balls.held && now && now.kind !== 'toss';

  // A free spot on the snow in front of you for a ball of this size, or null.
  function spot(r) { const far = body().deep + 0.16 + r; for (const a of [0, 0.4, -0.4, 0.8, -0.8]) for (const d of [far, far + 0.25]) { const [x, , z] = out(Math.sin(a) * d, 0, Math.cos(a) * d); if (balls.free(x, z, r, balls.held, 'you')) return [x, z]; } return null; }
  const flat = b => Math.hypot(b.x - player.x, b.z - player.z), above = () => onSnow(player.x, player.z), here = () => above() && Math.abs((player.flight ? player.flight.alt : player.y) - landY(player.x, player.z)) < (player.flight ? 1.6 : 0.4);
  const idle = () => free() && !rest.seat && !player.moves.air && player.moves.stance !== 'prone';
  // Where the arms begin and how long they are, or null for who has none.
  function shoulders() { const m = me(); if (!m || !actsOf(m)) return null; const k = m.rig.group.scale.x; return Object.fromEntries(['L', 'R'].map(e => [e, { at: m.rig.bones['upperArm' + e].getWorldPosition(V()), long: (m.arms[e].u.length() + m.arms[e].l.length()) * k, fore: m.rig.bones['hand' + e].getWorldPosition(V()).sub(m.rig.bones['lowerArm' + e].getWorldPosition(V())).normalize() }])); }
  // The two hands on the shovel, and the back bent with it. null: they let go.
  function both(to, bend = 0) { const m = me(), a = m && actsOf(m); if (!to || !a) return unlink(); linked = a; a.link = { ...to, chest: [bend, 0, 0], head: [clamp(8 - bend * 0.2, 0, 10), 0, 0] }; }
  const shovel = createShovel({ field, site, light, material: stuff, puff, heard, tip, others, balls, you: { player, out, into, body, foot, here, idle, bare, above: onSnow, hands: both, shoulders, closer: (...a) => closer(...a), farther: (...a) => farther(...a) } }); 
  const fire = createCampfire({ field, site, light, material: stuff, world, heard, you: { player, out, idle } }), hills = createHills({ field, light, material: stuff, fire }); camp.sees = p => sees(field, p); scene.add(shovel.group, fire.group, hills.group); if (thawed) shovel.group.visible = false;
  // Lets go of everything at once: somebody takes your hand, you sit down, or you become somebody else.
  // The ball goes down in front of you, or where it was last, or where it was taken up. Only one that fits nowhere bursts.
  function leave(gone = now?.who !== self()) { shovel.put(); const b = balls.held; if (b) { const p = [!gone && here() && spot(b.r), [b.x, b.z], b.home].find(p => p && balls.free(...p, Math.max(b.r, FIRM), b)); if (p) balls.down(...p); else { balls.gone(b); puff.burst([b.x, b.y, b.z], b.r); heard('splat', [b.x, b.y, b.z]); balls.save(); } } if (now?.kind === 'push') { trail.end(now.b); balls.release(now.b); } rest0(); }

  const DO = {
    make() { const [x, y, z] = out(0, 0, 0.24 + body().deep); begin('make', { at: [x, snowTop(x, z) + 0.07, z], from: null }); crouch(true); heard('crunch', [x, y, z]); },
    lift(b) { trail.end(b); begin('lift', { b, from: [b.x, b.y, b.z] }); balls.lift(b); crouch(true); face(b); },
    down() { const b = balls.held, r = Math.max(b.r, FIRM), p = spot(r); if (!p) return; begin('down', { b, r0: b.r, r, from: into([b.x, b.y, b.z]), to: [p[0], lies(...p, r), p[1]] }); crouch(true); if (b.r <= TOSS) once('roll', '走向雪球就能推着它滾，越滾越大', '走向雪球就能推着它滾，越滾越大'); else once('stack', '抱起另一個雪球，就能疊上去做雪人', '抱起另一個雪球，就能疊上去做雪人'); },
    stack(on) { const b = balls.held, top = on.man ? on.man.balls.at(-1) : on; if (!balls.canStack(b, on)) { const s = b.r > top.r ? '上面的雪球要比下面的小' : '這個太小了，放在地上滾大一點再疊'; return tip(s, s); } begin('stack', { b, on, from: into([b.x, b.y, b.z]), to: [top.x, top.y + (top.r + b.r) * 0.82, top.z] }); face(top); },
    drop() { const b = balls.held; balls.gone(b); puff.burst([b.x, b.y, b.z], b.r); heard('splat', [b.x, b.y, b.z]); balls.save(); rest0(); },
  };
  // A step closer to a point, as far as arms ask for. Says whether one is there.
  function closer(p, want, dt) { const dx = p[0] - player.x, dz = p[2] - player.z, d = Math.hypot(dx, dz), v = Math.min(1.5 * dt, d - want); if (v < 0.005 || player.flight) return true; for (const [a, b] of [[dx / d * v, 0], [0, dz / d * v]]) if (!player.blocked(player.x + a, player.z + b, player.y)) { player.x += a; player.z += b; } return false; }
  // And a step back from what is too near to work on, where there is room.
  function farther(p, least, dt) { const dx = player.x - p[0], dz = player.z - p[2], d = Math.hypot(dx, dz), v = Math.min(1.7 * dt, least - d); if (v < 0.003 || d < 0.05 || player.flight) return; const x = player.x + dx / d * v, z = player.z + dz / d * v; if (!player.blocked(x, z, player.y)) { player.x = x; player.z = z; } }
  let aim = null; const face = p => { aim = { x: p.x, z: p.z, t: 0.5 }; };

  let who = null; function step(dt, go = { x: 0, z: 0 }) {
    const was = last; tick = dt; last = { x: player.x, z: player.z }; balls.step(dt); puff.step(dt);
    if (aim) { player.facing += turn(Math.atan2(aim.x - player.x, aim.z - player.z) - player.facing) * (1 - Math.exp(-dt * 12)); if ((aim.t -= dt) < 0) aim = null; }
    if (shovel.held) { if (!(free() && !rest.seat && player.moves.stance !== 'prone') || who !== self() || !above()) shovel.put(!above() || who !== self()); else { shovel.step(dt, pressed()); site.step(dt); return; } } else who = self(); shovel.step(dt); site.step(dt);
    if (now && !(free() && !rest.seat && player.moves.stance !== 'prone') || now && now.who !== self()) return leave();
    // Whoever ends up against a ball is moved off it, never shut in.
    if (!now && player.solid(player.x, player.z, player.y)) { const b = balls.list.find(b => b.r >= 0.15 && (!b.man || b === b.man.balls[0]) && flat(b) < b.r + 0.4); if (b) { const d = flat(b) || 1, v = 1.2 * dt / d, x = player.x + (player.x - b.x) * v, z = player.z + (player.z - b.z) * v; if (!world.solids.some(o => o.kind !== 'snow' && x > o.x0 - 0.15 && x < o.x1 + 0.15 && z > o.z0 - 0.15 && z < o.z1 + 0.15 && o.y1 > player.y + 0.3 && o.y0 < player.y + 1.5)) { player.x = x; player.z = z; } } }
    if (!now) { const wants = Math.hypot(go.x, go.z); if (wants > 0.3 && idle() && here()) start(go); if (!now) return; }
    now.t += dt; STEP[now.kind](now, dt, go, was);
  }
  // Walking against a ball takes hold of it.
  function start(go) {
    const l = Math.hypot(go.x, go.z), b = balls.list.find(b => !b.man && b !== balls.held && !balls.flying.includes(b) && flat(b) < b.r + body().deep + 0.34 && ((b.x - player.x) * go.x + (b.z - player.z) * go.z) / l / flat(b) > 0.72); if (!b) return;
    begin('push', { b, gap: flat(b), idle: 0 }); balls.grab(b);
  }
  const b0 = on => (on.man?.balls[0] ?? on).r;
  const STEP = {
    make(q) {
      const { t } = q, r0 = SMALL * (0.45 + 0.55 * glide(t, GRIP, 0.95)); if (!balls.held && t >= GRIP) { const b = balls.make(...q.at); if (!b) return rest0(); q.b = b; q.from = into(q.at); heard('pat', q.at); puff.burst(q.at, 0.03); } const b = q.b;
      if (!b) { link({ x: q.at[0], y: q.at[1], z: q.at[2], r: 0.05 }, HOW.press, { off: 0.03 }); return; }
      if (t > 0.66) crouch(false); b.r = r0; put(b, out(...mix(q.from, carried(SMALL), glide(t, 0.50, 1.05)))); const pat = t > 0.6 ? 0.016 * Math.max(0, Math.sin((t - 0.6) * 22)) : 0; if (t > 0.78 && !q.pat) { q.pat = true; heard('pat', [b.x, b.y, b.z]); }
      link(b, blend(blend(HOW.press, HOW.cup, glide(t, 0.46, 0.62)), HOW.small, glide(t, 1.05, 1.2)), { off: pat }); if (t >= LONG.make) { b.r = SMALL; begin('hold', { b }); once('toss', '點畫面丟出去，按 {use} 放在雪地上', '點畫面丟出去，按右下角放在雪地上'); }
    },
    lift(q, dt) {
      const { b } = q; if (!closer(q.from, b.r + body().deep + 0.22, dt) && q.t > GRIP - 0.1 && (q.wait = (q.wait ?? 0) + dt) < 0.8) q.t = GRIP - 0.1; const { t } = q; if (t > GRIP + 0.1) crouch(false); const k = glide(t, GRIP, LONG.lift), low = into(q.from), to = carried(b.r); if (k === 0) put(b, q.from); else put(b, out(...mix(low, to, k))); const big = smooth(b.r, 0.1, 0.2);
      link(b, blend(HOW.small, blend(HOW.low, HOW.big, k), big), { off: 0.03 * (1 - glide(t, 0.1, GRIP)) }); if (t >= LONG.lift) begin('hold', { b });
    },
    hold(q, dt, go, was) {
      const { b } = q; if (!balls.held) return rest0(); const [x, y, z] = carried(b.r); put(b, out(x, y, z)); link(b, blend(HOW.small, HOW.big, smooth(b.r, 0.1, 0.2)), { back: 7 * smooth(b.r, 0.15, 0.3), most: 9 });
      // A big one goes through no door. Who is taken inside all at once leaves it behind.
      if (b.r > 0.2 && !above() && onSnow(was.x, was.z)) { if (Math.hypot(player.x - was.x, player.z - was.z) > 1) return leave(true); Object.assign(player, { ...was, vx: 0, vz: 0, speed: 0 }); last = was; if (!q.told) { q.told = true; tip('太大了，帶不進屋裏', '太大了，帶不進屋裏'); } }
    },
    down(q) {
      const { b, t } = q, k = glide(t, 0.05, 0.55), a = out(...mix(q.from, into(q.to), k)); b.r = q.r0 + (q.r - q.r0) * k; put(b, k >= 1 ? q.to : a); link(b, blend(blend(HOW.small, HOW.big, smooth(b.r, 0.1, 0.2)), HOW.press, k * 0.7), { off: 0.05 * glide(t, 0.58, LONG.down) });
      if (t > 0.55 && balls.held) { if (balls.free(q.to[0], q.to[2], b.r, b, 'you')) { balls.down(q.to[0], q.to[2]); heard('pat', q.to); } else return leave(); } if (t >= LONG.down) rest0();
    },
    stack(q, dt) {
      closer(q.to, b0(q.on) + body().deep + 0.1, dt); const { b, t } = q, k = glide(t, 0.05, 0.6), up = Math.sin(k * Math.PI) * 0.05, a = mix(q.from, into(q.to), k); a[1] = q.from[1] + (into(q.to)[1] - q.from[1]) * glide(t, 0.0, 0.42) + up; put(b, k >= 1 ? q.to : out(...a)); link(b, blend(HOW.big, HOW.press, k * 0.35), { off: 0.04 * glide(t, 0.64, LONG.stack) });
      if (k >= 1 && balls.held) { if (!balls.list.includes(q.on)) return leave(); balls.stack(q.on, Math.atan2(player.x - b.x, player.z - b.z)); heard('pat', q.to); once('dress', '按 {use} 幫雪人裝上眼睛、鼻子、樹枝手和圍巾', '按右下角幫雪人裝上眼睛、鼻子、樹枝手和圍巾'); } if (t >= LONG.stack) rest0();
    },
    toss(q) {
      const { b, t } = q, { size, high, arm } = body(), chest = carried(SMALL), back = [-0.30 * size, high + 0.16 * size, -0.24 * size], ahead = [-0.12 * size, high + 0.20 * size, arm * 1.05], a = t < 0.24 ? mix(chest, back, glide(t, 0, 0.24)) : mix(back, ahead, glide(t, 0.24, FREE + 0.05)), p = out(...a);
      if (balls.held) { put(b, p); if (t >= FREE) { balls.toss(p, q.to); heard('throw', p); } }
      const swing = balls.held ? { x: b.x, y: b.y, z: b.z, r: b.r } : (() => { const k = glide(t, FREE, LONG.toss), [x, y, z] = out(...mix(ahead, [0.10 * size, high - 0.42 * size, arm * 0.88], k)); return { x, y, z, r: SMALL }; })();
      link(swing, { at: [0.25, -0.35, -0.9], along: [0, 0.95, 0.3] }, { only: 'R' }); if (linked?.link) { const k = glide(t, 0.05, 0.24) * (1 - glide(t, 0.24, 0.46)), f = glide(t, 0.24, 0.46) * (1 - glide(t, 0.46, LONG.toss)); linked.link.chest = [-7 * k + 18 * f, -28 * k + 22 * f, 0]; linked.link.head = [-4 * k - 8 * f, 18 * k - 12 * f, 0]; const lead = glide(t, 0, 0.2) * (1 - glide(t, 0.3, 0.5)); if (lead > 0.3) linked.link.L = { on: 'arm', to: [0.12, -0.22, 0.86], elbow: [0.6, -0.8, 0], twist: -30, grip: 0.2 }; }
      if (t >= LONG.toss) { rest0(); balls.save(); }
    },
    push(q, dt, go, was) {
      const { b } = q, wants = Math.hypot(go.x, go.z), gap = b.r + body().deep + 0.13 - 0.12 * smooth(b.r, 0.3, 0.5), at = Math.atan2(b.x - player.x, b.z - player.z), ok = wants > 0.2 && Math.abs(turn(Math.atan2(go.x, go.z) - at)) < 80 * D; q.idle = ok ? 0 : q.idle + dt;
      crouch(b.r < LOW + (down ? 0.02 : 0)); q.gap += (gap - q.gap) * (1 - Math.exp(-dt * 6));
      // It never comes closer than it is: whoever stops, stops with it.
      if (ok) {
        const x = b.x, z = b.z, y = b.y; if (!balls.push(b, player, q.gap, dt, 'you')) { Object.assign(player, { ...was, vx: 0, vz: 0, speed: 0 }); last = was; } if (Math.hypot(b.x - x, b.z - z) > 1e-4) { const f = Math.atan2(b.x - player.x, b.z - player.z); player.facing += turn(f - player.facing) * (1 - Math.exp(-dt * 8)); }
      } else if (flat(b) > gap + 0.35) q.idle = 9;
      link(b, blend(HOW.push, HOW.heavy, smooth(b.r, 0.3, 0.48))); if (q.idle > LOOSE || !here() || player.moves.air) { trail.end(b); balls.release(b); rest0(); if (b.r > LIFT) once('big', '這個雪球抱不動了，當雪人的身體剛剛好', '這個雪球抱不動了，當雪人的身體剛剛好'); }
    },
  };

  // ---- Throwing at what was tapped: the first thing the look meets, or the snow, or straight on.
  function target(o, d) {
    let far = Infinity; const past = Math.max(0, (player.x - o[0]) * d[0] + (player.z - o[2]) * d[2]) * 0.6, met = b => { const s = hitBox(o, d, b); if (s > past && s < far) far = s; };
    for (const b of world.solids) if (b.y1 > landY(b.x0, b.z0)) met([b.x0, b.y0, b.z0, b.x1, b.y1, b.z1]); for (const q of world.people ?? []) if (q.on && q.id !== 'you') met([q.x - 0.2, q.y + 0.2, q.z - 0.2, q.x + 0.2, q.y + 1.5, q.z + 0.2]);
    if (d[1] < -0.02) { let s = (landY(player.x, player.z) + 0.05 - o[1]) / d[1]; for (let i = 0; i < 6; i++) s = (landY(o[0] + d[0] * s, o[2] + d[2] * s) + 0.05 - o[1]) / d[1]; if (s > 0) far = Math.min(far, s); } const s = Math.min(far, past + THROW); return o.map((v, i) => v + d[i] * s);
  }
  function tap(o, d, on = null) { if (thawed) return false; if (on && !String(on.id).startsWith('who:') && !shovel.held) return false; if (shovel.tap(o, d)) return true; const b = balls.held; if (now?.kind !== 'hold' || b.r > TOSS) return false; const to = target(o, d); begin('toss', { b, to }); face({ x: to[0], z: to[2] }); return true; }

  let sure = 0, dressed = 0; const ms = () => performance.now();
  function offers() {
    if (thawed) return [];
    if (shovel.held) return idle() ? shovel.offers() : []; if (!idle() || now && now.kind !== 'hold') return []; const b = balls.held, item = (id, zh, icon, at, use) => ({ id, zh, icon, at, use }), ahead = d => out(0, 0.5, d), can = b ? [] : [...shovel.offers(), ...fire.offers()];
    if (b) {
      for (const on of balls.list) if (on !== b && (!on.man || on === on.man.balls[0]) && flat(on) < on.r + b.r + NEAR && (on.man?.balls.length ?? 1) < 3) can.push(item('stack' + on.id, '疊上去', 'snow', [on.x, on.y, on.z], () => DO.stack(on)));
      if (above()) { if (here()) can.push(item('down', '放在雪地上', 'snow', ahead(1.6), () => spot(Math.max(b.r, FIRM)) ? DO.down() : tip('這裏放不下，換個空一點的地方', '這裏放不下，換個空一點的地方'))); } else can.push(item('drop', '丟掉雪球', 'snow', ahead(2.3), DO.drop)); return can;
    }
    if (!here()) return [];
    for (const q of balls.list) if (!q.man && !balls.flying.includes(q) && balls.canLift(q) && flat(q) < q.r + NEAR) can.push(item('lift' + q.id, '抱起雪球', 'snow', [q.x, q.y, q.z], () => DO.lift(q)));
    for (const m of balls.men) { const [q] = m.balls; if (flat(q) < q.r + NEAR && (m.worn < DRESS.length || ms() > dressed + 3000)) can.push(m.worn < DRESS.length ? { ...item('man' + m.id, DRESS[m.worn], 'snow', [q.x, q.y, q.z], () => { balls.dress(m, Math.atan2(player.x - q.x, player.z - q.z)); dressed = ms(); }), man: m } : item('man' + m.id, ms() < sure ? '再按一次，拆掉雪人' : '拆掉雪人', 'snow', [q.x, q.y, q.z], () => { if (ms() > sure) sure = ms() + 4000; else if (ms() > sure - 3400) { sure = 0; balls.fell(m); } })); }
    if (balls.room() && !field.roofed(player.x, player.z, player.y)) can.push(item('make', '捏雪球', 'snow', ahead(2.3), DO.make)); return can;
  }
  return {
    balls, field, hills, site, shovel, fire, look, trail, puff, offers, tap, step, leave, light, get doing() { return now?.kind ?? null; }, get busy() { return !!now; },
    // Where the hand goes for something of a snowman.
    handOn(m) { const top = m.worn < 2 || m.worn === 4 ? m.balls.at(-1) : m.balls.at(-2), a = m.worn ? m.facing : Math.atan2(player.x - top.x, player.z - top.z); return [top.x + Math.sin(a) * top.r, top.y, top.z + Math.cos(a) * top.r]; },
    pace(run) { if (shovel.held) return shovel.busy ? 0.5 : undefined; if (!now) return undefined; const { kind, b } = now; if (kind === 'push') return (PUSH[0] + (PUSH[1] - PUSH[0]) * smooth(b.r, 0.1, BIG)) * (run ? 1.35 : 1); if (kind === 'hold') return b.r > TOSS ? (run ? 2.6 : 1.7) : undefined; return kind === 'toss' ? 1.4 : 0.35; },
    get any() { return balls.list.length > 0 || trail.many > 0 || !field.empty; },
    clear() { if (now) rest0(); trail.clear(); balls.clear(); shovel.home(); fire.clear(); site.clear(); },
    after(dt, fallen = 0) { trail.fall(fallen); fire.step(dt); hills.step(dt); const roof = field.roofed(player.x, player.z, player.y); flakes.shelter?.value.set(player.x, player.y + 0.9, player.z, roof ? 1.5 : 0); look.update(balls, dt, b => balls.held === b || balls.flying.includes(b) ? -9 : snowTop(b.x, b.z)); },
    // For the shadows on the ground (src/grounded.js).
    *shadows() { if (fire.at) yield { spot: [fire.at[0], field.top(fire.at[0], fire.at[2], 0.8), fire.at[2]], wide: 0.32, dark: 0.55 }; for (const b of balls.list) { if (b.man && b !== b.man.balls[0]) continue; const y = onSnow(b.x, b.z) ? snowTop(b.x, b.z) : player.y, up = Math.max(0, b.y - b.r - y); yield { spot: [b.x, y, b.z], wide: b.r * 1.55 + 0.15 * up, dark: 0.8 / (1 + 4 * up) }; } },
  };
}
