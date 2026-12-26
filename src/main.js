import * as THREE from 'three';
import { buildWorld, roomAt } from './world.js';
import { buildHouse } from './house.js';
import { drawHouse, drawGlows, drawFire, dimmer } from './draw.js';
import { createRoom, hangPicture } from './room/room.js';
import * as lotus from './room/styles.js';
import * as daisy from './daisy/styles.js';
import { hangRibbons } from './daisy/ribbons.js';
import * as metachan from './meta/styles.js';
import { hangRings } from './meta/rings.js';
import * as game from './game/styles.js';
import { hangPlaque } from './game/plaque.js';
import { tv, MODES as TV_MODES } from './game/tv.js';
import { addTv } from './game/tv-page.js';
import * as bedroom from './bedroom/styles.js';
import { hangCompass } from './bedroom/compass.js';
import { drawForest, DUSK } from './forest.js';
import { clock } from './materials.js';
import { paintNext, keepPainting } from './painting.js';
import { breathe, gently, holdSoak, pace, crawling } from './turns.js';
import { createTracer, sources, flame, FIRE } from './light.js';
import { fire, lamps as hanging, FLOOR_Y } from './layout.js';
import { createPlayer } from './player.js';
import { createCamera } from './camera.js';
import { createStage } from './stage.js';
import { createInput } from './input.js';
import { createMap } from './map.js';
import { createNames, NAMES } from './names.js';
import { load, save } from './save.js';
import { createRest } from './rest.js';
import { createSound } from './sound.js';
import { drawKitchen } from './kitchen/draw.js';
import { glint } from './kitchen/surface.js';
import { createQuality } from './quality.js';
import { createUnseen } from './unseen.js';
import { createTrees } from './detail.js';
import { createMirrors, glass } from './mirror.js';
import { createMenu } from './menu.js';
import { icon } from './icons.js';
import { createPhoto } from './photo.js';
import { createBright } from './bright.js';
import { createClear, WAYS } from './clear.js';
import { createPrompts } from './prompts.js';
import { createPoint } from './point.js';
import { createHint } from './hint.js';
import { lieOn } from './roll.js';
import { createBeside } from './beside.js';
import { seatBox, seatsNear, lampsNear, within, box, FAR } from './reach.js';
import { addGuide } from './guide.js';
import { addSettings } from './settings.js';
import { createVisit } from './lumo/visit.js';
import { createHome } from './lotus/home.js';
import { addCloset, byCloset } from './wardrobe/page.js';
import { createHome as createDaisyHome, keepPlace as keepDaisysPlace } from './daisy-home/home.js';
import { createMetachanHome } from './metachan/home.js';
import { createHome as createWanderHome, keepPlace as keepWandersPlace } from './wander/home.js';
import { createCast } from './cast.js';
import { addMaker, lookOf } from './maker/page.js';
import { createFrame } from './maker/frame.js';
import { addGuests } from './guest/upload.js';
import { createLife } from './life/life.js';
import { createHabits } from './life/habits.js';
import { addLife } from './life/page.js';
import { addFaces } from './face/page.js';
import { addLive } from './live/page.js';
import { addPosing } from './pose/page.js';
import { addFigures } from './pose/figures.js';
import { hangFestive } from './festive/hang.js';
import { styles as decors } from './festive/styles.js';
import { drawShadows, houseShadows } from './shadows.js';
import { createLamps } from './lamps/lamps.js';
import { createVeil } from './veil.js';
import { veil as thin } from './layers.js';
import { createBaths } from './bath/water.js';
import { spoutOf } from './bath/tub.js';
import { createSky, feel as feelSky } from './sky/sky.js';
import { TIMES, WEATHERS } from './sky/times.js';
import { getReady, bringIn } from './ready.js';
import { news } from './news.js';
import { reopen } from './picture.js';
import { t, say, language, roomName, LANGUAGES } from './words.js';

const $ = id => document.getElementById(id), view = $('view');
say.page(); icon.page(); language.follow(() => { document.title = t('Wonderland 雪地木屋'); });
const renderer = new THREE.WebGLRenderer({ canvas: view, antialias: true, stencil: true, powerPreference: 'high-performance' });
view.addEventListener('webglcontextlost', reopen);
// Everything that costs time asks this what is wanted. Characters: quality.follow(level => ...).
const quality = createQuality();

renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.15;

const scene = new THREE.Scene();
scene.fog = new THREE.Fog(DUSK, 16, 62);
const world = buildWorld(), house = buildHouse(world), tracer = createTracer(house.occluders), forest = drawForest(world), flames = drawFire(fire.at);
const sharp = Math.min(8, renderer.capabilities.getMaxAnisotropy()), drawn = drawHouse(house, sharp);
const glows = drawGlows({ glows: house.glows, strings: [] }), bulb = dimmer(drawn.group, house.groups, house.marks);
scene.add(drawn.group, glows, flames.group, forest.group, drawShadows(houseShadows(world.blocks), world.trees));
const kitchen = drawKitchen({ scene, world, house, sharp }), { fridge } = kitchen;
// The rooms that can change their look, the way they were left. Only the looks in use are loaded.
// short is its name in the menu. id is the room in layout.js, set its styles.js, and sign the thing inside the door that changes it. at: its folder.
const wish = new URLSearchParams(location.search), festive = hangFestive({ scene, house, sharp, wish: wish.get('decor') });
const rooms = [
  { id: 'lotus', at: 'room', short: 'Lotus', zh: 'Lotus 的臥室', set: lotus, sign: hangPicture },
  { id: 'daisy', at: 'daisy', short: 'Daisy', zh: 'Daisy 的臥室', set: daisy, sign: hangRibbons },
  { id: 'reserved', at: 'meta', short: 'Metachan', zh: 'Metachan 的臥室', set: metachan, sign: hangRings },
  { id: 'game', at: 'game', zh: '遊戲室', set: game, sign: hangPlaque },
  { id: 'bedroom', at: 'bedroom', short: 'Wander', zh: 'Wander 的臥室', set: bedroom, sign: hangCompass },
];
const lamps = createLamps({ parts: { house: drawn.mix, festive: festive.mix, ...kitchen.mixes }, sources, rooms, bulbs: (s, on) => { bulb(s, on); glows.userData.lamp(s, on); glint(s, on); }, changed: () => { repaint(); menu.refresh(); } });
const loadLook = async (r, id) => { const look = await r.set.load(id); if (!lamps.on('look:' + r.id)) look.unlit = await look.dim().catch(() => null); return look; };
await Promise.all(rooms.map(async r => {
  const look = await loadLook(r, wish.get(r.id) ?? r.set.chosen()).catch(() => loadLook(r, r.set.styles[0].id));
  r.room = createRoom({ id: r.id, at: r.at, sign: r.sign, scene, world, house, drawn, tracer, sharp, dark: !lamps.on('look:' + r.id) }); r.room.wear(look);
}));
await lamps.start();
// The house carries its own baked light. These two only light the figure.
const around = new THREE.HemisphereLight(0xffffff, 0xffffff, 1), key = new THREE.DirectionalLight(0xffffff, 1);
scene.add(around, key, key.target);

