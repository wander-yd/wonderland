// 雪地上能做的事：捏雪球、抱起來、放下、疊上去、裝扮雪人、拿鏟子、在雪屋裏生火。怎麼做在 src/snow/snow.js。
// What one can do in the snow. Only you play with it so far; the residents laugh when a ball hits them.
export default ({ snow }) => ({
  id: 'snow', icon: 'snow', text: it => it.zh, use: it => it.use(),
  near: who => who.you && snow ? snow.offers().map(it => ({ it, at: it.at })) : [], spots: () => [],
  hand: it => it.man ? snow.handOn(it.man) : it.touch ?? null, sound: it => it.man ? 'pat' : null,
});
