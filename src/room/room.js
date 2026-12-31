// 換佈置：收走舊的家具和燈，放上新的。
// Puts one look on a room and takes the last one off again: furniture, light,
// lamps, seats and what you bump into.
import * as THREE from 'three';
import { furnish } from '../world.js';
import { thicken } from '../bumps.js';
import { shapesOf, upstairs } from './shapes-of.js';
import { sources, asSource } from '../light.js';
import { furniture, seats, FLOOR_Y } from '../layout.js';
import { drawShapes, drawGlows, dimmer } from '../draw.js';
import { drawShadows, shadowsOf } from '../shadows.js';
import { propKit, settle, butterfly } from './kit.js';
import { styles, PICTURE } from './styles.js';

const walls = new Map();                                             // what stops light in each room
// Tells the tracer what stands in the house now.
export const stops = (tracer, house) => tracer.refill([...house.occluders, ...[...walls.values()].flat()]);
// id: which room. at: the folder of its looks. sign: the thing by the door that shows and changes the look.
const DIM = 0.22;                                                    // the small things have light of their own, worked out without the lamps' baked light
export function createRoom({ id, at, sign, dark: isDark, scene, world, house, drawn, tracer, sharp }) {
  let on = null, lit = !isDark, dayDim = DIM;
  const swap = (list, old, now) => { for (const v of old ?? []) list.splice(list.indexOf(v), 1); list.push(...now); return now; };
  const frame = sign(); scene.add(frame.group);
  // Its lamps, all together. The other light is fetched the first time.
  const unpack = text => Uint8Array.from(atob(text), c => c.charCodeAt(0));
  function shine() {
    const low = lit ? 1 : Math.max(DIM * (dayDim < DIM ? dayDim / DIM : 1), dayDim);
    const { look, main, glows, small, lamps, shapes } = on, light = lit ? look.light : look.unlit;
    const own = unpack(light.own.data); for (const { a, from } of main.userData.lights) { a.array.set(own.subarray(from * 4, from * 4 + a.array.length)); a.needsUpdate = true; }
    drawn.relight(id, light.rest); glows.visible = lit; for (const s of lamps) { s.full ??= s.p; s.p = lit ? s.full : 0; }
    small.group.traverse(o => { for (const m of [o.material ?? []].flat()) if (!m.userData.own) { m.userData.full ??= m.color.clone(); m.color.copy(m.userData.full).multiplyScalar(low); } });
    dimmer(main, shapes.groups, ['glow', 'shade'].filter(m => shapes.groups[m]).map(mat => ({ s: 'all', mat, from: 0, to: shapes.groups[mat].pos.length / 3 })))('all', lit);
  }
  async function lamps(want) { if (!want) on.look.unlit ??= await on.look.dim(); lit = want; shine(); }
  function wear(look) {
    const shapes = shapesOf(look), was = on, blocks = upstairs(look.blocks), F = FLOOR_Y[look.floor ?? 1], kit = propKit(THREE, F), play = look.props(THREE, kit);
    const small = settle(THREE, kit.G, look.lamps, look.fill, F), group = new THREE.Group();
    const main = drawShapes(shapes, sharp, look.light.own, `${at}/${look.id}`), glows = drawGlows(shapes); group.add(main, small.group, glows, drawShadows(shadowsOf(blocks, world.blocks)));
    if (was) { scene.remove(was.group); was.group.traverse(o => { o.geometry?.dispose(); if (o.userData.shared) return; for (const m of [o.material ?? []].flat()) { m.map?.dispose(); m.dispose(); } }); }
    const put = furnish(blocks);
    on = { look, group, small, uses: kit.uses, play, main, glows, shapes, blocks: swap(furniture, was?.blocks, blocks), seats: swap(seats, was?.seats, upstairs(look.seats)), lamps: swap(sources, was?.lamps, upstairs(look.lamps).map(asSource)) };
    for (const k in put) swap(world[k], was?.put[k], put[k]);
    const more = thicken(world, shapes); for (const k in more) put[k] = [...put[k], ...more[k]]; on.put = put;
    walls.set(id, shapes.occluders); stops(tracer, house); lit ||= !look.unlit; shine(); scene.add(group); frame.show(look);
  }
  return { wear, lamps, tiles: frame.tiles, daylight(k) { dayDim = k; if (on && !lit) shine(); }, get group() { return on?.group; }, get main() { return on?.main; }, get look() { return on?.look; }, get moves() { return on?.shapes.moves; }, get uses() { return on?.uses ?? []; }, get shapes() { return on?.shapes; }, update(t, seen = true) { on?.small.move(t); if (seen) on?.play?.(t); } };   // props() may return what plays on its screens
}

// Three small butterflies in a frame. The one that glows is how the room looks now.
export function hangPicture() {
  const c = document.createElement('canvas'); c.width = 660; c.height = 300; const map = new THREE.CanvasTexture(c); map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 8;
  const group = new THREE.Group(), { at, w, h } = PICTURE, edge = new THREE.MeshBasicMaterial({ color: 0x24170f }), flat = new THREE.MeshBasicMaterial({ map });
  const box = new THREE.Mesh(new THREE.BoxGeometry(w + 0.05, h + 0.05, 0.03), edge), art = new THREE.Mesh(new THREE.PlaneGeometry(w, h), flat); art.position.z = 0.017; group.add(box, art); group.position.set(at[0], 3 + at[1], at[2] + 0.017);
  const ink = { study: '#1a161b', water: '#2a7f86', snow: '#ffffff' }, glow = { study: '#e2a24c', water: '#7fdcdc', snow: '#a9c4ea' };
  function show(look) {
    const g = c.getContext('2d'); g.globalAlpha = 1; g.fillStyle = '#cdbf9f'; g.fillRect(0, 0, 660, 300);
    styles.forEach(({ id }, i) => {
      const x = 115 + i * 215, mine = id === look.id;
      if (mine) { const r = g.createRadialGradient(x, 150, 10, x, 150, 112); r.addColorStop(0, glow[id]); r.addColorStop(0.55, glow[id]); r.addColorStop(1, 'rgba(255,255,255,0)'); g.globalAlpha = 1; g.fillStyle = r; g.fillRect(x - 112, 38, 224, 224); }
      const s = mine ? 200 : 150; g.globalAlpha = mine ? 1 : 0.5; g.drawImage(butterfly(256, null, ink[id]), x - s / 2, 146 - s / 2, s, s);
    });
    g.globalAlpha = 1; map.needsUpdate = true; flat.color.setRGB(...look.fill.map(v => 0.62 + v * 0.6));
  }
  return { group, show, tiles: styles.map(({ id }, i) => ({ id, at: [at[0] + ((115 + i * 215) / 660 - 0.5) * w, 3 + at[1], at[2]], w: 0.1, h: 0.13 })) };
}