// A plain figure stands in for you if your model does not load.
const figure = new THREE.Group();
{
  const cloth = new THREE.MeshLambertMaterial({ color: 0xb5573a }), skin = new THREE.MeshLambertMaterial({ color: 0xe8ded2 });
  const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.2, 0.85, 6, 14), cloth); body.position.y = 0.66;
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.16, 18, 14), skin); head.position.y = 1.5;
  const nose = new THREE.Mesh(new THREE.SphereGeometry(0.04, 8, 8), cloth); nose.position.set(0, 1.49, 0.16);
  figure.add(body, head, nose); scene.add(figure);
  // Sitting: a shorter body with the legs in front. Lying: the whole figure on its back.
  const legs = new THREE.Group(), leg = (x, y, z, l, tip) => { const m = new THREE.Mesh(new THREE.CapsuleGeometry(0.085, l, 4, 10), cloth); m.position.set(x, y, z); m.rotation.x = tip; legs.add(m); };
  for (const x of [-0.1, 0.1]) { leg(x, 0.08, 0.24, 0.34, Math.PI / 2); leg(x, -0.16, 0.45, 0.3, 0); }
  figure.add(legs); figure.rotation.order = 'YXZ';
  figure.pose = p => {
    const sit = p === 'sit' || p === 'lounge'; legs.visible = sit;
    body.scale.y = sit ? 0.55 : 1; body.position.y = sit ? 0.34 : 0.66; head.position.y = sit ? 0.82 : 1.5; nose.position.y = head.position.y - 0.01;
    figure.rotation.x = p === 'lie' ? -Math.PI / 2 : 0;
  };
  figure.pose('stand'); figure.visible = false;
}
const blob = new THREE.Mesh(new THREE.CircleGeometry(0.27, 24), new THREE.MeshBasicMaterial({ color: 0, transparent: true, opacity: 0.2, depthWrite: false }));
blob.rotation.x = -Math.PI / 2; scene.add(blob);

const lens = new THREE.PerspectiveCamera(62, 1, 0.06, 150);
const player = createPlayer(world, undefined, 'you'), camera = createCamera(lens, world);
camera.yaw = player.facing + Math.PI;
camera.y = player.y;
const rest = createRest(world, player, camera, matchMedia('(prefers-reduced-motion:reduce)').matches ? 0.01 : 0.9);
const still = location.search.includes('still'), saved = still ? null : loadSpot();
function loadSpot() {
  let store; try { store = localStorage; } catch { return null; }      // some browsers refuse even to look
  const s = load(player, store); if (!s) return null;
  for (const k of ['x', 'y', 'z', 'facing']) player[k] = s[k];
  Object.assign(camera, { yaw: s.yaw, pitch: s.pitch, zoom: s.zoom, dist: s.zoom, y: s.y });
  if (s.map === false) $('map').hidden = true;
  return s;
}
let kept = '';
function keepSpot() {
  const r = v => Math.round(v * 1000) / 1000, at = rest.spot(), s = { x: r(at.x), y: r(at.y), z: r(at.z), facing: r(at.facing), yaw: r(camera.yaw), pitch: r(camera.pitch), zoom: r(at.zoom), map: !$('map').hidden }, t = JSON.stringify(s);
  if (still || t === kept || !rest.seat && player.blocked(player.x, player.z, player.y)) return; kept = t;      // not over a table, where nobody could stand when you come back
  try { save(s, localStorage); } catch { /* storage is switched off */ }
}
setInterval(keepSpot, 2000); addEventListener('pagehide', keepSpot);
document.addEventListener('visibilitychange', () => { if (document.hidden) keepSpot(); });
const input = createInput(view, camera, $('stick')), drawMap = createMap($('map'), { label: $('whois'), people: () => alive && names.mode !== 'hidden' ? life.everyone() : [], named: () => names.mode === 'names' });
// Names over the heads and faces on the plan: one key goes through the three steps.
const names = createNames({ box: $('names'), view, lens, world, player, people: () => life.everyone(), head: (id, v) => cast.list().find(p => p.id === id)?.body?.visible && beside.who !== id ? life.head(id, v) : null, off: () => photo.on || !!posing?.on || !!stage?.focus });

const trees = createTrees(forest.group.children.filter(o => o.isInstancedMesh), scene.fog);
const resize = () => { renderer.setDrawingBufferSize(innerWidth, innerHeight, quality.now.res); lens.aspect = innerWidth / innerHeight; lens.fov = lens.aspect < 1 ? 76 : 62; 
  makeRoom(); };
// With the menu open, the picture moves into the part of the screen that is still free: its width and height.
const free = () => { if (!document.body.classList.contains('menu') || photo.on) return [innerWidth, innerHeight]; return [innerWidth, $('menu').getBoundingClientRect().top - (SHOWS[menu.part] && menu.at !== 'pose' && innerHeight > 480 ? 60 : 0)]; };      // 60: the buttons for front, back and face, which are at the side on a phone on its side
// Parts of the menu about yourself, which show you from the front.
const SHOWS = { moves: true, wear: true, look: true };
function makeRoom() { const [w, h] = free(); if (w < innerWidth || h < innerHeight) lens.setViewOffset(innerWidth, innerHeight, (innerWidth - w) / 2, (innerHeight - h) / 2, innerWidth, innerHeight); else lens.clearViewOffset(); lens.updateProjectionMatrix(); }
const photo = createPhoto({ view, tip: $('tip'), changed: () => { if (photo.on) guide.close(); makeRoom(); stage?.fit(); } });
let posing = null, stage = null, cast = null, lifePage = { about: null }, entered = '';
const pull = createFrame({ lens });          // for what is changed by hand on the picture
const menu = createMenu({
  panel: $('menu'), button: $('open'), gear: $('gear'), me: () => { const p = cast?.list().find(p => p.id === cast.who); return p && { name: p.zh, pic: portrait(p) }; }, moved: () => { makeRoom(); stage?.fit(); },
  changed(on, page, part) {
    resize(); if (on) { guide.done(); guide.close(); } pull.off(); const pose = on && page === 'pose', show = on && SHOWS[part] && !pose; if (!show) stage?.open(false);
    if ((pose || show && part !== 'moves') && player.moves.stance !== 'stand') player.moves.take('stand'); posing?.open(pose); resize();
    // Your movements are for walking about too, so there the camera comes back to you as soon as you walk.
    if (show) stage?.open(true, { face: 'face', eyes: 'face', mouth: 'face', mood: 'face', hair: 'hair' }[page] ?? 'front', part === 'moves'); if (on && part === 'rooms' && entered !== part) showRoom(); entered = on ? part : ''; if (show) menu.refresh(); if (!on) view.focus({ preventScroll: true });
  },
});
addEventListener('resize', () => { quality.moved(); resize(); });
let drawnAt = 0, sound = null;
const mirrors = createMirrors({ scene, world, renderer, tracer, house, snow: forest.snow, sharp, touch: matchMedia('(pointer:coarse)').matches, trees: (...a) => trees.update(...a) });
quality.follow(level => mirrors.detail(level));
const baths = createBaths({ scene, renderer }); quality.follow(level => baths.detail(level));
const repaint = () => { mirrors.forget(); baths.forget(); };           // the house looks different now
const sky = createSky({ scene, forest, trees, wish: { time: wish.get('time'), weather: wish.get('weather') }, quick: matchMedia('(prefers-reduced-motion:reduce)').matches || still, changed: repaint, loud: v => sound?.blow(v),
  dim: k => { for (const r of rooms) r.room.daylight(k); const g = drawn.group.children.find(m => m.name === 'glass'); g.material.userData.full ??= g.material.color.clone(); g.material.color.copy(g.material.userData.full).multiplyScalar(k < 0.2 ? 0.3 : 1); } });
