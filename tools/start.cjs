// node tools/start.cjs [folder] [cpu: how many times slower than this computer, 1] [runs, 1] : how long the house takes to open, whether anything is made ready twice or too late, and whether whole numbers go to the graphics card.
// Compare only numbers from the same computer, one version after the other in turns: node tools/start.cjs /tmp/before 4 && node tools/start.cjs . 4
const { chromium } = require('playwright'), http = require('http'), fs = require('fs'), path = require('path'), assert = require('assert');
const [root = '.', cpu = 1, runs = 1] = process.argv.slice(2), TYPE = { html: 'text/html', js: 'text/javascript', json: 'application/json', webp: 'image/webp', png: 'image/png', jpg: 'image/jpeg', svg: 'image/svg+xml', mp3: 'audio/mpeg' };
// 可以改：最多幾個顯示程式可以重做（材質後來又變了），進屋後的五秒內又可以多出幾個（其他人這時才進來）。
const TWICE = 3, LATER = 12;
(async () => {
  const server = http.createServer((q, r) => { const f = path.join(root, q.url.split('?')[0].replace(/\/$/, '/index.html')); fs.readFile(f, (e, b) => { r.writeHead(e ? 404 : 200, { 'content-type': TYPE[f.split('.').pop()] ?? 'application/octet-stream', 'cache-control': 'no-store' }); r.end(b); }); }).listen(0), url = await new Promise(k => server.on('listening', () => k(`http://127.0.0.1:${server.address().port}/`)));
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--no-proxy-server'] });
  for (let i = 0; i < runs; i++) {
    const p = await (await b.newContext({ viewport: { width: 412, height: 915 } })).newPage(), s = await p.context().newCDPSession(p); if (cpu > 1) await s.send('Emulation.setCPUThrottlingRate', { rate: +cpu });
    await p.addInitScript(() => { const link = WebGL2RenderingContext.prototype.linkProgram; globalThis.links = 0; WebGL2RenderingContext.prototype.linkProgram = function (x) { links++; return link.call(this, x); };
      new MutationObserver((_, o) => { if (document.getElementById('loading')) globalThis.seen = 1; else if (globalThis.seen) { globalThis.open = { ms: Math.round(performance.now()), links }; o.disconnect(); } }).observe(document, { childList: true, subtree: true }); });
    await p.goto(url); await p.waitForFunction('globalThis.open?.ms', null, { timeout: 120000, polling: 200 });
    const r = await p.evaluate(async () => { const programs = wonderland.renderer.info.programs.length; await new Promise(k => setTimeout(k, 5000)); const whole = new Set(); let top = wonderland.figure; while (top.parent) top = top.parent; top.traverse(o => { for (const [n, a] of Object.entries(o.geometry?.attributes ?? {})) if (!a.normalized && /^(Ui|I)nt/.test(a.array?.constructor.name)) whole.add(`${n} of ${o.name || o.parent?.name || o.type}`); });
      return { ms: open.ms, ...Object.fromEntries(performance.getEntriesByType('mark').filter(m => m.name.startsWith('start:')).map(m => [m.name.slice(6), Math.round(m.startTime)])), programs, twice: open.links - programs, later: links - open.links, whole: [...whole] }; }); console.log(JSON.stringify(r)); await p.close();
    assert(!r.whole.length, `whole numbers for the graphics card: ${r.whole.join(', ')}. Windows translates their programs once more while drawing: see halves() in src/bytes.js`);
    if (r.ready) { assert(r.twice <= TWICE, `${r.twice} programs were translated twice: something changes its material after ahead() in src/main.js`); assert(r.later <= LATER, `${r.later} programs came after the house had opened: the picture stands still meanwhile`); }
  }
  await b.close(); server.close(); console.log('opening is as it should be');
})().catch(e => { console.error(e.message); process.exit(1); });
