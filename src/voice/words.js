// 把打的字變成適合念的字：換成簡體（模型念簡體比較準）、拿掉表情符號，長的切成幾段。
// What is typed, made ready for reading aloud. The model reads simplified characters far better: with traditional ones it got about one syllable in five wrong, with simplified ones one in twenty (2026-12-30).
// simplified.json is made from TSCharacters.txt of OpenCC 1.1.9 (Apache-2.0).
//
//   syllables(text)        about how many there are, to know how long it may take to say
//   pieces(text)           [text], cut at the ends of sentences, so that the first can be heard while the next is made
//   createSpelling({ from, to })   text => the text for the model

// 可以改：一段最多大約幾個音節。越短越快開始念，太短會斷斷續續。
const LONG = 28;
const HAN = /[\u3400-\u9fff]/g, END = /(?<=[。！？!?；;…\n]|\.(?=\s))/, PAUSE = /(?<=[，,、：:])/;
export const syllables = text => (text.match(HAN)?.length ?? 0) + (text.match(/[a-z]+/gi) ?? []).reduce((n, w) => n + Math.max(1, Math.round(w.length / 3)), 0) + (text.match(/\d/g)?.length ?? 0);

export function pieces(text) {
  const out = []; let now = '';
  const add = part => { if (now && syllables(now + part) > LONG) { out.push(now); now = ''; } now += part; };
  for (const s of text.split(END)) { if (syllables(s) > LONG) s.split(PAUSE).forEach(add); else add(s); if (syllables(now) > 5) { out.push(now); now = ''; } }
  if (syllables(now)) { if (out.length && syllables(now) < 3) out.push(out.pop() + now); else out.push(now); }
  return out.map(s => s.trim()).filter(s => syllables(s));
}

const DIGITS = '零一二三四五六七八九', UNITS = ['', '十', '百', '千'];
// A whole number as it is said in Chinese, up to 99,999,999. Longer ones, and those that start with 0, are read digit by digit.
export function number(n) {
  if (n.length > 8 || n.length > 1 && n[0] === '0') return [...n].map(d => DIGITS[d]).join('');
  const four = s => { let out = '', gap = false; [...s].forEach((d, i) => { if (d === '0') { gap = !!out; return; } out += (gap ? '零' : '') + DIGITS[d] + UNITS[s.length - 1 - i]; gap = false; }); return out; };
  const high = n.slice(0, -4), low = four(n.slice(-4)), text = high ? four(high) + '万' + (low && n.at(-4) === '0' ? '零' : '') + low : low; return (text || '零').replace(/^一十/, '十');
}

export function createSpelling({ from, to }) {
  const simple = new Map([...from].map((c, i) => [c, [...to][i]]));
  return text => {
    let s = text.normalize('NFKC').replace(/\p{Extended_Pictographic}|\p{Emoji_Modifier}|[\u200d\ufe0f*_~`#<>|^]/gu, '').replace(/[“”「」『』"()[\]{}【】《》]/g, ' ').replace(/\s+/g, ' ').trim(); const chinese = HAN.test(s); HAN.lastIndex = 0;
    if (chinese) s = s.replace(/(\d+)\.(\d+)/g, (_, a, b) => number(a) + '点' + [...b].map(d => DIGITS[d]).join('')).replace(/\d+/g, number).replace(/ ?(?=[\u3400-\u9fff])|(?<=[\u3400-\u9fff]) /g, '').replace(/[㐀-鿿]/g, c => simple.get(c) ?? c);
    else s = s.replace(/^[a-z]/, c => c.toUpperCase());
    return /[\p{L}\p{N}]$/u.test(s) ? s + (chinese ? '。' : '.') : s;
  };
}
