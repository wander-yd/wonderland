// Lets long work take turns with the picture. `await turn()` between two pieces of it goes straight on while there is time left, and otherwise waits for its next turn.
let share = 40, since = 0;
const line = new MessageChannel(), next = []; line.port1.onmessage = () => { since = performance.now(); next.shift()?.(); if (!next.length) line.port1.unref?.(); };
line.port1.unref?.();                                     // in a test: Node may end, except while someone waits for their turn
// Lets the browser do something else first. A timer would add 4 ms each time.
export const breathe = () => new Promise(k => { next.push(k); line.port1.ref?.(); line.port2.postMessage(0); });
// After the next picture is drawn, or a little later on a page that is not in view and draws none.
const drawn = () => new Promise(k => { let done = false; const go = () => { if (!done) { done = true; breathe().then(k); } }; requestAnimationFrame(go); setTimeout(go, 250); });

export const turn = () => performance.now() - since < share ? undefined : share < 40 ? drawn() : breathe();
// From now on the picture comes first: a few milliseconds of each frame.
export const gently = () => { share = 5; };
export { drawn as nextPicture };
