// 有哪些聲音可以選：屋裏準備好的，還有你自己錄的。
// The voices to choose from: those that come with the house (ready/), and those that were recorded or brought here, which stay in this browser and go nowhere.
// The ready ones were made by VoxCPM2 (Apache-2.0) from a description such as "a young woman, calm, rather low"; they are nobody's voice. Never add the voice of a real person who has not said yes.
// A voice is { words, codes }: what is said in the sample, and the sample as numbers (16 for every 80 ms). The numbers are all the model needs, but they can be turned back into the sample.
import { openStore } from '../guest/store.js';

// 可以改：加一個準備好的聲音，就在這裏加一行，檔案放在 ready 資料夾。
export const READY = [['calm', '平靜，偏低'], ['clear', '清亮，自信'], ['lively', '活潑，偏高'], ['gentle', '溫和，柔軟']];

export function createVoices(store = openStore(undefined, 'wonderland-voices')) {
  let own = []; const loaded = new Map();
  const ready = store.then(async s => { own = await s.list(); }).catch(() => {});
  const voices = {
    ready, get own() { return own; },
    list: () => [...READY.map(([id, zh]) => ({ id, zh })), ...own.map(({ id, name }) => ({ id, zh: name, own: true }))],
    has: id => READY.some(([r]) => r === id) || own.some(v => v.id === id),
    // Its words and numbers. Fails when it is gone.
    async get(id) {
      if (loaded.has(id)) return loaded.get(id);
      const v = READY.some(([r]) => r === id) ? await (await fetch(new URL(`ready/${id}.json`, import.meta.url))).json() : JSON.parse(await (await (await store).file(id)).text()); loaded.set(id, v); return v;
    },
    // Returns its id. keeps: whether the browser will still have it next time.
    async add(name, words, codes) {
      const id = 'own-' + Date.now().toString(36), row = { id, name, added: Date.now() }, v = { words, codes }, keeps = await (await store).add(row, new Blob([JSON.stringify(v)])); own = [...own, row]; loaded.set(id, v); return { id, keeps };
    },
    async remove(id) { own = own.filter(v => v.id !== id); loaded.delete(id); await (await store).remove(id); },
  };
  return voices;
}
