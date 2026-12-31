// 選單裏的「備份」：存成一個檔案，和從檔案拿回來。
// The page 選單 > 設定 > 一般 > 備份. What is in the file and what happens to it is in backup.js; here is how it gets out of the page and in again.
import { pack, bring, loose, sides, side, take, NotOurs, Newer } from './backup.js';
import { hush, readData, write } from '../kept.js';
import { t, language } from '../words.js';
import { inApp, handOut } from './app.js';

const session = () => { try { return globalThis.sessionStorage; } catch { return undefined; } };
const two = n => String(n).padStart(2, '0'), nameNow = (d = new Date()) => `wonderland-${d.getFullYear()}${two(d.getMonth() + 1)}${two(d.getDate())}-${two(d.getHours())}${two(d.getMinutes())}.wonderland`;
const when = at => new Date(at).toLocaleString(language.now === 'en' ? 'en' : 'zh-Hant', { month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit' });

export function addBackup({ menu, reopen = () => location.reload() }) {
  let busy = false, says = null; const say = (...s) => { says = s; menu.refresh(); };
  async function once(f) { if (busy) return; busy = true; try { await f(); } finally { busy = false; menu.refresh(); } }
  const out = () => once(async () => {
    say('正在整理，東西多的話要等一下…');
    try {
      const { file, lost } = await pack(), name = nameNow(); let done = true;
      if (inApp()) done = await handOut(file, name); else { const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(file), download: name }); document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 600000); }      // a large file on a slow disk is still being written long after the click
      if (!done) return say('沒有存'); if (lost) return say('存好了，但有 {n} 樣不在裏面：這個瀏覽器放不下，或已經讀不到', { n: lost }); say(inApp() ? '存好了：{name}' : '存在「下載」裏了：{name}', { name });
    } catch (e) { console.warn('No backup:', e); say(e instanceof RangeError ? '東西太多，一個檔案放不下' : '沒存成，請再試一次'); }
  });
  // What is only on this page would be gone when it is opened anew. And what is written a moment later, such as heaped snow, is written now.
  const settled = () => { if (loose()) { say('這個瀏覽器滿了，有 {n} 樣還沒存住，重新打開就沒了。先刪掉一些東西再試', { n: loose() }); return false; } dispatchEvent(new Event('pagehide')); return true; };
  const into = file => once(async () => {
    if (!settled()) return; say('正在看這個檔案…');
    try {
      const got = await bring(file); if (!got.added && !got.other) return say(got.full ? '這裏放不下了，有 {n} 樣沒拿回來' : got.left ? '檔案裏的東西這裏都有了。有 {n} 樣內容不同，留着這裏的' : '檔案裏的東西這裏都有了', { n: got.full || got.left });
      write('came', got, session()); hush(); reopen();
    } catch (e) { if (!(e instanceof NotOurs || e instanceof Newer)) console.warn('The backup did not come in:', e); say(e instanceof Newer ? '這個備份是新版木屋存的，請先更新這裏' : e instanceof NotOurs ? '這不是木屋的備份，或檔案壞了。這裏的東西沒有動' : '沒拿回來，請再試一次'); }
  });

  const input = Object.assign(document.createElement('input'), { type: 'file', hidden: true, id: 'backup' }); if (!matchMedia('(pointer:coarse)').matches) input.accept = '.wonderland,.zip';      // phones don't know the ending and would grey it out
  input.addEventListener('change', () => { const [file] = input.files; input.value = ''; if (file) into(file); }); document.body.append(input);
  menu.add({ is: 'backup-out', kind: 'button', zh: '存成一個檔案', run: out });
  menu.add({ is: 'backup-in', kind: 'button', zh: '從檔案拿回來', run: () => { if (!busy) input.click(); } });
  menu.add({ is: 'backup-side', kind: 'list', zh: '造型和設定用', quiet: true, when: () => sides().length > 0, options: () => sides().map(({ id, at }) => id === 'here' ? [id, '這裏原本的'] : [id, t('{time} 的備份', { time: when(at) }), true]), get: () => side(), set: id => { if (busy || id === side() || !settled()) return; if (!take(id)) return say('這裏放不下了，沒有換'); hush(); reopen(); } });
  menu.add({ is: 'backup-note', kind: 'text', get: () => t(...says ?? ['造型、人物、動作、歌、書、設定和對話都在檔案裏，別隨便給人。拿回來只會加，不會蓋掉這裏的。']) });

  // came(): opened anew after something came in, it says what.
  return { came() {
    const got = readData('came', session()); if (!got) return; write('came', null, session());
    menu.show('backup'); menu.open(true);
    const text = [t('拿回來 {n} 樣。', { n: got.added }), got.other && t('有些造型或設定兩邊不同，現在用的是這裏的，可以在下面換。'), got.left && t('有 {n} 樣這裏已經有但內容不同，留着這裏的。', { n: got.left }), got.full && t('有 {n} 樣放不下。', { n: got.full })].filter(Boolean).join(language.now === 'en' ? ' ' : ''); say(text);
  } };
}
