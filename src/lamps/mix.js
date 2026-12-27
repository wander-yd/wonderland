// 把亮着的燈的光加起來，得出房間現在有多亮。
// The baked light of one part of the house, and how it changes when lamps are switched or a room gets another look.
// Light adds up, so a lamp is taken out by adding up all the others. That is done once, when something changes; drawing costs nothing extra.
const bytes = text => { if (Uint8Array.fromBase64) return Uint8Array.fromBase64(text); const s = atob(text), a = new Uint8Array(s.length); for (let i = 0; i < a.length; i++) a[i] = s.charCodeAt(i); return a; };

// Lamplight has about this much green for its red, and blue for its green (as roots).
export const tint = (v, k) => Math.round(v * (k ? 0.767 : 0.8246));
const colours = text => { const a = bytes(text), n = a.length / 3; for (let i = 0; i < n; i++) { a[i + n] += tint(a[i], 0); a[i + 2 * n] += tint(a[i + n], 1); } return a; };
// Eyes get used to the dark: where a lamp went out, what light there still is looks brighter, and paler, so that you can still find your way.
// It must not grow with the light that is gone, or the shape of the lamp would stay on the wall. tests/dusk.mjs checks that.
// light: what is left, as squares, from i on. was(k): the light with every lamp on.
// 可以改：EYES 是關燈後，剩下的光看起來亮多少；LEAST 是再黑也看得到多少。越大越亮。改完跑 npm run bake。
const EYES = 1, LEAST = 450, PALE = [0.82, 1, 1.28], lum = (r, g, b) => 0.3 * r + 0.6 * g + 0.1 * b;
export function dusk(light, i, was) {
  const all = lum(was(0), was(1), was(2)), here = lum(light[i], light[i + 1], light[i + 2]), gone = all > 0 ? Math.max(0, all - here) / all : 0;      // gone: how much of it, 0 to 1
  const more = Math.min(gone * (EYES * here + LEAST), all - here);      // never brighter than with the lamps on
  for (let k = 0; k < 3; k++) light[i + k] += gone * 0.85 * (here * PALE[k] - light[i + k]) + Math.max(0, more) * PALE[k];
}
// The packing of tools/bake.mjs undone: { dark, parts: Map(switch, { index, data }) }, each colour on its own.
export function unpackLamps({ dark, parts }) {
  const open = ([steps, data]) => { const from = bytes(steps), index = new Uint32Array(from.length); let n = 0, at = -1, gap = 0; for (const v of from) { gap += v; if (v === 255) continue; at += gap + 1; gap = 0; index[n++] = at; } return { index: index.slice(0, n), data: colours(data) }; };
  return { dark: colours(dark), parts: new Map(Object.entries(parts).map(([s, p]) => [s, open(p)])) };
}

