// 更衣間的衣櫃：推開門，打開換衣服的選單；選單關上，門也關上。
// The wardrobe in the dressing room upstairs. Its door slides open, then the clothes come up in the menu, so it is only for you; the door shuts when the menu does.
const BOX = [12.5, 3, 5.5, 12.7, 5.1, 7.3], LATER = 0.6;              // seconds from the touch to the menu

const byCloset = p => p.y > 2.9 && p.y < 3.4 && p.x > 12.6 && p.x < 13.75 && p.z > 5.4 && p.z < 7.4;
export default ({ wardrobe, closet, menu }) => {
  let wait = 0; const near = ({ you, body, rest }) => you && !rest.seat && byCloset(body) ? [{ it: 'closet', at: [BOX[3], 4, Math.max(BOX[2], Math.min(BOX[5], body.z))] }] : [];
  return {
    id: 'closet', icon: 'hanger', near, text: () => '打開衣櫃', use: () => { closet.set(true); wait = LATER; }, hand: () => closet.now, stay: 0.5, reset: () => closet.set(false),
    step(dt) { closet.step(dt); if (wait > 0) { if ((wait -= dt) <= 0) wardrobe.open(); } else if (closet.open && !menu.isOpen) closet.set(false); },
    spots: who => near(who).map(({ it }) => ({ id: 'closet', it, box: BOX })),
  };
};
