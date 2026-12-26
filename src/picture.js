// 載入模型的貼圖，不卡住畫面。
// Loads a picture for a model and has the browser open it beside the page. With TextureLoader that happens when it is sent to the graphics card, while everything waits.
import * as THREE from 'three';

const open = async (url, part = []) => { const res = await fetch(url); if (!res.ok) throw new Error(`${url} ${res.status}`); return createImageBitmap(await res.blob(), ...part, { premultiplyAlpha: 'none', colorSpaceConversion: 'none' }); };
// The graphics card has its own copy, so the opened picture is let go once it is sent: 5 to 10 MB each. `sent` knows what to open again.
const sent = new Set();

// part: left, top, width and height, to load only that much of it. Then userData.part is set.
export async function loadPicture(url, part) {
  try {
    const t = new THREE.Texture(await open(url, part)), again = { t: new WeakRef(t), url, part }; t.userData.part = part; t.flipY = false; t.needsUpdate = true;
    t.onUpdate = () => { t.image?.close?.(); sent.add(again); }; t.addEventListener('dispose', () => sent.delete(again)); return t;
  } catch { return new THREE.TextureLoader().loadAsync(url); }
}
// After the graphics card has lost everything, such as when a laptop wakes up.
export function reopen() {
  for (const { t: ref, url, part } of sent) { const t = ref.deref(); if (t) { t.image = null; open(url, part).then(image => { t.image = image; t.needsUpdate = true; }, () => {}); } }
  sent.clear();
}
