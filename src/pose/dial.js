// 按一下換下一個，按住拖動慢慢調的按鈕。
// A button with two uses: a press goes on to the next likely one, holding and dragging sets it finely.
//   dial(button, { along: 'x' | 'y', press(), start(), move(pixels), end() })
export function dial(button, { along = 'y', press, start, move, end }) {
  let from = null, going = false;
  button.style.touchAction = 'none';
  button.addEventListener('touchstart', e => e.preventDefault(), { passive: false });      // so that the next tap is not taken for the second half of a double tap
  button.addEventListener('pointerdown', e => { if (e.button > 0 || button.ariaDisabled === 'true') return; from = { x: e.clientX, y: e.clientY, id: e.pointerId }; going = false; button.setPointerCapture(e.pointerId); button.classList.add('down'); });
  button.addEventListener('pointermove', e => { if (from?.id !== e.pointerId) return; const d = along === 'y' ? e.clientY - from.y : e.clientX - from.x; if (!going && Math.abs(d) > 5) { going = true; start(); } if (going) move(d); });
  const stop = e => { if (from?.id !== e.pointerId) return; button.classList.remove('down'); from = null; if (going) end?.(); else if (e.type === 'pointerup') press(); };
  button.addEventListener('pointerup', stop); button.addEventListener('pointercancel', stop);
  button.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); if (button.ariaDisabled !== 'true') press(); } });
}
