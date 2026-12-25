# Wonderland

A small walkable 3D house in a snowy forest at dusk, built with three.js. Sit by the fire, at a window, or lie down. No build step, no server code, no image files.

- `src/layout.js` describes the house once, in metres. Walls, collision, camera blocking, furniture, lamps and the map all come from it.
- `src/world.js` turns the layout into plain blocks. `src/player.js` and `src/camera.js` use them for walking and looking.
- `src/house.js` draws the house from simple shapes (`src/shapes.js`). `src/materials.js` paints the wood, stone and fabric. `src/forest.js` makes the sky, pines and falling snow.
- `src/rest.js` sits you down and gets you up. The seats are listed in `src/layout.js`.
- `src/sound.js` plays the fire, the wind and your steps, depending on where you are. Sources and licences are in `sounds/credits.txt`.
- `src/save.js` remembers your last spot and view in the browser.
- `src/light-data.js` holds the light of every lamp, the fire and the sky, worked out ahead of time so the page stays quick. **Run `npm run bake` (about a minute) after changing the layout, furniture or lamps.** `npm test` fails if it is out of date.

three.js 0.187.0 (MIT) is included in `vendor/three`, so nothing loads from outside.

Run it with `npm start` and open http://localhost:8080. Check it with `npm test`, which walks through every room.
