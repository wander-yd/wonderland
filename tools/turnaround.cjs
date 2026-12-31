// node tools/turnaround.cjs <folder> <model.json>[,<clothes.json>...] [--hide=hair,braid] [--arm=degrees] [--legs=degrees] [--tall=metres] [--low=metres] [--cut=metres] [--turn=degrees] [--pose=file.json]
// Front, side and back of a model without perspective, to lay beside its sheet: flat.png (black on white, to measure), look.png (as it is drawn)
// and clay.png (grey, without paint or ink, turned by 0, 45, 90, 135 and 180 degrees: here a flat face shows).
// depth.png tells how far away each point is, 4 m in 65025 steps; inner_lines.py finds the line of the jaw in it, which no outline has.
// The head alone, larger: --low=1.3 --tall=0.35 shows from 1.3 m up. Then below-1, -2 and -3.png are made too: the chin from 25, 50 (half turned) and 80 degrees below, cut off at the neck (--cut=metres to choose where).
// The side view faces the left of the picture; for a sheet that faces right give --mirror side to proportions.py. The model files may lie anywhere on this computer.
// --turn turns the whole figure to its right, for a picture that shows it half turned: all windows move by it.
// --arm and --legs turn the limbs outwards to the angle they have on the sheet.
// --pose stands the figure like a posed drawing, to lay over it: a list of steps, from the hips outwards. x is to their left, y up, z forward.
//   [["hips", "move", [0.03, 0, 0]], ["spine", "turn", [0, 0, 5]], ["upperArmR", "aim", "lowerArmR", [-0.25, -0.9, 0.3]]]
//   move: metres. turn: degrees about x, y and z. aim: which way the next joint lies from this one.
const { chromium } = require('playwright'), http = require('http'), fs = require('fs'), path = require('path');
const T = { '.js': 'text/javascript', '.html': 'text/html', '.json': 'application/json', '.webp': 'image/webp', '.png': 'image/png' };
const png = url => Buffer.from(url.split(',')[1], 'base64');
(async () => {
  const args = process.argv.slice(2), opt = n => args.find(a => a.startsWith(`--${n}=`))?.split('=')[1], [out, list] = args.filter(a => !a.startsWith('--')); if (!list) { console.log('node tools/turnaround.cjs <folder> <model.json>[,<clothes.json>...] [--hide=...] [--arm=..] [--legs=..] [--tall=..] [--low=..] [--turn=..] [--pose=..]'); process.exit(1); }
  const files = list.split(',').map(f => path.resolve(f)), root = path.join(__dirname, '..'), w = 900, h = 1600, tall = +(opt('tall') ?? 1.85), low = +(opt('low') ?? 0), turn = +(opt('turn') ?? 0), rad = n => +(opt(n) ?? 0) * Math.PI / 180; fs.mkdirSync(out, { recursive: true });
  // /model/<n>/ is the folder of the n-th file: its pictures lie beside it or one folder up.
  const s = http.createServer((q, a) => { const u = decodeURIComponent(q.url.split('?')[0]), m = u.match(/^\/model\/(\d+)\/([^/]+)$/), dir = m && files[m[1]] && path.dirname(files[m[1]]), f = dir ? [dir, path.dirname(dir)].map(d => path.join(d, m[2])).find(x => fs.existsSync(x)) ?? path.join(dir, m[2]) : path.join(root, u); fs.readFile(f, (e, d) => { a.writeHead(e ? 404 : 200, { 'content-type': T[path.extname(u)] || 'application/octet-stream' }); a.end(d); }); }).listen(0, '127.0.0.1'); await new Promise(go => s.once('listening', go));
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] }); let bad = 0;
  try {
    const p = await b.newPage(); p.on('pageerror', e => { bad = 1; console.log('ERR', e.message); });
    await p.goto(`http://127.0.0.1:${s.address().port}/tools/turnaround.html`); await p.waitForFunction('window.ready'); await p.evaluate(([f, a, l, o]) => load(f, a, l, o), [files.map((f, i) => `/model/${i}/${path.basename(f)}`), rad('arm'), rad('legs'), opt('pose') ? JSON.parse(fs.readFileSync(opt('pose'), 'utf8')) : []]);
    const hide = opt('hide')?.split(',') ?? []; if (tall <= 0.8) for (const [i, yaws, up] of [[1, [0], 25], [2, [45], 50], [3, [0], 80]]) fs.writeFileSync(path.join(out, `below-${i}.png`), png((await p.evaluate(o => shot(o), { hide, kind: 'clay', yaws, up, cut: +(opt('cut') ?? low + tall * 0.35), w, h, tall, low })).url));
    for (const name of ['flat', 'look', 'clay', 'depth']) { const { url, names } = await p.evaluate(o => shot(o), { hide, kind: name, yaws: (name === 'clay' ? [0, 45, 90, 135, 180] : [0, 90, 180]).map(y => y + turn), w, h, tall, low }); fs.writeFileSync(path.join(out, name + '.png'), png(url)); if (name === 'flat') { console.log('parts, top and bottom row:', (await p.evaluate(([h, t, l]) => rows(h, t, l), [h, tall, low])).join(', ')); const no = hide.filter(n => !names.includes(n)); if (no.length) { console.log('ERR no such part:', no.join(' ')); bad = 1; } } }
    console.log(`flat.png, look.png, clay.png and depth.png in ${out}: front 0,0,${w},${h}  side ${w},0,${2 * w},${h}  back ${2 * w},0,${3 * w},${h}`);
  } catch (e) { bad = 1; console.log('ERR', e.message.split('\n')[0]); }
  await b.close(); s.close(); process.exit(bad);
})();
