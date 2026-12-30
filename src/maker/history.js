// 捏角色和換衣服的「復原、重做」。
// Undo and redo for how somebody looks and what they wear, each person by themselves. It lasts as long as the page is open.
//
//   const h = createHistory({ now: id => state, put: (id, state) => {} });      a state is anything that JSON can write
//   h.note(id, kind)      before a change. The same kind again within a moment belongs to the same step, so one pull at a slider is one step. '' is always a step of its own
//   h.undo(id), h.redo(id)      say whether there was one. h.can(id): { undo, redo }. h.forget(id)
// 可以改：MOST 是最多退回幾步，MOMENT 是拉滑桿時停多久（毫秒）就算下一步。
const MOST = 60, MOMENT = 900;
export function createHistory({ now, put, clock = () => performance.now() }) {
  const all = new Map(), of = id => all.get(id) ?? all.set(id, { back: [], ahead: [], kind: '', at: -Infinity }).get(id), text = id => JSON.stringify(now(id));
  // What is the same as now is no step: a choice that was refused, or changed back by hand.
  const last = (id, list) => { const is = text(id); while (list.at(-1) === is) list.pop(); return list; };
  const step = (from, to) => id => { const h = of(id), list = last(id, h[from]); if (!list.length) return false; h[to].push(text(id)); h.kind = ''; put(id, JSON.parse(list.pop())); return true; };
  return {
    note(id, kind = '') { const h = of(id), at = clock(), same = kind && kind === h.kind && at - h.at < MOMENT; h.at = at; h.kind = kind; if (same) return; h.back.push(text(id)); h.back.splice(0, h.back.length - MOST); h.ahead = []; },
    undo: step('back', 'ahead'), redo: step('ahead', 'back'),
    can: id => { const h = all.get(id); return { undo: !!h && last(id, h.back).length > 0, redo: !!h && last(id, h.ahead).length > 0 }; },
    forget(id) { all.delete(id); },
  };
}

// The two buttons beside front, back and face, and the keys Ctrl+Z, Ctrl+Shift+Z and Ctrl+Y while a page of theirs is open.
export function addHistory({ menu, history, who, icon, say }) {
  const here = part => part === 'look' || part === 'wear', go = what => { const id = who(); if (id && history[what](id)) menu.refresh(); };
  menu.add({ place: 'stage', on: (page, part) => here(part), when: () => !!who(), kind: 'own', build() {
    const make = (what, zh, keys) => { const b = say(say(document.createElement('button'), zh, 'aria-label'), zh, 'title'); b.type = 'button'; b.dataset.do = what; b.setAttribute('aria-keyshortcuts', keys); b.append(icon(what)); b.addEventListener('click', () => go(what)); return b; };
    const box = document.createElement('div'), both = [make('undo', '復原', 'Control+Z Meta+Z'), make('redo', '重做', 'Control+Shift+Z Control+Y Meta+Shift+Z')]; box.className = 'undo'; box.append(...both);
    // Greyed, not disabled: a button that is disabled under the keyboard loses the keyboard.
    return [box, () => { const can = history.can(who()); for (const b of both) b.setAttribute('aria-disabled', !can[b.dataset.do]); }];
  } });
  addEventListener('keydown', e => {
    // By the letter, as everywhere else; by its place only where the keyboard writes other letters.
    const z = /^[a-z]$/i.test(e.key) ? /z/i.test(e.key) : e.code === 'KeyZ' && (e.ctrlKey || e.metaKey), y = e.ctrlKey && (/^[a-z]$/i.test(e.key) ? /y/i.test(e.key) : e.code === 'KeyY');
    if (!menu.isOpen || !here(menu.part) || !(e.ctrlKey || e.metaKey) || e.altKey || !z && !y || e.target.matches?.('[type=text],textarea')) return;
    e.preventDefault(); go(e.shiftKey || y ? 'redo' : 'undo');
  });
}
