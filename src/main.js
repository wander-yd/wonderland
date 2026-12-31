// 把所有零件接在一起：蓋屋子、請角色進來、加上選單，再一格一格畫出來。想改某樣東西，多半是改它自己的檔案，不是這裏。
// Joins everything: builds the house, brings in the characters, adds the menu, and draws one picture after another.
// step(dt) moves the world on by dt seconds, frame() is one picture. window.wonderland opens all of it to the console.
import { steady } from './steady.js';
import { pictures } from './face/seen.js';
import * as THREE from 'three';
import { buildWorld, roomAt } from './world.js';
import { thicken } from './bumps.js';
import { buildHouse } from './house.js';
import { drawHouse, drawGlows, drawFire, dimmer } from './draw.js';
import { tv, MODES as TV_MODES } from './game/tv.js';
import { addTv } from './game/tv-page.js';
import { createWatch } from './game/tube.js';
import { points } from './game/company.js';
import { drawForest, DUSK } from './forest.js';
import { clock } from './materials.js';
import { paintNext, keepPainting } from './painting.js';
import { breathe, gently, pace } from './turns.js';
import { createTracer, sources } from './light.js';
import { FLOOR_Y, fire, seats, lamps as hanging } from './layout.js';
import { createRooms } from './rooms.js';
import { createCovers } from './covers.js';
import { createDents } from './dents.js';
import { createQuilt } from './quilt.js';
import { createStandIn } from './standin.js';
import { read } from './kept.js';
import { createPlayer, stepAside } from './player.js';
import { createCamera, along, clearShare, heading } from './camera.js';
import { fits, heads, lookedAt, skull, withoutHead } from './inside.js';
import { createStage } from './stage.js';
import { createInput } from './input.js';
import { keyOf, labelKeys, chord, follow as keysChange } from './keys.js';
import { addKeys } from './keys-page.js';
import { createGamepad } from './gamepad.js';
import { createFloor } from './floor.js';
import { POSES } from './pose/presets.js';
import { createMap, AREA, FINE } from './map.js';
import { createAbove } from './above.js';
import { createNames } from './names.js';
import { createSpot } from './spot.js';
import { createRest } from './rest.js';
import { createSound } from './sound.js';
import { createDoings } from './hearing/doings.js';
import { running } from './hearing/water.js';
import { drawKitchen } from './kitchen/draw.js';
import { createMoving } from './moving.js';
import { createCloset } from './closet/doors.js';
import { createLevers } from './lamps/levers.js';
import { createCurtains } from './curtains/curtains.js';
import { createBlinds } from './curtains/sun.js';
import { glint } from './kitchen/surface.js';
import { painting as style } from './painted.js';
import { air } from './air.js';
import { createQuality } from './quality.js';
import { createUnseen } from './unseen.js';
import { createTrees } from './detail.js';
import { createMirrors, glass } from './mirror.js';
import { createMenu } from './menu.js';
import { createViews } from './views.js';
import { icon } from './icons.js';
import { createPlan, addGeneral } from './general.js';
import { addBackup } from './backup/page.js';
import { addHouse, signs } from './house-page.js';
import { createPhoto } from './photo.js';
import { createOdd } from './odd.js';
import { createBright } from './bright.js';
import { createClear } from './clear.js';
import { createPrompts } from './prompts.js';
import { createPoint } from './point.js';
import { createHint } from './hint.js';
import { createUse } from './use.js';
import { createOpening } from './kitchen/opening.js';
import { createInside } from './kitchen/inside.js';
import { createStove } from './kitchen/stove.js';
import { createThings } from './things/things.js';
import { actsOf } from './life/acts.js';
import { createSitting } from './sitting.js';
import { createMoveButtons, MOVES } from './move-buttons.js';
import { createBeside } from './beside.js';
import { within, box } from './reach.js';
import { addGuide } from './guide.js';
import { addSettings } from './settings.js';
import { createYard } from './outdoors/choice.js';
import { grain } from './outdoors/grain.js';
import { tryVersion } from './maker/version.js';
import { createStars } from './sky/stars.js';
import { createCrew } from './people/crew.js';
import { pictureOf, EVERYBODY, cutOf } from './people/all.js';
import { createCast } from './cast.js';
import { lookOf } from './maker/page.js';
import { createCreator } from './maker/creator.js';
import { createFrame } from './maker/frame.js';
import { PLUS } from './maker/newcomers.js';
import { addGuests } from './guest/upload.js';
import { createLife } from './life/life.js';
import { createHabits } from './life/habits.js';
import { addLife } from './life/page.js';
import { addDesk } from './desk/send.js';
import { addTalk } from './talk/page.js';
import { addFaces } from './face/page.js';
import { addLive } from './live/page.js';
import { createObserve } from './observe/page.js';
import { addPosing } from './pose/page.js';
import { addFigures } from './pose/figures.js';
import { hangFestive } from './festive/hang.js';
import { createLamps } from './lamps/lamps.js';
import { createVeil } from './veil.js';
import { veil as thin } from './layers.js';
import { createBaths } from './bath/water.js';
import { createTaps } from './bath/taps.js';
import { createToilets } from './bath/toilets.js';
import { createHearth } from './hearth/hearth.js';
import { measure } from './felt.js';
import { createFelt } from './around.js';
import { createSky } from './sky/sky.js';
import { createYourLight } from './your-light.js';
import { createGrounded } from './grounded.js';
import { createTracks } from './tracks.js';
import { createSnow } from './snow/snow.js';
import { createBar } from './snow/bar.js';
import { createCutting, PLACE, WORKING } from './cutting/cutting.js';
import { createWork } from './cutting/work.js';
import { createPot } from './cooking/pot.js';
import { createCook, COOKING } from './cooking/cook.js';
import { createHeard } from './cutting/heard.js';
import { WAYS as KNIFE } from './cutting/hand.js';
import { WAYS as SHOVEL } from './snow/shovel.js';
import { createCarry } from './carry/carry.js';
import { createTops } from './carry/tops.js';
import { createWeathered } from './weathered.js';
import { ahead, getReady, bringIn, prepare } from './ready.js';
import { arrived } from './times.js';
import { news } from './news.js';
import { addScreen } from './screen.js';
import { reopen } from './picture.js';
import { createReading } from './reading/page.js';
import { t, say, language, roomName } from './words.js';

const $ = id => document.getElementById(id), view = $('view');
// Your own books. Made first, so that it hears every key before anybody else does.
const reading = createReading({ panel: $('reading'), heard: name => heard(name, [player.x, player.y + 1, player.z]), leave: () => { view.inert = false; view.focus({ preventScroll: true }); }, opened: () => { dispatchEvent(new Event('blur')); menu.open(false); talking?.box.open(false); beside.open(null); guide.done(); guide.close(); if (photo.on) photo.set(false); if (observe?.on) observe.toggle(); view.inert = true; } });
arrived('files'); say.page(); icon.page(); keysChange(() => labelKeys(t)); language.follow(() => { labelKeys(t); document.title = t('Wonderland 雪地木屋'); });
const renderer = new THREE.WebGLRenderer({ canvas: view, antialias: true, stencil: true, powerPreference: 'high-performance' }), sized = steady(view);
view.addEventListener('webglcontextlost', reopen);
// Everything that costs time asks this what is wanted. Characters: quality.follow(level => ...).
const quality = createQuality(); renderer.setDrawingBufferSize(innerWidth, innerHeight, quality.now.res);      // before it is given any work: a new size in the middle of it costs a stop

