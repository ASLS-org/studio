# Proposal

## Why

Fades break under busking. The merge blends a top cue over one under it (at full) and snapshots
the stage at hand-overs, so cues fading together go wrong. A blinders-only cue blacks out its group's washes (a group's family goes
to one cue). A quick on-off of a 4-bar swell takes its whole fade-out. A covered key's press
brings its cue back. The Fade master, invisible outside Console, retimes the cue pool:
one cue plays two ways. Each key release freezes playback.

## What Changes

- **Every layer blends.** Each fixture's family stacks the cues reaching it (newest press on top),
  blended every tick from rest upward, each by its own fade.
- **Last press wins per fixture.** A cue takes only the fixtures it reaches; Replace turns a cue off
  once covered on every fixture it reaches; a chase holds its families on its lanes' fixtures.
  *(Replaces "One cue per family in a group")*
- **Interrupted fades take proportional time.** Stopped 10% into its fade-in, a cue fades out in
  10% of its Fade Out.
- **A covered key toggles.** Covered is shown; a press stops it.
- **The Fade master times the console only** (console keys, targets), never the cue pool; the
  toolbar shows it next to BPM when it isn't at *Cue* (a click resets it); the wheel doesn't move
  a stepped knob. A Hold key can opt in to it (**Fades**: *Fade master*).
- **No freeze on release:** the unsaved check runs only after an edit.

## Capabilities

### New Capabilities
None.

### Modified Capabilities
- `playback`: per-fixture last press; layers blend; proportional fades; the Fade master's reach.
- `chases`: a chase holds its families on the fixtures its lanes reach.
- `control-targets`: a covered target's press toggles.
- `console`: covered keys toggle; stepped knobs ignore the wheel; held keys can follow the master.

## Impact

- Showfile: console widgets save `followFade` (older shows: off).
- Live playback: `claims.js` core rewritten (per-slot layers); the two fade fixes' corrections go.
- WSC output, visualizer, Web, Electron: no change.

## Out of scope

- NOW (still the group's newest press).
- Chase item timing, Quantize, sections; an override tier.

Manual: `concepts/timing` (What Plays Together), `interface/console` (covered keys, Timing
Changes Live), `programming/playback`, `getting-started/interface#toolbar`, `reference/glossary`
(Assert, Covered, Fade master).
