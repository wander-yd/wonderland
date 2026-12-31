// 檢查玩到一半會不會突然卡一下：換畫質、開始走路、關著的選單、沒人看見的臉。
// node tools/smooth.cjs [folder] [picture.png] : nothing that takes long happens in the middle of play. It counts work instead of time, so it says the same on every computer. Takes about a minute.
// picture.png: the screen while only a corner of the canvas is in use (src/steady.js); nothing may show at its right and upper edge.
const { chromium } = require('playwright'), http = require('http'), fs = require('fs'), path = require('path'), assert = require('assert');
const [root = path.join(__dirname, '..'), out] = process.argv.slice(2), TYPE = { html: 'text/html', js: 'text/javascript', json: 'application/json', webp: 'image/webp', png: 'image/png', jpg: 'image/jpeg', svg: 'image/svg+xml', mp3: 'audio/mpeg' };
function count() {
  const N = globalThis.N = { links: 0, sizes: 0, faces: 0 }, P = WebGL2RenderingContext.prototype, link = P.linkProgram; P.linkProgram = function (p) { N.links++; return link.call(this, p); };
  for (const n of ['texImage2D', 'texSubImage2D']) { const f = P[n]; P[n] = function (...a) { if (a.at(-1) instanceof HTMLCanvasElement && a.at(-1).height / a.at(-1).width > 1.19 && a.at(-1).height / a.at(-1).width < 1.2) N.faces++; return f.apply(this, a); }; }      // 1024 x 1223, Wander's face at every size
  for (const k of ['width', 'height']) { const d = Object.getOwnPropertyDescriptor(HTMLCanvasElement.prototype, k); Object.defineProperty(HTMLCanvasElement.prototype, k, { ...d, set(v) { if (this.id === 'view') N.sizes++; d.set.call(this, v); } }); }
}
(async () => {
  const server = http.createServer((q, r) => { const f = path.join(root, q.url.split('?')[0].replace(/\/$/, '/index.html')); fs.readFile(f, (e, b) => { r.writeHead(e ? 404 : 200, { 'content-type': TYPE[f.split('.').pop()] ?? 'application/octet-stream' }); r.end(b); }); }).listen(0); await new Promise(k => server.on('listening', k));
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--no-proxy-server'] }), p = await (await b.newContext({ viewport: { width: 240, height: 520 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true })).newPage(), bad = []; p.on('pageerror', e => bad.push(e.message));
  await p.addInitScript(count); await p.goto(`http://127.0.0.1:${server.address().port}/?who=wander`); await p.waitForFunction('window.wonderland && !document.getElementById("loading")', null, { timeout: 120000, polling: 200 }); await p.waitForFunction('wonderland.life.everyone().length >= 4', null, { timeout: 120000, polling: 300 }); await p.waitForTimeout(3000);
  const r = await p.evaluate(async () => {
    const w = wonderland, r = {}, wait = ms => new Promise(k => setTimeout(k, ms)), until = async f => { for (let i = 0; i < 600 && !f(); i++) await wait(50); return f(); };
    // A shut menu is not read.
    let read = 0; for (const row of w.menu.rows) if (!row.over) { const f = row.read; row.read = () => { read++; f(); }; } w.menu.refresh(); r.shut = read; w.menu.show('picture'); w.menu.open(true); r.open = read; w.menu.open(false);
    // From behind nobody sees your face. A full turn later the camera has seen it.
    w.camera.yaw = w.player.facing + Math.PI; w.camera.pitch = 0.18; let k = 0; const { face } = w.cast.now.here.her, making = setInterval(() => { face.feel = k++ % 2 ? null : 'laugh'; }, 400); await wait(1500); N.faces = 0; await wait(4000); r.behind = N.faces; w.camera.yaw = w.player.facing; r.before = await until(() => N.faces); clearInterval(making); face.feel = null;
    // Walking on a slow computer: the picture gets softer, the canvas stays.
    // The house is told that every picture of a walk comes late, from the sharpest step: how fast this computer is says nothing then.
    const input = w.input.read, frame = w.quality.frame; w.quality.choose('auto'); await wait(1500); N.sizes = 0; const sharp = w.quality.now.res; w.quality.frame = (s, busy, moving) => frame(moving ? 0.05 : 0.01, busy, moving); w.input.read = () => ({ x: 0.2, z: 1, run: false, rise: 0 }); r.softer = await until(() => w.quality.now.res < sharp) || await until(() => w.quality.now.res < sharp); w.quality.frame = frame; r.sizes = N.sizes; return r;
  });
  if (out) await p.screenshot({ path: out });
  Object.assign(r, await p.evaluate(async () => {
    const w = wonderland, wait = ms => new Promise(k => setTimeout(k, ms)); w.input.read = () => ({ x: 0, z: 0, run: false, rise: 0 }); await wait(500);
    // Another level of detail: the programs are asked for before it, a few at a time, and none are left for the change itself.
    let changed = null, first = true; const start = N.links, stop = w.quality.follow(() => { if (first) first = false; else changed = N.links; }); let most = 0, was = N.links; const see = () => { most = Math.max(most, N.links - was); was = N.links; if (globalThis.seeing) requestAnimationFrame(see); }; globalThis.seeing = true; see();
    w.quality.choose('custom'); w.quality.set('people', 'low'); for (let i = 0; i < 1200 && changed === null; i++) await wait(50); await wait(2500); globalThis.seeing = false; stop(); return { ahead: changed - start, late: N.links - changed, most };
  }));
  await b.close(); server.close(); console.log(JSON.stringify(r)); assert.deepEqual(bad, []);
  assert.equal(r.shut, 0, 'a shut menu is read again with every change'); assert(r.open > 0, 'an open one is'); assert.equal(r.behind, 0, 'a face is painted that nobody sees'); assert(r.before, 'a face that is seen is not painted');
  assert(r.softer, 'the picture never got softer, so nothing was checked'); assert.equal(r.sizes, 0, 'the canvas is made again in the middle of a walk'); assert(r.ahead > 20, 'the programs of another level are not asked for ahead'); assert.equal(r.late, 0, `${r.late} programs are made at the change itself`); assert(r.most <= 6, `${r.most} programs in one picture`);
  console.log('smooth: nothing long happens in the middle of play');
})().catch(e => { console.error(e.message); process.exit(1); });
