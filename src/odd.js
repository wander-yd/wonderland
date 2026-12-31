// 「這裏怪怪的」：按一下 B，把眼前的畫面存成一張圖，圖底下的灰色方格記着位置、角色、姿勢和衣服，之後可以重現。
// "Something is odd here": one press makes one picture of what is on the screen. The grey cells along its lower edge hold everything that is
// needed to stand there again: where you and the camera are, how everyone in the picture stands to the last joint, clothes, looks, rooms, lamps, sky.
// In cells and not in the file's own notes, because a chat makes pictures smaller and saves them anew, and the notes are lost then.
// tools/replay.cjs reads such a picture and sets the house up the same way. Nothing is sent by itself: you get a file.
//
//   take(w), put(w, now)     w: window.wonderland. What is there now as { say, parts }, and back again
//   ready(w, say)            before put(): whoever had fingers in the picture gets them, they are made late
//   seal(now), open(bytes)   that as a few hundred bytes, and back
//   cells(bytes), read(pixels, w, h)     bytes as grey cells, four greys each two bits, and back out of a picture of any size
import { everything, choice } from './kept.js';
import { seats } from './layout.js';
import { roomAt } from './world.js';
import { t, roomName } from './words.js';
import { times } from './times.js';
import { spare } from './steady.js';

// 可以改：LONG 是圖片長邊幾點，CELL 是一個方格幾點，太小的話圖被壓縮後會讀不出來。NEAR 是幾公尺內的人會一起記下姿勢。
const LONG = 1560, CELL = 4, NEAR = 9;
// Left out: what was said, what is large, and what says nothing about the picture.
const PRIVATE = ['discs', 'chat', 'chat-lines', 'poses', 'motions', 'live', 'saved', 'snaps', 'v1', 'hint', 'later'], MOST = 4000;
const V = 1, r = v => Math.round(v * 1e4) / 1e4, three = o => [r(o.x), r(o.y), r(o.z)], four = q => [r(q.x), r(q.y), r(q.z), r(q.w)];

// ---- everyone's joints
// The figure itself and every joint in a fixed order: the same clothes on the same version give the same list. What they only hold for a moment is no joint.
const joints = body => { const out = [body]; body.traverse(o => { if (o.isBone) out.push(o); }); return out; };
const TURNED = 1, MOVED = 2, GROWN = 4, HIDDEN = 8;
export function packJoints(list) {
  const out = [], f = new DataView(new ArrayBuffer(4)), float = v => { f.setFloat32(0, v); for (let i = 0; i < 4; i++) out.push(f.getUint8(i)); };
  for (const o of list) {
    const q = [o.quaternion.x, o.quaternion.y, o.quaternion.z, o.quaternion.w], p = o.position, s = o.scale, at = out.length; let how = o.visible ? 0 : HIDDEN; out.push(0);
    if (Math.abs(q[3]) < 0.999999) {                // the largest of the four is left out, the others have 10 bits
      how |= TURNED; let big = 0; for (let i = 1; i < 4; i++) if (Math.abs(q[i]) > Math.abs(q[big])) big = i; const sign = Math.sign(q[big]) || 1; let n = big;
      for (let i = 0; i < 4; i++) if (i !== big) n = n * 1024 + Math.round((q[i] * sign / Math.SQRT1_2 + 1) / 2 * 1023); out.push(n >>> 24, n >>> 16 & 255, n >>> 8 & 255, n & 255);
    }
    if (o.rest ? p.distanceTo(o.rest) > 0.0002 : true) { how |= MOVED; float(p.x); float(p.y); float(p.z); }
    if (Math.abs(s.x - 1) + Math.abs(s.y - 1) + Math.abs(s.z - 1) > 1e-4) { how |= GROWN; float(s.x); float(s.y); float(s.z); }
    out[at] = how;
  }
  return Uint8Array.from(out);
}
export function putJoints(list, bytes) {
  const d = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength); let at = 0; const float = () => { const v = d.getFloat32(at); at += 4; return v; };
  for (const o of list) {
    const how = d.getUint8(at++); o.visible = !(how & HIDDEN);
    if (how & TURNED) {
      let n = d.getUint32(at); at += 4; const big = n >>> 30, q = [0, 0, 0, 0]; let rest = 1; for (let i = 3; i >= 0; i--) if (i !== big) { q[i] = ((n & 1023) / 1023 * 2 - 1) * Math.SQRT1_2; rest -= q[i] ** 2; n >>>= 10; }
      q[big] = Math.sqrt(Math.max(0, rest)); o.quaternion.set(...q);
    } else o.quaternion.set(0, 0, 0, 1);
    if (how & MOVED) o.position.set(float(), float(), float()); else if (o.rest) o.position.copy(o.rest);
    if (how & GROWN) o.scale.set(float(), float(), float()); else o.scale.set(1, 1, 1);
  }
  if (at !== bytes.length) throw new Error('another number of joints: replay it on the version it was made with');
}
// Where a joint sits by itself is known from the skeleton, so only those that were moved are written down.
function resting(body, without = []) {
  const no = new Set(without), list = joints(body).filter(o => !no.has(o)), at = new Map(); body.traverse(o => { if (o.isSkinnedMesh) o.skeleton.bones.forEach((b, i) => { const e = o.skeleton.boneInverses[i].elements; at.set(b, [-e[12], -e[13], -e[14]]); }); });
  return list.map(o => { const a = at.get(o), p = at.get(o.parent) ?? [0, 0, 0]; return { get quaternion() { return o.quaternion; }, position: o.position, scale: o.scale, get visible() { return o.visible; }, set visible(v) { o.visible = v; }, rest: a && o.position.clone().set(a[0] - p[0], a[1] - p[1], a[2] - p[2]) }; });
}

