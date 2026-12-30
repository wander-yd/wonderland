// node tools/inside.cjs [folder for pictures] [who] : your own body through your own eyes, for everybody in every outfit, standing, walking, crouching, prone, sitting and lying.
// Looking ahead nothing of you may be in the way, looking down there is something of you, and never so much that you see nothing else. The mirror still shows your head.
const { chromium } = require('playwright'), http = require('http'), fs = require('fs'), path = require('path'), assert = require('assert');
// 可以改：每種姿勢看幾個角度（弧度，越大越往下看），和自己最多可以佔畫面的多少。
const LOOKS = { stand: [[0, 0.01], [0.35, 0.04], [0.8, 0.3], [1.2, 0.62]], walk: [[0, 0.02], [1.1, 0.55]], crouch: [[0, 0.03], [1.1, 0.6]], prone: [[0, 0.1]], sit: [[0, 0.03], [0.9, 0.6]], lie: [[0, 0.5], [0.4, 0.75]] }, WHO = ['wander', 'lotus', 'daisy', 'metachan', 'coco'];
(async () => {
  const T = { '.js': 'text/javascript', '.html': 'text/html', '.json': 'application/json', '.webp': 'image/webp', '.svg': 'image/svg+xml' }, out = process.argv[2], bad = [], over = []; if (out) fs.mkdirSync(out, { recursive: true });
  const s = http.createServer((q, a) => fs.readFile(path.join(__dirname, '..', q.url.split('?')[0]), (e, d) => { a.writeHead(e ? 404 : 200, { 'content-type': T[path.extname(q.url.split('?')[0])] || 'application/octet-stream' }); a.end(d); })).listen(0);
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  await Promise.all(WHO.filter(w => !process.argv[3] || w === process.argv[3]).map(async who => {
    const p = await b.newPage({ viewport: { width: 480, height: 300 } }); p.on('pageerror', e => { console.error(who, e.stack); bad.push(e.message); });
    await p.goto(`http://localhost:${s.address().port}/index.html?still&lang=zh-Hant&time=day&who=${who}`); await p.waitForFunction('window.wonderland', null, { timeout: 90000 }); await p.evaluate(who => wonderland.crew.by(who)?.ready ?? wonderland.cast.play(who), who); await p.evaluate(() => document.body.classList.add('photo'));
    const outfits = await p.evaluate(async () => Object.entries((await import('./src/wardrobe/wearers.js')).OUTFITS).filter(([, o]) => !o.single && !o.brought).map(([id]) => id)); let n = 0, most = 0;
    for (const id of outfits) for (const [pose, looks] of Object.entries(id === outfits[0] ? LOOKS : { stand: LOOKS.stand, sit: LOOKS.sit, crouch: LOOKS.crouch })) {
      const shares = await p.evaluate(async ([id, pose, looks]) => {
        const w = wonderland, { player, camera, rest, cast, input, renderer } = w, { seats } = await import('./src/layout.js'); if (rest.seat) rest.leave(); player.moves.reset(); input.stick = [0, 0];
        if (!w.dressedIn || w.dressedIn !== id) { await cast.now.here.wear(id); w.dressedIn = id; }
        const go = n => { for (let i = 0; i < n; i++) w.step(1 / 30); }, seat = seats.find(s => s.pose === pose && !s.floor && !s.taken); camera.zoom = 0;
        if (seat) { Object.assign(player, { x: seat.at[0] + Math.sin(seat.facing) * 0.7, z: seat.at[1] + Math.cos(seat.facing) * 0.7, y: seat.f ? 3 : 0, vx: 0, vz: 0 }); go(2); rest.take(seat, { x: player.x, y: player.y, z: player.z, facing: seat.facing }, 1); camera.yaw = seat.facing + Math.PI; } else { Object.assign(player, { x: 15, y: 0, z: 9.9, facing: -Math.PI / 2, vx: 0, vz: 0, vy: 0 }); camera.yaw = Math.PI / 2; if (pose !== 'stand' && pose !== 'walk') player.moves.take(pose); }
        if (pose === 'walk') input.stick = [0, -0.5]; go(pose === 'walk' ? 20 : 28); const c = document.createElement('canvas'); c.width = 160; c.height = 100; const g = c.getContext('2d', { willReadFrequently: true }), look = () => { w.draw(); g.drawImage(renderer.domElement, 0, 0, 160, 100); return g.getImageData(0, 0, 160, 100).data; }, out = [];
        for (const [pitch] of looks) { camera.pitch = pitch; w.step(1e-6); camera.pitch = pitch; w.step(1e-6); const body = cast.now.body, a = look(); const url = renderer.domElement.toDataURL('image/jpeg', 0.8), on = body.visible; body.visible = false; const q = look(); body.visible = true; let k = 0; for (let i = 0; i < a.length; i += 4) if (Math.abs(a[i] - q[i]) + Math.abs(a[i + 1] - q[i + 1]) + Math.abs(a[i + 2] - q[i + 2]) > 24) k++; out.push([on ? k / 16000 : -1, url]); }
        return out;
      }, [id, pose, looks]);
      shares.forEach(([share, url], i) => { const [pitch, limit] = looks[i]; n++; most = Math.max(most, share); if (out) fs.writeFileSync(path.join(out, `${who}-${id}-${pose}-${i}.jpg`), Buffer.from(url.split(',')[1], 'base64')); if (share < 0) over.push(`${who} in ${id}, ${pose}: no body`); else if (share > limit) over.push(`${who} in ${id}, ${pose}, looking down ${pitch}: ${(share * 100).toFixed(0)} % of the picture is you`); else if (i === looks.length - 1 && pose !== 'prone' && share < 0.01) over.push(`${who} in ${id}, ${pose}: nothing of you to be seen`); });
    }
    console.log(`${who}: ${outfits.length} outfits, ${n} looks, at most ${(most * 100).toFixed(0)} % of the picture`); await p.close();
  }));
  for (const o of over) console.log(o); assert.deepEqual(bad, []); await b.close(); s.close(); if (over.length) process.exit(1);
})().catch(e => { console.error(e); process.exit(1); });