// all: four bytes for every vertex with every lamp on (three colours and the fire), each the root of the light.
// put(vertex, red, green, blue, fire) writes a vertex; done() comes after the last one.
export function createMix(all, put, done = () => {}) {
  const n = all.length / 4, rooms = new Map(), extra = new Map(); let first = all, full = null, worn = null, lamps = null, off = new Set(), now = null, marked = null;
  const root = v => Math.min(255, Math.round(Math.sqrt(Math.max(0, v))));
  const write = v => { const e = extra.get(v), get = k => root((now ? k < 3 ? now[v * 3 + k] : all[v * 4 + 3] ** 2 : all[v * 4 + k] ** 2) + (e ? e[k] : 0)); put(v, get(0), get(1), get(2), get(3)); };
  // The lamps, with those of another set of furniture where that one has its own.
  function patch() {
    lamps = full; if (!full || !worn?.lamps) return; const { index: here, lamps: its } = worn, m = here.length, mine = new Uint8Array(n), dark = full.dark.slice(), parts = new Map();
    for (let i = 0; i < m; i++) { mine[here[i]] = 1; for (let k = 0; k < 3; k++) dark[here[i] + k * n] = its.dark[i + k * m]; }
    for (const s of new Set([...full.parts.keys(), ...its.parts.keys()])) {
      const a = full.parts.get(s) ?? { index: [], data: [] }, b = its.parts.get(s) ?? { index: [], data: [] }, kept = []; a.index.forEach((v, i) => { if (!mine[v]) kept.push(i); });
      const p = kept.length, q = b.index.length, index = new Uint32Array(p + q), data = new Uint8Array(3 * (p + q)); kept.forEach((i, j) => { index[j] = a.index[i]; for (let k = 0; k < 3; k++) data[j + k * (p + q)] = a.data[i + k * a.index.length]; });
      for (let i = 0; i < q; i++) { index[p + i] = here[b.index[i]]; for (let k = 0; k < 3; k++) data[p + i + k * (p + q)] = b.data[i + k * q]; } parts.set(s, { index, data });
    }
    lamps = { dark, parts };
  }
  const mix = {
    get ready() { return !!lamps; },
    learn(packed) { full = unpackLamps(packed); if (full.dark.length !== n * 3) { console.warn('The light of the lamps is out of date. Run "npm run bake".'); full = null; } patch(); },
    // Other furniture stands in the house. rest: { index, data } as for relight, packed: its lamps, for those vertices alone. Nothing: the furniture the house was baked with.
    dress(rest, packed) {
      const touched = new Set(worn?.index ?? []), names = off; if (first === all) first = all.slice(); for (const v of touched) for (let k = 0; k < 4; k++) all[v * 4 + k] = first[v * 4 + k];
      worn = rest ? { index: new Uint32Array(bytes(rest.index).buffer), lamps: packed ? unpackLamps(packed) : null } : null;
      if (rest) { const from = bytes(rest.data); worn.index.forEach((v, i) => { touched.add(v); for (let k = 0; k < 4; k++) all[v * 4 + k] = from[i * 4 + k]; }); }
      patch(); now = null; off = new Set(); mix.switch(names); for (const v of touched) write(v); done();
    },
    // names: a Set of the switches that are off.
    switch(names) {
      if (!lamps) return; const { dark, parts } = lamps, changed = [...parts].filter(([s]) => names.has(s) !== off.has(s)); off = new Set(names); if (!changed.length) return;
      if (!now) { now = new Float32Array(n * 3); for (let v = 0; v < n; v++) for (let k = 0; k < 3; k++) now[v * 3 + k] = all[v * 4 + k] ** 2; }
      // 1: touched. 2: touched, and one of its lamps is off.
      marked ??= new Uint8Array(n); for (const [, { index }] of changed) for (const v of index) marked[v] = 1;
      for (const [s, { index }] of parts) if (off.has(s)) for (const v of index) if (marked[v]) marked[v] = 2;
      for (let v = 0; v < n; v++) if (marked[v]) for (let k = 0; k < 3; k++) now[v * 3 + k] = marked[v] === 2 ? dark[v + k * n] ** 2 : all[v * 4 + k] ** 2;
      for (const [s, { index, data }] of parts) if (!off.has(s)) { const m = index.length; for (let i = 0; i < m; i++) { const v = index[i]; if (marked[v] === 2) for (let k = 0; k < 3; k++) now[v * 3 + k] += data[i + k * m] ** 2; } }
      for (let v = 0; v < n; v++) if (marked[v]) { if (marked[v] === 2) dusk(now, v * 3, k => all[v * 4 + k] ** 2); marked[v] = 0; write(v); } done();
    },
    // rest: { index, data }, the vertices that a room's look lights differently. Where two rooms light the same spot, their light adds up.
    relight(room, rest) {
      const index = new Uint32Array(bytes(rest.index).buffer), from = bytes(rest.data), touched = new Set(extra.keys()); rooms.set(room, { index, from }); extra.clear();
      for (const r of rooms.values()) r.index.forEach((v, i) => { let e = extra.get(v); if (!e) extra.set(v, e = [0, 0, 0, 0]); touched.add(v); for (let k = 0; k < 4; k++) e[k] += r.from[i * 4 + k] ** 2 - first[v * 4 + k] ** 2; });
      for (const v of touched) write(v); done();
    },
  };
  return mix;
}
// Writes into the meshes that drawShapes made.
export function mixInto(lights, all) {
  const hit = new Set(); let last = lights[0];
  return createMix(all, (v, r, g, b, f) => { if (v < last.from || v >= last.to) last = lights.find(l => v < l.to); const to = last.a.array, k = (v - last.from) * 4; to[k] = r; to[k + 1] = g; to[k + 2] = b; to[k + 3] = f; hit.add(last.a); }, () => { for (const a of hit) a.needsUpdate = true; hit.clear(); });
}
