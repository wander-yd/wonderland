// npm run pack : writes the .bin beside each model .json, see src/model.js. Run it after a .json changes. npm test fails if one is out of date.
import { readFileSync, writeFileSync, existsSync, globSync } from 'node:fs';
import { deflateRawSync, gzipSync } from 'node:zlib';
import { createHash } from 'node:crypto';

const ROOT = new URL('../', import.meta.url).pathname, KEYS = new Set(['pos', 'nor', 'uv', 'col', 'joint', 'weight', 'idx', 'open']), ARRAY = { 1: Uint8Array, 2: Uint16Array, 4: Uint32Array };
export const models = () => globSync('src/**/*.json', { cwd: ROOT }).sort().filter(f => /"(pos|open)":"/.test(readFileSync(ROOT + f, 'utf8')));
export const markOf = text => createHash('sha1').update(text).digest('hex').slice(0, 12);
// Lumo's numbers are floats, far finer than anyone can see. These are the bits that go: what is left is within 1/16000 of the number.
const DROP = 10, trimmed = b => { const u = new Uint32Array(b.buffer); for (let i = 0; i < u.length; i++) u[i] = (u[i] + (1 << DROP - 1) & -1 << DROP) >>> 0; return b; };
export const plain = (file, key, text) => { const b = Uint8Array.from(Buffer.from(text, 'base64')); return file.endsWith('lumo.json') && ['pos', 'nor', 'uv', 'weight'].includes(key) ? trimmed(b) : b; };

function gather(b, { width, many, steps }) {
  const v = new ARRAY[width](b.buffer), n = v.length, each = n / many, out = new Uint8Array(b.length), one = new ARRAY[width](1);
  for (let a = 0, k = 0; a < many; a++) { let last = 0; for (let i = 0, from = a; i < each; i++, k++, from += many) { one[0] = steps ? v[from] - last : v[from]; last = v[from]; for (let j = 0; j < width; j++) out[j * n + k] = one[0] >>> 8 * j; } }
  return out;
}
const WAYS = [1, 2, 4].flatMap(width => [1, 2, 3, 4].flatMap(many => [0, 1].map(steps => ({ width, many, steps }))));
export function pack(file, text) {
  const data = JSON.parse(text); for (const p of data.parts) for (const k in p) if (KEYS.has(k) && typeof p[k] === 'string') p[k] = plain(file, k, p[k]);
  return bundle(data, markOf(text));
}
// data.parts: [{ ...anything, and Uint8Arrays for what is long }]. src/model.js opens it. from: what it was made of, so that a test can tell when it is out of date.
export function bundle(data, from) {
  const columns = [], parts = [];
  for (const p of data.parts) for (const k in p) if (p[k] instanceof Uint8Array) {
    const b = p[k]; let best = null; for (const way of WAYS) if (b.length % (way.width * way.many) === 0) { const out = gather(b, way), size = deflateRawSync(out, { level: 6 }).length; if (!best || size < best.size) best = { size, out, way }; }
    p[k] = { column: columns.length }; columns.push({ ...best.way, size: b.length }); parts.push(best.out);
  }
  const head = Buffer.from(JSON.stringify({ from, columns, data })), size = Buffer.alloc(4); size.writeUInt32LE(head.length);
  return gzipSync(Buffer.concat([size, head, ...parts]), { level: 9 });
}
if (process.argv[1] === new URL(import.meta.url).pathname) {
  let a = 0, b = 0; for (const f of models()) { const text = readFileSync(ROOT + f, 'utf8'), to = ROOT + f.replace(/json$/, 'bin'), out = pack(f, text); if (!existsSync(to) || !readFileSync(to).equals(out)) writeFileSync(to, out); a += text.length; b += out.length; console.log(`${f}  ${Math.round(text.length / 1024)} to ${Math.round(out.length / 1024)} KB`); }
  console.log(`together ${(a / 1048576).toFixed(1)} to ${(b / 1048576).toFixed(1)} MB`);
}
