// Your own expression: in the menu, and the keys 5 to 8; some have only the menu. The same one again, or 9, lets go of it.
import { keyOf } from '../keys.js';

export const FEEL = [['smile', '微笑'], ['surprise', '驚訝'], ['sad', '難過'], ['angry', '生氣'], ['laugh', '大笑'], ['shy', '害羞'], ['proud', '得意']], BY_KEY = ['smile', 'surprise', 'sad', 'angry', 'plain'];

// face: the face of whoever you are, or null when it can't do this yet.
export function addFaces({ menu, face, posing = () => false }) {
  const feel = v => { const f = face(); if (!f) return; f.feel = v === f.feel || v === 'plain' ? null : v; menu.refresh(); };
  menu.add({ is: 'mood', kind: 'words', bare: true, zh: '你的表情', when: () => !!face(), options: () => [['plain', '自然'], ...FEEL], get: () => face()?.feel ?? 'plain', set: feel });
  addEventListener('keydown', e => { if (e.repeat || e.ctrlKey || e.metaKey || e.altKey || e.target.type === 'text' || posing()) return; const k = keyOf(e); if (BY_KEY.includes(k)) feel(k); });
}
