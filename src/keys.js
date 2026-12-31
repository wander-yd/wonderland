// 全部按鍵的清單。想換按鍵，改這裏一行，遊戲、按鍵說明和畫面上的小按鈕就都跟着改。
// Every key, once. The game asks keyOf(event) or KEYS.<name>, the guide and the small buttons on the picture show capOf(name).
// The names are those of the key's place (KeyboardEvent.code), so they stay where they are on any keyboard. Never Ctrl (Ctrl+W closes the tab) and never F5.
// Each key may stand here once: `node tests/keys.mjs` checks that.
export const KEYS = {
  ahead: ['KeyW', 'ArrowUp'], left: ['KeyA', 'ArrowLeft'], back: ['KeyS', 'ArrowDown'], right: ['KeyD', 'ArrowRight'],
  run: ['ShiftLeft', 'ShiftRight'], jump: ['Space'], crouch: ['KeyX'], prone: ['KeyZ'],
  // As Lumo in the air, run goes down as well as crouch, and ahead twice goes faster (src/input.js).
  use: ['KeyF'],                                                        // whatever is in front of you (src/use.js)
  quilt: ['KeyT'],                                                      // the blanket, while you lie in bed (src/quilt.js)
  tool: ['KeyR'],                                                       // the next way to use the shovel (src/snow/shovel.js)
  turnLeft: ['KeyQ'], turnRight: ['KeyE'], view: ['KeyV'], plan: ['KeyM'], names: ['KeyN'],
  wave: ['Digit1', 'Numpad1'], talk: ['Digit2', 'Numpad2'], hug: ['Digit3', 'Numpad3'], along: ['Digit4', 'Numpad4'], hand: ['KeyG'],
  smile: ['Digit5', 'Numpad5'], surprise: ['Digit6', 'Numpad6'], sad: ['Digit7', 'Numpad7'], angry: ['Digit8', 'Numpad8'], plain: ['Digit9', 'Numpad9'],
  say: ['Enter', 'NumpadEnter'], pose: ['KeyP'], photo: ['KeyH'], people: ['KeyC'], odd: ['KeyB'], observe: ['KeyO'], guide: ['Slash'], menu: ['Escape'],
};

const CAPS = { Space: '空白鍵', ShiftLeft: 'Shift', Escape: 'Esc', Slash: '?' }, byCode = new Map(Object.entries(KEYS).flatMap(([name, codes]) => codes.map(c => [c, name])));
export const keyOf = e => byCode.get(e.code) ?? null;
// What is printed on the first key of a name; src/words translates it.
export const capOf = name => { const c = KEYS[name][0]; return CAPS[c] ?? c.replace(/^(Key|Digit)/, ''); };
// Fills in <kbd data-key="use"> on the page.
export function labelKeys(page = document) { for (const e of page.querySelectorAll('kbd[data-key]')) e.textContent = capOf(e.dataset.key); }
