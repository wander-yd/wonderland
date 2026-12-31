// 在電視上看 YouTube：坐近電視、貼連結、播放、離開就暫停。
// YouTube on the television. Its own player lies exactly on the screen while you sit close and look straight at it.
// YouTube's rules (developers.google.com/youtube/terms/required-minimum-functionality): nothing may lie in front of the player, it has to be at least
// 200 x 200 points, and it may not go on playing out of sight. So it is only there while you watch; whoever would stand before it is not drawn; leaving pauses it.
//   watch.open('TV' or 'OVER', or by how you lie), watch.leave()     watch.step(dt) after the camera, which it moves       watch.aside(bodies) before a picture, watch.back() after it
//   watch.sofa          the little window with whoever sits with you (company.js), [x, y, w, h] in points while the lens is in there, or null; watch.paint(renderer, draw) draws only that
//   watch.look('TV' or 'OVER')      as close to any other programme; watch.shows: whether it is that
//   watch.shrink()      the player goes on, small, while you walk about; watch.floats: whether it does. It waits while something of ours would lie on it (busy)
//   watch.line(text), watch.play(disc)   puts a link behind the others; plays one from the shelf (discs.js)
//   watch.put(text)                 plays a link, or says what is wrong with it
import { keyOf, chord } from '../keys.js';
import { t, say } from '../words.js';
import { createDiscs } from './discs.js';
import { clamp, glide } from '../maths.js';
import { layout, small as float, stand } from './company.js';

