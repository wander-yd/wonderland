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

## A new character, or any change to how one looks ("make them better" too)
- Order: bare body in a plain base layer, bald head and face, hair, clothes one by one, finished still, movement, into the house. The owner looks four times: at the bare body, at the bald head, at the hair, at the finished still. Don't start the next part before the checks and the fresh reviewer are done; then show it and go on without waiting. What the owner turns down later is redone from that step.
- First decide, in writing: which picture leads what, and how many heads tall. Compare a character with their own sheet, never with another one's.
- Before each look, in this order, as in `docs/guide.md` (加一位角色): `node tools/turnaround.cjs`; the outline check in all three views, with the sheet rescaled section by section to the lengths that were decided; for the body also the lines inside it, front, side and back (collarbones, chest, waist, navel, spine, shoulder blades, buttocks, groin, knees, calves, ankles: their heights first, then whether the form is really there); for the head also the profile check and the contour of the face with the hair hidden (cheek to chin) and the lines inside the outline (jaw, throat). A number over the limit is a fault until it is shown to be something else: don't put it down to pose, clothes or decided lengths, but turn the limbs (`--arm`, `--legs`) or rescale the sheet and measure again.
- After the bare body and after every large garment: pose the model like the drawing the owner likes (`tools/turnaround.cjs --pose`), lay it over that drawing by crown and sole, and put the last version in the same pose beside it. What vanishes was only the pose; what stays is a fault. Steps in `docs/guide.md`, 擺成參考圖的姿勢.
- Then have it looked at by somebody who didn't make it (for an AI: a new agent that gets only the sheets, the pictures and the list of which sheet leads what, not your opinion of them). They list every difference from head to foot. Correct all of them and ask another new one, until only differences are left that you can name and explain.
- Only then show the owner, in a message of its own; say that a yes is needed only when somebody's standard look is to change: the sheet, the last version and this version, what to look at, and every difference that is left. Passing the checks is not approval. The list of what the checks found is always shown.
- Rework of a character that exists keeps the same order: body before clothes. Compare each piece of clothing with the last version for width and depth, loose parts hidden, so that nobody grows heavier unnoticed.
- When a body or head changes: move the features with the skull, and look at sitting, kneeling and walking in every outfit.
- After the yes: `node tools/approve.mjs <who> <gate> <their message> "<what was shown>"`. Only the owner's own message counts, never another agent's word for it. `tests/approved.mjs` fails while a character's model has no yes. If a pull request fails on it, put it on the list for the owner's weekend, so that it never waits unseen, and go on with the rest. Don't merge it, and don't change the test or the list to get past it.
- The owner's rule since 2026-12-31 goes before the gates above: what can be undone is done first, best with a switch, and reported afterwards; it doesn't wait. So a new look goes in without a yes when the old one stays the standard and the player can choose the new one: its model in `src/looks/<who>-<name>/` and not inside `src/<who>/`, where every picture and model counts as the standard look, a choice in the menu, the old look untouched. The gates and `tests/approved.mjs` keep one thing: nobody's standard look changes before the owner's yes. The checks before it, up to the fresh reviewer, are done either way.
- When the owner lets something stay, write down why: liked, or only good enough for now. If a check later finds a difference there, ask again, as a question of its own.
- What the owner finds becomes a check or a thing to look at for every character, not only a repair.
- Sheets and the measuring programs stay out of this repository. They belong to the owner's own skill for making characters from sheets. If you can't reach it, ask the owner for it first; don't judge by eye instead.

## Something new in the interface
The menu, the buttons on the picture and the list of 視角 are one system: a feature says WHAT it is (`menu.add({ is: … })` in its own file), `src/places.js` says WHERE. Don't repair a page for one feature; if the system doesn't fit, change the system and its check.
1. **Is it needed?** If it can be done at the thing itself (`src/things/`, F or a click), or something that is there can take it in, there is no new entry.
2. **Say what it is**: one `menu.add`, with a short name in both languages and, in `src/words/also.js`, the words the owner would use for it.
3. **Place it**, the first yes wins: one thing or person within reach: at the thing. A way of working with its own tools: `TOOLS`. Changes you, how you move, or the house: that part. Set once and forgotten: 設定. Fine adjustment goes behind a row with › (`BEHIND`). One line in the pull request: "Place: 房子 > 音樂, list. Why: …".
4. **Take a kind** from the top of `src/menu.js`, no others. What can grow is never `pick`; it is `list`, `words` or `pictures`. No sentences on a page, but for what can't be undone, went wrong, is owed (credits), or where a file goes. What somebody can't use now has a `when`; the page says why (`menu.why`).
5. **Limits** (`LIMITS`): 6 parts, 4 pages a part, 4 choices side by side, 4 round buttons (the flag 這裏怪怪的 stands apart), 3 rows on 常用, nothing slides sideways, 44 px to press, letters of 13 px (12 under a small picture), names of pages 4 characters or 9 English letters. What has a place keeps it. Raising a limit, moving something, or anything new on 常用 or on the picture goes in behind a switch, or as the smallest change, and is reported.
6. **Check**: `node tests/interface.mjs` (part of `npm test`), then `node tools/interface.cjs <folder>` and look at the pictures it leaves.
7. **Show the owner** old beside new when a page looks different, or 常用, the round buttons or the prompts change. One more row on a page is only reported.
8. What the owner corrects becomes a line here and a check in `tools/interface.cjs`, for everything there is.

