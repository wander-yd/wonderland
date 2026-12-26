// 存下玩家自己做的姿勢和動作。
// Saved poses, and motions made of poses. Kept in the player's own browser, and small: only turns and numbers.
//
// A pose: { id, kind: 'person' | 'lumo', sit, hip, q } (see person.js). A motion: { id, name, kind, pose, loop, speed, keys: [{ go, stay, hip, q }] }.
// go: seconds it takes to get to this pose, from the last one for the first; stay: seconds it is held there.
// pose says when it fits: 'stand' moves the whole body, 'sit' everything but where the hips are, 'any' only from the waist up.
//
//   motions.list(), motions.get(id), motions.follow(f)      f runs after every change
//   motions.player(id, { loop })                             { apply(rig, dt), done, stop() }, for a figure's motion.act
import * as THREE from 'three';
const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), smooth = t => t * t * (3 - 2 * t), r3 = v => Math.round(v * 1000) / 1000;
const LEGS = /^(hips|(upperLeg|lowerLeg|foot|toe)[LR])$/;
export const LIMITS = { go: [0.1, 5], stay: [0, 5], speed: [0.25, 3] }, newId = kind => `${kind}-${(globalThis.crypto?.randomUUID?.() ?? Math.random().toString(36).slice(2) + Date.now().toString(36)).slice(0, 13)}`;

const neat = p => ({ hip: p.hip.map(r3), q: Object.fromEntries(Object.entries(p.q).map(([n, q]) => [n, q.map(r3)]).filter(([, q]) => Math.abs(q[3]) < 0.99999)) });
// What another version of the house, or another device, may have written. Anything that can't be used is left out.
const list4 = q => Array.isArray(q) && q.length === 4 && q.every(Number.isFinite) && Math.hypot(...q) > 0.5, isPose = p => Array.isArray(p?.hip) && p.hip.length === 3 && p.hip.every(Number.isFinite) && p.q && typeof p.q === 'object' && Object.values(p.q).every(list4);
const num = (v, [a, b], first) => Number.isFinite(v) ? clamp(v, a, b) : first;
const readMotion = m => !m?.id || !Array.isArray(m.keys) ? null : { ...m, name: String(m.name ?? '').slice(0, 30), kind: m.kind === 'lumo' ? 'lumo' : 'person', pose: ['sit', 'any'].includes(m.pose) ? m.pose : 'stand', loop: m.loop !== false, speed: num(m.speed, LIMITS.speed, 1), keys: m.keys.filter(isPose).map(k => ({ ...k, go: num(k.go, LIMITS.go, 0.6), stay: num(k.stay, LIMITS.stay, 0) })) };

// Another tab, or the sync between devices, may write the same list. So every change starts from what is stored now and touches one entry only.
// Entries that read() can't use stay stored, unseen: a newer version of the house may have made them.
function shelf(key, read) {
  let kept = [], list = []; const followers = new Set(), waiting = new Map();      // waiting: changes that could not be stored yet, id -> entry, or null when it was removed
  const apply = (all, id, x) => { const i = all.findIndex(y => y?.id === id); return i < 0 ? x ? [...all, x] : all : x ? all.with(i, x) : all.toSpliced(i, 1); };
  function load() {
    try { const text = localStorage.getItem(key), d = text === null ? { list: [] } : JSON.parse(text); if (Array.isArray(d?.list)) kept = d.list; } catch { /* storage is off, or holds something else */ }
    for (const [id, x] of waiting) kept = apply(kept, id, x); list = kept.map(read).filter(Boolean);
  }
  const tell = () => { for (const f of followers) f(); };
  // Whether it could be stored. It works for this visit either way.
  function change(id, x) {
    waiting.set(id, x); load(); let ok = true; try { localStorage.setItem(key, JSON.stringify({ v: 1, list: kept })); waiting.clear(); } catch { ok = false; }
    tell(); return ok;
  }
  globalThis.addEventListener?.('storage', e => { if (e.key === key || e.key === null) { load(); tell(); } }); load();
  return { list: () => list, get: id => list.find(x => x.id === id), follow(f) { followers.add(f); return () => followers.delete(f); }, put: x => change(x.id, x), remove: id => change(id, null) };
}
export function createLibrary() {
  const poses = shelf('wonderland:poses', p => p?.id && isPose(p) ? p : null), shelved = shelf('wonderland:motions', readMotion);
  return {
    poses: { ...poses, add: (pose, more) => { const p = { id: newId('pose'), ...more, ...neat(pose) }; poses.put(p); return p; } },
    motions: {
      get: shelved.get, follow: shelved.follow, put: shelved.put, remove: shelved.remove, all: shelved.list, key: (pose, more) => ({ go: 0.6, stay: 0.2, ...more, ...neat(pose) }),
      list: () => shelved.list().filter(m => m.keys.length).map(m => ({ id: m.id, name: m.name, kind: m.kind, seconds: lengthOf(m), pose: m.pose, loop: m.loop })),
      player: (id, options) => { const m = shelved.get(id); return m?.keys.length ? createPlayer(m, options) : null; },
    },
  };
}

