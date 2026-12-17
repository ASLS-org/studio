# Tasks

## 1. Safety net first

- [x] 1.1 `app:check` scenario `fuzz`: seeded random presses of the demo's scenes (cue pool play
  buttons and console targets, 60 to 760 ms apart), every tick sampled on every fixture; fails on
  a non-snap channel moving faster than its fades allow (engine clock, at least one tick), an
  invalid value, a cue left in an inconsistent state, or a cue not reaching full when replayed
  alone. Verify: it fails on the current code (cuts found before), then passes after group 2.
- [x] 1.2 Turn the frame-by-frame probes of the explore (Swell and Hit, Dim with Blinder Swell,
  cut-short fades) into `smooth` checks: the blinders fade from the hit to what's left of Swell;
  the washes keep Dim throughout; a quick Swell on-off fades out in proportion. Verify: they fail
  now, pass after groups 2 and 3.

## 2. The merge (models/DMX/claims.js)

- [x] 2.1 Layers per slot sorted by rank; `place` inserts, `release` removes; `slot.top` kept as
  the highest layer and `keptFrom` for NOW. Verify: `rules`, `families` pass on the old blend.
- [x] 2.2 `settle` folds from the topmost opaque layer; snap channels from the highest showing
  layer; rest and kept as design 3; remove `fromValue` blending, `under`, `fader`, `anchor`,
  `retarget`, `revealUnder`, `fadeBack`, `heads`, `inverse`, the taker rules and their fields
  (`k0`, `fadeOffset`, `inverse`). Verify: `smooth`, `fuzz`, `families` pass; `npx eslint`.
- [x] 2.3 Per-fixture Covered and Replace (design 4); chase owners as opaque layers on their
  lanes' slots and `Group.handOver` per fixture (design 5). Verify: `rules`, `loops`, `shared`,
  the new `smooth` blinders checks, a chase on part of a group (spec chases) pass.
- [x] 2.4 Remove the assert paths (`Claims.assert`, `Cue.assertHand`, `Chase.assert`,
  `Master.assertRow`); `Targets.press` toggles covered targets. Verify: `targets`, `console`
  (covered keys) updated and passing.

## 3. Cue fades (models/DMX/cue.model.js, fade.model.js)

- [x] 3.1 `Fade.positionOf(level)`; a cue's fade as one position and direction; stop and re-press
  start from the position matching the current level, over the time left (design 6). Verify: a
  cue stopped 10% into its fade-in fades out in about 10% of its Fade Out (`smooth`); `timing`
  and `fxfades` pass.
- [x] 3.2 `cue(state, { held, timed })`: only `Targets` times by the Fade master; the cue pool and
  the group pool's Release keep programmed fades. Verify: `timing` updated (the cue pool keeps its
  fades) and passing.

## 4. UI (views)

- [x] 4.1 Toolbar: a lit "FADE <step>" button next to BPM while the Fade master isn't at Cue, in
  every mode; a click resets it. Console widget: the wheel ignores stepped targets. Verify:
  screenshots shown to the user before the checks; `app:check --only console --only timing`.
- [x] 4.2 The unsaved `*` check runs only after a gesture that kept an undo step (design 9):
  `History.revision`, read by the toolbar's settle timer. Verify: releasing a console key
  causes no frame gap over 40 ms (GPU probe); `app:check --only undo --only recovery` pass (edits
  still set the `*`).

- [x] 4.3 Hold keys opt in to the Fade master (design 10): `ConsoleWidget.followFade` (saved,
  undoable), the popup's Fades row for buttons holding a cue, `timed` through `Targets.press` /
  `release` to `Cue.hold` / `letGoHold`. Verify: popup screenshot shown; `app:check --only
  console` (a Hold key set to Fade master fades over the master's time).

- [x] 4.4 A key's LED follows its cue's fade (design 11): `fade` in `Targets.read`
  (`Cue.fadePosition`), the widget's `fading` / `rising` / `falling` classes and `--led-level`;
  LED colours by state (green on, amber in, red out), Colour for faders and knobs only. Verify:
  screenshots mid-fade shown; `app:check --only console` (Blinder Swell let go midway: amber
  while held, key up and red after, dark at the end).

## 5. Docs and context

- [x] 5.1 Manual: `concepts/timing` (What Plays Together: per fixture, layers, proportional
  reversals), `interface/console` (covered keys toggle, the Fade master's reach, no wheel),
  `programming/playback`, `getting-started/interface#toolbar` (the FADE indicator),
  `reference/glossary` (Assert removed, Covered, Fade master). Verify: pages read in
  `npm run docs:manual:serve`; `docs:manual:check` (toolbar presets) runs on the epic branch.
- [x] 5.2 AI context: `src/models/DMX/CLAUDE.md` (Merge: layers, fold, per-fixture ownership,
  owners; remove hand-overs and assert), `src/views/CLAUDE.md` (covered keys, toolbar indicator),
  the coverage map if the toolbar entry changes. Verify: every symbol named exists.
- [x] 5.3 Full regression: `fuzz`, `smooth`, `rules`, `families`, `loops`, `shared`, `fxfades`,
  `programmer`, `palettes`, `record`, `timing`, `targets`, `console`, `masters`, `demo`. Verify:
  all pass.
- [x] 5.4 `npx eslint` on all touched files is clean.

## Workflow follow-up

- Archive, commit and open the PR into `feat/add-live-timing` when the user asks.
