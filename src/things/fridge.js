// 冰箱：開門、關門。
// The fridge. Its door and what is in it are in src/kitchen.
export default ({ player, rest, fridge }) => {
  const near = () => !rest.seat && fridge.inReach(player);
  return { id: 'fridge', icon: 'fridge', near, text: () => fridge.open ? '關上冰箱' : '打開冰箱', use: () => fridge.toggle(), spots: () => near() ? [{ id: 'fridge', box: fridge.box }] : [] };
};
