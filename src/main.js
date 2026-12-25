import * as THREE from 'three';
import { buildWorld, roomAt } from './world.js';
import { buildHouse } from './house.js';
import { drawHouse, drawGlows, drawFire } from './draw.js';
import { drawForest, DUSK } from './forest.js';
import { clock, paintNext } from './materials.js';
import { createTracer, sources, flame, LAMP, FIRE } from './light.js';
import { fire } from './layout.js';
import { createPlayer } from './player.js';
import { createCamera } from './camera.js';
import { createInput } from './input.js';
import { createMap } from './map.js';
import { load, save } from './save.js';
import { createRest } from './rest.js';
import { createSound } from './sound.js';

const $ = id => document.getElementById(id), view = $('view');
const renderer = new THREE.WebGLRenderer({ canvas: view, antialias: true, powerPreference: 'high-performance' });
let ratio = Math.min(devicePixelRatio || 1, 1.5);

renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.15;

const scene = new THREE.Scene();
scene.fog = new THREE.Fog(DUSK, 16, 62);
const world = buildWorld(), house = buildHouse(world), tracer = createTracer(house.occluders), forest = drawForest(world), flames = drawFire(fire.at);
scene.add(drawHouse(house, Math.min(8, renderer.capabilities.getMaxAnisotropy())), drawGlows(house), flames.group, forest.group);
// The house carries its own baked light. These two only light the figure.
const around = new THREE.HemisphereLight(0xffffff, 0xffffff, 1), key = new THREE.DirectionalLight(0xffffff, 1);
scene.add(around, key, key.target);

// A plain figure stands in for you. Characters will use the same x, y, z and facing.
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
    const sit = p === 'sit'; legs.visible = sit;
    body.scale.y = sit ? 0.55 : 1; body.position.y = sit ? 0.34 : 0.66; head.position.y = sit ? 0.82 : 1.5; nose.position.y = head.position.y - 0.01;
    figure.rotation.x = p === 'lie' ? -Math.PI / 2 : 0;
  };
  figure.pose('stand');
}
const blob = new THREE.Mesh(new THREE.CircleGeometry(0.27, 24), new THREE.MeshBasicMaterial({ color: 0, transparent: true, opacity: 0.2, depthWrite: false }));
blob.rotation.x = -Math.PI / 2; scene.add(blob);

const lens = new THREE.PerspectiveCamera(62, 1, 0.06, 150);
const player = createPlayer(world), camera = createCamera(lens, world);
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
  if (still || t === kept) return; kept = t;
  try { save(s, localStorage); } catch { /* storage is switched off */ }
}
setInterval(keepSpot, 2000); addEventListener('pagehide', keepSpot);
document.addEventListener('visibilitychange', () => { if (document.hidden) keepSpot(); });
const input = createInput(view, camera, $('stick')), drawMap = createMap($('map'));

const resize = () => { renderer.setPixelRatio(ratio); renderer.setSize(innerWidth, innerHeight, false); lens.aspect = innerWidth / innerHeight; lens.fov = lens.aspect < 1 ? 76 : 62; lens.updateProjectionMatrix(); };
addEventListener('resize', resize); resize();

const setZoom = () => { camera.zoom = camera.zoom ? 0 : 3.4; };
$('see').addEventListener('click', () => { setZoom(); view.focus(); });
const setMap = () => { $('map').hidden = !$('map').hidden; };
$('plan').addEventListener('click', () => { setMap(); view.focus(); });
$('home').addEventListener('click', () => { rest.leave(); Object.assign(player, createPlayerStart()); camera.yaw = player.facing + Math.PI; camera.pitch = 0.18; view.focus(); });
addEventListener('keydown', e => { if (!e.repeat && !e.ctrlKey && !e.metaKey) { if (e.code === 'KeyV') setZoom(); if (e.code === 'KeyM') setMap(); if (e.code === 'KeyF') sitOrStand(); } });

// Sitting down and getting up, by key or by the button that appears near a seat.
const sound = createSound(world), sitButton = $('rest');
function sitOrStand() { if (rest.seat ? rest.stand() : rest.sit()) sound.sit(); }
sitButton.addEventListener('click', () => { sitOrStand(); view.focus(); });
let offered = '';
function offer() {
  const s = rest.seat ?? rest.near, text = !s ? '' : rest.seat ? (rest.share === 1 ? '起身' : '') : (s.pose === 'lie' ? '躺下' : '坐下') + '・' + s.zh;
  if (text === offered) return; offered = text; sitButton.hidden = !text; sitButton.classList.toggle('quiet', !!rest.seat); if (text) sitButton.firstElementChild.textContent = text;
}

