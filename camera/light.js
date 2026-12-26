// The camera's shutter. In a dim room a camera leaves it open longer and then gives fewer pictures a second, and Chrome lets it, even when 30 are asked for.
// Fewer pictures means a jerky figure, so where the device allows it the shutter is held short enough for 30 pictures and the sensitivity (iso) makes up for the light.
// The picture gets grainier, which the trackers mind less than a blurred or late one.
const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), wait = ms => new Promise(r => setTimeout(r, ms));
export const ENOUGH = 26, SHUTTER = 300, DARK = 45;       // pictures a second that are good enough; the shutter in units of 0.1 ms; how bright (0 to 255) the picture must at least be

// What to ask of this camera, or null if it doesn't let a page set its shutter.
export function shutterOf(can = {}) {
  if (!can.exposureMode?.includes?.('manual') || !can.exposureTime || !can.iso) return null; const { min, max } = can.exposureTime; if (min > SHUTTER || !(can.iso.max > can.iso.min)) return null;
  return { exposureMode: 'manual', exposureTime: Math.min(SHUTTER, max), iso: clamp(400, can.iso.min, can.iso.max) };
}
// The next sensitivity on the way to a picture as bright as `goal`. A picture's numbers grow slower than the light (gamma), hence the power.
export function isoFor(iso, light, goal, { min, max }) { return Math.round(clamp(iso * clamp((goal / Math.max(1, light)) ** 2.2, 0.4, 2.5), min, max)); }

// track: the camera. ask: the constraints it was opened with. rate(ms): counts pictures a second. light(): how bright the picture is.
// Resolves to { alone, now, keep() } : pictures a second before and after, and what to call about once a second so that it follows the light of the room; keep is null if nothing was changed.
export async function quicken(track, ask, { rate, light, pause = 300 }) {
  const alone = await rate(1400), can = track.getCapabilities?.() ?? {}, set = shutterOf(can); if (alone >= ENOUGH || !set) return { alone, now: alone, keep: null };
  const goal = clamp(light(), 70, 120), put = () => track.applyConstraints({ ...ask, advanced: [set] }), back = () => track.applyConstraints({ ...ask, advanced: [{ exposureMode: 'continuous' }] }).catch(() => {}); let now = 0, on = true;
  const step = async () => { const next = isoFor(set.iso, light(), goal, can.iso); if (Math.abs(next - set.iso) < set.iso * 0.12) return false; set.iso = next; await put(); return true; };
  try { await put(); for (let i = 0; i < 5; i++) { await wait(pause); if (!await step()) break; } await wait(pause); now = await rate(1200); } catch (e) { console.warn(e); }
  if (now < alone + 3 || light() < DARK) { await back(); return { alone, now: alone, keep: null }; }
  // Too dark even at the highest sensitivity: a slow picture is better than a black one.
  let dark = 0; return { alone, now, async keep() { if (!on) return false; dark = light() < DARK && set.iso >= can.iso.max ? dark + 1 : 0; if (dark > 3) { on = false; await back(); } else await step().catch(() => {}); return on; } };
}
