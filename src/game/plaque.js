// 牆上五格的小牌子，用來換佈置。
// Five small tiles: a ball, a joystick, a gamepad, a television and a die. The one that is lit is how the room looks now.
import * as THREE from 'three';
import { styles, PLAQUE } from './styles.js';

const dot = (g, x, y, r) => { g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); };
const ICON = {
  billiards(g, ink, back) { dot(g, 0, 0, 44); g.fillStyle = back; dot(g, 0, -4, 22); g.fillStyle = ink; g.font = 'bold 34px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('8', 0, -2); },
  arcade(g) { g.beginPath(); g.roundRect(-44, 20, 88, 26, 8); g.fill(); g.fillRect(-6, -22, 12, 44); dot(g, 0, -28, 19); dot(g, 28, 12, 9); },
  esports(g, ink, back) { g.beginPath(); g.roundRect(-50, -24, 100, 46, 23); g.fill(); dot(g, -34, 18, 17); dot(g, 34, 18, 17); g.fillStyle = back; g.fillRect(-38, -6, 24, 8); g.fillRect(-30, -14, 8, 24); dot(g, 20, 4, 6); dot(g, 34, -8, 6); },
  lounge(g, ink, back) { g.beginPath(); g.roundRect(-48, -40, 96, 62, 8); g.fill(); g.fillRect(-22, 30, 44, 9); g.fillStyle = back; g.beginPath(); g.moveTo(-12, -26); g.lineTo(16, -9); g.lineTo(-12, 8); g.fill(); },
  tabletop(g, ink, back) { g.beginPath(); g.roundRect(-40, -40, 80, 80, 14); g.fill(); g.fillStyle = back; for (const [x, y] of [[-20, -20], [20, 20], [0, 0], [20, -20], [-20, 20]]) dot(g, x, y, 8); },
};
const LIT = { billiards: '#8fd6a8', arcade: '#ff86d0', esports: '#7fdcff', lounge: '#ffb27a', tabletop: '#ffc870' };

export function hangPlaque() {
  const c = document.createElement('canvas'); c.width = 760; c.height = 210; const map = new THREE.CanvasTexture(c); map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 8;
  const group = new THREE.Group(), { at, w, h } = PLAQUE, edge = new THREE.MeshBasicMaterial({ color: 0x1d1410 }), flat = new THREE.MeshBasicMaterial({ map });
  const board = new THREE.Mesh(new THREE.BoxGeometry(w + 0.03, h + 0.03, 0.022), edge), art = new THREE.Mesh(new THREE.PlaneGeometry(w, h), flat); board.position.z = 0.011; art.position.z = 0.0235;
  group.add(board, art); group.position.set(...at); group.rotation.y = Math.PI;
  function show(look) {
    const g = c.getContext('2d'); g.fillStyle = '#33241b'; g.fillRect(0, 0, 760, 210);
    styles.forEach(({ id }, i) => {
      const mine = id === look.id, back = mine ? LIT[id] : '#4a372b', ink = mine ? '#22160f' : '#8d745f'; g.save(); g.translate(760 / styles.length * (i + 0.5), 105); g.scale(0.82, 0.82);
      if (mine) { g.shadowColor = LIT[id]; g.shadowBlur = 26; } g.fillStyle = back; g.beginPath(); g.roundRect(-80, -80, 160, 160, 18); g.fill(); g.shadowBlur = 0;
      g.fillStyle = ink; ICON[id](g, ink, back); g.restore();
    });
    map.needsUpdate = true;
  }
  return { group, show, tiles: styles.map(({ id }, i) => ({ id, at: [at[0] - ((i + 0.5) / styles.length - 0.5) * w, at[1], at[2]], w: w / styles.length / 2 - 0.004, h: h / 2 })) };
}
