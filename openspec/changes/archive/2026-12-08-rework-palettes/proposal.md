# Proposal

## Why

The Palettes widget copies a console's palette pool and doesn't fit Studio: RENAME and UPDATE act
on "the palette clicked last", which nothing shows. Meanwhile the colour picker has a menu of fixed
colours and a SAVE button that does nothing. Saved looks should live where you set them: in the
colour picker and the Pan/Tilt widget.

## What Changes

- **A preset list in each widget.** The colour picker and Pan/Tilt each end with a list of the
  show's presets of their family: searchable, each row with its colour (or the family's icon) and
  how many scenes link to it. A click puts the preset on the selection.
- **Edit in place.** Drag to reorder, double-click to rename, the bin or Ctrl/Shift-click then
  Delete to remove several at once. Each is one undo step.
- **ADD in the widget's header** opens a small popup: a name (prefilled like "Colour 3") and
  **Into**: a new preset, or an existing one to overwrite. Overwriting updates linked scenes.
- **No fixed colours.** The 39 colours of the old menu become presets of the demo show.
- **Removed:** the Palettes widget, the colour picker's preset menu and SAVE, and Beam presets
  from the UI. Beam palettes already in a show still load, and their scenes keep their values.
- **Side fixes:** a kept cue no longer stripes the cue pool's NOW line; a selected group's chase
  rows are striped again in the group pool.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `palettes`: presets live in a list in the colour picker and Pan/Tilt, edited in place, saved
  with the header's ADD; no Palettes widget, no fixed colours, no Beam presets in the UI.

## Impact

- UI: the colour picker, Pan/Tilt, a preset list, a save popup, the two panels, `uk-widget` (a
  greyed header action), the cue pool and group pool styles.
- Engine: a helper listing a palette's linked scenes, a batch delete, a move within a family.
- Showfile: none (palettes are saved as before); the demo show gains its colour presets.
- Unsaved marker, timing, WSC output, visualizer, web vs Electron: none.

**Out of scope:** an angle-based Pan/Tilt with built-in positions; Beam presets; Spread (7d).

**Manual:** `programming/palettes` (becomes presets), `programming/patching#palettes`,
`programming/scenes`, `reference/glossary`. Presets: `fixture-color`, `fixture-pantilt`.
