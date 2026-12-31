// 全部按鍵的清單。想換原本的按鍵，改這裏一行，遊戲、按鍵說明和畫面上的小按鈕就都跟着改。自己用的按鍵在選單裏換，不用改這裏。
// Every key, once. The game asks keyOf(event) or KEYS.<name>, the guide and the small buttons on the picture show capOf(name).
// The names are those of the key's place (KeyboardEvent.code), so they stay where they are on any keyboard. Never Ctrl (Ctrl+W closes the tab) and never F5 in USUAL.
// Each key may stand here once: `node tests/keys.mjs` checks that.
//
// KEYS is what holds now: USUAL, one of SETS, or a set of the player's own (src/keys-page.js). It changes while you play, so read it when you need it, and follow() what you show of it.
import { readData, write } from './kept.js';

export const USUAL = {
  ahead: ['KeyW', 'ArrowUp'], left: ['KeyA', 'ArrowLeft'], back: ['KeyS', 'ArrowDown'], right: ['KeyD', 'ArrowRight'],
  run: ['ShiftLeft', 'ShiftRight'], jump: ['Space'], crouch: ['KeyX'], prone: ['KeyZ'],
  // As Lumo in the air, run goes down as well as crouch, and ahead twice goes faster (src/input.js).
  use: ['KeyF'],                                                        // whatever is in front of you (src/use.js)
  floor: ['KeyT'],                                                      // sits down on the floor (src/floor.js); while you lie in bed, the blanket (src/quilt.js)
  tool: ['KeyR'],                                                       // the next way to use the shovel (src/snow/shovel.js)
  turnLeft: ['KeyQ'], turnRight: ['KeyE'], view: ['KeyV'], plan: ['KeyM'], names: ['KeyN'],
  wave: ['Digit1', 'Numpad1'], talk: ['Digit2', 'Numpad2'], hug: ['Digit3', 'Numpad3'], along: ['Digit4', 'Numpad4'], hand: ['KeyG'],
  smile: ['Digit5', 'Numpad5'], surprise: ['Digit6', 'Numpad6'], sad: ['Digit7', 'Numpad7'], angry: ['Digit8', 'Numpad8'], plain: ['Digit9', 'Numpad9'],
  say: ['Enter', 'NumpadEnter'], pose: ['KeyP'], photo: ['KeyH'], people: ['KeyC'], odd: ['KeyB'], observe: ['KeyO'], guide: ['Slash'], menu: ['Escape'],
};
// 可以改：現成的按鍵組。只寫和 USUAL 不同的鍵。
export const SETS = { usual: {}, ctrl: { crouch: 'ControlLeft', floor: 'KeyX' } };
export const OWN = ['mine', 'second'], FIXED = ['menu'];                // the player's own sets; and what always stays, so that there is a way back

// What can be a key of one's own. Tab walks through the buttons, and the rest belongs to the browser or the computer.
export const allowed = code => typeof code === 'string' && /^(Key[A-Z]|Digit\d|Numpad\w+|Arrow\w+|Shift\w+|Control\w+|Space|Enter|Backspace|Minus|Equal|Bracket\w+|Backslash|Semicolon|Quote|Backquote|Comma|Period|Slash|Intl\w+|Insert|Delete|Home|End|Page\w+)$/.test(code);
// A whole table: USUAL with the first key of some names changed. Whoever had that key before loses it.
export function tableOf(changes) {
  const own = {}, taken = new Set(); for (const [name, code] of Object.entries(changes ?? {})) if (USUAL[name] && !FIXED.includes(name) && allowed(code) && !taken.has(code)) { own[name] = code; taken.add(code); }
  return Object.fromEntries(Object.entries(USUAL).map(([name, codes]) => [name, [...own[name] ? [own[name]] : codes.slice(0, 1).filter(c => !taken.has(c)), ...codes.slice(1).filter(c => !taken.has(c))]]));
}

export const KEYS = tableOf({}), byCode = new Map(), followers = new Set();
const PAD = 'pad:';                                                    // what src/gamepad.js sends instead of a key: pad:jump
function lay(table) { byCode.clear(); for (const name in USUAL) { KEYS[name] = table[name]; for (const c of table[name]) byCode.set(c, name); byCode.set(PAD + name, name); } for (const f of followers) f(); }
export const keyOf = e => byCode.get(e.code) ?? null;
export const codesOf = name => [...KEYS[name], PAD + name];
export const follow = f => { followers.add(f); f(); };                  // runs now, and after every change

