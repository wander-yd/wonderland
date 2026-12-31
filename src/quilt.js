// 躺在床上時，選要不要蓋被子：按 T（也是坐在地上的鍵）、按右下角的按鈕，或點被子。
// Whether you lie under the blanket or with it folded back at your feet. The choice is remembered. Those who live here cover themselves; who shares a bed with you shares the blanket, too.
import { t } from './words.js';
import { choice } from './kept.js';

const TEXT = { on: '掀開被子', off: '蓋上被子' };

// covers: src/covers.js. free(): false while the picture is for something else.
export function createQuilt({ button, prompts, rest, covers, sound = () => {}, free = () => true, done = () => {} }) {
  const wish = choice('quilt', ['on', 'off'], 'on'); let shown = null;
  const bed = () => free() && rest.seat && rest.share === 1 && !rest.up ? covers.over(rest.seat) : null;      // the boxes of the blanket you could lie under now
  const press = () => { if (!bed()) return false; wish.choose(wish.now === 'on' ? 'off' : 'on'); sound(); return true; };
  prompts.pic(button.id, 'quilt'); button.addEventListener('click', () => { press(); done(); });
  return {
    press, get bare() { return wish.now === 'off'; },
    // For point.js: the blanket itself.
    spots: () => { const b = bed(); return b ? [{ id: 'quilt', zh: TEXT[wish.now], box: b, use: press }] : []; },
    step() { const text = bed() ? TEXT[wish.now] : ''; if (text === shown) return; shown = text; button.hidden = !text; button.firstElementChild.textContent = text ? t(text) : ''; },
  };
}
