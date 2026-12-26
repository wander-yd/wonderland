// How many times a second this device can follow a face, a head and arms. Everything runs in this page: the video is read from the device itself and sent nowhere.
// The usual test follows a picture that comes with the page, so that no camera and no other app is needed: a phone with little memory closes the page while its camera app is open.
// Each part of it starts in a fresh page, which gives the memory back, and what is done is remembered if the phone closes the page after all.
// A clip of one's own shows how well the person is found. A browser gives a page the live camera only over https or on the same computer.
import { FilesetResolver, FaceLandmarker, PoseLandmarker } from './mediapipe/vision_bundle.mjs';
const $ = id => document.getElementById(id), video = Object.assign(document.createElement('video'), { muted: true, loop: true, playsInline: true }), stage = $('stage'), view = stage.firstElementChild, pen = view.getContext('2d');
const small = document.createElement('canvas'), frame = small.getContext('2d', { willReadFrequently: false }), SECONDS = Number(new URLSearchParams(location.search).get('seconds')) || 8, LONG = SECONDS * 22;
const say = (text, bad = false) => { $('state').textContent = text; $('state').classList.toggle('bad', bad); }, tick = () => new Promise(r => requestAnimationFrame(r));

const person = new Image(); let still = false;
let files; const made = new Map();
async function tracker(kind, delegate) {
  const key = kind + delegate; if (made.has(key)) return made.get(key);
  files ??= await FilesetResolver.forVisionTasks(new URL('mediapipe', import.meta.url).href);
  const base = { runningMode: 'VIDEO', baseOptions: { modelAssetPath: new URL(`models/${kind}.task`, import.meta.url).href, delegate } };
  const t = kind === 'face' ? await FaceLandmarker.createFromOptions(files, { ...base, numFaces: 1, outputFaceBlendshapes: true, outputFacialTransformationMatrixes: true }) : await PoseLandmarker.createFromOptions(files, { ...base, numPoses: 1 });
  made.set(key, t); return t;
}
const free = () => { for (const t of made.values()) t.close(); made.clear(); };

// The size a live camera would give, whatever the clip is.
function grab() {
  if (still) { if (small.width !== 480 || small.height !== 640) { small.width = view.width = 480; small.height = view.height = 640; } const t = performance.now() / 700; frame.drawImage(person, 40 + 24 * Math.sin(t), 4 + 4 * Math.sin(t * 1.7), 375, 500, 0, 0, 480, 640); return; }     // moving a little, as a camera on a table sees it
  const k = 640 / Math.max(video.videoWidth, video.videoHeight), w = Math.round(video.videoWidth * k), h = Math.round(video.videoHeight * k); if (small.width !== w || small.height !== h) { small.width = view.width = w; small.height = view.height = h; } frame.drawImage(video, 0, 0, w, h); }
const ARMS = [[11, 12], [11, 13], [13, 15], [12, 14], [14, 16]];
function draw(face, pose) {
  pen.drawImage(small, 0, 0); const w = view.width, h = view.height, p = pose?.landmarks[0], f = face?.faceLandmarks[0];
  if (p) { pen.strokeStyle = '#ffb347'; pen.lineWidth = 5; for (const [a, b] of ARMS) if (Math.min(p[a].visibility, p[b].visibility) > 0.5) { pen.beginPath(); pen.moveTo(p[a].x * w, p[a].y * h); pen.lineTo(p[b].x * w, p[b].y * h); pen.stroke(); } }
  if (f) { pen.fillStyle = '#7fe3ff'; for (let i = 0; i < f.length; i += 2) pen.fillRect(f[i].x * w - 1, f[i].y * h - 1, 2, 2); }
}
let clock = 0; const now = () => (clock = Math.max(clock + 1, Math.round(performance.now())));
const middle = list => [...list].sort((a, b) => a - b)[Math.floor(list.length / 2)];

