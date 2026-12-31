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
  // 可以改：用哪幾段真人錄影坐下（sit）和起身（rise），名字在 src/people/sittings.js；數字是錄影裡的人一開始離椅子的方向轉了幾度。pace 是快慢，1 是原本的速度，0.8 就慢一點。
  sits: { sit: ['sit0-143b', 'sit50-14', 'sit95-14', 'sit130-14'], rise: 'rise-143b', pace: { sit: 0.95, rise: 0.72 } },
  // 可以改：躺下時用哪一種真人姿勢（src/people/lying/recordings.js 裏的名字），腿和手可以換成別的姿勢的。
  lying: { pose: 's4', arms: { L: 's1' }, tape: { names: /^ribbon$/, carry: 'hips', gap: 0.032 } },
  // 可以改：坐著時照哪一個真人的樣子（src/people/seated/recordings.js 裏的名字），每種座位一排：sit 椅子和沙發，pad 大靠墊，bag 懶骨頭，bench 窗邊長椅，tub 浴缸，low 地上的坐墊。
  // 第一個管身體和腿，手也先照它；手放不好就依序試後面的手勢。~sL、~sR 是兩腿一起斜向左、右。round：上背最多比下背多彎幾度，太大就像駝背。
  seated: { round: 9, sit: ['14_30@4.2~sL', '14_30@4.2', '23_09@1.3', 'slouch', 'between', 'up2', '14_28@14.5', 'forward2', '15_10@6.6'], pad: ['14_28@14.5', '14_30@4.2', 'back2', '13_02@23.9'], bag: ['15_10@6.6', '23_09@1.3', '23_01@0.7'], bench: ['back2', '114_06@1.1', '13_04@5.5', 'folded', '13_02@23.9', '14_28@14.5', '14_30@19.1', '83_11@0.4'], tub: ['114_06@1.1', 'back2', '13_04@5.5', 'folded', '14_27@16.9', '14_28@14.5', 'clasp', '14_31@4.2', 'back-left'], low: ['22_03@0.8', '14_36@4.2', 'back2', '13_04@5.5'] },
  hand: { parts: ['body'], long: 0.1237,
    joints: [[0.001, -0.016, 0.019], [-0.003, -0.042, 0.029], [-0.004, -0.062, 0.034], [0.0147, -0.052, 0.029], [0.016, -0.083, 0.039], [0.0137, -0.1, 0.0435], [0.0177, -0.054, 0.015], [0.0156, -0.085, 0.0225], [0.0079, -0.102, 0.025], [0.0166, -0.054, 0.002], [0.0134, -0.083, 0.0055], [0.0038, -0.097, 0.007], [0.0131, -0.053, -0.011], [0.0077, -0.076, -0.01], [0.0027, -0.089, -0.0095]],
    tips: [[-0.004, -0.083, 0.041], [0.0103, -0.115, 0.0465], [-0.0013, -0.122, 0.028], [-0.0084, -0.111, 0.0085], [-0.013, -0.101, -0.009]] },
};
