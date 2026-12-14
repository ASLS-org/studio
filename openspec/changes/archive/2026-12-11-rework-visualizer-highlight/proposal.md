# Proposal

## Why

Selected fixtures are painted with a magenta fill, a rim and a cream shell around each body. It
hides the bodies' own shading, its line width changes with distance, and it looks unlike the 3D
tools operators know. Nothing shows where a fixture, a universe or a group is on stage without
selecting it, which also changes the panel's selection.

## What Changes

- Selected fixtures get an orange outline of constant width on screen (2 px), like Blender's,
  with no fill: bodies keep their own shading. Where another body hides it, the outline still
  shows, fainter.
- Hovering a row outlines its fixtures (1.5 px) in the row's group or universe colour, under the
  selection's outline (selected fixtures stay orange), without changing the selection:
  - a fixture row (patch bay, universe and group fixture pools, a scene's Scene Fixtures, an
    effect's Channel Fixtures Activity, the Repatch popup, the group popup and the group's Patch
    popup): that fixture;
  - a universe row in the patch bay: its fixtures;
  - a group header in the group pool: the group's fixtures.
- The pointer leaving the row, or the row's view closing, takes the hover outline away.
- Every selected fixture looks the same (no "active" fixture).

## Capabilities

### New Capabilities

### Modified Capabilities
- `visualizer`: "Selection highlights fixtures in the view" changes look; hover highlight added.

## Impact

- Showfile: none (hover and selection are never saved).
- Unsaved marker: none.
- Live playback and timing, WSC output: none.
- Visualizer: the per-instance fill and shell (`instance_highlight.js`) are replaced by a
  screen-space outline (a mask of the selected and hovered bodies, then an edge pass), drawn at
  every quality level, kept within the frame budget for a few hundred fixtures.
- Views: `$view` gains a runtime hover (fixture ids) beside `highlight`; the rows above set and
  clear it.
- Web vs Electron: same.

## Out of scope

- Hovering or clicking fixtures in the 3D view itself (no picking).
- Hover from cues, chases or Master rows.
- An active fixture or other selection colours.

Manual: `interface/visualizer` (selection and hover), `programming/patching` and
`programming/groups` (a sentence where the rows are described); previews checked:
`patch-bay`, `group-pool`, `fixture-pool-delete` (they mount the rows that gain hover).
