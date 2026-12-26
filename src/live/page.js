// 鏡頭動捕, a page of 動作 in the menu: a tablet or phone is the camera, and you move whoever you are. Only where the little server on the computer offers it (tools/live/);
// on the website there is nothing to connect to, so the rows stay away.
import { t, say } from '../words.js';
import { createLive } from './live.js';
const make = (tag, set = {}, ...kids) => { const e = Object.assign(document.createElement(tag), set); e.append(...kids); return e; }, KEY = 'wonderland:live', PARTS = [['face', '表情'], ['head', '轉頭'], ['body', '身體'], ['arms', '手臂'], ['hands', '手指'], ['mirror', '像照鏡子（你的左手是角色的右手）']];

export function addLive({ menu, who, player, camera, rest }) {
  const live = createLive(); let offer = null, moving = null, hook = null, was = false, source = null;
  try { const kept = JSON.parse(localStorage.getItem(KEY)); for (const [k] of PARTS) if (typeof kept?.[k] === 'boolean') live.set[k] = kept[k]; } catch { /* storage is off, or holds something else */ }
  const there = () => !!offer, connected = () => live.active;

  // The picture a phone scans to open the camera page.
  let draw = null; const code = async text => { draw ??= new Promise((yes, no) => { document.head.append(make('script', { src: new URL('./qrcode.js', import.meta.url).href, onload: () => yes(globalThis.qrcode), onerror: no })); }); const q = (await draw)(0, 'M'); q.addData(text); q.make(); return q.createDataURL(4, 16); };
  menu.add({ tab: 'live', kind: 'own', when: there, build() {
    const state = make('p', { role: 'status' }), picture = make('img', { hidden: true }), link = make('p', { className: 'live-link' }), steps = say(make('p'), '用平板或手機掃描這張圖。瀏覽器會說「不是私人連線」，因為憑證是這台電腦自己做的：按「進階」，再按「繼續前往」。然後打開鏡頭。'); let shown = '';
    say(picture, '平板掃描用的圖', 'alt'); Object.assign(picture.style, { alignSelf: 'start', maxWidth: '100%', borderRadius: '10px', imageRendering: 'pixelated', background: '#fff' }); Object.assign(link.style, { wordBreak: 'break-all', fontSize: '0.8em', userSelect: 'all' });
    return [make('fieldset', { className: 'whole bare' }, say(make('legend'), '鏡頭動捕'), state, picture, steps, link), () => {
      const to = offer?.addresses?.[0] ?? '', on = connected(); say(state, on ? '連上了，角色正在跟着你動。' : to ? '等待鏡頭連線……' : '這台電腦沒有連上 Wi-Fi，平板找不到它。'); picture.hidden = steps.hidden = link.hidden = on || !to;
      if (to && to !== shown) { shown = to; link.textContent = to; code(to).then(src => { picture.src = src; }, () => { picture.hidden = true; }); }
    }];
  } });
  menu.add({ tab: 'live', kind: 'buttons', zh: '鏡頭', when: connected, options: () => [['front', '面對面看'], ['center', '重新對正']], run: v => v === 'front' ? front() : fetch('/__live/center', { method: 'POST' }).catch(() => {}) });
  for (const [k, zh] of PARTS) menu.add({ tab: 'live', kind: 'switch', zh, when: there, get: () => live.set[k], set(v) { live.set[k] = v; try { localStorage.setItem(KEY, JSON.stringify(live.set)); } catch { /* storage is off */ } } });
  // You look at them from the front, from close by, as in a video call.
  function front() { camera.yaw = rest.seat ? rest.seat.facing : player.facing; camera.pitch = 0.05; camera.zoom = 1.3; }

  // The little server puts this mark in the page it serves; no other place is asked.
  const own = !!document.querySelector('meta[name=wonderland-live]');
  async function ask() { try { const r = await fetch('/__live/state', { cache: 'no-store' }); if (!r.ok || !/json/.test(r.headers.get('content-type'))) return null; return await r.json(); } catch { return null; } }
  async function look() { const next = await ask(); if (JSON.stringify(next) !== JSON.stringify(offer)) { offer = next ?? offer; menu.refresh(); } }
  if (own) ask().then(o => { if (!o) return; offer = o; menu.refresh(); setInterval(look, 5000); source = new EventSource('/__live/events'); source.onmessage = e => { try { live.take(JSON.parse(e.data)); } catch { /* not for us */ } }; });

  return {
    live, front, get offer() { return offer; },
    step(dt) {
      if (!offer && !live.active && !moving) return; live.step(dt); const you = who(), motion = you?.motion ?? you?.figure?.motion ?? null;
      if (motion !== moving) { if (moving?.live === hook && moving) moving.live = null; moving = motion; hook = motion?.rig?.bones?.upperArmL && motion.solve ? live.on(motion) : null; if (hook) motion.live = hook; }
      const face = you?.him?.face; if (face) { const d = live.face(face.feel); if (d || face.drive) face.drive = d; }
      if (live.active !== was) { was = live.active; menu.refresh(); }
    },
  };
}
