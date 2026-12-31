// const choose = require('./choose.cjs')(p) : for the other tools here. await choose('slot', '下身') opens the page of a row of the menu by the row's own name (src/places.js) and presses what is called that, also when the choices are behind ›.
// await choose('piece-reset') presses a button; await choose('piece-size', '長度', 1.4) moves the slider with that name.
module.exports = p => (is, text = null, value = null) => p.evaluate(([is, text, value]) => {
  const { menu } = wonderland; menu.open(true); const mine = () => menu.rows.filter(r => r.item.is === is && r.fits()), at = mine().find(r => r.page === menu.at) ?? mine()[0]; if (!at) throw Error(`the menu has no ${is} now`); if (at.page !== menu.at) menu.show(at.page);
  const rows = mine().filter(r => r.page === at.page), named = box => [...box.querySelectorAll('label,button')].find(e => !e.closest('[hidden]') && (e.textContent.trim() === text || e.title === text)), press = e => { const c = e.matches('button') ? e : e.querySelector('input,button'); c.click(); };
  if (value !== null) { const i = rows.map(r => r.el).find(e => e.textContent.startsWith(text)).querySelector('input'); i.value = value; i.dispatchEvent(new Event('input')); i.dispatchEvent(new Event('change')); return; }
  for (const { item, el } of rows) { if (item.kind === 'list') { el.click(); const e = named(document.getElementById('page-choices')); if (e) press(e); menu.back(); if (e) return; } else { const e = text === null ? el : el.textContent.trim() === text ? el : named(el); if (e) return press(e); } }
  throw Error(`${is} has no ${text}`);
}, [is, text, value]);
