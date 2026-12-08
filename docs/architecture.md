# Architecture

tapwise is a static web app (Vite, TypeScript, Preact). Everything runs on the device.

## The one idea: moves are the source of truth

`movesFrom(state)` in `src/sim/state.ts` lists every gesture that does something on the practice phone right now, with the element it is done on and the action it causes. Everything else reads that list:

- the practice phone routes a learner's gesture by looking it up there;
- the coach finds the shortest way to a lesson's goal by searching with it (`solve`), and uses the first move of that way to judge a move (did it bring the goal closer?), to draw the ring, and to drive the demonstration finger;
- the tests use it to prove every lesson can be finished on every platform, and the end-to-end tests finish every lesson by doing what the finger shows.

So a lesson only names its goals, never the steps to reach them, and help always starts from where the learner actually is.

## Seams

Each seam is a boundary where a later version adds something without changing what calls it.

| Seam | Today | Next |
|---|---|---|
| Platform conventions (`PlatformProfile`: looks, gesture reading, the phone's own navigation through `nav` and `systemMoves`) | iPhone; Android with gesture navigation; Android with three buttons at the bottom | tablets; a new kind of system navigation is a new `nav` value drawn by `SimPhone`'s `SystemNavArea` |
| Gesture tolerances (`GestureConfig`) | generous defaults for slow, unsteady hands | per-learner tuning in Settings |
| Content (`Catalogue`: apps and lessons as data, given to the app by `main.tsx`; Zod schemas used by the tests) | the built-in catalogue | lesson packs loaded from files (validate with the schemas, then `makeCatalogue`); other languages |
| Storage (`KeyValueStore`) | localStorage, falling back to memory | native preferences in the app shells; sync |
| Help (`LadderConfig`) | 2 misses or 20 s per rung | spoken hints; a helper mode where someone else drives the demonstration |

## Why the practice phone sits inside a frame

On a real phone the very edges of the screen belong to the phone: a swipe from the left edge goes back in the browser, a swipe up from the bottom goes home. The practice phone is inset from the screen edges (32 px at the sides on touch screens, outside Android's back-gesture zone, plus the safe areas around notches and the home bar), so the learner's swipes start inside it and only ever act on the practice phone. The lesson text says "the edge of the practice phone", never the edge of the screen.
