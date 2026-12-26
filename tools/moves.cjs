// node tools/moves.cjs <folder> [who,who] [what,what] : pictures of jumping, crouching, lying down and the stairs, in the real house, a strip for each, off the stairs without the house around. what: see FILMS.
const { chromium } = require('playwright'), http = require('http'), fs = require('fs'), path = require('path');
// at: where it starts. keys: [seconds, x, z, run, what is pressed]. side: where it is seen from, off the walker (or a fixed spot with look). shots: seconds.
const HALL = { x: 11, y: -0.12, z: 17.2, facing: -Math.PI / 2 }, every = (a, b, n) => Array.from({ length: n }, (_, i) => a + (b - a) * i / (n - 1));
const FILMS = {
  jump: { at: HALL, keys: [[0.3, 0, 0, 0, 'jump'], [1.2, 0, 0]], side: [0.7, 1, 3.2], high: 1.15, shots: every(0.26, 1.15, 8) },
  leap: { at: { ...HALL, x: 13 }, keys: [[0.7, -1, 0, 1, null], [0.05, -1, 0, 1, 'jump'], [1.2, -1, 0, 1]], side: [0.3, 1, 3.2], high: 1.15, shots: every(0.72, 1.6, 8) },
  crouch: { at: HALL, keys: [[0.2, 0, 0, 0, 'crouch'], [1.6, 0, 0], [2, -1, 0], [0.1, 0, 0, 0, 'crouch'], [0.8, 0, 0]], side: [-1.4, 0.8, 2.7], shots: [0.1, 0.35, 0.6, 1.7, 2.4, 2.65, 2.9, 3.15] },
  prone: { at: HALL, keys: [[0.1, 0, 0, 0, 'prone'], [1.9, 0, 0], [3, -1, 0], [0.2, 0, 0, 0, 'prone'], [1.2, 0, 0]], side: [-1.3, 1, 2.6], shots: [0.25, 0.45, 0.6, 0.8, 1.9, 3.2, 3.9, 4.6, 5.4, 5.6, 5.8, 6.4] },
  front: { at: HALL, keys: [[0.2, 0, 0, 0, 'crouch'], [1.4, 0, 0], [1.2, -1, 0], [0.2, 0, 0, 0, 'prone'], [3, 0, 0]], side: [-2.8, 0.9, 0.4], shots: [0.4, 1.5, 2.1, 2.4, 3.2, 4.5] },
  back: { at: HALL, keys: [[0.2, 0, 0, 0, 'crouch'], [1.4, 0, 0], [1.2, -1, 0], [0.2, 0, 0, 0, 'prone'], [3, 0, 0]], side: [2.6, 1.1, 1.2], shots: [0.4, 1.5, 2.1, 2.4, 3.2, 4.5] },
  up: { at: { x: 11.4, y: 0, z: 5, facing: Math.PI }, keys: [[4, 0, -1]], side: [8.3, 1.9, 3.5], look: [11.4, 1.25, 3.0], shots: every(0.55, 2.2, 10) },
  down: { at: { x: 11.4, y: 1.41, z: 1.7, facing: 0 }, keys: [[4, 0, 1]], side: [8.3, 1.9, 3.5], look: [11.4, 1.25, 3.0], shots: every(0.4, 2.2, 10) },
  runup: { at: { x: 11.4, y: 0, z: 5, facing: Math.PI }, keys: [[4, 0, -1, 1]], side: [8.3, 1.9, 3.5], look: [11.4, 1.25, 3.0], shots: every(0.3, 1.2, 8) },
};
(async () => {
  const T = { '.js': 'text/javascript', '.html': 'text/html', '.json': 'application/json', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.png': 'image/png' }, [out, whos = 'wander', whats = Object.keys(FILMS).join()] = process.argv.slice(2), root = process.env.HOUSE || path.join(__dirname, '..'); fs.mkdirSync(out, { recursive: true });
  const s = http.createServer((q, a) => fs.readFile(path.join(root, q.url.split('?')[0]), (e, d) => { a.writeHead(e ? 404 : 200, { 'content-type': T[path.extname(q.url.split('?')[0])] || 'application/octet-stream' }); a.end(d); })).listen(0);
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  await Promise.all(whos.split(',').map(async who => {
    const p = await b.newPage({ viewport: { width: 330, height: 420 } }); p.on('pageerror', e => console.log(who, 'ERR', e.message));
    await p.goto(`http://localhost:${s.address().port}/index.html?still&who=${who}`); await p.waitForFunction('window.wonderland', null, { timeout: 90000 }); await p.evaluate(() => Promise.all(['homeReady', 'daisyReady', 'metachanReady', 'wanderReady', 'lumoReady'].map(k => wonderland[k])));
    for (const what of whats.split(',')) {
      const url = await p.evaluate(async film => {
        const w = wonderland, { player, lens, camera } = w, dt = 1 / 60, sheet = document.createElement('canvas'), W = 330, H = 420, n = film.shots.length, cols = n > 8 ? Math.ceil(n / 2) : n; sheet.width = W * cols; sheet.height = H * Math.ceil(n / cols); const g = sheet.getContext('2d');
        const body = () => ({ wander: () => w.wander().him.group, lotus: () => w.home().her.group, daisy: () => w.daisy().her.group, metachan: () => w.metachan().her.group, lumo: () => w.lumo().group })[w.cast.who]();
        w.rest.leave(); player.moves?.reset(); Object.assign(player, film.at, { vx: 0, vz: 0, vy: 0 }); w.input.read = () => ({ x: 0, z: 0, run: false }); for (let i = 0; i < 60; i++) w.step(dt);
        const three = await import('three'), plain = new three.Mesh(new three.BoxGeometry(6, 0.02, 6).translate(0, -0.011, 0), new three.MeshBasicMaterial({ color: 0xb9b1a8 })); plain.position.set(player.x - 1, 0, player.z); w.renderer.setClearColor(0x8d99a6); let fog = null;
        let t = 0, k = 0; for (const [long, x, z, run, press] of film.keys) {
          if (press) press === 'jump' ? player.moves.jump() : player.moves.take(press);
          for (let i = 0; i < long * 60 - 1e-6 && k < n; i++) { w.input.read = () => ({ x, z, run: !!run }); w.step(dt); t += dt; if (t < film.shots[k]) continue;
            const at = film.look ?? [player.x, (film.at.y ?? 0) + (film.high ?? 0.75), player.z], from = film.look ? film.side : film.side.map((v, i) => v + [player.x, film.at.y ?? 0, player.z][i]); lens.clearViewOffset(); lens.fov = film.look ? 52 : film.high ? 50 : 40; lens.updateProjectionMatrix(); lens.position.set(...from); lens.lookAt(...at); lens.updateMatrixWorld(); body().visible = true; const scene = body().parent; let hid = []; if (!film.look) { hid = scene.children.filter(o => o !== body() && !o.isLight && o.visible); for (const o of hid) o.visible = false; plain.position.y = film.at.y; scene.add(plain); fog = scene.fog; scene.fog = null; } body().updateMatrixWorld(true); w.draw(); if (!film.look) { for (const o of hid) o.visible = true; scene.remove(plain); scene.fog = fog; } g.drawImage(w.renderer.domElement, k % cols * W, Math.floor(k / cols) * H, W, H); g.fillStyle = '#fff'; g.font = '15px sans-serif'; g.fillText(film.shots[k].toFixed(2) + ' s', k % cols * W + 8, Math.floor(k / cols) * H + 20); k++; }
        }
        return sheet.toDataURL('image/jpeg', 0.88);
      }, FILMS[what]); fs.writeFileSync(path.join(out, `${who}-${what}.jpg`), Buffer.from(url.split(',')[1], 'base64'));
    }
  }));
  await b.close(); s.close();
})();