sky.dress(drawn.group, 'house', 'house'); sky.dress(festive.group, 'festive', 'festive'); for (const [part, group] of Object.entries(kitchen.daylit)) sky.dress(group, 'kitchen', part);
const dressRoom = r => { if (r.dressed) sky.undress(r.dressed); r.dressed = r.room.main; return sky.dress(r.dressed, `${r.at}-${r.room.look.id}`, 'own'); };
for (const r of rooms) dressRoom(r);
await sky.go(true);
quality.follow(level => { kitchen.detail(level !== 'low'); kitchen.relief(level === 'high'); });
quality.watch(now => { trees.reach(now.view); if (now.res !== drawnAt) { drawnAt = now.res; resize(); } });

const setZoom = () => { camera.zoom = camera.zoom ? 0 : 3.4; menu.refresh(); };
// The floor plan is open on a big screen and folded on a phone, until you choose.
const PLAN = 'wonderland:plan'; try { const kept = localStorage.getItem(PLAN); $('map').hidden = kept ? kept === 'folded' : matchMedia('(max-width:600px),(max-height:480px)').matches; } catch { /* storage is off */ }
const setMap = () => { $('map').hidden = !$('map').hidden; try { localStorage.setItem(PLAN, $('map').hidden ? 'folded' : 'open'); } catch { /* storage is off */ } menu.refresh(); };
const clear = createClear({ view, player, camera, busy: () => menu.isOpen || photo.on || !!posing?.on });
const goHome = () => { rest.leave(); player.moves.reset(); Object.assign(player, createPlayerStart()); camera.yaw = player.facing + Math.PI; camera.pitch = 0.18; };
sound = createSound(world); sound.blow(sky.shown.wind); const stepped = () => sound.step({ ...player, run: player.speed > 2.5 });
// Who you are. The others are at home. The change happens behind the same dark veil as a new look for a room.
const quick = matchMedia('(prefers-reduced-motion:reduce)').matches, veil = $('veil');
async function fade(change) { veil.classList.add('on'); try { await new Promise(k => setTimeout(k, quick ? 60 : 380)); change(); } finally { veil.classList.remove('on'); } }
cast = createCast({ world, player, camera, rest, scene, quality, wish: wish.get('who') ?? (still ? 'wander' : null), fade, stepped, changed: () => menu.refresh() });
const portrait = p => p.load ? new URL('./guest/guest.svg', import.meta.url).href : new URL(`./wardrobe/pictures/${p.id}-${{ wander: 'jacket', lotus: 'uniform', daisy: 'hoodie', metachan: 'dress', lumo: 'own' }[p.id]}.webp`, import.meta.url).href;
menu.add({ tab: 'walk', kind: 'pictures', tall: true, zh: '你是', bare: true, options: () => cast.list().map(p => ({ id: p.id, zh: p.zh, own: true, pic: portrait(p) })), get: () => cast.who, set: async id => { await cast.play(id); } });
const pickWho = () => { if (menu.isOpen && menu.at === 'walk') return menu.open(false); menu.show('walk'); menu.open(true); };
$('eye').addEventListener('click', () => { setZoom(); view.focus(); }); $('photo').addEventListener('click', () => photo.set(true)); $('plan').addEventListener('click', () => { setMap(); view.focus(); });
const pickPose = () => { if (posing.on) return menu.open(false); menu.show('pose'); menu.open(true); };
// Models that players bring themselves. The rows come right under the names.
let lastWho = wish.get('who'); try { lastWho ??= localStorage.getItem('wonderland:who'); } catch { /* storage is off */ }
const guestsReady = addGuests({ cast, menu, world, camera, rest, calm: quick ? 0.3 : 1, asked: still ? null : lastWho, touch: matchMedia('(pointer:coarse)').matches }).catch(e => console.warn('No uploads:', e));
menu.add({ tab: 'general', kind: 'pick', zh: '語言', options: Object.entries(LANGUAGES).map(([id, l]) => [id, l.name, true]), get: () => language.now, set: language.choose });
menu.add({ tab: 'general', kind: 'pick', zh: '視角', options: [[false, '跟在後面'], [true, '第一人稱']], get: () => !camera.zoom, set: setZoom });
menu.add({ tab: 'general', kind: 'switch', zh: '平面圖', get: () => !$('map').hidden, set: setMap });
menu.add({ tab: 'general', kind: 'pick', zh: '角色名字', options: NAMES, get: () => names.mode, set: m => names.choose(m) });
menu.add({ tab: 'general', kind: 'text', get: () => ({ names: '平面圖和頭上都有名字。', icons: '平面圖上是小圓臉，走近或滑鼠指到時頭上才出現名字。', hidden: '平面圖和頭上都不顯示。' })[names.mode] });
menu.add({ tab: 'general', kind: 'pick', zh: '畫面上的按鈕', options: WAYS, get: () => clear.mode, set: clear.choose });
menu.add({ tab: 'general', kind: 'text', get: () => ({ auto: '走動或轉視角時藏起來，停下來或點一下畫面就回來。', always: '走動時也留在畫面上。', hidden: '點一下畫面才出現幾秒。坐下、開關燈這類按鈕還是會出現。' })[clear.mode] });
menu.add({ tab: 'general', kind: 'button', zh: '回客廳', run: goHome });
const guide = addGuide({ menu, hint: $('help'), sheet: $('keys'), who: () => cast.who, free: () => !menu.isOpen && !photo.on });
addEventListener('keydown', e => { if (!e.repeat && !e.ctrlKey && !e.metaKey) { if (e.target.type === 'text') return; if (e.code === 'KeyH') return photo.toggle(); if (photo.on && /^Key[PC]$/.test(e.code)) photo.set(false); if (e.code === 'KeyP') pickPose(); if (e.code === 'KeyC') pickWho(); if (posing.on) return; if (MOVES[e.code] && !(e.code === 'Space' && e.target.closest?.('button,input'))) move(MOVES[e.code]); if (e.code === 'KeyV') setZoom(); if (e.code === 'KeyM') setMap(); if (e.code === 'KeyN') nextNames(); if (e.code === 'KeyF') sitOrStand(); if (e.code === 'KeyE') useThing(); } });

