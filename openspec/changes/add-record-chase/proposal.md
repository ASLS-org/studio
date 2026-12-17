# Proposal

Epic: `openspec/epics/console.md`, unit 6 (decision D6).

## Why

Desks fire looks: a complete state of colour, position, beam and level. In Studio a cue holds one
family, so a complete look is a chase with an item per family. Building one takes many steps:
record the stage into scenes, add a chase, add a lane item for each scene, stretch them over the
chase. The look a busking operator wants on a key should take one click.

## What Changes

- The **Record** popup's **Into** select gains **New chase**, next to New cue(s) and the existing
  scenes.
- **New chase** records what is on stage in the group into new cues (one per family ticked, as
  New cues does), then adds a chase to the group with one item per cue over its whole length
  (1 bar, Loop, Quantize 1/1), on the group's first free row, named as Add Chase names one.
- One undo step ("Record Chase"); nothing on stage changes; the programmer is cleared as Record
  does.
- The new chase plays like any chase: it layers with the group's other chases and takes over
  from those with the same families (unit 4).

## Capabilities

### New Capabilities
None.

### Modified Capabilities
- `scenes`: Record can write the stage into a new chase.

## Impact

- Showfile: none new (scenes and a chase, as saved today).
- Unsaved marker: recording marks it, as today.
- Live playback, WSC output, visualizer: none. Web vs Electron: same.

## Out of scope

- A Look object (a one-step chase is the look).
- Recording into an existing chase, or several steps at once.
- Recording across groups (one group per record, as today).

Manual: `programming/scenes#recording-from-the-stage`, `programming/chases`.
