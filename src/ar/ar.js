// 在你的房間裡看角色：用手機鏡頭找到地板，讓一位角色照真實身高站在上面。
// One character in your own room, seen through a phone, without the house. The app around this page (apps/ar) shows what the camera sees; this page lies over it and draws the character alone.
//
// The app calls arFrame(facts) for every picture of the camera, and waits with that picture until this page has drawn for it. facts, in metres and in the phone's own idea of the room:
//   sure, why     does the phone know where it is, and if not, why
//   me, lens      where the camera is and how it sees, as matrices
//   floor         the floor in the middle of the screen, if there is one
//   planes        how many level planes the phone knows
//   at, puts      the spot that was tapped, which the phone corrects while it learns the room, and how many taps there have been
//   now, cut, wide, far, late  how far away things are, for behind.js, once somebody stands there and phone.deep(true) has asked for it
//   hand          your own hand, for hand.js, once phone.hands(true) has asked for it
//   light         the light in the room: red, green, blue, and how much
// arSays(what, why) tells how the start goes. The page asks with phone.start(), phone.put() and phone.stop(), and switches the phone's lamp with phone.shine(on) where phone.torch() says that there is one.
//
// The character always stands at 0, 0, 0 and faces +z. Putting them somewhere moves the scene, not the character.
import * as THREE from 'three';
import { person } from '../people/all.js';
import { lean } from '../around.js';
import { createGrounded } from '../grounded.js';
import { createBehind } from './behind.js';
import { createHand } from './hand.js';
import { createTouched } from '../life/touched.js';
import { clamp } from '../maths.js';
import { t, say } from '../words.js';

// 可以改：WHO 是誰站在你的房間裡（wander、lotus、daisy、metachan）。網址後面加 ?who=lotus 也可以；手機程式裡只有 Daisy，見 apps/ar/build.sh。
const WHO = 'daisy';
// 可以改：BRIGHT 是角色多亮；SUN 是光從哪裏來（右、上、前），數字越大，亮暗差越多。
const BRIGHT = 0.9, SUN = [-0.25, 0.3, 0.5];
// 可以改：房間的燈影響角色多少。DARK 是最暗剩多少，LIGHT 是最亮到多少。
const DARK = 0.5, LIGHT = 1.1;
// 可以改：房間比這個暗，才出現手電筒的按鈕（0.47 是普通的房間）。
const GLOOM = 0.3;
const SLOW = 8;      // seconds without a floor before another hint
const SURE = 1;      // seconds that something has to be wrong before the page says so
const HOLD = 0.7;    // seconds that the ring and the character stay when the phone loses the room: it often finds it again at once, and they would flicker

const $ = id => document.getElementById(id), phone = globalThis.phone, one = person(new URLSearchParams(location.search).get('who') ?? WHO) ?? person(WHO), who = one.zh;
const tell = (zh, values) => { $('say').textContent = zh ? t(zh, values) : ''; };
say($('move'), '換位置'); say($('out'), '離開'); say($('google'), '找地板用的是 Google Play Services for AR（ARCore），由 Google 提供，適用 Google 隱私權政策。這個程式不會把鏡頭畫面傳出去。'); $('go').textContent = t('在我的房間裡看 {who}', { who });

const renderer = new THREE.WebGLRenderer({ canvas: $('c'), alpha: true, antialias: true }), scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(32, 1, 0.05, 40);
renderer.setPixelRatio(Math.min(devicePixelRatio, 2)); renderer.setClearColor(0, 0);
const ring = new THREE.Mesh(new THREE.RingGeometry(0.19, 0.225, 48).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xffd9a0, transparent: true, opacity: 0.95, depthWrite: false })); ring.visible = false; ring.renderOrder = 1000; const behind = createBehind(), hand = createHand(); scene.add(ring, behind.mesh, hand.mesh, hand.dot);
// One flat floor at height 0 is all the ground there is.
const floor = { blocks: [], solids: [], surfaces: [{ x0: -99, x1: 99, z0: -99, z1: 99, y: 0 }] }, shade = createGrounded(floor); shade.mesh.position.y = -0.028; scene.add(shade.mesh);      // it lies 3 cm up in the house, because of rugs

let her = null, touched = null, inside = false, last = 0, spent = 0, frames = 0, quiet = 0, lost = 0, bright = false, lit = false, dim = false, deeps = 0, touches = 0, work = 0, hint = '', count = {}, seen = '';      // inside: the camera is on
const eye = new THREE.Vector3(), place = { aiming: false, standing: false, puts: 0, yaw: 0, at: new THREE.Vector3() }, hang = new THREE.Matrix4(), me = new THREE.Matrix4(), one3 = new THREE.Vector3(1, 1, 1), up = new THREE.Vector3(0, 1, 0), q = new THREE.Quaternion(), lamp = new THREE.Color(1, 1, 1), shine = new THREE.Color();

