# Proposal

## Why

A fan of beams or a colour gradient across a row of lights means setting each fixture by hand.
And Pan/Tilt shows raw DMX values, so "point down" means guessing numbers that differ per model.

## What Changes

- **Pan/Tilt in degrees**, each axis with its **Fine** field (**Set fine channels** as before).
  OFL Pan and Tilt start at the centre (0°, 0°) instead of a corner.
- **Aimed presets.** A position preset can hold a direction: each fixture gets the pan and tilt
  that point it that way from how it hangs, as the visualizer draws it. **Home**, **Down** and
  **Audience** come with the demo and every new show, as ordinary presets. Position rows draw
  their aim as scene tiles do.
- **Spread from each widget**, on the selected fixtures in the order picked (greyed under 2).
  Changes show at once; **Apply** keeps them, **Cancel** puts back what was there. The universe
  view writes hand-set values; the scene editor writes into the scene (Apply is one undo step).
  - **Pan/Tilt's SPREAD:** beams land evenly along a path (**Point**, **Line**, **Curve**) on a
    stage map (Top, Front, Side; zoom floating on the map). Points are a list (X, Y, Z,
    reorder, bin); Centre, Width and Turn adjust the whole path, as a console's fan does.
  - **Colour picker's SPREAD:** a gradient of two or more stops (colours or presets), **Over**
    fixtures or cells, **Line** or **From centre**.
  - **Spread…** in a channel's menu: From / To, Line or From centre.
- A new SPREAD icon; `uk-widget` takes several right-hand header buttons (opt-in).

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `patching`: Pan/Tilt in degrees with Fine; Pan and Tilt start at the centre.
- `palettes`: aimed presets; Home, Down, Audience in every show; position rows draw their aim.
- `playback`: Spread of position, colour and any channel, on stage or into a scene.

## Impact

- UI: Pan/Tilt, colour picker, channels widget, three Spread popups, `uk-widget`. Engine:
  `models/DMX/aim.js`, `Palette.lookFor`, `Programmer.snapshot` / `restore`, the OFL adapter.
  Showfile: a preset's `look` may hold `aim`; older shows open unchanged. Unsaved marker,
  timing, output, visualizer, Electron: none.

**Out of scope:** more path shapes, beam presets, other OFL start values.

**Manual:** `programming/playback` (Spreading Values), `programming/patching#pan-tilt`,
`programming/palettes`, `getting-started/interface#toolbar` (no SPREAD), `reference/glossary`.
Presets: `fixture-pantilt`, `fixture-color`, `fixture-channels`.
