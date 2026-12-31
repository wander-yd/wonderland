// node tests/thumb.mjs : a finger on the left half of a phone walks only when it really goes somewhere, and never ends what you are at in one place, a seat or stroking Lumo (src/input.js).
import assert from 'node:assert/strict';
import './setup/bare.mjs';
globalThis.innerWidth = 400; const keys = {}; globalThis.addEventListener = (n, f) => { keys[n] = f; }; globalThis.document = { ...globalThis.document, addEventListener() {} };
const { createInput } = await import('../src/input.js');

const on = {}, el = { addEventListener(n, f) { on[n] = f; }, focus() {}, setPointerCapture() {} }, style = {}, stick = { style, firstElementChild: { style: {} }, classList: { toggle() {}, remove() {} } };
let turned = 0; const camera = { yaw: 0, look(x, y) { turned += Math.abs(x) + Math.abs(y); }, zoomBy() {} }, input = createInput(el, camera, stick);
const finger = (n, x, y, id = 1) => on['pointer' + n]({ pointerId: id, pointerType: 'touch', clientX: x, clientY: y }), going = () => { const { x, z, run } = input.read(1 / 60); return { far: Math.hypot(x, z), run }; };

// A thumb that rests and trembles stays where it is, and a tap shows no stick.
finger('down', 80, 500); assert.equal(+style.opacity || 0, 0); for (let i = 0; i < 200; i++) { finger('move', 80 + 9 * Math.sin(i), 500 + 9 * Math.cos(i * 1.7)); assert.equal(going().far, 0, 'a trembling thumb walks'); }
// Going on from there it walks, softly at first, and as fast as ever in the end. Back near the middle it stops without starting to look round.
turned = 0; finger('move', 80, 484); const first = going().far; assert(first > 0.02 && first < 0.35, `it starts with ${first.toFixed(2)}`); assert.equal(+style.opacity, 1);
finger('move', 80, 450); assert(going().far > 0.99 && !going().run); finger('move', 80, 410); assert(going().run); finger('move', 80, 496); assert.equal(going().far, 0); finger('move', 80, 450); assert(going().far > 0.99); finger('up', 80, 450); assert.equal(going().far, 0); assert.equal(turned, 0);
// At something in one place (a seat, stroking Lumo) every finger looks round, and one that was already down when you got up goes on looking.
let tried = 0; input.tried = () => tried++; input.stays = true; finger('down', 80, 500); finger('move', 160, 430); assert.equal(going().far, 0, 'a finger on the picture gets you up'); assert(turned > 0.2); input.stays = false; finger('move', 80, 400); assert.equal(going().far, 0); finger('up', 80, 400);
finger('down', 80, 500); finger('move', 80, 430); assert(going().far > 0.99); finger('up', 80, 430);
assert.equal(tried, 1, 'a drag to walk shows the way out once');
// A finger that walks already when it begins lets go there and then. The keys still walk, a tremble asks for nothing.
finger('down', 80, 500); finger('move', 80, 410); assert(going().run); input.stays = true; assert.deepEqual(going(), { far: 0, run: false }, 'the finger that was walking goes on'); assert.equal(+style.opacity, 0); finger('move', 90, 380); assert.equal(going().far, 0); finger('up', 90, 380);
finger('down', 80, 500); finger('move', 90, 505); finger('up', 90, 505); assert.equal(tried, 1); keys.keydown({ code: 'KeyW', timeStamp: 1, target: {}, preventDefault() {} }); assert(going().far > 0.99, 'the keys must still walk'); keys.keyup({ code: 'KeyW' }); input.stays = false;
console.log('thumb: rests without walking, starts softly, only looks round where you stay');
