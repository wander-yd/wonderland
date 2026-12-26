// node tools/wardrobe.cjs [folder for pictures] : the clothes in the menu in the real house, in a browser. Everyone tries on everything; choices survive a reload; the wardrobe upstairs opens the page.
const { chromium } = require('playwright'), http = require('http'), fs = require('fs'), path = require('path'), assert = require('assert');
(async () => {
  const T = { '.js': 'text/javascript', '.html': 'text/html', '.json': 'application/json', '.webp': 'image/webp', '.png': 'image/png' }, out = process.argv[2], bad = [];
  const s = http.createServer((q, a) => fs.readFile(path.join(__dirname, '..', q.url.split('?')[0]), (e, d) => { a.writeHead(e ? 404 : 200, { 'content-type': T[path.extname(q.url.split('?')[0])] || 'application/octet-stream' }); a.end(d); })).listen(0);
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] }), p = await b.newPage({ viewport: { width: 390, height: 780 }, hasTouch: true, isMobile: true });
  p.on('pageerror', e => bad.push(e.message)); p.on('console', m => /error|warning/.test(m.type()) && !/GPU stall|GL Driver/.test(m.text()) && bad.push(m.text().slice(0, 300))); p.on('response', r => r.status() >= 400 && !/favicon/.test(r.url()) && bad.push(r.status() + ' ' + r.url()));
  const go = async () => { await p.goto(`http://localhost:${s.address().port}/index.html?still`); await p.waitForFunction('window.wonderland', null, { timeout: 90000 }); await p.evaluate(() => Promise.all(['homeReady', 'daisyReady', 'metachanReady', 'wanderReady', 'lumoReady'].map(k => wonderland[k]))); };
  const home = { Wander: 'wander', Lotus: 'home', Daisy: 'daisy', Metachan: 'metachan', Lumo: 'lumo' }, wears = who => p.evaluate(k => wonderland[k]().wears, home[who]);
  const be = async who => { const id = who.toLowerCase(); await p.evaluate(id => wonderland.cast.play(id), id); await p.waitForFunction(id => wonderland.cast.who === id, id, { timeout: 60000 }); };
  const tap = async (box, text) => { await p.evaluate(([box, text]) => { const f = [...document.querySelectorAll('#page-clothes fieldset, #page-pieces fieldset')].find(f => !f.hidden && f.querySelector('legend').textContent === box); const l = [...f.querySelectorAll('label')].find(l => l.textContent === text); l.querySelector('input').click(); }, [box, text]); await p.waitForTimeout(30); };
  await go(); await p.evaluate(() => { Object.assign(wonderland.player, { x: 13.1, y: 3, z: 6.4, facing: -Math.PI / 2 }); wonderland.step(0.016); });
  assert.equal(await p.evaluate(() => document.querySelector('#use').hidden ? '' : document.querySelector('#use').firstElementChild.textContent), '打開衣櫃'); await p.evaluate(() => wonderland.useThing()); assert(await p.evaluate(() => !document.querySelector('#page-clothes').hidden && wonderland.menu.isOpen));
  const { OUTFITS } = { OUTFITS: await p.evaluate(async () => Object.entries((await import('./src/wardrobe/outfits.js')).OUTFITS).filter(([, o]) => !o.single).map(([id, o]) => [id, o.zh])) };
  for (const who in home) {
    await be(who);
    for (const [id, zh] of OUTFITS) { await tap(who + ' 的衣服', zh); await p.waitForFunction(([k, id]) => wonderland[k]().wears === id, [home[who], id], { timeout: 60000 }); await p.evaluate(() => { wonderland.step(0.016); wonderland.draw(); }); }
    console.log(who, 'wore', OUTFITS.length, 'outfits');
    await tap(who + ' 的衣服', '校服'); await tap(who + ' 的衣服', '冬日大衣'); await tap(who + ' 的衣服', '蝶紋浴衣'); await p.waitForTimeout(3000); assert.equal(await wears(who), 'yukata', who + ' after quick changes');
  }
  // Piece by piece, one glove only.
  await be('Daisy'); await tap('Daisy 的衣服', '居家毛衣'); await p.waitForFunction(() => wonderland.daisy().wears === 'knit'); for (const [part, zh] of [['下身', '百褶裙'], ['左手套', '黑色長手套'], ['右腿飾', '綁帶、護膝與網襪']]) { await tap('單件自由配搭', part); await tap(part, zh); await p.waitForFunction(k => JSON.stringify(wonderland.daisy().wears).includes(k), { 下身: '"bottom":"uniform"', 左手套: '"handL":"gown"', 右腿飾: '"legR":"hoodie"' }[part], { timeout: 60000 }); }
  const mixed = await wears('Daisy'); assert.deepEqual(mixed, { top: 'knit', bottom: 'uniform', legR: 'hoodie', shoes: 'knit', handL: 'gown' });
  await be('Lotus'); await tap('單件自由配搭', '頭飾'); await tap('頭飾', '觸角細髮箍'); await p.waitForFunction(() => wonderland.home().wears.head === 'butterfly', null, { timeout: 60000 }); await p.evaluate(() => { wonderland.step(0.016); wonderland.draw(); }); console.log('single pieces too');
  // Somebody's own clothes: brought in, worn, kept, and thrown out by the one who has them on.
  const { garment } = await import('../tests/garment.mjs'), closet = () => p.evaluate(() => wonderland.metachan().wears); await be('Metachan'); await p.setInputFiles('#bring', { name: 'Red_Dress.glb', mimeType: 'model/gltf-binary', buffer: Buffer.from(garment()) }); await p.waitForFunction(() => /^mine-/.test(wonderland.metachan().wears.bottom), null, { timeout: 60000 });
  await p.evaluate(() => { wonderland.step(0.016); wonderland.draw(); }); const brought = await closet(); assert.deepEqual(Object.keys(brought), ['top', 'bottom', 'shoes']); if (out) { fs.mkdirSync(out, { recursive: true }); await p.waitForTimeout(500); await p.screenshot({ path: path.join(out, 'brought.png') }); }
  await p.setInputFiles('#bring', { name: 'notes.txt', mimeType: 'text/plain', buffer: Buffer.from('hello') }); await p.waitForFunction(() => [...document.querySelectorAll('#page-pieces p')].some(e => !e.hidden && /檔案裏沒有/.test(e.textContent))); console.log('own clothes too');
  if (out) { fs.mkdirSync(out, { recursive: true }); await be('Lotus'); await p.waitForTimeout(1500); await p.evaluate(() => wonderland.draw()); await p.screenshot({ path: path.join(out, 'phone.png') }); }
  await go(); await p.waitForTimeout(3000); for (const who in home) assert.deepEqual(await wears(who), who === 'Daisy' ? mixed : who === 'Metachan' ? brought : who === 'Lotus' ? { top: 'yukata', shoes: 'yukata', head: 'butterfly' } : 'yukata', who + ' after a reload'); console.log('kept after a reload');
  await be('Wander');
  await be('Metachan'); await tap('單件自由配搭', '下身'); await p.evaluate(() => [...document.querySelectorAll('#page-pieces button')].find(b => b.textContent === '移除這件衣服' && !b.hidden).click()); await p.waitForFunction(() => JSON.stringify(wonderland.metachan().wears) === '{}'); assert.equal(await p.evaluate(async id => (await import('./src/wardrobe/brought.js')).mine(id), brought.bottom), false); console.log('and thrown out');

  // A slider changes the size of a piece, and another body keeps the clothes on.
  await be('Daisy'); await tap('單件自由配搭', '下身'); await p.evaluate(() => { const l = [...document.querySelectorAll('#page-pieces .line')].find(l => !l.hidden && l.textContent.startsWith('長度')), i = l.querySelector('input'); i.value = 1.4; i.dispatchEvent(new Event('input')); }); await p.waitForFunction(() => wonderland.daisy().wears.size?.bottom === 1.4, null, { timeout: 60000 });
  await p.evaluate(() => wonderland.maker.change({ base: 'c', cm: 170 }, 'daisy')); await p.waitForFunction(() => !wonderland.maker.busy && wonderland.daisy().tall > 1.05, null, { timeout: 60000 }); assert.deepEqual(await wears('Daisy'), { ...mixed, size: { bottom: 1.4 } }); console.log('resized, and kept on another body');

  assert.deepEqual(bad, []); console.log('no errors'); await b.close(); s.close();
})().catch(e => { console.error(e); process.exit(1); });
