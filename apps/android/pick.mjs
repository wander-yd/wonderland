// Opens a file field in the app, picks mine.vrm in Android's own picker, and reads it in the page. Then once more, but cancelled.
import { execFileSync } from 'node:child_process';
import { writeFileSync } from 'node:fs';
const [port, out] = process.argv.slice(2), adb = (...a) => execFileSync('adb', a, { encoding: 'utf8', maxBuffer: 1e8 }), wait = ms => new Promise(r => setTimeout(r, ms));
const page = (await (await fetch(`http://127.0.0.1:${port}/json/list`)).json()).find(p => /index\.html/.test(p.url)), ws = new WebSocket(page.webSocketDebuggerUrl), open = new Map(); let n = 0;
await new Promise((ok, no) => { ws.onopen = ok; ws.onerror = no; }); ws.onmessage = m => { const d = JSON.parse(m.data); open.get(d.id)?.(d.result); };
const run = expression => new Promise(ok => { open.set(++n, r => ok(r.result.value)); ws.send(JSON.stringify({ id: n, method: 'Runtime.evaluate', params: { expression, returnByValue: true, userGesture: true } })); });
const ask = () => run(`window.picked=null;{const i=Object.assign(document.createElement('input'),{type:'file',multiple:true});i.onchange=async()=>{picked=i.files[0].name+': '+await i.files[0].text()};i.oncancel=()=>{picked='cancelled'};document.body.append(i);i.click()}`);
// What is on the screen. Android often can't say while the picker is still opening, so this may be empty: then look again.
const screen = () => { try { adb('shell', 'rm', '-f', '/sdcard/ui.xml'); adb('shell', 'uiautomator', 'dump', '/sdcard/ui.xml'); return adb('shell', 'cat', '/sdcard/ui.xml'); } catch { return ''; } };
const top = () => adb('shell', 'dumpsys', 'activity', 'activities').match(/(?:topResumedActivity|mResumedActivity).*/)?.[0] ?? '', isPicker = () => /documentsui/.test(top());
const listed = () => adb('shell', 'content', 'query', '--uri', 'content://media/external/file', '--projection', '_display_name:date_modified').split('\n').find(l => /mine\.vrm/.test(l)) ?? 'not listed';
// The picker's "Recent" list goes by date: wait until Android has read the new file.
for (let i = 0; i < 20 && !/date_modified=\d/.test(listed()); i++) await wait(1000);
// On a slow emulator Android may ask what to do about another app, such as its own home screen, right over the picker: let that one wait. If it is ours, the check fails.
const elsewhere = () => { const who = seen.match(/text="([^"]*) isn.t responding"/)?.[1], b = seen.match(/text="Wait"[^>]*bounds="\[(\d+),(\d+)\]\[(\d+),(\d+)\]"/); if (!who || !b) return; if (/wonderland/i.test(who)) throw new Error('the app does not respond'); const [x1, y1, x2, y2] = b.slice(1).map(Number); console.log('not ours, left to wait:', who); adb('shell', 'input', 'tap', String((x1 + x2) >> 1), String((y1 + y2) >> 1)); };
await ask(); let at, seen = ''; for (let i = 0; i < 16 && !at; i++) {
  await wait(3000); seen = screen(); elsewhere(); at = seen.match(/text="mine\.vrm"[^>]*bounds="\[(\d+),(\d+)\]\[(\d+),(\d+)\]"/);
}
writeFileSync(out + '/android-picker.png', execFileSync('adb', ['exec-out', 'screencap', '-p'], { maxBuffer: 1e8 }));
if (!at) {
  console.log('on top:', top().trim(), '\nit says:', [...seen.matchAll(/ text="([^"]+)"/g)].map(m => m[1]).join(' | ') || 'nothing', '\nthe file:', listed().trim(), '\nthe page:', await run('picked'));
  throw new Error(isPicker() ? 'the picker is open but does not show mine.vrm' : 'the picker is not open');
}
// One of Android's own questions can lie over the file just as it is tapped, and a slow emulator needs a while to hand it over: tap again for as long as the picker still shows it.
const tap = () => { const [x1, y1, x2, y2] = at.slice(1).map(Number); adb('shell', 'input', 'tap', String((x1 + x2) >> 1), String((y1 + y2) >> 1)); };
tap(); let got = null; for (let i = 0; i < 12 && !got; i++) {
  await wait(3000); got = await run('picked'); if (got || !isPicker()) continue;
  seen = screen(); elsewhere(); at = seen.match(/text="mine\.vrm"[^>]*bounds="\[(\d+),(\d+)\]\[(\d+),(\d+)\]"/); if (at) tap();
}
console.log('picked', got); if (got !== 'mine.vrm: a model') throw new Error('the page did not get the file');
await ask(); await wait(4000); adb('shell', 'input', 'keyevent', 'BACK'); await wait(3000); await ask(); await wait(4000);
if (!isPicker()) throw new Error('after cancelling, the picker does not open again');
adb('shell', 'input', 'keyevent', 'BACK'); await wait(2000); console.log('cancelling is fine too'); ws.close();
