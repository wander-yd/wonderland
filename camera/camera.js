// The camera page, for a tablet or a phone: follows your face, head, arms and fingers and sends the movement to the house on the computer.
// The trackers run in workers, so that the picture and the sending don't wait for them. Which way is fastest differs from chip to chip, so it is tried out once.
import { faceOf, headOf, limbsOf, sidesOf, named, createCenter } from './track.js';
const $ = id => document.getElementById(id), video = Object.assign(document.createElement('video'), { muted: true, playsInline: true }), view = document.querySelector('canvas'), pen = view.getContext('2d'), key = new URLSearchParams(location.search).get('k') ?? '';
const say = (t, bad = false) => { $('say').textContent = t; $('say').className = bad ? 'bad' : ''; }, tick = () => new Promise(r => requestAnimationFrame(r)), wait = ms => new Promise(r => setTimeout(r, ms));

// A worker made from text keeps this page's security rule; one loaded from an address would not.
const WORKER = `const load = import(BASE + 'mediapipe/vision_bundle.mjs'), made = {}; let clock = 0;
let many = 2;
onmessage = async ({ data }) => { try {
  if (data.kinds) { const { FilesetResolver, FaceLandmarker, PoseLandmarker, HandLandmarker } = await load, files = await FilesetResolver.forVisionTasks(BASE + 'mediapipe');
    for (const kind of data.kinds) { const o = { runningMode: 'VIDEO', baseOptions: { modelAssetPath: BASE + 'models/' + kind + '.task', delegate: data.chip } };
      made[kind] = kind === 'face' ? await FaceLandmarker.createFromOptions(files, { ...o, numFaces: 1, outputFaceBlendshapes: true, outputFacialTransformationMatrixes: true }) : kind === 'hand' ? await HandLandmarker.createFromOptions(files, { ...o, numHands: 2 }) : await PoseLandmarker.createFromOptions(files, { ...o, numPoses: 1 }); }
    return postMessage({ ready: true }); }
  if (data.hands && data.hands !== many && made.hand) await made.hand.setOptions({ numHands: many = data.hands });
  const out = {}; for (const kind in made) { if (kind === 'hand' && !data.hands) continue; clock = Math.max(clock + 1, Math.round(performance.now())); const r = made[kind].detectForVideo(data.picture, clock);
    if (kind === 'face') out.face = r.faceLandmarks.length ? { shapes: r.faceBlendshapes[0], turn: Array.from(r.facialTransformationMatrixes[0].data), dots: r.faceLandmarks[0].filter((_, i) => i % 6 === 0).map(p => [p.x, p.y]), box: [152, 10, 234, 454].map(i => [r.faceLandmarks[0][i].x, r.faceLandmarks[0][i].y]) } : null;
    else if (kind === 'hand') out.hand = r.landmarks.map((flat, i) => ({ flat, solid: r.worldLandmarks[i], left: r.handedness[i][0].categoryName === 'Left' }));
    else out.pose = r.landmarks.length ? { flat: r.landmarks[0].slice(0, 23), solid: r.worldLandmarks[0] } : null; }
  data.picture.close(); postMessage(out);
} catch (e) { postMessage({ error: String(e.message ?? e) }); } };`;

