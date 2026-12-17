# Tasks

## 1. Engine (models/DMX)

- [x] 1.1 `claims.js`: rank by `(stamp, seq)`, `Claims.press()`, `take` options `stamp` and
  `chase`; `isReplaced` lets a chase's token go only for its own chase; `covered(token)`,
  `coverOf(token)`. Verify: `app:check --only rules` (1.4) loop and reveal checks.
- [x] 1.2 `chase.model.js` (`press` at `cue(true)`, `covered`), `master.model.js` (`cueRow`: one
  press for the row), `cue.model.js` (`playItem` takes with its chase's press; `covered`),
  `group.model.js` (`release`, `cueChase` passing the press), `show.model.js` (`release`). Verify:
  in the running app, a hand Colour cue over a looping chase stays through the loop; stopping it
  shows the chase mid-item.
- [x] 1.3 `targets.js`: Release targets per group and for the show; `read` adds `covered` and
  `coveredBy`. Verify: `app:check --only targets`.
- [x] 1.4 `app:check` scenario `rules`: override through the loop, a chase pressed after a hand
  cue takes over, pressed-not-begun keeps its place, reveal mid-item, Release and Release all
  (chases keep running, no unsaved marker), covered read on cue, chase and row targets; update the
  scenarios asserting the old cut. Verify: `npm run app:check -- --only rules` and the scenarios
  touched.

## 2. UI (views)

- [x] 2.1 Console widget: `covered` (dimmed keycap, dim LED), its title naming what covers it.
  Verify: screenshot with a covered chase button shown to the user.
- [x] 2.2 Group pool: waiting cells (chases and Master rows); **Release** under each column's
  Blackout (the master column's for every group). Covered marks on cells dropped after review.
  Verify: screenshots shown to the user before the checks.
- [x] 2.3 Assert: `Claims.assert`, `Cue.assert`, `Chase.assert`, `Master.assertRow`; a press on a
  covered cue, chase or row target asserts it (cue pool rows unchanged). Verify: `app:check --only
  rules` (assert a chase) and `--only console` (assert a covered key).
- [x] 2.4 `app:check` scenarios `console` and the group pool's: covered classes and Release
  buttons. Verify: `npm run app:check -- --only console,rules`.

- [x] 2.5 Chases of a group play together (D2, design 8): item playback per lane (`Cue.newPlay`,
  `CueItemPool.play`), a chase owning its Replace families while it plays (`Claims.own`,
  `Chase.own`), hand-over by ownership when a chase begins (`Group.handOver`); stopping a chase
  no longer stops its cues played by hand. Verify: `app:check --only rules` (two chases together,
  a third takes over; one cue in two chases without churn, no show-through between steps) and
  `--only demo`.
- [x] 2.6 A key's mode As the cue (D9): `BUTTON_MODES.CUE` default, the widget's `holds`, Toggle
  lets a Temporary cue go; the demo's and manual's keys on `cue`. Verify: `app:check --only
  console` (a Temporary cue held by an As-the-cue key, let go by a Toggle key's second press).

## 3. Docs and context

- [x] 3.1 Manual: `concepts/timing` (What Plays Together: the three rules, chases together),
  `concepts/index` (Chase), `programming/playback`
  (Release, waiting cells, chases together), `programming/chases` (When an item ends),
  `interface/console` (the covered key, Assert), `reference/glossary` (Assert, Covered, Press,
  Release). Verify:
  `npm run docs:manual:serve`; `docs:manual:check` runs on the epic branch before it goes into
  `develop`.
- [x] 3.2 AI context: `src/models/DMX/CLAUDE.md` § Merge (press ranking, background items,
  Release, covered), `src/views/CLAUDE.md` (covered and waiting states), the coverage map if a
  page moves. Verify: every symbol named exists.
- [x] 3.3 `npx eslint` on all touched files is clean.
