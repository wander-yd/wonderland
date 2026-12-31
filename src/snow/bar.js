// 手上拿着工具時畫面下方的按鈕：鏟子的堆雪、拍平、挖，刀的一刀一刀、來回推，還有放下。
// The buttons under the picture while you hold a tool, the shovel or the kitchen knife: which way it works, and putting it down. R goes through the ways (src/keys.js).
import { icon } from '../icons.js';
import { say } from '../words.js';
import { capOf, follow } from '../keys.js';

// box: #shovel or #knife. tool: { held, way, choose(id), put() }, without put there is no button for it, ways: { id: { zh, icon } }. focus(): gives the keys back to the picture. free(): false while the picture is for something else.
export function createBar({ box, tool, ways: all, focus = () => {}, free = () => true }) {
  const add = (pic, zh, run) => { const b = document.createElement('button'), s = document.createElement('span'); b.type = 'button'; say(s, zh); b.append(icon(pic), s); b.addEventListener('click', () => { run(); focus(); }); box.append(b); return b; };
  const ways = Object.entries(all).map(([id, w]) => [id, add(w.icon, w.zh, () => tool.choose(id))]), key = document.createElement('kbd'); follow(() => { key.textContent = capOf('tool'); }); box.append(key); if (tool.put) add('close', '放下', () => tool.put()); let was = '';
  return { step() { const on = tool.held && free(), now = on + tool.way; if (now === was) return; was = now; box.hidden = !on; document.body.classList.toggle('tool', on); for (const [id, b] of ways) b.setAttribute('aria-pressed', tool.way === id); } };
}
