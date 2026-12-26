// 匯入玩家自己的衣服。
// Clothes that players bring themselves. The file stays in this browser (IndexedDB) and goes nowhere; once opened it is one more entry in OUTFITS,
// so everyone can wear it piece by piece and change its size like the rest.
import { Refused } from '../guest/load.js';
import { openStore } from '../guest/store.js';
import { t } from '../words.js';
import { OUTFITS } from './outfits.js';
import { mover, loose } from './refit.js';
import { SLOTS, apart, change } from './pieces.js';

const opened = new Map(), rows = new Map(); let store = null;
export const mine = id => !!OUTFITS[id]?.brought;

// What each part is worn as. Names say it best; without a telling name, where it sits on the body does.
const NAMES = [['shoes', /shoe|boot|heel|sandal|sneaker|loafer|slipper|靴(?!下)|ブーツ|サンダル|鞋/], ['legs', /sock|stocking|tights|kneehigh|knee high|thigh ?high|靴下|ソックス|ニーハイ|タイツ|襪/], ['hand', /glove|手袋|グローブ|手套/], ['back', /wing|羽|翼|翅/], ['outer', /coat|jacket|cardigan|hoodie|parka|outer|cape|コート|ジャケット|パーカー|上着|外套/], ['bottom', /skirt|pants|trouser|jeans|shorts|bottom|スカート|ズボン|裙|褲/], ['head', /hat|cap(?!e)|beret|ribbon ?head|hairband|headband|帽/], ['neck', /choker|scarf|necktie|necklace|チョーカー|マフラー|頸/]];
const main = l => l.reduce((a, b) => b[1] > a[1] ? b : a)[0].replace('+', ''), part = (l, k) => l.length ? l.sort((a, b) => a - b)[Math.round((l.length - 1) * k)] : 0;
export function sort({ S, parts }) {
  const out = []; let cloth = false;
  for (const p of parts) {
    const word = NAMES.find(([, r]) => r.test(p.name))?.[0], groups = loose(p.pos, p.idx).map(idx => {
      const votes = new Map(); let x = 0; const ys = []; for (const i of idx) { const m = main(p.bone[i]); votes.set(m, (votes.get(m) ?? 0) + 1); x += p.pos[i][0]; ys.push(p.pos[i][1]); } const has = r => [...votes].reduce((s, [n, v]) => s + (r.test(n) ? v : 0), 0) / idx.length;
      return { idx, x: x / idx.length, low: S.un(part(ys, 0.01)), high: S.un(part(ys, 0.99)), has };
    }), side = g => g.x > 0 ? 'L' : 'R', of = g => {
      if (word === 'hand') return 'hand' + side(g); if (word) return word; if (g.has(/^head/) > 0.6) return 'head'; if (g.has(/^neck/) > 0.6) return 'neck'; if (g.has(/^hand/) > 0.4) return 'hand' + side(g);
      if (g.has(/^(foot|toe)/) > 0.4 || g.has(/^(foot|toe)/) > 0.1 && g.low < -0.4) return 'shoes'; if (g.has(/Leg|foot|toe/) > 0.95 && g.high < 1.9 && g.high - g.low < 2.4) return g.low < 0.3 ? 'legs' : 'leg' + side(g); return 'cloth';
    };
    const kinds = new Map(); for (const g of groups) { const k = of(g); if (!kinds.has(k)) kinds.set(k, []); kinds.get(k).push(g); }
    // Whatever covers the trunk is one garment: its buttons and belts belong to it.
    const trunk = kinds.get('cloth'); if (trunk) { const low = Math.min(...trunk.map(g => g.low)), high = Math.max(...trunk.map(g => g.high)), hang = trunk.every(g => g.has(/Arm/) > 0.9), k = hang ? 'top' : high > 3.4 ? 'top' : 'bottom'; kinds.delete('cloth'); if (k === 'top' && low < 1.75 && !hang) cloth = true; kinds.set(k, [...kinds.get(k) ?? [], ...trunk]); }
    for (const [slot, l] of kinds) out.push({ ...p, idx: l.flatMap(g => g.idx), slot });
  }
  // How each piece can be changed (see shape in resize.js).
  const shape = {}; for (const slot of new Set(out.map(p => p.slot))) {
    if (!/^(top|bottom|outer|legs)$/.test(slot)) continue; const ys = [], xs = []; let arms = 0, all = 0; for (const p of out) if (p.slot === slot) for (const i of new Set(p.idx)) { all++; if (/Arm|hand/.test(main(p.bone[i]))) { arms++; continue; } ys.push(p.pos[i][1]); const u = S.un(p.pos[i][1]); if (u < 1.5) xs.push(Math.abs(p.pos[i][0])); }
    const hem = +S.un(part(ys, 0.005)).toFixed(2), high = +S.un(part(ys, 0.995)).toFixed(2), legs = /bottom|legs/.test(slot) && xs.length > 20 && part(xs, 0.02) > 0.008; shape[slot] = slot === 'legs' && high < 1.8 ? { sock: Math.max(0.3, high) } : { hem: Math.min(hem, 2.9), ...(arms > all * 0.12 && slot !== 'bottom' && { arm: true }), ...(legs && { legs }) };
  }
  // A dress takes the place of a skirt, unless it came with one.
  return { parts: out, shape, also: cloth && !shape.bottom ? { top: ['bottom'] } : undefined };
}

