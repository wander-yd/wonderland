// 比較改動前後的屋子是不是完全一樣：走同一條路、試每個角色、每個房間、每一頁選單，再比較每根骨頭、每個字和每張畫面。
// node tools/same.cjs <folder or commit before> [folder or commit after] [chapter,chapter] [--out=folder] [--no-words] : does the house still do exactly the same?
// For changes that must not be seen. Both houses go through the same chapters with the same chance, and are compared at every stop:
//   where every bone of everybody is, what the page says, what the browser remembers, how much is drawn, and the picture itself, point by point.
// --no-words leaves out what the page says, for a change of the menu alone that must not touch the house.
// It ends with an error when something differs, and writes both pictures where they do. The same commit twice shows whether a chapter can be trusted.
const { chromium } = require('playwright'), http = require('http'), fs = require('fs'), os = require('os'), path = require('path'), { execFileSync } = require('child_process');
const T = { '.js': 'text/javascript', '.mjs': 'text/javascript', '.html': 'text/html', '.json': 'application/json', '.webp': 'image/webp', '.png': 'image/png', '.svg': 'image/svg+xml', '.mp3': 'audio/mpeg' }, HERE = path.join(__dirname, '..');
const FAR = 2e-4, CLOSE = 6;                                         // metres (or parts of a turn) a bone may be off, and steps of 255 a point of the picture may be off