// Jumping, crouching and lying down, by key or by the round buttons on a touch screen. From a seat they all get you up.
const MOVES = { Space: 'jump', KeyX: 'crouch', KeyZ: 'prone' }, moveButtons = Object.fromEntries(Object.values(MOVES).map(n => [n, $(n)]));
function move(what) { if (input.still) return; input.used = true; if (rest.seat) sitOrStand(); else if (player.flight) { if (what === 'prone') player.flight.lie(); } else if (what === 'jump') player.moves.jump(); else player.moves.take(what); }
let tapped = false;                                               // the jump has begun when the finger came down
for (const n in moveButtons) moveButtons[n].addEventListener('click', e => { if (n !== 'jump' || !e.detail || !tapped) move(n); tapped = false; view.focus(); });
// Held, the first one jumps higher. Lumo goes up and down for as long as the first two are held.
for (const [n, way] of [['jump', 1], ['crouch', -1]]) { const b = moveButtons[n], off = () => { input.held = 0; }; b.addEventListener('pointerdown', e => { if (way > 0) { tapped = true; move(n); } else if (!player.flight) return; if (rest.seat) return; try { b.setPointerCapture(e.pointerId); } catch { /* gone already */ } input.held = way; }); for (const k of ['pointerup', 'pointercancel', 'lostpointercapture']) b.addEventListener(k, off); b.addEventListener('contextmenu', e => e.preventDefault()); }
let flies = null;
function nameMoves() {
  if (flies === !!player.flight) return; flies = !!player.flight; if (flies && !still) guide.tip('按住空白鍵升高，按住 X 下降，到了地面就用走的', '按住右邊的向上、向下按鈕升降，到了地面就用走的');
  for (const [n, zh, up, pic] of [['jump', '跳', '升高', 'jump'], ['crouch', '蹲下', '下降', 'sink']]) { say(moveButtons[n], player.flight ? up : zh, 'aria-label'); moveButtons[n].querySelector('svg')?.replaceWith(icon(player.flight ? pic : n)); }
}

// Sitting down and getting up, by key or by the button that appears near a seat.
const sitButton = $('rest');
let rolled = false;
function sitOrStand(s) { if (rest.seat ? rest.stand() : rest.sit(s)) sound.sit(); if (rest.seat?.pad && !rest.up && !rolled) { rolled = true; guide.tip('按 WASD 或方向鍵滾來滾去', '左手拖曳就能滾來滾去'); } }
sitButton.addEventListener('click', () => { sitOrStand(); view.focus(); });
let offered = ''; const lying = s => s.pose === 'lie' || s.lean > 55;
function offer() {
  const s = rest.seat ?? rest.near, text = !s ? '' : rest.seat ? (rest.share === 1 ? t('起身') : '') : t(lying(s) ? '躺下' : s.pose === 'lounge' ? '半躺' : '坐下');
  if (text === offered) return; offered = text; sitButton.hidden = !text; if (text) { sitButton.firstElementChild.textContent = text; prompts.pic('rest', rest.seat ? 'jump' : lying(s) ? 'prone' : 'seat'); }
}