// Fitted to whoever wears it: every corner keeps its distance from the body, as in refit.js.
export function fit({ S }, parts, T) {
  const { move } = mover(S, T), seen = new Map(), dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const moved = p => {
    if (!seen.has(p.pos)) {
      const n = p.pos.length, used = new Uint8Array(n), pos = [...p.pos], nor = [...p.nor], bone = [...p.bone]; for (const q of parts) if (q.pos === p.pos) for (const i of q.idx) used[i] = 1; const e = 0.0005;
      for (let i = 0; i < n; i++) { if (!used[i]) continue; const own = p.bone[i], sum = own.reduce((s, b) => s + b[1], 0), go = at => { const q = [0, 0, 0]; for (const [b, w] of own) { const m = move(at, b.replace('+', '')); for (let a = 0; a < 3; a++) q[a] += m[a] * w / sum; } return q; };
        const at = p.pos[i], m = p.nor[i], q = go(at), t = Math.abs(m[1]) < 0.8 ? [m[2], 0, -m[0]] : [0, -m[2], m[1]], u = [m[1] * t[2] - m[2] * t[1], m[2] * t[0] - m[0] * t[2], m[0] * t[1] - m[1] * t[0]], x = go(at.map((v, k) => v + t[k] * e)).map((v, k) => v - q[k]), y = go(at.map((v, k) => v + u[k] * e)).map((v, k) => v - q[k]), c = [x[1] * y[2] - x[2] * y[1], x[2] * y[0] - x[0] * y[2], x[0] * y[1] - x[1] * y[0]], r = Math.sqrt(dot(c, c));
        pos[i] = q; nor[i] = r > 1e-12 ? c.map(v => v / r) : m;
        // Bones of its own, for skirts and ribbons, are not carried over: what hung from them goes with the body, and a skirt goes with the legs when they sit.
        bone[i] = own.flatMap(([b, w]) => b === 'hips+' || b === 'hips' && S.un(at[1]) < 1.85 ? T.skirt(q).map(([k, v]) => [k, v * w / sum]) : [[b.replace('+', ''), w / sum]]); }
      seen.set(p.pos, { pos, nor, bone });
    }
    return seen.get(p.pos);
  };
  return parts.map(p => ({ slot: p.slot, color: p.color, texture: p.texture, sheer: p.sheer, shade: [0.80, 0.76, 0.82], line: p.sheer ? 0 : 0.0011, cut: { ...moved(p), uv: p.uv, idx: p.idx } }));
}

