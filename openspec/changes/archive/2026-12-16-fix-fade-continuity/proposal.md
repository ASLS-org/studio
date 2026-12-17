# Proposal

## Why

Playing looks by hand jumps. Stopping a scene halfway through its fade-in makes it leap further
towards its colour before fading; pressing it again while it fades out leaps again; a cue started
while another still fades in can leap to that cue's full look first. Two console behaviours add
to it: a key on a covered cue cuts back to it at once, and a Hold key on a cue already playing
turns it off while held. Back-and-forth presses look broken.

## What Changes

- **Fades start where the stage is.** Whenever what a channel fades from or to changes (a fade
  reversed, a stop mid-fade, a new cue on top, a cue handed back), the fade continues from the
  value on stage and still ends where it should. No channel jumps, except snap channels (wheels,
  shutters), as before.
- **A covered cue fades back.** A press on a key whose cue is covered brings it back on top over
  its Fade In (or the Fade master's time), from the current look; a covered chase still takes the
  stage back where it has got to.
- **Hold is momentary.** A Hold key plays its cue while held and puts it back as it was: a cue
  already playing stays on, and is shown on top while held.

## Capabilities

### New Capabilities
None.

### Modified Capabilities
- `playback`: fades continue from the stage on every hand-over.
- `control-targets`: a covered cue's press fades it back; a held press is momentary.
- `console`: Hold keys put their cue back as it was.

## Impact

- Showfile: none.
- Unsaved marker: none.
- Live playback: the merge keeps a correction per fading channel, set on hand-overs and shrunk to
  nothing by the fade's end; one multiply per fading channel per tick, no allocation.
- WSC output: the frames sent no longer jump. Visualizer: same.
- Web vs Electron: same.

## Out of scope

- Snap channels' behaviour; fade curves; chase item timing.
- What a covered chase does when pressed (unchanged).

Manual: `interface/console` (a covered key fades back; Hold keys), `concepts/timing` (What Plays
Together: fades start where the stage is), `reference/glossary` (Assert).
