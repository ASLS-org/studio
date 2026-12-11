# Design

## Context

- `visualizer.fragment.vue` holds the header (record, auto-rotate, auto-focus, Hide) and the
  canvas. Record uses `MediaRecorder`; auto-rotate is OrbitControls' own; auto-focus lives in
  `controls.js` (`Controls.autoFocus`, `setFocus(state)`), called by `Controls.attach` (fly in)
  and `FixtureRenderer.setSelection` with no gizmo (fly back to a fixed point). A drag ends in a
  re-attaching pose, so the camera flies on every drag.
- `Visualizer` (`visualizer.js`) uses three's `OrbitControls` with `camera.up = (0, 0, 1)`,
  `minDistance` 5, `maxDistance` 100; the camera starts at (40, 40, 10), behind stage right. An
  `AxesHelper` (2 m) sits at the origin. `stats.js` is created and never added to the page
  (unit c deals with it). `showData` saves `autoRotate`; `preferences` never reads it.
- `render(t)` redraws on demand: any change of the camera's matrix sets `needsRender`.
- Stage directions (Position Tool, manual): audience at −Y, back at +Y, X left to right as the
  audience sees it.

## Goals / Non-Goals

**Goals:** camera moves only from explicit requests, one shared move routine, a view gizmo that
costs nothing per frame unless the camera turns.

**Non-Goals:** picking fixtures in 3D, orthographic cameras, per-show Home (unit c adds it on top
of `homeView()`).

## Decisions

1. **Spike result: no `ViewHelper`.** three r170's `ViewHelper` hard-codes Y-up target
   orientations (`+X` = Euler(0, π/2, 0)): in our Z-up world its side views lay the stage on its
   side, then OrbitControls twists the camera back to Z-up. Its click handling assumes a 128 px
   bottom-right viewport. Instead:
2. **The view gizmo is an SVG overlay** (`src/plugins/visualizer/view_gizmo.js`, plain JS, no
   Vue): an `<svg>` placed over the canvas's top-right corner, created by `Visualizer` next to
   the canvas (not in showcase mode). Six axis ends (circles, X/Y/Z letters on the positive ends,
   X maroon, Y teal, Z blue as in the Position Tool) and three lines. `Visualizer.render` calls
   `gizmo.update(camera)` only when the camera's matrix moved (already detected there): six
   directions rotated by the camera's inverse quaternion, written as attributes on reused
   elements, drawn back to front. Pointer events on the SVG only: hover shows the view's name
   beside the end, click calls `CameraMoves.view(axis)`. Alternative rejected: a second WebGL
   pass in a corner viewport after the composer (extra draw, scissor juggling, text as sprites).
3. **One move routine** (`src/plugins/visualizer/camera_moves.js`): `flyTo(position, target,
   ms = 500)` interpolates around the target: target lerped, direction slerped (through +Z when
   the two directions are opposite, so Front → Back swings over the top), distance lerped, ease
   out. It runs on `AnimationManager` only while flying (no work otherwise), sets
   `controls.target` and the camera position, and stops on OrbitControls' `start` event (the
   operator takes over).
   - `view(axis)`: same target and distance, direction from the axis. Top (+Z) ends 0.001 rad off
     the pole toward −Y so OrbitControls stays stable and the back of the stage is at the top.
   - `frame(ids)`: bounding sphere of the fixtures' positions (0.5 m padding), distance
     `r / sin(fovMin / 2)` along the current direction, clamped to the controls' limits; empty or
     unknown ids → the whole rig; an empty stage → origin at 25 m.
   - `home()`: the whole rig's sphere seen along `homeView()` = normalize(0.35, −1, 0.7)
     (audience side, a little right, about 35° up).
   - `minDistance` drops from 5 m to 1 m so a single fixture can be framed.
4. **No auto-focus anywhere.** `Controls.setFocus`, `autoFocus`, the focus flight and its calls
   in `attach` and `FixtureRenderer.setSelection` are deleted. Gizmo drags and selections no
   longer touch the camera. `Visualizer.recenter`, `autoFocus`, `autoRotate` go too.
5. **Start at Home.** The fragment calls `home()` without animation once, after the first patch
   of the show it starts with is applied (`flushPatchUpdate`); later loads don't.
6. **Header and keys.** The header keeps **Home** and **Frame** (`uk-button`, icons from the
   existing set) and Hide. Keys through `$keyboard.addShortcut` in the fragment, next to the
   gizmo keys: `.` frames `$view.highlight.ids`, `Home` goes home (`$keyboard` already skips
   fields and anything behind a popup).
7. **Double-click a fixture row.** `uk-list-item` emits `dblclick`; `uk-list` re-emits it as
   `activate` with the row's item. The patch bay and the fixture pool widget (universe and group)
   select the fixture (the click already did) and emit `EventBus.emit('visualizer_frame',
   [id])`; the fragment frames it. Views still never call the visualizer directly.
8. **Saved data.** `showData` drops `autoRotate`. Loading sets the unsaved baseline from the
   regenerated show (`loadFromData` → `genShowFile`), so older files with the key open saved.

## Risks / Trade-offs

- [SVG over the canvas steals orbit drags started on it] → only the gizmo's 96 px square takes
  pointer events; the rest of the SVG has `pointer-events: none`.
- [Slerp through the pole for opposite views looks odd] → only Front↔Back and Left↔Right hit it,
  and going over the top reads like Blender.
- [Removing a manual-documented feature (record)] → manual page updated in the same unit.

## Migration Plan

None: older shows open unchanged; the dropped key is ignored.
