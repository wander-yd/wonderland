// 躺著時用到的骨頭：誰接在誰上面、多重、關節多緊。
// The bones that lying is worked out for: what hangs from what, and what each weighs. Shared by the files of this folder.
export const TREE = { hips: null, spine: 'hips', chest: 'spine', neck: 'chest', head: 'neck' };
for (const s of 'LR') Object.assign(TREE, { ['shoulder' + s]: 'chest', ['upperArm' + s]: 'shoulder' + s, ['lowerArm' + s]: 'upperArm' + s, ['hand' + s]: 'lowerArm' + s, ['upperLeg' + s]: 'hips', ['lowerLeg' + s]: 'upperLeg' + s, ['foot' + s]: 'lowerLeg' + s, ['toe' + s]: 'foot' + s });
export const NAMES = Object.keys(TREE), plain = n => n.replace(/[LR]$/, ''), sideOf = n => /[LR]$/.test(n) ? n.at(-1) : '';
export const NEXT = { upperArm: 'lowerArm', lowerArm: 'hand', upperLeg: 'lowerLeg', lowerLeg: 'foot' };
// Each part's share of the body's weight.
export const WEIGHT = { hips: 0.13, spine: 0.14, chest: 0.21, neck: 0.02, head: 0.065, shoulder: 0.004, upperArm: 0.028, lowerArm: 0.017, hand: 0.007, upperLeg: 0.125, lowerLeg: 0.045, foot: 0.013, toe: 0.002 };
// 可以改：每個關節多緊（數字越小越鬆，會往下垂得越多）。單位是每弧度幾牛頓米。
export const HOLD = { hips: 30, spine: 70, chest: 70, neck: 7, head: 7, shoulder: 40, upperArm: 6, lowerArm: 4, hand: 1.2, upperLeg: 16, lowerLeg: 9, foot: 5, toe: 2 };
