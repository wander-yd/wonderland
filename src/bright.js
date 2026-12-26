// 畫面亮度。整張畫面一起調亮或調暗，不影響屋子的燈。
// How bright the picture is, kept in this browser. The finished picture is changed as a whole, because the characters are not lit the way the house is.
const KEY = 'wonderland:brightness';
// 可以改：亮度滑桿的最暗、最亮和每格多少，100 是原本的亮度。
export const BRIGHT = { min: 40, max: 130, step: 5, plain: 100 };
export const sound = v => { v = Math.round(+v); return v >= BRIGHT.min && v <= BRIGHT.max ? v : BRIGHT.plain; };

export function createBright(view) {
  let now = BRIGHT.plain; try { now = sound(localStorage.getItem(KEY) ?? BRIGHT.plain); } catch { /* storage is off */ }
  const show = () => { view.style.filter = now === BRIGHT.plain ? '' : `brightness(${now / 100})`; }; show();
  return { get now() { return now; }, set(v) { now = sound(v); show(); try { localStorage.setItem(KEY, now); } catch { /* storage is off */ } } };
}
