// node tools/replay.cjs <picture from the 這裏怪怪的 button> [folder, else beside the picture] [--root=<other checkout>] : stands in the same place again.
// Writes now.png (the same view, drawn by this version), beside.png (the picture that was sent on the left, now on the right) and state.json (everything the picture held).
// --root draws it with another version, such as a worktree of the one it was made with. --keep=<seconds> lets the house go on for so long first, to see what the fault does when they move.
const { chromium } = require('playwright'), http = require('http'), fs = require('fs'), path = require('path');
const T = { '.js': 'text/javascript', '.html': 'text/html', '.json': 'application/json', '.webp': 'image/webp', '.svg': 'image/svg+xml' };
(async () => {
  const args = process.argv.slice(2), opt = n => args.find(a => a.startsWith(`--${n}=`))?.split('=').slice(1).join('='), [file, folder] = args.filter(a => !a.startsWith('--')); if (!file) { console.log('node tools/replay.cjs <picture> [folder] [--root=...] [--keep=seconds]'); process.exit(1); }
  const out = folder ?? path.join(path.dirname(file), path.basename(file, path.extname(file))), root = path.resolve(opt('root') ?? path.join(__dirname, '..')); fs.mkdirSync(out, { recursive: true });
  const s = http.createServer((q, a) => { const u = decodeURIComponent(q.url.split('?')[0]); if (u === '/blank') { a.writeHead(200, { 'content-type': 'text/html' }); return a.end('<!DOCTYPE html>'); } const f = u === '/sent' ? file : path.join(root, u); fs.readFile(f, (e, d) => { a.writeHead(e ? 404 : 200, { 'content-type': T[path.extname(u)] || 'application/octet-stream' }); a.end(d); }); }).listen(0, '127.0.0.1');
  await new Promise(k => s.once('listening', k)); const at = `http://127.0.0.1:${s.address().port}`, b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] }); let bad = 0;
  try {
    const reader = await b.newPage(); await reader.goto(at + '/blank');
    const now = await reader.evaluate(async () => {
      const { read, open } = await import('/src/odd.js'), p = await createImageBitmap(await (await fetch('/sent')).blob()), c = new OffscreenCanvas(p.width, p.height), g = c.getContext('2d'); g.drawImage(p, 0, 0); const bytes = read(g.getImageData(0, 0, p.width, p.height)); if (!bytes) return null;
      const { say, parts } = await open(bytes); return { say, parts: parts.map(a => [...a]) };
    }).catch(e => { throw e; });
    if (!now) throw new Error('No cells to read along the lower edge: is it the whole picture, not cut and not turned?');
    const { say } = now, [width, height] = say.size; fs.writeFileSync(path.join(out, 'state.json'), JSON.stringify(say, null, 1)); await reader.close();
    const c = await b.newContext({ viewport: { width, height } }); await c.addInitScript(kept => { for (const k in kept) localStorage.setItem('wonderland:' + k, kept[k]); }, say.kept);
    const p = await c.newPage(); p.on('pageerror', e => { bad = 1; console.log('ERR', e.message); }); await p.goto(`${at}/index.html?still&who=${encodeURIComponent(say.who)}`); await p.waitForFunction('window.wonderland', null, { timeout: 180000 });
    const wrong = await p.evaluate(async ({ say, parts, keep }) => {
      const w = wonderland, { put, ready } = await import('/src/odd.js'); await Promise.all([...w.crew.list.map(o => o.ready), ...w.wardrobe.dressed].map(q => Promise.resolve(q).catch(() => {}))); w.quality.choose('high'); await ready?.(w, say);      // versions before the fingers have no ready
      const wrong = put(w, { say, parts: parts.map(a => Uint8Array.from(a)) }); if (keep) for (let i = 0; i < keep * 30; i++) w.step(1 / 30); w.draw(); window.shot = w.renderer.domElement.toDataURL('image/png'); if (w.cast.who !== say.who) wrong.push(`${say.who} can't be played here (an uploaded model?)`); return wrong;
    }, { ...now, keep: +(opt('keep') ?? 0) });
    const png = Buffer.from((await p.evaluate('shot')).split(',')[1], 'base64'); fs.writeFileSync(path.join(out, 'now.png'), png);
    const pair = await c.newPage(); await pair.setViewportSize({ width: 1600, height: 800 }); await pair.goto(at + '/blank'); await pair.setContent(`<body style="margin:0;display:flex;gap:8px;align-items:start"><img style="width:796px;max-height:800px;object-fit:contain" src="data:image/jpeg;base64,${fs.readFileSync(file).toString('base64')}"><img style="width:796px;max-height:800px;object-fit:contain" src="data:image/png;base64,${png.toString('base64')}">`); await pair.waitForTimeout(300); await pair.screenshot({ path: path.join(out, 'beside.png') });
    console.log(`${say.at}, ${say.who} in ${say.room}, ${say.people.length} in the picture: ${say.people.join(', ')}. Pictures in ${out}`); for (const w of [...wrong, ...(say.left ?? []).map(k => k + ' was too large to come along')]) console.log('NOT THE SAME:', w);
  } catch (e) { bad = 1; console.log('ERR', e.message.split('\n')[0]); }
  await b.close(); s.close(); process.exit(bad);
})();
