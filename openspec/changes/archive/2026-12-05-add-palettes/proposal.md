# Proposal

## Why

A colour or position used by many cues has to be changed in each cue. Lighting desks use
**palettes**: named looks that cues point to, changed once for all. Unit 6 of `show-control`.

## What Changes

- **Palettes** saved with the show. Each has a name, a family (Colour, Position or Beam) and each
  saved fixture's values for that family. A fixture not saved uses a saved fixture of the same
  type (same fixture, same mode).
- A **Palettes** widget after the Fixture Pool, in the universe view and the scene editor: one
  column per family with **ADD**, rows to click, a bin per row, and **RENAME** and **UPDATE** in
  the header (they act on the palette clicked last).
  - Universe view: a click puts it on stage (programmer); ADD/UPDATE read the stage.
  - Scene editor: a click links the selected fixtures; ADD/UPDATE read the scene.
- **Links:** updating a palette rewrites every linked scene at once, even while it plays.
  Editing a linked fixture's values of that family in the scene editor breaks its link. Deleting
  a palette leaves the scenes their values, unlinked.
- A fully linked scene's cue pool line reads the palette's name.
- **Record keeps the link** for fixtures still at the palette they took live.
- Each action is one undo step.

Out of scope:
- Intensity palettes, and palettes in effects.
- Palettes pointing to other palettes, and per-fixture-type "global" palettes edited on their own.
- A live preview of the widget in the manual.

## Capabilities

### New Capabilities
- `palettes`: named looks per family, the Palettes widget, links from scenes, Record's link.

### Modified Capabilities

## Impact

- Showfile format: new `palettes` list and an optional `palettes` map per scene fixture. Older
  showfiles load (no palettes, no links); a show with palettes opened by an older Studio keeps
  its scene values.
- Unsaved marker: palette and link edits mark the show unsaved, as any edit.
- Live playback/timing: none per tick. Values are copied into scenes when linked or updated.
- WSC output, visualizer: none. Web and Electron alike.

Manual: a new `programming/palettes` page; `programming/scenes` (linked scenes),
`programming/patching` (the widget in the universe view), `reference/glossary` (Palette).
