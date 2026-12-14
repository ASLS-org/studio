# Design

## Context

Unit c added the Overlays section and the device settings path (`quality.js` →
`Visualizer.applyDeviceSettings`). The renderer knows fixtures only from `Show.patchSnapshot`
(id, universe, chStart, pose), rebuilt on `patch_changed`; a rename emits nothing and the
snapshot carries no names. Each `GeometryFixture` has a root `_dummy` (its world position) and
`highlighted` / `hovered` flags; `Outline` holds the selection orange and the hover colour.
Render on demand: frames are drawn only when something changed.

## Goals / Non-Goals

**Goals:**
- Labels Off / Selected / All and their text Name / Address / Both as device settings, drawn over
  the view on each drawn frame.
- Constant on-screen size, overlap handled by priority, selection and hover colours.
- Within budget for a few hundred fixtures; nothing done while Off.

**Non-Goals:**
- Labels in the manual's hero (showcase) view, clickable labels, labels for cells, groups or
  universes.

## Decisions

- **A 2D canvas over the 3D canvas** (`fixture_labels.js`, `FixtureLabels`), in the stage like
  the stats, `pointer-events: none`, sized to the view in device pixels. Drawn after the 3D frame
  in `Visualizer.render()` only when a frame is drawn and labels are on; cleared once when turned
  off. Alternatives: DOM elements per fixture (layout and style work per frame for hundreds of
  nodes), three.js sprites or SDF text (a font atlas, depth-tested text that hides behind
  trusses, more GPU state). The 2D canvas is cheap (`fillText` of a few hundred short strings
  is well under a millisecond) and keeps text crisp at any resolution scale.
- **Text comes from the view layer.** The visualizer fragment computes `{id → name, address}`
  from `$show` (fixture names, universe names, `dmxAddress(chStart)`) in a computed, and a
  watcher calls `FixtureLabels.setTexts(map)` when it changes: renames and repatches update at
  once, and models still never import the visualizer. Address reads "Beams · 17".
- **Placement per drawn frame:** each fixture's world position (`_dummy`) is projected with the
  camera into one reused `Vector3`; behind the camera or outside the view → skipped. The label
  sits just below the projected point, centred. Text widths are measured when the texts change,
  not per frame.
- **Overlap:** labels are ordered selected → hovered → nearest (by projected depth), then placed
  greedily: a label whose box hits an already placed one is drawn at 25 % opacity and doesn't
  block others. Order and boxes use preallocated arrays sized to the fixture count (no per-frame
  allocation); the sort is an in-place insertion sort over indices (near-sorted between frames).
- **Look:** the uikit's Roboto-Medium at `--font-sm` size, light text (`--secondary-lighter`
  colour, read once from the CSS variables), a 1-device-pixel dark halo for contrast on lit
  floors; Both stacks the name over a dimmer address line. Selected labels in `#F08A24`, hovered
  ones in the hover colour.
- **Settings:** `labels` (`'off' | 'selected' | 'all'`, default selected) and `labelText`
  (`'name' | 'address' | 'both'`, default name) in `quality.js`, validated on load;
  `Visualizer.labels` / `labelText` map them to the popup's select indexes; Overlays gets a
  Labels and a Label text row. With Selected, only selected and hovered fixtures are placed, and
  the overlay is cleared without projecting anything while nothing is highlighted.
- **Testability:** `FixtureLabels` keeps the last frame's result per label (text, x, y, alpha,
  colour) in its preallocated records, for `app:check`.

## Risks / Trade-offs

- A label over a beam can be hard to read → the dark halo; the fade keeps clutter down.
- Labels draw on top of everything (no occlusion by trusses) → intended: they're an overlay,
  like the view gizmo.
- Insertion sort is O(n²) in the worst case (camera swung around) → fine for a few hundred
  fixtures; checked against the main-thread budget in `app:check`.
