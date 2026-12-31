// 畫質模式：省電、平衡、高，和自動調整。
// How much work goes into the picture: ready-made modes, an automatic one, and your own mix.
// Kept in this browser only. Characters follow the chosen level with quality.follow(level => ...).
import { readData, write } from './kept.js';

// 可以改：FINGER 是手機和平板在「自動」時每秒最多幾格，0 是不限；DAYS 是「自動」記住這部裝置適合哪一級，記幾天。
const FINGER = 60, DAYS = 7;

export const MODES = ['auto', 'save', 'even', 'high', 'custom'], RATES = [30, 60, 0], VIEWS = ['near', 'middle', 'far'], LEVELS = ['low', 'medium', 'high'];

// What each mode asks for. `res` is pixels drawn per screen point, `rate` is frames a second (0: as many as the screen shows).
// A sharp phone screen can go lower without looking rough, and saving is about the battery there: 30 frames. On a laptop people choose it because the house is too heavy, so it may be as smooth as it can.
// 可以改：各模式的設定。res 越大越清楚、越吃力；rate 是每秒最多幾格，0 是不限；view 是看多遠；people 是角色的細緻程度。
export function preset(mode, dpr) {
  const res = v => Math.min(dpr, v);
  if (mode === 'save') return { res: dpr >= 2 ? 1 : 0.75 * Math.min(dpr, 1.25), rate: dpr >= 2 ? 30 : 60, view: 'near', people: 'low' };
  if (mode === 'even') return { res: res(1.25), rate: 60, view: 'middle', people: 'medium' };
  return { res: res(2), rate: 0, view: 'far', people: 'high' };
}
// The steps the automatic mode may go down. Resolution first, because it costs the most.
export function ladder(dpr, rate = 0) {
  const top = Math.min(dpr, 1.5), steps = [{ res: top, view: 'far', people: 'high' }];
  for (const r of [1.25, 1]) if (r < top - 0.05) steps.push({ res: r, view: 'far', people: 'high' });
  const low = Math.min(top, 1);
  steps.push({ res: low, view: 'middle', people: 'medium' }, { res: low * 0.85, view: 'middle', people: 'medium' }, { res: low * 0.7, view: 'near', people: 'low' });
  return steps.map(s => ({ ...s, rate }));
}

// Watches the time between frames and picks a step. It judges 45 frames at a time and skips 30 after each change.
// It may begin at a step that ran well before. closed: the last step that was too slow when it was tried again. sure: how many times in a row it has judged this step and stayed.
export const SLOW = 1 / 42, WINDOW = 45, SETTLE = 30;
export function createAuto(count, { at = 0, closed = -1 } = {}) {
  const a = { at, given: false, sure: 0, get closed() { return closed; } }; let list = [], skip = SETTLE, bad = 0, good = 0, best = Infinity, tried = [];
  const go = to => { a.at = to; a.sure = 0; skip = SETTLE; list = []; bad = good = 0; return true; };
  a.rest = () => { list = []; skip = Math.max(skip, 5); };           // these frames say nothing about speed
  a.frame = (s, from = 0) => {                                        // true when the step has changed. from: the step whose resolution is already in use
    if (a.given || s > 0.5) return false;
    if (skip > 0) { skip--; return false; }
    if (list.push(s) < WINDOW) return false;
    const t = list.sort((p, q) => p - q)[Math.floor(WINDOW * 0.75)]; list = []; best = Math.min(best, t);
    if (t > SLOW) {
      good = 0; if (++bad < 2) return false;
      // Three steps down without any gain: something else holds the speed, such as a phone's low power mode. Give the picture back.
      if (tried.length === 3 && t > tried[0].t * 0.92) { a.given = true; return go(tried[0].at); }
      // Slow on the last step as well. If the way here brought nothing, it goes back; if it did, this is the best there is.
      if (a.at === count - 1) { bad = 0; if (tried.length && t > tried[0].t * 0.92) { a.given = true; return go(tried[0].at); } if (tried.length) a.sure++; return false; }
      closed = Math.max(closed, tried.up ?? -1); tried.up = undefined;
      if (tried.length === 3) tried.shift();
      tried.push({ at: a.at, t }); return go(Math.min(count - 1, Math.max(a.at, from) + 1));
    }
    bad = 0; tried = []; a.sure++;                                    // fast enough here
    if (a.at === 0 || a.at - 1 <= closed || t > best * 1.15) { good = 0; return false; }
    if (++good < 12) return false;                                    // steady for a while: try one step up, once
    go(a.at - 1); tried.up = a.at; return true;
  };
  return a;
}