// 可以改：toneMappingExposure 是整體曝光，越大越亮。只想自己看得亮一點，用選單的亮度就好。
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.15;

const scene = new THREE.Scene();
scene.fog = new THREE.Fog(DUSK, 16, 62);
const world = buildWorld(), house = buildHouse(world), yard = createYard(quality, new URLSearchParams(location.search).get('outdoors')), wild = yard.now === 'plain' ? null : await import('./outdoors/outdoors.js'); wild?.prepare(world, yard.season); thicken(world, house); const tracer = createTracer(house.occluders), forest = drawForest(world), flames = drawFire(fire.logs);
const sharp = Math.min(8, renderer.capabilities.getMaxAnisotropy()), drawn = drawHouse(house, sharp);
const glows = drawGlows({ glows: house.glows, strings: [] }), bulb = dimmer(drawn.group, house.groups, house.marks);
scene.add(drawn.group, glows, flames.group, forest.group);
const kitchen = drawKitchen({ scene, world, house, sharp }), { fridge } = kitchen;
const lens = new THREE.PerspectiveCamera(62, 1, 0.06, 150), still = location.search.includes('still'), light = createYourLight({ scene, tracer, you: () => player, still }); ahead(renderer, scene, lens);
const wish = new URLSearchParams(location.search), festive = hangFestive({ scene, world, house, drawn, kitchen, tracer, sharp, wish: wish.get('decor') });
const looks = createRooms({ scene, world, house, drawn, tracer, sharp, wish }), rooms = looks.list;
const moving = createMoving([{ moves: house.moves, group: drawn.group }, { moves: house.kitchen.fixed.moves, group: kitchen.meshes.fixed }, { moves: house.kitchen.small.moves, group: kitchen.meshes.small }]);
const nooks = createInside({ scene, sharp, dress: group => sky.dress(group, 'nooks', 'nooks') });
const lamps = createLamps({ parts: { nooks: nooks.lamps, house: drawn.mix, festive: festive.lamps, ...kitchen.mixes }, sources, rooms, bulbs: (s, on) => { bulb(s, on); glows.userData.lamp(s, on); glint(s, on); air.lamp(s, on); }, changed: () => { repaint(); menu.refresh(); } });
style.start(wish.get('paint')); grain.start(wish.get('grain')); tryVersion(wish.get('new')); await festive.open(); await looks.open(lamps);
await lamps.start();
const figure = createStandIn(); scene.add(figure);
const grounded = createGrounded(world), tracks = createTracks(); scene.add(grounded.mesh, tracks.mesh);

ahead(renderer, scene, lens);
const player = createPlayer(world, undefined, 'you'), camera = createCamera(lens, world);
camera.yaw = player.facing + Math.PI;
camera.y = player.y;
const rest = createRest(world, player, camera, matchMedia('(prefers-reduced-motion:reduce)').matches ? 0.01 : 0.9); rest.lasts = r => cast.now?.here?.lasts?.(r) ?? 0;
createSpot({ player, camera, rest, map: $('map'), still, away: () => !!cast?.now?.bodiless });
const input = createInput(view, camera, $('stick')), above = createAbove(() => [drawn.group, ...festive.shown, ...Object.values(kitchen.meshes), ...rooms.map(r => r.room.group)], AREA, FINE), drawMap = createMap($('map'), { above, yard: wild?.yard, label: $('whois'), people: () => alive && names.plan.now !== 'nobody' ? life.everyone() : [], named: () => names.plan.now === 'names' });
// Names over the heads, and who is on the plan. N goes through the choices for the heads.
const names = createNames({ box: $('names'), view, lens, world, player, people: () => life.everyone(), head: (id, v) => cast.list().find(p => p.id === id)?.body?.visible && beside.who !== id && !(id === 'lumo' && life.petting.on) ? life.head(id, v) : null, off: () => photo.on || !!posing?.on || !!stage?.focus, over: () => observe?.on ? observe.from : null });

const trees = createTrees(forest.group.children.filter(o => o.isInstancedMesh), scene.fog);
const resize = () => { renderer.setDrawingBufferSize(innerWidth, innerHeight, quality.now.res); lens.aspect = innerWidth / innerHeight; camera.fov = lens.aspect < 1 ? 76 : 62;
  makeRoom(); };
