# Tasks

## 1. Engine (models/DMX)

- [x] 1.1 `timing.js`: `FADE_STEPS`, `Timing.step`, `Timing.snap`, `Timing.bars()`,
  `Timing.reset()` (called on show clear). Verify: in the running app's console,
  `Timing.bars()` is `null` at Cue, `0` with snap, `0.5` at ½ bar; a show load puts it back at Cue.
- [x] 1.2 `cue.model.js`: `handIn` / `handOut` read from `Timing` at a hand play's start and stop
  (`cue(state, { held })`), `handInMS` / `handOutMS` in `computeFadeFactor`, the fade-out choice
  and a One Shot end on the resolved time; `hold` / `letGoHold` keep the cue's fades (`held`); `toggle({ held })`,
  `handCovered`, `handCoveredBy`, `assertHand()`. Verify: in the app, Blue (Fade In 2 bars) with
  the master at ½ bar fades in over ½ bar; at Cue over 2 bars; a chase playing Blue's items keeps
  their fades; a Temporary cue flashes with its own fades.
- [x] 1.3 `targets.js`: Fade master (`lighting.fade`, steps, `reset`, `text` in `read`, rounded in
  `set`) and Snap (`lighting.fade.snap`, held) targets; cue `read` and `press` on the hand play
  (`toggle`, `assertHand`, `handCovered`), `press(show, address, { held })`. Verify: `npm run
  app:check -- --only targets` with the count raised by 2 and a check that a cue played only by a
  chase reads not active.
- [x] 1.4 `app:check` scenario `timing`: a hand play timed by the master (fade factor about 1
  after ½ bar, not before, for a 2-bar cue), at Cue as programmed, moved mid-fade, timed at the
  stop, Release, Snap, a chase item unaffected, held hits keep their own fades, the master not marking the show
  unsaved and back at Cue after a reload. Verify: `npm run app:check -- --only timing`.

## 2. UI (views)

- [x] 2.1 `console.widget.vue`: stepped levels (wheel one step a notch, the step's name under the
  label), double-click resets a target with `reset`, Hold mode presses `held`; key state from
  the hand play. `target.preview.js` icons for the Fade master and Snap. Verify: screenshots of
  the console with the knob at Cue and at ½ bar and a Snap key held, shown to the user before the
  checks.
- [x] 2.2 `WIDGET_SIZES` button 7 × 7 (and the `geometry.js` comment). Verify: double-click an
  empty spot of an unlocked page: the new button is 7 × 7 units.
- [x] 2.3 `app:check` `console`: a knob on the Fade master turns by steps and resets on
  double-click; a key bound to a cue stays unlit while a chase plays its items and lights when
  pressed; a Hold key keeps its cue's fades (Blinder Hit decays); a new button is 7 × 7. Verify: `npm run app:check -- --only console`.

## 3. Demo and docs

- [x] 3.1 Demo showfile: the Fade master knob and the Snap key on the console page (design 7).
  Verify: `npm run app:check -- --only demo`, and the page shows both in the running app.
- [x] 3.2 Manual: `interface/console` (Fade master, Snap, a cue key's state), `concepts/timing`
  (the Fade master), `programming/playback` (timing a busked change), `reference/glossary`
  (Fade master, Snap). Verify: pages read in `npm run docs:manual:serve`; `docs:manual:check`
  runs on the epic branch (no mapped preset's source changes here).
- [x] 3.3 AI context: `src/models/DMX/CLAUDE.md` (Timing in the map, hand play durations, cue
  targets on the hand play), `src/views/CLAUDE.md` (key states, stepped levels). Verify: every
  symbol named exists (`grep -rn`).
- [x] 3.4 `npx eslint` on all touched files is clean.

## Workflow follow-up

- Archive the change, commit, push `feat/add-live-timing` and open its PR into
  `feat/add-sections` when the user asks.
- The full `app:check` and `docs:manual:check` run once on the epic branch before it merges.
