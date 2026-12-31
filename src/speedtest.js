// 測速：自己在屋裏和屋外走一圈，量這部裝置每一張圖花多久、哪一下卡、時間花在哪裏，最後給一頁數字。
// Measures the house on the very device it runs on, where no tools reach: a walk of its own in the ordinary house, then a few looks at one place with parts left out.
// It opens from the menu (設定 > 一般 > 其他) and loads only then. Nothing is sent anywhere: the page of numbers is there to be photographed or copied.
//
//   await speedtest(window.wonderland)      a touch ends it early. Afterwards you stand where you stood.
//   sumUp(pictures), causeOf(picture)       the sums, without a browser: tests/speedtest.mjs
import { t } from './words.js';
import { icon } from './icons.js';

// 可以改：走過的點 [x, z]：客廳、廚房、門口、雪地、回家；MOST 是最多走幾秒；LOOK 是每一種看法量幾秒；LATE 是超過幾毫秒算卡。
const WAY = [[8.85, 8.55], [8.55, 8.55], [7.8, 5.85], [8.25, 4.8], [12.45, 4.65], [12.9, 9.15], [8.85, 8.55], [8.85, 13.2], [6, 15], [2, 17], [8.85, 15], [8.85, 8.55]], MOST = 45, LOOK = 2.5;
export const LATE = 50;

const at = (list, share) => list[Math.min(list.length - 1, Math.floor(list.length * share))] ?? 0, mean = l => l.reduce((a, b) => a + b, 0) / (l.length || 1);
// pictures: { gap: milliseconds since the one before, js: how long the page itself worked }
export function sumUp(pictures) {
  const gaps = pictures.map(p => p.gap).sort((a, b) => a - b), js = pictures.map(p => p.js).sort((a, b) => a - b);
  return { fps: 1000 / mean(gaps), usual: at(gaps, 0.5), slow: at(gaps, 0.95), longest: gaps.at(-1) ?? 0, late: pictures.filter(p => p.gap > LATE), js: at(js, 0.5) };
}
// Why one came late, as far as the page can tell: something new was made in it, the page itself was busy, or else the graphics chip or the phone.
export const causeOf = p => p.programs > 0 ? '做顯示程式' : p.level ? '換細緻程度' : p.size ? '換解析度' : p.textures > 0 ? '新的圖' : p.js > p.gap * 0.6 ? '網頁在忙' : '顯示晶片或手機在忙';

export async function speedtest(w) {
  const { renderer, player, camera, input, quality, menu, lens } = w; menu.open(false); if (w.observe?.on) await w.observe.toggle(); w.rest.leave();
  const was = { x: player.x, y: player.y, z: player.z, facing: player.facing, yaw: camera.yaw, pitch: camera.pitch }, read = input.read, render = renderer.render, frame = quality.frame;
  const box = document.createElement('section'); box.id = 'speedtest'; box.setAttribute('role', 'status'); const say = document.createElement('p'); say.textContent = t('測速中，自己走一圈，約一分鐘。碰一下畫面就停。'); box.append(say); document.body.append(box);
  let over = false, take = null, last = 0, seen = renderer.info.render.frame, before = null; const stop = () => { over = true; }, state = () => ({ programs: renderer.info.programs.length, textures: renderer.info.memory.textures, res: quality.now.res, level: quality.now.people });
  addEventListener('pointerdown', stop, true); addEventListener('keydown', stop, true);
  // Runs right after the house has drawn, in the same picture, so what has passed since it began is the page's own work.
  const tick = now => {
    if (!box.isConnected) return; requestAnimationFrame(tick); if (renderer.info.render.frame === seen) return; seen = renderer.info.render.frame; const s = state();
    if (last && before) take?.({ gap: now - last, js: performance.now() - now, programs: s.programs - before.programs, textures: s.textures - before.textures, size: s.res !== before.res, level: s.level !== before.level }); last = now; before = s;
  };
  requestAnimationFrame(tick);
  const look = async seconds => { const list = []; let left = seconds * 1000; await new Promise(k => { let skip = 6; take = p => { if (skip-- > 0) return; list.push(p); if ((left -= p.gap) < 0 || over || document.hidden) { take = null; k(); } }; }); return list; };
  const put = (x, z, yaw) => { player.moves.reset(); Object.assign(player, { x, y: 0, z, facing: yaw, vx: 0, vz: 0, vy: 0 }); camera.yaw = yaw + Math.PI; camera.pitch = 0.18; };
  let done; const left = WAY.slice(1), parts = [];
  try {
    put(...WAY[0], Math.PI); let long = 0;
    input.read = dt => {
      const idle = { x: 0, z: 0, run: false, rise: 0 }; if (!left.length) return idle; const [x, z] = left[0], dx = x - player.x, dz = z - player.z, d = Math.hypot(dx, dz); if (d < 0.35 || (long += dt) > 6) { if (d >= 0.35) Object.assign(player, { x, z }); left.shift(); long = 0; return idle; }
      const by = player.facing + Math.PI - camera.yaw; camera.yaw += Math.atan2(Math.sin(by), Math.cos(by)) * Math.min(1, dt * 3.6); return { x: dx / d, z: dz / d, run: left.length < 6, rise: 0 };
    };
    const walk = []; let time = 0; await new Promise(k => { take = p => { walk.push({ ...p, t: time += p.gap / 1000 }); if (!left.length || time > MOST || over) { take = null; k(); } }; }); input.read = () => ({ x: 0, z: 0, run: false, rise: 0 }); done = walk;
    // One place, five times: whatever makes it faster when it is left out is what the time goes into.
    const { res } = quality.now, size = k => renderer.setDrawingBufferSize(innerWidth, innerHeight, k), bodies = () => w.cast.list().map(p => p.body).filter(b => b?.visible);
    const without = hide => { renderer.render = function (s, c) { const gone = c === lens ? hide(s).filter(o => o.visible) : []; for (const o of gone) o.visible = false; try { render.call(this, s, c); } finally { for (const o of gone) o.visible = true; } }; };
    quality.frame = () => {}; put(8.85, 8.55, -Math.PI / 2);
    for (const [zh, set] of [['全部都畫', () => {}], ['解析度減半', () => size(res / 2)], ['不畫人', () => { size(res); without(bodies); }], ['不畫屋子和樹', () => without(scene => { const all = bodies(); return scene.children.filter(o => !o.isLight && !all.includes(o)); })], ['什麼都不畫', () => { renderer.render = () => { renderer.info.render.frame++; }; }]]) { if (over) break; set(); await new Promise(k => setTimeout(k, 300)); parts.push([zh, sumUp(await look(LOOK))]); }
  } finally {
    renderer.render = render; quality.frame = frame; input.read = read; take = null; removeEventListener('pointerdown', stop, true); removeEventListener('keydown', stop, true); dispatchEvent(new Event('resize'));
    player.moves.reset(); Object.assign(player, { x: was.x, y: was.y, z: was.z, facing: was.facing, vx: 0, vz: 0, vy: 0 }); camera.yaw = was.yaw; camera.pitch = was.pitch;
  }
  await page(box, sumUp(done ?? []), parts, w); return { walk: done, parts };
}