## A new sound
- Measure it before anybody has to hear it. `tests/harsh.mjs` and `tools/sound.cjs` fail when one is much louder than a step or hisses; `node tools/ear.mjs <name>` says which `level` fits. Don't raise the limits to get past them.
- Take a real recording of that very thing first (free licence, source in `sounds/credits.txt`). Noise worked out by a formula hisses, and nobody could tell what 16 of 24 such sounds were meant to be; it only goes under a recording.
- Not harsh is not enough: it also has to sound like the thing. Compare it with the untouched recording, and soften with `level` before `top`, since a low `top` takes away what one knows it by. How to check: portable-ai-brain, `maintenance/flows/sound.md`.
- What is heard again and again needs several pieces, never the same twice in a row (`src/hearing/steps.js`).
- Give it `of` when one of the sliders fits. The owner judges by ear: old next to new on a page to listen to.

## Files
- The first line of every file in `src` says in Traditional Chinese what it does; notes in English below. Above a number that is safe to change: `// 可以改：…`, saying what it does. Keep both when code moves. Use `//` for Chinese, not `/* */`.
- `*-light.js`, `*-off.js` and `*.bin` are generated. Never edit them: `npm run bake`, `npm run pack`. So are `src/<who>/gestures.js`: `node tools/gestures.mjs`, and `src/people/sittings.js`: `node tools/sittings.mjs`.
- Text that people read is written in Traditional Chinese and needs its English in `src/words/en.js`.
- When something changes, so do `README.md`, `docs/guide.md` and, for models, pictures and sounds, `docs/assets.md`.

## Checks
- `npm test` (about four minutes). While fixing, run only the test that failed: `node tests/<name>.mjs`.
- A change that should not be seen: `node tools/same.cjs /tmp/before . people,homes` (chapters are listed when you run it without arguments).
- A change that can be seen: look at pictures of before and after next to each other.
- Browser checks: `node tools/interface.cjs`, `menu.cjs`, `posing.cjs`, `wardrobe.cjs`, `point.cjs`, `hint.cjs`, `talk.cjs`, `observe.cjs`, `tube.cjs`, `flicker.cjs`, `pad.cjs` (keys, gamepad, sitting on the floor); `inside.cjs` after new clothes or a new body.
- `tests/clipping.json` and `tests/contact.json` hold reference numbers. If one of those tests fails, find the cause; don't save new numbers to make it pass.
- Fix faults by their cause, with a test that finds all of the same kind.

## Speed
- Nothing long in the middle of play: no program, canvas or large picture made while somebody walks. `node tools/smooth.cjs` counts them. Prepare it ahead (`prepare()` in `src/ready.js`), a little in every picture.
- It has to run well on a weak laptop with built-in graphics. `tools/speed.html` times two versions on the same walk; no change may make a picture slower. Anything costly needs a cheaper step that follows `quality.follow(...)`.

## Never
- Secrets, keys, private details or other people's game files in this public repository.
- A deployment outside the releases. Since 2026-12-31 the thread that runs the merge queue plans and makes the website's releases itself, by the owner's order: whenever something playable is ready and every test has passed, several things in one version, one deployment for each version, at most 5 versions a day (urgent repairs not counted), no previews; the owner is told afterwards, and if something breaks the version before goes back. Right after each release run the workflow `visit` with the commit: it opens the house online with an older visitor's saves. If it is red because the house doesn't open or saves are gone, the version before goes back online at once; smaller faults are repaired in the next version. Nobody else deploys. The two apps follow by the `release` workflow once `visit` is green. The owner switched its approval off on 2026-12-31; should they switch it on again, it is theirs alone: an AI never approves a run or changes the environment. A published app can't be taken back, only replaced by a newer one.
