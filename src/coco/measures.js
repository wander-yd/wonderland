// Coco 的模型量出來的資料：身材、換衣服時留着的部分、布料、頭和頭髮。衣櫃和捏角色用。
// What Coco's model measures, and what its parts are: for the closet, the finish and the character creator. What the fields mean is in src/people/usual.js.
import { PERSON, ARM, hand } from '../people/usual.js';

export default {
  body: { head: 1.394, skull: [0.206, 0.108, 0.125], throat: [0.032, 0.033, -0.034], skin: '#f9dfd2', arm: ARM, leg: [[0, 0.028, 0.027, 0.036, 0.033], [0.4, 0.038, 0.030, 0.035, 0.050], [0.7, 0.054, 0.036, 0.037, 0.067], [1, 0.045, 0.044, 0.051, 0.052], [1.5, 0.070, 0.056, 0.087, 0.054], [2, 0.078, 0.066, 0.092, 0.080]], foot: { w: 0.044, f: 0.168, b: 0.048 }, grip: [-0.012, -0.005, 1],
    torso: [[1.351, 0.036, 0.033, -0.036], [1.331, 0.064, 0.035, -0.044], [1.308, 0.108, 0.050, -0.056], [1.284, 0.118, 0.063, -0.061], [1.237, 0.107, 0.112, -0.062], [1.188, 0.114, 0.136, -0.057], [1.126, 0.100, 0.120, -0.045], [1.004, 0.112, 0.119, -0.050], [0.885, 0.155, 0.107, -0.083], [0.817, 0.155, 0.100, -0.078], [0.777, 0.152, 0.099, -0.070]] },
  stands: { sole: 0.045, top: 0.189 },
  // The sprout, the ears and what grows in the hair belong to Coco, whatever is worn.
  keep: m => ['face', 'ear', 'hair', 'ribbon', 'sprout', 'bloom'].includes(m.name) || m.name === 'skin' && ((b, x, y) => hand(b) && y < 0.99 || y > 1.33 && Math.abs(x) < 0.066),
  // 可以改：穿某套衣服時手放高一點或低一點，公分。手陷進布料就加大，浮在上面就減小。
  reach: { jacket: [1, 10, 0], hoodie: [2, 8, 0, 0, 5], uniform: [2, 0, 0], gown: [5, 16, 0, 6], dress: [3, 12, 0, 0, 4], knit: [0, 10, 0], coat: [3, 12, 0], yukata: [1, 10, 0], pyjamas: [0, 10, 0], reading: [2, 12, 0], apron: [4, 10, 0] },
  // 可以改：穿自己的外套時，手臂再張開幾度，手才不會插進外套。
  lies: { cardigan: { hang: 7 } },
  finish: { ...PERSON, ribbon: 'satin', blouse: 'cotton', bow: 'satin', skirt: 'wool', belt: 'plain', ruffle: 'cotton', cardigan: 'knit', rib: 'knit', lining: 'plain', sash: 'satin', sock: 'knit', sockbow: 'satin', shoe: 'leather', bag: 'canvas', strap: 'canvas' },
  head: { files: ['coco/base'], art: 'coco/', shut: 'shut.webp', chin: 1.3657, crown: 1.5751, half: 0.0738, back: -0.0836, front: 0.1011, skin: '#f9dfd2' },
  hair: { zh: '長鬈髮', tint: { main: '#4e3b38', ends: true }, chains: { back: [5, 4], lock: 3, wisp: 3 } },
};
