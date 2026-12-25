# Wonderland

A small walkable 3D house in a snowy forest, built with three.js. No build step, no server code.

This is the first stop of V0: a grey model for checking the layout, the sense of space and the camera. Materials, lighting and falling snow come next.

- `src/layout.js` describes the house once, in metres. Walls, collision, camera blocking and the map all come from it.
- `src/world.js` turns the layout into plain blocks. `src/player.js` and `src/camera.js` use them for walking and looking.
- `src/house.js`, `src/forest.js` and `src/map.js` draw.

three.js 0.187.0 (MIT) is included in `vendor/three`, so nothing loads from outside.

Run it with `npm start` and open http://localhost:8080. Check it with `npm test`, which walks through every room.
