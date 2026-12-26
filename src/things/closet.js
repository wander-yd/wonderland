// 更衣間的衣櫃：打開換衣服的選單。
// The wardrobe in the dressing room upstairs. It opens the clothes in the menu.
const BOX = [12.5, 3, 5.5, 12.68, 5.1, 7.25];

const byCloset = p => p.y > 2.9 && p.y < 3.4 && p.x > 12.6 && p.x < 13.75 && p.z > 5.4 && p.z < 7.4;
export default ({ player, rest, wardrobe }) => {
  const near = () => !rest.seat && byCloset(player);
  return { id: 'closet', icon: 'hanger', near, text: () => '打開衣櫃', use: () => wardrobe.open(), spots: () => near() ? [{ id: 'closet', box: BOX }] : [] };
};
