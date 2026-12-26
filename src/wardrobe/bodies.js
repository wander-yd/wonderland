// 每位角色的身材尺寸，裁衣服時用。
// The measures clothes are made to, for each figure: taken from its own model, at the size it was modelled in.
// torso: [height, half width, front, back]. arm: [0 shoulder .. 2 wrist, half width, front, back]. leg: [0 ankle .. 2 top, out, in, front, back].
// head: how high the head bone is in the model. skull: how high the top of the hair is above it, half its width there, and half its width beside the ears. throat: half width, front and back of the neck, 3 cm above its foot. winged: has wings of its own. repaint: its hands have gloves painted on, so under other clothes they are drawn in plain skin. skin: the colour of its skin. foot: half width, length in front of the ankle and behind it. grip: where the middle of the hand lies beside the line of the forearm, outwards and forwards, and how much wider than Daisy's a cuff has to be for it; wide cuffs hang round it.
import { PEOPLE } from '../people/all.js';
import { ARM, LEG, wider } from '../people/usual.js';

export const BODIES = {
  ...Object.fromEntries(PEOPLE.map(p => [p.id, p.measures.body])),
  // The shared base bodies (src/bases), barefoot, as they were made.
  baseA: { head: 1.4752, skull: [0.176, 0.080], skin: '#e6d5cd', arm: ARM, leg: [...LEG.slice(0, 4), [1.5, 0.055, 0.050, 0.076, 0.046], [2, 0.064, 0.060, 0.084, 0.062]], foot: { w: 0.044, f: 0.172, b: 0.050 },
    torso: [[1.430, 0.030, 0.020, -0.043], [1.405, 0.056, 0.020, -0.053], [1.385, 0.095, 0.026, -0.059], [1.360, 0.121, 0.040, -0.062], [1.310, 0.112, 0.080, -0.062], [1.266, 0.104, 0.114, -0.056], [1.200, 0.090, 0.103, -0.046], [1.108, 0.085, 0.098, -0.036], [0.997, 0.127, 0.099, -0.064], [0.927, 0.130, 0.097, -0.064], [0.892, 0.129, 0.096, -0.062]] },
  baseB: { head: 1.4504, skull: [0.221, 0.110], skin: '#eed9cf', arm: wider(ARM, 1.18), leg: wider(LEG, 1.12), foot: { w: 0.045, f: 0.174, b: 0.058 },
    torso: [[1.405, 0.055, 0.030, -0.068], [1.375, 0.078, 0.032, -0.085], [1.352, 0.131, 0.042, -0.096], [1.324, 0.161, 0.060, -0.105], [1.278, 0.163, 0.086, -0.109], [1.209, 0.155, 0.107, -0.101], [1.100, 0.140, 0.108, -0.082], [1.008, 0.132, 0.107, -0.070], [0.888, 0.146, 0.108, -0.085], [0.818, 0.157, 0.102, -0.087], [0.773, 0.159, 0.097, -0.078]] },
  // The fuller body: its chest is cut no deeper than the first one's.
  baseC: { head: 1.4303, skull: [0.220, 0.100], skin: '#ebd7cc', arm: wider(ARM, 1.08), leg: [...LEG.slice(0, 2), [0.7, 0.052, 0.036, 0.030, 0.060], [1, 0.045, 0.043, 0.047, 0.046], [1.5, 0.068, 0.056, 0.071, 0.057], [2, 0.076, 0.070, 0.082, 0.074]], foot: { w: 0.045, f: 0.174, b: 0.050 },
    torso: [[1.386, 0.038, 0.030, -0.048], [1.366, 0.060, 0.036, -0.056], [1.342, 0.112, 0.046, -0.064], [1.318, 0.136, 0.058, -0.071], [1.270, 0.122, 0.086, -0.078], [1.220, 0.116, 0.108, -0.074], [1.156, 0.106, 0.105, -0.066], [1.032, 0.108, 0.106, -0.062], [0.910, 0.148, 0.112, -0.088], [0.840, 0.157, 0.103, -0.093], [0.800, 0.157, 0.098, -0.080]] },
};
// The body imported clothes are taken to have been made on, until their own cloth says more (USUAL in open.js holds its joints).
export const PLAIN = { head: 1.411, skull: [0.249, 0.118, 0.139], throat: [0.031, 0.029, -0.024], skin: '#f8e1d2', arm: ARM, leg: LEG, foot: { w: 0.036, f: 0.148, b: 0.050 },
    torso: [[1.385, 0.042, 0.032, -0.045], [1.36, 0.066, 0.042, -0.055], [1.335, 0.112, 0.060, -0.062], [1.31, 0.133, 0.080, -0.068], [1.26, 0.125, 0.110, -0.072], [1.20, 0.118, 0.126, -0.070], [1.12, 0.108, 0.113, -0.062], [1.05, 0.116, 0.111, -0.070], [0.98, 0.138, 0.114, -0.090], [0.90, 0.150, 0.114, -0.100], [0.82, 0.152, 0.108, -0.098]] };
