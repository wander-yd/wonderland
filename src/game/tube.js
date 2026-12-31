// 在電視上看 YouTube：坐近電視、貼連結、播放、離開就暫停。
// YouTube on the television. Its own player lies exactly on the screen while you sit close and look straight at it.
// YouTube's rules (developers.google.com/youtube/terms/required-minimum-functionality): nothing may lie in front of the player, it has to be at least
// 200 x 200 points, and it may not go on playing out of sight. So it is only there while you watch; whoever would stand before it is not drawn; leaving pauses it.
//   watch.open('TV' or 'OVER', or by how you lie), watch.leave()     watch.step(dt) after the camera, which it moves       watch.aside(bodies) before a picture, watch.back() after it
//   watch.put(text)                 plays a link, or says what is wrong with it
import { keyOf, chord } from '../keys.js';
import { t, say } from '../words.js';
import { clamp } from '../maths.js';

// 可以改：FILL 是電視最多佔畫面多寬、多高（1 是全滿）；GLIDE 是坐近要幾秒；BAR 是下面留給連結那一行的高度；CORNER 是播放時留給兩個小按鈕的寬度；TUCK 是那一行收起來要幾秒。
const FILL = [0.94, 0.84], GLIDE = 0.8, BAR = 76, TOP = 14, CORNER = 56, TUCK = 0.3;
const OPENING = '正在打開 YouTube…', SMALL = '畫面太小，YouTube 不能播放。請把手機橫過來或把視窗拉大。';
const SITE = 'https://www.youtube.com', LEAST = 200, WAIT = 15;       // WAIT: seconds until it says that YouTube does not answer

