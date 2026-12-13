# Design

## Context

- `toolbar/_popups/popup.visualizer.vue`: one 400 px column of rows bound straight to
  `$show.visualizerHandle` (quality, lighting resolution, render resolution, beam guides, haze,
  brightness, exposure); Cancel restores `showData` and the quality values it opened with.
- `Visualizer.showData` = `{ hazeDensity, exposure, globalBrightness }`, read back by
  `preferences`; its setters don't record undo. Device settings live in `quality.js`
  (`asls.visualizer.quality` in `localStorage`, validated on load).
- Grid (`InfiniteGridHelper`), floor (a box, a light receiver, plus `StageLighting.floorScene` for
  the Low decals), background (`SceneManager.background`, `#0C0D0A`) and the camera's 50° field
  of view are fixed. The gizmo snaps moves to 0.5 m, rotations not at all. `stats.js` is created
  and never added to the page.
- The Arrange popup is the layout to copy: a `uk-list` of modes left (160 px), a side page with
  a heading (icon, title, text) and label/control rows (`arrange_*` classes).

## Goals / Non-Goals

**Goals:** the Arrange/Outputs layout with the uikit's own controls; show settings saved and
undoable like any saved field; device settings beside the quality; stats that cost nothing when
off.

**Non-Goals:** fixture labels (unit d adds a row to Overlays), floor textures, a stats history or
graph beyond what `stats.js` draws.

## Decisions

1. **Popup** (`popup.visualizer.vue`, rewritten): sections as a `uk-list` (`selection` = the
   section, icons from the existing set), the page as the Arrange side (`heading` + rows), the
   same widths, scoped classes `visualizer_settings_*` mirroring `arrange_*`. Controls:
   `uk-select-input` (quality, resolutions, guides, steps), `uk-num-input` (haze, brightness,
   exposure, floor shade, field of view), `uk-checkbox` (grid, floor, stats, view gizmo),
   `uk-color-input` (background), `uk-button` (Set Home, Reset Home). Section remembered for the
   session (not saved). Cancel restores `showData` and the device settings it opened with.
2. **Show settings** (`Visualizer`): new accessors `grid`, `floor`, `floorShade`, `background`,
   `fov`, `home` (`{ position: [x, y, z], target: [x, y, z] }` or null). Every show setter, the
   old ones included, starts with `if (History.on) History.record(this, 'key')`;
   `static get historyName` = 'visualizer'. `showData` adds the six keys; `preferences` reads
   them with the defaults (true, true, 100, `#0C0D0A`, 50, null), so older shows open unchanged
   and saved (the baseline is regenerated on load). Each setter applies at once and invalidates.
   - Floor off: the floor mesh and the lighting's floor decal hidden
     (`StageLighting.setFloorVisible`); invisible meshes drop out of every lighting pass.
   - Floor shade scales `FLOOR_TINT` for the visible floor, its receiver albedo and the decal
     tint.
   - `home` set → `CameraMoves.home()` flies to it; null → the default Home.
3. **Device settings** (`quality.js`): the stored object gains `moveSnap` (0, 0.1, 0.25, 0.5,
   1; default 0.5), `rotateSnap` (0, 5, 15, 45, 90; default 0), `stats` (false), `viewGizmo`
   (true), validated like the others. `Visualizer` exposes them as accessors writing through
   `saveQualitySettings`; snaps set `Controls.handle.translationSnap` / `rotationSnap` (null
   when 0).
4. **Stats** (`stats.js`): its three panels (FPS, MS, a custom DRAWS panel) shown side by side
   in the stage's top-left corner (`stats.dom` appended to the canvas's container, like the
   view gizmo), only when on. `renderer.info.autoReset` is off and reset at the start of each
   drawn frame, so DRAWS counts every pass of the frame. `stats.begin/end` wrap the drawn frame
   only when on.

## Risks / Trade-offs

- [Recording undo in a plugin] → `History` is a model utility with no Vue or visualizer
  dependency; the visualizer only calls `record`, as models do.
- [Number inputs record a step per keystroke] → steps end at the gesture (as other fields), the
  first value per step wins.
- [Stats panels over the canvas take clicks] → only their own boxes take pointer events.

## Migration Plan

None: new keys have defaults; nothing is removed.
