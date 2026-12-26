// Wander 本人：載入模型，坐、站、走、眨眼、看人。
// Wander: puts his figure where the player is, or where he is at home (home.js), in the light of the room he stands in.
import { readModel } from '../model.js';
import * as THREE from 'three';
import { tone, lean } from '../around.js';
import { GROUND_Y } from '../world.js';
import { FLOOR_Y } from '../layout.js';
import { snowY } from '../house.js';
import { createSeating } from '../place.js';
import { resize, sized, createKnees } from '../shape.js';
import { buildFigure } from './figure.js';
import { createMotion, MANNER } from './motion.js';
import { createSprings } from './springs.js';
import { dressUp } from '../wardrobe/wearers.js';
import { make } from '../maker/make.js';
import { hairChains } from '../maker/heads.js';
import { createFace } from '../face/face.js';

// 身高的比例，1 是模型原本的大小。
export const TALL = 1;                                         // he is modeled at his real size: 167 cm and the soles of his shoes
// The top of what a foot at x, z would land on, when the body is at height y. Real stair treads, not the slope the player glides on.
export const groundOf = world => {
  const steps = world.blocks.filter(b => b.kind === 'step'), things = world.solids;
  // The stairs one by one, in flights: n counts up along x or z.
  const flights = (world.ramps ?? []).map(r => { const list = steps.filter(b => b.x0 >= r.x0 - 1e-6 && b.x1 <= r.x1 + 1e-6 && b.z0 >= r.z0 - 1e-6 && b.z1 <= r.z1 + 1e-6), a = r.axis; list.sort((p, q) => p[a + '0'] - q[a + '0']); const all = list.map((b, n) => ({ ...b, axis: a, flight: r, n, y: b.yA, mid: (b[a + '0'] + b[a + '1']) / 2, deep: b[a + '1'] - b[a + '0'], next: by => all[n + by] })); return all; }).flat();
  const ground = (x, z, y) => {
    let top = GROUND_Y; const see = (b, h) => { if (h > top && h <= y + 0.34 && x >= b.x0 && x <= b.x1 && z >= b.z0 && z <= b.z1) top = h; };
    for (const s of world.surfaces) see(s, s.y); for (const s of steps) see(s, s.yA);
    if (y > top + 0.3) for (const b of things) if (b.y1 > top + 0.35 && b.y1 <= y + 0.06 && x > b.x0 - 0.02 && x < b.x1 + 0.02 && z > b.z0 - 0.02 && z < b.z1 + 0.02) top = b.y1;      // on top of furniture
    return top;
  };
  ground.wall = (x, z, y) => world.solids.some(b => x > b.x0 - 0.05 && x < b.x1 + 0.05 && z > b.z0 - 0.05 && z < b.z1 + 0.05 && b.y1 > y + 0.36 && b.y0 < y + 1);
  // How far the snow comes up over the ground that feet stand on.
  ground.soft = (x, z, y) => y < GROUND_Y + 0.02 ? Math.max(0, snowY(x, z) - GROUND_Y) : 0;
  // The stair at this spot, or nothing.
  ground.tread = (x, z, y) => flights.find(t => x >= t.x0 && x <= t.x1 && z >= t.z0 && z <= t.z1 && Math.abs(t.y - y) < 0.4);
  return ground;
};
const hair = names => names.map(n => ({ names: [n], stiff: 9, drag: 0.22, fall: 0, sway: 0.35, limit: 0.3, hair: true }));

// Clothes one can sit in anyhow, with a knee up. In anything else, like a skirt from the closet, the knees stay together.
const EASY = new Set(['jacket', 'coat', 'knit', 'pyjamas', 'apron']), easy = w => typeof w === 'string' ? EASY.has(w) : ['bottom', 'top', 'outer'].every(s => !w?.[s] || EASY.has(w[s]));

