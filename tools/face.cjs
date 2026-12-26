// node tools/face.cjs [folder for pictures] : Wander's moving face in the real house, in a browser.
const { chromium } = require('playwright'), http = require('http'), fs = require('fs'), path = require('path'), assert = require('assert');
(async () => {
  const T = { '.js': 'text/javascript', '.html': 'text/html', '.json': 'application/json', '.webp': 'image/webp', '.svg': 'image/svg+xml' }, out = process.argv[2], bad = []; if (out) fs.mkdirSync(out, { recursive: true });
  const s = http.createServer((q, a) => fs.readFile(path.join(__dirname, '..', q.url.split('?')[0]), (e, d) => { a.writeHead(e ? 404 : 200, { 'content-type': T[path.extname(q.url.split('?')[0])] || 'application/octet-stream' }); a.end(d); })).listen(0);
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] }), p = await b.newPage({ viewport: { width: 760, height: 760 } });
  p.on('pageerror', e => { console.error(e.stack); bad.push(e.message); }); p.on('response', r => r.status() >= 400 && !/favicon/.test(r.url()) && bad.push(r.status() + ' ' + r.url()));
  await p.goto(`http://localhost:${s.address().port}/index.html?still&who=wander&lang=zh-Hant`); await p.waitForFunction('window.wonderland', null, { timeout: 90000 }); await p.evaluate(() => wonderland.wanderReady);
  await p.addStyleTag({ content: 'body>*:not(canvas):not(#view){visibility:hidden!important}' });
  await p.evaluate(() => { const w = wonderland; for (let i = 0; i < 60; i++) w.step(1 / 60); const him = w.wander().him, f = him.face; window.f = f; window.look = (turn = 0) => { const V = w.lens.position.constructor, h = him.bones.head.getWorldPosition(new V()), a = w.player.facing + turn; h.y += 0.075; w.lens.position.set(h.x + Math.sin(a) * 0.62, h.y, h.z + Math.cos(a) * 0.62); w.lens.lookAt(h); w.lens.fov = 28; w.lens.updateProjectionMatrix(); w.lens.updateMatrixWorld(); him.group.visible = true; w.renderer.render(w.scene ?? him.group.parent, w.lens); }; });
  const shot = async (name, s, turn = 0) => { const url = await p.evaluate(([s, turn]) => { f.show(s); look(turn); return document.querySelector('canvas').toDataURL('image/png'); }, [s, turn]); if (out) fs.writeFileSync(path.join(out, name + '.png'), Buffer.from(url.split(',')[1], 'base64')); };
  const { REST, FEELINGS, MOUTHS } = await p.evaluate(async () => { const { REST, FEELINGS, MOUTHS } = await import(new URL('src/face/face.js', location.href).href); return { REST, FEELINGS, MOUTHS }; }), S = o => ({ ...REST, ...o });
  await shot('now', S({})); await shot('rest', S({ lookX: 0.013 })); await shot('half', S({ shutL: 0.5, shutR: 0.5 })); await shot('shut', S({ shutL: 1, shutR: 1 })); await shot('wink', S({ shutL: 1, lift: 0.5 })); await shot('left', S({ lookX: 0.9 })); await shot('right', S({ lookX: -0.9 }));
  for (const [k, v] of Object.entries(FEELINGS)) await shot(k, S(v)); for (const [k, v] of Object.entries(MOUTHS)) await shot('mouth-' + k, S(v)); await shot('side', S(FEELINGS.smile), 0.7);
  // The keys, the row in the menu, and that it lasts through a new figure.
  const feel = () => p.evaluate(() => wonderland.wander().him.face?.feel ?? null); await p.keyboard.press('5'); assert.equal(await feel(), 'smile'); await p.keyboard.press('5'); assert.equal(await feel(), null); await p.keyboard.press('7'); assert.equal(await feel(), 'sad');
  await p.evaluate(() => wonderland.wander().remake({ legs: 1.02 })); assert.equal(await feel(), 'sad', 'a new figure forgets it'); await p.keyboard.press('9'); assert.equal(await feel(), null);
  assert(await p.evaluate(() => { wonderland.menu.open(true); wonderland.menu.show('acts'); return [...document.querySelectorAll('#page-acts button')].some(b => b.textContent === '驚訝' && b.closest('fieldset,.many')); }));
  await p.evaluate(() => wonderland.wander().remake({ skin: '#cfa07c' })); assert(await p.evaluate(() => !wonderland.wander().him.face)); await p.evaluate(() => { wonderland.menu.refresh(); for (let i = 0; i < 300; i++) wonderland.step(1 / 60); });
  assert.deepEqual(bad, []); console.log('no errors'); await b.close(); s.close();
})().catch(e => { console.error(e); process.exit(1); });
