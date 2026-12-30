// node apps/ar/check.mjs <port>: asks the page in Chrome on the phone whether it is there, safe, and has somebody in it.
const port = process.argv[2], wait = s => new Promise(d => setTimeout(d, s * 1000)); let said = 'no page';
for (let i = 0; i < 30; i++, await wait(3)) {
  const page = await fetch(`http://127.0.0.1:${port}/json`).then(r => r.json()).then(l => l.find(p => p.url.includes('/src/ar/ar.html')), () => null); if (!page) continue;
  const ws = new WebSocket(page.webSocketDebuggerUrl); await new Promise((d, no) => { ws.onopen = d; ws.onerror = no; });
  const value = await new Promise(d => { ws.onmessage = m => d(JSON.parse(m.data).result?.result?.value); ws.send(JSON.stringify({ id: 1, method: 'Runtime.evaluate', params: { returnByValue: true, awaitPromise: true, expression: `(async () => ({ url: location.href, safe: isSecureContext, xr: !!navigator.xr, ar: await navigator.xr?.isSessionSupported('immersive-ar').catch(String), says: document.getElementById('say')?.textContent, go: !document.getElementById('go')?.hidden }))()` } })); }); ws.close();
  said = JSON.stringify(value); if (value?.safe && value.xr && value.says && !/過來|on the way/.test(value.says)) { if (/打不開|did not open/.test(value.says)) break; console.log('ok', said); process.exit(0); }
}
console.log('not right:', said); process.exit(1);
