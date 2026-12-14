# Proposal

## Why

In a rig of identical fixtures the 3D view doesn't say which is which. To check a patch, focus a
position or talk to a technician, the operator has to select each fixture to find it.

## What Changes

- An overlay draws each fixture's label next to it in the 3D view, switched on and off in the
  settings popup's **Overlays** section (this device).
- In Overlays, **Labels**: Off, Selected (default: the selected and hovered fixtures) or All;
  **Label text**: Name, Address (universe and DMX address, "Beams · 17") or Both.
- Labels keep a constant size on screen, skip fixtures behind the camera or off screen, and fade
  where they would overlap, so a large rig stays readable.
- Selected and hovered fixtures' labels stand out, in the outline's colours.

## Capabilities

### New Capabilities

### Modified Capabilities
- `visualizer`: fixture labels overlay.

## Impact

- Showfile: none (the switch is a device setting).
- Unsaved marker: none.
- Live playback and timing, WSC output: none.
- Visualizer: one label per fixture drawn each frame the view redraws, within the frame budget
  for a few hundred fixtures; labels follow renames and patch changes.
- Web vs Electron: same.

## Out of scope

- Labels for cells, beams, groups or universes.
- Labels in the manual's hero view.
- Clicking a label to select its fixture.

Manual: `interface/visualizer` (labels), `interface/visualizer#settings` (the Overlays switch).