// A picture of each piece for the menu.
async function photograph(parts) {
  const THREE = await import('three'), N = 240, renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true }); renderer.setSize(N, N); renderer.setClearColor(0xe9e1d6); const pictures = {};
  try {
    for (const slot of new Set(parts.map(p => p.slot))) {
      const scene = new THREE.Scene(), made = []; scene.add(new THREE.HemisphereLight(0xffffff, 0xb0a4a8, 3)); for (const p of parts) if (p.slot === slot) { const at = new Map(), pos = [], nor = [], uv = [], idx = p.idx.map(i => { if (!at.has(i)) { at.set(i, at.size); pos.push(...p.pos[i]); nor.push(...p.nor[i]); uv.push(...p.uv[i]); } return at.get(i); }), g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); const m = new THREE.MeshLambertMaterial({ map: p.texture, color: p.texture ? 0xffffff : p.color, side: THREE.DoubleSide, alphaTest: p.sheer ? 0.4 : 0 }); made.push(g, m); scene.add(new THREE.Mesh(g, m)); }
      const ball = new THREE.Box3().setFromObject(scene).getBoundingSphere(new THREE.Sphere()), cam = new THREE.PerspectiveCamera(20, 1, 0.01, 50), d = Math.max(ball.radius, 0.02) / Math.sin(10 * Math.PI / 180) * 0.95; cam.position.set(Math.sin(0.35) * d, 0.12 * d, Math.cos(0.35) * d).add(ball.center); cam.lookAt(ball.center); renderer.render(scene, cam); pictures[slot] = renderer.domElement.toDataURL('image/webp', 0.8); for (const o of made) o.dispose();
    }
  } finally { renderer.dispose(); renderer.forceContextLoss(); } return pictures;
}

// The file, opened once however many wear it.
const source = id => { if (!opened.has(id)) opened.set(id, (async () => { const { openClothes } = await import('./open.js'), s = await openClothes(await store.file(id), rows.get(id)?.file); return { S: s.S, ...sort(s) }; })().catch(e => { opened.delete(id); throw e; })); return opened.get(id); };
// row.slot: worn as this, whatever it looked like.
function list(row, { slots, shape, also, pictures }) {
  const only = row.slot && slots.length === 1 ? row.slot : null, as = s => only ?? s, turn = o => Object.fromEntries(Object.entries(o ?? {}).map(([k, v]) => [as(k), v]));
  OUTFITS[row.id] = { zh: row.name, own: true, brought: true, single: true, slots: Object.fromEntries(slots.map(s => [as(s), row.name])), shape: turn(shape), also: only ? undefined : also, pictures: turn(pictures), room: 0.01, make: async B => { const s = await source(row.id); return fit(s, s.parts, B).map(p => ({ ...p, slot: as(p.slot) })); } };
}
async function register(row) {
  rows.set(row.id, row); let made = await store.made(row.id);
  if (!made) { const s = await source(row.id); made = { slots: SLOTS.map(k => k.id).filter(k => s.parts.some(p => p.slot === k)), shape: s.shape, also: s.also, pictures: await photograph(s.parts).catch(e => { console.warn(e); return {}; }) }; await store.make(row.id, made); }
  list(row, made);
}
// Everything from earlier visits. Whoever wants to know what is in the closet waits for this first.
export const ready = (async () => { store = await openStore(globalThis.indexedDB, 'wonderland-clothes', true); for (const row of await store.list()) await register(row).catch(e => { rows.delete(row.id); console.warn(`${row.name} stays in the drawer:`, e); }); })();