// ---- the whole house
// Finger joints are made while the house runs (src/live/fingers.js), so the picture says who had them (say.fingers). Pictures from before that don't say it.
const motionOf = (w, q) => w.crew.by(q.id)?.motion ?? q.here?.figure?.motion ?? null, fingerJoints = (w, q) => { const f = motionOf(w, q)?.rig?.fingers; return f ? [...f.sides.L.list, ...f.sides.R.list] : []; };
export async function ready(w, say) {
  const { fingersOf } = await import('./live/fingers.js');      // not above: tools/replay.cjs reads pictures on a page without three.js
  for (const q of w.cast.list()) if (say.fingers?.includes(q.id)) { const m = motionOf(w, q); for (let i = 0; m?.rig?.hand && !fingersOf(m) && i < 500; i++) await new Promise(r => setTimeout(r, 20)); }
}
// Fingers the picture knows nothing of go back to rest and are not counted.
function pose(w, q, say, bytes) {
  const extra = fingerJoints(w, q), ways = say.fingers ? [say.fingers.includes(q.id) ? [] : extra] : extra.length ? [extra, []] : [[]]; let fault = null;
  for (const without of ways) try { putJoints(resting(q.body, without), bytes); for (const b of without) b.quaternion.identity(); return; } catch (e) { fault ??= e; }
  throw fault;
}
export function take(w) {
  const { player: p, camera: c, rest, lens, cast, menu } = w, kept = everything(PRIVATE), left = Object.keys(kept).filter(k => kept[k].length > MOST), seat = rest.seat; for (const k of left) delete kept[k];
  const close = cast.list().filter(q => q.body?.visible && q.body.parent && Math.hypot(q.body.position.x - lens.position.x, q.body.position.z - lens.position.z) < NEAR + (q.id === cast.who ? 9 : 0)), room = roomAt(p.x, p.y, p.z);
  const say = {
    v: V, at: new Date().toISOString(), who: cast.who, room: room.id, ...(left.length && { left }), kept, size: [innerWidth, innerHeight, r(devicePixelRatio)], opened: times(),
    you: { at: three(p), facing: r(p.facing), stance: p.moves.stance, air: !!p.moves.air, ...(seat && { seat: seats.findIndex(s => s === seat || s.pad && s.id === seat.id && s.at[0] === seat.at[0]), sat: seat.at.map(r), share: r(rest.share), from: { ...three(rest.from).reduce((o, v, i) => ({ ...o, ['xyz'[i]]: v }), {}), facing: r(rest.from.facing) } }) },
    camera: Object.fromEntries(['yaw', 'pitch', 'zoom', 'dist', 'eye', 'y'].map(k => [k, r(c[k])])), lens: { at: three(lens.position), turn: four(lens.quaternion), fov: r(lens.fov), aspect: r(lens.aspect), ...(lens.view?.enabled && { view: [lens.view.fullWidth, lens.view.fullHeight, lens.view.offsetX, lens.view.offsetY, lens.view.width, lens.view.height].map(Math.round) }) },
    menu: menu.isOpen ? menu.at : null, people: close.map(q => q.id), fingers: close.filter(q => fingerJoints(w, q).length).map(q => q.id),
  };
  return { say, parts: close.map(q => packJoints(resting(q.body))) };
}
// The other way: `kept` has to be in the browser before the house starts (tools/replay.cjs does that), this does the rest. Draw at once, without a step.
export function put(w, { say, parts }) {
  const { player, camera, rest, lens, cast } = w, { you, camera: c, lens: l } = say;
  Object.assign(player, { x: you.at[0], y: you.at[1], z: you.at[2], facing: you.facing, vx: 0, vz: 0, vy: 0 }); Object.assign(camera, c);
  if (you.seat >= 0 && you.from && seats[you.seat]) rest.take(seats[you.seat], you.from, you.share); else if (you.stance !== 'stand') player.moves.take(you.stance);
  Object.assign(camera, c); w.step(1 / 60);
  const wrong = []; for (const q of cast.list()) { const i = say.people.indexOf(q.id); if (!q.body) { if (i >= 0) wrong.push(`${q.id} is not there`); continue; } q.body.visible = i >= 0; if (i >= 0) try { pose(w, q, say, parts[i]); } catch (e) { wrong.push(`${q.id}: ${e.message}`); } }
  lens.position.set(...l.at); lens.quaternion.set(...l.turn).normalize(); lens.fov = l.fov; lens.aspect = l.aspect; if (l.view) lens.setViewOffset(...l.view); else lens.clearViewOffset(); lens.updateProjectionMatrix(); lens.updateMatrixWorld(); return wrong;
}

