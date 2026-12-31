// Wander 的筆記本每一頁畫了什麼。
// The pages of the notebook on the desk, drawn in ink: on the left a few lines of writing, on the right a sketch.
export const PAGES = 4;
const INK = '#4a4148', PLUM = '#6f5a86';
function writing(g, page) { g.strokeStyle = INK; g.lineWidth = 2.4; const lines = [11, 7, 9, 5][page]; for (let i = 0; i < lines; i++) { g.beginPath(); for (let x = 28; x < 215 - (i * 29 + page * 17) % 70; x += 4) g.lineTo(x, 44 + i * (page === 3 ? 34 : 26) + Math.sin(x * 1.3 + i + page * 5) * 3); g.stroke(); } }
const line = (g, ...p) => { g.beginPath(); p.forEach(q => g.lineTo(...q)); g.stroke(); }, oval = (g, x, y, a, b, r = 0, from = 0, to = 7) => { g.beginPath(); g.ellipse(x, y, a, b, r, from, to); g.stroke(); };
const SKETCH = [
  g => { g.lineWidth = 2.4; for (let i = 0; i < 4; i++) oval(g, 385 + i * 5, 150 - i * 3, 92 - i * 23, 66 - i * 16, 0.3); g.strokeStyle = PLUM; g.lineWidth = 4; g.setLineDash([9, 8]); g.beginPath(); g.moveTo(290, 310); g.bezierCurveTo(330, 180, 420, 260, 400, 150); g.bezierCurveTo(390, 90, 460, 80, 505, 40); g.stroke(); g.setLineDash([]); },
  g => {                                                                // the house, with smoke
    g.lineWidth = 3; line(g, [300, 180], [385, 95], [470, 180]); line(g, [316, 168], [316, 262], [454, 262], [454, 168]); line(g, [425, 134], [425, 100], [442, 100], [442, 150]); line(g, [366, 262], [366, 208], [402, 208], [402, 262]); for (const x of [330, 416]) { line(g, [x, 190], [x + 24, 190], [x + 24, 214], [x, 214], [x, 190]); }
    g.strokeStyle = PLUM; g.lineWidth = 2.6; g.beginPath(); g.moveTo(433, 92); g.bezierCurveTo(418, 76, 452, 66, 436, 48); g.bezierCurveTo(426, 36, 446, 28, 442, 18); g.stroke(); g.strokeStyle = INK; for (const [x, h] of [[286, 70], [486, 84]]) { line(g, [x, 270], [x, 270 - h]); for (let i = 1; i < 5; i++) line(g, [x - 5 * i, 262 - h + i * 15], [x, 252 - h + i * 13], [x + 5 * i, 262 - h + i * 15]); } line(g, [274, 274], [340, 268], [420, 272], [500, 266]);
  },
  g => {                                                                // stars, joined up
    const p = [[300, 88], [344, 112], [380, 104], [420, 132], [414, 184], [470, 200], [488, 146]]; g.strokeStyle = PLUM; g.lineWidth = 2; g.setLineDash([5, 6]); line(g, ...p, p[3]); g.setLineDash([]); g.strokeStyle = INK; for (const [x, y] of [...p, [318, 230], [356, 262], [452, 70]]) for (let k = 0; k < 4; k++) { const a = k * Math.PI / 4, r = k % 2 ? 5 : 9; line(g, [x - Math.cos(a) * r, y - Math.sin(a) * r], [x + Math.cos(a) * r, y + Math.sin(a) * r]); }
  },
  g => {                                                                // somebody with gills and a long tail
    g.lineWidth = 3; oval(g, 356, 150, 50, 40); for (const e of [-1, 1]) for (let i = 0; i < 3; i++) { g.strokeStyle = PLUM; const a = -0.75 + i * 0.5, x = 356 + e * 48 * Math.cos(a), y = 150 + 38 * Math.sin(a); g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + e * 22, y - 16 + i * 6, x + e * 36, y - 14 + i * 14); g.stroke(); } g.strokeStyle = INK; g.fillStyle = INK; for (const e of [-1, 1]) { g.beginPath(); g.arc(356 + e * 25, 146, 4.5, 0, 7); g.fill(); } oval(g, 356, 156, 12, 7, 0, 0.3, 2.84);
    g.beginPath(); g.moveTo(376, 187); g.bezierCurveTo(420, 200, 430, 250, 474, 238); g.bezierCurveTo(496, 230, 492, 206, 478, 212); g.stroke(); g.beginPath(); g.moveTo(336, 187); g.bezierCurveTo(330, 236, 390, 268, 440, 258); g.stroke(); line(g, [340, 212], [322, 226]); line(g, [396, 256], [390, 276]);
  },
];
// What lies open: the writing of one page and the sketch of another, while a sheet goes over.
export function drawPages(g, left, right) {
  g.fillStyle = '#efe6d5'; g.fillRect(0, 0, 512, 352); g.fillStyle = 'rgba(90,70,60,.22)'; g.fillRect(252, 0, 8, 352); g.lineCap = g.lineJoin = 'round'; writing(g, left); g.strokeStyle = INK; SKETCH[right](g);
}
