// node tools/backup.cjs [folder for pictures] [desk|phone] : a backup in the real house, in a browser. Saved on one device, brought back on an empty one and on one in use, with the buttons a person presses.
const { chromium } = require('playwright'), http = require('http'), fs = require('fs'), path = require('path'), os = require('os'), assert = require('assert');
const SCREENS = { desk: [1280, 800, false], phone: [390, 844, true] }, args = process.argv.slice(2), out = args.find(a => !SCREENS[a]), which = args.filter(a => SCREENS[a]);
(async () => {
  const T = { '.js': 'text/javascript', '.html': 'text/html', '.json': 'application/json', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.mp3': 'audio/mpeg' }, bad = [], dir = fs.mkdtempSync(path.join(os.tmpdir(), 'backup-')); if (out) fs.mkdirSync(out, { recursive: true });
  const s = http.createServer((q, a) => fs.readFile(path.join(__dirname, '..', q.url.split('?')[0]), (e, d) => { a.writeHead(e ? 404 : 200, { 'content-type': T[path.extname(q.url.split('?')[0])] || 'application/octet-stream', 'cross-origin-opener-policy': 'same-origin', 'cross-origin-embedder-policy': 'require-corp' }); a.end(d); })); await new Promise(r => s.listen(0, r)); const at = `http://localhost:${s.address().port}/index.html?still`;
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  await Promise.all((which.length ? which : Object.keys(SCREENS)).map(async name => {
    const [width, height, touch] = SCREENS[name], mp3 = path.join(__dirname, '..', 'sounds/small', fs.readdirSync(path.join(__dirname, '..', 'sounds/small')).find(f => /\.mp3$/.test(f)));
    // Another device each time. first: what it kept before.
    const device = async (first = {}) => {
      const c = await b.newContext({ viewport: { width, height }, hasTouch: touch, isMobile: touch, locale: 'zh-TW', acceptDownloads: true }), p = await c.newPage(); p.setDefaultTimeout(30000); p.on('pageerror', e => bad.push(`${name}: ${e.stack}`));
      await c.addInitScript(first => { if (!localStorage.length) for (const [k, v] of Object.entries(first)) localStorage.setItem('wonderland:' + k, v); }, first);
      const up = () => p.waitForFunction(() => window.wonderland && !document.getElementById('loading'), null, { timeout: 90000 }); await p.goto(at); await up();
      const press = zh => p.locator('#menu button').filter({ visible: true }).filter({ hasText: new RegExp('^' + zh) }).first().click(), open = () => p.evaluate(() => { wonderland.menu.show('general'); wonderland.menu.open(true); }), says = re => p.waitForFunction(re => new RegExp(re).test(document.querySelector('#page-backup p').textContent), re);
      return { c, p, up, press, open, says, kept: () => p.evaluate(() => Object.fromEntries(Object.entries(localStorage).map(([k, v]) => [k.slice(11), v]))), picture: async k => { if (out) { await p.evaluate(() => { for (let i = 0; i < 5; i++) wonderland.step(1 / 30); wonderland.draw(); }); await p.screenshot({ path: path.join(out, `${name}-${k}.png`) }); } },
        async into(file) { await p.evaluate(() => { window.before = true; }); await p.setInputFiles('#backup', file); await p.waitForFunction(() => !window.before); await up(); } };
    };
    const look = '{"v":1,"dye":"#5b86bd","cm":150}', mine = { 'look:daisy': look, 'wears:daisy': 'coat', brightness: '80', quality: '{"mode":"low"}', saved: JSON.stringify({ v: 1, list: [{ id: 'saved-1', who: 'daisy', name: '藍色', look: { cm: 150 }, wears: 'coat' }] }) };
    const A = await device(mine); await A.p.setInputFiles('#own-songs', mp3); await A.p.waitForFunction(() => wonderland.sound.own.list().length === 1); await A.open(); await A.press('備份'); await A.picture('1-page');
    const [d] = await Promise.all([A.p.waitForEvent('download'), A.press('存成一個檔案')]), file = path.join(dir, name + '-' + d.suggestedFilename()); assert.match(d.suggestedFilename(), /^wonderland-\d{8}-\d{4}\.wonderland$/); await d.saveAs(file); await A.says('^存在「下載」裏了'); await A.picture('2-saved'); await A.c.close();
    // An empty device.
    const B = await device(); await B.open(); await B.press('備份'); await B.into(file); await B.says('^拿回來 \\d+ 樣。$'); await B.picture('3-empty'); let k = await B.kept(); for (const n of ['look:daisy', 'wears:daisy', 'brightness', 'saved']) assert.equal(k[n], mine[n], n); assert.equal(k.quality, undefined);
    assert.equal(await B.p.evaluate(async () => { const { own } = wonderland.sound; await own.ready; const [q] = own.list(); return (await (await fetch(await own.address(q.id))).blob()).size; }), fs.statSync(mp3).size, 'the song'); await B.p.waitForFunction(() => wonderland.wardrobe.wears('daisy') === 'coat');
    assert(!await B.p.locator('#page-backup .go').filter({ hasText: '造型和設定' }).isVisible()); await B.p.setInputFiles('#backup', file); await B.says('這裏都有了'); await B.p.setInputFiles('#backup', mp3); await B.says('不是木屋的備份'); await B.c.close();
    // One that is in use keeps its own, until its owner says otherwise, and can go back.
    const C = await device({ 'wears:daisy': 'knit', brightness: '60' }); await C.open(); await C.press('備份'); await C.into(file); await C.says('兩邊不同'); await C.picture('4-both'); k = await C.kept(); assert.deepEqual([k['wears:daisy'], k.brightness, k['look:daisy']], ['knit', '60', look]);
    const change = async zh => { await C.press('造型和設定'); await C.p.evaluate(() => { window.before = true; }); await C.p.locator('#page-choices label').filter({ hasText: zh }).click(); await C.p.waitForFunction(() => !window.before); await C.up(); await C.open(); await C.press('備份'); };
    await change('的備份'); k = await C.kept(); assert.deepEqual([k['wears:daisy'], k.brightness], ['coat', '80']); await change('這裏原本的'); k = await C.kept(); assert.deepEqual([k['wears:daisy'], k.brightness], ['knit', '60']); await C.c.close(); console.log(name, 'fine');
  })).finally(() => { fs.rmSync(dir, { recursive: true }); }); await b.close(); s.close(); if (bad.length) { console.log(bad.join('\n')); process.exit(1); }
})().catch(e => { console.error(e); process.exit(1); });
