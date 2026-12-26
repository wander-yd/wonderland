// node tools/menu.cjs [folder for pictures] : the menu, the buttons and the camera of the character creator, in the real house, on a computer and on phones, in both languages.
const { chromium } = require('playwright'), http = require('http'), fs = require('fs'), path = require('path'), assert = require('assert');
const SCREENS = { desk: [1280, 800, false, 'zh-Hant'], phone: [390, 844, true, 'zh-Hant'], small: [360, 640, true, 'en'], wide: [844, 390, true, 'en'] };
(async () => {
  const T = { '.js': 'text/javascript', '.html': 'text/html', '.json': 'application/json', '.webp': 'image/webp', '.svg': 'image/svg+xml' }, out = process.argv[2], bad = []; if (out) fs.mkdirSync(out, { recursive: true });
  const s = http.createServer((q, a) => fs.readFile(path.join(__dirname, '..', q.url.split('?')[0]), (e, d) => { a.writeHead(e ? 404 : 200, { 'content-type': T[path.extname(q.url.split('?')[0])] || 'application/octet-stream' }); a.end(d); })).listen(0);
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  await Promise.all(Object.entries(SCREENS).map(async ([name, [width, height, touch, lang]]) => {
    const c = await b.newContext({ viewport: { width, height }, hasTouch: touch, isMobile: touch }), p = await c.newPage(), sheet = touch && height > width;
    p.on('pageerror', e => { console.error(name, e.stack); bad.push(e.message); }); p.on('response', r => r.status() >= 400 && !/favicon/.test(r.url()) && bad.push(r.status() + ' ' + r.url()));
    await p.goto(`http://localhost:${s.address().port}/index.html?still&lang=${lang}`); await p.waitForFunction('window.wonderland', null, { timeout: 90000 }); await p.evaluate(() => Promise.all(['homeReady', 'daisyReady', 'metachanReady', 'wanderReady', 'lumoReady'].map(k => wonderland[k])));
    const run = (n = 40) => p.evaluate(n => { for (let i = 0; i < n; i++) wonderland.step(1 / 30); wonderland.draw(); }, n), shot = async n => { if (out) { await run(2); await p.waitForTimeout(200); await p.screenshot({ path: path.join(out, `${name}-${n}.jpg`), type: 'jpeg', quality: 82 }); } };
    const cdp = await c.newCDPSession(p), finger = (type, x, y) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y }] }), swipe = async (x, y, dx, dy) => { await finger('touchStart', x, y); for (let i = 1; i <= 8; i++) await finger('touchMove', x + dx * i / 8, y + dy * i / 8); await run(20); await finger('touchEnd'); await run(20); };
    const at = () => p.evaluate(() => { const { player: { x, z }, camera: { yaw, pitch, zoom } } = wonderland; return { x, z, yaw, pitch, zoom }; }), hit = sel => p.locator(sel).first().click(), box = sel => p.evaluate(sel => { const r = document.querySelector(sel).getBoundingClientRect(); return { top: r.top, left: r.left, right: r.right, bottom: r.bottom, height: r.height }; }, sel);
    await run(); await shot('start');
    // Nothing on the picture lies over anything else, also with the most there can be to do.
    const over = () => p.evaluate(() => { const all = ['#where', '#plan', '#dock', '#acts', '#menu', '#stage'].map(s => [s, document.querySelector(s)]).filter(([, e]) => e.offsetParent !== null || getComputedStyle(e).position === 'fixed' && getComputedStyle(e).display !== 'none' && e.getClientRects().length).map(([s, e]) => [s, e.getBoundingClientRect()]).filter(([, r]) => r.width && r.height); return all.flatMap(([a, q], i) => all.slice(i + 1).filter(([, r]) => q.left < r.right && r.left < q.right && q.top < r.bottom && r.top < q.bottom).map(([b]) => a + ' and ' + b)); });
    await p.evaluate(() => { for (const [id, text] of [['swap', 'Change to · Lotus and water light'], ['rest', 'Sit · low stool under the stars']]) { const e = document.getElementById(id); e.hidden = false; e.firstElementChild.textContent = text; } }); await p.waitForTimeout(50); assert.deepEqual(await over(), [], name); if (out) await p.screenshot({ path: path.join(out, `${name}-acts.jpg`), type: 'jpeg' });
    await p.evaluate(() => { for (const id of ['swap', 'rest']) document.getElementById(id).hidden = true; });
    // Every page: nothing is cut off sideways, and every button is big enough for a thumb.
    const before = await at(); await hit('#open'); assert(await p.evaluate(() => wonderland.menu.isOpen));
    for (const id of ['walk', 'maker', 'pose', 'rooms', 'general', 'picture', 'sound', 'guide']) {
      await p.evaluate(id => wonderland.menu.show(id), id); await run(50); await shot(id); assert.deepEqual(await over(), [], `${name} ${id}`);
      const wrong = await p.evaluate(() => { const m = document.querySelector('#menu').getBoundingClientRect(), page = document.querySelector('.page:not([hidden])'); return [...page.querySelectorAll('button,.pick label,[type=range],[role=switch]')].filter(e => e.offsetParent && !e.closest('.strip,.many,.cards,.stills')).flatMap(e => { const r = e.getBoundingClientRect(), what = `${e.textContent || e.type} ${Math.round(r.width)}x${Math.round(r.height)}`; return r.left < m.left - 1 || r.right > m.right + 1 ? ['outside: ' + what] : r.height < 32 || r.width < 30 ? ['small: ' + what] : []; }); }); assert.deepEqual(wrong, [], `${name} ${id}`);
      const cut = await p.evaluate(() => [...document.querySelectorAll('.tabs span,.subs span,.pick span,h2')].filter(e => e.offsetParent && e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).display !== 'inline' || e.offsetParent && e.closest('button') && e.getBoundingClientRect().width > e.closest('button').getBoundingClientRect().width + 1).map(e => e.textContent)); assert.deepEqual(cut, [], `${name} ${id}: words cut off`);
    }
    // The creator shows you from the front, with nothing between, and puts the camera back afterwards.
    await p.evaluate(() => wonderland.menu.show('maker')); await run(60);
    const facing = () => p.evaluate(() => Math.cos(wonderland.player.facing - wonderland.camera.yaw)), seen = () => p.evaluate(() => { const { player: { x, y, z }, camera: { tall }, lens } = wonderland, V = lens.position.constructor, on = h => { const v = new V(x, y + h, z).project(lens); return { x: (v.x + 1) / 2 * innerWidth, y: (1 - v.y) / 2 * innerHeight }; }; return { head: on(tall * 1.08), feet: on(0) }; });
    const inFree = async () => { const m = await box('#menu'), v = await seen(); for (const q of [v.head, v.feet]) assert(q.x > 0 && q.y > -4 && (sheet ? q.y < m.top : q.y < height + 4 && q.x < m.left), `${name}: not in the free part ${JSON.stringify([v, m])}`); };
    assert(await facing() > 0.99, 'from the front'); await inFree();
    await hit('#stage label:nth-child(2)'); await run(60); assert(await facing() < -0.99, 'from the back'); await shot('back'); await hit('#stage label:nth-child(3)'); await run(60); assert(await facing() > 0.99); await shot('look-face'); await hit('#stage label:nth-child(1)'); await run(60);
    const parts = '#page-maker .head .pick:not(.many) label:nth-child'; for (const [i, n] of [[2, 'hair'], [3, 'face'], [4, 'clothes']]) { await hit(`${parts}(${i})`); await run(60); await shot('maker-' + n); }
    await p.evaluate(() => [...document.querySelectorAll('#page-maker .pick:not(.strip) label')].find(l => /^(單件|Piece)$/.test(l.textContent)).querySelector('input').click()); await run(10); await shot('maker-pieces');
    if (touch) { const was = await at(); await swipe(width * 0.2, height * 0.25, 60, 0); const now = await at(); assert(was.x === now.x && was.z === now.z, 'a finger walks while the creator is open'); assert(Math.abs(now.yaw - was.yaw) > 0.1, 'a finger turns the view'); }
    if (sheet) {
      const h = async () => (await box('#menu')).height / height, half = await h(); await swipe(width * 0.3, (await box('header')).top + 20, 0, -height * 0.3); assert(await h() > 0.85, 'up'); await shot('high'); await swipe(width * 0.3, (await box('header')).top + 20, 0, height * 0.55); assert(await h() < 0.35, 'down'); await run(60); await inFree(); await shot('low');
      await swipe(width * 0.3, (await box('header')).top + 20, 0, height * 0.28); assert(!await p.evaluate(() => wonderland.menu.isOpen), 'pushed away'); await run(5); await hit('#open'); assert(await h() < 0.35); await p.locator('.grab').tap(); assert(Math.abs(await h() - half) < 0.01, 'a tap on the handle');
    }
    await hit('.shut'); await run(3); const after = await at(); for (const k in before) assert(Math.abs(after[k] - before[k]) < 0.01, `${name}: ${k} was ${before[k]} and is ${after[k]}`);
    // The buttons on the picture.
    await hit('#eye'); assert.equal(await p.evaluate(() => wonderland.camera.zoom), 0); await run(3); assert.equal(await p.getAttribute('#eye', 'aria-pressed'), 'true'); await hit('#eye');
    await hit('#plan'); assert(await p.evaluate(() => document.querySelector('#map').hidden)); await shot('no-plan'); await hit('#plan'); assert(await p.evaluate(() => !document.querySelector('#map').hidden));
    await hit('#who'); assert.equal(await p.evaluate(() => wonderland.menu.at), 'walk'); await p.evaluate(() => { [...document.querySelectorAll('#page-walk .cards label')].find(l => l.textContent === 'Lotus').querySelector('input').click(); }); await p.waitForFunction(() => wonderland.cast.who === 'lotus'); await p.evaluate(() => wonderland.menu.show('maker')); await run(60); assert(await facing() > 0.99); await inFree(); await shot('lotus');
    await p.evaluate(() => wonderland.menu.open(false));
    if (!touch) { await p.keyboard.press('Escape'); assert(await p.evaluate(() => wonderland.menu.isOpen)); await p.focus('.tabs [aria-selected=true]'); await p.keyboard.press('ArrowDown'); assert.equal(await p.evaluate(() => wonderland.menu.at), 'pose'); await p.keyboard.press('Escape'); assert(!await p.evaluate(() => wonderland.menu.isOpen)); }
    console.log(name, 'fine'); await c.close();
  }));
  assert.deepEqual(bad, []); console.log('no errors'); await b.close(); s.close();
})().catch(e => { console.error(e); process.exit(1); });
