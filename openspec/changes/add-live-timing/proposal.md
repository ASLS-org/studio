# Proposal

Epic: `openspec/epics/console.md`, unit 7.

## Why

A cue's fades are defaults; chase items override them per item. A cue fired from the console
always uses its defaults: fading a change over 2 bars mid-show means leaving the console and
editing the cue, for every place playing it. Desks let a playback carry its own times (Eos subs,
Avolites handles) and give busking a live fade time (grandMA Exec Time). Studio should do both
under one readable rule.

## What Changes

- **Where it plays can override how.** The most specific timing wins: the button or chase item
  (its own fade, if set) → the **Fade master** (if not at *Cue*) → the cue's own fades.
- **Buttons are placements.** The widget popup gets a **Fade** row: *As cue* (default), or Fade In
  and Fade Out in bars. The curves stay the cue's (edited in Program). A button with its own fade
  says so in its legend (`SCENE · 2 BARS`).
- **Hold buttons snap**: a flash takes and gives back its families at once, unless its button has
  a fade.
- **Fade master**: a new level target, in bars (*Cue*, 0, ¼, ½, 1, 2, 4), timing every cue pressed
  by hand whose button has no fade, and their release; a **Snap** target sets it to 0 while held.
  At *Cue* nothing changes. Chase items keep their programmed fades. It is not saved with the show.
- Releasing an override (`clarify-playback-rules`) uses the released cue's Fade Out by the same
  ladder.

## Capabilities

### New Capabilities
None.

### Modified Capabilities
- `playback`: the timing ladder; the Fade master; Hold presses snap.
- `control-targets`: Fade master and Snap targets; presses carry a fade.
- `console`: a button's Fade setting and legend (after `add-console` is archived).
- `showfile`: a button's fade is saved with the console.

## Impact

- Showfile: an optional `fade` on console buttons; older shows open with *As cue*.
- Unsaved marker: a button's fade marks it unsaved; the Fade master never does.
- Live playback: a pressed cue's fades come from the ladder, in bars; no new per-tick work.
- WSC output, visualizer: none.
- Web vs Electron: same.

## Out of scope

- Curves on buttons, delays, per-family times.
- A rate or speed master for chases and effects.
- Timings on the cue pool's and group pool's own play buttons (they stay *As cue*, Fade master
  aside).

Manual: `interface/console` (Fade, the Fade master), `concepts/timing`, `programming/playback`,
`reference/glossary` (Fade master, Snap).
