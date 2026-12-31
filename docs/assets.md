# 素材在哪裏，怎麼換，從哪裏來

「素材」（asset）是程式以外的東西：模型、貼圖、聲音、字型和動作。這一份說它們在哪裏、哪段程式載入、怎麼換成自己的，以及來源和授權。

換之前，先把舊檔複製一份。最簡單的換法都一樣：**新檔案用同樣的檔名，放在同樣的位置**，再按 Ctrl+F5。

## 一覽

| 素材 | 位置 | 由誰載入 |
|---|---|---|
| Wander | `src/wander/wander.json` 和同資料夾的 `.webp` | `src/wander/wander.js` |
| Wander，試用的新模型 | `src/wander-new/wander.json` 和同資料夾的 `.webp` | `src/wander/wander.js`（表情在 `src/wander-new/face.js`） |
| Lotus | `src/lotus/six/*.json`，貼圖在 `src/lotus/` | `src/lotus/lotus.js` |
| Daisy | `src/daisy-home/*.json` 和 `.webp` | `src/daisy-home/daisy.js` |
| Daisy 試用中的新頭 | `src/daisy-new/head.json` 和 `.webp` | `src/people/newer.js` |
| Metachan | `src/metachan/*.json` 和 `.webp` | `src/metachan/metachan.js` |
| Coco | `src/coco/*.json` 和 `.webp` | `src/coco/coco.js` |
| Lumo | `src/lumo/lumo.json`、`eye.png`、`lid.png`、`mouth.png` | `src/lumo/visit.js` |
| 三個素體 | `src/bases/a`、`b`、`c` | `src/maker/heads.js` |
| 捏角色用的五官 | `src/maker/faces/` | `src/maker/heads.js` |
| 捏角色多出來的髮型 | `src/maker/hair/` | `src/maker/heads.js` |
| 皮膚和布料的摺痕 | `src/finish/*.json` | `src/finish/finish.js` |
| 聲音 | `sounds/*.mp3`、`sounds/small/` | `src/sound.js` |
| 音樂 | `sounds/music/` | `src/hearing/music.js` |
| 選單預覽圖 | `src/wardrobe/pictures/`、`src/maker/pictures/`、各房間的 `pictures/` | 各自的 `page.js`、`styles.js` |
| 屋子、家具、樹、廚房 | 沒有檔案，用程式畫 | `src/house.js`、`src/forest.js`、`src/kitchen/` |
| 屋外石頭和樹皮的紋路 | `src/outdoors/pictures/stone.webp`、`bark.webp` | `src/outdoors/grain.js` 的 `SIZE`、`MUCH` |
| 滿天星的星星和銀河 | `src/sky/catalogue.js`、`src/sky/pictures/milky.webp`（都由 `tools/stars.py` 產生） | `src/sky/stars.js` 的 `BRIGHT`、`MILKY` |
| 地板和桌子的木紋 | `src/wood/floor.webp`、`src/wood/oak.webp` | `src/materials.js` 的 `PHOTO` |
| 其他木紋、石紋、布紋 | 沒有檔案，用算式畫 | `src/paint.js`、`src/kitchen/paint.js`，油畫筆觸在 `src/brush.js` |
| 六套衣服 | 沒有檔案，用程式裁 | `src/wardrobe/outfits.js`、`tailor.js`、`paint.js` |
| 按鈕上的圖示 | 沒有檔案，寫在程式裏 | `src/icons.js` |
| 站着的揮手、說話、想事情、伸懶腰 | `src/<誰>/gestures.js`，來源見下面「動作」 | `src/people/gesture.js` |
| 坐下、起身 | `src/people/sittings.js`，來源見下面「動作」 | `src/people/sitting.js`，誰用哪一段在 `src/<誰>/measures.js` 的 `sits` |
| 躺著 | `src/people/lying/recordings.js`，來源見下面「動作」 | `src/people/lying/poses.js`，誰用哪一種在 `src/<誰>/measures.js` 的 `lying` |
| 其他動作 | 沒有動作檔，用程式算 | `src/people/motion.js`、`src/life/acts.js`、`src/pose/presets.js` |
| 字型 | 沒有字型檔，用電腦或手機裏的 | `index.html` 的 `font` |

## 怎麼換

### 貼圖

用小畫家、Photoshop 或 Krita 打開 `.webp`，在**原本的圖上面**改，再用同樣的檔名、同樣的大小存回去。不要移動圖案的位置，因為模型上每一點對應圖上固定的地方。不能存 WebP 的軟體，可以先存 PNG，再轉成 WebP。

