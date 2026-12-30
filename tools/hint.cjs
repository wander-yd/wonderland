// node tools/hint.cjs [folder for pictures] : every single thing in the house that a click can use, in every look of every room, lights up in a shape of its own
// (src/hint.js). It walks a grid through the house and asks point.js what is in reach, so whatever joins later is looked at too.
const { chromium } = require('playwright'), http = require('http'), fs = require('fs'), path = require('path'), assert = require('assert');
(async () => {
  const T = { '.js': 'text/javascript', '.html': 'text/html', '.json': 'application/json', '.webp': 'image/webp', '.svg': 'image/svg+xml' }, out = process.argv[2], bad = []; if (out) fs.mkdirSync(out, { recursive: true });
  const s = http.createServer((q, a) => fs.readFile(path.join(__dirname, '..', q.url.split('?')[0]), (e, d) => { a.writeHead(e ? 404 : 200, { 'content-type': T[path.extname(q.url.split('?')[0])] || 'application/octet-stream' }); a.end(d); })).listen(0);
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] }), p = await b.newPage({ viewport: { width: 960, height: 600 } }); p.on('pageerror', e => { console.error(e.stack); bad.push(e.message); });
  await p.goto(`http://localhost:${s.address().port}/index.html?still&lang=zh-Hant`); await p.waitForFunction('window.wonderland', null, { timeout: 90000 });
  // Walks everywhere and notes what it finds: [what, whether the light is its own, how much of the box it fills on its two longer sides, milliseconds].
  const walk = () => p.evaluate(() => {
    const { point, hint, player, rest } = wonderland, seen = (window.seen ??= new Map()), news = [], scene = hint.group.parent; scene.updateMatrixWorld(true); if (rest.seat) rest.leave();
    for (const y of [0, 3]) for (let x = 0.3; x < 18; x += 0.45) for (let z = 0.3; z < 12; z += 0.45) {
      if (player.blocked(x, z, y)) continue; Object.assign(player, { x, y, z }); point.gather();
      for (const o of point.things) {
        const key = [o.zh, ...o.box.map(v => v.toFixed(2))].join(' '); if (o.word || seen.has(key)) continue; const seat = o.spot ? o.spot(x, z) : o.seat, t0 = performance.now(), { v, own } = hint.shapeOf({ ...o, seat }), ms = performance.now() - t0;
        const lo = [9e9, 9e9, 9e9], hi = [-9e9, -9e9, -9e9]; v.forEach((c, i) => { lo[i % 3] = Math.min(lo[i % 3], c); hi[i % 3] = Math.max(hi[i % 3], c); });
        const lit = o.lit ?? o.box, sides = [0, 1, 2].map(i => [lit[i + 3] - lit[i], hi[i] - lo[i]]).sort((a, b) => b[0] - a[0]), size = Math.max(...sides.slice(0, 2).map(([a, b]) => b / a));
        const n = { zh: o.zh, seat: !!o.seat, flat: !!o.flat, own, count: v.length / 9, size: +size.toFixed(2), ms: +ms.toFixed(1), box: lit, from: [x, y, z] }; seen.set(key, n); news.push(n);
      }
    }
    return news;
  });
  const all = await walk(), looks = await p.evaluate(() => wonderland.rooms.map(r => [r.id, r.set.styles.map(s => s.id)]));
  for (let i = 1; i < Math.max(...looks.map(([, l]) => l.length)); i++) {
    await p.evaluate(async ([looks, i]) => { for (const [id, l] of looks) if (l[i]) await wonderland.changeRoom(wonderland.rooms.find(r => r.id === id), l[i]); }, [looks, i]); await p.waitForFunction(([looks, i]) => looks.every(([id, l]) => !l[i] || wonderland.rooms.find(r => r.id === id).room.look.id === l[i]), [looks, i]);
    all.push(...await walk());
  }
  const wrong = all.filter(o => !o.flat && (!o.own || o.count < 2 || !o.seat && o.size < (o.box[4] - o.box[1] < 0.25 ? 0.3 : 0.4))), kinds = {}; for (const o of all) (kinds[o.zh] ??= []).push(o);
  for (const [zh, l] of Object.entries(kinds)) console.log(zh, l.length, 'slowest', Math.max(...l.map(o => o.ms)), 'ms'); for (const o of wrong) console.log('no light of its own:', JSON.stringify(o));
  // On the big floor sofa the light follows the pointer, and that is where you lie down. A finger lights it up for a moment too.
  await p.evaluate(async () => { const { rooms, changeRoom } = wonderland; await changeRoom(rooms.find(r => r.id === 'game'), 'lounge'); }); const run = n => p.evaluate(n => { for (let i = 0; i < n; i++) wonderland.step(1 / 30); wonderland.draw(); }, n), took = [];
  await run(90); await p.evaluate(() => { const { player, camera } = wonderland; Object.assign(player, { x: 2.55, y: 0.15, z: 2.5, facing: 3.4, vx: 0, vz: 0, speed: 0 }); Object.assign(camera, { yaw: 0.25, pitch: 0.75, zoom: 3.4, dist: 3.4 }); }); await run(40);
  for (const at of [[380, 520], [420, 540]]) { await p.mouse.move(...at); await run(8); const lit = await p.evaluate(() => [wonderland.point.aim?.zh, wonderland.point.aim?.seat.at, wonderland.hint.on?.zh]); assert.equal(lit[0], '躺下'); assert.equal(lit[2], '躺下'); took.push(lit[1]); if (out) await p.screenshot({ path: path.join(out, 'sofa-' + at[0] + '.png') }); }
  assert.notDeepEqual(took[0], took[1], 'the light follows the pointer'); await p.mouse.click(420, 540); await run(1); assert.deepEqual(await p.evaluate(() => wonderland.rest.seat?.at), took[1], 'you lie where it was lit');
  assert.equal(wrong.length, 0); assert(all.length > 100, 'found only ' + all.length); assert.deepEqual(bad, []); console.log(all.length, 'things light up, no errors'); await b.close(); s.close();
})().catch(e => { console.error(e); process.exit(1); });
