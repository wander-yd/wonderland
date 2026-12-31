// 在家的角色：坐在自己的位子上、被燈照亮、起身在屋裏走、變成你，再回到位子上。四位人形角色共用；每位的位子和特別的地方寫在自己資料夾的 home.js。
// Someone at home: puts them at their place in the light of the room, and lets life (src/life) or the player take them away from it and bring them back.
// They look at you when you come near. What else they do on their own, and when they get up, comes from src/life.
//
//   const h = await createHome(person, { scene, lens, tracer, world, player, stepped, calm, look });
//   person  what their person.js says (src/people/all.js), with { placeIn(look), light, ball, lighter, sees(room, player), own(h, env) } from their home.js
//     placeIn   for someone without a place downstairs: where they sit in this look of their room, { at: [x, z], y, h, facing, step, ... }, or nothing. step: how far in front of it they stand.
//     light     { own: [r, g, b], keep, low, gain, near, sit, stand, ahead, given }  their colour, how the lamps' light is toned (tone in src/around.js), how much of it comes from where you look,
//               and where it is measured. given: while you are them they take the light that is measured for you anyway.
//     ball      { r, up, at }  what has to be in sight for them to be drawn. at: [x, z], if it is not where they are.
//     lighter   the parts that get a lighter shape in the lowest level of detail
//     own(h)    replaces parts of h, for what only they do. Every function below may be replaced: they call each other through h.
import * as THREE from 'three';
import { createFelt, tone, lean } from '../around.js';
import { measure } from '../felt.js';
import { glass } from '../mirror.js';
import { inSight } from '../unseen.js';
import { FLOOR_Y } from '../layout.js';
import { roomAt } from '../world.js';
import { soak } from '../turns.js';
import { thin } from '../detail.js';
import { groundOf } from './ground.js';
import { createSeating, createOwnSeat } from '../place.js';
import { renewer, dressed, discard, hairBox } from '../maker/renew.js';
import { read, write } from '../kept.js';

export const kept = (name, first = true) => { const v = read(name); return v == null ? first : v === 'yes'; }, keep = (name, on) => write(name, on ? 'yes' : 'no');

