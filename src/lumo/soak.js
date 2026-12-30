// Lumo 泡水會濕到哪裏。
// How far Lumo gets wet: he floats, so the water reaches as high on him as it stands above his paws. The rest is like everybody's (src/people/soak.js).
import { createSoak } from '../people/soak.js';

export const soakOf = ({ group, bones, crown }, soaked) => createSoak({ group, bones, reach: y => Math.min((y - group.position.y) / group.scale.y, crown[0] + 0.1), from: 0.05, to: 0.25 }, soaked);
