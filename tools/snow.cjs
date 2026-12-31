// node tools/snow.cjs [folder for pictures] [who] : playing in the snow in a browser, with keys and clicks: a ball made, thrown, rolled, lifted, stacked and dressed, and still there after a reload.
const { chromium } = require('playwright'), http = require('http'), fs = require('fs'), path = require('path'), assert = require('assert');
(async () => {
  const T = { '.js': 'text/javascript', '.html': 'text/html', '.json': 'application/json', '.webp': 'image/webp', '.svg': 'image/svg+xml' }, [, , out, who = 'wander'] = process.argv, bad = []; if (out) fs.mkdirSync(out, { recursive: true });
  const s = http.createServer((q, a) => fs.readFile(path.join(__dirname, '..', q.url.split('?')[0]), (e, d) => { a.writeHead(e ? 404 : 200, { 'content-type': T[path.extname(q.url.split('?')[0])] || 'application/octet-stream' }); a.end(d); })).listen(0);
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] }), p = await b.newPage({ viewport: { width: 900, height: 600 } }); p.on('pageerror', e => { console.error(e.stack); bad.push(e.message); });
  const open = async () => { await p.goto(`http://localhost:${s.address().port}/index.html?still&lang=zh-Hant&who=${who}`); await p.waitForFunction('window.wonderland', null, { timeout: 60000 }); await p.evaluate(who => Promise.all([wonderland[who === 'lotus' ? 'homeReady' : who + 'Ready'], wonderland.wanderReady]).then(() => {}), who); await p.evaluate(who => wonderland.cast.play(who), who); };
  const run = (s = 0.1) => p.evaluate(s => { for (let t = 0; t < s; t += 1 / 30) wonderland.step(1 / 30); }, s), shot = async n => { if (out) { await p.evaluate(() => wonderland.draw()); await p.screenshot({ path: path.join(out, `${who}-${n}.jpg`), type: 'jpeg', quality: 86 }); } };
  const stand = (x, z, X, Z, zoom = 2.6, side = 1.1) => p.evaluate(([x, z, X, Z, zoom, side]) => { const { player, camera, rest } = wonderland, f = Math.atan2(X - x, Z - z); if (rest.seat) rest.leave(); Object.assign(player, { x, y: -0.12, z, facing: f, vx: 0, vz: 0, vy: 0, speed: 0 }); player.flight?.reset(); Object.assign(camera, { yaw: f + Math.PI + side, pitch: 0.1, zoom }); }, [x, z, X, Z, zoom, side]);
  const get = (f, a) => p.evaluate(f, a), use = async zh => { await run(0.3); assert.equal(await get(() => wonderland.use.now?.zh), zh); await p.keyboard.press('KeyF'); };
  // W walks away from the camera, so for walking it stands behind.
  const walk = async s => { await get(() => { wonderland.camera.yaw = wonderland.player.facing + Math.PI; }); await p.keyboard.down('KeyW'); await run(s); await p.keyboard.up('KeyW'); };
  await open(); await stand(12, 17.4, 12, 20); await use('捏雪球'); await run(0.45); await shot('make'); await run(1); await shot('hold');
  await p.mouse.click(300, 330); await run(0.3); await shot('throw'); await run(2.5); assert.equal(await get(() => wonderland.snow.balls.list.length), 0, 'a click does not throw it');
  await stand(13.4, 17.6, 10, 17.6); await use('捏雪球'); await run(1.4); await use('放在雪地上'); await run(1); await walk(3); const r = await get(() => wonderland.snow.balls.list[0].r); assert(r > 0.2, `after rolling it is ${r}`); await shot('roll'); await run(0.6);
  await get(() => { const b = wonderland.snow.balls.list[0], { balls } = wonderland.snow; balls.grab(b); b.r = 0.44; balls.release(b); }); const [x, z] = await get(() => { const b = wonderland.snow.balls.list[0]; return [b.x, b.z]; });
  for (const [i, big] of [0.32, 0.22].entries()) {
    await stand(x + 1.3, z + 0.9, x + 3, z + 0.9); await use('捏雪球'); await run(1.4); await use('放在雪地上'); await run(1); await get(big => { const b = wonderland.snow.balls.list.at(-1), { balls } = wonderland.snow; balls.grab(b); b.r = big; balls.release(b); }, big); await use('抱起雪球'); await run(1.8); await stand(x + 0.95, z, x, z); await run(0.4); await shot('carry' + i); await use('疊上去'); await run(0.4); await shot('stack' + i); await run(1);
  }
  for (const zh of ['裝上眼睛和嘴巴', '插上胡蘿蔔鼻子', '按上鈕扣', '插上樹枝手', '圍上圍巾']) { await use(zh); await run(0.3); if (zh[0] === '插') await shot('dress' + zh.length); await run(1); }
  await stand(x + 2.4, z + 0.7, x, z, 0); await run(0.4); await get(() => { wonderland.camera.yaw = wonderland.player.facing + Math.PI; }); await run(0.1); await shot('snowman'); await open(); assert.deepEqual(await get(() => [wonderland.snow.balls.men.length, wonderland.snow.balls.men[0]?.worn]), [1, 5], 'it is gone after a reload');
  
  // A big ball is never lost and never comes inside: taken into the house, or somebody else played, it stays on the snow.
  for (const [what, go] of [['taken inside', () => { Object.assign(wonderland.player, { x: 10.7, y: 0, z: 10.2 }); }], ['somebody else', () => wonderland.cast.play(wonderland.cast.who === 'daisy' ? 'lotus' : 'daisy')]]) {
    await get(who => wonderland.cast.play(who), who); await get(() => { const { snow } = wonderland, b = snow.balls.make(14, 0, 20); b.r = 0.32; snow.balls.down(14, 20); }); await stand(14, 18.9, 14, 20); await use('抱起雪球'); await run(1.6); assert.equal(await get(() => wonderland.snow.doing), 'hold');
    await get(go); await run(0.3); assert.deepEqual(await get(() => { const { snow } = wonderland, b = snow.balls.list.find(b => !b.man), r = [snow.doing, !!b && b.z > 17]; if (b) snow.balls.gone(b); return r; }), [null, true], what);
  }
  assert.deepEqual(bad, []); console.log(`snow, ${who}: made, thrown, rolled, stacked, dressed, and there again`); await b.close(); s.close();
})().catch(e => { console.error(e); process.exit(1); });
