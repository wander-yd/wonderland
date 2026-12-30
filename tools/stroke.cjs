// node tools/stroke.cjs [folder for pictures] : stroking Lumo in the real page, by key, mouse and finger. A press on him strokes, one beside him turns the view, a short tap opens the small menu, walking off ends it.
const { chromium } = require('playwright'), http = require('http'), fs = require('fs'), path = require('path'), assert = require('assert');
const out = process.argv[2], T = { '.js': 'text/javascript', '.html': 'text/html', '.json': 'application/json', '.webp': 'image/webp', '.svg': 'image/svg+xml' }; if (out) fs.mkdirSync(out, { recursive: true });
(async () => {
  const s = http.createServer((q, a) => fs.readFile(path.join(__dirname, '..', q.url.split('?')[0]), (e, d) => { a.writeHead(e ? 404 : 200, { 'content-type': T[path.extname(q.url.split('?')[0])] || 'application/octet-stream' }); a.end(d); })).listen(0);
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }), errors = [];
  async function at(name, view, f) {
    const c = await b.newContext(view), p = await c.newPage(); p.on('pageerror', e => errors.push(e.message)); await p.goto(`http://localhost:${s.address().port}/index.html?still&lang=zh-Hant&who=wander`); await p.waitForFunction('window.wonderland', null, { timeout: 120000 }); await p.evaluate(() => Promise.all(['homeReady', 'daisyReady', 'metachanReady', 'wanderReady', 'lumoReady'].map(k => wonderland[k])));
    await p.evaluate(() => { wonderland.live(true); for (const r of wonderland.life.all) r.next = 999; });
    const run = n => p.evaluate(n => { for (let i = 0; i < n; i++) wonderland.step(1 / 30); }, n), now = () => p.evaluate(() => { const W = wonderland, P = W.life.petting; return { on: P.on, stroke: P.stroke.on, pressed: P.stroke.pressed, touch: P.stroke.hand?.touch ?? 0, yaw: W.camera.yaw, zoom: W.camera.zoom, x: W.player.x, menu: !!W.beside.who, visible: W.cast.now.body.visible }; });
    const put = (zoom = 3.4) => p.evaluate(zoom => { const W = wonderland, me = W.lumo().mind.me; W.life.petting.end(); Object.assign(W.player, { x: 12.6, y: 0, z: 9.2, facing: 1.57, vx: 0, vz: 0 }); Object.assign(W.camera, { yaw: 1.57 + Math.PI, zoom, pitch: 0.18 }); Object.assign(me, { x: 13.5, y: 1.25, z: 8.7, down: 0, vx: 0, vy: 0, vz: 0 }); W.lumo().mind.start('hover'); }, zoom);
    const him = () => p.evaluate(() => { const W = wonderland, h = W.lumo().hide; W.lens.updateMatrixWorld(); h.move(); const v = W.lens.position.clone().set(0, 0.17, 0); h.at(h.find(v.clone()), v, v.clone()); v.project(W.lens); return [(v.x + 1) / 2 * innerWidth, (1 - v.y) / 2 * innerHeight]; });
    const shot = async n => { if (out) { await p.evaluate(() => wonderland.draw()); await p.screenshot({ path: path.join(out, `${name}-${n}.jpg`), type: 'jpeg', quality: 85 }); } }; await f({ p, c, run, now, put, him, shot }); await c.close(); console.log('ok ' + name);
  }
  const wide = { viewport: { width: 1000, height: 700 } };
  await Promise.all([at('mouse', wide, async ({ p, run, now, put, him, shot }) => {
    await put(); await run(5); let [x, y] = await him(), a = await now();
    await p.mouse.move(x, y); await p.mouse.down(); await run(1); await p.mouse.up(); await run(2); assert((await now()).menu && !(await now()).on, 'a tap does not open the menu'); await p.keyboard.press('Escape'); await run(2);
    await put(); await run(3); [x, y] = await him(); a = await now(); await p.mouse.move(x, y); await p.mouse.down(); await p.mouse.move(x + 14, y + 3); assert.equal((await now()).yaw, a.yaw, 'a press on him turns the view'); await run(75); a = await now(); assert(a.pressed && a.touch > 0.9, 'no hand on him: ' + JSON.stringify(a)); assert(!a.menu); await shot('drag'); await p.mouse.up();
    await p.mouse.move(40, 660); await p.mouse.down(); await p.mouse.move(100, 660); await p.mouse.up(); await run(1); assert(Math.abs((await now()).yaw - a.yaw) > 0.1 && (await now()).on, 'beside him the view does not turn'); await shot('beside');
    await p.keyboard.down('KeyW'); await run(8); await p.keyboard.up('KeyW'); assert(!(await now()).on, 'walking off does not end it'); await run(40); assert.equal((await now()).zoom, 3.4);
  }), at('first person', wide, async ({ p, run, now, put, shot }) => {
    await put(0); await run(5); await p.keyboard.press('Digit3'); await run(80); const a = await now(); assert(a.touch > 0.5, 'no hand on him, first person: ' + JSON.stringify(a)); await shot('key'); await p.keyboard.press('Digit3'); await run(60); const z = await now(); assert(!z.on && z.zoom === 0, 'the view does not go back');
  }), at('phone', { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true }, async ({ p, c, run, now, put, him, shot }) => {
    const cdp = await c.newCDPSession(p), touch = (type, ...points) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: points.map(([x, y, id = 1]) => ({ x, y, id })) });
    await put(); await run(5); const [x, y] = await him(), a = await now(); await touch('touchStart', [x, y]); await run(80); const m = await now(); assert(m.pressed && m.touch > 0.9 && m.x === a.x, 'the finger does not stroke: ' + JSON.stringify([m, a])); const [u, v] = await him();
    for (let i = 0; i < 20; i++) { await touch('touchMove', [u + 30 * Math.sin(i / 3), v]); await run(2); } await shot('finger'); await touch('touchMove', [u, v]); await touch('touchStart', [u, v], [340, 560, 2]); for (const x of [325, 310, 290]) await touch('touchMove', [u, v], [x, 560, 2]); assert(Math.abs((await now()).yaw - m.yaw) > 0.05, 'the second finger does not turn the view'); await touch('touchEnd'); await run(3); assert(!(await now()).pressed); await touch('touchStart', [60, 760]); await touch('touchMove', [60, 700]); await run(8); assert(!(await now()).on, 'walking off does not end it'); await touch('touchEnd');
  })]);
  await b.close(); s.close(); assert.deepEqual(errors, []);
})().catch(e => { console.error(e); process.exit(1); });
