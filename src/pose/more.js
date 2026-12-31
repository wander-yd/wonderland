// 新的擺法在存好的姿勢上多記的：名字、手勢、表情、貼着身體的手。
// What the new way of posing remembers about a saved pose besides the pose itself: its name, the shapes of the hands, a face, the hands that
// stay on the body, and which arms and head were set by hand. A saved pose is as it always was, { id, kind, sit, hip, q } (library.js), so the
// old way reads it. The rest stands in a list of its own, under the pose's id. An entry whose pose is gone is dropped.
//
//   withMore(library)   the same library, whose poses come with these: list, get, add, put, remove, follow
import { shelf } from '../shelf.js';
import { readData } from '../kept.js';
import { shape } from './hands.js';
import { readStick } from './stick.js';

const FEELINGS = ['smile', 'surprise', 'sad', 'angry', 'laugh', 'shy', 'proud'], MORE = ['name', 'hands', 'feel', 'stick', 'own'];
const isShape = v => typeof v === 'string' && /^\w+(\/half)?$/.test(v) && !!shape(v.split('/')[0]);
// What another version of the house, or another device, may have written. A wrong value is left out, and the rest stays.
export function readMore(m) {
  if (typeof m?.id !== 'string') return null; const { name, hands, feel, stick, own } = m, out = { id: m.id };
  if (typeof name === 'string' && name.trim()) out.name = name.slice(0, 30);
  if (hands && typeof hands === 'object') { const L = isShape(hands.L) ? hands.L : null, R = isShape(hands.R) ? hands.R : null; if (L || R) out.hands = { L, R }; }
  if (FEELINGS.includes(feel)) out.feel = feel;
  const mine = Array.isArray(own) ? ['L', 'R', 'head'].filter(o => own.includes(o)) : []; if (mine.length) out.own = mine;
  const stuck = readStick(stick); if (stuck) out.stick = stuck;
  return out;
}
// A pose without what stands in the other list, and that alone.
const split = p => { const pose = { ...p }, more = {}; for (const k of MORE) { if (pose[k] !== undefined && pose[k] !== null) more[k] = pose[k]; delete pose[k]; } return [pose, more]; };

export function withMore(library) {
  const { poses } = library, more = shelf('pose-more', readMore);
  // By what is stored, not by what this version can read: a pose made by a newer one keeps its entry.
  const drop = () => { const stored = readData('poses')?.list; if (Array.isArray(stored)) for (const { id } of more.list()) if (!poses.get(id) && !stored.some(p => p?.id === id)) more.remove(id); };      // poses.get: one that could not be stored is still there
  const whole = p => p && { ...p, ...more.get(p.id) };
  const keep = (id, rest) => { if (Object.keys(rest).length) return more.put({ id, ...rest }); if (more.get(id)) return more.remove(id); return true; };
  drop(); poses.follow(drop);
  return {
    ...library,
    poses: {
      list: () => poses.list().map(whole), get: id => whole(poses.get(id)),
      add(pose, info) { const [own, rest] = split(info); const made = poses.add(pose, own); keep(made.id, rest); return whole(made); },
      put(p) { const [pose, rest] = split(p); const kept = poses.put(pose); return keep(p.id, rest) && kept; },
      remove: id => poses.remove(id),
      follow(f) { const a = poses.follow(f), b = more.follow(f); return () => { a?.(); b?.(); }; },
    },
  };
}
