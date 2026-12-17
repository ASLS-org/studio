# Tasks

## 1. Engine

- [x] 1.1 `claims.js`: anchor in `release()`, retarget a fading-out top in `refreshSlot`,
  `heads` / `inverse` / `revealUnder`, the taker rule for fully faded looks. Verify: the
  randomized probe over eight seeds shows no step of 40 DMX or more in one tick, where it found
  100 to 160 before.
- [x] 1.2 `app:check` `smooth`: the washes come back along Blinder Swell's fade-out; ticks timed
  by the engine's clock. Verify: `npm run app:check -- --only smooth`.

## 2. Regression and docs

- [x] 2.1 Run `rules`, `families`, `loops`, `timing`, `targets`, `console`, `masters`, `fxfades`,
  `programmer`, `palettes`, `shared`, `record`, `demo`. Verify: all pass.
- [x] 2.2 Manual: `concepts/timing` (a fixture a newer cue doesn't reach comes back along its
  fade-out). AI context: `src/models/DMX/CLAUDE.md` (hand-overs). Verify: symbols exist.
- [x] 2.3 `npx eslint` on all touched files is clean.
