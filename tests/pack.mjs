// The small model files hold the same as their .json.
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { models, markOf, plain } from '../tools/pack.mjs';
import { open } from '../src/model.js';

const list = models(); assert(list.length > 14);
for (const f of list) {
  const text = readFileSync(f, 'utf8'), bin = f.replace(/json$/, 'bin'); assert(existsSync(bin), `there is no ${bin}: npm run pack`);
  const file = gunzipSync(readFileSync(bin)), head = JSON.parse(file.subarray(4, 4 + file.readUInt32LE(0))); assert.equal(head.from, markOf(text), `${bin} is older than its .json: npm run pack`);
  const a = JSON.parse(text), b = await open(file); assert.equal(a.parts.length, b.parts.length);
  a.parts.forEach((p, i) => { for (const k in p) if (b.parts[i][k] instanceof Uint8Array) { assert(Buffer.from(plain(f, k, p[k])).equals(Buffer.from(b.parts[i][k])), `${bin}: ${p.name} ${k}`); delete p[k]; delete b.parts[i][k]; } });
  assert.deepEqual(b, a, bin);
}
console.log(`pack: ${list.length} models`);
