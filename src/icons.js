// 按鈕上的小圖示，每個是幾條線。
// The small drawings on buttons: lines in the colour of the text around them.
const LINES = {
  person: '<circle cx="12" cy="8" r="4"/><path d="M4 21c.4-4.6 3.6-7 8-7s7.6 2.4 8 7"/>',
  pencil: '<path d="M4 20l1.2-5L16 4.2a1.7 1.7 0 0 1 2.4 0l1.4 1.4a1.7 1.7 0 0 1 0 2.4L9 18.8z"/><path d="M13.5 6.7l3.8 3.8"/>',
  joints: '<circle cx="12" cy="4.5" r="2.2"/><path d="M12 7v7M4.5 6.5L12 10l7.5-3.5M7.5 21.5L12 14l4.5 7.5"/>',
  dance: '<circle cx="13.5" cy="4" r="2.2"/><path d="M12.5 7l-1 7M5 5.5l7 3 6.5 3.5M11.5 14l4.5 2.5-1 5M11.5 14L9 21.5"/>',
  house: '<path d="M3 11.5L12 4l9 7.5M5.5 9.5V20h13V9.5M10 20v-6h4v6"/>',
  sliders: '<path d="M3 7h9.5M18.5 7H21M3 17h2.5M11.5 17H21"/><circle cx="15.5" cy="7" r="3"/><circle cx="8.5" cy="17" r="3"/>',
  back: '<path d="M14.5 5.5L8 12l6.5 6.5"/>',
  next: '<path d="M9.5 5.5L16 12l-6.5 6.5"/>',
  close: '<path d="M6 6l12 12M18 6L6 18"/>',
  eye: '<path d="M2 12s3.6-6.5 10-6.5S22 12 22 12s-3.6 6.5-10 6.5S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
  jump: '<path d="M5 14l7-7 7 7M8 19.5h8"/>',
  sink: '<path d="M5 10l7 7 7-7M8 4.5h8"/>',
  crouch: '<circle cx="14.5" cy="5.5" r="2.3"/><path d="M13 8.5L8.5 13l6 1.5L11 20h-4M13 8.5l5 4.5"/>',
  prone: '<circle cx="18.5" cy="10" r="2.3"/><path d="M16 13.5L11 15l-8 1M13 14.5l3 3.5h4.5"/>',
  wave: '<path d="M7 12V6.5a1.5 1.5 0 0 1 3 0V11V4.5a1.5 1.5 0 0 1 3 0V11V5.5a1.5 1.5 0 0 1 3 0V12V8.5a1.5 1.5 0 0 1 3 0V15a6 6 0 0 1-6 6h-1.5c-2.5 0-4-1.2-5.3-3.2L3.7 14a1.5 1.5 0 0 1 2.5-1.6L7 13.5z"/>',
  people: '<circle cx="8.5" cy="8.5" r="3.2"/><path d="M2.5 19.5c.3-3.7 2.7-5.5 6-5.5s5.7 1.8 6 5.5M15.5 5.6a3 3 0 0 1 0 5.8M17.5 14.6c2.3.6 3.7 2.3 4 4.9"/>',
  send: '<path d="M4 12L20 4.5 15.5 20l-4-6.5z"/><path d="M11.5 13.5L20 4.5"/>',
  chat: '<path d="M4 5h16v11H11l-4.5 4V16H4z"/><path d="M8 9h8M8 12h5"/>',
  heart: '<path d="M12 20S4 15 4 9.2A4.2 4.2 0 0 1 12 7.3 4.2 4.2 0 0 1 20 9.2C20 15 12 20 12 20z"/>',
  steps: '<ellipse cx="8" cy="8" rx="2.6" ry="4"/><path d="M6 15.5h4"/><ellipse cx="16" cy="12" rx="2.6" ry="4"/><path d="M14 19.5h4"/>',
  seat: '<path d="M7 3.5v10M7 13.5h10.5M7 21v-7.5M17.5 21v-7.5"/>',
  lamp: '<path d="M8.5 4h7l3 8h-13zM12 12v8M8.5 20h7"/>',
  fridge: '<path d="M6 3h12v18H6zM6 10h12M9 6v1.5M9 13v3"/>',
  hanger: '<path d="M10 6.5a2 2 0 1 1 2.6 1.9V10L21 16.5V18H3v-1.5L12 10"/>',
  water: '<path d="M12 3.5s6 6.4 6 10.8a6 6 0 0 1-12 0C6 9.9 12 3.5 12 3.5z"/>',
  fire: '<path d="M12 3c.6 3.4 5.5 5.6 5.5 10.6A5.5 5.5 0 0 1 12 19.5a5.5 5.5 0 0 1-5.5-5.9c0-2.4 1.4-3.6 2.4-5 .5 1.4 1 2 1.9 2.4C10.600 8 10.800 5.200 12 3z"/><path d="M5 22h14"/>',
  toilet: '<path d="M6 3h4v8H6zM6 11h13c0 3.600-2.400 6-6 6H9.500M10 17l-.800 4.500h6.300L14.800 17M6 11v3a3 3 0 0 0 3 3"/>',
  tv: '<path d="M3 6h18v11H3zM8 20.5h8"/>',
  hand: '<path d="M2.5 8.5L7 6l5 2.5L17 6l4.5 2.5M2.5 15.5L6 15l5 4.2a1.6 1.6 0 0 0 2.2 0L18 15l3.5.5M12 8.5l-2.6 3a1.5 1.5 0 0 0 2.2 2l2-1.8L18 15"/>',
  carry: '<circle cx="12" cy="7.5" r="4"/><path d="M3 11v3.5a5 5 0 0 0 5 5h8a5 5 0 0 0 5-5V11M7.5 15h9"/>',
  menu: '<path d="M4 7h16M4 12h16M4 17h16"/>',
  camera: '<path d="M4 7.5h3.5L9 5h6l1.5 2.5H20a1 1 0 0 1 1 1V18a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V8.5a1 1 0 0 1 1-1z"/><circle cx="12" cy="13" r="3.6"/>',
  observe: '<circle cx="6.5" cy="15.5" r="4"/><circle cx="17.5" cy="15.5" r="4"/><path d="M10.5 15h3M2.9 13.5L5.5 5h3.5v7.4M21.1 13.5L18.5 5H15v7.4"/>',
  odd: '<path d="M6 21V4M6 4.5c4-2 7 2 12 0v9c-5 2-8-2-12 0"/>',
  map: '<path d="M3 6l6-2.5 6 2.5 6-2.5V18l-6 2.5L9 18l-6 2.5zM9 3.5V18M15 6v14.5"/>',
  mouse: '<rect x="8" y="5" width="8" height="13" rx="4"/><path d="M12 5v4.5M4.5 9L2 11.5 4.5 14M19.5 9l2.5 2.5-2.5 2.5"/>',
  click: '<path d="M9 9l10.5 4-4.6 1.9L13 19.5zM9 2.5v3M2.5 9h3M4.4 4.4l2.1 2.1M13.6 4.4l-2.1 2.1"/>',
  tap: '<circle cx="12" cy="12" r="3"/><circle cx="12" cy="12" r="8.5" stroke-dasharray="4 3"/>',
  wheel: '<rect x="7" y="6" width="10" height="14" rx="5"/><path d="M12 9.5v3.5M9.8 3.2L12 1.2l2.2 2M9.8 22.5h4.4"/>',
  left: '<rect x="2" y="5" width="20" height="14" rx="2.5"/><circle cx="7.5" cy="12" r="2"/><path d="M12 12h5M15 9.5l2.5 2.5-2.5 2.5"/>',
  right: '<rect x="2" y="5" width="20" height="14" rx="2.5"/><circle cx="16" cy="12" r="2"/><path d="M12 5v14M6.5 9.5L4.5 12l2 2.5M4.5 12H9"/>',
  pinch: '<circle cx="8.5" cy="15.5" r="2.2"/><circle cx="15.5" cy="8.5" r="2.2"/><path d="M5 20l-2 1M3 17v4h4M19 4l2-1M21 7V3h-4"/>',
  walk: '<path d="M12 3v18M3 12h18M9.5 5.5L12 3l2.5 2.5M9.5 18.5L12 21l2.5-2.5M5.5 9.5L3 12l2.5 2.5M18.5 9.5L21 12l-2.5 2.5"/>',
  look: '<path d="M3 12h18M6.5 8L3 12l3.5 4M17.5 8l3.5 4-3.5 4"/>',
};
export function icon(name) {
  const e = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); e.setAttribute('viewBox', '0 0 24 24'); e.setAttribute('class', 'icon'); e.setAttribute('aria-hidden', 'true');
  e.innerHTML = LINES[name] ?? '<circle cx="12" cy="12" r="4"/>'; return e;
}
// Everything in index.html that has data-icon.
icon.page = () => { for (const e of document.querySelectorAll('[data-icon]')) e.prepend(icon(e.dataset.icon)); };
