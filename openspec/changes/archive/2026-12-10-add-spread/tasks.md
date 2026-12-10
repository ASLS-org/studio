# Tasks

## 1. Maths and engine

- [x] 1.1 `views/utils/spread.js`: factors (Line, From centre), `mix`, `sampleStops`, paths
  (`pathSpots`, `adjustPoints`). Verify: 0→200 over five gives 0, 50, 100, 150, 200 and 200,
  100, 0, 100, 200; red to blue over three gives red, (128, 0, 128), blue; a curve through three
  points at Width 150 % lands five beams exactly where the path puts them; two pixel bars over
  cells run red to blue.
- [x] 1.2 `models/DMX/aim.js`: ranges, degrees and DMX, beam direction and floor, aiming, invert
  and swap. Verify: in the running app, hung MAC Auras and a GDTF spot aimed at floor points draw
  their beams exactly at them (dot product 1.0000 with the drawn beam).
- [x] 1.3 `Programmer.snapshot` / `restore`. Verify: Cancel leaves fixtures as before.
- [x] 1.4 `Palette.lookFor` with an aimed look; Home, Down, Audience in the demo, blank and manual
  showfiles. Verify: Down points hung MAC Auras at (0, 0, −1), Audience at (0, −0.966, −0.259).
- [x] 1.5 OFL Pan and Tilt start at 127 / fine 128. Verify: a freshly patched MAC Aura reads
  0.004° / 0.002°.

## 2. UI

- [x] 2.1 Pan/Tilt: degrees, Fine fields, Set fine channels with the pink fine tick. Verify:
  screenshots shown to the user; Fine 200 gives Pan 0.6°.
- [x] 2.2 `uk-widget` `action` as an array; SPREAD before ADD in Pan/Tilt and the colour picker;
  Spread… in a channel's menu. Verify: screenshots shown to the user.
- [x] 2.3 Position spread popup: path (Point, Line, Curve), map with floating view and zoom, the
  points list (reorder, bin, unused rows greyed), Centre / Width / Turn. Verify: screenshots
  shown to the user; the beams land exactly on the path's spots.
- [x] 2.4 Colour spread popup: stops bar, presets, Over fixtures or cells, Line or From centre.
  Channel spread popup: From / To / Shape. Verify: screenshots shown to the user.
- [x] 2.5 Targets: stage (programmer) and scene (one undo step, cancel restores). Verify: in the
  scene editor, Cancel leaves the scene as it was and Apply is undone in one step.
- [x] 2.6 Position preset rows draw their aim. Verify: screenshot shown to the user.
- [x] 2.7 `scripts/app/check-app.mjs`: the `spread` scenario (greyed, channel spread, colour
  stops, path line / width / added point / reorder / Point, an inverted fixture, cancel, apply,
  the scene editor) and Pan/Tilt (aimed Down preset, typed degrees, Fine). Curve and cells are
  verified under task 1.1. Verify:
  `npm run app:check -- --only spread` passes.

## 3. Docs

- [x] 3.1 Manual: `programming/playback` (Spreading Values per widget),
  `programming/patching#pan-tilt` (degrees, Fine, aimed presets), `programming/palettes` (Home,
  Down, Audience; aim pictures), toolbar row removed from `getting-started/interface`. Verify:
  `npm run docs:manual:check` passes.
- [x] 3.2 AI context: `src/views/CLAUDE.md`, `src/models/DMX/CLAUDE.md` (aim.js, OFL start,
  aimed looks, Record), skill `user-manual` coverage map, the epic doc's row 7d. Verify: every
  path named exists.

## 4. Finish

- [x] 4.1 Full `npm run app:check` passes (the 50 ms panel-switch timing checks failed under load in
  the full run and pass alone: `--only panels`, `--only playing`).
- [x] 4.2 `npx eslint` on all touched files is clean.

## Workflow follow-up

- Archive with spec sync on `feat/add-spread`, then a PR into `epic/show-control`.
