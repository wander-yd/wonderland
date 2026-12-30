// 把聲音放進屋子：從哪一邊來、多大聲、多悶，還有房間的回音。
// Puts sounds into the house: each has a place, and src/hearing/ways.js says how it gets to your ears. One echo at a time, that of the room you are in.
//
//   const air = createAir(ctx, out, ways)
//   air.ears([x, y, z], yaw)                     where you are; call it before the others
//   air.voice(reach)                              something that goes on: { in, set(at, loud, soon), end() }. in: connect a source to it. at: null for what comes from everywhere. soon: at once instead of slowly
//   air.shot(buffer, at, loud, { from, long, after, rate, tone, reach })     something short, after so many seconds. at: null for what is right here, such as your own feet
//   air.detail(level)                             'low' does without the echo
import { ECHOES, echoOf } from './ways.js';

const SLOW = 0.3;
// The echo of a room: noise that dies away, a little duller all the time.
function ring(ctx, seconds) {
  const n = Math.ceil(seconds * ctx.sampleRate), b = ctx.createBuffer(2, n, ctx.sampleRate);
  for (let c = 0; c < 2; c++) { const a = b.getChannelData(c); let low = 0; for (let i = 0; i < n; i++) { const t = i / n; low += (Math.random() * 2 - 1 - low) * (0.75 - 0.55 * t); a[i] = low * Math.exp(-6.2 * t) * Math.min(1, i / 60); } }
  return b;
}

export function createAir(ctx, out, ways) {
  const send = ctx.createGain(), echoes = {}; let ear = [0, 0, 0], yaw = 0, room = undefined, full = true;
  for (const [id, [seconds, much]] of Object.entries(ECHOES)) { const open = ctx.createGain(), c = ctx.createConvolver(), g = ctx.createGain(); c.buffer = ring(ctx, seconds); open.gain.value = 0; g.gain.value = much * 3; send.connect(open).connect(c).connect(g).connect(out); echoes[id] = open; }
  // From the first opening on the way, or from the thing itself.
  const side = from => { const dx = from[0] - ear[0], dz = from[2] - ear[2], d = Math.hypot(dx, dz); return d < 0.05 ? 0 : 0.7 * (dx * Math.cos(yaw) - dz * Math.sin(yaw)) / d * Math.min(1, d / 1.2); };
  function chain() {
    const tone = ctx.createBiquadFilter(), gain = ctx.createGain(), pan = ctx.createStereoPanner?.() ?? null; tone.type = 'lowpass'; tone.Q.value = 0.3; tone.connect(gain); if (pan) gain.connect(pan).connect(out); else gain.connect(out); gain.connect(send);
    return { tone, gain, pan, end() { for (const n of [tone, gain, pan]) n?.disconnect(); } };
  }
  const HERE = { gain: 1, tone: 20000, from: null }, highest = hz => Math.min(hz, ctx.sampleRate / 2.1);
  return {
    ears(at, turned) {
      ear = at; yaw = turned; const now = full ? echoOf(ways.space(...at)) : null; if (now === room) return; room = now;
      for (const [id, open] of Object.entries(echoes)) open.gain.setTargetAtTime(id === now ? 1 : 0, ctx.currentTime, 0.15);
    },
    heard: (at, reach) => ways.heard(ear, at, reach),
    voice(reach) {
      const { tone, gain, pan, end } = chain(); gain.gain.value = 0;
      return { in: tone, gain: gain.gain, end, set(at, loud, soon) {
        const h = !loud ? null : at ? ways.heard(ear, at, reach) : HERE, now = ctx.currentTime, EASE = soon ? 0.005 : SLOW; gain.gain.setTargetAtTime(h ? Math.min(3, h.gain * loud) : 0, now, EASE); if (!h) return;
        tone.frequency.setTargetAtTime(highest(h.tone), now, EASE); pan?.pan.setTargetAtTime(h.from ? side(h.from) : 0, now, EASE);
      } };
    },
    shot(buffer, at, loud, { from = 0, long, after = 0, rate = 1, tone: top = 20000, reach } = {}) {
      const h = at ? ways.heard(ear, at, reach) : HERE; if (!buffer || h.gain * loud < 0.004) return false;
      const q = ctx.createBufferSource(), c = chain(); q.buffer = buffer; q.playbackRate.value = rate; c.gain.gain.value = h.gain * loud; c.tone.frequency.value = highest(Math.min(top, h.tone)); if (c.pan && h.from) c.pan.pan.value = side(h.from);
      q.connect(c.tone); q.onended = () => { q.disconnect(); c.end(); }; q.start(ctx.currentTime + after, from, long); return true;
    },
    detail(level) { full = level !== 'low'; },
    get room() { return room; },
  };
}