// The way to the first pose counts only when it goes round.
const spans = m => { let t = 0; return m.keys.map((k, i) => { const from = t += i || m.loop ? k.go : 0; t += k.stay; return { from, to: t }; }); };
export const lengthOf = m => m.keys.length ? spans(m).at(-1).to / m.speed : 0;

// Where everything is at a time in the motion. Poses that are held come to rest; through the others it moves on without stopping.
export function createTrack(m) {
  const at = spans(m), total = at.at(-1).to, n = m.keys.length, names = [...new Set(m.keys.flatMap(k => Object.keys(k.q)))];
  const rows = Object.fromEntries(names.map(b => { let last = null; return [b, m.keys.map(k => { let q = k.q[b] ?? [0, 0, 0, 1]; if (last && q[0] * last[0] + q[1] * last[1] + q[2] * last[2] + q[3] * last[3] < 0) q = q.map(v => -v); return last = q; })]; })), hips = m.keys.map(k => k.hip);
  const near = (list, i, like) => { const q = list[(i + n) % n]; return like.length === 4 && q[0] * like[0] + q[1] * like[1] + q[2] * like[2] + q[3] * like[3] < 0 ? q.map(v => -v) : q; };
  // Speed through a pose: none if it is held, or at the end of a motion that doesn't go round.
  const speed = (list, i, c, like) => { const k = (i + n) % n; if (m.keys[k].stay > 0.02 || !m.loop && (k === 0 || k === n - 1) || n < 3) return 0; const before = m.keys[k].go, after = m.keys[(k + 1) % n].go; return (near(list, k + 1, like)[c] - near(list, k - 1, like)[c]) / (before + after); };
  function between(list, i, j, u, go, out) {
    const b = list[j], a = near(list, i, b), u2 = u * u, u3 = u2 * u; for (let c = 0; c < b.length; c++) out[c] = (2 * u3 - 3 * u2 + 1) * a[c] + (u3 - 2 * u2 + u) * go * speed(list, i, c, b) + (3 * u2 - 2 * u3) * b[c] + (u3 - u2) * go * speed(list, j, c, b); return out;
  }
  const q = [0, 0, 0, 1], p = [0, 0, 0];
  return {
    total, names,
    // f(name, [x, y, z, w]) for every joint. Returns the hips.
    read(t, f) {
      t = m.loop && total ? (t % total + total) % total : clamp(t, 0, total); let j = at.findIndex(s => t <= s.to); if (j < 0) j = n - 1; const s = at[j], go = m.keys[j].go, i = (j - 1 + n) % n;
      if (t >= s.from || n === 1) { for (const b of names) f(b, rows[b][j]); return hips[j]; }
      const u = 1 - (s.from - t) / go; for (const b of names) f(b, between(rows[b], i, j, u, go, q)); return between(hips, i, j, u, go, p);
    },
  };
}

// Plays a motion on a figure: eases in from however they are, and out again at the end or after stop().
export function createPlayer(m, { loop = m.loop, ease = 0.35 } = {}) {
  const track = createTrack({ ...m, loop }), turn = new THREE.Quaternion(), hip = new THREE.Vector3(), rest = new THREE.Vector3(), moves = n => m.pose !== 'any' || m.kind === 'lumo' || !LEGS.test(n); let t = 0, k = 0, leaving = false;
  const start = loop ? m.keys[0].go : 0; t = start;                  // begins in the first pose, not on the way from the last
  return {
    legs: m.pose !== 'any', get done() { return leaving && k === 0; }, get time() { return t; }, get share() { return track.total ? t % track.total / track.total : 0; }, stop() { leaving = true; },
    apply({ bones, at }, dt) {
      if (!loop && (t - start) >= track.total) leaving = true; k = clamp(k + (leaving ? -dt : dt) / ease, 0, 1); if (k === 1 || leaving) t += dt * m.speed; const e = smooth(k); if (!e) return;
      const h = track.read(t, (n, q) => { const b = bones[n]; if (b && moves(n)) b.quaternion.slerp(turn.fromArray(q).normalize(), e); });
      for (const n in at) if (bones[n] && !track.names.includes(n) && PLAIN.test(n) && moves(n)) b0(bones[n], e);
      if (m.pose === 'stand' && m.kind !== 'lumo') { rest.copy(bones.hips.position); bones.hips.position.lerpVectors(rest, hip.fromArray(h).multiplyScalar(at.hips.y), e); }
    },
  };
}
// Joints that hang as they were modeled in every pose of a motion are not written down, but they count too.
const PLAIN = /^(hips|spine|chest|neck|head|(shoulder|upperArm|lowerArm|hand|upperLeg|lowerLeg|foot|toe|fore|hind)[LR]|tail\d)$/, NONE = new THREE.Quaternion(), b0 = (b, e) => b.quaternion.slerp(NONE, e);