// What a link says: { id, list, from }, or null. It takes the usual links, short ones, Shorts, live ones, playlists, and the bare 11 letters.
export function readLink(text) {
  text = String(text ?? '').trim(); text = /https?:\/\/\S+/i.exec(text)?.[0] ?? text; if (/^[\w-]{11}$/.test(text)) return { id: text, list: null, from: 0 };
  let u; try { u = new URL(/^https?:\/\//i.test(text) ? text : 'https://' + text); } catch { return null; }
  const host = u.hostname.toLowerCase().replace(/^(www|m|music)\./, ''), parts = u.pathname.split('/').filter(Boolean), q = u.searchParams; let id = null;
  if (host === 'youtu.be') id = parts[0]; else if (host === 'youtube.com' || host === 'youtube-nocookie.com') id = ['shorts', 'live', 'embed', 'v'].includes(parts[0]) ? parts[1] : q.get('v'); else return null;
  if (!/^[\w-]{11}$/.test(id ?? '')) id = null; const list = /^[\w-]{2,}$/.test(q.get('list') ?? '') ? q.get('list') : null; if (!id && !list) return null;
  const m = /^(?:(\d+)h)?(?:(\d+)m)?(?:(\d+)s?)?$/.exec(q.get('t') ?? q.get('start') ?? ''), from = m ? (+m[1] || 0) * 3600 + (+m[2] || 0) * 60 + (+m[3] || 0) : 0; return { id, list, from };
}
export function addressOf({ id, list, from }, { origin, lang }) {
  const q = new URLSearchParams({ enablejsapi: 1, playsinline: 1, autoplay: 1, rel: 0, hl: lang }); if (/^https?:/.test(origin)) q.set('origin', origin); if (from) q.set('start', from); if (list) { q.set('list', list); q.set('listType', 'playlist'); }
  return `${SITE}/embed/${id ?? 'videoseries'}?${q}`;
}
// Where the lens has to be, straight before a screen of w by h metres, for it to fill the free part of the picture. Returns how far away, and how much lower than its middle.
// tucked: the row with the link is away. Then two small buttons need room beside the player, or under it where the picture is not wide enough.
export function seatFor({ w, h }, [W, H], fov, tucked = false) {
  const half = Math.tan(fov * Math.PI / 360), beside = tucked && W - H * 0.97 * w / h >= 2 * CORNER, top = beside ? 0 : tucked ? 8 : TOP, bar = beside ? 0 : tucked ? CORNER : BAR;
  const high = beside ? 0.97 : Math.min(tucked ? 1 : FILL[1], (H - top - bar) / H), far = Math.max(h / (2 * half * high), w / (2 * half * (W / H) * Math.max(FILL[0], Math.min(1, 362 / W))));      // a narrow phone needs its whole width for 200 points of height
  return { far, down: (bar - top) / 2 / H * 2 * half * far };
}
const WRONG = { 2: '這個連結不對，請再貼一次。', 5: 'YouTube 在這裡放不出這部影片。', 100: '找不到這部影片，可能已經刪除或設成私人。', 101: '這部影片的主人只准在 YouTube 上播放。', 153: 'YouTube 認不出這個網頁，所以不播放。' }; WRONG[150] = WRONG[101];

// What the screen shows while nobody watches: what is waiting there.
export function card(g, w, h, { title, chosen }) {
  const q = g.createLinearGradient(0, 0, 0, h); q.addColorStop(0, '#171b26'); q.addColorStop(1, '#0c0e14'); g.fillStyle = q; g.fillRect(0, 0, w, h); g.textAlign = 'center'; g.fillStyle = '#f4efe6';
  if (chosen) { g.fillStyle = '#ffffff1c'; g.beginPath(); g.arc(w / 2, h * 0.41, h * 0.12, 0, 7); g.fill(); g.fillStyle = '#f4efe6'; }
  if (chosen) for (const e of [-1, 1]) g.fillRect(w / 2 + e * h * 0.032 - h * 0.013, h * 0.36, h * 0.026, h * 0.1); 
  g.font = `600 ${h * 0.058}px system-ui, sans-serif`; let line = title || 'YouTube'; while (g.measureText(line).width > w * 0.84) line = line.slice(0, -2).trimEnd() + '…'; g.fillText(line, w / 2, h * (chosen ? 0.66 : 0.52));
}

// screens(): { TV, OVER }, each { at, w, h, out, up, most }: the middle, the size, where the picture faces and which way is up on it (west and upright if not said), and how far away the lens may go. Or nothing. lying(): whether you lie under OVER. ready(): shuts whatever else is open. near(): whether you are in the room.
export function createWatch({ lens, camera, tv, view, screens, lying = () => false, ready, near, wants, sound, quick = false, lang = () => 'zh-Hant', changed = () => {} }) {
  let on = false, k = 0, now = null, frame = null, heard = false, waited = 0, says = '', rect = '', knock = 0, was = null, small = false, before = 'film', row = true, fresh = false, tuck = 0, at = 'TV'; const screen = () => screens()?.[at], WEST = [-1, 0, 0], UP = [0, 1, 0]; const hidden = [];
  const make = (tag, set = {}, ...kids) => { const e = Object.assign(document.createElement(tag), set); e.append(...kids); return e; };
  const input = say(say(make('input', { type: 'text', inputMode: 'url', autocomplete: 'off', spellcheck: false, enterKeyHint: 'go' }), '貼上連結', 'placeholder'), '貼上 YouTube 連結', 'aria-label');
  const tell = make('p'), away = say(make('a', { target: '_blank', rel: 'noopener', hidden: true }), '到 YouTube 看'), line = make('div', { hidden: true }, tell, away), play = say(make('button', { type: 'submit' }), '播放'); line.setAttribute('role', 'status');
  const bar = make('form', { id: 'watch', hidden: true }, line, input, play, say(make('button', { type: 'button', onclick: () => watch.leave() }), '離開')); view.after(bar);
  // While a video plays the row is away; these two stay, beside the player and never on it. A press anywhere beside the player also brings the row or sends it away.
  const button = (text, d, onclick) => { const b = say(make('button', { type: 'button', onclick }), text, 'aria-label'); b.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg>`; return b; };
  const corner = make('div', { id: 'corner', hidden: true }, button('離開', 'M6 6l12 12M18 6L6 18', () => watch.leave()), button('換影片', 'M10 14a4 4 0 0 0 6 0l3-3a4 4 0 0 0-6-6l-1 1M14 10a4 4 0 0 0-6 0l-3 3a4 4 0 0 0 6 6l1-1', () => { row = true; })); bar.after(corner);
  const open = () => row || !!says && says !== SMALL && says !== OPENING;
  addEventListener('click', e => { if (on && now && frame && !says && !e.target.closest?.('#watch,#corner,#tube')) row = !row; });
  const speak = (text, link = null) => { says = text; tell.textContent = t(text); line.hidden = !text; input.hidden = !!text; say(play, text && text !== OPENING ? '換一個' : '播放'); away.hidden = !link; if (link) away.href = link; };
  const order = (func, ...args) => frame?.contentWindow?.postMessage(JSON.stringify({ event: 'command', func, args, id: 1, channel: 'widget' }), SITE);
  const drop = () => { frame?.remove(); frame = null; heard = false; tv.tube.playing = false; };
  bar.addEventListener('submit', e => { e.preventDefault(); if (says) { if (says !== OPENING) { speak(''); input.focus(); } return; } watch.put(input.value); });
  // Every key belongs to the television while you watch: Escape, F and the walking keys leave it.
  addEventListener('keydown', e => { if (!on) return; e.stopImmediatePropagation(); const ours = e.target.closest?.('#watch,#corner'); if (e.repeat && !ours) return e.preventDefault(); if (keyOf(e) === 'menu') return watch.leave(); if (ours || chord(e)) return; if (['ahead', 'left', 'back', 'right', 'turnRight', 'use'].includes(keyOf(e))) { e.preventDefault(); watch.leave(); } }, true);
  // A click into the player takes the keys with it, for its own shortcuts, until you press beside it. The room itself takes no mouse and no finger meanwhile (.watching in index.html).
  // The player tells how it is going. This is what YouTube's own script (iframe_api) says and hears; a page that lets nobody else's scripts in can't load that one.
  addEventListener('message', e => {
    if (!frame || e.source !== frame.contentWindow || e.origin !== SITE) return; let m; try { m = typeof e.data === 'string' ? JSON.parse(e.data) : e.data; } catch { return; } if (!m?.event) return;
    if (!heard) { heard = true; if (says) speak(''); volume(); if (!on) order('pauseVideo'); }
    const { info } = m, wrong = m.event === 'onError' ? info : info?.errorCode ?? null; if (wrong && typeof wrong !== 'object') { tv.tube.playing = false; row = true; return speak(WRONG[wrong] ?? WRONG[5], there()); }
    const title = info?.videoData?.title; if (title && title !== tv.tube.title) { tv.tube.title = title; tv.tube.stamp++; }
    const state = m.event === 'onStateChange' ? info : info?.playerState; if (typeof state === 'number') { tv.tube.playing = state === 1; if (state === 1) { if (says) speak(''); if (fresh) { fresh = false; row = false; } if (!on) order('pauseVideo'); } }
  });
  const there = () => now.id ? `${SITE}/watch?v=${now.id}` : `${SITE}/playlist?list=${now.list}`;
  const volume = () => { order('setVolume', Math.round(tv.loud * 100)); order(sound() ? 'unMute' : 'mute'); };
  function start() {
    drop(); small = false; speak(OPENING); waited = knock = 0;
    const alone = globalThis.crossOriginIsolated; if (alone && !('credentialless' in HTMLIFrameElement.prototype)) { speak('這個瀏覽器不讓 YouTube 放進這個網頁。', there()); return; }
    frame = make('iframe', { id: 'tube', allow: 'autoplay; encrypted-media; fullscreen; picture-in-picture', allowFullscreen: true, referrerPolicy: 'strict-origin-when-cross-origin', title: 'YouTube' }); if (alone) frame.credentialless = true;
    frame.src = addressOf(now, { origin: location.origin, lang: lang() }); rect = ''; frame.style.visibility = 'hidden'; bar.before(frame);
  }
  // The screen on the page, in points. You look straight at it, so it is an upright rectangle and the player keeps its own size: nothing is stretched.
  function place(s) {
    const half = Math.tan(lens.fov * Math.PI / 360), { out = WEST, up = UP } = s, away = ['x', 'y', 'z'].map((v, i) => lens.position[v] - s.at[i]), along = v => away.reduce((n, q, i) => n + q * v[i], 0), a = innerHeight / 2 / half / along(out), w = s.w * a, h = s.h * a, x = innerWidth / 2 - w / 2, y = innerHeight / 2 + along(up) * a - h / 2;
    const to = [x, y, w, h].map(v => Math.round(v)); if (to.join() === rect) return; rect = to.join(); Object.assign(frame.style, { left: to[0] + 'px', top: to[1] + 'px', width: to[2] + 'px', height: to[3] + 'px' });
    const beside = innerWidth - to[0] - to[2] >= CORNER; corner.classList.toggle('under', !beside); corner.style.top = beside ? '' : to[1] + to[3] + 8 + 'px';
    // Too small to play: it waits, and goes on when there is room again.
    const now = to[2] < LEAST || to[3] < LEAST; if (now !== small) { small = now; if (small) { speak(SMALL); if (heard) order('pauseVideo'); else { drop(); was = null; } } else { speak(''); order('playVideo'); } }
  }
  const watch = {
    get on() { return on; }, get playing() { return tv.tube.playing; }, get says() { return says; }, get frame() { return frame; }, get arrived() { return on && k === 1; },
    open(where) {
      const to = (where ?? (lying() ? 'OVER' : 'TV')) === 'OVER' && tv.over && screens()?.OVER ? 'OVER' : 'TV'; if (on || !screens()?.[to]) return false; if (to !== at) k = 0; at = to;
      ready(); if (tv.mode !== 'tube') before = tv.mode; tv.set('tube'); on = true; was = null; row = !now; tuck = row ? 0 : 1; if (!near() || quick) k = 1; camera.plain(); document.body.classList.add('watching'); if (now && !frame) speak(''); view.focus({ preventScroll: true }); changed(); return true; },
    leave() {
      if (!on) return; on = false; bar.hidden = corner.hidden = true; document.body.classList.remove('watching'); if (!near() || quick) k = 0;
      if (heard) { order('pauseVideo'); frame.style.visibility = 'hidden'; } else drop();      // one that doesn't listen can't be paused: it goes
      tv.tube.playing = false; if (says && says !== OPENING) speak(''); if (!now && tv.mode === 'tube') tv.set(before); view.focus({ preventScroll: true }); changed();
    },
    put(text) { const link = readLink(text); if (!link) { speak(String(text).trim() ? '這不是 YouTube 的影片連結。' : '先在 YouTube 複製影片連結，再貼到這裡。'); return false; } now = link; row = fresh = true; tv.tube.title = ''; tv.tube.chosen = true; tv.tube.stamp++; input.value = ''; input.blur(); if (watch.arrived) start(); else drop(); return true; },
    step(dt) {
      const s = screen(); if (on && (!s || at === 'OVER' && !tv.over || tv.mode !== 'tube' || wants())) watch.leave(); if (!on && tv.mode !== 'tube' && frame) drop();
      k = clamp(k + (on ? dt : -dt) / GLIDE, 0, 1); tv.tube.at = k ? at : null; if (!k || !s) return; if (on) { bar.hidden = !open() && says !== SMALL; tuck = clamp(tuck + (open() ? -dt : dt) / TUCK, 0, 1); corner.hidden = open() || tuck < 1 || !watch.arrived; }
      const e = k * k * (3 - 2 * k), m = tuck * tuck * (3 - 2 * tuck), size = [innerWidth, innerHeight], [a, b] = [false, true].map(v => seatFor(s, size, lens.fov, v)), far = a.far + (b.far - a.far) * m, down = a.down + (b.down - a.down) * m;
      const { out = WEST, up = UP, most = Infinity } = s, d = Math.min(far, most), to = lens.position.clone().set(...s.at.map((v, i) => v + out[i] * d - up[i] * down)), q = lens.quaternion.clone(); lens.position.lerp(to, e);
      // Where there is no room to go that far, the lens sees wider instead. It looks straight at the screen, so nothing is stretched. The camera sets its own width again at every step.
      if (d < far) { const half = Math.tan(lens.fov * Math.PI / 360); lens.fov = Math.atan(half * (1 + (far / d - 1) * e)) * 360 / Math.PI; lens.updateProjectionMatrix(); }
      lens.up.set(...up); lens.lookAt(...['x', 'y', 'z'].map((v, i) => lens.position[v] - out[i])); lens.up.set(...UP); const straight = lens.quaternion.clone(); lens.quaternion.copy(q).slerp(straight, e);
      if (!watch.arrived) { if (frame) frame.style.visibility = 'hidden'; return; }
      if (!was) { was = true; if (now && !frame) start(); else if (frame) { volume(); order('playVideo'); } }
      if (!frame) return; place(s); if (!frame) return; frame.style.visibility = small ? 'hidden' : ''; if (small) return;
      if (!heard) { waited += dt; if ((knock -= dt) <= 0) { knock = 0.4; frame.contentWindow?.postMessage(JSON.stringify({ event: 'listening', id: 1, channel: 'widget' }), SITE); } if (waited > WAIT) { drop(); speak('YouTube 沒有回應，請看看有沒有上網。', there()); } }
    },
    // Whoever is between you and the screen, or in your face on the way there, is left out of this picture only.
    aside(bodies) { if (!k) return; const s = screen(), { x, y, z } = lens.position; for (const b of bodies) if (b?.visible && (b.isMesh && k === 1 || Math.hypot(b.position.x - x, b.position.z - z) < 0.7 || k === 1 && s && at === 'OVER' && Math.hypot(b.position.x - s.at[0], b.position.z - s.at[2]) < 2.6 || k === 1 && s && at === 'TV' && b.position.x > x - 0.4 && Math.abs(b.position.z - s.at[2]) < s.w / 2 + 0.7)) { b.visible = false; hidden.push(b); } },
    back() { for (const b of hidden.splice(0)) b.visible = true; },
  };
  return watch;
}
