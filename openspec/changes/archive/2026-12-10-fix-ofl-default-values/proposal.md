## Why

An OFL fixture starts every channel at 0 once patched (Pan and Tilt aside), whatever its file
says. 48 library fixtures have a shutter closed at 0 and open at its default: an Elation CUEPIX
WW4 blinder gives no light from its dimmer and warm-white faders. It looks broken.

## What Changes

- A patched OFL fixture starts each channel at its file's default value (`defaultValue`, a DMX
  value or a percentage), 16-bit channels on their coarse and fine bytes; channels without one
  start at 0, as today. Pan and Tilt keep starting at the centre (as Home and aiming expect).
- That start value is also where a channel without a scene opens and where new channels of a
  changed mode start (in the library, only one plain dimmer has a non-zero default, at 1: no
  fixture opens lit). GDTF fixtures already work this way (their home value).
- Intensity always rests at the start value. It used to rest at whatever the channel held when a
  cue took it, so a level written by opening a show or recording a scene became the rest (the
  demo's Outro stayed at 77).

## Out of scope

- Changing the library files, or values saved in scenes.
- A Home/Reset command; showing defaults in the channels widget.

## Capabilities

### New Capabilities

### Modified Capabilities
- `fixtures`: adds the start values of a patched OFL fixture.
- `playback`: "Families rest" says Intensity rests at the fixture's start value.

## Impact

- Code: `src/models/fixtures/ofl.adapter.js` (default values read into the frozen profile, which
  `Channel` already starts from), `claims.js` and `channel.model.js` (the rest); notes in `src/models/DMX/CLAUDE.md` and skill `fixture-library`.
- Showfile format: none (start values are runtime). Older shows open the same, except channels no
  scene sets now start at their file's default (a blinder's shutter open instead of closed).
- Unsaved marker: none. Live playback: Intensity rests at the start value (0 for dimmers), not at
  a level loading or recording left on the channel.
- WSC output: frames carry the defaults for channels nothing sets. Visualizer: shutters closed
  at 0 now open. Web vs Electron: same.
- Manual: `programming/patching` (start values, a changed mode's new channels),
  `concepts/timing`, `programming/scenes` and `reference/glossary` (Intensity rests there).
