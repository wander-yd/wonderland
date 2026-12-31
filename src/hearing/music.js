// 音樂：唱片機放的歌，還有很淡的背景音樂。
// Music: the songs of the record player in the living room, heard from where it stands, and a faint score that comes from nowhere, with long silences between.
// A song plays while it arrives (an <audio> element); it is never held in memory as a whole.
//
//   const music = createMusic({ song, chosen })       song: which one lies on it. chosen(id): told when another is put on
//   music.on, music.song, music.play(id), music.stop(), music.toggle()
//   music.songs()                                      all there are: SONGS, then the player's own (own-songs.js)
//   music.leave(id)                                    this one is about to go: the first of the house lies there, and nothing plays
//   music.plug(ctx, air)                               once there is sound
//   music.step(dt, { music, score, on })               how loud both are, 0 to 1. on: whether anything may be heard now
//   music.turn(dt, moving)                             the record goes round and the arm follows the groove
import { RECORD, SWING } from './record-player.js';
import { isOwn } from './own-songs.js';

// 可以改：唱片的清單，照這個次序一首接一首放。加歌：檔案放進 sounds/music，這裏加一行，來源寫進 sounds/credits.txt。
export const SONGS = [
  { id: 'ai-piano', zh: '輕輕的鋼琴' }, { id: 'ai-cello', zh: '大提琴和鋼琴' }, { id: 'ai-guitar', zh: '木吉他' },
  { id: 'bach', zh: '巴哈，詠嘆調' }, { id: 'guitar-1', zh: '吉他一' }, { id: 'guitar-2', zh: '吉他二' },
  { id: 'lac', zh: 'Barque sur le lac', own: true }, { id: 'coin', zh: 'Un coin loin du monde', own: true }, { id: 'dave', zh: 'The town where Dave lived', own: true },
  { id: 'lofi-chill', zh: 'Chill Lofi', own: true }, { id: 'lofi-moody', zh: 'Moody Lofi', own: true }, { id: 'lofi', zh: 'Lofi', own: true },
];
// 可以改：SHORT 是短歌至少重複放到幾秒才換下一首；REST 是背景音樂每次之間安靜幾秒，[最短, 最長]；FAINT 是背景音樂最大聲時有多大聲。
const SHORT = 150, REST = [70, 160], FAINT = 0.35, LOUD = 2.2, REACH = 3.2, ROUND = 33.3 / 60 * Math.PI * 2;

export function createMusic({ song = SONGS[0].id, chosen = () => {}, own = null } = {}) {
  let air = null, ctx = null, on = false, now = SONGS.some(s => s.id === song) || own && isOwn(song) ? song : SONGS[0].id, disc = null, score = null, been = 0, rest = 25, angle = 0, speed = 0, swing = 0, failed = null, may = true, turn = 0, playing = '';
  const mine = () => own?.list() ?? [];
  const file = id => new URL(`../../sounds/music/${id}.mp3`, import.meta.url).href;
  function deck(reach, ended) {
    const el = new Audio(), voice = air.voice(reach); el.preload = 'none'; ctx.createMediaElementSource(el).connect(voice.in); el.addEventListener('ended', ended); return { el, voice };
  }
  // A page that was opened by a touch may play; if a song does not come, the record stands still again.
  const start = (d, id, none) => {
    if (d === disc) turn++; if (!isOwn(id)) return put(d, id, file(id), none);
    // A song of the player's own comes out of the browser's storage first. Meanwhile somebody may have chosen another one, or stopped it.
    const t = turn; d.el.pause(); own.address(id).then(src => { if (t !== turn || !on) return; put(d, id, src, none); if (!may) d.el.pause(); }, e => { if (t !== turn) return; failed = id; console.warn('A song did not play.', id, e); none(); });
  };
  const put = (d, id, src, none) => { if (d.el.src !== src) d.el.src = src; if (d === disc) playing = src; d.el.currentTime = 0; d.el.play().catch(e => { if (e.name !== 'AbortError') { failed = id; console.warn('A song did not play.', id, e); none(); } }); };
  // The house's songs follow one another, and so do your own: a calm evening of yours is not broken by ours.
  const after = id => { const l = isOwn(id) ? mine() : SONGS; return (l[(l.findIndex(s => s.id === id) + 1) % l.length] ?? SONGS[0]).id; };
  function ended() { const again = !isOwn(now) && (been += disc.el.duration || SHORT) < SHORT; if (!again) { been = 0; now = after(now); chosen(now); } start(disc, now, fail); }
  // It can't be played: the record stands still, and the menu hears of it.
  const fail = () => { failed = now; music.stop(); chosen(now); };
  const music = {
    get on() { return on; }, get song() { return now; }, get failed() { return failed; },
    play(id = now) { if (id !== now) { now = id; chosen(id); } on = true; been = 0; failed = null; if (!air) return; if (!disc) { disc = deck(REACH, ended); disc.el.addEventListener('error', () => { if (on && disc.el.src === playing) fail(); }); } if (may) start(disc, now, fail); },
    songs: () => [...SONGS, ...mine()],
    leave(id) { if (now !== id) return; music.stop(); now = SONGS[0].id; chosen(now); },
    stop() { on = false; disc?.el.pause(); }, toggle() { on ? music.stop() : music.play(); },
    plug(c, a) { ctx = c; air = a; if (on) music.play(); },
    // Paused as well as silent when nothing may be heard: a hidden page, or the sound switched off.
    hush(quiet) { if (may === !quiet) return; may = !quiet; for (const d of [disc, score]) if (d) { if (quiet) d.el.pause(); else if (d === disc ? on : d.el.currentTime > 0 && !d.el.ended) { if (!d.el.src) start(d, now, fail); else d.el.play().catch(() => {}); } } if (!quiet && on && !disc && air) music.play(); },
    step(dt, { music: loud, score: faint }) {
      if (!air) return; disc?.voice.set(RECORD.at, on ? loud * LOUD * (own && isOwn(now) ? own.level(now) : 1) : 0);
      // The score waits while a record plays, and between two times.
      const wanted = faint > 0 && !on && may; if (score) score.voice.set(null, wanted ? faint * FAINT : 0);
      if (!wanted || score && !score.el.paused) return; if ((rest -= dt) > 0) return;
      score ??= deck(1, () => {}); rest = REST[0] + (REST[1] - REST[0]) * Math.random(); start(score, 'score', () => {});
    },
    turn(dt, moving) {
      speed += ((on ? ROUND : 0) - speed) * (1 - Math.exp(-dt * 2.5)); const long = disc?.el.duration, k = on ? SWING[0] + (SWING[1] - SWING[0]) * (long ? disc.el.currentTime / long : 0) : 0, to = k - swing;
      if (speed < 0.01 && Math.abs(to) < 0.001) return; swing += to * (1 - Math.exp(-dt * 3)); angle = (angle - speed * dt) % (Math.PI * 2); moving.get('record').turn(0, angle, 0); moving.get('arm').turn(0, -swing, 0);
    },
    state: () => ({ on, song: now, at: disc?.el.currentTime ?? 0, loud: disc?.voice.gain.value ?? 0, score: score && !score.el.paused ? score.voice.gain.value : 0 }),
  };
  // The song that was on last time may be gone from the browser.
  own?.ready.catch(() => {}).then(() => { if (isOwn(now) && !mine().some(s => s.id === now)) { now = SONGS[0].id; if (on) music.play(); } });
  return music;
}
