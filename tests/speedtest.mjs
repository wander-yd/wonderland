// 測速頁的算法：每秒幾張、卡幾次、為什麼。
// node tests/speedtest.mjs : the sums of the speed test (src/speedtest.js), without a browser.
import assert from 'node:assert/strict';
import './setup/bare.mjs';
const { sumUp, causeOf, LATE } = await import('../src/speedtest.js'), { LANGUAGES } = await import('../src/words.js');
const p = (gap, more = {}) => ({ gap, js: 8, programs: 0, textures: 0, size: false, level: false, ...more }), walk = [...Array.from({ length: 95 }, () => p(1000 / 60)), ...Array.from({ length: 4 }, () => p(33.3)), p(200, { programs: 12 })], s = sumUp(walk);
assert(s.fps > 50 && s.fps < 60); assert.equal(Math.round(s.usual), 17); assert.equal(Math.round(s.slow), 33); assert.equal(s.longest, 200); assert.equal(s.late.length, 1, `only what takes longer than ${LATE} ms counts`); assert.equal(s.js, 8);
assert.deepEqual([{ programs: 3, level: true }, { level: true }, { size: true }, { textures: 1 }, { js: 90 }, {}].map(m => causeOf(p(100, m))), ['做顯示程式', '換細緻程度', '換解析度', '新的圖', '網頁在忙', '顯示晶片或手機在忙']);
for (const m of [{ programs: 1 }, { level: true }, { size: true }, { textures: 1 }, { js: 90 }, {}]) assert(LANGUAGES.en.words[causeOf(p(100, m))], 'no English for a cause');
assert.doesNotThrow(() => sumUp([])); console.log('speedtest: the sums and the causes are right');
