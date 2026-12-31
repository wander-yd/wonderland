// 注意到你走進來之後會做什麼：看你、揮手或點頭、放下書走過來陪你一下，再回去做原本的事。
// What they do about something they have noticed: a small sign from where they are, or up, over to you, a while with you, and back to what they were at.
// How much it means to them is notice.js, where they look is attention.js, and how they get about is life.js, which hands its ways of doing that to this file.
//
//   const answers = createAnswers({ world, player, rest, cast, habits, random, attention, all, ... });
//   answers.step(dt)          once a picture: who sees you come in, and whose answer is due
//   answers.again(r, all)     goes back to what they left; answers.forget(r): there is nothing to go back to any more
//   r.side                    what somebody is up for: a script like r.run, which waits until this one is over
//   r.left                    where they were and what they were at, for as long as they are away from it: also when something else came between, such as a hug
//   r.since                   how many seconds ago they last knew you were there
//
// Another answer: a script here that begins with leaves(r) and ends with again(r), and a line in `goes`.
import { seats, FLOOR_Y } from '../layout.js';
import { createNotice, KINDS, TAKEN } from './notice.js';
import { createLaid } from './laid.js';
import { LAY } from './acts.js';
import { clamp, mix, turn, D } from '../maths.js';

// 可以改：SIGHT 是幾公尺內看得到你，SIDE 是最多看到旁邊幾度，HEARS 是背對你時幾公尺內聽得到腳步（蹲着走就聽不到），AWAY 是幾秒沒見到你才算你又進來。
const SIGHT = 8, SIDE = 114 * D, HEARS = 3.2, AWAY = 20;
// 可以改：NEXT 是走過來停在離你幾公尺，那裏沒有空位就再遠一點，最多 LAST。ASIDE 是至少停在你正前方的旁邊幾公尺：正前方會被你自己的背影擋住。
const NEXT = 1.25, LAST = 1.95, ASIDE = 0.7;
// 可以改：NEAR 是你坐下時幾公尺內有空位就坐過來，SOON 是你走開幾秒後他們就轉頭看你，MEETS 是走到你面前時看着你幾秒，STAYS 是陪你站幾秒，SITS 是你坐下後陪你坐幾秒，NOW 是陪你時隔幾秒看你一次，HALF 是陪你站時身體轉開幾度，FOLLOW 是你移動後差多少度以上他們才跟着轉身，PATIENT 是最多走幾秒來找你，AGO 是回去後把書多看幾秒。
const NEAR = 2.6, SOON = 0.3, MEETS = 2, STAYS = [9, 18], SITS = [30, 70], NOW = [3, 6], HALF = 28 * D, FOLLOW = 25 * D, PATIENT = 15, AGO = [15, 35];
// 可以改：EDGE 是放書時手抓在書的外側多遠（公尺），RESTS 是放好後手多停幾秒。放下和拿起要幾秒在 acts.js 的 SHUT、OVER 和 REACH。
const EDGE = 0.045, RESTS = 0.12;
// 可以改：跟你打招呼的點頭。deep 是比平常點深幾倍，slow 是每秒幾次，long 是幾秒後結束；這樣剛好慢慢點一下。
// SETTLE 是站定後過幾秒才點頭：腳還在動的時候點頭，看不出來。
const HELLO = { deep: 1.7, slow: 0.95, long: 1 / 0.95 };
const SETTLE = 0.35;
// What they go on with when they are back. The rest was only for a moment.
const ON = ['read', 'drink', 'think', 'look', 'warm', 'gaze', 'browse'];
const flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z), towards = (a, b) => Math.atan2(b.x - a.x, b.z - a.z);

