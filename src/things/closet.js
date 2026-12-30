// 更衣間的衣櫃：打開換衣服的選單。
// The wardrobe in the dressing room upstairs. It opens the clothes in the menu, so it is only for you.
const BOX = [12.5, 3, 5.5, 12.68, 5.1, 7.25], AT = [BOX[3], 4, 0];

const byCloset = p => p.y > 2.9 && p.y < 3.4 && p.x > 12.6 && p.x < 13.75 && p.z > 5.4 && p.z < 7.4;
export default ({ wardrobe }) => {
  const near = ({ you, body, rest }) => you && !rest.seat && byCloset(body) ? [{ it: 'closet', at: [AT[0], AT[1], Math.max(BOX[2], Math.min(BOX[5], body.z))] }] : [];
  return { id: 'closet', icon: 'hanger', near, text: () => '打開衣櫃', sound: () => 'door', use: () => wardrobe.open(), spots: who => near(who).map(({ it }) => ({ id: 'closet', it, box: BOX })) };
};