// Two trackers at the same moment, each in a worker of its own, so that a phone with several cores needn't take them in turn.
// A worker made from text keeps this page's security rule; one loaded from an address would not.
const WORKER = `const load = import(BASE + 'mediapipe/vision_bundle.mjs');
onmessage = async ({ data }) => { try {
  if (data.kind) { const { FilesetResolver, FaceLandmarker, PoseLandmarker } = await load, files = await FilesetResolver.forVisionTasks(BASE + 'mediapipe'), base = { runningMode: 'VIDEO', baseOptions: { modelAssetPath: BASE + 'models/' + data.kind + '.task', delegate: 'CPU' } };
    self.t = data.kind === 'face' ? await FaceLandmarker.createFromOptions(files, { ...base, numFaces: 1, outputFaceBlendshapes: true, outputFacialTransformationMatrixes: true }) : await PoseLandmarker.createFromOptions(files, { ...base, numPoses: 1 }); postMessage({ ready: true }); return; }
  const a = performance.now(), r = self.t.detectForVideo(data.picture, data.at); data.picture.close(); postMessage({ ms: performance.now() - a, faceLandmarks: r.faceLandmarks, landmarks: r.landmarks });
} catch (e) { postMessage({ error: String(e.message ?? e) }); } };`;
async function together(name, kinds, seconds) {
  say(`第 ${list.length + 1} 項，共 ${TESTS.length} 項。正在準備：${name}……第一次要等一會，請不要離開`); const url = URL.createObjectURL(new Blob([`const BASE = ${JSON.stringify(new URL('.', import.meta.url).href)};${WORKER}`], { type: 'text/javascript' })), all = [];
  try {
    const ask = (w, m, move = []) => new Promise((yes, no) => { w.onmessage = ({ data }) => data.error ? no(new Error(data.error)) : yes(data); w.onerror = e => no(new Error(e.message || 'worker')); w.postMessage(m, move); });
    for (const kind of kinds) { const w = new Worker(url); all.push(w); await ask(w, { kind }); }
    const got = {}, sums = {}; let over = false; const from = performance.now() + 700;                                                 // the first ones don't count
    const clocked = async (w, kind) => { const s = sums[kind] = { n: 0, found: 0, times: [] }; while (!over) { const picture = await createImageBitmap(small), r = await ask(w, { picture, at: now() }, [picture]); got[kind] = r; if (performance.now() < from) continue; s.n++; s.times.push(r.ms); const p = r.landmarks?.[0]; if (kind === 'face' ? r.faceLandmarks.length : p && (still ? [11, 12] : [11, 12, 13, 14]).every(i => p[i].visibility > 0.5)) s.found++; } };
    grab(); const work = all.map((w, i) => clocked(w, kinds[i])), fail = Promise.all(work); fail.catch(() => { over = true; }); let told = -1;
    while (!over && performance.now() - from < seconds * 1000) { if (document.hidden) { over = true; throw new Error('hidden'); } await tick(); grab(); draw(got.face, got.pose); const left = Math.ceil(seconds - (performance.now() - from) / 1000); if (left !== told) { told = left; say(`第 ${list.length + 1} 項，共 ${TESTS.length} 項。${name}：還有 ${Math.max(0, Math.min(seconds, left))} 秒`); } }
    const real = (performance.now() - from) / 1000; over = true; await fail; return kinds.map(k => ({ name: `${name}：${k === 'face' ? '臉和頭' : '手臂'}`, ms: middle(sums[k].times), rate: sums[k].n / real, found: sums[k].found / sums[k].n, real: sums[k].n / real }));
  } finally { for (const w of all) w.terminate(); URL.revokeObjectURL(url); }
}
async function run(name, kinds, delegate, seconds, each) {
  if (delegate === 'side by side') { const [face, pose] = await together(name, kinds, seconds); return { ...face, name, rate: Math.min(face.rate, pose.rate), found: Math.min(face.found, pose.found), both: [face, pose] }; }
  say(`${each ? '' : `第 ${list.length + 1} 項，共 ${TESTS.length} 項。`}正在準備：${name}……第一次要等一會，請不要離開`); await tick(); const by = {}; for (const k of kinds) by[k] = await tracker(k, delegate);
  for (let i = 0; i < 5; i++) { await tick(); grab(); for (const k of kinds) by[k].detectForVideo(small, now()); }                          // the first ones are always slow
  const times = [], from = performance.now(); let found = 0, told = 0, part = [];
  while (performance.now() - from < seconds * 1000) {
    if (document.hidden) throw new Error('hidden'); await tick(); const a = performance.now(); grab(); const got = {}; for (const k of kinds) got[k] = by[k].detectForVideo(small, now()); const ms = performance.now() - a; times.push(ms); part.push(ms);
    const p = got.pose?.landmarks[0]; if ((!got.face || got.face.faceLandmarks.length) && (!got.pose || p && (still ? [11, 12] : [11, 12, 13, 14]).every(i => p[i].visibility > 0.5))) found++;
    draw(got.face, got.pose); const s = Math.floor((performance.now() - from) / 1000); if (s !== told) { told = s; say(`${each ? '' : `第 ${list.length + 1} 項，共 ${TESTS.length} 項。`}${name}：還有 ${Math.max(0, Math.ceil(seconds - s))} 秒`); if (each && s % 15 === 0) { each(s, middle(part)); part = []; } }
  }
  const ms = middle(times); return { name, ms, rate: 1000 / ms, found: found / times.length, real: times.length / seconds };
}
const TESTS = [['臉和頭', ['face'], 'GPU'], ['手臂', ['pose'], 'GPU'], ['臉、頭和手臂', ['face', 'pose'], 'GPU'], ['臉、頭和手臂（不用顯示晶片）', ['face', 'pose'], 'CPU'], ['臉和頭（不用顯示晶片）', ['face'], 'CPU'], ['手臂（不用顯示晶片）', ['pose'], 'CPU'], ['臉和手臂同時跑', ['face', 'pose'], 'side by side']];
const list = []; let heat = [], source = '';
function show() {
  $('rows').replaceChildren(...list.map(r => { const tr = document.createElement('tr'); for (const t of r.bad ? [r.name, '不能用', '', ''] : r.both ? [r.name, r.both.map(b => b.rate.toFixed(0)).join('／') + ' 次', '', `${Math.round(r.found * 100)}%`] : [r.name, `${r.rate.toFixed(0)} 次`, `${(r.ms / 1000).toFixed(2)} 秒`, `${Math.round(r.found * 100)}%`]) tr.append(Object.assign(document.createElement('td'), { textContent: t })); return tr; }));
  const both = Math.max(0, ...list.filter((r, i) => TESTS[i][1].length > 1).map(r => r.rate ?? 0)), v = $('verdict'), lost = list.every(r => !(r.found >= 0.5)); v.className = both >= 25 && !lost ? '' : both >= 14 && !lost ? 'mid' : 'slow';
  v.textContent = lost && source !== OWN ? '影片裏大多找不到臉或手臂，所以這次的速度不準。請再拍一次：光亮一點，退後一點，拍到頭和兩隻手臂。' : both >= 25 ? '很順：可以同時追蹤臉、頭和手臂。' : both >= 14 ? '可以用：會有一點延遲，可以靠補間變順。' : '太慢：只適合追蹤其中一樣，或者改用另一部裝置。';
  const gl = document.createElement('canvas').getContext('webgl'), info = gl?.getExtension('WEBGL_debug_renderer_info'), chip = info ? gl.getParameter(info.UNMASKED_RENDERER_WEBGL) : '?'; gl?.getExtension('WEBGL_lose_context')?.loseContext();
  $('text').value = [`動捕速度測試（第 4 版）`, `裝置：${navigator.userAgent.match(/\(([^)]*)\)/)?.[1] ?? '?'}；${chip}；${navigator.hardwareConcurrency} 核心`, `影片：${source}`, ...list.flatMap(r => r.both ?? r).map(r => r.bad ? `${r.name}：不能用（${r.bad}）` : `${r.name}：每秒 ${r.rate.toFixed(1)} 次，每次 ${r.ms.toFixed(1)} 毫秒，找到 ${Math.round(r.found * 100)}%，畫面實際 ${r.real.toFixed(1)} 次`), ...heat.length ? [`3 分鐘：${heat.map(([s, ms]) => `${s} 秒 ${(1000 / ms).toFixed(0)}`).join('，')}`] : []].join('\n');
  $('result').hidden = false; $('whole').hidden = list.length < TESTS.length; $('verdict').hidden = list.length < TESTS.length;      // half a result is easily taken for the whole
}
let busy = false, lock = null;
async function guarded(work) {
  if (busy) return; busy = true; $('pick').hidden = true; $('long').disabled = true; stage.hidden = false; try { lock = await navigator.wakeLock?.request('screen'); } catch { }
  try { await work(); say('完成。請截圖，或按「複製結果」。'); } catch (e) { console.error(e); say(e.message === 'hidden' ? '測試中途離開了這一頁。請再試一次，測試時不要切換到別的程式。' : e.message === 'video' ? '這段影片打不開。請在相機設定把影片格式改成 H.264（相容性最高），或選另一段。' : `出了問題：${e.message}`, true); }
  still = false; free(); video.pause(); video.srcObject?.getTracks().forEach(t => t.stop()); lock?.release?.(); busy = false; $('pick').hidden = false; $('long').disabled = false;
}
const OWN = '內置圖片', KEEP = 'speed-test', keep = v => v ? sessionStorage.setItem(KEEP, JSON.stringify(v)) : sessionStorage.removeItem(KEEP);
const picture = async () => { person.src = 'person.jpg'; await person.decode(); still = true; source = OWN; };
const all = async () => {
  list.length = 0; heat = [];
  for (const [name, kinds, delegate] of TESTS) { try { list.push(await run(name, kinds, delegate, SECONDS)); } catch (e) { if (e.message === 'hidden') throw e; console.error(e); list.push({ name, bad: e.message.slice(0, 80) }); } free(); show(); }
};
async function open(start) { const ready = new Promise((yes, no) => { video.onloadeddata = yes; video.onerror = () => no(new Error('video')); setTimeout(() => no(new Error('video')), 20000); }); start(); await ready; if (!video.videoWidth) throw new Error('video'); await video.play(); source = `${video.videoWidth}×${video.videoHeight}`; }
for (const input of document.querySelectorAll('input')) input.onchange = () => { const file = input.files[0]; input.value = ''; if (file) guarded(async () => { await open(() => { if (video.src) URL.revokeObjectURL(video.src); video.srcObject = null; video.src = URL.createObjectURL(file); }); await all(); }); };
if (navigator.mediaDevices?.getUserMedia) { $('live').hidden = false; $('live').onclick = () => guarded(async () => { const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user', width: 640, height: 480, frameRate: 30 } }); await open(() => { video.removeAttribute('src'); video.srcObject = stream; }); await all(); }); }
$('long').onclick = () => guarded(async () => { if (source === OWN) await picture(); else await video.play(); heat = []; const best = list[2]?.rate >= (list[3]?.rate ?? 0) ? TESTS[2] : TESTS[3]; await run('3 分鐘', best[1], best[2], LONG, (s, ms) => heat.push([s, ms])); show(); });
// One part, then the page again for the next. If the page was closed in the middle of a part, that part counts as too heavy.
async function parts() {
  const run0 = JSON.parse(sessionStorage.getItem(KEEP) ?? 'null'); if (!run0) return; if (run0.trying) { run0.done.push({ name: TESTS[run0.done.length][0], bad: '記憶體不夠，頁面被關掉' }); run0.trying = false; }
  list.push(...run0.done); source = OWN; if (list.length) show(); if (list.length >= TESTS.length) { keep(null); return say('完成。請截圖，或按「複製結果」。'); }
  let ok = false; await guarded(async () => { await picture(); keep({ done: list, trying: true }); const [name, kinds, delegate] = TESTS[list.length]; try { list.push(await run(name, kinds, delegate, SECONDS)); } catch (e) { if (e.message === 'hidden') { keep(null); throw e; } console.error(e); list.push({ name, bad: e.message.slice(0, 80) }); } keep({ done: list, trying: false }); ok = true; });
  if (ok) location.reload();
}
$('own').onclick = () => { if (busy) return; keep({ done: [], trying: false }); location.reload(); };
parts();
$('copy').onclick = () => { $('text').select(); document.execCommand('copy'); $('copy').textContent = '已複製'; };                       // works without https too
