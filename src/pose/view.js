// 擺姿勢時從哪裏看：打開時整個人在畫面空出來的地方，近看時對準手、腳或頭。
// Where one looks from while posing: the whole figure from the front inside the free part of the picture, or one hand, foot or head close by.
//
//   const view = createView({ camera, lens, world, room, figure, others })
//   figure(): { body, group, kind, touch } of whoever is posed, or null. room(): the free part of the picture { x, y, w, h }.
//   others(): where everybody else stands, [{ x, y, z }]. Nobody should stand between the lens and whoever is posed.
//   view.open()         looks at the figure afresh, in the next frame, when the menu has its place
//   view.near(part)     goes close to 'head', 'handL', ...; null goes back to the whole figure
//   view.makeRoom(part) after a pull: moves back a little if the part has left the free part
//   view.fitAgain(much) after any other change of the pose
//   view.step(dt)       once a frame. view.focus: what src/camera.js looks at
import * as THREE from 'three';
import { clearShare } from '../camera.js';
import { clamp } from '../maths.js';

// 可以改：MARGIN 是整個人離畫面邊緣最少幾點（上面要讓開圓按鈕，窄畫面的按鈕在人頭上，NARROW 是那時上面留幾點）；CLOSE_BY 是近看時鏡頭離手腳幾公尺。
const MARGIN = { top: 48, side: 20, bottom: 10 }, CLOSE_BY = 0.9, PITCH = 0.1, NARROW = 68;
// 可以改：前面有沙發之類擋着腳時，先試從高一點看過去，再考慮繞到旁邊。WIDE 是牆太近時鏡頭最多廣角到多少，1 是不廣角。
const HIGHER = [PITCH, 0.3, 0.45], WIDE = 0.8;
// 可以改：FLAT 是多矮的東西（公尺）不算擋着，例如地毯；THIN 是看過去的線離家具多近算擋住手腳。
const FLAT = 0.1, THIN = 0.02;
// 可以改：別人離看過去的直線多近（公尺）算是擋着。
const BESIDE = 0.7;
// 可以改：打開時先試稍微偏一邊的正面，單位是弧度。
const FRONT = [0.2, -0.2, 0], ROUND = [0.4, -0.4, 0.8, -0.8, 1.2, -1.2, 1.7, -1.7, 2.4, -2.4, 3.1];