// The sound panel.
const panel = $('sound');
$('hear').addEventListener('click', () => { panel.hidden = !panel.hidden; $('hear').setAttribute('aria-expanded', !panel.hidden); });
for (const i of panel.querySelectorAll('input')) {
  const k = i.name; k === 'on' ? i.checked = sound.set.on : i.value = sound.set[k] * 100;
  i.addEventListener('input', () => sound.change(k, k === 'on' ? i.checked : i.value / 100));
}
function createPlayerStart() { const { x, y, z, facing } = createPlayer(world); return { x, y, z, facing, vx: 0, vz: 0, vy: 0 }; }

// What light falls on the walker: every lamp that can see them.
const feel = { sum: new THREE.Color(), dir: new THREE.Vector3(0, 1, 0) };
let wait = 0;
function feelLight(dt) {
  if ((wait -= dt) > 0 && !still) return; wait = 0.12;
  const p = [player.x, player.y + 1.1, player.z], sum = new THREE.Color(0.05, 0.05, 0.06), dir = new THREE.Vector3(0, 0.05, 0), out = roomAt(...p).id === 'forest' || roomAt(...p).id === 'petyard';
  if (out) sum.setRGB(0.22, 0.3, 0.46);
  for (const [l, c] of [...sources.map(l => [l, LAMP]), [flame, FIRE]]) {
    const e = tracer.lamp(p, null, l); if (!e) continue;
    sum.r += e * c[0]; sum.g += e * c[1]; sum.b += e * c[2]; dir.add(new THREE.Vector3(l.x - p[0], l.y - p[1], l.z - p[2]).normalize().multiplyScalar(e));
  }
  const k = still ? 1 : 0.35; feel.sum.lerp(sum, k); feel.dir.lerp(dir.normalize(), k);
  around.color.copy(feel.sum); around.groundColor.copy(feel.sum).multiplyScalar(0.45); around.intensity = 2.4;
  key.color.copy(feel.sum); key.intensity = 2.2; key.target.position.set(...p); key.position.copy(feel.dir).multiplyScalar(4).add(key.target.position);
}

let time = 0, last = 0, walked = 0, place = '', slow = 0, frames = 0;
function step(dt) {
  const go = input.read(dt);
  const seated = rest.update(dt, Math.hypot(go.x, go.z) > 0.2);
  if (!seated) player.update(dt, go.x, go.z, go.run);
  camera.update(dt, player);
  walked += player.speed * dt;
  figure.position.set(player.x, camera.y + Math.abs(Math.sin(walked * 3.2)) * 0.035 * Math.min(1, player.speed), player.z);
  const pose = seated && rest.share > 0.5 ? rest.seat.pose : 'stand'; figure.pose(pose);
  if (pose === 'sit') figure.position.y += rest.seat.h;
  if (pose === 'lie') { figure.position.y += rest.seat.h + 0.22; figure.position.z += 1.5; }   // the head stays on the pillow
  figure.rotation.y = player.facing;
  figure.visible = camera.dist > 0.75;
  blob.position.set(player.x, player.y + 0.03, player.z); blob.visible = figure.visible && !seated;
  const r = roomAt(player.x, player.y, player.z);
  if (r.id !== place) {
    place = r.id; $('zh').textContent = r.zh; $('en').textContent = r.en;
    $('floor').textContent = r.id === 'forest' || r.id === 'petyard' ? '戶外' : player.y > 1.9 ? '二樓' : '一樓';
  }
  time += dt; feelLight(dt);
  clock.flicker.value = 0.92 + 0.1 * Math.sin(time * 9.1) * Math.sin(time * 5.3) + 0.06 * Math.sin(time * 17.7);
  flames.time.value = time; forest.snow.time.value = time; forest.snow.eye.value.copy(lens.position); forest.snow.px.value = innerHeight * ratio; forest.sky.position.copy(lens.position);
  if (input.used) $('help').classList.add('gone');
  offer(); sound.update(dt, { x: player.x, y: player.y, z: player.z, eye: camera.y + camera.eye, yaw: camera.yaw, walked, speed: player.speed });
  drawMap(player);
}
function frame(now) {
  requestAnimationFrame(frame);
  const raw = (now - last) / 1000; last = now;
  const dt = Math.min(0.1, Math.max(0, raw));
  if (raw < 0.5 && ++frames > 30) {                                  // draw fewer pixels if this computer struggles
    slow = slow * 0.97 + raw * 0.03;
    if (slow > 1 / 32 && ratio > 0.7) { ratio = Math.max(0.7, ratio - 0.25); slow = 0; frames = 0; resize(); }
  }
  step(dt); renderer.render(scene, lens);
  if (paintNext()) frames = 0;                                      // do not judge the speed while painting
}
// ?still lets a test place the walker and draw single frames.
window.wonderland = { player, camera, rest, sound, step, draw: () => renderer.render(scene, lens), info: renderer.info };
if (still) while (paintNext()); else requestAnimationFrame(t => { last = t; frame(t); });
$('loading').remove();
view.focus();
