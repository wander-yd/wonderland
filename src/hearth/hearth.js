// 壁爐的火：點火、滅火、加柴，柴燒完會慢慢變成炭。
// The fire: lit, fed, burning down to embers, put out. The flames, the light on the house and the people, and the sound all follow `level`.
//
//   const hearth = createHearth({ scene, flames, heard, changed })
//   hearth.level      how high it burns, 0 to 1.   hearth.lit, hearth.fuel (0 to 1)
//   hearth.light(on)  lights it or puts it out.    hearth.feed()  one more log
//   hearth.step(dt)   once a picture
// The light baked for the fire is a colour of its own (src/lamps/mix.js), so it only has to be turned up and down: clock.flicker in src/materials.js, flame.p in src/light.js.
import * as THREE from 'three';
import { fire } from '../layout.js';
import { flame } from '../light.js';
import { clamp, smooth } from '../maths.js';
import { readData, write } from '../kept.js';

// 可以改：BURN 是一爐滿滿的柴燒幾分鐘變成炭，LOG 是加一塊柴多幾成，EMBERS 是只剩炭時還有多亮。
const BURN = 25, LOG = 0.45, EMBERS = 0.16, SPARKS = 22;
export const recall = store => { const o = readData('hearth', store); return { lit: o?.lit !== false, fuel: Number.isFinite(o?.fuel) ? clamp(o.fuel, 0, 1) : 1 }; };
// How high it burns with so much wood: nearly full until the last third.
export const burns = fuel => EMBERS + (1 - EMBERS) * smooth(fuel, 0.02, 0.4);

// Each side of a lump gets its own brightness, the lower ones less, so that it looks round without a lamp.
const shaded = g => { const p = g.attributes.position, col = []; for (let i = 0; i < p.count; i += 3) { const up = (p.getY(i) + p.getY(i + 1) + p.getY(i + 2)) / 3, side = (p.getX(i) + p.getX(i + 1) + p.getX(i + 2)) / 3, v = 0.62 + 0.42 * up + 0.2 * side; for (let k = 0; k < 9; k++) col.push(v); } return g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); };