// ---- as bytes
const through = async (stream, bytes) => new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(stream)).arrayBuffer());
const join = list => { const out = new Uint8Array(list.reduce((n, a) => n + a.length, 0)); let at = 0; for (const a of list) { out.set(a, at); at += a.length; } return out; }, whole = n => Uint8Array.from([n >>> 24, n >>> 16, n >>> 8, n]);
export async function seal({ say, parts }) { const text = new TextEncoder().encode(JSON.stringify({ ...say, parts: parts.map(p => p.length) })); return through(new CompressionStream('deflate-raw'), join([whole(text.length), text, ...parts])); }
export async function open(bytes) {
  const b = await through(new DecompressionStream('deflate-raw'), bytes), n = new DataView(b.buffer).getUint32(0), { parts, ...say } = JSON.parse(new TextDecoder().decode(b.subarray(4, 4 + n))); let at = 4 + n;
  return { say, parts: parts.map(k => b.slice(at, at += k)) };
}

// ---- as grey cells. The lowest row comes first: two bytes to know them by, how many follow, a sum to check, then the rest.
const MARK = [0x5a, 0xc3, 0x1b], HEAD = MARK.length + 8;
function sum(bytes) { let a = 0x811c9dc5; for (const b of bytes) a = Math.imul(a ^ b, 0x01000193) >>> 0; return a; }
export const cells = bytes => { const out = []; for (const b of join([Uint8Array.from(MARK), whole(bytes.length), whole(sum(bytes)), bytes])) out.push(b >> 6, b >> 4 & 3, b >> 2 & 3, b & 3); return out; };
// pixels: RGBA. How many cells lie side by side is tried out, since the picture may have been made smaller.
export function read({ data, width: w, height: h }) {
  for (let across = 60; across <= LONG / CELL; across++) {
    const size = w / across; if (size < 1.5) break;
    // Between the four points round the middle of the cell, so that its neighbours don't count.
    const grey = (x, y) => { const k = (Math.min(h - 1, Math.max(0, y)) * w + Math.min(w - 1, Math.max(0, x))) * 4; return data[k] + data[k + 1] + data[k + 2]; };
    const cell = i => { const x = (i % across + 0.5) * size - 0.5, y = h - (Math.floor(i / across) + 0.5) * size - 0.5, X = Math.floor(x), Y = Math.floor(y), u = x - X, v = y - Y; return Math.min(3, Math.round(((grey(X, Y) * (1 - u) + grey(X + 1, Y) * u) * (1 - v) + (grey(X, Y + 1) * (1 - u) + grey(X + 1, Y + 1) * u) * v) / 255)); };
    const byte = i => cell(i * 4) << 6 | cell(i * 4 + 1) << 4 | cell(i * 4 + 2) << 2 | cell(i * 4 + 3), word = i => (byte(i) << 24 | byte(i + 1) << 16 | byte(i + 2) << 8 | byte(i + 3)) >>> 0;
    if (MARK.some((m, i) => byte(i) !== m)) continue; const n = word(MARK.length); if (n > across * h / size / 4) continue;
    const bytes = Uint8Array.from({ length: n }, (_, i) => byte(HEAD + i)); if (sum(bytes) === word(MARK.length + 4)) return bytes;
  }
  return null;
}

