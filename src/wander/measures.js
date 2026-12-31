// Wander 原本的模型量出來的資料：身材、換衣服時留着的部分、布料、頭和頭髮。衣櫃和捏角色用。
// What Wander's own model measures, and what its parts are: for the closet, the finish and the character creator. What the fields mean is in src/people/usual.js.
import { PERSON, ARM, LEG, HEAD, onHead, wider } from '../people/usual.js';
import { smoothstep } from '../maths.js';

export default {
  body: { head: 1.475, skull: [0.231, 0.119, 0.130], throat: [0.037, 0.020, -0.048], skin: '#edd1c2', arm: wider(ARM, 1.18), leg: wider(LEG, 1.12), foot: { w: 0.045, f: 0.174, b: 0.070 }, grip: [-0.018, -0.010, 1.65],
    torso: [[1.431, 0.056, 0.019, -0.082], [1.400, 0.077, 0.027, -0.099], [1.377, 0.131, 0.044, -0.108], [1.349, 0.161, 0.061, -0.113], [1.303, 0.163, 0.084, -0.112], [1.202, 0.155, 0.111, -0.098], [1.100, 0.145, 0.120, -0.079], [1.013, 0.143, 0.123, -0.075], [0.932, 0.150, 0.119, -0.086], [0.854, 0.155, 0.117, -0.084], [0.796, 0.155, 0.112, -0.076]] },
  stands: { sole: 0.025, top: 0.205 },
  // His extension is part of him, not of his jacket.
  keep: m => HEAD.has(m.name) || m.name === 'flow' || m.name === 'skin' || (m.name === 'neck' ? (b, x, y) => y > 1.381 : m.name === 'flat' && onHead),
  mark: ['flow'],      // his long extension
  // 可以改：穿某套衣服時手放高一點或低一點，公分。手陷進布料就加大，浮在上面就減小。
  reach: { jacket: [4, 12, 4], hoodie: [2, 12, 0], uniform: [2, 10, 0], gown: [9, 24, 0, 6], dress: [7, 18, 0], knit: [3, 12, 0], coat: [7, 18, 2], yukata: [6, 18, 4], pyjamas: [3, 12, 0], reading: [7, 18, 6], apron: [5, 12, 0] },
  finish: { ...PERSON, slit: 'hair', flow: 'locks', shirt: 'cotton', hood: 'cotton', jacket: 'canvas', sleeve: 'canvas', leg: 'canvas', bag: 'canvas', shoe: 'plain', trim: 'plain' },
  head: { files: ['wander/wander'], art: 'wander/', shut: 'shut.webp', chin: 1.4602, crown: 1.6766, half: 0.0604, back: -0.0714, front: 0.0879, skin: '#f1dccf' },
  hair: { zh: '蓬鬆短髮', tint: { second: '#a99bb5', gain: 1.5, streak: ([, g, b]) => smoothstep(0.08, 0.3, (b - g) / (b + 1e-4)) }, chains: { solo: ['hairF', 'hairB', 'hairL', 'hairR'], ahoge: 1 } },
  // 可以改：用哪幾段真人錄影坐下（sit）和起身（rise），名字在 src/people/sittings.js；數字是錄影裡的人一開始離椅子的方向轉了幾度。pace 是快慢，1 是原本的速度，0.8 就慢一點。
  sits: { sit: ['sit0-13', 'sit80-14', 'sit95-14', 'sit130-14'], rise: 'rise-13' },
  // 可以改：躺下時用哪一種真人姿勢（src/people/lying/recordings.js 裏的名字），腿和手可以換成別的姿勢的。
  // tape: 躺下時落在床上的長帶子，掛在哪根骨頭上（carry）。
  lying: { pose: 'b3', tape: { names: /^flow$/, carry: 'chest', gap: 0.035, join: 0.12 } },
  // 可以改：坐著時照哪一個真人的樣子（src/people/seated/recordings.js 裏的名字），每種座位一排：sit 椅子和沙發，pad 大靠墊，bag 懶骨頭，bench 窗邊長椅，tub 浴缸，low 地上的坐墊。
  // 第一個管身體和腿，手也先照它；手放不好就依序試後面的手勢。~sL、~sR 是兩腿一起斜向左、右。round：上背最多比下背多彎幾度，太大就像駝背。
  seated: { round: 9, sit: ['between', 'up2', '23_09@1.3', '23_01@0.7', '14_28@5.1', '14_28@14.5', '13_05@32.9', 'forward', '14_36@4.2', 'forward2'], pad: ['13_04@34.4', '14_30@19.1', 'up2', '22_03@0.8', 'between'], bag: ['thighs', '23_09@1.3', 'between', '14_27@16.9'], bench: ['19_12@7.9', 'up', '22_03@0.8', 'up2', '14_29@4.7', '14_27@16.9', '14_32@4.5'], tub: ['22_03@0.8', 'up2', '19_12@7.9', 'slouch', '23_01@0.7', '18_12@5.4', 'elbows'], low: ['14_27@6.0', 'up2', '19_12@7.9', 'forward2'] },
  // The outfit whose shoulders are one skin with the body, the file that holds them and what it was made of: tools/shoulders.mjs.
  joined: { outfit: 'jacket', under: { shirt: 'jacket' }, file: new URL('./shoulder.bin', import.meta.url).href, from: ['./wander.json'].map(f => new URL(f, import.meta.url).href) },
  hand: () => import('../live/hand-shape.js').then(m => m.default),
};
