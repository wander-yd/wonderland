// 擺手腳時，畫面角落的側面小圖。
// The small view from the side while a hand or foot is chosen, so that near and far can be seen. A tap on it turns the view there.
//
//   const aside = createAside({ view, lens, camera, room, figure, limb, turn })
//   limb(): 'handR', 'footL', ... or null when there is nothing to show. figure(): { body, group } as for src/pose/view.js. turn(yaw).
//   aside.draw(renderer, level)   after the figures have moved and before the picture itself is drawn: only the figure, into a corner
//   aside.place(held)             once a frame: in the corner away from the limb; held keeps it where it is during a pull
//   aside.shut()
import * as THREE from 'three';
import { clamp } from '../maths.js';

// 可以改：小圖高度（畫面高的幾分之幾），和最小、最大幾點。
const HIGH = { share: 0.16, least: 92, most: 190 };
const BACK = new THREE.Color('#6b5d50');

export function createAside({ view, lens, camera, room, figure, limb, turn }) {
  let box = null, beat = 0, keep = '', small = null, right = false;
  const eye = new THREE.PerspectiveCamera(30, 0.75, 0.05, 40), was = new THREE.Color(), port = new THREE.Vector4(), cut = new THREE.Vector4(), V = () => new THREE.Vector3();
  const world = (who, n) => who.body.P[n].clone().applyMatrix4(who.group.matrixWorld);
  const screen = p => { const v = p.clone().project(lens); return { x: (v.x + 1) / 2 * innerWidth, y: (1 - v.y) / 2 * innerHeight }; };
  // The quarter turn that brings the look round to the side the limb is on.
  function side(who, id) {
    const out = new THREE.Vector3(id.endsWith('L') ? 1 : -1, 0, 0).applyQuaternion(who.body.W.hips).transformDirection(who.group.matrixWorld), a = camera.yaw + Math.PI / 2;
    return (Math.sin(a) * out.x + Math.cos(a) * out.z > 0 ? 1 : -1) * Math.PI / 2;
  }
  function make() {
    box = Object.assign(document.createElement('canvas'), { className: 'from-side', tabIndex: 0 }); box.setAttribute('role', 'button'); box.setAttribute('aria-label', '側面');
    const go = () => { const who = figure(), id = limb(); if (who && id) turn(camera.yaw + side(who, id)); };
    box.addEventListener('click', go); box.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); e.stopPropagation(); go(); } });
    box.addEventListener('touchstart', e => e.preventDefault(), { passive: false }); box.addEventListener('pointerup', e => { if (e.pointerType !== 'mouse') go(); });
    view.after(box);
  }
  return {
    shut() { box?.remove(); box = null; keep = ''; },
    place(held) {
      const who = figure(), id = limb(); if (!who || !id) { if (box) box.hidden = true; keep = ''; return; }
      if (!box) make(); box.hidden = false;
      const r = room(), h = Math.round(clamp(innerHeight * HIGH.share, HIGH.least, HIGH.most)), w = Math.round(h * 0.75), hand = id.startsWith('hand'), s = id.at(-1);
      who.group.updateWorldMatrix(true, false);
      if (!held || keep !== id) { keep = id; right = screen(world(who, (hand ? 'upperArm' : 'upperLeg') + s)).x < screen(world(who, 'hips')).x; }
      // For a hand low, above the buttons; for a foot high, under the round buttons: seldom in the way.
      const x = Math.round(right ? r.x + r.w - w - 10 : r.x + 10), y = Math.round(hand ? Math.max(r.y + 110, r.y + r.h - h - 72) : r.y + Math.min(116, Math.max(8, r.h - h - 8)));
      Object.assign(box.style, { left: x + 'px', top: y + 'px', width: w + 'px', height: h + 'px' });
      const under = (hand ? ['hand', 'lowerArm'] : ['foot', 'lowerLeg']).some(n => { const p = screen(world(who, n + s)); return p.x > x - 14 && p.x < x + w + 14 && p.y > y - 14 && p.y < y + h + 14; });
      box.classList.toggle('pale', under);
    },
    draw(renderer, level) {
      const who = figure(), id = limb(); if (!box || box.hidden || !who || !id || beat++ % (level === 'low' ? 4 : 2)) return;
      const w = box.clientWidth, h = box.clientHeight, ratio = renderer.getPixelRatio(); if (!w || !h) return;
      if (box.width !== Math.round(w * ratio) || box.height !== Math.round(h * ratio)) { box.width = Math.round(w * ratio); box.height = Math.round(h * ratio); }
      // Far enough for the whole figure, raised arms too.
      const points = who.body.joints.filter(n => who.body.P[n]).map(n => world(who, n)); points.push(world(who, 'head').add(new THREE.Vector3(0, 0.25, 0)), new THREE.Vector3(who.group.position.x, who.group.position.y, who.group.position.z));
      const low = Math.min(...points.map(p => p.y)), high = Math.max(...points.map(p => p.y)), mid = points.reduce((a, p) => a.add(p), V()).divideScalar(points.length); mid.y = (low + high) / 2;
      const wide = Math.max(...points.map(p => Math.hypot(p.x - mid.x, p.z - mid.z))), far = Math.max((high - low) / 2 + 0.14, (wide + 0.12) * h / w) / Math.tan(15 * Math.PI / 180), yaw = camera.yaw + side(who, id);
      eye.aspect = w / h; eye.position.set(Math.sin(yaw) * far, 0.06 * far, Math.cos(yaw) * far).add(mid); eye.lookAt(mid); eye.updateProjectionMatrix(); eye.updateMatrixWorld();
      renderer.getViewport(port); renderer.getScissor(cut); const test = renderer.getScissorTest(), alpha = renderer.getClearAlpha(), auto = renderer.autoClear; renderer.getClearColor(was);
      renderer.setViewport(0, 0, w, h); renderer.setScissor(0, 0, w, h); renderer.setScissorTest(true); renderer.setClearColor(BACK, 1); renderer.autoClear = true;
      renderer.render(who.group, eye);
      const pen = box.getContext('2d'); pen.drawImage(renderer.domElement, 0, renderer.domElement.height - box.height, box.width, box.height, 0, 0, box.width, box.height);
      // A ring at the hand or foot that is chosen.
      const at = world(who, id).project(eye); pen.beginPath(); pen.arc((at.x + 1) / 2 * box.width, (1 - at.y) / 2 * box.height, 7 * ratio, 0, 7); pen.lineWidth = 2.5 * ratio; pen.strokeStyle = '#ff9c6e'; pen.stroke();
      renderer.setViewport(port); renderer.setScissor(cut); renderer.setScissorTest(test); renderer.setClearColor(was, alpha); renderer.autoClear = auto;
    },
  };
}
