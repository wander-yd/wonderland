// 觀察模式：離開身體到處看，自己的角色繼續過日子；點一個人可以跟著看，或變成那個人。
// Observing: you leave your body and look round the house. Your character goes on living like everybody else, and the same key brings you back to where they are by then.
// You are nobody while it lasts (`bodiless` in src/cast.js): nobody greets you, follows you or steps aside for you.
//
//   observe.on, observe.toggle()     observe.at: where you are for sounds, the plan and the name of the room. observe.focus: who the camera follows
import * as THREE from 'three';
import { createFlightView } from './flight.js';
import { hitBox } from '../point.js';
import { clearShare } from '../camera.js';
import { FLOOR_Y } from '../layout.js';
import { roomAt } from '../world.js';
import { floorOf } from '../land.js';
import { t } from '../words.js';

const ID = 'observer', TAP = { far: 8, long: 350 }, PARKED = { x: -29, y: 0, z: -31 };      // PARKED: where your place in the house waits, far from everybody
// Nobody's body.
export const nobody = () => { const group = new THREE.Group(); return { id: ID, zh: '觀察', bodiless: true, load: async () => ({ group, motion: null, update() {}, detail() {} }) }; };

// find(id): an element. life: src/life. leave(): closes what is open on the picture. changed(on): the picture belongs to the observer, or no longer.
export function createObserve({ find, view, lens, camera, cast, player, life, world, input, free, focus, leave, changed, quick = false }) {
  const f = createFlightView(lens, camera), button = find('observe'), bar = find('floors'), menu = find('someone'), v = new THREE.Vector3(), d = new THREE.Vector3(); cast.add(nobody());
  let on = false, busy = false, follow = null, picked = null, before = null, down = null, focused = null, drawn = '';
  const place = {}, floors = [...bar.querySelectorAll('[data-floor]')], [along, become] = ['along', 'become'].map(k => menu.querySelector(`[data-do=${k}]`)), [turnInto, stop] = ['become', 'stop'].map(k => bar.querySelector(`[data-do=${k}]`));
  const name = id => t(cast.list().find(p => p.id === id)?.zh ?? ''), everyone = () => life.everyone(), there = id => everyone().find(p => p.id === id);
  // Where somebody's head is, also of whoever is not in the picture just now.
  const head = (p, out) => life.head(p.id, out) || out.set(p.x, p.y + (p.id === 'lumo' ? 0.6 : 1.5), p.z);

  const fly = () => { follow = focused = null; if (camera.taken !== f) { f.begin(); camera.taken = f; } };
  async function toggle() {
    if (busy) return; busy = true;
    try {
      if (cast.now?.bodiless) { await cast.play(cast.own); return; }
      leave(); const up = floorOf(player.x, player.y, player.z); before = { zoom: camera.zoom }; f.begin();
      if (await cast.play(ID, true)) { step.enter(); f.overview(up, quick); }
    } finally { busy = false; }
  }
  function pick(id) { picked = id; menu.hidden = !id; if (id) { along.lastElementChild.textContent = t('跟著看'); become.lastElementChild.textContent = t('變成 {name}', { name: name(id) }); } }
  function watch(id) { pick(null); follow = id; focused = null; f.begin(); camera.taken = null; delete lens.userData.cut; camera.plain(); camera.zoom = camera.dist = 2.6; camera.pitch = 0.15; const p = there(id), b = cast.list().find(q => q.id === id)?.body; if (p) { const facing = b ? b.rotation.y : 0; camera.yaw = facing + 0.5; camera.y = p.y; } }
  // You are somebody again: by the key, by the menu, or by choosing a person.
  const step = { enter() { on = true; Object.assign(player, PARKED, { vx: 0, vz: 0, vy: 0, speed: 0 }); camera.taken = f; document.body.classList.add('observing'); button.setAttribute('aria-pressed', true); changed(true); } };
  function end() { on = false; bar.hidden = true; follow = focused = null; pick(null); camera.taken = null; camera.plain(); camera.zoom = camera.dist = before?.zoom ?? 3.4; camera.y = player.y; delete lens.userData.cut; lens.updateProjectionMatrix(); document.body.classList.remove('observing'); button.setAttribute('aria-pressed', false); changed(false); focus(); }

  // Whom a point of the page is on. Everybody is a box, a little larger than they are, because from above they are small.
  function under(x, y) {
    v.set(...camera.place([x, y]), 0.5).unproject(lens); const o = lens.position; d.copy(v).sub(o).normalize(); let best = null, far = Infinity; const way = d.toArray(), more = Math.min(0.35, o.y * 0.012);
    for (const p of everyone()) {
      const h = head(p, v), low = p.id === 'lumo' ? h.y - 0.3 : p.y, r = 0.28 + more, s = hitBox(o.toArray(), way, [h.x - r, low, h.z - r, h.x + r, h.y + 0.25 + more, h.z + r]); if (s >= far) continue;
      const to = o.toArray().map((c, i) => c + way[i] * s), from = f_from(to[0], to[1], to[2]); if (!from || clearShare(world, from, to, undefined, 0) < 0.98) continue; best = p.id; far = s;
    }
    return best;
  }
  const f_from = (x, y, z) => camera.taken === f ? f.from(x, y, z) : lens.position.toArray();
  view.addEventListener('pointerdown', e => { down = on && free() && !down && !(e.button > 0) ? { id: e.pointerId, x: e.clientX, y: e.clientY, at: e.timeStamp } : null; });
  view.addEventListener('pointerup', e => { const tap = down?.id === e.pointerId && e.timeStamp - down.at < TAP.long && Math.hypot(e.clientX - down.x, e.clientY - down.y) < TAP.far; down = null; if (tap && on) pick(under(e.clientX, e.clientY)); });
  view.addEventListener('pointercancel', () => { down = null; });
  view.addEventListener('pointermove', e => { if (on && e.pointerType === 'mouse' && !e.buttons) view.style.cursor = free() && under(e.clientX, e.clientY) ? 'pointer' : ''; });

  button.addEventListener('click', () => { toggle(); focus(); });
  for (const b of floors) b.addEventListener('click', () => { const n = +b.dataset.floor; if (!f.above || f.whole || camera.taken !== f) { fly(); f.overview(n, quick); } else f.floor = n; focus(); });
  along.addEventListener('click', () => { watch(picked); focus(); });
  become.addEventListener('click', () => { const id = picked; pick(null); cast.play(id); focus(); }); turnInto.addEventListener('click', () => { cast.play(follow); focus(); }); stop.addEventListener('click', () => { fly(); f.overview(f.p.y > 3 ? 1 : 0, quick); focus(); });

  const observe = {
    // On the way back the view you ask for (V) is the one you come back to.
    get back() { return on && (busy || !cast.now?.bodiless) ? before : null; },
    get on() { return !!cast.now?.bodiless; }, toggle, pick, watch, under, view: f, get picked() { return picked; }, get following() { return follow; },
    // Whether the roof is off just now.
    get cut() { return on && camera.taken === f && f.cut !== null; }, get above() { return on && camera.taken === f && f.above; },
    get focus() { return on ? focused : null; }, from: f_from,
    // For the sounds, the plan and the name of the room: under the lens, or with whoever you follow. From above, the floor you look at.
    get at() { if (!on) return null; const p = follow && focused; const y = p ? p.y : f.above ? FLOOR_Y[Math.min(1, f.floor)] : f.p.y > 2.8 ? 3 : 0; return Object.assign(place, { x: p ? p.x : f.p.x, z: p ? p.z : f.p.z, y, facing: camera.yaw + Math.PI, speed: 0 }); },
    get room() { return this.above ? null : roomAt(place.x, place.y + 0.5, place.z); },
    // Before the camera moves. go: input.read().
    step(dt, go) {
      if (!cast.now?.bodiless) { if (on) end(); return; } if (!on) step.enter();
      if (follow) {
        if (go.x || go.z || go.rise) fly();
        else { const p = there(follow); if (!p) fly(); else { head(p, v); const k = focused ? 1 - Math.exp(-dt * 6) : 1; focused ??= { x: 0, y: 0, z: 0, eye: 1.5, speed: 0 }; focused.x += (v.x - focused.x) * k; focused.z += (v.z - focused.z) * k; focused.y = p.y; focused.eye += (v.y - p.y - 0.12 - focused.eye) * k; } }
      }
      if (camera.taken === f) { f.step(dt, input.still ? null : go); camera.yaw = f.yaw; camera.pitch = f.pitch; }
    },
    // After it: the buttons.
    draw() {
      if (!on) return; const open = free(); bar.hidden = !open; menu.hidden = !open || !picked; const now = [follow, f.floor, document.documentElement.lang].join();
      if (now !== drawn) { drawn = now; bar.classList.toggle('with', !!follow); for (const b of floors) { b.hidden = !!follow; b.setAttribute('aria-pressed', +b.dataset.floor === f.floor); } turnInto.hidden = stop.hidden = !follow; turnInto.textContent = t('變成 {name}', { name: name(follow) }); }
      if (picked) {
        const p = there(picked); if (!p) return pick(null); if (!open) return; head(p, v).project(lens); const w = menu.offsetWidth, h = menu.offsetHeight, x = (v.x + 1) / 2 * innerWidth, y = (1 - v.y) / 2 * innerHeight; if (Math.abs(v.x) > 1.1 || Math.abs(v.y) > 1.1) return pick(null);
        menu.style.left = Math.max(14, Math.min(innerWidth - w - 14, x + 24 + w < innerWidth - 14 ? x + 24 : x - 24 - w)) + 'px'; menu.style.top = Math.max(70, Math.min(innerHeight - h - 90, y - h / 2)) + 'px';
      }
    },
  };
  return observe;
}
