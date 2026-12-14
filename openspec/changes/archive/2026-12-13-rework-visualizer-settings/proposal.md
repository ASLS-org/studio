# Proposal

## Why

The Visualizer settings popup is the oldest in Studio: one fixed 400 px column of rows that looks
like no other popup. It holds only quality, haze and brightness, while operators also want to
change how the stage looks, set the camera's field of view and Home, snap gizmo moves, and see
how the view performs (the stats panel is created but never shown).

## What Changes

- The popup is rebuilt like Arrange and Outputs: sections on the left, the chosen section's page
  on the right (heading with icon, title and one line, then label and control rows).
- Sections:
  - **Quality** (this device): quality, lighting resolution, render resolution, beam guides, as
    today.
  - **Haze & light** (the show): haze density, brightness, exposure, as today.
  - **Stage** (the show): grid on or off, floor on or off and its shade, background colour.
  - **Camera** (the show): field of view, **Set Home from this view** and **Reset Home** (the
    Home that `rework-visualizer-camera` goes to).
  - **Gizmo** (this device): move step and rotate step for the T and R gizmo (move 0.5 m as
    today by default, rotate off; e.g. 0.1 m and 15°).
  - **Overlays** (this device): the stats panel (frames per second, frame time, draw calls) in a
    corner of the 3D view, and the view gizmo.
- The popup keeps its shortcut (Ctrl+Shift+V) and Cancel restores the values it opened with.

## Capabilities

### New Capabilities

### Modified Capabilities
- `visualizer`: the settings popup's layout and the new Stage, Camera, Gizmo and Overlays
  settings.

## Impact

- Showfile: the visualizer's saved data gains stage look, field of view and Home; older shows
  open with today's look, 50° and the default Home.
- Unsaved marker: changing a show setting marks the show unsaved (as haze does); device settings
  never do. Show settings become undoable, haze, brightness and exposure included.
- Live playback and timing, WSC output: none.
- Visualizer: stats read from the renderer; grid, floor and background become settable.
- Web vs Electron: same; device settings in `localStorage` as quality is.

## Out of scope

- Fixture labels (the Overlays switch comes with `add-fixture-labels`).
- Floor textures or stage models, lighting presets, per-fixture visibility.

Manual: `interface/visualizer#settings` and its `visualizer-settings` preview, which must be
redone for the new layout.
