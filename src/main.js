import * as THREE from 'three';
import { buildWorld, roomAt } from './world.js';
import { drawHouse } from './house.js';
import { drawForest } from './forest.js';
import { createPlayer } from './player.js';
import { createCamera } from './camera.js';
import { createInput } from './input.js';
import { createMap } from './map.js';

const $ = id => document.getElementById(id), view = $('view');
const renderer = new THREE.WebGLRenderer({ canvas: view, antialias: true, powerPreference: 'high-performance' });
let ratio = Math.min(devicePixelRatio || 1, 1.5);

const scene = new THREE.Scene(), sky = 0xcfdae3;
scene.background = new THREE.Color(sky);
scene.fog = new THREE.Fog(sky, 22, 62);
scene.add(new THREE.HemisphereLight(0xffffff, 0xcfc6ba, 2.9));
const sun = new THREE.DirectionalLight(0xfff4e4, 1.5);
sun.position.set(-14, 26, 30); sun.target.position.set(9, 0, 6);
sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.03;
Object.assign(sun.shadow.camera, { left: -26, right: 26, top: 26, bottom: -26, near: 1, far: 90 });
scene.add(sun, sun.target);
renderer.shadowMap.enabled = true; renderer.shadowMap.autoUpdate = false; renderer.shadowMap.needsUpdate = true;

const world = buildWorld();
scene.add(drawHouse(world), drawForest(world));

// A plain figure stands in for you. Characters will use the same x, y, z and facing.
const figure = new THREE.Group();
{
  const cloth = new THREE.MeshLambertMaterial({ color: 0xc2410c }), skin = new THREE.MeshLambertMaterial({ color: 0xe8ded2 });
  const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.2, 0.85, 6, 14), cloth); body.position.y = 0.66;
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.16, 18, 14), skin); head.position.y = 1.5;
  const nose = new THREE.Mesh(new THREE.SphereGeometry(0.04, 8, 8), cloth); nose.position.set(0, 1.49, 0.16);
  figure.add(body, head, nose); scene.add(figure);
}
const blob = new THREE.Mesh(new THREE.CircleGeometry(0.27, 24), new THREE.MeshBasicMaterial({ color: 0, transparent: true, opacity: 0.2, depthWrite: false }));
blob.rotation.x = -Math.PI / 2; scene.add(blob);

const lens = new THREE.PerspectiveCamera(62, 1, 0.06, 150);
const player = createPlayer(world), camera = createCamera(lens, world);
camera.yaw = player.facing + Math.PI;
camera.y = player.y;
const input = createInput(view, camera, $('stick')), drawMap = createMap($('map'));

const resize = () => { renderer.setPixelRatio(ratio); renderer.setSize(innerWidth, innerHeight, false); lens.aspect = innerWidth / innerHeight; lens.updateProjectionMatrix(); };
addEventListener('resize', resize); resize();

const setZoom = () => { camera.zoom = camera.zoom ? 0 : 3.4; };
$('see').addEventListener('click', () => { setZoom(); view.focus(); });
$('home').addEventListener('click', () => { Object.assign(player, createPlayerStart()); view.focus(); });
addEventListener('keydown', e => { if (!e.repeat && !e.ctrlKey && !e.metaKey) { if (e.code === 'KeyV') setZoom(); if (e.code === 'KeyM') $('map').hidden = !$('map').hidden; } });
function createPlayerStart() { const { x, y, z, facing } = createPlayer(world); return { x, y, z, facing, vx: 0, vz: 0, vy: 0 }; }

let last = 0, walked = 0, place = '', slow = 0, frames = 0;
function step(dt) {
  const go = input.read(dt);
  player.update(dt, go.x, go.z, go.run);
  camera.update(dt, player);
  walked += player.speed * dt;
  figure.position.set(player.x, camera.y + Math.abs(Math.sin(walked * 3.2)) * 0.035 * Math.min(1, player.speed), player.z);
  figure.rotation.y = player.facing;
  figure.visible = camera.dist > 0.75;
  blob.position.set(player.x, player.y + 0.03, player.z); blob.visible = figure.visible;
  const r = roomAt(player.x, player.y, player.z);
  if (r.id !== place) {
    place = r.id; $('zh').textContent = r.zh; $('en').textContent = r.en;
    $('floor').textContent = r.id === 'forest' || r.id === 'petyard' ? '戶外' : player.y > 1.9 ? '二樓' : '一樓';
  }
  if (input.used) $('help').classList.add('gone');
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
}
// ?still lets a test place the walker and draw single frames.
window.wonderland = { player, camera, step, draw: () => renderer.render(scene, lens), info: renderer.info };
if (!location.search.includes('still')) requestAnimationFrame(t => { last = t; frame(t); });
$('loading').remove();
view.focus();
