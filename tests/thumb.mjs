// node tests/thumb.mjs : a finger on the left half of a phone walks only when it really goes somewhere, and never gets you up from a seat (src/input.js).
import assert from 'node:assert/strict';
import './setup/bare.mjs';
globalThis.innerWidth = 400; globalThis.addEventListener = () => {}; globalThis.document = { ...globalThis.document, addEventListener() {} };
const { createInput } = await import('../src/input.js');

const on = {}, el = { addEventListener(n, f) { on[n] = f; }, focus() {}, setPointerCapture() {} }, style = {}, stick = { style, firstElementChild: { style: {} }, classList: { toggle() {}, remove() {} } };
let turned = 0; const camera = { yaw: 0, look(x, y) { turned += Math.abs(x) + Math.abs(y); }, zoomBy() {} }, input = createInput(el, camera, stick);
const finger = (n, x, y, id = 1) => on['pointer' + n]({ pointerId: id, pointerType: 'touch', clientX: x, clientY: y }), going = () => { const { x, z, run } = input.read(1 / 60); return { far: Math.hypot(x, z), run }; };

// A thumb that rests and trembles stays where it is, and a tap shows no stick.
finger('down', 80, 500); assert.equal(+style.opacity || 0, 0); for (let i = 0; i < 200; i++) { finger('move', 80 + 9 * Math.sin(i), 500 + 9 * Math.cos(i * 1.7)); assert.equal(going().far, 0, 'a trembling thumb walks'); }
// Going on from there it walks, softly at first, and as fast as ever in the end. Back near the middle it stops without starting to look round.
turned = 0; finger('move', 80, 484); const first = going().far; assert(first > 0.02 && first < 0.35, `it starts with ${first.toFixed(2)}`); assert.equal(+style.opacity, 1);
finger('move', 80, 450); assert(going().far > 0.99 && !going().run); finger('move', 80, 410); assert(going().run); finger('move', 80, 496); assert.equal(going().far, 0); finger('move', 80, 450); assert(going().far > 0.99); finger('up', 80, 450); assert.equal(going().far, 0); assert.equal(turned, 0);
// On a seat every finger looks round, and one that was already down when you got up goes on looking.
input.seated = true; finger('down', 80, 500); finger('move', 160, 430); assert.equal(going().far, 0, 'a finger on the picture gets you up'); assert(turned > 0.2); input.seated = false; finger('move', 80, 400); assert.equal(going().far, 0); finger('up', 80, 400);
finger('down', 80, 500); finger('move', 80, 430); assert(going().far > 0.99); finger('up', 80, 430);
console.log('thumb: rests without walking, starts softly, looks round on a seat');
