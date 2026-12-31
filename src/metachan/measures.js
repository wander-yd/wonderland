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
  // 可以改：用哪幾段真人錄影坐下（sit）和起身（rise），名字在 src/people/sittings.js；數字是錄影裡的人一開始離椅子的方向轉了幾度。pace 是快慢，1 是原本的速度，0.8 就慢一點。
  sits: { sit: ['sit0-114', 'sit80-113'], rise: 'rise-114' },
  // 可以改：躺下時用哪一種真人姿勢（src/people/lying/recordings.js 裏的名字），腿和手可以換成別的姿勢的。
  lying: { pose: 'b7' },
  // 可以改：坐著時照哪一個真人的樣子（src/people/seated/recordings.js 裏的名字），每種座位一排：sit 椅子和沙發，pad 大靠墊，bag 懶骨頭，bench 窗邊長椅，tub 浴缸，low 地上的坐墊。
  // 第一個管身體和腿，手也先照它；手放不好就依序試後面的手勢。~sL、~sR 是兩腿一起斜向左、右。round：上背最多比下背多彎幾度，太大就像駝背。
  seated: { round: 6, sit: ['clasp~sL', 'back2', '114_06@1.1', 'forward2~sL', '22_19@0.9~sL', '14_30@4.2'], pad: ['easy', '13_04@5.5', 'folded', '13_04@34.4'], bag: ['clasp', '13_04@5.5', 'folded', 'forward', '114_06@1.1'], bench: ['forward', 'folded', '114_06@1.1', '14_30@19.1', '22_19@0.9', '14_28@14.5'], tub: ['forward', 'clasp', 'folded', '114_06@1.1', '14_30@19.1', '22_19@0.9', '13_04@5.5'], low: ['clasp', 'between', '23_09@1.3', '23_01@0.7'] },
  hand: { parts: ['hands'], long: 0.1258,
    joints: [[0.005, -0.014, 0.019], [0.012, -0.038, 0.033], [0.016, -0.053, 0.035], [0.0232, -0.052, 0.022], [0.0291, -0.084, 0.031], [0.0304, -0.1, 0.0335], [0.0232, -0.054, 0.011], [0.0312, -0.09, 0.0185], [0.0339, -0.108, 0.0205], [0.0229, -0.054, 0.001], [0.0307, -0.089, 0.006], [0.0325, -0.106, 0.007], [0.0227, -0.053, -0.01], [0.0283, -0.083, -0.009], [0.0287, -0.096, -0.008]],
    tips: [[0.018, -0.071, 0.0375], [0.0312, -0.115, 0.036], [0.0354, -0.125, 0.0227], [0.0339, -0.121, 0.0077], [0.0292, -0.108, -0.0073]] },
};
