// node tools/cutting.cjs [who,..] [carrot,mushroom] : the hands of whoever cuts, measured in the browser on every stroke of a whole vegetable, both ways of cutting.
// The blade stays clear of the other hand, no finger goes into the board or far into the vegetable, both wrists get to where they should be. Prints the numbers; fails past LIMITS.
const { chromium } = require('playwright'), http = require('http'), fs = require('fs'), path = require('path'), assert = require('assert');
// 可以改：最多最少多少公釐。blade 左手離刀最近，board 手陷進砧板最深，food 手指陷進菜裏最深，miss 手腕離該在的地方最遠。
const LIMITS = { blade: 15, board: 3, food: 8, miss: 15 };
(async () => {
  const [whos = 'wander,lotus,daisy,metachan', kinds = 'carrot,mushroom'] = process.argv.slice(2), root = path.join(__dirname, '..'), T = { '.js': 'text/javascript', '.html': 'text/html', '.json': 'application/json', '.webp': 'image/webp', '.svg': 'image/svg+xml' };
  const s = http.createServer((q, a) => fs.readFile(path.join(root, q.url.split('?')[0]), (e, d) => { a.writeHead(e ? 404 : 200, { 'content-type': T[path.extname(q.url.split('?')[0])] || 'application/octet-stream' }); a.end(d); })).listen(0);
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox'] }), bad = [];
  await Promise.all(whos.split(',').map(async who => {
    const p = await b.newPage({ viewport: { width: 200, height: 120 } }); p.on('pageerror', e => bad.push(`${who}: ${e.message}`)); await p.goto(`http://localhost:${s.address().port}/index.html?still&time=day&who=${who}`); await p.waitForFunction('window.wonderland', null, { timeout: 90000 }); await p.evaluate(async w => { await (wonderland.crew.by(w)?.ready ?? wonderland.cast.play(w)); }, who);
    for (const kind of kinds.split(',')) {
      const q = await p.evaluate(async kind => {
        const w = wonderland, THREE = await import('three'), { fingersOf } = await import('./src/live/fingers.js'), { actsOf } = await import('./src/life/acts.js'), { BOARD } = await import('./src/cutting/look.js'), { cutting, work, player, camera } = w, m = w.cast.now.here.motion, run = n => { for (let i = 0; i < n; i++) w.step(1 / 60); };
        for (let i = 0; !fingersOf(m) && i < 300; i++) await new Promise(r => setTimeout(r, 30)); Object.assign(player, { x: 16.7, z: 1.3, y: 0, facing: Math.PI / 2 }); run(5); if (!work.begin(kind)) throw new Error('cannot begin'); run(170); if (!cutting.ready) throw new Error('not ready');
        // the points of the left hand
        const list = []; m.rig.group.traverse(o => { if (!o.isSkinnedMesh || !['skin', 'body', 'hands'].includes(o.name)) return; const P = o.geometry.attributes.position, J = o.geometry.attributes.skinIndex, W = o.geometry.attributes.skinWeight, ok = new Set(); m.rig.bones.handL.traverse(b => ok.add(o.skeleton.bones.indexOf(b))); for (let i = 0; i < P.count; i++) { let s = 0; for (let x = 0; x < 4; x++) if (ok.has(J.getComponent(i, x))) s += W.getComponent(i, x); if (s > 0.6) list.push([o, i]); } });
        const v = new THREE.Vector3(), a = new THREE.Vector3(), out = { blade: 99, board: 0, food: 0, miss: 0, touch: [], at: {} }, note = (k, x, more) => { if (more ? x > out[k] : x < out[k]) { out[k] = x; out.at[k] = [cutting.cut.made, +cutting.cut.q.toFixed(2)]; } };
        function look() {
          const { cut, table } = cutting; m.rig.group.updateMatrixWorld(true); out.palm = fingersOf(m).sides.R.joints[6].length() * m.rig.group.scale.x; const link = actsOf(m).link; if (!link?.L || !link?.R) return; for (const e of ['L', 'R']) note('miss', m.rig.bones['hand' + e].getWorldPosition(a).distanceTo(link[e].to) * 1000, true); const knife = table.tool.matrixWorld.clone().invert(), work = table.work.matrixWorld.clone().invert(), veg = cut.vegs[cut.veg], cache = new Map(); let near = 99; for (const o of new Set(list.map(l => l[0]))) o.skeleton.update();
          const outline = x => { const k = Math.round(x * 500); if (!cache.has(k)) cache.set(k, veg.outline(k / 500, 40)); return cache.get(k); };
          for (const [o, i] of list) {
            o.getVertexPosition(i, v); o.localToWorld(v); a.copy(v).applyMatrix4(knife); note('blade', Math.hypot(Math.max(0, Math.abs(a.x) - 0.0012), Math.max(0, Math.abs(a.y - 0.025) - 0.021), Math.max(0, Math.abs(a.z + 0.003) - 0.101)) * 1000);
            a.copy(v).applyMatrix4(work); { const on = table.group.worldToLocal(v.clone()); if (Math.abs(on.x) < BOARD.w / 2 && Math.abs(on.z) < BOARD.d / 2) note('board', -a.y * 1000, true); } if (a.x < veg.a + 0.002 || a.x > cut.end - 0.002) continue; const f = outline(a.x), cy = veg.middle(a.x), cz = veg.across?.() ?? 0, t = (Math.atan2(a.z - cz, a.y - cy) / Math.PI / 2 + 1) % 1 * 40, k = Math.floor(t) % 40, R = Math.hypot(f[k * 2] - cy, f[k * 2 + 1] - cz), d = R - Math.hypot(a.y - cy, a.z - cz); near = Math.min(near, -d * 1000); note('food', d * 1000, true);
          } out.touch.push(+Math.max(-9, near).toFixed(0));
        }
        look(); let n = 0; while (!cutting.over && n++ < 40) { work.tap(); for (let i = 0; i < 6; i++) { run(4); look(); } } run(90); out.cuts = cutting.cut.made; out.idle = cutting.idle; work.end(true); run(5); out.touch = out.touch.filter((_, i) => i % 6 === 0).join(' '); return out;
      }, kind).catch(e => ({ fail: e.message.slice(0, 600) }));
      if (q.fail) { bad.push(`${who} ${kind}: ${q.fail}`); continue; }
      console.log(`${who} ${kind}: ${q.cuts} cuts, palm ${q.palm.toFixed(3)}; hand to blade ${q.blade.toFixed(1)} mm (${q.at.blade}), into the board ${q.board.toFixed(1)} (${q.at.board}), into the food ${q.food.toFixed(1)} (${q.at.food}), wrist off ${q.miss.toFixed(1)} (${q.at.miss}); nearest skin to the food, stroke by stroke: ${q.touch}`);
      if (!q.idle) bad.push(`${who} ${kind}: the knife is not down in the end`); if (q.blade < LIMITS.blade) bad.push(`${who} ${kind}: ${q.blade.toFixed(1)} mm to the blade`); for (const k of ['board', 'food', 'miss']) if (q[k] > LIMITS[k]) bad.push(`${who} ${kind}: ${k} ${q[k].toFixed(1)} mm`);
    } await p.close();
  }));
  await b.close(); s.close(); assert.deepEqual(bad, []); console.log('cutting: all right');
})().catch(e => { console.error(e.message); process.exit(1); });
