# Epic: Visualizer UX

Branch: `epic/visualizer-ux` (from `develop`). Workflow: skill `git-collaboration` § Epics.

**Status (2026-12-14):** units a, b, c and d archived, plus the fix `skip-outline-at-guides`
(the outline stalled software rendering at Guides; labels show the selection there). Full
`app:check` 387/388 (`snap` flaky, 3/3 on rerun) and `docs:manual:check` all clear. Ready to go
into `develop` (PR #107).

## Goal

Make the 3D view calm and professional to work in: the camera does what the operator asks and
nothing else, quick views get the stage from any side, selected and hovered fixtures read
clearly, and the view's settings and performance are easy to find and change.

## Decisions (explored 2026-12-11, with the user)

- **The camera moves only when asked.** Auto-focus goes: selecting, dragging with the gizmo and
  switching views never move the camera. Home, Frame (button, period key, double-clicking a
  fixture row) and the view gizmo move it.
- **Views from a clickable corner gizmo**, as in Blender: each axis end snaps to its view (Top
  +Z, Front from the audience at −Y, Back, Left, Right), named on hover. The header keeps only
  Home, Frame and Hide; record and auto-rotate go, and so do the axes at the origin. Stage
  directions follow the Position Tool: audience at −Y, back at +Y, X left to right as the
  audience sees it. Home looks from the audience side.
- **Stats in the 3D view**: the usual three.js stats panel (FPS, frame time, draw calls) as an
  overlay, switched on in the settings popup, not in the header.
- **Highlight like Blender, without an active fixture**: an orange screen-space outline (2 px)
  for the selection, on top; on hover a 1.5 px one in the row's group or universe colour (chosen
  over white and light orange, 2026-12-11); anti-aliased, fainter where hidden, no fill.
- **Hover from rows**: fixture rows, universe rows (patch bay) and group headers (group pool)
  outline their fixtures; cues and chases don't.
- **Settings popup** rebuilt like Arrange and Outputs (sections left, page right), gaining Stage
  look and Camera (saved in the show), Gizmo snapping and Overlays (this device), and fixture
  labels (their own unit).

## Units

| # | Change | Content | Status |
|---|---|---|---|
| a | `rework-visualizer-camera` | No auto-focus; clickable view gizmo; Home and Frame; record, auto-rotate and the origin axes removed (saved `autoRotate` ignored). Spike settled in its design: an SVG gizmo and our own Z-up camera moves, not three's Y-up `ViewHelper`; the Home key goes Home | Archived (branch `feat/rework-visualizer-camera`, PR into `epic/visualizer-ux`) |
| b | `rework-visualizer-highlight` | Screen-space outline for selection and hover (own depth prepass and mask, composited after the lighting); runtime hover in `$view` fed by fixture rows, universe rows and group headers | Archived (branch `feat/rework-visualizer-highlight`, stacked on a; PR into `feat/rework-visualizer-camera`) |
| c | `rework-visualizer-settings` | Popup rebuilt; Quality, Haze & light, Stage, Camera (field of view, Set Home), Gizmo (snap steps), Overlays (stats, view gizmo); show settings undoable | Archived (branch `feat/rework-visualizer-settings`, stacked on b; PR into `feat/rework-visualizer-highlight`) |
| d | `add-fixture-labels` | Labels under the selected and hovered fixtures by default, or all (overlaps faded); name, address or both; in Overlays | Archived (branch `feat/add-fixture-labels`, stacked on c; PR into `feat/rework-visualizer-settings`) |
| fix | `skip-outline-at-guides` | No outline at Guides quality: it stalled software rendering when an effect started (found by the epic's full `app:check`); labels show the selection there | Archived (branch `fix/outline-guides`, PR into `epic/visualizer-ux`) |

## Order and dependencies

- a and b are independent; a first (it removes what the others would otherwise style).
- c needs a (Home, the view gizmo it switches).
- d needs c (its switch lives in Overlays).
- Each unit runs lint and its own `app:check` scenarios; the full `app:check` and
  `docs:manual:check` run once on the epic branch before it goes into `develop`.

## Open questions (settled when a unit is refined)

- Labels (d), settled 2026-12-13: a choice in Overlays, Off / Name / Address / Both (Studio has
  no fixture number; the address reads "Beams · 17").

## Candidates (not planned yet)

- Clicking fixtures in the 3D view to select them, and hover in the view (needs picking).
- Orthographic views and camera bookmarks beyond Home.