export async function createHome(person, env) {
  const { scene, lens, tracer, world, player, stepped = () => {}, calm = 1, look = null } = env, { id, light: L } = person, KEY = `${id}-sits`;
  const real = world && groundOf(world), out = () => h.mine || h.abroad, shapes = new Map(), ownSeat = createOwnSeat(id);
  const sum = new THREE.Color(), light = new THREE.Color(), own = new THREE.Color(...L.own), felt = createFelt(), to = new THREE.Vector3(), who = new THREE.Vector3(), view = new THREE.Frustum(), m = new THREE.Matrix4(), ball = new THREE.Sphere(new THREE.Vector3(), person.ball.r);
  const offer = on => { if (person.placeIn) { ownSeat.move(h.place); ownSeat(on ? h.place : null); } };      // their seat upstairs, for anybody while they are not on it. Downstairs createPlace does it
  const h = {
    get chair() { return ownSeat.now; },              // that seat
    // her: their figure. sits: whether they sit when at home. mine: you are them. risen: got up from their place. abroad: about the house, where drive() says. wait: until the light is measured again. busy: seconds they go on moving while nobody sees them.
    her: null, look, place: null, floor: 0, sits: kept(KEY), mine: false, risen: false, abroad: false, wait: 0, busy: 0, lit: false, level: 'high', world, calm, seating: world && createSeating(world),
    // At home they stand on the floor of their place. While you are them, or they are about the house, they walk on the real one.
    ground: Object.assign((x, z, y) => out() ? real(x, z, y) : h.floor, { wall: (x, z, y) => out() && real.wall(x, z, y), near: (x, z, y) => real?.near(x, z, y) ?? null, under: s => real?.under(s) ?? null, bed: s => real?.bed(s) ?? null, lap: s => real?.lap(s), tread: (x, z, y) => out() ? real.tread(x, z, y) : undefined, soft: (x, z, y) => out() ? real.soft(x, z, y) : 0 }),
    get him() { return h.her; }, get group() { return h.her.group; }, get motion() { return h.her.motion; }, get tall() { return h.her.tall; }, get share() { return h.her.share; }, get wears() { return h.her.closet.wears; }, get shine() { return light; }, get seated() { return h.sits; }, get up() { return !h.her.seated; },      // shine: the light they are drawn in now
    hairBox: () => hairBox(h.her), wear: v => h.her.wear(v),

    // ---- the figure
    add(her) { her.group.visible = false; scene.add(her.group); her.motion.onStep(() => { if (h.mine) stepped(); }); if (person.lighter) her.group.traverse(o => { if (o.isSkinnedMesh && person.lighter.includes(o.name)) shapes.set(o.geometry, { full: o.geometry.index, light: null }); }); return her; },
    // next: the figure that takes its place. It keeps the expression.
    drop(her, next = null) { if (her.face) { if (next?.face) next.face.feel = her.face.feel; her.face.dispose(); } her.group.traverse(o => shapes.delete(o.geometry)); discard(her.group); },
    // An expression that you chose, or that your camera sees, is yours and not theirs.
    ownFace() { const f = h.her.face; if (f) f.feel = f.drive = null; },
    // Another look from the character creator: a new figure takes the place of the old one, in the same clothes.
    remake: renewer(async l => dressed(await person.make(h.ground, calm, { shape: l, world }), () => h.her), (next, l) => { h.look = l; h.drop(h.her, next); h.her = h.add(next); h.detail(h.level); h.fresh(); if (!h.mine) h.settle(); }),
    // 'low' also has lighter shapes where that does not show.
    detail(to) { h.level = to; h.her.detail(to); for (const [s, k] of shapes) s.setIndex(to === 'low' ? k.light ??= thin(s, 0.006) : k.full); },
    fresh() { h.lit = false; h.wait = 0; }, hide() { h.group.visible = false; h.fresh(); },

    // How many seconds they take to sit down here or to get up, 0 if any will do. rest: as in src/rest.js.
    lasts: rest => h.her.motion.clip?.seconds({ seat: h.seating(rest), up: rest.up }) ?? 0,

    // ---- their place
    get door() { if (!h.place) return null; const { x, y, z, facing, step } = h.place; return { x: x + Math.sin(facing) * step, y, z: z + Math.cos(facing) * step, facing }; },      // where they get up and sit down
    spot: () => h.abroad ? { ...h.her.body } : h.door,
    sitDown: () => h.her.sit(h.place),
    free() {},                                          // on: you can walk where they were
    // At their place, at once. look: their room has another look now.
    settle(look) {
      if (look) { const p = person.placeIn(look); h.place = p ? { ...p, x: p.at[0], z: p.at[1], y: FLOOR_Y[1] + (p.y ?? 0) } : null; } h.free(out()); offer(out()); if (out()) return;
      h.hide(); if (!h.place) return; h.floor = h.place.y; h.arrange(); h.her.already(); soak(120, () => h.her.update(1 / 60));
    },
    arrange() { const { x, y, z, facing } = h.door; h.her.place(x, y, z, facing); if (h.sits && !h.risen) h.sitDown(); },
    seat(on) { if (on === h.sits) return; h.sits = on; keep(KEY, on); if (!h.place || h.mine || h.risen) return; h.busy = 4; if (!on) h.her.stand(); else h.sitDown() || h.her.again(); },

    // ---- going about the house on their own (src/life). rise(): they stand up, or sit down again. roam(true): from here on drive() says where they are.
    rise(on = true) { h.risen = on; h.busy = 4; if (on) h.her.stand(); else if (h.sits && h.place) h.sitDown() || h.her.again(); },
    roam(on) { h.abroad = on; h.wait = Math.min(h.wait, 0.1); h.free(on); offer(on); if (!on && h.place) { h.floor = h.place.y; h.rise(false); } return { ...h.her.body }; },
    // While nobody looks they are only moved, once their hands lie still where they sit. Up as well: they have to know, or they sit down on that seat again at home.
    drive(dt, now) { if (now.seen || now.rest.seat && h.her.motion.palms?.settled === false) return h.play(dt, { ...now, alone: true }); const { x, y, z, facing } = now.player; if (h.her.seated && !now.rest.seat) h.her.place(x, y, z, facing); Object.assign(h.her.body, { x, y, z, facing }); h.group.visible = false; },
    // You become them, or they go back to their place.
    away(on) { if (!on) h.ownFace(); h.mine = on; h.risen = h.abroad = false; h.settle(); if (on) h.hide(); },
    // You leave them where they are, sitting or standing, and they go on by themselves.
    stay() { h.ownFace(); h.mine = false; h.risen = h.abroad = true; offer(true); h.free(true); },
    // now: { player, rest, seen, who, felt, eye, alone }. alone: they walk by themselves, you are someone else.
    play(dt, now) {
      const { player, rest, seen, who = null } = now, given = L.given && !now.alone && now.felt; h.floor = player.y; h.wait = Math.min(h.wait, 0.12); h.her.update(dt, who, { player, seating: h.seating(rest) });
      h.group.visible = seen; if (seen || given) h.feel(dt, given || null, now.eye);
    },

    // ---- the picture
    // The lamps that reach them. Their colours skip the house's film look, which would bleach them.
    feel(dt, given = null, eye = lens.position) {
      const { group, body } = h.her, f = given ?? felt; if (given) tone(f.sum, own, L.keep ?? 0.25, L.low ?? 0.42, L.gain ?? 0.62, 1, sum);
      else if ((h.wait -= dt) <= 0) { h.wait = 0.5; tone(measure(tracer, [body.x, h.floor + (h.her.seated ? L.sit : L.stand), body.z + (L.ahead ?? 0)], felt).sum, own, L.keep ?? 0.25, L.low ?? 0.42, L.gain ?? 0.62, 1, sum); }
      const k = h.lit ? 1 - Math.exp(-dt * 4) : 1; light.lerp(sum, k); h.her.setLight(light); h.lit = true;
      to.copy(eye).sub(group.position).setY(0).normalize().multiplyScalar(L.near ?? 0.5).add(f.dir); to.y = Math.max(to.y, 0.35); h.her.sun.value.lerp(to.normalize(), k).normalize(); lean(h.her.sun, f, k);
    },
    before() {},                                        // before each picture at home
    // eyes: how high yours are above your feet. watch: whom to look at, or undefined for you, when you are near.
    update(dt, player, eyes, watch) {
      if (!h.place || h.abroad) return; h.busy -= dt; h.before(dt);
      // Drawn only when they could be seen: in the picture, and not behind a wall or a floor.
      const [x, z] = person.ball.at ?? [h.her.body.x, h.her.body.z]; ball.center.set(x, h.floor + person.ball.up, z); lens.updateMatrixWorld(); view.setFromProjectionMatrix(m.multiplyMatrices(lens.projectionMatrix, lens.matrixWorldInverse));
      h.group.visible = inSight(world, lens, view, glass, ball); if (!h.group.visible && h.busy < 0 && !h.her.motion.palms?.open) return;      // whoever has just sat down goes on until their hands lie still, so that they do by the time you come in
      h.her.update(dt, watch !== undefined ? watch : person.sees(roomAt(player.x, player.y + 0.5, player.z), player) ? who.set(player.x, player.y + eyes, player.z) : null); if (h.group.visible) h.feel(dt);
    },
  };
  Object.defineProperties(h, Object.getOwnPropertyDescriptors(person.own?.(h, { ...env, player }) ?? {}));
  if (person.place) { h.place = { ...person.place }; h.floor = h.place.y; }
  h.her = await (h.first ? h.first(look) : person.make(h.ground, calm, { shape: look, world }).then(h.add)); h.detail(h.level);
  return h;
}
