// Your own expression: a page of 動作 in the menu, and the keys 5 to 8; some have only the menu. The same one again, or 9, lets go of it.
const FEEL = [['smile', '微笑'], ['surprise', '驚訝'], ['sad', '難過'], ['angry', '生氣'], ['laugh', '大笑'], ['shy', '害羞'], ['proud', '得意']], KEY = { 5: 'smile', 6: 'surprise', 7: 'sad', 8: 'angry', 9: null };

// face: the face of whoever you are, or null when it can't do this yet.
export function addFaces({ menu, face, posing = () => false }) {
  const feel = v => { const f = face(); if (!f) return; f.feel = v === f.feel || v === 'plain' ? null : v; menu.refresh(); };
  menu.add({ tab: 'mood', kind: 'buttons', zh: '你的表情', when: () => !!face(), options: () => [['plain', '自然'], ...FEEL], get: () => face()?.feel ?? 'plain', run: feel });
  addEventListener('keydown', e => { if (e.repeat || e.ctrlKey || e.metaKey || e.altKey || e.target.type === 'text' || posing()) return; const k = /^(?:Digit|Numpad)([5-9])$/.exec(e.code)?.[1]; if (k) feel(KEY[k]); });
}
