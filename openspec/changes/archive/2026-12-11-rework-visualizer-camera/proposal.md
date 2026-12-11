# Proposal

## Why

The camera moves on its own. With **auto-focus** on (the default) every selection flies the camera
into the fixtures, every gizmo drag re-selects and flies it again (dizzying), and switching views
flies it back to a fixed point. Meanwhile the header offers **record** (broken: WebM saved as
MP4, 15 s cap) and **auto-rotate**, which a show rarely needs, and nothing to get a top or front
view quickly.

## What Changes

- The camera moves only when the operator asks: selecting, dragging with the gizmo and switching
  views never move it.
- A view gizmo in a corner of the 3D view shows the world axes; clicking an axis end snaps to
  that view: Top (+Z), Front (from the audience, −Y), Back, Left, Right. Hovering an end names it.
- **Home** (header button) goes to the show's Home view: from the audience side, a 3/4 view from
  above, framing the rig. **Frame** (header button, the period key, or double-clicking a fixture
  row) frames the selection, keeping the current direction.
- A show can keep its own Home (set from the settings popup in `rework-visualizer-settings`); a
  show without one uses the default.
- **BREAKING (UI only):** record, auto-rotate and auto-focus are removed. The axes at the origin
  are removed (the view gizmo replaces them).

## Capabilities

### New Capabilities

### Modified Capabilities
- `visualizer`: camera views, Home and Frame added; the camera never moves on selection.

## Impact

- Showfile: the visualizer's saved `autoRotate` is ignored on load and no longer saved; older
  shows open as before. A Home view is added later by `rework-visualizer-settings`.
- Unsaved marker: camera moves are never saved and never mark the show unsaved.
- Live playback and timing, WSC output: none.
- Visualizer: `controls.js` loses the focus flight; a view gizmo pass is drawn over the view.
  three's `ViewHelper` assumes Y-up and our world is Z-up: a spike checks it first.
- Web vs Electron: same.

## Out of scope

- Clicking fixtures in the 3D view to select them (there is no picking today).
- Orthographic views, saved camera bookmarks beyond Home, fly or walk navigation.
- The settings popup (`rework-visualizer-settings`) and the highlight (`rework-visualizer-highlight`).

Manual: `interface/visualizer` (header, navigating, the view gizmo; record and auto-rotate
removed, also from the page's intro), `reference/shortcuts` (period key), `visualizer-modes`
preview if the header changes in it.