試一個：把 `src/wander/jacket.webp` 整張調成紅色，存檔，Wander 的外套就會有一部分變紅。不是全部，因為袖子是 `sleeve.webp`、帽子是 `hood.webp`，有些部分則只有顏色、沒有貼圖。

臉比較特別：

- `face.webp` 是睜眼，`shut.webp` 是閉眼，兩張要一起改，不然眨眼時臉會跳一下。眨眼只用到 `shut.webp` 眼睛那一帶，所以改完要跑 `python3 tools/lids.py`，把印出來的幾行貼進 `src/lids.js`。
- 改了模型的 `.json`，要跑 `npm run pack`，木屋讀的是旁邊壓縮過的 `.bin`。
- `src/wander/shoulder.bin` 和 `src/lotus/shoulder.bin` 是用他們自己的模型算出來的（`node tools/shoulders.mjs`），沒有用別人的素材。
- `src/wander-new/` 是照 Wander 自己的三視圖重新做的模型，貼圖也是自己畫的。
- 捏角色用的是拆開的五官，在 `src/maker/faces/`。改了臉之後跑 `python3 tools/face-layers.py wander`（需要 numpy 和 Pillow）；Lotus、Daisy、Metachan 和 Coco 還要跑 `python3 tools/face-parts.py lotus`，把會動的部分重新拆一次（需要 opencv）。然後跑 `node tools/maker-cards.cjs` 更新小圖（需要 Playwright）。

木紋（`src/wood/`）只有深淺，沒有顏色，而且上下左右要接得起來。想換成別的木頭，找一張可以無縫接起來的木頭照片和它的法線貼圖（normal map），跑 `tools/wood.py`，用法和這兩張的數字寫在檔案開頭。

### 聲音

用同樣檔名的 `.mp3` 蓋過去。要注意 `src/sound.js` 裏的長度：

- `fire-soft` 和 `breeze-soft` 會循環播放，程式從 0.3 秒開始，分別播 56 秒和 22 秒，再接回去。新檔案的長度不一樣，就改 `loop('fire-soft', beds.fire.in, 56)` 最後的數字，並且比檔案短至少 0.6 秒。
- `steps-soft` 裏面是六個腳步聲，從 0.03 秒開始，每隔 0.35 秒一個。
- `sit-chair` 是坐下的聲音，只播一次。

- `small/` 是小聲音，名單和音量在 `src/hearing/recorded.js`。`snow-` 開頭的是四種踩雪聲，名單在 `src/hearing/steps.js`：前八個是腳跟，後八個是腳掌，從 0.03 秒開始，每隔 0.25 秒一個。只會下載選中的那一種。`water` 和 `purr` 會循環，前後各多留 0.3 秒。
- `music/` 是唱片機的歌，名單在 `src/hearing/music.js`。`score` 是很淡的背景音樂。歌是邊下載邊放，沒放就不下載。

念出對話用的東西（`src/voice/`）：
- 模型是 MOSS-TTS-Nano（OpenMOSS，Apache 2.0），縮小的版本由 REALBITS 和 danyalmalik 放在 Hugging Face，也是 Apache 2.0。不在這個 repository 裏，玩家打開時才下載，網址在 `files.js`。
- `ready/` 的四個聲音是用 VoxCPM2（Apache 2.0）照文字描述做出來的，不是任何真人的聲音。
- `simplified.json` 來自 OpenCC 1.1.9 的 TSCharacters.txt（Apache 2.0）。

只有玩雪時底下的悶響（`src/small-sounds.js`）是程式即時算的，沒有檔案。換了聲音，記得改 `sounds/credits.txt`。

### 角色模型

由簡單到難：

1. **不改程式**：選單 > 常用 > 更多人物 > 上傳你的模型，選 `.vrm` 或 `.glb`。可以用 VRoid Studio 或 Blender 做。檔案只留在你的瀏覽器裏，別人看不到。
2. **換衣服**：選單 > 衣服 > 單件 > 匯入衣服，可用 `.fbx`、`.glb`、`.vrm`、`.zip`、`.unitypackage`。
3. **換掉屋子裏的角色**：`wander.json` 這類檔案是這間屋子自己的格式，不能直接把 `.glb` 改名放進來。它有骨架 `bones` 和身體部位 `parts`，要用匯出程式產生，而且骨頭的名字、部位的名字都要一樣，走路、衣服和捏角色才認得。匯出程式不在這個專案裏。

