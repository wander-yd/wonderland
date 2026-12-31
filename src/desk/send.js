// 選單裏「放到桌面」：只在 Windows 程式裏出現。把角色送出木屋，也接回來。
// Sends someone out onto the desktop, and home again. Only the Windows app can do that (apps/windows/Shell.cs); elsewhere nothing is added.
// Whoever is outside is not in the house, so nobody is in two places. The app knows who is out: it may have been so before this house was opened.

// 可以改：誰可以到桌面上，和選單裏怎麼寫。可以同時幾位。
const ROWS = { daisy: '把 Daisy 放到桌面', lotus: '把 Lotus 放到桌面' };
export const ABLE = Object.keys(ROWS);
export function addDesk({ menu, crew, cast, life, app = globalThis.location?.hostname === 'wonderland.example' ? globalThis.chrome?.webview : null }) {
  if (!app) return null; const out = new Set();
  const place = now => {
    for (const id of ABLE) {
      if (now.includes(id) && cast.who === id) { ask('home', id); continue; }      // you are them: the house may have been closed and opened since
      if (now.includes(id) === out.has(id)) continue;
      if (out.delete(id)) { if (crew.outside(id)) crew.away(id, false); } else { out.add(id); life.take(id); crew.away(id, true); }
    }
    menu.refresh();
  };
  const ask = (what, who) => app.postMessage(who ? { desk: what, who } : { desk: what });
  app.addEventListener('message', ({ data }) => { if (Array.isArray(data?.desk)) place(data.desk); });
  for (const id of ABLE) menu.add({ tab: 'home', order: -1, kind: 'switch', zh: ROWS[id], when: () => cast.who !== id, get: () => out.has(id), set: () => { ask(out.has(id) ? 'home' : 'out', id); } });
  menu.add({ tab: 'home', order: -1, kind: 'text', when: () => out.size > 0, get: () => '木屋可以關掉。在角色上按右鍵，可以叫回家。' });
  ask('?');
  return {
    out,
    // You have become one who is outside: they come in, and it is you who has them now.
    changed() { const id = cast.who; if (out.delete(id)) { crew.away(id, false); ask('home', id); } },
  };
}
