// Lotus 房間有哪些佈置，以及記住選了哪個。
// The ways Lotus's room can look, in the order the little picture turns through them.
// The first one is what you get until you choose.
import { createLooks, withLight } from '../looks.js';

// 可以改：第一個是預設的佈置，把想要的移到最前面就好。id 要和檔名一樣。已經選過的人，瀏覽器記住的優先。
export const styles = [{ id: 'study', zh: '黑鳳蝶書房' }, { id: 'water', zh: '蓮花水光' }, { id: 'snow', zh: '初雪' }];
export const { chosen, choose, picture } = createLooks('lotus-room', styles, import.meta.url);
export const load = withLight(id => import(`./${id}.js`), id => import(`./${id}-light.js`), id => import(`./${id}-off.js`));

// The picture with three butterflies hangs just inside the door, on the right.
export const PICTURE = { at: [4.35, 1.5, 8.27], w: 0.66, h: 0.3 };
// The spot just inside the door that it was taken from.
export const DOORWAY = { at: [4.4, 3, 8.95], facing: -0.85 };
