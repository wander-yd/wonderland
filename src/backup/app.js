// 手機 App 裏沒有「下載」：檔案一塊一塊交給 App，由你選存在哪裏。
// The Android app can't download what a page made. It gives the page a line to itself (HouseActivity.java) and this hands a file over in pieces.
// Loaded together with the house, so that it is listening when the app calls. Only the app itself can send a message that comes from no window; the player on the television can't.
//
//   inApp()                         whether this is that app
//   await handOut(blob, name)       true, or false when nobody chose a place. Fails when it could not be written
const HOST = 'appassets.androidplatform.net', PIECE = 384 * 1024;      // a multiple of three, so that the pieces fit together as text
let line = null, answer = null; const here = globalThis.location?.hostname === HOST;
if (here) addEventListener('message', e => { if (e.source || e.origin || e.data !== 'wonderland:files' || !e.ports[0]) return; answer?.('the line was cut'); answer = null; line = e.ports[0]; line.onmessage = m => { const f = answer; answer = null; f?.(m.data); }; });

export const inApp = () => here;
const ask = text => new Promise(ok => { answer = ok; line.postMessage(text); });
const base64 = blob => new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(r.result.slice(r.result.indexOf(',') + 1)); r.onerror = () => no(r.error); r.readAsDataURL(blob); });
export async function handOut(blob, name) {
  if (!line) throw new Error('the app has not called yet'); const first = await ask('name:' + name); if (first === 'no') return false; let said = first;
  for (let at = 0; said === 'ok' && at < blob.size; at += PIECE) said = await ask('part:' + await base64(blob.slice(at, at + PIECE)));
  if (said === 'ok') said = await ask('end'); if (said !== 'ok') throw new Error('the phone could not write it: ' + said); return true;
}
