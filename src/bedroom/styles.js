// Wander 臥室有哪些佈置，以及記住選了哪個。
// The ways Wander's bedroom can look, as they stand round the compass.
// The first one is what you get until you choose. Same exports as src/room/styles.js.
import { createLooks, withLight } from '../looks.js';

// 可以改：第一個是預設的佈置，把想要的移到最前面就好。id 要和檔名一樣。已經選過的人，瀏覽器記住的優先。
export const styles = [{ id: 'maps', zh: '沒畫完的地圖' }, { id: 'cabin', zh: '木屋臥室' }];
export const { chosen, choose, picture } = createLooks('bedroom', styles, import.meta.url);
export const load = withLight(id => import(`./${id}.js`), id => import(`./${id}-light.js`), id => import(`./${id}-off.js`));

// The compass hangs on the west wall, on your right as you come in.
export const COMPASS = { at: [12.075, 1.5, 8.16], r: 0.13 };
// The spot just inside the door where the menu puts you. The previews are taken from the southwest corner.
export const DOORWAY = { at: [13.2, 3, 8.15], facing: 0.75 };
