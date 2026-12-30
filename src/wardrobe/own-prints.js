// 玩家自己的圖，當衣服的花紋。
// Pictures that players put on their clothes. They stay in this browser (IndexedDB) and go nowhere.
import { Refused, LARGEST } from '../guest/load.js';
import { openStore } from '../guest/store.js';
import { t } from '../words.js';
import { bringPrint, dropPrint } from './prints.js';

// 可以改：自己的圖存成多大（像素），長的那一邊。越大越清楚，也越佔記憶體。
const SIDE = 512;
const all = new Map(); let store = null;
// Everything that was put in: [{ id, name, pic }], the oldest first.
export const ownPrints = () => [...all.values()];

async function open(row, file) {
  const im = await createImageBitmap(file); bringPrint(row.id, im); const c = document.createElement('canvas'), s = Math.min(im.width, im.height); c.width = c.height = 180; c.getContext('2d').drawImage(im, (im.width - s) / 2, (im.height - s) / 2, s, s, 0, 0, 180, 180); im.close(); all.set(row.id, { id: row.id, name: row.name, pic: c.toDataURL('image/webp', 0.85) });
}
// Everything from earlier visits. Whoever reads what somebody wears waits for this first.
export const ready = (async () => { store = await openStore(globalThis.indexedDB, 'wonderland-prints'); for (const row of await store.list()) await store.file(row.id).then(f => open(row, f)).catch(e => console.warn(`${row.name} stays in the drawer:`, e)); })();

// Returns its id and whether it will still be here next time. The picture is kept small; what was see-through stays so.
export async function bringOwn(file) {
  await ready; if (file.size > LARGEST) throw new Refused('檔案太大，最多 {mb} MB', { mb: LARGEST / 1e6 });
  let im; try { im = await createImageBitmap(file); } catch { throw new Refused('這張圖打不開，請換一張 .png、.jpg 或 .webp'); }
  const k = Math.min(1, SIDE / Math.max(im.width, im.height)), c = document.createElement('canvas'); c.width = Math.max(1, Math.round(im.width * k)); c.height = Math.max(1, Math.round(im.height * k)); const g = c.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(im, 0, 0, c.width, c.height); im.close();
  const small = await new Promise((ok, no) => c.toBlob(b => b ? ok(b) : no(new Error('no picture')), 'image/png')), row = { id: 'print-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 8), name: file.name.replace(/\.[^.]*$/, '').trim().slice(0, 24) || t('我的圖'), added: Date.now() };
  await open(row, small); return { id: row.id, kept: await store.add(row, small) };
}
export async function removeOwn(id) { all.delete(id); dropPrint(id); await store.remove(id); }