// The page at the end: large numbers, short enough for one photograph of a phone.
async function page(box, all, parts, { renderer, quality }) {
  const gl = renderer.getContext(), ext = gl.getExtension('WEBGL_debug_renderer_info'), chip = String(gl.getParameter(ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER)).replace(/^ANGLE \(|\)$/g, '').slice(0, 60), app = /; wv\)/.test(navigator.userAgent), { now } = app ? await fetch('/app/version.json').then(r => r.ok ? r.json() : {}).catch(() => ({})) : {};
  const n = v => String(Math.round(v)), whys = Object.entries(all.late.reduce((o, p) => ({ ...o, [causeOf(p)]: (o[causeOf(p)] ?? 0) + 1 }), {})).sort((a, b) => b[1] - a[1]), { mode, now: q } = quality, make = (tag, text, cls = '') => Object.assign(document.createElement(tag), { textContent: text, className: cls });
  const big = [[t('每秒幾張'), n(all.fps)], [t('卡了幾次'), n(all.late.length)], [t('最久一次'), t('{n} 毫秒', { n: n(all.longest) })]], lines = [
    t('每張圖：一般 {a} 毫秒，慢的 {b}，網頁自己佔 {c}', { a: n(all.usual), b: n(all.slow), c: n(all.js) }),
    ...whys.map(([why, k]) => `${t(why)}：${k}`), ...all.late.toSorted((a, b) => b.gap - a.gap).slice(0, 3).map(p => t('第 {s} 秒停了 {n} 毫秒：{why}', { s: n(p.t ?? 0), n: n(p.gap), why: t(causeOf(p)) })),
  ], cost = parts.map(([zh, s]) => [t(zh), t('{n} 毫秒', { n: s.fps ? (1000 / s.fps).toFixed(1) : '' })]);
  const about = [app ? `App ${now ?? ''}` : `Web ${document.lastModified.slice(0, 10)}`, `${mode} ${q.res} ${q.people}`, `${innerWidth} × ${innerHeight} × ${+devicePixelRatio.toFixed(2)}`, chip].join(' · '), table = make('dl', ''), list = make('ul', '');
  for (const [k, v] of cost) table.append(make('dt', k), make('dd', v)); for (const l of lines) list.append(make('li', l)); const top = make('div', '', 'big'); for (const [k, v] of big) { const d = make('div', ''); d.append(make('b', v), make('span', k)); top.append(d); }
  const shut = make('button', '', 'shut'); shut.type = 'button'; shut.append(icon('close')); shut.setAttribute('aria-label', t('關閉')); shut.onclick = () => box.remove();
  const text = [big.map(([k, v]) => `${k} ${v}`).join(', '), ...lines, ...cost.map(([k, v]) => `${k} ${v}`), about].join('\n'), copy = make('button', t('複製數字')); copy.type = 'button'; copy.onclick = async () => { try { await navigator.clipboard.writeText(text); copy.textContent = t('已複製'); } catch { copy.remove(); } };
  box.className = 'done'; box.setAttribute('role', 'dialog'); box.setAttribute('aria-label', t('測速')); box.replaceChildren(shut, make('h2', t('測速')), top, list, ...(cost.length ? [make('h3', t('同一個地方，少畫一樣要多久')), table] : []), make('p', about, 'about'), copy); shut.focus({ preventScroll: true });
}