// With the menu open, the picture moves into the part of the screen that is still free: its width and height. The menu is below it, or on its left on a phone on its side.
const free = () => { if (!document.body.classList.contains('menu') || photo.on) return [innerWidth, innerHeight]; const r = $('menu').getBoundingClientRect(); return innerHeight <= 480 ? [innerWidth - r.right, innerHeight] : [innerWidth, r.top - (SHOWS[menu.part] || menu.part === 'posing' ? 60 : 0)]; };      // 60: the buttons over the menu
// Parts of the menu about yourself, which show you from the front.
const SHOWS = { moves: true, live: true, wear: true, look: true }, NEAR = { face: 'face', facefit: 'face', mood: 'face', hair: 'hair', hairfit: 'hair' };
function makeRoom() { const [w, h] = free(); if (w < innerWidth || h < innerHeight) lens.setViewOffset(innerWidth, innerHeight, (w - innerWidth) / 2, (innerHeight - h) / 2, innerWidth, innerHeight); else lens.clearViewOffset(); lens.updateProjectionMatrix(); }
const photo = createPhoto({ view, tip: $('tip'), changed: () => { if (photo.on) guide.close(); makeRoom(); stage?.fit(); } });
let desk = null, posing = null, stage = null, cast = null, observe = null, lifePage = { about: null }, newcomers = null, talking = null, entered = '';
const pull = createFrame({ lens });          // for what is changed by hand on the picture
const menu = createMenu({
  panel: $('menu'), button: $('open'), also: () => [...views.list, { zh: '拍照', run: () => photo.set(true) }, { zh: '對話', run: () => talking.box.open(true) }], moved: () => { makeRoom(); stage?.fit(); },
  changed(on, page, part) {
    if (newcomers?.forming && !(on && page === 'people')) newcomers.open(false); resize(); if (on) { talking?.box.open(false); guide.done(); guide.close(); views.open(false); } pull.off(); const pose = on && part === 'posing', loose = part === 'moves' || part === 'live', show = on && SHOWS[part]; if (!show) stage?.open(false);
    if ((pose || show) && observe?.on) observe.toggle();                    // what is about yourself needs you there
    if ((pose || show && !loose) && player.moves.stance !== 'stand') player.moves.take('stand'); posing?.open(pose); if (pose && page !== 'part') posing.work(page === 'pose' ? 'pose' : 'move'); resize();
    // Your movements are for walking about too, so there the camera comes back to you as soon as you walk.
    if (show) stage?.open(true, NEAR[page] ?? 'front', loose); if (on && part === 'rooms' && entered !== part) { housePage.at(looks.here?.id); menu.refresh(); } entered = on ? part : ''; if (show) menu.refresh(); if (!on) view.focus({ preventScroll: true });
  },
});
addEventListener('resize', () => { sized.anew(); quality.moved(); resize(); });
let drawnAt = 0, stays = 0, sound = null;
const mirrors = createMirrors({ scene, world, renderer, tracer, house, snow: forest.snow, sharp, touch: matchMedia('(pointer:coarse)').matches, trees: (...a) => trees.update(...a) });
quality.follow(level => mirrors.detail(level)); let finePicture = false; quality.follow(level => { finePicture = level !== 'low'; });
// What is heard and how light it is somewhere, for the water.
const heard = (name, at) => sound?.at(name, at), felt = createFelt(), lit = p => measure(tracer, p, felt, { base: [0.1, 0.1, 0.12] }).sum;
const baths = createBaths({ scene, renderer, moving, lit, heard }), taps = createTaps({ scene, moving, lit }), toilets = createToilets({ scene, moving, lit, heard }); quality.follow(level => baths.detail(level));
const repaint = () => { mirrors.forget(); baths.forget(); taps.forget(); toilets.forget(); stove.forget(); };           // the house looks different now
const blinds = createBlinds(), curtains = createCurtains({ moving, blinds, heard });
const closet = createCloset({ moving, mirrors, heard }), levers = createLevers({ moving, on: s => lamps.on(s) });
const cupboards = createOpening({ list: house.kitchen.fixed.opens, moving, prepare: nooks.prepare, heard }), stove = createStove({ scene, moving, lit, heard, stands: () => kitchen.meshes.small.visible });
const hearth = createHearth({ scene, flames, heard, changed: repaint });
const weathered = createWeathered(baths, { get shown() { return sky.shown; } }, hearth);
const stars = createStars({ dome: forest.sky, air: forest.air, px: forest.snow.px, season: yard.season, still: still || matchMedia('(prefers-reduced-motion:reduce)').matches }), sky = createSky({ night: stars, scene, blinds, forest, trees, wish: { time: wish.get('time'), weather: wish.get('weather') }, quick: matchMedia('(prefers-reduced-motion:reduce)').matches || still, changed: repaint, loud: v => sound?.blow(v),
  dim: k => { for (const r of rooms) r.room.daylight(k); const g = drawn.group.children.find(m => m.name === 'glass'); g.material.userData.full ??= g.material.color.clone(); g.material.color.copy(g.material.userData.full).multiplyScalar(k < 0.2 ? 0.3 : 1); } });
sky.dress(drawn.group, 'house', 'house'); festive.daylit(sky.dress); for (const [part, group] of Object.entries(kitchen.daylit)) sky.dress(group, 'kitchen', part);
const dressRoom = r => { if (r.dressed) sky.undress(r.dressed); r.dressed = r.room.main; curtains.hang(r.id, r.room.look.curtains, { moves: r.room.moves, group: r.dressed }); return sky.dress(r.dressed, `${r.at}-${r.room.look.id}`, 'own'); };
for (const r of rooms) dressRoom(r);
await sky.go(true); stars.start(wish.get('stars')); const outdoors = wild?.open({ scene, forest, drawn, world, sharp, sky, lens, people: () => [...shadowed()].filter(o => o.group), blow: v => sound?.blow(v), told: (name, at) => sound?.at(name, at), renderer, snowy: () => ({ balls: snow.look.group, hills: snow.hills.group }) });
quality.follow(level => { kitchen.detail(level !== 'low'); kitchen.relief(level === 'high'); air.detail(level !== 'low'); });
quality.follow(level => stars.detail(level !== 'low')); if (outdoors) quality.follow(level => outdoors.detail(level)); ahead(renderer, scene, lens);
quality.watch(now => { trees.reach(now.view); outdoors?.wood.reach(now.view); if (quality.lasting !== stays) { stays = quality.lasting; sized.anew(); } if (now.res !== drawnAt) { drawnAt = now.res; resize(); } });

const setZoom = () => { const back = observe?.back; if (back) { back.zoom = back.zoom ? 0 : 3.4; return; } if (observe?.on) return; camera.plain(); camera.zoom = camera.zoom ? 0 : 3.4; menu.refresh(); };
const plan = createPlan($('map'), () => menu.refresh());
const clear = createClear({ view, player, camera, busy: () => menu.isOpen || photo.on || !!posing?.on });
const goHome = async () => { if (observe?.on) await observe.toggle(); rest.leave(); player.moves.reset(); Object.assign(player, createPlayerStart()); camera.yaw = player.facing + Math.PI; camera.pitch = 0.18; };
sound = createSound(world); sound.blow(sky.shown.wind); quality.follow(level => sound.detail(level)); sound.told = () => menu.refresh(); const stepped = at => sound.step({ ...(at ?? player), run: player.speed > 2.5 });
// Who you are. The others are at home. The change happens behind the same dark veil as a new look for a room.
const quick = matchMedia('(prefers-reduced-motion:reduce)').matches, veil = $('veil');
async function fade(change) { veil.classList.add('on'); try { await new Promise(k => setTimeout(k, quick ? 60 : 380)); change(); } finally { veil.classList.remove('on'); } }
cast = createCast({ world, player, camera, rest, scene, quality, wish: wish.get('who') ?? (still ? 'wander' : null), fade, stepped, changed: () => { menu.refresh(); desk?.changed(); } });
const portrait = p => p.pic?.() ?? (p.load ? new URL('./guest/guest.svg', import.meta.url).href : pictureOf(p.id));
const whoRow = { kind: 'pictures', bare: true, zh: '你是', quiet: true, get: () => observe?.on ? null : cast.who, set: async id => { await cast.play(id); } }, card = p => ({ id: p.id, zh: p.zh, own: true, pic: portrait(p), face: cutOf(EVERYBODY.find(q => q.id === p.id)?.face ?? p.face?.()) });
// 可以改：常用頁一排最多幾個人。你現在是誰，一定在裏面。
const FACES = 5, few = () => { const all = cast.list(), you = all.find(p => p.id === cast.who), some = all.slice(0, FACES); if (you && !some.includes(you)) some[some.length - 1] = you; return some; };
menu.add({ ...whoRow, is: 'who', faces: true, options: () => [...few().map(card), { id: 'more', zh: '更多', icon: 'more', run: () => menu.show('people') }] });
menu.add({ ...whoRow, is: 'everybody', quiet: false, tall: true, when: () => !newcomers?.forming, options: () => [...cast.list().map(card), { id: 'new', zh: '＋ 新人物', pic: PLUS, run: () => newcomers.open() }] });
const pickWho = () => { if (menu.isOpen && menu.at === 'people') return menu.open(false); menu.show('people'); menu.open(true); };
// Also from looking on: then you are back in your body first.
const see = first => { if (observe?.on) observe.toggle(); if (!!(observe?.back ?? camera).zoom === first) setZoom(); };
const views = createViews({ button: $('eye'), box: $('views'), done: () => view.focus({ preventScroll: true }), list: [
  { zh: '跟在後面', icon: 'person', on: () => !observe?.on && !!camera.zoom, run: () => see(false) },
  { zh: '第一人稱', icon: 'eye', key: 'view', on: () => !observe?.on && !camera.zoom, run: () => see(true) },
  { zh: '觀察模式', icon: 'observe', key: 'observe', on: () => !!observe?.on, run: () => observe.toggle() },
  { zh: '平面圖', icon: 'map', key: 'plan', on: () => plan.open, run: () => { plan.toggle(); if (plan.open && !$('plan').getClientRects().length) menu.open(false); } },
] });
$('photo').addEventListener('click', () => photo.set(true)); $('plan').addEventListener('click', () => { plan.toggle(); view.focus(); });
const pickPose = () => { if (posing.on) return menu.open(false); menu.show('posing'); menu.open(true); };
// Models that players bring themselves. The rows come right under the names.
const lastWho = wish.get('who') ?? read('who') ?? null;
const guestsReady = addGuests({ cast, menu, world, camera, rest, calm: quick ? 0.3 : 1, asked: still ? null : lastWho, touch: matchMedia('(pointer:coarse)').matches }).catch(e => console.warn('No uploads:', e));
const guide = addGuide({ menu, hint: $('help'), sheet: $('keys'), who: () => cast.own, free: () => !menu.isOpen && !photo.on });
const odd = createOdd({ button: $('odd'), view, house: () => window.wonderland, tip: text => guide.tip(text, text), free: () => view.focus({ preventScroll: true }) });
addGeneral({ menu, names, clear, odd, home: goHome, busy: () => !!window.wonderland?.watch.on, test: async () => (await import('./speedtest.js')).speedtest(window.wonderland) }); const backup = addBackup({ menu });
addKeys({ menu, tabs: location.hostname !== 'wonderland.example' });

