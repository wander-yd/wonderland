// 換解析度時不重做畫布：畫布保持最大的那一張，只用左下角的一塊，再放大到整個畫面。
// The canvas keeps its size while the resolution changes. A new size makes the browser throw the canvas away with all its buffers and make another one, which
// is a late picture or two at the beginning and the end of every walk. Here only a corner of it is drawn on, and the page stretches that corner over the screen.
//
//   const sized = steady(view)      to view.width and view.height it answers what is in use, so nobody else has to know
//   sized.anew()                    the next size is made for real: the window has changed, or somebody chose a resolution to stay
//   spare(view)                     how many rows of the canvas above the picture are not in use, for whoever copies the picture from it
const P = globalThis.HTMLCanvasElement?.prototype, own = k => Object.getOwnPropertyDescriptor(P, k), all = new WeakMap();
export const spare = view => all.get(view)?.() ?? 0;
export function steady(view) {
  const real = { width: own('width'), height: own('height') }, used = { width: view.width, height: view.height }, whole = k => real[k].get.call(view); let fresh = true;
  const make = () => { fresh = false; for (const k in real) if (whole(k) !== used[k]) real[k].set.call(view, used[k]); };
  // Half a point more than fits, or a line of what lies beside the corner would shine in at its edge.
  const stretch = () => { const by = k => whole(k) === used[k] ? 1 : whole(k) / used[k] * (1 + 0.5 / used[k]), x = by('width'), y = by('height'); view.style.transformOrigin = '0 100%'; view.style.transform = x === 1 && y === 1 ? '' : `scale(${x},${y})`; };
  // three.js always sets the width and then the height.
  for (const k in real) Object.defineProperty(view, k, { configurable: true, enumerable: true, get: () => used[k], set(v) { used[k] = Math.max(1, Math.floor(v)); if (k === 'width') return; if (fresh || used.width > whole('width') || used.height > whole('height')) make(); stretch(); } });
  all.set(view, () => whole('height') - used.height); return { anew() { fresh = true; } };
}
