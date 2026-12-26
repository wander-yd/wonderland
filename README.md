# Wonderland

A small walkable 3D house in a snowy forest at dusk, built with three.js. Sit by the fire, at a window, or lie down.

- `src/layout.js` describes the house once, in metres. Walls, collision, camera blocking, furniture, lamps and the map all come from it.
- `src/world.js` turns the layout into plain blocks. `src/player.js` and `src/camera.js` use them for walking and looking.
- `src/house.js` draws the house from simple shapes (`src/shapes.js`). `src/materials.js` paints the wood, stone and fabric. `src/forest.js` makes the sky, pines and falling snow.
- `src/kitchen/` is the kitchen up close: `kitchen.js` the shapes, `kit.js` rounded boxes, turned pieces and rods, `surface.js` the painted grain, joints and weave with their relief and shine, `draw.js` the fridge door. It has its own baked light, so other rooms can reuse the same tools.
- `src/rest.js` sits you down and gets you up. From outside, the camera goes to where all of you shows (`outsideOf`); in first person it looks at what the seat faces. The choice of view stays from seat to seat. The seats are listed in `src/layout.js`.
- `src/sound.js` plays the fire, the wind and your steps, depending on where you are. Sources and licences are in `sounds/credits.txt`.
- `src/menu.js` is the one menu for everything that can be switched. Add a row from anywhere with `menu.add({ tab, kind, zh, get, set })`; the kinds are listed at the top of the file. `src/settings.js` adds the picture and sound pages, `src/guide.js` the guide to the controls. Update the guide when a control changes.
- `src/quality.js` holds the performance modes and remembers the choice. Anything that can be drawn in less detail follows it with `quality.follow(level => ...)`: 'high', 'medium' or 'low'. `src/detail.js` leaves out trees that are out of sight and makes lighter shapes.
- `src/save.js` remembers your last spot and view in the browser.
- `src/light-data.js` holds the light of every lamp, the fire and the sky, worked out ahead of time so the page stays quick. **Run `npm run bake` (about a minute) after changing the layout, furniture or lamps.** `npm test` fails if it is out of date.

three.js 0.187.0 (MIT) is included in `vendor/three`, so nothing loads from outside.

Run it with `npm start` and open http://localhost:8080. Check it with `npm test`, which walks through every room.
- `src/lotus/` is Lotus. `home.js` puts her at her place in each look of her room (the `lotus` export of `src/room/<look>.js`; her block there has `k: 'lotus'`, so you can't walk through her), lights her and follows the detail level. `motion.js` is an own copy of Wander's older one with sitting, kneeling and resting changes: she does not walk yet. `skirt.js` keeps her covered and always runs. `node tests/lotus.mjs` checks every place.
- `src/metachan/` is Metachan. `home.js` puts her at her place in each look of her room (the `metachan` export of `src/meta/<look>.js`: seat, and a standing place of its own where a table is in the way), sits her down, stands her up and opens her wings, which makes her stand first. What you bump into follows her. `base.json` is she herself, `dress.json` the outfit, both on one skeleton; `wings.js` folds the wings, `skirt.js` hangs the long skirt over her legs. `node tests/metachan.mjs` checks every place.
- `src/daisy-home/` is Daisy herself (`src/daisy/` is her room). `home.js` gives her the right-hand place on the sofa north of the fire (`PLACE`), takes that seat off your list and keeps the spot free of you and Lumo (`keepPlace`, called before Lumo is made), sits her down and stands her up, lights her and follows the detail level. `hem.js` always runs. `node tests/daisy.mjs` checks her place.

## Lotus's clothes

`src/lotus/lotus.js` lists the outfits (OUTFITS); 選單 > 佈置 > Lotus 的衣服 switches them and the choice is kept. Files: `src/lotus/six/` (six heads tall), `longskirt.js` (floor-length skirt), `wings.js`. `tight` in a look's `lotus` export keeps her wings partly folded where there is no room. Tests: `node tests/lotus.mjs`, `node tools/wardrobe.cjs` (menu, in a browser).