export function createHearth({ scene, flames, heard = () => {}, changed = () => {} }) {
  const s = recall(), full = flame.p; let level = s.lit ? burns(s.fuel) : 0, told = level, saved = s.fuel, hot = level, flare = 0, time = 0, kept = 0, turn = 3;
  const [X, Y, Z] = fire.logs, keep = () => { saved = s.fuel; write('hearth', { lit: s.lit, fuel: Math.round(s.fuel * 100) / 100 }); };
  // The embers under the logs: small lumps that glow by themselves, and grey ash round them.
  const lumps = 170, coal = new THREE.InstancedMesh(shaded(new THREE.IcosahedronGeometry(1, 0)), new THREE.MeshBasicMaterial({ toneMapped: false, vertexColors: true }), lumps), m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), at = [], c = new THREE.Color(), rnd = i => { const v = Math.sin(i * 91.7 + 4.1) * 43758.5; return v - Math.floor(v); };
  for (let i = 0; i < lumps; i++) { const a = i * 2.4 + rnd(i), r = Math.sqrt((i + 0.5) / lumps), w = 0.009 + 0.014 * rnd(i + 400); at.push({ far: r, beat: rnd(i + 600) * 6.28, ash: rnd(i + 800) }); m.compose(new THREE.Vector3(X + Math.cos(a) * r * 0.15, Y + 0.02 + 0.045 * (1 - r) + w * 0.4, Z + Math.sin(a) * r * 0.32), q.setFromEuler(e.set(a, r * 5, a * 2)), new THREE.Vector3(w * 1.2, w * 0.7, w)); coal.setMatrixAt(i, m); coal.setColorAt(i, c.set(0x110d0b)); } coal.name = 'embers'; scene.add(coal);
  // Sparks after a log or a poke.
  const pos = new Float32Array(SPARKS * 3).fill(-99), way = Array.from({ length: SPARKS }, () => ({ t: 9, v: [0, 0, 0] })), sparks = new THREE.Points(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(pos, 3)), new THREE.PointsMaterial({ color: 0xffb050, size: 0.012, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false })); sparks.frustumCulled = false; sparks.visible = false; sparks.renderOrder = 4; scene.add(sparks);
  const spray = () => { way.forEach((w, i) => { w.t = -rnd(i + time) * 0.25; w.v = [(Math.random() - 0.35) * 0.35, 0.5 + Math.random() * 0.8, (Math.random() - 0.5) * 0.5]; pos.set([X, Y + 0.15, Z + (Math.random() - 0.5) * 0.4], i * 3); }); sparks.visible = true; };
  const hearth = {
    get level() { return level; }, get lit() { return s.lit; }, get fuel() { return s.fuel; }, get low() { return s.lit && s.fuel < 0.3; },
    light(on = !s.lit) { if (on === s.lit) return; s.lit = on; if (on) { s.fuel = Math.max(s.fuel, 0.6); flare = 0.5; } keep(); },
    feed() { s.fuel = Math.min(1, s.fuel + LOG); if (s.lit) { flare = 1; spray(); } keep(); },
    reset() { s.lit = true; s.fuel = 1; keep(); },
    // flicker: how the flames waver now, about 1.
    step(dt, flicker = 1) {
      time += dt; if (s.lit) { s.fuel = Math.max(0, s.fuel - dt / BURN / 60); if (Math.abs(saved - s.fuel) > 0.02 && (kept += dt) > 20) { kept = 0; keep(); } }
      flare = Math.max(0, flare - dt * 0.6); const want = s.lit ? Math.min(1.12, burns(s.fuel) + 0.18 * flare) : 0; level += (want - level) * (1 - Math.exp(-dt * (want > level ? 0.9 : s.lit ? 0.7 : 2.6))); if (Math.abs(want - level) < 0.003) level = want;
      hot += ((s.lit ? 1 : 0) - hot) * (1 - Math.exp(-dt * (s.lit ? 0.8 : 0.35))); flame.p = full * level;
      flames.group.visible = level > 0.02; flames.power.value = smooth(level, 0, 0.45); const tall = 0.3 + 0.7 * smooth(level, EMBERS * 0.8, 1); flames.group.scale.set(1, tall, 0.55 + 0.45 * tall);
      if ((turn = (turn + 1) % 4) === 0 && (hot > 0.004 || coal.userData.on)) {      // every fourth picture is enough for a slow glow
        coal.userData.on = hot > 0.004; at.forEach(({ far, beat, ash }, i) => { const grey = 0.01 + 0.03 * ash ** 3, k = Math.max(0, hot * 1.1 - 0.1) * (1 - 0.6 * far) * (0.72 + 0.28 * Math.sin(time * 1.3 + beat)); coal.setColorAt(i, c.setRGB(grey + 1.9 * k ** 1.2, grey * 0.8 + 0.55 * k ** 1.9, grey * 0.62 + 0.03 * k ** 3)); }); coal.instanceColor.needsUpdate = true; }
      if (sparks.visible) { let any = false; way.forEach((w, i) => { w.t += dt; if (w.t > 0 && w.t < 1.1) { any = true; for (let k = 0; k < 3; k++) pos[i * 3 + k] += w.v[k] * dt * (k === 1 ? 1 - w.t * 0.5 : 1); pos[i * 3] = Math.min(pos[i * 3], X + 0.24); } else if (w.t >= 1.1) pos[i * 3 + 1] = -99; else any = true; }); sparks.geometry.attributes.position.needsUpdate = true; sparks.visible = any; }
      if (Math.abs(level - told) > 0.12 || level === 0 && told > 0) { told = level; changed(); }       // mirrors and water show it anew
      return flicker * level;
    },
  };
  return hearth;
}
