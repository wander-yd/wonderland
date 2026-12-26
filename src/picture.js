// Loads a picture for a model and has the browser open it beside the page. With TextureLoader that happens when it is sent to the graphics card, while everything waits.
import * as THREE from 'three';

export async function loadPicture(url) {
  try {
    const res = await fetch(url); if (!res.ok) throw new Error(`${url} ${res.status}`);
    const t = new THREE.Texture(await createImageBitmap(await res.blob(), { premultiplyAlpha: 'none', colorSpaceConversion: 'none' })); t.flipY = false; t.needsUpdate = true; return t;
  } catch { return new THREE.TextureLoader().loadAsync(url); }
}
