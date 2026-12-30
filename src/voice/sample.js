// 錄音或上傳的檔案：整理成模型要的樣子，太短、太小聲就說出來。
// A recording or a file, made ready to be learnt from: 48 kHz, one channel, no silence at the ends.
import { tidy } from './shape.js';

// 可以改：樣本最短、最長幾秒。
export const SHORT = 3, LONG = 15;
// a: samples of 48 kHz. Returns { wav } or { wrong }, with what to tell them.
export function check(a, hz = 48000) {
  const peak = a.reduce((n, v) => Math.max(n, Math.abs(v)), 0); if (peak < 0.02) return { wrong: '幾乎沒有聲音，靠近麥克風一點再試一次。' };
  const wav = tidy(a, hz), long = wav.length / hz; return long < SHORT ? { wrong: '太短了，要三秒以上。' } : long > LONG ? { wrong: '太長了，最多十五秒。' } : { wav };
}
export async function decode(blob) {
  const b = await new OfflineAudioContext(1, 1, 48000).decodeAudioData(await blob.arrayBuffer()), out = new Float32Array(b.length); for (let c = 0; c < b.numberOfChannels; c++) { const a = b.getChannelData(c); for (let i = 0; i < a.length; i++) out[i] += a[i] / b.numberOfChannels; } return out;
}
export const twice = a => { const b = new Float32Array(a.length * 2); b.set(a); b.set(a, a.length); return b; };

// Records until stop(). level(): 0 to 1, how loud it is just now. The microphone is let go of afterwards.
export async function record() {
  const from = await navigator.mediaDevices.getUserMedia({ audio: { channelCount: 1, echoCancellation: false, noiseSuppression: true, autoGainControl: true } }), r = new MediaRecorder(from), parts = [], ctx = new AudioContext(), look = ctx.createAnalyser(), buf = new Float32Array(1024);
  ctx.createMediaStreamSource(from).connect(look); r.ondataavailable = e => parts.push(e.data); const over = new Promise(ok => { r.onstop = ok; }); r.start();
  const end = async () => { if (r.state !== 'inactive') r.stop(); await over; from.getTracks().forEach(t => t.stop()); ctx.close(); };
  return { level() { look.getFloatTimeDomainData(buf); return Math.min(1, Math.sqrt(buf.reduce((n, v) => n + v * v, 0) / buf.length) * 6); }, async stop() { await end(); return new Blob(parts, { type: r.mimeType }); }, cancel: end };
}
