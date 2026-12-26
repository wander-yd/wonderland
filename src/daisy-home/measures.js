// Daisy 原本的模型量出來的資料：身材、換衣服時留着的部分、布料、頭和頭髮。衣櫃和捏角色用。
// What Daisy's own model measures, and what its parts are: for the closet, the finish and the character creator. What the fields mean is in src/people/usual.js.
import { PERSON, ARM, LEG, hand } from '../people/usual.js';
import { smoothstep } from '../maths.js';

export default {
  body: { repaint: true, head: 1.451, skull: [0.206, 0.092, 0.127], throat: [0.026, 0.019, -0.034], skin: '#a38073', arm: ARM, leg: LEG, foot: { w: 0.043, f: 0.142, b: 0.072 }, grip: [-0.012, -0.005, 1],
    torso: [[1.425, 0.036, 0.030, -0.045], [1.40, 0.062, 0.038, -0.052], [1.375, 0.098, 0.050, -0.058], [1.35, 0.116, 0.064, -0.061], [1.30, 0.108, 0.098, -0.063], [1.25, 0.101, 0.115, -0.060], [1.18, 0.088, 0.102, -0.050], [1.12, 0.086, 0.100, -0.044], [1.05, 0.106, 0.104, -0.052], [0.97, 0.127, 0.099, -0.070], [0.90, 0.130, 0.095, -0.066]] },
  stands: { sole: 0.05, top: 0.179 },
  keep: m => ['face', 'ear', 'scalp', 'nape', 'hairback', 'front', 'under', 'hair', 'flat', 'braid', 'gold', 'leather'].includes(m.name) || m.name === 'silver' && ((b, x, y) => y > 1.40) || m.name === 'lace' && ((b, x, y, z) => y > 1.36 && z > 0) || m.name === 'body' && ((b, x, y) => hand(b) && y < 0.99 || y > 1.385 && Math.abs(x) < 0.066),
  // 可以改：穿某套衣服時手放高一點或低一點，公分。手陷進布料就加大，浮在上面就減小。
  reach: { jacket: [3, 12, 0, 8], hoodie: [0, 8, 0], uniform: [0, 10, 0, 8], gown: [7, 18, 0, 11], dress: [5, 14, 0, 8], knit: [2, 12, 0, 8], coat: [5, 14, 6, 8], yukata: [5, 0, 0, 8], pyjamas: [2, 13, 0, 8], reading: [4, 14, 0, 8], apron: [5, 10, 0, 8] },
  finish: { ...PERSON, body: 'skin', scalp: 'skin', nape: 'skin', front: 'hair', under: 'hair', hairback: 'hair', braid: 'locks', coat: 'cotton', sleeve: 'cotton', hood: 'cotton', rib: 'cotton', top: 'cotton', shorts: 'cotton', coatin: 'plain', sleevein: 'plain', hoodin: 'plain', boot: 'plain', sole: 'plain', strap: 'plain', leather: 'leather', ribbon: 'silk' },
  head: { files: ['daisy-home/base'], art: 'daisy-home/', shut: 'shut.webp', chin: 1.4454, crown: 1.6298, half: 0.0699, back: -0.0737, front: 0.0860, skin: '#ab897b' },
  hair: { zh: '編髮', tint: { second: '#a82f55', gain: 1.05, streak: ([r, g]) => smoothstep(0.1, 0.18, r) * smoothstep(0.7, 0.86, 1 - g / (r + 1e-4)) }, chains: { bob: 6, braid: 3 } },
};
