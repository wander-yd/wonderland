// node tools/posing.cjs [folder for pictures] : posing in the real house, in a browser, with a mouse and with a finger. The new way (新的擺法 on); the switch itself;
// then what a review found (posing-faults.cjs) and the old way (posing-before.cjs).
const { chromium } = require('playwright'), http = require('http'), fs = require('fs'), path = require('path'), assert = require('assert');
// What came with choosing a part: taps, pinching, the buttons over the picture, hand shapes, faces, a hand that stays, names, other people and a seat.
async function more({ p, run, shot, spot, pull, press, choose, finger, cdp, touch, name, k }) {
  const open = async () => { await p.evaluate(() => { wonderland.menu.open(true); wonderland.menu.show('posing'); }); await run(60); };
  const tap = async (x, y) => { if (touch) { await finger('touchStart', x, y); await finger('touchEnd'); } else await p.mouse.click(x, y); await run(); }, part = () => p.evaluate(() => wonderland.posing.part);
  // The buttons over the picture take a real press, as a finger or a mouse gives it.
  const over = async text => { const at = await p.evaluate(text => { const e = [...document.querySelectorAll('#stage button')].find(e => e.offsetParent && e.textContent.trim() === text), r = e?.getBoundingClientRect(); return r && [r.x + r.width / 2, r.y + r.height / 2]; }, text); assert(at, `${name}: no ${text} over the picture`); await tap(...at); await run(40); };
  const body = (who = null) => p.evaluate(who => { const h = wonderland.posing.studio.held(who ?? wonderland.cast.who), b = h.body; return { at: Object.fromEntries(['handR', 'handL', 'head', 'hips', 'footL'].map(n => [n, b.P[n]?.toArray() ?? [0, 0, 0]])), stick: h.stick?.handR?.on ?? null, hands: h.hands, feel: h.feel, all: JSON.stringify(b.pose) }; }, who), far = (a, b) => Math.hypot(...a.map((v, i) => v - b[i]));
  const to = async (x, y) => { const at = await spot('handR'); await pull('handR', x - at.x, y - at.y); };
  // The hips are taken by their dot, which stands a little in front of the joint.
  const hips = () => p.evaluate(() => { const w = wonderland, h = w.posing.studio.held(w.cast.who), size = h.body.at.hips.y / 0.92, v = h.body.P.hips.clone().set(0, 0.04, 0.09).multiplyScalar(size).applyQuaternion(h.body.W.hips).add(h.body.P.hips).applyMatrix4(h.rig.group.matrixWorld).project(w.lens); return { x: (v.x + 1) / 2 * innerWidth, y: (1 - v.y) / 2 * innerHeight }; }),
    lower = async dy => { const { x, y } = await hips(); if (touch) { await finger('touchStart', x, y); for (let i = 1; i <= 6; i++) await finger('touchMove', x, y + dy * i / 6); await finger('touchEnd'); } else { await p.mouse.move(x, y); await p.mouse.down(); await p.mouse.move(x, y + dy, { steps: 6 }); await p.mouse.up(); } await run(); };

  await p.evaluate(() => { Object.assign(wonderland.player, { vx: 0, vz: 0, speed: 0 }); }); await run(30); await open(); await choose('posed-part', '全身'); await run(); await over('重設'); await run(60);
  // A tap chooses; a tap beside the body chooses the whole of it.
  const left = await spot('handL'); await tap(left.x, left.y); assert.equal(await part(), 'handL', `${name}: a tap does not choose the hand`);
  const chest = await spot('chest'); await tap(touch ? 20 : chest.x - 330, chest.y); assert(/^(chest|hips)$/.test(await part()), `${name}: a tap beside the body keeps ${await part()}`);
  // Two fingers pinch also when one of them is on the body, and the body stays.
  if (touch) {
    const was = await body(), seen = () => p.evaluate(() => wonderland.lens.position.distanceTo(wonderland.cast.now.here.motion.rig.group.position)), a = await spot('chest'), b = { x: a.x, y: a.y + 90 }, before = await seen(), send = (type, d) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x: a.x, y: a.y - d, id: 1 }, { x: b.x, y: b.y + d, id: 2 }] });
    await finger('touchStart', a.x, a.y); await send('touchStart', 0); for (let i = 1; i <= 8; i++) await send('touchMove', i * 8); await send('touchEnd'); await run(40);
    assert(Math.abs(await seen() - before) > 0.1, `${name}: pinching from the body does not move the view (${before} to ${await seen()})`); assert.equal((await body()).all, was.all, 'pinching from the body moves it');
  }
  await open(); await choose('posed-part', '全身'); await run(); await over('重設'); await run(60);
  // A hand: 前後 takes it round, a shape bends the real fingers.
  await choose('pose-of', '右手'); await run(40); await pull('handR', 30 * k, -90 * k); const near = await body(); await over('前後'); const deep = await body(); assert(far(deep.at.handR, near.at.handR) > 0.05, `${name}: 前後 does nothing`); await shot('depth');
  const finger8 = () => p.evaluate(async () => { const { fingersOf } = await import('/src/live/fingers.js'), h = wonderland.posing.studio.held(wonderland.cast.who); return fingersOf(h.motion).sides.R.list[8].quaternion.toArray(); });
  await p.waitForFunction(async () => (await import('/src/live/fingers.js')).fingersOf(wonderland.posing.studio.held(wonderland.cast.who).motion), null, { timeout: 30000 }); await run(30);
  const open8 = await finger8(); await choose('pose-hand', '握拳'); await run(60); const bent = 2 * Math.acos(Math.min(1, Math.abs((await finger8()).reduce((n, v, i) => n + v * open8[i], 0)))) * 180 / Math.PI; assert(bent > 30, `${name}: the finger only bends ${bent.toFixed(0)}°`); assert.equal((await body()).hands.R, 'fist'); await shot('fist');
  // A face.
  await choose('pose-of', '頭'); await run(); await choose('pose-feel', '微笑'); await run(30); assert.equal(await p.evaluate(() => wonderland.cast.now.here.her.face.feel), 'smile', `${name}: no face`);
  // A hand let go on the chest stays there when the hips go down.
  await choose('posed-part', '全身'); await run(); await over('重設'); await run(60); await choose('pose-of', '右手'); await run(40);
  const c = await spot('chest'); await to(c.x, c.y); await run(60); const on = await body(); assert(on.stick, `${name}: the hand does not stay on the chest`); await shot('stuck');
  await lower(80 * k); await run(60); const low = await body(); assert(low.at.hips[1] < on.at.hips[1] - 0.05 && low.stick && Math.abs((low.at.hips[1] - on.at.hips[1]) - (low.at.handR[1] - on.at.handR[1])) < 0.1, `${name}: the stuck hand stays behind: hips ${low.at.hips[1] - on.at.hips[1]}, hand ${low.at.handR[1] - on.at.handR[1]}, ${low.stick}`);
  // A saved pose with a name comes back after a reload, with the face and the hand that stays.
  await choose('posed-part', '全身'); await run(); await choose('pose-feel', '微笑').catch(() => {}); await choose('pose-of', '全身'); await press('儲存現在的姿勢'); await run();
  await p.evaluate(() => { const i = [...document.querySelectorAll('#menu input[type=text]')].find(e => e.offsetParent && e.getAttribute('aria-label') === '姿勢的名字'); i.value = '想一想'; i.dispatchEvent(new Event('change')); }); await run();
  const kept = await body(); await p.reload(); await p.waitForFunction('window.wonderland', null, { timeout: 40000 }); await p.evaluate(() => Promise.all(['homeReady', 'daisyReady', 'metachanReady', 'wanderReady', 'lumoReady'].map(k => wonderland[k]))); await run();
  await open(); await choose('pose-of', '全身'); await press('想一想'); await run(90); const again = await body(); assert(again.stick === kept.stick && again.hands?.R === kept.hands?.R && far(again.at.handR, kept.at.handR) < 0.03 && far(again.at.hips, kept.at.hips) < 0.02, `${name}: the saved pose comes back different: ${again.stick} ${far(again.at.handR, kept.at.handR)}`); await shot('reloaded');
  await over('重設'); await run(30); await p.evaluate(() => wonderland.menu.open(false)); await run(30);
  // Another person, and Lumo, who is still posed by dots.
  for (const who of ['lotus', 'lumo']) {
    await p.evaluate(who => { const w = wonderland, one = w.crew.by(who); one.home.seat?.(false); for (let i = 0; i < 240; i++) w.step(1 / 60); const at = one.motion.rig.group.position, a = one.motion.rig.group.rotation.y; w.rest.leave?.(); w.player.moves.reset(); Object.assign(w.player, { x: at.x + 1.3 * Math.sin(a), y: at.y, z: at.z + 1.3 * Math.cos(a), facing: a + Math.PI, vx: 0, vz: 0, vy: 0 }); w.camera.yaw = a + 2 * Math.PI; }, who); await run(30);
    await open(); const zh = await p.evaluate(who => wonderland.cast.list().find(c => c.id === who).zh, who); await choose('posed', zh); await run(90);
    // Where their right hand, or Lumo's head, is in the picture.
    const part = who === 'lumo' ? 'head' : 'handR', at = () => p.evaluate(([who, part]) => { const w = wonderland, h = w.posing.studio.held(who), v = h.body.point(part).applyMatrix4(h.rig.group.matrixWorld).project(w.lens); return [(v.x + 1) / 2 * innerWidth, (1 - v.y) / 2 * innerHeight]; }, [who, part]);
    const was = await body(who), [x, y] = await at(); if (touch) { await finger('touchStart', x, y); for (let i = 1; i <= 6; i++) await finger('touchMove', x + 40 * k * i / 6, y - 60 * k * i / 6); await finger('touchEnd'); } else { await p.mouse.move(x, y); await p.mouse.down(); await p.mouse.move(x + 40, y - 60, { steps: 6 }); await p.mouse.up(); } await run(30);
    assert((await body(who)).all !== was.all, `${name}: ${who} does not move`);
    if (who === 'lumo') { await assert.rejects(choose('pose-of', '右手'), /no pose-of/, 'Lumo has parts to choose'); await assert.rejects(p.evaluate(() => { const row = wonderland.menu.rows.find(r => r.item.is === 'pose-name' && r.fits()); if (!row) throw Error('no pose-name'); }), /no pose-name/, 'the name of somebody else\'s pose is offered to Lumo'); }
    await shot(who);
    // A figure without finger bones, as one brought in from a file may be: no hand shapes are offered, the arm poses still are.
    if (who === 'lotus') { await p.evaluate(() => { wonderland.crew.by('lotus').motion.rig.fingers = null; wonderland.menu.show('posing'); }); await choose('pose-of', '左手'); await run(40); await assert.rejects(choose('pose-hand', '握拳'), /no pose-hand/, 'hand shapes without fingers'); await choose('pose-arm', '叉腰'); await run(60); await shot('no-fingers'); }
    await p.evaluate(() => wonderland.menu.show('posing')); await press('放開，回到平常的樣子'); await run(30);
  }
  // Seated: they stay on the seat, and only the poses for a seat are offered.
  await p.evaluate(() => { const w = wonderland; w.rest.leave?.(); w.player.moves.reset(); Object.assign(w.player, { x: 9.0, y: 0, z: 6.9, facing: Math.PI, vx: 0, vz: 0, vy: 0 }); w.camera.yaw = 2 * Math.PI; for (let i = 0; i < 4; i++) w.step(1 / 60); w.rest.sit(w.rest.near); }); await run(120);
  await open(); await choose('posed-part', '全身'); await run(30); const sat = await body(); await choose('pose-of', '右手'); await pull('handR', 0, -110 * k); const raised = await body(); assert(raised.at.handR[1] > sat.at.handR[1] + 0.2 && far(raised.at.hips, sat.at.hips) < 0.02, `${name}: seated: hand ${raised.at.handR[1] - sat.at.handR[1]}, hips ${far(raised.at.hips, sat.at.hips)}`); await shot('seated');
  await choose('pose-of', '全身'); await over('重設'); await run(60); assert(Math.abs((await body()).at.hips[1] - sat.at.hips[1]) < 0.03 && far((await body()).at.hips, sat.at.hips) < 0.12 && await p.evaluate(() => !!wonderland.rest.seat), `${name}: 重設 takes them off the seat`);
  await p.evaluate(() => { wonderland.menu.open(false); wonderland.rest.leave?.(); }); await run();
}
// The switch 新的擺法: off at first, and then nothing of the new way is loaded or listens. Turned on, a press loads the page again the new way.
// A pose saved by either way opens in the other.
async function switching(b, port, out, bad) {
  const c = await b.newContext({ viewport: { width: 390, height: 780 }, hasTouch: true, isMobile: true, locale: 'zh-TW' }), p = await c.newPage(), asked = [];
  p.on('pageerror', e => { console.error(e.stack); bad.push(e.message); }); p.on('request', r => asked.push(new URL(r.url()).pathname));
  const ready = async () => { await p.waitForFunction('window.wonderland', null, { timeout: 40000 }); await p.evaluate(() => wonderland.wanderReady); }, run = (n = 40) => p.evaluate(n => { for (let i = 0; i < n; i++) wonderland.step(1 / 60); wonderland.draw(); }, n);
  const open = async () => { await run(30); await p.evaluate(() => { wonderland.menu.open(true); wonderland.menu.show('posing'); }); await run(90); }, shot = async n => { if (out) { await run(5); await p.screenshot({ path: path.join(out, `switch-${n}.png`) }); } };
  const NEW = /\/(pose\/(page|studio|person|take|touch|mover|view|aside|over|poses-page|parts|stick|places|places-data|hands|dial|more|drawing-parts)\.js|pose-pics\/)/;
  const row = () => p.evaluate(() => { const page = document.querySelector('#menu .page:not([hidden])'), shown = [...page.children].filter(e => !e.hidden); return { last: shown.at(-1).dataset.is, on: page.querySelector('[data-is=pose-way] input').checked, reload: !page.querySelector('[data-is=pose-way-reload]').hidden }; });
  const press = text => p.evaluate(text => { const e = [...document.querySelectorAll('#menu .page:not([hidden]) button, #menu .page:not([hidden]) label')].find(e => e.offsetParent && (e.getAttribute('aria-label') ?? e.textContent).trim() === text); if (!e) throw Error('no ' + text); (e.querySelector('input') ?? e).click(); }, text).then(() => run());
  const saved = () => p.evaluate(() => JSON.parse(localStorage.getItem('wonderland:poses') ?? '{"list":[]}').list), arms = () => p.evaluate(() => JSON.stringify(['upperArmL', 'upperArmR'].map(n => wonderland.posing.studio.held(wonderland.cast.who).body.q[n].toArray().map(v => Math.round(v * 50) / 50 + 0))));
  const card = i => p.evaluate(i => [...document.querySelectorAll('#menu .page:not([hidden]) .stills .drop')].map(d => d.parentElement.querySelector('.still'))[i].click(), i).then(() => run(60));
  await p.goto(`http://localhost:${port}/index.html?still`); await ready(); await open(); await shot('off');
  assert.deepEqual(await row(), { last: 'pose-way', on: false, reload: false }, 'the switch is off at first, the last row of the first page'); assert.deepEqual(asked.filter(u => NEW.test(u)), [], 'loaded of the new way while the switch is off');
  assert.equal(await p.evaluate(() => document.querySelectorAll('canvas.marks, canvas.from-side').length), 0);
  await press('歡呼'); const cheer = await arms(); await press('儲存現在的姿勢'); const old = await saved();
  await press('新的擺法'); assert((await row()).reload, 'no way to change over'); await shot('turned');
  await Promise.all([p.waitForNavigation(), press('重新打開網頁換過去').catch(() => {})]); await ready(); await open();
  assert.deepEqual(await row(), { last: 'pose-way', on: true, reload: false }); assert(asked.some(u => /\/pose\/take\.js/.test(u)), 'the new way did not come'); await shot('on');
  await card(0); assert.equal(await arms(), cheer, 'a pose saved the old way opens differently'); assert.deepEqual(await saved(), old);
  await press('歡呼'); const again = await arms(); await press('儲存現在的姿勢'); const both = await saved(); assert.deepEqual(Object.keys(both[1]).sort(), ['hip', 'id', 'kind', 'q', 'sit']);
  await press('新的擺法'); await Promise.all([p.waitForNavigation(), press('重新打開網頁換過去').catch(() => {})]); await ready(); await open(); assert.equal((await row()).on, false);
  await card(1); assert.equal(await arms(), again, 'a pose saved the new way opens differently'); assert.deepEqual(await saved(), both);
  await c.close();
}
(async () => {
  const T = { '.js': 'text/javascript', '.html': 'text/html', '.json': 'application/json', '.webp': 'image/webp', '.png': 'image/png', '.wasm': 'application/wasm' }, out = process.argv[2], bad = []; if (out) fs.mkdirSync(out, { recursive: true });
  const s = http.createServer((q, a) => fs.readFile(path.join(__dirname, '..', q.url.split('?')[0]), (e, d) => { a.writeHead(e ? 404 : 200, { 'content-type': T[path.extname(q.url.split('?')[0])] || 'application/octet-stream' }); a.end(d); })).listen(0);
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  await Promise.all([[{ width: 1280, height: 800 }, false], [{ width: 390, height: 780 }, true]].map(async ([size, touch]) => {
    const c = await b.newContext({ viewport: size, hasTouch: touch, isMobile: touch, locale: 'zh-TW' }), p = await c.newPage(), name = touch ? 'phone' : 'desk'; await c.addInitScript(() => localStorage.setItem('wonderland:pose-way', 'new'));
    p.on('pageerror', e => { console.error(e.stack); bad.push(e.message); }); p.on('console', m => /error|warning/.test(m.type()) && !/GPU stall|GL Driver/.test(m.text()) && bad.push(m.text().slice(0, 300))); p.on('response', r => r.status() >= 400 && !/favicon/.test(r.url()) && bad.push(r.status() + ' ' + r.url()));
    const asked = []; p.on('request', r => asked.push(r.url()));
    await p.goto(`http://localhost:${s.address().port}/index.html?still`); await p.waitForFunction('window.wonderland', null, { timeout: 40000 }); await p.evaluate(() => Promise.all(['homeReady', 'daisyReady', 'metachanReady', 'wanderReady', 'lumoReady'].map(k => wonderland[k])));
    const run = (n = 40) => p.evaluate(n => { for (let i = 0; i < n; i++) wonderland.step(1 / 60); wonderland.draw(); }, n), shot = async n => { if (out) { await run(5); await p.screenshot({ path: path.join(out, `${name}-${n}.png`) }); } };
    const spot = id => p.evaluate(id => { const w = wonderland, h = w.posing.studio.held(w.cast.who), v = h.body.point(id).applyMatrix4(h.rig.group.matrixWorld), at = v.toArray(); v.project(w.lens); return { x: (v.x + 1) / 2 * innerWidth, y: (1 - v.y) / 2 * innerHeight, at }; }, id);
    const cdp = await c.newCDPSession(p), finger = (type, x, y) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y }] });
    const pull = async (id, dx, dy) => { const { x, y } = await spot(id); if (touch) { await finger('touchStart', x, y); for (let i = 1; i <= 6; i++) await finger('touchMove', x + dx * i / 6, y + dy * i / 6); await finger('touchEnd'); } else { await p.mouse.move(x, y); await p.mouse.down(); await p.mouse.move(x + dx, y + dy, { steps: 6 }); await p.mouse.up(); } await run(); };
    // Pressed wherever it is: over the picture, on this page, or on another page of the tool.
    const press = text => p.evaluate(text => { const { menu } = wonderland, there = () => { const all = [...document.querySelectorAll('#stage button, #menu .page:not([hidden]) button, #menu .page:not([hidden]) label')].filter(e => e.offsetParent), said = e => e.getAttribute('aria-label') ?? e.textContent; return all.find(e => said(e) === text) ?? all.find(e => said(e).startsWith(text)); }; let e = there(); for (const id of ['pose', 'finely', 'motion', 'motionmore']) { if (e) break; menu.show(id); e = there(); } if (!e) throw Error('no ' + text); (e.querySelector('input') ?? e).click(); }, text);
    const choose = require('./choose.cjs')(p); await run(); 
    // While posing is shut it costs nothing: no canvas over the picture, no table and no small pictures loaded.
    assert.equal(await p.evaluate(() => document.querySelectorAll('canvas.marks, canvas.from-side:not([hidden])').length), 0, 'posing left a canvas'); assert.deepEqual(asked.filter(u => /pose-pics|places-data/.test(u)), [], 'loaded before posing was opened');
    await p.evaluate(() => { wonderland.menu.open(true); wonderland.menu.show('posing'); }); await run(); await shot('open'); const k = touch ? 0.62 : 1;
    const hand = await spot('handR'), yaw = await p.evaluate(() => wonderland.camera.yaw); await pull('handR', -60 * k, -190 * k); const up = await spot('handR'); assert(up.at[1] > hand.at[1] + 0.35, `${name}: the hand did not follow: ${hand.at} ${up.at}`); assert.equal(await p.evaluate(() => wonderland.camera.yaw), yaw, 'the view turned too'); await shot('hand');
    await pull('footL', 70 * k, -80 * k); await pull('head', 25 * k, 0); await shot('foot');
    await press('復原'); await press('復原'); await press('復原'); await run(120); const back = await spot('handR'); assert(Math.hypot(...back.at.map((v, i) => v - hand.at[i])) < 0.02, 'undo'); await press('重做'); await run(120);
    await choose('pose-of', '全身'); await press('儲存現在的姿勢'); assert.equal(await p.evaluate(() => JSON.parse(localStorage.getItem('wonderland:poses')).list.length), 1);
    await press('重設'); await press('左右同動'); await pull('handL', 90 * k, -150 * k); await pull('hips', 0, 90 * k); await shot('both'); await press('左右同動');
    // The whole body, bent from one end of the slider to the other by hand: it turns evenly, and the sliders beside it stay.
    await press('重設'); await choose('posed-part', '全身'); await run(5); const rod = i => p.evaluate(i => { const rods = [...document.querySelectorAll('#page-finely .line input[type=range]')].filter(e => e.offsetParent), e = rods[i], r = (e.scrollIntoView({ block: 'center' }), e.getBoundingClientRect()); return { x: r.x, y: r.y + r.height / 2, w: r.width, shown: rods.slice(0, 3).map(e => +e.value) }; }, i), body = () => p.evaluate(() => wonderland.posing.studio.held('wander').body.q.hips.toArray());
    const bar = await rod(1), start = bar.x + bar.w / 2; let was = await body(), at = bar.shown[1], far = 0; if (touch) await finger('touchStart', start, bar.y); else { await p.mouse.move(start, bar.y); await p.mouse.down(); }
    for (let i = 0; i <= 90; i++) { const x = start + bar.w * 0.44 * Math.sin(i / 90 * 2 * Math.PI); if (touch) await finger('touchMove', x, bar.y); else await p.mouse.move(x, bar.y); await run(1); const now = await body(), step = 2 * Math.acos(Math.min(1, Math.abs(now.reduce((a, v, k) => a + v * was[k], 0)))) * 180 / Math.PI, { shown } = await rod(1); far = Math.max(far, Math.abs(shown[1])); assert(step < Math.abs(shown[1] - at) + 2, `${name}: the slider goes from ${at} to ${shown[1]}, the body ${step}°`); at = shown[1]; assert(Math.abs(shown[0] - bar.shown[0]) <= 1 && Math.abs(shown[2] - bar.shown[2]) <= 1, `${name}: other sliders move: ${bar.shown} ${shown}`); was = now; if (i === 25) await shot('bent'); }
    if (touch) await finger('touchEnd'); else await p.mouse.up(); assert(far > 120, `${name}: the slider only got to ${far}`); await press('重設'); await run(60);
    await choose('pose-of', '全身'); await press('歡呼'); await run(60); const cheer = await spot('handR'); assert(cheer.at[1] > hand.at[1] + 0.8, 'the ready pose'); await shot('ready'); await press('復原');
    await p.evaluate(() => wonderland.menu.show('motion')); await press('踏步舞'); await run(20); assert(await p.evaluate(() => !!wonderland.posing.studio.held('wander').player), 'a ready motion plays'); await shot('dance'); await press('踏步舞'); await press('踏步舞'); assert.equal(await p.evaluate(() => wonderland.motions.list().length), 1); await press('刪除這個動作'); await press('再按一次就刪除'); assert.equal(await p.evaluate(() => wonderland.motions.list().length), 0);
    await run(5); await press('＋ 新動作'); await press('加一格'); await run(5); await pull('handR', 0, -100 * k); await press('加一格'); await pull('hips', 0, -60 * k); await run(); await shot('motion'); const m = await p.evaluate(() => wonderland.motions.list()); assert(m.length === 1 && m[0].seconds > 1);
    await press('▶'); await run(10); const a = await spot('handR'), seen = new Set(); for (let i = 0; i < 12; i++) { await run(10); seen.add(await p.evaluate(() => wonderland.cast.now && wonderland.posing.studio.held('wander').rig.bones.upperArmR.quaternion.x.toFixed(2))); } assert(seen.size > 3, 'the motion stands still');
    await p.evaluate(() => wonderland.menu.open(false)); await run(30); assert(await p.evaluate(() => !!wonderland.posing.studio.held('wander')), 'it goes on when the menu closes'); await shot('closed');
    await p.evaluate(() => { for (let i = 0; i < 60; i++) { wonderland.player.vz = 1.2; wonderland.player.speed = 1.2; wonderland.posing.step(1 / 60); wonderland.cast.update(1 / 60, { seen: true, felt: { sum: { r: 1, g: 1, b: 1 }, dir: { x: 0, y: 1, z: 0 } }, eye: wonderland.lens.position }); } }).catch(e => bad.push('walk: ' + e.message)); assert(await p.evaluate(() => !wonderland.posing.studio.held('wander')), 'walking off lets go'); 
    await more({ p, run, shot, spot, pull, press, choose, finger, cdp, touch, name, k });
    console.log(name, 'fine'); await c.close();
  }));
  await require('./posing-faults.cjs')(b, s.address().port, out, bad); console.log('faults: none');
  await switching(b, s.address().port, out, bad); console.log('the switch: fine');
  assert.deepEqual(bad, []); console.log('no errors'); await b.close(); s.close();
  require('child_process').execFileSync(process.execPath, [path.join(__dirname, 'posing-before.cjs'), ...(out ? [path.join(out, 'before')] : [])], { stdio: 'inherit' });
})().catch(e => { console.error(e); process.exit(1); });
