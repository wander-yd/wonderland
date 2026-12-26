// node tools/point.cjs [folder for pictures] : using things by pointing at them, with a mouse and with a finger: a room's switch, a seat, a lamp, the fridge, the television, the closet and somebody.
const { chromium } = require('playwright'), http = require('http'), fs = require('fs'), path = require('path'), assert = require('assert');
const SCREENS = { mouse: [1280, 800, false, 'zh-Hant'], finger: [390, 844, true, 'en'] };
(async () => {
  const T = { '.js': 'text/javascript', '.html': 'text/html', '.json': 'application/json', '.webp': 'image/webp', '.svg': 'image/svg+xml' }, out = process.argv[2], bad = []; if (out) fs.mkdirSync(out, { recursive: true });
  const s = http.createServer((q, a) => fs.readFile(path.join(__dirname, '..', q.url.split('?')[0]), (e, d) => { a.writeHead(e ? 404 : 200, { 'content-type': T[path.extname(q.url.split('?')[0])] || 'application/octet-stream' }); a.end(d); })).listen(0);
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  await Promise.all(Object.entries(SCREENS).map(async ([name, [width, height, touch, lang]]) => {
    const c = await b.newContext({ viewport: { width, height }, hasTouch: touch, isMobile: touch }), p = await c.newPage(); p.on('pageerror', e => { console.error(name, e.stack); bad.push(e.message); });
    await p.goto(`http://localhost:${s.address().port}/index.html?still&lang=${lang}`); await p.waitForFunction('window.wonderland', null, { timeout: 90000 }); await p.evaluate(() => Promise.all(['homeReady', 'daisyReady', 'metachanReady', 'wanderReady', 'lumoReady'].map(k => wonderland[k]))); await p.evaluate(() => { document.getElementById('help').hidden = true; });
    const run = (n = 2) => p.evaluate(n => { for (let i = 0; i < n; i++) wonderland.step(1 / 30); wonderland.draw(); }, n), shot = async n => { if (out) { await run(); await p.waitForTimeout(500); await p.screenshot({ path: path.join(out, `${name}-${n}.jpg`), type: 'jpeg', quality: 82 }); } };
    // Stands at [x, y, z] in first person and looks at a point.
    const stand = async ([x, y, z], [X, Y, Z]) => { await p.evaluate(([x, y, z, X, Y, Z]) => { const { player, camera, rest, beside } = wonderland, f = Math.atan2(X - x, Z - z); beside.open(null); if (rest.seat) rest.leave(); Object.assign(player, { x, y, z, facing: f, vx: 0, vz: 0, vy: 0, speed: 0 }); Object.assign(camera, { yaw: f + Math.PI, zoom: 0, pitch: Math.atan2(y + 1.55 - Y, Math.hypot(X - x, Z - z)) }); }, [x, y, z, X, Y, Z]); await run(10); };
    const spot = id => p.evaluate(id => { const { point, lens } = wonderland; point.gather(); const q = point.things.find(q => String(typeof q.id === 'string' ? q.id : q.id.at).startsWith(id)); if (!q) return null; const b = q.box, v = lens.position.clone().set((b[0] + b[3]) / 2, (b[1] + b[4]) / 2, (b[2] + b[5]) / 2).project(lens); return [(v.x + 1) / 2 * innerWidth, (1 - v.y) / 2 * innerHeight]; }, id);
    const use = async (id, what) => {
      const at = await spot(id); assert(at, `${name}: ${what} is not in reach`); if (touch) return p.touchscreen.tap(...at);
      await p.mouse.move(...at); await run(); assert.equal(await p.evaluate(() => document.getElementById('view').style.cursor + document.getElementById('aim').classList.contains('on')), 'pointertrue', what); await shot(what); await p.mouse.click(...at);
    };
    const get = f => p.evaluate(f), until = f => p.waitForFunction(f, null, { timeout: 30000 });
    // The switch on the wall of the game room, one tile for each look; then the television of that look.
    await stand([3.4, 0, 3.6], [3.5, 1.42, 5.2]); await use('gamelounge', 'switch'); await until(() => wonderland.rooms.find(r => r.id === 'game').room.look.id === 'lounge'); await shot('switched');
    await stand([3.6, 0, 1.5], [4.965, 1.42, 1.5]); const show = await get(() => wonderland.tv.on + wonderland.tv.mode); await use('tv', 'television'); assert.notEqual(await get(() => wonderland.tv.on + wonderland.tv.mode), show);
    // Every room's switch has a tile for each look, all in reach from just inside the door.
    assert.deepEqual(await get(() => wonderland.rooms.filter(r => { const [x, , z] = r.set.DOORWAY.at; return r.room.tiles.length !== r.set.styles.length || r.room.tiles.some(q => Math.hypot(q.at[0] - x, q.at[2] - z) > 3); }).map(r => r.id)), []);
    // A seat, from a step further than F reaches.
    await stand([9.6, 0, 7.7], [11.02, 0.6, 7.7]); await use('11.02,7.7', 'seat'); await run(60); assert.equal(await get(() => wonderland.rest.seat?.at[0]), 11.02); await shot('sat');
    // A lamp, and again.
    await stand([10, 0, 5.75], [11.1, 1.45, 5.75]); await use('living-floor', 'lamp'); await until(() => !wonderland.lamps.on('living-floor')); await use('living-floor', 'lamp'); await until(() => wonderland.lamps.on('living-floor'));
    const front = await get(() => { const b = wonderland.fridge.box; return [(b[0] + b[3]) / 2, b[5]]; }); await stand([front[0], 0, front[1] + 0.6], [front[0], 1.2, front[1]]); await use('fridge', 'fridge'); assert(await get(() => wonderland.fridge.open)); await use('fridge', 'fridge'); assert(!await get(() => wonderland.fridge.open));
    // The tap of a bath runs and drains it.
    const bath = await get(() => { const b = wonderland.baths.list[0], [x, z, w, d] = b.f.r, { player } = wonderland; for (let i = 0; i < 40; i++) { const X = x + w / 2 + Math.sin(i) * (w / 2 + 0.5), Z = z + d / 2 + Math.cos(i) * (d / 2 + 0.5); if (!player.blocked(X, Z, b.y)) { Object.assign(player, { x: X, y: b.y, z: Z }); wonderland.rest.seat && wonderland.rest.leave(); wonderland.point.gather(); const t = wonderland.point.things.find(q => String(q.id).startsWith('tap:')); if (t) return { from: [X, b.y, Z], to: [0, 1, 2].map(k => (t.box[k] + t.box[k + 3]) / 2), id: t.id, want: b.want }; } } });
    await stand(bath.from, bath.to); await use(bath.id, 'bath'); assert.notEqual(await p.evaluate(id => wonderland.baths.list.find(b => 'tap:' + b.id === id).want, bath.id), bath.want);
    await stand([13.4, 3, 6.4], [12.6, 4.2, 6.4]); await use('closet', 'closet'); assert(await get(() => wonderland.menu.isOpen)); await run(); assert.equal(await get(() => wonderland.point.aim), null, 'nothing while the menu is open'); await get(() => wonderland.menu.open(false));
    // Somebody: a small menu beside them, shut by a tap on nothing or by using it.
    const who = await get(() => { const { life, cast, player } = wonderland; for (const r of life.all) { const g = r.id !== cast.who && r.home()?.motion?.rig?.group.position; if (g) for (let i = 0; i < 12; i++) { const x = g.x + Math.sin(i / 2) * 1.3, z = g.z + Math.cos(i / 2) * 1.3, y = g.y < 2 ? 0 : 3; if (!player.blocked(x, z, y)) return { id: r.id, from: [x, y, z], to: [g.x, y + 1.1, g.z] }; } } });
    await stand(who.from, who.to); await use('who:', 'somebody'); await run(); assert.equal(await get(() => wonderland.beside.who), who.id); await shot('menu'); const m = await p.evaluate(() => { const r = document.getElementById('beside').getBoundingClientRect(); return [r.left, r.top, innerWidth - r.right, innerHeight - r.bottom, r.height]; }); assert(m.every(v => v > 8), `off the screen: ${m}`); assert(await get(() => [...document.querySelectorAll('#meet button')].filter(e => e.offsetParent).every(e => e.querySelector('span').textContent && e.querySelector('.icon') && e.offsetHeight >= 40)));
    await p.locator('#wave').click(); assert.equal(await get(() => wonderland.beside.who), null); await run(); await p.locator('#use').click(); assert.equal(await get(() => wonderland.beside.who), who.id); if (!touch) { await p.keyboard.press('Escape'); assert(await get(() => !wonderland.beside.who && !wonderland.menu.isOpen)); await p.keyboard.press('f'); assert.equal(await get(() => wonderland.beside.who), who.id); await p.keyboard.press('f'); assert.equal(await get(() => wonderland.beside.who), null, 'F again shuts it'); }
    // A drag turns the view and uses nothing.
    if (!touch) { await stand([10, 0, 5.75], [11.1, 1.45, 5.75]); const at = await spot('living-floor'), yaw = await get(() => wonderland.camera.yaw); await p.mouse.move(...at); await p.mouse.down(); await p.mouse.move(at[0] + 80, at[1], { steps: 4 }); await p.mouse.up(); assert.notEqual(await get(() => wonderland.camera.yaw), yaw); await p.waitForTimeout(100); assert(await get(() => wonderland.lamps.on('living-floor'))); }
    console.log(name, 'fine'); await c.close();
  }));
  assert.deepEqual(bad, []); console.log('no errors'); await b.close(); s.close();
})().catch(e => { console.error(e); process.exit(1); });
