# Tasks

## 1. Visualizer: settings

- [x] 1.1 Show settings: `grid`, `floor`, `floorShade`, `background`, `fov`, `home` accessors with defaults; `showData` and `preferences` carry them; every show setter (old ones too) records undo; `historyName`; `StageLighting.setFloorVisible` and the floor shade; `CameraMoves.home()` uses the show's Home. Verify: changing each from the console changes the view, marks the show unsaved, Undo puts it back; an older show opens saved.
- [x] 1.2 Device settings in `quality.js` (`moveSnap`, `rotateSnap`, `stats`, `viewGizmo`) with validation; `Visualizer` accessors apply them to the gizmo snaps, the stats panel and the view gizmo. Verify: each survives a reload and never marks the show unsaved.
- [x] 1.3 Stats panel: FPS, MS and a DRAWS panel side by side in the stage's corner, `renderer.info` reset per drawn frame, nothing done while off. Verify: turned on, it shows numbers that change while orbiting.

## 2. UI: popup

- [x] 2.1 Rewrite `popup.visualizer.vue` in the Arrange layout: sections Quality, Haze & light, Stage, Camera, Gizmo, Overlays; uikit controls only; Set Home / Reset Home; Cancel restores show and device values. Verify (screenshots, shown for approval before the checks): each section's page, Cancel.

## 3. Checks

- [x] 3.1 `app:check` scenario `settings`: each section opens; background and grid change the view and are saved with the show; Undo restores the grid; Set Home then Home flies there, Reset Home goes back to the default; move and rotate steps set the fixture gizmo's snaps; stats and view gizmo toggles show and hide their overlays and survive a reload without marking the show unsaved; Cancel restores; an older show opens saved with the defaults; the canvas follows its panel when the window is resized. Verify: `npm run app:check -- --only settings` passes and fails before this change.
- [x] 3.2 Related scenarios: `npm run app:check -- --only camera --only outline --only brightness --only undo --only demo`. Verify: they pass (full run and the manual check wait for the epic branch).

## 4. Docs

- [x] 4.1 Manual: `interface/visualizer#settings` rewritten for the sections; its `visualizer-settings` preview checked in `npm run docs:manual:serve`, resized to Studio's 534 × 309 (`docs:manual:check` deferred to the epic branch). Verify in the served page.
- [x] 4.2 AI context: `src/plugins/visualizer/CLAUDE.md` (show settings and undo, device settings, stats), skill `user-manual` coverage map if the popup's preset changes. Verify: every path named exists.
- [x] 4.3 `npx eslint` on all touched files is clean.

## Workflow follow-up

- Archive with `/opsx:archive rework-visualizer-settings`, set unit c's status in `openspec/epics/visualizer-ux.md`, PR into `feat/rework-visualizer-highlight` (stacked on #103).
