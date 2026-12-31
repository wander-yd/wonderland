// Coco 的模型量出來的資料：身材、換衣服時留着的部分、布料、頭和頭髮。衣櫃和捏角色用。
// What Coco's model measures, and what its parts are: for the closet, the finish and the character creator. What the fields mean is in src/people/usual.js.
import { PERSON, ARM, HEAD, SEATED, hand, wider } from '../people/usual.js';

export default {
  body: { head: 1.426, skull: [0.182, 0.098, 0.113], throat: [0.025, 0.030, -0.031], skin: '#f9dfd2', arm: wider(ARM, 0.95), leg: [[0, 0.025, 0.024, 0.032, 0.029], [0.4, 0.034, 0.025, 0.031, 0.043], [0.7, 0.050, 0.031, 0.033, 0.058], [1, 0.041, 0.038, 0.045, 0.046], [1.5, 0.061, 0.050, 0.077, 0.048], [2, 0.069, 0.060, 0.086, 0.072]], foot: { w: 0.041, f: 0.157, b: 0.045, lift: 0.028 }, grip: [-0.012, -0.005, 1],
    torso: [[1.374, 0.036, 0.031, -0.036], [1.356, 0.060, 0.036, -0.043], [1.336, 0.101, 0.050, -0.054], [1.315, 0.112, 0.068, -0.059], [1.272, 0.103, 0.118, -0.058], [1.229, 0.104, 0.126, -0.053], [1.173, 0.091, 0.110, -0.041], [1.054, 0.113, 0.108, -0.045], [0.936, 0.139, 0.097, -0.074], [0.870, 0.139, 0.093, -0.070], [0.830, 0.136, 0.091, -0.063]] },
  seated: SEATED,
  stands: { sole: 0.045, top: 0.163 },
  // The sprout, the ears and what grows in the hair belong to Coco, whatever is worn.
  keep: m => HEAD.has(m.name) || ['sprout', 'bloom'].includes(m.name) || m.name === 'skin' && ((b, x, y) => hand(b) && y < 1.04 || y > 1.355 && Math.abs(x) < 0.062),
  // 可以改：穿某套衣服時手放高一點或低一點，公分。手陷進布料就加大，浮在上面就減小。
  reach: { jacket: [5, 10, 0], hoodie: [4, 9, 0, 0, 5], uniform: [5, 10, 0], gown: [7, 16, 0, 6], dress: [6, 12, 0, 0, 4], knit: [4, 10, 0], coat: [5, 12, 0], yukata: [5, 12, 0], pyjamas: [4, 10, 0], reading: [5, 12, 0], apron: [6, 10, 0] },
  // 可以改：穿自己的外套時，手臂再張開幾度，手才不會插進外套。
  lies: { cardigan: { hang: 7 } },
  finish: { ...PERSON, ribbon: 'satin', blouse: 'cotton', bow: 'satin', skirt: 'wool', belt: 'plain', ruffle: 'cotton', cardigan: 'knit', rib: 'knit', lining: 'plain', sash: 'satin', sock: 'knit', sockbow: 'satin', shoe: 'leather', bag: 'canvas', strap: 'canvas' },
  head: { files: ['coco/base'], art: 'coco/', shut: 'shut.webp', chin: 1.4006, crown: 1.5806, half: 0.069, back: -0.0698, front: 0.0892, skin: '#f9dfd2' },
  mark: ['sprout', 'bloom'],
  hair: { zh: '長鬈髮', tint: { main: '#4e3b38', ends: true }, chains: { back: [5, 4], lock: 4, wisp: 3 } },
  hand: { parts: ['skin'], long: 0.1186,
    joints: [[0.0003, -0.0037, 0.0174], [-0.0118, -0.0329, 0.0362], [-0.0124, -0.0575, 0.0394], [0.0201, -0.0524, 0.0273], [0.014, -0.0864, 0.0284], [0.0038, -0.1006, 0.0282], [0.0217, -0.0543, 0.013], [0.0149, -0.0911, 0.0127], [-0.0031, -0.1023, 0.0107], [0.022, -0.0539, -0.0019], [0.016, -0.0879, -0.0023], [-0.0053, -0.0944, -0.0043], [0.0211, -0.0523, -0.0159], [0.0162, -0.0796, -0.0159], [-0.0005, -0.0848, -0.0166]],
    tips: [[-0.0169, -0.0786, 0.0406], [-0.0093, -0.1136, 0.0273], [-0.0236, -0.108, 0.0086], [-0.025, -0.0963, -0.0059], [-0.0182, -0.0863, -0.017]] },
};
