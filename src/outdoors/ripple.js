// 水面用的一張小圖：波紋、泡沫和水底的光網，用算式畫一次。
// One small picture that repeats, for everything that is water: red and green are the slope of the ripples, blue is where foam sits first, alpha the net of light on the bed.
import * as THREE from 'three';
import { noise, fine } from '../paint.js';

const N = 256; let made = null;
export function ripple() {
  if (made) return made; const h = new Float32Array(N * N), d = new Uint8Array(N * N * 4), at = (i, j) => h[((j + N) % N) * N + (i + N) % N];
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const u = i / N, v = j / N; h[j * N + i] = noise(u, v, 7, 5, 1) * 0.5 + noise(u, v, 13, 11, 4) * 0.3 + noise(u, v, 29, 23, 7) * 0.2; }
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const u = i / N, v = j / N, k = (j * N + i) * 4, a = Math.abs(noise(u, v, 6, 6, 9) + 0.5 * noise(u, v, 12, 12, 11) - 0.75), b = Math.abs(noise(u, v, 9, 9, 13) + 0.5 * noise(u, v, 17, 17, 15) - 0.75);
    d[k] = 127.5 + 1500 * (at(i + 1, j) - at(i - 1, j)); d[k + 1] = 127.5 + 1500 * (at(i, j + 1) - at(i, j - 1)); d[k + 2] = 255 * fine(u, v, 9, 9, 2); d[k + 3] = 255 * Math.min(1, Math.max(0, 1 - a * 9) + 0.6 * Math.max(0, 1 - b * 11));
  }
  const t = new THREE.DataTexture(d, N, N); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true; return made = t;
}
