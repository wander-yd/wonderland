// 打開 EPUB 書檔：目錄、章節、圖片。書裏的程式和網路連結一律不要。
// Opens an EPUB without any library. A chapter is built anew from a short list of allowed tags, so nothing a book brings along can run or call out.
// A place is { href, progression }: the chapter file and the share of it, 0 to 1, the same as in the Reading App's progress file.

// 可以改：書檔、書裏一張圖、一章文字最大多少位元組，一章最多幾個段落和標記。再大，手機會停住。
const BIG = 200e6, PART = 60e6, TEXT = 6e6, MANY = 40000;
const KEEP = new Set('p div section article h1 h2 h3 h4 h5 h6 blockquote pre code ul ol li dl dt dd table thead tbody tfoot tr td th caption figure figcaption em i strong b u s small sub sup mark q cite dfn abbr span br hr ruby rt rp rb'.split(' '));
const BLOCK = new Set('center header footer aside address main nav hgroup details summary fieldset form object dir menu'.split(' '));      // read as a plain block
const DROP = new Set('script style link meta title head iframe embed input button textarea select audio video template noscript base'.split(' '));
const PICTURES = { jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', gif: 'image/gif', webp: 'image/webp', svg: 'image/svg+xml' };
// Its message is a sentence for the reader, in Chinese; whoever shows it translates it.
export class BookError extends Error { get zh() { return this.message; } }

// The parts of a zip file: name -> { size, bytes() }.
async function unzip(file) {
  if (file.size > BIG) throw new BookError('這本書太大了');
  const all = new Uint8Array(await file.arrayBuffer()), v = new DataView(all.buffer); let end = all.length - 22;
  while (end >= 0 && v.getUint32(end, true) !== 0x06054b50) end--;
  if (end < 0) throw new BookError('這個檔案不是 EPUB，或沒有下載完');
  const parts = new Map(); let at = v.getUint32(end + 16, true);
  for (let n = v.getUint16(end + 10, true); n--;) {
    if (v.getUint32(at, true) !== 0x02014b50) throw new BookError('這個檔案壞了，請重新下載');
    const how = v.getUint16(at + 10, true), packed = v.getUint32(at + 20, true), size = v.getUint32(at + 24, true), name = v.getUint16(at + 28, true), more = v.getUint16(at + 30, true) + v.getUint16(at + 32, true), from = v.getUint32(at + 42, true);
    parts.set(new TextDecoder().decode(all.subarray(at + 46, at + 46 + name)), { size, async bytes() {
      const start = from + 30 + v.getUint16(from + 26, true) + v.getUint16(from + 28, true), raw = all.subarray(start, start + packed);
      if (how === 0) return raw;
      if (how !== 8 || size > PART) throw new BookError('書裏有一個檔案打不開');
      const out = new Uint8Array(size), r = new Blob([raw]).stream().pipeThrough(new DecompressionStream('deflate-raw')).getReader(); let to = 0;
      for (;;) { const { done, value } = await r.read(); if (done) break; if (to + value.length > size) { r.cancel(); throw new BookError('書裏有一個檔案打不開'); } out.set(value, to); to += value.length; }      // never more than it says it is
      return out;
    } });
    at += 46 + name + more;
  }
  return parts;
}

const plain = s => { try { return decodeURIComponent(s); } catch { return s; } };
// 'a/b/c.html' and '../x.png#y' -> ['a/x.png', 'y']
export function follow(from, to) {
  const [path, id = ''] = to.split('#'); if (!path) return [from, plain(id)];
  const out = path.startsWith('/') ? [] : from.split('/').slice(0, -1);
  for (const p of plain(path).split('/')) if (p === '..') out.pop(); else if (p && p !== '.') out.push(p);
  return [out.join('/'), plain(id)];
}
const far = s => /^[a-z][a-z0-9+.-]*:|^\/\//i.test(s.trim());
const xml = s => { const d = new DOMParser().parseFromString(s, 'application/xml'); if (d.querySelector('parsererror')) throw new BookError('這本書的目錄壞了'); return d; };
// XML knows five names only, books use all of HTML's (&nbsp;). And HTML doesn't know <a/>, so what is not XML gets its end tags first.
const EMPTY = /^(area|base|br|col|embed|hr|img|input|link|meta|param|source|track|wbr)$/i, NAMES = new Map(['amp', 'lt', 'gt', 'quot', 'apos'].map(n => [n, `&${n};`]));
const spell = s => s.replace(/&([a-z][a-z0-9]*);/gi, (all, n) => { if (!NAMES.has(n)) NAMES.set(n, new DOMParser().parseFromString(all, 'text/html').body.textContent.replace(/[&<]/g, c => c === '&' ? '&amp;' : '&lt;')); return NAMES.get(n); });
const page = s => { s = spell(s); const d = new DOMParser().parseFromString(s, 'application/xhtml+xml'); return d.querySelector('parsererror') ? new DOMParser().parseFromString(s.replace(/<([a-z][\w:-]*)((?:\s+[\w:-]+(?:\s*=\s*(?:"[^"]*"|'[^']*'))?)*)\s*\/>/gi, (all, tag, rest) => EMPTY.test(tag) ? all : `<${tag}${rest}></${tag}>`), 'text/html') : d; };
const named = (d, name) => [...d.getElementsByTagNameNS('*', name)], words = n => n?.textContent.replace(/\s+/g, ' ').trim() ?? '';

// A chapter with allowed tags only and no attribute that we did not write ourselves. picture(path): the address of a picture in the book, or null.
async function clean(body, href, picture) {
  const out = document.createDocumentFragment(); let many = 0;
  const walk = async (from, to) => {
    for (const n of from.childNodes) {
      if (n.nodeType === 3 || n.nodeType === 4) { to.append(n.data); continue; }
      if (n.nodeType !== 1) continue;
      const tag = n.localName.toLowerCase(); let e = to; if (DROP.has(tag)) continue; if (++many > MANY) throw new BookError('這一章太長，打不開');
      if (tag === 'img' || tag === 'image') {
        const src = n.getAttribute('src') ?? n.getAttribute('href') ?? n.getAttributeNS('http://www.w3.org/1999/xlink', 'href'); if (!src || far(src)) continue;
        const url = await picture(follow(href, src)[0]); if (!url) continue; e = document.createElement('img'); e.src = url; e.alt = n.getAttribute('alt') ?? ''; to.append(e); continue;
      }
      if (tag === 'a') { const h = n.getAttribute('href'); e = document.createElement(h && !far(h) ? 'a' : 'span'); if (h && !far(h)) { const [path, id] = follow(href, h); e.href = '#'; e.dataset.to = path; e.dataset.at = id; } to.append(e); }
      else if (KEEP.has(tag) || BLOCK.has(tag)) { e = document.createElement(KEEP.has(tag) ? tag : 'div'); for (const a of ['colspan', 'rowspan', 'start', 'value']) if (/^\d{1,4}$/.test(n.getAttribute(a) ?? '')) e.setAttribute(a, n.getAttribute(a)); to.append(e); }
      else if (n.id) { e = document.createElement('span'); to.append(e); }
      const lang = n.getAttribute('lang') ?? n.getAttribute('xml:lang'), id = n.id || n.getAttribute('name'); if (e !== to) { if (/^[\w-]{2,20}$/.test(lang ?? '')) e.lang = lang; if (/^(rtl|ltr)$/.test(n.getAttribute('dir') ?? '')) e.dir = n.getAttribute('dir'); if (id) e.dataset.id = id; }
      await walk(n, e);
    }
  };
  await walk(body, out); return out;
}

export async function openEpub(file) {
  const parts = await unzip(file), text = async p => { const f = parts.get(p); if (!f) throw new BookError('書裏少了一個檔案'); if (f.size > TEXT) throw new BookError('這一章太長，打不開'); const b = await f.bytes(), wide = b[0] === 0xff && b[1] === 0xfe ? 'utf-16le' : b[0] === 0xfe && b[1] === 0xff ? 'utf-16be' : 'utf-8'; return new TextDecoder(wide).decode(b); };
  if (!parts.has('META-INF/container.xml')) throw new BookError('這個檔案不是 EPUB');
  const root = named(xml(await text('META-INF/container.xml')), 'rootfile')[0]?.getAttribute('full-path'), opf = xml(await text(root));
  const items = new Map(named(opf, 'item').map(i => [i.getAttribute('id'), { path: follow(root, i.getAttribute('href') ?? '')[0], type: i.getAttribute('media-type') ?? '', is: i.getAttribute('properties') ?? '' }]));
  // Fonts may be scrambled in a free book, a locked chapter means copy protection.
  if (parts.has('META-INF/encryption.xml')) { const locked = new Set(named(xml(await text('META-INF/encryption.xml')), 'CipherReference').map(c => plain(c.getAttribute('URI') ?? ''))); if ([...items.values()].some(i => /html/.test(i.type) && locked.has(i.path))) throw new BookError('這本書有防拷，打不開'); }
  const types = new Map([...items.values()].filter(i => Object.values(PICTURES).includes(i.type)).map(i => [i.path, i.type])), urls = new Map(), picture = async p => {
    if (urls.has(p)) return urls.get(p); const type = types.get(p) ?? PICTURES[p.split('.').pop().toLowerCase()], f = parts.get(p); let url = null;
    if (f && type) try { url = URL.createObjectURL(new Blob([await f.bytes()], { type })); } catch { /* a broken picture is left out */ } urls.set(p, url); return url;
  };
  // aside: reached by a link only, such as notes. Turning pages passes it by.
  const chapters = named(opf, 'itemref').map(r => ({ ...items.get(r.getAttribute('idref')), aside: r.getAttribute('linear') === 'no' })).filter(i => i.path && parts.has(i.path) && /html|xml/.test(i.type))
    .map(i => ({ href: i.path, aside: i.aside, size: Math.max(1, parts.get(i.path).size), async content() { const d = page(await text(i.path)); return clean(d.body ?? named(d, 'body')[0] ?? d.documentElement, i.path, picture); } }));
  if (!chapters.length) throw new BookError('這本書裏沒有可以讀的內容'); if (chapters.every(c => c.aside)) for (const c of chapters) c.aside = false;
  // The table of contents: that of EPUB 3, or the older one, or none. The name of a part without a page of its own leads to its first chapter.
  let toc = []; const add = (label, from, to, deep) => { const [href, id] = follow(from, to ?? ''); if (label && to && chapters.some(c => c.href === href)) toc.push({ label, href, id, deep }); };
  try {
    const nav = [...items.values()].find(i => i.is.split(' ').includes('nav')), ncx = [...items.values()].find(i => i.type === 'application/x-dtbncx+xml');
    if (nav) { const d = page(await text(nav.path)), lists = named(d, 'nav'), of = lists.find(n => (n.getAttribute('epub:type') ?? n.getAttributeNS('http://www.idpf.org/2007/ops', 'type')) === 'toc') ?? lists[0], walk = (n, deep) => { for (const c of n.children) { if (c.localName === 'a') add(words(c), nav.path, c.getAttribute('href'), deep); else if (c.localName === 'span' && n.localName === 'li') add(words(c), nav.path, named(n, 'a')[0]?.getAttribute('href'), deep); walk(c, deep + (c.localName === 'ol')); } }; if (of) walk(of, -1); }
    if (!toc.length && ncx) { const walk = (n, deep) => { for (const c of n.children) if (c.localName === 'navPoint') { const kid = k => [...c.children].find(x => x.localName === k); add(words(kid('navLabel')), ncx.path, (kid('content') ?? named(c, 'content')[0])?.getAttribute('src'), deep); walk(c, deep + 1); } }; walk(named(xml(await text(ncx.path)), 'navMap')[0], 0); }
  } catch { toc = []; }
  return { title: words(named(opf, 'title')[0]) || file.name?.replace(/\.epub$/i, '') || 'EPUB', author: words(named(opf, 'creator')[0]), chapters, toc, close() { for (const u of urls.values()) if (u) URL.revokeObjectURL(u); urls.clear(); } };
}
