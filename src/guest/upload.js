// 「上傳你的模型」的按鈕，和把檔案拖進畫面。
// Lets a player bring their own model: choose a file (or drop it on the page), and walk around as it.
// The file is kept in this browser only (store.js). The rows sit under 「你是」 on the 角色 page of the menu.
import { EYE } from '../camera.js';
import { openModel, check, Refused } from './load.js';
import { createFigure, TALL } from './figure.js';
import { openStore } from './store.js';
import { t } from '../words.js';

const nameOf = file => file.name.replace(/\.[^.]*$/, '').replace(/[_\s]+/g, ' ').trim().slice(0, 24) || t('我的模型');

export async function addGuests({ cast, menu, world, camera, rest, calm = 1, asked = null, touch = false }) {
  const guests = new Map(), opening = openStore(); let store = null, busy = false, says = null;   // guests: id -> { row, figure }
  const now = () => guests.get(cast.who), say = (zh, values) => { says = zh && [zh, values]; menu.refresh(); };

  // ready: a figure that is already made, right after the upload.
  function add(row, ready = null) {
    const g = { row, figure: ready }; guests.set(row.id, g);
    cast.add({ id: row.id, zh: row.name, load: async () => {
      if (!g.figure) { const file = await store.file(row.id); g.figure = createFigure(await openModel(await file.arrayBuffer()), world, { height: row.height, turn: row.turn, calm }); }
      return g.figure;
    } });
  }
  async function upload(file) {
    if (busy || !file) return; busy = true; await opening.then(s => { store = s; }); say('正在打開「{name}」…', { name: nameOf(file) });
    let figure = null, added = false;
    try {
      check(file.name, file.size, new Uint8Array(await file.slice(0, 32).arrayBuffer()));
      figure = createFigure(await openModel(await file.arrayBuffer()), world, { calm });
      const row = { id: 'guest-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6), name: nameOf(file), height: figure.height, turn: 0, added: Date.now() }, kept = await store.add(row, file);
      add(row, figure); added = true; await cast.play(row.id);
      say(kept ? '' : '這個瀏覽器存不下這個檔案，關閉頁面後要再上傳一次');
    } catch (e) { if (!(e instanceof Refused)) console.warn('The model did not open:', e); if (!added) figure?.dispose(); say(...(e instanceof Refused ? e.says : ['這個檔案打不開，可能已損壞，請重新匯出再試'])); }
    finally { busy = false; }
  }
  let timer = 0; const keep = (g, more) => { Object.assign(g.row, more); clearTimeout(timer); timer = setTimeout(() => store.change(g.row).catch(e => console.warn(e)), 150); };
  function resize(cm) {
    const g = now(); if (!g?.figure) return; g.figure.resize(cm / 100); keep(g, { height: cm / 100 });
    const { eye } = g.figure; cast.now.eye = camera.tall = eye; camera.up = eye / EYE; if (!rest.seat) camera.eye = eye;      // you look from your new height
  }
  function turnRound() { const g = now(), a = (g.row.turn + Math.PI / 2) % (2 * Math.PI); g.figure.turn(a); keep(g, { turn: a }); }
  async function remove() {
    const g = now(), { id } = g.row; clearTimeout(timer);
    await cast.remove(id); if (cast.who === id) return;                // someone is just being switched
    guests.delete(id); g.figure?.dispose(); await store.remove(id).catch(e => console.warn(e)); menu.refresh();
  }

  const input = Object.assign(document.createElement('input'), { type: 'file', hidden: true }); if (!touch) input.accept = '.vrm,.glb';      // phones often don't know .vrm and would grey it out
  input.addEventListener('change', () => { const [file] = input.files; input.value = ''; upload(file); }); document.body.append(input);
  addEventListener('dragover', e => { if (e.dataTransfer?.types.includes('Files')) e.preventDefault(); });
  addEventListener('drop', e => { if (e.dataTransfer?.files.length) { e.preventDefault(); menu.open(); menu.show('walk'); upload(e.dataTransfer.files[0]); } });

  const row = item => menu.add({ tab: 'walk', ...item }), mine = () => !!now()?.figure;
  row({ kind: 'button', zh: '上傳你的模型', run: () => { if (!busy) input.click(); } });
  row({ kind: 'text', when: () => !!says, get: () => t(...says) });
  row({ kind: 'text', when: () => !says && !mine(), get: () => '可用 .vrm 或 .glb 檔。模型只存在這個瀏覽器，不會傳到網上，其他人看不到。' });
  row({ kind: 'slider', zh: '身高', when: mine, range: () => [TALL.min * 100, TALL.max * 100, 1], get: () => Math.round(now().figure.height * 100), set: resize });
  row({ kind: 'text', when: mine, get: () => t(now().figure.person ? '{name}：{cm} 公分' : '{name}：{cm} 公分。這個模型沒有認得出的人形骨架，所以會整個移動', { name: now().row.name, cm: Math.round(now().figure.height * 100) }) });
  row({ kind: 'button', zh: '方向不對？轉 90 度', when: () => mine() && !now().figure.person, run: () => { turnRound(); } });
  row({ kind: 'button', zh: '移除這個模型', when: mine, run: remove });

  store = await opening; for (const r of await store.list()) add(r);
  if (guests.has(asked)) try { await cast.play(asked); } catch (e) { console.warn(e); say('上次的模型打不開，請再上傳一次'); }
  menu.refresh();
  return { upload, guests, input };
}
