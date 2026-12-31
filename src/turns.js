// 把費時的工作切成小塊，和畫面輪流做。
// Lets long work take turns with the picture. `await turn()` between two pieces of it goes straight on while there is time left, and otherwise waits for its next turn.
let share = 40, since = 0, gentle = false; const LEAST = 5, MOST = 400, times = [];
const line = new MessageChannel(), next = []; line.port1.onmessage = () => { since = performance.now(); next.shift()?.(); if (!next.length) line.port1.unref?.(); };
line.port1.unref?.();                                     // in a test: Node may end, except while someone waits for their turn
// Lets the browser do something else first. A timer would add 4 ms each time.
export const breathe = () => new Promise(k => { next.push(k); line.port1.ref?.(); line.port2.postMessage(0); });
// After the next picture is drawn, or a little later on a page that is not in view and draws none.
const drawn = () => new Promise(k => { let done = false; const go = () => { if (!done) { done = true; breathe().then(k); } }; requestAnimationFrame(go); setTimeout(go, 250); });

export const turn = () => performance.now() - since < share ? undefined : gentle ? drawn() : breathe();
// From now on the picture comes first: a few milliseconds of each frame.
export const gently = () => { gentle = true; loading = false; share = LEAST; };
// While the house is still on its way in, whatever can wait does: enter() at the very beginning, until gently(). Tests never enter.
let loading = false; export const enter = () => { loading = true; }, entering = () => loading;
// Hears how long each picture took, in milliseconds. A slow device draws few of them, and the others would take minutes to arrive a few milliseconds at a time: there they get a third, and half where it is only a few pictures a second anyway.
export function pace(ms) {
  if (!gentle) return; times.push(ms); if (times.length > 3) times.shift(); const usual = Math.min(...times);
  share = usual < 50 ? LEAST : Math.min(MOST, usual / (usual < 100 ? 3 : 2)); if (times.length > 2 && usual >= 250) crawl();
}
// Settles once three pictures in a row took a quarter of a second or more, as without a graphics card. Then the others need not wait for each other: most of their time would go into waiting for a next picture.
let crawl; export const crawling = new Promise(k => { crawl = k; });
// Between two pictures sent to the graphics card: one in each frame, or as many as fit on a slow device.
export const nextPicture = () => share > LEAST ? turn() : drawn();

// Someone who takes their place is moved ahead by a second or two, so that hair and skirt hang still. n: how many steps.
// That happens at once, unless they are still out of sight: then the steps are held, and soaked() takes them little by little, for everyone who is on the way.
let held = null, coming = 0;
export const soak = (n, step) => { if (held) held.push([n, step]); else for (let i = 0; i < n; i++) step(); };
export const holdSoak = () => { held ??= []; coming++; };
export async function soaked() { while (held?.length) { const [n, step] = held.shift(); for (let i = 0; i < n; i++) { await turn(); step(); } } if (--coming < 1) { held = null; coming = 0; } }
// For work that a picture does itself, in pieces: runs `job` (a generator) for a few milliseconds and says whether it is finished. As long as nobody has asked for gentleness, on the way in and in tests, it is done at once.
export function piece(job, ms = 3) { const from = performance.now(); for (;;) { if (job.next().done) return true; if (gentle && performance.now() - from >= ms) return false; } }
