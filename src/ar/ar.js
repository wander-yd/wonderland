// 在你的房間裡看角色：用手機鏡頭找到地板，讓一位角色照真實身高站在上面。
// One character in your own room, through the camera of a phone (WebXR in Chrome on Android; no house).
//
// The character always stands at 0, 0, 0 of the scene and faces +z. Putting them somewhere moves the scene, not the character:
// `base` is where the phone began, and the scene hangs from it at the spot that was tapped. An anchor lets the phone correct that spot while it learns the room.
import * as THREE from 'three';
import { person } from '../people/all.js';
import { lean } from '../around.js';
import { createGrounded } from '../grounded.js';
import { t, say } from '../words.js';

// 可以改：WHO 是誰站在你的房間裡（wander、lotus、daisy、metachan）。網址後面加 ?who=lotus 也可以；手機程式裡只有 Daisy，見 apps/ar/build.sh。
const WHO = 'daisy';
// 可以改：BRIGHT 是角色多亮；SUN 是光從哪裏來（右、上、前），數字越大，亮暗差越多。
const BRIGHT = 0.9, SUN = [-0.25, 0.3, 0.5];
const SLOW = 8, FAR = 6, LOW = 0.8;      // SLOW: seconds without a floor before another hint. FAR: metres; a floor further away than that is mostly a wrong guess. LOW: how far under the phone it has to be, or it is a table or a bed

const $ = id => document.getElementById(id), xr = navigator.xr, one = person(new URLSearchParams(location.search).get('who') ?? WHO) ?? person(WHO), who = one.zh;
const tell = (zh, values) => { $('say').textContent = zh ? t(zh, values) : ''; };
say($('move'), '換位置'); say($('out'), '離開'); $('go').textContent = t('在我的房間裡看 {who}', { who });

const renderer = new THREE.WebGLRenderer({ canvas: $('c'), alpha: true, antialias: true }), scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(32, 1, 0.05, 40);
renderer.setPixelRatio(Math.min(devicePixelRatio, 2)); renderer.setClearColor(0, 0); renderer.xr.enabled = true;
const ring = new THREE.Mesh(new THREE.RingGeometry(0.19, 0.225, 48).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xffd9a0, transparent: true, opacity: 0.95, depthWrite: false })); ring.visible = false; scene.add(ring);
// One flat floor at height 0 is all the ground there is.
const floor = { blocks: [], solids: [], surfaces: [{ x0: -99, x1: 99, z0: -99, z1: 99, y: 0 }] }, shade = createGrounded(floor); shade.mesh.position.y = -0.028; scene.add(shade.mesh);      // it lies 3 cm up in the house, because of rugs

let her = null, session = null, last = 0, spent = 0, frames = 0, quiet = 0, failed = null;
const eye = new THREE.Vector3(), place = { base: null, hits: null, hit: null, anchor: null, at: null, yaw: 0, aiming: false, tapped: false };

// A tight dark patch under each sole as well, reaching past the toes: on a real floor the soft shadow of the house alone leaves them pasted on.
// 可以改：wide 是鞋底黑影多寬（公尺），dark 是多深。
const sole = new THREE.Vector3(), tip = new THREE.Vector3(), soles = () => ['L', 'R'].flatMap(s => { const { ['foot' + s]: foot, ['toe' + s]: toe = foot } = her.motion.rig.bones ?? her.bones ?? {}; if (!foot) return []; foot.getWorldPosition(sole); toe.getWorldPosition(tip); return [0.1, 0.85, 1.6].map(k => ({ spot: [sole.x + (tip.x - sole.x) * k, 0.014, sole.z + (tip.z - sole.z) * k], wide: 0.1, dark: 0.7 })); });

const size = () => { if (session) return; renderer.setSize(innerWidth, innerHeight, false); camera.aspect = innerWidth / innerHeight; camera.position.set(0, 1.0, Math.max(3.9, 2.6 / camera.aspect)); camera.lookAt(0, 0.86, 0); camera.updateProjectionMatrix(); };
addEventListener('resize', size); size();

// The scene hangs from the tapped spot.
function hang() { const { base, at, yaw } = place; renderer.xr.setReferenceSpace(base.getOffsetReferenceSpace(new XRRigidTransform(at, { x: 0, y: Math.sin(yaw / 2), z: 0, w: Math.cos(yaw / 2) }))); }
// What the phone found is only good for the picture it was found in, so a tap is carried out while the next one is drawn.
function put(frame) {
  const { hit, base } = place;
  const spot = hit.getPose(base)?.transform.position, me = frame.getViewerPose(base)?.transform.position; if (!spot || !me) return;
  place.anchor?.delete(); place.anchor = null; place.at = { x: spot.x, y: spot.y, z: spot.z }; place.yaw = Math.atan2(me.x - spot.x, me.z - spot.z); place.aiming = false;
  const turn = place.turn = {}; hit.createAnchor?.().then(a => { if (place.turn === turn) place.anchor = a; else a.delete(); }, () => {});
  hang(); her.place(0, 0, 0, 0); place.come = 2; ring.visible = false; $('move').hidden = false; tell('{who} 來了。把手機抬高一點。', { who }); const said = $('say').textContent; setTimeout(() => { if ($('say').textContent === said) tell(''); }, 4000);
}
function aim() { place.aiming = true; place.tapped = false; place.hit = null; quiet = 0; $('move').hidden = true; tell('慢慢移動手機，照着地板。'); }

