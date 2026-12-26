// Metachan 原本的模型量出來的資料：身材、換衣服時留着的部分、布料、頭和頭髮。衣櫃和捏角色用。
// What Metachan's own model measures, and what its parts are: for the closet, the finish and the character creator. What the fields mean is in src/people/usual.js.
import { PERSON, ARM, LEG, HEAD } from '../people/usual.js';

export default {
  body: { winged: true, head: 1.415, skull: [0.186, 0.089, 0.098], throat: [0.026, 0.023, -0.024], skin: '#fae3d1', arm: ARM, leg: LEG, foot: { w: 0.035, f: 0.137, b: 0.045 }, grip: [-0.005, 0.008, 1.35],
    torso: [[1.41, 0.036, 0.030, -0.038], [1.385, 0.058, 0.038, -0.048], [1.355, 0.098, 0.052, -0.060], [1.32, 0.127, 0.073, -0.070], [1.27, 0.125, 0.110, -0.072], [1.21, 0.119, 0.124, -0.070], [1.12, 0.101, 0.109, -0.062], [1.04, 0.103, 0.108, -0.062], [0.96, 0.127, 0.110, -0.085], [0.88, 0.147, 0.110, -0.100], [0.80, 0.150, 0.106, -0.098]] },
  stands: { sole: 0.009, top: 0.178 },
  keep: m => HEAD.has(m.name) || ['flat', 'neck', 'halo', 'glow', 'wing', 'hands'].includes(m.name),
  // 可以改：穿某套衣服時手放高一點或低一點，公分。手陷進布料就加大，浮在上面就減小。
  reach: { jacket: [0, 18, 6], hoodie: [2, 14, 6, 0, 4], uniform: [0, 6, 4], gown: [0, 22, 6], dress: [0, 14, 0], knit: [0, 16, 6], coat: [5, 20, 6], yukata: [5, 2, 6], pyjamas: [0, 16, 6], reading: [4, 18, 6], apron: [5, 14, 6] },
  finish: { ...PERSON, hands: 'skin', inner: 'hair', cloth: 'silk', skirt: 'silk', lining: 'plain', gold: 'metal' },
  head: { files: ['metachan/base'], art: 'metachan/', shut: 'shut.webp', chin: 1.4000, crown: 1.5898, half: 0.0620, back: -0.0765, front: 0.0765, skin: '#feeedd' },
  hair: { zh: '及腰長髮', tint: { main: '#eef0f8', ends: true }, chains: { back: [5, 4], lock: 2 } },
};
