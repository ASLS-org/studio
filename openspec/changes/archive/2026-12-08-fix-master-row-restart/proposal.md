# Proposal

## Why

When a Master row's chases end on their own (One Shot), the row's button goes dark, but Studio
still counts the row as playing. The next click on it stops the row instead of starting it, so the
operator has to click twice.

## What Changes

- When every chase of a Master row has ended, the row stops counting as playing.
- The Master column's buttons show which row plays from that one state, read live, instead of
  keeping their own copy.

## Capabilities

### New Capabilities

### Modified Capabilities
- `master`: a requirement for Master rows starting and stopping.

## Out of scope

- Anything else about Master rows (rows with no chase, quantize).

## Impact

- **Showfile:** none. **Undo:** none (playback state).
- **Live playback:** one assignment when a row's last chase ends.

Manual: n/a (`programming/playback#master-rows` already says one click starts a row and a
second stops it).
