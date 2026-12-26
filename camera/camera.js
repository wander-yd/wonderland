// The camera page, for a tablet or a phone: follows your face, head and arms and sends the movement to the house on the computer.
// The trackers run in workers, so that the picture and the sending don't wait for them. Which way is fastest differs from chip to chip, so it is tried out once.
import { faceOf, headOf, armsOf, named, createCenter } from './track.js';
const $ = id => document.getElementById(id), video = Object.assign(document.createElement('video'), { muted: true, playsInline: true }), view = document.querySelector('canvas'), pen = view.getContext('2d'), key = new URLSearchParams(location.search).get('k') ?? '';
const say = (t, bad = false) => { $('say').textContent = t; $('say').className = bad ? 'bad' : ''; }, tick = () => new Promise(r => requestAnimationFrame(r)), wait = ms => new Promise(r => setTimeout(r, ms));

// A worker made from text keeps this page's security rule; one loaded from an address would not.
const WORKER = `const load = import(BASE + 'mediapipe/vision_bundle.mjs'), made = {}; let clock = 0;
onmessage = async ({ data }) => { try {
  if (data.kinds) { const { FilesetResolver, FaceLandmarker, PoseLandmarker } = await load, files = await FilesetResolver.forVisionTasks(BASE + 'mediapipe');
    for (const kind of data.kinds) { const o = { runningMode: 'VIDEO', baseOptions: { modelAssetPath: BASE + 'models/' + kind + '.task', delegate: data.chip } };
      made[kind] = kind === 'face' ? await FaceLandmarker.createFromOptions(files, { ...o, numFaces: 1, outputFaceBlendshapes: true, outputFacialTransformationMatrixes: true }) : await PoseLandmarker.createFromOptions(files, { ...o, numPoses: 1 }); }
    return postMessage({ ready: true }); }
  const out = {}; for (const kind in made) { clock = Math.max(clock + 1, Math.round(performance.now())); const r = made[kind].detectForVideo(data.picture, clock);
    if (kind === 'face') out.face = r.faceLandmarks.length ? { shapes: r.faceBlendshapes[0], turn: Array.from(r.facialTransformationMatrixes[0].data), dots: r.faceLandmarks[0].filter((_, i) => i % 6 === 0).map(p => [p.x, p.y]) } : null;
    else out.pose = r.landmarks.length ? { flat: r.landmarks[0].slice(11, 17), solid: r.worldLandmarks[0] } : null; }
  data.picture.close(); postMessage(out);
} catch (e) { postMessage({ error: String(e.message ?? e) }); } };`;

// The ways to share out the work: each entry is a worker, with what it follows and whether on the graphics chip.
const ways = (face, arms) => face && arms ? { apart: [[['face'], 'CPU'], [['pose'], 'CPU']], mixed: [[['face'], 'CPU'], [['pose'], 'GPU']], chip: [[['face', 'pose'], 'GPU']] } : { plain: [[[face ? 'face' : 'pose'], 'CPU']], chip: [[[face ? 'face' : 'pose'], 'GPU']] };
const store = { get(k) { try { return JSON.parse(localStorage.getItem('wonderland-camera:' + k)); } catch { return null; } }, set(k, v) { try { localStorage.setItem('wonderland-camera:' + k, JSON.stringify(v)); } catch { /* storage is off */ } } };

