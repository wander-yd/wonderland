// 三個素體的關節位置。
// The shared bodies a character can stand on. at: where the joints are, barefoot, in metres (the right side mirrors the left).
// The measures for clothes are in src/wardrobe/bodies.js under `size`; the bodies themselves are in src/bases/<id>/ and are only fetched to be seen.
// A new base: add its folder, its row in bodies.js and its line here.
const J = (hips, spine, chest, neck, head, shoulder, upperArm, lowerArm, hand, upperLeg, lowerLeg, foot, toe) => {
  const at = { hips, spine, chest, neck, head }; for (const [n, p] of Object.entries({ shoulder, upperArm, lowerArm, hand, upperLeg, lowerLeg, foot, toe })) { at[n + 'L'] = p; at[n + 'R'] = [-p[0], p[1], p[2]]; } return at;
};
export const BASES = {
  a: { zh: '素體一', size: 'baseA', at: J([0, 0.997, 0.0055], [0, 1.0779, 0.0092], [0, 1.1809, 0.0055], [0, 1.4017, -0.0202], [0, 1.4752, -0.0092], [0.0239, 1.3778, -0.0221], [0.1104, 1.3557, -0.035], [0.1343, 1.1405, -0.0322], [0.183, 0.9436, 0.0063], [0.0653, 0.9823, 0.0074], [0.0552, 0.6125, 0.0166], [0.0598, 0.1214, -0.011], [0.0662, 0.0257, 0.114]) },
  b: { zh: '素體二', size: 'baseB', at: J([0, 0.8881, 0.014], [0, 0.9777, 0.014], [0, 1.1063, 0.0056], [0, 1.3721, -0.0308], [0, 1.4504, -0.014], [0.0392, 1.3385, -0.0336], [0.1678, 1.2994, -0.0476], [0.2036, 1.0644, -0.0548], [0.2674, 0.8434, 0.0263], [0.0853, 0.863, 0.0112], [0.0873, 0.4657, -0.0028], [0.0917, 0.0993, -0.0392], [0.0951, 0.0224, 0.0811]) },
  c: { zh: '素體三', size: 'baseC', at: J([0, 0.9097, 0.0084], [0, 1.002, 0.0252], [0, 1.114, 0.0224], [0, 1.3575, -0.0182], [0, 1.4303, -0.0056], [0.0266, 1.3337, -0.0196], [0.1288, 1.3099, -0.035], [0.1584, 1.0748, -0.0414], [0.2206, 0.8635, -0.0006], [0.0826, 0.8901, 0.0056], [0.061, 0.5122, -0.0028], [0.0579, 0.1214, -0.0239], [0.0644, 0.0258, 0.1004]) },
};
