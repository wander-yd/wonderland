// Lotus at home: puts her at her place in each look of her room, in the light of that room.
// She looks at you when you come near. What else she does on her own, and when she gets up, comes from src/life.
import * as THREE from 'three';
import { glass } from '../mirror.js';
import { FLOOR_Y } from '../layout.js';
import { roomAt } from '../world.js';
import { soak } from '../turns.js';
import { thin } from '../detail.js';
import { FIRE, sources, flame } from '../light.js';
import { groundOf } from '../wander/walker.js';
import { clearBlock, createSeating, createOwnSeat } from '../place.js';
import { createLotus, OUTFITS } from './lotus.js';
import { renewer, discard, hairBox } from '../maker/renew.js';
import { note, recall } from '../wardrobe/pieces.js';
import { ready as brought } from '../wardrobe/brought.js';

const KEY = 'wonderland:lotus-sits', WEARS = 'wonderland:lotus-wears', FLOOR = FLOOR_Y[1];
const kept = () => { try { return localStorage.getItem(KEY) !== 'no'; } catch { return true; } };
const worn = () => { try { return recall(localStorage.getItem(WEARS)) ?? OUTFITS[0].id; } catch { return OUTFITS[0].id; } };

export async function createHome({ scene, lens, tracer, world, stepped = () => {}, calm = 1, look = null }) {
  await brought;                                                     // she may have gone to bed in imported clothes
  let floor = FLOOR, place = null, sits = kept(), wait = 0, lit = false, busy = 0, level = 'high', her, group, wears = worn(), mine = false, folded = 0, risen = false, abroad = false;
  // At home she stands on the floor of her place. While you are her, she walks on the real one.
  const real = world && groundOf(world), seating = world && createSeating(world), ground = Object.assign((x, z, y) => mine || abroad ? real(x, z, y) : floor, { wall: (x, z, y) => (mine || abroad) && real.wall(x, z, y), tread: (x, z, y) => mine || abroad ? real.tread(x, z, y) : undefined, soft: (x, z, y) => mine || abroad ? real.soft(x, z, y) : 0 });
  const hers = createOwnSeat();
  // The outfits she was modeled in are a figure each, made the first time she wears it. All share one place, one look and one way of moving.
  // Everything else in the closet goes over the first of them.
  const shapeFor = id => OUTFITS.some(o => o.id === id) ? id : OUTFITS[0].id, dressed = async id => { const l = await figure(shapeFor(id)); return await l.wear(id) ? l : null; };
  const all = new Set(), shapes = new Map(), closet = new Map(), figure = id => closet.get(id) ?? closet.set(id, make(id).catch(e => { closet.delete(id); throw e; })).get(id);
  async function make(outfit) {
    const its = look, l = await createLotus(ground, calm, { outfit, shape: its }); l.look = its; all.add(l); l.group.visible = false; scene.add(l.group); l.motion.onStep(() => { if (mine) stepped(); });
    l.group.traverse(o => { if (o.isSkinnedMesh && ['hair', 'jacket', 'shoe', 'bow'].includes(o.name)) shapes.set(o.geometry, { full: o.geometry.index, light: null }); });
    return l;
  }
  const put = l => { her = l; group = l.group; detail(level); };
  const sum = new THREE.Color(), light = new THREE.Color(), own = new THREE.Color(1, 0.97, 0.95), dir = new THREE.Vector3(), way = new THREE.Vector3(), to = new THREE.Vector3(), who = new THREE.Vector3(), view = new THREE.Frustum(), m = new THREE.Matrix4(), ball = new THREE.Sphere(new THREE.Vector3(), 0.95);

  const sitDown = () => { const { at: [x, z], facing, h, pose, back } = place; return her.sit({ x, y: floor, z, facing, h, pose, back, step: pose === 'kneel' ? -0.17 : place.step }); };
  // Her place in this look of the room, at once: used when the look changes.
  function settle(look) {
    place = look.lotus; if (world) { clearBlock(world, 'lotus', mine || abroad); hers(mine ? place : null); } if (mine || abroad) return;
    group.visible = false; lit = false; wait = 0; if (!place) return;
    her.keepFolded(place.tight); floor = FLOOR + place.y; const { at: [x, z], facing, h, pose, back } = place, d = pose === 'kneel' ? -0.17 : place.step;
    her.place(x + Math.sin(facing) * d, floor, z + Math.cos(facing) * d, facing);
    if (sits && !risen) { sitDown(); soak(90, () => her.update(1 / 60)); }
  }
  // Changes her clothes. She is drawn again at the same place, sitting or standing as she was.
  let asked = 0;
  async function wear(id) {
    const turn = ++asked; if (id === wears && her.closet.wears === id || !recall(note(id))) return; let next = await dressed(id); while (next && next.look !== look) next = await dressed(id); if (!next || turn !== asked) return;
    if (next === her) { wears = her.closet.wears; try { localStorage.setItem(WEARS, note(wears)); } catch { /* storage is off */ } return; }
    group.visible = false; wears = next.closet.wears; try { localStorage.setItem(WEARS, note(wears)); } catch { /* storage is off */ }
    put(next); if (place) settle({ lotus: place });
  }
  function seat(on) {
    if (on === sits) return; sits = on; try { localStorage.setItem(KEY, on ? 'yes' : 'no'); } catch { /* storage is off */ }
    if (!place || mine || risen) return; busy = 2; if (!on) return her.stand(); sitDown() || her.again();
  }
  // Getting up from her place and going about the house on her own (src/life). rise(): she stands up, or sits down again. roam(true): from here on drive() says where she is.
  function rise(on = true) { risen = on; busy = 4; if (on) her.stand(); else if (sits && place) sitDown() || her.again(); }
  function roam(on) { abroad = on; folded = place?.tight ?? 0; wait = Math.min(wait, 0.1); clearBlock(world, 'lotus', on); if (!on && place) { floor = FLOOR + place.y; her.keepFolded(place.tight); rise(false); } return { ...her.body }; }
  function drive(dt, now) { if (now.seen) play(dt, now); else { const { x, y, z, facing } = now.player; if (her.seated && !now.rest.seat) her.place(x, y, z, facing); Object.assign(her.body, { x, y, z, facing }); group.visible = false; } }      // up while nobody looks: they have to know, or they sit down on that seat again at home
  // The lamps that reach her. Her colours skip the house's film look, like Wander's.
  function feel(dt) {
    if ((wait -= dt) <= 0) {
      wait = 0.5; const p = [group.position.x, floor + (her.seated ? 0.8 : 1.15), group.position.z]; sum.setRGB(0.05, 0.05, 0.06); dir.set(0, 0.05, 0);
      for (const [s, c] of [...sources.map(s => [s, s.c]), [flame, FIRE]]) { const e = tracer.lamp(p, null, s); if (!e) continue; sum.r += e * c[0]; sum.g += e * c[1]; sum.b += e * c[2]; dir.addScaledVector(way.set(s.x - p[0], s.y - p[1], s.z - p[2]).normalize(), e); }
      const grey = Math.max(0.02, sum.r * 0.3 + sum.g * 0.59 + sum.b * 0.11); sum.multiplyScalar(1 / grey).lerp(own, 0.72).multiplyScalar(Math.min(1, 0.56 + 0.5 * grey)); dir.normalize();
    }
    const k = lit ? 1 - Math.exp(-dt * 4) : 1; light.lerp(sum, k); her.setLight(light); lit = true;
    to.copy(lens.position).sub(group.position).setY(0).normalize().multiplyScalar(0.5).add(dir); to.y = Math.max(to.y, 0.35); her.sun.value.lerp(to.normalize(), k).normalize();
  }
  // You become her, or she goes back to her place.
  function away(on) { mine = on; folded = 0; risen = abroad = false; settle({ lotus: place }); if (on) { group.visible = false; lit = false; wait = 0; } }
  // You leave her where she is, sitting or standing, and she goes on by herself (src/life). From here on drive() says where she is.
  function stay() { mine = false; risen = abroad = true; hers(null); clearBlock(world, 'lotus', true); }
  // Where she is, a step in front of her seat.
  const door = () => { if (!place) return null; const { at: [x, z], facing, pose } = place, d = pose === 'kneel' ? -0.17 : place.step; return { x: x + Math.sin(facing) * d, y: FLOOR + place.y, z: z + Math.cos(facing) * d, facing }; };
  const spot = () => { if (abroad) return { ...her.body }; const { at: [x, z], facing } = place, d = place.step ?? 0.4; return { x: x + Math.sin(facing) * d, y: FLOOR, z: z + Math.cos(facing) * d, facing }; };
  function play(dt, { player, rest, seen, who = null }) {
    const out = ['forest', 'petyard'].includes(roomAt(player.x, player.y + 0.5, player.z).id); folded += ((out ? 0 : 0.7) - folded) * (1 - Math.exp(-dt * 3)); her.keepFolded(folded);      // indoors her wings stay half folded
    floor = player.y; wait = Math.min(wait, 0.12); her.update(dt, who, { player, seating: seating(rest) }); group.visible = seen; if (seen) feel(dt);
  }
  function update(dt, player, camera, watch) {
    if (!place || abroad) return; busy -= dt;
    // Drawn only when she could be seen: through the windows, or from upstairs close by.
    const spot = roomAt(player.x, player.y + 0.5, player.z), out = spot.id === 'forest' || spot.id === 'petyard';
    ball.center.set(group.position.x, floor + 0.75, group.position.z); view.setFromProjectionMatrix(m.multiplyMatrices(lens.projectionMatrix, lens.matrixWorldInverse));
    group.visible = (out || player.y > 1.9 && Math.hypot(player.x - group.position.x, player.z - group.position.z) < 10) && (view.intersectsSphere(ball) || glass.sees(ball));
    if (!group.visible && busy < 0) return;
    her.update(dt, watch !== undefined ? watch : spot.id === 'lotus' ? who.set(player.x, player.y + camera.eye, player.z) : null); if (group.visible) feel(dt);
  }
  // 'low' also has a lighter body where that does not show.
  function detail(to) { level = to; her.detail(to); for (const [s, k] of shapes) s.setIndex(to === 'low' ? k.light ??= thin(s, 0.006) : k.full); }
  // Another look: all her figures are made again, the one she wears first.
  const remake = renewer(async l => {
    const was = look, had = new Map(closet); look = l; closet.clear();
    try { for (;;) { const w = wears, next = await dressed(w); if (w === wears) return next; } } catch (e) { look = was; closet.clear(); for (const [k, v] of had) closet.set(k, v); throw e; }
  }, next => { for (const l of all) if (l.look !== look) { l.group.traverse(o => shapes.delete(o.geometry)); discard(l.group); all.delete(l); } put(next); lit = false; wait = 0; if (place && !mine) settle({ lotus: place }); });
  put(await dressed(wears).catch(e => { if (wears === OUTFITS[0].id) throw e; wears = OUTFITS[0].id; return dressed(wears); }));
  return { rise, roam, drive, stay, get up() { return !her.seated; }, get door() { return door(); }, get motion() { return her.motion; }, remake, get tall() { return her.tall; }, hairBox: () => hairBox(her), settle, seat, wear, away, spot, play, update, detail, get seated() { return sits; }, get wears() { return wears; }, get her() { return her; } };
}