let running = null, stream = null, lock = null, seen = {}, center = createCenter(), rest = store.get('rest'), counting = 0, asked = null;
const url = URL.createObjectURL(new Blob([`const BASE = ${JSON.stringify(new URL('.', import.meta.url).href)};${WORKER}`], { type: 'text/javascript' }));
async function start(plan) {
  const team = [], counts = {}; let over = false; const ask = (w, m, move = []) => new Promise((yes, no) => { w.onmessage = ({ data }) => data.error ? no(new Error(data.error)) : yes(data); w.onerror = e => no(new Error(e.message || 'worker')); w.postMessage(m, move); });
  const stop = () => { over = true; for (const w of team) w.terminate(); };
  try { for (const [kinds, chip] of plan) { const w = new Worker(url); team.push(w); await Promise.race([ask(w, { kinds, chip }), wait(45000).then(() => { throw new Error('too slow to start'); })]); } } catch (e) { stop(); throw e; }
  const failed = Promise.all(team.map(async (w, i) => { const k = plan[i][0]; counts[k] = 0; let last = -1; while (!over) { while (!over && (video.currentTime === last || document.hidden)) await tick(); if (over) return; last = video.currentTime; const r = await ask(w, { picture: await createImageBitmap(video) }, []).catch(e => { if (!over) throw e; }); if (!r || over) return; counts[k]++; arrived(r); } }));
  failed.catch(e => { console.error(e); stop(); if (running?.stop === stop) { running = null; say(`追蹤停了：${e.message}。請按「打開鏡頭」再試。`, true); shut(); } });
  return { stop, get least() { return Math.min(...Object.values(counts)); }, get counts() { return { ...counts }; } };
}
// Tries every way for a moment and keeps the fastest. One that made the page fall over is not tried again.
async function best() {
  const face = $('face').checked, arms = $('arms').checked, all = ways(face, arms), id = `way:${+face}${+arms}`, known = store.get(id) ?? {}; if (known.trying) { known.bad = [...known.bad ?? [], known.trying]; known.trying = null; known.pick = null; store.set(id, known); }
  if (all[known.pick]) try { return await start(all[known.pick]); } catch (e) { console.warn(e); }
  let top = null, most = -1; const names = Object.keys(all).filter(n => !known.bad?.includes(n));
  for (const n of names) {
    say(`第一次使用，正在找最快的方法（${names.indexOf(n) + 1}／${names.length}）……`); store.set(id, { ...known, trying: n }); let r = null;
    try { r = await start(all[n]); await wait(900); const a = r.least; await wait(2600); const speed = (r.least - a) / 2.6; if (speed > most) { most = speed; top = n; } } catch (e) { console.warn(n, e); } finally { r?.stop(); store.set(id, { ...known, trying: null }); }
  }
  if (!top) throw new Error('沒有一種方法可以用'); store.set(id, { ...known, trying: null, pick: top }); return start(all[top]);
}

function arrived(r) {
  if ('face' in r) { seen.face = r.face; if (r.face) { const v = named(r.face.shapes); seen.shapes = v; if (counting && performance.now() > counting) { center.add(v, r.face.turn); if (center.n >= 12) { rest = center.take(); store.set('rest', rest); counting = 0; $('big').textContent = ''; say('好了！現在 Wonderland 的角色會跟着你動。'); } } } }
  if ('pose' in r) seen.pose = r.pose; seen.new = true;
}
function measure() { center = createCenter(); counting = performance.now() + 2200; $('big').textContent = '坐好，看着電腦，放鬆臉'; }

