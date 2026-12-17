# Proposal

## Why

After `fix-fade-continuity`, random back-and-forth presses on the demo show still cut in two
places. A fixture a group's newest cue doesn't reach (the washes when Blinder Swell takes the
Live group's Intensity) rests along that cue's fade-in, then stays dark through its fade-out
and pops back at its end. And a cue fading out to rest keeps heading to rest when a look under
it comes back mid-fade, then cuts to that look when the fade ends.

## What Changes

- **Looks come back along the fade-out.** While a group's top cue fades out, fixtures it doesn't
  reach fade back to the cue under it, along that fade-out, instead of at its end.
- **A fade-out re-aims.** When what a cue fading out hands back to changes mid-fade (a look under
  it comes back), the fade-out goes on to that look from the stage.
- **Taking a fully faded look from rest** fades along the cue that caused the change.
- **Hand-overs anchor everywhere**, including when the cue a fade blends from stops.

## Capabilities

### New Capabilities
None.

### Modified Capabilities
- `playback`: fades start where the stage is (two more hand-overs: looks shown again along a
  fade-out, a fade-out re-aimed).

## Impact

- Showfile, unsaved marker: none.
- Live playback: events only (a group top starting or stopping its fade-out refreshes the slots
  of its stack); no per-tick work beyond the existing correction.
- WSC output, visualizer: the frames sent no longer cut back. Web vs Electron: same.

## Out of scope

- A fade-out re-aimed late in its fade still has only the rest of that fade to get there.
- What a group's family is (one cue per family in a group stays).

Manual: `concepts/timing` (What Plays Together: a fixture a newer cue doesn't reach comes back
along its fade-out).
