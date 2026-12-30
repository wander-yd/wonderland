// 冰箱：開門、關門。
// The fridge. Its door and what is in it are in src/kitchen.
export default ({ fridge }) => {
  const { box: b } = fridge, near = ({ body, rest }) => !rest.seat && fridge.inReach(body) ? [{ it: 'fridge', at: [(b[0] + b[3]) / 2, 1, b[5]] }] : [];
  return { id: 'fridge', icon: 'fridge', near, text: () => fridge.open ? '關上冰箱' : '打開冰箱', use: () => fridge.toggle(), hand: () => fridge.hand, stay: 0.5, sound: () => 'seal', spots: who => near(who).map(({ it }) => ({ id: 'fridge', it, box: b })) };
};
