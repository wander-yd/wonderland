// node tests/gamepad.mjs : the gamepad, with a made-up one: sticks, buttons, and going through what is open.
import assert from 'node:assert/strict';
import './setup/bare.mjs';
const { createGamepad, stickOf, nextTo, kindOf, DEAD } = await import('../src/gamepad.js'), { PADS, padNow } = await import('../src/keys.js');

// The sticks: nothing near the middle, all of it before the very edge, and the same all the way round.
assert.deepEqual(stickOf(DEAD * 0.9, 0), [0, 0]); assert.deepEqual(stickOf(0.12, 0.12), [0, 0]); assert.deepEqual(stickOf(), [0, 0]); assert.equal(stickOf(1, 0)[0], 1); assert(stickOf(DEAD + 0.02, 0)[0] < 0.05, 'begins gently');
for (let a = 0; a < 6.28; a += 0.3) { const [x, y] = stickOf(Math.cos(a) * 0.6, Math.sin(a) * 0.6); assert(Math.abs(Math.hypot(x, y) - stickOf(0.6, 0)[0]) < 1e-9); assert(Math.abs(Math.atan2(y, x) - Math.atan2(Math.sin(a), Math.cos(a))) < 1e-9); }
assert.deepEqual(['Xbox 360 Controller (XInput STANDARD GAMEPAD)', 'DualSense Wireless Controller (Vendor: 054c Product: 0ce6)', 'Pro Controller (Vendor: 057e Product: 2009)'].map(kindOf), ['xbox', 'sony', 'nintendo']);
// The cross: the nearest on that side.
const grid = [[0, 0], [50, 0], [100, 0], [0, 40], [60, 40]]; assert.equal(nextTo([0, 0], grid, [1, 0]), 1); assert.equal(nextTo([50, 0], grid, [0, 1]), 4); assert.equal(nextTo([0, 0], grid, [-1, 0]), -1); assert.equal(nextTo([60, 40], grid, [-1, 0]), 3);

const on = {}, target = { addEventListener(k, f) { (on[k] ??= []).push(f); } }, fire = (k, e = {}) => (on[k] ?? []).forEach(f => f(e)), sent = [], input = { pad: [0, 0], padRuns: false }, turned = [0, 0]; let zoomed = 0, open = null, book = null, asked = 0, back = 0, shut = 0;
const p = { id: 'Xbox', connected: true, mapping: 'standard', axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false, value: 0 })) }, set = (n, v) => { p.buttons[n] = { pressed: v, value: +v }; };
const pad = createGamepad({ input, target, camera: { look: (x, y) => { turned[0] += x; turned[1] += y; }, zoomBy: d => { zoomed += d; } }, send: (n, d) => sent.push(n + (d ? ' down' : ' up')), boxes: () => open, book: () => book, back: () => back++, shut: () => shut++, pads: () => { asked++; return [null, p]; } });
p.axes = [1, 0, 0, 0]; pad.step(0.1); assert.equal(asked, 0, 'costs nothing without a gamepad'); assert.deepEqual(input.pad, [0, 0]); fire('gamepadconnected'); pad.step(0.1); assert.deepEqual(input.pad, [1, 0]); assert.equal(padNow(), 'xbox');
fire('keydown', { isTrusted: false }); assert.equal(padNow(), 'xbox', 'its own presses are not a keyboard'); fire('keydown', { isTrusted: true }); assert.equal(padNow(), null);
// Runs after a press on the stick, until it comes to rest.
set(10, true); pad.step(0.1); set(10, false); pad.step(0.1); assert(input.padRuns); p.axes[0] = 0; pad.step(0.1); assert(!input.padRuns);
p.axes[2] = 1; pad.step(0.1); assert(turned[0] > 0.2 && !turned[1]); p.axes[2] = 0; set(5, true); pad.step(0.1); assert(zoomed < 0, 'RB comes nearer'); set(5, false);
// A button is a key: down once, up once.
for (const [name, n] of Object.entries(PADS)) { sent.length = 0; set(n, true); pad.step(0.1); pad.step(0.1); set(n, false); pad.step(0.1); assert.deepEqual(sent, [name + ' down', name + ' up']); }
// What is held is let go when the gamepad goes away, or when something opens.
sent.length = 0; set(PADS.jump, true); p.axes[0] = 1; pad.step(0.1); p.connected = false; pad.step(0.1); assert.deepEqual(sent, ['jump down', 'jump up']); assert.deepEqual(input.pad, [0, 0]); p.connected = true; pad.step(0.1); sent.length = 0; fire('gamepaddisconnected'); assert.deepEqual(sent, ['jump up'], 'pulled out'); assert.deepEqual(input.pad, [0, 0]); fire('gamepadconnected'); p.axes[0] = 0; set(PADS.jump, false); pad.step(0.1);
{ const button = (x, y) => ({ clicks: 0, closest: () => null, getBoundingClientRect: () => ({ x, y, width: 40, height: 40 }), focus() { document.activeElement = this; }, click() { this.clicks++; } }), list = [button(0, 0), button(0, 60), button(60, 60)]; open = [{ querySelectorAll: () => list, contains: e => list.includes(e) }]; globalThis.document = { ...globalThis.document, activeElement: null, hidden: false };
  sent.length = 0; const tap = n => { set(n, true); pad.step(0.02); set(n, false); pad.step(0.02); }; tap(13); assert.equal(document.activeElement, list[0]); tap(13); assert.equal(document.activeElement, list[1]); tap(15); assert.equal(document.activeElement, list[2]); tap(0); assert.equal(list[2].clicks, 1); tap(1); tap(9); assert.deepEqual([back, shut], [1, 1]); assert.deepEqual(sent, [], 'nothing else happens meanwhile'); }
// A book: nobody walks or looks round, pages turn, the cross up and down goes to its buttons, and there left and right go along them.
{ const button = x => ({ closest: () => null, getBoundingClientRect: () => ({ x, y: 0, width: 40, height: 40 }), focus() { document.activeElement = this; }, click() {} }), bar = [button(0), button(60)], leaves = []; let woken = 0; document.activeElement = null; open = null; sent.length = 0;
  book = { boxes: [{ querySelectorAll: () => bar, contains: e => bar.includes(e) }], leaf: by => leaves.push(by), wake: () => woken++ }; const tap = n => { set(n, true); pad.step(0.02); set(n, false); pad.step(0.02); }, was = [...turned], near = zoomed, went = [back, shut];
  p.axes = [1, 0, 1, 0]; pad.step(0.1); assert.deepEqual(input.pad, [0, 0], 'walks off while you read'); assert.deepEqual(turned, was); p.axes = [0, 0, 0, 0]; for (const n of [5, 4, 15, 14]) tap(n); assert.deepEqual(leaves, [1, -1, 1, -1]); assert.equal(zoomed, near); assert.equal(document.activeElement, null);
  tap(13); assert.equal(document.activeElement, bar[0]); assert.equal(woken, 1); tap(15); assert.equal(document.activeElement, bar[1]); assert.equal(leaves.length, 4); tap(5); assert.equal(leaves.length, 5); tap(1); tap(9); assert.deepEqual([back, shut], went.map(n => n + 1)); assert.deepEqual(sent, []); book = null; }
console.log(`gamepad: ${Object.keys(PADS).length} buttons, two sticks, and the cross through what is open`);
