// 備份檔的外殼：一個普通的 zip，電腦本來就打得開。
// The wrapping of a backup: an ordinary zip, so that what somebody made can still be taken out where there is no house to open it.
// Songs and models can be large, so nothing is read as a whole: a file goes through in pieces, and what comes out is only a view into the zip.
//
//   await zip([[name, blob], …])     a Blob. Files are put in as they are, not made smaller
//   await unzip(blob)                name -> { size, sum, file(), whole() }. sum: its CRC-32, as crc(blob) gives it. file(): a Blob. whole(): whether it is as it was put in
export class Broken extends Error {}
// 可以改：一個備份最大多少位元組。zip 的格式到 4 GB 為止。
const MOST = 4e9;

const TABLE = Uint32Array.from({ length: 256 }, (_, c) => { for (let k = 0; k < 8; k++) c = c & 1 ? c >>> 1 ^ 0xedb88320 : c >>> 1; return c; });
export async function crc(blob) { let r = ~0; const all = blob.stream().getReader(); for (;;) { const { done, value } = await all.read(); if (done) return ~r >>> 0; for (let i = 0; i < value.length; i++) r = r >>> 8 ^ TABLE[(r ^ value[i]) & 255]; } }
const bytes = (n, put) => { const b = new Uint8Array(n); put(new DataView(b.buffer)); return b; };

export async function zip(files) {
  const parts = [], list = []; let at = 0, long = 0;
  for (const [name, blob] of files) {
    const n = new TextEncoder().encode(name), sum = await crc(blob);
    const about = (v, o) => { v.setUint16(o, 20, true); v.setUint16(o + 2, 0x800, true); v.setUint16(o + 8, 0x21, true); v.setUint32(o + 10, sum, true); v.setUint32(o + 14, blob.size, true); v.setUint32(o + 18, blob.size, true); v.setUint16(o + 22, n.length, true); };      // 0x800: the name is UTF-8. 0x21: 1 January 1980, the date is in the list inside
    const here = at; if ((at += 30 + n.length + blob.size) > MOST) throw new RangeError('too large for a zip');
    parts.push(bytes(30, v => { v.setUint32(0, 0x04034b50, true); about(v, 4); }), n, blob); list.push(bytes(46, v => { v.setUint32(0, 0x02014b50, true); v.setUint16(4, 20, true); about(v, 6); v.setUint32(42, here, true); }), n); long += 46 + n.length;
  }
  return new Blob([...parts, ...list, bytes(22, v => { v.setUint32(0, 0x06054b50, true); v.setUint16(8, files.length, true); v.setUint16(10, files.length, true); v.setUint32(12, long, true); v.setUint32(16, at, true); })], { type: 'application/octet-stream' });
}

export async function unzip(blob) {
  const read = async (from, to) => { if (!(from >= 0 && from <= to && to <= blob.size)) throw new Broken('cut off'); return new DataView(await blob.slice(from, to).arrayBuffer()); };
  const tail = await read(Math.max(0, blob.size - 65557), blob.size); let end = tail.byteLength - 22; while (end >= 0 && tail.getUint32(end, true) !== 0x06054b50) end--; if (end < 0) throw new Broken('no zip');
  const long = tail.getUint32(end + 12, true), start = tail.getUint32(end + 16, true), v = await read(start, start + long), all = new Map(); let at = 0;
  for (let n = tail.getUint16(end + 10, true); n--;) {
    if (at + 46 > long || v.getUint32(at, true) !== 0x02014b50) throw new Broken('its list is damaged');
    const how = v.getUint16(at + 10, true), sum = v.getUint32(at + 16, true), packed = v.getUint32(at + 20, true), size = v.getUint32(at + 24, true), name = v.getUint16(at + 28, true), more = v.getUint16(at + 30, true) + v.getUint16(at + 32, true), from = v.getUint32(at + 42, true); if (at + 46 + name > long) throw new Broken('its list is damaged');
    // Whoever unpacked it and packed it again has made it smaller on the way: that is read too.
    const file = async () => {
      const h = await read(from, from + 30), first = from + 30 + h.getUint16(26, true) + h.getUint16(28, true); if (first + packed > blob.size) throw new Broken('cut off'); const raw = blob.slice(first, first + packed); if (how === 0) return raw; if (how !== 8) throw new Broken('packed in an unknown way');
      const out = [], r = raw.stream().pipeThrough(new DecompressionStream('deflate-raw')).getReader(); let got = 0; for (;;) { const { done, value } = await r.read(); if (done) return new Blob(out); if ((got += value.length) > size) { r.cancel(); throw new Broken('larger than it says'); } out.push(value); }
    };
    all.set(new TextDecoder().decode(new Uint8Array(v.buffer, at + 46, name)), { size, sum, file, whole: async () => { const f = await file(); return f.size === size && await crc(f) === sum; } }); at += 46 + name + more;
  }
  return all;
}
