# Proposal

Epic: `openspec/epics/console.md`, unit 7.

## Why

While busking, the operator wants the next change faster, slower or instant without editing cues.
Desks give a live time master read at the press (grandMA3 Executor Time, Eos Manual Time Master)
and leave flashes their own times. Their keys show only what they play; ours light for a chase's
items too, then a press starts another play.

## What Changes

- **Fade master**: a level target in bars, steps *Cue*, 0, ¼, ½, 1, 2, 4. Off *Cue*, it replaces
  the Fade In and Fade Out of cues toggled by hand (console, cue pool, any target), read when a
  fade starts or a stop or Release lets go; running fades keep their time. Chases keep their
  fades. Not saved; starts at *Cue*; a double-click resets it.
- **Snap**: a button target holding the Fade master at 0 while pressed.
- **Hits keep their fades**: a flash or Hold key plays the cue's own fades (a blinder hit's
  decay), whatever the Fade master and Snap.
- **Cue keys show your own play**: lit (or Waiting, Covered) only while the cue plays by hand,
  never for a chase's items or a look they left. A press always toggles that play (a flash
  holds). Chase and section keys are unchanged.
- **Demo console**: a Fade master knob and a Snap key.
- **Bigger keys**: new Buttons are 7 × 7 units.

## Capabilities

### New Capabilities
None.

### Modified Capabilities
- `playback`: toggled hand plays timed by the Fade master; held hits keep their own fades.
- `control-targets`: Fade master and Snap targets; a cue target reads and toggles its hand play.
- `console`: the Fade master on a knob or fader; cue keys; new keys' size; the demo page.

## Impact

- Showfile: no new field; the demo showfile gets two widgets.
- Unsaved marker: the Fade master and Snap never set it.
- Live playback: durations read at start and stop; no per-tick work.
- WSC output, visualizer: none. Web vs Electron: same.

## Out of scope

- A key's own fade times (duplicate the cue instead); a key's release time.
- Curves, delays, per-family times on the master; a rate or speed master for chases.
- The unused `fadeIn`/`fadeOut` fields on chase items.

Manual: `interface/console` (Fade master, Snap, key states), `concepts/timing`,
`programming/playback`, `reference/glossary` (Fade master, Snap).
