// node apps/check.mjs <debug port> <picture.png> first|again
// Looks into a running app through its debug port: does the house start, is everybody there, does every file of the
// house come out of the package unchanged, are choices kept ("again", after a restart or an update)?
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
const [port, picture, turn] = process.argv.slice(2), wait = ms => new Promise(r => setTimeout(r, ms)), bad = [];
let page; for (let i = 0; i < 90 && !page; i++) {
  try { page = (await (await fetch(`http://127.0.0.1:${port}/json/list`)).json()).find(p => p.type === 'page' && /index\.html/.test(p.url)); } catch { /* not up yet */ }
  if (!page) await wait(1000);
}
if (!page) throw new Error('the app shows no page; at the debug port: ' + await fetch(`http://127.0.0.1:${port}/json/list`).then(r => r.text(), e => e.cause ?? e));
const ws = new WebSocket(page.webSocketDebuggerUrl), open = new Map(); let n = 0;
await new Promise((ok, no) => { ws.onopen = ok; ws.onerror = no; });
ws.onmessage = m => {
  const d = JSON.parse(m.data); if (d.id) { open.get(d.id)(d); open.delete(d.id); return; }
  if (d.method === 'Runtime.exceptionThrown') bad.push('error: ' + (d.params.exceptionDetails.exception?.description ?? d.params.exceptionDetails.text));
  if (d.method === 'Log.entryAdded' && d.params.entry.level === 'error' && !/favicon\.ico$/.test(d.params.entry.url ?? '')) bad.push('log: ' + d.params.entry.text + ' ' + (d.params.entry.url ?? ''));
};
const picture1 = async () => writeFileSync(picture.replace('.png', '-news.png'), Buffer.from((await send('Page.captureScreenshot', { format: 'png' })).result.data, 'base64'));
const send = (method, params = {}) => new Promise(ok => { open.set(++n, ok); ws.send(JSON.stringify({ id: n, method, params })); });
const ask = async code => { const { result: r } = await send('Runtime.evaluate', { expression: `(async()=>{${code}})()`, awaitPromise: true, returnByValue: true, userGesture: true }); if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description ?? r.exceptionDetails.text); return r.result.value; };
await send('Runtime.enable'); await send('Log.enable');
const t0 = Date.now(), sec = () => ((Date.now() - t0) / 1000).toFixed() + ' s'; while (!(await ask('return !!window.wonderland'))) { if (Date.now() - t0 > 240e3) throw new Error('the house did not start: ' + (await ask('return document.getElementById("loading")?.textContent')) + ' ' + bad.join('\n')); await wait(1000); }
const here = await ask('const w=wonderland;await Promise.all([w.daisyReady,w.homeReady,w.metachanReady,w.wanderReady,w.lumoReady]);return {daisy:!!w.daisy(),lotus:!!w.home(),metachan:!!w.metachan(),wander:!!w.wander(),lumo:!!w.lumo(),secure:isSecureContext,at:location.origin,browser:navigator.userAgent}');
console.log('started after', sec(), JSON.stringify(here));
// How long opening took, in milliseconds, and how much of it went into handing over the files. The browser lists only the first 250 files.
console.log('opening', JSON.stringify(await ask(`const R=performance.getEntriesByType('resource'),t=Object.fromEntries(performance.getEntriesByType('mark').filter(m=>m.name.startsWith('start:')).map(m=>[m.name.slice(6),Math.round(m.startTime)])),js=R.filter(r=>/\\.js$/.test(r.name)&&r.startTime<(t.files??1e9)),len=js.map(r=>r.responseEnd-r.startTime).sort((a,b)=>a-b);return{...t,listed:js.length,first:Math.round(Math.min(...js.map(r=>r.startTime))),last:Math.round(Math.max(...js.map(r=>r.responseEnd))),each:Math.round(len[len.length>>1])}`))); for (const k of ['daisy', 'lotus', 'metachan', 'wander', 'lumo', 'secure']) if (!here[k]) bad.push('missing: ' + k);
// A newer version: the app was told to look at another project's releases, whose newest is far above ours.
if (process.env.RELEASES) {
  const real = (await fetch(process.env.RELEASES, { method: 'HEAD', redirect: 'manual' })).headers.get('location')?.match(/\/tag\/v(\d+\.\d+\.\d+)$/)?.[1];
  let v = {}; for (let i = 0; i < 80 && !v.latest; i++) { v = await ask('return (await fetch("/app/version.json")).json()'); if (!v.latest) await wait(1000); }
  console.log('versions', JSON.stringify(v), 'newest there', real); if (!real || v.latest !== real || !/^\d+\.\d+\.\d+$/.test(v.now)) bad.push('the newest version was not found');
  if (turn === 'first') {
    let seen; for (let i = 0; i < 90 && !seen; i++) { seen = await ask('return document.querySelector("#news")?.innerText'); if (!seen) await wait(1000); }
    console.log('notice:', JSON.stringify(seen)); if (!seen?.includes(real)) bad.push('no notice of the newer version'); else { await wait(1000); await picture1(); await ask('document.querySelector("#news button").click()'); }
  } else { await wait(12000); if (await ask('return !!document.querySelector("#news")')) bad.push('"later" was forgotten'); else console.log('it does not ask twice'); }
}
if (turn === 'again') { if (await ask('return localStorage.getItem("test:kept")') !== 'yes') bad.push('the choices were lost'); else console.log('choices kept'); }
else {
  await ask('localStorage.setItem("test:kept","yes")');
  const files = execFileSync('git', ['ls-files', '-z', 'index.html', 'src', 'sounds', 'vendor'], { encoding: 'utf8' }).split('\0').filter(Boolean);
  const got = await ask(`const o={},all=${JSON.stringify(files)},one=async f=>{const r=await fetch('/'+f),h=await crypto.subtle.digest('SHA-256',await r.arrayBuffer());o[f]=r.status+' '+[...new Uint8Array(h)].map(b=>b.toString(16).padStart(2,'0')).join('')};while(all.length)await Promise.all(all.splice(0,24).map(one));return o`);
  for (const f of files) if (got[f] !== '200 ' + createHash('sha256').update(readFileSync(f)).digest('hex')) bad.push('differs from the website: ' + f);
  console.log(files.length, 'files compared with the website', sec());
  if (await ask('try{return (await fetch("https://example.com/")).status}catch{return 0}') === 200) bad.push('the app reached the internet');
  bad.splice(0, bad.length, ...bad.filter(b => !b.includes('example.com')));
}
await wait(3000); const shot = await send('Page.captureScreenshot', { format: 'png' }); writeFileSync(picture, Buffer.from(shot.result.data, 'base64'));
ws.close(); console.log(bad.length ? 'PROBLEMS\n' + [...new Set(bad)].join('\n') : 'all good'); process.exitCode = bad.length ? 1 : 0;
