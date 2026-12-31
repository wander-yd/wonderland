// 最後一關：很多聲音同時很大聲時，把最響的瞬間輕輕壓下來，不會破音。
// The last thing before the loudspeaker. It cuts off everything above 1, which crackles; this holds the loudest moments just under it and leaves all the rest as it was.
//   const last = createLimit(ctx, out)      connect what is heard to last
// 可以改：TOP 是從多大聲開始壓，單位是分貝，0 是喇叭的上限。越低越早開始壓。
export const TOP = -2;
const STEEP = 20;

export function createLimit(ctx, out) {
  const hold = ctx.createDynamicsCompressor(), back = ctx.createGain();
  Object.entries({ threshold: TOP, knee: 0, ratio: STEEP, attack: 0.001, release: 0.12 }).forEach(([k, v]) => { hold[k].value = v; });
  // The browser makes everything louder to make up for what it holds back, by a rule the standard gives: taken back here.
  back.gain.value = 10 ** (0.6 * TOP * (1 - 1 / STEEP) / 20);
  hold.connect(back).connect(out); return hold;
}
