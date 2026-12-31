// 你在鍋子前：掀開鍋蓋、把切好的菜放進去、拿湯勺攪湯、放下湯勺走開。
// You at the pot: the lid comes off, what was cut goes in, the ladle stirs, and it is laid down again.
//   const cook = createCook({ pot, cutting, stove, moving, player, rest, camera, lens, motion, self, springs, may, stands, heard })
//   cook.begin(), cook.end(walks, gone), cook.on      cook.down, move, up: the pointers, from src/input.js      cook.tap(): once round by itself, the space bar      cook.go(go), cook.step(dt): like src/cutting/work.js
//   cook.covered(q)      whether the lid lies on this burner
// When you leave, the ladle stays in the pot and leans on its rim; nothing flies home by itself but what a hand had just let go of.
// Nothing here is ever ready, burns or waits for anybody.
import * as THREE from 'three';
import { clamp, turn } from '../maths.js';
import { actsOf } from '../life/acts.js';
import { fingersOf } from '../live/fingers.js';
import { createEyes } from '../cutting/view.js';
import { createSleeves } from '../cutting/sleeves.js';
import { PLACE } from '../cutting/cutting.js';
import { createPatience } from '../cutting/heard.js';
import { burners } from '../kitchen/kitchen.js';
import { POT, DEEP, LADLE } from './pot.js';

// 可以改：STAND 站在哪裏；SIDE 拿砧板上的菜時往旁邊站多遠（z，公尺），OVER 是把菜放進鍋子時；DOWN 往下看多少（弧度）。
export const STAND = { x: 17.06, z: 1.72, facing: Math.PI / 2 }, SIDE = 1.42, OVER = 1.62, DOWN = 0.90;
// 可以改：每個動作幾秒：COME 走過來；GRAB 手伸過去；CARRY 拿着移動；LEAN 湯勺放開後靠到鍋邊；DROP 放開後停一下；AWAY 沒人在旁邊（FAR 公尺以外）幾秒後，鍋子洗乾淨、蓋回去。
const COME = 0.45, GRAB = 0.42, CARRY = 0.62, LEAN = 0.35, DROP = 0.34, AWAY = 90, FAR = 8;
// 可以改：WIDE 湯勺最多離鍋子中間多遠（公尺）；ROUND 按一下空白鍵時，攪一圈要幾秒，RING 那一圈有多大。
const WIDE = 0.070, ROUND = 1.7, RING = 0.055;
const [, , , SPARE] = burners, LID = [SPARE.at[0] - POT.x, -0.121, SPARE.at[2] - POT.z], KNOB = new THREE.Vector3(POT.x, POT.y + 0.176, POT.z);      // SPARE: the burner in front on the right, where the lid lies meanwhile
export const HOLD = { up: 0.215, from: 0.082, out: 0.014, hand: 0.095, across: 1.3 }; const ELBOW = [0.85, -0.5, -0.3], TWIST = 130;
const HOW = ['按住滑鼠在湯上繞圈；空白鍵攪一圈', '手指按住湯，慢慢繞圈'], RIM = 0.104, LEFT = new THREE.Vector3(0.020, 0, -0.020), IN = 0.046;      // RIM: how far from the middle the handle may cross the rim. LEFT: where the bowl of the ladle lies when nobody holds it. IN: how deep it is
const ease = k => { k = clamp(k); return k * k * (3 - 2 * k); };

// Where nothing else is put down: the burner for the lid, the ladle, and over the pot.
export const COOKING = [[SPARE.at[0], SPARE.at[2]], [17.50, 1.85], [POT.x, POT.z]].map(at => ({ f: 0, h: POT.y, at }));