// Sitting, jumping, and one key and one button for whatever is in front of you (use.js).
const sitting = createSitting({ rest, player, world, sound, held: () => alive ? life.held : null, place: s => life.placeIn(s), rolls: () => guide.tip('按走路的鍵滾來滾去', '左手拖曳就能滾來滾去') });
const moveButtons = createMoveButtons({ find: $, input, player, rest, stand: () => sitting.toggle(), focus: () => view.focus(), soars: () => !!observe?.on, low: () => floor.press(), flew: () => { if (!still) guide.tip('按住{jump}升高，按住 {run} 下降；貼近地面時再按一次就着地', '按住右邊的向上、向下按鈕升降；貼近地面時再按一次就着地'); } });
const prompts = createPrompts({ box: $('acts'), player, ways: () => clear.mode, faces: id => id !== 'use' || use.faces() });
// Through your own eyes you face where you look.
const use = createUse({ button: $('use'), prompts, free: () => !posing?.on, done: () => view.focus(), you: () => ({ x: player.x, z: player.z, facing: camera.zoom ? player.facing : camera.yaw + Math.PI }),
  first: () => beside.who ? { id: 'shut', zh: '關上選單', icon: 'close', use: () => beside.open(null) } : work.on ? { id: 'knife', zh: '放下刀', icon: 'close', use: () => work.end() } : cook.on ? { id: 'ladle', zh: '放下湯勺', icon: 'close', use: () => cook.end() } : sitting.up() });
use.add(sitting.near);
// The keys, by their names in keys.js. The way you walk and look is in input.js; what a page of the menu needs for itself is with the page.
const DOES = { view: () => setZoom(), plan: () => plan.toggle(), names: () => nextNames(), use: () => use.press(), tool: () => work.on ? work.next() : snow.shovel.held && snow.shovel.next(), observe: () => observe.toggle(), floor: () => !busyHands() && (quilt.press() || floor.press() || player.flight && !rest.seat && moveButtons.move('prone')) };
addEventListener('keydown', e => {
  if (e.repeat || chord(e) || e.target.type === 'text' || e.ctrlKey && menu.isOpen) return; const key = keyOf(e); if (key === 'odd') return odd.press();
  if (key === 'photo') return photo.toggle(); if (photo.on && (key === 'pose' || key === 'people')) photo.set(false);
  if (key === 'pose') pickPose(); if (key === 'people') pickWho(); if (posing.on) return;
  if (key === 'jump' && busyHands()) return e.target.closest?.('button,input') || photo.on || busyHands().tap();
  if (MOVES.includes(key) && !(e.code === 'Space' && e.target.closest?.('button,input'))) moveButtons.move(key); DOES[key]?.();
});
looks.wire({ player, camera, rest, veil, quick, dim: () => sky.shown.dim, dressed: dressRoom, done: () => menu.refresh(),
  moved(r, look) { crew.moved(r.id, look); if (r.id === 'game') crew.by('lumo').home?.mind.learn(); life.changed(); } });
// Snowballs and snowmen. Not while you hold somebody's hand, pose, or look into the menu's mirror.
const snow = createSnow({ scene, house, drawn: drawn.group, flakes: forest.snow, world, player, rest, motion: () => cast.now?.here?.motion ?? null, self: () => observe?.on ? 'nobody' : cast.who, bare: () => photo.on, heard, others: () => life.hands(), own: () => !camera.zoom, pressed: () => input.on('use') || use.down, tip: (...text) => { if (!still) guide.tip(...text); }, free: () => !life.busy && !life.holding && !posing?.on && !capture.live.active });
// Work for your hands in one place: cutting at the board, soup at the pot. bagOf: what hangs on your shoulder. handsFree: nothing else has your hands or the view.
const bagOf = () => { const h = cast.now?.here; return (h?.figure ?? h?.her ?? h)?.springs ?? null; }, handsFree = () => !life.busy && !life.holding && !snow.busy && !snow.shovel.held && !carry.held && !posing?.on && !observe?.on && !stage?.on && !capture.live.active && !!cast.now?.here?.motion?.solve;
const cutting = createCutting({ scene, stone: kitchen.meshes.fixed.children.find(m => m.name === 'k-marble'), player, rest, motion: () => cast.now?.here?.motion ?? null, springs: bagOf, told: (...a) => chops.on(...a) });
const chops = createHeard({ play: (...a) => sound.at(...a), at: [PLACE.x, PLACE.y, PLACE.z] }), work = createWork({ cutting, player, rest, camera, lens, self: () => cast.who, tip: (...a) => { if (!still) guide.tip(...a); }, may: handsFree });
const pot = createPot({ scene, light: cutting.light, lit }), cook = createCook({ pot, cutting, stove, moving, player, rest, camera, lens, motion: () => cast.now?.here?.motion ?? null, self: () => cast.who, springs: bagOf, may: handsFree, stands: () => kitchen.meshes.small.visible, heard, play: (...a) => sound.at(...a), tip: (...a) => { if (!still) guide.tip(...a); } });
const busyHands = () => work.on ? work : cook.on ? cook : null;
// Cups, books and fruit that you take along. Not while your hands are needed for something else.
const carry = createCarry({ scene, moving, sets: [house.kitchen.small], tops: createTops({ seats: [...seats, ...WORKING, ...COOKING], drawn: () => [...world.drawn, house.kitchen.small], meshes: () => [...festive.shown, ...rooms.map(r => r.room.group)] }), lit: p => lit(p).clone(), seen: () => kitchen.meshes.small.visible, tip: (...text) => { if (!still) guide.tip(...text); },
  me: () => { const { motion } = cast.now?.here ?? {}; return motion && { motion, acts: actsOf(motion), free: !life.busy && !life.holding && !busyHands() && !posing?.on && !player.flight && player.moves.stance !== 'prone' && (!rest.seat || rest.seat.pose === 'sit') && !observe?.on }; } });
