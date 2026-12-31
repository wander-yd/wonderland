// 替人物拍一張小照片，用在「你是誰」和「造型」的卡片上。
// Small pictures of somebody as they look now, for the cards in the menu. Kept in this browser only, apart from the looks themselves: they can always be taken again.
//
//   const snaps = createSnaps({ renderer, scene, redraw });
//   snaps.of(key)                the picture as an address, or null
//   snaps.take(key, home)        takes it from the front, as they stand or sit there; says whether it did, for nobody is photographed lying down. redraw(): draws the house again over it
//   snaps.put(key, picture), snaps.drop(...keys)
import * as THREE from 'three';
import { readData, write } from '../kept.js';
import { spare } from '../steady.js';

// 可以改：W、H 是照片的寬和高（像素），MOST 是最多留幾張，PAPER 是底色。
const W = 180, H = 300, MOST = 80, PAPER = '#e9e1d6';
// Where the face is in every one of them, for round pictures: the middle and half its width, in pixels.
export const FACE = { x: 90, y: 50, r: 30 };
export function createSnaps({ renderer, scene, redraw = () => {} }) {
  let all = {}; const load = () => { const d = readData('snaps'); if (d && typeof d === 'object' && !Array.isArray(d)) all = d; };
  // Another tab may have added some, so each change starts from what is stored. The oldest go first.
  const change = f => { load(); f(all); for (const k of Object.keys(all).slice(0, -MOST)) delete all[k]; write('snaps', all); }, studio = new THREE.Scene(), lens = new THREE.PerspectiveCamera(14, W / H, 0.1, 30), p = new THREE.Vector3(), white = new THREE.Color(1, 1, 1); studio.background = new THREE.Color(PAPER);
  function shoot(home) {
    const { her } = home, { group, bones } = her, was = { parent: group.parent, visible: group.visible, view: renderer.getViewport(new THREE.Vector4()), sun: her.sun.value.clone(), side: her.sun.side?.value.clone() }, share = renderer.getPixelRatio(), { width, height } = renderer.domElement;
    // From in front of their hips. The face is at the same height in every picture, whatever their size, also when they sit.
    group.updateMatrixWorld(true); const head = bones.head.getWorldPosition(new THREE.Vector3()), tall = Math.max(0.6, her.at.head.y * 1.12), turn = her.body.facing, seen = tall * 1.14, far = seen / 2 / Math.tan(lens.fov * Math.PI / 360);
    const middle = head.y + tall * 0.035 - seen * (0.5 - FACE.y / H); lens.position.set(head.x + Math.sin(turn) * far, middle, head.z + Math.cos(turn) * far); lens.lookAt(p.set(head.x, middle, head.z));
    // Drawn into a corner of the picture on the screen and copied from there at once, so the colours are the ones you see. Nobody sees it: the house is drawn over it before the next picture.
    const k = Math.min(2, Math.floor(Math.min(width / W, height / H) * 100) / 100), w = Math.round(W * k), h = Math.round(H * k), c = document.createElement('canvas'); c.width = W; c.height = H;
    try {
      studio.fog = scene.fog; studio.add(group); group.visible = true; her.setLight(white); her.sun.side?.value.set(0, 0, 0, 0, 0, 0, 0, 0, 0); her.sun.value.set(Math.sin(turn + 0.5), 0.6, Math.cos(turn + 0.5)).normalize(); renderer.setViewport(0, 0, w / share, h / share); renderer.setScissor(0, 0, w / share, h / share); renderer.setScissorTest(true); renderer.render(studio, lens);
      const g = c.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(renderer.domElement, 0, spare(renderer.domElement) + height - h, w, h, 0, 0, W, H); const small = c.toDataURL('image/webp', 0.82); return small.startsWith('data:image/webp') ? small : c.toDataURL('image/jpeg', 0.82);      // Safari writes no webp
    } finally { renderer.setScissorTest(false); renderer.setViewport(was.view); was.parent?.add(group); group.visible = was.visible; her.sun.value.copy(was.sun); if (was.side) her.sun.side.value.copy(was.side); if (home.shine) her.setLight(home.shine); redraw(); }
  }
  load();
  return {
    of: key => typeof all[key] === 'string' && all[key].startsWith('data:image/') ? all[key] : null,
    take(key, home) {
      const her = home?.her; if (!her?.group.parent || her.seat?.pose === 'lie' || her.body.moves?.stance === 'prone') return false;
      try { const picture = shoot(home); change(all => { delete all[key]; all[key] = picture; }); return true; } catch (e) { console.warn('No picture:', e); return false; }
    },
    drop: (...keys) => change(all => { for (const k of keys) delete all[k]; }), put(key, picture) { if (picture) change(all => { all[key] = picture; }); },
  };
}