export function createView({ camera, lens, world, room, figure, others = () => [] }) {
  let target = null, want = null, last = null, pending = false, close = null, wholeYaw = 0;
  const V = () => new THREE.Vector3();
  // In a narrow picture the round buttons at the top stand over the head.
  const usual = () => innerWidth < 600 ? { ...MARGIN, top: NARROW } : MARGIN;
  // The places that have to be in the picture: every joint, the top of the head, finger tips, and the floor under the figure.
  function points({ body, group }) {
    group.updateWorldMatrix(true, false); const at = n => Object.assign(body.P[n].clone().applyMatrix4(group.matrixWorld), { thick: n === 'head' || n === 'hips' }), list = body.joints.filter(n => body.P[n]).map(at);
    if (body.P.head) list.push(Object.assign(at('head').add(new THREE.Vector3(0, 0.24, 0)), { thick: true }));
    for (const s of 'LR') if (body.P['hand' + s] && body.P['lowerArm' + s]) { const hand = at('hand' + s); list.push(hand.clone().addScaledVector(hand.clone().sub(at('lowerArm' + s)), 0.75)); }
    const mid = body.P.hips ? at('hips') : list[0].clone(); list.push(new THREE.Vector3(mid.x, group.position.y, mid.z));
    return list;
  }
  // How far away, and what to look at, so that the points fill the free part when looked at from yaw.
  function fit(list, yaw, margin = usual(), least = 0.5, pitch = PITCH) {
    const look = new THREE.Vector3(-Math.sin(yaw) * Math.cos(pitch), -Math.sin(pitch), -Math.cos(yaw) * Math.cos(pitch)), right = new THREE.Vector3(Math.cos(yaw), 0, -Math.sin(yaw)), up = V().crossVectors(right, look);
    const r = room(), f = innerHeight / 2 / Math.tan(camera.fov * Math.PI / 360), w = Math.max(40, r.w / 2 - margin.side), h = Math.max(40, (r.h - margin.top - margin.bottom) / 2);
    const all = list.map(p => [p.dot(right), p.dot(up), p.dot(look)]), mid = i => (Math.min(...all.map(a => a[i])) + Math.max(...all.map(a => a[i]))) / 2, c = [mid(0), mid(1), mid(2)]; let far = least;
    for (let i = 0; i < 6; i++) {
      far = least; for (const a of all) far = Math.max(far, Math.abs(a[0] - c[0]) * f / w - (a[2] - c[2]), Math.abs(a[1] - c[1]) * f / h - (a[2] - c[2]));
      const seen = all.map(a => { const d = far + a[2] - c[2]; return [(a[0] - c[0]) / d, (a[1] - c[1]) / d]; }), off = j => (Math.min(...seen.map(p => p[j])) + Math.max(...seen.map(p => p[j]))) / 2; c[0] += off(0) * far; c[1] += off(1) * far;
    }
    // The margin above is wider than the one below, so the look goes that much higher and the figure stands lower.
    return { far, spot: V().addScaledVector(right, c[0]).addScaledVector(up, c[1] + (margin.top - margin.bottom) / 2 * far / f).addScaledVector(look, c[2]) };
  }
  // What can be seen from a place: share, how much of the way from what is looked at to the camera the walls leave clear (less and
  // the camera is held nearer, as in src/camera.js), and seen, how many of the places of the figure nothing stands in front of: walls,
  // posts, furniture. Head and hips are thick, and count as hidden where something comes near the line to them; the thin limbs only
  // where it crosses it, so that something which hides nothing does not push the look to a side. Rugs and other flat things hide
  // nothing. A box that a place is in, as the seat under somebody, does not count for it.
  function clear(spot, yaw, far, list, pitch = PITCH) {
    const a = spot.toArray(), to = [a[0] + Math.sin(yaw) * Math.cos(pitch) * far, a[1] + Math.sin(pitch) * far, a[2] + Math.cos(yaw) * Math.cos(pitch) * far];
    const blocks = world.blocks.filter(b => b.kind !== 'hidden' && b.kind !== 'someone' && b.y1 - b.y0 > FLAT);
    const open = p => clearShare(world, [p.x, p.y, p.z], to, blocks.filter(b => !(p.x > b.x0 - 0.2 && p.x < b.x1 + 0.2 && p.z > b.z0 - 0.2 && p.z < b.z1 + 0.2 && p.y > b.y0 - 0.2 && p.y < b.y1 + 0.2)), p.thick ? undefined : THIN) > 0.98;
    const hidden = list.filter(p => !open(p));
    return { share: clearShare(world, a, to), seen: 1 - hidden.length / list.length, trunk: hidden.every(p => !p.thick) };
  }
  // Whether somebody else stands in the way, the player most often: they are not among the house's blocks.
  const covered = (spot, yaw, far) => others().some(o => { const x = o.x - spot.x, z = o.z - spot.z, along = x * Math.sin(yaw) + z * Math.cos(yaw), aside = x * Math.cos(yaw) - z * Math.sin(yaw); return along > 0.3 && along < far + 0.4 && Math.abs(aside) < BESIDE; });
  function set(spot, floor, facing) { target = { x: spot.x, y: floor, z: spot.z, eye: spot.y - floor, facing }; }
  // Where to stand to look from about `facing`: there if nothing is in the way, else from as near to it as can be.
  // Where a wall holds the camera a little too near, the lens takes in more (wide).
  function place(who, facing, tries = FRONT) {
    const list = points(who), least = who.kind === 'lumo' ? 1.3 : 1.2;
    // Somebody who lies is looked at from the side: from their head or their feet one sees little of them. end: 1 is straight from there.
    const { body, group } = who, lies = body.P.head && body.P.hips ? body.P.head.clone().sub(body.P.hips).applyQuaternion(group.quaternion) : null, flat = lies ? Math.hypot(lies.x, lies.z) : 0;
    const end = yaw => lies && flat > 1.5 * Math.abs(lies.y) ? Math.abs(Math.sin(yaw) * lies.x + Math.cos(yaw) * lies.z) / flat : 0;
    if (end(facing) > 0.6) { const side = Math.atan2(lies.z, -lies.x); facing = Math.cos(side - facing) < 0 ? side + Math.PI : side; }
    for (const pitch of HIGHER) for (const d of tries) { const yaw = facing + d, got = fit(list, yaw, usual(), least, pitch), c = clear(got.spot, yaw, got.far, list, pitch); if (c.share > 0.98 && c.seen === 1 && end(yaw) < 0.6 && !covered(got.spot, yaw, got.far)) return { yaw, pitch, wide: 1, ...got }; }
    let best = null;
    for (const pitch of HIGHER) for (const d of [0, ...ROUND]) {
      const yaw = facing + d, got = fit(list, yaw, usual(), least, pitch), c = clear(got.spot, yaw, got.far, list, pitch), good = (c.share >= WIDE ? 1 : c.share) + 3 * c.seen + (c.trunk ? 1 : 0) - Math.abs(d) * 0.25 - (pitch - PITCH) - (covered(got.spot, yaw, got.far) ? 1 : 0) - end(yaw);
      if (!best || good > best.good) best = { yaw, pitch, good, wide: clamp(c.share, WIDE, 1), ...got };
    }
    return best;
  }
  // From the front and a little to the side. Only when a wall or furniture is in the way, from somewhere else.
  function whole() {
    const who = figure(); if (!who) return; const floor = who.group.position.y, facing = who.group.rotation.y, best = place(who, facing);
    camera.yaw = best.yaw; camera.pitch = best.pitch; camera.zoom = best.far; set(best.spot, floor, facing); want = null;
    // The lens is widened in the next frames: src/camera.js sets it straight when it begins to look at something else.
    if (best.wide < 1) glide({ close: best.wide });
  }
  // Goes softly to what is wanted. Whoever turns or zooms by hand keeps what they chose.
  function glide(next) { want = next; last = {}; }
  function step(dt) {
    if (pending) { pending = false; whole(); return; }
    if (!want || !target) return; const e = 1 - Math.exp(-dt * 9); let going = false;
    for (const k of ['yaw', 'pitch', 'zoom', 'close']) {
      if (want[k] === undefined) continue; if (last[k] !== undefined && camera[k] !== last[k]) { delete want[k]; continue; }
      let d = want[k] - camera[k]; if (k === 'yaw') d = Math.atan2(Math.sin(d), Math.cos(d)); if (Math.abs(d) < 0.004) camera[k] += d; else { camera[k] += d * e; going = true; } last[k] = camera[k];
    }
    if (want.spot) { const at = new THREE.Vector3(target.x, target.y + target.eye, target.z); at.lerp(want.spot, e); if (at.distanceTo(want.spot) < 0.003) at.copy(want.spot); else going = true; set(at, target.y, target.facing); }
    if (!going) want = null;
  }
  function all(yaw) { const got = place(figure(), yaw, [0, 0.2, -0.2]); return { yaw: got.yaw, pitch: got.pitch, zoom: got.far, close: got.wide, spot: got.spot }; }
  function near(part) {
    const who = figure(); if (!who) return; if (part && !close) wholeYaw = camera.yaw; close = part;
    if (!part) { glide(all(wholeYaw)); return; }
    const t = who.touch; if (!t) return; who.group.updateWorldMatrix(true, true); t.look(); const c = part[0] === 'h' && part[1] === 'e' ? t.at.head.clone().lerp(t.at.top, 0.5) : t.at[part].clone().lerp(t.at[(part.startsWith('hand') ? 'end' : 'toes') + part.at(-1)], 0.45);
    // Round to where it can be seen, the shortest way.
    const see = yaw => { const was = lens.position.clone(); lens.position.set(Math.sin(yaw), 0.15, Math.cos(yaw)).multiplyScalar(1.2).add(c); const no = t.hidden(c, part) || covered(c, yaw, CLOSE_BY); lens.position.copy(was); return !no; };
    // A head is looked at from before the face when the look comes from the side or behind.
    const front = who.group.rotation.y, from = part === 'head' && Math.cos(camera.yaw - front) < 0.8 ? front : camera.yaw;
    let yaw = from; if (!see(yaw)) for (let i = 1; i <= 12; i++) { const a = [1, -1].map(d => from + d * i * Math.PI / 12).find(see); if (a !== undefined) { yaw = a; break; } }
    const r = part === 'head' ? 0.2 : 0.14, size = who.size ?? 1, box = [[r, r, r], [-r, -r, -r], [r, -r, r], [-r, r, -r]].map(d => new THREE.Vector3(...d).multiplyScalar(size).add(c));
    const got = fit(box, yaw, { top: 30, side: 10, bottom: 10 }, 0.2), far = Math.max(CLOSE_BY, got.far);      // no nearer than this: the lens enlarges instead
    glide({ yaw, pitch: PITCH, zoom: far, close: clamp(far / got.far, 1, 6), spot: got.spot });
  }
  function makeRoom(names) {
    const who = figure(); if (!who || close) return; const g = who.group, r = room(); g.updateWorldMatrix(true, false); lens.updateMatrixWorld();
    const out = names.some(n => { if (!who.body.P[n]) return false; const v = who.body.P[n].clone().applyMatrix4(g.matrixWorld).project(lens), x = (v.x + 1) / 2 * innerWidth, y = (1 - v.y) / 2 * innerHeight; return x < r.x + 14 || x > r.x + r.w - 14 || y < r.y + 14 || y > r.y + r.h - 6; });
    if (!out) return; const got = all(want?.yaw ?? camera.yaw); if (round && want) round.to = got.yaw; glide({ ...got, zoom: Math.min(8, Math.max(camera.zoom * 1.05, got.zoom)) });
  }
  // After a change that was not a pull: the whole figure afresh when it became another shape (much), else only if a part of it left
  // the free part. Somebody looking closely at a hand is left there.
  // Where the look had to go round, as to the side of somebody lying down, it comes back when they are up again, unless turned by hand since.
  let round = null;
  function fitAgain(much) {
    if (close || !figure()) return; if (!much) return makeRoom(['head', 'handL', 'handR', 'footL', 'footR', 'lowerLegL', 'lowerLegR', 'hips']);
    const now = want?.yaw ?? camera.yaw, apart = (a, b) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b))), wish = round && apart(now, round.to) < 0.05 ? round.from : now, next = all(wish);
    round = apart(next.yaw, wish) > 0.4 ? { from: wish, to: next.yaw } : null; glide(next);
  }
  // Looks from another side, the whole figure still in the free part, or the same hand or foot close by.
  function turn(yaw) { if (!figure()) return; const next = close ? { yaw } : all(yaw); glide(next); if (!close) wholeYaw = next.yaw; }
  // Whether one looks at them from behind.
  const behind = () => { const who = figure(); return !!who && Math.cos((want?.yaw ?? camera.yaw) - who.group.rotation.y) < 0; };
  return {
    step, near, makeRoom, fitAgain, turn,
    get behind() { return behind(); },
    open() { pending = true; close = null; want = round = null; },
    shut() { target = want = null; pending = false; close = null; camera.close = 1; },
    get focus() { return target; }, get closeBy() { return close; },
  };
}