let sending = false, n = 0, sent = 0, fine = true;
async function send() {
  if (sending || !seen.new || counting || !running) return; sending = true; seen.new = false;
  const f = $('face').checked && seen.face, m = { n: ++n, face: f ? faceOf(seen.shapes, rest?.face) : null, head: f ? headOf(seen.face.turn, rest?.turn) : null, arms: $('arms').checked && seen.pose ? armsOf(seen.pose.solid.map((p, i) => ({ ...p, visibility: seen.pose.flat[i - 11]?.visibility ?? p.visibility }))) : null };
  try {
    const a = await fetch(`move?k=${encodeURIComponent(key)}`, { method: 'POST', body: JSON.stringify(m), signal: AbortSignal.timeout(3000) }); if (!a.ok) throw new Error(a.status); const back = await a.json(); sent++; if (!fine) { fine = true; say('連上了。'); }
    if (asked !== null && back.center !== asked) measure(); asked = back.center;                              // 對正 was pressed on the computer
  } catch (e) { if (fine) { fine = false; say(e.message === '403' ? '這個連結過期了，請重新掃描電腦上的圖。' : '連不上電腦。請確認黑色視窗還開着，而且在同一個 Wi-Fi。', true); } await wait(700); }
  sending = false;
}
const LINES = [[0, 1], [0, 2], [2, 4], [1, 3], [3, 5]];
function draw() {
  const w = view.width, h = view.height; pen.drawImage(video, 0, 0, w, h); if (seen.face && $('face').checked) { pen.fillStyle = '#7fe3ff'; for (const [x, y] of seen.face.dots) pen.fillRect(x * w - 1.5, y * h - 1.5, 3, 3); }
  if (seen.pose && $('arms').checked) { pen.strokeStyle = '#ffb347'; pen.lineWidth = 5; const p = seen.pose.flat; for (const [a, b] of LINES) if (Math.min(p[a].visibility, p[b].visibility) > 0.5) { pen.beginPath(); pen.moveTo(p[a].x * w, p[a].y * h); pen.lineTo(p[b].x * w, p[b].y * h); pen.stroke(); } }
}
async function loop() { let from = performance.now(), was = 0; while (stream) { await tick(); if (!stream) break; draw(); send(); if (performance.now() - from > 2000) { const s = (performance.now() - from) / 1000; $('rate').textContent = running && !counting ? `每秒傳送 ${((sent - was) / s).toFixed(0)} 次${$('face').checked && !seen.face ? '；看不到你的臉' : ''}` : ''; from = performance.now(); was = sent; } } }

async function open() {
  if (!$('face').checked && !$('arms').checked) return say('請至少選一項：臉和頭，或手臂。', true);
  if (!navigator.mediaDevices?.getUserMedia) return say('這個瀏覽器不讓這一頁用鏡頭。請用 Chrome，並從電腦上的圖掃描進來（網址是 https 開頭）。', true);
  $('go').hidden = true;
  try { stream ??= await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: 'user', width: { ideal: 640 }, height: { ideal: 480 }, frameRate: { ideal: 30 } } }); }
  catch (e) { $('go').hidden = false; return say(e.name === 'NotAllowedError' ? '鏡頭沒有得到允許。請按網址旁邊的圖示，允許「相機」，再試一次。' : `鏡頭打不開：${e.message}`, true); }
  video.srcObject = stream; await video.play(); view.width = video.videoWidth; view.height = video.videoHeight; $('stage').hidden = false; try { lock = await navigator.wakeLock?.request('screen'); } catch { /* the screen may go dark */ }
  loop(); await restart(); $('stop').hidden = $('center').hidden = !running;
}
let starting = false;
async function restart() {
  if (starting) return; starting = true; running?.stop(); running = null; seen = {};
  for (const i of [$('face'), $('arms')]) i.disabled = true;
  try { running = await best(); say('準備好了。'); if ($('face').checked) measure(); } catch (e) { console.error(e); say(`追蹤開不了：${e.message}`, true); shut(); }
  for (const i of [$('face'), $('arms')]) i.disabled = false; starting = false;
}
function shut() { running?.stop(); running = null; counting = 0; $('big').textContent = ''; stream?.getTracks().forEach(t => t.stop()); stream = null; lock?.release?.(); $('stage').hidden = $('stop').hidden = $('center').hidden = true; $('go').hidden = false; $('rate').textContent = ''; }
$('go').onclick = open; $('center').onclick = measure; $('stop').onclick = () => { shut(); say('已停止，鏡頭關了。'); };
for (const i of [$('face'), $('arms')]) i.onchange = () => { if (!$('face').checked && !$('arms').checked) { i.checked = true; return; } if (stream) restart(); };
document.addEventListener('visibilitychange', async () => { if (!document.hidden && stream) try { lock = await navigator.wakeLock?.request('screen'); } catch { /* the screen may go dark */ } });
