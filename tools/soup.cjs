// node tools/soup.cjs [folder for pictures] [mouse, phone or side: only that part] : the pot in a browser the way a player does it: F, the mouse going round, the space bar, walking off, the fire; on a phone a finger and the button.
const { chromium } = require('playwright'), http = require('http'), fs = require('fs'), path = require('path'), assert = require('assert');
(async () => {
  const T = { '.js': 'text/javascript', '.html': 'text/html', '.json': 'application/json', '.webp': 'image/webp', '.svg': 'image/svg+xml' }, out = process.argv[2], bad = []; if (out) fs.mkdirSync(out, { recursive: true });
  const s = http.createServer((q, a) => fs.readFile(path.join(__dirname, '..', q.url.split('?')[0]), (e, d) => { a.writeHead(e ? 404 : 200, { 'content-type': T[path.extname(q.url.split('?')[0])] || 'application/octet-stream' }); a.end(d); })).listen(0);
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox'] });
  const visit = async phone => {
    const c = await b.newContext(phone ? { viewport: phone, hasTouch: true, isMobile: true } : { viewport: { width: 900, height: 600 } }), p = await c.newPage(), get = (f, a) => p.evaluate(f, a); p.on('pageerror', e => { console.error(e.stack); bad.push(e.message); });
    await p.goto(`http://localhost:${s.address().port}/index.html?still&lang=zh-Hant&who=wander`); await p.waitForFunction('window.wonderland', null, { timeout: 90000 }); await get(() => wonderland.crew.by('wander').ready);
    await get(async () => { const { fingersOf } = await import('./src/live/fingers.js'), m = wonderland.cast.now.here.motion; for (let i = 0; !fingersOf(m) && i < 300; i++) await new Promise(r => setTimeout(r, 30)); const h = document.getElementById('help'); if (h) h.hidden = true; Object.assign(wonderland.player, { x: 16.8, y: 0, z: 1.25, facing: Math.PI / 2, vx: 0, vz: 0 }); wonderland.camera.yaw = -Math.PI / 2; });
    const run = (s = 0.1) => get(s => { for (let t = 0; t < s - 1e-6; t += 1 / 60) wonderland.step(1 / 60); }, s), on = () => get(() => wonderland.cook.on);
    const at = (dx, dz) => get(async ([dx, dz]) => { const { Vector3 } = await import('three'), { POT, DEEP } = await import('./src/cooking/pot.js'), v = new Vector3(POT.x + dx, POT.y + DEEP, POT.z + dz).project(wonderland.lens); return [(v.x + 1) / 2 * innerWidth, (1 - v.y) / 2 * innerHeight]; }, [dx, dz]);
    const shot = async n => { if (out) { await get(() => wonderland.draw()); await p.screenshot({ path: path.join(out, n + '.jpg'), type: 'jpeg', quality: 88 }); } }; await run(0.3); return { p, get, run, on, at, shot };
  };
  const stand = async v => { await v.get(() => { Object.assign(wonderland.player, { x: 16.95, y: 0, z: 1.68, facing: Math.PI / 2, vx: 0, vz: 0 }); wonderland.camera.yaw = -Math.PI / 2; }); await v.run(0.3); };
  const ready = async v => { await v.run(4.5); assert(await v.get(() => wonderland.cook.ready), 'the ladle is not ready'); }, spin = v => v.get(() => wonderland.pot.spin);
  const cutSome = v => v.get(() => { const { work, cutting } = wonderland, run = s => { for (let t = 0; t < s; t += 1 / 60) wonderland.step(1 / 60); }; Object.assign(wonderland.player, { x: 16.8, z: 1.2 }); work.begin('carrot'); run(2.6); for (let i = 0; i < 7; i++) { work.tap(); run(0.6); } work.end(); run(1.5); return cutting.slices; });
  const mouse = async () => {
    const v = await visit(), { p, get, run, on, at, shot } = v; assert.equal(await cutSome(v), 7); await stand(v); assert.equal(await get(() => wonderland.use.now?.zh), '煮湯'); await shot('1-before'); const zoom = await get(() => wonderland.camera.zoom), look = () => get(() => [wonderland.camera.yaw, wonderland.camera.pitch]);
    await p.keyboard.press('KeyF'); await run(1.2); await shot('2-lid'); await run(1.2); await shot('3-slices'); await ready(v); assert.equal(await get(() => wonderland.camera.zoom), 0); assert.equal(await get(() => wonderland.use.now?.zh), '放下湯勺'); assert.equal(await get(() => wonderland.pot.pieces.length), 7); await shot('4-ready');
    // three rounds with the mouse button down: the soup follows, and rests when the hand rests
    await p.mouse.move(...await at(0.05, 0)); await p.mouse.down(); for (let i = 1; i <= 36; i++) { const a = i / 36 * Math.PI * 6; await p.mouse.move(...await at(Math.cos(a) * 0.05, Math.sin(a) * 0.05)); await run(0.06); } assert(Math.abs(await spin(v)) > 1, `the soup turns with ${await spin(v)}`); await shot('5-stirred'); await p.mouse.up(); await run(8); assert(Math.abs(await spin(v)) < 0.1, 'it never comes to rest');
    await p.keyboard.press('Space'); await run(1); assert(Math.abs(await spin(v)) > 0.5, 'the space bar'); assert.equal(await get(() => wonderland.player.moves.air), false);
    // beside the pot the mouse turns the view
    const was = await look(); await p.mouse.move(60, 200); await p.mouse.down(); await p.mouse.move(120, 230, { steps: 4 }); await p.mouse.up(); await run(0.2); assert(Math.abs((await look())[0] - was[0]) > 0.1);
    // walking off, the view and the ladle go back; the pot stays open
    await p.keyboard.down('KeyS'); await run(0.4); await p.keyboard.up('KeyS'); assert(!await on()); await run(1.2); assert.equal(await get(() => wonderland.camera.zoom), zoom); assert.equal(await get(() => wonderland.cook.held), 0); await shot('6-left');
    // the fire under the pot can still be put out, and the burner under the lid sends the lid home
    await stand(v); await get(() => { const { stove } = wonderland; stove.toggle(stove.list[3], true); }); await run(1); assert.equal(await get(() => wonderland.cook.off), 0); await shot('7-lid-home');
    await stand(v); assert.equal(await get(() => wonderland.use.now?.zh), '煮湯', 'coming back'); await p.keyboard.press('KeyF'); await ready(v); await p.keyboard.press('KeyF'); await run(1.5); assert(!await on()); assert.equal(await get(() => wonderland.use.now?.zh), '煮湯');
  };
  const phone = (size, name) => async () => {
    const v = await visit(size), { p, get, run, on, at, shot } = v; await cutSome(v); await stand(v); await p.tap('#use'); await run(3); await ready(v); await shot(name + '-1'); const cdp = await p.context().newCDPSession(p), touch = (type, points) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: points.map(([x, y, id]) => ({ x, y, id })) });
    const [x, y] = await at(0, 0); assert(x > 40 && x < size.width - 40 && y > 60 && y < size.height - 60, `the pot is not in the picture: ${x}, ${y}`); let q = await at(0.05, 0); await touch('touchStart', [[...q, 1]]); for (let i = 1; i <= 36; i++) { const a = i / 36 * Math.PI * 6; q = await at(Math.cos(a) * 0.05, Math.sin(a) * 0.05); await touch('touchMove', [[...q, 1]]); await run(0.06); } assert(Math.abs(await spin(v)) > 1, `a finger turns it with ${await spin(v)}`); await touch('touchEnd', [[...q, 1]]); await shot(name + '-2');
    await p.tap('#use'); await run(1.5); assert(!await on()); await shot(name + '-3');
  };
  const parts = { mouse, phone: phone({ width: 390, height: 800 }, 'phone'), side: phone({ width: 740, height: 360 }, 'side') }; await Promise.all(Object.entries(parts).filter(([n]) => !process.argv[3] || n === process.argv[3]).map(([, f]) => f())); await b.close(); s.close(); assert.deepEqual(bad, []); console.log('soup: mouse, keys and fingers all right');
})().catch(e => { console.error(e.stack ?? e); process.exit(1); });