// --- which set, and the player's own ---
const kept = () => { const d = readData('keys'); return d && typeof d === 'object' ? d : {}; }, known = id => id in SETS || OWN.includes(id);
let state = null;
function load() { const d = kept(); state = { v: 1, set: known(d.set) ? d.set : 'usual', own: {} }; for (const id of OWN) if (d.own?.[id] && typeof d.own[id] === 'object') state.own[id] = d.own[id]; }
const changesOf = id => SETS[id] ?? state.own[id] ?? {}, settle = () => { write('keys', state); lay(tableOf(changesOf(state.set))); };
export const sets = {
  get now() { return state.set; }, get own() { return OWN.includes(state.set); }, get changed() { return Object.keys(changesOf(state.set)).length > 0; },
  // The first time, a set of your own begins as the one you had.
  choose(id) { if (!known(id)) return; if (OWN.includes(id) && !state.own[id]) state.own[id] = { ...changesOf(state.set) }; state.set = id; settle(); },
  // Gives a name another key. Whoever had that key gets the old one in exchange, so that nothing is ever without. Says who that was.
  change(name, code) {
    if (!sets.own || !USUAL[name] || FIXED.includes(name) || !allowed(code) || KEYS[name][0] === code) return null;
    const was = KEYS[name][0], other = Object.keys(KEYS).find(n => n !== name && KEYS[n][0] === code), own = { ...state.own[state.set], [name]: code }; if (other) own[other] = was;
    for (const n in own) if (own[n] === USUAL[n][0]) delete own[n];
    state.own[state.set] = own; settle(); return other ?? null;
  },
  reset() { if (sets.own) { state.own[state.set] = {}; settle(); } },
  load() { load(); lay(tableOf(changesOf(state.set))); },
};
sets.load();

// --- Ctrl as a key ---
const isCtrl = c => /^Control/.test(c), WITH = ['ahead', 'left', 'back', 'right', 'run', 'jump', 'use', 'turnLeft', 'turnRight'];
export const usesCtrl = () => Object.values(KEYS).some(l => l.some(isCtrl));
// Whether a press is meant for the browser, for undo or for the button that has the keyboard, and not for the game. Where Ctrl is a key of the game, you can also walk while you hold it.
const pressed = e => /^(Space|Enter|NumpadEnter)$/.test(e.code) && !!e.target?.closest?.('button,input,a,select,label');
export const chord = e => !!(pressed(e) || e.metaKey || e.altKey || e.ctrlKey && !(usesCtrl() && (isCtrl(e.code) || WITH.includes(keyOf(e)))));

// --- what is printed on them ---
const CAPS = { Space: '空白鍵', Escape: 'Esc', Slash: '?', Enter: '↵', NumpadEnter: '↵', ArrowUp: '↑', ArrowDown: '↓', ArrowLeft: '←', ArrowRight: '→', Minus: '-', Equal: '=', BracketLeft: '[', BracketRight: ']', Backslash: '\\', Semicolon: ';', Quote: "'", Backquote: '`', Comma: ',', Period: '.', Delete: 'Del', Insert: 'Ins', PageUp: 'PgUp', PageDown: 'PgDn', Backspace: '⌫' };
export const printed = c => c === undefined ? '–' : CAPS[c] ?? c.replace(/^(Key|Digit)/, '').replace(/^Numpad/, 'Num ').replace(/^Control.*/, 'Ctrl').replace(/^Shift.*/, 'Shift');
// 可以改：手把上每個按鈕做什麼，照標準手把的號碼：0 到 3 是右邊四個按鈕（下、右、左、上），6、7 是扳機，8、9 是中間兩個，12 到 15 是十字鍵（上、下、左、右）。
export const PADS = { jump: 0, crouch: 1, use: 2, view: 3, tool: 6, run: 7, plan: 8, menu: 9, wave: 12, floor: 13, prone: 14, photo: 15 };
const ARROWS = { 12: '↑', 13: '↓', 14: '←', 15: '→' }, BUTTONS = {
  xbox: ['A', 'B', 'X', 'Y', 'LB', 'RB', 'LT', 'RT', '⧉', '☰'], sony: ['✕', '○', '□', '△', 'L1', 'R1', 'L2', 'R2', 'Share', 'Options'], nintendo: ['B', 'A', 'Y', 'X', 'L', 'R', 'ZL', 'ZR', '−', '+'],
};
let pad = null;                                                        // the gamepad in your hands: 'xbox', 'sony', 'nintendo', or null
export const padNow = () => pad;
export function holding(kind) { if (kind === pad) return; pad = kind; for (const f of followers) f(); }
export const buttonOf = (n, kind = pad) => ARROWS[n] ?? (BUTTONS[kind] ?? BUTTONS.xbox)[n];
// What is printed on the first key of a name, or on its button while you hold a gamepad; src/words translates it.
export const capOf = (name, by = pad) => by && name in PADS ? buttonOf(PADS[name], by) : printed(KEYS[name][0]);
// Fills in <kbd data-key="use"> on the page. said: puts it into the language people read.
export function labelKeys(said = s => s, page = document) { for (const e of page.querySelectorAll('kbd[data-key]')) e.textContent = said(capOf(e.dataset.key)); }
