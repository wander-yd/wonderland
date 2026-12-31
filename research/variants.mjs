// Trial, not for main: copies of the house with one thing changed each, to see what it is worth. node variants.mjs <from> <name>…  makes ../../<name>; a name may join several: size-paint
import fs from 'fs'; import path from 'path';
const [from, ...names] = process.argv.slice(2), OUT = process.env.OUT ?? '../..';
const edit = (dir, file, pairs) => { const f = path.join(dir, file); let s = fs.readFileSync(f, 'utf8'); for (const [a, b] of pairs) { if (!s.includes(a)) throw new Error(`${file}: not found: ${a.slice(0, 60)}`); s = s.replace(a, () => b); } fs.writeFileSync(f, s); };
const HALF = "const HALF = globalThis.Float16Array ?? Float32Array, plain = thing => { const did = new Set(); thing.traverse(o => { const g = o.geometry, a = g?.attributes.skinIndex; if (!a || did.has(g)) return; did.add(g); if (a.array instanceof Uint8Array || a.array instanceof Uint16Array) g.setAttribute('skinIndex', new THREE.BufferAttribute(HALF.from(a.array), 4)); }); };\n";
const WAYS = {
  // The numbers of the bones as fractions: the card's translator then needn't make the points' half of every program a second time at the first drawing.
  floats: d => edit(d, 'src/ready.js', [['export function drawAll(renderer, scene, lens) {', HALF + 'export function drawAll(renderer, scene, lens) {\n  plain(scene);'], ['    await atMost(PROGRAMS, renderer.compileAsync(g, lens, scene));', '    plain(g); await atMost(PROGRAMS, renderer.compileAsync(g, lens, scene));']]),
  // The picture gets its size before the card is given any work, not in the middle of it.
  size: d => edit(d, 'src/main.js', [['const quality = createQuality();', 'const quality = createQuality(); renderer.setDrawingBufferSize(innerWidth, innerHeight, quality.now.res);']]),
  // A small picture is read back from memory, not from the card.
  read: d => edit(d, 'src/above.js', [["g = s.getContext('2d'); s.width = s.height = 16;", "g = s.getContext('2d', { willReadFrequently: true }); s.width = s.height = 16;"]]),
  // Painting begins with the building of the house.
  paint: d => { fs.copyFileSync('painting-new.js', path.join(d, 'src/painting.js')); edit(d, 'src/main.js', [["import { paintNext, keepPainting } from './painting.js';", "import { paintNext, keepPainting, paintBeside } from './painting.js';"], ["const $ = id => document.getElementById(id)", "if (!/still/.test(location.search)) paintBeside();\nconst $ = id => document.getElementById(id)"]]); },
  // Somebody's programs are asked for once they are complete, their joined shoulders too.
  once: d => edit(d, 'src/main.js', [['await one.figure?.finish?.ready; return one.figure?.group;', 'await one.figure?.finish?.ready; await one.motion?.shoulder?.ready; return one.figure?.group;'], ['o.ready, wardrobe.dressed[i], () => o.figure)', 'o.ready, wardrobe.dressed[i].then(async () => { await o.motion?.shoulder?.ready; }), () => o.figure)']]),
  // The programs are waited for one by one, with a moment for the page in between: the graphics process is then at work for the page when one comes out, and the browser keeps it.
  meet: d => edit(d, 'src/ready.js', [['  await atMost(PROGRAMS, renderer.compileAsync(scene, lens)); step();', '  renderer.compile(scene, lens); await meet(renderer, scene); step();']]),
  // Behind the loading screen nobody asks for programs side by side: made in the graphics process itself, all of them are kept.
  alone: d => edit(d, 'src/main.js', [['const quality = createQuality();', "const PAR = 'KHR_parallel_shader_compile', EXT = renderer.extensions, { has: HAS, get: GET } = EXT; EXT.has = n => n !== PAR && HAS(n); EXT.get = n => n === PAR ? null : GET(n);\nconst quality = createQuality();"], ["$('loading').remove(); arrived('ready');", "EXT.has = HAS; EXT.get = GET; $('loading').remove(); arrived('ready');"]]),
  // Timing only, it looks wrong: every cloth, skin and metal of a person is written with the same numbers, so that people need as few programs as one shared formula would.
  few: d => {
    edit(d, 'src/people/figure.js', [['map: p.map ? maps[p.map] : null, side:', 'map: p.map ? maps[p.map] : WHITE, side:'], ['edge = k.edge ?? 0;', 'edge = 0;'], ['const NORMALS =', "const WHITE = new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1); WHITE.colorSpace = THREE.SRGBColorSpace; WHITE.needsUpdate = true;\nconst NORMALS ="],
      ['if (k.rim) s.uniforms.rim = { value: new THREE.Vector3(...k.rim) };', 's.uniforms.rim = { value: new THREE.Vector3(...(k.rim ?? [0, 0, 0])) };'], ["(k.rim ? '\\nuniform vec3 rim;' : '')", "'\\nuniform vec3 rim;'"], ['${(edge + (k.soft ?? 0.06)).toFixed(3)}', '0.060'], ['(k.rim ? `', '(true ? `'], ['(k.shine ? `', '(true ? `'], ['${k.shine.toFixed(1)}', '40.0'], ['${(k.gloss ?? 0.8).toFixed(2)}', '0.10'],
      ["'tone' + JSON.stringify(k)", "'tone' + JSON.stringify([k.cut ?? 0, k.push ?? 0])"]]);
    edit(d, 'src/finish/finish.js', [['if (!LOOK[made]) return;', "if (!LOOK[made]) made = 'cotton'; made = { satin: 'cotton', silk: 'cotton', leather: 'cotton', canvas: 'cotton', knit: 'cotton', wool: 'cotton', plain: 'cotton', metal: 'cotton', locks: 'hair', face: 'skin' }[made] ?? made; edge = 0; bend = false;"]]);
  },
};
for (const n of names) { const to = path.resolve(OUT, n); fs.rmSync(to, { recursive: true, force: true }); fs.mkdirSync(to, { recursive: true }); for (const k of ['index.html', 'src', 'sounds', 'vendor']) fs.cpSync(path.join(from, k), path.join(to, k), { recursive: true }); for (const w of n.split('-')) if (WAYS[w]) WAYS[w](to); console.log('made', n); }