// The ways to share out the work: each entry is a worker, with what it follows and whether on the graphics chip.
// The fingers are the most work. They have a worker of their own, or take turns with the others on the chip: then only every other time.
const ways = (face, arms, hands) => {
  const all = !face && !arms ? {} : both(face, arms); if (!hands) return all; if (!face && !arms) return { plain: [[['hand'], 'CPU']], chip: [[['hand'], 'GPU']] };
  const own = Object.fromEntries(Object.entries(all).map(([n, plan]) => [n, [...plan, [['hand'], 'CPU']]])), rest = [...face ? ['face'] : [], ...arms ? ['pose'] : []];
  return { ...own, turns: [[[...rest, 'hand'], 'GPU']], ...face && arms && { split: [[['face'], 'CPU'], [['pose', 'hand'], 'GPU']] } };
};
const both = (face, arms) => face && arms ? { apart: [[['face'], 'CPU'], [['pose'], 'CPU']], mixed: [[['face'], 'CPU'], [['pose'], 'GPU']], chip: [[['face', 'pose'], 'GPU']] } : { plain: [[[face ? 'face' : 'pose'], 'CPU']], chip: [[[face ? 'face' : 'pose'], 'GPU']] };
const store = { get(k) { try { return JSON.parse(localStorage.getItem('wonderland-camera:' + k)); } catch { return null; } }, set(k, v) { try { localStorage.setItem('wonderland-camera:' + k, JSON.stringify(v)); } catch { /* storage is off */ } } };

const PARTS = ['face', 'arms', 'hands'].map($); let running = null, stream = null, lock = null, seen = {}, center = createCenter(), rest = store.get('rest'), counting = 0, asked = null;
const url = URL.createObjectURL(new Blob([`const BASE = ${JSON.stringify(new URL('.', import.meta.url).href)};${WORKER}`], { type: 'text/javascript' }));
// Fingers more often than 14 times a second would only slow the rest, so their worker waits in between (begun).
async function start(plan) {
  const team = [], counts = Object.fromEntries(plan.flatMap(([k]) => k).map(k => [k, 0])), guided = plan.some(([k]) => k.includes('pose')); let over = false; const ask = (w, m, move = []) => new Promise((yes, no) => { w.onmessage = ({ data }) => data.error ? no(new Error(data.error)) : yes(data); w.onerror = e => no(new Error(e.message || 'worker')); w.postMessage(m, move); });
  const stop = () => { over = true; for (const w of team) w.terminate(); };
  try { for (const [kinds, chip] of plan) { const w = new Worker(url); team.push(w); await Promise.race([ask(w, { kinds, chip }), wait(45000).then(() => { throw new Error('too slow to start'); })]); } } catch (e) { stop(); throw e; }
  const failed = Promise.all(team.map(async (w, i) => { const k = plan[i][0], alone = k[0] === 'hand', turns = !alone && k.includes('hand'); let last = -1, round = 0, begun = 0; while (!over) { while (!over && (newest() === last || document.hidden)) await tick(); if (over) return; last = newest(); const there = !k.includes('hand') ? 0 : trying || !guided ? 2 : handsThere(), hands = turns && round++ % 2 ? 0 : there; if (k.includes('hand') && !there && seen.hands) { seen.hands = null; seen.new = true; } if (alone && !there) { await wait(60); continue; } if (alone && guided) { const rest = begun + 70 - performance.now(); if (rest > 0) await wait(rest); begun = performance.now(); } const r = await ask(w, { picture: await createImageBitmap(video), hands }, []).catch(e => { if (!over) throw e; }); if (!r || over) return; for (const n of ['face', 'pose', 'hand']) if (n in r) counts[n]++; arrived(r); } }));
  failed.catch(e => { console.error(e); stop(); if (running?.stop === stop) { running = null; say(`追蹤停了：${e.message}。請按「打開鏡頭」再試。`, true); shut(); } });
  return { stop, name: '', get least() { const n = k => counts[k] ?? Infinity, main = Math.min(...Object.entries(counts).filter(([k]) => k !== 'hand').map(([, v]) => v)); return Math.min(main, n('hand') * 2.5); }, get counts() { return { ...counts }; } };
}
// Looking for a hand is the slow part, and while fewer are found than are asked for, it looks in every picture: asking for two with one in view takes twice as long.
// So it asks for as many as it just found, and only looks for the second one now and then. None at all while the body shows no wrist in the picture.
let trying = false, gone = 0, second = 0; function handsThere() {
  const now = performance.now(), sure = ([15, 16].map(i => { const p = seen.pose?.flat[i]; return p && p.x > -0.08 && p.x < 1.08 && p.y > -0.08 && p.y < 1.1 ? p.visibility : 0; }));
  if (!seen.pose || Math.max(...sure) > 0.25) gone = now; else if (now - gone > 700) return 0;
  if (seen.hands?.L && seen.hands.R) { second = now + 500; return 2; } if (now > second) { second = now + (Math.min(...sure) > 0.7 ? 800 : 2500); return 2; } return 1;
}
// Tries every way for a moment and keeps the fastest. One that made the page fall over is not tried again.
async function best() {
  const face = $('face').checked, arms = $('arms').checked, hands = $('hands').checked, all = ways(face, arms, hands), id = `way2:${+face}${+arms}${hands ? 1 : ''}`, known = store.get(id) ?? {}; if (known.trying) { known.bad = [...known.bad ?? [], known.trying]; known.trying = null; known.pick = null; store.set(id, known); }
  const go = async n => Object.assign(await start(all[n]), { name: n }); if (all[known.pick]) try { return await go(known.pick); } catch (e) { console.warn(e); }
  let top = null, most = -1; const names = Object.keys(all).filter(n => !known.bad?.includes(n));
  for (const n of names) {
    say(`第一次使用，正在找最快的方法（${names.indexOf(n) + 1}／${names.length}）……`); store.set(id, { ...known, trying: n }); let r = null; trying = true;
    try { r = await start(all[n]); await wait(900); const a = r.least; await wait(2600); const speed = (r.least - a) / 2.6; if (speed > most) { most = speed; top = n; } } catch (e) { console.warn(n, e); } finally { trying = false; r?.stop(); store.set(id, { ...known, trying: null }); }
  }
  if (!top) throw new Error('沒有一種方法可以用'); store.set(id, { ...known, trying: null, pick: top }); return go(top);
}

