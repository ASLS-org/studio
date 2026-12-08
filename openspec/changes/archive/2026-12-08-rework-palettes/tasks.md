# Tasks

## 1. Engine and kit

- [x] 1.1 `palettes.js`: `linkedScenes`, `removeAll` (one undo step), `update` with an optional new
  name; `PalettePool.moveInFamily` (undoable). Verify: a batch delete and an overwrite with a new
  name each make one undo step.
- [x] 1.2 `uk-widget`: the header `action` can be `disabled`. Verify: ADD greys when the selection
  has no colour or position.

## 2. UI (views)

- [x] 2.1 `modifier.presets.vue` (list: search, reorder, rename, delete, scene counts) and
  `modifier.popup.preset.vue` (Name, Into). Verify: in the running app, a click applies, a
  double-click renames, Ctrl-click and Delete removes several with one confirmation, and one Undo
  brings them back.
- [x] 2.2 Colour picker and Pan/Tilt: the list at the right end, ADD in the header, the fixed
  colours gone, widths fixed (the Pan/Tilt grid keeps its square). Verify: screenshots shown to
  the user; at a 1600px window, the grid is 209px wide.
- [x] 2.3 Universe view and scene editor: apply and save presets; the Palettes widget and its files
  removed. Verify: in the universe view a click puts a preset on the selection (Programmer); in a
  Colour scene it links the selected fixtures and the row reads "1 scene".
- [x] 2.4 Demo show: the 39 former fixed colours as colour presets. Verify: the demo loads with 39
  presets and stays saved.
- [x] 2.5 Side fixes: no stripes on a kept family's NOW line; a selected group's chase rows striped
  again. Verify: the selected column's rows read two shades, one step lighter than the others.
- [x] 2.6 `scripts/app/check-app.mjs`: move the `palettes` checks to the lists (add from the stage,
  overwrite, rename, reorder, batch delete and undo, search, apply live, link in a scene, linked
  count, ADD greyed). Verify: `npm run app:check -- --only palettes` passes.

## 3. Docs

- [x] 3.1 Manual: `programming/palettes` becomes presets (the lists, ADD, links, overwrite,
  reorder, rename, delete), `programming/patching#palettes` and `programming/scenes` (a sentence
  each), `reference/glossary` (Preset), `reference/limitations` (Beam palettes from older shows),
  and the manual's demo show gets the same colour presets. Verify: `npm run docs:manual:check`
  passes (`fixture-color`, `fixture-pantilt`).
- [x] 3.2 AI context: skill `user-manual` § Coverage map (the palettes row), `src/views/CLAUDE.md`
  if it names the widget, and row 6b of the epic doc. Verify: every path named exists.

## 4. Finish

- [x] 4.1 Full `npm run app:check` passes.
- [x] 4.2 `npx eslint` on all touched files is clean.

## Workflow follow-up

- Archive with spec sync on `feat/rework-palettes`, then a PR into `epic/show-control`.
