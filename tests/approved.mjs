// The owner has said yes to every character's look as it is now. When this fails, nothing is wrong with the code: ask them, see docs/guide.md, 加一位角色.
import assert from 'node:assert/strict';
import { looks, records, missing, say } from '../tools/approve.mjs';

const m = missing(looks(), records()); assert(!m.length, '\n' + m.map(say).join('\n\n'));
// The rule itself: a changed model, a new one without gates, one with all of them, and one that only lacks the hair.
const four = ['body', 'head', 'hair'].map(gate => ({ who: 'new', gate })), done = { who: 'new', gate: 'finished', model: 'b' };
assert.deepEqual(missing({ old: 'a' }, [{ who: 'old', gate: 'earlier', model: 'a' }]), []);
assert.deepEqual(missing({ old: 'b' }, [{ who: 'old', gate: 'earlier', model: 'a' }]).map(x => x[1]), ['finished']);
assert.deepEqual(missing({ new: 'b' }, []).map(x => x[1]), ['body', 'head', 'hair', 'finished']);
assert.deepEqual(missing({ new: 'b' }, [...four, done]), []);
assert.deepEqual(missing({ new: 'b' }, [...four.slice(0, 2), done]).map(x => x[1]), ['hair']);
for (const r of records()) { assert(r.gate === 'earlier' || r.message, `${r.who}, ${r.gate}: which message was the yes?`); assert(!/@|"/.test(r.shown), 'nothing private in docs/approvals.json'); }
console.log(`${Object.keys(looks()).length} looks, each with the owner's yes`);
