// 手機和電腦的 App 裏，有新版本時的提示。
// In the Android and Windows apps: a small notice when there is a newer version. The website is always the newest and never asks.
// The app itself looks once at its start (apps/), sending nothing about you; the page only asks the app what it found.
// "Later" is kept for that version, so that the same one never asks twice.
import { say } from './words.js';

const APPS = ['appassets.androidplatform.net', 'wonderland.example'], KEY = 'wonderland:later';
export const PAGE = 'https://github.com/wander-yd/wonderland/releases/latest';
const parts = v => /^(\d+)\.(\d+)\.(\d+)$/.exec(v ?? '')?.slice(1).map(Number);
export function newer(latest, now) {
  const a = parts(latest), b = parts(now); if (!a || !b) return false;
  const i = a.findIndex((n, k) => n !== b[k]); return i >= 0 && a[i] > b[i];
}

export async function news({ host = location.hostname, store = globalThis.localStorage, waits = [8000, 60000] } = {}) {
  if (!APPS.includes(host)) return null;
  for (const ms of waits) {                                          // offline or slow: try once more, then not until the next start
    await new Promise(k => setTimeout(k, ms));
    const { now, latest } = await fetch('/app/version.json').then(r => r.ok ? r.json() : {}).catch(() => ({}));
    if (!latest) continue;
    let later; try { later = store.getItem(KEY); } catch { /* storage is off */ }
    return newer(latest, now) && later !== latest ? show(latest, store) : null;
  }
  return null;
}

function show(version, store) {
  const box = document.createElement('div'), text = document.createElement('span'), get = document.createElement('a'), later = document.createElement('button');
  box.id = 'news'; box.setAttribute('role', 'status'); get.href = PAGE;
  say(text, '有新版本'); say(get, '下載'); say(later, '以後再說');
  const words = document.createElement('p'); words.append(text, ` v${version}`); box.append(words, get, later);
  get.onclick = () => box.remove();                                  // the app opens it in your own browser
  later.onclick = () => { box.remove(); try { store.setItem(KEY, version); } catch { /* storage is off */ } };
  document.body.append(box); return box;
}