// ways: { wait, walk, facing, up, back, sitOn }, scripts that take the resident first. of: { byId, here, acts, where, facingOf, seated, lies }, what there is to know about one of them.
// nav: finds the way and says where there is room. taken(): you are busy with somebody already. gone(): you only look on, without a body. reachable(): you are somewhere they would come to. watching(seat): what is on the television there. freeSeats(test), sees(a, b), eyesOf(): as in life.js.
export function createAnswers({ world, nav, player, rest, cast, habits, random, attention, all, ways: { wait, walk, facing, up, back, sitOn }, of: { byId, here, acts, where, facingOf, seated, lies }, taken, gone, reachable, watching, freeSeats, sees, eyesOf }) {
  const laid = createLaid({ world, seats }), some = ([a, b]) => mix(a, b, random());
  const facesYou = r => () => towards(where(r), player), by = (r, far) => flat(where(r), player) < far && Math.abs(where(r).y - player.y) < 1, looks = (r, key, secs, more) => attention.notice(r.id, { key, who: 'you', secs: some(secs), wait: 0, strength: Infinity, ...more });
  const forget = r => { laid.take(r.id); r.left = null; };
  // The nod of a greeting, also with a book or a cup in their hands.
  const nods = a => a.still || a.carried ? a.nods(HELLO) : a.busy || a.play('nod', HELLO);
  // On the way a cup is only carried: nobody drinks while they walk or sit down.
  const carries = a => a.name !== 'drink' || a.carried || a.play('drink', { long: Infinity, carried: true });

  // ---- Away from what they are at, and back to it.
  // Where a book can lie beside them, or null.
  function bookBy(r) {
    if (!seated(r)) return null; const s = r.abroad && r.rest.seat, h = r.home().place;
    return laid.beside(s ? { x: s.at[0], y: FLOOR_Y[s.f], z: s.at[1], facing: s.facing, h: s.h } : { ...h, h: h.h ?? r.place?.seat?.h ?? 0.45 });
  }
  // A book on its way to its place beside them, or back into their hands: the gesture `lay` of acts.js, run forwards or backwards. then: at the moment when it lies there, or is taken up.
  function* lays(r, p, back, then) {
    const a = acts(r), facing = facingOf(r), out = p.side === 'L' ? EDGE : -EDGE, bone = a.motion.rig.bones['hand' + p.side]; bone.updateWorldMatrix(true, false); const { 12: x, 13: y, 14: z } = bone.matrixWorld.elements, there = o => back ? o.v <= LAY.there : o.v >= LAY.there;
    const o = { v: back ? LAY.out : 0, side: p.side, to: { x: p.x + out * Math.cos(facing), y: p.y + 0.02, z: p.z - out * Math.sin(facing) }, place: { ...p, facing }, here: back ? { x, y, z } : null }; let did = false; a.play('lay', o);
    try { for (; a.name === 'lay' && (back ? o.v > 0 : o.v < LAY.there + RESTS); yield) { o.v += back ? -r.dt : r.dt; if (!did && there(o)) { did = true; then(); } } if (!did) then(); } finally { if (a.name === 'lay') a.stop(); }
  }
  // A book is shut and laid beside them, a cup comes along, and anything else just ends.
  function* leaves(r) {
    const a = acts(r), { name } = a, seat = r.abroad ? r.rest.seat : null, { x, y, z, facing } = r.body, book = name === 'read' ? bookBy(r) : null; forget(r);
    r.left = { seat, spot: r.abroad && !seat ? { x, y, z, facing } : null, act: ON.includes(name) ? name : null, more: a.long - a.time, look: r.look, state: r.state, book }; r.look = undefined;
    if (name === 'drink') carries(a);
    else if (book) {      // with a glance at where it goes, and then at you again
      attention.lost(r.id); r.look = null; yield* lays(r, book, false, () => laid.put(r.id, a.loose('book', book.side), book, facingOf(r), r.home().motion.rig.group.parent)); r.look = undefined; looks(r, 'up:you', [1.4, 2.4]);
    }
    else if (r.left.act) a.stop();
  }
  // Back there, and on with it a while longer than was left of it. all: r.run no longer waits for that rest, so it is waited for here.
  function* again(r, all = false) {
    const l = r.left, a = acts(r), { act, more, book } = l; let ok = true; r.look = undefined; r.face = null;
    if (l.spot || l.seat && r.rest.seat !== l.seat) {
      yield* up(r); r.state = 'walk'; if (l.seat) ok = seats.includes(l.seat) && (yield* sitOn(r, l.seat)); else { ok = yield* walk(r, l.spot, { exact: true }); if (ok) yield* facing(r, l.spot.facing); }
    } else if (!l.seat) { yield* back(r); ok = !r.abroad; for (let t = 0; ok && r.home().seated && r.home().share < 1 && t < 4; t += r.dt) yield; }
    r.state = 'idle'; if (!ok) return forget(r);        // somebody else sits there now
    if (act === 'read') {
      const long = more + some(AGO); r.look = null; if (book && laid.has(r.id)) yield* lays(r, book, true, () => laid.take(r.id)); a.play('read', { long }); yield* wait(r, long - more);
    } else if (act && more > 1) a.play(act, { long: act === 'drink' ? Math.max(more, 6.5) : more }); else if (a.carried) a.stop();
    if (all && act) { yield* wait(r, more); r.look = undefined; } else { r.look = l.look; r.state = l.state; } r.left = null;
  }

  // ---- You come in.
  // Up, over to you, a while with you, and back.
  function* comes(r) {
    yield* leaves(r); const a = acts(r); r.state = 'comes'; if (!close(r)) { yield* up(r); r.state = 'comes'; }
    for (let times = 0; times < 2 && (yield* goesTo(r)); times++) {
      if (yield* company(r, !times)) { nods(a); yield* wait(r, 1.2); break; }
      // You walk on, and they look after you. Only when you sit down close by do they come along.
      looks(r, 'off:you', [1.6, 2.6]); r.face = facesYou(r); for (let t = 0; t < 3.2 && r.since < 1 && !(t > 1.2 && rest.seat); t += r.dt) yield; if (!rest.seat || r.since > 1 || !by(r, 6)) break;
    }
    carries(a); yield* again(r);
  }
  // Whether you are together as it is: right in front of them, or both in seats near each other. Then nobody gets up.
  const close = r => by(r, NEXT + 0.15) || !!rest.seat && seated(r) && by(r, NEAR);
  // Where they stop: before you and a little to the side, for straight ahead your own back would hide them, and behind you they would stand before the camera. Null: there is no such place.
  const seen = p => { const d = flat(p, player), a = turn(towards(player, p) - player.facing); return d < LAST + 0.2 && Math.cos(a) > -0.2 && Math.abs(Math.sin(a)) * d > ASIDE - 0.08; };
  function* placeBy(r) {
    const all = [], w = where(r), { x, y, z, facing } = player; let best = null, least = Infinity;
    for (let far = NEXT; far <= LAST + 0.01; far += (LAST - NEXT) / 3) for (let a = Math.asin(ASIDE / far); a < 1.6; a += 0.16) for (const s of [-1, 1]) {
      const f = facing + s * a, p = { x: x + Math.sin(f) * far, y, z: z + Math.cos(f) * far, s, more: (far - NEXT) * 3 }; if (!nav.free(p.x, y, p.z) || world.people.some(o => o.on && o.id !== r.id && o.id !== 'you' && flat(o, p) < 0.6)) continue; p.near = flat(w, p) + p.more; all.push(p);
    }
    // The shortest way counts, not the straight line: a sofa may stand between. One way is looked for in each picture, so that none takes long.
    all.sort((p, q) => p.near - q.near); const tries = [1, -1].flatMap(s => all.filter(p => p.s === s).slice(0, 3)).sort((p, q) => p.near - q.near);
    for (const p of tries) { if (p.near > least - 0.2 || !sees([p.x, y + 1.45, p.z], eyesOf())) continue; const d = nav.far(r.body, p) + p.more; if (d < least - 0.2) { least = d; best = p; } yield; } return best;
  }
  // All the way to you, wherever you walk meanwhile, or to a free seat near yours. Returns whether they got there.
  function* goesTo(r) {
    const from = { x: player.x, z: player.z }, start = attention.time, lost = () => r.since > 1.5 || Math.abs(where(r).y - player.y) > 1 || flat(player, from) > 5 || attention.time - start > PATIENT; let looked = false, there = false;
    while (!there && !lost()) {
      if (there = close(r) && seated(r)) break; const seat = seatBy(r); if (seat) { yield* up(r); if (yield* sitOn(r, seat)) { r.state = 'comes'; return true; } } if (there = close(r) && (!!rest.seat || seen(where(r)))) break;
      const { x, y, z, facing } = player, p = rest.seat ? null : yield* placeBy(r), moved = () => flat(player, { x, z }) > 0.9 || Math.abs(turn(player.facing - facing)) > 0.9 || !!seatBy(r);
      if (!p && close(r)) { there = true; break; }
      const stop = () => { if (!looked && by(r, 2.8)) { looked = true; looks(r, 'meets:you', [1.6, 2.6]); } return lost() || moved() || by(r, NEXT + 0.05) && (!p || seen(where(r))); };
      yield* up(r); r.state = 'comes'; if (!(yield* walk(r, p ?? { x, y, z }, { near: p ? 0.25 : NEXT, pace: () => clamp(0.8 + flat(r.body, player) * 0.16, 1, 1.6), until: stop }))) break; there = !moved() && !lost(); yield;
    }
    r.state = 'comes'; if (there) return true; if (!lost()) return false; looks(r, 'off:you', [1.4, 2.4]); yield* wait(r, some([1, 1.8])); return false;
  }
  // The free seat closest to you once you have sat down, if there is one to sit together on. Not their own: from there they go back in another way.
  const seatBy = r => { const far = s => Math.hypot(s.at[0] - player.x, s.at[1] - player.z); return rest.seat && rest.share === 1 ? freeSeats(s => s.whose !== r.id && Math.abs(FLOOR_Y[s.f] - player.y) < 0.5 && far(s) < NEAR).sort((a, b) => far(a) - far(b))[0] : null; };
  // Stands with you or sits near you, as long as you stay and no longer than a while. Returns whether you are still there at the end.
  function* company(r, first) {
    const a = acts(r), cup = a.carried, there = () => by(r, seated(r) ? NEAR + 0.8 : NEAR); let secs = some(rest.seat && seated(r) ? SITS : STAYS), next = some(NOW);
    r.look = 'you'; r.face = facesYou(r); let calm = 0; if (first) for (let t = 0; t < 2 && calm < SETTLE && there(); t += r.dt) { calm = Math.abs(turn(facesYou(r)() - facingOf(r))) < 0.2 ? calm + r.dt : 0; yield; }
    if (first) nods(a); for (let t = 0; t < MEETS && there(); t += r.dt) yield; r.look = undefined;
    // Then half turned away, to where you look yourself, with a look at you now and then: face to face without a word would be staring.
    const glance = () => { next = some(NOW); looks(r, 'by:you', [1.4, 2.6], { why: 'looks' }); };
    // While you sit down they wait, and then they sit down too, with another look at you.
    const waits = () => !!rest.seat && !seated(r) && (rest.share < 1 || !!seatBy(r)), half = () => (Math.sign(turn(player.facing - towards(where(r), player))) || 1) * HALF; let aside = half(), goes = 0, held = null; r.face = () => { const to = towards(where(r), player) + (waits() || goes > SOON ? 0 : aside); return held = held === null || Math.abs(turn(to - held)) > FOLLOW ? to : held; };
    for (let t = MEETS; t < secs && there(); t += r.dt) {
      // You set off: they look and turn after you at once, and not only when you are out of reach.
      const went = goes > SOON; goes = !rest.seat && player.speed > 0.6 ? goes + r.dt : 0; if (went && !goes) aside = half(); else if (!went && goes > SOON) glance();
      if ((next -= r.dt) < 0) glance();
      if (cup && !a.busy) a.play('drink', { long: Infinity, carried: true }); else if (cup && a.carried && t < secs - 6 && !waits()) a.play('drink');
      if (!seated(r) && !a.sips && seatBy(r)) { r.face = null; carries(a); if (yield* sitOn(r, seatBy(r))) { secs = some(SITS); t = 0; glance(); } r.state = 'comes'; }
      yield;
    }
    return there();
  }
  // Whoever stands with their back to you turns round for a moment.
  function* turnsRound(r) { yield* leaves(r); const a = acts(r); r.face = facesYou(r); yield* wait(r, 0.7); nods(a); yield* wait(r, some([1.6, 2.6])); yield* again(r); }

  // ---- Who notices.
  // Whether they could get up now: free, with nothing in their hands that can't be laid down or taken along, not before the television and not told to keep to their place.
  function could(r) {
    const { name } = acts(r); if (r.side || r.partner || lies(r) || !['free', 'idle'].includes(r.state) || r.rest.seat && r.rest.share < 1 || watching(r.rest.seat) || r.home().motion.hold) return false;
    return habits.mode(r.id) !== 'calm' && habits.get(r.id, 'greet') > 0 && cast.who !== 'lumo' && !taken() && reachable() && (name === 'read' ? !!bookBy(r) : name !== 'draw' && name !== 'play');
  }
  const notice = createNotice({ random,
    look: (id, kind, secs, wait, again) => attention.notice(id, { key: 'in:you', who: 'you', why: byId(id).partner ? 'happens' : 'comes', strength: !again ? Infinity : acts(byId(id)).name in TAKEN ? 0.85 : 1.3, secs, wait }),
    goes: id => { const r = byId(id); if (!here(r) || r.since > 0.6 || !could(r)) return false; r.side = comes(r); return true; },
    sign(id) {
      const r = byId(id), a = here(r) && acts(r); if (!a || r.side || r.answer > 0 || lies(r) || r.home().motion.hold) return; const free = ['free', 'idle'].includes(r.state);
      if (Math.abs(turn(facesYou(r)() - facingOf(r))) > 1.4) { if (free && r.abroad && !r.rest.seat && !['read', 'draw'].includes(a.name)) r.side = turnsRound(r); }
      else if (free || ['walk', 'home'].includes(r.state)) { if (!a.still && !a.carried && !a.busy && free && random() * 100 < habits.get(id, 'greet')) a.play('wave'); else nods(a); }
    } });
  // Whether they know that you are there: they see you, or hear you behind them.
  function knows(r) {
    if (gone()) return false; const p = where(r), d = flat(p, player); if (d > SIGHT || Math.abs(p.y - player.y) > 1.2 || lies(r) || acts(r).name === 'doze') return false;
    const back = r.state !== 'comes' && Math.abs(turn(towards(p, player) - facingOf(r))) > SIDE; if (back && !(d < HEARS && (r.since < 1 || player.speed > 0.6 && player.moves.stance === 'stand'))) return false;
    return sees([p.x, p.y + (seated(r) ? 1.1 : 1.45), p.z], eyesOf());
  }
  let who = null, since = 0;
  function step(dt) {
    notice.tick(dt); if ((since += dt) < 0.25) return; const went = since; since = 0;
    if (who !== cast.who) { if (who) for (const r of all) r.since = 0; who = cast.who; }      // you are somebody else now, who was here all along
    for (const r of all) {
      if (!here(r) || !acts(r)) continue; const on = knows(r);
      if (on && r.since > AWAY) {
        if ((r.slow = (r.slow ?? 0) - went) > 0) continue; const { name } = acts(r), cares = (0.6 + 0.008 * habits.get(r.id, 'greet')) * (r.partner ? 0.4 : 1);
        if (!notice.tell('you come in', { id: r.id, act: name, far: flat(where(r), player) / SIGHT, cares, can: could(r), gone: r.since }) && r.since > KINDS['you come in'].fresh) { r.slow = some([1.5, 4]); continue; }      // missed it, and notices a little later
      }
      r.since = on ? 0 : r.since + went;
    }
  }
  return { step, again, forget, notice };
}
