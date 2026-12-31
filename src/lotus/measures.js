// Lotus 原本的模型量出來的資料：身材、換衣服時留着的部分、布料、頭和頭髮。衣櫃和捏角色用。
// What Lotus's own model measures, and what its parts are: for the closet, the finish and the character creator. What the fields mean is in src/people/usual.js.
import { PERSON, ARM, HEAD, hand, wider } from '../people/usual.js';

export default {
  body: { head: 1.411, skull: [0.224, 0.106, 0.125], throat: [0.017, 0.015, -0.020], skin: '#f8e1d2', arm: wider(ARM, 0.946), leg: [[0, 0.028, 0.026, 0.028, 0.034], [0.4, 0.038, 0.027, 0.023, 0.049], [0.7, 0.045, 0.031, 0.028, 0.055], [1, 0.039, 0.036, 0.044, 0.042], [1.5, 0.052, 0.047, 0.072, 0.044], [2, 0.061, 0.057, 0.079, 0.059]], foot: { w: 0.036, f: 0.148, b: 0.050 }, grip: [-0.005, 0.003, 1.25],
    torso: [[1.368, 0.028, 0.019, -0.041], [1.344, 0.054, 0.019, -0.050], [1.326, 0.097, 0.025, -0.056], [1.302, 0.126, 0.038, -0.059], [1.255, 0.116, 0.076, -0.059], [1.213, 0.104, 0.108, -0.053], [1.151, 0.086, 0.097, -0.044], [1.064, 0.080, 0.093, -0.034], [0.959, 0.120, 0.094, -0.061], [0.892, 0.123, 0.092, -0.061], [0.859, 0.122, 0.091, -0.059]] },
  stands: { sole: 0.0156, top: 0.212 },
  keep: m => HEAD.has(m.name) || ['flat', 'neck'].includes(m.name) || m.name === 'skin' && hand,
  // 可以改：穿某套衣服時手放高一點或低一點，公分。手陷進布料就加大，浮在上面就減小。
  reach: { jacket: [1, 10, 0], hoodie: [2, 8, 0, 0, 5], uniform: [2, 0, 0], gown: [5, 16, 0, 6], dress: [3, 12, 0, 0, 4], knit: [0, 10, 0], coat: [3, 12, 0], yukata: [1, 10, 0], pyjamas: [0, 10, 0], reading: [2, 12, 0], apron: [4, 10, 0] },
  lies: { gown: { kneeUp: 0.16, hang: 6 } },      // her own gown, whose skirt has bones and lies flat on the lap
  bends: 'jacket',      // the part that creases at the elbows, under the arms and at the waist by itself
  finish: { ...PERSON, inner: 'hair', jacket: 'wool', skirt: 'wool', shirt: 'cotton', bow: 'satin', sock: 'knit', shoe: 'leather', lining: 'plain', cloth: 'silk', longskirt: 'silk', drape: 'silk', yoke: 'plain', wine: 'silk', satin: 'plain' },
  head: { files: ['lotus/six/her'], art: 'lotus/', shut: 'shut.webp', chin: 1.3883, crown: 1.6227, half: 0.0751, back: -0.0952, front: 0.0872, skin: '#fbe9da' },
  hair: { zh: '黑長直', tint: { main: '#30303c', ends: true }, chains: { back: [5, 3], lock: 2, wisp: 3 } },
  // 可以改：用哪幾段真人錄影坐下（sit）和起身（rise），名字在 src/people/sittings.js；數字是錄影裡的人一開始離椅子的方向轉了幾度。pace 是快慢，1 是原本的速度，0.8 就慢一點。
  sits: { sit: ['sit0-143a', 'sit80-113'], rise: 'rise-143a', pace: { rise: 0.85 } },
  // 可以改：躺下時用哪一種真人姿勢（src/people/lying/recordings.js 裏的名字），腿和手可以換成別的姿勢的。
  lying: { pose: 'b1', legs: ['b9', 0.75], arms: { R: 'b3', L: 'b7' } },
  // 可以改：坐著時照哪一個真人的樣子（src/people/seated/recordings.js 裏的名字），每種座位一排：sit 椅子和沙發，pad 大靠墊，bag 懶骨頭，bench 窗邊長椅，tub 浴缸，low 地上的坐墊。
  // 第一個管身體和腿，手也先照它；手放不好就依序試後面的手勢。~sL、~sR 是兩腿一起斜向左、右。round：上背最多比下背多彎幾度，太大就像駝背。
  seated: { round: 6, falls: true, sit: ['folded~sR', 'back2~sR', 'folded', '23_01@0.7', '14_28@14.5', '22_19@0.9', '114_06@1.1'], pad: ['easy', '19_12@7.9', 'knees', 'back2', '114_06@1.1'], bag: ['22_19@0.9', 'between', 'forward', 'forward2'], bench: ['19_12@7.9', 'knees', 'back', 'back2', '114_06@1.1', 'between', 'folded', '111_11@0.4'], tub: ['14_27@16.9', '19_12@7.9', 'back-right', '22_03@0.8', '14_36@4.2', 'clasp', 'beside', '14_31@4.2'], low: ['forward', 'easy', '13_03@16.6', 'knees'] },
  // The outfit whose shoulders are one skin with the body, the file that holds them and what it was made of: tools/shoulders.mjs.
  joined: { outfit: 'uniform', file: new URL('./shoulder.bin', import.meta.url).href, from: ['./six/her.json', './six/uniform.json'].map(f => new URL(f, import.meta.url).href) },
  hand: { parts: ['skin'], long: 0.1206,
    joints: [[0.003, -0.016, 0.019], [0.003, -0.039, 0.039], [-0.0015, -0.057, 0.048], [0.0195, -0.05, 0.029], [0.023, -0.074, 0.036], [0.0204, -0.089, 0.039], [0.0202, -0.053, 0.017], [0.0282, -0.087, 0.021], [0.0246, -0.102, 0.023], [0.0213, -0.053, 0.003], [0.0304, -0.085, 0.0035], [0.03, -0.101, 0.0045], [0.0222, -0.053, -0.01], [0.0337, -0.079, -0.0115], [0.0357, -0.092, -0.0115]],
    tips: [[-0.0065, -0.077, 0.052], [0.017, -0.104, 0.041], [0.0238, -0.119, 0.0245], [0.0295, -0.116, 0.005], [0.0362, -0.105, -0.0115]] },
};