export async function createWander(world, calm = 1, shape = null) {
  const base = new URL('./', import.meta.url).href;
  const data = await readModel(base + 'wander.json'), made = await make('wander', [data], shape), fig = await buildFigure(resize(data, TALL * made.k), base, made.blink ?? { from: 'face.webp', to: 'shut.webp' }), { group } = fig, ground = groundOf(world), knees = createKnees(fig), motion = createMotion(fig, ground, sized(made.manner({ ...MANNER, hang: -2.5 }), made.k)), closet = dressUp(fig, 'wander', 'jacket', made.fit, motion);
  // Another face, other eyes or another skin tone from the character creator is a picture of its own: that one only blinks.
  const face = made.blink ? null : await createFace(fig, 'wander').catch(e => { console.warn('no moving face:', e); return null; });
  let seat = null, me = { x: 0, y: 0, z: 0, facing: 0 };
  // The extension stays behind his back, off the floor, and beside him when he sits or lies.
  const keep = side => (p, i) => {
    const s = Math.sin(me.facing), c = Math.cos(me.facing), dx = p.x - me.x, dz = p.z - me.z; let x = dx * c - dz * s, z = dx * s + dz * c;
    const k = seat ? motion.state.k : 0, on = seat ? seat.y + seat.h : 0;
    if (k > 0.5) {
      const d = seat.drape;
      if (seat.pose === 'lie') { p.y = Math.max(p.y, on + 0.03); x = Math.max(x, 0.16 + 0.05 * i); }
      else if (d.over) {                             // a chair: over the top of its back, then down behind it
        z = Math.max(-0.19 - 0.17 * (i + 1), -d.rear - 0.07); x = Math.min(0.14, Math.max(x, -0.02)); if (z > -d.rear - 0.03) p.y = Math.max(p.y, d.top + 0.05);
      } else { z = i ? Math.max(z, -d.front + 0.05) : Math.min(-0.15, Math.max(z, -d.front + 0.03)); x = Math.max(x, i ? 0.3 + 0.07 * i : 0.17); }
      const a = me.x + x * c + z * s, b = me.z - x * s + z * c; if (seat.pose !== 'lie') p.y = Math.max(p.y, under(a, b, on) + 0.035);
    } else { z = Math.min(z, -0.15 - 0.012 * i); p.y = Math.max(p.y, ground(p.x, p.z, me.y) + 0.04); }
    p.x = me.x + x * c + z * s; p.z = me.z - x * s + z * c;
  };
  const room = y => closet.body.wide(y / closet.scale).map((v, i) => v * closet.scale + (i === 2 ? -closet.room : closet.room));
  const springs = createSprings(fig, [...(made.hair ? hairChains(made.hair, fig, { calm, room, seat: () => seat }) : [...hair(['hairF', 'hairB', 'hairL', 'hairR']), { names: ['ahoge'], hair: true, stiff: 14, drag: 0.12, fall: 0, sway: 1.2 * calm, limit: 0.45 }]), { names: ['charm'], stiff: 0.6, drag: 0.06, fall: 9, limit: 0.9, sway: 0 },
    { names: [0, 1, 2, 3, 4].map(i => 'extA' + i), stiff: 1.6, drag: 0.15, fall: 1.7, limit: 0.95, sway: 0.7 * calm, keep: keep(1) }, { names: [0, 1, 2, 3].map(i => 'extB' + i), stiff: 1.9, drag: 0.17, fall: 1.6, limit: 0.95, sway: 0.9 * calm, keep: keep(1) }]);
  springs.guard = motion.guard;

  const light = new THREE.Color(1, 1, 1), want = new THREE.Color(), own = new THREE.Color(1, 0.96, 0.92), to = new THREE.Vector3(); let lit = false;
  // His colours skip the house's film look, which would bleach his skin and the purple.
  // sum and dir: the lamps that reach him, as main.js already works them out.
  function feel(dt, felt, eye) {
    const { sum, dir } = felt, k = lit ? 1 - Math.exp(-dt * 4) : 1;
    light.lerp(tone(sum, own, 0.2, 0.36, 0.72, 1, want), k); fig.setLight(light); lit = true;
    to.copy(eye).sub(group.position).setY(0).normalize().multiplyScalar(0.35).add(dir); to.y = Math.max(to.y, 0.35); to.normalize();      // some of it always comes from where you look
    fig.sun.value.lerp(to, k).normalize(); lean(fig.sun, felt, k);
  }
  const seating = createSeating(world);
  // How the extension can lie at this seat: beside him where the seat goes on, otherwise over the chair's back.
  const items = () => world.blocks.filter(b => b.kind === 'item'), inside = (b, x, z) => x > b.x0 && x < b.x1 && z > b.z0 && z < b.z1;
  const under = (x, z, on) => items().reduce((y, b) => inside(b, x, z) && b.y1 < on + 0.2 && b.y1 > y ? b.y1 : y, ground(x, z, on - 0.3));
  const drapes = new Map(), drape = s => {
    if (!drapes.has(s)) {
      const sn = Math.sin(s.facing), c = Math.cos(s.facing), on = FLOOR_Y[s.f] + s.h, at = (x, z) => [s.at[0] + x * c + z * sn, s.at[1] - x * sn + z * c], back = z => items().find(b => inside(b, ...at(0, z)) && b.y1 > on + 0.25 && b.y0 < on + 0.5);
      let front = 0.6, rear = 0, top = 0; for (let z = 0.1; z < 0.8; z += 0.02) { const b = back(-z); if (b) { if (!rear) front = z; rear = z; top = Math.max(top, b.y1); } else if (rear) break; }
      const beside = items().some(b => inside(b, ...at(0.45, 0)) && Math.abs(b.y1 - on) < 0.12), wall = rear && ground.wall(...at(0, -rear - 0.12), on);
      drapes.set(s, { over: !!rear && !beside && !wall, front, rear, top });
    }
    return drapes.get(s);
  };
  // At home he turns his head to you when you come near. While he is you, he looks where he goes.
  const gaze = { yaw: 0, pitch: 0, vy: 0, vp: 0 }; let eyes = null; const head = new THREE.Vector3(), D = Math.PI / 180, clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  function look(dt, who) {
    eyes = null;
    if (motion.hold || motion.live?.head) { Object.assign(gaze, { yaw: 0, pitch: 0, vy: 0, vp: 0 }); return; }      // posed by hand: the head stays as it was put
    let yaw = 0, pitch = 0;
    if (who) {
      fig.bones.head.getWorldPosition(head); const dx = who.x - head.x, dz = who.z - head.z, flat = Math.hypot(dx, dz), a = Math.atan2(dx, dz) - me.facing, side = Math.atan2(Math.sin(a), Math.cos(a));
      if (flat < 3.2 && Math.abs(side) < 115 * D) { yaw = clamp(side, -52 * D, 52 * D); pitch = clamp(-Math.atan2(who.y - head.y - 0.06, flat), -22 * D, 20 * D); eyes = [(side - gaze.yaw) / (30 * D), (gaze.pitch - pitch) / (18 * D)]; }      // the eyes get there before the head
    }
    const n = Math.max(1, Math.ceil(dt * 120)), h = dt / n; for (let i = 0; i < n; i++) { gaze.vy += ((yaw - gaze.yaw) * 22 - gaze.vy * 9.4) * h; gaze.vp += ((pitch - gaze.pitch) * 22 - gaze.vp * 9.4) * h; gaze.yaw += gaze.vy * h; gaze.pitch += gaze.vp * h; }
    const { neck, head: top } = fig.bones; neck.rotation.y += gaze.yaw * 0.32; top.rotation.y += gaze.yaw * 0.68; neck.rotation.x += gaze.pitch * 0.3; top.rotation.x += gaze.pitch * 0.7;
  }
  let next = 2.5, blink = 0, lying = 0, x0 = null, z0 = null;
  // who: the eyes he may look at, or null.
  function update(dt, player, rest, felt, eye, who = null) {
    me = player; if (rest?.seat && rest.seat !== seat?.on) motion.manner.casual = easy(closet.wears); seat = seating(rest); if (seat) seat.on = rest.seat; if (seat) seat.drape = drape(rest.seat);
    if (x0 !== null && Math.hypot(player.x - x0, player.z - z0) > 0.9) springs.reset(); x0 = player.x; z0 = player.z;
    motion.update(dt, player, seat, calm); look(dt, who); knees.update(); closet.update(dt, Math.min(1, (seat?.share ?? 0) * 1.5), calm); group.updateMatrixWorld(true); springs.update(dt, seat); feel(dt, felt, eye);
    const act = motion.act; lying = seat?.pose === 'lie' && !seat.tv && seat.share === 1 ? lying + dt : 0;
    if (face) { face.update(dt, { shut: lying > 2.5 || !!act?.shut, talk: act?.name === 'talk', look: eyes, act: act?.name, calm: !calm }); return; }
    if ((next -= dt) < 0) { blink = 0.13; next = Math.random() < 0.15 ? 0.28 : 2.2 + Math.random() * 3.6; } blink -= dt;
    fig.shut(blink > 0 || lying > 2.5 || !!motion.act?.shut);
  }
  // How much work he is: high moves everything, medium leaves the hair still, low also stops the extension and charm and drops the ink line.
  function detail(level) { springs.only(level === 'high' ? null : level === 'medium' ? c => !c.hair : () => false); group.getObjectByName('ink').visible = level !== 'low'; closet.detail(level); }
  return { ...fig, face, tall: made.k, closet, wear: closet.wear, motion, springs, knees, gaze, update, detail, drape };
}
