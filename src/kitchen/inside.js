// 櫃子和抽屜裏面的東西：等屋子開好了才慢慢準備。
// Makes the inside of the cupboards into something to draw, with its baked light, the daylight, the lamps and the everyday colours.
import { drawShapes } from '../draw.js';
import { mixInto } from '../lamps/mix.js';
import { bytes } from '../bytes.js';
import { turn } from '../turns.js';

// dress(group): the daylight on it. Gives { prepare(), lamps }: lamps is one of the parts of createLamps (src/lamps/lamps.js).
export function createInside({ scene, sharp, dress }) {
  let mix = null, off = new Set(), learned = null;
  const show = async () => { if (!mix || !off.size && !learned) return; learned ??= import('../lamps/nooks-light.js').then(m => mix.learn(m.default)); await learned; mix.switch(off); };
  return {
    lamps: { switch(names) { off = new Set(names); show().catch(e => { learned = null; console.warn('The lamps in the cupboards did not switch:', e); }); } },
    async prepare() {
      const [{ buildNooks }, { default: light }, { everydayColours }] = await Promise.all([import('./kitchen.js'), import('./nooks-light.js'), import('../festive/everyday.js')]);
      await turn(); const shapes = buildNooks(); await turn(); const group = drawShapes(shapes, sharp, light, 'kitchen/nooks'), daily = everydayColours(shapes.groups, true), own = new Map(); group.visible = false; await turn();
      for (const m of group.children) if (daily.has(m.name)) own.set(m, m.geometry.attributes.color.array.slice());
      mix = mixInto(group.userData.lights, bytes(light.data)); await show(); await dress(group); await turn(); scene.add(group);
      return { group, moves: shapes.moves, daily(on) { for (const [m, list] of own) { const { color } = m.geometry.attributes; color.array.set(on ? daily.get(m.name) : list); color.needsUpdate = true; } } };
    },
  };
}
