# Proposal

## Why

Looks are set live in the universe view, where hand-set values go into the programmer and
straight to stage. But nothing turns that look into a cue: the operator has to rebuild it value
by value in the blind scene editor. Lighting desks work the other way round: set it on stage,
then press Record. This is unit 7 of the `show-control` epic.

## What Changes

- **Record** joins Clear programmer and Unpark in the Channels widget header (universe view),
  and Preferences → Record with **Ctrl+Shift+R** (⇧⌘R on a Mac) opens it from anywhere. It works
  while the programmer holds values.
- It opens a **Record** popup:
  - **Group**: the groups holding fixtures with hand-set values (the last opened group first);
    it says how many of its fixtures will be recorded.
  - **Families**: the families those values touch, all ticked. One cue per family ticked, since a
    group plays one cue per family.
  - **Into**: a new cue, or (one family ticked) an existing scene of that family.
  - **Merge** (add these values, keep the rest) or **Replace** (keep only these values for that
    family), for an existing scene.
- Recording writes the group's hand-set values of those families into the scene(s), clears
  those values from the programmer, and plays the scene(s) at full at once, so nothing on stage
  moves. Values of other groups or other families stay in the programmer.
- One undo step ("Record").

Out of scope:
- Highlight and lowlight (selected fixtures at full white, the others dimmed).
- Palettes (unit 6, next) and recording into effects.
- Recording from the group view or the scene editor.

## Capabilities

### New Capabilities

### Modified Capabilities
- `scenes`: scenes can be recorded from the programmer (new requirements).

## Impact

- Showfile format: none (a recorded scene is an ordinary scene). Unsaved marker: set by the new
  or changed scene, as any edit.
- Live playback/timing: recorded scenes start at full on the next tick (their Fade In skipped
  once); no new per-tick work.
- WSC output, visualizer: none. Web and Electron alike.

Manual: `programming/scenes` (Recording from the stage), `programming/playback` (The Programmer:
Record), `reference/glossary` (Record), `reference/shortcuts` (Ctrl+Shift+R).
