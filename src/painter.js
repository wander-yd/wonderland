// 在背景幫忙畫花紋，不卡住畫面。
// A worker that paints pictures (paint.js) beside the page. In: { i, from, name, w, h }. Out: { i, data }.
import * as house from './paint.js';
import * as kitchen from './kitchen/paint.js';
import * as brush from './brush.js';

onmessage = ({ data: { i, from, name, w, h } }) => { const data = { house, kitchen, brush }[from].fill(name, w, h); postMessage({ i, data }, [data.buffer]); };
