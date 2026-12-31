// node apps/windows/pet.mjs <debug port>       sends Daisy to the desktop, as the switch in the menu does
// node apps/windows/pet.mjs <debug port> out   checks that a house opened later knows she is out
// node apps/windows/pet.mjs <debug port> two   sends Lotus out as well; one: calls Lotus home again
import { ABLE } from '../../src/desk/send.js';
const [port, out] = process.argv.slice(2), wait = ms => new Promise(r => setTimeout(r, ms));
let page; for (let i = 0; i < 90 && !page; i++) { try { page = (await (await fetch(`http://127.0.0.1:${port}/json/list`)).json()).find(p => p.type === 'page' && /index\.html/.test(p.url)); } catch { /* not up yet */ } if (!page) await wait(1000); }
const ws = new WebSocket(page.webSocketDebuggerUrl), open = new Map(); let n = 0; await new Promise((ok, no) => { ws.onopen = ok; ws.onerror = no; });
ws.onmessage = m => { const d = JSON.parse(m.data); open.get(d.id)?.(d.result); open.delete(d.id); };
const ask = async code => { const r = await new Promise(ok => { open.set(++n, ok); ws.send(JSON.stringify({ id: n, method: 'Runtime.evaluate', params: { expression: `(async()=>{${code}})()`, awaitPromise: true, returnByValue: true } })); }); if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description ?? r.exceptionDetails.text); return r.result.value; };
const until = async (what, code, s = 240) => { for (let i = 0; !(await ask('return ' + code)); i++) { if (i > s) throw new Error('not in time: ' + what); await wait(1000); } console.log('ok:', what); };
await until('the house is there', '!!window.wonderland'); await ask('await wonderland.daisyReady');
if (out === 'two' || out === 'one') {
  const go = out === 'two'; await ask(`chrome.webview.postMessage({desk:'${go ? 'out' : 'home'}',who:'lotus'})`);
  await until(go ? 'Lotus is not in the house' : 'Lotus is home', `${go ? '' : '!'}wonderland.crew.outside('lotus')`, 60);
} else if (!out) { await until('she is in the house', '!!wonderland.daisy()?.group.visible'); await ask(`chrome.webview.postMessage({desk:'out',who:'${ABLE[0]}'})`); }
await until('she is not in the house', 'wonderland.crew.outside("daisy") && !wonderland.life.everyone().some(p => p.id === "daisy")', 60);
ws.close();
