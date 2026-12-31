// 其他角色的日常：走動、坐下、聊天、跟着你。
// The life of everyone in the house who is not you: small movements where they are, getting up, walking to other places, meeting each other, and what they do with you.
// A few simple rules and some chance, no more. How much of each comes from habits.js; how a gesture looks from acts.js; the way there from nav.js.
// No drawing here, so the tests can let them live for hours.
//
//   const life = createLife({ ... }); life.update(dt, { eyes });
//   life.near              who is close enough to do something with: { id, zh }, or null
//   life.wave(), life.chat(), life.hug(), life.pat(), life.gesture(name)      what you do
//   life.hand(), life.carry()      takes the hand of whoever is near, or Lumo by his paw or into your arms; again to let go
//   life.watch(id)         what someone at home looks at: a point, null for nothing, undefined as long as nobody lives (?still)
//   life.attention         whom everybody looks at and what they notice (attention.js)
import * as THREE from 'three';
import { seats, FLOOR_Y } from '../layout.js';
import { floorOf } from '../land.js';
import { glass } from '../mirror.js';
import { inSight } from '../unseen.js';
import { MID } from '../lumo/mind.js';
import { roomAt } from '../world.js';
import { clearShare } from '../camera.js';
import { createPlayer, BODY } from '../player.js';
import { ACTS, actsOf } from './acts.js';
import { createNav } from './nav.js';
import { createHands } from './hands.js';
import { beside as besideIn, clearEdges, lend, sweep } from '../bedside.js';
import { createPetting } from './petting.js';
import { createPatted } from './pat.js';
import { doing, lumoDoing } from './doing.js';
import { SMALL, ROOM } from './habits.js';
import { createAttention } from './attention.js';
import { createAnswers } from './answers.js';
import { clamp, mix, turn, spin, glide, D } from '../maths.js';

// 可以改：PACE 是自己走動時的速度（每秒公尺），SIT 是坐下要幾秒（沒有錄影動作的時候），NEAR 是離多近才會出現揮手、聊天的按鈕。N、S、E、W 是北、南、東、西。
const N = Math.PI, S = 0, E = Math.PI / 2, W = -E, PACE = 1.2, SIT = 1.1, NEAR = 2.2;
// 可以改：走路轉彎有多快：第一個數字越大越快，第二個是最快每秒轉多少弧度（3.14 是半圈），第三個越小，開始轉得越慢。LED 是牽着你的手時，要跟得上你。FACES 是站着轉身。你自己走路時轉得比較快。
const TURNS = [6, 3.8, 18], LED = [7, 5, 25], FACES = [5, 2.6, 10];
// 可以改：從站着到走開時，要去的方向差多少度以上會先轉身（AROUND），起步後幾秒才走到平常的速度（SETS），轉角時最慢剩幾成速度（BEND），停下後過幾秒才開始原地轉身（STOPS）。
// CARRIES: how many seconds of its speed carry a body on after it has turned (the 12 in p.update of src/player.js): it turns so much before the corner, or it would go past the narrow place behind it.
const CARRIES = 1 / 12;
const AROUND = 50 * D, SETS = 0.5, BEND = 0.4, STOPS = 0.2;
// 可以改：你打開某個人的小選單時，那個人最多停下來等幾秒。
const WAITS = 20;
// 可以改：SPOKEN 是幾公尺內聽到有人說話會看過去，CLOSE 是別人走到幾公尺內會注意到、坐着時會偶爾看一眼，SIDE 是最多看到旁邊幾度的人。
const SPOKEN = 8, CLOSE = 3.4, SIDE = 100 * D;
// Where they go. acts: what they do there, one of each group. The rooms that are somebody's own, the bathrooms and yours are left alone.
// 可以改：大家會去的地方。at 是 [x, 樓層高度, z]，二樓是 3。站的位置不能在家具裏面，改完跑 node tests/life.mjs 0。
export const SPOTS = [
  { kind: 'fire', at: [8.18, 0, 7.95], facing: W, acts: [['warm'], ['gaze', 'warm', 'drink']] },
  { kind: 'fire', at: [8.18, 0, 8.6], facing: W, acts: [['warm'], ['warm', 'think']] },
  { kind: 'window', at: [10.35, 0, 11.3], facing: S, acts: [['gaze'], ['gaze', 'think', 'drink']] },
  { kind: 'window', at: [9.0, 0, 11.3], facing: S, acts: [['gaze'], ['look', 'think']] },
  { kind: 'window', at: [17.35, 0, 7.0], facing: E, acts: [['gaze'], ['gaze', 'drink']] },
  { kind: 'window', at: [6.05, 3, 7.9], facing: E, acts: [['gaze'], ['look', 'sway']] },
  { kind: 'stroll', at: [1.75, 0, 8.75], facing: N, acts: [['browse'], ['read']] },
  { kind: 'stroll', at: [3.9, 0, 8.72], facing: N, acts: [['browse'], ['browse', 'think']] },
  { kind: 'stroll', at: [3.75, 0, 2.5], facing: W, acts: [['look'], ['think', 'gaze']] },
  { kind: 'stroll', at: [2.2, 0, 4.4], facing: N, acts: [['browse', 'look'], ['think']] },
  { kind: 'stroll', at: [15.0, 0, 1.2], facing: N, acts: [['brew'], ['brew'], ['drink']] },
  { kind: 'stroll', at: [14.6, 0, 8.6], facing: N, acts: [['look'], ['gaze', 'stretch']] },
  { kind: 'stroll', at: [7.0, 3, 1.6], facing: E, acts: [['look'], ['gaze']] },
];
const OPEN = new Set(['living', 'books', 'dining', 'balcony', 'game']), PRIVATE = new Set(['toilet', 'bath', 'ensuite', 'dressing', 'closet', 'storage']);
// 可以改：摸頭時兩個人最近站多近（公尺）。
const NEXT = 0.36;
const flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z), towards = (a, b) => Math.atan2(b.x - a.x, b.z - a.z);
// Clothes whose sleeves are not made to go all the way up: then a stretch goes forward.
const LOW = new Set(['hoodie', 'dress', 'gown']), raise = w => (typeof w === 'string' ? LOW.has(w) : ['outer', 'top'].some(s => LOW.has(w?.[s]?.id ?? w?.[s]))) ? -0.1 : 1;

// What one does before the television, by what is on: [act, how often]; null is just looking.
const WATCH = { game: [['play', 88], ['cheer', 7], [null, 5]], film: [['snack', 32], ['laugh', 8], ['drink', 14], [null, 46]] };
// What one does lying in bed. A seat can say the same for itself with `does` (src/bedroom/maps.js).
const BED = [['doze', 1]];

