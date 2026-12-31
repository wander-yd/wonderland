// 對話：記住每個人的前綴、上一個說話的人，還有說過的話。全部只存在這個瀏覽器裏。
// The conversation. You write every line yourself; nobody in the house ever says anything on their own. It is kept in this browser and sent nowhere.
//
//   talk.read(text)       who would say it, and what: { who, text, how } (tags.js)
//   talk.say(text)        says it. Returns the line { n, who, name, text, at }, or null for a tag alone, which only changes who speaks
//   talk.lines, talk.change(n, { who, text }), talk.remove(n), talk.clear()
//   talk.follow(f)        f(line) after a new line, f() after any other change
import { readData, write } from '../kept.js';
import { speaker, listOf, taken } from './tags.js';

// 可以改：最多留多少句，再多就從最舊的開始丟掉。
const MOST = 1000;
export const USUAL = [['last', '接著上一位'], ['me', '你扮演的那位']];

// people(): [{ id, zh, says }], everybody who can speak; says are the tags they have until you choose others (person.js). me(): who you are playing.
export function createTalk({ people, me, store, clock = Date.now }) {
  const set = { tags: {}, usual: 'last', bubbles: true, last: null, ...readData('chat', store) }; let lines = readData('chat-lines', store); lines = Array.isArray(lines) ? lines.filter(l => Number.isFinite(l?.n) && typeof l.text === 'string') : []; if (!set.tags || typeof set.tags !== 'object') set.tags = {};
  const followers = new Set(), tell = line => { for (const f of followers) f(line); }, keep = () => write('chat', set, store), there = id => people().some(p => p.id === id); let next = lines.reduce((n, l) => Math.max(n, l.n), 0) + 1, safe = true;
  const save = () => { lines = lines.slice(-MOST); safe = write('chat-lines', lines, store); }, nameOf = id => people().find(p => p.id === id)?.zh ?? id;
  const talk = {
    get lines() { return lines; }, get safe() { return safe; },        // safe: whether the browser kept the last line
    get tags() { return Object.fromEntries(people().map(p => [p.id, set.tags[p.id] ?? p.says ?? []])); },
    // Whoever speaks without a tag.
    get usual() { return set.usual === 'last' && there(set.last) ? set.last : me(); },
    get mode() { return set.usual; }, set mode(v) { set.usual = v; keep(); tell(); },
    get bubbles() { return set.bubbles; }, set bubbles(v) { set.bubbles = v; keep(); tell(); },
    read: (text, usual = talk.usual) => speaker(text, { tags: talk.tags, me: me(), usual }),
    pick(id) { set.last = id; keep(); tell(); },
    say(text, usual) {
      const { who, text: said, how } = talk.read(text, usual); if (how === 'forget') set.last = null; else if (how !== 'me' && (said || how === 'tag')) set.last = who; keep();
      if (!said) { tell(); return null; } const line = { n: next++, who, name: nameOf(who), text: said, at: clock() }; lines.push(line); save(); tell(line); return line;
    },
    change(n, { who, text }) { const l = lines.find(l => l.n === n); if (!l) return; if (who) { l.who = who; l.name = nameOf(who); } if (text) l.text = text; save(); tell(); },
    remove(n) { lines = lines.filter(l => l.n !== n); save(); tell(); }, clear() { lines = []; save(); tell(); },
    // Takes what was typed for somebody. Returns null, or who has one of these already: [id, tag].
    tag(id, typed) { const list = listOf(typed), has = taken(talk.tags, id, list); if (!has) { set.tags[id] = list; keep(); tell(); } return has; },
    follow(f) { followers.add(f); },
  };
  return talk;
}
