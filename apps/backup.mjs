// node apps/backup.mjs <debug port> <pictures folder> android|windows : a backup out of a running app, with the button in the menu, and back in on Android.
// The page of an app can't download like a browser: on Android the app writes the file where you choose, on Windows it lands in Downloads. What came out is opened here and compared.
import { execFileSync } from 'node:child_process';
import { readFileSync, readdirSync, writeFileSync, mkdirSync, openAsBlob } from 'node:fs';
import { homedir } from 'node:os';
import { unzip } from '../src/backup/zip.js';
const [port, out, kind] = process.argv.slice(2), wait = ms => new Promise(r => setTimeout(r, ms)), adb = (...a) => execFileSync('adb', a, { encoding: 'utf8', maxBuffer: 1e8 }); mkdirSync(out, { recursive: true });
let page; for (let i = 0; i < 90 && !page; i++) { try { page = (await (await fetch(`http://127.0.0.1:${port}/json/list`)).json()).find(p => p.type === 'page' && /index\.html/.test(p.url)); } catch { /* not up yet */ } if (!page) await wait(1000); }
const ws = new WebSocket(page.webSocketDebuggerUrl), open = new Map(); let n = 0; await new Promise((ok, no) => { ws.onopen = ok; ws.onerror = no; }); ws.onmessage = m => { const d = JSON.parse(m.data); open.get(d.id)?.(d.result); };
const run = async code => { const r = await new Promise(ok => { open.set(++n, ok); ws.send(JSON.stringify({ id: n, method: 'Runtime.evaluate', params: { expression: `(async()=>{${code}})()`, awaitPromise: true, returnByValue: true, userGesture: true } })); }); if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description ?? r.exceptionDetails.text); return r.result.value; };
for (let i = 0; !await run('return !!window.wonderland&&!document.getElementById("loading")'); i++) { if (i > 240) throw new Error('the house did not start'); await wait(1000); }
// A song of a few pieces, so that it is seen that they are put together in the right order.
const song = await run(`const b=await (await fetch('/sounds/music/'+${JSON.stringify(readdirSync('sounds/music').find(f => /\.mp3$/.test(f)))})).blob(),{own}=wonderland.sound;await own.ready;await own.add([new File([b],'test song.mp3',{type:'audio/mpeg'})]);localStorage.setItem('wonderland:look:test','"雪"');return b.size`);
const press = zh => run(`wonderland.menu.show('backup');wonderland.menu.open(true);[...document.querySelectorAll('#page-backup button')].find(b=>b.textContent===wonderlandText(${JSON.stringify(zh)})).click()`), says = () => run(`return document.querySelector('#page-backup p').textContent`);
await run(`const {t}=await import('/src/words.js');window.wonderlandText=t`);
const said = async (re, s = 120) => { let now; for (let i = 0; i < s; i++) { now = await says(); if (re.test(now)) return now; await wait(1000); } throw new Error('the page says: ' + now); };
const DONE = /^(存好了|存在|Saved)/, sound = async file => { const all = await unzip(file), save = JSON.parse(await (await all.get('save.json').file()).text()); for (const [name, f] of all) if (!await f.whole()) throw new Error('damaged: ' + name); const mine = [...all].find(([k, f]) => /^songs\//.test(k) && f.size === song); if (!mine || save.kept['look:test'] !== '"雪"') throw new Error('something is missing: ' + [...all.keys()]); console.log('a whole backup:', all.size, 'files,', file.size, 'bytes'); };

if (kind === 'windows') {
  const folder = homedir() + '/Downloads', list = () => { try { return readdirSync(folder).filter(f => f.endsWith('.wonderland')); } catch { return []; } }, before = list(); await press('存成一個檔案'); await said(DONE); let now; for (let i = 0; i < 40 && !now; i++) { await wait(1000); now = list().find(f => !before.includes(f)); } if (!now) throw new Error('nothing new in ' + folder); await wait(2000); await sound(await openAsBlob(folder + '/' + now));
} else {
  // Android's own pages: read what is on the screen and tap it.
  const screen = () => { try { adb('shell', 'rm', '-f', '/sdcard/ui.xml'); adb('shell', 'uiautomator', 'dump', '/sdcard/ui.xml'); return adb('shell', 'cat', '/sdcard/ui.xml'); } catch { return ''; } }, picture = k => writeFileSync(`${out}/android-backup-${k}.png`, execFileSync('adb', ['exec-out', 'screencap', '-p'], { maxBuffer: 1e8 }));
  const find = (xml, re) => { for (const [node] of xml.matchAll(/<node [^>]*>/g)) if (re.test(node.match(/ text="([^"]*)"/)?.[1] ?? '')) { const [x1, y1, x2, y2] = node.match(/bounds="\[(\d+),(\d+)\]\[(\d+),(\d+)\]"/).slice(1).map(Number); return [(x1 + x2) >> 1, (y1 + y2) >> 1]; } };
  const picker = () => /documentsui/.test(adb('shell', 'dumpsys', 'activity', 'activities').match(/(?:topResumedActivity|mResumedActivity).*/)?.[0] ?? '');
  // Another app of a slow emulator may ask to be waited for, right over the picker.
  const tap = async (re, k) => { let xml = ''; for (let i = 0; i < 30; i++) { await wait(2000); xml = screen(); const late = / isn.t responding"/.test(xml) && find(xml, /^Wait$/), at = late || find(xml, re); if (at && !late) picture(k); if (at) adb('shell', 'input', 'tap', ...at.map(String)); if (at && !late) { for (let j = 0; j < 8; j++) { await wait(1000); if (!picker()) return; } } } picture(k); throw new Error(`could not tap ${re}: ` + [...xml.matchAll(/ text="([^"]+)"/g)].map(m => m[1]).join(' | ')); };
  await press('存成一個檔案'); await tap(/^save$/i, 'save'); console.log(await said(DONE));
  // /sdcard is a link: without the last stroke find looks at the link alone. Folders it may not read are no fault.
  const at = adb('shell', "find /sdcard/ -name '*.wonderland' -size +0 2>/dev/null; true").trim().split('\n').at(-1); if (!at) throw new Error('no file on the phone'); adb('pull', at, '/tmp/out.wonderland'); await sound(new Blob([readFileSync('/tmp/out.wonderland')]));
  // Going back out of the picker is no fault, and the button works again. On a busy emulator the picker can take more than half a minute to come: so back is pressed whenever it is there, until the page has its answer.
  const NOT = /^(沒有存|Not saved)$/; let backs = 0; await press('存成一個檔案'); for (let i = 0; i < 60 && !NOT.test(await says()); i++) { await wait(3000); if (picker()) { backs++; adb('shell', 'input', 'keyevent', 'BACK'); } } console.log(await said(NOT, 5).catch(e => { picture('back'); throw new Error(`${e.message}. Back was pressed ${backs} times`); }));
  // Everything in it is here already: so it could be read to the end.
  await press('從檔案拿回來'); await tap(new RegExp('^' + at.split('/').at(-1).replace(/\.wonderland$/, '')), 'pick'); console.log(await said(/^(檔案裏的東西這裏都有了|Everything in the file)/));
}
ws.close(); console.log('the backup is fine');
