# Tasks

## 1. Visualizer: camera moves

- [x] 1.1 Add `src/plugins/visualizer/camera_moves.js`: `flyTo` (target lerp, direction slerp via +Z for opposite directions, distance lerp, ease out, about 500 ms on `AnimationManager`, removed when done), stopped by OrbitControls' `start`; `view(axis)` (Top 0.001 rad off the pole toward −Y), `frame(ids)` (bounding sphere, 0.5 m padding, current direction, clamped; empty → whole rig, empty stage → origin at 25 m), `home()` along normalize(0.35, −1, 0.7), and an instant variant for start. Verify: in the running app, each call from the console lands where the design says, with up still +Z.
- [x] 1.2 In `visualizer.js`: create the moves with the camera and controls, `minDistance` 1 m; remove `autoFocus`, `autoRotate`, `recenter`, the `AxesHelper`, and `autoRotate` from `showData`. Verify: the app starts, no axes at the origin, orbit and zoom work.
- [x] 1.3 In `controls.js` and `fixture_renderer.js`: delete `setFocus`, `autoFocus` and the focus flight and their calls. Verify: selecting fixtures, switching panels and dragging with the gizmo (T) leave the camera still.

## 2. Visualizer: view gizmo

- [x] 2.1 Add `src/plugins/visualizer/view_gizmo.js`: an SVG over the canvas's top-right corner (not in showcase mode), six axis ends with X/Y/Z on the positive ends in the Position Tool's colours, lines, back-to-front order, reused elements; `update(camera)` called from `Visualizer.render` only when the camera matrix moved; hover names the view (Top, Front, Back, Left, Right, Below) beside the end; click calls `view(axis)`; only the gizmo square takes pointer events. Verify: the gizmo turns with the camera; each end snaps to its view; Top shows the back of the stage at the top; orbit drags outside the gizmo still work.

## 3. UI: header, keys, rows

- [x] 3.1 Visualizer fragment: header keeps **Home** (new `home` icon in the uikit icon set, same style as `focus`), **Frame** (`focus` icon) and Hide; record, auto-rotate and auto-focus with their code go. Go home without animation after the first patch of the starting show. Verify: Studio opens on the demo seen from the audience; the buttons move the camera; switching panels doesn't.
- [x] 3.2 Keys through `$keyboard.addShortcut` in the fragment: `.` frames `$view.highlight.ids` (nothing selected → whole rig), `Home` goes home. Verify: both keys work in the app; typing "." in a number field or pressing Home in a popup doesn't move the camera.
- [x] 3.3 `uk-list-item` emits `dblclick`, `uk-list` re-emits it as `activate` with the row's item; the patch bay and the fixture pool widget emit `visualizer_frame` with the fixture's id on a fixture row's double-click; the fragment frames it. Verify: double-clicking a fixture in the patch bay and in a group's fixture pool selects and frames it; a universe row's double-click does nothing new.

## 4. Checks

- [x] 4.1 `app:check` scenario `camera`: selecting, switching panels and a gizmo drag leave the camera matrix unchanged; clicking the gizmo's −Y and +Z ends gives the Front and Top directions; `.` frames two selected fixtures (both inside the view); Home looks from −Y and above; a show saved with `autoRotate: true` opens saved and still. Verify: `npm run app:check -- --only camera` passes, and fails on the code before this change.
- [x] 4.2 Run the scenarios touching the visualizer and lists: `npm run app:check -- --only highlight select panels keys brightness demo`. Verify: they pass (full run and the manual check wait for the epic branch).

## 5. Docs

- [x] 5.1 Manual: `interface/visualizer` (header table: Home, Frame, Hide; navigating with the view gizmo, the period and Home keys and double-clicking a fixture row; record and auto-rotate removed, also from the page intro), `reference/shortcuts` (period, Home). Verify in `npm run docs:manual:serve`; `docs:manual:check` is deferred to the epic branch (no preset mounts the visualizer).
- [x] 5.2 AI context: `src/plugins/visualizer/CLAUDE.md` (module table: `camera_moves.js`, `view_gizmo.js`; rule: the camera moves only on request; no `AxesHelper`), `views/CLAUDE.md` if `uk-list`'s `activate` is worth a line. Verify: every path named exists.
- [x] 5.3 `npx eslint` on all touched files is clean.

## Workflow follow-up

- Archive with `/opsx:archive rework-visualizer-camera`, set unit a's status in `openspec/epics/visualizer-ux.md`, PR into `epic/visualizer-ux`.