改了模型的形狀之後，還要跑 `tools/folds.sh wander` 重算摺痕，並在那位角色的 `measures.js` 重量身材，衣服才會合身。

### 動作

不能放動作檔，但有兩個辦法：在選單 > 動作 > 自己做 > 擺姿勢 裏自己擺、自己做動作；或者在 `src/pose/presets.js` 加一個，檔案開頭有寫法。上傳的模型如果沒有人形骨架，會播放它自己帶的走路和待機動作。

### 字型

改 `index.html` 裏 `html,body` 的 `font`。現在的順序是 Noto Sans TC、蘋方、微軟正黑體，電腦有哪個就用哪個。想固定用某一種，要把字型檔放進專案，加上 `@font-face`，並確認那個字型准許這樣使用。

### 選單預覽圖

這些圖是從遊戲裏拍的，不用自己畫。衣服跑 `tools/closet-cards.sh`，頭髮和五官跑 `node tools/maker-cards.cjs`。

## 來源和授權

2026 年 12 月 26 日整理。「專案自製」是指用程式碼做出來，沒有找到外來的模型或圖檔。

### 角色

| 素材 | 怎麼來的 | 外來素材和授權 |
|---|---|---|
| Wander | 專案自製，照設計圖量出尺寸 | 沒有找到外來模型。後來改到素體二上 |
| Lotus，包括制服和禮服 | 專案自製，照設計圖量出尺寸 | 沒有找到外來模型 |
| Metachan | 專案自製，照設計圖量出尺寸 | 沒有找到外來模型 |
| Coco | 專案自製，照設計圖量出尺寸。身體的起伏參考了 AI 從設計圖算出來的立體草稿。雙手由外來模型改來 | 手：**VRM1_Constraint_Twist_Sample v1.0.1**，© 2022 pixiv Inc.，見下面 |
| Lumo | 專案自製，照設計圖量出尺寸 | 沒有找到外來模型 |
| Daisy | 從 VRoid 範例模型改來。頭髮、靴子和外套是自製的，頭部後來重做 | **千駄ヶ谷 篠（Sendagaya Shino）**，pixiv 的 VRoid Project，見下面 |
| 三個素體 | 專案自製，照設計圖量出尺寸 | 沒有外來模型 |

捏角色裏多出來的髮型、眼睛和嘴巴，來自標明 CC0 的 VRoid 範例模型，或照 nonemo 的 Modular Characters Asset Pack（CC0）重新做的，或是我們自己畫的。VRoid 其他的部件不能放進公開的捏角色。每一個的來源和條件列在 [src/maker/CREDITS.md](../src/maker/CREDITS.md)。

