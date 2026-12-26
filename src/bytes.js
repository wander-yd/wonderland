// 把模型檔和燈光檔裏的文字（base64）還原成數字。
// The models and the baked light are kept as text (base64). Back to bytes, the quick way: a loop here is ten times as fast as Uint8Array.from with a function.
export const bytes = Uint8Array.fromBase64 ? text => Uint8Array.fromBase64(text) : text => { const s = atob(text), out = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) out[i] = s.charCodeAt(i); return out; };
export const raw = text => bytes(text).buffer;
export const floats = (list, f) => { const out = new Float32Array(list.length); for (let i = 0; i < out.length; i++) out[i] = f(list[i]); return out; };