// So often in a row it has to stay at a step before that is remembered.
const SURE = 4;

// Softer only while you move. The automatic steps above wait until the picture is really slow; this one looks for single late
// frames, which you feel as shaking when you walk or turn. Standing still, the picture is sharp again.
// Every change of the resolution costs one late frame itself (15 ms on a laptop), so there are few: one as a walk begins, one or two after it.
export const LATE = 1 / 45, WALK = 30, REST = 0.8;                    // a late frame, how many frames to judge, seconds of standing before it sharpens
export function createEase(count) {
  const e = { at: 0, walk: 0 }; let n = 0, late = 0, skip = 0, still = 0, time = 0, smooth = 0, quiet = 0, shut = 0, trial = null;      // walk: the step used while moving
  const go = to => { e.at = to; skip = 4; n = late = 0; return true; };
  e.frame = (s, moving) => {                                          // true when the step has changed
    if (s > 0.5) return false; time += s;
    if (!moving) {
      n = late = 0; still += s;
      if (still > REST && smooth > 8 && e.walk && time > shut) { e.walk--; smooth = 0; shut = time + 120; }       // went well for a while: try the next walk sharper
      if (!e.at || still < REST) return false;
      still = REST - 0.3; return go(e.at - 1);
    }
    still = 0; if (e.at !== e.walk) return go(e.walk);
    if (skip) { skip--; return false; }
    if (s > LATE) late++; if (++n < WALK) return false;
    const share = late / n; n = late = 0;
    // No better than before: something else is busy, such as another program. Give the picture back and leave it for a while.
    if (trial) { const { from, was } = trial; trial = null; if (share > was * 0.7) { e.walk = from; quiet = time + 30; return go(from); } }
    if (share > 0.2 && e.walk < count - 1 && time > quiet) { trial = { from: e.walk, was: share }; smooth = 0; return go(++e.walk); }
    smooth = share > 0.05 ? 0 : smooth + WALK / 60; return false;
  };
  return e;
}