**千駄ヶ谷 篠。** VRoid 的[官方說明](https://vroid.pixiv.help/hc/en-us/articles/360013482714-Sendagaya-Shino)寫明是 CC0，可以自由修改和使用，也請大家在常識範圍內使用。模型檔裏的標示則是「Other」，附的條件是任何人可用、可商用、可修改、可再散布、不用署名。兩種寫法都准許這裏的用法。

**Coco 的手。** 改自 [vrm-specification](https://github.com/vrm-c/vrm-specification) 的範例模型 VRM1_Constraint_Twist_Sample，照 [VRM Public License 1.0](https://vrm.dev/licenses/1.0/) 使用。檔案裏寫明任何人可用、可商用、可修改後再散布、不用署名，但不准用在反社會或仇恨的用途。

**角色的設計不是開放素材。** 上表只說 3D 模型怎麼做的。設計圖主要是用 Gemini 產生的，有的造型參考了既有作品。這個專案沒有授權任何人取用這些角色設計。

### 聲音

| 檔案 | 來源 | 授權 |
|---|---|---|
| `fire-soft.mp3` | [20110503_fireplace00](https://freesound.org/people/dobroide/sounds/120644/)，作者 dobroide，剪成循環並調整音量 | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)，**必須保留作者名字** |
| `breeze-soft.mp3` | [florianreichelt 的錄音](https://freesound.org/s/459977/)，剪成循環 | CC0 1.0 |
| `steps-soft.mp3`、`sit-chair.mp3`、`music/lofi.mp3` | 用程式做的，沒有用別人的錄音 | 專案自製 |
| `small/` 的 `switch`、`water`、`drain`、`cup` | 用 AI 模型 [MOSS-SoundEffect v2.0](https://huggingface.co/OpenMOSS-Team/MOSS-SoundEffect-v2.0) 做的 | 專案自製（模型是 Apache 2.0） |
| `small/tap` | [swiftoid 的錄音](https://freesound.org/s/117305/)，剪短、調柔和 | CC0 1.0 |
| `small/plug` | [Zabuhailo 的錄音](https://freesound.org/s/143619/)，剪短、調柔和 | CC0 1.0 |
| `small/lid` | [sangtao 的錄音](https://freesound.org/s/189666/)，剪短、調柔和 | CC0 1.0 |
| `small/wood` | [Anthousai 的錄音](https://freesound.org/s/406274/)，剪短、調柔和 | CC0 1.0 |
| `small/log` | [Adam_N 的錄音](https://freesound.org/s/349268/)，剪短、調柔和 | CC0 1.0 |
| `small/hiss` | [davidh4976 的錄音](https://freesound.org/s/405753/)，剪短、調柔和 | CC0 1.0 |
| `small/gas` | [megashroom 的錄音](https://freesound.org/s/390160/)，剪短、調柔和 | CC0 1.0 |
| `small/latch` | [cMilan 的錄音](https://freesound.org/s/426765/)，剪短、調柔和 | CC0 1.0 |
| `small/knock` | [cMilan 的錄音](https://freesound.org/s/426766/)，剪短、調柔和 | CC0 1.0 |
| `small/slide` | [cMilan 的錄音](https://freesound.org/s/426769/)，剪短、調柔和 | CC0 1.0 |
| `small/shove` | [cMilan 的錄音](https://freesound.org/s/426770/)，剪短、調柔和 | CC0 1.0 |
| `small/seal` | [monotraum 的錄音](https://freesound.org/s/212956/)，剪短、調柔和 | CC0 1.0 |
| `small/whistle` | [sethlind 的錄音](https://freesound.org/s/265017/)，剪短、調柔和 | CC0 1.0 |
| `small/curtain` | [metrostock99 的錄音](https://freesound.org/s/345102/)，剪短、調柔和 | CC0 1.0 |
| `small/chop`、`small/slice` | majogomez11 的[砧板](https://freesound.org/s/404969/)，切片倒下時也用了 nmscher 的[鈍刀切紅蘿蔔](https://freesound.org/s/87984/)，經 FSD50K 取得，剪成很多小段、調柔和 | CC0 1.0 |
| `small/blade`、`small/carrot`、`small/split` | dutchlady 的[切紅蘿蔔](https://freesound.org/s/360794/)，做法一樣 | CC0 1.0 |
| `small/mushroom` | dutchlady 的[切蘑菇](https://freesound.org/s/360790/)和[另一段](https://freesound.org/s/360795/)，做法一樣 | CC0 1.0 |
| `small/plop` | toiletrolltube 的石頭掉進水裏（[174787](https://freesound.org/s/174787/)、[174789](https://freesound.org/s/174789/)、[174794](https://freesound.org/s/174794/)、[174796](https://freesound.org/s/174796/)、[174798](https://freesound.org/s/174798/)）和 Elfman-Rox 的[水滴](https://freesound.org/s/156907/)，經 FSD50K 取得，剪短、放快、調柔和。攪湯用的是 `small/wade`，調得更小更悶 | CC0 1.0 |
| `small/door` | [Kinoton 的錄音](https://freesound.org/s/352439/)，剪短、調柔和 | CC0 1.0 |
| `small/cloth` | [Ryding 的錄音](https://freesound.org/s/97171/)，剪短、調柔和 | CC0 1.0 |
| `small/throw` | [deleted_user_6479820 的錄音](https://freesound.org/s/390388/)，剪短、調柔和 | CC0 1.0 |
| `small/match` | [miekyj 的錄音](https://freesound.org/s/326463/)，剪短、調柔和 | CC0 1.0 |
| `small/brook`、`small/fall` | jaava73 的[小溪](https://freesound.org/s/43152/)和 VKProduktion 的 [Waterfall 01](https://freesound.org/s/215712/)，經 FSD50K 取得，剪成循環，高音調柔 | CC0 1.0 |
| `small/wade`、`small/leaves`、`small/rustle`、`small/shed` | macdaddyno1 的[踩水](https://freesound.org/s/321594/)、markbolden 的[走過落葉](https://freesound.org/s/421791/)、Kinoton 的[搖動的樹叢](https://freesound.org/s/347557/)、Ryding 的[深雪](https://freesound.org/s/94370/)，經 FSD50K 取得，剪成幾段、調柔和 | CC0 1.0 |
| `small/puff` | [tlcolbe 的錄音](https://freesound.org/s/406646/)，剪短、調柔和 | CC0 1.0 |
| `small/flush` | [klangfabrik 的錄音](https://freesound.org/s/31542/)，剪短、調柔和 | CC0 1.0 |
| `small/pool-cue`、`pool-pocket`、`pool-ball`、`pool-break` | AmberdeMeillon 的[撞球入袋](https://freesound.org/s/443066/)、Za-Games 的[球相碰](https://freesound.org/s/539854/)、reg7783 的[開球](https://freesound.org/s/204187/)，經[這份收藏](https://huggingface.co/datasets/benjamin-paine/freesound-laion-640k)取得，剪短、調柔和 | CC0 1.0 |
| `small/dart`、`stick`、`plunger` | aidansamuel 的[飛鏢](https://freesound.org/s/540132/)、portwain 的[搖桿](https://freesound.org/s/261171/)、schafferdavid 的[彈珠台拉桿](https://freesound.org/s/450267/)，取得和剪法一樣 | CC0 1.0 |
| `small/book`、`apple` | Joao_Janz 的放下書（[一](https://freesound.org/s/552618/)、[二](https://freesound.org/s/552653/)、[三](https://freesound.org/s/552657/)）、kvgarlic 的[蘋果落地](https://freesound.org/s/149418/)，取得和剪法一樣 | CC0 1.0 |
| `small/claw`、`chute` | Kyodon 和 PerMagnusLindborg 錄的販賣機（[馬達](https://freesound.org/s/153419/)、[掉出來](https://freesound.org/s/353643/)），代替夾娃娃機，取得和剪法一樣 | CC0 1.0 |
| `small/snow-powder` | [jamesrodavidson 的錄音](https://freesound.org/s/187381/)（玉米粉），剪成腳跟和腳掌 | CC0 1.0 |
| `small/snow-real` | [Aurelon 的錄音](https://freesound.org/s/422630/)，剪法一樣 | CC0 1.0 |
| `small/snow-deep` | [Ryding 的錄音](https://freesound.org/s/94322/)，剪法一樣 | CC0 1.0 |
| `small/snow-made` | 用程式算出來的，沒有用別人的錄音 | 專案自製 |
| `small/tea` | [stijn 的錄音](https://freesound.org/s/22890/) | CC0 1.0 |
| `small/page`、`small/purr` | [earshot](https://github.com/Leonxlnx/earshot)，Leon Lin | MIT，全文在 `sounds/credits.txt` |
| `music/ai-piano`、`ai-cello`、`ai-guitar`、`score` | 用 AI 模型 [ACE-Step 1.5](https://github.com/ace-step/ACE-Step-1.5) 做的 | 專案自製（模型是 MIT） |
| `music/bach` | 郭德堡變奏曲的詠嘆調，Kimiko Ishizaka 彈 | CC0 1.0 |
| `music/lac`、`coin` | Komiku，It's time for adventure ! | CC0 1.0 |
| `music/dave` | TRG Banks，Dreamland | CC0 1.0 |
| `music/guitar-1`、`guitar-2` | Monplaisir，Free To Use | CC0 1.0 |
| `music/lofi-chill`、`lofi-moody` | [holizna](https://freesound.org/s/629170/)、[Seth_Makes_Sounds](https://freesound.org/s/659309/) | CC0 1.0 |

完整紀錄在 [sounds/credits.txt](../sounds/credits.txt)。

### 星空

| 檔案 | 來源 | 授權 |
|---|---|---|
| `src/sky/catalogue.js` | [YaleBrightStarCatalog](https://github.com/brettonw/YaleBrightStarCatalog)，肉眼看得到的真實星星：位置、亮度、顏色 | MIT |
| `src/sky/pictures/milky.webp` | [d3-celestial](https://github.com/ofrohn/d3-celestial) 的銀河輪廓，柔化後加上雲狀的深淺 | BSD-3-Clause |

授權全文在 `src/sky/pictures/licences.txt`。

### 木紋

| 檔案 | 來源 | 授權 |
|---|---|---|
| `src/wood/floor.webp` | Poly Haven 的 [Wood Floor](https://polyhaven.com/a/wood_floor)，縮小、去掉顏色，把凹凸畫成深淺 | CC0 |
| `src/outdoors/pictures/stone.webp` | Poly Haven 的 [Rock Face 03](https://polyhaven.com/a/rock_face_03)，去掉顏色和大片明暗，把凹凸畫成深淺 | CC0 |
| `src/outdoors/pictures/bark.webp` | Poly Haven 的 [Pine Bark](https://polyhaven.com/a/pine_bark)，處理方法相同 | CC0 |
| `src/wood/oak.webp` | Poly Haven 的 [Black Walnut Veneer 02](https://polyhaven.com/a/black_walnut_veneer_02)，處理方法相同 | CC0 |

### 屋子、衣服、圖示、動作

除了上面兩張木紋，都是專案自製的程式碼，衣服上可選的花紋也是（`src/wardrobe/prints.js`）。五套原本照角色做的衣服，來源和那位角色相同。

### 程式庫

| 程式庫 | 位置 | 授權 |
|---|---|---|
| three.js 0.187.0 | `vendor/three/` | MIT，全文在 `vendor/three/LICENSE` |
| three-vrm 3.7.0，pixiv | `vendor/three-vrm/` | MIT，全文在 `vendor/three-vrm/LICENSE` |
| onnxruntime-web 1.31.1，Microsoft | `vendor/onnxruntime/` | MIT，全文在 `vendor/onnxruntime/LICENSE` |
| fflate 0.8.3 | `vendor/three/addons/libs/fflate.module.js` | MIT |
| meshoptimizer 1.1 | `vendor/three/addons/libs/meshopt_decoder.module.js` | MIT |
| Draco，Google | `vendor/three/addons/libs/draco/` | Apache 2.0 |
| [QR Code Generator for JavaScript](http://www.d-project.com/)，Kazuhiko Arase | `src/live/qrcode.js`，畫鏡頭動捕要掃描的圖 | MIT，寫在檔案開頭 |

### 動作

四位的揮手、說話、想事情和伸懶腰（`src/<誰>/gestures.js`）。都改過：剪短、調速度和幅度、配合身形，只留上半身和臀部，每秒 15 格。坐下和起身（`src/people/sittings.js`）也剪短、調過速度，腳踩定的地方不滑，全身都留，每秒 15 格。

| 來源 | 用在哪裏 | 授權 |
|---|---|---|
| [CMU Graphics Lab Motion Capture Database](https://mocap.cs.cmu.edu/)：18_08、19_08、80_48、111_28、111_32、113_21、113_23、113_27、141_16 | 四位的手勢 | 可以使用和放進作品，也可以是商業作品；不可以直接轉賣這些動作資料，轉了格式也一樣 |
| CMU，同一個資料庫：113_15、114_05、114_06、13_04、143_18、14_30、14_31、14_32 | 四位坐下和起身 | 同上 |
| CMU，同一個資料庫：111_06、111_07、111_12、114_02、114_11 | 躺著的姿勢（`src/people/lying/recordings.js`），每一種只取一個瞬間 | 同上 |
| 用 NVIDIA [Kimodo](https://github.com/nv-tlabs/kimodo) 做的手臂動作 | 四位的想事情，Metachan 的說話和揮手 | 模型是 NVIDIA Open Model License，NVIDIA 不主張擁有做出來的動作 |

CMU 要求的說明：The data used in this project was obtained from mocap.cs.cmu.edu. The database was created with funding from NSF EIA-0196217.

右手怎樣拿菜刀（`src/cutting/cutting.js` 的 `HOLD`）是照 [TACO](https://github.com/leolyliu/TACO-Instructions)（Liu 等人，CVPR 2024，CC BY 4.0）裏 11 段真人切東西的記錄量出來的平均角度。只用了量出來的幾個數字，沒有放進任何錄下來的動作。

### 書
- 茶几上的「古文小集」（`src/reading/trial.json`）是張岱、陶淵明、蘇軾、劉禹錫、周敦頤的文章和梭羅《湖濱散記》（1854）的一段，作者去世都超過一百年，沒有版權。玩家自己加的書不在這個 repository 裏。

### 測試用的圖

| 檔案 | 來源 | 授權 |
|---|---|---|
| `tools/speed-test/person.jpg` | NASA 的太空人照片（Eileen Collins），取自 scikit-image 的範例圖，縮小過。只在速度測試頁用，不在網站上 | 公有領域 |

### 加新素材時

1. 確認授權准許**公開散布**。這個專案是公開的，放進來就等於分享給所有人。「免費下載」不等於可以再散布。
2. 把名稱、作者、網址、授權和改了什麼寫進這一份，聲音另外寫進 `sounds/credits.txt`。
3. 查不到授權，就不要放進來。自己玩的話，可以用選單裏的上傳，檔案不會離開你的瀏覽器。