quality.follow(level => snow.hills.detail(level));
const bars = [[$('shovel'), snow.shovel, SHOVEL], [$('knife'), { get held() { return work.on; }, get way() { return work.way; }, choose: work.choose }, KNIFE]].map(([box, tool, ways]) => createBar({ box, tool, ways, focus: () => view.focus(), free: () => !observe?.on }));
const tvLook = () => { const { look } = looks.by('game').room; return look?.TV ? look : null; };
const housePage = addHouse({ menu, sky, stars, snow, lamps, festive, rooms: looks, again: () => { things.reset(); lamps.all(true, true); }, paint: id => fade(() => { style.choose(id); repaint(); menu.refresh(); }), decor: id => festive.set(id).then(() => { repaint(); if (!rest.seat) stepAside(player); crew.by('lumo').home?.mind.learn(); life.changed(); menu.refresh(); }, e => console.warn('The decorations did not change:', e)) });
// Sitting close to the television, for YouTube.
// Whoever sits before the television with you, and a place there for you if you have none.
const onSofa = () => { const s = rest.seat; if (!s || rest.share < 1 || rest.up || !(s.tv || s.above) || !cast.now?.body) return null; const by = life.all.filter(r => r.id !== cast.who && r.abroad && r.rest.seat && r.rest.share === 1 && Math.hypot(r.body.x - player.x, r.body.z - player.z) < 1.7).sort((a, b) => Math.hypot(a.body.x - player.x, a.body.z - player.z) - Math.hypot(b.body.x - player.x, b.body.z - player.z)).slice(0, 2); return [{ id: 'you', body: player, seat: s, size: cast.now.here?.motion?.size }, ...by.map(r => ({ id: r.id, body: r.body, seat: r.rest.seat, size: r.home().motion?.size }))].map(p => ({ id: p.id, facing: p.seat.facing, ...points({ ...p.body, x: p.seat.at[0], y: FLOOR_Y[p.seat.f], z: p.seat.at[1] }, p.seat, 1.65 * (p.size ?? 1)) })); };
const toSofa = () => { if (rest.seat || roomAt(player.x, player.y + 0.5, player.z).id !== 'game') return; const all = tvLook().seats.filter(s => s.tv && s.pose === 'lounge' && !s.flat && !s.floor && !s.taken).sort((a, b) => Math.hypot(a.at[0] - player.x, a.at[1] - player.z) - Math.hypot(b.at[0] - player.x, b.at[1] - player.z)); if (all[0]) rest.sit(all[0]); };
const watch = createWatch({ sofa: onSofa, settle: toSofa, busy: () => menu.isOpen || reading.on || photo.on || !!posing?.on, room: () => makeRoom(), free: (a, b) => a[0] > 0.3 && a[0] < 4.7 && a[2] > 0.35 && a[2] < 4.9 && clearShare(world, b, a) > 0.97,  lens, camera, tv, view, quick: matchMedia('(prefers-reduced-motion:reduce)').matches || still, screens: tvLook, lying: () => !!rest.seat?.above && !rest.up, lang: () => language.now, near: () => player.y < 1.9 && Math.hypot(player.x - 4.9, player.z - 1.5) < 7 && !observe?.on, wants: () => menu.isOpen || photo.on || !!posing?.on || !!observe?.on || input.stick.some(v => v) || input.pad.some(v => v), changed: () => menu.refresh(),
  ready: () => { dispatchEvent(new Event('blur')); menu.open(false); talking?.box.open(false); guide.done(); guide.close(); if (photo.on) photo.set(false); if (observe?.on) observe.toggle(); } });
const tvPage = addTv({ menu, tv, modes: TV_MODES, here: () => !!tvLook(), watch, fetch: disc => { const goes = things.start('discs', { disc }); if (goes) menu.open(false); return goes; } });

const settings = addSettings({ menu, quality, yard, outdoors, sound, size: () => [view.width, view.height], bright: createBright(view) });
addScreen({ menu });
function createPlayerStart() { const { x, y, z, facing } = createPlayer(world); return { x, y, z, facing, vx: 0, vz: 0, vy: 0 }; }

const crew = createCrew({ env: { scene, lens, tracer, world, player, stepped }, cast, quality, menu, rooms, look: lookOf, quick, still, me: lastWho, about: () => lifePage.about });
cast.settle();
// One closet for everyone. Lotus's home remembers her clothes itself, because it needs them before she is there.
const everyone = crew.list.map(o => [o.id, o.zh, o.ready, !!o.person.dresses]);
// Turns the picture to where a change shows, and holds it there while the creator is open.
stage = createStage({ world, player, camera, rest, lens, cast, input, free, quick, view });
const creator = createCreator({ menu, cast, people: everyone, stage, frame: pull, env: { scene, lens, tracer, world, player, stepped }, renderer, quality, redraw: () => draw(), quick }), { maker, wardrobe } = creator; newcomers = creator.newcomers;
const madeReady = !still && cast.list().find(p => p.id === lastWho)?.come ? cast.play(lastWho).catch(e => console.warn('Not here again:', e)) : null;

// What the others do all day, and what you can do with them. ?still keeps them where they are.
// Whoever is still out of sight has no home yet for the others.
const residents = crew.list.filter(o => o.id !== 'lumo').map(o => ({ id: o.id, zh: o.zh, place: o.place, home: () => o.out || o.away ? null : o.home }));
const motions = () => window.wonderland?.motions ?? null, habits = createHabits({ first: quick ? 'calm' : 'own' });
const life = createLife({ world, player, rest, cast, people: residents, lumo: () => crew.lumo, habits, lens, camera, motions, screen: () => { const look = tv.on && tvLook(); return look ? { mode: tv.mode, at: look.TV.at } : null; }, release: id => window.wonderland.pose?.release(id), occupied: () => snow.busy, calm: quick ? 0.5 : 1 }); let alive = !still; cast.house = { take: id => alive ? life.take(id) : null, stay: (id, was) => alive && life.stay(id, was), get holds() { return alive && life.holds; } };
addFaces({ menu, face: () => cast.now?.here?.her?.face ?? null, posing: () => !!posing?.on });
const capture = addLive({ menu, who: () => cast.now?.here ?? null, player, camera, rest });
function nextNames() { const to = t(names.next()); menu.refresh(); guide.tip(t('頭上的名字：{what}', { what: to }), t('頭上的名字：{what}', { what: to })); }
lifePage = addLife({ menu, life, people: everyone.map(([id, name]) => [id, name]), who: () => cast.who, focus: () => view.focus(), prompts, posing: () => !!posing?.on });
desk = addDesk({ menu, crew, cast, life });
// What you let everybody say: Enter, or the button at the top. Tags in front of a line pick who says it.
talking = addTalk({ sound, find: $, menu, cast, life, lens, world, player, camera, portrait, own: () => own, off: () => photo.on || !!posing?.on || !!stage?.focus, over: () => observe?.on ? observe.from : null, opened: on => { if (on) { menu.open(false); guide.close(); guide.done(); } }, leave: () => view.focus({ preventScroll: true }) });

