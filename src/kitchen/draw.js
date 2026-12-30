// 把廚房放進畫面，並開關冰箱門。
// Puts the kitchen in the scene, and opens and shuts the fridge.
import * as THREE from 'three';
import { drawShapes } from '../draw.js';
import { fridge, openLeaf } from './kitchen.js';
import { relief } from './surface.js';
import { bytes as read } from '../bytes.js';
import * as light from './light.js';
import { createMix, mixInto } from '../lamps/mix.js';

const REACH = 1.5, LEAVE = 2.6, SECONDS = 0.75, BODY = 0.26;

export function drawKitchen({ scene, world, house, sharp }) {
  const { kitchen } = house, part = n => drawShapes(kitchen[n], sharp, light[n], 'kitchen/' + n), group = new THREE.Group();
  const fixed = part('fixed'), small = part('small'), cold = part('cold'), leaf = part('door'), door = new THREE.Group();
  leaf.position.set(...fridge.hinge.map(v => -v)); door.add(leaf); door.position.set(...fridge.hinge); cold.visible = false;
  group.add(fixed, small, cold, door); scene.add(group);

  // The door has its light worked out twice, shut and open. In between the two are mixed.
  const unpack = ({ data }) => read(data), shut = unpack(light.door), bytes = unpack(light.doorOpen), into = to => createMix(to.slice(), (v, ...c) => to.set(c, v * 4), () => set(share));
  const mixes = { fixed: mixInto(fixed.userData.lights, unpack(light.fixed)), small: mixInto(small.userData.lights, unpack(light.small)), cold: mixInto(cold.userData.lights, unpack(light.cold)), door: into(shut), doorOpen: into(bytes) };
  const spill = glow(); group.add(spill);
  // Where its handle is, shut and now.
  const handle = [2 * (fridge.front[0] - fridge.hinge[0]) - 0.07, 1.18, fridge.front[1] - fridge.hinge[2] + 0.04], hand = [0, 0, 0];
  let share = 0, want = 0, block = null;
  const set = v => {
    share = v; const k = v * v * (3 - 2 * v);
    const a = door.rotation.y = fridge.open * k, [x, y, z] = handle; hand[0] = fridge.hinge[0] + x * Math.cos(a) + z * Math.sin(a); hand[1] = y; hand[2] = fridge.hinge[2] - x * Math.sin(a) + z * Math.cos(a); cold.visible = v > 0; spill.visible = v > 0; spill.material.opacity = 0.5 * k;
    leaf.userData.lights.forEach(({ a, from }) => { for (let j = 0; j < a.array.length; j++) a.array[j] = shut[from * 4 + j] + (bytes[from * 4 + j] - shut[from * 4 + j]) * k; a.needsUpdate = true; });
  };
  // The open door is something to bump into, but only once nobody stands in its way.
  const clear = p => p.x - BODY > openLeaf.x1 || p.x + BODY < openLeaf.x0 || p.z - BODY > openLeaf.z1 || p.z + BODY < openLeaf.z0;
  const bump = p => {
    if (want && !block && clear(p)) world.solids.push(block = { ...openLeaf, solid: true });
    if (!want && block) { world.solids.splice(world.solids.indexOf(block), 1); block = null; }
  };
  set(0);
  const far = p => Math.abs(p.y) > 0.5 ? Infinity : Math.hypot(p.x - fridge.front[0], p.z - fridge.front[1]);
  return {
    group, mixes, daylit: { fixed, small, door: leaf }, meshes: { fixed, small, cold, door: leaf },
    detail: on => { small.visible = on; }, relief: on => { relief.value = on ? 1 : 0; },
    fridge: {
      box: [fridge.hinge[0], 0, fridge.hinge[2], 2 * fridge.front[0] - fridge.hinge[0], 1.8, fridge.front[1] + 0.03],
      set, hand, get open() { return want === 1; },
      inReach: p => p.z > fridge.front[1] && p.x > 12 && far(p) < REACH,
      toggle: () => { want = 1 - want; },
      update: (dt, p, quick) => {
        if (want && far(p) > LEAVE) want = 0;                            // it falls shut when you walk away
        bump(p);
        if (share !== want) set(quick ? want : want ? Math.min(1, share + dt / SECONDS) : Math.max(0, share - dt / SECONDS));
      },
    },
  };
}

// The pale light that falls out of the open fridge onto the floor.
function glow() {
  const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'), r = g.createRadialGradient(32, 18, 1, 32, 18, 31);
  r.addColorStop(0, 'rgba(255,226,180,.5)'); r.addColorStop(0.45, 'rgba(255,226,180,.16)'); r.addColorStop(1, 'rgba(255,226,180,0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64);
  const m = new THREE.Mesh(new THREE.PlaneGeometry(1.8, 1.8), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
  m.rotation.x = -Math.PI / 2; m.position.set(fridge.front[0] + 0.2, 0.012, fridge.front[1] + 0.5); m.visible = false; m.renderOrder = 1; return m;
}
