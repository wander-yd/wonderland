// 你自己的歌：存在這個瀏覽器裏，排進唱片機，不會傳出去。
// The player's own songs for the record player. The files stay in this browser (IndexedDB, src/guest/store.js) and are never sent anywhere.
//
//   const own = createOwnSongs()
//   own.ready                      once the songs of earlier visits are known
//   own.list()                     [{ id, zh, own: true }], oldest first        own.level(id)  what brings it to the loudness of the others
//   await own.add(files, at)       { songs, wrong, kept }: the new ones, the names of files that hold no sound, whether all will be here next time. at(i): number i is being opened
//   await own.address(id)          where an <audio> element finds it. Only one is held at a time: the next one lets go of it
//   await own.remove(id)
import { openStore } from '../guest/store.js';
import { t } from '../words.js';

// 可以改：AIM 是每首歌調到多大聲（木屋自己的唱片也是這麼大聲），MOST 是最多放大幾倍，LONG 是超過幾分鐘、BIG 是超過多少 MB 就不量（手機的記憶體不夠），用 PLAIN 倍播放。
const AIM = 0.058, MOST = 3, LONG = 10, BIG = 60, PLAIN = 0.4, HZ = 8000;
export const isOwn = id => typeof id === 'string' && id.startsWith('song-');
export const nameOf = file => file.replace(/\.[^.]*$/, '').replace(/[_\s]+/g, ' ').trim().slice(0, 30) || '♪';

// How much louder or softer a song has to be. sides: its samples, left and right. What is nearly silent (a tenth of the usual) doesn't count.
export function levelOf(sides, hz = HZ) {
  const n = Math.round(hz * 0.4), blocks = []; for (let i = 0; i + n <= sides[0].length; i += n) { let sum = 0; for (const a of sides) for (let j = i; j < i + n; j++) sum += a[j] ** 2; blocks.push(sum / n / sides.length); }
  const mean = l => l.reduce((a, b) => a + b, 0) / l.length, all = blocks.length ? mean(blocks) : 0; if (!(all > 1e-9)) return 1; return Math.min(MOST, AIM / Math.sqrt(mean(blocks.filter(b => b >= all / 10))));
}
// Opens a file as the record player will. Refuses what this browser can't play. A long one is not measured: that would take too much memory.
async function look(file) {
  const src = URL.createObjectURL(file);
  try {
    const el = new Audio(); el.preload = 'metadata';
    const long = await new Promise((ok, no) => { const late = setTimeout(() => no(new Error('no answer')), 15000); el.onloadedmetadata = () => { clearTimeout(late); ok(el.duration); }; el.onerror = () => { clearTimeout(late); no(el.error ?? new Error('no sound')); }; el.src = src; });
    el.onerror = null; el.removeAttribute('src'); el.load(); if (!(long < LONG * 60) || file.size > BIG * 1e6) return PLAIN;
    try { const b = await new OfflineAudioContext(1, 1, HZ).decodeAudioData(await file.arrayBuffer()); return levelOf(Array.from({ length: Math.min(2, b.numberOfChannels) }, (_, i) => b.getChannelData(i))); } catch { return PLAIN; }
  } finally { URL.revokeObjectURL(src); }
}

export function createOwnSongs({ open = () => openStore(undefined, 'wonderland-songs'), test = look } = {}) {
  let store = null, rows = [], held = null, last = 0;
  const ready = (async () => { store = await open(); rows = await store.list(); })();
  return {
    ready, list: () => rows.map(({ id, name }) => ({ id, zh: name, own: true })), level: id => rows.find(r => r.id === id)?.level ?? 1,
    async add(files, at = () => {}) {
      await ready; const songs = [], wrong = []; let kept = true;
      for (const [i, file] of [...files].entries()) {
        at(i); let level; try { level = await test(file); } catch { wrong.push(file.name); continue; }
        const row = { id: 'song-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 8), name: nameOf(file.name), level, added: last = Math.max(Date.now(), last + 1) };
        kept = await store.add(row, file) && kept; rows.push(row); songs.push(row.id);
      }
      return { songs, wrong, kept };
    },
    async address(id) {
      if (held?.id === id) return held.src; await ready; const src = URL.createObjectURL(await store.file(id)); if (held) URL.revokeObjectURL(held.src); held = { id, src }; return src;
    },
    async remove(id) { await ready; rows = rows.filter(r => r.id !== id); if (held?.id === id) { URL.revokeObjectURL(held.src); held = null; } await store.remove(id); },
  };
}

// Its rows on the music page. on(): brings the sound with it when that is off.
export function addOwnSongs({ menu, music, own, on }) {
  let busy = false, says = null, about = null; const say = (zh, values) => { says = zh && [zh, values]; about = music.song; menu.refresh(); };      // about: the song that lay there then. With another one the words are old
  async function open(files) {
    if (busy || !files.length) return; busy = true; const was = music.song, playing = music.on;
    try {
      const { songs, wrong, kept } = await own.add(files, i => say('正在加入第 {n} 首，共 {all} 首…', { n: i + 1, all: files.length }));
      // Whoever chose something else meanwhile keeps it, and one that was taken away again doesn't play.
      const first = own.list().find(s => songs.includes(s.id))?.id; if (first && music.song === was && music.on === playing) { on(); music.play(first); }
      if (wrong.length) say(wrong.length === 1 ? '「{name}」打不開，這個瀏覽器播不了它' : '有 {n} 個檔案打不開，這個瀏覽器播不了它們', { name: wrong[0], n: wrong.length }); else say(kept ? null : '這些歌這次存不住，關閉頁面後要再加一次');
    } catch (e) { console.warn('The songs were not added:', e); say('沒加成，請再試一次'); } finally { busy = false; }
  }
  const input = Object.assign(document.createElement('input'), { type: 'file', hidden: true, multiple: true, accept: 'audio/*', id: 'own-songs' });
  input.addEventListener('change', () => { const files = [...input.files]; input.value = ''; open(files); }); document.body.append(input);
  menu.add({ is: 'own-song', kind: 'button', zh: '加入自己的歌', run: () => { if (!busy) input.click(); } });
  menu.add({ is: 'own-song-note', kind: 'text', get: () => t(...(busy || about === music.song) && says || [isOwn(music.failed) && !music.on ? '這首歌放不出來' : '只留在這個瀏覽器裏，不會傳出去。']) });
  menu.add({ is: 'own-song-remove', kind: 'button', zh: '移除這首歌', when: () => isOwn(music.song), run: () => { const id = music.song; music.leave(id); own.remove(id).catch(e => console.warn(e)).finally(() => menu.refresh()); } });
  own.ready.then(() => menu.refresh()).catch(e => console.warn('No songs of your own:', e));
}
