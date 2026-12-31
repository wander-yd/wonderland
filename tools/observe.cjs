// node tools/observe.cjs [folder for pictures] [one of the screens] : looking on without a body, with a mouse and with fingers: the floors, following and becoming somebody, the menu, and back to your own character, who went on living.
const { chromium } = require('playwright'), http = require('http'), fs = require('fs'), path = require('path'), assert = require('assert');
const SCREENS = { mouse: [1280, 800, false, 'zh-Hant'], finger: [390, 844, true, 'en'], side: [844, 390, true, 'zh-Hant'] };
(async () => {
  const T = { '.js': 'text/javascript', '.html': 'text/html', '.json': 'application/json', '.webp': 'image/webp', '.svg': 'image/svg+xml' }, out = process.argv[2], bad = []; if (out) fs.mkdirSync(out, { recursive: true });
  const s = http.createServer((q, a) => fs.readFile(path.join(__dirname, '..', q.url.split('?')[0]), (e, d) => { a.writeHead(e ? 404 : 200, { 'content-type': T[path.extname(q.url.split('?')[0])] || 'application/octet-stream' }); a.end(d); })).listen(0);
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  await Promise.all(Object.entries(SCREENS).filter(([n]) => !process.argv[3] || n === process.argv[3]).map(async ([name, [width, height, touch, lang]]) => {
    const c = await b.newContext({ viewport: { width, height }, hasTouch: touch, isMobile: touch }), p = await c.newPage(); p.setDefaultTimeout(20000); p.on('pageerror', e => { console.error(name, e.stack); bad.push(e.message); });
    await p.goto(`http://localhost:${s.address().port}/index.html?still&lang=${lang}&time=day`); await p.waitForFunction('window.wonderland', null, { timeout: 90000 }); await p.evaluate(() => Promise.all(['homeReady', 'daisyReady', 'metachanReady', 'wanderReady', 'lumoReady'].map(k => wonderland[k])));
    await p.evaluate(() => { wonderland.live(true); wonderland.input.used = true; });
    const get = f => p.evaluate(f), run = (n = 3) => p.evaluate(n => { for (let i = 0; i < n; i++) wonderland.step(1 / 30); wonderland.draw(); }, n), until = async f => { for (let i = 0; i < 40; i++) { await run(1); if (await p.evaluate(f)) return; await p.waitForTimeout(50); } assert.fail(`${name}: never ${f}`); };
    const shot = async n => { if (out) { await run(); await p.waitForTimeout(500); await p.screenshot({ path: path.join(out, `${name}-${n}.jpg`), type: 'jpeg', quality: 82 }); } };
    const press = q => touch ? p.locator(q).tap() : p.locator(q).click(), at = id => p.evaluate(id => { const { life, lens, renderer } = wonderland, v = life.head(id, lens.position.clone()).project(lens); return [(v.x + 1) / 2 * innerWidth, (1 - v.y) / 2 * innerHeight + 4]; }, id);
    const tapOn = async id => { const [x, y] = await at(id); if (touch) await p.touchscreen.tap(x, y); else await p.mouse.click(x, y); }, open = () => get(() => wonderland.observe.on);
    const clear = () => get(() => { const all = [...document.querySelectorAll('#floors,#someone,#dock button,#chat,#plan,#moves button,#where')].map(e => ({ id: e.id || e.parentElement.id, r: e.getBoundingClientRect() })).filter(q => q.r.width); return [...all.filter(q => q.r.left < 0 || q.r.right > innerWidth || q.r.bottom > innerHeight).map(q => q.id + ' is off the screen'), ...all.flatMap((a, i) => all.slice(i + 1).filter(b => a.id !== b.id && a.r.left < b.r.right - 1 && b.r.left < a.r.right - 1 && a.r.top < b.r.bottom - 1 && b.r.top < a.r.bottom - 1).map(b => `${a.id} on ${b.id}`))]; });

    // Up, and the house is whole in the picture on every floor.
    await run(10); if (touch) { await press('#eye'); await press('#views button:nth-child(3)'); } else await p.keyboard.press('o'); await until(() => wonderland.observe.on); await run(45);
    for (const [n, f] of [['ground', 0], ['upper', 1], ['roof', 2]]) {
      await press(`[data-floor="${f}"]`); await run(45); assert.equal(await get(() => wonderland.observe.cut), f < 2); await shot(n); assert.deepEqual(await clear(), [], `${name}, ${n}`);
      const out = await p.evaluate(f => [0, 18].flatMap(x => [0, 12].map(z => { const v = wonderland.lens.position.clone().set(x, [0, 3, 5.6][f], z).project(wonderland.lens); return [x, z, v.x, v.y]; })).filter(q => Math.abs(q[2]) > 1 || Math.abs(q[3]) > 1), f); assert.deepEqual(out, [], `${name}: the house is cut off on ${n}`);
    }
    assert.equal(await get(() => localStorage.getItem('wonderland:who') ?? 'wander'), 'wander', 'nobody is remembered as who you are'); assert(!await get(() => wonderland.cast.list().some(q => q.id === 'observer')));
    if (touch) { await press('#eye'); assert(await p.locator('#views').isVisible(), 'no way back to see'); await press('#eye'); }
    // Closer, on somebody: the small menu, then after them.
    await press('[data-floor="0"]'); await run(45); const near = await at('daisy'); for (let i = 0; i < 9; i++) if (touch) await p.evaluate(a => wonderland.camera.zoomBy(-0.4, a), near); else { await p.mouse.move(...near); await p.mouse.wheel(0, -100); } await run(5);
    const now = await at('daisy'); assert(Math.hypot(now[0] - near[0], now[1] - near[1]) < 60, `${name}: it left the pointer, ${near} ${now}`);
    await tapOn('daisy'); await run(); assert.equal(await get(() => wonderland.observe.picked), 'daisy'); await shot('picked'); await press('[data-do=along]'); await run(20); assert.equal(await get(() => wonderland.observe.following), 'daisy'); assert(await get(() => { const { lens, life } = wonderland, v = life.head('daisy', lens.position.clone()); return v.distanceTo(lens.position) < 4; })); await shot('followed'); assert.deepEqual(await clear(), [], name + ', following');
    // Every page of the menu opens. Those about yourself bring you back.
    await get(() => { for (const at of ['general', 'sky', 'picture', 'home', 'chat', 'guide', 'people']) { wonderland.menu.show(at); wonderland.menu.open(true); wonderland.step(1 / 30); } }); assert(await open()); await get(() => wonderland.menu.open(false));
    await get(() => { for (let i = 0; i < 900; i++) wonderland.step(1 / 30); });
    await get(() => { wonderland.menu.show('clothes'); wonderland.menu.open(true); }); await until(() => !wonderland.observe.on && wonderland.cast.who === 'wander'); await run(20); await shot('clothes'); await get(() => wonderland.menu.open(false)); await run(5);
    assert(await get(() => { const { player } = wonderland; return player.x > -1 && !document.body.classList.contains('observing') && document.getElementById('floors').hidden && wonderland.lens.fov === wonderland.camera.fov; }), name + ': not back');
    // Flying by hand, through a wall, and turning into somebody.
    await get(() => wonderland.observe.toggle()); await run(45); await get(() => { wonderland.input.held = -1; for (let i = 0; i < 210; i++) wonderland.step(1 / 30); wonderland.input.held = 0; }); assert(await get(() => wonderland.observe.view.p.y < 1)); await press('[data-floor="0"]'); await run(45); await tapOn('daisy'); await run(); await press('#someone [data-do=become]'); await until(() => wonderland.cast.who === 'daisy' && !wonderland.observe.on); await run(20); await shot('became');
    // Back by the key and at once through your own eyes: the second key must not get lost on the way.
    if (!touch) { await p.keyboard.press('o'); await until(() => wonderland.observe.on); await run(45); await p.keyboard.press('o'); await p.keyboard.press('v'); await until(() => !wonderland.observe.on); await run(20); assert(await get(() => wonderland.camera.zoom === 0 && wonderland.camera.dist < 0.1)); await p.keyboard.press('v'); await run(20); assert(await get(() => wonderland.camera.zoom > 1)); }
    assert.equal(await get(() => wonderland.crew.by('wander').home.figure?.visible ?? true), true); console.log(name, 'fine'); await c.close();
  }));
  assert.deepEqual(bad, []); console.log('no errors'); await b.close(); s.close();
})().catch(e => { console.error(e.message, e.actual ?? '', e.stack); process.exit(1); });
