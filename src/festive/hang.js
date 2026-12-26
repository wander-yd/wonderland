// 把節日裝飾掛上去、拿下來。
// Puts the decorations up and takes them down. They have baked light of their own,
// so the house looks the same with and without them.
import { drawShapes, drawGlows } from '../draw.js';
import { chosen, choose, known } from './styles.js';
import { mixInto } from '../lamps/mix.js';
import light from './light.js';

export function hangFestive({ scene, house, sharp, wish }) {
  const group = drawShapes(house.festive, sharp, light, 'festive'), mix = mixInto(group.userData.lights, Uint8Array.from(atob(light.data), c => c.charCodeAt(0))); group.add(drawGlows({ glows: [], strings: house.strings })); scene.add(group);
  const f = { now: known(wish) ? wish : chosen(), set(id) { if (!known(id)) return; f.now = id; choose(id); show(); }, group, mix }, show = () => { group.visible = f.now === 'christmas'; };
  show(); return f;
}
