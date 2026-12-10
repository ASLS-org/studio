# Proposal

## Why

Starting a Master row stops every chase in every group at once, then starts the row's chases on
their Quantize. Between the click and the next bar, the stage drops out, so moving from one
section to the next can't be smooth. Starting one chase in a group doesn't do this: the group's
other chase keeps playing until the new one begins. Found while playing the demo show's sections.

## What Changes

- Starting a Master row hands over group by group, as starting a chase does: each group's
  playing chase keeps running until that group's chase on the new row begins (on its Quantize),
  then stops.
- A group with no chase on the new row keeps its chase until the row begins (the first of the
  row's chases to start), then stops: the whole stage changes section together.
- Clicking the playing row again still stops its chases at once.
- The Master column shows the new row as playing as soon as it is clicked (as today).

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `master`: how a Master row takes over from the row playing before it.

## Impact

- Showfile format, unsaved marker, WSC output, visualizer, web vs Electron: none.
- Live playback and timing: chases stop at their successor's start instead of at the click; no
  new per-tick work (the stop runs in the start callback Live already calls).

Manual: `programming/playback` (Master Rows).

## Out of scope

- Per-row or per-group choices of how a row stops the others (a stop button per slot, as in
  Ableton), follow actions, and crossfades between sections beyond the cues' own fades.