export function createCook({ pot, cutting, stove, moving, player, rest, camera, lens, motion, self = () => null, springs = () => null, may = () => true, stands = () => true, heard = () => {}, play = () => {}, tip = () => {} }) {
  const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), eyes = createEyes({ camera, may: () => may() }), ray = new THREE.Raycaster(), flat = new THREE.Plane(new THREE.Vector3(0, 1, 0), -(POT.y + DEEP)), at = V(), fingers = new Map();
  const lying = new THREE.Matrix4().makeBasis(V(0, -1, 0), V(-1, 0, 0), V(0, 0, -1)).setPosition(17.555, 0.924 + 0.0350, 1.85), dipped = new THREE.Matrix4(), now = lying.clone(), q0 = new THREE.Quaternion(), q1 = new THREE.Quaternion(), p0 = V(), p1 = V(), one = V(1, 1, 1);
  let on = false, me = null, came = null, side = STAND.z, plan = [], t = 0, off = 0, dip = 0, loll = 1, holds = false, tail = null, stirred = false, from = null, linked = null, sleeves = null, whose = null, bag = null, spot = V(0.03, 0, 0), want = V(0.03, 0, 0), auto = 0, angle = 0, load = null, alone = 0, bend = 6;
  // What is heard of the soup, softer when it goes on and on.
  const patience = createPatience(), rim = [POT.x, POT.y + DEEP, POT.z]; let time = 0, quiet = 0, way = 0; const last = spot.clone();
  pot.plop = p => { if (time < quiet) return; quiet = time + 0.07; play('plop', rim, 0.6 + 0.1 * (p.i % 5)); };
  function swish(dt) { time += dt; const d = Math.hypot(spot.x - last.x, spot.z - last.z); last.copy(spot); if (!holds || dip < 1) return void (way = 0.10); way += d; if (way > 0.19 && d > dt * 0.05) { way = 0; play('stir', rim, clamp(0.45 + d / dt * 1.6, 0.45, 1) * patience.heard(time)); } }
  pot.tool.matrixAutoUpdate = false; pot.tool.matrix.copy(lying); pot.tool.updateMatrixWorld(true);
  // The lid lies on the pot or on the free burner. In between it is carried in a low arc.
  const cover = k => { off = k; const s = ease(k); moving.get('lid').shift(LID[0] * s, LID[1] * s ** 2 + 0.10 * Math.sin(Math.PI * s), LID[2] * s); pot.lift(k); };
  const lid = () => KNOB.clone().add(V(LID[0] * ease(off), LID[1] * ease(off) ** 2 + 0.10 * Math.sin(Math.PI * ease(off)), LID[2] * ease(off)));
  // Where the ladle is in the soup: the bowl under the surface, the handle leaning to your right and towards you, always inside the rim. When nobody holds it, it leans on the rim.
  const across = V(-0.55, 0, 0.83).multiplyScalar(LADLE.side), high = POT.high - DEEP + IN, tilt = V(), wade = V();
  function soak() {
    tilt.set(-0.395, 0, 0.419).multiplyScalar(high).add(across).add(spot).clampLength(0, RIM).lerp(p0.set(-0.067, 0, 0.071), ease(loll)).sub(across).sub(spot).divideScalar(high); wade.copy(tilt).multiplyScalar(IN).add(across).add(spot);
    const y = V(tilt.x, 1, tilt.z).normalize(), x = across.clone().normalize(); x.addScaledVector(y, -x.dot(y)).normalize(); return dipped.makeBasis(x, y, V().crossVectors(x, y)).setPosition(POT.x + spot.x, POT.y + DEEP - IN, POT.z + spot.z);
  }
  // From the stove into the pot: up, over the rim, and only then down.
  const between = k => { q1.setFromRotationMatrix(soak()); q0.setFromRotationMatrix(lying); p0.setFromMatrixPosition(lying); p1.setFromMatrixPosition(dipped); const top = POT.y + POT.high + 0.05, over = ease((k - 0.25) / 0.45), y = k < 0.6 ? p0.y + (top - p0.y) * ease(k / 0.45) : top + (p1.y - top) * ease((k - 0.62) / 0.38); now.compose(p0.lerp(p1, over).setY(y), q0.slerp(q1, ease(k / 0.7)), one); pot.tool.matrix.copy(now); pot.tool.matrixWorldNeedsUpdate = true; pot.tool.updateMatrixWorld(true); };
  const body = () => { const m = motion(); return m?.solve ? m : null; }, palm = m => { const f = fingersOf(m)?.sides.R; return f ? f.joints[6].length() * m.rig.group.scale.x : 0.085; };
  const place = () => { const m = body(), long = m ? (m.arms.R.u.length() + m.arms.R.l.length()) * m.rig.group.scale.x : 0.4; return STAND.x - clamp((long - 0.385) * 1.0, 0, 0.13); };
  // What has to be done before one can stir, in this order.
  function todo() { const list = []; if (off < 1) list.push('lid'); if (cutting.slices) list.push('load'); list.push('ladle'); return list; }
  function next() { const did = plan.shift(); t = 0; if (did === 'load' && cutting.slices) plan.unshift('load'); if (!plan.length && !stirred) tip(...HOW); }
  const heap = [...Array(12)].map((_, i) => V((i % 4 - 1.5) * 0.017, -0.012 - (i % 3) * 0.008, (Math.floor(i / 4) - 1) * 0.020));
  const board = () => V(PLACE.x + 0.01, PLACE.y + 0.012, PLACE.z + 0.02), above = () => V(POT.x - 0.05, POT.y + POT.high + 0.055, POT.z - 0.05);
  function free() { if (linked) linked.link = null; linked = null; }
  function dress(m) { if (m?.rig !== whose) { sleeves?.down(); bag?.tuck(null); whose = m?.rig ?? null; bag = whose && springs(); sleeves = whose && fingersOf(m) ? createSleeves(whose) : null; } if (m && fingersOf(m)) fingersOf(m).fit(); sleeves?.up(); bag?.tuck(() => false); }
  // Both hands, from where the things are.
  function hold(dt) {
    const m = body(), a = m && actsOf(m); if (!a) return; const k = palm(m) / HOLD.hand, does = on ? plan[0] : tail, out = {};
    const grasp = (p, along, face, more) => { along.normalize(); face.addScaledVector(along, -face.dot(along)).normalize(); return { on: 'world', to: p.clone().addScaledVector(along, -HOLD.from * k).addScaledVector(face, -0.0135 - HOLD.out * k), elbow: ELBOW, twist: TWIST, wrist: [0, 0, 0], face: face.toArray(), along: along.toArray(), ...more }; };
    if (does === 'lid') out.R = grasp(lid().add(V(0, 0.012, 0)), V(0.86, -0.42, -0.10), V(-0.42, -0.9, 0), { grip: !on || t > GRAB * 0.8 ? 0.75 : 0.2 });
    // the ladle's handle lies in the palm, the fingers go slantwise round it
    else if (holds || does === 'ladle') { const h = V().setFromMatrixColumn(now, 1), p = V(LADLE.side, HOLD.up, 0).applyMatrix4(now), n = V(-0.10, 0, -1), low = V(0.80, 0, -0.12); n.addScaledVector(h, -n.dot(h)).normalize(); low.addScaledVector(n, -low.dot(n)); low.addScaledVector(h, -low.dot(h)).normalize().multiplyScalar(Math.sin(HOLD.across)).addScaledVector(h, -Math.cos(HOLD.across)); out.R = grasp(p, low, n, holds ? { holds: { shape: 'ladle', at: now } } : { grip: 0.3 }); }
    if (load) out.L = grasp(load.p.clone().add(V(0, 0.045, 0)), V(0.80, -0.50, load.over ? 0.30 : 0.05), V(-0.35, -0.92, 0), { grip: load.got && !load.over ? 0.55 : 0.18, elbow: [0.25, -1, 0.1] });
    if (!out.R && !out.L) return free();
    const arms = Object.fromEntries(['L', 'R'].map(e => [e, { at: m.rig.bones['upperArm' + e].getWorldPosition(V()), long: (m.arms[e].u.length() + m.arms[e].l.length()) * m.rig.group.scale.x }])), lack = Math.max(...Object.entries(out).map(([e, h]) => arms[e].at.distanceTo(h.to) - arms[e].long * 0.955)); bend = clamp(bend + clamp(lack, -0.03, 0.03) * dt * 800, 4, 36);
    if (linked && linked !== a) linked.link = null; linked = a; a.link = { ...out, chest: [bend, 0, 0], head: [clamp(30 - bend * 0.4, 12, 30), 0, 0] };
  }
  const flame = () => stove.list.find(q => q.carries === 'pot');
  const STEPS = {
    lid(dt) { if (t > GRAB) { if (off === 0) heard('lid', KNOB.toArray()); stove.list.filter(q => q.id === SPARE.id && q.on).forEach(q => stove.toggle(q, false)); cover(clamp(off + dt / (CARRY * 1.15))); if (off === 1) { heard('lid', SPARE.at.slice()); next(); } } },
    // A handful after the other, with the left hand.
    load(dt) {
      const near = board(), to = above(); load ??= { start: from ?? V(-0.12, 0.10, 0).add(near), p: V(), got: null, over: false, t: 0 };
      if (!load.got) { load.p.lerpVectors(load.start, near, ease(t / GRAB)); if (t >= GRAB) { load.got = cutting.give(12); for (const { mesh: o } of load.got) o.userData.was = o.matrixWorld.clone(); heard('slice', near.toArray()); } return; }
      load.t += dt; const k = ease(load.t / CARRY); load.p.lerpVectors(near, to, k); load.p.y += 0.05 * Math.sin(Math.PI * k);
      if (!load.over) { load.got.forEach(({ mesh: o }, i) => { at.setFromMatrixPosition(o.userData.was); carry(o, at.lerp(p1.copy(load.p).add(heap[i]), ease(load.t / 0.16))); }); if (load.t >= CARRY) { load.over = true; pot.add(load.got); } }
      else if (load.t >= CARRY + DROP) { from = load.p.clone(); load = null; next(); }
    },
    ladle(dt) { if (t < GRAB * 0.9) return; if (!holds) { holds = true; if (!dip) heard('wood', [17.4, 0.93, 1.85]); } if (dip < 1) dip = clamp(dip + dt / (CARRY * 1.25)); if (dip === 1 && loll === 0) next(); },
  };
  // What a hand has let go of comes to rest, wherever it was: the lid on its burner, the ladle in the pot or back on the stove.
  function settle(dt) {
    if (plan[0] !== 'lid' && off > 0 && off < 1) { cover(Math.min(1, off + dt / (CARRY * 0.7))); if (off === 1) { heard('lid', SPARE.at.slice()); if (tail === 'lid') tail = null; } }
    if (holds) loll = Math.max(0, loll - dt / LEAN); else { if (dip > 0 && dip < 1) dip = clamp(dip + (dip > 0.4 ? dt : -dt) / (CARRY * 0.6)); if (loll < 1 && dip === 1) { loll = Math.min(1, loll + dt / LEAN); spot.lerp(LEFT, 1 - Math.exp(-dt * 12)); if (loll === 1) heard('wood', rim); } }
    if (tail === 'ladle' && (dip === 0 || dip === 1 && loll === 1)) tail = null;
    between(dip);
  }
  const carry = (o, p) => { o.parent.updateWorldMatrix(true, false); o.position.copy(o.parent.worldToLocal(p.clone())); };
  function aim(x, y) { const [u, v] = camera.place([x, y]); ray.setFromCamera({ x: u, y: v }, lens); return ray.ray.intersectPlane(flat, at) ? V(at.x - POT.x, 0, at.z - POT.z) : null; }
  const it = {
    get on() { return on; }, get ready() { return on && !plan.length; }, get off() { return off; }, get plan() { return plan; }, get held() { return holds; }, get dip() { return dip; }, get handle() { return tilt; }, get spot() { return spot; }, fingers,
    may: () => !on && !cutting.on && !rest.seat && !player.moves.air && !player.flight && stands() && may(), near: far => Math.hypot(player.x - STAND.x, player.z - STAND.z) < far && player.y < 0.5,
    begin() {
      if (!it.may() || player.moves.stance !== 'stand' && !player.moves.take('stand')) return false; on = true; me = self(); plan = todo(); t = 0; from = tail = null; came = { t: 0, x: player.x, z: player.z, facing: player.facing }; side = STAND.z; auto = 0; if (!dip) { spot.set(0.03, 0, 0); loll = 0; } want.copy(spot);
      eyes.begin({ ahead: () => STAND.facing + Math.PI, pitch: DOWN }); const fire = flame(); if (fire && !fire.on && off === 0) stove.toggle(fire, true); return true;
    },
    // A handful that is over the pot falls in, otherwise it goes back to the board. walks: somebody walks off. gone: whoever it was isn't there any more.
    end(walks = false, gone = false) {
      if (!on) return; tail = walks || gone ? null : plan[0] === 'lid' && off > 0 ? 'lid' : holds ? 'ladle' : null; on = false; plan = []; fingers.clear(); auto = 0; holds = false;
      if (load?.got && !load.over) load.t > CARRY * 0.55 ? pot.add(load.got) : cutting.back(load.got); load = null; if (gone) { free(); dress(null); } eyes.end(walks, gone);
    },
    down(x, y, e) { if (!on || e.button > 0) return false; const p = aim(x, y), stirs = !!p && p.length() < 0.15 && ![...fingers.values()].some(f => f.stirs); fingers.set(e.pointerId, { stirs, x, y }); if (stirs) { auto = 0; stirred = true; want.copy(p).clampLength(0, WIDE); } return true; },
    move(x, y, e) { const f = fingers.get(e.pointerId); if (!f) return; if (e.pointerType === 'mouse' && !e.buttons) return void fingers.delete(e.pointerId); if (f.stirs) { const p = aim(x, y); if (p) want.copy(p).clampLength(0, WIDE); } else { eyes.turned(); camera.look((x - f.x) * 0.005, (y - f.y) * 0.004); } f.x = x; f.y = y; },
    up(e) { fingers.delete(e.pointerId); },
    tap() { if (it.ready && auto < Math.PI * 2) { stirred = true; if (!auto) angle = Math.atan2(spot.z, spot.x); auto += Math.PI * 2; } },
    go(go) { const walks = Math.hypot(go.x, go.z) > 0.2; if (!on) { if (walks) eyes.walked(); return; } if (walks) it.end(true); else go.x = go.z = 0; },
    step(dt) {
      eyes.step(dt, on);
      if (on && (rest.seat || player.moves.air || player.moves.stance !== 'stand' || player.flight || !may() || !stands() || self() !== me)) it.end(false, true);
      if (on) {
        came.t += dt; t += dt; const k = ease(came.t / COME), away = turn(came.facing - STAND.facing), aimed = plan[0] !== 'load' ? STAND.z : load?.got ? OVER : SIDE; side += clamp(aimed - side, -dt * 0.9, dt * 0.9); Object.assign(player, { x: came.x + (place() - came.x) * k, z: came.z + (side - came.z) * k, facing: STAND.facing + away * (1 - k), vx: 0, vz: 0 });
        if (k === 1 || plan[0] !== 'load') STEPS[plan[0]]?.(dt);
        if (it.ready) { if (auto > 0) { const d = Math.min(auto, dt * Math.PI * 2 / ROUND); auto -= d; angle += d; want.set(Math.cos(angle) * RING, 0, Math.sin(angle) * RING); } spot.lerp(want, 1 - Math.exp(-dt * 16)); }
      }
      const there = stands(); if (on || tail || dip > 0 || off > 0) settle(dt); pot.show(there); moving.get('lid').show(there || off === 0); swish(dt); pot.stir(spot.x, spot.z, dip > 0.92, dt, wade);
      const far = Math.hypot(player.x - POT.x, player.z - POT.z), fire = flame(); if (off > 0 && !on && far > FAR) { if ((alone += dt) > AWAY) { alone = 0; if (fire?.on) stove.toggle(fire, false); pot.empty(); cover(0); dip = 0; between(0); } } else alone = 0;
      pot.step(dt, { heat: fire?.heat ?? 0, near: far < 9 });
      if (on || linked) { if (on) dress(body()); if (on || tail) hold(dt); else free(); if (!on && !linked) dress(null); }
    },
    covered: q => off > 0 && q.id === SPARE.id,
  };
  return it;
}