// A room changes from the menu.
const swapButton = $('swap'); let turning = false, swapText = '';
// The seat has to be in front of you, or right beside you, before its button says more than its key.
const ahead = s => { const dx = s.at[0] - player.x, dz = s.at[1] - player.z, d = Math.hypot(dx, dz); return d < 0.5 || (dx * Math.sin(player.facing) + dz * Math.cos(player.facing)) / d > 0; };
const prompts = createPrompts({ box: $('acts'), player, ways: () => clear.mode, faces: id => id !== 'rest' || !!rest.seat || !rest.near || !!rest.near.pad || ahead(rest.near) });
const inside = r => roomAt(player.x, player.y + 0.5, player.z).id === r.id;
function goTo(r) { const { at: [x, y, z], facing } = r.set.DOORWAY; rest.leave(); player.moves.reset(); Object.assign(player, { x, y, z, facing, vx: 0, vz: 0, vy: 0 }); camera.yaw = facing + Math.PI; camera.pitch = 0.12; }
// The rooms open at the one you are in.
function showRoom() { const r = rooms.find(inside); if (r) menu.show('room-' + r.id); }
async function changeRoom(r, id) {
  if (turning || id === r.room.look.id) return; turning = true;
  try {
    if (inside(r)) veil.classList.add('on');
    const [look] = await Promise.all([loadLook(r, id), new Promise(k => setTimeout(k, quick ? 60 : veil.classList.contains('on') ? 380 : 0))]);
    if (inside(r)) rest.leave();                                     // the seat may be gone in the next look
    r.room.wear(look); r.room.daylight(sky.shown.dim); dressRoom(r); if (r.id === 'lotus') home?.settle(look); if (r.id === 'reserved') metachanHome?.settle(look); if (r.id === 'game') lumo?.mind.learn(); life.changed(); r.set.choose(id); if (inside(r) && player.blocked(player.x, player.z, player.y)) goTo(r);
  } finally { veil.classList.remove('on'); turning = false; swapText = ''; menu.refresh(); }
}
// One key and one button for whatever is within reach: the fridge, the closet, the television or a lamp.
const byFridge = () => !rest.seat && fridge.inReach(player);
const byLamp = () => rest.seat || Math.abs(player.vy) > 0.5 ? null : lamps.near(player);
const byBath = () => Math.abs(player.vy) > 0.5 || !!rest.seat && rest.share < 1 ? null : baths.near(player, rest.seat);
const byClothes = () => !rest.seat && byCloset(player);
// The television of the lounge, from the seats before it or standing at it.
const tvLook = () => { const { look } = rooms.find(r => r.id === 'game').room; return look?.TV ? look : null; };
const byTv = () => !!tvLook() && (rest.seat ? !!rest.seat.tv && !rest.up : player.y < 0.5 && player.x > 3.9 && player.x < 5 && player.z < 3.4);
function useThing() { if (byTv()) { tv.next(); menu.refresh(); } else if (byFridge()) fridge.toggle(); else if (byClothes()) { wardrobe.open(); } else if (byBath()) baths.toggle(byBath()); else { const l = byLamp(); if (l) lamps.set(l.s, !lamps.on(l.s)); } }
swapButton.addEventListener('click', () => { useThing(); view.focus(); });
function offerSwap() {
  if (turning) return; const l = byLamp(), [text, pic] = byTv() ? [t('換節目'), 'tv'] : byFridge() ? [t(fridge.open ? '關上冰箱' : '打開冰箱'), 'fridge'] : byClothes() ? [t('打開衣櫃'), 'hanger'] : byBath() ? [t(byBath().want ? '把水放掉' : '放水'), 'water'] : l ? [t(lamps.on(l.s) ? '關燈' : '開燈'), 'lamp'] : [''];
  if (text === swapText) return; swapText = text; swapButton.hidden = !text; if (text) { swapButton.firstElementChild.textContent = text; prompts.pic('swap', pic); }
}
menu.page('rooms', 'sky', '時間和天氣'); for (const r of rooms) menu.page('rooms', 'room-' + r.id, r.short ?? r.zh); menu.page('rooms', 'light', '燈和裝飾');
menu.add({ tab: 'sky', kind: 'pick', zh: '時間', options: [...Object.entries(TIMES).map(([id, v]) => [id, v.zh]), ['clock', '跟著時鐘']], get: () => sky.now.time, set: time => sky.choose({ time }) });
menu.add({ tab: 'sky', kind: 'pick', zh: '天氣', options: Object.entries(WEATHERS).map(([id, v]) => [id, v.zh]), get: () => sky.now.weather, set: weather => sky.choose({ weather }) });
menu.add({ tab: 'light', kind: 'button', zh: '全部開燈', when: () => lamps.anyOff, run: () => lamps.all() });
menu.add({ tab: 'light', kind: 'button', zh: '全部關燈', when: () => lamps.anyOn, run: () => lamps.all(false) });
menu.add({ tab: 'light', kind: 'pick', zh: '裝飾', options: decors.map(d => [d.id, d.zh]), get: () => festive.now, set: id => { festive.set(id); mirrors.forget(); } });
for (const r of rooms) menu.add({ tab: 'room-' + r.id, kind: 'pictures', bare: true, zh: r.zh, options: r.set.styles.map(s => ({ ...s, pic: r.set.picture(s.id) })), get: () => r.room.look.id, set: id => changeRoom(r, id), go: () => goTo(r) });
const tvPage = addTv({ menu, tv, modes: TV_MODES, here: () => !!tvLook() });

const settings = addSettings({ menu, quality, sound, size: () => [view.width, view.height], bright: createBright(view) });
function createPlayerStart() { const { x, y, z, facing } = createPlayer(world); return { x, y, z, facing, vx: 0, vz: 0, vy: 0 }; }

// What light falls on the walker: every lamp that can see them.
const feel = { sum: new THREE.Color(), dir: new THREE.Vector3(0, 1, 0) };
let wait = 0;
function feelLight(dt) {
  if ((wait -= dt) > 0 && !still) return; wait = 0.12;
  const p = [player.x, player.y + 1.1, player.z], sum = new THREE.Color(0.05, 0.05, 0.06), dir = new THREE.Vector3(0, 0.05, 0), out = roomAt(...p).id === 'forest' || roomAt(...p).id === 'petyard';
  if (out) sum.setRGB(0.22, 0.3, 0.46);
  for (const [l, c] of [...sources.map(l => [l, l.c]), [flame, FIRE]]) {
    const e = tracer.lamp(p, null, l); if (!e) continue;
    sum.r += e * c[0]; sum.g += e * c[1]; sum.b += e * c[2]; dir.add(new THREE.Vector3(l.x - p[0], l.y - p[1], l.z - p[2]).normalize().multiplyScalar(e));
  }
  feelSky(tracer, p, sum, dir);
  const k = still ? 1 : 0.35; feel.sum.lerp(sum, k); feel.dir.lerp(dir.normalize(), k);
  around.color.copy(feel.sum); around.groundColor.copy(feel.sum).multiplyScalar(0.45); around.intensity = 2.4;
  key.color.copy(feel.sum); key.intensity = 2.2; key.target.position.set(...p); key.position.copy(feel.dir).multiplyScalar(4).add(key.target.position);
}

const daisysPlace = keepDaisysPlace(world), wandersPlace = keepWandersPlace(world);
const npc = id => cast.who !== id;                                    // at home, because you are someone else
// Who has to be there when the house opens: you, and those you could see from where you start. The others come one after the other once it is open, so you get in sooner.
const first = { wander: player.y < 1.9, daisy: player.y < 1.9, lotus: player.y > 1.9, metachan: player.y > 1.9 }; let open, turnOf = new Promise(k => { open = k; }); const settled = {}, hidden = new Set();
const me = lastWho === 'lumo' || lastWho in first ? lastWho : 'wander', soon = id => still || first[id] || id === me, coming = (id, come) => { if (soon(id)) return come(); hidden.add(id); const p = Promise.race([turnOf, crawling]).then(() => { holdSoak(); return come(); }); turnOf = new Promise(k => { settled[id] = k; }); return p; };
let lumo = null;
const lumoReady = coming('lumo', () => createVisit(scene, lens, tracer, world, [daisysPlace.block, wandersPlace.block])).then(l => { lumo = l; quality.follow(level => l.detail(level)); return l; });

// Lotus lives in her room. She has a place in each of its looks.
let home = null;
const homeReady = coming('lotus', () => createHome({ scene, lens, tracer, world, stepped, calm: quick ? 0.3 : 1, look: lookOf('lotus') })).then(h => { home = h; h.settle(rooms.find(r => r.id === 'lotus').room.look); quality.follow(level => h.detail(level)); menu.refresh(); return h; });
menu.add({ tab: 'home', kind: 'pick', order: -1, zh: '現在', when: () => npc('lotus') && lifePage.about === 'lotus', options: [[true, '坐著'], [false, '站著']], get: () => home?.seated ?? true, set: v => home?.seat(v) });