// Posing by hand, and motions made of poses. here: who can be posed now: you, and whoever is close by. A pose ends when spot changes.
const here = () => cast.list().flatMap(p => {
  const you = p.id === cast.who, one = crew.by(p.id), motion = one ? one.motion : you ? p.here?.figure?.motion ?? p.here?.motion : null; if (!motion || !you && one?.away) return [];
  if (you) return [{ id: p.id, zh: p.zh, own: !!(p.load || p.come), motion, you, seated: !!rest.seat, spot: rest.seat && !rest.up ? rest.seat : player.speed > 0.3 || player.moves.air || Math.abs(player.vy) > 0.1 ? 'walks' : player.moves.stance }];
  const at = motion.rig?.group.position, seated = life.seated(p.id) ?? !!one.home.seated; return at && Math.hypot(at.x - player.x, at.z - player.z) < 7 && Math.abs(at.y - player.y) < 1.8 ? [{ id: p.id, zh: p.zh, motion, seated, spot: 'home' + seated }] : [];
});
// Pointing at things (point.js). What is in reach is listed here with what a click does; anything new joins with point.add().
// What can be lit up: everything in the scene but the people and what is outdoors.
const hint = createHint({ scene, roots: () => { const not = new Set([figure, grounded.mesh, forest.group, ...cast.list().map(p => p.body)]); return scene.children.filter(o => !not.has(o)); } });
const quiet = () => !watch.on && !reading.on && !observe?.on && !looks.turning && !menu.isOpen && !photo.on && !posing?.on && $('keys').hidden;
const point = createPoint({ view, lens, world, label: $('aim'), hint, free: () => quiet() && !life.petting.on && !busyHands() });
input.grab = { move: (x, y, e) => busyHands() ? busyHands().move(x, y, e) : life.petting.move(x, y), up: e => busyHands() ? busyHands().up(e) : life.petting.up(), down: (x, y, e) => busyHands() ? quiet() && busyHands().down(x, y, e) : alive && quiet() && !(e.button > 0) && life.petting.down(x, y, e.pointerType !== 'mouse') }; input.tried = prompts.again;
point.add(sitting.spots); point.add(signs(looks, player, { within, box }));
point.first.push(snow.tap);
const doings = createDoings({ play: sound.at, purr: sound.purr, pet: () => cast.who === 'lumo' ? null : crew.by('lumo').home?.mind.me ?? null, people: () => [{ id: 'you', you: true, acts: actsOf(cast.now?.here?.motion), at: player, seat: rest.seat }, ...life.doers()] });
// Your own books, from the low table by the fire.
const things = createThings({ env: { reading, menu, rooms: looks, lamps, baths, taps, toilets, hearth, music: sound.music, fridge, cupboards, curtains, stove, work, cook, tv, watch, screens: tvLook, wardrobe, closet, snow, carry, night: () => sky.shown.light[1] < 0.35 }, you: { id: 'you', you: true, body: player, rest, acts: () => actsOf(cast.now?.here?.motion) }, key: use, point, busy: () => looks.turning, heard });
// Whoever of the others warms themselves while the fire is low puts a log on.
let look = 0; function tend(dt) { if (!alive || !hearth.low || (look -= dt) > 0) return; look = 4; const pile = things.all.find(q => q.id === 'fire'); for (const who of life.hands()) if (who.acts()?.name === 'warm' && Math.hypot(who.body.x - fire.pile[0], who.body.z - fire.pile[2]) < 1.38) return things.use(pile, { id: 'log' }, who); }
point.add(() => life.around().map(q => ({ id: 'who:' + q.id, zh: '互動', word: true, box: q.box, use: () => { if (beside.who === q.id) beside.open(null); else if (life.pick(q.id)) { lifePage.update(); beside.open(q.id); } } })));
use.add(() => life.busy || life.holding || menu.isOpen || photo.on ? [] : life.around().map(({ id, box: b }) => ({ id: 'who:' + id, at: [(b[0] + b[3]) / 2, b[1], (b[2] + b[5]) / 2], zh: '互動', icon: 'people', use: () => { if (life.pick(id)) { lifePage.update(); beside.start(id); } } })));
const beside = createBeside({ box: $('beside'), row: $('meet'), lens, near: () => life.holding ?? life.near, head: (id, v) => life.head(id, v), opened: id => life.wait(id) });
// A tap on nothing shuts the small menu, and lets go of who was picked.
point.taps.push(it => { if (!String(it?.id).startsWith('who:')) { beside.open(null); life.pick(null); } });
posing = addPosing({ menu, view, lens, camera, input, world, people: here, who: () => cast.who });
// Sitting on the floor with one key, and a gamepad: its buttons are keys, and where something is open they go through it.
const floor = createFloor({ player, rest, wearer: posing.wearer, poses: POSES, free: () => !life.busy && !life.holding && !life.petting.on && !snow.shovel.held && !snow.busy && !busyHands() && !posing.on && !observe?.on && !capture.live.active, turns: () => !!camera.zoom, full: () => guide.tip('這裏太窄，坐不下', '這裏太窄，坐不下') });
const gamepad = createGamepad({ input, camera, send: (name, down) => view.dispatchEvent(new KeyboardEvent(down ? 'keydown' : 'keyup', { code: name === 'menu' ? 'Escape' : 'pad:' + name, bubbles: true, cancelable: true })), book: () => reading.pages, back: () => reading.on ? reading.back() : $('views').hidden && beside.who ? beside.open(null) : view.dispatchEvent(new KeyboardEvent('keydown', { code: 'Escape', bubbles: true, cancelable: true })), shut: () => { if (reading.on) return reading.close(); views.open(false); beside.open(null); guide.close(); talking.box.open(false); menu.open(false); }, small: () => $('views').hidden && !menu.isOpen && !!beside.who,
  boxes: () => !$('keys').hidden ? [$('keys')] : talking.box.isOpen ? [$('say')] : !$('views').hidden ? [$('views')] : menu.isOpen ? [$('menu'), $('stage')] : beside.who ? [$('beside')] : null });
