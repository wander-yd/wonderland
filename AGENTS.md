# Rules for whoever changes this house, people and AI alike

A walkable 3D house in plain JavaScript modules and three.js. No build step, no packages. Read `README.md` (Developer notes) for how it hangs together and `docs/guide.md` (Traditional Chinese) for where to change what.

## Before you change something
- Keep an untouched copy to compare with: `git worktree add /tmp/before HEAD`.
- One small step at a time; every test passes after each.

## Where things go
- Characters, things and rooms plug in. A character: `src/<who>/person.js` and `measures.js`, listed in `src/people/all.js`. A thing to use: a file in `src/things/`, listed in `all.js`. A room with looks: a folder with `styles.js`, listed in `src/rooms.js`.
- Shared code never asks who somebody is; it asks their `person.js`. Figures never import the house.
- What the browser remembers goes through `src/kept.js`. Never rename a name that is in use: players would lose what they made.
- Small sums come from `src/maths.js`.
- `src/main.js` joins things and holds nothing else.

## A new character, or a new body for an old one
- Order: bare body in a plain base layer, bald head and face, hair, clothes one by one, finished still, movement, into the house. The owner looks four times: at the bare body, at the bald head, at the hair, at the finished still. Don't start the next part before the yes.
- Before each look: `node tools/turnaround.cjs`, then the proportion check against the sheet, as in `docs/guide.md` (加一位角色). For the head also the profile check and `clay.png` (plain grey, no paint): a face that fits from the front can be flat. Always look from the side too. Show the sheet, the last version, this version and both outlines on each other, and name the three worst places.
- Don't put a difference down to pose: turn the limbs (`--arm`, `--legs`) and measure again. Correct every difference over 5 %, or let the owner decide it. Passing is not approval.
- Sheets stay out of this repository.

## Files
- The first line of every file in `src` says in Traditional Chinese what it does; notes in English below. Above a number that is safe to change: `// 可以改：…`, saying what it does. Keep both when code moves. Use `//` for Chinese, not `/* */`.
- `*-light.js`, `*-off.js` and `*.bin` are generated. Never edit them: `npm run bake`, `npm run pack`.
- Text that people read is written in Traditional Chinese and needs its English in `src/words/en.js`.
- When something changes, so do `README.md`, `docs/guide.md` and, for models, pictures and sounds, `docs/assets.md`.

## Checks
- `npm test` (about four minutes). While fixing, run only the test that failed: `node tests/<name>.mjs`.
- A change that should not be seen: `node tools/same.cjs /tmp/before . people,homes` (chapters are listed when you run it without arguments).
- A change that can be seen: look at pictures of before and after next to each other.
- Browser checks: `node tools/menu.cjs`, `posing.cjs`, `wardrobe.cjs`, `point.cjs`, `hint.cjs`, `talk.cjs`.
- `tests/clipping.json` holds reference numbers. If that test fails, find the cause; don't save new numbers to make it pass.
- Fix faults by their cause, with a test that finds all of the same kind.

## Speed
- It has to run well on a weak laptop with built-in graphics. `tools/speed.html` times two versions on the same walk; no change may make a picture slower. Anything costly needs a cheaper step that follows `quality.follow(...)`.

## Never
- Secrets, keys, private details or other people's game files in this public repository.
- A deployment or a release without the owner's own go.
