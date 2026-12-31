// node apps/android/trial/ask.mjs <debug port> <daisy or lotus> <expression>     what the page of the character on the phone says to it
const [port, who, code] = process.argv.slice(2), page = (await (await fetch(`http://127.0.0.1:${port}/json/list`)).json()).find(p => p.url.includes('who=' + who));
if (!page) { console.error('no page of ' + who); process.exit(1); }
const ws = new WebSocket(page.webSocketDebuggerUrl); await new Promise((ok, no) => { ws.onopen = ok; ws.onerror = no; });
const r = await new Promise(ok => { ws.onmessage = m => ok(JSON.parse(m.data).result); ws.send(JSON.stringify({ id: 1, method: 'Runtime.evaluate', params: { expression: code, awaitPromise: true, returnByValue: true } })); }); ws.close();
if (r.exceptionDetails) { console.error(r.exceptionDetails.exception?.description ?? r.exceptionDetails.text); process.exit(1); } console.log(r.result.value);