// ahead(level, wanted): what has to be there before the people change in the middle of play, such as their programs (src/ready.js, prepare). The resolution follows at once, the people when that is done.
export function createQuality({ dpr = () => globalThis.devicePixelRatio || 1, store, touch = () => !!globalThis.matchMedia?.('(pointer: coarse)').matches, today = () => Math.floor(Date.now() / 864e5) } = {}) {
  const q = { mode: 'auto', custom: null, ahead: null }, watchers = new Set(), followers = new Set(), beats = [1000 / 60]; let auto, steps, ease, soft, sharp, level, coming = null, beat = 0, shown = 0, next = 0, known = '';
  const top = () => Math.min(dpr(), 2);
  // The resolution that stays: without the softer one of a walk.
  Object.defineProperty(q, 'lasting', { get: () => q.mode === 'auto' ? steps[auto.at].res : q.now.res });
  q.range = () => ({ min: 0.5, max: Math.max(1, top()) });
  const mend = c => { const p = preset('even', dpr()), pick = (l, k) => l.includes(c?.[k]) ? c[k] : p[k], r = q.range(); return { res: Number.isFinite(c?.res) ? Math.min(r.max, Math.max(r.min, c.res)) : p.res, rate: pick(RATES, 'rate'), view: pick(VIEWS, 'view'), people: pick(LEVELS, 'people') }; };
  const start = from => { sharp = dpr(); steps = ladder(sharp, touch() ? FINGER : 0); auto = createAuto(steps.length, from?.()); known = ''; soft = steps.filter(s => s.view === 'far').map(s => s.res); ease = createEase(soft.length); };
  { const s = readData('quality', store); if (MODES.includes(s?.mode)) q.mode = s.mode; if (s?.custom) q.custom = mend(s.custom); }
  if (q.mode === 'custom') q.custom ??= mend(null);
  // The step that suits this device, or a slow one would look for it again at every opening, with late pictures all the way. The next day it may try a finer one again.
  const pace = () => { const p = readData('pace', store), old = today() - p?.day; return p?.dpr === sharp && old >= 0 && old < DAYS && steps[p.at] ? { at: p.at, closed: old ? -1 : p.closed } : {}; };
  const learn = () => { const { at, closed } = auto; if (known === (known = at + ' ' + closed)) return; const p = readData('pace', store); if (p?.at !== at || p.closed !== closed || p.dpr !== sharp || p.day !== today()) write('pace', { at, closed, dpr: sharp, day: today() }, store); };
  start(pace);

  const tell = () => {
    q.now = q.mode === 'auto' ? { ...steps[auto.at], res: Math.min(steps[auto.at].res, soft[ease.at]) } : q.mode === 'custom' ? q.custom : preset(q.mode, dpr());
    for (const f of watchers) f(q.now); const to = q.now.people;
    if (to === level) coming = null; else if (!q.ahead) follow(to); else if (coming !== to) { coming = to; q.ahead(to, () => coming === to).catch(e => console.warn('Not made ready:', e)).then(() => { if (coming === to) follow(to); }); }
  };
  const follow = to => { coming = null; level = to; for (const f of followers) f(level); };
  const keep = () => write('quality', { mode: q.mode, custom: q.custom }, store);
  // Your own mix starts from whatever is on now, unless you made one before.
  q.choose = mode => { if (!MODES.includes(mode)) return; if (mode === 'custom') q.custom ??= mend(q.now); if (mode === 'auto') start(); q.mode = mode; tell(); keep(); };
  q.set = (k, v) => { q.custom = mend({ ...(q.custom ?? q.now), [k]: v }); q.mode = 'custom'; tell(); keep(); };
  q.watch = f => { watchers.add(f); f(q.now); return () => watchers.delete(f); };
  q.follow = f => { followers.add(f); f(level); return () => followers.delete(f); };
  q.moved = () => { if (dpr() !== sharp) { start(pace); tell(); } };     // the window went to another screen, or was zoomed
  // Is it time to draw? Leaves out frames when there is a limit. Where the screen's own beat goes into it, there is always the same number of beats between two pictures:
  // counting milliseconds instead drops one too many every few seconds, because hardly a screen shows exactly 60 or 120, and that is seen as a hitch.
  q.due = now => {
    const past = now - beat; beat = now; if (past > 3 && past < 100) { beats.push(past); if (beats.length > 24) beats.shift(); }
    const { rate } = q.now; if (!rate) { next = shown = now; return true; }
    const gap = 1000 / rate, one = Math.min(...beats), auto = q.mode === 'auto', n = auto ? Math.max(1, Math.floor(gap / one * 1.06)) : Math.round(gap / one), whole = auto || Math.abs(gap / one - n) < 0.06 * n;      // the automatic mode is always even: 90 pictures on a screen of 90, 72 on one of 144
    if (whole ? now - shown < (n - 0.5) * one : now < next - 2) return false;
    next = Math.max(next + gap, now + gap / 2); shown = now; return true;
  };
  // busy: these frames say nothing about speed. moving: you walk or look round.
  q.frame = (seconds, busy, moving = false) => {
    if (q.mode !== 'auto') return; if (busy || coming) return auto.rest();
    if (ease.frame(seconds, moving)) { auto.rest(); return tell(); }
    if ((!ease.at || ease.at === soft.length - 1) && auto.frame(seconds, ease.at)) tell(); else if (auto.sure >= SURE) learn();
  };
  tell(); return q;
}