// Metachan lives in hers. Opening her wings makes her stand up first.
let metachanHome = null;
const metachanReady = coming('metachan', () => createMetachanHome({ scene, lens, tracer, world, player, stepped, calm: quick ? 0.3 : 1, look: lookOf('metachan') })).then(h => { metachanHome = h; h.settle(rooms.find(r => r.id === 'reserved').room.look); quality.follow(level => h.detail(level)); menu.refresh(); return h; });
menu.add({ tab: 'home', kind: 'pick', order: -1, zh: '現在', when: () => npc('metachan') && lifePage.about === 'metachan', options: [[true, '坐著'], [false, '站著']], get: () => metachanHome?.seated ?? true, set: v => { metachanHome?.seat(v); menu.refresh(); } });
menu.add({ tab: 'home', kind: 'pick', order: -1, zh: '翅膀', when: () => npc('metachan') && lifePage.about === 'metachan', options: [[false, '收起'], [true, '張開']], get: () => metachanHome?.open ?? false, set: v => { metachanHome?.wings(v); menu.refresh(); } });

// Daisy has her place on the sofa by the fire.
let daisyHome = null;
const daisyReady = coming('daisy', () => createDaisyHome({ scene, lens, tracer, world, stepped, calm: quick ? 0.3 : 1, look: lookOf('daisy') })).then(h => { daisyHome = h; quality.follow(level => h.detail(level)); menu.refresh(); return h; });
menu.add({ tab: 'home', kind: 'pick', order: -1, zh: '現在', when: () => npc('daisy') && lifePage.about === 'daisy', options: [[true, '坐著'], [false, '站著']], get: () => daisyHome?.seated ?? true, set: v => daisyHome?.seat(v) });

// Wander, while you are someone else, has the sofa across from Daisy.
let wanderHome = null;
const wanderReady = coming('wander', () => createWanderHome({ scene, lens, tracer, world, place: wandersPlace, stepped, calm: quick ? 0 : 1, look: lookOf('wander') })).then(h => { wanderHome = h; quality.follow(level => h.detail(level)); return h; });
menu.add({ tab: 'home', kind: 'pick', order: -1, zh: '現在', when: () => npc('wander') && lifePage.about === 'wander', options: [[true, '坐著'], [false, '站著']], get: () => wanderHome?.seated ?? true, set: v => wanderHome?.seat(v) });

// eye: how high the eyes are in metres, a little under the real ones, as the camera has always been for Wander.
cast.add({ id: 'wander', zh: 'Wander', eye: 1.5, home: wanderReady, place: wandersPlace });
cast.add({ id: 'lotus', zh: 'Lotus', eye: 1.44, home: homeReady });
cast.add({ id: 'daisy', zh: 'Daisy', eye: 1.48, home: daisyReady, place: daisysPlace });
cast.add({ id: 'metachan', zh: 'Metachan', eye: 1.6, home: metachanReady });
cast.add({ id: 'lumo', zh: 'Lumo', eye: 1.2, up: 0.45, flies: true, home: lumoReady });
cast.settle();
// One closet for everyone. Lotus's home remembers her clothes itself, because it needs them before she is there.
const everyone = [['wander', 'Wander', wanderReady], ['lotus', 'Lotus', homeReady, true], ['daisy', 'Daisy', daisyReady], ['metachan', 'Metachan', metachanReady], ['lumo', 'Lumo', lumoReady]];
// Turns the picture to where a change shows, and holds it there while the creator is open.
stage = createStage({ world, player, camera, rest, lens, cast, input, free, quick, view });
const maker = addMaker({ menu, cast, people: everyone, stage, frame: pull });
const wardrobe = addCloset({ menu, who: () => cast.who, chosen: maker.wearing, people: everyone, frame: pull });

// What the others do all day, and what you can do with them. ?still keeps them where they are.
// Whoever is still out of sight has no home yet for the others.
const residents = [{ id: 'wander', zh: 'Wander', home: () => wanderHome, place: wandersPlace }, { id: 'lotus', zh: 'Lotus', home: () => home }, { id: 'daisy', zh: 'Daisy', home: () => daisyHome, place: daisysPlace }, { id: 'metachan', zh: 'Metachan', home: () => metachanHome }].map(r => ({ ...r, home: () => hidden.has(r.id) ? null : r.home() }));
const motions = () => window.wonderland?.motions ?? null, habits = createHabits({ first: quick ? 'calm' : 'own' });
const life = createLife({ world, player, rest, cast, people: residents, lumo: () => npc('lumo') && !hidden.has('lumo') ? lumo : null, habits, lens, motions, screen: () => { const look = tv.on && tvLook(); return look ? { mode: tv.mode, at: look.TV.at } : null; }, release: id => window.wonderland.pose?.release(id), calm: quick ? 0.5 : 1 }); let alive = !still; cast.house = { take: id => alive ? life.take(id) : null, stay: (id, was) => alive && life.stay(id, was) };
addFaces({ menu, face: () => cast.now?.here?.him?.face ?? null, posing: () => !!posing?.on });
const capture = addLive({ menu, who: () => cast.now?.here ?? null, player, camera, rest });
function nextNames() { const to = t(names.next()); menu.refresh(); guide.tip(t('角色名字：{what}', { what: to }), t('角色名字：{what}', { what: to })); }
lifePage = addLife({ menu, life, people: everyone.map(([id, name]) => [id, name]), who: () => cast.who, focus: () => view.focus(), posing: () => !!posing?.on });

