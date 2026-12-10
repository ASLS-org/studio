## Context

`Chase.update` wraps a Loop chase by resetting `deltaStart`; the next tick enters the item at tick
0 with `t < itemTime`, and `Cue.playItem` releases its claim and takes a new one (newest start),
with `itemFades(lengthMS)` fading it in and out within the item.

## Decisions

- **Which items continue.** `Chase.runsOn(lane, item)` (a Loop chase, the item reaching the
  chase's end, its cue holding an item at tick 0) and `Chase.continues(lane, item)` (the item at
  tick 0, its cue holding one that reaches the end). Worked out as each item plays, a short scan
  of the cue's own items with nothing allocated, rather than cached on edits: the engine and the
  timeline share them and no item edit has to invalidate anything.
- **Playing across the wrap.** The tick that wraps plays the next loop from time 0 (it used to
  keep the old time, find no item and end them all). `playItem(t, length, continues, runsOn)`: on
  entering a continuing item while the cue's item is still active, it keeps the claim and carries
  time (`itemCarry` += the previous item's length), so fades aren't replayed and an effect's time
  runs on. On the first pass nothing is active, so the start item enters and fades in normally.
- **Fades.** `itemFades(lengthMS, noIn, noOut)` zeroes the Fade In of a `loopsIn` item past the
  first pass and the Fade Out of a `loopsOut` item; the shrink to fit uses what remains.
- **Ending.** Stopping the chase, or leaving the item mid-loop, ends it as today (`endItem`).
- **Preview and outcome.** `chase.outcome.js` and the timeline read the same flags: a continuing
  edge draws flat, and the token runs on into the next loop (it neither hands back at the end nor
  starts anew at 0). The timeline shows the looping state.

## Risks

- A cue with items at both the start and end of the loop but different content per item (one
  cue, one content) has none: same cue means same values.
