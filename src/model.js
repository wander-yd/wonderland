// 讀取模型檔：木屋讀壓縮過的 .bin，原檔是旁邊的 .json。
// Reads a model. The .json files are the source; `npm run pack` (tools/pack.mjs) writes a smaller .bin beside each, and the house loads that one.
//
// A .bin is one gzip: the length of its head in 4 bytes, the head (the .json, with a number in place of each long column), then the columns.
// Neighbouring points are much alike, so a column holds the steps from one point to the next, with all first bytes together, then all second bytes.
import { turn } from './turns.js';

const ARRAY = { 1: Uint8Array, 2: Uint16Array, 4: Uint32Array };
// width: bytes in a number. many: numbers in a point. steps: 1 when it holds steps.
export function spread(column, { width, many, steps }) {
  const n = column.length / width, out = new ARRAY[width](n); if (width === 1) out.set(column); else for (let b = 0; b < width; b++) for (let i = 0, k = b * n, s = 8 * b; i < n; i++) out[i] |= column[k + i] << s;
  // Numbers of one kind stand together as well: all x, then all y.
  const each = n / many, last = new ARRAY[width](n); for (let a = 0; a < many; a++) { let sum = 0; for (let i = 0, k = a * each, to = a; i < each; i++, k++, to += many) last[to] = sum = steps ? sum + out[k] : out[k]; }
  return new Uint8Array(last.buffer);
}
export async function open(file) {
  const b = new Uint8Array(file), size = new DataView(b.buffer, b.byteOffset).getUint32(0, true), { data, columns } = JSON.parse(new TextDecoder().decode(b.subarray(4, 4 + size))); let at = 4 + size; const all = [];
  for (const c of columns) { await turn(); all.push(spread(b.subarray(at, at + c.size), c)); at += c.size; }
  for (const p of data.parts) for (const k in p) if (p[k]?.column !== undefined) p[k] = all[p[k].column];
  return data;
}

async function get(url) { const r = await fetch(url); if (!r.ok) throw new Error(`${url.split('/').pop()} ${r.status}`); return r; }
export async function readModel(url) {
  if (typeof DecompressionStream !== 'undefined' && !url.startsWith('file:')) {          // the tests read the source
    try { return await open(await new Response((await get(url.replace(/json$/, 'bin'))).body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()); } catch (e) { console.warn('Reads the larger file:', e); }
  }
  return (await get(url)).json();
}
