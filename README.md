# Wonderland 雪地木屋

A small walkable 3D house in a snowy forest at dusk, built with three.js. Sit by the fire, at a window, or lie down. The introduction and the guides are in Traditional Chinese; the developer notes further down are in English.

一間可以走進去的 3D 木屋，用瀏覽器打開就能玩。你可以扮演住在裏面的角色，坐下、換衣服、捏角色、擺姿勢、換房間佈置。

**想看懂或自己改，從這兩份開始：**

- [程式怎麼運作，想改什麼開哪個檔](docs/guide.md)：整間屋子的講解、改壞了怎麼還原、怎麼找出錯的地方、怎麼看測試。
- [素材在哪裏，怎麼換成自己的](docs/assets.md)：模型、貼圖、聲音、動作、字型，以及每一種的來源和授權。

## 打開來玩

這個專案沒有「編譯」這一步，存檔後重新整理網頁就會看到修改。只是不能直接雙擊 `index.html`，瀏覽器不准那樣載入模型，要先開一個小伺服器。

1. 下載整個專案：在 GitHub 頁面按 Code，再按 Download ZIP，然後解壓縮。會用 git 的話，用 `git clone`。
2. 安裝 [Python](https://www.python.org/downloads/)。
3. 在專案資料夾裏開終端機，輸入 `python3 -m http.server 8080`。Windows 通常是 `py -m http.server 8080`。
4. 用瀏覽器打開 http://localhost:8080 。要停止，就在終端機按 Ctrl+C。

## 測試

測試需要 [Node.js](https://nodejs.org/)，不用另外安裝套件。

| 指令 | 做什麼 |
|---|---|
| `npm test` | 跑全部測試：每個房間走一遍、每個座位坐一次、每個角色動一動 |
| `node tests/words.mjs` | 只跑一個測試，這個是檢查文字有沒有漏翻譯 |
| `node tools/same.cjs <改之前的資料夾>` | 比較改之前和改之後：同樣走一遍，骨頭、文字、畫面有沒有不同（要有 Playwright） |
| `node tools/approve.mjs` | 看哪個角色的樣子還缺主人點頭；點頭之後也用它記下來 |
| `node tools/turnaround.cjs <資料夾> <模型.json>` | 不帶透視畫出一個模型的正面、側面、背面，拿來和設計圖比身材比例（要有 Playwright），做法在[加一位角色](docs/guide.md#加一位角色) |
| `npm run bake` | 重新計算燈光，約四分鐘。改了牆、家具位置或燈之後要跑 |

測試失敗時怎麼讀，寫在[講解的這一節](docs/guide.md#怎麼看測試的錯誤)。

## 資料夾地圖

| 位置 | 裏面是什麼 |
|---|---|
| `index.html` | 網頁本身，按鈕的樣子和版面也在這裏 |
| `src/main.js` | 把所有零件接在一起，每一格畫面都從這裏開始 |
| `src/people/` | 每位角色共用的身體：走路、坐下、看人、衣服避開手，還有住在這裏的人的名單 |
| `src/things/` | 可以用的東西：電視、冰箱、衣櫃、浴缸、水龍頭、馬桶、壁爐、蠟燭、燈，一樣一個檔案 |
| `src/kept.js` `src/maths.js` | 瀏覽器記住的東西；到處都用的小計算 |
| `src/layout.js` | 屋子的平面圖：房間、牆、家具、座位、燈 |
| `src/wander/` `src/lotus/` `src/daisy-home/` `src/metachan/` `src/lumo/` | 五位角色 |
| `src/room/` `src/daisy/` `src/meta/` `src/game/` `src/bedroom/` | 五個可以換佈置的房間（Lotus、Daisy、Metachan、遊戲室、Wander） |
| `src/colours.js` | 屋子的顏色 |
| `src/kitchen/` `src/festive/` `src/lamps/` `src/bath/` `src/hearth/` `src/sky/` | 廚房、平時和聖誕的樣子、開關燈、浴室的水、壁爐的火、時間和天氣 |
| `src/maker/` `src/bases/` | 捏角色、新人物和造型、三個素體 |
| `src/wardrobe/` | 衣服 |
| `src/pose/` `src/life/` | 姿勢和自訂動作、角色的日常和互動 |
| `src/desk/` | 桌面上的 Daisy，只有 Windows 程式有 |
| `src/talk/` | 對話：前綴決定誰在說、頭上的泡泡、說過的話 |
| `src/voice/` | 把對話念出來：下載模型、每個人的聲音、錄自己的聲音 |
| `src/guest/` | 玩家上傳自己的模型 |
| `src/finish/` | 頭髮、皮膚、布料的質感 |
| `src/words.js` `src/words/` | 介面文字和翻譯 |
| `src/hearing/` | 聲音怎麼從門口傳過來、回音、唱片機和音樂 |
| `sounds/` | 聲音和音樂，以及它們的來源 |
| `tests/` `tools/` | 測試；產生燈光、預覽圖等的小工具 |
| `apps/` | 把同一間屋子包成 Android 和 Windows 程式 |
| `vendor/` | 別人寫的程式庫（three.js、three-vrm、onnxruntime-web），不要改 |

## 授權

這個專案目前沒有整體的授權條款，所以公開看得到不代表可以隨意拿去用。用到的外部素材和程式庫各有自己的授權，列在 [docs/assets.md](docs/assets.md)。

## Developer notes

How it hangs together, and what may know what (`node tests/plugin.mjs` checks the first two):

- **A character is a folder** with `person.js` (who they are: height, eyes, place or room, habits, how to load them), `measures.js` (what their model measures and is made of), the figure itself (`wander.js`, `lotus.js`, `daisy.js`, `metachan.js`) and `home.js` (only what differs from `src/people/home.js`). `src/people/all.js` lists them. What is shared asks `person.js` and never asks for a name.
- **A figure needs no house.** `person.make(ground, calm, { shape })` gives a body with `update(dt, who, drive)`, `sit(seat)`, `stand()`, `place(x, y, z, facing)` and `wear(outfit)`; `ground(x, z, y)` is the height of the floor. `src/people/body.js` is that body, `figure.js` builds it from a model, `look.js` turns the head and blinks. Another page can use them without the rest.
- **A thing that can be used is a file in `src/things/`**: `near(who)`, `text`, `icon`, `use`, `spots`, explained at the top of `things.js`. The key F, the button and the pointer all follow from it. It is told who uses it, and never asks for the player. With `hand(it)` a hand goes there first and `use` comes at the touch (`touch.js`, the gesture `reach` in `src/life/acts.js`); `sound` names a small sound of `src/small-sounds.js`, which are worked out instead of recorded.
- **F does whatever is in front of you.** `src/use.js` asks the things, the seats and the people what is within reach and picks the one you face. Something new to use hands it a list with `use.add()`.
- **Every key is written once**, in `src/keys.js`; the game, the guide and the small key signs read it there (`node tests/keys.mjs`).
- **A room with looks is a folder** with a `styles.js`, listed in `src/rooms.js`; `src/looks.js` has what they share.
- `src/main.js` only joins these. The small sums are in `src/maths.js`; don't write another `clamp`.

- `src/layout.js` describes the house once, in metres. Walls, collision, camera blocking, furniture, lamps and the map all come from it.
- `src/world.js` turns the layout into plain blocks. `src/bumps.js` adds what sticks out of them, taken from the drawn shapes of the house and of each look: lamp shades, the mantel, beanbags. Whatever you draw in `build(s)` is in the way, or gets stepped on when it is low; you don't have to add a block for it. What `props()` adds is not. What hangs flat on a wall (`world.flats`: frames, curtains, folded doors) stops nobody, but arms and wide bodies keep clear of it. `src/player.js` and `src/camera.js` use them for walking and looking.
- `src/house.js` draws the house from simple shapes (`src/shapes.js`). `src/materials.js` paints the wood, stone and fabric. `src/forest.js` makes the sky, pines and falling snow.
- `src/painted.js` is the style of the picture (選單 > 房間 > 燈和裝飾 > 畫風, or `?paint=brush` for one visit). Every material of the house, and every figure through `around.js`, passes its light through `painted()`: soft bands of brightness, violet dark, orange where light turns to dark. The colours of both styles are in `LOOK`. They are worked out once into a small table (`table()`), and the shader looks them up: doing the sums for every point cost a weak laptop 1 ms a picture, the table 0.3 ms. The style 油畫筆觸 also paints every texture again in strokes (`src/brush.js`; `BRUSH` says how long, how wide and how loose for each material) and puts a glow in the air round the fire and the lamps (`src/air.js`, left out on low). Nothing has to be baked.
- `src/kitchen/` is the kitchen up close: `kitchen.js` the shapes, `kit.js` rounded boxes, turned pieces and rods, `surface.js` the painted grain, joints and weave with their relief and shine, `draw.js` the fridge door. It has its own baked light, so other rooms can reuse the same tools.
- `src/rest.js` sits you down and gets you up. From outside, the camera goes to where all of you shows (`outsideOf`); in first person it looks at what the seat faces. The choice of view stays from seat to seat. The seats are listed in `src/layout.js`.
- `src/around.js` gives people the light of the room: how much reaches them, its colour, and what comes from which side, so the side towards the fire is warm and the one towards a window cool, with a rim against the light. To keep the drawn look, brightness goes in steps (`STEPS`, `EDGE`) and only the colour changes softly; faces get no steps. `SIDES`, `DARK` and `RIM` at the top say how strong it all is, `LINE` how much light the outline takes, and `FLOOR` in `src/felt.js` what the floor gives back; nothing has to be baked. `src/felt.js` works out what reaches a spot in this house, a few times a second for one point of the body (0.03 ms on a computer), and every material of a figure uses it through `bathe()`, its outline through `ink()`: call that last in `onBeforeCompile` when you make a new one. How much of a character's own colour stays is the `keep` number in the call of `tone()` in each `home.js` (`light` in the spec).
- `src/grounded.js` draws the soft shadows under feet, bodies and whoever sits or lies, for everyone in the picture, as one mesh.
- `src/tracks.js` leaves footprints in the snow: one flat picture for each step, lying on the snow, all drawn as one mesh (`MOST` of them, the oldest goes first). It watches the feet the way the motion has them (`motion.feet`) and prints one when it comes down on the ground outside, for everybody. Falling snow fills them: `sky.fallen` counts how much has come down, `FILL` is how much it takes. Nothing is drawn before the first step. `node tests/tracks.mjs` checks it.
- `src/shadows.js` draws the soft shadows where things stand: furniture, posts and lamps from `src/layout.js`, the looks of the bedrooms, the trees and the snowman. New furniture gets one by itself. It is one flat mesh for the house and one for each look.
- `src/festive/` is how the shared rooms are dressed (選單 > 房間 > 燈和裝飾). `?decor=plain` or `?decor=christmas` picks one. **Christmas** is the house as `src/layout.js` and `src/house.js` build it, with the garland and the string lights, which have baked light of their own and give none. **Every day** (平時) is dark walnut with other sofas, bookcases and rugs: `everyday.js` lists the colours (`WOOD`, `KITCHEN`) and what stands there instead of a line of `furniture` (`instead`), `everyday-shapes.js` builds it. Rooms with looks of their own keep their colours. The colours are changed in place; the furniture has its own light and says what it changes in the house (`everyday-light.js`, only loaded every day), so moving it needs `npm run bake`, or only `node tools/layers.mjs`, `node tools/bake.mjs festive/everyday` and `node tools/day.mjs festive-everyday` (one minute). `node tests/everyday.mjs` checks that nothing of Christmas is left and that going there and back leaves no trace. Another season is a line in `styles.js` and something to hang in `hang.js`.
- `src/sound.js` is everything that is heard; the parts are in `src/hearing/`. **`ways.js`** finds the openings between the rooms in the walls themselves, so moving a wall in `src/layout.js` is enough: a sound takes the shortest way through them, softer with distance, duller round corners, and seems to come from the doorway. `air.js` puts sounds at a place and adds the echo of the room you are in (none in the quality mode for weak devices). `sound.at(name, [x, y, z])` plays a small sound: recordings are listed in `recorded.js`, the ones worked out while you play in `src/small-sounds.js`. `doings.js` watches what everyone does (`CUES`: turning a page, pouring tea). `music.js` has the songs of the record player (`SONGS`) and the faint score. Sources and licences are in `sounds/credits.txt`; `tests/sound.mjs` fails for a file without one. `node tools/sound.cjs` listens in the real house.
- `src/menu.js` is the one menu for everything that can be switched: one strip at the bottom, the same on a computer and a phone. The parts are at its bottom (角色, 動作, 衣服, 外形, 房間), the pages of a part at its top, and the settings have a round button at the top right. Add a row from anywhere with `menu.add({ tab, kind, zh, get, set })`, where `tab` is the page; the kinds are listed at the top of the file. `TABS` there lists the parts, with an icon from `src/icons.js`, and their pages; `menu.page(part, id, zh)` adds a page from elsewhere, as every room does. A page without rows to show has no button. A row goes in the page, on the picture (`place: 'stage'`) or over the strip (`'status'`). A line that is too long slides. After changing a tab, run `node tools/menu.cjs [folder]`: it opens every page on four screens in both languages and fails if something is cut off, too small for a thumb or hides too much of the picture.
- `src/pose/figures.js` is every movement you can make by yourself, as small drawn figures: gestures, ready poses, ready motions, and your own. **Which ones are on which page is the list `PAGES` at the top**; the figures are drawn from the pose itself.
- `src/words.js` puts everything people read in the language they chose (the button 設定 at the top right > 一般). The code is written in Traditional Chinese, and the Chinese sentence is the key: `t('坐下')`, or `t('{name}：{cm} 公分', { name, cm })` with values. Menu rows are translated by the menu itself. English is in `src/words/en.js`; for another language add a file like it and a line in `LANGUAGES`. A first visit follows the browser's language, `?lang=en` or `?lang=zh-Hant` picks one, and `?still` stays Chinese for the tests. `node tests/words.mjs` lists every sentence that has no translation yet.
- `src/clear.js` fades the buttons, the floor plan and the name of the room while you walk or look round, and brings them back when you stop or tap (the button 設定 at the top right > 一般: 自動, 一直顯示, 隱藏). Something new on the picture that is not needed on the way joins that rule at the end of the styles in `index.html`.
- `src/map.js` draws the floor plan, with a round face for everybody else (`face` in each `person.js`: which part of their picture in `src/wardrobe/pictures/`, and the colour of the ring). The other floor is fainter with an arrow up or down; pointing at a face, or a tap, says who it is and what they are doing (`src/life/doing.js` has the words).
- `src/names.js` holds two settings (the button 設定 at the top right > 一般). 平面圖上的角色 is who shows on the plan: 小圓臉和名字, 小圓臉, 不顯示. 頭上的名字 is the small names over the heads: 一直, 走近時 (close, or pointed at), 不顯示; N goes through these. Neither changes the other. The numbers on top say how close is close, where a name fades and how big it is. Names never show through walls. `node tests/names.mjs` checks that.
- `src/point.js` is using things with the mouse or a finger: what the pointer is on lights up and gets a word beside the pointer, a click or a short tap uses it, a drag still turns the view. `src/reach.js` says what is in reach and how far that is (`REACH`). A new thing to use is a file in `src/things/` (see below). The signs by the doors work by themselves: `hang...()` returns `tiles`, one for each look.
- `src/hint.js` is that light, one piece for everything, and **new furniture needs nothing extra**. A seat lights up the place your body will take, worked out from its line in `seats` (position, direction, height, pose; the sizes are in `BODY`). Anything else gets an edge in its own shape: the triangles of the house that lie in the `box` you gave to `point.add`. It lies in the house, so people in front cover it. Colours and the width of the edge are at the top (`EDGE`, `FILL`, `PX`).
  - `seat` in `point.add` is a line of `seats`; `spot: (x, z) => seat` gives one for where the pointer is (the floor sofa); `flat: true` is for something painted on a board (the signs); `word: true` shows only the word (people).
  - `node tools/hint.cjs [folder]` walks through the whole house in every look of every room and fails if anything that can be clicked has no light of its own. Usually its `box` is then too small or in the wrong place.
- `src/beside.js` is the small menu beside somebody (click them, or T); its buttons are `#meet` in `index.html`, filled in by `src/life/page.js`.
- `src/prompts.js` keeps the buttons in the corner small (`#acts`): one or two words for a few seconds (`NAMED`), then only the key, or on touch the picture. Give a new one a short word and an icon.
- `src/guide.js` is the guide: one line for each control, with the keys and the touch drawing. The same lines show over the picture with `?`.
- `src/talk/` is the conversation (Enter, or the button at the top): you write every line, and a tag in front picks who says it, as in Tupperbox and PluralKit. Nobody ever says anything by themselves. `tags.js` reads the tags (text only, no page), `talk.js` keeps the tags, who speaks next and the last 1000 lines (`MOST`), in this browser only; `box.js` is where you write, `bubbles.js` what floats over the heads (the numbers for how long are at its top), `page.js` joins them to the house and has the page 角色 > 對話. The tags somebody starts with are `says` in their `person.js`. A line from code: `wonderland.talking.talk.say('w:你好')`. Checks: `node tests/talk.mjs` and `node tools/talk.cjs [folder]`.
- `src/voice/` reads the lines aloud (選單 > 角色 > 念出對話), off until switched on. `reader.js` runs MOSS-TTS-Nano in a worker, `files.js` says where its 205 MB come from and keeps them in Cache Storage, `voice.js` is the queue with everybody's voice, pitch and speed, `voices.js` the voices that come with the house and those recorded here, `page.js` the menu page. Long lines are cut into pieces, so that the first is heard while the next is made. Nothing typed or recorded leaves the browser. The model gets the sample together with its words and simplified characters; without either it misreads far more. After three quiet minutes it is shut down to give the memory back. More than one processor thread needs the two headers in `vercel.json`; without them it works with one and is about half as fast. With those headers, whatever comes from another site has to allow it (CORS or CORP). The apps refuse every other address, so it does not work there yet. Check it with `node tools/voice.cjs`.
- `src/photo.js` hides everything but the picture (H, or the camera button), `src/bright.js` is the brightness on the 畫面 page: it darkens or lightens the finished picture, so characters and house stay in step.
- `src/odd.js` is the "something is odd here" button (B, or the flag; the flag shows by itself only on a copy on your own computer, elsewhere it is switched on under 設定 > 一般). It saves one picture, and the grey cells along its lower edge hold what is needed to stand there again: camera, clothes, looks, rooms, lamps, sky and every joint of whoever is close by. Nothing is sent, and what was said, poses and motions stay out (`PRIVATE`). The picture may be made smaller or saved anew, but not cut.
  - `node tools/replay.cjs <picture> [folder]` sets it up again and lays old and new side by side; `--root=<worktree>` does it with another version, `--keep=2` lets the house go on for 2 seconds. Not in it: things held in the hand, Lumo's gills, eyelids and expressions, water, uploaded models. `node tools/odd.cjs` tries the whole way in the real house.
- `src/camera.js` follows you. Zooming goes towards the pointer: nearer first, to `NEAR`, then the lens narrows up to `CLOSE` times. `camera.taken` hands the lens to somebody else.
- `src/observe/` looks on without a body (O, or the binoculars). You are then a `bodiless` one in `src/cast.js`, whom `src/life` takes no notice of, and your own character lives on. `flight.js` is the free lens; seen from above, its near plane is laid flat at `CUT`, so the roof or the upper floor is not drawn and no material has to know. `page.js` has the buttons, following and becoming somebody. `observe.at` stands in for `player` where the sounds, the plan and the name of the room are concerned.
  - `node tools/observe.cjs [folder] [mouse|finger|side]` goes through all of it on three screens.
- `src/inside.js` shows your own body in first person: the mirrors are drawn first, then the joints of the head are drawn together into a point for the picture itself. The lens goes where the head goes (`camera.skull`).
  - `node tools/inside.cjs [folder] [who]` looks ahead and down in every outfit and fails when you are in your own way.
- `src/stage.js` is the camera while you change your clothes or looks, or make a movement: it looks for a clear side, turns you towards it and keeps what is being changed in the part of the screen that the menu leaves free.
- `src/quality.js` holds the performance modes and remembers the choice. Anything that can be drawn in less detail follows it with `quality.follow(level => ...)`: 'high', 'medium' or 'low'. In the automatic mode `createEase` there also makes the picture a little softer while you walk or look round, if single frames come late, and sharp again when you stand still; when that brings nothing (another program is busy) it gives the sharp picture back. `src/detail.js` leaves out trees that are out of sight and makes lighter shapes.
- What a picture costs: walls, ceilings and floors are drawn first (`BIG` in `src/draw.js`) and outdoors last (`LATE` in `src/forest.js`), so the graphics card skips whatever a wall covers. `src/unseen.js` leaves out characters outside the picture or behind one wall; they go on living. In the browser console, `wonderland.unseen.on = false` draws them all, to compare. Test: `node tests/drawn.mjs`. `inSight()` in the same file is what everybody's own code asks before they are drawn. It goes by the picture only, never by the room you are in: that once made people vanish at a bathroom door. `node tests/sight.mjs` looks at everybody from every room, and leads them by the hand into each small one.
- Loading (`src/ready.js`, `src/turns.js`): the loading screen stays until the house, you and whoever lives on your floor are complete, including the graphics card's programs, so nothing stutters once you are in. The others follow one by one: `src/people/crew.js` starts them, `bringIn` prepares them out of sight. To change who comes first, edit `soon` and `rank` there. Long work there calls `await turn()` between its pieces; after opening it gets 5 ms of a frame (`gently`), more where frames are slow (`pace`). Whatever is made at start-up and shows later belongs in the scene, or in `people`, before `getReady` is done. Shader errors are only reported with `?check` or `?still`.
- `src/painting.js` paints the wood, cloth and other textures in two workers (`src/painter.js`); the recipes are in `src/paint.js` and `src/kitchen/paint.js`, the brush strokes over them in `src/brush.js`. `src/picture.js` opens the characters' pictures beside the page.
- The floor boards (`floor`) and the wood of tables and furniture (`oak`) take their grain from photographs, `src/wood/*.webp`, listed in `PHOTO` in `src/materials.js`. The pictures hold only light and dark, so the colours of the house still decide. If a picture doesn't load, the painter paints its own as before; 油畫筆觸 always does. `tools/wood.py` makes such a tile from a photo and its normal map, and says how the two were made.
- **Run `npm run pack` after changing a model's `.json`** (wander, lotus, daisy-home, metachan, lumo, bases, finish). The `.json` is the source for tools and tests; the house loads the `.bin` beside it, a quarter of the size (`src/model.js`). `npm test` fails if one is out of date.
- `src/lids.js` is how a face blinks: only the part round the eyes of `shut.webp` is laid over `face.webp`. After changing one of the two, run `python3 tools/lids.py` and copy its lines there.
- `src/mirror.js` makes the mirrors reflect: on the wardrobe in the dressing room, in both bathrooms upstairs and in the toilet. The house is drawn a second time from behind the glass, for one mirror at a time and only while it is close, in view and not behind a wall. The picture is only as large as the glass looks on the screen, smaller on medium and on phones. A mirror further away, and every mirror on low, shows a still picture of the empty room instead, taken once from all sides when the mirror is first seen; after something that changes how the house looks, call `mirrors.forget()`. To hang another, add a line to `mirrors` in `src/layout.js` (no new bake). What is only drawn while it is in the picture must also ask `glass.sees(ball)`, and draw a frame with `draw()` in `src/main.js`. Test: `node tests/mirror.mjs`.
- `src/kept.js` is the only door to what the browser remembers, with a list of every name in use. **Never rename one**: players would lose what they kept. `src/save.js` and `src/spot.js` use it for your last spot and view.
- `src/lamps/` switches the lamps: stand at a switch on the wall or beside a lamp with a chain and press F, or tap the button. What hangs from the ceiling has its switch by the door (`plates`, and `roomPlates` for the bedrooms). What you switched off stays off next time; 選單 > 房間 > 燈和裝飾 > 全部開燈 or 全部關燈 turns all on or off. Which lamps go together is the list `switches` in `src/layout.js`: give a lamp `s: 'name'` there, add a line `{ s: 'name', zh: '…' }` (with `plates` for a switch on the wall), its English in `src/words/en.js`, and run `npm run bake`. The lamps in a bedroom belong to its look and go on and off together.
  - Light adds up. The bake keeps what each switch gives to every point (`*-light.js` in `src/lamps/`), and `mix.js` adds up those that are on. That happens once, when you switch, so it costs nothing while you walk about. These files (about 1.5 MB on the wire) load after the house has opened.
  - `dusk` in `mix.js` keeps a little grey light in a dark room, as eyes do. Change `EYES` and `LEAST` to make dark rooms darker or lighter, then run `npm run bake`. What it adds must not grow with the light that is gone, or a lamp that is off still shows on the wall; `tests/dusk.mjs` checks every lamp and every look.
- `src/moving.js` moves pieces of the house: what a shape file draws inside `s.moving(id, hinge, fn)` keeps its baked light and can turn, shift or be put away.
- `src/hearth/hearth.js` is the fire: `level` follows how much wood is left and drives the flames, the baked firelight (`clock.flicker`), the light on people (`flame.p`) and the sound.
- `src/bath/toilet.js` and `basin.js` are the toilets and washbasins as shapes, `toilets.js` and `taps.js` what they do.
- `src/bath/` has the bathtubs too. `tub.js` makes the hollow shape and the tap from a `tub` line in `furniture` (`src/layout.js`; `tap` is the end the tap is on, and a line in `seats` with `tub: '<id>'` is where you sit). `water.js` draws the water: F beside the tub, or in it, puts the plug in and opens the tap, shuts it, or pulls the plug, and it is remembered. Nothing flows; waves, rings and the bright net on the bottom are sums in the shader, the reflection is a picture of the empty room taken once. For another colour change `tint` in `water.js`, for more or less steam `amount`, for the height of the water `SPACE`. Hair, ribbons and wings stay inside the tub through `basinOf`.
- `src/layers.js` keeps surfaces from flickering. Where two lie in one plane (snow on a rail, a rug or a second floor on a floor, a board on a wall), the graphics chip can't tell which is in front. `tools/layers.mjs` finds every such place and gives the one on top a layer, and it is drawn 1 mm further out for each. Nothing moves, so the baked light stays right.
  - After changing shapes run `node tools/layers.mjs` (5 seconds; also part of `npm run bake`). `node tools/layers.mjs list` shows all the places. `RANK` in that file says which material wins.
  - `tests/layers.mjs` fails when two surfaces are left without an order. Small things from `props()` have no layers: give them a gap of 1 mm.
- `src/veil.js` draws in a hanging lamp while it is between you and the camera. `REACH` is how close to the line counts.
- `src/sky/` is the time of day and the weather: 選單 > 房間 > 時間和天氣. It is remembered; 跟著時鐘 goes by the clock of the device, and nothing is looked up online. **All the numbers are in `times.js`**: colours of the sky, sun, haze, trees and flakes, how much snow, how loud the wind. Change them and reload, nothing has to be baked. For a new time or weather add a line there and its English in `src/words/en.js`.
  - Dusk with light snow is the house as it was made, and loads nothing extra. For any other time `sky.js` fetches `light/` (about 0.4 MB on the wire): how much of the sky, of the morning sun and of the noon sun reaches each point. The shader (`DAY` in `src/materials.js`) multiplies that by three colours, so changing the time costs nothing per frame and lamps stay independent of it.
  - `tools/day.mjs` makes those files (under a minute) and is part of `npm run bake`. Run it after changing `SUNS` in `sun.js`, where the sun stands. `feel` in `sky.js` is the same light on the characters.
- `src/light-data.js` holds the light of every lamp, the fire and the sky, worked out ahead of time so the page stays quick. **Run `npm run bake` (about four minutes) after changing the layout, furniture or lamps.** `npm test` fails if it is out of date. After changing how the bake itself works, raise `METHOD` in `tools/bake.mjs`.

three.js 0.187.0 (MIT) is included in `vendor/three`, so nothing loads from outside.

Run it with `npm start` and open http://localhost:8080. Check it with `npm test`, which walks through every room.
- `src/cast.js` is who you are. Everyone who lives here can be played (選單 > 角色, or C); whoever you are not lives here by themselves. Changing over moves nobody: the one you were stays where they are, on the same seat or on their feet, and goes on from there, and you take over the new one just as they are (`cast.house`, which is `take(id)` and `stay(id, was)` of `src/life/life.js`; `node tests/switch.mjs`). Each `home.js` therefore also has `away(on)`, `spot()` and `play(dt, now)`. The choice is remembered. A figure from elsewhere joins with `wonderland.cast.add({ id, zh, load })` and leaves with `cast.remove(id)`; the top of the file says what it must have. `?who=lotus` starts as someone. `node tests/cast.mjs` walks everyone through the house and onto every seat.
- `src/people/motion.js` is the one way of walking and sitting for everybody; what is personal is in the manner each figure passes to it. `src/shape.js` sets a figure's height (`TALL` in `wander.js`, `lotus.js` and `metachan.js`: barefoot 167, 158 and 175 cm; Daisy is modeled at 160, Lumo is 68 cm with his tail) and adds a bone in each knee so that it keeps its shape when bent (`fig.fitKnees(mesh)` does the same for clothes put on later). `src/stride.js` moves skirts out of the way of walking legs. `src/place.js` holds a seat for someone and says how you sit.
- Wander stands on the shared male base (`humanoid-base-b`, 167 cm): its joints and its hands, with his own head, hair and clothes carried over. `wander.json` is at his real size, so `TALL` is 1. The bases, how to start a character from one and the script that moved him are kept outside this repository, in the project's `humanoid-base/` folder.
- `src/wander/home.js` is Wander while you are someone else: he has the sofa across from Daisy (`place` in his `person.js`).
- `src/lotus/` is Lotus. `home.js` puts her at her place in each look of her room (the `lotus` export of `src/room/<look>.js`; her block there has `k: 'lotus'`, so you can't walk through her), lights her and follows the detail level. `skirt.js` keeps her covered and always runs. `node tests/lotus.mjs` checks every place.
- `src/metachan/` is Metachan. `home.js` puts her at her place in each look of her room (the `metachan` export of `src/meta/<look>.js`: seat, and a standing place of its own where a table is in the way), sits her down, stands her up and opens her wings, which makes her stand first. What you bump into follows her. `base.json` is she herself, `dress.json` the outfit, both on one skeleton; `wings.js` folds the wings, `skirt.js` hangs the long skirt over her legs. `node tests/metachan.mjs` checks every place.
- `src/daisy-home/` is Daisy herself (`src/daisy/` is her room). `home.js` gives her the right-hand place on the sofa north of the fire (`place` in `person.js`; `createPlace` in `src/place.js` takes that seat off your list and keeps the spot free of you and Lumo), sits her down and stands her up, lights her and follows the detail level. `hem.js` always runs. `node tests/daisy.mjs` checks her place.
- `src/guest/` lets players bring their own model (.vrm or .glb) and play as it. `upload.js` adds the rows on the 角色 page of the menu and puts each model in the cast (`src/cast.js`), `load.js` opens the file, `bones.js` finds a person's bones by the names common tools use, `figure.js` moves the model with `src/people/motion.js` through a hidden skeleton, `store.js` keeps the files in the player's own browser (IndexedDB). Nothing is sent to a server. A model without a person's skeleton follows as a whole and plays its own idle, walk and run clips. `node tests/guest.mjs` checks bone names and movement.
- `vendor/three/addons` holds the loaders of the same three.js version, and `vendor/three-vrm` is three-vrm 3.7.0 by pixiv (MIT). Both are fetched only when needed, except the glTF loader.

## Wander's bedroom

選單 > 房間, or a click on a sign of the brass compass on the wall inside the door, changes Wander's bedroom: `maps` (the default: a map he never finishes, in his own colours) and `cabin` (the plain bedroom it was before, drawn with the furniture of the house).

- `src/bedroom/` works like the other rooms: `styles.js` is the list, each look is one file with its light in `<look>-light.js` and `<look>-off.js`. After changing `build()` or the lamps of a look run `node tools/bake.mjs bedroom/maps` (about a minute); `props()` needs no bake.
- `drawing.js` draws the map on a clear canvas over the sheets and the wall. The height lines come from the list `HILLS`; `known` says how far to the right he is sure of it.
- `compass.js` is the compass. A new look needs a small sign in its `SIGNS`.
- While you are someone else, Wander comes here alone (回自己的房間 on the page 大家的日常). What Wander does on a seat is `does` in the seats of the look, as [gesture, how often]; `sheet` is where the pencil goes. In any bed Wander dozes, and gets up when you talk to them.
- The looks follow the character: cream, warm gray and charcoal, smoky gray-purple as the one colour, toast brown only in small things.

## The game room

選單 > 房間, or a click on a tile of the plaque on the wall, changes the game room: `billiards` (the pool table), `arcade`, `esports`, `lounge` (a television, a floor sofa to roll about on, and bean bags) and `tabletop`. It works like the bedrooms (`src/room/room.js` puts a look on), with these differences:

- `src/game/styles.js` is the list. Each look is one file next to it, with its light in `<look>-light.js` (`node tools/bake.mjs game/arcade` makes one again) and its picture for the menu in `pictures/`. `kit.js` has the walls, the floor, `stand()` for things against a wall, glowing bars and screens.
- The room is downstairs, so a look exports `floor` and wraps its lists in `down()`.
- `props()` may return a function that plays what is on the screens. The games in `games.js` are made up for this house; they play by themselves.
- Lumo flies here. After a change `mind.learn()` shows him the new way round. Keep the corner towards the living room and the pet corner free: `node tests/game.mjs` checks it.

### The television in the lounge

F near the television, or from a seat that faces it, goes round: game, film, off. 選單 > 房間 has the same choice, and 我的影片 to pick a video from your own device.

- `tv.js` keeps what is on and shows it (`show()` makes the screen and its light in the room). Your own video is opened in the browser only: it is never sent or kept, and has to be picked again after a reload. It waits when you are more than 11 m away or upstairs. What plays is what the browser can: MP4 and WebM usually.
- The screen over the floor sofa (`OVER` in `lounge.js`) shows the same picture for whoever lies on their back, and the menu turns it off (頭頂銀幕). It is a `second()` of the first screen. `above` on a seat says what to look at there.
- `films.js` draws the game for two (`foxes`) and the short film (`lastTrain`), both made for this house. To add a film, write a function `(g, w, h, t)` that draws the picture at `t` seconds and use it in `show()`.
- `tv-page.js` has the rows in the menu.
- Seats: `pose: 'lounge'` in `lounge.js` is half lying. `lean` is how far back in degrees, 0 is upright; `mirror` swaps the legs; `floor: true` puts the feet on the floor, as on a bean bag; `tv: true` makes whoever sits there watch or play. The pose itself is in `src/people/motion.js`. With `casual: true` in a figure's `MANNER` one knee is up, otherwise the knees stay together.
- The floor sofa: a seat with `pad: [x0, z0, x1, z1]` lets you lie down wherever you stand in that rectangle. `src/roll.js` turns the walking keys into rolling: `SPEED` and `SPIN` are how fast, `HALF` and `ROUND` how thick a body is. `src/people/motion.js` turns the figure by `seat.roll`. Seats with `flat: true` are where the others lie down. Test: `node tests/roll.mjs`.
- What everyone does there is `WATCH` in `src/life/life.js`: controllers for the game, popcorn and drinks for a film. How often they go is 去遊戲室玩 on the page 大家的日常.
- Things that change by themselves need `userData.live = true` on their group, or `settle()` in `src/room/kit.js` bakes them into one still mesh.

## Finish

`src/finish/` gives everyone's hair, skin and cloth their surface: a ring of light that follows the camera, strands, a weave, warm edges of shade and soft folds. It adds to the materials `figure.js` made, so models and pictures stay as they are, and base colours stay in the map and the point colours.

- Lumo is furry and soft, never shiny (Andrew's rule and the design sheet). `src/lumo/gills.js` lets the tip of each gill trail behind its bone and bends the gill in the vertex shader; the `feather` look frays its edge (`src/fray.js`) and draws the thin line along it. `src/lumo/fur.js` makes the hair inside the outline of his body, on 'high' and within 2.4 m only, so it needs no extra drawing. Andrew wants the drawn outlines kept: thin, and in the colour of what they go round (`INK` in `finish.js`). `gills.update` must run right after `move.update`.
- `finish.js`: `finish` in each `measures.js` says what each part is made of, `LOOK` how each material is drawn. The fine grain is painted once when first needed, so there is no picture to load. 'high' uses all of it, 'medium' only the light, 'low' none.
- `<who>.json`: one byte for each point, how open it is to the light. **Run `tools/folds.sh <who>` after the points of a model change** (needs Python with numpy, trimesh and embreex). A part whose count no longer fits is drawn without folds. Clothes from the closet have no baked folds.
## Character creator

選單 > 外形 (`src/maker/`) changes Wander, Lotus, Daisy and Metachan: base body, height and build, skin tone, hair with two colours, face, eyes, mouth, and clothes. Lumo and uploaded models are not built this way; Lumo has clothes only.

- `look.js` says what can be chosen and how far each slider goes, and keeps it: one record per character, `wonderland:look:<id>`, with only what differs from their own. General build only, and nobody is ever shown without at least a base layer.
- `make.js` is the one door. It changes a character's files before the figure is built: `heads.js` swaps, transforms and colours hair and face, `body.js` moves the joints and every point with them. So clothes, skirts, wings and hair keep moving, and the closet cuts to the new measures.
- A home builds a new figure while the house runs with `remake(look)`. Always read `home.her` again (`home.him` is the same); don't hold on to a figure.
- Clothes are chosen and sized piece by piece in `src/wardrobe/page.js`, on the pages of 衣服.
- `page.js` has the pages of 外形, always about who you are now; `frame.js` the frame that transforms a thing on the picture. `src/bases/` holds the three base bodies.
- After painting a face again: `python3 tools/face-layers.py <id>` cuts it into blank, eyes and mouth, `node tools/maker-cards.cjs` draws the small pictures. Skin parts keep their names, and a skin part's flat colour is the skin colour.
- The library beyond the characters' own: hairstyles in `src/maker/hair/`, eyes and mouths in `src/maker/faces/`. Each is fetched only when someone chooses it. `src/maker/CREDITS.md` says where they come from; read the licence inside a file before adding it.
- To add a hairstyle from a VRoid model (only one whose file says CC0, see `CREDITS.md`): `python3 tools/vroid-hair.py model.vrm <id>`, then put the skull it prints into `HEADS`, the id into `HAIR` and its colours into `TINTS` (`heads.js`). To change or draw one of our own, edit its function in `tools/drawn-hair.py` and run it.
- To add eyes: `node tools/vroid-eyes.cjs model.vrm <id> <half>` takes them from a VRoid model, `node tools/drawn-eyes.cjs` draws ours (eyes and mouths are a few lines each at its top). Then the id goes into `EYES` or `MOUTHS`.
- Every new choice also needs its name in `page.js`, its English in `src/words/en.js` and its picture from `node tools/maker-cards.cjs`.
- Test: `node tests/maker.mjs`.

**New people, saved looks, undo.** 「＋ 新人物」 on 選單 > 角色 > 你是誰 makes somebody new, who starts out like one of the four; the page 造型 keeps as many looks as you like for everybody; the arrows beside 正面 undo and redo both looks and clothes.

- `made.js` has what is kept, and nothing else: `wonderland:made` is `{ v: 1, list: [{ id: 'new-…', name, from }] }`, `from` being whose files they are built on. How they look and dress is in `look:<id>` and `wears:<id>` like everybody's. `wonderland:saved` is `{ v: 1, list: [{ id: 'saved-…', who, name, look, wears }] }`. Only names of parts, sliders and colours, never points of a model, so a body or hair that is made again shows in old looks too. If a part ever goes, let `tidy()` in `look.js` read its old name as the new one.
- A list like that is a `shelf` (`src/shelf.js`), as for poses and motions: one entry is written at a time, and entries this version doesn't know stay where they are.
- A code (`WL1.…`) is one look as text, `pack()` and `unpack()`. Clothes and models a player brought in are not in it. Read it as something a stranger wrote: `unpack()`, `tidy()` and `recall()` let through only what they know.
- New people are in the house only while you play them, so they have no seat, habits or room (`newcomers.js`; `come` in `src/cast.js`). What is a character's own mark stays with them: `mark` in `measures.js`, such as Wander's long extension.
- `creator.js` joins the parts: `page.js`, the closet, `history.js` (undo), `saves.js` (the page 造型) and `snap.js` (the small pictures, kept apart in `wonderland:snaps`; they can always be taken again).
- Tests: `node tests/made.mjs`, and `node tools/people.cjs` in a browser.

## Clothes

One closet for everyone (`src/wardrobe/`): every character can wear every outfit, whole or piece by piece. 選單 > 衣服, or the wardrobe in the dressing room upstairs, changes them; each choice is kept.

- `outfits.js` is the list, in the order of the menu. Six outfits are cut in code (`tailor.js` makes the cloth from the wearer's own bones and measures, `paint.js` its pictures). The five that were modeled on one character are altered to the others as they are put on (`refit.js`).
- Everyone's measures, which parts of their model stay on under other clothes and what those are made of are in their own `measures.js`; `src/people/usual.js` explains the fields. After changing a body, measure it again there. `bodies.js` adds the base bodies, `wearers.js` dresses a figure. `closet.js` puts clothes on and gives the character's own back untouched.
- `lumo.js` is Lumo's: a small set in the colours of each outfit. `page.js` is the page in the menu.
- Each part of an outfit is tagged with a slot (`as('top', ...)`), and `slots` names the pieces. A choice is `{ top: 'knit', bottom: 'uniform', handL: 'gown' }`; `pieces.js` keeps it sound. Where a slot is empty, the plain T-shirt, shorts and socks of `under.js` show, so nobody is ever undressed.
- `src/people/resting.js` lays people on what is really there. `src/people/under.js` measures how high the mattress, pillow or backrest drawn under a seat is, once per seat, and `rest()` looks for the place along it, the height, the lean and the bend of the neck at which this back and this head touch it. So a new bed needs only a `lie` seat near its pillow; nothing has to be set per character. `pillowOf()` tells the pillow from a folded blanket: it is the first thing that stands out from the head end. Uploaded people use the same (`createFit()`), with their own size and head measured from the model; models without human bones don't lie down this way. `tests/resting.mjs` checks every bed with everybody, and with uploaded models from 60 cm to 2.1 m.
- Holding things: `src/life/grip.js`. No grip is posed. Each finger bends until it touches the cup, book or game pad and stops there, piece by piece; the thumb looks for a side it can get past on; the palm stays outside. The hand goes to the edge of the thing (`EDGE` in `src/life/acts.js`), whatever its size. A new thing needs its simple shape in `FAR`. A pencil has a grip of its own (`WRITE`), and its point follows the sheet (`tip`). `tests/grip.mjs` checks that the thumb and at least two fingers touch, and `node tools/contact.mjs all hold` how deep the skin goes.
- One hand, one owner. `acts.owner('L')` in `src/life/acts.js` says who has a hand: `link` (somebody holds it), `motion` (one made by hand), `gesture`, or nobody. That is also the order. Whatever moves arms after that asks first: the camera (`src/live/`) and the guard. What a gesture holds moves to the free hand. Only a pose set by hand has both. `tests/onehand.mjs` checks it.
- `resize.js` changes the size and place of a piece: `size: { bottom: 1.2, 'bottom.wide': 1.1, 'top.arm': 0.5, 'bottom.crop': 0.2, 'head.turn': 15 }`. `sizes(slot, id)` lists what can be changed and how far; `shape` in an outfit says where its hem is and whether it has sleeves or trouser legs.
- `dye.js` changes the colour and pattern of a piece, whatever it is made of: it finds the piece's main colours on its surface, and the shader puts the chosen ones in their place, darker and lighter where the old ones were. `prints.js` draws the patterns (one entry in `PRINTS` adds another), `paint-page.js` is the page 顏色和花紋, `own-prints.js` keeps players' own pictures in their browser (IndexedDB, `wonderland-prints`). It is kept with the choice, under the slot: `paint: { top: '#8e3b4c', 'top.second': '#e9e6ee', 'top.print': 'check', 'top.ink': '#c9a26a', 'top.big': 1.5, 'top.turn': 45 }`. If a picture is gone, the piece keeps its colour. A cloth's own pattern in `outfits.js` is drawn inside `p.figure(() => ...)`, so that it makes room for a chosen one. Clothes nobody has coloured are drawn as before. Lumo's sets can't be coloured yet.
- 「匯入衣服」 opens a player's own clothes: `open.js` reads .fbx, .glb, .vrm, .zip and .unitypackage and finds the skeleton and the body the clothes were made on, `brought.js` sorts the parts into slots and fits them to whoever wears them. The file stays in the player's browser (IndexedDB, `wonderland-clothes`). See how a file turns out with `node tools/closet.cjs <folder> --bring=<file> lotus:mine wander:mine`.
- `reach.js` keeps hands out of thick clothes: for each character and outfit a row of numbers (`reach` in their `measures.js`) says how much higher the hands lie on the lap and the knees and how far the arms hang out. A hand sinks into a coat: raise its number. They are set once when something is put on, so they cost nothing while playing. Daisy's wide cuffs were put round the hands by `tools/cuffs.mjs`, and turn with them.
- `src/people/springs.js` swings what hangs loose, `src/people/strands.js` prepares it: a strand of hair modelled on one bone gets two more when somebody is made, from where the strand begins and ends (`at` and `tip` in the model), so it bends. New hair needs nothing else. Chains with `hair: true` go along with a steady pace (`PACE`) and swing when it changes, and slow down before their limit (`GIVE`) instead of stopping hard. After everything else hair is moved out of arms and laps once more. When somebody half lies or lies, it stays on this side of the plane their back rests on (`lean`), so it lies on the cushion. After a start or a stop the old pace lasts for `AFTER`. A divided strand lies on the head: it swings outward and sideways, never further in than modelled (`NEAR`); a fringe as wide as the forehead takes `side`, or its edge goes into the cheek; a curl that has to keep its shape takes `whole: true`. Hair moves at high and medium quality. `node tests/strands.mjs` fails when somebody's hair stands still at a steady run.
- `src/people/guard.js` keeps arms and long hair out of the body and whatever it wears. At every change of clothes it measures a tube round each bone of the trunk and the legs (and the thighs once more as they are when sitting), and each frame it bends an arm that lies inside just far enough to be outside. New outfits and uploaded models (`src/guest/figure.js`) need no numbers for it. While somebody stands or walks it keeps their arms out of walls and furniture as well (`ground.near` in `src/people/ground.js` lists what is beside them), and `girth` says how much room they take in all: `giveWay` in `src/player.js` moves whoever is wider than `BODY.half` away from what is too close, or to the middle of a narrow place. `BODY.half` stays what fits through every door. It stands back while somebody holds hands or carries Lumo (`acts.link`) and while lying down.
- `node tools/clipping.mjs [who] [outfit] [pose]` measures how deep hands, forearms, hair and covered skin go through things, in millimetres, for everybody in everything through every gesture, stance and ready pose (a quarter of an hour for all), and lists the worst. `--save` writes the numbers to `tests/clipping.json`; `node tests/clipping.mjs` (part of `npm test`, a few telling poses) fails when something goes 8 mm deeper than noted there. The rules for new outfits and motions are in [docs/guide.md](docs/guide.md), under 穿模.
- To add an outfit: add it to `OUTFITS` in `outfits.js` and a set for Lumo in `lumo.js`, look at it with `node tools/closet.cjs <folder> lotus:<id> wander:<id> ...` (standing, walking, sitting; add `:crouch` for crouching, `:crown` for the head from above, `:act=think,2,stand` for a gesture, `:act=ready:folded,2,stand` for a ready pose), give it a row in `reach.js`, then run `tools/closet-cards.sh` for the pictures in the menu.
- `node tools/contact.mjs [who] [stairs,stand,seats,hold]` measures how bodies fit the house: knees on the stairs, parts of the body inside drawn things on every spot one can walk to, heads and backs on every seat of every look, hands on what they hold. It tells the faults by cause. `--save` writes `tests/contact.json`; `node tests/contact.mjs` (part of `npm test`, under a minute) fails when something fits worse than there, or when anybody stands with both knees bent on one stair.
- Tests: `node tests/closet.mjs`, `node tests/dye.mjs` (every piece takes colours and gives them back), `node tests/reach.mjs` (no hand goes through the clothes), `node tests/clipping.mjs` (nothing goes deeper than before), `node tests/brought.mjs`, and `node tools/wardrobe.cjs` in a browser.

The two outfits Lotus was modeled in are a figure each (`OUTFITS` in `src/lotus/lotus.js`, files in `src/lotus/six/`, `longskirt.js` for the floor-length skirt, `wings.js`); everything else goes over the first. `tight` in a look's `lotus` export keeps her wings partly folded where there is no room.

## What everyone does

Whoever you are not lives in the house by themselves, and you can wave, chat, hug and walk hand in hand (`src/life/`). No chat model and no service: a few simple rules and some chance.

- `acts.js` holds the gestures. Each says where the hands go, measured on the figure, so it fits everyone; one line in `ACTS` adds another. Look at it with `node tools/closet.cjs <folder> lotus::act=wave,1.2,stand+read,3,sit`.
- `habits` in each `person.js` says how much of each thing they do, from 0 to 100; `habits.js` has what the words mean and the modes in 選單 > 動作: 自己的個性, 安靜, 活潑, 跟著你, 自訂. 「跟我來」 next to someone (key 4) turns 跟著你 on and off for them alone. Kept in the browser as `wonderland:life`. Wander's habits come from the notes about him, the others' are guesses.
- `life.js` decides: small movements, trips to `SPOTS`, sitting on free seats, talking with each other, following you, and what you do together. `den` in a `person.js` says whose room 回自己的房間 means; only Wander has one, because the others already live in theirs. `nav.js` finds the way, stairs and doors included. A home (`src/*/home.js`) lets go of its resident with `rise()`, `roam()` and `drive()`.
- Motions that players made themselves (`src/pose/`) get a slider for each resident, and a button for you.
- Lumo has moods instead (`moods` in `src/lumo/mind.js`).
- `hands.js` is walking hand in hand (key G). It steers whoever you hold beside you, behind you where a door or the stairs are narrow, and gives both arms one point to reach for, `acts.link`, so it fits any two heights. `WIDE` is the room between two shoulders, `RUN` how fast you can run together. Lumo takes your hand with a paw (G) or lies in your arms (2); while he does, `mind.led` in `src/lumo/mind.js` says where he is.
- Tests: `node tests/life.mjs [0..2] [seed]`, a long busy time in each set of looks of the rooms. `node tests/unseen.mjs`: whoever gets up while nobody looks still finds the way to their own seat. `node tests/hands.mjs` walks every pair about, up and down the stairs, and measures how far apart the palms are; `node tests/hands.mjs 7 pets` does Lumo only.

## Faces

`src/face/` moves a face: each eye blinks by itself with the steps in between, the irises look about, brows, mouth, cheeks and head make expressions, and the mouth moves with talking. So far Wander has one; the others blink with their second picture as before.

- `wander.js` is his face as shapes, traced from `src/wander/face.webp` and `shut.webp`. `paint()` draws it on a canvas over his face without eyes and mouth (`src/maker/faces/wander/blank.webp`). At rest he wears the picture itself.
- `face.js` moves it: `REST` lists everything that can move, `FEELINGS` the expressions, `HEADS` how the head joins in, `MOUTHS` the mouth shapes, `WITH` what the face does with a gesture. It draws only when something changed enough to see, at most 24 times a second, because every drawing is sent to the graphics card, and that is what a slow laptop feels. `face.drive = { shutL: 1, open: 0.4 }` lets something outside, such as a camera, move any part; null lets go.
- The parts don't move together: each is on a spring, and `HOW` says how quick it is, how much it swings and how late it starts. Brows lead, eyes and mouth follow, cheeks come last, the right side a moment after the left. The light in the eyes sways. What comes from a camera skips the springs. With little movement asked for (`calm`) nothing swings and the head stays still.
- `through.js` lets brows and eyes show faintly through the hair during an expression, and only then: `muchOf` in `face.js` says how much of an expression there is, `CLEAR` how clear it gets. It draws the face once more, slightly nearer, where the hair has marked the stencil buffer (bit 0x40; `src/hint.js` uses 1). So nothing shows on a hand or a hood in front, nor in mirrors, which have no stencil buffer. At rest it costs nothing, and 低 leaves it out.
- `fringe.js` is the shadow of the hair on the face, for everybody. The part of the hair before the face is drawn once more, moved down and away from the light (`DOWN`, `ASIDE`), in `COLOUR`, and only where the face is seen: the face marks that in the stencil buffer (`marks.js`, bit 0x20). Mirrors, 低 and people further off than `FAR` go without it. `node tests/fringe.mjs` checks everybody; a new character gets it by itself when the parts are called `face` and `hair`.
- `page.js` has the page 動作 > 表情 and the keys 5 to 9. Laughing, shy and smug have a button and no key.
- With another face, eyes, mouth or skin tone from the character creator, that picture only blinks.
- Another face: a file like `wander.js`, a line in `DRAWN`, and `createFace` where the figure is made.
- Tests: `node tests/face.mjs`, and `node tools/face.cjs [folder]` in a browser.

## Camera motion capture

A tablet or phone is the camera, and you move whoever you are: head, upper body, arms, the fingers, and with Wander the face. Walking stays on the keys. The picture never leaves the tablet; it sends only numbers. It works where the house runs from the small server in `tools/live/`, not on the website.

- `camera/` is the page for the tablet. `camera.js` runs the tracker (MediaPipe) in workers, tries once which way is fastest on that device, and sends the result. `track.js` turns what the tracker finds into `{ face, head, body, arms }`. The fingers have a worker of their own and are only looked for while a wrist is in the picture, and as many hands as were just found, because they are the most work (`handsThere`). The line under the picture shows how often a second each part is followed, how many pictures the camera gives while the trackers work and alone (單獨), which way was chosen (`ways`), and how many milliseconds one look takes. If the camera is slow even alone, it is the light; if only together with the trackers, it is the chip.
- A part that holds still is looked at less often and leaves its time to the others: `REST` in `camera.js`, `createStill` in `track.js`.
- `camera/light.js`: in a dim room a camera leaves its shutter open longer and gives fewer pictures. Where the device lets a page set the shutter, it is held short enough for 30 pictures a second (`SHUTTER`) and the sensitivity makes up for the light. If that brings nothing, or the picture gets too dark, the camera is left alone.
- A camera at one side: at 對正 you look at the computer, and your head then shows the camera what is ahead, up and left for you (`createCenter`, `straighten`). Head, body, arms and hands are all told from there. So press 對正 again after moving the tablet. The side of your face the camera can't see, it can't follow a hand on.
- A small person: the trackers don't find a small face or hand in a whole picture, so each gets a piece of it (`pieceOf`, `pieceFor`). The yellow line says when you sit badly for the camera (`adviceOf`).
- The upper body: `bodyOf` tells how far you lean and turn from the shoulders and the size of the face, `body()` in `live.js` puts it on spine and chest, before the legs and resting hands are placed, so those stay. How far it may go is in there too, `BEND` is each bone's share, and `TURNS` in `track.js` how strongly a turn is passed on.
- The hips and waist, which the camera doesn't see: `wholeOf` in `track.js` works them out from the head and the shoulders with a small table (`SHARES`), fitted once on the CMU Graphics Lab Motion Capture Database (https://mocap.cs.cmu.edu) and tested on people left out: the mean error of a deep lean forward went from 13.7 to 8.6 degrees and of the hips shifting sideways from 8.1 to 3.7 cm; big turns are hardly better. Only a few of those recordings are of people sitting. `SEEN_TURN` says how much of a turn is the tracker's own. `body` then has nine numbers instead of three: chest, hips, and how far the hips moved; without the face it stays three. In `live.js`, `body()` holds the limits of the hips and shifts them less on a seat, and in `apply` the shoulder goes along with an arm that reaches. The legs are not tracked; they only keep the feet where they are.
- `src/live/live.js` checks what arrives, holds back small shaking, and moves the bones: `motion.live`, after walking and gestures, before a pose set by hand. The face goes to `face.drive`. How strongly each part follows is in `apply`.
- Hand at the face: angles alone leave a gap, because your arms and head are not as long and as large as theirs. `nearOf` in `track.js` says where the hand is as seen from your face, and `atFace` in `live.js` puts it at the same place on their face; `clear` keeps it out of the head. Head, chin and hand are measured on each figure (`skull`, `handOf`), so it fits everybody. If it stays too far off or sinks in, change `SKIN` (in metres).
- Between two results the numbers glide from one to the next (`flow`), at the pace they come in, so that a slow tablet doesn't jerk. Movement is carried on a little (`AHEAD`), because what arrives is already a moment old; more is quicker but overshoots.
- Fingers: `src/live/fingers.js` adds finger bones to the hands of anyone whose `measures.js` has a `hand`: the places of 15 joints and 5 tips, or for Wander a file (`hand-shape.js`) that says which point follows which finger. How far a finger may bend is `LIMIT`. At rest nothing changes. What people hold uses the same fingers (`src/life/grip.js`).
- `src/live/page.js` has the page 動作 > 鏡頭動捕. Each part can be switched off by itself.
- `tools/live/server.ps1` serves the house to this computer only, and to the Wi-Fi only the camera page, over https with a certificate it makes itself, because a browser gives a page the camera only over https. That is why the tablet warns once. Movement is taken only with the key in the scanned code.
- `bash tools/live/build.sh <zip>` makes the folder for Windows from the last commit.
- Tests: `node tests/live.mjs`, and `node tools/live.cjs` with the server running.

### Speed test for motion capture

`tools/speed-test/` is a page of its own, not part of the house. It shows how many times a second a phone or tablet can follow a face, a head and arms. It follows a picture that comes with it (`person.jpg`, a NASA photo in the public domain), one part per page load, because a phone with little memory closes the page while its camera app is open. A clip filmed beforehand can be chosen instead; it stays on the phone, and the page's security rule lets it reach no other address. (A browser gives a page the live camera only over https.)

- `bash tools/speed-test/build.sh <folder>` fetches the tracker (MediaPipe) and its models.
- `python3 tools/speed-test/laptop.py <test copy> <folder> <zip>` makes the folder that starts with a double-click on Windows.
- What to measure is the list `TESTS` in `speed.js`.

### Head movement from Galaxy Buds2

`tools/buds-test/` is a small test for Windows, not part of the house. `buds.ps1` reads over Bluetooth how the head turns (it needs nothing installed and changes nothing in the earbuds), and `page.html` shows the angles and how far they have drifted after a minute.

- The page learns left-right and up-down from the first turn and the first nod, so it doesn't matter how the earbud sits.
- `python3 tools/buds-test/laptop.py <zip>` makes the folder to double-click.
- `node tools/buds.cjs <pwsh>` tests all of it with a stand-in for the earbuds (`tests/buds.py`).

## Jumping, crouching, lying down and stairs

Space jumps, higher while you hold it (0.63 m for a tap, up to 1.05 m; `JUMP` and `HOLD` in `src/moves.js`), X crouches and Z lies face down; X or Z again stands up. On a touch screen there are three round buttons. Ctrl and Shift are left alone on purpose: Ctrl+W closes a browser tab, and Shift runs.

- `src/moves.js` holds the rules: how high a jump goes, how fast each way of moving is, how much room it needs. Under something low nobody can stand up, and nobody lies down where there is no floor for it. `src/player.js` uses it for walls, falling and landing on furniture.
- `src/people/low.js` holds the shapes of the body in the air and on the floor, and `src/people/motion.js` puts them on everyone. Lumo moves in another way, see below.
- The body goes up stairs along a smooth slope, so the picture doesn't shake, and only the feet know the real steps. `ground.tread` in `src/wander/wander.js` says where the next step is before the foot leaves the floor. So each foot is lifted for its own step, and comes down in the middle of it. The steps set the length of the stride, running takes two at a time, and the body slows down a little.
- **Lumo** flies: hold Space to go up and Shift (or X) to go down, let go to stay at that height; W twice and held goes faster. It is made to feel like swimming: a soft start, and gliding on after you let go (`FEEL`). Going down stops just above the floor (`SKIM`), and down once more lands. On the floor Lumo walks on four paws, stairs too, and Space takes off again. Z lies down. `src/lumo/fly.js` holds the rules: how fast (`PACE`), how high outdoors (`TOP`), and what is in the way. `player.y` stays the floor under Lumo, and `player.flight.lift` is the height above it. `paddle` in `src/lumo/move.js` is the walk; `STRIDE` is how far one round of the paws goes, so change it together with the angles of the legs or the paws will slide. As a resident Lumo comes down for a stroll now and then: `stroll` in `src/lumo/mind.js`. `node tests/fly.mjs` checks the flying.
- `node tests/moves.mjs` checks this for everyone: no foot sinks in or hangs over a step, and no jump ends inside a wall. `node tools/moves.cjs <folder>` makes film strips.

## Poses and motions

選單 > 姿勢 (or P) poses anyone at home by hand, like a jointed figure, and makes motions out of poses (`src/pose/`).

- `person.js` and `lumo.js` are the bodies: which parts can be dragged, how the rest follows, and how far each joint goes. `src/grips.js` draws the dots you drag, for mouse and touch.
- `angles.js` keeps the angles the sliders were set to. Read back from a turn they can come out as others, and the body would jump.
- `studio.js` holds who is posed, with undo, redo and reset. A pose passes on when a figure is rebuilt. `page.js` is the page in the menu and `drawing.js` the small stick figures.
- `presets.js` has the ready poses and motions, written as directions ("the hand on the hip") and worked out on whoever takes them. The top of the file explains how to add one.
- `library.js` saves in the browser: `wonderland:poses` and `wonderland:motions`, each `{ v: 1, list }`. A pose is the turn of each joint from rest and the height of the hips as a share, so it fits every body.
- `motion.act` and `motion.hold` (`src/people/motion.js`, `src/lumo/move.js`) take over after the usual movement: each is null or `{ apply(rig, dt), legs }`. `act` is for gestures, `hold` for a pose set by hand, which wins.
- From other code: `wonderland.motions` has `list`, `get`, `follow` and `player(id, { loop })`, which gives something to put in `motion.act`. `wonderland.pose.release(id)` lets go of someone.
- Tests: `node tests/pose.mjs`, and `node tools/posing.cjs [folder]` in a browser with mouse and touch.

Nothing deploys to Vercel by itself, not even a merge to `main` (`vercel.json` turns it off), because the free plan allows 100 deployments a day. A release is deployed by hand from `main`, only when Andrew asks.

The website, the APK and the EXE share one version number: `version` in `package.json`. A new feature raises the middle number, a small fix the last. [CHANGELOG.md](CHANGELOG.md) says what is new in each.

## Android and Windows apps

`apps/` packs the same house into an APK and an EXE. Both work without the internet; `apps/check.mjs` compares every file in them with the ones the website serves. A release is the website, the APK and the EXE from one commit:

1. Raise `version` in `package.json` (1.2.0; the last two parts stay below 100). A phone refuses an APK whose number did not go up.
2. `apps/release.sh main <folder>` makes `Wonderland-<version>-unsigned.apk` and `Wonderland-<version>.exe`.
3. Sign the APK on Andrew's laptop with `apps/android/Sign.java`. The key of version 1.0 stays there: never copy it here, to a server or to a workflow. Without that key phones refuse the update.
4. Only when Andrew says so: deploy the website, and publish the two files.

- Both apps ask GitHub at the start (up to three times if there is no network yet) for the newest release of this repository, and `src/news.js` shows a small notice if it is newer, with a link to it. Nothing about the player is sent, the page itself still can't reach the internet, and offline nothing happens. "Later" is kept for that version. So a release must be tagged `v1.2.0`, like the version, and must be published only when its files are in it.
- `apps/android/` is one screen around the phone's own WebView (Android 9 or newer). The choices are stored under `appassets.androidplatform.net` and the package `app.wonderland.home`: never change either.
- `apps/windows/` is one exe for 64-bit Windows 10 and 11, around the WebView2 that comes with Windows. Choices are in `%LOCALAPPDATA%\Wonderland`, stored under `wonderland.example`: never change it. F11 is full screen. The exe has no paid certificate, so Windows warns the first time someone opens a downloaded copy.
- The website, the APK and the EXE each keep their own looks, clothes and models.
- **Daisy on the desktop** (Windows only): 選單 > 角色 > 大家的日常 > 把 Daisy 放到桌面. She stands, walks, sits and dozes on the taskbar, waves when clicked, can be dragged, and hides from a full screen. The house may be closed meanwhile; a right click sends her home. `src/desk/mind.js` decides what she does (no drawing, no window, so `tests/desk.mjs` lets six hours go by), `src/desk/pet.js` draws her on a page nobody sees, `apps/windows/Pet.cs` copies the picture into a window with its own opacity for every pixel, and Windows sends the mouse through where nothing is drawn. `src/desk/send.js` is the switch in the menu, `apps/windows/Shell.cs` keeps the app running while either is there. `apps/windows/pet.ps1` tries all of it with a real mouse on Windows, in the `apps` workflow. Someone else can come out by adding them to `ABLE` in `send.js`; nobody but Daisy has been tried in the window.
- New kinds of files in the house need a line in the type lists of `HouseActivity.java` and `Program.cs`.
- The `apps` workflow tries both on an Android emulator and on Windows when something in `apps/` changes, and any commit by hand (its `commit` field). It publishes nothing.
