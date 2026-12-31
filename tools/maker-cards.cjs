// node tools/maker-cards.cjs : the small pictures of the character creator, src/maker/pictures/<what>-<id>.webp. Run it again after a change to a head or a base.
const { chromium } = require('playwright'), http = require('http'), fs = require('fs'), path = require('path'), { execFileSync } = require('child_process'), os = require('os');
const T = { '.js': 'text/javascript', '.html': 'text/html', '.json': 'application/json', '.webp': 'image/webp' }, home = path.join(__dirname, '..'), out = fs.mkdtempSync(path.join(os.tmpdir(), 'maker-'));
const Y = { wander: 1.56, lotus: 1.44, daisy: 1.49, metachan: 1.62, coco: 1.47 }, own = ['wander', 'lotus', 'daisy', 'metachan', 'coco'], jobs = [];
for (const id of own) jobs.push([`hair-${id}`, id, {}, { yaw: 28, y: Y[id] - (id === 'metachan' ? 0.25 : ['lotus', 'coco'].includes(id) ? 0.14 : 0.03), tall: id === 'metachan' ? 1 : ['lotus', 'coco'].includes(id) ? 0.75 : 0.5 }]);
for (const id of ['shino', 'twin', 'cat', 'short', 'duo', 'curls', 'quiff', 'waves']) jobs.push([`hair-${id}`, 'lotus', { hair: id }, { yaw: 28, y: Y.lotus + ({ twin: -0.08, cat: -0.08, shino: -0.1, waves: -0.04, curls: 0.02 }[id] ?? 0), tall: { twin: 0.62, cat: 0.62, shino: 0.66, waves: 0.54 }[id] ?? 0.46 }]);
for (const id of [...own, 'a', 'b', 'c']) { const who = own.includes(id) ? id : 'lotus', look = own.includes(id) ? {} : { face: id }; jobs.push([`face-${id}`, who, look, { yaw: 18, y: Y[who] + 0.0, tall: 0.34 }]); }
// Eyes and mouths are cut out of their own drawings.
const both = [...own, 'a', 'b', 'c'], layers = { eyes: [...both, 'amber', 'coral', 'blue', 'round', 'droopy', 'fierce', 'heart', 'dot'], mouth: [...both, 'smile', 'sad', 'open', 'grin'] };
for (const id of ['own', 'a', 'b', 'c']) jobs.push([`base-${id}`, id === 'own' ? 'wander' : id, null, { yaw: 0, y: 0.84, tall: 1.8 }]);
(async () => {
  const s = http.createServer((q, a) => fs.readFile(path.join(home, q.url.split('?')[0]), (e, d) => { a.writeHead(e ? 404 : 200, { 'content-type': T[path.extname(q.url.split('?')[0])] || 'application/octet-stream' }); a.end(d); })).listen(0);
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] }), p = await b.newPage(); p.on('pageerror', e => console.log('ERR', e.message)); await p.goto(`http://localhost:${s.address().port}/tools/closet.html`); await p.waitForFunction('window.ready'); await p.evaluate(() => { Math.random = () => 0.6; });          // nobody blinks
  const save = async name => fs.writeFileSync(path.join(out, name + '.png'), Buffer.from((await p.evaluate(() => document.getElementById('c').toDataURL('image/png'))).split(',')[1], 'base64'));
  for (const [name, who, look, view] of jobs) { if (name === 'base-own') continue; await p.evaluate(look ? o => sheet(o) : o => plainBody(o), { who, look, views: [view], w: look ? 360 : 216, h: 360, plain: true }); await save(name); }
  for (const kind of ['eyes', 'mouth']) for (const id of layers[kind]) {
    const url = await p.evaluate(async ({ id, kind }) => {
      const HALF = { wander: 0.0604, lotus: 0.0834, daisy: 0.0699, metachan: 0.062, coco: 0.069, a: 0.0725, b: 0.0901, c: 0.0951 }, { PAINTED } = await import('../src/maker/faces.js'), P = PAINTED[id], img = await createImageBitmap(await (await fetch(`../src/maker/faces/${id}/${kind}.webp`)).blob()), c = document.createElement('canvas'), g = c.getContext('2d'); c.width = c.height = 360; g.fillStyle = '#f3dfd2'; g.fillRect(0, 0, 360, 360);
      g.globalCompositeOperation = 'source-over'; const wide = (P.half ?? HALF[id]) * (kind === 'eyes' ? 1.8 : 0.85), k = 360 / (wide * P.across), ky = 360 / (wide * P.down); g.imageSmoothingQuality = 'high'; g.drawImage(img, 180 - P.mid * k, 180 - (P[kind] - (kind === 'eyes' ? 0.006 * P.down : 0)) * ky, P.w * k, P.h * ky); return c.toDataURL('image/png');
    }, { id, kind }); fs.writeFileSync(path.join(out, `${kind}-${id}.png`), Buffer.from(url.split(',')[1], 'base64'));
  }
  await b.close(); s.close(); fs.mkdirSync(path.join(home, 'src/maker/pictures'), { recursive: true });
  execFileSync('python3', ['-c', `
import sys, glob, os
from PIL import Image, ImageDraw
for f in glob.glob(sys.argv[1] + '/*.png'): Image.open(f).convert('RGB').resize((108, 180) if 'base-' in f else (144, 144), Image.LANCZOS).save(sys.argv[2] + '/' + os.path.basename(f)[:-4] + '.webp', quality=80, method=6)
i = Image.new('RGB', (576, 960), '#e9e1d6'); d = ImageDraw.Draw(i); c = '#8d847b'; d.ellipse((208, 250, 368, 410), outline=c, width=22); d.arc((118, 470, 458, 900), 180, 360, fill=c, width=22); i.resize((108, 180), Image.LANCZOS).save(sys.argv[2] + '/base-own.webp', quality=85)
`, out, path.join(home, 'src/maker/pictures')]); console.log('done');
})();
