// 拿着鏟子時畫面下方的按鈕：堆雪、拍平、挖、放下。
// The buttons under the picture while you hold the shovel: which way it works, and putting it down. R goes through the ways (src/keys.js).
import { icon } from '../icons.js';
import { say } from '../words.js';
import { capOf, follow } from '../keys.js';
import { WAYS } from './shovel.js';

// box: #shovel. focus(): gives the keys back to the picture. free(): false while the picture is for something else.
export function createBar({ box, shovel, focus = () => {}, free = () => true }) {
  const add = (pic, zh, run) => { const b = document.createElement('button'), s = document.createElement('span'); b.type = 'button'; say(s, zh); b.append(icon(pic), s); b.addEventListener('click', () => { run(); focus(); }); box.append(b); return b; };
  const ways = Object.entries(WAYS).map(([id, w]) => [id, add(w.icon, w.zh, () => shovel.choose(id))]), key = document.createElement('kbd'); follow(() => { key.textContent = capOf('tool'); }); box.append(key); add('close', '放下', () => shovel.put()); let was = '';
  return { step() { const on = shovel.held && free(), now = on + shovel.way; if (now === was) return; was = now; box.hidden = !on; document.body.classList.toggle('shovelling', on); for (const [id, b] of ways) b.setAttribute('aria-pressed', shovel.way === id); } };
}
