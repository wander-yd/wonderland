// Opens a file field in the app, picks mine.vrm in Android's own picker, and reads it in the page. Then once more, but cancelled.
import { execFileSync } from 'node:child_process';
import { writeFileSync } from 'node:fs';
const [port, out] = process.argv.slice(2), adb = (...a) => execFileSync('adb', a, { encoding: 'utf8', maxBuffer: 1e8 }), wait = ms => new Promise(r => setTimeout(r, ms));
const page = (await (await fetch(`http://127.0.0.1:${port}/json/list`)).json()).find(p => /index\.html/.test(p.url)), ws = new WebSocket(page.webSocketDebuggerUrl), open = new Map(); let n = 0;
await new Promise((ok, no) => { ws.onopen = ok; ws.onerror = no; }); ws.onmessage = m => { const d = JSON.parse(m.data); open.get(d.id)?.(d.result); };
const run = expression => new Promise(ok => { open.set(++n, r => ok(r.result.value)); ws.send(JSON.stringify({ id: n, method: 'Runtime.evaluate', params: { expression, returnByValue: true, userGesture: true } })); });
const ask = () => run(`window.picked=null;{const i=Object.assign(document.createElement('input'),{type:'file',multiple:true});i.onchange=async()=>{picked=i.files[0].name+': '+await i.files[0].text()};i.oncancel=()=>{picked='cancelled'};document.body.append(i);i.click()}`);
await ask(); let at; for (let i = 0; i < 12 && !at; i++) {
  await wait(3000); try { adb('shell', 'uiautomator', 'dump', '/sdcard/ui.xml'); } catch { continue; }
  at = adb('shell', 'cat', '/sdcard/ui.xml').match(/text="mine\.vrm"[^>]*bounds="\[(\d+),(\d+)\]\[(\d+),(\d+)\]"/);
}
writeFileSync(out + '/android-picker.png', execFileSync('adb', ['exec-out', 'screencap', '-p'], { maxBuffer: 1e8 }));
if (!at) throw new Error('the picker does not show mine.vrm');
const [x1, y1, x2, y2] = at.slice(1).map(Number); adb('shell', 'input', 'tap', String((x1 + x2) >> 1), String((y1 + y2) >> 1));
await wait(5000); const got = await run('picked'); console.log('picked', got); if (got !== 'mine.vrm: a model') throw new Error('the page did not get the file');
await ask(); await wait(4000); adb('shell', 'input', 'keyevent', 'BACK'); await wait(3000); await ask(); await wait(4000);
if (!/documentsui/.test(adb('shell', 'dumpsys', 'activity', 'activities').match(/(?:topResumedActivity|mResumedActivity).*/)?.[0] ?? '')) throw new Error('after cancelling, the picker does not open again');
adb('shell', 'input', 'keyevent', 'BACK'); await wait(2000); console.log('cancelling is fine too'); ws.close();
