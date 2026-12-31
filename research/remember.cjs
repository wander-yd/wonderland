// Trial, not for main: which programs does the browser still know when it is opened again? node remember.cjs <channel> <first>[,<second>]…   needs programs.json (start.cjs with DUMP=1)
// first: sync | parallel | status | relink | draw | twice, with "-late" the page waits 4 s before it begins. second: the same words.
const { chromium } = require(process.env.PW ?? 'playwright-core'), http = require('http'), fs = require('fs'), path = require('path'); const [channel, ...specs] = process.argv.slice(2), ARGS = (process.env.ARGS ?? '').split(' ').filter(Boolean);
const BIG = ['--gpu-disk-cache-size-kb=65536', '--gpu-program-cache-size-kb=65536'], open = (P, big) => chromium.launchPersistentContext(P, { ...(channel !== 'here' && { channel }), headless: true, viewport: { width: 640, height: 480 }, ignoreDefaultArgs: ['--enable-unsafe-swiftshader'], args: ['--no-proxy-server', '--ignore-gpu-blocklist', ...(big ? BIG : []), ...ARGS] });
const page = async mode => {
  const wait = ms => new Promise(k => setTimeout(k, ms)); if (/late/.test(mode)) await wait(4000);
  const list = (await (await fetch('/list')).json()).filter((_, i, a) => !/half/.test(mode) || i < a.length / 2), gl = document.querySelector('canvas').getContext('webgl2'), ext = gl.getExtension('KHR_parallel_shader_compile'), t0 = performance.now(), P = [], sync = /sync/.test(mode);
  const slow = []; const make = ([v, f]) => { const p = gl.createProgram(); for (const [t, x] of [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]]) { const o = gl.createShader(t); gl.shaderSource(o, x); gl.compileShader(o); gl.attachShader(p, o); } gl.linkProgram(p); return p; }, status = p => gl.getProgramParameter(p, gl.LINK_STATUS);
  const room = +(/few(\d+)/.exec(mode)?.[1] ?? 1e9), open = new Set();
  for (const x of list) { const t = performance.now(), p = make(x); P.push(p); if (sync) { status(p); slow.push(performance.now() - t > 6 ? '-' : '+'); }
    open.add(p); while (open.size >= room) { for (const q of open) if (gl.getProgramParameter(q, ext.COMPLETION_STATUS_KHR)) { status(q); open.delete(q); } if (open.size >= room) await wait(1); } }
  while (!P.every(p => gl.getProgramParameter(p, ext.COMPLETION_STATUS_KHR))) await wait(5); const ready = performance.now() - t0;
  if (/status/.test(mode)) P.forEach(status);
  if (/spread/.test(mode)) for (const p of P) { status(p); await wait(25); }
  if (/relink/.test(mode)) for (const p of P) { gl.linkProgram(p); status(p); }
  if (/twice/.test(mode)) { await wait(500); for (const x of list) { const p = make(x); status(p); gl.deleteProgram(p); } }
  if (/draw/.test(mode)) for (const p of P) { gl.useProgram(p); gl.drawArrays(gl.TRIANGLES, 0, 3); }
  gl.finish(); return { ready: Math.round(ready), bad: P.filter(p => !status(p)).length, slow: slow.join('') };
};
const size = d => { try { return fs.readdirSync(d, { withFileTypes: true }).reduce((a, f) => a + (f.isDirectory() ? size(path.join(d, f.name)) : fs.statSync(path.join(d, f.name)).size), 0); } catch { return 0; } };
const caches = P => { const o = {}; const go = d => { for (const f of fs.readdirSync(d, { withFileTypes: true })) if (f.isDirectory()) { const q = path.join(d, f.name); if (/(GPU|Shader|Graphite|GPUPersistent)Cache$/i.test(f.name)) o[path.relative(P, q)] = Math.round(size(q) / 1024); else go(q); } }; try { go(P); } catch { } return o; };
// How big what is kept is: files of their own are those above 16 KB, in the order they were kept.
const sizes = P => { const d = path.join(P, 'Default', 'GPUCache'); try { const f = fs.readdirSync(d).filter(n => /^f_/.test(n)).map(n => Math.round(fs.statSync(path.join(d, n)).size / 1024)); return `files ${f.length}, ${f.reduce((a, b) => a + b, 0)} KB: ${f.join(' ')}; others ${fs.readdirSync(d).filter(n => !/^f_/.test(n)).map(n => n + ' ' + Math.round(fs.statSync(path.join(d, n)).size / 1024)).join(', ')}`; } catch (e) { return e.message; } };
(async () => {
  const s = http.createServer((q, r) => { if (q.url === '/list') { r.writeHead(200, { 'content-type': 'application/json' }); return r.end(fs.readFileSync('programs.json')); } r.writeHead(200, { 'content-type': 'text/html' }); r.end('<!DOCTYPE html><canvas></canvas>'); }); await new Promise(k => s.listen(45124, k));
  const go = async (P, mode) => { const c = await open(P, /big/.test(mode)), p = await c.newPage(), cdp = await c.newCDPSession(p); await cdp.send('Tracing.start', { transferMode: 'ReturnAsStream', traceConfig: { recordMode: 'recordAsMuchAsPossible', traceBufferSizeInKb: 1200000, includedCategories: ['gpu.angle', 'gpu', '__metadata'], excludedCategories: ['*'] } });
    await p.goto('http://127.0.0.1:45124/'); const r = await p.evaluate(`(${page})(${JSON.stringify(mode)})`); await p.waitForTimeout(2500); const done = new Promise(k => cdp.once('Tracing.tracingComplete', k)); await cdp.send('Tracing.end'); const { stream } = await done, parts = []; for (;;) { const { data, base64Encoded, eof } = await cdp.send('IO.read', { handle: stream, size: 4e6 }); parts.push(base64Encoded ? Buffer.from(data, 'base64') : Buffer.from(data)); if (eof) break; } await c.close();
    const t = JSON.parse(Buffer.concat(parts).toString('utf8')).traceEvents, n = k => t.filter(e => e.name === k && e.ph !== 'E').length; return { ...r, compiled: n('D3DCompile'), linked: n('LinkTaskD3D::link') || n('LinkTaskVk::linkImpl'), loaded: n('LoadTaskD3D::load') || n('ProgramVk::load') }; };
  for (const spec of specs) { const [a, ...then] = spec.split(','), P = path.resolve('profile-remember'); fs.rmSync(P, { recursive: true, force: true }); console.log(`\n## ${channel} ${spec}`); for (const m of [a, ...then]) console.log('  ', m.padEnd(14), JSON.stringify(await go(P, m)), JSON.stringify(caches(P)), sizes(P)); }
  process.exit();
})().catch(e => { console.error(e); process.exit(1); });