const nameOf = file => file.name.replace(/\.[^.]*$/, '').replace(/[_\s]+/g, ' ').trim().slice(0, 24) || t('我的衣服');
// Returns its id and whether it will still be here next time.
export async function bring(files) {
  await ready; const { bundle } = await import('./open.js'), file = await bundle(files), row = { id: 'mine-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 8), name: nameOf(file), file: file.name, added: Date.now() }, kept = await store.add(row, file);
  try { await register(row); } catch (e) { rows.delete(row.id); await store.remove(row.id).catch(() => {}); await store.forget(row.id); throw e; } return { id: row.id, name: row.name, kept };
}
export async function remove(id) { delete OUTFITS[id]; rows.delete(id); opened.delete(id); await store.remove(id); await store.forget(id); }
async function wornAs(id, slot) { const row = rows.get(id); row.slot = slot; await store.change(row); list(row, await store.made(id)); }

// The rows for it in the menu. now: whose clothes are shown, get and put: what they wear. part: the slot that is open, show: opens another. homes: everyone who may be wearing it.
export function addBrought({ menu, tab, when, now, get, put, part, show, homes }) {
  let busy = false, says = null; const say = (zh, values) => { says = zh && [zh, values]; menu.refresh(); }, on = () => { const id = change(get(now()))[part()]; return when() && mine(id) ? id : null; };
  async function open(files) {
    if (busy || !files.length) return; busy = true; const who = now(); say('正在打開「{name}」…', { name: nameOf(files[0]) });
    try { const { id, kept } = await bring(files), all = apart(id); let next = get(who); for (const s in all) if (s !== 'size') next = change(next, s, id); await put(who, next); show(Object.keys(all)[0]); say(kept ? '' : '這個瀏覽器存不下這個檔案，關閉頁面後要再上傳一次'); }
    catch (e) { if (!(e instanceof Refused)) console.warn('The clothes did not open:', e); say(...(e instanceof Refused ? e.says : ['這個檔案打不開，可能已損壞，請重新匯出再試'])); } finally { busy = false; }
  }
  // Whoever has it on takes it off first.
  async function takeOut(id) { for (const [who, h] of homes()) if (typeof h.wears === 'object') { const mix = h.wears; if (Object.values(mix).includes(id)) { let next = mix; for (const s in mix) if (mix[s] === id) next = change(next, s, null); await put(who, next); } (h.her ?? h.him)?.closet?.drop(id); } await remove(id); menu.refresh(); }
  async function move(id, slot) { for (const [who, h] of homes()) if (h.wears?.[part()] === id) await put(who, change(h.wears, part(), null)); for (const [, h] of homes()) (h.her ?? h.him)?.closet?.drop(id); await wornAs(id, slot); await put(now(), change(get(now()), slot, id)); show(slot); }
  const input = Object.assign(document.createElement('input'), { type: 'file', hidden: true, multiple: true, id: 'bring' }); if (!matchMedia('(pointer:coarse)').matches) input.accept = '.glb,.vrm,.fbx,.zip,.unitypackage,.png,.jpg,.jpeg,.webp';
  input.addEventListener('change', () => { const files = [...input.files]; input.value = ''; open(files); }); document.body.append(input);
  const row = item => menu.add({ tab, ...item, when: () => when() && (item.when?.() ?? true) });
  row({ kind: 'button', zh: '匯入衣服', run: () => { if (!busy) input.click(); } });
  row({ kind: 'text', when: () => !!says, get: () => says ? t(...says) : '' });
  row({ kind: 'text', when: () => !says, get: () => '可用 .fbx、.glb、.vrm、.zip 或 .unitypackage，貼圖可以一起選。衣服只存在這個瀏覽器，不會傳到網上。' });
  row({ kind: 'pick', zh: '這件衣服穿在', when: () => { const id = on(); return !!id && Object.keys(OUTFITS[id].slots).length === 1; }, options: SLOTS.map(s => [s.id, s.zh]), get: part, set: slot => move(on(), slot) });
  row({ kind: 'button', zh: '移除這件衣服', when: () => !!on(), run: () => takeOut(on()).catch(e => console.warn(e)) });
}
