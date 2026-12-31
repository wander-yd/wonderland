// node tools/visit.cjs [address] : opens the published house once like somebody who was there before, with what their browser keeps (tools/visit.json, written by v1.12.0 itself), and says whether it opens and nothing kept is gone.
// Without an address it opens this folder. With an address it first checks that the files online are the ones of this folder.
// The workflow `visit` runs it after every release. If it fails, the version before goes back online.
const { chromium } = require('playwright'), http = require('http'), fs = require('fs'), path = require('path'), assert = require('assert');
const root = path.join(__dirname, '..'), KEPT = JSON.parse(fs.readFileSync(path.join(__dirname, 'visit.json'))), FRONT = 'wonderland:';
const TYPE = { html: 'text/html', js: 'text/javascript', json: 'application/json', webp: 'image/webp', svg: 'image/svg+xml', mp3: 'audio/mpeg', css: 'text/css' };
// Where you stand changes while you are there; everything else must stay as it was, also when a newer version adds something to it.
const MOVES = ['v1', 'later'], holds = (now, was) => was && typeof was === 'object' ? now && typeof now === 'object' && Object.keys(was).every(k => holds(now[k], was[k])) : now === was, parsed = t => { try { return JSON.parse(t); } catch { return t; } };
(async () => {
  let url = process.argv[2], server;
  if (!url) { server = http.createServer((q, r) => { const f = path.join(root, decodeURIComponent(q.url.split('?')[0]).replace(/\/$/, '/index.html')); fs.readFile(f, (e, b) => { r.writeHead(e ? 404 : 200, { 'content-type': TYPE[f.split('.').pop()] ?? 'application/octet-stream' }); r.end(b); }); }).listen(0); await new Promise(k => server.on('listening', k)); url = `http://127.0.0.1:${server.address().port}/`; }
  const home = new URL(url).origin, faults = [], b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  try {
    if (process.argv[2]) for (const f of ['index.html', 'src/main.js']) { const want = fs.readFileSync(path.join(root, f)), got = Buffer.from(await (await fetch(new URL(f === 'index.html' ? '' : f, url), { cache: 'no-store' })).arrayBuffer()); assert(want.equals(got), `${f} online is not the one of this commit`); }
    const context = await b.newContext({ viewport: { width: 960, height: 540 }, serviceWorkers: 'block' }), p = await context.newPage();
    p.on('pageerror', e => faults.push(`the page broke: ${e.message}`)); p.on('response', r => { if (r.url().startsWith(home) && r.status() >= 400) faults.push(`${r.status()} ${r.url()}`); });
    await p.addInitScript(([kept, front]) => { if (!localStorage.length) for (const k in kept) localStorage.setItem(front + k, kept[k]); }, [KEPT, FRONT]);
    await p.goto(url, { waitUntil: 'commit' }); await p.waitForFunction(() => globalThis.wonderland && !document.getElementById('loading'), null, { timeout: 180000, polling: 500 });
    await p.evaluate(() => Promise.race([Promise.all(wonderland.crew.list.map(o => o.ready)), new Promise((_, no) => setTimeout(() => no(new Error('somebody never arrives')), 120000))]));
    await p.waitForTimeout(5000);      // time to write something wrong over what was kept
    const now = await p.evaluate(front => ({ who: wonderland.cast.now?.id ?? wonderland.cast.now, drawn: wonderland.renderer.info.render.triangles, kept: Object.fromEntries(Object.keys(localStorage).filter(k => k.startsWith(front)).map(k => [k.slice(front.length), localStorage[k]])) }), FRONT);
    assert(now.drawn > 1000, 'nothing is drawn'); assert.equal(now.who, KEPT.who, 'you are somebody else than last time');
    for (const k in KEPT) if (!MOVES.includes(k) && !holds(parsed(now.kept[k]), parsed(KEPT[k]))) faults.push(`what was kept as ${k} is gone or changed: ${KEPT[k].slice(0, 90)} is now ${String(now.kept[k]).slice(0, 90)}`);
    assert(!faults.length, faults.join('\n')); console.log(`visit: the house opens as ${now.who}, and all ${Object.keys(KEPT).length} kept things are there`);
  } finally { await b.close(); server?.close(); }
})().catch(e => { console.error(e.message); process.exit(1); });
