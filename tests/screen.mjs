// node tests/screen.mjs : full screen and which way up the screen stays (src/screen.js), in a browser, on a phone, on an iPhone and in both apps.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { addScreen, TURNS } from '../src/screen.js';

function device({ host = 'wonderland-flax.vercel.app', touch = false, fills = true, turns = touch, kept = new Map() }) {
  const rows = {}, heard = [], did = []; let refuse = false;
  const menu = { add: r => { rows[r.is] = r; }, refresh() {} }, page = { fullscreenEnabled: fills, fullscreenElement: null, addEventListener: (_, f) => heard.push(f), documentElement: { async requestFullscreen() { page.fullscreenElement = {}; for (const f of heard) f(); } }, async exitFullscreen() { page.fullscreenElement = null; held.way = null; for (const f of heard) f(); } };
  const held = { way: null, lock: async w => { if (refuse || !page.fullscreenElement) throw new Error('no'); held.way = w; }, unlock() { held.way = null; } }, store = { getItem: k => kept.get(k) ?? null, setItem: (k, v) => kept.set(k, v), removeItem: k => kept.delete(k) };
  addScreen({ menu, page, host, held: turns ? held : undefined, touch, store, ask: async a => { did.push(a); } }); return { rows, page, held, did, kept, refuse: () => { refuse = true; } };
}
const soon = () => new Promise(r => setTimeout(r, 5)), shown = d => Object.values(d.rows).filter(r => r.when()).map(r => r.is);
{ const d = device({}); assert.deepEqual(shown(d), ['full']); await d.rows.full.set(true); assert(d.rows.full.get()); await d.rows.full.set(false); assert(!d.rows.full.get()); }      // a computer: no direction to choose
{ const d = device({ touch: true, fills: false }); assert.deepEqual(shown(d), [], 'an iPhone shows rows that do nothing'); }
{ const d = device({ touch: true }), { turn, full } = d.rows; assert.deepEqual(shown(d), ['full', 'turn']); assert.equal(turn.get(), 'auto');
  await turn.set('wide'); await soon(); assert(full.get() && d.held.way === 'landscape' && turn.get() === 'wide', 'choosing a direction fills the screen and holds it');
  await full.set(false); await soon(); assert.equal(turn.get(), 'auto', 'out of full screen nothing is held, and the menu says so'); await full.set(true); await soon(); assert(d.held.way === 'landscape' && turn.get() === 'wide', 'the choice comes back');
  await turn.set('tall'); assert.equal(d.held.way, 'portrait'); await turn.set('auto'); assert.equal(d.held.way, null); assert(full.get());
  d.refuse(); await turn.set('wide'); assert.equal(turn.get(), 'auto', 'a device that does not turn'); }
{ const host = 'appassets.androidplatform.net', d = device({ host, touch: true, fills: false, turns: false }); assert.deepEqual(shown(d), ['turn']); assert.equal(d.did.length, 0); await d.rows.turn.set('wide'); assert.deepEqual(d.did, ['/app/turn/wide']); assert.equal(d.rows.turn.get(), 'wide');
  assert.deepEqual(device({ host, touch: true, fills: false, turns: false, kept: d.kept }).did, ['/app/turn/wide'], 'forgotten at the next start'); }
{ const java = readFileSync(new URL('../apps/android/java/app/wonderland/home/HouseActivity.java', import.meta.url), 'utf8'); for (const [id] of TURNS) if (id !== 'auto') assert(java.includes(`equals("${id}")`), `the Android app doesn't know ${id}`); assert(java.includes('"/app/turn/"')); }
console.log('screen: full screen and direction, only where the device can');