// A tight dark patch under each sole as well, reaching past the toes: on a real floor the soft shadow of the house alone leaves them pasted on.
// 可以改：wide 是鞋底黑影多寬（公尺），dark 是多深。
const sole = new THREE.Vector3(), tip = new THREE.Vector3(), soles = () => ['L', 'R'].flatMap(s => { const { ['foot' + s]: foot, ['toe' + s]: toe = foot } = her.motion.rig.bones ?? her.bones ?? {}; if (!foot) return []; foot.getWorldPosition(sole); toe.getWorldPosition(tip); return [0.1, 0.85, 1.6].map(k => ({ spot: [sole.x + (tip.x - sole.x) * k, 0.014, sole.z + (tip.z - sole.z) * k], wide: 0.1, dark: 0.7 })); });

const size = () => {
  renderer.setSize(innerWidth, innerHeight, false); if (inside) return;
  camera.aspect = innerWidth / innerHeight; camera.position.set(0, 1.0, Math.max(3.9, 2.6 / camera.aspect)); camera.lookAt(0, 0.86, 0); camera.updateProjectionMatrix();
};
addEventListener('resize', size); size();

function draw(time) {
  const dt = clamp((time - last) / 1000 || 0, 0, 0.1); if (inside && last) { spent += time - last; frames++; } last = time;
  if (her?.group.visible) {
    camera.getWorldPosition(eye); her.setLight?.(shine.copy(lamp).multiplyScalar(BRIGHT));
    const n = Math.max(1, Math.ceil(dt * 30)); for (let i = 0; i < n; i++) her.update(dt / n, touched.step(dt / n, eye));      // long steps are made of short ones, or hair and ribbons would leap
    shade.update([her, ...soles()]); touched.boxes.update();
  } else shade.mesh.visible = false;
  camera.updateMatrixWorld(); if (inside && !place.aiming && her?.group.visible) behind.update(camera, dt, her.body.x, her.body.z); else behind.mesh.visible = false;
  if (inside && !place.aiming && her?.group.visible) reachOut(dt); else { hand.mesh.visible = hand.dot.visible = false; if (inside) lookOn(false); }
  renderer.render(scene, camera); return dt;
}
// Your own hand (mine: the finger on the screen that holds her, null: none). The phone looks for it only while they are near enough to be reached.
let looks = false, mine = null; const lookOn = on => { if (looks !== on) { looks = on; phone.hands?.(on); if (!on) { if (hand.touching && mine === null) touched.let(); hand.forget(); } } };
let own = 0, ago = 9; function reachOut(dt) {
  lookOn(!!phone.hands && place.standing && hand.near(camera, her.body)); if (!looks) return; const what = hand.update(camera, touched.boxes, her.body); if (hand.lost) phone.otherHand?.();
  if (hand.far) { own = hand.far + 0.15; ago = 0; } else ago += dt; behind.ignore(ago < 1 ? own : 0);
  if (what === 'on') { touched.feel(hand.hit); touches++; if (TELLS.includes(hint)) hintOnce(''); } else if (what === 'off' && mine === null) touched.let();
}
const alone = time => { if (!inside) draw(time); };      // on the first page there is no camera to wait for