// ---- in the page
function tools() {
  const w = window.wonderland, stops = []; let route = null;
  const r = v => Math.round(v * 1e5) / 1e5, bodies = () => w.cast.list().filter(p => p.body).map(p => [p.id, p.body]);
  const bones = body => { const all = new Set(), out = {}; body.traverse(o => { if (o.isSkinnedMesh) all.add(o.skeleton); }); for (const s of all) for (const b of s.bones) { b.updateWorldMatrix(true, false); const e = b.matrixWorld.elements; out[b.name] = [e[12], e[13], e[14], e[0], e[5], e[10]].map(r); } return out; };
  const parts = body => { const out = []; body.traverse(o => { if (o.isMesh) out.push([o.name, o.visible, o.geometry.index?.count ?? 0, o.renderOrder, o.material.side, o.material.transparent].join('|')); }); return out.sort(); };
  // What the page says: every word and button that shows.
  const words = () => { const out = [], see = e => { if (e.nodeType === 3) { const t = e.textContent.trim(); if (t) out.push(t); return; } if (e.nodeType !== 1 || e.hidden || ['STYLE', 'SCRIPT'].includes(e.tagName)) return; const label = [e.getAttribute('aria-label'), e.getAttribute('aria-pressed'), e.tagName === 'INPUT' ? `${e.type}:${e.type === 'radio' || e.type === 'checkbox' ? e.checked : e.value}` : '', e.tagName === 'IMG' ? e.src.replace(/^.*?\/src\//, '').slice(0, 80) : ''].filter(Boolean).join(' '); if (label) out.push(label); e.childNodes.forEach(see); }; see(document.body); return out; };
  const kept = () => Object.fromEntries(Object.keys(localStorage).sort().map(k => [k, localStorage.getItem(k)]));
  return {
    w, stops, wait: f => new Promise((k, no) => { let n = 0; const look = () => f() ? k() : ++n > 4000 ? no(new Error('waited too long for ' + f)) : setTimeout(look, 10); look(); }),
    run(n = 60, dt = 1 / 60) { for (let i = 0; i < n; i++) w.step(dt); },
    put(x, y, z, facing = 0) { w.rest.leave?.(); w.player.moves.reset(); Object.assign(w.player, { x, y, z, facing, vx: 0, vz: 0, vy: 0 }); w.camera.yaw = facing + Math.PI; w.camera.pitch = 0.18; },
    go(x, z, run = false) { const read = w.input.read; w.input.read = () => ({ x, z, run, rise: 0 }); return () => { w.input.read = read; }; },
    // picture: 0 none, 1 with the picture
    stop(name, { picture = false, page = false, parts: also = false } = {}) {
      const { player: p, camera: c } = w, s = { name, you: [p.x, p.y, p.z, p.facing, c.yaw, c.pitch, c.dist, c.eye].map(r), bones: Object.fromEntries(bodies().map(([id, b]) => [id, bones(b)])), shown: bodies().map(([id, b]) => id + ':' + b.visible) };
      if (also) s.parts = Object.fromEntries(bodies().map(([id, b]) => [id, parts(b)])); if (page) { s.words = words(); s.kept = kept(); }
      if (picture) { w.renderer.info.reset?.(); w.draw(); const { calls, triangles } = w.renderer.info.render; s.cost = [calls, triangles]; s.picture = w.renderer.domElement.toDataURL('image/png'); }
      stops.push(s);
    },
  };
}
// Every chapter opens the house afresh. Anything new that can be used in the house gets a line here.
const CHAPTERS = {
  route: async k => {
    const { createRoute, STRETCHES } = await import('/__tools/route.js'), go = createRoute(k.w); k.w.live(true); let n = 0;
    for (const name in STRETCHES) { while (go(name)) if (++n % 90 === 0) k.stop(`${name} ${n}`, { picture: n % 180 === 0, page: n % 360 === 0 }); } go.end(); if (go.lost.length) k.stop('lost at ' + JSON.stringify(go.lost));
  },
  people: async k => {
    const { w } = k;
    for (const id of ['wander', 'lotus', 'daisy', 'metachan', 'lumo']) {
      await w.cast.play(id); k.put(8.1, 0, 9.3, Math.PI / 2); k.run(40); k.stop(id + ' stands', { picture: true, page: true, parts: true });
      let end = k.go(0.2, -1); k.run(45); k.stop(id + ' walks'); end(); end = k.go(0.3, 1, true); k.run(30); k.stop(id + ' runs', { picture: true }); end(); k.run(40);
      for (const what of ['crouch', 'prone', 'jump']) { if (what === 'jump') w.player.moves.jump(); else w.player.moves.take(what); k.run(what === 'jump' ? 18 : 60); k.stop(`${id}: ${what}`, { picture: true }); w.player.moves.reset(); k.run(60); }
      for (const [x, y, z, f, n] of [[9.0, 0, 6.9, Math.PI, 'sofa'], [16.0, 3, 9.4, Math.PI, 'bed'], [2.8, 0, 10.3, Math.PI, 'reading']]) { k.put(x, y, z, f); k.run(4); const s = w.rest.near; if (s) w.rest.sit(s); k.run(100); k.stop(`${id} on the ${n}: ${s?.zh}`, { picture: true, page: true }); w.rest.stand(); k.run(100); }
      k.put(8.1, 0, 9.3, Math.PI / 2); k.run(20); for (const g of ['wave', 'nod', 'laugh', 'stretch', 'think', 'read', 'drink', 'warm']) { w.life.gesture(g); k.run(50); k.stop(`${id}: ${g}`, { picture: g === 'wave' || g === 'read' }); w.life.gesture(g); k.run(40); }
    }
  },
  // The four others at home, sitting and standing, up close, in three levels of detail.
  homes: async k => {
    const { w } = k, homes = { wander: w.wander, lotus: w.home, daisy: w.daisy, metachan: w.metachan }; await w.cast.play('lumo');
    for (const id in homes) for (const sits of [true, false]) {
      const h = homes[id](); h.seat(sits); k.run(240); const p = h.motion.rig.group.position; for (const level of sits ? ['high', 'medium', 'low'] : ['high']) { h.detail(level); const a = h.motion.rig.group.rotation.y; k.put(p.x + 1.3 * Math.sin(a), p.y, p.z + 1.3 * Math.cos(a), a + Math.PI); w.camera.zoom = w.camera.dist = 0; k.run(30); k.stop(`${id} at home, ${sits ? 'sitting' : 'standing'}, ${level}`, { picture: true, parts: true, page: true }); } h.detail('high');
    }
    w.metachan().wings(true); k.run(240); k.stop('wings', { picture: true }); w.metachan().wings(false); k.run(240); k.stop('wings in');
  },
  clothes: async k => {
    const { w } = k, homes = { wander: w.wander, lotus: w.home, daisy: w.daisy, metachan: w.metachan, lumo: w.lumo };
    for (const id in homes) { await w.cast.play(id); k.put(8.1, 0, 9.3, Math.PI / 2); for (const what of ['yukata', 'coat', 'uniform', 'gown', 'hoodie']) { await homes[id]().wear(what); k.run(40); k.stop(`${id} in ${what}`, { picture: true, parts: true }); } }
    k.stop('kept', { page: true });
  },
  // Wet up to the chest, and snowed on.
  weather: async k => {
    const { w } = k;
    for (const id of ['wander', 'lotus', 'daisy', 'metachan', 'lumo']) { await w.cast.play(id); k.put(8.1, 0, 9.3, Math.PI / 2); k.run(60); w.camera.dist = 1.6; const s = w.crew.by(id).figure.finish.soaked.value; for (const [name, v] of [['wet', [1, 1.1, 0.4, 0]], ['snowed on', [0, 0, 0.2, 0.9]]]) { s.set(...v); k.stop(`${id} ${name}`, { picture: true }); } s.set(0, 0, 0, 0); }
  },
  maker: async k => {
    const { w } = k, still = () => k.wait(() => !w.maker.busy);
    for (const id of ['wander', 'lotus', 'daisy', 'metachan']) {
      await w.cast.play(id); k.put(8.1, 0, 9.3, Math.PI / 2); for (const change of [{ cm: 150 }, { base: 'b', skin: '#a38073' }, { hair: 'twin', dye: '#7a5a8c', face: 'lotus', eyes: 'round' }]) { w.maker.change(change); await still(); k.run(60); k.stop(`${id} ${JSON.stringify(change)}`, { picture: true, parts: true, page: true }); }
      w.rest.sit(w.rest.near); k.run(100); k.stop(id + ' changed, sitting', { picture: true });
    }
  },
  rooms: async k => {
    const { w } = k; for (const r of w.rooms) for (const { id } of r.set.styles) { await w.changeRoom(r, id); const { at: [x, y, z], facing } = r.set.DOORWAY; k.put(x, y, z, facing); k.run(150); k.stop(`${r.id}: ${id}`, { picture: true, page: true }); }
    for (const time of ['morning', 'noon', 'night']) { await w.sky.choose({ time }); k.put(9, 0, 10.6, Math.PI); k.run(300); k.stop(time, { picture: true }); }
  },
  things: async k => {
    const { w } = k, use = async (name, x, y, z, f) => { k.put(x, y, z, f); k.run(30); k.stop(name, { picture: true, page: true }); w.useThing(); await new Promise(q => setTimeout(q, 700)); k.run(200); k.stop(name + ', used', { picture: true, page: true }); if (w.menu.isOpen) w.menu.open(false); };
    await w.lamps.load(); await use('fridge', 12.6, 0, 1.4, Math.PI); await use('closet', 13.2, 3, 6.4, -Math.PI / 2); await use('lamp', 7.7, 0, 5.4, 0); await use('bath', 3.2, 3, 4.6, -Math.PI / 2); await use('bath of Wander', 16, 3, 6.6, Math.PI / 2);
    await w.changeRoom(w.rooms.find(r => r.id === 'game'), 'lounge'); await use('television', 4.4, 0, 2.4, -Math.PI / 2); await use('television again', 4.4, 0, 2.4, -Math.PI / 2);
    for (let x = 0.6; x < 18; x += 1.1) for (const y of [0, 3]) for (let z = 0.6; z < 12; z += 1.1) { k.put(x, w.player.floorAt(x, z, y + 0.05), z, 0); w.step(1 / 30); const a = w.point.now?.id ?? '', b = document.getElementById('use'); k.stops.push({ name: `at ${x.toFixed(1)} ${y} ${z.toFixed(1)}`, words: [b?.hidden === false ? b.textContent : '', a, w.rest.near?.zh ?? ''] }); }
  },
  menu: async k => {
    const { w } = k; w.live(true); for (const who of ['wander', 'lumo', 'lotus']) { await w.cast.play(who); w.menu.open(true); for (const b of [...document.querySelectorAll('#menu .page')].filter(b => !['page-choices', 'page-found'].includes(b.id))) { w.menu.show(b.id.slice(5)); k.run(5); k.stop(`${who}, page ${b.id}`, { page: true }); } w.menu.open(false); }
  },
  // Everybody by themselves for a quarter of an hour, and what you do with them.
  life: async k => {
    const { w } = k; k.put(8.6, 0, 8.4, 0); w.live(true); for (const id of ['wander', 'lotus', 'daisy', 'metachan']) w.life.habits.choose(id, 'lively'); for (let i = 0; i < 180; i++) { k.run(150, 1 / 30); k.stop(`after ${i * 5} s`, { page: i % 20 === 0 }); }
    k.put(9.2, 0, 7.0, Math.PI); k.run(60); for (const what of ['wave', 'chat', 'chat', 'hug', 'along', 'hand']) { w.life[what](); k.run(200, 1 / 30); k.stop(what, { picture: true, page: true }); } const end = k.go(0, 1); k.run(200); end(); k.stop('hand in hand', { picture: true, page: true });
  },
};

// ---- outside
const folder = what => { if (fs.existsSync(what)) return path.resolve(what); const to = fs.mkdtempSync(path.join(os.tmpdir(), 'house-')); execFileSync('bash', ['-c', 'git -C "$1" archive "$2" | tar x -C "$3"', '-', HERE, what, to]); return to; };
const serve = root => new Promise(k => { const s = http.createServer((q, a) => { const u = decodeURIComponent(q.url.split('?')[0]), f = u.startsWith('/__tools/') ? path.join(__dirname, u.slice(9)) : path.join(root, u); fs.readFile(f, (e, d) => { if (!e && u.includes('/vendor/three/three.')) d = d.toString().replaceAll('Math.random()', '__names()'); a.writeHead(e ? 404 : 200, { 'content-type': T[path.extname(u)] || 'application/octet-stream' }); a.end(d); }); }).listen(0, () => k(s)); });
async function record(browser, port, chapter) {
  const c = await browser.newContext({ viewport: { width: 480, height: 320 }, reducedMotion: 'reduce' }), p = await c.newPage(), wrong = [];
  p.on('pageerror', e => wrong.push(e.stack)); p.on('console', m => { if (m.type() === 'warning' && /late|stay|keeps|Not everything/.test(m.text())) wrong.push(m.text()); }); p.on('response', r => { if (r.status() >= 400 && !/favicon/.test(r.url())) wrong.push(r.status() + ' ' + r.url().replace(/^.*?\d\//, '')); });
  // While the house opens, things come in any order, so chance stands still. The names three.js gives its objects have a row of their own.
  await p.addInitScript(() => { let n = 1; window.__names = () => (n = n * 16807 % 2147483647) / 2147483647; Math.random = () => 0.5; }); await p.goto(`http://localhost:${port}/index.html?still&lang=zh-Hant`); await p.waitForFunction('window.wonderland', null, { timeout: 180000 });
  await p.evaluate(() => Promise.all(['homeReady', 'daisyReady', 'metachanReady', 'wanderReady', 'lumoReady', 'guestsReady'].map(k => window.wonderland[k])).then(() => {})); await p.evaluate(() => Promise.all(window.wonderland.wardrobe.dressed ?? []).then(() => {}));
  // Fingers, joined shoulders and moving faces come after that, one by one. Both houses start once nothing has been added to anybody for four seconds.
  await p.evaluate(async () => { const count = () => JSON.stringify(window.wonderland.cast.list().map(({ id, body }) => { let bones = 0, lists = 0, corners = 0; body?.traverse(o => { bones += !!o.isBone; if (o.isMesh) { lists += Object.keys(o.geometry.attributes).length; corners += o.geometry.index?.count ?? 0; } }); return [id, bones, lists, corners]; })); let was = '', quiet = 0; while (quiet < 8) { await new Promise(k => setTimeout(k, 500)); const now = count(); quiet = now === was ? quiet + 1 : 0; was = now; } });
  try { await p.evaluate(`(async () => { (await import('/__tools/route.js')).lucky(); const k = window.__k = (${tools})(); await (${CHAPTERS[chapter]})(k); })()`); } catch (e) { wrong.push(String(e.stack ?? e)); }
  const n = await p.evaluate(() => window.__k?.stops.length ?? 0), stops = []; for (let i = 0; i < n; i += 10) stops.push(...await p.evaluate(i => window.__k.stops.slice(i, i + 10), i)); await c.close(); return { stops, wrong };
}
async function unlike(page, a, b) {                                    // how many points of two pictures differ
  if (a === b) return 0; return page.evaluate(async ([a, b, most]) => { const read = async u => { const i = await createImageBitmap(await (await fetch(u)).blob()), c = new OffscreenCanvas(i.width, i.height).getContext('2d'); c.drawImage(i, 0, 0); return c.getImageData(0, 0, i.width, i.height).data; }, [p, q] = await Promise.all([read(a), read(b)]); if (p.length !== q.length) return -1; let n = 0; for (let i = 0; i < p.length; i += 4) if (Math.max(Math.abs(p[i] - q[i]), Math.abs(p[i + 1] - q[i + 1]), Math.abs(p[i + 2] - q[i + 2])) > most) n++; return n; }, [a, b, CLOSE]);
}
const off = (a = {}, b = {}) => { let most = 0, where = ''; for (const n of new Set([...Object.keys(a), ...Object.keys(b)])) { if (!a[n] || !b[n]) return [Infinity, n + ' is missing']; a[n].forEach((v, i) => { const d = Math.abs(v - b[n][i]); if (!(d <= most)) { most = d; where = n; } }); } return [most, where]; };
const list = (a = [], b = []) => { const A = new Set(a), B = new Set(b); return [...a.filter(v => !B.has(v)).map(v => '- ' + v), ...b.filter(v => !A.has(v)).map(v => '+ ' + v)].slice(0, 6); };

(async () => {
  const args = process.argv.slice(2).filter(a => !a.startsWith('--')), out = process.argv.find(a => a.startsWith('--out='))?.slice(6) ?? path.join(os.tmpdir(), 'same'), [before, after = HERE, some] = args; if (!before) { console.log('node tools/same.cjs <before> [after] [chapter,..]   chapters: ' + Object.keys(CHAPTERS)); process.exit(1); }
  const quiet = process.argv.includes('--no-words'), names = some ? some.split(',') : Object.keys(CHAPTERS), servers = await Promise.all([before, after].map(w => serve(folder(w)))), browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] }), page = await browser.newPage(); let bad = 0; const queue = [...names];
  const one = async () => { for (let name; (name = queue.shift());) {
    const start = Date.now(), [a, b] = await Promise.all(servers.map(s => record(browser, s.address().port, name))), said = []; for (const e of b.wrong) if (!a.wrong.includes(e)) said.push('error after: ' + e); for (const e of a.wrong) said.push('error before: ' + e.split('\n').slice(0, 3).join(' '));
    if (a.stops.length !== b.stops.length) said.push(`${a.stops.length} stops before, ${b.stops.length} after`);
    for (let i = 0; i < Math.min(a.stops.length, b.stops.length); i++) {
      if (quiet) a.stops[i].words = b.stops[i].words = undefined;
      const p = a.stops[i], q = b.stops[i], say = t => said.push(`${p.name}: ${t}`); if (p.name !== q.name) say('became ' + q.name); if (!p.you) { if (JSON.stringify(p.words) !== JSON.stringify(q.words)) say(`${p.words} became ${q.words}`); continue; }
      const you = Math.max(...p.you.map((v, j) => Math.abs(v - q.you[j]))); if (!(you <= FAR)) say(`you are off by ${you}`); for (const id of new Set([...Object.keys(p.bones), ...Object.keys(q.bones)])) { const [d, n] = off(p.bones[id], q.bones[id]); if (d > FAR) say(`${id} is off by ${d} (${n})`); if (p.parts) for (const l of list(p.parts[id], q.parts?.[id])) say(`${id} ${l}`); }
      if (p.shown.join() !== q.shown.join()) say(`seen: ${p.shown} became ${q.shown}`); for (const l of list(p.words, q.words)) say(l); if (p.words && JSON.stringify(p.words) !== JSON.stringify(q.words) && !list(p.words, q.words).length) say('the words are in another order');
      if (p.kept && JSON.stringify(p.kept) !== JSON.stringify(q.kept)) for (const key of new Set([...Object.keys(p.kept), ...Object.keys(q.kept)])) if (p.kept[key] !== q.kept[key]) say(`remembers ${key}: ${p.kept[key]} became ${q.kept[key]}`);
      if (p.cost && p.cost.join() !== q.cost.join()) say(`draws ${p.cost.join(' things, ')} triangles, now ${q.cost.join(', ')}`);
      if (p.picture) { const n = await unlike(page, p.picture, q.picture); if (n) { say(`${n} points of the picture differ`); fs.mkdirSync(out, { recursive: true }); for (const [s, v] of [['before', p], ['after', q]]) fs.writeFileSync(path.join(out, `${name}-${i}-${s}.png`), Buffer.from(v.picture.split(',')[1], 'base64')); } }
    }
    bad += said.length; console.log(`${said.length ? 'DIFFERENT' : 'the same'}  ${name}: ${a.stops.length} stops, ${a.stops.filter(s => s.picture).length} pictures, ${Math.round((Date.now() - start) / 1000)} s`); for (const s of said.slice(0, 25)) console.log('   ' + s); if (said.length > 25) console.log(`   and ${said.length - 25} more`);
  } };
  await Promise.all([one(), one()]); await browser.close(); for (const s of servers) s.close(); if (bad) { console.log('pictures that differ: ' + out); process.exitCode = 1; }
})();
