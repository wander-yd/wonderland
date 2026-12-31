// 影音休息室的電視：正在播什麼、自己的影片、音量。
// The television of the lounge: what is on, the player's own video, and how loud that is. The picture itself is made in show().
//   tv.mode            'off', 'game', 'film', 'own' or 'tube' (YouTube, tube.js); tv.tube: what is known of that
//   tv.set(mode), tv.next()      switch over; next() goes round, the own video only once there is one
//   tv.over, tv.above(on)       the second screen over the floor sofa, with the same picture, for lying on your back
//   tv.turn, tv.aim(degrees)    which way it faces: 0 flat on the wall, plus towards the bean bags, minus towards the window
//   tv.close                     whether somebody looks at it from near: then the picture has twice the points
//   tv.pick(file)      plays a video from the player's device. It is only opened here, never sent or kept: after a reload it has to be chosen again.
import { foxes, lastTrain } from './films.js';
import { card } from './tube.js';
import { readData, write } from '../kept.js';

export const MODES = [['off', '關'], ['game', '遊戲'], ['film', '電影'], ['own', '我的影片'], ['tube', 'YouTube']];
export const nameOf = mode => MODES.find(([m]) => m === mode)[1];
export const TURN = 12;      // 可以改：電視最多轉幾度，再多就會碰到站在前面的人
const KEPT = ['off', 'game', 'film'], HEARD = 11;      // metres: further off than this a video waits

export function createTv({ store, open = openVideo } = {}) {
  const kept = readData('tv', store) ?? {};
  let mode = KEPT.includes(kept.mode) ? kept.mode : 'game', loud = typeof kept.loud === 'number' ? Math.min(1, Math.max(0, kept.loud)) : 0.7, over = kept.over !== false, turn = Number.isFinite(kept.turn) ? Math.min(TURN, Math.max(-TURN, kept.turn)) : 0, own = null, paused = false, near = false, asked = 0; const follow = new Set();
  const keep = () => write('tv', { mode: KEPT.includes(mode) ? mode : 'film', loud, over, turn }, store);
  const run = () => { if (!own) return; const { video } = own, go = mode === 'own' && !paused && near; if (go && video.paused) video.play().catch(() => { paused = true; tell(); }); else if (!go && !video.paused) video.pause(); };
  const tell = () => { for (const f of follow) f(mode); };
  const tv = {
    get mode() { return mode; }, get on() { return mode !== 'off'; }, get own() { return own; }, get paused() { return paused; }, get loud() { return loud; }, get over() { return over; }, get turn() { return turn; }, aim(v) { turn = Math.min(TURN, Math.max(-TURN, v)); keep(); tell(); }, close: false, above(on = !over) { over = on; keep(); tell(); }, tube: { at: null, chosen: false, title: '', playing: false, stamp: 0 }, follow: f => follow.add(f),
    after() { const all = MODES.map(([m]) => m).filter(m => m === 'tube' ? tv.tube.chosen : m !== 'own' || own); return all[(all.indexOf(mode) + 1) % all.length]; },
    set(m) { if (m === 'own' && !own || !MODES.some(([k]) => k === m)) return false; mode = m; if (m === 'own') paused = false; keep(); run(); tell(); return true; },
    next: () => tv.set(tv.after()),
    pause(on = !paused) { paused = on; run(); tell(); },
    louder(v) { loud = Math.min(1, Math.max(0, v)); keep(); },
    // Throws when the browser cannot play it; then whatever was on stays on.
    async pick(file) {
      const mine = ++asked, fresh = await open(file); if (mine !== asked) return fresh.close(); own?.close(); own = { ...fresh, name: file.name }; near = true; tv.set('own');
    },
    // here: whether the television is in the house as it is now. far: metres to it, Infinity from another floor. sound: whether the house has its sound on.
    update({ here, far, sound = true }) { const was = near; near = here && far < HEARD; if (own) { own.video.volume = sound ? loud * Math.min(1, (3.2 / Math.max(3.2, far)) ** 1.5) : 0; if (was !== near) run(); } },
  };
  return tv;
}

function openVideo(file) {
  const video = Object.assign(document.createElement('video'), { playsInline: true, loop: true, preload: 'auto', src: URL.createObjectURL(file) }), close = () => { video.pause(); const { src } = video; video.removeAttribute('src'); video.load(); URL.revokeObjectURL(src); };
  return new Promise((yes, no) => {
    const fail = () => { close(); no(new Error('This video cannot be played: ' + file.type)); }, late = setTimeout(fail, 20000); video.onerror = () => { clearTimeout(late); fail(); };
    video.onloadeddata = () => { clearTimeout(late); if (!video.videoWidth) return fail(); video.onerror = video.onloadeddata = null; yes({ video, close }); };      // a file with sound alone has no picture
  });
}
// The one in the lounge.
export const tv = createTv();

