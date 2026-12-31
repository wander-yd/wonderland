// Run by tools/posing.cjs, or by itself (node tools/posing-faults.cjs [folder for pictures]): every way of changing a pose, and what a review found there.
const assert = require('assert'), fs = require('fs'), path = require('path');
const PARTS = ['全身', '頭', '右手', '左手', '右腳', '左腳'];
// The ready poses that are about the legs: hands and a face set by hand stay. All others set everything, natural hands and a plain face too.
const LEGS = ['站', '弓步', '蹲下', '單膝跪', '跪坐', '坐在地上', '盤腿坐', '躺下'];

module.exports = async function faults(b, port, out, bad) {
  const c = await b.newContext({ viewport: { width: 390, height: 780 }, hasTouch: true, isMobile: true, locale: 'zh-TW' }), p = await c.newPage(), found = [];
  await c.addInitScript(() => localStorage.setItem('wonderland:pose-way', 'new'));
  p.on('pageerror', e => { console.error(e.stack); bad.push(e.message); });
  await p.goto(`http://localhost:${port}/index.html?still`); await p.waitForFunction('window.wonderland', null, { timeout: 40000 }); await p.evaluate(() => wonderland.wanderReady);
  const choose = require('./choose.cjs')(p), run = (n = 3) => p.evaluate(n => { for (let i = 0; i < n; i++) wonderland.step(1 / 60); wonderland.draw(); }, n), shot = async n => { if (out) { await run(5); await p.screenshot({ path: path.join(out, `faults-${n}.png`) }); } };
  const open = async () => { await p.evaluate(() => { wonderland.menu.open(true); wonderland.menu.show('posing'); }); await run(60); }, close = async () => { await p.evaluate(() => wonderland.menu.open(false)); await run(40); };
  const held = () => p.evaluate(() => !!wonderland.posing.studio.held(wonderland.cast.who));
  // Everything that makes a pose, rounded.
  const state = () => p.evaluate(() => { const h = wonderland.posing.studio.held(wonderland.cast.who), n = v => Math.round(v * 500) / 500 + 0; return JSON.stringify({ hip: h.body.hip.toArray().map(n), q: h.body.joints.map(j => h.body.q[j].toArray().map(n)), hands: h.hands?.L || h.hands?.R ? [h.hands.L ?? null, h.hands.R ?? null] : null, feel: h.feel ?? null, stick: Object.keys(h.stick ?? {}).sort() }); });
  const info = () => p.evaluate(() => { const h = wonderland.posing.studio.held(wonderland.cast.who); return { hands: h.hands, feel: h.feel, own: [...h.own].sort().join(''), stick: h.stick?.handR?.on ?? null, q: h.body.pose.q }; });
  // The buttons of the page that is open: tiles, cards, faces and rows. Saved cards, and what only opens or names something, are left out.
  const BUTTONS = '#menu .page:not([hidden]) .stills button.still', tiles = () => p.evaluate(sel => [...document.querySelectorAll(sel)].filter(e => e.offsetParent && !e.parentElement.querySelector('.drop')).map(e => e.textContent), BUTTONS);
  const tile = (text, sel = BUTTONS) => p.evaluate(([text, sel]) => { const e = [...document.querySelectorAll(sel)].find(e => e.offsetParent && e.textContent === text); if (!e) throw Error('no ' + text); e.click(); }, [text, sel]).then(() => run());
  const undo = () => p.evaluate(() => [...document.querySelectorAll('#stage .undo button')].find(e => e.offsetParent).click()).then(() => run());
  const tap = async (text, sel = '#stage button') => { const at = await p.evaluate(([text, sel]) => { const e = [...document.querySelectorAll(sel)].find(e => e.offsetParent && e.textContent.trim() === text), r = e?.getBoundingClientRect(); return r && [r.x + r.width / 2, r.y + r.height / 2]; }, [text, sel]); assert(at, 'no ' + text + ' over the picture'); await p.touchscreen.tap(...at); await run(10); };
  const press = text => p.evaluate(text => { const e = [...document.querySelectorAll('#menu .page:not([hidden]) button, #menu .page:not([hidden]) label')].find(e => e.offsetParent && (e.getAttribute('aria-label') ?? e.textContent).trim() === text); if (!e) throw Error('no ' + text); (e.matches('button') ? e : e.querySelector('input,button')).click(); }, text).then(() => run());
  // Everything is looked at; what is wrong is collected and said at the end.
  const check = (ok, what) => { if (!ok) found.push(what); };
  const part = async name => { await choose('pose-of', name); await run(); };
  const fresh = async () => { await open(); await choose('posed-part', '全身'); await run(); await tap('重設'); await run(40); await p.evaluate(() => { const h = wonderland.posing.studio.held(wonderland.cast.who); h.back.length = h.ahead.length = 0; wonderland.menu.refresh(); }); };
  await open();
  // 站 is there the first time.
  check((await tiles()).includes('站'), '8: no card 站 when the page is first opened');
  // Every way of changing a pose: 復原 puts back exactly what was there, and what was made stays when the menu shuts.
  const tries = async (what, make) => { const before = await state(); await make(); const after = await state(); if (after === before) return; await undo(); const back = await state(); check(back === before, `1: 復原 after ${what} does not give back what was there`); };
  await tile('歡呼');
  for (const name of PARTS) { await part(name); for (const t of await tiles()) await tries(`${name} ${t}`, () => tile(t)); }
  await part('頭'); for (const feel of ['微笑', '生氣']) await tries('face ' + feel, () => choose('pose-feel', feel).then(() => run()));
  await part('全身'); await run(); for (const t of ['對調', '重設']) await tries(t, () => tap(t));
  for (const [name, ts] of [['右手', ['前後', '轉']], ['右腳', ['前後', '轉']], ['頭', ['歪頭']]]) { await part(name); for (const t of ts) await tries(`${name} ${t}`, () => tap(t)); }
  await choose('posed-part', '右手'); await run(); for (const t of ['左右翻轉', '貼地', '重設']) await tries('細調 ' + t, () => press(t));
  await tries('a slider', () => p.evaluate(() => { const i = [...document.querySelectorAll('#menu .page:not([hidden]) .sliders input')].find(e => e.offsetParent); i.value = +i.value + 25; i.dispatchEvent(new Event('input')); }).then(() => run()));
  // Tiles alone, then 完成: the pose stays.
  await fresh(); await part('右手'); await tile('叉腰'); await tile('比耶'); await part('頭'); await choose('pose-feel', '微笑'); await run(); const made = await state(); await close(); check(await held() && await state() === made, '2: a pose made of tiles is gone after 完成');
  // 左右翻轉 and 對調 do the same: the hand shape goes over with the arm.
  await fresh(); await part('右手'); await tile('叉腰'); await tile('比耶'); await part('全身'); await tap('對調'); const swapped = await state(), own = (await info()).own; await undo(); await choose('posed-part', '右手'); await run(); await press('左右翻轉'); check(await state() === swapped && (await info()).own === own, '13: 左右翻轉 and 對調 differ: ' + JSON.stringify([(await info()).hands, (await info()).own, own]));
  // A saved pose brings back natural hands and a plain face, and the ready ones do too.
  await fresh(); await part('全身'); await press('儲存現在的姿勢');
  const saved = () => p.evaluate(sel => [...document.querySelectorAll(sel)].filter(e => e.offsetParent && e.parentElement.querySelector('.drop')).at(-1).click(), BUTTONS).then(() => run());
  const spoil = async () => { await part('右手'); await tile('握拳'); await part('頭'); await choose('pose-feel', '生氣'); await run(); await part('全身'); };
  await spoil(); await saved(); let now = await info(); check(!now.hands?.R && !now.hands?.L && !now.feel, '7: a saved pose keeps the fist or the face: ' + JSON.stringify([now.hands, now.feel]));
  for (const t of (await tiles())) { await spoil(); await tile(t); now = await info(); check(LEGS.includes(t) ? now.hands?.R?.startsWith('fist') && now.feel === 'angry' : !now.hands?.R && !now.feel, `7: after the ready pose ${t} the fist and the face are ${[now.hands?.R, now.feel]}`); }
  // After taking a saved pose, what was set by hand is still set by hand.
  await fresh(); await part('右手'); await run(40);
  const spot = id => p.evaluate(id => { const w = wonderland, h = w.posing.studio.held(w.cast.who), v = h.body.point(id).applyMatrix4(h.rig.group.matrixWorld).project(w.lens); return { x: (v.x + 1) / 2 * innerWidth, y: (1 - v.y) / 2 * innerHeight }; }, id);
  const cdp = await c.newCDPSession(p), finger = (type, x, y) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y }] });
  // Seen from the front: from the other side the right hand is behind the body, and a pull leaves it there (only 前後 brings it round).
  await p.evaluate(() => { const w = wonderland; w.camera.yaw = w.posing.studio.held(w.cast.who).rig.group.rotation.y; }); await run(40);
  const from = await spot('handR'), to = await spot('chest'); await finger('touchStart', from.x, from.y); for (let i = 1; i <= 8; i++) await finger('touchMove', from.x + (to.x - from.x) * i / 8, from.y + (to.y - from.y) * i / 8); await finger('touchEnd'); await run(60);
  const laid = await info(); check(laid.stick && laid.own === 'R', 'the hand was not laid on the chest: ' + JSON.stringify([laid.stick, laid.own]));
  await part('全身'); await press('儲存現在的姿勢'); await tile('歡呼'); await saved(); await tile('盤腿坐'); await run(40); now = await info(); check(now.stick === laid.stick && now.own === 'R', '14: after a saved pose, a pose about the legs takes the hand: ' + JSON.stringify([now.stick, now.own]));
  // After a ready pose the whole figure is in the free part: nothing under the buttons, and nobody lying is seen from the end.
  await fresh(); await part('全身'); const ready = await tiles();
  for (const t of ready) {
    await tile(t); await run(90);
    const seen = await p.evaluate(() => { const w = wonderland, h = w.posing.studio.held(w.cast.who), g = h.rig.group; g.updateWorldMatrix(true, false); const at = n => h.body.P[n].clone().applyMatrix4(g.matrixWorld), over = Math.min(...[...document.querySelectorAll('#stage button')].filter(e => e.offsetParent).map(e => e.getBoundingClientRect().top)), head = at('head'), hips = at('hips'), along = head.clone().sub(hips), look = hips.clone().sub(w.lens.position);
      const out = ['head', 'handL', 'handR', 'footL', 'footR', 'kneeL', 'kneeR', 'hips'].map(n => n.replace('knee', 'lowerLeg')).filter(n => { const v = at(n).project(w.lens), x = (v.x + 1) / 2 * innerWidth, y = (1 - v.y) / 2 * innerHeight; return x < 0 || x > innerWidth || y < 0 || y > over; });
      const flat = Math.hypot(along.x, along.z), ends = flat > Math.abs(along.y) * 1.5 ? Math.abs(along.x * look.x + along.z * look.z) / flat / Math.hypot(look.x, look.z) : 0; return { out, ends }; });
    check(!seen.out.length, `6: after ${t} these are under the buttons or outside: ${seen.out}`); check(seen.ends < 0.75, `6: after ${t} they are seen from the end (${seen.ends.toFixed(2)})`);
  }
  await shot('after-ready');
  // 動作: opening the page leaves the pose alone, and no 復原 writes one picture into another.
  await fresh(); await p.evaluate(() => localStorage.removeItem('wonderland:motions')); await p.reload(); await p.waitForFunction('window.wonderland', null, { timeout: 40000 }); await p.evaluate(() => wonderland.wanderReady); await open();
  const keys = () => p.evaluate(() => JSON.stringify((JSON.parse(localStorage.getItem('wonderland:motions'))?.list[0]?.keys ?? []).map(k => Object.entries(k.q).sort().map(([n, q]) => n + q.map(v => Math.round(v * 100) / 100)).join(' '))));
  const motion = () => p.evaluate(() => wonderland.menu.show('motion')).then(() => run()), pose = () => p.evaluate(() => wonderland.menu.show('pose')).then(() => run()), picture = i => tile(String(i));
  await motion(); await press('踏步舞'); await run(10); await p.evaluate(() => [...document.querySelectorAll('#menu .page:not([hidden]) button.main')].find(e => e.textContent.startsWith('■'))?.click()); await run(30);
  const three = await keys(); assert(JSON.parse(three).length >= 3 && new Set(JSON.parse(three)).size >= 3, 'a motion with pictures that differ: ' + JSON.parse(three).length);
  await picture(3); await picture(1); await undo(); check(await keys() === three, '15: choosing picture 1 and then 復原 changes a picture'); await picture(3); await picture(2); await undo(); await undo(); check(await keys() === three, '15: going back over chosen pictures changes one');
  await picture(1); await press('加一格'); const four = await keys(); await undo(); check(await keys() === four, '15: 復原 after 加一格 changes a picture');
  // A change made to a picture can still be undone, in that picture alone.
  await picture(3); const was = JSON.parse(await keys()); await tap('轉').catch(() => {}); await choose('posed-part', '右手'); await run(); await motion(); await picture(3); await tap('轉'); const turned = JSON.parse(await keys()); check(turned[2] !== was[2] && turned.every((k, i) => i === 2 || k === was[i]), '15: a change does not go into the chosen picture'); await undo(); const undone = JSON.parse(await keys()); check(undone.every((k, i) => i === 2 || k === was[i]), '15: 復原 of a change writes into another picture');
  await close(); await open(); await choose('posed-part', '全身'); await tap('重設'); await run(40); await pose(); await tile('敬禮'); const stands = await state(); await motion(); check(await state() === stands, '15: opening 動作 replaces the pose'); await pose(); check(await state() === stands, '15: going to 動作 and back replaces the pose');
  // Dragged 前後: the hand hangs relaxed, not stiff as it was modelled.
  await open(); await fresh(); await part('右手'); await run(40);
  { const at = await p.evaluate(() => { const r = [...document.querySelectorAll('#stage .over button')].find(e => e.offsetParent && e.textContent === '前後').getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; }); await finger('touchStart', ...at); for (let i = 1; i <= 6; i++) await finger('touchMove', at[0], at[1] - 8 * i); await finger('touchEnd'); await run(20); }
  check((await info()).hands?.R === 'easy', '18: after 前後 is dragged the hand stays stiff: ' + JSON.stringify((await info()).hands));
  // A saved pose's name box comes into view. A date at the end of somebody's own name doesn't count on, and seven hand shapes don't leave one alone on a line.
  const name = () => p.evaluate(() => { const i = [...document.querySelectorAll('#menu input[type=text]')].find(e => e.offsetParent && e.getAttribute('aria-label') === '姿勢的名字'), r = i.getBoundingClientRect(), box = i.closest('#menu').getBoundingClientRect(); return { value: i.value, seen: r.top >= box.top - 1 && r.bottom <= Math.min(box.bottom, innerHeight) + 1 }; });
  await fresh(); await part('全身'); await press('儲存現在的姿勢'); await run(30); check((await name()).seen, '20: the name box of a saved pose is out of sight');
  await p.evaluate(() => { const i = [...document.querySelectorAll('#menu input[type=text]')].find(e => e.offsetParent && e.getAttribute('aria-label') === '姿勢的名字'); i.value = '生日 2026'; i.dispatchEvent(new Event('change')); }); await run();
  await press('儲存現在的姿勢'); await run(30); check(+(/(\d+)$/.exec((await name()).value)?.[1]) < 100, '21: after a name that ends in a year the next pose is ' + (await name()).value);
  await p.setViewportSize({ width: 360, height: 640 }); await part('右手'); await run(40);
  const lines = await p.evaluate(() => { const rows = {}; const hands = [...document.querySelectorAll('#menu .page:not([hidden]) .stills.shapes')].find(g => g.offsetParent && g.querySelectorAll('.still').length === 7); for (const e of hands?.querySelectorAll('.still') ?? []) rows[Math.round(e.offsetTop)] = (rows[Math.round(e.offsetTop)] ?? 0) + 1; return Object.values(rows); });
  check(lines.length && Math.min(...lines) >= 3, '19: on a narrow phone the hand shapes stand ' + lines.join(' and '));
  await p.setViewportSize({ width: 390, height: 780 }); await close();
  // A sleeve stays with the arm when the fingers under it move.
  const cuff = await p.evaluate(async () => { const { fingersOf } = await import('/src/live/fingers.js'), one = wonderland.crew.by('daisy'); let f; for (let i = 0; i < 100 && !(f = fingersOf(one.motion)); i++) await new Promise(k => setTimeout(k, 100)); f.fit();
    let n = 0; for (const m of one.motion.rig.group.children) if (m.isSkinnedMesh && /^(sleeve|rib)/.test(m.name)) { const first = m.skeleton.bones.indexOf(f.sides.L.list[0]), j = m.geometry.attributes.skinIndex, w = m.geometry.attributes.skinWeight; for (let i = 0; i < j.count; i++) for (let k = 0; k < 4; k++) if (j.getComponent(i, k) >= first && w.getComponent(i, k) > 0) { n++; break; } } return n; });
  check(cuff === 0, `11: ${cuff} corners of Daisy's cuffs move with her fingers`);
  await c.close(); assert(!found.length, '\n' + found.join('\n'));
};

if (require.main === module) (async () => {
  const { chromium } = require('playwright'), http = require('http'), T = { '.js': 'text/javascript', '.html': 'text/html', '.json': 'application/json', '.webp': 'image/webp', '.png': 'image/png', '.wasm': 'application/wasm' }, out = process.argv[2], bad = []; if (out) fs.mkdirSync(out, { recursive: true });
  const s = http.createServer((q, a) => fs.readFile(path.join(__dirname, '..', q.url.split('?')[0]), (e, d) => { a.writeHead(e ? 404 : 200, { 'content-type': T[path.extname(q.url.split('?')[0])] || 'application/octet-stream' }); a.end(d); })).listen(0);
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  await module.exports(b, s.address().port, out, bad); assert.deepEqual(bad, []); console.log('faults: none'); await b.close(); s.close();
})().catch(e => { console.error(e.message ?? e); process.exit(1); });