// Posing by hand, and motions made of poses. here: who can be posed now: you, and whoever is close by. A pose ends when spot changes.
const figures = { wander: () => wanderHome?.him.motion, lotus: () => home?.her.motion, daisy: () => daisyHome?.her.motion, metachan: () => metachanHome?.her.motion, lumo: () => lumo?.move }, homes = { wander: () => wanderHome, lotus: () => home, daisy: () => daisyHome, metachan: () => metachanHome };
const here = () => cast.list().flatMap(p => {
  const you = p.id === cast.who, motion = figures[p.id] ? figures[p.id]() : you ? p.here?.figure?.motion : null; if (!motion) return [];
  if (you) return [{ id: p.id, zh: p.zh, own: !!p.load, motion, you, seated: !!rest.seat, spot: rest.seat && !rest.up ? rest.seat : player.speed > 0.3 || player.moves.air || Math.abs(player.vy) > 0.1 ? 'walks' : player.moves.stance }];
  const at = motion.rig?.group.position, seated = life.seated(p.id) ?? !!homes[p.id]?.()?.seated; return at && Math.hypot(at.x - player.x, at.z - player.z) < 7 && Math.abs(at.y - player.y) < 1.8 ? [{ id: p.id, zh: p.zh, motion, seated, spot: 'home' + seated }] : [];
});
// Pointing at things (point.js). What is in reach is listed here with what a click does; anything new joins with point.add().
const tapOf = b => { const { at: [x, z] } = spoutOf(b.f); return [x, b.y + b.f.h + 0.08, z]; };
// What can be lit up: everything in the scene but the people and what is outdoors.
const hint = createHint({ scene, roots: () => { const not = new Set([figure, blob, forest.group, ...cast.list().map(p => p.body)]); return scene.children.filter(o => !not.has(o)); } });
const point = createPoint({ view, lens, world, label: $('aim'), hint, free: () => !turning && !menu.isOpen && !photo.on && !posing?.on && $('keys').hidden });
const onFeet = () => !rest.seat && !player.moves.air && !player.moves.prone;
point.add(() => onFeet() ? seatsNear(world, player).map(s => ({ id: s, zh: lying(s) ? '躺下' : s.pose === 'lounge' ? '半躺' : '坐下', box: seatBox(s), seat: s, ...s.pad && { top: FLOOR_Y[s.f] + s.h, spot: (x, z) => lieOn(s, { x, z }) }, use: sitOrStand })) : []);
point.add(() => lampsNear(player, rooms).map(({ s, box }, i) => ({ id: s + i, zh: lamps.on(s) ? '關燈' : '開燈', box, use: () => lamps.set(s, !lamps.on(s)) })));
point.add(() => rooms.filter(inside).flatMap(r => r.room.tiles.filter(q => q.id !== r.room.look.id && within(player, q.at)).map(q => ({ id: r.id + q.id, zh: r.set.styles.find(s => s.id === q.id).zh, box: box(q.at, q.w, q.h, 0.04), flat: true, use: () => changeRoom(r, q.id) }))));
point.add(() => { const s = tvLook()?.TV; return s && inside(rooms.find(r => r.id === 'game')) && within(player, s.at, FAR.tv) ? [{ id: 'tv', zh: '換節目', box: [s.at[0] - 0.06, s.at[1] - s.h / 2, s.at[2] - s.w / 2, s.at[0] + 0.06, s.at[1] + s.h / 2, s.at[2] + s.w / 2], use: () => { tv.next(); menu.refresh(); } }] : []; });
point.add(() => !rest.seat && fridge.inReach(player) ? [{ id: 'fridge', zh: fridge.open ? '關上冰箱' : '打開冰箱', box: fridge.box, use: () => fridge.toggle() }] : []);
point.add(() => { const mine = byBath(); return baths.list.filter(b => b === mine || !rest.seat && Math.abs(player.y - b.y) < 0.3 && within(player, tapOf(b), FAR.lie)).map(b => ({ id: 'tap:' + b.id, zh: b.want ? '把水放掉' : '放水', box: box(tapOf(b), 0.12, 0.14), use: () => baths.toggle(b) })); });
point.add(() => byClothes() ? [{ id: 'closet', zh: '打開衣櫃', box: [12.5, 3, 5.5, 12.68, 5.1, 7.25], use: useThing }] : []);
point.add(() => life.around().map(q => ({ id: 'who:' + q.id, zh: '互動', word: true, box: q.box, use: () => { if (beside.who === q.id) beside.open(null); else if (life.pick(q.id)) { lifePage.update(); beside.open(q.id); } } })));
const beside = createBeside({ box: $('beside'), row: $('meet'), button: $('greet'), lens, near: () => life.holding ?? life.near, head: (id, v) => life.head(id, v), pic: name => prompts.pic('greet', name), focus: () => view.focus() });
// A tap on nothing shuts the small menu, and lets go of who was picked.
point.taps.push(it => { if (!String(it?.id).startsWith('who:')) { beside.open(null); life.pick(null); } });
posing = addPosing({ menu, view, lens, camera, input, world, people: here, who: () => cast.who });
const drawnActs = addFigures({ menu, life, posing: posing.wearer, library: posing.library });
menu.add({ place: 'stage', on: (page, part) => SHOWS[part] && page !== 'pose', kind: 'pick', zh: '看哪裏', options: [['front', '正面'], ['back', '背面'], ['face', '臉']], get: () => stage.on ? stage.what : null, set: what => stage.open(true, what, menu.part === 'moves') });

