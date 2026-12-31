// 選單裏「擺姿勢」這個工具。
// The tool 擺姿勢 of the menu. While it is open the figure holds still, handles lie over it, and nobody walks.
// Two ways of using it: one pose at a time, or a motion made of several poses in a row.
import * as THREE from 'three';
import { createGrips } from '../grips.js';
import { createTake, limbOf } from './take.js';
import { createView } from './view.js';
import { record, again, arrived, beside, follow, hold, mirror, spotOf } from './stick.js';
import { createAside } from './aside.js';
import { addOverButtons } from './over.js';
import { addPartPages } from './poses-page.js';
import { ABOUT_LEGS } from './parts.js';
import { createTouch } from './touch.js';
import { createMover } from './mover.js';
import { loadPlaces } from './places.js';
import { fingersOf, palmOf, spareCuffs } from '../live/fingers.js';
import { t, say, language } from '../words.js';
import { icon } from '../icons.js';
import { createStudio } from './studio.js';
import { createLibrary, LIMITS, lengthOf } from './library.js';
import { newId } from '../shelf.js';
import { withMore } from './more.js';
import { drawPose } from './drawing.js';
import { ALSO, ALSO_NEW } from '../words/also.js';
import { createPerson } from './person.js';
import { POSES, MOTIONS, solve, solveMotion } from './presets.js';
import { read } from '../kept.js';
const make = (tag, set = {}, ...kids) => { const e = Object.assign(document.createElement(tag), set); e.append(...kids); return e; };

