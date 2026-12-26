// 走近別人時，頭旁邊的小選單：揮手、聊天、擁抱。
// What you can do with someone near (wave, chat, hug, come along): F when you face them, or a click on them, opens a small menu beside their head.
// The buttons themselves are #meet, filled in by src/life/page.js, with their keys; those work without opening it. When there is only one thing to do, F does that at once.
// While you hold a hand or carry Lumo, only what ends or changes that is offered, and near() is the one you hold.
import { keyOf } from './keys.js';
import * as THREE from 'three';

// near(): { id } or null. head(id, v): fills in where their head is, false when unknown. opened(id): told who it is about, null when it shuts.
export function createBeside({ box, row, lens, near, head, opened = () => {} }) {
  const v = new THREE.Vector3(), all = () => [...row.querySelectorAll('button')].filter(b => !b.hidden); let who = null;
  const open = id => { if (id !== who) opened(id); who = id; box.hidden = !id; if (id) place(); };
  const start = id => { const can = row.hidden ? [] : all(); if (can.length === 1) can[0].click(); else if (can.length) open(id); };
  // On the side of the head with more room, never past the edge.
  function place() {
    if (!head(who, v)) return; v.project(lens); if (v.z > 1) return; const w = box.offsetWidth, h = box.offsetHeight, x = (v.x + 1) / 2 * innerWidth, y = (1 - v.y) / 2 * innerHeight, gap = 34, right = x + gap + w < innerWidth - 14 || x < innerWidth / 2;
    box.style.left = Math.max(14, Math.min(innerWidth - w - 14, right ? x + gap : x - gap - w)) + 'px'; box.style.top = Math.max(70, Math.min(innerHeight - h - 90, y - 24)) + 'px';
  }
  row.addEventListener('click', e => { if (e.target.closest('button')?.id !== 'talk') open(null); });       // while you chat it stays, to end it
  addEventListener('keydown', e => {
    if (e.target.type === 'text' || e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
    if (keyOf(e) === 'menu' && who) { e.preventDefault(); e.stopImmediatePropagation(); open(null); }
  }, true);
  return {
    open, start, get who() { return who; },
    step(free) {
      const n = near(), can = row.hidden || !free ? [] : all(); if (who && (!can.length || n?.id !== who)) open(null); if (who) place();
    },
  };
}
