// 每位角色的 measures.js 共用的東西：一般的手臂和腿、頭有哪些部分，還有每一項是什麼意思。
// What the measures of the people have in common, and what each field of a measures.js says.
//
//   body     the measures clothes are made to (src/wardrobe/bodies.js)
//   stands   sole: how thick the soles they were modelled on are; top: how far the top of the head is above its joint
//   keep     which parts of the model stay on under other clothes: a part => true, false, or a test (bone, x, y, z) of its points. Head, hair, hands, and what belongs to the person
//   reach    where the hands rest over thick clothes, by outfit (src/wardrobe/reach.js). lies: the same for their own outfit while it hangs from its own bones
//   lying    how they lie: { pose, legs, arms } from src/people/lying/poses.js, and tape: long ribbons that fall with them (src/people/lying/hair.js)
//   seated   how they sit: for each kind of seat the recordings to try, from src/people/seated/recordings.js (src/people/seated/posture.js). round: how far a back may bend
//   finish   what each part is made of, by its name (src/finish/finish.js)
//   head     files, art, shut: the model, its folder and the picture with closed eyes. chin, crown: heights. half: half the width above the ears. back, front: how deep. skin: the face's skin colour in its picture (src/maker/heads.js)
//   joined   shoulders on which sleeve and body are one skin (src/people/shoulder.js, made by tools/shoulders.mjs). outfit: only in this one. file: where they are. from: the models they were made of. under: { shirt: 'jacket' }, what never shows beneath the back of what, so it can't come out there. Not all have it
//   mark     parts that are this character's own mark, which a new person built on them does not have (src/maker/newcomers.js). Not all have some
//   hand     where the joints of the fingers are, the left hand hanging, in metres from the wrist: joints, three a finger from the thumb to the little one, and tips. parts: the parts of the model that are the hand. long: how far
//            down its furthest point is. Or a function that loads a file which also says what every point follows (src/live/hand-shape.js). Used by src/live/fingers.js
//   hair     zh: its name in the creator. tint: the colours it has by itself. chains: how it swings on somebody else
export const ARM = [[0, 0.036, 0.040, 0.042], [0.5, 0.030, 0.034, 0.034], [1, 0.027, 0.029, 0.030], [1.4, 0.027, 0.029, 0.030], [2, 0.019, 0.022, 0.022]];
export const LEG = [[0, 0.030, 0.027, 0.030, 0.036], [0.4, 0.040, 0.029, 0.024, 0.052], [0.7, 0.047, 0.033, 0.030, 0.058], [1, 0.041, 0.038, 0.046, 0.044], [1.5, 0.055, 0.050, 0.067, 0.048], [2, 0.063, 0.060, 0.075, 0.068]];
export const wider = (rows, k) => rows.map(([a, ...r]) => [a, ...r.map(v => v * k)]);
export const PERSON = { face: 'face', portrait: 'face', ear: 'face', neck: 'skin', skin: 'skin', hair: 'hair' };
export const HEAD = new Set(['face', 'ear', 'hair', 'inner', 'slit', 'bangs', 'sidehair', 'fronthair', 'hairline']), onHead = b => /^(head|neck|hair|ahoge)/.test(b), hand = b => /^(hand|finger|thumb|lowerArm)/.test(b);
