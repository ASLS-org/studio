## Why

A looping chase restarts every item at its loop: a cue held over the whole loop fades in and out
again each time round (the demo's 4-bar Halo pumps its Ring from 0 to 70 and back every loop), and
it takes a new start, so it beats a Live override fired on top of it within one loop. Short looping
chases, the way chases are meant to be used, can't hold a look or be overridden live.

## What Changes

- In a Loop chase, an item that reaches the chase's end continues into an item of the same cue
  starting at bar 0: one play across the loop. The cue keeps its claim (no new start), the end
  item skips its Fade Out, the start item skips its Fade In, and an effect's time runs on.
- A cue held over the whole loop therefore plays without a break, and an override fired on top of
  it stays on top until it is released or the chase steps that family.
- The chase's first pass still fades the start item in; a One Shot chase is unchanged.
- The timeline draws a continuing edge flat (no fade curve), and who-holds-what follows it.

## Out of scope

- Priority between cues (the newest start still wins: an item that starts mid-loop takes over).
- Items of the same cue that meet inside the loop (still separate plays).
- The demo show (rebuilt on this in `add-demo-show`).

## Capabilities

### New Capabilities

### Modified Capabilities
- `chases`: "Chase items start and end their cues" and "Chase item fade preview" gain the
  continuation across a loop.

## Impact

- Code: `src/models/DMX/chase.model.js` (which items continue), `cue.model.js` (`playItem`,
  `itemFades`), `src/views/utils/chase.outcome.js`, the chase timeline widget.
- Showfile format: none. Unsaved marker: none.
- Live playback and timing: looping chases hold their whole-loop cues; no per-tick allocation.
- WSC output, visualizer: only what reaches the stage changes. Web vs Electron: same.
- Manual: `programming/chases` (when an item ends, Trigger Loop); `docs:manual:check` for the
  `chase-modifier` and `timeline-add` presets.
