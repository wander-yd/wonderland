// 全螢幕，和手機打橫、打直：「畫面」頁上的兩行。
// Full screen, and which way up a phone or tablet stays: two rows of the picture page.
//   A browser only holds the direction while the page fills the screen, so choosing one fills it first; leaving full screen lets go. The choice is kept and holds again next time.
//   The Android app always fills the screen and turns by itself when it is asked for app/turn/<way> (HouseActivity.java). The Windows app follows the page into full screen (Program.cs).
//   An iPhone lets no page do either, so there the rows are not shown.
import { choice } from './kept.js';

// Kept as: wide, tall, or auto, which follows how the phone is held.
export const TURNS = [['auto', '自動'], ['wide', '橫'], ['tall', '直']];
const WEB = { wide: 'landscape', tall: 'portrait' }, ANDROID = 'appassets.androidplatform.net';

export function addScreen({ menu, page = document, host = location.hostname, held = globalThis.screen?.orientation, touch = matchMedia('(pointer:coarse)').matches, ask = fetch, store }) {
  const app = host === ANDROID, turn = choice('turn', TURNS.map(([id]) => id), 'auto', store);
  const canFill = !app && !!page.fullscreenEnabled, canTurn = app || canFill && touch && !!held?.lock, full = () => !!page.fullscreenElement;
  const hold = async () => {
    if (app) { await ask('/app/turn/' + turn.now).catch(() => {}); return; }
    if (!canTurn || !full()) return;
    if (turn.now === 'auto') held.unlock(); else try { await held.lock(WEB[turn.now]); } catch { if (full()) turn.choose('auto'); }      // this device doesn't turn
  };
  const fill = async on => { try { if (on) await page.documentElement.requestFullscreen({ navigationUI: 'hide' }); else if (full()) await page.exitFullscreen(); } catch { /* the browser said no: the switch shows it */ } };
  page.addEventListener('fullscreenchange', () => { hold().then(menu.refresh); });
  menu.add({ is: 'full', kind: 'switch', zh: '全螢幕', when: () => canFill, get: full, set: fill });
  menu.add({ is: 'turn', kind: 'pick', zh: '螢幕方向', when: () => canTurn, options: TURNS, get: () => app || full() ? turn.now : 'auto', set: async id => { turn.choose(id); if (!app && id !== 'auto' && !full()) await fill(true); else await hold(); } });
  if (app && turn.now !== 'auto') hold();
}
