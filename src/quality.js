// 畫質模式：省電、平衡、高，和自動調整。
// How much work goes into the picture: ready-made modes, an automatic one, and your own mix.
// Kept in this browser only. Characters follow the chosen level with quality.follow(level => ...).
const KEY = 'wonderland:quality';
export const MODES = ['auto', 'save', 'even', 'high', 'custom'], RATES = [30, 60, 0], VIEWS = ['near', 'middle', 'far'], LEVELS = ['low', 'medium', 'high'];

// What each mode asks for. `res` is pixels drawn per screen point, `rate` is frames a second (0: as many as the screen shows).
// A sharp phone screen can go lower without looking rough, so saving means something else there.
// 可以改：各模式的設定。res 越大越清楚、越吃力；rate 是每秒最多幾格，0 是不限；view 是看多遠；people 是角色的細緻程度。
export function preset(mode, dpr) {
  const res = v => Math.min(dpr, v);
  if (mode === 'save') return { res: dpr >= 2 ? 1 : 0.75 * Math.min(dpr, 1.25), rate: 30, view: 'near', people: 'low' };
  if (mode === 'even') return { res: res(1.25), rate: 60, view: 'middle', people: 'medium' };
  return { res: res(2), rate: 0, view: 'far', people: 'high' };
}
// The steps the automatic mode may go down. Resolution first, because it costs the most.
export function ladder(dpr) {
  const top = Math.min(dpr, 1.5), steps = [{ res: top, view: 'far', people: 'high' }];
  for (const r of [1.25, 1]) if (r < top - 0.05) steps.push({ res: r, view: 'far', people: 'high' });
  const low = Math.min(top, 1);
  steps.push({ res: low, view: 'middle', people: 'medium' }, { res: low * 0.85, view: 'middle', people: 'medium' }, { res: low * 0.7, view: 'near', people: 'low' });
  return steps.map(s => ({ ...s, rate: 0 }));
}

// Watches the time between frames and picks a step. It judges 45 frames at a time and skips 30 after each change.
export const SLOW = 1 / 42, WINDOW = 45, SETTLE = 30;
export function createAuto(count) {
  const a = { at: 0, given: false }; let list = [], skip = SETTLE, bad = 0, good = 0, closed = -1, best = Infinity, tried = [];
  const go = to => { a.at = to; skip = SETTLE; list = []; bad = good = 0; return true; };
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
      if (a.at === count - 1) { bad = 0; return false; }
      closed = Math.max(closed, tried.up ?? -1); tried.up = undefined;
      if (tried.length === 3) tried.shift();
      tried.push({ at: a.at, t }); return go(Math.min(count - 1, Math.max(a.at, from) + 1));
    }
    bad = 0; tried = [];                                              // fast enough here
    if (a.at === 0 || a.at - 1 <= closed || t > best * 1.15) { good = 0; return false; }
    if (++good < 12) return false;                                    // steady for a while: try one step up, once
    go(a.at - 1); tried.up = a.at; return true;
  };
  return a;
}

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

export function createQuality({ dpr = () => globalThis.devicePixelRatio || 1, store } = {}) {
  try { store ??= globalThis.localStorage; } catch { /* storage is off */ }
  const q = { mode: 'auto', custom: null }, watchers = new Set(), followers = new Set(); let auto, steps, ease, soft, sharp, level, next = 0;
  const top = () => Math.min(dpr(), 2);
  q.range = () => ({ min: 0.5, max: Math.max(1, top()) });
  const mend = c => { const p = preset('even', dpr()), pick = (l, k) => l.includes(c?.[k]) ? c[k] : p[k], r = q.range(); return { res: Number.isFinite(c?.res) ? Math.min(r.max, Math.max(r.min, c.res)) : p.res, rate: pick(RATES, 'rate'), view: pick(VIEWS, 'view'), people: pick(LEVELS, 'people') }; };
  const start = () => { sharp = dpr(); steps = ladder(sharp); auto = createAuto(steps.length); soft = steps.filter(s => s.view === 'far').map(s => s.res); ease = createEase(soft.length); };
  try { const s = JSON.parse(store.getItem(KEY)); if (MODES.includes(s?.mode)) q.mode = s.mode; if (s?.custom) q.custom = mend(s.custom); } catch { /* nothing kept */ }
  if (q.mode === 'custom') q.custom ??= mend(null);
  start();

  const tell = () => {
    q.now = q.mode === 'auto' ? { ...steps[auto.at], res: Math.min(steps[auto.at].res, soft[ease.at]) } : q.mode === 'custom' ? q.custom : preset(q.mode, dpr());
    for (const f of watchers) f(q.now);
    if (q.now.people !== level) { level = q.now.people; for (const f of followers) f(level); }
  };
  const keep = () => { try { store.setItem(KEY, JSON.stringify({ mode: q.mode, custom: q.custom })); } catch { /* storage is off */ } };
  // Your own mix starts from whatever is on now, unless you made one before.
  q.choose = mode => { if (!MODES.includes(mode)) return; if (mode === 'custom') q.custom ??= mend(q.now); if (mode === 'auto') start(); q.mode = mode; tell(); keep(); };
  q.set = (k, v) => { q.custom = mend({ ...(q.custom ?? q.now), [k]: v }); q.mode = 'custom'; tell(); keep(); };
  q.watch = f => { watchers.add(f); f(q.now); return () => watchers.delete(f); };
  q.follow = f => { followers.add(f); f(level); return () => followers.delete(f); };
  q.moved = () => { if (dpr() !== sharp) { start(); tell(); } };     // the window went to another screen, or was zoomed
  // Is it time to draw? Leaves out frames when there is a limit.
  q.due = now => {
    const { rate } = q.now; if (!rate) { next = now; return true; }
    const gap = 1000 / rate; if (now < next - 2) return false;
    next = Math.max(next + gap, now + gap / 2); return true;
  };
  // busy: these frames say nothing about speed. moving: you walk or look round.
  q.frame = (seconds, busy, moving = false) => {
    if (q.mode !== 'auto') return; if (busy) return auto.rest();
    if (ease.frame(seconds, moving)) { auto.rest(); return tell(); }
    if ((!ease.at || ease.at === soft.length - 1) && auto.frame(seconds, ease.at)) tell();
  };
  tell(); return q;
}
