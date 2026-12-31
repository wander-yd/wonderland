# 程式怎麼運作，怎麼自己改

這份講解是寫給不常寫程式的人看的。不用從頭讀到尾：想改東西，直接看[想改什麼，開哪個檔](#想改什麼開哪個檔)；改壞了，看[改壞了怎麼還原](#改壞了怎麼還原)。

換模型、貼圖或聲音，看[素材那一份](assets.md)。捏角色器有一份更仔細的教學，附練習：[讀懂捏角色器，學做自己的模型](https://claude.ai/artifact/FGqATr2D7yH8udvS3TmAZH)（要有權限才能打開）。

**目錄**

- [先知道這幾件事](#先知道這幾件事)
- [第一次動手](#第一次動手)
- [從打開網頁到看見畫面](#從打開網頁到看見畫面)
- [屋子](#屋子)
- [燈光](#燈光)
- [可以換佈置的房間](#可以換佈置的房間)
- [你：走路、跳、坐下、鏡頭](#你走路跳坐下鏡頭)
- [角色](#角色)
- [捏角色和衣服](#捏角色和衣服)
- [姿勢、動作和日常](#姿勢動作和日常)
- [選單和文字](#選單和文字)
- [畫質和聲音](#畫質和聲音)
- [想改什麼，開哪個檔](#想改什麼開哪個檔)
- [改壞了怎麼還原](#改壞了怎麼還原)
- [怎麼找出哪裏壞了](#怎麼找出哪裏壞了)
- [怎麼看測試的錯誤](#怎麼看測試的錯誤)

## 先知道這幾件事

- **每個 `.js` 檔管一件事。** 檔案最上面第一行是中文，說它做什麼；下面幾行英文寫得更細。打開檔案先讀那裏。
- **`//` 後面的字是註解**，電腦會跳過，只給人看。
- **`export` 是「給別的檔案用」，`import` 是「從別的檔案拿來用」。** 看檔案開頭的 `import`，就知道它靠哪些零件。
- **搜尋「可以改」**，就會找到你可以放心調的數字，旁邊寫着改了會怎樣。VS Code 按 Ctrl+Shift+F 可以搜尋整個專案。
- **`const 名字 = 值` 是取名字。** 想調整的東西，大多就是等號後面的數字。
- **單位**：長度是公尺，時間是秒，速度是每秒幾公尺。角度有兩種：寫 `Math.PI` 的，`Math.PI` 等於 180 度；其他多半直接用度。
- **方向**：`x` 往東，`z` 往南，`y` 往上。樓層 `f: 0` 是一樓，`f: 1` 是二樓。
- **顏色**：`0xd9cbb4` 和 `'#d9cbb4'` 是同一個顏色的兩種寫法，後面六個字就是一般的色碼。原本是哪種寫法，就照哪種寫。

## 第一次動手

用記事本就能改，[VS Code](https://code.visualstudio.com/) 比較好用，會標出打錯的地方。

如果你用的是筆電上的 **Wonderland test copy**：先看 `current.txt`，裏面寫着現在用哪個 `house-…` 資料夾，要改的是那個資料夾裏的檔案。用 `開始玩 Start.bat` 打開屋子。那份只有遊戲本身，沒有 `tests/` 和 `tools/`；要跑測試或重算燈光，需要從 GitHub 下載整個專案。

來試一個：讓自己跳得更高。

1. 把 `src/moves.js` 複製一份放在旁邊，當作備份。
2. 打開 `src/moves.js`，找到 `JUMP = 3.9`。
3. 改成 `JUMP = 6`，存檔。
4. 回到瀏覽器，按 Ctrl+F5 重新整理，按空白鍵。

`JUMP` 是離地那一刻往上的速度。輕按和按住都會變高，按住會更高。玩夠了就改回 3.9。

## 從打開網頁到看見畫面

```mermaid
flowchart LR
  A[index.html] --> B[src/main.js]
  B --> C[蓋屋子<br/>layout → world、house → draw]
  B --> D[請角色進來<br/>wander、lotus、daisy-home、metachan、lumo]
  B --> E[加上選單和按鈕<br/>menu、settings、guide]
  C --> F[ready.js<br/>載入畫面等它們準備好]
  D --> F
  F --> G[frame<br/>每一格畫面]
  E --> G
```

1. 瀏覽器讀 `index.html`，它載入 `src/main.js`。
2. `main.js` 蓋好屋子，請角色進來，加上選單。
3. `src/ready.js` 讓載入畫面留到木屋、你和同一層的角色準備好，免得一進去就卡頓。其他角色在背後慢慢準備，好了才出現。想改誰先來，看 `src/people/crew.js` 的 `soon` 和 `rank`。屋子一蓋好，`ahead` 就讓顯示晶片先開工，不必等全部做完；想知道開啟要多久，執行 `node tools/start.cjs`。Windows 的 Chrome 和 Edge 只記得住「網頁正在等」的繪圖程式，所以載入時 `meet` 會一支一支等，下次打開就不用再翻譯。
4. 之後每秒幾十次重複做同一件事，這叫 `frame`：先看你按了什麼，再移動你、鏡頭和角色（`step`），最後畫出來。

`main.js` 只負責接線。真正的內容在別的檔案，所以想改某個東西，多半不用動 `main.js`。

## 屋子

`src/layout.js` 是整間屋子的平面圖，**只寫一次**。牆、碰撞、鏡頭會不會穿牆、家具、座位、燈和右上角的小地圖，全都從這裏來。

一件家具長這樣：

```js
{ f: 0, r: [8.8, 7.1, 0.8, 1.2], h: 0.4, k: 'table' },
```

意思是：一樓，西北角在 x 8.8、z 7.1，寬 0.8、深 1.2，高 0.4 公尺，是一張桌子。

這一行資料會分給三個檔案用：

- `src/world.js` 把它變成看不見的方塊，讓你撞到它、走不過去。
- `src/bumps.js` 從畫出來的形狀補上方塊沒有的部分：燈罩、壁爐架、懶骨頭。新佈置在 `build(s)` 裏畫的東西會自己擋住人，矮的可以踩上去，不用另外加方塊。`props()` 加的小東西不算。多矮不用理、多薄的窗框和窗簾不擋路，在檔案開頭改。平貼在牆上的東西（窗框、窗簾、收起的門）不擋路，但手臂和身體寬的人會避開。 自己寫的方塊不要比畫的大，不然會變成空氣牆；圓的東西加 `round: true`，在 `props()` 裏畫的東西加 `prop: true`。`tests/bumps.mjs` 會檢查。
- `src/lumo/tight.js` 是你當 Lumo 時會碰到的形狀，照看得到的東西切得很細，所以可以從桌子底下游過去。切多細是 `FINE`。`tests/tight.mjs` 會檢查有沒有空氣牆、有沒有穿過去。
- 右上角的地圖不用自己畫：`src/above.js` 直接從房子的形狀畫，加了傢俱、換了佈置，地圖會自己跟着變。從多高切開看是 `CUT`，深色亮多少是 `BRIGHT`。`tests/above.mjs` 會檢查每件傢俱都看得到。
- 每個人連衣服實際有多寬，由 `src/people/guard.js` 從模型量出來（`girth`）。比 `BODY.half` 寬的人會離牆遠一點，窄的地方就走中間；離開的速度是 `src/player.js` 的 `GIVE`，寫 0 就不讓開。
- 躺的地方由 `src/people/resting.js` 對好：`src/people/under.js` 量出床墊和枕頭畫得多高，每個人的背和頭就貼上去，不用一個個調。新的床只要把 `pose: 'lie'` 的座位放在枕頭附近。枕頭要在座位的中線上，靠枕不要放在脖子的位置。陷進去多深、脖子最多彎幾度，在 `resting.js` 開頭改。玩家上傳的人形模型也用同一個方法：身高和頭的大小從模型量出來，不用設定。
- 躺的姿勢從真人躺下的動作開始（`src/people/lying/recordings.js`），再讓身體的重量把它壓進床和枕頭，所以每張床、每個人都不一樣，不用一個個擺。全部在 `src/people/lying/`：
- 躺久了會翻身：`src/<誰>/measures.js` 的 `lying.also` 寫另一種睡姿。多久翻一次是 `src/people/body.js` 的 `TURNS`，翻一次要幾秒是 `src/people/lying/lying.js` 的 `OVER`。開關在 選單 > 房子 > 大家 > 自己調日常。你自己扮演的角色不會自己翻身。
  - 誰用哪一種姿勢：`src/<誰>/measures.js` 的 `lying`，例如 `{ pose: 'b7' }`；腿和手可以借別的姿勢，像 Lotus 那樣寫。沒寫的人和上傳的模型用 `poses.js` 的 `USUAL`。
  - 床有多硬、布有多滑：`settle.js`。關節有多鬆：`tree.js` 的 `HOLD`。幾秒放鬆下來、呼吸多深：`lying.js`。
  - 頭髮（`hair.js`）、裙子和下擺（`drape.js`）落下來一次就停住，所以躺著不會拖慢畫面。衣櫃裡的裙子和大衣不用另外設定。
  - 床陷下去的樣子由 `src/dents.js` 畫；旁邊的影子多深改 `press.js` 的 `DARK`。
  - 兩個人面對面躺在同一張床上：`pair.js` 決定各躺在哪裡（`NEAR` 是兩個人離多近），`poses.js` 的 `ARMS` 是手臂往哪裡放，`lying.js` 的 `FACE` 是臉離正中間多遠。改完跑 `node tests/onebed.mjs`。
  - 改完跑 `node tests/lying.mjs`。頭只算臉、耳、頸和頭皮是硬的（`contact.js` 的 `HEAD`），新的頭髮部件不用登記；要落到枕頭上的頭髮部件，名字寫在 `dressed.js` 和 `hair.js` 的 `HAIR`。
- 躺下時會鑽進被子裡，由 `src/covers.js` 負責，布本身在 `src/cloth.js`。新的床要能蓋被子，只要在房間的樣式裡用 `cover(床面高度, () => { puff(...); })` 把被子包起來，不用替每個人調。被子有多厚、多鬆、垂多低，改 `src/cloth.js` 上面標了「可以改」的數字。被子上不要放書或杯子，因為被子會動。 要不要蓋由 `src/quilt.js` 管：按 T、右下角的按鈕，或點被子；不蓋時被子摺在腳邊。
- `src/house.js` 按 `k` 畫出樣子。長方體、圓柱這些基本形狀在 `src/shapes.js`。
- `src/draw.js` 把形狀變成真正的 3D 物件，再加上燈光。

另外幾個檔案：

- `src/outdoors/` 是新的屋外（山坡、小溪、瀑布、池塘、小路、橋、樹和花），平常看到的是冬天。在 選單 > 設定 > 畫面 > 屋外 可以選「初秋」（網址加 `?outdoors=autumn` 也行）：雪收起來，草地和葉子的顏色在 `ground.js` 的 `LOOK.autumn` 和 `trees.js` 的 `TINTS`，黃昏和晚上草地提亮多少是 `outside.js` 的 `DIM`；你堆的雪人和雪屋留着，選回冬天就回來。選「簡單平地」（或 `?outdoors=off`）是以前平平的雪地，給不夠順的電腦用（`choice.js`；省電模式一開始就用它）。想改路、水、橋、花、可以坐的木頭在哪裏，改 `map.js`，其他會自己跟上；改完執行 `node tests/outdoors.mjs`，它會把每條路來回走一遍。草和花的顏色在 `plants.js`，樹在 `trees.js`，水在 `brook.js`，瀑布在 `fall.js`。石頭和石壁在 `rocks.js`：`MASS`、`BED` 是一片岩壁多寬、一層多高，`SNOW` 是平台上的雪多厚，`COVER` 是顏色；石頭怎樣一刀一刀削出來在 `carve.js`。石頭和樹皮的紋路在 `grain.js`（選單 > 設定 > 畫面 > 石頭和樹皮，或網址加 `?grain=photo`）：`SIZE` 是紋路多粗，`MUCH` 是多明顯。樹和人的影子在 `shade.js`，跟着太陽的方向走，也隨風動；要影子邊緣更柔或葉縫的光點更大，改那裏的 `SOFT`、`SPOT`，改完執行 `node tests/shade.mjs`。
- `src/land.js` 說屋外的地面有多高，平常是平的。腳、鏡頭、樹、腳印和 Lumo 都問它，以後要有山坡只改這裏。
- `src/paint.js` 用算式畫出木紋、石頭和布料，所以屋子大部分沒有貼圖檔。只有地板和桌子這類木頭用實拍的木紋，圖在 `src/wood/`，由 `src/materials.js` 的 `PHOTO` 決定；圖只管紋路，顏色仍然由屋子決定。載入不到圖，就用算式畫的。
- `src/painted.js` 是**畫風**：光怎麼分層、暗部和亮部偏什麼顏色，屋子和角色都用它。平常是柔光，選單可以換成油畫筆觸，筆觸在 `src/brush.js`。
- `src/forest.js` 是天空、松樹、雪和雪人，`src/shadows.js` 是家具腳下的柔影，`src/mirror.js` 是鏡子。
- `src/kitchen/` 是廚房。櫃子、抽屜和裏面的東西在 `cupboards.js`，怎樣開關在 `opening.js`，爐火和水壺在 `stove.js`。`src/festive/` 是大家共用的房間平時和聖誕的樣子。
- `src/curtains/` 是窗簾和床簾：布的樣子在 `cloth.js`，拉上和拉開在 `curtains.js`，拉上後太陽照不進來在 `sun.js`。大家共用的房間有哪些窗簾，寫在 `src/layout.js` 的 `curtains`；會換佈置的房間寫在那個佈置的檔案裏。`src/closet/` 是衣櫃和它的推拉門。牆上的燈掣在 `src/lamps/levers.js`：向上、亮着小燈就是開。

`layout.js` 和 `house.js` 寫的是**聖誕**的樣子。**平時**的深胡桃木寫在 `src/festive/everyday.js`：`WOOD` 和 `KITCHEN` 左邊是聖誕的顏色，右邊是平時的；`instead` 說哪件家具換成什麼。各人的房間和遊戲室不受影響。加一張新沙發到 `layout.js`，平時會自動換成釘扣沙發。

**座位**：`furniture` 裏的椅子（`chair`）、高腳凳（`stool`）和長凳（`bench`）自己就是座位，移動或加一張都不用另外寫，算法在 `seatOn`。移動沙發時，記得連 `seats` 裏對應的座位一起移，不然會坐在空氣上。座位前面很近就有東西擋着的，加 `tuck`（公尺），腳會收回椅下。`node tests/seats.mjs` 會看畫出來的形狀，找出像椅子卻不能坐的東西，每間房的每種佈置都查。Wander 和 Daisy 平常坐的位子，在各自 `person.js` 的 `place`。

## 燈光

燈光是**事先算好**的，叫「烘焙」（bake）。`tools/bake.mjs` 算出每一點有多亮，存進 `src/light-data.js`、`src/lamps/` 和各房間的 `…-light.js`。這樣手機也跑得動。

所以，改了牆、家具的位置或大小、燈的位置或亮度之後，要跑 `npm run bake`，大約四分鐘。沒跑的話，光影會對不上，測試也會說 `the light is out of date`。只改家具的**顏色**不用跑，頂多是它反射到旁邊的一點顏色還是舊的。

`…-light.js` 是電腦產生的，不要用手改。

`src/layout.js` 的 `lamps` 是公用空間的燈，`p` 是亮度，`k` 是燈的樣子。壁爐是 `fire`。`s` 是這盞燈歸哪個開關管，開關的清單是同一個檔案裏的 `switches`。五個可換佈置的房間，燈寫在各自的佈置檔裏。

`src/lamps/` 讓你在屋子裏開關燈：天花板的燈用門邊牆上的開關（`switches` 的 `plates`，寫着牆上的位置），立燈和桌燈拉鏈子（位置在 `chain.js`）。蠟燭也是 `switches` 裏的一行，用 `candles` 寫位置，走過去點或吹。烘焙時每個開關的光是分開存的，所以開關時只要把亮着的加起來，不用重算。關掉燈之後房間有多暗，由 `mix.js` 的 `EYES` 和 `LEAST` 決定，改了也要烘焙。

`src/sky/stars.js` 是另一種夜空「滿天星」：選單 > 房子 > 光和天氣 > 星空，或網址加 `?stars=real`。星星是真實的位置和亮度，冬天和初秋看到的是不同的星空；偶爾有一顆慢慢的流星。瀑布上面的高地有一張木台，躺上去會自動換成用自己的眼睛看天空，起身就換回來。改完執行 `node tests/stars.mjs`。

`src/sky/` 是時間和天氣。所有數字都在 `times.js`：天空、太陽、霧、樹和雪花的顏色，雪有多大，風有多響。改完重新整理就看得到，不用烘焙。黃昏加小雪是原本的樣子；換成別的時間時，才會載入「每個角落照得到多少天光」的檔案（`light/`，由 `tools/day.mjs` 產生，`npm run bake` 會一起做）。

`src/bath/` 是浴缸。`tub.js` 做挖空的缸和水龍頭，`water.js` 畫水面、水底的光紋和蒸氣。水沒有真的流動，波紋都是用算式畫的，所以不用怎麼花力氣。浴缸的塞子掛在水龍頭旁的鏈子上：拔掉才流走，塞上才裝得滿。`toilet.js`、`basin.js` 是馬桶和洗手盆的形狀，`toilets.js`、`taps.js` 是它們會做的事；`loft.js` 把一圈圈輪廓連成光滑的瓷器。改水的顏色和快慢不用烘焙，改缸、馬桶、洗手盆的形狀或位置要。跳進浴缸就會站在缸底：`src/world.js` 給浴缸一個 `hollow`，說人可以站在哪裏、缸底多高。

`src/hearth/hearth.js` 是壁爐的火：點火、滅火、加柴，柴慢慢燒成炭。火光烘焙時是單獨的一份，所以只要調大調小，不用重算。

`src/moving.js` 讓屋子的零件會動（馬桶蓋、水龍頭把手、塞子）。在形狀檔裏用 `s.moving(名字, 轉軸, () => { … })` 包起來畫，之後 `moving.go(名字, { turn: [x, y, z] }, 秒)` 就會轉。它的光和屋子一起算好。沒有動的零件和屋子一起畫，不多花電腦力氣。

`src/layers.js` 防止**閃爍**。兩個面貼在同一個平面上時（欄杆上的雪、地板上的地毯），顯示卡分不出誰在前面，畫面就會閃。`tools/layers.mjs` 會找出全屋所有這種地方，決定誰在上面，每一層畫的時候往外 1 毫米。東西沒有真的移動，所以燈光不用重算。改了形狀之後跑 `node tools/layers.mjs`（5 秒，`npm run bake` 也會跑）。想看有哪些地方，跑 `node tools/layers.mjs list`。誰贏由那個檔案的 `RANK` 決定，越後面越上面。

`src/veil.js` 讓擋在你和鏡頭中間的吊燈收起來。

如果只想讓整個畫面亮一點，不用改程式：選單 > 設定 > 畫面 > 亮度。

## 可以換佈置的房間

| 資料夾 | 房間 | 佈置 |
|---|---|---|
| `src/room/` | Lotus 的房間 | `study`、`water`、`snow` |
| `src/daisy/` | Daisy 的房間 | `den`、`boxbed`、`window` |
| `src/meta/` | Metachan 的房間 | `halo`、`orbit`、`maple` |
| `src/game/` | 遊戲室 | `lounge`（電視和貼地沙發）、`billiards`、`arcade`、`esports`、`tabletop`；`styles.js` 裏排第一的，是沒選過的人看到的 |
| `src/bedroom/` | Wander 的臥室 | `maps`、`cabin` |

每個資料夾都是同一個結構：`styles.js` 是清單，第一個就是預設；每種佈置一個檔案；`…-light.js` 是它的燈光；`pictures/` 是選單上的預覽圖。

一個佈置檔裏，`blocks` 是會撞到的東西，`seats` 是座位，`lamps` 是燈，`build()` 蓋大件，`props()` 放小東西。換佈置的共用機器是 `src/room/room.js`。

只重算一種佈置的燈光：`node tools/bake.mjs daisy/den`。只改 `props()` 裏的小東西不用重算。

Wander 牆上的地圖是 `src/bedroom/drawing.js` 畫的。想改地形，改最上面的 `HILLS`，每一組是一座山：左右、上下、多寬、多高，都是 0 到 1。

注意 `src/daisy/` 是 Daisy 的**房間**，Daisy 本人在 `src/daisy-home/`。

**試用中的新頭**（`src/people/newer.js`）：Daisy 有一個照大頭像重做的新頭，放在 `src/daisy-new/`，只有頭的部分（`head.json` 和貼圖），身體和衣服仍用原本的。換成 Daisy 之後，在 選單 > 外形 > 我的造型 > 模型 選「新的（試用）」才會看到，網址加 `?new=daisy` 可以只看這一次；標準一直是「原本的」。捏過臉、頭髮或膚色的 Daisy 用捏出來的頭，這一行也不會出現。想給別人試一個新頭：做一個沒有 `person.js` 的資料夾，在 `NEWER` 加一行，在那位角色的 `person.js` 寫 `versions`，再跑 `tools/face-layers.py`、`tools/face-parts.py`、`tools/lids.py`、`tools/folds.sh` 和 `npm run pack`；`node tests/newer.mjs` 會檢查。

## 你：走路、跳、坐下、鏡頭

- `src/keys.js` 是全部按鍵的清單。想換原本的按鍵，改這裏一行就好，按鍵說明和畫面上的小標籤會跟着變。只想自己用別的鍵，不用改檔案：選單 > 設定 > 一般 > 換按鍵。
- `src/keys-page.js` 是「換按鍵」那一頁：「原本」、「Ctrl 蹲」（Ctrl 蹲下、X 坐在地上、Z 趴下），和兩組自訂。現成的組寫在 `keys.js` 的 `SETS`，只寫和原本不同的鍵。
- `src/gamepad.js` 是手把。哪個按鈕做什麼，改 `keys.js` 的 `PADS`；搖桿多靈敏、轉視角多快，改 `gamepad.js` 最上面的 `DEAD` 和 `LOOK`。看書時搖桿不動人，LB、RB 或十字鍵左右翻頁，B 退一步，Start 全部關掉（`src/reading/page.js` 的 `pages`）。
- `src/floor.js` 是一個鍵坐在地上（原本是 T，手機按住「蹲下」）。坐法用「坐和躺」那頁最後選的，想多加一種，改 `SITS`。
- `src/input.js` 讀鍵盤、滑鼠和觸控。
- `src/use.js` 是 F 鍵：從附近的椅子、燈、冰箱和人裏面，選你面向的那一樣。最上面的數字決定多看重方向、多看重遠近。
- `src/moves.js` 是規則：走多快、跳多高、蹲下和趴下要多少空間。
- `src/player.js` 照規則移動你，撞牆就擋住，走樓梯就升高。
- `src/rest.js` 管坐下和起身，座位清單在 `layout.js`。
- 牽着手時，床先是用來並肩坐的：`src/bedside.js` 按每張床的大小和旁邊的空地，自己找出床邊的兩個位子，還有躺着的人旁邊的位子，所以新的床不用另外寫。坐在床邊按 F 就躺下，走開就起身。躺下時兩個人面對面睡同一張床：`shared()` 決定誰睡哪一邊（對方睡靠近床邊的那一邊，不用爬過你），床太窄就照舊坐在床邊；手牽在哪裏是 `src/life/hands.js` 的 `FACES`。`APART` 是兩個人隔多遠。
- 坐下和起身的動作是真人錄下來的，在 `src/people/sittings.js`，由 `src/people/sitting.js` 播放。誰用哪幾段、快或慢，改 `src/<誰>/measures.js` 的 `sits`。矮凳、床、上傳的模型和自己捏的角色照舊用算的。
- 軟的座位會彈：`src/people/bounce.js`。哪個座位是軟的，寫在座位那一行的 `soft`（沙發 1，懶骨頭 1.3，扶手椅 0.8；拿掉這個字就不彈）。彈多快、多久靜下來、沉多深，改檔案最上面的數字。新的沙發沒寫 `soft`，`tests/bounce.mjs` 會提醒。
- 坐好以後，手放在腿上哪裏由 `src/people/palms.js` 決定：它先看清楚腿和衣服真正的高低，再把手掌貼上去，所以換衣服、改粗大腿都不用重調。每人喜歡放哪裏，改 `src/<誰>/` 裏 `MANNER` 的這幾個數字：`lapAlong` 是大腿上多遠（0 是臀部，1 是膝蓋），`lapIn` 是往中間靠多少（超過 0.5 會兩手交疊），`lapTurn` 是手指往內轉幾度，`lapUneven` 是兩手差多少。改完跑 `node tests/palms.mjs`。
- 舉起手臂時，袖子和身體連成一塊、鎖骨也跟着抬，由 `src/people/shoulder.js` 負責，現在只有 Wander 和 Lotus 穿自己的衣服時有。要動多少是先算好的，存在 `src/<誰>/shoulder.bin`。**改了他們的模型以後，跑一次 `node tools/shoulders.mjs wander`（或 `lotus`），約半分鐘**，再跑 `node tests/shoulder.mjs`。鎖骨分到幾成、從幾度開始，是 `shoulder.js` 的 `SHARE` 和 `FROM`，改了也要重跑。裏面的衣服從外套背後穿出來，就在 `measures.js` 的 `joined` 加 `under: { shirt: 'jacket' }` 這樣的一行。
- 鏡頭動捕時的身體：鏡頭看不到腰和腳，`camera/track.js` 的 `wholeOf()` 用頭和肩膀算出胸口和腰怎麼動。覺得轉身太少，把 `SEEN_TURN` 加大（會抖一點）。腰最多可以動多少，在 `src/live/live.js` 的 `body()` 裏，寫着 `[-14, 14]` 這類最小和最大值的那一行。改 `camera/` 之後，平板要重新整理那一頁，再按一次「重新對正」。
- `src/observe/` 是觀察模式（O 鍵，或右上角「視角」裏的「觀察模式」）。`flight.js` 是飛的鏡頭：`CUT` 是一樓、二樓從多高切開，`SPEED` 是在屋裏飛多快；`page.js` 是按鈕、點人和回來。觀察時你是「沒有身體的人」（`cast.js` 的 `bodiless`），所以沒有人會跟你打招呼，自己的角色照樣過日子。
- `src/inside.js` 讓第一人稱看得到自己的身體：畫之前把頭縮成一點，鏡子裏的還是完整的。眼睛比頭的關節高多少、往前多少是這裏的 `EYES`。轉多遠身體才跟着轉（`NECK`）、坐着最多轉多遠（`SEATED`）、抱抱時離別人的頭多遠（`HEAD`），都在 `src/camera.js`。測試是 `tests/eyes.mjs`。加了新衣服，跑 `node tools/inside.cjs <資料夾> <角色>`，它會看每套衣服有沒有擋住畫面。
- `src/camera.js` 是鏡頭（`NEAR`、`FAR`、`CLOSE` 是可以多近、多遠、再放大幾倍），`src/photo.js` 是攝影模式，`src/clear.js` 在你走動時把按鈕淡出。 你擺了坐在或躺在地上的姿勢時，鏡頭會跟着頭放低，最多放低多少是 `DEEP`。
- `src/input.js` 讀手機上的手指：左半邊的手指要滑超過 `SLACK` 才開始走，抖一下不會動；在一個地方做事時（坐、躺、摸 Lumo），滑畫面只會轉視角，要結束就按右下角的按鈕；鍵盤照樣可以走。哪些事算在內，寫在 `src/main.js` 的 `input.stays`。`tests/thumb.mjs` 會檢查。
- `src/odd.js` 是「這裏怪怪的」按鈕（B 鍵或旗子）：存一張圖，圖底下的灰色方格記着鏡頭、衣服、外形、房間、燈和每個關節。圖可以縮小，不能裁掉底下。說過的話不會放進去。`node tools/replay.cjs 圖片` 會重現同一個畫面，新舊並排給你看。最上面的 `LONG`、`CELL` 是圖片和方格的大小。
- `src/map.js` 是右上角的小地圖，每個角色的小圓臉和外圈顏色在各自 `person.js` 的 `face`。`src/names.js` 有兩個互不影響的設定：「平面圖上的角色」（小圓臉和名字、小圓臉、不顯示）和「頭上名字」（一直、走近時、不顯示，N 鍵切換），最上面的數字是多近才出現、多遠開始變淡、字多大。`src/life/doing.js` 是「正在做什麼」的句子。
- `src/point.js` 讓你用滑鼠或手指直接點東西：指到什麼就亮起來，點一下就用。`src/reach.js` 寫了哪些東西點得到、離多遠算近（`REACH`）。
- `src/hint.js` 是那個亮光，全屋共用一份。座位會亮出你身體會在的地方，從 `seats` 裏的位置、方向、高度和姿勢算出來；其他東西用自己的外形描邊。**加新家具不用另外寫提示。** 想改顏色或粗細，改檔案最上面的 `EDGE`、`FILL`、`PX`。`node tools/hint.cjs` 會走遍全屋，有哪個能點的東西沒有提示就不通過。
- `src/beside.js` 是點角色後，出現在旁邊的小選單。`src/prompts.js` 讓右下角的提示過幾秒就縮小。
- `src/talk/` 是對話。按 Enter 打一句話，前面的前綴決定是誰說的，例如 `w:你好` 是 Wander 說的。每一句都是你寫的，程式不會替任何人編話。
  - `tags.js` 看前綴，`talk.js` 記住前綴、上一位是誰和說過的話，`box.js` 是打字的框，`bubbles.js` 是頭上的泡泡，`page.js` 把它們接到木屋和選單。
  - 沒寫前綴，就接著上一位說話（選單 > 設定 > 對話 > 每個人的前綴 可以改成你扮演的那位）。開頭打 `\`，這一句算你扮演的那位說的；打兩個 `\\`，之後也不再接著上一位。
  - 每位角色一開始的前綴是 `person.js` 的 `says`。說過的話只存在瀏覽器裏，名字是 `chat-lines`。
- `src/voice/` 把對話念出來。選單 > 設定 > 對話 > 念出對話，第一次打開要下載約 205 MB 的模型，之後留在瀏覽器。打的字和錄音都不會傳出去。
  - 加一個準備好的聲音：在 `src/voice/ready` 放一個檔案，裏面有 `words`（樣本說了什麼）和 `codes`（樣本變成的數字），再到 `voices.js` 的 `READY` 加一行。只放沒有主人的聲音，或主人已經同意的聲音。
  - 每位角色一開始用哪個聲音，在 `person.js` 的 `speaks`。沒寫就不出聲。
  - 錄音時請人念的句子在 `lines.js`。高低、快慢的範圍在 `voice.js` 的 `HIGH`、`FAST`。
  - 念得準要靠兩件事：把樣本說的話一起給模型，還有先換成簡體字。
- `src/spot.js` 和 `src/save.js` 記住你上次站的地方。所有「記住」的東西都經過 `src/kept.js`，裏面有全部名字的清單。那些名字不要改，改了玩家存過的東西就找不到了。
- `src/game/tube.js` 是電視上的 YouTube：鏡頭坐近電視，把 YouTube 自己的播放器剛好貼在銀幕上。想改坐多近，改 `FILL`；想改靠近的速度，改 `GLIDE`。YouTube 規定播放器前面不能有東西、離開就要停，所以這兩件事不要改掉。影片一開始播，下面貼連結的那一排就會收起來，畫面跟着變大；旁邊留兩個小按鈕（離開、換影片），按播放器旁邊的空位也能叫出或收起那一排。收起來要幾秒是 `TUCK`，小按鈕佔的寬度是 `CORNER`。躺在地板沙發上時，會改用頭上的銀幕（`src/game/lounge.js` 的 `OVER`）；點哪個銀幕就在哪個上面看。
- `src/game/company.js` 是看影片時旁邊的小窗：即時看到沙發上的你和旁邊的人。手機直放時在影片下面，其他時候在右邊。想改小窗多寬，改 `SIDE`、`SLIM`、`BROAD`；想讓鏡頭近一點或遠一點，改 `NEAR`、`FAR`；想改可以從多斜的方向看，改 `TURNS`。小窗不可以蓋住影片，這是 YouTube 的規定。平常沒有小窗，按第三個小按鈕（大家）才出現，再按一次收起；想一開始就有，把 `tube.js` 的 `company = false` 改成 `true`。出現和收起要幾秒是 `tube.js` 的 `MOVE`。小窗開着時影片播完，播放器會自己收走，不會推薦下一部。電視最多轉幾度是 `src/game/tv.js` 的 `TURN`。角色拿影碟放進主機的位置是 `src/game/lounge.js` 的 `SLOT`。片架在 `src/game/discs.js`，最多放幾片是 `MOST`。影片和看到哪裏記在瀏覽器裏（`kept.js` 的 `discs`），每幾秒記一次是 `KEEP`。其他節目也可以坐近看（`watch.look`），在電視前按 F。按「邊走邊看」，影片會縮成小浮窗：它多大、放在哪裏，看 `company.js` 的 `small` 和 `FLOAT`。看影片時房子的音樂會停下來等（`src/sound.js` 的 `film`），耳機的播放鍵才會管到影片。
- `src/things/` 是可以用的東西：電視、冰箱、櫃子和抽屜、爐火、衣櫃、窗簾和床簾、浴缸、水龍頭、馬桶、壁爐、蠟燭、燈，一樣一個檔案。各人房裏的小東西（餵魚、倒茶、下棋、切蛋糕、星球儀、望遠鏡、筆記本、指南針）寫在各自佈置的檔案裏，由 `little.js` 統一處理。加新的看下面的[加一樣可以用的東西](#加一樣可以用的東西)。
- `src/snow/` 是玩雪。`balls.js` 是規則（多大、滾多快長大、能不能疊、丟多遠、記住什麼），`snow.js` 是你的動作和手放哪裏，`look.js` 是雪球和雪人的樣子，`trail.js` 是滾過的溝，`puff.js` 是散開的雪粉，`light.js` 讓雪球的顏色跟腳下的雪一樣。
  - 雪屋：`field.js` 是雪本身，記住空地上每 12.5 公分有沒有雪，堆、拍、挖都是改這些數字；`hills.js` 把它畫出來；`site.js` 讓它會擋路、能走進去、下次還在（存在 `hills` 這個名字下）；`shovel.js` 是鏟子和三個動作；`campfire.js` 是雪屋裏的火；`bar.js` 是下面那排按鈕。
  - 從裏面挖時頭上和旁邊一定留一層雪，所以屋頂不會破；要開窗就點牆。角色怎樣拿鏟子不用一位一位調：鏟子先走，兩隻手跟着握上去，手不夠長時整把鏟子靠近一點。
  - 改完用 `node tests/hills.mjs` 檢查規則，用 `node tools/hills.cjs 資料夾 角色` 真的蓋一間並拍照。
- `src/cutting/` 是在廚房切菜。`cut.js` 是刀的規則（碰到皮、切進去、切片倒下），`shapes.js` 是紅蘿蔔和蘑菇的形狀，`hand.js` 是兩種切法，`fingers.js` 決定哪根手指拿刀，`cutting.js` 把刀、菜和角色的兩隻手接起來，`work.js` 是你怎樣開始、看着哪裏、怎樣離開，`heard.js` 是聲音。刀先走，手跟着刀，所以不用一位一位調姿勢。這裏故意沒有分數、次數和速度，也不會叫你回來，請保持這樣。
  - 改完用 `node tests/cutting.mjs` 檢查規則，用 `node tools/cutting.cjs 角色` 量手離刀多遠，用 `node tools/knife.cjs 資料夾` 真的切一次並拍照。
- `src/cooking/` 是在爐子上煮湯。`pot.js` 是鍋子裏面、湯、浮着的菜和湯勺，`cook.js` 是你怎樣掀鍋蓋、放菜、攪湯、離開。想改湯的顏色，改 `pot.js` 的 `BROTH` 和 `COLOURS`；想讓湯轉久一點，改 `CALM`；想改沒人在多久後收拾好，改 `cook.js` 的 `AWAY`。這裏也故意沒有煮好、煮焦和計時，請保留。
  - 改完用 `node tests/cooking.mjs` 檢查規則，用 `node tools/soup.cjs 資料夾` 真的煮一次並拍照。
- `src/cast.js` 管你現在是誰。換角色時誰都不會移動：你離開的角色留在原位繼續自己的一天，你從新角色原本的位置和姿勢接手。規則在 `src/life/life.js` 的 `take` 和 `stay`。

## 角色

每位角色一個資料夾，裏面大致是：

| 檔案 | 做什麼 |
|---|---|
| `wander.json`、`base.json` 這類 | 模型：骨架和身體各部分的形狀。改完跑 `npm run pack` |
| `wander.bin`、`base.bin` 這類 | 同一個模型的壓縮版，由 `npm run pack` 產生，木屋讀的是這個。不要直接改 |
| `shoulder.bin` | 算好的肩膀，由 `node tools/shoulders.mjs` 產生。不要直接改 |
| `face.webp`、`hair.webp` 這類 | 貼圖，`shut.webp` 是閉眼的臉 |
| `person.js` | 這位角色的資料：身高、眼睛多高、位子或房間、習慣、小地圖上的臉 |
| `measures.js` | 模型量出來的資料：身材、布料、頭髮，手在每套衣服上放多高 |
| `wander.js`、`lotus.js`、`daisy.js`、`metachan.js` | 組好這位角色：身高、動作習慣、眨眼 |
| `home.js` | 你不是這位角色時，只有這位才有的行為。大家一樣的部分在 `src/people/home.js` |

大家共用的在 `src/people/`：

| 檔案 | 做什麼 |
|---|---|
| `all.js` | 屋裏住了誰的名單 |
| `figure.js` | 把模型檔變成畫面上的人 |
| `body.js` | 站、坐下、起身、跟着你走 |
| `bounce.js` | 坐到軟的座位上，沉下去再彈回來 |
| `look.js` | 頭轉向走近的人、眨眼 |
| `home.js` | 你不是這位角色時，在家裏怎麼過 |
| `crew.js` | 把每個人請進屋子，先來近的 |

### 加一位角色

先做模型，再放進屋子。做模型的順序是：

1. **決定看哪張圖。** 寫下哪一張決定身材比例，哪一張決定臉、頭髮、衣服和顏色，還有全身是幾個頭高。只和角色自己的設計圖比，不拿別人的來比。
2. **素體**，只穿簡單的底衣，手腳擺成設計圖的角度。**先看一次。**
3. **光頭和臉**，先看灰色、沒有上色的樣子，正面、斜面、側面都要看。正面對，不代表臉有立體感。頭髮會蓋住的地方也要看：兩隻耳朵、後頸、下巴底下。**第二次看。**
4. **頭髮**，先做一整團，外形對了才分髮束。**第三次看。**
5. **衣服和鞋子**，一件一件加，每加一件就量裙襬、襪口這些高度。大件的（外套、裙子）加好以後，擺成主人喜歡的那張圖的姿勢，疊起來再比一次，做法在下面。
6. **成品，還不會動。** 正面、側面、背面全部重新量一次。**第四次看**，可以了才做動作和放進屋子。

前一步沒有量完、沒有請人挑完錯，不做下一步；給主人看過就繼續，不用等。主人之後說不對，就從那一步重做。

**每次給主人看之前，先自己找錯：**

1. 量數字（下面的工具）。超過的地方，沒有證明之前都算錯，不能說「姿勢不同」就算了。
2. 請一個沒有參與的人看（AI 就開一個新的），只給設計圖、模型的圖，和「哪張圖決定什麼」的清單，不說改過什麼，讓對方從頭到腳列出所有不同。
3. 全部改好，再換一個新的人看，直到剩下的每一處都說得出原因。
4. 才給主人看。只有要換掉某個人平常的樣子時，才說清楚「這裏需要你點頭」；其他的新樣子放在選單裏讓人選，舊的還是平常的樣子，做完再說。放設計圖、上一版、這一版，寫明要看哪裏，還剩哪些不同。

主人點頭之後，記下來：`node tools/approve.mjs 誰 body 那則訊息 "看了什麼"`（`body` 素體、`head` 光頭、`hair` 頭髮、`finished` 成品）。紀錄在 `docs/approvals.json`。角色的模型或貼圖改了，但還沒有點頭，`node tests/approved.mjs` 就不通過，並且會說缺哪一個、要看哪些圖。它只看模型和貼圖檔，寫在程式裏的比例（例如 `MANNER`）看不到，改那些也要自己記得問。

**改舊角色也是同一個順序**：先改身體，檢查過了才改衣服。改完和自己的上一版比，不然會一點點變胖：兩版都用 `--hide` 藏起背包、絲帶和頭髮，加 `--arm=20`，再把上一版的 `flat.png` 當成設計圖，用 `proportions.py` 比。

**擺成參考圖的姿勢，疊起來比**：素體做好、每加一件大衣服之後都做一次。設計圖通常站得很直，主人喜歡的卻常常是另一張有動作的圖，直接比分不出「姿勢不同」和「做錯了」。

1. 寫一個姿勢檔，從臀部往外，一步一步來。`move` 是移動幾公尺，`turn` 是轉幾度，`aim` 是下一個關節在這個關節的哪個方向。三個數字是：往角色的左邊、往上、往前。

   ```json
   [["hips", "move", [0.03, 0, 0]], ["spine", "turn", [0, 0, 5]], ["upperArmR", "aim", "lowerArmR", [-0.25, -0.9, 0.3]]]
   ```

2. `node tools/turnaround.cjs /tmp/看 模型/base.json,模型/jacket.json --turn=-35 --pose=姿勢.json`，`--turn` 是那張圖從哪個角度畫。第一格就是那個角度。
3. 用 `proportions.py` 疊起來，只比這一格：`--view posed=...`、`--order posed,side,back`、`--render-view posed=0,0,900,1600`。用頭頂和腳底對齊，不要用寬度對齊，不然胖瘦的差別會不見。
4. 看着疊好的圖改姿勢，兩三次就夠。剩下的差別都往同一邊歪，就可以停。
5. 疊上去就消失的，只是姿勢不同。還留着的，太寬、太長、太短，才是要改的。上一版也擺同一個姿勢放在旁邊。

手掌和袖子彎的地方不用管，裙子在這個工具裏也不會跟着腿動。圖本身也可能畫錯，那就寫出來，不要照抄。

換了身體或頭，還要看坐下、跪下和走路，每一套衣服都看。改頭骨時，五官要跟着移。

主人說「先這樣」時，記下原因：是喜歡，還是暫時將就。以後檢查到那裏有不同，要再問一次，不能只列出來。

量比例：

```sh
# 不帶透視，畫出正面、側面、背面。會印出每個零件最高和最低在第幾行，例如 face 的最後一行就是下巴
node tools/turnaround.cjs /tmp/看 模型/base.json,模型/shoes.json --hide=hair --arm=6.5
```

它存四張圖：`flat.png` 是黑色剪影，拿來量；`look.png` 是平常的樣子；`clay.png` 是灰色的，沒有上色和描邊，轉五個角度；`depth.png` 記下每一點有多遠，用來找下顎線，因為輪廓裏看不到下顎線。只看頭就加 `--low=1.2 --tall=0.42`，意思是從 1.2 公尺高開始，畫 0.42 公尺，想看斜面就加 `--turn=35`，整個人轉 35 度。`--pose=檔案` 擺姿勢，寫法在上面。只看頭的時候還會多三張從下巴底下看的 `below-1.png` 到 `below-3.png`。

`--hide` 藏起零件，`--arm` 和 `--legs` 把手腳往外轉幾度，要和設計圖一樣。這個工具要有 Playwright。

接着用六個比對程式（不在這個專案裏，屬於做角色用的 skill）：`cut_out.py` 從設計圖剪出人像（每張圖只要做一次，剪完要看一眼 `check.png`），`proportions.py` 把 `flat.png` 和它逐段比，`body_lines.py` 量身體裏面的線：鎖骨、胸下緣、腰、肚臍、背溝、肩胛、臀部、膝蓋、小腿、腳踝，先看高度對不對，再看那裏有沒有真的起伏，`face_profile.py` 比側臉的額頭、鼻子、嘴和下巴，`face_contour.py` 藏起頭髮，量臉頰到下巴的輪廓和下巴有多尖，`inner_lines.py` 看下顎線有沒有稜角、位置對不對。手肘、太陽穴、顴骨、鼻側、眼窩和髮際線量不到，要看灰色的圖。用法寫在那份 skill 裏。讓 AI 做角色時，要讓它讀得到那份 skill 和設計圖。

`proportions.py` 會存一張圖：設計圖、上一版、這一版，還有兩個輪廓疊在一起，紅色是只有設計圖有的地方，藍色是只有模型有的。它也會列出差超過 5% 的每一處。每一處不是改好，就是決定保留。長度如果由另一張圖決定，先用 `--stretch` 把設計圖一段一段拉到那個長度再比，否則寬度的錯會藏在裏面。數字全過也不代表好看，還是要用眼睛看。設計圖不要放進這個公開的專案。

模型做好以後：

1. 做一個資料夾，放模型和貼圖。最快的方法是照抄 `src/wander/`。
2. 填好 `person.js` 和 `measures.js`。每一項是什麼意思，寫在 `src/people/all.js` 和 `src/people/usual.js`。
3. 在 `src/people/all.js` 加兩行：一行 `import`，一行放進 `PEOPLE`。
4. 跑 `node tests/plugin.mjs`，會說還漏了什麼。

角色不靠屋子也能動，所以以後放到桌面或別的網頁時，用的是同一份檔案。

**除了站着的四個手勢，還有坐下和起身，動作沒有錄製檔，全是算出來的。** `src/people/motion.js` 是四位人形角色共用的走路和坐下，`src/people/low.js` 是跳、蹲、趴。每人的差別寫在 `MANNER` 這一組數字裏，例如 `spread` 是兩腳分多開，`toesOut` 是腳尖外開多少。改 `motion.js` 會影響所有人，改某人的 `MANNER` 只影響那一位。

Lumo 有四隻腳，所以有自己的一套：`src/lumo/mind.js` 決定想做什麼，`air.js` 找飛行路線，`move.js` 動身體，`lumo.js` 的 `POSES` 是各種姿勢。你當 Lumo 的時候，`fly.js` 決定飛多高、什麼會擋住、什麼時候改用走的。`fur.js` 是他的短毛，畫在描邊的裏面，只在高畫質、走近時才有；`gills.js` 讓鰓的尖端慢一拍跟上，所以看起來是軟的。

`src/around.js` 讓角色接到房間的光：算出站的地方有多亮、是甚麼顏色、從哪一邊來，所以靠壁爐的一邊會變暖，靠窗的一邊偏冷，背光時邊緣有一圈光。為了保持手繪感，明暗是一級一級的，只有顏色慢慢變，臉上和 Lumo 身上不分級，描邊也會跟着沾一點光。最上面的數字可以自己調：`SIDES` 是兩側差多少，`DARK` 是暗的一邊有多暗，`STEPS` 是分幾級，`RIM` 是邊緣光多亮，`LINE` 是描邊沾多少光。改完重新整理就看得到，不用烘焙。`src/grounded.js` 畫腳下和坐着的地方的影子。`src/tracks.js` 在屋外的雪上留下腳印，下雪時會慢慢被蓋住。

`src/slim.js` 讓描邊在解析度低的時候（例如手機省電）不會閃。比一個像素還細的線，跑動時會斷成一段一段地跳，所以改成畫一個像素寬，再按比例變淡。想改就改 `LEAST`：越大越穩，但線會變糊。新的描邊都要經過 `finely()`；`node tools/flicker.cjs` 會量每個角色的描邊有多不穩。

`src/face/` 是會動的臉，Wander、Lotus、Daisy、Metachan 和 Coco 都有。`face.js` 決定眉毛、眼皮、眼珠和嘴現在在哪裏。畫的方法有兩種：`parts.js` 把 Lotus、Daisy、Metachan、Coco 自己的臉圖拆成一塊塊，由顯示卡邊移動邊拼回去；`wander.js` 是較早的做法，把 Wander 的臉一筆一筆畫在畫布上。`through.js` 讓被瀏海擋住的眉眼在做表情時淡淡透出來。`fringe.js` 是頭髮落在臉上的影子，每位角色都有：把臉前面的頭髮再畫一次，往下、往背光的一邊移一點，只畫在看得見臉的地方。

- 平時用的是原本那張臉的圖，甚麼都不畫，所以不花電腦的力氣。有表情、眨眼或說話時才動，而且只動有變化的那一半（眉眼，或嘴）。
- 每個人動得多大，在 `parts.js` 的 `MUCH`：1 和 Wander 一樣，Daisy 的嘴是 0.7，所以張得小一點。臉上的線條和顏色不在這裏，那是從各人自己的 `face.webp` 拆出來的。
- Coco 的眉毛不在臉圖裏，是畫在瀏海上的兩筆，所以由 `src/coco/brows.js` 移動；動得多大是那裏的 `MUCH`。
- 改了 `face.webp`，或改了 `src/maker/faces/` 裏的五官，要再跑 `python3 tools/face-parts.py lotus`（換成那個人的名字），不然動起來的還是舊的臉。忘了跑，`node tests/face.mjs` 會提醒。
- 一個表情是 `FEELINGS` 裏的一行數字，例如 `lift` 是嘴角、`browL` 是左眉、`blush` 是臉紅。想要更誇張就把數字加大，想要新表情就加一行，再到 `HEADS` 加一行頭的動作、到 `page.js` 的 `FEEL` 加一個按鈕、到 `src/words/en.js` 加英文。
- 每一部分像裝了彈簧：`HOW` 的三個數字是多快、晃不晃、晚多久開始。眉毛先動、嘴跟上、臉紅最慢，所以看起來不會像換圖片。
- 透出來的部分是把臉再畫一次，稍微靠前，只畫在頭髮的位置上。手或帽子擋在前面時不會透，鏡子裏和低畫質時也沒有。
- 改完看一眼：`node tools/face.cjs 資料夾` 會把每個表情拍成圖。

`src/finish/finish.js` 加上頭髮的光澤、皮膚和布料的質感。每種布料是 `CLOTHS` 裏的一行數字：想讓羊毛更毛、織紋更明顯，改那一行；想要新的布料，加一行。所有布料共用同一支繪圖程式，只有數字不同，屋子才開得快（`src/own.js`）。`src/guest/` 讓玩家上傳 `.vrm` 或 `.glb`，檔案只留在自己的瀏覽器裏。上傳的裙子坐下時怎麼鋪在腿上、頭髮跑步時跟得多緊，在 `src/guest/lap.js` 開頭的數字改。

## 捏角色和衣服

捏角色（`src/maker/`）是一條流水線：

1. `page.js` 是選單「外形」的頁，你拉滑桿。
2. `look.js` 檢查數字有沒有超出範圍，然後記住。
3. `make.js` 拿角色的模型檔來改：先 `heads.js` 換頭髮和五官，再 `body.js` 調身材。
4. `renew.js` 用改好的資料換上新的身體。

新人物、造型和復原：

- `made.js` 是存檔的格式：玩家新增了誰（`made`），存了哪些造型（`saved`）。只記名字、選了哪些部件、滑桿和顏色，不記模型。所以以後換了更好的頭髮或素體，舊造型照樣打得開，還會換上新版的樣子。
- 新人物用的是原本某一位的檔案，只在你扮演的時候出現，不住在屋裏。`newcomers.js` 是「更多人物」頁裏新增、改名和刪掉的部分。
- 有些東西只屬於原本那位，例如 Wander 的長髮片。寫在那位的 `measures.js` 的 `mark`，從那位開始捏的新人物就不會有。
- `saves.js` 是「我的造型」頁，`history.js` 是復原和重做，`snap.js` 替每個造型拍小照片，`creator.js` 把它們接起來。
- `version.js` 是同一位角色的新舊模型：在那位角色的 `person.js` 寫 `versions`，第一個是所有人看到的標準，其他的只給在 外形 > 我的造型 > 模型 選了它的人看。現在 Daisy 有新的頭（見上面「試用中的新頭」），Wander 有整個新模型，檔案在 `src/wander-new/`，骨架和原本的一樣，所以動作、表情和衣櫃都能用。
- 造型代碼（`WL1.` 開頭的一串字）就是一個造型，可以貼給別人。自己匯入的衣服不在裏面。

衣服（`src/wardrobe/`）是另一條：

- `outfits.js` 是全部服裝的清單。六套是用程式裁的，五套原本是照某一位角色做的。
- `tailor.js` 按穿的人的身材裁布，`paint.js` 畫花紋，`refit.js` 把別人的衣服改到合身。
- `closet.js` 負責穿上去，`pieces.js` 處理混搭，`resize.js` 處理放大縮小。
- `reach.js` 讓手不會陷進厚衣服：每位角色 `measures.js` 的 `reach` 裏，每套衣服一行數字（公分），依次是坐下時手抬高多少、蹲下時手抬高多少、做手勢時離胸口多遠、手臂往外張幾度、兩手分開多少。手陷進衣服就把數字調大，手浮在空中就調小。坐好以後手放在腿上時不看這裏的數字，由 `src/people/palms.js` 自己量。改完跑 `node tests/reach.mjs`。
- `under.js` 是打底的衣服，讓角色永遠不會沒穿。
- `sway.js` 讓裙擺、外套下擺和寬袖慢一拍跟上身體，走路時布會繞在小腿外面。新衣服和匯入的衣服自動就會，褲子不會擺；坐下、蹲下時布不動。
- `src/people/soak.js` 記住每個人濕到哪裏、身上有多少雪；`src/weathered.js` 看他們在浴缸、雪地還是火邊；`src/finish/soaked.js` 把濕和雪畫出來。新衣服和新頭髮自動就會，畫質最低時不畫。Lumo 也一樣，他的毛和鰓在 `soaked.js` 的 `fur`，邊緣的絨毛在 `src/lumo/fur.js`，毛往哪裏長在 `src/lumo/hairs.js`，滴水的尖毛在 `src/lumo/tufts.js`。
- `brought.js` 和 `open.js` 讓玩家匯入自己的衣服。
- `dye.js` 換衣服的顏色和花紋：先找出這件衣服原本是哪幾個顏色，再換成選的顏色，摺痕的深淺留着。`prints.js` 畫花紋，`paint-page.js` 是選單 > 衣服 > 顏色 這一頁，`own-prints.js` 把玩家自己的圖存在瀏覽器裏。

### 穿模：怎麼穩定地減少

衣服、手、頭髮互相穿過去，靠三件事壓住，不必看到一個修一個：

1. **原因先處理掉。** 被蓋住的那一層，畫的時候會往後退一點（`under`），所以不會透出來；`tailor.js` 裁的布，骨骼權重直接照底下的身體算；`src/people/guard.js` 沿着軀幹和雙腿量出「身體連衣服有多粗」，每一格畫面把手臂推到外面，長髮也避開手臂和大腿。每次換衣服會自動重新量，所以新衣服和上傳的模型都不必填數字。
2. **自動檢查。** `node tools/clipping.mjs lotus yukata think` 量一位角色、一套衣服、一個動作，單位是公釐。不寫名字就是全部，大約十五分鐘。結果分四種：`hand` 手、`arm` 前臂、`hair` 頭髮，各自陷進身體或衣服多深；`skin` 是皮膚透出衣服多少。
3. **不准變差。** 目前的數字記在 `tests/clipping.json`。`npm test` 挑幾個最容易穿的姿勢，每人每套衣服都量一次，比記錄深 8 公釐以上就算失敗。

加新衣服時：

- 盡量用 `tailor.js` 的 `shell`、`sleeve`、`trousers`、`skirt` 裁。它們按身材留空間，骨骼權重也算好了。自己畫的布，權重要跟底下的身體一樣，長裙左右兩邊各跟一條腿。
- 兩層布疊在一起時，裏面那層加 `under: 0.004`（公尺），貼身的襪褲用 `0.012`。數字越大，越退到後面。
- 站、坐、蹲、想事情（`think`）四種姿勢都看圖：`node tools/closet.cjs /tmp/看 lotus:新衣服 lotus:新衣服:sit lotus:新衣服:crouch lotus:新衣服:act=think,2,stand`。

加新動作時：

- 手的目標放在身體外面，不要放在身體裏再靠 `guard.js` 推出來。它最多推 25 公分，推得多，姿勢就不像原本的。
- 手靠近臉、膝蓋、另一隻手臂時，用最厚的外套（`coat`）和最寬的裙子（`gown`）試。
- 手要拿東西或牽手時，`guard.js` 不動手臂，所以要自己留空間。

量過、圖也看過、覺得可以，才把新數字記下來：`node tools/clipping.mjs all 新衣服 all --save`。`--save` 會蓋掉舊記錄，不要用它來讓失敗的測試變綠。

### 身體和東西的接觸：怎麼檢查

頭進了燈罩、躺着沒靠到枕頭、手沒碰到書，這些不用等人看到。`node tools/contact.mjs` 讓每個人在全屋站、坐、躺、拿東西，量的是畫出來的形狀，不是走路時擋人的方塊。結果按原因分：

- `stairs`：雙腳在同一級，兩條腿卻都彎着。這一種必須是零。
- `stand`：站着時身體有一部分在東西裏。`none` 是那樣東西沒有擋人的形狀，`wide` 是身體比走路用的方塊寬，`low` 是矮得可以踩上去的東西。
- `seats`：`head` 是後腦離後面的東西多少公分，`in` 是身體陷進家具多深。
- `hold`：`gap` 是手離拿着的東西多少公分，`in` 是手陷進去多深，`cuff` 是袖口陷進去多深（布是軟的，所以分開算）。

只看一個人、一種：`node tools/contact.mjs lotus seats`。它會列出最嚴重的地方和位置。目前的數字記在 `tests/contact.json`，變差了 `npm test` 就失敗。加了新座位或新佈置，圖也看過、覺得可以，才用 `--save` 記下來，不要用它來讓失敗的測試變綠。

它看不到：換姿勢的中間、兩個人互相碰到、飄動的頭髮和布、佈置裏 `props()` 加的小東西。

## 姿勢、動作和日常

- `src/pose/presets.js` 是現成的姿勢 `POSES` 和動作 `MOTIONS`。它們寫得像指示，例如「右手放到胸前」，所以高矮不同的角色都能用。檔案開頭列出所有指示。
- `src/pose/person.js` 規定關節能轉多少，`library.js` 把玩家做的存在瀏覽器裏。
- `src/life/acts.js` 是揮手、伸懶腰這些小動作。一隻手一次只聽一個動作：先是牽着的，再來是自製動作，最後才是小動作，`acts.owner(邊)` 會告訴你現在是誰。
- 站着的揮手、說話、想事情和伸懶腰是真人錄下來的，每個人的在 `src/<誰>/gestures.js`，由 `src/people/gesture.js` 播放。坐着、手被牽着，或衣服讓手舉不高時，改用 `acts.js` 算出來的版本。左右對調的機會是 `acts.js` 的 `FLIP`，說話每一段中間停多久是 `PAUSE`。`gestures.js` 是產生出來的，不要手改：`node tools/gestures.mjs <誰> <資料夾>`。
- `src/live/grip.js` 讓手指握住東西。沒有人手擺過這些手勢：每根手指慢慢彎，碰到就停，所以手大手小都合用。想加新東西：在 `acts.js` 的 `PROPS` 畫出來，再在 `grip.js` 的 `FAR` 寫它的簡單形狀。握筆的手勢是 `WRITE`。
- 摸 Lumo：`src/life/petting.js` 管前後（他過來或你蹲下、鏡頭、怎麼結束；手指不會讓你走開），`src/life/stroke.js` 管手怎麼貼着他走，`src/life/palm.js` 是手掌、手肘和手指怎麼貼平（抱他時也用），`src/lumo/hide.js` 是他簡化過的皮膚，`src/lumo/coat.js` 是毛被壓下再彈起來，`src/lumo/petted.js` 是他的反應。想改他喜歡被摸哪裏，改 `petted.js` 的 `LIKES`。
- 抱 Lumo：`src/life/hold.js`。他貼着胸口的位置、怎麼躺、兩隻手按在哪裏，都是這個檔案最上面的數字。
- 新角色要有手指，就在自己的 `measures.js` 加 `hand`：15 個關節和 5 個指尖離手腕多遠（公尺，左手）。沒有也可以，手會保持原樣。
- 每位角色 `person.js` 的 `habits` 是習慣，0 是從不，100 是常常。每一項的意思在 `src/life/habits.js`。
- 你玩別的角色時，Wander 會自己回房間：在書桌畫圖、在懶骨頭看書、上床睡覺。想改 Wander 在哪個位子做什麼，改 `src/bedroom/maps.js` 裏 `seats` 的 `does`，數字越大越常做。多常回去，是 `src/wander/person.js` 裏 `habits` 的 `room`。
- `src/desk/` 是桌面上的 Daisy 和 Lotus，只有 Windows 程式有，兩位可以同時在。`mind.js` 決定她做什麼，`pet.js` 畫她，`send.js` 是選單裏的開關；要多一位，在 `send.js` 的 `ROWS` 加一行，穿裙子的在 `person.js` 寫 `skirt: true`，就會跪坐。真正的視窗在 `apps/windows/Pet.cs`。
- `src/life/life.js` 按習慣加上一點運氣，決定誰現在去做什麼。`nav.js` 找路。站着的人要走開時，先轉身再慢慢起步；轉彎多快、多久走到平常的速度、轉角放慢多少，數字在 `life.js` 的 `TURNS`、`AROUND`、`SETS`、`BEND`。
- `src/life/attention.js` 決定誰看誰、看多久、什麼時候移開視線：有人說話就看說話的人，有人走近或坐下會注意到一次，坐着時偶爾看看你或彼此。想改看多久、隔多久，數字都在檔案開頭。看多遠、看多側面在 `life.js` 的 `SPOKEN`、`CLOSE`、`SIDE`；頭和上半身轉多少在 `src/people/look.js`，身體轉彎時頭會留在看着的人那邊。
- `src/life/notice.js` 決定誰注意到發生了什麼事，回應有多大：沒注意到、看一眼、揮手或點頭、起身過來。一次最多一位起身。現在只有一種事情，就是你走進來。看幾秒、隔多久才算「又見面」、手上有事時還剩多少注意力，數字都在檔案開頭。
- `src/life/answers.js` 是注意到之後做什麼：把書合起來放在身旁（`laid.js` 找放的地方，手的動作是 `acts.js` 的 `lay`），或拿着杯子走過來，陪你一下；你坐下，就坐到你旁邊；你走開，再回去原來的位子接着做。停在離你多近、陪你多久、隔多久看你一次，也都在檔案開頭。誰比較常起身，看 `person.js` 裏 `habits` 的 `greet`。

- `src/life/hands.js` 是牽手。牽着的是兩個人，跟你看哪裏、坐着還是躺着沒有關係：站着怎麼轉身，對方都不動，手拉直了（`LOOSE`）才跟過來。第一人稱走路時，對方走在前面半步（`AHEAD`），手會抬到看得見的地方（`SHOW`）。走和跑時，只要兩個人的距離沒有超過 `REACH` 就不放手；快拉直時你會慢一點，等對方跟上。改完跑 `node tests/together.mjs` 和 `node tests/hands.mjs`。

這裏沒有接 AI，都是簡單的規則。

### 加一樣可以用的東西

`src/things/` 裏每樣東西一個檔案。最短的是冰箱：

```js
export default ({ fridge }) => {
  const { box: b } = fridge, near = ({ body, rest }) => !rest.seat && fridge.inReach(body) ? [{ it: 'fridge', at: [(b[0] + b[3]) / 2, 1, b[5]] }] : [];      // 現在用得到嗎
  return { id: 'fridge', icon: 'fridge', near, text: () => fridge.open ? '關上冰箱' : '打開冰箱', use: () => fridge.toggle(), hand: () => fridge.hand, stay: 0.5, sound: () => 'seal', spots: who => near(who).map(({ it }) => ({ id: 'fridge', it, box: b })) };
};
```

`near` 說手碰得到什麼、在哪裏（`at`），F 鍵靠它知道你面向哪一樣。括號裏的 `body` 和 `rest` 是正在用的那個人，不一定是你，這樣以後大家也能用。`text` 是按鈕上的字，`use` 是按了之後做什麼，`spots` 是滑鼠可以點的範圍，`hand` 是手碰哪裏，`stay` 是手跟着門停幾秒，`sound` 是碰到時的聲音。寫好後在 `src/things/all.js` 加一行，F 鍵、右下角的按鈕和滑鼠就都有了。

想要手先伸過去，再加兩行：`hand` 是手碰哪一點（世界座標，也可以給幾點，一點接一點），`sound` 是碰到時的聲音，名字在 `src/hearing/recorded.js`。`use` 會等手碰到才跑。走開或馬上用別的東西，會立刻做完。伸手的動作本身是 `src/life/acts.js` 的 `reach`，換成別的動作不用改任何一樣東西。`reset` 是「全部放回原位」時要做的事。

**只屬於一個佈置的小東西**不用新檔案，直接寫在那個佈置的 `props()` 裏，畫完就說它能做什麼。例如一本可以翻開的書：

```js
const { box, mat, part, use } = kit, at = [2.4, 0.76, 9.5];
const cover = part(...at, () => box(...at, 0.2, 0.01, 0.28, mat(0x6b3a3a)));          // part：會動的一塊，at 是它轉動的中心
use({ id: 'my-book', icon: 'book', zh: n => n ? '合上書' : '打開書', at, steps: 2, long: 0.8, sound: () => 'page',
  run: (t, n) => { const k = Math.min(1, t / 0.8); cover.rotation.z = 2.8 * (n === 1 ? k : 1 - k); } });          // t：碰到之後幾秒，n：第幾次
```

`steps` 是用幾次才回到最初，做到第幾步會記在瀏覽器。手要一直跟着的話，加 `hand: (t, n) => [x, y, z]` 和 `stay`（跟幾秒）；拿在手裏的加 `grip`（手指合多少）和 `palm`（掌心向上還是向下）。所有欄位寫在 `src/things/little.js` 開頭。寫好後跑 `node tests/little.mjs --all`，它讓每個角色站在四周用一次，列出手離東西幾厘米。

**可以拿走的東西**在 `src/carry/`。想多一本書：在 `carry.js` 的 `BOOKS` 加一行，寫放在哪裏、多大、什麼顏色。廚房裏的杯子或水果想拿得走，在 `src/kitchen/kitchen.js` 用 `loose(…)` 包住它。兩樣都不用重算燈光。每一種怎樣拿在手上在 `KINDS`；可以放多高、多遠在 `tops.js` 開頭的 `可以改`。改完跑 `node tests/carry.mjs --all`。

遊戲室的東西要用全身，所以寫在 `src/game/` 自己的檔案：撞球 `pool.js`、飛鏢 `darts.js`、機台、彈珠台和夾娃娃機 `machines.js`。每個檔案開頭的 `可以改` 是每一步在第幾秒，撞球還有球速和慢下來多快。改完跑 `node tests/arcade.mjs --all`。

| 想改什麼 | 在哪裏 | 改什麼 |
| --- | --- | --- |
| 倒茶多久、壺傾斜多少 | `src/room/pour.js` | `LONG`、`TIP`、`HIGH` |
| 棋怎樣走 | `src/room/study.js` | `MOVES` |
| 蛋糕切幾塊、小碟放哪裏 | `src/meta/cake.js` | `COUNT`、`PLATE` |
| 望遠鏡看多久、看到什麼 | `src/meta/telescope.js` | `LONG`、`NIGHT`、`hills` |
| 筆記本畫了什麼 | `src/bedroom/notebook.js` | `SKETCH`、`PAGES` |

## 選單和文字

`src/menu.js` 是唯一的選單。最下面是六個部分（常用、動作、衣服、外形、房子、設定），上面是這個部分的頁。

**功能只說自己是什麼，放在哪裏只寫在 `src/places.js`。** 想搬東西、改順序，只改那一個檔案。加一樣東西要兩步：

```js
// 1. 在你自己的檔案裏：is 是它的名字，get 說現在的值，set 說改了之後做什麼
menu.add({ is: 'my-switch', kind: 'switch', zh: '我的開關', get: () => on, set: v => { on = v; } });

// 2. 在 src/places.js，把 'my-switch' 放進某一頁
picture: ['畫面', 'bright', 'my-switch', …],
```

`kind` 有哪些，寫在 `src/menu.js` 開頭。放哪一頁、什麼時候要先問，寫在 `AGENTS.md` 的 "Something new in the interface"。忘了寫位置，網頁會停下來告訴你。

- 會越來越多的東西（歌、房間、衣服）用 `list` 或 `pictures`，不要用並排的 `pick`，並排最多四個。
- 別人可能會用別的說法找它，就寫進 `src/words/also.js`。
- 寫好後跑 `node tests/interface.mjs`，再跑 `node tools/interface.cjs 資料夾`：它在六種畫面打開每一頁，列出太小、切掉、疊住、要按太多下的地方，也把圖存進資料夾。

**文字直接用繁體中文寫在程式裏**，那句中文同時是翻譯的鑰匙。英文在 `src/words/en.js`，左邊中文，右邊英文：

```js
'選單': 'Menu',
```

所以改中文時，兩邊要改成一樣的字，不然英文版會找不到翻譯。`node tests/words.mjs` 會列出漏掉的。

## 畫質和聲音

- `src/quality.js` 的 `preset` 是省電、平衡、高這幾種模式各用什麼設定（省電在手機上每秒 30 格，在電腦上最多 60 格）。「自動」時，走動或轉視角跟不上就先降一點清晰度，站定後變回最清楚：`createEase` 上面的 `LATE` 是多慢才算慢，`REST` 是站定幾秒才變清楚，`WALK` 是看幾格才決定。`src/detail.js` 決定遠處省掉什麼。
- 玩到一半不會突然卡一下，靠這幾樣，`node tools/smooth.cjs` 會檢查：
  - 換細緻程度要做幾十個新的顯示程式，手機上一個就要零點幾秒。`src/ready.js` 的 `prepare()` 先在背後一個一個準備，全部好了角色才換。
  - 「自動」會記住這部裝置跑得順的那一級，記 `DAYS` 天，下次打開就從那裏開始。想重新試，先選別的模式，再選回「自動」。手機和平板最多每秒 `FINGER` 格。兩個數字都在 `src/quality.js` 最上面。
  - `src/steady.js` 走動時變柔、站定變清楚，都不重做畫布，只用其中一角，再放大到整個畫面。
  - `src/face/seen.js`：Wander 的臉沒有人看見就不畫，遠的時候畫小張。`SHARES` 是可以畫成哪幾種大小。
- 測速：選單 > 設定 > 一般 > 其他 > 測速。它自己走一圈，再在同一個地方輪流少畫一樣，最後給一頁數字，看得出是人、屋子、解析度還是網頁本身最花時間。走哪裏、量多久，在 `src/speedtest.js` 最上面改。
- `src/unseen.js` 不畫看不到的角色（在畫面外，或整個人被一面牆擋住），他們照樣在過日子。覺得有人不該消失，就把 `ROUND`（骨頭外多留幾公尺）加大。每個角色要不要畫，都問同一個檔案裏的 `inSight()`，只看鏡頭看不看得到，不看你在哪個房間。
- 先畫牆、最後畫戶外，被牆擋住的樹就不花時間：`src/draw.js` 的 `BIG` 和 `src/forest.js` 的 `LATE`。
- `src/sound.js` 管所有的聲音，零件在 `src/hearing/`。`usual` 是第一次來的音量。
- 聲音會從門口繞過來，轉彎越多越悶，隔牆只剩一點低音。門口是程式從牆壁自己找的，所以在 `src/layout.js` 搬牆或開門，不用改聲音。
- 每種房間有自己的回音：廚房和浴室響一點，書房和臥室悶一點。畫質在最省的時候沒有回音。
- 加一首歌：檔案放進 `sounds/music`，在 `src/hearing/music.js` 的 `SONGS` 加一行，名字翻成英文寫進 `src/words/en.js`，來源寫進 `sounds/credits.txt`。
- 玩家自己的歌：選單 > 房子 > 音樂 的「加入自己的歌」，程式在 `src/hearing/own-songs.js`。檔案存在那個瀏覽器裏，不會傳出去，所以網站、APK 和 EXE 各存各的。加進來時會量一次，調到和木屋的唱片一樣大聲：可以改 `AIM`。自己的歌只和自己的歌輪流放。
- 玩家自己的書：客廳茶几上的書（`src/things/book.js`），程式在 `src/reading/`。書存在那個瀏覽器裏，不會傳出去。一開始就在的「古文小集」是 `src/reading/trial.json`，照樣加一篇就多一章；只放沒有版權的文字。頁面的樣子在 `index.html` 的「Your own books」。改了之後跑 `node tools/reading.cjs 資料夾`，它會在電腦和手機大小的畫面翻一遍，留下圖片。
- 加一種小聲音：檔案放進 `sounds/small`，在 `src/hearing/recorded.js` 加一行，之後任何地方都可以用 `sound.at('名字', [x, y, z])`。
- 加一種踩雪聲：檔案放進 `sounds/small`，在 `src/hearing/steps.js` 的 `SNOWS` 加一行。角色走路一秒三步，所以每一塊要短，開頭要輕，不要有尖的高音。`node tools/sound.cjs` 會量，太尖、太大聲或一開始就很響都會報錯。
- 新聲音會不會刺耳，不用等人聽：`node tools/ear.mjs 名字` 會說它比踩一步大聲幾倍、有多尖、`level` 該寫多少。太大聲或太尖，`node tests/harsh.mjs`（算出來的）和 `node tools/sound.cjs`（錄音）會報錯。`of` 是它跟着哪一條音量：`water`、`flame`、`ball`，不寫就是小聲音。
- 某個動作要有聲音：在 `src/hearing/doings.js` 的 `CUES` 加一行，寫開始後第幾秒。

## 想改什麼，開哪個檔

「烘焙」一欄是「要」的，改完跑 `npm run bake`。

| 想改 | 開這個檔 | 找這個 | 烘焙 |
|---|---|---|---|
| 走路、跑步速度 | `src/moves.js` | `SPEED` | |
| 跳多高 | `src/moves.js` | `JUMP`，往上的速度；`FALL`，往下拉的力；`HOLD`，按住時往下拉的力，越小跳得越高 | |
| 對話泡泡留多久 | `src/talk/bubbles.js` | `STAYS`、`EACH`、`MOST` | |
| 一開始的對話前綴 | 各角色的 `person.js` | `says` | |
| 天空和霧的顏色 | `src/forest.js` | `DUSK` | |
| 整體曝光 | `src/main.js` | `toneMappingExposure` | |
| 家具位置、大小 | `src/layout.js` | `furniture`，座位在 `seats` | 要 |
| 公用空間的燈 | `src/layout.js` | `lamps` 的 `p` | 要 |
| 壁爐的亮度 | `src/layout.js` | `fire` 的 `p` | 要 |
| 燈光的顏色 | `src/light.js` | `LAMP` | 要 |
| 哪些燈一起開關 | `src/layout.js` | `switches`，和燈的 `s` | 要 |
| 關燈後有多暗 | `src/lamps/mix.js` | `EYES`、`LEAST` | 要 |
| 亮部、暗部的顏色，分層多明顯 | `src/painted.js` | `LOOK`（`soft` 柔光，`brush` 油畫筆觸） | |
| 油畫的筆觸多長、多寬、多亂 | `src/brush.js` | `BRUSH` | |
| 早上、白天、黃昏、晚上的顏色 | `src/sky/times.js` | `TIMES` | |
| 滿天星多亮、銀河多亮、隔多久一顆流星、哪個季節看到哪一片星空 | `src/sky/stars.js` | `BRIGHT`、`MILKY`、`EVERY`、`HOUR` | |
| 看星星的木台在哪裏、多高 | `src/outdoors/map.js` | `PLACES.sky`、`SKYBED` | |
| 雪有多大、霧有多濃、風有多響 | `src/sky/times.js` | `WEATHERS` | |
| 跟著時鐘時，幾點是什麼時間 | `src/sky/times.js` | `HOURS` | |
| 太陽從哪裏照進來 | `src/sky/sun.js` | `SUNS` | 要 |
| 小溪和瀑布多大聲、傳多遠、遠近差多少 | `src/outdoors/hear.js` | `LOUD`、`NEAR`、`STEEP` | |
| 雪地提燈的影子多柔、燈框的影子、雪的顆粒、人身上多暖 | `src/outdoors/lanterns.js` | `FLAME`、`BARS`、`RELIEF`、`PEOPLE` | 只在電腦上可以選；沒有開時不會放進任何繪圖程式（`src/outdoors/choice.js` 的 `lanterns`） |
| 屋外影子的邊緣多柔、葉縫的光點多大 | `src/outdoors/shade.js` | `SOFT`、`SPOT`、`LET` | |
| 浴缸放水、放掉要幾秒 | `src/bath/water.js` | `FILL` 和 `DRAIN` | |
| 馬桶沖水幾秒 | `src/bath/toilets.js` | `FLUSH` 和 `REFILL` | |
| 沒人的水龍頭多久自己關 | `src/bath/taps.js` | `FORGOT` | |
| 一爐柴燒幾分鐘、剩炭時多亮 | `src/hearth/hearth.js` | `BURN`、`LOG`、`EMBERS` | |
| 火焰的大小和位置 | `src/draw.js` | `drawFire` 裏的清單 | |
| 廚房的門和抽屜開關要幾秒 | `src/kitchen/opening.js` | `OPEN`、`SHUT` | |
| 門開多大、抽屜拉出多長 | `src/kitchen/cupboards.js` | `SWING`、`OUT`、`DOWN` | 要 |
| 櫃子和抽屜裏放什麼 | `src/kitchen/cupboards.js` | `INSIDE`、`UPPER` | 要 |
| 水壺幾秒燒滾、多久響一次 | `src/kitchen/stove.js` | `BOIL`、`WHISTLE` | |
| 窗簾掛在哪裏、多寬多長、拉開時剩多寬 | `src/layout.js` 的 `curtains`，或那個佈置的檔案 | `x`、`y`、`open` | 要 |
| 窗簾的摺子多寬多深、什麼顏色 | `src/curtains/cloth.js` | `FOLD`、`DEEP`、`COLOURS` | 要 |
| 手伸過去多快 | `src/things/touch.js` | `TOUCH`、`NEXT`、`STAY`、`LEAN`、`MOST` | |
| 開關、水龍頭、門和抽屜、翻書、沖水、火柴這些錄音多大聲、多悶 | `src/hearing/recorded.js` | `level`、`top` | |
| 玩雪時底下的悶響多大聲、多悶 | `src/small-sounds.js` | `level`、`top` | |
| 捏雪、推雪球、砸到的聲音（用選中的踩雪聲） | `src/hearing/steps.js` | `HANDS` | |
| 腳步聲：踩雪的種類、多大聲、多悶 | `src/hearing/steps.js` | `SNOWS`、`FLOORS`、`level`、`tone` | |
| 聲音傳多遠、轉彎多悶、牆漏多少 | `src/hearing/ways.js` | `REACH`、`BEND`、`LEAK`、`SHUT` | |
| 很多聲音同時很響時，從多大聲開始壓（不會破音） | `src/hearing/limit.js` | `TOP` | |
| 房間的回音 | `src/hearing/ways.js` | `ECHOES` | |
| 唱片的清單，背景音樂隔多久、多小聲 | `src/hearing/music.js` | `SONGS`、`REST`、`FAINT` | |
| 唱片機的位置 | `src/layout.js` | `furniture` 裏的 `record` | 要 |
| 門邊開關的位置 | `src/layout.js` | `switches` 的 `plates`、`roomPlates` | 要 |
| 馬桶、洗手盆的樣子 | `src/bath/toilet.js`、`basin.js` | 各圈輪廓的數字 | 要 |
| 浴缸水的顏色 | `src/bath/water.js` | `vec3(0.11, 0.42, 0.90)` | |
| 浴缸的位置和大小 | `src/layout.js` | `furniture` 裏的 `tub`，還有 `tub:` 的座位 | 要 |
| 兩種材料貼在一起時誰在上面 | `tools/layers.mjs` | `RANK` | 跑 `node tools/layers.mjs` |
| 吊燈多靠近視線才收起來 | `src/veil.js` | `REACH` | |
| 木頭、布料的顏色，聖誕 | `src/colours.js` | `C` | |
| 木頭的顏色，平時 | `src/festive/everyday.js` | `WOOD`、`KITCHEN` 右邊的顏色 | |
| 沙發的布料和靠枕，平時 | `src/festive/everyday.js` | `VELVET`、`LEATHER`、`READING`、`BLUE` | |
| 書房的高書櫃，平時 | `src/festive/everyday.js` | `CASES` | 要 |
| 釘扣沙發的形狀 | `src/festive/everyday-shapes.js` | `arm`、`top`、`at` | 要 |
| 波斯地毯的花紋 | `src/paint.js` | `persian` | |
| 木紋、石紋 | `src/paint.js` | | |
| 地板和桌子的實拍木紋 | `src/materials.js` | `PHOTO`，拿掉一項就變回畫的 | |
| 雪球多大、滾多快長大、抱得動多大的 | `src/snow/balls.js` | `SMALL`、`GROWS`、`BIG`、`LIFT`、`TOSS` | |
| 雪人裝扮的順序和顏色 | `src/snow/balls.js`、`src/snow/look.js` | `DRESS`；`COAL`、`CARROT`、`STICK`、`SCARF` | |
| 捏、抱、放、疊、丟各要幾秒，推雪球走多快 | `src/snow/snow.js` | `LONG`、`PUSH` | |
| 雪球滾過的溝 | `src/snow/trail.js` | `DARK` 是深淺，`LONG` 是最多留多長 | |
| 在哪裏可以堆雪、最高堆多高 | `src/snow/field.js` | `PLACE` | 只改 x、z，存過的雪屋會跟着移；改了大小，存過的就不見了 |
| 一鏟堆多高、坡多陡、挖多大、屋頂留多厚 | `src/snow/field.js` | `RISE`、`SLOPE`、`BITE`、`PALM`、`ROOF` | `ROOF` 小過 0.25 牆會破洞 |
| 堆、拍、挖各要幾秒，鏟子一開始在哪裏 | `src/snow/shovel.js` | `WAYS`、`HOME` | |
| 堆起來的雪多亮、雪屋裏多暗 | `src/snow/hills.js` | `BRIGHT`、`INSIDE` | |
| 雪屋裏的火多亮、光穿過多厚的雪 | `src/snow/campfire.js` | `GLOW`、`THROUGH`、`SHINE`、`TALL` | |
| 雪地上的腳印 | `src/tracks.js` | `DEEP` 是深淺，`FILL` 是要下多久的雪才蓋住，`MOST` 是最多留幾個 | |
| 切片多厚、刀多重 | `src/cutting/cut.js` | `FEEL` | |
| 手指要拉多長才切一刀，來回推最多多快 | `src/cutting/hand.js` | `WAY`、`SIDE`、`MOST`、`BACK` | |
| 切菜時往下看多少、鏡頭移過去多久、多轉向砧板或籃子 | `src/cutting/work.js` 和 `view.js` | `DOWN`、`WIDE`、`NARROW`；`view.js` 的 `OVER` | `NARROW` 只管直拿的手機 |
| 煮湯時站在哪裏、往下看多少、掀鍋蓋和放菜要幾秒 | `src/cooking/cook.js` | `STAND`、`DOWN`、`GRAB`、`CARRY` | |
| 菜籃放在哪裏 | `src/cutting/cutting.js` | `BASKET` | 移了要用 `tools/cutting.cjs` 再量一次，左手要伸得進籃子 |
| 拿菜、拿刀要幾秒，站在哪裏 | `src/cutting/cutting.js` | `GRAB`、`CARRY`、`PICK`、`COME`、`STAND` | 改了站的位置，要用 `tools/cutting.cjs` 再量一次手 |
| 一直切時聲音變小多少 | `src/cutting/heard.js` | `QUIETER`、`LESS`、`REST` | |
| 房間的預設佈置 | 該房間的 `styles.js` | 把想要的移到清單第一個 | |
| 某種佈置的內容 | 例如 `src/room/study.js` | `build`、`props` | 動了 `build` 或燈就要 |
| 房間名稱 | `src/layout.js` | `rooms` 的 `zh`、`en` | |
| 第一次來時是平時還是聖誕 | `src/festive/styles.js` | 最後的 `'christmas'` | |
| Wander、Daisy 平常坐哪裏 | 角色資料夾的 `person.js` | `place` | |
| Lotus、Metachan 在房間裏的位置 | 該佈置檔 | `lotus` 或 `metachan` | |
| 走路的樣子，所有人 | `src/people/motion.js` | | |
| 表情的誇張程度（所有人） | `src/face/face.js` | `FEELINGS`，頭的動作在 `HEADS` | |
| Lotus、Daisy、Metachan 各自動得多大 | `src/face/parts.js` | `MUCH`，1 和 Wander 一樣 | |
| 表情變得多快、晃多少、誰先誰後 | `src/face/face.js` | `HOW` | |
| 眉眼透出瀏海有多清楚 | `src/face/through.js` | `CLEAR`，0 是不透出來 | |
| 頭髮在臉上的影子 | `src/face/fringe.js` | `COLOUR` 是深淺和顏色，`DOWN` 是多長，`ASIDE` 是往旁邊多少 | |
| 走路的樣子，一位 | `lotus.js`、`daisy.js`、`metachan.js`；Wander 用 `src/people/motion.js` 的預設 | `MANNER` | |
| 誰常做什麼 | 角色資料夾的 `person.js` | `habits` | |
| 頭髮多軟，所有人 | `src/people/springs.js` | `PACE`、`GIVE`、`AFTER`、`NEAR` | `PACE` 越小，跑步時越往後飄；`AFTER` 越長，停下後頭髮越慢回來 |
| 裙擺和寬袖擺多少 | `src/wardrobe/sway.js` | `SPRING`、`SLOW`、`AIR`、`MOST`、`TURN`、`SLEEVE` | `SPRING` 越小越慢跟上；`SLOW` 越大越快停；不必替每套衣服設定 |
| 布離小腿多遠 | `src/wardrobe/sway.js` | `LEG` | 腿還是穿出裙子就調大一點 |
| 多久會濕、會乾、會積雪 | `src/people/soak.js` | `DRY`、`FIRE`、`GATHER`、`MELT`、`DRIP` | 都是秒數，`FIRE` 是火邊快幾倍，`DRIP` 是化掉的雪讓人多濕 |
| 羊毛、棉、絲、皮革、金屬各自的樣子 | `src/finish/finish.js` | `CLOTHS`，皮膚是 `SKINS`，頭髮是 `HAIRS` | 每一行開頭的說明寫了各個數字是什麼 |
| 濕了多深多亮、雪的顏色 | `src/finish/soaked.js` | `DARK`、`HAIR`、`GLOSS`、`SNOW` | `DARK` 和 `HAIR` 越小越深 |
| Lumo 的濕毛 | `src/finish/soaked.js`、`src/lumo/fur.js`、`src/lumo/gills.js` | `FUR`、`GAP`、`SLEEK`、`CLUMP`、`WET` | `FUR` 是濕毛的顏色，`GAP` 是毛束之間多深，`SLEEK` 是濕了剩多長，`CLUMP` 是毛束多寬，`WET` 是濕鰓垂多低 |
| Lumo 濕了的尖毛、背上的雪多厚 | `src/lumo/tufts.js`、`src/finish/soaked.js` | `LONG`、`WIDE`、`APART`、`THICK` | 單位是公尺：尖毛多長、多寬、隔多遠，雪多厚 |
| 濕頭髮、濕衣服多重 | `src/people/springs.js`、`src/wardrobe/sway.js` | `WET`、`HEAVY` | 越大擺得越少 |
| 一束頭髮分成幾節 | `src/people/strands.js` | `PARTS` | 載入時自動分，新頭髮不必設定 |
| 某位的頭髮多軟 | `wander.js`、`lotus.js`、`daisy.js`、`metachan.js` | `stiff` 是彈回來的力，`drag` 是多快停下，`limit` 是最多擺多遠 | 改完跑 `clipping` 和 `strands` |
| Lumo 愛去的地方 | `src/lumo/mind.js` | `SPOTS` | |
| Lumo 的毛多長、多粗，描邊多寬 | `src/lumo/fur.js` | `LONG`、`HAIR`、`LINE` | |
| Lumo 的鰓多軟、彎多少 | `src/lumo/gills.js` | `SPRING`、`AIR`、`MOST` | |
| Lumo 飛和走的速度 | `src/lumo/fly.js` | `PACE`，每秒幾公尺 | |
| 當 Lumo 時在地上按一下跳多高、多快落地 | `src/lumo/fly.js` | `HOP` | 改完跑 `fly` |
| 水深過多少就不濺水花、身邊的水紋多大多密 | `src/outdoors/splash.js` | `KNEE`、`WAIST`、`EVERY` | 改完跑 `splash` |
| 雪和地面在藍天和燈光之間多不容易發紫 | `src/painted.js` | `LEAN` | 改完跑 `lamplight` |
| Lumo 起步多慢、放手後滑多遠 | `src/lumo/fly.js` | `FEEL`，數字越小越飄 | |
| 離 Lumo 多近能摸、摸時鏡頭多遠、按 3 後摸幾下 | `src/life/petting.js` | `NEAR`、`ZOOM`、`STROKES` | |
| 抱 Lumo 時他在胸前哪裏、頭抬多高、手按在哪裏 | `src/life/hold.js` | `AT`、`TURN`、`SAT`、`LAP`、`HANDS` | 改完跑 `hands` |
| 蹲在 Lumo 旁邊離多遠 | `src/life/petting.js` | `BESIDE`、`PAST` | 改完跑 `stroke` |
| 多慢算慢慢摸、摸多久他才放鬆 | `src/lumo/petted.js` | `SLOW`、`QUICK`、`CALM` | |
| Lumo 喜歡被摸哪裏 | `src/lumo/petted.js` | `LIKES` | |
| 原本的按鍵 | `src/keys.js` | `USUAL`，每個動作一行，每個鍵只能出現一次 | |
| 手把的按鈕 | `src/keys.js` | `PADS` | 改完跑 `gamepad` |
| 手把搖桿多靈敏、轉多快 | `src/gamepad.js` | `DEAD`、`LOOK`、`ZOOM` | |
| 捏角色滑桿的範圍 | `src/maker/look.js` | `CM`、`SHARES`、`HAIR_FIT`、`FACE_FIT` | |
| 可選的膚色、髮色 | `src/maker/look.js` | `SKINS`、`DYES` | |
| 手陷進衣服，或浮在衣服上面 | 角色資料夾的 `measures.js` | `reach` 裏那套衣服的一行數字 | |
| 手臂、長髮避開衣服的方式 | `src/people/guard.js` | `ROUNDS`、`POINTS` | 先看「穿模」一節 |
| 衣服的顏色和剪裁 | `src/wardrobe/outfits.js` | 那套衣服的函式，例如 `knit` | |
| 可選的衣服顏色 | `src/wardrobe/paint-page.js` | `CLOTHS` | 名字要在 `src/words/en.js` 加英文 |
| 衣服的花紋 | `src/wardrobe/prints.js` | `PRINTS`，一行一種，`size` 是花紋多大（公尺） | 名字要在 `src/words/en.js` 加英文 |
| 加一個姿勢或動作 | `src/pose/presets.js` | `POSES`、`MOTIONS` | |
| 桌面上的角色走多快、每件事做多久、多久畫一張 | `src/desk/mind.js` | `PACE`、`STAY`、`SMALL`、`WAIT` | |
| 手機上的角色（試用中）探頭歪多少、露出多少、出來站多久 | `src/desk/peek.js` | `LEAN`、`SHOWN`、`HIGH`、`STAYS`、`EVERY` | |
| 桌面上的角色多大 | `apps/windows/Pet.cs` | `Metre` | 要重新做 EXE |
| 你走進來時，他們多容易抬頭或起身 | `src/life/notice.js` | `SIZES`、`TAKEN`、`KINDS` | 改完跑 `node tests/notice.mjs` |
| 走過來的人停多近、陪你多久 | `src/life/answers.js` | `NEXT`、`STAYS`、`SITS` | |
| 他們跟你打招呼時點頭多深、多慢 | `src/life/answers.js` | `HELLO`、`SETTLE` | 改完跑 `node tests/notice.mjs` |
| 陪你站時多常看你、身體轉開多少 | `src/life/answers.js` | `NOW`、`HALF`、`FOLLOW` | 改完跑 `node tests/notice.mjs` |
| 走路和站着轉身多快、起步多慢 | `src/life/life.js` | `TURNS`、`FACES`、`AROUND`、`SETS`、`BEND` | 改完跑 `node tests/life.mjs` |
| 起步時身體會不會往下沉 | `src/people/motion.js` | `SETS` | 改完跑 `node tests/steps.mjs` |
| 停下和原地轉身時，一步要多久、腳抬多高 | `src/people/motion.js` | `PLACE`、`REST`、`RISE`、`PASS` | 改完跑 `node tests/steps.mjs` |
| 放書、拿書、喝一口要幾秒 | `src/life/acts.js` | `SHUT`、`OVER`、`REACH`、`SIP` | 改完跑 `node tests/notice.mjs` |
| 喝東西時手怎樣握着杯子 | `src/life/acts.js` | `ROLLS`、`BENDS`、`LEANS` | 改完跑 `node tests/grip.mjs` |
| 加一個小動作 | `src/life/acts.js` | `ACTS` | |
| 手勢多常左右對調、說話停多久 | `src/life/acts.js` | `FLIP`、`PAUSE` | |
| 手掌慢多少跟上、說話時掌心轉多少 | `src/people/gesture.js` | `LAG`、`BEND`、`ROLL` | |
| 空手時每根手指彎幾度 | `src/live/grip.js` | `HANG` 垂着、`OPENED` 舉着、`WIDE` 拇指 | |
| 摸下巴時手肘和手掌的位置 | `src/people/gesture.js` | `OUT`、`TILT` | 改完跑 `node tests/gestures.mjs` |
| 選單的部分、頁和順序 | `src/places.js` | `PARTS`、`BEHIND` | |
| 打字找得到的別名 | `src/words/also.js` | | |
| 常用頁一開始的四個動作 | `src/pose/figures.js` | `USUAL` | |
| 右上角「視角」裏的清單 | `src/main.js` | `createViews` | |
| 「手勢」「坐和躺」有哪些小人 | `src/pose/figures.js` | `PAGES` | |
| 按鈕和文字的英文 | `src/words/en.js` | | |
| 操作說明 | `src/guide.js` | `FIRST`、`GROUPS` | |
| 多遠可以點到東西 | `src/reach.js` | `REACH` | |
| 電視、冰箱、馬桶、壁爐這些東西的按鈕寫什麼 | `src/things/` 裏那樣東西 | `text` | |
| 提示的字留多久 | `src/prompts.js` | `NAMED` | |
| 按鈕顏色、字型、版面 | `index.html` | 開頭的 `:root` 和 `<style>` | |
| 第一次來的音量 | `src/sound.js` | `usual` | |
| 換模型、貼圖、聲音 | [素材說明](assets.md) | | |

有些設定會被瀏覽器記住，例如房間佈置和音量。改了**預設值**卻沒有變化，多半是因為記住的那份優先。用無痕視窗打開，就是第一次來的樣子。

衣服或房間改了樣子，選單上的小圖不會自己更新。衣服用 `tools/closet-cards.sh` 重畫，頭髮和五官用 `node tools/maker-cards.cjs`；這兩個工具另外需要 Playwright，前者還需要 Python 的 Pillow。

## 備份和搬到另一台裝置

選單 > 設定 > 一般 > 備份 的「存成一個檔案」，把這個瀏覽器記住的東西全部放進一個 `.wonderland` 檔案：造型、人物、姿勢、動作、衣服、模型、歌、書、聲音、設定和對話。在另一台裝置（網站、APK 或 EXE 都可以）按「從檔案拿回來」。

- 拿回來**只會加，不會蓋掉**。兩邊都改過的造型和設定，先用這台裝置的，那一頁會多一行「造型和設定用」，可以換成備份裏的，也可以換回來。對話也跟着這一行換。書看到哪裏、模型的身高這些，兩邊不同時留着這裏的，會說有幾樣。
- 拿回來之前，先關掉木屋的其他分頁。
- 檔案其實是 zip，把名字改成 `.zip` 就能打開，歌和書都在裏面。
- 程式在 `src/backup/`。做了一種新的清單或新的檔案庫，要在 `backup.js` 的 `LISTS` 或 `STORES` 加一個名字，忘了的話 `node tests/backup.mjs` 會說。不想跟着搬家的設定寫進 `HERE`。
- 裝置之間不會自動同步，要自己存、自己拿。

## 改壞了怎麼還原

**剛剛才改壞**：在編輯器按 Ctrl+Z，再存檔。

**有備份**：動手前先把檔案複製一份，壞了就蓋回去。這是最簡單也最可靠的方法。

**在 test copy 裏，沒有備份**：`updates` 資料夾裏有 `wonderland-test-….zip`，名字後面的編號和 `house-…` 一樣。打開它，把同一個檔案拿出來蓋回去。

**用 git**：

```
git status                      看改了哪些檔案
git diff                        看改了什麼
git restore src/moves.js        把這個檔案還原到上次提交
```

`git restore` 會丟掉那個檔案還沒提交的修改，找不回來，先用 `git diff` 看清楚。

**從 GitHub 拿**：在 GitHub 上打開那個檔案，按下載按鈕。按 History 可以看到以前的每一個版本。

**程式沒錯，但角色或設定怪怪的**：可能是瀏覽器記住了奇怪的設定。先用無痕視窗確認。如果無痕視窗正常，在原本的視窗按 F12，到 Console 輸入下面其中一行，再重新整理：

```js
localStorage.removeItem('wonderland:look:wander')     // 只忘記 Wander 捏過的樣子
Object.keys(localStorage).filter(k => k.startsWith('wonderland:'))     // 只列出記住了什麼，不會刪
```

名字裏有 `poses` 和 `motions` 的是你自己做的姿勢和動作，`made` 是你新增的人物，`saved` 是存下的造型，`chat-lines` 是說過的話，刪掉就沒有了。`snaps` 只是造型的小照片，刪掉不要緊。

## 怎麼找出哪裏壞了

**第一步，按 F12，看 Console。** 紅字通常會寫檔名和行數，例如 `forest.js:6`，就是 `src/forest.js` 第 6 行。

| 你看到 | 多半是 |
|---|---|
| 停在載入畫面，寫「模型載入失敗：… SyntaxError …」 | 打錯字：少了逗號、引號或括號。看 Console 寫的那一行，也看前一行 |
| `… is not defined` | 名字打錯，或者忘了 `import` |
| `Cannot read properties of undefined` | 要用的東西不存在，常常是名字改了一邊、另一邊沒改 |
| `404`、`Failed to load resource` | 檔案不見了，或檔名、大小寫不對 |
| `wander stayed away` | 這位角色載入失敗，所以沒出現。看它上面那條 404 或錯誤 |
| 沒有錯誤，但改了沒變化 | 瀏覽器用了舊檔，按 Ctrl+F5；或者改錯了 `house-…` 資料夾；或者瀏覽器記住了舊設定 |
| 某個房間很暗 | 可能是燈被關了，而且會記住。選單 > 常用 > 燈，按亮它 |
| 光影怪怪的 | 忘了 `npm run bake` |
| 有地方在閃 | 新加的東西和別的面貼在一起，跑 `node tools/layers.mjs` |
| 改了模型的 `.json`，畫面卻沒變 | 忘了 `npm run pack` |

**第二步，縮小範圍。** 一次只改一件事，改完就看。不確定是哪個修改弄壞的，就還原一半，再看壞不壞。

**第三步，用網址直接試。** 在網址後面加上：

| 加上 | 效果 |
|---|---|
| `?who=lotus` | 直接當 Lotus |
| `?lang=en` | 英文 |
| `?decor=plain` | 平時的樣子（`christmas` 是聖誕） |
| `?check` | 顯示卡的錯誤也寫進 Console，會比較慢 |

在 Console 輸入 `wonderland`，可以看到整間屋子的零件。例如 `wonderland.player.x` 是你現在的位置，移動家具時很好用。

## 怎麼看測試的錯誤

測試是一些小程式，替你檢查屋子有沒有壞。裏面的 `assert` 意思是「這件事必須成立」，不成立就停下來，把原因寫出來。

`npm test` 會幾個一起跑，大約四分鐘，最後列出哪些沒過。修好後，先單獨跑那一個，例如 `node tests/moves.mjs`，過了再跑全部。

下面是真的把東西改壞後看到的三個例子。

**把 `JUMP` 改成 6：**

```
AssertionError [ERR_ASSERTION]: jumped to 1.3799999999999992
    at file:///…/tests/moves.mjs:16:103
```

冒號後面是原因：跳到了高度 1.38 公尺。下一行是哪個測試、第幾行。打開那一行，可以看到它允許的範圍。這時要想一下：如果你**本來就想**跳那麼高，程式沒有錯，是測試的範圍要跟着改。如果不是，就改回去。

**改了一句中文，沒有改英文：**

```
AssertionError [ERR_ASSERTION]: no en for:
  src/settings.js:8  測試新字亮度
```

`src/settings.js` 第 8 行的這句話沒有英文。到 `src/words/en.js` 補上。

**改了燈，沒有烘焙：**

```
AssertionError [ERR_ASSERTION]: the light is out of date: run "npm run bake"
+ '1427585db131'
- '9b4c5b66741e'
```

照它說的跑 `npm run bake`。有 `+` 和 `-` 的時候，`+` 是實際得到的，`-` 是應該要有的。

| 測試 | 檢查什麼 |
|---|---|
| `zoom` | 放大時指着的地方留在原處、有上下限、鏡頭不進牆 |
| `together` | 牽着手轉身、換成觀察、躺下、並肩坐在每張床的床邊、面對面躺在同一張床，兩個人都不會分開；走和跑時急轉、過門、上下樓梯、去戶外，手都不斷開 |
| `observe` | 觀察時全屋都在畫面裏、切開的高度剛好、被切掉或在屋頂下的人點不到 |
| `walk` | 每個房間走得到、穿不過牆、鏡頭不進牆、燈光是新的 |
| `moves` | 跳、蹲、趴、樓梯 |
| `fly` | 當 Lumo 時的飛、跳和走 |
| `splash` `iced` `tracks` `lamplight` | 踩水的水花、溪邊的冰踩得住、雪上的腳印、雪在燈光和藍天下不發紫 |
| `screen` | 全螢幕和螢幕方向只在做得到的裝置上出現 |
| `keys` | 按鍵沒有重複，自訂的也不會，F 選得到每張椅子、每盞燈和每樣東西 |
| `gamepad` | 手把的搖桿和按鈕，用十字鍵走過選單 |
| `floor` | 一個鍵坐在地上，屋子裏哪裏有位置放腳 |
| `wander` `lotus` `daisy` `metachan` `lumo` | 各角色的位子和動作 |
| `cast` | 每個人走遍屋子、坐每個座位 |
| `closet` `brought` `maker` | 衣服、匯入衣服、捏角色 |
| `made` | 新人物、造型存檔、代碼、復原 |
| `dye` | 每件衣服都換得了顏色和花紋，拿掉後和原本一樣 |
| `reach` | 站、坐、蹲、揮手時，手有沒有穿過衣服 |
| `stroke` | 四個角色摸 Lumo 的 64 個地方，手掌有沒有貼着他、會不會跳；走開、坐下、他睡着時也對 |
| `sway` | 每個人的每套衣服，擺動時布會不會撕開、褲子有沒有不動、停下後會不會回到原位 |
| `soak` | 泡水濕到哪裏、雪會不會積和化、火邊有沒有乾得快、最後會不會全乾 |
| `strands` | 每個人的頭髮跑步時有沒有真的在擺，不會卡在限度上像一塊板 |
| `clipping` | 手、手臂、頭髮、皮膚有沒有比上次穿得更深。失敗會寫是誰、哪套衣服、哪個動作 |
| `width` | 身體寬的人不貼着牆、每條窄路都走得過，手臂不穿進牆 |
| `bumps` | 屋子和每種佈置裏畫出來的東西都會擋住人或可以踩上去，換佈置時會跟着收走 |
| `contact` | 站在樓梯上腿有沒有彎，身體有沒有進到東西裏，頭有沒有靠到，手有沒有碰到拿着的東西 |
| `pose` `life` | 姿勢、日常 |
| `game` `roll` `kitchen` `house` `lamps` `mirror` `bath` `layers` `sky` `around` | 遊戲室、在沙發上滾、廚房、裝飾和影子、燈、鏡子、浴缸、貼在一起的面、時間和天氣、角色身上的光和影子 |
| `sound` | 每個房間都聽得到壁爐，近的大聲、轉彎的悶；每個聲音檔都有來源；動作的聲音只響一次 |
| `things` | 水龍頭、馬桶、浴缸、壁爐、蠟燭照順序用一遍，手碰到才發生，每個聲音都有 |
| `curtains` | 每對窗簾和床簾都拉得到、拉上後沒有東西穿過、太陽照不進來；衣櫃門帶着鏡子滑開；燈掣跟着燈 |
| `guest` | 上傳的模型 |
| `backup` | 備份檔裏什麼都有、拿回來和原本一樣、不蓋掉這裏的，壞掉的檔案一樣也不寫 |
| `plugin` `kept` `maths` | 角色不靠屋子也能載入、記住的東西各有一個主人、小計算只有一份 |
| `quality` `ready` `words` | 畫質、載入（包括 Windows 記不記得住繪圖程式）、翻譯 |
| `steady` `finish` `speedtest` | 換解析度時畫布不重做、每一級細緻程度都拿到同樣的東西、測速的算法 |
| `programs` | 每個人穿每一套衣服一共要幾支繪圖程式（太多就開得慢），交給顯示卡的有沒有整數 |
| `pack` | 模型的 `.bin` 和 `.json` 是否一樣 |

測試看不到畫面，所以全部通過之後，還是要自己打開屋子走一圈。

## 改好了，然後呢

存檔只會改到你電腦上的那一份。要放進 GitHub，得另外提交。就算進了 GitHub 的 `main`，網站也**不會**自動更新，發布是另外一步，要手動做。
