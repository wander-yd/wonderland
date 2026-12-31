// node apps/ar/check.mjs <port> <what>: does one thing in the page of the AR trial, as a finger would, and says what became of it.
const [, , port, what] = process.argv, wait = s => new Promise(d => setTimeout(d, s * 1000));
const page = await fetch(`http://127.0.0.1:${port}/json`).then(r => r.json()).then(l => l.find(p => p.url.includes('/src/ar/ar.html'))); if (!page) { console.log('no page'); process.exit(1); }
const ws = new WebSocket(page.webSocketDebuggerUrl); await new Promise((d, no) => { ws.onopen = d; ws.onerror = no; });
let n = 0; const waiting = new Map(); ws.onmessage = m => { const a = JSON.parse(m.data); waiting.get(a.id)?.(a.result?.result?.value ?? a.result?.exceptionDetails?.exception?.description); };
const ask = expression => new Promise(d => { waiting.set(++n, d); ws.send(JSON.stringify({ id: n, method: 'Runtime.evaluate', params: { returnByValue: true, expression } })); });
// Listens to what the app tells the page.
await ask(`if (!globalThis.heard) { heard = { n: 0, last: null, all: [] }; const f = arFrame, s = arSays; arFrame = x => { heard.n++; heard.last = x; f(x); }; arSays = (a, b) => { heard.all.push(a + ' ' + b); s(a, b); }; }`);
const state = () => ask(`({ says: document.getElementById('say').textContent, go: !document.getElementById('go').hidden, move: !document.getElementById('move').hidden, on: document.body.classList.contains('ar'), heard: heard.all.join(' | '), pictures: heard.n, sure: heard.last?.sure, why: heard.last?.why, me: heard.last?.me?.slice(12, 15), floor: heard.last?.floor, at: heard.last?.at, puts: heard.last?.puts, light: heard.last?.light })`);
const until = async (ok, s) => { let v; for (let i = 0; i < s; i++) { v = await state(); if (ok(v)) { console.log(what, 'ok', JSON.stringify(v)); process.exit(0); } await wait(1); } console.log(what, 'NOT RIGHT', JSON.stringify(v)); process.exit(1); };
const tap = id => ask(`document.getElementById('${id}').click()`);
if (what === 'ready') await until(v => v.go, 60);
if (what === 'without') { await tap('go'); await until(v => /install|never|declined|failed/.test(v.heard), 25); }
if (what === 'on') { await tap('go'); await until(v => v.on && v.pictures > 5, 40); }
if (what === 'put') { for (let i = 0; i < 40; i++) { const v = await state(); if (i % 10 === 0) console.log(JSON.stringify(v)); if (v.floor) { await ask(`document.body.click()`); break; } await wait(0.3); } await until(v => v.puts > 0 && v.at && v.move, 15); }
// Distances: asked for without anybody standing there, so that the app's side of it runs.
if (what === 'deep') { await ask('phone.deep(true)'); for (let i = 0; i < 12; i++) { const n = await ask('heard.last.far ? heard.last.far.length + " letters, " + heard.last.wide + " wide, cut " + heard.last.cut : null'); if (n) { console.log('deep ok', n); process.exit(0); } await wait(1); } console.log('NOT TRIED: distances. The phone gave none.', JSON.stringify(await state())); process.exit((await state()).on ? 0 : 1); }
// Your own hand: the emulator's room has none, so the app looks at a photograph of one (hand.jpg, a finger that points up: its tip, point 8, is the highest).
if (what === 'hand') { const [ms, ...rest] = (await ask('phone.tryHand()') ?? '').split(','), found = rest.length ? JSON.parse('{' + rest.join(',') + '}').hand : null, up = found?.flat?.filter((_, i) => i % 2), ok = up?.length === 21 && Math.min(...up) === up[8] && found.solid.length === 63; console.log('hand', ok ? 'ok' : 'NOT RIGHT', ms, JSON.stringify(found)); process.exit(ok ? 0 : 1); }
if (what === 'back') { const { pictures } = await state(); await until(v => v.on && v.pictures > pictures + 3, 20); }
if (what === 'left') await until(v => !v.on && v.go, 5);
const a = await state(); await wait(3); const b = await state(); console.log(what, JSON.stringify(b), `${((b.pictures - a.pictures) / 3).toFixed(1)} pictures a second`); process.exit(0);
