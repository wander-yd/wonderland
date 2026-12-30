// 聲音模型的檔案：從哪裏下載、存在瀏覽器的哪裏。
// The files of the voice model. They are fetched only after somebody asked for voices, once, and stay in this browser (Cache Storage) until they are deleted.
// Every address names one exact version, so nobody can change what is loaded. All Apache-2.0. Nothing is sent: the text and the recordings never leave the page.
//
//   const files = await open(FILES, (got, of) => {})     downloads what is missing         await files.get(name) => bytes     files.path(name): the name the model itself uses
//   await kept(FILES)       whether all are here           await forget()       deletes them           total(FILES): bytes
const HUB = 'https://huggingface.co/', SMALL = HUB + 'REALBITS/MOSS-TTS-Nano-100M-ONNX-int8/resolve/23fd19793be20a4f3f6aacd4e3a2130c8e3d2519/', WEB = HUB + 'danyalmalik/MOSS-TTS-Nano-100M-ONNX-WebGPU/resolve/95c5b2837c41178879a1794381a11b483bc7f518/', SOUND = HUB + 'OpenMOSS-Team/MOSS-Audio-Tokenizer-Nano-ONNX/resolve/ceff0d0749bfb3fa2d61149794ec6feef0d1e1ae/', SHELF = 'wonderland-voice-1';
export const FILES = {
  tokenizer: [WEB + 'tokenizer.json', 505710], first: [SMALL + 'moss_tts_prefill.onnx', 477742], next: [SMALL + 'moss_tts_decode_step.onnx', 489413], 'main.data': [SMALL + 'moss_tts_global_shared_int8.data', 110512128],
  choose: [SMALL + 'moss_tts_local_fixed_sampled_frame.onnx', 744178], 'choose.data': [SMALL + 'moss_tts_local_fixed_sampled_frame_int8.data', 84974592], sound: [WEB + 'onnx/moss_audio_tokenizer_decode_step_cpu.onnx', 7719606],
};
export const LEARN = { learn: [SOUND + 'moss_audio_tokenizer_encode.onnx', 815775], 'learn.data': [SOUND + 'moss_audio_tokenizer_encode.data', 44507136] };
export const total = list => Object.values(list).reduce((n, [, size]) => n + size, 0);

const shelf = () => globalThis.caches ? caches.open(SHELF) : Promise.reject(new Error('This page may not keep files'));
export async function kept(list) { try { const s = await shelf(); for (const [url] of Object.values(list)) if (!await s.match(url)) return false; return true; } catch { return false; } }
export const forget = () => globalThis.caches?.delete(SHELF) ?? Promise.resolve(false);

export async function open(list, told = () => {}) {
  const s = await shelf(), of = total(list); let got = 0;
  for (const [url, size] of Object.values(list)) {
    if (await s.match(url)) { got += size; continue; }
    const r = await fetch(url, { credentials: 'omit', referrerPolicy: 'no-referrer' }); if (!r.ok) throw new Error(`${url.split('/').pop()}: ${r.status}`);
    const parts = [], from = r.body.getReader(); let here = 0, said = 0; for (;;) { const { done, value } = await from.read(); if (done) break; parts.push(value); here += value.length; if (performance.now() - said > 200) { said = performance.now(); told(got + here, of); } }
    if (here !== size) throw new Error(`${url.split('/').pop()}: ${here} bytes instead of ${size}`); await s.put(url, new Response(new Blob(parts))); got += size; told(got, of);
  }
  return { path: name => list[name][0].split('/').pop(), async get(name) { const r = await s.match(list[name][0]); return new Uint8Array(await r.arrayBuffer()); } };
}