const hintOnce = (zh, values) => { if (hint !== zh) { hint = zh; tell(zh, values); } };
const LOST = { INSUFFICIENT_LIGHT: '太暗了，手機看不清楚房間。開多一點燈。', EXCESSIVE_MOTION: '手機動得太快。慢一點。', INSUFFICIENT_FEATURES: '這裡太單調，手機認不出位置。照有花紋或有東西的地方。', CAMERA_UNAVAILABLE: '鏡頭正被別的程式使用。關掉那個程式再試。' };
const DIM = '太暗了，手機看不清楚房間。開燈，或按下面的「開手電筒」。', AWAY = '手機認不出位置。照回剛才的地方。';
globalThis.arFrame = f => {
  if (!inside || !her) return; const { aiming } = place; let found = false; const began = performance.now(); const how = f.sure ? 'sure' : f.why; count[how] = (count[how] ?? 0) + 1; count.planes = Math.max(count.planes ?? 0, f.planes ?? 0);
  if (f.sure) {
    if (f.puts > place.puts && f.at) { place.puts = f.puts; place.aiming = false; place.standing = true; place.yaw = Math.atan2(f.me[12] - f.at[0], f.me[14] - f.at[2]); her.place(0, 0, 0, 0); $('move').hidden = $('boxes').hidden = false; behindOn(behind.on); $('behind').hidden = !phone.measures?.(); came(); }
    if (f.at && place.standing) place.at.fromArray(f.at);
    hang.compose(place.at, q.setFromAxisAngle(up, place.yaw), one3).invert(); me.fromArray(f.me).premultiply(hang).decompose(camera.position, camera.quaternion, camera.scale);
    camera.projectionMatrix.fromArray(f.lens); camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
    camera.updateMatrixWorld(); if (looks) hand.learn(f, camera);
    if (behind.on) { behind.learn(f, camera); if (f.far) deeps++; }
    if (f.light) { dim = f.light[3] < GLOOM; const [r, g, b, much] = f.light, k = clamp(0.4 + much * 1.29, DARK, LIGHT); lamp.lerp(shine.setRGB(k * (1 + (r - 1) * 0.5), k * (1 + (g - 1) * 0.5), k * (1 + (b - 1) * 0.5)), 0.08); }      // 0.466 is an ordinary room, and changes nothing
    if (place.aiming && f.floor) { ring.position.fromArray(f.floor).applyMatrix4(hang); ring.position.y += 0.004; found = true; }
  }
  const held = !f.sure && lost < HOLD; ring.visible = found || held && place.aiming && ring.visible; her.group.visible = place.standing && (f.sure || held && her.group.visible); const dt = draw(performance.now()); work += performance.now() - began;
  $('torch').hidden = !lit || !(bright || dim || f.why === 'INSUFFICIENT_LIGHT');
  if (!f.sure) { lost += dt; if (lost >= SURE) hintOnce(f.why === 'INSUFFICIENT_LIGHT' && phone.torch?.() && !bright ? DIM : LOST[f.why] ?? (place.standing ? AWAY : '慢慢移動手機，照着地板。')); return; }
  lost = 0; if ([...Object.values(LOST), DIM, AWAY].includes(hint)) hintOnce('');
  if (!place.aiming || !aiming) return;
  if (found) { quiet = 0; hintOnce('圓圈放在哪裡，{who} 就站在哪裡。按一下畫面。', { who }); } else { quiet += dt; hintOnce(quiet > SLOW ? '還找不到地板。慢慢左右移動，照有花紋的地方，像地毯或木紋。' : '慢慢移動手機，照着地板。'); }
};

