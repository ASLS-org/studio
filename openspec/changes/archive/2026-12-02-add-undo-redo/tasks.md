# Tasks

## 1. Platform shortcuts (views)

- [x] 1.1 `views/utils/platform.js`: `isMac`, `matchShortcut(e, str)`, `formatShortcut(str)`.
  Verify: from the console with the platform forced both ways, `formatShortcut('Ctrl+Shift+S')`
  gives `⇧⌘S` / `Ctrl+Shift+S`, and `matchShortcut` takes ⌘S and refuses Ctrl+S on a Mac.
- [x] 1.2 `uk-menu` matches and labels through `platform.js` (no parentheses). Verify: in the app on
  this Mac, ⌘S saves without the browser's dialog, Ctrl+S does nothing, every menu row shows the
  Mac symbols; every toolbar shortcut tried once in Chrome (reserved ones noted for the manual).
- [x] 1.3 Visualizer: drop Ctrl+Z from `Controls.handlesKey` / `handleKey`. Verify: a gizmo move
  still applies on release.

## 2. Recorder and menu (engine + toolbar)

- [x] 2.1 `models/DMX/history.js` (record, op, commit, step, undo, redo, clear, paused, state,
  context and onApply hooks, cap 200, dev warning when recording during a Live tick).
  `Show.loadFromData` pauses it and clears it at the end. Verify: from the console, record a
  value on a plain object, commit, undo, redo; 201 commits keep 200.
- [x] 2.2 Toolbar: `History.commit()` in the gesture handler before `refreshSaveState()`; an **Edit**
  menu between File and Preferences (Undo / Redo with their step names, greyed when empty;
  Ctrl+Z, Ctrl+Shift+Z, Ctrl+Y). First recorded field: `Group.name`. Verify: rename a group,
  Edit shows "Undo Rename Group", ⌘Z puts the name back and clears the `*`, ⇧⌘Z redoes;
  ⌘Z in the name field undoes the typing only.

## 3. Saved fields record (engine)

Each task turns that model's plain saved fields into accessors and records in every saved setter
(whole values for objects). Verify each: edit every field of that model in the app, ⌘Z restores
it on screen and in the saved data (console `$show.genShowFile()` equals the copy taken before).

- [x] 3.1 `Fixture` (name, address, position, rotation, invert / swap, mode), `Universe`, `Group`.
- [x] 3.2 `Cue` (name, colour, family, mode, trigger, loop, duration), `Fade` (type, control points).
- [x] 3.3 `Scene` and its fixture values (channel values, 16-bit pairs), Park (`Fixture.park`).
- [x] 3.4 `Effect`, `EffectPreset` and its fixtures and channels (waves, phase, spread, scopes).
- [x] 3.5 `Chase` (name, colour, quantize, trigger, duration), `CueItem` (tick, length, name,
  colour).
- [x] 3.6 Outputs: gateways and `Route` (enabled, protocol, interface, universe number).

## 4. Structural edits record (engine)

- [x] 4.1 Pools: `insert(item, index)` sharing the attach code with `addExisting`; `addRaw`,
  `addExisting`, `delete`, `moveItem` record their inverse (fixture, universe, group, cue, chase,
  cue item, outputs and routes). Verify: add, delete and reorder in each pool, ⌘Z and ⇧⌘Z.
- [x] 4.2 Model lists: `Group`, `Scene`, `Effect` (fixtures, channels), `Chase` (cues),
  `UniversePool.repatch`. Verify: "Deleting a patched fixture" and "Undo a deleted cue" from the
  spec, in the app, the 3D view included.
- [x] 4.3 Named steps: every delete, add and popup OK wrapped in `History.step(label, …)`.
  Verify: the Edit menu names each one.

## 5. Undo opens the change (views)

- [x] 5.1 `History.context` from `$view` (panel, group or universe, selected cue) and
  `History.onApply` reopening it. Verify: edit a scene, open another group, ⌘Z opens the scene's
  group and cue; undoing a deleted group falls back as a delete does.
- [x] 5.2 Show the Edit menu and the Mac labels to the user (screenshots) and wait for their OK
  before the checks below.

## 6. Checks

- [x] 6.1 `app:check` scenario `undo`: undo / redo per kind of edit compared on saved data (design
  decision 8), playing chase kept, one step per drag, field keys, Mac and other platform keys,
  history emptied on load, `*` back to saved. Verify: `npm run app:check -- --only undo` passes.
- [x] 6.2 Full `npm run app:check` and `npm run docs:manual:check`, each run alone, after the user's
  OK. Verify: both pass.

## 7. Docs and AI context

- [x] 7.1 Manual: `reference/shortcuts` (the ⌘ rule replaces "Ctrl on every system", Edit keys,
  reserved keys if any), `getting-started/interface#toolbar` (Edit menu), `rig/showfiles` (undo
  beside recovery and versions; the "no undo yet" tip), `interface/visualizer` (no Ctrl+Z),
  `reference/glossary` (Undo step); preset `toolbar-menus` (Edit menu step). Verify:
  `npm run docs:manual:serve` pages read right; `docs:manual:check` passes (6.2).
- [x] 7.2 AI context: root `CLAUDE.md` rule 2 (undo now exists) and the app:check list,
  `src/models/DMX/CLAUDE.md` (the recorder: saved setters record, structural methods record their
  inverse, playback never records), skill `dmx-model-change` (a new saved field records),
  `src/views/CLAUDE.md` / skill `vue-ui-change` (shortcuts via `platform.js`, steps via
  `History.step`), `openspec/config.yaml` if it mentions no undo, the user-manual coverage map,
  the epic's unit 12 row. Verify: every path and symbol named exists.
- [x] 7.3 `npx eslint` on all touched files is clean.

## Workflow follow-up

- Branch `feat/add-undo-redo` off `epic/show-control` (done; its first commit updates the epic's
  unit 12 row).
- The user retests; archive only on their approval (new spec `undo-redo`, `uikit` synced), then
  PR into `epic/show-control`.
