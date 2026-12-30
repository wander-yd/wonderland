// 把句子切成模型認得的小段。
// Text to the numbers the voice model reads (BPE, as SentencePiece does it: NFKC, one space at a time, the space written as ▁).
export function createTokens({ vocab, merges }) {
  const rank = new Map(merges.map((m, i) => [(Array.isArray(m) ? m : m.split(' ')).join('\u0000'), i])), ids = new Map(Object.entries(vocab));
  return text => {
    let parts = [...'▁' + text.normalize('NFKC').replace(/\s+/g, ' ').trim().replaceAll(' ', '▁')];
    for (;;) { let best = Infinity, at = -1; for (let i = 0; i + 1 < parts.length; i++) { const r = rank.get(parts[i] + '\u0000' + parts[i + 1]) ?? Infinity; if (r < best) { best = r; at = i; } } if (at < 0) break; parts.splice(at, 2, parts[at] + parts[at + 1]); }
    return parts.flatMap(p => ids.has(p) ? [ids.get(p)] : [...new TextEncoder().encode(p)].map(b => ids.get(`<0x${b.toString(16).toUpperCase().padStart(2, '0')}>`) ?? 0));
  };
}