// ---- the picture
const LINE = 30;
function paint(view, bytes, text) {
  const all = cells(bytes); let k = Math.min(1, LONG / Math.max(view.width, view.height)), W, H, rows;
  for (;; k *= 0.96) { W = Math.max(400, Math.floor(view.width * k / CELL) * CELL); H = Math.round(W * view.height / view.width); rows = Math.ceil(all.length / (W / CELL)); if (H + LINE + rows * CELL <= LONG) break; }
  const c = document.createElement('canvas'); c.width = W; c.height = H + LINE + rows * CELL; const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, W, c.height); g.imageSmoothingQuality = 'high'; g.drawImage(view, 0, 0, W, H);
  g.fillStyle = '#2b2723'; g.font = '16px sans-serif'; g.textBaseline = 'middle'; g.fillText(text, 10, H + LINE / 2, W - 20);
  all.forEach((v, i) => { const across = W / CELL; g.fillStyle = `rgb(${v * 85},${v * 85},${v * 85})`; g.fillRect(i % across * CELL, c.height - (Math.floor(i / across) + 1) * CELL, CELL, CELL); });
  return new Promise((ok, no) => c.toBlob(b => b ? ok(b) : no(new Error('no picture')), 'image/jpeg', 0.92));
}

// button: on the picture, for touch. By itself it only shows on a copy on your own computer; the menu can turn it on anywhere. house(): window.wonderland. tip(text): says something at the bottom.
export function createOdd({ button, view, house, tip, free = () => {} }) {
  const own = /^(localhost|127\.0\.0\.1)$/.test(location.hostname), shown = choice('odd', ['on', 'off'], own ? 'on' : 'off'), touch = matchMedia('(pointer:coarse)').matches; let busy = false;
  const can = !/; wv\)/.test(navigator.userAgent) && 'CompressionStream' in globalThis, look = () => { button.hidden = !can || shown.now !== 'on'; }; look();      // the Android app can't hand out a file yet
  // Everything that has to belong together is read at once, before anybody moves on.
  async function make() {
    const w = house(), now = take(w); w.draw(); const still = document.createElement('canvas'); still.width = view.width; still.height = view.height; still.getContext('2d').drawImage(view, 0, -spare(view));
    const { say } = now, name = w.cast.now.zh, at = new Date(say.at), text = `Wonderland · ${roomName(roomAt(w.player.x, w.player.y, w.player.z))} · ${t(name)} · ${at.toLocaleString()}`;
    const two = v => String(v).padStart(2, '0'); return new File([await paint(still, await seal(now), text)], `wonderland-${two(at.getMonth() + 1)}${two(at.getDate())}-${two(at.getHours())}${two(at.getMinutes())}${two(at.getSeconds())}.jpg`, { type: 'image/jpeg' });
  }
  async function press() {
    if (busy) return; if (!can) return tip('這裏存不了圖片，請用瀏覽器打開'); busy = true;
    try {
      const file = await make();
      if (touch && navigator.canShare?.({ files: [file] })) return await navigator.share({ files: [file] });
      const a = document.createElement('a'); a.href = URL.createObjectURL(file); a.download = file.name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 20000); tip('存好了，圖片在「下載」裏。把圖片傳出去，就能重現這個畫面');
    } catch (e) { if (e.name !== 'AbortError') { console.warn('No picture of it:', e); tip('沒存成，請再試一次'); } } finally { busy = false; free(); }
  }
  button.addEventListener('click', press);
  return { press, make, can, get shown() { return shown.now === 'on'; }, show(on) { shown.choose(on ? 'on' : 'off'); look(); } };
}
