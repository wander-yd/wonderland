// 把模型檔和燈光檔的內容還原成一串數字。
// Models from a .bin come as bytes; the .json files and the baked light keep them as text (base64). Both give bytes of your own, free to change.
// The quick way for text: a loop here is ten times as fast as Uint8Array.from with a function.
const read = Uint8Array.fromBase64 ? text => Uint8Array.fromBase64(text) : text => { const s = atob(text), out = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) out[i] = s.charCodeAt(i); return out; };
export const bytes = data => typeof data === 'string' ? read(data) : data.slice();
export const raw = data => bytes(data).buffer;
export const floats = (list, f) => { const out = new Float32Array(list.length); for (let i = 0; i < out.length; i++) out[i] = f(list[i]); return out; };