function arrived(r) {
  if ('face' in r) { seen.face = r.face; if (r.face) { const v = named(r.face.shapes); seen.shapes = v; if (counting && performance.now() > counting) { center.add(v, r.face.turn); if (center.n >= 12) { rest = center.take(); store.set('rest', rest); counting = 0; $('big').textContent = ''; say('好了！現在 Wonderland 的角色會跟着你動。'); } } } }
  if ('pose' in r) seen.pose = r.pose; if ('hand' in r) seen.hands = sidesOf(r.hand, seen.pose?.flat, aspect()); seen.new = true;
}
const aspect = () => video.videoWidth / Math.max(1, video.videoHeight), limbs = () => limbsOf({ box: seen.face?.box, pose: $('arms').checked ? seen.pose : null, hands: $('hands').checked ? seen.hands : null }, aspect());
function measure() { center = createCenter(); counting = performance.now() + 2200; $('big').textContent = '坐好，看着電腦，放鬆臉'; }

let sending = false, n = 0, sent = 0, fine = true;
async function send() {
  if (sending || !seen.new || counting || !running) return; sending = true; seen.new = false;
  const f = $('face').checked && seen.face, m = { n: ++n, face: f ? faceOf(seen.shapes, rest?.face) : null, head: f ? headOf(seen.face.turn, rest?.turn) : null, arms: limbs() };
  try {
    const a = await fetch(`move?k=${encodeURIComponent(key)}`, { method: 'POST', body: JSON.stringify(m), signal: AbortSignal.timeout(3000) }); if (!a.ok) throw new Error(a.status); const back = await a.json(); sent++; if (!fine) { fine = true; say('連上了。'); }
    if (asked !== null && back.center !== asked) measure(); asked = back.center;                              // 對正 was pressed on the computer
  } catch (e) { if (fine) { fine = false; say(e.message === '403' ? '這個連結過期了，請重新掃描電腦上的圖。' : '連不上電腦。請確認黑色視窗還開着，而且在同一個 Wi-Fi。', true); } await wait(700); }
  sending = false;
}
const LINES = [[11, 12], [11, 13], [13, 15], [12, 14], [14, 16]], BONES = [0, 5, 9, 13, 17].flatMap((r, f) => f ? [[0, r], [r, r + 1], [r + 1, r + 2], [r + 2, r + 3]] : [[0, 1], [1, 2], [2, 3], [3, 4]]);
function draw() {
  const w = view.width, h = view.height, tall = h; pen.drawImage(video, 0, 0, w, h); if (seen.face && $('face').checked) { pen.fillStyle = '#7fe3ff'; for (const [x, y] of seen.face.dots) pen.fillRect(x * w - 1.5, y * h - 1.5, 3, 3); }
  if (seen.pose && $('arms').checked) { pen.strokeStyle = '#ffb347'; pen.lineWidth = 5; const p = seen.pose.flat; for (const [a, b] of LINES) if (Math.min(p[a].visibility, p[b].visibility) > 0.5) { pen.beginPath(); pen.moveTo(p[a].x * w, p[a].y * h); pen.lineTo(p[b].x * w, p[b].y * h); pen.stroke(); } }
  if ($('hands').checked) { pen.strokeStyle = '#9dff8a'; pen.lineWidth = 3; for (const h of [seen.hands?.L, seen.hands?.R]) if (h) { pen.beginPath(); for (const [a, b] of BONES) { pen.moveTo(h.flat[a].x * w, h.flat[a].y * tall); pen.lineTo(h.flat[b].x * w, h.flat[b].y * tall); } pen.stroke(); } }
}
// The picture is only for you to see where you sit: while the trackers work it is drawn 12 times a second, or a quick screen takes the chip away from them.
let frames = 0, taken = 0; const count = () => { frames++; taken++; if (stream) video.requestVideoFrameCallback(count); }, newest = () => video.requestVideoFrameCallback ? taken : video.currentTime;      // which picture of the camera this is, so that none is looked at twice
async function loop() { let from = performance.now(), was = 0, before = {}, drawn = 0; frames = 0; video.requestVideoFrameCallback?.(count); while (stream) { await tick(); if (!stream) break; if (!running || performance.now() - drawn > 80) { drawn = performance.now(); draw(); } send(); if (performance.now() - from > 2000) { const s = (performance.now() - from) / 1000; $('rate').textContent = running && !counting ? `每秒傳送 ${((sent - was) / s).toFixed(0)} 次（${Object.entries(running.counts).map(([k, n]) => `${{ face: '臉', pose: '手臂', hand: '手指' }[k]} ${Math.max(0, (n - (before[k] ?? 0)) / s).toFixed(0)}`).join('、')}；鏡頭 ${(frames / s).toFixed(0)}；方法 ${running.name}）${$('face').checked && !seen.face ? '；看不到你的臉' : ''}` : ''; before = running?.counts ?? {}; from = performance.now(); was = sent; frames = 0; } } }

async function open() {
  if (!PARTS.some(i => i.checked)) return say('請至少選一項：臉和頭、手臂，或手指。', true);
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
  for (const i of PARTS) i.disabled = true;
  try { running = await best(); say('準備好了。'); if ($('face').checked) measure(); } catch (e) { console.error(e); say(`追蹤開不了：${e.message}`, true); shut(); }
  for (const i of PARTS) i.disabled = false; starting = false;
}
function shut() { running?.stop(); running = null; counting = 0; $('big').textContent = ''; stream?.getTracks().forEach(t => t.stop()); stream = null; lock?.release?.(); $('stage').hidden = $('stop').hidden = $('center').hidden = true; $('go').hidden = false; $('rate').textContent = ''; }
$('go').onclick = open; $('center').onclick = measure; $('stop').onclick = () => { shut(); say('已停止，鏡頭關了。'); };
for (const i of PARTS) i.onchange = () => { if (!PARTS.some(i => i.checked)) { i.checked = true; return; } if (stream) restart(); };
document.addEventListener('visibilitychange', async () => { if (!document.hidden && stream) try { lock = await navigator.wakeLock?.request('screen'); } catch { /* the screen may go dark */ } });
