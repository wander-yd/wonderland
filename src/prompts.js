// 角落的小按鈕：你在這裏可以做什麼。
// What you can do right here (sit, switch a lamp, wave at someone): small buttons in the corner, out of the way of whoever you are.
// Each says its name for a few seconds when you stop beside something new, and is then only its key, or on a touch screen its picture. The mouse on it brings the name back.
import { icon } from './icons.js';

const NAMED = 3.5;                                                       // seconds the name stays
const PICS = { letgo: 'hand', use: 'seat' };

// box: #acts. Its buttons are filled in elsewhere: a text in the first span, and hidden while there is nothing to do.
// ways(): 'auto', 'always' (names stay) or 'hidden' (never a name). faces(id): whether you look towards it; from behind it shows no name yet.
export function createPrompts({ box, player, ways, faces = () => true }) {
  const all = [...box.querySelectorAll('button')].map(b => { const p = { b, text: '', left: 0, pic: '' }; draw(p, PICS[b.id]); return p; });
  function draw(p, pic) { if (pic === p.pic) return; p.pic = pic; p.b.querySelector('.icon')?.remove(); p.b.append(icon(pic)); }
  return {
    pic(id, name) { draw(all.find(p => p.b.id === id), name); },
    // The names once more: somebody looks for the way out.
    again() { for (const p of all) p.left = NAMED; },
    step(dt) {
      for (const p of all) {
        const text = p.b.hidden ? '' : p.b.firstElementChild.textContent; if (text !== p.text) { p.text = text; p.left = NAMED; }
        const named = !!text && (ways() === 'always' || ways() === 'auto' && p.left > 0 && player.speed < 0.3 && faces(p.b.id)); if (named) p.left -= dt; p.b.classList.toggle('named', named);
      }
    },
  };
}