// room(): the part of the picture that the menu leaves free, { x, y, w, h } in pixels.
spareCuffs();
export function addPosing({ menu, view, lens, camera, input, world, people, who, room, level = () => 'high' }) {
  const library = withMore(createLibrary()), { poses, motions } = library, grips = createGrips({ view, lens });
  for (const [zh, words] of ALSO_NEW) ALSO[zh] = [ALSO[zh], words].filter(Boolean).join(' ');      // more words to find it by, for what only this way has
  let on = false, id = null, part = null, both = false, mode = 'pose', from = null, before = null, sorry = false, motionId = null, sure = null;
  const studio = createStudio({ people, changed: () => queueMicrotask(() => menu.refresh()) }), spots = new Map(), someone = () => people().find(p => p.id === id), h = () => id && studio.held(id), body = () => h()?.body, kind = () => body()?.joints.includes('tail1') ? 'lumo' : 'person';
  const V = new THREE.Vector3(), inv = new THREE.Matrix4(), seated = () => !!someone()?.seated;

  // --- posing by pressing the body: everybody with human arms ---
  const human = () => !!body()?.joints.includes('upperArmL'), made = new WeakMap(), down = () => new THREE.Vector3(0, -1, 0);
  // The palms of a figure without finger bones: the hand hangs along the arm, its back away from the body.
  const flatPalms = () => Object.fromEntries([['L', 1], ['R', -1]].map(([c, j]) => [c, palmOf(new THREE.Vector3(), new THREE.Vector3(0, -0.08, 0.02), new THREE.Vector3(0, -0.08, 0), new THREE.Vector3(0, -0.08, -0.02), j)]));
  // What pressing on somebody needs, made once for each figure (and again when their fingers have come).
  function tools(canvas) {
    const now = h(); if (!on || !now || now.player || !human()) return null; const { motion, body: b, rig } = now, fingers = fingersOf(motion); let use = made.get(b);
    if (!use || use.canvas !== canvas && canvas || use.fingers !== fingers && !taking.pulling) {
      b.apart = true; const palms = fingers ? { L: fingers.sides.L.palm, R: fingers.sides.R.palm } : flatPalms();
      const mover = createMover({ body: b, other: createPerson(rig.at), places: loadPlaces(), lens, group: rig.group, guard: motion.guard ?? null, palms, fingers: fingers && Object.fromEntries(['L', 'R'].map(s => [s, fingers.sides[s].tips[2].length()])) });
      // Where the fingers end: at the tip of the middle one, or at the knuckles of a fist.
      const endOf = c => { if (!fingers) return rig.bones['hand' + c].localToWorld(down().multiplyScalar(0.17 * mover.size)); const { list, joints, tips } = fingers.sides[c]; return list[8].localToWorld(tips[2].clone().sub(joints[8])); };
      const tipOf = c => { if (!fingers) return endOf(c); const { palm: [d] } = fingers.sides[c], hand = rig.bones['hand' + c], at = new THREE.Vector3().setFromMatrixPosition(hand.matrixWorld), way = d.clone().transformDirection(hand.matrixWorld); return at.addScaledVector(way, Math.max(0.1 * mover.size * rig.group.getWorldScale(new THREE.Vector3()).x, endOf(c).sub(at).dot(way))); };
      const touch = canvas ?? use?.canvas; use = { h: now, body: b, mover, fingers, canvas: touch, touch: touch && createTouch({ bones: rig.bones, group: rig.group, lens, size: mover.size, canvas: touch, tipOf, endOf, toeWay: mover.toeWay }) }; made.set(b, use);
    }
    return use.touch ? use : null;
  }
  let before2 = null;                                                // how it was before the pull that is going on, so that it can be given up
  const figure = () => { const now = h(); if (!on || !now) return null; const use = tools(taking.canvas); return { body: now.body, group: now.rig.group, kind: kind(), size: use?.mover.size, touch: use?.touch }; };
  const sight = createView({ camera, lens, world, room, figure, others: () => people().filter(p => p.id !== id && p.motion?.rig?.group).map(p => p.motion.rig.group.position) });
  const taking = createTake({
    view, lens, tools, chosen: () => part, both: () => both, near: () => !!sight.closeBy, said: () => over.word, stuck: () => marks(),
    start(got) { const now = h(); if (!now) return; studio.stop(id); before2 = { pose: now.state, back: [...now.back], ahead: [...now.ahead] }; studio.note(now); if (/^(hand|elbow)/.test(got.id)) unstick(now, both ? 'LR' : got.id.at(-1)); now.quick = true; menu.refresh(); },
    picked(p) { part = p; menu.refresh(); },
    end(p) { const now = h(); if (!now) return; now.quick = false; before2 = null; byHand(now, p); eased(now, p); if (/^hand/.test(p)) stuckNow(now, p.at(-1)); edited(); const c = p.at(-1); sight.makeRoom(/^(hand|elbow)/.test(p) ? ['hand' + c, 'lowerArm' + c] : /^(foot|knee)/.test(p) ? ['foot' + c, 'lowerLeg' + c] : ['head', 'handL', 'handR']); },
    cancel() { const now = h(); if (!now || !before2) return; now.state = before2.pose; now.back = before2.back; now.ahead = before2.ahead; now.quick = false; before2 = null; menu.refresh(); },
    tap(got) {
      const next = !got || /^(chest|hips)$/.test(got.id) ? 'hips' : limbOf(got.id), again = next === part && next !== 'hips'; part = next;
      // A tap on what is already chosen looks at it close by; while looking close by, another part is gone to as well.
      if (next === 'hips') { if (sight.closeBy) sight.near(null); } else if (again || sight.closeBy) sight.near(next); menu.refresh();
    },
  });
  // An arm or the head that was set by hand is left alone by ready poses that are about the legs.
  function byHand(now, p) { if (/^(hand|elbow)/.test(p)) for (const c of both ? 'LR' : p.at(-1)) now.own.add(c); else if (p === 'head') now.own.add('head'); }
  // --- hands that stay on the body (src/pose/stick.js) ---
  function unstick(now, sides) { if (!now.stick) return; const next = { ...now.stick }; for (const c of sides) delete next['hand' + c]; now.stick = next.handL || next.handR ? next : null; }
  // After a pull or 前後: a hand that was let go lying on the body is remembered. The other side gets the same place, mirrored.
  function stuckNow(now, side) {
    const use = tools(taking.canvas); if (!use) return; const sides = both ? 'LR' : side; unstick(now, sides); if (mode !== 'pose') return; const { body: b } = now, { mover } = use;
    for (const c of sides) {
      const lies = mover.lies('hand' + c); if (!lies) continue;
      let p = lies.on.p.clone(), n = lies.on.n.clone(); if (both && Math.abs(b.P['hand' + c].x + p.x) < Math.abs(b.P['hand' + c].x - p.x)) { p.x = -p.x; n.x = -n.x; }
      const hit = {}; mover.gap(p, both ? 'armLR' : 'arm' + c, hit); if (!arrived(b, c, p, lies.lies.off)) continue;
      beside(b, mover, c, hit.on, now.hands?.[c], n); const stuck = record(b, c, hit.on, p, n); if (stuck) now.stick = { ...now.stick, ['hand' + c]: stuck };
    }
    now.stuckOn = null;
  }
  // A turn of the wrist or a slider of an arm: the same place, held as the arm is now.
  function held(now, sides) { if (!now.stick) return; for (const c of sides) { const st = now.stick['hand' + c]; if (!st) continue; const next = again(now.body, c, st); if (next) now.stick = { ...now.stick, ['hand' + c]: next }; else unstick(now, c); } now.stuckOn = null; }
  // A sign made with a hand that is already on the face: it turns out of the way of the eye.
  function signed(now, sides) { const use = tools(taking.canvas); if (!use || !now.stick) return; for (const c of sides) { const st = now.stick['hand' + c]; if (st && beside(now.body, use.mover, c, st.on, now.hands?.[c], new THREE.Vector3(...st.n).applyQuaternion(now.body.W[st.on]))) now.stick = { ...now.stick, ['hand' + c]: hold(now.body, c, st) }; } }
  function marks() { const now = h(); if (!now?.stick || now.player) return []; const l = limbOf(part ?? ''), sides = /^hand/.test(l) ? l.at(-1) : /^(chest|hips)$/.test(l) ? 'LR' : ''; now.rig.group.updateWorldMatrix(true, false); return [...sides].filter(c => now.stick['hand' + c]).map(c => spotOf(now.body, now.stick['hand' + c]).applyMatrix4(now.rig.group.matrixWorld)); }
  function carry() { const now = h(); if (now?.stick && !now.player) follow(now, tools(taking.canvas)?.mover); }
  // A hand that was pulled and has no shape yet hangs relaxed, not stiff as it was modelled.
  function eased(now, p) { if (!/^hand/.test(p) || !fingersOf(now.motion)) return; for (const c of both ? 'LR' : p.at(-1)) if (!now.hands?.[c]) now.hands = { L: null, R: null, ...now.hands, [c]: 'easy' }; }
  // Left and right together: the other side comes along at once.
  function together(v) { both = v; const now = h(), l = limbOf(part ?? ''); if (v && now && human() && /^(hand|foot)/.test(l)) change(now => { const s = l.at(-1); now.body.apart = true; now.body.twin(s, l); if (l.startsWith('hand') && now.hands) now.hands = { ...now.hands, [s === 'L' ? 'R' : 'L']: now.hands[s] }; if (l.startsWith('hand') && now.own.has(s)) now.own.add(s === 'L' ? 'R' : 'L'); const st = l.startsWith('hand') && now.stick?.['hand' + s]; if (st) { now.stick = { ...now.stick, ...mirror({ ['hand' + s]: st }) }; now.stuckOn = null; } else if (l.startsWith('hand')) unstick(now, s === 'L' ? 'R' : 'L'); })(); else menu.refresh(); }
  // The hand or foot that the small view from the side is about.
  const aside = createAside({ view, lens, camera, room, turn: yaw => { sight.turn(yaw); menu.refresh(); }, figure, limb: () => { const l = limbOf(part ?? ''); return on && human() && /^(hand|foot)/.test(l) && !sight.closeBy && mode === 'pose' && !h()?.player && menu.isOpen ? l : null; } });
  // --- who is posed, and from where you look ---
  function handles() {
    const b = body(); if (!on || !b || h().player) return grips.show([]); if (!b.parts.some(([p]) => p === part)) part = human() ? 'hips' : b.parts[0][0];
    if (human()) return grips.show([]);
    grips.show(b.parts.map(([p]) => ({
      id: p, at: () => (body() ?? b).point(p).applyMatrix4(h()?.rig.group.matrixWorld ?? inv.identity()),
      start() { const now = h(); if (!now) return; studio.stop(id); studio.note(now); from = now.body.copy(); now.quick = true; menu.refresh(); },
      move(to) { const now = h(); if (!now || !from) return; now.body.drag(p, from, to.applyMatrix4(inv.copy(now.rig.group.matrixWorld).invert()), both); },
      end() { const now = h(); if (now) now.quick = false; from = null; edited(); },
    }))); grips.pick(part);
  }
  function choose(next) {
    taking.cancel(); if (id && id !== next) letGo(); id = next; const p = someone(), now = p && studio.take(id); sorry = !now; if (now) spots.set(id, [p.spot, !!p.you]);
    if (now) sight.open();
    if (mode === 'move') match();
    handles();
  }
  // Someone you only looked at goes on with what they were doing.
  function letGo() { const now = h(); if (now && !now.back.length && !now.player) studio.release(id); }
  // --- changes ---
  // Which picture of which motion the pose on them is, or none. shot goes into the history with the pose, so that 復原 back past the choice
  // of a picture leaves that picture alone.
  let bound = null, shots = 0;
  const cur = () => bound && bound.motion === motionId && h()?.shot === bound.shot ? bound.at : null, bind = (now, at) => { bound = { motion: motionId, at, shot: now.shot = ++shots }; };
  // Coming to the motions with somebody who already stands like one of the pictures: that one is chosen. Nobody is moved.
  function match() { const m = motions.get(motionId), now = h(); if (!m || !now || cur() !== null) return; const said = p => JSON.stringify([p.q, seated() ? 0 : p.hip]), here = said(motions.key(now.body.pose)), at = m.keys.findIndex(k => said(k) === here); if (at >= 0) bind(now, at); }
  const key = () => mode === 'move' && cur() !== null ? motions.get(motionId)?.keys[cur()] : null;
  // In a motion, whatever you change belongs to the picture that is chosen.
  function edited() { const m = motions.get(motionId), now = h(); if (key() && now && m.kind === kind()) motions.put({ ...m, keys: m.keys.with(cur(), motions.key(now.body.pose, { go: key().go, stay: key().stay })) }); menu.refresh(); }
  // One step: from the history, or (change) a new change that goes into it. Afterwards the view makes room for what has become of them.
  const step = f => () => { if (taking.cancel()) return; const now = h(); if (!now) return; studio.stop(id); const at = ['head', 'hips'].map(n => now.body.P[n]?.clone()); f(now); edited(); if (at[0] && h() === now) sight.fitAgain(at.some((p, i) => p.distanceTo(now.body.P[['head', 'hips'][i]]) > 0.12 * now.body.at.hips.y)); };
  const change = f => step(now => studio.edit(now, f));
  const keyed = f => { const m = motions.get(motionId); if (m && key()) motions.put(f(m, cur())); };
  function pick(i) {
    const m = motions.get(motionId), now = h(); if (!m || !now || m.kind !== kind() || !m.keys.length) return menu.refresh(); const at = Math.max(0, Math.min(m.keys.length - 1, i)), again = cur() === at; studio.stop(id);
    studio.edit(now, () => { now.stick = null; now.body.pose = m.keys[at]; if (seated()) now.body.hip.copy(now.nature?.hipWas ?? now.body.hip); now.body.paste(now.body.copy()); if (!again) bind(now, at); }); menu.refresh();
  }
  function start() { const now = h(); if (!now) return; const n = motions.all().length + 1, m = { id: newId('motion'), name: t('動作 {n}', { n }), kind: kind(), pose: seated() ? 'sit' : 'stand', loop: true, speed: 1, keys: [motions.key(now.body.pose)] }; motions.put(m); motionId = m.id; bind(now, 0); }
  function play() { const m = motions.get(motionId), now = h(); if (!m || !now) return; if (now.player) studio.stop(id); else { if (!now.back.length) now.back.push(now.state); studio.play(id, m); } }

  // --- the page ---
  const row = (is, build, when) => menu.add({ is, kind: 'own', build, when }), yes = () => !sorry, moving = yes;
  const button = (zh, run, set = {}) => say(make('button', { type: 'button', onclick: run, ...set }), zh);
  menu.add({ is: 'pose-sorry', kind: 'text', when: () => sorry, get: () => '這個模型沒有人的骨架，所以不能擺姿勢。' });
  // The page 動作 works on a motion, 姿勢 on one pose; 部位 goes on with whichever it was.
  function work(v) { if (v === mode) return; mode = v; const now = h(); if (now) studio.stop(id); if (mode === 'move') { const mine = motions.all().filter(m => m.kind === kind()); if (!mine.some(m => m.id === motionId)) motionId = mine[0]?.id ?? null; match(); } }
  // Undo and redo are over the picture, where they are for clothes and looks as well.
  menu.add({ place: 'stage', on: (page, part) => part === 'posing', when: yes, kind: 'own', build(act) {
    const make1 = (what, zh, f) => { const b = say(say(make('button', { type: 'button', onclick: () => act(step(f)) }, icon(what)), zh, 'aria-label'), zh, 'title'); return b; }, back = make1('undo', '復原', studio.undo), ahead = make1('redo', '重做', studio.redo);
    return [make('div', { className: 'undo' }, back, ahead), () => { const now = h(); back.setAttribute('aria-disabled', !now?.back.length); ahead.setAttribute('aria-disabled', !now?.ahead.length); }];
  } });
  const over = addOverButtons({ menu, lens, sight, now: h, part: () => part, both: () => both, together, human, studio, change, edited, mine: byHand, mode: () => mode, shown: yes,
    use: () => tools(taking.canvas), pulling: () => taking.cancel(), stop: () => studio.stop(id), stuckNow, unstick, held, eased });
  row('pose-tools', act => {
    const tools = [button('左右翻轉', () => act(change(studio.flip))), button('貼地', () => act(change(now => now.body.ground?.()))), button('重設', () => act(change(studio.reset)))];
    return [make('div', { className: 'row' }, ...tools), () => { const now = h(); tools[1].hidden = !now?.body.ground || seated(); }];
  }, yes);

  // Cards of poses. Each one is drawn from the pose itself.
  let model = null;
  // Something to try a pose on, without touching the one who is posed.
  function trial(f) { const b = body(); if (model?.at !== b.at) model = kind() === 'lumo' ? null : createPerson(b.at); if (model) return f(model); const was = b.copy(), r = f(b); b.paste(was); return r; }
  function still(p, { on = false, text = '', run, drop }) {
    const svg = trial(b => { b.pose = p; return drawPose(b); });
    const card = make('button', { type: 'button', className: 'still', onclick: run }, svg); if (text) card.append(make('span', { textContent: text })); if (!drop) card.setAttribute('aria-pressed', on); else card.setAttribute('aria-label', text || t('擺這個姿勢'));
    return make('div', {}, card, ...(drop ? [make('button', { type: 'button', className: 'drop', textContent: '×', ariaLabel: t('刪除'), onclick: drop })] : []));
  }

  function layWhole(now, p, pose) {
    const stayed = now.stick, hands = now.hands, feel = now.feel, own = new Set(now.own), b = now.body, leaves = human() && ABOUT_LEGS.includes(p.id), mine = leaves ? [...now.own] : [], was = b.pose;
    if (leaves) { const names = mine.flatMap(o => o === 'head' ? ['neck', 'head'] : ['shoulder', 'upperArm', 'lowerArm', 'hand'].map(n => n + o)); const q = { ...pose.q }; for (const n of names) if (was.q[n]) q[n] = was.q[n]; else delete q[n]; studio.lay(now, { ...pose, q }, seated()); Object.assign(now, { hands, feel, own, stick: stayed }); unstick(now, [...'LR'].filter(c => !mine.includes(c))); }
    else studio.lay(now, pose, seated());
  }
  // Ready ones, worked out on whoever is posed. Seated people get those for a seat.
  const how = () => { const n = h()?.nature; return seated() ? { start: n ? { hip: n.hipWas.clone(), q: Object.fromEntries(Object.entries(n.was).map(([k, q]) => [k, q.clone()])) } : body().copy() } : {}; };
  // 站: the way they stand of their own accord. It is not one of presets.js, because it is each figure's own.
  const standing = () => { const n = h()?.nature; return kind() === 'lumo' || seated() || !n ? [] : [{ id: 'stand', zh: '站', pose: { hip: n.hipWas.toArray().map(v => v / body().at.hips.y), q: Object.fromEntries(Object.entries(n.was).map(([k, q]) => [k, q.toArray()])) } }]; };
  const only = p => kind() === 'lumo' ? p.in === 'lumo' : seated() ? p.in === 'sit' : p.in === 'stand' || p.in === 'floor';
  const presets = when => row('pose-ready', act => {
    const grid = make('div', { className: 'stills' }), box = make('fieldset', { className: 'whole' }, say(make('legend'), '現成的姿勢'), grid); let was = null, key = '';
    return [box, () => { const now = JSON.stringify([id, seated(), language.now, !!h()?.nature]); if (!body() || body().at === was && now === key) return; was = body().at; key = now; const start = how(); grid.replaceChildren(...[...standing(), ...POSES.filter(only)].map(p => { const pose = { ...(p.pose ?? trial(b => solve(b, p, start))), sit: seated() }; return still(pose, { text: t(p.zh), run: () => act(change(now => layWhole(now, p, pose))) }); })); for (const b of grid.querySelectorAll('.still')) b.removeAttribute('aria-pressed'); }];
  }, () => when() && !!body());
  // A ready motion becomes one of your own, so it can be changed. Taking it again gives back the one you have, unless that was changed.
  function take(p) {
    const start = how(), keys = trial(b => solveMotion(b, p, start)).map(({ pose, ...k }) => motions.key(pose, k)), same = motions.all().find(m => m.from === p.id && m.kind === kind() && JSON.stringify(m.keys) === JSON.stringify(keys));
    const m = same ?? { id: newId('motion'), from: p.id, name: t(p.zh), kind: kind(), pose: seated() ? 'sit' : 'stand', loop: p.loop !== false, speed: 1, keys }; if (!same) motions.put(m); motionId = m.id; pick(0); play();
  }

  addPartPages({ menu, unstick, signed, now: h, part: () => part, both: () => both, pick: v => { part = v; if (sight.closeBy) sight.near(v === 'hips' ? null : v); menu.refresh(); }, change, human, seated, trial,
    use() { const u = tools(taking.canvas); if (!u) return null; if (!u.twin) { const kept = new WeakMap(); u.twin = b => kept.get(b) ?? kept.set(b, createMover({ body: b, other: b, places: loadPlaces(), lens, group: u.h.rig.group, palms: flatPalms() })).get(b); } return u; },
    face: () => someone()?.face?.() ?? null });
  presets(() => yes() && (!human() || part === 'hips'));
  row('motions-ready', act => { const list = make('div', { className: 'row' }), box = make('fieldset', { className: 'whole' }, say(make('legend'), '現成的動作'), list); let was = ''; return [box, () => { const now = JSON.stringify([kind(), seated(), language.now]); if (now === was) return; was = now; list.replaceChildren(...MOTIONS.filter(only).map(p => make('button', { type: 'button', textContent: t(p.zh), onclick: () => act(() => take(p)) }))); }]; }, () => moving() && !!body());

  // Motions: which one, its pictures in a row, and the time each one takes.
  row('motions', act => {
    const pickOne = make('div', { className: 'row' }), box = make('fieldset', {}, say(make('legend'), '我的動作'), pickOne);
    return [box, () => pickOne.replaceChildren(...motions.all().filter(m => m.kind === kind()).map(m => make('button', { type: 'button', textContent: m.name || '…', className: m.id === motionId ? 'main' : '', onclick: () => act(() => { motionId = m.id; pick(0); }) })), make('button', { type: 'button', textContent: t('＋ 新動作'), onclick: () => act(start) }))];
  }, moving);
  const chosen = () => moving() && !!body() && !!motions.get(motionId);
  row('motion-name', act => { const i = make('input', { type: 'text', maxLength: 30, onchange: () => act(() => motions.put({ ...motions.get(motionId), name: i.value.trim() || t('動作') })) }); say(i, '動作的名字', 'aria-label'); i.addEventListener('keydown', e => { e.stopPropagation(); if (e.code === 'Enter') i.blur(); }); return [i, () => { if (document.activeElement !== i) i.value = motions.get(motionId).name; }]; }, chosen);
  row('motion-play', act => { const go = make('button', { type: 'button', className: 'main', onclick: () => act(play) }); return [make('div', { className: 'row' }, go), () => { go.textContent = h()?.player ? t('■ 停止') : t('▶ 播放（{seconds} 秒）', { seconds: lengthOf(motions.get(motionId)).toFixed(1) }); }]; }, chosen);
  row('motion-keys', act => {
    const strip = make('div', { className: 'stills' }), box = make('fieldset', { className: 'whole' }, say(make('legend'), '一格一格的姿勢'), strip); let was = '';
    return [box, () => {
      const m = motions.get(motionId), now = JSON.stringify([m.keys, cur(), language.now]); if (now === was) return; was = now;
      strip.replaceChildren(...m.keys.map((k, i) => still(k, { on: i === cur(), text: `${i + 1}`, run: () => act(() => pick(i)) })), make('div', {}, make('button', { type: 'button', className: 'still', style: 'aspect-ratio:4/5;font-size:28px', textContent: '＋', ariaLabel: t('加一格'), onclick: () => act(add) }))); strip.querySelector('[aria-pressed=true]')?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    }];
  }, chosen);
  // A new picture after the chosen one, or at the end.
  function add() { const m = motions.get(motionId), now = h(); if (!now) return; studio.stop(id); const at = (cur() ?? m.keys.length - 1) + 1; motions.put({ ...m, keys: m.keys.toSpliced(at, 0, motions.key(now.body.pose, { go: key()?.go ?? 0.6, stay: key()?.stay ?? 0.2 })) }); bind(now, at); }
  const swap = by => { const m = motions.get(motionId), i = cur(), j = i + by; if (i === null || !m.keys[j]) return; const keys = [...m.keys]; [keys[i], keys[j]] = [keys[j], keys[i]]; motions.put({ ...m, keys }); bound.at = j; };
  row('motion-order', act => { const tools = [button('往前移', () => act(() => swap(-1))), button('往後移', () => act(() => swap(1))), button('刪除這格', () => act(() => { const m = motions.get(motionId); const i = cur(); motions.put({ ...m, keys: m.keys.toSpliced(i, 1) }); bound = null; pick(i); }))]; return [make('div', { className: 'row' }, ...tools), () => { const n = motions.get(motionId).keys.length, i = cur(); tools[0].disabled = !i; tools[1].disabled = i === null || i >= n - 1; tools[2].disabled = i === null || n < 2; }]; }, chosen);
  const seconds = v => () => t('{seconds} 秒', { seconds: v().toFixed(1) }), time = (what, zh) => menu.add({ is: 'motion-time', kind: 'slider', zh, when: () => chosen() && !!key(), range: () => [...LIMITS[what], 0.1], show: seconds(() => key()?.[what] ?? 0), get: () => key()?.[what] ?? 0, set: v => keyed((m, i) => ({ ...m, keys: m.keys.with(i, { ...key(), [what]: v }) })) });
  time('go', '換到這格'); time('stay', '停留');
  menu.add({ is: 'motion-how', kind: 'slider', zh: '速度', when: chosen, range: () => [...LIMITS.speed, 0.05], show: () => Math.round(motions.get(motionId).speed * 100) + '%', get: () => motions.get(motionId).speed, set(v) { motions.put({ ...motions.get(motionId), speed: v }); again(); } });
  menu.add({ is: 'motion-how', kind: 'switch', zh: '循環', when: chosen, get: () => motions.get(motionId).loop, set(v) { motions.put({ ...motions.get(motionId), loop: v }); again(); } });
  menu.add({ is: 'motion-how', kind: 'switch', zh: '只動上半身', when: () => chosen() && kind() === 'person', get: () => motions.get(motionId).pose === 'any', set(v) { motions.put({ ...motions.get(motionId), pose: v ? 'any' : seated() ? 'sit' : 'stand' }); again(); } });
  const again = () => { if (h()?.player) studio.play(id, motions.get(motionId)); };

  menu.add({ is: 'posed', kind: 'list', quiet: true, zh: '擺誰', when: () => people().length > 1, options: () => people().map(p => [p.id, p.zh, true]), get: () => id, set: choose });
  // The part in hand, with sliders for what dragging can't do exactly.
  menu.add({ is: 'posed-part', kind: 'list', quiet: true, zh: '部位', when: () => yes() && !!body(), options: () => (body()?.parts ?? []).map(([p, zh]) => [p, zh]), get: () => part, set(v) { part = v; grips.pick(v); } });
  menu.add({ is: 'posed-both', kind: 'switch', zh: '左右同動', when: yes, get: () => both, set: together });
  row('posed-by', act => {
    const box = make('div', { className: 'whole sliders' }); let shape = '', lines = [];
    return [box, () => {
      if (!human()) part = grips.picked ?? part; const list = body()?.sliders(part) ?? [], now = JSON.stringify([list.map(s => [s.zh, s.min, s.max]), language.now]);
      if (now !== shape) { shape = now; lines = list.map((s, i) => { const input = make('input', { type: 'range', min: s.min, max: s.max, step: 1, oninput: () => act(() => { const now = h(); if (!now) return; studio.stop(id); studio.edit(now, () => { now.body.sliders(part)[i].set(+input.value, both); byHand(now, part); if (/^(hand|elbow)/.test(part)) held(now, both ? 'LR' : part.at(-1)); }, part + s.key); edited(); }) }), value = make('output'); return { input, value, line: make('label', { className: 'line' }, make('span', { textContent: t(s.zh) }), input, value) }; }); box.replaceChildren(...lines.map(l => l.line)); }
      list.forEach((s, i) => { const v = Math.round(s.get()), { input, value } = lines[i]; if (document.activeElement !== input || !input.matches(':active')) input.value = v; value.textContent = v + '°'; input.setAttribute('aria-valuetext', value.textContent); });
    }];
  }, () => yes() && !!body());

  // Saved poses have names: 姿勢 1, 姿勢 2, ... by themselves. named: the one whose name the box changes, the last saved or used.
  let named = null;
  const untold = p => poses.list().filter(q => q.kind === p.kind && !!q.sit === !!p.sit).findIndex(q => q.id === p.id) + 1, titled = p => p.name ?? t('姿勢 {n}', { n: untold(p) });
  const keep = () => { const now = h(); if (!now) return; // Only names that were given this way count, not a date at the end of somebody's own; old poses without a name count as they are shown.
    const n = 1 + Math.max(0, ...poses.list().map(p => p.name ? +(/^(?:姿勢|Pose) (\d+)$/.exec(p.name)?.[1] ?? 0) : untold(p))); named = poses.add(now.body.pose, { kind: kind(), sit: seated(), name: t('姿勢 {n}', { n }), ...(now.hands && { hands: now.hands }), ...(now.feel && { feel: now.feel }), ...(now.own.size && { own: [...now.own] }), ...(now.stick && { stick: structuredClone(now.stick) }) }).id; };
  row('pose-save', act => { const full = say(make('p', { className: 'sorry', hidden: true }), '瀏覽器存不下，關掉網頁後就會不見。'), b = button('儲存現在的姿勢', () => act(() => { keep(); full.hidden = !!read('poses')?.includes(named);
    // The box for its name comes into view, once it is there.
    requestAnimationFrame(() => document.querySelector('#menu [data-is=pose-name]')?.scrollIntoView({ block: 'nearest' })); })); return [make('div', { className: 'whole' }, make('div', { className: 'row' }, b), full), () => {}]; }, () => yes() && (!human() || part === 'hips'));
  row('pose-kept', act => {
    const grid = make('div', { className: 'stills' }), back = make('button', { type: 'button', onclick: () => act(() => { if (lost) poses.put(lost); lost = null; }) }), box = make('fieldset', { className: 'whole' }, say(make('legend'), '存好的姿勢'), grid, back); let was = '', lost = null;
    return [box, () => { box.hidden = !lost && !(body() && poses.list().some(p => p.kind === kind())); back.hidden = !lost; back.textContent = t('救回「{name}」', { name: lost?.name ?? t('姿勢') }); const list = body() ? poses.list().filter(p => p.kind === kind()) : [], now = JSON.stringify([list.map(p => [p.id, p.name]), language.now, id]); if (now === was) return; was = now; grid.replaceChildren(...list.map(p => still(p, { text: titled(p), run: () => act(change(now => { named = p.id; studio.lay(now, p, seated()); })), drop: () => act(() => { lost = p; poses.remove(p.id); }) }))); }];
  }, () => yes() && (!human() || part === 'hips'));
  row('pose-name', act => { const i = make('input', { type: 'text', maxLength: 30, onchange: () => act(() => { const p = poses.list().find(p => p.id === named); if (p) poses.put({ ...p, name: i.value.trim() || p.name }); }) }); say(i, '姿勢的名字', 'aria-label'); i.addEventListener('keydown', e => { e.stopPropagation(); if (e.code === 'Enter') i.blur(); }); return [i, () => { if (document.activeElement !== i) i.value = poses.list().find(p => p.id === named)?.name ?? ''; }]; }, () => yes() && (!human() || part === 'hips') && poses.list().some(p => p.id === named && p.kind === kind()));
  row('motion-drop', act => { const b = make('button', { type: 'button', onclick: () => act(() => { if (sure !== motionId) { sure = motionId; setTimeout(() => { sure = null; menu.refresh(); }, 4000); return; } studio.stop(id); motions.remove(motionId); motionId = motions.all().find(m => m.kind === kind())?.id ?? null; sure = null; if (motionId) pick(0); }) }); return [make('div', { className: 'row' }, b), () => { b.textContent = t(sure === motionId ? '再按一次就刪除' : '刪除這個動作'); }]; }, chosen);
  menu.add({ is: 'pose-end', kind: 'button', zh: '放開，回到平常的樣子', when: () => yes() && !!h(), run() { const now = id; menu.open(false); studio.release(now); } });

  addEventListener('keydown', e => { if (!on || e.target.type === 'text' || !(e.ctrlKey || e.metaKey) || e.code !== 'KeyZ') return; e.preventDefault(); step(e.shiftKey ? studio.redo : studio.undo)(); });
  let shown = null, playing = false, fingered = false;

  // --- for the pages with drawn figures (figures.js): ready poses on you, without the handles ---
  const me = () => people().find(p => p.id === who()); let mine = null, worn = '';
  function mineNow() { const rig = me()?.motion?.rig; if (!rig) return null; if (mine?.at !== rig.at) mine = { at: rig.at, body: studio.bodyFor(rig) }; return mine.body; }
  // On a seat they start from sitting straight, for the drawing as well.
  const chair = b => { b.pose = { hip: b.at.hips.toArray().map(v => v / b.at.hips.y), q: {} }; for (const s of 'LR') { b.sliders('knee' + s)[0].set(88); b.q['upperLeg' + s].premultiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), -Math.PI / 2)); } b.paste(b.copy()); return b.copy(); };
  const wearer = {
    body: mineNow, get worn() { return worn || (studio.held(who()) ? 'by hand' : ''); }, get seated() { return !!me()?.seated; },
    fits(p) { const b = mineNow(), sit = !!me()?.seated; return !!b && (b.joints.includes('tail1') ? p.in === 'lumo' : sit ? p.in === 'sit' : p.in === 'stand' || p.in === 'floor'); },
    // look: { run } of a preset, or a pose that was saved. holds: 'book' or 'cup'.
    draw(look, seat = false, holds = '') { const b = mineNow(); if (look.run) solve(b, look, seat ? { start: chair(b) } : {}); else b.pose = look; return drawPose(b, undefined, holds); },
    // own: a preset pose, a preset motion with keys, or { pose } that was saved.
    wear(name, own) {
      const you = me(), id = you.id, now = studio.take(id); if (!now) return; studio.stop(id); const sit = !!you.seated, b = studio.bodyFor(now.rig), n = now.nature;
      const start = sit ? { start: n ? { hip: n.hipWas.clone(), q: Object.fromEntries(Object.entries(n.was).map(([k, q]) => [k, q.clone()])) } : now.body.copy() } : {}; spots.set(id, [you.spot, true]); worn = name;
      if (own.keys) { studio.edit(now, () => { now.hands = now.feel = now.stick = null; }); studio.play(id, { id: name, loop: own.loop !== false, speed: 1, pose: sit ? 'sit' : 'stand', keys: solveMotion(b, own, start).map(({ pose, ...k }) => motions.key(pose, k)) }); } else studio.edit(now, () => studio.lay(now, own.pose ?? { ...solve(b, own, start), sit }, sit));
    },
    drop() { worn = ''; studio.release(who()); },
  };
  return {
    wearer,
    studio, library, get on() { return on; },
    // Where the camera looks while someone is posed, or null.
    get focus() { return on ? sight.focus : null; }, get close() { return on ? sight.focus : null; },      // close: the camera may come near (src/main.js)
    get part() { return part; }, work,
    open(now) {
      if (now === on) return; on = input.still = now; document.body.classList.toggle('posing', now); camera.least = now ? 0.8 : 0;
      if (now) { before = { yaw: camera.yaw, pitch: camera.pitch, zoom: camera.zoom }; loadPlaces(); choose(who()); taking.open(true); } else { taking.open(false); aside.shut(); over.quiet(); sight.shut(); grips.show([]); if (h()) h().quick = false; letGo(); id = null; Object.assign(camera, before); }
      menu.refresh();
    },
    step(dt) {
      const all = people(); for (const [p, [spot, you]] of spots) { const now = all.find(q => q.id === p); if (!studio.held(p)) { spots.delete(p); continue; } if (now ? now.spot !== spot || !!now.you !== you : you) { studio.release(p, !now || !!now.you !== you); spots.delete(p); } }      // who walks off, sits down or gets up is no longer held
      taking.step(dt); over.tick(dt); if (on) carry(); studio.step(dt); if (on) sight.step(dt); if (worn && (on || !studio.held(who()) || /^move:/.test(worn) && !studio.held(who()).player)) { if (/^move:/.test(worn) && !on && studio.held(who())) studio.release(who()); worn = ''; } if (!on) return;
      if (!all.some(p => p.id === id) || !h() && !sorry) choose(all.some(p => p.id === id) ? id : who());
      // Fingers come from a file, a moment after they are first asked for: then the hand shapes can be offered.
      const now = !!h() && !h().player && human() && !!fingersOf(h().motion); if (now !== fingered) { fingered = now; menu.refresh(); }
      if (shown !== h()?.body || playing !== !!h()?.player) { shown = h()?.body; playing = !!h()?.player; handles(); menu.refresh(); }      // no dots on someone who is moving
    },
    sideView(renderer) { if (on) aside.draw(renderer, level()); },
    draw() { if (!on) return; aside.place(taking.pulling); over.step(); if (!human() && grips.picked !== part && grips.picked) { part = grips.picked; menu.refresh(); } grips.update(); taking.draw(); },
  };
}
