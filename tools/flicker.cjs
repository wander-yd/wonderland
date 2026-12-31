// 量描邊會不會閃：把畫面一點一點移動，看線條的明暗跳動多少，每個角色都量。
// node tools/flicker.cjs [who,who] [--out=folder] : do the outlines stay calm when the picture is coarse, as on a phone?
// The picture is shifted by parts of a point, as when you run, and the unrest of the outline is what is left when the rest of the figure is taken away.
// It is compared with lines drawn as thin as they are (trial.off in src/slim.js). It fails when the outline of anybody keeps more than MOST of that unrest.
const { chromium } = require('playwright'), http = require('http'), fs = require('fs'), path = require('path');
const T = { '.js': 'text/javascript', '.mjs': 'text/javascript', '.html': 'text/html', '.json': 'application/json', '.webp': 'image/webp', '.png': 'image/png', '.svg': 'image/svg+xml', '.mp3': 'audio/mpeg' }, HERE = path.join(__dirname, '..'), MOST = 0.75;
const args = process.argv.slice(2), whos = (args.find(a => !a.startsWith('--')) ?? 'wander,lotus,daisy,metachan').split(','), out = args.find(a => a.startsWith('--out='))?.slice(6);      // Lumo's line is wide enough to be left alone
(async () => {
  const server = http.createServer((q, a) => fs.readFile(path.join(HERE, decodeURIComponent(q.url.split('?')[0])), (e, d) => { a.writeHead(e ? 404 : 200, { 'content-type': T[path.extname(q.url.split('?')[0])] ?? 'application/octet-stream' }); a.end(d); }));
  await new Promise(k => server.listen(0, k)); const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] }); let bad = 0;
  const page = await browser.newPage({ viewport: { width: 412, height: 780 } }); page.on('pageerror', e => { bad++; console.log(e.message); }); page.on('console', m => { if (/Shader Error/.test(m.text())) { bad++; console.log(m.text()); } });
  await page.addInitScript(() => { Math.random = () => 0.5; }); await page.goto(`http://localhost:${server.address().port}/index.html?still&lang=zh-Hant`); await page.waitForFunction('window.wonderland', null, { timeout: 120000 });
  await page.evaluate(() => Promise.all(['homeReady', 'daisyReady', 'metachanReady', 'wanderReady', 'lumoReady'].map(k => window.wonderland[k])));
  for (const who of whos) {
    const { plain, slim, shots } = await page.evaluate(async who => {
      const w = window.wonderland, r = w.renderer, lens = w.lens, gl = r.getContext(), { trial } = await import('/src/slim.js'), W = innerWidth, H = innerHeight, box = [120, 330, 180, 270];
      w.quality.choose('custom'); w.quality.set('people', 'medium'); w.quality.set('res', 1); await w.cast.play(who); w.player.moves.reset(); Object.assign(w.player, { x: 9, y: 0, z: 20, facing: 0, vx: 0, vz: 0, vy: 0 }); Object.assign(w.camera, { yaw: Math.PI, pitch: 0.18, zoom: 3.4 });
      w.input.read = () => ({ x: 0, z: 1, run: true, rise: 0 }); for (let i = 0; i < 30; i++) w.step(1 / 30); w.draw();
      const body = w.cast.now.body, scene = body.parent, lines = []; body.traverse(o => { if (/^(ink|hem|underhem)$/.test(o.name) && o.visible) lines.push(o); });
      const unrest = () => {                         // how much each point jumps about its own smooth change
        const f = []; for (let i = 0; i < 10; i++) { lens.setViewOffset(W, H, i * 0.13, i * 0.09, W, H); r.render(scene, lens); const a = new Uint8Array(box[2] * box[3] * 4); gl.readPixels(box[0], H - box[1] - box[3], box[2], box[3], gl.RGBA, gl.UNSIGNED_BYTE, a); f.push(a); } lens.clearViewOffset();
        let sum = 0, n = 0; for (let i = 1; i < 9; i++) for (let k = 1; k < f[0].length; k += 4, n++) sum += (f[i + 1][k] - 2 * f[i][k] + f[i - 1][k]) ** 2; return sum / n;
      }, shot = () => { r.render(scene, lens); return r.domElement.toDataURL(); };
      for (const o of lines) o.visible = false; const none = unrest(); for (const o of lines) o.visible = true;
      trial.off = true; const was = unrest(), a = shot(); trial.off = false; const now = unrest(), b = shot(); return { plain: Math.sqrt(Math.max(0, was - none)), slim: Math.sqrt(Math.max(0, now - none)), shots: [a, b] };
    }, who);
    const ok = plain > 0.5 && slim < plain * MOST; if (!ok) bad++; console.log(`${ok ? 'calm    ' : 'FLICKERS'}  ${who}: ${slim.toFixed(2)}, drawn as thin as they are ${plain.toFixed(2)}`);
    if (out) { fs.mkdirSync(out, { recursive: true }); ['thin', 'slim'].forEach((n, i) => fs.writeFileSync(path.join(out, `${who}-${n}.png`), Buffer.from(shots[i].split(',')[1], 'base64'))); }
  }
  await browser.close(); server.close(); if (bad) process.exitCode = 1;
})();
