// 換解析度時畫布不重做，拷貝畫面的人也拿得到對的那一塊。
// node tests/steady.mjs : the canvas is made again only when it has to be, and whoever asks gets the size in use (src/steady.js).
import assert from 'node:assert/strict';
let made = 0;
globalThis.HTMLCanvasElement = class { #w = 300; #h = 150; style = {}; get width() { return this.#w; } set width(v) { made++; this.#w = v; } get height() { return this.#h; } set height(v) { made++; this.#h = v; } real() { return [this.#w, this.#h]; } };
const { steady, spare } = await import('../src/steady.js'), view = new HTMLCanvasElement(), sized = steady(view), to = (w, h) => { view.width = w; view.height = h; };      // as three.js does it: setDrawingBufferSize

to(589.5, 1309.5); assert.deepEqual([view.width, view.height, ...view.real(), view.style.transform, spare(view)], [589, 1309, 589, 1309, '', 0]);
made = 0; for (const k of [1, 1.25, 1, 1.5, 1.25]) to(393 * k, 873 * k);
assert.equal(made, 0, 'a walk begins and ends without a new canvas'); assert.deepEqual([view.width, view.height, spare(view)], [491, 1091, 218]);
const [, x, y] = view.style.transform.match(/scale\((.+),(.+)\)/).map(Number); assert(x * 491 >= 589 && x * 491 < 590 && y * 1091 >= 1309 && y * 1091 < 1310, 'the corner fills the screen'); assert.equal(view.style.transformOrigin, '0 100%');
to(393 * 1.5, 873 * 1.5); assert.equal(view.style.transform, '');
to(800, 873); assert.deepEqual(view.real(), [800, 873], 'something larger needs a larger one'); assert.equal(view.style.transform, '');
sized.anew(); to(400, 300); assert.deepEqual([...view.real(), view.style.transform], [400, 300, ''], 'made for real when it is to stay');
assert.equal(spare(new HTMLCanvasElement()), 0); console.log('steady: one canvas for every resolution of a walk');