// 可以改：FILL 是電視最多佔畫面多寬、多高（1 是全滿）；GLIDE 是坐近要幾秒；BAR 是下面留給連結那一行的高度；CORNER 是播放時留給兩個小按鈕的寬度；TUCK 是那一行收起來要幾秒。
const FILL = [0.94, 0.84], GLIDE = 0.8, BAR = 76, TOP = 14, CORNER = 56, TUCK = 0.3;
// 可以改：MOVE 是小窗出現或收起要幾秒；KEEP 是每幾秒記一次看到哪裏；AFTER 是播放清單播完一部之後，等幾秒沒有下一部才算播完。
const MOVE = 0.45, AFTER = 4, KEEP = 15;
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
export function createWatch({ discs = createDiscs(), lens, camera, tv, view, screens, lying = () => false, ready, near, wants, sofa = () => null, busy = () => false, free, settle = () => {}, room = () => {}, quick = false, lang = () => 'zh-Hant', changed = () => {} }) {
  let on = false, k = 0, now = null, frame = null, heard = false, waited = 0, says = '', rect = '', knock = 0, was = null, small = false, before = 'film', row = true, fresh = false, tuck = 0, at = 'TV', company = false, c = 0, plan = null, eye = null, shift = null, ended = false, over = 0, nowhere = '', mini = false, waits = false, went = false, show = false; const screen = () => screens()?.[at], WEST = [-1, 0, 0], UP = [0, 1, 0]; const hidden = [];
  const make = (tag, set = {}, ...kids) => { const e = Object.assign(document.createElement(tag), set); e.append(...kids); return e; };
  const input = say(say(make('input', { type: 'text', inputMode: 'url', autocomplete: 'off', spellcheck: false, enterKeyHint: 'go' }), '貼上連結', 'placeholder'), '貼上 YouTube 連結', 'aria-label');
  const tell = make('p'), away = say(make('a', { target: '_blank', rel: 'noopener', hidden: true }), '到 YouTube 看'), line = make('div', { hidden: true }, tell, away), play = say(make('button', { type: 'submit' }), '播放'), later = say(make('button', { type: 'button', onclick: () => watch.line(input.value) }), '排隊'); line.setAttribute('role', 'status');
  const bar = make('form', { id: 'watch', hidden: true }, line, input, play, later, say(make('button', { type: 'button', onclick: () => watch.leave() }), '離開')); view.after(bar);
  // While a video plays the row is away; these two stay, beside the player and never on it. A press anywhere beside the player also brings the row or sends it away.
  const button = (text, d, onclick) => { const b = say(make('button', { type: 'button', onclick }), text, 'aria-label'); b.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg>`; return b; };
  const corner = make('div', { id: 'corner', hidden: true }, button('離開', 'M6 6l12 12M18 6L6 18', () => watch.leave()), button('換影片', 'M10 14a4 4 0 0 0 6 0l3-3a4 4 0 0 0-6-6l-1 1M14 10a4 4 0 0 0-6 0l-3 3a4 4 0 0 0 6 6l1-1', () => { row = true; }), button('大家', 'M9 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6M3 19c0-4 2-6 6-6s6 2 6 6M16 11a2.5 2.5 0 1 0-1-4.800M17.500 13.500c2.300.4 3.500 2.300 3.500 5.500', () => { company = !company; if (company) settle(); mark(); }), button('邊走邊看', 'M3 5h18v14H3zM12 12h7v5h-7z', () => watch.shrink()), button('回到電視', 'M4 5h16v11H4zM8 20h8', () => watch.open(at)), button('換節目', 'M5 5l9 7-9 7zM18 5v14', () => { do tv.next(); while (tv.mode === 'tube' || tv.mode === 'off'); changed(); })); const mark = () => corner.children[2].setAttribute('aria-pressed', company); mark(); bar.after(corner);
  // What the device keeps for itself at the edges: the camera's hole, round corners.
  const kept = make('div', { id: 'edges' }); corner.after(kept); const edges = () => { const q = getComputedStyle(kept); return [q.paddingLeft, q.paddingTop, q.paddingRight, q.paddingBottom].map(v => parseFloat(v) || 0); };
  const open = () => row || !!says && says !== SMALL && says !== OPENING;
  addEventListener('click', e => { if (on && !show && now && frame && !says && !e.target.closest?.('#watch,#corner,#tube')) row = !row; });
  const speak = (text, link = null) => { says = text; tell.textContent = t(text); line.hidden = !text; input.hidden = !!text; later.hidden = !!text || !now; say(play, text && text !== OPENING ? '換一個' : '播放'); away.hidden = !link; if (link) away.href = link; };
  const order = (func, ...args) => frame?.contentWindow?.postMessage(JSON.stringify({ event: 'command', func, args, id: 1, channel: 'widget' }), SITE);
  // It is over: the player goes, and with it what YouTube would like you to watch next. A list goes on by itself, so that is over only when nothing follows.
  const finish = () => { const next = discs.going && discs.next; if (now) { now.from = 0; discs.keep(); } if (next) return insert(discs.put({ ...next, from: 0 })); drop(); over = 0; row = true; ended = on; if (!on) { stop(); if (tv.mode === 'tube') tv.set(before); } now = playing = null; spot = 0; discs.out(); Object.assign(tv.tube, { chosen: false, title: '' }); tv.tube.stamp++; };
  // Small no more: gone from the page, and the house has its corner back.
  const stop = () => { mini = waits = false; rect = ''; corner.hidden = true; document.body.classList.remove('floating'); if (frame) frame.style.visibility = 'hidden'; };
  const drop = () => { frame?.remove(); frame = null; heard = false; tv.tube.playing = false; };
  bar.addEventListener('submit', e => { e.preventDefault(); if (says) { if (says !== OPENING) { speak(''); input.focus(); } return; } watch.put(input.value); });
  // Every key belongs to the television while you watch: Escape, F and the walking keys leave it.
  addEventListener('keydown', e => { if (!on) return; e.stopImmediatePropagation(); const ours = e.target.closest?.('#watch,#corner'); if (e.repeat && !ours) return e.preventDefault(); if (keyOf(e) === 'menu') return watch.leave(); if (ours || chord(e)) return; if (['ahead', 'left', 'back', 'right', 'turnRight', 'use'].includes(keyOf(e))) { e.preventDefault(); watch.leave(); } }, true);
  // A click into the player takes the keys with it, for its own shortcuts, until you press beside it. The room itself takes no mouse and no finger meanwhile (.watching in index.html).
  // The player tells how it is going. This is what YouTube's own script (iframe_api) says and hears; a page that lets nobody else's scripts in can't load that one.
  addEventListener('message', e => {
    if (!frame || e.source !== frame.contentWindow || e.origin !== SITE) return; let m; try { m = typeof e.data === 'string' ? JSON.parse(e.data) : e.data; } catch { return; } if (!m?.event) return;
    if (!heard) { heard = true; if (says) speak(''); aloud(); if (!on && !mini) order('pauseVideo'); }
    const { info } = m, wrong = m.event === 'onError' ? info : info?.errorCode ?? null; if (wrong && typeof wrong !== 'object') { tv.tube.playing = false; over = 0; discs.drop(now); if (mini && !on) stop(); row = true; return speak(WRONG[wrong] ?? WRONG[5], there()); }
    if (typeof info?.currentTime === 'number') { spot = info.currentTime; if (performance.now() - saved > KEEP * 1000) remember(); } if (/^[\w-]{11}$/.test(info?.videoData?.video_id ?? '')) playing = info.videoData.video_id;
    const title = info?.videoData?.title; if (title && title !== tv.tube.title) { tv.tube.title = title; tv.tube.stamp++; }
    const state = m.event === 'onStateChange' ? info : info?.playerState; if (typeof state === 'number') { tv.tube.playing = state === 1; if (state === 0) spot = 0; if (state === 0 && (on && (company || discs.going && discs.next) || mini)) { if (now.list) over ||= AFTER; else return finish(); } else over = 0; if (state === 1) { if (says) speak(''); if (fresh) { fresh = false; row = false; aloud(); } if (!on && !mini || waits) order('pauseVideo'); } }
  });
  // Remembered in this browser only (discs.js): which video, and where in it. Nothing plays before you go to the television.
  let spot = 0, playing = null, saved = 0; const remember = () => { if (now) { if (now.list && playing) now.id = playing; Object.assign(now, { from: Math.floor(spot), title: tv.tube.title }); discs.keep(); } saved = performance.now(); };
  addEventListener('pagehide', () => { if (now && heard) remember(); }); document.addEventListener('visibilitychange', () => { if (document.hidden && now && heard) remember(); });
  // Into the player: it starts if you are there or it floats, otherwise when you come.
  const insert = disc => { now = disc; playing = null; spot = disc.from; row = fresh = true; ended = false; over = 0; Object.assign(tv.tube, { chosen: true, title: disc.title }); tv.tube.stamp++; if (watch.arrived || mini) start(); else { drop(); stop(); } };
  if (discs.now) { now = discs.now; spot = now.from; Object.assign(tv.tube, { chosen: true, title: now.title }); }
  const there = () => now.id ? `${SITE}/watch?v=${now.id}` : `${SITE}/playlist?list=${now.list}`;
  const volume = () => order('setVolume', Math.round(tv.loud * 100));
  // Whoever puts a video on wants to hear it, also with the house silent. Said when the player answers and again when it plays, since before it is ready it forgets. After that its own button decides.
  const aloud = () => { volume(); order('unMute'); };
  // Back from another tab the sound goes on but Chrome may leave the picture standing until the video is paused and played: so that is done here.
  document.addEventListener('visibilitychange', () => { if (document.hidden || !on && !mini || !frame || !tv.tube.playing) return; order('pauseVideo'); setTimeout(() => { if ((on || mini && !waits) && frame) order('playVideo'); }, 120); });
  function start() {
    drop(); small = false; speak(OPENING); waited = knock = 0;
    const alone = globalThis.crossOriginIsolated; if (alone && !('credentialless' in HTMLIFrameElement.prototype)) { speak('這個瀏覽器不讓 YouTube 放進這個網頁。', there()); return; }
    frame = make('iframe', { id: 'tube', allow: 'autoplay; encrypted-media; fullscreen; picture-in-picture', allowFullscreen: true, referrerPolicy: 'strict-origin-when-cross-origin', title: 'YouTube' }); if (alone) frame.credentialless = true;
    frame.src = addressOf({ ...now, id: playing ?? now.id, from: Math.floor(spot) }, { origin: location.origin, lang: lang() }); rect = ''; frame.style.visibility = 'hidden'; bar.before(frame);
  }
  // The screen on the page, in points. You look straight at it, so it is an upright rectangle and the player keeps its own size: nothing is stretched.
  function place(s) {
    const half = Math.tan(lens.fov * Math.PI / 360), { out = WEST, up = UP } = s, away = ['x', 'y', 'z'].map((v, i) => lens.position[v] - s.at[i]), along = v => away.reduce((n, q, i) => n + q * v[i], 0), a = innerHeight / 2 / half / along(out), w = s.w * a, h = s.h * a, x = innerWidth / 2 - w / 2 + (shift?.[0] ?? 0), y = innerHeight / 2 + along(up) * a - h / 2 + (shift?.[1] ?? 0);
    const to = [x, y, w, h].map(v => Math.round(v)); const as = to.join() + (c === 1); if (as === rect) return; rect = as; Object.assign(frame.style, { left: to[0] + 'px', top: to[1] + 'px', width: to[2] + 'px', height: to[3] + 'px' });
    const beside = innerWidth - to[0] - to[2] >= CORNER; under(!beside || c === 1, beside ? 10 : to[1] + to[3] + 10);
    // Too small to play: it waits, and goes on when there is room again.
    const now = to[2] < LEAST || to[3] < LEAST; if (now !== small) { small = now; if (small) { speak(SMALL); if (heard) order('pauseVideo'); else { drop(); was = null; } } else { speak(''); order('playVideo'); } }
  }
  const under = (flat, top) => { corner.classList.toggle('under', flat); corner.style.right = ''; corner.style.maxWidth = c === 1 && plan?.tube && plan.sofa[0] ? plan.sofa[2] - 14 + 'px' : ''; corner.style.top = `max(${Math.round(top)}px, env(safe-area-inset-top))`; };
  // Small while you walk about. Nothing of ours may lie on it, so it waits while the menu, the camera or the posing page is open, and goes on after that.
  function hover() {
    const to = busy() ? null : float([innerWidth, innerHeight], edges()); if (!to !== waits) { waits = !to; if (waits) { went = tv.tube.playing; order('pauseVideo'); } else if (went) order('playVideo'); }
    frame.style.visibility = waits ? 'hidden' : ''; corner.hidden = waits; if (!to) return; const as = 'small' + to.join(); if (as === rect) return; rect = as; const [x, y, w, h] = to.map(Math.round);
    Object.assign(frame.style, { left: x + 'px', top: y + 'px', width: w + 'px', height: h + 'px' }); corner.classList.add('under'); corner.style.top = y + h + 6 + 'px'; corner.style.right = innerWidth - x - w + 'px'; corner.style.maxWidth = '';
  }
  const unshift = () => { if (!shift) return; shift = null; lens.clearViewOffset(); room(); };
  // The lens goes over to the sofa. It stays where it is until somebody comes or goes or the window has another shape, and then it glides.
  function look(people, dt) {
    const [, , w, h] = plan.sofa, key = [people.map(p => p.id), people[0].facing.toFixed(1), Math.round(w), Math.round(h / 8)].join(); if (key === nowhere) return; nowhere = ''; if (eye?.key !== key) { const to = stand(people, w / h, free); if (!to) { nowhere = key; eye = null; return; } eye = { key, to, from: eye?.from ?? to.from, at: eye?.at ?? to.to }; }
    const n = 1 - Math.exp(-dt * 3); eye.from = eye.from.map((v, i) => v + (eye.to.from[i] - v) * n); eye.at = eye.at.map((v, i) => v + (eye.to.to[i] - v) * n);
    if (shift) { shift = null; lens.clearViewOffset(); } lens.position.set(...eye.from); lens.lookAt(...eye.at); lens.fov = eye.to.fov; lens.aspect = w / h; lens.updateProjectionMatrix();
  }
  const watch = {
    discs,
    get on() { return on; }, get playing() { return tv.tube.playing; }, get says() { return says; }, get frame() { return frame; }, get floats() { return mini; }, get shows() { return on && show; }, get film() { return !!frame && !show && (on || mini); }, get ended() { return ended; }, get company() { return company; }, get sofa() { return on && k === 1 && c === 1 && eye ? plan.sofa : null; }, get arrived() { return on && k === 1; },
    look: where => tv.mode === 'tube' ? watch.open(where) : tv.mode === 'off' && !tv.next() ? false : watch.open(where, true),
    open(where, any = false) {
      const to = (where ?? (lying() ? 'OVER' : 'TV')) === 'OVER' && tv.over && screens()?.OVER ? 'OVER' : 'TV'; if (on || !screens()?.[to]) return false; if (to !== at) { k = 0; if (mini) stop(); } at = to;
      ready(); show = any; corner.classList.toggle('any', show); if (tv.mode !== 'tube') before = tv.mode; if (!show) tv.set('tube'); on = true; was = null; ended = false; if (company && !show) settle(); row = !now && !show; tuck = row ? 0 : 1; if (!near() || quick) k = 1; camera.plain(); document.body.classList.add('watching'); if (now && !frame) speak(''); say(input, '貼上連結', 'placeholder'); view.focus({ preventScroll: true }); changed(); return true; },
    // The player goes on in a corner while you walk about.
    shrink() { if (!on || !watch.arrived || !frame || !heard || says || !float([innerWidth, innerHeight], edges())) return false; mini = true; waits = false; on = false; bar.hidden = true; rect = ''; document.body.classList.remove('watching'); document.body.classList.add('floating'); view.focus({ preventScroll: true }); changed(); return true; },
    leave() {
      if (!on && !mini) return; stop(); on = false; over = 0; bar.hidden = corner.hidden = true; document.body.classList.remove('watching'); if (!near() || quick) k = 0;
      if (now && heard) remember(); if (heard) { order('pauseVideo'); frame.style.visibility = 'hidden'; } else drop();      // one that doesn't listen can't be paused: it goes
      tv.tube.playing = false; if (says && says !== OPENING) speak(''); if (!now && tv.mode === 'tube') tv.set(before); view.focus({ preventScroll: true }); changed();
    },
    put(text) { const link = readLink(text); if (!link) { speak(String(text).trim() ? '這不是 YouTube 的影片連結。' : '先在 YouTube 複製影片連結，再貼到這裡。'); return false; } input.value = ''; input.blur(); insert(discs.put(link)); return true; },
    // The one in the player off the shelf.
    forget() { discs.drop(now); drop(); if (tv.mode === 'tube') tv.set(before); now = playing = null; spot = 0; Object.assign(tv.tube, { chosen: false, title: '' }); tv.tube.stamp++; },
    // One from the shelf; and one more behind the others, which also says that they are to follow each other.
    play(disc) { insert(discs.put(disc)); if (!mini && !on) watch.open(); },
    line(text) { const link = readLink(text); if (!link) return watch.put(text); discs.line(link); discs.going = true; input.value = ''; say(input, '排好了，再貼一個', 'placeholder'); return true; },
    step(dt) {
      if (lens.aspect !== innerWidth / innerHeight) { lens.aspect = innerWidth / innerHeight; lens.updateProjectionMatrix(); }      // the little window had its own
      if (over && (over -= dt) <= 0) finish();
      const s = screen(); if (on && (!s || at === 'OVER' && !tv.over || (show ? tv.mode === 'off' || tv.mode === 'tube' : tv.mode !== 'tube') || wants())) watch.leave(); if (!on && tv.mode !== 'tube' && frame) { drop(); stop(); } if (mini && !watch.arrived) hover();
      k = clamp(k + (on ? dt : -dt) / GLIDE, 0, 1); tv.tube.at = k ? at : null; if (!k || !s) { unshift(); c = 0; eye = null; return; } if (on) { later.hidden = !!says || !now; bar.hidden = !open() && says !== SMALL; tuck = clamp(tuck + (open() ? -dt : dt) / TUCK, 0, 1); if (!mini) corner.hidden = open() || tuck < 1 || !watch.arrived; }
      const e = glide(k), m = glide(tuck), size = [innerWidth, innerHeight], half = Math.tan(lens.fov * Math.PI / 360), [a, b] = [false, true].map(v => seatFor(s, size, lens.fov, v));
      // With company the player moves over, and the rest of the picture is a view of the sofa. Before there is a video there is nothing to move.
      const people = company && (frame && !small || ended) && on ? sofa() : null; plan = (people && layout(size, { row: BAR * (1 - m), edges: edges(), ended })) ?? (c ? plan : null); if (plan && !people && !on && ended) plan = null;
      c = plan ? clamp(c + (people && layout(size, { edges: edges(), ended }) ? dt : -dt) / (quick || ended ? 1e-6 : MOVE)) : 0; if (!c) eye = null;
      const go = plan?.tube ? glide(c) : 0, wide = 1 / (a.far + (b.far - a.far) * m), scale = wide + ((plan?.tube ? plan.tube[2] * 2 * half / s.w / innerHeight : wide) - wide) * go, far = 1 / scale, down = (a.down + (b.down - a.down) * m) * (1 - go);
      const { out = WEST, up = UP, most = Infinity } = s, d = Math.min(far, most), to = lens.position.clone().set(...s.at.map((v, i) => v + out[i] * d - up[i] * down)), q = lens.quaternion.clone(); lens.position.lerp(to, e);
      const [x, y, w, h] = plan?.tube ?? [0, 0, ...size]; if (go) { shift = [(x + w / 2 - innerWidth / 2) * go * e, (y + h / 2 - innerHeight / 2) * go * e]; lens.setViewOffset(...size, -shift[0], -shift[1], ...size); } else unshift();
      // Where there is no room to go that far, the lens sees wider instead. It looks straight at the screen, so nothing is stretched. The camera sets its own width again at every step.
      if (d < far) { lens.fov = Math.atan(half * (1 + (far / d - 1) * e)) * 360 / Math.PI; lens.updateProjectionMatrix(); }
      lens.up.set(...up); lens.lookAt(...['x', 'y', 'z'].map((v, i) => lens.position[v] - out[i])); lens.up.set(...UP); const straight = lens.quaternion.clone(); lens.quaternion.copy(q).slerp(straight, e);
      if (!watch.arrived) { if (frame && !mini) frame.style.visibility = 'hidden'; return; }
      if (show) { under(false, 10); return; } if (mini) { stop(); corner.style.right = ''; }
      if (!was) { was = true; if (now && !frame) start(); else if (frame) { volume(); order('playVideo'); } }
      if (frame) place(s); if (people && c === 1 && !small) look(people, dt); else eye = null;
      if (ended) under(true, 10);
      if (!frame) return; frame.style.visibility = small ? 'hidden' : ''; if (small) return;
      if (!heard) { waited += dt; if ((knock -= dt) <= 0) { knock = 0.4; frame.contentWindow?.postMessage(JSON.stringify({ event: 'listening', id: 1, channel: 'widget' }), SITE); } if (waited > WAIT) { drop(); speak('YouTube 沒有回應，請看看有沒有上網。', there()); } }
    },
    // Whoever is between you and the screen, or in your face on the way there, is left out of this picture only.
    aside(bodies) { if (!k || watch.sofa) return; const s = screen(), { x, y, z } = lens.position; for (const b of bodies) if (b?.visible && (b.isMesh && k === 1 || Math.hypot(b.position.x - x, b.position.z - z) < 0.7 || k === 1 && s && at === 'OVER' && Math.hypot(b.position.x - s.at[0], b.position.z - s.at[2]) < 2.6 || k === 1 && s && at === 'TV' && b.position.x > x - 0.4 && Math.abs(b.position.z - s.at[2]) < s.w / 2 + 0.7)) { b.visible = false; hidden.push(b); } },
    // Behind the player and round it nothing is drawn: it is dark as in a cinema, and the little window costs less than the whole room did.
    paint(renderer, draw) { if (!watch.sofa) return draw(); const [x, y, w, h] = plan.sofa, box = [x, innerHeight - y - h, w, h]; renderer.clear(); renderer.setViewport(...box); renderer.setScissor(...box); renderer.setScissorTest(true); try { draw(); } finally { renderer.setScissorTest(false); renderer.setViewport(0, 0, innerWidth, innerHeight); renderer.setScissor(0, 0, innerWidth, innerHeight); } },
    back() { for (const b of hidden.splice(0)) b.visible = true; },
  };
  return watch;
}
