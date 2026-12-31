// node tools/pad.cjs <folder> [keys,pads,phone,english] : keys of one's own, Ctrl as a key, a made-up gamepad and sitting on the floor, in the real house, with pictures.
const { chromium } = require('playwright'), http = require('http'), fs = require('fs'), path = require('path'), assert = require('assert/strict');
(async () => {
  const T = { '.js': 'text/javascript', '.html': 'text/html', '.json': 'application/json', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.png': 'image/png' }, out = process.argv[2] ?? 'pad', root = path.join(__dirname, '..'); fs.mkdirSync(out, { recursive: true });
  const s = http.createServer((q, a) => fs.readFile(path.join(root, q.url.split('?')[0]), (e, d) => { a.writeHead(e ? 404 : 200, { 'content-type': T[path.extname(q.url.split('?')[0])] || 'application/octet-stream' }); a.end(d); })).listen(0);
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] }), errors = [];
  const open = async (set, lang = 'zh-Hant') => {
    const p = await b.newPage(set); p.on('pageerror', e => { errors.push(e.message); console.log('ERR', e.message); process.exit(1); });
    await p.addInitScript(() => { const pad = window.__pad = { id: 'Xbox', connected: true, mapping: 'standard', axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false, value: 0 })) }; navigator.getGamepads = () => [window.__there ? pad : null]; });
    await p.goto(`http://localhost:${s.address().port}/index.html?still&who=wander&lang=${lang}`); await p.waitForFunction('window.wonderland', null, { timeout: 60000 }); await p.evaluate(() => wonderland.wanderReady); await p.evaluate(() => { document.getElementById('help').hidden = true; }); if (process.argv.includes('--times')) console.log('open after', Math.round(performance.now() / 1000)); return p;
  };
  const step = (p, sec) => p.evaluate(sec => { for (let i = 0; i < sec * 20; i++) wonderland.step(1 / 20); }, sec), at = p => p.evaluate(() => { const { x, y, z, facing, moves } = wonderland.player; return { x, y, z, facing, stance: moves.stance, worn: wonderland.posing.wearer.worn, yaw: wonderland.camera.yaw }; });
  const put = p => p.evaluate(() => { const w = wonderland; w.rest.leave(); w.player.moves.reset(); w.posing.wearer.drop(); Object.assign(w.player, { x: 11, y: 0, z: 10.5, facing: 0.6, vx: 0, vz: 0, vy: 0 }); w.camera.yaw = 0.6 + 0.5; w.camera.pitch = 0.2; }), shot = async (p, n) => { await p.evaluate(() => wonderland.draw()); await p.screenshot({ path: path.join(out, n + '.png') }); };
  const press = async (p, n) => { await p.evaluate(n => { __pad.buttons[n] = { pressed: true, value: 1 }; wonderland.step(1 / 30); __pad.buttons[n] = { pressed: false, value: 0 }; wonderland.step(1 / 30); }, n); };

  const keys = async () => {
  const p = await open({ viewport: { width: 1280, height: 720 } });
  // T sits down, T gets up, walking gets up.
  await put(p); await step(p, 0.5); await p.keyboard.press('KeyT'); await step(p, 1.5); assert.equal((await at(p)).worn, 'pose:floor'); await shot(p, 'floor'); await p.keyboard.press('KeyT'); await step(p, 1); assert.equal((await at(p)).worn, '');
  await p.keyboard.press('KeyT'); await step(p, 1); const before = await at(p); await p.keyboard.down('KeyW'); await step(p, 1); await p.keyboard.up('KeyW'); { const a = await at(p); assert.equal(a.worn, ''); assert(Math.hypot(a.x - before.x, a.z - before.z) > 0.5, 'walks off'); }
  // The set with Ctrl.
  await p.evaluate(() => { wonderland.menu.show('keys'); wonderland.menu.open(true); }); await shot(p, 'page-usual'); await p.locator('[data-is=key-set] label').nth(1).click(); await shot(p, 'page-ctrl'); await p.evaluate(() => { wonderland.menu.open(false); document.getElementById('view').focus(); }); await put(p); await step(p, 0.3);
  await p.keyboard.down('ControlLeft'); await step(p, 0.6); let a = await at(p); assert.equal(a.stance, 'crouch'); await p.keyboard.down('KeyD'); await step(p, 0.6); const c = await at(p); assert(Math.hypot(c.x - a.x, c.z - a.z) > 0.2, 'walks with Ctrl down');
  assert.equal(await p.evaluate(() => { const e = new Event('beforeunload', { cancelable: true }); dispatchEvent(e); return e.defaultPrevented; }), true, 'asks before the tab closes'); await p.keyboard.up('KeyD'); await p.keyboard.up('ControlLeft'); assert.equal(await p.evaluate(() => { const e = new Event('beforeunload', { cancelable: true }); dispatchEvent(e); return e.defaultPrevented; }), false);
  await p.keyboard.press('ControlLeft'); await step(p, 0.5); await p.keyboard.press('KeyX'); await step(p, 1.2); assert.equal((await at(p)).worn, 'pose:floor', 'X sits'); await p.keyboard.press('KeyZ'); await step(p, 1.5); a = await at(p); assert.equal(a.stance, 'prone', 'Z lies'); assert.equal(a.worn, ''); await p.keyboard.press('KeyZ'); await step(p, 1);
  // One's own.
  await p.evaluate(() => { wonderland.menu.show('keys'); wonderland.menu.open(true); }); await p.locator('[data-is=key-set] label').nth(2).click(); const row = n => p.locator('.own-keys .cap').nth(n); await row(5).click(); await shot(p, 'page-waits'); await p.keyboard.press('KeyF'); await shot(p, 'page-swapped');
  assert.equal(await row(5).textContent(), 'F'); await p.evaluate(() => { wonderland.menu.open(false); document.getElementById('view').focus(); }); await put(p); await step(p, 0.3); await p.keyboard.down('KeyF'); await step(p, 0.2); assert((await at(p)).y > 0.05, 'F jumps now'); await p.keyboard.up('KeyF'); await step(p, 1.5); await p.keyboard.press('Slash'); await shot(p, 'sheet'); await p.keyboard.press('Slash');
  await p.evaluate(() => { wonderland.menu.show('keys'); wonderland.menu.open(true); }); await p.locator('[data-is=key-reset] , button:text("這一組變回原本")').first().click(); await p.locator('[data-is=key-set] label').nth(0).click(); await p.evaluate(() => { wonderland.menu.open(false); document.getElementById('view').focus(); });
  await p.close(); };

  // The gamepad.
  const pads = async () => { const p = await open({ viewport: { width: 1280, height: 720 } }); let a;
  await put(p); await p.evaluate(() => { window.__there = true; dispatchEvent(new Event('gamepadconnected')); __pad.axes = [0, -1, 0, 0]; }); a = await at(p); await step(p, 1); let d = await at(p); const far = Math.hypot(d.x - a.x, d.z - a.z); assert(far > 1, 'the stick walks'); await put(p); await p.evaluate(() => { __pad.axes = [0, -0.45, 0, 0]; }); a = await at(p); await step(p, 1); d = await at(p); assert(Math.hypot(d.x - a.x, d.z - a.z) < far * 0.6, 'half pushed is slower');
  await p.evaluate(() => { __pad.axes = [0, 0, 1, 0]; }); await step(p, 0.4); assert(Math.abs((await at(p)).yaw - d.yaw) > 0.4, 'the other one looks round'); await p.evaluate(() => { __pad.axes = [0, 0, 0, 0]; }); await put(p); await press(p, 13); await step(p, 1); assert.equal((await at(p)).worn, 'pose:floor'); await press(p, 0); await step(p, 1); assert.equal((await at(p)).worn, '', 'a jump gets you up');
  await p.evaluate(() => { const w = wonderland; Object.assign(w.player, { x: 12.6, z: 1.5, facing: Math.PI, y: 0 }); w.camera.yaw = 0; }); await step(p, 1); await shot(p, 'prompts-pad');
  await press(p, 9); assert(await p.evaluate(() => wonderland.menu.isOpen)); for (let i = 0; i < 2; i++) await press(p, 13); await press(p, 15); await shot(p, 'menu-pad'); assert(await p.evaluate(() => document.activeElement?.closest('#menu') && document.activeElement !== document.getElementById('menu'))); await press(p, 9); assert(!await p.evaluate(() => wonderland.menu.isOpen));
  await p.evaluate(() => { wonderland.menu.show('guide'); wonderland.menu.open(true); }); await shot(p, 'guide-pad'); await p.close(); };

  // A phone: a long press on 蹲下 sits, a short one crouches, and the page fits.
  const phone = async (lang, n) => {
    const q = await open({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true }, lang); await put(q); await step(q, 0.5);
    const long = ms => q.evaluate(async ms => { const e = document.getElementById('crouch'), r = e.getBoundingClientRect(), o = { bubbles: true, pointerId: 5, pointerType: 'touch', clientX: r.x + 20, clientY: r.y + 20 }; e.dispatchEvent(new PointerEvent('pointerdown', o)); await new Promise(k => setTimeout(k, ms)); e.dispatchEvent(new PointerEvent('pointerup', o)); e.dispatchEvent(new MouseEvent('click', { bubbles: true, detail: 1 })); }, ms);
    await long(80); await step(q, 0.6); assert.equal((await at(q)).stance, 'crouch'); await long(80); await step(q, 0.8); await long(700); await step(q, 1.5); { const a = await at(q); assert.equal(a.worn, 'pose:floor', 'a long press sits'); assert.equal(a.stance, 'stand'); } await shot(q, n + '-floor');
    await q.evaluate(() => { wonderland.menu.show('keys'); wonderland.menu.open(true); }); await q.locator('[data-is=key-set] label').nth(3).click(); await shot(q, n + '-page'); await q.close();
  };
  const PARTS = { keys, pads, phone: () => phone('zh-Hant', 'phone'), english: () => phone('en', 'phone-en') }; for (const n of process.argv[3]?.split(',') ?? Object.keys(PARTS)) { const t = Date.now(); await PARTS[n](); console.log(`ok ${n}, ${Math.round((Date.now() - t) / 1000)} s`); }
  await b.close(); s.close(); assert.deepEqual(errors, []); console.log('pad: keys of one\'s own, Ctrl, the gamepad and the floor work in the house');
})().catch(e => { console.error(e); process.exit(1); });