// Looking on without a body: O, or the button at the top.
observe = createObserve({ find: $, view, lens, camera, cast, player, life, world, input, quick, focus: () => view.focus({ preventScroll: true }), free: () => !menu.isOpen && !photo.on && $('keys').hidden, leave: () => { beside.open(null); guide.done(); menu.open(false); if (stage.on) stage.open(false); }, changed: () => menu.refresh() });
const drawnActs = addFigures({ menu, life, posing: posing.wearer, library: posing.library });
menu.add({ place: 'stage', on: (page, part) => SHOWS[part], kind: 'pick', zh: '看哪裏', options: [['front', '正面'], ['back', '背面'], ['face', '近看']], get: () => stage.on ? stage.what === 'hair' ? 'face' : stage.what : null, set: what => stage.open(true, what, menu.part === 'moves' || menu.part === 'live') });

// Whoever sits or lies somewhere, for the blankets of the beds.
const covers = createCovers({ scene, rooms }), dents = createDents({ scene, rooms }), inBed = () => [{ rest, who: cast.now?.here, bare: quilt.bare }, ...life.all.filter(r => r.abroad).map(r => ({ rest: r.rest, who: r.home() }))]; quality.follow(level => covers.detail(level));
const quilt = createQuilt({ button: $('quilt'), prompts, rest, covers, sound: () => sound.sit(rest.seat), free: () => !posing?.on && !photo.on && !beside.who, done: () => view.focus() }); point.add(quilt.spots);
const veiled = createVeil(thin.value);
let facing = 0, time = 0, last = 0, walked = 0, place = '', painting = true;
function step(dt) {
  gamepad.step(dt); input.flying = observe.on || !!player.flight && !player.flight.land && !rest.seat; const go = input.read(dt); observe.step(dt, go); if (observe.on) go.x = go.z = go.rise = 0; floor.step(dt, Math.hypot(go.x, go.z) > 0.2);
  input.stays = !!rest.seat && !rest.seat.pad || life.petting.stays || !!busyHands(); work.go(go); cook.go(go); const seated = rest.update(dt, Math.hypot(go.x, go.z) > 0.2, go);
  player.moves.held = go.rise > 0; if (player.flight) player.flight.rise = go.rise ?? 0;
  if (!seated) player.update(dt, go.x, go.z, go.run, life.pace(go.run) ?? snow.pace(go.run) ?? outdoors?.pace(player, go.run)); snow.step(dt, seated ? undefined : go); carry.step(dt, things.touch.of('you')); work.step(dt); chops.step(dt); cutting.step(dt); cook.step(dt);
  // Through your own eyes your body comes along when you look round, so that you see it when you look down.
  const within = !observe.on && !camera.dist && !player.flight && !posing.on, walks = player.speed > 0.3 || Math.hypot(go.x, go.z) > 0.1; camera.heads = within ? heads(crew.list.filter(o => o.id !== cast.who).map(o => o.figure)) : []; player.looks = within ? camera.yaw + Math.PI : undefined; camera.neck = within && seated ? rest.seat.facing : within && busyHands() ? player.facing : null;
  const fixed = seated || !!busyHands(); if (within && !fixed && !walks && life.busy) camera.yaw = along(camera.yaw, facing, player.facing, dt);      // whoever hugs you is turned to: you look along
  if (within && !fixed) facing = player.facing = heading(walks ? facing : player.facing, camera.yaw + Math.PI, walks, dt); else facing = player.facing;
  posing.step(dt); moving.step(dt, player); things.step(dt); tend(dt); if (stage.on) { stage.step(dt); if (!stage.on) menu.refresh(); } camera.update(dt, posing.focus ?? stage.focus ?? observe.focus ?? life.petting.focus ?? player); watch.step(dt); tv.close = finePicture && watch.shows; sound.film(watch.film); const spot = observe.at ?? player; veiled(dt, [hanging, ...rooms.map(r => r.room.look.lamps)], lens.position, player, camera.eye, camera.dist < 0.75 || observe.on || life.petting.on || !!stage.focus || !!posing.focus); mirrors.aim(dt, lens);
  walked += player.speed * dt;
  figure.follow(player, camera.y, walked, seated && rest.share > 0.5 ? rest.seat : null);
  const seen = !!watch.sofa || camera.dist > (stage.focus || life.petting.close ? 0.3 : 0.75), first = !watch.sofa && !camera.dist && !player.flight && !observe.on, shown = seen || glass.on || first; figure.visible = !!cast.now.lost && seen;
  const r = roomAt(spot.x, spot.y, spot.z), from = observe.above;
  if (from) { if (place !== 'above' + language.now) { place = 'above' + language.now; $('zh').textContent = t('觀察'); $('en').textContent = $('floor').textContent = ''; } } else if (r.id + language.now !== place) {
    place = r.id + language.now; $('zh').textContent = roomName(r); $('en').textContent = roomName(r) === r.en ? '' : r.en;
    $('floor').textContent = r.id === 'forest' || r.id === 'petyard' ? t('戶外') : t(spot.y > 1.9 ? '二樓' : '一樓');
  }
  time += dt; light.update(dt); const eyes = rest.seat ? rest.seat.h + 0.72 * camera.up : camera.eye * (1 - camera.low) + (player.flight?.over ?? 0);
  crew.fly(dt, camera, !!rest.seat);
  if (alive) life.update(dt, { eyes }); capture.step(dt);
  crew.update(dt, eyes, life.watch); if (alive) life.petting.step(dt);
  cast.update(dt, { who: first ? lookedAt(lens) : life.eyes, seen: shown, felt: light.felt, eye: seen || !glass.on ? lens.position : glass.eye.position });
  if (alive) life.after(dt);
  self = cast.now.lost ? figure : cast.now.body; own = seen;
  camera.posed = !rest.seat && !player.flight && !!cast.now.here?.motion?.hold; camera.skull = first || camera.posed ? skull(cast.now.here, player) : null; snow.after(dt, sky.fallen); carry.after(dt); weathered.update(dt, cast.list().map(p => p.here?.her ?? p.here).filter(f => f?.soak)); grounded.update([...shadowed(), ...carry.shadows()]); tracks.update(shadowed(), sky.fallen); headless = first && !cast.now.lost && fits(cast.now.here, lens) ? cast.now.here : null; if (self && !seen && !headless) self.visible = false;
  clock.flicker.value = hearth.step(dt, 0.92 + 0.1 * Math.sin(time * 9.1) * Math.sin(time * 5.3) + 0.06 * Math.sin(time * 17.7)); sound.burn(hearth.level); sound.camp(snow.fire.on ? snow.fire.at : null); stove.step(dt, spot); curtains.step(dt); blinds.step(); levers.step(); cupboards.step(dt, [player, ...life.all.map(r => r.body)], festive.now === 'plain'); toilets.update(dt, player, [rest, ...life.all.map(r => r.rest)]); const abed = inBed(); covers.update(dt, player, abed); dents.update(abed);
  flames.time.value = time; forest.snow.time.value = time; stars.step(dt, lens); sky.update(dt, !observe.on && !(lens.position.x > 0 && lens.position.x < 18 && lens.position.z > 0 && lens.position.z < 12)); forest.snow.eye.value.copy(lens.position); forest.snow.px.value = (watch.sofa?.[3] ?? innerHeight) * renderer.getPixelRatio(); forest.sky.position.copy(lens.position);
  if (input.used) guide.done();
  outside(observe.cut); trees.lift(observe.above ? Math.max(0, lens.position.y - 4) * 1.6 : 0); observe.draw(); clear.step(dt); lifePage.update(); drawnActs.step(); beside.step(!menu.isOpen && !photo.on && !posing.on); use.step(dt); quilt.step(); prompts.step(dt); for (const b of bars) b.step(); document.body.classList.toggle('cutting', !!busyHands()); moveButtons.step(); for (const r of rooms) r.room.update(quick ? 0 : time, r.id !== 'game' || spot.y < 1.9 && spot.x < 11); fridge.update(dt, player, quick); tv.update({ here: !!tvLook(), far: spot.y > 1.9 ? Infinity : Math.hypot(spot.x - 4.9, spot.z - 1.5), sound: sound.set.on }); taps.update(dt, player); baths.update(dt, player, rest, renderer.domElement.height); sound.water(running(baths, taps)); if (outdoors) sound.outside(outdoors.sounds(spot.x, spot.z)); doings.step(dt); sound.music.turn(dt, moving); sound.update(dt, { x: spot.x, y: spot.y, z: spot.z, eye: observe.on ? lens.position.y : camera.y + camera.eye, yaw: camera.yaw, walked: cast.now.lost ? walked : 0, speed: player.speed });
  outdoors?.step(dt, glass); drawMap(spot); trees.update(lens, glass); lens.updateMatrixWorld(); if (alive) names.step(dt); talking.step(dt); point.step(dt); pull.update(); posing.draw();
}
// The mirror's picture first, then the screen's. In first person you see yourself in the mirror only.
let self = null, own = true, headless = null;
// With the roof cut off, the trees would be stumps and the sky half gone: the air takes their place.
const outside = cut => { for (const o of forest.group.children) if (o.isInstancedMesh || o === forest.sky) o.visible = !cut; if (outdoors) outdoors.parts.wood.visible = !cut; scene.background = cut ? scene.fog.color : null; };
const gone = []; const empty = on => { if (on) { for (const o of [figure, grounded.mesh, ...cast.list().map(p => p.body)]) if (o?.visible) { o.visible = false; gone.push(o); } } else for (const o of gone.splice(0)) o.visible = true; };
const unseen = createUnseen({ world, bodies: () => cast.list().map(p => p.body) });
const picture = (lens, draw, behind) => { unseen.hide(lens, behind); try { draw(); } finally { unseen.back(); } };
// Whoever is in the picture, or in a mirror, for the shadows at their feet.
function* shadowed() { for (const { id, figure: b } of crew.list) if (b?.group.visible) yield id === 'lumo' ? { group: b.group, small: true } : b; if (self && !crew.by(cast.who) && self.visible) yield cast.now.here?.her ?? { group: self }; yield* snow.shadows(); }
function draw() {
  pictures.n++; mirrors.photograph(lens, empty); baths.photograph(empty, side => trees.update(side), () => trees.update(lens, glass));
  scene.updateMatrixWorld(); scene.matrixWorldAutoUpdate = false;      // once for both pictures
  if (glass.on) { if (self && !own) self.visible = true; picture(glass.eye, () => mirrors.draw(lens), false); if (self && !own && !headless) self.visible = false; }
  if (headless) withoutHead(headless);
  hint.group.visible = !watch.on; watch.aside([figure, grounded.mesh, ...cast.list().map(p => p.body)]); watch.paint(renderer, () => picture(lens, () => renderer.render(scene, lens))); watch.back(); hint.group.visible = false; scene.matrixWorldAutoUpdate = true;
}
function frame(now) {
  requestAnimationFrame(frame);
  if ((watch.arrived || reading.on) && now - last < 30) return;      // the room hardly moves while you watch: half the pictures, and the video gets the rest
  if (!quality.due(now)) return;
  const raw = (now - last) / 1000; last = now; pace(raw * 1000);
  const dt = Math.min(0.1, Math.max(0, raw));
  quality.frame(raw, painting || watch.on || reading.on, clear.moving); settings.frame(raw);                // painting says nothing about the speed
  step(dt); if (!reading.covers) draw();
  painting = keepPainting(breathe);
}
// ?still lets a test place the walker and draw single frames. Everyone is there by name, such as daisy() and daisyReady; Lotus is home().
const of = (id, name = id) => ({ [name]: () => crew.by(id).home, [name + 'Ready']: crew.by(id).ready });
window.wonderland = { gamepad, floor, reading, outdoors, stars, quilt, observe, snow, carry, cutting, work, pot, cook, covers, dents, moving, cupboards, curtains, closet, blinds, stove, taps, toilets, hearth, sky, capture, unseen, baths, point, hint, beside, tv, tvPage, watch, lamps, festive, life, talking, input, live: on => { alive = on; }, guestsReady, crew, ...of('lotus', 'home'), ...of('daisy'), ...of('metachan'), ...of('wander'), ...of('lumo'), rooms, changeRoom: looks.change, kitchen, fridge, things, use, useThing: use.press, lens, figure, cast, grounded, tracks, renderer, player, camera, rest, sound, quality, menu, stage, photo, odd, clear, names, prompts, wardrobe, maker, creator, pull, posing, pose: { release: id => posing.studio.release(id) }, motions: posing.library.motions, step, draw, mirrors, glass, info: renderer.info };
if (still) while (paintNext());
else {
  crew.list.forEach((o, i) => { if (!o.soon) bringIn({ renderer, scene, lens }, o.ready, wardrobe.dressed[i].then(() => o.motion?.shoulder?.ready), () => o.figure).catch(e => console.warn(`${o.id} is late:`, e)).then(() => crew.arrived(o)); });
  arrived('made'); try {
    await getReady({ renderer, scene, lens, people: [...wardrobe.dressed.map((p, i) => [p, crew.list[i]]).filter(([, one]) => one?.soon).map(([p, one]) => p.then(async () => { await one.figure?.finish?.ready; await one.motion?.shoulder?.ready; return one.figure?.group; })), guestsReady, madeReady], progress: share => $('loading').style.setProperty('--done', share) });
  } catch (e) { console.warn('Not everything was ready:', e); }       // it gets ready as it comes into view
  await new Promise(k => requestAnimationFrame(t => { last = t; frame(t); k(); }));
}
$('loading').remove(); arrived('ready');
view.focus(); gently(); crew.open(); backup.came(); if (!still) quality.ahead = (level, wanted) => prepare({ renderer, scene, lens }, level, wanted);
if (!still) news();
// The light of single lamps comes once all is quiet, so that the first switch is at once.
if (!still) setTimeout(() => (globalThis.requestIdleCallback ?? setTimeout)(() => lamps.load().catch(() => {})), 3000);