function look(frame, dt) {
  if (place.come && !--place.come) her.group.visible = true;      // the moved scene counts from the next picture on
  const { base, hits, anchor, at } = place, now = renderer.xr.getReferenceSpace();
  if (anchor && frame.trackedAnchors?.has(anchor)) { const p = frame.getPose(anchor.anchorSpace, base)?.transform.position; if (p && Math.hypot(p.x - at.x, p.y - at.y, p.z - at.z) > 0.004) { place.at = { x: p.x, y: p.y, z: p.z }; hang(); } }
  if (!place.aiming || !hits) return; const had = !!place.hit, me = frame.getViewerPose(now)?.transform.position; place.hit = null; ring.visible = false;
  for (const h of frame.getHitTestResults(hits)) {
    const p = h.getPose(now)?.transform; if (!p || !me || p.matrix[5] < 0.9) continue;      // [5]: how far its up points up. Walls don't count
    if (p.position.y > me.y - LOW || Math.hypot(p.position.x - me.x, p.position.z - me.z) > FAR) continue;      
    place.hit = h; ring.position.set(p.position.x, p.position.y + 0.004, p.position.z); ring.visible = true; break;
  }
  if (place.hit) { quiet = 0; if (!had) tell('圓圈放在哪裡，{who} 就站在哪裡。按一下畫面。', { who }); } else { quiet += dt; if (had) tell('慢慢移動手機，照着地板。'); if (quiet > SLOW) tell('還找不到地板。開多一點燈，照有花紋的地方，地板太光滑會難找。'); }
  if (place.hit && place.tapped) put(frame); place.tapped = false;
}

function draw(time, frame) {
  const dt = Math.min(0.1, (time - last) / 1000 || 0); if (session && last) { spent += time - last; frames++; } last = time;
  if (session && frame) look(frame, dt);
  if (her?.group.visible) {
    (session ? renderer.xr.getCamera() : camera).getWorldPosition(eye);
    const n = Math.max(1, Math.ceil(dt * 30)); for (let i = 0; i < n; i++) her.update(dt / n, eye);      // long steps are made of short ones, or hair and ribbons would leap
    shade.update([her, ...soles()]);
  } else shade.mesh.visible = false;
  renderer.render(scene, camera);
}

async function start() {
  $('go').hidden = true; tell('');
  let s; try { s = await xr.requestSession('immersive-ar', { requiredFeatures: ['hit-test', 'dom-overlay'], optionalFeatures: ['anchors'], domOverlay: { root: $('ui') } }); } catch (e) {
    $('go').hidden = false; return tell('AR 沒有打開。看看 Chrome 能不能用鏡頭（網址左邊的圖示 > 權限），還有 Play 商店裡「Google Play Services for AR」是不是最新的，再按一次。\n（{why}）', { why: `${e.name} ${e.message}` });
  }
  session = s; last = spent = frames = 0; her.group.visible = false; Object.assign(place, { hits: null, hit: null, anchor: null, at: null, turn: null, come: 0 });
  s.addEventListener('select', () => { place.tapped = place.aiming; });
  try {
    renderer.xr.setReferenceSpaceType('local'); await renderer.xr.setSession(s); place.base = renderer.xr.getReferenceSpace(); s.addEventListener('end', ended);      // after three.js has asked for the end too, so that it has put its own things back first
    $('out').hidden = false; aim(); place.hits = await s.requestHitTestSource({ space: await s.requestReferenceSpace('viewer') });
  } catch (e) { failed = `${e.name} ${e.message}`; await s.end().catch(() => {}); ended(); }
}
function ended() {
  if (!session) return; session = null; last = 0; place.hits = place.hit = place.anchor = place.turn = null; place.aiming = false; place.come = 0; ring.visible = false; her.place(0, 0, 0, 0); her.group.visible = true;
  $('move').hidden = $('out').hidden = true; $('go').hidden = false; size(); if (failed) tell('打不開 AR：{why}', { why: failed }); else tell('剛才平均每秒 {fps} 格。', { fps: spent ? Math.round(frames / spent * 1000) : 0 }); failed = null;
}
$('go').onclick = start; $('out').onclick = () => session?.end(); $('move').onclick = aim;
$('row').addEventListener('beforexrselect', e => e.preventDefault());      // a tap on a button doesn't also put them down

tell('{who} 正在過來……', { who });
try {
  her = await one.make(() => 0, 1, {}); scene.add(her.group); her.group.visible = true; her.detail('medium'); her.setLight?.(new THREE.Color(BRIGHT, BRIGHT, BRIGHT)); if (her.sun) lean(her.sun, { side: [0, 1, 2].map(() => new THREE.Vector3(...SUN)) }); her.place(0, 0, 0, 0);
  renderer.setAnimationLoop(draw);
  if (await xr?.isSessionSupported('immersive-ar').catch(() => false)) { tell('真實身高 {cm} 公分', { cm: one.cm }); $('go').hidden = false; }
  else tell(/Android/.test(navigator.userAgent) ? '這部手機的 Chrome 說它不支援 AR。先到 Play 商店安裝或更新「Google Play Services for AR」和 Chrome，再打開一次。如果還是一樣，這個型號就是不能用 AR。' : '這裡只能看到 {who}。要放進房間，請用 Android 手機的 Chrome。', { who });
} catch (e) { tell('打不開：{why}', { why: String(e?.message ?? e) }); throw e; }
if (new URLSearchParams(location.search).has('test')) window.trial = { place, scene, renderer, camera, ring, get her() { return her; } };
