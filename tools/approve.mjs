// node tools/approve.mjs <who> <gate> <message> "<what was shown>" : writes down that the owner said yes to a character's look. Without arguments: who still needs one.
// Gates: body, head, hair, finished. message: the id or link of the owner's own message. No names, quotes or anything else private: this file is public.
// A head on trial (src/people/newer.js) has a folder without a person.js and is not counted here: nobody sees it who didn't choose it. When it becomes the standard its files move to the character's folder, and then it needs its yes.
// tests/approved.mjs fails while a character's model differs from the one the owner said yes to, so a changed look can't slip in unseen.
import { readFileSync, writeFileSync, existsSync, globSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { fileURLToPath, pathToFileURL } from 'node:url';

export const GATES = { body: 'the bare body in grey', head: 'the bald head in grey, then with its colours', hair: 'the hair', finished: 'the finished still' };
const ROOT = fileURLToPath(new URL('../', import.meta.url)), FILE = ROOT + 'docs/approvals.json';
export const records = () => JSON.parse(readFileSync(FILE, 'utf8'));
// A character is a folder with a person.js and a model. The .bin files are made from the .json, so they don't count.
export const looks = () => Object.fromEntries(globSync('src/*/person.js', { cwd: ROOT }).map(f => f.replaceAll('\\', '/').split('/')[1]).sort().map(who => [who, globSync(`src/${who}/**/*.{json,webp,png}`, { cwd: ROOT }).map(f => f.replaceAll('\\', '/')).sort()]).filter(([, files]) => files.length).map(([who, files]) => { const h = createHash('sha256'); for (const f of files) h.update(f).update('\0').update(readFileSync(ROOT + f)); return [who, h.digest('hex').slice(0, 16)]; }));
// What is missing, as [who, gate, why]. "earlier" stands for a look that was in the house before this list began.
export function missing(now, list) {
  const out = [];
  for (const [who, mark] of Object.entries(now)) {
    const own = list.filter(r => r.who === who), old = own.some(r => r.gate === 'earlier'), last = own.findLast(r => r.gate === 'finished' || r.gate === 'earlier');
    if (!old) for (const gate of ['body', 'head', 'hair']) if (!own.some(r => r.gate === gate)) out.push([who, gate, 'never shown and accepted']);
    if (!last) out.push([who, 'finished', 'never shown and accepted']); else if (last.model !== mark) out.push([who, 'finished', `the model changed after the yes of ${last.on}`]);
  }
  return out;
}
export const say = ([who, gate, why]) => `${who}: the owner's yes to ${GATES[gate]} is missing (${why}). PUT IT ON THE LIST FOR THE OWNER'S WEEKEND, don't merge it and go on with the rest, that says a yes is needed: show ${GATES[gate]} from the front, half turned, the side and the back beside the sheet and the last version, with every difference that is left (docs/guide.md, 加一位角色). After the yes: node tools/approve.mjs ${who} ${gate} <their message> "<what was shown>"`;

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const [who, gate, message, shown] = process.argv.slice(2), now = looks(), list = existsSync(FILE) ? records() : [];
  if (!who) { const m = missing(now, list); console.log(m.length ? m.map(say).join('\n\n') : 'every look has its yes'); process.exit(m.length ? 1 : 0); }
  if (!GATES[gate] || !message || !shown) { console.log('node tools/approve.mjs <who> <body|head|hair|finished> <message> "<what was shown>"'); process.exit(1); }
  if (gate === 'finished' && !now[who]) { console.log(`no model in src/${who}`); process.exit(1); }
  list.push({ who, gate, on: new Date().toISOString().slice(0, 10), message, shown, ...(gate === 'finished' ? { model: now[who] } : {}) }); writeFileSync(FILE, JSON.stringify(list, null, 1) + '\n'); console.log(`written: ${who}, ${gate}`);
}