// The screen, W by H metres, and the light it throws on the wall behind and on the floor in front. Turned like stand(): x to the right, y up, z out from the wall.
// Returns the group and what to call for every picture. second(w, h) makes another screen with the same picture, seen from one side.
export function show(THREE, { tex }, set, W, H) {
  const group = new THREE.Group(), c = document.createElement('canvas'); c.width = 768; c.height = 432; const g = c.getContext('2d'), map = tex(c), flat = (o = {}) => new THREE.MeshBasicMaterial({ toneMapped: false, ...o });
  const dark = flat({ color: 0x07080b }), drawn = new THREE.Mesh(new THREE.PlaneGeometry(W, H), flat({ map })), own = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), flat({ color: 0xffffff })), back = new THREE.Mesh(new THREE.PlaneGeometry(W, H), dark); drawn.position.z = 0.002; own.position.z = 0.002; own.visible = false; group.add(back, drawn, own);
  const soft = document.createElement('canvas'); soft.width = soft.height = 64; { const q = soft.getContext('2d'), r = q.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, '#fff'); r.addColorStop(0.45, '#777'); r.addColorStop(1, '#000'); q.fillStyle = r; q.fillRect(0, 0, 64, 64); }
  const light = new THREE.MeshBasicMaterial({ map: tex(soft), color: 0, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }), wall = new THREE.Mesh(new THREE.PlaneGeometry(W * 1.75, H * 2.1), light), floor = new THREE.Mesh(new THREE.PlaneGeometry(W * 1.7, 3.6), light); wall.renderOrder = floor.renderOrder = 3; group.add(wall, floor); group.userData.live = true;
  const few = document.createElement('canvas'); few.width = few.height = 4; const f = few.getContext('2d', { willReadFrequently: true }), to = new THREE.Color(), sum = [0, 0, 0]; let last = -9, felt = -9, was = null, film = null, seen = 0, stamp = -1;
  const more = [], second = (w, h) => { const g2 = new THREE.Group(), a = new THREE.Mesh(new THREE.PlaneGeometry(w, h), drawn.material), b = new THREE.Mesh(own.geometry, own.material), c2 = new THREE.Mesh(new THREE.PlaneGeometry(w, h), dark); a.position.z = b.position.z = 0.002; b.visible = false; g2.add(c2, a, b); g2.userData.live = true; more.push({ a, b, w, h }); return g2; };
  // What colour the picture is on the whole.
  const feel = from => { try { f.drawImage(from, 0, 0, 4, 4); const d = f.getImageData(0, 0, 4, 4).data; sum.fill(0); for (let i = 0; i < 64; i++) if (i % 4 < 3) sum[i % 4] += d[i] / 16 / 255; to.setRGB(...sum, THREE.SRGBColorSpace).multiplyScalar(0.34); } catch { to.setRGB(0.03, 0.04, 0.06); } };
  function tick(t) {
    const { mode } = set, video = mode === 'own' && set.own?.video, dt = Math.min(0.2, Math.max(0, t - seen)); seen = t; drawn.visible = mode === 'game' || mode === 'film' || mode === 'tube'; own.visible = !!video;
    { const k = set.close ? 2 : 1; if (c.width !== 768 * k) { map.dispose(); c.width = 768 * k; c.height = 432 * k; was = undefined; } }
    if (video && film !== video) { own.material.map?.dispose(); own.material.map = new THREE.VideoTexture(video); own.material.map.colorSpace = THREE.SRGBColorSpace; own.material.needsUpdate = true; film = video; }
    for (const s of more) { s.a.visible = drawn.visible; s.b.visible = own.visible; if (video?.videoWidth) { const k = Math.min(s.w / video.videoWidth, s.h / video.videoHeight); s.b.scale.set(video.videoWidth * k, video.videoHeight * k, 1); } }
    if (video && video.videoWidth) { const k = Math.min(W / video.videoWidth, H / video.videoHeight); own.scale.set(video.videoWidth * k, video.videoHeight * k, 1); }
    if (mode === 'tube') { if (was !== mode || stamp !== set.tube.stamp) { card(g, c.width, c.height, set.tube); map.needsUpdate = true; stamp = set.tube.stamp; } }
    else if (drawn.visible && (was !== mode || t - last >= 1 / 20 || t < last)) { g.setTransform(c.width / 768, 0, 0, c.width / 768, 0, 0); (mode === 'game' ? foxes : lastTrain)(g, 768, 432, t); g.setTransform(1, 0, 0, 1, 0, 0); map.needsUpdate = true; last = t; }
    if (was !== mode || t - felt > 0.25 || t < felt) { if (mode === 'off') to.setRGB(0, 0, 0); else if (mode === 'tube' && set.tube.playing) to.setRGB(0.1 + 0.05 * Math.sin(t * 0.9), 0.115 + 0.04 * Math.sin(t * 1.3 + 1), 0.16 + 0.05 * Math.sin(t * 0.7 + 2)); else feel(video || c); felt = t; }      // nobody may read YouTube's picture, so its light is made up if (was === null) light.color.copy(to); else light.color.lerp(to, 1 - Math.exp(-dt * 5)); was = mode;
  }
  group.traverse(o => { if (o.material) o.material.userData.own = true; });      // it stays bright when the lamps go out
  return { group, wall, floor, tick, second };
}