const veiled = createVeil(thin.value);
let facing = 0, time = 0, last = 0, walked = 0, place = '', painting = true;
function step(dt) {
  const go = input.read(dt);
  const seated = rest.update(dt, Math.hypot(go.x, go.z) > 0.2, go);
  player.moves.held = go.rise > 0; if (player.flight) player.flight.rise = go.rise ?? 0;
  if (!seated) player.update(dt, go.x, go.z, go.run, life.pace(go.run));
  // Through your own eyes and in front of a mirror, your body turns with your look, so that you face yourself.
  if (!seated && glass.on && !camera.dist && !posing.on) { const to = camera.yaw + Math.PI; facing += Math.atan2(Math.sin(to - facing), Math.cos(to - facing)) * (1 - Math.exp(-dt * 8)); player.facing = facing; } else facing = player.facing;
  posing.step(dt); if (stage.on) { stage.step(dt); if (!stage.on) menu.refresh(); } camera.update(dt, posing.focus ?? stage.focus ?? player); veiled(dt, [hanging, ...rooms.map(r => r.room.look.lamps)], lens.position, player, camera.eye, camera.dist < 0.75 || !!stage.focus || !!posing.focus); mirrors.aim(dt, lens);
  walked += player.speed * dt;
  figure.position.set(player.x, camera.y + Math.abs(Math.sin(walked * 3.2)) * 0.035 * Math.min(1, player.speed), player.z);
  const pose = seated && rest.share > 0.5 ? rest.seat.pose : 'stand'; figure.pose(pose);
  if (pose === 'sit' || pose === 'lounge') figure.position.y += rest.seat.h;
  if (pose === 'lie') { figure.position.y += rest.seat.h + 0.22; figure.position.x += Math.sin(player.facing) * 1.5; figure.position.z += Math.cos(player.facing) * 1.5; }   // the head stays on the pillow
  figure.rotation.y = player.facing;
  const seen = camera.dist > (stage.focus ? 0.3 : 0.75), shown = seen || glass.on; figure.visible = !!cast.now.lost && seen;
  blob.position.set(player.x, (player.flight ? player.flight.under : player.moves.air ? player.floorAt(player.x, player.z, player.y) : player.y) + 0.03, player.z); blob.scale.set(1 + 0.2 * player.moves.prone, 1 + 1.9 * player.moves.prone, 1); blob.rotation.z = player.facing; blob.visible = seen && !seated; flat = !seated;
  const r = roomAt(player.x, player.y, player.z);
  if (r.id + language.now !== place) {
    place = r.id + language.now; $('zh').textContent = roomName(r); $('en').textContent = roomName(r) === r.en ? '' : r.en;
    $('floor').textContent = r.id === 'forest' || r.id === 'petyard' ? t('戶外') : t(player.y > 1.9 ? '二樓' : '一樓');
  }
  time += dt; feelLight(dt); const eyes = rest.seat ? rest.seat.h + 0.72 * camera.up : camera.eye * (1 - camera.low) + (player.flight?.over ?? 0);
  if (npc('lumo')) lumo?.update(dt, player, camera, !!rest.seat);
  if (alive) life.update(dt, { eyes }); capture.step(dt);
  if (npc('lotus')) home?.update(dt, player, camera, life.watch('lotus')); if (npc('metachan')) metachanHome?.update(dt, camera, life.watch('metachan'));
  if (npc('daisy')) daisyHome?.update(dt, player, eyes, life.watch('daisy')); if (npc('wander')) wanderHome?.update(dt, player, eyes, life.watch('wander'));
  cast.update(dt, { who: life.eyes, seen: shown, felt: feel, eye: seen || !glass.on ? lens.position : glass.eye.position });
  if (alive) life.after(dt);
  self = cast.now.lost ? figure : cast.now.body; own = seen; if (self && !seen) self.visible = false;
  clock.flicker.value = 0.92 + 0.1 * Math.sin(time * 9.1) * Math.sin(time * 5.3) + 0.06 * Math.sin(time * 17.7);
  flames.time.value = time; forest.snow.time.value = time; sky.update(dt, !(lens.position.x > 0 && lens.position.x < 18 && lens.position.z > 0 && lens.position.z < 12)); forest.snow.eye.value.copy(lens.position); forest.snow.px.value = innerHeight * renderer.getPixelRatio(); forest.sky.position.copy(lens.position);
  if (input.used) guide.done();
  clear.step(dt); offer(); lifePage.update(); drawnActs.step(); beside.step(!menu.isOpen && !photo.on && !posing.on); offerSwap(); prompts.step(dt); for (const n of ['crouch', 'prone']) moveButtons[n].setAttribute('aria-pressed', player.flight ? n === 'prone' && player.flight.lying : player.moves.stance === n); nameMoves(); $('eye').setAttribute('aria-pressed', !camera.zoom); for (const r of rooms) r.room.update(quick ? 0 : time, r.id !== 'game' || player.y < 1.9 && player.x < 11); fridge.update(dt, player, quick); tv.update({ here: !!tvLook(), far: player.y > 1.9 ? Infinity : Math.hypot(player.x - 4.9, player.z - 1.5), sound: sound.set.on }); sound.water(baths.update(dt, player, rest, renderer.domElement.height)); sound.update(dt, { x: player.x, y: player.y, z: player.z, eye: camera.y + camera.eye, yaw: camera.yaw, walked: cast.now.lost ? walked : 0, speed: player.speed });
  drawMap(player); trees.update(lens, glass); lens.updateMatrixWorld(); if (alive) names.step(dt); point.step(dt); pull.update(); posing.draw();
}
// The mirror's picture first, then the screen's. In first person you see yourself in the mirror only.
let self = null, own = true, flat = false;
const gone = []; const empty = on => { if (on) { for (const o of [figure, blob, ...cast.list().map(p => p.body)]) if (o?.visible) { o.visible = false; gone.push(o); } } else for (const o of gone.splice(0)) o.visible = true; };
const unseen = createUnseen({ world, bodies: () => cast.list().map(p => p.body) });
const picture = (lens, draw, behind) => { unseen.hide(lens, behind); try { draw(); } finally { unseen.back(); } };
function draw() {
  mirrors.photograph(lens, empty); baths.photograph(empty, side => trees.update(side), () => trees.update(lens, glass));
  scene.updateMatrixWorld(); scene.matrixWorldAutoUpdate = false;      // once for both pictures
  if (glass.on) { if (self && !own) { self.visible = true; blob.visible = flat; } picture(glass.eye, () => mirrors.draw(lens), false); if (self && !own) self.visible = blob.visible = false; }
  hint.group.visible = true; picture(lens, () => renderer.render(scene, lens)); hint.group.visible = false; scene.matrixWorldAutoUpdate = true;
}
function frame(now) {
  requestAnimationFrame(frame);
  if (!quality.due(now)) return;
  const raw = (now - last) / 1000; last = now; pace(raw * 1000);
  const dt = Math.min(0.1, Math.max(0, raw));
  quality.frame(raw, painting, clear.moving); settings.frame(raw);                // painting says nothing about the speed
  step(dt); draw();
  painting = keepPainting(breathe);
}
// ?still lets a test place the walker and draw single frames.
window.wonderland = { sky, capture, unseen, baths, point, hint, beside, tv, tvPage, lamps, festive, life, input, live: on => { alive = on; }, guestsReady, daisyReady, daisy: () => daisyHome, homeReady, home: () => home, metachanReady, metachan: () => metachanHome, rooms, changeRoom, kitchen, fridge, useThing, lens, figure, cast, wanderReady, wander: () => wanderHome, blob, renderer, lumoReady, lumo: () => lumo, player, camera, rest, sound, quality, menu, stage, photo, clear, names, prompts, wardrobe, maker, pull, posing, pose: { release: id => posing.studio.release(id) }, motions: posing.library.motions, step, draw, mirrors, glass, info: renderer.info };
const bodies = { wander: () => wanderHome?.him, lotus: () => home?.her, daisy: () => daisyHome?.her, metachan: () => metachanHome?.her, lumo: () => lumo };
if (still) while (paintNext());
else {
  everyone.forEach(([id, , ready], i) => { if (!soon(id)) bringIn({ renderer, scene, lens }, ready, wardrobe.dressed[i], bodies[id]).catch(e => console.warn(`${id} is late:`, e)).then(() => { hidden.delete(id); settled[id](); }); });
  try {
    await getReady({ renderer, scene, lens, people: [...wardrobe.dressed.filter((_, i) => soon(everyone[i][0])), guestsReady], progress: share => $('loading').style.setProperty('--done', share) });
  } catch (e) { console.warn('Not everything was ready:', e); }       // it gets ready as it comes into view
  await new Promise(k => requestAnimationFrame(t => { last = t; frame(t); k(); }));
}
$('loading').remove();
view.focus(); gently(); open();
if (!still) news();
// The light of single lamps comes once all is quiet, so that the first switch is at once.
if (!still) setTimeout(() => (globalThis.requestIdleCallback ?? setTimeout)(() => lamps.load().catch(() => {})), 3000);