// First where to look, then that there is something to do.
const TELLS = ['{who} 來了。把手機抬高一點。', '點 {who} 的頭、手或肩膀看看。', '或者走近，把手伸到鏡頭前面摸 {who}。'];
let later = 0; function came(n = 0) { hintOnce(TELLS[n], { who }); clearTimeout(later); later = setTimeout(() => { if (hint !== TELLS[n]) return; if (n + 1 < (phone.hands && !phone.handless?.() ? 3 : 2) && place.standing) came(n + 1); else hintOnce(''); }, 4000); }
function aim() { place.aiming = true; phone.deep?.(false); behind.forget(); lookOn(false); quiet = 0; touched.stop(); $('move').hidden = $('boxes').hidden = $('behind').hidden = true; }
const behindOn = on => { behind.on = on; if (!on) behind.forget(); phone.deep?.(on && place.standing); say($('behind'), on ? '關掉遮擋' : '打開遮擋'); };
const boxesOn = on => { touched.boxes.show(on); say($('boxes'), on ? '收起碰撞箱' : '看碰撞箱'); };
function start() { $('go').hidden = true; tell('正在準備鏡頭……'); phone.start(); }
function leave(zh, values) {
  inside = false; last = 0; lookOn(false); touched.stop(); behind.forget(); place.aiming = place.standing = false; ring.visible = false; lamp.setRGB(1, 1, 1); camera.scale.set(1, 1, 1); her.place(0, 0, 0, 0); her.group.visible = true;
  document.body.classList.remove('ar'); $('move').hidden = $('boxes').hidden = $('behind').hidden = $('out').hidden = $('torch').hidden = true; boxesOn(false); $('go').hidden = false; size(); hint = ''; tell(zh, values);
}
// How it went, in numbers: one picture of this page says why a floor wasn't found.
const share = what => { const { planes, ...all } = count, n = Object.values(all).reduce((a, b) => a + b, 0); return n ? Math.round((all[what] ?? 0) / n * 100) : 0; };
const bye = (known = behind.known) => leave('剛才平均每秒 {fps} 格。認得出房間 {sure}%，太暗 {dark}%，太單調 {plain}%，找到 {planes} 個平面，量距離 {deep} 次（{known}%），每格畫 {work} 毫秒。找手 {looks} 次，找到 {finds} 次，每次 {ms} 毫秒，摸到 {touches} 次{less}。鏡頭 {eye}', { fps: spent ? Math.round(frames / spent * 1000) : 0, sure: share('sure'), dark: share('INSUFFICIENT_LIGHT'), plain: share('INSUFFICIENT_FEATURES'), planes: count.planes ?? 0, deep: deeps, known: Math.round(known * 100), work: (work / Math.max(1, frames)).toFixed(0), looks: hand.looks, finds: hand.finds, ms: Math.round(hand.spent / Math.max(1, hand.looks)), touches, less: phone.handless?.() ? ` (${phone.handless()})` : '', eye: seen });
const lampOn = on => { bright = on; say($('torch'), on ? '關手電筒' : '開手電筒'); };
globalThis.arSays = (what, why) => {
  if (what === 'on') { inside = true; last = spent = frames = lost = place.puts = 0; count = {}; seen = why; lampOn(false); boxesOn(false); lit = !!phone.torch?.(); dim = false; deeps = work = touches = hand.looks = hand.finds = hand.spent = 0; behind.forget(); behindOn(true); $('torch').hidden = true; place.standing = false; place.at.set(0, 0, 0); place.yaw = 0; her.group.visible = false; hint = ''; document.body.classList.add('ar'); $('out').hidden = false; aim(); size(); return; }
  if (what === 'install') return tell('這部手機可以用 AR，要先裝或更新 Google 的「Google Play Services for AR」。照着畫面按就可以。');
  if (what === 'off') return bye();
  const zh = { never: '這個型號不能用 AR，Google 沒有支援它。{why}', declined: '沒有「Google Play Services for AR」就看不到房間裡的 {who}。想好了再按一次。', camera: '沒有鏡頭就看不到房間。再按一次，選「允許」。', blocked: '鏡頭被關掉了。到手機的設定 > 應用程式 > Wonderland AR 試用 > 權限，打開相機，再回來。' }[what] ?? '打不開 AR：{why}';
  leave(zh, { who, why });
};
$('go').onclick = start; $('out').onclick = () => { phone.stop(); bye(); }; $('move').onclick = aim; $('boxes').onclick = () => boxesOn(!touched.boxes.shown); $('behind').onclick = () => behindOn(!behind.on); $('torch').onclick = () => { lampOn(!bright); phone.shine(bright); };
addEventListener('click', e => { if (inside && place.aiming && !e.target.closest('button')) phone.put(); });      // a tap on a button doesn't also put them down
// A finger on her: a line from the camera through that point, and the first box it meets.
const finger = new THREE.Raycaster(), where = new THREE.Vector2();
addEventListener('pointerdown', e => {
  if (!her?.group.visible || inside && (place.aiming || !place.standing) || e.target.closest('button')) return; camera.updateMatrixWorld(); finger.setFromCamera(where.set(e.clientX / innerWidth * 2 - 1, 1 - e.clientY / innerHeight * 2), camera);
  const hit = touched.at(finger.ray); if (!hit || inside && !hand.far && behind.hides(hit.point)) return; mine = e.pointerId; touched.feel(hit); if (TELLS.includes(hint)) hintOnce('');
});
for (const ends of ['pointerup', 'pointercancel']) addEventListener(ends, e => { if (e.pointerId === mine) { mine = null; if (!hand.touching) touched?.let(); } });

tell('{who} 正在過來……', { who });
try {
  her = await one.make(() => 0, 1, {}); touched = createTouched(her, one.touch, { turns: true }); touched.boxes.measure(); scene.add(her.group, touched.boxes.shape()); boxesOn(false); her.group.visible = true; her.detail('medium'); if (her.sun) lean(her.sun, { side: [0, 1, 2].map(() => new THREE.Vector3(...SUN)) }); her.place(0, 0, 0, 0);
  renderer.setAnimationLoop(alone);
  if (phone) { $('google').append(' ' + (phone.version?.() ?? '')); tell('真實身高 {cm} 公分', { cm: one.cm }); $('go').hidden = false; } else tell('這裡只能看到 {who}。要放進房間，請用手機程式。', { who });
} catch (e) { tell('打不開：{why}', { why: String(e?.message ?? e) }); throw e; }
if (new URLSearchParams(location.search).has('test')) globalThis.trial = { place, scene, behind, hand, renderer, camera, ring, get touched() { return touched; }, get her() { return her; } };
