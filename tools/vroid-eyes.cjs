// node tools/vroid-eyes.cjs <model.vrm> <id> <half> : takes the eyes with their brows out of a VRoid model, open and closed, seen straight from the front.
// Writes src/maker/faces/<id>/{eyes,shut}.webp and their line in src/maker/faces.js. half: half the width of the model's head above the ears, as tools/vroid-hair.py prints it. Needs python with pillow.
const { chromium } = require('playwright'), http = require('http'), fs = require('fs'), path = require('path'), { execFileSync } = require('child_process');
const [model, id, half] = process.argv.slice(2), home = path.join(__dirname, '..'), out = path.join(home, 'src/maker/faces', id), T = { '.js': 'text/javascript', '.html': 'text/html' }, SIZE = 1024, ACROSS = 5500;
const page = `<!DOCTYPE html><meta charset="utf-8"><script type="importmap">{"imports":{"three":"/vendor/three/three.module.js"}}</script><canvas id="c"></canvas><script type="module">
import * as THREE from 'three'; import { GLTFLoader } from '/vendor/three/addons/loaders/GLTFLoader.js';
const r = new THREE.WebGLRenderer({ canvas: document.getElementById('c'), antialias: true, alpha: true, preserveDrawingBuffer: true }), S = ${SIZE}, K = ${ACROSS}; r.setPixelRatio(1); r.setSize(S, S); r.setClearColor(0, 0);
// The skin hides what is behind it and is not drawn. The rest lies on it in this order; brows take the colour of the lashes, so that they go with any hair.
const ORDER = ['EyeWhite', 'EyeIris', 'EyeHighlight', 'FaceEyeline', 'FaceEyelash', 'FaceBrow'], parts = [];
window.go = async () => {
  const g = await new GLTFLoader().loadAsync('/model.vrm'), P = g.parser, scene = new THREE.Scene(), all = P.json.extensions.VRM.materialProperties; scene.add(g.scene); g.scene.rotation.y = Math.PI; const found = []; g.scene.traverse(o => { if (o.isMesh) found.push(o); });
  for (const o of found) {
    const m = o.material, k = ORDER.findIndex(n => m.name.includes(n)), skin = m.name.includes('Face_00_SKIN'); o.visible = k >= 0 || skin; o.frustumCulled = false; if (!o.visible) continue;
    const tone = all.find(p => p.name === m.name.replace('FaceBrow', 'FaceEyelash'))?.vectorProperties._Color ?? [1, 1, 1, 1]; o.renderOrder = k + 1; const white = [1, 1, 1];
    if (m.name.includes('EyeWhite')) { const c = document.createElement('canvas'); c.width = c.height = 32; const g = c.getContext('2d'); g.drawImage(m.map.image, 0, 0, 32, 32); const d = g.getImageData(0, 0, 32, 32).data, lin = v => (v / 255) ** 2.2; for (let a = 0; a < 3; a++) { let top = 0; for (let i = a; i < d.length; i += 4) top = Math.max(top, d[i]); white[a] = 0.97 / lin(top); } }          // some whites are as dark as skin
    o.material = new THREE.MeshBasicMaterial({ map: skin ? null : m.map, color: new THREE.Color().setRGB(tone[0], tone[1], tone[2], THREE.SRGBColorSpace).multiply(new THREE.Color().fromArray(white)), transparent: !skin, colorWrite: !skin, depthWrite: skin, alphaTest: skin ? 0 : 0.01, side: THREE.DoubleSide, toneMapped: false, polygonOffset: skin, polygonOffsetFactor: 1, polygonOffsetUnits: 4 });
    const def = P.json.meshes.find(m => /Face/.test(m.name)), names = def.primitives[0].extras?.targetNames ?? def.extras.targetNames; parts.push({ o, name: m.name, skin, close: names.findIndex(n => /EYE_Close$/.test(n)) });
  }
  scene.updateMatrixWorld(true); const box = new THREE.Box3(), v = new THREE.Vector3(), whites = parts.filter(p => p.name.includes('EyeWhite'));
  for (const { o } of whites) { const seen = new Set(o.geometry.index.array); for (const i of seen) { o.getVertexPosition(i, v); box.expandByPoint(v.applyMatrix4(o.matrixWorld)); } }
  const y = (box.min.y + box.max.y) / 2, w = S / K / 2, cam = new THREE.OrthographicCamera(-w, w, w, -w, 0.01, 20); cam.position.set(0, y, 5); cam.lookAt(0, y, 0);
  const shot = (closed, only) => { for (const p of parts) { p.o.visible = p.skin || (only ? p.name.includes(only) : !closed || p.name.includes('Face')); if (p.o.morphTargetInfluences) { p.o.morphTargetInfluences.fill(0); if (closed) p.o.morphTargetInfluences[p.close] = 1; } } r.render(scene, cam); return document.getElementById('c').toDataURL('image/png'); };
  return { white: shot(false, 'EyeWhite'), eyes: shot(false), shut: shot(true) };
}; window.ready = true;</script>`;
(async () => {
  const s = http.createServer((q, a) => { if (q.url === '/') { a.writeHead(200, { 'content-type': 'text/html' }); return a.end(page); } fs.readFile(q.url === '/model.vrm' ? model : path.join(home, q.url.split('?')[0]), (e, d) => { a.writeHead(e ? 404 : 200, { 'content-type': T[path.extname(q.url)] || 'application/octet-stream' }); a.end(d); }); }).listen(0);
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] }), p = await b.newPage(); p.on('pageerror', e => console.log('ERR', e.message)); await p.goto(`http://localhost:${s.address().port}/`); await p.waitForFunction('window.ready'); const pics = await p.evaluate(() => go()); await b.close(); s.close();
  const dir = fs.mkdtempSync(path.join(require('os').tmpdir(), 'eyes-')); for (const [n, u] of Object.entries(pics)) fs.writeFileSync(path.join(dir, n + '.png'), Buffer.from(u.split(',')[1], 'base64')); fs.mkdirSync(out, { recursive: true });
  const [eyes, side] = JSON.parse(execFileSync('python3', ['-c', `
import sys, json
from PIL import Image
d, o = sys.argv[1:]; a = Image.open(d + '/white.png').getchannel('A').point(lambda v: 255 * (v > 100)); w = a.width // 2; l, r = a.crop((0, 0, w, a.height)).getbbox(), a.crop((w, 0, 2 * w, a.height)).getbbox()
for n in ('eyes', 'shut'): Image.open(f'{d}/{n}.png').save(f'{o}/{n}.webp', quality=90, method=6)
print(json.dumps([(l[1] + l[3] + r[1] + r[3]) / 4, ((r[0] + r[2]) / 2 + w - (l[0] + l[2]) / 2) / 2]))
`, dir, out], { encoding: 'utf8' }));
  const file = path.join(home, 'src/maker/faces.js'), text = fs.readFileSync(file, 'utf8'), known = JSON.parse(text.match(/= (\{[\s\S]*\});/)[1]); known[id] = { w: SIZE, h: SIZE, mid: SIZE / 2, eyes, side, across: ACROSS, down: ACROSS, half: +half };
  fs.writeFileSync(file, text.replace(/= \{[\s\S]*\};/, '= {\n' + Object.entries(known).map(([k, v]) => `  "${k}": { ${Object.entries(v).map(([k, v]) => `"${k}": ${JSON.stringify(v)}`).join(', ')} }`).join(',\n') + '\n};')); console.log(id, known[id]);
})();
