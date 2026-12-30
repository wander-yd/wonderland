// 選單裏「放到桌面」：只在 Windows 程式裏出現。把角色送出木屋，也接回來。
// Sends someone out onto the desktop, and home again. Only the Windows app can do that (apps/windows/Shell.cs); elsewhere nothing is added.
// Whoever is outside is not in the house, so nobody is in two places. The app knows who is out: it may have been so before this house was opened.

// 可以改：誰可以到桌面上，和選單裏怎麼寫。
const ROWS = { daisy: '把 Daisy 放到桌面' };
export const ABLE = Object.keys(ROWS);
export function addDesk({ menu, crew, cast, life, app = globalThis.location?.hostname === 'wonderland.example' ? globalThis.chrome?.webview : null }) {
  if (!app) return null; let out = null;
  const place = who => {
    if (who && cast.who === who) return ask('home', who);      // you are them: the house may have been closed and opened since
    if (who === out) return; const was = out; out = who;
    if (was && crew.outside(was)) crew.away(was, false);
    if (out) { life.take(out); crew.away(out, true); }
    menu.refresh();
  };
  const ask = (what, who) => app.postMessage(who ? { desk: what, who } : { desk: what });
  app.addEventListener('message', ({ data }) => { if (data && 'desk' in data) place(ABLE.includes(data.desk) ? data.desk : null); });
  for (const id of ABLE) {
    menu.add({ tab: 'home', order: -1, kind: 'switch', zh: ROWS[id], when: () => cast.who !== id, get: () => out === id, set: () => { ask(out === id ? 'home' : 'out', id); } });
    menu.add({ tab: 'home', order: -1, kind: 'text', when: () => out === id, get: () => '木屋可以關掉。在角色上按右鍵，可以叫回家。' });
  }
  ask('?');
  return {
    get out() { return out; },
    // You have become the one who is outside: they come in, and it is you who has them now.
    changed() { if (out && cast.who === out) { const id = out; out = null; crew.away(id, false); ask('home', id); } },
  };
}