// screen: () => { mode, at }, the television and where it hangs, or null. mode is 'game', 'film' or 'own'; seats marked tv face it.
// whim: chance for where they look, of its own, so that a test can keep the rest of their day the same.
// people: [{ id, zh, home: () => home or null, place }]. lumo: () => Lumo at home, or null. motions: () => what others have made to move to (src/pose), or null. release: called before you make a gesture.
export function createLife({ world, player, rest, cast, people, lumo = () => null, habits, lens = null, motions = () => null, camera = null, screen = () => null, release = () => {}, occupied = () => false, calm = 1, random = Math.random, whim = random }) {
  const nav = createNav(world), between = (a, b) => a + (b - a) * random(), any = list => list[Math.floor(random() * list.length)], view = new THREE.Frustum(), m4 = new THREE.Matrix4(), ball = new THREE.Sphere(new THREE.Vector3(), 1.25);
  const chance = list => { let all = 0; for (const [, w] of list) all += w; if (all <= 0) return null; let k = random() * all; for (const [v, w] of list) if ((k -= w) <= 0) return v; return list.at(-1)[0]; };
  // You, as the others meet you.
  const gone = () => !!cast.now?.bodiless;                                // you only look on (src/observe): nobody notices you
  const you = { id: 'you', r: 0.36, get x() { return player.x; }, get y() { return player.y; }, get z() { return player.z; }, get on() { return !rest.seat && !apart && !gone(); } };
  let eyes = 1.5, waiting = null, waited = 0, apart = false, chat = null, hugging = null, patting = null, near = null, asked = 0, pushed = 0, yours = null;
  world.people = [you];
  const all = people.map(p => {
    const body = Object.assign(createPlayer(world, { x: 0, y: 0, z: 0 }, p.id), { turns: TURNS }), person = { id: p.id, r: 0.34, x: 0, y: 0, z: 0, on: false }; world.people.push(person);
    return { ...p, body, person, rest: { seat: null, share: 0, up: false, from: null }, abroad: false, run: null, state: 'idle', partner: null, dt: 0, go: { x: 0, z: 0, pace: PACE }, face: null, look: undefined, sat: null, seen: false, spot: null, side: null, left: null, since: Infinity };      // the last three: src/life/answers.js
  });
  const byId = id => all.find(r => r.id === id), here = r => r.home() && cast.who !== r.id, acts = r => actsOf(r.home()?.motion), mine = () => actsOf(cast.now?.here?.motion);
  const at = r => r.abroad ? r.body : r.home()?.spot?.() ?? r.body, seated = r => r.abroad ? !!r.rest.seat : !r.home().up;
  const headOf = (motion, out) => { const b = motion?.rig?.bones.head; return b ? b.getWorldPosition(out) : null; };
  const where = r => { const b = r.abroad ? r.body : r.home().motion.rig.group.position; return b; };
  const sees = (a, b) => clearShare(world, a, b) === 1, eyesOf = () => [player.x, player.y + eyes, player.z];
  const lies = r => r.abroad && r.rest.seat?.pose === 'lie';
  const watching = seat => seat?.tv ? screen() : null, TV = {}, tvAt = new THREE.Vector3();
  const pet = () => cast.who === 'lumo' ? cast.now?.here : lumo(), hands = createHands({ player, rest, nav, mine: () => mine() ? cast.now.here.motion : null, pet: lumo, you: () => cast.who === 'lumo' ? cast.now?.here ?? null : null });      // pet: Lumo, also when you are him
  const petting = createPetting({ world, player, rest, camera, lens, random, mine: () => cast.who !== 'lumo' && mine() ? cast.now.here.motion : null, pet: () => cast.who === 'lumo' ? null : lumo(), may: () => !hugging && (!patting || patting.ready) && !hands.tie && !chat && !occupied() });
  const others = r => world.people.filter(q => q.on && q.id !== r.id).map(q => ({ x: q.x, y: q.y, z: q.z, r: q.r + 0.1 }));

  // ---- What one of them does, step by step. Every yield is one picture later.
  function* wait(r, s) { while ((s -= r.dt) > 0) yield; }
  function* facing(r, a) { r.face = a; for (let t = 0; t < 2.5 && Math.abs(turn((typeof a === 'function' ? a() : a) - r.body.facing)) > 0.08; t += r.dt) yield; }
  // Out from between the furniture, where one has just got up from a seat.
  function* clear(r) {
    const { body: b } = r; if (nav.free(b.x, b.y, b.z, BODY.half + 0.001)) return; let to = null; for (let far = 0.06; far < 0.9 && !to; far += 0.06) for (let i = 0; i < 16 && !to; i++) { const a = b.facing + (i % 2 ? -1 : 1) * Math.ceil(i / 2) * Math.PI / 8, x = b.x + Math.sin(a) * far, z = b.z + Math.cos(a) * far; if (nav.free(x, b.y, z)) to = { x, z }; } if (!to) return;
    const { x, z } = b, far = flat(b, to); for (let t = 0; t < 1;) { t = Math.min(1, t + r.dt * 0.6 / far); b.x = mix(x, to.x, t); b.z = mix(z, to.z, t); yield; }
  }
  // Down from the furniture they jumped onto hand in hand with you: over the nearest edge. Ways begin on the floor, so up there they would find none and stay for good.
  function* down(r) {
    const { body: b } = r, floor = nav.floor(b.x, b.z, b.y); if (b.moves.air || b.y - floor < 0.3) return; let to = null;
    for (const free of [true, false]) for (let far = 0.3; far < 3 && !to; far += 0.1) for (let i = 0; i < 24 && !to; i++) {
      const a = b.facing + (i % 2 ? -1 : 1) * Math.ceil(i / 2) * Math.PI / 12, x = b.x + Math.sin(a) * far, z = b.z + Math.cos(a) * far, y = nav.floor(x, z, b.y); if (!nav.free(x, y, z)) continue;
      let open = true; for (let d = 0.1; open && free && d < far; d += 0.1) open = !b.solid(b.x + Math.sin(a) * d, b.z + Math.cos(a) * d, b.y); if (open) to = { x, z };      // over the back of a sofa only when there is no other way
    }
    if (!to) return; const was = b.gives; b.gives = false; b.through = true;
    try { for (let t = 0; t < 4 && (b.moves.air || b.y - nav.floor(b.x, b.z, b.y) > 0.3 || t < 0.1); t += r.dt) { const dx = to.x - b.x, dz = to.z - b.z, d = Math.hypot(dx, dz); r.go.x = d > 0.05 ? dx / d : 0; r.go.z = d > 0.05 ? dz / d : 0; r.go.pace = 1.4; if (t > 1 && b.speed < 0.05 && !b.moves.air) b.moves.jump(); yield; } }
    finally { r.go.x = r.go.z = 0; b.gives = was; b.through = false; }
  }
  // The way round whoever stands about, unless that is a long detour, such as all round the house because somebody is in the doorway: then straight on, and they make room.
  const length = (from, way) => way.reduce((d, q, i) => d + flat(q, way[i - 1] ?? from), 0);
  function route(from, to, near, avoid) {
    const round = nav.way(from, to, { near, avoid }); if (!round || !avoid.length || length(from, round) < flat(from, to) * 1.5 + 2) return round;
    const plain = nav.way(from, to, { near }); return plain && length(from, round) > length(from, plain) * 1.5 + 2 ? plain : round;
  }
  // Walks there. until: stops early when this says so. Returns whether they came all the way.
  function* walk(r, to, { near = 0.25, pace = PACE, until = null, exact = false } = {}) {
    const { body } = r; r.face = null; yield* down(r); yield* clear(r); let path = route(body, to, near, others(r)) ?? nav.way(body, to, { near }), stuck = 0, tick = 0, x = body.x, z = body.z, under = clamp(body.speed / PACE), round = 0; if (!path) return false;
    try {
      while (path.length) {
        if (until?.()) return true;
        const p = path[0], dx = p.x - body.x, dz = p.z - body.z, d = Math.hypot(dx, dz), last = path.length === 1; body.gives = !last || d > 0.5; if (d < (last ? (exact ? 0.035 : 0.09) : 0.16) && (last || d < Math.max(0.05, body.speed * r.dt, body.speed * CARRIES) || nav.open(body, path[1]))) { path.shift(); continue; }      // past a corner only when the way on is free from here, or they would stand against the table
        // Whoever stands turns round first, and sets off gently. under: how far they are under way, 0 to 1.
        const way = Math.atan2(dx, dz); if (body.speed < 0.05) under = 0; if (!under && round < 1.3 && Math.abs(turn(way - body.facing)) > AROUND) { round += r.dt; r.face = way; r.go.x = r.go.z = 0; yield; continue; }
        r.face = null; round = 0; under = Math.min(1, under + r.dt / SETS); const v = (typeof pace === 'function' ? pace() : pace) * (last ? clamp(d / 0.4, 0.16, 1) : 1) * mix(0.35, 1, under) * Math.max(BEND, Math.cos(turn(way - body.facing))); r.go.x = dx / d; r.go.z = dz / d; r.go.pace = v;
        // Caught at an edge by a centimetre, because the way was taken a little wide: first beside it, then on.
        const by = body.speed < 0.15 && nav.beside(body, dx, dz); if (by) { r.go.x = by.x; r.go.z = by.z; r.go.pace = by.pace; }
        if ((tick += r.dt) > 0.7) {
          if (Math.hypot(body.x - x, body.z - z) < Math.min(0.1, v * 0.2)) {        // not getting on: round whoever is there, and at last between them
            if (++stuck > 7) return false; yield* clear(r); if (stuck > 2) body.through = true; path = route(body, to, near, stuck > 2 ? [] : others(r)) ?? path;
          } else { stuck = Math.max(0, stuck - 0.25); if (body.through && others(r).every(q => flat(q, body) > 0.42)) body.through = false; }
          tick = 0; x = body.x; z = body.z;
        }
        yield;
      }
      return true;
    } finally { r.go.x = r.go.z = 0; body.gives = !exact; }
  }
  // Up from wherever they sit, ready to walk.
  function* up(r) {
    const a = acts(r); if (a?.still) a.stop();
    if (!r.abroad) {
      const h = r.home(); h.rise(true); r.rising = true; try { for (let t = 0; !h.up && t < 9; t += r.dt) yield; } finally { r.rising = false; }
      const b = r.home().roam(true); Object.assign(r.body, { x: b.x, y: b.y, z: b.z, facing: b.facing, vx: 0, vz: 0, vy: 0, wx: 0, wz: 0, speed: 0, through: false }); r.body.y = r.body.floorAt(b.x, b.z, b.y + 0.05); r.rest.seat = null; r.rest.share = 0; r.abroad = true; r.place?.empty(true); nav.clear();
    } else if (r.rest.seat) { r.rest.up = true; while (r.rest.seat) yield; }
  }
  // Home again, and down on their own place.
  function* back(r) {
    if (!r.abroad) { r.state = 'home'; r.look = undefined; if (r.home().risen) r.home().rise(false); return; } yield* up(r);      // called back while they are still getting up there: down again
    // Somebody else sits there: something else first. Nobody is ever sent away from it.
    for (let mine = false; !mine;) {
      while (sitter(r)) { if (habits.now(r.id).follow >= 95 && reachable()) return; if (random() < 0.4) yield* rests(r); else yield* visit(r, any(['window', 'stroll', 'fire'])); r.state = 'free'; yield* wait(r, 3); }
      mine = yield* goHome(r);
    }
  }
  const ownOf = r => r.place?.seat ?? r.home()?.chair ?? null, sitter = r => { const s = ownOf(r); return !!s && (rest.seat === s || !!s.taken && s.taken !== r.id); };
  function* goHome(r) {
    r.state = 'home'; r.look = undefined; const door = () => r.home().door; let ok = false;
    for (let i = 0; i < 4 && !ok; i++) { const d = door(); if (!d) return true; if (sitter(r)) return false; ok = (yield* walk(r, d, { near: 0.3, exact: true, until: () => sitter(r) })) && !sitter(r); if (!ok && !sitter(r)) yield* wait(r, 3); }
    const taken = far => world.people.some(q => q.on && q.id !== r.id && flat(q, door()) < far && Math.abs(q.y - door().y) < 1);
    for (let t = 0; t < 20 && taken(0.85); t += r.dt) yield;       // somebody is standing there: wait a little
    if (!ok) for (let t = 0; r.seen && t < 40; t += r.dt) yield;
    if (sitter(r)) return false;
    const d = door(); if (ok) { yield* facing(r, d.facing); const { x, z } = r.body, far = flat(r.body, d); for (let t = 0; t < 1; t = Math.min(1, t + r.dt / Math.max(0.05, far / 0.5))) { r.body.x = mix(x, d.x, t); r.body.z = mix(z, d.z, t); yield; } }
    for (let t = 0; t < 8 && taken(0.66); t += r.dt) yield; if (sitter(r)) return false; Object.assign(r.body, d); settle(r, false); return true;
  }
  function settle(r, drop = true) {
    if (drop) answers.forget(r); if (r.rest.seat) r.rest.seat.taken = null; Object.assign(r.rest, { seat: null, share: 0, up: false }); if (r.spot) r.spot.by = null; r.spot = null; r.face = null; r.go.x = r.go.z = 0; r.body.through = false; r.person.on = false; r.look = undefined;
    if (r.abroad) { r.abroad = false; if (!drop) { r.home().roam(false); r.place?.empty(false); } nav.clear(); } r.state = 'idle';
  }
  // A place to stand in front of a seat, or anywhere beside a bed.
  function before(s) {
    const y = FLOOR_Y[s.f]; for (const far of [0.5, 0.62, 0.76, 0.92, 1.08, ...(s.pose === 'sit' && !s.lent ? [] : [1.2, 1.32, 1.44])]) for (let i = 0; i < 13; i++) { const a = s.facing + (i % 2 ? -1 : 1) * Math.ceil(i / 2) * 0.26, x = s.at[0] + Math.sin(a) * far, z = s.at[1] + Math.cos(a) * far; if (nav.free(x, y, z)) return { x, y, z }; } return null;
  }
  // Whether this seat is still in the house after a room has changed; a borrowed one goes with its bed or its soft floor.
  const stands = s => s.lent ? seats.some(q => q === s.bed || s.pad && !q.lent && q.pad === s.pad) : seats.includes(s);
  const freeSeats = (test = () => true) => seats.filter(s => (s.pose === 'sit' || s.pose === 'lounge') && !s.taken && !s.lent && s !== rest.seat && OPEN.has(roomAt(s.at[0], FLOOR_Y[s.f] + 0.5, s.at[1]).id) && test(s));
  function* sitOn(r, s) {
    const p = before(s) ?? (s.pad ? { x: s.at[0] + Math.sin(s.facing) * 0.8, y: r.body.y, z: s.at[1] + Math.cos(s.facing) * 0.8 } : null); if (!p || s.taken) return false; s.taken = r.id; r.state = 'walk'; let ok = false; try { ok = (yield* walk(r, p, { until: () => rest.seat === s })) && rest.seat !== s; } finally { if (!ok && s.taken === r.id) s.taken = null; } if (!ok) return false;      // called away on the way there: the seat is free again
    Object.assign(r.rest, { seat: s, share: 0, up: false, from: { x: r.body.x, y: r.body.y, z: r.body.z, facing: r.body.facing } }); r.face = null; while (r.rest.share < 1) yield; return true;
  }

  // One small movement, and the while until the next.
  const made = () => (motions()?.list() ?? []).filter(c => (motions().get(c.id)?.kind ?? 'person') === 'person');
  const wants = r => { const on = watching(r.rest.seat); if (on && r.rest.share === 1) return WATCH[on.mode] ?? WATCH.film; if (lies(r)) return BED; if (r.rest.seat?.does) return r.rest.seat.does; const s = habits.now(r.id), sit = seated(r), list = SMALL.filter(([k]) => !(k === 'sway' && sit)).map(([k]) => [k, s[k] * (k === 'read' && !sit ? 0.3 : 1)]); for (const c of made()) if (c.pose === 'any' || c.pose === (sit ? 'sit' : 'stand')) list.push(['m:' + c.id, s['m:' + c.id] ?? 0]); return list; };
  function start(a, name, o) {                         // how long it takes
    if (!name.startsWith('m:')) { a.play(name, o); return a.long; }
    const id = name.slice(2), c = motions()?.get(id); if (!c) return 0; a.play2(motions().player(id, { loop: false })); return c.seconds ?? 4;
  }
  function* small(r, name = chance(wants(r))) {
    const a = acts(r), s = habits.now(r.id); for (let t = 0; t < 4 && (r.answer > 0 || a?.name === 'wave'); t += r.dt) yield;      // first they wave back. Not for ever: a gesture stands still while nobody sees them
    if (a && name) { r.state = 'idle'; if (['read', 'draw', 'doze'].includes(name)) r.look = null; let left = start(a, name, name === 'draw' ? { on: r.rest.seat.sheet } : undefined); if (name === 'play') { while ((left -= r.dt) > 0 && watching(r.rest.seat)?.mode === 'game') yield; if (left > 0) a.stop(); return; } yield* wait(r, left); r.look = undefined; }      // the controller goes away when something else is on
    r.state = 'free'; yield* wait(r, mix(22, 3.5, s.lively / 100) * between(0.6, 1.4) / calm); r.state = 'idle';
  }
  const tripsOf = s => [['stroll', s.stroll], ['window', s.window], ['fire', s.fire], ['social', s.social], ['games', s.games], ['room', s.room], ['follow', s.follow]];
  function until(s) { const sum = tripsOf(s).reduce((n, [, w]) => n + w, 0); return sum ? mix(280, 45, s.lively / 100) * clamp(160 / sum, 0.7, 5) / calm : Infinity; }      // seconds at home between two rounds through the house

  // To one of the places, and what one does there.
  function* visit(r, kind) {
    const free = SPOTS.filter(p => p.kind === kind && !p.by && p !== r.last && flat({ x: p.at[0], z: p.at[2] }, player) > 0.8); let p = any(free); if (!p) return false; r.last = p; p.by = r.id; r.spot = p; const [x, y, z] = p.at; r.state = 'walk';
    try {
      if (!(yield* walk(r, { x, y, z }, { exact: true }))) return false; yield* facing(r, p.facing); const a = acts(r);
      for (const group of p.acts) { r.state = 'idle'; const name = any(group); r.look = name === 'read' ? null : undefined; if (a) yield* wait(r, start(a, name)); r.state = 'free'; yield* wait(r, between(1, 3)); }
      return true;
    } finally { p.by = null; r.spot = null; r.look = undefined; }
  }
  function* rests(r) {                              // sits down somewhere
    const list = freeSeats(s => s.whose !== r.id && s.f === floorOf(r.body.x, r.body.y, r.body.z)).sort((a, b) => Math.hypot(a.at[0] - r.body.x, a.at[1] - r.body.z) - Math.hypot(b.at[0] - r.body.x, b.at[1] - r.body.z)).slice(0, 4); if (!list.length || !(yield* sitOn(r, any(list)))) return;
    for (let i = 0; i < 2 + random() * 2; i++) yield* small(r); yield* up(r);
  }
  function* games(r) {                              // to the game room, for a good while. Whoever is there already has company
    return yield* stay(r, freeSeats(s => roomAt(s.at[0], FLOOR_Y[s.f] + 0.5, s.at[1]).id === 'game'), between(50, 130));
  }
  function* own(r) {                                // to their own room: one seat or the bed, and now and then another after it
    let was = null; for (let i = 0, n = random() < 0.5 ? 2 : 1; i < n; i++) {
      const list = seats.filter(s => s !== was && !s.pad && s.whose !== r.id && !s.taken && !s.lent && s !== rest.seat && s !== rest.seat?.bed && roomAt(s.at[0], FLOOR_Y[s.f] + 0.5, s.at[1]).id === ROOM[r.id] && !(s.pose === 'lie' && rest.seat?.pose === 'lie')); if (!list.length) return i > 0;      // the bed stays yours while you lie in it
      was = any(list); if (!(yield* stay(r, [was], between(60, 140)))) return i > 0;
    } return true;
  }
  function* stay(r, list, secs) {                   // on one of these seats for so long, then up again
    if (!list.length || !(yield* sitOn(r, any(list)))) return false;
    for (let t = secs; t > 0; t -= r.dt) { const part = small(r); while (t > 0 && !part.next().done) { t -= r.dt; yield; } part.return(); } acts(r)?.stop(); r.look = undefined; r.state = 'idle'; yield* up(r); return true;
  }
  // Goes to somebody and talks with them for a while.
  const ready = q => here(q) && ['free', 'idle'].includes(q.state) && !q.partner && !lies(q) && !(q.rest.seat && q.rest.share < 1) && !q.home().motion.hold && acts(q);
  function beside(q, far = 1) {                     // where to stand to talk with someone
    const p = where(q), y = q.y ?? p.y, f = q.facing ?? (q.abroad ? q.body.facing : q.home().door?.facing ?? 0), floor = Math.round((y ?? 0) / 3) * 3; let best = null, most = -Infinity;
    for (const d of [far, far + 0.2, far + 0.45, far + 0.7]) for (let i = 0; i < 16; i++) { const a = i * Math.PI / 8, x = p.x + Math.sin(a) * d, z = p.z + Math.cos(a) * d; if (!nav.free(x, floor + 0.05, z) || world.people.some(o => o.on && o.id !== q.id && flat(o, { x, z }) < 0.6)) continue; const good = Math.cos(a - f) - (d - far) * 0.6 - Math.abs(Math.sin(a - f)) * 0.1; if (good > most) { most = good; best = { x, y: floor, z }; } } return best;
  }
  function* meet(r) {
    const q = any(all.filter(q => q !== r && ready(q))); if (!q) return false; const p = beside(q); if (!p) return false; r.state = 'walk'; const w = where(q), x0 = w.x, z0 = w.z;
    if (!(yield* walk(r, p)) || !ready(q) || Math.hypot(where(q).x - x0, where(q).z - z0) > 0.8) return false;
    const secs = between(14, 30); drop(q); r.partner = q; q.partner = r; q.run = talks(q, r, secs, false); yield* talks(r, q, secs, true); return true;
  }
  function* talks(r, q, secs, first) {
    r.state = 'talk'; r.look = q; if (r.abroad && !r.rest.seat) r.face = () => towards(r.body, where(q)); const a = acts(r); let mineNow = first;
    try {
      a.play(first ? 'wave' : 'nod'); yield* wait(r, 2);
      for (let t = 0; t < secs && q.partner === r; mineNow = !mineNow) { const s = 4; a.play(mineNow ? (random() < 0.12 ? 'laugh' : 'talk') : 'listen'); for (let n = 0; n < s && q.partner === r; n += r.dt, t += r.dt) yield; }
      a.play(first ? 'nod' : 'wave'); yield* wait(r, 1.8);
    } finally { a.stop(); r.partner = null; r.look = undefined; r.face = null; r.state = 'idle'; }
  }

  // Stays with you. secs: for how long, or as long as that is what is chosen.
  const reachable = () => !gone() && !PRIVATE.has(roomAt(player.x, player.y + 0.5, player.z).id);
  function* follow(r, secs = Infinity) {
    yield* up(r); r.state = 'follow'; let next = 3;
    for (let t = 0; t < secs && !gone() && (secs < Infinity || habits.get(r.id, 'follow') >= 95); t += r.dt) {
      const d = flat(r.body, player), apartY = Math.abs(r.body.y - player.y) > 0.8, close = () => flat(r.body, player) < 1.5 && Math.abs(r.body.y - player.y) < 0.5;
      if (r.rest.seat) { if (!rest.seat || rest.up || d > 4.5) { yield* up(r); r.state = 'follow'; continue; } }
      else if (reachable() && (d > 2.3 || apartY)) {
        const to = { x: player.x, y: player.y, z: player.z }; if (Math.abs(player.y - player.floorAt(player.x, player.z, player.y)) > 0.2) { yield; continue; }
        if (!(yield* walk(r, to, { near: 1.3, pace: () => clamp(0.75 + flat(r.body, player) * 0.42, 1, 3.4), until: () => close() || flat(to, player) > 0.9 }))) yield* wait(r, 1.5); r.face = null; next = Math.max(next, 2); yield; continue;
      } else if (rest.seat && rest.share === 1 && !r.rest.seat) {
        const s = freeSeats(s => Math.abs(FLOOR_Y[s.f] - player.y) < 0.5 && Math.hypot(s.at[0] - player.x, s.at[1] - player.z) < 3.4).sort((a, b) => Math.hypot(a.at[0] - player.x, a.at[1] - player.z) - Math.hypot(b.at[0] - player.x, b.at[1] - player.z))[0]; if (s && (r.tired = (r.tired ?? 0) - r.dt) < 0) { r.tired = (yield* sitOn(r, s)) ? 0 : 2; r.state = 'follow'; yield; continue; }
      }
      if (!r.rest.seat && player.speed < 0.3 && (r.crowd = (r.crowd ?? 0) - r.dt) < 0 && others(r).some(q => flat(q, r.body) < 0.6 && Math.abs(q.y - r.body.y) < 0.5)) {      // too close to somebody else who came along: to a free place around you
        r.crowd = between(1, 2.5); const s = beside({ id: r.id, abroad: true, body: player }, 1.15); if (s) { r.body.through = true; yield* walk(r, s, { until: () => player.speed > 0.6 }); r.body.through = false; r.state = 'follow'; yield; continue; }
      }
      if (!r.rest.seat) r.face = Math.abs(turn(towards(r.body, player) - r.body.facing)) > 0.9 && player.speed < 0.3 ? towards(r.body, player) : r.face;
      if ((next -= r.dt) < 0) { const a = acts(r), name = chance(wants(r)); next = name === 'play' ? 0 : mix(22, 5, habits.get(r.id, 'lively') / 100) * between(0.7, 1.4); if (a && name) next += start(a, name); }
      if (player.speed > 0.8 && acts(r)?.still) acts(r).stop();
      yield;
    }
  }

  function* round(r) {                              // up, one to three things, and home
    const s = habits.now(r.id); r.state = 'walk'; yield* up(r);
    for (let i = 0, n = 1 + Math.floor(random() * (1 + s.lively / 40)); i < n; i++) {
      const kind = chance(tripsOf(habits.now(r.id))); if (!kind) break;
      if (kind === 'social') yield* meet(r); else if (kind === 'games') yield* games(r); else if (kind === 'room') yield* own(r); else if (kind === 'follow') { if (reachable() && flat(r.body, player) < 14) yield* follow(r, between(25, 50)); } else yield* visit(r, kind);
      if (random() < 0.35) yield* rests(r);
    }
    yield* back(r);
  }
  function* living(r) {
    if (r.left) yield* answers.again(r, true); if (r.abroad) yield* back(r); r.sat ??= between(0.35, 0.9); r.state = 'free'; yield* wait(r, between(0.5, 5));
    for (;;) {
      yield; const s = habits.now(r.id);
      if (s.follow >= 95 && reachable()) { yield* follow(r); yield* back(r); r.sat = 0; }
      else if (r.sat >= 1) { yield* round(r); r.sat = -between(0, 0.4); }
      else yield* small(r);
    }
  }

  // ---- With you.
  const facesYou = r => () => towards(r.body, player);
  function* chatting(r) {
    r.state = 'you'; r.look = 'you'; const a = acts(r); if (lies(r)) { yield* up(r); r.state = 'you'; }
    if (r.abroad && !r.rest.seat) {
      const s = rest.seat && freeSeats(s => Math.abs(FLOOR_Y[s.f] - player.y) < 0.5 && Math.hypot(s.at[0] - player.x, s.at[1] - player.z) < 2.6)[0]; if (s) yield* sitOn(r, s);
      else if (flat(r.body, player) > 1.5) yield* walk(r, player, { near: 1.05, until: () => flat(r.body, player) < 1.15 }); if (!r.rest.seat) r.face = facesYou(r);
    }
    for (let who = 0; chat === r; who = 1 - who) {     // now one, now the other
      const s = between(3.2, 6), y = mine(); a.play(who ? 'listen' : random() < 0.1 ? 'laugh' : 'talk'); if (y && player.speed < 0.3) y.play(who ? 'talk' : 'listen');
      for (let t = 0; t < s && chat === r; t += r.dt) { if (rest.seat && rest.share === 1 && r.abroad && !r.rest.seat && !r.tried) { r.tried = true; const s = freeSeats(s => Math.abs(FLOOR_Y[s.f] - player.y) < 0.5 && Math.hypot(s.at[0] - player.x, s.at[1] - player.z) < 2.6)[0]; if (s) { a.stop(); yield* sitOn(r, s); } } yield; }
    }
    r.tried = false; a.play('nod'); yield* wait(r, 1.6); r.sat = Math.min(r.sat ?? 0, 0.5);
  }
  const endChat = () => { if (!chat) return; chat = null; if (['talk', 'listen'].includes(mine()?.name)) mine().stop(); };
  // The other's back, as real points for the hands: the right one over the shoulder, the left one lower.
  const arms = motion => { const c = new THREE.Vector3(), f = new THREE.Vector3(), l = new THREE.Vector3(), R = new THREE.Vector3(), L = new THREE.Vector3(); return () => { const { bones } = motion().rig, k = motion().size, e = bones.chest.matrixWorld; bones.chest.getWorldPosition(c); f.setFromMatrixColumn(e, 2).setY(0).normalize(); l.set(f.z, 0, -f.x); R.copy(c).addScaledVector(f, -0.155 * k).addScaledVector(l, 0.115 * k); R.y += 0.115 * k; L.copy(c).addScaledVector(f, -0.15 * k).addScaledVector(l, -0.12 * k); L.y -= 0.05 * k; return { R, L }; }; };
  // Where to stand beside you: on the side they come from, for you turn to them. Nobody walks round you to be in front.
  const spotBy = (far, body) => { const all = [], from = towards(player, body); for (let i = 0; i < 16; i++) { const a = player.facing + i * Math.PI / 8, x = player.x + Math.sin(a) * far, z = player.z + Math.cos(a) * far; if (!nav.free(x, player.y, z)) continue; all.push({ x, y: player.y, z, good: Math.cos(a - from) + 0.12 * Math.cos(a - player.facing) }); }
    let best = null, least = Infinity; for (const p of all.sort((a, b) => b.good - a.good).slice(0, 6)) { const d = nav.far(body, p); if (d < least - 0.4) { least = d; best = p; } if (d < flat(body, p) + 0.3) break; } return best;      // with a sofa between you, the side that is really the shortest to walk to
  };
  function* close(r, far, name, o) {                // comes right up to you, does it, and steps back
    r.state = 'you'; r.look = 'you'; hugging = { r, x: player.x, z: player.z, on: false }; const mineNow = hugging, stay = () => hugging === mineNow && Math.hypot(player.x - mineNow.x, player.z - mineNow.z) < 0.35;
    try {
      yield* up(r); r.state = 'you'; const p = spotBy(0.8, r.body); mineNow.turn = () => towards(player, r.body); if (!p || !(yield* walk(r, p, { until: () => !stay() })) || !stay()) return; r.face = facesYou(r); yield* wait(r, 0.5);
      r.body.through = true; apart = true; const slide = function* (to, v) { for (let t = 0; t < 3; t += r.dt) { const d = flat(r.body, player), step = clamp(to - d, -v * r.dt, v * r.dt), a = towards(player, r.body), side = o.side ?? 0; r.body.x = player.x + Math.sin(a) * (d + step); r.body.z = player.z + Math.cos(a) * (d + step); if (Math.abs(to - d) < 0.01) return; yield; } };
      mineNow.on = true; if (name === 'hug') { acts(r).play('hug', { with: arms(() => cast.now.here.motion) }); mine()?.play('hug', { with: arms(() => r.home().motion) }); r.look = null; } else acts(r).play(name, o);
      yield* slide(far, 0.55); for (let t = 0; t < (name === 'hug' ? 3.6 : 3.2) && stay(); t += r.dt) yield; acts(r).stop(); if (mine()?.name === 'hug') mine().stop(); yield* wait(r, 0.35); r.look = 'you'; yield* slide(0.8, 0.5);
    } finally { if (mine()?.name === 'hug') mine().stop(); apart = false; r.body.through = false; if (hugging === mineNow) hugging = null; }
    yield* wait(r, 1.2);
  }
  // Comes to within your arm's length and stays there while you pat their head and play with their hair (pat.js), then steps back. Whoever sits within your reach stays seated.
  function* patted(r) {
    r.state = 'you'; r.look = 'you'; const now = patting = { r, x: player.x, z: player.z, ready: false }, body = cast.now.here.motion, stay = () => patting === now && (rest.seat || petting.on || Math.hypot(player.x - now.x, player.z - now.z) < 0.35); let who = null;
    for (; rest.seat; now.x = player.x, now.z = player.z) { yield; if (!stay() || !rest.up) return; }      // you get up first
    // How far apart: so that the arm goes up to the head a little bent, closer for whoever is taller.
    const tall = r.home().motion.rig.at.head.y + 0.12 - body.rig.at.upperArmL.y, arm = (body.arms.L.u.length() + body.arms.L.l.length()) * 0.92, far = clamp(Math.sqrt(Math.max(0, arm * arm - tall * tall)) + 0.06, NEXT, 0.48), sits = () => seated(r) && !lies(r) && (!r.abroad || r.rest.share === 1);
    const slide = function* (to, v) { for (let t = 0; t < 3 && stay(); t += r.dt) { const d = flat(r.body, player), by = clamp(to - d, -v * r.dt, v * r.dt), a = towards(player, r.body); r.body.x = player.x + Math.sin(a) * (d + by); r.body.z = player.z + Math.cos(a) * (d + by); if (Math.abs(to - d) < 0.01) return; yield; } };
    try {
      const head = headOf(r.home().motion, new THREE.Vector3()), near = sits() && Math.hypot(head.x - player.x, head.z - player.z) < arm + 0.12;
      if (!near) { yield* up(r); r.state = 'you'; const p = spotBy(0.7, r.body); now.turn = () => towards(player, r.body); if (!p || !(yield* walk(r, p, { until: () => !stay() })) || !stay()) return; r.face = facesYou(r); yield* wait(r, 0.3); r.body.through = apart = true; yield* slide(far, 0.5); if (!stay()) return; }
      const { her } = r.home(); who = r.patted?.fits(her) ? r.patted : r.patted = createPatted(her); who.step(); now.who = who; who.need = sits() ? 0 : clamp((who.crown.top - body.rig.at.upperArmL.y - arm * 0.87) / 0.2); now.ready = true; if (!petting.begin(true, who)) return; acts(r).play('patted', { with: () => who.now });
      while (stay() && petting.on) { if (acts(r).name !== 'patted') acts(r).play('patted', { with: () => who.now }); yield; }
      acts(r).stop(); if (patting === now) patting = null; if (!near && Math.hypot(player.x - now.x, player.z - now.z) < 0.5) { yield* wait(r, 0.5); yield* back2(); }
    } finally { who?.end(); if (acts(r)?.name === 'patted') acts(r).stop(); if (!patting || patting === now) apart = false; r.body.through = false; if (patting === now) { patting = null; if (now.ready) petting.end(); } }
    function* back2() { for (let t = 0; t < 2 && flat(r.body, player) < 0.75; t += r.dt) { const a = towards(player, r.body), d = flat(r.body, player) + 0.45 * r.dt; r.body.x = player.x + Math.sin(a) * d; r.body.z = player.z + Math.cos(a) * d; yield; } }
    yield* wait(r, 1.2);
  }
  // The place next to a seat you have taken: on the same edge of the bed, in the other half of a wide bed, beside you on a soft floor, on the edge when you lie, or the nearest chair or sofa.
  function nextTo(mine, p) {
    const by = s => Math.hypot(s.at[0] - mine.at[0], s.at[1] - mine.at[1]), level = s => s.f === mine.f && !s.taken && s !== mine;
    if (mine.bed) return mine.pair && !mine.pair.taken ? mine.pair : null;
    if (mine.pose === 'lie') { const other = !mine.pad && seats.find(s => s.pose === 'lie' && !s.pad && !s.own && level(s) && by(s) < 1.2 && Math.abs(turn(s.facing - mine.facing)) < 0.1); return other || besideIn(world, p, mine); }
    return freeSeats(s => level(s) && by(s) < 1.7).sort((a, b) => by(a) - by(b))[0] ?? null;
  }
  // Whether the two who sit or lie are close enough for their hands to meet.
  const reaches = r => flat(r.body, hands.first.body) < 1.7;
  // Hand in hand: comes to you, walks beside you into any room, for you are the one who leads, sits down next to you, and finds you again when something came between.
  function* together(r) {
    const t = hands.begin('hand', r), held = () => hands.tie === t, by = () => hands.first.body, their = () => hands.first.rest, near = () => flat(r.body, by()) < (t.held ? 1.45 : 1.15) && Math.abs(r.body.y - by().y) < 0.75, facesThem = () => towards(r.body, by());      // by: whoever leads, you or the one you were (src/observe)
    try {
      r.look = 'you'; yield* up(r); r.state = 'with'; r.look = undefined; let tired = 0, beyond = 0, on = null;
      while (held()) {
        const player = by(), rest = their(); r.held = null; r.go.x = r.go.z = 0; tired -= r.dt;
        if (r.rest.seat) { beyond = r.rest.share === 1 && rest.seat && !rest.seat.rolling && !reaches(r) ? beyond + r.dt : 0; if (!rest.seat || rest.up || rest.seat.bed !== on?.bed || rest.seat.pose !== on?.pose || beyond > 1.5) { t.on = false; beyond = 0; tired = 0; yield* up(r); } else { t.on = rest.share === 1 && r.rest.share === 1; yield; } continue; }
        if (rest.seat) { t.on = false; if (rest.share === 1 && !rest.up && !rest.seat.rolling && tired < 0) { on = rest.seat; const s = nextTo(rest.seat, player); tired = 3; if (s) { yield* sitOn(r, lend(s)); r.state = 'with'; continue; } } r.face = facesThem; yield; continue; }
        r.face = null;
        t.hid = sees([player.x, player.y + eyes, player.z], [r.body.x, r.body.y + 1.2, r.body.z]) ? 0 : t.hid + r.dt;      // the edge of a door or a tree between you for a moment is nothing
        if (!near() || t.late > 1 || t.hid > (t.on ? 0.7 : 0)) { t.on = t.held = false; t.trail.length = t.late = t.side = t.back = t.hid = 0; const to = { x: player.x, y: nav.floor(player.x, player.z, player.y), z: player.z }; if (!(yield* walk(r, to, { near: player.y - to.y > 0.3 ? 1.6 : 0.6, pace: () => clamp(1.1 + flat(r.body, player) * 0.5, Math.max(1.2, player.speed * 1.2), 4), until: () => !held() || near() && flat(r.body, player) < 0.95 || flat(to, player) > 0.7 }))) yield* wait(r, 0.6); r.body.through = false; yield; continue; }
        hands.walk(r, r.dt); yield;
      }
    } finally { if (held()) hands.end(); r.held = null; r.look = undefined; }
    r.state = 'idle'; if (acts(r)) acts(r).play('nod'); yield* wait(r, 1.6); if (habits.get(r.id, 'follow') >= 95) yield* follow(r);
  }
  // Let go where he never flies by himself, such as upstairs, he is shown the way down along the floor.
  function guide(l) {
    const { mind } = l, { me } = mind; if (mind.air.free(me.x, me.y, me.z)) { mind.led = null; mind.start('hover'); return; }
    const floor = player.floorAt(me.x, me.z, me.y - 0.3), path = nav.way({ x: me.x, y: floor, z: me.z }, { x: 9.3, y: 0, z: 7.6 }, { near: 0.5 }) ?? [{ x: 9.3, y: 0, z: 7.6 }]; let y = floor, high = me.y - floor, x = me.x, z = me.z;
    mind.led = dt => {
      const p = path[0]; if (!p || y < 0.5 && mind.air.free(me.x, me.y, me.z)) { mind.led = null; mind.start('hover'); return null; }
      const dx = p.x - x, dz = p.z - z, d = Math.hypot(dx, dz), v = Math.min(d, 1.3 * dt); if (d < 0.12) path.shift(); if (d) { x += dx / d * v; z += dz / d * v; } y = player.floorAt(x, z, y); high += clamp(1.2 - high, -0.8 * dt, 0.8 * dt); return { x, y: me.y + clamp(y + high - me.y, -1.2 * dt, 1.2 * dt), z, facing: d ? Math.atan2(dx, dz) : me.facing, pose: 'glide' };
    };
  }
  // After you were them: a while where you left them, sitting or standing, and then home and on with their day.
  function* stays(r) {
    r.state = 'idle'; if (r.body.moves.stance !== 'stand') { yield* wait(r, between(1.5, 3)); r.body.moves.take('stand'); } yield* wait(r, between(1, 3));
    for (let i = 0; i < 2 + random() * 2; i++) yield* small(r); yield* living(r);
  }
  // While you only look on, the one you were goes on holding the hand: they stay as you left them, and the other one with them.
  function* leads(r) {
    r.state = 'with'; r.look = undefined; try { while (hands.tie?.r && hands.first.body === r.body) yield; } finally { if (hands.tie && hands.first.body === r.body) hands.end(); }
    yield* stays(r);
  }
  const letGo = () => { const t = hands.tie; if (!t) return; const l = !t.r && lumo(); hands.end(); if (l) guide(l); };
  // Two hands, or a thing in them: then nobody can be held as well.
  const both = name => { const a = ACTS[name]; if (!a || a.pose.length > 1 && name !== 'stretch') return !a; const p = a.pose(1, {}, {}); return !!p.holds || !!p.L && !!p.R; };
  const drop = r => { if (r.partner) { r.partner.partner = null; r.partner = null; } r.side?.return(); r.side = null; r.run?.return(); r.run = null; if (r.rest.seat && r.rest.share < 1 && !r.rest.up) r.rest.up = true; if (r.spot) { r.spot.by = null; r.spot = null; } r.go.x = r.go.z = 0; r.face = null; r.look = undefined; };
  const ask = (r, script) => { drop(r); r.run = script; };

  // ---- Every picture.
  // Whom they look at, and where that is: src/life/attention.js decides, and here it becomes a point. aside turns it a little away from the face.
  const BUSY = ['read', 'draw', 'play'], attention = createAttention({ random: whim }), from = new THREE.Vector3();
  const headAt = (id, out) => {
    if (id === 'you') return gone() ? null : (cast.who === 'lumo' ? out.copy(pet()?.group.position ?? out) : headOf(cast.now?.here?.motion, out)) ?? out.set(player.x, player.y + eyes, player.z);
    if (id === 'lumo') { const l = lumo(); return l ? out.copy(l.group.position) : null; } const r = byId(id); if (!r || !here(r)) return null;
    if (r.abroad && !r.seen) return out.set(r.body.x, r.body.y + (r.rest.seat ? 1.1 : 1.45), r.body.z);      // outside the picture they are only moved, and their bones stay where they were last drawn
    return headOf(r.home().motion, out);
  };
  const facingOf = r => r.abroad ? r.body.facing : r.home().motion.state.facing, idOf = who => who === cast.who ? 'you' : who, spot3 = new THREE.Vector3(), mid = v => [v.x, v.y, v.z];
  // Whether r could see them from there: near enough, not behind, and nothing between. The last costs the most, so it is asked last, and only when somebody chooses.
  function couldSee(r, id, far, side = Math.PI) {
    const a = headAt(r.id, from), b = a && headAt(id, spot3); if (!b || Math.abs(a.y - b.y) > 1.6 || Math.hypot(a.x - b.x, a.z - b.z) > far) return false;
    return Math.abs(turn(Math.atan2(b.x - a.x, b.z - a.z) - facingOf(r))) < side && sees(mid(a), mid(b));
  }
  const everyone = r => ['you', 'lumo', ...all.map(q => q.id)].filter(id => id !== r.id && id !== cast.who);
  // Somebody comes close, or sits down close by: noticed once, until they have been away.
  function arrivals(r) {
    for (const id of everyone(r)) {
      const a = headAt(r.id, from), b = a && headAt(id, spot3), d = b && Math.abs(a.y - b.y) < 1.6 ? Math.hypot(a.x - b.x, a.z - b.z) : Infinity, met = r.met ??= new Map(); if (d > CLOSE + 0.8) { met.delete(id); continue; }
      const sits = id === 'you' ? !!rest.seat : id !== 'lumo' && seated(byId(id)), was = met.get(id); if (d > CLOSE || was && (was.sits || !sits)) { if (was) was.sits = sits; continue; } if (!couldSee(r, id, CLOSE, SIDE + 0.25)) continue;
      met.set(id, { sits }); attention.notice(r.id, { key: `comes:${id}`, who: id, why: 'comes', strength: id === 'you' ? 1.3 : 0.75, secs: (id === 'you' ? 2.2 : 1.2) + whim() * 1.6 });
    }
  }
  const mostly = r => ({ often: clamp(habits.get(r.id, 'social') / 70), others: () => everyone(r).map(id => [id, id === 'you' ? 2.4 : id === 'lumo' ? 0.5 : 1]).filter(([id]) => couldSee(r, id, CLOSE, SIDE)) });
  function gaze(r) {
    const out = r.eye ??= new THREE.Vector3(), l = r.look, name = acts(r)?.name, screenAt = l === undefined && r.abroad && watching(r.rest.seat); out.far = undefined; r.turns = null;
    const now = attention.step(r.id, r.dt, { ...r.mostly ??= mostly(r), often: clamp(habits.get(r.id, 'social') / 70), asleep: name === 'doze' || name === 'hug' || lies(r) && r.home().motion.act?.shut, shut: l === null || BUSY.includes(name) || r.body.speed > 0.3 && r.abroad, base: screenAt ? TV : null, on: l ? { who: l === 'you' ? 'you' : l.id, talks: name === 'talk' } : null });
    if (!now) return null; if (now.base) return out.set(...(r.rest.seat.above?.() ?? screenAt.at));
    if (now.who ? !headAt(now.who, out) : !(typeof now.point === 'function' ? now.point(out) : out.copy(now.point))) { attention.lost(r.id); return null; }
    if (now.why === 'speaks' && name === 'look') acts(r).stop(); out.far = SPOKEN + 1; const a = headAt(r.id, from), x = out.x - a.x, z = out.z - a.z, d = Math.hypot(x, z);
    if (now.why === 'speaks' && !now.aside && r.abroad && !r.rest.seat && ['free', 'idle'].includes(r.state)) { const to = Math.atan2(x, z); if (Math.abs(turn(to - r.body.facing)) > 0.9) r.turns = to; }
    if (now.aside) { const [s, c] = [Math.sin(now.aside[0] * D), Math.cos(now.aside[0] * D)]; out.set(a.x + x * c + z * s, out.y - Math.tan(now.aside[1] * D) * d, a.z + z * c - x * s); } return out;
  }
  // What they do when they notice you come in.
  const answers = createAnswers({ world, nav, player, rest, cast, habits, random: whim, attention, all, ways: { wait, walk, facing, up, back, sitOn }, of: { byId, here, acts, where, facingOf, seated, lies }, taken: () => !!chat || !!hugging || !!hands.tie?.r || petting.on, gone, reachable, watching, freeSeats, sees, eyesOf });
  // A line is said, by you or by one of them: whoever could hear it looks, and the speaker looks at whoever spoke before, or at whoever is closest.
  let spoke = null;
  function heard(id, secs) {
    const by = idOf(id), near = all.filter(r => here(r) && r.id !== id && couldSee({ ...r }, by, SPOKEN)); for (const r of near) attention.speaks(r.id, by, secs);
    const s = by !== 'you' && byId(id); if (s && here(s)) { const to = [spoke, 'you', ...near.map(r => r.id)].find(q => q && q !== by && couldSee(s, q, SPOKEN)); if (to) attention.tells(id, to, secs); } spoke = by;
  }
  // Whom you have in front of you for a moment, close enough to feel it. player.looks: where you look, when that is not where your body faces.
  let faced = null, facedFor = 0, looksAt = 0;
  function regard(dt) {
    const to = player.looks ?? player.facing; let best = null, most = 0.94; if (!gone()) for (const r of all) { if (!here(r)) continue; const p = where(r), x = p.x - player.x, z = p.z - player.z, d = Math.hypot(x, z); if (d > CLOSE || d < 0.2 || Math.abs(p.y - player.y) > 1.2) continue; const c = (x * Math.sin(to) + z * Math.cos(to)) / d; if (c > most) { most = c; best = r; } }
    if (best?.id !== faced) { faced = best?.id ?? null; facedFor = 0; attention.you(null); } else if (faced) { facedFor += dt; if (facedFor > 0.7 && attention.at('you') !== faced && player.speed < 0.6 && couldSee(best, 'you', CLOSE)) attention.you(faced); }
  }
  function visible(r) {
    if (!lens) return true; const { x, y, z } = r.body, d = Math.hypot(x - lens.position.x, z - lens.position.z); if (d > 30) return false;
    ball.center.set(x, y + 0.85, z); if (lies(r)) { ball.center.x += Math.sin(r.body.facing) * 0.6; ball.center.z += Math.cos(r.body.facing) * 0.6; } return inSight(world, lens, view, glass, ball);
  }
  // Whoever you are about to do something with stops, turns to you and waits, and then goes on where they were going.
  const stops = (r, dt) => waiting === r.id && r.abroad && !r.rest.seat && !['you', 'with'].includes(r.state) && hands.tie?.r !== r && !r.home().motion.hold && (waited += dt) < WAITS;
  function step(r, dt) {
    const h = r.home(); r.dt = dt; const a = acts(r); if ((r.clothes = (r.clothes ?? 0) - dt) < 0 && a) { r.clothes = 1; h.motion.manner.raise = raise(h.wears); }
    if (stops(r, dt)) { r.kept ??= { was: r.face }; r.go.x = r.go.z = 0; r.face = r.kept.now = facesYou(r); }
    else if (h.motion?.hold) { r.go.x = r.go.z = 0; }     // posed by hand (src/pose): they stay as they are
    else { if (r.kept) { if (r.face === r.kept.now) r.face = r.kept.was; r.kept = null; } if (r.state === 'free' || r.state === 'idle') r.sat = (r.sat ?? 0) + dt / until(habits.now(r.id)); if (r.side) { if (r.side.next().done) r.side = null; } else { r.run ??= living(r); if (r.run.next().done) r.run = null; } }
    if (!r.abroad) { r.person.on = false; return; }
    const { body, rest: s } = r, go = r.go;
    if (s.seat) {
      const long = h.lasts?.(s); if (long && s.up && s.share === 1) s.from.facing = s.seat.facing;      // they get up the way they sat, and turn when they walk
      s.share = clamp(s.share + (s.up ? -dt : dt) / (long || SIT), 0, 1); const k = glide(s.share), [x, z] = s.seat.at; body.x = mix(s.from.x, x, k); body.z = mix(s.from.z, z, k); body.facing = s.from.facing + turn(s.seat.facing - s.from.facing) * k; body.vx = body.vz = body.wx = body.wz = body.speed = 0;
      if (s.up && !s.share) { s.seat.taken = null; s.seat = null; }
    } else {
      const was = body.facing, spun = body.spin; body.girth = h.motion?.guard?.girth ?? null; body.turns = hands.tie?.r === r ? LED : TURNS; body.update(dt, go.x, go.z, r.state === 'with', go.pace); body.aim = null; if (go.x || go.z) r.stood = 0; if (r.held != null) body.facing = was + turn(r.held - was) * (1 - Math.exp(-dt * 8)); else if (!go.x && !go.z && (r.face !== null || r.turns != null)) { const f = r.turns ?? r.face, d = turn((typeof f === 'function' ? f() : f) - body.facing); body.aim = body.facing + d; body.spin = (r.stood = (r.stood ?? 1) + dt) < STOPS ? 0 : spin(d, spun, dt, FACES); body.facing += body.spin * dt; }
    }
    Object.assign(r.person, { x: body.x, y: body.y, z: body.z, on: !s.seat && !(apart && (hugging?.r === r || patting?.r === r)) }); r.seen = visible(r);
    if (hands.tie?.r === r) hands.join(r); h.drive(dt, { player: body, rest: s, seen: r.seen, who: gaze(r) });
  }
  // Who you could do something with.
  function look() {
    if (gone()) { near = null; return; }
    if (prefer && cast.who === prefer) prefer = null; let best = null, far = NEAR; const e = eyesOf(); const small = cast.who === 'lumo'; if (small && player.flight?.lift > 1.7) { near = null; return; }        // too high up to reach
    for (const r of all) { if (!here(r) || !acts(r) || r.home().motion.hold) continue; const p = where(r), off = flat(p, player) - (near?.id === r.id ? 0.25 : 0), d = off - (prefer === r.id ? 9 : 0); if (off < NEAR && d < far && Math.abs(p.y - player.y) < 0.8 && sees(e, [p.x, p.y + (seated(r) ? 0.95 : 1.25), p.z])) { best = r; far = d; } }
    const l = !small && (!best || prefer === 'lumo') && lumo(); if (l) { const p = l.mind.me; if (Math.hypot(p.x - player.x, p.z - player.z) < NEAR + 0.6 && Math.abs(p.y - player.y - 0.9) < 1.6 && sees(e, [p.x, p.y, p.z])) best = { id: 'lumo', zh: 'Lumo' }; }
    near = best;
  }
  const size = () => cast.now?.eye ?? 1.5, still = () => !rest.seat && player.speed < 0.6;
  // Sets you free for a gesture: whatever holds you in a pose lets go.
  const begin = () => { release(cast.who); const a = mine(); if (a) cast.now.here.motion.manner.raise = raise(cast.now.here.wears); return a; };

  // You take a controller as soon as you have settled before a game, and put it down when it goes off or you get up.
  let holding = null;
  function gaming() {
    const a = mine(), on = rest.seat && !rest.up && rest.share === 1 && !rest.seat.rolling && watching(rest.seat)?.mode === 'game' && !hands.tie; if (holding && holding !== a) { if (holding.name === 'play') holding.stop(); holding = null; }
    if (!a) return; if (!on) { if (holding && a.name === 'play') a.stop(); holding = null; } else if (!a.busy) { a.play('play', { long: Infinity }); holding = a; yours = null; }
  }

  // Everyone within reach, with a box round each, for pointing at them.
  let prefer = null;
  const around = () => {
    if (gone()) return []; const out = [], e = eyesOf(), small = cast.who === 'lumo';
    for (const r of all) if (here(r) && acts(r) && !r.home().motion.hold) { const p = where(r), up = seated(r) ? 1.35 : 1.7; if (flat(p, player) < NEAR && Math.abs(p.y - player.y) < 0.8 && sees(e, [p.x, p.y + up - 0.4, p.z])) out.push({ id: r.id, box: [p.x - 0.24, p.y + 0.1, p.z - 0.24, p.x + 0.24, p.y + up, p.z + 0.24] }); }
    const l = !small && lumo(); if (l) { const p = l.mind.me; if (Math.hypot(p.x - player.x, p.z - player.z) < NEAR + 0.6 && Math.abs(p.y - player.y - 0.9) < 1.6 && sees(e, [p.x, p.y, p.z])) out.push({ id: 'lumo', box: [p.x - 0.25, p.y - 0.15, p.z - 0.25, p.x + 0.25, p.y + 0.25, p.z + 0.25] }); }
    return out;
  };
  // Lumo comes to your hand, or into your arms.
  function hold(kind) { const l = lumo(); if (hands.tie?.r) letGo(); begin()?.stop(); hands.begin(kind); if (player.moves.stance === 'prone') player.moves.take('stand'); l.mind.led = (dt, me) => hands.lead(dt, me); }

  const life = {
    around, head: (id, out) => { if (id === 'lumo') { const l = lumo(); return l ? out.copy(l.group.position) : null; } const r = byId(id); return r && headOf(r.home()?.motion, out); },
    // The one you clicked on stays the one you do something with, also when someone else is closer. null: whoever is closest again.
    pick(id) { prefer = id; look(); return near?.id === id; },
    // The small menu beside this one is open (null: shut again).
    wait(id) { waiting = id; waited = 0; },
    // The others as whoever uses things (src/things/things.js), while they walk about.
    // All of them, with what they are doing, for what is heard of it (src/hearing/doings.js).
    doers: () => all.filter(here).map(r => ({ id: r.id, acts: acts(r), at: where(r), seat: r.abroad ? r.rest.seat : null })),
    hands: () => all.filter(r => here(r) && r.abroad).map(r => r.who ??= { id: r.id, body: r.body, rest: r.rest, acts: () => acts(r) }),
    nav, all, habits, made, get near() { return near && { id: near.id, zh: near.zh }; }, get talking() { return chat?.id ?? null; }, get busy() { return !!hugging || !!patting || petting.on; }, petting,
    out: id => !!byId(id)?.abroad, seated: id => { const r = byId(id); return r && here(r) ? seated(r) : undefined; }, watch: id => { const r = byId(id); return r && !r.abroad && r.home() && attention.time ? gaze(r) : undefined; }, attention, notice: answers.notice,
    // What you look at while you are with someone.
    get eyes() { const r = chat ?? hugging?.r ?? (patting?.ready ? null : patting?.r); if (!r) { if (petting.eyes ?? hands.eyes) return petting.eyes ?? hands.eyes; const on = !rest.up && watching(rest.seat); return on ? tvAt.set(...(rest.seat.above?.() ?? on.at)) : null; } if ( hugging?.on && cast.who !== 'lumo') return null; return headOf(r.home()?.motion, life.at ??= new THREE.Vector3()); },
    can: { get hug() { return !!near && near.id !== 'lumo' && cast.who !== 'lumo' && !!mine() && size() > 1.25 && size() < 1.85; }, get pat() { return !!near && near.id !== 'lumo' && cast.who !== 'lumo' && !!mine() && !rest.up; }, get stroke() { return !!near && (near.id === 'lumo' ? !!mine() : cast.who === 'lumo'); }, get chat() { return !!near && near.id !== 'lumo' && cast.who !== 'lumo'; }, get wave() { return !!mine(); }, get hand() { return !!near && (near.id === 'lumo' || !!mine() || cast.who === 'lumo'); }, get carry() { return !!mine() && (hands.tie ? !hands.tie.r : near?.id === 'lumo'); } },
    wave() {
      const a = begin(); if (!a) return false; a.play('wave'); const e = eyesOf();
      for (const r of all) if (here(r) && acts(r) && !lies(r) && !['talk', 'you'].includes(r.state) && !r.home().motion.hold) { const p = where(r); if (flat(p, player) < 8 && Math.abs(p.y - player.y) < 3.5 && sees(e, [p.x, p.y + 1.1, p.z])) r.answer = between(0.5, 1.2); }
      if (near?.id === 'lumo') lumo().mind.start('visit'); return true;
    },
    chat() { if (chat) return endChat(); const r = near && byId(near.id); if (!r || cast.who === 'lumo') return; letGo(); begin(); chat = r; ask(r, chatting(r)); },
    // 「跟我來」 to whoever is near, and again to let them go their own way.
    along() {
      if (!near || life.busy) return; const { id } = near, on = habits.along(id); if (chat) endChat(); if (id === 'lumo') { if (on) lumo().mind.start('along'); return on; }
      const r = byId(id); if (on) ask(r, follow(r)); if (acts(r) && !r.home().motion.hold) acts(r).play('nod'); return on;
    },
    // Everybody in the house but you, for the small map: { id, zh, x, y, z, doing }.
    everyone() {
      const t = hands.tie, l = lumo(), out = all.filter(here).map(r => { const { x, y, z } = where(r), a = acts(r), sits = seated(r); return { id: r.id, zh: r.zh, x, y, z, doing: doing({ held: !!t?.r && t.on && (t.r === r || hands.first.body === r.body), act: a?.busy ? a.name : null, state: r.state, speed: r.abroad && !sits ? r.body.speed : 0, lying: lies(r), seated: sits, tv: r.abroad && !!watching(r.rest.seat) }) }; });
      if (l) { const { me } = l.mind; out.push({ id: 'lumo', zh: 'Lumo', x: me.x, y: me.y - 0.6, z: me.z, doing: lumoDoing(me, t && !t.r && t.on ? t.kind : null) }); } return out;
    },
    // Where the person is whose hand you hold, for finding two places side by side (src/sitting.js); null when you hold nobody's.
    get held() { return !gone() && hands.tie?.r?.body || null; },
    get holding() { const t = hands.tie; return t && !gone() ? { kind: t.kind, id: t.r?.id ?? 'lumo', on: t.on } : null; }, pace: run => hands.pace(run), after: dt => hands.after(dt),
    // Takes a hand, or Lumo's paw, and lets go again.
    hand() {
      if (gone()) return;
      if (hands.tie && hands.tie.kind !== 'carry') return letGo(); if (!life.can.hand || life.busy) return; endChat(); if (player.moves.stance === 'prone') player.moves.take('stand');
      if (near.id === 'lumo') return hold('paw'); player.flight?.to(0.85); begin(); const r = byId(near.id); ask(r, together(r));
    },
    // Lumo, who is small enough, into both arms.
    carry() { if (hands.tie?.kind === 'carry') return letGo(); if (life.can.carry && !life.busy) hold('carry'); },
    // A friendly hug. For Lumo: stroking him (petting.js), and again to stop. While you are him: a stroke over your head.
    hug() {
      if (patting && !petting.on) { patting = null; return; } if (petting.on) return petting.end(); if (!near || hugging) return; letGo(); endChat(); if (rest.seat && (near.id !== 'lumo')) rest.stand();
      if (near.id === 'lumo') { if (!mine()) return; begin(); petting.begin(); return; } const r = byId(near.id);
      if (cast.who === 'lumo') player.flight?.to(0.85);
      if (cast.who === 'lumo') return ask(r, close(r, 0.6, 'pat', { with: () => ({ at: (life.at2 ??= new THREE.Vector3()).copy(pet().group.position).setY(pet().group.position.y + 0.17) }) })); if (!life.can.hug) return; begin(); ask(r, close(r, 0.3 * (size() + 1.5) / 3, 'hug', {}));
    },
    // Your hand on the head of whoever is near, and in their hair. Again to stop.
    pat() { if (petting.on || patting) return life.hug(); if (!life.can.pat || life.busy) return; const r = byId(near.id); letGo(); endChat(); begin(); if (rest.seat) rest.stand(); if (player.moves.stance !== 'stand') player.moves.take('stand'); ask(r, patted(r)); },
    // Who your hand is on, Lumo too: their name is not in the way then.
    get stroked() { return petting.on ? patting?.r.id ?? 'lumo' : null; },
    // One of the movements, done by you. Again, or walking off, ends it.
    gesture(name) { const a = begin(); if (!a) return; petting.end(); if (yours === name && a.busy) { a.stop(); yours = null; return; } if (hands.tie && (hands.tie.kind === 'carry' ? name !== 'nod' : both(name))) letGo(); endChat(); yours = name; if (name === 'wave') life.wave(); else if (name.startsWith('m:')) { const c = motions()?.get(name.slice(2)); if (c) a.play2(motions().player(c.id, { loop: !!c.loop })); } else a.play(name); },
    get doing() { return mine()?.busy ? yours : null; },
    // Shows one movement of someone's, for a slider that is being moved.
    show(id, name) { const r = byId(id); if (!r || !here(r)) return; const a = acts(r); if (a && !lies(r) && !['you', 'talk'].includes(r.state) && a.name !== name && ACTS[name] && !(name === 'sway' && seated(r))) a.play(name); },
    // You are about to be this one (src/cast.js): where they are and how they sit, before anything changes. own: in their own seat, at home.
    take(id) {
      const looksOn = people.every(p => p.id !== id) && id !== 'lumo' && !cast.list?.().some(p => p.id === id), goesOn = hands.tie?.r && (hands.first.you ? looksOn && !!byId(cast.who) : hands.first.body === byId(id)?.body); if (goesOn && !looksOn) hands.by(null); if (!goesOn) letGo();      // out of your body, or back in it: the hand stays held
      endChat(); hugging = patting = null; petting.end(); yours = null; near = null; const r = byId(id), l = id === 'lumo' && lumo(); if (l) { const { me } = l.mind; l.mind.led = null; return { x: me.x, y: player.floorAt(me.x, me.z, me.y - MID, -99), z: me.z, facing: me.facing, alt: me.y - MID }; }
      if (!r || !r.home()?.door) return null; if (!r.abroad) { const h = r.home(), { share } = h, up = !!r.rising; drop(r); answers.forget(r); return { ...h.door, own: !h.up && { share, up } }; }
      const { x, y, z, facing, moves } = r.body, { seat, share, from, up } = r.rest, out = { x, y, z, facing, stance: moves.stance, crouch: moves.crouch, rest: seat && { seat, share, from: { ...from }, up } }; if (out.stance !== 'stand') moves.reset(); drop(r); settle(r); r.sat = 0; acts(r)?.stop(); return out;
    },
    // Whether you hold somebody's hand: then you stay where you are, also in your own bed, when you leave your body.
    get holds() { return !!hands.tie?.r; },
    // You are no longer this one: they stay as they are. was: { x, y, z, facing, stance, crouch, prone, rest: { seat, share, from, up } or null }.
    stay(id, was) {
      if (id === 'lumo') { const l = pet(); if (!l) return false; l.away(false, true); guide(l); return true; }
      const r = byId(id), h = r?.home(); if (!h?.stay) return false; drop(r); if (acts(r)?.busy && !acts(r).still) acts(r).stop(); h.stay(); const { x, y, z, facing, stance, crouch, prone } = was;
      Object.assign(r.body, { x, y: was.rest ? y : r.body.floorAt(x, z, y + 0.05), z, facing, vx: 0, vz: 0, vy: 0, wx: 0, wz: 0, speed: 0, through: false }); r.body.moves.reset(); Object.assign(r.body.moves, { stance, crouch, prone });
      Object.assign(r.rest, was.rest ?? { seat: null, share: 0, up: false }); if (was.rest) lend(was.rest.seat).taken = id; Object.assign(r.person, { x, y, z, on: !was.rest }); r.abroad = true; r.look = undefined; r.sat = 0; if (hands.tie?.r && hands.first.you) { hands.by(r); r.run = leads(r); } else r.run = stays(r); nav.clear(); return true;
    },
    // Moves as in a talk for so many seconds, for a line that you wrote for them (src/talk). Whoever is busy, lies down or is posed by hand only says it.
    say(id, secs) {
      heard(id, secs);
      const r = byId(id), me = id === cast.who, a = me ? mine() : r && here(r) && !lies(r) ? acts(r) : null, held = me ? cast.now?.here?.motion?.hold : r?.home()?.motion.hold;
      if (!a || held || me && rest.seat?.pose === 'lie' || a.busy && !['talk', 'listen', 'nod'].includes(a.name)) return false; if (me) yours = null; return a.play('talk', { long: secs });
    },
    // Sends somebody who is on their feet to a spot, { x, y, z }. For the tests.
    send(id, to) { const r = byId(id); if (!r.abroad || r.rest.seat) return false; drop(r); r.state = 'walk'; r.run = walk(r, to); return true; },
    // Everyone back to their own place now.
    home() { endChat(); for (const r of all) if (here(r) && (r.abroad || r.side || r.rising) && r !== hugging?.r && r !== patting?.r) { ask(r, back(r)); if (r.left?.seat || r.left?.spot) answers.forget(r); r.sat = -0.5; } },
    // After a room has changed: other furniture, other ways.
    changed() { nav.clear(); clearEdges(); for (const r of all) if (r.abroad && r.rest.seat && !stands(r.rest.seat)) ask(r, living(r)); else if (r.abroad && !r.rest.seat && r.body.blocked(r.body.x, r.body.z, r.body.y) && r.home()?.door) { const d = r.home().door; Object.assign(r.body, d, { vx: 0, vz: 0 }); } },
    update(dt, now = {}) {
      if (!(dt > 0)) return; dt = Math.min(dt, 0.1); eyes = now.eyes ?? eyes; if (lens) { lens.updateMatrixWorld(); view.setFromProjectionMatrix(m4.multiplyMatrices(lens.projectionMatrix, lens.matrixWorldInverse)); }
      const t = hands.tie, { first } = hands; if (t && (gone() && first.you || first.body.moves.stance === 'prone' || !t.r && rest.seat?.pose === 'lie' || t.me !== (first.you ? mine() ? cast.now.here.motion : null : all.find(r => r.body === first.body)?.home()?.motion) || t.me?.hold || t.r?.home()?.motion.hold || !t.r && !lumo()?.mind.led || t.r && !here(t.r))) letGo();
      for (const r of all) {
        if (!r.home()) { if (r.left) answers.forget(r); continue; } if (cast.who === r.id) { if (r.run || r.side || r.abroad) { if (chat === r) endChat(); if (hugging?.r === r) hugging = null; if (patting?.r === r) patting = null; drop(r); settle(r); r.sat = 0; } continue; }
        if (r.answer && (r.answer -= dt) <= 0) { r.answer = 0; const a = acts(r); if (!a?.carried) a?.play('wave'); }
        step(r, dt);
      }
      answers.step(dt); attention.tick(dt); regard(dt); if ((looksAt -= dt) < 0) { looksAt = 0.25; for (const r of all) if (here(r)) arrivals(r); }
      hands.hold(dt); patting?.who?.step(dt, petting.stroke);
      // You: a gesture that needs you to stand still ends when you walk. Nobody holds you between them.
      gaming(); const a = mine(); if (a?.still && player.speed > 0.5 && a.name !== 'hug') a.stop(); if (chat && (a?.name === 'talk') && player.speed > 0.8) a.stop();
      if (chat && (flat(where(chat), player) > 3.2 || Math.abs(where(chat).y - player.y) > 1.2 || !here(chat))) endChat();
      if (player.met) pushed += dt; else if (!player.through) pushed = Math.max(0, pushed - dt); if (pushed > 0.45) { player.through = true; pushed = 0; } if (player.through && all.every(r => !r.person.on || flat(r.person, player) > 0.4)) player.through = false;
      const turns = hugging?.turn ?? patting?.turn; if (turns && !(player.speed > 0.3) && !rest.seat) player.facing += turn(turns() - player.facing) * (1 - Math.exp(-dt * 6));
      const l = lumo();
      if (l) { const s = habits.now('lumo'), m = l.mind.moods; for (const k of ['sleep', 'lie', 'hover', 'visit']) m[k] = s[k] / 50; m.follow = s.follow >= 50 ? 1 : 0; }
      if ((asked -= dt) < 0) { asked = 0.15; look(); sweep([rest.seat, ...all.map(r => r.rest.seat)]); }
    },
  };
  return life;
}
