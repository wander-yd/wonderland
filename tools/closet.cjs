// node tools/closet.cjs <folder> [who] [outfit] ... : pictures of the characters in their outfits, standing, walking and sitting.
const { chromium } = require('playwright'), http = require('http'), fs = require('fs'), path = require('path');
const T = { '.js': 'text/javascript', '.html': 'text/html', '.json': 'application/json', '.webp': 'image/webp', '.png': 'image/png' };
const VIEWS = { all: [{ yaw: 0 }, { yaw: 35 }, { yaw: 90 }, { yaw: 180 }, { yaw: 25, pose: 'walk' }, { yaw: 90, pose: 'walk' }, { yaw: 0, pose: 'sit', y: 0.65, tall: 1.7 }, { yaw: 40, pose: 'sit', y: 0.65, tall: 1.7 }, { yaw: 90, pose: 'sit', y: 0.65, tall: 1.7 }, { yaw: 180, pose: 'sit', y: 0.65, tall: 1.7 }],
  close: [{ yaw: 15, y: 1.2, tall: 0.8 }, { yaw: 60, y: 1.2, tall: 0.8 }, { yaw: 180, y: 1.2, tall: 0.8 }, { yaw: 15, y: 0.6, tall: 0.8 }, { yaw: 20, y: 0.18, tall: 0.6 }],
  one: [{ yaw: 20 }], kneel: [{ yaw: 0, pose: 'kneel', y: 0.5, tall: 1.4 }, { yaw: 40, pose: 'kneel', y: 0.5, tall: 1.4 }, { yaw: 90, pose: 'kneel', y: 0.5, tall: 1.4 }, { yaw: 180, pose: 'kneel', y: 0.5, tall: 1.4 }, { yaw: 40, pose: 'half', y: 0.8 }] };
(async () => {
  const [out, ...jobs] = process.argv.slice(2); fs.mkdirSync(out, { recursive: true });
  const s = http.createServer((q, a) => fs.readFile(path.join(__dirname, '..', q.url.split('?')[0]), (e, d) => { a.writeHead(e ? 404 : 200, { 'content-type': T[path.extname(q.url.split('?')[0])] || 'application/octet-stream' }); a.end(d); })).listen(0);
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] }), p = await b.newPage(); p.on('pageerror', e => console.log('ERR', e.message)); p.on('console', m => m.type() === 'error' && console.log(m.text()));
  await p.goto(`http://localhost:${s.address().port}/tools/closet.html`); await p.waitForFunction('window.ready');
  for (const j of jobs) { const [who, outfit = '', set = 'all'] = j.split(':'), r = await p.evaluate(o => sheet(o), { who, outfit, views: VIEWS[set] }); const url = await p.evaluate(() => document.getElementById('c').toDataURL('image/jpeg', 0.92)); fs.writeFileSync(path.join(out, `${who}-${outfit || 'default'}-${set}.jpg`), Buffer.from(url.split(',')[1], 'base64')); console.log(j, JSON.stringify(r)); }
  await b.close(); s.close();
})();
