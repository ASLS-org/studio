## Why

When a show opens, every scene writes all of its saved entries onto its fixtures, including the
channels it doesn't use (unticked entries, often 0). A fixture therefore opens with the values of
the last scene that lists it, used or not: a moving head's tilt at 0 instead of centred, a dimmer
or colour left where an unused entry said. The new demo show hit it (its strobes opened tilted
away, its Floor rested at a level no cue gave it), and every show with scenes that leave channels
unused is affected.

## What Changes

- Opening a show (and putting a scene's values back through Undo) writes only the entries a scene
  uses onto its fixtures. Unused entries keep their saved value inside the scene but no longer
  touch the stage.
- Effects write nothing when a show opens (or when one is added): their values reach the stage
  only once they play.
- A channel no scene uses opens at its home value (OFL Pan/Tilt centred, GDTF home values,
  others 0), as on a freshly patched fixture.
- Used entries still write as today, so heads still open where their scenes last put them.

## Out of scope

- Which scene wins when several use the same channel (still the last one loaded).
- Writes made while editing a scene (ticking or unticking an entry, Record, presets).
- The intensity rest value, the programmer, park, playback and the merge.
- The demo's workaround (Live Blackout last) stays: it is also how the show should open.

## Capabilities

### New Capabilities

### Modified Capabilities
- `showfile`: adds a requirement on what opening a show writes onto its fixtures.

## Impact

- Code: `src/models/DMX/scene.model.js` (`FixtureValue` channel values setter),
  `src/models/DMX/effect.model.js` (an effect channel writes once built), plus the note on
  loading in `src/models/DMX/CLAUDE.md`.
- Showfile format: none; older files load the same, with unused entries ignored on the stage.
- Unsaved marker: none (nothing saved changes).
- Live playback and timing: none; playing a scene writes through its cue as before.
- WSC output: only the frames sent right after opening (no stray values).
- Visualizer: fixtures open centred or dark where only unused entries set them.
- Web vs Electron: same.
- Manual: n/a: the manual doesn't describe what opening a show writes, and nothing users operate
  changes.
