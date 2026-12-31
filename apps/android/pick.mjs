// Opens a file field in the app, picks mine.vrm in Android's own picker, and reads it in the page. Then once more, but cancelled.
import { execFileSync } from 'node:child_process';
import { writeFileSync } from 'node:fs';
const [port, out] = process.argv.slice(2), adb = (...a) => execFileSync('adb', a, { encoding: 'utf8', maxBuffer: 1e8 }), wait = ms => new Promise(r => setTimeout(r, ms));
const page = (await (await fetch(`http://127.0.0.1:${port}/json/list`)).json()).find(p => /index\.html/.test(p.url)), ws = new WebSocket(page.webSocketDebuggerUrl), open = new Map(); let n = 0;
await new Promise((ok, no) => { ws.onopen = ok; ws.onerror = no; }); ws.onmessage = m => { const d = JSON.parse(m.data); open.get(d.id)?.(d.result); };
const run = expression => new Promise(ok => { open.set(++n, r => ok(r.result.value)); ws.send(JSON.stringify({ id: n, method: 'Runtime.evaluate', params: { expression, returnByValue: true, userGesture: true } })); });
const ask = () => run(`window.picked=null;{const mine=window.asked=(window.asked??0)+1,i=Object.assign(document.createElement('input'),{type:'file',multiple:true});i.onchange=async()=>{const got=i.files[0].name+': '+await i.files[0].text();if(mine===asked)picked=got};i.oncancel=()=>{if(mine===asked)picked='cancelled'};document.body.append(i);i.click()}`);
// What is on the screen. Android often can't say while the picker is still opening, so this may be empty: then look again.
const screen = () => { try { adb('shell', 'rm', '-f', '/sdcard/ui.xml'); adb('shell', 'uiautomator', 'dump', '/sdcard/ui.xml'); return adb('shell', 'cat', '/sdcard/ui.xml'); } catch { return ''; } };
const top = () => adb('shell', 'dumpsys', 'activity', 'activities').match(/(?:topResumedActivity|mResumedActivity).*/)?.[0] ?? '', isPicker = () => /documentsui/.test(top());
const listed = () => adb('shell', 'content', 'query', '--uri', 'content://media/external/file', '--projection', '_display_name:date_modified').split('\n').find(l => /mine\.vrm/.test(l)) ?? 'not listed';
// The picker's "Recent" list goes by date: wait until Android has read the new file.
for (let i = 0; i < 20 && !/date_modified=\d/.test(listed()); i++) await wait(1000);
// On a slow emulator Android may ask what to do about another app, such as its own home screen, right over the picker: let that one wait. If it is ours, the check fails.
const elsewhere = () => { const who = seen.match(/text="([^"]*) isn.t responding"/)?.[1], b = seen.match(/text="Wait"[^>]*bounds="\[(\d+),(\d+)\]\[(\d+),(\d+)\]"/); if (!who || !b) return false; if (/wonderland/i.test(who)) throw new Error('the app does not respond'); const [x1, y1, x2, y2] = b.slice(1).map(Number); console.log('not ours, left to wait:', who); adb('shell', 'input', 'tap', String((x1 + x2) >> 1), String((y1 + y2) >> 1)); return true; };
const file = () => { const at = seen.match(/text="mine\.vrm"[^>]*bounds="\[(\d+),(\d+)\]\[(\d+),(\d+)\]"/)?.slice(1).map(Number); return at && [(at[0] + at[2]) >> 1, (at[1] + at[3]) >> 1]; };
let at, seen = ''; const look = () => { seen = screen(); if (elsewhere()) seen = screen(); at = file(); };      // at once: the question may be back a few seconds later
await ask(); for (let i = 0; i < 16 && !at; i++) { await wait(3000); look(); }
writeFileSync(out + '/android-picker.png', execFileSync('adb', ['exec-out', 'screencap', '-p'], { maxBuffer: 1e8 }));
if (!at) {
  console.log('on top:', top().trim(), '\nit says:', [...seen.matchAll(/ text="([^"]+)"/g)].map(m => m[1]).join(' | ') || 'nothing', '\nthe file:', listed().trim(), '\nthe page:', await run('picked'));
  throw new Error(isPicker() ? 'the picker is open but does not show mine.vrm' : 'the picker is not open');
}
// The same question may come up just as the file is tapped, and take the tap: as long as the picker is open, answer it and tap again. Once the picker is gone, the file must arrive.
let got, gone = 0, taps = 0; for (let i = 0; i < 40 && !got && gone < 10; i++) {
  if (at) { adb('shell', 'input', 'tap', ...at.map(String)); taps++; }
  for (let k = 0; k < 5 && !(got = await run('picked')); k++) await wait(1000);
  at = null; if (got) break; if (!isPicker()) { gone++; continue; } look();
}
console.log('picked', got, 'taps', taps); if (got !== 'mine.vrm: a model') throw new Error(isPicker() ? 'the picker stays open' : 'the page did not get the file');
// Going back must reach the page as "cancelled", and the picker must open once more after that. Android's question may take the Back key too.
const opened = async () => { for (let i = 0; i < 30 && !isPicker(); i++) await wait(1000); if (!isPicker()) throw new Error('the picker does not open again'); await wait(3000); };
const back = async () => { let said; for (let i = 0; i < 10 && !said; i++) { look(); if (isPicker()) adb('shell', 'input', 'keyevent', 'BACK'); for (let k = 0; k < 8 && !(said = await run('picked')); k++) await wait(1000); } if (said !== 'cancelled') throw new Error('after going back the page got ' + said); };
await wait(2000); for (let i = 0; i < 2; i++) { await ask(); await opened(); await back(); } console.log('cancelling is fine too'); ws.close();
