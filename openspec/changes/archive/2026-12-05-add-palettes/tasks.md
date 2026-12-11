# Tasks

## 1. Engine (models/DMX)

- [x] 1.1 `Palette` and `PalettePool` (saved fields with undo, same-type `valuesFor`), on `Show`:
  `showData.palettes`, `preparePalettes`, cleared with the show. Verify: console: add two
  palettes, save, reload; they come back; an older showfile loads with none and stays saved.
- [x] 1.2 `FixtureValue.palettes` saved only when not empty, read back on load. Verify: a demo
  scene's showData is unchanged without links (the show stays saved after load).
- [x] 1.3 `palettes.js`: `capture`, `applyLive` (with `Programmer.links`), `applyScene`, `update`
  (rewrites linked scenes, playing ones too), `remove`; each one undo step. Verify: console:
  link two scenes, update to green, both scenes green; Undo restores both.
- [x] 1.4 Record keeps the link when held values equal `valuesFor`; Programmer clears its links.
  Verify: apply "Deep blue" live, change one fixture, record: two linked, one not.

## 2. UI (views)

- [x] 2.1 Palettes widget and name popup; placed after the Fixture Pool in the universe view and
  the scene editor. Verify: screenshots at 1440×900, shown to the user before the full checks.
- [x] 2.2 Universe view: click applies live, ADD/UPDATE read the stage. Scene editor: click
  links, ADD/UPDATE read the scene; its channel, colour and pan/tilt edits unlink. Verify: in the
  running app.
- [x] 2.3 Cue pool line shows the palette's name for a fully linked scene, and follows a rename.
  Verify: in the running app.

## 3. Checks (scripts)

- [x] 3.1 `app:check` scenario `palettes`: add live, apply live, link in a scene, update follows
  (playing scene too), edit unlinks, delete unlinks, Record link, save and reload, undo.
  Verify: `npm run app:check -- --only palettes`.

## 4. Docs

- [x] 4.1 Manual: new `programming/palettes` page (sidebar and icon), `programming/scenes`,
  `programming/patching`, `reference/glossary`; coverage map rows in skill `user-manual`.
  Verify in `npm run docs:manual:serve`; `npm run docs:manual:check` passes.
- [x] 4.2 AI context: `src/models/DMX/CLAUDE.md` (palettes in the object graph, links), epic
  row 6. Verify: every path named exists.
- [x] 4.3 `npx eslint` on all touched files is clean.

## Workflow follow-up

- Full `npm run app:check` and `npm run docs:manual:check` after the UI is approved.
- Archive with spec sync, commit, PR into `epic/show-control` on the user's approval.
